// Campus glass library (lives in lib/ so import.meta.glob('hotspots/*.js') does not pick it up).
//
//  parallaxGlassMaterial(opts)  - opaque curtain-wall / window glass with a fake interior behind it: every pane is a window
//    onto a ray-cast 3D room (back wall, side walls, carpet floor, ceiling with light troffers, a cubicle/desk partition at
//    mid-depth, optional blinds), lit warm or cool or dark per room. Rooms are hashed from WORLD pane coordinates (no uvs,
//    no vertex colours needed), so it works on merged Buf geometry, InstancedMesh and plain meshes alike. On top: Schlick
//    Fresnel boost of the sky / reflection-probe specular so facades read as crisp mirrors at grazing angles.
//  clearArchGlassMaterial(opts) - real see-through architectural glazing for enterable flagship interiors: double-sided,
//    transparent, no depth write, angle-dependent opacity (~0.10 head-on -> ~0.82 grazing) with a green-blue edge tint.
//
// Both are MeshStandardMaterial (PBR, envMap / scene.environment / hifi/probes.js aware). userData.campusProbe = true asks
// hifi/probes.js for the nearest campus reflection probe (roughness <= 0.35 is already the default rule).
import { Color, DoubleSide, MeshStandardMaterial, Vector3, Vector4 } from 'three';

const v3 = (v, d) => (v == null ? d.clone() : v.isVector3 ? v.clone() : Array.isArray(v) ? new Vector3(...v) : (() => { const c = new Color(v); return new Vector3(c.r, c.g, c.b); })());

const PG_VERT_HEAD = /* glsl */ `
varying vec3 vPgW;
varying vec3 vPgN;`;

const PG_VERT_BODY = /* glsl */ `
{
  vec4 pgP = vec4(transformed, 1.0);
  vec3 pgN = objectNormal;
  #ifdef USE_INSTANCING
    pgP = instanceMatrix * pgP;
    pgN = mat3(instanceMatrix) * pgN;
  #endif
  pgP = modelMatrix * pgP;
  vPgW = pgP.xyz;
  vPgN = normalize(mat3(modelMatrix) * pgN);
}`;

