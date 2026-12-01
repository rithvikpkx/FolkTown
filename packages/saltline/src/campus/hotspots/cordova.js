// France A. Córdova Recreational Sports Center (CoRec, OSM way/128488703; 1957 brick Co-Rec, 2012 expansion by Moody Nolan / RDG), W side of N. Martin Jischke Dr.
// build(G, zone) -> { id, group, solids, update, stats }.
// Form (tour-Cordova.jpg from the E across Jischke Dr; Street View 2026 E and NE; Wikimedia Commons; aerial ortho):
//   * entrance: a 3-storey glass box on the angled front (-655.3,-128.5)->(-665.6,-164.1), recessed glazed ground floor under the
//     "FRANCE A. CÓRDOVA RECREATIONAL SPORTS CENTER" sign band, the rock-climbing wall seen through the glass, a cantilevered wedge roof
//     with a white fascia and a soffit that slopes up to the outer edge, a white full-height pier at the north end;
//   * south of it a 2-storey glazed wing (cream precast piers ~6 m, blue spandrel band at the floor line, cream fascia), then the old
//     red-brick Co-Rec wall along Jischke Dr (z -46..-85); the same glazed wing wraps the south face on Stadium Ave;
//   * north of it the red-brick north gym (13.5 m, tall slot windows); white precast middle block (16 m); raised central gym (14.5 m).
// m: measured (OSM ring, aerial, Street View pixel offsets at known pano positions); g: guessed.
import { CanvasTexture, SRGBColorSpace } from 'three';
import { std } from './lib/common.js';
import { cv, ctex, kit, pbr, simplify } from './lib/g5-farwest-kit.js';
import data from './data/cordova.json';

const SB = [1 / 1.9, 1 / 0.95]; // bricks085 tile 1.9 x 0.95 m
// m: OSM ring with the jogged entrance vertices replaced by the clean glass-box front (SE corner (-655.3,-128.5))
function mkRing() {
  const r = data.osm['way/128488703'].ring.map(([x, z]) => [+x.toFixed(2), +z.toFixed(2)]);
  const i0 = r.findIndex(([x, z]) => Math.abs(x + 666.6) < 0.15 && Math.abs(z + 128.5) < 0.15), i1 = r.findIndex(([x, z]) => Math.abs(x + 665.6) < 0.15 && Math.abs(z + 164.1) < 0.15);
  r.splice(i0, i1 - i0 + 1, [-666.6, -128.5], [-655.3, -128.5], [-665.6, -164.1]);
  return simplify(r, 0.45);
}
const RING = mkRing();
const BOX_SE = [-655.3, -128.5], BOX_N = [-665.6, -164.1], BOX_SW = [-666.6, -128.5];
// m: height bands by z (north is -z): north gym brick 13.5, middle white block 16.0, south part 11.5 (aerial shadows + SV)
const CUTS = [-167, -128];
const BANDS = [{ k: 'N', z0: -260, z1: -167, h: 13.5 }, { k: 'M', z0: -167, z1: -128, h: 16.0 }, { k: 'S', z0: -128, z1: 10, h: 11.5 }];
const GLASS_TOP = 15.6, ROOF_TOP = 17.8, SOFFIT_OUT = 17.2, GF = 5.2; // m: SV/tour photo ratios against the 2.1 m doors

function clipZ(r, z0, z1) {
  const clip = (pts, inside, z) => { const out = []; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], ia = inside(a), ib = inside(b); if (ia) out.push(a); if (ia !== ib) { const t = (z - a[1]) / (b[1] - a[1]); out.push([a[0] + (b[0] - a[0]) * t, z]); } } return out; };
  const o = clip(clip(r, (p) => p[1] >= z0, z0), (p) => p[1] <= z1, z1);
  return o.filter((p, i) => { const q = o[(i + 1) % o.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.05; });
}
function signTex() {
  const c = cv(2048, 96), g = c.getContext('2d');
  g.fillStyle = '#4f78a3'; g.fillRect(0, 0, 2048, 96); g.fillStyle = '#f4f6f8'; g.font = '700 60px "Helvetica Neue", Helvetica, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('FRANCE A. CÓRDOVA RECREATIONAL SPORTS CENTER', 1024, 50);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}
function rockTex() { // climbing wall: sculpted beige/grey panels with coloured holds (g)
  const c = cv(256, 512), g = c.getContext('2d'); let s = 7; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  g.fillStyle = '#b8a283'; g.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 420; i++) { const l = 120 + R() * 90 | 0; g.fillStyle = `rgba(${l},${l * 0.9 | 0},${l * 0.75 | 0},0.35)`; g.beginPath(); g.ellipse(R() * 256, R() * 512, 6 + R() * 26, 4 + R() * 18, R() * 3, 0, 6.3); g.fill(); }
  for (let i = 0; i < 140; i++) { g.fillStyle = ['#d23a2a', '#2a7ad2', '#e8c227', '#36a852', '#e06fb0', '#202020'][i % 6]; g.beginPath(); g.arc(R() * 256, R() * 512, 2 + R() * 3, 0, 6.3); g.fill(); }
  return ctex(c);
}

