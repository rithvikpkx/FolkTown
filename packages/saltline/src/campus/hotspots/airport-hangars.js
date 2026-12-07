// Purdue University Airport (KLAF) hangar row and airside buildings (team alt/airport): Hangar 4 (the big "P" hangar on
// the main apron: light-grey corrugated cladding, eight-leaf sliding door wall on the apron side, the black Motion P on
// the solid bay, the exposed zig-zag roof trusses and the white annex), Hangars 5 / 6 / 6W and the low block behind 6,
// the Holleman-Niswonger Simulator Center (SIML) with its north wing and the dark link to 6W, the six T-hangar / box
// hangar rows west of the fleet ramp (maroon and grey roofs, sliding door leaves, T labels on the gable ends), the
// two loose hangars south of the rows, and the FBO hangar "7" (Purdue Aviation, LLC) with its office lean-to and tan annex.
// References: reference/alt/airport-hangars/* (p-hangar-side-elevation-with-tower, hangar-row-and-fleet-2012,
// fbo-hangar-with-sr20-2012, fbo-lafayette-aviation-hangar-2011, hangars-at-dusk), IGIO 2023 ortho (roof colours, truss
// pattern, door sides), OSM ways 301915048, 301915759, 301915758, 301915757, 301915243, 301915236-242, 301915045/046.
// Assumptions (no photo): SIML walls and entrance, the link block, T-label numbering, FBO lettering now reading
// PURDUE AVIATION (photo shows the old Lafayette Aviation lettering in the same place).
// context: SIML has a lazy, sliced interior (lib/simcenter-interior.js: lobby, ops room, briefing, Frasca/Redbird lab,
// 737 and Hawker pods; refs reference/alt/airport-simcenter/*). Its footprint prisms are replaced by SI.shell + SI.solids.
// context: Hangar 6 has one too (lib/h6-propulsion-interior.js: turbofan / propulsion lab and the engine test cell, refs
// reference/alt/airport-hangars/turbofan-lab etc.), entered by the personnel door at face 0 u 0.7..1.8; its prism is
// replaced by HI.shell + HI.solids. Both interiors go to the loader as one (mergeInteriors: one `interior` per module).
import { Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, ShapeUtils, Vector2 } from 'three';
import { rng } from './lib/common.js';
import { GB, col, cTex, footing, motionPWide, pump, terrainOf } from './lib/alt-airport-kit.js';
import { frame, qn, sash, wallHoles, wbox } from './lib/alt-airport-arch.js';
import { BRICK_U, BRICK_V, materials, yielder } from './lib/alt-airport-site.js';
import { HANGAR_TEX, simInterior } from './lib/simcenter-interior.js'; // context: SimCenter wing and simulator bay interior
import { h6Interior, mergeInteriors } from './lib/h6-propulsion-interior.js'; // context: Hangar 6 propulsion lab + test cell

const ID = 'airport-hangars';
// Hangar 4 main rectangle (A..D0 NW face, D0..E NE end, E..B apron door face, B..A SW end) and its NE annex
const H4 = [[-1640.17, 1339.51], [-1577.62, 1284.61], [-1548.48, 1317.81], [-1611.03, 1372.71]];
const H4X = [[-1551.62, 1314.22], [-1544.14, 1307.66], [-1540.99, 1311.25], [-1548.48, 1317.81]];
const H4OSM = [[-1640.17, 1339.51], [-1611.03, 1372.71], [-1540.99, 1311.25], [-1544.14, 1307.66], [-1551.62, 1314.22], [-1577.62, 1284.61]];
const H5 = [[-1628.75, 1220.68], [-1623.03, 1184.57], [-1653.67, 1179.71], [-1659.39, 1215.83]]; // edge 3 = south gable (doors)
const H6 = [[-1706.73, 1208.05], [-1670.92, 1213.91], [-1667.19, 1191.07], [-1703, 1185.21]]; // edge 0 = south (doors)
const H6W = [[-1742.52, 1202.95], [-1706.73, 1208.05], [-1700.4, 1169.6], [-1736, 1163.69]];
const H6E = [[-1700.4, 1169.6], [-1703, 1185.21], [-1676.2, 1189.61], [-1673.62, 1174.05]];
const SIML = [[-1781.64, 1156.6], [-1784.65, 1173.98], [-1778.5, 1175.04], [-1782.1, 1195.83], [-1769.39, 1198.02], [-1767.87, 1198.29], [-1762.76, 1199.18], [-1756.16, 1161.01]];
const LINK = [[-1756.9, 1165.3], [-1736.7, 1168.0], [-1742.0, 1199.8], [-1762.2, 1196.0]];
const ROWS = [
  { id: 301915242, q: [[-1874.23, 1174.18], [-1877.04, 1191.78], [-1807.68, 1202.83], [-1804.87, 1185.22]], kind: 't', label: 'T1' },
  { id: 301915239, q: [[-1879.99, 1207.31], [-1882.87, 1225.21], [-1812.55, 1236.52], [-1809.67, 1218.63]], kind: 't', label: 'T2' },
  { id: 301915238, q: [[-1890.8, 1245.04], [-1893.95, 1264.11], [-1819.47, 1276.4], [-1816.32, 1257.32]], kind: 'g', label: 'T5', roof: 0x8d9092 },
  { id: 301915237, q: [[-1896.66, 1285.26], [-1899.7, 1303.38], [-1828.47, 1315.31], [-1825.43, 1297.19]], kind: 'g', label: 'T6', roof: 0xb4bcc2 },
  { id: 301915241, q: [[-1786.43, 1255.33], [-1788.73, 1267.61], [-1728.68, 1278.83], [-1726.39, 1266.54]], kind: 't', label: 'T3' },
  { id: 301915240, q: [[-1790.87, 1284.57], [-1792.66, 1295.89], [-1732.56, 1305.35], [-1730.78, 1294.02]], kind: 't', label: 'T4' },
];
const H236 = [[-1758.34, 1331.11], [-1764.03, 1370.93], [-1745.07, 1373.64], [-1739.38, 1333.83]]; // edge 2 = east (doors)
const H045 = [[-1920.25, 1426.21], [-1880.91, 1433.01], [-1874.32, 1394.93], [-1913.65, 1388.12]]; // edge 0 = south (doors)
// FBO (301915046): main hangar parallelogram (edge 0 south apron face, edge 2 north lot face), office lean-to, tan annex
const FBO = [[-1817.27, 1455.85], [-1743.75, 1466.13], [-1737.32, 1428.15], [-1810.84, 1417.87]];
const FBOL = [[-1775.88, 1423.78], [-1773.76, 1411.21], [-1733.66, 1418], [-1735.74, 1430.21]];
const FBOE = [[-1735.74, 1430.21], [-1726.23, 1431.82], [-1731.89, 1470.47], [-1744.1, 1468.69]];
const FBOOSM = [[-1810.84, 1417.87], [-1817.27, 1455.85], [-1743.75, 1466.13], [-1744.1, 1468.69], [-1731.89, 1470.47], [-1729.29, 1450.71], [-1725.63, 1451.33], [-1724.4, 1444.09], [-1728.19, 1443.44], [-1726.23, 1431.82], [-1735.74, 1430.21], [-1733.66, 1418], [-1773.76, 1411.21], [-1775.88, 1423.78]];

const IDS = [301915048, 301915759, 301915758, 301915757, 301915243, 301915236, 301915237, 301915238, 301915239, 301915240, 301915241, 301915242, 301915045, 301915046];
const CLEAR = [H4OSM, H5, H6, H6W, H6E, SIML, LINK, H236, H045, FBOOSM, ...ROWS.map((r) => r.q)];
export const lod = { defer: true, centre: [-1730, 1320], radius: 250, hide: 1500, replaces: IDS.map((i) => 'way/' + i), clear: CLEAR };

