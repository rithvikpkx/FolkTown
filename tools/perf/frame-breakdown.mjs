/**
 * What one frame of the hifi campus map costs, pass by pass, at fixed poses: the draws and triangles
 * sent to the GPU split by pass (main, shadow, view, post, other) and by what drew them (terrain,
 * roads, lamps, street furniture, massing, trees, hotspots, ...), the top owners, the scene-graph
 * size, the lit materials whose program is re-resolved every frame (program churn), the real 3D
 * minimap, a screenshot, and main-thread milliseconds over a fixed path at a CPU throttle (total,
 * render, each pass, shadow, minimap, other). Headless fps is not a metric here: it swings 40-100 at
 * one pose. Draws, triangles and main-thread ms are.
 *
 * Usage (every browser run holds the outer perf lock and an ft-lock slot, one run at a time):
 *   lockf -k tools/shots/perf/.browser.lock tools/hifi/ft-lock.sh node tools/perf/frame-breakdown.mjs
 *     [--label base] [--mode shooter,walk] [--poses spawn,campus-air,chauncey,rivn-mid]
 *     [--tod noon,night] [--path-tod noon] [--extra '&farpack=0'] [--no-path] [--no-shots]
 *     [--rate 4] [--hold 60] [--pan 180] [--profile] [--headful] [--no-isolate] [--no-pin]
 *     [--live-poses] [--settle-min 4] [--settle-max 60] [--settle-quiet 2] [--settle-frames 480]
 *     [--fixed-frames 2000]
 *   lockf -k tools/shots/perf/.browser.lock tools/hifi/ft-lock.sh node tools/perf/frame-breakdown.mjs --resolve-poses
 *   node tools/perf/frame-breakdown.mjs --compare <labelA> <labelB>      (offline: no browser, no lock)
 *
 * Env: DIST, the build to serve (default packages/saltline/dist; packages/saltline/dist-perf is an
 * unminified one, which gives readable --profile names); BUILD_COMMIT, the commit DIST was built
 * from (recorded as is: a build carries no stamp, and the worktree's HEAD may have moved on).
 *
 * Writes tools/shots/perf/<label>/: breakdown.json (rewritten after every pose),
 * <mode>-<pose>-<tod>.png, and profile-<mode>-<pose>-<tod>.cpuprofile with --profile. --compare
 * writes compare-<A>-vs-<B>.json and diff-vs-<A>-<mode>-<pose>-<tod>.png (|A - B| x 4) into B's
 * folder. --resolve-poses writes tools/perf/poses.json: each pose's source and its absolute camera
 * (x, y, z, lx, ly, lz, fov, ground), resolved once with __G.terrain.heightAt; runs use those
 * numbers (--live-poses resolves again) and warn when the live ground moved by more than 0.05 m.
 *
 * Method:
 * - Modes: shooter = index.html?autostart=1&enemies=off (the game players get, no bots); walk =
 *   ?walk=1 (no weapon, bots or HUD, but it keeps the 3D minimap). Both add
 *   q=high&noaudio=1&dynres=0&tod=noon&step=1&dt=0.016667
 *   and --extra. A fresh tab (1280 x 720, dpr 1, real GPU through ANGLE/Metal, vsync off) per
 *   mode x pose. Cross-origin isolated for 5 us timers: the game never reads crossOriginIsolated or
 *   SharedArrayBuffer, so it takes the same code path.
 * - Step mode: the loop draws only while window.__step > 0 and counts it down (boot.js), so
 *   __step = 1e9 runs freely and __step = n draws exactly n frames; stepCheck in the JSON shows it
 *   (0 frames while __step = 0, exactly 5 for __step = 5). The camera and the player are driven from
 *   __G.bench.frame (after physics, before render): the player stands on the ground under the
 *   camera with zero velocity (the sun's shadow follows it), and is put back there before the level
 *   update too (--no-pin: not), since physics clamps it to the play bounds.
 * - Settling (unthrottled): until the frame's draw count, per shadow-refresh parity, is unchanged
 *   for 2 s, at least 4 s and 480 frames (auto-exposure), the env probes are done, no late module
 *   build is running, no deferred module is still due here (within its buildAt of the camera, as
 *   hotspots.js decides) and no interior is pending within its radius; at most 60 s (capHit).
 * - Breakdown: renderBufferDirect is wrapped for exactly 2 frames, aligned so that the first one
 *   refreshes the shadow map (q=high refreshes every other frame). Draws and triangles per draw are
 *   three's own counters (renderer.info deltas); points and lines are draws with 0 triangles, counted
 *   as prims too. Passes by camera, never by scene: scene === null is shadow, render.camera main,
 *   render.viewCamera view, an orthographic camera post, anything else other:<type:name>.
 * - Program churn: the distinct materials of visible meshes, points, lines and sprites whose
 *   renderer properties carry a lightsStateVersion; churn = how many changed over one frame (median
 *   of 3 frames), lit = how many need lights.
 * - Screenshot: after the breakdown, __G.time.t is set to a fixed value (1000 s, then 2000 s ...,
 *   always forward), exactly 2 frames are drawn at the same shadow parity, then a PNG is captured.
 *   The HUD's random student ID is re-rolled once per tab with a seeded Math.random (same name and
 *   avatar every run). Grass and tree sway follow the wall clock (G.campusTick), so some noise
 *   remains.
 * - --fixed-frames n, for pixel comparisons (off by default; without it every default here is
 *   unchanged): each settle steps exactly to the next multiple of 100 frames at least n on (the
 *   adaptive checks are still read, and warned about when not met), the time-of-day switch runs no
 *   free frames (the probes recapture inside the settle), and the path warm-up is 120 frames, not 2 s.
 *   Before each shot the weapon is reset through the game's API (__G.weapon.reset(): idle, no
 *   inspect, springs at rest), its own clocks are pinned through __G.weapon.debug.S (t = 100,
 *   breath = 0: hands.js adds to both every frame and its reset keeps them) and it is snapped; for the
 *   shot frames every uTime uniform (material.uniforms, material.userData and the program uniforms
 *   an onBeforeCompile added) is held at one value by an accessor that drops the game's writes (the
 *   wind clocks fed performance.now(): grass, vegetation.js via hifi/index.js; trees and furniture,
 *   env/trees.js windTime, written again by hotspot onBeforeRender pumps during the render; the
 *   fountain sprays), and the textures whose offset moved in the frame before are held at offset 0
 *   (Loeb fountain normal map, engineering fountain sheets, pool water). Not pinned: the bell tower
 *   clock hands (belltower.js, the real time of day, steps once a minute). The
 *   same frame is then captured again with the weapon and arms hidden,
 *   <mode>-<pose>-<tod>-noweapon.png, which gives --compare a gun mask (per pose, the union over
 *   its tods, A and B): rmse inside it and outside.
 * - Path, at --rate x CPU throttle: 2 s of free frames, then exactly hold + pan frames indexed by
 *   frame number: hold the pose, then yaw by 35 deg x sin(2 pi j / pan) while walking forward at
 *   1.5 m/s (campus-air flies at 15 m/s, the player on the ground below). Per frame: total = the game's
 *   rAF callback, render = render.frame, each pass inside renderer.render (by camera, without the
 *   shadow map and nested renders), shadow = shadowMap.render, minimap = __minimap.update,
 *   other = total - render - minimap, and scene.updateMatrixWorld per pass. Kept in typed arrays in
 *   the page; no DevTools traffic during the timed frames. path.late: the late builds before and
 *   after (a module built during the path is a hitch that is not the renderer's).
 * - Last, per tab: warm = __hifi.warm {scans, scansSkipped, foundBy, foundLate, late, pending}
 *   (those that exist) and the count of __hifi.hot.late.built; with them warm.farPack, a copy of
 *   __hifi.hot.farPack (packs, proxy blocks, same-material merges, reverted modules), and
 *   warm.freeze, __hifi.hot.freeze.report() when ?frfreeze=1 is on, and warm.shadowLazy,
 *   __hifi.shadowLazy.stats when ?frshlazy=1 is on (refreshes by reason, frames kept); path.lazy
 *   holds the same counts over the timed path alone, and path.hold / path.pan the refresh frames
 *   and mean ms of each part.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import {
  HEIGHT,
  launchChrome,
  note,
  onExit,
  ROOT,
  servePage,
  sleep,
  stopChrome,
  until,
  WIDTH,
} from '../net/browser-kit.mjs';
import { max, mean, percentile, rounded } from '../net/perf-stats.mjs';

const OUT = join(ROOT, 'tools/shots/perf');
const POSES_FILE = join(ROOT, 'tools/perf/poses.json');
const DT = 0.016667;
const CAP = 4096;
const MODES = {
  shooter: 'autostart=1&enemies=off',
  walk: 'walk=1',
};
const TODS = ['noon', 'night'];

// ---------------------------------------------------------------------------------------------
// Arguments

const argv = process.argv.slice(2);

const USAGE = `tools/perf/frame-breakdown.mjs: what one frame of the hifi campus costs, pass by pass.

  lockf -k tools/shots/perf/.browser.lock tools/hifi/ft-lock.sh node tools/perf/frame-breakdown.mjs [options]
  node tools/perf/frame-breakdown.mjs --compare <labelA> <labelB>    (offline: no browser, no lock)
  lockf -k tools/shots/perf/.browser.lock tools/hifi/ft-lock.sh node tools/perf/frame-breakdown.mjs --resolve-poses

Options (defaults in brackets):
  --label <name>        output folder tools/shots/perf/<name>/ [run-<utc stamp>]
  --mode <list>         shooter,walk [shooter]
  --poses <list>        spawn,campus-air,chauncey,chauncey-air,rivn-mid [spawn,campus-air,chauncey,rivn-mid]
  --tod <list>          noon,night [noon,night]
  --path-tod <list>     tods that also run the timed path [noon]
  --extra <params>      appended to the page URL, e.g. '&farpack=0' ['']
  --no-path             skip the timed path
  --no-shots            skip the screenshots
  --rate <n>            CPU throttle for the path [4]
  --hold <frames>       path frames at the pose [60]
  --pan <frames>        path frames walking and panning [180]
  --profile             also record a CPU profile of each path
  --headful             show the browser window
  --no-isolate          serve without COOP/COEP (coarse timers)
  --no-pin              let physics move the player off the camera
  --live-poses          resolve the poses from the live terrain instead of tools/perf/poses.json
  --settle-min <s> [4] --settle-max <s> [60] --settle-quiet <s> [2] --settle-frames <n> [480]
  --fixed-frames <n>    deterministic shots for pixel diffs: fixed frame counts, weapon reset and
                        clocks pinned, wind clocks pinned, a gun mask for --compare [0 = off]
  -h, --help            this text

Env: DIST (build to serve) [packages/saltline/dist]; BUILD_COMMIT (commit DIST was built from, recorded).
`;
const VALUED = [
  'label',
  'mode',
  'poses',
  'tod',
  'path-tod',
  'extra',
  'rate',
  'hold',
  'pan',
  'settle-min',
  'settle-max',
  'settle-quiet',
  'settle-frames',
  'fixed-frames',
];
const BOOLS = [
  'no-path',
  'no-shots',
  'profile',
  'headful',
  'no-isolate',
  'no-pin',
  'live-poses',
  'resolve-poses',
];
if (argv.includes('-h') || argv.includes('--help')) {
  process.stdout.write(USAGE);
  process.exit(0);
}
// Every argument is checked before anything starts: a typo must never turn into a real run.
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  const name = a.startsWith('--') ? a.slice(2) : null;
  let bad = null;
  if (name === 'compare') {
    if (argv.length < i + 3 || argv.slice(i + 1, i + 3).some((x) => x.startsWith('-')))
      bad = '--compare needs two labels';
    i += 2;
  } else if (name !== null && VALUED.includes(name)) {
    if (i + 1 >= argv.length || argv[i + 1].startsWith('--')) bad = `--${name} needs a value`;
    i++;
  } else if (name === null || !BOOLS.includes(name)) {
    bad = `unknown argument ${JSON.stringify(a)}`;
  }
  if (bad) {
    process.stderr.write(`frame-breakdown: ${bad} (see --help)\n`);
    process.exit(2);
  }
}
const flag = (name) => argv.includes(`--${name}`);
function opt(name, def) {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 && i + 1 < argv.length ? argv[i + 1] : def;
}
const list = (s) =>
  String(s)
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);
const num = (name, def) => {
  const v = Number(opt(name, def));
  if (!Number.isFinite(v)) throw new Error(`--${name} needs a number`);
  return v;
};

const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
const A = {
  label: opt('label', `run-${stamp}`),
  modes: list(opt('mode', 'shooter')),
  poses: list(opt('poses', 'spawn,campus-air,chauncey,rivn-mid')),
  tods: list(opt('tod', 'noon,night')),
  pathTods: list(opt('path-tod', 'noon')),
  extra: opt('extra', ''),
  path: !flag('no-path'),
  shots: !flag('no-shots'),
  rate: num('rate', 4),
  hold: Math.round(num('hold', 60)),
  pan: Math.round(num('pan', 180)),
  profile: flag('profile'),
  headful: flag('headful'),
  isolate: !flag('no-isolate'),
  pin: !flag('no-pin'),
  livePoses: flag('live-poses'),
  fixed: Math.max(0, Math.round(num('fixed-frames', 0))),
  settle: {
    minS: num('settle-min', 4),
    maxS: num('settle-max', 60),
    quietS: num('settle-quiet', 2),
    frames: Math.round(num('settle-frames', 480)),
  },
};
if (A.extra && !A.extra.startsWith('&')) A.extra = `&${A.extra}`;
A.pathTods = A.pathTods.filter((t) => A.tods.includes(t));

// ---------------------------------------------------------------------------------------------
// Poses: eye is metres above the ground at the camera (x, z), ty above the ground at the target

const DEFS = {
  spawn: {
    def: { x: 8, eye: 1.7, z: 0, tx: 28, ty: 1.7, tz: 0, fov: 74 },
    file: 'data/zones/hifi-campus.json',
    line: 1,
    key: 'spawns[0]',
    source:
      'the walk/shooter start: zone.spawns[0] = {x: 8, z: 0, yaw: -pi/2}, eye 1.7, looking +x',
    note: 'read at packages/saltline/src/campus/hifi/index.js:333; fov 74 = zi.fov, packages/saltline/src/game/common.js:18',
  },
  'campus-air': {
    def: { x: -200, eye: 420, z: 520, tx: -120, ty: 0, tz: -150, fov: 55 },
    file: 'tools/alt-world-poses.json',
    line: 101,
    key: 'aerial-core',
    source: '{x: -200, eye: 420, z: 520, tx: -120, ty: 0, tz: -150, fov: 55}',
  },
  chauncey: {
    def: { x: 594, eye: 1.7, z: 462, tx: 604, ty: 3, tz: 330, fov: 70 },
    file: 'tools/alt-context/poses.json',
    line: 59,
    key: 'chauncey-st',
    source: '"594,g+1.7,462,604,g+3,330,70"',
  },
  'chauncey-air': {
    def: { x: 250, eye: 70, z: 250, tx: 420, ty: 0, tz: 420, fov: 60 },
    file: 'tools/alt-context/poses.json',
    line: 58,
    key: 'chauncey-air',
    source: '"250,g+70,250,420,g+0,420,60"',
    note: 'optional, not in the default set',
  },
  'rivn-mid': {
    def: { x: 965, eye: 1.7, z: 235, tx: 915, ty: 5, tz: 215, fov: 70 },
    file: 'tools/alt-academic-eng/world-poses.json',
    line: 1298,
    key: 'w-ae-rivn-mid',
    source: '{x: 965, eye: 1.7, z: 235, tx: 915, ty: 5, tz: 215, fov: 70}',
    note: 'x 965 is outside the zone bounds (maxX 800): physics clamps the player to them, so the tool puts it back under the camera before the level update (the sun shadow follows it)',
  },
};

const r3 = (v) => Math.round(v * 1000) / 1000;

/** The absolute pose for `def` given the ground at the camera (g) and at the target (tg). */
function absolute(name, g, tg) {
  const d = DEFS[name];
  const p = d.def;
  return {
    x: r3(p.x),
    y: r3(g + p.eye),
    z: r3(p.z),
    lx: r3(p.tx),
    ly: r3(tg + p.ty),
    lz: r3(p.tz),
    fov: p.fov,
    ground: r3(g),
    targetGround: r3(tg),
    eye: p.eye,
    ty: p.ty,
    air: p.eye > 10,
  };
}

