// world: Birck Nanotechnology Center entrance atrium (alt/world, round 9s; re-laid from the building's floor plans, #36).
//   The curved two-storey glass hall behind birck.js's front and the lounge "spine" running back from it to a curved cherry
//   wall: light terrazzo, the curtain wall seen from inside (clear glass while the atrium shows, birck.js), the rust panel
//   tower standing in the hall (a solid core with doors on its sides), the wing fronts in cherry panels, a second floor at
//   5 m (front strips along the glass with a glass rail and a light wood cap, a black hex screen at the west end; the spine
//   floor round a long open slot), an elevator core (diamond) at the slot's north end, a straight stair with a mid landing in
//   the slot climbing south, white columns, a white bulkhead at 8.6-12 m with the colourful hexagon graphic, a skylight over
//   the slot, flush double doors in the spine walls, the centre's name on the back wall, club chairs (tan, blue, sea green)
//   round white drum tables and the Lego AFM model in its glass case. Entered through the two glass vestibules (birck.js
//   vest(): open outer doors, inner openings cut in the hall glass).
//   Layout: reference/hifi-v2/interiors/birck/layout-spec.md ([plan] items measured from the plans, scale from OSM).
//   References: reference/alt/birck-interior/ (sources.txt): fl-1808423723 (skylight slot, hex screen), fl-1808424441 (2nd
//   floor lounge, rail, track lights, chairs), fl-1809271388 (cherry wall lobby, terrazzo), fl-1809271234 (Lego AFM case);
//   abeolson 2007, all rights reserved: needs-clearance. fl-52297650885 (white tile, tan armchairs, hexagon graphic wall),
//   DoD 2022, US gov public domain (confirm).
//
// Lazy (hifi/hotspots.js "Lazy interiors"): plan() runs on a dry kit at load (colliders, lights, interiorBoxes, navOpen) and on
// a meshOnly kit on first approach (runPlan slices); deterministic. World frame (origin 0, yaw 0); birck.js is lifted by the
// loader, so the kit's baseY is 0 and the colliders are relative to the module floor. Canvas textures only.
import { DoubleSide, MeshStandardMaterial, ShapeUtils, Vector2 } from 'three';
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
const lerpP = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
/** point in polygon ([x, z] ring) */
const pip = (P, x, z) => {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, zi] = P[i], [xj, zj] = P[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
};
/** triangles [[a, b, c] ...] of a ring with holes */
const tri3 = (poly, holes = []) => {
  const all = [...poly, ...holes.flat()];
  return ShapeUtils.triangulateShape(poly.map(([x, z]) => new Vector2(x, z)), holes.map((h) => h.map(([x, z]) => new Vector2(x, z)))).map((t) => t.map((i) => all[i]));
};

