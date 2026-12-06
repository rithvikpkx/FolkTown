import { BoxGeometry, BufferAttribute, Color, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Scene } from 'three';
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

/** frame-rate (3.): two clusters at x = -40 and 40, each with its own near and far group swapped by its own pump at 100 m,
 *  and far meshes at the identity with their place in their vertices, as alt-dorms-north-cover's Buf meshes are. The walls
 *  share one textured material across the clusters (wA1 indexed with groups, wA2 not indexed); the roof's is used once. */
function tmod() {
  const group = new Group();
  const wall = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  wall.map = { isTexture: true } as never;
  const roof = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  roof.map = { isTexture: true } as never;
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: MeshStandardMaterial, indexed = true) => {
    const g = new BoxGeometry(w, h, d).translate(x, y, z), o = new Mesh(indexed ? g : g.toNonIndexed(), m);
    o.castShadow = true;
    return o;
  };
  const cluster = (x: number) => {
    const near = new Group(), far = new Group();
    far.visible = false;
    near.add(box(1, 1, 1, x, 0.5, 0, wall));
    const pump = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    pump.frustumCulled = false;
    pump.onBeforeRender = (_r, _s, cam) => { const f = Math.hypot(cam.position.x - x, cam.position.z) > 100 + (far.visible ? -10 : 0); far.visible = f; near.visible = !f; };
    group.add(near, far, pump);
    return { near, far, pump };
  };
  const A = cluster(-40), B = cluster(40);
  const wA1 = box(10, 10, 10, -45, 5, 0, wall), wA2 = box(4, 4, 4, -35, 2, 6, wall, false);
  const wB1 = box(10, 8, 10, 40, 4, 0, wall), rB = box(10, 1, 10, 40, 8.5, 0, roof);
  A.far.add(wA1, wA2);
  B.far.add(wB1, rB);
  return { l: { group, centre: { x: 0, z: 0 }, radius: 60, base: 0, hide: 650, name: 'tm' }, group, A, B, wA1, wA2, wB1, rB, wall, roof };
}
type T = ReturnType<typeof tmod>;

/** pack t's module as installHotspots does: in the scene, a pump driver, packed with the driver's after(), then the driver
 *  takes the pumps. render(x, z): a scene render from (x, 2, z) as far as the driver sees it. offs(): hooks removed. */
function tpack(t: T, { after = true } = {}) {
  const scene = new Scene(), camera = new PerspectiveCamera();
  camera.position.set(0, 2, 0);
  scene.add(t.group);
  const d = createPumpDriver(scene), pumps = findPumps(t.group);
  let offs = 0;
  const hook = (fn: () => void) => {
    const off = d.after(fn);
    return () => {
      offs++;
      off();
    };
  };
  const r = packFarGroups(t.l, pumps, { renderer: {}, scene, camera }, { after: after ? hook : null });
  d.add(pumps, t.group);
  const render = (x: number, z: number) => {
    camera.position.set(x, 2, z);
    scene.onBeforeRender({} as never, scene, camera, null as never, null as never, null as never);
  };
  return { r, d, render, offs: () => offs };
}
const unions = (t: T) => t.group.children.filter((o) => o.name === 'far:texpack') as Mesh[];
const attr = (o: Mesh, k: string) => o.geometry.getAttribute(k) as BufferAttribute;
const raw = (a: BufferAttribute) => new Uint8Array(a.array.buffer, a.array.byteOffset, a.array.byteLength);
/** the bytes of attribute k of the meshes, one after another */
const cat = (ms: Mesh[], k: string) => {
  const ps = ms.map((m) => raw(attr(m, k))), out = new Uint8Array(ps.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of ps) {
    out.set(p, o);
    o += p.length;
  }
  return out;
};
const parentsAre = (pairs: [Mesh, Group | null][]) => pairs.every(([o, p]) => o.parent === p);

