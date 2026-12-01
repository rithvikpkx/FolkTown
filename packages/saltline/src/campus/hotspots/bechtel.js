// Bechtel Innovation Design Center (Purdue BIDC, OSM way/693623661, ArcGIS #767, 2016-17), generated in code. build(G, zone) -> { id, group, solids, update, stats }.
// Three-level (ground + two glazed floors, 34,465 sf) maker space on 3rd St at Russell St: the south face is a full-height aluminium curtain wall (timber fins behind the glass) inside a
// thick silver canted fascia frame, a dark band carrying "BECHTEL INNOVATION DESIGN CENTER" over a recessed ground-floor glazing line with dark
// grey piers and the SW entrance, sunshade louvres at the SW corner, silver metal-panel ends with a dark ribbed upper band on Russell St,
// a brick rear with loading doors and a clipped-hexagon clerestory roof monitor.
import { DoubleSide, MeshStandardMaterial } from 'three';
import { Kit, materials, panelTex } from './lib/g4-west-kit.js';

const ID = 'bechtel';
const RING = [[-416.5, -37.3], [-417.8, -37.3], [-417.9, -16.9], [-418.6, -16.9], [-418.7, -9.4], [-386.5, -9.3], [-386.5, -10.7], [-382.2, -10.7], [-382.2, -42.9], [-416.5, -43]];
const H = 11.4, HF = 12.5, GB = 4.0, BAND = 4.8, FL2 = 8.1, BK = 1 / 1.5;

