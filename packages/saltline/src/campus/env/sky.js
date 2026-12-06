// Campus sky and light (hifi-campus, both the shooter `/` and ?walk=1): Poly Haven HDRIs (CC0, 2k, tonemapped to jpg by tools
// offline) replace Saltline's procedural stormy harbour deck.
// URL: ?tod=morning|noon|afternoon|sunset|overcast|night (default afternoon: warm low sun on red brick, clear blue sky),
// ?exposure=1.0.
// applyEarly() may run before render init (walk.js does; it mutates the shared sun/fog constants). installSky(G) runs after the
// level exists and re-applies the preset to the live renderer too (sun light colour/intensity/direction, sky + post sun uniforms,
// fog/horizon constants) and drops Saltline's harbour thunder flashes, so the shooter gets the same daylight as walk mode.
//
// Day/night (team world): setTod(G, name) switches the preset live in well under a second, with uniforms only: the night
// "moon" is the same directional sun light (same light count), the sky texture / PMREM environment are swapped for ones
// prepared at load (same 256 px cube-UV size, so no material changes program), the post tune (exposure, bloom, flare, haze)
// is set from the preset, the lamps (hifi/night.js), parallax glass (hotspots/lib/glass.js) and context windows
// (env/ctx-material.js) flip their night uniforms, and the reflection probes are re-captured over the next ~70 frames.
// Night sky: Poly Haven "Qwantani Night (Pure Sky)" (CC0), darkened, cooled and with its stars kept sharp by
// tools/alt-world/night-sky.py. hifi/index.js binds N (walk + shooter) to toggle and exposes window.__tod(name).
import { Mesh, PMREMGenerator, Scene, SRGBColorSpace, TextureLoader, LinearFilter, Color, EquirectangularReflectionMapping, Vector3 } from 'three';
import { Z0, T0 } from '../../game/common.js';
import { lampsFor, setLamps } from '../hifi/night.js';
import { canWait } from '../hifi/texture-hold.js';
import { setGlassNight } from '../hotspots/lib/glass.js';
import { setCtxNight } from './ctx-material.js';
import { setTreeNight } from './trees.js';

const BASE = import.meta.env.BASE_URL + 'campus/env/sky/';
const D = Math.PI / 180;
// az = compass bearing of the sun (deg, clockwise from north); hdriAz/el = where the sun sits in the source image
// optional: zenith (T0.zenith), ground (env capture below the horizon), tune (render.js post TUNE overrides), viewKey
// (viewmodel key light), hazeK (x the hifi far haze), night (lamps + lit windows)
export const PRESETS = {
  morning: { file: 'qwantani_mid_morning_puresky', az: 150, el: 40.1, hdriAz: 36.05, sun: [1.0, 0.95, 0.85], power: 7, exp: 1.0, env: 0.9, haze: [0.62, 0.7, 0.8], gain: 1.8 },
  noon: { file: 'qwantani_noon_puresky', az: 180, el: 49.8, hdriAz: 36.18, sun: [1.0, 0.97, 0.9], power: 8, exp: 0.95, env: 0.9, haze: [0.64, 0.72, 0.82], gain: 1.8 },
  afternoon: { file: 'qwantani_late_afternoon_puresky', az: 235, el: 19.1, hdriAz: 36.13, sun: [1.0, 0.84, 0.64], power: 6.5, exp: 1.05, env: 0.9, haze: [0.7, 0.73, 0.8], gain: 1.7 },
  sunset: { file: 'qwantani_sunset_puresky', az: 255, el: 6.1, hdriAz: 36.03, sun: [1.0, 0.6, 0.32], power: 5, exp: 1.2, env: 0.8, haze: [0.7, 0.55, 0.5], gain: 1.8 },
  overcast: { file: 'kloofendal_overcast_puresky', az: 150, el: 22.6, hdriAz: 33.0, sun: [0.85, 0.9, 1.0], power: 0.8, exp: 1.1, env: 1.3, haze: [0.68, 0.71, 0.75], gain: 1.8 },
  // moonlight from the south-east (the image has no moon); hdriAz turns the image's town glow (u ~ 0.62) to the east, where
  // Lafayette is
  night: {
    // fill: moon 0.27, sky light x1.4, exposure 1.07 (owner: halfway back from the round-6b fill, which read too bright in
    // Chauncey). Moon, sky fill and ground bounce are a near-neutral, very slightly cool grey (the strong blue looked off):
    // envSat desaturates the sky image for the lighting capture only (the visible sky keeps its colour)
    file: 'qwantani_night_puresky', az: 150, el: 38, hdriAz: 103.2, sun: [0.75, 0.8, 0.9], power: 0.27, exp: 1.07, env: 1.4, envSat: 0.3,
    haze: [0.026, 0.029, 0.035], gain: 1.0, zenith: [0.01, 0.015, 0.03], ground: [0.029, 0.03, 0.033], hazeK: 2.2, viewKey: 0.25, night: true,
    tune: { volSigma: 0.006, volAmbient: 0.5, volSunScale: 0.6, bloom: 0.16, bloomMix: 0.7, flare: 0, streak: 0.05, maxExposure: 1.7, minExposure: 0.6 },
  },
};
const DAY_GROUND = [0.3, 0.32, 0.27], DAY_ZENITH = [0.16, 0.34, 0.66];

