// The collision bake. Builds Saltline, opens it with ?bake=1 in headless Chrome twice and checks
// that both sessions export the same bytes, then runs seeded probes (capsule moves, walks, rays,
// ground heights, line of sight, uncrouch headroom, nav cells) against the live physics world and
// against the port loaded from the bake (packages/sim/src/saltline/world.ts), which must agree
// within 1 mm. Writes packages/saltline/public/campus/hifi/collision.bin.gz and collision.json.
//
//   node tools/net/collision-bake.mjs              bake, check and write (pnpm net:bake)
//   node tools/net/collision-bake.mjs --check      fail unless the committed bake is current
//   options: --no-build (reuse the last build), --once (one session, skips the determinism
//            check), --probes=N (20000), --walks=N (500), --seed=N
//
// It takes a tools/hifi/ft-lock.sh slot itself, since Chrome and Vite are shared on this machine.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';
import {
  PROBE_GROUND,
  PROBE_HEADROOM,
  PROBE_LOS,
  PROBE_MOVE,
  PROBE_NAV,
  PROBE_RAY,
  PROBE_STRIDE,
  PROBE_WALK,
  runProbes,
} from '../../packages/saltline/src/net/bake-export.js';
import {
  BAKE_VERSION,
  bakeCounts,
  decodeBake,
  encodeBake,
  navWalkable,
  TERRAIN_DELTA,
  TERRAIN_Q16,
  TERRAIN_SHUFFLE,
} from '../../packages/sim/src/saltline/bake.ts';
import { loadBake } from '../../packages/sim/src/saltline/world.ts';

const root = fileURLToPath(new URL('../../', import.meta.url));
const OUT_DIR = join(root, 'packages/saltline/public/campus/hifi');
const GZ_PATH = join(OUT_DIR, 'collision.bin.gz');
const JSON_PATH = join(OUT_DIR, 'collision.json');
/** Repo-relative: tools/chrome.mjs joins DIST onto the repo root. */
const BUILD_DIR = 'node_modules/.cache/collision-bake';
/** walk=0 also overrides a VITE_WALK build; prewarm=0 skips the GPU prewarm. */
const PAGE = '?bake=1&walk=0&prewarm=0';
const WAIT_MS = 300_000;
/** Characters per CDP round trip when moving base64 in and out of the page. */
const CHUNK = 1 << 20;
const TOLERANCE = 1e-3;
const WALK_STEPS = 60;
/** collision.json names for the terrain encodings; q16 needs the terrain's 16-bit range. */
const ENCODINGS = { shuffle: TERRAIN_SHUFFLE, delta: TERRAIN_DELTA, q16: TERRAIN_Q16 };
/** FTCB header: the terrain encoding is the u32 at byte 64 (bake.ts encodeBake). */
const HEADER_TERRAIN_ENCODING = 64;

class BakeFailure extends Error {}
const fail = (msg) => {
  throw new BakeFailure(msg);
};
const rel = (p) => relative(root, p);
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const sameBytes = (a, b) => a.length === b.length && Buffer.compare(a, b) === 0;
const num = (n) => n.toLocaleString('en-US');
const secs = (ms) => `${(ms / 1000).toFixed(1)} s`;
const encodingName = (raw) => {
  const e = new DataView(raw.buffer, raw.byteOffset, raw.byteLength).getUint32(
    HEADER_TERRAIN_ENCODING,
    true,
  );
  return Object.keys(ENCODINGS).find((k) => ENCODINGS[k] === e) ?? `unknown (${e})`;
};