const PG_FRAG_HEAD = /* glsl */ `
varying vec3 vPgW;
varying vec3 vPgN;
uniform vec3 uPgRoom;      // room width (along the facade), storey height, room depth (m)
uniform vec3 uPgWarm, uPgCool, uPgWall, uPgFloor;
uniform float uPgLit, uPgSeed, uPgStrength, uPgBlinds, uPgFres, uPgDay;
float pgH(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
// returns interior radiance seen through the pane at world point W, looking along V (camera -> W), outward normal N
vec3 pgInterior(vec3 W, vec3 V, vec3 N){
  vec3 T = abs(N.y) > 0.92 ? vec3(1.0, 0.0, 0.0) : normalize(cross(vec3(0.0, 1.0, 0.0), N));
  vec3 B = abs(N.y) > 0.92 ? normalize(cross(N, T)) : vec3(0.0, 1.0, 0.0);
  vec3 d = vec3(dot(V, T), dot(V, B), dot(V, -N));
  d.z = max(d.z, 0.02);
  vec2 uv = vec2(dot(W, T), dot(W, B)) / uPgRoom.xy;
  vec2 cell = floor(uv);
  vec3 id = vec3(cell, floor(dot(W, N) * 0.5 + 0.25) + uPgSeed);
  float h1 = pgH(id + 0.17), h2 = pgH(id * 1.31 + 4.7), h3 = pgH(id * 0.77 + 9.1), h4 = pgH(id * 2.13 + 1.9);
  vec3 p = vec3(fract(uv) * uPgRoom.xy, 0.0);
  vec3 R = uPgRoom;
  // ray vs room box [0,R.x] x [0,R.y] x [0,R.z]
  vec3 tq = vec3(
    d.x > 0.0 ? (R.x - p.x) / d.x : (d.x < 0.0 ? -p.x / d.x : 1e5),
    d.y > 0.0 ? (R.y - p.y) / d.y : (d.y < 0.0 ? -p.y / d.y : 1e5),
    (R.z - p.z) / d.z);
  float t = min(tq.x, min(tq.y, tq.z));
  vec3 hp = p + d * t;
  bool lit = h1 < uPgLit;
  vec3 lc = mix(uPgWarm, uPgCool, step(0.62, h2));
  vec3 wall = uPgWall * (0.75 + 0.5 * h3);
  vec3 c;
  if (t == tq.z) { // back wall: a band of darker furniture at desk height
    c = wall * (0.92 + 0.08 * h4);
    c *= mix(0.55, 1.0, step(0.78, hp.y));
  } else if (t == tq.y && d.y > 0.0) { // ceiling with 0.6 x 1.2 m troffers
    c = wall * 1.05;
    vec2 g = vec2(hp.x / 1.2, hp.z / 1.5);
    vec2 f = abs(fract(g) - 0.5);
    float troffer = step(f.x, 0.22) * step(f.y, 0.14);
    c = mix(c, lit ? lc * 4.0 : vec3(0.35), troffer);
  } else if (t == tq.y) { // carpet
    c = uPgFloor * (0.8 + 0.4 * pgH(floor(vec3(hp.xz * 2.0, 0.0)) + id));
  } else { // side walls (party walls between rooms)
    c = wall * 0.82;
  }
  // mid-depth partition / desk run: 1.15 m high, 70 % of the room width
  float zp = R.z * (0.42 + 0.2 * h4);
  float tp = (zp - p.z) / d.z;
  vec3 pp = p + d * tp;
  if (tp > 0.0 && tp < t && pp.y < 1.15 && abs(pp.x - R.x * 0.5) < R.x * 0.35) {
    c = mix(uPgFloor * 1.6, wall * 0.6, step(1.07, pp.y)); // fabric panel + worktop edge
    hp = pp;
  }
  // depth falloff + light pool from the ceiling
  float depth = hp.z / R.z;
  vec3 amb = mix(vec3(0.20), vec3(0.06), uPgDay); // dark rooms read darker in daylight (exterior is brighter)
  vec3 light = lit ? lc * (0.55 + 0.45 * smoothstep(0.0, R.y, hp.y)) : amb;
  c *= light * mix(1.0, 0.6, depth);
  // blinds: hashed per room, slats drawn on the glass plane from the top of the storey down
  float bl = uPgBlinds * step(0.55, h3) * (0.25 + 0.6 * h4);
  if (p.y > R.y * (1.0 - bl) - 0.02) {
    float slat = 0.75 + 0.25 * step(0.5, fract(p.y * 14.0));
    c = vec3(0.78, 0.76, 0.70) * slat * (lit ? 0.55 + 0.45 * lc : vec3(0.45));
  }
  // slab edge / ceiling plenum between storeys (opaque band at the glass plane)
  c *= step(0.18, p.y) * step(p.y, R.y - 0.05) * 0.85 + 0.15;
  return c * uPgStrength;
}`;

const PG_FRAG_EMISSIVE = /* glsl */ `
#include <emissivemap_fragment>
{
  vec3 pgV = normalize(vPgW - cameraPosition);
  vec3 pgN = normalize(vPgN);
  if (dot(pgV, pgN) > 0.0) pgN = -pgN; // seen from inside: the room is on the other side
  float pgC = clamp(dot(-pgV, pgN), 0.0, 1.0);
  float pgF = 0.04 + 0.96 * pow(1.0 - pgC, 5.0);
  totalEmissiveRadiance += pgInterior(vPgW, pgV, pgN) * (1.0 - pgF);
  diffuseColor.rgb *= 0.12; // glass: almost no diffuse, the room + reflection carry the look
  #ifndef USE_ENVMAP
    // no env / probe yet: a cheap analytic sky reflection so the pane still reads as glass
    vec3 pgR = reflect(pgV, pgN);
    vec3 pgSky = mix(vec3(0.62, 0.68, 0.74), vec3(0.22, 0.40, 0.70), clamp(pgR.y * 1.6, 0.0, 1.0));
    pgSky = mix(vec3(0.20, 0.19, 0.17), pgSky, smoothstep(-0.12, 0.04, pgR.y));
    totalEmissiveRadiance += pgSky * pgF * uPgFres * 0.8;
  #endif
}`;