const q = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
export const TOD = PRESETS[q.get('tod')] ? q.get('tod') : 'afternoon';
let cur = TOD;
let P = PRESETS[TOD];
/** the preset the N key flips to from `name` (night <-> the start preset, or afternoon when starting at night) */
export const otherTod = (name = cur) => (name === 'night' ? (TOD === 'night' ? 'afternoon' : TOD) : 'night');
export const currentTod = () => cur;
/** team world: fn(night) now and on every time-of-day change (N key, ?tod=), e.g. a material uniform that differs at night.
 *  Returns an unsubscribe function. Costs nothing per frame. */
const lookFns = new Set();
export function onTodLook(fn) { lookFns.add(fn); try { fn(!!P.night); } catch (e) { console.warn('[sky] onTodLook', e); } return () => lookFns.delete(fn); }
const EXP_Q = parseFloat(q.get('exposure')) || 1;
// world frame: x east, z south. Direction TO the sun.
const sunDir = (p = P) => {
  const e = p.el * D, a = p.az * D;
  return new Vector3(Math.cos(e) * Math.sin(a), Math.sin(e), -Math.cos(e) * Math.cos(a)).normalize();
};

export function applyEarly() {
  Z0.dir.copy(sunDir());
  Z0.color.setRGB(...P.sun);
  Z0.intensity = P.power;
  T0.fog.setRGB(...P.haze).multiplyScalar(0.8);
  T0.zenith.setRGB(...(P.zenith || DAY_ZENITH));
  T0.horizon.setRGB(...P.haze);
  T0.horizonAway.setRGB(...P.haze);
}

// yaw so the HDRI's sun lands on our sun azimuth: world atan2(z,x) of sun vs the image's phi
const yaw = (p = P) => { const s = sunDir(p); return Math.atan2(s.z, s.x) - p.hdriAz * D; };

const FRAG = `// SALTLINE_SKY
uniform sampler2D tSky; uniform float uYaw, uGain, uSat; uniform vec3 uHaze, uGround;
varying vec3 vDir;
void main(){
  vec3 d = normalize(vDir);
  vec2 uv = vec2((atan(d.z, d.x) - uYaw) / 6.2831853 + 0.5, 0.5 + asin(clamp(d.y, -1.0, 1.0)) / 3.14159265);
  vec3 c = texture2D(tSky, vec2(fract(uv.x), uv.y)).rgb * uGain;
  c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, uSat); // 1 for the visible sky; preset envSat in the env capture
  float hz = exp(-max(d.y, 0.0) * 9.0);
  c = mix(c, uHaze, hz * 0.45);                      // gentle haze toward the horizon (sky keeps its natural blue)
  c = mix(c, uGround, smoothstep(0.0, -0.12, d.y));   // below horizon: ground bounce colour (env capture)
  gl_FragColor = vec4(max(c, vec3(0.0)), 1.0);
}`;

