// Context-tier facade material: ONE MeshStandardMaterial (patched) draws every medium/low-tier wall, roof, trim and rooftop box.
// Walls are a single quad per footprint edge; the fragment shader lays out floors, bays, windows, doors, sills, lintels and
// limestone bands from per-vertex parameters, and fakes depth analytically: window/door recesses are ray-box intersected
// (reveals, sills and heads shaded as real surfaces), the glass shows an interior-mapped room (walls, floor, lit ceiling, blinds)
// plus the PBR environment reflection. Distant facades fall back to box-filtered window coverage, so nothing shimmers.
//
// Vertex attributes (see ctx-massing.js Geo):
//   position, normal, uv (= facade metres: u along the wall, v above the building base), aTan (u direction, world)
//   aA = (bay, floorH, winW, winH)   aB = (sill, groundFloorH, edgeLength, doorU|-1)   aD = (wallTopV, doorW, baseH, seed)
//   aC = (style, wallLayer, trimLayer, glassKind)  (uint8)        aTint = sRGB wall tint (uint8 normalized)
// Styles: 0 plain, 1 punched, 2 collegiate, 3 ribbon, 4 curtain, 5 residence, 6 house, 7 garage deck, 8 greenhouse, 9 retail,
//         10 church, 11 barn/utility, 12 house (siding, trim boards)
import { MeshStandardMaterial, Color, Vector2, Vector3 } from 'three';
import { facadeTextures, TILE, MEAN, ROUGH } from './ctx-tex.js';
import { lampLit } from '../hifi/night.js';

export const STYLE = { plain: 0, punched: 1, collegiate: 2, ribbon: 3, curtain: 4, residence: 5, house: 6, garage: 7, greenhouse: 8, retail: 9, church: 10, barn: 11, siding: 12 };

const VERT_HEAD = /* glsl */ `
attribute vec4 aA; attribute vec4 aB; attribute vec4 aC; attribute vec4 aD; attribute vec4 aTint;
varying vec3 vPosW; varying vec3 vNrmW; varying vec3 vTanW; varying vec2 vFu;
varying vec4 vA; varying vec4 vB; varying vec4 vD; flat varying vec4 vC; varying vec3 vTint;
`;
// packed attributes (ctx-massing.js Geo.set): aA uint8 x0.05 m, aB/aD uint16 x0.01 m (aB.w = doorU + 1, aD.w = seed x 65535)
// tangent (u direction) is horizontal and derived from the normal: walls/slopes T = (n.z, 0, -n.x); flat faces T = +x
const VERT_BODY = /* glsl */ `
vPosW = (modelMatrix * vec4(transformed, 1.0)).xyz;
vNrmW = normalize(mat3(modelMatrix) * objectNormal);
float hN = length(vNrmW.xz);
vTanW = hN > 0.02 ? vec3(vNrmW.z, 0.0, -vNrmW.x) / hN : vec3(1.0, 0.0, 0.0);
vFu = uv; vA = aA * 0.05; vB = aB * 0.01; vB.w -= 1.0; vC = aC; vD = vec4(aD.xyz * 0.01, aD.w / 65535.0 * 7.31);
vTint = pow(aTint.rgb, vec3(2.2));
`;

