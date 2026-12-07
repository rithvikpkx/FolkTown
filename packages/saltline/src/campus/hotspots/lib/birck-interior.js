// world: Birck Nanotechnology Center entrance atrium (alt/world, round 9s). The curved two-storey glass hall behind birck.js's
//   front: light grey terrazzo, the curtain wall seen from inside (its panes face out, so the campus shows through the
//   mullion grid), the rust panel tower's back standing in the hall, a curved mezzanine at 5 m on white columns with a glass
//   rail and a light wood cap, a straight stair up at the east end, a black hex-perforated screen at the west end of the rail,
//   a white bulkhead band at 8.6-12 m carrying a colourful hexagon graphic, a skylight slot in the ceiling, a cherry panel
//   wall with light wood doors and the centre's name in the ground floor lobby, club chairs (tan, blue, sea green) with black
//   ottomans and white drum tables, and the Lego AFM model in its glass case. Entered through the two glass vestibules
//   (birck.js vest(): open outer doors, inner openings cut in the hall glass).
//   References: reference/alt/birck-interior/ (sources.txt): fl-1808423723 (skylight slot, hex screen), fl-1808424441 (2nd
//   floor lounge, rail, track lights, chairs), fl-1809271388 (cherry wall lobby, terrazzo), fl-1809271234 (Lego AFM case);
//   abeolson 2007, all rights reserved: needs-clearance. fl-52297650885 (white tile, tan armchairs, hexagon graphic wall),
//   DoD 2022, US gov public domain (confirm).
//
// Lazy (hifi/hotspots.js "Lazy interiors"): plan() runs on a dry kit at load (colliders, lights, interiorBoxes, navOpen) and on
// a meshOnly kit on first approach (runPlan slices); deterministic. World frame (origin 0, yaw 0); birck.js is lifted by the
// loader, so the kit's baseY is 0 and the colliders are relative to the module floor. Canvas textures only.
import { DoubleSide, MeshStandardMaterial } from 'three';
import { createInterior, runPlan } from './interior-kit.js';
import { canvasTex } from './g7-extras-kit.js';
import { rng } from './common.js';
import { currentTod } from '../../env/sky.js';

const S = (o) => new MeshStandardMaterial({ side: DoubleSide, ...o });
function lazyMats(defs) {
  const o = {}, c = {};
  for (const k of Object.keys(defs)) Object.defineProperty(o, k, { enumerable: true, get: () => (c[k] ??= defs[k]()) });
  return o;
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const lin = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255].map((v) => v ** 2.2);

// ---------------------------------------------------------------- frame (must match birck.js: AC, AR, ARC, C, RB, VW, VE, vest())
const AC = [-894.2, 512.3], AR = 47.4, A0 = Math.atan2(468.2 - 512.3, -911.7 + 894.2), A1 = Math.atan2(468.3 - 512.3, -876.7 + 894.2);
const ARC = Array.from({ length: 25 }, (_, i) => { const a = A0 + ((A1 - A0) * i) / 24; return [AC[0] + Math.cos(a) * AR, AC[1] + Math.sin(a) * AR]; });
const arcZ = (x) => AC[1] - Math.sqrt(AR * AR - (x - AC[0]) ** 2);
const C = [...ARC, [-877.5, 482], [-911, 482]];
const ZB = 480.9, ZW = 471.2; // back wall face; the wings start here (white side walls inside from ZW back)
const wx = (z) => -911.7 + (0.7 * (z - 468.2)) / 13.8 + 0.25, ex = (z) => -876.7 - (0.8 * (z - 468.3)) / 13.7 - 0.25;
const VW = [-905.5, -901.6], VE = [-886.6, -883.3], VZF = 463.5, VH = 3.7;
const RB = [-898.6, 463.1, -889.7, 466];
const MS = 4.6, MY = 5.0, UY = 8.6, CY = 12.0; // mezzanine soffit / floor, upper soffit, ceiling
const zf = (x) => arcZ(x) + 9.0, zu = (x) => zf(x) + 0.2; // mezzanine edge, bulkhead face
const MX = [-911.0, -907.8, -904.5, -901.5, -898.5, -895.5, -892.5, -889.5, -886.5, -883.5, -880.9, -879.1, -877.4];
const STX = -880, STW = 1.8, STZ0 = arcZ(-880) + 1.8, STZ1 = STZ0 + 25 * 0.3; // stair: 25 x 0.2 m risers, 0.3 m treads
// inner door openings in the hall glass (vestibule centre +- 0.95 m), edges snapped to an arc vertex within 0.3 m so no
// sliver panes are left (birck.js cuts the same spans)
const doorAt = (xc) => {
  let xa = xc - 0.95, xb = xc + 0.95;
  for (const [x] of ARC) { if (Math.abs(x - xa) < 0.3) xa = x; if (Math.abs(x - xb) < 0.3) xb = x; }
  return { xc, xa, xb, z: arcZ(xc) };
};
export const BIRCK_DOORS = [doorAt((VW[0] + VW[1]) / 2), doorAt((VE[0] + VE[1]) / 2)];
export const BIRCK_F = { AC, AR, ARC, arcZ, C, VW, VE, VZF, VH, ZB };