// ---------------------------------------------------------------- frame (must match birck.js: AC, AR, ARC, C, VW, VE, vest())
const AC = [-894.2, 512.3], AR = 47.4, A0 = Math.atan2(468.2 - 512.3, -911.7 + 894.2), A1 = Math.atan2(468.3 - 512.3, -876.7 + 894.2);
const ARC = Array.from({ length: 25 }, (_, i) => { const a = A0 + ((A1 - A0) * i) / 24; return [AC[0] + Math.cos(a) * AR, AC[1] + Math.sin(a) * AR]; });
const arcZ = (x) => AC[1] - Math.sqrt(AR * AR - (x - AC[0]) ** 2);
const C = [...ARC, [-877.5, 482], [-911, 482]];
const wx = (z) => -911.7 + (0.7 * (z - 468.2)) / 13.8 + 0.25, ex = (z) => -876.7 - (0.8 * (z - 468.3)) / 13.7 - 0.25; // hall side walls (inner faces)
const VW = [-905.5, -901.6], VE = [-886.6, -883.3], VZF = 463.5, VH = 3.7;
const FY = 0.04, MS = 4.6, MY = 5.0, UY = 8.6, CY = 12.0, SK = 11.2; // floor, 2nd floor soffit / floor, upper soffit, hall ceiling, skylight
// plan-calibrated (layout-spec.md; floor 1 0.0334 m/px, floor 2 0.027 m/px, anchored on the vestibules and the hall glass)
const M1 = [wx(472.9), 472.9], L1 = [-902.4, 471.6], H1 = [-885.7, 471.7], E1 = [ex(472.7), 472.7]; // wing fronts: M1-L1 west, H1-E1 east
const spW = (z) => -902.4 + 0.105 * (z - 471.6), spE = (z) => -885.7 - 0.1145 * (z - 471.7); // spine walls (narrowing south)
const K1 = [spW(507.4), 507.4], I1 = [spE(507.4), 507.4];
const BC = [-894.2, 517.0], BR = 10.6; // the curved back wall (apex z 506.4)
const BACK = (() => {
  const a0 = Math.atan2(I1[1] - BC[1], I1[0] - BC[0]), a1 = Math.atan2(K1[1] - BC[1], K1[0] - BC[0]);
  return Array.from({ length: 7 }, (_, i) => (i === 0 ? I1 : i === 6 ? K1 : [BC[0] + Math.cos(a0 + ((a1 - a0) * i) / 6) * BR, BC[1] + Math.sin(a0 + ((a1 - a0) * i) / 6) * BR]));
})();
const SPINE = [L1, H1, ...BACK];
const F1 = [...ARC, E1, H1, ...BACK, L1, M1]; // ground floor
const TW = [[-898.7, 465.1], [-889.5, 465.1], [-890.5, 474.3], [-897.7, 474.3]]; // rust tower core
// 2nd floor: front strips (edges zfL / zfR) either side of the tower, the spine floor behind it, the slot and the elevator
const Sw = [wx(469.73), 469.73], Bt = [-898.37, 468.1], Ct = [-897.7, 474.3], Dt = [-890.5, 474.3], Et = [-889.83, 468.2], Ft = [ex(469.81), 469.81];
const F2 = [Sw, Bt, Ct, Dt, Et, Ft, E1, H1, ...BACK, L1, M1];
const EC = [-896.8, 480.7], ER = 2.33;
const DIA = [[EC[0], EC[1] - ER], [EC[0] + ER, EC[1]], [EC[0], EC[1] + ER], [EC[0] - ER, EC[1]]]; // N E S W
const sx = (z) => -899.4 + 0.12866 * (z - 478.5);
const SLOT = [[-896.67, 478.5], DIA[1], DIA[2], [sx(484.6), 484.6], [-897.2, 495.6], [-890.7, 495.6], [-889.2, 478.5]]; // edges 0, 1: elevator faces
const SC = [-894, 488];
const STX = -891.7, STW = 1.8, SA0 = 484.3, SA1 = 488.8, SB1 = 495.6, LY = 2.52; // stair: flight A, landing, flight B (climbs +z)
// inner door openings in the hall glass (vestibule centre +- 0.95 m), edges snapped to an arc vertex within 0.3 m so no
// sliver panes are left (birck.js cuts the same spans)
const doorAt = (xc) => {
  let xa = xc - 0.95, xb = xc + 0.95;
  for (const [x] of ARC) { if (Math.abs(x - xa) < 0.3) xa = x; if (Math.abs(x - xb) < 0.3) xb = x; }
  return { xc, xa, xb, z: arcZ(xc) };
};
export const BIRCK_DOORS = [doorAt((VW[0] + VW[1]) / 2), doorAt((VE[0] + VE[1]) / 2)];
/** the interior's footprint pieces (birck.js carves its massing solids round SPINE) */
export const BIRCK_F = { AC, AR, ARC, arcZ, C, VW, VE, VZF, VH, SPINE, spW, spE, BACK };

