// Elliott Hall of Music: lazy interior (academic-core alt team, interiors phase, 5 Dec 2026).
// Plan in the hall's local frame (hotspots/elliott.js: x 0..58.6 NW -> SE, z 0..56.4 NE -> SW, the lobby drum on z > 56.4,
// origin O, yaw TH; the interior kit's toW with the same origin/yaw is elliott.js W()).
//   Foyer (ring, floor 0.76): terrazzo with brass inlay rings and a star under the rotunda; plaster walls over a walnut
//     wainscot with a brass cap and picture rail; cove strip under a 5.9 m plaster ceiling with round downlights; twelve
//     plaster columns with gilt capitals carry the drum; box-office counters at the two ends of the crossover.
//   Rotunda (drum R 13.5): fluted pilasters, gilt cornice, a shallow coffered half-dome (ribs) to 14.9 with a lit oculus and
//     an Art Deco lantern; the back of the drum is the flat face of the stage-house box.
//   Partition (z 55.9..56.4): three 2.4 x 2.6 m doors from the crossover into the back of the house.
//   House (58 x 44 m): carpeted rear promenade (0.76) over a gently raked orchestra (28 rows, 0.024 m risers, four
//     aisles), near-black walls with cream fluted pilasters on a walnut wainscot, red EXIT signs, a dark ceiling with
//     transverse beams and blue lenses, a blue cove; seats in two tones on alternate rows with dark back shells and amber
//     aisle step lights; a deep balcony (reached by a stair up the west side aisle) over the back third, its fascia bowed 1.8 m
//     towards the stage. Lighting: dim cool house, a blue wash on the proscenium, a warm-pink stage.
//   Stage (deck 1.2): proscenium 30 x 12.3 m with a gilt frame, red velour legs and valance, a band set-up (chairs + stands
//     on arcs, podium), black stage house; stairs from the orchestra at both ends of the apron.
// References: reference/alt/elliott/interior/elliott-concert-interior.jpg (house, balcony, ceiling), the team notes
// docs/alt/academic-core/elliott.md (interior section). Colliders come from a dry pass of the same plan (elliott.js).
import { AdditiveBlending, DoubleSide, MeshBasicMaterial } from 'three';
import { std, fillPoly } from './common.js';
import { T, cv, ctex, hasDOM } from './g3-southwest-kit.js';

const D2R = Math.PI / 180;
const DC = [29.1, 66.4];
const arcP = (r, deg) => [DC[0] + r * Math.sin(deg * D2R), DC[1] + r * Math.cos(deg * D2R)];
const arc = (r, step = 7.5) => { const p = []; for (let a = -90; a <= 90 + 1e-6; a += step) p.push(arcP(r, a)); return p; };
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

// elevations (local, module base 0)
export const EI = {
  FOY: 0.76, FCEIL: 5.9, DRUM: 13.5, CORN: 12.9, DOME: 14.9, OCU: 1.8,
  HALL0: 0.1, HCEIL: 16.4, STAGE: 1.2, BALC: 6.2,
  PART: 56.15, DOORS: [17.0, 29.1, 41.2], DOOR_W: 2.4, DOOR_TOP: 3.36,
  AISLES: [0.7, 19.0, 37.8, 56.1], SEAT_X0: 0.9, SEAT_X1: 57.7, SEAT_Z0: 20, SEAT_Z1: 46.6,
};
// dome soffit height at distance d from the drum axis (quarter-ellipse 12.9 -> 14.9)
const hD = (d) => EI.CORN + 2 * (1 - Math.min(1, (d / EI.DRUM) ** 2));
/** hall interior outline (local), for interior boxes */
export const HALL_POLY = [[0.5, 0.5], [58.1, 0.5], [58.1, 55.9], [49.6, 55.9], [49.6, 56.4], ...arc(20.5).reverse(), [8.6, 56.4], [8.6, 55.9], [0.5, 55.9]];

function fluteTexture() {
  const c = cv(128, 64), g = c.getContext('2d');
  g.fillStyle = '#e9dfc8'; g.fillRect(0, 0, 128, 64);
  for (let i = 0; i < 5; i++) {
    const x = 9 + i * 23, gr = g.createLinearGradient(x, 0, x + 17, 0);
    gr.addColorStop(0, '#b3a688'); gr.addColorStop(0.35, '#cfc3a6'); gr.addColorStop(0.8, '#f4ecd8'); gr.addColorStop(1, '#ddd2b8');
    g.fillStyle = gr; g.fillRect(x, 0, 17, 64);
  }
  g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(0, 0, 4, 64); g.fillRect(124, 0, 4, 64);
  return ctex(c);
}
function exitTexture() {
  const c = cv(128, 54), g = c.getContext('2d');
  g.fillStyle = '#120808'; g.fillRect(0, 0, 128, 54);
  g.strokeStyle = '#7a1010'; g.lineWidth = 3; g.strokeRect(3, 3, 122, 48);
  g.fillStyle = '#ff2a1e'; g.font = 'bold 34px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('EXIT', 64, 29);
  return ctex(c);
}

function beamTexture() { // stage-light beam: bright at the lamp (canvas top = v 1), fading to nothing, soft edges
  const c = cv(32, 128), g = c.getContext('2d');
  const v = g.createLinearGradient(0, 0, 0, 128); v.addColorStop(0, '#ffffff'); v.addColorStop(0.25, '#9a9a9a'); v.addColorStop(1, '#000000');
  g.fillStyle = v; g.fillRect(0, 0, 32, 128);
  const h = g.createLinearGradient(0, 0, 32, 0); h.addColorStop(0, 'rgba(0,0,0,1)'); h.addColorStop(0.3, 'rgba(0,0,0,0)'); h.addColorStop(0.7, 'rgba(0,0,0,0)'); h.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = h; g.fillRect(0, 0, 32, 128);
  return ctex(c);
}