// ---------------------------------------------------------------------------------------------
// The page side: installed once per tab as window.__fb

function pageKit(cfg) {
  if (window.__fb) return window.__fb.ok;
  const G = window.__G;
  const R = G.render;
  const gl3 = R.renderer || G.renderer;
  const info = gl3.info.render;
  const now = () => performance.now();
  const PASS = ['main', 'view', 'post', 'other'];
  const UMW = ['main', 'view', 'post', 'other', 'out'];
  const N = cfg.cap;
  const SCALAR = [
    'total',
    'render',
    'shadow',
    'shadowDraws',
    'shadowTris',
    'refresh',
    'minimap',
    'minimapDrew',
    'draws',
    'tris',
    'playing',
    'extraRaf',
  ];
  const NAMES = [...SCALAR];
  for (const p of PASS) NAMES.push(`${p}Ms`, `${p}Calls`, `${p}Draws`, `${p}Tris`);
  for (const p of UMW) NAMES.push(`umw_${p}Ms`, `umw_${p}N`);
  const S = {};
  for (const k of NAMES) S[k] = new Float64Array(N);
  const F = {
    render: 0,
    shadow: 0,
    shadowDraws: 0,
    shadowTris: 0,
    refresh: 0,
    minimap: 0,
    minimapDrew: 0,
    draws: 0,
    tris: 0,
    pMs: new Float64Array(4),
    pCalls: new Float64Array(4),
    pDraws: new Float64Array(4),
    pTris: new Float64Array(4),
    uMs: new Float64Array(5),
    uN: new Float64Array(5),
  };
  let target = null;
  const reset = () => {
    F.render = F.shadow = F.shadowDraws = F.shadowTris = F.refresh = 0;
    F.minimap = F.minimapDrew = F.draws = F.tris = 0;
    F.pMs.fill(0);
    F.pCalls.fill(0);
    F.pDraws.fill(0);
    F.pTris.fill(0);
    F.uMs.fill(0);
    F.uN.fill(0);
    target = null;
  };
  reset();

  // ---- the pose and the path
  let hold = null;
  const path = { on: false, n: 0, i: 0, plan: null, t0: 0, t1: 0, lazy0: null, lazy1: null };
  // ?frshlazy=1: the lazy shadow map's counts (hifi/shadow-lazy.js) when the path starts and ends
  // (lists copied: with ?frshcheck=1, staleWhy and hardWhy)
  const lazySnap = () => {
    const s = window.__hifi?.shadowLazy?.stats;
    if (!s) return null;
    const o = {};
    for (const [k, v] of Object.entries(s)) o[k] = Array.isArray(v) ? v.slice() : v;
    return o;
  };
  const drift = { max: 0, last: 0, n: 0, sum: 0 };
  const planAt = (i) => {
    const P = path.plan;
    const b = P.base;
    if (i < P.hold) return b;
    const j = i - P.hold;
    const dx = b.lx - b.x;
    const dy = b.ly - b.y;
    const dz = b.lz - b.z;
    const hl = Math.hypot(dx, dz) || 1;
    const s = P.speed * P.dt * (j + 1);
    const x = b.x + (dx / hl) * s;
    const z = b.z + (dz / hl) * s;
    const y = b.air || !G.terrain ? b.y : G.terrain.heightAt(x, z) + b.eye;
    const th = ((35 * Math.PI) / 180) * Math.sin((2 * Math.PI * j) / P.pan);
    const c = Math.cos(th);
    const sn = Math.sin(th);
    return { x, y, z, lx: x + dx * c + dz * sn, ly: y + dy, lz: z - dx * sn + dz * c, fov: b.fov };
  };
  const current = () => {
    if (!target) target = path.on && path.i < path.n ? planAt(path.i) : hold;
    return target;
  };
  const cam = R.camera;
  const aim = (p) => {
    cam.position.set(p.x, p.y, p.z);
    cam.lookAt(p.lx, p.ly, p.lz);
    if (cam.fov !== p.fov) {
      cam.fov = p.fov;
      cam.updateProjectionMatrix();
    }
  };
  const pin = (p, measure) => {
    const pl = G.player;
    if (!pl?.pos) return;
    const y = G.terrain ? G.terrain.heightAt(p.x, p.z) : pl.pos.y;
    if (measure) {
      const d = Math.hypot(pl.pos.x - p.x, pl.pos.z - p.z);
      drift.max = Math.max(drift.max, d);
      drift.last = d;
      drift.sum += d;
      drift.n++;
    }
    pl.pos.set(p.x, y, p.z);
    pl.vel?.set(0, 0, 0);
    if (typeof pl.yaw === 'number') pl.yaw = Math.atan2(-(p.lx - p.x), -(p.lz - p.z));
    if (typeof pl.pitch === 'number') {
      pl.pitch = Math.atan2(p.ly - p.y, Math.hypot(p.lx - p.x, p.lz - p.z));
    }
  };
  // --fixed-frames: the world clocks are pinned for the shot frames. uTime uniforms fed
  // performance.now() (grass through the level tick; trees and furniture again inside the hotspot
  // onBeforeRender pumps, during the render; fountains) get an accessor whose setter drops the
  // game's writes, and textures whose offset moved in the frame before (fountain and pool water
  // scrolls) are held at offset 0 the same way; both are restored after the shot frames
  let lastWind = null;
  const pinProp = (o, k, v) =>
    Object.defineProperty(o, k, {
      configurable: true,
      enumerable: true,
      get: () => v,
      set: () => {},
    });
  const unpinProp = (o, k, v) => {
    const d = Object.getOwnPropertyDescriptor(o, k);
    if (d?.get) {
      delete o[k];
      o[k] = v;
    }
  };
  const worldOn = (w) => {
    for (const u of w.list) pinProp(u, 'value', w.value);
    for (const t of w.tex) {
      pinProp(t.offset, 'x', 0);
      pinProp(t.offset, 'y', 0);
    }
  };
  const worldOff = (w) => {
    for (const u of w.list) unpinProp(u, 'value', w.value);
    for (const t of w.tex) {
      unpinProp(t.offset, 'x', 0);
      unpinProp(t.offset, 'y', 0);
    }
  };
  G.bench = {
    frame() {
      const p = current();
      if (!p) return;
      pin(p, false);
      aim(p);
    },
  };
  const lvl = G.level;
  const lvlUpdate = lvl.update;
  lvl.update = function (...args) {
    const p = current();
    if (p && cfg.pin) pin(p, true);
    return lvlUpdate.apply(this, args);
  };

  // ---- wrappers: render.frame, renderer.render (by camera), shadowMap.render, updateMatrixWorld
  const stack = [];
  const passOf = (camera) => {
    if (camera === R.camera) return 0;
    if (camera === R.viewCamera) return 1;
    if (camera?.isOrthographicCamera) return 2;
    return 3;
  };
  const umwWrapped = new WeakSet();
  const wrapUmw = (obj) => {
    umwWrapped.add(obj);
    const orig = obj.updateMatrixWorld;
    obj.updateMatrixWorld = function (force) {
      const t0 = now();
      try {
        return orig.call(this, force);
      } finally {
        const top = stack[stack.length - 1];
        const k = top ? top.pass : 4;
        F.uMs[k] += now() - t0;
        F.uN[k]++;
      }
    };
  };
  wrapUmw(G.scene);
  const frameOrig = R.frame;
  R.frame = function (dt) {
    const t0 = now();
    try {
      return frameOrig.call(this, dt);
    } finally {
      F.render += now() - t0;
      F.draws = info.calls;
      F.tris = info.triangles;
    }
  };
  const renderOrig = gl3.render;
  gl3.render = function (scene, camera) {
    if (scene && !umwWrapped.has(scene)) wrapUmw(scene);
    const fr = { pass: passOf(camera), t0: now(), child: 0, cCalls: 0, cTris: 0 };
    const c0 = info.calls;
    const tr0 = info.triangles;
    stack.push(fr);
    try {
      return renderOrig.call(this, scene, camera);
    } finally {
      stack.pop();
      const dur = now() - fr.t0;
      const dc = info.calls - c0;
      const dt = info.triangles - tr0;
      const k = fr.pass;
      F.pMs[k] += dur - fr.child;
      F.pCalls[k]++;
      F.pDraws[k] += dc - fr.cCalls;
      F.pTris[k] += dt - fr.cTris;
      const up = stack[stack.length - 1];
      if (up) {
        up.child += dur;
        up.cCalls += dc;
        up.cTris += dt;
      }
    }
  };
  const sm = gl3.shadowMap;
  const smOrig = sm.render;
  sm.render = function (lights, scene, camera) {
    const would = sm.enabled && (sm.autoUpdate || sm.needsUpdate) && lights?.length > 0;
    const t0 = now();
    const c0 = info.calls;
    const tr0 = info.triangles;
    try {
      return smOrig.call(this, lights, scene, camera);
    } finally {
      const dur = now() - t0;
      const dc = info.calls - c0;
      const dt = info.triangles - tr0;
      F.shadow += dur;
      F.shadowDraws += dc;
      F.shadowTris += dt;
      if (would) F.refresh = 1;
      const up = stack[stack.length - 1];
      if (up) {
        up.child += dur;
        up.cCalls += dc;
        up.cTris += dt;
      }
    }
  };
  const MM = window.__minimap;
  if (MM?.update) {
    const mmOrig = MM.update;
    MM.update = function (...args) {
      const t0 = now();
      let drew = false;
      try {
        drew = mmOrig.apply(this, args);
        return drew;
      } finally {
        F.minimap += now() - t0;
        if (drew) F.minimapDrew = 1;
      }
    };
  }

  // ---- the breakdown: renderBufferDirect on both renderers, for a few frames
  let bd = null;
  let cur = null;
  const hotGroups = new Map();
  const owners = new WeakMap();
  const nm = (o) => o.name || o.type;
  const LAMP = /^(roads_night|roads_halo|street_lamp)/;
  const TOP = {
    campus_ground: 'terrain',
    hifi_roads: 'roads',
    hifi_street: 'street furniture',
    hifi_massing: 'ctx-massing',
    campus_trees: 'vegetation/trees',
    campus_grass: 'vegetation/grass',
  };
  const ownerOf = (obj) => {
    let c = owners.get(obj);
    if (c) return c;
    const chain = [];
    let hot = null;
    for (let o = obj; o; o = o.parent) {
      if (!hot && hotGroups.has(o)) hot = hotGroups.get(o);
      chain.push(o);
    }
    const root = G.level?.root;
    const li = root ? chain.indexOf(root) : -1;
    const below = li > 0 ? chain.slice(0, li) : chain.slice(0, Math.max(1, chain.length - 1));
    const top = below[below.length - 1] || obj;
    const sub = below.length > 1 ? below[below.length - 2] : null;
    const names = below.map((o) => o.name || '');
    let cat;
    if (names.some((n) => LAMP.test(n))) cat = 'lamps/night';
    else if (names.some((n) => /^hotspot_proxy/.test(n))) cat = 'hotspot far proxies';
    else if (hot) cat = /^(ae|dp)-/.test(hot) ? 'hotspots:academic-eng' : 'hotspots:other';
    else if (li > 0 && top.name === 'hifi_street') cat = 'street furniture';
    else cat = TOP[top.name] || (li > 0 ? nm(top) : `scene:${nm(top)}`);
    const owner = hot
      ? `hot:${hot}`
      : `${li > 0 ? '' : 'scene:'}${nm(top)}${sub ? `>${nm(sub)}` : ''}`;
    c = { owner, cat };
    owners.set(obj, c);
    return c;
  };
  const rtIds = new WeakMap();
  let rtN = 0;
  const rtOf = () => {
    const rt = gl3.getRenderTarget();
    if (!rt) return 'canvas';
    let id = rtIds.get(rt);
    if (!id) {
      id = `#${++rtN} ${rt.width}x${rt.height}${rt.samples ? ` msaa${rt.samples}` : ''}${rt.isWebGLCubeRenderTarget ? ' cube' : ''}${rt.texture?.name ? ` ${rt.texture.name}` : ''}`;
      rtIds.set(rt, id);
    }
    return id;
  };
  const add = (m, k, d, t) => {
    const e = m[k] || { d: 0, t: 0 };
    e.d += d;
    e.t += t;
    m[k] = e;
  };
  const newBd = () => ({
    passes: {
      main: { d: 0, t: 0, prims: 0 },
      view: { d: 0, t: 0, prims: 0 },
      shadow: { d: 0, t: 0, prims: 0 },
      post: { d: 0, t: 0, prims: 0 },
      other: { d: 0, t: 0, prims: 0 },
    },
    cats: { main: {}, view: {}, shadow: {}, post: {}, other: {} },
    owners: { main: {}, shadow: {}, view: {} },
    otherCams: {},
    rts: { main: {}, view: {}, shadow: {}, post: {}, other: {} },
    postMats: {},
    glass: { d: 0, t: 0, transmissive: 0 },
    depthCopy: 0,
    minimap: { d: 0, t: 0, prims: 0 },
  });
  const outside = { main: 0, mini: 0 };
  const record = (camera, scene, material, object, dc, dt, prim) => {
    const B = cur;
    if (!B) {
      outside.main += dc;
      return;
    }
    let pass;
    if (scene === null) pass = 'shadow';
    else if (camera === R.camera) pass = 'main';
    else if (camera === R.viewCamera) pass = 'view';
    else if (camera?.isOrthographicCamera) pass = 'post';
    else pass = 'other';
    const P = B.passes[pass];
    P.d += dc;
    P.t += dt;
    if (prim) P.prims += dc;
    add(B.rts[pass], rtOf(), dc, dt);
    const mname = material?.name || '';
    if (pass === 'post') {
      add(B.cats.post, 'post', dc, dt);
      add(B.postMats, mname || material?.type || '?', dc, dt);
      if (/depthcopy/i.test(mname)) B.depthCopy += dc;
      return;
    }
    if (pass === 'view') {
      add(B.cats.view, 'viewmodel', dc, dt);
      add(B.owners.view, `viewmodel>${ownerOf(object).owner}`, dc, dt);
      return;
    }
    if (pass === 'other') {
      add(B.otherCams, `${camera?.type || '?'}${camera?.name ? `:${camera.name}` : ''}`, dc, dt);
    }
    const o = ownerOf(object);
    const cat = pass !== 'shadow' && /lamp_halo/.test(mname) ? 'lamps/night' : o.cat;
    add(B.cats[pass], cat, dc, dt);
    if (pass === 'main' || pass === 'shadow') add(B.owners[pass], o.owner, dc, dt);
    if (pass === 'main' && material && (material.transmission > 0 || /glass|window/i.test(mname))) {
      B.glass.d += dc;
      B.glass.t += dt;
      if (material.transmission > 0) B.glass.transmissive += dc;
    }
  };
  const wrapRbd = (r, mini) => {
    const orig = r.renderBufferDirect;
    const I = r.info.render;
    r.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
      const c0 = I.calls;
      const t0 = I.triangles;
      const out = orig.call(this, camera, scene, geometry, material, object, group);
      const dc = I.calls - c0;
      if (dc > 0) {
        const dt = I.triangles - t0;
        const prim = !!(object?.isPoints || object?.isLine);
        if (!mini) record(camera, scene, material, object, dc, dt, prim);
        else if (cur) {
          cur.minimap.d += dc;
          cur.minimap.t += dt;
          if (prim) cur.minimap.prims += dc;
        } else outside.mini += dc;
      }
      return out;
    };
    return () => {
      r.renderBufferDirect = orig;
    };
  };

  // ---- the frame loop: rAF callbacks, game frames (window.__frames moved) and waiters
  let extra = 0;
  let waiter = null;
  const settle = { t0: 0, f0: 0, last: [-1, -1], changed: 0, resumed: 0, fixed: 0, end: 0 };
  settle.endFrame = 0;
  let lastRefresh = -1;
  const commit = (total) => {
    const st = G.game?.state;
    const playing = st !== 'title' && st !== 'paused' ? 1 : 0;
    const par = F.refresh;
    if (settle.last[par] !== F.draws) {
      settle.last[par] = F.draws;
      settle.changed = now();
    }
    // --fixed-frames: the settle's clock stops at its last frame (its checks are read after it)
    if (settle.fixed > 0 && !settle.end && window.__frames - settle.f0 >= settle.fixed) {
      settle.end = now();
    }
    lastRefresh = F.refresh;
    if (bd && cur) {
      cur.refresh = F.refresh;
      cur.state = st;
      cur.ms = {
        total,
        render: F.render,
        main: F.pMs[0],
        view: F.pMs[1],
        post: F.pMs[2],
        otherPass: F.pMs[3],
        shadow: F.shadow,
        minimap: F.minimap,
      };
      cur.calls = { main: F.pCalls[0], view: F.pCalls[1], post: F.pCalls[2], other: F.pCalls[3] };
      cur.umw = {};
      for (let k = 0; k < 5; k++) cur.umw[UMW[k]] = { ms: F.uMs[k], n: F.uN[k] };
      cur.minimapDrew = F.minimapDrew;
      cur.info = { draws: F.draws, tris: F.tris };
      bd.frames.push(cur);
      cur = null;
    }
    if (path.on && path.i < path.n) {
      const i = path.i;
      S.total[i] = total;
      S.render[i] = F.render;
      S.shadow[i] = F.shadow;
      S.shadowDraws[i] = F.shadowDraws;
      S.shadowTris[i] = F.shadowTris;
      S.refresh[i] = F.refresh;
      S.minimap[i] = F.minimap;
      S.minimapDrew[i] = F.minimapDrew;
      S.draws[i] = F.draws;
      S.tris[i] = F.tris;
      S.playing[i] = playing;
      S.extraRaf[i] = extra;
      for (let k = 0; k < 4; k++) {
        S[`${PASS[k]}Ms`][i] = F.pMs[k];
        S[`${PASS[k]}Calls`][i] = F.pCalls[k];
        S[`${PASS[k]}Draws`][i] = F.pDraws[k];
        S[`${PASS[k]}Tris`][i] = F.pTris[k];
      }
      for (let k = 0; k < 5; k++) {
        S[`umw_${UMW[k]}Ms`][i] = F.uMs[k];
        S[`umw_${UMW[k]}N`][i] = F.uN[k];
      }
      path.i++;
      if (path.i === path.n) {
        path.on = false;
        path.t1 = now();
        path.lazy1 = lazySnap();
        console.debug('[fb] path');
      }
    }
    extra = 0;
    if (waiter && --waiter.left <= 0) {
      const w = waiter;
      waiter = null;
      w.ok();
    }
  };
  const rafOrig = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) =>
    rafOrig((ts) => {
      const f0 = window.__frames;
      reset();
      if (bd) cur = newBd();
      const t0 = now();
      try {
        cb(ts);
      } finally {
        const dur = now() - t0;
        if (window.__frames !== f0) commit(dur);
        else {
          extra += dur;
          cur = null;
        }
      }
    });

  const run = (n) =>
    new Promise((ok) => {
      if (n <= 0) {
        ok();
        return;
      }
      waiter = { left: n, ok };
      window.__step = n;
    });
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const median = (xs) => {
    const s = [...xs].sort((a, b) => a - b);
    return s.length ? s[Math.floor((s.length - 1) / 2)] : null;
  };
  let probesRef = null;
  let todT0 = 0;
  let shots = 0;
  const top = (m, n) =>
    Object.entries(m)
      .map(([k, v]) => ({ owner: k, d: v.d, t: v.t }))
      .sort((a, b) => b.d - a.d || b.t - a.t)
      .slice(0, n);

  // --fixed-frames: the weapon's own state, and a reset through the game's API before a shot
  const weaponState = () => {
    const W = G.weapon;
    if (!W) return null;
    const S = W.debug?.S;
    return {
      state: W.state ?? null,
      current: W.current ?? null,
      inspect: S ? S.inspect : null,
      idleT: S ? S.idleT : null,
      t: S ? S.t : null,
      breath: S ? S.breath : null,
    };
  };
  const weaponPin = () => {
    const W = G.weapon;
    if (!W || typeof W.reset !== 'function') return null;
    const before = weaponState();
    W.reset();
    const S = W.debug?.S;
    if (S) {
      S.t = 100;
      S.breath = 0;
      S.exert = 0;
      S.wallT = 0;
    }
    if (typeof W.snap === 'function') W.snap();
    return { before, clocks: !!S };
  };
  const sceneMaterials = () => {
    const set = new Set();
    G.scene.traverse((o) => {
      const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      for (const m of ms) if (m) set.add(m);
    });
    return [...set];
  };
  // uTime of ShaderMaterials, of material.userData (trees) and of the program uniforms that an
  // onBeforeCompile added (grass, furniture), which only the renderer's material properties hold
  const windUniforms = (mats) => {
    const set = new Set();
    const add = (u) => {
      if (u && typeof u === 'object' && typeof u.value === 'number') set.add(u);
    };
    for (const m of mats) {
      add(m.uniforms?.uTime);
      add(m.userData?.uTime);
      if (gl3.properties.has(m)) add(gl3.properties.get(m).uniforms?.uTime);
    }
    return [...set];
  };
  const sceneTextures = (mats) => {
    const set = new Set();
    for (const m of mats) {
      for (const k of Object.keys(m)) if (m[k]?.isTexture) set.add(m[k]);
      if (m.uniforms)
        for (const u of Object.values(m.uniforms)) if (u?.value?.isTexture) set.add(u.value);
    }
    return [...set];
  };

  const api = {
    ok: true,
    setPose(p) {
      hold = p;
      target = null;
      return true;
    },
    pause() {
      window.__step = 0;
      return true;
    },
    free() {
      window.__step = 1e9;
      return true;
    },
    settleStart(n) {
      settle.t0 = now();
      settle.f0 = window.__frames;
      settle.last = [-1, -1];
      settle.changed = now();
      settle.end = 0;
      if (n > 0) {
        // --fixed-frames: step to the next multiple of 100 frames at least n on, so that a frame or
        // two of difference before it (boot, the time-of-day switch) does not carry over
        settle.endFrame = Math.ceil((window.__frames + n) / 100) * 100;
        settle.fixed = settle.endFrame - window.__frames;
        window.__step = settle.fixed;
      } else {
        settle.fixed = 0;
        settle.endFrame = 0;
        window.__step = 1e9;
      }
      return true;
    },
    settleState() {
      const st = G.game?.state;
      if (st === 'paused' && G.game.resume) {
        G.game.resume();
        settle.resumed++;
      }
      const ctx = G.campusProbeCtx;
      const hot = window.__hifi?.hot;
      const late = hot?.late;
      const stage = late?.stage || '';
      // what the game will still build here: deferred modules within their buildAt of the camera
      // (hotspots.js nearLod, checked every 15 frames) and interiors pending within their radius
      const cp = cam.position;
      let near = 0;
      if (late && Array.isArray(hot.deferred)) {
        const pend = new Set(late.pending || []);
        const agl = G.terrain ? cp.y - G.terrain.heightAt(cp.x, cp.z) : 0;
        for (const d of hot.deferred) {
          if (!pend.has(d.name)) continue;
          const l = d.lod || {};
          const gap = l.centre
            ? Math.hypot(cp.x - l.centre[0], cp.z - l.centre[1]) - (l.radius || 0)
            : 0;
          if (!l.centre || gap < (l.buildAt ?? 1100) + Math.max(0, agl)) near++;
        }
      }
      let interiors = 0;
      for (const l of hot?.list || []) {
        const it = l.interior;
        if (!it) continue;
        if (it.state === 'building') interiors++;
        else if (it.state === 'pending' && it.anchor) {
          if (Math.hypot(cp.x - it.anchor[0], cp.z - it.anchor[1]) < it.radius) interiors++;
        }
      }
      const t = settle.end || now();
      return {
        ms: t - settle.t0,
        frames: window.__frames - settle.f0,
        quiet: t - settle.changed,
        calls: settle.last,
        step: window.__step,
        fixed: settle.fixed,
        endFrame: settle.endFrame,
        frame: window.__frames,
        state: st,
        resumed: settle.resumed,
        probes: {
          done: !ctx || !!ctx.stats?.done,
          recaptured: probesRef !== null && G.campusProbes !== probesRef,
          recaptureMs: ctx?.stats?.recaptureMs ?? null,
        },
        late: {
          stage,
          busy: !!stage && !/:(done|failed)@/.test(stage),
          near,
          pending: late?.pending?.length ?? 0,
          built: late?.built?.length ?? 0,
        },
        interiors: {
          busy: interiors,
          built: hot?.interiors?.built?.length ?? 0,
          shown: hot?.interiors?.shown?.length ?? 0,
        },
      };
    },
    async stepCheck() {
      window.__step = 0;
      await wait(150);
      const f0 = window.__frames;
      await wait(500);
      const idle = window.__frames - f0;
      const f1 = window.__frames;
      await run(5);
      const ran = window.__frames - f1;
      await wait(500);
      const after = window.__frames - f1;
      return { idle, ran, after, step: window.__step, ok: idle === 0 && ran === 5 && after === 5 };
    },
    async tod(name, fixed) {
      probesRef = G.campusProbes || null;
      todT0 = now();
      window.__step = fixed ? 0 : 1e9;
      await window.__tod(name);
      return { ms: now() - todT0, probes: !!probesRef };
    },
    heights(pts) {
      return pts.map(([x, z]) => G.terrain.heightAt(x, z));
    },
    async churn(n) {
      const mats = new Set();
      G.scene.traverseVisible((o) => {
        if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return;
        const m = o.material;
        if (Array.isArray(m)) for (const x of m) x && mats.add(x);
        else if (m) mats.add(m);
      });
      const props = gl3.properties;
      const used = [];
      for (const m of mats) {
        const rp = props.get(m);
        if (rp && rp.lightsStateVersion !== undefined) used.push(rp);
      }
      const prev = used.map((rp) => rp.lightsStateVersion);
      const all = [];
      const lit = [];
      for (let k = 0; k < n; k++) {
        await run(1);
        let c = 0;
        let cl = 0;
        for (let i = 0; i < used.length; i++) {
          const v = used[i].lightsStateVersion;
          if (v !== prev[i]) {
            c++;
            if (used[i].needsLights) cl++;
          }
          prev[i] = v;
        }
        all.push(c);
        lit.push(cl);
      }
      return {
        churn: median(all),
        churnLit: median(lit),
        samples: all,
        lit: used.filter((rp) => rp.needsLights).length,
        used: used.length,
        materials: mats.size,
      };
    },
    async align() {
      const before = lastRefresh;
      const ran = before === 1 ? 1 : 0;
      await run(ran);
      return { ran, before, after: lastRefresh };
    },
    async breakdown(n) {
      hotGroups.clear();
      for (const m of window.__hifi?.hot?.list || []) if (m?.group) hotGroups.set(m.group, m.name);
      const undo = [wrapRbd(gl3, false)];
      if (MM?.renderer) undo.push(wrapRbd(MM.renderer, true));
      bd = { frames: [] };
      outside.main = outside.mini = 0;
      try {
        await run(n);
      } finally {
        for (const u of undo) u();
      }
      const res = bd;
      bd = null;
      for (const f of res.frames) {
        f.viewDrew = f.passes.view.d > 0 ? 1 : 0;
        f.owners.main = top(f.owners.main, 25);
        f.owners.shadow = top(f.owners.shadow, 25);
        f.owners.view = top(f.owners.view, 10);
      }
      let total = 0;
      let meshes = 0;
      G.scene.traverse((o) => {
        total++;
        if (o.isMesh) meshes++;
      });
      let visible = 0;
      let visibleMeshes = 0;
      G.scene.traverseVisible((o) => {
        visible++;
        if (o.isMesh) visibleMeshes++;
      });
      const pl = G.player?.pos;
      return {
        frames: res.frames,
        outside: { ...outside },
        programs: gl3.info.programs ? gl3.info.programs.length : null,
        stats: window.__stats ? window.__stats() : null,
        objects: { total, visible, meshes, visibleMeshes },
        shadowMapSize: R.sun?.shadow?.mapSize?.x ?? null,
        minimapStats: MM ? { ...MM.stats, visible: MM.visible } : null,
        state: G.game?.state,
        camera: [cam.position.x, cam.position.y, cam.position.z, cam.fov],
        player: pl ? [pl.x, pl.y, pl.z] : null,
        drift: { ...drift },
        time: { t: G.time?.t, frame: G.time?.frame },
      };
    },
    async shot(n, det) {
      shots++;
      let weapon = null;
      let w = null;
      if (det) {
        // one frame to find the scrolling textures (offsets that move from frame to frame)
        const mats = sceneMaterials();
        const texs = sceneTextures(mats);
        const off0 = texs.map((t) => [t.offset.x, t.offset.y]);
        await run(1);
        const tex = texs.filter((t, i) => t.offset.x !== off0[i][0] || t.offset.y !== off0[i][1]);
        weapon = weaponPin();
        w = lastWind = { value: 1000 * shots, list: windUniforms(mats), tex };
        worldOn(w);
      }
      G.time.t = 1000 * shots;
      try {
        await run(n);
      } finally {
        if (w) worldOff(w);
      }
      await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
      const out = { t: G.time.t, frame: G.time.frame };
      if (det) {
        out.weapon = weapon ? { ...weapon, after: weaponState() } : null;
        out.wind = { value: w.value, uniforms: w.list.length, scrolls: w.tex.length };
      }
      return out;
    },
    // --fixed-frames: the same frame again with the weapon and arms hidden (a gun mask for --compare)
    async noWeapon(n) {
      const W = G.weapon;
      if (!W || typeof W.setVisible !== 'function' || !lastWind) return null;
      W.setVisible(false);
      G.time.t = lastWind.value;
      worldOn(lastWind);
      try {
        await run(n);
      } finally {
        worldOff(lastWind);
      }
      await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
      return { t: G.time.t, frame: G.time.frame };
    },
    weaponVisible() {
      G.weapon?.setVisible?.(true);
      return true;
    },
    async steps(n) {
      await run(n);
      return window.__frames;
    },
    startPath(p) {
      path.plan = { base: hold, hold: p.hold, pan: p.pan, speed: p.speed, dt: cfg.dt };
      path.n = Math.min(N, p.hold + p.pan);
      path.i = 0;
      path.on = true;
      path.t0 = now();
      // ?frshcheck=1: the game keeps the first 8 stale frames it finds; emptied here, they are the path's
      const ls = window.__hifi?.shadowLazy?.stats;
      if (ls?.staleWhy) ls.staleWhy.length = 0;
      if (ls?.hardWhy) ls.hardWhy.length = 0;
      path.lazy0 = lazySnap();
      path.lazy1 = null;
      drift.max = drift.sum = drift.n = 0;
      extra = 0;
      target = null;
      window.__step = path.n;
      return path.n;
    },
    warm() {
      const h = window.__hifi;
      const w = h?.warm;
      const out = {};
      if (w) {
        for (const k of ['scans', 'scansSkipped', 'foundBy', 'foundLate', 'late', 'pending']) {
          if (w[k] !== undefined) out[k] = Array.isArray(w[k]) ? [...w[k]] : w[k];
        }
      }
      const built = h?.hot?.late?.built;
      if (Array.isArray(built)) {
        out.lateBuilt = built.length;
        out.lateBuiltNames = [...built];
      }
      const fp = h?.hot?.farPack;
      if (fp) out.farPack = { ...fp, reverted: [...(fp.reverted || [])] };
      const fz = h?.hot?.freeze;
      if (fz?.report) {
        const r = fz.report();
        out.freeze = {
          ...r,
          moved: [...r.moved],
          never: [...r.never],
          liveWhy: r.liveWhy.slice(0, 40),
        };
      }
      const sl = h?.shadowLazy;
      if (sl?.stats) out.shadowLazy = { ...sl.stats };
      return w || built || fp || sl ? out : null;
    },
    pathResult() {
      const frames = {};
      for (const k of NAMES) frames[k] = Array.from(S[k].subarray(0, path.i));
      return {
        n: path.n,
        done: path.i,
        wallMs: path.t1 - path.t0,
        frames,
        drift: { ...drift },
        lazy: path.lazy0 ? { start: path.lazy0, end: path.lazy1 || lazySnap() } : null,
      };
    },
    env() {
      const gl = gl3.getContext();
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      let res = 1;
      const a = performance.now();
      for (let i = 0; i < 1e5; i++) {
        const b = performance.now();
        if (b !== a) {
          res = b - a;
          break;
        }
      }
      return {
        renderer: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
        vendor: ext ? gl.getParameter(ext.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
        webgl2:
          typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext,
        crossOriginIsolated: self.crossOriginIsolated,
        timerStepMs: res,
        userAgent: navigator.userAgent,
        dpr: devicePixelRatio,
        inner: [innerWidth, innerHeight],
        canvas: [gl3.domElement.width, gl3.domElement.height],
        quality: G.quality?.name ?? null,
        shadowMapSize: R.sun?.shadow?.mapSize?.x ?? null,
        stats: window.__stats ? window.__stats() : null,
        minimap: !!MM,
        bootT: window.__bootT || null,
      };
    },
  };
  window.__fb = api;
  return true;
}

