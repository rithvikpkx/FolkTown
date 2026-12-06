// Purdue University Airport (KLAF) Niswonger Aviation Technology Building complex (team alt/airport): the 2009 addition
// (orange-red brick blocks with silver coping, the black NISWONGER sign block, the glazed lobby under its silver canopy,
// the brick entrance pier, the curtain-wall wing with blue glass, the proud silver band and the up-swept champagne-soffit
// roof), the east brick block, the old aviation hangar behind it (steel windows, ribbed infill door, metal roof), the 1940s
// brick old wing with its steel-sash strips (context: were glass block) and the AVIATION TECHNOLOGY bay, the rotating airport beacon on its lattice
// tower on the old-wing roof, Building 51 to the west, the two metal hangars to the east (OSM 301915052/053), the plaza,
// the picket fence on the airside line, the lots and parked cars.
// References: reference/alt/airport-niswonger/* (facade-and-sign, entrance, older-wing-entrance, addition-curtain-wall,
// sign-on-brick, aiaa plaque), IGIO 2023 ortho (roof plan, beacon position), OSM ways 256667242, 301915051/052/053.
import { CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, ShapeUtils, Vector2 } from 'three';
import { rng } from './lib/common.js';
import { GB, Surf, col, cTex, footing, instances, maskPaved, pump, terrainOf } from './lib/alt-airport-kit.js';
import { frame, polyFrames, qn, sash, wallHoles, wbox } from './lib/alt-airport-arch.js';
import { BRICK_U, BRICK_V, CAR_COLOURS, brickBlock, brickWall, carGeometry, curb, drapeRect, fenceRun, lotLight, materials, shrub, sides, stallRow, yielder } from './lib/alt-airport-site.js';
import { parallaxGlassMaterial } from './lib/glass.js';
import { niswongerInterior } from './lib/niswonger-interior.js'; // context: Niswonger lobby, atrium and hangar bay interior
import { onTodLook } from '../env/sky.js'; // context: night: the sash strips open onto the lit interior

const ID = 'airport-niswonger';
const CX = { x0: -1332.2, z0: 1175.5, x1: -1272, z1: 1249.4 }; // Niswonger complex bbox (base level)
const B51 = [[-1386.1, 1196.6], [-1385.9, 1212.3], [-1352.2, 1211.8], [-1352.4, 1199.7], [-1376.1, 1200.0], [-1376.2, 1196.5]];
const H52 = { A: [-1269.2, 1196.1], B: [-1268.5, 1235.0], C: [-1189.8, 1233.8], D: [-1190.4, 1194.8] };
const H53 = { A: [-1266.4, 1237.4], B: [-1266.0, 1250.5], C: [-1244.5, 1249.8], D: [-1245.0, 1236.7] };
const BEACON = [-1302.3, 1241];
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const quadOf = (q) => [q.A, q.D, q.C, q.B];
const WLOT = rect(-1392, 1170.6, -1342, 1196), ATLOT = rect(-1269, 1174, -1174, 1195), PLAZA = rect(-1346, 1185, -1331.4, 1203);
const CLEAR = [rect(CX.x0 - 1.5, CX.z0 - 1, CX.x1 + 0.5, CX.z1 + 1), B51, quadOf(H52), quadOf(H53), WLOT, ATLOT, PLAZA, rect(-1316.5, 1245.8, -1287, 1249)];

export const lod = { defer: true, centre: [-1290, 1212], radius: 110, hide: 1400, replaces: ['way/256667242', 'way/301915051', 'way/301915052', 'way/301915053'], clear: CLEAR };

// colours
const BRN = col(0xf4a585), BRA = col(0xe8977a), BRO = col(0xb0826f), BR51 = col(0xcdb497);
const SILV = col(0xc4c7c9), SILV2 = col(0xb0b4b7), SOFF = col(0x9c958a), SOFF2 = col(0x948d82), LROOF = col(0xbfc1c1), DROOF = col(0x45474a);
const CONC = col(0xbdb8ad), BLK = col(0x141516), DKC = col(0x3a3a38), GALV = col(0xa3a7a9), CREAM = col(0xe6e2d6), BLOCK = col(0xb9b3a7);
const WHITE = col(0xffffff), FRAME = col(0x9ca2a6), STEEL = col(0x3c4044), ASPH = col(0x77756f), GRASS = col(0x6f8a4a), PCONC = col(0xd8d5cc);

function signAtlas() {
  return cTex(2048, 1024, (cx) => {
    cx.clearRect(0, 0, 2048, 1024); cx.scale(2, 2);
    const font = (w, s) => `${w} ${s}px "Helvetica Neue", "Arial Narrow", Arial, sans-serif`;
    cx.textAlign = 'center'; cx.textBaseline = 'alphabetic';
    // row0: NISWONGER sign panel (4.6 m x 1.3 m) 1024 x 289
    const g = cx.createLinearGradient(0, 0, 0, 289); g.addColorStop(0, '#1d1e20'); g.addColorStop(1, '#0c0c0d');
    cx.fillStyle = g; cx.fillRect(0, 0, 1024, 289);
    cx.strokeStyle = '#3a3b3d'; cx.lineWidth = 6; cx.strokeRect(3, 3, 1018, 283);
    cx.fillStyle = '#e4e6e8'; cx.font = font('500', 150); cx.letterSpacing = '2px'; cx.fillText('NISWONGER', 512, 165, 900);
    cx.font = font('500', 62); cx.letterSpacing = '1px'; cx.fillText('AVIATION TECHNOLOGY', 512, 240, 760);
    // row1: bronze sign box (3.0 m x 0.85 m) 512 x 145 at (0,300)
    const b = cx.createLinearGradient(0, 300, 0, 445); b.addColorStop(0, '#5a4936'); b.addColorStop(1, '#3e3226');
    cx.fillStyle = b; cx.fillRect(0, 300, 512, 145); cx.strokeStyle = '#2a2219'; cx.lineWidth = 5; cx.strokeRect(2, 302, 508, 141);
    cx.fillStyle = '#f4f2ee'; cx.font = font('bold', 50); cx.letterSpacing = '3px'; cx.fillText('AVIATION', 256, 365, 470); cx.fillText('TECHNOLOGY', 256, 425, 470);
    // AIAA plaque 160 x 120 at (520,300)
    cx.fillStyle = '#2c2a26'; cx.fillRect(520, 300, 160, 120); cx.strokeStyle = '#8a7a52'; cx.lineWidth = 3; cx.strokeRect(524, 304, 152, 112);
    cx.fillStyle = '#c9b67e'; cx.font = font('bold', 26); cx.letterSpacing = '1px'; cx.fillText('AIAA', 600, 336);
    cx.fillStyle = '#a89868'; for (let k = 0; k < 6; k++) cx.fillRect(538, 350 + k * 10, 124 - (k % 3) * 18, 3);
    // blue plaque 160 x 93 at (700,300)
    cx.fillStyle = '#1f3f7a'; cx.fillRect(700, 300, 160, 93); cx.strokeStyle = '#dfe6f2'; cx.lineWidth = 3; cx.strokeRect(705, 305, 150, 83);
    cx.fillStyle = '#eef2f8'; cx.font = font('bold', 22); cx.letterSpacing = '1px'; cx.fillText('AVIATION', 780, 340, 140); cx.fillText('TECHNOLOGY', 780, 368, 140);
  }, { aniso: 8 });
}
const atlasUV = (x, y, w, h) => { const W = 1024, H = 512; return [[x / W, 1 - (y + h) / H], [(x + w) / W, 1 - (y + h) / H], [(x + w) / W, 1 - y / H], [x / W, 1 - y / H]]; };

