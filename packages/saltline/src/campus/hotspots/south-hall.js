// South Hall (opened 2026, ~900 beds), south of Hillenbrand Hall, West Lafayette. alt/dorms-sw hero module.
// Footprint: OSM way/1558636642 (its LiDAR height is from mid-construction and unusable). Storeys counted on the Exponent and
// Purdue News photos (reference/alt/south-hall): a 4.2 m ground floor + 7 residential floors (3.05 m) = roof 25.55 m, parapet 26.3 m.
// Look: red-blend brick with darker window surrounds and white frames, darker striped base under a cream cast-stone band, a full-
// height cream precast bay with a glazed lounge stack over the black-canopied main entrance on the south courtyard, glass corner
// lounge stacks in cream frames, tall stair glazing on the west arm, an open balcony stack on the east end (2026 photo), herringbone-
// red paver courtyard with the low brick "SOUTH HALL" monument wall, yellow benches, Adirondack chairs and ornamental grasses.
import { makeKit, makeFace, fq, fBox, fRevS, fRevY, rBox, vCyl, tube, blob, fillPoly, ribbon, inPoly, inset, SHARED_HILL } from './lib/alt-dorms-sw-kit.js';
import SITE from './lib/alt-dorms-sw-site-hill.js';

const ID = 'south-hall';
const C = [-1068, 150];
const RING = [[-1119.6, 157.3], [-1110.5, 165.3], [-1097.9, 154.0], [-1057.3, 153.1], [-1057.2, 166.7], [-1008.4, 167.3], [-1008.2, 152.6], [-1040.7, 152.5], [-1040.6, 140.4], [-1066.7, 140.5], [-1068.6, 111.5], [-1081.8, 122.0], [-1080.9, 140.6], [-1101.7, 140.2]];
// South Hall's share of the Hillenbrand rectangle (Hillenbrand owns the rest)
const PAD = [[-1142, 128], [-1090, 128], [-1084, 121.5], [-1061, 104], [-1060, 127.5], [-1041, 127], [-995, 127], [-995, 186], [-1142, 186]];
const GF = 4.2, FH = 3.05, NF = 8, ROOF = GF + (NF - 1) * FH, PH = 0.75, TOP = ROOF + PH;
const fy = (k) => (k ? GF + FH * (k - 1) : 0);
const COURT = [[-1110.5, 165.3], [-1097.9, 154.0], [-1057.3, 153.1], [-1057.2, 173.5], [-1104.5, 173.5]];

// facade elements per ring edge (s measured from ring[i] towards ring[i+1]); L = edge length
//   glass: cream-framed glazed lounge stack, floors 1-7 | corner: same, running to the edge end (wraps the corner)
//   slot: tall narrow stair glazing | cream: projecting precast bay (punched windows + glass stack) | balc: open balcony stack
//   store: ground-floor storefront | entry: door pair centre | canopy: black entrance canopy span
const SPEC = (i, L) => ({
  0: { glass: [[L / 2 - 2.6, L / 2 + 2.6]] }, // west arm SW end (rendering)
  1: { slot: [2.4, L - 3.2], store: [[4.2, L - 5.0]] }, // west arm, courtyard side (dedication photo)
  2: { cream: [L - 11.2, L - 0.6], store: [[1.6, L - 0.6]], entry: L - 4.4, canopy: [L - 13.6, L - 0.2] }, // spine, courtyard side
  3: { corner: [[L - 3.6, L]], store: [[1.0, L - 4.4]] }, // east block, west face
  4: { corner: [[0, 3.6]], glass: [[L / 2 - 2.4, L / 2 + 2.4]], store: [[4.6, 14.6]] }, // east block, south face
  5: { balc: [L / 2 - 2.7, L / 2 + 2.7], slot: [1.6, L - 1.6] }, // east end (2026 photo)
  6: { glass: [[L / 2 - 2.4, L / 2 + 2.4]] },
  9: { slot: [L / 2] },
  10: { corner: [[0, 3.4], [L - 3.4, L]] }, // north arm end towards Hillenbrand (2026 photo)
  13: { slot: [L / 2] },
}[i] || {});

