// R. B. Wetherill Laboratory of Chemistry: lazy interior (academic-core alt team, interiors phase, 6 Dec 2026).
// Frame: createInterior origin [XC, ZP] (the pavilion's front face at the centre door), yaw pi: local +z runs into the building
// (world north), local +x is world west (the viewer's left facing in), y 0 = the landing / door level (world LAND 2.0).
// Behind the centre door of the limestone pavilion:
//   Leighty Commons (x -11..11, z 0.55..14, ceiling 6.4): beige tile, an atrium (|x| < 7) under the caffeine-molecule
//     sculpture (glowing N, O, H atoms on dark hubs, hung on cables) with pendants, tables and lime chairs; dark red marble piers
//     at x +-7 carry bulkheads down to lowered ceilings either side.
//     West: the Catalyst Cafe (teal walls, wood-slat ceiling, a counter with a return, a mosaic backsplash, steel machines, a
//     chalkboard menu, pendants), a teal partition with the logo, then a study counter with stools and element posters.
//     East: the department display wall (dot-network graphic, neon "Shaping the Future Through Chemistry", two kiosks) and the
//     Nobel niche (busts of Herbert C. Brown and Ei-ichi Negishi on grey pedestals, banners, backlit fluted and mosaic strips).
//     North: a mezzanine (visual only) over a bench nook, the two doors of Room 200 (WTHR 200) either side.
//   Room 200 lecture hall (z 14.25..31, ceiling 7.4): a stage with a demonstration bench, sink, document camera and lectern,
//     the projection screen between whiteboards, a periodic table and an acoustic panel; twelve carpeted tiers (0.26 m risers,
//     half steps in three aisles), 352 tablet-arm seats in two banks, Mondrian-pattern acoustic panels, linear ceiling strips.
// Reference: reference/alt/wetherill/interior (i01 the lecture hall, Purdue / Wikimedia CC BY 3.0; i11-i16 Leighty Commons,
// chem.purdue.edu, needs-clearance): the commons layout, sculpture, cafe, display wall, niche and the hall's seating and
// panels follow those photos; dimensions are inferred from the shell. Canvas textures are generated in code (nothing to
// photograph at this scale: tiles, slats, mosaic, signage, the periodic table). Deterministic. Sliced: wetherillPlan is a
// generator that yields between rooms (runPlan), and the materials are lazy (interior.warm paints the canvases ahead of the build).
import { std } from './common.js';
import { T, cv, ctex, hasDOM } from './g3-southwest-kit.js';

/** plan constants (local; y from the landing level) */
export const WTI = {
  X: 11.0, XW: 11.2, FZ: 0.55, NZ0: 14.0, NZ1: 14.25, HZ1: 31.0, CC: 6.4, HC: 7.4,
  AX: 7, LW: 3.4, LE: 3.6, MZ: 3.6, MS: 3.3, MZ0: 11.5,
  T0: 19.0, TR: 1.0, RISE: 0.26, ROWS: 12, BX0: 0.75, BX1: 9.55, NSEAT: 16, PITCH: 0.55,
  DOOR_HW: 0.8, DOOR_TOP: 2.38, D200: 9.4, D200W: 1.8, D200H: 2.3,
};

const rect = (x0, z0, x1, z1) => [[Math.min(x0, x1), Math.min(z0, z1)], [Math.max(x0, x1), Math.min(z0, z1)], [Math.max(x0, x1), Math.max(z0, z1)], [Math.min(x0, x1), Math.max(z0, z1)]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const rng = (s) => () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);

// ---- canvas textures (generated) ----
function aoTexture() { // contact shadow ramp: dark at v = 0, clear at v = 1
  const c = cv(4, 64), g = c.getContext('2d'), gr = g.createLinearGradient(0, 64, 0, 0);
  gr.addColorStop(0, 'rgba(18,18,22,0.42)'); gr.addColorStop(0.35, 'rgba(18,18,22,0.16)'); gr.addColorStop(1, 'rgba(18,18,22,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 64);
  const t = ctex(c); t.wrapS = t.wrapT = 1001;
  return t;
}
function exitTexture() {
  const c = cv(128, 54), g = c.getContext('2d');
  g.fillStyle = '#120808'; g.fillRect(0, 0, 128, 54);
  g.strokeStyle = '#7a1010'; g.lineWidth = 3; g.strokeRect(3, 3, 122, 48);
  g.fillStyle = '#ff2a1e'; g.font = 'bold 34px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('EXIT', 64, 29);
  return ctex(c);
}
function tileTexture() { // 0.6 m beige porcelain tiles, 4 x 4 per 2.4 m repeat, grout lines
  const c = cv(256, 256), g = c.getContext('2d'), r = rng(41);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    const v = r(), x = i * 64, y = j * 64;
    g.fillStyle = v < 0.4 ? '#d9cfbe' : v < 0.8 ? '#d3c8b6' : '#dcd3c3'; g.fillRect(x, y, 64, 64);
    for (let k = 0; k < 60; k++) { g.fillStyle = `rgba(${r() < 0.5 ? '160,148,128' : '236,230,218'},0.18)`; g.fillRect(x + r() * 64, y + r() * 64, 1 + r() * 2, 1 + r() * 2); }
  }
  g.fillStyle = '#a99e8c'; for (let k = 0; k <= 4; k++) { g.fillRect(k * 64 - 1, 0, 2, 256); g.fillRect(0, k * 64 - 1, 256, 2); }
  return ctex(c);
}
function slatTexture() { // wood-slat ceiling: 10 slats per 1.6 m, dark reveals between
  const c = cv(256, 64), g = c.getContext('2d'), r = rng(43);
  for (let i = 0; i < 10; i++) {
    const x = i * 25.6, v = r(), gr = g.createLinearGradient(x, 0, x + 25.6, 0);
    gr.addColorStop(0, v < 0.5 ? '#b98a58' : '#c4955f'); gr.addColorStop(0.5, v < 0.5 ? '#c99a64' : '#d0a26c'); gr.addColorStop(1, '#a87a4a');
    g.fillStyle = gr; g.fillRect(x, 0, 25.6, 64);
    g.fillStyle = 'rgba(90,60,30,0.25)'; for (let k = 0; k < 6; k++) g.fillRect(x + 2 + r() * 20, 0, 1, 64);
    g.fillStyle = '#2a2018'; g.fillRect(x + 21.5, 0, 4.1, 64);
  }
  return ctex(c);
}
function mosaicTexture() { // glass mosaic: 16 x 16 tiles per 0.8 m in teal, green and white
  const c = cv(128, 128), g = c.getContext('2d'), r = rng(47), P = ['#2f8f9a', '#3aa6a0', '#7cc4b8', '#e8efe9', '#9cc83c', '#1f6f7a', '#cfe3dc'];
  g.fillStyle = '#c8c4bc'; g.fillRect(0, 0, 128, 128);
  for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { g.fillStyle = P[Math.floor(r() * P.length)]; g.fillRect(i * 8 + 1, j * 8 + 1, 6.4, 6.4); }
  return ctex(c);
}
function fluteTexture() { // backlit fluted glass: four flutes, bright centres
  const c = cv(64, 8), g = c.getContext('2d');
  for (let i = 0; i < 4; i++) { const gr = g.createLinearGradient(i * 16, 0, i * 16 + 16, 0); gr.addColorStop(0, '#7a776e'); gr.addColorStop(0.5, '#fbf6ea'); gr.addColorStop(1, '#7a776e'); g.fillStyle = gr; g.fillRect(i * 16, 0, 16, 8); }
  return ctex(c);
}
// atom colours: C (dark hub), N (green), O (pink), H (cyan); uv u = (k + 0.5) / 4
function glowTexture() {
  const c = cv(64, 16), g = c.getContext('2d');
  ['#30343a', '#46d06a', '#ff5aa8', '#5ae0ff'].forEach((col, k) => { g.fillStyle = col; g.fillRect(k * 16, 0, 16, 16); g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(k * 16 + 4, 3, 5, 4); });
  return ctex(c);
}
function displayTexture() { // department display: a dot network on navy, the department name
  const c = cv(1024, 432), g = c.getContext('2d'), r = rng(53);
  const gr = g.createLinearGradient(0, 0, 1024, 432); gr.addColorStop(0, '#102038'); gr.addColorStop(1, '#16304e'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 432);
  const N = [], P = ['#2fb6c0', '#9cc83c', '#cfb991', '#f2f2f2', '#3a8fd8'];
  for (let i = 0; i < 70; i++) N.push([380 + r() * 630, 20 + r() * 392, 4 + r() * 18, P[Math.floor(r() * P.length)]]);
  g.lineWidth = 2;
  for (let i = 0; i < N.length; i++) for (let j = i + 1; j < N.length; j++) { const d = Math.hypot(N[i][0] - N[j][0], N[i][1] - N[j][1]); if (d < 95) { g.strokeStyle = `rgba(160,200,230,${(0.35 * (1 - d / 95)).toFixed(3)})`; g.beginPath(); g.moveTo(N[i][0], N[i][1]); g.lineTo(N[j][0], N[j][1]); g.stroke(); } }
  for (const [x, y, rr, col] of N) { g.fillStyle = col; g.globalAlpha = 0.85; g.beginPath(); g.arc(x, y, rr, 0, 7); g.fill(); g.globalAlpha = 1; g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.arc(x - rr * 0.3, y - rr * 0.3, rr * 0.35, 0, 7); g.fill(); }
  g.fillStyle = '#cfb991'; g.fillRect(40, 120, 8, 190);
  g.fillStyle = '#ffffff'; g.font = 'bold 54px Arial, Helvetica, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.fillText('DEPARTMENT', 66, 175); g.fillText('OF CHEMISTRY', 66, 235);
  g.fillStyle = '#cfb991'; g.font = 'bold 30px Arial, Helvetica, sans-serif'; g.fillText('PURDUE UNIVERSITY', 66, 290);
  return ctex(c);
}
function neonTexture() { // neon script on a clear ground
  const c = cv(1024, 64), g = c.getContext('2d');
  g.clearRect(0, 0, 1024, 64);
  g.font = 'italic 600 40px "Trebuchet MS", "Segoe Script", Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = 'rgba(90,224,255,0.95)'; g.shadowBlur = 12; g.fillStyle = '#e8fbff';
  g.fillText('Shaping the Future Through Chemistry', 512, 34); g.shadowBlur = 4; g.fillText('Shaping the Future Through Chemistry', 512, 34);
  const t = ctex(c); t.wrapS = t.wrapT = 1001; return t;
}
function acousticTexture() { // four Mondrian-pattern compositions, one per quadrant
  const c = cv(256, 256), g = c.getContext('2d');
  const comp = [
    [[0, 0, 70, 80, '#c8302a'], [70, 0, 58, 40, '#f2efe6'], [70, 40, 58, 88, '#f2efe6'], [0, 80, 40, 48, '#24489a'], [40, 80, 30, 48, '#f2efe6'], [100, 96, 28, 32, '#f0c43a']],
    [[0, 0, 40, 50, '#f2efe6'], [40, 0, 88, 50, '#24489a'], [0, 50, 90, 78, '#f2efe6'], [90, 50, 38, 40, '#f0c43a'], [90, 90, 38, 38, '#f2efe6'], [0, 100, 30, 28, '#c8302a']],
    [[0, 0, 128, 30, '#f2efe6'], [0, 30, 50, 98, '#f0c43a'], [50, 30, 78, 60, '#f2efe6'], [50, 90, 40, 38, '#c8302a'], [90, 90, 38, 38, '#f2efe6'], [100, 0, 28, 30, '#24489a']],
    [[0, 0, 60, 60, '#f2efe6'], [60, 0, 68, 60, '#c8302a'], [0, 60, 30, 68, '#24489a'], [30, 60, 98, 68, '#f2efe6'], [96, 98, 32, 30, '#f0c43a'], [0, 0, 20, 20, '#f2efe6']],
  ];
  comp.forEach((rs, q) => {
    const ox = (q % 2) * 128, oy = Math.floor(q / 2) * 128;
    for (const [x, y, w, h, col] of rs) { g.fillStyle = col; g.fillRect(ox + x, oy + y, w, h); }
    g.fillStyle = '#18181a';
    for (const [x, y, w, h] of rs) { g.fillRect(ox + x, oy + y, w, 4); g.fillRect(ox + x, oy + y, 4, h); }
    g.fillRect(ox, oy + 124, 128, 4); g.fillRect(ox + 124, oy, 4, 128);
  });
  return ctex(c);
}
function screenTexture() { // the lecture slide on the projection screen
  const c = cv(512, 288), g = c.getContext('2d');
  g.fillStyle = '#f6f4ee'; g.fillRect(0, 0, 512, 288);
  g.fillStyle = '#1a1a1a'; g.fillRect(0, 0, 512, 46); g.fillStyle = '#cfb991'; g.fillRect(0, 46, 512, 5);
  g.fillStyle = '#ffffff'; g.font = 'bold 22px Arial, Helvetica, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('CHM 11500  General Chemistry', 18, 24);
  g.fillStyle = '#1e2a3a'; g.font = 'bold 20px Arial, Helvetica, sans-serif'; g.fillText('Covalent bonding and Lewis structures', 18, 80);
  g.fillStyle = '#3a4250'; g.font = '15px Arial, Helvetica, sans-serif';
  ['• Count the valence electrons', '• Connect atoms with single bonds', '• Complete the octets', '• Use multiple bonds if needed', '• Check the formal charges'].forEach((t, i) => g.fillText(t, 26, 118 + i * 30));
  g.strokeStyle = '#1e2a3a'; g.lineWidth = 3; g.beginPath();
  for (let k = 0; k <= 6; k++) { const a = Math.PI / 2 + (k * Math.PI) / 3, x = 400 + Math.cos(a) * 52, y = 170 - Math.sin(a) * 52; if (k) g.lineTo(x, y); else g.moveTo(x, y); }
  g.stroke(); g.beginPath(); g.arc(400, 170, 30, 0, 7); g.stroke();
  g.fillStyle = '#9a9c9e'; g.font = '12px Arial, Helvetica, sans-serif'; g.fillText('Purdue University  ·  Department of Chemistry', 18, 272);
  return ctex(c);
}

