// Knoy Hall of Technology interior (alt/academic-core, plan-based hero interior, 2026-12-07): the ground-floor entrance sequence
//   behind the east storefront (knoy.js), laid out from the official floor plans (internal reference, not committed; no room names,
//   numbers or areas here). No interior photos were found, so the finishes are inferred from the building's 1985 exterior (the same
//   dark purple-brown brick inside, dark-bronze frames) and from typical campus finishes (quarry tile, lay-in acoustic ceilings).
//   - Entry: the centre door pair of the storefront stands open into a glazed vestibule; a second door row (centre pair open, on
//     the 45 deg grid) leads into the lobby.
//   - Lobby: a hall about 4.9 m wide and 21.6 m long on the building's 45 deg grid: quarry tile, brick walls, an acoustic ceiling at
//     3.28 m, a triangular light well rising to a skylight at 12 m with glazed upper-floor openings, benches, a display case, a
//     notice board, a directory and a screen. The far end has a closed door row onto a second vestibule (seen through the glass).
//   - Off the lobby: a strip along the storefront with a glazed partition onto a lounge (seen, not entered), a short cross passage to
//     a north-south corridor (restroom doors, an elevator, a closet, fire doors), a passage with a drinking fountain back to the
//     strip, two stair vestibules and an alcove with a glazed door (closed).
// Frame: world x/z (origin [0, 0], yaw 0) and module-local y (floor 0.03; knoy.js is not terrainAware). u = (x + z)/sqrt2 (towards
//   SE), v = (x - z)/sqrt2 (towards NE) as in knoy.js. Colliders eager (dry kit + the shell below + knoyCut), meshes lazy (meshOnly
//   kit built in slices; interior.warm draws the canvases and makes the materials first). No sun shadows inside.
// References: reference/hifi-v2/interiors/knoy/layout-spec.md (element tags), poses.json.
import { CanvasTexture, ClampToEdgeWrapping, DoubleSide, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from 'three';
import { createInterior, runPlan } from './interior-kit.js';
import { currentTod } from '../../env/sky.js';

// ---------------------------------------------------------------- frame and layout
const S2 = Math.SQRT1_2, R2 = Math.SQRT2, PI = Math.PI;
const P2 = (u, v) => [(u + v) * S2, (u - v) * S2];
const UVo = (p) => [(p[0] + p[1]) * S2, (p[0] - p[1]) * S2]; // world [x, z] -> [u, v] (floor / ceiling uvs on the grid)
const Q = (u0, u1, v0, v1) => [P2(u0, v0), P2(u1, v0), P2(u1, v1), P2(u0, v1)];
const R4 = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const F = 0.03, CL = 3.28, CC = 2.8, CH = 2.9, WT = 12, HD = 2.3; // floor; lobby, corridor, far-vestibule ceilings; well top; door head
const VS = 215.19, VN = 220.08, VM = (VS + VN) / 2, VA = 300 * S2; // lobby sides and centre line; the lounge partition line
const SX = 256.95, XW = 247.95, ZV = SX - VS * R2, ZNN = SX - VN * R2; // storefront inner plane; strip west wall; vestibule corners
const U0 = 119.67, UJ = 124, UA = 125.41, UB = 129.7, UW = 134, UC = 139.4, UI = 141.28;
const UH = XW * R2 - VS; // the strip's lobby opening starts at UH
const WA = P2(UA, VS), WB = P2(UB, 219.49), WC = P2(UW, VS); // light well (a right triangle in world x/z)
const ZA = -53.4, ZB = -45.3, DZ = -49.35, DP = 1.0125, BY0 = 3.3; // storefront (knoy.js): ends, door axis, pane pitch, head
const LA = P2(127.86, VN), LC = P2(131.5, VN), LB = [LC[0], LA[1]]; // alcove
const uEnd = (v) => (SX - 0.012) / S2 - v; // u where a v-line meets the storefront's inner plane

const sarea = (r) => r.reduce((a, p, i) => { const q = r[(i + 1) % r.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
const ccw = (r) => (sarea(r) < 0 ? r.slice().reverse() : r);
const ZONE = {
  vest: [P2(UI, VS), [SX, ZV], [SX, ZNN], P2(UI, VN)],
  l1: Q(U0, UA, VS, VN),
  q1: [WA, WB, P2(UB, VN), P2(UA, VN)],
  q2: [WB, WC, P2(UW, VN), P2(UB, VN)],
  l4: Q(UW, UI, VS, VN),
  well: [WA, WB, WC],
  rec: R4(SX, ZA, 259, ZB),
  cs: [[XW, XW - VS * R2], [SX, ZV], [SX, -43.05], [XW, -52.05]],
  flc: R4(239.93, -56.57, XW, -54.13),
  nsc: R4(237.8, -64.25, 239.93, -47.5),
  jnc: [[237.8, -64.25], [239.93, -64.25], P2(UJ, VS), P2(U0, VS)],
  alc: [LA, LB, LC],
  st1: Q(137.5, UC, VN, VN + 3),
  st2: Q(121.2, 122.6, VN, VN + 1.2),
  elv: R4(239.93, -60.4, 240.85, -57.7),
};
for (const k of Object.keys(ZONE)) ZONE[k] = ccw(ZONE[k]);
// refill base (the massing stays solid above each zone's ceiling plenum) and camera-box top
const BASE = { vest: 3.4, l1: 3.4, q1: 3.4, q2: 3.4, l4: 3.4, well: WT + 0.05, rec: BY0, cs: 3.4, flc: 3.0, nsc: 3.0, jnc: 3.0, alc: 3.4, st1: 3.0, st2: 3.0, elv: 3.0 };
const CEIL = { vest: CL, l1: CL, q1: CL, q2: CL, l4: CL, well: WT, cs: CL, flc: CC, nsc: CC, jnc: CC, alc: CL, st1: CC, st2: CC, elv: CC };
const WALK = Object.keys(CEIL);

// ---------------------------------------------------------------- convex polygon tools (knoyCut)
const cr2 = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
const eq2 = (a, b) => Math.abs(a[0] - b[0]) < 1e-7 && Math.abs(a[1] - b[1]) < 1e-7;
const tidy = (P) => { // drop repeated and collinear vertices
  let R = P.filter((p, i) => !eq2(p, P[(i + 1) % P.length]));
  for (let again = true; again && R.length > 3;) {
    again = false;
    for (let i = 0; i < R.length; i++) {
      const a = R[(i + R.length - 1) % R.length], b = R[i], c = R[(i + 1) % R.length];
      if (Math.abs(cr2(a, b, c)) < 1e-9) { R = R.filter((_, j) => j !== i); again = true; break; }
    }
  }
  return R;
};
const isConvex = (P) => P.every((p, i) => cr2(p, P[(i + 1) % P.length], P[(i + 2) % P.length]) >= -1e-9);
const inTri = (p, a, b, c) => cr2(a, b, p) > 1e-9 && cr2(b, c, p) > 1e-9 && cr2(c, a, p) > 1e-9;
function earclip(P) { // CCW simple polygon -> triangles
  const V = tidy(P), T = [];
  for (let guard = 0; V.length > 3 && guard < 400; guard++) {
    let cut = false;
    for (let i = 0; i < V.length; i++) {
      const a = V[(i + V.length - 1) % V.length], b = V[i], c = V[(i + 1) % V.length];
      if (cr2(a, b, c) <= 1e-9 || V.some((p) => p !== a && p !== b && p !== c && inTri(p, a, b, c))) continue;
      T.push([a, b, c]); V.splice(i, 1); cut = true; break;
    }
    if (!cut) break;
  }
  T.push(V);
  return T;
}
function joinShared(A, B) { // two CCW polygons sharing an edge -> their union (or null)
  for (let i = 0; i < A.length; i++) {
    const a = A[i], b = A[(i + 1) % A.length];
    for (let j = 0; j < B.length; j++) {
      if (!eq2(a, B[(j + 1) % B.length]) || !eq2(b, B[j])) continue;
      const U = [];
      for (let k = 0; k < A.length; k++) U.push(A[(i + 1 + k) % A.length]);
      for (let k = 1; k < B.length - 1; k++) U.push(B[(j + 1 + k) % B.length]);
      return tidy(U);
    }
  }
  return null;
}
function convexParts(P) {
  const R = tidy(ccw(P));
  if (isConvex(R)) return [R];
  const parts = earclip(R);
  for (let merged = true; merged;) {
    merged = false;
    for (let i = 0; i < parts.length && !merged; i++) for (let j = i + 1; j < parts.length && !merged; j++) {
      const U = joinShared(parts[i], parts[j]);
      if (U && isConvex(U)) { parts[i] = U; parts.splice(j, 1); merged = true; }
    }
  }
  return parts;
}
function clipHalf(P, a, b, left = true) { // the part of convex P left (or right) of the line a -> b
  const out = [], f = (p) => (left ? 1 : -1) * cr2(a, b, p);
  for (let i = 0; i < P.length; i++) {
    const p = P[i], q = P[(i + 1) % P.length], fp = f(p), fq = f(q);
    if (fp >= 0) out.push(p);
    if ((fp > 0 && fq < 0) || (fp < 0 && fq > 0)) { const t = fp / (fp - fq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
  }
  return out;
}
const clipConvex = (P, Z) => { let R = P; for (let i = 0; i < Z.length && R.length > 2; i++) R = clipHalf(R, Z[i], Z[(i + 1) % Z.length]); return R.length > 2 ? R : []; };
function diffConvex(P, Z) { // convex P less convex Z -> convex pieces
  const out = []; let R = P;
  for (let i = 0; i < Z.length && R.length > 2; i++) {
    const a = Z[i], b = Z[(i + 1) % Z.length], o = clipHalf(R, a, b, false);
    if (o.length > 2 && Math.abs(sarea(o)) > 0.01) out.push(o);
    R = clipHalf(R, a, b, true);
  }
  return out;
}
const bb2 = (P) => { const xs = P.map((p) => p[0]), zs = P.map((p) => p[1]); return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]; };
const ZBB = Object.fromEntries(Object.entries(ZONE).map(([k, P]) => [k, bb2(P)]));

/**
 * knoy.js's massing solids with the interior hollowed out: each solid that overlaps a zone is split into convex parts, the zones are
 * subtracted, and refills over each zone (from the zone's plenum, BASE, to the solid's top; noNav, far proxy closed via proxyFrom)
 * keep the building solid above. Untouched solids keep their index; a cut solid's first piece takes its index, and its other pieces
 * and the refills go to `extra` (appended at the end of the module's solids, so collision-fixes indices of the rest stay put).
 */
export function knoyCut(solids) {
  const out = [], extra = [];
  for (const s of solids) {
    const b = s.poly && s.poly.length > 2 ? bb2(s.poly) : null;
    const near = b ? Object.keys(ZONE).filter((k) => { const z = ZBB[k]; return b[0] < z[2] && b[2] > z[0] && b[1] < z[3] && b[3] > z[1]; }) : [];
    if (!near.length) { out.push(s); continue; }
    let parts = convexParts(s.poly);
    const hit = near.filter((k) => parts.some((p) => { const c = clipConvex(p, ZONE[k]); return c.length > 2 && Math.abs(sarea(c)) > 0.01; }));
    if (!hit.length) { out.push(s); continue; }
    const fills = [];
    for (const k of hit) {
      if (!(BASE[k] < s.topY)) continue;
      for (const p of parts) { const c = clipConvex(p, ZONE[k]); if (c.length > 2 && Math.abs(sarea(c)) > 0.01) fills.push({ ...s, poly: c, baseY: Math.max(s.baseY, BASE[k]), noNav: true, proxyFrom: s.baseY }); }
    }
    for (const k of hit) parts = parts.flatMap((p) => { const c = clipConvex(p, ZONE[k]); return c.length > 2 && Math.abs(sarea(c)) > 0.01 ? diffConvex(p, ZONE[k]) : [p]; });
    const pieces = parts.filter((p) => Math.abs(sarea(p)) > 0.01).map((p) => ({ ...s, poly: p }));
    if (pieces.length) out.push(pieces[0]); else out.push({ ...s, poly: fills[0]?.poly ?? s.poly, baseY: fills[0]?.baseY ?? s.baseY, noNav: true });
    extra.push(...pieces.slice(1), ...fills);
  }
  return { solids: out, extra };
}

// ---------------------------------------------------------------- canvas textures (drawn once per page; warm draws them ahead)
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cv = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
const tex = (c, rx = 1, ry = 1) => { const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; t.colorSpace = SRGBColorSpace; return t; };
function rng(s) { return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
function quarryTex() { // 1.2 m: 6 x 6 red-brown 0.2 m quarry tiles in dark grout (inferred)
  const r = rng(17), c = cv(256, 256), g = c.getContext('2d'), s = 256 / 6;
  g.fillStyle = '#4f423b'; g.fillRect(0, 0, 256, 256);
  for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) {
    const v = 0.84 + r() * 0.22, x = i * s + 1.5, y = j * s + 1.5;
    g.fillStyle = `rgb(${(146 * v) | 0},${(76 * v) | 0},${(56 * v) | 0})`; g.fillRect(x, y, s - 3, s - 3);
    for (let k = 0; k < 40; k++) { g.fillStyle = r() < 0.5 ? 'rgba(60,28,18,.14)' : 'rgba(255,214,186,.08)'; g.fillRect(x + r() * (s - 6), y + r() * (s - 6), 1 + r() * 3, 1 + r() * 2); }
    g.fillStyle = 'rgba(255,230,210,.07)'; g.fillRect(x, y, s - 3, 2);
  }
  return tex(c, 1 / 1.2, 1 / 1.2);
}
function vctTex() { // 1.2 m: 4 x 4 vinyl composition tiles (0.3 m), warm grey with a few darker tiles, speckled
  const r = rng(43), c = cv(256, 256), g = c.getContext('2d');
  g.fillStyle = '#9d978c'; g.fillRect(0, 0, 256, 256);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    const dark = r() < 0.12, v = (dark ? 0.72 : 0.95) + r() * 0.06, x = i * 64, y = j * 64;
    g.fillStyle = `rgb(${(214 * v) | 0},${(208 * v) | 0},${(196 * v) | 0})`; g.fillRect(x + 1, y + 1, 62, 62);
    for (let k = 0; k < 160; k++) { g.fillStyle = r() < 0.55 ? 'rgba(90,84,76,.25)' : 'rgba(255,255,250,.35)'; g.fillRect(x + 1 + r() * 61, y + 1 + r() * 61, 1 + r() * 2, 1); }
  }
  return tex(c, 1 / 1.2, 1 / 1.2);
}
function acousticTex() { // 1.2 m: 2 x 2 lay-in fissured acoustic tiles (0.6 m) in a white tee grid
  const r = rng(61), c = cv(256, 256), g = c.getContext('2d'); g.fillStyle = '#efede7'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1300; i++) { g.fillStyle = r() < 0.6 ? 'rgba(120,114,104,.18)' : 'rgba(255,255,255,.35)'; g.fillRect(r() * 256, r() * 256, 1 + r() * 3, 1); }
  g.fillStyle = '#d4d1ca'; for (const k of [0, 128]) { g.fillRect(k, 0, 3, 256); g.fillRect(0, k, 256, 3); }
  return tex(c, 1 / 1.2, 1 / 1.2);
}
function brickTex() { // 0.812 x 0.8 m: 4 modular bricks x 12 courses, running bond, dark purple-brown mottled with grey joints
  const r = rng(7), c = cv(256, 256), g = c.getContext('2d'), h = 256 / 12;
  g.fillStyle = '#6f6862'; g.fillRect(0, 0, 256, 256);
  for (let j = 0; j < 12; j++) for (let i = -1; i < 5; i++) {
    const x = i * 64 + (j % 2 ? 32 : 0), y = j * h, v = 0.78 + r() * 0.34, p = r();
    g.fillStyle = `rgb(${((p < 0.3 ? 112 : 96) * v) | 0},${((p < 0.3 ? 70 : 66) * v) | 0},${((p < 0.3 ? 62 : 68) * v) | 0})`; g.fillRect(x + 1.5, y + 1.5, 61, h - 3);
    for (let k = 0; k < 18; k++) { g.fillStyle = r() < 0.5 ? 'rgba(40,24,30,.18)' : 'rgba(190,150,140,.10)'; g.fillRect(x + 2 + r() * 58, y + 2 + r() * (h - 5), 1 + r() * 4, 1 + r() * 2); }
  }
  return tex(c, 1 / 0.812, 1 / 0.8);
}
function cmuTex() { // 0.8 m: painted concrete block (0.4 x 0.2), 2 blocks x 4 courses, off-white, struck joints
  const r = rng(91), c = cv(256, 256), g = c.getContext('2d');
  g.fillStyle = '#c9c4b8'; g.fillRect(0, 0, 256, 256);
  for (let j = 0; j < 4; j++) for (let i = -1; i < 3; i++) {
    const x = i * 128 + (j % 2 ? 64 : 0), y = j * 64, v = 0.97 + r() * 0.03;
    g.fillStyle = `rgb(${(234 * v) | 0},${(230 * v) | 0},${(220 * v) | 0})`; g.fillRect(x + 2, y + 2, 124, 60);
    for (let k = 0; k < 90; k++) { g.fillStyle = r() < 0.5 ? 'rgba(150,144,132,.16)' : 'rgba(255,255,255,.3)'; g.fillRect(x + 3 + r() * 120, y + 3 + r() * 56, 1 + r() * 2, 1 + r() * 2); }
  }
  return tex(c, 1 / 0.8, 1 / 0.8);
}
// atlas 1024 x 512: EXIT, restroom pictograms, elevator call plate and indicator, extinguisher sign, directory, banner, notice
// board, lobby screen (all generic; no plan names or numbers)
const AW = 1024, AH = 512, auv = (x0, y0, x1, y1) => { const u0 = (x0 + 1) / AW, u1 = (x1 - 1) / AW, v1 = 1 - (y0 + 1) / AH, v0 = 1 - (y1 - 1) / AH; return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; };
const UV = {
  exit: auv(0, 0, 128, 48), men: auv(128, 0, 256, 128), women: auv(256, 0, 384, 128), access: auv(384, 0, 512, 128), call: auv(512, 0, 576, 128),
  ind: auv(576, 0, 704, 48), ext: auv(704, 0, 768, 128), dir: auv(0, 128, 256, 512), banner: auv(256, 128, 1024, 224), board: auv(256, 224, 640, 416),
  tv: auv(640, 224, 1024, 440),
};
function atlasTex() {
  const c = cv(AW, AH), g = c.getContext('2d'), r = rng(5), FT = 'Helvetica, Arial, sans-serif';
  g.fillStyle = '#202020'; g.fillRect(0, 0, AW, AH); g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, 128, 48); g.fillStyle = '#c8201a'; g.font = `bold 34px ${FT}`; g.fillText('EXIT', 64, 26);
  const person = (cx, top, s, skirt) => { // simple restroom figure (no Path2D: arcs and rects)
    g.beginPath(); g.arc(cx, top + 9 * s, 8 * s, 0, 2 * PI); g.fill();
    if (skirt) { g.beginPath(); g.moveTo(cx - 8 * s, top + 20 * s); g.lineTo(cx + 8 * s, top + 20 * s); g.lineTo(cx + 15 * s, top + 60 * s); g.lineTo(cx - 15 * s, top + 60 * s); g.closePath(); g.fill(); g.fillRect(cx - 8 * s, top + 60 * s, 6 * s, 28 * s); g.fillRect(cx + 2 * s, top + 60 * s, 6 * s, 28 * s); }
    else { g.fillRect(cx - 11 * s, top + 20 * s, 22 * s, 38 * s); g.fillRect(cx - 11 * s, top + 56 * s, 9 * s, 32 * s); g.fillRect(cx + 2 * s, top + 56 * s, 9 * s, 32 * s); }
    g.fillRect(cx - 18 * s, top + 21 * s, 6 * s, 30 * s); g.fillRect(cx + 12 * s, top + 21 * s, 6 * s, 30 * s);
  };
  for (const [x, skirt] of [[128, false], [256, true]]) { g.fillStyle = '#1d3f6e'; g.fillRect(x, 0, 128, 128); g.fillStyle = '#f2f2ee'; person(x + 64, 10, 1.15, skirt); }
  g.fillStyle = '#1d3f6e'; g.fillRect(384, 0, 128, 128); g.fillStyle = '#f2f2ee'; g.strokeStyle = '#f2f2ee'; // accessible symbol
  g.beginPath(); g.arc(440, 22, 9, 0, 2 * PI); g.fill(); g.lineWidth = 9; g.lineCap = 'round';
  g.beginPath(); g.moveTo(438, 38); g.lineTo(434, 76); g.lineTo(468, 76); g.lineTo(480, 104); g.stroke();
  g.beginPath(); g.moveTo(436, 54); g.lineTo(462, 54); g.stroke(); g.lineWidth = 7; g.beginPath(); g.arc(436, 88, 24, -0.6, PI * 1.25); g.stroke();
  g.fillStyle = '#9ea2a6'; g.fillRect(512, 0, 64, 128); g.fillStyle = '#5b5f63'; g.fillRect(516, 4, 56, 120); // elevator call plate
  for (const [y, up] of [[44, true], [84, false]]) { g.fillStyle = '#c9ccd0'; g.beginPath(); g.arc(544, y, 14, 0, 2 * PI); g.fill(); g.fillStyle = '#222'; g.beginPath(); g.moveTo(536, y + (up ? 5 : -5)); g.lineTo(552, y + (up ? 5 : -5)); g.lineTo(544, y + (up ? -6 : 6)); g.closePath(); g.fill(); }
  g.fillStyle = '#0c0c0c'; g.fillRect(576, 0, 128, 48); g.fillStyle = '#ff6a2a'; g.font = `bold 30px ${FT}`; g.fillText('1', 640, 25); // indicator
  g.beginPath(); g.moveTo(600, 32); g.lineTo(616, 32); g.lineTo(608, 16); g.closePath(); g.fill(); g.beginPath(); g.moveTo(664, 16); g.lineTo(680, 16); g.lineTo(672, 32); g.closePath(); g.fill();
  g.fillStyle = '#c62828'; g.fillRect(704, 0, 64, 128); g.fillStyle = '#fff'; g.font = `bold 11px ${FT}`; g.fillText('FIRE', 736, 16); g.fillText('EXTINGUISHER', 736, 112); // extinguisher sign
  g.fillRect(726, 38, 20, 56); g.fillRect(730, 28, 12, 12); g.fillStyle = '#c62828'; g.fillRect(729, 50, 14, 20);
  // directory (generic categories)
  g.fillStyle = '#1a1c1f'; g.fillRect(0, 128, 256, 384); g.fillStyle = '#c9a43a'; g.fillRect(12, 140, 232, 4); g.fillRect(12, 192, 232, 2);
  g.fillStyle = '#f4f2ea'; g.font = `bold 22px ${FT}`; g.fillText('KNOY HALL', 128, 158); g.font = `14px ${FT}`; g.fillText('OF TECHNOLOGY', 128, 180);
  g.textAlign = 'left';
  [['FIRST FLOOR', true], ['Classrooms', false], ['Laboratories', false], ['Student Lounge', false], ['Restrooms', false], ['Elevator', false], ['', false], ['UPPER FLOORS', true], ['Faculty Offices', false], ['Department Offices', false], ['Computer Labs', false], ['Conference Rooms', false]]
    .forEach(([t, head], k) => { const y = 216 + k * 22; g.fillStyle = head ? '#c9a43a' : '#e6e3da'; g.font = `${head ? 'bold ' : ''}14px ${FT}`; g.fillText(t, 22, y); if (!head && t) { g.fillStyle = '#7d7a72'; g.fillRect(170, y - 1, 60, 2); } });
  g.textAlign = 'center'; g.fillStyle = '#e6e3da'; g.font = `11px ${FT}`; g.fillText('PURDUE UNIVERSITY', 128, 494);
  // banner
  g.fillStyle = '#111111'; g.fillRect(256, 128, 768, 96); g.fillStyle = '#cfb991'; g.fillRect(256, 128, 768, 8); g.fillRect(256, 216, 768, 8);
  g.fillStyle = '#cfb991'; g.font = `bold 44px ${FT}`; g.fillText('PURDUE POLYTECHNIC INSTITUTE', 640, 178);
  // notice board: cork, pinned sheets
  g.fillStyle = '#a7835a'; g.fillRect(256, 224, 384, 192); g.fillStyle = '#6d5a44'; g.fillRect(256, 224, 384, 6); g.fillRect(256, 410, 384, 6); g.fillRect(256, 224, 6, 192); g.fillRect(634, 224, 6, 192);
  for (let i = 0; i < 26; i++) { g.fillStyle = 'rgba(80,58,36,.25)'; g.fillRect(262 + r() * 370, 230 + r() * 180, 2, 2); }
  const PAPER = ['#f6f4ee', '#fdf2a6', '#bfe0f5', '#f7c6c0', '#c8eac0', '#f6f4ee', '#ffffff'];
  for (let i = 0; i < 14; i++) {
    const w = 30 + r() * 26, h = 40 + r() * 34, x = 268 + ((i % 7) * 52) + r() * 8, y = 234 + (i < 7 ? 0 : 88) + r() * 10;
    g.fillStyle = PAPER[i % PAPER.length]; g.fillRect(x, y, w, h); g.fillStyle = ['#b5452c', '#3a5f8a', '#222', '#5d7f52'][i % 4]; g.fillRect(x + 3, y + 4, w - 6, 5);
    g.fillStyle = 'rgba(40,40,40,.55)'; for (let k = 0; k < 5; k++) g.fillRect(x + 3, y + 14 + k * 5, (w - 6) * (0.5 + r() * 0.5), 1.5);
    g.fillStyle = '#c62828'; g.beginPath(); g.arc(x + w / 2, y + 2, 2, 0, 2 * PI); g.fill();
  }
  // lobby screen (generic slide)
  g.fillStyle = '#101a2a'; g.fillRect(640, 224, 384, 216); g.fillStyle = '#cfb991'; g.fillRect(640, 224, 384, 34);
  g.fillStyle = '#111'; g.font = `bold 20px ${FT}`; g.fillText('PURDUE POLYTECHNIC', 832, 242);
  g.fillStyle = '#f2f2ee'; g.font = `bold 26px ${FT}`; g.fillText('Welcome to Knoy Hall', 832, 300);
  g.font = `16px ${FT}`; g.fillStyle = '#c9d2de'; g.fillText('Seminars  ·  Career fair  ·  Lab hours', 832, 340);
  g.fillStyle = '#2f6db5'; g.fillRect(680, 372, 304, 40); g.fillStyle = '#fff'; g.font = `bold 15px ${FT}`; g.fillText('Visit the student lounge', 832, 392);
  const t = tex(c); t.wrapS = t.wrapT = ClampToEdgeWrapping; t.anisotropy = 4; return t;
}
const TEXF = { quarry: quarryTex, vct: vctTex, acoustic: acousticTex, brick: brickTex, cmu: cmuTex, at: atlasTex };
const TEXC = {}, tx = (k) => (TEXC[k] ??= TEXF[k]());
/** materials, keyed for the kit (only called in build() or its warm-up) */
function materials() {
  const std = (o) => new MeshStandardMaterial({ side: DoubleSide, ...o });
  const glow = (color, map, k = 1) => std({ color: 0x000000, emissive: color, emissiveIntensity: k, emissiveMap: map || null, roughness: 0.9 });
  const glass = std({ color: 0xd6e4ea, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.16, depthWrite: false }); glass.userData.clearGlass = true;
  const at = tx('at');
  const M = {
    quarry: std({ map: tx('quarry'), roughness: 0.5 }), vct: std({ map: tx('vct'), roughness: 0.32 }), acoustic: std({ map: tx('acoustic'), roughness: 0.95 }),
    brick: std({ map: tx('brick'), roughness: 0.9 }), cmu: std({ map: tx('cmu'), roughness: 0.85 }),
    paint: std({ color: 0xe8e4da, roughness: 0.9 }), white: std({ color: 0xf5f4ef, roughness: 0.6 }), bronze: std({ color: 0x3b3026, roughness: 0.45, metalness: 0.4 }),
    black: std({ color: 0x1b1b1c, roughness: 0.6 }), steel: std({ color: 0xb4b8bc, roughness: 0.3, metalness: 0.75 }), wood: std({ color: 0x8a6442, roughness: 0.55 }),
    carpet: std({ color: 0x4b5160, roughness: 1 }), uph: std({ vertexColors: true, roughness: 0.75 }),
    glass, light: glow(0xfff4e0, null, 1.7), day: std({ color: 0xc8d4dc, emissive: 0xdfe9f2, emissiveIntensity: 0.75, roughness: 0.3 }),
    glow: glow(0xfff0d8, null, 0.5), prints: std({ map: at, roughness: 0.55 }), screens: glow(0xffffff, at, 1.0),
  };
  M.screens.color.set(0x111111); M.screens.map = at;
  for (const [k, m] of Object.entries(M)) { m.name = `knoy_${k}`; if (k !== 'glass' && k !== 'light' && k !== 'day') m.userData.interior = true; }
  return M;
}
/** the skylight and the far vestibule's exterior doors follow the time of day */
function todPump(M) {
  let last = '';
  return () => {
    const t = currentTod(); if (t === last) return; last = t;
    M.day.emissive.set(t === 'sunset' ? 0xffc890 : t === 'night' ? 0x203048 : 0xdfe9f2);
    M.day.emissiveIntensity = t === 'night' ? 0.03 : t === 'sunset' ? 0.6 : t === 'overcast' ? 0.65 : 0.75;
  };
}
/**
 * The storefront glass (knoy.js mats().cglass): tinted and near-opaque while the interior is not built or hidden (so the empty
 * massing never shows), clear once the lobby is drawn (knoyInterior's update switches it).
 */
export function knoyStorefrontGlass() {
  const m = new MeshStandardMaterial({ color: 0x29323b, roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.94, depthWrite: false, side: DoubleSide });
  m.name = 'kn_cglass';
  return m;
}

// ---------------------------------------------------------------- the plan (runs twice: dry kit now, meshOnly kit in build)
const NU3 = [S2, 0, S2], NV3 = [S2, 0, -S2], NNU = [-S2, 0, -S2], NNV = [-S2, 0, S2];
function* plan(K) {
  const B = (k) => K.buf(k), Bu = K.buf('uph', true), R = rng(311);
  const p3 = (p, y) => [p[0], y, p[1]];
  const qn = (Bk, a, b, c, d, n, uvs, col) => { if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bk.q(a, b, c, d, 1, 1, uvs, col); else Bk.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]], col); };
  const tn = (Bk, a, b, c, n, ua, ub, uc) => { if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) Bk.tri(a, b, c, ua, ub, uc); else Bk.tri(a, c, b, ua, uc, ub); };
  const bx = (k, x0, y0, z0, x1, y1, z1, col) => K.box(typeof k === 'string' ? B(k) : k, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, 0, col);
  const solid = (x0, z0, x1, z1, y0, y1, op = {}) => K.collide(R4(x0, z0, x1, z1), y0, y1, op);
  const sbx = (k, x0, y0, z0, x1, y1, z1, op) => { bx(k, x0, y0, z0, x1, y1, z1); solid(x0, z0, x1, z1, y0, y1, op); };
  // a box on the 45 deg grid (u0..u1, v0..v1) and its collider
  const ubx = (k, u0, u1, v0, v1, y0, y1, col) => { const c = P2((u0 + u1) / 2, (v0 + v1) / 2); K.box(typeof k === 'string' ? B(k) : k, c[0], (y0 + y1) / 2, c[1], u1 - u0, y1 - y0, v1 - v0, -PI / 4, col); };
  const usbx = (k, u0, u1, v0, v1, y0, y1, op) => { ubx(k, u0, u1, v0, v1, y0, y1); K.collide(Q(u0, u1, v0, v1), y0, y1, op); };
  const hplane = (k, x0, z0, x1, z1, y, down) => qn(B(k), [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, down ? -1 : 1, 0], [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
  const hpoly = (k, P, y, down, f = (p) => p) => { for (let i = 1; i + 1 < P.length; i++) { const a = P[0], b = P[i], c = P[i + 1]; tn(B(k), p3(a, y), p3(b, y), p3(c, y), [0, down ? -1 : 1, 0], f(a), f(b), f(c)); } };
  // vertical quad a -> b ([x, z]) from y0 to y1 facing n; uv metres along the wall
  const vq = (k, a, b, y0, y1, n, ua = 0) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); qn(B(k), p3(a, y0), p3(b, y0), p3(b, y1), p3(a, y1), n, [[ua, y0], [ua + L, y0], [ua + L, y1], [ua, y1]]); };
  // wall a -> b, y0..y1, facing n, with holes [u0, u1, h0, h1] (u in metres from a)
  const wallH = (k, a, b, y0, y1, n, holes = []) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, P = (u) => [a[0] + ux * u, a[1] + uz * u];
    const hs = holes.filter((h) => h[1] > 0 && h[0] < L && h[3] > y0 && h[2] < y1);
    const U = [...new Set([0, L, ...hs.flatMap((h) => [Math.max(0, h[0]), Math.min(L, h[1])])])].sort((p, q) => p - q);
    const Y = [...new Set([y0, y1, ...hs.flatMap((h) => [Math.max(y0, h[2]), Math.min(y1, h[3])])])].sort((p, q) => p - q);
    for (let j = 0; j + 1 < Y.length; j++) for (let i = 0; i + 1 < U.length; i++) {
      if (U[i + 1] - U[i] < 1e-4 || Y[j + 1] - Y[j] < 1e-4) continue;
      const cu = (U[i] + U[i + 1]) / 2, cy = (Y[j] + Y[j + 1]) / 2;
      if (hs.some((h) => cu > h[0] && cu < h[1] && cy > h[2] && cy < h[3])) continue;
      vq(k, P(U[i]), P(U[i + 1]), Y[j], Y[j + 1], n, U[i]);
    }
  };
  // normal of a -> b pointing towards t; a wall facing t; a black kick base
  const nrm = (a, b, t) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); let nx = -dz / L, nz = dx / L; if ((t[0] - a[0]) * nx + (t[1] - a[1]) * nz < 0) { nx = -nx; nz = -nz; } return [nx, 0, nz]; };
  const wt = (k, a, b, y0, y1, t, holes) => wallH(k, a, b, y0, y1, nrm(a, b, t), holes);
  const kick = (a, b, n) => vq('black', [a[0] + n[0] * 0.006, a[1] + n[2] * 0.006], [b[0] + n[0] * 0.006, b[1] + n[2] * 0.006], F, F + 0.1, n);
  const kt = (a, b, t) => kick(a, b, nrm(a, b, t));
  // upright panel centred at x, z facing (nx, nz), width w, y0..y1, atlas uvs BL BR TR TL as seen from the front
  const pnl = (k, x, z, nx, nz, w, y0, y1, uvs, back = false) => {
    const rx = (nz * w) / 2, rz = (-nx * w) / 2;
    qn(B(k), [x - rx, y0, z - rz], [x + rx, y0, z + rz], [x + rx, y1, z + rz], [x - rx, y1, z - rz], [nx, 0, nz], uvs);
    // exit signs are double-faced: the back face reads the right way round through the glass (not mirrored)
    if (!back && uvs === UV.exit) pnl(k, x - nx * 0.012, z - nz * 0.012, -nx, -nz, w, y0, y1, uvs, true);
  };
  const pnlU = (k, u, v, n, w, y0, y1, uvs) => { const c = P2(u, v); pnl(k, c[0], c[1], n[0], n[2], w, y0, y1, uvs); };
  const glassV = (a, b, y0, y1, n) => qn(B('glass'), p3(a, y0), p3(b, y0), p3(b, y1), p3(a, y1), n);
  // lay-in troffer: on the grid (u, v) or world-aligned (x, z); white frame and a lit lens
  const trofU = (u, v, y) => { ubx('white', u - 0.63, u + 0.63, v - 0.33, v + 0.33, y - 0.03, y); const P = Q(u - 0.59, u + 0.59, v - 0.29, v + 0.29); qn(B('light'), p3(P[0], y - 0.032), p3(P[1], y - 0.032), p3(P[2], y - 0.032), p3(P[3], y - 0.032), [0, -1, 0]); };
  const trof = (x, z, y, alongX = false) => { const hx = alongX ? 0.63 : 0.33, hz = alongX ? 0.33 : 0.63; bx('white', x - hx, y - 0.03, z - hz, x + hx, y, z + hz); hplane('light', x - hx + 0.04, z - hz + 0.04, x + hx - 0.04, z + hz - 0.04, y - 0.032, true); };
  // a closed door leaf in a wall plane (a -> b along the wall, centre at c metres), facing n, with a frame and a lever
  const doorAt = (a, b, c, w, h, n, mat = 'wood', frame = 'bronze') => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, o = 0.012;
    const P = (u, d = o) => [a[0] + ux * u + n[0] * d, a[1] + uz * u + n[2] * d];
    vq(mat, P(c - w / 2), P(c + w / 2), F, F + h, n);
    for (const s of [-1, 1]) { const e = P(c + (s * (w / 2 + 0.03)), 0.02); K.box(B(frame), e[0], F + h / 2, e[1], 0.06, h + 0.06, 0.06, Math.atan2(-uz, ux)); }
    const t = P(c, 0.02); K.box(B(frame), t[0], F + h + 0.03, t[1], w + 0.12, 0.06, 0.06, Math.atan2(-uz, ux));
    const hd = P(c + w / 2 - 0.1, 0.05); K.box(B('steel'), hd[0], 1.0, hd[1], 0.14, 0.025, 0.025, Math.atan2(-uz, ux));
  };

  yield; // the build's synchronous part stays empty
  // ================================================================ floors, ceilings, floor colliders
  const LOB = [ZONE.l1, ZONE.q1, ZONE.q2, ZONE.l4];
  for (const P of [...LOB, ZONE.well, ZONE.vest, ZONE.cs, ZONE.alc]) hpoly('quarry', P, F, false, UVo);
  for (const P of [...LOB, ZONE.vest, ZONE.cs, ZONE.alc]) hpoly('acoustic', P, CL, true, UVo);
  for (const P of [ZONE.flc, ZONE.nsc, ZONE.jnc, ZONE.elv]) { hpoly('vct', P, F); hpoly('acoustic', P, CC, true); }
  for (const P of [ZONE.st1, ZONE.st2]) { hpoly('vct', P, F, false, UVo); hpoly('acoustic', P, CC, true, UVo); }
  for (const k of WALK) K.collide(ZONE[k], -0.3, F, { noNav: true });
  hpoly('black', [P2(141.6, 215.5), P2(147.5, 215.5), P2(143.4, 219.7), P2(141.6, 219.7)].map((p) => p), F + 0.006); // walk-off mat
  // the far vestibule behind the closed doors (seen through them only)
  { const u0 = 116.4, u1 = U0 - 0.15;
    hpoly('quarry', Q(u0, u1, VS, VN), F, false, UVo); hpoly('acoustic', Q(u0, u1, VS, VN), CH, true, UVo);
    vq('brick', P2(u0, VS), P2(u1, VS), F, CH, NV3); vq('brick', P2(u0, VN), P2(u1, VN), F, CH, NNV);
    wallH('brick', P2(u0, VS), P2(u0, VN), F, CH, NU3, [[0.95, 3.95, 0, 2.3]]);
    glassV(P2(u0 - 0.04, VS + 0.95), P2(u0 - 0.04, VS + 3.95), F, 2.3, NU3);
    for (const v of [VS + 0.95, VS + 1.7, VS + 2.45, VS + 3.2, VS + 3.95]) ubx('bronze', u0 - 0.08, u0, v - 0.03, v + 0.03, F, 2.3);
    ubx('bronze', u0 - 0.08, u0, VS + 0.95, VS + 3.95, 2.24, 2.3); ubx('bronze', u0 - 0.08, u0, VS + 0.95, VS + 3.95, F, F + 0.12);
    qn(B('day'), p3(P2(u0 - 0.3, VS + 0.95), F), p3(P2(u0 - 0.3, VS + 3.95), F), p3(P2(u0 - 0.3, VS + 3.95), 2.3), p3(P2(u0 - 0.3, VS + 0.95), 2.3), NU3);
    trofU(118, VS + 2.45, CH);
  }

  yield;
  // ================================================================ lobby walls (brick, black kick), openings and fascias
  for (const [a, b] of [[U0, 121.2], [122.6, 127.86], [131.5, 137.5], [UC, UI]]) { vq('brick', P2(a, VN), P2(b, VN), F, CL, NNV, a); kick(P2(a, VN), P2(b, VN), NNV); }
  for (const [a, b] of [[121.2, 122.6], [137.5, UC]]) vq('brick', P2(a, VN), P2(b, VN), CC, CL, NNV, a);
  vq('brick', P2(U0, VS), P2(UJ, VS), CC, CL, NV3, U0); // fascia over the cross passage
  vq('brick', P2(UJ, VS), WA, F, CL, NV3, UJ); kick(P2(UJ, VS), WA, NV3);
  vq('brick', WA, WC, F, WT, NV3, UA); kick(WA, WC, NV3); // the light well's tall wall
  vq('brick', WC, P2(UH, VS), F, CL, NV3, UW); kick(WC, P2(UH, VS), NV3);
  ubx('brick', UH, UC, VS - 0.1, VS + 0.1, 2.62, CL); // downstand over the opening onto the strip
  vq('brick', P2(UC, VS + 0.1), P2(uEnd(VS + 0.1), VS + 0.1), F, CL, NV3, UC); kick(P2(UC, VS + 0.1), P2(uEnd(VS + 0.1), VS + 0.1), NV3);
  vq('brick', P2(UC, VS - 0.1), P2(UC, VS + 0.1), F, CL, NNU);
  vq('paint', P2(UC, VS - 0.1), P2(uEnd(VS - 0.1), VS - 0.1), F, CL, NNV); kick(P2(UC, VS - 0.1), P2(uEnd(VS - 0.1), VS - 0.1), NNV);
  // the closed door row at the lobby's far end (the far vestibule shows through it)
  wallH('brick', P2(U0, VS), P2(U0, VN), F, CL, NU3, [[1.41, 3.41, 0, HD]]);
  wallH('brick', P2(U0 - 0.15, VS), P2(U0 - 0.15, VN), F, CH, NNU, [[1.41, 3.41, 0, HD]]);
  kick(P2(U0, VS), P2(U0, VS + 1.41), NU3); kick(P2(U0, VS + 3.41), P2(U0, VN), NU3);
  for (const v of [VS + 1.41, VS + 3.41]) vq('bronze', P2(U0 - 0.15, v), P2(U0, v), F, HD, v < VS + 2 ? NV3 : NNV);
  { const u = U0 - 0.075;
    glassV(P2(u, VS + 1.45), P2(u, VS + 3.37), F + 0.15, HD - 0.1, NU3);
    for (const v of [VS + 1.44, VS + 2.41, VS + 3.38]) ubx('bronze', u - 0.03, u + 0.03, v - 0.035, v + 0.035, F, HD);
    for (const [y0, y1] of [[F, F + 0.15], [HD - 0.1, HD]]) ubx('bronze', u - 0.03, u + 0.03, VS + 1.41, VS + 3.41, y0, y1);
    for (const v of [VS + 2.25, VS + 2.57]) ubx('steel', u + 0.03, u + 0.07, v - 0.015, v + 0.015, 0.8, 1.5);
    pnlU('screens', U0 + 0.02, VS + 2.41, NU3, 0.34, HD + 0.25, HD + 0.38, UV.exit);
  }

  yield;
  // ================================================================ the inner door row (centre pair open) between vestibule and lobby
  { const dv = [VS, 215.65, 216.6425, 217.635, 218.6275, 219.62, VN];
    for (const [a, b] of [[VS, 215.65], [215.65, 216.6425], [218.6275, 219.62], [219.62, VN]]) glassV(P2(UI, a), P2(UI, b), F + 0.12, HD - 0.05, NU3);
    glassV(P2(UI, VS), P2(UI, VN), HD + 0.05, CH - 0.03, NU3); // transom
    for (const v of dv) ubx('bronze', UI - 0.05, UI + 0.05, v - 0.03, v + 0.03, F, CH);
    ubx('bronze', UI - 0.05, UI + 0.05, VS, VN, HD - 0.05, HD + 0.05); ubx('bronze', UI - 0.05, UI + 0.05, VS, VN, CH - 0.04, CH + 0.02);
    for (const [a, b] of [[VS, 216.6425], [218.6275, VN]]) ubx('bronze', UI - 0.05, UI + 0.05, a, b, F, F + 0.12);
    for (const v of [216.45, 218.82]) ubx('steel', UI - 0.09, UI + 0.09, v - 0.25, v + 0.25, 0.98, 1.02); // push bars on the closed leaves
    vq('brick', P2(UI - 0.06, VS), P2(UI - 0.06, VN), CH, CL, NNU); vq('brick', P2(UI + 0.06, VS), P2(UI + 0.06, VN), CH, CL, NU3);
    const leaf = (v) => { // a leaf swung open 90 degrees into the vestibule, standing along u at v
      const u0 = UI + 0.06, u1 = UI + 1.0;
      for (const [a, b, y0, y1] of [[u0, u1, F, F + 0.14], [u0, u1, HD - 0.1, HD], [u0, u0 + 0.06, F, HD], [u1 - 0.06, u1, F, HD]]) ubx('bronze', a, b, v - 0.025, v + 0.025, y0, y1);
      qn(B('glass'), p3(P2(u0 + 0.06, v), F + 0.14), p3(P2(u1 - 0.06, v), F + 0.14), p3(P2(u1 - 0.06, v), HD - 0.1), p3(P2(u0 + 0.06, v), HD - 0.1), NV3);
      ubx('steel', u0 + 0.12, u1 - 0.12, v - 0.06, v + 0.06, 0.98, 1.02);
    };
    leaf(216.68); leaf(218.59);
    pnlU('screens', UI - 0.07, (VS + VN) / 2, NNU, 0.34, CH + 0.06, CH + 0.19, UV.exit);
    // colliders: frames and closed leaves, the head over the open pair, the open leaves
    K.collide(Q(UI - 0.06, UI + 0.06, VS, 216.6425), -0.3, 3.4, { surface: 'metal' });
    K.collide(Q(UI - 0.06, UI + 0.06, 218.6275, VN), -0.3, 3.4, { surface: 'metal' });
    K.collide(Q(UI - 0.06, UI + 0.06, 216.6425, 218.6275), HD, 3.4, { surface: 'metal', noNav: true });
    K.collide(Q(UI + 0.06, UI + 1.0, 216.65, 216.71), F, HD, { surface: 'metal', noNav: true });
    K.collide(Q(UI + 0.06, UI + 1.0, 218.56, 218.62), F, HD, { surface: 'metal', noNav: true });
  }
  // the vestibule: north wall, piers either side of the storefront, the storefront's inner frame
  vq('brick', P2(UI, VN), [SX, ZNN], F, CL, NNV, UI); kick(P2(UI, VN), [SX, ZNN], NNV);
  vq('brick', [SX, ZNN], [SX, ZA], F, CL, [-1, 0, 0]); kick([SX, ZNN], [SX, ZA], [-1, 0, 0]);
  vq('brick', [SX, ZB], [SX, -43.05], F, CL, [-1, 0, 0]); kick([SX, ZB], [SX, -43.05], [-1, 0, 0]);
  for (let k = 0; k <= 8; k++) { const z = ZA + k * DP; bx('bronze', SX - 0.05, F, z - 0.03, SX - 0.005, CL, z + 0.03); }
  bx('bronze', SX - 0.05, 2.35, ZA, SX - 0.005, 2.4, ZB);
  for (const [z0, z1] of [[ZA, DZ - DP], [DZ + DP, ZB]]) bx('bronze', SX - 0.05, F, z0, SX - 0.005, F + 0.15, z1);
  pnl('screens', SX - 0.06, DZ, -1, 0, 0.34, 2.52, 2.65, UV.exit);
  K.collide(R4(247.7, -56.65, 248.1, -56.25), F, CL, { surface: 'brick' }); bx('brick', 247.7, F, -56.65, 248.1, CL, -56.25); // pilaster

  yield;
  // ================================================================ the strip along the storefront, its glazed partition, the lounge
  vq('brick', [XW, -54.13], [XW, -52.05], F, CL, [1, 0, 0]); kick([XW, -54.13], [XW, -52.05], [1, 0, 0]);
  vq('brick', [XW, -56.25], [XW, -54.13], CC, CL, [1, 0, 0]); // fascia over the fountain passage
  { const ua = (XW - 52.05) * S2, ub = (SX - 43.05) * S2, L = ub - ua, n = Math.round(L / 1.55), DOORS = [141.5, 148.0];
    const PA = (u, dv = 0) => P2(u, VA + dv);
    glassV(PA(ua), PA(ub), F + 0.1, 2.4, NV3); glassV(PA(ua), PA(ub), 2.45, CC - 0.02, NV3);
    vq('paint', PA(ua, 0.03), PA(ub, 0.03), CC, CL, NV3);
    ubx('bronze', ua, ub, VA - 0.04, VA + 0.04, F, F + 0.1); ubx('bronze', ua, ub, VA - 0.04, VA + 0.04, 2.4, 2.45); ubx('bronze', ua, ub, VA - 0.04, VA + 0.04, CC - 0.03, CC + 0.01);
    for (let i = 0; i <= n; i++) { const u = ua + (L * i) / n; if (DOORS.some((d) => Math.abs(u - d) < 0.7)) continue; ubx('bronze', u - 0.03, u + 0.03, VA - 0.04, VA + 0.04, F, CC); }
    for (const d of DOORS) { // closed glass doors in the partition
      for (const u of [d - 0.5, d + 0.5]) ubx('bronze', u - 0.04, u + 0.04, VA - 0.05, VA + 0.05, F, 2.4);
      ubx('bronze', d - 0.5, d + 0.5, VA - 0.05, VA + 0.05, F, F + 0.18); ubx('bronze', d - 0.5, d + 0.5, VA - 0.05, VA + 0.05, 2.12, 2.18);
      ubx('steel', d + 0.3, d + 0.34, VA + 0.05, VA + 0.09, 0.85, 1.45);
    }
    // the lounge behind it (seen, not entered: the massing stays solid there)
    const T = [[XW, -52.05], [256.6, -43.4], [XW, -43.4]];
    hpoly('carpet', T, F); hpoly('acoustic', T, CC, true);
    vq('paint', [XW, -52.05], [XW, -43.4], F, CC, [1, 0, 0]); vq('paint', [XW, -43.4], [256.6, -43.4], F, CC, [0, 0, -1]);
    kick([XW, -52.05], [XW, -43.4], [1, 0, 0]); kick([XW, -43.4], [256.6, -43.4], [0, 0, -1]);
    trof(250.0, -45.6, CC, true); trof(253.4, -44.9, CC, true); trof(249.4, -48.6, CC);
    pnl('prints', 248.0 + 0.012, -46.5, 1, 0, 2.4, 1.2, 1.8, UV.board);
    const table = (x, z) => { bx('wood', x - 0.45, 0.72, z - 0.45, x + 0.45, 0.75, z + 0.45); bx('steel', x - 0.04, F, z - 0.04, x + 0.04, 0.72, z + 0.04); bx('steel', x - 0.3, F, z - 0.3, x + 0.3, F + 0.02, z + 0.3); };
    const chair = (x, z, ry, col) => { K.box(Bu, x, 0.45, z, 0.48, 0.08, 0.48, ry, col); const b = [x - Math.sin(ry) * 0.22, z - Math.cos(ry) * 0.22]; K.box(Bu, b[0], 0.68, b[1], 0.48, 0.42, 0.06, ry, col); K.box(B('steel'), x, 0.22, z, 0.4, 0.44, 0.4, ry); };
    const CH2 = [[0.16, 0.22, 0.42], [0.55, 0.12, 0.1], [0.62, 0.46, 0.12]];
    for (const [x, z] of [[250.0, -45.5], [252.5, -45.0]]) { table(x, z); for (let k = 0; k < 3; k++) { const a = (k / 3) * 2 * PI + 0.4; chair(x + Math.sin(a) * 0.75, z + Math.cos(a) * 0.75, a + PI, CH2[k]); } }
    bx(Bu, 248.0, F, -49.0, 248.8, 0.42, -45.5, [0.2, 0.28, 0.44]); bx(Bu, 248.0, 0.42, -49.0, 248.2, 0.85, -45.5, [0.2, 0.28, 0.44]);
    // lounge chairs and a side table on the strip side of the partition
    for (const u of [144.2, 146.2]) { const c = P2(u, VA + 0.55); K.box(Bu, c[0], 0.22, c[1], 0.75, 0.42, 0.75, -PI / 4, [0.18, 0.2, 0.24]); const bk = P2(u, VA + 0.24); K.box(Bu, bk[0], 0.6, bk[1], 0.75, 0.5, 0.14, -PI / 4, [0.18, 0.2, 0.24]); K.collide(Q(u - 0.38, u + 0.38, VA + 0.15, VA + 0.93), F, 0.85, { surface: 'wood', noNav: true }); }
    usbx('wood', 145.0, 145.4, VA + 0.3, VA + 0.7, F, 0.5, { surface: 'wood', noNav: true });
  }

  yield;
  // ================================================================ corridors: cross passage, north-south corridor, elevator, fountain passage
  // cross passage
  wt('cmu', P2(U0, VS), [237.8, -64.25], F, CC, [238.8, -64.6]); kt(P2(U0, VS), [237.8, -64.25], [238.8, -64.6]);
  wt('cmu', [239.93, -64.25], P2(UJ, VS), F, CC, [238.8, -64.6]);
  // north-south corridor: west wall (restroom doors), east wall (elevator, closet, passage), fire doors at the south end
  { const a = [237.8, -64.25], b = [237.8, -47.5];
    wallH('cmu', a, b, F, CC, [1, 0, 0]); kick(a, b, [1, 0, 0]);
    for (const [z, sg] of [[-52.3, UV.men], [-49.3, UV.women]]) { doorAt(a, b, z - a[1], 0.95, 2.13, [1, 0, 0]); pnl('prints', 237.8 + 0.02, z + 0.75, 1, 0, 0.22, 1.45, 1.67, sg); pnl('prints', 237.8 + 0.02, z + 0.75, 1, 0, 0.22, 1.2, 1.42, UV.access); }
    const c = [239.93, -64.25], d = [239.93, -47.5], H = [[3.85, 6.55, 0, 2.4], [7.68, 10.12, 0, CC]];
    wallH('cmu', c, d, F, CC, [-1, 0, 0], H); kick(c, [239.93, -60.4], [-1, 0, 0]); kick([239.93, -57.7], [239.93, -56.57], [-1, 0, 0]); kick([239.93, -54.13], d, [-1, 0, 0]);
    doorAt(c, d, 2.15, 0.9, 2.13, [-1, 0, 0], 'paint', 'steel');
    pnl('prints', 239.93 - 0.012, -61.2, -1, 0, 0.09, 1.0, 1.18, UV.call);
    pnl('prints', 239.93 - 0.012, -53.5, -1, 0, 0.2, 1.3, 1.7, UV.ext); bx('black', 239.93 - 0.22, 0.9, -53.2, 239.93 - 0.06, 1.5, -53.0);
    bx(B('black'), 239.93 - 0.18, 0.9, -53.13, 239.93 - 0.1, 1.4, -53.07);
    // fire-door pair at the south end (closed), EXIT over it
    vq('paint', [237.8, -47.5], [239.93, -47.5], F, CC, [0, 0, -1]);
    for (const [x0, x1] of [[237.86, 238.86], [238.87, 239.87]]) { vq('paint', [x0, -47.512], [x1, -47.512], F, 2.13, [0, 0, -1]); bx('steel', x0 + 0.08, 0.95, -47.56, x1 - 0.08, 1.0, -47.52); qn(B('glass'), [x0 + 0.35, 1.2, -47.52], [x1 - 0.35, 1.2, -47.52], [x1 - 0.35, 1.9, -47.52], [x0 + 0.35, 1.9, -47.52], [0, 0, -1]); }
    bx('steel', 237.8, 2.13, -47.56, 239.93, 2.19, -47.5); bx('steel', 238.835, F, -47.56, 238.895, 2.13, -47.5);
    pnl('screens', 238.865, -47.53, 0, -1, 0.34, 2.3, 2.43, UV.exit);
    for (const z of [-62.5, -58.6, -54.7, -50.8]) trof(238.865, z, CC);
  }
  // elevator recess
  vq('paint', [239.93, -60.4], [240.85, -60.4], F, CC, [0, 0, 1]); vq('paint', [239.93, -57.7], [240.85, -57.7], F, CC, [0, 0, -1]);
  wallH('steel', [240.85, -60.4], [240.85, -57.7], F, CC, [-1, 0, 0], [[0.815, 1.885, 0, 2.13]]);
  vq('steel', [240.84, -59.585], [240.84, -59.05], F, 2.13, [-1, 0, 0]); vq('steel', [240.84, -59.05], [240.84, -58.515], F, 2.13, [-1, 0, 0]);
  bx('black', 240.82, F, -59.06, 240.84, 2.13, -59.04);
  pnl('screens', 240.83, -59.05, -1, 0, 0.36, 2.25, 2.39, UV.ind);
  bx('paint', 239.93, 2.4, -60.4, 240.85, CC, -57.7);
  // fountain passage to the strip
  { const a = [239.93, -56.57], b = [247.7, -56.57];
    wallH('cmu', a, b, F, CC, [0, 0, 1]); kick(a, b, [0, 0, 1]); doorAt(a, b, 244 - 239.93, 0.95, 2.13, [0, 0, 1]);
    const c = [239.93, -54.13], d = [XW, -54.13];
    wallH('cmu', c, d, F, CC, [0, 0, -1]); kick(c, d, [0, 0, -1]);
    sbx('steel', 241.6, F, -54.48, 242.4, 0.95, -54.13, { surface: 'metal', noNav: true }); bx('black', 241.75, 0.95, -54.4, 242.25, 0.97, -54.2);
    trof(242.2, -55.35, CC, true); trof(245.6, -55.35, CC, true);
  }

  yield;
  // ================================================================ stair vestibules and the alcove off the lobby's north side
  for (const [u0, u1, d, pair] of [[137.5, UC, 3, true], [121.2, 122.6, 1.2, false]]) {
    wt('cmu', P2(u0, VN), P2(u0, VN + d), F, CC, P2((u0 + u1) / 2, VN + d / 2)); wt('cmu', P2(u1, VN), P2(u1, VN + d), F, CC, P2((u0 + u1) / 2, VN + d / 2));
    vq('paint', P2(u0, VN + d), P2(u1, VN + d), F, CC, NNV);
    const w = pair ? (u1 - u0 - 0.1) / 2 : u1 - u0 - 0.36;
    const leaves = pair ? [u0 + 0.05 + w / 2, u1 - 0.05 - w / 2] : [(u0 + u1) / 2];
    for (const c of leaves) {
      const a = P2(c - w / 2 + 0.01, VN + d - 0.012), b = P2(c + w / 2 - 0.01, VN + d - 0.012);
      vq('steel', a, b, F, 2.13, NNV); ubx('steel', c - 0.25, c + 0.25, VN + d - 0.06, VN + d - 0.02, 0.95, 1.0);
      qn(B('glass'), p3(P2(c - 0.1, VN + d - 0.015), 1.3), p3(P2(c + 0.1, VN + d - 0.015), 1.3), p3(P2(c + 0.1, VN + d - 0.015), 1.95), p3(P2(c - 0.1, VN + d - 0.015), 1.95), NNV);
    }
    if (pair) pnlU('screens', (u0 + u1) / 2, VN + d - 0.02, NNV, 0.34, 2.3, 2.43, UV.exit);
    trofU((u0 + u1) / 2, VN + d / 2, CC);
  }
  // alcove: wall at its back, a glazed wall with a door onto a dim room
  vq('brick', LA, LB, F, CL, [0, 0, 1]); kick(LA, LB, [0, 0, 1]);
  glassV([LB[0], LB[1]], [LC[0], LC[1]], F + 0.1, CC, [-1, 0, 0]); vq('brick', LB, LC, CC, CL, [-1, 0, 0]);
  for (const z of [LB[1], LB[1] + 0.9, LB[1] + 1.85, LC[1]]) bx('bronze', LB[0] - 0.03, F, z - 0.03, LB[0] + 0.03, CC, z + 0.03);
  bx('bronze', LB[0] - 0.03, F, LB[1], LB[0] + 0.03, F + 0.1, LC[1]); bx('bronze', LB[0] - 0.03, 2.13, LB[1] + 0.9, LB[0] + 0.03, 2.19, LB[1] + 1.85);
  bx('steel', LB[0] - 0.08, 0.85, LB[1] + 1.7, LB[0] - 0.04, 1.4, LB[1] + 1.74);
  { const x1 = 250.2; hpoly('vct', R4(LB[0], LB[1], x1, LC[1]), F); const rh = CC + 0.02; hplane('paint', LB[0], LB[1], x1, LC[1], rh, true); // room ceiling just above the glazing's head
    vq('paint', [x1, LB[1]], [x1, LC[1]], F, rh, [-1, 0, 0]); vq('paint', [LB[0], LB[1]], [x1, LB[1]], F, rh, [0, 0, 1]); vq('paint', [LB[0], LC[1]], [x1, LC[1]], F, rh, [0, 0, -1]);
    bx('wood', 249.2, F, LB[1] + 0.3, 250.1, 0.75, LB[1] + 2.2); bx('black', 249.6, 0.75, LB[1] + 0.8, 249.65, 1.15, LB[1] + 1.3);
  }

  yield;
  // ================================================================ the light well: tall walls, floor bands, upper glazing, skylight, banner
  vq('brick', WA, WB, CL, WT, [0, 0, 1]); vq('brick', WB, WC, CL, WT, [-1, 0, 0]);
  for (const y of [3.95, 7.9]) { // white floor bands round the well
    bx('white', WA[0], y - 0.15, WA[1] + 0.005, WB[0], y + 0.15, WA[1] + 0.06); bx('white', WB[0] - 0.06, y - 0.15, WB[1], WB[0] - 0.005, y + 0.15, WC[1]);
    const ac = [WA, WC]; vq('white', [ac[0][0] + 0.04 * S2, ac[0][1] - 0.04 * S2], [ac[1][0] + 0.04 * S2, ac[1][1] - 0.04 * S2], y - 0.15, y + 0.15, NV3);
  }
  bx('white', WA[0], CL - 0.12, WA[1] + 0.005, WB[0], CL + 0.06, WA[1] + 0.07); bx('white', WB[0] - 0.07, CL - 0.12, WB[1], WB[0] - 0.005, CL + 0.06, WC[1]);
  for (const [y0, y1] of [[4.9, 6.8], [8.9, 10.9]]) { // upper-floor openings onto the well (glazed, lit rooms behind)
    const z0 = WB[1] + 0.6, z1 = WC[1] - 0.6, x = WB[0] - 0.012;
    glassV([x, z0], [x, z1], y0, y1, [-1, 0, 0]); qn(B('glow'), [WB[0] + 0.4, y0, z0], [WB[0] + 0.4, y0, z1], [WB[0] + 0.4, y1, z1], [WB[0] + 0.4, y1, z0], [-1, 0, 0]);
    for (const z of [z0, (z0 + z1) / 2, z1]) bx('bronze', x - 0.04, y0, z - 0.03, x + 0.01, y1, z + 0.03);
    bx('bronze', x - 0.04, y0 - 0.04, z0, x + 0.01, y0, z1); bx('bronze', x - 0.04, y1, z0, x + 0.01, y1 + 0.04, z1);
    bx('white', x - 0.2, y0 - 0.08, z0, x, y0 - 0.04, z1); // sill
  }
  hpoly('day', [WA, WB, WC], WT - 0.02, true); // skylight
  for (const [p, q] of [[WA, WB], [WB, WC], [WC, WA], [[(WA[0] + WB[0]) / 2, WA[1]], [WC[0], (WB[1] + WC[1]) / 2]]]) K.beam(B('bronze'), [p[0], WT - 0.06, p[1]], [q[0], WT - 0.06, q[1]], 0.1);
  K.beam(B('bronze'), [(WA[0] + WB[0]) / 2, WT - 0.06, WA[1]], [WB[0], WT - 0.06, (WB[1] + WC[1]) / 2], 0.08);
  pnlU('prints', UB, VS + 0.03, NV3, 7.2, 4.5, 5.4, UV.banner);

  yield;
  // ================================================================ lobby furniture, signs, ceiling lights
  for (const u of [127.5, 132.0]) { // benches along the well wall
    ubx('wood', u - 0.9, u + 0.9, VS + 0.12, VS + 0.58, 0.42, 0.46);
    for (const du of [-0.75, 0.75]) ubx('steel', u + du - 0.03, u + du + 0.03, VS + 0.16, VS + 0.54, F, 0.42);
    K.collide(Q(u - 0.9, u + 0.9, VS + 0.12, VS + 0.58), F, 0.46, { surface: 'wood', noNav: true });
  }
  for (const [du, col] of [[0, [0.12, 0.3, 0.6]], [0.5, [0.2, 0.2, 0.2]]]) { const u = 140.35 + du; ubx(Bu, u - 0.2, u + 0.2, VN - 0.45, VN - 0.05, F, 0.9, col); }
  K.collide(Q(140.15, 141.05, VN - 0.45, VN - 0.05), F, 0.9, { surface: 'metal', noNav: true });
  // display case on the north wall
  usbx('wood', 132.1, 134.5, VN - 0.5, VN - 0.02, F, 0.9, { surface: 'wood', noNav: true });
  { const P = Q(132.15, 134.45, VN - 0.48, VN - 0.04), y0 = 0.9, y1 = 1.85;
    for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4]; glassV(a, b, y0, y1, nrm(a, b, P2(133.3, VN + 1))); }
    hpoly('glass', P, y1); ubx('wood', 132.1, 134.5, VN - 0.5, VN - 0.02, y1, y1 + 0.08);
    for (let k = 0; k < 6; k++) { const u = 132.4 + k * 0.36, h = 0.12 + R() * 0.3; ubx(Bu, u - 0.08, u + 0.08, VN - 0.32 + R() * 0.1, VN - 0.16, y0, y0 + h, [0.3 + R() * 0.5, 0.25 + R() * 0.3, 0.2 + R() * 0.3]); }
    K.collide(Q(132.1, 134.5, VN - 0.5, VN - 0.02), 0.9, 1.95, { surface: 'glass', noNav: true });
  }
  ubx('black', 135.55, 136.85, VN - 0.07, VN - 0.01, 1.47, 2.2); pnlU('screens', 136.2, VN - 0.072, NNV, 1.2, 1.5, 2.175, UV.tv);
  pnlU('prints', 125.7, VN - 0.015, NNV, 2.4, 1.0, 2.2, UV.board); ubx('wood', 124.45, 126.95, VN - 0.03, VN - 0.005, 0.97, 2.23);
  pnlU('prints', 140.3, VS + 0.115, NV3, 1.2, 0.7, 2.5, UV.dir); ubx('black', 139.65, 140.95, VS + 0.1, VS + 0.11, 0.66, 2.54);
  pnlU('prints', 120.4, VN - 0.012, NNV, 0.2, 1.75, 2.15, UV.ext); ubx(Bu, 120.3, 120.5, VN - 0.2, VN - 0.05, 0.9, 1.5, [0.75, 0.06, 0.05]);
  pnlU('screens', (U0 + UJ) / 2, VS + 0.02, NV3, 0.34, CC - 0.2, CC - 0.07, UV.exit);
  for (const u of [121.5, 124.5, 135.0, 138.3]) trofU(u, VM, CL);
  for (const u of [127.2, 132.5]) trofU(u, (VN + 219.49) / 2, CL);
  for (const [u, v] of [[144.0, VM], [146.2, 217.2]]) trofU(u, v, CL);
  for (const u of [138.6, 142.0, 145.5, 149.0]) trofU(u, (VA + VS) / 2, CL);

  yield;
  // ================================================================ 8 lights (hifi/lights.js pool), fake pools on the floor
  const L = (p, y, i, d, c = 0xfbf3e6) => K.light(p[0], y, p[1], { intensity: i, distance: d, color: c });
  L(P2(123, VM), 3.0, 12, 11); L(P2(129.7, 217.0), 6.5, 18, 16); L(P2(137.5, VM), 3.0, 12, 11);
  L([254.4, -51.2], 3.0, 10, 9); L(P2(144.5, 213.8), 3.0, 10, 10);
  L([238.9, -61.0], 2.6, 8, 9); L([238.9, -51.0], 2.6, 8, 9); L([244.0, -55.35], 2.6, 8, 8);
  for (const [p, r] of [[P2(123, VM), 3.2], [P2(129.7, 217.0), 3.8], [P2(137.5, VM), 3.2], [[254.4, -51.2], 2.6], [P2(144.5, 213.8), 2.8], [[238.9, -61.0], 2.0], [[238.9, -51.0], 2.0], [[244.0, -55.35], 2.0], [[250.8, -46.2], 2.6]]) K.lightPool(p[0], p[1], r, { y: F + 0.006, intensity: 0.18 });
}

