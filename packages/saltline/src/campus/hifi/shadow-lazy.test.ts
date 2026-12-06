import type { WebGLRenderer } from 'three';
import {
  BoxGeometry,
  BufferAttribute,
  DirectionalLight,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  Plane,
  Scene,
  Skeleton,
  SkinnedMesh,
  Sphere,
  SpotLight,
  Texture,
  Vector3,
  VSMShadowMap,
  WebGLRenderTarget,
} from 'three';
import { describe, expect, it, vi } from 'vitest';
import { installLazyShadow, lazyShadow, MAX_AGE } from './shadow-lazy.js';

/** The game's set-up in miniature: a level root with a static caster, a sun whose 80 m box is centred on c, a camera. */
function world({ verify = false } = {}) {
  const scene = new Scene();
  const root = new Group();
  root.name = 'level';
  scene.add(root);
  const building = new Mesh(new BoxGeometry(10, 20, 10), new MeshBasicMaterial());
  building.name = 'building';
  building.castShadow = true;
  building.position.set(5, 10, 5);
  root.add(building);
  const camera = new PerspectiveCamera();
  scene.add(camera);
  const sun = new DirectionalLight();
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -41,
    right: 41,
    bottom: -45,
    top: 45,
    near: 1,
    far: 420,
  });
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun, sun.target);
  const dir = new Vector3(0.3, 1, 0.2).normalize();
  const centre = (x: number, z: number) => {
    sun.target.position.set(x, 21, z);
    sun.position.copy(sun.target.position).addScaledVector(dir, 200);
    sun.target.updateMatrixWorld(true);
    sun.updateMatrixWorld(true);
  };
  centre(0, 0);
  /** a bot-like caster outside the level root, at (x, 1, z) */
  const prop = (x: number, z: number) => {
    const m = new Mesh(new BoxGeometry(1, 2, 1), new MeshBasicMaterial());
    m.castShadow = true;
    m.position.set(x, 1, z);
    scene.add(m);
    return m;
  };
  let epoch = 0;
  const movers: { group: Group; sphere: Sphere }[] = [];
  const opts = { scene, root, sun, camera, epoch: () => epoch, movers: () => movers, verify };
  const lazy = lazyShadow(opts);
  /** a frame: the render's scene update, then the question at frame k */
  const ask = (k: number) => {
    scene.updateMatrixWorld();
    return lazy.skip(k);
  };
  return {
    scene,
    root,
    building,
    sun,
    camera,
    centre,
    prop,
    lazy,
    ask,
    movers,
    opts,
    bump: () => epoch++,
  };
}

