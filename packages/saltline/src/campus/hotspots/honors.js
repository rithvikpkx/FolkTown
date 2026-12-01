// Honors College and Residences, North (HCRN, OSM way/470285119) and South (HCRS, way/518434567), Purdue 2014-16, generated in code.
// build(G, zone) -> { id, group, solids, update, stats }.
// Six-storey red-brown brick bars along Russell St (limestone ground-storey belt, punched windows with limestone sills/lintels) under steep dark
// shingle roofs with boxy dormers; tall gable ends with stacked glass-box bays framed in limestone (the HCRN entrance faces 3rd St); glass bays
// on the long faces rising into the roof; HCRN's two four-storey hip-roofed wings (straight + 45-degree diagonal) enclose the west courtyard.
// Site: the "Honors College & Residences" sign wall at 3rd/Russell, entrance walks, the courtyard's semicircular path and round plaza, lamps.
import { Kit, materials } from './lib/g4-west-kit.js';

const ID = 'honors';
const RN = [[-511.7, 34.5], [-508.9, 37.2], [-511.3, 39.7], [-505.1, 45.6], [-503.1, 43.5], [-501.6, 45], [-490.9, 33.9], [-484.8, 33.9], [-471.6, 33.8], [-471.6, 38.4], [-472.7, 38.4], [-472.6, 55.4], [-472.4, 71.6], [-471.3, 71.6], [-471.2, 75.9], [-491.1, 76.1], [-493.1, 74.1], [-501.6, 65.5], [-502.8, 66.8], [-504.8, 64.8], [-511.3, 71.2], [-509, 73.5], [-511.5, 75.9], [-503.6, 83.9], [-496.9, 90.6], [-483, 90.5], [-474, 90.4], [-474.1, 87.7], [-472.6, 87.7], [-470.8, 87.7], [-470.8, 93.6], [-466.5, 93.6], [-466.4, 99.4], [-465.4, 99.4], [-465.4, 100.1], [-460.4, 100.1], [-459, 100], [-455.2, 100], [-455.2, 99.3], [-453.8, 99.3], [-453.9, 94], [-449.6, 94], [-449.7, 85.3], [-449.1, 85.3], [-449.1, 79.5], [-449.1, 78.9], [-449.7, 78.9], [-449.9, 58.1], [-449.2, 58.1], [-449.2, 56.5], [-449.2, 51.7], [-449.9, 51.7], [-450, 44.1], [-450.1, 30.9], [-449.3, 30.9], [-449.4, 24.5], [-450.1, 24.5], [-450.1, 16], [-457.2, 16], [-457.2, 13.3], [-460.9, 13.3], [-464.3, 13.4], [-464.3, 16.3], [-471.3, 16.4], [-471.3, 21.4], [-475, 21.4], [-475, 19.6], [-489.5, 19.6], [-497.5, 19.7], [-509.9, 32.6]];
const RS = [[-470.8, 133.5], [-472.8, 133.5], [-472.7, 150.2], [-466.1, 150.2], [-466, 166.8], [-466.7, 166.8], [-466.7, 173.1], [-466, 173.1], [-465.8, 193.8], [-466.7, 193.8], [-466.6, 200.5], [-465.8, 200.5], [-465.7, 204], [-470.6, 204.1], [-470.6, 214.4], [-448.9, 214.2], [-448.9, 213.8], [-449, 208.5], [-444.6, 208.5], [-444.6, 208.2], [-444.8, 185.8], [-446.9, 185.8], [-446.9, 181.2], [-444.9, 181.2], [-445, 159], [-445, 158.5], [-450.4, 158.5], [-450.4, 156.9], [-450.4, 149.9], [-449.6, 149.9], [-449.6, 148.8], [-449.7, 142], [-448.9, 142], [-448.9, 140.9], [-448.9, 137.7], [-448.9, 135.5], [-449.7, 135.5], [-449.8, 127.2], [-454.2, 127.2], [-454.3, 121.6], [-455.4, 121.6], [-455.4, 120.8], [-459, 120.8], [-460.4, 120.9], [-465.5, 120.9], [-465.5, 121.6], [-466.4, 121.6], [-466.4, 127.3], [-470.8, 127.3]];
const BK = 1 / 1.5, A = 0.25;
const BAR = { gf: 4.3, fh: 3.1, nf: 5, pitch: 41 }, WING = { gf: 4.0, fh: 3.2, nf: 3, pitch: 40 };
const eaveOf = (o) => o.gf + o.fh * o.nf + 0.5;

