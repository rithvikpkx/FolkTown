import { BoxGeometry, Color, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, Scene } from 'three';
import { describe, expect, it } from 'vitest';
import { createPumpDriver, findPumps, packFarGroups } from './far-pack.js';

/** a module like the kits make: near and far groups swapped by a 1 cm pump at 100 m from (0, 0) */
function module() {
  const group = new Group(), near = new Group(), far = new Group();
  near.name = 'm-near'; far.name = 'm-far'; far.visible = false;
  const brick = new MeshStandardMaterial({ color: 0xa04030, roughness: 0.9 });
  const roof = new MeshStandardMaterial({ color: 0x404850, roughness: 0.6, metalness: 0.3 });
  const tex = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
  tex.map = { isTexture: true } as never; // textured: stays
  const a = new Mesh(new BoxGeometry(10, 10, 10), brick); a.position.set(20, 5, 0);
  const b = new Mesh(new BoxGeometry(8, 1, 8), roof); b.position.set(-20, 10, 0); b.scale.set(-1, 1, 1); // mirrored
  const c = new Mesh(new BoxGeometry(4, 4, 4), tex);
  far.add(a, b, c);
  near.add(new Mesh(new BoxGeometry(1, 1, 1), brick));
  const pump = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  pump.frustumCulled = false;
  pump.onBeforeRender = (_r, _s, cam) => { const f = Math.hypot(cam.position.x, cam.position.z) > 100 + (far.visible ? -10 : 0); far.visible = f; near.visible = !f; };
  group.add(near, far, pump);
  return { l: { group, centre: { x: 0, z: 0 }, radius: 30, base: 0, hide: 650, name: 'm' }, near, far, a, b, c, pump, brick, roof };
}

describe('far-group packing', () => {
  it('finds the pump and packs the plain far meshes into one vertex-colour mesh, leaving textured ones', () => {
    const m = module(), camera = new PerspectiveCamera(); camera.position.set(5, 2, 5);
    const pumps = findPumps(m.l.group);
    expect(pumps).toEqual([m.pump]);
    const r = packFarGroups(m.l, pumps, { renderer: {}, scene: new Scene(), camera });
    expect(r).not.toBeNull();
    expect(r!.meshesIn).toBe(2);
    expect(m.a.parent).toBeNull();
    expect(m.c.parent).toBe(m.far);
    // the real camera is near: state as the first frame would make it
    expect(m.near.visible).toBe(true);
    expect(m.far.visible).toBe(false);
    const packed = m.far.children.find((o) => o.userData.farPack) as Mesh;
    const col = packed.geometry.attributes.color, rm = packed.geometry.attributes.rm;
    const brick = new Color(0xa04030);
    expect(col.getX(0)).toBeCloseTo(brick.r, 6); // linear, as material.color holds it
    expect(rm.getY(packed.geometry.attributes.position.count - 1)).toBeCloseTo(0.3, 6);
    expect(packed.geometry.attributes.position.count).toBe(72);
  });

  it('puts a far group back as it was when a packed source changes', () => {
    const m = module(), camera = new PerspectiveCamera();
    const r = packFarGroups(m.l, findPumps(m.l.group), { renderer: {}, scene: new Scene(), camera })!;
    expect(r.check()).toBe(false);
    m.a.position.x += 1;
    expect(r.check()).toBe(true);
    expect(m.a.parent).toBe(m.far);
    expect(m.far.children.some((o) => o.userData.farPack)).toBe(false);
  });

  it('drives pumps from the scene instead of drawing them, only when they would have been drawn', () => {
    const m = module(), scene = new Scene(), camera = new PerspectiveCamera();
    scene.add(m.l.group);
    const d = createPumpDriver(scene);
    d.add([m.pump]);
    expect(m.pump.layers.mask).toBe(0);
    camera.position.set(500, 2, 0);
    scene.onBeforeRender({} as never, scene, camera, null as never, null as never, null as never);
    expect(m.far.visible).toBe(true);
    m.l.group.visible = false;
    camera.position.set(0, 2, 0);
    scene.onBeforeRender({} as never, scene, camera, null as never, null as never, null as never);
    expect(m.far.visible).toBe(true); // hidden module: pump not called, as before
  });

  it('passes over the pumps of a hidden module group exactly as the walk would (frame-rate)', () => {
    // the same scenes driven with and without the group: the pumps are called on the same renders
    const run = (withGroup: boolean) => {
      const m = module(), scene = new Scene(), camera = new PerspectiveCamera();
      scene.add(m.l.group);
      let calls = 0;
      const inner = m.pump.onBeforeRender;
      m.pump.onBeforeRender = (...a: Parameters<typeof inner>) => { calls++; inner(...a); };
      createPumpDriver(scene).add([m.pump], withGroup ? m.l.group : null);
      const seen: number[] = [];
      const steps: [number, boolean, boolean][] = [[500, true, true], [0, false, true], [500, false, true], [0, true, true], [500, true, false], [0, true, true]];
      for (const [x, groupVisible, nearVisible] of steps) {
        m.l.group.visible = groupVisible; m.near.visible = nearVisible; camera.position.set(x, 2, 0);
        scene.onBeforeRender({} as never, scene, camera, null as never, null as never, null as never);
        seen.push(calls);
      }
      return { seen, far: m.far.visible };
    };
    const a = run(false), b = run(true);
    expect(b).toEqual(a);
    expect(a.seen).toEqual([1, 1, 1, 2, 3, 4]);
  });

  it('in-place checks (flat) see exactly the changes the array checks see (frame-rate)', () => {
    const edits: [string, (m: ReturnType<typeof module>) => void][] = [
      ['nothing', () => {}],
      ['position', (m) => { m.a.position.x += 1e-9; }],
      ['rotation', (m) => { m.b.rotation.y = 0.1; m.b.updateMatrix(); }],
      ['scale', (m) => { m.a.scale.y = 2; }],
      ['hidden', (m) => { m.a.visible = false; }],
      ['matrix only', (m) => { m.a.matrixAutoUpdate = false; m.a.matrix.elements[12] += 1; }],
      ['colour', (m) => { m.brick.color.setRGB(0.1, 0.2, 0.3); }],
      ['roughness', (m) => { m.roof.roughness = 0.5; }],
      ['emissive', (m) => { m.brick.emissive.setHex(0x101010); }],
      ['map', (m) => { m.roof.map = { isTexture: true } as never; }],
      ['material swap', (m) => { m.a.material = m.roof; }],
      ['NaN stays NaN', (m) => { m.roof.roughness = Number.NaN; }],
    ];
    for (const [name, edit] of edits) {
      const out: boolean[] = [];
      for (const flat of [false, true]) {
        const m = module();
        if (name === 'NaN stays NaN') m.roof.roughness = Number.NaN; // NaN before packing too: unchanged
        m.a.updateMatrix(); m.b.updateMatrix();
        const r = packFarGroups(m.l, findPumps(m.l.group), { renderer: {}, scene: new Scene(), camera: new PerspectiveCamera() }, { flat });
        if (!r) throw new Error(`${name}: nothing packed`);
        expect(r.check(), name).toBe(false);
        edit(m);
        out.push(r.check(), r.check());
      }
      expect(out.slice(2), name).toEqual(out.slice(0, 2));
      expect(out[0], name).toBe(name !== 'nothing' && name !== 'NaN stays NaN');
      expect(out[1], name).toBe(false); // put back once: nothing left to check
    }
  });
});