export function parseArgs(argv) {
  const o = { check: false, build: true, once: false, probes: 20000, walks: 500, seed: 20261202 };
  for (const a of argv) {
    const [k, v] = a.split('=');
    if (k === '--check' && v === undefined) o.check = true;
    else if (k === '--no-build' && v === undefined) o.build = false;
    else if (k === '--once' && v === undefined) o.once = true;
    else if (k === '--probes' || k === '--walks' || k === '--seed') {
      const n = Number(v);
      if (v === undefined || !Number.isSafeInteger(n) || n < 0) fail(`${k} needs a whole number`);
      o[k.slice(2)] = n;
    } else fail(`unknown option ${a}`);
  }
  return o;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Seeded probe records (bake-export.js runProbes layout) around the baked geometry: most points
 * sit on prism edges, box faces, box tops and the terrain, where the two worlds could disagree.
 * `probes` is split 40% moves, 40% rays, 7.5% ground, 7.5% line of sight, 5% headroom; walks and
 * nav cells (10% of `probes`) come on top.
 */
export function makeProbes(data, world, { probes = 20000, walks = 500, seed = 1 } = {}) {
  const rnd = mulberry32(seed);
  const U = (a, b) => a + (b - a) * rnd();
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const { boxes, bounds } = data;
  const nav = data.level?.nav ?? null;
  const zone = nav?.zone ?? {
    minX: bounds.min.x,
    minZ: bounds.min.z,
    maxX: bounds.max.x,
    maxZ: bounds.max.z,
  };
  const terrainY = (x, z) => (world.terrain ? world.terrain.heightAt(x, z) : world.groundY);
  const unit = () => {
    const y = U(-1, 1);
    const a = U(0, 2 * Math.PI);
    const r = Math.sqrt(1 - y * y);
    return { x: r * Math.cos(a), y, z: r * Math.sin(a) };
  };
  const point = () => {
    const b = boxes.length && rnd() >= 0.2 ? pick(boxes) : null;
    let x;
    let z;
    const r = rnd();
    if (!b) {
      x = U(zone.minX, zone.maxX);
      z = U(zone.minZ, zone.maxZ);
    } else if (b.poly && r < 0.5) {
      const n = b.poly.length / 2;
      const i = Math.floor(rnd() * n);
      const j = (i + 1) % n;
      const ax = b.poly[2 * i];
      const az = b.poly[2 * i + 1];
      const ex = b.poly[2 * j] - ax;
      const ez = b.poly[2 * j + 1] - az;
      const len = Math.hypot(ex, ez) || 1;
      const t = rnd();
      const off = U(-1.5, 1.5);
      x = ax + ex * t - (ez / len) * off;
      z = az + ez * t + (ex / len) * off;
    } else if (r < 0.75) {
      const side = Math.floor(rnd() * 4);
      const off = U(-1, 1);
      if (side < 2) {
        x = (side ? b.max.x : b.min.x) + off;
        z = U(b.min.z, b.max.z);
      } else {
        x = U(b.min.x, b.max.x);
        z = (side === 3 ? b.max.z : b.min.z) + off;
      }
    } else {
      x = U(b.min.x - 4, b.max.x + 4);
      z = U(b.min.z - 4, b.max.z + 4);
    }
    const q = rnd();
    let y;
    if (!b) y = terrainY(x, z) + (q < 0.7 ? U(-0.3, 2.5) : U(-2, 30));
    else if (q < 0.45) y = terrainY(x, z) + U(-0.3, 2.5);
    else if (q < 0.75) y = b.max.y + U(-0.6, 0.8);
    else y = U(b.min.y - 1, b.max.y + 1);
    return { x, y, z, b };
  };

  const nMove = Math.round(probes * 0.4);
  const nRay = Math.round(probes * 0.4);
  const nGround = Math.round(probes * 0.075);
  const nLos = Math.round(probes * 0.075);
  const nHead = probes - nMove - nRay - nGround - nLos;
  const nNav = Math.round(probes * 0.1);
  const out = new Float64Array((probes + walks + nNav) * PROBE_STRIDE);
  let o = 0;
  const rec = (...v) => {
    out.set(v, o);
    o += PROBE_STRIDE;
  };
  const DTS = [1 / 60, 1 / 60, 1 / 30, 1 / 20, 0.1];

  for (let i = 0; i < nMove; i++) {
    const p = point();
    const s = rnd() < 0.9 ? U(0, 9) : U(14, 40);
    const a = U(0, 2 * Math.PI);
    const vy = rnd() < 0.3 ? 0 : U(-25, 9);
    const radius = rnd() < 0.7 ? 0.32 : U(0.2, 0.6);
    const h = rnd();
    const height = h < 0.5 ? 1.8 : h < 0.75 ? 1.15 : U(0.8, 2);
    const stepUp = rnd() < 0.85 ? 1 : 0;
    rec(
      PROBE_MOVE,
      p.x,
      p.y,
      p.z,
      s * Math.cos(a),
      vy,
      s * Math.sin(a),
      pick(DTS),
      radius,
      height,
      stepUp,
    );
  }
  for (let i = 0; i < nRay; i++) {
    const p = point();
    const r = rnd();
    let y = p.y;
    let d;
    if (r < 0.1) {
      y = 150;
      d = { x: 0, y: -1, z: 0 };
    } else if (r < 0.4) {
      const q = point();
      const l = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z);
      d = l > 1e-6 ? { x: (q.x - p.x) / l, y: (q.y - p.y) / l, z: (q.z - p.z) / l } : unit();
    } else d = unit();
    const m = rnd();
    const maxDist = m < 0.25 ? U(0.2, 5) : m < 0.5 ? U(5, 60) : m < 0.75 ? U(60, 300) : 500;
    rec(PROBE_RAY, p.x, y, p.z, d.x, d.y, d.z, maxDist);
  }
  for (let i = 0; i < nGround; i++) {
    const p = point();
    const m = rnd();
    let maxY = 1e6;
    if (m < 0.25) maxY = 50;
    else if (m < 0.5) maxY = p.y + U(-1, 2);
    else if (m < 0.6 && p.b) maxY = p.b.max.y;
    else if (m < 0.75 && p.b) maxY = p.b.max.y + U(-0.01, 0.01);
    rec(PROBE_GROUND, p.x, p.z, maxY);
  }
  for (let i = 0; i < nLos; i++) {
    const a = point();
    let b;
    if (rnd() < 0.5) {
      const u = unit();
      const l = U(1, 120);
      b = { x: a.x + u.x * l, y: a.y + u.y * l, z: a.z + u.z * l };
    } else b = point();
    rec(PROBE_LOS, a.x, a.y, a.z, b.x, b.y, b.z);
  }
  for (let i = 0; i < nHead; i++) {
    const p = point();
    const y = p.b && rnd() < 0.3 ? p.b.min.y - U(0.5, 2) : p.y;
    rec(PROBE_HEADROOM, p.x, y, p.z, U(0.3, 0.45), U(0.9, 1.3), rnd() < 0.8 ? 1.8 : U(1.5, 2.2));
  }
  for (let i = 0; i < walks; i++) {
    const p = point();
    const y = rnd() < 0.7 ? terrainY(p.x, p.z) + U(0, 1.5) : p.y;
    const s = U(2, 9);
    const a = U(0, 2 * Math.PI);
    const height = rnd() < 0.8 ? 1.8 : 1.15;
    rec(
      PROBE_WALK,
      p.x,
      y,
      p.z,
      s * Math.cos(a),
      0,
      s * Math.sin(a),
      1 / 60,
      0.32,
      height,
      1,
      WALK_STEPS,
    );
  }
  const ODD = [
    [Number.NaN, 0],
    [0, Number.NaN],
    [Number.POSITIVE_INFINITY, 0],
    [0, Number.NEGATIVE_INFINITY],
  ];
  for (let i = 0; i < nNav; i++) {
    const r = rnd();
    let x;
    let z;
    if (r < 0.02) [x, z] = pick(ODD);
    else if (r < 0.1) {
      x = U(zone.minX - 50, zone.maxX + 50);
      z = U(zone.minZ - 50, zone.maxZ + 50);
    } else if (r < 0.2 && nav) {
      x = nav.minX + Math.floor(U(0, nav.w + 1)) * nav.cell;
      z = nav.minZ + Math.floor(U(0, nav.h + 1)) * nav.cell;
    } else ({ x, z } = point());
    rec(PROBE_NAV, x, z);
  }
  return out;
}