const PG_FRAG_FRESNEL = /* glsl */ `
#include <lights_fragment_end>
{
  vec3 pgV = normalize(vPgW - cameraPosition);
  float pgC = abs(dot(pgV, normalize(vPgN)));
  reflectedLight.indirectSpecular *= 1.0 + uPgFres * pow(1.0 - pgC, 5.0) * 2.5 + 0.35 * uPgFres;
}`;

/**
 * Opaque glass with a parallax interior (see header).
 * @param {object} opts
 *   room      [width, storey, depth] metres (default [3.6, 3.9, 5.5]) - match the facade's bay and floor height
 *   lit       fraction of lit rooms (0..1, default 0.55)
 *   warm/cool interior light colours (Color | hex | [r,g,b])
 *   wall/floor interior albedo
 *   strength  interior brightness multiplier (default 1)
 *   blinds    0..1 how many rooms may have blinds (default 1)
 *   fresnel   reflection boost (default 1)
 *   day       1 = daylight (unlit rooms darker), 0 = night
 *   seed      varies the room hash between buildings sharing a grid
 *   color, envMapIntensity, name, any other MeshStandardMaterial params via opts.params
 */
// day/night (team world, env/sky.js setTod): every parallax glass material follows one switch, uniforms only. At night the
// unlit rooms go dark (uPgDay 0), 30-55 % of rooms stay lit (each material's hash, so it varies per building) and the
// interior reads brighter against the dark facade. Materials made later (lazy hotspots) start in the current state.
const PG_ALL = new Set();
let PG_NIGHT = typeof location !== 'undefined' && new URLSearchParams(location.search).get('tod') === 'night';
function pgNight(U) {
  const d = U.day0;
  U.uPgDay.value = PG_NIGHT ? 0 : d.day;
  U.uPgLit.value = PG_NIGHT ? Math.min(0.55, Math.max(0.3, d.lit)) : d.lit;
  U.uPgStrength.value = PG_NIGHT ? d.strength * 1.5 : d.strength;
}
export function setGlassNight(on) { PG_NIGHT = !!on; for (const U of PG_ALL) pgNight(U); KG_NIGHT.value = PG_NIGHT ? 1 : 0; }

// Night panes for the plain vertex-coloured kit glass (g5-farwest-kit `glass`, under ctx-apt-kit's Chauncey blocks): by day it
// is unchanged (the term is x 0); at night ~18-42 % of panes (per building) glow warm, picked by a hash of the pane's own
// vertex colour (every pane gets a random tint in K.gcol), blind panes glow as lit blinds. One shared uniform flips them all;
// the patch compiles once at load (same program for every kit building), so the toggle never recompiles.
const KG_NIGHT = { value: PG_NIGHT ? 1 : 0 };
const KG_FRAG = /* glsl */ `
#include <emissivemap_fragment>
#ifdef USE_COLOR
if (uKgNight > 0.0) {
  float kgH = fract(sin(dot(vColor.rgb, vec3(12.9898, 78.233, 37.719)) * 43758.5453 + uKgSeed * 17.31));
  float kgB = step(0.45, vColor.r); // a pane with its blind down (K.gcol: light band)
  float kgLit = step(kgH, uKgLit);
  vec3 kgW = vec3(1.0, 0.78, 0.52) * (0.55 + 0.6 * fract(kgH * 31.7));
  totalEmissiveRadiance += uKgNight * kgLit * kgW * mix(vec3(0.95), 1.5 * vColor.rgb, kgB);
}
#endif`;
// chain onto a material that may already carry another team's onBeforeCompile (e.g. per-vertex roughness): run the previous
// patch first, and fold its program key (or three's default, its source) into ours so different patch stacks never share a program
function chainPatch(m, patch, key) {
  const prev = m.onBeforeCompile, own = Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey') ? m.customProgramCacheKey : null;
  const src = prev ? prev.toString() : '';
  m.onBeforeCompile = function (s, r) { if (prev) prev.call(this, s, r); patch(s, r); };
  m.customProgramCacheKey = function () { return (own ? own.call(this) : src) + '|' + key; };
}
const strHash = (s) => { let h = 2166136261; for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return (h >>> 0) / 4294967296; };
/** patch a vertex-coloured kit glass material so its panes light up at night (call once, before first render) */
export function nightPaneGlass(m, id = '') {
  if (!m || m.userData.kgNight) return m;
  const seed = strHash(id), U = { uKgNight: KG_NIGHT, uKgSeed: { value: seed }, uKgLit: { value: 0.18 + 0.24 * strHash(id + '#lit') } };
  m.userData.kgNight = U;
  chainPatch(m, (s) => {
    Object.assign(s.uniforms, U);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uKgNight, uKgSeed, uKgLit;')
      .replace('#include <emissivemap_fragment>', KG_FRAG);
  }, 'campus_kit_glass_night_v1');
  return m;
}