// Live renderer: sun light, cached sun vectors/colours, sky/post uniforms that cloned Z0 at init, thunder flashes.
function applyLive(G) {
  applyEarly();
  const R = G.render;
  if (R.sun) {
    R.sun.color.copy(Z0.color);
    R.sun.intensity = Z0.intensity;
  }
  if (R.sunDir && R.sunDir.copy) R.sunDir.copy(Z0.dir);
  const fix = (u) => {
    if (!u) return;
    if (u.uSunDir && u.uSunDir.value && u.uSunDir.value.copy) u.uSunDir.value.copy(Z0.dir);
    if (u.uSunCol && u.uSunCol.value && u.uSunCol.value.copy) u.uSunCol.value.copy(Z0.color);
    if (u.uZen && u.uZen.value && u.uZen.value.isColor) u.uZen.value.copy(T0.zenith);
    if (u.uHor && u.uHor.value && u.uHor.value.isColor) u.uHor.value.copy(T0.horizon);
    if (u.uHorAway && u.uHorAway.value && u.uHorAway.value.isColor) u.uHorAway.value.copy(T0.horizonAway);
    if (u.uFlash) u.uFlash.value = 0;
    if (u.uThunder) u.uThunder.value = 0;
  };
  if (R.sky && R.sky.material) fix(R.sky.material.uniforms);
  // post passes cloned Z0 at init: walk the scene-independent post materials we can reach
  try { G.scene.traverse((o) => { const m = o.material; if (m && m.uniforms) fix(m.uniforms); }); } catch { /* best effort */ }
  if (R.post && R.post.materials) try { for (const m of Object.values(R.post.materials)) if (m && m.uniforms) fix(m.uniforms); } catch { /* best effort */ }
  if (G.scene.fog && G.scene.fog.color) G.scene.fog.color.copy(T0.fog);
  if (G.events && G.events.emit && !G.events.__noThunder) {
    const emit = G.events.emit.bind(G.events);
    G.events.emit = (e, t) => (e === 'thunder' ? undefined : emit(e, t));
    G.events.__noThunder = true;
  }
}

// one PMREMGenerator for the sky env and the reflection probes (hifi/probes.js), never disposed: its programs stay compiled
let pm = null;
export const sharedPmrem = (gl) => pm || (pm = new PMREMGenerator(gl));

const loaded = {}, texs = {}; // preset name -> Promise<{ tex, env }>, Promise<Texture>
// `later`: nobody is waiting for this sky yet (the other time of day, loaded ahead), so a slow line may hold it back (hifi/texture-hold.js)
const loadTex = (name, later = false) => texs[name] || (texs[name] = new Promise((res, rej) => new TextureLoader().load(BASE + PRESETS[name].file + '.jpg', res, undefined, later ? canWait(rej) : rej)).then((tex) => {
  tex.colorSpace = SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = tex.magFilter = LinearFilter; tex.mapping = EquirectangularReflectionMapping;
  return tex;
}));
// image-based lighting from a dome showing preset `name` (a clone of the sky material with its own uniform values)
function captureEnv(G, name, tex) {
  const R = G.render, mat = R.sky.material, p = PRESETS[name];
  const m2 = mat.clone();
  m2.uniforms = { ...mat.uniforms, tSky: { value: tex }, uYaw: { value: yaw(p) }, uGain: { value: p.gain }, uSat: { value: p.envSat ?? 1 }, uHaze: { value: new Color().setRGB(...p.haze) }, uGround: { value: new Color().setRGB(...(p.ground || DAY_GROUND)) } };
  const s = new Scene(), env = new Mesh(R.sky.geometry, m2);
  env.frustumCulled = false; s.add(env);
  return sharedPmrem(R.renderer).fromScene(s, 0, 0.1, 100).texture;
}
function prepare(G, name, later = false) {
  return (loaded[name] = loaded[name] || loadTex(name, later).then((tex) => ({ tex, env: captureEnv(G, name, tex) })));
}