// ---------------------------------------------------------------- canvas textures (mesh pass only)
function terrazzoTex() { // 2 m of near-white polished terrazzo (2022 photos: white floor): fine pale chips, soft clouding, a divider strip
  return canvasTex(512, 512, (g, w, h) => {
    const R = rng(201); g.fillStyle = '#f3f2ee'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 24; i++) { const x = R() * w, y = R() * h, r = 30 + R() * 90, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, R() < 0.5 ? 'rgba(255,255,252,0.14)' : 'rgba(170,168,160,0.05)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    for (let i = 0; i < 7000; i++) {
      const k = R(), s = 0.6 + R() * 1.8;
      g.fillStyle = k < 0.3 ? 'rgba(190,188,182,0.3)' : k < 0.62 ? 'rgba(255,255,252,0.8)' : k < 0.65 ? 'rgba(110,108,104,0.25)' : k < 0.78 ? 'rgba(206,194,172,0.28)' : 'rgba(232,232,228,0.6)';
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
// laid out in a 1536×768 logical frame, painted at 2/3 scale into a 1024×512 canvas (V-INT-023: own textures ≤1024 px)
const AW = 1536, AH = 768, AS = 2 / 3;
const A = { hexg: [0, 0, 1536, 320], sign: [0, 320, 1536, 448], exit: [0, 448, 256, 544] };
const UV = (r) => { const u0 = r[0] / AW, u1 = r[2] / AW, v0 = 1 - r[1] / AH, v1 = 1 - r[3] / AH; return [[u0, v1], [u1, v1], [u1, v0], [u0, v0]]; };
function atlasTex() { // hexagon graphic band (ref fl-52297650885), EXIT sign, the centre's name plate (map = emissiveMap)
  return canvasTex(AW * AS, AH * AS, (g) => {
    g.scale(AS, AS);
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
    g.fillStyle = '#e8eae6'; g.fillRect(0, 448, 256, 96); g.fillStyle = '#c4161c'; g.fillRect(10, 458, 236, 76); t('EXIT', 128, 498, 58, '#ffffff');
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
  const W = { white: lin(0xf2f2ee), tan: lin(0xb07a4a), blue: lin(0x6f97b5), green: lin(0x7fa99a), black: lin(0x1c1c1e), grey: lin(0x9a9c9e), yellow: lin(0xf2c230), red: lin(0xc8302a), lblue: lin(0x2f6fb8), mat: lin(0x2b2b2d), mull: lin(0xe6e6e2), leaf: lin(0xd2ad7e) };
  /** unit normal of segment a -> b ([x, z]) on the side of point p */
  const nrm = (a, b, p) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), m = lerpP(a, b, 0.5);
    const n = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L];
    return (p[0] - m[0]) * n[0] + (p[1] - m[1]) * n[1] < 0 ? [-n[0], -n[1]] : n;
  };
  /** vertical quad from a to b ([x, z]), y0..y1, facing n ([nx, nz]); uv = (s along * us from s0, y * vs) */
  const vq = (k, a, b, y0, y1, n, us = 1, vs = 1, s0 = 0, col) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    qn(B(k, !!col), [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], [n[0], 0, n[1]], [[s0 * us, y0 * vs], [(s0 + L) * us, y0 * vs], [(s0 + L) * us, y1 * vs], [s0 * us, y1 * vs]], col);
    return L;
  };
  /** horizontal quad over 4 points ([x, z]) at y, facing up or down; uv = world x, z * us */
  const hp = (k, pts, y, down, us = 1, col) => qn(B(k, !!col), ...pts.map(([x, z]) => [x, y, z]), [0, down ? -1 : 1, 0], pts.map(([x, z]) => [x * us, z * us]), col);
  /** horizontal triangles (tri3) at y, facing up or down; uv = world x, z * us */
  const ht = (k, tris, y, down, us = 1) => {
    const Bk = B(k);
    for (const [a, b0, c0] of tris) {
      const cr2 = (b0[0] - a[0]) * (c0[1] - a[1]) - (b0[1] - a[1]) * (c0[0] - a[0]), [b, c] = (cr2 > 0) !== down ? [c0, b0] : [b0, c0];
      Bk.tri([a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], [a[0] * us, a[1] * us], [b[0] * us, b[1] * us], [c[0] * us, c[1] * us]);
    }
  };
  const sq = (k, x, z, r, y) => hp(k, [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]], y, true);
  const bx = (k, x0, y0, z0, x1, y1, z1, col) => K.box(B(k, !!col), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, 0, col);
  const imgZ = (k, c, s, x0, x1, y0, y1, uvs) => { const [l, r] = s > 0 ? [x0, x1] : [x1, x0]; qn(B(k), [l, y0, c], [r, y0, c], [r, y1, c], [l, y1, c], [0, 0, s], uvs); };
  const cr = (x0, z0, x1, z1, y0, y1, o) => K.collide([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, o);
  /** wall collider th thick on the side of segment a -> b toward point p */
  const thin = (a, b, th, p, y0, y1, o) => { const n = nrm(a, b, p); K.collide([a, b, [b[0] + n[0] * th, b[1] + n[1] * th], [a[0] + n[0] * th, a[1] + n[1] * th]], y0, y1, o); };
  /** closed flush door on the wall a -> b, s metres from a, on the side of p: frame, leaf, (split), handles */
  const door = (a, b, p, s, w, h, y0, { dbl = false, frame = 'lightwood', leaf = null } = {}) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = nrm(a, b, p), ry = Math.atan2(-t[1], t[0]);
    const at = (u, d) => [a[0] + t[0] * (s + u) + n[0] * d, a[1] + t[1] * (s + u) + n[1] * d];
    let c = at(0, 0.03); K.box(B(frame), c[0], y0 + (h + 0.08) / 2, c[1], w + 0.16, h + 0.08, 0.06, ry);
    c = at(0, 0.065); if (leaf) K.box(B(leaf), c[0], y0 + h / 2, c[1], w, h, 0.02, ry); else K.box(B('paint', true), c[0], y0 + h / 2, c[1], w, h, 0.02, ry, W.leaf);
    if (dbl) { c = at(0, 0.078); K.box(B('dark'), c[0], y0 + h / 2, c[1], 0.02, h, 0.01, ry); }
    if (!leaf) for (const u of dbl ? [-0.12, 0.12] : [w / 2 - 0.15]) { c = at(u, 0.11); K.box(B('steel'), c[0], y0 + 1.25, c[1], 0.03, 0.7, 0.06, ry); }
  };
  const LO = { noProxy: true, surface: 'wood' };
  const slotE = SLOT.map((p, i) => [p, SLOT[(i + 1) % SLOT.length]]); // 0, 1: elevator faces; 4: the south edge (stair top)

  // ================================================================ floors: terrazzo hall and spine, walk-off mats at the inner doors
  ht('terrazzo', tri3(F1), FY, false, 0.5);
  for (const d of BIRCK_DOORS) bx('paint', d.xa, FY - 0.01, d.z - 0.45, d.xb, FY + 0.008, arcZ(d.xc) + 0.6, W.mat);
  K.collide([...ARC, E1, M1], -0.3, FY, { noNav: true, noProxy: true });
  K.collide([L1, H1, I1, K1], -0.3, FY, { noNav: true, noProxy: true });
  yield;

  // ================================================================ walls: wing fronts (cherry / white), hall side walls, spine walls and doors, back wall, sign
  for (const [a, b, p] of [[M1, L1, [-906, 466]], [H1, E1, [-882, 466]]]) {
    const n = nrm(a, b, p);
    vq('cherry', a, b, FY, MS, n, 1 / 4.8, 1 / 4.6); vq('wall', a, b, MS, UY, n);
    K.beam(B('dark'), [a[0] + n[0] * 0.02, FY + 0.06, a[1] + n[1] * 0.02], [b[0] + n[0] * 0.02, FY + 0.06, b[1] + n[1] * 0.02], 0.08); // skirting
  }
  vq('wall', [wx(471.2), 471.2], M1, 0, CY, [1, 0]); vq('wall', [ex(471.2), 471.2], E1, 0, CY, [-1, 0]); // (468.2 - 471.2: the glass returns)
  const IN = [-894, 490];
  for (const [a, b] of [[L1, K1], [H1, I1]]) {
    const n = nrm(a, b, IN);
    vq('wall', a, b, FY, UY, n);
    for (const zc of [487.6, 497.8]) for (const y0 of [FY, MY]) door(a, b, IN, ((zc - a[1]) / (b[1] - a[1])) * Math.hypot(b[0] - a[0], b[1] - a[1]), 1.8, 2.4, y0, { dbl: true });
  }
  {
    const BP = [-894.2, 495];
    let s0 = 0;
    for (let i = 0; i < 6; i++) {
      const a = BACK[i], b = BACK[i + 1], n = nrm(a, b, BP);
      const L = vq('cherry', a, b, FY, MS, n, 1 / 4.8, 1 / 4.6, s0); vq('wall', a, b, MS, UY, n); s0 += L;
      if (i === 0 || i === 5) for (const y0 of [FY, MY]) door(a, b, BP, L / 2, 0.95, 2.2, y0);
    }
    bx('dark', -896.3, 3.0, 506.15, -892.1, 3.6, 506.6); // the centre's name on the back wall
    imgZ('atlas', 506.13, -1, -896.2, -892.2, 3.13, 3.46, UV(A.sign));
  }
  for (const d of BIRCK_DOORS) { const z = d.z + 0.32; bx('dark', d.xc - 0.34, 3.06, z - 0.03, d.xc + 0.34, 3.32, z + 0.03); imgZ('atlas', z + 0.035, 1, d.xc - 0.3, d.xc + 0.3, 3.075, 3.3, UV(A.exit)); }
  yield;

  // ================================================================ cores: the rust tower (doors on its sides), the elevator (steel doors)
  {
    const TC = [-894.1, 469.7];
    for (const [a, b] of [[TW[0], TW[3]], [TW[3], TW[2]], [TW[1], TW[2]]]) vq('rust', a, b, 0, CY, nrm(a, b, [a[0] + b[0] - TC[0], a[1] + b[1] - TC[1]]), 1 / 3, 1 / 3);
    for (const [a, b] of [[TW[0], TW[3]], [TW[1], TW[2]]]) {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), P = [2 * a[0] - TC[0], a[1]];
      door(a, b, P, ((470.5 - a[1]) / (b[1] - a[1])) * L, 0.95, 2.2, FY);
      door(a, b, P, ((471.0 - a[1]) / (b[1] - a[1])) * L, 0.95, 2.2, MY);
    }
    const eOut = (a, b) => [a[0] + b[0] - EC[0], a[1] + b[1] - EC[1]]; // a point outside the face a -> b
    for (let i = 0; i < 4; i++) { const a = DIA[i], b = DIA[(i + 1) % 4]; vq('wall', a, b, 0, SK, nrm(a, b, eOut(a, b))); }
    door(DIA[1], DIA[2], eOut(DIA[1], DIA[2]), Math.hypot(ER, ER) / 2, 1.1, 2.2, FY, { dbl: true, frame: 'steel', leaf: 'steel' });
    door(DIA[3], DIA[0], eOut(DIA[3], DIA[0]), Math.hypot(ER, ER) / 2, 1.1, 2.2, MY, { dbl: true, frame: 'steel', leaf: 'steel' });
  }
  yield;

  // ================================================================ 2nd floor: slab (tile on top, white soffit), fascia, downlights
  const T2 = tri3(F2, [SLOT]);
  ht('tile', T2, MY, false, 1 / 1.2); ht('wall', T2, MS, true);
  for (const t of T2) K.collide(t, MS, MY, { noNav: true, noProxy: true });
  vq('wall', Sw, Bt, MS, MY, nrm(Sw, Bt, [-905, 460])); vq('wall', Et, Ft, MS, MY, nrm(Et, Ft, [-883, 460]));
  for (let i = 2; i < 7; i++) { const [p, q] = slotE[i]; vq('wall', p, q, MS, MY, nrm(p, q, SC)); }
  const inSlab = (x, z) => [[0, 0], [0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45]].every(([dx, dz]) => pip(F2, x + dx, z + dz) && !pip(SLOT, x + dx, z + dz) && !pip(DIA, x + dx, z + dz) && !pip(TW, x + dx, z + dz));
  for (let x = -910.2; x < -877; x += 2.4) for (let z = 469.4; z < 507; z += 2.4) if (inSlab(x, z)) { sq('light', x, z, 0.13, MS - 0.01); sq('light', x, z, 0.1, UY - 0.01); }
  yield;

  // ================================================================ 2nd floor edges: glass rails with a light wood cap; the hex screen at the west end
  const rail = (a, b) => { K.railing(a, b, { y0: MY, h: 1.07, glass: true, mat: 'steel', every: 1.5, noNav: true }); K.beam(B('lightwood'), [a[0], MY + 1.1, a[1]], [b[0], MY + 1.1, b[1]], 0.09); };
  {
    const Hx = lerpP(Sw, Bt, 0.413); // perforated screen, 2.2 m tall, on a dark frame (x < -906)
    vq('hex', Sw, Hx, MY, MY + 2.2, nrm(Sw, Hx, [-905, 460]), 1 / 0.5, 1 / 0.5);
    for (const y of [MY + 0.03, MY + 2.2]) K.beam(B('dark'), [Sw[0], y, Sw[1]], [Hx[0], y, Hx[1]], 0.06);
    for (const p of [Sw, Hx]) K.beam(B('dark'), [p[0], MY, p[1]], [p[0], MY + 2.2, p[1]], 0.06);
    thin(Sw, Hx, 0.08, [-905, 475], MY, MY + 2.2, { noProxy: true });
    rail(Hx, Bt);
  }
  rail(Et, Ft);
  for (const i of [2, 3, 5, 6]) rail(...slotE[i]);
  rail([-897.2, 495.6], [-892.65, 495.6]); // the south edge, open at the stair top
  yield;

  // ================================================================ the stair in the slot: flight A, landing, flight B (terrazzo treads, white, steel rails)
  {
    const x0 = STX - STW / 2, x1 = STX + STW / 2, SB0 = SA1 + 2.3, st = { x: STX, dir: 0, width: STW, maxStep: 0.17, mat: 'terrazzo', riserMat: 'wall', stringerMat: 'wall', railMat: 'steel', surface: 'concrete' };
    K.stairs({ ...st, z: SA0, y0: 0, rise: LY });
    bx('wall', x0, 0, SA1, x1, LY - 0.002, SB0); hp('terrazzo', [[x0, SA1], [x1, SA1], [x1, SB0], [x0, SB0]], LY, false, 0.5);
    cr(x0, SA1, x1, SB0, -0.3, LY, { surface: 'concrete' });
    K.stairs({ ...st, z: SB0, y0: LY, rise: MY - LY });
    bx('wall', x0, 0, SB0, x1, LY, SB1); cr(x0, SB0, x1, SB1, -0.3, LY, { surface: 'concrete', noNav: true });
    for (const x of [x0 + 0.05, x1 - 0.05]) K.railing([x, SA1], [x, SB0], { y0: LY, h: 0.95, mat: 'steel', every: 1.2, noNav: true });
    for (const [xa, xb] of [[x0 - 0.06, x0], [x1, x1 + 0.06]]) { cr(xa, SA0, xb, SA1, -0.3, LY + 0.9, { noNav: true }); cr(xa, SB0, xb, SB1, -0.3, MY + 0.9, { noNav: true }); }
  }
  // columns: floor 1 and floor 2 round the slot and the tower
  for (const [x, z] of [[-899.9, 478.0], [-899.0, 485.0], [-898.5, 489.5], [-897.7, 496.7], [-888.5, 478.0], [-889.4, 485.0], [-889.8, 489.5], [-890.7, 496.7]]) {
    K.column(x, z, { r: 0.25, y0: FY, y1: MS, mat: 'wall', seg: 12 });
    K.column(x, z, { r: 0.25, y0: MY, y1: UY, mat: 'wall', seg: 12 });
  }
  yield;

  // ================================================================ ceilings: the hall's at 12 m over the front strips, the bulkheads with the hexagon
  // graphic, the upper soffit, the slot walls and its skylight
  const WSP = [...ARC.filter(([x]) => x < -898.75), [-898.7, arcZ(-898.7)], Bt, Sw];
  const ESP = [[-889.5, arcZ(-889.5)], ...ARC.filter(([x]) => x > -889.45), Ft, Et];
  ht('wall', tri3(WSP), CY, true); ht('wall', tri3(ESP), CY, true);
  for (const [p, q, fp] of [[Bt, Sw, [-905, 460]], [Ft, Et, [-883, 460]]]) { // east end first: the band reads left to right
    const n = nrm(p, q, fp), o = (pt) => [pt[0] + n[0] * 0.02, pt[1] + n[1] * 0.02], a = o(p), b = o(q), r = A.hexg;
    vq('wall', p, q, UY, CY, n);
    const u0 = r[0] / AW, u1 = r[2] / AW, vb = 1 - r[3] / AH, vt = 1 - r[1] / AH;
    qn(B('atlas'), [a[0], 9.0, a[1]], [b[0], 9.0, b[1]], [b[0], 11.6, b[1]], [a[0], 11.6, a[1]], [n[0], 0, n[1]], [[u0, vb], [u1, vb], [u1, vt], [u0, vt]]);
  }
  ht('wall', T2, UY, true);
  for (let i = 2; i < 7; i++) { const [p, q] = slotE[i]; vq('wall', p, q, UY, SK, nrm(p, q, SC)); }
  ht('day', tri3(SLOT), SK, true);
  for (let z = 480; z < SB1; z += 2) { // skylight mullions across the slot
    const xs = [];
    for (const [p, q] of slotE) if ((p[1] - z) * (q[1] - z) < 0) xs.push(p[0] + ((q[0] - p[0]) * (z - p[1])) / (q[1] - p[1]));
    if (xs.length > 1) K.beam(B('paint', true), [Math.min(...xs), SK - 0.04, z], [Math.max(...xs), SK - 0.04, z], 0.06, W.mull);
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
  ring4(-907.5, 470.0, [W.green, W.tan]);
  ring4(-881.6, 470.2, [W.green, W.tan]);
  ring4(-894.2, 500.2, [W.blue, W.blue, W.green, W.blue], Math.PI / 4);
  club(-899.6, 492.4, Math.PI / 2, W.tan); club(-899.6, 494.0, Math.PI / 2, W.green); drum(-899.65, 493.2, FY, 0.24, 0.48); // against the spine wall
  yield;
  // 2nd floor (ref fl-1808424441): a pair looking over the slot, a ring at the south end, chairs at the front glass
  club(-896.0, 476.4, 0, W.blue, MY); club(-894.4, 476.4, 0, W.green, MY); drum(-895.2, 476.2, MY, 0.24, 0.48);
  ring4(-894.2, 501.2, [W.tan, W.green], 0, MY);
  club(-907.2, 470.2, Math.PI, W.blue, MY); club(-905.6, 470.0, Math.PI, W.tan, MY); drum(-906.4, 470.5, MY, 0.24, 0.48);
  club(-884.6, 469.95, Math.PI, W.green, MY); club(-883.0, 470.15, Math.PI, W.blue, MY); drum(-883.8, 470.45, MY, 0.24, 0.48);
  { // the Lego atomic force microscope in its glass case (ref fl-1809271234)
    const x = -895.6, z = 490.5, P = K.buf('paint', true);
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
  // pools of light from the fixtures (none under the stair: it blew out, #38)
  for (const x of [-905, -883.5]) K.lightPool(x, 469.6, 2.6, { intensity: 0.14, y: FY + 0.012 });
  K.lightPool(-895.4, 487.5, 2.6, { intensity: 0.12, y: FY + 0.012 });
  for (const z of [476.4, 501.5]) K.lightPool(-894.2, z, 2.4, { intensity: 0.2, y: FY + 0.012 });
  for (const z of [476.4, 501.0]) K.lightPool(-894.3, z, 2.2, { intensity: 0.18, y: MY + 0.012 });

  // ================================================================ colliders (dry pass): hall glass with the door openings, wings, spine, roofs, cores, vestibules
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
    K.collide([M1, L1, [spW(481), 481], [-911, 481]], -0.3, 13); K.collide([H1, E1, [-877.5, 481], [spE(481), 481]], -0.3, 13); // the wings behind their fronts
    thin(L1, K1, 0.25, [-910, 490], -0.3, SK); thin(H1, I1, 0.25, [-878, 490], -0.3, SK);
    for (let i = 0; i < 6; i++) thin(BACK[i], BACK[i + 1], 0.25, BC, -0.3, SK);
    K.collide(C, CY, 13, {}); // the hall roof (birck.js flatRoof at 12.3, parapet to 13)
    K.collide(SPINE, SK, 16, {}); // the spine's skylight / the lab block over it
    K.collide([[-898.7, 464.5], [-889.5, 464.5], TW[2], TW[3]], -0.3, CY + 0.6); // the tower core
    K.collide(DIA, -0.3, SK); // the elevator core
    for (const [x0, x1] of [VW, VE]) { // glass vestibules: side walls, front either side of the open doors, lintel, canopy, open leaves
      const c = (x0 + x1) / 2, zb = arcZ(c) + 0.4;
      cr(x0 - 0.06, VZF, x0 + 0.06, zb, -0.3, VH); cr(x1 - 0.06, VZF, x1 + 0.06, zb, -0.3, VH);
      cr(x0, VZF - 0.06, c - 0.95, VZF + 0.06, -0.3, VH); cr(c + 0.95, VZF - 0.06, x1, VZF + 0.06, -0.3, VH);
      cr(c - 0.95, VZF - 0.06, c + 0.95, VZF + 0.06, 2.5, VH, { noNav: true });
      cr(x0 - 0.15, VZF - 1.5, x1 + 0.15, zb, VH, VH + 0.3, { noNav: true });
      cr(c - 1.0, VZF - 0.97, c - 0.92, VZF - 0.04, -0.3, 2.45, { noNav: true }); cr(c + 0.92, VZF - 0.97, c + 1.0, VZF - 0.04, -0.3, 2.45, { noNav: true });
    }
  }

  // ================================================================ lights (8), interior boxes, nav
  for (const x of [-905, -883.5]) K.light(x, 10, 467.6, { color: 0xf4f6ff, intensity: 40, distance: 20 });
  for (const z of [483.5, 491]) K.light(-894.3, 10, z, { color: 0xf4f6ff, intensity: 45, distance: 20 });
  for (const z of [476.4, 501.5]) K.light(-894.2, MS - 0.4, z, { color: 0xfff1dc, intensity: 10, distance: 11 });
  for (const [x, z] of [[-894.2, 476.4], [-894.4, 501.0]]) K.light(x, UY - 0.4, z, { color: 0xfff1dc, intensity: 10, distance: 11 });
  for (let k = 0; k < 8; k++) {
    const x0 = -911.7 + (k * 35) / 8, x1 = -911.7 + ((k + 1) * 35) / 8;
    K.interior({ x0, z0: Math.max(arcZ(x0), arcZ(x1)) + 0.1, x1, z1: 473.2 }, -0.3, CY + 0.3, { fog: 1 });
  }
  K.interior({ x0: -902.6, z0: 473.2, x1: -885.6, z1: 490 }, -0.3, SK + 0.3, { fog: 1 });
  K.interior({ x0: -901, z0: 490, x1: -887.3, z1: 507.6 }, -0.3, SK + 0.3, { fog: 1 });
  for (const [x0, x1] of [VW, VE]) { const c = (x0 + x1) / 2; K.interior({ x0, z0: VZF, x1, z1: arcZ(c) + 0.1 }, -0.3, VH - 0.1, { fog: 1 }); }
  if (!live) for (const d of BIRCK_DOORS) K.navOpen.push([d.xc, 461, d.xc, d.z + 2.5, 1.6]);
}

// ---------------------------------------------------------------- module hook (birck.js)
/**
 * The Birck entrance atrium, its spine and the two vestibules: colliders, light descriptors, interiorBoxes and navOpen now
 * (dry kit, module frame, lifted with the module by the loader), meshes in interior.build() (meshOnly kit under the module).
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
    anchor: [-894, 480], radius: 140, show: 6, see: 90,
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
  // terrain to keep out of / sink under the floors: the hall, the spine (FY 0.04) and the vestibules (0.02)
  const vest = [VW, VE].map(([x0, x1]) => [[x0, VZF], [x1, VZF], [x1, arcZ((x0 + x1) / 2) + 0.4], [x0, arcZ((x0 + x1) / 2) + 0.4]]);
  out.noGrass = [C.map((p) => p.slice()), SPINE.map((p) => p.slice()), ...vest];
  out.sink = [0.08, 0.15, 0.01, 0.01];
  // blend (m) of each sink: the spine is walled in by the building's massing, so its sink grades out over more than a
  // terrain cell (no cell straddling a spine wall pokes up through the floor); the hall and vestibules meet the lawn at 0.3
  out.sinkBlend = [0.3, 3, 0.3, 0.3];
  return out;
}