// Night windows on the far-LOD facade texture (g5-farwest-kit farTex: one bay x one storey per uv cell, its window rect stashed
// in map.userData.farWin = [u0, v0, u1, v1]): a hashed share of the cells glow warm, box-filtered so distant facades fade to
// the mean instead of sparkling. Same shared night uniform as the panes; compiled once at load.
const FW_FRAG = /* glsl */ `
#include <emissivemap_fragment>
#ifdef USE_MAP
if (uKgNight > 0.0) {
  vec2 fwU = vMapUv, fwW = max(fwidth(fwU), vec2(1e-4)), fwF = fract(fwU);
  vec2 fwC = clamp((min(fwF + 0.5 * fwW, uFwRect.zw) - max(fwF - 0.5 * fwW, uFwRect.xy)) / fwW, 0.0, 1.0);
  float fwSub = smoothstep(0.3, 0.9, max(fwW.x, fwW.y));
  float fwCov = mix(fwC.x * fwC.y, (uFwRect.z - uFwRect.x) * (uFwRect.w - uFwRect.y), fwSub);
  vec2 fwCell = floor(fwU);
  float fwH = fract(sin(dot(fwCell + uKgSeed * 7.0, vec2(127.1, 311.7))) * 43758.5453);
  float fwLit = mix(step(fwH, uKgLit), uKgLit, fwSub);
  totalEmissiveRadiance += uKgNight * fwCov * fwLit * vec3(1.0, 0.76, 0.5) * 0.9;
}
#endif`;
/** patch a far-facade material (map from farTex) so its windows light up at night; no-op for other materials */
export function nightFarFacade(m, id = '') {
  const r = m && m.map && m.map.userData && m.map.userData.farWin;
  if (!r || m.userData.kgNight) return m;
  const U = { uKgNight: KG_NIGHT, uKgSeed: { value: strHash(id) }, uKgLit: { value: 0.18 + 0.24 * strHash(id + '#lit') }, uFwRect: { value: new Vector4(...r) } };
  m.userData.kgNight = U;
  chainPatch(m, (s) => {
    Object.assign(s.uniforms, U);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uKgNight, uKgSeed, uKgLit; uniform vec4 uFwRect;')
      .replace('#include <emissivemap_fragment>', FW_FRAG);
  }, 'campus_far_facade_night_v1');
  return m;
}

// Night glow for shop-sign decals (dn-signage atlas): a dim self-lit copy of the sign's own colour, brighter on the light
// letters than on the dark backer, so a lit sign reads at night without blooming. Same shared night uniform; compiled once.
const SG_FRAG = /* glsl */ `
#include <emissivemap_fragment>
if (uKgNight > 0.0) {
  float sgL = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
  totalEmissiveRadiance += uKgNight * uSignK * SG_K * diffuseColor.rgb * (0.25 + 0.75 * smoothstep(0.15, 0.6, sgL));
}`;
/** patch a sign material so it glows faintly at night (k = strength, kept low: night is meant to be dark).
 *  opts.attr: also scale per vertex by a float attribute aSignK (1 = k; the big logos carry a bit more) */