const FRAG_HEAD = /* glsl */ `
precision highp sampler2DArray;
uniform sampler2DArray uAlb; uniform sampler2DArray uNrm;
uniform vec2 uTile[8]; uniform vec3 uMean[8]; uniform float uRough[8];
uniform vec3 uTrim; uniform vec3 uFrame[4]; uniform vec3 uGlass[4]; uniform float uInterior, uNight, uNightLit;
varying vec3 vPosW; varying vec3 vNrmW; varying vec3 vTanW; varying vec2 vFu;
varying vec4 vA; varying vec4 vB; varying vec4 vD; flat varying vec4 vC; varying vec3 vTint;
vec3 cAlb; float cRough; float cMetal; vec3 cN; vec3 cEmit;

float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// night (uNight 1): is this window's room lit? hashed per window, with a per-building lit fraction around uNightLit
float nightLit(vec4 cell, float seed) {
  float frac = uNightLit * (0.45 + 1.1 * fract(seed * 23.17));
  return step(h21(vec2(cell.x * 0.37 + seed * 13.0, cell.y * 0.71 + seed * 5.0)), frac);
}
const vec3 NIGHT_WARM = vec3(1.0, 0.7, 0.4);
float boxPulse(float x, float a, float b, float w) { return clamp((min(x + 0.5 * w, b) - max(x - 0.5 * w, a)) / max(w, 1e-4), 0.0, 1.0); }
bool inR(vec2 p, vec4 r) { return p.x > r.x && p.x < r.z && p.y > r.y && p.y < r.w; }

void surf(vec2 uvm, float layer, vec3 tint, out vec3 alb, out vec3 nT, out float rough) {
  int l = int(layer + 0.5);
  vec3 tc = vec3(uvm / uTile[l], float(l));
  alb = texture(uAlb, tc).rgb * tint / uMean[l];
  vec4 nn = texture(uNrm, tc);
  nT.xy = nn.rg * 2.0 - 1.0; nT.z = sqrt(max(0.0, 1.0 - dot(nT.xy, nT.xy)));
  rough = mix(uRough[l], nn.b, 0.5);
}

// interior-mapped room behind a window: o = point on the glass (facade metres), Vt = view dir in tangent space (z out of wall)
// cell = room bounds across (x0, x1) and floor/ceiling (y0, y1)
vec3 room(vec2 o, vec3 Vt, vec4 cell, float rd, float seed, out float lit) {
  vec3 d = -Vt; d.z = -max(Vt.z, 0.05);
  float tx = d.x > 0.0 ? (cell.z - o.x) / d.x : (cell.x - o.x) / min(d.x, -1e-4);
  float ty = d.y > 0.0 ? (cell.w - o.y) / d.y : (cell.y - o.y) / min(d.y, -1e-4);
  float tz = rd / -d.z;
  float t = min(tx, min(ty, tz));
  vec3 h = vec3(o, 0.0) + d * t;
  float k = h21(vec2(seed, cell.x + cell.y * 7.0));
  vec3 wallC = mix(vec3(0.62, 0.58, 0.5), vec3(0.75, 0.74, 0.7), k);
  vec3 c; lit = 0.0;
  if (t == tz) {
    c = wallC * 0.9;
    float fx = (h.x - cell.x) / (cell.z - cell.x);
    if (k > 0.55 && abs(fx - 0.3 - k * 0.3) < 0.12 && h.y - cell.y < 2.1) c = vec3(0.32, 0.24, 0.18); // door / bookcase
    if (k < 0.3 && h.y - cell.y < 0.9) c = vec3(0.25, 0.25, 0.27); // desk / cabinet
  } else if (t == ty) {
    if (d.y > 0.0) { c = vec3(0.86); float lx = fract(h.x / 1.2), lz = fract(h.z / 1.8); if (lx > 0.2 && lx < 0.8 && lz > 0.3 && lz < 0.7) { c = vec3(1.6, 1.58, 1.5); lit = 1.0; } }
    else c = mix(vec3(0.24, 0.23, 0.24), vec3(0.36, 0.3, 0.24), k);
  } else c = wallC * 0.78;
  return c * (0.55 + 0.45 * exp(-0.18 * t));
}

void ctxShade() {
  vec3 N = normalize(vNrmW), T = normalize(vTanW), B = normalize(cross(N, T));
  vec2 p = vFu;
  int style = int(vC.x + 0.5);
  float wl = vC.y, tl = vC.z, seed = vD.w;
  vec3 alb, nT; float rough;
  surf(p, wl, vTint, alb, nT, rough);
  cMetal = 0.0; cEmit = vec3(0.0);
  cAlb = alb; cRough = rough; cN = normalize(T * nT.x + B * nT.y + N * nT.z);
  if (style == 0) return;

  float bay = vA.x, fh = vA.y, ww = vA.z, wh = vA.w;
  float sill = vB.x, gf = vB.y, L = vB.z, doorU = vB.w;
  if (style == 8 && L < 0.01) { p = mod(p, vec2(600.0)) + 1.0; L = 650.0; } // greenhouse roof: world-projected uv, glass everywhere
  float topV = vD.x, doorW = vD.y, baseH = vD.z;
  int gk = int(vC.w + 0.5);
  vec2 fw = fwidth(p);
  float far = smoothstep(0.06, 0.22, max(fw.x, fw.y));
  vec3 trimTint = uTrim * (0.92 + 0.16 * fract(seed * 17.0));
  bool sidingS = style == 12;

  // ---- limestone bands: foundation / water table, string course, frieze (wall styles only)
  float band = 0.0;
  if (p.y < baseH) band = 1.0;
  if (style == 2 && p.y > gf - 0.12 && p.y < gf + 0.22) band = 1.0;
  if ((style == 2 || style == 1 || style == 9) && p.y > topV - 0.55 && p.y < topV + 0.02) band = 1.0;
  if (style == 9 && p.y > gf - 0.5 && p.y < gf) band = 1.0; // shop sign fascia

  // ---- layout: floor index, local y, bay index, local x
  float margin = style == 4 || style == 8 ? 0.0 : (style == 6 || style == 12 ? 0.7 : 0.9);
  float span = L - 2.0 * margin;
  float nb = style == 8 ? max(1.0, floor(span / 0.75)) : floor(span / bay);
  vec4 R = vec4(-1.0); // window rect in facade metres
  vec4 cell = vec4(0.0);
  float depth = 0.22;
  bool win = false, door = false, open = false;
  float fy0 = 0.0, fy1 = 0.0;
  if (p.y < gf) { fy0 = 0.0; fy1 = gf; } else { float k = floor((p.y - gf) / fh); fy0 = gf + k * fh; fy1 = fy0 + fh; }
  float floorK = p.y < gf ? 0.0 : 1.0 + floor((p.y - gf) / fh);
  bool belowTop = fy1 <= topV - 0.25 || (style == 4 && p.y < topV) || style == 8;
  if (nb >= 1.0 && span > 0.5 && p.x > margin && p.x < L - margin && p.y > 0.0) {
    float bw = span / nb, bi = floor((p.x - margin) / bw), bx0 = margin + bi * bw;
    cell = vec4(bx0, fy0, bx0 + bw, fy1);
    float rnd = h21(vec2(bi + seed * 31.0, floorK + seed * 7.0));
    if (style == 1 || style == 2 || style == 5 || style == 9 || style == 6 || style == 12 || style == 11) {
      float w = min(ww, bw - 0.5), y0 = fy0 + (floorK == 0.0 ? max(sill, baseH + 0.2) : sill), h = min(wh, fy1 - y0 - 0.35);
      if (style == 9 && floorK == 0.0) { w = bw - 0.35; y0 = 0.45; h = gf - 1.0; depth = 0.12; }
      R = vec4(bx0 + 0.5 * (bw - w), y0, bx0 + 0.5 * (bw + w), y0 + h);
      win = belowTop && h > 0.5;
      if ((style == 6 || style == 12) && rnd < 0.28) win = false;
      if (style == 11 && (rnd < 0.6 || floorK > 0.0 && rnd < 0.8)) win = false;
      if (style == 5 && mod(bi, 2.0) == 1.0) { R.x -= 0.35 * w; R.z -= 0.35 * w; } // paired dorm windows
      depth = style == 6 || style == 12 ? 0.1 : (style == 2 ? 0.26 : 0.2);
    } else if (style == 3) { // ribbon: continuous band, mullions every bay
      float y0 = fy0 + (floorK == 0.0 ? max(sill, baseH + 0.2) : sill);
      R = vec4(bx0, y0, bx0 + bw + 0.002, y0 + min(wh, fy1 - y0 - 0.3)); win = belowTop; depth = 0.12;
    } else if (style == 4) { // curtain wall: glass between slab edges
      R = vec4(bx0, fy0 + 0.55, bx0 + bw + 0.002, fy1); win = p.y < topV - 0.2; depth = 0.05;
    } else if (style == 7) { // parking deck: open between columns and spandrels
      R = vec4(bx0 + 0.3, fy0 + (floorK == 0.0 ? 0.0 : 1.05), bx0 + bw - 0.3, fy1 - 0.3); win = belowTop || p.y < topV - 1.1; open = true; depth = 0.6;
      if (floorK == 0.0) { R.y = 0.0; R.w = fy1 - 0.45; }
    } else if (style == 8) { // greenhouse: glass everywhere above a short knee wall
      R = vec4(bx0 + 0.03, 0.75, bx0 + bw - 0.03, topV - 0.05); win = true; depth = 0.03; cell = vec4(bx0, 0.75, bx0 + bw, topV);
    } else if (style == 10) { // church: tall arched lancets
      float w = min(1.3, bw - 1.0);
      R = vec4(bx0 + 0.5 * (bw - w), 1.6, bx0 + 0.5 * (bw + w), max(2.5, topV - 1.8)); win = topV > 4.5; depth = 0.35;
      cell = vec4(R.x - 1.0, 0.0, R.z + 1.0, topV);
    }
  }
  // door on the ground floor
  if (doorU >= 0.0 && abs(p.x - doorU) < 0.5 * doorW + 0.35 && p.y < min(gf, 3.4)) {
    float dh = min(style == 6 || style == 12 ? 2.2 : 2.9, gf - 0.3);
    vec4 D = vec4(doorU - 0.5 * doorW, 0.0, doorU + 0.5 * doorW, dh);
    if (p.x > D.x - 0.35 && p.x < D.z + 0.35 && p.y < D.w + 0.35) { // surround
      R = D; win = true; door = true; open = false; depth = style == 6 || style == 12 ? 0.12 : 0.45; cell = vec4(D.x - 0.6, 0.0, D.z + 0.6, gf);
      if (!inR(p, D) && style != 7 && style != 11) band = 1.0;
    }
  }
  if (sidingS && band < 0.5 && !win) { // white corner boards and a frieze board on siding houses
    if (p.x < 0.14 || p.x > L - 0.14 || p.y > topV - 0.22) band = 2.0;
  }

  if (band > 0.5) {
    vec3 a2, n2; float r2;
    surf(p, band > 1.5 ? 3.0 : tl, band > 1.5 ? vec3(0.8) : trimTint, a2, n2, r2);
    cAlb = a2; cRough = r2; cN = normalize(T * n2.x + B * n2.y + N * n2.z);
  }
  if (!win) return;

  // trim around windows: sills (+ lintels on collegiate), house casings
  vec4 S = vec4(R.x - 0.07, R.y - 0.12, R.z + 0.07, R.y);
  vec4 Lt = vec4(R.x - 0.12, R.w, R.z + 0.12, R.w + 0.28);
  bool trim = !door && !open && style != 3 && style != 4 && style != 8 && ((inR(p, S) && style != 10) || (style == 2 && inR(p, Lt)));
  if ((style == 6 || style == 12) && !door) { vec4 C = vec4(R.x - 0.1, R.y - 0.1, R.z + 0.1, R.w + 0.12); trim = inR(p, C) && !inR(p, R); }
  if (trim) {
    vec3 a2, n2; float r2;
    surf(p, style == 6 || style == 12 ? 3.0 : tl, style == 6 || style == 12 ? vec3(0.85) : trimTint, a2, n2, r2);
    cAlb = a2; cRough = r2;
    cN = normalize(N + (inR(p, S) ? B * 0.9 : -B * 0.3));
    return;
  }

  bool inside = inR(p, R);
  if (style == 10 && inside) { float rr = 0.5 * (R.z - R.x), cy = R.w - rr; if (p.y > cy && length(vec2(p.x - 0.5 * (R.x + R.z), p.y - cy)) > rr) inside = false; }
  float cov = boxPulse(p.x, R.x, R.z, fw.x) * boxPulse(p.y, R.y, R.w, fw.y);
  vec3 gTint = uGlass[gk];
  vec3 frame = uFrame[int(fract(seed * 13.0) * 3.99)];
  if (style == 6 || style == 12) frame = vec3(0.85);
  if (far > 0.999) { // distant: average window colour by coverage
    vec3 avg = open ? vec3(0.03) : gTint * 0.18;
    cAlb = mix(cAlb, avg, cov); cRough = mix(cRough, open ? 0.9 : 0.12, cov); cMetal = mix(0.0, open ? 0.0 : 0.25, cov); cN = normalize(mix(cN, N, cov));
    if (uNight > 0.0) { // lit windows by coverage; sub-pixel windows fade to the building's mean lit fraction (no sparkle)
      float sub = smoothstep(0.35, 1.2, max(fw.x / max(bay, 0.5), fw.y / max(fh, 0.5)));
      float lf = mix(nightLit(cell, seed), uNightLit * (0.45 + 1.1 * fract(seed * 23.17)), sub);
      if (style == 9 && floorK == 0.0) lf = 1.0; // shops stay lit after dark
      cEmit = uNight * cov * lf * NIGHT_WARM * (open ? 0.25 : 0.5);
    }
    return;
  }
  if (!inside) return;

  vec3 V = normalize(cameraPosition - vPosW);
  vec3 Vt = vec3(dot(V, T), dot(V, B), max(dot(V, N), 0.04));
  vec2 off = -Vt.xy / Vt.z * depth;
  vec2 pb = p + off;
  vec4 Rr = R; if (style == 10) Rr.w = R.w + 10.0; // arches: treat the head as open (cheap)
  if (!inR(pb, Rr) && !(open && pb.y < R.y)) { // ray hits a reveal first
    float sx = off.x > 0.0 ? (R.z - p.x) / off.x : (off.x < 0.0 ? (R.x - p.x) / off.x : 1e5);
    float sy = off.y > 0.0 ? (Rr.w - p.y) / off.y : (off.y < 0.0 ? (R.y - p.y) / off.y : 1e5);
    float s = clamp(min(sx, sy), 0.0, 1.0);
    vec2 q = p + off * s; float dep = s * depth;
    vec3 rn; vec2 ruv;
    if (sx < sy) { rn = off.x > 0.0 ? -T : T; ruv = vec2(dep, q.y); } else { rn = off.y > 0.0 ? -B : B; ruv = vec2(q.x, dep); }
    vec3 a2, n2; float r2;
    bool stoneRev = style == 2 || style == 10 || door;
    surf(ruv, stoneRev ? tl : wl, stoneRev ? trimTint : vTint, a2, n2, r2);
    if (open) { a2 = vec3(0.2, 0.2, 0.19) * (1.0 - 0.6 * s); }
    if (style == 6 || style == 12 || style == 4 || style == 3 || style == 8) a2 = frame * 0.9;
    cAlb = a2 * mix(1.0, 0.6, s); cRough = r2; cN = rn; cMetal = 0.0;
    return;
  }
  // back plane
  if (open) { // parking deck interior: dark slab, ceiling lights, car silhouettes
    float lit;
    vec3 c = room(pb, Vt, vec4(cell.x - 4.0, cell.y + (floorK == 0.0 ? 0.0 : 1.05) - 1.05, cell.z + 4.0, cell.w - 0.3), 14.0, seed, lit);
    c = mix(vec3(0.05, 0.05, 0.055), c * 0.12, 0.5);
    float cy = pb.y - R.y;
    if (cy < 1.35 && cy > 0.15) { float car = h21(vec2(floor(pb.x / 2.6), floorK + seed)); if (car > 0.35) c = mix(c, vec3(car, 0.5 * car, 0.6 - 0.4 * car) * 0.5, 0.6); }
    cAlb = c; cRough = 0.95; cN = N; cMetal = 0.0; cEmit = lit * vec3(0.5, 0.5, 0.46) * uInterior * (1.0 + 3.0 * uNight);
    return;
  }
  // mullions and frame on the glass plane
  float fwid = door ? 0.07 : 0.05;
  float panes = style == 3 || style == 4 ? max(1.0, floor((R.z - R.x) / 1.5 + 0.5)) : (style == 8 ? 1.0 : (style == 6 || style == 12 ? 2.0 : (door ? 2.0 : 2.0)));
  float rows = style == 4 ? 2.0 : (style == 8 ? max(1.0, floor((R.w - R.y) / 0.6)) : ((style == 5 || style == 6 || style == 12) ? 2.0 : 1.0));
  vec2 lw = vec2((pb.x - R.x) / (R.z - R.x) * panes, (pb.y - R.y) / (R.w - R.y) * rows);
  vec2 fr = abs(fract(lw) - 0.5) * vec2((R.z - R.x) / panes, (R.w - R.y) / rows);
  vec2 hw = 0.5 * vec2((R.z - R.x) / panes, (R.w - R.y) / rows);
  bool mull = fr.x > hw.x - fwid * 0.6 || fr.y > hw.y - fwid * 0.6 || pb.x < R.x + fwid || pb.x > R.z - fwid || pb.y < R.y + fwid || pb.y > R.w - fwid;
  if (mull) { cAlb = frame; cRough = 0.45; cMetal = 0.4; cN = N; return; }
  // glass: interior + reflection
  float lit;
  float rd = door ? 6.0 : (style == 9 && floorK == 0.0 ? 9.0 : 4.5);
  vec3 inC = room(pb, Vt, cell, rd, seed, lit);
  float k = h21(vec2(floor((p.x - R.x) * 0.0) + cell.x, cell.y) + seed);
  float blind = k < 0.4 ? (0.15 + k) : 0.0;
  if (style == 8) { inC = vec3(0.55, 0.62, 0.5); blind = 0.0; }
  if (!door && (pb.y - R.y) / (R.w - R.y) > 1.0 - blind) inC = vec3(0.78, 0.74, 0.66) * (0.8 + 0.2 * fract(pb.y * 12.0));
  cAlb = gTint * 0.05; cRough = 0.06; cMetal = 0.15; cN = N;
  cEmit = inC * gTint * uInterior * (style == 8 ? 1.4 : 1.0);
  if (uNight > 0.0) cEmit *= mix(vec3(1.0), (nightLit(cell, seed) > 0.5 || (style == 9 && floorK == 0.0)) ? NIGHT_WARM * 7.0 : vec3(0.06), uNight);
}
`;

