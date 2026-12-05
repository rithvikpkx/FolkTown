// Farm fields (team context): the zone's farmland areas (OSM landuse=farmland; ground.js paints them bare earth) as standing
// crops for the default late-summer season. Corn is a 2.3 m canopy with a stalk wall along the field edge, soybeans a
// 0.7 m canopy; rows run along the field's longest edge (0.76 m apart, Indiana practice) and fade to an average colour with
// distance. Tops are the field polygon (inset 2 m) triangulated and subdivided to <= 8 m edges so they follow the terrain;
// triangles over roads, paths, buildings, parking, a hole or a hero hotspot, and strips narrower than about 12 m (a field
// tip, a sliver beside a road) are dropped, and every canopy edge left open gets a stalk wall down to the ground, so no
// canopy floats. Merged per 1 km chunk (two draws each:
// canopy, edge walls), static, no per-frame work. Winter shows the bare earth underneath (no layer). ?farm=0 turns it off.
import { BufferGeometry, Color, DoubleSide, FrontSide, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, ShapeUtils, Vector2 } from 'three';
import { SEASON } from './season.js';

const ROW = 0.76, EDGE = 8, INSET = 2;
const hash = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };
// [canopy, canopy accent (tassels / yellowing), wall] per season, corn then soy
const PAL = {
  late: { corn: ['#4d6626', '#9a8a4c', '#3b5220'], soy: ['#5c7a2a', '#7f8a36', '#4a6524'] },
  summer: { corn: ['#4a6a24', '#7d7a40', '#38521e'], soy: ['#5a7e2a', '#6c8a30', '#466622'] },
  spring: { corn: ['#6a6040', '#6f7a3a', '#5a5236'], soy: ['#6a5e40', '#6f7a3a', '#5a5236'] }, // seedlings over soil
  autumn: { corn: ['#a8925c', '#c4ad72', '#8e7a4c'], soy: ['#9a7a3c', '#b8934a', '#7d6634'] },
};
const CROP = { corn: 2.3, soy: 0.7 };

function area(r) { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]); return a / 2; }
/** polygon offset inward by d (mitre clamped); ring as [[x,z]...] */
function inset(r, d) {
  const s = Math.sign(area(r)) || 1, n = r.length, out = [];
  for (let i = 0; i < n; i++) {
    const p = r[(i + n - 1) % n], c = r[i], q = r[(i + 1) % n];
    const e1 = [c[0] - p[0], c[1] - p[1]], e2 = [q[0] - c[0], q[1] - c[1]], l1 = Math.hypot(...e1) || 1, l2 = Math.hypot(...e2) || 1;
    const n1 = [(-e1[1] / l1) * s, (e1[0] / l1) * s], n2 = [(-e2[1] / l2) * s, (e2[0] / l2) * s];
    let m = [n1[0] + n2[0], n1[1] + n2[1]]; const ml = Math.hypot(...m) || 1; m = [m[0] / ml, m[1] / ml];
    const k = Math.min(3, 1 / Math.max(0.33, m[0] * n1[0] + m[1] * n1[1]));
    out.push([c[0] - m[0] * d * k, c[1] - m[1] * d * k]);
  }
  return out;
}
const inside = (x, z, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };

const MC = 2, MO = 3; // field mask: 2 m cells, opened by 3 cells (crop strips narrower than about 12 m are dropped)
/** rings (even-odd: field, then holes) rasterised on MC cells minus blocked(x, z), opened by MO cells; returns (x, z) => bool */
function fieldMask(rings, blocked) {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const [x, z] of rings[0]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const pad = MC * (MO + 1); x0 -= pad; z0 -= pad;
  const nx = Math.ceil((x1 + pad - x0) / MC), nz = Math.ceil((z1 + pad - z0) / MC), m = new Uint8Array(nx * nz), t = new Uint8Array(nx * nz);
  const xs = [];
  for (let j = 0; j < nz; j++) { // scanline fill through the cell centres
    const zc = z0 + (j + 0.5) * MC; xs.length = 0;
    for (const r of rings) for (let i = 0, k = r.length - 1; i < r.length; k = i++) { const a = r[i], b = r[k]; if ((a[1] > zc) !== (b[1] > zc)) xs.push(a[0] + ((zc - a[1]) * (b[0] - a[0])) / (b[1] - a[1])); }
    xs.sort((p, q) => p - q);
    for (let s = 0; s + 1 < xs.length; s += 2) {
      for (let i = Math.max(0, Math.ceil((xs[s] - x0) / MC - 0.5)); i < nx && x0 + (i + 0.5) * MC <= xs[s + 1]; i++) if (!blocked(x0 + (i + 0.5) * MC, zc)) m[j * nx + i] = 1;
    }
  }
  // separable square min (erode) then max (dilate) filters
  const pass = (src, dst, horiz, op) => {
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      let v = op; for (let d = -MO; d <= MO; d++) { const ii = horiz ? i + d : i, jj = horiz ? j : j + d; const s = ii < 0 || jj < 0 || ii >= nx || jj >= nz ? 0 : src[jj * nx + ii]; v = op ? v & s : v | s; }
      dst[j * nx + i] = v;
    }
  };
  pass(m, t, true, 1); const e = new Uint8Array(nx * nz); pass(t, e, false, 1);
  pass(e, t, true, 0); const o = new Uint8Array(nx * nz); pass(t, o, false, 0);
  for (let k = 0; k < o.length; k++) o[k] &= m[k];
  return (x, z) => { const i = Math.floor((x - x0) / MC), j = Math.floor((z - z0) / MC); return i >= 0 && j >= 0 && i < nx && j < nz && o[j * nx + i] === 1; };
}

