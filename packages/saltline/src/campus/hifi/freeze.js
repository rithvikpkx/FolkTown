// frame-rate (A4): hotspot modules that do not move skip three's per-frame matrix update.
//
// Every render call starts with scene.updateMatrixWorld(), which recomposes the local matrix and multiplies the world
// matrix of every object in the scene, hidden or not. The hotspot modules hold about 10k objects, and that update was
// about 7 ms of a frame at a 4x CPU throttle (tools/perf/frame-breakdown.mjs). After a module is built and placed,
// almost none of its objects move again: along its routes, tools/perf/movers.mjs --movers found only the airport's
// beacon head and wind sock under the level root, which their modules' update() turn while shown. Those modules are
// never frozen (NEVER).
//
// A frozen module skips its whole subtree in the renderer's scene update while, since its last full update,
//  - its own position, rotation and scale (or matrix) and its parent's world matrix are unchanged,
//  - nothing was added to or removed from its subtree (Object3D add/remove/attach are watched while a freezer exists),
//  - and it is not warming (a late module) or building an interior, and the game is ready (window.__ready).
// Otherwise it runs the normal update and records the local transform of every object in it. So its world matrices are
// the ones the normal update computes, as long as no object in it moves on its own. A watchdog compares WATCH frozen
// objects a frame, round robin, with that record; a module in which one moved anyway is updated in full from then on
// (stats.moved, one console warning). Any other update (scene.updateMatrixWorld(true), or one called on a module or on
// anything above or inside it) runs in full, as before.
// ?frfreeze=1 turns it on (off by default for now); never in the collision bake (?bake=1).
import { Object3D } from 'three';

const param = (k) =>
  typeof location !== 'undefined' ? new URLSearchParams(location.search).get(k) : null;

/** Modules whose update() turns objects (tools/perf/movers.mjs --movers): never frozen, never touched. */
export const NEVER = new Set(['airport-niswonger', 'airport-field']);
/** Frozen objects the watchdog compares with their record per frame. */
export const WATCH = 512;
/** Record per object: position, quaternion, scale (10) or its matrix (16), then its child count (see put). */
const S = 17;

const same = (a, b) => a === b || (Number.isNaN(a) && Number.isNaN(b));

/** Write o's local transform at s[i]. The last slot is the child count, negative (-1 - n) for a matrix record. */
const put = (o, s, i) => {
  if (o.matrixAutoUpdate) {
    const p = o.position;
    const q = o.quaternion;
    const c = o.scale;
    s[i] = p.x;
    s[i + 1] = p.y;
    s[i + 2] = p.z;
    s[i + 3] = q.x;
    s[i + 4] = q.y;
    s[i + 5] = q.z;
    s[i + 6] = q.w;
    s[i + 7] = c.x;
    s[i + 8] = c.y;
    s[i + 9] = c.z;
    s[i + 16] = o.children.length;
  } else {
    s.set(o.matrix.elements, i);
    s[i + 16] = -1 - o.children.length;
  }
};

/** 0: o is as recorded at s[i]; 1: it moved; 2: its child count or its matrixAutoUpdate changed. */
const check = (o, s, i) => {
  const n = o.children.length;
  if (o.matrixAutoUpdate) {
    if (s[i + 16] !== n) return 2;
    const p = o.position;
    const q = o.quaternion;
    const c = o.scale;
    return same(s[i], p.x) &&
      same(s[i + 1], p.y) &&
      same(s[i + 2], p.z) &&
      same(s[i + 3], q.x) &&
      same(s[i + 4], q.y) &&
      same(s[i + 5], q.z) &&
      same(s[i + 6], q.w) &&
      same(s[i + 7], c.x) &&
      same(s[i + 8], c.y) &&
      same(s[i + 9], c.z)
      ? 0
      : 1;
  }
  if (s[i + 16] !== -1 - n) return 2;
  const e = o.matrix.elements;
  for (let k = 0; k < 16; k++) if (!same(s[i + k], e[k])) return 1;
  return 0;
};

