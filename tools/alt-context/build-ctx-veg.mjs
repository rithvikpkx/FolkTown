// Context-tier tree set for the whole extent: packages/saltline/public/campus/ctx/veg.bin
// Sources (OSM, data/raw/alt-context/osm-extent.json, Overpass `out geom`):
//   cls 0  natural=tree nodes (mapped trees; leaf_type=needleleaved -> spruce)
//   cls 1  natural=wood / landuse=forest polygons, filled on a jittered 7 m grid (holes, roads, buildings, water excluded)
//   cls 2  natural=scrub, sparse small trees
//   cls 3  street trees along residential streets (only where there are houses and no mapped trees nearby)
//   cls 4  yard trees behind houses
//   cls 5  understory saplings in woods and wooded parks
// Record (8 bytes, little endian): int16 x*4, int16 z*4, uint8 species (index into env/trees.js SPECIES order,
//   255 = pick at runtime), uint8 scale*100, uint8 cls, uint8 seed.
// Projection = geo.ts. Usage: node tools/alt-context/build-ctx-veg.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const OX = -86.91406754, OZ = 40.42728706;
const P = (g) => g.map((p) => [(p.lon - OX) * 84666.5, -(p.lat - OZ) * 111195.1]);
const B = { x0: -4350, x1: 1800, z0: -2460, z1: 3450 };
const SP = { oak: 0, maple: 1, locust: 2, linden: 3, pear: 4, spruce: 5 };
let seed = 12345;
const R = () => ((seed = (Math.imul(seed ^ (seed >>> 15), 1 | seed) + 0x6d2b79f5) | 0), ((seed ^ (seed >>> 14)) >>> 0) / 4294967296);
const pickW = (w) => { let r = R() * w.reduce((a, b) => a + b[1], 0); for (const [k, v] of w) if ((r -= v) < 0) return SP[k]; return SP[w[0][0]]; };

const src = JSON.parse(readFileSync('data/raw/alt-context/osm-extent.json', 'utf8'));

// ---- spatial index of segments (roads, building edges) and polygons ----
const CELL = 24;
const key = (i, j) => i * 100003 + j;
function makeIndex() { return new Map(); }
function addSeg(ix, a, b, w, tag) {
  const x0 = Math.floor((Math.min(a[0], b[0]) - w) / CELL), x1 = Math.floor((Math.max(a[0], b[0]) + w) / CELL);
  const z0 = Math.floor((Math.min(a[1], b[1]) - w) / CELL), z1 = Math.floor((Math.max(a[1], b[1]) + w) / CELL);
  const s = { a, b, w, tag };
  for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const k = key(i, j); let l = ix.get(k); if (!l) ix.set(k, (l = [])); l.push(s); }
}
function segDist(p, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz;
  let t = L ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L : 0; t = Math.max(0, Math.min(1, t));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz);
}
// true if p is within (seg.w + pad) of any segment (optionally ignoring one tag)
function nearSeg(ix, p, pad, ignore) {
  const l = ix.get(key(Math.floor(p[0] / CELL), Math.floor(p[1] / CELL)));
  if (!l) return false;
  for (const s of l) if (s.tag !== ignore && segDist(p, s.a, s.b) < s.w + pad) return true;
  return false;
}
function pip(p, r) {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const a = r[i], b = r[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}
const area = (r) => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a / 2); };
const bbox = (r) => { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const [x, z] of r) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } return { x0, z0, x1, z1 }; };
// polygon grid index (for point-in-any-polygon tests)
function polyIndex(polys) {
  const ix = new Map();
  for (const p of polys) {
    const b = (p.bb = bbox(p.outer));
    for (let i = Math.floor(b.x0 / 64); i <= Math.floor(b.x1 / 64); i++) for (let j = Math.floor(b.z0 / 64); j <= Math.floor(b.z1 / 64); j++) { const k = key(i, j); let l = ix.get(k); if (!l) ix.set(k, (l = [])); l.push(p); }
  }
  return (pt) => {
    const l = ix.get(key(Math.floor(pt[0] / 64), Math.floor(pt[1] / 64)));
    if (l) for (const p of l) if (pt[0] >= p.bb.x0 && pt[0] <= p.bb.x1 && pt[1] >= p.bb.z0 && pt[1] <= p.bb.z1 && pip(pt, p.outer) && !p.inner.some((h) => pip(pt, h))) return p;
    return null;
  };
}
// element -> [{outer, inner[]}]
function polysOf(e) {
  if (e.type === 'way' && e.geometry && e.geometry.length > 3) return [{ outer: P(e.geometry), inner: [], tags: e.tags }];
  if (e.type === 'relation' && e.members) {
    const outers = [], inners = [];
    for (const m of e.members) if (m.geometry && m.geometry.length > 3) (m.role === 'inner' ? inners : outers).push(P(m.geometry));
    return outers.map((o) => ({ outer: o, inner: inners.filter((h) => pip(h[0], o)), tags: e.tags }));
  }
  return [];
}