describe('lazyShadow', () => {
  it('keeps the map while nothing changes, and refreshes every MAX_AGE frames', () => {
    const w = world();
    expect(w.ask(0)).toBe(false);
    for (let k = 2; k < MAX_AGE; k += 2) expect(w.ask(k)).toBe(true);
    expect(w.ask(MAX_AGE)).toBe(false);
    expect(w.ask(MAX_AGE + 2)).toBe(true);
    expect(w.lazy.stats.age).toBe(2);
    expect(w.lazy.stats.kept).toBe(MAX_AGE / 2);
  });

  it('refreshes when the sun moves (the player moved), and keeps once it stops', () => {
    const w = world();
    w.ask(0);
    w.centre(0.02, 0);
    expect(w.ask(2)).toBe(false);
    expect(w.ask(4)).toBe(true);
    expect(w.lazy.stats.sun).toBe(1);
  });

  it('refreshes when the shadow projection or the camera layers change', () => {
    const w = world();
    w.ask(0);
    w.sun.shadow.camera.top = 50;
    w.sun.shadow.camera.updateProjectionMatrix();
    expect(w.ask(2)).toBe(false);
    expect(w.ask(4)).toBe(true);
    w.camera.layers.enable(3);
    expect(w.ask(6)).toBe(false);
    expect(w.lazy.stats.sun).toBe(2);
  });

  it('refreshes when the epoch changes (a module shown or hidden)', () => {
    const w = world();
    w.ask(0);
    w.bump();
    expect(w.ask(2)).toBe(false);
    expect(w.ask(4)).toBe(true);
    expect(w.lazy.stats.epoch).toBe(1);
  });

  it('refreshes when the level root gains a child; a scene child counts only when it casts in the box', () => {
    const w = world();
    w.ask(0);
    w.root.add(new Group());
    expect(w.ask(2)).toBe(false);
    w.scene.add(new Group());
    expect(w.ask(4)).toBe(true);
    w.prop(2, 2);
    expect(w.ask(6)).toBe(false);
    expect(w.ask(8)).toBe(true);
    expect(w.lazy.stats.children).toBe(1);
    expect(w.lazy.stats.casters).toBe(1);
  });

  it('does not look under the level root (a building there may move without a refresh until the epoch or the age)', () => {
    const w = world();
    w.ask(0);
    w.building.position.x += 1;
    expect(w.ask(2)).toBe(true);
  });

  it('refreshes after invalidate() (the map was drawn in another render)', () => {
    const w = world();
    w.ask(0);
    w.lazy.invalidate();
    expect(w.ask(2)).toBe(false);
    expect(w.ask(4)).toBe(true);
    expect(w.lazy.stats.other).toBe(1);
  });

  it('refreshes when a caster outside the level root moves in the box, not out of it', () => {
    const w = world();
    const near = w.prop(3, 4);
    const far = w.prop(300, 0);
    w.ask(0);
    far.position.x += 1;
    expect(w.ask(2)).toBe(true);
    near.position.x += 0.01;
    expect(w.ask(4)).toBe(false);
    expect(w.ask(6)).toBe(true);
    expect(w.lazy.stats.casters).toBe(1);
    expect(w.lazy.stats.inBox).toBe(1);
  });

  it('refreshes when a caster leaves the box, enters it, or it or a parent is shown or hidden', () => {
    const w = world();
    const m = w.prop(3, 4);
    const g = new Group();
    w.scene.add(g);
    g.add(w.prop(-4, 2));
    w.ask(0);
    m.position.x = 300;
    expect(w.ask(2)).toBe(false);
    expect(w.ask(4)).toBe(true);
    m.position.x = 3;
    expect(w.ask(6)).toBe(false);
    m.visible = false;
    expect(w.ask(8)).toBe(false);
    expect(w.ask(10)).toBe(true);
    g.visible = false;
    expect(w.ask(12)).toBe(false);
    expect(w.ask(14)).toBe(true);
    g.visible = true;
    expect(w.ask(16)).toBe(false);
    expect(w.lazy.stats.casters).toBe(5);
  });

  it('skips casters not on the main camera layers or not casting, as WebGLShadowMap does', () => {
    const w = world();
    const rig = w.prop(1, 1);
    rig.layers.set(1);
    const flat = w.prop(2, 2);
    flat.castShadow = false;
    w.ask(0);
    rig.position.y += 1;
    flat.position.y += 1;
    expect(w.ask(2)).toBe(true);
    expect(w.lazy.stats.inBox).toBe(0);
  });

  it('refreshes when a caster changes geometry, draw range, buffers, groups, instances or material', () => {
    const w = world();
    const m = w.prop(3, 4);
    const inst = new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial(), 4);
    inst.castShadow = true;
    w.scene.add(inst);
    const multi = w.prop(-3, -4);
    multi.material = [new MeshBasicMaterial(), new MeshBasicMaterial()];
    w.ask(0);
    let k = 2;
    const step = (f: () => void) => {
      f();
      const r = [w.ask(k), w.ask(k + 2)];
      k += 4;
      return r;
    };
    expect(step(() => m.geometry.setDrawRange(0, 12))).toEqual([false, true]);
    expect(
      step(() => {
        const p = m.geometry.attributes.position;
        if (p) p.needsUpdate = true;
      }),
    ).toEqual([false, true]);
    expect(
      step(() => {
        // a new buffer of the same version: told apart by its id
        const p = m.geometry.attributes.position;
        if (p) m.geometry.setAttribute('position', new BufferAttribute(p.array.slice(), 3));
      }),
    ).toEqual([false, true]);
    expect(
      step(() => {
        const gr = multi.geometry.groups[0];
        if (gr) gr.materialIndex = 1;
      }),
    ).toEqual([false, true]);
    expect(
      step(() => {
        m.material = new MeshBasicMaterial();
      }),
    ).toEqual([false, true]);
    expect(
      step(() => {
        (m.material as MeshBasicMaterial).side = 2;
      }),
    ).toEqual([false, true]);
    expect(
      step(() => {
        inst.setMatrixAt(1, new Matrix4().makeTranslation(1, 0, 0));
        inst.instanceMatrix.needsUpdate = true;
      }),
    ).toEqual([false, true]);
    expect(
      step(() => {
        inst.count = 2;
      }),
    ).toEqual([false, true]);
  });

  it("follows an alpha-tested caster's map (version and uv transform), not an opaque one's", () => {
    const w = world();
    const m = w.prop(3, 4);
    const mat = m.material as MeshBasicMaterial;
    mat.map = new Texture();
    w.ask(0);
    mat.map.offset.x = 0.5;
    expect(w.ask(2)).toBe(true);
    mat.alphaTest = 0.5;
    expect(w.ask(4)).toBe(false);
    mat.map.offset.x = 0.25;
    expect(w.ask(6)).toBe(false);
    mat.map.needsUpdate = true;
    expect(w.ask(8)).toBe(false);
    expect(w.ask(10)).toBe(true);
    expect(w.lazy.stats.casters).toBe(3);
  });

  it('always refreshes while a skinned caster, or one with an onBeforeShadow or clipped shadows, is in the box', () => {
    const w = world();
    const s = new SkinnedMesh(new BoxGeometry(), new MeshBasicMaterial());
    s.bind(new Skeleton([]));
    s.castShadow = true;
    s.frustumCulled = false;
    w.scene.add(s);
    expect(w.ask(0)).toBe(false);
    expect(w.ask(2)).toBe(false);
    s.visible = false;
    expect(w.ask(4)).toBe(false);
    expect(w.ask(6)).toBe(true);
    const hooked = w.prop(2, 2);
    hooked.onBeforeShadow = () => {};
    expect(w.ask(8)).toBe(false);
    expect(w.ask(10)).toBe(false);
    hooked.visible = false;
    const clipped = w.prop(-2, 2);
    const mat = clipped.material as MeshBasicMaterial;
    mat.clipShadows = true;
    mat.clippingPlanes = [new Plane(new Vector3(0, 1, 0), 0)];
    expect(w.ask(12)).toBe(false);
    expect(w.ask(14)).toBe(false);
    mat.clippingPlanes = [];
    expect(w.ask(16)).toBe(false);
    expect(w.ask(18)).toBe(true);
  });

  it('refreshes while another light outside the level root casts (needsUpdate is for every light)', () => {
    const w = world();
    const spot = new SpotLight();
    w.scene.add(spot);
    w.ask(0);
    expect(w.ask(2)).toBe(true);
    spot.castShadow = true;
    expect(w.ask(4)).toBe(false);
    expect(w.ask(6)).toBe(false);
    spot.visible = false;
    expect(w.ask(8)).toBe(true);
    expect(w.lazy.stats.lights).toBe(2);
  });

  it('refreshes while a shown mover is in the box', () => {
    const w = world();
    const g = new Group();
    w.root.add(g);
    w.movers.push({ group: g, sphere: new Sphere(new Vector3(500, 0, 0), 20) });
    w.ask(0);
    expect(w.ask(2)).toBe(true);
    const mover = w.movers[0];
    if (!mover) throw new Error('no mover');
    mover.sphere.center.set(10, 5, 0);
    expect(w.ask(4)).toBe(false);
    expect(w.ask(6)).toBe(false);
    g.visible = false;
    expect(w.ask(8)).toBe(true);
    expect(w.lazy.stats.movers).toBe(2);
  });

  it('refreshes when the level is gone or the frame count goes back', () => {
    const w = world();
    w.ask(10);
    expect(w.ask(4)).toBe(false);
    w.scene.remove(w.root);
    expect(w.ask(6)).toBe(false);
    expect(w.ask(8)).toBe(false);
    expect(w.lazy.stats.gone).toBe(2);
  });

  it('leaves sun.shadow as rendered (its matrix and box)', () => {
    const w = world();
    const m0 = w.sun.shadow.matrix.clone();
    w.prop(3, 4);
    w.ask(0);
    w.centre(5, 5);
    w.ask(2);
    expect(w.sun.shadow.matrix.equals(m0)).toBe(true);
    expect(w.sun.shadow.camera.position.equals(new Vector3())).toBe(true);
  });
});

