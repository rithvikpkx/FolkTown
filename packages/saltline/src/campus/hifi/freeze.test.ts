import { Group, Matrix4, Object3D, PointLight, Scene, Vector3 } from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFreezer, NEVER, WATCH } from './freeze.js';

type Rec = { name: string; group: Group; warming?: boolean; interior?: { state: string } };
type Freezer = NonNullable<ReturnType<typeof createFreezer>>;

/** A module at (x, 1, z), turned, with `n` children of `m` grandchildren each, all placed, turned and scaled. */
function module(name: string, x: number, z: number, n = 3, m = 2): Rec {
  const group = new Group();
  group.name = name;
  group.position.set(x, 1, z);
  group.rotation.y = 0.3;
  for (let i = 0; i < n; i++) {
    const c = new Group();
    c.name = `${name}/c${i}`;
    c.position.set(i * 2, 0.5, -i);
    c.rotation.x = 0.1 * i;
    c.scale.setScalar(1 + i * 0.1);
    group.add(c);
    for (let j = 0; j < m; j++) {
      const d = new Object3D();
      d.name = `${name}/c${i}/d${j}`;
      d.position.set(j, j * 0.25, 1);
      d.rotation.z = 0.2 * j;
      c.add(d);
    }
  }
  return { name, group };
}

/** A scene with a moved level root and `n` modules under it. */
function world(n = 3) {
  const scene = new Scene();
  const root = new Group();
  root.name = 'level-root';
  root.position.set(5, -2, 7);
  scene.add(root);
  const mods = Array.from({ length: n }, (_, i) => module(`m${i}`, i * 40, -i * 30));
  for (const l of mods) root.add(l.group);
  return { scene, root, mods };
}

/** The i-th module (throws when there is none). */
const nth = (mods: Rec[], i: number): Rec => {
  const l = mods[i];
  if (!l) throw new Error(`no module ${i}`);
  return l;
};

/** The object at a path of child indices under o (throws when there is none). */
const at = (o: Object3D, ...path: number[]): Object3D => {
  let q = o;
  for (const i of path) {
    const c = q.children[i];
    if (!c) throw new Error(`no child ${i} under ${q.name}`);
    q = c;
  }
  return q;
};

/** Names of the objects whose world matrix is not exactly the one three's full update computes. */
function stale(scene: Scene): string[] {
  const bad: string[] = [];
  const walk = (o: Object3D, pw: Matrix4 | null) => {
    const local = o.matrixAutoUpdate
      ? new Matrix4().compose(o.position, o.quaternion, o.scale)
      : o.matrix.clone();
    const w = pw ? new Matrix4().multiplyMatrices(pw, local) : local;
    if (!w.equals(o.matrixWorld)) bad.push(o.name || o.type);
    for (const c of o.children) walk(c, w);
  };
  walk(scene, null);
  return bad;
}

/** What WebGLRenderer.render does first. */
const render = (scene: Scene) => scene.updateMatrixWorld();

let fz: Freezer | null = null;
afterEach(() => {
  fz?.dispose();
  fz = null;
  vi.restoreAllMocks();
});
const freeze = (scene: Scene, mods: Rec[], ready = () => true): Freezer => {
  const f = createFreezer({ scene }, { on: true, ready });
  if (!f) throw new Error('no freezer');
  fz = f;
  for (const l of mods) f.add(l);
  return f;
};

