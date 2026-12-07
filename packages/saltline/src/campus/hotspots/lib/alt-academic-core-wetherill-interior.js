// R. B. Wetherill Laboratory of Chemistry: lazy interior (academic-core alt team, interiors phase, 7 Dec 2026: plan rewrite).
// Frame: createInterior origin [XC, ZP] (the pavilion's front face at the centre door), yaw pi: local +z runs into the building
// (world north), local +x is world west (the viewer's left facing in), y 0 = the centre door sill (world LAND 2.0). Layout from
// the official floor plans (rooms, stairs, doors, the hall's rake), finishes from the photos (reference/alt/wetherill/interior:
// i01 the lecture hall, i11-i16 Leighty Commons): reference/hifi-v2/interiors/wthr/layout-spec.md (plan / photo / inferred
// tags, deviations). Behind the centre door of the limestone pavilion:
//   Entrance lobby (sill level, 5.45 ceiling): the glazed side doors, the bronze Leighty Commons plaque, two flights up west and
//     east to the main floor (2.0) and the half flight down to the lower corridor (-1.0) between them.
//   Main floor (2.0): the north corridor past the bench nook between the two doors of Room 200 (WTHR 200); Leighty Commons west
//     (beige tile, the caffeine-molecule sculpture with glowing N, O and H atoms on dark hubs, tables and lime chairs, the
//     department display wall with the neon line and two kiosks, dark red marble cladding and pier, the Nobel niche with
//     busts on grey pedestals, banners and backlit fluted and mosaic strips, a study counter with stools and element posters);
//     the Catalyst Cafe east (teal walls, wood-slat ceiling, a counter with a return, a mosaic backsplash, machines, the
//     chalkboard menu, pendants, the logo); side corridors with closed doors, the elevator and the stairs.
//   Room 200 (floor -2.0 at the stage, ceiling 9.5): a cross aisle at 2.0 behind fifteen carpeted rows down to the stage
//     (0.25 m risers, half steps in two aisles), tablet seats in three banks, the demonstration bench and lectern, the screen
//     between whiteboards, a periodic table and an acoustic panel, Mondrian panels on the side walls, a rear balcony (visual).
// Colliders: wetherillShellSolids() turns the outline minus these rooms into the shell solids (wetherill.js), the dry pass of
// wetherillPlan() adds stairs, tiers and furniture. Both passes walk one plan. Canvas textures are generated in code (tiles,
// slats, two atlases for the printed and backlit things). Deterministic. Sliced: wetherillPlan is a generator (runPlan).
import { std, inPoly } from './common.js';
import { T, cv, ctex, hasDOM } from './g3-southwest-kit.js';
import { clearArchGlassMaterial } from './glass.js';

// elevations (local, door sill 0): lobby, main floor, lower corridor, hall stage, commons ceiling, corridor ceiling, hall ceiling,
// balcony floor, balcony soffit, shell top
export const WTI = { LOB: 0, F2: 2.0, DN: -1.0, HALL: -2.0, CC: 5.45, HC2: 4.9, HC: 9.5, BAL: 5.8, BS: 5.5, TOP: 17.16, DOOR_HW: 0.8, DOOR_TOP: 2.38 };
const { F2, DN, HALL, CC, HC2, HC, BAL, BS } = WTI;

// ---- rooms (x local west, z local north; y0 floor, y1 ceiling) ----
const R = (id, x0, x1, z0, z1, y0, y1, o = {}) => ({ id, x0, x1, z0, z1, y0, y1, fl: 'tile', ...o });
export const WTHR_ROOMS = [
  R('ed', -0.8, 0.8, 0, 0.59, 0, 2.38, { ext: 1 }), // centre door (the exterior portal fills z 0..0.35)
  R('lob', -4.35, 4.35, 0.59, 4.58, 0, CC),
  R('lobC', -2.13, 2.13, 4.58, 5.04, 0, CC),
  R('stW', 2.13, 4.25, 4.58, 7.37, 0, CC, { stair: 1 }),
  R('landW', 2.13, 4.25, 7.37, 8.18, F2, CC),
  R('stE', -4.25, -2.13, 4.58, 7.37, 0, CC, { stair: 1 }),
  R('landE', -4.25, -2.13, 7.37, 8.18, F2, CC),
  R('dn', -1.32, 1.32, 5.04, 7.39, DN, CC),
  R('h2n', -1.32, 1.32, 7.77, 8.18, F2, HC2),
  R('h2', -8.36, 6.22, 8.18, 13.46, F2, HC2),
  R('h2w', 6.22, 17.47, 10.41, 13.46, F2, HC2),
  R('h2e', -13.89, -8.36, 10.41, 13.46, F2, HC2),
  R('c1', 4.45, 13.5, 0.59, 7.61, F2, CC),
  R('c2', 6.22, 13.5, 7.61, 10.41, F2, CC),
  R('c3', 13.5, 21.55, 3.37, 9.85, F2, CC),
  R('cafe', -13.57, -4.46, 0.59, 7.61, F2, CC, { wm: 'teal', ceil: 'slat' }),
  R('cfo', -8.36, -5.3, 7.61, 8.18, F2, HC2),
  R('d200W', 3.47, 4.99, 13.46, 13.92, F2, 4.3, { door: 1 }),
  R('d200E', -5.01, -3.49, 13.46, 13.92, F2, 4.3, { door: 1 }),
  R('h200s', -9.28, 9.26, 13.92, 18.87, HALL, BS, { tiers: 1 }),
  R('b300', -9.28, 9.26, 13.92, 18.87, BAL, HC, { fl: 'carpet', vis: 1 }),
  R('h200', -9.28, 9.26, 18.87, 36, HALL, HC, { tiers: 1, ceil: 'ceilH' }),
];

/**
 * Windows seen from inside (their exterior glass is see-through: wetherill.js glassC): ax 'z' (the wall's plane axis), o outer
 * face, i inner face, u bay centre along the wall, w width, v0..v1 the opening, d the reveal depth to the exterior glass.
 */
const SW = (o, i, u, w, d) => ({ ax: 'z', o, i, u, w, v0: 2.85, v1: 5.2, d });
export const WTHR_SEE = [
  ...[0, 3.06, -3.06, 6.12, -6.12].map((u) => SW(0, 0.59, u, 1.5, 0.39)),
  ...[12.25, -12.25].map((u) => SW(0, 0.59, u, 1.45, 0.39)),
  ...[15.654, 18.676].map((u) => SW(2.59, 3.37, u, 1.45, 0.52)),
];

/**
 * Shell solids: the outline `ring` (local) minus the rooms. Cells of the room-edge grid inside the ring are merged into
 * rectangles of equal room cover; each becomes a full-height solid (wall), or the floor under the rooms, the slabs between
 * them and the roof mass over them (projectile proxy from the base). base / top: local bottom and top of the shell.
 */