/**
 * Shell colliders returned as they are (world): the storefront's fixed panes split at the open door pair, the head over the doors
 * (raised: the far proxy stays closed via proxyFrom), and the two leaves standing open outward (knoy.js draws them).
 */
function shell() {
  const S = (poly, y0, y1, o = {}) => ({ poly, baseY: y0, topY: y1, surface: 'metal', ...o });
  return [
    S(R4(256.92, ZA, 257.02, DZ - DP), -0.3, BY0), S(R4(256.92, DZ + DP, 257.02, ZB), -0.3, BY0),
    S(R4(256.92, DZ - DP, 257.02, DZ + DP), 2.38, BY0, { noNav: true, proxyFrom: 0 }),
    S(R4(257.05, DZ - DP + 0.0, 258.05, DZ - DP + 0.06), F, 2.38, { noNav: true }), S(R4(257.05, DZ + DP - 0.06, 258.05, DZ + DP), F, 2.38, { noNav: true }),
  ];
}

// world-aligned camera boxes over a convex polygon: x slabs (w m), each z range the polygon's span common to the slab
function slabs(W, y0, y1, w = 2) {
  const xs = W.map((p) => p[0]), x0 = Math.min(...xs), x1 = Math.max(...xs), n = Math.max(1, Math.ceil((x1 - x0) / w)), out = [];
  const span = (x) => { let lo = Infinity, hi = -Infinity; for (let i = 0; i < W.length; i++) { const a = W[i], b = W[(i + 1) % W.length]; if (a[0] === b[0] || (a[0] - x) * (b[0] - x) > 0) continue; const z = a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]); lo = Math.min(lo, z); hi = Math.max(hi, z); } return [lo, hi]; };
  for (let k = 0; k < n; k++) {
    const a = x0 + ((x1 - x0) * k) / n, b = x0 + ((x1 - x0) * (k + 1)) / n;
    let lo = -Infinity, hi = Infinity;
    for (let j = 0; j <= 4; j++) { const x = Math.min(x1 - 1e-3, Math.max(x0 + 1e-3, a + ((b - a) * j) / 4)), [l, h] = span(x); lo = Math.max(lo, l); hi = Math.min(hi, h); }
    if (hi - lo > 0.3) out.push({ min: [a, y0, lo], max: [b, y1, hi] });
  }
  return out;
}

