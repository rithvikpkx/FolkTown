// Tippecanoe County Courthouse, Lafayette (team context). OSM way/283273584, collider replaced. Owner: "don't focus much beyond the
// bridge except the courthouse a little bit", so one cheap round: Second Empire limestone (1881-84) on its Greek-cross footprint.
// Refs: Wikimedia Commons "Corte del Condado de Tippecanoe ... 2012-10-15, DD 01.jpg" (Diego Delso, CC BY-SA 3.0) and
// "Tippecanoe courthouse 7-2004.jpg" (Blross, public domain).
//   * rusticated base (0-5 m), two tall storeys of round-arched windows to a 22 m cornice, balustraded attic to 23.2 m
//   * a pedimented portico of four columns centred on each arm end, on a podium
//   * four corner pavilions on the east and west arms with slate mansards, pedimented dormers and chimneys
//   * central square tower base, round clock drum with four faces, tall ribbed bell dome, lantern and the Justice statue at
//     about 64.6 m (212 ft; other sources give 226 ft with the statue)
// No LiDAR this side of the river; heights are from the photos scaled to the footprint. Everything merged per material.
import { kit, cv, ctex, pbr } from './lib/g5-farwest-kit.js';
import { std } from './lib/common.js';

const WAY = 'way/283273584';
const RING = [[1701.3, 941.2], [1701.3, 948.5], [1701.2, 953.6], [1701, 957.2], [1701, 961.4], [1701.2, 965.9], [1701.7, 974.8], [1710.2, 974.7], [1710.1, 968.9], [1715.2, 968.8], [1715.2, 976.8], [1715.4, 984.1], [1723, 984.1], [1727.5, 984.1], [1732.5, 984.1], [1740.7, 984.1], [1740.6, 976.2], [1740.5, 967], [1744.6, 967], [1744.7, 973], [1753.7, 972.8], [1753.8, 966.6], [1753.8, 960.8], [1753.6, 956.4], [1753.5, 953.1], [1753.2, 947.3], [1752.8, 940], [1743.6, 940], [1743.5, 945.5], [1739.9, 945.5], [1739.9, 938.9], [1740.7, 938.9], [1740.5, 931.3], [1735.5, 931.5], [1733.9, 931.3], [1731, 930.9], [1726.7, 930.7], [1720.6, 930.9], [1713.8, 931.4], [1714, 939.3], [1714.3, 945.2], [1711.2, 945.2], [1711.1, 941]];
const C = [1727.4, 957.6]; // tower centre
const LIME = '#d5cfc1';
// Round 2 (5 Dec): proportions taken from Delso's square-on photo of the 34 m east front: the main cornice is at about 16 m
// (it was 22 m, a third too tall), and each portico is a pier stage with the door up to a balcony at about 9 m, then
// four one-storey columns, entablature on the cornice line and a low pediment (it was four 14 m colossal columns).
const H = { base: 4.5, cornice: 16.4, attic: 17.2 };
const SH = (H.cornice - H.base) / 2; // storey, 5.95 m