export function nightSign(m, k = 0.35, opts = {}) {
  if (!m || m.userData.kgNight) return m;
  const attr = !!opts.attr;
  const U = { uKgNight: KG_NIGHT, uSignK: { value: k } };
  m.userData.kgNight = U;
  chainPatch(m, (s) => {
    Object.assign(s.uniforms, U);
    if (attr) s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aSignK;\nvarying float vSignK;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSignK = aSignK;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uKgNight, uSignK;' + (attr ? '\nvarying float vSignK;\n#define SG_K vSignK' : '\n#define SG_K 1.0'))
      .replace('#include <emissivemap_fragment>', SG_FRAG);
  }, attr ? 'campus_sign_night_v2a' : 'campus_sign_night_v1');
  return m;
}

// Night windows for every other building glass (round 8): the older hotspot modules (me, walc, union, wang, ...) draw their
// windows with their own plain MeshStandardMaterials, which none of the patches above reach, so at night those buildings
// sat dark beside the glowing kit blocks. nightGlassTree(root) finds them at scene level (lampLitTree calls it, so late
// modules ride along) by name (glass / window / win / glaz / pane) or, for unnamed ones, by look (polished: roughness <=
// 0.15, metalness 0.1..0.8, opaque, not bright) and patches each with one shared term: the facade is cut into rooms in
// WORLD space (3.4 m along the wall x 3.8 m storeys, the wall picked by the normal so each face of a building has its own
// draw), ~25-45 % of the rooms (per material) glow warm or neutral white at a hashed level, a softer top-to-bottom ramp
// inside each room; horizontal glass (skylights) stays dark. Same shared night uniform: the patch compiles at load with one
// fixed key suffix, so the toggle never recompiles and every hooked glass shares programs with its own kind.
const NG_VERT_HEAD = 'varying vec3 vNgW;\n';
const NG_VERT = `
{ vec4 ngP = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  ngP = instanceMatrix * ngP;
#endif
#ifdef USE_BATCHING
  ngP = batchingMatrix * ngP;
#endif
  vNgW = (modelMatrix * ngP).xyz; }`;
