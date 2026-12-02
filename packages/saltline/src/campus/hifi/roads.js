// Road layer for the extended hifi map (team world): real street geometry from the zone's OSM paths, draped on the 3DEP
// terrain and streamed in 128 m tiles around the camera (built lazily within NEAR m, dropped beyond DROP m; the ground
// mask/landuse shader still paints every road far away).
//   asphalt    crowned ribbons (width = OSM curb-to-curb, `width` from lanes/width tags), world-xz UVs so overlapping
//              ribbons at junctions are seamless; the crown flattens inside each junction radius
//   curbs      concrete gutter pan + 15 cm curb on urban roads (not expressways, bridges, service drives), stopping at
//              junction radii (the open corner is the curb return gap)
//   walks      sidewalks/footways/cycleways as flush concrete (scored every 1.5 m) or asphalt ribbons; plazas and
//              parking lots as draped polygons; parking stall lines laid out along each lot's long axis
//   markings   double yellow centre lines, white dashed lane lines (lanes / lanes:forward / lanes:backward), white
//              edge lines on rural arterials, stop bars at signalised and stop-controlled approaches, crosswalks
//              (OSM footway=crossing ways + crossing nodes; zebra / ladder / lines styles from crossing:markings)
//   bridges    decks interpolated between the bridge ends, slab, parapets and piers (US-231 / IN-26 overpasses)
// Everything inside a hotspot (covers(x, z)) is left to the module.
import { BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, ShapeUtils, TextureLoader, Vector2, Vector3 } from 'three';

const TILE = 128;
const NEAR = 520, DROP = 700;
const LIFT = 0.06; // road surface above the terrain mesh
const ROADS = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'service', 'living_street', 'motorway_link', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link']);
const URBAN = new Set(['primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'primary_link', 'secondary_link', 'tertiary_link']);
const ARTERIAL = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'motorway_link', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link']);
const WALK = { footway: 'concrete', pedestrian: 'concrete', cycleway: 'asphalt', path: null, steps: 'concrete' };
const PAVED = new Set(['asphalt', 'concrete', 'paved', 'paving_stones', 'concrete:plates', 'brick', 'bricks', 'sett']);
const WHITE = new Color(0.88, 0.88, 0.84), YELLOW = new Color(0.9, 0.66, 0.12);

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
function vnoise(x, z) { // value noise in [0, 1]
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}
const mph = (s) => { if (!s) return 0; const m = /([\d.]+)/.exec(String(s)); return m ? +m[1] * (/mph/.test(s) ? 1 : 0.62) : 0; };
const key = (x, z) => Math.round(x * 5) + ',' + Math.round(z * 5);

// ---------- geometry buffers ----------
class Buf {
  constructor(color = false, joint = false) { this.p = []; this.n = []; this.u = []; this.c = color ? [] : null; this.j = joint ? [] : null; }
  v(x, y, z, nx, ny, nz, u, w, col, jt) {
    this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, w);
    if (this.c) this.c.push(col ? col.r : 1, col ? col.g : 1, col ? col.b : 1);
    if (this.j) this.j.push(jt ?? -1);
  }
  geo() {
    if (!this.p.length) return null;
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new Float32BufferAttribute(this.u, 2));
    if (this.c) g.setAttribute('color', new Float32BufferAttribute(this.c, 3));
    if (this.j) g.setAttribute('aJoint', new Float32BufferAttribute(this.j, 1));
    g.computeBoundingSphere();
    return g;
  }
}

// ---------- materials ----------
function loadTex(url, srgb, repeat = 1) {
  const t = new TextureLoader().load(url);
  t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; t.repeat.set(repeat, repeat);
  if (srgb) t.colorSpace = SRGBColorSpace;
  return t;
}
function makeMaterials(base) {
  const asphalt = new MeshStandardMaterial({
    map: loadTex(base + 'asphalt-c.jpg', true), normalMap: loadTex(base + 'asphalt-n.jpg'), roughnessMap: loadTex(base + 'asphalt-r.jpg'),
    color: 0xb8b8b8, roughness: 1, metalness: 0, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
  });
  asphalt.normalScale.set(0.6, 0.6);
  const concrete = new MeshStandardMaterial({
    map: loadTex(base + 'concrete-c.jpg', true), normalMap: loadTex(base + 'concrete-n.jpg'), roughnessMap: loadTex(base + 'concrete-r.jpg'),
    color: 0xd8d4cc, roughness: 1, metalness: 0, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
  });
  concrete.normalScale.set(0.5, 0.5);
  // scored control joints on walks (aJoint = metres along the walk, < 0 elsewhere)
  concrete.onBeforeCompile = (s) => {
    s.vertexShader = 'attribute float aJoint;\nvarying float vJoint;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvJoint = aJoint;');
    s.fragmentShader = 'varying float vJoint;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      if (vJoint >= 0.0) { float f = (0.5 - abs(fract(vJoint / 1.5) - 0.5)) * 1.5; float w = fwidth(vJoint); diffuseColor.rgb *= mix(0.62, 1.0, smoothstep(0.012, 0.012 + w * 1.5, f)); }`);
  };
  concrete.customProgramCacheKey = () => 'hifi_roads_concrete';
  const paint = new MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
  // worn paint: break up lines with world noise
  paint.onBeforeCompile = (s) => {
    s.vertexShader = 'varying vec3 vWp;\n' + s.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = 'varying vec3 vWp;\nfloat h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 q = vWp.xz * 7.0; float n = h21(floor(q)) * 0.5 + h21(floor(q * 0.31)) * 0.5; diffuseColor.rgb *= mix(0.72, 1.0, smoothstep(0.15, 0.7, n)); }`);
  };
  paint.customProgramCacheKey = () => 'hifi_roads_paint';
  const deck = new MeshStandardMaterial({ map: concrete.map, color: 0xc4c0b8, roughness: 0.9, metalness: 0 });
  return { asphalt, concrete, paint, deck };
}