let shared = null;
// day/night (team world, env/sky.js setTod): uNight lights a hashed ~25-60 % of the windows warm (per building), uniforms only
let CTX_NIGHT = typeof location !== 'undefined' && new URLSearchParams(location.search).get('tod') === 'night';
export function setCtxNight(on) { CTX_NIGHT = !!on; if (shared) shared.userData.ctx.uNight.value = CTX_NIGHT ? 1 : 0; }
/** The shared context facade material (one program for every context building). */
export function facadeMaterial() {
  if (shared) return shared;
  const tex = facadeTextures();
  const m = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0 });
  m.name = 'ctx_facade';
  const uniforms = {
    uAlb: { value: tex.albedo }, uNrm: { value: tex.normal },
    uTile: { value: TILE.map(([a, b]) => new Vector2(a, b)) },
    uMean: { value: MEAN.map(([r, g, b]) => new Vector3(r, g, b)) },
    uRough: { value: ROUGH },
    uTrim: { value: new Color('#d9cdb0') },
    uFrame: { value: ['#2a2826', '#7b7a74', '#4a3c30', '#d8d4c8'].map((c) => new Color(c)) },
    uGlass: { value: ['#8fa4b4', '#7d93a0', '#a3b3a8', '#c8d0d0'].map((c) => new Color(c)) },
    uInterior: { value: 0.32 },
    uNight: { value: CTX_NIGHT ? 1 : 0 }, uNightLit: { value: 0.42 },
  };
  m.userData.ctx = uniforms;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\n' + VERT_HEAD)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT_BODY);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAG_HEAD)
      .replace('#include <map_fragment>', 'ctxShade();\ndiffuseColor.rgb = cAlb;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = cRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = cMetal;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize((viewMatrix * vec4(cN, 0.0)).xyz);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += cEmit;');
  };
  m.customProgramCacheKey = () => 'ctx_facade_v1';
  lampLit(m); // team world: street lamps light the facades at night
  shared = m;
  return m;
}