/** Which output slots are flags, surface strings and lengths, per probe kind. */
const LAYOUT = {
  [PROBE_MOVE]: { name: 'move', flags: [0, 1, 2], str: [3], num: [4, 5, 6, 7, 8, 9] },
  [PROBE_WALK]: { name: 'walk', flags: [0, 1, 2], str: [3], num: [4, 5, 6, 7, 8, 9] },
  [PROBE_RAY]: { name: 'ray', flags: [0, 9], str: [8], num: [1, 2, 3, 4, 5, 6, 7] },
  [PROBE_GROUND]: { name: 'ground', flags: [], str: [], num: [0] },
  [PROBE_LOS]: { name: 'los', flags: [0], str: [], num: [] },
  [PROBE_HEADROOM]: { name: 'headroom', flags: [0], str: [], num: [] },
  [PROBE_NAV]: { name: 'nav', flags: [0], str: [], num: [] },
};
const strAt = (r, i) => (r.out[i] < 0 ? null : r.strings[r.out[i]]);

/**
 * Compares runProbes results ({out, strings}) from two worlds. Flags and surfaces must match
 * exactly, numbers within `tolerance` (NaN only matches NaN). Returns per-kind stats (n, exact,
 * ok, maxErr over the records that pass) and the offsets of the records that fail.
 */