export async function build(G = {}, zone = {}) {
  const M = materials();
  const k = new Kit(M);
  const R = (x0, x1, z0, z1, ax = 'z') => (ax === 'z' ? { c: [(x0 + x1) / 2, (z0 + z1) / 2], u: [0, 1], L: z1 - z0, W: x1 - x0 } : { c: [(x0 + x1) / 2, (z0 + z1) / 2], u: [1, 0], L: x1 - x0, W: z1 - z0 });
  const unit = (x, z) => { const l = Math.hypot(x, z); return [x / l, z / l]; };

  // ---------- facade: punched windows per floor, ground storey windows, limestone belts ----------
  // skip: [[s0, s1]] stations left blank (bays); pairs: windows in pairs with brick pier strips (wings)
  function facade(f, o, { skip = [], pairs = false, y0 = 0, step = 3.3, ground = true, doors = [] } = {}) {
    const E = eaveOf(o), holes = [], wins = [], free = (s0, s1) => !skip.some(([a, b]) => s1 > a - 0.3 && s0 < b + 0.3);
    if (f.L < 1.2) { k.wall('brickDeep', f, y0, E, BK); return; }
    if (pairs) {
      const n = Math.max(1, Math.floor(f.L / 4.6)), bw = f.L / n;
      for (let i = 0; i < n; i++) { const c = bw * (i + 0.5);
        if (i > 0) k.slab('brickDeep', f, bw * i - 0.32, 0.6, bw * i + 0.32, E - 0.3, 0, 0.14, BK);
        for (const d of [-0.67, 0.67]) { const s0 = c + d - 0.47, s1 = c + d + 0.47; if (!free(s0, s1)) continue;
          for (let fl = 0; fl <= o.nf; fl++) { const yb = fl ? o.gf + o.fh * (fl - 1) + 0.85 : 0.9, yt = fl ? yb + 1.75 : 3.1; holes.push([s0, yb, s1, yt]); wins.push([s0, yb, s1, yt]); } } }
    } else {
      const n = Math.max(1, Math.round(f.L / step)), sp = f.L / n;
      for (let i = 0; i < n; i++) { const c = sp * (i + 0.5), w = 1.05;
        if (!free(c - w / 2, c + w / 2)) continue;
        for (let fl = 1; fl <= o.nf; fl++) { const yb = o.gf + o.fh * (fl - 1) + 0.85; holes.push([c - w / 2, yb, c + w / 2, yb + 1.75]); wins.push([c - w / 2, yb, c + w / 2, yb + 1.75]); }
        if (ground) { const gw = Math.min(sp - 0.9, 2.3); if (free(c - gw / 2, c + gw / 2)) { holes.push([c - gw / 2, 0.75, c + gw / 2, 3.55]); wins.push([c - gw / 2, 0.75, c + gw / 2, 3.55, 2]); } } }
    }
    for (const [s0, s1] of doors) { holes.push([s0, 0, s1, 3.0]); wins.push([s0, 0, s1, 3.0, 2, true]); }
    k.wall('brickDeep', f, y0, E, BK, holes);
    for (const w of wins) k.win(f, w[0], w[1], w[2], w[3], { dep: 0.17, cols: w[4] || 1, rows: w[5] ? 1 : 2, rowsAt: w[4] && !w[5] ? [w[3] - 0.7] : null, sill: w[5] ? null : 'trim', lintel: 'trim', lintH: 0.22, interior: 0.35 });
    k.slab('trim', f, -0.03, Math.max(y0, 0), f.L + 0.03, Math.max(y0, 0) + 0.55, 0, 0.05, A); // water table
    k.slab('trim', f, -0.03, o.gf - 0.05, f.L + 0.03, o.gf + 0.3, 0, 0.09, A); // belt over the ground storey
    k.slab('trim', f, -0.03, E - 0.55, f.L + 0.03, E - 0.25, 0, 0.08, A); // frieze band under the eave
  }

  // ---------- glass-box bay on face f (s0..s1), projecting p, up to yTop; stone: limestone frame, base: limestone portal floors ----------
  function glassBay(f, s0, s1, p, o, yTop, { base = 0, door = false } = {}) {
    const W = s1 - s0, fr = 0.38, P = f.P;
    const sub = k.sub(f, s0, s1, p); // front plane
    const fl = (i) => (i === 0 ? 0 : o.gf + o.fh * (i - 1));
    // front: limestone side frames, spandrels, glass
    k.slab('stone', f, s0, 0, s0 + fr, yTop, 0, p + 0.08, A); k.slab('stone', f, s1 - fr, 0, s1, yTop, 0, p + 0.08, A);
    const yB = base ? fl(base) : 0;
    if (base) { // limestone portal storeys with a big window (and entrance)
      k.wall('stone', sub, 0, yB, A, [[fr + 0.5, door ? 0 : 0.8, W - fr - 0.5, o.gf - 0.4], [fr + 0.9, o.gf + 0.5, W - fr - 0.9, yB - 0.5]]);
      k.win(sub, fr + 0.5, door ? 0 : 0.8, W - fr - 0.5, o.gf - 0.4, { dep: 0.3, cols: door ? 3 : 4, rowsAt: [2.8], sill: null, rev: 'stone', glass: 'glassDark', interior: 0.5 });
      k.win(sub, fr + 0.9, o.gf + 0.5, W - fr - 0.9, yB - 0.5, { dep: 0.3, cols: 3, rows: 1, sill: 'stone', rev: 'stone', interior: 0.5 });
      if (door) k.slab('stone', sub, fr + 0.2, o.gf - 0.4, W - fr - 0.2, o.gf + 0.1, 0, 0.5, A);
    }
    const gT = yTop - 0.9;
    k.quad(k.b('glass'), sub, fr, yB, W - fr, gT, -0.12);
    k.quad(k.b('interior'), sub, fr, yB, W - fr, gT, -2.2);
    for (let i = Math.max(base, 1); i <= o.nf + 1; i++) { const y = fl(i); if (y >= gT) break; k.slab('white', sub, fr, y - 0.35, W - fr, y + 0.35, -0.12, 0.04, A); }
    const nc = Math.max(2, Math.round((W - 2 * fr) / 1.5)); for (let i = 1; i < nc; i++) { const s = fr + ((W - 2 * fr) * i) / nc; k.slab('frame', sub, s - 0.04, yB, s + 0.04, gT, -0.12, 0.0); }
    k.slab('stone', sub, 0, gT, W, yTop, -0.05, 0.08, A); // stone head
    // sides (glass between stone strips) and top
    for (const [s, sg] of [[s0, -1], [s1, 1]]) { const a = P(s, 0, 0), b = P(s, 0, p); let sf = k.face([a[0], a[2]], [b[0], b[2]]); if (sf.n[0] * f.t[0] * sg + sf.n[1] * f.t[1] * sg < 0) sf = k.face([b[0], b[2]], [a[0], a[2]]);
      k.wall('stone', sf, 0, yTop, A, p > 1.2 ? [[0.3, yB + 0.2, sf.L - 0.3, gT - 0.2]] : []); if (p > 1.2) k.quad(k.b('glass'), sf, 0.3, yB + 0.2, sf.L - 0.3, gT - 0.2, -0.1); }
    const c = [P(s0 - 0.08, 0, -0.5), P(s1 + 0.08, 0, -0.5), P(s1 + 0.08, 0, p + 0.15), P(s0 - 0.08, 0, p + 0.15)].map((q) => [q[0], q[2]]);
    k.prism('white', c, yTop, yTop + 0.35, 1, { bottom: true });
    k.prism('glass', [P(s0, 0, 0), P(s1, 0, 0), P(s1, 0, p), P(s0, 0, p)].map((q) => [q[0], q[2]]), 0, yTop, 1, { far: true, top: false });
  }

  // ---------- section: walls on chosen sides, roof, dormers, far LOD ----------
  // sides: [long -b, end +a, long +b, end -a] -> options object or null (hidden)
  function section(r, o, { ends = ['gable', 'gable'], sides = [{}, {}, {}, {}], dormers = null, top = Infinity }) {
    const E = eaveOf(o), ring = k.rring(r);
    for (let i = 0; i < 4; i++) { if (!sides[i]) continue; const f = k.face(ring[i], ring[(i + 1) % 4], ring); facade(f, o, sides[i]); }
    const rf = k.roof(r, { eave: E, pitch: o.pitch, ends, top, ov: 0.5, gov: 0.3, wall: 'brickDeep', wallK: BK, fascia: 'dark', mat: 'shingle' });
    if (dormers) for (const sb of [-1, 1]) { const ds = dormers[sb < 0 ? 0 : 1]; if (!ds) continue; for (const a of ds) k.dormer(r, rf, sb, a, dormers.w || 2.4, { eave: E, wh: 1.45, set: 0.9, clad: 'dark', cap: 'shingle', win: { frame: 'white' } }); }
    k.prism('brickDeep', ring, 0, E, BK, { far: true, top: false });
    return { E, rf, ring };
  }
  const along = (L, step, skip = []) => { const out = []; for (let a = -L / 2 + step / 2 + 1; a < L / 2 - 1; a += step) if (!skip.some(([p, q]) => a > p - 1.6 && a < q + 1.6)) out.push(a); return out; };

  // ======================= HCRN =======================
  const EB = eaveOf(BAR);
  { // main bar x -472.2..-450.0, z 16.2..93.8 (ridge N-S, gable ends)
    const r = R(-472.2, -450.0, 16.2, 93.8), L = r.L;
    const bayZ = [[24.5, 30.9], [51.7, 58.1], [78.9, 85.3]];
    const ring = k.rring(r), fE = k.face(ring[2], ring[3], ring), fW = k.face(ring[0], ring[1], ring);
    // which long side is east? rring: b = -W/2 side is v = (-uz, ux) = (-1, 0) -> b<0 means +x... compute by normal
    const east = fE.n[0] > 0 ? fE : fW, west = east === fE ? fW : fE;
    const sk = (f, zs) => zs.map(([z0, z1]) => [k.sAt(f, f.a[0], z0), k.sAt(f, f.a[0], z1)].sort((a, b) => a - b));
    const sides = [null, null, null, null];
    const nF = k.face(ring[3], ring[0], ring), sF = k.face(ring[1], ring[2], ring); // ends at a = -L/2 (north, z 16.2) and +L/2 (south)
    facade(east, BAR, { skip: sk(east, bayZ) });
    facade(west, BAR, { skip: sk(west, [[19.0, 34.5], [75.5, 91.0]]) });
    // west wall behind the wings above the wing roofs
    for (const [z0, z1] of [[19.0, 34.5], [75.5, 91.0]]) { const f = k.sub(west, ...[k.sAt(west, west.a[0], z0), k.sAt(west, west.a[0], z1)].sort((a, b) => a - b)); k.wall('brickDeep', f, 0, EB, BK); }
    const nS = [k.sAt(nF, -464.3, nF.a[1]), k.sAt(nF, -457.2, nF.a[1])].sort((a, b) => a - b);
    facade(nF, BAR, { skip: [[nS[0] - 2.2, nS[1] + 0.3]], step: 3.6 });
    const sS = [k.sAt(sF, -466.4, sF.a[1]), k.sAt(sF, -453.8, sF.a[1])].sort((a, b) => a - b);
    facade(sF, BAR, { skip: [sS], step: 3.6 });
    const rf = k.roof(r, { eave: EB, pitch: BAR.pitch, ends: ['gable', 'gable'], ov: 0.5, gov: 0.35, wall: 'brickDeep', wallK: BK, fascia: 'trim', mat: 'shingle' });
    k.prism('brickDeep', ring, 0, EB, BK, { far: true, top: false });
    // dormers: east side between bays, west side (courtyard) between wings
    const aZ = (z) => z - r.c[1];
    const eastSb = east === fE ? 1 : -1;
    for (const sb of [-1, 1]) { const sk2 = (sb === eastSb ? bayZ : []).map(([a, b]) => [aZ(a), aZ(b)]); for (const a of along(L, 5.6, sk2)) k.dormer(r, rf, sb, a, 2.5, { eave: EB, wh: 1.45, set: 0.9, clad: 'dark', cap: 'shingle', win: { frame: 'white' } }); }
    // east glass bays rising into the roof
    for (const [z0, z1] of bayZ) { const s = [k.sAt(east, east.a[0], z0), k.sAt(east, east.a[0], z1)].sort((a, b) => a - b); glassBay(east, s[0], s[1], 0.75, BAR, EB + 2.6); }
    // north entrance bay (3rd St): limestone portal storeys + glass box, flat top inside the gable
    glassBay(nF, nS[0], nS[1], 2.75, BAR, EB + 3.0, { base: 2, door: true });
    k.slab('stone', nF, nS[1], 0, nS[1] + 2.0, EB - 0.6, 0, 0.35, A); // limestone pier beside the bay
    glassBay(sF, sS[0], sS[1], 5.6, BAR, EB + 2.2, { base: 1 });
    // stone gable coping (parapet) on both ends
    for (const e of [-1, 1]) { const tn = rf.tn, W2 = r.W / 2; for (const sb of [-1, 1]) { const p0 = k.rpt(r, e * (L / 2 + 0.2), sb * (W2 + 0.35)), p1 = k.rpt(r, e * (L / 2 + 0.2), 0); const B = k.b('trim'); const y0 = EB - 0.2, y1 = EB + W2 * tn + 0.25; B.q([p0[0], y0, p0[1]], [p1[0], y1, p1[1]], [p1[0], y1 + 0.45, p1[1]], [p0[0], y0 + 0.45, p0[1]]); } }
  }
  // NW wing: straight x -497.5..-472.2, z 19.6..33.9 (ridge E-W) + diagonal to the NW end
  { const r = R(-497.5, -472.2, 19.6, 33.9, 'x');
    section(r, WING, { ends: ['hip', 'gable'], sides: [{ pairs: true }, null, { pairs: true }, null], dormers: { 0: along(r.L, 6.2), 1: along(r.L, 6.2), w: 2.3 } });
    const u = unit(-0.693, 0.721), E = [-506.45, 39.55], Ld = 20.5, rd = { c: [E[0] - u[0] * Ld / 2, E[1] - u[1] * Ld / 2], u, L: Ld, W: 14.6 };
    section(rd, WING, { ends: ['hip', 'hip'], sides: [{ pairs: true }, { pairs: true }, { pairs: true }, null], dormers: { 0: along(Ld, 6.2), 1: along(Ld, 6.2), w: 2.3 } }); }
  // SW wing: straight x -496.9..-472.2, z 76..90.5 + diagonal to the SW end
  { const r = R(-496.9, -472.2, 76.0, 90.5, 'x');
    section(r, WING, { ends: ['hip', 'gable'], sides: [{ pairs: true }, null, { pairs: true }, null], dormers: { 0: along(r.L, 6.2), 1: along(r.L, 6.2), w: 2.3 } });
    const u = unit(-0.705, -0.709), E = [-506.9, 67.9], Ld = 23.0, rd = { c: [E[0] - u[0] * Ld / 2, E[1] - u[1] * Ld / 2], u, L: Ld, W: 14.5 };
    section(rd, WING, { ends: ['hip', 'hip'], sides: [{ pairs: true }, { pairs: true }, { pairs: true }, null], dormers: { 0: along(Ld, 6.2), 1: along(Ld, 6.2), w: 2.3 } }); }

  // ======================= HCRS =======================
  const gableBar = (r, { nBay = null, sBay = null, eBays = [], wBays = [], ends = ['gable', 'gable'], hide = [] }) => {
    const ring = k.rring(r), L = r.L, fs = [0, 1, 2, 3].map((i) => k.face(ring[i], ring[(i + 1) % 4], ring));
    const east = fs[0].n[0] > 0.5 ? fs[0] : fs[2], west = east === fs[0] ? fs[2] : fs[0], nF = fs[3], sF = fs[1];
    const zs = (f, list) => list.map(([z0, z1]) => [k.sAt(f, f.a[0], z0), k.sAt(f, f.a[0], z1)].sort((a, b) => a - b));
    const xs = (f, x0, x1) => [k.sAt(f, x0, f.a[1]), k.sAt(f, x1, f.a[1])].sort((a, b) => a - b);
    if (!hide.includes('e')) facade(east, BAR, { skip: zs(east, eBays) });
    if (!hide.includes('w')) facade(west, BAR, { skip: zs(west, wBays) });
    if (!hide.includes('n')) facade(nF, BAR, { skip: nBay ? [xs(nF, nBay[0] - 2, nBay[1])] : [], step: 3.6 });
    if (!hide.includes('s')) facade(sF, BAR, { skip: sBay ? [xs(sF, sBay[0], sBay[1])] : [], step: 3.6 });
    const rf = k.roof(r, { eave: EB, pitch: BAR.pitch, ends, ov: 0.5, gov: 0.35, wall: 'brickDeep', wallK: BK, fascia: 'trim', mat: 'shingle' });
    k.prism('brickDeep', ring, 0, EB, BK, { far: true, top: false });
    const eastSb = east === fs[2] ? 1 : -1;
    for (const sb of [-1, 1]) { const sk2 = (sb === eastSb ? eBays : wBays).map(([a, b]) => [a - r.c[1], b - r.c[1]]); for (const a of along(L, 5.6, sk2)) k.dormer(r, rf, sb, a, 2.5, { eave: EB, wh: 1.45, set: 0.9, clad: 'dark', cap: 'shingle', win: { frame: 'white' } }); }
    for (const [z0, z1] of eBays) { const s = zs(east, [[z0, z1]])[0]; glassBay(east, s[0], s[1], 0.8, BAR, EB + 2.6); }
    for (const [z0, z1] of wBays) { const s = zs(west, [[z0, z1]])[0]; glassBay(west, s[0], s[1], 0.75, BAR, EB + 2.6); }
    if (nBay) { const s = xs(nF, nBay[0], nBay[1]); glassBay(nF, s[0], s[1], nBay[2], BAR, EB + 3.0, { base: 2, door: true }); }
    if (sBay) { const s = xs(sF, sBay[0], sBay[1]); glassBay(sF, s[0], s[1], sBay[2], BAR, EB + 2.2, { base: 1 }); }
    for (const e of [-1, 1]) { if (ends[e < 0 ? 0 : 1] !== 'gable') continue; const W2 = r.W / 2; for (const sb of [-1, 1]) { const p0 = k.rpt(r, e * (L / 2 + 0.2), sb * (W2 + 0.35)), p1 = k.rpt(r, e * (L / 2 + 0.2), 0); const y0 = EB - 0.2, y1 = EB + W2 * rf.tn + 0.25; k.b('trim').q([p0[0], y0, p0[1]], [p1[0], y1, p1[1]], [p1[0], y1 + 0.45, p1[1]], [p0[0], y0 + 0.45, p0[1]]); } }
  };
  gableBar(R(-470.8, -449.7, 127.2, 158.5), { nBay: [-466.4, -454.2, 6.4], eBays: [[135.5, 142.0]], wBays: [] });
  k.prism('brickDeep', [[-472.8, 133.5], [-470.75, 133.5], [-470.75, 150.2], [-472.8, 150.2]], 0, EB - 0.4, BK, { far: false }); // west projection
  { const f = k.face([-472.8, 133.5], [-472.8, 150.2]); const o = f.n[0] < 0 ? f : k.face([-472.8, 150.2], [-472.8, 133.5]); facade(o, BAR, {}); k.flat('roofFlat', [[-472.8, 133.5], [-470.75, 133.5], [-470.75, 150.2], [-472.8, 150.2]], EB - 0.4, 0.3); }
  gableBar(R(-466.0, -444.9, 158.5, 204.2), { eBays: [[181.2, 185.8]], wBays: [[166.8, 173.1], [193.8, 200.5]], ends: ['gable', 'gable'] });
  gableBar(R(-470.6, -448.9, 204.0, 214.3), { ends: ['gable', 'gable'], hide: ['n'] });

  // ======================= site =======================
  // sign wall at 3rd / Russell (faces north-east)
  { const a = [-453.5, 8.9], b = [-444.6, 8.9]; const f = k.face(b, a); const o = f.n[1] < 0 ? f : k.face(a, b);
    k.prism('brickDeep', [[a[0], a[1] - 0.25], [b[0], b[1] - 0.25], [b[0], b[1] + 0.25], [a[0], a[1] + 0.25]], 0, 1.05, BK);
    k.prism('trim', [[a[0] - 0.08, a[1] - 0.33], [b[0] + 0.08, b[1] - 0.33], [b[0] + 0.08, b[1] + 0.33], [a[0] - 0.08, a[1] + 0.33]], 1.05, 1.22, A, { bottom: true });
    const p = o.P(o.L / 2, 0.66, 0.26); k.sign('Honors College & Residences', { x: p[0], y: p[1], z: p[2], n: o.n, w: 6.8, opts: { font: '600 110px "Times New Roman", Georgia, serif', color: '#ece6d8', spacing: 4, h: 150 } }); }
  // walks: HCRN entrance from 3rd St, HCRS north entrance, courtyard semicircle + round plaza
  k.flat('walk', [[-465.0, 8.6], [-456.5, 8.6], [-456.5, 13.35], [-465.0, 13.35]], 0.035);
  k.flat('walk', [[-467.0, 113.5], [-453.6, 113.5], [-453.6, 120.8], [-467.0, 120.8]], 0.035);
  { const pts = []; for (let i = 0; i <= 24; i++) { const a = -Math.PI / 2 + (i / 24) * Math.PI; pts.push([-474.5 - Math.cos(a) * 0 - 18 * Math.cos(a) * 1, 55 + 18 * Math.sin(a)]); } k.ribbonQ('walk', pts, 2.4, 0.035); }
  { const ring = []; for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; ring.push([-482 + Math.cos(a) * 5, 54 + Math.sin(a) * 5]); } k.flat('pave', ring, 0.04, 0.25); k.cyl('trim', -482, 54, 1.4, 0, 0.5, 16); k.cyl('shrub', -482, 54, 1.2, 0.5, 0.9, 12); }
  k.ribbonQ('walk', [[-482, 49], [-482, 37]], 2.0, 0.035); k.ribbonQ('walk', [[-482, 59], [-482, 73]], 2.0, 0.035); k.ribbonQ('walk', [[-477, 54], [-472.6, 54]], 2.4, 0.035);
  for (const [x, z] of [[-466.5, 9.5], [-455.0, 9.5], [-443.0, 40], [-443.0, 75], [-443.0, 110], [-443.0, 150], [-443.0, 190], [-468.5, 113.5], [-452.0, 113.5]]) k.lamp(x, z, 4.2);

  const { group, tris, trisFar, draws, drawsFar } = k.finish(ID, [-470, 110], 260);
  return { id: ID, group, solids: [RN, RS], stats: { tris, trisFar, draws, drawsFar }, update() {} };
}
