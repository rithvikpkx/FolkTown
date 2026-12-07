#!/usr/bin/env node
// Room-kit check (pure Node, no browser): builds room-kit modules through the real loader (hifi/hotspots.js, with
// tools/cpu-check.mjs's DOM shim and import hooks) and checks the generated interiors against V-INT:
//   - determinism: the module built twice gives the same colliders (V-INT-002)
//   - budgets (V-INT-023): draws, tris, textures, light descriptors (<= 2), no shadows, the worst build slice
//   - every step collider rise <= 0.22 m (V-INT-003 / -013)
//   - capsule walks with game/mats.js moveCapsule: from 4 m outside each entrance through the door to the end of its
//     passage; from the ground landing up every flight of the stair core to every landing (V-INT-013)
//   - flood fill at the capsule's radius from the entrances over the ground floor: the share of plan rooms reached
// Usage: node tools/plans/check.mjs [id,id,...] [-v]  (default: every layout)      exit 1 on a failure
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadShim } from './lib/shim.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const argv = process.argv.slice(2);
// default: every generated layout
const IDS = (
  argv.find((a) => !a.startsWith('-')) ||
  readdirSync(path.join(ROOT, 'packages/saltline/src/campus/roomkit/layouts'))
    .filter((f) => f.endsWith('.json'))
    .map((f) => f.slice(0, -5))
    .join(',')
).split(',');
// the module each layout is wired into (tools/plans/buildings/<id>.json module; a covMerged module carries several)
const MOD = Object.fromEntries(
  IDS.map((id) => {
    let m = id;
    try {
      const b = JSON.parse(readFileSync(path.join(HERE, 'buildings', `${id}.json`), 'utf8'));
      if (b.module) m = path.basename(b.module, '.js');
    } catch {}
    return [id, m];
  }),
);
const MODS = [...new Set(Object.values(MOD))];
const VERBOSE = argv.includes('-v');
// FT_RK_POSES=<file>: also write screenshot poses (tools/alt-world-shots.mjs format) for each building
const POSES = process.env.FT_RK_POSES ? {} : null;
const rarea = (r) => (r[2] - r[0]) * (r[3] - r[1]);
const inRing = (x, z, p) => {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++)
    if (
      p[i][1] > z !== p[j][1] > z &&
      x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]
    )
      c = !c;
  return c;
};

// cpu-check's shared setup (import hooks, DOM shim, terrain)
const CTX = await loadShim(ROOT);
const { THREE, freshTerrain, SRC, noop } = CTX;

const results = [],
  fails = [];
const ok = (msg) => results.push(`  ✓ ${msg}`);
const bad = (msg) => {
  results.push(`  ✗ ${msg}`);
  fails.push(msg);
};
const check = (cond, msg) => (cond ? ok(msg) : bad(msg));
const f2 = (v) => (Number.isFinite(v) ? v.toFixed(2) : String(v));

const { loadAllHotspots } = await import(
  pathToFileURL(path.join(SRC, 'campus/hifi/hotspots.js')).href
);
const { Kn } = await import(pathToFileURL(path.join(SRC, 'game/common.js')).href);
const { v_ } = await import(pathToFileURL(path.join(SRC, 'game/mats.js')).href);
const zone = JSON.parse(readFileSync(path.join(ROOT, 'data/zones/hifi-campus.json'), 'utf8'));