export async function build(G = {}, zone = {}) {
  void zone;
  const K = makeKit(1558), { B, R } = K;
  K.M.brick.color.setRGB(0.72, 0.5, 0.48); K.M.brickD.color.setRGB(0.56, 0.42, 0.4);
  K.M.cream.color.setRGB(1.2, 1.18, 1.13); K.M.wfr.color.set(0xf3f3ef); // white precast / fibre-cement panels of the 2026 photos
  const baseY = K.base(G, SHARED_HILL);
  const BL = [0.9, 0.86, 0.83]; // faint lighter coursing in the striped base
  const sh = (f, d) => ({ ...f, P: (s, y, o = 0) => f.P(s, y, o + d) });

  // ---- punched window: white frame, meeting rail, cream sill, darker soldier header + jambs (brick only)
  const win = (f, c, k, { rev = B.brick, w = 1.1, surround = true } = {}) => {
    const s0 = c - w / 2, s1 = c + w / 2, y0 = fy(k) + 0.8, y1 = fy(k) + 2.55;
    K.window(f, s0, y0, s1, y1, { dep: 0.16, rev, fr: B.wfr, tr: y0 + 0.95, sill: B.cream, v: (R() * 8) | 0 });
    if (surround) {
      fq(B.brickD, f, s0 - 0.2, y1, s1 + 0.2, y1 + 0.22, 0.012, ...K.KB.brick);
      fq(B.brickD, f, s0 - 0.11, y0, s0, y1, 0.008, ...K.KB.brick); fq(B.brickD, f, s1, y0, s1 + 0.11, y1, 0.008, ...K.KB.brick);
    }
    return [s0, y0, s1, y1];
  };
  // ---- glazed stack floors 1..7 between s0..s1 (hole already cut), light frames, spandrel at each slab, lit lounges
  const stack = (f, s0, s1, { o = -0.14, top = ROOF - 0.35 } = {}) => {
    const n = Math.max(1, Math.round((s1 - s0) / 1.25)), w = (s1 - s0) / n;
    for (let k = 1; k < NF; k++) {
      const y0 = fy(k), y1 = k < NF - 1 ? fy(k + 1) : top;
      fq(B.wfr, f, s0, y0 - 0.05, s1, y0 + 0.4, o + 0.01);
      for (let i = 0; i < n; i++) K.glassQ(f, s0 + i * w, y0 + 0.4, s0 + (i + 1) * w, y1 - 0.05, o, [5, 7, 5, 1, 5][(i + k) % 5]);
      fBox(B.wfr, f, s0, s1, o - 0.02, o + 0.06, y0 + 1.35, y0 + 1.41, 1);
    }
    for (let i = 0; i <= n; i++) { const s = s0 + i * w; fBox(B.wfr, f, s - 0.05, s + 0.05, o - 0.02, o + 0.08, fy(1) - 0.05, top, 1); }
    fBox(B.wfr, f, s0, s1, o - 0.02, o + 0.08, top - 0.08, top, 1);
    K.reveals(B.wfr, f, s0, fy(1) - 0.05, s1, top, -o);
  };
  // cream frame round a stack (jambs + head, rising past the parapet)
  const frame = (f, s0, s1, L) => {
    const a = Math.max(0, s0 - 0.45), b = Math.min(L, s1 + 0.45);
    if (s0 > 0.05) fBox(B.cream, f, a, s0, -0.02, 0.16, GF + 0.1, TOP + 0.45, 1 / 1.5);
    if (s1 < L - 0.05) fBox(B.cream, f, s1, b, -0.02, 0.16, GF + 0.1, TOP + 0.45, 1 / 1.5);
    fBox(B.cream, f, a, b, -0.02, 0.16, ROOF - 0.35, TOP + 0.45, 1 / 1.5);
    fBox(B.cream, f, a, b, -0.02, 0.16, GF + 0.1, fy(1) - 0.05, 1 / 1.5);
  };

  const FARW = { wall: '#82493d', win: '#3a4652', wins: [[0.33, 0.33, 0.26, 0.84]] };
  for (let i = 0; i < RING.length; i++) {
    const f = makeFace(RING[i], RING[(i + 1) % RING.length], RING), L = f.L, S = SPEC(i, L);
    // blocked spans on the upper floors
    const els = [];
    for (const g of S.glass || []) els.push({ t: 'glass', s0: g[0], s1: g[1] });
    for (const g of S.corner || []) els.push({ t: 'glass', s0: g[0], s1: g[1] });
    for (const s of S.slot || []) els.push({ t: 'slot', s0: s - 0.5, s1: s + 0.5 });
    if (S.balc) els.push({ t: 'balc', s0: S.balc[0], s1: S.balc[1] });
    if (S.cream) els.push({ t: 'cream', s0: S.cream[0], s1: S.cream[1] });
    els.sort((a, b) => a.s0 - b.s0);
    // free runs for punched windows
    const free = []; let cur = 0;
    for (const e of els) { const m = e.t === 'glass' ? 0.6 : 0.35; if (e.s0 - m - cur > 1.6) free.push([cur, e.s0 - m]); cur = Math.max(cur, e.s1 + m); }
    if (L - cur > 1.6) free.push([cur, L]);
    const cols = free.flatMap(([a, b]) => K.bays(a, b, 3.3, 0.7, Math.round));

    // ---------------- upper floors (GF+0.1 .. TOP)
    const holes = [];
    for (const c of cols) for (let k = 1; k < NF; k++) holes.push([c - 0.55, fy(k) + 0.8, c + 0.55, fy(k) + 2.55]);
    for (const e of els) {
      if (e.t === 'glass') holes.push([e.s0, fy(1) - 0.05, e.s1, ROOF - 0.35]);
      if (e.t === 'slot') holes.push([e.s0, fy(1) + 0.4, e.s1, ROOF - 0.6]);
      if (e.t === 'balc') holes.push([e.s0, fy(1) - 0.3, e.s1, ROOF - 0.2]);
      if (e.t === 'cream') holes.push([e.s0, GF + 0.1, e.s1, TOP + 1]);
    }
    const top7 = fy(NF - 1);
    K.wall(B.brick, f, 0, L, GF + 0.1, TOP, holes, { bands: [[top7 + 0.42, top7 + 0.62, B.cream]] });
    for (const c of cols) for (let k = 1; k < NF; k++) win(f, c, k);
    for (const e of els) {
      if (e.t === 'glass') { stack(f, e.s0, e.s1); frame(f, e.s0, e.s1, L); }
      if (e.t === 'slot') {
        const y0 = fy(1) + 0.4, y1 = ROOF - 0.6;
        K.reveals(B.brick, f, e.s0, y0, e.s1, y1, 0.16);
        for (let k = 1; k < NF; k++) K.glassQ(f, e.s0, Math.max(y0, fy(k)), e.s1, Math.min(y1, k < NF - 1 ? fy(k + 1) : y1), -0.16, 0);
        for (let k = 2; k < NF; k++) fq(B.wfr, f, e.s0, fy(k) - 0.1, e.s1, fy(k) + 0.1, -0.14);
        for (const s of [e.s0, e.s1]) fq(B.wfr, f, s - (s === e.s0 ? 0 : 0.06), y0, s + (s === e.s0 ? 0.06 : 0), y1, -0.14);
        fBox(B.cream, f, e.s0 - 0.06, e.s1 + 0.06, -0.02, 0.06, y0 - 0.12, y0, 1);
      }
      if (e.t === 'balc') {
        const D = 1.7, y0 = fy(1) - 0.3, y1 = ROOF - 0.2, w = e.s1 - e.s0;
        K.reveals(B.brick, f, e.s0, y0, e.s1, y1, D);
        fq(B.brick, f, e.s0, y0, e.s1, y1, -D, ...K.KB.brick);
        for (let k = 1; k < NF; k++) {
          const yb = fy(k);
          fBox(B.cream, f, e.s0, e.s1, -D, 0.04, yb - 0.3, yb, 1);
          K.store(sh(f, -D), e.s0 + 0.5, e.s0 + 0.5 + 1.0, yb + 2.3 - 0, { doors: [], dep: 0.08, dI: 2.5, inter: B.lobby, fr: B.wfr, mw: 1.0, ends: [false, false], soffit: B.brick, jamb: B.brick });
          K.window(sh(f, -D), e.s0 + 2.0, yb + 0.8, e.s1 - 0.6, yb + 2.4, { dep: 0.1, rev: B.brick, fr: B.wfr, nm: 1, sill: null });
          // railing: top rail, bottom rail, pickets
          const ra = f.P(e.s0 + 0.05, yb + 1.07, -0.12), rb = f.P(e.s1 - 0.05, yb + 1.07, -0.12);
          tube(B.black, ra, rb, 0.03, 4); tube(B.black, [ra[0], yb + 0.12, ra[2]], [rb[0], yb + 0.12, rb[2]], 0.02, 4);
          for (let q = 0; q <= Math.round(w / 0.12); q++) { const p = f.P(e.s0 + 0.05 + ((w - 0.1) * q) / Math.round(w / 0.12), 0, -0.12); tube(B.black, [p[0], yb + 0.12, p[2]], [p[0], yb + 1.07, p[2]], 0.008, 3); }
          // post plate steel frame either side
        }
        fBox(B.cream, f, e.s0, e.s1, -D, 0.04, y1 - 0.3, y1, 1);
        for (const s of [e.s0 + 0.1, e.s1 - 0.1]) fBox(B.dark, f, s - 0.08, s + 0.08, -0.2, -0.04, y0, y1, 1);
      }
      if (e.t === 'cream') {
        // projecting cast-stone bay: one column of plain punched windows + a wide glazed lounge stack, narrow cream strip right
        const d = 0.28, g0 = e.s0 + 3.9, g1 = e.s1 - 1.25, fc = sh(f, d), H = TOP + 0.9;
        const pc = [e.s0 + 1.9];
        const ch = [[g0, fy(1) - 0.05, g1, ROOF - 0.35]];
        for (const c of pc) for (let k = 1; k < NF; k++) ch.push([c - 0.5, fy(k) + 0.8, c + 0.5, fy(k) + 2.55]);
        K.wall(B.cream, fc, e.s0, e.s1, GF + 0.1, H, ch, { bands: [...Array(NF - 1)].map((_, k) => [fy(k + 1) - 0.03, fy(k + 1), [0.86, 0.85, 0.82]]) });
        for (const c of pc) for (let k = 1; k < NF; k++) win(fc, c, k, { rev: B.cream, w: 1.0, surround: false });
        stack(fc, g0, g1);
        fRevS(B.cream, f, e.s0, GF + 0.1, H, 0, d, 1 / 1.5); fRevS(B.cream, f, e.s1, GF + 0.1, H, 0, d, 1 / 1.5);
        fRevY(B.cream, f, e.s0, e.s1, H, d, -0.6, 1 / 1.5); fq(B.cream, f, e.s0, TOP - 0.1, e.s1, H, -0.6, 1 / 3, 1 / 1.5);
        fRevS(B.cream, f, e.s0, TOP, H, -0.6, 0, 1 / 1.5); fRevS(B.cream, f, e.s1, TOP, H, -0.6, 0, 1 / 1.5);
        fBox(B.alum, f, e.s0 - 0.04, e.s1 + 0.04, -0.62, d + 0.05, H, H + 0.08, 1);
        K.farFace('sh-cream', { wall: '#d9d3c3', win: '#4a5664', wins: [[1.4 / 10.6, 1 / 10.6, 0.26, 0.84], [3.9 / 10.6, (e.s1 - e.s0 - 5.15) / 10.6, 0.08, 0.98]] }, fc, e.s0, e.s1, GF + 0.1, H, e.s1 - e.s0, FH, 0.02);
      }
    }
    // far skin of the upper floors (one bay tile for the whole edge; glass stacks get their own quads on top)
    K.farFace('sh-wall', FARW, f, 0, L, GF + 0.1, TOP, 3.3, FH);
    for (const e of els) if (e.t === 'glass' || e.t === 'balc') K.farFace('sh-glass', { wall: '#d6d0c0', win: '#56687a', wins: [[0.06, 0.88, 0.14, 0.97]] }, f, e.s0, e.s1, fy(1) - 0.05, ROOF - 0.35, e.s1 - e.s0, FH, 0.03);

    // ---------------- ground floor (0 .. GF+0.1): striped darker brick, storefronts, ground-floor room windows, cream band
    const stores0 = (S.store || []).map(([a, b]) => [Math.max(0.6, a), Math.min(L - 0.6, b)]).filter(([a, b]) => b - a > 1.5);
    // tall lounge windows between brick piers (photos 01/03); the entry bay under the canopy stays one storefront
    const split = (a, b) => { const n = Math.max(1, Math.round((b - a + 1.0) / 5.4)), w = (b - a + 1.0) / n; return [...Array(n)].map((_, i) => [a + i * w, a + (i + 1) * w - 1.0]); };
    const stores = stores0.flatMap(([a, b]) => {
      if (!(S.entry > a && S.entry < b)) return split(a, b);
      const e0 = Math.max(a, S.entry - 3.4), e1 = Math.min(b, S.entry + 3.4), out = [];
      if (e0 - a > 2.5) out.push(...split(a, e0 - 1.0));
      out.push([e0, e1]);
      if (b - e1 > 2.5) out.push(...split(e1 + 1.0, b));
      return out;
    });
    const gh = stores.map(([a, b]) => [a, 0, b, 3.55]);
    const gcols = cols.filter((c) => !stores0.some(([a, b]) => c > a - 1.2 && c < b + 1.2));
    for (const c of gcols) gh.push([c - 0.8, 0.85, c + 0.8, 3.15]);
    const stripes = []; for (let y = 0.55; y < GF - 0.4; y += 0.6) stripes.push([y, y + 0.08, BL]);
    K.wall(B.brickD, f, 0, L, 0, GF - 0.3, gh, { bands: stripes });
    fBox(B.cream, f, -0.05, L + 0.05, -0.02, 0.07, GF - 0.3, GF + 0.1, 1 / 1.5);
    fBox(B.cream, f, -0.05, L + 0.05, -0.02, 0.05, 0, 0.35, 1 / 1.5); // water table
    for (const c of gcols) K.window(f, c - 0.8, 0.85, c + 0.8, 3.15, { dep: 0.2, rev: B.brickD, fr: B.black, nm: 1, tr: 2.45, sill: B.cream, v: [1, 4, 6][(R() * 3) | 0] });
    for (const [a, b] of stores) {
      const doors = S.entry && S.entry > a && S.entry < b ? [S.entry] : [];
      K.store(f, a, b, 3.55, { doors, dep: doors.length ? 1.2 : 0.3, dI: doors.length ? 8 : 6, inter: B.lobby, fr: B.black, mw: 1.55, tr: 2.7, soffit: B.dark, jamb: B.brickD, ends: [true, true] });
    }
    if (S.canopy) {
      const [a, b] = S.canopy;
      K.canopy(f, a, b, 3.75, 3.3, { th: 0.85, mat: B.dark, fascia: B.black, lights: true });
      for (let s = a + 1.2; s < b; s += 1.2) fq(B.black, f, s - 0.015, 3.75, s + 0.015, 4.6, 3.34); // fascia panel joints
    }
    K.farFace('sh-base', { wall: '#5e3a32', win: '#2c3540', wins: [[0.2, 0.6, 0.2, 0.8]], band: '#d8d2c2' }, f, 0, L, 0, GF + 0.1, 3.3, GF + 0.1);
  }
  // roof: membrane, parapet, light metal coping; rooftop plant + elevator overruns
  K.roof(RING, ROOF, { ph: PH, cope: B.alum, wallBuf: B.brick });
  K.farRoof(RING, TOP);
  for (const [x, z, w, d] of [[-1088, 147, 6, 4], [-1050, 159.5, 6, 4.5], [-1022, 160, 5, 4]]) { rBox(B.metal, x, z, w / 2, d / 2, 0, ROOF, ROOF + 3.2, 1 / 0.9); rBox(B.dark, x, z, w / 2 + 0.1, d / 2 + 0.1, 0, ROOF + 3.2, ROOF + 3.35, 1); }
  for (const [x, z] of [[-1075, 146], [-1074, 125], [-1035, 159], [-1100, 150]]) K.rtu(x, z, 2.4, 3.2, 1.4, ROOF);

  // =========================================================== site
  const inPad = (x, z) => inPoly(x, z, PAD);
  const inB = (x, z, m = 0) => inPoly(x, z, RING) || (m > 0 && RING.some((q, i) => { const b = RING[(i + 1) % RING.length], f = makeFace(q, b); const s = (x - q[0]) * f.u[0] + (z - q[1]) * f.u[1], d = (x - q[0]) * f.n[0] + (z - q[1]) * f.n[1]; return s > -m && s < f.L + m && Math.abs(d) < m; }));
  // no own lawn plane: the shared terrain grass shows through so the site blends into the campus (coordinator, 2 Dec)
  // service drive on the west (OSM 128487951) and the lane along z 133 (now paved), parking along the west arm (ortho)
  for (const s of SITE.service) {
    const pts = s.pts.filter(([x, z]) => inPad(x, z) && !inB(x, z, 3)); if (pts.length < 2) continue;
    ribbon(B.asph, pts, 6.4, 0.045, 0.25);
  }
  fillPoly(B.asph, [[-1138, 136], [-1124, 136], [-1112.5, 146.5], [-1126.5, 162.5], [-1138, 162.5]], 0.045, 0.25);
  K.stalls([-1126.5, 160.5], [-1114.6, 146.8], 5.2, 0.8);
  K.curb([[-1112.5, 146.5], [-1126.5, 162.5], [-1138, 162.5]]);
  // perimeter walks: along Third Street (x -999), round the building, courtyard approaches
  for (const w of SITE.paths) { const pts = w.pts.filter(([x, z]) => inPad(x, z)); if (pts.length > 1) K.walk(pts, w.kind === 'sidewalk' ? 1.8 : 2.4, B.conc, 0.07); }
  const walks = [
    [[-1141, 169.2], [-1121, 169.2], [-1110.5, 168.8]], // west footway into the courtyard
    [[-1104.5, 175.5], [-999, 175.5]], // south walk past the courtyard mouth and the east block
    [[-1008.4, 160], [-999, 160]], // east end door to Third Street
    [[-1040, 146.5], [-1001, 146.5]], [[-1040.6, 146.5], [-1040.6, 133], [-1060, 130], [-1074, 130], [-1081.4, 135]], // north side
    [[-1101.7, 142.5], [-1124, 136]],
  ];
  for (const w of walks) K.walk(w, 2.4, B.conc, 0.07);
  // courtyard: red paver plaza at the entrance, paver spine walk, lawns with grasses beds
  // 2026 photo: the paver plaza runs the whole spine frontage, cafe seating under umbrellas, young trees in the beds
  const PLZ = [[-1097.6, 154.0], [-1057.3, 153.1], [-1057.25, 173.5], [-1076, 173.5], [-1090, 169], [-1101, 162.5]];
  fillPoly(B.pav, PLZ, 0.065, 1 / 2.4);
  ribbon(B.pav, [[-1108, 165.6], [-1098.5, 157.4], [-1086, 157.2]], 3.0, 0.066, 1 / 2.4);
  ribbon(B.pav, [[-1080, 173.5], [-1088, 168], [-1098, 162]], 2.4, 0.066, 1 / 2.4);
  // grasses beds along the plaza edge and the building
  const grassBed = (pts, w) => { K.bed(pts, w, 0.075); for (let i = 0; i + 1 < pts.length; i++) { const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0); for (let t = 0.4; t < L; t += 0.55) { const x = x0 + ((x1 - x0) * t) / L + (R() - 0.5) * (w - 0.6), z = z0 + ((z1 - z0) * t) / L + (R() - 0.5) * (w - 0.6), tall = R() < 0.5; if (tall) { for (let q = 0; q < 5; q++) tube(B.straw, [x, 0.05, z], [x + (R() - 0.5) * 0.35, 0.9 + R() * 0.5, z + (R() - 0.5) * 0.35], 0.03, 3); } else blob(R() < 0.5 ? B.shrub : B.shrub2, [x, 0.3, z], 0.4, 0.35, 0.4, R); } } };
  grassBed([[-1078, 172.2], [-1090, 167.9], [-1099, 162.6]], 1.5);
  grassBed([[-1097, 156.4], [-1106, 164.6]], 1.4);
  grassBed([[-1056.6, 155], [-1056.6, 166]], 1.2);
  // monument sign: low brick wall, cream cap and end pier, black plinth, cut letters (Exponent photos)
  const SW = [[-1077.4, 161.0], [-1069.4, 161.0], [-1069.4, 161.6], [-1077.4, 161.6]];
  const fs = makeFace(SW[3], SW[2], SW); // south face (+z)
  rBox(B.black, -1073.4, 161.3, 4.15, 0.42, 0, 0, 0.18, 1);
  rBox(B.brick, -1074.0, 161.3, 3.4, 0.3, 0, 0.18, 1.25, 1 / 1.02);
  rBox(B.cream, -1069.9, 161.3, 0.7, 0.34, 0, 0.18, 1.45, 1 / 1.5);
  rBox(B.cream, -1073.4, 161.3, 4.15, 0.38, 0, 1.25, 1.45, 1 / 1.5);
  K.sign(fs, 3.0, 0.62, 'SOUTH HALL', 0.42, { o: 0.32 - 0.3, color: '#a39a92', font: 'Optima, "Gill Sans", Candara, "Trebuchet MS", sans-serif', weight: '600', spacing: 0.06 });
  const fn = makeFace(SW[1], SW[0], SW); K.sign(fn, 4.0, 0.62, 'SOUTH HALL', 0.42, { o: 0.02, color: '#a39a92', font: 'Optima, "Gill Sans", Candara, "Trebuchet MS", sans-serif', weight: '600', spacing: 0.06 });
  // yellow modular benches, Adirondack chairs on the lawn, cafe tables on the plaza
  for (const [x, z, yaw] of [[-1083, 168.2, 0.5], [-1079.6, 169.6, 0.5], [-1063.5, 170.5, 0], [-1060.5, 168.2, 1.57]]) { rBox(B.yellow, x, z, 1.2, 0.55, yaw, 0, 0.45, 1); rBox(B.yellow, x, z, 1.25, 0.6, yaw, 0.45, 0.5, 1); }
  const adk = (x, z, yaw) => { const c = Math.cos(yaw), s = Math.sin(yaw); rBox(B.wfr, x, z, 0.36, 0.4, yaw, 0.32, 0.38, 1); const bx = x + s * 0.38, bz = z + c * 0.38; for (let q = 0; q < 4; q++) tube(B.wfr, [bx + c * (q * 0.2 - 0.3), 0.36, bz - s * (q * 0.2 - 0.3)], [bx + s * 0.25 + c * (q * 0.2 - 0.3), 1.0, bz + c * 0.25 - s * (q * 0.2 - 0.3)], 0.045, 4); for (const k of [-0.42, 0.42]) rBox(B.wfr, x + c * k, z - s * k, 0.05, 0.42, yaw, 0.55, 0.6, 1); };
  for (const [x, z, yaw] of [[-1092, 164, 2.6], [-1096.5, 169.5, 2.2], [-1090, 168.4, 2.9], [-1100, 168.5, 2.4], [-1066.5, 157.5, 0.2]]) adk(x, z, yaw);
  // cafe tables: black round table, four chairs (yellow and black, photo 01), market umbrella (dark grey or canvas)
  const cafe = (x, z, umb, a0 = R() * 6) => {
    vCyl(B.black, x, z, 0.42, 0.72, 0.76, 12); vCyl(B.black, x, z, 0.04, 0, 0.72, 6); vCyl(B.black, x, z, 0.28, 0, 0.03, 8);
    for (let q = 0; q < 4; q++) {
      const a = a0 + (q * Math.PI) / 2, cx = x + Math.cos(a) * 0.78, cz = z + Math.sin(a) * 0.78, yaw = Math.atan2(Math.cos(a), Math.sin(a));
      const m = (q + (a0 * 3 | 0)) % 3 ? B.yellow : B.black, bx = x + Math.cos(a) * 0.98, bz = z + Math.sin(a) * 0.98;
      rBox(m, cx, cz, 0.22, 0.22, yaw, 0.43, 0.47, 1); rBox(m, bx, bz, 0.22, 0.03, yaw, 0.47, 0.86, 1);
      for (const [dx, dz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) { const c = Math.cos(yaw), s = Math.sin(yaw); rBox(B.black, cx + c * dx + s * dz, cz - s * dx + c * dz, 0.015, 0.015, yaw, 0, 0.43, 1); }
    }
    if (umb) { vCyl(B.alum, x, z, 0.022, 0.76, 2.55, 5); vCyl(B.paint, x, z, 1.35, 2.15, 2.62, 12, umb, 0.07); vCyl(B.paint, x, z, 0.06, 2.62, 2.75, 6, umb); }
  };
  const UD = [0.3, 0.31, 0.33], UC = [0.86, 0.82, 0.72];
  for (const [x, z, u] of [[-1061, 158, UD], [-1065, 163.5, UC], [-1060.5, 163.4, 0], [-1093, 157.8, UC], [-1087.5, 157.6, UD], [-1082, 157.5, UC], [-1089.5, 161.6, 0], [-1084, 161.7, UD], [-1095, 161.2, 0]]) cafe(x, z, u);
  // young street trees in the plaza beds and grates (new planting): staked thin trunk, small open crown
  const young = (x, z, grate) => {
    if (grate) { rBox(B.black, x, z, 0.75, 0.75, 0, 0.066, 0.078, 1); }
    tube(B.wood, [x, 0, z], [x, 2.5, z], 0.065, 5, false, [0.6, 0.55, 0.5]);
    for (const dx of [-0.35, 0.35]) tube(B.wood, [x + dx, 0, z + 0.2], [x + dx, 1.5, z + 0.2], 0.025, 4);
    blob(B.shrub, [x, 3.5, z], 1.05, 1.2, 1.05, R); blob(B.shrub2, [x + 0.35, 4.2, z - 0.25], 0.8, 0.85, 0.8, R); blob(B.shrub, [x - 0.4, 3.0, z + 0.3], 0.7, 0.6, 0.7, R);
  };
  for (const [x, z, g] of [[-1084.5, 170.4, 0], [-1095.2, 165.3, 0], [-1069.5, 168.8, 1], [-1078, 165.5, 1], [-1059.4, 169.6, 1], [-1099, 158.6, 1], [-1071.2, 158.2, 1]]) young(x, z, g);
  // planters (black) flanking the entrance, trash/recycling, bike racks by the doors
  for (const [x, z] of [[-1072.5, 156.6], [-1059.2, 156.6]]) { rBox(B.black, x, z, 0.55, 0.55, 0, 0, 0.8, 1); blob(B.shrub, [x, 1.05, z], 0.55, 0.4, 0.55, R); }
  for (const [x, z] of [[-1076, 156.4], [-1058.5, 171.5]]) K.trash(x, z);
  K.bikeRack([-1086, 175.8 + 1.6], [-1076, 175.8 + 1.6], 0.65, true);
  K.bikeRack([-1040, 169.6], [-1030, 169.6], 0.5, true);
  K.bikeRack([-1062, 137.8], [-1052, 137.8], 0.4, true);
  // lamps: modern black pole lamps in the courtyard (photo), Purdue post lamps on the perimeter walks
  for (const [x, z] of [[-1084, 172], [-1062, 172.2], [-1094.5, 160], [-1074, 155.6]]) { vCyl(B.black, x, z, 0.12, 0, 0.4, 8); vCyl(B.black, x, z, 0.06, 0.4, 4.6, 8); rBox(B.black, x, z, 0.35, 0.18, 0.3, 4.6, 4.72, 1); rBox(B.lamp, x, z, 0.3, 0.14, 0.3, 4.58, 4.6, 1); }
  const lamps = [[-1130, 168], [-1115, 172.5], [-1050, 178], [-1030, 178], [-1010, 178], [-1002, 150], [-1002, 133], [-1020, 144], [-1048, 132.5], [-1090, 137.5]];
  for (const [x, z] of lamps) K.lamp(x, z);
  // trees: young street trees along the walks and the courtyard (new planting; ortho predates the building)
  const tl = [[-1068, 178.5], [-1046, 179], [-1025, 179.5], [-1003, 172], [-1003, 140], [-1092, 136], [-1030, 136.6], [-1124, 176], [-1136, 150], [-1130, 140], [-1013, 136]];
  const trees = K.trees(tl.filter(([x, z]) => inPad(x, z) && !inB(x, z, 3)), [0.5, 0.25]);
  for (const [x, z] of [[-1098, 132], [-1053, 131.8], [-1020, 171], [-1112, 170.8]]) { blob(B.shrub, [x, 0.5, z], 0.9, 0.6, 0.9, R); blob(B.shrub2, [x + 1.1, 0.4, z + 0.4], 0.7, 0.5, 0.7, R); }
  // west service dock (north arm, facing the Hillenbrand service yard)
  K.dumpster(-1086.5, 126.5, 0.66); K.dumpster(-1088.6, 128.2, 0.66, [0.25, 0.3, 0.45]);
  fillPoly(B.conc, [[-1081.6, 124], [-1093, 131.5], [-1088.5, 136], [-1081.2, 131]], 0.05, 0.33);

  // =========================================================== far ground

  const solids = [{ poly: RING, top: TOP }, { poly: [[-1077.4, 160.9], [-1069.2, 160.9], [-1069.2, 161.7], [-1077.4, 161.7]], top: 1.45 }];
  const view = { x: -1078, z: 185, yaw: 0.35 };
  return K.finish({
    id: ID, G, baseY, pad: PAD, C, FAR: 280, trees, solids, clear: [PAD], view,
    replaces: ['way/1558636642'],
    extra: { floors: NF },
  });
}
