// Cary Quadrangle interior (alt/dorms-north, interiors phase): the ground floor of the South wing west of the Gate Tower, entered
//   from Spitzer Court by the north door (S wing door u 19) and six steps up to the 1.0 m floor. West: the Knight Spot grill
//   (acid-stained concrete with saw-cut rings, an elliptical honey-wood ceiling cloud with a red fascia, a high counter with red
//   stools under bronze pendants, glowing wall discs, copper-red mosaic columns, printed table tops). East: the lounge (the 2005
//   renovation photo: curved channel-tufted sectional round a TV, ring-pattern carpet with a brass edge, polished brown floor
//   with a gold inlay grid, cream round columns, tile ceiling with cross beams and drum lights, a glazed vending room).
//   World x/z, module-local y (exterior grade 0, floor 1.0, ceiling 3.6). Colliders eager (dry kit), meshes lazy (meshOnly kit).
// References: reference/alt/cary-quad/interior/ (UNS 2005 lounge award photo, UNS 2007 Knight Spot photo). Canvas textures only.
import { CanvasTexture, DoubleSide, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from 'three';
import { createInterior, runPlan } from './interior-kit.js';
import { currentTod } from '../../env/sky.js';

const F = 1.0, CY = 3.6;
// inner faces / outer faces of the S wing west block (exterior: x -373.8..-344.6, z -533.9..-520.3)
const ZN = -533.4, ZNO = -533.9, ZS = -520.7, ZSO = -520.3, XE = -345.0, XEO = -344.6, XW = -373.4, XWO = -373.8;
const ZB = -527.5, XP = -359.1; // grill south wall (the WA wing block is behind it), grill / lounge boundary
const DX0 = -355.8, DX1 = -353.8, DH = 2.35, WZ = -531.6; // north door (2.0 x 2.35 clear), top of the entry steps
const CL = [-366.3, -530.5, 6.2, 2.5]; // grill ceiling cloud: centre x, z, semi-axes x, z
const TVC = [-359.0, -524.1], SR = 3.3; // lounge TV centre, sectional radius
const edgeX = (z) => -351.7 + 0.55 * Math.sin((z + 531) / 2); // carpet / polished floor boundary
const inCloud = (x, z) => ((x - CL[0]) / CL[2]) ** 2 + ((z - CL[1]) / CL[3]) ** 2 < 1;
const cloudY = (x, z) => 3.2 + 0.22 * Math.max(0, 1 - ((x - CL[0]) / CL[2]) ** 2 - ((z - CL[1]) / CL[3]) ** 2); // underside of the vaulted cloud
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// windows (exterior cary-quad.js winH: half-width 0.725, sill F + 0.75, head F + 2.45) and their pane planes just inside the glass
const WIN_N = [[-372.18, -533.66], [-368.05, -533.88], [-364.35, -533.88], [-359.2, -533.66], [-349.47, -533.66], [-346.22, -533.66]];
const WIN_S = [[-357.64, -520.54], [-353.85, -520.32], [-350.15, -520.32], [-346.46, -520.54]];
const WIN_W = [[-529.7, -373.56]];

// ---------------------------------------------------------------- canvas textures (built lazily, in build())
const cv = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const tex = (c, rx = 1, ry = 1) => { const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; t.colorSpace = SRGBColorSpace; return t; };
function rng(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }
const wrap9 = (fn) => { for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) fn(ox, oy); };
function brownTex() { // 3 m of acid-stained concrete: warm brown, darker and lighter clouds, fine speckle (seamless)
  const r = rng(11), c = cv(512, 512), g = c.getContext('2d'); g.fillStyle = '#8a5532'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 70; i++) {
    const x = r() * 512, y = r() * 512, rad = 30 + r() * 150, k = r(), col = k < 0.4 ? 'rgba(60,28,14,.22)' : k < 0.75 ? 'rgba(178,108,56,.2)' : 'rgba(120,58,24,.22)';
    wrap9((ox, oy) => { const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x + ox - rad, y + oy - rad, 2 * rad, 2 * rad); });
  }
  for (let i = 0; i < 3500; i++) { g.fillStyle = r() < 0.5 ? 'rgba(40,18,8,.25)' : 'rgba(225,175,120,.16)'; g.fillRect(r() * 512, r() * 512, 1 + r() * 2, 1 + r() * 2); }
  return tex(c, 1 / 3, 1 / 3);
}
function carpetTex() { // 1.5 m of the lounge carpet: beige field, burgundy / ochre / slate rings and dots (seamless)
  const r = rng(23), c = cv(512, 512), g = c.getContext('2d'); g.fillStyle = '#b6996f'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(90,68,46,.16)' : 'rgba(232,212,172,.16)'; g.fillRect(r() * 512, r() * 512, 2, 2); }
  const pal = ['#7a1c2a', '#93263a', '#6a1822', '#c08a2e', '#d6a94a', '#4f5d6b', '#8b6b4a'];
  for (let i = 0; i < 260; i++) {
    const x = r() * 512, y = r() * 512, rad = 7 + r() * 26, lw = 3 + r() * 6, col = pal[(r() * pal.length) | 0], fill = r() < 0.25;
    wrap9((ox, oy) => { g.beginPath(); g.arc(x + ox, y + oy, fill ? rad * 0.45 : rad, 0, 7); if (fill) { g.fillStyle = col; g.fill(); } else { g.strokeStyle = col; g.lineWidth = lw; g.stroke(); } });
  }
  for (let i = 0; i < 46; i++) { // the photo's busy circles: concentric ring clusters, alternating colours, a dot at the centre
    const x = r() * 512, y = r() * 512, n = 2 + ((r() * 3) | 0), r0 = 6 + r() * 6, step = 6 + r() * 5, c0 = (r() * pal.length) | 0;
    wrap9((ox, oy) => { for (let k = n; k >= 1; k--) { g.beginPath(); g.arc(x + ox, y + oy, r0 + k * step, 0, 7); g.strokeStyle = pal[(c0 + k * 2) % pal.length]; g.lineWidth = step * 0.55; g.stroke(); }
      g.beginPath(); g.arc(x + ox, y + oy, r0 * 0.6, 0, 7); g.fillStyle = pal[(c0 + 1) % pal.length]; g.fill(); });
  }
  return tex(c, 1 / 1.5, 1 / 1.5);
}
function slatTex() { // 0.96 m of the honey-wood slat cloud: eight 0.12 m slats along x with dark 22 mm reveals (mipmaps fade them to honey far off)
  const r = rng(61), c = cv(256, 256), g = c.getContext('2d');
  for (let j = 0; j < 8; j++) {
    const v = 0.92 + r() * 0.16; g.fillStyle = `rgb(${Math.min(255, 204 * v) | 0},${144 * v | 0},${80 * v | 0})`; g.fillRect(0, j * 32, 256, 32);
    for (let k = 0; k < 14; k++) { g.fillStyle = r() < 0.5 ? 'rgba(120,70,30,.16)' : 'rgba(240,190,130,.14)'; g.fillRect(0, j * 32 + 6 + r() * 24, 256, 1 + r() * 1.5); }
    g.fillStyle = '#3a2416'; g.fillRect(0, j * 32, 256, 6); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, j * 32 + 6, 256, 2);
  }
  return tex(c);
}
function mosaicTex() { // 0.5 m of copper-red glass mosaic (3 cm tesserae), dark grout, a few gold flecks
  const r = rng(5), c = cv(256, 256), g = c.getContext('2d'); g.fillStyle = '#2e140c'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) {
    const v = 0.7 + r() * 0.5, gold = r() < 0.06;
    g.fillStyle = gold ? `rgb(${200 * v | 0},${140 * v | 0},${60 * v | 0})` : `rgb(${Math.min(255, 158 * v) | 0},${54 * v | 0},${30 * v | 0})`; g.fillRect(i * 16 + 1, j * 16 + 1, 14, 14);
    g.fillStyle = 'rgba(255,220,180,.18)'; g.fillRect(i * 16 + 2, j * 16 + 2, 5, 3);
  }
  return tex(c, 2, 2);
}
// atlas 1024 x 512: TV picture, three vending fronts, a round table print, the KNIGHT SPOT sign, a poster
const AW = 1024, AH = 512, auv = (x0, y0, x1, y1) => { const u0 = x0 / AW, u1 = x1 / AW, v1 = 1 - y0 / AH, v0 = 1 - y1 / AH; return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; };
const UV = { tv: auv(2, 2, 510, 286), snack: auv(514, 2, 702, 382), drink: auv(706, 2, 894, 382), coffee: auv(898, 2, 1022, 254), sign: auv(226, 290, 734, 350), poster: auv(738, 386, 862, 510) };
const PRINT = [112, 400, 106]; // round table print: centre x, y and radius (atlas px)
function atlasTex() {
  const r = rng(71), c = cv(AW, AH), g = c.getContext('2d'); g.fillStyle = '#101010'; g.fillRect(0, 0, AW, AH);
  // TV: a football broadcast (stands, striped field, yard lines in perspective, players, score bug)
  g.fillStyle = '#2f7a34'; g.fillRect(0, 0, 512, 288);
  for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#2a6e2f' : '#36853a'; g.beginPath(); g.moveTo(i * 60 - 120, 288); g.lineTo(i * 60 - 60, 288); g.lineTo(i * 60 + 10, 60); g.lineTo(i * 60 - 50, 60); g.fill(); }
  g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 3; for (let i = -2; i < 12; i++) { g.beginPath(); g.moveTo(i * 60, 288); g.lineTo(i * 60 + 70, 60); g.stroke(); }
  g.fillStyle = '#1c1c22'; g.fillRect(0, 0, 512, 60); for (let i = 0; i < 900; i++) { g.fillStyle = ['#c9a43a', '#e8e0d0', '#222', '#8a7a5a', '#b33'][(r() * 5) | 0]; g.fillRect(r() * 512, r() * 58, 2, 2); }
  for (let i = 0; i < 16; i++) { const x = 60 + r() * 400, y = 110 + r() * 140, gold = i % 2; g.fillStyle = gold ? '#c9a43a' : '#f2f2f2'; g.fillRect(x, y, 9, 15); g.fillStyle = gold ? '#111' : '#a0192a'; g.fillRect(x, y + 15, 9, 7); g.fillStyle = gold ? '#d8b048' : '#c8102e'; g.beginPath(); g.arc(x + 4.5, y - 3, 4.5, 0, 7); g.fill(); }
  g.fillStyle = 'rgba(12,12,22,.9)'; g.fillRect(16, 248, 330, 28); g.fillStyle = '#c9a43a'; g.fillRect(16, 248, 8, 28);
  g.fillStyle = '#fff'; g.font = 'bold 17px Helvetica, Arial, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText('PUR 24   IU 17    3RD  4:12', 32, 262);
  // vending A: snacks behind glass (spiral rows), keypad column
  const vend = (x0, x1, y1) => { g.fillStyle = '#18181b'; g.fillRect(x0, 0, x1 - x0, y1); };
  vend(512, 704, 384); g.fillStyle = '#0c0c0e'; g.fillRect(520, 10, 132, 300);
  for (let row = 0; row < 6; row++) { g.fillStyle = '#3a3a40'; g.fillRect(520, 52 + row * 48, 132, 3); for (let k = 0; k < 5; k++) { const col = ['#d23a2a', '#f0c030', '#3a6ad2', '#2a9a4a', '#e86a20', '#8a3ad2', '#f2f2f2'][(r() * 7) | 0]; g.fillStyle = col; g.fillRect(523 + k * 26, 18 + row * 48, 22, 32); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(525 + k * 26, 22 + row * 48, 18, 5); } }
  const gl = g.createLinearGradient(520, 0, 652, 0); gl.addColorStop(0, 'rgba(255,255,255,.12)'); gl.addColorStop(0.5, 'rgba(255,255,255,0)'); gl.addColorStop(1, 'rgba(255,255,255,.08)'); g.fillStyle = gl; g.fillRect(520, 10, 132, 300);
  g.fillStyle = '#2c2c30'; g.fillRect(658, 20, 38, 150); for (let k = 0; k < 12; k++) { g.fillStyle = '#9a9aa0'; g.fillRect(663 + (k % 3) * 11, 60 + ((k / 3) | 0) * 22, 8, 12); } g.fillStyle = '#5ad25a'; g.fillRect(663, 28, 28, 14);
  g.fillStyle = '#050505'; g.fillRect(530, 324, 112, 44);
  // vending B: cold drinks, a lit brand panel and bottle rows
  vend(704, 896, 384); const gd = g.createLinearGradient(712, 0, 888, 0); gd.addColorStop(0, '#a00c22'); gd.addColorStop(0.5, '#e01a32'); gd.addColorStop(1, '#a00c22'); g.fillStyle = gd; g.fillRect(712, 10, 140, 360);
  g.save(); g.translate(782, 190); g.rotate(-Math.PI / 2); g.fillStyle = '#fff'; g.font = 'italic 900 40px Georgia, serif'; g.textAlign = 'center'; g.fillText('ICE COLD', 0, 0); g.restore();
  for (let k = 0; k < 6; k++) { g.fillStyle = ['#2a5ad2', '#f2f2f2', '#2a9a4a', '#f0c030', '#e86a20', '#3a3a3a'][k]; g.fillRect(722 + k * 21, 300, 15, 50); g.fillRect(726 + k * 21, 292, 7, 9); }
  g.fillStyle = '#2c2c30'; g.fillRect(856, 30, 34, 120); for (let k = 0; k < 8; k++) { g.fillStyle = '#c8c8cc'; g.fillRect(861 + (k % 2) * 14, 40 + ((k / 2) | 0) * 26, 11, 18); }
  // vending C: hot drinks
  vend(896, 1024, 256); const gc = g.createLinearGradient(0, 8, 0, 248); gc.addColorStop(0, '#6a3a1e'); gc.addColorStop(1, '#2a160a'); g.fillStyle = gc; g.fillRect(904, 8, 112, 200);
  g.fillStyle = '#f2e6d0'; g.beginPath(); g.moveTo(938, 70); g.lineTo(982, 70); g.lineTo(976, 130); g.lineTo(944, 130); g.fill(); g.fillStyle = '#c8102e'; g.fillRect(940, 88, 40, 12);
  g.font = 'bold 18px Helvetica, Arial, sans-serif'; g.textAlign = 'center'; g.fillStyle = '#f2e6d0'; g.fillText('HOT DRINKS', 960, 168); g.fillStyle = '#050505'; g.fillRect(930, 214, 60, 34);
  // round table print: glossy yellow top with old labels, logos and type (Knight Spot photo)
  g.save(); g.beginPath(); g.arc(PRINT[0], PRINT[1], PRINT[2], 0, 7); g.clip(); g.fillStyle = '#e2bd4c'; g.fillRect(0, 288, 224, 224);
  for (let i = 0; i < 26; i++) { const x = r() * 224, y = 288 + r() * 224, w = 20 + r() * 60, h = 10 + r() * 30; g.save(); g.translate(x, y); g.rotate((r() - 0.5) * 1.2); g.fillStyle = ['rgba(250,240,210,.75)', 'rgba(180,40,30,.65)', 'rgba(30,30,30,.45)', 'rgba(240,200,90,.8)'][(r() * 4) | 0]; g.fillRect(-w / 2, -h / 2, w, h);
    g.fillStyle = 'rgba(40,20,10,.6)'; for (let k = 0; k < 3; k++) g.fillRect(-w / 2 + 3, -h / 2 + 3 + k * (h / 3), w * (0.4 + r() * 0.5), 2); g.restore(); }
  for (let i = 0; i < 5; i++) { const x = 30 + r() * 164, y = 318 + r() * 164; g.strokeStyle = '#b02a20'; g.lineWidth = 4; g.beginPath(); g.arc(x, y, 12 + r() * 10, 0, 7); g.stroke(); g.fillStyle = '#f4ead0'; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); }
  g.restore();
  // KNIGHT SPOT sign: warm channel letters on a dark band
  g.fillStyle = '#1a0d0a'; g.fillRect(224, 288, 512, 64); g.fillStyle = '#7a1f1a'; g.fillRect(224, 342, 512, 6);
  g.font = 'bold 46px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#ffb060'; g.shadowBlur = 10; g.fillStyle = '#f6dca4'; g.fillText('KNIGHT SPOT', 480, 318); g.shadowBlur = 0;
  // poster: Cary Quadrangle 1928
  g.fillStyle = '#efe4c8'; g.fillRect(736, 384, 128, 128); g.fillStyle = '#1a1a1a'; g.fillRect(744, 392, 112, 70); g.fillStyle = '#c9a43a'; g.beginPath(); g.moveTo(800, 400); g.lineTo(830, 412); g.lineTo(826, 446); g.lineTo(800, 458); g.lineTo(774, 446); g.lineTo(770, 412); g.fill();
  g.fillStyle = '#1a1a1a'; g.font = 'bold 15px Georgia, serif'; g.fillText('CARY QUAD', 800, 478); g.font = '11px Georgia, serif'; g.fillText('EST. 1928', 800, 496);
  const t = tex(c); t.wrapS = t.wrapT = 1001; t.anisotropy = 4; return t;
}

