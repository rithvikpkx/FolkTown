// Earhart Dining Court interior (alt/dorms-north, interiors phase, 2026-12-06): the 1964 front wing's dining court behind the
//   glass storefront on First Street, entered through the glass vestibule by the Amelia Earhart statue.
//   - Vestibule: walk-off mat, open outer and inner glass doors (earhart.js buildTwin vest.open), a downlight, EXIT signs.
//   - Servery (north band under a 2.75 m soffit): four stations along a curved charcoal fascia drum with brushed-steel bands and
//     flat steel sign plates (GRILL, SOUPER DELI, PIZZA, HOME STYLE), maple counters with black granite tops, tray rails, food
//     pans and sneeze glass; the deli on a curved counter bulging into the room with three soup kettles; steel back counters with
//     15 cm sage and red tile backsplashes, menu screens, a brick pizza oven, steel kitchen doors; white mini pendants and cans.
//   - Dining room (37.4 x 20 m, 3.4 m acoustic ceiling with troffers): terracotta / sage / taupe-mauve vinyl with a slate band
//     (2004 award photo), booths along the glass, 4-tops, maple columns, a salad island, a beverage counter, a dessert case,
//     a swipe podium, two public-domain 1936 photographs of Earhart with her Electra and her quote on the east wall.
//   World x/z, module-local y (floor 0.03; earhart.js is terrainAware: colliders world y = baseY + y). Colliders eager (dry kit),
//   meshes lazy (meshOnly kit, built in slices; interior.warm draws the canvases and makes the materials first).
// References: reference/alt/earhart/interior/ (Purdue News 2004 Souper Deli award photo; Commons PD Electra photos).
import { CanvasTexture, ClampToEdgeWrapping, DoubleSide, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from 'three';
import { createInterior, runPlan } from './interior-kit.js';
import { tex as fileTex } from './common.js';

const F = 0.03, CE = 3.4, SOF = 2.75; // floor, ceiling, servery soffit
const RX0 = -942.2, RX1 = -904.8, RZ0 = 161.3, ZG = 186.75, ZI = 186.74, ZF = 166.4, ZC = 166.15; // room, glass, fascia, counter front
const PIERS = [-929.833, -925.611, -921.389, -917.167, -912.944, -908.722], VP = [-938.278, -934.056], VX0 = -941.7, VX1 = -932.5;
const IZ = 186.95, ID = [-940.14, -936.17], OD = [-938.5, -935.28], OZ = 192.18, VC = 3.12; // inner screen, inner / outer doors
const DC = [-928, 152.4], RS = 14.8, RF = 14.55, RB = 13.65, TH = Math.asin(4.8 / 14.8), NA = 10; // deli drum: centre, radii, half angle
const arc = (r, t) => [DC[0] + r * Math.sin(t), DC[1] + r * Math.cos(t)];
const GR = [-941.4, -934.6], PZ = [-921.4, -914.6], HM = [-912.8, -906], KD = [-933.7, -922.2, -913.7];
const COLS = [[-929.833, 169.5], [-917.167, 169.5], [-929.833, 178.2], [-917.167, 178.2]];
const VEST = [[-941.7, 187.1], [-932.5, 187.1], [-933.3, 192.3], [-940.5, 192.3]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const lin = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255].map((v) => (v / 255) ** 2.2);

// ---------------------------------------------------------------- canvas textures (drawn once per page; warm draws them ahead)
const cv = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const tex = (c, rx = 1, ry = 1) => { const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; t.colorSpace = SRGBColorSpace; return t; };
function rng(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function vinylTex() { // the whole floor once (2004 award photo): terracotta servery, sage border, taupe-mauve field, slate band
  const W = 1024, H = 512, r = rng(19), c = cv(W, H), g = c.getContext('2d'), sx = W / 37.4, sy = H / 25.45;
  const px = (x) => (x - RX0) * sx, py = (z) => (ZG - z) * sy;
  g.fillStyle = '#b9a7a0'; g.fillRect(0, 0, W, H); // polish: field lifted a little from #b3a29c
  for (let i = 0; i < 700; i++) { g.fillStyle = r() < 0.5 ? 'rgba(80,64,60,.06)' : 'rgba(205,190,184,.07)'; g.beginPath(); g.ellipse(r() * W, r() * H, 6 + r() * 20, 4 + r() * 14, r() * 3, 0, 7); g.fill(); }
  const band = (z, rad, col) => { g.fillStyle = col; g.beginPath(); g.rect(0, py(z), W, H - py(z)); g.moveTo(px(DC[0]) + rad * sx, py(DC[1])); g.ellipse(px(DC[0]), py(DC[1]), rad * sx, rad * sy, 0, 0, Math.PI * 2); g.fill(); };
  band(168.35, 17.05, '#8e9e7c'); band(167.9, 16.6, '#ad542f'); // polish: sage, terracotta and slate a step lighter
  g.fillStyle = '#4f6075'; const o = (x0, z0, x1, z1) => g.fillRect(px(x0), py(z1), px(x1) - px(x0), py(z0) - py(z1));
  o(-940.6, 169.4, -906.4, 169.75); o(-940.6, 183.85, -906.4, 184.2); o(-940.6, 169.4, -940.25, 184.2); o(-906.75, 169.4, -906.4, 184.2);
  for (let i = 0; i < 9000; i++) { g.fillStyle = ['rgba(255,255,255,.16)', 'rgba(30,24,20,.14)', 'rgba(230,210,170,.14)'][(r() * 3) | 0]; g.fillRect(r() * W, r() * H, 1, 1); }
  const t = tex(c); t.wrapS = t.wrapT = ClampToEdgeWrapping; t.repeat.set(1 / 37.4, 1 / 25.45); t.offset.set(-RX0 / 37.4, -RZ0 / 25.45); return t;
}
function woodTex() { // 1 m of grain along v (tinted per material)
  const r = rng(41), c = cv(256, 512), g = c.getContext('2d'); g.fillStyle = '#dcc093'; g.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 220; i++) { g.fillStyle = r() < 0.5 ? 'rgba(90,50,20,.16)' : 'rgba(250,220,170,.12)'; g.fillRect(r() * 256, 0, 1 + r() * 3, 512); }
  return tex(c);
}
function graniteTex() { // 0.6 m of black granite (award photo: the counter tops)
  const r = rng(53), c = cv(256, 256), g = c.getContext('2d'); g.fillStyle = '#1e1e20'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) { g.fillStyle = ['#3a3a3e', '#8a8a90', '#121214', '#5a5658', '#c8c8cc'][(r() * 5) | 0]; g.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 2); }
  return tex(c, 1 / 0.6, 1 / 0.6);
}
function acousticTex() { // 1.2 m: 2 x 2 lay-in fissured acoustic tiles (0.6 m) in a light tee grid
  const r = rng(61), c = cv(256, 256), g = c.getContext('2d'); g.fillStyle = '#ebe7dd'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1400; i++) { g.fillStyle = r() < 0.6 ? 'rgba(120,112,98,.22)' : 'rgba(255,255,255,.35)'; g.fillRect(r() * 256, r() * 256, 1 + r() * 3, 1); }
  g.fillStyle = '#c9c4ba'; for (const k of [0, 128]) { g.fillRect(k, 0, 3, 256); g.fillRect(0, k, 256, 3); }
  return tex(c, 1 / 1.2, 1 / 1.2);
}
function wtileTex() { // 0.6 m of 15 cm glazed wall tile, white (tinted sage or red per material), light grout
  const r = rng(23), c = cv(256, 256), g = c.getContext('2d'); g.fillStyle = '#c4c2bc'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = 0.93 + r() * 0.08; g.fillStyle = `rgb(${255 * v | 0},${253 * v | 0},${248 * v | 0})`; g.fillRect(i * 64 + 2, j * 64 + 2, 60, 60); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(i * 64 + 5, j * 64 + 5, 54, 5); }
  return tex(c, 1 / 0.6, 1 / 0.6);
}
// atlas 1024 x 512: station sign plates, name board, quote, signs, four menus, swipe screen, fountain face, captions, EXIT
const AW = 1024, AH = 512, auv = (x0, y0, x1, y1) => { const u0 = (x0 + 1) / AW, u1 = (x1 - 1) / AW, v1 = 1 - (y0 + 1) / AH, v0 = 1 - (y1 - 1) / AH; return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; };
const UV = {
  grill: auv(0, 0, 512, 56), name: auv(512, 0, 1024, 56), deli: auv(0, 56, 512, 112), pizza: auv(512, 56, 1024, 112), home: auv(0, 112, 512, 168),
  quote: auv(512, 112, 1024, 224), sweets: auv(0, 168, 256, 224), bev: auv(256, 168, 512, 224),
  menu: [0, 1, 2, 3].map((i) => auv(i * 256, 224, i * 256 + 256, 416)), swipe: auv(0, 416, 128, 496), fount: auv(128, 416, 256, 512),
  cap: [auv(256, 416, 512, 448), auv(256, 448, 512, 480)], exit: auv(512, 416, 640, 464),
};
const MENUS = [
  ['GRILL', '#a8402a', [['Classic Cheeseburger', '6.25'], ['Grilled Chicken Sandwich', '6.50'], ['Black Bean Burger', '5.95'], ['Crispy Chicken Tenders', '6.75'], ['Seasoned Fries', '2.50'], ['Philly Cheesesteak', '7.25']]],
  ['SOUPER DELI', '#5f7a5a', [['Soup of the Day: Tomato Basil', '3.25'], ['Chicken Noodle', '3.25'], ['Broccoli Cheddar', '3.50'], ['Turkey Club on Ciabatta', '6.95'], ['Italian Sub', '7.25'], ['Build Your Own Wrap', '6.50']]],
  ['PIZZA', '#b8862a', [['Pepperoni', '2.75'], ['Four Cheese', '2.50'], ['Margherita', '2.75'], ['Sausage & Mushroom', '3.00'], ['Veggie Supreme', '3.00'], ['Garlic Breadsticks', '2.25']]],
  ['HOME STYLE', '#4a5a6e', [['Roast Turkey & Gravy', '7.50'], ['Mashed Potatoes', '2.25'], ['Green Beans Almondine', '2.25'], ['Mac & Cheese', '3.25'], ['Glazed Carrots', '2.25'], ['Dinner Rolls', '1.25']]],
];
function atlasTex() {
  const r = rng(73), c = cv(AW, AH), g = c.getContext('2d'); g.fillStyle = '#141414'; g.fillRect(0, 0, AW, AH);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const plate = (x, y, w, h, text, size) => { // brushed steel, dark serif letters (the SOUPER DELI plate in the award photo)
    const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#d8dce0'); gr.addColorStop(0.5, '#a9adb2'); gr.addColorStop(1, '#c6cace');
    g.fillStyle = gr; g.fillRect(x, y, w, h);
    for (let i = 0; i < 160; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.2)' : 'rgba(50,50,50,.1)'; g.fillRect(x, y + r() * h, w, 1); }
    g.strokeStyle = '#686c70'; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, w - 2, h - 2);
    g.fillStyle = '#1e1e20'; g.font = `bold ${size}px Georgia, "Times New Roman", serif`; g.fillText(text, x + w / 2, y + h / 2 + 2);
  };
  plate(0, 0, 512, 56, 'GRILL', 36); plate(0, 56, 512, 56, 'SOUPER DELI', 36); plate(512, 56, 512, 56, 'PIZZA', 36); plate(0, 112, 512, 56, 'HOME STYLE', 36);
  plate(0, 168, 256, 56, 'SWEETS', 30); plate(256, 168, 256, 56, 'BEVERAGES', 28);
  g.fillStyle = '#2a2420'; g.fillRect(512, 0, 512, 56); g.fillStyle = '#d8b062'; g.font = 'bold 30px Georgia, serif'; g.fillText('EARHART DINING COURT', 768, 30);
  g.fillStyle = '#e6dcc6'; g.fillRect(512, 112, 512, 112); g.fillStyle = '#9a8a70'; g.fillRect(560, 182, 416, 2);
  g.fillStyle = '#3a3028'; g.font = 'italic 31px Georgia, serif'; g.fillText('\u201CAdventure is worthwhile in itself.\u201D', 768, 150);
  g.font = '20px Georgia, serif'; g.fillText('Amelia Earhart', 768, 204);
  MENUS.forEach(([title, col, items], i) => {
    const x = i * 256, y = 224; g.fillStyle = '#121416'; g.fillRect(x, y, 256, 192); g.fillStyle = col; g.fillRect(x + 4, y + 4, 248, 28);
    g.textAlign = 'center'; g.fillStyle = '#ffffff'; g.font = 'bold 17px Helvetica, Arial, sans-serif'; g.fillText(title, x + 128, y + 19);
    items.forEach(([n, p], k) => { const yy = y + 50 + k * 22; g.textAlign = 'left'; g.fillStyle = '#ececec'; g.font = '12.5px Helvetica, Arial, sans-serif'; g.fillText(n, x + 10, yy); g.textAlign = 'right'; g.fillStyle = '#f0c040'; g.font = 'bold 12.5px Helvetica, Arial, sans-serif'; g.fillText(p, x + 246, yy); });
    g.textAlign = 'center'; g.fillStyle = '#8ac06a'; g.font = '11px Helvetica, Arial, sans-serif'; g.fillText('Meal swipes and Dining Dollars accepted', x + 128, y + 182);
  });
  g.textAlign = 'center';
  g.fillStyle = '#0e2a3a'; g.fillRect(0, 416, 128, 80); g.fillStyle = '#c9a43a'; g.fillRect(4, 422, 120, 12); g.fillStyle = '#fff'; g.font = 'bold 13px Helvetica, Arial, sans-serif'; g.fillText('SWIPE CARD', 64, 456); g.fillStyle = '#5ad25a'; g.fillRect(44, 474, 40, 10);
  g.fillStyle = '#2a2c30'; g.fillRect(128, 416, 128, 96); // fountain face: three flavour labels over the nozzles (generic names)
  [['COLA', '#8a1e1e'], ['LEMON LIME', '#3a8a3a'], ['ICED TEA', '#a8742a']].forEach(([n, col], k) => { const x = 132 + k * 41; g.fillStyle = col; g.fillRect(x, 420, 38, 44); g.fillStyle = '#fff'; g.font = 'bold 8px Helvetica, Arial, sans-serif'; g.fillText(n, x + 19, 442); g.fillStyle = '#9aa0a6'; g.fillRect(x + 14, 470, 10, 14); });
  g.fillStyle = '#e6dcc6'; g.fillRect(256, 416, 256, 64); g.fillStyle = '#3a3028'; g.font = 'italic 14px Georgia, serif';
  g.fillText('Amelia Earhart with the new Electra, 1936', 384, 433); g.fillText('Earhart under the nose of her Electra, 1936', 384, 465);
  g.fillStyle = '#f4f4f0'; g.fillRect(512, 416, 128, 48); g.fillStyle = '#d0201a'; g.font = 'bold 34px Helvetica, Arial, sans-serif'; g.fillText('EXIT', 576, 442);
  const t = tex(c); t.wrapS = t.wrapT = ClampToEdgeWrapping; t.anisotropy = 4; return t;
}
const TEXF = { vinyl: vinylTex, wd: woodTex, at: atlasTex, acoustic: acousticTex, granite: graniteTex, wtile: wtileTex };
const TEXC = {}, tx = (k) => (TEXC[k] ??= TEXF[k]());
/** materials, keyed for the kit (only called in build() or its warm-up) */
function materials() {
  const std = (o) => new MeshStandardMaterial({ side: DoubleSide, ...o });
  const glow = (color, map, k = 1) => std({ color: 0x000000, emissive: color, emissiveIntensity: k, emissiveMap: map || null, roughness: 0.9 });
  const glass = std({ color: 0xd6e4ea, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false }); glass.userData.clearGlass = true;
  const wd = tx('wd'), at = tx('at');
  const brick = fileTex('hifi/g5-farwest/bricks085-c.jpg'); brick.wrapS = brick.wrapT = RepeatWrapping; brick.repeat.set(1 / 1.9, 1 / 0.95);
  const photos = fileTex('hifi/dn-interiors/earhart-photos.jpg');
  const M = {
    vinyl: std({ map: tx('vinyl'), roughness: 0.5 }), // polish: 0.35 mirrored the dark ceiling plenum at grazing angles (the floor read black looking north)
    acoustic: std({ map: tx('acoustic'), roughness: 0.95 }),
    paint: std({ color: 0xe6dcc6, roughness: 0.9 }), white: std({ color: 0xf2f0ea, roughness: 0.6 }), dark: std({ color: 0x1c1c1e, roughness: 0.8 }),
    tileS: std({ map: tx('wtile'), color: 0x8fae94, roughness: 0.3 }), tileR: std({ map: tx('wtile'), color: 0xb84a36, roughness: 0.3 }),
    maple: std({ map: wd, color: 0xfff0d8, roughness: 0.45 }), granite: std({ map: tx('granite'), roughness: 0.18, metalness: 0.1 }),
    steel: std({ color: 0xb4b8bc, roughness: 0.3, metalness: 0.75 }), frame: std({ color: 0x2a2420, roughness: 0.5, metalness: 0.3 }), charcoal: std({ color: 0x3a3a3c, roughness: 0.6 }),
    glass, light: glow(0xfff4e0, null, 1.7), ember: glow(0xff7a2a, null, 2.2),
    prints: std({ map: at, roughness: 0.5 }), screens: glow(0xffffff, at, 1.0), photos: std({ map: photos, roughness: 0.6 }),
    food: std({ vertexColors: true, roughness: 0.32 }), uph: std({ vertexColors: true, roughness: 0.85 }), brick: std({ map: brick, color: 0xe0a088, roughness: 0.88 }),
  };
  M.screens.color.set(0x111111); M.screens.map = at;
  for (const [k, m] of Object.entries(M)) { m.name = 'earhart_' + k; if (k !== 'glass' && k !== 'light' && k !== 'ember') m.userData.interior = true; }
  return M;
}

