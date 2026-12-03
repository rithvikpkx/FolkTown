// Shared helpers for the west Ag Mall hotspots (smith.js, biochem.js, hansen.js), team dorms-w. Lives in lib/ so the hotspot glob skips it.
// Built on the g5 kit (K = kit(id, mats)). pieceKit(K, pieces) gives a cover test (anything built against a face hides the wall and its
// openings below the neighbour's top), a flat-roofed brick piece builder with typed openings, and a window grid; site helpers draw walks,
// raised brick planters with limestone caps, hosta beds and the campus trees that a module's `clear` polygon removes.
import { DoubleSide } from 'three';
import { std } from './common.js';
import { canvasTex } from './g7-extras-kit.js';
import { SU, SV } from './alt-dorms-w-modern.js';

export { SU, SV };

// campus trees (data/campus.json, OSM natural=tree) around the west Ag Mall buildings; modules replant those inside their `clear`
export const AGW_TREES = [
  [-272.7, 381.0], [-188.3, 382.4], [-285.6, 414.5], [-276.5, 411.5], [-283.4, 425.5], [-283.3, 440.3], [-280.4, 461.9], [-268.7, 478.7], [-258.6, 477.8],
  [-277.6, 470.8], [-282.2, 480.7], [-286.8, 497.7], [-274.6, 506.3], [-269.3, 506.4], [-263.1, 506.7], [-255.7, 506.7], [-241.3, 516.7], [-236.1, 522.6],
  [-223.2, 523.5], [-203.2, 524.2], [-200.8, 532.1], [-193.6, 538.6], [-187.1, 533.8], [-194.4, 528.4], [-180.0, 526.7], [-184.6, 524.2], [-173.3, 518.5],
  [-173.3, 505.2], [-172.5, 498.5], [-174.2, 463.1], [-180.2, 459.9], [-175.8, 474.7], [-171.6, 474.9], [-171.3, 467.1], [-189.0, 439.1], [-192.1, 431.5],
  [-177.0, 438.8], [-183.1, 401.9], [-170.6, 394.6], [-185.9, 391.6], [-224.9, 393.8], [-227.1, 381.4], [-218.1, 382.5], [-238.2, 393.8], [-248.0, 393.9],
  [-241.7, 389.3], [-234.6, 389.4], [-241.4, 381.9], [-252.4, 381.0], [-199.4, 393.0], [-188.1, 417.1], [-176.7, 412.9], [-173.1, 420.1], [-185.5, 583.8],
  [-206.5, 581.4], [-215.1, 580.5], [-223.0, 581.2], [-235.6, 581.0], [-256.6, 524.8], [-283.5, 518.0], [-242.0, 501.7],
];

// distance from a point to a ring's edges
export const ringDist = (x, z, r) => { let d = 1e9; for (let i = 0; i < r.length; i++) { const [ax, az] = r[i], [bx, bz] = r[(i + 1) % r.length], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(x - ax - t * dx, z - az - t * dz)); } return d; };

// trees to replant: campus trees inside `clear`, not inside or within gap of any `avoid` ring, plus `extra` [[x,z,sp,scale]]
export function replant(K, clear, avoid = [], { gap = 2.5, drop = [], extra = [] } = {}) {
  const ok = ([x, z]) => K.inPoly(x, z, clear) && !avoid.some((r) => K.inPoly(x, z, r) || ringDist(x, z, r) < gap) && !drop.some(([a, b, rr]) => Math.hypot(x - a, z - b) < (rr ?? 1.5));
  return [...AGW_TREES.filter(ok), ...extra];
}