// ---------- preprocessing ----------
function densify(pts, step) {
  const out = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / step));
    for (let k = 0; k < n; k++) out.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n, k === 0 ? i : -1]);
  }
  const l = pts[pts.length - 1]; out.push([l[0], l[1], pts.length - 1]);
  return out;
}

function prepRoads(zone, covers) {
  const roads = [];
  for (const p of zone.paths || []) {
    if (p.kind !== 'road' || !ROADS.has(p.hw) || p.tunnel || !p.points || p.points.length < 2) continue;
    if (p.area || p.covered) continue;
    const W = Math.max(2.5, (p.width || 6) / 2);
    const curb = URBAN.has(p.hw) && !p.bridge && !p.expressway && mph(p.maxspeed) <= 40 && W >= 2.8;
    const lanes = +p.lanes || (W >= 5.5 ? (p.oneway ? 2 : 4) : (p.oneway ? 1 : 2));
    let F = +p.lanesF || 0, B = +p.lanesB || 0;
    if (p.oneway === '-1') { /* reversed oneway: flip points so forward is travel direction */ }
    if (!F && !B) { if (p.oneway && p.oneway !== 'no') { F = lanes; B = 0; } else { B = Math.floor(lanes / 2); F = lanes - B; } }
    const pts = p.oneway === '-1' ? p.points.slice().reverse() : p.points;
    roads.push({ p, pts, W, curb, F, B, hw: p.hw, bridge: !!p.bridge, oneway: !!p.oneway && p.oneway !== 'no' });
  }
  // junction nodes: shared vertices that are not a plain continuation of two ways end to end
  const nodes = new Map();
  roads.forEach((r, ri) => r.pts.forEach(([x, z], vi) => {
    const k = key(x, z); let n = nodes.get(k);
    if (!n) nodes.set(k, (n = { x, z, refs: [] }));
    n.refs.push({ ri, vi, end: vi === 0 || vi === r.pts.length - 1 });
  }));
  const junctions = [];
  for (const n of nodes.values()) {
    const ways = new Set(n.refs.map((q) => q.ri));
    if (ways.size < 2) continue;
    if (ways.size === 2 && n.refs.length === 2 && n.refs.every((q) => q.end)) continue; // way split, same road continues
    n.R = Math.max(...n.refs.map((q) => roads[q.ri].W)) + 1.5;
    junctions.push(n);
    for (const q of n.refs) (roads[q.ri].jv = roads[q.ri].jv || []).push({ vi: q.vi, n });
  }
  // dense samples per road: position, normal, s, junction distance, crown factor, deck height
  const N = new Vector3();
  for (const r of roads) {
    const D = densify(r.pts, 2), s = [0];
    for (let i = 1; i < D.length; i++) s.push(s[i - 1] + Math.hypot(D[i][0] - D[i - 1][0], D[i][1] - D[i - 1][1]));
    const sv = new Map(); D.forEach((d, i) => { if (d[2] >= 0) sv.set(d[2], s[i]); });
    const js = (r.jv || []).map((j) => ({ s: sv.get(j.vi), R: j.n.R, n: j.n }));
    r.js = js; r.len = s[s.length - 1];
    r.d = D.map((d, i) => {
      const a = D[Math.max(0, i - 1)], b = D[Math.min(D.length - 1, i + 1)];
      let tx = b[0] - a[0], tz = b[1] - a[1]; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
      let jd = 1e9, jR = 0;
      for (const j of js) { const dd = Math.abs(s[i] - j.s) - j.R; if (dd < jd) { jd = dd; jR = j.R; } }
      return { x: d[0], z: d[1], s: s[i], tx, tz, nx: -tz, nz: tx, jd, jR, k: smooth(0, 6, jd), cov: covers(d[0], d[1]) };
    });
    if (r.bridge) {
      const h0 = 0, y0 = zoneTerrain.heightAt(r.d[0].x, r.d[0].z), y1 = zoneTerrain.heightAt(r.d[r.d.length - 1].x, r.d[r.d.length - 1].z);
      for (const q of r.d) { const t = q.s / (r.len || 1); q.deck = y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * Math.min(0.6, r.len * 0.004) + h0; }
    }
    void N;
  }
  return { roads, junctions };
}
let zoneTerrain = null;