// add/remove/attach mark the frozen module they change (clear and removeFromParent go through remove), while at least
// one freezer exists
const P = Object3D.prototype;
let users = 0;
let add0 = null;
let remove0 = null;
let attach0 = null;
const touch = (o) => {
  for (let q = o; q; q = q.parent) {
    const f = q.__frz;
    if (f) {
      f.dirty = true;
      return;
    }
  }
};
const hook = () => {
  if (users++) return;
  add0 = P.add;
  remove0 = P.remove;
  attach0 = P.attach;
  P.add = function (...a) {
    touch(this);
    return add0.apply(this, a);
  };
  P.remove = function (...a) {
    touch(this);
    return remove0.apply(this, a);
  };
  P.attach = function (o) {
    touch(this);
    return attach0.call(this, o);
  };
};
const unhook = () => {
  if (--users) return;
  P.add = add0;
  P.remove = remove0;
  P.attach = attach0;
};

const isReady = () => typeof window === 'undefined' || !!window.__ready;

/**
 * Freezer for the hotspot modules of G.scene, or null when off (no patching at all then).
 * add(l): a hotspot record ({ name, group, warming?, interior? }) whose group is a child of the level root.
 * tick(): once a frame, after the modules' update(): the watchdog.
 * stats: roots, frozen and live module counts, frozen objects, full updates, skips, renderer scene updates, moved
 * (modules the watchdog made live), resync (structure changes found by the watchdog), never (excluded modules seen).
 * report(): the same, with the names of the modules not frozen and why. dispose(): undo everything.
 */
