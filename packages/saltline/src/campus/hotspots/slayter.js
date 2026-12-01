// Slayter Center of Performing Arts (1964, Purdue): outdoor band shell on a raised fieldstone platform south of West Stadium Avenue.
// build(G, zone) -> { id, group, solids, update, stats }. World metres, y = 0 ground.
// Measured: platform quad = OSM way/283275010 (matches the Esri ortho); tripod feet and stage axis from the ortho (legs, footings and shadows);
// roof size from OSM roof way/1193671969 (about 26 m across, hexagonal) and the two photos (flat top ~12.6 m, shallow dish underside to ~10.9 m,
// apex ~24 m with a spire). Stage opens NW towards the audience lawn (the lawn rises NW; the engine ground is flat, so it is not modelled).
// Photos: Commons Slayter_Center_for_the_Performing_Arts_Purdue_University_2016_01 (Julian Herzog) and Slayter_center.jpg (front from the lawn).
// Guessed: stele count (21) and heights, the panel pattern behind them, footing shape, cable count.
import { Color, Group, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, SphereGeometry, Vector3 } from 'three';
import { Buf, fillPoly, inPoly, std, tex, rng } from './lib/common.js';
import { beam, box8, cnv, ct, cylY, drawCount, lathe, lines, lodSwitch, nrm, obox, prism, triN } from './lib/g6-north-kit.js';

const C = [-721, -510]; // feet centroid: the apex stands above it
const S = nrm([0.79, 0, -0.61]), F = nrm([-0.61, 0, -0.79]); // S = stage's own left->right seen from the audience is -S; F points from stage to audience (NW)
const W = (a, b) => [C[0] + a * S[0] + b * F[0], C[1] + a * S[2] + b * F[2]];
const P = (a, b, y) => { const w = W(a, b); return [w[0], y, w[1]]; };
const dirW = (da, db) => { const x = da * S[0] + db * F[0], z = da * S[2] + db * F[2]; return Math.atan2(z, x); };
const QUAD = [[-747, -507.4], [-706.3, -534.2], [-696.2, -501.4], [-722.9, -486.2]]; // OSM platform W, N, E, S
const loc = ([x, z]) => { const dx = x - C[0], dz = z - C[1]; return [dx * S[0] + dz * S[2], dx * F[0] + dz * F[2]]; };
const QL = QUAD.map(loc); // local (a, b)
const PLAT = 1.0, DECK = 1.5; // platform top, stage deck top
// front edge (W -> N) height-free param: b on the front edge at a
const bF = (a) => QL[0][1] + ((a - QL[0][0]) / (QL[1][0] - QL[0][0])) * (QL[1][1] - QL[0][1]);
const NA = 11.5; // apron notch half width; notch runs from the front edge back to the deck step
const DF = 3.6, STEP = 1.1; // deck front line (b) and the depth of the low step in front of it

