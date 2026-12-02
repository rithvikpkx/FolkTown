// Purdue University Airport (KLAF) air traffic control tower (team alt/airport): the white square precast shaft with its
// catwalk, the octagonal cab (outward-raked dark glazing, white fascia, roof rail, antenna masts), the single-storey
// base building (flat-roofed link round the shaft plus the hip-roofed block set at 45 deg, front gable on the apron
// side, lap siding, dark shingles) and its staff lot to the north-west.
// Note: the 1940s cab that once sat on the historic terminal no longer exists; this is the tower that stands today.
// References: reference/alt/airport-tower/* (tower-and-hangar-2018, tower-dusk-with-archer, tower-and-p-hangar-*),
// IGIO 2023 ortho (cab, roof plan, lot), OSM way/301915047 (base building footprint).
import { Group, MeshStandardMaterial } from 'three';
import { rng } from './lib/common.js';
import { GB, Surf, col, cTex, footing, instances, maskPaved, pump, terrainOf } from './lib/alt-airport-kit.js';
import { frame, polyFrames, qn, sash, wallHoles, wbox } from './lib/alt-airport-arch.js';
import { CAR_COLOURS, carGeometry, lotLight, materials, stallRow, stripe, yielder } from './lib/alt-airport-site.js';

const ID = 'airport-tower';
// shaft (axis-aligned, inside the OSM link block), hip block corners a,b,c,d (45 deg), link polygon
const SC = [-1629.9, 1392.0], SH = 3.4, TOPS = 14.2;
const HA = [-1648.6, 1399.2], HB = [-1639.5, 1408.0], HC = [-1629.3, 1397.6], HD = [-1638.4, 1388.8];
const LINK = [HD, [-1635.4, 1385.8], [-1625.6, 1386.6], [-1626.5, 1397.8], HC];
const LOT = { o: [-1649, 1376], g: [Math.SQRT1_2, Math.SQRT1_2], h: [Math.SQRT1_2, -Math.SQRT1_2], G: 12, H: 11 };
const CLEAR = [[HA, HB, HC, [-1626.5, 1397.8], [-1625.6, 1386.6], [-1635.4, 1385.8]], [-12.5, 12.5].flatMap((gg, i) => (i ? [11.5, -11.5] : [-11.5, 11.5]).map((hh) => [LOT.o[0] + LOT.g[0] * gg + LOT.h[0] * hh, LOT.o[1] + LOT.g[1] * gg + LOT.h[1] * hh]))];

export const lod = { defer: true, centre: [-1636, 1392], radius: 45, hide: 1400, replaces: ['way/301915047'], clear: CLEAR };

const WH = col(0xeeece6), WH2 = col(0xdedcd5), DK = col(0x17191b), RAIL = col(0xd8d8d4), SID = col(0xffffff), TRIM = col(0xf4f4ee);
const SHING = col(0xffffff), CONC = col(0xbdb8ad), MAST = col(0xa6a8aa);