export function compareProbes(input, a, b, tolerance = TOLERANCE) {
  const stats = {};
  const failures = [];
  for (let o = 0; o < input.length; o += PROBE_STRIDE) {
    const L = LAYOUT[input[o]];
    if (!L) fail(`probe record ${o / PROBE_STRIDE} has unknown kind ${input[o]}`);
    stats[L.name] ??= { n: 0, exact: 0, ok: 0, maxErr: 0 };
    const s = stats[L.name];
    s.n++;
    let exact = true;
    let ok = true;
    let err = 0;
    for (const j of L.flags) if (!Object.is(a.out[o + j], b.out[o + j])) ok = exact = false;
    for (const j of L.str) if (strAt(a, o + j) !== strAt(b, o + j)) ok = exact = false;
    for (const j of L.num) {
      const x = a.out[o + j];
      const y = b.out[o + j];
      if (Object.is(x, y)) continue;
      exact = false;
      const d = Math.abs(x - y);
      if (!(d <= tolerance)) ok = false;
      else if (d > err) err = d;
    }
    if (exact) s.exact++;
    if (ok) {
      s.ok++;
      if (err > s.maxErr) s.maxErr = err;
    } else failures.push(o);
  }
  return { stats, failures };
}

export function describeProbe(input, a, b, o, names = ['live', 'port']) {
  const L = LAYOUT[input[o]];
  const fmt = (r) =>
    Array.from(r.out.subarray(o, o + PROBE_STRIDE), (v, j) =>
      L.str.includes(j) ? JSON.stringify(strAt(r, o + j)) : String(v),
    ).join(', ');
  return [
    `${L.name} #${o / PROBE_STRIDE} in [${Array.from(input.subarray(o, o + PROBE_STRIDE)).join(', ')}]`,
    `    ${names[0]} [${fmt(a)}]`,
    `    ${names[1]} [${fmt(b)}]`,
  ].join('\n');
}

const boxKey = (b) =>
  JSON.stringify([
    b.min.x,
    b.min.y,
    b.min.z,
    b.max.x,
    b.max.y,
    b.max.z,
    b.surface,
    b.tag,
    b.noNav,
    b.hitOnly,
    b.playerOnly,
    b.poly ? Array.from(b.poly) : null,
  ]);