describe('same-material far merge (frame-rate, far-pack.js 3.)', () => {
  it('merges far meshes that share a material across far groups: attributes copied bit for bit, sources detached', () => {
    const t = tmod(), { r } = tpack(t);
    if (!r?.tex) throw new Error('nothing merged');
    expect(r.packs.length).toBe(0); // (textured: nothing for 2.)
    expect([r.tex.unions, r.tex.meshesIn, r.tex.meshesOut]).toEqual([1, 3, 1]);
    const all = unions(t);
    expect(all.length).toBe(1);
    const u = all[0];
    expect(u.material).toBe(t.wall);
    expect(u.parent).toBe(t.group);
    expect(parentsAre([[t.wA1, null], [t.wA2, null], [t.wB1, null], [t.rB, t.B.far]])).toBe(true); // (the roof's material is used once)
    expect([u.castShadow, u.receiveShadow, u.renderOrder, u.layers.mask, u.frustumCulled]).toEqual([true, false, 0, 1, true]);
    for (const k of ['position', 'normal', 'uv']) expect(raw(attr(u, k)), k).toEqual(cat([t.wA1, t.wA2, t.wB1], k));
    // the index: each source's triangles in turn (an indexed one's own index, offset; a non-indexed one's vertices in order).
    // The camera is near both clusters: nothing drawn yet, so it is still the full list
    const own = (o: Mesh) => Array.from((o.geometry.index as BufferAttribute).array);
    const want = [...own(t.wA1), ...Array.from({ length: 36 }, (_, j) => 24 + j), ...own(t.wB1).map((i) => i + 60)];
    expect(Array.from((u.geometry.index as BufferAttribute).array)).toEqual(want);
    expect(u.geometry.index?.array).toBeInstanceOf(Uint16Array);
    expect([u.visible, u.geometry.drawRange.count]).toEqual([false, 0]);
    expect(r.tex.bytes).toBe(84 * 3 * 4 * 2 + 84 * 2 * 4 + 108 * 2 * 2); // position, normal, uv; both index arrays
    expect(Number.isFinite(u.geometry.boundingSphere?.radius)).toBe(true);
  });

  it('draws, in every render right after the pumps, the triangles of the far groups shown, rewriting the index only when they change', () => {
    const t = tmod(), p = tpack(t), tex = p.r?.tex;
    if (!tex) throw new Error('nothing merged');
    const u = unions(t)[0], ix = u.geometry.index as BufferAttribute, master = Array.from(ix.array);
    const state = () => ({ visible: u.visible, count: u.geometry.drawRange.count, idx: Array.from(ix.array.slice(0, u.geometry.drawRange.count)) });
    p.render(100, 0); // 140 m from A: its far group; 60 m from B: its near group
    expect([t.A.far.visible, t.B.far.visible]).toEqual([true, false]);
    expect(state()).toEqual({ visible: true, count: 72, idx: master.slice(0, 72) });
    expect(ix.updateRanges).toEqual([{ start: 0, count: 72 }]);
    const v = ix.version;
    p.render(100, 0); // nothing changed: no rewrite, no upload
    expect([tex.writes, ix.version]).toEqual([1, v]);
    p.render(-100, 0); // B's far group only
    expect(state()).toEqual({ visible: true, count: 36, idx: master.slice(72) });
    p.render(0, 500); // both
    expect(state()).toEqual({ visible: true, count: 108, idx: master });
    p.render(0, 0); // neither: hidden, nothing to upload
    expect([u.visible, u.geometry.drawRange.count, tex.writes]).toEqual([false, 0, 4]);
    // while the module is hidden its pumps and the gate wait; shown again, both catch up in the same render
    t.group.visible = false;
    p.render(0, 500);
    expect(tex.writes).toBe(4);
    t.group.visible = true;
    p.render(0, 500);
    expect([tex.writes, u.visible, u.geometry.drawRange.count]).toEqual([5, true, 108]);
  });

  it('runs after() hooks in every render right after the pumps, until removed', () => {
    const m = module(), scene = new Scene(), camera = new PerspectiveCamera();
    scene.add(m.l.group);
    const d = createPumpDriver(scene), seen: boolean[] = [];
    d.add([m.pump]);
    const off = d.after(() => seen.push(m.far.visible));
    camera.position.set(500, 2, 0);
    scene.onBeforeRender({} as never, scene, camera, null as never, null as never, null as never);
    expect(seen).toEqual([true]); // the flip this render made
    off();
    camera.position.set(0, 2, 0);
    scene.onBeforeRender({} as never, scene, camera, null as never, null as never, null as never);
    expect(seen).toEqual([true]);
    expect(m.far.visible).toBe(false);
  });

  it('merges only what gives the same pixels, and leaves the rest as it was', () => {
    // [what, edit, the meshes merged (none: nothing at all)]
    const cases: [string, (t: T) => void, (t: T) => Mesh[]][] = [
      ['material copies', (t) => { t.wB1.material = t.wall.clone(); }, (t) => [t.wA1, t.wA2]], // (and within one far group too)
      ['glossy (probes.js)', (t) => { t.wall.roughness = 0.2; }, () => []],
      ['plain glass (glass.js)', (t) => { t.wall.roughness = 0.1; t.wall.metalness = 0.5; t.wall.userData.campusProbe = false; }, () => []],
      ['named glass', (t) => { t.wall.name = 'window_band'; }, () => []],
      ['transparent', (t) => { t.wall.transparent = true; }, () => []],
      ['tree wind (uTime)', (t) => { t.wall.userData.uTime = { value: 0 }; }, () => []],
      ['a near shrub with the material (night.js tree flag)', (t) => { t.A.near.children[0].name = 'shrub'; }, () => []],
      ['hooked meshes', (t) => { for (const o of [t.wA1, t.wA2, t.wB1]) o.onBeforeRender = () => {}; }, () => []],
      ['far groups moved', (t) => { t.A.far.position.y = 0.5; t.B.far.position.y = 0.5; }, () => []],
      ['one far group moved', (t) => { t.B.far.position.y = 0.5; }, (t) => [t.wA1, t.wA2]],
      ['a source moved', (t) => { t.wA1.position.x = 1; }, (t) => [t.wA2, t.wB1]],
      ['a source casting no shadow', (t) => { t.wB1.castShadow = false; }, (t) => [t.wA1, t.wA2]],
      ['another attribute layout', (t) => { t.wB1.geometry.setAttribute('color', new BufferAttribute(new Float32Array(24 * 3).fill(1), 3)); }, (t) => [t.wA1, t.wA2]],
      ['a sub-group at the identity', (t) => { const s = new Group(); t.B.far.add(s); s.add(t.wB1); }, (t) => [t.wA1, t.wA2, t.wB1]],
      ['a rotated sub-group', (t) => { const s = new Group(); s.rotation.y = 0.1; s.updateMatrix(); t.B.far.add(s); s.add(t.wB1); }, (t) => [t.wA1, t.wA2]],
    ];
    for (const [name, edit, merged] of cases) {
      const t = tmod();
      edit(t);
      const home = new Map<Mesh, Group | null>([t.wA1, t.wA2, t.wB1, t.rB].map((o) => [o, o.parent as Group | null]));
      const { r } = tpack(t), want = merged(t);
      if (!want.length) {
        expect(r, name).toBeNull();
        continue;
      }
      if (!r?.tex) throw new Error(`${name}: nothing merged`);
      expect(r.tex.meshesIn, name).toBe(want.length);
      for (const [o, par] of home) expect(o.parent, name).toBe(want.includes(o) ? null : par);
    }
  });

  it('puts the far groups back the first time a merged source, a parent of one or a merged mesh changes', () => {
    const edits: [string, (t: T, u: Mesh) => void, boolean][] = [
      ['nothing', () => {}, false],
      ['far group shown (the gate reads that)', (t) => { t.A.far.visible = true; }, false],
      ['source moved', (t) => { t.wA2.position.x = 1e-9; }, true],
      ['source hidden', (t) => { t.wB1.visible = false; }, true],
      ['source uvs rewritten', (t) => { attr(t.wA1, 'uv').needsUpdate = true; }, true],
      ['source geometry swapped', (t) => { t.wA1.geometry = t.wA1.geometry.clone(); }, true],
      ['source material swapped', (t) => { t.wB1.material = t.roof; }, true],
      ['source put back by a kit', (t) => { t.A.far.add(t.wA1); }, true],
      ['source shadow flag', (t) => { t.wA1.castShadow = false; }, true],
      ['far group moved', (t) => { t.B.far.position.z = 2; }, true],
      ['far group moved elsewhere', (t) => { t.A.near.add(t.A.far); }, true],
      ['merged mesh removed', (t, u) => { t.group.remove(u); }, true],
      ['merged mesh shadow flag', (_t, u) => { u.receiveShadow = true; }, true],
      ['material made transparent', (t) => { t.wall.transparent = true; }, true],
      ['material made glossy', (t) => { t.wall.roughness = 0.3; }, true],
    ];
    for (const [name, edit, want] of edits) {
      const t = tmod(), p = tpack(t), r = p.r;
      if (!r?.tex) throw new Error(`${name}: nothing merged`);
      const u = unions(t)[0];
      expect(r.check(), name).toBe(false);
      edit(t, u);
      expect(r.check(), name).toBe(want);
      expect(r.check(), name).toBe(false); // put back once
      if (!want) continue;
      expect([unions(t).length, r.tex.live, p.offs()], name).toEqual([0, false, 1]);
      expect(parentsAre([[t.wA1, t.A.far], [t.wA2, t.A.far], [t.wB1, t.B.far]]), name).toBe(true);
    }
    // revert() puts everything back too
    const t = tmod(), p = tpack(t);
    p.r?.revert();
    expect([unions(t).length, p.offs()]).toEqual([0, 1]);
    expect(parentsAre([[t.wA1, t.A.far], [t.wA2, t.A.far], [t.wB1, t.B.far]])).toBe(true);
  });

  it('merges the vertex-colour packs of 2. that share a material, and puts them back before a pack is undone', () => {
    const t = tmod(), brick = new MeshStandardMaterial({ color: 0xa04030, roughness: 0.9 });
    const plainBox = (x: number) => {
      const o = new Mesh(new BoxGeometry(2, 2, 2), brick);
      o.position.set(x, 1, 10);
      return o;
    };
    const pA = [plainBox(-45), plainBox(-35)], pB = [plainBox(35), plainBox(45)];
    t.A.far.add(...pA);
    t.B.far.add(...pB);
    const r = tpack(t).r;
    if (!r?.tex) throw new Error('nothing merged');
    expect(r.packs.length).toBe(2);
    const [kA, kB] = r.packs.map((k) => k.merged[0]);
    expect([kA.parent, kB.parent, r.tex.unions]).toEqual([null, null, 2]); // walls; the two packs (one packed material)
    pA[0].position.x += 1;
    expect(r.check()).toBe(true);
    expect(unions(t).length).toBe(0);
    expect(kA.parent).toBeNull(); // A's pack undone: its sources back
    expect(parentsAre([[pA[0], t.A.far], [pA[1], t.A.far], [pB[0], null], [t.wB1, t.B.far]])).toBe(true);
    expect(kB.parent).toBe(t.B.far); // B's pack back in its far group, still packed
    expect(r.check()).toBe(false);
    r.revert();
    expect(parentsAre([[pB[0], t.B.far], [pB[1], t.B.far]])).toBe(true);
    expect(kB.parent).toBeNull();
  });

  it('uses a 32-bit index above 65535 vertices (65535 restarts a primitive)', () => {
    const t = tmod();
    const plane = (x: number) => {
      const o = new Mesh(new PlaneGeometry(10, 10, 200, 200).translate(x, 5, 20), t.wall);
      o.castShadow = true; // (as the walls: one merged mesh)
      return o;
    };
    t.A.far.add(plane(-40));
    t.B.far.add(plane(40));
    const r = tpack(t).r, all = unions(t);
    expect([r?.tex?.meshesIn, all.length]).toEqual([5, 1]);
    const I = (all[0].geometry.index as BufferAttribute).array;
    expect(I).toBeInstanceOf(Uint32Array);
    expect(Math.max(...I.subarray(I.length - 1000))).toBe(84 + 2 * 40401 - 1);
  });

  it('without the driver (after: null) packs as before', () => {
    const t = tmod(), p = tpack(t, { after: false });
    expect(p.r).toBeNull();
    expect(unions(t).length).toBe(0);
    expect(parentsAre([[t.wA1, t.A.far], [t.wA2, t.A.far], [t.wB1, t.B.far]])).toBe(true);
    const a = module(), b = module(), G = () => ({ renderer: {}, scene: new Scene(), camera: new PerspectiveCamera() });
    const ra = packFarGroups(a.l, findPumps(a.l.group), G()), rb = packFarGroups(b.l, findPumps(b.l.group), G(), { after: createPumpDriver(new Scene()).after });
    if (!ra || !rb) throw new Error('nothing packed');
    expect([rb.tex, rb.meshesIn, rb.meshesOut]).toEqual([null, ra.meshesIn, ra.meshesOut]); // (its textured mesh is alone)
    expect(b.far.children.map((o) => o.name)).toEqual(a.far.children.map((o) => o.name));
  });
});