// ---------------------------------------------------------------- the plan (runs twice: dry kit now, meshOnly kit in build)
function* plan(K) {
  const PI = Math.PI, B = (k) => K.buf(k), R = rng(97), Bf = K.buf('food', true), Bu = K.buf('uph', true);
  const qn = (Bk, a, b, c, d, n, uvs, col) => { if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bk.q(a, b, c, d, 1, 1, uvs, col); else Bk.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]], col); };
  const bx = (k, x0, y0, z0, x1, y1, z1, col) => K.box(typeof k === 'string' ? B(k) : k, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, 0, col);
  const solid = (x0, z0, x1, z1, y0, y1, o = {}) => K.collide([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, o);
  const sbx = (k, x0, y0, z0, x1, y1, z1, o) => { bx(k, x0, y0, z0, x1, y1, z1); solid(x0, z0, x1, z1, y0, y1, o); };
  const hplane = (k, x0, z0, x1, z1, y, down) => qn(B(k), [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, down ? -1 : 1, 0], [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
  // vertical quad a -> b ([x, z]) from y0 to y1 facing n; uv metres along the wall (or world x for tile runs)
  const vq = (k, a, b, y0, y1, n, ua = 0) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); qn(B(k), [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], n, [[ua, y0], [ua + L, y0], [ua + L, y1], [ua, y1]]); };
  // upright panel centred at x, z facing (nx, nz), width w, y0..y1, atlas uvs BL BR TR TL as seen from the front
  const pnl = (k, x, z, nx, nz, w, y0, y1, uvs) => { const rx = (nz * w) / 2, rz = (-nx * w) / 2; qn(B(k), [x - rx, y0, z - rz], [x + rx, y0, z + rz], [x + rx, y1, z + rz], [x - rx, y1, z - rz], [nx, 0, nz], uvs); };
  const discC = (Bk, x, y, z, rad, down, n = 12, col) => { for (let i = 0; i < n; i++) { const t0 = (i / n) * 2 * PI, t1 = ((i + 1) / n) * 2 * PI, a = [x + Math.sin(t0) * rad, y, z + Math.cos(t0) * rad], b = [x + Math.sin(t1) * rad, y, z + Math.cos(t1) * rad]; qn(Bk, [x, y, z], a, b, [x, y, z], [0, down ? -1 : 1, 0], [[x, z], [a[0], a[2]], [b[0], b[2]], [x, z]], col); } };
  const disc = (k, x, y, z, rad, down, n = 12) => discC(B(k), x, y, z, rad, down, n);
  const coneC = (Bk, x, z, ya, ra, yb, rb, n = 10, col) => { for (let i = 0; i < n; i++) { const t0 = (i / n) * 2 * PI, t1 = ((i + 1) / n) * 2 * PI, tm = (t0 + t1) / 2; qn(Bk, [x + Math.sin(t0) * ra, ya, z + Math.cos(t0) * ra], [x + Math.sin(t1) * ra, ya, z + Math.cos(t1) * ra], [x + Math.sin(t1) * rb, yb, z + Math.cos(t1) * rb], [x + Math.sin(t0) * rb, yb, z + Math.cos(t0) * rb], [Math.sin(tm), 0.4, Math.cos(tm)], undefined, col); } };
  const cone = (k, x, z, ya, ra, yb, rb, n = 10) => coneC(B(k), x, z, ya, ra, yb, rb, n);
  const cylV = (Bk, x, z, y0, y1, rad, n = 12, col) => { coneC(Bk, x, z, y0, rad, y1, rad, n, col); discC(Bk, x, y1, z, rad, false, n, col); };
  const fan = (k, C, P, y, down) => { for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1]; qn(B(k), [C[0], y, C[1]], [a[0], y, a[1]], [b[0], y, b[1]], [C[0], y, C[1]], [0, down ? -1 : 1, 0], [C, a, b, C]); } };
  // a box on the deli drum: radii r0..r1, angles t0..t1 (centred on the mid angle, tangent along local x)
  const abox = (k, r0, r1, t0, t1, y0, y1, col) => { const tm = (t0 + t1) / 2, p = arc((r0 + r1) / 2, tm), len = 2 * r1 * Math.sin((t1 - t0) / 2) + 0.01; K.box(typeof k === 'string' ? B(k) : k, p[0], (y0 + y1) / 2, p[1], len, y1 - y0, r1 - r0, tm, col); };
  const rot = (x, z, ry, ox, oz) => [x + ox * Math.cos(ry) + oz * Math.sin(ry), z - ox * Math.sin(ry) + oz * Math.cos(ry)];
  // polish: chamfered box (centre, size, rotation ry about y, bevel r on all 12 edges; 44 tris), as windsor-interior.js
  const rbox = (Bk, cx, cy, cz, sx, sy, sz, ry, r, col) => {
    const c = Math.cos(ry), s = Math.sin(ry), h = [sx / 2, sy / 2, sz / 2], ins = h.map((v) => Math.max(0.001, v - r));
    const P = (x, y, z) => [cx + x * c + z * s, cy + y, cz - x * s + z * c], N = (x, y, z) => [x * c + z * s, y, -x * s + z * c];
    const V = (g, ax) => P(...[0, 1, 2].map((k) => g[k] * (k === ax ? h[k] : ins[k])));
    const z2 = [0, 0];
    for (let ax = 0; ax < 3; ax++) {
      const a1 = (ax + 1) % 3, a2 = (ax + 2) % 3;
      for (const sg of [-1, 1]) { const g = (u, v) => { const t = [0, 0, 0]; t[ax] = sg; t[a1] = u; t[a2] = v; return t; }, n = [0, 0, 0]; n[ax] = sg;
        qn(Bk, V(g(-1, -1), ax), V(g(1, -1), ax), V(g(1, 1), ax), V(g(-1, 1), ax), N(...n), undefined, col); }
      for (const u of [-1, 1]) for (const v of [-1, 1]) { const g = (w) => { const t = [0, 0, 0]; t[ax] = w; t[a1] = u; t[a2] = v; return t; }, n = [0, 0, 0]; n[a1] = u; n[a2] = v;
        qn(Bk, V(g(-1), a1), V(g(1), a1), V(g(1), a2), V(g(-1), a2), N(...n), undefined, col); }
    }
    for (const gx of [-1, 1]) for (const gy of [-1, 1]) for (const gz of [-1, 1]) {
      const g = [gx, gy, gz], p0 = V(g, 0), p1 = V(g, 1), p2 = V(g, 2);
      if (dot(crs(sub(p1, p0), sub(p2, p0)), N(gx, gy, gz)) >= 0) Bk.tri(p0, p1, p2, z2, z2, z2, col); else Bk.tri(p0, p2, p1, z2, z2, z2, col);
    }
  };
  const FOOD = [[0.85, 0.62, 0.28], [0.62, 0.38, 0.18], [0.92, 0.82, 0.45], [0.35, 0.55, 0.22], [0.85, 0.22, 0.15], [0.95, 0.9, 0.8], [0.55, 0.32, 0.16], [0.95, 0.75, 0.2]];
  // a steel hotel pan at (x, z) turned ry, food base and a few glossy mounds of varied height
  const fpan = (x, z, ry, i, w = 0.5, d = 0.32) => {
    K.box(B('steel'), x, 0.944, z, w + 0.04, 0.016, d + 0.03, ry); const fc = FOOD[((i % FOOD.length) + FOOD.length) % FOOD.length]; K.box(Bf, x, 0.955, z, w - 0.03, 0.012, d - 0.03, ry, fc);
    for (let k = 0; k < 4; k++) { const t = 0.82 + R() * 0.32, hh = 0.012 + R() * 0.05, p = rot(x, z, ry, (R() - 0.5) * (w - 0.18), (R() - 0.5) * (d - 0.14)); K.box(Bf, p[0], 0.96 + hh / 2, p[1], 0.08 + R() * 0.12, hh, 0.07 + R() * 0.08, ry + R() * 1.4, fc.map((v) => Math.min(1, v * t))); }
  };

  // ================================================================ floor, walls, storefront inner face
  hplane('vinyl', RX0, RZ0, RX1, ZG, F); hplane('vinyl', VX0, ZG, VX1, 187.1, F);
  bx('dark', -940.2, F, 187.25, -933.6, F + 0.012, 191.1); // vestibule walk-off mat (on the twin's vestibule floor)
  vq('paint', [RX0, RZ0], [RX1, RZ0], F, SOF, [0, 0, 1]);
  for (const [x, nx] of [[RX0, 1], [RX1, -1]]) {
    vq('paint', [x, RZ0], [x, ZF], F, SOF, [nx, 0, 0]); vq('paint', [x, ZF], [x, ZI], F, CE, [nx, 0, 0]);
    const o = nx * 0.02; // maple wainscot with a cap and a dark base
    bx('maple', Math.min(x, x + o), F + 0.12, 167, Math.max(x, x + o), 1.0, ZI); bx('maple', Math.min(x, x + nx * 0.035), 1.0, 167, Math.max(x, x + nx * 0.035), 1.04, ZI);
    bx('dark', Math.min(x, x + nx * 0.03), F, 167, Math.max(x, x + nx * 0.03), F + 0.12, ZI);
  }
  const bays = []; { const P = [...PIERS, -904.5]; bays.push([VX1, P[0] - 0.3]); for (let i = 0; i + 1 < P.length; i++) bays.push([P[i] + 0.3, P[i + 1] - 0.3]); }
  for (const p of PIERS) vq('paint', [p - 0.3, ZI], [p + 0.3, ZI], F, CE, [0, 0, -1]);
  vq('paint', [RX0, ZI], [VX0, ZI], F, CE, [0, 0, -1]);
  vq('paint', [VX1, ZI], [RX1, ZI], 3.2, CE, [0, 0, -1]); vq('paint', [VX0, ZI], [VX1, ZI], VC, CE, [0, 0, -1]);
  hplane('paint', VX0, ZI, VX1, 187.1, VC, true);
  for (const [a, b] of bays) { bx('dark', a, F, ZI - 0.06, b, 0.15, ZI); bx('frame', a, 3.12, ZI - 0.04, b, 3.2, ZI); }

  yield; // (build slices: interior.build runs the plan a section a frame)
  // ================================================================ ceiling, servery soffit, fascia drum, signs, pendants
  hplane('acoustic', RX0, ZF, RX1, ZI, CE, true);
  for (let x = -940.7; x < RX1 - 0.7; x += 3) for (let z = 168.4; z < 185.9; z += 3) { bx('white', x - 0.33, CE - 0.03, z - 0.63, x + 0.33, CE, z + 0.63); hplane('light', x - 0.29, z - 0.59, x + 0.29, z + 0.59, CE - 0.032, true); }
  const AP = Array.from({ length: NA + 1 }, (_, i) => -TH + (2 * TH * i) / NA);
  hplane('acoustic', RX0, RZ0, RX1, ZF, SOF, true); fan('acoustic', [DC[0], ZF], AP.map((t) => arc(RS, t)), SOF, true);
  const xa = arc(RS, -TH)[0], xb = arc(RS, TH)[0];
  for (const [a, b] of [[RX0, xa], [xb, RX1]]) { vq('charcoal', [a, ZF], [b, ZF], SOF, CE, [0, 0, 1]); for (const y of [SOF + 0.04, CE - 0.12]) bx('steel', a, y, ZF, b, y + 0.04, ZF + 0.012); }
  for (let i = 0; i < NA; i++) {
    const t0 = AP[i], t1 = AP[i + 1], tm = (t0 + t1) / 2, n = [Math.sin(tm), 0, Math.cos(tm)];
    vq('charcoal', arc(RS, t0), arc(RS, t1), SOF, CE, n);
    for (const y of [SOF + 0.04, CE - 0.12]) vq('steel', arc(RS + 0.012, t0), arc(RS + 0.012, t1), y, y + 0.04, n);
  }
  pnl('prints', -938, ZF + 0.014, 0, 1, 4.1, 2.85, 3.3, UV.grill); pnl('prints', -918, ZF + 0.014, 0, 1, 4.1, 2.85, 3.3, UV.pizza); pnl('prints', -909.4, ZF + 0.014, 0, 1, 4.1, 2.85, 3.3, UV.home);
  pnl('prints', DC[0], DC[1] + RS + 0.03, 0, 1, 3.4, 2.9, 3.27, UV.deli);
  for (let x = RX0 + 0.8; x < RX1 - 0.4; x += 1.6) disc('light', x, SOF - 0.002, 163.4, 0.09, true, 10);
  const pend = (x, z, y = 2.05, top = SOF) => { K.beam(B('frame'), [x, y + 0.2, z], [x, top, z], 0.012); cone('white', x, z, y, 0.11, y + 0.2, 0.03, 10); disc('light', x, y + 0.002, z, 0.1, true, 10); };
  for (const [a, b] of [GR, PZ, HM]) for (let x = a + 0.6; x < b - 0.3; x += 1.2) pend(x, 165.9);
  for (let t = -0.28; t <= 0.281; t += 0.0933) { const p = arc(14.05, t); pend(p[0], p[1]); }

  yield;
  // ================================================================ back counters, backsplash, oven, menu screens, kitchen doors
  const BACK = [[-942.0, -934.8, 'tileR'], [-932.6, -923.3, 'tileS'], [-921.2, -919.3, 'tileR'], [-916.7, -914.6, 'tileR'], [-912.6, -905.0, 'tileS']];
  for (const [x0, x1, tl] of BACK) {
    sbx('steel', x0, F, RZ0, x1, F + 0.88, 162.0, { surface: 'metal' }); bx('granite', x0 - 0.02, F + 0.88, RZ0, x1 + 0.02, F + 0.92, 162.04);
    vq(tl, [x0, RZ0 + 0.006], [x1, RZ0 + 0.006], 0.92, SOF, [0, 0, 1], x0);
  }
  vq('tileR', [-919.3, RZ0 + 0.006], [-916.7, RZ0 + 0.006], 1.9, SOF, [0, 0, 1], -919.3);
  bx('maple', -932.4, 1.53, RZ0, -923.5, 1.57, RZ0 + 0.32); // deli shelf (bread, bowls)
  for (let x = -932.1; x < -923.8; x += 0.32) cylV(Bf, x, RZ0 + 0.16, 1.57, 1.57 + 0.06 + R() * 0.05, 0.1, 8, [0.86 + R() * 0.1, 0.84, 0.78]);
  bx('frame', -941.6, F + 0.92, RZ0 + 0.05, -938.2, F + 0.96, 161.95); bx('steel', -942.0, 2.15, RZ0, -934.8, 2.6, 162.45); // griddle, hood
  bx('steel', -936.6, F + 0.92, RZ0 + 0.1, -935.2, F + 1.3, 161.9); // fryer
  sbx('brick', -919.3, F, RZ0, -916.7, F + 1.9, 162.9, { surface: 'brick' });
  qn(B('ember'), [-918.45, 0.85, 162.905], [-917.55, 0.85, 162.905], [-917.55, 1.25, 162.905], [-918.45, 1.25, 162.905], [0, 0, 1]);
  bx('frame', -918.6, 1.25, 162.9, -917.4, 1.33, 162.95);
  K.beam(B('steel'), [-918, 1.9, 162.1], [-918, SOF, 162.1], 0.36);
  [-938, -928, -920.4, -909.4].forEach((x, i) => { bx('frame', x - 0.57, 1.72, RZ0, x + 0.57, 2.58, RZ0 + 0.012); pnl('screens', x, RZ0 + 0.014, 0, 1, 1.07, 1.75, 2.55, UV.menu[i]); });
  for (const c of KD) {
    for (const s of [-1, 1]) bx('frame', c + s * 0.89 - 0.03, F, RZ0, c + s * 0.89 + 0.03, 2.16, RZ0 + 0.07);
    bx('frame', c - 0.92, 2.1, RZ0, c + 0.92, 2.16, RZ0 + 0.07);
    for (const s of [-1, 1]) { pnl('steel', c + s * 0.43, RZ0 + 0.012, 0, 1, 0.84, F, 2.1); pnl('dark', c + s * 0.43, RZ0 + 0.016, 0, 1, 0.26, 1.35, 1.75); bx('steel', c + s * 0.43 - 0.15, 1.0, RZ0 + 0.016, c + s * 0.43 + 0.15, 1.2, RZ0 + 0.024); }
  }

  yield;
  // ================================================================ straight front counters (grill, pizza, home style)
  for (const [x0, x1] of [GR, PZ, HM]) {
    bx('maple', x0, F + 0.1, 165.25, x1, 0.9, ZC); bx('frame', x0 + 0.03, F, 165.28, x1 - 0.03, F + 0.1, ZC - 0.04);
    bx('granite', x0 - 0.02, 0.9, 165.2, x1 + 0.02, 0.94, ZC + 0.03);
    bx('steel', x0, 0.8, ZC + 0.05, x1, 0.84, ZC + 0.33); for (let x = x0 + 0.3; x < x1; x += 1.5) bx('steel', x - 0.02, 0.5, ZC, x + 0.02, 0.8, ZC + 0.2);
    let i = (x0 * 7) | 0;
    for (let x = x0 + 0.4; x < x1 - 0.3; x += 0.6) {
      if (x0 === PZ[0]) { // pizza: round pies on steel trays
        bx('steel', x - 0.25, 0.94, 165.35, x + 0.25, 0.952, 165.85); const p = [0.82 + R() * 0.1, 0.55, 0.25];
        cylV(Bf, x, 165.6, 0.952, 0.968, 0.22, 12, [0.78, 0.5, 0.22]); discC(Bf, x, 0.97, 165.6, 0.19, false, 12, i % 2 ? [0.95, 0.8, 0.35] : p);
        if (i % 2 === 0) for (let k = 0; k < 6; k++) { const a = k * 1.05 + R(); discC(Bf, x + Math.sin(a) * 0.11, 0.972, 165.6 + Math.cos(a) * 0.11, 0.03, false, 6, [0.6, 0.12, 0.08]); }
      } else fpan(x, 165.6, 0, i);
      i++;
    }
    qn(B('glass'), [x0, 1.15, ZC + 0.02], [x1, 1.15, ZC + 0.02], [x1, 1.5, ZC - 0.3], [x0, 1.5, ZC - 0.3], [0, 0.7, 0.7]);
    hplane('glass', x0, ZC - 0.62, x1, ZC - 0.3, 1.5);
    for (let x = x0 + 0.05; x <= x1 - 0.04; x += (x1 - x0 - 0.1) / 4) K.beam(B('steel'), [x, 0.94, ZC - 0.32], [x, 1.52, ZC - 0.32], 0.025);
    if (x0 === HM[0]) hplane('ember', x0 + 0.1, 165.45, x1 - 0.1, 165.62, 1.49, true); // heat lamps under the shelf
    solid(x0 - 0.03, 165.22, x1 + 0.03, ZC + 0.33, F, F + 1.0, { surface: 'wood' });
  }

  yield;
  // ================================================================ the deli: curved counter on the drum, soup kettles, pans, glass
  for (let i = 0; i < NA; i++) {
    const t0 = AP[i], t1 = AP[i + 1], tm = (t0 + t1) / 2;
    abox('maple', RB, RF, t0, t1, F + 0.1, 0.9); abox('frame', RB + 0.03, RF - 0.04, t0, t1, F, F + 0.1);
    abox('granite', RB - 0.05, RF + 0.03, t0, t1, 0.9, 0.94); abox('steel', RF + 0.03, RF + 0.31, t0, t1, 0.8, 0.84);
    K.collide([arc(RB - 0.03, t0), arc(RF + 0.33, t0), arc(RF + 0.33, t1), arc(RB - 0.03, t1)], F, F + 1.0, { surface: 'wood' });
    if (tm > 0.03) {
      const p = arc(14.1, tm); fpan(p[0], p[1], tm, i * 3, 0.56, 0.32);
      const g0 = arc(RF + 0.02, t0), g1 = arc(RF + 0.02, t1), h0 = arc(RF - 0.3, t0), h1 = arc(RF - 0.3, t1);
      qn(B('glass'), [g0[0], 1.15, g0[1]], [g1[0], 1.15, g1[1]], [h1[0], 1.5, h1[1]], [h0[0], 1.5, h0[1]], [Math.sin(tm), 0.7, Math.cos(tm)]);
      const s0 = arc(RF - 0.62, t0), s1 = arc(RF - 0.62, t1); qn(B('glass'), [h0[0], 1.5, h0[1]], [h1[0], 1.5, h1[1]], [s1[0], 1.5, s1[1]], [s0[0], 1.5, s0[1]], [0, 1, 0]);
      const q = arc(RF - 0.32, t0); K.beam(B('steel'), [q[0], 0.94, q[1]], [q[0], 1.52, q[1]], 0.025);
    }
  }
  yield;
  for (const t of [-0.25, -0.15, -0.05]) { // soup kettles: round, lidded, a knob and a ladle
    const [x, z] = arc(14.1, t);
    cylV(B('steel'), x, z, 0.94, 1.3, 0.2, 14); coneC(B('steel'), x, z, 1.3, 0.205, 1.36, 0.06, 14); cylV(B('frame'), x, z, 1.36, 1.4, 0.025, 6);
    K.beam(B('steel'), [x + 0.12, 1.3, z], [x + 0.17, 1.58, z + 0.04], 0.018);
  }

  yield;
  // ================================================================ salad island, beverage counter, dessert case
  { const x0 = -927, x1 = -919, z0 = 170.5, z1 = 172;
    bx('maple', x0, F + 0.1, z0, x1, 0.9, z1); bx('frame', x0 + 0.04, F, z0 + 0.04, x1 - 0.04, F + 0.1, z1 - 0.04); bx('granite', x0 - 0.03, 0.9, z0 - 0.03, x1 + 0.03, 0.94, z1 + 0.03);
    let i = 2; for (const z of [170.95, 171.55]) for (let x = x0 + 0.4; x < x1 - 0.3; x += 0.6) fpan(x, z, 0, i++, 0.5, 0.3);
    for (const [za, zb] of [[z0 + 0.12, 171.25], [z1 - 0.12, 171.25]]) qn(B('glass'), [x0, 1.15, za], [x1, 1.15, za], [x1, 1.5, zb], [x0, 1.5, zb], [0, 0.7, za < zb ? -0.7 : 0.7]);
    bx('steel', x0, 1.49, 171.2, x1, 1.52, 171.3); for (const x of [x0 + 0.05, (x0 + x1) / 2, x1 - 0.05]) K.beam(B('steel'), [x, 0.94, 171.25], [x, 1.5, 171.25], 0.03);
    for (const [za, zb] of [[170.2, 170.48], [172.02, 172.3]]) bx('steel', x0, 0.8, za, x1, 0.84, zb);
    solid(x0 - 0.05, 170.2, x1 + 0.05, 172.3, F, 1.03, { surface: 'wood' });
  }
  yield;
  { // beverage counter on the west wall: maple, granite, three fountains, cup stacks, sign
    bx('maple', RX0, F, 170, -941.4, 0.9, 176); bx('granite', RX0, 0.9, 169.98, -941.38, 0.94, 176.02);
    for (const z of [171, 173, 175]) { bx('steel', RX0 + 0.05, 0.94, z - 0.4, -941.55, 1.6, z + 0.4); pnl('prints', -941.545, z, 1, 0, 0.76, 0.98, 1.58, UV.fount); bx('dark', -941.7, 0.94, z - 0.3, -941.45, 0.96, z + 0.3); }
    for (const z of [172, 174]) for (const dz of [-0.12, 0.12]) cylV(B('white'), -941.6, z + dz, 0.94, 1.22, 0.045, 8);
    pnl('prints', RX0 + 0.012, 173, 1, 0, 1.83, 2.1, 2.5, UV.bev);
    solid(RX0, 170, -941.35, 176, F, 1.6, { surface: 'metal' });
  }
  yield;
  { // dessert case on the east wall: glass to 1.6 with a shelf at 1.27, cakes, a light strip, sign
    const x0 = -905.65;
    bx('maple', x0, F, 168, RX1, 0.94, 175); bx('granite', x0 - 0.02, 0.9, 167.98, RX1, 0.94, 175.02);
    qn(B('glass'), [x0, 0.94, 168], [x0, 0.94, 175], [x0, 1.6, 175], [x0, 1.6, 168], [-1, 0, 0]);
    for (const z of [168, 175]) qn(B('glass'), [x0, 0.94, z], [RX1, 0.94, z], [RX1, 1.6, z], [x0, 1.6, z], [0, 0, z < 170 ? -1 : 1]);
    bx('steel', x0 - 0.02, 1.6, 167.98, RX1, 1.64, 175.02); hplane('glass', x0, 168, RX1, 175, 1.27); hplane('light', x0 + 0.15, 168.1, x0 + 0.5, 174.9, 1.598, true);
    for (const y of [0.94, 1.27]) for (let z = 168.5; z < 174.7; z += 0.55) {
      const col = [[0.42, 0.24, 0.14], [0.95, 0.88, 0.78], [0.85, 0.4, 0.45], [0.95, 0.75, 0.35]][(R() * 4) | 0];
      cylV(Bf, -905.2, z, y, y + 0.1 + R() * 0.04, 0.17, 12, col); if (R() < 0.5) discC(Bf, -905.2, y + 0.145, z, 0.08, false, 8, [0.8, 0.12, 0.12]);
    }
    pnl('prints', RX1 - 0.012, 171.5, -1, 0, 1.83, 2.1, 2.5, UV.sweets);
    solid(x0 - 0.05, 168, RX1, 175, F, 1.6, { surface: 'metal' });
  }

  yield;
  // ================================================================ booths along the glass, a 2-top, columns, swipe podium
  const UPH = [0x7d8a62, 0xa8482e, 0x56664a].map(lin);
  const booth = (c, col, hw = 1.05) => {
    const k = hw / 1.05;
    bx('maple', c - 0.4 * k, 0.73, 185.05, c + 0.4 * k, 0.76, 186.55); bx('frame', c - 0.05, F, 185.75, c + 0.05, 0.73, 185.85); bx('frame', c - 0.25, F, 185.7, c + 0.25, F + 0.03, 185.9);
    for (const s of [-1, 1]) {
      const a = c + s * 0.53 * k, b = c + s * 0.98 * k, lo = Math.min(a, b), hi = Math.max(a, b);
      // polish: a bevelled seat cushion; the back a bevelled cushion with a tufted seam and a rounded top roll under the maple cap
      const dk = col.map((v) => v * 0.6);
      bx('maple', lo, F, 185.0, hi, 0.4, 186.6); rbox(Bu, (lo + hi) / 2, 0.45, 185.8, hi - lo, 0.11, 1.56, 0, 0.035, col);
      const ba = c + s * 0.92 * k, bb = c + s * 1.05 * k, blo = Math.min(ba, bb), bhi = Math.max(ba, bb);
      rbox(Bu, (blo + bhi) / 2, 0.79, 185.8, bhi - blo, 0.58, 1.6, 0, 0.04, col); bx(Bu, blo - 0.003, 0.775, 185.04, bhi + 0.003, 0.79, 186.56, dk);
      K.beam(Bu, [(blo + bhi) / 2, 1.08, 185.02], [(blo + bhi) / 2, 1.08, 186.58], 0.062, col);
      bx('maple', Math.min(c + s * 0.9 * k, bb), 1.13, 184.98, Math.max(c + s * 0.9 * k, bb), 1.16, 186.62); bx('maple', blo, F, 185.0, bhi, 0.5, 186.6);
    }
    pend(c, 185.8, 2.1, CE);
    solid(c - 1.05 * k - 0.01, 184.9, c + 1.05 * k + 0.01, 186.65, F, 1.13, { surface: 'wood' });
  };
  let bi = 0;
  for (const p of PIERS) for (const d of [1.055, 3.166]) { const c = p + d; if (c > -905.9) booth(-905.706, UPH[bi++ % 2], 0.9); else booth(c, UPH[bi++ % 2]); }
  const chair = (x, z, ry, col) => {
    const P = (ox, oz) => rot(x, z, ry, ox, oz);
    let q = P(0, 0); K.box(Bu, q[0], 0.47, q[1], 0.44, 0.05, 0.42, ry, col);
    q = P(0, 0.19); K.box(Bu, q[0], 0.7, q[1], 0.42, 0.42, 0.04, ry, col);
    for (const [ox, oz] of [[-0.18, -0.17], [0.18, -0.17], [-0.18, 0.17], [0.18, 0.17]]) { q = P(ox, oz); K.box(B('frame'), q[0], (F + 0.445) / 2, q[1], 0.03, 0.445 - F, 0.03, ry); }
  };
  // polish: tables of any length (hx along x, hz along z; long ones on two pedestals); every chair pulled out and turned a
  // little, about one in four well out, from a stream of its own (rng 211) so the colours and the food stay as they were
  const RJ = rng(211);
  const table = (x, z, hx, chairs, hz = hx) => {
    bx('maple', x - hx, 0.73, z - hz, x + hx, 0.76, z + hz);
    for (const lx of hx > 1 ? [x - hx + 0.55, x + hx - 0.55] : [x]) { bx('frame', lx - 0.04, F, z - 0.04, lx + 0.04, 0.73, z + 0.04); bx('frame', lx - 0.26, F, z - 0.26, lx + 0.26, F + 0.03, z + 0.26); }
    solid(x - hx - 0.01, z - hz - 0.01, x + hx + 0.01, z + hz + 0.01, F, 0.76, { surface: 'wood' });
    for (const [ox, oz, ry] of chairs) {
      const out = RJ() < 0.25, d = out ? 0.15 + RJ() * 0.15 : RJ() * 0.06, t = ry + (RJ() - 0.5) * (out ? 0.9 : 0.34);
      chair(x + ox + Math.sin(ry) * d, z + oz + Math.cos(ry) * d, t, UPH[(R() * 3) | 0]);
    }
  };
  table(-931.2, 185.6, 0.35, [[-0.6, 0, -PI / 2], [0.6, 0, PI / 2]]);
  for (const [x, z] of COLS) { sbx('maple', x - 0.25, F, z - 0.25, x + 0.25, CE, z + 0.25, { surface: 'wood' }); bx('dark', x - 0.265, F, z - 0.265, x + 0.265, F + 0.12, z + 0.265); }
  sbx('maple', -938.4, F, 184.35, -937.9, 1.05, 184.85, { surface: 'wood' }); bx('granite', -938.43, 1.05, 184.32, -937.87, 1.08, 184.88);
  pnl('screens', -938.15, 184.862, 0, 1, 0.36, 0.8, 1.025, UV.swipe);

  yield;
  // ================================================================ dining tables
  // polish: two long tables (row 176.8 mid room, row 182.6 by the front seating) in place of five grid cells, the rest a mix
  // of 4-tops and 2-tops (about three in ten, on either axis), each nudged off the grid; the aisles the routes use stay clear
  const LONG = [[176.8, -927.45, -921.15], [182.6, -913.4, -908.3]];
  for (const [z, a, b] of LONG) {
    const hx = (b - a) / 2, x = (a + b) / 2, n = Math.floor((b - a) / 0.76), sp = (b - a) / n, C = [];
    for (let i = 0; i < n; i++) { const ox = -hx + sp * (i + 0.5); C.push([ox, -0.74, PI], [ox, 0.74, 0]); }
    table(x, z, hx, C, 0.45);
  }
  yield;
  const C4 = [[-0.74, 0, -PI / 2], [0.74, 0, PI / 2], [0, -0.74, PI], [0, 0.74, 0]];
  const C2 = [[[-0.6, 0, -PI / 2], [0.6, 0, PI / 2]], [[0, -0.6, PI], [0, 0.6, 0]]];
  for (let x = -939.6; x <= -908.99; x += 2.55) for (const z of [174.3, 176.8, 180.2, 182.6]) {
    if (z === 174.3 && Math.abs(x + 924.3) < 0.1) yield; // (half way: the tables were a 10 ms slice)
    if (Math.abs(x + 931.95) < 0.1 || (x < -931 && z > 179) || COLS.some(([cx, cz]) => Math.hypot(x - cx, z - cz) < 1.6)) continue;
    if (LONG.some(([lz, a, b]) => z === lz && x > a - 0.1 && x < b + 0.1)) continue;
    const jx = x + (RJ() - 0.5) * 0.22, jz = z + (RJ() - 0.5) * 0.2;
    if (RJ() < 0.3) table(jx, jz, 0.35, C2[RJ() < 0.5 ? 0 : 1]); else table(jx, jz, 0.45, C4);
  }

  yield;
  // ================================================================ inner screen, open doors, vestibule, art, lights, data
  const fixed = [[VX0, -941.14], [-939.14, -938.578], [-937.978, -937.17], [-935.17, -934.356], [-933.756, VX1]];
  for (const [a, b] of fixed) { qn(B('glass'), [a, 0.15, IZ], [b, 0.15, IZ], [b, VC - 0.06, IZ], [a, VC - 0.06, IZ], [0, 0, 1]); bx('frame', a, F, IZ - 0.04, b, 0.15, IZ + 0.04); bx('frame', b - 0.03, F, IZ - 0.04, b + 0.03, VC, IZ + 0.04); bx('frame', a - 0.03, F, IZ - 0.04, a + 0.03, VC, IZ + 0.04); }
  bx('frame', VX0, VC - 0.06, IZ - 0.04, VX1, VC, IZ + 0.04);
  for (const p of VP) bx('paint', p - 0.3, F, 186.85, p + 0.3, VC, 187.05);
  for (const d of ID) { bx('frame', d - 1, 2.36, IZ - 0.05, d + 1, 2.42, IZ + 0.05); qn(B('glass'), [d - 1, 2.42, IZ], [d + 1, 2.42, IZ], [d + 1, VC - 0.06, IZ], [d - 1, VC - 0.06, IZ], [0, 0, 1]); }
  yield;
  const leaf = (hx, z0, dir, h) => { // a glass door leaf swung open 90 degrees, standing along z from its hinge at (hx, z0)
    const za = Math.min(z0, z0 + dir * 0.9), zb = Math.max(z0, z0 + dir * 0.9), w = 0.025;
    bx('frame', hx - w, F, za, hx + w, h, za + 0.07); bx('frame', hx - w, F, zb - 0.07, hx + w, h, zb); bx('frame', hx - w, F, za, hx + w, F + 0.22, zb); bx('frame', hx - w, h - 0.1, za, hx + w, h, zb);
    qn(B('glass'), [hx, F + 0.22, za + 0.07], [hx, F + 0.22, zb - 0.07], [hx, h - 0.1, zb - 0.07], [hx, h - 0.1, za + 0.07], [1, 0, 0]);
    const zp = dir < 0 ? za + 0.14 : zb - 0.14; for (const s of [-1, 1]) K.beam(B('steel'), [hx + s * 0.07, 0.75, zp], [hx + s * 0.07, 1.6, zp], 0.03);
    solid(hx - 0.03, za, hx + 0.03, zb, F, h, { surface: 'metal', noNav: true });
  };
  for (const d of ID) for (const s of [-1, 1]) leaf(d + s * 0.94, IZ, -1, 2.4);
  for (const d of OD) for (const s of [-1, 1]) leaf(d + s * 0.92, OZ, -1, 2.35);
  yield;
  disc('light', -937, VC - 0.025, 189.6, 0.16, true, 12); // polish: under the vestibule ceiling, now at 3.105 (kit vest, open)
  for (const d of ID) { bx('white', d - 0.17, 2.52, IZ - 0.09, d + 0.17, 2.72, IZ - 0.05); pnl('screens', d, IZ - 0.092, 0, -1, 0.3, 2.55, 2.69, UV.exit); }
  // east wall: the two 1936 photographs (public domain) in black frames with caption plaques, the quote above
  for (const [z, w, uvs, ci] of [[178.6, 0.76, [[0, 0], [0.3633, 0], [0.3633, 1], [0, 1]], 0], [182.6, 1.41, [[0.3633, 0.0273], [1, 0.0273], [1, 0.9746], [0.3633, 0.9746]], 1]]) {
    bx('frame', RX1 - 0.035, 1.29, z - w / 2 - 0.06, RX1, 2.46, z + w / 2 + 0.06); pnl('photos', RX1 - 0.037, z, -1, 0, w, 1.35, 2.4, uvs);
    pnl('prints', RX1 - 0.012, z, -1, 0, 0.8, 1.13, 1.23, UV.cap[ci]);
  }
  pnl('prints', RX1 - 0.012, 180.6, -1, 0, 3.43, 2.55, 3.3, UV.quote);
  bx('frame', RX0, 2.32, 182.1 - 2.44, RX0 + 0.02, 2.9, 182.1 + 2.44); pnl('prints', RX0 + 0.022, 182.1, 1, 0, 4.8, 2.35, 2.875, UV.name);
  yield;
  // 8 lights (hifi/lights.js pool), fake pools on the floor
  for (const [x, z] of [[-936, 176], [-924, 175.5], [-912, 176]]) K.light(x, 2.9, z, { intensity: 18, distance: 16, color: 0xfbf6ec });
  K.light(-920, 2.9, 183.5, { intensity: 16, distance: 14, color: 0xfbf6ec });
  for (const [x, z] of [[-938, 167.5], [-928, 168.5], [-913.7, 167.5]]) K.light(x, 2.4, z, { intensity: 14, distance: 11, color: 0xffe6c8 });
  K.light(-937, 2.8, 189.6, { intensity: 10, distance: 9, color: 0xfff1dc });
  for (const [x, z, r] of [[-936, 176, 4.5], [-924, 175.5, 4.5], [-912, 176, 4.5], [-920, 183.5, 4], [-938, 166.8, 3], [-928, 167.6, 3], [-913.7, 166.8, 3], [-937, 189.6, 2.2]]) K.lightPool(x, z, r, { y: F + 0.006, intensity: 0.22 });
  K.interior({ x0: RX0, z0: RZ0, x1: RX1, z1: 187.05 }, -0.2, CE + 0.05);
  K.interior({ x0: VX0, z0: 187.05, x1: VX1, z1: 192.3 }, -0.2, VC + 0.08);
  K.navOpen.push([-938.5, 194, -938.5, 189.5, 1.6], [-935.28, 194, -935.28, 189.5, 1.6], [-940.14, 189.5, -940.14, 184, 1.6], [-936.17, 189.5, -936.17, 184, 1.6]);
}

