// Wiley Hall entrance lobby + the upper lounge (alt/dorms-north, interiors phase). Entered from the parking court through the
//   west lobby link's two-storey storefront (the hall generator's `store(..., { open: true })`: no vestibule, the leaves swung in).
//   Lobby (the link, x -593.3..-581.1): a double-height room, cream terrazzo with a dark border and a gold P medallion, plaster
//   walls over a teak wainscot, the front desk under the WILEY HALL board, brass mailboxes, a cork board, two cylinder pendants
//   per bay, and a straight stair along the court wall up to a landing and a doorway into the block. Upper lounge (the block's NW
//   corner, x -580.7..-566.5, z -265.3..-243.3, floor 2.85): the Exponent photos (waffle night, grilled cheese, Halloween): blue
//   carpet with a gold border band, navy walls with tall windows, pleated curtains and teak window seats with plaid cushions,
//   teak walls, plaid sofas round yellow ottomans, tub chairs, a study table, bistro tables with bentwood chairs, a grand piano
//   and a drum kit, a lay-in ceiling with can lights inside a white bulkhead. World x/z, hall-local y (the hall group sits at
//   baseY). Colliders eager (dry kit), meshes lazy (meshOnly kit).
// References: reference/alt/wiley/lobby/ (Exponent 2013, 2026 photos; needs-clearance). Canvas textures only.
import { CanvasTexture, DoubleSide, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from 'three';
import { createInterior } from './interior-kit.js';
import { currentTod } from '../../env/sky.js';

// lobby (link) and lounge (block) constants; y hall-local
const FL = 0.85, CL = 6.5, LX0 = -593.0, LX1 = -581.2, LZ0 = -258.1, LZ1 = -252.7; // lobby floor, ceiling, inner faces
const G0 = -590.0, G1 = -584.4, GT = 5.75, GZ = -258.22, D0 = -588.15, D1 = -586.25, DH = 3.25; // storefront hole, glass plane, door
const FU = 2.85, CU = 5.9, UX0 = -580.7, UX1 = -566.5, UZ0 = -265.3, UZ1 = -243.3; // lounge floor, ceiling, inner faces
const DZ0 = -254.25, DZ1 = -252.8, DY = 5.0; // doorway lobby landing -> lounge (x -581.2..-580.7)
const BK = 5.5, BD = 0.5; // lounge bulkhead underside, depth (N and W walls)
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// block windows on the lounge walls (hall blockFace: N bays of 3.705 m from x -581.1, W bays of 3.7077 m from z -265.7), clamped
const WIN_N = [[-580.6, -577.605, 3.86], [-577.185, -573.9, 3.86], [-573.48, -570.195, 3.86], [-569.775, -566.6, 4.2]];
const WIN_W = [[-265.2, -262.2], [-261.78, -258.495], [-250.66, -247.37], [-246.95, -243.66]];

// ---------------------------------------------------------------- canvas textures (built lazily, in build())
const cv = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const tex = (c, rx = 1, ry = 1) => { const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; t.colorSpace = SRGBColorSpace; return t; };
function rng(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function carpetTex() { // 2 m of the lounge carpet: dark blue-grey loop pile with flecks and a small diamond figure (seamless)
  const r = rng(31), c = cv(512, 512), g = c.getContext('2d'); g.fillStyle = '#384050'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(18,22,32,.28)' : 'rgba(120,130,150,.16)'; g.fillRect(r() * 512, r() * 512, 2, 2); }
  for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) {
    const x = i * 32 + 16, y = j * 32 + 16; g.fillStyle = (i + j) % 2 ? 'rgba(80,92,116,.7)' : 'rgba(26,30,42,.6)';
    g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x + 6, y); g.lineTo(x, y + 6); g.lineTo(x - 6, y); g.fill();
  }
  return tex(c, 1 / 2, 1 / 2);
}
function teakTex() { // 1.2 m of teak panelling: two vertical reddish veneer panels with dark joints, grain along v
  const r = rng(53), c = cv(512, 512), g = c.getContext('2d'); g.fillStyle = '#1e120a'; g.fillRect(0, 0, 512, 512);
  for (let p = 0; p < 2; p++) {
    const x0 = p * 256 + 3, w = 250, v = 0.92 + r() * 0.12; g.fillStyle = `rgb(${150 * v | 0},${78 * v | 0},${44 * v | 0})`; g.fillRect(x0, 0, w, 512);
    for (let k = 0; k < 120; k++) { const gx = x0 + r() * w, a = r() < 0.5 ? 'rgba(70,30,12,.22)' : 'rgba(220,150,100,.12)'; g.fillStyle = a; g.fillRect(gx, 0, 1 + r() * 3, 512); }
    for (let k = 0; k < 6; k++) { const gx = x0 + 30 + r() * (w - 60); g.strokeStyle = 'rgba(60,24,10,.25)'; g.lineWidth = 2; g.beginPath(); for (let y = 0; y <= 512; y += 8) g.lineTo(gx + 10 * Math.sin((y / 512) * 6.283 * (1 + k % 2) + k), y); g.stroke(); }
    const gl = g.createLinearGradient(x0, 0, x0 + w, 0); gl.addColorStop(0, 'rgba(0,0,0,.2)'); gl.addColorStop(0.5, 'rgba(255,220,180,.06)'); gl.addColorStop(1, 'rgba(0,0,0,.2)'); g.fillStyle = gl; g.fillRect(x0, 0, w, 512);
  }
  return tex(c, 1 / 1.2, 1 / 1.2);
}
function plaidTex() { // 0.6 m of the sofa plaid: cream ground, navy and grey bands both ways (seamless)
  const c = cv(512, 512), g = c.getContext('2d'); g.fillStyle = '#e4d8bc'; g.fillRect(0, 0, 512, 512);
  const bands = [[0, 110, '#26324a', 0.62], [150, 196, '#7a7c82', 0.5], [236, 248, '#26324a', 0.55], [300, 330, '#7a7c82', 0.45], [380, 392, '#9a2a22', 0.35], [430, 470, '#26324a', 0.5]];
  for (const [a, b, col, al] of bands) { g.globalAlpha = al; g.fillStyle = col; g.fillRect(a, 0, b - a, 512); g.fillRect(0, a, 512, b - a); }
  g.globalAlpha = 0.12; g.fillStyle = '#000'; for (let y = 0; y < 512; y += 4) g.fillRect(0, y, 512, 1); g.globalAlpha = 1;
  return tex(c, 1 / 0.6, 1 / 0.6);
}
// atlas 1024 x 512: paintings, posters, the P shield (floor and wall versions), desk sign, piano keys, mailboxes, the hall's
// name board, the cork board
const AW = 1024, AH = 512, auv = (x0, y0, x1, y1) => { const u0 = x0 / AW, u1 = x1 / AW, v1 = 1 - y0 / AH, v0 = 1 - y1 / AH; return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; };
const UV = {
  albers: auv(2, 2, 254, 254), paint: auv(258, 2, 510, 254), post: [auv(514, 2, 638, 178), auv(642, 2, 766, 178)],
  shieldF: auv(769, 1, 895, 127), shieldW: auv(897, 1, 1023, 127), desk: auv(770, 130, 1022, 190), keys: auv(768, 194, 1024, 254),
  mail: auv(2, 258, 510, 446), name: auv(2, 450, 510, 510), cork: auv(514, 258, 1022, 510),
};
function shield(g, cx, cy, s, corner) { // gold Purdue-style P shield on a dark round field
  g.fillStyle = corner; g.fillRect(cx - 64, cy - 64, 128, 128);
  g.fillStyle = '#1c1b1a'; g.beginPath(); g.arc(cx, cy, 62, 0, 7); g.fill();
  g.strokeStyle = '#c9a050'; g.lineWidth = 4; g.beginPath(); g.arc(cx, cy, 56, 0, 7); g.stroke();
  g.fillStyle = '#c9a050'; g.beginPath(); g.moveTo(cx - 30 * s, cy - 34 * s); g.lineTo(cx + 30 * s, cy - 34 * s); g.lineTo(cx + 30 * s, cy + 4 * s);
  g.quadraticCurveTo(cx + 26 * s, cy + 30 * s, cx, cy + 42 * s); g.quadraticCurveTo(cx - 26 * s, cy + 30 * s, cx - 30 * s, cy + 4 * s); g.closePath(); g.fill();
  g.fillStyle = '#111'; g.font = `bold ${54 * s | 0}px Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('P', cx, cy + 2 * s);
}
function atlasTex() {
  const r = rng(71), c = cv(AW, AH), g = c.getContext('2d'); g.fillStyle = '#141414'; g.fillRect(0, 0, AW, AH);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // Albers-style nested squares (lounge, over the piano)
  [['#d8a630', 0], ['#c0602a', 30], ['#8a2a22', 62], ['#e8c860', 94]].forEach(([col, m]) => { g.fillStyle = col; g.fillRect(m, m * 1.25, 256 - 2 * m, 256 - 2 * m - m * 0.5); });
  // abstract painting: navy field, teal and ochre gestures
  g.fillStyle = '#24344a'; g.fillRect(256, 0, 256, 256);
  for (let k = 0; k < 14; k++) { g.strokeStyle = ['#3f8a8a', '#d8a630', '#e8e0cc', '#9a3a2a'][k % 4]; g.lineWidth = 6 + r() * 16; g.globalAlpha = 0.6 + r() * 0.35; g.beginPath(); g.moveTo(266 + r() * 236, 10 + r() * 236); g.bezierCurveTo(266 + r() * 236, 10 + r() * 236, 266 + r() * 236, 10 + r() * 236, 266 + r() * 236, 10 + r() * 236); g.stroke(); }
  g.globalAlpha = 1; g.strokeStyle = '#1a1208'; g.lineWidth = 6; g.strokeRect(259, 3, 250, 250); g.strokeRect(3, 3, 250, 250);
  // two event posters
  [['#f0b030', '#26324a', 'WAFFLE', 'NIGHT', 'FRI 9 PM'], ['#2a6a8a', '#f4efe6', 'OPEN', 'MIC', 'LOUNGE 8 PM']].forEach(([bg, fg, a, b, d], i) => {
    const x0 = 512 + i * 128; g.fillStyle = bg; g.fillRect(x0, 0, 128, 180); g.fillStyle = fg; g.font = 'bold 26px Helvetica, Arial, sans-serif'; g.fillText(a, x0 + 64, 40); g.fillText(b, x0 + 64, 72);
    g.beginPath(); g.arc(x0 + 64, 118, 22, 0, 7); g.fill(); g.font = 'bold 13px Helvetica, Arial, sans-serif'; g.fillText(d, x0 + 64, 160);
  });
  // P shields: floor (terrazzo-dark corners) and wall (plaster corners)
  shield(g, 832, 64, 1.05, '#4a4640'); shield(g, 960, 64, 1.05, '#ebe6dc');
  // FRONT DESK: brass letters on walnut
  g.fillStyle = '#3a2416'; g.fillRect(768, 128, 256, 64); g.fillStyle = '#d8b062'; g.font = 'bold 30px Georgia, serif'; g.fillText('FRONT DESK', 896, 162);
  // piano keys (36 white keys, black keys at the top of the region)
  g.fillStyle = '#f4f0e6'; g.fillRect(768, 192, 256, 64); g.fillStyle = '#9a968c'; for (let k = 0; k <= 36; k++) g.fillRect(768 + k * (256 / 36), 192, 1, 64);
  g.fillStyle = '#111'; for (let k = 0; k < 35; k++) if ([0, 1, 3, 4, 5].includes(k % 7)) g.fillRect(768 + (k + 0.68) * (256 / 36), 192, 256 / 36 * 0.62, 38);
  // brass mailbox grid, 12 x 8
  g.fillStyle = '#5a4020'; g.fillRect(0, 256, 512, 192);
  for (let i = 0; i < 12; i++) for (let j = 0; j < 8; j++) {
    const x = 4 + i * 42.3, y = 260 + j * 23.5; g.fillStyle = '#b8903e'; g.fillRect(x, y, 39, 21); g.fillStyle = '#e0c070'; g.fillRect(x, y, 39, 3);
    g.fillStyle = '#2a2018'; g.fillRect(x + 5, y + 6, 14, 10); g.fillStyle = '#6a5028'; g.fillRect(x + 25, y + 9, 9, 3);
  }
  // WILEY HALL: gold on walnut
  g.fillStyle = '#2e1c10'; g.fillRect(0, 448, 512, 64); g.fillStyle = '#d8b062'; g.font = 'bold 44px Georgia, serif'; g.shadowColor = '#000'; g.shadowBlur = 4; g.fillText('WILEY HALL', 256, 482); g.shadowBlur = 0;
  // cork board with flyers and pins
  g.fillStyle = '#b08458'; g.fillRect(512, 256, 512, 256); for (let i = 0; i < 4000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(90,60,30,.3)' : 'rgba(220,180,130,.25)'; g.fillRect(512 + r() * 512, 256 + r() * 256, 2, 2); }
  g.strokeStyle = '#4a3420'; g.lineWidth = 10; g.strokeRect(517, 261, 502, 246);
  for (let k = 0; k < 16; k++) {
    const w = 60 + r() * 50, h = 70 + r() * 50, x = 530 + r() * (470 - w), y = 272 + r() * (220 - h), col = ['#f4f0e6', '#f0d040', '#e8a0b0', '#a0d0e8', '#c0e0a0', '#f4f0e6'][k % 6];
    g.save(); g.translate(x + w / 2, y + h / 2); g.rotate((r() - 0.5) * 0.2); g.fillStyle = col; g.fillRect(-w / 2, -h / 2, w, h);
    g.fillStyle = ['#26324a', '#9a2a22', '#222'][k % 3]; g.fillRect(-w / 2 + 6, -h / 2 + 8, w - 12, 10); for (let l = 0; l < 4; l++) g.fillRect(-w / 2 + 6, -h / 2 + 28 + l * 9, (w - 12) * (0.5 + r() * 0.5), 3);
    g.fillStyle = '#c02020'; g.beginPath(); g.arc(0, -h / 2 + 3, 3, 0, 7); g.fill(); g.restore();
  }
  const t = tex(c); t.wrapS = t.wrapT = 1001; t.anisotropy = 4; return t;
}

/** materials, keyed for the kit (only called in build()) */
function materials() {
  const std = (o) => new MeshStandardMaterial({ side: DoubleSide, ...o });
  const glow = (color, k = 1) => std({ color: 0x000000, emissive: color, emissiveIntensity: k, roughness: 0.9 });
  const ct = carpetTex(), dt = ct.clone(); dt.repeat.set(4, 4); dt.needsUpdate = true;
  const M = {
    carpet: std({ map: ct, roughness: 1 }), yband: std({ color: 0xd8a630, roughness: 0.95 }), ceilT: std({ color: 0xe6e4de, roughness: 0.95 }),
    grid: std({ color: 0xdcdad4, roughness: 0.6 }), light: glow(0xfff4e0, 1.7), cove: glow(0xffe8c8, 0.9), day: glow(0xdfe9f2, 1),
    navy: std({ color: 0x26324a, roughness: 0.9 }), curtain: std({ color: 0xc8b48c, roughness: 0.95 }), alum: std({ color: 0xb8bcc0, roughness: 0.35, metalness: 0.6 }),
    teak: std({ map: teakTex(), roughness: 0.5 }), red: std({ color: 0x9a2a22, roughness: 0.85 }), plaster: std({ color: 0xebe6dc, roughness: 0.92 }),
    plaid: std({ map: plaidTex(), roughness: 0.9 }), dots: std({ map: dt, roughness: 0.9 }), dark: std({ color: 0x2a2a2e, roughness: 0.6 }),
    yellow: std({ color: 0xe0b030, roughness: 0.85 }), honey: std({ color: 0xc8904e, roughness: 0.45 }), black: std({ color: 0x0c0c0e, roughness: 0.15, metalness: 0.1 }),
    prints: std({ map: atlasTex(), roughness: 0.5 }), terr: std({ color: 0xe6dccb, roughness: 0.35 }), terrD: std({ color: 0x4a4640, roughness: 0.4 }),
    steel: std({ color: 0xb4b8bc, roughness: 0.3, metalness: 0.75 }), leaf: std({ color: 0x3a6a2a, roughness: 0.8 }), frameD: std({ color: 0x18181a, roughness: 0.5, metalness: 0.3 }),
    brass: std({ color: 0xc9a050, roughness: 0.35, metalness: 0.7 }),
  };
  M.dots.color.setRGB(1.5, 1.5, 1.6); // linear gain: a lighter blue-grey fleck for the tub chairs from the carpet map
  for (const [k, m] of Object.entries(M)) { m.name = 'wlob_' + k; if (k !== 'light') m.userData.interior = true; }
  return M;
}
/** daylight panes follow the time of day (noon ~1, sunset warm ~0.6, night ~0.03) */
function todPump(M) {
  let last = '';
  return () => {
    const t = currentTod(); if (t === last) return; last = t;
    const day = t === 'night' ? 0.03 : t === 'sunset' ? 0.6 : t === 'overcast' ? 0.7 : t === 'morning' ? 0.85 : 1;
    M.day.emissive.set(t === 'sunset' ? 0xffc890 : t === 'night' ? 0x203048 : 0xdfe9f2); M.day.emissiveIntensity = day;
  };
}

// ---------------------------------------------------------------- the plan (runs twice: dry kit now, meshOnly kit in build)
function plan(K, o = {}) {
  const BT = o.btop ?? 6.95, LT = o.ltop ?? 7.35; // block / link roof tops (hall Y.BTOP, Y.LTOP)
  const PI = Math.PI, B = (k) => K.buf(k);
  const qn = (Bk, a, b, c, d, n, uvs, col) => { if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bk.q(a, b, c, d, 1, 1, uvs, col); else Bk.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]], col); };
  const bx = (k, x0, y0, z0, x1, y1, z1) => K.box(B(k), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, 0);
  const solid = (x0, z0, x1, z1, y0, y1, op = {}) => K.collide([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, op);
  const sbx = (k, x0, y0, z0, x1, y1, z1, op) => { bx(k, x0, y0, z0, x1, y1, z1); solid(x0, z0, x1, z1, y0, y1, op); };
  const hplane = (k, x0, z0, x1, z1, y, down) => qn(B(k), [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, down ? -1 : 1, 0], [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
  const lineH = (k, ax0, az, bx0, bz, y, w) => { const L = Math.hypot(bx0 - ax0, bz - az) || 1, nx = (-(bz - az) / L) * w / 2, nz = ((bx0 - ax0) / L) * w / 2; qn(B(k), [ax0 + nx, y, az + nz], [bx0 + nx, y, bz + nz], [bx0 - nx, y, bz - nz], [ax0 - nx, y, az - nz], [0, 1, 0], [[ax0, az], [bx0, bz], [bx0, bz + w], [ax0, az + w]]); };
  const rectLine = (k, x0, z0, x1, z1, y, w) => { lineH(k, x0, z0 + w / 2, x1, z0 + w / 2, y, w); lineH(k, x0, z1 - w / 2, x1, z1 - w / 2, y, w); lineH(k, x0 + w / 2, z0 + w, x0 + w / 2, z1 - w, y, w); lineH(k, x1 - w / 2, z0 + w, x1 - w / 2, z1 - w, y, w); };
  function disc(k, x, y, z, rad, down, n = 12) { const Bk = B(k); for (let i = 0; i < n; i++) { const t0 = (i / n) * 2 * PI, t1 = ((i + 1) / n) * 2 * PI; qn(Bk, [x, y, z], [x + Math.sin(t0) * rad, y, z + Math.cos(t0) * rad], [x + Math.sin(t1) * rad, y, z + Math.cos(t1) * rad], [x, y, z], [0, down ? -1 : 1, 0]); } }
  function annulus(k, x, y, z, r0, r1, n = 24) { const Bk = B(k); for (let i = 0; i < n; i++) { const t0 = (i / n) * 2 * PI, t1 = ((i + 1) / n) * 2 * PI, P = (t, rr) => [x + Math.sin(t) * rr, y, z + Math.cos(t) * rr]; qn(Bk, P(t0, r0), P(t0, r1), P(t1, r1), P(t1, r0), [0, 1, 0]); } }
  function cone(k, x, z, ya, ra, yb, rb, n = 10) { const Bk = B(k); for (let i = 0; i < n; i++) { const t0 = (i / n) * 2 * PI, t1 = ((i + 1) / n) * 2 * PI, tm = (t0 + t1) / 2; qn(Bk, [x + Math.sin(t0) * ra, ya, z + Math.cos(t0) * ra], [x + Math.sin(t1) * ra, ya, z + Math.cos(t1) * ra], [x + Math.sin(t1) * rb, yb, z + Math.cos(t1) * rb], [x + Math.sin(t0) * rb, yb, z + Math.cos(t0) * rb], [Math.sin(tm), 0.4, Math.cos(tm)]); } }
  function cyl(k, a, b, rad, n = 8) { // n-sided capped cylinder from a to b
    const d = sub(b, a), L = Math.hypot(...d); if (L < 1e-4) return; const u = d.map((v) => v / L);
    let e1 = crs(u, Math.abs(u[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]); const l1 = Math.hypot(...e1); e1 = e1.map((v) => v / l1); const e2 = crs(u, e1), Bk = B(k);
    const at = (p, t) => { const cs = Math.cos(t) * rad, sn = Math.sin(t) * rad; return [p[0] + e1[0] * cs + e2[0] * sn, p[1] + e1[1] * cs + e2[1] * sn, p[2] + e1[2] * cs + e2[2] * sn]; };
    for (let i = 0; i < n; i++) { const t0 = (i / n) * 2 * PI, t1 = ((i + 1) / n) * 2 * PI, tm = (t0 + t1) / 2, nr = [0, 1, 2].map((j) => e1[j] * Math.cos(tm) + e2[j] * Math.sin(tm));
      qn(Bk, at(a, t0), at(a, t1), at(b, t1), at(b, t0), nr); qn(Bk, a, at(a, t0), at(a, t1), a, u.map((v) => -v)); qn(Bk, b, at(b, t0), at(b, t1), b, u); }
  }
  // wall frame from a to b ([x, z]); n: unit normal into the room. P(s, y, o): s along a->b, o along n
  const frame = (a, b, nHint) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; let n = [-d[1], d[0]]; if (n[0] * nHint[0] + n[1] * nHint[1] < 0) n = [d[1], -d[0]];
    return { L, d, n, N: [n[0], 0, n[1]], D: [d[0], 0, d[1]], P: (s, y, oo = 0) => [a[0] + d[0] * s + n[0] * oo, y, a[1] + d[1] * s + n[1] * oo] };
  };
  const fq = (k, f, s0, s1, y0, y1, oo = 0, uvs) => qn(B(k), f.P(s0, y0, oo), f.P(s1, y0, oo), f.P(s1, y1, oo), f.P(s0, y1, oo), f.N, uvs || [[s0, y0], [s1, y0], [s1, y1], [s0, y1]]);
  // picture quad on a frame (atlas uvs [bottom-left, bottom-right, top-right, top-left] as seen from the room)
  const fpanel = (k, f, s0, s1, y0, y1, oo, uvs) => { const right = f.d[0] * f.n[1] - f.d[1] * f.n[0] > 0, [l, r] = right ? [s0, s1] : [s1, s0]; qn(B(k), f.P(l, y0, oo), f.P(r, y0, oo), f.P(r, y1, oo), f.P(l, y1, oo), f.N, uvs); };
  const fbox = (k, f, s0, s1, y0, y1, o0, o1) => { const p = [f.P(s0, 0, o0), f.P(s1, 0, o0), f.P(s1, 0, o1), f.P(s0, 0, o1)]; const xs = p.map((q) => q[0]), zs = p.map((q) => q[2]); bx(k, Math.min(...xs), y0, Math.min(...zs), Math.max(...xs), y1, Math.max(...zs)); }; // axis-aligned frames only
  // wall face minus rectangular holes {u0, u1, y0, y1} (s coordinates)
  function face(k, f, s0, s1, y0, y1, holes = [], oo = 0) {
    const us = [...new Set([s0, s1, ...holes.flatMap((h) => [h.u0, h.u1])])].filter((u) => u >= s0 && u <= s1).sort((a, b) => a - b);
    for (let i = 0; i + 1 < us.length; i++) {
      const ua = us[i], ub = us[i + 1], um = (ua + ub) / 2; if (ub - ua < 1e-4) continue;
      let cur = y0;
      for (const h of holes.filter((q) => um > q.u0 && um < q.u1 && q.y1 > y0 && q.y0 < y1).sort((a, b) => a.y0 - b.y0)) { if (h.y0 > cur + 1e-3) fq(k, f, ua, ub, cur, h.y0, oo); cur = Math.max(cur, h.y1); }
      if (y1 > cur + 1e-3) fq(k, f, ua, ub, cur, y1, oo);
    }
  }
  // window opening: reveals from the face to the daylight pane (o = -dp), the pane, a frame and a centre mullion
  function win(f, u0, u1, y0, y1, dp, rev = 'plaster', fr = 'grid', pane = true) { // pane false: see-through (the clear outer glass is the hall's)
    for (const [uu, sg] of [[u0, 1], [u1, -1]]) qn(B(rev), f.P(uu, y0, 0), f.P(uu, y0, -dp), f.P(uu, y1, -dp), f.P(uu, y1, 0), f.D.map((v) => v * sg));
    qn(B(rev), f.P(u0, y1, 0), f.P(u1, y1, 0), f.P(u1, y1, -dp), f.P(u0, y1, -dp), [0, -1, 0]);
    qn(B(rev), f.P(u0, y0, 0), f.P(u1, y0, 0), f.P(u1, y0, -dp), f.P(u0, y0, -dp), [0, 1, 0]);
    if (pane) fq('day', f, u0, u1, y0, y1, -dp);
    const o1 = -dp + 0.025, um = (u0 + u1) / 2;
    K.beam(B(fr), f.P(um, y0, o1), f.P(um, y1, o1), 0.05);
    for (const uu of [u0 + 0.025, u1 - 0.025]) K.beam(B(fr), f.P(uu, y0, o1), f.P(uu, y1, o1), 0.05);
    for (const yy of [y0 + 0.025, y1 - 0.025]) K.beam(B(fr), f.P(u0, yy, o1), f.P(u1, yy, o1), 0.05);
  }
  // closed door pair (or single leaf) on a frame at floor y
  function door(f, u0, u1, y, h, leaf = 'honey', pair = false) {
    const L = (s0, s1, y0, y1, a, b, k) => fbox(k, f, s0, s1, y0, y1, a, b);
    if (pair) { const um = (u0 + u1) / 2; L(u0, um - 0.004, y, y + h, 0, 0.04, leaf); L(um + 0.004, u1, y, y + h, 0, 0.04, leaf); for (const s of [um - 0.12, um + 0.06]) L(s, s + 0.06, y + 0.95, y + 1.35, 0.04, 0.06, 'steel'); }
    else { L(u0, u1, y, y + h, 0, 0.04, leaf); L(u1 - 0.2, u1 - 0.1, y + 0.95, y + 1.3, 0.04, 0.06, 'steel'); }
    L(u0 - 0.07, u0, y, y + h + 0.07, 0, 0.06, 'dark'); L(u1, u1 + 0.07, y, y + h + 0.07, 0, 0.06, 'dark'); L(u0 - 0.07, u1 + 0.07, y + h, y + h + 0.07, 0, 0.06, 'dark');
  }
  // pleated curtain stack (zigzag) on a frame
  function pleats(f, s0, s1, y0, y1, o0, o1, n = 6) {
    for (let i = 0; i < n; i++) { const sa = s0 + ((s1 - s0) * i) / n, sb = s0 + ((s1 - s0) * (i + 1)) / n, oa = i % 2 ? o1 : o0, ob = i % 2 ? o0 : o1;
      qn(B('curtain'), f.P(sa, y0, oa), f.P(sb, y0, ob), f.P(sb, y1, ob), f.P(sa, y1, oa), f.N); }
  }
  // local frame for rotated furniture: front = (sin ry, cos ry)
  const rot = (x, z, ry) => {
    const c = Math.cos(ry), s = Math.sin(ry), at = (u, v) => [x + u * c + v * s, z - u * s + v * c];
    const Bx = (k, u0, u1, y0, y1, v0, v1) => { const p = at((u0 + u1) / 2, (v0 + v1) / 2); K.box(B(k), p[0], (y0 + y1) / 2, p[1], u1 - u0, y1 - y0, v1 - v0, ry); };
    const P3 = (u, y, v) => { const p = at(u, v); return [p[0], y, p[1]]; };
    const col = (u0, u1, v0, v1, y0, y1, op = { surface: 'wood' }) => K.collide([at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)], y0, y1, op);
    return { at, Bx, P3, col };
  };
  // plaid sofa with rounded arms, back and seat front
  function sofa(x, z, ry, L = 2.0, y = FU) {
    const { Bx, P3, col } = rot(x, z, ry), D = 0.43, h = L / 2;
    for (const su of [-1, 1]) for (const sv of [-1, 1]) Bx('dark', su * (h - 0.1) - 0.03, su * (h - 0.1) + 0.03, y, y + 0.1, sv * (D - 0.1) - 0.03, sv * (D - 0.1) + 0.03);
    Bx('plaid', -h, h, y + 0.1, y + 0.3, -D, D);
    Bx('plaid', -h + 0.2, h - 0.2, y + 0.3, y + 0.44, -D + 0.2, D - 0.08); cyl('plaid', P3(-h + 0.2, y + 0.37, D - 0.08), P3(h - 0.2, y + 0.37, D - 0.08), 0.07, 8);
    Bx('plaid', -h + 0.05, h - 0.05, y + 0.3, y + 0.72, -D, -D + 0.2); cyl('plaid', P3(-h + 0.1, y + 0.72, -D + 0.1), P3(h - 0.1, y + 0.72, -D + 0.1), 0.1, 8);
    for (const su of [-1, 1]) { const u0 = su > 0 ? h - 0.2 : -h, u1 = su > 0 ? h : -h + 0.2; Bx('plaid', u0, u1, y + 0.3, y + 0.55, -D, D - 0.1); cyl('plaid', P3(su * (h - 0.1), y + 0.55, -D + 0.05), P3(su * (h - 0.1), y + 0.55, D - 0.1), 0.1, 8); }
    for (const [u0, u1] of [[-h + 0.22, -0.02], [0.02, h - 0.22]]) { Bx('plaid', u0, u1, y + 0.44, y + 0.74, -D + 0.2, -D + 0.33); cyl('plaid', P3(u0 + 0.04, y + 0.74, -D + 0.265), P3(u1 - 0.04, y + 0.74, -D + 0.265), 0.065, 6); }
    col(-h, h, -D, D, y, y + 0.82);
  }
  // round tub chair: fleck fabric drum, seat cushion, back arc 70..290 degrees from the front
  function tub(x, z, ry, y = FU) {
    cyl('dark', [x, y, z], [x, y + 0.04, z], 0.3, 12); cyl('dots', [x, y + 0.04, z], [x, y + 0.4, z], 0.36, 14); cyl('dots', [x, y + 0.4, z], [x, y + 0.48, z], 0.28, 12);
    for (let i = 0; i < 10; i++) { const th = ry + ((70 + (i + 0.5) * 22) * PI) / 180; K.box(B('dots'), x + Math.sin(th) * 0.3, y + 0.575, z + Math.cos(th) * 0.3, 0.135, 0.35, 0.11, th); }
    solid(x - 0.36, z - 0.36, x + 0.36, z + 0.36, y, y + 0.75, { surface: 'wood' });
  }
  const cube = (x, z, y = FU, k = 'teak') => { sbx(k, x - 0.23, y, z - 0.23, x + 0.23, y + 0.48, z + 0.23, { surface: 'wood' }); bx('dark', x - 0.24, y + 0.48, z - 0.24, x + 0.24, y + 0.5, z + 0.24); };
  // bentwood cafe chair facing ry
  function chair(x, z, ry, y = FU) {
    const { Bx, P3, col } = rot(x, z, ry);
    Bx('honey', -0.21, 0.21, y + 0.43, y + 0.47, -0.2, 0.2);
    for (const [u, v] of [[-0.17, 0.16], [0.17, 0.16], [-0.17, -0.17], [0.17, -0.17]]) K.beam(B('honey'), P3(u, y, v), P3(u, y + 0.43, v), 0.03);
    for (const u of [-0.17, 0.17]) K.beam(B('honey'), P3(u, y + 0.47, -0.18), P3(u * 0.95, y + 0.9, -0.22), 0.028);
    Bx('honey', -0.19, 0.19, y + 0.74, y + 0.9, -0.235, -0.205);
    col(-0.22, 0.22, -0.24, 0.22, y, y + 0.9);
  }
  function bistro(x, z, y = FU) {
    cyl('dark', [x, y + 0.72, z], [x, y + 0.76, z], 0.45, 14); K.beam(B('dark'), [x, y, z], [x, y + 0.72, z], 0.07); cyl('dark', [x, y, z], [x, y + 0.03, z], 0.25, 10);
    solid(x - 0.45, z - 0.45, x + 0.45, z + 0.45, y, y + 0.76, { surface: 'wood' });
    for (const a of [0.6, 2.7, 4.8]) chair(x + Math.sin(a) * 0.8, z + Math.cos(a) * 0.8, a + PI, y);
  }
  function plant(x, z, y) {
    cyl('dark', [x, y, z], [x, y + 0.45, z], 0.22, 10); cone('leaf', x, z, y + 0.42, 0.12, y + 1.0, 0.42, 9); cone('leaf', x, z, y + 1.0, 0.42, y + 1.55, 0.06, 9); cone('leaf', x + 0.05, z - 0.04, y + 0.75, 0.3, y + 1.25, 0.02, 7);
    solid(x - 0.22, z - 0.22, x + 0.22, z + 0.22, y, y + 0.9, { surface: 'wood' });
  }
  function pendant(x, z, yb, len = 0.45, r = 0.14) { // white cylinder pendant: lit drum, dark cap, thin wire
    cyl('light', [x, yb, z], [x, yb + len, z], r, 12); cyl('dark', [x, yb + len, z], [x, yb + len + 0.06, z], r + 0.01, 12); K.beam(B('frameD'), [x, yb + len + 0.06, z], [x, CL, z], 0.008);
  }

  // ================================================================ lobby: floor, medallion, entry mat
  hplane('terr', LX0, LZ0, LX1, LZ1, FL); hplane('terr', G0, GZ - 0.03, G1, LZ0, FL);
  rectLine('terrD', LX0, LZ0, LX1, LZ1, FL + 0.002, 0.3);
  const MX = (D0 + D1) / 2, MZ = -255.6;
  disc('terrD', MX, FL + 0.003, MZ, 1.0, false, 24); annulus('terr', MX, FL + 0.004, MZ, 1.0, 1.12, 24); annulus('terrD', MX, FL + 0.004, MZ, 1.12, 1.2, 24);
  { const s = 0.7, y = FL + 0.005; qn(B('prints'), [MX + s, y, MZ - s], [MX - s, y, MZ - s], [MX - s, y, MZ + s], [MX + s, y, MZ + s], [0, 1, 0], UV.shieldF); } // reads walking in (+z)
  hplane('dark', D0 - 0.3, GZ - 0.03, D1 + 0.3, -256.6, FL + 0.006);

  // ---------------------------------------------------------------- lobby walls
  const fN = frame([LX0, LZ0], [LX1, LZ0], [0, 1]), fW = frame([LX0, LZ0], [LX0, LZ1], [1, 0]), fS = frame([LX0, LZ1], [LX1, LZ1], [0, -1]), fE = frame([LX1, LZ0], [LX1, LZ1], [-1, 0]);
  // N: plaster around the storefront, reveals back to the glass, teak skirting, brass mailboxes
  face('plaster', fN, 0, fN.L, FL, CL, [{ u0: G0 - LX0, u1: G1 - LX0, y0: FL - 0.01, y1: GT }]);
  for (const [x, sg] of [[G0, 1], [G1, -1]]) qn(B('plaster'), [x, FL, GZ], [x, FL, LZ0], [x, GT, LZ0], [x, GT, GZ], [sg, 0, 0]);
  qn(B('plaster'), [G0, GT, GZ], [G1, GT, GZ], [G1, GT, LZ0], [G0, GT, LZ0], [0, -1, 0]);
  fbox('teak', fN, 0, G0 - LX0, FL, FL + 0.12, 0, 0.02); fbox('teak', fN, G1 - LX0, fN.L, FL, FL + 0.12, 0, 0.02);
  sbx('teak', LX0 + 0.15, FL + 0.3, LZ0, LX0 + 2.75, FL + 2.0, LZ0 + 0.06, { surface: 'wood' }); fpanel('prints', fN, 0.2, 2.7, FL + 0.35, FL + 1.95, 0.065, UV.mail);
  // W: teak wainscot to the cap rail, plaster above, the WILEY HALL board and the P shield over the desk
  face('teak', fW, 0, fW.L, FL, FL + 2.35); face('plaster', fW, 0, fW.L, FL + 2.35, CL); fbox('dark', fW, 0, fW.L, FL + 2.33, FL + 2.39, 0, 0.035);
  fbox('dark', fW, 1.25, 4.35, FL + 2.42, FL + 3.03, 0, 0.04); fpanel('prints', fW, 1.3, 4.3, FL + 2.45, FL + 3.0, 0.045, UV.name);
  fpanel('prints', fW, 2.5, 3.1, FL + 3.15, FL + 3.75, 0.01, UV.shieldW);
  // S (court wall): windows on both floors (the stair covers the east ground-floor one), a window bench, teak skirting
  const SW = [[-590.8, true], [-587.2, true], [-583.6, false]], holesS = [];
  for (const [x, low] of SW) { if (low) holesS.push({ u0: x - 0.7 - LX0, u1: x + 0.7 - LX0, y0: 1.1, y1: 2.65 }); holesS.push({ u0: x - 0.7 - LX0, u1: x + 0.7 - LX0, y0: 4.5, y1: 6.05 }); }
  face('plaster', fS, 0, fS.L, FL, CL, holesS); for (const h of holesS) win(fS, h.u0, h.u1, h.y0, h.y1, 0.06);
  fbox('teak', fS, 0, fS.L, FL, FL + 0.12, 0, 0.02);
  sbx('teak', -592.6, FL, LZ1 - 0.5, -589.4, FL + 0.4, LZ1, { surface: 'wood' }); bx('plaid', -592.58, FL + 0.4, LZ1 - 0.48, -589.42, FL + 0.48, LZ1 - 0.02);
  // E: plaster with the doorway into the block (jambs, head, threshold), the cork board
  face('plaster', fE, 0, fE.L, FL, CL, [{ u0: DZ0 - LZ0, u1: DZ1 - LZ0, y0: FU, y1: DY }]);
  qn(B('plaster'), [LX1, FU, DZ0], [UX0, FU, DZ0], [UX0, DY, DZ0], [LX1, DY, DZ0], [0, 0, 1]); qn(B('plaster'), [LX1, FU, DZ1], [UX0, FU, DZ1], [UX0, DY, DZ1], [LX1, DY, DZ1], [0, 0, -1]);
  qn(B('plaster'), [LX1, DY, DZ0], [UX0, DY, DZ0], [UX0, DY, DZ1], [LX1, DY, DZ1], [0, -1, 0]); hplane('terr', LX1, DZ0, UX0, DZ1, FU);
  fbox('teak', fE, 0, DZ0 - LZ0, FL, FL + 0.12, 0, 0.02);
  fbox('teak', fE, 0.45, 2.75, FL + 1.25, FL + 2.45, 0, 0.04); fpanel('prints', fE, 0.5, 2.7, FL + 1.3, FL + 2.4, 0.045, UV.cork);
  // ceiling: plaster, downlight discs, three white cylinder pendants over the medallion
  hplane('plaster', LX0, LZ0, LX1, LZ1, CL, true);
  for (const x of [-591.5, -589, -586.5, -584, -582]) for (const z of [-257.2, -253.9]) disc('light', x, CL - 0.01, z, 0.12, true, 10);
  for (const x of [MX - 2, MX, MX + 2]) pendant(x, MZ, 4.3);

  // ---------------------------------------------------------------- lobby furniture
  // front desk: teak front, dark top, the FRONT DESK sign facing the room; a lower work counter behind, a monitor
  bx('teak', -591.9, FL, -256.9, -591.2, FL + 1.05, -253.7); bx('dark', -591.95, FL + 1.05, -256.95, -591.15, FL + 1.1, -253.65);
  qn(B('prints'), [-591.195, FL + 0.5, -254.5], [-591.195, FL + 0.5, -256.1], [-591.195, FL + 0.9, -256.1], [-591.195, FL + 0.9, -254.5], [1, 0, 0], UV.desk);
  bx('teak', -592.6, FL, -256.9, -591.9, FL + 0.7, -253.7); bx('dark', -592.62, FL + 0.7, -256.9, -591.9, FL + 0.74, -253.7);
  bx('black', -592.25, FL + 0.74, -255.5, -592.15, FL + 0.8, -255.3); bx('black', -592.24, FL + 0.8, -255.65, -592.2, FL + 1.2, -255.15);
  solid(-592.6, -256.95, -591.15, -253.65, FL, FL + 1.1, { surface: 'wood' });
  // seating by the cork board, a plant by the door
  cube(-582.15, -256.0, FL); tub(-582.15, -257.0, 0, FL); tub(-582.15, -255.0, PI, FL);
  plant(-583.6, -257.55, FL); plant(-590.9, -257.55, FL);

  // ---------------------------------------------------------------- stair up the court wall to the landing and the doorway
  K.stairs({ x: -586.2, z: -253.5, dir: [1, 0], width: 1.6, y0: FL, rise: FU - FL, tread: 0.3, maxStep: 0.17, mat: 'terr', riserMat: 'plaster', stringerMat: 'teak', railMat: 'steel', surface: 'stone' });
  hplane('terr', -582.6, -254.3, LX1, LZ1, FU); qn(B('plaster'), [-582.6, FL, -254.3], [LX1, FL, -254.3], [LX1, FU, -254.3], [-582.6, FU, -254.3], [0, 0, -1]);
  solid(-582.6, -254.3, LX1, LZ1, FL, FU, { surface: 'stone' });
  for (const x of [-582.55, -581.9, -581.25]) K.beam(B('steel'), [x, FU, -254.33], [x, FU + 1.0, -254.33], 0.04);
  K.beam(B('steel'), [-582.6, FU + 1.0, -254.33], [LX1, FU + 1.0, -254.33], 0.05); K.beam(B('steel'), [-582.6, FU + 0.5, -254.33], [LX1, FU + 0.5, -254.33], 0.025);
  solid(-582.6, -254.36, LX1, -254.3, FU, FU + 1.0, { surface: 'metal' });

  // ================================================================ lounge: floor, bulkhead, ceiling
  hplane('carpet', UX0, UZ0, UX1, UZ1, FU);
  rectLine('yband', -578.5, -259.5, -568.5, -246, FU + 0.003, 0.25); lineH('yband', UX0, -253.5, -578.5, -253.5, FU + 0.003, 0.25);
  hplane('cove', UX0, UZ0, UX1, UZ0 + BD, BK, true); hplane('cove', UX0, UZ0 + BD, UX0 + BD, UZ1, BK, true);
  qn(B('plaster'), [UX0 + BD, BK, UZ0 + BD], [UX1, BK, UZ0 + BD], [UX1, CU, UZ0 + BD], [UX0 + BD, CU, UZ0 + BD], [0, 0, 1]);
  qn(B('plaster'), [UX0 + BD, BK, UZ0 + BD], [UX0 + BD, BK, UZ1], [UX0 + BD, CU, UZ1], [UX0 + BD, CU, UZ0 + BD], [1, 0, 0]);
  { const x0 = UX0 + BD, z0 = UZ0 + BD;
    hplane('ceilT', x0, z0, UX1, UZ1, CU, true);
    for (let x = x0 + 1.2; x < UX1 - 0.1; x += 1.2) bx('grid', x - 0.01, CU - 0.01, z0, x + 0.01, CU, UZ1);
    for (let z = z0 + 0.6; z < UZ1 - 0.1; z += 0.6) bx('grid', x0, CU - 0.01, z - 0.01, UX1, CU, z + 0.01);
    for (let x = x0 + 1.8; x < UX1; x += 2.4) for (let z = z0 + 1.5; z < UZ1; z += 2.4) disc('light', x, CU - 0.018, z, 0.1, true, 10);
  }

  // ---------------------------------------------------------------- lounge walls
  const uN = frame([UX0, UZ0], [UX1, UZ0], [0, 1]), uW = frame([UX0, UZ0], [UX0, UZ1], [1, 0]), uS = frame([UX0, UZ1], [UX1, UZ1], [0, -1]), uE = frame([UX1, UZ0], [UX1, UZ1], [-1, 0]);
  const clampS = (f, s) => Math.max(0.18, Math.min(f.L - 0.18, s));
  // N and W: navy with the block's windows (see-through: the hall's clear outer glass, S.blockClear), pleated curtains, a rod, teak window seats
  const winWall = (f, wins) => {
    const holes = wins.map(([u0, u1, y0]) => ({ u0, u1, y0, y1: 5.75 }));
    face('navy', f, 0, f.L, FU, CU, holes);
    for (const h of holes) {
      win(f, h.u0, h.u1, h.y0, h.y1, 0.37, 'navy', 'alum', false);
      for (const [a, b] of [[h.u0 - 0.36, h.u0 + 0.02], [h.u1 - 0.02, h.u1 + 0.36]]) pleats(f, clampS(f, a), clampS(f, b), 3.4, BK - 0.05, 0.03, 0.15, 6);
      K.beam(B('alum'), f.P(clampS(f, h.u0 - 0.4), BK - 0.05, 0.12), f.P(clampS(f, h.u1 + 0.4), BK - 0.05, 0.12), 0.025);
    }
    fbox('dark', f, 0, f.L, FU, FU + 0.1, 0, 0.015);
  };
  winWall(uN, WIN_N.map(([a, b, y0]) => [a - UX0, b - UX0, y0]));
  // W wall: the doorway hole joins the window holes; its jambs are drawn with the lobby
  { const holes = WIN_W.map(([a, b]) => ({ u0: a - UZ0, u1: b - UZ0, y0: 3.86, y1: 5.75 }));
    face('navy', uW, 0, uW.L, FU, CU, [...holes, { u0: DZ0 - UZ0, u1: DZ1 - UZ0, y0: FU, y1: DY }]);
    for (const h of holes) {
      win(uW, h.u0, h.u1, h.y0, h.y1, 0.37, 'navy', 'alum', false);
      for (const [a, b] of [[h.u0 - 0.36, h.u0 + 0.02], [h.u1 - 0.02, h.u1 + 0.36]]) pleats(uW, clampS(uW, a), clampS(uW, b), 3.4, BK - 0.05, 0.03, 0.15, 6);
      K.beam(B('alum'), uW.P(clampS(uW, h.u0 - 0.4), BK - 0.05, 0.12), uW.P(clampS(uW, h.u1 + 0.4), BK - 0.05, 0.12), 0.025);
    }
    fbox('dark', uW, 0, DZ0 - UZ0, FU, FU + 0.1, 0, 0.015); fbox('dark', uW, DZ1 - UZ0, uW.L, FU, FU + 0.1, 0, 0.015);
    fbox('dark', uW, 7.7, 9.8, 3.5, 5.2, 0, 0.04); fpanel('prints', uW, 7.75, 9.75, 3.55, 5.15, 0.045, UV.paint); // abstract painting
  }
  // window seats: teak cabinets with plaid cushions (N run, W runs either side of the doorway wall)
  const seat = (x0, z0, x1, z1) => { sbx('teak', x0, FU, z0, x1, FU + 0.42, z1, { surface: 'wood' }); bx('plaid', x0 + 0.02, FU + 0.42, z0 + 0.02, x1 - 0.02, FU + 0.52, z1 - 0.02); solid(x0, z0, x1, z1, FU + 0.42, FU + 0.52, { surface: 'wood' }); };
  seat(UX0, UZ0, -570.3, UZ0 + 0.45); seat(UX0, UZ0 + 0.45, UX0 + 0.45, -258.3); seat(UX0, -250.9, UX0 + 0.45, UZ1);
  // E: teak with a dark base, a closed door pair, the Albers squares over the piano
  face('teak', uE, 0, uE.L, FU, CU); fbox('dark', uE, 0, uE.L, FU, FU + 0.1, 0, 0.02);
  door(uE, 7.7, 9.5, FU, 2.2, 'honey', true);
  fbox('dark', uE, 13.65, 14.95, 3.85, 5.15, 0, 0.04); fpanel('prints', uE, 13.7, 14.9, 3.9, 5.1, 0.045, UV.albers);
  // S: teak with a red feature panel carrying two posters, a door to the corridor
  face('teak', uS, 0, uS.L, FU, CU, [{ u0: 4.2, u1: 8.2, y0: FU, y1: CU }]); face('red', uS, 4.2, 8.2, FU, CU); fbox('dark', uS, 0, uS.L, FU, FU + 0.1, 0, 0.02);
  for (const [s, i] of [[4.9, 0], [6.5, 1]]) { fbox('frameD', uS, s - 0.04, s + 1.04, FU + 1.16, FU + 2.64, 0, 0.03); fpanel('prints', uS, s, s + 1.0, FU + 1.2, FU + 2.6, 0.035, UV.post[i]); }
  door(uS, 1.0, 2.1, FU, 2.2, 'honey');

  // ---------------------------------------------------------------- lounge furniture
  // study table with two benches (north)
  bx('honey', -578.6, FU + 0.7, -262.4, -573.6, FU + 0.75, -261.4);
  for (const x of [-578.3, -573.9]) bx('dark', x - 0.04, FU, -262.3, x + 0.04, FU + 0.7, -261.5);
  bx('dark', -578.3, FU + 0.35, -261.94, -573.9, FU + 0.42, -261.86);
  solid(-578.6, -262.4, -573.6, -261.4, FU, FU + 0.75, { surface: 'wood' });
  for (const [z0, z1] of [[-263.05, -262.65], [-261.15, -260.75]]) { bx('honey', -578.3, FU + 0.4, z0, -573.9, FU + 0.45, z1); for (const x of [-578.0, -574.2]) bx('dark', x - 0.03, FU, z0 + 0.05, x + 0.03, FU + 0.4, z1 - 0.05); solid(-578.3, z0, -573.9, z1, FU, FU + 0.45, { surface: 'wood' }); }
  // two sofa groups round yellow ottomans, tub chairs at the ends, cube side tables
  for (const zc of [-256.5, -248.5]) {
    sofa(-574.5, zc - 1.5, 0); sofa(-574.5, zc + 1.5, PI);
    sbx('yellow', -574.95, FU + 0.08, zc - 0.3, -574.05, FU + 0.42, zc + 0.3, { surface: 'wood' }); bx('dark', -574.9, FU, zc - 0.25, -574.1, FU + 0.08, zc + 0.25);
    tub(-576.4, zc, PI / 2); tub(-572.6, zc, -PI / 2);
    cube(-575.85, zc - 1.5 - 0.05); cube(-573.15, zc + 1.5 + 0.05);
  }
  // bistro tables (south-west)
  bistro(-578.5, -249.5); bistro(-578.5, -246.0);
  // NE: four tub chairs round a cube table
  cube(-569, -261); tub(-569 - 0.85, -261, PI / 2); tub(-569 + 0.85, -261, -PI / 2); tub(-569, -261 - 0.85, 0); tub(-569, -261 + 0.85, PI);
  // grand piano: keys face west at x -569.6, body to the east, lid propped on the straight (north, bass) side
  { const xk = -569.6, zc = -251, yb = FU + 0.62, yt = FU + 0.98, P = (a, b, y) => [xk + a, y, zc + b];
    const OUT = [[0.25, -0.75], [1.85, -0.75], [1.9, -0.55], [1.8, -0.3], [1.5, -0.05], [1.15, 0.25], [0.9, 0.55], [0.6, 0.72], [0.25, 0.75]], C0 = [0.9, -0.2];
    for (let i = 0; i < OUT.length; i++) {
      const a = OUT[i], b = OUT[(i + 1) % OUT.length];
      qn(B('black'), P(a[0], a[1], yb), P(b[0], b[1], yb), P(b[0], b[1], yt), P(a[0], a[1], yt), [b[1] - a[1], 0, -(b[0] - a[0])]);
      qn(B('black'), P(C0[0], C0[1], yb), P(a[0], a[1], yb), P(b[0], b[1], yb), P(C0[0], C0[1], yb), [0, -1, 0]);
      qn(B('black'), P(C0[0], C0[1], yt - 0.01), P(a[0], a[1], yt - 0.01), P(b[0], b[1], yt - 0.01), P(C0[0], C0[1], yt - 0.01), [0, 1, 0]);
      // lid, hinged along b = -0.75 at yt, opened 38 degrees
      const th = 0.66, L = (q) => P(q[0], -0.75 + (q[1] + 0.75) * Math.cos(th), yt + (q[1] + 0.75) * Math.sin(th));
      qn(B('black'), L(C0), L(a), L(b), L(C0), [0, Math.cos(th), -Math.sin(th)]);
    }
    K.beam(B('black'), P(1.2, 0.3, yt), (() => { const q = [1.2, 0.3]; return P(q[0], -0.75 + (q[1] + 0.75) * Math.cos(0.66), yt + (q[1] + 0.75) * Math.sin(0.66)); })(), 0.02);
    bx('black', xk - 0.15, yb, zc - 0.75, xk + 0.25, FU + 0.74, zc + 0.75); // key bed
    for (const sb of [-1, 1]) bx('black', xk - 0.15, FU + 0.74, zc + sb * 0.75 - (sb > 0 ? 0.06 : 0), xk + 0.25, FU + 0.84, zc + sb * 0.75 + (sb < 0 ? 0.06 : 0)); // cheeks
    qn(B('prints'), P(-0.12, -0.69, FU + 0.745), P(-0.12, 0.69, FU + 0.745), P(0.2, 0.69, FU + 0.745), P(0.2, -0.69, FU + 0.745), [0, 1, 0], UV.keys);
    bx('black', xk + 0.2, FU + 0.74, zc - 0.69, xk + 0.25, FU + 0.86, zc + 0.69); // fallboard
    qn(B('black'), P(0.32, -0.4, yt), P(0.32, 0.4, yt), P(0.4, 0.4, yt + 0.28), P(0.4, -0.4, yt + 0.28), [-1, 0.3, 0]); // music desk
    for (const [a, b] of [[0.1, -0.62], [0.1, 0.62], [1.7, -0.55]]) K.beam(B('black'), P(a, b, FU), P(a, b, yb), 0.08);
    K.beam(B('brass'), P(0.12, -0.08, FU), P(0.12, 0.08, FU + 0.06), 0.03); K.beam(B('black'), P(0.12, 0, FU + 0.06), P(0.12, 0, yb), 0.04); // pedal lyre
    solid(xk - 0.15, zc - 0.75, xk + 1.9, zc + 0.75, FU, yt, { surface: 'wood' });
    sbx('black', xk - 0.92, FU, zc - 0.42, xk - 0.58, FU + 0.48, zc + 0.42, { surface: 'wood' });
  }
  // drum kit (south-east), facing west: bass drum, toms, snare, floor tom, cymbals, hi-hat, stool
  { const dx = -568.5, dz = -247.5, drum = (a, b, r) => { cyl('red', a, b, r, 12); const d = sub(b, a), L = Math.hypot(...d), u = d.map((v) => v / L); cyl('plaster', b, [b[0] + u[0] * 0.006, b[1] + u[1] * 0.006, b[2] + u[2] * 0.006], r * 0.97, 12); };
    drum([dx, FU + 0.3, dz], [dx - 0.42, FU + 0.3, dz], 0.28); cyl('plaster', [dx + 0.006, FU + 0.3, dz], [dx, FU + 0.3, dz], 0.27, 12);
    drum([dx - 0.1, FU + 0.68, dz - 0.2], [dx - 0.12, FU + 0.86, dz - 0.2], 0.14); drum([dx - 0.1, FU + 0.68, dz + 0.2], [dx - 0.12, FU + 0.86, dz + 0.2], 0.14);
    drum([dx + 0.45, FU + 0.12, dz - 0.6], [dx + 0.45, FU + 0.6, dz - 0.6], 0.2); drum([dx + 0.35, FU + 0.5, dz + 0.45], [dx + 0.35, FU + 0.64, dz + 0.45], 0.18);
    for (const [x, z, y, r] of [[dx - 0.3, dz - 0.6, FU + 1.15, 0.24], [dx - 0.3, dz + 0.55, FU + 1.2, 0.22], [dx + 0.45, dz + 0.85, FU + 0.95, 0.18]]) { K.beam(B('steel'), [x, FU, z], [x, y, z], 0.025); cone('brass', x, z, y, r, y + 0.04, 0.03, 12); }
    cyl('dark', [dx + 0.95, FU, dz], [dx + 0.95, FU + 0.5, dz], 0.18, 10); K.beam(B('steel'), [dx + 0.95, FU, dz], [dx + 0.95, FU + 0.45, dz], 0.05);
    solid(-569.2, -248.4, -566.9, -246.5, FU, FU + 1.2, { surface: 'wood' });
  }

  // ================================================================ lights (8) and fake pools
  for (const [x, y, z, intensity, distance] of [[-589.5, 4.5, -255.4, 14, 12], [-584.0, 5.0, -256.5, 12, 11]]) K.light(x, y, z, { intensity, distance, color: 0xffe6c8 });
  for (const x of [-576.9, -570.3]) for (const z of [-261.5, -254.5, -247.5]) K.light(x, 5.5, z, { intensity: 12, distance: 11, color: 0xfff0dc });
  for (const [x, z] of [[-589.2, -255.6], [-584.5, -255.6]]) K.lightPool(x, z, 3.0, { y: FL + 0.012, color: 0xffe2bc, intensity: 0.14 });
  for (const x of [-576.9, -570.3]) for (const z of [-261.5, -254.5, -247.5]) K.lightPool(x, z, 3.0, { y: FU + 0.012, color: 0xffe8c8, intensity: 0.12 });

  // ================================================================ colliders for the shell (the module drops the link prism and cuts the block prism)
  const Wl = { surface: 'concrete' }, Wn = { surface: 'concrete', noNav: true }, Fl = { surface: 'stone' };
  // link (lobby): floor, roof slab, lot wall either side of the door, lintel, swung leaves, court / west walls, east wall with the doorway
  solid(-593.3, -258.4, -581.1, -252.4, -1.5, FL, Fl); solid(-593.3, -258.4, -581.1, -252.4, CL, LT, Wn);
  solid(-593.3, -258.4, D0, LZ0, -1.5, LT, Wl); solid(D1, -258.4, -581.1, LZ0, -1.5, LT, Wl); solid(D0, -258.4, D1, LZ0, DH, LT, Wn);
  solid(D0, -258.2, D0 + 0.06, -257.25, FL, FL + 2.3, { surface: 'metal' }); solid(D1 - 0.06, -258.2, D1, -257.25, FL, FL + 2.3, { surface: 'metal' });
  solid(-593.3, LZ1, -581.1, -252.4, -1.5, LT, Wl); solid(-593.3, -258.4, LX0, -252.4, -1.5, LT, Wl);
  solid(LX1, -258.4, UX0, DZ0, -1.5, LT, Wl); solid(LX1, DZ1, UX0, -252.4, -1.5, LT, Wl); solid(LX1, DZ0, UX0, DZ1, -1.5, FU, Fl); solid(LX1, DZ0, UX0, DZ1, DY, LT, Wn);
  // lounge (block NW corner): walls, floor, ceiling slab
  solid(-581.1, -265.7, UX0, -258.4, -1.5, BT, Wl); solid(-581.1, -252.4, UX0, -242.9, -1.5, BT, Wl);
  solid(-581.1, -265.7, -566.07, UZ0, -1.5, BT, Wl); solid(UX1, UZ0, -566.07, -242.9, -1.5, BT, Wl); solid(-581.1, UZ1, -566.07, -242.9, -1.5, BT, Wl);
  solid(-581.1, -265.7, -566.07, -242.9, -1.5, FU, Fl); solid(-581.1, -265.7, -566.07, -242.9, CU, BT, Wn);
  K.navOpen.push([-587.2, -262, -587.2, -255.5, 1.8], [-587.2, -255.5, -587.2, -253.5, 1.5], [-587.2, -253.5, -581.9, -253.5, 1.4], [-581.9, -253.5, -578, -253.5, 1.4]);
  K.interior({ x0: LX0, z0: LZ0, x1: LX1, z1: LZ1 }, 0.65, CL);
  K.interior({ x0: UX0, z0: UZ0, x1: UX1, z1: UZ1 }, 2.65, CU);
}

// ---------------------------------------------------------------- module hook (wiley.js)
/**
 * The Wiley Hall lobby and upper lounge: colliders, interiorBoxes, navOpen and light descriptors now (dry kit at the hall's
 * baseY, so collision is world), meshes and materials in interior.build() (meshOnly kit, parented under the hall group at baseY).
 * o: { btop, ltop } the hall's block and link roof tops (hall-local).
 */
export function wileyLobby(baseY = 0, o = {}) {
  const D = createInterior({ dry: true, baseY, name: 'wiley-lobby' });
  plan(D, o);
  const { solids, boxes, interiorBoxes, lights, navOpen } = D.finish();
  for (const l of lights) l.position.y -= baseY; // hifi/hotspots.js parents these to the module group, which sits at baseY
  let pump = null;
  return {
    solids, boxes, interiorBoxes, lights, navOpen,
    interior: {
      // the storefront glass is clear, so the lobby (and the lounge doorway beyond) reads from the lot: show within `see` of it
      anchor: [-578, -255], radius: 120, show: 6,
      // the lounge's block windows are clear too (hall S.blockClear): its N and W window walls are entrances as well
      entrances: [[-587.2, -258.3, baseY + 2.5], [-577.4, -265.7, baseY + 4.8], [-570.0, -265.7, baseY + 4.8], [-581.1, -262.0, baseY + 4.8], [-581.1, -247.0, baseY + 4.8]], see: 50,
      build: () => {
        const M = materials(), K = createInterior({ materials: M, meshOnly: true, name: 'wiley-lobby' });
        plan(K, o);
        const { tris } = K.finish();
        K.group.userData.tris = tris; pump = todPump(M); pump();
        K.group.traverse((m) => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; } }); // world: no sun-shadow streaks inside
        return { group: K.group };
      },
    },
    update: () => { if (pump) pump(); },
  };
}