function panelTex() { // rust-coloured perforated screens behind the stelae (photo 2016_01: orange panels with a dark lattice)
  const [c, g] = cnv(256, 256); g.fillStyle = '#a4542c'; g.fillRect(0, 0, 256, 256);
  const R = rng(5); for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '60,20,5' : '230,140,80'},.12)`; g.fillRect(R() * 256, R() * 256, 20 + R() * 40, 10 + R() * 30); }
  g.fillStyle = 'rgba(40,18,10,.85)';
  for (let y = 8; y < 256; y += 16) for (let x = (y / 16) % 2 ? 8 : 0; x < 256; x += 16) { g.beginPath(); g.moveTo(x, y - 5); g.lineTo(x + 5, y); g.lineTo(x, y + 5); g.lineTo(x - 5, y); g.fill(); }
  g.fillStyle = '#3a2a22'; g.fillRect(0, 0, 6, 256); g.fillRect(250, 0, 6, 256); g.fillRect(0, 0, 256, 6); g.fillRect(0, 250, 256, 6);
  return ct(c);
}

export async function build(G = {}, zone = {}) {
  void G; void zone;
  const POFF = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  const fs = tex('hifi/slayter/fieldstone.jpg'), fsn = tex('hifi/slayter/fieldstone_n.jpg', { srgb: false });
  const M = {
    stone: std({ map: fs, normalMap: fsn, color: 0xffffff, emissive: 0x2a2a2a, roughness: 0.95 }),
    cap: std({ color: 0xdcd8ce, roughness: 0.85 }),
    grass: std({ map: tex('walk/grass-albedo.jpg'), color: 0xe4f0b0, roughness: 1, ...POFF }),
    conc: std({ color: 0xa9a7a0, roughness: 0.9 }),
    deck: std({ color: 0x8c8780, roughness: 0.85 }),
    dark: std({ color: 0x3a3a3d, roughness: 0.8 }),
    bronze: std({ color: 0x6e4a32, roughness: 0.75, metalness: 0.25 }), // weathered brown rust steel
    fascia: std({ color: 0xe2e1dc, roughness: 0.6, emissive: 0x24241f }),
    roofTop: std({ color: 0x77736c, roughness: 0.8 }),
    dish: std({ color: 0xebe8e0, roughness: 0.75, emissive: 0x6a6760 }),
    light: std({ color: 0xfff4dc, emissive: 0xfff0c8, emissiveIntensity: 0.9 }),
    stele: std({ color: 0xf4f2ec, roughness: 0.55, emissive: 0x2a2a28 }),
    panel: std({ map: panelTex(), roughness: 0.8, metalness: 0.2 }),
    iron: std({ color: 0x18191b, roughness: 0.5, metalness: 0.6 }),
    foot: std({ color: 0x45464a, roughness: 0.8 }),
  };
  const B = Object.fromEntries(Object.entries(M).map(([k, m]) => [k, new Buf(m)]));
  const near = new Group(), far = new Group(); near.name = 'slayter-near'; far.name = 'slayter-far';

  // ---------- platform: fieldstone retaining walls with a limestone cap, grass on top, a notch for the low concrete apron ----------
  const nl = [-NA, bF(-NA)], nr = [NA, bF(NA)];
  const ringL = [QL[0], nl, [-NA, DF], [NA, DF], nr, QL[1], QL[2], QL[3]]; // local, concave (the notch)
  const ringW = ringL.map(([a, b]) => W(a, b));
  fillPoly(B.grass, ringW, PLAT + 0.01, 0.22);
  const wallSeg = (p0, p1, y0, y1, rail) => { // p0,p1 local; wall faces outward (walk the outline CCW-agnostic: draw both faces via DoubleSide)
    const A0 = P(...p0, 0), A1 = P(...p1, 0), L = Math.hypot(A1[0] - A0[0], A1[2] - A0[2]);
    B.stone.q([A0[0], y0, A0[2]], [A1[0], y0, A1[2]], [A1[0], y1, A1[2]], [A0[0], y1, A0[2]], 1, 1, [[0, y0 / 1.6], [L / 1.6, y0 / 1.6], [L / 1.6, y1 / 1.6], [0, y1 / 1.6]]);
    const u = [(A1[0] - A0[0]) / L, (A1[2] - A0[2]) / L];
    obox(B.cap, [(A0[0] + A1[0]) / 2, (A0[2] + A1[2]) / 2], u, L / 2 + 0.12, 0.24, y1, y1 + 0.1);
    if (rail) { // black pipe railing: posts every ~1.8 m, top and mid rails
      const n = Math.max(1, Math.round(L / 1.8));
      for (let i = 0; i <= n; i++) { const x = A0[0] + (A1[0] - A0[0]) * (i / n), z = A0[2] + (A1[2] - A0[2]) * (i / n); beam(B.iron, [x, y1 + 0.1, z], [x, y1 + 1.07, z], 0.05); }
      beam(B.iron, [A0[0], y1 + 1.07, A0[2]], [A1[0], y1 + 1.07, A1[2]], 0.06); beam(B.iron, [A0[0], y1 + 0.6, A0[2]], [A1[0], y1 + 0.6, A1[2]], 0.035);
    }
  };
  wallSeg(QL[0], nl, 0, PLAT, true); wallSeg(nr, QL[1], 0, PLAT, true);
  wallSeg(QL[1], QL[2], 0, PLAT, true); wallSeg(QL[2], QL[3], 0, PLAT, false); wallSeg(QL[3], QL[0], 0, PLAT, true);
  wallSeg(nl, [-NA, DF], 0.15, PLAT, true); wallSeg([NA, DF], nr, 0.15, PLAT, true);
  // apron (concrete, just above the lawn) and the low step to the deck
  const apron = [[-NA, DF + STEP], [NA, DF + STEP], nr, nl].map(([a, b]) => W(a, b));
  prism(B.conc, apron, 0, 0.15, 0.5);
  prism(B.deck, [[-NA, DF], [NA, DF], [NA, DF + STEP], [-NA, DF + STEP]].map(([a, b]) => W(a, b)), 0, 0.8, 0.5);
  // ---------- stage deck: straight front, curved back following the stelae; dark fascia ----------
  const SC = [0, 4], SR = 14, TH = (60 * Math.PI) / 180; // stelae arc centre (a,b), radius, half angle
  const deckL = [[-13.6, DF]]; for (let i = 0; i <= 16; i++) { const t = -TH - 0.05 + ((2 * TH + 0.1) * i) / 16; deckL.push([SC[0] + (SR + 1.3) * Math.sin(t), SC[1] - (SR + 1.3) * Math.cos(t)]); } deckL.push([13.6, DF]);
  // (deckL runs front-left -> around the back -> front-right; order for prism does not matter: sides are DoubleSide)
  const deckW = deckL.map(([a, b]) => W(a, b));
  fillPoly(B.deck, deckW, DECK, 0.5);
  for (let i = 0; i < deckW.length; i++) { const p = deckW[i], q = deckW[(i + 1) % deckW.length]; B.dark.q([p[0], 0.6, p[1]], [q[0], 0.6, q[1]], [q[0], DECK, q[1]], [p[0], DECK, p[1]], 1, 1); }
  B.dark.q(P(-NA, DF + STEP + 0.02, 0.15), P(NA, DF + STEP + 0.02, 0.15), P(NA, DF + STEP + 0.02, 0.8), P(-NA, DF + STEP + 0.02, 0.8), 1, 1);
  // ---------- stelae: white tapered blades with rounded tops on the arc, wide face to the audience ----------
  const NST = 14, R = rng(11), HV = [0.35, -0.3, 0.5, -0.1, 0.25, -0.45, 0.15, -0.35, 0.3, -0.2, 0.45, -0.4, 0.1, 0.55];
  for (let i = 0; i < NST; i++) {
    const t = -TH + (2 * TH * i) / (NST - 1), a = SC[0] + SR * Math.sin(t), b = SC[1] - SR * Math.cos(t), w = W(a, b);
    const h = 7.4 + 1.8 * Math.pow(Math.abs(t) / TH, 1.4) + HV[i] * 1.4 + (R() - 0.5) * 0.1, ang = dirW(Math.cos(t), Math.sin(t));
    lathe(B.stele, w[0], w[1], [[1, DECK], [0.9, DECK + h * 0.35], [0.72, DECK + h - 1.5], [0.64, DECK + h - 0.95], [0.5, DECK + h - 0.45], [0.3, DECK + h - 0.12], [0, DECK + h]], 14, { sx: 0.92, sz: 0.24, ang });
  }
  // screens between and behind the stelae
  for (let i = 0; i < 24; i++) {
    const t0 = -TH - 0.03 + ((2 * TH + 0.06) * i) / 24, t1 = -TH - 0.03 + ((2 * TH + 0.06) * (i + 1)) / 24, r = SR + 0.55;
    const p0 = [SC[0] + r * Math.sin(t0), SC[1] - r * Math.cos(t0)], p1 = [SC[0] + r * Math.sin(t1), SC[1] - r * Math.cos(t1)];
    B.panel.q(P(...p0, DECK + 1.4), P(...p1, DECK + 1.4), P(...p1, DECK + 5.4), P(...p0, DECK + 5.4), 1, 1, [[0, 0], [1, 0], [1, 2.6], [0, 2.6]]);
  }
  // ---------- tripod: three box-section legs on concrete wedge footings, collar, apex and spire ----------
  const APEX = 24, feet = [[-17.9, 6.7], [17.9, 6.7], [0, -13.4]], ap = P(0, 0, APEX);
  for (const [fa, fb] of feet) {
    const L = Math.hypot(fa, fb), da = -fa / L, db = -fb / L; // horizontal direction foot -> apex
    const top = 1.6, base = PLAT; // footing: wedge rising towards the apex side
    const f = (s, t, y) => P(fa + da * s - db * t, fb + db * s + da * t, y);
    box8(B.foot, [f(-1.5, -0.75, base), f(1.3, -0.75, base), f(1.3, 0.75, base), f(-1.5, 0.75, base)], [f(-1.5, -0.55, base + 0.5), f(0.9, -0.55, base + top), f(0.9, 0.55, base + top), f(-1.5, 0.55, base + 0.5)]);
    const p0 = P(fa + da * 0.2, fb + db * 0.2, base + top - 0.2);
    beam(B.bronze, p0, [ap[0], APEX - 0.6, ap[2]], 0.5, 0.75);
  }
  cylY(B.bronze, ap[0], ap[2], 0.42, APEX - 1.1, APEX + 0.25, 10); // apex hub
  obox(B.bronze, [ap[0], ap[2]], [S[0], S[2]], 0.75, 0.75, APEX + 0.25, APEX + 0.45, 1, true); // cap plate
  cylY(B.iron, ap[0], ap[2], 0.07, APEX + 0.45, APEX + 3.6, 6, 0.02);
  const COL = 21.4; // cable collar (photos: bright ring a few metres below the apex where the cables gather)
  lathe(B.cap, ap[0], ap[2], [[0.32, COL - 0.6], [0.62, COL - 0.15], [0.62, COL + 0.15], [0.3, COL + 0.5]], 14);
  // ---------- roof: hexagonal saucer, flat top, bronze fascia, white dish underside with downlights ----------
  // outline from OSM roof way/1193671969 shifted back ~7.5 m for the ortho lean and mirrored symmetric: a fan, 25 m wide at the front, 13 m at the back, 21 m deep
  const RC = [0, 0.3], TOP = 12.6, FB = 11.35, LOW = 10.45; // dish centre (a,b), top, fascia bottom, dish lowest
  const hexL = [[12.7, 8.5], [11.5, 9.9], [-11.5, 9.9], [-12.7, 8.5], [-6.6, -10.9], [6.6, -10.9]];
  const hexW = hexL.map(([a, b]) => W(a, b));
  prism(B.roofTop, hexW, TOP - 0.05, TOP, 0.25); // top deck (sides hidden by the fascia)
  for (let i = 0; i < 6; i++) { const p = hexW[i], q = hexW[(i + 1) % 6]; B.fascia.q([p[0], FB, p[1]], [q[0], FB, q[1]], [q[0], TOP + 0.08, q[1]], [p[0], TOP + 0.08, p[1]], 1, 1); }
  // dish: rings t = 1 -> 0 (perimeter -> centre), y = FB - (FB - LOW) * (1 - t^2)
  const SUB = 5, perim = []; for (let i = 0; i < 6; i++) for (let j = 0; j < SUB; j++) { const p = hexL[i], q = hexL[(i + 1) % 6], s = j / SUB; perim.push([p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s]); }
  const TS = [1, 0.85, 0.68, 0.5, 0.32, 0.15, 0], yOf = (t) => FB - 0.02 - (FB - LOW) * (1 - t * t);
  const ptA = (k, t) => { const [a, b] = perim[k % perim.length]; return [RC[0] + (a - RC[0]) * t, RC[1] + (b - RC[1]) * t]; };
  const nOf = (k, t) => { const [a, b] = perim[k % perim.length], ra = a - RC[0], rb = b - RC[1], rl = Math.hypot(ra, rb), sl = (2 * (FB - LOW) * t) / rl, d = W(RC[0] + ra / rl, RC[1] + rb / rl), c0 = W(...RC), dx = d[0] - c0[0], dz = d[1] - c0[1]; return nrm([dx * sl, -1, dz * sl]); };
  for (let r = 0; r + 1 < TS.length; r++) for (let k = 0; k < perim.length; k++) {
    const t0 = TS[r], t1 = TS[r + 1], A = P(...ptA(k, t0), yOf(t0)), Bq = P(...ptA(k + 1, t0), yOf(t0)), Cq = P(...ptA(k + 1, t1), yOf(t1)), D = P(...ptA(k, t1), yOf(t1));
    triN(B.dish, A, Bq, Cq, nOf(k, t0), nOf(k + 1, t0), nOf(k + 1, t1), [0, 0], [1, 0], [1, 1]);
    if (t1 > 0) triN(B.dish, A, Cq, D, nOf(k, t0), nOf(k + 1, t1), nOf(k, t1), [0, 0], [1, 1], [0, 1]);
  }
  for (const [t, n] of [[0.9, 30], [0.62, 18], [0.36, 10]]) for (let i = 0; i < n; i++) { // downlights
    const kk = (i / n) * perim.length, k = Math.floor(kk), f = kk - k, a0 = ptA(k, t), a1 = ptA(k + 1, t), a = a0[0] + (a1[0] - a0[0]) * f, b = a0[1] + (a1[1] - a0[1]) * f, y = yOf(t) - 0.03, w = W(a, b);
    B.light.q([w[0] - 0.13, y, w[1] - 0.13], [w[0] + 0.13, y, w[1] - 0.13], [w[0] + 0.13, y, w[1] + 0.13], [w[0] - 0.13, y, w[1] + 0.13], 1, 1);
  }
  // cables: collar -> roof top, a fan of 44 stainless rods (LineSegments)
  const cab = [];
  for (let i = 0; i < 44; i++) {
    const kk = (i / 44) * perim.length, k = Math.floor(kk), f = kk - k, a0 = ptA(k, 0.93), a1 = ptA(k + 1, 0.93), a = a0[0] + (a1[0] - a0[0]) * f, b = a0[1] + (a1[1] - a0[1]) * f;
    const w = W(a, b), th = Math.atan2(w[1] - ap[2], w[0] - ap[0]);
    cab.push([[ap[0] + Math.cos(th) * 0.5, COL - 0.3, ap[2] + Math.sin(th) * 0.5], [w[0], TOP, w[1]]]);
  }
  near.add(lines(cab, 0xc9cdd2));
  // ---------- flagpole (front-left from the lawn), stage lights, shrubs ----------
  const fp = W(NA + 0.9, bF(NA + 0.9) - 0.6); cylY(B.iron, fp[0], fp[1], 0.07, PLAT, PLAT + 9.5, 8, 0.045); cylY(B.cap, fp[0], fp[1], 0.11, PLAT + 9.5, PLAT + 9.7, 8);
  for (const a of [-9.5, -3, 3, 9.5]) { const w = W(a, bF(a) - 1.2); obox(B.dark, w, [S[0], S[2]], 0.22, 0.22, 0.15, 0.6); }
  const shrubs = [], rs = rng(23);
  const along = (p, q, n, off) => { for (let i = 0; i < n; i++) { const s = (i + 0.5) / n; shrubs.push(W(p[0] + (q[0] - p[0]) * s + off[0], p[1] + (q[1] - p[1]) * s + off[1])); } };
  along(QL[1], QL[2], 9, [1.6, 0.6]); along(QL[0], nl, 2, [0, 2.2]); shrubs.push(W(-20.5, 15.8), W(24.5, 12.3), W(12, -20.5), W(-14, -16));
  const shG = new SphereGeometry(0.9, 9, 7), shM = new InstancedMesh(shG, new MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }), shrubs.length), m4 = new Matrix4(), q4 = new Quaternion(), cc = new Color();
  shrubs.forEach(([x, z], i) => { const s = 0.8 + rs() * 0.6, y0 = inPoly(x, z, QUAD) ? PLAT : 0; m4.compose(new Vector3(x, y0 + s * 0.75, z), q4, new Vector3(s, s * 1.15, s)); shM.setMatrixAt(i, m4); shM.setColorAt(i, cc.set(rs() < 0.5 ? 0x24452a : 0x31532c)); });
  shM.castShadow = shM.receiveShadow = true; near.add(shM);

  let tris = 0; for (const b of Object.values(B)) if (b.tris) { near.add(b.mesh()); tris += b.tris; }
  tris += shrubs.length * shG.index.count / 3;

  // ---------- far LOD (< 400 tris): platform prism, three legs, stelae band, roof prism ----------
  const FM = { stone: std({ color: 0x8e8a80, roughness: 1 }), white: std({ color: 0xe8e6e0, roughness: 0.7 }), bronze: std({ color: 0x6e4a32, roughness: 0.8 }), roof: std({ color: 0xd8d5ce, roughness: 0.8 }) };
  const FB_ = Object.fromEntries(Object.entries(FM).map(([k, m]) => [k, new Buf(m)]));
  prism(FB_.stone, QUAD, 0, PLAT, 1);
  for (const [fa, fb] of feet) { const L = Math.hypot(fa, fb); beam(FB_.bronze, P(fa - (fa / L) * 0.2, fb - (fb / L) * 0.2, PLAT + 1.4), [ap[0], APEX, ap[2]], 0.6, 0.8); }
  for (let i = 0; i < 10; i++) {
    const t0 = -TH + (2 * TH * i) / 10, t1 = -TH + (2 * TH * (i + 1)) / 10, p0 = [SC[0] + SR * Math.sin(t0), SC[1] - SR * Math.cos(t0)], p1 = [SC[0] + SR * Math.sin(t1), SC[1] - SR * Math.cos(t1)];
    FB_.white.q(P(...p0, DECK), P(...p1, DECK), P(...p1, DECK + 8), P(...p0, DECK + 8), 1, 1);
  }
  prism(FB_.roof, hexW, FB, TOP, 1, true, true);
  let farTris = 0; for (const b of Object.values(FB_)) if (b.tris) { far.add(b.mesh()); farTris += b.tris; }
  far.visible = false;

  const group = new Group(); group.name = 'slayter'; group.add(near, far);
  lodSwitch(group, near, far, C, 250);
  // solid: the raised platform, except the low apron notch in front of the deck (walkable up to the deck step)
  const solids = [ringW];
  return { id: 'slayter', group, solids, update() {}, stats: { tris, farTris, drawsNear: drawCount(near), drawsFar: drawCount(far), centre: C } };
}