/** Human-readable differences between two decoded bakes (empty when they are the same). */
export function diffBakes(a, b) {
  const out = [];
  const cmp = (what, x, y) => {
    if (!Object.is(x, y)) out.push(`${what}: ${x} vs ${y}`);
  };
  for (const k of ['groundY', 'seaY', 'quayX', 'terrainMinY', 'terrainMaxY', 'groundSurface'])
    cmp(k, a[k], b[k]);
  for (const c of ['min', 'max'])
    for (const k of ['x', 'y', 'z']) cmp(`bounds.${c}.${k}`, a.bounds[c][k], b.bounds[c][k]);
  for (const k of ['x0', 'z0', 'w', 'h']) cmp(`grid.${k}`, a.grid[k], b.grid[k]);

  cmp('box count', a.boxes.length, b.boxes.length);
  const n = Math.min(a.boxes.length, b.boxes.length);
  const differ = [];
  for (let i = 0; i < n; i++) if (boxKey(a.boxes[i]) !== boxKey(b.boxes[i])) differ.push(i);
  if (differ.length) {
    const i = differ[0];
    out.push(`boxes: ${differ.length} of ${n} differ by index; first #${i}:`);
    out.push(`    ${boxKey(a.boxes[i])}`, `    ${boxKey(b.boxes[i])}`);
    const tags = {};
    for (const k of differ)
      tags[a.boxes[k].tag || '(none)'] = (tags[a.boxes[k].tag || '(none)'] ?? 0) + 1;
    const top = Object.entries(tags)
      .sort((p, q) => q[1] - p[1])
      .slice(0, 8);
    out.push(`    differing tags: ${top.map(([t, c]) => `${t} ×${c}`).join(', ')}`);
    const sa = a.boxes.map(boxKey).sort();
    const sb = b.boxes.map(boxKey).sort();
    const sameSet = sa.length === sb.length && sa.every((k, j) => k === sb[j]);
    out.push(`    ${sameSet ? 'same boxes in a different order' : 'different boxes'}`);
  }

  const ta = a.terrain;
  const tb = b.terrain;
  if (!ta !== !tb)
    out.push(`terrain: ${ta ? 'present' : 'absent'} vs ${tb ? 'present' : 'absent'}`);
  else if (ta) {
    // one grid: the terrain itself, or one of its coarser levels
    const grid = (what, ga, gb) => {
      for (const k of ['x0', 'z0', 'dx', 'dz', 'nx', 'nz']) cmp(`${what}.${k}`, ga[k], gb[k]);
      // the range is only stored by the q16 encoding: compare it when both bakes carry one
      if (ga.q16 && gb.q16) {
        cmp(`${what}.q16.minY`, ga.q16.minY, gb.q16.minY);
        cmp(`${what}.q16.maxY`, ga.q16.maxY, gb.q16.maxY);
      }
      if (ga.heights.length !== gb.heights.length) return;
      let count = 0;
      let max = 0;
      let i0 = Infinity;
      let i1 = -Infinity;
      let j0 = Infinity;
      let j1 = -Infinity;
      for (let k = 0; k < ga.heights.length; k++) {
        if (Object.is(ga.heights[k], gb.heights[k])) continue;
        count++;
        max = Math.max(max, Math.abs(ga.heights[k] - gb.heights[k]));
        const i = k % ga.nx;
        const j = Math.floor(k / ga.nx);
        i0 = Math.min(i0, i);
        i1 = Math.max(i1, i);
        j0 = Math.min(j0, j);
        j1 = Math.max(j1, j);
      }
      if (count) {
        const X = (i) => ga.x0 + i * ga.dx;
        const Z = (j) => ga.z0 + j * ga.dz;
        out.push(
          `${what}: ${count} nodes differ (max ${max.toFixed(3)} m) within x ${X(i0)}..${X(i1)}, z ${Z(j0)}..${Z(j1)}`,
        );
      }
    };
    grid('terrain', ta, tb);
    const va = ta.levels ?? [];
    const vb = tb.levels ?? [];
    cmp('terrain.levels count', va.length, vb.length);
    // the blend only means something (and is only stored) with coarser levels
    if (va.length && vb.length) cmp('terrain.blend', ta.blend, tb.blend);
    for (let k = 0; k < Math.min(va.length, vb.length); k++)
      grid(`terrain.levels[${k}]`, va[k], vb[k]);
  }

  const la = a.level;
  const lb = b.level;
  if (!la !== !lb) out.push(`level: ${la ? 'present' : 'absent'} vs ${lb ? 'present' : 'absent'}`);
  else if (la) {
    const na = la.nav;
    const nb = lb.nav;
    if (!na !== !nb) out.push(`nav: ${na ? 'present' : 'absent'} vs ${nb ? 'present' : 'absent'}`);
    else if (na) {
      for (const k of ['minX', 'minZ', 'cell', 'w', 'h']) cmp(`nav.${k}`, na[k], nb[k]);
      for (const k of ['minX', 'minZ', 'maxX', 'maxZ'])
        cmp(`nav.zone.${k}`, na.zone[k], nb.zone[k]);
      if (na.blocked.length === nb.blocked.length) {
        let count = 0;
        let first = -1;
        for (let k = 0; k < na.blocked.length; k++)
          if (na.blocked[k] !== nb.blocked[k]) {
            count++;
            if (first < 0) first = k;
          }
        if (count) {
          const x = na.minX + (first % na.w) * na.cell;
          const z = na.minZ + Math.floor(first / na.w) * na.cell;
          out.push(`nav: ${count} cells differ; first at x ${x}, z ${z}`);
        }
      }
    }
    const list = (what, xs, ys) => {
      cmp(`${what} count`, xs.length, ys.length);
      for (let i = 0; i < Math.min(xs.length, ys.length); i++) {
        const p = JSON.stringify(xs[i]);
        const q = JSON.stringify(ys[i]);
        if (p !== q) {
          out.push(`${what} #${i}: ${p} vs ${q}`);
          break;
        }
      }
    };
    list('spawn', la.spawns, lb.spawns);
    list('arena', la.arenas, lb.arenas);
  }
  return out;
}

/**
 * The committed bake, checked for internal consistency (sha256, sizes, version, counts). With
 * `required` a missing or inconsistent bake fails; without, it is reported and ignored.
 */