export function wetherillShellSolids(ring, rooms = WTHR_ROOMS, base = -2, top = WTI.TOP) {
  const r3 = (v) => Math.round(v * 1000) / 1000;
  const brk = (k0, k1, i) => [...new Set([...ring.map((p) => r3(p[i])), ...rooms.flatMap((r) => [r3(r[k0]), r3(r[k1])])])].sort((a, b) => a - b);
  const xs = brk('x0', 'x1', 0), zs = brk('z0', 'z1', 1);
  const cover = (x, z) => {
    const iv = rooms.filter((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1).map((r) => [r.y0, r.y1]).sort((a, b) => a[0] - b[0]);
    const out = [];
    for (const v of iv) { const l = out[out.length - 1]; if (l && v[0] <= l[1] + 1e-6) l[1] = Math.max(l[1], v[1]); else out.push([...v]); }
    return out;
  };
  let open = new Map();
  const done = [];
  for (let j = 0; j + 1 < zs.length; j++) {
    const z0 = zs[j], z1 = zs[j + 1], zc = (z0 + z1) / 2, runs = [];
    for (let i = 0; i + 1 < xs.length; i++) {
      const x0 = xs[i], x1 = xs[i + 1], xc = (x0 + x1) / 2;
      if (!inPoly(xc, zc, ring)) continue;
      const iv = cover(xc, zc), sig = JSON.stringify(iv), l = runs[runs.length - 1];
      if (l && l.x1 === x0 && l.sig === sig) l.x1 = x1; else runs.push({ x0, x1, sig, iv });
    }
    const next = new Map();
    for (const r of runs) {
      const k = `${r.x0}|${r.x1}|${r.sig}`, o = open.get(k);
      if (o) { o.z1 = z1; next.set(k, o); open.delete(k); } else next.set(k, { ...r, z0, z1 });
    }
    for (const o of open.values()) done.push(o);
    open = next;
  }
  done.push(...open.values());
  const out = [];
  const push = (s) => { if (s.topY - s.baseY > 1e-6) out.push(s); };
  for (const c of done) {
    const poly = [[c.x0, c.z0], [c.x1, c.z0], [c.x1, c.z1], [c.x0, c.z1]], iv = c.iv;
    if (!iv.length) { out.push({ poly, baseY: base, topY: top }); continue; }
    push({ poly, baseY: base, topY: iv[0][0], noNav: true, noProxy: true });
    for (let k = 0; k + 1 < iv.length; k++) push({ poly, baseY: iv[k][1], topY: iv[k + 1][0], noNav: true, noProxy: true });
    push({ poly, baseY: iv[iv.length - 1][1], topY: top, noNav: true, proxyFrom: base });
  }
  return out;
}

// ---- face tables (room:side) ----
const DECO = { // [u, label]: closed doors (ELEV: elevator doors, GLZ: the glazed exterior side doors, EXIT / KIT: steel)
  'lob:N': [[3.06, 'GLZ'], [-3.06, 'GLZ']],
  'dn:S': [[0, 'STAIR']],
  'h2w:S': [[11.0, '262'], [14.5, '262B']], 'h2w:E': [[11.935, 'STAIR']],
  'h2e:S': [[-9.4, '222'], [-11.2, 'ELEV'], [-13.0, '299']], 'h2e:W': [[11.935, 'STAIR']],
  'c3:S': [[16.0, '278']],
  'cafe:S': [[-11.88, 'KIT']],
  'h200:S': [[8.3, 'EXIT'], [-8.3, 'EXIT']],
};
const PLAQ = { 'h2:N': [[-4.9, '201']], 'h2w:N': [[14.0, '279']], 'h2:S': [[5.4, '200'], [-5.4, '200']] }; // plaques by open doorways
const SIGNS = ['200', '201', '202', '222', '262', '262B', '278', '279', '299', 'STAIR'];

// ---- canvas textures (generated) ----
const rng = (s) => () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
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

// two 1024 x 1024 atlases. A: printed things (lit), B: backlit and patterned things (emissive) + plaques. Cells [x, y, w, h] px.
const AT = 1024;
export const CA = {
  periodic: [0, 0, 512, 300], menu: [512, 0, 512, 256], logo: [512, 256, 512, 128],
  banner: (k) => [k * 192, 320, 192, 448], poster: (i) => [384 + i * 128, 400, 128, 160],
  sign200: [384, 576, 320, 56], plaque: [384, 640, 320, 120], board: [704, 576, 320, 184], kiosk: [0, 776, 192, 128], screen: [200, 776, 440, 248],
};
export const CB = {
  acoustic: [0, 0, 512, 512], mosaic: [512, 0, 512, 128], flute: [512, 128, 256, 128], glow: (k) => [768 + k * 64, 128, 64, 64], exit: [768, 192, 256, 108],
  neon: [0, 512, 1024, 64], plaque: (i) => [(i % 8) * 128, 576 + Math.floor(i / 8) * 64, 128, 64], display: [0, 704, 768, 320],
};
/** draw fn (in a w0 x h0 frame) scaled into the cell [x, y, w, h], clipped */
function put(g, [x, y, w, h], w0, h0, fn) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.setTransform(w / w0, 0, 0, h / h0, x, y);
  fn(g);
  g.restore();
}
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
// atlas A, part 1: periodic table, chalkboard menu, logo, Nobel banners
function drawA1(g) {
  g.fillStyle = '#2a2e34'; g.fillRect(0, 0, AT, AT);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  { const [x, y, w, h] = CA.periodic;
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
  { const [x, y, w, h] = CA.menu; // chalkboard in an oak frame
    g.fillStyle = '#7a5434'; g.fillRect(x, y, w, h); g.fillStyle = '#1f2a28'; g.fillRect(x + 10, y + 10, w - 20, h - 20);
    g.fillStyle = 'rgba(255,255,255,0.04)'; for (let k = 0; k < 40; k++) g.fillRect(x + 12 + ((k * 97) % (w - 30)), y + 14 + ((k * 53) % (h - 30)), 30, 2);
    g.fillStyle = '#f2efe6'; g.font = 'bold 34px Georgia, "Times New Roman", serif'; g.fillText('CATALYST CAFE', x + w / 2, y + 42);
    g.fillStyle = '#9cc83c'; g.fillRect(x + 140, y + 66, w - 280, 3);
    g.font = '20px Georgia, "Times New Roman", serif'; g.textAlign = 'left';
    const L = ['COFFEE', 'ESPRESSO', 'LATTE', 'CAPPUCCINO', 'CHAI', 'HOT TEA'], Rr = ['BAGELS', 'MUFFINS', 'SCONES', 'SANDWICHES', 'SALADS', 'FRUIT'];
    g.fillStyle = '#f2efe6'; L.forEach((t, i) => { g.fillText(t, x + 50, y + 98 + i * 25); }); Rr.forEach((t, i) => { g.fillText(t, x + 290, y + 98 + i * 25); });
    g.textAlign = 'center'; }
  { const [x, y, w, h] = CA.logo; // logo on teal
    g.fillStyle = '#2f8f9a'; g.fillRect(x, y, w, h);
    g.strokeStyle = '#f2f2f2'; g.lineWidth = 6; g.beginPath();
    for (let k = 0; k <= 6; k++) { const a = Math.PI / 6 + (k * Math.PI) / 3, px = x + 70 + Math.cos(a) * 38, py = y + 64 + Math.sin(a) * 38; if (k) g.lineTo(px, py); else g.moveTo(px, py); }
    g.stroke(); g.fillStyle = '#9cc83c'; g.beginPath(); g.arc(x + 70, y + 64, 12, 0, 7); g.fill();
    g.fillStyle = '#ffffff'; g.font = 'bold 58px Arial, Helvetica, sans-serif'; g.textAlign = 'left'; g.fillText('CATALYST', x + 130, y + 58);
    g.font = 'bold 24px Arial, Helvetica, sans-serif'; g.fillStyle = '#d8f0ec'; g.fillText('C  A  F  E', x + 134, y + 102); g.textAlign = 'center'; }
  [['HERBERT C.', 'BROWN', '1979'], ['EI-ICHI', 'NEGISHI', '2010']].forEach(([a, b, yr], k) => { // black banners, old-gold bands
    const [x, y, w, h] = CA.banner(k);
    g.fillStyle = '#141414'; g.fillRect(x, y, w, h); g.fillStyle = '#cfb991'; g.fillRect(x, y + 18, w, 6); g.fillRect(x, y + h - 24, w, 6);
    g.fillStyle = '#f2efe6'; g.font = 'bold 20px Georgia, "Times New Roman", serif'; g.fillText(a, x + w / 2, y + 62); g.font = 'bold 30px Georgia, "Times New Roman", serif'; g.fillText(b, x + w / 2, y + 94);
    g.fillStyle = '#cfb991'; g.font = 'bold 15px Arial, Helvetica, sans-serif'; g.fillText('NOBEL PRIZE', x + w / 2, y + 134); g.fillText('IN CHEMISTRY', x + w / 2, y + 154);
    g.font = 'bold 40px Georgia, "Times New Roman", serif'; g.fillText(yr, x + w / 2, y + 198);
    g.strokeStyle = '#cfb991'; g.lineWidth = 3; const cx = x + w / 2, cy = y + 300; // a borane (Brown) / a Pd cross-coupling (Negishi)
    if (k === 0) { g.beginPath(); g.moveTo(cx - 50, cy - 30); g.lineTo(cx, cy); g.lineTo(cx + 50, cy - 30); g.moveTo(cx, cy); g.lineTo(cx, cy + 55); g.stroke(); g.fillStyle = '#f2efe6'; g.font = 'bold 26px Arial, Helvetica, sans-serif'; g.fillText('B', cx, cy); g.font = 'bold 18px Arial, Helvetica, sans-serif'; g.fillText('H', cx - 58, cy - 36); g.fillText('H', cx + 58, cy - 36); g.fillText('H', cx, cy + 66); }
    else { g.beginPath(); g.arc(cx, cy, 52, 0.3, Math.PI * 2 - 0.3); g.stroke(); g.fillStyle = '#f2efe6'; g.font = 'bold 26px Arial, Helvetica, sans-serif'; g.fillText('Pd', cx, cy); g.font = 'bold 14px Arial, Helvetica, sans-serif'; g.fillText('R-X', cx - 70, cy - 46); g.fillText("R-R'", cx + 66, cy + 52); g.fillText('Zn', cx + 70, cy - 40); }
    g.fillStyle = '#9a9c9e'; g.font = '13px Arial, Helvetica, sans-serif'; g.fillText('PURDUE CHEMISTRY', x + w / 2, y + h - 48);
  });
}
function drawScreen(g) { // the lecture slide (512 x 288 frame)
  g.fillStyle = '#f6f4ee'; g.fillRect(0, 0, 512, 288);
  g.fillStyle = '#1a1a1a'; g.fillRect(0, 0, 512, 46); g.fillStyle = '#cfb991'; g.fillRect(0, 46, 512, 5);
  g.fillStyle = '#ffffff'; g.font = 'bold 22px Arial, Helvetica, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('CHM 11500  General Chemistry', 18, 24);
  g.fillStyle = '#1e2a3a'; g.font = 'bold 20px Arial, Helvetica, sans-serif'; g.fillText('Covalent bonding and Lewis structures', 18, 80);
  g.fillStyle = '#3a4250'; g.font = '15px Arial, Helvetica, sans-serif';
  ['- Count the valence electrons', '- Connect atoms with single bonds', '- Complete the octets', '- Use multiple bonds if needed', '- Check the formal charges'].forEach((t, i) => { g.fillText(t, 26, 118 + i * 30); });
  g.strokeStyle = '#1e2a3a'; g.lineWidth = 3; g.beginPath();
  for (let k = 0; k <= 6; k++) { const a = Math.PI / 2 + (k * Math.PI) / 3, x = 400 + Math.cos(a) * 52, y = 170 - Math.sin(a) * 52; if (k) g.lineTo(x, y); else g.moveTo(x, y); }
  g.stroke(); g.beginPath(); g.arc(400, 170, 30, 0, 7); g.stroke();
  g.fillStyle = '#9a9c9e'; g.font = '12px Arial, Helvetica, sans-serif'; g.fillText('Purdue University  -  Department of Chemistry', 18, 272);
  g.textAlign = 'center';
}
// atlas A, part 2: element posters, the Room 200 sign, the bronze plaque, the whiteboard, the kiosk screen, the lecture slide
function drawA2(g) {
  g.textAlign = 'center'; g.textBaseline = 'middle';
  [[6, 'C', 'Carbon', '12.011', '#2a3a4a'], [7, 'N', 'Nitrogen', '14.007', '#2e6a3a'], [8, 'O', 'Oxygen', '15.999', '#8a2a4a'], [26, 'Fe', 'Iron', '55.845', '#6a3a2a'], [79, 'Au', 'Gold', '196.97', '#7a6020']].forEach(([zz, s, nm, ms, col], i) => {
    const [x, y, w, h] = CA.poster(i);
    g.fillStyle = '#f2efe6'; g.fillRect(x, y, w, h); g.fillStyle = col; g.fillRect(x + 6, y + 6, w - 12, h - 12);
    g.fillStyle = '#ffffff'; g.font = 'bold 18px Arial, Helvetica, sans-serif'; g.textAlign = 'left'; g.fillText(String(zz), x + 14, y + 22); g.textAlign = 'center';
    g.font = 'bold 64px Arial, Helvetica, sans-serif'; g.fillText(s, x + w / 2, y + 78);
    g.font = '16px Arial, Helvetica, sans-serif'; g.fillText(nm, x + w / 2, y + 122); g.font = '13px Arial, Helvetica, sans-serif'; g.fillText(ms, x + w / 2, y + 142);
  });
  { const [x, y, w, h] = CA.sign200;
    g.fillStyle = '#2c3036'; g.fillRect(x, y, w, h); g.fillStyle = '#cfb991'; g.fillRect(x + 6, y + 6, 4, h - 12);
    g.fillStyle = '#ffffff'; g.font = 'bold 28px Arial, Helvetica, sans-serif'; g.textAlign = 'left'; g.fillText('WTHR 200', x + 22, y + h / 2 + 1);
    g.font = '18px Arial, Helvetica, sans-serif'; g.fillStyle = '#c8ccd2'; g.fillText('LECTURE HALL', x + 180, y + h / 2 + 1); g.textAlign = 'center'; }
  { const [x, y, w, h] = CA.plaque, gr = g.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, '#8d6c3c'); gr.addColorStop(1, '#4f3a1f'); g.fillStyle = gr; g.fillRect(x, y, w, h);
    g.strokeStyle = '#c9a868'; g.lineWidth = 3; g.strokeRect(x + 5, y + 5, w - 10, h - 10);
    const L = (t, yy, px) => { g.font = `600 ${px}px Georgia, "Times New Roman", serif`; g.fillStyle = '#3a2a14'; g.fillText(t, x + w / 2 + 1, yy + 1); g.fillStyle = '#ecd298'; g.fillText(t, x + w / 2, yy); };
    L('LEIGHTY COMMONS', y + 34, 24); g.fillStyle = '#c9a868'; g.fillRect(x + 60, y + 52, w - 120, 2);
    L('R. B. WETHERILL LABORATORY OF CHEMISTRY', y + 74, 13); L('DEPARTMENT OF CHEMISTRY  -  PURDUE UNIVERSITY', y + 96, 11); }
  { const [x, y, w, h] = CA.board; // whiteboard: half-erased marker
    g.fillStyle = '#f7f7f4'; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(120,130,150,0.08)'; for (let k = 0; k < 8; k++) g.fillRect(x + 20 + k * 34, y + 30 + (k % 3) * 40, 60, 24);
    g.textAlign = 'left'; g.font = '20px "Comic Sans MS", "Marker Felt", Arial, sans-serif';
    g.fillStyle = '#1f3c8a'; g.fillText('PV = nRT', x + 18, y + 34); g.fillStyle = '#b02a2a'; g.fillText('dG = dH - T dS', x + 150, y + 34);
    g.fillStyle = '#222'; g.fillText('K = [C][D] / [A][B]', x + 18, y + 84); g.fillStyle = '#1f6a3a'; g.fillText('pH = -log[H+]', x + 18, y + 134);
    g.textAlign = 'center'; }
  { const [x, y, w, h] = CA.kiosk;
    g.fillStyle = '#13233a'; g.fillRect(x, y, w, h); g.fillStyle = '#cfb991'; g.fillRect(x, y, w, 18);
    g.fillStyle = '#13233a'; g.font = 'bold 12px Arial, Helvetica, sans-serif'; g.fillText('PURDUE CHEMISTRY', x + w / 2, y + 10);
    g.fillStyle = '#ffffff'; g.font = 'bold 16px Arial, Helvetica, sans-serif'; g.fillText('RESEARCH', x + w / 2, y + 48); g.fillText('SPOTLIGHT', x + w / 2, y + 68);
    const r = rng(61); for (let k = 0; k < 9; k++) { g.fillStyle = ['#2fb6c0', '#9cc83c', '#f2f2f2'][k % 3]; g.beginPath(); g.arc(x + 20 + r() * 150, y + 90 + r() * 28, 3 + r() * 5, 0, 7); g.fill(); } }
  put(g, CA.screen, 512, 288, drawScreen);
}
function drawAcoustic(g) { // four block compositions in the photo's palette (i01: greys, navy, mid-blue, white), 256 x 256 frame
  const G = '#a9adb1', P = '#c6c9cc', W = '#ecedec', N = '#232a3c', Bl = '#4d7fd8';
  const comp = [
    [[0, 0, 128, 128, G], [40, 0, 30, 24, N], [94, 0, 34, 34, Bl], [52, 44, 16, 14, Bl], [0, 44, 30, 40, P], [56, 80, 44, 48, N], [0, 106, 22, 22, N]],
    [[0, 0, 128, 128, W], [0, 0, 48, 26, N], [0, 26, 44, 8, Bl], [62, 0, 40, 42, N], [102, 0, 8, 128, Bl], [0, 34, 44, 46, G], [0, 80, 44, 48, N], [44, 26, 8, 102, Bl], [112, 82, 16, 46, N]],
    [[0, 0, 128, 128, P], [0, 0, 36, 36, N], [36, 0, 10, 70, Bl], [70, 18, 58, 50, W], [86, 30, 26, 26, N], [0, 70, 70, 58, G], [18, 88, 30, 30, N], [100, 92, 28, 36, Bl]],
    [[0, 0, 128, 128, G], [0, 0, 60, 60, W], [14, 14, 32, 32, N], [60, 0, 68, 14, Bl], [84, 40, 44, 44, N], [0, 84, 128, 10, Bl], [30, 94, 50, 34, P], [108, 94, 20, 34, N]],
  ];
  comp.forEach((rs, q) => {
    const ox = (q % 2) * 128, oy = Math.floor(q / 2) * 128;
    for (const [x, y, w, h, col] of rs) { g.fillStyle = col; g.fillRect(ox + x, oy + y, w, h); }
    g.fillStyle = 'rgba(60,64,70,0.35)'; // fine reveals between the fabric blocks, a light edge round the panel
    for (const [x, y, w, h] of rs.slice(1)) { g.fillRect(ox + x, oy + y, w, 1.2); g.fillRect(ox + x, oy + y, 1.2, h); }
    g.fillStyle = '#dfe1e2'; g.fillRect(ox, oy + 126, 128, 2); g.fillRect(ox + 126, oy, 2, 128); g.fillRect(ox, oy, 128, 2); g.fillRect(ox, oy, 2, 128);
  });
}
function drawMosaic(g) { // glass mosaic: 16 x 16 tiles per 0.8 m in teal, green and white (128 x 128 frame)
  const r = rng(47), P = ['#2f8f9a', '#3aa6a0', '#7cc4b8', '#e8efe9', '#9cc83c', '#1f6f7a', '#cfe3dc'];
  g.fillStyle = '#c8c4bc'; g.fillRect(0, 0, 128, 128);
  for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { g.fillStyle = P[Math.floor(r() * P.length)]; g.fillRect(i * 8 + 1, j * 8 + 1, 6.4, 6.4); }
}
function drawExit(g) { // 128 x 54 frame
  g.fillStyle = '#120808'; g.fillRect(0, 0, 128, 54);
  g.strokeStyle = '#7a1010'; g.lineWidth = 3; g.strokeRect(3, 3, 122, 48);
  g.fillStyle = '#ff2a1e'; g.font = 'bold 34px Arial, Helvetica, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('EXIT', 64, 29);
}
function drawDisplay(g) { // department display (photo i15): a field of blue and white dots, photo panels with yellow labels (1024 x 432 frame)
  const r = rng(53);
  const gr = g.createLinearGradient(0, 0, 0, 432); gr.addColorStop(0, '#1d44a8'); gr.addColorStop(1, '#16348a'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 432);
  const P = ['#f2f5fb', '#d6e2f6', '#9fbcec', '#5d8ee0', '#3266cc', '#2350b4'];
  for (let j = 0; j < 15; j++) for (let i = 0; i < 35; i++) { // dots on a 30 px grid, whiter towards the middle and the top
    const x = 15 + i * 29.4, y = 15 + j * 29, w = Math.max(0, 1 - Math.abs(x - 560) / 620) * 0.6 + (1 - y / 432) * 0.3;
    const k = Math.max(0, Math.min(5, Math.floor((1 - w) * 5 + (r() - 0.5) * 3)));
    g.fillStyle = P[k]; g.beginPath(); g.arc(x, y, 11.5 + r() * 2, 0, 7); g.fill();
  }
  const panel = (x, y, w, h, c0, c1, fn) => { // a photo panel: gradient ground, a motif, a yellow caption plate below
    g.fillStyle = '#0e1626'; g.fillRect(x - 3, y - 3, w + 6, h + 6);
    const pg = g.createLinearGradient(x, y, x + w, y + h); pg.addColorStop(0, c0); pg.addColorStop(1, c1); g.fillStyle = pg; g.fillRect(x, y, w, h);
    if (fn) fn(x, y, w, h);
    g.fillStyle = '#e8c63a'; g.fillRect(x + w * 0.25, y + h + 8, Math.max(34, w * 0.4), 18); g.fillStyle = '#3a3220'; g.fillRect(x + w * 0.25 + 4, y + h + 14, Math.max(26, w * 0.4 - 8), 2);
  };
  panel(110, 150, 120, 80, '#8fbf5a', '#3e7a34', (x, y, _w, h) => { g.fillStyle = '#c8e6a0'; for (let k = 0; k < 14; k++) g.fillRect(x + 6 + k * 8, y + 20 + (k % 3) * 6, 3, h - 26); }); // plants
  panel(190, 40, 70, 60, '#e8c0a0', '#a04a3a');
  panel(280, 40, 80, 70, '#f0a080', '#7a3a5a', (x, y) => { g.fillStyle = '#f6e0c8'; g.beginPath(); g.arc(x + 30, y + 34, 14, 0, 7); g.fill(); });
  panel(400, 90, 150, 100, '#1a2a44', '#0a1220', (x, y, w, h) => { g.fillStyle = '#4ad0f0'; g.fillRect(x + 10, y + 10, w - 20, h - 20); g.fillStyle = '#0a2a5a'; g.fillRect(x + 40, y + 30, 30, 50); g.fillStyle = '#e8f8ff'; g.fillRect(x + 90, y + 24, 30, 6); g.fillRect(x + 90, y + 40, 24, 6); }); // the screen
  panel(580, 20, 90, 100, '#5ac0e0', '#3a2a6a', (x, y) => { g.strokeStyle = '#e04a8a'; g.lineWidth = 4; g.beginPath(); g.moveTo(x + 10, y + 70); g.bezierCurveTo(x + 30, y + 10, x + 60, y + 90, x + 80, y + 30); g.stroke(); });
  panel(700, 20, 80, 70, '#f0e8d0', '#c08a40');
  panel(560, 150, 80, 70, '#7a2a8a', '#2a6a3a');
  panel(680, 110, 90, 90, '#e8b060', '#6a4a20', (x, y) => { g.fillStyle = '#4a3010'; for (let k = 0; k < 9; k++) { g.beginPath(); g.arc(x + 20 + (k % 3) * 25, y + 22 + Math.floor(k / 3) * 22, 7, 0, 7); g.fill(); } }); // cookies
  panel(590, 260, 170, 110, '#e8f4fb', '#6aa8d8', (x, y, w, h) => { g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(x, y + h); g.lineTo(x + 50, y + 50); g.lineTo(x + 90, y + 80); g.lineTo(x + 130, y + 40); g.lineTo(x + w, y + h); g.fill(); }); // ice
  g.fillStyle = '#ffffff'; g.font = 'bold 28px Arial, Helvetica, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.fillText('Making', 430, 40); g.fillText('Molecules', 430, 72); g.fillText('Climate', 640, 410);
  g.fillStyle = '#f2f5fb'; g.font = 'bold 22px Arial, Helvetica, sans-serif'; ['H', 'B', 'C'].forEach((s, i) => { g.fillText(s, 30 + i * 30, 70); });
}
// atlas B, part 1 (starts clear): acoustic panels, mosaic (4 identical tiles: 3.2 m x 0.8 m), fluted glass (8 flutes, 0.6 m),
// atom colours (C dark hub, N green, O pink, H cyan), EXIT
function drawB1(g) {
  put(g, CB.acoustic, 256, 256, drawAcoustic);
  for (let i = 0; i < 4; i++) put(g, [CB.mosaic[0] + i * 128, CB.mosaic[1], 128, 128], 128, 128, drawMosaic);
  { const [x, y, , h] = CB.flute;
    for (let i = 0; i < 8; i++) { const gr = g.createLinearGradient(x + i * 32, 0, x + i * 32 + 32, 0); gr.addColorStop(0, '#7a776e'); gr.addColorStop(0.5, '#fbf6ea'); gr.addColorStop(1, '#7a776e'); g.fillStyle = gr; g.fillRect(x + i * 32, y, 32, h); } }
  ['#30343a', '#46d06a', '#ff5aa8', '#5ae0ff'].forEach((col, k) => { const [x, y] = CB.glow(k); g.fillStyle = col; g.fillRect(x, y, 64, 64); g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(x + 16, y + 12, 20, 16); });
  put(g, CB.exit, 128, 54, drawExit);
}
// atlas B, part 2: the neon line (clear ground), door plaques, the department display
function drawB2(g) {
  put(g, CB.neon, 1024, 64, (q) => {
    q.font = '600 40px "Trebuchet MS", Arial, Helvetica, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; // teal neon (i15)
    q.shadowColor = 'rgba(40,236,196,0.95)'; q.shadowBlur = 12; q.fillStyle = '#9ff8e4';
    q.fillText('Shaping the Future Through Chemistry', 512, 34); q.shadowBlur = 4; q.fillText('Shaping the Future Through Chemistry', 512, 34);
  });
  g.textAlign = 'center'; g.textBaseline = 'middle';
  SIGNS.forEach((s, i) => {
    const [x, y, w, h] = CB.plaque(i);
    g.fillStyle = '#2c3036'; g.fillRect(x, y, w, h); g.fillStyle = '#cfb991'; g.fillRect(x + 6, y + 8, 4, h - 16);
    g.fillStyle = '#ffffff'; g.font = `bold ${s.length > 3 ? 26 : 34}px Arial, Helvetica, sans-serif`; g.fillText(s, x + w / 2 + 6, y + h / 2 + 2);
  });
  put(g, CB.display, 1024, 432, drawDisplay);
}
function canvasOf(...fns) { const c = cv(AT, AT), g = c.getContext('2d'); for (const f of fns) f(g); return c; }