function material(kind) {
  const m = new MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.92, metalness: 0, side: kind === 'wall' ? DoubleSide : FrontSide });
  m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -2;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aRow; varying vec4 vRow; varying vec3 vW;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvRow = aRow; vW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vRow; varying vec3 vW;
float fHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float fNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(fHash(i), fHash(i + vec2(1, 0)), f.x), mix(fHash(i + vec2(0, 1)), fHash(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', kind === 'wall' ? `#include <color_fragment>
      { // edge wall: x = arc length, y = 0 at the ground .. 1 at the canopy top; z = crop height
        float u = vRow.x, v = vRow.y, H = vRow.z;
        float top = 1.0 - (0.10 + 0.22 * fNoise(vec2(u * 2.3, H))) * (H > 1.0 ? 1.0 : 0.6);
        if (v > top) discard;
        float st = fract(u / 0.24 + fHash(vec2(floor(u / 0.24), 3.0)) * 0.4), stalk = smoothstep(0.0, 0.12, st) * smoothstep(0.42, 0.28, st);
        float leaf = fNoise(vec2(u * 3.1, v * H * 4.0)) * fNoise(vec2(u * 0.7 + 7.0, v * H * 1.3));
        float fw = fwidth(u / 0.24); float detail = 1.0 - clamp(fw * 1.2, 0.0, 1.0);
        diffuseColor.rgb *= mix(1.0, 0.72 + 0.35 * leaf + 0.18 * stalk, detail) * mix(0.45, 1.05, smoothstep(0.0, 0.9, v));
      }` : `#include <color_fragment>
      { // canopy: vRow.xy = row direction, z = 1 corn / 0 soy, w = field seed
        vec2 d = normalize(vRow.xy), pp = vec2(-d.y, d.x);
        float r = dot(vW.xz, pp) / ${ROW.toFixed(2)}, along = dot(vW.xz, d);
        float fw = fwidth(r), rows = 1.0 - clamp(fw * 1.4, 0.0, 1.0);
        float f = fract(r), ridge = smoothstep(0.0, 0.35, f) * smoothstep(1.0, 0.65, f);
        float big = fNoise(vW.xz / 37.0 + vRow.w * 13.0) * 0.6 + fNoise(vW.xz / 9.0) * 0.4;
        float fine = fNoise(vec2(along * 1.7, r * 1.0)) * rows;
        float acc = vRow.z > 0.5 ? smoothstep(0.55, 0.95, fNoise(vec2(along * 0.9, r * 1.3) + 5.0)) * 0.55 * rows + 0.12 : smoothstep(0.6, 0.9, big) * 0.5;
        diffuseColor.rgb *= mix(1.0, (vRow.z > 0.5 ? 0.78 : 0.62) + (vRow.z > 0.5 ? 0.3 : 0.48) * ridge, rows) * (0.86 + 0.24 * big) * (0.93 + 0.14 * fine);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.9, 1.55, 1.25), acc * 0.35);
      }`);
  };
  m.customProgramCacheKey = () => 'ctx_farm_' + kind;
  return m;
}

/** Returns a Group of crop meshes for zone.areas kind 'farmland'. opts: { terrain, covers(x,z), y0 } */
export function buildFarms(zone, opts = {}) {
  const t0 = performance.now(), TR = opts.terrain, y0 = opts.y0 ?? 0, g = new Group(); g.name = 'ctx_farm';
  g.stats = { fields: 0, tris: 0, ms: 0 };
  if (SEASON === 'winter' || !TR || /[?&]farm=0/.test(location.search)) return g;
  const pal = PAL[SEASON] || PAL.late, H = (x, z) => TR.heightAt(x, z) + y0;
  // blockers: buildings, hard areas, roads and paths (segment index)
  const polys = [];
  for (const c of zone.colliders || []) if (c.poly?.length > 2) polys.push(c.poly);
  const HARD = new Set(['parking', 'plaza', 'road', 'water', 'pool', 'apron', 'runway', 'taxiway', 'pitch', 'track']);
  for (const a of zone.areas || []) if (a.poly?.length > 2 && HARD.has(a.kind)) polys.push(a.poly);
  const PC = 64, pk = (i, j) => i * 65536 + j, pidx = new Map(), sidx = new Map();
  const put = (m, x0, x1, z0, z1, e) => { for (let i = Math.floor(x0 / PC); i <= Math.floor(x1 / PC); i++) for (let j = Math.floor(z0 / PC); j <= Math.floor(z1 / PC); j++) { const k = pk(i, j); let l = m.get(k); if (!l) m.set(k, (l = [])); l.push(e); } };
  for (const p of polys) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } put(pidx, x0, x1, z0, z1, { p, x0, x1, z0, z1 }); }
  for (const pa of zone.paths || []) {
    const pts = pa.points; if (!pts || pts.length < 2) continue; const w = (pa.width || (pa.kind === 'road' ? 7 : 2.5)) / 2 + 1.5;
    for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; put(sidx, Math.min(a[0], b[0]) - w, Math.max(a[0], b[0]) + w, Math.min(a[1], b[1]) - w, Math.max(a[1], b[1]) + w, { a, b, w }); }
  }
  const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L)); return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz); };
  const blocked = (x, z) => {
    if (opts.covers && opts.covers(x, z)) return true;
    const k = pk(Math.floor(x / PC), Math.floor(z / PC));
    for (const e of pidx.get(k) || []) if (x > e.x0 - 1 && x < e.x1 + 1 && z > e.z0 - 1 && z < e.z1 + 1 && inside(x, z, e.p)) return true;
    for (const s of sidx.get(k) || []) if (segD(x, z, s.a, s.b) < s.w) return true;
    return false;
  };
  const chunks = new Map(), chunk = (x, z) => { const k = Math.floor(x / 1024) * 4096 + Math.floor(z / 1024); let c = chunks.get(k); if (!c) chunks.set(k, (c = { top: { p: [], c: [], r: [] }, wall: { p: [], c: [], r: [] } })); return c; };
  const col = new Color();
  for (const a of zone.areas || []) {
    if (a.kind !== 'farmland' || !a.poly || a.poly.length < 3) continue;
    let ring = a.poly.slice(); if (ring.length > 3 && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1]) ring.pop();
    const A = Math.abs(area(ring)); if (A < 600) continue;
    let r2 = inset(ring, INSET);
    // the orientation convention is not known for every source: if the inset grew the polygon, inset the other way
    if (Math.abs(area(r2)) > A) r2 = inset(ring, -INSET);
    if (Math.abs(area(r2)) < 300) continue;
    let cx = 0, cz = 0; for (const [x, z] of r2) { cx += x / r2.length; cz += z / r2.length; }
    // crop and row direction per field (longest edge)
    const h = hash(Math.round(cx), Math.round(cz)), crop = h < 0.55 ? 'corn' : 'soy', Hc = CROP[crop] * (0.9 + hash(cz, cx) * 0.2);
    let best = 0, dx = 1, dz = 0;
    for (let i = 0; i < r2.length; i++) { const p = r2[i], q = r2[(i + 1) % r2.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > best) { best = l; dx = (q[0] - p[0]) / l; dz = (q[1] - p[1]) / l; } }
    const C = chunk(cx, cz), pc = pal[crop], tint = new Color(pc[0]).lerp(new Color(pc[1]), hash(cx + 3, cz) * 0.35), wc = new Color(pc[2]);
    let tri; try { tri = ShapeUtils.triangulateShape(r2.map(([x, z]) => new Vector2(x, z)), []); } catch { continue; }
    // where the crop may stand: the inset field minus its holes (grown by the inset) and the blockers, on a 2 m grid, then
    // opened (eroded and dilated by MO cells) so a narrow tip or a sliver between the field edge and a road is left as bare
    // earth instead of a 2.3 m slab standing out of the grass
    const holes = (a.holes || []).filter((r) => r.length > 2).map((r) => { const g1 = inset(r, INSET), g2 = inset(r, -INSET); return Math.abs(area(g1)) > Math.abs(area(g2)) ? g1 : g2; });
    const open = fieldMask([r2, ...holes], blocked);
    const keep = (x, z) => open(x, z) && !blocked(x, z);
    let n = 0;
    const wall = (p, q) => { // stalk wall under a canopy edge, ground to the canopy top (same corners, so it meets the canopy exactly)
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 0.05) return;
      const u0 = hash(p[0] + q[0], p[1] + q[1]) * 50, u1 = u0 + L, g0 = H(p[0], p[1]), g1 = H(q[0], q[1]);
      const Q = [[p[0], g0 - 0.3, p[1], u0, 0], [q[0], g1 - 0.3, q[1], u1, 0], [q[0], g1 + Hc, q[1], u1, 1], [p[0], g0 + Hc, p[1], u0, 1]];
      for (const id of [0, 1, 2, 0, 2, 3]) { const [x, y, z, uu, v] = Q[id]; C.wall.p.push(x, y, z); C.wall.c.push(wc.r, wc.g, wc.b); C.wall.r.push(uu, v, Hc, h); }
    };
    const emit = (a_, b_, c_, e0, e1, e2) => {
      const mx = (a_[0] + b_[0] + c_[0]) / 3, mz = (a_[1] + b_[1] + c_[1]) / 3;
      if (!keep(mx, mz)) return;
      // walls on every canopy edge that is the field edge or borders ground left bare (a blocker, a hole, an opened-off tip):
      // the test point is 0.75 m outside the edge, on the side away from this triangle
      for (const [p, q, e] of [[a_, b_, e0], [b_, c_, e1], [c_, a_, e2]]) {
        if (!e) {
          const ex = q[0] - p[0], ez = q[1] - p[1], L = Math.hypot(ex, ez) || 1, ox = (p[0] + q[0]) / 2, oz = (p[1] + q[1]) / 2;
          let nx = -ez / L, nz = ex / L; if (nx * (ox - mx) + nz * (oz - mz) < 0) { nx = -nx; nz = -nz; }
          if (keep(ox + nx * 0.75, oz + nz * 0.75)) continue;
        }
        wall(p, q);
      }
      // counter-clockwise seen from +y (front face up)
      const cr = (b_[0] - a_[0]) * (c_[1] - a_[1]) - (b_[1] - a_[1]) * (c_[0] - a_[0]), V = cr < 0 ? [a_, b_, c_] : [a_, c_, b_];
      for (const [x, z] of V) {
        col.copy(tint).multiplyScalar(0.92 + hash(x * 0.05, z * 0.05) * 0.16);
        C.top.p.push(x, H(x, z) + Hc, z); C.top.c.push(col.r, col.g, col.b); C.top.r.push(dx, dz, crop === 'corn' ? 1 : 0, h);
      }
      n++;
    };
    // e0..e2: edge a-b, b-c, c-a lies on the field ring (halves of a split edge keep the flag, new inner edges are not)
    const sub = (a_, b_, c_, d, e0, e1, e2) => {
      const l0 = (a_[0] - b_[0]) ** 2 + (a_[1] - b_[1]) ** 2, l1 = (b_[0] - c_[0]) ** 2 + (b_[1] - c_[1]) ** 2, l2 = (c_[0] - a_[0]) ** 2 + (c_[1] - a_[1]) ** 2, L = Math.max(l0, l1, l2);
      if (L <= EDGE * EDGE || d > 18) return emit(a_, b_, c_, e0, e1, e2);
      if (L === l0) { const m = [(a_[0] + b_[0]) / 2, (a_[1] + b_[1]) / 2]; sub(a_, m, c_, d + 1, e0, false, e2); sub(m, b_, c_, d + 1, e0, e1, false); }
      else if (L === l1) { const m = [(b_[0] + c_[0]) / 2, (b_[1] + c_[1]) / 2]; sub(a_, b_, m, d + 1, e0, e1, false); sub(a_, m, c_, d + 1, false, e1, e2); }
      else { const m = [(c_[0] + a_[0]) / 2, (c_[1] + a_[1]) / 2]; sub(a_, b_, m, d + 1, e0, false, e2); sub(m, b_, c_, d + 1, false, e1, e2); }
    };
    const N = r2.length, ringEdge = (i, j) => { const d = (j - i + N) % N; return d === 1 || d === N - 1; };
    for (const [i, j, k] of tri) sub(r2[i], r2[j], r2[k], 0, ringEdge(i, j), ringEdge(j, k), ringEdge(k, i));
    if (!n) continue;
    g.stats.fields++; (g.stats.list ||= []).push([Math.round(cx), Math.round(cz), Math.round(A), crop]);
  }
  const mats = { top: material('top'), wall: material('wall') };
  for (const c of chunks.values()) for (const kind of ['top', 'wall']) {
    const d = c[kind]; if (!d.p.length) continue;
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(d.p, 3)); geo.setAttribute('color', new Float32BufferAttribute(d.c, 3)); geo.setAttribute('aRow', new Float32BufferAttribute(d.r, 4));
    geo.computeVertexNormals(); geo.computeBoundingSphere();
    const m = new Mesh(geo, mats[kind]); m.name = 'ctx_farm_' + kind; m.receiveShadow = true; m.castShadow = false; m.matrixAutoUpdate = false;
    g.add(m); g.stats.tris += d.p.length / 9;
  }
  g.stats.tris = Math.round(g.stats.tris); g.stats.ms = Math.round(performance.now() - t0);
  return g;
}