// ---------------------------------------------------------------------------------------------
// Node side

async function evp(tab, expression) {
  const r = await tab.send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (r.exceptionDetails) {
    const x = r.exceptionDetails;
    throw new Error(x.exception?.description ?? x.text);
  }
  return r.result.value;
}

const pageUrl = (mode, port) =>
  `http://127.0.0.1:${port}/index.html?${MODES[mode]}&q=high&noaudio=1&dynres=0&tod=noon&step=1&dt=${DT}${A.extra}`;

function gitHead() {
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT }).toString().trim();
  } catch {
    return null;
  }
}

/** Opens a tab at 1280 x 720, dpr 1, loads the game, waits until it is ready, installs __fb. */
async function openGame(launch, url) {
  const tab = await launch.open('about:blank');
  const signals = new Map();
  tab.on('Runtime.consoleAPICalled', (p) => {
    const s = p.type === 'debug' && p.args?.[0]?.value;
    if (s && signals.has(s)) {
      const fn = signals.get(s);
      signals.delete(s);
      fn();
    }
  });
  tab.signal = (name, ms) => {
    let timer;
    const p = new Promise((ok, fail) => {
      signals.set(name, ok);
      timer = setTimeout(() => fail(new Error(`${name}: no signal in ${ms / 1000} s`)), ms);
      timer.unref();
    });
    return p.finally(() => clearTimeout(timer));
  };
  await tab.send('Emulation.setDeviceMetricsOverride', {
    width: WIDTH,
    height: HEIGHT,
    deviceScaleFactor: 1,
    mobile: false,
  });
  const t0 = Date.now();
  await tab.send('Page.navigate', { url });
  const ready = await until(
    tab,
    '!!(window.__ready && window.__G && window.__G.render && window.__G.level && window.__G.terrain)',
    300_000,
  );
  if (!ready) throw new Error('the game was not ready after 300 s');
  tab.loadMs = Date.now() - t0;
  await evp(tab, `(${pageKit.toString()})(${JSON.stringify({ cap: CAP, dt: DT, pin: A.pin })})`);
  // The student ID in the HUD badge is random per page load (ui/idcard.js). Re-roll it once
  // through the game's own re-roll API with a seeded Math.random, so every shot shows the
  // same name and avatar and image diffs only see the world.
  tab.identity = await tab.ev(`(() => {
    const ft = window.__ft;
    if (!ft || typeof ft.rerollIdentity !== 'function') return null;
    const rnd = Math.random;
    let s = 0x2545f491;
    Math.random = () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    try {
      ft.rerollIdentity();
    } finally {
      Math.random = rnd;
    }
    return ft.identity.name;
  })()`);
  return tab;
}