// one 1024 x 1024 atlas for the printed things (one draw)
const AT = 1024;
export const WT_ATLAS = {
  periodic: [0, 0, 512, 300],
  menu: [512, 0, 512, 256],
  logo: [512, 256, 512, 128],
  banner: (k) => [k * 192, 320, 192, 448],
  poster: (i) => [384 + i * 128, 400, 128, 160],
  sign200: [384, 576, 320, 56],
  plaque: [384, 640, 320, 120],
  board: [704, 576, 320, 184],
  kiosk: [0, 776, 192, 128],
};
const EL = 'H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og'.split(' ');
// standard long-form layout: [row (0..6 periods, 8..9 the f-block), column 0..17]
function elPos(z) {
  if (z === 1) return [0, 0]; if (z === 2) return [0, 17];
  if (z <= 10) return [1, z <= 4 ? z - 3 : z - 5 + 12];
  if (z <= 18) return [2, z <= 12 ? z - 11 : z - 13 + 12];
  if (z <= 36) return [3, z - 19];
  if (z <= 54) return [4, z - 37];
  const p = z <= 86 ? 5 : 6, b = p === 5 ? 55 : 87;
  if (z < b + 2) return [p, z - b];
  if (z <= b + 16) return [p === 5 ? 8 : 9, 2 + (z - b - 2)];
  return [p, 3 + (z - b - 17)];
}
function atlasTexture() {
  const c = cv(AT, AT), g = c.getContext('2d');
  g.fillStyle = '#2a2e34'; g.fillRect(0, 0, AT, AT);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // ---- periodic table ----
  { const [x, y, w, h] = WT_ATLAS.periodic;
    g.fillStyle = '#f4f2ec'; g.fillRect(x, y, w, h);
    g.fillStyle = '#1e2a3a'; g.font = 'bold 15px Arial, Helvetica, sans-serif'; g.fillText('PERIODIC TABLE OF THE ELEMENTS', x + w / 2, y + 14);
    const cw = (w - 16) / 18, ch = 26, oy = y + 28;
    const col = (zz, cc, rr) => (zz === 1 ? '#e2e2e2' : rr >= 8 ? '#f0c6d8' : cc === 0 ? '#ec8a76' : cc === 1 ? '#f2b46e' : cc <= 11 ? '#f2d77a' : cc === 16 ? '#8fc3ec' : cc === 17 ? '#c9a6e8' : '#a6d88e');
    for (let zz = 1; zz <= 118; zz++) {
      const [rr, cc] = elPos(zz), px = x + 8 + cc * cw, py = oy + rr * ch - (rr >= 8 ? 4 : 0);
      g.fillStyle = col(zz, cc, rr); g.fillRect(px + 0.8, py + 0.8, cw - 1.6, ch - 1.6);
      g.fillStyle = '#1a1a1a'; g.font = 'bold 11px Arial, Helvetica, sans-serif'; g.fillText(EL[zz - 1], px + cw / 2, py + ch / 2 + 3);
      g.font = '6px Arial, Helvetica, sans-serif'; g.fillText(String(zz), px + cw / 2, py + 6);
    }
  }
  // ---- chalkboard menu in an oak frame ----
  { const [x, y, w, h] = WT_ATLAS.menu;
    g.fillStyle = '#7a5434'; g.fillRect(x, y, w, h); g.fillStyle = '#1f2a28'; g.fillRect(x + 10, y + 10, w - 20, h - 20);
    g.fillStyle = 'rgba(255,255,255,0.04)'; for (let k = 0; k < 40; k++) g.fillRect(x + 12 + ((k * 97) % (w - 30)), y + 14 + ((k * 53) % (h - 30)), 30, 2);
    g.fillStyle = '#f2efe6'; g.font = 'bold 34px Georgia, "Times New Roman", serif'; g.fillText('CATALYST CAFÉ', x + w / 2, y + 42);
    g.fillStyle = '#9cc83c'; g.fillRect(x + 140, y + 66, w - 280, 3);
    g.font = '20px Georgia, "Times New Roman", serif'; g.textAlign = 'left';
    const L = ['COFFEE', 'ESPRESSO', 'LATTE', 'CAPPUCCINO', 'CHAI', 'HOT TEA'], R = ['BAGELS', 'MUFFINS', 'SCONES', 'SANDWICHES', 'SALADS', 'FRUIT'];
    g.fillStyle = '#f2efe6'; L.forEach((t, i) => g.fillText(t, x + 50, y + 98 + i * 25)); R.forEach((t, i) => g.fillText(t, x + 290, y + 98 + i * 25));
    g.textAlign = 'center'; }
  // ---- logo on teal ----
  { const [x, y, w, h] = WT_ATLAS.logo;
    g.fillStyle = '#2f8f9a'; g.fillRect(x, y, w, h);
    g.strokeStyle = '#f2f2f2'; g.lineWidth = 6; g.beginPath();
    for (let k = 0; k <= 6; k++) { const a = Math.PI / 6 + (k * Math.PI) / 3, px = x + 70 + Math.cos(a) * 38, py = y + 64 + Math.sin(a) * 38; if (k) g.lineTo(px, py); else g.moveTo(px, py); }
    g.stroke(); g.fillStyle = '#9cc83c'; g.beginPath(); g.arc(x + 70, y + 64, 12, 0, 7); g.fill();
    g.fillStyle = '#ffffff'; g.font = 'bold 58px Arial, Helvetica, sans-serif'; g.textAlign = 'left'; g.fillText('CATALYST', x + 130, y + 58);
    g.font = 'bold 24px Arial, Helvetica, sans-serif'; g.fillStyle = '#d8f0ec'; g.fillText('C  A  F  É', x + 134, y + 102); g.textAlign = 'center'; }
  // ---- Nobel banners: black with an old-gold band ----
  [['HERBERT C.', 'BROWN', '1979'], ['EI-ICHI', 'NEGISHI', '2010']].forEach(([a, b, yr], k) => {
    const [x, y, w, h] = WT_ATLAS.banner(k);
    g.fillStyle = '#141414'; g.fillRect(x, y, w, h); g.fillStyle = '#cfb991'; g.fillRect(x, y + 18, w, 6); g.fillRect(x, y + h - 24, w, 6);
    g.fillStyle = '#f2efe6'; g.font = 'bold 20px Georgia, "Times New Roman", serif'; g.fillText(a, x + w / 2, y + 62); g.font = 'bold 30px Georgia, "Times New Roman", serif'; g.fillText(b, x + w / 2, y + 94);
    g.fillStyle = '#cfb991'; g.font = 'bold 15px Arial, Helvetica, sans-serif'; g.fillText('NOBEL PRIZE', x + w / 2, y + 134); g.fillText('IN CHEMISTRY', x + w / 2, y + 154);
    g.font = 'bold 40px Georgia, "Times New Roman", serif'; g.fillText(yr, x + w / 2, y + 198);
    // a sketch of the chemistry: a borane (Brown) / a palladium cross-coupling cycle (Negishi)
    g.strokeStyle = '#cfb991'; g.lineWidth = 3; const cx = x + w / 2, cy = y + 300;
    if (k === 0) { g.beginPath(); g.moveTo(cx - 50, cy - 30); g.lineTo(cx, cy); g.lineTo(cx + 50, cy - 30); g.moveTo(cx, cy); g.lineTo(cx, cy + 55); g.stroke(); g.fillStyle = '#f2efe6'; g.font = 'bold 26px Arial, Helvetica, sans-serif'; g.fillText('B', cx, cy); g.font = 'bold 18px Arial, Helvetica, sans-serif'; g.fillText('H', cx - 58, cy - 36); g.fillText('H', cx + 58, cy - 36); g.fillText('H', cx, cy + 66); }
    else { g.beginPath(); g.arc(cx, cy, 52, 0.3, Math.PI * 2 - 0.3); g.stroke(); g.fillStyle = '#f2efe6'; g.font = 'bold 26px Arial, Helvetica, sans-serif'; g.fillText('Pd', cx, cy); g.font = 'bold 14px Arial, Helvetica, sans-serif'; g.fillText('R–X', cx - 70, cy - 46); g.fillText('R–R′', cx + 66, cy + 52); g.fillText('Zn', cx + 70, cy - 40); }
    g.fillStyle = '#9a9c9e'; g.font = '13px Arial, Helvetica, sans-serif'; g.fillText('PURDUE CHEMISTRY', x + w / 2, y + h - 48);
  });
  // ---- element posters ----
  [[6, 'C', 'Carbon', '12.011', '#2a3a4a'], [7, 'N', 'Nitrogen', '14.007', '#2e6a3a'], [8, 'O', 'Oxygen', '15.999', '#8a2a4a'], [26, 'Fe', 'Iron', '55.845', '#6a3a2a'], [79, 'Au', 'Gold', '196.97', '#7a6020']].forEach(([zz, s, n, m, col], i) => {
    const [x, y, w, h] = WT_ATLAS.poster(i);
    g.fillStyle = '#f2efe6'; g.fillRect(x, y, w, h); g.fillStyle = col; g.fillRect(x + 6, y + 6, w - 12, h - 12);
    g.fillStyle = '#ffffff'; g.font = 'bold 18px Arial, Helvetica, sans-serif'; g.textAlign = 'left'; g.fillText(String(zz), x + 14, y + 22); g.textAlign = 'center';
    g.font = 'bold 64px Arial, Helvetica, sans-serif'; g.fillText(s, x + w / 2, y + 78);
    g.font = '16px Arial, Helvetica, sans-serif'; g.fillText(n, x + w / 2, y + 122); g.font = '13px Arial, Helvetica, sans-serif'; g.fillText(m, x + w / 2, y + 142);
  });
  // ---- door sign ----
  { const [x, y, w, h] = WT_ATLAS.sign200;
    g.fillStyle = '#2c3036'; g.fillRect(x, y, w, h); g.fillStyle = '#cfb991'; g.fillRect(x + 6, y + 6, 4, h - 12);
    g.fillStyle = '#ffffff'; g.font = 'bold 28px Arial, Helvetica, sans-serif'; g.textAlign = 'left'; g.fillText('WTHR 200', x + 22, y + h / 2 + 1);
    g.font = '18px Arial, Helvetica, sans-serif'; g.fillStyle = '#c8ccd2'; g.fillText('LECTURE HALL', x + 180, y + h / 2 + 1); g.textAlign = 'center'; }
  // ---- bronze plaque ----
  { const [x, y, w, h] = WT_ATLAS.plaque, gr = g.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, '#8d6c3c'); gr.addColorStop(1, '#4f3a1f'); g.fillStyle = gr; g.fillRect(x, y, w, h);
    g.strokeStyle = '#c9a868'; g.lineWidth = 3; g.strokeRect(x + 5, y + 5, w - 10, h - 10);
    const L = (t, yy, px) => { g.font = `600 ${px}px Georgia, "Times New Roman", serif`; g.fillStyle = '#3a2a14'; g.fillText(t, x + w / 2 + 1, yy + 1); g.fillStyle = '#ecd298'; g.fillText(t, x + w / 2, yy); };
    L('LEIGHTY COMMONS', y + 34, 24); g.fillStyle = '#c9a868'; g.fillRect(x + 60, y + 52, w - 120, 2);
    L('R. B. WETHERILL LABORATORY OF CHEMISTRY', y + 74, 13); L('DEPARTMENT OF CHEMISTRY  ·  PURDUE UNIVERSITY', y + 96, 11); }
  // ---- whiteboard: half-erased marker ----
  { const [x, y, w, h] = WT_ATLAS.board;
    g.fillStyle = '#f7f7f4'; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(120,130,150,0.08)'; for (let k = 0; k < 8; k++) g.fillRect(x + 20 + k * 34, y + 30 + (k % 3) * 40, 60, 24);
    g.textAlign = 'left'; g.font = '20px "Comic Sans MS", "Marker Felt", Arial, sans-serif';
    g.fillStyle = '#1f3c8a'; g.fillText('PV = nRT', x + 18, y + 34); g.fillStyle = '#b02a2a'; g.fillText('ΔG = ΔH − TΔS', x + 150, y + 34);
    g.fillStyle = '#222'; g.fillText('K = [C][D] / [A][B]', x + 18, y + 84); g.fillStyle = '#1f6a3a'; g.fillText('pH = −log[H⁺]', x + 18, y + 134);
    g.textAlign = 'center'; }
  // ---- kiosk screen ----
  { const [x, y, w, h] = WT_ATLAS.kiosk;
    g.fillStyle = '#13233a'; g.fillRect(x, y, w, h); g.fillStyle = '#cfb991'; g.fillRect(x, y, w, 18);
    g.fillStyle = '#13233a'; g.font = 'bold 12px Arial, Helvetica, sans-serif'; g.fillText('PURDUE CHEMISTRY', x + w / 2, y + 10);
    g.fillStyle = '#ffffff'; g.font = 'bold 16px Arial, Helvetica, sans-serif'; g.fillText('RESEARCH', x + w / 2, y + 48); g.fillText('SPOTLIGHT', x + w / 2, y + 68);
    const r = rng(61); for (let k = 0; k < 9; k++) { g.fillStyle = ['#2fb6c0', '#9cc83c', '#f2f2f2'][k % 3]; g.beginPath(); g.arc(x + 20 + r() * 150, y + 90 + r() * 28, 3 + r() * 5, 0, 7); g.fill(); } }
  return ctex(c);
}