// two storeys of round-arched windows in a 4 m bay, pilaster strips at the bay edges
function bodyTex() {
  const s = 24, w = 4 * s, h = SH * s, c = cv(w * 2, h * 2), g = c.getContext('2d');
  g.scale(2, 2); g.fillStyle = LIME; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(0,0,0,.06)'; g.fillRect(0, 0, 0.35 * s, h); g.fillRect(w - 0.35 * s, 0, 0.35 * s, h);
  g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, h - 0.35 * s, w, 0.35 * s); // string course at the storey line
  const ww = 1.7 * s, x = (w - ww) / 2, yb = h - 1.0 * s, yt = h - 4.9 * s;
  const arch = (pad) => { g.beginPath(); g.moveTo(x - pad, yb + pad); g.lineTo(x - pad, yt + ww / 2); g.arc(w / 2, yt + ww / 2, ww / 2 + pad, Math.PI, 0); g.lineTo(x + ww + pad, yb + pad); g.closePath(); g.fill(); };
  g.fillStyle = '#ebe7dc'; arch(3); g.fillStyle = '#2b333b'; arch(0);
  g.fillStyle = '#ebe7dc'; g.fillRect(w / 2 - 1, yt + ww / 2, 2, yb - yt - ww / 2); g.fillRect(x, yt + ww / 2 + 2.2 * s, ww, 2); // mullion and transom
  return ctex(c);
}
// rusticated basement: deep horizontal joints, one small window per 4 m bay
function baseTex() {
  const s = 24, w = 4 * s, h = 5 * s, c = cv(w * 2, h * 2), g = c.getContext('2d');
  g.scale(2, 2); g.fillStyle = '#c9c2b2'; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(0,0,0,.22)'; for (let y = 0.62 * s; y < h; y += 0.62 * s) g.fillRect(0, y, w, 2);
  g.fillStyle = '#e2ddd0'; g.fillRect(w / 2 - 0.8 * s - 2, h - 3.6 * s - 2, 1.6 * s + 4, 2.1 * s + 4);
  g.fillStyle = '#2b333b'; g.fillRect(w / 2 - 0.8 * s, h - 3.6 * s, 1.6 * s, 2.1 * s);
  return ctex(c);
}