const NG_FRAG = /* glsl */ `
#include <emissivemap_fragment>
if (uKgNight > 0.0) {
  vec3 ngN = normalize(inverseTransformDirection(normal, viewMatrix));
  float ngV = 1.0 - smoothstep(0.55, 0.8, abs(ngN.y));
  vec2 ngH = normalize(ngN.xz + vec2(1e-4));
  float ngU = dot(vNgW.xz, vec2(-ngH.y, ngH.x)), ngD = floor(dot(vNgW.xz, ngH) * 0.5);
  vec2 ngC = floor(vec2(ngU / 3.4, vNgW.y / 3.8));
  float ngR = fract(sin(dot(ngC + vec2(ngD * 0.37, ngD * 1.13 + uNgSeed * 9.1), vec2(127.1, 311.7))) * 43758.5453);
  float ngR2 = fract(ngR * 57.31 + uNgSeed);
  float ngF = fract(vNgW.y / 3.8);
  vec3 ngW = mix(vec3(1.0, 0.76, 0.5), vec3(0.98, 0.93, 0.84), step(0.7, ngR2));
#ifdef USE_MAP
  // a window atlas: its frames / muntins are its darkest texels (but so is the foot of its glass gradient): dim them a little
  // only, a hard dark-only mask drew lit X shapes (the atlas glare streak)
  float ngM = mix(0.55, 1.0, smoothstep(0.01, 0.06, dot(sampledDiffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722))));
  // past ~30 m the minified muntin grid aliased into lit 'X' shapes: fade to a flat pane
  ngM = mix(ngM, 0.8, smoothstep(22.0, 45.0, length(vViewPosition)));
#else
  float ngM = 1.0 - smoothstep(0.35, 0.7, dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722))); // light vertex-colour frames stay unlit
#endif
  totalEmissiveRadiance += uKgNight * ngV * ngM * step(ngR, uNgLit) * ngW * (0.24 + 0.32 * ngR2) * (0.7 + 0.3 * smoothstep(0.0, 0.8, ngF)) * uNgK
    * mix(1.0, 0.6, smoothstep(50.0, 180.0, length(vViewPosition))); // few-pixel panes far off: dimmer (the post AA/bloom drew them as 'X's)
}`;
const NG_NAME = /glass|window|glaz|pane|(^|[_\-\s])g?win([_\-\s]|$)/i;
const NG_SKIP = /lamp|light|bulb|globe|lantern|water|pond|pool|fountain|halo|sign|screen|mirror|vehicle|aircraft|airplane|(^|[_\-\s])(car|cars|bus|truck)([_\-\s\d]|$)/i;
/** true for a building-glass material none of the night patches reach (see above) */
export function isPlainGlass(m, o) {
  if (!m || !m.isMeshStandardMaterial || m.userData.kgNight || m.userData.parallaxGlass || m.userData.clearGlass || m.userData.ngGlass) return false;
  if (m.emissiveMap || m.emissive.r + m.emissive.g + m.emissive.b > 0.02 || NG_SKIP.test(m.name || '') || NG_SKIP.test((o && o.name) || '')) return false;
  if (m.transparent && m.opacity < 0.3) return false; // see-through glazing over a real interior (or nothing): leave it
  if (NG_NAME.test(m.name || '')) return m.roughness <= 0.5; // (the parked aircraft's matte 'glass' is not a building's)
  if (m.name || m.roughness > 0.15 || m.metalness < 0.1 || m.metalness > 0.9) return false;
  // polished and (unless a map / vertex colours carry the look) not white: window glass (unnamed std({...}) in old modules);
  // the shader keeps only the dark texels lit, so atlas frames and light tints stay unlit
  return !!(m.map || m.vertexColors) || m.color.r + m.color.g + m.color.b < 2.4;
}
/** patch a plain glass material so a hashed share of its rooms light up at night (call before its first render) */
export function nightPlainGlass(m, k = 1) {
  if (!m || m.userData.ngGlass) return m;
  const id = (m.name || '') + '#' + m.color.getHexString() + m.roughness.toFixed(2) + m.metalness.toFixed(2);
  const U = { uKgNight: KG_NIGHT, uNgSeed: { value: strHash(id) }, uNgLit: { value: 0.25 + 0.2 * strHash(id + '#lit') }, uNgK: { value: k } };
  m.userData.ngGlass = U;
  chainPatch(m, (s) => {
    const C = '#include <common>', va = ['#include <worldpos_vertex>', '#include <project_vertex>'].find((a) => s.vertexShader.includes(a));
    if (!va || !s.fragmentShader.includes('#include <emissivemap_fragment>')) return;
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace(C, C + '\n' + NG_VERT_HEAD).replace(va, va + NG_VERT + '\n');
    s.fragmentShader = s.fragmentShader
      .replace(C, C + '\nuniform float uKgNight, uNgSeed, uNgLit, uNgK;\n' + NG_VERT_HEAD)
      .replace('#include <emissivemap_fragment>', NG_FRAG);
  }, 'campus_plain_glass_night_v2');
  return m;
}
export const ngStats = { patched: 0, names: [] };
/** hook every plain glass material under root (idempotent; lampLitTree runs it). Returns the number newly patched */
const NG_OFF = typeof location !== 'undefined' && new URLSearchParams(location.search).get('nightglass') === '0'; // A/B
export function nightGlassTree(root) {
  let n = 0;
  if (NG_OFF) return 0;
  const visit = (o, skip) => {
    skip = skip || NG_SKIP.test(o.name || ''); // vehicles, aircraft, fountains, lamps: by object / group name too
    if (o.isMesh && !skip) for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!isPlainGlass(m, o)) continue;
      nightPlainGlass(m); m.needsUpdate = true; n++;
      if (ngStats.names.length < 400) ngStats.names.push(m.name || '?' + m.color.getHexString());
    }
    for (const c of o.children) visit(c, skip);
  };
  visit(root, false);
  ngStats.patched += n;
  return n;
}