function readCommitted(required) {
  const missing = [GZ_PATH, JSON_PATH].filter((p) => !existsSync(p));
  if (missing.length) {
    if (required) fail(`${missing.map(rel).join(' and ')} missing: run pnpm net:bake`);
    return null;
  }
  const problems = [];
  let json = null;
  let gz = null;
  let raw = null;
  try {
    json = JSON.parse(readFileSync(JSON_PATH, 'utf8'));
    gz = readFileSync(GZ_PATH);
    raw = new Uint8Array(gunzipSync(gz));
    if (json.format !== 'FTCB') problems.push(`format ${json.format}`);
    if (json.version !== BAKE_VERSION)
      problems.push(`version ${json.version}, expected ${BAKE_VERSION}`);
    if (json.sha256 !== sha256(raw)) problems.push('sha256 does not match the unzipped bytes');
    if (json.sizes?.raw !== raw.length)
      problems.push(`sizes.raw ${json.sizes?.raw} ≠ ${raw.length}`);
    if (json.sizes?.gz !== gz.length) problems.push(`sizes.gz ${json.sizes?.gz} ≠ ${gz.length}`);
    if (!Object.hasOwn(ENCODINGS, json.terrainEncoding))
      problems.push(`terrainEncoding ${json.terrainEncoding}`);
    else if (encodingName(raw) !== json.terrainEncoding)
      problems.push(
        `terrainEncoding ${json.terrainEncoding} but the file holds ${encodingName(raw)}`,
      );
    const counts = bakeCounts(decodeBake(raw));
    if (JSON.stringify(counts) !== JSON.stringify(json.counts))
      problems.push(`counts ${JSON.stringify(json.counts)} ≠ ${JSON.stringify(counts)}`);
  } catch (e) {
    problems.push(String(e?.message ?? e));
  }
  if (problems.length) {
    const msg = `the committed bake is inconsistent: ${problems.join('; ')}`;
    if (required) fail(`${msg}: run pnpm net:bake`);
    console.warn(`warning: ${msg} (it will be replaced)`);
    return null;
  }
  return { json, gz, raw };
}

function build() {
  const env = { ...process.env };
  delete env.VITE_WALK;
  const t = performance.now();
  const r = spawnSync(
    'pnpm',
    [
      '--filter',
      '@folktown/saltline',
      'exec',
      'vite',
      'build',
      '--outDir',
      join(root, BUILD_DIR),
      '--emptyOutDir',
      '--logLevel',
      'warn',
    ],
    { cwd: root, stdio: 'inherit', env },
  );
  if (r.error) fail(`could not run pnpm: ${r.error.message}`);
  if (r.status !== 0) fail(`vite build failed (exit ${r.status})`);
  if (!existsSync(join(root, BUILD_DIR, 'index.html'))) fail('vite build wrote no index.html');
  console.log(`built Saltline into ${BUILD_DIR} in ${secs(performance.now() - t)}`);
}

const STATUS = `({
  ready: typeof window.__bake === 'function',
  error: window.__bakeError ? String(window.__bakeError) : null,
  fatal: window.__fatal ? String(window.__fatal) : null,
})`;

async function pull(ev, name, length) {
  let s = '';
  for (let i = 0; i < length; i += CHUNK) s += await ev(`window.${name}.slice(${i}, ${i + CHUNK})`);
  if (s.length !== length) fail(`read ${s.length} of ${length} base64 characters of ${name}`);
  return s;
}

/** One headless Chrome session: waits for window.__bake, exports, optionally runs live probes. */
async function session(chrome, n, makeInput) {
  const t0 = performance.now();
  return chrome.withPage([], { uncapped: false }, async ({ ev, logs }) => {
    let st;
    for (;;) {
      st = await ev(STATUS);
      if (st.ready || st.error || st.fatal) break;
      if (performance.now() - t0 > WAIT_MS) {
        const tail = logs.slice(-5).join(' | ') || 'none';
        fail(`session ${n}: no window.__bake after ${secs(WAIT_MS)}; console errors: ${tail}`);
      }
      await chrome.sleep(1000);
    }
    if (st.fatal) fail(`session ${n}: the game failed to boot: ${st.fatal}`);
    if (st.error) fail(`session ${n}: the bake exporter failed to install: ${st.error}`);
    const loadMs = performance.now() - t0;
    const refusals = await ev('window.__bake.refusals()');
    if (refusals.length) fail(`session ${n}: the page refuses to bake: ${refusals.join('; ')}`);
    const meta = await ev(`(() => {
      const r = window.__bake();
      window.__bakeOut = r.base64;
      return { length: r.base64.length, bytes: r.bytes, counts: r.counts, dropped: r.dropped };
    })()`);
    const raw = new Uint8Array(Buffer.from(await pull(ev, '__bakeOut', meta.length), 'base64'));
    if (raw.length !== meta.bytes) fail(`session ${n}: got ${raw.length} of ${meta.bytes} bytes`);
    let probe = null;
    const input = makeInput ? makeInput(raw) : null;
    if (input) {
      const t = performance.now();
      const b64 = Buffer.from(input.buffer, input.byteOffset, input.byteLength).toString('base64');
      await ev('window.__probeIn = ""');
      for (let i = 0; i < b64.length; i += CHUNK)
        await ev(`window.__probeIn += ${JSON.stringify(b64.slice(i, i + CHUNK))}`);
      const pm = await ev(`(() => {
        const r = window.__bake.probe(window.__probeIn);
        window.__probeOut = r.out;
        return { length: r.out.length, strings: r.strings };
      })()`);
      const bytes = new Uint8Array(Buffer.from(await pull(ev, '__probeOut', pm.length), 'base64'));
      if (bytes.length !== input.byteLength) fail(`session ${n}: probe output has the wrong size`);
      probe = { out: new Float64Array(bytes.buffer), strings: pm.strings };
      probe.ms = performance.now() - t;
    }
    return { raw, meta, probe, loadMs, logs: logs.slice() };
  });
}