// nearest-segment grid over roads (crosswalk clipping, furniture orientation)
function roadGrid(roads) {
  const G = 16, g = new Map();
  roads.forEach((r) => { for (let i = 0; i + 1 < r.d.length; i++) { const a = r.d[i], k = Math.floor(a.x / G) * 8192 + Math.floor(a.z / G); (g.get(k) || g.set(k, []).get(k)).push([r, i]); } });
  return (x, z, R = 1) => {
    let best = null; const cx = Math.floor(x / G), cz = Math.floor(z / G);
    for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) for (const [r, k] of g.get((cx + i) * 8192 + cz + j) || []) {
      const a = r.d[k], b = r.d[k + 1], dx = b.x - a.x, dz = b.z - a.z, L = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / L));
      const px = a.x + dx * t, pz = a.z + dz * t, d = Math.hypot(x - px, z - pz);
      if (!best || d < best.d) best = { d, r, i: k, t, px, pz, off: (x - px) * a.nx + (z - pz) * a.nz };
    }
    return best;
  };
}

// ---------- main ----------
export function buildRoads(G, zone, { terrain, covers = () => false, base } = {}) {
  zoneTerrain = terrain;
  const T0 = performance.now();
  const out = new Group(); out.name = 'hifi_roads';
  const { roads, junctions } = prepRoads(zone, covers);
  const near = roadGrid(roads);
  const M = makeMaterials(base);
  const hy = (x, z) => terrain.heightAt(x, z);
  const NV = new Vector3();
  const tn = (x, z) => terrain.normalAt(x, z, NV);

  // road surface height at sample q, lateral offset o
  const crownH = (r) => Math.min(0.12, r.W * 0.018);
  const surf = (r, q, x, z, o) => {
    const Wa = r.curb ? r.W - 0.45 : r.W, f = Math.min(1, Math.abs(o) / Wa);
    return (r.bridge ? q.deck : hy(x, z)) + LIFT + crownH(r) * q.k * (1 - f * f);
  };

  // tile index: road segment -> tile of its midpoint
  const tiles = new Map(), tk = (x, z) => Math.floor(x / TILE) * 4096 + Math.floor(z / TILE);
  const T = (x, z) => { const k = tk(x, z); let t = tiles.get(k); if (!t) tiles.set(k, (t = { k, cx: (Math.floor(x / TILE) + 0.5) * TILE, cz: (Math.floor(z / TILE) + 0.5) * TILE, segs: [], walks: [], areas: [], xw: [], bars: [], built: null })); return t; };
  roads.forEach((r) => { for (let i = 0; i + 1 < r.d.length; i++) { const a = r.d[i], b = r.d[i + 1]; if (a.cov && b.cov) continue; T((a.x + b.x) / 2, (a.z + b.z) / 2).segs.push([r, i]); } });

  // walks
  const walks = [];
  for (const p of zone.paths || []) {
    if (!(p.hw in WALK) || !p.points || p.points.length < 2 || p.footway === 'crossing') continue;
    let mat = WALK[p.hw];
    if (p.surface) mat = PAVED.has(p.surface) ? (p.surface === 'asphalt' ? 'asphalt' : 'concrete') : null;
    if (!mat) continue;
    const D = densify(p.points, 2.5), W = Math.max(0.7, (p.width || 2) / 2);
    let s = 0; const d = D.map((q, i) => {
      if (i) s += Math.hypot(q[0] - D[i - 1][0], q[1] - D[i - 1][1]);
      const a = D[Math.max(0, i - 1)], b = D[Math.min(D.length - 1, i + 1)]; let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
      return { x: q[0], z: q[1], s, nx: -tz, nz: tx, cov: covers(q[0], q[1]) };
    });
    const w = { d, W, mat, y: p.hw === 'cycleway' ? 0.045 : 0.05 };
    walks.push(w);
    for (let i = 0; i + 1 < d.length; i++) if (!(d[i].cov && d[i + 1].cov)) T((d[i].x + d[i + 1].x) / 2, (d[i].z + d[i + 1].z) / 2).walks.push([w, i]);
  }
  // areas: plazas, parking (whole polygon goes to the tile of its centroid)
  for (const a of zone.areas || []) {
    if ((a.kind !== 'parking' && a.kind !== 'plaza') || !a.poly || a.poly.length < 3) continue;
    const cx = a.poly.reduce((s, p) => s + p[0], 0) / a.poly.length, cz = a.poly.reduce((s, p) => s + p[1], 0) / a.poly.length;
    if (covers(cx, cz)) continue;
    T(cx, cz).areas.push(a);
  }
  // crosswalks: OSM footway=crossing ways (style from the crossing node on them), then lone crossing nodes
  const xnodes = (zone.street || []).filter((s) => s.k === 'crossing');
  const xnGrid = new Map(); for (const s of xnodes) { const k = Math.floor(s.x / 8) * 8192 + Math.floor(s.z / 8); (xnGrid.get(k) || xnGrid.set(k, []).get(k)).push(s); }
  const xnNear = (x, z, R) => { let b = null, bd = R; const cx = Math.floor(x / 8), cz = Math.floor(z / 8); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const s of xnGrid.get((cx + i) * 8192 + cz + j) || []) { const d = Math.hypot(s.x - x, s.z - z); if (d < bd) { bd = d; b = s; } } return b; };
  const styleOf = (s) => { const m = s && (s.markings || s.crossing); if (!s) return 'zebra'; if (m === 'no' || m === 'unmarked' || s.crossing === 'unmarked') return null; if (m === 'lines' || m === 'dashes') return 'lines'; if (m === 'ladder' || m === 'ladder:skewed') return 'ladder'; return 'zebra'; };
  const usedX = new Set();
  for (const p of zone.paths || []) {
    if (p.footway !== 'crossing' || !p.points || p.points.length < 2) continue;
    // the crossing node on this way (usually where it meets the road)
    let xn = null; for (const [x, z] of p.points) { const s = xnNear(x, z, 1.5); if (s) { xn = s; break; } }
    if (xn) usedX.add(xn);
    const st = styleOf(xn); if (!st) continue;
    for (let i = 0; i + 1 < p.points.length; i++) {
      const [ax, az] = p.points[i], [bx, bz] = p.points[i + 1];
      if (covers((ax + bx) / 2, (az + bz) / 2)) continue;
      T((ax + bx) / 2, (az + bz) / 2).xw.push({ ax, az, bx, bz, st, w: Math.max(3, Math.min(4, (p.width || 3))) });
    }
  }
  for (const s of xnodes) {
    if (usedX.has(s) || covers(s.x, s.z)) continue;
    const st = styleOf(s); if (!st) continue;
    const r = near(s.x, s.z); if (!r || r.d > 4 || r.r.hw === 'service') continue;
    const q = r.r.d[r.i], W = r.r.W;
    // across the road: from -W to +W along the road normal through the node
    T(s.x, s.z).xw.push({ ax: r.px - q.nx * W, az: r.pz - q.nz * W, bx: r.px + q.nx * W, bz: r.pz + q.nz * W, st, w: 3 });
  }
  // stop bars: signalised junctions (signal node within R + 10 m) get every approach; stop signs their own approach
  const sig = (zone.street || []).filter((s) => s.k === 'signal'), stops = (zone.street || []).filter((s) => s.k === 'stop');
  const jGrid = new Map(); for (const n of junctions) { const k = Math.floor(n.x / 32) * 8192 + Math.floor(n.z / 32); (jGrid.get(k) || jGrid.set(k, []).get(k)).push(n); }
  const jNear = (x, z, R) => { let b = null, bd = R; const cx = Math.floor(x / 32), cz = Math.floor(z / 32); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const n of jGrid.get((cx + i) * 8192 + cz + j) || []) { const d = Math.hypot(n.x - x, n.z - z); if (d < bd) { bd = d; b = n; } } return b; };
  for (const s of sig) { const n = jNear(s.x, s.z, 30); if (n) n.signal = true; }
  const approaches = (n) => { // [{r, j, dir}] dir +1: road arrives along +s (forward lanes inbound), -1: leaves
    const out = [];
    for (const r of new Set(n.refs.map((q) => roads[q.ri]))) for (const j of r.js) if (j.n === n) {
      if (j.s > r.W + 4) out.push({ r, j, dir: 1 });
      if (j.s < r.len - r.W - 4) out.push({ r, j, dir: -1 });
    }
    return out;
  };
  const addBar = (r, j, dir) => {
    if (r.hw === 'service' || (r.oneway && dir < 0)) return;
    const s = j.s - dir * (j.R + 2.5);
    const q = r.d.reduce((b, c) => (Math.abs(c.s - s) < Math.abs(b.s - s) ? c : b), r.d[0]);
    const Wa = r.curb ? r.W - 0.45 : r.W, laneW = (2 * Wa) / (r.F + r.B || 1), c = r.oneway ? -Wa : -Wa + r.B * laneW;
    const [o0, o1] = r.oneway ? [-Wa + 0.2, Wa - 0.2] : dir > 0 ? [c + 0.15, Wa - 0.2] : [-Wa + 0.2, c - 0.15];
    T(q.x, q.z).bars.push({ r, q, o0, o1 });
  };
  for (const n of junctions) if (n.signal) for (const a of approaches(n)) addBar(a.r, a.j, a.dir);
  for (const s of stops) {
    const n = jNear(s.x, s.z, 35); if (!n || n.signal) continue;
    let best = null; for (const a of approaches(n)) { const q = a.r.d.reduce((b, c) => (Math.abs(c.s - (a.j.s - a.dir * 12)) < Math.abs(b.s - (a.j.s - a.dir * 12)) ? c : b), a.r.d[0]); const d = Math.hypot(q.x - s.x, q.z - s.z); if (!best || d < best.d) best = { a, d }; }
    if (best && best.d < 25) addBar(best.a.r, best.a.j, best.a.dir);
  }

  // ---------- tile builder ----------
  const WOFF = 0.012;
  function buildTile(t) {
    const A = new Buf(true), C = new Buf(true, true), P = new Buf(true), D = new Buf();
    const tint = (x, z, base = 1) => { const n = vnoise(x / 9, z / 9) * 0.6 + vnoise(x / 2.3, z / 2.3) * 0.4; const v = base * (0.84 + 0.2 * n); return { r: v, g: v, b: v * 0.99 }; };
    const sec = []; // reused cross-section
    // asphalt + curbs
    for (const [r, i] of t.segs) {
      const a = r.d[i], b = r.d[i + 1], Wa = r.curb ? r.W - 0.45 : r.W;
      sec.length = 0; for (const f of [-1, -0.6, -0.3, 0, 0.3, 0.6, 1]) sec.push(f * Wa);
      const row = (q) => sec.map((o) => { const x = q.x + q.nx * o, z = q.z + q.nz * o, n = tn(x, z); return [x, surf(r, q, x, z, o), z, n.x, n.y, n.z]; });
      const ra = row(a), rb = row(b);
      for (let k = 0; k + 1 < sec.length; k++) {
        for (const v of [ra[k], rb[k], rb[k + 1], ra[k], rb[k + 1], ra[k + 1]]) A.v(v[0], v[1], v[2], v[3], v[4], v[5], v[0] / 3.2, v[2] / 3.2, tint(v[0], v[2]));
      }
      if (r.bridge) { bridgeSeg(D, C, r, a, b); continue; }
      if (!r.curb || a.jd < 0.5 || b.jd < 0.5) continue;
      for (const sd of [-1, 1]) {
        // gutter pan (Wa..W), curb face, curb top (W..W+0.16), back face down into the ground
        const prof = [[Wa, 0, 0], [r.W, -0.025, 0], [r.W, 0.13, 1], [r.W + 0.16, 0.15, 0], [r.W + 0.18, -0.12, 2]];
        const pt = (q, o, dy) => { const x = q.x + q.nx * o * sd, z = q.z + q.nz * o * sd; return [x, hy(x, z) + LIFT + dy, z]; };
        for (let k = 0; k + 1 < prof.length; k++) {
          const [o0, y0] = prof[k], [o1, y1, kind] = prof[k + 1];
          const p0 = pt(a, o0, y0), p1 = pt(b, o0, y0), p2 = pt(b, o1, y1), p3 = pt(a, o1, y1);
          let nx, ny, nz;
          if (kind === 1 || kind === 2) { const s2 = kind === 1 ? -sd : sd; nx = a.nx * s2; ny = 0; nz = a.nz * s2; } else { nx = 0; ny = 1; nz = 0; }
          const quad = sd > 0 ? [p0, p1, p2, p0, p2, p3] : [p0, p2, p1, p0, p3, p2];
          const shade = kind === 0 && k === 0 ? 0.92 : 1;
          for (const v of quad) C.v(v[0], v[1], v[2], nx, ny, nz, v[0] / 2, v[2] / 2, { r: shade, g: shade, b: shade });
        }
      }
    }
    // walks
    for (const [w, i] of t.walks) {
      const a = w.d[i], b = w.d[i + 1], B = w.mat === 'asphalt' ? A : C;
      const pt = (q, o) => { const x = q.x + q.nx * o, z = q.z + q.nz * o, n = tn(x, z); return [x, hy(x, z) + w.y, z, n.x, n.y, n.z, q.s, o]; };
      const v4 = [pt(a, -w.W), pt(b, -w.W), pt(b, w.W), pt(a, w.W)];
      for (const v of [v4[0], v4[2], v4[1], v4[0], v4[3], v4[2]]) {
        if (B === A) A.v(v[0], v[1], v[2], v[3], v[4], v[5], v[0] / 3.2, v[2] / 3.2, tint(v[0], v[2], 0.95));
        else C.v(v[0], v[1], v[2], v[3], v[4], v[5], v[6] / 2, (v[7] + w.W) / 2, tint(v[0], v[2], 1.04), v[6]);
      }
    }
    // areas
    for (const ar of t.areas) areaFill(ar, ar.kind === 'parking' ? A : C, P, ar.kind === 'parking' ? 0.04 : 0.042, ar.kind === 'parking');
    // markings
    for (const [r, i] of t.segs) lines(P, r, i);
    for (const x of t.xw) crosswalk(P, x);
    for (const bar of t.bars) {
      const { r, q, o0, o1 } = bar, w = 0.3;
      const p = (o, l) => { const x = q.x + q.nx * o + q.tx * l, z = q.z + q.nz * o + q.tz * l; return [x, surf(r, q, x, z, o) + WOFF, z]; };
      quadP(P, p(o0, -w), p(o1, -w), p(o1, w), p(o0, w), WHITE);
    }
    const g = new Group(); g.name = 'roads_tile';
    for (const [buf, mat, name] of [[A, M.asphalt, 'asphalt'], [C, M.concrete, 'concrete'], [P, M.paint, 'markings'], [D, M.deck, 'deck']]) {
      const geo = buf.geo(); if (!geo) continue;
      const m = new Mesh(geo, mat); m.name = 'roads_' + name; m.receiveShadow = true; m.castShadow = name === 'deck'; m.matrixAutoUpdate = false;
      g.add(m); g.tris = (g.tris || 0) + buf.p.length / 9;
    }
    stats.tris += g.tris || 0;
    return g;
  }

  // ---------- markings ----------
  function quadP(B, a, b, c, d, col) {
    // winding: up-facing
    const ux = b[0] - a[0], uz = b[2] - a[2], vx = d[0] - a[0], vz = d[2] - a[2], up = uz * vx - ux * vz > 0;
    for (const v of up ? [a, b, c, a, c, d] : [a, c, b, a, d, c]) B.v(v[0], v[1], v[2], 0, 1, 0, 0, 0, col);
  }
  function stripe(B, r, a, b, o, w, col, dash) { // along segment a->b at offset o (dash: [on, period] in metres of s)
    const pieces = [];
    if (!dash) pieces.push([0, 1]);
    else {
      const L = b.s - a.s || 1;
      for (let s = Math.floor(a.s / dash[1]) * dash[1]; s < b.s; s += dash[1]) {
        const s0 = Math.max(a.s, s), s1 = Math.min(b.s, s + dash[0]);
        if (s1 > s0) pieces.push([(s0 - a.s) / L, (s1 - a.s) / L]);
      }
    }
    for (const [t0, t1] of pieces) {
      const P0 = { x: a.x + (b.x - a.x) * t0, z: a.z + (b.z - a.z) * t0 }, P1 = { x: a.x + (b.x - a.x) * t1, z: a.z + (b.z - a.z) * t1 };
      const q0 = t0 < 0.5 ? a : b, q1 = t1 < 0.5 ? a : b;
      const p = (Pp, q, oo) => { const x = Pp.x + a.nx * oo, z = Pp.z + a.nz * oo; return [x, surf(r, q, x, z, oo) + WOFF, z]; };
      quadP(B, p(P0, q0, o - w / 2), p(P1, q1, o - w / 2), p(P1, q1, o + w / 2), p(P0, q0, o + w / 2), col);
    }
  }
  function lines(B, r, i) {
    const a = r.d[i], b = r.d[i + 1];
    if (a.jd < 1 || b.jd < 1 || a.cov || b.cov || r.hw === 'service') return;
    const Wa = r.curb ? r.W - 0.45 : r.W, n = r.F + r.B || 1, laneW = (2 * Wa) / n;
    const art = ARTERIAL.has(r.hw);
    if (r.oneway) {
      for (let j = 1; j < r.F; j++) stripe(B, r, a, b, -Wa + j * laneW, 0.12, WHITE, [3, 12]);
      if (art && r.F >= 2 && !r.curb) { stripe(B, r, a, b, -Wa + 0.35, 0.12, YELLOW); stripe(B, r, a, b, Wa - 0.35, 0.12, WHITE); }
    } else {
      const c = -Wa + r.B * laneW;
      if (art || n >= 4) { stripe(B, r, a, b, c - 0.1, 0.1, YELLOW); stripe(B, r, a, b, c + 0.1, 0.1, YELLOW); }
      for (let j = 1; j < r.F; j++) stripe(B, r, a, b, c + j * laneW, 0.12, WHITE, [3, 12]);
      for (let j = 1; j < r.B; j++) stripe(B, r, a, b, c - j * laneW, 0.12, WHITE, [3, 12]);
      if (art && !r.curb) for (const sd of [-1, 1]) stripe(B, r, a, b, sd * (Wa - 0.35), 0.12, WHITE);
    }
  }
  function crosswalk(B, x) {
    const L = Math.hypot(x.bx - x.ax, x.bz - x.az); if (L < 0.5) return;
    const ux = (x.bx - x.ax) / L, uz = (x.bz - x.az) / L, nx = -uz, nz = ux, hw = x.w / 2;
    // only where the crosswalk is on a road surface
    const on = (px, pz) => { const r = near(px, pz); return r && Math.abs(r.d) < r.r.W - 0.25 ? r : null; };
    const y = (px, pz, r) => (r ? surf(r.r, r.r.d[r.i], px, pz, r.off) : hy(px, pz) + LIFT) + WOFF;
    const box = (cx, cz, l, w, ax, az) => { // l along (ax, az), w across
      const r = on(cx, cz); if (!r) return;
      const bx = -az, bz = ax, P = (s, t) => { const px = cx + ax * s + bx * t, pz = cz + az * s + bz * t; return [px, y(px, pz, r), pz]; };
      quadP(B, P(-l / 2, -w / 2), P(l / 2, -w / 2), P(l / 2, w / 2), P(-l / 2, w / 2), WHITE);
    };
    if (x.st === 'zebra' || x.st === 'ladder') for (let s = 0.4; s < L; s += 1.2) box(x.ax + ux * s, x.az + uz * s, 0.6, x.w, ux, uz);
    if (x.st === 'lines' || x.st === 'ladder') for (const sd of [-1, 1]) for (let s = 0; s < L; s += 1) box(x.ax + ux * (s + 0.5) + nx * hw * sd, x.az + uz * (s + 0.5) + nz * hw * sd, 1.02, 0.2, ux, uz);
  }

  // ---------- areas (plazas, parking with stalls) ----------
  function areaFill(ar, B, P, dy, isA) {
    const holes = (ar.holes || []).filter((h) => h.length > 2), all = [ar.poly, ...holes].flat();
    let tri; try { tri = ShapeUtils.triangulateShape(ar.poly.map(([x, z]) => new Vector2(x, z)), holes.map((h) => h.map(([x, z]) => new Vector2(x, z)))); } catch { return; }
    const put = (p) => { const n = tn(p[0], p[1]); const y = hy(p[0], p[1]) + dy; if (isA) B.v(p[0], y, p[1], n.x, n.y, n.z, p[0] / 3.2, p[1] / 3.2, { r: 0.95, g: 0.95, b: 0.95 }); else B.v(p[0], y, p[1], n.x, n.y, n.z, p[0] / 2, p[1] / 2, { r: 1.02, g: 1.02, b: 1.02 }, -1); };
    const sub = (a, b, c, d = 0) => {
      const e = Math.max(Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(c[0] - b[0], c[1] - b[1]), Math.hypot(a[0] - c[0], a[1] - c[1]));
      if (e < 4 || d > 7) { // up-facing winding
        const cr = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
        if (cr < 0) { put(a); put(b); put(c); } else { put(a); put(c); put(b); }
        return;
      }
      const m = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], ab = m(a, b), bc = m(b, c), ca = m(c, a);
      sub(a, ab, ca, d + 1); sub(ab, b, bc, d + 1); sub(ca, bc, c, d + 1); sub(ab, bc, ca, d + 1);
    };
    for (const tr of tri) sub(all[tr[0]], all[tr[1]], all[tr[2]]);
    if (ar.kind === 'parking') stalls(P, ar, holes, dy);
  }
  const inPoly = (poly, x, z) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
  function stalls(P, ar, holes, dy) {
    const poly = ar.poly; let A2 = 0; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) A2 += (poly[j][0] - poly[i][0]) * (poly[j][1] + poly[i][1]);
    if (Math.abs(A2) / 2 < 500) return;
    // long axis: polygon edge direction minimising the bounding box
    let best = null;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 4) continue;
      const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
      let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (const p of poly) { const u = p[0] * ux + p[1] * uz, v = -p[0] * uz + p[1] * ux; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
      const area = (u1 - u0) * (v1 - v0); if (!best || area < best.area) best = { area, ux, uz, u0, u1, v0, v1 };
    }
    if (!best) return;
    const { ux, uz, u0, u1, v0, v1 } = best;
    const W = (u, v) => [u * ux - v * uz, u * uz + v * ux];
    const inside = (u, v, m = 0.6) => { for (const [du, dv] of [[0, 0], [m, 0], [-m, 0], [0, m], [0, -m]]) { const [x, z] = W(u + du, v + dv); if (!inPoly(poly, x, z) || holes.some((h) => inPoly(h, x, z))) return false; } return true; };
    const y = (x, z) => hy(x, z) + dy + 0.01;
    const seg = (ua, va, ub, vb, w) => { const [ax, az] = W(ua, va), [bx, bz] = W(ub, vb), L = Math.hypot(bx - ax, bz - az) || 1, nx = (-(bz - az) / L) * w / 2, nz = ((bx - ax) / L) * w / 2; const n = Math.max(1, Math.ceil(L / 3)); for (let k = 0; k < n; k++) { const t0 = k / n, t1 = (k + 1) / n, px = ax + (bx - ax) * t0, pz = az + (bz - az) * t0, qx = ax + (bx - ax) * t1, qz = az + (bz - az) * t1; quadP(P, [px + nx, y(px + nx, pz + nz), pz + nz], [qx + nx, y(qx + nx, qz + nz), qz + nz], [qx - nx, y(qx - nx, qz - nz), qz - nz], [px - nx, y(px - nx, pz - nz), pz - nz], WHITE); } };
    // rows across v: [stall 5.4][stall 5.4][aisle 7.2] ...
    const SW = 2.75, SL = 5.4, AIS = 7.2;
    for (let v = v0 + 1.0; v + SL <= v1 - 0.5; v += 2 * SL + AIS) {
      for (const [va, vb] of [[v, v + SL], [v + SL, v + 2 * SL]]) {
        if (vb > v1 - 0.5) continue;
        let run = 0;
        for (let u = u0 + 1.2; u <= u1 - 1.2; u += SW) {
          if (inside(u, va + 0.3, 0.3) && inside(u, vb - 0.3, 0.3)) { seg(u, va, u, vb, 0.11); run++; }
        }
        void run;
      }
    }
  }

  // ---------- bridges ----------
  function bridgeSeg(D, C, r, a, b) {
    const W = r.W + 0.6, th = 1.1;
    const P = (q, o, y) => [q.x + q.nx * o, q.deck + y, q.z + q.nz * o];
    const face = (p0, p1, p2, p3, n) => { for (const v of [p0, p1, p2, p0, p2, p3]) D.v(v[0], v[1], v[2], n[0], n[1], n[2], (v[0] + v[2]) / 3, v[1] / 3); };
    // slab sides and underside
    face(P(a, -W, LIFT), P(b, -W, LIFT), P(b, -W, -th), P(a, -W, -th), [-a.nx, 0, -a.nz]);
    face(P(a, W, -th), P(b, W, -th), P(b, W, LIFT), P(a, W, LIFT), [a.nx, 0, a.nz]);
    face(P(a, -W, -th), P(b, -W, -th), P(b, W, -th), P(a, W, -th), [0, -1, 0]);
    // parapets (0.85 m)
    for (const sd of [-1, 1]) {
      const o0 = sd * (r.W + 0.1), o1 = sd * W, h = 0.85;
      face(P(a, o0, LIFT), P(b, o0, LIFT), P(b, o0, h), P(a, o0, h), [-sd * a.nx, 0, -sd * a.nz]);
      face(P(a, o0, h), P(b, o0, h), P(b, o1, h), P(a, o1, h), [0, 1, 0]);
      face(P(a, o1, h), P(b, o1, h), P(b, o1, LIFT), P(a, o1, LIFT), [sd * a.nx, 0, sd * a.nz]);
    }
    // piers every ~24 m where the deck is well above the ground
    if (Math.floor(a.s / 24) !== Math.floor(b.s / 24)) {
      const g = hy(a.x, a.z);
      if (a.deck - g > 3) for (const o of [-W * 0.55, W * 0.55]) {
        const cx = a.x + a.nx * o, cz = a.z + a.nz * o, s = 0.45, y0 = g - 0.3, y1 = a.deck - th;
        const c = [[cx - s, cz - s], [cx + s, cz - s], [cx + s, cz + s], [cx - s, cz + s]];
        for (let k = 0; k < 4; k++) { const p = c[k], q = c[(k + 1) % 4], nx = (q[1] - p[1]) / (2 * s), nz = -(q[0] - p[0]) / (2 * s); face([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], [nx, 0, nz]); }
      }
    }
    void C;
  }

  // ---------- streaming ----------
  const stats = { tiles: 0, built: 0, tris: 0, roads: roads.length, junctions: junctions.length, signals: junctions.filter((n) => n.signal).length };
  const tileList = [...tiles.values()];
  stats.tiles = tileList.length;
  let frame = 0;
  function update(camera, budget = 1) {
    if (!camera) return;
    if (budget < 1e6 && frame++ % 3) return;
    const cx = camera.position.x, cz = camera.position.z, agl = camera.position.y - hy(cx, cz);
    const near = agl > 300 ? 0 : NEAR; // aerial: the ground mask carries the roads
    const want = [];
    for (const t of tileList) {
      const d = Math.hypot(t.cx - cx, t.cz - cz);
      if (t.built && d > DROP) { out.remove(t.built); t.built.traverse((o) => o.geometry && o.geometry.dispose()); stats.tris -= t.built.tris || 0; t.built = null; stats.built--; }
      else if (!t.built && d < near) want.push([d, t]);
    }
    want.sort((p, q) => p[0] - q[0]);
    const t0 = performance.now();
    for (const [, t] of want) {
      t.built = buildTile(t); t.built.updateMatrixWorld(true); out.add(t.built); stats.built++;
      if (--budget <= 0 || (budget < 1e6 && performance.now() - t0 > 6)) break;
    }
  }
  out.update = update; out.stats = stats; out.near = near;
  stats.prepMs = Math.round(performance.now() - T0);
  return out;
}