async function closeTab(launch, tab) {
  if (!tab) return;
  try {
    tab.close();
  } catch {}
  await launch.browser.send('Target.closeTarget', { targetId: tab.target }).catch(() => {});
  await launch.browser
    .send('Target.disposeBrowserContext', { browserContextId: tab.context })
    .catch(() => {});
}

async function settle(tab, recapture) {
  const fixed = A.fixed;
  await tab.ev(`__fb.settleStart(${fixed})`);
  const s0 = A.settle;
  let s;
  let metAt = null;
  const t0 = Date.now();
  for (;;) {
    await sleep(250);
    s = await tab.ev('__fb.settleState()');
    const el = s.ms / 1000;
    const ok =
      el >= s0.minS &&
      s.quiet / 1000 >= s0.quietS &&
      s.frames >= s0.frames &&
      s.probes.done &&
      !s.late.busy &&
      s.late.near === 0 &&
      s.interiors.busy === 0;
    if (fixed > 0) {
      // --fixed-frames: the frame count is fixed; the checks are only read, and warned about after
      const okF = ok && (!recapture || s.probes.recaptured);
      metAt = okF ? metAt || { s: el, frames: s.frames } : null;
      if (s.frames >= s.fixed && s.step <= 0) {
        s.met = okF;
        s.metAt = metAt;
        break;
      }
      if (Date.now() - t0 > 600_000) {
        throw new Error(`fixed settle: ${s.frames}/${s.fixed} frames after 600 s`);
      }
      continue;
    }
    if (ok) break;
    if (el >= s0.maxS) {
      s.capHit = true;
      break;
    }
  }
  await tab.ev('__fb.pause()');
  await sleep(50);
  return { ...s, capHit: !!s.capHit, s: s.ms / 1000 };
}