// colours
const GREY = col(0xd4d7d8), GREY2 = col(0xc3c7c9), PALE = col(0xe4e5e2), MAROON = col(0x6e3a32), DGREY = col(0x55595c), BEIGE = col(0xd3cdbd);
const TAN = col(0xd8c79c), WHITE = col(0xf2f2ee), TRIM = col(0xe6e7e4), SEAM = col(0x6c7073), CONC = col(0xbdb8ad), DOOR = col(0x5d6266);
const STEEL = col(0xb9bec2), FRAMEC = col(0x8d9296), BLKC = col(0x1b1c1e), RED = col(0x8a2a24);

/** corrugated / trapezoidal rib albedo + normal map: 256 px = 1.2 m, 4 ribs of 0.3 m */
function ribTextures() {
  const prof = (f) => (f < 0.5 ? 0 : f < 0.6 ? 1 : f < 0.88 ? 0 : -1); // flank slope sign across one rib
  const map = cTex(256, 64, (cx, w, h) => {
    for (let x = 0; x < w; x++) {
      const f = (x % 64) / 64, s = prof(f), v = s > 0 ? 255 : s < 0 ? 176 : f >= 0.6 ? 240 : 226;
      cx.fillStyle = `rgb(${v},${v},${v})`; cx.fillRect(x, 0, 1, h);
    }
    const R = rng(11); for (let i = 0; i < 500; i++) { cx.globalAlpha = 0.07 * R(); cx.fillStyle = R() < 0.5 ? '#7f7f7a' : '#ffffff'; cx.fillRect(R() * w, R() * h, 2, 1); }
    // weathering: faint rain streaks running down the rib valleys
    for (let i = 0; i < 40; i++) { cx.globalAlpha = 0.05 + 0.07 * R(); cx.fillStyle = R() < 0.7 ? '#5d5f5c' : '#8a8478'; cx.fillRect(Math.floor(R() * w), R() * h * 0.5, 1 + (R() < 0.3 ? 1 : 0), h * (0.3 + 0.7 * R())); }
    cx.globalAlpha = 1;
  }, { repeat: true });
  const normalMap = cTex(256, 64, (cx, w, h) => {
    for (let x = 0; x < w; x++) {
      const nx = prof((x % 64) / 64) * 0.7, nz = Math.sqrt(1 - nx * nx);
      cx.fillStyle = `rgb(${Math.round(128 + 127 * nx)},128,${Math.round(128 + 127 * nz)})`; cx.fillRect(x, 0, 1, h);
    }
  }, { repeat: true, srgb: false });
  return { map, normalMap };
}

/** quad with per-corner colours (ca..cd) and uvs, wound so its normal points along nrm */
function qc(gb, a, b, c, d, nrm, ca, cb, cc, cd, uv) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  let P = [[a, ca, uv[0]], [b, cb, uv[1]], [c, cc, uv[2]], [d, cd, uv[3]]];
  if (nx * nrm[0] + ny * nrm[1] + nz * nrm[2] < 0) P = [P[0], P[3], P[2], P[1]];
  for (const i of [0, 1, 2, 0, 2, 3]) { const [p, col, t] = P[i]; gb.v(p[0], p[1], p[2], nrm[0], nrm[1], nrm[2], col, t[0], t[1]); }
}
/**
 * Weathered metal cladding on F, u0..u1, y0..y1 (absolute y) with rectangular holes: split into vertical panels of width pw,
 * each panel a slightly different tone (faded / replaced sheets), darkened toward the ground (splash grime, from g0 up to
 * g0 + 1.8 m) and a little under the eave (drip staining). uv in metres * su / sv, face offset d.
 */
function wallG(gb, F, u0, u1, y0, y1, holes, o) {
  const base = o.color, su = o.su ?? 1 / 1.2, sv = o.sv ?? 1 / 1.2, d = o.d ?? 0, pw = o.pw ?? 2.4, g0 = o.g0 ?? y0, jit = o.jit ?? 0.07;
  const R = rng(o.seed ?? 3), H = holes.filter((h) => h.u1 > u0 && h.u0 < u1 && h.v1 > y0 && h.v0 < y1);
  const xs = new Set([u0, u1]);
  for (let u = u0 + pw; u < u1 - 0.05; u += pw) xs.add(u);
  for (const h of H) { xs.add(Math.max(u0, h.u0)); xs.add(Math.min(u1, h.u1)); }
  const X = [...xs].sort((a, b) => a - b);
  // per-panel drip streak under the eave: length sl, strength sa (some sheets badly stained, most lightly)
  let sl = 1.2, sa = 0.07;
  const grade = (y) => { const t = Math.min(1, Math.max(0, (y - g0) / 1.8)); let f = 0.74 + 0.26 * Math.sqrt(t); if (y > y1 - sl) f *= 1 - sa * Math.pow((y - (y1 - sl)) / sl, 0.7); return f; };
  const rows = (a, b) => { const r = [a]; for (const y of [g0 + 0.35, g0 + 0.9, g0 + 1.8, y1 - sl]) if (y > a + 0.02 && y < b - 0.02) r.push(y); r.sort((p, q) => p - q); r.push(b); return r; };
  let tone = 1, lastPanel = -1;
  for (let i = 0; i + 1 < X.length; i++) {
    const a = X[i], b = X[i + 1]; if (b - a < 1e-4) continue;
    const pi = Math.floor((a + 1e-3 - u0) / pw); if (pi !== lastPanel) { tone = 1 + (R() - 0.5) * 2 * jit; if (R() < 0.12) tone *= 0.9; const st = o.streak ?? 0.08; sl = 1.2 + R() * (y1 - y0) * 0.5; sa = st * (R() < 0.35 ? 1.6 + R() : 0.4 + R() * 0.6); lastPanel = pi; }
    const m = (a + b) / 2, hs = H.filter((h) => h.u0 <= m && h.u1 >= m).sort((p, q) => p.v0 - q.v0);
    const spans = []; let y = y0;
    for (const h of hs) { if (h.v0 > y + 1e-4) spans.push([y, Math.min(h.v0, y1)]); y = Math.max(y, h.v1); }
    if (y < y1 - 1e-4) spans.push([y, y1]);
    for (const [ya, yb] of spans) {
      const r = rows(ya, yb);
      for (let k = 0; k + 1 < r.length; k++) {
        const p = r[k], q = r[k + 1], cp = base.map((v) => Math.min(1, v * tone * grade(p))), cq = base.map((v) => Math.min(1, v * tone * grade(q)));
        qc(gb, F.P(a, p, d), F.P(b, p, d), F.P(b, q, d), F.P(a, q, d), F.N, cp, cp, cq, cq, [[a * su, p * sv], [b * su, p * sv], [b * su, q * sv], [a * su, q * sv]]);
      }
    }
  }
}