// ---------------------------------------------------------------- canvas textures (mesh pass only)
function terrazzoTex() { // 2 m of light grey terrazzo: marble chips in a pale matrix, soft clouding, a divider strip on two edges
  return canvasTex(512, 512, (g, w, h) => {
    const R = rng(201); g.fillStyle = '#d3d2cc'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 50; i++) { const x = R() * w, y = R() * h, r = 30 + R() * 90, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, R() < 0.5 ? 'rgba(255,255,252,0.18)' : 'rgba(150,148,140,0.12)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    for (let i = 0; i < 9000; i++) {
      const k = R(), s = 0.8 + R() * 2.6;
      g.fillStyle = k < 0.32 ? 'rgba(128,126,120,0.55)' : k < 0.6 ? 'rgba(250,250,246,0.75)' : k < 0.72 ? 'rgba(62,60,58,0.5)' : k < 0.84 ? 'rgba(176,156,128,0.45)' : 'rgba(205,205,200,0.6)';
      g.fillRect(R() * w, R() * h, s, s * (0.6 + R() * 0.8));
    }
    g.fillStyle = 'rgba(150,138,112,0.75)'; g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, h);
  });
}
function tileTex() { // 1.2 m of white glossy floor tile (0.6 m squares) for the mezzanine
  return canvasTex(512, 512, (g, w, h) => {
    const R = rng(203);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const v = 236 + Math.floor(R() * 10); g.fillStyle = `rgb(${v},${v},${v - 3})`; g.fillRect(i * 256, j * 256, 256, 256); }
    for (let i = 0; i < 1500; i++) { g.fillStyle = 'rgba(0,0,0,0.025)'; g.fillRect(R() * w, R() * h, 2 + R() * 6, 1 + R() * 3); }
    g.fillStyle = '#c4c3bd'; for (const p of [0, 256]) { g.fillRect(p, 0, 3, h); g.fillRect(0, p, w, 3); }
  });
}
function cherryTex() { // 4.8 m x 4.6 m of cherry veneer panels (1.2 m wide, two rows) with dark reveals (u = x / 4.8, v = y / 4.6)
  return canvasTex(1024, 1024, (g, w, h) => {
    const R = rng(205), pw = w / 4;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
      const x0 = i * pw, y0 = j * (h / 2), t = R();
      g.fillStyle = `rgb(${Math.round(128 + t * 26)},${Math.round(62 + t * 14)},${Math.round(36 + t * 8)})`; g.fillRect(x0, y0, pw, h / 2);
      for (let k = 0; k < 140; k++) { // vertical grain, gently wavy
        const x = x0 + R() * pw, a = 0.04 + R() * 0.1, dk = R() < 0.6;
        g.strokeStyle = dk ? `rgba(70,28,14,${a})` : `rgba(200,120,80,${a * 0.7})`; g.lineWidth = 0.6 + R() * 2.2; g.beginPath(); g.moveTo(x, y0);
        const ph = R() * 6, amp = 1 + R() * 4; for (let y = y0; y <= y0 + h / 2; y += 32) g.lineTo(x + Math.sin(ph + y / 90) * amp, y); g.stroke();
      }
      const gr = g.createLinearGradient(x0, 0, x0 + pw, 0); gr.addColorStop(0, 'rgba(255,220,190,0.06)'); gr.addColorStop(0.5, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(40,10,0,0.08)'); g.fillStyle = gr; g.fillRect(x0, y0, pw, h / 2);
    }
    g.fillStyle = '#2a140c'; for (let i = 0; i <= 4; i++) g.fillRect(i * pw - 3, 0, 6, h); g.fillRect(0, h / 2 - 3, w, 6); g.fillRect(0, 0, w, 3); g.fillRect(0, h - 3, w, 3);
  });
}
function rustTex() { // 3 m of weathering steel tiles (1.5 x 0.75 m) as on the tower's front (u = s / 3, v = y / 3)
  return canvasTex(512, 512, (g, w, h) => {
    const R = rng(207);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) {
      const x0 = i * 256 + (j % 2 ? 128 : 0), y0 = j * 128, t = R();
      for (const dx of [0, -512]) { g.fillStyle = `rgb(${Math.round(124 + t * 30)},${Math.round(60 + t * 16)},${Math.round(34 + t * 8)})`; g.fillRect(x0 + dx, y0, 256, 128); }
    }
    for (let i = 0; i < 220; i++) { const x = R() * w, y = R() * h, r = 6 + R() * 30, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, R() < 0.5 ? 'rgba(70,30,16,0.35)' : 'rgba(190,110,60,0.3)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    g.fillStyle = 'rgba(30,14,8,0.8)'; for (let j = 0; j < 4; j++) { g.fillRect(0, j * 128, w, 3); for (let i = 0; i < 3; i++) g.fillRect(i * 256 + (j % 2 ? 128 : 0), j * 128, 3, 128); }
  });
}
function hexTex() { // 0.5 m of black hex-perforated metal (alpha)
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#161618'; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-out';
    const r = 11, dx = r * Math.sqrt(3) + 4, dy = r * 1.5 + 3.5;
    for (let j = -1; j * dy < h + dy; j++) for (let i = -1; i * dx < w + dx; i++) {
      const cx = i * dx + (j % 2 ? dx / 2 : 0), cy = j * dy; g.beginPath();
      for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + (k * Math.PI) / 3; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
      g.closePath(); g.fill();
    }
    g.globalCompositeOperation = 'source-over';
  });
}
const AW = 2048, AH = 512;
const A = { hexg: [0, 0, 1536, 320], exit: [1536, 0, 1792, 96], sign: [0, 320, 1536, 448] };
const UV = (r) => { const u0 = r[0] / AW, u1 = r[2] / AW, v0 = 1 - r[1] / AH, v1 = 1 - r[3] / AH; return [[u0, v1], [u1, v1], [u1, v0], [u0, v0]]; };
function atlasTex() { // hexagon graphic band (ref fl-52297650885), EXIT sign, the centre's name plate (map = emissiveMap)
  return canvasTex(AW, AH, (g) => {
    const R = rng(209);
    g.fillStyle = '#f1f0eb'; g.fillRect(0, 0, 1536, 320);
    const pal = ['#5b2c83', '#00828c', '#f29a2e', '#cfb991', '#1f5fa8', '#7ab648', '#d5452f', '#2f2f33', '#9ec9e2'];
    const r = 34, dx = r * Math.sqrt(3), dy = r * 1.5;
    for (let j = 0; j * dy < 320 + r; j++) for (let i = 0; i * dx < 1536 + dx; i++) {
      const cx = i * dx + (j % 2 ? dx / 2 : 0), cy = 14 + j * dy, edge = Math.min(cx, 1536 - cx) / 420;
      if (R() > Math.min(0.85, 0.15 + edge)) continue;
      g.fillStyle = pal[Math.floor(R() * pal.length)]; g.globalAlpha = 0.55 + R() * 0.45; g.beginPath();
      for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + (k * Math.PI) / 3; g.lineTo(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3)); }
      g.closePath(); g.fill();
    }
    g.globalAlpha = 1;
    const t = (s, x, y, px, c, f = 'bold') => { g.font = `${f} ${px}px Helvetica, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(s, x, y); };
    g.fillStyle = '#e8eae6'; g.fillRect(1536, 0, 256, 96); g.fillStyle = '#c4161c'; g.fillRect(1546, 10, 236, 76); t('EXIT', 1664, 50, 58, '#ffffff');
    g.fillStyle = '#3a2418'; g.fillRect(0, 320, 1536, 128);
    t('MICHAEL AND KATHERINE', 768, 352, 30, '#d9c9a8', '600'); t('BIRCK NANOTECHNOLOGY CENTER', 768, 405, 62, '#ece2c8');
  }, { repeat: false });
}

function mats() {
  const glow = (emissive, emissiveIntensity, emissiveMap = null) => S({ color: 0x000000, emissive, emissiveIntensity, emissiveMap, roughness: 1 });
  return lazyMats({
    terrazzo: () => S({ map: terrazzoTex(), roughness: 0.22, metalness: 0.0, envMapIntensity: 0.9 }),
    tile: () => S({ map: tileTex(), roughness: 0.18, envMapIntensity: 0.9 }),
    wall: () => S({ color: 0xeeede8, roughness: 0.8, emissive: 0x2a2a28, emissiveIntensity: 1 }),
    cherry: () => S({ map: cherryTex(), roughness: 0.45, emissive: 0x1a0c06, emissiveIntensity: 1 }),
    lightwood: () => S({ color: 0xc8a273, roughness: 0.5, emissive: 0x1c140c, emissiveIntensity: 1 }),
    rust: () => S({ map: rustTex(), roughness: 0.85, emissive: 0x160904, emissiveIntensity: 1 }),
    paint: () => S({ vertexColors: true, roughness: 0.7 }),
    steel: () => S({ color: 0xbfc3c6, roughness: 0.35, metalness: 0.5 }),
    dark: () => S({ color: 0x1c1c1e, roughness: 0.6 }),
    hex: () => S({ map: hexTex(), color: 0xffffff, alphaTest: 0.5, roughness: 0.5, metalness: 0.4 }),
    atlas: () => { const t = atlasTex(); return S({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.6 }); },
    day: () => glow(0xdfe9f2, 1.3),
    light: () => glow(0xffffff, 6),
    glass: () => S({ color: 0xc4d2d8, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.1, depthWrite: false }),
  });
}
/** the skylight follows the time of day */
function todPump(M) {
  let last = '';
  return () => {
    const t = currentTod(); if (t === last) return; last = t;
    const day = t === 'night' ? 0.03 : t === 'sunset' ? 0.8 : t === 'overcast' ? 1.0 : t === 'morning' ? 1.2 : 1.4;
    M.day.emissive.set(t === 'sunset' ? 0xffc890 : t === 'night' ? 0x203048 : 0xdfe9f2); M.day.emissiveIntensity = day;
  };
}

// ---------------------------------------------------------------- the plan (dry kit at load, meshOnly kit in build)
function* plan(K, live) {
  const B = (k, c = false) => K.buf(k, c);
  const qn = (Bk, a, b, c, d, n, uvs, col) => { if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bk.q(a, b, c, d, 1, 1, uvs, col); else Bk.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]], col); };
  const W = { white: lin(0xf2f2ee), tan: lin(0xb07a4a), blue: lin(0x6f97b5), green: lin(0x7fa99a), black: lin(0x1c1c1e), grey: lin(0x9a9c9e), yellow: lin(0xf2c230), red: lin(0xc8302a), lblue: lin(0x2f6fb8), mat: lin(0x2b2b2d), mull: lin(0xe6e6e2) };
  /** vertical quad from a to b ([x, z]), y0..y1, facing n ([nx, nz]); uv = (s along * us from s0, y * vs) */
  const vq = (k, a, b, y0, y1, n, us = 1, vs = 1, s0 = 0, col) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    qn(B(k, !!col), [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], [n[0], 0, n[1]], [[s0 * us, y0 * vs], [(s0 + L) * us, y0 * vs], [(s0 + L) * us, y1 * vs], [s0 * us, y1 * vs]], col);
    return L;
  };
  /** horizontal quad over 4 points ([x, z]) at y, facing up or down; uv = world x, z * us */
  const hp = (k, pts, y, down, us = 1, col) => qn(B(k, !!col), ...pts.map(([x, z]) => [x, y, z]), [0, down ? -1 : 1, 0], pts.map(([x, z]) => [x * us, z * us]), col);
  const bx = (k, x0, y0, z0, x1, y1, z1, col) => K.box(B(k, !!col), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, 0, col);
  const imgZ = (k, c, s, x0, x1, y0, y1, uvs) => { const [l, r] = s > 0 ? [x0, x1] : [x1, x0]; qn(B(k), [l, y0, c], [r, y0, c], [r, y1, c], [l, y1, c], [0, 0, s], uvs); };
  const cr = (x0, z0, x1, z1, y0, y1, o) => K.collide([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, o);
  /** wall collider th thick on the side of segment a -> b toward point p */
  const thin = (a, b, th, p, y0, y1, o) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    let n = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L]; if ((p[0] - m[0]) * n[0] + (p[1] - m[1]) * n[1] < 0) n = [-n[0], -n[1]];
    K.collide([a, b, [b[0] + n[0] * th, b[1] + n[1] * th], [a[0] + n[0] * th, a[1] + n[1] * th]], y0, y1, o);
  };
  const out = (p) => { const d = Math.hypot(p[0] - AC[0], p[1] - AC[1]); return [(p[0] - AC[0]) / d, (p[1] - AC[1]) / d]; }; // away from AC: toward the arc glass
  const lerpP = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  const LO = { noProxy: true, surface: 'wood' };

  // ================================================================ floors: terrazzo hall, threshold strips at the inner doors
  const FY = 0.04;
  for (let i = 0; i < 24; i++) { const p = ARC[i], q = ARC[i + 1]; hp('terrazzo', [p, q, [q[0], ZB], [p[0], ZB]], FY, false, 0.5); }
  for (const d of BIRCK_DOORS) bx('paint', d.xa, FY - 0.01, d.z - 0.45, d.xb, FY + 0.008, arcZ(d.xc) + 0.6, W.mat); // walk-off mat
  K.collide(C, -0.3, FY, { noNav: true, noProxy: true });
  yield;

  // ================================================================ walls: side walls (white, from the wings' front back), back wall, rust tower
  const WL = [wx(ZW), ZW], WR = [wx(ZB), ZB], EL = [ex(ZW), ZW], ER = [ex(ZB), ZB];
  vq('wall', WL, WR, 0, CY, [1, 0]); vq('wall', EL, ER, 0, CY, [-1, 0]);
  vq('cherry', [WR[0], ZB], [ER[0], ZB], FY, MS, [0, -1], 1 / 4.8, 1 / 4.6, WR[0] + 911);
  vq('wall', [WR[0], ZB], [ER[0], ZB], MY, UY, [0, -1]);
  vq('rust', [RB[0], RB[3]], [RB[2], RB[3]], 0, CY, [0, 1], 1 / 3, 1 / 3);
  vq('rust', [RB[0], arcZ(RB[0])], [RB[0], RB[3]], 0, CY, [-1, 0], 1 / 3, 1 / 3); vq('rust', [RB[2], arcZ(RB[2])], [RB[2], RB[3]], 0, CY, [1, 0], 1 / 3, 1 / 3);
  // skirting along the cherry wall, light wood doors (ground: a double door at the centre; mezzanine: two single doors), the name plate
  bx('dark', WR[0], FY, ZB - 0.02, ER[0], 0.12, ZB);
  const door = (xc, w, h, y0, dbl) => {
    bx('lightwood', xc - w / 2 - 0.08, y0, ZB - 0.06, xc + w / 2 + 0.08, y0 + h + 0.08, ZB - 0.01);
    bx('paint', xc - w / 2, y0, ZB - 0.07, xc + w / 2, y0 + h, ZB - 0.05, lin(0xd2ad7e));
    if (dbl) bx('dark', xc - 0.01, y0, ZB - 0.08, xc + 0.01, y0 + h, ZB - 0.06);
    for (const s of dbl ? [-1, 1] : [1]) bx('steel', xc + s * (dbl ? 0.12 : w / 2 - 0.15) - 0.015, y0 + 0.9, ZB - 0.14, xc + s * (dbl ? 0.12 : w / 2 - 0.15) + 0.015, y0 + 1.6, ZB - 0.08);
  };
  door(-894.2, 1.8, 2.6, FY, true); door(-903, 1.0, 2.2, MY, false); door(-886, 1.0, 2.2, MY, false);
  imgZ('atlas', ZB - 0.04, -1, -897.2, -891.2, 3.15, 3.65, UV(A.sign));
  imgZ('atlas', ZB - 0.07, -1, -894.5, -893.9, 2.75, 2.975, UV(A.exit));
  for (const x of [-903, -886]) imgZ('atlas', ZB - 0.07, -1, x - 0.3, x + 0.3, MY + 2.38, MY + 2.605, UV(A.exit));
  for (const d of BIRCK_DOORS) { const z = d.z + 0.32; bx('dark', d.xc - 0.34, 3.06, z - 0.03, d.xc + 0.34, 3.32, z + 0.03); imgZ('atlas', z + 0.035, 1, d.xc - 0.3, d.xc + 0.3, 3.075, 3.3, UV(A.exit)); }
  yield;

  // ================================================================ mezzanine: slab strips (tile on top, white soffit below), fascia, downlights
  for (let i = 0; i + 1 < MX.length; i++) {
    const x0 = MX[i], x1 = MX[i + 1], st = x0 > -881 && x1 < -879, z0 = st ? STZ1 : zf(x0), z1 = st ? STZ1 : zf(x1);
    const pts = [[x0, z0], [x1, z1], [x1, ZB], [x0, ZB]];
    hp('tile', pts, MY, false, 1 / 1.2); hp('wall', pts, MS, true);
    vq('wall', [x0, z0], [x1, z1], MS, MY, out([(x0 + x1) / 2, (z0 + z1) / 2]));
    K.collide(pts, MS, MY, { noProxy: true });
  }
  for (let x = -909.6; x < -878; x += 2.4) for (let z = zf(x) + 1.2; z < ZB - 0.5; z += 2.0) {
    if (x > -881.5 && z < STZ1 + 0.5) continue;
    hp('light', [[x - 0.13, z - 0.13], [x + 0.13, z - 0.13], [x + 0.13, z + 0.13], [x - 0.13, z + 0.13]], MS - 0.01, true);
  }
  yield;

  // ================================================================ mezzanine edge: glass rail with a light wood cap; the hex screen at the west end
  for (let i = 0; i + 1 < MX.length; i++) {
    const x0 = MX[i], x1 = MX[i + 1]; if (x0 > -881 && x1 < -879) continue;
    const a = [x0, zf(x0) - 0.05], b = [x1, zf(x1) - 0.05];
    if (x1 <= -904.5 + 1e-6) { // perforated screen, 2.2 m tall, on a dark frame
      vq('hex', a, b, MY, MY + 2.2, out(a), 1 / 0.5, 1 / 0.5, x0);
      K.beam(B('dark'), [a[0], MY + 2.2, a[1]], [b[0], MY + 2.2, b[1]], 0.06); K.beam(B('dark'), [a[0], MY + 0.03, a[1]], [b[0], MY + 0.03, b[1]], 0.06);
      for (const p of [a, b]) K.beam(B('dark'), [p[0], MY, p[1]], [p[0], MY + 2.2, p[1]], 0.06);
      thin(a, b, 0.08, AC, MY, MY + 2.2, { noProxy: true });
      continue;
    }
    K.railing(a, b, { y0: MY, h: 1.07, glass: true, mat: 'steel', every: 1.5, noNav: true });
    K.beam(B('lightwood'), [a[0], MY + 1.1, a[1]], [b[0], MY + 1.1, b[1]], 0.09);
  }
  // the stair up at the east end (terrazzo treads, white stringers, steel rails)
  K.stairs({ x: STX, z: STZ0, dir: 0, width: STW, rise: MY - 0.0, y0: FY - 0.04, mat: 'terrazzo', riserMat: 'wall', stringerMat: 'wall', railMat: 'steel', surface: 'concrete' });
  yield;

  // ================================================================ columns, upper soffit, bulkhead with the hexagon graphic, track lights
  for (const x of [-906, -899.5, -893, -886.5]) {
    const z = zf(x) + 0.45;
    K.column(x, z, { r: 0.25, y0: FY, y1: MS, mat: 'wall', seg: 12 });
    K.column(x, z, { r: 0.25, y0: MY, y1: UY, mat: 'wall', seg: 12 });
  }
  for (let i = 0; i + 1 < MX.length; i++) {
    const x0 = MX[i], x1 = MX[i + 1], a = [x0, zu(x0)], b = [x1, zu(x1)];
    hp('wall', [a, b, [x1, ZB], [x0, ZB]], UY, true);
    vq('wall', a, b, UY, CY, out([(x0 + x1) / 2, (a[1] + b[1]) / 2]));
  }
  { // hexagon graphic along the bulkhead's middle, x -906 .. -882.5 (left of the viewer = +x)
    const g0 = -906, g1 = -882.5, r = A.hexg, gy0 = 9.0, gy1 = 11.6;
    const xs = [g0, ...MX.filter((x) => x > g0 && x < g1), g1], vb = 1 - r[3] / AH, vt = 1 - r[1] / AH, u = (x) => (r[0] + ((g1 - x) / (g1 - g0)) * (r[2] - r[0])) / AW;
    for (let i = 0; i + 1 < xs.length; i++) {
      const x0 = xs[i], x1 = xs[i + 1], n = out([(x0 + x1) / 2, zu((x0 + x1) / 2)]), z0 = zu(x0) - 0.02, z1 = zu(x1) - 0.02;
      qn(B('atlas'), [x0, gy0, z0], [x1, gy0, z1], [x1, gy1, z1], [x0, gy1, z0], [n[0], 0, n[1]], [[u(x0), vb], [u(x1), vb], [u(x1), vt], [u(x0), vt]]);
    }
  }
  { // curved track lights under the upper soffit over the mezzanine lounge (ref fl-1808424441)
    let prev = null;
    for (let x = -910.5; x <= -878; x += 1.5) {
      const p = [x, zf(x) + 2.2];
      if (prev) K.beam(B('dark'), [prev[0], UY - 0.08, prev[1]], [p[0], UY - 0.08, p[1]], 0.05);
      bx('dark', p[0] - 0.06, UY - 0.32, p[1] - 0.06, p[0] + 0.06, UY - 0.1, p[1] + 0.06);
      hp('light', [[p[0] - 0.045, p[1] - 0.045], [p[0] + 0.045, p[1] - 0.045], [p[0] + 0.045, p[1] + 0.045], [p[0] - 0.045, p[1] + 0.045]], UY - 0.325, true);
      prev = p;
    }
  }
  yield;

  // ================================================================ ceiling at 12 m with the skylight slot (arc + 3 .. arc + 7 m)
  for (let i = 0; i < 24; i++) {
    const p = ARC[i], q = ARC[i + 1], at = (pt, d) => [pt[0], pt[1] + d];
    hp('wall', [p, q, at(q, 3), at(p, 3)], CY, true);
    hp('wall', [at(p, 7), at(q, 7), [q[0], zu(q[0])], [p[0], zu(p[0])]], CY, true);
    hp('day', [at(p, 3), at(q, 3), at(q, 7), at(p, 7)], CY + 0.28, true);
    for (const d of [3, 7]) vq('wall', at(p, d), at(q, d), CY, CY + 0.28, [0, d < 5 ? 1 : -1]);
    K.beam(B('paint', true), [p[0], CY + 0.25, p[1] + 3], [p[0], CY + 0.25, p[1] + 7], 0.06, W.mull);
  }
  yield;

  // ================================================================ furniture: club chairs, ottomans, drum tables, the Lego AFM case
  /** club chair at x, z facing `yaw` ((sin, cos) direction), floor y0, colour col */
  const club = (x, z, yaw, col, y0 = FY) => {
    const P = K.buf('paint', true);
    K.box(P, x, y0 + 0.03, z, 0.7, 0.06, 0.72, yaw, W.black);
    const c = Math.cos(yaw), s = Math.sin(yaw), at = (u, v) => [x + u * c + v * s, z - u * s + v * c];
    let p = at(0, 0.02); K.box(P, p[0], y0 + 0.22, p[1], 0.78, 0.32, 0.78, yaw, col);
    p = at(0, 0.06); K.box(P, p[0], y0 + 0.42, p[1], 0.54, 0.08, 0.6, yaw, col);
    p = at(0, -0.3); K.box(P, p[0], y0 + 0.62, p[1], 0.78, 0.48, 0.2, yaw, col);
    for (const u of [-0.32, 0.32]) { p = at(u, 0.02); K.box(P, p[0], y0 + 0.5, p[1], 0.14, 0.24, 0.78, yaw, col); }
    K.collide([at(-0.4, -0.42), at(0.4, -0.42), at(0.4, 0.42), at(-0.4, 0.42)], y0, y0 + 0.85, LO);
  };
  const ottoman = (x, z, y0 = FY) => { bx('dark', x - 0.28, y0, z - 0.28, x + 0.28, y0 + 0.42, z + 0.28); cr(x - 0.28, z - 0.28, x + 0.28, z + 0.28, y0, y0 + 0.42, LO); };
  const drum = (x, z, y0 = FY, r = 0.28, h = 0.5) => {
    const P = K.buf('paint', true), n = 12;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, e0 = [x + Math.sin(a0) * r, z + Math.cos(a0) * r], e1 = [x + Math.sin(a1) * r, z + Math.cos(a1) * r];
      qn(P, [e0[0], y0, e0[1]], [e1[0], y0, e1[1]], [e1[0], y0 + h, e1[1]], [e0[0], y0 + h, e0[1]], [Math.sin((a0 + a1) / 2), 0, Math.cos((a0 + a1) / 2)], null, W.white);
      qn(P, [x, y0 + h, z], [e0[0], y0 + h, e0[1]], [e1[0], y0 + h, e1[1]], [x, y0 + h, z], [0, 1, 0], null, W.white);
    }
    cr(x - r, z - r, x + r, z + r, y0, y0 + h, LO);
  };
  /** four chairs around a drum table, facing in */
  const ring4 = (x, z, cols, rot = 0, y0 = FY) => {
    for (let k = 0; k < 4; k++) { const a = rot + (k * Math.PI) / 2; club(x + Math.sin(a) * 1.05, z + Math.cos(a) * 1.05, a + Math.PI, cols[k % cols.length], y0); }
    drum(x, z, y0);
  };
  ring4(-908.3, 470.5, [W.green, W.tan]);
  ring4(-899.5, 470.3, [W.tan]);
  ring4(-894.2, 469.6, [W.blue, W.blue, W.green, W.blue], Math.PI / 4);
  ring4(-889.4, 470.3, [W.green, W.tan]);
  ottoman(-906.6, 472.6); ottoman(-891.6, 472.4);
  // lobby under the mezzanine: chairs in pairs with their backs to the cherry wall, drum tables between
  for (const [xa, ca, cb] of [[-908.6, W.tan, W.green], [-901.8, W.green, W.tan], [-888.9, W.tan, W.tan], [-883.2, W.green, W.tan]]) {
    club(xa, ZB - 0.75, Math.PI, ca); club(xa + 1.6, ZB - 0.75, Math.PI, cb); drum(xa + 0.8, ZB - 0.7, FY, 0.24, 0.48);
  }
  yield;
  // mezzanine lounge (ref fl-1808424441): blue, sea green and tan chairs, black ottomans, white drum tables
  for (const [x, cols] of [[-907.6, [W.blue, W.green]], [-899.6, [W.tan, W.blue]], [-891.8, [W.green, W.green]], [-884.6, [W.blue, W.tan]]]) {
    club(x - 0.9, ZB - 0.8, Math.PI, cols[0], MY); club(x + 0.9, ZB - 0.8, Math.PI, cols[1], MY); drum(x, ZB - 0.75, MY);
    ottoman(x - 0.9, ZB - 2.0, MY); ottoman(x + 0.9, ZB - 2.0, MY);
  }
  club(-896.0, zf(-896) + 1.6, 0, W.blue, MY); club(-894.4, zf(-894.4) + 1.6, 0, W.green, MY); // looking out over the hall
  club(-888.0, zf(-888) + 1.6, 0, W.tan, MY);
  { // the Lego atomic force microscope in its glass case (ref fl-1809271234)
    const x = -908.3, z = 474.4, P = K.buf('paint', true);
    bx('dark', x - 0.62, FY, z - 0.47, x + 0.62, 0.92, z + 0.47);
    bx('glass', x - 0.6, 0.92, z - 0.45, x + 0.6, 1.72, z + 0.45);
    K.box(P, x, 0.95, z, 1.0, 0.05, 0.7, 0, W.grey);
    K.box(P, x - 0.3, 1.2, z, 0.12, 0.5, 0.12, 0, W.lblue); K.box(P, x + 0.3, 1.2, z, 0.12, 0.5, 0.12, 0, W.lblue);
    K.box(P, x, 1.48, z, 0.74, 0.08, 0.16, 0, W.yellow); K.box(P, x, 1.32, z, 0.1, 0.24, 0.1, 0, W.red);
    K.box(P, x, 1.02, z, 0.3, 0.1, 0.3, 0, W.black); K.box(P, x + 0.12, 1.1, z + 0.22, 0.2, 0.06, 0.1, 0, W.yellow);
    bx('dark', x - 0.63, 1.71, z - 0.48, x + 0.63, 1.75, z + 0.48);
    cr(x - 0.62, z - 0.47, x + 0.62, z + 0.47, 0, 1.75, LO);
  }
  yield;

  // ================================================================ vestibules (inside birck.js's glass boxes): ceiling light strip, mats
  for (const [x0, x1] of [VW, VE]) {
    const c = (x0 + x1) / 2, zb = arcZ(c) + 0.4;
    K.fixtureStrip([c, VZF + 0.4], [c, zb - 0.4], VH - 0.02, { w: 0.14, housingMat: 'steel' });
    hp('terrazzo', [[x0, VZF], [x1, VZF], [x1, zb], [x0, zb]], 0.02, false, 0.5); // vestibule floor (under the hall's at FY)
    bx('paint', c - 0.95, 0.03, VZF + 0.15, c + 0.95, 0.045, zb - 0.6, W.mat);
    K.lightPool(c, (VZF + zb) / 2, 1.6, { intensity: 0.22, y: 0.05 });
  }
  // pools of light from the fixtures
  for (const x of [-903, -894, -885]) K.lightPool(x, arcZ(x) + 6, 4.5, { intensity: 0.16, y: FY + 0.012 });
  for (const x of [-905, -897, -889, -882]) K.lightPool(x, zf(x) + 2.6, 2.6, { intensity: 0.2, y: FY + 0.012 });
  for (const x of [-905, -897, -889]) K.lightPool(x, zf(x) + 2.6, 2.4, { intensity: 0.18, y: MY + 0.012 });

  // ================================================================ colliders (dry pass): hall glass with the door openings, sides, back, roof, vestibules
  if (!live) {
    for (let i = 0; i < 24; i++) {
      const p = ARC[i], q = ARC[i + 1], cuts = [];
      for (const d of BIRCK_DOORS) { const ta = (d.xa - p[0]) / (q[0] - p[0]), tb = (d.xb - p[0]) / (q[0] - p[0]); if (tb > 1e-3 && ta < 1 - 1e-3) cuts.push([Math.max(0, ta), Math.min(1, tb)]); }
      let t = 0;
      for (const [ta, tb] of cuts) {
        if (ta > t + 1e-3) thin(lerpP(p, q, t), lerpP(p, q, ta), 0.25, AC, -0.3, 13);
        thin(lerpP(p, q, ta), lerpP(p, q, tb), 0.25, AC, 3.0, 13, { noNav: true });
        t = tb;
      }
      if (t < 1 - 1e-3) thin(lerpP(p, q, t), q, 0.25, AC, -0.3, 13);
    }
    thin(ARC[0], [-911, 482], 0.25, AC, -0.3, 13); thin(ARC[24], [-877.5, 482], 0.25, AC, -0.3, 13);
    cr(-911, ZB, -877.5, 482, -0.3, 13);
    K.collide(C, CY, 13, {}); // the roof (birck.js flatRoof at 12.3, parapet to 13)
    for (const [x0, x1] of [VW, VE]) { // glass vestibules: side walls, front either side of the open doors, lintel, canopy, open leaves
      const c = (x0 + x1) / 2, zb = arcZ(c) + 0.4;
      cr(x0 - 0.06, VZF, x0 + 0.06, zb, -0.3, VH); cr(x1 - 0.06, VZF, x1 + 0.06, zb, -0.3, VH);
      cr(x0, VZF - 0.06, c - 0.95, VZF + 0.06, -0.3, VH); cr(c + 0.95, VZF - 0.06, x1, VZF + 0.06, -0.3, VH);
      cr(c - 0.95, VZF - 0.06, c + 0.95, VZF + 0.06, 2.5, VH, { noNav: true });
      cr(x0 - 0.15, VZF - 1.5, x1 + 0.15, zb, VH, VH + 0.3, { noNav: true });
      cr(c - 1.0, VZF - 0.97, c - 0.92, VZF - 0.04, -0.3, 2.45, { noNav: true }); cr(c + 0.92, VZF - 0.97, c + 1.0, VZF - 0.04, -0.3, 2.45, { noNav: true });
    }
  }

  // ================================================================ lights, interior boxes, nav
  for (const x of [-903, -894, -885]) K.light(x, 10, arcZ(x) + 5, { color: 0xf4f6ff, intensity: 60, distance: 26 });
  for (const x of [-900, -888]) K.light(x, MS - 0.4, 478.5, { color: 0xfff1dc, intensity: 14, distance: 11 });
  for (const x of [-903, -888]) K.light(x, UY - 0.4, 478.5, { color: 0xfff1dc, intensity: 14, distance: 11 });
  for (let k = 0; k < 8; k++) {
    const x0 = -911.7 + (k * 35) / 8, x1 = -911.7 + ((k + 1) * 35) / 8;
    K.interior({ x0, z0: Math.max(arcZ(x0), arcZ(x1)) + 0.1, x1, z1: 481 }, -0.3, CY + 0.3, { fog: 1 });
  }
  for (const [x0, x1] of [VW, VE]) { const c = (x0 + x1) / 2; K.interior({ x0, z0: VZF, x1, z1: arcZ(c) + 0.1 }, -0.3, VH - 0.1, { fog: 1 }); }
  if (!live) for (const d of BIRCK_DOORS) K.navOpen.push([d.xc, 461, d.xc, d.z + 2.5, 1.6]);
}

// ---------------------------------------------------------------- module hook (birck.js)
/**
 * The Birck entrance atrium + its two vestibules: colliders, light descriptors, interiorBoxes and navOpen now (dry kit,
 * module frame, lifted with the module by the loader), meshes in interior.build() (meshOnly kit parented under the module).
 */
export function birckInterior() {
  const materials = mats();
  const o = { baseY: 0, origin: [0, 0], yaw: 0, materials, name: 'birck-interior' };
  const D = createInterior({ ...o, dry: true });
  runPlan(plan(D, false)); // world: unsliced (colliders now)
  const { solids, boxes, interiorBoxes, lights, navOpen } = D.finish();
  for (const s of solids) if (s.baseY > 0.3 && !s.noProxy) s.proxyFrom = 0; // door lintels, the roof: the far proxy stays a closed block
  let pump = null, building = null;
  const out = { solids, boxes, interiorBoxes, lights, navOpen, group: null, tris: 0, draws: 0 };
  out.interior = {
    // the hall glass is opaque from outside, so the atrium shows through the vestibule doors (or from inside)
    anchor: [-894, 474], radius: 140, show: 6, see: 90,
    entrances: BIRCK_DOORS.flatMap((d) => [[d.xc, VZF - 0.2, 1.5], [d.xc, d.z + 0.3, 1.5]]),
    warm: materials, // world: the lazy materials (and their canvas textures) one per slice while the camera approaches
    build: () => (building ??= (async () => {
      const K = createInterior({ ...o, meshOnly: true });
      await runPlan(plan(K, true), 6);
      const { tris } = K.finish();
      K.group.traverse((m) => {
        if (!m.isMesh) return;
        m.castShadow = false; m.receiveShadow = false; // world: no sun-shadow streaks inside
        const mm = m.material; if (mm && mm !== materials.glass && mm !== materials.light && mm !== materials.day) mm.userData.interior = true;
      });
      K.group.userData.tris = tris;
      out.group = K.group; out.tris = tris; out.draws = K.group.children.length;
      pump = todPump(materials); pump();
      return { group: K.group };
    })()),
  };
  out.update = () => { if (pump) pump(); };
  out.isShown = () => !!(out.group?.visible && out.group.parent);
  out.noGrass = [C.map((p) => p.slice()), ...[VW, VE].map(([x0, x1]) => [[x0, VZF], [x1, VZF], [x1, arcZ((x0 + x1) / 2) + 0.4], [x0, arcZ((x0 + x1) / 2) + 0.4]])];
  return out;
}