// render.js post TUNE keys a preset may override, and the day values to restore
const TUNE_KEYS = ['volSigma', 'volAmbient', 'volSunScale', 'bloom', 'bloomMix', 'flare', 'streak', 'maxExposure', 'minExposure'];
let tune0 = null, viewKey0;
function applyLook(G) {
  const R = G.render, tune = R.tune;
  if (tune) {
    if (!tune0) tune0 = Object.fromEntries(TUNE_KEYS.map((k) => [k, tune[k]]));
    for (const k of TUNE_KEYS) if (tune0[k] !== undefined) tune[k] = P.tune && P.tune[k] !== undefined ? P.tune[k] : tune0[k];
  }
  if (viewKey0 === undefined) viewKey0 = R.viewKey;
  R.viewKey = P.viewKey !== undefined ? P.viewKey : viewKey0;
  R.exposure = P.exp * EXP_Q;
  G.todHaze = P.hazeK || 1; // hifi/index.js atmo(): x the far haze
  // lamps, parallax glass, context windows
  setLamps(lampsFor(cur), !!P.night);
  setTreeNight(!!P.night);
  setGlassNight(!!P.night);
  setCtxNight(!!P.night);
  for (const fn of lookFns) { try { fn(!!P.night); } catch (e) { console.warn('[sky] onTodLook', e); } }
}

export async function installSky(G) {
  const R = G.render;
  if (!R || !R.sky) return;
  applyLive(G);
  const tex = await loadTex(TOD);
  const mat = R.sky.material;
  Object.assign(mat.uniforms, {
    tSky: { value: tex }, uYaw: { value: yaw() }, uGain: { value: P.gain }, uSat: { value: 1 },
    uHaze: { value: new Color().setRGB(...P.haze) }, uGround: { value: new Color().setRGB(...(P.ground || DAY_GROUND)) },
  });
  mat.fragmentShader = FRAG;
  mat.needsUpdate = true;
  try {
    const env = captureEnv(G, TOD, tex);
    loaded[TOD] = Promise.resolve({ tex, env });
    G.scene.environment = env;
    G.scene.environmentIntensity = P.env;
    R.env = env;
  } catch (e) { console.error('[env] environment capture failed', e); }
  applyLook(G);
  // the other side of the N toggle, ready before anyone presses it (texture + PMREM env: ~1 frame of GPU work)
  setTimeout(() => prepare(G, otherTod(TOD), true).catch((e) => console.warn('[env] alt sky failed', e)), 1500);
  G.setTod = (name) => setTod(G, name);
}

/**
 * Switch the time-of-day preset live (uniforms, textures prepared at load; no shader recompiles, same light count).
 * @returns Promise<{ tod, ms }> ms = time spent on the switch itself (after the textures are ready)
 */
export async function setTod(G, name) {
  const R = G.render;
  if (!R || !R.sky || !PRESETS[name]) return null;
  if (name === cur) return { tod: cur, ms: 0 };
  const c = await prepare(G, name);
  const t0 = performance.now();
  cur = name; P = PRESETS[name];
  applyLive(G);
  const u = R.sky.material.uniforms;
  if (u.tSky) {
    u.tSky.value = c.tex; u.uYaw.value = yaw(); u.uGain.value = P.gain;
    u.uHaze.value.setRGB(...P.haze); u.uGround.value.setRGB(...(P.ground || DAY_GROUND));
  }
  G.scene.environment = c.env;
  G.scene.environmentIntensity = P.env;
  R.env = c.env;
  const vs = R.tune && R.tune.volSky;
  if (vs && vs.tex) { vs.tex = c.tex; vs.yaw = u.uYaw.value; vs.gain = P.gain; vs.haze = u.uHaze.value; }
  applyLook(G);
  const ms = performance.now() - t0;
  // reflections follow over the next frames
  import('../hifi/probes.js').then((m) => m.recaptureProbes(G)).catch(() => {});
  return { tod: cur, ms: +ms.toFixed(2) };
}
