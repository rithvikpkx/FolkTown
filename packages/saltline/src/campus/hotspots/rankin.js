// Rankin Track and Field (Purdue outdoor track, north of the CoRec): 9-lane 400 m oval, field events, stands, press box.
// Layout from OSM (fence ring way/1010001521, inner fences 1095755963..976 / 1095763254, shot sectors, long jump, hammer pad,
// steeplechase water pit + connectors, buildings 1034030154 / 1095755980) + ESRI ortho (track axis, curve centres, lane count,
// bleachers, press box); finishes from venue photos (Purdue Athletics on Flickr, reference/alt/rankin/):
//   * brick-red tartan, white lane lines, raised aluminium kerb with a drain grate, tartan D's inside both curves (fl-001),
//     blue relay marks (fl-003), white lane numbers past the finish (readable from the west stands);
//   * press box on the west side: white box on posts over a black-walled spectator deck with white rails, black diagonal
//     fascia "BOILERMAKER TRACK AND FIELD", dark window band, roof-deck railing, timber stair (fl-001);
//   * aluminium bleachers along the west straight, small bleachers on the east side and the NE corner;
//   * black chain-link + windscreen perimeter, low black chain-link inner fences, grey service building with a dark canopy,
//     grey storage shed with X-braced doors, big dark scoreboard on posts in the SE corner (fl-001), a light pole SW.
// m: measured (OSM, ortho), g: guessed (press-box height, scoreboard face, bleacher rows where the ortho is unclear).
import { kit, cv } from './lib/g5-farwest-kit.js';
import { std, tex } from './lib/common.js';
import * as SP from './lib/alt-fields-corec-sports.js';
import { leafMat } from './lib/alt-academic-core-brown-plants.js';
import { CanvasTexture, SRGBColorSpace, DoubleSide } from 'three';

const PO = (n) => ({ polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -n });
const ST = 'hifi/alt-fields-corec-sports/';
// track frame (m: ortho): centre of the oval, U = north along the straights, V = east
const C = [-729.95, -346.31], U = [0.0479, -0.9989], V = [0.9989, 0.0479];
const R0 = 31.55, LW = 1.22, NL = 9, R1 = R0 + NL * LW, H = 50; // inner kerb radius, lane width, lanes, outer edge, half straight
const LL = (s, t) => [C[0] + U[0] * s + V[0] * t, C[1] + U[1] * s + V[1] * t];
const SoT = (p) => { const d = [p[0] - C[0], p[1] - C[1]]; return [d[0] * U[0] + d[1] * U[1], d[0] * V[0] + d[1] * V[1]]; };
// closed oval at radius r, running direction (CCW on the map): east straight north, north curve, west straight south, south curve
function oval(r, n = 32) {
  const p = [LL(-H, r)];
  for (let i = 0; i <= n; i++) { const th = (Math.PI * i) / n; p.push(LL(H + r * Math.sin(th), r * Math.cos(th))); }
  for (let i = 0; i <= n; i++) { const th = (Math.PI * i) / n; p.push(LL(-H - r * Math.sin(th), -r * Math.cos(th))); }
  return p; // last point == first
}
const SITE = [[-789.7, -452.6], [-672.8, -449.0], [-674.0, -404.9], [-678.4, -242.2], [-702.5, -243.1], [-702.7, -234.2], [-708.4, -234.4], [-708.4, -235.2], [-722.3, -235.6], [-722.3, -236.4], [-733.3, -236.7], [-734.9, -236.8], [-734.9, -244.5], [-795.0, -245.9], [-792.5, -340.4]];
const INNER = [
  [[-713.1, -256.0], [-701.5, -261.8], [-689.2, -262.0], [-688.0, -297.9]],
  [[-687.9, -299.3], [-684.1, -299.1], [-683.2, -320.5], [-679.6, -320.3], [-678.8, -363.3], [-681.9, -363.6], [-681.5, -383.9], [-685.7, -384.0], [-685.7, -402.4]],
  [[-685.7, -406.7], [-686.5, -409.9], [-687.4, -412.5], [-688.6, -415.8], [-689.9, -418.3], [-691.6, -421.2], [-693.2, -423.9], [-691.0, -425.7], [-687.9, -428.0], [-685.4, -429.4], [-683.1, -432.0], [-685.7, -434.5], [-687.8, -436.6], [-690.2, -438.6], [-692.3, -440.5], [-694.9, -442.7], [-697.3, -444.5], [-700.3, -445.5], [-704.1, -434.7], [-709.7, -438.0], [-713.7, -439.5], [-716.5, -440.6], [-720.2, -441.4], [-724.9, -441.9], [-728.2, -442.1], [-731.8, -442.2], [-735.3, -441.8], [-738.9, -441.3], [-742.4, -440.1], [-746.9, -438.5], [-750.5, -436.6], [-754.4, -434.1], [-755.8, -433.1], [-758.5, -430.5], [-771.3, -430.6], [-771.5, -416.2]],
  [[-771.7, -412.5], [-772.6, -381.4]],
  [[-773.9, -348.8], [-773.0, -378.6]],
  [[-773.7, -348.6], [-773.8, -342.1]],
  [[-773.8, -340.8], [-774.0, -335.7]],
];
const SHOT = [
  { ring: [[-737.1, -310.2], [-731.6, -324.7], [-736.1, -326.2], [-740.7, -326.8], [-745.4, -326.5], [-748.8, -325.3], [-750.2, -324.8], [-745.6, -310.3]], c: [-741.7, -298.0] },
  { ring: [[-729.9, -324.5], [-728.1, -325.0], [-723.9, -326.2], [-720.2, -326.2], [-717.4, -326.0], [-711.4, -324.0], [-716.9, -309.5], [-725.2, -309.6]], c: [-721.4, -297.5] },
];
const HAMMER = [[-722.1, -421.5], [-718.3, -419.2], [-717.8, -409.4], [-716.9, -408.2], [-718.8, -406.7], [-719.4, -408.0], [-730.1, -410.4], [-731.2, -409.6], [-732.2, -411.3], [-730.8, -412.5], [-726.5, -420.6]], HC = [-724.2, -418.6];
const WATER = [[-725.9, -427.6], [-726.0, -423.9], [-729.6, -424.0], [-729.5, -427.6]];
const STEEPLE = [
  [[-726.0, -423.9], [-719.8, -423.7], [-715.2, -422.7], [-710.3, -420.9], [-709.2, -420.2], [-705.8, -418.2], [-709.2, -421.6], [-714.5, -425.2], [-719.3, -427.0], [-725.9, -427.6]],
  [[-729.5, -427.6], [-735.0, -427.5], [-738.5, -426.9], [-744.7, -423.5], [-749.1, -420.2], [-744.9, -421.8], [-739.1, -423.4], [-733.9, -424.0], [-729.6, -424.0]],
];
const BLDG = [[-722.3, -235.6], [-722.3, -236.4], [-722.2, -241.6], [-706.0, -241.1], [-706.1, -235.1], [-708.4, -235.2]];
const SHED2 = [[-789.9, -414.9], [-785.9, -414.8], [-786.0, -412.0], [-790.0, -412.1]];