// half widths (centreline to kerb / edge), metres
const ROADW = { motorway: 11, trunk: 10, primary: 8, secondary: 6.5, tertiary: 5.2, unclassified: 4.2, residential: 4.2, living_street: 3.5, service: 2.6, track: 1.8,
  primary_link: 4.5, secondary_link: 4.5, tertiary_link: 4, motorway_link: 5, trunk_link: 5, footway: 0.9, path: 0.8, cycleway: 1.1, pedestrian: 2.5, steps: 1, bridleway: 1 };
const roads = makeIndex(), builds = makeIndex();
const buildingPolys = [], blockPolys = [], woods = [], scrub = [], houses = [], resRoads = [];
const osmTrees = [], parkWoods = [], openPolys = [];
// parks that are woodland on the ground but not mapped as natural=wood in OSM (aerials: Happy Hollow is a wooded ravine,
// Stewart Woods an old-growth woodlot); filled like woods, leaving lawns around shelters, playgrounds and the dog park
const WOODED_PARKS = /^(Happy Hollow Park|Stewart Woods)$/;
for (const e of src.elements) {
  const t = e.tags || {};
  if (e.type === 'node') { if (t.natural === 'tree') osmTrees.push(e); continue; }
  if (t.highway && e.geometry) {
    const w = ROADW[t.highway] ?? 3, r = P(e.geometry);
    for (let i = 1; i < r.length; i++) addSeg(roads, r[i - 1], r[i], w, e.id);
    if (['residential', 'living_street', 'unclassified', 'tertiary'].includes(t.highway)) resRoads.push({ id: e.id, w, r });
    continue;
  }
  if (t.railway && e.geometry) { const r = P(e.geometry); for (let i = 1; i < r.length; i++) addSeg(roads, r[i - 1], r[i], 4, e.id); continue; }
  if (t.building && t.building !== 'no') {
    for (const p of polysOf(e)) {
      buildingPolys.push(p);
      for (let i = 0; i < p.outer.length; i++) addSeg(builds, p.outer[i], p.outer[(i + 1) % p.outer.length], 0, 0);
      const A = area(p.outer);
      if (A > 40 && A < 420 && /^(house|detached|residential|yes|semidetached_house|bungalow)$/.test(t.building)) houses.push({ ...p, A });
    }
    continue;
  }
  if (WOODED_PARKS.test(t.name || '') && (t.leisure === 'park' || t.leisure === 'nature_reserve')) parkWoods.push(...polysOf(e));
  if (t.leisure === 'playground' || t.leisure === 'dog_park' || t.leisure === 'picnic_site') openPolys.push(...polysOf(e));
  if (t.natural === 'wood' || t.landuse === 'forest') { woods.push(...polysOf(e)); continue; }
  if (t.natural === 'scrub') { scrub.push(...polysOf(e)); continue; }
  if (t.natural === 'water' || t.waterway === 'riverbank' || t.amenity === 'parking' || t.leisure === 'pitch' || t.leisure === 'track' || t.leisure === 'swimming_pool'
    || (t.golf && ['fairway', 'green', 'tee', 'bunker', 'water_hazard', 'lateral_water_hazard', 'driving_range'].includes(t.golf)) || t.aeroway || t.landuse === 'farmland')
    blockPolys.push(...polysOf(e));
}
const inBuilding = polyIndex(buildingPolys), inBlock = polyIndex(blockPolys);
const inB = (p) => p[0] > B.x0 && p[0] < B.x1 && p[1] > B.z0 && p[1] < B.z1;
const clearOf = (p, roadPad, bPad) => inB(p) && !inBuilding(p) && !nearSeg(builds, p, bPad) && !nearSeg(roads, p, roadPad) && !inBlock(p);

