// Modular enterable-interior kit for hotspot modules (lives in lib/ so import.meta.glob('hotspots/*.js') does not pick it up).
//
//   const K = createInterior({ baseY, origin: [x, z], yaw, materials });
//   K.slab({ x0, z0, x1, z1 }, 0, { mat: 'floor' });                       // ground floor
//   K.wallWithOpenings([0, 0], [30, 0], { y1: 8.4, doors: [{ u: 15, width: 2.4, y1: 2.7 }], windows: [...] });
//   K.stairs({ x: 2, z: 4, dir: 0, width: 1.8, rise: 4.2 });
//   K.slab({ x0, z0, x1, z1 }, 4.2, { holes: [{ x0: 1, z0: 3, x1: 3.2, z1: 11 }] });   // second floor with the stair hole
//   ...
//   return { id, group: K.group, ...K.finish() };                    // -> { solids, boxes, interiorBoxes, lights, navOpen }
//   (lazy meshes: return { id, group, ...lazyInterior((K) => { ...same calls... }, { baseY, origin, yaw }) } instead)
//
// Pieces: structure (wallWithOpenings, slab, stairs, column, doubleGlassDoors, ceilingGrid, trussBay), sports
// (bleacherTier, courtMarkings), furniture (chair, table [rect | round, with chairs], tableGrid, chairRows, studyTables,
// seatRows [stepped auditorium], bookshelves, loungeSeating, makerspaceBench, counter, railing) and fake lighting
// (fixtureStrip, pendants, lamp: emissive, no lights; lightPool: additive vertex-colour floor pools, one draw per kit).
// Everything merges into one mesh per material, so never build a Mesh per item; real PointLights only via K.light /
// ceilingGrid (at most 8 per building; they go to the hifi/lights.js pool).
//
// Layers: K.inShell(() => { ...calls... }) (or K.layer('shell') / K.layer('')) merges that geometry into K.shell, a
// sibling Group with K.group's transform. Put what is seen from OUTSIDE there (perimeter walls, their glass and frames,
// soffits and lit strips behind glazing), add K.shell to the scene yourself, and hand only K.group to the loader as
// `interior: { group: K.group, show }` so the contents are hidden at range. finish() also returns shellTris; colliders,
// lights and interiorBoxes are layer-independent (collider order is unchanged by moving calls into a layer).
//
// Coordinates: every kit call takes LOCAL metres (x, z in the interior frame, y above the interior's floor 0). The frame is
// `origin` + rotation `yaw` (three.js rotation.y convention) in the xz plane and `baseY` vertically: K.group carries that
// transform, so the merged geometry stays local. Collision is emitted in WORLD x/z with y = baseY + local y, following the
// hifi/hotspots.js contract:
//   - axis-aligned pieces (yaw a multiple of 90 deg) become `boxes` ({ min: [x,y,z], max: [x,y,z], surface, noNav });
//   - rotated pieces become `solids` ({ poly: [[x,z]..], baseY, topY, surface, noNav }) i.e. vertical prisms with a y range.
// Modules that place the interior on G.terrain themselves pass baseY = G.terrain.footprintBaseY(...) and return
// terrainAware: true; others pass baseY 0 and the loader lifts group + collision together.
//
// Physics guarantees (checked by tools/cpu-check.mjs with game/mats.js moveCapsule):
//   - wallWithOpenings splits the wall collider either side of every doorway (door.y0..y1 is open) and adds a lintel
//     collider from door.y1 to the wall top, so a 1.8 m capsule walks through a 2.1 m+ door;
//   - stairs emit one collider per step with stepH <= 0.22 m (< the 0.42 m step-up of moveCapsule) plus treads, risers,
//     stringers and handrails; the last tread is flush with `y0 + rise` so it meets the upper slab.
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PointLight } from 'three';
import { Buf, std } from './common.js';
import { clearArchGlassMaterial } from './glass.js';

const DEF = {
  wall: () => std({ color: 0xe9e4da, roughness: 0.92 }),
  trim: () => std({ color: 0xbfb7a8, roughness: 0.8 }),
  floor: () => std({ color: 0x8d8780, roughness: 0.55 }),
  carpet: () => std({ color: 0x46525e, roughness: 0.98 }),
  ceiling: () => std({ color: 0xf3f1eb, roughness: 0.95 }),
  wood: () => std({ color: 0x9a6b40, roughness: 0.6 }),
  metal: () => std({ color: 0x8a9096, roughness: 0.35, metalness: 0.65 }),
  steel: () => std({ color: 0x5c6670, roughness: 0.45, metalness: 0.7 }),
  dark: () => std({ color: 0x2a2c30, roughness: 0.7 }),
  fabric: () => std({ color: 0x3d5a80, roughness: 0.95 }),
  court: () => std({ color: 0xc99d63, roughness: 0.42 }),
  paint: () => std({ color: 0xf2f2ee, roughness: 0.6 }),
  gold: () => std({ color: 0xcfb991, roughness: 0.55 }), // Purdue Boilermaker Gold
  rubber: () => std({ color: 0x303236, roughness: 0.9 }),
  books: () => std({ vertexColors: true, roughness: 0.85 }),
  light: () => new MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4e2, emissiveIntensity: 2.2, roughness: 0.4 }),
  glass: () => clearArchGlassMaterial(),
};

// dry-mode bucket: swallows geometry (see createInterior's `dry`)
const DRY = { p: [], tris: 0, q() {}, tri() {}, mesh() { return null; } };
// one shared material for every kit's light pools (K.lightPool): additive, unlit, so black rims add nothing
let POOL = null;
const poolMaterial = () => POOL || (POOL = new MeshBasicMaterial({ name: 'interior_light_pool', vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));

/**
 * Lazy interior in one call (hifi/hotspots.js "Lazy interiors": colliders eager, meshes lazy). `plan(K)` makes the same
 * kit calls you would make on createInterior(o); it runs twice: now on a DRY kit (colliders, interiorBoxes, navOpen and
 * light descriptors only, no geometry) and later, on first approach, on a MESH-ONLY kit (geometry only). So plan() must be
 * deterministic (no Math.random; use a seeded rng). Returns build-result fields to spread into the module's result:
 *   return { id, group, ...lazyInterior((K) => { ... }, { baseY, origin, yaw, materials }, { anchor, radius, show, entrances }) };
 * `entrances` here are in the KIT's local frame ([u, v] or [u, v, y] metres, y above the kit floor) and are converted to
 * world for the loader (entrance-in-view visibility, hotspots.js header).
 * (merge `solids` / `boxes` with the module's own lists if it has them). The lazy group is one group in the kit's frame;
 * for per-floor groups (loader `floors`), write your own interior.build with one meshOnly kit per floor.
 */
export function lazyInterior(plan, o = {}, lazy = {}) {
  const D = createInterior({ ...o, dry: true });
  runPlan(plan(D));
  const { solids, boxes, interiorBoxes, lights, navOpen } = D.finish();
  const { budget = 6, ...rest } = lazy;
  const done = (K) => { const { tris } = K.finish(); K.group.userData.tris = tris; return { group: K.group }; };
  let building = null;
  return {
    solids, boxes, interiorBoxes, lights, navOpen,
    interior: {
      warm: o.materials, // the loader reads the (lazy) materials ahead of the build, a few ms a frame (hotspots.js warmList)
      ...rest,
      entrances: (lazy.entrances || []).map((e) => { const w = D.toW(e[0], e[1]); return [w[0], w[1], (o.baseY || 0) + (isFinite(e[2]) ? +e[2] : 1.5)]; }),
      // world: a plain plan builds in this frame (as before); a generator plan (function* with yields between rooms) builds
      // `budget` ms a frame and returns a promise (the loader awaits it). One build only: re-entry gets the same promise.
      build: () => {
        if (building) return building;
        const K = createInterior({ ...o, meshOnly: true }), r = runPlan(plan(K), budget);
        return r && typeof r.then === 'function' ? (building = r.then(() => done(K))) : done(K);
      },
    },
  };
}

/**
 * world: run a plan. A generator (function* plan with `yield`s) runs all at once when budget is 0, otherwise it yields to the
 * next frame whenever a slice passes `budget` ms and returns a promise. Either way the plan's return value comes back (as the
 * value, or what the promise resolves to). A plain function's return (not an iterator) is passed through as it is. Same
 * contract as dorms-north's windsor-interior runPlan (which returns null), plus the return value.
 */
export function runPlan(g, budget = 0) {
  if (!g || typeof g.next !== 'function') return g;
  if (!budget) { let r = g.next(); while (!r.done) r = g.next(); return r.value; }
  const frame = () => new Promise((ok) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => ok()) : setTimeout(ok, 16)));
  return (async () => {
    // diagnostics (hotspots.js IN.sync): globalThis.__ftPlanSlice = the longest slice after the first (the first is in the
    // caller's synchronous part), __ftPlanEnd = when the plan resolved (the caller's tail, K.finish etc., is timed from it),
    // __ftPlanTrace (an array, when set) gets every plan step's ms, '|' between frames
    const T = Array.isArray(globalThis.__ftPlanTrace) ? globalThis.__ftPlanTrace : null;
    const note = (ms, first) => { if (T) T.push('|'); if (!first && ms > (globalThis.__ftPlanSlice || 0)) globalThis.__ftPlanSlice = ms; };
    const step = () => { if (!T) return g.next(); const t = performance.now(), q = g.next(); T.push(+(performance.now() - t).toFixed(1)); return q; };
    let t0 = performance.now(), first = true;
    let r = step();
    while (!r.done) {
      const ms = performance.now() - t0;
      if (ms > budget) { note(ms, first); first = false; await frame(); t0 = performance.now(); }
      r = step();
    }
    const ms = performance.now() - t0; note(ms, first);
    // the caller finishes the build (K.finish: merged buffers) right after this resolves: give it a fresh frame if this one is spent
    if (ms > budget / 2) await frame();
    globalThis.__ftPlanEnd = performance.now();
    return r.value;
  })();
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * @param {object} o
 *   baseY      world y of the local floor 0 (default 0)
 *   origin     [x, z] world position of the local origin (default [0, 0])
 *   yaw        rotation of the local frame about +y, radians (three.js convention, default 0)
 *   materials  { key: Material } overrides for the default palette keys (wall, trim, floor, carpet, ceiling, wood, metal,
 *              steel, dark, fabric, court, paint, gold, rubber, books, light, glass)
 *   surface    default physics surface ('concrete')
 *   name       group name
 *   dry        colliders + data only: no geometry or materials (the eager pass of a lazy interior, see lazyInterior)
 *   meshOnly   geometry only: colliders, interiorBoxes, navOpen and lights are dropped (the lazy pass)
 *   probe      default true: the default palette materials (not glass / light, not `materials` overrides) carry
 *              userData.interior = true, so render.js gives them the interior env probe (captured inside the interior
 *              nearest the camera, re-captured when that changes: hifi/index.js) instead of the outdoor sky. Set
 *              userData.interior = true on your own interior materials for the same; probe: false opts the kit out.
 */