// pieces: [{ ring, top }] -- coverAt(face, s, self) is the highest neighbour top just outside the face at s
export function pieceKit(K, pieces) {
  const { B, F } = K;
  const coverAt = (f, s, self) => { let h = 0; const p = f.P(s, 0, 0.45); for (const pc of pieces) if (pc.ring !== self && K.inPoly(p[0], p[2], pc.ring)) h = Math.max(h, pc.top); return h; };
  // brick walls of a flat-roofed piece + openings from spec.ops(face, idx, cover) -> [{s0,y0,s1,y1,t}]
  // t: 'win' punched window | 'grid' gridded steel | 'panel' window with an upper insulated panel | 'door' glazed door | 'steel' steel door | 'dock' overhead door | 'louvre'
  const plain = (ring, top, roofY, spec = {}) => {
    const brick = B[spec.brick ?? 'brickN'], far = F[spec.far ?? 'farN'], fu = spec.fu ?? 3, fv = spec.fv ?? 4.2, rev = spec.reveal ?? brick, su = spec.su ?? SU, sv = spec.sv ?? SV;
    for (const [i, f] of K.ringFaces(ring, 0.3).entries()) {
      const c0 = coverAt(f, f.L / 2, ring); if (c0 >= top - 0.05) continue;
      const ops = (spec.ops?.(f, i, c0) ?? []).filter((o) => o.y0 >= c0 - 0.01);
      K.wall(brick, f, 0, c0 > 0 ? c0 - 0.1 : -0.5, f.L, top, ops.map((o) => [o.s0, o.y0, o.s1, o.y1]), su, sv);
      K.quad(far, f, 0, -0.5, f.L, top, 0, 1 / fu, 1 / fv);
      for (const o of ops) opening(f, o, rev);
      if (spec.band) K.blk(B.stone, f, -0.01, -0.5, f.L + 0.01, spec.band, 0, 0.04);
      if (spec.sillBand && c0 < spec.sillBand[0]) K.blk(B.stone, f, -0.01, spec.sillBand[0], f.L + 0.01, spec.sillBand[1], 0, 0.05);
      spec.extra?.(f, i, c0);
    }
    if (roofY !== null) K.flatRoof(ring, roofY, { ph: top - roofY, t: 0.3, cop: spec.cop ?? 'coping' });
  };
  const opening = (f, o, rev) => {
    const { s0, y0, s1, y1 } = o, w = s1 - s0;
    if (o.t === 'door') { K.win(f, s0, y0, s1, y1, { dep: o.dep ?? 0.15, reveal: B.coping, frame: B.bronze, fw: 0.08, cols: w > 1.4 ? 2 : 1, rows: [y1 - 0.55], tint: [0.12, 0.14, 0.15], blinds: 0 }); if (o.canopy) K.blk(B.coping, f, s0 - 0.6, y1 + 0.25, s1 + 0.6, y1 + 0.45, 0, o.canopy === true ? 1.6 : o.canopy); }
    else if (o.t === 'steel') { K.win(f, s0, y0, s1, y1, { dep: 0.1, reveal: B.coping, fw: 0, blinds: 0, tint: [0.3, 0.3, 0.3] }); K.quad(B[o.mat ?? 'steeldoor'], f, s0 + 0.03, y0, s1 - 0.03, y1 - 0.03, -0.08); if (o.canopy) K.blk(B.coping, f, s0 - 0.4, y1 + 0.2, s1 + 0.4, y1 + 0.4, 0, 1.2); }
    else if (o.t === 'dock') { K.win(f, s0, y0, s1, y1, { dep: 0.15, reveal: B.conc, fw: 0, blinds: 0, tint: [0.3, 0.3, 0.3] }); for (let y = y0; y < y1 - 0.05; y += 0.3) K.quad(B.dsash, f, s0, y, s1, Math.min(y1, y + 0.27), -0.12); }
    else if (o.t === 'louvre') { K.win(f, s0, y0, s1, y1, { dep: 0.08, reveal: B.coping, fw: 0, blinds: 0, tint: [0.2, 0.2, 0.2] }); for (let y = y0 + 0.02; y < y1 - 0.05; y += 0.12) K.blk(B.coping, f, s0, y, s1, y + 0.05, -0.08, -0.02); }
    else if (o.t === 'grid') K.win(f, s0, y0, s1, y1, { dep: 0.12, reveal: rev, frame: B.bronze, fw: 0.05, cols: Math.max(1, Math.round(w / (o.cw ?? 0.9))), rows: o.rows ?? [], tint: o.tint ?? [0.2, 0.24, 0.27], blinds: 0.25, flatFrame: true, sill: o.sill === false ? undefined : { buf: B.stone, h: 0.08, o: 0.05 } });
    else if (o.t === 'panel') { // window whose upper part has been infilled with a pale insulated panel (1950 wings today)
      const yp = y1 - (y1 - y0) * (o.pf ?? 0.42);
      K.win(f, s0, y0, s1, y1, { dep: 0.14, reveal: rev, frame: B.bronze, fw: 0.06, cols: o.cols ?? 2, rows: [yp], tint: [0.18, 0.22, 0.25], blinds: 0.3, flatFrame: true, sill: { buf: B.stone, h: 0.1, o: 0.06, ext: 0.08 } });
      K.quad(B[o.pmat ?? 'infill'], f, s0 + 0.06, yp + 0.03, s1 - 0.06, y1 - 0.06, -0.1);
    } else K.win(f, s0, y0, s1, y1, { dep: o.dep ?? 0.16, reveal: rev, frame: B.bronze, fw: 0.06, cols: o.cols ?? (w > 1.4 ? 2 : 1), rows: o.rows ?? [], tint: o.tint ?? [0.2, 0.24, 0.27], blinds: 0.4, flatFrame: true, sill: o.sill === false ? undefined : { buf: B.stone, h: 0.08, o: 0.05 } });
  };
  // n openings of width w at pitch, centred on the face (or from s0 to s1)
  const grid = (L, w, gap, y0, y1, t = 'win', margin = 0.9, extra = {}) => { const n = Math.max(0, Math.floor((L - 2 * margin + gap) / (w + gap))), st = L / 2 - (n * w + (n - 1) * gap) / 2, r = []; for (let i = 0; i < n; i++) r.push({ s0: st + i * (w + gap), y0, s1: st + i * (w + gap) + w, y1, t, ...extra }); return r; };
  return { coverAt, plain, opening, grid };
}