export async function build(G) {
  const T = G?.terrain && !G.terrain.flat && G.terrain.heightAt ? G.terrain : null;
  const K = kit('ctx-l-courthouse', {
    body: std({ map: bodyTex(), roughness: 0.85 }), rust: std({ map: baseTex(), roughness: 0.9 }),
    lime: pbr('concrete034', { color: 0xe4dfd2, rough: 0.85, ns: 0.4 }),
    slate: std({ color: 0x6d7378, roughness: 0.75, metalness: 0.15 }), domeM: std({ color: 0xf0eee8, roughness: 0.5, metalness: 0.15 }),
    clock: std({ color: 0xf2eee2, emissive: 0x2a2820, roughness: 0.6 }), plinth: std({ color: 0x8c8880, roughness: 0.95 }),
  }, { FAR: 1e9 });
  const { B } = K;
  // ground: median and lowest round the walls (no flattening; a plinth runs down to the lowest ground)
  let base = 0, lo = 0;
  if (T) {
    const hs = [];
    for (let i = 0; i < RING.length; i++) { const a = RING[i], b = RING[(i + 1) % RING.length]; for (let k = 0; k < 4; k++) hs.push(T.heightAt(a[0] + ((b[0] - a[0]) * k) / 4, a[1] + ((b[1] - a[1]) * k) / 4)); }
    hs.sort((a, b) => a - b); base = hs[hs.length >> 1]; lo = hs[0];
  }
  const Y = (y) => base + y, xz = (p) => [p[0], p[2]];
  const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

  // walls: rusticated base, arched storeys, plain attic band; plinth below
  for (const f of K.ringFaces(RING, 0.3)) {
    const nb = Math.max(1, Math.round(f.L / 4)), u = nb, P = (s, y) => f.P(s, Y(y), 0);
    B.rust.q(P(0, 0), P(f.L, 0), P(f.L, H.base), P(0, H.base), 1, 1, [[0, 0], [u, 0], [u, 1], [0, 1]]);
    B.body.q(P(0, H.base), P(f.L, H.base), P(f.L, H.cornice), P(0, H.cornice), 1, 1, [[0, 0], [u, 0], [u, 2], [0, 2]]);
    B.lime.q(P(0, H.cornice), P(f.L, H.cornice), P(f.L, H.attic), P(0, H.attic), 0.5, 0.5);
    if (base - lo > 0.05) B.plinth.q(P(0, lo - base - 0.6), P(f.L, lo - base - 0.6), P(f.L, 0.02), P(0, 0.02), 0.3, 0.3);
  }
  K.prism(B.lime, K.offsetRing(RING, -0.45), Y(H.base - 0.35), Y(H.base), 0.5, 0.5, { top: false, bottom: true }); // water table
  K.prism(B.lime, K.offsetRing(RING, -0.7), Y(H.cornice - 0.8), Y(H.cornice), 0.5, 0.5, { top: false, bottom: true }); // cornice
  K.flatRoof(RING, Y(H.cornice + 0.05), { ph: H.attic - H.cornice - 0.05, t: 0.35, far: false, cop: 'lime' });

  const solids = [{ poly: RING, topY: Y(H.attic), baseY: lo - 2 }];
  const roofSolids = []; // mansards and corner domes, appended after the tower so the first six indices stay put

  // porticoes, centred on each arm end (face a -> b, outward n): a rusticated pier stage with the door up to a balcony,
  // four columns standing on the balcony, entablature on the cornice line, low pediment
  const yBal = 9, yCol = yBal + 0.5;
  const portico = (a, b, n, w, d = 2.2) => {
    const f = K.face(a, b, n), sc = f.L / 2, s0 = sc - w / 2, s1 = sc + w / 2, P = (s, y, o) => f.P(s, Y(y), o);
    const pod = [P(s0, 0, 0), P(s1, 0, 0), P(s1, 0, d + 0.3), P(s0, 0, d + 0.3)].map(xz);
    K.prism(B.rust, [P(s0, 0, 0), P(s1, 0, 0), P(s1, 0, d), P(s0, 0, d)].map(xz), Y(0), Y(yBal), 0.25, 0.2, { top: false });
    const cs = [0, 1, 2, 3].map((i) => s0 + 1.1 + (i * (w - 2.2)) / 3);
    for (const s of cs) K.prism(B.lime, [P(s - 0.6, 0, d), P(s + 0.6, 0, d), P(s + 0.6, 0, d + 0.3), P(s - 0.6, 0, d + 0.3)].map(xz), Y(1.9), Y(yBal), 0.5, 0.5, { top: false }); // piers
    for (let i = 0; i < 3; i++) { // openings between the piers: the arched door in the middle, windows either side
      const a0 = cs[i] + 0.9, a1 = cs[i + 1] - 0.9, m = (a0 + a1) / 2, r = (a1 - a0) / 2, yt = i === 1 ? 6.6 : 6.2, yb = i === 1 ? 1.9 : 3.2;
      B.dark.q(P(a0, yb, d + 0.02), P(a1, yb, d + 0.02), P(a1, yt, d + 0.02), P(a0, yt, d + 0.02), 1, 1);
      for (let k = 0; k < 6; k++) { const t0 = (k / 6) * Math.PI, t1 = ((k + 1) / 6) * Math.PI; B.dark.tri(P(m, yt, d + 0.02), P(m + Math.cos(t0) * r, yt + Math.sin(t0) * r, d + 0.02), P(m + Math.cos(t1) * r, yt + Math.sin(t1) * r, d + 0.02), [0, 0], [1, 0], [0, 1]); }
    }
    K.prism(B.lime, [P(s0 - 0.2, 0, 0), P(s1 + 0.2, 0, 0), P(s1 + 0.2, 0, d + 0.4), P(s0 - 0.2, 0, d + 0.4)].map(xz), Y(yBal), Y(yCol), 0.5, 0.5, { bottom: true }); // balcony
    K.prism(B.lime, [P(s0, 0, d + 0.05), P(s1, 0, d + 0.05), P(s1, 0, d + 0.3), P(s0, 0, d + 0.3)].map(xz), Y(yCol), Y(yCol + 0.95), 0.5, 0.5); // balustrade
    solids.push({ poly: pod, topY: Y(yCol), baseY: lo - 2 });
    for (const s of cs) {
      const p = P(s, 0, d - 0.7);
      K.prism(B.lime, rect(p[0] - 0.55, p[2] - 0.55, p[0] + 0.55, p[2] + 0.55), Y(yCol), Y(yCol + 0.4), 0.5, 0.5); // base
      K.cyl(B.lime, p[0], p[2], 0.42, Y(yCol + 0.4), Y(H.cornice - 2.2), 10, 0.36);
      K.prism(B.lime, rect(p[0] - 0.6, p[2] - 0.6, p[0] + 0.6, p[2] + 0.6), Y(H.cornice - 2.2), Y(H.cornice - 1.8), 0.5, 0.5); // capital
    }
    const ent = [P(s0 - 0.3, 0, 0), P(s1 + 0.3, 0, 0), P(s1 + 0.3, 0, d + 0.3), P(s0 - 0.3, 0, d + 0.3)].map(xz);
    K.prism(B.lime, ent, Y(H.cornice - 1.8), Y(H.cornice + 0.2), 0.5, 0.5, { bottom: true });
    const hp = w * 0.2, y0 = H.cornice + 0.2, L0 = P(s0 - 0.5, y0, d + 0.5), R0 = P(s1 + 0.5, y0, d + 0.5), T0 = P(sc, y0 + hp, d + 0.5);
    const L1 = P(s0 - 0.5, y0, -1.5), R1 = P(s1 + 0.5, y0, -1.5), T1 = P(sc, y0 + hp, -1.5);
    B.lime.tri(L0, R0, T0, [0, 0], [w * 0.5, 0], [w * 0.25, hp * 0.5]);
    B.slate.q(L0, T0, T1, L1, 0.5, 0.5); B.slate.q(T0, R0, R1, T1, 0.5, 0.5);
  };
  portico([1714, 931.2], [1740.6, 931.2], [0, -1], 12.5);  // north (Main St)
  portico([1715.3, 984.1], [1740.7, 984.1], [0, 1], 12.5); // south (Columbia St)
  portico([1701.1, 951], [1701.1, 965], [-1, 0], 12.5);     // west (3rd St)
  portico([1753.7, 950], [1753.7, 963], [1, 0], 12.5);      // east (4th St)

  // corner pavilions on the E and W arms: slate mansard, a pedimented dormer on each outer face, a chimney on the inner corner
  const mansard = ([x0, z0, x1, z1], outs, chim) => {
    const y0 = Y(H.attic), y1 = Y(H.attic + 4.6), i0 = 0.25, i1 = 2.1;
    roofSolids.push({ poly: rect(x0 + i0, z0 + i0, x1 - i0, z1 - i0), topY: Y(H.attic + 3), baseY: Y(H.attic - 1) });
    const b = rect(x0 + i0, z0 + i0, x1 - i0, z1 - i0), t = rect(x0 + i1, z0 + i1, x1 - i1, z1 - i1);
    for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; B.slate.q([b[k][0], y0, b[k][1]], [b[j][0], y0, b[j][1]], [t[j][0], y1, t[j][1]], [t[k][0], y1, t[k][1]], 0.5, 0.5); }
    K.prism(B.lime, t, y1, y1 + 0.35, 0.5, 0.5); // cresting cap
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    for (const [nx, nz] of outs) { // dormer standing on the cornice line, half out of the slope
      const e = [-nz, nx], f0 = [cx + nx * ((x1 - x0) / 2 - 0.1), cz + nz * ((z1 - z0) / 2 - 0.1)];
      const at = (s, o) => [f0[0] + e[0] * s - nx * o, f0[1] + e[1] * s - nz * o];
      K.prism(B.lime, [at(-1.3, 0), at(1.3, 0), at(1.3, 2.6), at(-1.3, 2.6)], y0, y0 + 3.4, 0.5, 0.5);
      const v = (s, o, y) => { const p = at(s, o); return [p[0], y, p[1]]; };
      B.lime.tri(v(-1.5, -0.1, y0 + 3.4), v(1.5, -0.1, y0 + 3.4), v(0, -0.1, y0 + 4.5), [0, 0], [1.5, 0], [0.75, 0.5]);
      B.slate.q(v(-1.5, -0.1, y0 + 3.4), v(0, -0.1, y0 + 4.5), v(0, 2.6, y0 + 4.5), v(-1.5, 2.6, y0 + 3.4), 0.5, 0.5);
      B.slate.q(v(0, -0.1, y0 + 4.5), v(1.5, -0.1, y0 + 3.4), v(1.5, 2.6, y0 + 3.4), v(0, 2.6, y0 + 4.5), 0.5, 0.5);
      const wp = v(0, -0.12, 0); B.dark.q([wp[0] - e[0] * 0.55, y0 + 0.7, wp[2] - e[1] * 0.55], [wp[0] + e[0] * 0.55, y0 + 0.7, wp[2] + e[1] * 0.55], [wp[0] + e[0] * 0.55, y0 + 2.7, wp[2] + e[1] * 0.55], [wp[0] - e[0] * 0.55, y0 + 2.7, wp[2] - e[1] * 0.55], 1, 1);
    }
    K.prism(B.lime, rect(chim[0] - 0.7, chim[1] - 0.7, chim[0] + 0.7, chim[1] + 0.7), y0, Y(H.attic + 6.2), 0.5, 0.5);
  };
  mansard([1701.3, 941.1, 1711.1, 951], [[-1, 0], [0, -1]], [1709.6, 949.6]);
  mansard([1701.5, 965, 1710.2, 974.8], [[-1, 0], [0, 1]], [1708.8, 966.4]);
  mansard([1743.6, 940, 1753.2, 950], [[1, 0], [0, -1]], [1745, 948.6]);
  mansard([1744.7, 963, 1753.7, 972.9], [[1, 0], [0, 1]], [1746.1, 964.4]);

  // small square slate domes on the outer corners of the north and south arms, either side of the porticoes (Delso's photo
  // shows them past the end pavilions): short drum, bell profile, lantern and finial
  const cdome = (x0, z0, x1, z1) => {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, hw = (x1 - x0) / 2, yd = H.attic + 1.1, hd = 3.6, N = 5;
    K.prism(B.lime, rect(x0, z0, x1, z1), Y(H.attic), Y(yd), 0.5, 0.5, { top: false });
    const ring = (t) => { const i = hw * 0.88 * (1 - Math.sqrt(Math.max(0, 1 - t * t))) + 0.05; return { r: rect(cx - hw + i, cz - hw + i, cx + hw - i, cz + hw - i), y: Y(yd + hd * Math.sin((t * Math.PI) / 2)) }; };
    for (let k = 0; k < N; k++) {
      const A = ring(k / N), Bq = ring((k + 1) / N);
      for (let j = 0; j < 4; j++) { const m = (j + 1) % 4; B.slate.q([A.r[j][0], A.y, A.r[j][1]], [A.r[m][0], A.y, A.r[m][1]], [Bq.r[m][0], Bq.y, Bq.r[m][1]], [Bq.r[j][0], Bq.y, Bq.r[j][1]], 0.5, 0.5); }
    }
    const yt = yd + hd;
    K.prism(B.lime, rect(cx - 0.6, cz - 0.6, cx + 0.6, cz + 0.6), Y(yt - 0.1), Y(yt + 1.3), 0.5, 0.5, { top: false });
    K.cyl(B.slate, cx, cz, 0.95, Y(yt + 1.3), Y(yt + 2.1), 4, 0.15);
    K.cyl(B.dark, cx, cz, 0.06, Y(yt + 2.1), Y(yt + 3.1), 4);
    roofSolids.push({ poly: rect(x0, z0, x1, z1), topY: Y(yd + hd * 0.6), baseY: Y(H.attic - 1) });
  };
  cdome(1714.3, 931.7, 1719.9, 937.3);
  cdome(1734.8, 931.7, 1740.4, 937.3);
  cdome(1715.6, 978.3, 1721.2, 983.9);
  cdome(1734.8, 978.3, 1740.4, 983.9);

  // tower: square base with arched windows, round clock drum, balustrade, ribbed bell dome, lantern, finial and statue
  const [cx, cz] = C, tb = rect(cx - 6.5, cz - 6.5, cx + 6.5, cz + 6.5), yT0 = H.attic, yT1 = 27;
  for (const f of K.ringFaces(tb, 0.3)) { const P = (s, y) => f.P(s, Y(y), 0); B.body.q(P(0, yT0), P(f.L, yT0), P(f.L, yT1), P(0, yT1), 1, 1, [[0, 0], [3, 0], [3, 2], [0, 2]]); }
  K.prism(B.lime, K.offsetRing(tb, -0.5), Y(yT1), Y(yT1 + 0.7), 0.5, 0.5, { bottom: true });
  const yd0 = yT1 + 0.7, yd1 = yd0 + 6.2, rd = 5.6;
  K.cyl(B.lime, cx, cz, rd, Y(yd0), Y(yd1), 16);
  for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; K.cyl(B.lime, cx + Math.cos(a) * (rd + 0.25), cz + Math.sin(a) * (rd + 0.25), 0.28, Y(yd0), Y(yd1), 6); } // colonnettes
  for (const [nx, nz] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) { // clock faces, hands at ten past ten
    const o = [cx + nx * (rd + 0.6), cz + nz * (rd + 0.6)], e = [-nz, nx], yc = Y(yd0 + 3.4), r = 1.55, N = 14;
    const p = (a, rr, out = 0) => [o[0] + e[0] * Math.cos(a) * rr + nx * out, yc + Math.sin(a) * rr, o[1] + e[1] * Math.cos(a) * rr + nz * out];
    for (let k = 0; k < N; k++) B.clock.tri(p(0, 0), p(((k + 1) / N) * Math.PI * 2, r), p((k / N) * Math.PI * 2, r), [0, 0], [1, 0], [0, 1]);
    for (const [a, l] of [[Math.PI * 0.83, 0.85], [Math.PI * 0.17, 1.25]]) { const q0 = p(a + Math.PI / 2, 0.07, 0.03), q1 = p(a - Math.PI / 2, 0.07, 0.03), q2 = p(a, l, 0.03); B.dark.tri(q0, q1, q2, [0, 0], [1, 0], [0, 1]); }
  }
  K.cyl(B.lime, cx, cz, rd + 0.6, Y(yd1), Y(yd1 + 0.8), 16); // balustrade ring
  const yb0 = yd1 + 0.8, hb = 14.6, rb = 5.2, NP = 9, prof = [];
  for (let k = 0; k <= NP; k++) { const t = k / NP; prof.push([rb * Math.max(0.06, 1 - Math.pow(t, 1.9)) * (1 - 0.1 * t), Y(yb0 + hb * t)]); }
  for (let k = 0; k < NP; k++) K.cyl(B.domeM, cx, cz, prof[k][0], prof[k][1], prof[k + 1][1], 16, prof[k + 1][0]);
  const yl = yb0 + hb - 0.6;
  K.cyl(B.lime, cx, cz, 1.8, Y(yl), Y(yl + 0.6), 10);
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; K.cyl(B.lime, cx + Math.cos(a) * 1.3, cz + Math.sin(a) * 1.3, 0.16, Y(yl + 0.6), Y(yl + 3.4), 5); }
  K.cyl(B.dark, cx, cz, 1.05, Y(yl + 0.6), Y(yl + 3.4), 8);
  K.cyl(B.domeM, cx, cz, 1.75, Y(yl + 3.4), Y(yl + 5.2), 10, 0.3);
  K.cyl(B.domeM, cx, cz, 0.28, Y(yl + 5.2), Y(59.6), 6, 0.2);
  K.cyl(B.domeM, cx, cz, 0.55, Y(59.6), Y(60.3), 8); // statue pedestal
  K.cyl(B.domeM, cx, cz, 0.55, Y(60.3), Y(63.7), 7, 0.32); // Justice: robe and torso
  K.cyl(B.domeM, cx, cz, 0.26, Y(63.7), Y(64.6), 6, 0.2); // head
  K.obox(B.domeM, cx + 0.5, cz, 0, 0.5, 0.08, Y(62.8), Y(62.95)); // arm and scales beam
  solids.push({ poly: tb, topY: Y(yb0 + hb * 0.6), baseY: Y(H.attic - 1) });
  solids.push(...roofSolids);

  const h = K.finish({ solids, centre: C, stats: { buildings: 1 } });
  return { ...h, terrainAware: true, replaces: [WAY] };
}