async function switchTod(tab, tod) {
  const r = await evp(tab, `__fb.tod(${JSON.stringify(tod)}, ${A.fixed > 0})`);
  // --fixed-frames: no free frames here; the probes recapture inside the fixed settle
  if (A.fixed > 0) return { ...r, recaptured: null, waitMs: 0, fixed: true };
  const t0 = Date.now();
  let st = null;
  if (r.probes) {
    st = await until(
      tab,
      '(() => { const s = __fb.settleState(); return s.probes.recaptured ? s : null; })()',
      15_000,
    );
  }
  return { ...r, recaptured: !!st, waitMs: Date.now() - t0, recaptureMs: st?.probes.recaptureMs };
}

const stat = (xs) => ({
  med: percentile(xs, 50),
  p90: percentile(xs, 90),
  p99: percentile(xs, 99),
  max: max(xs),
  mean: mean(xs),
});

function pathStats(r, hold) {
  const F = r.frames;
  const n = F.total.length;
  const at = (k, i) => F[k][i];
  const series = {
    total: F.total,
    render: F.render,
    main: F.mainMs,
    view: F.viewMs,
    post: F.postMs,
    otherPass: F.otherMs,
    shadow: F.shadow,
    minimap: F.minimap,
    other: F.total.map((t, i) => t - at('render', i) - at('minimap', i)),
    glue: F.render.map(
      (x, i) =>
        x -
        at('mainMs', i) -
        at('viewMs', i) -
        at('postMs', i) -
        at('otherMs', i) -
        at('shadow', i),
    ),
    umwMain: F.umw_mainMs,
    umwView: F.umw_viewMs,
    umwAll: F.total.map(
      (_, i) =>
        at('umw_mainMs', i) +
        at('umw_viewMs', i) +
        at('umw_postMs', i) +
        at('umw_otherMs', i) +
        at('umw_outMs', i),
    ),
    extraRaf: F.extraRaf,
  };
  const ms = {};
  for (const [k, xs] of Object.entries(series)) ms[k] = stat(xs);
  const where = (k) => F.total.map((_, i) => i).filter((i) => F[k][i] > 0);
  const refreshI = where('refresh');
  const mmI = where('minimapDrew');
  ms.shadowOnRefresh = stat(refreshI.map((i) => F.shadow[i]));
  ms.minimapWhenDrawn = stat(mmI.map((i) => F.minimap[i]));
  const count = (k) => F[k].filter((v) => v > 0).length;
  const part = (lo, hi) => ({
    total: percentile(F.total.slice(lo, hi), 50),
    render: percentile(F.render.slice(lo, hi), 50),
    totalMean: mean(F.total.slice(lo, hi)),
    shadowMean: mean(F.shadow.slice(lo, hi)),
    refresh: F.refresh.slice(lo, hi).filter((v) => v > 0).length,
  });
  // ?frshlazy=1: counts over the path (end - start; inBox and all: at the end; lists: as at the end)
  let lazy = null;
  if (r.lazy?.start && r.lazy.end) {
    lazy = {};
    for (const [k, v] of Object.entries(r.lazy.end)) {
      if (typeof v !== 'number' || k === 'inBox' || k === 'all') lazy[k] = v;
      else lazy[k] = v - (r.lazy.start[k] || 0);
    }
  }
  return {
    frames: n,
    wallMs: r.wallMs,
    ms,
    refreshFrames: refreshI.length,
    minimapFrames: mmI.length,
    playingFrames: count('playing'),
    viewDrewFrames: count('viewDraws'),
    draws: stat(F.draws),
    tris: stat(F.tris),
    calls: {
      main: stat(F.mainCalls),
      view: stat(F.viewCalls),
      post: stat(F.postCalls),
      other: stat(F.otherCalls),
    },
    passDraws: {
      main: stat(F.mainDraws),
      view: stat(F.viewDraws),
      post: stat(F.postDraws),
      other: stat(F.otherDraws),
      shadowOnRefresh: stat(refreshI.map((i) => F.shadowDraws[i])),
    },
    umwCalls: {
      main: stat(F.umw_mainN),
      view: stat(F.umw_viewN),
      post: stat(F.umw_postN),
      other: stat(F.umw_otherN),
      out: stat(F.umw_outN),
    },
    hold: part(0, hold),
    pan: part(hold, n),
    lazy,
    drift: r.drift,
    perFrame: F,
  };
}