// raised brick planter / terrace wall: ring at height h with a limestone cap of width cap; top filled with `fill` (mulch, paving) slightly below the cap
export function planter(K, ring, h, { cap = 0.3, fill = 'mulch', brick = 'brick', drop = 0.08, walls = true, su = SU, sv = SV } = {}) {
  const { B } = K;
  if (walls) for (const f of K.ringFaces(ring, 0.05)) { K.wall(B[brick], f, 0, -0.3, f.L, h - 0.1, [], su, sv); K.blk(B.stone, f, -0.03, h - 0.1, f.L + 0.03, h, -cap, 0.03); }
  K.fillPoly(B[fill], K.offsetRing(ring, cap), h - drop, 0.5);
}

// hosta beds: rosettes of broad ovate leaves (cb211-0, cb69-0). One leaf card per leaf: a petiole rising from the crown, then the blade
// arching out and down. Leaf texture: heart-based ovate blade with a pale midrib and curved parallel veins, alpha cut-out; `margin` paints
// the cream edge of the variegated cultivars. Plain green, blue-green and variegated plants are mixed.
export function hostaTex({ base = [70, 112, 62], margin = null, seed = 5 } = {}) {
  return canvasTex(128, 256, (g, w, h) => {
    let z = seed; const R = () => ((z = (z * 16807) % 2147483647) / 2147483647);
    const lw = (v) => (v < 0.3 ? 0.035 : 0.035 + 0.43 * Math.pow(Math.sin(Math.PI * Math.min(1, (v - 0.3) / 0.7)), 0.75) * (v < 0.42 ? 0.8 + (v - 0.3) * 1.6 : 1)); // half-width (of w) at v (0 crown .. 1 tip)
    const leaf = (k, fill) => { g.beginPath(); for (let i = 0; i <= 40; i++) { const v = i / 40; g.lineTo(w / 2 - lw(v) * w * k, h * (1 - v)); } for (let i = 40; i >= 0; i--) { const v = i / 40; g.lineTo(w / 2 + lw(v) * w * k, h * (1 - v)); } g.closePath(); g.fillStyle = fill; g.fill(); };
    const c = (k) => `rgb(${base[0] * k | 0},${base[1] * k | 0},${base[2] * k | 0})`;
    if (margin) { leaf(1, margin); leaf(0.72, c(1)); } else leaf(1, c(1));
    for (let i = 0; i < 9; i++) { const vv = 0.36 + i * 0.07; for (const sd of [-1, 1]) { g.strokeStyle = 'rgba(20,40,20,.28)'; g.lineWidth = 2; g.beginPath(); g.moveTo(w / 2, h * (1 - vv)); g.quadraticCurveTo(w / 2 + sd * lw(vv + 0.08) * w * 0.7, h * (1 - vv - 0.08), w / 2 + sd * lw(vv + 0.2) * w * 0.55, h * (1 - Math.min(0.98, vv + 0.24))); g.stroke(); } }
    g.fillStyle = 'rgba(230,240,210,.45)'; g.fillRect(w / 2 - 2, h * 0.05, 4, h * 0.95); // midrib and petiole
    for (let i = 0; i < 70; i++) { g.fillStyle = R() < 0.5 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,240,.06)'; g.fillRect(w * (0.2 + R() * 0.6), h * (0.05 + R() * 0.6), 6, 3); }
  });
}
export function hostaMat(seed = 5, o = {}) { return std({ map: hostaTex({ seed, ...o }), alphaTest: 0.45, side: DoubleSide, roughness: 0.75 }); }
export function hostas(K, ring, { n = 12, y = 0, r = 0.5, h = 0.4, seed = 1, buf } = {}) {
  let s = seed * 9301 + 49297; const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const pts = []; for (let k = 0; k < n * 20 && pts.length < n; k++) { const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0); if (K.inPoly(x, z, ring) && ringDist(x, z, ring) > r * 0.8 && !pts.some(([a, b]) => Math.hypot(a - x, b - z) < r * 0.95)) pts.push([x, z]); }
  const bufs = buf ? [buf] : [K.B.hosta, K.B.hostaB, K.B.hostaV];
  for (const [x, z] of pts) {
    const b = bufs[Math.floor(rnd() * bufs.length)], rr = r * (0.8 + rnd() * 0.4), hh = h * (0.85 + rnd() * 0.3), nl = 17 + Math.floor(rnd() * 6), a0 = rnd() * 6.283;
    for (let i = 0; i < nl; i++) {
      const inner = i % 3 === 0, a = a0 + (i / nl) * 6.283 + (rnd() - 0.5) * 0.4, c = Math.cos(a), sn = Math.sin(a), L = rr * (inner ? 0.7 : 1) * (0.85 + rnd() * 0.3), W = L * 0.74;
      const px = -sn, pz = c, P0 = [x + c * 0.03, y + 0.03, z + sn * 0.03], P1 = [x + c * L * 0.38, y + hh * (inner ? 1.05 : 0.85), z + sn * L * 0.38], P2 = [x + c * L, y + hh * (inner ? 0.6 : 0.3), z + sn * L];
      const seg = (A, Bp, v0, v1, w0, w1) => b.q([A[0] - px * w0, A[1], A[2] - pz * w0], [A[0] + px * w0, A[1], A[2] + pz * w0], [Bp[0] + px * w1, Bp[1], Bp[2] + pz * w1], [Bp[0] - px * w1, Bp[1], Bp[2] - pz * w1], 1, 1, [[0, v0], [1, v0], [1, v1], [0, v1]]);
      seg(P0, P1, 0, 0.5, W / 2, W / 2); seg(P1, P2, 0.5, 1, W / 2, W / 2);
    }
  }
}