/** interior materials (lazy pass only: textures load on first approach) */
export function elliottInteriorMats() {
  const m = (color, roughness = 0.85, o = {}) => { const s = std({ color, roughness, ...o }); s.userData.interior = true; s.userData.lampLit = true; return s; };
  const mapped = (s, t, rx, ry = rx) => { if (t) { s.map = t; t.repeat.set(rx, ry); } return s; };
  const emi = (color, i) => m(0xffffff, 0.5, { emissive: color, emissiveIntensity: i });
  const exitT = hasDOM ? exitTexture() : null;
  const exit = m(exitT ? 0xffffff : 0x3a0806, 0.6, exitT ? { emissive: 0xffffff, emissiveIntensity: 1.4, emissiveMap: exitT } : { emissive: 0xff2010, emissiveIntensity: 0.6 });
  if (exitT) { exit.map = exitT; exitT.repeat.set(1 / 0.6, 1 / 0.25); }
  const DIM = { envMapIntensity: 0.35 };
  const beamT = hasDOM ? beamTexture() : null;
  const beam = new MeshBasicMaterial({ color: 0x2c4cff, map: beamT, transparent: true, opacity: 0.55, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false });
  // (not flagged userData.interior: hifi/index.js would give it the interior env probe, and on a MeshBasicMaterial the
  // envMap multiplies the colour to black)
  return {
    terrazzo: mapped(m(0xf4eee2, 0.4), T('hifi/elliott/terrazzo.jpg'), 0.25),
    planks: mapped(m(0xb8a690, 0.6), T('hifi/elliott/stage-planks.jpg'), 0.35),
    velour: mapped(m(0xd8d0d0, 0.95), T('hifi/elliott/velour.jpg'), 0.5),
    plaster: m(0xeadfc8, 0.92), dome: m(0xe0d0ae, 0.9), panel: m(0x2b1a13, 0.8, DIM), wood: m(0x5a3a26, 0.55),
    flute: mapped(m(hasDOM ? 0xffffff : 0xe2d6bc, 0.85), hasDOM ? fluteTexture() : null, 1.25, 0.5),
    black: m(0x0d0d0e, 0.95), prosc: m(0x2a1812, 0.75, { envMapIntensity: 0.25 }), brass: m(0xb88f4c, 0.35, { metalness: 0.7 }), gilt: m(0xcfa95e, 0.45, { metalness: 0.45 }),
    // polish (6 Dec): the house reads dark like the ref (concert photo): near-black walls/ceiling/beams, two seat tones on
    // alternate rows, dark seat-back shells, cool blue house cove + ceiling lenses, amber aisle step lights (the warm cove)
    // (the house's dark surfaces take a fraction of the interior env probe: the lit foyer/stage in the probe greyed them)
    carpet: m(0x3c1c1b, 0.97, DIM), seat: m(0x7c2228, 0.9, DIM), seatB: m(0x56161b, 0.9, DIM), shell: m(0x1e0b0d, 0.9, DIM), frame: m(0x120708, 0.95, DIM), riser: m(0x261a19, 0.9, DIM), ceil: m(0x141316, 0.92), beam: m(0x24201e, 0.88),
    light: emi(0xffe2b8, 2.2), cove: emi(0xffc47a, 1.6), coveH: emi(0x6a8cff, 0.9), blueLT: emi(0x6f9bff, 2.6), oculus: emi(0xffdcaa, 1.5), exit, beamB: beam,
    inlay: m(0xc09450, 0.35, { metalness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  };
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * The whole interior on kit K (createInterior with origin O, yaw TH, base 0). dry: colliders, lights, nav only (the eager
 * pass in elliott.js); otherwise geometry only (the lazy build). Deterministic: both passes walk the same plan.
 */
export function* elliottPlan(K, dry = false) { // world: a generator (yields between sections; run it with interior-kit runPlan)
  const B = (k) => K.buf(k);
  const Q = (Bf, a, b, c, d, n, uvs) => { if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bf.q(a, b, c, d, 1, 1, uvs); else Bf.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]]); };
  const Tn = (Bf, a, b, c, n) => { const ua = [a[0], a[2]], ub = [b[0], b[2]], uc = [c[0], c[2]]; if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bf.tri(a, b, c, ua, ub, uc); else Bf.tri(a, c, b, ua, uc, ub); };
  /** vertical quad p -> q (local [x,z]) from y0 to y1 facing n [nx,nz]; metre uvs */
  const Vq = (Bf, p, q, y0, y1, n, u0 = 0) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]); Q(Bf, [p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], [n[0], 0, n[1]], [[u0, y0], [u0 + L, y0], [u0 + L, y1], [u0, y1]]); };
  /** horizontal quad over four [x,z] points at y facing up (1) or down (-1) */
  const Hq = (Bf, a, b, c, d, y, up) => Q(Bf, [a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], [d[0], y, d[1]], [0, up, 0], [a, b, c, d]);
  const bx = (Bf, x0, y0, z0, x1, y1, z1) => K.box(Bf, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0);
  /** flat disc at y facing up (1) / down (-1) */
  const disc = (Bf, x, z, y, r, seg = 10, up = -1) => { for (let i = 0; i < seg; i++) { const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2; Tn(Bf, [x, y, z], [x + Math.sin(a0) * r, y, z + Math.cos(a0) * r], [x + Math.sin(a1) * r, y, z + Math.cos(a1) * r], [0, up, 0]); } };
  /** flat ring r0..r1 about DC at y facing up/down, deg range a0..a1 */
  const ring = (Bf, r0, r1, y, a0, a1, step, up) => { for (let a = a0; a < a1 - 1e-6; a += step) { const b = Math.min(a1, a + step); Hq(Bf, arcP(r0, a), arcP(r0, b), arcP(r1, b), arcP(r1, a), y, up); } };
  const inward = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; let n = [-t[1], t[0]]; if (n[0] * (DC[0] - m[0]) + n[1] * (DC[1] - m[1]) < 0) n = [-n[0], -n[1]]; return n; };
  const off = (p, n, d) => [p[0] + n[0] * d, p[1] + n[1] * d];
  const PL = B('plaster'), WD = B('wood'), BR = B('brass'), GL = B('gilt'), LT = B('light');
  const F = EI.FOY, FC = EI.FCEIL;

  // ======================= foyer =======================
  const D20 = [[8.6, 56.4], ...arc(20.5), [49.6, 56.4]];
  if (!dry) fillPoly(B('terrazzo'), D20, F, 1);
  K.collide(D20, -0.3, F, { noNav: true, noProxy: true });
  if (!dry) { // brass inlay: two rings and an eight-point star under the rotunda
    const IN = B('inlay');
    for (const r of [4, 7.5]) ring(IN, r - 0.04, r + 0.04, F + 0.003, -180, 180, 7.5, 1);
    const star = []; for (let i = 0; i < 16; i++) { const a = i * 22.5; star.push(arcP(i % 2 ? 1.5 : 3.5, a)); }
    fillPoly(IN, star, F + 0.004, 1);
  }
  yield;
  // threshold through the frontispiece (the exterior steps' landing is at 0.76) + plaster jambs and head
  bx(B('terrazzo'), 28.1, F - 0.2, 86.8, 30.1, F + 0.005, 87.95);
  K.collide(rect(28.1, 86.8, 30.1, 87.95), -0.3, F + 0.005, { noNav: true });
  Vq(PL, [28.15, 86.83], [28.15, 87.5], F, 2.9, [1, 0]); Vq(PL, [30.05, 86.83], [30.05, 87.5], F, 2.9, [-1, 0]);
  Hq(PL, [28.15, 86.83], [30.05, 86.83], [30.05, 87.5], [28.15, 87.5], 2.9, -1);
  yield;
  // perimeter lining (plaster over a walnut wainscot, brass cap and picture rail, cove light under the ceiling)
  for (let i = 0; i + 1 < D20.length; i++) {
    const a = D20[i], b = D20[i + 1], n = inward(a, b);
    const cuts = [0, 1];
    if ((a[1] + b[1]) / 2 > 80) for (const x of [28.15, 30.05]) { const t = (x - a[0]) / (b[0] - a[0]); if (t > 1e-4 && t < 1 - 1e-4) cuts.push(t); }
    cuts.sort((p, q) => p - q);
    for (let k = 0; k + 1 < cuts.length; k++) {
      const p = [a[0] + (b[0] - a[0]) * cuts[k], a[1] + (b[1] - a[1]) * cuts[k]], q = [a[0] + (b[0] - a[0]) * cuts[k + 1], a[1] + (b[1] - a[1]) * cuts[k + 1]];
      const mx = (p[0] + q[0]) / 2, door = (a[1] + b[1]) / 2 > 80 && mx > 28.15 && mx < 30.05;
      Vq(PL, p, q, door ? 2.9 : F, FC, n);
      Vq(BR, off(p, n, 0.02), off(q, n, 0.02), 4.6, 4.66, n);
      if (door) continue;
      Vq(WD, off(p, n, 0.03), off(q, n, 0.03), F, 1.95, n);
      Vq(BR, off(p, n, 0.05), off(q, n, 0.05), 1.93, 2.0, n);
      Hq(BR, p, q, off(q, n, 0.05), off(p, n, 0.05), 2.0, 1);
    }
    K.fixtureStrip(off(a, n, 0.3), off(b, n, 0.3), FC - 0.02, { w: 0.25, mat: 'cove', housing: false });
  }
  yield;
  // box office counters at the two ends of the crossover (walnut, brass tops), dark panels with gilt frames behind
  K.counter([9.35, 57.6], [9.35, 61.4], { h: F + 1.1, depth: 0.7, mat: 'wood', topMat: 'brass', kickMat: 'black' });
  K.counter([48.85, 61.4], [48.85, 57.6], { h: F + 1.1, depth: 0.7, mat: 'wood', topMat: 'brass', kickMat: 'black' });
  for (const [x, s] of [[8.62, 1], [49.58, -1]]) { Vq(B('panel'), [x + s * 0.04, 57.4], [x + s * 0.04, 61.6], 2.1, 3.9, [s, 0]); for (const [z0, z1, y0, y1] of [[57.3, 61.7, 3.9, 4.0], [57.3, 61.7, 2.0, 2.1], [57.3, 57.4, 2.0, 4.0], [61.6, 61.7, 2.0, 4.0]]) bx(GL, Math.min(x, x + s * 0.06), y0, z0, Math.max(x, x + s * 0.06), y1, z1); }
  yield;
  // twelve columns on R 13.6 (+ two at the drum's straight sides): brass bases, gilt capitals
  const cols = [];
  for (let a = -82.5; a <= 82.5 + 1e-6; a += 15) cols.push(arcP(13.6, a));
  cols.push([15.5, 63.4], [42.7, 63.4]);
  for (const [x, z] of cols) {
    K.column(x, z, { r: 0.45, y0: F, y1: 5.4, mat: 'plaster', seg: 12 });
    bx(BR, x - 0.5, F, z - 0.5, x + 0.5, F + 0.25, z + 0.5);
    bx(GL, x - 0.55, 5.1, z - 0.55, x + 0.55, 5.4, z + 0.55);
  }
  yield;
  // 5.9 m ceiling: crossover, the two ends, the annulus round the drum; round downlights
  Hq(PL, [8.6, 56.4], [49.6, 56.4], [49.6, 62.4], [8.6, 62.4], FC, -1);
  Hq(PL, [8.6, 62.4], [15.6, 62.4], [15.6, 66.4], [8.6, 66.4], FC, -1);
  Hq(PL, [42.6, 62.4], [49.6, 62.4], [49.6, 66.4], [42.6, 66.4], FC, -1);
  ring(PL, EI.DRUM, 20.5, FC, -90, 90, 7.5, -1);
  if (!dry) {
    for (let a = -82.5; a <= 82.5 + 1e-6; a += 15) { const p = arcP(17, a); disc(LT, p[0], p[1], FC - 0.015, 0.2, 8); }
    for (let x = 11; x <= 47 + 1e-6; x += 4) disc(LT, x, 59.4, FC - 0.015, 0.2, 8);
    for (let a = -75; a <= 75 + 1e-6; a += 30) { const p = arcP(17, a); K.lightPool(p[0], p[1], 2.6, { y: F + 0.012, color: 0xffe0b8, intensity: 0.22 }); }
    for (const x of [13, 21, 29.1, 37.2, 45.2]) K.lightPool(x, 59.4, 2.4, { y: F + 0.012, color: 0xffe0b8, intensity: 0.2 });
    K.lightPool(DC[0], DC[1] + 1, 5.5, { y: F + 0.013, color: 0xffd8a8, intensity: 0.28 });
  }

  yield;
  // ======================= rotunda =======================
  { // drum lining R 13.5 from the fascia (5.4) to the cornice; straight sides x 15.6 / 42.6
    for (let a = -90; a < 90 - 1e-6; a += 6) { const p = arcP(EI.DRUM, a), q = arcP(EI.DRUM, a + 6); Vq(PL, p, q, 5.4, EI.CORN, inward(p, q)); }
    Vq(PL, [15.6, 62.4], [15.6, 66.4], 5.4, EI.CORN, [1, 0]); Vq(PL, [42.6, 62.4], [42.6, 66.4], 5.4, EI.CORN, [-1, 0]);
    const FL = B('flute');
    for (let a = -84; a <= 84 + 1e-6; a += 12) {
      const p = arcP(13.3, a), ry = a * D2R;
      K.box(FL, p[0], (6.4 + 12.2) / 2, p[1], 0.8, 5.8, 0.2, ry);
      K.box(PL, p[0], 6.15, p[1], 1.0, 0.5, 0.3, ry);
      K.box(GL, p[0], 12.3, p[1], 1.0, 0.2, 0.32, ry);
    }
    for (let a = -90; a < 90 - 1e-6; a += 6) { // cornice: inner face, soffit, gilt line
      const p = arcP(13.2, a), q = arcP(13.2, a + 6), n = inward(p, q);
      Vq(PL, p, q, 12.4, EI.CORN, n);
      Hq(PL, p, q, arcP(EI.DRUM, a + 6), arcP(EI.DRUM, a), 12.4, -1);
      Vq(GL, off(p, n, 0.02), off(q, n, 0.02), 12.4, 12.46, n);
    }
    // back of the drum (the stage-house box face): plaster, 1.5 m strips up to the dome soffit
    for (let x = 15.6; x < 42.6 - 1e-6; x += 1.5) { const x1 = Math.min(42.6, x + 1.5); Q(PL, [x, 5.4, 62.43], [x1, 5.4, 62.43], [x1, hD(Math.abs(x1 - DC[0])), 62.43], [x, hD(Math.abs(x - DC[0])), 62.43], [0, 0, 1]); }
    // half-dome soffit (quarter-ellipse) + the barrel between z 62.4 and the drum centre line
    const DM = B('dome'), RR = [EI.DRUM, 11.5, 9.5, 7.5, 5.5, 3.6, EI.OCU];
    for (let i = 0; i + 1 < RR.length; i++) {
      const r0 = RR[i], r1 = RR[i + 1], y0 = hD(r0), y1 = hD(r1);
      for (let a = -90; a < 90 - 1e-6; a += 6) {
        const p0 = arcP(r0, a), p1 = arcP(r0, a + 6), q1 = arcP(r1, a + 6), q0 = arcP(r1, a);
        Q(DM, [p0[0], y0, p0[1]], [p1[0], y0, p1[1]], [q1[0], y1, q1[1]], [q0[0], y1, q0[1]], [0, -1, 0]);
      }
      for (const s of [-1, 1]) { const xa = DC[0] + s * r0, xb = DC[0] + s * r1; Q(DM, [xa, y0, 62.4], [xa, y0, DC[1]], [xb, y1, DC[1]], [xb, y1, 62.4], [0, -1, 0]); }
    }
    { const y = hD(EI.OCU); Hq(DM, [DC[0] - EI.OCU, 62.4], [DC[0] + EI.OCU, 62.4], [DC[0] + EI.OCU, DC[1]], [DC[0] - EI.OCU, DC[1]], y, -1); }
    disc(B('oculus'), DC[0], DC[1], hD(EI.OCU) - 0.015, EI.OCU, 20);
    ring(GL, EI.OCU, EI.OCU + 0.2, hD(EI.OCU) - 0.02, -180, 180, 18, -1);
    const RB = [13.3, 11.5, 9.5, 7.5, 5.5, 3.6, 2.0];
    for (let a = -84; a <= 84 + 1e-6; a += 12) for (let i = 0; i + 1 < RB.length; i++) { const p = arcP(RB[i], a), q = arcP(RB[i + 1], a); K.beam(GL, [p[0], hD(RB[i]) - 0.06, p[1]], [q[0], hD(RB[i + 1]) - 0.06, q[1]], 0.12); }
    // Art Deco lantern under the oculus
    const [cx, cz] = DC;
    K.beam(GL, [cx, hD(EI.OCU) - 0.02, cz], [cx, 9.5, cz], 0.04);
    for (let i = 0; i < 8; i++) { const a0 = (i / 8) * Math.PI * 2, a1 = ((i + 1) / 8) * Math.PI * 2; Vq(LT, [cx + Math.sin(a0) * 0.9, cz + Math.cos(a0) * 0.9], [cx + Math.sin(a1) * 0.9, cz + Math.cos(a1) * 0.9], 8.7, 9.5, [Math.sin((a0 + a1) / 2), Math.cos((a0 + a1) / 2)]); }
    disc(LT, cx, cz, 8.7, 0.9, 8, -1);
    disc(GL, cx, cz, 9.5, 1.0, 8, 1); disc(GL, cx, cz, 9.49, 1.0, 8, -1);
    for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * Math.PI * 2; K.box(GL, cx + Math.sin(a) * 0.93, 9.05, cz + Math.cos(a) * 0.93, 0.05, 1.1, 0.22, a); }
    K.box(GL, cx, 8.62, cz, 0.5, 0.16, 0.5);
  }

  yield;
  // ======================= partition (crossover | house) =======================
  const DW = EI.DOOR_W, DT = EI.DOOR_TOP, DX = EI.DOORS.map((x) => [x - DW / 2, x + DW / 2]);
  K.wallWithOpenings([8.6, EI.PART], [49.6, EI.PART], { y0: F, y1: 6.4, thick: 0.5, mat: 'wood', revealMat: 'brass', doors: EI.DOORS.map((x) => ({ u: x - 8.6, width: DW, y1: DT })) });
  for (const [x0, x1] of DX) { bx(B('terrazzo'), x0, F - 0.1, 55.9, x1, F + 0.003, 56.4); K.collide(rect(x0, 55.9, x1, 56.4), -0.3, F + 0.003, { noNav: true }); }
  { // crossover face (z 56.5): plaster over wainscot, gilt architraves, brass returns
    const xs = [8.6, ...DX.flat(), 49.6];
    for (let i = 0; i + 1 < xs.length; i++) {
      const door = i % 2 === 1, p = [xs[i], 56.5], q = [xs[i + 1], 56.5];
      Vq(PL, p, q, door ? DT : F, FC, [0, 1]);
      if (!door) { Vq(WD, [xs[i], 56.53], [xs[i + 1], 56.53], F, 1.95, [0, 1]); bx(BR, xs[i], 1.93, 56.5, xs[i + 1], 2.0, 56.55); }
    }
    Vq(BR, [8.6, 56.52], [49.6, 56.52], 4.6, 4.66, [0, 1]);
    for (const [x0, x1] of DX) {
      Vq(BR, [x0, 56.4], [x0, 56.5], F, DT, [1, 0]); Vq(BR, [x1, 56.4], [x1, 56.5], F, DT, [-1, 0]);
      Hq(BR, [x0, 56.4], [x1, 56.4], [x1, 56.5], [x0, 56.5], DT, -1);
      bx(GL, x0 - 0.15, F, 56.5, x0, DT + 0.15, 56.56); bx(GL, x1, F, 56.5, x1 + 0.15, DT + 0.15, 56.56); bx(GL, x0 - 0.15, DT, 56.5, x1 + 0.15, DT + 0.15, 56.56);
    }
  }
  { // house face of the back wall (z 55.89): dark panel; EXIT signs over the doors
    const PN = B('panel');
    Vq(PN, [0.5, 55.89], [8.6, 55.89], F, EI.HCEIL, [0, -1]); Vq(PN, [49.6, 55.89], [58.1, 55.89], F, EI.HCEIL, [0, -1]);
    Vq(PN, [8.6, 55.89], [49.6, 55.89], 6.4, EI.HCEIL, [0, -1]);
    for (const x of EI.DOORS) K.box(B('exit'), x, DT + 0.3, 55.84, 0.6, 0.25, 0.08, Math.PI);
  }

  yield;
  // ======================= house =======================
  const H0 = EI.HALL0, HC = EI.HCEIL;
  K.slab({ x0: 0.5, z0: EI.SEAT_Z1, x1: 58.1, z1: 55.9 }, F, { thick: 0.02, mat: 'carpet' }); // rear promenade
  K.slab({ x0: 0.5, z0: 12.3, x1: 58.1, z1: 21 }, H0, { thick: 0.02, mat: 'carpet' }); // orchestra front (pit rail line)
  /**
   * Row definition over a lite seatRows block (geometry only, no colliders; mirrors seatRows' run/seat layout): a dark
   * shell behind every run's backs (the rear view reads as rows, not one red field), the alternate rows' seat tops in the
   * second tone, and an amber step light at both ends of every run (the aisle edges).
   */
  const rowDefs = (A, o) => {
    const span = A.x1 - A.x0, aw = o.aisle, pitch = o.pitch, hw = (pitch - 0.06) / 2, SB = B('seatB'), SH = B('shell'), SL = B('cove');
    const ais = o.aisles.map((c) => [c - aw / 2, c + aw / 2]).sort((a, b) => a[0] - b[0]);
    const runs = []; let at = 0;
    for (const [a0, a1] of ais) { if (a0 - at > pitch) runs.push([at, a0]); at = Math.max(at, a1); }
    if (span - at > pitch) runs.push([at, span]);
    for (let i = 0; i < o.rows; i++) {
      const top = o.y0 + i * o.rise, zs = A.z0 + i * o.tread + o.tread * 0.55;
      for (const [s0, s1] of runs) {
        const n = Math.floor((s1 - s0) / pitch), xa = A.x0 + s0 + (s1 - s0 - n * pitch) / 2, xb = xa + n * pitch;
        Vq(B('frame'), [xa, zs + 0.283], [xb, zs + 0.283], top + 0.46, top + 1.1, [0, 1]); // dark gaps between the shells
        for (let k = 0; k < n; k++) {
          const x = xa + (k + 0.5) * pitch, sw = hw - 0.02;
          Vq(SH, [x - sw, zs + 0.29], [x + sw, zs + 0.29], top + 0.46, top + 1.1, [0, 1]);
          Hq(SH, [x - sw, zs + 0.29], [x + sw, zs + 0.29], [x + sw, zs + 0.2], [x - sw, zs + 0.2], top + 1.1, 1);
          if (i % 2) Hq(SB, [x - hw, zs - 0.25], [x + hw, zs - 0.25], [x + hw, zs + 0.21], [x - hw, zs + 0.21], top + 0.484, 1);
        }
        for (const x of [xa - 0.04, xb + 0.04]) K.box(SL, x, top + 0.14, zs + 0.05, 0.03, 0.05, 0.12);
      }
    }
  };
  const ORCH = { dir: '+z', y0: H0, rise: 0.024, tread: 0.95, rows: 28, pitch: 0.55, aisles: EI.AISLES, aisle: 1.4 };
  if (!dry) {
    K.seatRows({ x0: EI.SEAT_X0, z0: EI.SEAT_Z0, x1: EI.SEAT_X1, z1: EI.SEAT_Z1 }, { ...ORCH, lite: true, dividers: 4, mat: 'carpet', riserMat: 'riser', seatMat: 'seat', frameMat: 'frame' });
    yield; // world: the seats and the row shells in two slices
    rowDefs({ x0: EI.SEAT_X0, z0: EI.SEAT_Z0, x1: EI.SEAT_X1 }, ORCH);
  } else { // the same tiers, colliders only (seatRows' tier + aisle half-step colliders: walkable 2.4 cm steps)
    K.seatRows({ x0: EI.SEAT_X0, z0: EI.SEAT_Z0, x1: EI.SEAT_X1, z1: EI.SEAT_Z1 }, { dir: '+z', y0: H0, rise: 0.024, tread: 0.95, rows: 28, pitch: 0.55, aisles: EI.AISLES, aisle: 1.4, lite: true, dividers: 4 });
  }
  yield;
  // side walls: dark panel, walnut wainscot (collider), cream fluted pilasters with gilt capitals, exit doors
  for (const [xw, s] of [[0.5, 1], [58.1, -1]]) {
    const n = [s, 0], xi = xw + s * 0.4;
    Vq(B('panel'), [xw, 12.3], [xw, 55.9], H0, HC, n);
    bx(WD, Math.min(xw, xi), H0, 12.3, Math.max(xw, xi), 3.2, 55.9);
    K.collide(rect(Math.min(xw, xi), 12.3, Math.max(xw, xi), 55.9), H0, 3.2);
    bx(PL, Math.min(xw, xw + s * 0.45), 3.2, 12.3, Math.max(xw, xw + s * 0.45), 3.35, 55.9);
    for (let k = 0; k < 16; k++) {
      const z = 13.6 + 2.6 * k;
      bx(B('flute'), Math.min(xw, xw + s * 0.35), 3.35, z - 0.4, Math.max(xw, xw + s * 0.35), 15.6, z + 0.4);
      bx(GL, Math.min(xw, xw + s * 0.45), 15.6, z - 0.5, Math.max(xw, xw + s * 0.45), 16.0, z + 0.5);
    }
    for (const z of [20, 32, 44]) {
      if (s > 0 && z === 32) continue; // the balcony stair runs up the west side aisle past this bay
      const y0 = H0 + Math.max(0, Math.floor((z - EI.SEAT_Z0) / 0.95)) * 0.024, xf = xi + s * 0.02;
      bx(B('prosc'), Math.min(xi, xf), y0, z - 0.9, Math.max(xi, xf), y0 + 2.4, z + 0.9);
      bx(GL, Math.min(xi, xf + s * 0.02), y0 + 2.4, z - 1.0, Math.max(xi, xf + s * 0.02), y0 + 2.5, z + 1.0);
      for (const sz of [-1, 1]) bx(GL, Math.min(xi, xf + s * 0.02), y0, z + sz * 0.95 - 0.05, Math.max(xi, xf + s * 0.02), y0 + 2.5, z + sz * 0.95 + 0.05);
      bx(BR, Math.min(xf, xf + s * 0.06), y0 + 1.0, z - 0.75, Math.max(xf, xf + s * 0.06), y0 + 1.06, z + 0.75);
      K.box(B('exit'), xf + s * 0.05, y0 + 2.8, z, 0.6, 0.25, 0.08, s > 0 ? Math.PI / 2 : -Math.PI / 2);
    }
    K.fixtureStrip([xw + s * 0.6, 12.3], [xw + s * 0.6, 55.9], HC - 0.1, { w: 0.3, mat: 'coveH', housing: false });
  }
  yield;
  // ceiling: near-black, transverse beams, round blue lenses (the ref's blue ceiling spots)
  Hq(B('ceil'), [0.5, 12.3], [58.1, 12.3], [58.1, 55.9], [0.5, 55.9], HC, -1);
  for (const z of [16, 24, 32, 40, 48]) bx(B('beam'), 0.5, 15.6, z - 0.3, 58.1, HC, z + 0.3);
  if (!dry) for (let k = 0; k < 8; k++) for (const z of [20, 28, 36, 44, 52]) disc(B('blueLT'), 4.3 + 7 * k, z, HC - 0.02, 0.32, 10);

  yield;
  // ======================= balcony (reached by the west side-aisle stair) =======================
  K.slab({ x0: 0.5, z0: 38.5, x1: 58.1, z1: 55.9 }, EI.BALC, { thick: 0.5, mat: 'carpet', soffit: 'ceil', edge: 'frame' });
  const BAL = { x0: EI.SEAT_X0, z0: 39.3, x1: EI.SEAT_X1, z1: 55.9 };
  const BALO = { dir: '+z', y0: EI.BALC, rise: 0.35, tread: 0.92, rows: 18, pitch: 0.55, aisles: EI.AISLES, aisle: 1.4 };
  if (!dry) { K.seatRows(BAL, { ...BALO, lite: true, dividers: 4, mat: 'carpet', riserMat: 'riser', seatMat: 'seat', frameMat: 'frame' }); yield; rowDefs(BAL, BALO); } // world: (yield) two slices
  else { // seatRows' tiers + aisle half steps (walkable 0.175 m steps), all noNav / noProxy: the promenade runs underneath
    const o = { noNav: true, noProxy: true };
    for (let i = 1; i < BALO.rows; i++) K.collide(rect(BAL.x0, BAL.z0 + i * BALO.tread, BAL.x1, BAL.z0 + (i + 1) * BALO.tread), EI.BALC, EI.BALC + i * BALO.rise, o);
    for (let i = 0; i + 1 < BALO.rows; i++) for (const c of BALO.aisles) {
      const d1 = BAL.z0 + (i + 1) * BALO.tread;
      K.collide(rect(BAL.x0 + Math.max(0, c - BALO.aisle / 2), d1 - BALO.tread / 2, Math.min(BAL.x1, BAL.x0 + c + BALO.aisle / 2), d1), EI.BALC, EI.BALC + (i + 0.5) * BALO.rise, o);
    }
  }
  { // balcony stair: one straight flight up the west side aisle (x 0.95..2.15) from the orchestra (row 9, z 29.2) to a
    // landing on the balcony front (z 38.2) at the foot of the balcony's own side aisle; open side guarded (collider per 3 steps)
    const y0 = EI.HALL0 + 9 * 0.024, ST = K.stairs({ x: 1.55, z: 29.2, dir: 0, width: 1.2, y0, rise: EI.BALC - y0, tread: 0.3, mat: 'carpet', riserMat: 'riser', stringerMat: 'prosc', railMat: 'brass' });
    for (let i = 0; i < ST.steps; i += 3) { const j = Math.min(ST.steps, i + 3); K.collide(rect(2.1, 29.2 + i * 0.3, 2.2, 29.2 + j * 0.3), y0, y0 + j * ST.stepH + 0.95, { noNav: true, noProxy: true, surface: 'metal' }); }
    const zt = 29.2 + ST.length; // 38.2
    if (!dry) { const CA = B('carpet'); Hq(CA, [0.5, zt], [2.3, zt], [2.3, 38.5], [0.5, 38.5], EI.BALC, 1); Hq(B('ceil'), [0.5, zt], [2.3, zt], [2.3, 38.5], [0.5, 38.5], EI.BALC - 0.5, -1); Vq(B('frame'), [0.5, zt], [0.95, zt], EI.BALC - 0.5, EI.BALC, [0, -1]); }
    K.collide(rect(0.5, zt, 2.3, 38.5), EI.BALC - 0.5, EI.BALC, { noNav: true, noProxy: true });
    if (!dry) for (const z of [31, 34, 37]) K.box(B('cove'), 0.94, y0 + ((z - 29.2) / 0.3) * ST.stepH + 0.3, z, 0.03, 0.05, 0.12); // wall step lights
  }
  { // fascia bowed towards the stage (ref): front face z = 38.3 - 1.8 (1 - u^2), 0.2 thick, 5.5..7.3, in 16 chords; the
    // slab infill between the bow and the straight slab edge (z 38.5); brass cap, two gilt lines; a collider per chord
    const FZ = (x) => 38.3 - 1.8 * (1 - ((x - 29.3) / 28.8) ** 2), N = 16, PR = B('prosc'), CE = B('ceil'), CA = B('carpet');
    for (let i = 0; i < N; i++) {
      const xa = i ? 0.5 + (57.6 * i) / N : 2.3, xb = 0.5 + (57.6 * (i + 1)) / N, p = [xa, FZ(xa)], q = [xb, FZ(xb)]; // (x < 2.3: the stair landing)
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = [(q[1] - p[1]) / L, -(q[0] - p[0]) / L]; // towards the stage
      const pb = off(p, n, -0.2), qb = off(q, n, -0.2);
      Vq(PR, p, q, 5.5, 7.3, n);
      Vq(PR, pb, qb, EI.BALC, 7.3, [-n[0], -n[1]]);
      Hq(PR, p, q, qb, pb, 5.5, -1);
      Hq(BR, off(p, n, 0.03), off(q, n, 0.03), off(qb, n, -0.03), off(pb, n, -0.03), 7.36, 1);
      Vq(BR, off(p, n, 0.03), off(q, n, 0.03), 7.3, 7.36, n);
      for (const [y0, y1] of [[6.88, 6.94], [5.52, 5.56]]) Vq(GL, off(p, n, 0.015), off(q, n, 0.015), y0, y1, n);
      Hq(CA, pb, qb, [xb, 38.5], [xa, 38.5], EI.BALC, 1);
      Hq(CE, pb, qb, [xb, 38.5], [xa, 38.5], EI.BALC - 0.5, -1);
      K.collide([p, q, qb, pb], 5.5, 7.3, { noNav: true, noProxy: true });
      if (38.5 - Math.max(pb[1], qb[1]) > 0.02) K.collide([pb, qb, [xb, 38.5], [xa, 38.5]], EI.BALC - 0.5, EI.BALC, { noNav: true, noProxy: true });
    }
  }
  if (!dry) for (let k = 0; k < 8; k++) for (const z of [41, 45, 49, 53]) disc(LT, 4.3 + 7 * k, z, EI.BALC - 0.51, 0.18, 8);

  yield;
  // ======================= stage =======================
  const SY = EI.STAGE;
  K.slab({ x0: 0.5, z0: 0.5, x1: 58.1, z1: 11.7 }, SY, { thick: 1.1, mat: 'planks', soffit: 'black', edge: 'black' });
  K.slab({ x0: 12, z0: 11.7, x1: 46.6, z1: 14.5 }, SY, { thick: 1.1, mat: 'planks', soffit: 'black', edge: 'black' });
  for (const x of [14.0, 44.6]) K.stairs({ x, z: 16.3, dir: Math.PI, width: 1.4, y0: H0, rise: SY - H0, tread: 0.3, mat: 'planks', riserMat: 'black', stringerMat: 'black', railMat: 'brass' });
  K.wallWithOpenings([0.5, 12], [58.1, 12], { y0: H0, y1: HC, thick: 0.6, mat: 'prosc', revealMat: 'gilt', doors: [{ u0: 13.8, u1: 43.8, y0: SY - 0.01, y1: 13.5 }] });
  bx(GL, 13.6, SY, 12.3, 14.3, 14.2, 12.45); bx(GL, 44.3, SY, 12.3, 45.0, 14.2, 12.45); bx(GL, 13.6, 13.5, 12.3, 45.0, 14.2, 12.45);
  { // velour legs + valance (pleated zig-zag behind the proscenium)
    const VL = B('velour');
    const pleat = (x0, x1, y0, y1) => { let u = 0; for (let x = x0, k = 0; x < x1 - 1e-6; x += 0.25, k++) { const xb = Math.min(x1, x + 0.25), za = k % 2 ? 11.58 : 11.42, zb = k % 2 ? 11.42 : 11.58; Vq(VL, [x, za], [xb, zb], y0, y1, [0, 1], u); u += 0.27; } };
    pleat(14.3, 17.3, SY, 13.5); pleat(41.3, 44.3, SY, 13.5); pleat(17.3, 41.3, 11.6, 13.5);
  }
  { // black stage house
    const BK = B('black');
    Vq(BK, [0.5, 0.5], [58.1, 0.5], SY, HC, [0, 1]);
    Vq(BK, [0.5, 0.5], [0.5, 11.7], SY, HC, [1, 0]); Vq(BK, [58.1, 0.5], [58.1, 11.7], SY, HC, [-1, 0]);
    Hq(BK, [0.5, 0.5], [58.1, 0.5], [58.1, 11.7], [0.5, 11.7], HC, -1);
    for (const z of [3, 6, 9]) { bx(BK, 6, 12.0, z - 0.1, 52.6, 12.2, z + 0.1); if (!dry) for (let x = 9; x < 50.6; x += 2.6) disc(LT, x, z, 11.99, 0.12, 6); }
  }
  if (!dry) { // band set-up: chairs + music stands on four arcs facing the podium, the podium
    const FR = B('frame'), cxB = 29.1, czB = 10.5;
    for (const [r, n] of [[3, 7], [4.5, 11], [6, 14], [7.5, 18]]) for (let i = 0; i < n; i++) {
      const th = (-70 + (140 * i) / (n - 1)) * D2R, x = cxB + r * Math.sin(th), z = czB - r * Math.cos(th), yaw = Math.atan2(Math.sin(th), -Math.cos(th));
      const cs = Math.cos(yaw), sn = Math.sin(yaw), P = (u, v) => [x + u * cs + v * sn, z - u * sn + v * cs];
      let p = P(0, 0); K.box(FR, p[0], SY + 0.45, p[1], 0.44, 0.05, 0.42, yaw);
      p = P(0, 0.2); K.box(FR, p[0], SY + 0.72, p[1], 0.44, 0.42, 0.04, yaw);
      for (const v of [-0.18, 0.18]) { p = P(0, v); K.box(FR, p[0], SY + 0.22, p[1], 0.4, 0.44, 0.03, yaw); }
      const sx = x + Math.sin(th) * -0.55, sz = z - Math.cos(th) * -0.55; // stand, between the chair and the podium
      K.beam(FR, [sx, SY, sz], [sx, SY + 1.05, sz], 0.025);
      K.box(FR, sx, SY + 1.12, sz, 0.48, 0.34, 0.02, yaw + 0.35 * 0);
    }
    bx(B('wood'), cxB - 0.5, SY, czB + 0.2, cxB + 0.5, SY + 0.2, czB + 1.2);
    K.box(FR, cxB, SY + 1.25, czB + 0.45, 0.5, 0.3, 0.03, 0);
    K.lightPool(cxB, 6, 7.5, { y: SY + 0.012, color: 0xffe6c8, intensity: 0.3, sx: 1.6, sz: 0.9 });
    K.lightPool(cxB, 13.2, 4, { y: SY + 0.012, color: 0xffe6c8, intensity: 0.18, sx: 3.2, sz: 0.5 });
    for (const x of [10, 22, 36.2, 48.2]) K.lightPool(x, 51.2, 3.2, { y: F + 0.012, color: 0xffdcb0, intensity: 0.18 });
    // blue wash spill on the apron and the pit floor, a magenta-warm pool centre stage (ref)
    K.lightPool(cxB, 13.4, 5, { y: SY + 0.014, color: 0x4a6cff, intensity: 0.3, sx: 2.6, sz: 0.45 });
    K.lightPool(cxB, 17.5, 7, { y: H0 + 0.012, color: 0x3a5cff, intensity: 0.22, sx: 3.2, sz: 0.5 });
    K.lightPool(cxB, 8.5, 4, { y: SY + 0.014, color: 0xff6ab0, intensity: 0.18, sx: 2.0, sz: 0.9 });
    // stage-light beams (the ref's blue moving heads): additive tapered crossed quads from the proscenium truss line
    // into the house air and down onto the stage; no fog needed
    const BM = B('beamB');
    const ray = (t, e, w0, w1) => {
      const d = sub(e, t), L = Math.hypot(...d), u = d.map((q) => q / L);
      for (const sd of [[0, 1, 0], [1, 0, 0]]) {
        let s = crs(u, sd); const sl = Math.hypot(...s) || 1; s = s.map((q) => q / sl);
        const a = [t[0] - s[0] * w0, t[1] - s[1] * w0, t[2] - s[2] * w0], b = [t[0] + s[0] * w0, t[1] + s[1] * w0, t[2] + s[2] * w0];
        const c = [e[0] + s[0] * w1, e[1] + s[1] * w1, e[2] + s[2] * w1], dd = [e[0] - s[0] * w1, e[1] - s[1] * w1, e[2] - s[2] * w1];
        BM.q(a, b, c, dd, 1, 1, [[0, 1], [1, 1], [1, 0], [0, 0]]);
      }
    };
    for (const [tx, ex, ez] of [[17, 8, 26], [21, 18, 30], [25, 27, 24], [33.2, 31, 24], [37.2, 40, 30], [41.2, 50, 26]]) ray([tx, 13.2, 12.6], [ex, H0 + 1.5, ez], 0.15, 1.6);
    for (const [tx, ex] of [[20, 24], [38.2, 34]]) ray([tx, 11.8, 4], [ex, SY + 0.3, 9], 0.12, 1.2);
  }

  yield;
  // ======================= lights (8: warm foyer, dim cool house, blue proscenium wash, warm-pink stage) + nav ==========
  if (dry) {
    const W = 0xffd6a4;
    K.light(DC[0], 10.5, 72, { intensity: 22, distance: 26, color: W });
    K.light(14, 4.6, 70, { intensity: 12, distance: 16, color: W });
    K.light(44.2, 4.6, 70, { intensity: 12, distance: 16, color: W });
    K.light(DC[0], 4.9, 59.4, { intensity: 12, distance: 18, color: W });
    K.light(15, 13.5, 34, { intensity: 8, distance: 32, color: 0xb8c4ff });
    K.light(43.2, 13.5, 34, { intensity: 8, distance: 32, color: 0xb8c4ff });
    K.light(DC[0], 11, 6, { intensity: 34, distance: 30, color: 0xffc0b8 });
    K.light(DC[0], 9.5, 21, { intensity: 90, distance: 26, color: 0x2f50ff }); // blue wash on the proscenium face
    K.navDisc(DC[0], 72, 6); K.navDisc(DC[0], 59.4, 3);
    const nw = (ax, az, bx2, bz, w) => { const a = K.toW(ax, az), b = K.toW(bx2, bz); K.navOpen.push([a[0], a[1], b[0], b[1], w]); };
    for (const c of EI.AISLES) nw(EI.SEAT_X0 + c, EI.SEAT_Z0, EI.SEAT_X0 + c, EI.SEAT_Z1 + 1, 1.4);
    nw(1.6, 51.2, 57, 51.2, 3); nw(1.6, 16.5, 57, 16.5, 3);
  }
}