export async function build(G = {}, zone = {}) {
  const env = null;
  const M = materials({
    ribbed: new MeshStandardMaterial({ side: DoubleSide, map: panelTex({ base: [118, 122, 126], pw: 4, ph: 0.5, ribs: 3, seed: 8 }), metalness: 0.5, roughness: 0.45 }),
    panelBig: new MeshStandardMaterial({ side: DoubleSide, map: panelTex({ base: [196, 200, 204], pw: 1.33, ph: 2.0, seed: 6 }), metalness: 0.45, roughness: 0.35 }),
    pier: new MeshStandardMaterial({ side: DoubleSide, map: panelTex({ base: [92, 95, 99], pw: 1.0, ph: 1.0, seed: 9 }), metalness: 0.35, roughness: 0.5 }),
    fasc: new MeshStandardMaterial({ side: DoubleSide, color: 0xd3d7db, metalness: 0.25, roughness: 0.4 }),
    glassCw: new MeshStandardMaterial({ side: DoubleSide, color: 0x6a8296, metalness: 0.45, roughness: 0.04, transparent: true, opacity: 0.42, depthWrite: false }),
    interiorB: new MeshStandardMaterial({ side: DoubleSide, color: 0xe6cc9c, emissive: 0x7a5428, roughness: 0.9 }),
    ceilLit: new MeshStandardMaterial({ side: DoubleSide, color: 0xf4f0e6, emissive: 0x9a9080, roughness: 0.8 }),
    woodLit: new MeshStandardMaterial({ side: DoubleSide, color: 0xc07a3c, emissive: 0x4a2408, roughness: 0.7 }),
    duct: new MeshStandardMaterial({ side: DoubleSide, color: 0xb8bcc0, metalness: 0.5, roughness: 0.4 }),
  });
  void env;
  const k = new Kit(M), A = 0.25;
  const S = k.face([-418.7, -9.4], [-386.5, -9.3], RING); // south face, s = 0 at the west end
  const L = S.L; // ~32.2

  // ---------- south ground floor: dark grey piers, recessed glazing, SW entrance portal ----------
  const piers = [[0, 1.3], [7.6, 8.6], [14.6, 15.4], [21.6, 22.4]];
  for (const [a, b] of piers) k.slab('pier', S, a, 0, b, GB, -1.0, 0.0, A);
  k.slab('pier', S, 1.3, GB - 0.9, 7.6, GB, -0.2, 0.0, A); // entrance head
  const gl = (s0, s1, o, cols, door) => { k.quad(k.b('glassCw'), S, s0, 0.05, s1, GB - 0.15, o); const fr = (a0, b0, a1, b1) => k.slab('alum', S, a0, b0, a1, b1, o - 0.04, o + 0.06); fr(s0, 0, s1, 0.08); fr(s0, GB - 1.0, s1, GB - 0.92); fr(s0, GB - 0.2, s1, GB - 0.12); for (let i = 0; i <= cols; i++) { const s = s0 + ((s1 - s0) * i) / cols; fr(s - 0.04, 0, s + 0.04, GB - 0.12); } if (door) { const m = (s0 + s1) / 2; fr(m - 0.95, 2.3, m + 0.95, 2.36); k.slab('alum', S, m - 0.03, 0, m + 0.03, 2.3, o - 0.04, o + 0.07); } };
  gl(1.3, 7.6, -0.2, 4, true); gl(8.6, 14.6, -1.0, 4); gl(15.4, 21.6, -1.0, 4); gl(22.4, 30.2, -1.0, 5);
  k.quad(k.b('interiorB'), S, 1.3, 0, 30.2, GB, -6.5); // lit interior back plane
  { const B = k.b('dark'), P = S.P; B.q(P(1.3, GB - 0.12, 0), P(30.2, GB - 0.12, 0), P(30.2, GB - 0.12, -6.5), P(1.3, GB - 0.12, -6.5)); } // ground ceiling / soffit
  k.flat('pave', [S.P(1.3, 0, 0), S.P(30.2, 0, 0), S.P(30.2, 0, -1.0), S.P(1.3, 0, -1.0)].map((p) => [p[0], p[2]]), 0.03, 0.3);
  // ---------- projecting soffit, dark sign band and letters ----------
  k.slab('fasc', S, -0.6, GB - 0.12, 30.2, GB + 0.06, -0.2, 0.55, 1);
  k.slab('dark', S, 0, GB + 0.06, 30.2, BAND, -0.1, 0.12, 1);
  k.sign('BECHTEL INNOVATION DESIGN CENTER', { ...(() => { const p = S.P(11.6, (GB + BAND) / 2 + 0.03, 0.14); return { x: p[0], y: p[1], z: p[2] }; })(), n: S.n, w: 19.5, opts: { font: 'bold 120px Arial, Helvetica, sans-serif', color: '#dfe3e6', spacing: 34, h: 150 } });
  // ---------- curtain wall 5.5..10.0, mullions 1.5 m, transoms; timber fins behind; interior ----------
  const cw = (f, s0, s1, mod = 1.5, fins = true) => {
    k.quad(k.b('glassCw'), f, s0, BAND, s1, H, 0.02);
    const fr = (a0, b0, a1, b1, d = 0.22) => k.slab('alum', f, a0, b0, a1, b1, -0.05, d);
    const n = Math.round((s1 - s0) / mod);
    for (let i = 0; i <= n; i++) { const s = s0 + ((s1 - s0) * i) / n; const w = i % 3 ? 0.06 : 0.1; fr(s - w, BAND, s + w, H, i % 3 ? 0.2 : 0.34); }
    for (const y of [BAND, 6.45, 9.75, H - 0.12]) fr(s0, y, s1, y + 0.1, 0.2);
    fr(s0, FL2 - 0.16, s1, FL2 + 0.14, 0.3); // heavy transom at the second-floor line
    if (fins) for (let s = s0 + 2.25; s < s1 - 1; s += 4.5) k.slab('woodLit', f, s - 0.3, BAND, s + 0.3, H, -0.9, -0.3, 1);
    k.quad(k.b('interiorB'), f, s0, BAND, s1, H, -7.0);
    const P = f.P, W = k.b('ceilLit'), D = k.b('dark');
    W.q(P(s0, FL2 - 0.45, -0.1), P(s1, FL2 - 0.45, -0.1), P(s1, FL2 - 0.45, -7), P(s0, FL2 - 0.45, -7)); // level-2 ceiling
    D.q(P(s0, FL2 + 0.02, -0.1), P(s1, FL2 + 0.02, -0.1), P(s1, FL2 + 0.02, -7), P(s0, FL2 + 0.02, -7)); // level-3 floor
    k.slab('dark', f, s0, FL2 - 0.45, s1, FL2 + 0.02, -0.5, -0.15, 1); // slab edge behind the glass
    W.q(P(s0, H - 0.6, 0), P(s1, H - 0.6, 0), P(s1, H - 0.6, -7), P(s0, H - 0.6, -7)); // top ceiling
    D.q(P(s0, BAND + 0.02, -0.1), P(s1, BAND + 0.02, -0.1), P(s1, BAND + 0.02, -7), P(s0, BAND + 0.02, -7));
    // exposed round ducts under the top ceiling (photo) and a guard rail at level 3
    for (let s = s0 + 1; s < s1 - 1; s += 7) k.slab('duct', f, s, H - 1.3, Math.min(s + 6, s1 - 0.5), H - 0.75, -3.2, -2.4, 1);
    k.slab('alum', f, s0, FL2 + 1.0, s1, FL2 + 1.06, -0.45, -0.4, 1);
  };
  cw(S, 0, 30.2);
  // sunshade louvres wrap the SW corner onto the first two south bays (photo: tour-Bechtel)
  for (const [a, b] of [[0.15, 2.95], [3.15, 5.95]]) { for (let y = BAND + 0.5; y < H - 0.3; y += 0.62) k.slab('fasc', S, a, y, b, y + 0.035, 0.25, 1.05); for (const s of [a, b]) k.slab('fasc', S, s - 0.06, BAND, s + 0.06, H, 0.2, 1.1); }
  // east end: silver panel column, full height
  k.slab('panelBig', S, 30.2, 0, L + 0.02, HF, -0.01, 0.35, A);
  // ---------- canted silver fascia frame (south + wrapping the west curtain-wall return) ----------
  const fascia = (f, s0, s1, ext = [0, 0]) => {
    const B = k.b('fasc'), P = f.P, a = s0 - ext[0], b = s1 + ext[1];
    B.q(P(a, H, 0.35), P(b, H, 0.35), P(b, HF, 0.95), P(a, HF, 0.95)); // canted front
    B.q(P(a, HF, 0.95), P(b, HF, 0.95), P(b, HF, -0.4), P(a, HF, -0.4)); // cap
    B.q(P(a, H, -0.05), P(b, H, -0.05), P(b, H, 0.35), P(a, H, 0.35)); // soffit
    for (const s of [a, b]) B.q(P(s, H, -0.05), P(s, H, 0.35), P(s, HF, 0.95), P(s, HF, -0.4));
  };
  fascia(S, -0.85, L, [0, 0]);

  // ---------- west (Russell St) faces ----------
  const W1 = k.face([-418.7, -9.4], [-418.6, -16.9], RING); // curtain wall return with louvres (s = 0 at the south corner?)
  const sw = k.sAt(W1, -418.7, -9.4) < 1 ? (s) => s : (s) => W1.L - s; // station measured from the SW corner
  { const s0 = Math.min(sw(0), sw(W1.L)), s1 = Math.max(sw(0), sw(W1.L));
    k.slab('pier', W1, s0, 0, s1, GB, -1.0, 0.0, A); // ground: dark panel wall (photo: bins and a door)
    k.slab('dark', W1, s0, GB, s1, BAND, -0.1, 0.12, 1); k.slab('fasc', W1, s0 - 0.6, GB - 0.12, s1, GB + 0.06, -0.2, 0.55, 1);
    cw(W1, s0, s1, 1.5, false);
    fascia(W1, s0, s1, [0.85, 0.85]);
    // horizontal sunshade louvres in three stacks, 0.7 m deep, every 0.33 m
    const L1 = k.b('alum');
    for (const [a, b] of [[0.4, 2.6], [2.9, 5.1], [5.4, 7.2]]) { const aa = sw(a), bb = sw(b), lo = Math.min(aa, bb), hi = Math.max(aa, bb);
      for (let y = BAND + 0.5; y < H - 0.3; y += 0.62) k.slab('fasc', W1, lo, y, hi, y + 0.035, 0.25, 1.05);
      for (const s of [lo, hi]) k.slab('fasc', W1, s - 0.06, BAND, s + 0.06, H, 0.2, 1.1); }
    void L1; }
  const W2 = k.face([-417.9, -16.9], [-417.8, -37.3], RING);
  { const sA = k.sAt(W2, -417.85, -30), sB = k.sAt(W2, -417.8, -37.3), sN = [Math.min(sA, sB), Math.max(sA, sB)]; // brick base toward the north end
    k.wall('panelBig', W2, 0, FL2, A, [[sN[0], 0, sN[1], 4.2]]);
    k.wall('brickRed', k.sub(W2, sN[0], sN[1]), 0, 4.2, BK); k.slab('trim', W2, sN[0], 4.1, sN[1], 4.3, 0, 0.05);
    k.wall('ribbed', W2, FL2, H, A, [], 0.12); k.slab('alum', W2, 0, FL2 - 0.1, W2.L, FL2 + 0.05, 0, 0.16);
    for (let s = 1.6; s < W2.L - 0.5; s += 2.66) k.slab('panelBig', W2, s - 0.04, 0, s + 0.04, FL2, 0, 0.12, A); // deep panel reveals
    fascia(W2, 0, W2.L, [0, 0]);
    const d0 = k.sAt(W2, -417.85, -24.5); k.win(W2, Math.abs(d0) - 0.9, 0, Math.abs(d0) + 0.9, 2.4, { dep: 0.1, cols: 2, sill: null, glass: 'glassDark' }); }
  for (const [a, b] of [[[-418.6, -16.9], [-417.9, -16.9]], [[-417.8, -37.3], [-416.5, -37.3]]]) { const f = k.face(a, b, RING); k.wall('panelBig', f, 0, H, A); fascia(f, 0, f.L, [0, 0]); }
  // ---------- rear brick (north + NW jog), loading doors ----------
  for (const [a, b] of [[[-416.5, -37.3], [-416.5, -43]], [[-416.5, -43], [-382.2, -42.9]]]) {
    const f = k.face(a, b, RING), doors = f.L > 20 ? [[6, 0, 9.5, 4.2], [11, 0, 14.5, 4.2], [20, 0, 21.2, 2.3]] : [], wins = [];
    if (f.L > 20) for (let s = 24; s < f.L - 1; s += 3.2) { wins.push([s - 0.6, 5.4, s + 0.6, 7.2]); wins.push([s - 0.6, 8.8, s + 0.6, 10.6]); }
    k.wall('brickRed', f, 0, H, BK, [...doors, ...wins]);
    for (const d of doors) { k.quad(k.b('ribbed'), f, d[0], d[1], d[2], d[3], -0.15, A); k.slab('dark', f, d[0] - 0.1, d[3], d[2] + 0.1, d[3] + 0.25, 0, 0.1); }
    for (const w of wins) k.win(f, w[0], w[1], w[2], w[3], { dep: 0.15, cols: 1, rows: 2, sill: 'trim' });
    k.slab('alum', f, -0.05, H, f.L + 0.05, HF - 0.3, -0.3, 0.12, A);
  }
  // ---------- east faces ----------
  for (const [a, b] of [[[-386.5, -9.3], [-386.5, -10.7]], [[-386.5, -10.7], [-382.2, -10.7]], [[-382.2, -10.7], [-382.2, -42.9]]]) {
    const f = k.face(a, b, RING);
    if (f.L > 10) { k.wall('panelBig', f, 0, FL2, A, [[3, 0, 5, 2.4]]); k.win(f, 3, 0, 5, 2.4, { dep: 0.1, cols: 2, sill: null, glass: 'glassDark' }); k.wall('ribbed', f, FL2, H, A, [], 0.12); k.slab('alum', f, 0, FL2 - 0.1, f.L, FL2 + 0.05, 0, 0.16); for (let s = 1.6; s < f.L - 0.5; s += 2.66) k.slab('panelBig', f, s - 0.04, 0, s + 0.04, FL2, 0, 0.12, A); }
    else k.wall('panelBig', f, 0, HF, A);
    fascia(f, 0, f.L, [0, 0]);
  }
  // ---------- roof: membrane, clerestory monitor, mechanical units ----------
  k.flat('roofFlat', RING, HF - 0.35, 0.3);
  const MON = [[-408, -28.5], [-405, -34], [-388, -34], [-385, -28.5], [-388, -23], [-405, -23]];
  for (let i = 0; i < MON.length; i++) { const f = k.face(MON[i], MON[(i + 1) % MON.length], MON); k.wall('panelBig', f, HF - 0.35, HF + 0.65, A); k.quad(k.b('glassDark'), f, 0, HF + 0.65, f.L, HF + 1.95, 0); for (let s = 0; s <= f.L; s += f.L / Math.max(1, Math.round(f.L / 1.6))) k.slab('alum', f, s - 0.04, HF + 0.65, s + 0.04, HF + 1.95, 0, 0.08); }
  k.prism('alum', MON.map(([x, z]) => [-396.5 + (x + 396.5) * 1.03, -28.5 + (z + 28.5) * 1.06]), HF + 1.95, HF + 2.25, 1, { bottom: true });
  k.box('alum', -416, HF - 0.35, -40, -409, HF + 1.6, -31); k.box('alum', -415, HF - 0.35, -28, -410.5, HF + 1.2, -21); k.box('dark', -380 - 3.5, HF - 0.35, -41.5, -380 - 1, HF + 0.8, -38);
  // ---------- site: planting bed with grasses, lamps ----------
  { k.flat('mulch', [S.P(8.6, 0, 0), S.P(30.2, 0, 0), S.P(30.2, 0, 1.6), S.P(8.6, 0, 1.6)].map((p) => [p[0], p[2]]), 0.03, 0.3);
    for (let s = 9.0; s < 30; s += 0.7) { const p = S.P(s, 0, 0.8 + Math.sin(s * 3) * 0.3); k.tuft(p[0], p[2], 0.5, s % 3 < 1.5 ? 0.9 : 0.7, s % 5 < 2 ? 'grassGreen' : 'grass'); } }
  k.flat('walk', [S.P(0, 0, 0), S.P(8.6, 0, 0), S.P(8.6, 0, 1.6), S.P(0, 0, 1.6)].map((p) => [p[0], p[2]]), 0.035, 0.25);
  for (const [x, z] of [[-404, -6.6], [-389.5, -6.6], [-421.5, -24], [-421.5, -38]]) k.lamp(x, z, 4.2);
  k.box('dark', -417.2, 0, -8.6, -416.4, 1.0, -7.9); k.box('dark', -416.2, 0, -8.6, -415.4, 1.0, -7.9); // bins at the SW corner

  // ---------- far LOD ----------
  k.prism('panelBig', RING, 0, HF, A, { far: true });
  { const B = k.f('glassDark'), P = S.P; B.q(P(1.3, BAND, 0.05), P(30.2, BAND, 0.05), P(30.2, H, 0.05), P(1.3, H, 0.05)); B.q(P(1.3, 0, 0.05), P(30.2, 0, 0.05), P(30.2, GB, 0.05), P(1.3, GB, 0.05)); k.f('dark').q(P(0, GB, 0.06), P(30.2, GB, 0.06), P(30.2, BAND, 0.06), P(0, BAND, 0.06)); }
  k.prism('glassDark', MON, HF, HF + 1.95, 1, { far: true });

  const { group, tris, trisFar, draws, drawsFar } = k.finish(ID, [-400, -26]);
  return { id: ID, group, solids: [RING], stats: { tris, trisFar, draws, drawsFar }, update() {} };
}