/** precast panels: 512 px = 6 m; vertical joints every 1.5 m, horizontal every 3 m */
function panelTex() {
  return cTex(512, 512, (cx, w, h) => {
    cx.fillStyle = '#efeee9'; cx.fillRect(0, 0, w, h);
    const R = rng(5);
    for (let i = 0; i < 3000; i++) { cx.globalAlpha = 0.12 * R(); cx.fillStyle = R() < 0.5 ? '#c9c7c0' : '#ffffff'; cx.fillRect(R() * w, R() * h, 2, 2); }
    cx.globalAlpha = 1;
    for (let k = 0; k < 2; k++) { const g = cx.createLinearGradient(0, k * 256, 0, k * 256 + 256); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(90,85,75,0.07)'); cx.fillStyle = g; cx.fillRect(0, k * 256, w, 256); }
    cx.fillStyle = 'rgba(120,118,112,0.6)'; for (let x = 0; x < w; x += 128) cx.fillRect(x, 0, 2, h); for (let y = 0; y < h; y += 256) cx.fillRect(0, y, w, 2);
  }, { repeat: true });
}
/** lap siding: 256 px = 2 m wide, 10 boards of 0.2 m */
function sidingTex() {
  return cTex(256, 256, (cx, w, h) => {
    for (let k = 0; k < 10; k++) { const g = cx.createLinearGradient(0, k * 25.6, 0, k * 25.6 + 25.6); g.addColorStop(0, '#d9d6cc'); g.addColorStop(0.15, '#efece4'); g.addColorStop(1, '#e6e3da'); cx.fillStyle = g; cx.fillRect(0, k * 25.6, w, 25.6); cx.fillStyle = 'rgba(80,78,70,0.45)'; cx.fillRect(0, k * 25.6, w, 1.5); }
  }, { repeat: true });
}
/** architectural shingles: 256 px = 3 m, 0.25 m courses */
function shingleTex() {
  return cTex(256, 256, (cx, w, h) => {
    cx.fillStyle = '#3e4043'; cx.fillRect(0, 0, w, h);
    const R = rng(17), ch = h / 12;
    for (let r = 0; r < 12; r++) {
      let x = -R() * 30;
      while (x < w) { const tw = 14 + R() * 22, v = 46 + R() * 26; cx.fillStyle = `rgb(${v},${v + 1},${v + 4})`; cx.fillRect(x, r * ch, tw - 1.5, ch - 2); x += tw; }
      cx.fillStyle = 'rgba(10,10,12,0.55)'; cx.fillRect(0, r * ch + ch - 3, w, 3);
    }
  }, { repeat: true });
}

export async function build(G, zone) {
  const { T, h } = terrainOf(G), y = yielder();
  maskPaved(zone, CLEAR, 0); // no grass blades through the tower base and lot
  const group = new Group(); group.name = ID;
  const S = new Surf(h, -1690, 1340, 80, 80, 3);
  const M = materials({ glass: { color: 0x4b5860, lit: 0.25, seed: 9 } });
  const panelMat = new MeshStandardMaterial({ map: panelTex(), vertexColors: true, roughness: 0.78 });
  const sidMat = new MeshStandardMaterial({ map: sidingTex(), vertexColors: true, roughness: 0.8 });
  const shMat = new MeshStandardMaterial({ map: shingleTex(), vertexColors: true, roughness: 0.92 });
  const cabGlass = new MeshStandardMaterial({ color: 0x1b2328, roughness: 0.08, metalness: 0.85 });
  const PN = new GB({ uv: true }), V = new GB(), MT = new GB(), SD = new GB({ uv: true }), SHG = new GB({ uv: true }), GL = new GB({ color: false }), CG = new GB({ color: false }), GR = new GB({ uv: true }), PT = new GB();

  // ---------- base levels ----------
  const allPoly = [HA, HB, HC, [-1626.5, 1397.8], [-1625.6, 1386.6], [-1635.4, 1385.8]];
  const tb = footing(T, h, allPoly).base + 0.05, Y = (v) => tb + v;

  // ================= shaft =================
  const sx0 = SC[0] - SH, sx1 = SC[0] + SH, sz0 = SC[1] - SH, sz1 = SC[1] + SH;
  const SF = { S: frame([sx1, sz1], [sx0, sz1]), N: frame([sx0, sz0], [sx1, sz0]), E: frame([sx1, sz0], [sx1, sz1]), W: frame([sx0, sz1], [sx0, sz0]) };
  const stairWin = []; for (let k = 0; k < 4; k++) stairWin.push({ u0: SH - 0.35, u1: SH + 0.35, v0: Y(5.2 + k * 2.6), v1: Y(6.3 + k * 2.6) });
  for (const k of ['S', 'N', 'E', 'W']) {
    const holes = k === 'W' ? stairWin : k === 'S' ? [{ u0: 2.6, u1: 3.6, v0: Y(3.9), v1: Y(6.1) }] : [];
    wallHoles(PN, SF[k], 0, 2 * SH, Y(3.9), Y(TOPS), holes, { color: col(0xffffff), su: 1 / 6, sv: 1 / 6, reveal: 0.15 });
    for (const o of holes) sash(V, GL, SF[k], o, { dep: 0.15, bar: 0.04, fc: col(0x9a9c9e), cols: 1 });
    // corner reveal + top band
    wbox(V, SF[k], -0.02, 0.18, Y(3.9), Y(TOPS), -0.02, 0.04, WH2, { top: false });
    wbox(V, SF[k], -0.05, 2 * SH + 0.05, Y(TOPS - 0.55), Y(TOPS), 0, 0.06, WH, {});
  }
  // floodlight on the apron face + a beacon/obstruction light on the roof rail later
  wbox(MT, SF.E, SH - 0.2, SH + 0.2, Y(11.0), Y(11.35), 0, 0.45, col(0x3a3c3e), { bottom: true });
  await y();

  // ================= catwalk, cab, roof =================
  const yc = Y(TOPS), CW = SH + 1.0;
  V.box(SC[0], SC[1], CW, CW, 0, yc, yc + 0.25, WH, { bottom: true });
  for (const k of ['S', 'N', 'E', 'W']) {
    const F = SF[k], u0 = -1.0, u1 = 2 * SH + 1.0, d = 0.95, yr = yc + 0.25;
    for (let u = u0; u <= u1 + 1e-3; u += (u1 - u0) / 7) MT.tube(F.P(u, yr, d), F.P(u, yr + 1.1, d), 0.03, 4, RAIL);
    for (const hh of [1.1, 0.55]) MT.tube(F.P(u0, yr + hh, d), F.P(u1, yr + hh, d), hh > 1 ? 0.035 : 0.02, 4, RAIL);
    MT.tube(F.P(u0, yr + 0.1, d), F.P(u1, yr + 0.1, d), 0.015, 3, RAIL);
  }
  // octagon helper: apothem a -> vertex k (flat faces facing the axes)
  const oct = (a, k) => { const R0 = a / Math.cos(Math.PI / 8), t = Math.PI / 8 + (k * Math.PI) / 4; return [SC[0] + Math.cos(t) * R0, SC[1] + Math.sin(t) * R0]; };
  const ring = (gb, a0, a1, y0, y1, c, glass = false) => {
    for (let k = 0; k < 8; k++) {
      const p0 = oct(a0, k), p1 = oct(a0, k + 1), q0 = oct(a1, k), q1 = oct(a1, k + 1), t = Math.PI / 8 + ((k + 0.5) * Math.PI) / 4;
      qn(gb, [p0[0], y0, p0[1]], [p1[0], y0, p1[1]], [q1[0], y1, q1[1]], [q0[0], y1, q0[1]], [Math.cos(t), 0, Math.sin(t)], glass ? null : c);
    }
  };
  const cap = (gb, a, yy, c, up = true) => { const C = [SC[0], yy, SC[1]]; for (let k = 0; k < 8; k++) { const p0 = oct(a, k), p1 = oct(a, k + 1); const A = [p0[0], yy, p0[1]], B = [p1[0], yy, p1[1]]; if (up) gb.tri(C, B, A, c); else gb.tri(C, A, B, c); } };
  const y0c = yc + 0.25, gb0 = y0c + 0.6, gb1 = gb0 + 3.0, f0 = gb1, f1 = f0 + 1.15;
  ring(V, SH - 0.1, SH - 0.1, y0c, gb0, WH); // sill wall
  ring(CG, SH - 0.1, SH + 0.45, gb0, gb1, null, true); // raked glazing
  for (let k = 0; k < 8; k++) { const p = oct(SH - 0.1, k), q = oct(SH + 0.45, k); MT.tube([p[0], gb0, p[1]], [q[0], gb1, q[1]], 0.07, 4, DK); }
  ring(MT, SH - 0.06, SH + 0.41, gb0 + 0.02, gb0 + 0.14, DK); // bottom glazing bar
  ring(V, SH + 0.55, SH + 0.55, f0, f1, WH); // fascia
  ring(V, SH + 0.56, SH + 0.56, f0, f0 + 0.12, DK); // drip line
  cap(V, SH + 0.55, f0, col(0x9a9c9e), false); // soffit
  cap(V, SH + 0.55, f1, col(0xc9c8c2)); // roof
  // roof rail, mechanical box, masts, radome
  for (let k = 0; k < 8; k++) { const p0 = oct(SH + 0.3, k), p1 = oct(SH + 0.3, k + 1); MT.tube([p0[0], f1, p0[1]], [p0[0], f1 + 1.0, p0[1]], 0.03, 4, RAIL); MT.tube([p0[0], f1 + 1.0, p0[1]], [p1[0], f1 + 1.0, p1[1]], 0.03, 4, RAIL); MT.tube([p0[0], f1 + 0.5, p0[1]], [p1[0], f1 + 0.5, p1[1]], 0.018, 3, RAIL); }
  V.box(SC[0] - 0.6, SC[1] + 0.4, 1.2, 0.9, 0, f1, f1 + 1.4, col(0xe2e1dc));
  for (const [dx, dz, ht] of [[2.6, 2.2, 3.6], [-2.4, 2.6, 2.6], [2.8, -2.0, 3.0], [-2.7, -2.4, 4.1], [0.9, -3.0, 2.2]]) { MT.tube([SC[0] + dx, f1, SC[1] + dz], [SC[0] + dx, f1 + ht, SC[1] + dz], 0.035, 4, MAST); MT.tube([SC[0] + dx - 0.25, f1 + ht - 0.35, SC[1] + dz], [SC[0] + dx + 0.25, f1 + ht - 0.35, SC[1] + dz], 0.012, 3, MAST); }
  V.cyl(SC[0] + 1.2, SC[1] - 1.2, 0.35, f1, f1 + 0.9, 8, col(0xf0f0ec)); V.cyl(SC[0] + 1.2, SC[1] - 1.2, 0.35, f1 + 0.9, f1 + 1.15, 8, col(0xf0f0ec), { r1: 0.12 });
  V.cyl(SC[0] - 2.7, SC[1] - 2.4, 0.08, f1 + 4.1, f1 + 4.3, 6, col(0xc0201a)); // obstruction light
  await y();

  // ================= base building =================
  // link (flat roof, siding, parapet) round the shaft foot
  const LF = polyFrames(LINK), LH = 3.9;
  const linkWin = { 1: [[2.0, 3.6], [5.4, 7.0]], 2: [[2.5, 4.5], [7.0, 9.0]] };
  LF.forEach((F, i) => {
    const wins = (linkWin[i] || []).map(([a, b]) => ({ u0: a, u1: b, v0: Y(0.95), v1: Y(2.3) }));
    const doors = i === 2 ? [{ u0: 5.2, u1: 6.2, v0: Y(0), v1: Y(2.2) }] : [];
    wallHoles(SD, F, 0, F.L, Y(-1.2), Y(LH), [...wins, ...doors], { color: SID, su: 1 / 2, sv: 1 / 2, reveal: 0.12 });
    for (const o of wins) { sash(V, GL, F, o, { dep: 0.12, bar: 0.05, fc: TRIM, cols: 2 }); wbox(V, F, o.u0 - 0.1, o.u1 + 0.1, o.v0 - 0.08, o.v0, -0.02, 0.06, TRIM, {}); }
    for (const o of doors) { wbox(V, F, o.u0, o.u1, o.v0, o.v1, -0.14, -0.1, col(0x6e7276), { sides: false, top: false }); wbox(V, F, o.u0 - 0.6, o.u1 + 0.6, Y(2.6), Y(2.75), 0, 1.3, WH2, { bottom: true }); wbox(MT, F, (o.u0 + o.u1) / 2 - 0.15, (o.u0 + o.u1) / 2 + 0.15, Y(2.35), Y(2.55), 0, 0.2, col(0x2a2a2a), {}); }
    wbox(V, F, -0.05, F.L + 0.05, Y(-1.2), Y(0.25), -0.02, 0.04, CONC, {});
    wbox(MT, F, -0.08, F.L + 0.08, Y(LH), Y(LH + 0.25), -0.25, 0.08, col(0xe8e8e4), {});
  });
  for (let i = 1; i + 1 < LINK.length; i++) { const p = LINK[0], q = LINK[i], r = LINK[i + 1]; qn(V, [p[0], Y(LH + 0.05), p[1]], [q[0], Y(LH + 0.05), q[1]], [r[0], Y(LH + 0.05), r[1]], [r[0], Y(LH + 0.05), r[1]], [0, 1, 0], col(0x8e8f8c)); }
  V.box(-1628, 1388.5, 1.0, 0.7, 0, Y(LH + 0.05), Y(LH + 1.0), col(0xcfcfca)); // RTU
  // hip block: frames on a,b,c,d
  const HF = polyFrames([HA, HB, HC, HD]), EH = 3.2;
  const hipWins = (F) => { const out = []; const n = Math.max(1, Math.floor((F.L - 2) / 3.2)); for (let k = 0; k < n; k++) { const u = 1.0 + ((F.L - 2) * (k + 0.5)) / n; out.push({ u0: u - 0.55, u1: u + 0.55, v0: Y(0.9), v1: Y(2.35) }); } return out; };
  HF.forEach((F, i) => {
    let holes = hipWins(F);
    if (Math.abs(F.L - 12.66) < 0.5 && F.N[0] > 0.3) holes = holes.filter((o) => Math.abs((o.u0 + o.u1) / 2 - F.L / 2) > 3.4); // gable wing covers the middle
    if (i === 0) holes = [...holes.slice(0, 1), { u0: F.L / 2 - 0.5, u1: F.L / 2 + 0.5, v0: Y(0), v1: Y(2.2), door: true }, ...holes.slice(-1)];
    wallHoles(SD, F, 0, F.L, Y(-1.2), Y(EH), holes, { color: SID, su: 1 / 2, sv: 1 / 2, reveal: 0.12 });
    for (const o of holes) {
      if (o.door) { wbox(V, F, o.u0, o.u1, o.v0, o.v1, -0.14, -0.1, col(0x5a5e62), { sides: false, top: false }); continue; }
      sash(V, GL, F, o, { dep: 0.12, bar: 0.04, fc: TRIM, cols: 2, tr: [o.v0 + (o.v1 - o.v0) * 0.5] });
      for (const s of [-1, 1]) wbox(V, F, s < 0 ? o.u0 - 0.42 : o.u1 + 0.02, s < 0 ? o.u0 - 0.02 : o.u1 + 0.42, o.v0, o.v1, 0, 0.05, col(0x3c4046), {}); // shutters
    }
    wbox(V, F, -0.05, F.L + 0.05, Y(-1.2), Y(0.25), -0.02, 0.04, CONC, {});
    wbox(V, F, -0.02, 0.14, Y(0), Y(EH), 0, 0.06, TRIM, { top: false });
    wbox(V, F, F.L - 0.14, F.L + 0.02, Y(0), Y(EH), 0, 0.06, TRIM, { top: false });
  });
  // hip roof over a,b,c,d (long axis b->c)
  const hipRoof = (A, B, Cc, D, ye, rise, ov) => {
    const e = [Cc[0] - B[0], Cc[1] - B[1]], L = Math.hypot(...e), f = [B[0] - A[0], B[1] - A[1]], W = Math.hypot(...f);
    const eu = [e[0] / L, e[1] / L], fu = [f[0] / W, f[1] / W], ctr = [(A[0] + Cc[0]) / 2, (A[1] + Cc[1]) / 2];
    const P = (u, w, yy) => [ctr[0] + eu[0] * u + fu[0] * w, yy, ctr[1] + eu[1] * u + fu[1] * w];
    const a = L / 2 + ov, b = W / 2 + ov, r = Math.max(0, L / 2 - W / 2), yE = ye - (ov * rise) / (W / 2), yR = ye + rise, sl = Math.hypot(b, yR - yE);
    const fN = (s) => [fu[0] * s, 0.8, fu[1] * s], eN = (s) => [eu[0] * s, 0.8, eu[1] * s];
    for (const s of [1, -1]) {
      qn(SHG, P(-a, s * b, yE), P(a, s * b, yE), P(r, 0, yR), P(-r, 0, yR), fN(s), SHING, [[-a / 3, 0], [a / 3, 0], [r / 3, sl / 3], [-r / 3, sl / 3]]);
      const t0 = P(s * a, -b, yE), t1 = P(s * a, b, yE), t2 = P(s * r, 0, yR);
      const n = eN(s), ux = t1[0] - t0[0], uz = t1[2] - t0[2], vx = t2[0] - t0[0], vy = t2[1] - t0[1], vz = t2[2] - t0[2];
      const cx = (t1[1] - t0[1]) * vz - uz * vy, cz = ux * vy - (t1[1] - t0[1]) * vx;
      if (cx * n[0] + cz * n[2] >= 0) SHG.tri(t0, t1, t2, SHING, [-b / 3, 0], [b / 3, 0], [0, sl / 3]); else SHG.tri(t0, t2, t1, SHING, [-b / 3, 0], [0, sl / 3], [b / 3, 0]);
      // ridge / hip caps
      MT.tube(P(s * r, 0, yR + 0.04), P(s * a, b, yE + 0.04), 0.07, 3, col(0x2d2f31)); MT.tube(P(s * r, 0, yR + 0.04), P(s * a, -b, yE + 0.04), 0.07, 3, col(0x2d2f31));
      // fascia boards + soffit
      qn(V, P(-a, s * b, yE - 0.22), P(a, s * b, yE - 0.22), P(a, s * b, yE), P(-a, s * b, yE), fN(s).map((v, i) => (i === 1 ? 0 : v)), TRIM);
      qn(V, P(s * a, -b, yE - 0.22), P(s * a, b, yE - 0.22), P(s * a, b, yE), P(s * a, -b, yE), eN(s).map((v, i) => (i === 1 ? 0 : v)), TRIM);
    }
    MT.tube(P(-r, 0, yR + 0.05), P(r, 0, yR + 0.05), 0.08, 4, col(0x2d2f31));
    qn(V, P(-a, -b, yE - 0.2), P(a, -b, yE - 0.2), P(a, b, yE - 0.2), P(-a, b, yE - 0.2), [0, -1, 0], col(0xe6e4dc));
    return { P, eu, fu, ctr, L, W };
  };
  const hr = hipRoof(HA, HB, HC, HD, Y(EH), 3.1, 0.45);
  // front gable wing on the apron (south-east) face b->c: 6.2 m wide, 3.2 m deep
  {
    const F = HF.find((q) => q.N[0] > 0.3 && q.N[2] > 0.3) || HF[1], gw = 3.1, gd = 3.2, um = F.L / 2;
    const P = (u, yy, d) => F.P(um + u, yy, d);
    const wl = frame(F.P(um - gw, 0, 0).filter((_, i) => i !== 1), F.P(um - gw, 0, gd).filter((_, i) => i !== 1));
    const wr = frame(F.P(um + gw, 0, gd).filter((_, i) => i !== 1), F.P(um + gw, 0, 0).filter((_, i) => i !== 1));
    const wf = frame(F.P(um - gw, 0, gd).filter((_, i) => i !== 1), F.P(um + gw, 0, gd).filter((_, i) => i !== 1));
    // make the wall frames face out of the wing
    const out = (fr, ref) => (fr.N[0] * ref[0] + fr.N[2] * ref[2] >= 0 ? fr : frame(fr.B, fr.A));
    const FW = out(wf, F.N), FL = out(wl, [-F.T[0], 0, -F.T[2]]), FR = out(wr, F.T);
    const door = { u0: gw - 0.9, u1: gw + 0.9, v0: Y(0), v1: Y(2.3) };
    wallHoles(SD, FW, 0, 2 * gw, Y(-1.2), Y(EH), [door], { color: SID, su: 1 / 2, sv: 1 / 2, reveal: 0.15 });
    sash(V, GL, FW, door, { dep: 0.15, bar: 0.06, fc: col(0x2a2c2e), cols: 2, tr: [Y(2.0)] });
    for (const Fr of [FL, FR]) { wallHoles(SD, Fr, 0, gd, Y(-1.2), Y(EH), [], { color: SID, su: 1 / 2, sv: 1 / 2 }); wbox(V, Fr, -0.05, gd + 0.05, Y(-1.2), Y(0.25), -0.02, 0.04, CONC, {}); }
    wbox(V, FW, -0.05, 2 * gw + 0.05, Y(-1.2), Y(0.25), -0.02, 0.04, CONC, {});
    // gable triangle + roof (ridge along the wing depth, pitch matches the hip)
    const ov = 0.35, rise = 2.6, yE = Y(EH), yR = yE + rise;
    const gt = [P(-gw, yE, gd), P(gw, yE, gd), P(0, yR, gd)];
    const cr = (a, b, c) => [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), 0, (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
    { const n = cr(...gt); if (n[0] * F.N[0] + n[2] * F.N[2] >= 0) SD.tri(gt[0], gt[1], gt[2], SID, [0, yE / 2], [gw, yE / 2], [gw / 2, yR / 2]); else SD.tri(gt[0], gt[2], gt[1], SID, [0, yE / 2], [gw / 2, yR / 2], [gw, yE / 2]); }
    for (const s of [-1, 1]) {
      const sl = Math.hypot(gw + ov, rise + (ov * rise) / gw);
      qn(SHG, P(s * (gw + ov), yE - (ov * rise) / gw, gd + ov), P(s * (gw + ov), yE - (ov * rise) / gw, -0.5), P(0, yR, -0.5), P(0, yR, gd + ov), [F.T[0] * s, 0.8, F.T[2] * s], SHING, [[0, 0], [(gd + ov + 0.5) / 3, 0], [(gd + ov + 0.5) / 3, sl / 3], [0, sl / 3]]);
      MT.tube(P(s * (gw + ov), yE - (ov * rise) / gw + 0.03, gd + ov + 0.02), P(0, yR + 0.03, gd + ov + 0.02), 0.06, 3, TRIM);
    }
    MT.tube(P(0, yR + 0.05, -0.5), P(0, yR + 0.05, gd + ov), 0.08, 4, col(0x2d2f31));
    // wall lights either side of the door (warm, as in the dusk photo)
    for (const u of [gw - 1.3, gw + 1.3]) wbox(V, FW, u - 0.1, u + 0.1, Y(2.4), Y(2.7), 0, 0.15, col(0xfff1cf), {});
  }
  void hr;
  await y();

  // ================= lot (north-west), walk to the door =================
  const L = LOT, at = (gg, hh) => [L.o[0] + L.g[0] * gg + L.h[0] * hh, L.o[1] + L.g[1] * gg + L.h[1] * hh];
  for (let k = 0; k < 4; k++) { const h0 = -L.H + ((2 * L.H) * (k + 0.5)) / 4; stripe(GR, S, at(-L.G, h0), at(L.G, h0), (2 * L.H) / 4 + 0.02, 0.07, col(0x8d8c88)); }
  stripe(GR, S, at(-L.G - 18, -2), at(-L.G, -2), 6.5, 0.06, col(0x8d8c88)); // drive out to the service road
  stripe(GR, S, at(L.G - 0.3, -L.H), at(L.G - 0.3, L.H), 0.25, 0.2, col(0xd2cfc6)); // curb
  const R = rng(83), cars = [];
  const park = (list, p) => { for (const s of list) if (R() < p) cars.push({ ...s, c: CAR_COLOURS[(R() * CAR_COLOURS.length) | 0], suv: R() < 0.45, flip: R() < 0.2 }); };
  park(stallRow(PT, S, at(L.G - 0.4, -L.H + 1), L.h, 7, 2.75, 5.4, -1, 0.08), 0.7);
  park(stallRow(PT, S, at(-L.G + 0.4, -L.H + 1), L.h, 7, 2.75, 5.4, 1, 0.08), 0.45);
  for (const suv of [false, true]) {
    const list = cars.filter((c) => c.suv === suv).map((c) => ({ p: [c.x, S.at(c.x, c.z) + 0.07, c.z], yaw: c.yaw + (c.flip ? Math.PI : 0), c: c.c }));
    if (list.length) group.add(instances(carGeometry(suv), M.vc, list, { colors: true, cast: true }));
  }
  for (const hh of [-6, 6]) { const p = at(0, hh); lotLight(V, p[0], S.at(p[0], p[1]), p[1], 8, Math.PI / 4, true); }
  // concrete walk from the lot to the north-west door and an apron-side pad at the gable door
  { const F = HF[0], m = F.P(F.L / 2, 0, 0); stripe(GR, S, [m[0], m[2]], [m[0] - L.g[0] * 4.5, m[2] - L.g[1] * 4.5], 1.8, 0.12, col(0xd8d5cc)); }
  await y();

  // ================= far LOD =================
  const FAR = new GB();
  FAR.box(SC[0], SC[1], SH, SH, 0, Y(-1), yc + 0.25, col(0xd8d6d0));
  FAR.cyl(SC[0], SC[1], SH + 0.3, gb0, gb1, 8, col(0x1b1e21), { r1: SH + 0.7 });
  FAR.cyl(SC[0], SC[1], SH + 0.75, f0, f1, 8, col(0xd8d6d0));
  FAR.box(SC[0], SC[1], SH - 0.2, SH - 0.2, 0, y0c, gb0, col(0xd8d6d0));
  FAR.box(SC[0] + 0.9, SC[1] - 3.0, 0.08, 0.08, 0, f1, f1 + 3.5, col(0x8a8c8e));
  FAR.box(hr.ctr[0], hr.ctr[1], hr.L / 2, hr.W / 2, Math.atan2(hr.eu[1], hr.eu[0]), Y(-1), Y(EH), col(0xcfccc4));
  FAR.box(hr.ctr[0], hr.ctr[1], hr.L / 2 - hr.W / 4, hr.W / 4, Math.atan2(hr.eu[1], hr.eu[0]), Y(EH), Y(EH + 1.8), col(0x3c3e41));
  FAR.box(-1630.5, 1391.8, 4.6, 5.8, 0, Y(-1), Y(LH + 0.2), col(0xcfccc4));
  const far = FAR.mesh(M.vc, { cast: false }); far.visible = false;

  // ================= assemble =================
  const near = new Group(); near.name = ID + '-near';
  const add = (gb, mat, o) => { if (gb.n) near.add(gb.mesh(mat, o)); };
  add(PN, panelMat); add(V, M.vc); add(MT, M.met); add(SD, sidMat); add(SHG, shMat); add(GL, M.glass, { cast: false }); add(CG, cabGlass, { cast: false });
  add(GR, M.ground, { cast: false }); add(PT, M.paint, { cast: false });
  group.children.filter((c) => c.isInstancedMesh).forEach((c) => near.add(c));
  group.add(near, far);
  group.add(pump((cam) => { const d = Math.hypot(cam.position.x - SC[0], cam.position.z - SC[1]); const n = d < 280; if (near.visible !== n) { near.visible = n; far.visible = !n; } }));

  const sum = (o) => { let t = 0; o.traverse((m) => { if (m.isMesh && m.geometry.attributes.position) t += ((m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3) * (m.isInstancedMesh ? m.count : 1); }); return Math.round(t); };
  const stats = { tris: sum(near), trisFar: sum(far), draws: near.children.length, cars: cars.length };
  const solids = [[[sx0, sz0], [sx1, sz0], [sx1, sz1], [sx0, sz1]], LINK, [HA, HB, HC, HD]];
  return { id: ID, group, solids, replaces: lod.replaces, stats, terrainAware: true, clear: CLEAR, view: { x: -1585, z: 1345, yaw: 2.4 } };
}
