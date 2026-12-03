// net: the collision bake exporter, loaded by boot.js under ?bake=1 (no bots, barrels or audio).
// window.__bake() serialises the live physics world (G.physics, mats.js v_) into FTCB bytes with
// the shared encoder (packages/sim/src/saltline/bake.ts) and returns them base64-encoded with
// counts. window.__bake.probe(b64) runs probe records against the live world, so
// tools/net/collision-bake.mjs can check the bake against it. runProbes and the base64 helpers are
// pure: the tool imports them to run the same records on the port (world.ts).
import { bakeCounts, encodeBake, gridGeometryFor } from '@folktown/sim/saltline';
import { headroomClear } from './headroom.js';

/**
 * Box tags that never go into a bake: barrels (audio.js) and the harbour backdrop (backdrop.js).
 */
export const DROPPED_TAGS = ['explosive', 'backdrop'];
/** arena.js `RADIUS` (not exported there). */
export const ARENA_RADIUS = 110;

/** Doubles per probe record, in and out. */
export const PROBE_STRIDE = 12;
export const PROBE_MOVE = 0;
export const PROBE_RAY = 1;
export const PROBE_GROUND = 2;
export const PROBE_LOS = 3;
export const PROBE_HEADROOM = 4;
export const PROBE_WALK = 5;
export const PROBE_NAV = 6;
/** Walk probes: downward acceleration (m/s²) added before every step. */
export const WALK_GRAVITY = 20;

/** Called by boot.js under ?bake=1, once the level is ready. */
export async function installBakeExport(G) {
  try {
    const [{ Kn }, { ARENAS }] = await Promise.all([
      import('../game/common.js'),
      import('../campus/hifi/arena.js'),
    ]);
    const env = { Kn, ARENAS };
    window.__bake = Object.assign(() => exportBake(G, env), {
      probe: (b64) => probeLive(G, b64),
      refusals: () => bakeRefusals(G, env),
    });
  } catch (e) {
    window.__bakeError = String(e?.stack || e);
    console.error(`[bake] ${window.__bakeError}`);
  }
}

/** Why this page can't be baked (empty when it can): only the full hifi campus is baked. */
export function bakeRefusals(G, { Kn }) {
  const out = [];
  const p = G.params || {};
  const L = G.level;
  if (!L || L.stub) out.push('no level');
  if (G.showcase) out.push(`showcase ?show=${G.showcase}`);
  if (p.walk) out.push('walk mode');
  if (p.level === 'harbour') out.push('harbour level');
  if (p.massing === '0') out.push('?massing=0');
  if (p.colfix === '0') out.push('?colfix=0');
  if (p.hot) out.push(`?hot=${p.hot}`);
  if (p.stubs === '1') out.push('?stubs=1');
  if (p.arena === 'free') out.push('?arena=free');
  const H = L?.hifi;
  if (!H) {
    out.push('not the hifi campus');
    return out;
  }
  if (!G.terrain || G.terrain.flat || !Kn.terrain)
    out.push('flat terrain (?flat=1 or load failure)');
  if (H.hot.failed.length) out.push(`hotspots failed: ${H.hot.failed.join(', ')}`);
  // the audit's corrections name colliders by their place and box: a module edited since has to be audited again
  const stale = H.hot.list.filter((l) => l.phys?.stale).map((l) => l.name);
  if (H.collisionFixes?.stale) stale.push('the map');
  if (stale.length)
    out.push(`collision fixes are stale for ${stale.join(', ')} (tools/collision-audit)`);
  if (H.hot.deferred?.length)
    out.push(`hotspots deferred: ${H.hot.deferred.map((d) => d.name).join(', ')}`);
  if (typeof H.nav?._grid !== 'function') out.push('no nav grid');
  if (!Array.isArray(L.spawns) || !L.spawns.length) out.push('no spawn points');
  if (!H.arena?.list.length) out.push('no usable arena');
  return out;
}

const finite3 = (v) => !!v && Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);