const canvasTex = (w, h, draw) => { const c = cv(w, h), g = c.getContext('2d'); draw(g, w, h); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t; };
// lane numbers 1..9 (cells 256 x 256)
const laneTex = () => canvasTex(2304, 256, (g) => {
  g.fillStyle = '#ffffff'; g.font = '700 230px "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i < 9; i++) g.fillText(String(i + 1), i * 256 + 128, 140);
});
// lane lines as a texture across the lane band (u 0 = kerb, 1 = outside of lane 9), 5 cm lines: round 2's 5 cm ribbons aliased into
// white speckles beyond ~30 m; a mipmapped texture fades to a faint pink tint at distance instead
const laneLineTex = () => canvasTex(2048, 4, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#f4f4f0'; for (let k = 1; k <= NL; k++) { const u = (k / NL) * w, lw = (0.05 / (NL * LW)) * w; g.fillRect(Math.min(w - lw, u - lw / 2), 0, lw, h); } });
// press-box fascia: black band, diagonal lead-in, white caps (fl-001)
const fasciaTex = () => canvasTex(2048, 128, (g, w, h) => {
  g.clearRect(0, 0, w, h); g.fillStyle = '#151515'; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, h); g.lineTo(150, h); g.closePath(); g.fill();
  g.fillStyle = '#f2f2ee'; g.font = '700 74px "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('BOILERMAKER  TRACK  AND  FIELD', w * 0.56, h * 0.54, w * 0.8);
});
// scoreboard face (g: mostly dark in fl-001; amber running clock + PURDUE header)
const boardTex = () => canvasTex(1024, 410, (g, w, h) => {
  g.fillStyle = '#0d0e10'; g.fillRect(0, 0, w, h); g.fillStyle = '#c9ab72'; g.fillRect(0, 0, w, 78);
  g.fillStyle = '#111'; g.font = '900 60px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PURDUE  TRACK & FIELD', w / 2, 42);
  g.fillStyle = '#ffb02e'; g.font = '700 150px "Courier New", monospace'; g.fillText('10:52.4', w / 2, 190);
  g.font = '700 52px "Courier New", monospace'; g.fillStyle = '#e8e2d0';
  for (let i = 0; i < 3; i++) g.fillText(`${i + 1}  ${['4', '7', '2'][i]}  ${['10:48.91', '10:49.37', '10:51.02'][i]}`, w / 2, 270 + i * 52);
});