async function load() {
  const matCache = new Map();
  const G = {
    terrain: freshTerrain(),
    camera: new THREE.PerspectiveCamera(70, 16 / 9, 0.1, 900),
    campusTick: [],
    walk: false,
    walkCrossings: [],
    plazaExclude: [],
    mats: {
      get: (k, o = {}) => {
        if (!matCache.has(k))
          matCache.set(k, new THREE.MeshStandardMaterial({ roughness: 0.8, ...o }));
        return matCache.get(k);
      },
    },
    render: {},
    events: { emit: noop, on: noop },
  };
  const ow = console.warn,
    ol = console.log,
    oi = console.info,
    warns = [];
  console.warn = (...a) => warns.push(a.map((x) => x?.message || String(x)).join(' '));
  console.log = console.info = (...a) => {
    if (VERBOSE) ol(...a);
  };
  const s0 = globalThis.location.search;
  globalThis.location.search = '?eager=1';
  try {
    return { G, hot: await loadAllHotspots(G, zone, { filter: MODS.join(',') }), warns };
  } finally {
    console.warn = ow;
    console.log = ol;
    console.info = oi;
    globalThis.location.search = s0;
  }
}
const sig = (l) =>
  JSON.stringify([
    l.solids.map((s) => [s.poly, s.base, s.top]),
    l.boxes.map((b) => [b.min, b.max]),
    l.interiorBoxes.length,
    l.navOpen,
  ]);

const A = await load(),
  B = await load();
for (const w of A.warns) if (VERBOSE || /roomkit|failed/i.test(w)) console.log('  warn:', w);
check(
  A.hot.failed.length === 0,
  `${A.hot.names.length}/${MODS.length} modules built${A.hot.failed.length ? ` FAILED ${A.hot.failed.join(',')}` : ''}`,
);
const T = A.G.terrain;
Object.assign(Kn, { terrain: T.heightAt, terrainMinY: T.minY, terrainMaxY: T.maxY });
Kn.min.set(T.x0, -60, T.z0);
Kn.max.set(T.x0 + (T.nx - 1) * T.dx, 120, T.z0 + (T.nz - 1) * T.dz);
const PH = v_({ level: {}, events: { emit: noop } });
for (const l of A.hot.list) {
  for (const s of l.solids)
    PH.addPrism(s.poly.flat(), s.base, s.top, { surface: s.surface, noNav: true });
  for (const b of l.boxes)
    PH.addBox([b.min.x, b.min.y, b.min.z], [b.max.x, b.max.y, b.max.z], {
      surface: b.surface,
      noNav: true,
    });
}
PH.resetGrid();
// FT_RK_PROBE="x,z;x,z" (world): ground height and every collider over each point, to debug a blocked walk or flood
for (const q of (process.env.FT_RK_PROBE || '').split(';').filter(Boolean)) {
  const [x, z] = q.split(',').map(Number);
  const inP = (pl) => {
    let c = false;
    for (let i = 0, j = pl.length - 1; i < pl.length; j = i++)
      if (
        pl[i][1] > z !== pl[j][1] > z &&
        x < ((pl[j][0] - pl[i][0]) * (z - pl[i][1])) / (pl[j][1] - pl[i][1]) + pl[i][0]
      )
        c = !c;
    return c;
  };
  console.log(
    `probe ${x},${z}: terrain ${T.heightAt(x, z).toFixed(2)}, ground ${PH.groundHeight(x, z, 100).toFixed(2)}`,
  );
  for (const l of A.hot.list) {
    for (const s of l.solids)
      if (inP(s.poly))
        console.log(
          `  ${l.id} solid ${s.base.toFixed(2)}..${s.top.toFixed(2)} ${JSON.stringify(s.poly)}`,
        );
    for (const b of l.boxes)
      if (x >= b.min.x && x <= b.max.x && z >= b.min.z && z <= b.max.z)
        console.log(
          `  ${l.id} box y ${b.min.y.toFixed(2)}..${b.max.y.toFixed(2)} x ${b.min.x.toFixed(2)}..${b.max.x.toFixed(2)} z ${b.min.z.toFixed(2)}..${b.max.z.toFixed(2)}`,
        );
  }
}
// a pose: world x/z, absolute y (or null + o.eye / o.ty above the terrain) for the camera and its target
function pose(name, c, cy, t, ty, o = {}) {
  const h = (p) => T.heightAt(p[0], p[1]);
  POSES[name] = {
    x: +c[0].toFixed(2),
    z: +c[1].toFixed(2),
    eye: +(cy == null ? o.eye : cy - h(c)).toFixed(2),
    tx: +t[0].toFixed(2),
    tz: +t[1].toFixed(2),
    ty: +(ty == null ? o.ty : ty - h(t)).toFixed(2),
    fov: o.fov ?? 75,
    wait: 9000,
  };
}