/** sign atlas, 1024 x 512 (perf, V-INT-023: was drawn at 2x, 2048 x 1024 px; same layout at 1x) */
function signAtlas() {
  return cTex(1024, 512, (cx) => {
    cx.clearRect(0, 0, 1024, 512);
    const font = (w, s, f = '"Helvetica Neue", Arial, sans-serif') => `${w} ${s}px ${f}`;
    cx.textAlign = 'center'; cx.textBaseline = 'middle';
    // P (0,0,320,130): wide Motion P, black fill, light keyline, black rim (Hangar 4)
    motionPWide(cx, 160, 65, 112, { fill: '#121314', key: '#e4e4de', rim: '#121314', rw: 7, kw: 2.4 });
    // plate (330,0,160,90): dark upper panel with white lettering over a pale lower strip (photo)
    cx.fillStyle = '#24272a'; cx.fillRect(330, 0, 160, 54); cx.fillStyle = '#cfd2d0'; cx.fillRect(330, 54, 160, 36);
    cx.fillStyle = '#eeeeea'; cx.font = font('bold', 17); cx.fillText('PURDUE UNIVERSITY', 410, 18, 150); cx.fillText('AIRPORT', 410, 39, 150);
    cx.fillStyle = '#3a3c3f'; cx.font = font('500', 12); cx.fillText('HANGAR 4  -  NO ADMITTANCE', 410, 72, 150);
    // PURDUE AVIATION lettering (0,210,1024,110), transparent background
    cx.fillStyle = '#4a1d22'; cx.font = font('italic 900', 92, '"Arial Black", "Helvetica Neue", Arial, sans-serif'); cx.fillText('PURDUE AVIATION', 512, 268, 1000);
    // number plates (k*90, 330, 80, 80): 7 5 6 6W 4
    ['7', '5', '6', '6W', '4'].forEach((s, k) => {
      const x = k * 90; cx.fillStyle = '#f6f6f3'; cx.fillRect(x, 330, 80, 80); cx.strokeStyle = '#2a2b2d'; cx.lineWidth = 3; cx.strokeRect(x + 2, 332, 76, 76);
      cx.fillStyle = '#17181a'; cx.font = font('bold', s.length > 1 ? 44 : 60); cx.fillText(s, x + 40, 373, 70);
    });
    // T labels (460 + k*90, 330, 80, 60), black on transparent
    for (let k = 0; k < 6; k++) { cx.fillStyle = '#17181a'; cx.font = font('bold', 50); cx.fillText('T' + (k + 1), 500 + k * 90, 362, 76); }
    // SIML plate (0,420,600,80)
    const b = cx.createLinearGradient(0, 420, 0, 500); b.addColorStop(0, '#2e3236'); b.addColorStop(1, '#1d2023');
    cx.fillStyle = b; cx.fillRect(0, 420, 600, 80); cx.strokeStyle = '#b9bdc0'; cx.lineWidth = 3; cx.strokeRect(3, 423, 594, 74);
    cx.fillStyle = '#f0f0ec'; cx.font = font('bold', 30); cx.fillText('HOLLEMAN-NISWONGER', 300, 448, 560); cx.font = font('500', 22); cx.fillText('SIMULATOR CENTER', 300, 480, 560);
  }, { aniso: 8 });
}
const atlasUV = (x, y, w, h) => { const W = 1024, H = 512; return [[x / W, 1 - (y + h) / H], [(x + w) / W, 1 - (y + h) / H], [(x + w) / W, 1 - y / H], [x / W, 1 - y / H]]; };

const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], len = (a) => Math.hypot(a[0], a[1]);
const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const centroid = (p) => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
/** frame along a -> b with its normal pointing away from c */
function outward(a, b, c) { let F = frame(a, b); const m = mid(a, b); if ((c[0] - m[0]) * F.n[0] + (c[1] - m[1]) * F.n[1] > 0) F = frame(b, a); return F; }
/** rotate a quad so that edge 0 is a long side */
const longFirst = (q) => (len(sub(q[1], q[0])) >= len(sub(q[2], q[1])) ? q : [q[1], q[2], q[3], q[0]]);
/** intervals of [0, L] not covered by the openings */
function gaps(L, ops) { const s = ops.map((o) => [Math.max(0, o.u0), Math.min(L, o.u1)]).sort((a, b) => a[0] - b[0]); const out = []; let u = 0; for (const [a, b] of s) { if (a > u) out.push([u, a]); u = Math.max(u, b); } if (u < L) out.push([u, L]); return out; }