/**
 * Shell colliders replacing earhart.js's FRONT and VEST solids (world y): the blocks either side of the room, the strip behind
 * the servery, the storefront line (glass bays block), everything above the ceiling, the lantern's foot over the room, the
 * vestibule's diagonal sides and front split at the two door pairs, the inner screen split at its doors. Floors as boxes.
 * Elevated pieces keep the far proxy closed (proxyFrom).
 */
function shell(BY) {
  const S = (poly, y0, y1, o = {}) => ({ poly, baseY: BY + y0, topY: BY + y1, surface: 'concrete', ...o });
  const R4 = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const up = { noNav: true, proxyFrom: BY }, br = { surface: 'brick' }, mt = { surface: 'metal' };
  return {
    solids: [
      S(R4(-952.5, 161, RX0, 187.1), -2, 7, br), S([[RX1, 161], [-891.1, 161], [-891.0, 187.1], [RX1, 187.1]], -2, 7, br), S(R4(RX0, 161, RX1, RZ0), -2, 7, br),
      S(R4(RX0, ZG, VX0, 187.1), -2, 7), S(R4(VX1, ZG, RX1, 187.1), -2, 7),
      S(R4(VX0, ZG, VX1, 187.1), VC, 7, up), S(R4(RX0, RZ0, RX1, ZG), CE, 7, up), S(R4(-925.3, 161, -918.9, 170.55), CE, 10.5, up),
      S(VEST, VC, 4.0, up),
      ...VP.map((p) => S(R4(p - 0.3, 187.05, p + 0.3, 187.42), -2, 6.3)),
      S([[VX0, 187.1], [-940.5, 192.3], [-940.38, 192.3], [-941.58, 187.1]], -2, VC, mt), S([[VX1, 187.1], [-932.62, 187.1], [-933.42, 192.3], [-933.3, 192.3]], -2, VC, mt),
      ...[[-940.5, -939.5], [-937.5, -936.28], [-934.28, -933.3]].map(([a, b]) => S(R4(a, 192.1, b, 192.3), -2, VC, mt)),
      ...OD.map((d) => S(R4(d - 1, 192.1, d + 1, 192.3), 2.35, VC, { ...up, surface: 'metal' })),
      ...[[VX0, -941.14], [-939.14, -937.17], [-935.17, VX1]].map(([a, b]) => S(R4(a, 186.85, b, 187.05), -2, VC, mt)),
      ...ID.map((d) => S(R4(d - 1, 186.85, d + 1, 187.05), 2.4, VC, { ...up, surface: 'metal' })),
    ],
    boxes: [
      { min: [RX0, BY - 0.3, RZ0], max: [RX1, BY + F, 187.1], surface: 'concrete' },
      { min: [VX0, BY - 0.3, 187.1], max: [VX1, BY + F, 192.3], surface: 'concrete' },
    ],
  };
}