/** materials, keyed for the kit (only called in build()) */
// world: each painter once (the warm list paints them ahead of the build, one per slice)
const TEXW = [brownTex, atlasTex, slatTex, carpetTex, mosaicTex];
const TEXC = new Map(), tx = (f) => { if (!TEXC.has(f)) TEXC.set(f, f()); return TEXC.get(f); };
function materials() {
  const std = (o) => new MeshStandardMaterial({ side: DoubleSide, ...o });
  const glow = (color, map, k = 1) => std({ color: 0x000000, emissive: color, emissiveIntensity: k, emissiveMap: map || null, roughness: 0.9 });
  const glass = std({ color: 0xd6e4ea, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.18, depthWrite: false }); glass.userData.clearGlass = true;
  const bt = tx(brownTex), at = tx(atlasTex);
  const M = {
    olive: std({ color: 0xbca684, roughness: 0.9 }), tan: std({ color: 0xdcbc8c, roughness: 0.9 }), ceil: std({ color: 0xd8cbb0, roughness: 0.95 }),
    dceil: std({ color: 0x2b2019, roughness: 0.95 }), woodc: std({ color: 0xcc9050, roughness: 0.35 }), slats: std({ map: tx(slatTex), roughness: 0.4 }), red: std({ color: 0x7a1f1a, roughness: 0.6 }),
    base: std({ color: 0x3a2416, roughness: 0.6 }), brown: std({ map: bt, color: 0xffe2c4, roughness: 0.1 }), conc: std({ map: bt, color: 0xffc890, roughness: 0.14 }),
    carpet: std({ map: tx(carpetTex), roughness: 1 }), gold: std({ color: 0xc9a050, roughness: 0.5, metalness: 0.4 }), mosaic: std({ map: tx(mosaicTex), roughness: 0.3, metalness: 0.15 }),
    prints: std({ map: at, roughness: 0.25 }), screens: glow(0xffffff, at, 1.0), fabric: std({ color: 0xc9a36a, roughness: 0.95 }),
    seatRed: std({ color: 0x6e1622, roughness: 0.85 }), seatCream: std({ color: 0xead690, roughness: 0.5 }), frame: std({ color: 0x161616, roughness: 0.5, metalness: 0.3 }),
    top: std({ color: 0xc8a26a, roughness: 0.4 }), cream: std({ color: 0xe6cf9f, roughness: 0.8 }), glass,
    alu: std({ color: 0x9a9c9e, roughness: 0.4, metalness: 0.6 }), light: glow(0xfff2dc, null, 1.6), day: glow(0xdfe9f2, null, 1),
    stone: std({ color: 0xbdb3a2, roughness: 0.8 }), reveal: std({ color: 0xe2d6bf, roughness: 0.9 }),
  };
  M.screens.color.set(0x111111); M.screens.map = at;
  M.brown.color.setRGB(2.5, 2.8, 2.8); M.conc.color.setRGB(2.0, 1.7, 1.2); // linear gain > 1: lift the shared dark stain map to caramel terrazzo / amber concrete
  for (const [k, m] of Object.entries(M)) { m.name = 'cary_' + k; if (k !== 'glass' && k !== 'light') m.userData.interior = true; }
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
function* plan(K) { // world: a generator (yields between sections: the build runs in ~6 ms slices)
  const PI = Math.PI, B = (k) => K.buf(k);
  const qn = (Bk, a, b, c, d, n, uvs) => { if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bk.q(a, b, c, d, 1, 1, uvs); else Bk.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]]); };
  const bx = (k, x0, y0, z0, x1, y1, z1) => K.box(B(k), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, 0);
  const solid = (x0, z0, x1, z1, y0, y1, o = {}) => K.collide([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, o);
  const sbx = (k, x0, y0, z0, x1, y1, z1, o) => { bx(k, x0, y0, z0, x1, y1, z1); solid(x0, z0, x1, z1, y0, y1, o); };
  const hplane = (k, x0, z0, x1, z1, y, down, s = 1) => qn(B(k), [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, down ? -1 : 1, 0], [[x0 * s, z0 * s], [x1 * s, z0 * s], [x1 * s, z1 * s], [x0 * s, z1 * s]]);
  const P = (ax, u, y, c) => (ax === 'x' ? [u, y, c] : [c, y, u]);
  const N = (ax, s) => (ax === 'x' ? [0, 0, s] : [s, 0, 0]);
  const U3 = (ax, s) => (ax === 'x' ? [s, 0, 0] : [0, 0, s]);
  const vquad = (k, ax, c, u0, u1, y0, y1, s, uvs) => qn(B(k), P(ax, u0, y0, c), P(ax, u1, y0, c), P(ax, u1, y1, c), P(ax, u0, y1, c), N(ax, s), uvs || [[u0, y0], [u1, y0], [u1, y1], [u0, y1]]);
  const abox = (k, ax, ua, ub, ya, yb, ca, cb) => { const p = P(ax, ua, 0, ca), q = P(ax, ub, 0, cb); bx(k, Math.min(p[0], q[0]), ya, Math.min(p[2], q[2]), Math.max(p[0], q[0]), yb, Math.max(p[2], q[2])); };
  // a picture quad on a wall face (normal N(ax, s)) with atlas uvs in [bottom-left, bottom-right, top-right, top-left] order as seen
  const panel = (k, ax, c, s, u0, u1, y0, y1, uvs) => { const [l, rr] = (ax === 'x') === (s > 0) ? [u0, u1] : [u1, u0]; qn(B(k), P(ax, l, y0, c), P(ax, rr, y0, c), P(ax, rr, y1, c), P(ax, l, y1, c), N(ax, s), uvs); };
  const lineH = (k, ax0, az, bx0, bz, y, w) => { const L = Math.hypot(bx0 - ax0, bz - az) || 1, nx = (-(bz - az) / L) * w / 2, nz = ((bx0 - ax0) / L) * w / 2; qn(B(k), [ax0 + nx, y, az + nz], [bx0 + nx, y, bz + nz], [bx0 - nx, y, bz - nz], [ax0 - nx, y, az - nz], [0, 1, 0]); };
  function disc(k, x, y, z, rad, down, n = 12) { const Bk = B(k); for (let i = 0; i < n; i++) { const t0 = (i / n) * 2 * PI, t1 = ((i + 1) / n) * 2 * PI; qn(Bk, [x, y, z], [x + Math.sin(t0) * rad, y, z + Math.cos(t0) * rad], [x + Math.sin(t1) * rad, y, z + Math.cos(t1) * rad], [x, y, z], [0, down ? -1 : 1, 0]); } }
  function vdisc(k, ax, c, s, u, y, rad, n = 18) { const Bk = B(k), m = P(ax, u, y, c); for (let i = 0; i < n; i++) { const t0 = (i / n) * 2 * PI, t1 = ((i + 1) / n) * 2 * PI; qn(Bk, m, P(ax, u + Math.cos(t0) * rad, y + Math.sin(t0) * rad, c), P(ax, u + Math.cos(t1) * rad, y + Math.sin(t1) * rad, c), m, N(ax, s)); } }
  function cone(k, x, z, ya, ra, yb, rb, n = 10) { const Bk = B(k); for (let i = 0; i < n; i++) { const t0 = (i / n) * 2 * PI, t1 = ((i + 1) / n) * 2 * PI, tm = (t0 + t1) / 2; qn(Bk, [x + Math.sin(t0) * ra, ya, z + Math.cos(t0) * ra], [x + Math.sin(t1) * ra, ya, z + Math.cos(t1) * ra], [x + Math.sin(t1) * rb, yb, z + Math.cos(t1) * rb], [x + Math.sin(t0) * rb, yb, z + Math.cos(t0) * rb], [Math.sin(tm), 0.6, Math.cos(tm)]); } }
  function cyl(k, a, b, rad, n = 8) { // n-sided capped cylinder from a to b
    const d = sub(b, a), L = Math.hypot(...d); if (L < 1e-4) return; const u = d.map((v) => v / L);
    let e1 = crs(u, Math.abs(u[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]); const l1 = Math.hypot(...e1); e1 = e1.map((v) => v / l1); const e2 = crs(u, e1), Bk = B(k);
    const at = (o, t) => { const cs = Math.cos(t) * rad, sn = Math.sin(t) * rad; return [o[0] + e1[0] * cs + e2[0] * sn, o[1] + e1[1] * cs + e2[1] * sn, o[2] + e1[2] * cs + e2[2] * sn]; };
    for (let i = 0; i < n; i++) { const t0 = (i / n) * 2 * PI, t1 = ((i + 1) / n) * 2 * PI, tm = (t0 + t1) / 2, nr = [0, 1, 2].map((j) => e1[j] * Math.cos(tm) + e2[j] * Math.sin(tm));
      qn(Bk, at(a, t0), at(a, t1), at(b, t1), at(b, t0), nr); qn(Bk, a, at(a, t0), at(a, t1), a, u.map((v) => -v)); qn(Bk, b, at(b, t0), at(b, t1), b, u); }
  }
  // wall face along ax at plane c (normal sign s into the room), u0..u1 x y0..y1, minus rectangular holes {u0, u1, y0, y1}
  function face(k, ax, c, s, u0, u1, y0, y1, holes = []) {
    const us = [...new Set([u0, u1, ...holes.flatMap((h) => [h.u0, h.u1])])].filter((u) => u >= u0 && u <= u1).sort((a, b) => a - b);
    for (let i = 0; i + 1 < us.length; i++) {
      const ua = us[i], ub = us[i + 1], um = (ua + ub) / 2; if (ub - ua < 1e-4) continue;
      let cur = y0;
      for (const h of holes.filter((o) => um > o.u0 && um < o.u1).sort((a, b) => a.y0 - b.y0)) { if (h.y0 > cur + 1e-3) vquad(k, ax, c, ua, ub, cur, h.y0, s); cur = Math.max(cur, h.y1); }
      if (y1 > cur + 1e-3) vquad(k, ax, c, ua, ub, cur, y1, s);
    }
  }
  const winHole = (u) => ({ u0: u - 0.725, u1: u + 0.725, y0: F + 0.75, y1: F + 2.45 });
  // window opening: plaster reveals from the face c to the pane plane cp, a stone sill, a daylight pane with a mullion and transom
  function win(ax, c, cp, s, u) {
    const { u0, u1, y0, y1 } = winHole(u);
    for (const [uu, sg] of [[u0, 1], [u1, -1]]) qn(B('reveal'), P(ax, uu, y0, c), P(ax, uu, y0, cp), P(ax, uu, y1, cp), P(ax, uu, y1, c), U3(ax, sg));
    qn(B('reveal'), P(ax, u0, y1, c), P(ax, u1, y1, c), P(ax, u1, y1, cp), P(ax, u0, y1, cp), [0, -1, 0]);
    abox('stone', ax, u0 - 0.06, u1 + 0.06, y0 - 0.04, y0, cp, c + s * 0.06);
    vquad('day', ax, cp, u0, u1, y0, y1, s);
    abox('frame', ax, u - 0.025, u + 0.025, y0, y1, cp, cp + s * 0.04);
    abox('frame', ax, u0, u1, y0 + 1.15, y0 + 1.2, cp, cp + s * 0.04);
    for (const uu of [u0 + 0.02, u1 - 0.02]) abox('frame', ax, uu - 0.02, uu + 0.02, y0, y1, cp, cp + s * 0.04);
  }
  // closed flush door on a wall face (leaf, dark frame, pull)
  function door(ax, c, s, u0, u1) {
    abox('woodc', ax, u0, u1, F, F + 2.1, c, c + s * 0.035);
    for (const [a, b] of [[u0 - 0.06, u0], [u1, u1 + 0.06]]) abox('base', ax, a, b, F, F + 2.16, c, c + s * 0.05);
    abox('base', ax, u0 - 0.06, u1 + 0.06, F + 2.1, F + 2.16, c, c + s * 0.05);
    abox('alu', ax, u1 - 0.14, u1 - 0.11, F + 0.9, F + 1.15, c + s * 0.035, c + s * 0.08);
  }
  // thin black tubular chair with a padded seat (rolled front edge) and an arched back band, at x, z facing local +v (yaw ry)
  function chair(x, z, ry, seat) {
    const c = Math.cos(ry), s = Math.sin(ry), at = (u, v) => [x + u * c + v * s, z - u * s + v * c];
    const B3 = (k, u, y, v, sw, sh, sd, yaw = ry) => { const q = at(u, v); K.box(B(k), q[0], F + y, q[1], sw, sh, sd, yaw); };
    const bm = (k, u0, y0, v0, u1, y1, v1, r) => { const p = at(u0, v0), q = at(u1, v1); K.beam(B(k), [p[0], F + y0, p[1]], [q[0], F + y1, q[1]], r); };
    B3(seat, 0, 0.465, 0.0, 0.42, 0.05, 0.4); bm(seat, -0.2, 0.465, 0.2, 0.2, 0.465, 0.2, 0.028);
    for (const [u, v] of [[-0.2, 0.2], [0.2, 0.2], [-0.2, -0.2], [0.2, -0.2]]) bm('frame', u * 1.12, 0, v * 1.12, u, 0.44, v, 0.011);
    bm('frame', -0.2, 0.44, 0.2, 0.2, 0.44, 0.2, 0.009); bm('frame', -0.2, 0.44, -0.2, 0.2, 0.44, -0.2, 0.009);
    // arched back band (4 segments on a 0.3 m arc), two posts down to the seat
    const R = 0.3, vc = 0.06, ph = [-0.75, -0.375, 0, 0.375, 0.75];
    for (let i = 0; i < 4; i++) { const a = ph[i], b = ph[i + 1], m = (a + b) / 2, len = 2 * R * Math.sin((b - a) / 2); B3('frame', R * Math.sin(m), 0.82, vc - R * Math.cos(m), len + 0.01, 0.11, 0.012, ry - m); }
    for (const a of [-0.75, 0.75]) bm('frame', R * Math.sin(a) * 0.95, 0.44, vc - R * Math.cos(a) * 0.95, R * Math.sin(a), 0.8, vc - R * Math.cos(a), 0.01);
  }
  // round table on a pedestal with four chairs; uvc: atlas print circle for the top (else plain topK)
  function rtable(x, z, rt, topK, uvc, seat, rot = PI / 4) {
    const n = 20, y = F + 0.74, Bt = B(topK), um = uvc ? [uvc[0] / AW, 1 - uvc[1] / AH] : [0, 0];
    const uv = (t) => (uvc ? [(uvc[0] + Math.sin(t) * uvc[2]) / AW, 1 - (uvc[1] + Math.cos(t) * uvc[2]) / AH] : [Math.sin(t) * rt, Math.cos(t) * rt]);
    for (let i = 0; i < n; i++) {
      const t0 = (i / n) * 2 * PI, t1 = ((i + 1) / n) * 2 * PI, p0 = [x + Math.sin(t0) * rt, y, z + Math.cos(t0) * rt], p1 = [x + Math.sin(t1) * rt, y, z + Math.cos(t1) * rt];
      qn(Bt, [x, y, z], p0, p1, [x, y, z], [0, 1, 0], [um, uv(t0), uv(t1), um]);
      qn(B('frame'), [p0[0], y - 0.035, p0[2]], [p1[0], y - 0.035, p1[2]], p1, p0, [Math.sin((t0 + t1) / 2), 0, Math.cos((t0 + t1) / 2)]);
    }
    K.beam(B('frame'), [x, F, z], [x, y, z], 0.08);
    bx('frame', x - 0.32, F, z - 0.04, x + 0.32, F + 0.04, z + 0.04); bx('frame', x - 0.04, F, z - 0.32, x + 0.04, F + 0.04, z + 0.32);
    for (let k = 0; k < 4; k++) { const a = rot + (k * PI) / 2; chair(x + Math.sin(a) * (rt + 0.3), z + Math.cos(a) * (rt + 0.3), a + PI, seat); }
    K.collide([...Array(8)].map((_, i) => [x + Math.sin((i * PI) / 4) * rt, z + Math.cos((i * PI) / 4) * rt]), F, y + 0.02, { surface: 'wood' });
  }
  // red bar stool facing north (-z): round padded seat, a tall back pad on two posts (south side), splayed thin legs, foot ring
  function stool(x, z) {
    cyl('seatRed', [x, F + 0.74, z], [x, F + 0.81, z], 0.2, 12);
    K.box(B('seatRed'), x, F + 1.12, z + 0.2, 0.38, 0.3, 0.05, 0);
    for (const u of [-0.13, 0.13]) K.beam(B('frame'), [x + u, F + 0.8, z + 0.16], [x + u, F + 0.98, z + 0.19], 0.01);
    const L = [[-0.2, -0.2], [0.2, -0.2], [0.2, 0.2], [-0.2, 0.2]];
    for (const [u, v] of L) K.beam(B('frame'), [x + u, F, z + v], [x + u * 0.6, F + 0.74, z + v * 0.6], 0.013);
    for (let i = 0; i < 4; i++) { const [u0, v0] = L[i], [u1, v1] = L[(i + 1) % 4], k = 1 - 0.4 * (0.3 / 0.74); K.beam(B('frame'), [x + u0 * k, F + 0.3, z + v0 * k], [x + u1 * k, F + 0.3, z + v1 * k], 0.009); }
  }

  // ================================================================ floors, walls and the entry
  // grill: stained concrete with saw-cut rings; lounge: polished brown (the well of the entry steps left open)
  hplane('conc', XW, ZN, XP, ZB, F);
  hplane('brown', XP, ZN, -356.0, ZS, F, false, 2.5); hplane('brown', -356.0, WZ, -353.6, ZS, F, false, 2.5); hplane('brown', -353.6, ZN, XE, ZS, F, false, 2.5); // 1.2 m tile: terrazzo-scale mottle
  const inGrill = (x, z) => x > XW + 0.05 && x < XP - 0.05 && z > ZN + 0.05 && z < ZB - 0.05;
  for (const rad of [2.9, 4.0]) for (let i = 0; i < 56; i++) {
    const t0 = (i / 56) * 2 * PI, t1 = ((i + 1) / 56) * 2 * PI, a = [CL[0] + Math.sin(t0) * rad, CL[1] + Math.cos(t0) * rad], b = [CL[0] + Math.sin(t1) * rad, CL[1] + Math.cos(t1) * rad];
    if (inGrill(...a) && inGrill(...b)) lineH('base', a[0], a[1], b[0], b[1], F + 0.002, 0.02);
  }
  for (const [a, b] of [[[XW + 0.05, -531.2], [-369.2, -530.5]], [[-363.4, -530.5], [XP - 0.05, -532.6]]]) lineH('base', a[0], a[1], b[0], b[1], F + 0.002, 0.02);
  yield;
  // carpet from the TV wall to a wavy edge with a brass strip; gold inlay grid on the polished floor beyond it
  for (let i = 0; i < 30; i++) {
    const z0 = -531.2 + (i * (ZS + 531.2)) / 30, z1 = -531.2 + ((i + 1) * (ZS + 531.2)) / 30, e0 = edgeX(z0), e1 = edgeX(z1), y = F + 0.008;
    qn(B('carpet'), [XP, y, z0], [e0, y, z0], [e1, y, z1], [XP, y, z1], [0, 1, 0], [[XP, z0], [e0, z0], [e1, z1], [XP, z1]]);
    lineH('gold', e0, z0, e1, z1, F + 0.011, 0.05);
  }
  lineH('gold', XP, -531.2, edgeX(-531.2), -531.2, F + 0.011, 0.05);
  for (const x of [-350.4, -348.6, -346.8]) lineH('gold', x, ZN, x, ZS, F + 0.004, 0.05);
  for (const z of [-531.9, -530.1, -528.3, -526.5, -524.7, -522.9, -521.1]) lineH('gold', edgeX(z) + 0.05, z, XE, z, F + 0.004, 0.05);

  yield;
  // walls: north (windows + the door well), west end, the grill's south wall, the TV wall, south, east
  const holesN = WIN_N.map(([u]) => winHole(u));
  face('olive', 'x', ZN, 1, XW, -360.0, F, CY, holesN);
  face('tan', 'x', ZN, 1, -360.0, -356.0, F, CY, holesN);
  face('tan', 'x', ZN, 1, -356.0, -353.6, 0, CY, [{ u0: DX0, u1: DX1, y0: 0, y1: DH }]);
  face('tan', 'x', ZN, 1, -353.6, XE, F, CY, holesN);
  hplane('reveal', DX0, -533.62, DX1, ZN, DH, true); // soffit of the door head, out to the exterior tympanum
  for (const [u, cp] of WIN_N) win('x', ZN, cp, 1, u);
  face('olive', 'z', XW, 1, ZN, ZB, F, CY, WIN_W.map(([u]) => winHole(u)));
  for (const [u, cp] of WIN_W) win('z', XW, cp, 1, u);
  face('olive', 'x', ZB, -1, XW, XP, F, CY);
  face('tan', 'z', XP, 1, ZB, ZS, F, CY);
  face('tan', 'x', ZS, -1, XP, XE, F, CY, WIN_S.map(([u]) => winHole(u)));
  for (const [u, cp] of WIN_S) win('x', ZS, cp, -1, u);
  face('tan', 'z', XE, -1, ZN, ZS, F, CY);
  yield;
  // grill wainscot (dark panel band below the sills) and lounge skirting
  abox('base', 'x', XW, -360.0, F, F + 0.72, ZN, ZN + 0.03); abox('base', 'z', ZN, ZB, F, F + 0.72, XW, XW + 0.03); abox('base', 'x', XW, XP, F, F + 0.72, ZB, ZB - 0.03);
  for (const [a, b] of [[-360.0, -356.0], [-353.6, XE]]) abox('base', 'x', a, b, F, F + 0.1, ZN, ZN + 0.015);
  abox('base', 'x', XP, XE, F, F + 0.1, ZS, ZS - 0.015); abox('base', 'z', ZB, ZS, F, F + 0.1, XP, XP + 0.015); abox('base', 'z', ZN, ZS, F, F + 0.1, XE, XE - 0.015);
  door('x', ZB, -1, -371.6, -370.5); door('z', XE, -1, -532.75, -531.65);

  yield;
  // entry: stone threshold in the open door, six 0.167 m steps up the well between low cheek walls with wood caps and rails
  sbx('stone', DX0, -0.3, -534.0, DX1, 0.03, ZN, { surface: 'stone' });
  K.stairs({ x: -354.8, z: ZN, dir: 0, width: 2.0, y0: 0, rise: F, tread: 0.3, maxStep: 0.17, rails: false, mat: 'stone', riserMat: 'stone', stringerMat: 'stone', surface: 'stone' });
  for (const [a, b, rx] of [[-356.0, -355.8, -355.74], [-353.8, -353.6, -353.86]]) {
    sbx('tan', a, 0, ZN, b, F + 0.9, WZ, { surface: 'stone' });
    bx('woodc', a - 0.04, F + 0.9, ZN, b + 0.04, F + 0.95, WZ + 0.04);
    K.beam(B('alu'), [rx, 0.95, ZN + 0.1], [rx, F + 0.88, WZ - 0.1], 0.04);
  }
  solid(DX0, ZN, DX1, WZ, -2, 0, { surface: 'stone', noNav: true });

  yield;
  // ================================================================ Knight Spot grill
  hplane('dceil', XW, ZN, XP, ZB, CY, true);
  { // elliptical honey-wood slat cloud: a shallow vault rising from 3.2 at the red fascia to 3.42 at the centre, fine slat
    // reveals along x (photo), red fascia 3.2..3.5, recessed downlights
    const [cx, cz, ax, az] = CL, n = 48, NR = 6, Y = 3.2, Bw = B('slats'), su = (p) => [p[0] / 0.96, p[2] / 0.96];
    const ell = (t, r) => { const x = cx + Math.sin(t) * ax * r, z = cz + Math.cos(t) * az * r; return [x, cloudY(x, z), z]; };
    for (let i = 0; i < n; i++) {
      const t0 = (i / n) * 2 * PI, t1 = ((i + 1) / n) * 2 * PI;
      for (let j = 0; j < NR; j++) { const r0 = j / NR, r1 = (j + 1) / NR; const q = [ell(t0, r0), ell(t0, r1), ell(t1, r1), ell(t1, r0)]; qn(Bw, ...q, [0, -1, 0], q.map(su)); }
      const p0 = ell(t0, 1), p1 = ell(t1, 1), tm = (t0 + t1) / 2; qn(B('red'), p0, p1, [p1[0], 3.5, p1[2]], [p0[0], 3.5, p0[2]], [Math.sin(tm) / ax, 0, Math.cos(tm) / az]);
    }
    // the slat reveals are in the texture (was geometry: it shimmered past ~4 m)
    for (let k = 0; k < 8; k++) { const t = (k / 8) * 2 * PI, x = cx + Math.sin(t) * ax * 0.62, z = cz + Math.cos(t) * az * 0.55; disc('light', x, cloudY(x, z) - 0.008, z, 0.075, true, 8); }
    for (const x of [XW + 0.5, XP - 0.6]) for (const z of [ZN + 0.5, ZB - 0.5]) if (!inCloud(x, z)) disc('light', x, CY - 0.005, z, 0.075, true, 8);
  }
  bx('red', XP - 0.2, 3.45, ZN, XP + 0.2, CY, ZB); // bulkhead over the opening into the lounge
  yield;
  // high counter with ten red stools and five bronze pendants above it
  bx('woodc', -371.7, F, -531.95, -361.3, F + 1.0, -531.55); bx('base', -371.8, F + 1.0, -532.05, -361.2, F + 1.05, -531.45);
  K.beam(B('alu'), [-371.6, F + 0.28, -531.45], [-361.4, F + 0.28, -531.45], 0.04);
  solid(-371.8, -532.05, -361.2, -531.45, F, F + 1.05, { surface: 'wood' });
  for (let i = 0; i < 10; i++) stool(-371.3 + i * 1.066, -530.95);
  for (let i = 0; i < 5; i++) { const x = -371.0 + i * 2.3, z = -531.75, top = inCloud(x, z) ? cloudY(x, z) : CY; K.beam(B('frame'), [x, top, z], [x, 2.62, z], 0.012); cone('frame', x, z, 2.62, 0.06, 2.46, 0.2); disc('light', x, 2.475, z, 0.12, true, 10); }
  yield;
  // glowing discs on cream plates between the north windows, the KNIGHT SPOT sign, a poster, a wall TV
  for (const u of [-370.1, -366.2, -361.8]) { abox('cream', 'x', u - 0.45, u + 0.45, F + 1.15, F + 2.05, ZN, ZN + 0.04); vdisc('light', 'x', ZN + 0.045, 1, u, F + 1.6, 0.34); }
  abox('base', 'x', -368.1, -364.5, F + 1.68, F + 2.22, ZB, ZB - 0.04); panel('screens', 'x', ZB - 0.045, -1, -368.0, -364.6, F + 1.72, F + 2.18, UV.sign);
  abox('base', 'x', -363.15, -362.05, F + 1.2, F + 2.3, ZB, ZB - 0.025); panel('prints', 'x', ZB - 0.03, -1, -363.1, -362.1, F + 1.25, F + 2.25, UV.poster);
  abox('frame', 'z', -533.05, -531.85, F + 1.58, F + 2.27, XW, XW + 0.08); panel('screens', 'z', XW + 0.085, 1, -533.0, -531.9, F + 1.61, F + 2.24, UV.tv);
  yield;
  // copper-red mosaic columns with dark plinths
  for (const [x, z] of [[-372.55, -528.35], [-359.5, -527.9]]) { K.column(x, z, { r: 0.38, y0: F, y1: CY, mat: 'mosaic', seg: 16, surface: 'stone' }); cyl('base', [x, F, z], [x, F + 0.1, z], 0.41, 16); }
  for (const x of [-369.6, -366.2, -362.8]) rtable(x, -529.0, 0.5, 'prints', PRINT, 'seatCream', PI / 4 + (x + 366.2) * 0.12);

  yield;
  // ================================================================ lounge
  hplane('ceil', XP, ZN, XE, ZS, CY, true);
  for (let x = XP + 0.6; x < XE - 0.05; x += 0.6) bx('reveal', x - 0.007, CY - 0.008, ZN, x + 0.007, CY, ZS); // thin off-white T-bars
  for (let z = ZN + 0.6; z < ZS - 0.05; z += 0.6) bx('reveal', XP, CY - 0.008, z - 0.007, XE, CY, z + 0.007);
  bx('ceil', -352.12, CY - 0.24, ZN, -351.68, CY, ZS); bx('ceil', XP, 3.3, -527.42, XE, CY, -526.98); // cross beams
  bx('ceil', -349.42, 3.3, -527.0, -348.98, CY, ZS); // bulkhead over the vending room's west glass
  for (const x of [-358.0, -355.6, -353.4]) for (const z of [-530.2, -528.5, -525.8, -523.4, -521.6]) disc('light', x, CY - 0.014, z, 0.09, true, 10);
  for (const [x, z] of [[-350.4, -531.9], [-347.2, -531.9], [-350.4, -528.8], [-347.2, -528.8], [-347.1, -525.4], [-347.1, -522.3]]) { cyl('alu', [x, CY - 0.07, z], [x, CY, z], 0.34, 16); disc('light', x, CY - 0.072, z, 0.31, true, 16); }
  yield;
  // cream round columns on the carpet edge
  for (const z of [-529.6, -524.4]) { K.column(-351.9, z, { r: 0.36, y0: F, y1: CY - 0.24, mat: 'cream', seg: 16, surface: 'stone' }); cyl('base', [-351.9, F, z], [-351.9, F + 0.12, z], 0.385, 16); }
  yield;
  // TV and black cabinet on the west wall, the curved channel-tufted sectional facing it
  abox('frame', 'z', -524.92, -523.28, F + 0.8, F + 1.75, XP, XP + 0.06); panel('screens', 'z', XP + 0.065, 1, -524.85, -523.35, F + 0.85, F + 1.7, UV.tv);
  sbx('frame', XP, F, -525.0, XP + 0.45, F + 0.6, -523.2, { surface: 'wood' });
  {
    const n = 12, a0 = -0.95, da = 1.9 / n, w = 0.56;
    const seg = (a, arm) => {
      const px = TVC[0] + SR * Math.cos(a), pz = TVC[1] + SR * Math.sin(a), ry = Math.atan2(-Math.cos(a), -Math.sin(a)), c = Math.cos(ry), s = Math.sin(ry);
      const at = (u, v) => [px + u * c + v * s, pz - u * s + v * c], B3 = (k, u, y, v, sw, sh, sd) => { const q = at(u, v); K.box(B(k), q[0], F + y, q[1], sw, sh, sd, ry); };
      if (arm) { B3('fabric', 0, 0.3, 0, 0.18, 0.6, 0.86); const a0 = at(0, -0.36), a1 = at(0, 0.36); cyl('fabric', [a0[0], F + 0.6, a0[1]], [a1[0], F + 0.6, a1[1]], 0.1, 8); K.collide([[-0.1, -0.45], [0.1, -0.45], [0.1, 0.45], [-0.1, 0.45]].map(([u, v]) => at(u, v)), F, F + 0.66, { surface: 'wood' }); return; }
      B3('fabric', 0, 0.2, 0, w, 0.36, 0.84); B3('fabric', 0, 0.44, 0.1, w - 0.04, 0.13, 0.62); B3('fabric', 0, 0.6, -0.31, w, 0.5, 0.22);
      const p0 = at(-w / 2 + 0.02, -0.31), p1 = at(w / 2 - 0.02, -0.31); cyl('fabric', [p0[0], F + 0.85, p0[1]], [p1[0], F + 0.85, p1[1]], 0.11, 8);
      const f0 = at(-w / 2 + 0.03, 0.36), f1 = at(w / 2 - 0.03, 0.36); cyl('fabric', [f0[0], F + 0.4, f0[1]], [f1[0], F + 0.4, f1[1]], 0.08, 8);
      for (const u of [-w / 4, w / 4]) { const q = at(u, -0.19); cyl('fabric', [q[0], F + 0.52, q[1]], [q[0], F + 0.82, q[1]], 0.07, 6); }
      K.collide([[-w / 2, -0.45], [w / 2, -0.45], [w / 2, 0.45], [-w / 2, 0.45]].map(([u, v]) => at(u, v)), F, F + 0.9, { surface: 'wood' });
    };
    for (let i = 0; i < n; i++) seg(a0 + da * (i + 0.5), false);
    seg(a0 - 0.035, true); seg(-a0 + 0.035, true);
  }
  rtable(-357.4, -530.0, 0.55, 'top', null, 'seatRed'); rtable(-354.0, -527.8, 0.55, 'top', null, 'seatRed', 0.3); rtable(-353.6, -521.9, 0.55, 'top', null, 'seatRed', 0.1);
  rtable(-347.6, -530.9, 0.5, 'top', null, 'seatRed', 0.2);
  yield;
  // glazed vending room: aluminium-framed glass on two sides (doorway z -524.9..-523.5), three lit machines on the east wall
  const GT = 3.3;
  for (const [a, b] of [[-527.2, -524.9], [-523.5, ZS]]) { vquad('glass', 'z', -349.2, a, b, F, GT, 1); solid(-349.25, a, -349.15, b, F, GT, { surface: 'glass' }); }
  vquad('glass', 'x', -527.2, -349.2, XE, F, GT, 1); solid(-349.2, -527.25, XE, -527.15, F, GT, { surface: 'glass' });
  for (const z of [-527.2, -526.05, -524.9, -523.5, -522.4, -521.55, ZS]) bx('alu', -349.24, F, z - 0.03, -349.16, GT, z + 0.03);
  for (const x of [-349.2, -348.05, -346.9, -345.95, XE]) bx('alu', x - 0.03, F, -527.24, x + 0.03, GT, -527.16);
  for (const [a, b] of [[-527.2, -524.9], [-523.5, ZS]]) bx('alu', -349.25, F, a, -349.15, F + 0.1, b);
  bx('alu', -349.2, F, -527.25, XE, F + 0.1, -527.15);
  [UV.snack, UV.drink, UV.coffee].forEach((uv, i) => {
    const zc = -526.4 + i * 1.2; bx('frame', -345.85, F, zc - 0.47, XE, F + 1.85, zc + 0.47);
    panel('screens', 'z', -345.86, -1, zc - 0.42, zc + 0.42, F + (i === 2 ? 0.55 : 0.12), F + 1.8, uv);
  });
  solid(-345.9, -526.9, XE, -523.5, F, F + 1.85, { surface: 'metal' });

  yield;
  // ================================================================ lights (7) and fake pools
  const L = [
    [-369.6, 3.0, -530.4, 19, 12, 0xffc684], [-363.0, 3.0, -530.4, 19, 12, 0xffc684],
    [-357.2, 3.2, -528.6, 16, 14, 0xffe2bc], [-355.8, 3.2, -523.0, 16, 14, 0xffe2bc], [-349.0, 3.2, -530.6, 14, 13, 0xffe8cc],
    [-347.2, 3.1, -524.0, 10, 10, 0xeaf2ff], [-354.8, 3.1, -532.4, 7, 8, 0xffe8cc],
  ];
  for (const [x, y, z, intensity, distance, color] of L) { K.light(x, y, z, { intensity, distance, color }); K.lightPool(x, z, z > -532 || x > -354 ? 2.6 : 1.8, { y: F + 0.013, color, intensity: 0.14 }); }
  for (let i = 0; i < 5; i++) K.lightPool(-371.0 + i * 2.3, -531.75, 0.9, { y: F + 1.065, color: 0xffd8a0, intensity: 0.2 });

  yield;
  // ================================================================ colliders for the shell (y -2..CY; the exterior solid keeps 3.6..19.8)
  const W = { surface: 'stone' };
  solid(XWO, ZNO, DX0, ZN, -2, CY, W); solid(DX1, ZNO, XEO, ZN, -2, CY, W); solid(DX0, ZNO, DX1, ZN, DH, CY, { surface: 'stone', noNav: true });
  solid(XE, ZN, XEO, ZSO, -2, CY, W); solid(XP, ZS, XE, ZSO, -2, CY, W);
  solid(XWO, ZB, XP, ZSO, -2, CY, W); solid(XWO, ZN, XW, ZB, -2, CY, W);
  solid(XW, ZN, -356.0, ZB, -2, F, W); solid(XP, ZB, -356.0, ZS, -2, F, W); solid(-356.0, WZ, -353.6, ZS, -2, F, W); solid(-353.6, ZN, XE, ZS, -2, F, W);
  K.navOpen.push([-354.8, -537.0, -354.8, -530.5, 1.8], [-361.0, -530.0, -357.0, -530.0, 3.0]);
  K.interior({ x0: XW, z0: ZN, x1: XP, z1: ZB }, -0.2, CY);
  K.interior({ x0: XP, z0: ZN, x1: XE, z1: ZS }, -0.2, CY);
}

// ---------------------------------------------------------------- module hook (cary-quad.js)
/**
 * The Cary Quad ground-floor interior: colliders, interiorBoxes, navOpen and light descriptors now (dry kit at the module's baseY,
 * so collision is world), meshes and materials in interior.build() (meshOnly kit, parented under the module group at baseY).
 */
export function caryInterior(baseY = 0) {
  const D = createInterior({ dry: true, baseY, name: 'cary-interior' });
  runPlan(plan(D)); // world: unsliced (colliders now)
  const { solids, boxes, interiorBoxes, lights, navOpen } = D.finish();
  for (const l of lights) l.position.y -= baseY; // hifi/hotspots.js parents these to the module group, which sits at baseY
  let pump = null, warmM = null, building = null;
  return {
    solids, boxes, interiorBoxes, lights, navOpen,
    interior: {
      // show 4: the windows are opaque from outside, so only the open north door shows the rooms (from Spitzer Court, 35 m)
      anchor: [-359, -527], radius: 120, show: 4,
      entrances: [[-354.8, -535.0, baseY + 1.5]], see: 35,
      // world: the canvas textures, then the materials, a few ms a frame while the camera approaches (hotspots.js warmList)
      warm: [...TEXW.map((f) => () => tx(f)), () => { warmM ??= materials(); }],
      // world: build in slices (~6 ms a frame); one build only (a re-entry gets the same promise)
      build: () => (building ??= (async () => {
        const M = warmM ?? materials(), K = createInterior({ materials: M, meshOnly: true, name: 'cary-interior' });
        warmM = null; await runPlan(plan(K), 6);
        const { tris } = K.finish();
        K.group.userData.tris = tris; pump = todPump(M); pump();
        K.group.traverse((m) => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; } }); // world: no sun-shadow streaks inside; the shell shades the rooms; no sun-cascade draws
        return { group: K.group };
      })()),
    },
    update: () => { if (pump) pump(); },
  };
}
