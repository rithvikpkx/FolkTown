// Rawls Hall (rawls): walk-in interior behind the west door on Grant Street (team alt/academic-eng, in alt/academic-core's
// rawls.js by the krannert.js precedent: a lib plus a small hook). Lazy interior (hifi/hotspots.js "Lazy interiors":
// colliders eager, meshes lazy): rawlsInterior() runs plan() once on a DRY interior kit (colliders, interiorBoxes, navOpen,
// light descriptors) and returns build(), which re-runs plan() on a MESH-ONLY kit with the real materials, sliced (plan is a
// function*, yields between parts; the kit's runPlan builds ~2.5 ms a frame) the first time the camera comes near; the three
// canvases are painted one per slice in interior.warm. plan() is deterministic (seeded rng only).
// Frame: world metres (origin [0, 0], yaw 0), x east, z south, y above grade (rawls.js is not terrain-aware).
// PLAN-BASED (7 Dec): laid out from the Purdue FMS floor plans RAWL floors 1-4 (internal, reference/floorplans/RAWL, never
// committed), registered to the world at scale 1.00, no rotation or mirror (+-0.5 m): world (x, z) = (plan_x + tx, tz -
// plan_y) with (tx, tz) F1 (300.11, 426.64), F2 (320.54, 423.42), F3 (320.55, 423.58), F4 (298.73, 423.44); floor 5 repeats
// floor 4. Floor 1: the Grant St vestibule (glass screen, four leaves), the State St corridor ("strip", x 337..374.6, its six
// big storefronts; rawls.js veils their glass while this shows), the lobby with stair 1S04/2S04 and the elevator, the ring
// corridor round the classroom block (1057 / 1071 / 1055 behind closed doors). Floor 2: the commons on a deck over the lobby
// (stair void V2), reception, offices, stair 2S05 rising east beside the slatted cherry wall to floor 3. Floor 3: the
// balcony round the atrium void (curved edge FA). Floors 4 and 5: balconies and the north-south bridge (x 346..349). The
// white barrel vault under the wave roof. Room-number plates only (no occupant names).
// Refs (reference/alt/rawls/interior/, sources.txt): r3d835368 (looking up the atrium: curving cream balcony fascias with
// glass guards and cherry rails, warm-lit soffits, tan columns, a bridge, the white ribbed barrel vault, punched windows in
// the cream south wall, the cherry stair block), rf02479ad (the stair rising beside a tall stepped cherry wall, steel rails,
// dark carpet treads), r15748b62 (rendering from the upper west end: the vault, bridges, tall cherry panels on an end wall,
// lounge clusters on a dark carpet), rbed4cc58 / r706c2950 (looking down: blue-grey pilasters between cream panels and cherry
// doors on the balcony back walls, curved glass guards, the stair between its cheeks), r98c63a73 / ra6bf471c (cherry slat
// walls stepped beside the stair, cove-lit balconies, wood-sleeved columns, glazed corner).
// Deviations from the plan (docs/alt/academic-eng/interiors.md): the west commons (x 323.6..332.2) stays outside the carve;
// the plan's floors 2-5 continue east of x 376.6 and south of z 401.9, closed here by end walls with doors; the floor-2+
// south wall follows the floor-1 line; stair 3S05 / 3S06 above floor 3 are not modelled; the strip's ramp is level.
import { Color, MeshStandardMaterial, ShapeUtils, Vector2 } from 'three';
import { createInterior, runPlan } from './interior-kit.js';
import { std, tex, rng } from './common.js';
import { clearArchGlassMaterial } from './glass.js';
import { canvasTex } from './g7-extras-kit.js';
import { currentTod } from '../../env/sky.js';

// rawls.js values (the lib does not import its module): the wave roof underside
const ZE = 385.0, RS = 21.4, RT = 0.6, XW = 331.7;
const prof = (s) => (s <= 15.0 ? 24.6 + 3.9 * Math.sin((Math.PI / 2) * (s / 15.0)) : ((t) => 28.5 - 0.6 * t * t - 0.9 * t ** 4)((s - 15.0) / 6.4));
const yUnder = (z) => prof(Math.max(0, Math.min(RS, z - ZE))) - RT;

// ---------------------------------------------------------------- plan (world x, z)
/** layout rawls.js carves its shell solids around: door plane / strip (x XD..LX1, z LZ0..AZ0) / atrium (XD..AX1, AZ0..AZ1),
 * the strip's ceiling LC; the door's z span and head */
export const RAWLS_INT = { XD: 332.2, LX1: 374.6, LZ0: 378.9, AZ0: 385.8, AX1: 376.6, AZ1: 401.9, LC: 4.4, DZ0: 380.0, DZ1: 384.0, DH: 2.62 };
const { XD, LX1, LZ0, AZ0, AX1, AZ1, LC, DZ0, DZ1, DH } = RAWLS_INT;
const FY = 0.04, ST = 0.5, LV = [4.9, 8.82, 12.74, 16.66], RF = 20.58, CT = RF - ST; // floor, slab, levels 2-5, roof slab, its soffit
const yV = (z) => yUnder(z) - 0.2; // the vault, just under the wave roof's soffit
const WY0 = 0.45, WY1 = 4.25, ZG = 378.71; // State St storefronts seen from inside (rawls.js store(): sill, head, glass plane)
const ZN3 = 388.92; // the upper floors' north wall