export function parallaxGlassMaterial(opts = {}) {
  const m = new MeshStandardMaterial({
    color: opts.color ?? 0x8fa3b2, roughness: opts.roughness ?? 0.05, metalness: opts.metalness ?? 0.12,
    envMapIntensity: opts.envMapIntensity ?? 1.4, ...(opts.params || {}),
  });
  m.name = opts.name ?? 'campus_parallax_glass';
  const room = opts.room ?? [3.6, 3.9, 5.5];
  const U = {
    uPgRoom: { value: new Vector3(...room) },
    uPgWarm: { value: v3(opts.warm, new Vector3(1.0, 0.80, 0.56)) },
    uPgCool: { value: v3(opts.cool, new Vector3(0.80, 0.90, 1.0)) },
    uPgWall: { value: v3(opts.wall, new Vector3(0.62, 0.60, 0.56)) },
    uPgFloor: { value: v3(opts.floor, new Vector3(0.16, 0.16, 0.17)) },
    uPgLit: { value: opts.lit ?? 0.55 },
    uPgSeed: { value: opts.seed ?? 0 },
    uPgStrength: { value: opts.strength ?? 1 },
    uPgBlinds: { value: opts.blinds ?? 1 },
    uPgFres: { value: opts.fresnel ?? 1 },
    uPgDay: { value: opts.day ?? 1 },
  };
  m.userData.campusProbe = opts.probe ?? true;
  m.userData.parallaxGlass = U; // live-tweakable uniforms (e.g. night: uPgDay 0, uPgLit 0.7)
  U.day0 = { day: U.uPgDay.value, lit: U.uPgLit.value, strength: U.uPgStrength.value };
  PG_ALL.add(U); pgNight(U);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>' + PG_VERT_HEAD)
      .replace('#include <project_vertex>', '#include <project_vertex>' + PG_VERT_BODY);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>' + PG_FRAG_HEAD)
      .replace('#include <emissivemap_fragment>', PG_FRAG_EMISSIVE)
      .replace('#include <lights_fragment_end>', PG_FRAG_FRESNEL);
  };
  m.customProgramCacheKey = () => 'campus_parallax_glass_v1';
  return m;
}

/**
 * See-through architectural glazing for enterable interiors (see header).
 * @param {object} opts
 *   tint      glass body colour (default pale green-grey)
 *   edge      edge tint at grazing angles (default green-blue)
 *   minAlpha  head-on opacity (default 0.10), maxAlpha grazing opacity (default 0.82), power Schlick exponent (default 5)
 *   envMapIntensity, name, params (extra MeshStandardMaterial params)
 */
export function clearArchGlassMaterial(opts = {}) {
  const m = new MeshStandardMaterial({
    color: opts.tint ?? 0xc8dcd6, roughness: opts.roughness ?? 0.04, metalness: opts.metalness ?? 0.0,
    envMapIntensity: opts.envMapIntensity ?? 1.6, transparent: true, depthWrite: false, side: DoubleSide, opacity: 1,
    ...(opts.params || {}),
  });
  m.name = opts.name ?? 'campus_clear_glass';
  const U = {
    uCgMin: { value: opts.minAlpha ?? 0.10 },
    uCgMax: { value: opts.maxAlpha ?? 0.82 },
    uCgPow: { value: opts.power ?? 5.0 },
    uCgEdge: { value: v3(opts.edge, new Vector3(0.52, 0.76, 0.72)) },
  };
  m.userData.campusProbe = opts.probe ?? true;
  m.userData.clearGlass = U;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uCgMin, uCgMax, uCgPow; uniform vec3 uCgEdge;')
      .replace('#include <opaque_fragment>', `{
        float cgC = clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0);
        float cgF = pow(1.0 - cgC, uCgPow);
        diffuseColor.a = mix(uCgMin, uCgMax, cgF) * opacity;
        outgoingLight = mix(outgoingLight, outgoingLight * uCgEdge * 1.25, clamp(cgF * 1.4, 0.0, 1.0));
      }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'campus_clear_glass_v1';
  return m;
}

/** Convenience: swap every glass-like material in a group (name/userData match or a predicate) for one of the above. */
export function upgradeGlass(group, make = () => parallaxGlassMaterial(), test = (mat) => /glass/i.test(mat.name || '')) {
  const cache = new Map();
  let n = 0;
  group.traverse((o) => {
    if (!o.isMesh) return;
    const swap = (mat) => {
      if (!mat || !test(mat)) return mat;
      if (!cache.has(mat)) cache.set(mat, make(mat));
      n++;
      return cache.get(mat);
    };
    o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material);
  });
  return n;
}