// ---------------------------------------------------------------- module hook (earhart.js)
/**
 * The dining court: colliders (world), interiorBoxes, navOpen and light descriptors now (dry kit at the module's baseY BY;
 * light descriptors in module-local y since the loader parents them to the module group at BY), meshes and materials in
 * interior.build() (sliced, a single build per page), with the canvases and materials made ahead in interior.warm.
 */
export function earhartInterior(BY) {
  const D = createInterior({ dry: true, baseY: BY, name: 'earhart-interior' });
  runPlan(plan(D));
  const { solids, boxes, interiorBoxes, lights, navOpen } = D.finish();
  for (const l of lights) l.position.y -= BY;
  const sh = shell(BY);
  let warmM = null, building = null;
  return {
    solids: [...solids, ...sh.solids], boxes: [...boxes, ...sh.boxes], interiorBoxes, lights, navOpen,
    interior: {
      // the storefront glass is clear: the rooms show from the plaza and First Street (contents hidden past 40 m)
      anchor: [-923, 174], radius: 120, show: 40, see: 120,
      entrances: [[-937, 192.3, BY + 1.5], [-925, 187, BY + 1.5], [-912, 187, BY + 1.5]],
      // warm (hotspots.js): the canvas textures one per slice, then the materials, before the build frame
      warm: [...Object.keys(TEXF).map((k) => () => tx(k)), () => { warmM ??= materials(); }],
      // one build only (re-entry mid-build or a retry gets the same promise); the plan runs ~6 ms a frame
      build: () => (building ??= (async () => {
        const M = warmM ?? materials(), K = createInterior({ materials: M, meshOnly: true, name: 'earhart-interior' });
        warmM = null; await runPlan(plan(K), 6);
        const { tris } = K.finish();
        K.group.userData.tris = tris;
        K.group.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = false; }); // interior: no sun-shadow streaks (the shells cast none onto the rooms)
        return { group: K.group };
      })()),
    },
  };
}