const c3 = (h) => new Color(h).toArray();
// polish (coordinator, 6 Dec): honey cherry (refs rf02479ad / r15748b62), not orange-red; the carpet a mid charcoal that
// catches light (its canvas carries the speckle; CARP / CARPD only shade it)
const W1 = c3(0xffffff), CHERRY = c3(0xdab896), TAN = c3(0xf8e2c0), DOORW = c3(0xbc9068), CARP = c3(0xeef0f4), CARPD = c3(0xdadde4);
const GROOVE = c3(0x80603e), RISER = c3(0x8c909c), COLT = c3(0xf2dcb4);
const SLATE = c3(0x7c7e82), SLATED = c3(0x55575b), FASC = c3(0xfffcf6), WARM = c3(0xffd29a), PIL = c3(0xa4b8cc), BAND = c3(0xf2e4cc);
const STEEL = c3(0xc6cacd), DST = c3(0x2e3034), GFR = c3(0x4f625f), PANE = c3(0x262e36), NAVY = c3(0x25355a), NAVY2 = c3(0x30436c);
const MAT = c3(0x34363a), RIB = c3(0x8c9094), TYMP = c3(0xe8eef2), CAFE = c3(0xf2eee6), PLANT = c3(0x3f6a34), POT = c3(0x3a3c40);

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** quad with an outward normal (flips the winding when needed); col: vertex colour for coloured buckets */
const qn = (B, a, b, c, d, n, uvs, col) => {
  if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) B.q(a, b, c, d, 1, 1, uvs, col);
  else B.q(a, d, c, b, 1, 1, uvs && [uvs[0], uvs[3], uvs[2], uvs[1]], col);
};
/** triangle with an outward normal */
const tn = (B, a, b, c, n, col) => {
  const ua = [a[0], a[2]], ub = [b[0], b[2]], uc = [c[0], c[2]];
  if (dot(crs(sub(b, a), sub(c, a)), n) >= 0) B.tri(a, b, c, ua, ub, uc, col); else B.tri(a, c, b, ua, uc, ub, col);
};
/** axis-plane quad: axis 'x' (plane x=c, u=z), 'z' (plane z=c, u=x), 'y' (plane y=c, u=x, v=z); n = +-1 along the axis */
function aq(B, axis, c, u0, u1, v0, v1, n, uvs, col) {
  const P = axis === 'x' ? (u, v) => [c, v, u] : axis === 'z' ? (u, v) => [u, v, c] : (u, v) => [u, c, v];
  const N = axis === 'x' ? [n, 0, 0] : axis === 'z' ? [0, 0, n] : [0, n, 0];
  qn(B, P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1), N, uvs || [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], col);
}
/** axis-plane wall u0..u1 x v0..v1 split round rectangular holes [hu0, hv0, hu1, hv1] */
/** split rect u0..u1 x v0..v1 around holes [[ua,va,ub,vb]...] into solid runs, emit(ua,ub,va,vb) each */
function grid(u0, u1, v0, v1, holes, emit) {
  const us = [...new Set([u0, u1, ...holes.flatMap((h) => [h[0], h[2]]).filter((v) => v > u0 && v < u1)])].sort((a, b) => a - b);
  const vs = [...new Set([v0, v1, ...holes.flatMap((h) => [h[1], h[3]]).filter((v) => v > v0 && v < v1)])].sort((a, b) => a - b);
  const open = (u, v) => holes.some((h) => u > h[0] && u < h[2] && v > h[1] && v < h[3]);
  for (let j = 0; j + 1 < vs.length; j++) {
    let i = 0;
    while (i + 1 < us.length) {
      const vc = (vs[j] + vs[j + 1]) / 2;
      if (open((us[i] + us[i + 1]) / 2, vc)) { i++; continue; }
      let k = i + 1;
      while (k + 1 < us.length && !open((us[k] + us[k + 1]) / 2, vc)) k++;
      emit(us[i], us[k], vs[j], vs[j + 1]);
      i = k;
    }
  }
}
function wallRect(B, axis, c, u0, u1, v0, v1, holes, n, col) {
  grid(u0, u1, v0, v1, holes, (ua, ub, va, vb) => aq(B, axis, c, ua, ub, va, vb, n, undefined, col));
}
/** vertical cylinder (n sides) r over y0..y1, optional caps */
function cyl(B, cx, cz, r, y0, y1, n, col, { top = true, bottom = false } = {}) {
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, am = (a0 + a1) / 2;
    const p = (a, y) => [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r];
    qn(B, p(a0, y0), p(a1, y0), p(a1, y1), p(a0, y1), [Math.cos(am), 0, Math.sin(am)], [[a0 * r, y0], [a1 * r, y0], [a1 * r, y1], [a0 * r, y1]], col);
    if (top) tn(B, [cx, y1, cz], p(a0, y1), p(a1, y1), [0, 1, 0], col);
    if (bottom) tn(B, [cx, y0, cz], p(a0, y0), p(a1, y0), [0, -1, 0], col);
  }
}
const ring = (cx, cz, r, n = 10) => Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * Math.PI * 2) * r, cz + Math.sin((i / n) * Math.PI * 2) * r]);
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
/** local (lx, lz) of an object at (cx, cz) with kit yaw ry -> world [x, z] (interior-kit box convention) */
const L = (cx, cz, ry, lx, lz) => [cx + lx * Math.cos(ry) + lz * Math.sin(ry), cz - lx * Math.sin(ry) + lz * Math.cos(ry)];
/** kit yaw for furniture whose front (local -z) faces direction (dx, dz) */
const face = (dx, dz) => Math.atan2(-dx, -dz);
/** canvas-pixel rectangle of a W x H atlas -> aq uvs; mirrored for faces whose u axis runs right-to-left for the viewer */
const atl = (W, H) => (x0, y0, x1, y1, axis, n) => {
  const u0 = x0 / W, u1 = x1 / W, v0 = 1 - y1 / H, v1 = 1 - y0 / H, flip = (axis === 'x' && n > 0) || (axis === 'z' && n < 0);
  return flip ? [[u1, v0], [u0, v0], [u0, v1], [u1, v1]] : [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
};
const TA = atl(2048, 1024);

// sign atlas rectangles, in a 2048 x 1024 layout space (the canvas is painted at half that, 1024 x 512: perf #88)
const S = {
  ksm: [0, 0, 2048, 128], plaq: [0, 128, 512, 384], dir: [512, 128, 768, 384], tv: [768, 128, 1280, 384],
  exit: [1536, 128, 1792, 256], seal: [0, 384, 512, 896], donor: [512, 384, 1024, 640], post: [1024, 384, 1280, 640],
  scr: [1536, 384, 2048, 640], post2: [512, 640, 768, 896], clock: [1536, 256, 1792, 384],
};
// room-number plates (256 x 64): four in the old column, eight in the free block 1536..2048 x 640..896
const PLATES = ['1011', '1057', '1071', '1055', '1066', '2021', '2059F', '2059', '3029', '3060', '3068', '2060'];
const PL = PLATES.map((_, k) => (k < 4 ? [1792, 128 + 64 * k, 2048, 192 + 64 * k] : [1536 + 256 * ((k - 4) >> 2), 640 + 64 * ((k - 4) & 3), 1792 + 256 * ((k - 4) >> 2), 704 + 64 * ((k - 4) & 3)]));
const plate = (n) => PL[PLATES.indexOf(n)];

/** even-odd point in polygon */
const inPoly = (p, poly) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if (zi > p[1] !== zj > p[1] && p[0] < ((xj - xi) * (p[1] - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
};
/** Catmull-Rom through the plan's arc points, n pieces per span (ends kept) */
const cr = (pts, n = 3) => {
  const out = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const p0 = pts[Math.max(i - 1, 0)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(i + 2, pts.length - 1)];
    for (let j = 0; j < n; j++) {
      const t = j / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((a) => 0.5 * (2 * p1[a] + (p2[a] - p0[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2 + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t3)));
    }
  }
  out.push(pts[pts.length - 1].slice());
  return out;
};

// ---------------------------------------------------------------- the plan's outlines (RAWL, registered; see the header)
// floor 1: the lobby's curved east wall (LA) and the strip's (SA) round the classroom block CB; the elevator EL; the walkable
// outline O1 (vestibule, strip, lobby, ring corridor); the floor-2 stair void V2 (1S04/2S04 rise in it)
const LA = cr([[348.46, 397.66], [348.29, 393.71], [348.71, 391.28], [349.61, 388.98], [351.5, 386.3]]);
const SA = cr([[351.62, 386.17], [353.29, 384.72], [355.21, 383.6], [357.29, 382.85], [359.48, 382.49], [360.74, 382.41]]);
const CB = [...LA, ...SA, [360.86, 384.12], [362.25, 384.01], [362.28, 383.58], [372.47, 384.42], [372.47, 391.27], [359.45, 394.78], [357.81, 396.7], [355.5, 396.3], [351.53, 396.39], [351.62, 397.65], [348.5, 398.59]];
const EL = rect(342.97, 384.61, 346.63, 387.07);
const O1 = [[XD, LZ0], [LX1, LZ0], [LX1, AZ0], [AX1, AZ0], [AX1, 392.6], [348.92, 401.04], [348.92, AZ1], [337.6, AZ1], [337.6, 386.1], [337.0, 386.1], [337.0, 385.1], [XD, 385.1]];
const V2 = [[337.6, 389.17], [346.11, 389.17], [346.11, 395.3], [344.29, 395.3], [344.29, 397.79], [337.6, 397.79]];
// the south wall above the ground floor (and the ring corridor's outer wall): diagonal A -> B, jog B -> J, the run J -> W
const SBA = [AX1, 392.6], SBB = [348.92, 401.04], SBJ = [348.92, AZ1], SBW = [XD, AZ1];
const SBL = Math.hypot(SBA[0] - SBB[0], SBA[1] - SBB[1]), NSB = [-0.2916, -0.9565];
const uSB = (x) => ((AX1 - x) / (AX1 - SBB[0])) * SBL; // distance along A -> B at world x
const zSB = (x) => SBB[1] - ((x - SBB[0]) * (SBB[1] - SBA[1])) / (AX1 - SBB[0]);
const xSB = (z) => (z <= SBA[1] ? AX1 : z >= SBB[1] ? SBB[0] : SBB[0] + ((SBB[1] - z) * (AX1 - SBB[0])) / (SBB[1] - SBA[1]));
// floor 2: the deck (carpet) R2 round V2 and the stair well; the blocks north of the stair (reception, Q1, Q3)
const R2 = [[XD, 387.04], [349, 387.04], [349, 388.64], [352.88, 388.64], [354.38, 393.53], [348.39, 395.35], [349.0, 397.38], [AX1, 388.94], SBA, SBB, SBJ, SBW];
const Q1 = [[352.88, 388.64], [360.4, 388.64], [360.4, 391.7], [354.38, 393.53]];
const Q3 = [[360.4, 388.64], [AX1, 388.64], [AX1, 388.94], [360.4, 393.89]];
// stair 2S05 (floor 2 -> 3): a straight run rising along SU from M0, half-width SHW; s along, t across (+t south)
const M0 = [348.7, 396.36], SU = [0.9566, -0.2912], SN = [0.2912, 0.9566], SHW = 1.05, SRH = 3.92 / 30, SRY = Math.atan2(0.2912, 0.9566), SEND = 12.16;
const sp = (s, t) => [M0[0] + SU[0] * s + SN[0] * t, M0[1] + SU[1] * s + SN[1] * t];
const SN1 = sp(SEND, -SHW), SS1 = sp(SEND, SHW);
// floor 3: the balcony D3 round the atrium void O3 (its south edge the curve FA); P8 the floor-2 ceiling
const FA = cr([[337.25, 394.28], [339.8, 396.16], [341.72, 397.04], [344.81, 397.73], [347.97, 397.65], [349.48, 397.34]]);
const D3 = [[XD, ZN3], [337.25, ZN3], ...FA, SS1, SN1, [354.38, 393.53], [353.0, ZN3], [AX1, ZN3], SBA, SBB, SBJ, SBW];
const O3 = [[337.25, ZN3], [353.0, ZN3], [354.38, 393.53], SN1, SS1, ...FA.slice().reverse()];
const P8 = [[XD, 387.04], [AX1, 387.04], SBA, SBB, SBJ, SBW];
// floors 4, 5 and the roof slab: the south band, the bridge x 346..349 and the east block; their void edges E4
const D4 = [[XD, 397.52], [346, 397.52], [346, 388.94], [349, 388.94], [349, 397.48], [361.34, 393.72], [361.34, 388.94], [AX1, 388.94], SBA, SBB, SBJ, SBW];
const E4 = [[[XD, 397.52], [346, 397.52], [346, 388.94]], [[349, 388.94], [349, 397.48], [361.34, 393.72], [361.34, 388.94]]];
// columns (r 0.3): [x, z, y0, y1]
const COLS = [[342.85, 388.65, FY, 8.32], [349.0, 388.65, FY, 8.32], [336.7, 388.65, LV[0], 8.32], [373.6, 390.15, FY, CT],
  ...[[336.7, 398.15], [342.85, 398.15], [349.0, 398.15], [355.2, 395.9], [361.6, 394.0], [367.5, 392.05]].map(([x, z]) => [x, z, LV[0], CT])];
const PX = [336.7, 342.85, 349.0, 355.2, 361.35, 367.55, 373.7]; // pilasters on the north wall (z 388.92)

// polished floor: keep the env brightness, drop most of its colour (after krach.js greyEnv), so the sky probe does not tint it
const greyEnv = (m, key) => {
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      #ifdef USE_ENVMAP
      radiance = mix(vec3(dot(radiance, vec3(0.2126, 0.7152, 0.0722))), radiance, 0.15);
      iblIrradiance = mix(vec3(dot(iblIrradiance, vec3(0.2126, 0.7152, 0.0722))), iblIrradiance, 0.15);
      #endif`);
  };
  m.customProgramCacheKey = () => `${key}EnvGrey`;
  return m;
};

// ---------------------------------------------------------------- canvases (painted one per slice in interior.warm)
// fine specks batched one path per colour (thousands of fillRect calls, each with a new fillStyle, cost ~5 ms a canvas;
// a pixel read-back costs more). pal: [[css, upTo], ...] picked by R() < upTo
function specks(g, w, h, n, R, pal, sz) {
  const P = pal.map(() => []);
  for (let i = 0; i < n; i++) { const r = R(); let k = pal.length - 1; for (let j = 0; j < pal.length; j++) if (r < pal[j][1]) { k = j; break; } P[k].push(R() * w, R() * h); }
  pal.forEach(([css], k) => { const q = P[k]; g.fillStyle = css; g.beginPath(); for (let i = 0; i < q.length; i += 2) g.rect(q[i], q[i + 1], sz, sz); g.fill(); });
}
// cream plaster panels: mottled warm white with a faint joint every 2.4 m (512 px = 2.4 m; tinted per vertex)
function creamTex() {
  const R = rng(31);
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#efe9dc'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { g.fillStyle = R() < 0.5 ? 'rgba(255,252,244,0.10)' : 'rgba(190,180,160,0.06)'; g.beginPath(); g.ellipse(R() * w, R() * h, 30 + R() * 80, 20 + R() * 50, R() * 3, 0, Math.PI * 2); g.fill(); }
    specks(g, w, h, 6000, R, [['rgba(160,150,130,0.10)', 0.5], ['rgba(255,255,255,0.14)', 1]], 1.2);
    g.fillStyle = 'rgba(150,140,120,0.30)'; g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, h);
  });
}