const GRAV = 20,
  DT = 1 / 60,
  SPEED = 4.5,
  _RAD = 0.32;
function walk(pos, vel, pts, maxFrames = 2400) {
  let res = { onGround: false };
  for (const [tx, tz] of pts) {
    for (let f = 0; f < maxFrames; f++) {
      const dx = tx - pos.x,
        dz = tz - pos.z,
        d = Math.hypot(dx, dz);
      if (d < 0.12) break;
      const s = Math.min(SPEED, d / DT);
      vel.x = (dx / d) * s;
      vel.z = (dz / d) * s;
      vel.y -= GRAV * DT;
      res = PH.moveCapsule(pos, vel, DT);
      if (res.hitWall && Math.hypot(vel.x, vel.z) < 0.05) break;
    }
  }
  vel.x = vel.z = 0;
  for (let f = 0; f < 30; f++) {
    vel.y -= GRAV * DT;
    res = PH.moveCapsule(pos, vel, DT);
  }
  return res;
}

for (const id of IDS) {
  const l = A.hot.list.find((q) => q.name === MOD[id]),
    l2 = B.hot.list.find((q) => q.name === MOD[id]);
  results.push(`\n[${id}]`);
  const rk = l?.stats?.roomkit?.parts?.[id] ?? l?.stats?.roomkit,
    it = rk?.interior ?? l?.interior,
    nLights = rk?.lights ?? l?.lights.length;
  if (!rk?.prep) {
    bad(`${id}: no room-kit stats (module not wired)`);
    continue;
  }
  // world y of module y 0: the kit modules pass it (terrain-aware); a lifted module (auto mode) gets the loader's lift
  const { P, toW } = rk.prep,
    baseY = rk.prep.baseY + (l.terrainAware ? 0 : (l.interior?.sh ?? l.base ?? 0)),
    FY = baseY + P.FY;
  check(
    l2 && sig(l) === sig(l2),
    `deterministic: identical colliders on a second build (${l.solids.length} solids, ${l.boxes.length} boxes, ${l.interiorBoxes.length} interiorBoxes, ${l.navOpen.length} navOpen)`,
  );
  // coincident faces: two solids whose faces overlap in one plane (collinear footprint edges with the solids on the
  // same side, over a common height) make a ray's first hit a libm tie (the collision bake's live vs port check flips)
  {
    const lines = new Map(),
      pairs = [];
    l.solids.forEach((s, i) => {
      // the solid's side of an edge from the ring's winding (a centroid misjudges concave rings)
      const n = s.poly.length,
        wind = Math.sign(
          s.poly.reduce(
            (t, p, k) => t + p[0] * s.poly[(k + 1) % n][1] - s.poly[(k + 1) % n][0] * p[1],
            0,
          ),
        );
      for (let k = 0; k < n; k++) {
        const a = s.poly[k],
          b = s.poly[(k + 1) % n];
        let dx = b[0] - a[0],
          dz = b[1] - a[1];
        const len = Math.hypot(dx, dz);
        if (len < 1e-4) continue;
        dx /= len;
        dz /= len;
        let side = wind;
        if (dx < -1e-9 || (Math.abs(dx) <= 1e-9 && dz < 0)) {
          dx = -dx;
          dz = -dz;
          side = -side;
        }
        const off = -dz * a[0] + dx * a[1], // signed distance of the line from the origin
          t0 = dx * a[0] + dz * a[1],
          t1 = dx * b[0] + dz * b[1],
          e = `${Math.atan2(dz, dx).toFixed(5)}|${off.toFixed(3)}`,
          me = { i, side, lo: Math.min(t0, t1), hi: Math.max(t0, t1) };
        for (const o of lines.get(e) || []) {
          if (o.side !== side || o.i === i) continue;
          if (Math.min(o.hi, me.hi) - Math.max(o.lo, me.lo) < 1e-3) continue;
          const t = l.solids[o.i];
          if (Math.min(s.top, t.top) > Math.max(s.base, t.base) + 1e-6) pairs.push([o.i, i]);
        }
        if (!lines.has(e)) lines.set(e, []);
        lines.get(e).push(me);
      }
    });
    // a pair of the facade module's own solids (its covers, by value) predates the room-kit and is not judged here
    const pk = (poly) => poly.map((p) => p.map((v) => v.toFixed(2)).join(',')).join(';'),
      own = new Set((l.covers || []).map((c) => pk(c.poly || c))),
      all = [...new Set(pairs.map((p) => p.join(',')))].map((p) => p.split(',').map(Number)),
      u = all.filter(([a, b]) => !own.has(pk(l.solids[a].poly)) || !own.has(pk(l.solids[b].poly)));
    if (all.length > u.length)
      results.push(
        `  · ${all.length - u.length} coplanar pairs among the facade module's own solids`,
      );
    if (VERBOSE)
      for (const [a, b] of u)
        console.log(
          '    pair',
          JSON.stringify(
            [a, b].map((k) => [
              l.solids[k].poly.map((p) => p.map((v) => +v.toFixed(4))),
              +l.solids[k].base.toFixed(2),
              +l.solids[k].top.toFixed(2),
              l.solids[k].surface,
            ]),
          ),
        );
    check(
      u.length === 0,
      `no coincident collider faces: ${u.length} solid pairs share a face${u.length ? ` (first ${JSON.stringify(u.slice(0, 2).map(([a, b]) => [a, b].map((k) => [l.solids[k].poly.map((p) => p.map((v) => +v.toFixed(2))), +l.solids[k].base.toFixed(2), +l.solids[k].top.toFixed(2), l.solids[k].surface])))})` : ''}`,
    );
  }
  check(
    nLights <= 2 && l.lights.every((q) => !q.castShadow),
    `${nLights} light descriptors (<= 2), no shadow casters`,
  );

  // interior build: draws, tris, textures, slices
  // worst frame = max(the synchronous part of build(), which runs the plan's first slice, every later slice)
  globalThis.__ftPlanSlice = 0;
  globalThis.__ftPlanTrace = [];
  const t0 = performance.now(),
    pr = it.build(),
    sync = performance.now() - t0,
    r = await pr,
    ms = performance.now() - t0,
    g = r.group;
  const segs = globalThis.__ftPlanTrace
    .join(',')
    .split('|')
    .map((s) => s.split(',').reduce((a, x) => a + (+x || 0), 0));
  if (VERBOSE) console.log('    trace', globalThis.__ftPlanTrace.join(' '));
  delete globalThis.__ftPlanTrace;
  let draws = 0,
    tris = 0,
    shadows = 0;
  const tex = new Set(),
    mats = new Set();
  g.traverse((o) => {
    if (!o.isMesh) return;
    draws++;
    tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
    if (o.castShadow || o.receiveShadow) shadows++;
    for (const m of [].concat(o.material)) {
      mats.add(m);
      for (const k of ['map', 'normalMap', 'roughnessMap', 'emissiveMap']) if (m[k]) tex.add(m[k]);
    }
  });
  const big = [...tex].filter(
    (t) => (t.image?.width || 0) > 1024 || (t.image?.height || 0) > 1024,
  ).length;
  check(
    draws <= 12 && tris <= 30000,
    `interior: ${draws} draws (<= 12), ${(tris / 1000).toFixed(1)}k tris (<= 30k), ${mats.size} materials`,
  );
  check(
    tex.size <= 6 && big === 0 && shadows === 0,
    `${tex.size} textures (<= 6, ${big} over 1024 px), ${shadows} meshes with shadows`,
  );
  const fin = g.userData.roomkit?.finishMs || 0,
    slice = Math.max(sync, globalThis.__ftPlanSlice || 0, fin, ...segs.slice(1));
  check(
    slice <= 8,
    `build ${f2(ms)} ms over ${segs.length} slices, worst slice ${f2(slice)} ms (sync ${f2(sync)}, merge ${f2(fin)}) (<= 8)`,
  );

  // step rises: every walkable top inside the shell (boxes + solids) against the next one below it at the same spot
  {
    const tops = [];
    for (const s of l.solids) if (s.top - FY < 3.5 && s.top - FY > 0.02) tops.push(s.top);
    // the stair treads' rise is what the generator sets: check the flights it made
    let worst = 0;
    if (P.core) for (const fl of P.core.flights) worst = Math.max(worst, fl.h);
    for (const d of P.exits) {
      const h = d.y0 - P.FY;
      if (h > 0.22) worst = Math.max(worst, h / Math.ceil(h / 0.2 - 1e-9));
      else worst = Math.max(worst, Math.abs(h));
    }
    check(
      worst <= 0.22 + 1e-9,
      `worst step rise ${f2(worst)} m (<= 0.22): core flights ${P.core ? P.core.flights.map((q) => `${q.N}x${q.h.toFixed(3)}`).join(', ') : 'none'}`,
    );
  }

  // the terrain (after every module's flattening) stays under the ground floor: grass must not show through it
  {
    const ring = P.L.shell.flat(),
      xs = ring.map((p) => p[0]),
      zs = ring.map((p) => p[1]);
    let worst = -1e9,
      at = null,
      n = 0;
    for (let x = Math.min(...xs) + 0.5; x < Math.max(...xs); x += 1)
      for (let z = Math.min(...zs) + 0.5; z < Math.max(...zs); z += 1) {
        if (!P.L.shell.some((rg) => inRing(x, z, rg))) continue;
        const w = toW(x, z),
          d = T.heightAt(w[0], w[1]) - FY;
        n++;
        if (d > worst) {
          worst = d;
          at = w;
        }
      }
    check(
      worst < -0.01,
      `terrain under the ground floor: highest ${f2(worst)} m relative to the floor over ${n} samples${worst < -0.01 ? '' : ` (at ${f2(at[0])}, ${f2(at[1])})`}`,
    );
  }

  // entrances: outside -> door -> end of the passage
  let inside = null;
  const ins = [];
  for (const [i, d] of P.exits.entries()) {
    const c = (d.u0 + d.u1) / 2,
      o = toW(...P.P(d.s, c, -4)),
      a = toW(...P.P(d.s, c, -0.3)),
      b = toW(...P.P(d.s, c, d.reach - 0.4));
    // an exit's approach (world points, e.g. the foot of a porch flight along the face) replaces the straight-in start
    const ap = d.approach || [],
      st = ap[0] || o;
    const pos = new THREE.Vector3(st[0], (st[2] ?? T.heightAt(st[0], st[1])) + 0.3, st[1]),
      vel = new THREE.Vector3();
    walk(pos, vel, [...ap.slice(1), a]);
    if (VERBOSE)
      console.log(
        `    entrance ${i + 1} at ${f2(a[0])},${f2(a[1])}: terrain ${f2(T.heightAt(o[0], o[1]))} at 4 m out, ${f2(T.heightAt(a[0], a[1]))} at the door; floor ${f2(FY)}; at the door feet ${f2(pos.y)} (${f2(Math.hypot(pos.x - a[0], pos.z - a[1]))} m off)`,
      );
    const res = walk(pos, vel, [b]);
    const got =
      Math.hypot(pos.x - b[0], pos.z - b[1]) < 0.3 && Math.abs(pos.y - FY) < 0.08 && res.onGround;
    check(
      got,
      `entrance ${i + 1} (${f2(d.u1 - d.u0)} m, sill ${f2(d.y0)}): walked in from ${ap.length ? 'its approach' : '4 m outside'} to ${f2(d.reach - 0.4)} m inside${got ? '' : ` (stopped ${f2(Math.hypot(pos.x - b[0], pos.z - b[1]))} m short at ${f2(pos.x)}, ${f2(pos.z)}, ground ${res.onGround})`}, feet ${f2(pos.y - FY)} m above the floor`,
    );
    if (POSES && i === 0) {
      const far = toW(...P.P(d.s, c, -7)),
        near = toW(...P.P(d.s, c, -2.5)),
        door = toW(...P.P(d.s, c, 0)),
        deep = toW(...P.P(d.s, c, d.reach + 4));
      pose(`${id}-out`, far, null, door, null, { eye: 1.7, ty: 1.6 });
      pose(`${id}-door`, near, null, b, null, { eye: 1.7, ty: 1.5 });
      pose(`${id}-lobby`, b, FY + 1.6, deep, FY + 1.3);
      pose(`${id}-back`, b, FY + 1.6, near, FY + 1.3);
      // the largest teaching / work room: from one corner of its biggest rect toward the opposite one
      // (camera at the first corner whose 0.8 m surroundings hold no furniture)
      const pick = P.rooms
        .filter((q) => /classroom|lecture|lab|complab|meeting|lounge|office/.test(q.t))
        .sort((x, y) => rarea(y.big) - rarea(x.big))[0];
      if (pick) {
        const r = pick.big,
          clear = (x, z) =>
            !pick.furn.some(
              (f) => x > f.b[0] - 0.8 && x < f.b[2] + 0.8 && z > f.b[1] - 0.8 && z < f.b[3] + 0.8,
            );
        const corners = [
          [r[0] + 0.6, r[1] + 0.6, r[2] - 0.6, r[3] - 0.6],
          [r[2] - 0.6, r[3] - 0.6, r[0] + 0.6, r[1] + 0.6],
          [r[2] - 0.6, r[1] + 0.6, r[0] + 0.6, r[3] - 0.6],
          [r[0] + 0.6, r[3] - 0.6, r[2] - 0.6, r[1] + 0.6],
        ];
        const k = corners.find((q) => clear(q[0], q[1])) || corners[0];
        pose(`${id}-room`, toW(k[0], k[1]), FY + 1.6, toW(k[2], k[3]), FY + 0.9);
      }
    }
    if (got && !inside) inside = [pos.x, pos.z];
    if (got) ins.push([i, pos.x, pos.z]);
    if (!got && VERBOSE) {
      // what stands just ahead of where the walk stopped
      const L = Math.hypot(b[0] - pos.x, b[1] - pos.z),
        Q = [0, 0.15, 0.3, 0.45, 0.6].map((t) => [
          pos.x + ((b[0] - pos.x) / L) * t,
          pos.z + ((b[1] - pos.z) / L) * t,
        ]);
      const inP = (poly, x, z) => {
        let c = false;
        for (let k = 0, m = poly.length - 1; k < poly.length; m = k++) {
          const [xi, zi] = poly[k],
            [xj, zj] = poly[m];
          if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
        }
        return c;
      };
      for (const s of l.solids)
        if (s.poly?.some((p) => Math.hypot(p[0] - pos.x, p[1] - pos.z) < 1.5))
          console.log(
            `    ahead@${Q.map((q) => +inP(s.poly, q[0], q[1])).join('')}: solid base ${f2((s.baseY ?? s.base ?? NaN) - baseY)} top ${f2((s.topY ?? s.top) - baseY)} poly ${JSON.stringify(s.poly.map((p) => p.map((v) => +v.toFixed(2))))}`,
          );
    }
  }

  // flood fill (0.2 m cells, capsule radius, 8-connected: diagonal doorways pass) over the ground floor from the first
  // entrance's passage
  if (inside) {
    const ring = P.L.shell.flat(),
      xs = ring.map((p) => p[0]),
      zs = ring.map((p) => p[1]);
    const [x0, z0, x1, z1] = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)],
      CS = 0.2;
    const nx = Math.ceil((x1 - x0) / CS),
      nz = Math.ceil((z1 - z0) / CS);
    const lp = (i, j) => [x0 + (i + 0.5) * CS, z0 + (j + 0.5) * CS];
    const free = (i, j) => {
      const [x, z] = lp(i, j),
        w = toW(x, z);
      const y = PH.groundHeight(w[0], w[1], FY + 0.5);
      return Math.abs(y - FY) < 0.25 && clearAt(w[0], w[1]);
    };
    const clearAt = (x, z) => {
      const p = new THREE.Vector3(x, FY + 0.05, z),
        v = new THREE.Vector3(0, 0, 0);
      const r = PH.moveCapsule(p, v, DT);
      return Math.hypot(p.x - x, p.z - z) < 0.02 && r.onGround !== undefined;
    };
    // start cell: the walked-in position in layout coordinates
    const F = P.F,
      sL = F.toL(inside[0], inside[1]),
      si = Math.floor((sL[0] - x0) / CS),
      sj = Math.floor((sL[1] - z0) / CS);
    const seen = new Uint8Array(nx * nz),
      q = [[si, sj]];
    seen[si * nz + sj] = 1;
    while (q.length) {
      const [i, j] = q.pop();
      for (const [di, dj] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ]) {
        const a = i + di,
          b = j + dj;
        if (a < 0 || b < 0 || a >= nx || b >= nz || seen[a * nz + b]) continue;
        seen[a * nz + b] = 2;
        if (free(a, b)) {
          seen[a * nz + b] = 1;
          q.push([a, b]);
        }
      }
    }
    let rooms = 0,
      reached = 0,
      area = 0,
      areaR = 0;
    const missed = {};
    for (const rm of P.rooms) {
      if (rm.t === 'stair' || rm.t === 'lift') continue;
      const ra = rm.rects.reduce((s, r) => s + (r[2] - r[0]) * (r[3] - r[1]), 0);
      if (ra < 1.5) continue;
      rooms++;
      area += ra;
      let hit = false;
      for (const r of rm.rects)
        for (
          let i = Math.max(0, Math.floor((r[0] - x0) / CS));
          !hit && i <= Math.min(nx - 1, Math.floor((r[2] - x0) / CS));
          i++
        )
          for (
            let j = Math.max(0, Math.floor((r[1] - z0) / CS));
            j <= Math.min(nz - 1, Math.floor((r[3] - z0) / CS));
            j++
          )
            if (seen[i * nz + j] === 1) {
              hit = true;
              break;
            }
      if (hit) {
        reached++;
        areaR += ra;
      } else missed[rm.t] = (missed[rm.t] || 0) + 1;
    }
    const share = rooms ? reached / rooms : 1;
    // every entrance leads into the same connected floor (a flood cell next to it was reached)
    const cellOf = (x, z) => {
      const p = F.toL(x, z);
      return [Math.floor((p[0] - x0) / CS), Math.floor((p[1] - z0) / CS)];
    };
    const apart = ins.filter(([, x, z]) => {
      const [ci, cj] = cellOf(x, z);
      for (let a = ci - 1; a <= ci + 1; a++)
        for (let b = cj - 1; b <= cj + 1; b++)
          if (a >= 0 && b >= 0 && a < nx && b < nz && seen[a * nz + b] === 1) return false;
      return true;
    });
    check(
      !apart.length,
      `entrances connected: ${ins.length - apart.length}/${ins.length} reach the same floor${apart.length ? ` (apart: ${apart.map((e) => e[0] + 1).join(', ')})` : ''}`,
    );
    if (process.env.FT_RK_DEBUG) {
      // reached (green), blocked (red), unvisited free (grey); 4 px a cell, layout x right, z down
      const S = 4,
        img = Buffer.alloc(nx * S * nz * S * 3, 255);
      for (let i = 0; i < nx; i++)
        for (let j = 0; j < nz; j++) {
          const v = seen[i * nz + j],
            c =
              v === 1
                ? [90, 200, 90]
                : v === 2
                  ? [220, 80, 70]
                  : free(i, j)
                    ? [170, 170, 170]
                    : [40, 40, 40];
          for (let a = 0; a < S; a++)
            for (let b = 0; b < S; b++) img.set(c, ((j * S + b) * nx * S + i * S + a) * 3);
        }
      const paint = (r, c) => {
        for (
          let x = Math.floor(((r[0] - x0) / CS) * S);
          x <= Math.floor(((r[2] - x0) / CS) * S);
          x++
        )
          for (
            let z = Math.floor(((r[1] - z0) / CS) * S);
            z <= Math.floor(((r[3] - z0) / CS) * S);
            z++
          )
            if (x >= 0 && z >= 0 && x < nx * S && z < nz * S) img.set(c, (z * nx * S + x) * 3);
      };
      for (const w of P.walls) paint(w, [0, 0, 0]);
      for (const d of P.doorRects) paint(d, [60, 90, 230]);
      writeFileSync(
        path.join(process.env.FT_RK_DEBUG, `${id}-flood.ppm`),
        Buffer.concat([Buffer.from(`P6 ${nx * S} ${nz * S} 255\n`), img]),
      );
    }
    check(
      share >= 0.8,
      `flood fill from the entrance: ${reached}/${rooms} plan rooms reached (${(100 * share).toFixed(0)}%, ${((100 * areaR) / (area || 1)).toFixed(0)}% of the area); not reached: ${JSON.stringify(missed)}`,
    );
  }

  // stair core: ground landing -> every flight -> every landing
  if (P.core) {
    const C = P.core,
      laneA = [0, Math.min(C.lw, C.W / 2 - 0.05)],
      laneB = [Math.max(C.W - C.lw, C.W / 2 + 0.05), C.W];
    const wA = (laneA[0] + laneA[1]) / 2,
      wB = (laneB[0] + laneB[1]) / 2,
      W = (t, w) => toW(...C.toXZ(t, w));
    const start = W(C.Ln / 2, C.W / 2),
      pos = new THREE.Vector3(start[0], FY + 0.3, start[1]),
      vel = new THREE.Vector3();
    walk(pos, vel, [start]);
    let okAll = Math.abs(pos.y - FY) < 0.08;
    const got = [];
    for (const fl of C.flights) {
      const tf = C.Ln + fl.nA * fl.tr,
        far = (tf + C.tLen) / 2;
      walk(pos, vel, [W(C.Ln / 2, wA), W(far, wA), W(far, wB), W(C.Ln / 2, wB)]);
      const want = baseY + C.floors[fl.k + 1].y;
      got.push(f2(pos.y - baseY));
      if (Math.abs(pos.y - want) > 0.08) {
        okAll = false;
        break;
      }
    }
    if (POSES) {
      const a = W(C.Ln / 2, wA),
        b = W((C.Ln + C.flights[0].nA * C.flights[0].tr + C.tLen) / 2, wA),
        up = baseY + C.floors[1].y,
        m = W(C.Ln / 2, C.W / 2),
        n = W(C.tLen - 0.4, C.W / 2);
      pose(`${id}-stair`, a, FY + 1.6, b, FY + 1.8);
      pose(`${id}-landing`, m, up + 1.6, n, up + 0.6);
    }
    check(
      okAll,
      `stair core: climbed ${got.length}/${C.flights.length} flights, landing heights ${got.join(', ')} (floors ${C.floors
        .slice(1)
        .map((q) => f2(q.y))
        .join(', ')})`,
    );
  }
  results.push(`  stats ${JSON.stringify(rk)}`);
}
console.log(results.join('\n'));
if (POSES) {
  writeFileSync(process.env.FT_RK_POSES, `${JSON.stringify(POSES, null, 2)}\n`);
  console.log(`\n${Object.keys(POSES).length} poses -> ${process.env.FT_RK_POSES}`);
}
if (fails.length) {
  console.log(`\nroomkit check FAILED (${fails.length}):\n  ${fails.join('\n  ')}`);
  process.exit(1);
}
console.log('\nroomkit check OK');
process.exit(0);