// context: the old wing's strips are tall steel sash (4 x 10 panes, a transom bar 4 panes down), matching the interior
// (lib/niswonger-interior.js sashPaint) instead of glass block; seen from outside: dark sky-reflecting panes
/** steel sash: one texture per 1.6 x 5.2 m strip, 4 x 10 panes of 0.4 x 0.52 m */
function sashTex() {
  return cTex(256, 832, (cx, w, h) => {
    const R = rng(31), cols = 4, rows = 10, pw = w / cols, ph = h / rows;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const t = j / (rows - 1), v = (R() - 0.5) * 18, x = i * pw, y = j * ph, c = (a, b2, s2) => Math.round(a + (b2 - a) * s2 + v);
      const g = cx.createLinearGradient(x, y, x, y + ph);
      g.addColorStop(0, `rgb(${c(150, 92, t)},${c(168, 106, t)},${c(184, 122, t)})`); g.addColorStop(1, `rgb(${c(132, 84, t)},${c(150, 98, t)},${c(168, 114, t)})`);
      cx.fillStyle = g; cx.fillRect(x, y, pw, ph);
      if (R() < 0.25) { cx.fillStyle = 'rgba(255,255,255,0.16)'; cx.beginPath(); cx.moveTo(x + pw * 0.15, y + ph); cx.lineTo(x + pw * 0.5, y + ph); cx.lineTo(x + pw * 0.9, y); cx.lineTo(x + pw * 0.55, y); cx.closePath(); cx.fill(); }
    }
    cx.fillStyle = '#3e464e';
    for (let i = 0; i <= cols; i++) cx.fillRect(i * pw - (i % cols ? 3 : 6), 0, i % cols ? 6 : 12, h);
    for (let j = 0; j <= rows; j++) cx.fillRect(0, j * ph - (j === 4 ? 7 : j % rows ? 3 : 8), w, j === 4 ? 14 : j % rows ? 6 : 16);
  }, { repeat: true });
}
/** ribbed metal: 256 px = 1.2 m, rib every 0.3 m */
function ribTex() {
  return cTex(256, 256, (cx, w, h) => {
    for (let k = 0; k < 4; k++) {
      const x = k * 64, g = cx.createLinearGradient(x, 0, x + 64, 0);
      g.addColorStop(0, '#f2f2ef'); g.addColorStop(0.12, '#ffffff'); g.addColorStop(0.2, '#c9c9c4'); g.addColorStop(0.26, '#e6e6e2'); g.addColorStop(1, '#ecece8');
      cx.fillStyle = g; cx.fillRect(x, 0, 64, h);
    }
    const R = rng(7); for (let i = 0; i < 1500; i++) { cx.globalAlpha = 0.08 * R(); cx.fillStyle = R() < 0.5 ? '#8a8a84' : '#ffffff'; cx.fillRect(R() * w, R() * h, 2, 2); }
    cx.globalAlpha = 1;
  }, { repeat: true });
}