const lazyMats = (defs) => { const o = {}, c = {}; for (const k of Object.keys(defs)) Object.defineProperty(o, k, { enumerable: true, get: () => (c[k] ??= defs[k]()) }); return o; };
const POFF = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
/** interior materials (lazy: each property builds its material and canvas on first read, so interior.warm can slice them) */
export function wetherillInteriorMats() {
  const m = (color, roughness = 0.85, o = {}) => { const s = std({ color, roughness, ...o }); s.userData.interior = true; s.userData.lampLit = true; return s; };
  const mapped = (s, t, rx, ry = rx) => { if (t) { s.map = t; t.repeat.set(rx, ry); } return s; };
  const emi = (color, i) => m(0xffffff, 0.5, { emissive: color, emissiveIntensity: i });
  const canvas = (fn, base, rough, ei = 0, rx = 1, ry = 1, o = {}) => {
    const t = hasDOM ? fn() : null;
    const s = m(t ? 0xffffff : base, rough, { ...o, ...(ei > 0 ? (t ? { emissive: 0xffffff, emissiveIntensity: ei, emissiveMap: t } : { emissive: base, emissiveIntensity: 0.5 }) : {}) });
    if (t) { s.map = t; t.repeat.set(rx, ry); }
    return s;
  };
  return lazyMats({
    tile: () => canvas(tileTexture, 0xd6ccba, 0.45, 0, 1 / 2.4, 1 / 2.4, { envMapIntensity: 0.5 }),
    tileB: () => m(0x5d5a55, 0.5, POFF),
    // plaster: almost no probe (the lawn and sky in front of the pavilion tinted walls and ceilings green), warm self-light
    wall: () => m(0xebe5da, 0.9, { emissive: 0xfff2e2, emissiveIntensity: 0.09, envMapIntensity: 0.06 }),
    teal: () => m(0x2f8f9a, 0.8, { envMapIntensity: 0.4 }),
    ceil: () => m(0xf2eee6, 0.92, { emissive: 0xfff2e2, emissiveIntensity: 0.16, envMapIntensity: 0.05 }),
    slat: () => canvas(slatTexture, 0xbf9060, 0.7, 0, 1 / 1.6, 1),
    marbleR: () => mapped(m(0x6e3a36, 0.3), T('hifi/univ/marble.jpg'), 1, 1 / 1.2),
    steel: () => m(0xb8bcc0, 0.35, { metalness: 0.7 }),
    day: () => emi(0xdfe6ea, 0.72),
    dark: () => m(0x1e2226, 0.6),
    glow: () => canvas(glowTexture, 0x46d06a, 0.4, 1.6),
    bronze: () => m(0x6a4a2a, 0.4, { metalness: 0.65 }),
    grey: () => m(0x9a9c9e, 0.75),
    counterTop: () => m(0xeceae4, 0.35),
    mosaic: () => canvas(mosaicTexture, 0x3aa6a0, 0.3, 0, 1 / 0.8, 1 / 0.8),
    flute: () => canvas(fluteTexture, 0xf4efe2, 0.4, 0.25, 1 / 0.3, 1),
    display: () => canvas(displayTexture, 0x16304e, 0.6, 0.35),
    neon: () => { const t = hasDOM ? neonTexture() : null; const s = m(0xffffff, 0.5, { transparent: true, depthWrite: false, emissive: 0xffffff, emissiveIntensity: 1.4, ...POFF }); if (t) { s.map = t; s.emissiveMap = t; } else s.opacity = 0; return s; },
    atlas: () => canvas(atlasTexture, 0x2a2e34, 0.6, 0.14),
    counter: () => m(0x2c3a40, 0.55),
    upholster: () => m(0x2a8290, 0.9),
    chair: () => m(0x9cc83c, 0.6),
    oak: () => mapped(m(0xc89a5c, 0.5), T('hifi/univ/oak.jpg'), 1 / 1.2),
    trim: () => m(0x3a4250, 0.6),
    aoS: () => (() => { const s = m(0xffffff, 1, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }); const t = hasDOM ? aoTexture() : null; if (t) s.map = t; else s.opacity = 0.2; return s; })(),
    exit: () => canvas(exitTexture, 0x3a0806, 0.6, 1.4),
    shade: () => emi(0xffe6c4, 1.3),
    lightS: () => emi(0xfff6e8, 1.5),
    acoustic: () => canvas(acousticTexture, 0xf2efe6, 0.9, 0.05, 1, 1, { envMapIntensity: 0.1 }),
    carpet: () => m(0x4a5260, 0.95),
    seat: () => m(0x2e3440, 0.85),
    screen: () => canvas(screenTexture, 0xf6f4ee, 0.7, 0.85),
  });
}