// sign atlas (painted 1024 x 512, drawn in S's 2048 x 1024 layout space)
function signTex() {
  const R = rng(32);
  return canvasTex(1024, 512, (g) => {
    g.scale(0.5, 0.5);
    const txt = (s, x, y, px, col, al = 'center', wt = 700, fam = 'Helvetica, Arial, sans-serif') => { g.fillStyle = col; g.font = `${wt} ${px}px ${fam}`; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(s, x, y); };
    // lobby band: gold letters on dark bronze
    g.fillStyle = '#2c2119'; g.fillRect(0, 0, 2048, 128);
    txt('KRANNERT SCHOOL OF MANAGEMENT', 1027, 68, 76, 'rgba(0,0,0,0.5)', 'center', 700, 'Georgia, serif'); txt('KRANNERT SCHOOL OF MANAGEMENT', 1024, 64, 76, '#d8b56a', 'center', 700, 'Georgia, serif');
    // bronze plaque
    { const gr = g.createLinearGradient(0, 128, 512, 384); gr.addColorStop(0, '#6b4a26'); gr.addColorStop(0.5, '#8f6a38'); gr.addColorStop(1, '#5a3c1e'); g.fillStyle = gr; g.fillRect(0, 128, 512, 256);
      g.strokeStyle = '#c9a25a'; g.lineWidth = 5; g.strokeRect(12, 140, 488, 232);
      txt('RAWLS HALL', 256, 196, 52, '#ecd292', 'center', 700, 'Georgia, serif'); txt('KRANNERT SCHOOL OF MANAGEMENT', 256, 262, 22, '#e0c482', 'center', 400, 'Georgia, serif');
      txt('PURDUE UNIVERSITY', 256, 300, 22, '#e0c482', 'center', 400, 'Georgia, serif'); txt('2003', 256, 340, 20, '#d8bb78', 'center', 700, 'Georgia, serif'); }
    // directory
    g.fillStyle = '#1f2124'; g.fillRect(512, 128, 256, 256); txt('RAWLS HALL', 640, 156, 24, '#cfb991');
    [['1', 'Lobby  ·  Auditoria  ·  Classrooms'], ['2', 'Undergraduate Programs'], ['3', 'Graduate Programs'], ['4', 'Faculty Offices'], ['5', 'Research Centers']].forEach(([f, n], k) => { txt(f, 536, 204 + k * 34, 18, '#cfb991', 'left'); txt(n, 560, 204 + k * 34, 14, '#ffffff', 'left', 400); });
    // lounge TV: a black and gold slide
    g.fillStyle = '#0e0e0f'; g.fillRect(768, 128, 512, 256); g.fillStyle = '#cfb991'; g.fillRect(768, 128, 512, 14);
    txt('KRANNERT', 1024, 186, 34, '#cfb991'); txt('Spring Career Fair', 1024, 246, 38, '#ffffff', 'center', 400); txt('Rawls Atrium  ·  Thursday 10-3', 1024, 300, 22, '#c8c8c8', 'center', 400);
    // EXIT
    g.fillStyle = '#f4f4f2'; g.fillRect(1536, 128, 256, 128); txt('EXIT', 1664, 194, 70, '#d0202a');
    // room plates
    PLATES.forEach((s, k) => { const [x0, y0] = PL[k]; g.fillStyle = '#2b2d30'; g.fillRect(x0, y0, 256, 64); txt(`RAWL ${s}`, x0 + 128, y0 + 32, 30, '#ffffff'); });
    // clock: black face, white hands at 2:22
    g.fillStyle = '#f6f4ee'; g.fillRect(1536, 256, 256, 128); g.fillStyle = '#111'; g.beginPath(); g.arc(1664, 320, 58, 0, Math.PI * 2); g.fill(); g.fillStyle = '#f4f4f2'; g.beginPath(); g.arc(1664, 320, 52, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#111'; g.lineWidth = 5; g.beginPath(); g.moveTo(1664, 320); g.lineTo(1664 + 28 * Math.sin((2.37 * Math.PI) / 6), 320 - 28 * Math.cos((2.37 * Math.PI) / 6)); g.stroke();
    g.lineWidth = 3; g.beginPath(); g.moveTo(1664, 320); g.lineTo(1664 + 44 * Math.sin((22 / 60) * Math.PI * 2), 320 - 44 * Math.cos((22 / 60) * Math.PI * 2)); g.stroke();
    // floor medallion: gold ring on the dark granite
    g.fillStyle = '#3c3e42'; g.fillRect(0, 384, 512, 512);
    g.strokeStyle = '#b89a5a'; g.lineWidth = 14; g.beginPath(); g.arc(256, 640, 230, 0, Math.PI * 2); g.stroke(); g.lineWidth = 4; g.beginPath(); g.arc(256, 640, 196, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#b89a5a'; g.font = '700 26px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const ringTxt = 'KRANNERT SCHOOL OF MANAGEMENT  ·  PURDUE UNIVERSITY  ·  ';
    for (let i = 0; i < ringTxt.length; i++) { const a = (i / ringTxt.length) * Math.PI * 2 - Math.PI / 2; g.save(); g.translate(256 + Math.cos(a) * 213, 640 + Math.sin(a) * 213); g.rotate(a + Math.PI / 2); g.fillText(ringTxt[i], 0, 0); g.restore(); }
    txt('K', 256, 640, 200, '#c9aa66', 'center', 700, 'Georgia, serif');
    // donor wall: bronze name plates on cherry
    g.fillStyle = '#6a3a1e'; g.fillRect(512, 384, 512, 256); txt('KRANNERT BUILDS', 768, 412, 26, '#ecd292', 'center', 700, 'Georgia, serif');
    for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) { g.fillStyle = '#b8955a'; g.fillRect(530 + c * 122, 440 + r * 38, 112, 30); g.fillStyle = '#4a3418'; g.fillRect(540 + c * 122, 452 + r * 38, 40 + R() * 50, 5); }
    // posters
    g.fillStyle = '#ffffff'; g.fillRect(1024, 384, 256, 256); g.fillStyle = '#000'; g.fillRect(1024, 384, 256, 52); txt('DAVIDSON SCHOOL', 1152, 410, 18, '#cfb991');
    txt('Case', 1152, 480, 34, '#111'); txt('Competition', 1152, 520, 30, '#111'); txt('Feb 21  ·  RAWL 1011', 1152, 590, 16, '#444', 'center', 400);
    g.fillStyle = '#cfb991'; g.fillRect(512, 640, 256, 256); g.fillStyle = '#000'; g.fillRect(526, 654, 228, 228); txt('MBA', 640, 720, 54, '#cfb991'); txt('Info Session', 640, 790, 24, '#fff', 'center', 400); txt('Tue 5 PM', 640, 830, 20, '#ccc', 'center', 400);
    // atrium info screen: market board
    g.fillStyle = '#081018'; g.fillRect(1536, 384, 512, 256); txt('KRANNERT MARKETS LAB', 1792, 410, 22, '#cfb991');
    for (let k = 0; k < 6; k++) { const up = R() < 0.6; txt(['DJIA', 'S&P 500', 'NASDAQ', 'RUSSELL', '10Y', 'GOLD'][k], 1560, 456 + k * 30, 18, '#d8e0e8', 'left', 400); txt(`${up ? '▲' : '▼'} ${(R() * 1.6).toFixed(2)}%`, 2024, 456 + k * 30, 18, up ? '#3ad070' : '#e04848', 'right', 400); }
  }, { repeat: false });
}

// atrium carpet: mid charcoal with a fine light / dark / blue fleck and faint mottling (512 px = 1.5 m; refs rbed4cc58, rf02479ad)
function carpTex() {
  const R = rng(34);
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#737880'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { g.fillStyle = R() < 0.5 ? 'rgba(130,136,150,0.08)' : 'rgba(40,42,48,0.08)'; g.beginPath(); g.ellipse(R() * w, R() * h, 20 + R() * 70, 14 + R() * 40, R() * 3, 0, Math.PI * 2); g.fill(); }
    specks(g, w, h, 16000, R, [['rgba(34,36,42,0.5)', 0.42], ['rgba(150,154,164,0.45)', 0.84], ['rgba(96,110,140,0.5)', 0.95], ['rgba(210,210,214,0.55)', 1]], 1.5);
  });
}
const TEXW = [creamTex, signTex, carpTex];
const TEXC = new Map(), tx = (f) => { if (!TEXC.has(f)) TEXC.set(f, f()); return TEXC.get(f); };

// ---------------------------------------------------------------- materials (build only: no textures load before)
function materials() {
  const rep = (t, x, y = x) => { t.repeat.set(x, y); return t; };
  const cream = rep(tx(creamTex), 1 / 2.4), sign = tx(signTex);
  // polish: the atrium is daylit and bright (refs): plaster self-lit warm with a low envMap (no sky tint); the soffits and
  // the back walls' cove band glow amber from the concealed cove lights; the vault (and the end tympana) read white
  const M = {
    carp: std({ map: rep(tx(carpTex), 1 / 1.5), vertexColors: true, roughness: 0.9, envMapIntensity: 0.4, emissive: 0x2a2c31 }),
    slate: greyEnv(std({ map: rep(tex('hotspots/academic-eng/granite-tile.jpg'), 1 / 1.2), vertexColors: true, roughness: 0.38, envMapIntensity: 0.55, emissive: 0x101113 }), 'rawlsSlate'),
    wood: std({ map: rep(tex('hotspots/academic-eng/maple.jpg'), 0.8), vertexColors: true, roughness: 0.5, envMapIntensity: 0.6, emissive: 0x201810 }), // cherry / tan per vertex
    cream: std({ map: cream, vertexColors: true, roughness: 0.85, envMapIntensity: 0.3, emissive: 0x7a7262, emissiveMap: cream }),
    glow: std({ map: cream, vertexColors: true, roughness: 0.85, envMapIntensity: 0.2, emissive: 0xd08a42, emissiveMap: cream }),
    vault: std({ color: 0xffffff, roughness: 0.9, envMapIntensity: 0, emissive: 0xf4f2ec }), // the white translucent barrel, daylit
    cove: new MeshStandardMaterial({ name: 'rawls_int_cove', color: 0xffffff, emissive: 0xffb45e, emissiveIntensity: 1.5, roughness: 0.6 }),
    vc: std({ vertexColors: true, roughness: 0.8, emissive: 0x161410 }),
    vcS: std({ vertexColors: true, roughness: 0.35, metalness: 0.6 }),
    fab: std({ vertexColors: true, roughness: 0.95, emissive: 0x08080a }),
    // frameless low-iron guards: clear, a faint pale edge only (ref rbed4cc58), not the default green
    glass: clearArchGlassMaterial({ name: 'rawls_int_glass', tint: 0xf0f4f3, minAlpha: 0.04, maxAlpha: 0.4, edge: [0.92, 0.94, 0.94], envMapIntensity: 0.8 }),
    light: new MeshStandardMaterial({ name: 'rawls_int_light', color: 0xffffff, emissive: 0xffe6c4, emissiveIntensity: 2.0, roughness: 0.4 }),
    sign: std({ map: sign, emissiveMap: sign, emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.5 }),
  };
  for (const [k, m] of Object.entries(M)) { if (!m.name) m.name = `rawls_int_${k}`; if (k !== 'glass' && k !== 'light' && k !== 'cove') m.userData.interior = true; }
  return M;
}

/** @returns build-result fields: { solids, boxes, interiorBoxes, lights, navOpen, interior } */
export function rawlsInterior() {
  const o = { origin: [0, 0], yaw: 0, baseY: 0, name: 'rawls_interior', surface: 'concrete' };
  const D = createInterior({ ...o, dry: true });
  runPlan(plan(D, true)); // unsliced: colliders now
  const res = D.finish();
  let warmM = null, building = null, mats = null, lastTod = '';
  const interior = {
    // the vault and the end tympana are daylit glazing: white by day, warm at sunset, dark blue at night (rawls.js update())
    tod: () => {
      const t = mats && currentTod(); if (!t || t === lastTod) return; lastTod = t;
      mats.vault.emissive.set(t === 'night' ? 0x182030 : t === 'sunset' ? 0xe6c49c : t === 'overcast' ? 0xdcdcda : 0xf4f2ec);
    },
    anchor: [354, 392], radius: 120, show: 40,
    entrances: [[XW - 0.5, (DZ0 + DZ1) / 2, 1.6]],
    // canvases one per slice, then the materials, while approaching; the build in ~2.5 ms slices, once (re-entry: same promise)
    warm: [...TEXW.map((f) => () => tx(f)), () => { warmM ??= materials(); }],
    build: () => (building ??= (async () => {
      mats = warmM ?? materials();
      const K = createInterior({ ...o, meshOnly: true, materials: mats });
      warmM = null; interior.tod(); await runPlan(plan(K, false), 2.5);
      const { tris } = K.finish();
      K.group.userData.tris = tris;
      K.group.traverse((m) => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = false; } }); // no sun shadow inside (collider-only shell) // the shell shades it
      interior.built = K.group;
      return { group: K.group };
    })()),
  };
  return { solids: res.solids, boxes: res.boxes, interiorBoxes: res.interiorBoxes, lights: res.lights, navOpen: res.navOpen, interior };
}