/**
 * world: the lazy materials as warm steps (hotspots.js warmList: one item at a time, ~4 ms a frame): the tile and slat
 * canvases, each atlas in two halves, then the materials; mats() returns them (made now if the warm never ran).
 */
export function wetherillInteriorWarm() {
  const tx = {};
  let mats = null;
  const steps = hasDOM ? [
    () => { tx.tile ??= tileTexture(); },
    () => { tx.slat ??= slatTexture(); },
    () => { if (!tx.A) tx.cA ??= canvasOf(drawA1); },
    () => { if (!tx.A) { tx.cA ??= canvasOf(drawA1); drawA2(tx.cA.getContext('2d')); tx.A = ctex(tx.cA); tx.cA = null; } },
    () => { if (!tx.B) tx.cB ??= canvasOf(drawB1); },
    () => { if (!tx.B) { tx.cB ??= canvasOf(drawB1); drawB2(tx.cB.getContext('2d')); tx.B = ctex(tx.cB); tx.cB = null; } },
  ] : [];
  const make = () => (mats ??= wetherillInteriorMats(tx));
  return { warm: [...steps, make], mats: make };
}

const POFF = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
/** interior materials (lazy pass only): six own textures (tile, slat, oak, marble, atlases A and B); tx: made ahead */
export function wetherillInteriorMats(tx = {}) {
  const m = (color, roughness = 0.85, o = {}) => { const s = std({ color, roughness, ...o }); s.userData.interior = true; s.userData.lampLit = true; return s; };
  const mapped = (s, t, rx, ry = rx) => { if (t) { s.map = t; t.repeat.set(rx, ry); } return s; };
  const emi = (color, i) => m(0xffffff, 0.5, { emissive: color, emissiveIntensity: i });
  const get = (k, fn) => { if (!hasDOM) return null; tx[k] ??= fn(); return tx[k]; };
  const canvasMat = (t, base, rough, ei = 0, o = {}) => {
    const s = m(t ? 0xffffff : base, rough, { ...o, ...(ei > 0 ? (t ? { emissive: 0xffffff, emissiveIntensity: ei, emissiveMap: t } : { emissive: base, emissiveIntensity: 0.5 }) : {}) });
    if (t) s.map = t;
    return s;
  };
  const A = get('A', () => ctex(canvasOf(drawA1, drawA2))), Bt = get('B', () => ctex(canvasOf(drawB1, drawB2)));
  const neon = m(0xffffff, 0.5, { transparent: true, depthWrite: false, emissive: 0xffffff, emissiveIntensity: 1.4, ...POFF });
  if (Bt) { neon.map = Bt; neon.emissiveMap = Bt; } else neon.opacity = 0;
  const glass = clearArchGlassMaterial({ name: 'wthr_int_glass', minAlpha: 0.08, maxAlpha: 0.6 });
  glass.userData.interior = true;
  const lightS = emi(0xfff6e8, 1.5);
  return {
    tile: mapped(m(hasDOM ? 0xffffff : 0xd6ccba, 0.45, { envMapIntensity: 0.5 }), get('tile', tileTexture), 1 / 2.4),
    tileB: m(0x5d5a55, 0.5, POFF),
    // plaster: almost no probe (the lawn and sky in front of the pavilion tinted walls and ceilings green), warm self-light
    wall: m(0xebe5da, 0.9, { emissive: 0xfff2e2, emissiveIntensity: 0.09, envMapIntensity: 0.06 }),
    teal: m(0x2f8f9a, 0.8, { envMapIntensity: 0.4 }),
    ceil: m(0xf2eee6, 0.92, { emissive: 0xfff2e2, emissiveIntensity: 0.16, envMapIntensity: 0.05 }),
    // Room 200: white ceiling (i01); the high downward face mostly sees the green ground fill, so a touch of red and more self-light
    ceilH: m(0xfaeef0, 0.92, { emissive: 0xfff8f2, emissiveIntensity: 0.34, envMapIntensity: 0 }),
    slat: mapped(m(hasDOM ? 0xffffff : 0xbf9060, 0.7), get('slat', slatTexture), 1 / 1.6, 1),
    marbleR: mapped(m(0x6e3a36, 0.3), T('hifi/univ/marble.jpg'), 1 / 1.8),
    steel: m(0xb8bcc0, 0.35, { metalness: 0.7 }),
    dark: m(0x1e2226, 0.6), bronze: m(0x8a6438, 0.38, { metalness: 0.55 }), grey: m(0x9a9c9e, 0.75),
    counterTop: m(0xeceae4, 0.35), counter: m(0x2c3a40, 0.55), upholster: m(0x2a8290, 0.9), chair: m(0x9cc83c, 0.6),
    oak: mapped(m(0xf0c88e, 0.5), T('hifi/univ/oak.jpg'), 1 / 1.2), // light oak (the doors in i15 / i16)
    trim: m(0x3a4250, 0.6), carpet: m(0x4a5260, 0.95), seat: m(0x2e3440, 0.85),
    lightS, light: lightS, shade: emi(0xffe6c4, 1.3), day: emi(0xdfe6ea, 0.72),
    atlas: canvasMat(A, 0x2a2e34, 0.6, 0.14), atlasE: canvasMat(A, 0x2a2e34, 0.6, 0.9),
    deco: canvasMat(Bt, 0x6a6e74, 0.7), decoE: canvasMat(Bt, 0x46d06a, 0.5, 1.0),
    neon, glass,
  };
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cellUV = ([x, y, w, h]) => [(x + 0.5) / AT, 1 - (y + h - 0.5) / AT, (x + w - 0.5) / AT, 1 - (y + 0.5) / AT];

// Room 200 rake (plan: the rows step down north to the stage, \"DN\" arrows in the two aisles on the doors; depth / rise inferred):
// the cross aisle at the door sill to ZA, fifteen 1.0 m rows of 0.25 m, then the stage; aisles split each row into two 0.125 m
// half steps (the 0.22 m step-up), banks between and beside them
const ZA = 15.6, TR = 1.0, RISE = 0.25, ROWS = 15, ST0 = ZA + ROWS * TR, HZ = 36, SEAT = 0.55;
const AIS = [[-4.83, -3.63], [3.63, 4.83]], BANKS = [[-9.28, -4.83], [-3.63, 3.63], [4.83, 9.26]];
const rowZ = (i) => [i < 0 ? 13.92 : ZA + i * TR, ZA + (i + 1) * TR];
const rowT = (i) => F2 - (i + 1) * RISE;

/**
 * The whole interior on kit K (createInterior with origin [XC, ZP], yaw pi, base LAND). dry: colliders, lights, nav only (the
 * eager pass in wetherill.js); otherwise geometry only (the lazy build). Deterministic: both passes walk one plan.
 */
export function* wetherillPlan(K, dry = false) { // world: a generator (yields between small steps: the lazy build runs in ~3 ms slices)
  const B = (k) => K.buf(k);
  const Q = (Bf, a, b, c, d, n, uvs) => { if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bf.q(a, b, c, d, 1, 1, uvs); else Bf.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]]); };
  const Tu = (Bf, a, b, c, n, ua, ub, uc) => { if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bf.tri(a, b, c, ua, ub, uc); else Bf.tri(a, c, b, ua, uc, ub); };
  const Tn = (Bf, a, b, c, n) => Tu(Bf, a, b, c, n, [a[0], a[2]], [b[0], b[2]], [c[0], c[2]]);
  /** vertical quad p -> q (local [x,z]) from y0 to y1 facing n [nx,nz]; metre uvs */
  const Vq = (Bf, p, q, y0, y1, n, u0 = 0) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]); Q(Bf, [p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], [n[0], 0, n[1]], [[u0, y0], [u0 + L, y0], [u0 + L, y1], [u0, y1]]); };
  /** horizontal quad over four [x,z] points at y facing up (1) or down (-1) */
  const Hq = (Bf, a, b, c, d, y, up) => Q(Bf, [a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], [d[0], y, d[1]], [0, up, 0], [a, b, c, d]);
  const bx = (Bf, x0, y0, z0, x1, y1, z1) => K.box(Bf, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0));
  const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const HR = (Bf, x0, z0, x1, z1, y, up) => Hq(Bf, [x0, z0], [x1, z0], [x1, z1], [x0, z1], y, up);
  /** flat plate centred at (x,y,z) facing [nx,nz], w x h, uv rect [u0,v0,u1,v1] */
  const plate = (Bf, x, y, z, nx, nz, w, h, uv = [0, 0, 1, 1]) => {
    const rx = (nz * w) / 2, rz = (-nx * w) / 2;
    Q(Bf, [x - rx, y - h / 2, z - rz], [x + rx, y - h / 2, z + rz], [x + rx, y + h / 2, z + rz], [x - rx, y + h / 2, z - rz], [nx, 0, nz],
      [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]]);
  };
  /** vertical n-gon prism, sides + optional caps (lazy only) */
  const prism = (Bf, cx, cz, r, n, y0, y1, o = {}) => {
    if (dry) return;
    const P = (i, y) => { const a = ((i % n) / n) * Math.PI * 2 + Math.PI / n; return [cx + Math.sin(a) * r, y, cz + Math.cos(a) * r]; };
    for (let i = 0; i < n; i++) {
      const am = ((i + 0.5) / n) * Math.PI * 2 + Math.PI / n, s0 = (i / n) * Math.PI * 2 * r, s1 = ((i + 1) / n) * Math.PI * 2 * r;
      if (o.sides !== false) Q(Bf, P(i, y0), P(i + 1, y0), P(i + 1, y1), P(i, y1), [Math.sin(am), 0, Math.cos(am)], [[s0, y0], [s1, y0], [s1, y1], [s0, y1]]);
      if (o.top !== false) Tn(Bf, [cx, y1, cz], P(i, y1), P(i + 1, y1), [0, 1, 0]);
      if (o.bot !== false) Tn(Bf, [cx, y0, cz], P(i, y0), P(i + 1, y0), [0, -1, 0]);
    }
  };
  /** ellipsoid (uv sphere); uvc: one constant uv (an atlas colour cell) (lazy only) */
  const orb = (Bf, cx, cy, cz, rx, ry, rz, uvc = null, seg = 10, rings = 6) => {
    if (dry) return;
    const P = (i, j) => { const th = (j / rings) * Math.PI, ph = (i / seg) * Math.PI * 2; return [cx + Math.sin(th) * Math.cos(ph) * rx, cy + Math.cos(th) * ry, cz + Math.sin(th) * Math.sin(ph) * rz]; };
    const UV = (i, j) => uvc || [i / seg, 1 - j / rings];
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) {
      const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1), mid = [(a[0] + c[0]) / 2 - cx, (a[1] + c[1]) / 2 - cy, (a[2] + c[2]) / 2 - cz];
      if (j > 0) Tu(Bf, a, b, c, mid, UV(i, j), UV(i + 1, j), UV(i + 1, j + 1));
      if (j < rings - 1) Tu(Bf, a, c, d, mid, UV(i, j), UV(i + 1, j + 1), UV(i, j + 1));
    }
  };
  const mid = (c) => { const u = cellUV(c); return [(u[0] + u[2]) / 2, (u[1] + u[3]) / 2]; };
  const WL = B('wall'), DK = B('dark'), ST = B('steel'), OK = B('oak'), TM = B('trim'), GL = B('glass'), LS = B('lightS'), GR = B('grey'), CT = B('counterTop');
  const ATL = B('atlas'), AE = B('atlasE'), DC = B('deco'), DE = B('decoE'), CP = B('carpet'), SE = B('seat'), TL = B('teal'), SH = B('shade');
  const ROOMS = WTHR_ROOMS;
  const sq = (x, z, y, r = 0.15) => Hq(LS, [x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r], y, -1); // square downlight
  const grid = (x0, z0, x1, z1, y, e = 2.4) => { // downlights spread evenly over a rect
    const nx = Math.max(1, Math.round((x1 - x0) / e)), nz = Math.max(1, Math.round((z1 - z0) / e));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) sq(x0 + ((i + 0.5) * (x1 - x0)) / nx, z0 + ((j + 0.5) * (z1 - z0)) / nz, y - 0.006);
  };
  /** EXIT sign on a wall at (x, y, z) facing [nx, nz]: trim box, the lit face */
  const exitSign = (x, y, z, nx, nz) => {
    const tx = Math.abs(nz) * 0.33, tz = Math.abs(nx) * 0.33;
    bx(TM, x - tx, y - 0.15, z - tz, x + tx + nx * 0.04, y + 0.15, z + tz + nz * 0.04);
    plate(DE, x + nx * 0.045, y, z + nz * 0.045, nx, nz, 0.6, 0.25, cellUV(CB.exit));
  };

  // ======================= floors + ceilings =======================
  for (const r of ROOMS) {
    if (r.door || r.ext) continue;
    if (!r.stair && !r.tiers) HR(B(r.fl), r.x0, r.z0, r.x1, r.z1, r.y0, 1);
    HR(B(r.ceil || 'ceil'), r.x0, r.z0, r.x1, r.z1, r.y1, -1);
  }
  HR(OK, -9.28, ST0, 9.26, HZ, HALL + 0.006, 1); // the stage (inferred: oak), just over the ground plane it stands on
  HR(DK, -1.0, 0.65, 1.0, 2.4, 0.004, 1); // walk-off mat inside the centre door
  yield;

  // ======================= walls: openings from the plan, windows, closed doors, base strip =======================
  const face = (r, side) => {
    const ax = side === 'W' || side === 'E' ? 'x' : 'z';
    const c = side === 'W' ? r.x0 : side === 'E' ? r.x1 : side === 'N' ? r.z0 : r.z1;
    const s = side === 'W' || side === 'N' ? 1 : -1;
    const a0 = ax === 'x' ? r.z0 : r.x0, a1 = ax === 'x' ? r.z1 : r.x1, y0 = r.y0, y1 = r.y1;
    const n = ax === 'x' ? [s, 0] : [0, s], tu = ax === 'x' ? [0, 1] : [1, 0], ntu = [-tu[0], -tu[1]];
    const pt = (u, d = 0) => (ax === 'x' ? [c - s * d, u] : [u, c - s * d]);
    const wb = (Bf, ua, ub, ya, yb, da, db) => { const p = pt(ua, da), q = pt(ub, db); bx(Bf, Math.min(p[0], q[0]), ya, Math.min(p[1], q[1]), Math.max(p[0], q[0]), yb, Math.max(p[1], q[1])); };
    const WM = B(r.wm || 'wall');
    const ops = [];
    for (const o of ROOMS) { // neighbour rooms on the far side of this wall line: openings / doorways
      if (o === r) continue;
      const oc = side === 'W' ? o.x1 : side === 'E' ? o.x0 : side === 'N' ? o.z1 : o.z0;
      if (Math.abs(oc - c) > 1e-3) continue;
      const u0 = Math.max(a0, ax === 'x' ? o.z0 : o.x0), u1 = Math.min(a1, ax === 'x' ? o.z1 : o.x1), v0 = Math.max(y0, o.y0), v1 = Math.min(y1, o.y1);
      if (u1 - u0 < 0.01 || v1 - v0 < 0.01) continue;
      ops.push({ u0, u1, v0, v1, kind: o.door || o.ext ? 'door' : 'open' });
    }
    for (const w of WTHR_SEE) {
      if (w.ax !== ax || Math.abs(w.i - c) > 1e-3 || w.u - w.w / 2 < a0 || w.u + w.w / 2 > a1 || w.v0 < y0 || w.v1 > y1) continue;
      ops.push({ u0: w.u - w.w / 2, u1: w.u + w.w / 2, v0: w.v0, v1: w.v1, d: w.d, kind: 'win' });
    }
    const key = `${r.id}:${side}`;
    const deco = (DECO[key] || []).map(([u, lab]) => ({ u, lab }));
    // wall, banded around the openings
    const ys = [...new Set([y0, y1, ...ops.flatMap((o) => [o.v0, o.v1])])].filter((y) => y >= y0 - 1e-6 && y <= y1 + 1e-6).sort((p, q) => p - q);
    for (let i = 0; i + 1 < ys.length; i++) {
      const ya = ys[i], yb = ys[i + 1]; if (yb - ya < 1e-4) continue;
      const cut = ops.filter((o) => o.v0 <= ya + 1e-6 && o.v1 >= yb - 1e-6).map((o) => [o.u0, o.u1]).sort((p, q) => p[0] - q[0]);
      let u = a0; for (const [c0, c1] of cut) { if (c0 > u + 1e-4) Vq(WM, pt(u), pt(c0), ya, yb, n, u); u = Math.max(u, c1); }
      if (u < a1 - 1e-4) Vq(WM, pt(u), pt(a1), ya, yb, n, u);
    }
    // windows: plaster reveals to the exterior glass, a white stool, the inner pane (the exterior glass is see-through)
    for (const o of ops) {
      if (o.kind !== 'win') continue;
      const d = o.d;
      Vq(WM, pt(o.u0), pt(o.u0, d), o.v0, o.v1, tu); Vq(WM, pt(o.u1), pt(o.u1, d), o.v0, o.v1, ntu);
      Hq(WM, pt(o.u0), pt(o.u1), pt(o.u1, d), pt(o.u0, d), o.v1, -1); Hq(CT, pt(o.u0), pt(o.u1), pt(o.u1, d), pt(o.u0, d), o.v0, 1);
      Vq(GL, pt(o.u0, d - 0.01), pt(o.u1, d - 0.01), o.v0, o.v1, n);
      wb(CT, o.u0 - 0.06, o.u1 + 0.06, o.v0 - 0.04, o.v0 + 0.005, -0.05, 0.01);
    }
    if (!dry) {
      for (const dc of deco) {
        const u = dc.u, base = y0;
        if (dc.lab === 'ELEV') { // brushed steel doors, the call button
          wb(ST, u - 0.6, u + 0.6, base, base + 2.3, -0.03, 0);
          wb(ST, u - 0.52, u - 0.005, base, base + 2.18, -0.045, -0.03); wb(ST, u + 0.005, u + 0.52, base, base + 2.18, -0.045, -0.03);
          wb(DK, u - 0.005, u + 0.005, base, base + 2.18, -0.04, -0.03);
          wb(ST, u + 0.72, u + 0.84, base + 1.0, base + 1.3, -0.015, 0);
          const p = pt(u + 0.78, -0.016); plate(LS, p[0], base + 1.18, p[1], n[0], n[1], 0.04, 0.04);
          continue;
        }
        if (dc.lab === 'GLZ') { // the glazed side doors of the pavilion (photo): dark frames, daylight through the glass, push bars
          const t = base + WTI.DOOR_TOP;
          wb(DK, u - 0.86, u - 0.8, base, t + 0.06, -0.05, 0); wb(DK, u + 0.8, u + 0.86, base, t + 0.06, -0.05, 0); wb(DK, u - 0.86, u + 0.86, t, t + 0.06, -0.05, 0);
          wb(DK, u - 0.03, u + 0.03, base, t, -0.05, 0);
          for (const [p0, p1] of [[u - 0.8, u - 0.03], [u + 0.03, u + 0.8]]) { wb(DK, p0, p1, base, base + 0.2, -0.05, 0); wb(DK, p0, p1, t - 0.1, t, -0.05, 0); wb(ST, p0 + 0.08, p1 - 0.08, base + 1.0, base + 1.04, -0.1, -0.05); }
          const p = pt(u, -0.004); plate(B('day'), p[0], (base + 0.2 + t - 0.1) / 2, p[1], n[0], n[1], 1.6, t - 0.3 - base);
          continue;
        }
        const hw = 0.45, ht = 2.15, steel = dc.lab === 'EXIT' || dc.lab === 'KIT';
        wb(TM, u - hw - 0.07, u - hw, base, base + ht + 0.07, -0.03, 0); wb(TM, u + hw, u + hw + 0.07, base, base + ht + 0.07, -0.03, 0);
        wb(TM, u - hw - 0.07, u + hw + 0.07, base + ht, base + ht + 0.07, -0.03, 0);
        wb(steel ? GR : OK, u - hw, u + hw, base, base + ht, -0.02, -0.002);
        let p = pt(u, -0.022);
        if (!steel) plate(DK, p[0], base + 1.55, p[1], n[0], n[1], 0.2, 0.6);
        wb(ST, u + hw - 0.16, u + hw - 0.06, base + 0.98, base + 1.02, -0.08, -0.02);
        if (dc.lab === 'EXIT') { p = pt(u, 0); exitSign(p[0], base + ht + 0.35, p[1], n[0], n[1]); }
        const i = SIGNS.indexOf(dc.lab);
        if (i >= 0) { p = pt(u + 0.72, -0.012); plate(DC, p[0], base + 1.5, p[1], n[0], n[1], 0.24, 0.12, cellUV(CB.plaque(i))); }
      }
      for (const [u, lab] of PLAQ[key] || []) { const p = pt(u, -0.012); plate(DC, p[0], y0 + 1.5, p[1], n[0], n[1], 0.24, 0.12, cellUV(CB.plaque(SIGNS.indexOf(lab)))); }
    }
    // dark base strip (not on the rake or the stairs)
    if (!r.tiers && !r.stair && !r.vis) {
      const hard = [];
      for (const o of ops) if (o.kind !== 'win' && o.v0 <= y0 + 0.05) hard.push([o.u0 - (o.kind === 'door' ? 0.09 : 0), o.u1 + (o.kind === 'door' ? 0.09 : 0)]);
      for (const dc of deco) { const g = dc.lab === 'GLZ' ? 0.86 : dc.lab === 'ELEV' ? 0.605 : 0.52; hard.push([dc.u - g, dc.u + g]); }
      hard.sort((p, q) => p[0] - q[0]);
      let u = a0;
      for (const [h0, h1] of hard) { if (h0 > u + 0.02) wb(TM, u, Math.min(h0, a1), y0, y0 + 0.12, -0.015, 0); u = Math.max(u, h1); }
      if (u < a1 - 0.02) wb(TM, u, a1, y0, y0 + 0.12, -0.015, 0);
    }
  };
  for (const r of ROOMS) {
    if (r.door || r.ext) continue;
    for (const side of ['W', 'E', 'N', 'S']) face(r, side);
    yield; // world: a room's four faces a step (the build runs ~3 ms slices)
  }

  // ======================= the doors of Room 200, the centre door =======================
  for (const r of ROOMS) {
    if (!r.door) continue;
    const A0 = r.x0, A1 = r.x1, C0 = r.z0, C1 = r.z1, xc = (A0 + A1) / 2; // thin in z
    Vq(OK, [A0, C0], [A0, C1], r.y0, r.y1, [1, 0]); Vq(OK, [A1, C0], [A1, C1], r.y0, r.y1, [-1, 0]);
    HR(WL, A0, C0, A1, C1, r.y1, -1);
    HR(B('tileB'), A0, C0, A1, C1, r.y0 + 0.004, 1);
    for (const [c0, c1] of [[C0 - 0.02, C0], [C1, C1 + 0.02]]) {
      bx(OK, A0 - 0.08, r.y0, c0, A0, r.y1 + 0.08, c1); bx(OK, A1, r.y0, c0, A1 + 0.08, r.y1 + 0.08, c1); bx(OK, A0 - 0.08, r.y1, c0, A1 + 0.08, r.y1 + 0.08, c1);
    }
    if (!dry) {
      for (const x of [A0 + 0.03, A1 - 0.03]) { // oak leaves standing open into the hall, push plates
        bx(OK, x - 0.025, r.y0 + 0.01, C1, x + 0.025, r.y1 - 0.04, C1 + (A1 - A0) / 2);
        bx(ST, x - 0.04, r.y0 + 1.0, C1 + 0.55, x + 0.04, r.y0 + 1.3, C1 + 0.65);
      }
      bx(DK, xc - 0.84, 4.44, C0 - 0.012, xc + 0.84, 4.76, C0); plate(ATL, xc, 4.6, C0 - 0.014, 0, -1, 1.6, 0.28, cellUV(CA.sign200)); // WTHR 200 (corridor side)
      exitSign(xc, 4.64, C1, 0, 1); // over the door inside the hall
    }
  }
  { // centre door: plaster liners to the exterior portal, head, steel threshold; the open leaves; EXIT; the Leighty Commons plaque
    const H = WTI.DOOR_HW, DT = WTI.DOOR_TOP;
    bx(WL, -H - 0.05, 0, 0.35, -H, DT, 0.59); bx(WL, H, 0, 0.35, H + 0.05, DT, 0.59);
    HR(WL, -H, 0.35, H, 0.59, DT, -1);
    bx(ST, -H, 0, 0.35, H, 0.008, 0.59);
    if (!dry) {
      for (const sx of [-1, 1]) {
        const x0 = Math.min(sx * H, sx * (H + 0.05)), x1 = Math.max(sx * H, sx * (H + 0.05));
        bx(DK, x0, 0.01, 0.59, x1, DT - 0.04, 0.65); bx(DK, x0, 0.01, 1.33, x1, DT - 0.04, 1.39);
        bx(DK, x0, 0.01, 0.65, x1, 0.2, 1.33); bx(DK, x0, DT - 0.14, 0.65, x1, DT - 0.04, 1.33);
        bx(ST, Math.min(sx * (H + 0.05), sx * (H + 0.1)), 1.0, 0.71, Math.max(sx * (H + 0.05), sx * (H + 0.1)), 1.04, 1.27);
      }
      exitSign(0, 2.72, 0.59, 0, 1);
      bx(B('bronze'), -4.35, 1.3, 2.1, -4.33, 1.7, 3.1); plate(ATL, -4.328, 1.5, 2.6, 1, 0, 0.96, 0.36, cellUV(CA.plaque));
    }
  }
  yield;

  // ======================= stairs: two flights up to the main floor, the half flight down =======================
  {
    const SS = { width: 2.12, tread: 0.279, mat: 'grey', riserMat: 'wall', stringerMat: 'wall', railMat: 'steel', surface: 'stone' };
    for (const sx of [-1, 1]) K.stairs({ ...SS, x: sx * 3.19, z: 4.58, dir: [0, 1], y0: 0, rise: F2 }); // 10 x 0.2, top edge z 7.37 (plan)
    K.stairs({ ...SS, width: 2.64, tread: 0.28, x: 0, z: 6.44, dir: [0, -1], y0: DN, rise: -DN }); // 5 x 0.2 down to the STAIR door
  }
  yield;

  // ======================= furniture helpers =======================
  const chair = (x, z, yaw, y0 = F2) => { // lime cafe chair facing yaw (0 = facing local -z)
    if (dry) return;
    const cs = Math.cos(yaw), sn = Math.sin(yaw), P = (u, v) => [x + u * cs + v * sn, z - u * sn + v * cs];
    const at = (u, v, w, d, ya, yb, Bf) => { const p = P(u, v); K.box(Bf, p[0], y0 + (ya + yb) / 2, p[1], w, yb - ya, d, yaw); };
    const CH = B('chair');
    at(0, 0, 0.44, 0.42, 0.43, 0.47, CH); at(0, 0.2, 0.42, 0.04, 0.47, 0.86, CH);
    for (const [u, v] of [[-0.19, -0.18], [0.19, -0.18], [-0.19, 0.18], [0.19, 0.18]]) at(u, v, 0.025, 0.025, 0, 0.43, ST);
  };
  const table = (x, z, y0 = F2) => { // white top on a steel pedestal, four lime chairs
    bx(CT, x - 0.45, y0 + 0.72, z - 0.45, x + 0.45, y0 + 0.76, z + 0.45);
    prism(ST, x, z, 0.04, 6, y0 + 0.02, y0 + 0.72, { top: false, bot: false }); prism(ST, x, z, 0.26, 8, y0, y0 + 0.02, { bot: false });
    chair(x, z - 0.62, Math.PI, y0); chair(x, z + 0.62, 0, y0); chair(x - 0.62, z, -Math.PI / 2, y0); chair(x + 0.62, z, Math.PI / 2, y0);
    K.collide(rect(x - 0.48, z - 0.48, x + 0.48, z + 0.48), y0, y0 + 0.76, { surface: 'wood' });
  };
  const pendant = (x, z, y, r = 0.28) => { // dark drum on a cord, the lit underside
    if (!dry) K.beam(DK, [x, y + 0.3, z], [x, CC, z], 0.012);
    prism(DK, x, z, r, 12, y, y + 0.3, { bot: false }); prism(SH, x, z, r - 0.02, 12, y - 0.005, y, { top: false, sides: false });
  };
  const stool = (x, z, y0 = F2) => {
    prism(ST, x, z, 0.03, 6, y0, y0 + 0.72, { top: false, bot: false }); prism(ST, x, z, 0.2, 8, y0, y0 + 0.02, { bot: false });
    prism(B('chair'), x, z, 0.18, 10, y0 + 0.72, y0 + 0.78);
    K.collide(rect(x - 0.2, z - 0.2, x + 0.2, z + 0.2), y0, y0 + 0.78, { surface: 'metal' });
  };
  const counter = (x0, z0, x1, z1, y = F2) => { // dark kick, slate body, white top
    bx(DK, x0 + 0.04, y, z0 + 0.04, x1 - 0.04, y + 0.1, z1 - 0.04);
    bx(B('counter'), x0, y + 0.1, z0, x1, y + 0.92, z1);
    bx(CT, x0 - 0.03, y + 0.92, z0 - 0.03, x1 + 0.03, y + 0.96, z1 + 0.03);
    K.collide(rect(x0 - 0.03, z0 - 0.03, x1 + 0.03, z1 + 0.03), y, y + 0.96, { surface: 'wood' });
  };

  // ======================= Leighty Commons (west, main floor): the caffeine molecule, piers, tables =======================
  {
    // caffeine (1,3,7-trimethylxanthine): six ring N1 C2 N3 C4 C5 C6, five ring C4 C5 N7 C8 N9; O on C2 and C6, methyls on N1,
    // N3, N7, H on C8. Plane coordinates in bond lengths, scaled, tilted almost flat (the commons ceiling is 3.45 m over the
    // floor), turned and hung over the middle of the room (photos i11-i13)
    const S = 0.5, C0 = [9.4, 4.75, 4.3], RY = 0.35, TLT = 1.3, U0 = -0.6;
    const hx = (k) => { const a = Math.PI / 2 + (k * Math.PI) / 3; return [Math.cos(a), Math.sin(a)]; };
    const A = { C5: hx(5), C6: hx(0), N1: hx(1), C2: hx(2), N3: hx(3), C4: hx(4), N7: [1.817, 0.809], C8: [2.405, 0], N9: [1.817, -0.809] };
    const out = (p, c, L) => { const d = [p[0] - c[0], p[1] - c[1]], l = Math.hypot(d[0], d[1]); return [p[0] + (d[0] / l) * L, p[1] + (d[1] / l) * L]; };
    const R5 = [1.555, 0];
    const O6 = out(A.C6, [0, 0], 0.95), O2 = out(A.C2, [0, 0], 0.95), M1 = out(A.N1, [0, 0], 1.0), M3 = out(A.N3, [0, 0], 1.0), M7 = out(A.N7, R5, 1.0), H8 = out(A.C8, R5, 0.6);
    const W3 = (u, v, w = 0) => {
      const x = (u + U0) * S, y0 = v * S, z0 = w * S;
      const y = y0 * Math.cos(TLT) - z0 * Math.sin(TLT), z = y0 * Math.sin(TLT) + z0 * Math.cos(TLT);
      return [C0[0] + x * Math.cos(RY) + z * Math.sin(RY), C0[1] + y, C0[2] - x * Math.sin(RY) + z * Math.cos(RY)];
    };
    const atom = (p, kind, w = 0) => { const q = W3(p[0], p[1], w), r = kind === 3 ? 0.09 : 0.15; orb(DE, q[0], q[1], q[2], r, r, r, mid(CB.glow(kind))); };
    const bond = (p, q, w0 = 0, w1 = 0) => { if (!dry) K.beam(DK, W3(p[0], p[1], w0), W3(q[0], q[1], w1), 0.06); };
    const ring6 = ['C5', 'C6', 'N1', 'C2', 'N3', 'C4'], ring5 = ['C4', 'N9', 'C8', 'N7', 'C5'];
    for (let i = 0; i < 6; i++) bond(A[ring6[i]], A[ring6[(i + 1) % 6]]);
    for (let i = 0; i < 4; i++) bond(A[ring5[i]], A[ring5[i + 1]]);
    bond(A.C6, O6); bond(A.C2, O2); bond(A.N1, M1); bond(A.N3, M3); bond(A.N7, M7); bond(A.C8, H8);
    for (const [k, p] of Object.entries(A)) atom(p, k[0] === 'N' ? 1 : 0);
    atom(O6, 2); atom(O2, 2); atom(H8, 3);
    for (const [mN, mC] of [[A.N1, M1], [A.N3, M3], [A.N7, M7]]) { // methyl hydrogens: a tetrahedral fan round the N-C bond
      atom(mC, 0);
      const d = [mC[0] - mN[0], mC[1] - mN[1]], l = Math.hypot(d[0], d[1]), dn = [d[0] / l, d[1] / l], pp = [-dn[1], dn[0]];
      for (let k = 0; k < 3; k++) {
        const th = (k * Math.PI * 2) / 3, L = 0.62, h = [mC[0] + (dn[0] * 0.33 + pp[0] * 0.94 * Math.cos(th)) * L, mC[1] + (dn[1] * 0.33 + pp[1] * 0.94 * Math.cos(th)) * L], hw = 0.94 * Math.sin(th) * L;
        bond(mC, h, 0, hw); atom(h, 3, hw);
      }
    }
    if (!dry) for (const p of [O6, M7, M1, M3]) { const q = W3(p[0], p[1]); K.beam(ST, [q[0], q[1] + 0.12, q[2]], [q[0], CC, q[2]], 0.012); } // steel cables
  }
  yield;
  for (const [x, z] of [[13.5, 3.37], [13.5, 7.61]]) { // dark red marble piers where the commons rooms meet (photo i14), dark plinths
    bx(B('marbleR'), x - 0.35, F2 + 0.15, z - 0.35, x + 0.35, CC, z + 0.35); bx(DK, x - 0.38, F2, z - 0.38, x + 0.38, F2 + 0.15, z + 0.38);
    K.collide(rect(x - 0.38, z - 0.38, x + 0.38, z + 0.38), F2, CC, { surface: 'stone' });
  }
  for (const [x, z] of [[6.6, 2.6], [12.0, 2.6], [6.9, 6.3], [12.0, 6.2], [16.2, 5.6], [18.8, 6.6], [10.4, 9.0]]) pendant(x, z, 4.55);
  for (const [x, z] of [[7.4, 2.8], [11.6, 2.8], [11.6, 5.9], [16.2, 5.6], [18.8, 6.6], [11.4, 9.0]]) table(x, z);
  yield;

  // ======================= Leighty Commons: the department display wall, kiosks (west face of the lobby wall) =======================
  {
    const xf = 4.45;
    bx(DK, xf, F2, 1.3, xf + 0.25, F2 + 0.4, 6.9); K.collide(rect(xf, 1.3, xf + 0.25, 6.9), F2, F2 + 0.4, { surface: 'wood' });
    bx(DK, xf, F2 + 0.36, 1.26, xf + 0.04, F2 + 2.69, 6.94);
    plate(DC, xf + 0.045, F2 + 1.525, 4.1, 1, 0, 5.4, 2.25, cellUV(CB.display));
    plate(B('neon'), xf + 0.02, F2 + 3.0, 4.1, 1, 0, 4.8, 0.3, cellUV(CB.neon));
    bx(TL, xf, CC - 0.28, 0.59, xf + 0.03, CC, 7.61); // teal fascia under the ceiling
    for (const z of [2.0, 6.2]) { // two kiosks, the screen tilted up to the room
      const x = 6.2;
      bx(DK, x - 0.15, F2, z - 0.15, x + 0.15, F2 + 1.0, z + 0.15); bx(DK, x - 0.22, F2, z - 0.22, x + 0.22, F2 + 0.03, z + 0.22);
      if (!dry) {
        const ya = F2 + 1.0, yb = F2 + 1.3, xa = x + 0.2, xb2 = x - 0.2, u = cellUV(CA.kiosk), nn = [0.6, 0.8, 0];
        Q(DK, [xa, ya, z - 0.3], [xa, ya, z + 0.3], [xb2, yb, z + 0.3], [xb2, yb, z - 0.3], nn);
        Q(AE, [xa - 0.02, ya + 0.02, z + 0.26], [xa - 0.02, ya + 0.02, z - 0.26], [xb2 + 0.02, yb - 0.01, z - 0.26], [xb2 + 0.02, yb - 0.01, z + 0.26], nn, [[u[0], u[1]], [u[2], u[1]], [u[2], u[3]], [u[0], u[3]]]);
      }
      K.collide(rect(x - 0.24, z - 0.32, x + 0.24, z + 0.32), F2, F2 + 1.32, { surface: 'metal' });
    }
  }
  yield;

  // ======================= Leighty Commons: the Nobel niche (far west wall), the study counter =======================
  {
    const xf = 21.55, xi = 20.65;
    for (const [z0, z1] of [[4.0, 4.15], [8.85, 9.0]]) { bx(WL, xi, F2, z0, xf, F2 + 2.95, z1); K.collide(rect(xi, z0, xf, z1), F2, F2 + 2.95); }
    bx(WL, xi, F2 + 2.95, 4.0, xf, CC, 9.0);
    for (const z of [5.4, 7.4]) bx(LS, 20.95, F2 + 2.93, z - 0.12, 21.2, F2 + 2.95, z + 0.12);
    [[4.6, 0], [8.3, 1]].forEach(([z, k]) => { bx(DK, xf - 0.012, F2 + 0.88, z - 0.38, xf, F2 + 2.65, z + 0.38); plate(ATL, xf - 0.014, F2 + 1.765, z, -1, 0, 0.7, 1.63, cellUV(CA.banner(k))); });
    for (const [z0, z1, k] of [[5.1, 5.7, 'flute'], [6.05, 6.75, 'mosaic'], [7.1, 7.7, 'flute']]) { // backlit strips behind the busts
      const zc = (z0 + z1) / 2, w = z1 - z0;
      if (k === 'flute') plate(DE, xf - 0.01, F2 + 1.55, zc, -1, 0, w, 2.7, cellUV(CB.flute));
      else for (let j = 0; j < 4; j++) plate(DE, xf - 0.01, F2 + 0.2 + (j + 0.5) * 0.675, zc, -1, 0, w, 0.675, cellUV([CB.mosaic[0], CB.mosaic[1], 128, 128]));
    }
    for (const z of [5.4, 7.4]) { // bronze busts on grey pedestals
      bx(GR, 20.7, F2, z - 0.3, 21.4, F2 + 1.0, z + 0.3); bx(DK, 20.67, F2 + 1.0, z - 0.33, 21.43, F2 + 1.06, z + 0.33);
      const BZ = B('bronze'); // a bust: socle, chest cut square below the shoulders, neck, head with a jaw and a nose
      bx(DK, 20.93, F2 + 1.06, z - 0.09, 21.17, F2 + 1.14, z + 0.09);
      bx(BZ, 20.95, F2 + 1.14, z - 0.2, 21.15, F2 + 1.32, z + 0.2); orb(BZ, 21.05, F2 + 1.32, z, 0.1, 0.07, 0.2);
      prism(BZ, 21.05, z, 0.055, 8, F2 + 1.33, F2 + 1.45, { top: false, bot: false });
      orb(BZ, 21.04, F2 + 1.56, z, 0.1, 0.125, 0.085); orb(BZ, 20.99, F2 + 1.49, z, 0.06, 0.05, 0.06);
      bx(BZ, 20.92, F2 + 1.53, z - 0.012, 20.95, F2 + 1.58, z + 0.012);
      K.collide(rect(20.67, z - 0.33, 21.43, z + 0.33), F2, F2 + 1.7, { surface: 'stone' });
    }
    // study counter against the south wall of the west room, lime stools, element posters
    const zw = 9.85;
    bx(B('counter'), 16.8, F2, zw - 0.5, 20.5, F2 + 1.0, zw); bx(CT, 16.75, F2 + 1.0, zw - 0.6, 20.55, F2 + 1.05, zw);
    K.collide(rect(16.75, zw - 0.6, 20.55, zw), F2, F2 + 1.05, { surface: 'wood' });
    for (const x of [17.3, 18.3, 19.3, 20.1]) stool(x, zw - 0.95);
    [17.1, 17.85, 18.6, 19.35, 20.1].forEach((x, i) => { bx(DK, x - 0.33, F2 + 1.5, zw - 0.012, x + 0.33, F2 + 2.36, zw); plate(ATL, x, F2 + 1.93, zw - 0.014, 0, -1, 0.6, 0.75, cellUV(CA.poster(i))); });
  }
  yield;

  // ======================= the Catalyst Cafe (east, main floor) =======================
  {
    const xw = -13.57;
    counter(-11.0, 1.4, -10.4, 5.4); counter(-12.4, 5.4, -10.4, 6.0); // front counter with a return (staff behind)
    if (!dry) for (let k = 0; k < 5; k++) bx(OK, -10.4, F2 + 0.14, 1.5 + k * 0.78, -10.36, F2 + 0.88, 2.2 + k * 0.78); // oak panels, customer face
    bx(ST, -10.85, F2 + 0.96, 1.8, -10.55, F2 + 1.2, 2.15); // register
    bx(B('day'), -10.95, F2 + 0.96, 3.0, -10.5, F2 + 1.35, 4.4); bx(ST, -10.97, F2 + 1.35, 2.98, -10.48, F2 + 1.38, 4.42); // pastry case
    counter(xw, 1.0, -12.95, 5.0); // back counter: machines, the mosaic backsplash, the chalkboard menu
    for (let k = 0; k < 5; k++) plate(DC, xw + 0.012, F2 + 1.29, 1.4 + k * 0.8, 1, 0, 0.8, 0.66, cellUV([CB.mosaic[0], CB.mosaic[1], 128, 106]));
    bx(ST, -13.5, F2 + 0.96, 1.6, -13.05, F2 + 1.44, 2.4); bx(DK, -13.05, F2 + 1.12, 1.7, -12.97, F2 + 1.2, 2.3); // espresso machine
    bx(DK, -13.45, F2 + 0.96, 2.8, -13.15, F2 + 1.38, 3.05); bx(ST, -13.5, F2 + 0.96, 3.4, -13.1, F2 + 1.5, 3.9); bx(DK, -13.45, F2 + 0.96, 4.3, -13.15, F2 + 1.28, 4.8);
    bx(OK, xw, F2 + 1.8, 1.8, xw + 0.02, F2 + 3.12, 4.4); plate(ATL, xw + 0.022, F2 + 2.46, 3.1, 1, 0, 2.4, 1.2, cellUV(CA.menu));
    for (const x of [-12.2, -10.0, -7.8, -5.6]) bx(LS, x - 0.05, CC - 0.03, 1.2, x + 0.05, CC, 7.0); // linear lights in the slats
    for (const z of [2.2, 3.4, 4.6]) pendant(-10.7, z, F2 + 2.62, 0.16);
    plate(ATL, -4.46 - 0.012, F2 + 2.2, 4.1, -1, 0, 2.4, 0.6, cellUV(CA.logo)); // the logo on the lobby wall
    for (const [x, z] of [[-8.6, 2.4], [-5.7, 2.4], [-8.6, 5.0], [-5.5, 5.4]]) table(x, z);
  }
  yield;

  // ======================= corridor: the curved bench nook between the doors of Room 200 (plan) =======================
  {
    const zw = 13.46, hw = 2.6, N = 8, dep = (x) => 0.45 + 0.3 * (1 - (x / hw) ** 2);
    for (let k = 0; k < N; k++) {
      const xa = -hw + (2 * hw * k) / N, xb = xa + (2 * hw) / N, za = zw - dep(xa), zb = zw - dep(xb);
      Hq(B('upholster'), [xa, za], [xb, zb], [xb, zw], [xa, zw], F2 + 0.45, 1);
      Q(B('upholster'), [xa, F2 + 0.2, za], [xb, F2 + 0.2, zb], [xb, F2 + 0.45, zb], [xa, F2 + 0.45, za], [za - zb, 0, xb - xa]);
      Q(DK, [xa, F2, za + 0.05], [xb, F2, zb + 0.05], [xb, F2 + 0.2, zb + 0.05], [xa, F2 + 0.2, za + 0.05], [za - zb, 0, xb - xa]);
      K.collide(rect(xa, Math.min(za, zb), xb, zw), F2, F2 + 0.45, { surface: 'wood' });
    }
    bx(GR, -hw, F2 + 0.45, zw - 0.1, hw, F2 + 1.3, zw); // grey tufted back
    if (!dry) for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) bx(TM, -2.2 + i * 0.88 - 0.02, F2 + 0.7 + j * 0.34 - 0.02, zw - 0.115, -2.2 + i * 0.88 + 0.02, F2 + 0.72 + j * 0.34, zw - 0.1);
    for (const sx of [-1, 1]) { const x0 = Math.min(sx * hw, sx * (hw + 0.15)), x1 = Math.max(sx * hw, sx * (hw + 0.15)); bx(TL, x0, F2, 12.6, x1, F2 + 2.9, zw); K.collide(rect(x0, 12.6, x1, zw), F2, F2 + 2.9); }
    bx(WL, -hw - 0.15, F2 + 2.9, 12.6, hw + 0.15, HC2, zw); // lowered soffit, downlights
    for (const x of [-1.6, 0, 1.6]) bx(LS, x - 0.12, F2 + 2.88, 12.92, x + 0.12, F2 + 2.9, 13.16);
  }
  yield;

  // ======================= Room 200: the rake (cross aisle, rows, half steps in the aisles), the stage riser =======================
  const SURF = 'concrete';
  for (let i = -1; i < ROWS; i++) {
    const [z0, z1] = rowZ(i), T = rowT(i), Tn1 = rowT(i + 1), zh = z1 - TR / 2, Th = T - RISE / 2;
    for (const [x0, x1] of BANKS) {
      HR(CP, x0, z0, x1, z1, T, 1); Vq(TM, [x0, z1], [x1, z1], Tn1, T, [0, 1]);
      bx(DK, x0, T - 0.03, z1 - 0.03, x1, T + 0.004, z1 + 0.004); // nosing
      K.collide(rect(x0, z0, x1, z1), HALL, T, { surface: SURF, noNav: true });
    }
    for (const [x0, x1] of AIS) {
      HR(CP, x0, z0, x1, zh, T, 1); HR(CP, x0, zh, x1, z1, Th, 1);
      Vq(TM, [x0, zh], [x1, zh], Th, T, [0, 1]); Vq(TM, [x0, z1], [x1, z1], Tn1, Th, [0, 1]);
      Vq(TM, [x0, zh], [x0, z1], Th, T, [1, 0]); Vq(TM, [x1, zh], [x1, z1], Th, T, [-1, 0]);
      bx(DK, x0, T - 0.03, zh - 0.03, x1, T + 0.004, zh + 0.004); bx(DK, x0, Th - 0.03, z1 - 0.03, x1, Th + 0.004, z1 + 0.004);
      K.collide(rect(x0, z0, x1, zh), HALL, T, { surface: SURF, noNav: true }); K.collide(rect(x0, zh, x1, z1), HALL, Th, { surface: SURF, noNav: true });
    }
    if (i % 4 === 3) yield;
  }
  yield;

  // ======================= Room 200: tablet seats in three banks (facing the stage) =======================
  const seatRow = (z0, T, banks) => {
    for (const [x0, x1] of banks) {
      const ns = Math.floor((x1 - x0 - 0.1) / SEAT), pad = (x1 - x0 - ns * SEAT) / 2;
      if (!dry) for (let k = 0; k < ns; k++) {
        const xc = x0 + pad + SEAT * (k + 0.5), xa = xc - 0.24, xb = xc + 0.24;
        bx(DK, xc - 0.03, T, z0 + 0.2, xc + 0.03, T + 0.42, z0 + 0.3);
        bx(SE, xa, T + 0.42, z0 + 0.14, xb, T + 0.5, z0 + 0.58);
        bx(SE, xa, T + 0.5, z0 + 0.06, xb, T + 1.0, z0 + 0.14);
        bx(OK, xb + 0.004, T + 0.3, z0 + 0.14, xb + 0.026, T + 0.66, z0 + 0.5);
      }
      if (!dry) for (const xe of [x0 + pad - 0.03, x1 - pad + 0.03]) bx(GR, xe - 0.025, T, z0 + 0.06, xe + 0.025, T + 0.9, z0 + 0.7);
      K.collide(rect(x0, z0 + 0.05, x1, z0 + 0.6), T, T + 1.0, { surface: 'metal', noNav: true });
    }
  };
  for (let i = 0; i < ROWS; i++) { seatRow(rowZ(i)[0], rowT(i), BANKS); if (i % 4 === 3) yield; }
  yield;

  // ======================= Room 200: the front wall, the stage, the side walls, the ceiling, the balcony =======================
  {
    const zf = HZ, Hy = (y) => HALL + y; // stage-relative heights
    bx(DK, -3.7, Hy(1.9), zf - 0.03, 3.7, Hy(6.15), zf); plate(AE, 0, Hy(4.025), zf - 0.035, 0, -1, 7.2, 4.05, cellUV(CA.screen)); // the screen
    for (const sx of [-1, 1]) {
      const xc = sx * 5.6;
      bx(ST, xc - 1.54, Hy(0.86), zf - 0.02, xc + 1.54, Hy(2.24), zf); plate(ATL, xc, Hy(1.55), zf - 0.024, 0, -1, 3.0, 1.3, cellUV(CA.board));
      bx(ST, xc - 1.5, Hy(0.84), zf - 0.08, xc + 1.5, Hy(0.88), zf);
      bx(DK, xc - 1.62, Hy(2.56), zf - 0.02, xc + 1.62, Hy(4.54), zf);
      if (sx > 0) plate(ATL, xc, Hy(3.55), zf - 0.024, 0, -1, 3.24, 1.9, cellUV(CA.periodic));
      else plate(DC, xc, Hy(3.55), zf - 0.024, 0, -1, 3.24, 1.9, cellUV([CB.acoustic[0], CB.acoustic[1], 256, 256]));
    }
    // demonstration bench (dark body, white top, sink, document camera) and the lectern
    bx(DK, -3.6, HALL, 32.83, 3.6, Hy(0.9), 33.73); bx(CT, -3.66, Hy(0.9), 32.77, 3.66, Hy(0.94), 33.79);
    bx(ST, 2.1, Hy(0.935), 33.05, 2.7, Hy(0.945), 33.5); prism(ST, 2.4, 33.6, 0.02, 6, Hy(0.94), Hy(1.25), { bot: false });
    bx(DK, -1.8, Hy(0.94), 33.05, -1.2, Hy(0.98), 33.45); if (!dry) K.beam(ST, [-1.5, Hy(0.98), 33.4], [-1.5, Hy(1.42), 33.3], 0.03); bx(DK, -1.6, Hy(1.4), 33.17, -1.4, Hy(1.48), 33.37);
    if (!dry) for (let k = 0; k < 4; k++) bx(TM, -3.4 + k * 1.8, Hy(0.12), 32.81, -2.0 + k * 1.8, Hy(0.82), 32.83);
    K.collide(rect(-3.66, 32.77, 3.66, 33.79), HALL, Hy(0.94), { surface: 'wood' });
    bx(OK, -4.7, HALL, 33.03, -4.1, Hy(1.06), 33.53); bx(OK, -4.74, Hy(1.06), 32.99, -4.06, Hy(1.12), 33.57);
    K.collide(rect(-4.74, 32.99, -4.06, 33.57), HALL, Hy(1.12), { surface: 'wood' });
    // side walls: grey band, fabric acoustic panels in grey, navy and blue blocks (i01; the four quadrants of the atlas cell)
    for (const [xw, nx] of [[-9.28, 1], [9.26, -1]]) {
      bx(GR, Math.min(xw, xw + nx * 0.03), 4.0, 18.87, Math.max(xw, xw + nx * 0.03), 4.4, zf);
      for (let k = 0; k < 6; k++) {
        const z = 20.5 + k * 2.7, q = k % 4;
        bx(GR, Math.min(xw, xw + nx * 0.04), 4.6, z - 1.22, Math.max(xw, xw + nx * 0.04), 7.04, z + 1.22);
        plate(DC, xw + nx * 0.042, 5.82, z, nx, 0, 2.4, 2.4, cellUV([CB.acoustic[0] + (q % 2) * 256, CB.acoustic[1] + Math.floor(q / 2) * 256, 256, 256]));
      }
    }
    for (const x of [-7.5, -2.5, 2.5, 7.5]) bx(LS, x - 0.06, HC - 0.04, 19.5, x + 0.06, HC, 35.5); // linear strips
    grid(-9.28, 13.92, 9.26, 18.87, BS);
    if (!dry) K.beam(ST, [0, 7.65, 24.0], [0, HC, 24.0], 0.05);
    bx(DK, -0.3, 7.4, 23.75, 0.3, 7.65, 24.25); prism(TM, 0, 24.27, 0.06, 8, 7.46, 7.56);
    // the rear balcony (visual): parapet, two risers, three rows of seats
    bx(WL, -9.28, BAL, 18.62, 9.26, BAL + 0.95, 18.87); bx(DK, -9.28, BAL + 0.95, 18.58, 9.26, BAL + 1.0, 18.9);
    bx(CP, -9.28, BAL, 14.0, 9.26, BAL + 0.7, 15.8); bx(CP, -9.28, BAL, 15.8, 9.26, BAL + 0.35, 17.0);
    for (const [z0, T] of [[14.6, BAL + 0.7], [15.8, BAL + 0.35], [17.2, BAL]]) seatRow(z0, T, [[-9.28, -0.6], [0.6, 9.26]]);
  }
  yield;

  // ======================= fixtures + fake light pools =======================
  if (!dry) {
    grid(-4.35, 0.59, 4.35, 4.58, CC); grid(2.13, 4.58, 4.25, 8.18, CC, 3); grid(-4.25, 4.58, -2.13, 8.18, CC, 3); grid(-1.32, 5.04, 1.32, 7.39, CC, 3);
    grid(4.45, 0.59, 13.5, 7.61, CC, 3.0); grid(6.22, 7.61, 13.5, 10.41, CC, 3.0); grid(13.5, 3.37, 20.65, 9.85, CC, 3.0);
    grid(-8.36, 8.18, 6.22, 12.6, HC2); grid(6.22, 10.41, 17.47, 13.46, HC2); grid(-13.89, 10.41, -8.36, 13.46, HC2); grid(-8.36, 7.61, -5.3, 8.18, HC2, 3);
    yield;
    const P1 = { y: F2 + 0.012, color: 0xfff0dc, intensity: 0.12 };
    K.lightPool(0, 2.6, 3.0, { ...P1, y: 0.012, sx: 1.2 });
    K.lightPool(9.0, 4.2, 3.6, P1); K.lightPool(17.2, 6.6, 2.8, P1); K.lightPool(-8.0, 4.0, 3.2, P1); K.lightPool(-10.7, 3.4, 1.6, { ...P1, sx: 0.8 });
    for (const x of [-6, -2, 2]) K.lightPool(x, 10.8, 1.8, P1);
    K.lightPool(11.9, 11.9, 1.6, P1); K.lightPool(-11.1, 11.9, 1.6, P1); K.lightPool(21.0, 6.4, 1.4, { ...P1, sx: 0.6 });
    K.lightPool(0, 33.0, 3.4, { ...P1, y: HALL + 0.012, sx: 1.6 });
  }
  yield;

  // ======================= lights (8, warm white) + nav + containment =======================
  if (dry) {
    const W = 0xfff0dc;
    K.light(0, 4.4, 2.6, { intensity: 14, distance: 12, color: W });
    K.light(9.0, 4.9, 4.2, { intensity: 14, distance: 13, color: W }); K.light(17.4, 4.9, 6.6, { intensity: 10, distance: 10, color: W });
    K.light(-9.0, 4.9, 4.0, { intensity: 12, distance: 11, color: 0xffe6c4 });
    K.light(-1.0, 4.5, 10.8, { intensity: 12, distance: 15, color: W });
    K.light(0, 5.0, 16.0, { intensity: 10, distance: 12, color: W });
    K.light(0, 8.6, 24.0, { intensity: 22, distance: 18, color: 0xf6f4ee }); K.light(0, 8.4, 32.0, { intensity: 18, distance: 14, color: 0xf6f4ee });
    const nw = (ax, az, bx2, bz, w) => { const a = K.toW(ax, az), b = K.toW(bx2, bz); K.navOpen.push([a[0], a[1], b[0], b[1], w]); };
    nw(0, 0.3, 0, 3.0, 1.2); nw(0, 3.0, 0, 7.0, 1.0);
    for (const sx of [-1, 1]) { nw(0, 3.0, sx * 3.19, 3.8, 1.0); nw(sx * 3.19, 3.8, sx * 3.19, 10.8, 1.0); nw(sx * 4.23, 10.8, sx * 4.23, 14.6, 0.9); nw(sx * 4.23, 14.6, sx * 4.23, 31.4, 0.9); }
    nw(-8.0, 10.8, 6.0, 10.8, 1.4); nw(-8.6, 14.6, 8.6, 14.6, 1.0); nw(-8.6, 31.4, 8.6, 31.4, 1.0); K.navDisc(0, 33.0, 2.0);
    nw(6.0, 9.3, 9.6, 9.3, 1.2); nw(9.6, 9.3, 9.6, 2.0, 1.2); nw(9.6, 5.0, 17.4, 7.2, 1.2);
    nw(-6.8, 10.8, -6.8, 7.0, 1.0); nw(-6.8, 7.0, -7.1, 1.6, 1.0);
    nw(6.0, 11.9, 16.8, 11.9, 1.2); nw(-8.0, 11.9, -13.2, 11.9, 1.2);
    K.navDisc(0, 2.6, 2.2); K.navDisc(9.4, 4.4, 2.4); K.navDisc(17.0, 7.2, 2.0); K.navDisc(-7.2, 3.8, 1.6);
    for (const r of ROOMS) if (!r.ext) K.interior({ x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1 }, r.y0 - 0.4, r.y1 + 0.1);
  }
}