export function createFreezer(
  G,
  { on = param('frfreeze') === '1' && param('bake') !== '1', ready = isReady } = {},
) {
  if (!on || !G?.scene) return null;
  const scene = G.scene;
  const mods = [];
  const stats = {
    roots: 0,
    frozen: 0,
    live: 0,
    objects: 0,
    full: 0,
    skips: 0,
    renders: 0,
    moved: [],
    resync: 0,
    never: [],
  };
  let inScene = 0;
  let started = false; // (the game was ready at a scene update: nothing is frozen before)
  const ok = (f) => started && !f.never && !f.l.warming && f.l.interior?.state !== 'building';

  // the renderer's scene update (no force) may skip frozen modules
  const hadScene = Object.hasOwn(scene, 'updateMatrixWorld');
  const sceneUpdate = scene.updateMatrixWorld;
  const wrapped = function (force) {
    if (force === true) return sceneUpdate.call(this, force);
    if (!started) started = !!ready();
    inScene++;
    stats.renders++;
    try {
      return sceneUpdate.call(this, force);
    } finally {
      inScene--;
    }
  };
  scene.updateMatrixWorld = wrapped;
  hook();

  const record = (g, f) => {
    if (!f.list || f.dirty) {
      const L = f.list || [];
      L.length = 0;
      const st = [g];
      while (st.length) {
        const c = st.pop().children;
        for (let i = 0; i < c.length; i++) {
          L.push(c[i]);
          st.push(c[i]);
        }
      }
      f.list = L;
      if (!f.snap || f.snap.length < L.length * S) f.snap = new Float64Array(L.length * S);
    }
    const L = f.list;
    const s = f.snap;
    for (let k = 0; k < L.length; k++) put(L[k], s, k * S);
    put(g, f.own, 0);
    f.pw.set(g.parent.matrixWorld.elements);
    f.parent = g.parent;
    f.dirty = false;
  };
  // the module root as recorded, under the same parent with the same world matrix
  const rootKept = (g, f) => {
    if (g.parent !== f.parent || check(g, f.own, 0) !== 0) return false;
    const e = g.parent.matrixWorld.elements;
    const w = f.pw;
    for (let k = 0; k < 16; k++) if (!same(w[k], e[k])) return false;
    return true;
  };
  const update = function (force) {
    const f = this.__frz;
    if (inScene > 0 && f.list && !f.dirty && this.parent && ok(f) && rootKept(this, f)) {
      stats.skips++;
      return;
    }
    f.orig.call(this, force);
    stats.full++;
    if (this.parent && ok(f)) record(this, f);
    else f.list = null;
  };

  const flag = (f, r, o) => {
    f.dirty = true;
    if (r === 2) {
      stats.resync++;
      return;
    }
    f.never = true;
    f.list = null;
    stats.moved.push(f.l.name);
    console.warn(
      '[freeze]',
      f.l.name,
      'moved',
      o.name || o.type,
      'while frozen; its matrices are updated every frame from now on',
    );
  };
  let wi = 0;
  let wo = 0;
  let frames = 0;
  let gone = false;
  const count = () => {
    let fr = 0;
    let n = 0;
    for (const f of mods) {
      if (f.list && !f.dirty && !f.never) {
        fr++;
        n += f.list.length + 1;
      }
    }
    stats.roots = mods.length;
    stats.frozen = fr;
    stats.live = mods.length - fr;
    stats.objects = n;
  };

  return {
    stats,
    add(l) {
      const g = l?.group;
      if (!g || g.__frz) return;
      if (NEVER.has(l.name)) {
        stats.never.push(l.name);
        return;
      }
      const f = {
        l, // the hotspot record
        g, // its group
        orig: g.updateMatrixWorld, // the group's own updateMatrixWorld, if it had one, else three's
        hadOwn: Object.hasOwn(g, 'updateMatrixWorld'),
        list: null, // every object under g at the last record, or null: no record
        snap: null, // their local transforms (S numbers each, see put)
        own: new Float64Array(S), // g's local transform
        pw: new Float64Array(16), // g's parent's world matrix
        parent: null, // g's parent
        dirty: true, // something was added or removed under g since the record
        never: false, // the watchdog saw an object in it move: updated in full for good
      };
      Object.defineProperty(g, '__frz', { value: f, configurable: true, writable: true });
      g.updateMatrixWorld = update;
      mods.push(f);
      stats.roots = mods.length;
    },
    tick() {
      if (++frames % 30 === 0) count();
      if (!started || !mods.length) return;
      let budget = WATCH;
      for (let v = 0; v <= mods.length && budget > 0; v++) {
        if (wi >= mods.length) {
          wi = 0;
          wo = 0;
        }
        const f = mods[wi];
        const L = f.list;
        if (L && !f.dirty && !f.never && wo < L.length) {
          const end = Math.min(L.length, wo + budget);
          budget -= end - wo;
          let k = wo;
          for (; k < end; k++) {
            const r = check(L[k], f.snap, k * S);
            if (r) {
              flag(f, r, L[k]);
              break;
            }
          }
          if (k === end && end < L.length) {
            wo = end; // budget used up inside this module: go on from here next frame
            break;
          }
        }
        wi++;
        wo = 0;
      }
    },
    report() {
      count();
      const why = (f) =>
        f.never
          ? 'moved'
          : f.l.warming
            ? 'warming'
            : f.l.interior?.state === 'building'
              ? 'interior'
              : !started
                ? 'not ready'
                : 'pending';
      const live = mods.filter((f) => !(f.list && !f.dirty && !f.never));
      return { ...stats, liveWhy: live.map((f) => `${f.l.name}:${why(f)}`) };
    },
    dispose() {
      if (gone) return;
      gone = true;
      for (const f of mods) {
        const g = f.g;
        if (g.updateMatrixWorld === update) {
          if (f.hadOwn) g.updateMatrixWorld = f.orig;
          else delete g.updateMatrixWorld;
        }
        delete g.__frz;
      }
      mods.length = 0;
      if (scene.updateMatrixWorld === wrapped) {
        if (hadScene) scene.updateMatrixWorld = sceneUpdate;
        else delete scene.updateMatrixWorld;
      }
      unhook();
    },
  };
}