function checkProbes(input, live, raw) {
  const world = loadBake(raw);
  const t = performance.now();
  const port = runProbes(world, input, {
    vec: (x, y, z) => ({ x, y, z }),
    headroom: (p, radius, crouch, stand) => world.headroom(p, radius, crouch, stand),
    walkable: (x, z) => (world.level?.nav ? navWalkable(world.level.nav, x, z) : false),
  });
  const portMs = performance.now() - t;
  const { stats, failures } = compareProbes(input, live, port);
  console.log(`probes against the live world (tolerance ${TOLERANCE * 1000} mm):`);
  let total = 0;
  let exact = 0;
  let maxErr = 0;
  for (const [name, s] of Object.entries(stats)) {
    total += s.n;
    exact += s.exact;
    maxErr = Math.max(maxErr, s.maxErr);
    const bad = s.n - s.ok;
    console.log(
      `  ${name.padEnd(9)} ${String(s.n).padStart(6)}  exact ${String(s.exact).padStart(6)}  max error ${s.maxErr.toExponential(2)}${bad ? `  FAILED ${bad}` : ''}`,
    );
  }
  console.log(
    `  all       ${String(total).padStart(6)}  exact ${String(exact).padStart(6)}  max error ${maxErr.toExponential(2)}  (live ${secs(live.ms)}, port ${secs(portMs)})`,
  );
  if (failures.length) {
    for (const o of failures.slice(0, 10)) console.log(describeProbe(input, live, port, o));
    fail(`${failures.length} probes disagree with the live world`);
  }
  return { total, exact, maxErr };
}

function printDiff(lines) {
  for (const l of lines.slice(0, 40)) console.log(`  ${l}`);
  if (lines.length > 40) console.log(`  … ${lines.length - 40} more`);
}

function warnLogs(n, logs) {
  if (!logs.length) return;
  console.warn(
    `session ${n}: ${logs.length} console errors, first: ${logs.slice(0, 3).join(' | ')}`,
  );
}