describe('freezing static hotspot modules', () => {
  it('skips frozen modules in the renderer scene update and keeps every world matrix', () => {
    const { scene, mods } = world();
    const f = freeze(scene, mods);
    render(scene); // full update, records
    expect(f.stats.skips).toBe(0);
    render(scene);
    render(scene);
    expect(f.stats.skips).toBe(6);
    expect(stale(scene)).toEqual([]);
    expect(f.report().frozen).toBe(3);
    expect(f.report().objects).toBe(3 * (1 + 3 + 6));
  });

  it('really skips: an object moved without telling anyone keeps its old matrix until the watchdog', () => {
    const { scene, mods } = world();
    const f = freeze(scene, mods);
    render(scene);
    const d = at(nth(mods, 1).group, 2, 1);
    d.position.x += 3;
    render(scene);
    expect(stale(scene)).toEqual(['m1/c2/d1']);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    f.tick();
    expect(f.stats.moved).toEqual(['m1']);
    expect(warn).toHaveBeenCalledTimes(1);
    render(scene);
    expect(stale(scene)).toEqual([]);
    // live for good: later moves show at once, without the watchdog
    d.position.y += 1;
    render(scene);
    expect(stale(scene)).toEqual([]);
    expect(f.report().liveWhy).toEqual(['m1:moved']);
  });

  it('updates a module in full when its root or its parent moves', () => {
    const { scene, root, mods } = world();
    freeze(scene, mods);
    render(scene);
    render(scene);
    nth(mods, 0).group.position.z += 2;
    render(scene);
    expect(stale(scene)).toEqual([]);
    root.rotation.y += 0.5;
    render(scene);
    expect(stale(scene)).toEqual([]);
    const g = nth(mods, 2).group;
    g.matrixAutoUpdate = false;
    g.matrix.makeTranslation(1, 2, 3);
    render(scene);
    expect(stale(scene)).toEqual([]);
  });

  it('gives an object added deep in a frozen module its world matrix, and handles removing and re-adding', () => {
    const { scene, mods } = world();
    const f = freeze(scene, mods);
    render(scene);
    render(scene);
    const m1 = nth(mods, 1).group;
    const c = at(m1, 1);
    const leaf = new Object3D();
    leaf.name = 'leaf';
    leaf.position.set(0.5, 0.5, 0.5);
    at(c, 0).add(leaf);
    render(scene);
    expect(stale(scene)).toEqual([]);
    expect(leaf.matrixWorld.equals(new Matrix4())).toBe(false);
    const skips = f.stats.skips;
    render(scene);
    expect(f.stats.skips).toBe(skips + 3);
    // remove a branch, move it, put it back elsewhere in the module
    m1.remove(c);
    render(scene);
    c.position.set(9, 9, 9);
    at(m1, 0).add(c);
    render(scene);
    expect(stale(scene)).toEqual([]);
    // attach (keeps the world transform) and clear
    nth(mods, 2).group.attach(leaf);
    render(scene);
    expect(stale(scene)).toEqual([]);
    at(nth(mods, 0).group, 0).clear();
    render(scene);
    expect(stale(scene)).toEqual([]);
    expect(f.stats.resync).toBe(0);
  });

  it('runs any update other than the renderer scene update in full', () => {
    const { scene, root, mods } = world();
    freeze(scene, mods);
    render(scene);
    const g = nth(mods, 0).group;
    const d = at(g, 0, 0);
    d.position.x += 1;
    scene.updateMatrixWorld(true);
    expect(stale(scene)).toEqual([]);
    d.position.x += 1;
    root.updateMatrixWorld(true);
    expect(stale(scene)).toEqual([]);
    d.position.x += 1;
    g.updateMatrixWorld();
    expect(stale(scene)).toEqual([]);
    // and the record taken there is current: the renderer's next update skips with nothing stale
    render(scene);
    expect(stale(scene)).toEqual([]);
  });

  it('leaves the modules that move objects alone', () => {
    const { scene, root, mods } = world(1);
    const name = [...NEVER][0] as string;
    const air = module(name, 100, 100);
    root.add(air.group);
    const f = freeze(scene, [...mods, air]);
    expect(Object.hasOwn(air.group, 'updateMatrixWorld')).toBe(false);
    expect(f.stats.never).toEqual([name]);
    render(scene);
    render(scene);
    at(air.group, 0, 0).rotation.y += 0.7;
    render(scene);
    expect(stale(scene)).toEqual([]);
  });

  it('updates a warming module, or one building its interior, in full until it is done', () => {
    const { scene, mods } = world(2);
    const late = nth(mods, 0);
    late.warming = true;
    const house = nth(mods, 1);
    const interior = { state: 'building' };
    house.interior = interior;
    const f = freeze(scene, mods);
    render(scene);
    render(scene);
    expect(f.stats.skips).toBe(0);
    at(late.group, 0).position.y += 1;
    at(house.group, 1).position.y += 1;
    render(scene);
    expect(stale(scene)).toEqual([]);
    expect(f.report().liveWhy).toEqual(['m0:warming', 'm1:interior']);
    late.warming = false;
    interior.state = 'built';
    render(scene);
    render(scene);
    expect(f.stats.skips).toBe(2);
  });

  it('freezes nothing before the game is ready', () => {
    const { scene, mods } = world(2);
    let ready = false;
    const f = freeze(scene, mods, () => ready);
    render(scene);
    at(nth(mods, 0).group, 0).position.x += 1;
    render(scene);
    expect(stale(scene)).toEqual([]);
    expect(f.stats.skips).toBe(0);
    ready = true;
    render(scene);
    render(scene);
    expect(f.stats.skips).toBe(2);
  });

  it('stays frozen when a light inside is asked for its world position', () => {
    const { scene, mods } = world(1);
    const lamp = new PointLight(0xffffff, 1, 10);
    lamp.position.set(1, 3, 1);
    at(nth(mods, 0).group, 1).add(lamp);
    const f = freeze(scene, mods);
    render(scene);
    const p = lamp.getWorldPosition(new Vector3());
    render(scene);
    expect(f.stats.skips).toBe(1);
    expect(lamp.getWorldPosition(new Vector3()).equals(p)).toBe(true);
    f.tick();
    expect(f.stats.moved).toEqual([]);
    expect(stale(scene)).toEqual([]);
  });

  it('watchdog: goes through every frozen object, WATCH a frame, and catches a moved matrix or a hidden child', () => {
    const { scene, root, mods } = world(3);
    const big = module('big', 0, 200, 40, 30); // 1 + 40 + 1200 objects
    root.add(big.group);
    const f = freeze(scene, [...mods, big]);
    render(scene);
    // an object whose matrix is set by hand
    const last = at(big.group, 39, 29);
    last.matrixAutoUpdate = false;
    big.group.updateMatrixWorld(); // (an explicit update: records the matrix)
    render(scene);
    last.matrix.makeTranslation(4, 4, 4);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const frames = Math.ceil((27 + 1240) / WATCH) + 1;
    for (let i = 0; i < frames && !f.stats.moved.length; i++) f.tick();
    expect(f.stats.moved).toEqual(['big']);
    render(scene);
    expect(stale(scene)).toEqual([]);
    // a child pushed without add() (no structure event): found and re-recorded, not made live
    const c = at(nth(mods, 0).group, 0);
    const extra = new Object3D();
    extra.position.set(1, 1, 1);
    extra.parent = c;
    c.children.push(extra);
    for (let i = 0; i < 4 && !f.stats.resync; i++) f.tick();
    expect(f.stats.resync).toBe(1);
    render(scene);
    expect(stale(scene)).toEqual([]);
    expect(f.stats.moved).toEqual(['big']);
  });

  it('is off by default and then patches nothing; dispose undoes everything', () => {
    const add = Object3D.prototype.add;
    const remove = Object3D.prototype.remove;
    const attach = Object3D.prototype.attach;
    const { scene, mods } = world(1);
    expect(createFreezer({ scene }, { on: false })).toBe(null);
    expect(createFreezer({ scene })).toBe(null); // (no ?frfreeze=1)
    expect(createFreezer({}, { on: true })).toBe(null);
    expect(Object3D.prototype.add).toBe(add);
    const f = freeze(scene, mods);
    expect(Object3D.prototype.add).not.toBe(add);
    render(scene);
    f.dispose();
    f.dispose(); // (twice is harmless)
    expect(Object3D.prototype.add).toBe(add);
    expect(Object3D.prototype.remove).toBe(remove);
    expect(Object3D.prototype.attach).toBe(attach);
    const g = nth(mods, 0).group;
    expect(Object.hasOwn(scene, 'updateMatrixWorld')).toBe(false);
    expect(Object.hasOwn(g, 'updateMatrixWorld')).toBe(false);
    expect('__frz' in g).toBe(false);
  });
});