function checkBox(b, i) {
  const bad = (why) => new Error(`bake: box ${i} (tag '${b?.tag}') ${why}`);
  if (!finite3(b.min) || !finite3(b.max)) throw bad('has a non-finite corner');
  if (b.min.x > b.max.x || b.min.y > b.max.y || b.min.z > b.max.z) throw bad('has min > max');
  if (typeof b.surface !== 'string' || typeof b.tag !== 'string')
    throw bad('has a non-string surface or tag');
  for (const k of ['noNav', 'bulletOnly', 'playerOnly'])
    if (typeof b[k] !== 'boolean') throw bad(`has a non-boolean ${k}`);
  if (b.poly != null) {
    const n = b.poly.length;
    if (typeof n !== 'number' || n < 6 || n % 2) throw bad(`has a prism footprint of length ${n}`);
    for (let k = 0; k < n; k++)
      if (!Number.isFinite(b.poly[k])) throw bad('has a non-finite footprint');
  }
}

/** A live box as a BakeBox (bake.ts): the original's `bulletOnly` is the port's `hitOnly`. */
const bakeBox = (b) => ({
  min: b.min,
  max: b.max,
  surface: b.surface,
  tag: b.tag,
  noNav: b.noNav,
  hitOnly: b.bulletOnly,
  playerOnly: b.playerOnly,
  poly: b.poly,
});

/**
 * The BakeData (bake.ts) for the live world; rebuilds its grid so the live world matches the bake.
 */
export function bakeData(G, { Kn, ARENAS }) {
  const P = G.physics;
  const L = G.level;
  const H = L.hifi;
  const T = G.terrain;
  const boxes = P.boxes;
  for (let i = 0; i < boxes.length; i++) checkBox(boxes[i], i);
  // the grid may have been built while the level was still adding boxes: rebuild it over the final
  // bounds and boxes, as loadBake will, so later live queries see the same candidate order
  P.resetGrid();
  P.groundHeight(0, 0);
  const b = P.bounds;
  const bounds = {
    min: { x: b.min.x, y: b.min.y, z: b.min.z },
    max: { x: b.max.x, y: b.max.y, z: b.max.z },
  };
  if (!finite3(bounds.min) || !finite3(bounds.max))
    throw new Error('bake: non-finite physics bounds');

  let groundSurface = null;
  if (typeof L.groundSurfaceAt === 'function') {
    groundSurface = L.groundSurfaceAt(0, 0);
    if (typeof groundSurface !== 'string')
      throw new Error('bake: groundSurfaceAt returned a non-string');
    for (const [x, z] of [
      [b.min.x, b.min.z],
      [b.max.x, b.max.z],
      [123.25, -456.75],
    ])
      if (L.groundSurfaceAt(x, z) !== groundSurface)
        throw new Error('bake: groundSurfaceAt is not constant');
  }

  // terrain.js grids, finest first: the campus grid, then any coarser ring under it (its
  // createTerrain blends from one into the next near the finer one's edge)
  const grids = T.grids?.length ? T.grids : [{ meta: T, H: T.heights }];
  if (grids[0].H !== T.heights) throw new Error('bake: terrain.grids[0] is not terrain.heights');
  // terrain.js decodes every node from a 16-bit code over [minY, maxY]; with that range the bake
  // stores unflattened nodes as codes (TERRAIN_Q16), less than half the size of raw Float32s. A
  // vertical exaggeration (terrain.js `exaggerate`, ?vex) moves every node off its code: no range
  const vex = T.meta?.vex ?? 1;
  const levels = grids.map(({ meta, H }, k) => {
    if (!(H instanceof Float32Array) || H.length !== meta.nx * meta.nz)
      throw new Error(`bake: terrain level ${k} heights are not nx*nz Float32 nodes`);
    const range = k === 0 ? T : meta;
    const q16 =
      vex === 1 && Number.isFinite(range.minY) && Number.isFinite(range.maxY)
        ? { minY: range.minY, maxY: range.maxY }
        : null;
    const { x0, z0, dx, dz, nx, nz } = k === 0 ? T : meta;
    return { x0, z0, dx, dz, nx, nz, heights: H.slice(), q16 };
  });
  const terrain = { ...levels[0], levels: levels.slice(1), blend: T.meta?.blend || 60 };

  const g = H.nav._grid();
  const zone = { minX: b.min.x, minZ: b.min.z, maxX: b.max.x, maxZ: b.max.z };
  if (
    g.minX !== zone.minX ||
    g.minZ !== zone.minZ ||
    g.w !== Math.ceil((zone.maxX - zone.minX) / g.cell) ||
    g.h !== Math.ceil((zone.maxZ - zone.minZ) / g.cell) ||
    g.blocked.length !== g.w * g.h
  )
    throw new Error('bake: the nav grid does not match the physics bounds');
  const blocked = new Uint8Array(g.w * g.h);
  for (let i = 0; i < blocked.length; i++) blocked[i] = g.blocked[i] ? 1 : 0;
  const nav = { minX: g.minX, minZ: g.minZ, cell: g.cell, w: g.w, h: g.h, blocked, zone };

  const spawns = L.spawns.map((s, i) => {
    if (!Number.isFinite(s.x) || !Number.isFinite(s.z))
      throw new Error(`bake: spawn ${i} is not finite`);
    return { x: s.x, z: s.z, yaw: typeof s.yaw === 'number' ? s.yaw : Number.NaN };
  });
  const usable = H.arena.list;
  const arenas = ARENAS.map((a) => ({
    id: a.id,
    label: a.label,
    x: a.x,
    z: a.z,
    radius: ARENA_RADIUS,
    usable: usable.includes(a),
  }));

  return {
    bounds,
    groundY: Kn.groundY,
    seaY: Kn.seaY,
    quayX: Kn.quayX,
    terrainMinY: Kn.terrainMinY,
    terrainMaxY: Kn.terrainMaxY,
    groundSurface,
    grid: gridGeometryFor(bounds, boxes),
    boxes: boxes.map(bakeBox),
    terrain,
    level: { nav, spawns, arenas },
  };
}