function* plan(K, dry) {
  const COLK = new Set(['vc', 'vcS', 'fab', 'carp', 'slate', 'wood', 'cream', 'glow']);
  const B = (k) => K.buf(k, COLK.has(k));
  const cc = (k, col) => (COLK.has(k) ? col || W1 : undefined);
  const Q = (k, axis, c, u0, u1, v0, v1, n, col, uvs) => { if (!dry) aq(B(k), axis, c, u0, u1, v0, v1, n, uvs, cc(k, col)); };
  const QN = (k, a, b, c, d, n, col, uvs) => { if (!dry) qn(B(k), a, b, c, d, n, uvs, cc(k, col)); };
  const WR = (k, axis, c, u0, u1, v0, v1, holes, n, col) => { if (!dry) wallRect(B(k), axis, c, u0, u1, v0, v1, holes, n, cc(k, col)); };
  const fx = (x0, y0, z0, x1, y1, z1, k, col) => { if (!dry) K.box(B(k), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, 0, cc(k, col)); };
  const rb = (cx, cy, cz, sx, sy, sz, ry, k, col) => { if (!dry) K.box(B(k), cx, cy, cz, sx, sy, sz, ry, cc(k, col)); };
  const beam = (k, p, q, w, col) => { if (!dry) K.beam(B(k), p, q, w, cc(k, col)); };
  const CY = (k, cx, cz, r, y0, y1, n, col, op) => { if (!dry) cyl(B(k), cx, cz, r, y0, y1, n, cc(k, col), op); };
  const hit = (x0, z0, x1, z1, y0, y1, op = {}) => K.collide(rect(x0, z0, x1, z1), y0, y1, { surface: 'concrete', ...op });
  const hitP = (poly, y0, y1, op = {}) => K.collide(poly, y0, y1, { surface: 'concrete', ...op });
  const hitR = (cx, cz, sx, sz, ry, y0, y1, op = {}) => hitP([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => L(cx, cz, ry, (a * sx) / 2, (b * sz) / 2)), y0, y1, op);
  const fl = { noNav: true };
  const R = rng(33);
  const V = (p, y) => [p[0], y, p[1]];
  /** downlight disc facing down */
  const dl = (x, z, y, r = 0.1) => { if (dry) return; const Lt = B('light'); for (let i = 0; i < 8; i++) { const a1 = (i / 8) * Math.PI * 2, a0 = ((i + 1) / 8) * Math.PI * 2; tn(Lt, [x, y, z], [x + Math.sin(a0) * r, y, z + Math.cos(a0) * r], [x + Math.sin(a1) * r, y, z + Math.cos(a1) * r], [0, -1, 0]); } };
  /** sign-atlas quad on an axis plane */
  const SG = (axis, c, u0, u1, v0, v1, n, px) => Q('sign', axis, c, u0, u1, v0, v1, n, null, TA(...px, axis, n));
  /** sign-atlas quad on the floor, image up = +x */
  const SGY = (x0, z0, x1, z1, y, px) => { if (dry) return; const u0 = px[0] / 2048, u1 = px[2] / 2048, v0 = 1 - px[3] / 1024, v1 = 1 - px[1] / 1024;
    qn(B('sign'), [x0, y, z1], [x0, y, z0], [x1, y, z0], [x1, y, z1], [0, 1, 0], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]); };
  /** sign-atlas quad centred at (cx, cz) on a wall facing n (any direction), read left to right by a viewer facing it */
  const signAt = (cx, cz, n, w, y0, y1, px) => {
    if (dry) return; const rt = [n[1], -n[0]], a = [cx - (rt[0] * w) / 2, cz - (rt[1] * w) / 2], b = [cx + (rt[0] * w) / 2, cz + (rt[1] * w) / 2];
    const u0 = px[0] / 2048, u1 = px[2] / 2048, v0 = 1 - px[3] / 1024, v1 = 1 - px[1] / 1024;
    QN('sign', V(a, y0), V(b, y0), V(b, y1), V(a, y1), [n[0], 0, n[1]], null, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
  };
  // ---- segment frame: u along p -> q, offset o along the wall normal n (2D)
  const seg = (p, q) => { const dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz); return { d: [dx / l, dz / l], l }; };
  const at = (p, d, u, n, o) => [p[0] + d[0] * u + n[0] * o, p[1] + d[1] * u + n[1] * o];
  /** normal of p -> q pointing to the side where isOpen holds */
  const nSide = (p, q, isOpen) => { const { d } = seg(p, q), n = [-d[1], d[0]], m = [(p[0] + q[0]) / 2 + n[0] * 0.3, (p[1] + q[1]) / 2 + n[1] * 0.3]; return isOpen(m) ? n : [-n[0], -n[1]]; };
  /** quad on the wall p -> q: u ua..ub, y va..vb, offset off */
  const PS = (k, p, q, n, ua, ub, va, vb, off, col) => {
    if (dry || ub - ua < 1e-3) return; const { d } = seg(p, q), a = at(p, d, ua, n, off), b = at(p, d, ub, n, off);
    QN(k, V(a, va), V(b, va), V(b, vb), V(a, vb), [n[0], 0, n[1]], col, [[ua, va], [ub, va], [ub, vb], [ua, vb]]);
  };
  /** box on the wall p -> q: u ua..ub, offset o0..o1, y y0..y1 */
  const sbox = (p, q, n, ua, ub, o0, o1, y0, y1, k, col) => {
    if (dry) return; const { d } = seg(p, q), c = at(p, d, (ua + ub) / 2, n, (o0 + o1) / 2);
    rb(c[0], (y0 + y1) / 2, c[1], ub - ua, y1 - y0, Math.abs(o1 - o0), Math.atan2(-d[1], d[0]), k, col);
  };
  const hitS = (p, q, n, ua, ub, o0, o1, y0, y1, op = {}) => { const { d } = seg(p, q); hitP([at(p, d, ua, n, o0), at(p, d, ub, n, o0), at(p, d, ub, n, o1), at(p, d, ua, n, o1)], y0, y1, op); };
  /** a cherry door on the wall p -> q at u: leaf (double: a centre joint), dark steel frame, levers; a plate on its right */
  const doorS = (p, q, n, u, y0, w = 1.0, h = 2.3, px = null, dbl = false) => {
    PS('wood', p, q, n, u - w / 2, u + w / 2, y0, y0 + h, 0.012, DOORW);
    sbox(p, q, n, u - w / 2 - 0.06, u - w / 2, 0, 0.03, y0, y0 + h + 0.06, 'vcS', DST);
    sbox(p, q, n, u + w / 2, u + w / 2 + 0.06, 0, 0.03, y0, y0 + h + 0.06, 'vcS', DST);
    sbox(p, q, n, u - w / 2, u + w / 2, 0, 0.03, y0 + h, y0 + h + 0.06, 'vcS', DST);
    const { d } = seg(p, q);
    const lev = (uu, s) => { const a = at(p, d, uu, n, 0.06), b = at(p, d, uu + s * 0.16, n, 0.06); beam('vcS', V(a, y0 + 1.0), V(b, y0 + 1.0), 0.025, STEEL); };
    if (dbl) { PS('vc', p, q, n, u - 0.008, u + 0.008, y0, y0 + h, 0.016, DST); lev(u - 0.1, -1); lev(u + 0.1, 1); } else lev(u + w / 2 - 0.1, -1);
    if (px) { const rt = [n[1], -n[0]], c = at(p, d, u, n, 0.016), o = w / 2 + 0.36; signAt(c[0] + rt[0] * o, c[1] + rt[1] * o, n, 0.4, y0 + 1.4, y0 + 1.5, px); }
  };
  /** a dark interior window proud of the wall p -> q: pane, green-grey frame, mullions, a cream sill */
  const winS = (p, q, n, ua, ub, y0, y1, nm = 0) => {
    PS('vcS', p, q, n, ua, ub, y0, y1, 0.012, PANE);
    for (const [u0, u1, v0, v1] of [[ua, ub, y0, y0 + 0.06], [ua, ub, y1 - 0.06, y1], [ua, ua + 0.06, y0, y1], [ub - 0.06, ub, y0, y1]]) PS('vcS', p, q, n, u0, u1, v0, v1, 0.02, GFR);
    const m = nm || Math.max(1, Math.round((ub - ua) / 1.3));
    for (let i = 1; i < m; i++) { const u = ua + ((ub - ua) * i) / m; PS('vcS', p, q, n, u - 0.025, u + 0.025, y0, y1, 0.02, GFR); }
    sbox(p, q, n, ua - 0.05, ub + 0.05, 0, 0.08, y0 - 0.05, y0, 'cream', BAND);
  };
  /** floor-1 wall finish: cherry wainscot to 2.6 with a cap rail, cream above to y1, dark joints every 1.2 m */
  const wain = (p, q, n, y1 = LC, joints = true) => {
    const { l } = seg(p, q);
    PS('wood', p, q, n, 0, l, FY, 2.6, 0.004, CHERRY); PS('cream', p, q, n, 0, l, 2.6, y1, 0.004, BAND);
    sbox(p, q, n, 0, l, 0, 0.04, 2.6, 2.64, 'wood', CHERRY);
    if (joints) for (let u = 1.2; u < l - 0.2; u += 1.2) PS('vc', p, q, n, u - 0.01, u + 0.01, FY, 2.6, 0.007, DST);
  };
  /** a glazed door leaf standing open from its hinge (hx, hz) along (dx, dz) */
  const leaf = (hx, hz, dx, dz, len, y0 = FY, h = DH - 0.06) => {
    const a = [hx, hz], b = [hx + dx * len, hz + dz * len], n = [-dz, dx];
    PS('glass', a, b, n, 0.07, len - 0.07, y0 + 0.12, y0 + h - 0.1, 0);
    sbox(a, b, n, 0, 0.07, -0.03, 0.03, y0, y0 + h, 'vcS', GFR); sbox(a, b, n, len - 0.07, len, -0.03, 0.03, y0, y0 + h, 'vcS', GFR);
    sbox(a, b, n, 0.07, len - 0.07, -0.03, 0.03, y0, y0 + 0.12, 'vcS', GFR); sbox(a, b, n, 0.07, len - 0.07, -0.03, 0.03, y0 + h - 0.1, y0 + h, 'vcS', GFR);
    sbox(a, b, n, 0.15, len - 0.2, 0.05, 0.08, y0 + 0.95, y0 + 1.0, 'vcS', STEEL);
    hitS(a, b, n, 0, len, -0.04, 0.04, y0, y0 + h);
  };
  /** balcony edge along pts: cream fascia, the cove strip under the soffit, frameless glass guard with a cherry rail
   * (mode 'col': with a collider; 'vis': none, unreached floors; 'roof': fascia + cove only) */
  const guard = (pts, y, mode, isVoid) => {
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1], { d, l } = seg(a, b), n = nSide(a, b, isVoid);
      PS('cream', a, b, n, 0, l, y - ST, mode === 'roof' ? y : y + 0.08, 0, FASC);
      if (!dry) { const yy = y - ST - 0.006, k0 = at(a, d, 0, n, -0.42), k1 = at(a, d, l, n, -0.42), k2 = at(a, d, l, n, -0.32), k3 = at(a, d, 0, n, -0.32);
        QN('cove', V(k0, yy), V(k1, yy), V(k2, yy), V(k3, yy), [0, -1, 0]); }
      if (mode === 'roof') continue;
      PS('glass', a, b, n, 0, l, y + 0.08, y + 1.0, -0.06);
      beam('wood', V(at(a, d, 0, n, -0.06), y + 1.04), V(at(a, d, l, n, -0.06), y + 1.04), 0.08, CHERRY);
      if (mode === 'col') hitS(a, b, n, 0, l, -0.12, 0, y, y + 1.08);
    }
  };
  /** horizontal fill of a polygon (with holes) at y, facing ny; world-xz uvs */
  const fillP = (k, ring, holes, y, ny, col) => {
    if (dry) return;
    const pts = [ring, ...holes].flat(), Bk = B(k), c = cc(k, col);
    const tri = ShapeUtils.triangulateShape(ring.map(([x, z]) => new Vector2(x, z)), holes.map((h) => h.map(([x, z]) => new Vector2(x, z))));
    for (const [i, j, m] of tri) tn(Bk, V(pts[i], y), V(pts[j], y), V(pts[m], y), [0, ny, 0], c);
  };
  /** intervals minus the pilasters' widths (pieces under 0.8 m dropped) */
  const cutPX = (ws) => ws.flatMap(([a, b]) => {
    let out = [[a, b]];
    for (const x of PX) out = out.flatMap(([u, v]) => (x + 0.4 <= u || x - 0.4 >= v ? [[u, v]] : [[u, x - 0.4], [x + 0.4, v]]));
    return out.filter(([u, v]) => v - u >= 0.8);
  });

  // camera boxes (render.js interior env probe, captured at a box's centre; air as outdoors)
  if (dry) {
    K.interior({ x0: XD, z0: AZ0, x1: AX1, z1: AZ1 }, FY - 0.2, RF, { fog: 1.0 }); // atrium
    K.interior({ x0: XD, z0: LZ0, x1: LX1, z1: AZ0 }, FY - 0.2, LC, { fog: 1.0 }); // strip
  }
  const notC = (p) => !inPoly(p, CB);
  const V2c = V2.map(([x, z]) => [x < 337.61 ? 337.63 : x, z]); // the ceiling's hole off the outline

  // ---------------------------------------------------------------- floor 1: floors, ceiling, the block and the lift
  fillP('slate', O1, [CB, EL], FY, 1, SLATE);
  Q('slate', 'y', FY, XW, XD, DZ0, DZ1, 1, SLATED);
  Q('vc', 'y', FY + 0.006, XD + 0.15, XD + 2.4, DZ0 + 0.5, DZ1 - 0.5, 1, MAT);
  SGY(338.6, 381.55, 340.6, 383.55, FY + 0.004, S.seal);
  hitP(O1, -0.5, FY, fl);
  hit(XW, DZ0, XD, DZ1, -0.5, FY, fl);
  fillP('cream', O1, [CB, EL, V2c], LC, -1, BAND);
  hitP(CB, 0, LV[0]); // the classroom block (1057 / 1071 / 1055): closed
  hitP(EL, 0, LC);
  yield;

  // ---------------------------------------------------------------- the vestibule (Grant St door) and the strip's window wall
  // north wall: the two State St storefronts and the strip's six big ones (rawls.js veils their parallax glass while this
  // shows): cream reveals, sill, clear glass with the dark green frame's mullion and transom (store(): mull 0.5, tran 0.76)
  { const OPEN = [[333.4, 336.2], [337.2, 339.8], ...Array.from({ length: 6 }, (_, k) => [342.6 + 5.75 * k - 1.95, 342.6 + 5.75 * k + 1.95])];
    WR('cream', 'z', LZ0, XD, LX1, FY, LC, OPEN.map(([a, b]) => [a, WY0, b, WY1]), 1);
    for (const [a, b] of OPEN) {
      Q('cream', 'x', a, ZG, LZ0, WY0, WY1, 1); Q('cream', 'x', b, ZG, LZ0, WY0, WY1, -1); Q('cream', 'y', WY1, a, b, ZG, LZ0, -1);
      fx(a - 0.05, WY0 - 0.04, ZG, b + 0.05, WY0, LZ0 + 0.06, 'cream', BAND);
      Q('glass', 'z', ZG, a, b, WY0, WY1, 1);
      const z = ZG + 0.012, m = (a + b) / 2, yt = WY0 + 0.76 * (WY1 - WY0);
      for (const [u0, u1, v0, v1] of [[a, b, WY0, WY0 + 0.07], [a, b, WY1 - 0.07, WY1], [a, a + 0.07, WY0, WY1], [b - 0.07, b, WY0, WY1], [m - 0.04, m + 0.04, WY0, WY1], [a, b, yt - 0.04, yt + 0.04]]) Q('vcS', 'z', z, u0, u1, v0, v1, 1, GFR);
    }
    hit(XD, LZ0 - 0.2, LX1, LZ0, 0, LC);
    // benches on the piers between the storefronts
    for (const x of [345.475, 356.975, 368.475]) { fx(x - 0.8, FY, LZ0 + 0.1, x + 0.8, FY + 0.45, LZ0 + 0.6, 'wood', CHERRY); fx(x - 0.75, FY, LZ0 + 0.15, x + 0.75, FY + 0.06, LZ0 + 0.55, 'vcS', DST); hit(x - 0.8, LZ0 + 0.1, x + 0.8, LZ0 + 0.6, FY, FY + 0.45); }
  }
  // west (door) wall: sidelights, transom, the double door's leaves swung in against the jambs (rawls.js veils its dark door glass)
  WR('cream', 'x', XD + 0.008, LZ0, 385.1, FY, LC, [[DZ0, FY, DZ1, 3.4]], 1); // proud of the shell's stone over the door (x XD)
  { const xg = XD + 0.012;
    for (const [a, b] of [[DZ0, DZ0 + 1], [DZ1 - 1, DZ1]]) { Q('glass', 'x', xg, a, b, FY + 0.1, DH, 1); fx(XD, FY, a, XD + 0.06, FY + 0.1, b, 'vcS', GFR); hit(XW, a, XD + 0.04, b, 0, DH); }
    Q('glass', 'x', xg, DZ0, DZ1, DH + 0.1, 3.3, 1);
    for (const z of [DZ0, DZ0 + 1, DZ1 - 1, DZ1]) fx(XD, FY, z - 0.05, XD + 0.07, 3.4, z + 0.05, 'vcS', GFR);
    for (const [y0, y1] of [[DH, DH + 0.1], [3.3, 3.4]]) fx(XD, y0, DZ0, XD + 0.07, y1, DZ1, 'vcS', GFR);
    for (const [z, s] of [[DZ0 + 1.05, 1], [DZ1 - 1.05, -1]]) {
      const x0 = XD + 0.04, x1 = XD + 0.96;
      for (const [a, b, y0, y1] of [[x0, x1, FY, FY + 0.12], [x0, x1, DH - 0.1, DH], [x0, x0 + 0.08, FY, DH], [x1 - 0.08, x1, FY, DH]]) fx(a, y0, z - 0.03, b, y1, z + 0.03, 'vcS', GFR);
      Q('glass', 'z', z, x0 + 0.08, x1 - 0.08, FY + 0.12, DH - 0.1, s);
      fx(x0 + 0.15, FY + 0.95, z + s * 0.05, x1 - 0.2, FY + 1.0, z + s * 0.09, 'vcS', STEEL);
      hit(x0, z - 0.05, x1, z + 0.05, FY, DH);
    }
    SG('x', XD + 0.014, 381.75, 382.25, 3.5, 3.75, 1, S.exit);
  }
  // south wall (z 385.1): cherry panels with dark reveals, the school's name band, the building plaque, the directory
  Q('wood', 'z', 385.1, XD, 337.0, FY, LC, -1, CHERRY);
  for (let x = XD + 1.2; x < 337.0 - 0.2; x += 1.2) Q('vc', 'z', 385.1 - 0.003, x - 0.012, x + 0.012, FY, LC, -1, DST);
  Q('vc', 'z', 385.1 - 0.003, XD, 337.0, 2.9, 2.924, -1, DST);
  SG('z', 385.1 - 0.006, 332.6, 336.6, 3.42, 3.67, -1, S.ksm);
  SG('z', 385.1 - 0.006, 333.0, 334.2, 1.35, 1.95, -1, S.plaq);
  SG('z', 385.1 - 0.006, 335.2, 336.05, 1.15, 2.0, -1, S.dir);
  Q('cream', 'x', 337.0, 385.1, 386.0, FY, LC, 1, BAND);
  // east: the glass screen to the strip (x 337.0): fixed panes, a doorway with a transom, four leaves standing open
  { const x = 337.0;
    for (const [a, b] of [[LZ0, 381.0], [384.1, 385.1]]) { Q('glass', 'x', x, a, b, FY + 0.1, LC - 0.1, 1); for (const z of [a, b]) fx(x - 0.04, FY, z - 0.04, x + 0.04, LC, z + 0.04, 'vcS', GFR); hit(x - 0.05, a, x + 0.05, b, 0, LC); }
    Q('glass', 'x', x, 381.0, 384.1, DH + 0.1, LC - 0.1, 1);
    for (const [y0, y1] of [[FY, FY + 0.1], [DH, DH + 0.1], [LC - 0.1, LC]]) fx(x - 0.04, y0, LZ0, x + 0.04, y1, 385.1, 'vcS', GFR);
    hit(x - 0.05, 381.0, x + 0.05, 384.1, DH, LC, fl);
    for (const z of [381.03, 382.52, 382.58, 384.07]) leaf(x, z, 1, 0, 0.75);
  }
  for (const [x, z] of [[334.0, 380.6], [335.6, 383.5]]) dl(x, z, LC - 0.005);
  yield;

  // ---------------------------------------------------------------- the strip's south side: the partition to the lobby (z 386.1),
  // the lift, the strip's east end and the east corridor
  { const Z0 = 386.0, Z1 = 386.2;
    // west part 337.0..342.97, a wide doorway 338.14..342.97 (four glazed leaves open into the lobby)
    for (const [z, n, x0] of [[Z0, -1, 337.0], [Z1, 1, 337.6]]) {
      WR('wood', 'z', z, x0, 342.97, FY, 2.6, [[338.14, FY, 342.97, DH]], n, CHERRY);
      WR('cream', 'z', z, x0, 342.97, 2.6, LC, [[338.14, FY, 342.97, DH]], n, BAND);
      fx(x0, 2.6, Math.min(z, z + n * 0.04), 338.14, 2.64, Math.max(z, z + n * 0.04), 'wood', CHERRY);
    }
    Q('cream', 'x', 338.14, Z0, Z1, FY, DH, 1); Q('cream', 'y', DH, 338.14, 342.97, Z0, Z1, -1);
    hit(337.0, Z0, 338.14, Z1, 0, LC); hit(338.14, Z0, 342.97, Z1, DH, LC, fl);
    for (const x of [338.17, 340.52, 340.62, 342.94]) leaf(x, Z1, 0, 1, 1.15);
    SG('z', Z0 - 0.01, 340.15, 340.95, 3.2, 3.6, -1, S.clock);
    // east part 346.63..351.5: a closed door, a glazed light
    for (const [z, n] of [[Z0, -1], [Z1, 1]]) {
      WR('wood', 'z', z, 346.63, 351.5, FY, 2.6, [[350.2, 0.1, 351.5, DH]], n, CHERRY);
      WR('cream', 'z', z, 346.63, 351.5, 2.6, LC, [[350.2, 0.1, 351.5, DH]], n, BAND);
      doorS([346.63, z], [351.5, z], [0, n], 0.57, FY, 1.0, 2.3);
    }
    Q('glass', 'z', 386.1, 350.2, 351.5, 0.1, DH, 1);
    for (const [a, b, y0, y1] of [[350.2, 351.5, 0.04, 0.1], [350.2, 351.5, DH, DH + 0.06], [350.16, 350.22, 0.04, DH + 0.06]]) fx(a, y0, Z0 - 0.02, b, y1, Z1 + 0.02, 'vcS', GFR);
    hit(346.63, Z0, 351.55, Z1, 0, LC);
    SG('z', Z0 - 0.01, 347.9, 349.9, 1.0, 2.0, -1, S.donor);
    SG('z', Z1 + 0.01, 348.6, 349.4, 1.2, 2.0, 1, S.post);
  }
  // the lift: cherry wainscot, steel doors to the strip, the markets screen to the lobby
  { const e = EL; for (let i = 0; i < 4; i++) { const p = e[i], q = e[(i + 1) % 4]; wain(p, q, nSide(p, q, (m) => !inPoly(m, EL)), LC, false); }
    fx(344.1, FY, 384.61 - 0.03, 345.5, 2.2, 384.61, 'vcS', STEEL); fx(344.79, FY, 384.61 - 0.035, 344.81, 2.2, 384.61, 'vc', DST);
    for (const [a, b, y0, y1] of [[344.0, 344.1, FY, 2.3], [345.5, 345.6, FY, 2.3], [344.0, 345.6, 2.2, 2.3]]) fx(a, y0, 384.61 - 0.04, b, y1, 384.61, 'vcS', DST);
    fx(343.74, 1.24, 387.07, 345.86, 2.36, 387.13, 'vc', DST); SG('z', 387.132, 343.8, 345.8, 1.3, 2.3, 1, S.scr);
  }
  // the strip's east end (x 374.6) and the step to the east corridor (z 385.8 at x 374.6..376.6)
  wain([LX1, LZ0], [LX1, AZ0], [-1, 0]); doorS([LX1, LZ0], [LX1, AZ0], [-1, 0], 381.8 - LZ0, FY, 1.8, 2.3, null, true);
  wain([LX1, AZ0], [AX1, AZ0], [0, 1], LC, false);
  wain([AX1, AZ0], SBA, [-1, 0]); doorS([AX1, AZ0], SBA, [-1, 0], 388.0 - AZ0, FY, 1.8, 2.3, null, true);
  // planter at the strip's east end
  const planter = (x, z, y = FY) => { CY('vc', x, z, 0.32, y, y + 0.55, 12, POT); for (let k = 0; k < 5; k++) rb(x + (R() - 0.5) * 0.3, y + 0.95 + R() * 0.3, z + (R() - 0.5) * 0.3, 0.45, 0.6, 0.45, R() * 3, 'fab', PLANT); hitP(ring(x, z, 0.34), y, y + 0.55); };
  planter(373.6, 380.0);
  yield;

  // ---------------------------------------------------------------- the classroom block's walls (wainscot), its doors
  { const findSeg = (p) => CB.findIndex((c) => Math.abs(c[0] - p[0]) < 1e-6 && Math.abs(c[1] - p[1]) < 1e-6);
    const doors = new Map([[findSeg([355.5, 396.3]), [0.5, '1057']], [findSeg([372.47, 391.27]), [0.159, '1071']], [findSeg([351.62, 397.65]), [0.5, '1055']]]);
    const shows = new Set([2, 5, 8]); // display panes on the lobby's curved wall
    for (let i = 0; i < CB.length; i++) {
      const p = CB[i], q = CB[(i + 1) % CB.length], { l } = seg(p, q);
      if (l < 0.05) continue;
      const n = nSide(p, q, notC);
      wain(p, q, n, LC, l > 2);
      if (doors.has(i)) { const [t, num] = doors.get(i); doorS(p, q, n, t * l, FY, 1.8, 2.3, plate(num), true); }
      if (shows.has(i) && l > 0.9) winS(p, q, n, 0.12, l - 0.12, 0.9, 2.2, 1);
    }
  }
  yield;

  // ---------------------------------------------------------------- the lobby: west wall, south wall to the ring corridor
  { const p = [337.6, 386.2], q = [337.6, 397.7], n = [1, 0];
    wain(p, q, n);
    winS(p, q, n, 0.1, 1.8, 0.9, 2.4);
    doorS(p, q, n, 394.4 - 386.2, FY, 1.0, 2.05, plate('1011'));
  }
  for (const [z, n] of [[397.7, -1], [397.8, 1]]) {
    WR('wood', 'z', z, 337.6, 348.46, FY, 2.6, [[344.4, FY, 348.4, DH]], n, CHERRY);
    WR('cream', 'z', z, 337.6, 348.46, 2.6, LC, [[344.4, FY, 348.4, DH]], n, BAND);
    fx(337.6, 2.6, Math.min(z, z + n * 0.04), 344.4, 2.64, Math.max(z, z + n * 0.04), 'wood', CHERRY);
  }
  Q('cream', 'x', 344.4, 397.7, 397.8, FY, DH, 1); Q('cream', 'y', DH, 344.4, 348.4, 397.7, 397.8, -1);
  hit(337.6, 397.7, 344.4, 397.8, 0, LC); hit(344.4, 397.7, 348.46, 397.8, DH, LC, fl);
  for (const x of [344.43, 346.37, 346.43, 348.37]) leaf(x, 397.8, 0, 1, 0.95);
  planter(347.6, 395.0);
  // the ring corridor's outer walls: the west end (x 337.6), the south wall (z 401.9), the jog, the diagonal
  wain([337.6, 397.8], [337.6, AZ1], [1, 0]); doorS([337.6, 397.8], [337.6, AZ1], [1, 0], 399.9 - 397.8, FY, 1.8, 2.3, null, true);
  wain([337.6, AZ1], SBJ, [0, -1]); doorS([337.6, AZ1], SBJ, [0, -1], 343.0 - 337.6, FY, 1.8, 2.3, null, true);
  wain(SBB, SBJ, [-1, 0], LC, false);
  wain(SBA, SBB, NSB);
  doorS(SBA, SBB, NSB, uSB(362.1), FY, 1.0, 2.3, plate('1066')); doorS(SBA, SBB, NSB, uSB(369.2), FY, 1.0, 2.3);
  // ceiling downlights (a 2.4 m grid clear of the block, the lift and the stair void)
  for (let x = 333.4; x < LX1; x += 2.4) for (let z = 380.0; z < AZ1; z += 2.3) {
    const p = [x, z]; if (inPoly(p, O1) && !inPoly(p, CB) && !inPoly(p, EL) && !inPoly(p, V2) && x > 337.4) dl(x, z, LC - 0.005);
  }
  yield;

  // ---------------------------------------------------------------- stair 1S04 / 2S04: flight 1 north -> south along the west wall,
  // the landing (door 1011 under it), flight 2 west -> east along the south wall to the floor-2 deck
  { const RH1 = (2.43 - FY) / 16, RH2 = (LV[0] - 2.43) / 16, YL = 2.43;
    for (let k = 1; k <= 15; k++) {
      const z0 = 389.19 + 0.3 * (k - 1), z1 = z0 + 0.3, top = FY + k * RH1;
      Q('carp', 'y', top, 337.6, 340.2, z0, z1, 1, CARPD);
      Q('carp', 'z', z0, 337.6, 340.2, top - RH1, top, -1, RISER);
      fx(337.6, top - 0.012, z0 - 0.006, 340.2, top + 0.004, z0 + 0.05, 'vcS', STEEL);
      Q('wood', 'x', 340.2, z0, z1, FY, top, 1, CHERRY);
      hit(337.6, z0, 340.2, z1, 0, top, fl);
      hit(340.14, z0, 340.2, z1, top, top + 1.0);
    }
    Q('carp', 'z', 393.69, 337.6, 340.2, YL - RH1, YL, -1, RISER);
    Q('carp', 'y', YL, 337.6, 340.2, 393.69, 395.3, 1, CARPD); Q('carp', 'y', YL, 337.6, 339.8, 395.3, 397.65, 1, CARPD);
    Q('cream', 'y', YL - 0.25, 337.6, 340.2, 393.69, 395.3, -1, BAND); Q('cream', 'y', YL - 0.25, 337.6, 339.8, 395.3, 397.65, -1, BAND);
    Q('wood', 'x', 340.2, 393.69, 395.3, YL - 0.25, YL, 1, CHERRY); Q('wood', 'z', 393.69, 337.6, 340.2, YL - 0.25, YL - RH1, -1, CHERRY);
    hit(337.6, 393.69, 340.2, 395.3, YL - 0.25, YL, fl); hit(337.6, 395.3, 339.8, 397.65, YL - 0.25, YL, fl);
    hit(340.14, 393.69, 340.2, 395.3, YL, YL + 1.05);
    for (let k = 1; k <= 15; k++) {
      const x0 = 339.8 + 0.3 * (k - 1), x1 = x0 + 0.3, top = YL + k * RH2;
      Q('carp', 'y', top, x0, x1, 395.3, 397.65, 1, CARPD);
      Q('carp', 'x', x0, 395.3, 397.65, top - RH2, top, -1, RISER);
      fx(x0 - 0.006, top - 0.012, 395.3, x0 + 0.05, top + 0.004, 397.65, 'vcS', STEEL);
      Q('wood', 'z', 395.3, x0, x1, FY, top, -1, CHERRY);
      hit(x0, 395.3, x1, 397.65, 0, top, fl);
      if (x0 >= 340.19) hit(x0, 395.3, x1, 395.36, top, top + 1.0);
    }
    Q('carp', 'x', 344.3, 395.3, 397.65, LV[0] - RH2, LV[0], -1, RISER);
    // guards: sloped glass on flight 1's east side, round the landing, along flight 2's north side; steel rails
    const g1 = (a, b) => QN('glass', [340.17, a[1] - 0.12, a[0]], [340.17, b[1] - 0.12, b[0]], [340.17, b[1] + 0.92, b[0]], [340.17, a[1] + 0.92, a[0]], [1, 0, 0]);
    g1([389.19, FY + RH1], [393.69, YL]); g1([393.69, YL], [395.33, YL]);
    QN('glass', [340.2, YL - 0.12, 395.33], [344.3, LV[0] - 0.12, 395.33], [344.3, LV[0] + 0.92, 395.33], [340.2, YL + 0.92, 395.33], [0, 0, -1]);
    beam('vcS', [340.17, FY + RH1 + 0.96, 389.19], [340.17, YL + 0.96, 393.69], 0.05, STEEL); beam('vcS', [340.17, YL + 0.96, 393.69], [340.17, YL + 0.96, 395.33], 0.05, STEEL);
    beam('vcS', [340.17, YL + 0.96, 395.33], [344.3, LV[0] + 0.96, 395.33], 0.05, STEEL);
    beam('vcS', [337.67, FY + RH1 + 0.9, 389.19], [337.67, YL + 0.9, 393.69], 0.045, STEEL);
    beam('vcS', [339.8, YL + 0.9, 397.62], [344.3, LV[0] + 0.9, 397.62], 0.045, STEEL);
  }
  yield;

  // ---------------------------------------------------------------- floor 2: the deck (carpet over the lobby, void V2), the walls'
  // solids, the commons' north wall, reception, the offices north of stair 2S05
  fillP('carp', R2, [V2], LV[0], 1, CARP);
  hit(XD, 387.04, 349, 389.17, LC, LV[0], fl); hit(XD, 389.17, 337.6, AZ1, LC, LV[0], fl); hit(337.6, 397.79, 344.29, AZ1, LC, LV[0], fl);
  hitP([[344.29, AZ1], [344.29, 395.3], [346.11, 395.3], [346.11, 389.17], [349, 389.17], [349, 388.64], [352.88, 388.64], [354.38, 393.53], [348.39, 395.35], [349.0, 397.38], [AX1, 388.94], SBA, SBB, SBJ], LC, LV[0], fl);
  hit(XD, AZ0, AX1, 387.04, LC, 24); // behind the floor-2 north wall (the strip's ceiling void)
  hit(349, 387.04, AX1, 388.64, LC, 8.32); hitP(Q1, LC, 8.32); hitP(Q3, LC, 8.32);
  hitP([SBB, SBA, [AX1, AZ1], SBJ], 0, 24); // south of the diagonal
  hit(XD, 387.04, AX1, ZN3, 8.32, 24);
  hit(XD, 385.1, 337.0, AZ1, 0, LC); hit(337.0, 386.1, 337.6, AZ1, 0, LC); // the west commons (outside the carve)
  guard([[344.29, 397.79], [337.6, 397.79], [337.6, 389.17], [346.11, 389.17], [346.11, 395.3], [344.29, 395.3]], LV[0], 'col', (m) => inPoly(m, V2));
  { const p = [XD, 387.04], q = [349, 387.04], n = [0, 1], y = LV[0], u = (x) => x - XD;
    PS('cream', p, q, n, 0, 349 - XD, y, 8.32, 0); PS('glow', p, q, n, 0, 349 - XD, 7.52, 8.32, 0.004, WARM); PS('vc', p, q, n, 0, 349 - XD, y, y + 0.1, 0.006, DST);
    for (const x of [336.7, 342.85]) fx(x - 0.28, y, 387.04, x + 0.28, 8.32, 387.16, 'vc', PIL);
    doorS(p, q, n, u(334.9), y, 2.0, 2.3, plate('2021'), true);
    fx(343.3, y, 387.04, 344.7, y + 2.2, 387.07, 'vcS', STEEL); fx(343.99, y, 387.07, 344.01, y + 2.2, 387.075, 'vc', DST);
    for (const [a, b, y0, y1] of [[343.2, 343.3, y, y + 2.3], [344.7, 344.8, y, y + 2.3], [343.2, 344.8, y + 2.2, y + 2.3]]) fx(a, y0, 387.04, b, y1, 387.08, 'vcS', DST);
    winS(p, q, n, u(345.4), u(348.8), y + 0.9, y + 2.5);
    fx(338.34, 5.94, 387.04, 340.46, 7.06, 387.1, 'vc', DST); SG('z', 387.102, 338.4, 340.4, 6.0, 7.0, 1, S.scr);
    SG('z', 387.05, 341.3, 342.1, 5.9, 6.7, 1, S.post2);
    // reception (x 349..376.6, z 387.04..388.64): its west face and its glazed front
    const r0 = [349, 387.04], r1 = [349, 388.64], r2 = [352.88, 388.64];
    PS('cream', r0, r1, [-1, 0], 0, 1.6, y, 8.32, 0); PS('glow', r0, r1, [-1, 0], 0, 1.6, 7.52, 8.32, 0.004, WARM);
    PS('cream', r1, r2, [0, 1], 0, 3.88, y, 8.32, 0); PS('glow', r1, r2, [0, 1], 0, 3.88, 7.52, 8.32, 0.004, WARM);
    winS(r1, r2, [0, 1], 0.3, 3.6, y + 0.9, y + 2.5);
    fx(349.4, y, 388.64, 352.4, y + 1.05, 389.2, 'wood', CHERRY); fx(349.35, y + 1.05, 388.64, 352.45, y + 1.09, 389.26, 'vc', CAFE); hit(349.4, 388.64, 352.4, 389.2, y, y + 1.09);
    // Q1's west face (door 2059F); Q3's face on the corridor (2059, a second door); Q3's end by the stair top
    const qa = [352.88, 388.64], qb = [354.38, 393.53], nq = nSide(qa, qb, (m) => !inPoly(m, Q1)), lq = seg(qa, qb).l;
    PS('cream', qa, qb, nq, 0, lq, y, 8.32, 0); PS('glow', qa, qb, nq, 0, lq, 7.52, 8.32, 0.004, WARM); PS('vc', qa, qb, nq, 0, lq, y, y + 0.1, 0.006, DST);
    doorS(qa, qb, nq, lq / 2, y, 1.0, 2.3, plate('2059F'));
    const ta = [360.4, 393.89], tb = [AX1, 388.94], nt = nSide(ta, tb, (m) => !inPoly(m, Q3)), lt3 = seg(ta, tb).l, ut = (x) => ((x - 360.4) / (AX1 - 360.4)) * lt3;
    PS('cream', ta, tb, nt, 0, lt3, y, 8.32, 0); PS('glow', ta, tb, nt, 0, lt3, 7.52, 8.32, 0.004, WARM); PS('vc', ta, tb, nt, 0, lt3, y, y + 0.1, 0.006, DST);
    doorS(ta, tb, nt, ut(368.75), y, 1.0, 2.3, plate('2059')); doorS(ta, tb, nt, ut(375.3), y, 1.0, 2.3);
    Q('wood', 'x', 360.4, 391.7, 393.89, y, 8.32, -1, CHERRY);
    // the commons' east end door (x 376.6) and the TV on the west end wall
    doorS([AX1, 388.64], SBA, [-1, 0], 390.8 - 388.64, y, 1.8, 2.3, null, true);
    fx(XD, 6.14, 393.94, XD + 0.06, 7.26, 396.06, 'vc', DST); SG('x', XD + 0.062, 394.0, 396.0, 6.2, 7.2, 1, S.tv);
  }
  yield;

  // ---------------------------------------------------------------- stair 2S05: floor 2 -> landing -> floor 3, rising east beside
  // the slatted cherry wall of Q1 (rf02479ad, r98c63a73); carpet treads, steel nosings, glass guards, cherry stringers
  { const T = [];
    for (let k = 1; k <= 14; k++) T.push([0.33 * (k - 1), 0.33 * k, LV[0] + k * SRH]);
    const YL2 = LV[0] + 15 * SRH; T.push([4.62, 7.54, YL2]);
    for (let k = 1; k <= 14; k++) T.push([7.54 + 0.33 * (k - 1), 7.54 + 0.33 * k, YL2 + k * SRH]);
    const nS = [SN[0], 0, SN[1]], nN = [-SN[0], 0, -SN[1]], nB = [-SU[0], 0, -SU[1]], QW = 6.26; // Q1's wall begins at s 6.26 (north side)
    let prev = LV[0];
    for (const [s0, s1, top] of T) {
      const a = sp(s0, -SHW), b = sp(s1, -SHW), c = sp(s1, SHW), d = sp(s0, SHW);
      QN('carp', V(a, top), V(b, top), V(c, top), V(d, top), [0, 1, 0], CARPD, [a, b, c, d]);
      QN('carp', V(a, prev), V(d, prev), V(d, top), V(a, top), nB, RISER, [[0, prev], [2.1, prev], [2.1, top], [0, top]]);
      const nz = sp(s0 + 0.022, 0); rb(nz[0], top - 0.004, nz[1], 0.056, 0.016, 2 * SHW, SRY, 'vcS', STEEL);
      QN('wood', V(d, LV[0]), V(c, LV[0]), V(c, top), V(d, top), nS, CHERRY, [[s0, LV[0]], [s1, LV[0]], [s1, top], [s0, top]]);
      if (s0 < QW) { const b2 = sp(Math.min(s1, QW), -SHW); QN('wood', V(a, LV[0]), V(b2, LV[0]), V(b2, top), V(a, top), nN, CHERRY, [[s0, LV[0]], [s1, LV[0]], [s1, top], [s0, top]]); }
      const m = sp((s0 + s1) / 2, 0); hitR(m[0], m[1], s1 - s0, 2 * SHW, SRY, LC, top, fl);
      prev = top;
    }
    { const a = sp(SEND, -SHW), d = sp(SEND, SHW); QN('carp', V(a, prev), V(d, prev), V(d, LV[1]), V(a, LV[1]), nB, RISER); }
    // side prisms: the stair's sides, also the floor-3 deck's guard beside it
    for (const [t0, t1] of [[SHW, SHW + 0.1], [-SHW - 0.1, -SHW]]) hitP([sp(0, t0), sp(SEND, t0), sp(SEND, t1), sp(0, t1)], LC, 9.9);
    // glass guards: lower flight, landing, upper flight (south side all; north side to Q1's wall)
    const runs = [[0, 4.62, LV[0] + SRH, YL2], [4.62, 7.54, YL2, YL2], [7.54, SEND, YL2 + SRH, LV[1]]];
    for (const [t, nn] of [[SHW - 0.03, nS], [-SHW + 0.03, nN]]) for (const [s0, s1, y0, y1] of runs) {
      const e1 = t < 0 ? Math.min(s1, QW) : s1; if (e1 <= s0) continue;
      const ye = y0 + ((y1 - y0) * (e1 - s0)) / (s1 - s0), a = sp(s0, t), b = sp(e1, t);
      QN('glass', V(a, y0 - 0.12), V(b, ye - 0.12), V(b, ye + 0.92), V(a, y0 + 0.92), nn);
      beam('vcS', V(a, y0 + 0.96), V(b, ye + 0.96), 0.05, STEEL);
    }
    // Q1's south face: slatted cherry (grooves every 0.15 m) with a steel wall rail
    const qa = [354.38, 393.53], qb = [360.4, 391.7], lq = seg(qa, qb).l, nq = [SN[0], SN[1]];
    PS('wood', qa, qb, nq, 0, lq, LV[0], 8.32, 0, CHERRY);
    for (let u = 0.15; u < lq - 0.05; u += 0.15) PS('vc', qa, qb, nq, u - 0.012, u + 0.012, LV[0], 8.32, 0.003, GROOVE);
    { const r0 = sp(QW, -SHW + 0.07), r1 = sp(7.54, -SHW + 0.07), r2 = sp(SEND, -SHW + 0.07);
      beam('vcS', V(r0, YL2 + 0.9), V(r1, YL2 + 0.9), 0.045, STEEL); beam('vcS', V(r1, YL2 + 0.9), V(r2, LV[1] + 0.9), 0.045, STEEL); }
  }
  yield;

  // ---------------------------------------------------------------- floor 3: the floor-2 ceiling (warm soffit) round the void O3,
  // the balcony deck D3 with its guard, floors 4 / 5 and the roof slab round their voids
  fillP('glow', P8, [O3], 8.32, -1, WARM);
  fillP('carp', D3, [], LV[1], 1, CARPD);
  hitP(D3, 8.32, LV[1], fl);
  guard([[337.25, ZN3], ...FA, SS1], LV[1], 'col', (m) => inPoly(m, O3));
  guard([SN1, [354.38, 393.53], [353.0, ZN3]], LV[1], 'col', (m) => inPoly(m, O3));
  for (let x = 333.4; x < AX1; x += 2.6) for (let z = 389.8; z < AZ1; z += 2.6) { const p = [x, z]; if (inPoly(p, P8) && !inPoly(p, O3) && (z > 389.4 || x < 349)) dl(x, z, 8.32 - 0.005, 0.09); }
  yield;
  const out4 = (m) => !inPoly(m, D4);
  for (const y of [LV[2], LV[3], RF]) {
    fillP('glow', D4, [], y - ST, -1, WARM);
    hitP(D4, y - ST, y, { noNav: true });
    for (const e of E4) guard(e, y, y === RF ? 'roof' : 'vis', out4);
    yield;
  }

  // ---------------------------------------------------------------- the north wall above floor 2 (z 388.92): cream, a warm cove
  // band under each soffit, blue-grey pilasters, interior windows and doors; a light strip over the roof slab
  { const p = [XD, ZN3], q = [AX1, ZN3], n = [0, 1], u = (x) => x - XD, l = AX1 - XD, top = yV(ZN3) + 0.02;
    PS('cream', p, q, n, 0, l, 8.32, top, 0);
    for (const y of [12.24, 16.16, 20.08]) PS('glow', p, q, n, 0, l, y - 0.8, y, 0.004, WARM);
    for (const y of [LV[1], LV[2], LV[3]]) PS('vc', p, q, n, 0, l, y, y + 0.1, 0.006, DST);
    for (const x of PX) fx(x - 0.28, LV[1], ZN3, x + 0.28, 20.08, ZN3 + 0.12, 'vc', PIL);
    const y3 = LV[1];
    for (const [a, b] of cutPX([[337.6, 341.6], [342.6, 346.0], [347.0, 352.6]])) winS(p, q, n, u(a), u(b), y3 + 0.9, y3 + 2.5);
    winS(p, q, n, u(355.5), u(361.0), y3 + 0.02, y3 + 2.5, 5); // a glazed office front
    doorS(p, q, n, u(362.2), y3, 1.0, 2.3, plate('3029'));
    for (const y of [LV[2], LV[3]]) {
      for (const [a, b] of cutPX([[333.2, 335.8], [338.0, 341.0], [343.3, 345.6], [349.4, 352.4], [352.9, 355.9], [356.4, 359.4], [362.0, 364.6], [365.4, 368.0], [368.8, 371.4], [372.2, 374.8]])) winS(p, q, n, u(a), u(b), y + 0.9, y + 2.5);
      doorS(p, q, n, u(347.45), y, 2.0, 2.3, null, true); // where the bridge lands
    }
    QN('light', [XD, RF + 0.5, ZN3 + 0.3], [AX1, RF + 0.5, ZN3 + 0.3], [AX1, RF + 0.56, ZN3 + 0.3], [XD, RF + 0.56, ZN3 + 0.3], [0, 0, 1]);
  }
  yield;

  // ---------------------------------------------------------------- the south wall above the ground floor (diagonal, jog, run west):
  // cream to the vault, cove bands, windows and office doors per floor
  { const SBS = [[SBA, SBB, NSB], [SBB, SBJ, [-1, 0]], [SBJ, SBW, [0, -1]]];
    for (const [p, q, n] of SBS) {
      const { l } = seg(p, q);
      PS('cream', p, q, n, 0, l, LC, RF, 0);
      for (const y of [8.32, 12.24, 16.16, 20.08]) PS('glow', p, q, n, 0, l, y - 0.8, y, 0.004, WARM);
      for (const y of LV) PS('vc', p, q, n, 0, l, y, y + 0.1, 0.006, DST);
      // RF -> the vault, in pieces following its curve
      const NP = p === SBA ? 10 : 1;
      for (let j = 0; j < NP; j++) {
        const ua = (l * j) / NP, ub = (l * (j + 1)) / NP, { d } = seg(p, q), a = at(p, d, ua, n, 0), b = at(p, d, ub, n, 0);
        QN('cream', V(a, RF), V(b, RF), V(b, yV(b[1]) + 0.02), V(a, yV(a[1]) + 0.02), [n[0], 0, n[1]], null, [[ua, RF], [ub, RF], [ub, yV(b[1])], [ua, yV(a[1])]]);
      }
    }
    const uW = (x) => SBJ[0] - x; // along J -> W
    for (const x of [352.5, 357.5, 369.0]) doorS(SBA, SBB, NSB, uSB(x), LV[0], 1.0, 2.3);
    doorS(SBA, SBB, NSB, uSB(362.6), LV[0], 1.0, 2.3, plate('2060'));
    for (const x of [340.5, 346.0]) doorS(SBJ, SBW, [0, -1], uW(x), LV[0], 1.0, 2.3);
    const y3 = LV[1];
    doorS(SBA, SBB, NSB, uSB(356.7), y3, 1.0, 2.3, plate('3060')); doorS(SBA, SBB, NSB, uSB(363.3), y3, 1.0, 2.3, plate('3068'));
    for (const x of [351.0, 360.0, 366.8, 370.4, 374.0]) winS(SBA, SBB, NSB, uSB(x) - 0.7, uSB(x) + 0.7, y3 + 0.9, y3 + 2.5);
    const runW = [334.0, 337.7, 341.4, 345.1];
    for (const y of [LV[1], LV[2], LV[3]]) for (const x of runW) winS(SBJ, SBW, [0, -1], uW(x) - 0.7, uW(x) + 0.7, y + 0.9, y + 2.5);
    for (const y of [LV[2], LV[3]]) {
      for (const x of [362.7, 371.3]) doorS(SBA, SBB, NSB, uSB(x), y, 1.0, 2.3);
      for (const x of [351.0, 354.7, 358.4, 366.5, 375.0]) winS(SBA, SBB, NSB, uSB(x) - 0.7, uSB(x) + 0.7, y + 0.9, y + 2.5);
    }
  }
  yield;

  // ---------------------------------------------------------------- end walls (x 332.2 / 376.6) above the ground floor: cream to
  // the springing (23.6), a glazed tympanum under the vault, tall cherry feature panels (r15748b62)
  for (const [x, n, z0, z1, pz0, pz1] of [[XD, 1, 387.04, AZ1, 389.6, 397.0], [AX1, -1, 388.64, SBA[1], 389.3, 392.2]]) {
    Q('cream', 'x', x, z0, z1, LC, 23.6, n);
    for (const y of [8.32, 12.24, 16.16, 20.08]) Q('glow', 'x', x + n * 0.004, z0, z1, y - 0.8, y, n, WARM);
    const tz1 = Math.min(z1, x === AX1 ? SBA[1] : AZ1), NZ = x === XD ? 12 : 4;
    for (let j = 0; j < NZ; j++) {
      const za = ZN3 + ((tz1 - ZN3) * j) / NZ, zb = ZN3 + ((tz1 - ZN3) * (j + 1)) / NZ;
      QN('vault', [x, 23.6, za], [x, 23.6, zb], [x, yV(zb) + 0.02, zb], [x, yV(za) + 0.02, za], [n, 0, 0], TYMP);
      beam('vcS', [x + n * 0.04, 23.6, zb], [x + n * 0.04, yV(zb), zb], 0.07, STEEL);
    }
    beam('vcS', [x + n * 0.04, 25.4, ZN3], [x + n * 0.04, 25.4, tz1], 0.06, STEEL);
    fx(Math.min(x, x + n * 0.25), 23.48, ZN3, Math.max(x, x + n * 0.25), 23.6, tz1, 'cream', FASC);
    Q('wood', 'x', x + n * 0.02, pz0, pz1, LV[1], CT, n, CHERRY);
    for (let z = pz0 + 0.3; z < pz1 - 0.1; z += 0.3) Q('vc', 'x', x + n * 0.024, z - 0.012, z + 0.012, LV[1], CT, n, GROOVE);
    for (const y of [LV[2], LV[3]]) Q('vc', 'x', x + n * 0.024, pz0, pz1, y - 0.02, y + 0.02, n, GROOVE);
  }
  yield;

  // ---------------------------------------------------------------- the barrel vault over z 388.92..401.9, clipped by the south
  // wall's diagonal: white panels, grey transverse ribs every 2.22 m, three purlins (r3d835368, r15748b62)
  { const NZ = 14, zs = Array.from({ length: NZ + 1 }, (_, j) => ZN3 + ((AZ1 - ZN3) * j) / NZ);
    for (let j = 0; j < NZ; j++) { const za = zs[j], zb = zs[j + 1]; QN('vault', [XD, yV(za), za], [xSB(za), yV(za), za], [xSB(zb), yV(zb), zb], [XD, yV(zb), zb], [0, -1, 0]); }
    for (let m = 1; m < 20; m++) {
      const x = XD + 2.22 * m, ze = x > SBB[0] ? zSB(x) : AZ1;
      for (let j = 0; j < 8; j++) { const za = ZN3 + ((ze - ZN3) * j) / 8, zb = ZN3 + ((ze - ZN3) * (j + 1)) / 8; beam('vcS', [x, yV(za) - 0.08, za], [x, yV(zb) - 0.08, zb], 0.15, RIB); }
    }
    for (const z of [391.5, 395.0, 398.5]) beam('vcS', [XD, yV(z) - 0.06, z], [xSB(z), yV(z) - 0.06, z], 0.1, RIB);
  }
  yield;

  // ---------------------------------------------------------------- columns: pale tan plaster, cherry sleeves at the walkable base
  for (const [x, z, y0, y1] of COLS) {
    CY('cream', x, z, 0.3, y0, y1, 14, COLT, { top: false });
    CY('wood', x, z, 0.34, y0, y0 + 2.6, 14, CHERRY);
    hitP(ring(x, z, 0.34), y0, y1);
  }
  yield;

  // ---------------------------------------------------------------- furniture: navy lounges, café tables (floor 2), planters
  const sofa = (cx, cz, ry, len, y) => {
    const P = (lx, lz) => L(cx, cz, ry, lx, lz);
    let p = P(0, 0.05); rb(p[0], y + 0.22, p[1], len, 0.36, 0.8, ry, 'fab', NAVY);
    p = P(0, 0.36); rb(p[0], y + 0.6, p[1], len - 0.3, 0.44, 0.2, ry, 'fab', NAVY2);
    for (const s of [-1, 1]) { p = P(s * (len / 2 - 0.09), 0.05); rb(p[0], y + 0.32, p[1], 0.18, 0.6, 0.86, ry, 'fab', NAVY); }
    for (let c = 1; c < Math.round(len / 0.75); c++) { const lx = -len / 2 + 0.15 + ((len - 0.3) * c) / Math.round(len / 0.75); p = P(lx, 0.27); rb(p[0], y + 0.6, p[1], 0.03, 0.42, 0.03, ry, 'fab', c3(0x1a2440)); }
    hitR(cx, cz, len, 0.9, ry, y, y + 0.82);
  };
  const lounge = (cx, cz, y, ends = false) => {
    sofa(cx, cz - 1.45, face(0, 1), 2.2, y); sofa(cx, cz + 1.45, face(0, -1), 2.2, y);
    if (ends) { sofa(cx - 2.2, cz, face(1, 0), 0.95, y); sofa(cx + 2.2, cz, face(-1, 0), 0.95, y); }
    fx(cx - 0.7, y + 0.36, cz - 0.4, cx + 0.7, y + 0.42, cz + 0.4, 'wood', TAN);
    fx(cx - 0.6, y, cz - 0.3, cx + 0.6, y + 0.36, cz + 0.3, 'vc', DST);
    hit(cx - 0.7, cz - 0.4, cx + 0.7, cz + 0.4, y, y + 0.42);
  };
  lounge(334.9, 392.6, LV[0]); lounge(334.9, 398.8, LV[0]); lounge(364.0, 391.5, LV[1], true); lounge(334.7, 397.6, LV[1]);
  for (const x of [339.2, 342.0, 346.4]) {
    const z = 399.9, y = LV[0];
    CY('vc', x, z, 0.42, y + 0.72, y + 0.75, 14, CAFE, { bottom: true });
    CY('vcS', x, z, 0.035, y, y + 0.72, 6, DST, { top: false });
    CY('vcS', x, z, 0.24, y, y + 0.02, 10, DST);
    hit(x - 0.3, z - 0.3, x + 0.3, z + 0.3, y, y + 0.75);
    const a0 = R() * Math.PI;
    for (let c = 0; c < 3; c++) {
      const a = a0 + (c * Math.PI * 2) / 3, ch = [x + Math.cos(a) * 0.7, z + Math.sin(a) * 0.7], ry = face(x - ch[0], z - ch[1]);
      rb(ch[0], y + 0.45, ch[1], 0.42, 0.04, 0.42, ry, 'wood', TAN);
      const bk = L(ch[0], ch[1], ry, 0, 0.19); rb(bk[0], y + 0.68, bk[1], 0.4, 0.4, 0.03, ry, 'wood', TAN);
      for (const [lx, lz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) { const lp = L(ch[0], ch[1], ry, lx, lz); beam('vcS', [lp[0], y, lp[1]], [lp[0], y + 0.44, lp[1]], 0.025, DST); }
    }
  }
  planter(XD + 0.6, 389.6, LV[0]); planter(AX1 - 0.6, 391.8, LV[0]);
  yield;

  // ---------------------------------------------------------------- lights (8), pools
  const lt = (x, y, z, i, d, color = 0xffe2c0) => K.light(x, y, z, { intensity: i, distance: d, color, decay: 1.6 });
  lt(334.6, 3.4, 382.3, 12, 10); // vestibule (below the ceiling: no hot spot on it)
  lt(345.0, 3.8, 382.0, 18, 14); lt(364.0, 3.8, 381.8, 18, 16); // the strip
  lt(343.5, 3.6, 392.0, 18, 14); // lobby
  lt(362.0, 3.6, 395.2, 16, 16); // ring corridor
  lt(337.0, 7.6, 395.0, 22, 16); // floor-2 commons
  lt(347.0, 13.0, 393.0, 30, 22, 0xffc68a); // the cove up-light in the void, washing the soffits
  lt(345.0, 22.0, 393.5, 60, 32, 0xfdfbf6); // daylight from the vault
  for (const [x, z, r, i, y] of [[334.6, 382.3, 2.6, 0.12, FY], [345.0, 382.0, 3.0, 0.1, FY], [364.0, 381.8, 3.0, 0.1, FY], [343.5, 392.0, 3.2, 0.1, FY], [362.0, 395.6, 2.6, 0.1, FY], [337.0, 395.0, 3.4, 0.1, LV[0]]])
    K.lightPool(x, z, r, { y: y + 0.012, intensity: i });

  // ---------------------------------------------------------------- camera containment (the atrium first: interior-perf's pose), nav
  K.interior({ x0: XD, z0: AZ0, x1: AX1, z1: AZ1 }, 0, 28);
  K.interior({ x0: XD, z0: LZ0, x1: LX1, z1: AZ0 }, 0, LC);
  K.interior({ x0: XW, z0: DZ0, x1: XD, z1: DZ1 }, 0, 3.4);
  if (dry) {
    const nav = (ax, az, bx, bz, w) => K.navOpen.push([ax, az, bx, bz, w]);
    nav(328.5, 382.0, 334.6, 382.0, 1.6); // in from Grant St
    nav(334.6, 382.0, 340.0, 382.6, 2.0); // through the glass screen
    nav(340.0, 382.6, 371.5, 381.6, 2.4); // the strip
    nav(371.5, 381.6, 374.0, 385.4, 1.6); nav(374.0, 385.4, 374.5, 390.6, 1.6); // the east corridor
    nav(374.5, 390.6, 349.6, 399.6, 1.6); nav(349.6, 399.6, 339.0, 399.8, 1.6); // the ring corridor
    nav(346.4, 399.6, 346.4, 392.0, 1.6); // through the lobby's south doors
    nav(341.5, 383.0, 341.5, 392.0, 1.6); nav(341.5, 392.0, 346.4, 392.0, 1.6); // into the lobby
    nav(338.9, 388.6, 338.9, 394.4, 1.0); nav(338.9, 394.4, 339.4, 396.5, 1.0); nav(339.4, 396.5, 346.0, 396.5, 1.0); // 1S04 / 2S04
    nav(346.0, 396.5, 348.6, 396.4, 1.4); nav(348.6, 396.4, 360.2, 392.8, 1.0); // 2S05
    nav(346.0, 396.5, 336.0, 399.8, 1.4); // the floor-2 commons
  }
}