export async function build(G, zone) {
  const { T, h } = terrainOf(G), y = yielder();
  // no grass blades through the plaza, walks and lots
  maskPaved(zone, [[-1346, 1185, -1331.4, 1203], [-1331.4, 1203.2, -1316.5, 1206], [-1316.5, 1245.8, -1287, 1249], [-1392, 1170.6, -1342, 1186], [-1388, 1186, -1346, 1196.3], [-1269, 1174, -1174, 1195]], 0.3);
  const group = new Group(); group.name = ID;
  const S = new Surf(h, -1400, 1160, 240, 100, 3);
  const M = materials({ glass: { color: 0x51707f, lit: 0.35, seed: 21, room: [4.5, 3.6, 7] } });
  // reflective blue curtain wall (photo: sky-blue, almost mirror-like, no blinds) and the teal lobby glazing (reflects the lot)
  const blueGlass = parallaxGlassMaterial({ color: 0x3fa4f0, room: [5, 3.4, 8], lit: 0.1, seed: 27, roughness: 0.02, metalness: 0.2, blinds: 0, strength: 0.3, fresnel: 1.6, envMapIntensity: 1.8, probe: false });
  const lobbyGlass = parallaxGlassMaterial({ color: 0x5f9cb4, room: [3.2, 4.6, 9], lit: 0.6, seed: 5, roughness: 0.03, metalness: 0.4, blinds: 0, strength: 0.7, fresnel: 1.5, envMapIntensity: 1.9 });
  const gbMat = new MeshStandardMaterial({ map: sashTex(), vertexColors: true, roughness: 0.12, metalness: 0.25, envMapIntensity: 1.3 }); // context: steel sash (was glass block)
  // context: named so glass.js nightGlassTree leaves it alone (unnamed, polished and metallic read as plain window glass and
  // got hashed warm "lit room" patches at night over the dark panes)
  gbMat.name = 'niswonger_steel_sash';
  const ribMat = new MeshStandardMaterial({ map: ribTex(), vertexColors: true, roughness: 0.5, metalness: 0.35 });
  const signMat = new MeshStandardMaterial({ map: signAtlas(), roughness: 0.5, metalness: 0.15, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const litMat = new MeshBasicMaterial({ vertexColors: true });
  const B = new GB({ uv: true }), V = new GB(), MT = new GB(), GL = new GB({ color: false }), GB2 = new GB({ color: false }), GK = new GB({ uv: true });
  const LG = new GB({ color: false });
  // context: the lobby door bay's glass (GD) and its two leaves (DL) are their own meshes, drawn only while the interior
  // (lib/niswonger-interior.js; team alt/context) is hidden; it draws the pair swung open
  const GD = new GB({ color: false }), DL = new GB();
  const RB = new GB({ uv: true }), SG = new GB({ color: false, uv: true }), GR = new GB({ uv: true }), PT = new GB(), FN = new GB({ color: false, uv: true }), LT = new GB();

  const tb = footing(T, h, rect(CX.x0, CX.z0, CX.x1, CX.z1)).base + 0.05, Y = (v) => tb + v, YB = Y(-0.7);
  const int = niswongerInterior(tb); // context: colliders, lights and interiorBoxes now; meshes on approach (sliced)
  // context: sash UVs: the strips take the texture once (u 0..1, v 0..1); `rep` = [u, v0] for other openings (top-anchored)
  const gblock = (F, u0, u1, v0, v1, d, rep = [1, 0]) => qn(GK, F.P(u0, v0, d), F.P(u1, v0, d), F.P(u1, v1, d), F.P(u0, v1, d), F.N, WHITE, [[0, rep[1]], [rep[0], rep[1]], [rep[0], 1], [0, 1]]);
  const signQ = (F, uLo, uHi, y0, y1, d, uv) => qn(SG, F.P(uHi, y0, d), F.P(uLo, y0, d), F.P(uLo, y1, d), F.P(uHi, y1, d), F.N, null, uv);
  const ribWall = (F, u0, u1, y0, y1, c, holes = [], d = 0) => wallHoles(RB, F, u0, u1, y0, y1, holes, { color: c, su: 1 / 1.2, sv: 1 / 1.2, d });
  /** aluminium window units: sash + sill */
  const win = (F, list, o = {}) => { for (const w of list) { sash(MT, o.gl || GL, F, w, { dep: 0.16, bar: 0.05, fc: o.fc || FRAME, cols: o.cols ?? Math.max(1, Math.round((w.u1 - w.u0) / 1.5)), tr: o.tr ? o.tr(w) : [] }); wbox(MT, F, w.u0 - 0.05, w.u1 + 0.05, w.v0 - 0.08, w.v0, -0.05, 0.06, SILV2, {}); } };
  const roofTop = (x0, z0, x1, z1, yy, c = DROOF) => V.quad([x0, yy, z0], [x0, yy, z1], [x1, yy, z1], [x1, yy, z0], c);
  const rtu = (x, z, yy, hx = 1.4, hz = 0.9) => { V.box(x, z, hx, hz, 0, yy, yy + 1.3, col(0xc9c9c4)); V.box(x + hx * 0.4, z, hx * 0.35, hz * 0.7, 0, yy + 1.3, yy + 1.42, col(0x55585b)); };

  // ================= addition (2009): main block A, sign block SB, lobby, canopy, pier =================
  const A = { x0: -1326, z0: 1177, x1: -1287, z1: 1200, H: 9.6 };
  {
    const F = sides(A.x0, A.z0, A.x1, A.z1);
    const nw = []; for (let k = 0; k < 6; k++) { const u = 1.5 + 6.2 * k; nw.push({ u0: u, u1: u + 4.4, v0: Y(1.0), v1: Y(2.9) }, { u0: u, u1: u + 4.4, v0: Y(5.2), v1: Y(7.4) }); }
    brickWall(B, F.N, 0, F.N.L, YB, Y(A.H), nw, BRA); win(F.N, nw, { cols: 3 });
    const ww = [{ u0: 1.2, u1: 10.4, v0: Y(6.9), v1: Y(8.7) }, { u0: 12.6, u1: 21.8, v0: Y(6.9), v1: Y(8.7) }];
    brickWall(B, F.W, 0, F.W.L, Y(4.6), Y(A.H), ww, BRA); win(F.W, ww, { cols: 6 });
    brickWall(B, F.E, 0, F.E.L, Y(8.8), Y(A.H), [], BRA);
    for (const k of ['N', 'W', 'E']) wbox(MT, F[k], -0.08, F[k].L + 0.08, Y(A.H), Y(A.H + 0.2), -0.3, 0.07, SILV, {});
    wbox(V, F.N, -0.05, F.N.L + 0.05, YB, Y(0.35), -0.02, 0.05, CONC, {});
    roofTop(A.x0, A.z0, A.x1, A.z1, Y(A.H + 0.08));
    for (const [x, z] of [[-1318, 1185], [-1309, 1191], [-1300, 1184], [-1296, 1193]]) rtu(x, z, Y(A.H + 0.08));
  }
  // sign block
  const SBk = { x0: -1331.5, z0: 1177, x1: -1326, z1: 1189, H: 6.2 };
  {
    const F = sides(SBk.x0, SBk.z0, SBk.x1, SBk.z1);
    const holes = [{ u0: 0.8, u1: 2.4, v0: Y(0.4), v1: Y(5.4) }, { u0: 3.4, u1: 10.6, v0: Y(3.6), v1: Y(4.6) }, { u0: 8.6, u1: 11.2, v0: Y(1.1), v1: Y(2.5) }];
    brickWall(B, F.W, 0, F.W.L, YB, Y(SBk.H), holes, BRN);
    win(F.W, [holes[0]], { cols: 1, tr: () => [Y(2.9)] }); win(F.W, [holes[1]], { cols: 5 }); win(F.W, [holes[2]], { cols: 2 });
    brickWall(B, F.N, 0, F.N.L, YB, Y(SBk.H), [], BRN);
    brickWall(B, F.S, 0, F.S.L, YB, Y(SBk.H), [], BRN);
    for (const k of ['N', 'W', 'S']) wbox(MT, F[k], -0.08, F[k].L + 0.08, Y(SBk.H), Y(SBk.H + 0.18), -0.3, 0.07, SILV, {});
    roofTop(SBk.x0, SBk.z0, SBk.x1, SBk.z1, Y(SBk.H + 0.06));
    // black sign panel with silver letters
    wbox(V, F.W, 3.6, 8.2, Y(1.3), Y(2.6), 0, 0.08, BLK, {});
    signQ(F.W, 3.6, 8.2, Y(1.3), Y(2.6), 0.085, atlasUV(0, 0, 1024, 289));
    // low brick seat wall + shrubs in front (photo)
    wbox(B, F.W, 1.6, 7.6, YB, Y(0.5), 2.2, 2.5, BRN, { s: 0.55 });
    const R = rng(13); for (let k = 0; k < 9; k++) { const p = F.W.P(0.6 + k * 1.3, 0, 0.9 + R() * 0.3); shrub(V, p[0], S.at(p[0], p[2]), p[2], 0.6 + R() * 0.25, col(0x2f4a22), 40 + k); }
    for (const u of [2.9, 0.2]) { const p = F.W.P(u, 0, 0.9); shrub(V, p[0], S.at(p[0], p[2]), p[2], 0.72, col(0x2c4a25), 70 + u * 10, 2.3); }
  }
  // lobby (glazed west face) + canopy + pier
  {
    const Fw = frame([-1331, 1200], [-1331, 1189]);
    const gw = { u0: 0, u1: 11, v0: Y(0), v1: Y(4.7) };
    // context: the 7-bay sash is split around the door bay (u 4.71..6.29) so the doors can open: 3 bays either side, a
    // transom light over the doors in LG, the door glass below it in GD (same bar layout as before from outside)
    const so = { dep: 0.05, bar: 0.07, fc: SILV, tr: [Y(2.6), Y(3.65)], frame: 0.12 };
    sash(MT, LG, Fw, { ...gw, u1: 4.71 }, { ...so, cols: 3 }); sash(MT, LG, Fw, { ...gw, u0: 6.29 }, { ...so, cols: 3 });
    sash(MT, LG, Fw, { ...gw, u0: 4.71, u1: 6.29, v0: Y(2.5) }, { ...so, cols: 1, tr: [Y(3.65)] });
    qn(GD, Fw.P(4.71, Y(0), -0.05), Fw.P(6.29, Y(0), -0.05), Fw.P(6.29, Y(2.5), -0.05), Fw.P(4.71, Y(2.5), -0.05), Fw.N, null);
    wbox(V, Fw, 0, 11, YB, Y(0.02), -0.2, 0.02, CONC, {});
    // door pair in the 4th bay
    const d0 = 4.71, d1 = 6.29;
    for (const u of [d0 + 0.04, d1 - 0.04]) wbox(MT, Fw, u - 0.04, u + 0.04, Y(0), Y(2.45), -0.03, 0.03, SILV, {});
    for (const u of [(d0 + d1) / 2 - 0.03, (d0 + d1) / 2 + 0.03]) wbox(DL, Fw, u - 0.04, u + 0.04, Y(0), Y(2.4), -0.03, 0.03, SILV, {}); // context: leaf stiles in DL
    wbox(MT, Fw, d0, d1, Y(2.4), Y(2.5), -0.03, 0.03, SILV, {});
    for (const s of [-1, 1]) wbox(DL, Fw, (d0 + d1) / 2 + s * 0.18 - 0.02, (d0 + d1) / 2 + s * 0.18 + 0.02, Y(0.9), Y(1.6), 0.03, 0.08, col(0xdadcdc), {}); // context: pulls in DL
    // canopy x -1333.2..-1326, z 1183..1200.3, y 4.7..5.7
    const c = { x0: -1333.2, z0: 1183, x1: -1326, z1: 1200.3 }, F = sides(c.x0, c.z0, c.x1, c.z1);
    for (const k of ['W', 'N', 'S']) {
      wbox(MT, F[k], k === 'W' ? 0 : 0, F[k].L, Y(4.75), Y(5.75), -0.06, 0, SILV, {});
      for (let u = 2.4; u < F[k].L - 0.3; u += 2.4) wbox(V, F[k], u - 0.012, u + 0.012, Y(4.75), Y(5.75), 0, 0.005, col(0x7d8184), { top: false });
    }
    V.quad([c.x0, Y(5.72), c.z0], [c.x0, Y(5.72), c.z1], [c.x1, Y(5.72), c.z1], [c.x1, Y(5.72), c.z0], col(0x9fa2a3));
    V.quad([c.x0 + 0.06, Y(4.78), c.z0 + 0.06], [c.x1, Y(4.78), c.z0 + 0.06], [c.x1, Y(4.78), c.z1 - 0.06], [c.x0 + 0.06, Y(4.78), c.z1 - 0.06], col(0xdcdad4));
    for (let z = c.z0 + 1.5; z < c.z1 - 0.5; z += 2.6) for (const x of [-1332.1, -1329.7, -1327.4]) LT.box(x, z, 0.16, 0.16, 0, Y(4.765), Y(4.775), col(0xfff6e2), { top: false, bottom: true });
    // pier
    brickBlock(B, MT, -1332.2, 1200, -1329.2, 1203.2, YB, Y(7.2), BRN, { cap: SILV, capH: 0.2, capD: 0.08, top: col(0x9a9c9e) });
  }
  await y();

  // ================= curtain-wall wing =================
  const WG = { x0: -1329.5, z0: 1200, x1: -1287, z1: 1212 };
  const yR = (z) => Y(9.9 + (z - 1200) * 0.22);
  {
    const Fw = frame([WG.x0, WG.z1], [WG.x0, WG.z0]), Fs = frame([WG.x1, WG.z1], [WG.x0, WG.z1]), Fn = frame([WG.x0, WG.z0], [WG.x1, WG.z0]), Fe = frame([WG.x1, WG.z0], [WG.x1, WG.z1]);
    /** glass from yb to a (possibly sloped) top yt(u) on F at depth d, mullions every ~1.5 m, transoms at the given heights */
    const glassUp = (F, u0, u1, yb, yt, d, trs = []) => {
      const n = Math.max(1, Math.round((u1 - u0) / 1.5));
      for (let k = 0; k < n; k++) {
        const a = u0 + ((u1 - u0) * k) / n, b = u0 + ((u1 - u0) * (k + 1)) / n;
        qn(GB2, F.P(a, yb, d), F.P(b, yb, d), F.P(b, yt(b), d), F.P(a, yt(a), d), F.N, null);
        wbox(MT, F, a - 0.035, a + 0.035, yb, Math.max(yb + 0.1, yt(a) - 0.02), d - 0.02, d + 0.08, FRAME, { top: false });
      }
      wbox(MT, F, u1 - 0.035, u1 + 0.035, yb, yt(u1) - 0.02, d - 0.02, d + 0.08, FRAME, { top: false });
      for (const ty of trs) {
        // transom segments only where below the top
        const n2 = 8; for (let k = 0; k < n2; k++) { const a = u0 + ((u1 - u0) * k) / n2, b = u0 + ((u1 - u0) * (k + 1)) / n2; if (Math.min(yt(a), yt(b)) > ty + 0.1) wbox(MT, F, a, b, ty - 0.03, ty + 0.03, d - 0.02, d + 0.07, FRAME, { sides: false }); }
      }
      wbox(MT, F, u0, u1, yb - 0.05, yb + 0.04, d - 0.02, d + 0.1, SILV2, { sides: false });
    };
    /** brick base, blue glass ribbon, proud silver band, recessed upper glass */
    const layered = (F, u0, u1, yt, e0 = 0, e1 = 0, ug0 = u0, ug1 = u1) => {
      brickWall(B, F, u0, u1, YB, Y(2.9), [], BRN, { reveal: 0 });
      wbox(MT, F, u0 - e0 * 0.1, u1 + e1 * 0.1, Y(2.86), Y(2.96), -0.05, 0.08, SILV, {});
      glassUp(F, u0, u1, Y(2.96), () => Y(5.1), -0.1);
      wbox(MT, F, u0 - e0 * 0.3, u1 + e1 * 0.3, Y(5.1), Y(6.4), -0.12, 0.3, SILV2, { bottom: true });
      for (let u = u0 + 2.6; u < u1 - 0.5; u += 2.6) wbox(V, F, u - 0.01, u + 0.01, Y(5.1), Y(6.4), 0.3, 0.305, col(0x8d9194), { top: false });
      glassUp(F, ug0, ug1, Y(6.4), yt, -0.35, [Y(8.0), Y(9.6)]);
    };
    // west face: layers south of the pier, upper glass the full length
    layered(Fw, 0, 8.8, (u) => yR(WG.z1 - u), 1, 0, 0.35, 12);
    // south face: full layering west of the old wing, glass above the old wing roof elsewhere
    layered(Fs, 30.4, Fs.L, () => yR(WG.z1), 0, 1, 30.4, Fs.L - 0.35);
    brickBlock(B, MT, -1317.3, 1211.4, -1316.5, 1212.8, YB, Y(9.6), BRN, { cap: SILV, capD: 0.07 }); // brick pier at the old-wing junction (photo, right edge)
    wbox(MT, Fs, 0, 29.5, Y(8.4), Y(8.62), -0.1, 0.06, SILV, {});
    glassUp(Fs, 0, 29.5, Y(8.62), () => yR(WG.z1), -0.1, [Y(10.4)]);
    // north face above the canopy (west of block A) and the strip above A
    glassUp(Fn, 0, 3.5, Y(5.75), () => yR(WG.z0), -0.05);
    // east face above the east block
    glassUp(Fe, 0, Fe.L, Y(9.15), (u) => yR(WG.z0 + u), 0);
    // roof slab: overhang 2.8 m west, 3 m south
    const x0 = WG.x0 - 2.8, x1 = WG.x1, z0 = WG.z0, z1 = WG.z1 + 3, th = 0.55;
    qn(RB, [x0, yR(z0) + th, z0], [x1, yR(z0) + th, z0], [x1, yR(z1) + th, z1], [x0, yR(z1) + th, z1], [0, 1, 0], LROOF, [[x0 / 1.2, z0 / 1.2], [x1 / 1.2, z0 / 1.2], [x1 / 1.2, z1 / 1.2], [x0 / 1.2, z1 / 1.2]]);
    for (let x = x0, k = 0; x < x1 - 1e-3; x += 3.05, k++) { const xb = Math.min(x1, x + 3.05); qn(V, [x, yR(z0), z0], [xb, yR(z0), z0], [xb, yR(z1), z1], [x, yR(z1), z1], [0, -1, 0], k % 2 ? SOFF : SOFF2); }
    for (const [a, b, n] of [[[x0, z1], [x0, z0], [-1, 0, 0]], [[x1, z1], [x0, z1], [0, 0, 1]], [[x1, z0], [x1, z1], [1, 0, 0]], [[x0, z0], [x1, z0], [0, 0, -1]]]) {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(L / 2.5));
      for (let i = 0; i < k; i++) {
        const p = [a[0] + ((b[0] - a[0]) * i) / k, a[1] + ((b[1] - a[1]) * i) / k], q = [a[0] + ((b[0] - a[0]) * (i + 1)) / k, a[1] + ((b[1] - a[1]) * (i + 1)) / k];
        const o = [n[0] * 0.04, n[2] * 0.04];
        qn(MT, [p[0] + o[0], yR(p[1]) - 0.08, p[1] + o[1]], [q[0] + o[0], yR(q[1]) - 0.08, q[1] + o[1]], [q[0] + o[0], yR(q[1]) + th + 0.06, q[1] + o[1]], [p[0] + o[0], yR(p[1]) + th + 0.06, p[1] + o[1]], n, i % 2 ? SILV : col(0xbcc0c3));
      }
    }
  }
  await y();

  // ================= east block E1, old hangar E2 =================
  {
    const E1 = { x0: -1287, z0: 1175.5, x1: -1272, z1: 1213.3, H: 9.0 }, F = sides(E1.x0, E1.z0, E1.x1, E1.z1);
    const nw = [2, 9].flatMap((u) => [{ u0: u, u1: u + 4, v0: Y(1.0), v1: Y(2.9) }, { u0: u, u1: u + 4, v0: Y(5.2), v1: Y(7.4) }]);
    const ew = []; for (let u = 2; u + 3 < F.E.L - 1; u += 5) ew.push({ u0: u, u1: u + 3, v0: Y(1.0), v1: Y(2.9) }, { u0: u, u1: u + 3, v0: Y(5.2), v1: Y(7.4) });
    brickWall(B, F.N, 0, F.N.L, YB, Y(E1.H), nw, BRA); win(F.N, nw, { cols: 3 });
    brickWall(B, F.E, 0, F.E.L, YB, Y(E1.H), ew, BRA); win(F.E, ew, { cols: 2 });
    brickWall(B, F.S, 0, F.S.L, YB, Y(E1.H), [], BRA);
    brickWall(B, F.W, 0, 1.5, YB, Y(E1.H), [], BRA); brickWall(B, F.W, 36.3, F.W.L, YB, Y(E1.H), [], BRA);
    for (const k of ['N', 'E', 'S', 'W']) wbox(MT, F[k], -0.08, F[k].L + 0.08, Y(E1.H), Y(E1.H + 0.2), -0.3, 0.07, SILV, {});
    for (const k of ['N', 'E']) wbox(V, F[k], -0.05, F[k].L + 0.05, YB, Y(0.35), -0.02, 0.05, CONC, {});
    roofTop(E1.x0, E1.z0, E1.x1, E1.z1, Y(E1.H + 0.08));
    for (const [x, z, a, b] of [[-1283, 1205.5, 1.6, 2.2], [-1278, 1205.5, 1.6, 2.2], [-1276, 1186, 1.2, 0.8], [-1276, 1194, 1.2, 0.8], [-1282, 1182, 1.0, 0.7]]) rtu(x, z, Y(E1.H + 0.08), a, b);
  }
  {
    const E2 = { x0: -1287, z0: 1213.3, x1: -1275.2, z1: 1249.4, eave: 7.4, ridge: 8.8, xr: -1281.1 }, F = sides(E2.x0, E2.z0, E2.x1, E2.z1);
    const ew = []; for (let u = 2.2; u + 2.6 < F.E.L - 1; u += 4.6) ew.push({ u0: u, u1: u + 2.6, v0: Y(1.2), v1: Y(6.2) });
    brickWall(B, F.E, 0, F.E.L, YB, Y(E2.eave), ew, BRO);
    for (const w of ew) { sash(MT, GL, F.E, w, { dep: 0.18, bar: 0.035, fc: STEEL, cols: 4, tr: [1.8, 2.4, 3.0, 3.6, 4.2, 4.8, 5.4].map(Y) }); wbox(V, F.E, w.u0 - 0.08, w.u1 + 0.08, w.v0 - 0.15, w.v0, -0.05, 0.08, CONC, {}); }
    brickWall(B, F.W, 0, 4.0, YB, Y(E2.eave), [], BRO);
    // south gable: ribbed infill door with a man door, brick around, gable triangle
    const Fs = F.S, door = { u0: 0.8, u1: 11.0, v0: Y(0), v1: Y(6.0) }, man = { u0: 8.4, u1: 9.4, v0: Y(0), v1: Y(2.2) };
    brickWall(B, Fs, 0, Fs.L, YB, Y(E2.eave), [door], BRO, { reveal: 0.25 });
    ribWall(Fs, door.u0, door.u1, door.v0, door.v1, CREAM, [man], -0.2);
    wbox(V, Fs, man.u0, man.u1, man.v0, man.v1, -0.26, -0.24, col(0x8a8f92), { sides: false, top: false });
    wbox(V, Fs, door.u0, door.u1, Y(6.0), Y(6.25), -0.25, 0.05, CONC, {});
    const um = Fs.L - (E2.xr - E2.x0); // ridge position along u (S face u runs east -> west)
    const gt = [Fs.P(-0.05, Y(E2.eave), 0), Fs.P(Fs.L + 0.05, Y(E2.eave), 0), Fs.P(um, Y(E2.ridge), 0)];
    qn(B, gt[0], gt[1], gt[2], gt[2], Fs.N, BRO, [[-0.05 * BRICK_U, Y(E2.eave) * BRICK_V], [(Fs.L + 0.05) * BRICK_U, Y(E2.eave) * BRICK_V], [um * BRICK_U, Y(E2.ridge) * BRICK_V], [um * BRICK_U, Y(E2.ridge) * BRICK_V]]);
    // metal roof, ridge along z, 0.3 m overhang
    const ov = 0.3, ye = Y(E2.eave) - (ov * (E2.ridge - E2.eave)) / 5.9, yr = Y(E2.ridge) + 0.05;
    for (const [xe, n] of [[E2.x0 - ov, [-0.25, 1, 0]], [E2.x1 + ov, [0.25, 1, 0]]]) {
      const sl = Math.hypot(xe - E2.xr, yr - ye);
      qn(RB, [xe, ye, E2.z0], [xe, ye, E2.z1 + ov], [E2.xr, yr, E2.z1 + ov], [E2.xr, yr, E2.z0], n, col(0x9b9d9c), [[0, 0], [(E2.z1 + ov - E2.z0) / 1.2, 0], [(E2.z1 + ov - E2.z0) / 1.2, sl / 1.2], [0, sl / 1.2]]);
    }
    MT.tube([E2.xr, yr + 0.05, E2.z0], [E2.xr, yr + 0.05, E2.z1 + ov], 0.1, 4, col(0x8a8c8b));
    wbox(V, F.E, -0.05, F.E.L + 0.05, YB, Y(0.4), -0.02, 0.05, CONC, {});
  }
  await y();

  // ================= old wing O + bay + beacon =================
  const O = { x0: -1316.5, z0: 1212.2, x1: -1287, z1: 1245.8, H: 8.4 };
  {
    const F = sides(O.x0, O.z0, O.x1, O.z1);
    const sStrips = [3.2, 7.6, 21.0, 25.2].map((u) => ({ u0: u, u1: u + 1.6, v0: Y(1.4), v1: Y(6.6) }));
    const wStrips = []; for (let k = 0; k < 6; k++) { const u = 2.2 + 5.5 * k; wStrips.push({ u0: u, u1: u + 1.6, v0: Y(1.4), v1: Y(6.6) }); }
    brickWall(B, F.S, 0, 12, YB, Y(O.H), sStrips, BRO, { reveal: 0.18 });
    brickWall(B, F.S, 18.5, F.S.L, YB, Y(O.H), sStrips, BRO, { reveal: 0.18 });
    brickWall(B, F.W, 0, F.W.L, YB, Y(O.H), wStrips, BRO, { reveal: 0.18 });
    for (const [Fr, list] of [[F.S, sStrips], [F.W, wStrips]]) for (const s of list) {
      gblock(Fr, s.u0, s.u1, s.v0, s.v1, -0.17);
      wbox(V, Fr, s.u0 - 0.06, s.u1 + 0.06, s.v0 - 0.14, s.v0, -0.05, 0.06, CONC, {}); // stone sill
      wbox(B, Fr, s.u0 - 0.1, s.u1 + 0.1, s.v1, s.v1 + 0.22, 0, 0.03, BRO, { s: 0.55 }); // soldier course
    }
    for (const k of ['S', 'W']) {
      wbox(V, F[k], -0.05, F[k].L + 0.05, YB, Y(0.5), -0.02, 0.06, CONC, {});
      wbox(V, F[k], -0.1, F[k].L + 0.1, Y(O.H), Y(O.H + 0.22), -0.3, 0.08, DKC, {});
    }
    roofTop(O.x0, O.z0, O.x1, O.z1, Y(O.H + 0.06), col(0x3c3d3f));
    rtu(-1293, 1218, Y(O.H + 0.06), 1.0, 0.8); rtu(-1310, 1230, Y(O.H + 0.06), 0.9, 0.7);
    // AIAA plaque, downspout, window AC + concrete AC box at the west end
    wbox(V, F.S, 1.0, 1.8, Y(1.45), Y(2.05), 0, 0.03, col(0x2c2a26), {}); signQ(F.S, 1.0, 1.8, Y(1.45), Y(2.05), 0.032, atlasUV(520, 300, 160, 120));
    MT.tube(F.S.P(19.8, Y(0.3), 0.12), F.S.P(19.8, Y(O.H + 0.1), 0.12), 0.06, 6, col(0xc8c8c4));
    wbox(V, F.S, 21.1, 21.8, Y(1.42), Y(1.85), -0.17, 0.25, col(0xe8e8e4), {});
    wbox(V, F.S, 21.4, 25.0, YB, Y(1.1), 0, 1.4, col(0xc7c3b8), { s: 0.55 });
    for (let k = 0; k < 4; k++) wbox(V, F.S, 22.0, 24.4, Y(0.35 + k * 0.16), Y(0.42 + k * 0.16), 1.4, 1.43, col(0x8e8b84), { top: false });
  }
  {
    const Bay = { x0: -1305.5, z0: O.z1, x1: -1299, z1: 1247.4, H: 8.8 }, F = sides(Bay.x0, Bay.z0, Bay.x1, Bay.z1), Fs = F.S;
    const rec = { u0: 1.6, u1: 4.9, v0: Y(0.12), v1: Y(7.8) };
    brickWall(B, Fs, 0, Fs.L, YB, Y(Bay.H), [rec], BRO, { reveal: 0.3 });
    brickWall(B, F.E, 0, F.E.L, YB, Y(Bay.H), [], BRO); brickWall(B, F.W, 0, F.W.L, YB, Y(Bay.H), [], BRO);
    const gbk = { u0: 1.7, u1: 4.8, v0: Y(3.7), v1: Y(7.6) }, dr = { u0: 2.3, u1: 4.2, v0: Y(0.15), v1: Y(2.45) };
    brickWall(B, Fs, rec.u0, rec.u1, rec.v0, rec.v1, [gbk, dr], BRO, { d: -0.3, reveal: 0.1 });
    gblock(Fs, gbk.u0, gbk.u1, gbk.v0, gbk.v1, -0.38, [2, 0.25]); // context: 8 x 7.5 panes
    wbox(V, Fs, gbk.u0, gbk.u1, gbk.v1, gbk.v1 + 0.06, -0.4, -0.3, col(0x2a2826), {});
    for (const [a, b] of [[dr.u0, (dr.u0 + dr.u1) / 2], [(dr.u0 + dr.u1) / 2, dr.u1]]) {
      wbox(V, Fs, a + 0.01, b - 0.01, dr.v0, dr.v1, -0.42, -0.37, col(0x1b1c1e), { sides: false, top: false });
      qn(GL, Fs.P(a + 0.22, Y(1.1), -0.365), Fs.P(a + 0.42, Y(1.1), -0.365), Fs.P(a + 0.42, Y(2.0), -0.365), Fs.P(a + 0.22, Y(2.0), -0.365), Fs.N, null);
    }
    wbox(V, Fs, dr.u0 - 0.06, dr.u1 + 0.06, dr.v1, dr.v1 + 0.08, -0.4, -0.28, col(0x1b1c1e), {});
    // bronze sign box over the door
    wbox(V, Fs, 1.75, 4.75, Y(2.6), Y(3.45), -0.3, 0.12, col(0x4a3b2c), { bottom: true });
    signQ(Fs, 1.75, 4.75, Y(2.6), Y(3.45), 0.125, atlasUV(0, 300, 512, 145));
    wbox(V, Fs, 5.05, 5.65, Y(1.55), Y(1.9), 0, 0.03, col(0x1f3f7a), {}); signQ(Fs, 5.05, 5.65, Y(1.55), Y(1.9), 0.032, atlasUV(700, 300, 160, 93));
    for (const u of [1.15, 5.35]) { wbox(V, Fs, u - 0.08, u + 0.08, Y(3.05), Y(3.3), 0, 0.12, col(0x3b3326), {}); LT.box(Fs.P(u, 0, 0.125)[0], Fs.P(u, 0, 0.125)[2], 0.05, 0.05, 0, Y(3.1), Y(3.2), col(0xfff1cf)); }
    MT.tube(Fs.P(4.95, Y(0.1), 0.06), Fs.P(4.95, Y(2.5), 0.06), 0.02, 4, col(0x2a2a2a));
    MT.tube(Fs.P(1.45, Y(0.0), 0.5), Fs.P(1.45, Y(1.3), 0.5), 0.04, 6, col(0x2a2a2a)); wbox(V, Fs, 1.25, 1.65, Y(1.05), Y(1.35), 0.42, 0.52, col(0xd0cfc8), {});
    wbox(V, Fs, -0.05, Fs.L + 0.05, YB, Y(0.5), -0.02, 0.06, CONC, {});
    for (const k of ['S', 'E', 'W']) wbox(V, F[k], -0.1, F[k].L + 0.1, Y(Bay.H), Y(Bay.H + 0.22), -0.3, 0.08, DKC, {});
    roofTop(Bay.x0, Bay.z0 - 0.3, Bay.x1, Bay.z1, Y(Bay.H + 0.06), col(0x3c3d3f));
  }
  // rotating beacon on its lattice tower (old-wing roof)
  const beaconHead = new Group();
  {
    const [bx, bz] = BEACON, y0 = Y(O.H + 0.06), Ht = 14, n = 7, hw = (t) => 1.6 - 1.1 * t;
    const leg = (i, t) => { const sx = i === 0 || i === 3 ? -1 : 1, sz = i < 2 ? -1 : 1, w = hw(t); return [bx + sx * w, y0 + Ht * t, bz + sz * w]; };
    V.box(bx, bz, 1.9, 1.9, 0, y0 - 0.05, y0 + 0.25, CONC);
    for (let i = 0; i < 4; i++) MT.tube(leg(i, 0), leg(i, 1), 0.06, 5, GALV);
    for (let k = 0; k < n; k++) {
      const t0 = k / n, t1 = (k + 1) / n;
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; MT.tube(leg(i, t0), leg(j, t1), 0.025, 3, GALV); MT.tube(leg(j, t0), leg(i, t1), 0.025, 3, GALV); MT.tube(leg(i, t1), leg(j, t1), 0.03, 3, GALV); }
    }
    const yt = y0 + Ht, w = hw(1) + 0.35;
    V.box(bx, bz, w, w, 0, yt, yt + 0.12, col(0x8f9395), { bottom: true });
    for (let i = 0; i < 4; i++) { const a = [[-w, -w], [w, -w], [w, w], [-w, w]][i], b = [[-w, -w], [w, -w], [w, w], [-w, w]][(i + 1) % 4]; MT.tube([bx + a[0], yt + 0.12, bz + a[1]], [bx + a[0], yt + 1.1, bz + a[1]], 0.025, 4, GALV); MT.tube([bx + a[0], yt + 1.1, bz + a[1]], [bx + b[0], yt + 1.1, bz + b[1]], 0.025, 4, GALV); MT.tube([bx + a[0], yt + 0.6, bz + a[1]], [bx + b[0], yt + 0.6, bz + b[1]], 0.018, 3, GALV); }
    MT.tube([bx - 0.9, yt + 0.12, bz + 0.9], [bx - 0.9, yt + 3.2, bz + 0.9], 0.03, 4, GALV); LT.box(bx - 0.9, bz + 0.9, 0.08, 0.08, 0, yt + 3.2, yt + 3.36, col(0xff2a1a)); // obstruction light mast
    V.cyl(bx, bz, 0.3, yt + 0.12, yt + 0.7, 8, col(0x55595c));
    const hm = new MeshStandardMaterial({ color: 0x3a3d40, roughness: 0.5, metalness: 0.4 });
    const head = new Mesh(new CylinderGeometry(0.45, 0.45, 0.7, 14), hm); head.position.y = 0.35; beaconHead.add(head);
    for (const [ang, c] of [[0, 0x40ff70], [Math.PI, 0xfffbe8]]) { const ln = new Mesh(new CylinderGeometry(0.32, 0.32, 0.06, 14).rotateZ(Math.PI / 2), new MeshBasicMaterial({ color: c })); ln.position.set(Math.cos(ang) * 0.46, 0.35, Math.sin(ang) * 0.46); ln.rotation.y = -ang; beaconHead.add(ln); }
    beaconHead.position.set(bx, yt + 0.7, bz);
  }
  await y();

  // ================= Building 51 (west, tan brick, L-shaped) =================
  {
    const b0 = footing(T, h, B51).base + 0.05, H = 4.8, FR = polyFrames(B51);
    FR.forEach((F, i) => {
      const holes = []; const n = Math.floor((F.L - 1.5) / 3.6);
      for (let k = 0; k < n; k++) { const u = 0.75 + ((F.L - 1.5) * (k + 0.5)) / n; holes.push({ u0: u - 0.7, u1: u + 0.7, v0: b0 + 0.9, v1: b0 + 2.3 }); }
      const isN = Math.abs(F.L - 23.7) < 0.6 && F.N[2] < -0.5;
      if (isN) { const m = holes.length >> 1; holes.splice(m, 1, { u0: F.L / 2 - 0.9, u1: F.L / 2 + 0.9, v0: b0, v1: b0 + 2.3, door: true }); }
      brickWall(B, F, 0, F.L, b0 - 0.8, b0 + H, holes, BR51);
      for (const o of holes) {
        if (o.door) { sash(MT, GL, F, o, { dep: 0.15, bar: 0.06, fc: col(0x7a6a55), cols: 2 }); wbox(V, F, o.u0 - 1, o.u1 + 1, b0 + 2.6, b0 + 2.75, 0, 1.6, col(0xd6d2c8), { bottom: true }); }
        else { sash(MT, GL, F, o, { dep: 0.14, bar: 0.04, fc: col(0x7a6a55), cols: 2, tr: [o.v0 + 0.95] }); wbox(V, F, o.u0 - 0.06, o.u1 + 0.06, o.v0 - 0.1, o.v0, -0.04, 0.06, CONC, {}); }
      }
      wbox(V, F, -0.08, F.L + 0.08, b0 + H, b0 + H + 0.2, -0.28, 0.06, col(0x8f8c86), {});
      void i;
    });
    const tri = ShapeUtils.triangulateShape(B51.map(([x, z]) => new Vector2(x, z)), []);
    for (const [a, b, c] of tri) { const P = (k) => [B51[k][0], b0 + H + 0.05, B51[k][1]]; const p = P(a), q = P(b), r = P(c); const ny = (q[2] - p[2]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[2] - p[2]); if (ny >= 0) V.tri(p, q, r, col(0x5a5c5e)); else V.tri(p, r, q, col(0x5a5c5e)); }
    rtu(-1364, 1206, b0 + H + 0.05, 1.0, 0.8); rtu(-1380, 1203, b0 + H + 0.05, 0.9, 0.7);
  }
  await y();

  // ================= metal hangars east (OSM 301915052 / 301915053) =================
  const hangar = (q, eave, rise, barrel, doors) => {
    const b0 = footing(T, h, quadOf(q)).base + 0.05;
    const N = frame(q.A, q.D), Sf = frame(q.C, q.B), E = frame(q.D, q.C), W = frame(q.B, q.A);
    const ht = (s) => (barrel ? rise * 4 * s * (1 - s) : rise * (1 - Math.abs(2 * s - 1))); // s across N(0)->S(1)
    const pt = (a, s) => { const n = [q.A[0] + (q.D[0] - q.A[0]) * a, q.A[1] + (q.D[1] - q.A[1]) * a], sp = [q.B[0] + (q.C[0] - q.B[0]) * a, q.B[1] + (q.C[1] - q.B[1]) * a]; return [n[0] + (sp[0] - n[0]) * s, n[1] + (sp[1] - n[1]) * s]; };
    // walls: block wainscot + ribbed cladding
    for (const F of [N, Sf, E, W]) { wbox(V, F, -0.05, F.L + 0.05, b0 - 0.8, b0 + 1.2, -0.05, 0.06, BLOCK, {}); }
    const nh = doors.N || [];
    ribWall(N, 0, N.L, b0 + 1.2, b0 + eave, CREAM, nh);
    for (const o of nh) sash(MT, GL, N, o, { dep: 0.12, bar: 0.05, fc: FRAME, cols: Math.max(1, Math.round((o.u1 - o.u0) / 1.6)) });
    const sh = (doors.S || []).map((u) => ({ u0: u, u1: u + doors.w, v0: b0 + 1.2, v1: b0 + doors.h }));
    ribWall(Sf, 0, Sf.L, b0 + 1.2, b0 + eave, CREAM, sh);
    for (const o of sh) {
      ribWall(Sf, o.u0, o.u1, b0, o.v1, col(0xd9dbd8), [], 0.12);
      for (let u = o.u0 + doors.w / 4; u < o.u1 - 0.5; u += doors.w / 4) wbox(V, Sf, u - 0.03, u + 0.03, b0, o.v1, 0.12, 0.15, col(0x8e9294), { top: false });
      wbox(MT, Sf, o.u0 - 0.6, o.u1 + 0.6, o.v1, o.v1 + 0.45, 0, 0.35, col(0x9a9c9c), { bottom: true });
    }
    // gable ends (arched / pitched): wall to the eave then a fan of trapezoids
    for (const [F, rev] of [[E, false], [W, true]]) {
      const holes = doors.E && F === E ? doors.E : [];
      ribWall(F, 0, F.L, b0 + 1.2, b0 + eave, CREAM, holes);
      const k = barrel ? 12 : 2;
      for (let i = 0; i < k; i++) {
        const u0 = (F.L * i) / k, u1 = (F.L * (i + 1)) / k, s0 = rev ? 1 - u0 / F.L : u0 / F.L, s1 = rev ? 1 - u1 / F.L : u1 / F.L;
        const y0 = b0 + eave, ya = y0 + ht(s0), yb = y0 + ht(s1);
        qn(RB, F.P(u0, y0, 0), F.P(u1, y0, 0), F.P(u1, yb, 0), F.P(u0, ya, 0), F.N, CREAM, [[u0 / 1.2, y0 / 1.2], [u1 / 1.2, y0 / 1.2], [u1 / 1.2, yb / 1.2], [u0 / 1.2, ya / 1.2]]);
      }
    }
    // roof strips (E-W) across N->S, 0.4 m overhang at the eaves
    const k = barrel ? 12 : 2, ov = 0.4 / Math.max(1, Math.hypot(q.B[0] - q.A[0], q.B[1] - q.A[1]));
    for (let i = 0; i < k; i++) {
      const s0 = i / k, s1 = (i + 1) / k, e0 = i === 0 ? -ov : 0, e1 = i === k - 1 ? ov : 0;
      const yy = (s) => b0 + eave + ht(Math.max(0, Math.min(1, s))) + 0.08 - (s < 0 || s > 1 ? 0.12 : 0);
      const a0 = pt(-0.004, s0 + e0), b1 = pt(1.004, s0 + e0), c1 = pt(1.004, s1 + e1), d0 = pt(-0.004, s1 + e1);
      const L0 = Math.hypot(q.D[0] - q.A[0], q.D[1] - q.A[1]), sw = Math.hypot(q.B[0] - q.A[0], q.B[1] - q.A[1]);
      qn(RB, [a0[0], yy(s0 + e0), a0[1]], [b1[0], yy(s0 + e0), b1[1]], [c1[0], yy(s1 + e1), c1[1]], [d0[0], yy(s1 + e1), d0[1]], [0, 1, 0], col(0xb3b6b8), [[0, (s0 + e0) * sw / 1.2], [L0 / 1.2, (s0 + e0) * sw / 1.2], [L0 / 1.2, (s1 + e1) * sw / 1.2], [0, (s1 + e1) * sw / 1.2]]);
    }
    for (const F of [N, Sf]) wbox(MT, F, -0.1, F.L + 0.1, b0 + eave - 0.25, b0 + eave + 0.05, 0, 0.4, col(0xd2d3d0), { bottom: true });
    for (const F of [E, W]) wbox(MT, F, -0.4, F.L + 0.4, b0 + 1.15, b0 + 1.25, 0, 0.05, col(0xa8aaa8), {});
    return { b0, N, Sf, E, W };
  };
  {
    // 301915052: big barrel-roof hangar, office strip on the north, three sliding doors on the apron side
    const nwin = []; for (let u = 4; u < 34; u += 3.2) nwin.push({ u0: u, u1: u + 2.4, v0: 0, v1: 0 });
    const b0 = footing(T, h, quadOf(H52)).base + 0.05;
    for (const o of nwin) { o.v0 = b0 + 2.4; o.v1 = b0 + 3.8; }
    const ent = { u0: 36, u1: 39.6, v0: b0 + 0.02, v1: b0 + 3.0 };
    const hh = hangar(H52, 8.2, 3.6, true, { N: [...nwin, ent, ...nwin.map((o) => ({ ...o, u0: o.u0 + 38, u1: o.u1 + 38 }))].filter((o) => o.u1 < 77), S: [3.2, 28.4, 53.6], w: 22, h: 7 });
    wbox(MT, hh.N, ent.u0 - 1.2, ent.u1 + 1.2, b0 + 3.2, b0 + 3.5, 0, 2.6, col(0xb9bcbe), { bottom: true });
    for (const u of [ent.u0 - 1, ent.u1 + 1]) MT.tube(hh.N.P(u, b0, 2.4), hh.N.P(u, b0 + 3.2, 2.4), 0.06, 6, col(0x8a8c8e));
  }
  {
    const b0 = footing(T, h, quadOf(H53)).base + 0.05;
    const hh = hangar(H53, 4.6, 1.2, false, { S: [5.5], w: 9, h: 4.0, N: [{ u0: 3, u1: 4.8, v0: b0 + 1.4, v1: b0 + 2.4 }, { u0: 14, u1: 15.8, v0: b0 + 1.4, v1: b0 + 2.4 }] });
    for (let k = 1; k < 12; k++) wbox(V, hh.Sf, 5.5, 14.5, b0 + (k * 4.0) / 12 - 0.015, b0 + (k * 4.0) / 12 + 0.015, 0.15, 0.17, col(0xa0a3a3), { sides: false });
  }
  await y();

  // ================= ground: plaza, walks, lots, fence =================
  drapeRect(GR, S, -1346, 1185, -1331.4, 1203, 0.1, PCONC, 3);
  drapeRect(GR, S, -1331.4, 1203.2, -1329.6, 1206, 0.1, PCONC, 3); // context: clipped at the wing's west wall (it ran through the atrium floor)
  drapeRect(GR, S, -1316.5, 1245.8, -1287, 1249, 0.1, PCONC, 3);
  drapeRect(GR, S, -1330, 1176, -1326, 1177, 0.1, PCONC, 3);
  drapeRect(GR, S, -1392, 1170.6, -1342, 1186, 0.07, ASPH, 3);
  drapeRect(GR, S, -1388, 1186, -1346, 1196.3, 0.07, ASPH, 3);
  drapeRect(GR, S, -1269, 1174, -1174, 1195, 0.07, ASPH, 3);
  for (const [x0, x1] of [[-1383, -1379], [-1351, -1347]]) { drapeRect(GR, S, x0, 1172, x1, 1184, 0.22, GRASS, 2); for (const [a, b] of [[[x0, 1172], [x1, 1172]], [[x1, 1184], [x0, 1184]], [[x1, 1172], [x1, 1184]], [[x0, 1184], [x0, 1172]]]) curb(V, S, a, b, 0.05, 0.24, CONC); }
  curb(V, S, [-1346, 1185], [-1346, 1203], 0.05, 0.14, CONC);
  const R = rng(57), cars = [];
  const park = (list, p) => { for (const s of list) if (R() < p) cars.push({ ...s, c: CAR_COLOURS[(R() * CAR_COLOURS.length) | 0], suv: R() < 0.45, flip: R() < 0.2 }); };
  park(stallRow(PT, S, [-1378.5, 1176.4], [1, 0], 10, 2.6, 5.2, 1, 0.09), 0.6);
  park(stallRow(PT, S, [-1378.5, 1176.4], [1, 0], 10, 2.6, 5.2, -1, 0.09), 0.5);
  park(stallRow(PT, S, [-1385, 1190.4], [1, 0], 12, 2.6, 5.2, 1, 0.09), 0.55);
  park(stallRow(PT, S, [-1262, 1180], [1, 0], 28, 2.75, 5.4, -1, 0.09), 0.5);
  park(stallRow(PT, S, [-1262, 1189], [1, 0], 24, 2.75, 5.4, 1, 0.09), 0.45);
  for (const suv of [false, true]) {
    const list = cars.filter((c) => c.suv === suv).map((c) => ({ p: [c.x, S.at(c.x, c.z) + 0.08, c.z], yaw: c.yaw + (c.flip ? Math.PI : 0), c: c.c }));
    if (list.length) group.add(instances(carGeometry(suv), M.vc, list, { colors: true, cast: true }));
  }
  for (const x of [-1240, -1215, -1190]) lotLight(V, x, S.at(x, 1184.5), 1184.5, 9, Math.PI / 2, true);
  for (const x of [-1365]) lotLight(V, x, S.at(x, 1176.4), 1176.4, 9, Math.PI / 2, true);
  fenceRun(FN, V, S, [[-1332.2, 1201.6], [-1344, 1201.6], [-1344, 1206]], 2.5);
  // mulch bed + boxwoods along the plaza side of the airside fence (entrance photo)
  drapeRect(GR, S, -1343.8, 1200.2, -1332.4, 1201.5, 0.13, col(0x4a3426), 2);
  { const R2 = rng(91); for (let x = -1343.2; x < -1332.8; x += 1.05 + R2() * 0.3) shrub(V, x, S.at(x, 1200.85) + 0.1, 1200.85 + (R2() - 0.5) * 0.25, 0.4 + R2() * 0.1, col(0x41602e), 200 + x); }
  await y();

  // ================= far LOD =================
  const FAR = new GB(), fb = (x0, z0, x1, z1, y1, c, y0 = YB) => FAR.box((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, 0, y0, y1, c);
  fb(A.x0, A.z0, A.x1, A.z1, Y(9.8), col(0xb07a66)); fb(-1331.5, 1177, -1326, 1189, Y(6.4), col(0xb07a66)); fb(-1331, 1189, -1326, 1200, Y(4.7), col(0x46606c));
  fb(-1333.2, 1183, -1326, 1200.3, Y(5.75), col(0xc0c3c5), Y(4.75));
  fb(WG.x0, WG.z0, WG.x1, WG.z1, Y(11), col(0x3d6f8f)); fb(WG.x0 - 2.8, WG.z0, WG.x1, WG.z1 + 3, Y(12.6), col(0xb9bbbb), Y(11.4));
  fb(-1287, 1175.5, -1272, 1213.3, Y(9.2), col(0xb07a66)); fb(-1287, 1213.3, -1275.2, 1249.4, Y(8.0), col(0x93705f)); fb(O.x0, O.z0, O.x1, O.z1, Y(8.6), col(0x93705f));
  FAR.box(BEACON[0], BEACON[1], 0.7, 0.7, 0, Y(8.4), Y(23), col(0x8d9193));
  { const xs = B51.map((p) => p[0]), zs = B51.map((p) => p[1]); fb(Math.min(...xs), 1199.8, Math.max(...xs), Math.max(...zs), Y(4.9), col(0xb8a284)); fb(Math.min(...xs), Math.min(...zs), -1376.2, 1200, Y(4.9), col(0xb8a284)); }
  for (const [q, e, r] of [[H52, 8.2, 3.6], [H53, 4.6, 1.2]]) {
    const xs = quadOf(q).map((p) => p[0]), zs = quadOf(q).map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    fb(x0, z0, x1, z1, Y(e), col(0xd8d5cc)); fb(x0, z0 + (z1 - z0) * 0.2, x1, z1 - (z1 - z0) * 0.2, Y(e + r * 0.85), col(0xa9acae), Y(e));
  }
  const far = FAR.mesh(M.vc, { cast: false }); far.visible = false;

  // ================= assemble =================
  const near = new Group(); near.name = ID + '-near';
  const add = (gb, mat, o) => { if (gb.n) { const m = gb.mesh(mat, o); near.add(m); return m; } }; // context: returns the mesh
  add(B, M.brick); add(V, M.vc); add(MT, M.met); add(GL, M.glass, { cast: false }); const sashOut = add(GK, gbMat, { cast: false });
  // context: lobby and curtain-wall glazing look into the interior: parallax while it is hidden, clear while it shows;
  // the door bay glass and leaves go while it shows (the interior draws the pair open)
  const blueHid = add(GB2, blueGlass, { cast: false }), lobbyHid = add(LG, lobbyGlass, { cast: false });
  const blueShow = new Mesh(blueHid.geometry, int.glassBlue), lobbyShow = new Mesh(lobbyHid.geometry, int.glass);
  blueShow.name = ID + '-wing-clear-glass'; lobbyShow.name = ID + '-lobby-clear-glass'; blueShow.visible = lobbyShow.visible = false; near.add(blueShow, lobbyShow);
  const doorGlass = add(GD, lobbyGlass, { cast: false }), doorLeaves = add(DL, M.met);
  add(RB, ribMat); add(SG, signMat, { cast: false }); add(GR, M.ground, { cast: false }); add(PT, M.paint, { cast: false }); add(FN, M.fence, { cast: false }); add(LT, litMat, { cast: false });
  group.children.filter((c) => c.isInstancedMesh).forEach((c) => near.add(c));
  near.add(beaconHead);
  group.add(near, far);
  const C = lod.centre;
  group.add(pump((cam) => { const d = Math.hypot(cam.position.x - C[0], cam.position.z - C[1]); const n = d < 300; if (near.visible !== n) { near.visible = n; far.visible = !n; } }));

  const sum = (o) => { let t = 0; o.traverse((m) => { if (m.isMesh && m.geometry.attributes.position) t += ((m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3) * (m.isInstancedMesh ? m.count : 1); }); return Math.round(t); };
  const stats = { tris: sum(near), trisFar: sum(far), draws: near.children.length, cars: cars.length };
  // context: the lobby, glass-link (WG) and old-hangar (O) footprint prisms are now the interior's shell (world y: walls
  // from below the falling terrain to the roofs, door gaps, lintels, roof slabs; lib/niswonger-interior.js) plus its own
  // colliders (floors, furniture, aircraft); `covers` keeps the three footprints covered for street furniture
  const solids = [
    rect(SBk.x0, SBk.z0, SBk.x1, SBk.z1), rect(A.x0, A.z0, A.x1, A.z1), rect(-1332.2, 1200, -1329.2, 1203.2),
    rect(-1287, 1175.5, -1272, 1213.3), rect(-1287, 1213.3, -1275.2, 1249.4), rect(-1305.5, 1245.8, -1299, 1247.4), B51, quadOf(H52), quadOf(H53),
    ...int.shell, ...int.solids,
  ];
  let night = false; onTodLook((n) => { night = n; }); // context
  const update = (t) => {
    if (sashOut) sashOut.visible = !(night && int.isShown()); // context: at night near by, the lit bay shows through its own sash
    beaconHead.rotation.y = -t * ((Math.PI * 2) / 5); // 12 rpm
    int.update(); const s = int.isShown(); // context: glazing swap while the interior shows
    if (lobbyShow.visible !== s) { lobbyShow.visible = blueShow.visible = s; lobbyHid.visible = blueHid.visible = !s; doorGlass.visible = doorLeaves.visible = !s; }
  };
  return {
    id: ID, group, solids, replaces: lod.replaces, stats, terrainAware: true, clear: CLEAR, update, view: { x: -1355, z: 1212, yaw: -1.12 },
    covers: [rect(-1331.1, 1189, -1326, 1200), rect(WG.x0, WG.z0, WG.x1, WG.z1), rect(O.x0, O.z0, O.x1, O.z1)], // context: shell footprints
    boxes: int.boxes, interiorBoxes: int.interiorBoxes, lights: int.lights, navOpen: int.navOpen, interior: int.interior, noGrass: int.noGrass, // context
  };
}