/**
 * window.__bake(): refuses unless this is the full hifi campus; drops barrels and backdrop boxes.
 */
export function exportBake(G, env) {
  const refused = bakeRefusals(G, env);
  if (refused.length) throw new Error(`bake: refusing to bake this page: ${refused.join('; ')}`);
  const P = G.physics;
  const drop = P.boxes.filter((b) => DROPPED_TAGS.includes(b.tag));
  for (const b of drop) P.removeBox(b);
  const data = bakeData(G, env);
  const bytes = encodeBake(data);
  return {
    base64: bytesToBase64(bytes),
    bytes: bytes.length,
    counts: bakeCounts(data),
    dropped: drop.length,
    grid: data.grid,
  };
}

/** window.__bake.probe(b64): runProbes on the live world; the result's `out` is base64 too. */
export function probeLive(G, b64) {
  const bytes = base64ToBytes(b64);
  const input = new Float64Array(bytes.buffer, 0, bytes.length / 8);
  const V = G.THREE.Vector3;
  const nav = G.level.hifi.nav;
  const boxes = G.physics.boxes;
  const r = runProbes(G.physics, input, {
    vec: (x, y, z) => new V(x, y, z),
    // the copy local-player.js `liveWorld` runs
    headroom: (p, radius, crouch, stand) => headroomClear(boxes, p, radius, crouch, stand),
    walkable: (x, z) => nav.isWalkable(x, z),
  });
  return { out: bytesToBase64(new Uint8Array(r.out.buffer)), strings: r.strings };
}

/**
 * Runs probe records against a physics world: the live one (mats.js v_) or the port (world.ts).
 * Records are PROBE_STRIDE doubles, unused slots 0; surfaces come back as indices into `strings`.
 *   move      in  [0, pos xyz, vel xyz, dt, radius, height, stepUp 0/1, 0]
 *             out [onGround, hitWall, hitCeil, surface, pos xyz, vel xyz, 0, 0]
 *   ray       in  [1, origin xyz, unit dir xyz, maxDist, 0…]
 *             out [hit, dist, point xyz, normal xyz, surface, box index (-1 ground), 0, 0]
 *   ground    in  [2, x, z, maxY, 0…]                               out [height, 0…]
 *   los       in  [3, a xyz, b xyz, 0…]                             out [clear, 0…]
 *   headroom  in  [4, pos xyz, radius, crouchHeight, standHeight, 0…]  out [clear, 0…]
 *   walk      in  [5, pos xyz, vel xyz, dt, radius, height, stepUp 0/1, steps]: every step keeps
 *             the horizontal velocity, adds WALK_GRAVITY and zeroes a downward velocity on ground
 *             out [ground steps, wall steps, ceiling steps, last surface, pos xyz, vel xyz, 0, 0]
 *   nav       in  [6, x, z, 0…]                                     out [walkable, 0…]
 * A miss leaves a ray record's surface and box at -1 and the rest 0.
 * `headroom(pos, radius, crouchHeight, standHeight)` and `walkable(x, z)` answer the uncrouch and
 * nav-grid queries, which are not physics-world methods in the game.
 */