export function createInterior(o = {}) {
  const baseY = o.baseY ?? 0, origin = o.origin ?? [0, 0], yaw = o.yaw ?? 0;
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const aligned = Math.abs(Math.sin(2 * yaw)) < 1e-6;
  const group = new Group();
  group.name = o.name ?? 'interior';
  group.userData.kitContents = true; // hifi/hotspots.js: an eager module's kit contents get the loader's distance cull (header)
  group.position.set(origin[0], baseY, origin[1]);
  group.rotation.y = yaw;
  const mats = new Map(), bufs = new Map(), pools = []; // pools: lightPool vertices [[x,y,z], [r,g,b]] (one additive mesh)
  // layers (K.layer / K.inShell): geometry made while the 'shell' layer is current merges into K.shell, a sibling group
  // with the same transform, so a module can keep what is seen from outside (perimeter walls + their glass, lit soffits)
  // always drawn and hand only K.group (the contents) to the loader's interior visibility. Colliders are unaffected.
  let layer = '';
  const shell = new Group();
  shell.name = (group.name.replace(/[-_]?interior/i, '') || 'kit') + '-shell'; // no 'interior' in it: tools treat those as contents
  shell.position.copy(group.position);
  shell.rotation.y = yaw;
  const solids = [], boxes = [], interiorBoxes = [], lights = [], navOpen = [];
  const SURF = o.surface ?? 'concrete';

  /** local (x, z) -> world [x, z] (three.js Ry: x' = x cos + z sin, z' = -x sin + z cos) */
  const toW = (x, z) => [origin[0] + x * cy + z * sy, origin[1] - x * sy + z * cy];
  // dry: colliders + data only (no geometry, no materials); meshOnly: geometry only (colliders, lights, boxes dropped)
  const dry = !!o.dry, meshOnly = !!o.meshOnly;
  const mat = (k) => {
    if (k && typeof k === 'object') return k;
    if (!mats.has(k)) {
      const own = o.materials?.[k];
      const m = own ?? (DEF[k] ? DEF[k]() : DEF.wall());
      if (!own && o.probe !== false && k !== 'glass' && k !== 'light') m.userData.interior = true;
      mats.set(k, m);
    }
    return mats.get(k);
  };
  /** merged-geometry bucket for a material key or Material (colored: per-vertex colours) */
  const buf = (k = 'wall', colored = false) => {
    if (dry) return DRY;
    const m = mat(k), key = layer + m.uuid + (colored ? 'c' : '');
    if (!bufs.has(key)) { const B = new Buf(m, colored); B.layer = layer; bufs.set(key, B); }
    return bufs.get(key);
  };
  /** quad with explicit outward normal: flips the winding when needed (Buf normals come from the winding) */
  const qn = (B, a, b, c, d, n, uvs, col) => {
    const f = dot(crs(sub(b, a), sub(c, a)), n) >= 0;
    if (f) B.q(a, b, c, d, 1, 1, uvs, col);
    else B.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]], col);
  };
  /** oriented box (centre cx,cy,cz; size sx,sy,sz; local rotation ry about y) into bucket B */
  const box = (B, cx, cyy, cz, sx, syy, sz, ry = 0, col) => {
    const c = Math.cos(ry), s = Math.sin(ry), hx = sx / 2, hy = syy / 2, hz = sz / 2;
    const P = (x, y, z) => [cx + x * c + z * s, cyy + y, cz - x * s + z * c];
    const N = (x, y, z) => [x * c + z * s, y, -x * s + z * c];
    const v = [P(-hx, -hy, -hz), P(hx, -hy, -hz), P(hx, -hy, hz), P(-hx, -hy, hz), P(-hx, hy, -hz), P(hx, hy, -hz), P(hx, hy, hz), P(-hx, hy, hz)];
    const uv = (w, h) => [[0, 0], [w, 0], [w, h], [0, h]];
    // side faces start up a vertical edge (v3 -> v7 etc.): u follows the horizontal edge, v the height (these were
    // transposed, so tiled textures ran sideways and stretched; dorms-north report, round 9d)
    const uvS = (w, h) => [[0, 0], [0, h], [w, h], [w, 0]];
    qn(B, v[4], v[5], v[6], v[7], N(0, 1, 0), uv(sx, sz), col);
    qn(B, v[0], v[3], v[2], v[1], N(0, -1, 0), uv(sz, sx), col);
    qn(B, v[3], v[7], v[6], v[2], N(0, 0, 1), uvS(sx, syy), col);
    qn(B, v[1], v[5], v[4], v[0], N(0, 0, -1), uvS(sx, syy), col);
    qn(B, v[2], v[6], v[5], v[1], N(1, 0, 0), uvS(sz, syy), col);
    qn(B, v[0], v[4], v[7], v[3], N(-1, 0, 0), uvS(sz, syy), col);
  };
  /** square-section beam between two local 3D points */
  const beam = (B, p, q, w = 0.08, col) => {
    const d = sub(q, p), L = Math.hypot(...d);
    if (L < 1e-4) return;
    const u = [d[0] / L, d[1] / L, d[2] / L];
    let r = crs(u, [0, 1, 0]);
    if (Math.hypot(...r) < 1e-3) r = [1, 0, 0];
    const rl = Math.hypot(...r); r = [r[0] / rl, r[1] / rl, r[2] / rl];
    const t = crs(r, u), h = w / 2;
    const C = (sr, st, e) => [p[0] + d[0] * e + (r[0] * sr + t[0] * st) * h, p[1] + d[1] * e + (r[1] * sr + t[1] * st) * h, p[2] + d[2] * e + (r[2] * sr + t[2] * st) * h];
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let i = 0; i < 4; i++) {
      const [a1, b1] = corners[i], [a2, b2] = corners[(i + 1) % 4];
      const n = [r[0] * (a1 + a2) + t[0] * (b1 + b2), r[1] * (a1 + a2) + t[1] * (b1 + b2), r[2] * (a1 + a2) + t[2] * (b1 + b2)];
      qn(B, C(a1, b1, 0), C(a2, b2, 0), C(a2, b2, 1), C(a1, b1, 1), n, [[0, 0], [w, 0], [w, L], [0, L]], col);
    }
  };
  /**
   * collider over a LOCAL polygon [[x,z]..] spanning local y0..y1. Axis-aligned rectangles (in world) -> boxes, else solids.
   * opts: surface, noNav, noProxy
   */
  const collide = (poly, y0, y1, opts = {}) => {
    if (meshOnly || !(y1 > y0) || poly.length < 3) return;
    const W = poly.map(([x, z]) => toW(x, z));
    const isRect = W.length === 4 && W.every((p, i) => { const q = W[(i + 1) % 4]; return Math.abs(p[0] - q[0]) < 1e-6 || Math.abs(p[1] - q[1]) < 1e-6; });
    const surface = opts.surface ?? SURF, noNav = !!opts.noNav;
    if (aligned && isRect) {
      const xs = W.map((p) => p[0]), zs = W.map((p) => p[1]);
      boxes.push({ min: [Math.min(...xs), baseY + y0, Math.min(...zs)], max: [Math.max(...xs), baseY + y1, Math.max(...zs)], surface, noNav });
    } else {
      solids.push({ poly: W, baseY: baseY + y0, topY: baseY + y1, surface, noNav, noProxy: !!opts.noProxy });
    }
  };
  const rectPoly = (r) => [[r.x0, r.z0], [r.x1, r.z0], [r.x1, r.z1], [r.x0, r.z1]];
  const normRect = (r) => ({ x0: Math.min(r.x0, r.x1), z0: Math.min(r.z0, r.z1), x1: Math.max(r.x0, r.x1), z1: Math.max(r.z0, r.z1) });
  const navW = (ax, az, bx, bz, w) => { if (meshOnly) return; const a = toW(ax, az), b = toW(bx, bz); navOpen.push([a[0], a[1], b[0], b[1], w]); };

  const K = {
    group, shell, baseY, origin, yaw, toW, mat, buf, box, beam, collide, solids, boxes, interiorBoxes, lights, navOpen,

    /**
     * Current geometry layer: 'shell' (merged into K.shell) or '' (default, K.group). Returns the previous layer. Hold no
     * K.buf() bucket across a layer switch: buckets belong to the layer they were fetched in.
     */
    layer(name = '') { const p = layer; layer = name === 'shell' ? 'shell' : ''; return p; },
    /** run fn() with the 'shell' layer current (see K.layer) */
    inShell(fn) { const p = K.layer('shell'); try { return fn(); } finally { K.layer(p); } },

    /**
     * Straight wall from local a [x,z] to b [x,z] with doors and windows.
     * opts: y0 (0), y1/top (3.9), thick (0.25), mat ('wall'), revealMat ('trim'), surface, caps (true)
     *   doors:   [{ u (centre metres from a) | u0,u1, width (1.8), y0 (wall y0), y1 (2.4), glass?: true -> doubleGlassDoors }]
     *   windows: [{ u | u0,u1, width (1.6), y0 (y0+0.9), y1 (y1-0.6), glass (Material|key, default 'glass') }]
     * Collision: full-height colliders between doors (windows stay solid), a lintel collider door.y1..top above each door,
     * nothing in the door opening; a navOpen corridor through every door.
     * @returns {{ length, doors: Array<{u0,u1,y0,y1,centre:[x,z]}> }}
     */
    wallWithOpenings(a, b, w = {}) {
      const y0 = w.y0 ?? 0, y1 = w.y1 ?? w.top ?? 3.9, th = w.thick ?? 0.25, h2 = th / 2;
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 1e-3) return { length: 0, doors: [] };
      const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = -uz, nz = ux;
      const P = (u, v, side) => [a[0] + ux * u + nx * side * h2, v, a[1] + uz * u + nz * side * h2];
      const span = (q, defW) => { const wd = q.width ?? defW, u0 = q.u0 ?? (q.u ?? L / 2) - wd / 2, u1 = q.u1 ?? (q.u ?? L / 2) + wd / 2; return [Math.max(0.05, u0), Math.min(L - 0.05, u1)]; };
      const ops = [
        ...(w.doors || []).map((d) => { const [u0, u1] = span(d, 1.8); return { kind: 'door', u0, u1, v0: d.y0 ?? y0, v1: Math.min(y1, d.y1 ?? y0 + 2.4), src: d }; }),
        ...(w.windows || []).map((d) => { const [u0, u1] = span(d, 1.6); return { kind: 'window', u0, u1, v0: d.y0 ?? y0 + 0.9, v1: Math.min(y1, d.y1 ?? y1 - 0.6), src: d }; }),
      ].filter((q) => q.u1 - q.u0 > 0.05 && q.v1 > q.v0).sort((p, q) => p.u0 - q.u0);
      const W = buf(w.mat ?? 'wall'), RV = buf(w.revealMat ?? 'trim');
      const n = [nx, 0, nz], m = [-nx, 0, -nz];
      const rect = (u0, u1, v0, v1) => {
        if (u1 - u0 < 1e-4 || v1 - v0 < 1e-4) return;
        qn(W, P(u0, v0, 1), P(u1, v0, 1), P(u1, v1, 1), P(u0, v1, 1), n, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
        qn(W, P(u1, v0, -1), P(u0, v0, -1), P(u0, v1, -1), P(u1, v1, -1), m, [[-u1, v0], [-u0, v0], [-u0, v1], [-u1, v1]]);
      };
      const us = [...new Set([0, L, ...ops.flatMap((q) => [q.u0, q.u1])])].sort((p, q) => p - q);
      for (let i = 0; i + 1 < us.length; i++) {
        const ua = us[i], ub = us[i + 1], mid = (ua + ub) / 2, op = ops.find((q) => mid > q.u0 && mid < q.u1);
        if (!op) rect(ua, ub, y0, y1);
        else { if (op.v0 > y0) rect(ua, ub, y0, op.v0); if (op.v1 < y1) rect(ua, ub, op.v1, y1); }
      }
      const out = { length: L, doors: [] };
      for (const q of ops) {
        const U = [ux, 0, uz];
        qn(RV, P(q.u0, q.v0, -1), P(q.u0, q.v0, 1), P(q.u0, q.v1, 1), P(q.u0, q.v1, -1), U); // jamb facing +u
        qn(RV, P(q.u1, q.v0, 1), P(q.u1, q.v0, -1), P(q.u1, q.v1, -1), P(q.u1, q.v1, 1), [-ux, 0, -uz]);
        qn(RV, P(q.u0, q.v1, -1), P(q.u1, q.v1, -1), P(q.u1, q.v1, 1), P(q.u0, q.v1, 1), [0, -1, 0]); // head
        if (q.v0 > y0 + 0.01) qn(RV, P(q.u0, q.v0, -1), P(q.u0, q.v0, 1), P(q.u1, q.v0, 1), P(q.u1, q.v0, -1), [0, 1, 0]); // sill
        if (q.kind === 'window') {
          const G = buf(q.src.glass ?? 'glass'), F = buf(w.frameMat ?? 'dark');
          qn(G, P(q.u0, q.v0, 0), P(q.u1, q.v0, 0), P(q.u1, q.v1, 0), P(q.u0, q.v1, 0), n);
          const fr = 0.05, cU = (q.u0 + q.u1) / 2, cV = (q.v0 + q.v1) / 2, ry = Math.atan2(ux, uz) - Math.PI / 2;
          const at = (u, v) => P(u, v, 0);
          for (const [u, v, su, sv] of [[cU, q.v0 + fr / 2, q.u1 - q.u0, fr], [cU, q.v1 - fr / 2, q.u1 - q.u0, fr], [q.u0 + fr / 2, cV, fr, q.v1 - q.v0], [q.u1 - fr / 2, cV, fr, q.v1 - q.v0], [cU, cV, fr * 0.8, q.v1 - q.v0]]) {
            const c = at(u, v); box(F, c[0], c[1], c[2], su, sv, th * 0.35, ry);
          }
        } else {
          const ca = P((q.u0 + q.u1) / 2, q.v0, 0);
          out.doors.push({ u0: q.u0, u1: q.u1, y0: q.v0, y1: q.v1, centre: [ca[0], ca[2]] });
          const reach = h2 + 1.2, cx = ca[0], cz = ca[2];
          navW(cx - nx * reach, cz - nz * reach, cx + nx * reach, cz + nz * reach, Math.max(1.2, q.u1 - q.u0));
          if (q.src.glass) K.doubleGlassDoors(P(q.u0, 0, 0).filter((_, i) => i !== 1), P(q.u1, 0, 0).filter((_, i) => i !== 1), { y0: q.v0, y1: q.v1, thick: th });
        }
      }
      if (w.caps !== false) {
        qn(W, P(0, y0, -1), P(0, y0, 1), P(0, y1, 1), P(0, y1, -1), [-ux, 0, -uz]);
        qn(W, P(L, y0, 1), P(L, y0, -1), P(L, y1, -1), P(L, y1, 1), [ux, 0, uz]);
        qn(W, P(0, y1, -1), P(L, y1, -1), P(L, y1, 1), P(0, y1, 1), [0, 1, 0]);
      }
      // collision: split either side of every doorway + lintels
      const cpoly = (u0, u1) => [P(u0, 0, -1), P(u1, 0, -1), P(u1, 0, 1), P(u0, 0, 1)].map((p) => [p[0], p[2]]);
      let cur = 0;
      for (const q of ops.filter((p) => p.kind === 'door')) {
        if (q.u0 > cur + 1e-3) collide(cpoly(cur, q.u0), y0, y1, { surface: w.surface });
        if (q.v1 < y1 - 1e-3) collide(cpoly(q.u0, q.u1), q.v1, y1, { surface: w.surface, noNav: true });
        if (q.v0 > y0 + 1e-3) collide(cpoly(q.u0, q.u1), y0, q.v0, { surface: w.surface });
        cur = Math.max(cur, q.u1);
      }
      if (L > cur + 1e-3) collide(cpoly(cur, L), y0, y1, { surface: w.surface });
      return out;
    },

    /**
     * Floor/ceiling slab: top face at local y, soffit at y - thick, with rectangular holes (stair wells, atria).
     * area: { x0, z0, x1, z1 } (local). opts: thick (0.3), holes: [rect], mat ('floor'), soffit ('ceiling'), edge ('trim'), surface
     */
    slab(area, y, s = {}) {
      const r = normRect(area), th = s.thick ?? 0.3, holes = (s.holes || []).map(normRect);
      const T = buf(s.mat ?? 'floor'), C = buf(s.soffit ?? 'ceiling'), E = buf(s.edge ?? 'trim');
      const xs = [...new Set([r.x0, r.x1, ...holes.flatMap((h) => [h.x0, h.x1]).filter((v) => v > r.x0 && v < r.x1)])].sort((a, b) => a - b);
      const zs = [...new Set([r.z0, r.z1, ...holes.flatMap((h) => [h.z0, h.z1]).filter((v) => v > r.z0 && v < r.z1)])].sort((a, b) => a - b);
      const open = (x, z) => holes.some((h) => x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1);
      for (let j = 0; j + 1 < zs.length; j++) {
        // merge consecutive solid cells of the row into one strip
        let i = 0;
        while (i + 1 < xs.length) {
          const zc = (zs[j] + zs[j + 1]) / 2;
          if (open((xs[i] + xs[i + 1]) / 2, zc)) { i++; continue; }
          let k = i + 1;
          while (k + 1 < xs.length && !open((xs[k] + xs[k + 1]) / 2, zc)) k++;
          const c = { x0: xs[i], x1: xs[k], z0: zs[j], z1: zs[j + 1] };
          qn(T, [c.x0, y, c.z0], [c.x0, y, c.z1], [c.x1, y, c.z1], [c.x1, y, c.z0], [0, 1, 0], [[c.x0, c.z0], [c.x0, c.z1], [c.x1, c.z1], [c.x1, c.z0]]);
          if (th > 0.02) qn(C, [c.x0, y - th, c.z0], [c.x1, y - th, c.z0], [c.x1, y - th, c.z1], [c.x0, y - th, c.z1], [0, -1, 0], [[c.x0, c.z0], [c.x1, c.z0], [c.x1, c.z1], [c.x0, c.z1]]);
          collide(rectPoly(c), y - Math.max(th, 0.12), y, { surface: s.surface ?? 'concrete', noNav: true, noProxy: true });
          i = k;
        }
      }
      if (th > 0.02) {
        const edge = (ax, az, bx, bz, n) => qn(E, [ax, y - th, az], [bx, y - th, bz], [bx, y, bz], [ax, y, az], n);
        edge(r.x0, r.z0, r.x1, r.z0, [0, 0, -1]); edge(r.x1, r.z1, r.x0, r.z1, [0, 0, 1]);
        edge(r.x0, r.z1, r.x0, r.z0, [-1, 0, 0]); edge(r.x1, r.z0, r.x1, r.z1, [1, 0, 0]);
        for (const h of holes) { // well edges face into the hole
          edge(h.x0, h.z0, h.x1, h.z0, [0, 0, 1]); edge(h.x1, h.z1, h.x0, h.z1, [0, 0, -1]);
          edge(h.x0, h.z1, h.x0, h.z0, [1, 0, 0]); edge(h.x1, h.z0, h.x1, h.z1, [-1, 0, 0]);
        }
      }
      return r;
    },

    /**
     * Straight flight. x, z: local centre of the bottom edge of the first step; dir: heading (radians, 0 = local +z) or [dx,dz];
     * width (1.6), y0 (0), rise (or y1), tread (0.3), maxStep (0.2, hard cap 0.22), rails (true), solidUnder (true),
     * mat ('wood' treads), riserMat ('trim'), stringerMat ('wall'), railMat ('metal'), surface ('wood').
     * @returns {{ steps, stepH, top, length, end: [x,z], rect: {x0,z0,x1,z1} (axis-aligned local bbox of the run) }}
     */
    stairs(s = {}) {
      const x = s.x ?? 0, z = s.z ?? 0, width = s.width ?? 1.6, y0 = s.y0 ?? 0, rise = s.rise ?? ((s.y1 ?? y0 + 3.9) - y0);
      const tread = s.tread ?? 0.3, maxH = Math.min(0.22, s.maxStep ?? 0.2);
      const n = Math.max(1, Math.ceil(rise / maxH - 1e-9)), h = rise / n;
      const f = Array.isArray(s.dir) ? (() => { const l = Math.hypot(s.dir[0], s.dir[1]) || 1; return [s.dir[0] / l, s.dir[1] / l]; })() : [Math.sin(s.dir ?? 0), Math.cos(s.dir ?? 0)];
      const r = [f[1], -f[0]], hw = width / 2;
      const Lc = (u, sd) => [x + f[0] * u + r[0] * sd, z + f[1] * u + r[1] * sd];
      const V = (u, sd, y) => { const p = Lc(u, sd); return [p[0], y, p[1]]; };
      const TR = buf(s.mat ?? 'wood'), RS = buf(s.riserMat ?? 'trim'), ST = buf(s.stringerMat ?? 'wall'), RL = buf(s.railMat ?? 'metal');
      const F3 = [f[0], 0, f[1]], R3 = [r[0], 0, r[1]];
      for (let i = 0; i < n; i++) {
        const u0 = i * tread, u1 = (i + 1) * tread, top = y0 + (i + 1) * h, bot = s.solidUnder === false ? top - Math.min(0.3, h + 0.1) : y0;
        qn(TR, V(u0 - 0.03, -hw, top), V(u1, -hw, top), V(u1, hw, top), V(u0 - 0.03, hw, top), [0, 1, 0]); // tread (3 cm nosing)
        qn(RS, V(u0, -hw, top - h), V(u0, hw, top - h), V(u0, hw, top), V(u0, -hw, top), [-F3[0], 0, -F3[2]]); // riser
        for (const sd of [-1, 1]) qn(ST, V(u0, sd * hw, bot), V(u1, sd * hw, bot), V(u1, sd * hw, top), V(u0, sd * hw, top), [R3[0] * sd, 0, R3[2] * sd]); // stringer
        collide([Lc(u0, -hw), Lc(u1, -hw), Lc(u1, hw), Lc(u0, hw)], bot, top, { surface: s.surface ?? 'wood', noNav: true });
      }
      const len = n * tread;
      if (s.solidUnder !== false) qn(RS, V(len, -hw, y0), V(len, hw, y0), V(len, hw, y0 + rise), V(len, -hw, y0 + rise), F3); // back face under the top
      if (s.rails !== false) {
        for (const sd of [-1, 1]) {
          const so = sd * (hw - 0.05), posts = [];
          for (let i = 0; i < n; i += 3) posts.push(i);
          if (posts[posts.length - 1] !== n - 1) posts.push(n - 1);
          for (const i of posts) { const u = (i + 0.5) * tread, ty = y0 + (i + 1) * h; beam(RL, V(u, so, ty), V(u, so, ty + 0.9), 0.04); }
          beam(RL, V(0.5 * tread, so, y0 + h + 0.9), V((n - 0.5) * tread, so, y0 + rise + 0.9), 0.05);
        }
      }
      const c = [Lc(0, -hw), Lc(0, hw), Lc(len, -hw), Lc(len, hw)];
      return { steps: n, stepH: h, top: y0 + rise, length: len, end: Lc(len, 0), rect: { x0: Math.min(...c.map((p) => p[0])), z0: Math.min(...c.map((p) => p[1])), x1: Math.max(...c.map((p) => p[0])), z1: Math.max(...c.map((p) => p[1])) } };
    },

    /**
     * Suspended ceiling with lay-in troffers + (optional) point lights.
     * opts: tile (0.6), troffer every (2.4) metres, lights (true): at most maxLights (6) PointLights, intensity (12), distance (14), color
     */
    ceilingGrid(area, y, c = {}) {
      const r = normRect(area), tile = c.tile ?? 0.6, every = c.every ?? 2.4;
      const C = buf(c.mat ?? 'ceiling'), Lm = buf(c.lightMat ?? 'light'), Gd = buf(c.gridMat ?? 'trim');
      qn(C, [r.x0, y, r.z0], [r.x1, y, r.z0], [r.x1, y, r.z1], [r.x0, y, r.z1], [0, -1, 0], [[r.x0, r.z0], [r.x1, r.z0], [r.x1, r.z1], [r.x0, r.z1]]);
      for (let gx = r.x0 + tile; gx < r.x1 - 1e-3; gx += tile) box(Gd, gx, y - 0.01, (r.z0 + r.z1) / 2, 0.025, 0.02, r.z1 - r.z0);
      for (let gz = r.z0 + tile; gz < r.z1 - 1e-3; gz += tile) box(Gd, (r.x0 + r.x1) / 2, y - 0.01, gz, r.x1 - r.x0, 0.02, 0.025);
      const spots = [];
      for (let lx = r.x0 + every / 2; lx < r.x1; lx += every) for (let lz = r.z0 + every / 2; lz < r.z1; lz += every) {
        qn(Lm, [lx - 0.29, y - 0.015, lz - 0.59], [lx + 0.29, y - 0.015, lz - 0.59], [lx + 0.29, y - 0.015, lz + 0.59], [lx - 0.29, y - 0.015, lz + 0.59], [0, -1, 0]);
        spots.push([lx, lz]);
      }
      if (c.lights !== false && spots.length) {
        const maxL = c.maxLights ?? 6, step = Math.max(1, Math.ceil(spots.length / maxL));
        for (let i = Math.floor(step / 2); i < spots.length && lights.length < 64; i += step) K.light(spots[i][0], y - 0.3, spots[i][1], { intensity: c.intensity ?? 12, distance: c.distance ?? 14, color: c.color ?? 0xfff1dc });
      }
      return r;
    },

    /** point light at local x,y,z (child of the group; hifi/hotspots.js shows it within 55 m) */
    light(x, y, z, l = {}) {
      const pl = new PointLight(new Color(l.color ?? 0xfff1dc), l.intensity ?? 10, l.distance ?? 12, l.decay ?? 1.6);
      pl.position.set(x, y, z); pl.castShadow = false; pl.name = 'interior_light';
      if (meshOnly) return pl; // the lazy mesh pass: the eager (dry) pass already described this light
      if (dry) { const w = toW(x, z); pl.position.set(w[0], baseY + y, w[1]); } // parentless, module frame: the loader parents it
      else group.add(pl);
      lights.push(pl);
      return pl;
    },

    /** structural column: round (r) or square (size), y0..y1; collider square of side 2r (or 2 * c.cr) */
    column(x, z, c = {}) {
      const rr = c.r ?? 0.3, y0 = c.y0 ?? 0, y1 = c.y1 ?? 3.9, B = buf(c.mat ?? 'trim');
      if (c.square || c.size) { const s2 = c.size ?? rr * 2; box(B, x, (y0 + y1) / 2, z, s2, y1 - y0, s2); }
      else {
        const seg = c.seg ?? 12;
        for (let i = 0; i < seg; i++) {
          const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
          const p0 = [x + Math.sin(a0) * rr, z + Math.cos(a0) * rr], p1 = [x + Math.sin(a1) * rr, z + Math.cos(a1) * rr], am = (a0 + a1) / 2;
          qn(B, [p0[0], y0, p0[1]], [p1[0], y0, p1[1]], [p1[0], y1, p1[1]], [p0[0], y1, p0[1]], [Math.sin(am), 0, Math.cos(am)], [[a0 * rr, y0], [a1 * rr, y0], [a1 * rr, y1], [a0 * rr, y1]]);
        }
      }
      const hs = c.cr ?? (c.size ? c.size / 2 : rr); // c.cr: collider half-size when it must stay as it was (a slimmer re-draw)
      collide([[x - hs, z - hs], [x + hs, z - hs], [x + hs, z + hs], [x - hs, z + hs]], y0, y1, { surface: c.surface });
    },

    /** pair of frameless glass leaves standing open against the jambs of opening a..b (local [x,z]); frame + push bars; no collider */
    doubleGlassDoors(a, b, d = {}) {
      const y0 = d.y0 ?? 0, y1 = d.y1 ?? 2.4, th = d.thick ?? 0.25;
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.4) return;
      const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = -uz, nz = ux;
      const G = buf(d.glass ?? 'glass'), F = buf(d.frameMat ?? 'steel'), leaf = L / 2 - 0.04, ry = Math.atan2(ux, uz) - Math.PI / 2;
      // frame: head + two jambs
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      box(F, mid[0], y1 - 0.04, mid[1], L, 0.08, th * 0.6, ry);
      for (const [p, sg] of [[a, 1], [b, -1]]) {
        box(F, p[0] + ux * sg * 0.03, (y0 + y1) / 2, p[1] + uz * sg * 0.03, 0.06, y1 - y0, th * 0.6, ry);
        // leaf swung 80 deg inward (-n side), hinged at the jamb
        const sw = (80 * Math.PI) / 180, dx = ux * sg * Math.cos(sw) - nx * Math.sin(sw), dz = uz * sg * Math.cos(sw) - nz * Math.sin(sw);
        const h0 = [p[0] + ux * sg * 0.06, p[1] + uz * sg * 0.06], h1 = [h0[0] + dx * leaf, h0[1] + dz * leaf];
        const ln = [-dz, 0, dx];
        qn(G, [h0[0], y0 + 0.02, h0[1]], [h1[0], y0 + 0.02, h1[1]], [h1[0], y1 - 0.1, h1[1]], [h0[0], y1 - 0.1, h0[1]], ln);
        beam(F, [h0[0], y0 + 0.02, h0[1]], [h1[0], y0 + 0.02, h1[1]], 0.05);
        beam(F, [h0[0], y1 - 0.1, h0[1]], [h1[0], y1 - 0.1, h1[1]], 0.05);
        const bx = h0[0] + dx * leaf * 0.85, bz = h0[1] + dz * leaf * 0.85;
        beam(F, [bx, y0 + 0.75, bz], [bx, y0 + 1.6, bz], 0.035); // vertical pull bar
      }
    },

    /** grid of study tables (+ chairs) filling a local rect; table colliders 0..0.75 */
    studyTables(area, t = {}) {
      const r = normRect(area), tw = t.tableW ?? 1.6, td = t.tableD ?? 0.8, gapX = t.gapX ?? 1.4, gapZ = t.gapZ ?? 1.8;
      const cols = t.cols ?? Math.max(1, Math.floor((r.x1 - r.x0 + gapX) / (tw + gapX))), rows = t.rows ?? Math.max(1, Math.floor((r.z1 - r.z0 + gapZ) / (td + gapZ)));
      const top = buf(t.mat ?? 'wood'), leg = buf(t.legMat ?? 'steel'), seat = buf(t.chairMat ?? 'fabric');
      const ox = (r.x0 + r.x1) / 2 - (cols * tw + (cols - 1) * gapX) / 2 + tw / 2, oz = (r.z0 + r.z1) / 2 - (rows * td + (rows - 1) * gapZ) / 2 + td / 2;
      let n = 0;
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
        const x = ox + i * (tw + gapX), z = oz + j * (td + gapZ);
        box(top, x, 0.74, z, tw, 0.04, td);
        for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) box(leg, x + sx * (tw / 2 - 0.06), 0.36, z + sz * (td / 2 - 0.06), 0.04, 0.72, 0.04);
        if (t.chairs !== false) for (const sz of [-1, 1]) for (const sx of [-0.4, 0.4]) {
          const cx = x + sx * tw / 1.6 * (tw > 1.2 ? 1 : 0.6), cz = z + sz * (td / 2 + 0.38);
          box(seat, cx, 0.45, cz, 0.44, 0.06, 0.42); box(seat, cx, 0.75, cz + sz * 0.2, 0.44, 0.55, 0.05);
          for (const [lx, lz] of [[-0.19, -0.18], [0.19, -0.18], [0.19, 0.18], [-0.19, 0.18]]) box(leg, cx + lx, 0.21, cz + lz, 0.025, 0.42, 0.025);
        }
        collide([[x - tw / 2, z - td / 2], [x + tw / 2, z - td / 2], [x + tw / 2, z + td / 2], [x - tw / 2, z + td / 2]], 0, 0.76, { surface: 'wood' });
        n++;
      }
      return n;
    },

    /** bookshelf run from local a to b: case + shelves + coloured book spines; full-height collider */
    bookshelves(a, b, s = {}) {
      const h = s.h ?? 2.1, dep = s.depth ?? 0.35, nS = s.shelves ?? 5, y0 = s.y0 ?? 0;
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.3) return;
      const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = -uz, nz = ux, ry = Math.atan2(ux, uz) - Math.PI / 2;
      const C = buf(s.mat ?? 'wood'), BK = buf('books', true);
      const at = (u, o) => [a[0] + ux * u + nx * o, a[1] + uz * u + nz * o];
      const ctr = at(L / 2, 0);
      box(C, ctr[0], y0 + h / 2, ctr[1], L, h, 0.02, ry); // back panel
      for (const u of [0.01, L - 0.01]) { const p = at(u, dep / 2); box(C, p[0], y0 + h / 2, p[1], 0.02, h, dep, ry); }
      const sh = (h - 0.1) / nS, pal = [[0.55, 0.12, 0.1], [0.12, 0.25, 0.45], [0.18, 0.36, 0.2], [0.75, 0.62, 0.3], [0.3, 0.2, 0.15], [0.62, 0.58, 0.52], [0.1, 0.1, 0.12]];
      let seed = Math.round((a[0] * 73 + a[1] * 37 + b[0] * 11) * 100) | 0;
      const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
      for (let k = 0; k <= nS; k++) {
        const y = y0 + 0.05 + k * sh, p = at(L / 2, dep / 2);
        box(C, p[0], y, p[1], L, 0.025, dep, ry);
        if (k === nS) break;
        for (let u = 0.04; u < L - 0.06;) {
          const bw = 0.025 + rnd() * 0.04, bh = sh * (0.62 + rnd() * 0.3), bd = dep * (0.7 + rnd() * 0.25);
          if (rnd() < 0.06) { u += bw * 3; continue; }
          const q = at(u + bw / 2, bd / 2 + 0.02), col = pal[Math.floor(rnd() * pal.length)].map((c) => c * (0.75 + rnd() * 0.5));
          box(BK, q[0], y + 0.0125 + bh / 2, q[1], bw, bh, bd, ry, col);
          u += bw + 0.003;
        }
      }
      const a0 = at(0, 0), a1 = at(L, 0), b1 = at(L, dep), b0 = at(0, dep);
      collide([a0, a1, b1, b0], y0, y0 + h, { surface: 'wood' });
    },

    /** L/U lounge: sofas around a coffee table centred at local x,z, rotated yaw; low colliders */
    loungeSeating(x, z, l = {}) {
      const ry = l.yaw ?? 0, F = buf(l.mat ?? 'fabric'), D = buf(l.tableMat ?? 'wood'), c = Math.cos(ry), s = Math.sin(ry);
      const P = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
      const sofa = (lx, lz, len, rot) => {
        const p = P(lx, lz), rr = ry + rot;
        const back = P(lx + Math.sin(rot) * -0.35, lz + Math.cos(rot) * -0.35);
        box(F, p[0], 0.22, p[1], len, 0.44, 0.85, rr);
        box(F, back[0], 0.6, back[1], len, 0.5, 0.18, rr);
        const cs = Math.cos(rr), sn = Math.sin(rr), hl = len / 2;
        collide([[-hl, -0.45], [hl, -0.45], [hl, 0.45], [-hl, 0.45]].map(([u, v]) => [p[0] + u * cs + v * sn, p[1] - u * sn + v * cs]), 0, 0.85, { surface: 'wood' });
      };
      sofa(0, -1.3, 2.2, 0);
      if ((l.n ?? 3) > 1) sofa(-1.5, 0, 1.8, Math.PI / 2);
      if ((l.n ?? 3) > 2) sofa(1.5, 0, 1.8, -Math.PI / 2);
      const t = P(0, 0);
      box(D, t[0], 0.4, t[1], 1.2, 0.05, 0.7, ry);
      box(D, t[0], 0.19, t[1], 1.0, 0.38, 0.5, ry);
    },

    /** makerspace workbench with pegboard, tools, vise; collider 0..0.95 */
    makerspaceBench(x, z, m = {}) {
      const ry = m.yaw ?? 0, len = m.len ?? 2.4, dep = 0.8, c = Math.cos(ry), s = Math.sin(ry);
      const P = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
      const W = buf(m.mat ?? 'wood'), S = buf('steel'), Dk = buf('dark'), Gd = buf('gold');
      let p = P(0, 0); box(W, p[0], 0.92, p[1], len, 0.06, dep, ry);
      p = P(0, 0.1); box(S, p[0], 0.25, p[1], len - 0.1, 0.03, dep - 0.15, ry); // lower shelf
      for (const [lx, lz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const q = P(lx * (len / 2 - 0.05), lz * (dep / 2 - 0.05)); box(S, q[0], 0.45, q[1], 0.05, 0.9, 0.05, ry); }
      p = P(0, -dep / 2 + 0.02); box(Dk, p[0], 1.55, p[1], len, 1.1, 0.02, ry); // pegboard
      for (let i = 0; i < 9; i++) { const q = P(-len / 2 + 0.25 + i * (len - 0.5) / 8, -dep / 2 + 0.06); box(i % 3 ? S : Gd, q[0], 1.3 + (i % 4) * 0.18, q[1], 0.04, 0.22 + (i % 3) * 0.08, 0.03, ry); }
      p = P(len / 2 - 0.25, dep / 2 - 0.12); box(Dk, p[0], 1.02, p[1], 0.2, 0.14, 0.18, ry); // vise
      const hl = len / 2, hd = dep / 2;
      collide([[-hl, -hd], [hl, -hd], [hl, hd], [-hl, hd]].map(([u, v]) => P(u, v)), 0, 0.95, { surface: 'wood' });
    },

    /**
     * Bleacher tier block: rows stepping up away from the court. area: local rect; dir: '+z' | '-z' | '+x' | '-x' (rising
     * direction); rows (from depth / tread), rise (0.4), tread (0.8), y0 (0), aisle width (1.2, centred) with half-height
     * steps (<= 0.2 m) so players can climb; seat planks on every row.
     */
    bleacherTier(area, b = {}) {
      const r = normRect(area), dir = b.dir ?? '+z', rise = b.rise ?? 0.4, tread = b.tread ?? 0.8, y0 = b.y0 ?? 0, aw = b.aisle ?? 1.2;
      const alongX = dir === '+z' || dir === '-z', depth = alongX ? r.z1 - r.z0 : r.x1 - r.x0, span = alongX ? r.x1 - r.x0 : r.z1 - r.z0;
      const rows = b.rows ?? Math.max(1, Math.floor(depth / tread)), sgn = dir[0] === '+' ? 1 : -1;
      const C = buf(b.mat ?? 'trim'), Sp = buf(b.seatMat ?? 'gold'), Al = buf(b.aisleMat ?? 'trim');
      const R = (s0, s1, d0, d1) => { // span s, depth d (from the low edge) -> local rect
        const D0 = sgn > 0 ? (alongX ? r.z0 : r.x0) + d0 : (alongX ? r.z1 : r.x1) - d1, D1 = sgn > 0 ? (alongX ? r.z0 : r.x0) + d1 : (alongX ? r.z1 : r.x1) - d0;
        const S0 = (alongX ? r.x0 : r.z0) + s0, S1 = (alongX ? r.x0 : r.z0) + s1;
        return alongX ? { x0: S0, x1: S1, z0: D0, z1: D1 } : { x0: D0, x1: D1, z0: S0, z1: S1 };
      };
      const blk = (B, q, ya, yb) => box(B, (q.x0 + q.x1) / 2, (ya + yb) / 2, (q.z0 + q.z1) / 2, q.x1 - q.x0, yb - ya, q.z1 - q.z0);
      const a0 = span / 2 - aw / 2, a1 = span / 2 + aw / 2;
      for (let i = 0; i < rows; i++) {
        const top = y0 + (i + 1) * rise, d0 = i * tread, d1 = (i + 1) * tread;
        for (const [s0, s1] of [[0, a0], [a1, span]]) {
          if (s1 - s0 < 0.1) continue;
          const q = R(s0, s1, d0, d1);
          blk(C, q, y0, top); collide(rectPoly(q), y0, top, { surface: 'concrete', noNav: i > 0 });
          const sq = R(s0 + 0.02, s1 - 0.02, d0 + tread * 0.55, d0 + tread * 0.9);
          blk(Sp, sq, top, top + 0.06);
        }
        for (let k = 0; k < 2; k++) { // aisle: two half steps per row
          const q = R(a0, a1, d0 + k * tread / 2, d0 + (k + 1) * tread / 2), ty = y0 + i * rise + (k + 1) * rise / 2;
          blk(Al, q, y0, ty); collide(rectPoly(q), y0, ty, { surface: 'concrete', noNav: true });
        }
      }
      return { rows, top: y0 + rows * rise };
    },

    /** painted court on a local rect: maple floor + lines (basketball | volleyball | tennis | none) at local y (0.005) */
    courtMarkings(area, c = {}) {
      const r = normRect(area), y = c.y ?? 0.005, sport = c.sport ?? 'basketball', Fl = buf(c.floorMat ?? 'court'), Pn = buf(c.lineMat ?? 'paint'), Ac = buf(c.accentMat ?? 'gold');
      if (c.floor !== false) qn(Fl, [r.x0, y, r.z0], [r.x0, y, r.z1], [r.x1, y, r.z1], [r.x1, y, r.z0], [0, 1, 0], [[r.x0 / 2, r.z0 / 8], [r.x0 / 2, r.z1 / 8], [r.x1 / 2, r.z1 / 8], [r.x1 / 2, r.z0 / 8]]);
      const ly = y + 0.004, lw = 0.05;
      const line = (B, ax, az, bx, bz, w = lw) => { const L = Math.hypot(bx - ax, bz - az) || 1, nx = (-(bz - az) / L) * w / 2, nz = ((bx - ax) / L) * w / 2; qn(B, [ax + nx, ly, az + nz], [bx + nx, ly, bz + nz], [bx - nx, ly, bz - nz], [ax - nx, ly, az - nz], [0, 1, 0]); };
      const arc = (B, cx, cz, rad, a0, a1, seg = 24) => { for (let i = 0; i < seg; i++) { const t0 = a0 + (a1 - a0) * i / seg, t1 = a0 + (a1 - a0) * (i + 1) / seg; line(B, cx + Math.sin(t0) * rad, cz + Math.cos(t0) * rad, cx + Math.sin(t1) * rad, cz + Math.cos(t1) * rad); } };
      const long = r.x1 - r.x0 >= r.z1 - r.z0; // court length along x?
      const L = long ? r.x1 - r.x0 : r.z1 - r.z0, Wd = long ? r.z1 - r.z0 : r.x1 - r.x0, cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2;
      const P = (u, v) => (long ? [cx + u, cz + v] : [cx + v, cz + u]); // u along length from centre, v across
      const seg = (B, u0, v0, u1, v1) => { const a = P(u0, v0), b = P(u1, v1); line(B, a[0], a[1], b[0], b[1]); };
      if (sport === 'none') return;
      const hl = L / 2 - 0.3, hw = Wd / 2 - 0.3;
      seg(Pn, -hl, -hw, hl, -hw); seg(Pn, -hl, hw, hl, hw); seg(Pn, -hl, -hw, -hl, hw); seg(Pn, hl, -hw, hl, hw); seg(Pn, 0, -hw, 0, hw);
      if (sport === 'basketball') {
        const cc = P(0, 0); arc(Pn, cc[0], cc[1], 1.8, 0, Math.PI * 2, 32); arc(Ac, cc[0], cc[1], 0.6, 0, Math.PI * 2, 20);
        for (const sg of [-1, 1]) {
          const bu = sg * hl, ku = bu - sg * 5.8;
          seg(Pn, bu, -2.45, ku, -2.45); seg(Pn, bu, 2.45, ku, 2.45); seg(Pn, ku, -2.45, ku, 2.45);
          const fc = P(ku, 0); arc(Pn, fc[0], fc[1], 1.8, 0, Math.PI * 2, 28);
          const hoop = bu - sg * 1.575, R3 = 6.75, cut = Math.min(hw - 0.6, R3 - 0.01);
          seg(Pn, bu, -cut, hoop, -cut); seg(Pn, bu, cut, hoop, cut);
          const am = Math.asin(cut / R3), hp = P(hoop, 0);
          // arc away from the baseline, in court (u, v) space
          for (let i = 0; i < 28; i++) {
            const t0 = -am + (2 * am * i) / 28, t1 = -am + (2 * am * (i + 1)) / 28;
            seg(Pn, hoop - sg * Math.cos(t0) * R3, Math.sin(t0) * R3, hoop - sg * Math.cos(t1) * R3, Math.sin(t1) * R3);
          }
          void hp;
        }
      } else if (sport === 'volleyball') {
        for (const sg of [-1, 1]) seg(Pn, sg * 3, -hw, sg * 3, hw);
      } else if (sport === 'tennis') {
        for (const sg of [-1, 1]) { seg(Pn, sg * 6.4, -hw * 0.75, sg * 6.4, hw * 0.75); }
        seg(Pn, -6.4, 0, 6.4, 0); seg(Pn, -hl, -hw * 0.75, hl, -hw * 0.75); seg(Pn, -hl, hw * 0.75, hl, hw * 0.75);
      }
    },

    /** roof truss bay: Warren trusses spanning the short side of a local rect at bottom-chord height y; depth (1.2), spacing (6) */
    trussBay(area, y, t = {}) {
      const r = normRect(area), dep = t.depth ?? 1.2, sp = t.spacing ?? 6, S = buf(t.mat ?? 'steel'), w = t.member ?? 0.12;
      const spanX = r.x1 - r.x0 <= r.z1 - r.z0; // trusses span along x when x is the short side
      const len = spanX ? r.z1 - r.z0 : r.x1 - r.x0, sl = spanX ? r.x1 - r.x0 : r.z1 - r.z0;
      const P = (s, l, yy) => (spanX ? [r.x0 + s, yy, r.z0 + l] : [r.x0 + l, yy, r.z0 + s]);
      const n = Math.max(1, Math.floor(len / sp));
      for (let i = 0; i <= n; i++) {
        const l = (i * len) / n, panels = Math.max(2, Math.round(sl / 2));
        beam(S, P(0, l, y), P(sl, l, y), w); beam(S, P(0, l, y + dep), P(sl, l, y + dep), w);
        for (let k = 0; k < panels; k++) {
          const s0 = (k * sl) / panels, s1 = ((k + 1) * sl) / panels;
          beam(S, k % 2 ? P(s0, l, y + dep) : P(s0, l, y), k % 2 ? P(s1, l, y) : P(s1, l, y + dep), w * 0.7);
          beam(S, P(s0, l, y), P(s0, l, y + dep), w * 0.5);
        }
      }
      for (const s of [0, sl / 2, sl]) beam(S, P(s, 0, y + dep), P(s, len, y + dep), w * 0.8); // purlins
      return n + 1;
    },

    // ---------------- furniture library (round 9): everything merges into the per-material buckets above, so a room of
    // 300 chairs is still one draw per material. Colliders are emitted only where a player would bump (tables, counters,
    // railings, seat-row risers), never per chair. Each piece takes local x,z and an optional yaw (radians, local frame).

    /** one chair (seat, back, 4 legs) at local x,z facing local yaw (0 = facing -z, the back on +z); no collider */
    chair(x, z, c = {}) {
      const ry = c.yaw ?? 0, S = buf(c.mat ?? 'fabric'), L = buf(c.legMat ?? 'steel'), cs = Math.cos(ry), sn = Math.sin(ry);
      const P = (u, v) => [x + u * cs + v * sn, z - u * sn + v * cs], sh = c.seatH ?? 0.45, w = c.w ?? 0.46;
      let p = P(0, 0); box(S, p[0], sh, p[1], w, 0.06, 0.44, ry);
      p = P(0, 0.2); box(S, p[0], sh + 0.3, p[1], w, 0.5, 0.05, ry);
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p = P(u * (w / 2 - 0.03), v * 0.19); box(L, p[0], sh / 2 - 0.02, p[1], 0.025, sh - 0.04, 0.025, ry); }
    },

    /** table at local x,z: rectangular (w x d) or round (r); h (0.74); chairs: n per long side (0 = none) or 'round' count */
    table(x, z, t = {}) {
      const ry = t.yaw ?? 0, h = t.h ?? 0.74, T = buf(t.mat ?? 'wood'), L = buf(t.legMat ?? 'steel'), cs = Math.cos(ry), sn = Math.sin(ry);
      const P = (u, v) => [x + u * cs + v * sn, z - u * sn + v * cs];
      if (t.r) {
        const r = t.r, seg = t.seg ?? 12;
        for (let i = 0; i < seg; i++) { // top as a fan of quads (centre, edge, edge, centre)
          const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
          const e0 = [x + Math.sin(a0) * r, z + Math.cos(a0) * r], e1 = [x + Math.sin(a1) * r, z + Math.cos(a1) * r];
          qn(T, [x, h, z], [e0[0], h, e0[1]], [e1[0], h, e1[1]], [x, h, z], [0, 1, 0]);
          qn(T, [e0[0], h - 0.04, e0[1]], [e1[0], h - 0.04, e1[1]], [e1[0], h, e1[1]], [e0[0], h, e0[1]], [Math.sin((a0 + a1) / 2), 0, Math.cos((a0 + a1) / 2)]);
        }
        box(L, x, h / 2, z, 0.08, h, 0.08); box(L, x, 0.02, z, r * 0.9, 0.04, r * 0.9);
        const n = t.chairs ?? 4;
        for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + ry; K.chair(x + Math.sin(a) * (r + 0.35), z + Math.cos(a) * (r + 0.35), { yaw: a + Math.PI, mat: t.chairMat, legMat: t.legMat }); }
        collide([[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]], 0, h + 0.02, { surface: 'wood' });
        return;
      }
      const w = t.w ?? 1.6, d = t.d ?? 0.8;
      let p = P(0, 0); box(T, p[0], h - 0.02, p[1], w, 0.04, d, ry);
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p = P(u * (w / 2 - 0.06), v * (d / 2 - 0.06)); box(L, p[0], (h - 0.04) / 2, p[1], 0.04, h - 0.04, 0.04, ry); }
      const n = t.chairs ?? 0;
      for (let i = 0; i < n; i++) for (const sv of [-1, 1]) {
        const u = -w / 2 + (w / n) * (i + 0.5), q = P(u, sv * (d / 2 + 0.36));
        K.chair(q[0], q[1], { yaw: ry + (sv < 0 ? Math.PI : 0), mat: t.chairMat, legMat: t.legMat });
      }
      collide([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([u, v]) => P(u, v)), 0, h + 0.02, { surface: 'wood' });
    },

    /** grid of tables filling a local rect (dining hall, classroom): table() options + gapX (1.4), gapZ (1.6); returns count */
    tableGrid(area, t = {}) {
      const r = normRect(area), tw = t.r ? t.r * 2 : t.w ?? 1.6, td = t.r ? t.r * 2 : t.d ?? 0.8, gx = t.gapX ?? 1.4, gz = t.gapZ ?? 1.6;
      const cols = Math.max(1, Math.floor((r.x1 - r.x0 + gx) / (tw + gx))), rows = Math.max(1, Math.floor((r.z1 - r.z0 + gz) / (td + gz)));
      const ox = (r.x0 + r.x1) / 2 - ((cols - 1) * (tw + gx)) / 2, oz = (r.z0 + r.z1) / 2 - ((rows - 1) * (td + gz)) / 2;
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) K.table(ox + i * (tw + gx), oz + j * (td + gz), t);
      return cols * rows;
    },

    /** rows of loose chairs filling a local rect, all facing `yaw` (classroom / meeting room); spacing sx (0.6), sz (0.95) */
    chairRows(area, c = {}) {
      const r = normRect(area), sx = c.sx ?? 0.6, sz = c.sz ?? 0.95;
      let n = 0;
      for (let x = r.x0 + sx / 2; x <= r.x1 - sx / 2 + 1e-6; x += sx) for (let z = r.z0 + sz / 2; z <= r.z1 - sz / 2 + 1e-6; z += sz) { K.chair(x, z, c); n++; }
      return n;
    },

    /**
     * Stepped auditorium / lecture-hall seat rows. area: local rect; dir: '+z' | '-z' | '+x' | '-x' (rising direction, away
     * from the stage); rise (0.3), tread (0.95), y0 (0), seat pitch (0.55), aisles: [s] centre offsets along the span from the
     * low edge (default one centred aisle) of width aisle (1.1), with half-height steps (<= 0.2 m). Tiers are solid risers
     * (colliders, noNav above the first); seats are merged fold-down seats with backs, arm dividers and a front modesty panel.
     * lite: true draws each seat as two quads (seat top + back face towards the stage) with one rear quad per run, and a
     * divider box only every `dividers` seats (default 4; 0 = none): ~7 tris/seat instead of 36. Colliders are identical.
     * Returns { rows, seats, top }.
     */
    seatRows(area, s = {}) {
      const r = normRect(area), dir = s.dir ?? '+z', rise = s.rise ?? 0.3, tread = s.tread ?? 0.95, y0 = s.y0 ?? 0, pitch = s.pitch ?? 0.55, aw = s.aisle ?? 1.1;
      const alongX = dir === '+z' || dir === '-z', depth = alongX ? r.z1 - r.z0 : r.x1 - r.x0, span = alongX ? r.x1 - r.x0 : r.z1 - r.z0;
      const rows = s.rows ?? Math.max(1, Math.floor(depth / tread)), sgn = dir[0] === '+' ? 1 : -1;
      const C = buf(s.mat ?? 'carpet'), Ri = buf(s.riserMat ?? 'trim'), St = buf(s.seatMat ?? 'fabric'), Fr = buf(s.frameMat ?? 'dark');
      const W = (sp, d) => { // span offset, depth from the low edge -> local [x, z]
        const D = sgn > 0 ? (alongX ? r.z0 : r.x0) + d : (alongX ? r.z1 : r.x1) - d, S = (alongX ? r.x0 : r.z0) + sp;
        return alongX ? [S, D] : [D, S];
      };
      const R = (s0, s1, d0, d1) => { const a = W(s0, d0), b = W(s1, d1); return normRect({ x0: a[0], z0: a[1], x1: b[0], z1: b[1] }); };
      const facing = alongX ? (sgn > 0 ? 0 : Math.PI) : (sgn > 0 ? -Math.PI / 2 : Math.PI / 2); // chair yaw: back towards the rise
      const ais = (s.aisles ?? [span / 2]).map((c) => [c - aw / 2, c + aw / 2]).sort((a, b) => a[0] - b[0]);
      const runs = []; let at = 0;
      for (const [a0, a1] of ais) { if (a0 - at > pitch) runs.push([at, a0]); at = Math.max(at, a1); }
      if (span - at > pitch) runs.push([at, span]);
      let seats = 0;
      for (let i = 0; i < rows; i++) {
        const top = y0 + i * rise, d0 = i * tread, d1 = (i + 1) * tread;
        if (i > 0) for (const [s0, s1] of [[0, span]]) { // tier: carpeted top + riser face, collider
          const q = R(s0, s1, d0, d1), cy = (y0 + top) / 2;
          box(C, (q.x0 + q.x1) / 2, top - 0.01, (q.z0 + q.z1) / 2, q.x1 - q.x0, 0.02, q.z1 - q.z0);
          box(Ri, (q.x0 + q.x1) / 2, cy, (q.z0 + q.z1) / 2, q.x1 - q.x0, top - y0 - 0.02, q.z1 - q.z0);
          collide(rectPoly(q), y0, top, { surface: 'concrete', noNav: i > 1 });
        }
        for (const [a0, a1] of ais) { // aisle half step up to the next tier
          if (i + 1 >= rows) break;
          const q = R(a0, a1, d1 - tread / 2, d1), ty = top + rise / 2;
          box(Ri, (q.x0 + q.x1) / 2, (y0 + ty) / 2, (q.z0 + q.z1) / 2, q.x1 - q.x0, ty - y0, q.z1 - q.z0);
          collide(rectPoly(q), y0, ty, { surface: 'concrete', noNav: true });
        }
        for (const [s0, s1] of runs) {
          const n = Math.floor((s1 - s0) / pitch), off = s0 + (s1 - s0 - n * pitch) / 2;
          const panel = R(s0, s1, d0 + 0.08, d0 + 0.12); // modesty panel in front of the row
          box(Fr, (panel.x0 + panel.x1) / 2, top + 0.42, (panel.z0 + panel.z1) / 2, panel.x1 - panel.x0, 0.84, panel.z1 - panel.z0);
          if (s.lite) { // seat top + back front per seat, one rear quad per run, sparse dividers
            const cs = Math.cos(facing), sn = Math.sin(facing), fwd = [-sn, 0, -cs], up = [0, 1, 0], dv = s.dividers ?? 4;
            const at = (k, u, v, y) => { const p = W(off + (k + 0.5) * pitch, d0 + tread * 0.55); return [p[0] + u * cs + v * sn, y, p[1] - u * sn + v * cs]; };
            const hw = (pitch - 0.06) / 2;
            for (let k = 0; k <= n; k++) {
              if (dv > 0 && (k % dv === 0 || k === n)) { const q = at(k, -pitch / 2, 0.05, 0); box(Fr, q[0], top + 0.32, q[2], 0.05, 0.64, 0.56, facing); }
              if (k === n) break;
              qn(St, at(k, -hw, -0.25, top + 0.48), at(k, hw, -0.25, top + 0.48), at(k, hw, 0.21, top + 0.48), at(k, -hw, 0.21, top + 0.48), up);
              qn(St, at(k, -hw, 0.205, top + 0.47), at(k, hw, 0.205, top + 0.47), at(k, hw, 0.205, top + 1.09), at(k, -hw, 0.205, top + 1.09), fwd);
              seats++;
            }
            if (n > 0) qn(St, at(0, -hw, 0.275, top + 0.47), at(n - 1, hw, 0.275, top + 0.47), at(n - 1, hw, 0.275, top + 1.09), at(0, -hw, 0.275, top + 1.09), [-fwd[0], 0, -fwd[2]]);
            continue;
          }
          for (let k = 0; k <= n; k++) { // seats + arm dividers between them (and at both ends)
            const p = W(off + (k + 0.5) * pitch, d0 + tread * 0.55);
            const cs = Math.cos(facing), sn = Math.sin(facing), P = (u, v) => [p[0] + u * cs + v * sn, p[1] - u * sn + v * cs];
            let q = P(-pitch / 2, 0.05); box(Fr, q[0], top + 0.32, q[1], 0.05, 0.64, 0.56, facing);
            if (k === n) break;
            q = P(0, -0.02); box(St, q[0], top + 0.44, q[1], pitch - 0.06, 0.08, 0.46, facing);
            q = P(0, 0.24); box(St, q[0], top + 0.78, q[1], pitch - 0.06, 0.62, 0.07, facing);
            seats++;
          }
        }
      }
      return { rows, seats, top: y0 + (rows - 1) * rise };
    },

    /** service counter from local a to b (front on the left of a->b): kick, body, overhanging top; collider 0..h */
    counter(a, b, c = {}) {
      const h = c.h ?? 1.05, dep = c.depth ?? 0.7, L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.3) return;
      const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = -uz, nz = ux, ry = Math.atan2(ux, uz) - Math.PI / 2;
      const Bd = buf(c.mat ?? 'wood'), Tp = buf(c.topMat ?? 'trim'), Kk = buf(c.kickMat ?? 'dark');
      const at = (u, o) => [a[0] + ux * u + nx * o, a[1] + uz * u + nz * o];
      let p = at(L / 2, dep / 2); box(Bd, p[0], (h - 0.04) / 2 + 0.05, p[1], L, h - 0.09, dep - 0.06, ry);
      p = at(L / 2, dep / 2 - 0.04); box(Kk, p[0], 0.05, p[1], L, 0.1, dep - 0.14, ry);
      p = at(L / 2, dep / 2 + 0.03); box(Tp, p[0], h - 0.02, p[1], L + 0.04, 0.04, dep + 0.06, ry);
      if (c.glassGuard) { const G = buf('glass'); p = at(L / 2, 0.02); qn(G, [p[0] - ux * L / 2, h, p[1] - uz * L / 2], [p[0] + ux * L / 2, h, p[1] + uz * L / 2], [p[0] + ux * L / 2, h + 0.5, p[1] + uz * L / 2], [p[0] - ux * L / 2, h + 0.5, p[1] - uz * L / 2], [-nx, 0, -nz]); }
      collide([at(0, 0), at(L, 0), at(L, dep), at(0, dep)], 0, h, { surface: 'wood' });
    },

    /** railing from local a to b at y0: posts every (1.2), top rail, mid rails or a glass infill (glass: true); thin collider */
    railing(a, b, rl = {}) {
      const y0 = rl.y0 ?? 0, h = rl.h ?? 1.07, every = rl.every ?? 1.2, M = buf(rl.mat ?? 'steel'), L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.1) return;
      const n = Math.max(1, Math.round(L / every));
      for (let i = 0; i <= n; i++) { const t = i / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; beam(M, [x, y0, z], [x, y0 + h, z], 0.045); }
      beam(M, [a[0], y0 + h, a[1]], [b[0], y0 + h, b[1]], 0.06);
      if (rl.glass) { const G = buf('glass'), nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L; qn(G, [a[0], y0 + 0.08, a[1]], [b[0], y0 + 0.08, b[1]], [b[0], y0 + h - 0.06, b[1]], [a[0], y0 + h - 0.06, a[1]], [nx, 0, nz]); }
      else for (const f of [0.35, 0.65]) beam(M, [a[0], y0 + h * f, a[1]], [b[0], y0 + h * f, b[1]], 0.03);
      const nx = (-(b[1] - a[1]) / L) * 0.05, nz = ((b[0] - a[0]) / L) * 0.05;
      if (rl.collide !== false) collide([[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]], y0, y0 + h, { surface: 'metal', noNav: !!rl.noNav });
    },

    /** emissive linear fixture (LED strip / slot light) from local a to b at height y, facing down; w (0.1); no light */
    fixtureStrip(a, b, y, f = {}) {
      const w = f.w ?? 0.1, Lm = buf(f.mat ?? 'light'), Hs = buf(f.housingMat ?? 'trim'), L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.05) return;
      const nx = (-(b[1] - a[1]) / L) * (w / 2), nz = ((b[0] - a[0]) / L) * (w / 2), ry = Math.atan2(b[0] - a[0], b[1] - a[1]) - Math.PI / 2;
      qn(Lm, [a[0] + nx, y - 0.005, a[1] + nz], [b[0] + nx, y - 0.005, b[1] + nz], [b[0] - nx, y - 0.005, b[1] - nz], [a[0] - nx, y - 0.005, a[1] - nz], [0, -1, 0]);
      if (f.housing !== false) box(Hs, (a[0] + b[0]) / 2, y + 0.03, (a[1] + b[1]) / 2, L + 0.02, 0.05, w + 0.04, ry);
    },

    /** pendant lamps over a local rect every (2.4) m: cord + emissive shade; hang from ceiling y to drop (0.9) below; no lights */
    pendants(area, y, p = {}) {
      const r = normRect(area), every = p.every ?? 2.4, drop = p.drop ?? 0.9, Sh = buf(p.mat ?? 'dark'), Lm = buf(p.lightMat ?? 'light');
      let n = 0;
      for (let x = r.x0 + every / 2; x < r.x1; x += every) for (let z = r.z0 + every / 2; z < r.z1; z += every) {
        beam(Sh, [x, y, z], [x, y - drop, z], 0.012);
        box(Sh, x, y - drop - 0.1, z, 0.36, 0.2, 0.36);
        qn(Lm, [x - 0.15, y - drop - 0.205, z - 0.15], [x + 0.15, y - drop - 0.205, z - 0.15], [x + 0.15, y - drop - 0.205, z + 0.15], [x - 0.15, y - drop - 0.205, z + 0.15], [0, -1, 0]);
        n++;
      }
      return n;
    },

    /** floor / desk lamp at local x,z: stem + glowing shade (h 1.5 floor lamp, 0.5 on a desk at y) */
    lamp(x, z, l = {}) {
      const y = l.y ?? 0, h = l.h ?? 1.5, M = buf(l.mat ?? 'dark'), Lm = buf(l.lightMat ?? 'light');
      box(M, x, y + 0.02, z, 0.28, 0.04, 0.28); beam(M, [x, y, z], [x, y + h - 0.15, z], 0.03);
      box(Lm, x, y + h - 0.08, z, 0.32, 0.22, 0.32);
    },

    /**
     * Fake light: a soft additive pool of colour on a floor (or any level) at local x,z, radius r, at local y (0.012 above the
     * floor), peak colour `color` scaled by `intensity` (0.35), fading to nothing at the rim. One shared additive vertex-colour
     * mesh per kit (one draw for every pool), so rooms read as lit without spending the 8-light budget. Optional sx/sz stretch.
     */
    lightPool(x, z, r = 2.5, p = {}) {
      if (dry) return;
      const y = p.y ?? 0.012, col = new Color(p.color ?? 0xfff1dc).multiplyScalar(p.intensity ?? 0.35), seg = p.seg ?? 16, sx = p.sx ?? 1, sz = p.sz ?? 1;
      const c = [col.r, col.g, col.b];
      for (let i = 0; i < seg; i++) {
        const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
        const e0 = [x + Math.sin(a0) * r * sx, y, z + Math.cos(a0) * r * sz], e1 = [x + Math.sin(a1) * r * sx, y, z + Math.cos(a1) * r * sz];
        const m0 = [x + Math.sin(a0) * r * sx * 0.45, y, z + Math.cos(a0) * r * sz * 0.45], m1 = [x + Math.sin(a1) * r * sx * 0.45, y, z + Math.cos(a1) * r * sz * 0.45];
        const half = [c[0] * 0.55, c[1] * 0.55, c[2] * 0.55];
        pools.push([[x, y, z], c], [m1, half], [m0, half]); // centre -> inner ring
        pools.push([m0, half], [m1, half], [e1, [0, 0, 0]], [m0, half], [e1, [0, 0, 0]], [e0, [0, 0, 0]]); // inner ring -> rim
      }
    },

    /** register a camera-containment box (local rect, y0..y1) for render.js interior env / rain masking.
     *  o.fog (optional): air density in the box relative to outdoors (render.js volumetrics; 0 = clear, 1 = outdoor air;
     *  unset = the default dusty-interior air, 1 + volInteriorDust = 7x). See hifi/hotspots.js `interiorFog`. */
    interior(area, y0 = 0, y1 = 4, o = {}) {
      if (meshOnly) return;
      const r = normRect(area), c = rectPoly(r).map(([x, z]) => toW(x, z)), xs = c.map((p) => p[0]), zs = c.map((p) => p[1]);
      interiorBoxes.push({ min: [Math.min(...xs), baseY + y0, Math.min(...zs)], max: [Math.max(...xs), baseY + y1, Math.max(...zs)], ...(o.fog != null ? { fog: +o.fog } : {}) });
    },

    /** extra navOpen disc at local x,z */
    navDisc(x, z, rad) { if (meshOnly) return; const p = toW(x, z); navOpen.push([p[0], p[1], rad]); },

    /** build the merged meshes into the group; returns the hotspot contract fields */
    finish() {
      let tris = 0, shellTris = 0;
      if (meshOnly) { solids.length = 0; boxes.length = 0; interiorBoxes.length = 0; lights.length = 0; navOpen.length = 0; }
      for (const B of bufs.values()) {
        if (!B.p.length) continue;
        const m = B.mesh(); m.name = 'interior_' + (B.mat.name || 'mat');
        // only the shell layer (seen from outside) casts sun shadows: interior meshes in the cascades cost ~2 draws each
        // outside for shadows the shell already makes (bf86ce4c, coordinator rule)
        m.castShadow = B.layer === 'shell' && !B.mat.transparent;
        // world: a lazy interior's contents (meshOnly, not the shell) take no sun shadows either: the shells are collider-only
        // with no shadow-casting roof, so the cascades reached inside as grainy dark streaks on walls and floors by day
        m.receiveShadow = !(meshOnly && B.layer !== 'shell');
        if (B.mat.transparent) m.renderOrder = 2;
        if (B.layer === 'shell') { shell.add(m); shellTris += B.tris; } else group.add(m);
        tris += B.tris;
      }
      bufs.clear();
      if (pools.length) { // fake light pools: one additive vertex-colour mesh (no lighting, no depth write)
        const g = new BufferGeometry(), P = new Float32Array(pools.length * 3), C = new Float32Array(pools.length * 3);
        pools.forEach(([p, c], i) => { P.set(p, i * 3); C.set(c, i * 3); });
        g.setAttribute('position', new BufferAttribute(P, 3)); g.setAttribute('color', new BufferAttribute(C, 3)); g.computeBoundingSphere();
        const m = new Mesh(g, poolMaterial()); m.name = 'interior_light_pools'; m.renderOrder = 1; m.castShadow = m.receiveShadow = false;
        group.add(m); tris += pools.length / 3; pools.length = 0;
      }
      group.userData.tris = tris - shellTris; shell.userData.tris = shellTris;
      return { solids, boxes, interiorBoxes, lights, navOpen, tris, shellTris };
    },
  };
  return K;
}