export async function build(G = {}) {
  const { baseY } = SP.site(G, SITE, 8);
  const nmap = (m, s) => { m.normalScale.set(s, -s); return m; };
  const K = kit('rankin', {
    ...SP.sportsMats(),
    rgrass: nmap(std({ map: tex(ST + 'grass-c.jpg'), normalMap: tex(ST + 'grass-n.jpg', { srgb: false }), color: 0xb9cc98, roughness: 0.95, ...PO(1) }), 0.6),
    // round 2: plain brick red with the grain only in the normal map (the tinted gravel map read dark brown with white flecks)
    tartan: nmap(std({ normalMap: tex(ST + 'gravel-n.jpg', { srgb: false }), color: 0xb04c3b, roughness: 0.9, ...PO(3) }), 0.3), // round 3: darker brick red (fl-001 in sun; 0xc85a42 read salmon)
    tartanD: nmap(std({ normalMap: tex(ST + 'gravel-n.jpg', { srgb: false }), color: 0xa84838, roughness: 0.9, ...PO(3) }), 0.3),
    rconc: std({ map: tex('walk/concrete-albedo.jpg'), color: 0xf2f0ea, roughness: 0.95, ...PO(2) }), // light concrete (ortho)
    tline: std({ color: 0xf4f4f0, roughness: 0.75, ...PO(6) }),
    tblue: std({ color: 0x2f5fb5, roughness: 0.8, ...PO(6) }),
    llines: std({ map: laneLineTex(), transparent: true, depthWrite: false, roughness: 0.75, side: DoubleSide, ...PO(6) }),
    lnum: std({ map: laneTex(), transparent: true, alphaTest: 0.4, roughness: 0.8, ...PO(6) }),
    grate: std({ color: 0xa39a8a, roughness: 0.6, metalness: 0.5, ...PO(5) }), // fl-001: dull tan-silver slot grate
    rock: std({ map: tex(ST + 'gravel-c.jpg'), color: 0xe8e2d8, roughness: 1, ...PO(2) }), // pale river-rock strip in front of the deck (fl-003)
    arbor: leafMat(0x9cb07e, { seed: 41 }), // columnar arborvitae foliage
    kerb: std({ color: 0xe2e3e0, roughness: 0.35, metalness: 0.45 }), // fl-001: bright aluminium kerb
    sand: std({ color: 0xd8c49a, roughness: 1, ...PO(5) }),
    water: std({ color: 0x3d6f8f, roughness: 0.15, metalness: 0.2, ...PO(5) }),
    ring: std({ map: tex('walk/concrete-albedo.jpg'), color: 0xeeece6, roughness: 0.9, ...PO(5) }), // pale sectors (ortho)
    pwhite: std({ color: 0xeeeeea, roughness: 0.6 }),
    pglass: std({ color: 0x1e2429, roughness: 0.15, metalness: 0.6 }),
    fascia: std({ map: fasciaTex(), transparent: true, alphaTest: 0.3, roughness: 0.6 }),
    board: ((t) => std({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.5 }))(boardTex()), // world: one canvas for map + emissive
    gpanel: SP.corrMat(0x8c9196, { rough: 0.55, metal: 0.35 }),
    shedc: SP.corrMat(0x6c7176, { rough: 0.6, metal: 0.3 }),
    canopy: std({ color: 0x2a2d30, roughness: 0.6, metalness: 0.4 }),
    tent: std({ color: 0xf4f4f2, roughness: 0.8 }),
    timber: std({ color: 0x9a7650, roughness: 0.85 }),
    blkwall: std({ color: 0x1c1d1f, roughness: 0.8 }),
  }, { FAR: 320 });
  const { B, F } = K;
  const solids = [];
  const P3 = (p, y) => [p[0], y, p[1]];
  const Q = (buf, a, b, c, d, y, uv) => buf.q(P3(a, y), P3(b, y), P3(c, y), P3(d, y), 1, 1, uv); // flat quad from four [x,z]
  const away = (pts) => { const a = pts[0], b = pts[pts.length - 1], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], t = [b[0] - a[0], b[1] - a[1]], n = [-t[1], t[0]]; return Math.sign(n[0] * (m[0] - C[0]) + n[1] * (m[1] - C[1])) || 1; };

  // ================= ground =================
  SP.fill(B.rgrass, SITE, 0.02, 0.2); K.fillPoly(F.rgrass, SITE, 0.02, 0.2);
  // concrete plaza at the south gate (m: ortho) and the concrete band outside lane 9
  { const pl = [[-735, -262], [-702, -262], [-702, -243], [-735, -244.5]]; SP.fill(B.rconc, pl, 0.03, 0.3); }
  const oC = oval(R1 + 1.2, 32), o9 = oval(R1, 32), o0 = oval(R0, 32);
  SP.band(B.rconc, oC, o9, 0.035, 0.3);
  // tartan oval + west-straight extensions (100 m / 110 m H start and run-out)
  SP.band(B.tartan, o9, o0, 0.05, 0.25);
  const ext = [[H, 81], [-79, -H]];
  for (const [s0, s1] of ext) { const r = [LL(s0, -R1), LL(s1, -R1), LL(s1, -R0), LL(s0, -R0)]; SP.fill(B.tartan, r, 0.05, 0.25); K.fillPoly(F.tartan, r, 0.05, 0.25);
    const rc = [LL(s0, -R1 - 1.2), LL(s1, -R1 - 1.2), LL(s1, -R1), LL(s0, -R1)]; SP.fill(B.rconc, rc, 0.035, 0.3); }
  { const fo = oval(R1, 6), fi = oval(R0, 6); SP.band(F.tartan, fo, fi, 0.05, 0.25); }
  // infield: grass with mowing stripes between the D's, tartan D at both ends (fl-001: tartan inside the curve kerb)
  const inner = o0.slice(0, -1), uC = C[0] * U[0] + C[1] * U[1];
  const gr = SP.clipBand(inner, U, uC - 41, uC + 41);
  SP.stripes(B.grassA, B.grassB, gr, U, 6, 0.045, { phase: uC });
  for (const [k0, k1] of [[uC - 200, uC - 41], [uC + 41, uC + 200]]) { const d = SP.clipBand(inner, U, k0, k1); if (d.length > 2) { SP.fill(B.tartanD, d, 0.045, 0.25); K.fillPoly(F.tartan, d, 0.045, 0.25); } }
  K.fillPoly(F.grassA, gr, 0.045, 0.2);

  // ================= lines =================
  const y = 0.065;
  { const oi = oval(R0, 40), oo = oval(R1, 40); let v = 0; // lane lines (texture band over the tartan)
    for (let i = 0; i + 1 < oi.length; i++) { const dv = Math.hypot(oi[i + 1][0] - oi[i][0], oi[i + 1][1] - oi[i][1]) / 4; B.llines.q(P3(oi[i], y), P3(oo[i], y), P3(oo[i + 1], y), P3(oi[i + 1], y), 1, 1, [[0, v], [1, v], [1, v + dv], [0, v + dv]]); v += dv; }
    for (const [s0, s1] of ext) B.llines.q(P3(LL(s0, -R0), y), P3(LL(s0, -R1), y), P3(LL(s1, -R1), y), P3(LL(s1, -R0), y), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]); }
  // finish line (west straight, s = -H) + 100 m / 110 m H starts + run-out end
  const across = (s, w = 0.05, buf = B.tline) => SP.line(buf, [LL(s, -R0), LL(s, -R1)], w, y);
  across(-H, 0.08); across(H); across(H + 10); across(-H + 10 * 0 - 0.5, 0.03);
  // lane numbers just past the finish, readable from the west stands (digit top toward the east)
  for (let k = 1; k <= NL; k++) {
    const tc = -(R0 + (k - 0.5) * LW), sc = -H - 1.6, hw = 0.42, hh = 0.5, u0 = (k - 1) / 9, u1 = k / 9;
    B.lnum.q(P3(LL(sc + hw, tc - hh), y), P3(LL(sc - hw, tc - hh), y), P3(LL(sc - hw, tc + hh), y), P3(LL(sc + hw, tc + hh), y), 1, 1, [[u0, 0], [u1, 0], [u1, 1], [u0, 1]]);
    // second set at the 100 m start, readable from the start (top toward the finish)
    const s2 = H + 1.4; B.lnum.q(P3(LL(s2 + hh, tc + hw), y), P3(LL(s2 + hh, tc - hw), y), P3(LL(s2 - hh, tc - hw), y), P3(LL(s2 - hh, tc + hw), y), 1, 1, [[u0, 0], [u1, 0], [u1, 1], [u0, 1]]);
  }
  // staggers: 400 m (south curve) and 200 m (north curve), measured 0.2 m inside each lane's inner line
  for (let k = 2; k <= NL; k++) {
    const r = R0 + (k - 1) * LW + 0.2, d = 2 * Math.PI * ((k - 1) * LW - 0.1), ra = R0 + (k - 1) * LW, rb = ra + LW;
    { const th = d / r, c = Math.cos(th), s = Math.sin(th); SP.line(B.tline, [LL(-H - ra * s, -ra * c), LL(-H - rb * s, -rb * c)], 0.05, y); }
    { const th = d / 2 / r, c = Math.cos(th), s = Math.sin(th); SP.line(B.tline, [LL(H + ra * s, ra * c), LL(H + rb * s, rb * c)], 0.05, y); }
    // 4 x 100 exchange marks (blue, fl-003): zone ends at the start of each straight and 30 m into the back straight
    { const th = (d * 0.5 + 10) / r, c = Math.cos(th), s = Math.sin(th); SP.line(B.tblue, [LL(H + ra * s, ra * c), LL(H + rb * s, rb * c)], 0.05, y); }
  }
  for (let k = 1; k <= NL; k++) { const ta = R0 + (k - 1) * LW, tb = ta + LW; for (const s of [-20, 10]) SP.line(B.tblue, [LL(s, ta), LL(s, tb)], 0.05, y); for (const s of [20, -10]) SP.line(B.tblue, [LL(s, -ta), LL(s, -tb)], 0.05, y); }
  // raised aluminium kerb (5 cm) + drain grate on the inside along the D's (fl-001)
  SP.wallLine(K, B.kerb, o0, 0.05, 0.11, { t: 0.06 });
  { const gi = oval(R0 - 0.35, 32), go = oval(R0 - 0.08, 32); SP.band(B.grate, go, gi, 0.05, 1); }

  // ================= field events =================
  for (const { ring, c } of SHOT) {
    SP.fill(B.rconc, ring, 0.05, 0.3);
    const cc = SP.arc(c, 1.25, 0, 2 * Math.PI, 20); SP.fill(B.ring, cc.slice(0, -1), 0.055, 0.5);
    SP.line(B.tline, SP.arc(c, 1.0675, 0, 2 * Math.PI, 24), 0.04, 0.066);
    const cen = ring.reduce((a, p) => [a[0] + p[0] / ring.length, a[1] + p[1] / ring.length], [0, 0]), a0 = Math.atan2(cen[1] - c[1], cen[0] - c[0]), dl = Math.hypot(cen[0] - c[0], cen[1] - c[1]) + 7, h = (34.92 / 2) * Math.PI / 180;
    for (const a of [a0 - h, a0 + h]) SP.line(B.tline, [[c[0] + Math.cos(a) * 1.1, c[1] + Math.sin(a) * 1.1], [c[0] + Math.cos(a) * dl, c[1] + Math.sin(a) * dl]], 0.05, 0.062);
    // stop board (white arc on the throwing side)
    const sb = SP.arc(c, 1.12, a0 - 0.55, a0 + 0.55, 6); SP.wallLine(K, B.pwhite, sb, 0.05, 0.15, { t: 0.11 });
  }
  // long jump / triple jump: tartan runways + sand pits with timber borders + white boards
  for (const [rx0, rx1, rz0, rz1, px0, px1, pz0, pz1] of [[-758.6, -757.4, -346.3, -306, -759.1, -754.6, -358, -346.3], [-705.6, -704.2, -334.6, -305, -708.4, -700.9, -345, -334.6]]) {
    const rw = [[rx0, rz1], [rx1, rz1], [rx1, rz0], [rx0, rz0]]; SP.fill(B.tartan, rw, 0.055, 0.25);
    SP.line(B.tline, [[rx0, rz1], [rx0, rz0]], 0.05, 0.066); SP.line(B.tline, [[rx1, rz1], [rx1, rz0]], 0.05, 0.066);
    for (const dz of [1.0, 3.0, 11.0]) SP.fill(B.pwhite, [[rx0, rz0 + dz], [rx1, rz0 + dz], [rx1, rz0 + dz + 0.2], [rx0, rz0 + dz + 0.2]], 0.067);
    const pit = [[px0, pz1], [px1, pz1], [px1, pz0], [px0, pz0]]; SP.fill(B.sand, pit, 0.06, 0.4); K.fillPoly(F.sand, pit, 0.06, 0.4);
    SP.wallLine(K, B.timber, [...pit, pit[0]], 0.02, 0.12, { t: 0.1 });
  }
  // hammer / discus: pad, circle, C-shaped cage (7 m net, opening toward the infield) with gate wings
  { SP.fill(B.rconc, HAMMER, 0.05, 0.3); SP.fill(B.ring, SP.arc(HC, 1.25, 0, 2 * Math.PI, 20).slice(0, -1), 0.055, 0.5); SP.line(B.tline, SP.arc(HC, 1.0675, 0, 2 * Math.PI, 24), 0.04, 0.066);
    const aO = Math.atan2(-U[1], -U[0]), half = (40 * Math.PI) / 180, rc = 3.8;
    const cg = SP.arc(HC, rc, aO + half, aO + 2 * Math.PI - half, 14); SP.net(K, cg, 7, { post: 2.6, poleR: 0.07, far: true });
    for (const sg of [1, -1]) { const e = cg[sg > 0 ? 0 : cg.length - 1], a = aO + sg * (half + 0.35), w2 = [e[0] + Math.cos(a) * 2.6, e[1] + Math.sin(a) * 2.6]; SP.net(K, [e, w2], 7, { post: 3, poleR: 0.07 }); } }
  // steeplechase: water pit + tartan connectors + fixed barrier (0.914 m) on the pit edge
  { for (const r of STEEPLE) SP.fill(B.tartan, r, 0.052, 0.25);
    SP.fill(B.water, WATER, 0.04, 0.5); SP.wallLine(K, B.rconc, [...WATER, WATER[0]], 0.02, 0.07, { t: 0.12 });
    const a = [-725.9, -427.6], b = [-726.0, -423.9];
    K.box(B.pwhite, Math.min(a[0], b[0]) - 0.06, 0.78, a[1], Math.max(a[0], b[0]) + 0.06, 0.914, b[1], 0.5);
    for (const p of [a, b, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]]) K.box(B.blkwall, p[0] - 0.05, 0, p[1] - 0.05, p[0] + 0.05, 0.78, p[1] + 0.05, 0.5);
    for (let i = 1; i < 6; i += 2) { const z0 = a[1] + ((b[1] - a[1]) * i) / 6, z1 = a[1] + ((b[1] - a[1]) * (i + 1)) / 6; K.box(B.blkwall, a[0] - 0.07, 0.785, z0, a[0] + 0.07, 0.92, z1, 0.5); } }

  // ================= fences =================
  const ring = [...SITE, SITE[0]];
  for (let i = 0; i + 1 < ring.length; i++) {
    const a = ring[i], b = ring[i + 1];
    if (a[1] > -247 && b[1] > -247 && a[0] > -736 && a[0] < -701 && b[0] > -736 && b[0] < -701) continue; // the building closes this side
    SP.chainLink(K, [a, b], 2.4, { black: true, post: 3, far: true }); SP.windscreen(K, [a, b], 2.1, { buf: B.wind });
  }
  for (const f of INNER) SP.chainLink(K, f, 1.25, { black: true, post: 2.5 });

  // ================= stands =================
  const stand = (front, rows, opt = {}) => {
    const back = away(front), T = SP.tiers(K, front, back, rows, { d: 0.8, rise: 0.33, y0: 0.45, buf: B.alu, riserBuf: B.alu, under: 'open', ground: 0, legs: 2.5, farBuf: 'alu', ends: false, ...opt });
    SP.benches(K, T, { seatH: 0.42 });
    // back rail + end rails (aluminium pipe)
    const bp = T.backPts, yt = T.top + 0.33;
    for (let i = 0; i + 1 < bp.length; i++) for (const yy of [yt + 0.5, yt + 1.05]) SP.bar3(B.alu, [bp[i][0], yy, bp[i][1]], [bp[i + 1][0], yy, bp[i + 1][1]], 0.025);
    for (const { p } of SP.along(bp, 2.5)) K.cyl(B.alu, p[0], p[1], 0.025, yt, yt + 1.05, 4);
    for (const e of [0, front.length - 1]) { const f0 = front[e], b0 = bp[e]; SP.bar3(B.alu, [f0[0], 0.45 + 0.9, f0[1]], [b0[0], yt + 1.05, b0[1]], 0.025); SP.bar3(B.alu, [f0[0], 0.45, f0[1]], [f0[0], 0.45 + 0.9, f0[1]], 0.025); }
    solids.push({ poly: [...front, ...bp.slice().reverse()], topY: T.top + 0.42 });
    return T;
  };
  stand([[-775.6, -333.6], [-776.3, -307.1], [-776.6, -298.5]], 8);
  stand([[-774.7, -379.3], [-775.9, -350.6]], 7);
  stand([[-688.6, -305], [-688.2, -284]], 5);
  stand([[-690.5, -428], [-689.6, -411]], 5);

  // pale river-rock strip between the track's concrete band and the deck / west stands (fl-003)
  { const r = [[-775.7, -381], [-773.75, -381], [-773.75, -279], [-775.7, -279]]; SP.fill(B.rock, r, 0.04, 0.6); }
  // ================= press box (west side, over the finish) =================
  { const x0 = -782, x1 = -777, z0 = -297, z1 = -282, yb = 3.3, yt = 6.3;
    // spectator deck: black front wall, white rails, slab
    const dx0 = -784.5, dx1 = -775.6, dz0 = -298.2, dz1 = -279.5, dy = 1.25;
    K.box(B.rconc, dx0, dy - 0.2, dz0, dx1, dy, dz1, 0.5); K.box(F.rconc, dx0, 0, dz0, dx1, dy, dz1, 0.5);
    K.box(B.blkwall, dx1 - 0.2, 0, dz0, dx1, dy, dz1, 0.5);
    for (const yy of [dy + 0.5, dy + 1.05]) { SP.bar3(B.pwhite, [dx1 - 0.1, yy, dz0], [dx1 - 0.1, yy, dz1], 0.03); SP.bar3(B.pwhite, [dx0, yy, dz1], [dx1, yy, dz1], 0.03); }
    for (let z = dz0; z <= dz1 + 0.01; z += 1.55) K.cyl(B.pwhite, dx1 - 0.1, z, 0.025, dy, dy + 1.05, 4);
    for (const [px, pz] of [[dx0 + 0.2, dz0 + 0.2], [dx0 + 0.2, dz1 - 0.2], [dx1 - 0.3, dz0 + 0.2], [dx1 - 0.3, dz1 - 0.2]]) K.box(B.galv, px - 0.1, 0, pz - 0.1, px + 0.1, dy - 0.2, pz + 0.1, 0.5);
    // box: white walls, dark window band (east + ends), fascia on the east face
    for (const [px, pz] of [[x0, z0], [x0, z1], [x1, z0], [x1, z1]]) K.box(B.galv, px - 0.1, dy, pz - 0.1, px + 0.1, yb, pz + 0.1, 0.5);
    K.box(B.pwhite, x0, yb, z0, x1, yb + 0.45, z1, 0.5); // floor band
    K.box(B.pwhite, x0, yb + 0.45, z0, x0 + 0.25, yt, z1, 0.5); // back wall
    K.box(B.pglass, x0 + 0.25, yb + 1.0, z0 + 0.1, x1 - 0.05, yb + 2.4, z1 - 0.1, 0.5); // window band
    K.box(B.pwhite, x0 + 0.25, yb + 0.45, z0, x1, yb + 1.0, z1, 0.5); K.box(B.pwhite, x0 + 0.25, yb + 2.4, z0, x1, yt, z1, 0.5);
    for (let z = z0 + 1.5; z < z1 - 0.5; z += 1.5) K.box(B.pwhite, x1 - 0.06, yb + 1.0, z - 0.05, x1 + 0.01, yb + 2.4, z + 0.05, 0.5);
    for (const z of [z0, z1]) for (let x = x0 + 1.25; x < x1; x += 1.25) K.box(B.pwhite, x - 0.05, yb + 1.0, z - 0.01, x + 0.05, yb + 2.4, z + 0.01, 0.5);
    K.box(B.canopy, x0 - 0.2, yt, z0 - 0.2, x1 + 0.4, yt + 0.18, z1 + 0.2, 0.5);
    B.fascia.q([x1 + 0.03, yb, z1 + 0.6], [x1 + 0.03, yb, z0], [x1 + 0.03, yb + 0.95, z0], [x1 + 0.03, yb + 0.95, z1 + 0.6], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    // roof deck rail
    for (const yy of [yt + 0.6, yt + 1.1]) { SP.bar3(B.pwhite, [x1 + 0.3, yy, z0 - 0.1], [x1 + 0.3, yy, z1 + 0.1], 0.025); SP.bar3(B.pwhite, [x0 - 0.1, yy, z0 - 0.1], [x1 + 0.3, yy, z0 - 0.1], 0.025); SP.bar3(B.pwhite, [x0 - 0.1, yy, z1 + 0.1], [x1 + 0.3, yy, z1 + 0.1], 0.025); }
    for (let z = z0; z <= z1; z += 1.5) K.cyl(B.pwhite, x1 + 0.3, z, 0.025, yt + 0.18, yt + 1.1, 4);
    // timber stair up to the deck at the north end
    for (let s = 0; s < 7; s++) { const yy = (dy * (s + 1)) / 7, zz = dz0 - 0.3 - (6 - s) * 0.3; K.box(B.timber, dx1 - 2.6, yy - 0.05, zz - 0.3, dx1 - 1.2, yy, zz, 0.5); }
    K.box(F.pwhite, x0, yb, z0, x1, yt + 0.2, z1, 0.5); K.box(F.pglass, x1, yb + 1.0, z0 + 0.1, x1 + 0.02, yb + 2.4, z1 - 0.1, 0.5);
    solids.push({ poly: [[dx0, dz0], [dx1, dz0], [dx1, dz1], [dx0, dz1]], topY: dy });
    solids.push({ poly: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], baseY: yb, topY: yt + 0.2 });
  }

  // ================= buildings =================
  { const r = BLDG, h = 4.2; // grey ribbed service building (m: OSM), dark canopy toward the track (ortho)
    for (const f of K.ringFaces(r, 0.3)) { const n = f.n[1] < -0.6, holes = n && f.L > 8 ? [[f.L * 0.2, 0, f.L * 0.2 + 3.6, 3.0], [f.L * 0.62, 0, f.L * 0.62 + 1.8, 2.15]] : f.L > 4 ? [[f.L / 2 - 0.9, 0, f.L / 2 + 0.9, 2.15]] : [];
      K.wall(B.gpanel, f, 0, 0, f.L, h, holes, 1, 1); K.blk(B.pwhite, f, 0, h - 0.15, f.L, h + 0.05, -0.02, 0.06);
      for (const [a, b, hh] of holes) K.quad(B.shedc, f, a, 0, b, hh, -0.1);
      K.quad(F.gpanel, f, 0, 0, f.L, h); }
    K.flatRoof(r, h - 0.3, { ph: 0.3, t: 0.2, roof: 'membrane' }); K.fillPoly(F.membrane, r, h, 0.5);
    solids.push({ poly: r, topY: h });
    const cx0 = -722, cx1 = -709, cz0 = -247.5, cz1 = -241.4;
    B.canopy.q([cx0, 3.4, cz1], [cx1, 3.4, cz1], [cx1, 3.0, cz0], [cx0, 3.0, cz0], 1, 1); K.box(B.canopy, cx0, 2.85, cz0 - 0.1, cx1, 3.05, cz0 + 0.1, 0.5);
    for (let x = cx0 + 0.2; x <= cx1; x += 4.2) K.box(B.canopy, x - 0.08, 0, cz0 - 0.08, x + 0.08, 3.0, cz0 + 0.08, 0.5);
    F.canopy.q([cx0, 3.4, cz1], [cx1, 3.4, cz1], [cx1, 3.0, cz0], [cx0, 3.0, cz0], 1, 1);
    // pop-up tents (white) at the west end (ortho)
    for (const tx of [-728, -724.5]) { const a = 1.5, cz = -240; for (const [px, pz] of [[-a, -a], [a, -a], [a, a], [-a, a]]) K.box(B.galv, tx + px - 0.03, 0, cz + pz - 0.03, tx + px + 0.03, 2.2, cz + pz + 0.03, 0.5);
      const c4 = [[tx - a, cz - a], [tx + a, cz - a], [tx + a, cz + a], [tx - a, cz + a]];
      for (let i = 0; i < 4; i++) { const p = c4[i], q = c4[(i + 1) % 4]; B.tent.tri([p[0], 2.2, p[1]], [q[0], 2.2, q[1]], [tx, 3.1, cz], [0, 0], [1, 0], [0.5, 1]); B.tent.q([p[0], 1.95, p[1]], [q[0], 1.95, q[1]], [q[0], 2.2, q[1]], [p[0], 2.2, p[1]], 1, 1); } } }
  // storage shed with X-braced doors facing the track (fl-001)
  { const x0 = -701, x1 = -696, z0 = -252, z1 = -246, h = 2.6, rh = 3.4;
    K.box(B.shedc, x0, 0, z0, x1, h, z1, 0.5);
    for (const z of [z0, z1]) B.shedc.tri([x0, h, z], [x1, h, z], [(x0 + x1) / 2, rh, z], [0, 0], [1, 0], [0.5, 1]);
    B.canopy.q([x0 - 0.2, h - 0.05, z0 - 0.2], [(x0 + x1) / 2, rh, z0 - 0.2], [(x0 + x1) / 2, rh, z1 + 0.2], [x0 - 0.2, h - 0.05, z1 + 0.2], 1, 1);
    B.canopy.q([(x0 + x1) / 2, rh, z0 - 0.2], [x1 + 0.2, h - 0.05, z0 - 0.2], [x1 + 0.2, h - 0.05, z1 + 0.2], [(x0 + x1) / 2, rh, z1 + 0.2], 1, 1);
    const dx0 = -699.9, dx1 = -697.1, zf = z0 - 0.04;
    K.box(B.pwhite, dx0 - 0.08, 0, zf - 0.03, dx1 + 0.08, 0.08, zf, 0.5); K.box(B.pwhite, dx0 - 0.08, 2.2, zf - 0.03, dx1 + 0.08, 2.28, zf, 0.5);
    for (const x of [dx0, (dx0 + dx1) / 2, dx1]) K.box(B.pwhite, x - 0.06, 0, zf - 0.03, x + 0.06, 2.28, zf, 0.5);
    for (const [a, b] of [[dx0, (dx0 + dx1) / 2], [(dx0 + dx1) / 2, dx1]]) { SP.bar3(B.pwhite, [a, 0.08, zf - 0.02], [b, 2.2, zf - 0.02], 0.04); SP.bar3(B.pwhite, [b, 0.08, zf - 0.02], [a, 2.2, zf - 0.02], 0.04); }
    for (const x of [x0, x1]) K.box(B.pwhite, x - 0.04, 0, z0 - 0.04, x + 0.04, h, z0 + 0.04, 0.5);
    K.box(F.shedc, x0, 0, z0, x1, rh, z1, 0.5); solids.push({ poly: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], topY: rh }); }
  { const r = SHED2, h = 2.8; for (const f of K.ringFaces(r, 0.3)) { K.wall(B.shedc, f, 0, 0, f.L, h, f.n[0] > 0.6 ? [[f.L / 2 - 0.9, 0, f.L / 2 + 0.9, 2.2]] : [], 1, 1); if (f.n[0] > 0.6) K.quad(B.pwhite, f, f.L / 2 - 0.9, 0, f.L / 2 + 0.9, 2.2, -0.05); K.quad(F.shedc, f, 0, 0, f.L, h); }
    K.flatRoof(r, h - 0.2, { ph: 0.2, t: 0.15, roof: 'canopy' }); solids.push({ poly: r, topY: h }); }

  // ================= scoreboard, light pole =================
  { const a = [-690, -252], b = [-682, -266], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], tg = [b[0] - a[0], b[1] - a[1]], tl = Math.hypot(tg[0], tg[1]);
    let n = [-tg[1] / tl, tg[0] / tl]; if (n[0] * (C[0] - m[0]) + n[1] * (C[1] - m[1]) < 0) n = [-n[0], -n[1]];
    SP.scoreboard(K, m[0], m[1], Math.atan2(n[1], n[0]), 11, 4.4, 3.4, 'board', { depth: 0.8, cols: 2, colR: 0.28 });
    solids.push({ poly: [[m[0] - 0.4, m[1] - 0.4], [m[0] + 0.4, m[1] - 0.4], [m[0] + 0.4, m[1] + 0.4], [m[0] - 0.4, m[1] + 0.4]], topY: 3.4 }); }
  SP.lightTower(K, -786, -247.5, 21, -735, -300, { rows: 2, cols: 3 });

  // tall columnar arborvitae beside the press box (fl-000, fl-001: ~8 m, ~2 m wide, dense dark green): a lumpy 12-sided spindle
  // (round 2's narrowed library spruce still read as a 5 m wide fir)
  for (const [ax, az, sc] of [[-781.5, -276.5, 1.0], [-783.5, -273.0, 0.88], [-779.6, -277.8, 0.8]]) {
    const prof = [[0.25, 0.0], [0.85, 0.5], [1.05, 1.6], [1.1, 3.0], [0.98, 4.6], [0.72, 6.1], [0.4, 7.3], [0.06, 8.3]].map(([r, h]) => [r * sc, h * sc]);
    for (let i = 0; i + 1 < prof.length; i++) { const [r0, y0] = prof[i], [r1, y1] = prof[i + 1]; K.cyl(B.arbor, ax, az, r0, y0, y1, 12, r1); }
    K.cyl(B.arbor, ax, az, 0.06 * sc, 8.3 * sc, 8.31 * sc, 6, 0.0); K.cyl(F.arbor, ax, az, 0.9 * sc, 0, 8.3 * sc, 6, 0.1); }
  const ws = solids.map((q) => ({ poly: q.poly, baseY: baseY + (q.baseY ?? 0), topY: baseY + q.topY }));
  // trees (round 2): the tall columnar arborvitae beside the press box (fl-000, fl-001; spruce form, narrowed) and the NW corner trees (ortho)
  const trees = [[-784, -446, 'oak', 1.2], [-773, -447.5, 'linden', 1.05], [-762, -447, 'maple', 0.95], [-788, -436, 'oak', 1.1]];
  const out = K.finish({ solids: ws, centre: [C[0], C[1]], trees, stats: {}, species: { spruce: { crown: [0.85, 4.6, 0.85], cy: 4.9, cr: 0.55, clusters: 24 } } });
  out.group.position.y = baseY;
  const vx = -772, vz = -292, view = { x: vx, z: vz, yaw: Math.atan2(-(C[0] - vx), -(C[1] - vz)) };
  // team world: no near-camera grass tufts on the tartan, concrete and pads (they speckled the track white); the whole oval incl. infield
  const noGrass = [oC.slice(0, -1), ...ext.map(([s0, s1]) => [LL(s0, -R1 - 1.3), LL(s1, -R1 - 1.3), LL(s1, -R0), LL(s0, -R0)]), [[-735, -262], [-702, -262], [-702, -243], [-735, -244.5]], ...SHOT.map((o) => o.ring), HAMMER, ...STEEPLE, [[-775.7, -381], [-773.75, -381], [-773.75, -279], [-775.7, -279]]];
  return { ...out, terrainAware: true, replaces: ['way/1034030154', 'way/1095755980'], clear: [SITE], noGrass, view };
}