describe('lazyShadow verify', () => {
  it('counts no stale frame while nothing changes', () => {
    const w = world({ verify: true });
    w.prop(3, 4);
    for (let k = 0; k < 20; k += 2) w.ask(k);
    expect(w.lazy.stats.kept).toBe(9);
    expect(w.lazy.stats).toMatchObject({ stale: 0, staleHard: 0, all: 2 });
  });

  it('counts kept frames on which a caster under the level root differs, and says which and how', () => {
    const w = world({ verify: true });
    w.ask(0);
    w.building.position.x += 1;
    expect(w.ask(2)).toBe(true);
    expect(w.ask(4)).toBe(true);
    w.building.position.x -= 1;
    const chunk = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
    chunk.name = 'chunk';
    chunk.castShadow = true;
    w.building.add(chunk);
    expect(w.ask(6)).toBe(true);
    expect(w.lazy.stats.stale).toBe(3);
    expect(w.lazy.stats.staleWhy).toEqual([
      { k: 2, why: 'matrix', now: 'building' },
      { k: 4, why: 'matrix', now: 'building' },
      { k: 6, why: 'set', now: 'chunk in building', was: '-' },
    ]);
    w.bump();
    expect(w.ask(8)).toBe(false);
    expect(w.ask(10)).toBe(true);
    expect(w.lazy.stats.stale).toBe(3);
  });

  it('counts kept frames with a caster under the root that always draws apart (staleHard)', () => {
    const w = world({ verify: true });
    const s = new SkinnedMesh(new BoxGeometry(), new MeshBasicMaterial());
    s.name = 'flag';
    s.bind(new Skeleton([]));
    s.castShadow = true;
    s.frustumCulled = false;
    w.root.add(s);
    w.ask(0);
    expect(w.ask(2)).toBe(true);
    expect(w.lazy.stats).toMatchObject({
      stale: 0,
      staleHard: 1,
      hardWhy: [{ k: 2, now: 'flag' }],
    });
  });
});