// concrete walk along a polyline, slightly above the terrain (width w)
export const walk = (K, pts, w = 2.2, y = 0.05) => K.ribbon(K.B.conc, pts, w, y, 0.3);
// precast concrete block bench (cb211-0), centre x,z, yaw a
export const blockBench = (K, x, z, a, len = 2.0) => K.obox(K.B.precastB, x, z, a, len / 2, 0.3, 0, 0.46);
// grey campus waste bin with a domed lid
export const bin = (K, x, z) => { K.cyl(K.B.dark, x, z, 0.32, 0, 0.92, 10, 0.29); K.cyl(K.B.dark, x, z, 0.34, 0.92, 1.05, 10, 0.18); };

// mortar-joint-free bronze/brown metal panel material and pale infill panel
export const agwMats = () => ({
  bronze: std({ color: 0x3a3029, roughness: 0.45, metalness: 0.55 }),
  infill: std({ color: 0xd9d6cc, roughness: 0.7 }),
  steeldoor: std({ color: 0x5b4b3e, roughness: 0.6, metalness: 0.3 }),
  dsash: std({ color: 0xd8d4c8, roughness: 0.6 }),
  soffit: std({ color: 0x5a4a3c, roughness: 0.75 }), fascia: std({ color: 0x47392d, roughness: 0.65 }),
  precastB: std({ color: 0xb4b0a6, roughness: 0.95 }),
  membrane: std({ color: 0xa8a7a2, roughness: 0.95 }), // weathered grey membrane (ortho), not the kit's near-white
  unit: std({ color: 0x9da09e, roughness: 0.6, metalness: 0.2 }), // rooftop air handlers
  hosta: hostaMat(5, { base: [66, 108, 56] }), // plain green
  hostaB: hostaMat(9, { base: [74, 104, 92] }), // blue-green
  hostaV: hostaMat(13, { base: [62, 104, 52], margin: 'rgb(196,198,150)' }), // cream-edged
});