export async function build(G, zone) {
  const K = kit('cordova', {
    brick: pbr('bricks085', { color: 0xd9a898, ns: 0.9 }),
    blue: std({ color: 0x3d6894, roughness: 0.35, metalness: 0.4 }),
    sign: std({ map: signTex(), roughness: 0.6 }),
    rock: std({ map: rockTex(), roughness: 0.9 }),
    clear: std({ color: 0xa9bccb, transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.6, depthWrite: false }),
    louvre: std({ color: 0xa5a9ac, roughness: 0.5, metalness: 0.5 }),
    beige: std({ color: 0xcfc5ae, roughness: 0.95 }),
    fbrick: std({ color: 0x9a5444, roughness: 0.9 }),
    fglaz: std({ color: 0x5f7a92, roughness: 0.25, metalness: 0.5 }),
    lit: std({ color: 0xf2eee4, emissive: 0x9a907a, roughness: 0.9 }), // bright interior seen through the box glass (photo)
  });
  const { B, F } = K;
  const near = (p, q, t = 0.3) => Math.hypot(p[0] - q[0], p[1] - q[1]) < t;
  const isEdge = (f, a, b) => (near(f.a, a) && near(f.b, b)) || (near(f.a, b) && near(f.b, a));
  const gtint = [0.33, 0.42, 0.5];

  // ---------- façade styles ----------
  const brickWall = (f, h, slots = false) => {
    const holes = [], wins = [];
    if (slots && f.L > 10) { const n = Math.floor((f.L - 4) / 9) + 1, st = f.L / 2 - ((n - 1) * 9) / 2; for (let i = 0; i < n; i++) { const c = st + i * 9; holes.push([c - 0.55, 1.2, c + 0.55, h - 2.2]); wins.push(c); } }
    K.wall(B.precast, f, 0, 0, f.L, 0.5, holes, 0.5, 0.5);
    K.wall(B.brick, f, 0, 0.5, f.L, h, holes, SB[0], SB[1]);
    K.blk(B.precast, f, 0, h - 1.05, f.L, h - 0.8, 0, 0.05); // m: SV NE: thin cast-stone band under the coping
    for (const c of wins) K.win(f, c - 0.55, 1.2, c + 0.55, h - 2.2, { cols: 1, rows: [4.5, 8.0], dep: 0.25, reveal: B.precast, frame: B.frame, sill: { h: 0.12, o: 0.06 }, tint: gtint, blinds: 0.2 });
    K.quad(F.fbrick, f, 0, 0, f.L, h);
  };
  const whiteWall = (f, h) => { // white precast panels with joints (tour photo right)
    K.wall(B.precast, f, 0, 0, f.L, h, [], 0.4, 0.4);
    for (let s = 3; s < f.L - 0.5; s += 3) K.blk(B.coping, f, s - 0.015, 0.2, s + 0.015, h - 0.2, 0, 0.01);
    for (let y = 3.2; y < h - 0.5; y += 3.2) K.blk(B.coping, f, 0.1, y - 0.015, f.L - 0.1, y + 0.015, 0, 0.01);
    K.quad(F.precast, f, 0, 0, f.L, h, 0, 0.4, 0.4);
  };
  const glazedWing = (f, h) => { // m: tour photo left: piers ~6.2 m, glass to the fascia, blue spandrel at the 2nd floor line, cream fascia ~1.7 m
    const n = Math.max(1, Math.round(f.L / 6.2)), ps = f.L / n, ft = h - 1.0; // coordinator review: taller glazing, thinner fascia
    for (let i = 0; i <= n; i++) { const s = i * ps; K.blk(B.precast, f, Math.max(0, s - 0.4), 0, Math.min(f.L, s + 0.4), ft, -0.2, 0.3, 0.5, 0.5); }
    for (let i = 0; i < n; i++) {
      const a = i * ps + 0.4, b = (i + 1) * ps - 0.4; if (b - a < 0.8) continue;
      K.curtain(f, a, 0.15, b, ft, { dep: 0.15, bay: 1.45, rows: [3.4, 4.55, 5.35, 8.4].filter((y) => y < ft - 0.4), spandrel: [2], sbuf: B.blue, mw: 0.06, md: 0.1, mbuf: B.white, reveal: false, blinds: 0.08, tint: [0.42, 0.5, 0.56] });
    }
    K.blk(B.precast, f, 0, ft, f.L, h, -0.2, 1.6, 0.5, 0.5); // deep flat roof overhang (photo)
    K.blk(B.precast, f, 0, 0, f.L, 0.15, -0.2, 0.05);
    K.quad(F.fglaz, f, 0, 0, f.L, ft); K.quad(F.precast, f, 0, ft, f.L, h, 0, 0.5, 0.5);
  };

  // ---------- bands ----------
  const bandPolys = BANDS.map((b) => ({ ...b, poly: clipZ(RING, b.z0, b.z1) }));
  const hAt = (z) => bandPolys.find((b) => z >= b.z0 && z <= b.z1)?.h ?? 0;
  for (const b of bandPolys) {
    const faces = K.ringFaces(b.poly, 0.05);
    for (const f of faces) {
      const mid = f.P(f.L / 2, 0), cut = CUTS.find((c) => Math.abs(f.a[1] - c) < 1e-6 && Math.abs(f.b[1] - c) < 1e-6);
      if (cut !== undefined) { // step wall above the lower neighbour's roof
        const hn = hAt(cut + f.n[1] * 0.5); if (b.h > hn) { (b.k === 'N' ? K.wall(B.brick, f, 0, hn - 0.2, f.L, b.h, [], SB[0], SB[1]) : K.wall(B.precast, f, 0, hn - 0.2, f.L, b.h, [], 0.4, 0.4)); K.quad(b.k === 'N' ? F.fbrick : F.precast, f, 0, hn, f.L, b.h, 0, 0.4, 0.4); }
        continue;
      }
      if (isEdge(f, BOX_SE, BOX_N) || isEdge(f, BOX_SW, BOX_SE)) continue; // entrance glass box, below
      const east = f.n[0] > 0.6, south = f.n[1] > 0.6, north = f.n[1] < -0.6;
      if (b.k === 'N') brickWall(f, b.h, east || north);
      else if (b.k === 'M') whiteWall(f, b.h);
      else if ((east && mid[2] < -88) || (south && mid[0] > -724) || (mid[0] > -687 && mid[2] > -47 && !(east && mid[0] < -675))) glazedWing(f, b.h);
      else brickWall(f, b.h, false);
    }
    K.flatRoof(b.poly, b.h - 0.9, { ph: 0.9, t: 0.3 });
  }
  // raised central gym (m: aerial, beige roof x -718..-690, z -128..-72; g: 14.5 m, white panels)
  { const r = [[-718, -127.6], [-690, -127.6], [-690, -72], [-718, -72]];
    for (const f of K.ringFaces(r)) { K.wall(B.precast, f, 0, 11.2, f.L, 14.5, [], 0.4, 0.4); for (let s = 3; s < f.L - 0.5; s += 3) K.blk(B.coping, f, s - 0.015, 11.3, s + 0.015, 14.3, 0, 0.01); K.quad(F.precast, f, 0, 11.2, f.L, 14.5, 0, 0.4, 0.4); }
    K.flatRoof(r, 13.9, { ph: 0.6, t: 0.25, roof: 'beige' }); }

  // ---------- entrance glass box ----------
  const fE = K.face(BOX_SE, BOX_N, [0.96, -0.28]), fS = K.face(BOX_SW, BOX_SE, [0, 1]); // fE: s=0 at the SE corner -> north; fS: s=0 at the SW end -> east (s=L at the SE corner)
  const LE = fE.L, LS = fS.L, PIER = 2.2, REC = 2.0;
  // recess corner: intersection of both faces offset inward by REC
  const isect = (p, d, q, e) => { const den = d[0] * e[1] - d[1] * e[0], t = ((q[0] - p[0]) * e[1] - (q[1] - p[1]) * e[0]) / den; return [p[0] + d[0] * t, p[1] + d[1] * t]; };
  const Q = isect([fE.P(0, 0, -REC)[0], fE.P(0, 0, -REC)[2]], fE.e, [fS.P(0, 0, -REC)[0], fS.P(0, 0, -REC)[2]], fS.e), sEq = fE.at(...Q), sSq = fS.at(...Q);
  const xsE = Array.from({ length: 21 }, (_, i) => (i * (LE - PIER)) / 20), ROCK = [9, 14]; // 20 bays of ~1.74 m; rock wall behind bays 9..13 (tour photo)
  const xsS = Array.from({ length: 7 }, (_, i) => (i * LS) / 6);
  const upperRows = [8.9, 12.25], ugo = { dep: 0, mw: 0.09, md: 0.16, mbuf: B.white, reveal: false, blinds: 0.05, tint: [0.36, 0.47, 0.57], var: 0.05, rows: upperRows, spandrel: [0, 1, 2], sbuf: B.clear }; // see-through: clear panes over a lit interior
  // upper glass (GF+0.9 .. GLASS_TOP) on both faces, blue frit band below it, clear panes in front of the rock wall
  const rs0 = xsE[ROCK[0]], rs1 = xsE[ROCK[1]];
  K.curtain(fE, 0, GF + 0.9, rs0, GLASS_TOP, { ...ugo, xs: xsE.slice(0, ROCK[0] + 1) });
  K.curtain(fE, rs1, GF + 0.9, LE - PIER, GLASS_TOP, { ...ugo, xs: xsE.slice(ROCK[1]) });
  K.curtain(fS, 0, GF + 0.9, LS, GLASS_TOP, { ...ugo, xs: xsS });
  for (const f of [fE, fS]) { const L1 = f === fE ? LE - PIER : LS; K.quad(B.lit, f, 0, GF + 0.9, L1, GLASS_TOP, -9); K.blk(B.white, f, 0, 9.45, L1, 9.75, -9, -0.6); K.blk(B.white, f, 0, 12.85, L1, 13.1, -9, -0.6); for (let s = 1.5; s < L1 - 1; s += 3) K.blk(B.lit, f, s, GLASS_TOP - 0.25, s + 1.6, GLASS_TOP - 0.15, -8, -1); }
  for (const f of [fE, fS]) { K.blk(B.blue, f, 0, GF, f === fE ? LE - PIER : LS, GF + 0.9, -0.3, 0.02); K.blk(B.white, f, 0, GF - 0.25, f === fE ? LE - PIER : LS, GF, -REC, 0.05); }
  { const P = fE.P, d = 3.6;
    K.quad(B.clear, fE, rs0, 0, rs1, GLASS_TOP, 0.01); K.quad(B.rock, fE, rs0, 0, rs1, GLASS_TOP, -d, 1 / (rs1 - rs0), 1 / GLASS_TOP);
    for (const s of [rs0, rs1]) B.white.q(P(s, 0, -d), P(s, 0, 0), P(s, GLASS_TOP, 0), P(s, GLASS_TOP, -d), 1, 1);
    B.white.q(P(rs0, GLASS_TOP, -d), P(rs1, GLASS_TOP, -d), P(rs1, GLASS_TOP, 0), P(rs0, GLASS_TOP, 0), 1, 1);
    for (const x of xsE.slice(ROCK[0], ROCK[1] + 1)) K.blk(B.white, fE, x - 0.045, GF + 0.9, x + 0.045, GLASS_TOP, 0, 0.16);
    for (const y of upperRows) K.blk(B.white, fE, rs0, y - 0.045, rs1, y + 0.045, 0, 0.1);
    K.blk(B.white, fE, rs0, 9.6, rs1, 10.0, -d, -1.2); // 2nd-floor running track slab seen through the glass (tour photo)
  }
  // ground floor: recessed storefront, doors under the sign, louvre panel near the north end, white columns under the box
  const shift = (f, o) => { const a = f.P(0, 0, o), b = f.P(f.L, 0, o); return K.face([a[0], a[2]], [b[0], b[2]], f.n); }; // same s axis, moved o m out
  const fEr = shift(fE, -REC), fSr = shift(fS, -REC);
  { const go = { dep: 0, mw: 0.07, md: 0.1, mbuf: B.frame, reveal: false, blinds: 0.05, tint: [0.18, 0.22, 0.26], rows: [3.0] };
    K.curtain(fEr, sEq, 0.1, rs0, GF - 0.25, { ...go, bay: 1.7 }); K.quad(B.clear, fEr, rs0, 0.1, rs1, GF - 0.25, 0.01);
    for (let i = 0; i <= 3; i++) { const s = rs0 + ((rs1 - rs0) * i) / 3; K.blk(B.frame, fEr, s - 0.04, 0.1, s + 0.04, GF - 0.25, 0, 0.1); }
    K.curtain(fEr, rs1, 0.1, LE - PIER - 4.6, GF - 0.25, { ...go, bay: 1.7 });
    K.curtain(fSr, 0, 0.1, sSq, GF - 0.25, { ...go, bay: 1.6 });
  }
  // louvre + doors + north pier + recess end wall
  for (let y = 0.4; y < GF - 0.4; y += 0.22) K.blk(B.louvre, fEr, LE - PIER - 4.5, y, LE - PIER - 0.1, y + 0.1, 0, 0.12);
  K.quad(B.louvre, fEr, LE - PIER - 4.5, 0.1, LE - PIER - 0.1, GF - 0.25, -0.05);
  for (const s0 of [6.2, 8.6]) { K.blk(B.frame, fEr, s0, 0, s0 + 2.2, 2.5, 0.0, 0.18); K.quad(B.clear, fEr, s0 + 0.08, 0.05, s0 + 2.12, 2.4, 0.19); } // two pairs of entrance doors
  K.blk(B.white, fE, LE - PIER, 0, LE + 0.25, SOFFIT_OUT, -REC - 0.5, 0.35); // north pier (tour photo right)
  { const P = fS.P; B.white.q(P(0, 0, -REC), P(0, 0, 0), P(0, GF, 0), P(0, GF, -REC), 1, 1); }
  // sign band (m: SV E, starts just S of the box corner and runs ~17 m north), under the box
  K.blk(B.blue, fE, -1.6, 4.1, 16.5, 5.1, -0.25, 0.12); { const P = fE.P; B.sign.q(P(-1.5, 4.15, 0.125), P(16.4, 4.15, 0.125), P(16.4, 5.05, 0.125), P(-1.5, 5.05, 0.125), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]); } // lettering on the blue band (photo)
  for (const [f, s] of [[fE, 0.8], [fE, 9.4], [fE, 18.6], [fE, 27.6], [fS, LS - 5.5]]) { const p = f.P(s, 0, -0.9); K.cyl(B.white, p[0], p[2], 0.28, 0, GF - 0.25, 10); }
  // wedge roof: top 17.8, white fascia, soffit rising from the glass head (15.6) to 17.2 at the outer edge; projects 2.8 m E and 3.2 m S (prow)
  { const oE = 2.8, oS = 3.2, pE = fE.P(0, 0, oE), pS = fS.P(0, 0, oS), prow = isect([pE[0], pE[2]], fE.e, [pS[0], pS[2]], fS.e);
    const A = [fE.P(LE + 0.25, 0, oE)[0], fE.P(LE + 0.25, 0, oE)[2]], Cc = [fS.P(-1.0, 0, oS)[0], fS.P(-1.0, 0, oS)[2]];
    const gN = [fE.P(LE + 0.25, 0, 0)[0], fE.P(LE + 0.25, 0, 0)[2]], gC = BOX_SE, gW = [fS.P(-1.0, 0, 0)[0], fS.P(-1.0, 0, 0)[2]];
    const D = [fS.P(-1.0, 0, -12)[0], fS.P(-1.0, 0, -12)[2]], E = [fE.P(LE + 0.25, 0, -12)[0], fE.P(LE + 0.25, 0, -12)[2]];
    const poly = [A, prow, Cc, D, E];
    K.fillPoly(B.white, poly, ROOF_TOP, 0.5); K.fillPoly(F.white, poly, ROOF_TOP, 0.5);
    const v = (p, y) => [p[0], y, p[1]];
    for (const [g0, g1, o0, o1] of [[gN, gC, A, prow], [gC, gW, prow, Cc]]) { B.white.q(v(g0, GLASS_TOP), v(g1, GLASS_TOP), v(o1, SOFFIT_OUT), v(o0, SOFFIT_OUT), 1, 1); F.white.q(v(g0, GLASS_TOP), v(g1, GLASS_TOP), v(o1, SOFFIT_OUT), v(o0, SOFFIT_OUT), 1, 1); }
    for (const [a, b, y0] of [[A, prow, SOFFIT_OUT], [prow, Cc, SOFFIT_OUT], [Cc, gW, GLASS_TOP], [gW, D, GLASS_TOP], [D, E, GLASS_TOP], [E, gN, GLASS_TOP], [gN, A, GLASS_TOP]]) { K.wallQ(B.white, a, b, y0, ROOF_TOP); K.wallQ(F.white, a, b, y0, ROOF_TOP); }
    // side soffit triangles at the ends (glass head -> outer edge)
    for (const [g, o] of [[gN, A], [gW, Cc]]) B.white.tri(v(g, GLASS_TOP), v(o, SOFFIT_OUT), v(o, ROOF_TOP), [0, 0], [1, 0], [1, 1]);
    for (const [a, b] of [[A, prow], [prow, Cc]]) K.wallQ(B.coping, a, b, ROOF_TOP, ROOF_TOP + 0.08);
  }
  K.quad(F.fglaz, fE, 0, 0, LE, GLASS_TOP); K.quad(F.fglaz, fS, 0, 0, LS, GLASS_TOP);

  // ---------- site ----------
  const C = [-712, -131];
  K.paths(data, C, 125);
  const cxRoad = (z) => -644 - (z + 130) / 15; // m: Jischke Dr centre line near the entrance
  const plaza = [[-648.7, -92], [cxRoad(-170) - 4.6, -170], [-665.8, -170], [-665.6, -164.1], fE.P(LE, 0, -REC - 0.5), fE.P(0, 0, -REC - 0.5), [-655.3, -128.5], [-667.4, -128.5], [-668.3, -92]].map((p) => p.length === 3 ? [p[0], p[2]] : p);
  K.fillPoly(B.conc, plaza, 0.055, 0.3);
  for (const zc of [-130, -145]) { const cx = cxRoad(zc); for (let x = cx - 4.5; x < cx + 4.3; x += 1.2) K.fillPoly(B.mark, [[x, zc - 1.6], [x + 0.6, zc - 1.6], [x + 0.6, zc + 1.6], [x, zc + 1.6]], 0.07, 1); }
  // planters with junipers (SV E) and concrete benches
  for (const [x0, z0, x1, z1] of [[-652.6, -142.2, -649.6, -131.8], [-653.4, -159.5, -650.2, -150], [-660.5, -125.5, -656.5, -110]]) {
    K.box(B.precast, x0, 0, z0, x1, 0.45, z1, 0.5); K.fillPoly(B.mulch, [[x0 + 0.2, z0 + 0.2], [x1 - 0.2, z0 + 0.2], [x1 - 0.2, z1 - 0.2], [x0 + 0.2, z1 - 0.2]], 0.47, 0.5);
    const pts = []; for (let z = z0 + 0.8; z < z1 - 0.6; z += 1.1) for (let x = x0 + 0.8; x < x1 - 0.5; x += 1.2) pts.push([x + (K.R() - 0.5) * 0.4, z]);
    for (const p of pts) { const s = K.shrubs; s([p], 0.65, 0.7); } }
  for (const [x, z] of [[-655.5, -147], [-656.8, -152]]) K.box(B.precast, x - 0.4, 0, z - 1.6, x + 0.4, 0.46, z + 1.6, 0.5);
  // tall modern black light poles (tour photo)
  for (const [x, z] of [[-650.6, -100], [-650.6, -122], [-650.8, -165], [-650.9, -185]]) { K.cyl(B.iron, x, z, 0.1, 0, 7.6, 6, 0.07); K.box(B.iron, x - 0.12, 7.5, z - 0.5, x + 0.12, 7.75, z + 0.5); }
  // trees: OSM/LiDAR trees around the building, none on the entrance plaza (tour photo)
  const trees = data.trees.filter(([x, z]) => Math.hypot(x - C[0], z - C[1]) < 120 && !(x > -668 && z > -172 && z < -86) && !K.inPoly(x, z, RING));
  return K.finish({ solids: [RING], centre: C, trees, stats: {} });
}