const out = []; // [x, z, sp, scale, cls]
const treeIx = new Map(); // 12 m grid of placed trees, for spacing checks
const TC = 12;
function place(x, z, sp, s, cls) {
  out.push([x, z, sp, s, cls]);
  const k = key(Math.floor(x / TC), Math.floor(z / TC)); let l = treeIx.get(k); if (!l) treeIx.set(k, (l = [])); l.push([x, z]);
}
function nearTree(p, d) {
  const i0 = Math.floor((p[0] - d) / TC), i1 = Math.floor((p[0] + d) / TC), j0 = Math.floor((p[1] - d) / TC), j1 = Math.floor((p[1] + d) / TC);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const l = treeIx.get(key(i, j)); if (l) for (const q of l) if (Math.hypot(q[0] - p[0], q[1] - p[1]) < d) return true; }
  return false;
}

// cls 0: mapped trees
for (const e of osmTrees) {
  const [p] = P([e]); if (!inB(p)) continue;
  const lt = e.tags.leaf_type;
  place(p[0], p[1], lt === 'needleleaved' ? SP.spruce : 255, 0.8 + R() * 0.45, 0);
}
const nOsm = out.length;

// cls 1: woods
const WOODS = [['oak', 34], ['maple', 30], ['locust', 10], ['linden', 16], ['spruce', 4], ['pear', 6]];
function fill(polys, step, jit, keep, cls, mix, s0, s1, roadPad, bPad = 2.5, skip = null) {
  let n = 0;
  for (const p of polys) {
    const b = bbox(p.outer);
    for (let x = b.x0 + step * 0.5; x < b.x1; x += step) for (let z = b.z0 + step * 0.5; z < b.z1; z += step) {
      const q = [x + (R() - 0.5) * 2 * jit, z + (R() - 0.5) * 2 * jit];
      if (R() > keep || !pip(q, p.outer) || p.inner.some((h) => pip(q, h))) continue;
      if (!clearOf(q, roadPad, bPad) || (skip && skip(q)) || nearTree(q, step * 0.45)) continue;
      place(q[0], q[1], pickW(mix), s0 + R() * (s1 - s0), cls); n++;
    }
  }
  return n;
}
const nWood = fill(woods, 7, 2.6, 0.93, 1, WOODS, 0.95, 1.45, 1.5);
const nScrub = fill(scrub, 11, 4, 0.55, 2, [['pear', 3], ['maple', 3], ['locust', 2], ['spruce', 1]], 0.45, 0.8, 1.5);

// house index for "is this a residential street" tests
const hIx = new Map();
for (const h of houses) { const c = h.outer.reduce((a, q) => [a[0] + q[0] / h.outer.length, a[1] + q[1] / h.outer.length], [0, 0]); h.c = c; const k = key(Math.floor(c[0] / 40), Math.floor(c[1] / 40)); let l = hIx.get(k); if (!l) hIx.set(k, (l = [])); l.push(h); }
function housesNear(p, d) {
  let n = 0; const i0 = Math.floor((p[0] - d) / 40), i1 = Math.floor((p[0] + d) / 40), j0 = Math.floor((p[1] - d) / 40), j1 = Math.floor((p[1] + d) / 40);
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const l = hIx.get(key(i, j)); if (l) for (const h of l) if (Math.hypot(h.c[0] - p[0], h.c[1] - p[1]) < d) n++; }
  return n;
}

// cls 3: street trees, both sides, ~13 m apart, in tree lawns between kerb and sidewalk
const STREET = [['maple', 34], ['oak', 18], ['locust', 18], ['linden', 14], ['pear', 14], ['spruce', 2]];
let nStreet = 0;
for (const rd of resRoads) {
  const r = rd.r; let carry = R() * 11;
  for (let i = 1; i < r.length; i++) {
    const a = r[i - 1], b = r[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1) continue;
    const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
    for (let d = carry; d < L; d += 11) {
      for (const side of [-1, 1]) {
        const off = rd.w + 1.1 + R() * 0.6; // tree lawn between kerb and sidewalk
        const q = [a[0] + ux * d - uz * off * side + (R() - 0.5) * 0.6, a[1] + uz * d + ux * off * side + (R() - 0.5) * 0.6];
        if (R() > 0.72) continue;
        if (!inB(q) || housesNear(q, 40) < 2 || nearTree(q, 8)) continue;
        if (inBuilding(q) || nearSeg(builds, q, 2.5) || inBlock(q) || nearSeg(roads, q, 0.35)) continue;
        place(q[0], q[1], pickW(STREET), 0.75 + R() * 0.5, 3); nStreet++;
      }
    }
    carry = ((carry - L) % 11 + 11) % 11;
  }
}