export function runProbes(world, input, { vec, headroom, walkable }) {
  if (input.length % PROBE_STRIDE) throw new Error('bake probe: input is not whole records');
  const out = new Float64Array(input.length);
  const strings = [];
  const ids = new Map();
  const str = (s) => {
    let i = ids.get(s);
    if (i === undefined) {
      i = strings.length;
      strings.push(s);
      ids.set(s, i);
    }
    return i;
  };
  const boxIndex = new Map();
  for (let i = 0; i < world.boxes.length; i++) boxIndex.set(world.boxes[i], i);
  const p = vec(0, 0, 0);
  const v = vec(0, 0, 0);
  const put = (o, x, y, z) => {
    o.x = x;
    o.y = y;
    o.z = z;
    return o;
  };
  for (let o = 0; o < input.length; o += PROBE_STRIDE) {
    const at = (j) => input[o + j];
    const kind = at(0);
    if (kind === PROBE_MOVE || kind === PROBE_WALK) {
      put(p, at(1), at(2), at(3));
      put(v, at(4), at(5), at(6));
      const dt = at(7);
      const stepUp = at(10) !== 0;
      let r;
      if (kind === PROBE_MOVE) {
        r = world.moveCapsule(p, v, dt, at(8), at(9), stepUp);
        out[o] = r.onGround ? 1 : 0;
        out[o + 1] = r.hitWall ? 1 : 0;
        out[o + 2] = r.hitCeil ? 1 : 0;
      } else {
        const vx = at(4);
        const vz = at(6);
        for (let s = 0; s < at(11); s++) {
          v.x = vx;
          v.z = vz;
          v.y -= WALK_GRAVITY * dt;
          r = world.moveCapsule(p, v, dt, at(8), at(9), stepUp);
          if (r.onGround) {
            out[o]++;
            if (v.y < 0) v.y = 0;
          }
          if (r.hitWall) out[o + 1]++;
          if (r.hitCeil) out[o + 2]++;
        }
      }
      out[o + 3] = r ? str(r.surface) : -1;
      out[o + 4] = p.x;
      out[o + 5] = p.y;
      out[o + 6] = p.z;
      out[o + 7] = v.x;
      out[o + 8] = v.y;
      out[o + 9] = v.z;
    } else if (kind === PROBE_RAY) {
      put(p, at(1), at(2), at(3));
      put(v, at(4), at(5), at(6));
      const h = world.raycast(p, v, at(7));
      if (h) {
        out[o] = 1;
        out[o + 1] = h.dist;
        out[o + 2] = h.point.x;
        out[o + 3] = h.point.y;
        out[o + 4] = h.point.z;
        out[o + 5] = h.normal.x;
        out[o + 6] = h.normal.y;
        out[o + 7] = h.normal.z;
        out[o + 8] = str(h.surface);
        out[o + 9] = h.box ? (boxIndex.get(h.box) ?? -2) : -1;
      } else {
        out[o + 8] = -1;
        out[o + 9] = -1;
      }
    } else if (kind === PROBE_GROUND) {
      out[o] = world.groundHeight(at(1), at(2), at(3));
    } else if (kind === PROBE_LOS) {
      put(p, at(1), at(2), at(3));
      put(v, at(4), at(5), at(6));
      out[o] = world.lineOfSight(p, v) ? 1 : 0;
    } else if (kind === PROBE_HEADROOM) {
      put(p, at(1), at(2), at(3));
      out[o] = headroom(p, at(4), at(5), at(6)) ? 1 : 0;
    } else if (kind === PROBE_NAV) {
      out[o] = walkable(at(1), at(2)) ? 1 : 0;
    } else throw new Error(`bake probe: unknown kind ${kind}`);
  }
  return { out, strings };
}

export function bytesToBase64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000)
    s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export function base64ToBytes(b64) {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}