function analyzeProfile(p) {
  const byId = new Map(p.nodes.map((nd) => [nd.id, nd]));
  const self = new Map();
  const { samples = [], timeDeltas = [] } = p;
  for (let i = 0; i < samples.length; i++) {
    const dt = i + 1 < timeDeltas.length ? timeDeltas[i + 1] : 0;
    self.set(samples[i], (self.get(samples[i]) || 0) + dt);
  }
  const fns = new Map();
  const files = new Map();
  let total = 0;
  let idle = 0;
  for (const [id, us] of self) {
    const cf = byId.get(id)?.callFrame;
    if (!cf) continue;
    total += us;
    if (cf.functionName === '(idle)') {
      idle += us;
      continue;
    }
    const at = cf.url
      ? `${cf.url.replace(/^https?:\/\/[^/]+\//, '')}:${cf.lineNumber + 1}:${cf.columnNumber + 1}`
      : '';
    const key = `${cf.functionName || '(anonymous)'}\t${at}`;
    fns.set(key, (fns.get(key) || 0) + us);
    const file = cf.url
      ? cf.url.replace(/^https?:\/\/[^/]+\//, '').replace(/\?.*$/, '')
      : cf.functionName || '(native)';
    files.set(file, (files.get(file) || 0) + us);
  }
  const busy = total - idle || 1;
  const rows = (m, n) =>
    [...m]
      .sort((a, b) => b[1] - a[1])
      .slice(0, n)
      .map(([k, us]) => ({ key: k, ms: us / 1000, pct: (100 * us) / busy }));
  return {
    samples: samples.length,
    totalMs: total / 1000,
    idleMs: idle / 1000,
    busyMs: busy / 1000,
    top: rows(fns, 40).map((r) => {
      const [name, at] = r.key.split('\t');
      return { name, at, ms: r.ms, pct: r.pct };
    }),
    files: rows(files, 30).map((r) => ({ file: r.key, ms: r.ms, pct: r.pct })),
    note: 'self time as % of busy (non-idle) time; a minified dist mangles names: DIST=packages/saltline/dist-perf gives readable ones',
  };
}

async function runPath(tab, ctx, mode, name, tod, air) {
  const lateOf = async () => {
    const s = await tab.ev('__fb.settleState()');
    return {
      built: s.late.built,
      near: s.late.near,
      busy: s.late.busy,
      interiorsBusy: s.interiors.busy,
      interiorsBuilt: s.interiors.built,
    };
  };
  const lateBefore = await lateOf();
  await tab.ev('__fb.pause()');
  await tab.send('Emulation.setCPUThrottlingRate', { rate: A.rate });
  let prof = null;
  try {
    if (A.fixed > 0) await evp(tab, '__fb.steps(120)');
    else {
      await tab.ev('__fb.free()');
      await sleep(2000);
      await tab.ev('__fb.pause()');
    }
    await sleep(100);
    if (A.profile) {
      await tab.send('Profiler.enable');
      await tab.send('Profiler.setSamplingInterval', { interval: 100 });
      await tab.send('Profiler.start');
    }
    const done = tab.signal('[fb] path', 900_000);
    const spec = { hold: A.hold, pan: A.pan, speed: air ? 15 : 1.5 };
    await tab.ev(`__fb.startPath(${JSON.stringify(spec)})`);
    await done;
    if (A.profile) {
      const { profile } = await tab.send('Profiler.stop');
      const file = join(ctx.dir, `profile-${mode}-${name}-${tod}.cpuprofile`);
      writeFileSync(file, JSON.stringify(profile));
      prof = { file: relative(ROOT, file), ...analyzeProfile(profile) };
    }
  } finally {
    await tab.send('Emulation.setCPUThrottlingRate', { rate: 1 }).catch(() => {});
  }
  const r = await tab.ev('__fb.pathResult()');
  const s = pathStats(r, A.hold);
  s.late = { before: lateBefore, after: await lateOf() };
  if (
    s.late.after.built !== lateBefore.built ||
    s.late.after.interiorsBuilt !== lateBefore.interiorsBuilt
  ) {
    note(`  ${mode} ${name} ${tod}: a module or interior was built during the path`);
  }
  if (prof) s.profile = prof;
  if (s.lazy) {
    const L = s.lazy;
    const f1 = (x) => (x == null ? '-' : x.toFixed(1));
    const why = ['age', 'other', 'sun', 'epoch', 'children', 'lights', 'movers', 'casters', 'gone'];
    const check =
      L.stale === undefined
        ? ''
        : `; verify: stale ${L.stale} hard ${L.staleHard} (of ${L.all} casters)`;
    note(
      `  ${mode} ${name} ${tod} lazy shadow: refreshes hold ${s.hold.refresh} pan ${s.pan.refresh}, mean total ${f1(s.hold.totalMean)}/${f1(s.pan.totalMean)} shadow ${f1(s.hold.shadowMean)}/${f1(s.pan.shadowMean)} ms; checks ${L.calls} kept ${L.kept} ${why.map((k) => `${k} ${L[k] ?? '-'}`).join(' ')} inBox ${L.inBox}${check}`,
    );
    if (L.staleWhy?.length) note(`    stale: ${JSON.stringify(L.staleWhy)}`);
    if (L.hardWhy?.length) note(`    hard: ${JSON.stringify(L.hardWhy)}`);
  }
  return s;
}

/** The refresh frame's numbers, for the table and --compare. */
function summarize(b, churn) {
  const fr =
    b.frames.find((f) => f.refresh) || b.frames.find((f) => f.passes.shadow.d > 0) || b.frames[0];
  const pass = (k) => ({ d: fr.passes[k].d, t: fr.passes[k].t, prims: fr.passes[k].prims });
  const mm = b.frames.find((f) => f.minimap.d > 0);
  return {
    refreshFrame: b.frames.indexOf(fr),
    shadowFrames: b.frames.map((f) => (f.passes.shadow.d > 0 ? 1 : 0)),
    main: pass('main'),
    shadow: pass('shadow'),
    view: pass('view'),
    post: pass('post'),
    other: pass('other'),
    total: fr.info,
    programs: b.programs,
    objects: b.objects,
    churn: churn?.churn ?? null,
    lit: churn?.lit ?? null,
    minimap: { d: mm ? mm.minimap.d : 0, t: mm ? mm.minimap.t : 0, ms: b.minimapStats?.ms ?? null },
    depthCopy: fr.depthCopy > 0,
    calls: fr.calls,
    ms: fr.ms,
    umw: fr.umw,
    viewDrew: b.frames.map((f) => f.viewDrew),
    glass: fr.glass,
    topMain: fr.owners.main.slice(0, 5),
    topShadow: fr.owners.shadow.slice(0, 3),
    shadowMapSize: b.shadowMapSize,
    state: b.state,
  };
}

async function onePose(launch, ctx, mode, name) {
  const res = { tods: {}, path: {} };
  let tab = null;
  try {
    tab = await openGame(launch, pageUrl(mode, ctx.port));
    res.loadMs = tab.loadMs;
    res.identity = tab.identity;
    res.env = await tab.ev('__fb.env()');
    res.stepCheck = await evp(tab, '__fb.stepCheck()');
    const d = DEFS[name].def;
    const [g, tg] = await tab.ev(
      `__fb.heights(${JSON.stringify([
        [d.x, d.z],
        [d.tx, d.tz],
      ])})`,
    );
    const rec = ctx.poses?.[name];
    const pose = rec && !A.livePoses ? rec : absolute(name, g, tg);
    const check = {
      recorded: !!(rec && !A.livePoses),
      ground: r3(g),
      targetGround: r3(tg),
      dGround: rec ? r3(g - rec.ground) : null,
      dTarget: rec ? r3(tg - rec.targetGround) : null,
    };
    check.warn = !!rec && (Math.abs(check.dGround) > 0.05 || Math.abs(check.dTarget) > 0.05);
    if (check.warn) {
      note(
        `WARNING ${name}: live ground differs from poses.json by ${check.dGround} m (camera) / ${check.dTarget} m (target)`,
      );
    }
    const abs = {
      x: pose.x,
      y: pose.y,
      z: pose.z,
      lx: pose.lx,
      ly: pose.ly,
      lz: pose.lz,
      fov: pose.fov,
      eye: pose.eye,
      air: pose.air,
    };
    res.pose = { ...abs, ground: pose.ground, check };
    let tod0 = 'noon';
    for (const tod of A.tods) {
      const T = {};
      res.tods[tod] = T;
      if (tod !== tod0) {
        T.switch = await switchTod(tab, tod);
        tod0 = tod;
      }
      await tab.ev(`__fb.setPose(${JSON.stringify(abs)})`);
      T.settle = await settle(tab, !!T.switch?.probes);
      if (T.settle.capHit) note(`  ${mode} ${name} ${tod}: settle cap hit (${A.settle.maxS} s)`);
      if (A.fixed > 0 && !T.settle.met) {
        const st = T.settle;
        note(
          `  WARNING ${mode} ${name} ${tod}: settle checks not met by frame ${st.endFrame} (quiet ${(st.quiet / 1000).toFixed(1)} s, frames ${st.frames}, probes ${st.probes.done}/${st.probes.recaptured}, late ${st.late.stage || '-'} near ${st.late.near}, interiors ${st.interiors.busy})`,
        );
      }
      T.churn = await evp(tab, '__fb.churn(3)');
      T.align = await evp(tab, '__fb.align()');
      T.breakdown = await evp(tab, '__fb.breakdown(2)');
      T.summary = summarize(T.breakdown, T.churn);
      if (A.shots) {
        T.shot = await evp(tab, `__fb.shot(2, ${A.fixed > 0})`);
        const png = await tab.send('Page.captureScreenshot', { format: 'png' });
        const file = join(ctx.dir, `${mode}-${name}-${tod}.png`);
        writeFileSync(file, Buffer.from(png.data, 'base64'));
        T.shot.file = relative(ROOT, file);
        if (A.fixed > 0) {
          try {
            const nw = await evp(tab, '__fb.noWeapon(2)');
            if (nw) {
              const png2 = await tab.send('Page.captureScreenshot', { format: 'png' });
              const file2 = join(ctx.dir, `${mode}-${name}-${tod}-noweapon.png`);
              writeFileSync(file2, Buffer.from(png2.data, 'base64'));
              T.shot.noWeapon = { ...nw, file: relative(ROOT, file2) };
            }
          } finally {
            await tab.ev('__fb.weaponVisible()');
          }
        }
      }
      const s = T.summary;
      note(
        `  ${mode} ${name} ${tod}: main ${s.main.d}/${s.main.t} shadow ${s.shadow.d}/${s.shadow.t} view ${s.view.d} post ${s.post.d} programs ${s.programs} churn ${s.churn}/${s.lit} settle ${T.settle.s.toFixed(1)} s${A.fixed > 0 ? ` to frame ${T.settle.endFrame}${T.settle.met ? '' : ' UNMET'}, shot frame ${T.shot?.frame ?? '-'}, weapon ${T.shot?.weapon?.before?.state ?? '-'} -> ${T.shot?.weapon?.after?.state ?? '-'}, wind uniforms ${T.shot?.wind?.uniforms ?? '-'}, scrolls ${T.shot?.wind?.scrolls ?? '-'}` : ''}`,
      );
      if (A.path && A.pathTods.includes(tod)) {
        res.path[tod] = await runPath(tab, ctx, mode, name, tod, abs.air);
        const m = res.path[tod].ms;
        note(
          `  ${mode} ${name} ${tod} path x${A.rate}: total ${m.total.med.toFixed(1)}/${m.total.p90.toFixed(1)} render ${m.render.med.toFixed(1)} ms`,
        );
      }
    }
    res.warm = await tab.ev('__fb.warm()');
    const w = res.warm || {};
    note(
      `  ${mode} ${name} warm: scans ${w.scans ?? '-'} skipped ${w.scansSkipped ?? '-'} foundBy ${JSON.stringify(w.foundBy ?? null)} late ${w.late ?? '-'} pending ${w.pending ?? '-'} lateBuilt ${w.lateBuilt ?? '-'} foundLate ${JSON.stringify(w.foundLate ?? [])}`,
    );
    const fp = w.farPack;
    if (fp) {
      note(
        `  ${mode} ${name} farPack: modules ${fp.modules} meshes ${fp.meshesIn}->${fp.meshesOut} pumps ${fp.pumps} blocks ${fp.blocks} tex modules ${fp.texModules ?? '-'} unions ${fp.texUnions ?? '-'} in ${fp.texIn ?? '-'} bytes ${fp.texBytes ?? '-'} writes ${fp.texWrites ?? '-'} reverted ${JSON.stringify(fp.reverted)}`,
      );
    }
    if (w.freeze) {
      const z = w.freeze;
      note(
        `  ${mode} ${name} freeze: roots ${z.roots} frozen ${z.frozen} live ${z.live} objects ${z.objects} moved ${JSON.stringify(z.moved)} never ${JSON.stringify(z.never)}`,
      );
    }
    if (w.shadowLazy) note(`  ${mode} ${name} shadowLazy: ${JSON.stringify(w.shadowLazy)}`);
  } finally {
    if (tab) res.errors = tab.logs.slice(0, 40);
    await closeTab(launch, tab);
  }
  return res;
}

// ---------------------------------------------------------------------------------------------
// Printing

const k1 = (v) => {
  if (v === null || v === undefined || Number.isNaN(v)) return '-';
  if (Math.abs(v) >= 1e6) return `${(v / 1e6).toFixed(2)}M`;
  if (Math.abs(v) >= 1e4) return `${(v / 1e3).toFixed(0)}k`;
  if (Math.abs(v) >= 1e3) return `${(v / 1e3).toFixed(1)}k`;
  return String(Math.round(v));
};
const f1 = (v) => (v === null || v === undefined || Number.isNaN(v) ? '-' : v.toFixed(1));
const f2 = (v) => (v === null || v === undefined || Number.isNaN(v) ? '-' : v.toFixed(2));
const pad = (s, n) => String(s).padEnd(n);

function printRun(out) {
  const lines = [];
  lines.push(
    `${pad('mode/pose/tod', 26)}${pad('main d/tris', 14)}${pad('shadow d/tris', 14)}${pad('view d/tris/calls', 18)}${pad('post d/calls', 13)}${pad('prog', 5)}${pad('objs(vis)', 13)}${pad('churn/lit', 10)}${pad('minimap d/tris/ms', 19)}${pad('smap', 6)}settle s`,
  );
  for (const [mode, M] of Object.entries(out.modes)) {
    for (const [pose, P] of Object.entries(M.poses)) {
      for (const [tod, T] of Object.entries(P.tods || {})) {
        const s = T.summary;
        if (!s) continue;
        const c = s.calls || {};
        lines.push(
          `${pad(`${mode}/${pose}/${tod}`, 26)}${pad(`${s.main.d}/${k1(s.main.t)}`, 14)}${pad(`${s.shadow.d}/${k1(s.shadow.t)}`, 14)}${pad(`${s.view.d}/${k1(s.view.t)}/${c.view ?? '-'}`, 18)}${pad(`${s.post.d}/${c.post ?? '-'}`, 13)}${pad(s.programs, 5)}${pad(`${k1(s.objects.total)}(${k1(s.objects.visible)})`, 13)}${pad(`${s.churn}/${s.lit}`, 10)}${pad(`${s.minimap.d}/${k1(s.minimap.t)}/${f2(s.minimap.ms)}`, 19)}${pad(s.shadowMapSize, 6)}${f1(T.settle.s)}${T.settle.capHit ? ' CAP' : ''}`,
        );
        lines.push(`    main: ${s.topMain.map((o) => `${o.owner} ${o.d}`).join(', ')}`);
        lines.push(`    shadow: ${s.topShadow.map((o) => `${o.owner} ${o.d}`).join(', ')}`);
      }
    }
  }
  lines.push('');
  lines.push(
    `${pad(`path x${out.settings.rate}, ms med/p90`, 26)}${pad('total', 12)}${pad('render', 12)}${pad('main', 12)}${pad('view', 10)}${pad('shadow(ref)', 12)}${pad('post', 9)}${pad('other', 11)}${pad('minimap(drawn)', 15)}${pad('umw main/view', 14)}${pad('calls m/v/p', 12)}draws`,
  );
  for (const [mode, M] of Object.entries(out.modes)) {
    for (const [pose, P] of Object.entries(M.poses)) {
      for (const [tod, S] of Object.entries(P.path || {})) {
        const m = S.ms;
        const mp = (x) => `${f1(x.med)}/${f1(x.p90)}`;
        const cl = S.calls;
        lines.push(
          `${pad(`${mode}/${pose}/${tod}`, 26)}${pad(mp(m.total), 12)}${pad(mp(m.render), 12)}${pad(mp(m.main), 12)}${pad(mp(m.view), 10)}${pad(mp(m.shadowOnRefresh), 12)}${pad(mp(m.post), 9)}${pad(mp(m.other), 11)}${pad(mp(m.minimapWhenDrawn), 15)}${pad(`${f1(m.umwMain.med)}/${f1(m.umwView.med)}`, 14)}${pad(`${cl.main.med}/${cl.view.med}/${cl.post.med}`, 12)}${k1(S.draws.med)}`,
        );
        const pr = S.profile;
        if (pr) {
          lines.push(`    profile ${pr.file}: busy ${f1(pr.busyMs)} ms (${pr.note})`);
          for (const t of pr.top)
            lines.push(
              `      ${f1(t.ms).padStart(8)} ms ${f1(t.pct).padStart(5)}%  ${t.name}  ${t.at}`,
            );
          lines.push('    by file:');
          for (const t of pr.files)
            lines.push(`      ${f1(t.ms).padStart(8)} ms ${f1(t.pct).padStart(5)}%  ${t.file}`);
        }
      }
    }
  }
  process.stdout.write(`${lines.join('\n')}\n`);
}

// ---------------------------------------------------------------------------------------------
// Runs

async function withChrome(fn) {
  if (!process.env.FT_LOCK_HELD) {
    note('WARNING: not under tools/hifi/ft-lock.sh (and the perf lockf); see the Usage line');
  }
  const dist = resolve(ROOT, process.env.DIST || 'packages/saltline/dist');
  if (!existsSync(join(dist, 'index.html'))) throw new Error(`no build at ${dist}`);
  const server = await servePage(dist, 0, A.isolate);
  const port = server.address().port;
  const prof = mkdtempSync(join(tmpdir(), 'ft-frame-breakdown-'));
  const kids = [];
  onExit(kids, [prof]);
  let launch = null;
  try {
    launch = await launchChrome({ uncapped: true, headful: A.headful }, prof, kids);
    const version = await launch.browser.send('Browser.getVersion');
    return await fn({ launch, port, dist, version });
  } finally {
    await stopChrome(launch, prof);
    server.close();
  }
}

async function measure() {
  for (const m of A.modes) if (!MODES[m]) throw new Error(`unknown mode ${m}`);
  for (const t of A.tods) if (!TODS.includes(t)) throw new Error(`unknown tod ${t}`);
  for (const p of A.poses) if (!DEFS[p]) throw new Error(`unknown pose ${p}`);
  if (A.hold + A.pan > CAP) throw new Error(`--hold + --pan must be <= ${CAP}`);
  const dir = join(OUT, A.label);
  mkdirSync(dir, { recursive: true });
  const poses = existsSync(POSES_FILE) ? JSON.parse(readFileSync(POSES_FILE, 'utf8')) : null;
  if (!poses && !A.livePoses) note('no tools/perf/poses.json: resolving the poses live');
  await withChrome(async ({ launch, port, dist, version }) => {
    const out = {
      tool: 'tools/perf/frame-breakdown.mjs',
      version: 1,
      label: A.label,
      started: new Date().toISOString(),
      finished: null,
      dist: relative(ROOT, dist),
      worktreeHead: gitHead(),
      buildCommit: process.env.BUILD_COMMIT || null,
      args: argv,
      settings: { ...A, dt: DT, url: Object.fromEntries(A.modes.map((m) => [m, pageUrl(m, 0)])) },
      env: { chrome: version.product, revision: version.revision, userAgent: version.userAgent },
      poses: {},
      modes: {},
      errors: [],
    };
    const ctx = { port, dir, poses };
    const save = () =>
      writeFileSync(join(dir, 'breakdown.json'), `${JSON.stringify(rounded(out, 3), null, 1)}\n`);
    for (const mode of A.modes) {
      const M = { url: pageUrl(mode, 0), poses: {} };
      out.modes[mode] = M;
      for (const name of A.poses) {
        note(`${mode} ${name}: loading`);
        try {
          const r = await onePose(launch, ctx, mode, name);
          M.poses[name] = r;
          out.poses[name] = r.pose;
          if (!out.env.renderer && r.env) {
            Object.assign(out.env, {
              renderer: r.env.renderer,
              vendor: r.env.vendor,
              crossOriginIsolated: r.env.crossOriginIsolated,
              timerStepMs: r.env.timerStepMs,
              webgl2: r.env.webgl2,
            });
          }
        } catch (e) {
          note(`${mode} ${name} failed: ${e.stack || e}`);
          out.errors.push({ mode, pose: name, error: String(e.stack || e) });
        }
        save();
      }
    }
    out.finished = new Date().toISOString();
    save();
    printRun(out);
    note(`wrote ${relative(ROOT, join(dir, 'breakdown.json'))}`);
  });
}

async function resolvePoses() {
  await withChrome(async ({ launch, port, dist }) => {
    let tab = null;
    try {
      tab = await openGame(launch, pageUrl('walk', port));
      const names = Object.keys(DEFS);
      const pts = names.flatMap((n) => [
        [DEFS[n].def.x, DEFS[n].def.z],
        [DEFS[n].def.tx, DEFS[n].def.tz],
      ]);
      const hs = await tab.ev(`__fb.heights(${JSON.stringify(pts)})`);
      const at = new Date().toISOString();
      const out = {};
      names.forEach((n, i) => {
        const d = DEFS[n];
        out[n] = {
          ...absolute(n, hs[2 * i], hs[2 * i + 1]),
          def: d.def,
          source: d.source,
          file: d.file,
          line: d.line,
          key: d.key,
          ...(d.note ? { note: d.note } : {}),
          resolved: {
            dist: relative(ROOT, dist),
            build: process.env.BUILD_COMMIT || null,
            worktreeHead: gitHead(),
            mode: 'walk',
            at,
            by: '__G.terrain.heightAt',
          },
        };
      });
      writeFileSync(POSES_FILE, `${JSON.stringify(out, null, 2)}\n`);
      for (const [n, p] of Object.entries(out)) {
        note(
          `${n}: ${p.x},${p.y},${p.z} -> ${p.lx},${p.ly},${p.lz} fov ${p.fov} ground ${p.ground}`,
        );
      }
      note(`wrote ${relative(ROOT, POSES_FILE)}`);
    } finally {
      await closeTab(launch, tab);
    }
  });
}

// ---------------------------------------------------------------------------------------------
// --compare A B (offline)

async function compare(la, lb) {
  const read = (l) => {
    const f = join(OUT, l, 'breakdown.json');
    if (!existsSync(f)) throw new Error(`no ${relative(ROOT, f)}`);
    return JSON.parse(readFileSync(f, 'utf8'));
  };
  const a = read(la);
  const b = read(lb);
  const dirB = join(OUT, lb);
  let sharp = null;
  try {
    sharp = (await import('sharp')).default;
  } catch {
    note('sharp not found: images are not compared');
  }
  const rows = [];
  const keys = (x, y) => [...new Set([...Object.keys(x || {}), ...Object.keys(y || {})])];
  // --fixed-frames runs: the gun mask of a pose is every pixel that hiding the weapon and arms
  // changes, in A or in B, at any of the pose's tods (the pinned weapon pose is the same at every
  // tod, and a dark night gun alone would give too small a mask)
  const gunMasks = new Map();
  const gunMask = async (mode, pose, tods, w, h) => {
    const key = `${mode}/${pose}`;
    if (gunMasks.has(key)) return gunMasks.get(key);
    let mask = null;
    for (const t of tods) {
      const png = `${mode}-${pose}-${t}.png`;
      for (const dir of [join(OUT, la), dirB]) {
        const fs = join(dir, png);
        const fn = join(dir, png.replace(/\.png$/, '-noweapon.png'));
        if (!existsSync(fs) || !existsSync(fn)) continue;
        const s = await sharp(fs).removeAlpha().raw().toBuffer({ resolveWithObject: true });
        const nw = await sharp(fn).removeAlpha().raw().toBuffer({ resolveWithObject: true });
        const ok = (i) => i.info.width === w && i.info.height === h;
        if (!ok(s) || !ok(nw)) continue;
        const ch = s.info.channels;
        mask = mask || new Uint8Array(w * h);
        for (let i = 0, k = 0; i < s.data.length; i += ch, k++) {
          for (let c = 0; c < 3; c++) {
            if (Math.abs(s.data[i + c] - nw.data[i + c]) > 10) {
              mask[k] = 1;
              break;
            }
          }
        }
      }
    }
    gunMasks.set(key, mask);
    return mask;
  };
  for (const mode of keys(a.modes, b.modes)) {
    const MA = a.modes[mode]?.poses || {};
    const MB = b.modes[mode]?.poses || {};
    for (const pose of keys(MA, MB)) {
      for (const tod of keys(MA[pose]?.tods, MB[pose]?.tods)) {
        const sa = MA[pose]?.tods?.[tod]?.summary;
        const sb = MB[pose]?.tods?.[tod]?.summary;
        const row = { mode, pose, tod };
        if (sa && sb) {
          for (const p of ['main', 'shadow', 'view', 'post']) {
            row[p] = { a: sa[p].d, b: sb[p].d, dd: sb[p].d - sa[p].d, dt: sb[p].t - sa[p].t };
          }
          row.programs = { a: sa.programs, b: sb.programs, d: sb.programs - sa.programs };
          row.objects = {
            a: sa.objects.total,
            b: sb.objects.total,
            d: sb.objects.total - sa.objects.total,
            dVisible: sb.objects.visible - sa.objects.visible,
          };
          row.churn = { a: sa.churn, b: sb.churn, d: sb.churn - sa.churn };
          row.lit = { a: sa.lit, b: sb.lit, d: sb.lit - sa.lit };
          row.minimap = { a: sa.minimap.d, b: sb.minimap.d, d: sb.minimap.d - sa.minimap.d };
          if (sa.calls && sb.calls) row.calls = { a: sa.calls, b: sb.calls };
        } else row.missing = sa ? lb : la;
        const pa = MA[pose]?.path?.[tod]?.ms;
        const pb = MB[pose]?.path?.[tod]?.ms;
        const ca = MA[pose]?.path?.[tod]?.calls;
        const cb = MB[pose]?.path?.[tod]?.calls;
        if (ca && cb) row.viewCalls = { a: ca.view.med, b: cb.view.med };
        if (pa && pb) {
          row.path = {};
          for (const k of [
            'total',
            'render',
            'shadow',
            'shadowOnRefresh',
            'other',
            'main',
            'view',
            'post',
            'minimap',
            'minimapWhenDrawn',
            'umwMain',
            'umwView',
          ]) {
            if (!pa[k] || !pb[k]) continue;
            row.path[k] = {
              a: [pa[k].med, pa[k].p90],
              b: [pb[k].med, pb[k].p90],
              dMed: pb[k].med - pa[k].med,
              dP90: pb[k].p90 - pa[k].p90,
              pctMed: pa[k].med ? (100 * (pb[k].med - pa[k].med)) / pa[k].med : null,
            };
          }
        }
        const png = `${mode}-${pose}-${tod}.png`;
        const fa = join(OUT, la, png);
        const fb = join(dirB, png);
        if (sharp && existsSync(fa) && existsSync(fb)) {
          const ia = await sharp(fa).removeAlpha().raw().toBuffer({ resolveWithObject: true });
          const ib = await sharp(fb).removeAlpha().raw().toBuffer({ resolveWithObject: true });
          if (ia.info.width !== ib.info.width || ia.info.height !== ib.info.height) {
            row.image = { error: 'sizes differ' };
          } else {
            const da = ia.data;
            const db = ib.data;
            const diff = Buffer.alloc(da.length);
            let sq = 0;
            let px = 0;
            const ch = ia.info.channels;
            for (let i = 0; i < da.length; i += ch) {
              let big = false;
              for (let c = 0; c < 3; c++) {
                const d = da[i + c] - db[i + c];
                sq += d * d;
                if (Math.abs(d) > 8) big = true;
                diff[i + c] = Math.min(255, Math.abs(d) * 4);
              }
              if (big) px++;
            }
            const n = da.length / ch;
            const out = join(dirB, `diff-vs-${la}-${mode}-${pose}-${tod}.png`);
            await sharp(diff, {
              raw: { width: ia.info.width, height: ia.info.height, channels: ch },
            })
              .png()
              .toFile(out);
            row.image = {
              rmse: Math.sqrt(sq / (n * 3)) / 255,
              pctOver8: (100 * px) / n,
              diff: relative(ROOT, out),
            };
            // --fixed-frames runs: the diff split into gun (the pose's gun mask) and world
            const mask = await gunMask(
              mode,
              pose,
              keys(MA[pose]?.tods, MB[pose]?.tods),
              ia.info.width,
              ia.info.height,
            );
            if (mask) {
              const part = { gun: { sq: 0, px: 0, n: 0 }, world: { sq: 0, px: 0, n: 0 } };
              for (let i = 0, k = 0; i < da.length; i += ch, k++) {
                const p = mask[k] ? part.gun : part.world;
                let big = false;
                for (let c = 0; c < 3; c++) {
                  const d = da[i + c] - db[i + c];
                  p.sq += d * d;
                  if (Math.abs(d) > 8) big = true;
                }
                p.n++;
                if (big) p.px++;
              }
              for (const [k, p] of Object.entries(part)) {
                row.image[k] = {
                  pixels: p.n,
                  rmse: p.n ? Math.sqrt(p.sq / (p.n * 3)) / 255 : 0,
                  pctOver8: p.n ? (100 * p.px) / p.n : 0,
                  pctOfFrame: (100 * p.px) / n,
                };
              }
            }
          }
        }
        const sha = MA[pose]?.tods?.[tod]?.shot;
        const shb = MB[pose]?.tods?.[tod]?.shot;
        if (sha || shb) {
          const sh = (s) => (s ? { frame: s.frame, weapon: s.weapon?.after ?? null } : null);
          row.shot = { a: sh(sha), b: sh(shb) };
        }
        rows.push(row);
      }
    }
  }
  const res = { a: la, b: lb, at: new Date().toISOString(), distA: a.dist, distB: b.dist, rows };
  const file = join(dirB, `compare-${la}-vs-${lb}.json`);
  writeFileSync(file, `${JSON.stringify(rounded(res, 4), null, 1)}\n`);
  const sg = (v) => (v > 0 ? `+${v}` : String(v));
  const lines = [
    `${pad('mode/pose/tod', 28)}${pad('main dd(dt)', 18)}${pad('shadow dd(dt)', 18)}${pad('view dd', 9)}${pad('post dd', 9)}${pad('prog', 6)}${pad('objs', 8)}${pad('churn', 7)}${pad('rmse', 8)}${pad('%>8', 7)}path total med/p90 (B-A ms)`,
  ];
  for (const r of rows) {
    if (r.missing) {
      lines.push(`${pad(`${r.mode}/${r.pose}/${r.tod}`, 28)}missing in ${r.missing}`);
      continue;
    }
    const p = r.path?.total;
    lines.push(
      `${pad(`${r.mode}/${r.pose}/${r.tod}`, 28)}${pad(`${sg(r.main.dd)}(${sg(Math.round(r.main.dt))})`, 18)}${pad(`${sg(r.shadow.dd)}(${sg(Math.round(r.shadow.dt))})`, 18)}${pad(sg(r.view.dd), 9)}${pad(sg(r.post.dd), 9)}${pad(sg(r.programs.d), 6)}${pad(sg(r.objects.d), 8)}${pad(sg(r.churn.d), 7)}${pad(r.image?.rmse !== undefined ? r.image.rmse.toFixed(4) : '-', 8)}${pad(r.image?.pctOver8 !== undefined ? r.image.pctOver8.toFixed(2) : '-', 7)}${p ? `${f2(p.a[0])}/${f2(p.a[1])} -> ${f2(p.b[0])}/${f2(p.b[1])} (${f2(p.dMed)}/${f2(p.dP90)})` : ''}`,
    );
    const g = r.image?.gun;
    const w = r.image?.world;
    if (g && w) {
      lines.push(
        `    image: gun rmse ${g.rmse.toFixed(4)} %>8 ${g.pctOver8.toFixed(2)} (${g.pctOfFrame.toFixed(2)}% of frame, mask ${g.pixels} px) | world rmse ${w.rmse.toFixed(4)} %>8 ${w.pctOver8.toFixed(2)} (${w.pctOfFrame.toFixed(2)}% of frame); shot frames ${r.shot?.a?.frame ?? '-'}/${r.shot?.b?.frame ?? '-'}`,
      );
    }
    if (r.path) {
      const q = r.path;
      lines.push(
        `    path med B-A: render ${f2(q.render.dMed)} main ${f2(q.main.dMed)} view ${f2(q.view.dMed)} shadow(ref) ${f2(q.shadowOnRefresh?.dMed)} post ${f2(q.post?.dMed)} other ${f2(q.other.dMed)} minimap(drawn) ${f2(q.minimapWhenDrawn?.dMed)} umw main/view ${f2(q.umwMain?.dMed)}/${f2(q.umwView?.dMed)} ms; calls view ${r.viewCalls ? `${r.viewCalls.a}->${r.viewCalls.b}` : '-'}`,
      );
    }
  }
  process.stdout.write(`${lines.join('\n')}\n`);
  note(`wrote ${relative(ROOT, file)}`);
}

// ---------------------------------------------------------------------------------------------

const ci = argv.indexOf('--compare');
if (ci >= 0) {
  const [la, lb] = argv.slice(ci + 1, ci + 3);
  if (!la || !lb) throw new Error('--compare needs two labels');
  await compare(la, lb);
} else if (flag('resolve-poses')) {
  await resolvePoses();
} else {
  await measure();
}
process.exit(0);