// cls 4: yard trees behind houses (away from the nearest road)
const YARD = [['maple', 30], ['oak', 22], ['spruce', 16], ['pear', 12], ['linden', 10], ['locust', 10]];
let nYard = 0;
for (const h of houses) {
  if (R() > 0.7) continue;
  // direction to nearest road segment: probe 8 directions
  let best = null;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
    for (let s = 4; s <= 40; s += 4) if (nearSeg(roads, [h.c[0] + dx * s, h.c[1] + dz * s], 0, undefined)) { if (!best || s < best.s) best = { s, dx, dz }; break; }
  }
  const rad = Math.sqrt(h.A / Math.PI);
  const n = R() < 0.4 ? 2 : 1, front = best && R() < 0.35;
  for (let k = 0; k < n + (front ? 1 : 0); k++) {
    const f = k === n; // front-yard tree, between house and street
    const dx = best ? (f ? best.dx : -best.dx) : Math.cos(R() * 6.28), dz = best ? (f ? best.dz : -best.dz) : Math.sin(R() * 6.28), side = (R() - 0.5) * 2 * (f ? rad : 6 + rad);
    const d = f ? Math.min(rad + 3 + R() * 2, best.s - 3) : rad + 4 + R() * 7, q = [h.c[0] + dx * d - dz * side, h.c[1] + dz * d + dx * side];
    if (!clearOf(q, 1.0, 2.0) || nearTree(q, 5.5)) continue;
    place(q[0], q[1], pickW(YARD), 0.7 + R() * 0.55, 4); nYard++;
  }
}

// cls 1 again: wooded parks (after everything else so the other sets keep their random sequence)
const inOpen = polyIndex(openPolys);
const nPark = fill(parkWoods, 7.5, 2.8, 0.88, 1, WOODS, 0.95, 1.5, 2.2, 16, (q) => inOpen(q));

// cls 5: understory (saplings and small understorey trees: maple, redbud/dogwood-like pear, linden, locust) in the gaps of
// the woods and wooded parks, so a wood reads as layered forest instead of an orchard of same-size trunks on a lawn
const UNDER = [['maple', 4], ['pear', 4], ['linden', 2], ['locust', 1]];
function under(polys, step, keep, roadPad, bPad, skip) {
  let n = 0;
  for (const p of polys) {
    const b = bbox(p.outer);
    for (let x = b.x0 + step * 0.5; x < b.x1; x += step) for (let z = b.z0 + step * 0.5; z < b.z1; z += step) {
      const q = [x + (R() - 0.5) * step, z + (R() - 0.5) * step];
      if (R() > keep || !pip(q, p.outer) || p.inner.some((h) => pip(q, h))) continue;
      if (!clearOf(q, roadPad, bPad) || (skip && skip(q)) || nearTree(q, 2.6)) continue;
      place(q[0], q[1], pickW(UNDER), 0.28 + R() * 0.24, 5); n++;
    }
  }
  return n;
}
const nUnder = under(woods, 6.5, 0.6, 1.2, 2.5) + under(parkWoods, 6.5, 0.6, 1.8, 16, (q) => inOpen(q));

const buf = Buffer.alloc(out.length * 8);
out.forEach(([x, z, sp, s, cls], i) => {
  buf.writeInt16LE(Math.round(x * 4), i * 8); buf.writeInt16LE(Math.round(z * 4), i * 8 + 2);
  buf.writeUInt8(sp, i * 8 + 4); buf.writeUInt8(Math.min(255, Math.round(s * 100)), i * 8 + 5); buf.writeUInt8(cls, i * 8 + 6); buf.writeUInt8((R() * 256) | 0, i * 8 + 7);
});
writeFileSync('packages/saltline/public/campus/ctx/veg.bin', buf);
console.log(JSON.stringify({ total: out.length, osm: nOsm, woods: nWood, parkWoods: nPark, under: nUnder, scrub: nScrub, street: nStreet, yard: nYard, houses: houses.length, kb: (buf.length / 1024) | 0 }));
