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
//              (OSM footway=crossing ways + crossing nodes; zebra / ladder / lines styles from crossing:markings),
//              turn arrows per lane from turn:lanes on oneway approaches (clear of crosswalks)
//   bridges    decks interpolated between the bridge ends, slab, parapets and piers (US-231 / IN-26 overpasses)
// Everything inside a hotspot (covers(x, z)) is left to the module.
import { BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Points, RepeatWrapping, SRGBColorSpace, ShapeUtils, TextureLoader, Vector2, Vector3 } from 'three';

import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { emit, haloSpot, mastBladeX, protoFor } from './roadfurn.js';
import { addLampLights, haloGeometry, haloMaterial, lampLit, lampMaterial, registerHalo } from './night.js';
import { buildSignFaces, signName } from './signs.js';

const TILE = 128;
const NEAR = 520, DROP = 700;
// frame-rate (same pixels, fewer draws): see viewBlock. ?roadpart=0 and ?bake=1 keep the tiles of a partial block apart
const QS = typeof location === 'undefined' ? null : new URLSearchParams(location.search);
const PART = !(QS && (QS.get('roadpart') === '0' || QS.get('bake') === '1'));
const PART_WAIT = 2000; // ms a partial block's built tiles must stay the same before they are merged (a moving camera)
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
function inPoly(x, z, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; }
  return c;
}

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
  // linear: a neutral to slightly warm mid-grey (the sky light reads blue on a neutral grey); ground.js scales its far road paint
  // by this / 1.3 (the ground's shadow fill lifts it), so there is no seam at NEAR. Roughness ~0.9 over the map: no sun sheen
  asphalt.color.setRGB(0.93, 0.905, 0.86);
  asphalt.roughness = 1.75; // x asphalt-r.jpg (mean 0.52)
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
  const paint = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
  // worn paint: break up lines with world noise
  paint.onBeforeCompile = (s) => {
    s.vertexShader = 'varying vec3 vWp;\n' + s.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = 'varying vec3 vWp;\nfloat h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 q = vWp.xz * 7.0; float n = h21(floor(q)) * 0.5 + h21(floor(q * 0.31)) * 0.5; diffuseColor.rgb *= mix(0.72, 1.0, smoothstep(0.15, 0.7, n)); }`);
  };
  paint.customProgramCacheKey = () => 'hifi_roads_paint';
  const deck = new MeshStandardMaterial({ map: concrete.map, color: 0xc4c0b8, roughness: 0.9, metalness: 0 });
  const furn = new MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.35 });
  const glow = new MeshBasicMaterial({ vertexColors: true });
  for (const m of [asphalt, concrete, paint, deck]) lampLit(m, { flat: true }); // street lamps light the paving and curbs at night
  lampLit(furn); // and the poles / furniture (full night ambient: only the paving dims between the pools)
  return { asphalt, concrete, paint, deck, furn, glow, lamp: lampMaterial(true), halo: haloMaterial() };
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
      return { x: d[0], z: d[1], s: s[i], tx, tz, nx: -tz, nz: tx, jd, jR, k: smooth(0, 6, jd), cov: covers(d[0], d[1], r) };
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
export function buildRoads(G, zone, { terrain, covers = () => false, roadCovers = covers, base } = {}) {
  zoneTerrain = terrain;
  const T0 = performance.now();
  const out = new Group(); out.name = 'hifi_roads';
  // carriageways use the tight solid test (hotspotCovers tight); service drives keep the padded box (module sites draw their own)
  const rc = (x, z, r) => (r && r.hw === 'service' ? covers : roadCovers)(x, z);
  const { roads, junctions } = prepRoads(zone, rc);
  // road samples the tight test hands back to the world (inside a hotspot solid's box, clear of its polygon)
  const uncov = []; if (roadCovers !== covers) for (const r of roads) { let n = 0; for (const q of r.d) if (!q.cov && covers(q.x, q.z)) n++; if (n) { const u = r.d.filter((q) => !q.cov && covers(q.x, q.z)); uncov.push([r.hw, r.p.name || '', n, Math.round(u.reduce((s, q) => s + q.x, 0) / n), Math.round(u.reduce((s, q) => s + q.z, 0) / n)]); } }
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
  const T = (x, z) => { const k = tk(x, z); let t = tiles.get(k); if (!t) tiles.set(k, (t = { k, cx: (Math.floor(x / TILE) + 0.5) * TILE, cz: (Math.floor(z / TILE) + 0.5) * TILE, segs: [], walks: [], areas: [], xw: [], bars: [], furn: [], jx: [], arrows: [], built: null })); return t; };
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
    const w = { d, W, mat, y: p.hw === 'cycleway' ? 0.045 : 0.05, steps: p.hw === 'steps' };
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
  const xc = (x, z) => { const nr = near(x, z); return (nr && nr.d < nr.r.W + 1 && nr.r.hw !== 'service' ? roadCovers : covers)(x, z); }; // crossings over streets: tight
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
      if (xc((ax + bx) / 2, (az + bz) / 2)) continue;
      T((ax + bx) / 2, (az + bz) / 2).xw.push({ ax, az, bx, bz, st, w: Math.max(3, Math.min(4, (p.width || 3))) });
    }
  }
  for (const s of xnodes) {
    if (usedX.has(s) || xc(s.x, s.z)) continue;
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
  const stopAt = [];
  for (const s of stops) {
    const n = jNear(s.x, s.z, 35); if (!n || n.signal) continue;
    let best = null; for (const a of approaches(n)) { const q = a.r.d.reduce((b, c) => (Math.abs(c.s - (a.j.s - a.dir * 12)) < Math.abs(b.s - (a.j.s - a.dir * 12)) ? c : b), a.r.d[0]); const d = Math.hypot(q.x - s.x, q.z - s.z); if (!best || d < best.d) best = { a, d }; }
    if (best && best.d < 25) { addBar(best.a.r, best.a.j, best.a.dir); stopAt.push(best.a); }
  }

  for (const n of junctions) if (!(n.refs.every((q) => roads[q.ri].hw === 'service') ? covers : roadCovers)(n.x, n.z)) T(n.x, n.z).jx.push(n);

  // turn arrows: OSM turn:lanes on oneway approaches, one glyph per lane (left to right), heads ~5 m short of the
  // junction radius (behind any stop bar) and a second set 30 m upstream on long approaches
  const TURN = { left: 'L', slight_left: 'L', sharp_left: 'L', through: 'T', right: 'R', slight_right: 'R', sharp_right: 'R' };
  let nArrows = 0;
  const xwG = new Map(), XG = 16; // crosswalks by 16 m cell (arrows keep clear of them)
  for (const t of tiles.values()) for (const x of t.xw) {
    for (let i = Math.floor(Math.min(x.ax, x.bx) / XG); i <= Math.floor(Math.max(x.ax, x.bx) / XG); i++) for (let k = Math.floor(Math.min(x.az, x.bz) / XG); k <= Math.floor(Math.max(x.az, x.bz) / XG); k++) { const c = i * 8192 + k; (xwG.get(c) || xwG.set(c, []).get(c)).push(x); }
  }
  const onXw = (px, pz) => (xwG.get(Math.floor(px / XG) * 8192 + Math.floor(pz / XG)) || []).some((x) => {
    const dx = x.bx - x.ax, dz = x.bz - x.az, L = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((px - x.ax) * dx + (pz - x.az) * dz) / L));
    return Math.hypot(px - x.ax - dx * t, pz - x.az - dz * t) < x.w / 2 + 0.8;
  });
  const nearS = (r, s) => r.d.reduce((b, c) => (Math.abs(c.s - s) < Math.abs(b.s - s) ? c : b), r.d[0]);
  for (const r of roads) {
    if (!r.p.turn || !r.oneway || r.bridge || r.hw === 'service') continue;
    const j = r.js.find((jj) => jj.s > r.len - 0.5); if (!j) continue;
    const lanes = String(r.p.turn).split('|'), Wa = r.curb ? r.W - 0.45 : r.W, laneW = (2 * Wa) / lanes.length;
    if (laneW < 2.4) continue;
    const j0 = r.js.filter((jj) => jj.s < j.s - 1).reduce((m, jj) => Math.max(m, jj.s + jj.R), 0);
    let prev = 1e9;
    for (let tip of [j.s - j.R - 5, j.s - j.R - 35]) {
      tip = Math.min(tip, prev - 26);
      // slide upstream off any crosswalk (checked every metre along the glyph)
      for (let g = 0; g < 30; g++) { let hit = false; for (let u = -0.5; u <= 8; u += 1) { const q = nearS(r, tip - u); if (onXw(q.x, q.z)) { hit = true; break; } } if (!hit) break; tip -= 1; }
      if (tip - 8 < j0 + 4) break;
      prev = tip;
      lanes.forEach((ln, k) => {
        const set = new Set(ln.split(';').map((t) => TURN[t]).filter(Boolean)); if (!set.size) return;
        const o = -Wa + (k + 0.5) * laneW, q = nearS(r, tip - 3.6);
        if (q.cov || q.jd < 1) return;
        T(q.x, q.z).arrows.push({ r, tip, o, hw: laneW / 2, L: set.has('L'), T: set.has('T'), R: set.has('R') }); nArrows++;
      });
    }
  }

  // ---------- furniture placement (baked into tiles; see roadfurn.js) ----------
  const CAMPUS = (x, z) => x > -1350 && x < 340 && z > -900 && z < 760; // main campus: acorn lamps
  // Chauncey Village / downtown West Lafayette (State St, Chauncey and Northwestern Aves): a pedestrian district, lamps dense
  // on both sides (acorns; cobras stay on the arterials, closer together)
  const CHAUNCEY = (x, z) => x > 330 && x < 830 && z > 250 && z < 720;
  const bGrid = new Map(), BG = 32;
  for (const c of zone.colliders || []) {
    if (!c.poly || c.poly.length < 3) continue;
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const [x, z] of c.poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    const e = { poly: c.poly, bb: [x0, z0, x1, z1] };
    for (let i = Math.floor(x0 / BG); i <= Math.floor(x1 / BG); i++) for (let j = Math.floor(z0 / BG); j <= Math.floor(z1 / BG); j++) { const k = i * 8192 + j; (bGrid.get(k) || bGrid.set(k, []).get(k)).push(e); }
  }
  const inBldg = (x, z, pad = 0.8) => (bGrid.get(Math.floor(x / BG) * 8192 + Math.floor(z / BG)) || []).some((e) => x > e.bb[0] - pad && x < e.bb[2] + pad && z > e.bb[1] - pad && z < e.bb[3] + pad && (inPoly(x, z, e.poly) || inPoly(x + pad, z, e.poly) || inPoly(x - pad, z, e.poly) || inPoly(x, z + pad, e.poly) || inPoly(x, z - pad, e.poly)));
  const onRoad = (x, z, pad = 0.6) => { const nr = near(x, z); return nr && nr.d < nr.r.W + pad; };
  const lampGrid = new Map(), LG = 10;
  const lampNear = (x, z, R) => { const cx = Math.floor(x / LG), cz = Math.floor(z / LG); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const p of lampGrid.get((cx + i) * 8192 + cz + j) || []) if (Math.hypot(p[0] - x, p[1] - z) < R) return true; return false; };
  const lampAdd = (x, z) => { const k = Math.floor(x / LG) * 8192 + Math.floor(z / LG); (lampGrid.get(k) || lampGrid.set(k, []).get(k)).push([x, z]); };
  for (const s of zone.street || []) if (s.k === 'lamp') lampAdd(s.x, s.z); // OSM lamps (street.js draws them)
  const furn = { acorn: 0, cobra: 0, mast: 0, stop: 0 };
  const addF = (f) => { if (covers(f.x, f.z)) return false; f.y = hy(f.x, f.z); T(f.x, f.z).furn.push(f); furn[f.kind]++; return true; };
  const tryLamp = (kind, x, z, dx, dz, minD) => {
    if (lampNear(x, z, minD) || onRoad(x, z) || inBldg(x, z) || covers(x, z)) return false;
    lampAdd(x, z); return addF({ kind, x, z, dx, dz });
  };
  // street lights along roads: acorns both sides (staggered) on campus streets, cobra-heads on arterials / town streets
  roads.forEach((r, ri) => {
    if (r.hw === 'service' || r.hw.startsWith('motorway') || r.bridge || r.len < 20) return;
    let next = 6 + hash(ri, 3) * 12, n = 0;
    for (const q of r.d) {
      if (q.s < next || q.jd < 2 || q.cov) continue;
      const camp = CAMPUS(q.x, q.z) && URBAN.has(r.hw), art = ARTERIAL.has(r.hw), chy = !camp && CHAUNCEY(q.x, q.z);
      const kind = camp ? 'acorn' : art || r.hw === 'residential' || r.hw === 'unclassified' ? 'cobra' : null;
      if (!kind) { next = q.s + 20; continue; }
      const gap = camp ? 26 : chy ? (art ? 30 : 34) : art ? 38 : 60; // town: pools (r 15) just overlap along arterials
      const side = camp || chy || r.W >= 7 ? (n % 2 ? 1 : -1) : ri % 2 ? 1 : -1;
      const off = r.W + (camp ? 1.1 : 1.4), x = q.x + side * q.nx * off, z = q.z + side * q.nz * off;
      if (tryLamp(kind, x, z, -side * q.nx, -side * q.nz, camp ? 9 : 14)) { n++; next = q.s + gap; } else next = q.s + 4;
    }
  });
  // Chauncey: pedestrian acorns along the sidewalks of every street, between the cobras (both sides, staggered)
  roads.forEach((r, ri) => {
    if (r.hw === 'service' || r.hw.startsWith('motorway') || r.bridge || r.len < 20 || !URBAN.has(r.hw)) return;
    let next = 10 + hash(ri, 5) * 8, n = 0;
    for (const q of r.d) {
      if (q.s < next || q.jd < 2 || q.cov) continue;
      if (!CHAUNCEY(q.x, q.z) || CAMPUS(q.x, q.z)) { next = q.s + 10; continue; }
      const side = n % 2 ? 1 : -1, off = r.W + 2.2, x = q.x + side * q.nx * off, z = q.z + side * q.nz * off;
      if (tryLamp('acorn', x, z, -side * q.nx, -side * q.nz, 8)) { n++; next = q.s + 15; } else next = q.s + 4;
    }
  });
  // acorn lamps along campus walks
  walks.forEach((w, wi) => {
    const L = w.d[w.d.length - 1].s;
    if (L < 24 || w.W < 0.9 || w.mat !== 'concrete' || !CAMPUS(w.d[0].x, w.d[0].z)) return;
    let next = 8 + hash(wi, 7) * 10, n = 0;
    for (const q of w.d) {
      if (q.s < next || q.cov) continue;
      const side = (wi + n) % 2 ? 1 : -1, off = w.W + 0.45, x = q.x + side * q.nx * off, z = q.z + side * q.nz * off;
      if (tryLamp('acorn', x, z, -side * q.nx, -side * q.nz, 12)) { n++; next = q.s + 28; } else next = q.s + 5;
    }
  });
  // lamp heads for the surface light term (night.js lampLit)
  { const L = []; for (const t of tiles.values()) for (const f of t.furn) { const h = haloSpot(f); if (h) L.push({ x: h.x, y: h.y, z: h.z, h: h.y - f.y }); } addLampLights(L); }
  // signal mast arms: far-right corner of every inbound approach, heads over the inbound lanes, facing the driver
  // street names for the blades: the approach's own name, and the name of the other street at the junction
  const signs = [];
  const crossName = (n, r) => { const own = r.p.name; for (const q of n.refs) { const nm = roads[q.ri].p.name; if (nm && nm !== own) return signName(nm); } return ''; };
  const sampleAt = (r, s) => r.d.reduce((b, c) => (Math.abs(c.s - s) < Math.abs(b.s - s) ? c : b), r.d[0]);
  for (const n of junctions) {
    if (!n.signal) continue;
    for (const a of approaches(n)) {
      const { r, j, dir } = a;
      if (r.hw === 'service' || (r.oneway && dir < 0)) continue;
      const q = sampleAt(r, j.s), tx = dir * q.tx, tz = dir * q.tz, rx = dir * q.nx, rz = dir * q.nz;
      const Wa = r.curb ? r.W - 0.45 : r.W, laneW = (2 * Wa) / (r.F + r.B || 1), inL = Math.min(4, r.oneway ? r.F : dir > 0 ? r.F : r.B);
      if (!inL) continue;
      let wp = r.W + 1.3, x = n.x + tx * (n.R + 0.8) + rx * wp, z = n.z + tz * (n.R + 0.8) + rz * wp;
      for (let k = 0; k < 3 && onRoad(x, z, 0.4); k++) { x += rx * 1.5; z += rz * 1.5; wp += 1.5; }
      if (onRoad(x, z, 0.3) || inBldg(x, z, 0.4)) continue;
      const heads = []; for (let k = 0; k < inL; k++) heads.push(wp - (Wa - (k + 0.5) * laneW));
      const len = Math.max(3, Math.min(13, Math.max(...heads) + 0.7));
      const f = { kind: 'mast', x, z, dx: -rx, dz: -rz, len, heads: heads.filter((h) => h < len - 0.3 && h > 0.8), lit: Math.abs(tx) > Math.abs(tz) ? 0 : 2, cross: crossName(n, r) };
      if (addF(f) && f.cross) signs.push({ kind: 'mast', x, y: f.y, z, dx: f.dx, dz: f.dz, bx: mastBladeX(len), cross: f.cross });
    }
  }
  // stop signs on the right of each stop-controlled approach, just before the stop bar
  for (const { r, j, dir } of stopAt) {
    const q = sampleAt(r, j.s - dir * (j.R + 3)), rx = dir * q.nx, rz = dir * q.nz, off = r.W + 0.9;
    const x = q.x + rx * off, z = q.z + rz * off;
    if (onRoad(x, z, 0.3)) continue;
    const names = [signName(r.p.name), crossName(j.n, r)];
    const f = { kind: 'stop', x, z, dx: -rx, dz: -rz, blades: (names[0] ? 1 : 0) | (names[1] ? 2 : 0) };
    if (addF(f)) signs.push({ kind: 'stop', x, y: f.y, z, dx: f.dx, dz: f.dz, names });
  }

  // ---------- tile builder ----------
  // a curb side whose back (0.4 m outside the edge) lies on another road's carriageway, at either end of the piece
  function onOther(r, a, b, sd) { return [a, b].some((q) => { const o = sd * (r.W + 0.4), nr = near(q.x + q.nx * o, q.z + q.nz * o); return nr && nr.r !== r && nr.d < nr.r.W - 0.3; }); }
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
        for (const v of [ra[k], rb[k + 1], rb[k], ra[k], ra[k + 1], rb[k + 1]]) A.v(v[0], v[1], v[2], v[3], v[4], v[5], v[0] / 3.2, v[2] / 3.2, tint(v[0], v[2]));
      }
      if (r.bridge) { bridgeSeg(D, C, r, a, b); continue; }
      if (!r.curb || a.jd < 0.5 || b.jd < 0.5) continue;
      for (const sd of [-1, 1]) {
        if (onOther(r, a, b, sd)) continue; // this side runs over another road's asphalt (diverging one-way pairs, splitters)
        // gutter pan (Wa..W), curb face, curb top (W..W+0.16), back face down into the ground
        const prof = [[Wa, 0, 0], [r.W, -0.025, 0], [r.W, 0.13, 1], [r.W + 0.16, 0.15, 0], [r.W + 0.18, -0.12, 2]];
        const pt = (q, o, dy) => { const x = q.x + q.nx * o * sd, z = q.z + q.nz * o * sd; return [x, hy(x, z) + LIFT + dy, z]; };
        for (let k = 0; k + 1 < prof.length; k++) {
          const [o0, y0] = prof[k], [o1, y1, kind] = prof[k + 1];
          const p0 = pt(a, o0, y0), p1 = pt(b, o0, y0), p2 = pt(b, o1, y1), p3 = pt(a, o1, y1);
          let nx, ny, nz;
          if (kind === 1 || kind === 2) { const s2 = kind === 1 ? -sd : sd; nx = a.nx * s2; ny = 0; nz = a.nz * s2; } else { nx = 0; ny = 1; nz = 0; }
          const quad = sd > 0 ? [p0, p2, p1, p0, p3, p2] : [p0, p1, p2, p0, p2, p3]; // front faces: tops up, curb face toward the road
          const shade = kind === 0 && k === 0 ? 0.92 : 1;
          for (const v of quad) C.v(v[0], v[1], v[2], nx, ny, nz, v[0] / 2, v[2] / 2, { r: shade, g: shade, b: shade });
        }
      }
    }
    // walks
    for (const [w, i] of t.walks) {
      const a = w.d[i], b = w.d[i + 1], B = w.mat === 'asphalt' ? A : C;
      if (w.steps && stairSeg(C, w, a, b)) continue;
      const pt = (q, o) => { const x = q.x + q.nx * o, z = q.z + q.nz * o, n = tn(x, z); return [x, hy(x, z) + w.y, z, n.x, n.y, n.z, q.s, o]; };
      const v4 = [pt(a, -w.W), pt(b, -w.W), pt(b, w.W), pt(a, w.W)];
      for (const v of [v4[0], v4[2], v4[1], v4[0], v4[3], v4[2]]) {
        if (B === A) A.v(v[0], v[1], v[2], v[3], v[4], v[5], v[0] / 3.2, v[2] / 3.2, tint(v[0], v[2], 0.95));
        else C.v(v[0], v[1], v[2], v[3], v[4], v[5], v[6] / 2, (v[7] + w.W) / 2, tint(v[0], v[2], 1.04), v[6]);
      }
    }
    for (const n of t.jx) junctionFill(n, A, C);
    // areas
    for (const ar of t.areas) areaFill(ar, ar.kind === 'parking' ? A : C, P, ar.kind === 'parking' ? 0.04 : 0.042, ar.kind === 'parking');
    // markings
    for (const [r, i] of t.segs) lines(P, r, i);
    for (const x of t.xw) crosswalk(P, x);
    for (const a of t.arrows) arrow(P, a);
    for (const bar of t.bars) {
      const { r, q, o0, o1 } = bar, w = 0.3;
      const p = (o, l) => { const x = q.x + q.nx * o + q.tx * l, z = q.z + q.nz * o + q.tz * l; return [x, surf(r, q, x, z, o) + WOFF, z]; };
      quadP(P, p(o0, -w), p(o1, -w), p(o1, w), p(o0, w), WHITE);
    }
    const F = new Buf(true), L = new Buf(true), Lm = new Buf(true);
    for (const f of t.furn) emit(F, L, protoFor(f), f.x, f.y, f.z, f.dx, f.dz, Lm);
    const g = new Group(); g.name = 'roads_tile';
    for (const [buf, mat, name] of [[A, M.asphalt, 'asphalt'], [C, M.concrete, 'concrete'], [P, M.paint, 'markings'], [D, M.deck, 'deck'], [F, M.furn, 'furn'], [L, M.glow, 'glow'], [Lm, M.lamp, 'lamp']]) {
      const geo = buf.geo(); if (!geo) continue;
      const m = new Mesh(geo, mat); m.name = 'roads_' + name; m.receiveShadow = true; m.castShadow = name === 'deck' || name === 'furn'; m.matrixAutoUpdate = false;
      g.add(m); g.tris = (g.tris || 0) + buf.p.length / 9;
    }
    stats.tris += g.tris || 0;
    return g;
  }
  // night halos for a whole 256 m block (night.js: drawn only while the lamps are on; the light itself is the lampLit
  // surface term), built when the block's first tile streams in: one draw per block instead of one per tile
  function buildNight(b) {
    const halos = [];
    for (const t of b.tiles) for (const f of t.furn) { const hs = haloSpot(f); if (hs) halos.push(hs); }
    const g = new Group(); g.name = 'roads_night';
    const hg = haloGeometry(halos);
    if (hg) { const m = new Points(hg, M.halo); m.name = 'roads_halo'; m.renderOrder = 4; m.matrixAutoUpdate = false; g.add(m); }
    g.updateMatrixWorld(true); out.add(g);
    return g;
  }

  // ---------- steps ----------
  // OSM highway=steps: real treads and risers (~16.5 cm) following the terrain drop along each 2.5 m piece, with concrete
  // cheek walls down into the ground on both sides; pieces that drop less than one riser stay a flush walk.
  function stairSeg(C, w, a, b) {
    const ya = hy(a.x, a.z) + w.y, yb = hy(b.x, b.z) + w.y, n = Math.round(Math.abs(yb - ya) / 0.165);
    if (n < 1) return false;
    const r = (yb - ya) / n, dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1, tx = dx / L, tz = dz / L;
    const nx = a.nx, nz = a.nz, W = w.W, col = { r: 1.02, g: 1.02, b: 1.0 }, dark = { r: 0.8, g: 0.8, b: 0.78 };
    const P = (t, o, y) => [a.x + dx * t + nx * o, y, a.z + dz * t + nz * o];
    const quad = (p0, p1, p2, p3, n0, n1, n2, c) => { // winding follows the given normal
      const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2], vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
      const f = (uy * vz - uz * vy) * n0 + (uz * vx - ux * vz) * n1 + (ux * vy - uy * vx) * n2 >= 0;
      for (const v of f ? [p0, p1, p2, p0, p2, p3] : [p0, p2, p1, p0, p3, p2]) C.v(v[0], v[1], v[2], n0, n1, n2, (v[0] + v[2]) / 2, v[1] / 2, c);
    };
    const sx = Math.sign(r); // riser faces back down the flight
    for (let k = 0; k < n; k++) {
      const t0 = k / n, t1 = (k + 1) / n, y = ya + r * (k + 0.5), y0 = y - r;
      // tread
      quad(P(t0, -W, y), P(t0, W, y), P(t1, W, y), P(t1, -W, y), 0, 1, 0, col);
      // riser at t0 between the previous level (y0) and this one, normal toward the lower side
      const lo = Math.min(y, y0), hi = Math.max(y, y0), fx = -tx * sx, fz = -tz * sx;
      quad(P(t0, -W, lo), P(t0, W, lo), P(t0, W, hi), P(t0, -W, hi), fx, 0, fz, dark);
      // cheeks: tread edge down below the terrain on each side
      for (const sd of [-1, 1]) {
        const o = sd * (W + 0.12), q0 = P(t0, o, 0), q1 = P(t1, o, 0), top = y + 0.12;
        const g0 = Math.min(hy(q0[0], q0[2]) - 0.15, top - 0.3), g1 = Math.min(hy(q1[0], q1[2]) - 0.15, top - 0.3);
        quad(P(t0, sd * W, top), P(t1, sd * W, top), P(t1, o, top), P(t0, o, top), 0, 1, 0, col); // cheek top
        quad(P(t0, o, g0), P(t1, o, g1), P(t1, o, top), P(t0, o, top), nx * sd, 0, nz * sd, dark);
        // cheek inner face above the tread (the step edge reads against the wall)
        quad(P(t0, sd * W, y), P(t1, sd * W, y), P(t1, sd * W, top), P(t0, sd * W, top), -nx * sd, 0, -nz * sd, dark);
      }
    }
    return true;
  }

  // ---------- markings ----------
  function quadP(B, a, b, c, d, col) {
    // winding: up-facing
    const ux = b[0] - a[0], uz = b[2] - a[2], vx = d[0] - a[0], vz = d[2] - a[2], up = uz * vx - ux * vz > 0;
    for (const v of up ? [a, b, c, a, c, d] : [a, c, b, a, d, c]) B.v(v[0], v[1], v[2], 0, 1, 0, 0, 0, col);
  }
  function triP(B, a, b, c, col) {
    const ux = b[0] - a[0], uz = b[2] - a[2], vx = c[0] - a[0], vz = c[2] - a[2], up = uz * vx - ux * vz > 0;
    for (const v of up ? [a, b, c] : [a, c, b]) B.v(v[0], v[1], v[2], 0, 1, 0, 0, 0, col);
  }
  // turn arrow in lane-local coordinates (u metres along travel from the tail, v right of the lane centre), draped on
  // the crowned surface and following the road's curve: shaft + head for through, a 45-degree arm + head per turn
  function arrow(B, a) {
    const { r } = a, d = r.d, s0 = a.tip - 7.2, kv = Math.min(1, (a.hw - 0.12) / 1.55);
    const at = (u, v) => {
      const s = s0 + u; let lo = 0, hi = d.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (d[m].s <= s) lo = m; else hi = m; }
      const p = d[lo], q = d[hi], t = Math.max(0, Math.min(1, (s - p.s) / (q.s - p.s || 1)));
      const o = a.o + v * kv, x = p.x + (q.x - p.x) * t + (p.nx + (q.nx - p.nx) * t) * o, z = p.z + (q.z - p.z) * t + (p.nz + (q.nz - p.nz) * t) * o;
      return [x, surf(r, t < 0.5 ? p : q, x, z, o) + WOFF, z];
    };
    const quad = (u0, v0, u1, v1, u2, v2, u3, v3) => quadP(B, at(u0, v0), at(u1, v1), at(u2, v2), at(u3, v3), WHITE);
    const head = (bu, bv, du, dv, len, hw) => triP(B, at(bu - dv * hw, bv + du * hw), at(bu + dv * hw, bv - du * hw), at(bu + du * len, bv + dv * len), WHITE);
    const sw = 0.14, turns = (a.L ? 1 : 0) + (a.R ? 1 : 0), sh = a.T || turns !== 1 ? 0 : a.L ? 0.45 : -0.45; // a lone turn arrow sits away from its turn
    const end = a.T ? 4.8 : 4.72; // a lone turn's shaft stops at its arm (no stub past the bend)
    for (let u = 0; u < end - 1e-3; u += 1.2) { const u1 = Math.min(end, u + 1.2); quad(u, sh - sw, u1, sh - sw, u1, sh + sw, u, sh + sw); }
    if (a.T) head(4.8, sh, 1, 0, 2.4, 0.5);
    for (const sd of [a.L ? -1 : 0, a.R ? 1 : 0]) {
      if (!sd) continue;
      const c = Math.SQRT1_2, u0 = a.T ? 2.4 : 4.6, u1 = u0 + 0.75, v1 = sh + sd * 0.75, pu = -sd * c * sw, pv = c * sw;
      quad(u0 - 0.1 + pu, sh + pv, u1 + pu, v1 + pv, u1 - pu, v1 - pv, u0 - 0.1 - pu, sh - pv);
      head(u1, v1, c, sd * c, 1.3, 0.5);
    }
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
  // junction corners: between angularly adjacent arms, an asphalt fan out to a curved curb return (quadratic Bezier
  // through the intersection of the two curb lines), so intersections get filled corners instead of grass wedges
  function junctionFill(n, A, C) {
    const arms = [];
    for (const { r, j, dir } of approaches(n)) {
      if (r.bridge) return;
      // first sample moving away from the junction where the straight curb starts (jd >= 0.5)
      let i0 = r.d.reduce((b, c, i) => (Math.abs(c.s - j.s) < Math.abs(r.d[b].s - j.s) ? i : b), 0), q = null;
      for (let i = i0; i >= 0 && i < r.d.length; i -= dir) { const c = r.d[i]; if (Math.abs(c.s - j.s) > j.R + 14) break; if (c.jd >= 0.5) { q = c; break; } }
      if (!q) return;
      const ux = -dir * q.tx, uz = -dir * q.tz;
      arms.push({ r, q, ux, uz, px: -uz, pz: ux, th: Math.atan2(uz, ux) });
    }
    if (arms.length < 2 || arms.length > 5) return;
    arms.sort((a, b) => a.th - b.th);
    const fanY = (x, z) => hy(x, z) + LIFT - 0.004;
    const put = (B, x, z, isA) => { const nn = tn(x, z), y = fanY(x, z); if (isA) B.v(x, y, z, nn.x, nn.y, nn.z, x / 3.2, z / 3.2, tint2(x, z)); else B.v(x, y, z, nn.x, nn.y, nn.z, x / 2, z / 2, { r: 1, g: 1, b: 1 }, -1); };
    const sub = (a, b, c, d = 0) => {
      const e = Math.max(Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(c[0] - b[0], c[1] - b[1]), Math.hypot(a[0] - c[0], a[1] - c[1]));
      if (e < 4 || d > 5) { const cr = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); for (const p of cr < 0 ? [a, b, c] : [a, c, b]) put(A, p[0], p[1], true); return; }
      const m = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], ab = m(a, b), bc = m(b, c), ca = m(c, a);
      sub(a, ab, ca, d + 1); sub(ab, b, bc, d + 1); sub(ca, bc, c, d + 1); sub(ab, bc, ca, d + 1);
    };
    // the arms' own mouths: node to each arm's carriageway end (between the corner fans)
    for (const a of arms) {
      const eL = [a.q.x + a.px * a.r.W, a.q.z + a.pz * a.r.W], eR = [a.q.x - a.px * a.r.W, a.q.z - a.pz * a.r.W];
      sub([n.x, n.z], eR, [a.q.x, a.q.z]); sub([n.x, n.z], [a.q.x, a.q.z], eL);
    }
    for (let k = 0; k < arms.length; k++) {
      const a = arms[k], b = arms[(k + 1) % arms.length];
      let gap = b.th - a.th; if (gap <= 0) gap += Math.PI * 2;
      if (gap < 0.5 || gap > 3.5) continue;
      const ea = [a.q.x + a.px * a.r.W, a.q.z + a.pz * a.r.W], eb = [b.q.x - b.px * b.r.W, b.q.z - b.pz * b.r.W];
      // curb lines ea + s*ua and eb + t*ub meet at K (s, t < 0 = behind the junction side)
      const det = a.ux * -b.uz - a.uz * -b.ux, dx = eb[0] - ea[0], dz = eb[1] - ea[1];
      let s = 0, t = 0, curve;
      if (Math.abs(det) > 1e-3) { s = (dx * -b.uz - dz * -b.ux) / det; t = (a.ux * dz - a.uz * dx) / det; }
      if (gap > 2.8 || Math.abs(det) <= 1e-3 || s > -0.3 || t > -0.3 || s < -30 || t < -30) curve = [ea, eb];
      else {
        const K = [ea[0] + a.ux * s, ea[1] + a.uz * s]; curve = [];
        for (let i = 0; i <= 8; i++) { const u = i / 8, w0 = (1 - u) * (1 - u), w1 = 2 * u * (1 - u), w2 = u * u; curve.push([w0 * ea[0] + w1 * K[0] + w2 * eb[0], w0 * ea[1] + w1 * K[1] + w2 * eb[1]]); }
      }
      for (let i = 0; i + 1 < curve.length; i++) sub([n.x, n.z], curve[i], curve[i + 1]);
      if (!(a.r.curb && b.r.curb)) continue;
      // curb along the return: gutter toward the junction centre, curb face, top, back face
      for (let i = 0; i + 1 < curve.length; i++) {
        const p0 = curve[i], p1 = curve[i + 1], L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1;
        let ox = (p1[1] - p0[1]) / L, oz = -(p1[0] - p0[0]) / L; // outward = away from the centre
        if ((p0[0] - n.x) * ox + (p0[1] - n.z) * oz < 0) { ox = -ox; oz = -oz; }
        { const nr = near((p0[0] + p1[0]) / 2 + ox * 0.4, (p0[1] + p1[1]) / 2 + oz * 0.4); if (nr && nr.d < nr.r.W - 0.3) continue; } // return over another road: no curb
        const prof = [[-0.45, 0, 0], [0, -0.025, 0], [0, 0.13, 1], [0.16, 0.15, 0], [0.18, -0.12, 2]];
        const pt = (p, o, dy) => { const x = p[0] + ox * o, z = p[1] + oz * o; return [x, hy(x, z) + LIFT + dy, z]; };
        for (let m = 0; m + 1 < prof.length; m++) {
          const [o0, y0] = prof[m], [o1, y1, kind] = prof[m + 1];
          const v0 = pt(p0, o0, y0), v1 = pt(p1, o0, y0), v2 = pt(p1, o1, y1), v3 = pt(p0, o1, y1);
          const nx = kind === 1 ? -ox : kind === 2 ? ox : 0, ny = kind ? 0 : 1, nz = kind === 1 ? -oz : kind === 2 ? oz : 0;
          const ex = v1[0] - v0[0], ey = v1[1] - v0[1], ez = v1[2] - v0[2], fx = v2[0] - v0[0], fy = v2[1] - v0[1], fz = v2[2] - v0[2];
          const fnx = ey * fz - ez * fy, fny = ez * fx - ex * fz, fnz = ex * fy - ey * fx; // normal of (v0, v1, v2)
          const quad = fnx * nx + fny * (ny || 0) + fnz * nz > 0 || (!kind && fny > 0) ? [v0, v1, v2, v0, v2, v3] : [v0, v2, v1, v0, v3, v2];
          for (const v of quad) C.v(v[0], v[1], v[2], nx, ny, nz, v[0] / 2, v[2] / 2, { r: m === 0 ? 0.92 : 1, g: m === 0 ? 0.92 : 1, b: m === 0 ? 0.92 : 1 });
        }
      }
    }
  }
  const tint2 = (x, z) => { const nn = vnoise(x / 9, z / 9) * 0.6 + vnoise(x / 2.3, z / 2.3) * 0.4, v = 0.84 + 0.2 * nn; return { r: v, g: v, b: v * 0.99 }; };

  // ---------- areas (plazas, parking with stalls) ----------
  function areaFill(ar, B, P, dy, isA) {
    const holes = (ar.holes || []).filter((h) => h.length > 2), all = [ar.poly, ...holes].flat();
    let tri; try { tri = ShapeUtils.triangulateShape(ar.poly.map(([x, z]) => new Vector2(x, z)), holes.map((h) => h.map(([x, z]) => new Vector2(x, z)))); } catch { return; }
    // team world (9h, stanley-coulter hitch): each shared vertex samples the terrain once (height + normal: 5 heightAt) instead
    // of once per triangle corner (~6x), and triangles split along their longest edge only, so the long slivers a big polygon's
    // triangulation makes no longer go to the 4-way depth cap (up to 4^8 tiny triangles each); a 47 ms tile build at (-84, 142)
    const vc = new Map();
    const put = (p) => {
      const key = Math.round(p[0] * 64) * 1e7 + Math.round(p[1] * 64); let v = vc.get(key);
      if (!v) { const n = tn(p[0], p[1]); v = [hy(p[0], p[1]) + dy, n.x, n.y, n.z]; vc.set(key, v); }
      if (isA) B.v(p[0], v[0], p[1], v[1], v[2], v[3], p[0] / 3.2, p[1] / 3.2, { r: 0.95, g: 0.95, b: 0.95 }); else B.v(p[0], v[0], p[1], v[1], v[2], v[3], p[0] / 2, p[1] / 2, { r: 1.02, g: 1.02, b: 1.02 }, -1);
    };
    const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const sub = (a, b, c, d = 0) => {
      const ab = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2, bc = (c[0] - b[0]) ** 2 + (c[1] - b[1]) ** 2, ca = (a[0] - c[0]) ** 2 + (a[1] - c[1]) ** 2, e = Math.max(ab, bc, ca);
      if (e < 16 || d > 16) { // edges under 4 m; up-facing winding
        const cr = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
        if (cr < 0) { put(a); put(b); put(c); } else { put(a); put(c); put(b); }
        return;
      }
      if (e === ab) { const m = mid(a, b); sub(a, m, c, d + 1); sub(m, b, c, d + 1); } else if (e === bc) { const m = mid(b, c); sub(a, b, m, d + 1); sub(a, m, c, d + 1); } else { const m = mid(c, a); sub(a, b, m, d + 1); sub(m, b, c, d + 1); }
    };
    for (const tr of tri) sub(all[tr[0]], all[tr[1]], all[tr[2]]);
    if (ar.kind === 'parking') stalls(P, ar, holes, dy);
  }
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
    const inside = (u, v, m = 0.6) => { for (const [du, dv] of [[0, 0], [m, 0], [-m, 0], [0, m], [0, -m]]) { const [x, z] = W(u + du, v + dv); if (!inPoly(x, z, poly) || holes.some((h) => inPoly(x, z, h))) return false; } return true; };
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
  // Tiles build one at a time (128 m, cheap) and, once all tiles of a 256 m block are up, merge per material into one
  // mesh each (about a quarter of the draws); a merged block drops as a unit once its centre is past DROP + 64 m.
  const stats = { tiles: 0, built: 0, tris: 0, roads: roads.length, junctions: junctions.length, signals: junctions.filter((n) => n.signal).length, arrows: nArrows, furn, blocks: 0 };
  const tileList = [...tiles.values()];
  stats.tiles = tileList.length;
  const BLK = TILE * 2, blocks = new Map();
  for (const t of tileList) {
    const k = Math.floor(t.cx / BLK) * 4096 + Math.floor(t.cz / BLK);
    let b = blocks.get(k); if (!b) blocks.set(k, (b = { cx: (Math.floor(t.cx / BLK) + 0.5) * BLK, cz: (Math.floor(t.cz / BLK) + 0.5) * BLK, tiles: [], merged: null }));
    b.tiles.push(t); t.block = b;
  }
  const blockList = [...blocks.values()];
  function mergeBlock(b) {
    const by = new Map();
    for (const t of b.tiles) for (const m of t.built.children) { let e = by.get(m.name); if (!e) by.set(m.name, (e = { mat: m.material, geos: [], cast: m.castShadow })); e.geos.push(m.geometry); }
    const g = new Group(); g.name = 'roads_block'; g.tris = 0;
    const made = [];
    for (const [name, e] of by) made.push([name, e, e.geos.length > 1 ? mergeGeometries(e.geos) : e.geos[0]]);
    if (made.some((x) => !x[2])) { for (const [, e, geo] of made) if (geo && e.geos.length > 1) geo.dispose(); return null; } // attribute mismatch: keep the tiles
    for (const [name, e, geo] of made) {
      geo.computeBoundingSphere();
      const m = name === 'roads_halo' ? new Points(geo, e.mat) : new Mesh(geo, e.mat); m.name = name; m.receiveShadow = true; m.castShadow = e.cast; m.matrixAutoUpdate = false;
      if (name === 'roads_halo') { registerHalo(geo); m.renderOrder = 4; m.receiveShadow = false; }
      g.add(m); g.tris += geo.attributes.position.count / 3;
    }
    const keep = new Set(made.map((x) => x[2]));
    for (const t of b.tiles) { out.remove(t.built); for (const m of t.built.children) if (!keep.has(m.geometry)) m.geometry.dispose(); t.built.children.length = 0; }
    g.updateMatrixWorld(true); out.add(g); stats.blocks++;
    return g;
  }
  function dropTile(t) {
    if (t.block.merged) return;
    unview(t.block);
    out.remove(t.built); t.built.traverse((o) => o.geometry && o.geometry.dispose()); stats.tris -= t.built.tris || 0; t.built = null; stats.built--;
    if (PART) stale.set(t.block, performance.now());
  }
  // frame-rate: a block whose tiles are not all up (the blocks on the NEAR edge, which mostly stay that way) drew one mesh
  // per tile and material. Once nothing is waiting to be built, the built tiles of one such block (unchanged for PART_WAIT)
  // are merged per material into a view, as mergeBlock merges a whole block, but the tiles are kept out of the scene so the
  // view can be made again when a tile of the block comes or goes. Every built tile is drawn by the view or by itself,
  // never both: same meshes, same materials (all opaque), fewer draws.
  const stale = new Map(); // partial block -> when its built tiles last changed
  stats.views = 0;
  function unview(b) {
    if (!b.view) return;
    out.remove(b.view);
    for (const m of b.view.children) if (!b.viewKeep.has(m.geometry)) m.geometry.dispose();
    b.view = null; b.viewKeep = null; stats.views--;
    for (const t of b.tiles) if (t.built && !t.built.parent) out.add(t.built);
  }
  function viewBlock(b) {
    const ts = b.tiles.filter((t) => t.built?.children.length);
    if (ts.length < 2) return;
    const by = new Map();
    for (const t of ts) for (const m of t.built.children) { let e = by.get(m.name); if (!e) { e = { mat: m.material, geos: [], cast: m.castShadow }; by.set(m.name, e); } e.geos.push(m.geometry); }
    const made = [];
    for (const [name, e] of by) made.push([name, e, e.geos.length > 1 ? mergeGeometries(e.geos) : e.geos[0]]);
    if (made.some((x) => !x[2])) { for (const [, e, geo] of made) if (geo && e.geos.length > 1) geo.dispose(); return; } // attribute mismatch: keep the tiles
    const g = new Group(); g.name = 'roads_view';
    for (const [name, e, geo] of made) {
      if (e.geos.length > 1) geo.computeBoundingSphere();
      const m = new Mesh(geo, e.mat); m.name = name; m.receiveShadow = true; m.castShadow = e.cast; m.matrixAutoUpdate = false;
      g.add(m);
    }
    for (const t of ts) out.remove(t.built);
    g.updateMatrixWorld(true); out.add(g);
    b.view = g; b.viewKeep = new Set(made.filter((x) => x[1].geos.length === 1).map((x) => x[2])); stats.views++;
  }
  let frame = 0;
  function update(camera, budget = 1) {
    if (!camera) return;
    if (budget < 1e6 && frame++ % 3) return;
    const cx = camera.position.x, cz = camera.position.z, agl = camera.position.y - hy(cx, cz);
    const near = agl > 300 ? 0 : NEAR; // aerial: the ground mask carries the roads
    if (faces) faces.visible = agl < 300;
    for (const b of blockList) if (b.night && b.tiles.every((t) => !t.built) && Math.hypot(b.cx - cx, b.cz - cz) > DROP + 64) {
      out.remove(b.night); b.night.traverse((o) => o.geometry && o.geometry.dispose()); b.night = null;
    }
    for (const b of blockList) if (b.merged && Math.hypot(b.cx - cx, b.cz - cz) > DROP + 64) {
      out.remove(b.merged); b.merged.traverse((o) => o.geometry && o.geometry.dispose()); stats.blocks--;
      for (const t of b.tiles) { stats.tris -= t.built.tris || 0; t.built = null; stats.built--; }
      b.merged = null;
    }
    const want = [];
    for (const t of tileList) {
      const d = Math.hypot(t.cx - cx, t.cz - cz);
      if (t.built && d > DROP) dropTile(t);
      else if (!t.built && d < near) want.push([d, t]);
    }
    want.sort((p, q) => p[0] - q[0]);
    const t0 = performance.now(), touched = new Set();
    for (const [, t] of want) {
      const tb = performance.now();
      t.built = buildTile(t);
      const ms = performance.now() - tb; if (ms > 8) (stats.slow ||= []).push([t.k, Math.round(ms * 10) / 10, t.built.tris | 0]); // probe: tile builds over half a frame
      t.built.updateMatrixWorld(true); out.add(t.built); stats.built++; touched.add(t.block);
      if (--budget <= 0 || (budget < 1e6 && performance.now() - t0 > 6)) break;
    }
    for (const b of touched) {
      if (!b.night) b.night = buildNight(b);
      if (!b.merged && b.tiles.every((t) => t.built)) { unview(b); stale.delete(b); b.merged = mergeBlock(b); }
      else if (PART && !b.merged) stale.set(b, performance.now());
    }
    if (PART && !want.length && stale.size) {
      const now = performance.now();
      for (const [b, ts] of stale) {
        if (now - ts < PART_WAIT) continue;
        stale.delete(b);
        if (!b.merged) { unview(b); viewBlock(b); }
        break;
      }
    }
  }
  const faces = buildSignFaces(signs); // lettering for every sign on the map: one mesh, one draw
  if (faces) { faces.updateMatrixWorld(true); out.add(faces); stats.signNames = faces.userData.names; }
  out.update = update; out.stats = stats; out.near = near; out.uncov = uncov; stats.uncovered = uncov.reduce((s, u) => s + u[2], 0);
  stats.prepMs = Math.round(performance.now() - T0);
  return out;
}