/**
 * The whole interior on kit K (createInterior with origin [XC, ZP], yaw pi, baseY = LAND). dry: colliders, lights, nav only
 * (the eager pass in wetherill.js); otherwise geometry only (the lazy build). A generator: it yields between rooms (runPlan).
 */
export function* wetherillPlan(K, dry = false) {
  const { X, XW, FZ, NZ0, NZ1, HZ1, CC, HC, AX, LW, LE, MZ, MS, MZ0, T0, TR, RISE, ROWS, BX0, BX1, NSEAT, PITCH } = WTI;
  const B = (k) => K.buf(k);
  const qn = (k, a, b, c, d, n, uvs) => {
    if (dry) return;
    const Bf = B(k);
    if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bf.q(a, b, c, d, 1, 1, uvs);
    else Bf.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]]);
  };
  const tn = (k, a, b, c, n, ua = [a[0], a[2]], ub = [b[0], b[2]], uc = [c[0], c[2]]) => {
    if (dry) return;
    const Bf = B(k);
    if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bf.tri(a, b, c, ua, ub, uc); else Bf.tri(a, c, b, ua, uc, ub);
  };
  const bx = (k, x0, y0, z0, x1, y1, z1) => { if (!dry) K.box(B(k), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)); };
  const fl = (k, x0, z0, x1, z1, y = 0) => qn(k, [x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], [0, 1, 0], [[x0, z0], [x0, z1], [x1, z1], [x1, z0]]);
  const ce = (k, x0, z0, x1, z1, y) => qn(k, [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, -1, 0], [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
  const pan = (k, cx, cy, cz, w, h, n, uv = [[0, 0], [1, 0], [1, 1], [0, 1]]) => {
    const r = [n[2], 0, -n[0]], hw = w / 2, hh = h / 2, P = (a, b) => [cx + r[0] * a, cy + b, cz + r[2] * a];
    qn(k, P(-hw, -hh), P(hw, -hh), P(hw, hh), P(-hw, hh), n, uv);
  };
  const cellUV = ([x, y, cw, chh]) => { const u0 = x / AT, u1 = (x + cw) / AT, v1 = 1 - y / AT, v0 = 1 - (y + chh) / AT; return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; };
  const cell = (cx, cy, cz, w, h, n, c) => pan('atlas', cx, cy, cz, w, h, n, cellUV(c));
  // contact darkening (aoS ramp, dark at the junction)
  const ao = (p0, p1, n, y, dir, h, off = 0.012, fw = 0) => {
    if (dry) return;
    const A = [p0[0] + n[0] * off, y, p0[1] + n[1] * off], Bp = [p1[0] + n[0] * off, y, p1[1] + n[1] * off], up = (p, d) => [p[0], p[1] + d, p[2]];
    if (h > 0) qn('aoS', A, Bp, up(Bp, dir * h), up(A, dir * h), [n[0], 0, n[1]], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    if (fw > 0) {
      const yy = y + dir * 0.004, out = (p) => [p[0] + n[0] * fw, yy, p[2] + n[1] * fw];
      const a2 = [A[0], yy, A[2]], b2 = [Bp[0], yy, Bp[2]];
      qn('aoS', a2, b2, out(b2), out(a2), [0, dir, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    }
  };
  // box against an axis-aligned wall face: p0..p1 along the face, n ([x, z]) into the room, from off to off + dep, y0..y1
  const onWall = (k, p0, p1, n, y0, y1, dep, off = 0) => {
    const a = off, b = off + dep;
    bx(k, Math.min(p0[0], p1[0]) + Math.min(n[0] * a, n[0] * b), y0, Math.min(p0[1], p1[1]) + Math.min(n[1] * a, n[1] * b),
      Math.max(p0[0], p1[0]) + Math.max(n[0] * a, n[0] * b), y1, Math.max(p0[1], p1[1]) + Math.max(n[1] * a, n[1] * b));
  };
  const runs = (a, b, cuts = []) => {
    const ax = Math.abs(a[0] - b[0]) > Math.abs(a[1] - b[1]) ? 0 : 1, lo = Math.min(a[ax], b[ax]), hi = Math.max(a[ax], b[ax]), out = [];
    let at = lo;
    for (const [c0, c1] of [...cuts].sort((p, q) => p[0] - q[0])) { if (c0 > at + 0.02) out.push([at, Math.min(c0, hi)]); at = Math.max(at, c1); }
    if (hi > at + 0.02) out.push([at, hi]);
    return out.map(([s0, s1]) => (ax === 0 ? [[s0, a[1]], [s1, a[1]]] : [[a[0], s0], [a[0], s1]]));
  };
  // n-gon prism (vertical), sides + optional caps
  const prism = (k, cx, cz, r, n, y0, y1, o = {}) => {
    if (dry) return;
    const P = (i, y) => { const a = ((i % n) / n) * Math.PI * 2 + Math.PI / n; return [cx + Math.sin(a) * r, y, cz + Math.cos(a) * r]; };
    for (let i = 0; i < n; i++) {
      const am = ((i + 0.5) / n) * Math.PI * 2 + Math.PI / n, s0 = (i / n) * Math.PI * 2 * r, s1 = ((i + 1) / n) * Math.PI * 2 * r;
      if (o.sides !== false) qn(k, P(i, y0), P(i + 1, y0), P(i + 1, y1), P(i, y1), [Math.sin(am), 0, Math.cos(am)], [[s0, y0], [s1, y0], [s1, y1], [s0, y1]]);
      if (o.top !== false) tn(k, [cx, y1, cz], P(i, y1), P(i + 1, y1), [0, 1, 0]);
      if (o.bot !== false) tn(k, [cx, y0, cz], P(i, y0), P(i + 1, y0), [0, -1, 0]);
    }
  };
  // ellipsoid (uv sphere), optional constant uv (an atlas colour cell)
  const orb = (k, cx, cy, cz, rx, ry, rz, uvc = null, seg = 10, rings = 6) => {
    if (dry) return;
    const P = (i, j) => { const th = (j / rings) * Math.PI, ph = (i / seg) * Math.PI * 2; return [cx + Math.sin(th) * Math.cos(ph) * rx, cy + Math.cos(th) * ry, cz + Math.sin(th) * Math.sin(ph) * rz]; };
    const UV = (i, j) => uvc || [i / seg, 1 - j / rings];
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) {
      const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1), mid = [(a[0] + c[0]) / 2 - cx, (a[1] + c[1]) / 2 - cy, (a[2] + c[2]) / 2 - cz];
      if (j > 0) tn(k, a, b, c, mid, UV(i, j), UV(i + 1, j), UV(i + 1, j + 1));
      if (j < rings - 1) tn(k, a, c, d, mid, UV(i, j), UV(i + 1, j + 1), UV(i, j + 1));
    }
  };
  const exitSign = (cx, cy, cz, n) => {
    const t = [-n[1], n[0]];
    onWall('trim', [cx - t[0] * 0.33, cz - t[1] * 0.33], [cx + t[0] * 0.33, cz + t[1] * 0.33], n, cy - 0.15, cy + 0.15, 0.04);
    pan('exit', cx + n[0] * 0.045, cy, cz + n[1] * 0.045, 0.6, 0.25, [n[0], 0, n[1]]);
  };
  // lime café chair facing yaw (0 = facing local +z)
  const chair = (x, z, yaw, y0 = 0) => {
    if (dry) return;
    const c = Math.cos(yaw), s = Math.sin(yaw), P = (u, v) => [x + u * c + v * s, z - u * s + v * c];
    const at = (u, v, w, d, ya, yb, k) => { const p = P(u, v); K.box(B(k), p[0], y0 + (ya + yb) / 2, p[1], w, yb - ya, d, yaw); };
    at(0, 0, 0.44, 0.42, 0.43, 0.47, 'chair'); at(0, -0.2, 0.42, 0.04, 0.47, 0.86, 'chair');
    for (const [u, v] of [[-0.19, -0.18], [0.19, -0.18], [-0.19, 0.18], [0.19, 0.18]]) at(u, v, 0.025, 0.025, 0, 0.43, 'steel');
  };
  // café table: white top on a steel pedestal, four lime chairs, collider
  const table = (x, z, y0 = 0) => {
    bx('counterTop', x - 0.45, y0 + 0.72, z - 0.45, x + 0.45, y0 + 0.76, z + 0.45);
    prism('steel', x, z, 0.04, 6, y0 + 0.02, y0 + 0.72, { top: false, bot: false }); prism('steel', x, z, 0.26, 8, y0, y0 + 0.02, { bot: false });
    chair(x, z - 0.62, 0, y0); chair(x, z + 0.62, Math.PI, y0); chair(x - 0.62, z, Math.PI / 2, y0); chair(x + 0.62, z, -Math.PI / 2, y0);
    K.collide(rect(x - 0.48, z - 0.48, x + 0.48, z + 0.48), y0, y0 + 0.76, { surface: 'wood' });
  };
  const SURF = 'concrete';

  // =============================== shell ===============================
  // front wall: the centre door open, the side doors glazed (daylight), the A windows over them
  const frontWin = [];
  for (const x of [-3.06, 3.06]) frontWin.push({ u: XW - x, width: 1.6, y0: 0, y1: 2.38, glass: 'day' });
  for (const x of [-6.12, -3.06, 0, 3.06, 6.12]) frontWin.push({ u: XW - x, width: 1.5, y0: 2.85, y1: 5.2, glass: 'day' });
  K.wallWithOpenings([XW, 0.45], [-XW, 0.45], { y1: CC, thick: 0.2, mat: 'wall', revealMat: 'wall', frameMat: 'dark', surface: SURF,
    doors: [{ u: XW, width: 2 * WTI.DOOR_HW, y1: WTI.DOOR_TOP }], windows: frontWin });
  K.wallWithOpenings([11.1, 0.35], [11.1, 31.2], { y1: HC, thick: 0.2, mat: 'wall', revealMat: 'wall', surface: SURF });
  K.wallWithOpenings([-11.1, 31.2], [-11.1, 0.35], { y1: HC, thick: 0.2, mat: 'wall', revealMat: 'wall', surface: SURF });
  K.wallWithOpenings([-XW, 31.1], [XW, 31.1], { y1: HC, thick: 0.2, mat: 'wall', revealMat: 'wall', surface: SURF });
  // north partition: the two doors of Room 200
  K.wallWithOpenings([XW, 14.125], [-XW, 14.125], { y1: HC, thick: 0.25, mat: 'wall', revealMat: 'oak', surface: SURF,
    doors: [{ u: XW - WTI.D200, width: WTI.D200W, y1: WTI.D200H }, { u: XW + WTI.D200, width: WTI.D200W, y1: WTI.D200H }] });
  // floors: commons tile (from the door reveal), the hall stage
  fl('tile', -X, 0, X, NZ0, 0);
  fl('tileB', -X, NZ1, X, T0, 0);
  for (const s of [-1, 1]) fl('tileB', s * WTI.D200 - 0.9, NZ0, s * WTI.D200 + 0.9, NZ1, 0); // door sills
  // ceilings: atrium, lowered west (slats over the café) and east
  ce('ceil', -AX, FZ, AX, NZ0, CC);
  ce('slat', AX, FZ, X, 7.4, LW); ce('ceil', AX, 7.4, X, NZ0, LW);
  ce('ceil', -X, FZ, -AX, NZ0, LE);
  // bulkheads at x +-7 from the lowered ceilings up to the atrium ceiling, teal fascia at the foot
  for (const s of [-1, 1]) {
    const y0 = s > 0 ? LW : LE, x0 = s * AX, x1 = s * (AX + 0.2);
    bx('wall', x0, y0, FZ, x1, CC, NZ0);
    bx('teal', s * (AX - 0.02), y0, FZ, s * (AX + 0.22), y0 + 0.28, NZ0);
    ao([x0, FZ], [x0, NZ0], [-s, 0], CC, -1, 0.4, 0.012);
  }
  // front threshold and walk-off mat
  bx('steel', -0.8, 0, 0, 0.8, 0.008, 0.36);
  bx('dark', -1.0, 0, 0.6, 1.0, 0.012, 2.4);
  for (const [x0, x1] of [[-X, -0.8], [0.8, X]]) fl('tileB', x0, FZ, x1, FZ + 0.3, 0.002);
  fl('tileB', -AX + 0.4, FZ + 0.3, -AX + 0.7, NZ0 - 0.3, 0.002); fl('tileB', AX - 0.7, FZ + 0.3, AX - 0.4, NZ0 - 0.3, 0.002);
  yield;

  // =============================== commons: walls, front, piers ===============================
  // navy base strip + floor contact shadow on every commons wall face
  const CF = [
    { a: [-X, FZ], b: [X, FZ], n: [0, 1], cuts: [[-0.8, 0.8]] },
    { a: [X, FZ], b: [X, NZ0], n: [-1, 0], cuts: [] },
    { a: [-X, FZ], b: [-X, NZ0], n: [1, 0], cuts: [[1.0, 6.4]] },
    { a: [-X, NZ0], b: [X, NZ0], n: [0, -1], cuts: [[-10.3, -8.5], [8.5, 10.3]] },
  ];
  for (const f of CF) for (const [p0, p1] of runs(f.a, f.b, f.cuts)) { onWall('trim', p0, p1, f.n, 0, 0.12, 0.015); ao(p0, p1, f.n, 0.12, 1, 0.25, 0.017, 0); ao(p0, p1, f.n, 0, 1, 0, 0.017, 0.3); }
  // the open centre door leaves (dark frames swung in against the reveals), push bars; the plaque; EXIT
  for (const s of [-1, 1]) {
    const x0 = Math.min(s * 0.8, s * 0.85), x1 = Math.max(s * 0.8, s * 0.85);
    bx('dark', x0, 0.01, FZ, x1, 2.34, FZ + 0.06); bx('dark', x0, 0.01, FZ + 0.74, x1, 2.34, FZ + 0.8);
    bx('dark', x0, 0.01, FZ + 0.06, x1, 0.2, FZ + 0.74); bx('dark', x0, 2.24, FZ + 0.06, x1, 2.34, FZ + 0.74);
    bx('steel', Math.min(s * 0.85, s * 0.9), 1.0, FZ + 0.12, Math.max(s * 0.85, s * 0.9), 1.04, FZ + 0.68);
  }
  exitSign(0, 2.72, FZ, [0, 1]);
  onWall('bronze', [-2.05, FZ], [-1.05, FZ], [0, 1], 1.3, 1.7, 0.02);
  cell(-1.55, 1.5, FZ + 0.022, 0.96, 0.36, [0, 0, 1], WT_ATLAS.plaque);
  // dark red marble piers at x +-7, plinths
  for (const s of [-1, 1]) for (const z of [3.0, 7.5, MZ0]) {
    const x = s * AX;
    bx('marbleR', x - 0.35, 0.15, z - 0.35, x + 0.35, s > 0 ? LW : LE, z + 0.35);
    bx('dark', x - 0.38, 0, z - 0.38, x + 0.38, 0.15, z + 0.38);
    K.collide(rect(x - 0.38, z - 0.38, x + 0.38, z + 0.38), 0, s > 0 ? LW : LE, { surface: 'stone' });
    ao([x - 0.38, z - 0.38], [x + 0.38, z - 0.38], [0, -1], 0, 1, 0, 0.004, 0.25); ao([x - 0.38, z + 0.38], [x + 0.38, z + 0.38], [0, 1], 0, 1, 0, 0.004, 0.25);
  }
  yield;

  // =============================== atrium: the caffeine molecule, pendants, tables ===============================
  {
    // caffeine (1,3,7-trimethylxanthine): six ring N1 C2 N3 C4 C5 C6, five ring C4 C5 N7 C8 N9; O on C2 and C6, methyls on
    // N1, N3, N7, H on C8. Plane coordinates in bond lengths, then scaled, tilted, turned and hung at the atrium centre.
    const S = 0.72, C0 = [0, 4.65, 6.0], RY = 0.35, TL = 0.25, U0 = -0.6;
    const hx = (k) => { const a = Math.PI / 2 + (k * Math.PI) / 3; return [Math.cos(a), Math.sin(a)]; };
    const A = { C5: hx(5), C6: hx(0), N1: hx(1), C2: hx(2), N3: hx(3), C4: hx(4), N7: [1.817, 0.809], C8: [2.405, 0], N9: [1.817, -0.809] };
    const out = (p, c, L) => { const d = [p[0] - c[0], p[1] - c[1]], l = Math.hypot(d[0], d[1]); return [p[0] + (d[0] / l) * L, p[1] + (d[1] / l) * L]; };
    const R5 = [1.555, 0];
    const O6 = out(A.C6, [0, 0], 0.95), O2 = out(A.C2, [0, 0], 0.95), M1 = out(A.N1, [0, 0], 1.0), M3 = out(A.N3, [0, 0], 1.0), M7 = out(A.N7, R5, 1.0), H8 = out(A.C8, R5, 0.6);
    const W3 = (u, v, w = 0) => {
      let x = (u + U0) * S, y = v * S, z = w * S;
      const y1 = y * Math.cos(TL) - z * Math.sin(TL), z1 = y * Math.sin(TL) + z * Math.cos(TL); y = y1; z = z1;
      return [C0[0] + x * Math.cos(RY) + z * Math.sin(RY), C0[1] + y, C0[2] - x * Math.sin(RY) + z * Math.cos(RY)];
    };
    const UVC = (k) => [(k + 0.5) / 4, 0.5];
    const atom = (p, kind, w = 0) => { const q = W3(p[0], p[1], w), r = kind === 3 ? 0.12 : 0.21; orb('glow', q[0], q[1], q[2], r, r, r, UVC(kind)); return q; };
    const bond = (p, q, w0 = 0, w1 = 0) => { if (!dry) K.beam(B('dark'), W3(p[0], p[1], w0), W3(q[0], q[1], w1), 0.085); };
    const ring6 = ['C5', 'C6', 'N1', 'C2', 'N3', 'C4'], ring5 = ['C4', 'N9', 'C8', 'N7', 'C5'];
    for (let i = 0; i < 6; i++) bond(A[ring6[i]], A[ring6[(i + 1) % 6]]);
    for (let i = 0; i < 4; i++) bond(A[ring5[i]], A[ring5[i + 1]]);
    bond(A.C6, O6); bond(A.C2, O2); bond(A.N1, M1); bond(A.N3, M3); bond(A.N7, M7); bond(A.C8, H8);
    for (const [k, p] of Object.entries(A)) atom(p, k[0] === 'N' ? 1 : 0);
    atom(O6, 2); atom(O2, 2); atom(H8, 3);
    // methyl hydrogens: a tetrahedral fan round the N-C bond (in plane, and out of it either side)
    for (const [mN, mC] of [[A.N1, M1], [A.N3, M3], [A.N7, M7]]) {
      atom(mC, 0);
      const d = [mC[0] - mN[0], mC[1] - mN[1]], l = Math.hypot(d[0], d[1]), dn = [d[0] / l, d[1] / l], pp = [-dn[1], dn[0]];
      for (let k = 0; k < 3; k++) {
        const th = (k * Math.PI * 2) / 3, cu = 0.33, cp = 0.94 * Math.cos(th), cw = 0.94 * Math.sin(th), L = 0.62;
        const h = [mC[0] + (dn[0] * cu + pp[0] * cp) * L, mC[1] + (dn[1] * cu + pp[1] * cp) * L], hw = cw * L;
        bond(mC, h, 0, hw); atom(h, 3, hw);
      }
    }
    // steel cables to the ceiling from the top atoms
    if (!dry) for (const p of [O6, M7, M1]) { const q = W3(p[0], p[1]); K.beam(B('steel'), [q[0], q[1] + 0.2, q[2]], [q[0], CC, q[2]], 0.014); }
  }
  // cylindrical pendants on cords
  for (const [x, z] of [[-4.2, 2.2], [4.2, 2.2], [-4.2, 10.0], [4.2, 10.0], [0, 1.7], [0, 10.6]]) {
    if (!dry) K.beam(B('dark'), [x, 4.3, z], [x, CC, z], 0.012);
    prism('dark', x, z, 0.28, 12, 3.9, 4.3, { bot: false }); prism('shade', x, z, 0.26, 12, 3.895, 3.9, { top: false, sides: false });
  }
  table(3.8, 4.4); table(-3.8, 4.4); table(4.4, 9.4); table(-4.4, 9.4);
  K.lightPool(0, 6.0, 3.6, { intensity: 0.12 });
  yield;

  // =============================== west: the Catalyst Café, study counter ===============================
  {
    // teal paint on the café walls (west wall and the front wall's café run), above the base strip
    onWall('teal', [X, FZ], [X, 7.4], [-1, 0], 0.12, LW, 0.01);
    onWall('teal', [AX + 0.2, FZ], [X, FZ], [0, 1], 0.12, LW, 0.01);
    // front counter with a return (staff behind, entered from the front), white top, kick
    const counter = (x0, z0, x1, z1) => {
      bx('dark', x0 + 0.04, 0, z0 + 0.04, x1 - 0.04, 0.1, z1 - 0.04);
      bx('counter', x0, 0.1, z0, x1, 0.92, z1);
      bx('counterTop', x0 - 0.06, 0.92, z0 - 0.03, x1 + 0.03, 0.96, z1 + 0.03);
      K.collide(rect(x0 - 0.06, z0 - 0.03, x1 + 0.03, z1 + 0.03), 0, 0.96, { surface: 'wood' });
    };
    counter(8.4, 1.6, 9.0, 5.6); counter(8.4, 5.6, 10.35, 6.2);
    for (let k = 0; k < 5; k++) bx('oak', 8.36, 0.14, 1.7 + k * 0.8, 8.4, 0.88, 2.3 + k * 0.8); // oak panels on the customer face
    bx('steel', 8.55, 0.96, 2.0, 8.85, 1.2, 2.35); // register
    bx('day', 8.5, 0.96, 3.2, 8.95, 1.35, 4.6); bx('steel', 8.48, 1.35, 3.18, 8.97, 1.38, 4.62); // pastry case
    // back counter: machines, a mosaic backsplash, the chalkboard menu
    counter(10.35, 1.0, X, 5.4);
    onWall('mosaic', [X, 1.0], [X, 5.4], [-1, 0], 0.96, 1.62, 0.012);
    bx('steel', 10.5, 0.96, 1.9, 10.95, 1.44, 2.7); bx('dark', 10.42, 1.12, 2.0, 10.5, 1.2, 2.6); // espresso machine
    bx('dark', 10.6, 0.96, 3.1, 10.9, 1.38, 3.35); bx('steel', 10.55, 0.96, 3.7, 10.95, 1.5, 4.2); bx('dark', 10.6, 0.96, 4.6, 10.9, 1.28, 5.1);
    onWall('oak', [X, 2.0], [X, 4.6], [-1, 0], 1.8, 3.12, 0.02);
    cell(X - 0.022, 2.46, 3.3, 2.4, 1.2, [-1, 0, 0], WT_ATLAS.menu);
    // linear lights in the slats, pendants over the counter
    for (const x of [7.9, 9.2, 10.4]) bx('lightS', x - 0.05, LW - 0.03, 1.2, x + 0.05, LW, 6.8);
    for (const z of [2.2, 3.6, 5.0]) { if (!dry) K.beam(B('dark'), [8.7, 2.8, z], [8.7, LW, z], 0.01); prism('trim', 8.7, z, 0.16, 10, 2.62, 2.8, { bot: false }); prism('shade', 8.7, z, 0.15, 10, 2.615, 2.62, { sides: false, top: false }); }
    // teal partition with the logo (both faces)
    bx('teal', 8.0, 0, 7.34, X, 2.4, 7.46);
    K.collide(rect(8.0, 7.34, X, 7.46), 0, 2.4);
    cell(9.5, 1.65, 7.338, 2.4, 0.6, [0, 0, -1], WT_ATLAS.logo); cell(9.5, 1.65, 7.462, 2.4, 0.6, [0, 0, 1], WT_ATLAS.logo);
    // study counter on the west wall, lime stools, element posters
    bx('counter', 10.45, 0, 8.2, X, 1.0, 12.6); bx('counterTop', 10.35, 1.0, 8.15, X, 1.05, 12.65);
    K.collide(rect(10.35, 8.15, X, 12.65), 0, 1.05, { surface: 'wood' });
    for (const z of [8.8, 9.9, 11.0, 12.1]) {
      prism('steel', 10.0, z, 0.03, 6, 0, 0.72, { top: false, bot: false }); prism('steel', 10.0, z, 0.2, 8, 0, 0.02, { bot: false });
      prism('chair', 10.0, z, 0.18, 10, 0.72, 0.78);
      K.collide(rect(9.8, z - 0.2, 10.2, z + 0.2), 0, 0.78, { surface: 'metal' });
    }
    [8.6, 9.5, 10.4, 11.3, 12.2].forEach((z, i) => { onWall('dark', [X, z - 0.33], [X, z + 0.33], [-1, 0], 1.5, 2.36, 0.012); cell(X - 0.014, 1.93, z, 0.6, 0.75, [-1, 0, 0], WT_ATLAS.poster(i)); });
    K.lightPool(9.2, 3.6, 1.6, { intensity: 0.12, sx: 0.8 });
  }
  yield;

  // =============================== east: display wall, the Nobel niche ===============================
  {
    const xf = -X, n = [1, 0], N3 = [1, 0, 0];
    bx('dark', xf, 0, 1.0, xf + 0.25, 0.4, 6.4);
    K.collide(rect(xf, 1.0, xf + 0.25, 6.4), 0, 0.4);
    onWall('dark', [xf, 0.96], [xf, 6.44], n, 0.36, 2.69, 0.04);
    pan('display', xf + 0.045, 1.525, 3.7, 5.4, 2.25, N3);
    pan('neon', xf + 0.02, 3.0, 3.7, 4.8, 0.3, N3);
    onWall('teal', [xf, FZ], [xf, 7.25], n, LE - 0.28, LE, 0.03);
    // two kiosks
    for (const z of [2.2, 5.2]) {
      const x = -9.4;
      bx('dark', x - 0.15, 0, z - 0.15, x + 0.15, 1.0, z + 0.15); bx('dark', x - 0.22, 0, z - 0.22, x + 0.22, 0.03, z + 0.22);
      if (!dry) { const t = 0.5, y0 = 1.0, y1 = 1.3, xa = x + 0.2, xb = x - 0.2; qn('dark', [xa, y0, z - 0.3], [xa, y0, z + 0.3], [xb, y1, z + 0.3], [xb, y1, z - 0.3], [Math.sin(t), Math.cos(t), 0]); void t;
        const uv = cellUV(WT_ATLAS.kiosk); qn('atlas', [xa - 0.02, y0 + 0.02, z + 0.26], [xa - 0.02, y0 + 0.02, z - 0.26], [xb + 0.02, y1 - 0.01, z - 0.26], [xb + 0.02, y1 - 0.01, z + 0.26], [0.6, 0.8, 0], [uv[0], uv[1], uv[2], uv[3]]); }
      K.collide(rect(x - 0.24, z - 0.32, x + 0.24, z + 0.32), 0, 1.32, { surface: 'metal' });
    }
    // the niche: fins, a soffit with downlights, banners, backlit fluted and mosaic strips, busts on pedestals
    for (const [z0, z1] of [[7.25, 7.4], [12.6, 12.75]]) { bx('wall', xf, 0, z0, -10.2, 2.95, z1); K.collide(rect(xf, z0, -10.2, z1), 0, 2.95); }
    bx('wall', xf, 2.95, 7.25, -10.2, LE, 12.75);
    for (const z of [8.6, 10.6]) bx('lightS', -10.75, 2.93, z - 0.12, -10.5, 2.95, z + 0.12);
    [[7.85, 0], [11.35, 1]].forEach(([z, k]) => { onWall('dark', [xf, z - 0.38], [xf, z + 0.38], n, 0.88, 2.65, 0.012); cell(xf + 0.014, 1.765, z, 0.7, 1.63, N3, WT_ATLAS.banner(k)); });
    for (const [z0, z1, k] of [[8.3, 8.9, 'flute'], [9.25, 9.95, 'mosaic'], [10.3, 10.9, 'flute'], [11.85, 12.55, 'mosaic']]) onWall(k, [xf, z0], [xf, z1], n, 0.2, 2.9, 0.01);
    for (const z of [8.6, 10.6]) {
      bx('grey', -10.95, 0, z - 0.3, -10.25, 1.0, z + 0.3); bx('dark', -10.98, 1.0, z - 0.33, -10.22, 1.06, z + 0.33);
      orb('bronze', -10.6, 1.22, z, 0.13, 0.15, 0.22); // shoulders
      prism('bronze', -10.6, z, 0.06, 8, 1.3, 1.44, { top: false, bot: false });
      orb('bronze', -10.6, 1.54, z, 0.11, 0.14, 0.1);
      K.collide(rect(-10.98, z - 0.33, -10.22, z + 0.33), 0, 1.7, { surface: 'stone' });
    }
    for (const z of [2.2, 4.6]) bx('lightS', -10.2, LE - 0.03, z - 0.1, -9.9, LE, z + 0.1);
    K.lightPool(-9.8, 9.6, 1.4, { intensity: 0.1, sx: 0.7 });
  }
  yield;

  // =============================== north: mezzanine, bench nook, Room 200 doors ===============================
  {
    K.slab({ x0: -AX, z0: MZ0, x1: AX, z1: NZ0 }, MZ, { thick: MZ - MS, mat: 'carpet', soffit: 'ceil', edge: 'trim', surface: SURF });
    // perforated steel rail panels on the open edge, dark top rail, posts
    for (let k = 0; k < 7; k++) { const x0 = -AX + 0.05 + k * 2.0, x1 = x0 + 1.9; qn('steel', [x0, MZ + 0.05, MZ0 + 0.03], [x1, MZ + 0.05, MZ0 + 0.03], [x1, MZ + 0.98, MZ0 + 0.03], [x0, MZ + 0.98, MZ0 + 0.03], [0, 0, -1]); }
    if (!dry) K.beam(B('dark'), [-AX, MZ + 1.02, MZ0 + 0.03], [AX, MZ + 1.02, MZ0 + 0.03], 0.06);
    for (let k = 0; k <= 7; k++) bx('dark', -AX + k * 2.0 - 0.025, MZ, MZ0, -AX + k * 2.0 + 0.025, MZ + 1.0, MZ0 + 0.06);
    // posters on the upper wall, study tables, linear pendants
    [-4.8, -2.4, 0, 2.4, 4.8].forEach((x, i) => { onWall('dark', [x - 0.33, NZ0], [x + 0.33, NZ0], [0, -1], MZ + 0.68, MZ + 1.54, 0.012); cell(x, MZ + 1.11, NZ0 - 0.014, 0.6, 0.75, [0, 0, -1], WT_ATLAS.poster((i + 2) % 5)); });
    table(-3.0, 12.9, MZ); table(3.0, 12.9, MZ);
    for (const x of [-3.0, 3.0]) { if (!dry) for (const dx of [-0.6, 0.6]) K.beam(B('dark'), [x + dx, 5.7, 12.9], [x + dx, CC, 12.9], 0.01); bx('lightS', x - 0.7, 5.66, 12.86, x + 0.7, 5.7, 12.94); bx('dark', x - 0.72, 5.7, 12.84, x + 0.72, 5.76, 12.96); }
    // bench nook under the mezzanine: teal fins, a lowered soffit with downlights, teal seats with grey tufted backs
    for (const s of [-1, 1]) { const x0 = Math.min(s * 2.5, s * 2.65), x1 = Math.max(s * 2.5, s * 2.65); bx('teal', x0, 0, 13.0, x1, MS, NZ0); K.collide(rect(x0, 13.0, x1, NZ0), 0, MS); }
    bx('wall', -2.5, 2.5, 13.0, 2.5, MS, NZ0);
    for (const x of [-1.6, 0, 1.6]) bx('lightS', x - 0.12, 2.48, 13.38, x + 0.12, 2.5, 13.62);
    bx('dark', -2.45, 0, 13.5, 2.45, 0.2, NZ0); bx('upholster', -2.48, 0.2, 13.46, 2.48, 0.45, NZ0);
    bx('grey', -2.48, 0.45, NZ0 - 0.1, 2.48, 1.3, NZ0);
    for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) bx('trim', -2.2 + i * 0.88 - 0.02, 0.7 + j * 0.34 - 0.02, NZ0 - 0.115, -2.2 + i * 0.88 + 0.02, 0.7 + j * 0.34 + 0.02, NZ0 - 0.1);
    K.collide(rect(-2.5, 13.46, 2.5, NZ0), 0, 0.45, { surface: 'wood' });
    K.collide(rect(-2.5, NZ0 - 0.1, 2.5, NZ0), 0.45, 1.3, { surface: 'wood', noNav: true });
    // Room 200: oak casings, the signs over the doors (commons side)
    for (const s of [-1, 1]) {
      const xc = s * WTI.D200, hw = WTI.D200W / 2;
      for (const [zf, n] of [[NZ0, [0, -1]], [NZ1, [0, 1]]]) {
        onWall('oak', [xc - hw - 0.1, zf], [xc - hw, zf], n, 0, WTI.D200H + 0.1, 0.03); onWall('oak', [xc + hw, zf], [xc + hw + 0.1, zf], n, 0, WTI.D200H + 0.1, 0.03);
        onWall('oak', [xc - hw - 0.1, zf], [xc + hw + 0.1, zf], n, WTI.D200H, WTI.D200H + 0.1, 0.03);
      }
      onWall('dark', [xc - 0.84, NZ0], [xc + 0.84, NZ0], [0, -1], 2.5, 2.82, 0.012);
      cell(xc, 2.66, NZ0 - 0.014, 1.6, 0.28, [0, 0, -1], WT_ATLAS.sign200);
    }
    K.lightPool(0, 13.2, 1.8, { intensity: 0.1, sx: 1.6 });
  }
  yield;

  // =============================== hall: walls, stage, front wall ===============================
  ce('ceil', -X, NZ1, X, HZ1, HC);
  {
    const zf = NZ1, n = [0, 1], N3 = [0, 0, 1];
    // projection screen in a dark frame, whiteboards with trays, the periodic table and an acoustic panel
    onWall('dark', [-3.7, zf], [3.7, zf], n, 1.9, 6.15, 0.03);
    pan('screen', 0, 4.025, zf + 0.035, 7.2, 4.05, N3);
    for (const s of [-1, 1]) {
      const xc = s * 6.2;
      onWall('steel', [xc - 2.04, zf], [xc + 2.04, zf], n, 0.86, 2.24, 0.02);
      cell(xc, 1.55, zf + 0.024, 4.0, 1.3, N3, WT_ATLAS.board);
      onWall('steel', [xc - 2.0, zf], [xc + 2.0, zf], n, 0.84, 0.88, 0.08);
    }
    onWall('dark', [4.94, zf], [8.26, zf], n, 2.56, 4.54, 0.02);
    cell(6.6, 3.55, zf + 0.024, 3.24, 1.9, N3, WT_ATLAS.periodic);
    onWall('dark', [-8.26, zf], [-4.94, zf], n, 2.56, 4.54, 0.02);
    pan('acoustic', -6.6, 3.55, zf + 0.024, 3.24, 1.9, N3, [[0, 0], [0.5, 0], [0.5, 0.5], [0, 0.5]]);
    // Room 200 doors: oak leaves swung open into the hall, EXIT signs over them
    for (const s of [-1, 1]) {
      const xc = s * WTI.D200;
      for (const e of [-1, 1]) { const x = xc + e * (WTI.D200W / 2 - 0.03); bx('oak', x - 0.025, 0.01, zf, x + 0.025, WTI.D200H - 0.04, zf + 0.86); bx('steel', x - 0.06, 1.0, zf + 0.7, x + 0.06, 1.04, zf + 0.74); }
      exitSign(xc, 2.62, zf, n);
    }
    // base strip, floor and ceiling contact shadows on the front wall, the stage walls
    for (const [p0, p1] of runs([-X, zf], [X, zf], [[-10.3, -8.5], [8.5, 10.3]])) { onWall('trim', p0, p1, n, 0, 0.12, 0.015); ao(p0, p1, n, 0, 1, 0.25, 0.017, 0.3); }
    for (const s of [-1, 1]) { onWall('trim', [s * X, NZ1], [s * X, T0], [-s, 0], 0, 0.12, 0.015); ao([s * X, NZ1], [s * X, T0], [-s, 0], 0, 1, 0.25, 0.017, 0.3); }
    for (const [a, b, nn] of [[[-X, NZ1], [X, NZ1], [0, 1]], [[-X, HZ1], [X, HZ1], [0, -1]], [[X, NZ1], [X, HZ1], [-1, 0]], [[-X, NZ1], [-X, HZ1], [1, 0]]]) ao(a, b, nn, HC, -1, 0.45, 0.012, 0.35);
    // demonstration bench (dark body, white top, sink, document camera) and the lectern
    bx('dark', -3.6, 0, 16.4, 3.6, 0.9, 17.3); bx('counterTop', -3.66, 0.9, 16.34, 3.66, 0.94, 17.36);
    bx('steel', 2.1, 0.935, 16.6, 2.7, 0.945, 17.05); prism('steel', 2.4, 17.15, 0.02, 6, 0.94, 1.25, { bot: false });
    bx('dark', -1.8, 0.94, 16.6, -1.2, 0.98, 17.0); if (!dry) K.beam(B('steel'), [-1.5, 0.98, 16.95], [-1.5, 1.42, 16.85], 0.03); bx('dark', -1.6, 1.4, 16.72, -1.4, 1.48, 16.92);
    for (let k = 0; k < 4; k++) bx('trim', -3.4 + k * 1.8, 0.12, 16.38, -2.0 + k * 1.8, 0.82, 16.4);
    K.collide(rect(-3.66, 16.34, 3.66, 17.36), 0, 0.94, { surface: 'wood' });
    bx('oak', -4.7, 0, 16.6, -4.1, 1.06, 17.1); bx('oak', -4.74, 1.06, 16.56, -4.06, 1.12, 17.14);
    K.collide(rect(-4.74, 16.56, -4.06, 17.14), 0, 1.12, { surface: 'wood' });
    // side walls: grey band, Mondrian acoustic panels
    for (const s of [-1, 1]) {
      onWall('grey', [s * X, NZ1], [s * X, HZ1], [-s, 0], 3.4, 3.8, 0.03);
      for (let k = 0; k < 6; k++) {
        const z = 15.9 + k * 2.7, q = k % 4, u0 = (q % 2) * 0.5, v1 = 1 - Math.floor(q / 2) * 0.5;
        onWall('dark', [s * X, z - 1.22], [s * X, z + 1.22], [-s, 0], 3.88, 6.32, 0.04);
        pan('acoustic', s * (X - 0.042), 5.1, z, 2.4, 2.4, [-s, 0, 0], [[u0, v1 - 0.5], [u0 + 0.5, v1 - 0.5], [u0 + 0.5, v1], [u0, v1]]);
      }
    }
    // ceiling: linear strips, the projector
    for (const x of [-7.5, -2.5, 2.5, 7.5]) bx('lightS', x - 0.06, HC - 0.04, 15.0, x + 0.06, HC, 30.4);
    if (!dry) K.beam(B('steel'), [0, 6.95, 24.0], [0, HC, 24.0], 0.05);
    bx('dark', -0.3, 6.7, 23.75, 0.3, 6.95, 24.25); prism('trim', 0, 23.73, 0.06, 8, 6.78, 6.86);
  }
  yield;

  // =============================== hall: tiers ===============================
  {
    const AIS = [[-X, -BX1], [-BX0, BX0], [BX1, X]];
    for (let i = 0; i < ROWS; i++) {
      const z0 = T0 + i * TR, z1 = z0 + TR, top = (i + 1) * RISE;
      fl('carpet', -X, z0, X, z1, top);
      qn('trim', [-X, top - RISE, z0], [X, top - RISE, z0], [X, top, z0], [-X, top, z0], [0, 0, -1]);
      bx('dark', -X, top - 0.03, z0 - 0.015, X, top + 0.004, z0 + 0.03); // nosing
      K.collide(rect(-X, z0, X, z1), 0, top, { surface: SURF, noNav: i > 0 });
      // half steps in the aisles, on the back half of the tier below (or the stage floor)
      const ty = (i + 0.5) * RISE, yb = i * RISE;
      for (const [a0, a1] of AIS) {
        bx('carpet', a0, yb, z0 - TR / 2, a1, ty, z0);
        bx('dark', a0, ty - 0.03, z0 - TR / 2 - 0.015, a1, ty + 0.004, z0 - TR / 2 + 0.03);
        K.collide(rect(a0, z0 - TR / 2, a1, z0), 0, ty, { surface: SURF, noNav: true });
      }
      // side walls along the tier: base strip
      for (const s of [-1, 1]) onWall('trim', [s * X, z0], [s * X, z1], [-s, 0], top, top + 0.12, 0.015);
    }
    // steel wall handrails up the side aisles, brackets
    if (!dry) for (const s of [-1, 1]) {
      const xr = s * (X - 0.07), y = (z) => (z - T0 + 0.5) * (RISE / TR) + 0.9;
      K.beam(B('steel'), [xr, y(T0 - 0.4), T0 - 0.4], [xr, y(HZ1 - 0.6), HZ1 - 0.6], 0.045);
      for (let z = T0; z < HZ1 - 0.5; z += 3.0) K.beam(B('steel'), [xr, y(z) - 0.05, z], [s * X, y(z) - 0.05, z], 0.025);
    }
  }
  yield;

  // =============================== hall: seats ===============================
  const seatRow = (i) => {
    const z0 = T0 + i * TR, top = (i + 1) * RISE;
    for (const s of [-1, 1]) {
      for (let k = 0; k < NSEAT; k++) {
        const xc = s * (BX0 + PITCH * (k + 0.5)), xa = xc - 0.25, xb = xc + 0.25;
        bx('dark', xc - 0.03, top, z0 + 0.6, xc + 0.03, top + 0.42, z0 + 0.72);
        bx('seat', xa, top + 0.42, z0 + 0.42, xb, top + 0.5, z0 + 0.86);
        bx('seat', xa, top + 0.53, z0 + 0.84, xb, top + 1.02, z0 + 0.92);
        bx('oak', xb + 0.004, top + 0.3, z0 + 0.5, xb + 0.026, top + 0.66, z0 + 0.86);
      }
      for (const xe of [s * BX0, s * BX1]) bx('grey', xe - 0.025, top, z0 + 0.3, xe + 0.025, top + 0.9, z0 + 0.95);
      K.collide(rect(s * BX0, z0 + 0.38, s * BX1, z0 + 0.95), top, top + 1.0, { surface: 'metal', noNav: true });
    }
  };
  for (let i = 0; i < 6; i++) seatRow(i);
  yield;
  for (let i = 6; i < ROWS - 1; i++) seatRow(i);
  yield;

  // =============================== lights ===============================
  K.light(0, 5.4, 6.0, { intensity: 22, distance: 16, color: 0xfff1dc });
  K.light(9.2, 3.0, 3.6, { intensity: 10, distance: 9, color: 0xffe6c4 });
  K.light(-9.6, 2.7, 10.0, { intensity: 8, distance: 7, color: 0xffe8cc });
  K.light(-9.2, 3.2, 3.8, { intensity: 8, distance: 8, color: 0xf4f2ec });
  K.light(0, 3.0, 12.8, { intensity: 8, distance: 9, color: 0xffecd4 });
  K.light(0, 6.2, 17.5, { intensity: 22, distance: 16, color: 0xf6f4ee });
  K.light(0, 6.6, 25.0, { intensity: 20, distance: 16, color: 0xf6f4ee });
  K.light(0, 6.6, 29.0, { intensity: 12, distance: 12, color: 0xf6f4ee });
  K.lightPool(0, 17.2, 3.2, { intensity: 0.1, sx: 1.4 });
}