async function main(opts) {
  const t0 = performance.now();
  const committed = readCommitted(opts.check);
  if (opts.build) build();
  process.env.DIST = BUILD_DIR;
  process.env.PAGE = PAGE;
  const chrome = await import('../chrome.mjs');
  chrome.requireDist();

  const probeOpts = { probes: opts.probes, walks: opts.walks, seed: opts.seed };
  let probeInput = null;
  const makeInput = (raw) => {
    if (!opts.probes && !opts.walks) return null;
    probeInput = makeProbes(decodeBake(raw), loadBake(raw), probeOpts);
    return probeInput;
  };
  const s1 = await session(chrome, 1, makeInput);
  warnLogs(1, s1.logs);
  const data = decodeBake(s1.raw);
  const counts = bakeCounts(data);
  if (JSON.stringify(counts) !== JSON.stringify(s1.meta.counts))
    fail(`decoded counts ${JSON.stringify(counts)} ≠ exported ${JSON.stringify(s1.meta.counts)}`);
  console.log(
    `session 1: ready in ${secs(s1.loadMs)}; ${num(counts.boxes)} boxes (${num(counts.prisms)} prisms, ${num(counts.polyCoords)} footprint coordinates), ${counts.strings} strings, ${num(counts.terrainNodes)} terrain nodes, ${num(counts.navCells)} nav cells, ${counts.spawns} spawns, ${counts.arenas} arenas; dropped ${s1.meta.dropped} boxes`,
  );
  const exportedEncoding = encodingName(s1.raw);
  const reencoded = encodeBake(data, { terrainEncoding: ENCODINGS[exportedEncoding] });
  if (!sameBytes(reencoded, s1.raw))
    fail('encodeBake(decodeBake(bytes)) does not give the bytes back');

  if (opts.check) {
    const enc = committed.json.terrainEncoding;
    const fresh = encodeBake(data, { terrainEncoding: ENCODINGS[enc] });
    if (!sameBytes(fresh, committed.raw)) {
      console.log(`a fresh bake differs from ${rel(GZ_PATH)}:`);
      printDiff(diffBakes(decodeBake(committed.raw), data));
      fail('the collision bake is stale: run pnpm net:bake');
    }
    if (s1.probe) checkProbes(probeInput, s1.probe, committed.raw);
    console.log(
      `ok: ${rel(GZ_PATH)} is current (sha256 ${committed.json.sha256}) in ${secs(performance.now() - t0)}`,
    );
    return;
  }

  if (!opts.once) {
    const s2 = await session(chrome, 2, null);
    warnLogs(2, s2.logs);
    if (!sameBytes(s1.raw, s2.raw)) {
      console.log('the two sessions exported different bakes:');
      printDiff(diffBakes(data, decodeBake(s2.raw)));
      fail('the bake is not deterministic');
    }
    console.log(`session 2: ready in ${secs(s2.loadMs)}; identical bytes`);
  }

  // q16 stores every terrain grid as codes over its range: only when every grid has one
  const q16able =
    data.terrain?.q16 != null && (data.terrain.levels ?? []).every((l) => l.q16 != null);
  const variants = Object.entries(ENCODINGS)
    .filter(([name]) => name !== 'q16' || q16able)
    .map(([name, e]) => {
      const raw = encodeBake(data, { terrainEncoding: e });
      return { name, raw, gz: gzipSync(raw, { level: 9 }) };
    });
  for (const v of variants) {
    const back = decodeBake(v.raw);
    if (
      diffBakes(data, back).length ||
      !sameBytes(encodeBake(back, { terrainEncoding: ENCODINGS[v.name] }), v.raw)
    )
      fail(`the ${v.name} encoding does not round-trip`);
  }
  const pick = variants.reduce((p, q) => (q.gz.length < p.gz.length ? q : p));
  console.log(
    `encodings: ${variants.map((v) => `${v.name} raw ${num(v.raw.length)} B, gz ${num(v.gz.length)} B`).join('; ')} → ${pick.name}`,
  );
  const probeStats = s1.probe ? checkProbes(probeInput, s1.probe, pick.raw) : null;

  const sha = sha256(pick.raw);
  if (committed && committed.json.sha256 === sha) {
    console.log(`unchanged: ${rel(GZ_PATH)} already holds this bake (sha256 ${sha})`);
  } else {
    const json = {
      format: 'FTCB',
      version: BAKE_VERSION,
      sha256: sha,
      terrainEncoding: pick.name,
      counts,
      sizes: { raw: pick.raw.length, gz: pick.gz.length },
    };
    writeFileSync(GZ_PATH, pick.gz);
    writeFileSync(JSON_PATH, `${JSON.stringify(json, null, 2)}\n`);
    console.log(
      `wrote ${rel(GZ_PATH)} (${num(pick.gz.length)} B) and ${rel(JSON_PATH)}; sha256 ${sha}`,
    );
  }
  if (!probeStats) console.warn('warning: no probes were run (--probes=0 --walks=0)');
  console.log(`done in ${secs(performance.now() - t0)}`);
}

function runLocked() {
  const self = fileURLToPath(import.meta.url);
  const r = spawnSync(
    'zsh',
    [join(root, 'tools/hifi/ft-lock.sh'), process.execPath, self, ...process.argv.slice(2)],
    { stdio: 'inherit', env: { ...process.env, FT_LOCK_HELD: '1' } },
  );
  if (r.error) {
    console.error(`could not take an ft-lock slot: ${r.error.message}`);
    return 1;
  }
  return r.status ?? 1;
}

const isMain =
  process.argv[1] && pathToFileURL(realpathSync(process.argv[1])).href === import.meta.url;
if (isMain) {
  try {
    const opts = parseArgs(process.argv.slice(2));
    if (process.platform === 'darwin' && !process.env.FT_LOCK_HELD) process.exitCode = runLocked();
    else await main(opts);
  } catch (e) {
    if (!(e instanceof BakeFailure)) throw e;
    console.error(`FAIL: ${e.message}`);
    process.exitCode = 1;
  }
}