/** The renderer as the hook sees it: only its shadowMap. */
function renderer(over: Partial<WebGLRenderer['shadowMap']> = {}) {
  return {
    shadowMap: { enabled: true, autoUpdate: false, needsUpdate: true, type: PCFShadowMap, ...over },
  } as unknown as WebGLRenderer;
}

describe('installLazyShadow', () => {
  /** a render of the scene: three's scene update, then the scene's onBeforeRender, as WebGLRenderer.render */
  const render = (w: ReturnType<typeof world>, r: WebGLRenderer, cam = w.camera) => {
    w.scene.updateMatrixWorld();
    w.scene.onBeforeRender(r, w.scene, cam, null);
    return r.shadowMap.needsUpdate;
  };
  const installed = (verify = false) => {
    const w = world({ verify });
    w.sun.shadow.map = new WebGLRenderTarget(1, 1);
    const prev = vi.fn();
    w.scene.onBeforeRender = prev;
    const lz = installLazyShadow(w.opts);
    return { w, prev, lz };
  };

  it('runs after the hooks already there, and clears needsUpdate only when it keeps the map', () => {
    const { w, prev, lz } = installed();
    const r = renderer();
    expect(render(w, r)).toBe(true);
    expect(prev).toHaveBeenCalledTimes(1);
    expect(prev.mock.contexts[0]).toBe(w.scene);
    expect(prev.mock.calls[0]).toEqual([r, w.scene, w.camera, null]);
    expect(render(w, r)).toBe(false);
    expect(lz.stats).toMatchObject({ calls: 2, kept: 1, age: 1 });
    w.centre(1, 0);
    r.shadowMap.needsUpdate = true;
    expect(render(w, r)).toBe(true);
    expect(lz.stats.sun).toBe(1);
  });

  it('counts frames in main camera renders, and asks nothing when the map is not to be drawn', () => {
    const { w, lz } = installed();
    const r = renderer();
    render(w, r);
    r.shadowMap.needsUpdate = false;
    for (let i = 0; i < MAX_AGE - 1; i++) render(w, r);
    expect(lz.stats.calls).toBe(1);
    r.shadowMap.needsUpdate = true;
    expect(render(w, r)).toBe(true);
    expect(lz.stats.age).toBe(2);
  });

  it('makes the next main render draw after the map is drawn without it (another camera, a new map, autoUpdate)', () => {
    const { w, lz } = installed();
    const r = renderer();
    render(w, r);
    const cube = new PerspectiveCamera();
    expect(render(w, r, cube)).toBe(true);
    expect(render(w, r)).toBe(true);
    expect(lz.stats.other).toBe(1);
    w.sun.shadow.map = null;
    expect(render(w, r)).toBe(true);
    w.sun.shadow.map = new WebGLRenderTarget(1, 1);
    expect(render(w, r)).toBe(true);
    expect(render(w, r)).toBe(false);
    r.shadowMap.autoUpdate = true;
    render(w, r);
    r.shadowMap.autoUpdate = false;
    r.shadowMap.needsUpdate = true;
    expect(render(w, r)).toBe(true);
    expect(lz.stats.other).toBe(3);
  });

  it('never keeps a VSM map, and leaves the renderer alone while the sun does not cast', () => {
    const { w, lz } = installed();
    const r = renderer({ type: VSMShadowMap });
    render(w, r);
    expect(render(w, r)).toBe(true);
    expect(lz.stats.calls).toBe(0);
    r.shadowMap.type = PCFShadowMap;
    w.sun.castShadow = false;
    expect(render(w, r)).toBe(true);
    expect(lz.stats.calls).toBe(0);
  });

  it('comes off with dispose(), and a second install takes the first one off', () => {
    const { w, prev, lz } = installed();
    const r = renderer();
    lz.dispose();
    expect(w.scene.onBeforeRender).toBe(prev);
    const a = installLazyShadow(w.opts);
    const hookA = w.scene.onBeforeRender;
    const outer = vi.fn(function (this: unknown, ...args: Parameters<typeof hookA>) {
      hookA.apply(this, args);
    });
    w.scene.onBeforeRender = outer;
    const b = installLazyShadow(w.opts);
    render(w, r);
    expect(render(w, r)).toBe(false);
    expect(a.stats.calls).toBe(0);
    expect(b.stats.calls).toBe(2);
    expect(outer).toHaveBeenCalledTimes(2);
    expect(prev).toHaveBeenCalledTimes(2);
  });

  it('with verify, keeps the stats of a whole render', () => {
    const { w, lz } = installed(true);
    const r = renderer();
    render(w, r);
    r.shadowMap.needsUpdate = true;
    render(w, r);
    expect(lz.stats).toMatchObject({ kept: 1, stale: 0, all: 1 });
  });
});