// ---------------------------------------------------------------- module hook (knoy.js)
/**
 * The entrance sequence: colliders (module frame), interiorBoxes, hazeBoxes, navOpen and light descriptors now (dry kit), meshes
 * and materials in interior.build() (sliced, a single build per page), canvases and materials made ahead in interior.warm.
 * opts.glass: knoy.js's storefront glass material (knoyStorefrontGlass), cleared while the interior is drawn.
 */
export function knoyInterior(opts = {}) {
  const D = createInterior({ dry: true, baseY: 0, origin: [0, 0], yaw: 0, name: 'knoy-interior' });
  runPlan(plan(D));
  const { solids, boxes, lights } = D.finish();
  const navOpen = [
    [261, DZ, 255.6, -50.3, 1.6], [255.6, -50.3, ...P2(139.5, 217.63), 1.6], [...P2(120.5, 217.63), ...P2(140.5, 217.63), 3.5],
    [...P2(137.5, 214.0), ...P2(147, 214.0), 2.0], [240.5, -55.35, 249, -55.35, 2], [238.86, -66, 238.86, -48, 1.8],
  ];
  const interiorBoxes = WALK.flatMap((k) => slabs(ZONE[k], -0.2, CEIL[k] + 0.35));
  const lc = P2((U0 + UI) / 2, (VS + VN) / 2);
  const hazeBoxes = [
    { c: [lc[0], CL / 2, lc[1]], h: [(UI - U0) / 2, CL / 2, (VN - VS) / 2], yaw: -PI / 4 },
    { c: [252.45, CL / 2, -49.7], h: [4.5, CL / 2, 6.67], yaw: 0 },
    { c: [238.865, CC / 2, -55.875], h: [1.065, CC / 2, 8.375], yaw: 0 },
    { c: [243.94, CC / 2, -55.35], h: [4.01, CC / 2, 1.22], yaw: 0 },
  ];
  const glass = opts.glass || null;
  let warmM = null, building = null, pump = null, grp = null, shown = null;
  const setGlass = (on) => {
    if (!glass || on === shown) return; shown = on;
    glass.color.set(on ? 0xd6e4ea : 0x29323b); glass.opacity = on ? 0.16 : 0.94; glass.roughness = on ? 0.05 : 0.08; glass.needsUpdate = true;
  };
  return {
    update: () => { if (pump) pump(); setGlass(!!(grp?.visible && grp.parent)); },
    solids: [...solids, ...shell()], boxes, interiorBoxes, hazeBoxes, lights, navOpen, interiorFog: 0.12,
    interior: {
      // the storefront glass clears once the lobby is drawn (contents hidden past 40 m)
      anchor: [246.5, -61.2], radius: 120, show: 40, see: 120,
      entrances: [[257.2, DZ, 1.5]],
      warm: [...Object.keys(TEXF).map((k) => () => tx(k)), () => { warmM ??= materials(); }],
      // one build only (re-entry mid-build or a retry gets the same promise); the plan runs ~2 ms a frame
      build: () => (building ??= (async () => {
        const M = warmM ?? materials(), K = createInterior({ materials: M, meshOnly: true, origin: [0, 0], yaw: 0, name: 'knoy-interior' });
        warmM = null; pump = todPump(M); pump(); await runPlan(plan(K), 2);
        const { tris } = K.finish();
        K.group.userData.tris = tris;
        K.group.traverse((m) => { if (m.isMesh) m.castShadow = m.receiveShadow = false; }); // interior: no sun-shadow streaks
        grp = K.group;
        return { group: K.group };
      })()),
    },
  };
}