export async function build(G) {
  const { T, h } = terrainOf(G), y = yielder();
  const group = new Group(); group.name = ID;
  const M = materials({ glass: { color: 0x4e5d66, lit: 0.25, seed: 41, room: [4, 3, 6] } });
  const rib = ribTextures();
  const ribMat = new MeshStandardMaterial({ map: rib.map, normalMap: rib.normalMap, vertexColors: true, roughness: 0.48, metalness: 0.35 });
  const signMat = new MeshStandardMaterial({ map: signAtlas(), alphaTest: 0.5, roughness: 0.55, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const litMat = new MeshBasicMaterial({ vertexColors: true });
  const RB = new GB({ uv: true }), BK = new GB({ uv: true }), V = new GB(), MT = new GB(), GL = new GB({ color: false }), SG = new GB({ color: false, uv: true }), LT = new GB();
  const FAR = new GB();
  // context: the SimCenter wing's window and entrance glazing (WG) looks into the interior (lib/simcenter-interior.js; team
  // alt/context): this glass while it is hidden, its clear glass while it shows; the entrance door glass (GD) and the leaves'
  // stiles, rail and pulls (DL) are drawn only while it is hidden (it draws the pair swung in)
  const WG = new GB({ color: false }), GD = new GB({ color: false }), DL = new GB();
  const signQ = (F, uLo, uHi, y0, y1, d, uv) => qn(SG, F.P(uHi, y0, d), F.P(uLo, y0, d), F.P(uLo, y1, d), F.P(uHi, y1, d), F.N, null, uv);
  const solids = [];

  /** sliding hangar door in face F: leaves alternate depth, seams, header band, jambs, bottom track */
  const hangarDoor = (F, b0, d) => {
    const top = b0 + d.h, n = d.n || Math.max(2, Math.round((d.u1 - d.u0) / 5.5)), w = (d.u1 - d.u0) / n, c = d.c || DOOR;
    const RL = rng(Math.round(d.u0 * 13 + d.h * 7));
    for (let k = 0; k < n; k++) {
      const a = d.u0 + k * w, b = a + w, dd = k % 2 ? -0.32 : -0.18, lt = 1 + (RL() - 0.5) * 0.08, sub = d.sub || 1;
      wallG(RB, F, a, b, b0 - 0.05, top, [], { color: c.map((v) => v * lt), d: dd, g0: b0, pw: w / sub, jit: 0.035, seed: k + 17 });
      // context: `ns` (doors of a shed with a lit interior): no seam side faces, which the interior's point lights lit white at night
      wbox(V, F, a, a + (d.sw || 0.06), b0 - 0.05, top, dd - 0.02, dd + 0.03, d.sc || SEAM, { top: false, sides: !d.ns });
      for (let s = 1; s < sub; s++) { const us = a + (w * s) / sub; wbox(V, F, us - 0.025, us + 0.025, b0 - 0.05, top, dd - 0.01, dd + 0.015, d.sc || SEAM, { top: false }); }
      if (d.mid && sub < 2) wbox(V, F, (a + b) / 2 - 0.03, (a + b) / 2 + 0.03, b0 - 0.05, top, dd - 0.01, dd + 0.02, d.sc || SEAM, { top: false });
      if (d.band) wbox(V, F, a + 0.05, b - 0.05, b0 + d.h * d.band[0], b0 + d.h * d.band[1], dd, dd + 0.025, d.bc || col(0x9ea3a6), { sides: false, top: false });
      if (d.win) wbox(MT, F, a + 0.4, b - 0.4, b0 + d.h * 0.62, b0 + d.h * 0.62 + 0.5, dd, dd + 0.02, col(0x3a4248), { sides: false, top: false });
    }
    wbox(MT, F, d.u0 - 0.35, d.u1 + 0.35, top, top + (d.hb ?? 0.7), -0.05, 0.28, d.hc || TRIM, { bottom: true });
    for (const u of [d.u0, d.u1]) wbox(MT, F, u - 0.18, u + 0.18, b0 - 0.05, top, -0.36, 0.06, TRIM, { top: false });
    wbox(V, F, d.u0, d.u1, b0 - 0.02, b0 + 0.04, -0.3, 0.25, col(0x55575a), { sides: false });
  };
  const pdoor = (F, u, b0, c = DOOR) => {
    wbox(V, F, u, u + 0.95, b0, b0 + 2.15, 0, 0.05, c, {});
    wbox(MT, F, u - 0.07, u + 1.02, b0 + 2.15, b0 + 2.25, 0, 0.07, TRIM, {});
    wbox(LT, F, u + 0.35, u + 0.6, b0 + 2.45, b0 + 2.6, 0, 0.12, col(0xfff1d0), {});
  };
  const wins = (F, b0, list) => {
    for (const w of list) {
      wbox(MT, F, w.u0 - 0.06, w.u1 + 0.06, b0 + w.v0 - 0.06, b0 + w.v1 + 0.06, 0, 0.04, FRAMEC, {});
      qn(GL, F.P(w.u0, b0 + w.v0, 0.045), F.P(w.u1, b0 + w.v0, 0.045), F.P(w.u1, b0 + w.v1, 0.045), F.P(w.u0, b0 + w.v1, 0.045), F.N, null);
    }
  };

  /**
   * Gabled metal building on quad q (edge 0 and 2 are the eave sides, ridge parallel to them). o: eave, rise, wall, roof,
   * doors {edge: [{u0,u1,h,n}]}, pd {edge: [u]}, win {edge: [{u0,u1,v0,v1}]}, ov (eave overhang), gov (gable overhang)
   */
  const shed = (q, o) => {
    const [p0, p1, p2, p3] = q, c = centroid(q);
    const b0 = footing(T, h, q).base + 0.05, yb = b0 - 0.9, eave = b0 + o.eave, rise = o.rise ?? 1.2;
    const m0 = mid(p0, p3), m1 = mid(p1, p2), rl = len(sub(m1, m0)), rd = [(m1[0] - m0[0]) / rl, (m1[1] - m0[1]) / rl];
    const half = len(sub(p3, p0)) / 2;
    const dist = (x, z) => Math.abs((x - m0[0]) * rd[1] - (z - m0[1]) * rd[0]);
    const roofY = (x, z) => eave + rise * Math.max(0, 1 - dist(x, z) / half);
    const Fs = q.map((a, i) => outward(a, q[(i + 1) % 4], c));
    const wall = o.wall || GREY, roof = o.roof || GREY2;
    for (let i = 0; i < 4; i++) {
      const F = Fs[i], ds = (o.doors && o.doors[i]) || [];
      const holes = [...ds.map((d) => ({ u0: d.u0, u1: d.u1, v0: b0 - 1, v1: b0 + d.h })), ...((o.holes && o.holes[i]) || [])]; // context: o.holes {edge: [{u0,u1,v0,v1}]}, plain openings
      wallG(RB, F, 0, F.L, yb, eave, holes, { color: wall, g0: b0, pw: o.pw ?? 2.4, jit: o.jit ?? 0.05, streak: o.streak, seed: i * 7 + Math.round(F.L) });
      for (const d of ds) hangarDoor(F, b0, d);
      for (const [a, b] of gaps(F.L, holes)) wbox(V, F, a, b, yb, b0 + 0.22, 0, 0.04, CONC, {});
      for (const u of (o.pd && o.pd[i]) || []) pdoor(F, u, b0, o.pdc);
      if (o.win && o.win[i]) wins(F, b0, o.win[i]);
      if (i % 2) {
        const mm = i === 1 ? m1 : m0, ur = (mm[0] - F.A[0]) * F.t[0] + (mm[1] - F.A[1]) * F.t[1];
        for (const [ua, ub] of [[0, ur], [ur, F.L]]) {
          const pa = F.P(ua, 0), pb = F.P(ub, 0), ya = roofY(pa[0], pa[2]), yb2 = roofY(pb[0], pb[2]);
          qn(RB, F.P(ua, eave), F.P(ub, eave), F.P(ub, yb2), F.P(ua, ya), F.N, wall, [[ua / 1.2, eave / 1.2], [ub / 1.2, eave / 1.2], [ub / 1.2, yb2 / 1.2], [ua / 1.2, ya / 1.2]]);
        }
      }
      // corner trim
      MT.tube(F.P(0, yb + 0.9, 0.03), F.P(0, i % 2 ? eave : eave, 0.03), 0.07, 4, TRIM);
    }
    // roof planes with eave and gable overhangs, undersides, gutters and rake trim
    const ov = o.ov ?? 0.4, gov = o.gov ?? 0.3, sl = rise / half, ext = (p, d) => [p[0] + rd[0] * d, p[1] + rd[1] * d];
    const r0 = ext(m0, -gov), r1 = ext(m1, gov), yr = eave + rise + 0.07, Lr = rl + 2 * gov, mm = mid(m0, m1);
    for (const [a, b] of [[p0, p1], [p3, p2]]) {
      const pm = mid(a, b); let nx = pm[0] - mm[0], nz = pm[1] - mm[1]; const nl = Math.hypot(nx, nz); nx /= nl; nz /= nl;
      const a2 = ext([a[0] + nx * ov, a[1] + nz * ov], -gov), b2 = ext([b[0] + nx * ov, b[1] + nz * ov], gov), ye = eave - ov * sl + 0.07, sw = half + ov;
      const A3 = [a2[0], ye, a2[1]], B3 = [b2[0], ye, b2[1]], R1 = [r1[0], yr, r1[1]], R0 = [r0[0], yr, r0[1]];
      qn(RB, A3, B3, R1, R0, [0, 1, 0], roof, [[0, 0], [Lr / 1.2, 0], [Lr / 1.2, sw / 1.2], [0, sw / 1.2]]);
      const dn = (p) => [p[0], p[1] - 0.12, p[2]];
      qn(V, dn(A3), dn(B3), dn(R1), dn(R0), [0, -1, 0], col(0x8f9395));
      MT.tube([a2[0], ye - 0.08, a2[1]], [b2[0], ye - 0.08, b2[1]], 0.09, 5, o.trim || TRIM);
      MT.tube([a2[0], ye, a2[1]], R0, 0.07, 4, o.trim || TRIM); MT.tube([b2[0], ye, b2[1]], R1, 0.07, 4, o.trim || TRIM);
      // far LOD
      FAR.quad([a[0], yb, a[1]], [b[0], yb, b[1]], [b[0], eave, b[1]], [a[0], eave, a[1]], wall);
      FAR.quad([a[0], yb, a[1]], [a[0], eave, a[1]], [b[0], eave, b[1]], [b[0], yb, b[1]], wall);
      qn(FAR, [a[0], eave, a[1]], [b[0], eave, b[1]], [m1[0], eave + rise, m1[1]], [m0[0], eave + rise, m0[1]], [0, 1, 0], roof);
    }
    MT.tube(R0of(r0, yr), R0of(r1, yr), 0.1, 5, o.trim || TRIM);
    for (const [a, b, m] of [[p1, p2, m1], [p3, p0, m0]]) {
      FAR.quad([a[0], yb, a[1]], [b[0], yb, b[1]], [b[0], eave, b[1]], [a[0], eave, a[1]], wall); FAR.quad([a[0], yb, a[1]], [a[0], eave, a[1]], [b[0], eave, b[1]], [b[0], yb, b[1]], wall);
      FAR.tri([a[0], eave, a[1]], [b[0], eave, b[1]], [m[0], eave + rise, m[1]], wall); FAR.tri([a[0], eave, a[1]], [m[0], eave + rise, m[1]], [b[0], eave, b[1]], wall);
    }
    solids.push(q);
    return { b0, eave, rise, Fs, roofY, m0, m1, rd, half, q };
  };
  function R0of(p, yy) { return [p[0], yy + 0.02, p[1]]; }

  /** flat-roofed block on polygon poly (any simple polygon), parapet coping, triangulated roof */
  const flat = (poly, H, o = {}) => {
    const c = centroid(poly), b0 = o.b0 ?? footing(T, h, poly).base + 0.05, yb = b0 - 0.9, top = b0 + H, wall = o.wall || GREY;
    poly.forEach((a, i) => {
      const F = outward(a, poly[(i + 1) % poly.length], c);
      const hl = (o.holes && o.holes[i]) || [], rv = o.reveal ?? 0;
      if (o.brick) wallHoles(BK, F, 0, F.L, yb, top, hl, { color: wall, su: BRICK_U, sv: BRICK_V, reveal: rv });
      else wallHoles(o.gb || RB, F, 0, F.L, yb, top, hl, { color: wall, su: 1 / 1.2, sv: 1 / 1.2, reveal: rv });
      if (!(o.noCop && o.noCop.includes(i))) wbox(MT, F, -0.08, F.L + 0.08, top, top + 0.35, -0.3, o.copD ?? 0.06, o.trim || TRIM, {}); // context: o.noCop [edge]
      if (o.base !== false) wbox(V, F, 0, F.L, yb, b0 + 0.2, 0, 0.03, CONC, { top: true });
      const b = poly[(i + 1) % poly.length];
      FAR.quad([a[0], yb, a[1]], [b[0], yb, b[1]], [b[0], top, b[1]], [a[0], top, a[1]], wall); FAR.quad([a[0], yb, a[1]], [a[0], top, a[1]], [b[0], top, b[1]], [b[0], yb, b[1]], wall);
    });
    const tri = ShapeUtils.triangulateShape(poly.map(([x, z]) => new Vector2(x, z)), []);
    for (const [a, b, d] of tri) {
      const P = (k) => [poly[k][0], top + 0.04, poly[k][1]]; const p = P(a), qq = P(b), r = P(d);
      const ny = (qq[2] - p[2]) * (r[0] - p[0]) - (qq[0] - p[0]) * (r[2] - p[2]);
      for (const gb of [V, FAR]) { if (ny >= 0) gb.tri(p, qq, r, o.roof || DGREY); else gb.tri(p, r, qq, o.roof || DGREY); }
    }
    solids.push(poly);
    return { b0, top };
  };

  // ================= Hangar 4: the P hangar =================
  {
    const S = shed(H4, {
      eave: 10.2, rise: 2.4, wall: col(0xcfcbc1), roof: col(0xa9aeb2), ov: 0.5, jit: 0.08, streak: 0.1,
      doors: { 2: [{ u0: 22.5, u1: 81.2, h: 8.6, n: 8, sub: 3, hb: 1.1, c: col(0xc9c5bb), sw: 0.16, sc: col(0x5e5c57), band: [0.74, 0.8], bc: col(0xb0ada5) }] },
      pd: { 0: [12, 40, 70], 2: [17.5], 1: [8], 3: [30] },
      win: { 0: [{ u0: 4, u1: 9, v0: 2.6, v1: 3.6 }, { u0: 52, u1: 57, v0: 2.6, v1: 3.6 }] },
    });
    const F = S.Fs[2], b0 = S.b0;
    // wide Motion P (photo: glyph ~3.8 m tall x ~8.8 m wide, upper middle of the solid bay at the NE end of the door wall)
    // and the dark/light plate under its right half
    signQ(F, 6.4, 17.3, b0 + 4.7, b0 + 9.1, 0.05, atlasUV(0, 0, 320, 130));
    signQ(F, 9.4, 13.4, b0 + 2.9, b0 + 4.0, 0.05, atlasUV(330, 0, 160, 90));
    // exposed zig-zag roof trusses on the NW half: raking struts, posts, top chord, W diagonals, NE end leg
    const [p0, p1, p2, p3] = H4, pt = (a, s) => lerp2(lerp2(p0, p1, a), lerp2(p3, p2, a), s);
    const ridgeY = S.eave + S.rise, topY = ridgeY + 4.0, L = len(sub(p1, p0));
    const st = []; for (let u = 4; u <= L - 3; u += 6.5) st.push(u / L);
    let prev = null;
    for (const a of st) {
      const b = pt(a, 0.08), f = pt(a, 0.4), B3 = [b[0], S.roofY(b[0], b[1]) + 0.1, b[1]], T3 = [f[0], topY, f[1]], F3 = [f[0], S.roofY(f[0], f[1]) + 0.1, f[1]];
      MT.tube(B3, T3, 0.2, 6, STEEL); MT.tube(T3, F3, 0.16, 6, STEEL);
      if (prev) { MT.tube(prev.T3, T3, 0.2, 6, STEEL); MT.tube(prev.T3, F3, 0.13, 5, STEEL); MT.tube(prev.B3, B3, 0.12, 5, STEEL); }
      prev = { B3, T3, F3 };
    }
    // IGIO ortho: SE of the raised trusses the roof carries a low white tube lattice (about four cells across, one cell per
    // truss station along, alternating diagonals) out to a smooth white roof band over the door header (last ~28 % of the width)
    {
      const WHT = col(0xeef0ee), s0 = 0.4, s1 = 0.72, nS = 4, lift = 0.55, R3 = (q, dy = lift) => [q[0], S.roofY(q[0], q[1]) + dy, q[1]];
      const ss = Array.from({ length: nS + 1 }, (_, k) => s0 + (s1 - s0) * k / nS), as = [2 / L, ...st, (L - 1.5) / L];
      for (const s of ss) for (let k = 0; k + 1 < as.length; k++) MT.tube(R3(pt(as[k], s)), R3(pt(as[k + 1], s)), 0.09, 5, WHT);
      for (const a of as) for (let j = 0; j < nS; j++) MT.tube(R3(pt(a, ss[j])), R3(pt(a, ss[j + 1])), 0.09, 5, WHT);
      for (let k = 0; k + 1 < as.length; k++) for (let j = 0; j < nS; j++) {
        const fl = (k + j) % 2 === 0;
        MT.tube(R3(pt(as[k], ss[fl ? j : j + 1])), R3(pt(as[k + 1], ss[fl ? j + 1 : j])), 0.07, 5, WHT);
      }
      // stub posts down to the roof at every node of the first and last rows
      for (const a of as) for (const s of [ss[0], ss[nS]]) MT.tube(R3(pt(a, s), 0.08), R3(pt(a, s)), 0.07, 5, WHT);
      // white membrane band on the door-header side of the roof, following the roof slope
      const NB = 8;
      for (let k = 0; k < NB; k++) {
        const a0 = k / NB, a1 = (k + 1) / NB, sb = 0.72, se = 1.0;
        const q = [pt(a0, sb), pt(a1, sb), pt(a1, se), pt(a0, se)].map((v) => R3(v, 0.12));
        qn(V, q[0], q[3], q[2], q[1], [0, 1, 0], col(0xe9ebe8));
      }
    }
    { const e = pt(1, 0.4); MT.tube(prev.T3, [e[0], S.eave + S.rise * 0.8, e[1]], 0.14, 6, STEEL); const e2 = pt(1, 0.08); MT.tube(prev.B3, [e2[0], S.roofY(e2[0], e2[1]) + 0.05, e2[1]], 0.1, 5, STEEL); }
    // NE annex: white flat-roofed block
    const X = flat(H4X, 6.2, { wall: WHITE, roof: col(0x9a9d9f) });
    { const Fx = outward(H4X[2], H4X[3], centroid(H4X)); pdoor(Fx, 2.5, X.b0); }
    // apron floodlights on the door header
    for (const u of [30, 45, 60, 75]) wbox(LT, F, u - 0.4, u + 0.4, b0 + 10.0, b0 + 10.15, 0.3, 0.7, col(0xfdf6e3), {});
  }
  await y();

  // ================= Hangars 5, 6, 6W and the low block behind 6 =================
  let HI = null; const HD = new GB(); // context: the H6 lab interior, and its personnel door's closed leaf (shown while it is hidden)
  {
    const S5 = shed(H5, { eave: 7.0, rise: 2.0, wall: col(0xd9dcdd), roof: col(0xa9b3ba), doors: { 3: [{ u0: 3.2, u1: 27.6, h: 6.4, n: 6, c: col(0xd0d4d5) }] }, pd: { 0: [4, 20], 2: [10] }, win: { 0: [{ u0: 7, u1: 15, v0: 2.4, v1: 3.6 }] } });
    signQ(S5.Fs[3], 14.5, 16.3, S5.b0 + 7.2, S5.b0 + 9.0, 0.05, atlasUV(90, 330, 80, 80));
    // context: the lab interior first (its floor F sets the door opening); same slab datum as shed()
    HI = h6Interior({ h, q: H6, b0: footing(T, h, H6).base + 0.05, eave: 7.0, tex: HANGAR_TEX }); // perf: SimCenter's textures
    const pd6 = HI.door; // u0..u1 on face 0, PH tall from HI.F (was the dummy pdoor at u 0.8)
    const S6 = shed(H6, { eave: 7.0, rise: 1.5, wall: PALE, roof: col(0xd6d8d6), doors: { 0: [{ u0: 8.92, u1: 15.69, h: 6.2, n: 2, ns: true }, { u0: 17.29, u1: 27.45, h: 6.2, n: 3, ns: true }] }, pd: {}, holes: { 0: [{ u0: pd6.u0, u1: pd6.u1, v0: HI.F - 3, v1: HI.F + pd6.h }] } });
    solids.splice(solids.indexOf(H6), 1); solids.push(...HI.shell, ...HI.solids); // context: shell + lab colliders
    { // context: door trim, head flashing and lamp (always); the closed steel leaf (HD) while the interior is hidden
      const F = S6.Fs[0], fy = HI.F;
      for (const u of [pd6.u0 - 0.07, pd6.u1]) wbox(MT, F, u, u + 0.07, fy, fy + pd6.h + 0.07, -0.02, 0.06, TRIM, {});
      wbox(MT, F, pd6.u0 - 0.07, pd6.u1 + 0.07, fy + pd6.h, fy + pd6.h + 0.1, -0.02, 0.08, TRIM, {});
      wbox(LT, F, (pd6.u0 + pd6.u1) / 2 - 0.13, (pd6.u0 + pd6.u1) / 2 + 0.13, fy + pd6.h + 0.3, fy + pd6.h + 0.45, 0, 0.12, col(0xfff1d0), {});
      if (fy - S6.b0 > 0.04) wbox(V, F, pd6.u0 - 0.3, pd6.u1 + 0.3, S6.b0 - 0.3, fy, 0, 0.9, CONC, {}); // a step up to the lab floor
      wbox(HD, F, pd6.u0, pd6.u1, fy, fy + pd6.h, -0.1, -0.05, DOOR, {});
      wbox(HD, F, pd6.u1 - 0.22, pd6.u1 - 0.08, fy + 0.95, fy + 1.05, -0.05, 0.0, col(0xb8bcbf), {});
    }
    signQ(S6.Fs[0], 15.64, 17.34, S6.b0 + 6.9, S6.b0 + 8.6, 0.05, atlasUV(180, 330, 80, 80)); // over the pier (HGR6 plan doors)
    const SW = shed(H6W, { eave: 8.0, rise: 1.6, wall: GREY, roof: col(0x9ea3a6), doors: { 0: [{ u0: 3.5, u1: 33, h: 6.8, n: 6 }] }, pd: { 3: [6, 22] } });
    signQ(SW.Fs[0], 1.0, 2.8, SW.b0 + 5.6, SW.b0 + 7.4, 0.05, atlasUV(270, 330, 80, 80));
    flat(H6E, 5.4, { wall: GREY2, roof: col(0x7b7f82) });
  }
  await y();

  // ================= SIML (Holleman-Niswonger Simulator Center), north wing, link to 6W =================
  let SI = null, simFoot = []; // context: the interior and the two footprints it replaces in solids
  {
    // split the concave footprint: main body [Pn, P3, P6, P7] and the NW wing [P0, P1, P2, Pn]
    const [P0, P1, P2, P3, , , P6, P7] = SIML;
    const inter = (a, b, c, d) => { const r = sub(b, a), s = sub(d, c), den = r[0] * s[1] - r[1] * s[0], t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den; return [a[0] + r[0] * t, a[1] + r[1] * t]; };
    const Pn = inter(P2, P3, P7, P0);
    // context: both slab datums first; the interior (lib/simcenter-interior.js, local frame origin Pn, +z down the shed's
    // west wall) sets its floor F from them and the terrain. The opening between wing and shed is local z 8.0..10.4 up to
    // F + 2.6: shed face 0 runs P3 -> Pn (u = L - z), wing face 2 runs Pn -> P2 (u = z)
    const sq = longFirst([Pn, P3, P6, P7]), WQ = [P0, P1, P2, Pn], Lw = len(sub(P3, Pn));
    const bw = footing(T, h, WQ).base + 0.05;
    SI = simInterior({ h, Pn, P3, b0: footing(T, h, sq).base + 0.05, bw }); simFoot = [sq, WQ];
    const S = shed(sq, {
      eave: 7.6, rise: 1.4, wall: col(0xcfcabd), roof: col(0xc2c6c8),
      win: {}, doors: {}, pd: {}, holes: { 0: [{ u0: Lw - 10.4, u1: Lw - 8.0, v0: SI.F - 3, v1: SI.F + 2.6 }] },
    });
    solids.splice(solids.indexOf(sq), 1); // context: the shell replaces the footprint prism
    // which frames: find the north gable (smallest mean z) and the west long side (smallest mean x)
    const by = (f) => S.Fs.map((F, i) => ({ F, i, k: f(F.P(F.L / 2, 0, 0)) }));
    const north = by((p) => p[2]).sort((a, b) => a.k - b.k)[0], south = by((p) => -p[2]).sort((a, b) => a.k - b.k)[0], west = by((p) => p[0]).sort((a, b) => a.k - b.k)[0];
    const b0 = S.b0;
    // north entrance: glazed doors under a flat canopy, sign plate above
    { const F = north.F, uc = F.L / 2; wins(F, b0, [{ u0: uc - 2.2, u1: uc + 2.2, v0: 0.02, v1: 2.6 }]); wbox(MT, F, uc - 3.4, uc + 3.4, b0 + 2.9, b0 + 3.2, 0, 2.4, TRIM, { bottom: true });
      for (const u of [uc - 3.2, uc + 3.2]) MT.tube(F.P(u, b0, 2.2), F.P(u, b0 + 2.9, 2.2), 0.07, 6, FRAMEC);
      signQ(F, uc - 4.5, uc + 4.5, b0 + 3.9, b0 + 5.1, 0.06, atlasUV(0, 420, 600, 80)); }
    // west windows (simulator bays are windowless; office strip only)
    // context: only south of the wing (the rest, and the personnel door, sat inside the wing and across the opening)
    { const F = west.F, l = []; for (let u = 3; u < F.L - 4; u += 4.2) if (u < F.L - 17.64) l.push({ u0: u, u1: u + 2.6, v0: 1.0, v1: 2.3 }); wins(F, b0, l); }
    // south apron door
    hangarDoorIn(south.F, b0, { u0: south.F.L / 2 - 6, u1: south.F.L / 2 + 6, h: 5.0, n: 4 }, S);
    // NW wing: brick office block (assumed, no exterior photo found): face brick on a split-face block base, punched windows in
    // 0.2 m reveals, precast sill band, soldier-course heads, brick pilasters between the windows, a precast belt under the
    // parapet, a deep precast coping, bronze downspouts, and a glazed entrance with a flat canopy and pad on the west face.
    // Faces of WQ: 0 west (17.6 m), 1 south, 2 inside the shed, 3 north (6.2 m, continues the shed's north gable line).
    const BRK = col(0xecb39c), SOLD = col(0xc98f78), PC = col(0xd8d2c3), BASEC = col(0x8f8a80), BRZ = col(0x3b3530);
    const H = (v0, v1) => (u0, u1) => ({ u0, u1, v0: bw + v0, v1: bw + v1 });
    const win = H(0.95, 2.75), ent = H(0, 2.75);
    const WH = [
      [win(1.3, 2.6), win(3.4, 4.7), win(5.5, 6.8), ent(7.65, 10.05), win(10.9, 12.2), win(13.0, 14.3), win(15.1, 16.4)],
      [win(1.15, 2.65), win(3.6, 5.1)], [{ u0: 8.0, u1: 10.4, v0: SI.F - 3, v1: SI.F + 2.6 }], [win(1.15, 2.65), win(3.6, 5.1)], // context: face 2 opening
    ];
    // context: no coping on face 2 (it stood 5 cm proud of the bay's liner)
    const Wb = flat(WQ, 5.0, { b0: bw, wall: BRK, brick: true, roof: col(0x6b3a30), holes: WH, reveal: 0.2, trim: PC, copD: 0.2, base: false, noCop: [2] });
    solids.splice(solids.indexOf(WQ), 1); solids.push(...SI.shell, ...SI.solids); // context: shell + interior colliders
    const cW = centroid(WQ);
    /** brick pier proud of F by dp, u0..u1, y0..y1 */
    const pier = (F, u0, u1, y0, y1, dp, c) => {
      wallHoles(BK, F, u0, u1, y0, y1, [], { color: c, su: BRICK_U, sv: BRICK_V, d: dp });
      const UV = (a, y) => [a * BRICK_U, y * BRICK_V], mT = [-F.T[0], 0, -F.T[2]];
      qn(BK, F.P(u0, y0, 0), F.P(u0, y0, dp), F.P(u0, y1, dp), F.P(u0, y1, 0), mT, c, [UV(0, y0), UV(dp, y0), UV(dp, y1), UV(0, y1)]);
      qn(BK, F.P(u1, y0, dp), F.P(u1, y0, 0), F.P(u1, y1, 0), F.P(u1, y1, dp), F.T, c, [UV(0, y0), UV(dp, y0), UV(dp, y1), UV(0, y1)]);
    };
    for (const i of [0, 1, 3]) {
      const a = WQ[i], b = WQ[(i + 1) % 4], F = outward(a, b, cW), hl = WH[i], L = F.L, top = Wb.top;
      const doors = hl.filter((x) => x.v0 < bw + 0.5), gaps = (u0, u1) => { const r = []; let u = u0; for (const d of doors.sort((p, q) => p.u0 - q.u0)) { if (d.u0 > u) r.push([u, d.u0]); u = Math.max(u, d.u1); } if (u < u1) r.push([u, u1]); return r; };
      // split-face block base and the precast sill band (both broken at the entrance)
      for (const [g0, g1] of gaps(-0.03, L + 0.03)) {
        wbox(V, F, g0, g1, bw - 0.9, bw + 0.6, 0, 0.035, BASEC, { top: true });
        wbox(MT, F, g0, g1, bw + 0.84, bw + 0.95, -0.02, 0.12, PC, { top: true, bottom: true });
      }
      // soldier course across the window heads (taller "bricks": v scale halved), precast belt under the parapet
      wallHoles(BK, F, 0, L, bw + 2.75, bw + 3.0, [], { color: SOLD, su: BRICK_U * 2.2, sv: BRICK_V * 0.45, d: 0.012 });
      wbox(MT, F, -0.14, L + 0.14, bw + 4.3, bw + 4.5, -0.02, 0.14, PC, { top: true, bottom: true });
      // pilasters: at both corners and in every wall gap between openings that is at least 0.6 m wide
      const S = [...hl].sort((p, q) => p.u0 - q.u0), piers = [[0, 0.55], [L - 0.55, L]];
      for (let k = 0; k + 1 < S.length; k++) { const g0 = S[k].u1, g1 = S[k + 1].u0; if (g1 - g0 >= 0.6) { const m = (g0 + g1) / 2, w = Math.min(0.5, g1 - g0 - 0.2); piers.push([m - w / 2, m + w / 2]); } }
      for (const [u0, u1] of piers) pier(F, u0, u1, bw + 0.95, bw + 4.3, 0.1, BRK);
      // windows: bronze frames deep in the reveal, one transom
      for (const w of hl) if (w.v0 > bw + 0.5) sash(MT, WG, F, w, { dep: 0.16, bar: 0.05, fc: BRZ, cols: 1, tr: [w.v0 + 1.25] }); // context: WG
      // downspouts at the ends of the long face
      if (i === 0) for (const u of [0.85, L - 0.85]) { MT.tube(F.P(u, top - 0.05, 0.16), F.P(u, bw + 0.25, 0.16), 0.055, 6, BRZ); MT.tube(F.P(u, bw + 0.25, 0.16), F.P(u, bw + 0.05, 0.45), 0.055, 6, BRZ); }
    }
    // entrance on the west face: storefront doors + sidelights + transom, flat canopy on two posts, pad, wall lights
    {
      const F = outward(P0, P1, cW), e = WH[0][3], uc = (e.u0 + e.u1) / 2;
      // context: the 4-bay storefront is split so the doors can open: the sidelights and the transom light over the doors in
      // WG, the door glass below the transom in GD, the meeting stiles, bottom rail and pulls in DL (same bars from outside)
      const so = { dep: 0.16, bar: 0.06, fc: BRZ, tr: [bw + 2.25] }, d0 = e.u0 + 0.6, d1 = e.u1 - 0.6;
      sash(MT, WG, F, { ...e, u1: d0 }, { ...so, cols: 1 }); sash(MT, WG, F, { ...e, u0: d1 }, { ...so, cols: 1 });
      sash(MT, WG, F, { ...e, u0: d0, u1: d1, v0: bw + 2.25 }, { ...so, cols: 2, tr: [] });
      qn(GD, F.P(d0, bw, -0.16), F.P(d1, bw, -0.16), F.P(d1, bw + 2.25, -0.16), F.P(d0, bw + 2.25, -0.16), F.N, null);
      wbox(DL, F, uc - 0.03, uc + 0.03, bw, bw + 2.25, -0.17, -0.11, BRZ, {}); wbox(DL, F, d0, d1, bw, bw + 0.2, -0.17, -0.11, BRZ, {});
      for (const u of [uc - 0.06, uc + 0.06]) wbox(DL, F, u - 0.015, u + 0.015, bw + 0.95, bw + 1.05, -0.12, -0.04, col(0xb8bcbf), {});
      wbox(MT, F, e.u0 - 0.9, e.u1 + 0.9, bw + 3.05, bw + 3.3, 0, 2.2, BRZ, { bottom: true });
      wbox(V, F, e.u0 - 0.85, e.u1 + 0.85, bw + 3.04, bw + 3.06, 0.05, 2.15, col(0xcfccc4), { top: false, bottom: true });
      for (const u of [e.u0 - 0.6, e.u1 + 0.6]) MT.tube(F.P(u, bw, 2.0), F.P(u, bw + 3.05, 2.0), 0.06, 8, BRZ);
      for (const u of [e.u0 + 0.5, e.u1 - 0.5]) wbox(LT, F, u - 0.12, u + 0.12, bw + 3.0, bw + 3.04, 1.2, 1.44, col(0xfff1d0), {});
      wbox(V, F, e.u0 - 1.4, e.u1 + 1.4, bw - 0.4, bw + 0.02, 0, 3.2, CONC, { top: true });
      for (const u of [e.u0 - 0.85, e.u1 + 0.85]) MT.tube(F.P(u, bw, 3.6), F.P(u, bw + 1.0, 3.6), 0.11, 8, col(0xd9b23a));
    }
    const Lk = flat(LINK, 6.2, { wall: col(0x575b5f), roof: col(0x3e4144) });
    { const F = outward(LINK[0], LINK[1], centroid(LINK)); pdoor(F, 8, Lk.b0); }
  }
  function hangarDoorIn(F, b0, d) {
    // the wall was already built without a hole: cover the area with the door panel set proud of the wall
    const top = b0 + d.h, n = d.n, w = (d.u1 - d.u0) / n;
    for (let k = 0; k < n; k++) { const a = d.u0 + k * w; wallHoles(RB, F, a, a + w, b0 - 0.05, top, [], { color: DOOR, su: 1 / 1.2, sv: 1 / 1.2, d: k % 2 ? 0.12 : 0.06 }); wbox(V, F, a, a + 0.06, b0, top, 0.04, 0.16, SEAM, { top: false }); }
    wbox(MT, F, d.u0 - 0.35, d.u1 + 0.35, top, top + 0.6, 0, 0.35, TRIM, { bottom: true });
  }
  await y();

  // ================= T-hangar and box-hangar rows =================
  for (const r of ROWS) {
    const q = longFirst(r.q), Lq = len(sub(q[1], q[0])), t = r.kind === 't';
    const unit = t ? 12.6 : 14.4, n = Math.floor((Lq - 1.2) / unit), off = (Lq - n * unit) / 2, dw = unit - 1.4;
    const ds = []; for (let k = 0; k < n; k++) ds.push({ u0: off + k * unit + 0.7, u1: off + k * unit + 0.7 + dw, h: t ? 3.05 : 4.2, n: t ? 4 : 4, hb: 0.35, c: col(0xc7cacb) });
    const S = shed(q, { eave: t ? 3.7 : 5.0, rise: t ? 1.0 : 1.3, wall: t ? col(0xc9cdcf) : col(0xd5d8d9), roof: r.roof ? col(r.roof) : MAROON, doors: { 0: ds, 2: ds.map((d) => ({ ...d })) }, ov: 0.3, trim: t ? col(0xd9dad8) : TRIM });
    // T label on the east gable (higher mean x), white-door gable ends get a personnel door
    const gi = [1, 3].sort((a, b) => S.Fs[b].P(S.Fs[b].L / 2, 0, 0)[0] - S.Fs[a].P(S.Fs[a].L / 2, 0, 0)[0])[0], F = S.Fs[gi], k = +r.label.slice(1) - 1;
    signQ(F, F.L / 2 - 0.75, F.L / 2 + 0.75, S.eave - 1.3, S.eave - 0.18, 0.05, atlasUV(460 + k * 90, 330, 80, 60));
    for (const i of [1, 3]) pdoor(S.Fs[i], S.Fs[i].L / 2 + 1.6, S.b0);
  }
  await y();

  // ================= loose hangars south of the rows =================
  {
    const S = shed(longFirst(H236), { eave: 5.0, rise: 1.3, wall: GREY, roof: col(0x5d6265) });
    const east = S.Fs.map((F, i) => ({ i, x: F.P(F.L / 2, 0, 0)[0] })).sort((a, b) => b.x - a.x)[0].i;
    hangarDoorIn(S.Fs[east], S.b0, { u0: 4, u1: 18, h: 4.2, n: 4 });
    hangarDoorIn(S.Fs[east], S.b0, { u0: 21, u1: 35, h: 4.2, n: 4 });
    shed(H045, { eave: 7.0, rise: 0.9, wall: PALE, roof: col(0xc9cccc), doors: { 0: [{ u0: 5, u1: 34, h: 6.0, n: 6 }] }, pd: { 1: [10], 3: [20] } });
  }

  // ================= FBO hangar 7 (Purdue Aviation, LLC) =================
  {
    const S = shed(FBO, {
      eave: 8.5, rise: 2.6, wall: BEIGE, roof: col(0xbfbcb1), ov: 0.45,
      doors: { 0: [{ u0: 6, u1: 36, h: 7.2, n: 6, c: col(0xd5d0c2) }, { u0: 39, u1: 69, h: 7.2, n: 6, c: col(0xd5d0c2) }] },
      pd: { 0: [2.5, 71], 3: [12] },
      win: { 2: [] },
    });
    const N = S.Fs[2], b0 = S.b0;
    // lettering + "7" on the lot face above the lean-to; lettering repeated on the apron face
    signQ(N, 14, 58, b0 + 5.9, b0 + 8.1, 0.06, atlasUV(0, 210, 1024, 110));
    signQ(N, 60.5, 62.0, b0 + 7.0, b0 + 8.4, 0.06, atlasUV(0, 330, 80, 80));
    signQ(S.Fs[0], 32.5, 42.5, b0 + 7.32, b0 + 8.4, 0.06, atlasUV(0, 210, 1024, 110)); // between door head and eave
    // office lean-to (low mono-pitch shown as a flat block with ribbed fascia), windows and doors toward the lot
    const Lb = flat(FBOL, 4.0, { wall: BEIGE, roof: col(0xc9c4b4) });
    { const F = outward(FBOL[1], FBOL[2], centroid(FBOL)), l = []; for (let u = 3; u < F.L - 3; u += 4.6) l.push({ u0: u, u1: u + 2.4, v0: 0.9, v1: 2.2 }); wins(F, Lb.b0, l); pdoor(F, 10.2, Lb.b0); pdoor(F, 27.5, Lb.b0); }
    // tan annex with the white overhead door (north face) and a little shed-roof canopy
    const Eb = flat(FBOE, 6.0, { wall: TAN, roof: col(0x8c8a84) });
    { const F = outward(FBOE[0], FBOE[1], centroid(FBOE)); wbox(V, F, 2.2, 7.4, Eb.b0, Eb.b0 + 4.2, 0, 0.08, WHITE, {}); for (let k = 1; k < 6; k++) wbox(V, F, 2.2, 7.4, Eb.b0 + k * 0.7 - 0.02, Eb.b0 + k * 0.7 + 0.02, 0.08, 0.1, col(0xc8c8c4), { sides: false, top: false }); wbox(GL, F, 2.6, 7.0, Eb.b0 + 2.9, Eb.b0 + 3.15, 0.1, 0.12, null, { sides: false, top: false }); }
    { const F = outward(FBOE[3], FBOE[0], centroid(FBOE)); pdoor(F, 6, Eb.b0); }
  }
  await y();

  // ================= assemble =================
  const near = new Group(); near.name = ID + '-near';
  const add = (gb, mat, o) => { if (gb.n) { const m = gb.mesh(mat, o); near.add(m); return m; } }; // context: returns the mesh
  add(RB, ribMat); add(BK, M.brick); add(V, M.vc); add(MT, M.met); add(GL, M.glass, { cast: false }); add(SG, signMat, { cast: false }); add(LT, litMat, { cast: false });
  // context: SimCenter wing glazing: this glass while the interior is hidden, clear while it shows; door glass and leaves go
  const wgHid = add(WG, M.glass, { cast: false }), wgShow = new Mesh(wgHid.geometry, SI.glass);
  wgShow.name = ID + '-simcenter-clear-glass'; wgShow.visible = false; near.add(wgShow);
  const doorGlass = add(GD, M.glass, { cast: false }), doorLeaves = add(DL, M.met);
  const h6Leaf = add(HD, M.met); // context: the lab's closed personnel door leaf
  const far = FAR.mesh(M.vc, { cast: false }); far.visible = false;
  group.add(near, far);
  const C = lod.centre;
  group.add(pump((cam) => { const d = Math.hypot(cam.position.x - C[0], cam.position.z - C[1]); const nv = d < 420; if (near.visible !== nv) { near.visible = nv; far.visible = !nv; } }));

  const sum = (o) => { let t = 0; o.traverse((m) => { if (m.isMesh && m.geometry.attributes.position) t += ((m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3) * (m.isInstancedMesh ? m.count : 1); }); return Math.round(t); };
  const stats = { tris: sum(near), trisFar: sum(far), draws: near.children.length };
  void BLKC; void RED;
  const update = () => {
    SI.update(); const s = SI.isShown(); // context: glazing swap while the SimCenter interior shows
    if (wgShow.visible !== s) { wgShow.visible = s; wgHid.visible = doorGlass.visible = doorLeaves.visible = !s; }
    const s6 = HI.isShown(); if (h6Leaf.visible === s6) h6Leaf.visible = !s6; // context: the lab draws its leaf swung in
  };
  return {
    id: ID, group, solids, replaces: lod.replaces, stats, terrainAware: true, clear: CLEAR, update, view: { x: -1540, z: 1400, yaw: 0.85 },
    // context: SimCenter interior. `covers` keeps every footprint (the SIML shed and wing ones are no longer in solids)
    // context: + the H6 lab (its footprint too); the two interiors' fields concatenated, one merged lazy interior
    covers: [...solids.filter((s) => Array.isArray(s)), ...simFoot, H6],
    boxes: [...SI.boxes, ...HI.boxes], interiorBoxes: [...SI.interiorBoxes, ...HI.interiorBoxes], hazeBoxes: [...SI.hazeBoxes, ...HI.hazeBoxes],
    lights: [...SI.lights, ...HI.lights], navOpen: [...SI.navOpen, ...HI.navOpen], interior: mergeInteriors([SI, HI]), noGrass: [...SI.noGrass, ...HI.noGrass],
  };
}
