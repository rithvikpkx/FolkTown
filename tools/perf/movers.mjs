#!/usr/bin/env node
/**
 * Runtime proof for freezing static matrices.
 *
 * three r180's WebGLRenderer.render() calls scene.updateMatrixWorld() on every call, and
 * Object3D.updateMatrixWorld() recomposes and multiplies every descendant, hidden ones too. Freezing
 * the static subtrees under the campus level root skips that work. This tool is the evidence the
 * freeze needs, taken on one deterministic, frame-indexed camera route:
 *
 *   --movers  which objects move: local matrix, parent or matrix flags change, objects added or
 *             removed, per level subtree / hotspot module (the whole render scene is walked; level
 *             subtrees are keyed level/<root child> or hot:<module>, the rest scene/<child>).
 *   --verify  that no world matrix is stale at the end of any frame: every --every frames, after
 *             render.frame returns, every object of the render scene with matrixWorldAutoUpdate is
 *             checked: matrixWorld == (parent ? parent.matrixWorld × local : local), local =
 *             compose(position, quaternion, scale) when matrixAutoUpdate, else .matrix (abs
 *             tolerance 1e-9 × max(1, |value|)). Nothing in the scene is updated by the check. Two
 *             side lists catch a freeze that switches flags instead: "drift" (matrixAutoUpdate false
 *             but compose(p, q, s) != .matrix: a position write three will never see) and "off"
 *             (matrixWorldAutoUpdate false and matrixWorld != parent × local: skipped by the main
 *             check, counted here). Without a freeze switch the run gives the natural noise (objects
 *             moved during render, after the renderer's update); with one (--extra '&frfreeze=1')
 *             anything new in any list is a frozen object that moved. Also checked: cameras'
 *             matrixWorldInverse == inverse(matrixWorld), and render.viewCamera (the view pass camera,
 *             both auto flags off) == the main camera at the end of the frame. Before the route the
 *             checker runs once on a detached canary tree with one planted fault of each kind
 *             (selfTest in the output): proof that it is not vacuous.
 *
 * Usage (every Chrome job behind both locks, one at a time):
 *   lockf -k tools/shots/perf/.browser.lock tools/hifi/ft-lock.sh node tools/perf/movers.mjs [opts]
 *
 *   --movers             (default) writes tools/shots/perf/movers/<label>.json
 *   --verify             writes tools/shots/perf/movers/<label>-verify.json (both flags: both files)
 *   --walk               walk mode (?walk=1) instead of the shooter (?autostart=1&enemies=off)
 *   --extra '&a=1'       more page params, appended to the URL
 *   --label name         output name (default movers, or verify with --verify alone)
 *   --frames-scale s     route length factor (default 1; 0.1 for a smoke run)
 *   --every n            frames between checks (default 15)
 *   --baseline label     --verify: entries of <label>-verify.json are known noise (matched on type
 *                        and path with sibling indices dropped)
 *   --expect-clean       --verify: exit 1 if any stale / drift / off entry is not in the baseline,
 *                        a baseline entry is stale more than twice as often, the view camera
 *                        mismatches more often or the self-test fails (no baseline: if any)
 *   --poses a,b          only these poses, by name; --poses-file f (default tools/perf/poses.json,
 *                        its def entries, the "optional" ones only when --poses names them; else
 *                        the built-in four: spawn, aerial-core, chauncey-st, rivn-mid)
 *   --no-night, --no-air, --air x0,z0,x1,z1 (air line override)
 *   --settle-max s (25), --settle-stable s (2), --examples n (20), --timeout s (1800),
 *   --headful, --port n (0: any free port)
 *   --eval-end '<expr>'  page expression evaluated after the route (night pass included, promises
 *                        awaited); its value goes into the output JSON as evalEnd and is printed
 *                        on one line (cut at 2000 characters)
 *   env DIST             build to serve (default packages/saltline/dist-base)
 *
 * The route, at noon (q=high, dynres=0, step=1, dt=1/60; frames counted from the snapshot):
 *   for each pose: hold 60 frames, then a 360° yaw pan over 240 frames (pitch kept); between
 *   consecutive poses a ground walk at eye height, max(300, metres / 6) frames (≤ 6 m a frame,
 *   teleport-like steps, so deferred builds fire as for a fast walker); then one air pass 150 m
 *   above the terrain across the campus bounds (inset 50 m), from the corner farthest from the first
 *   pose through it to the far edge, ≤ 6 m a frame. Then __tod('night') (held at the first pose
 *   until it resolves), 90 frames for the probes, and a night pass: every pose, holds only. Every
 *   count is scaled by --frames-scale. The player is pinned under the camera (pos = camera − eye
 *   height, vel 0, eye = camera) after each player update, so the sun and the streaming follow it.
 *
 * Before the route: frames run until __stats().calls (max over the last 8 frames: shadows refresh
 * every other frame) holds within 2 % for --settle-stable seconds (at most --settle-max), at the
 * first pose; then the snapshot (movers registry, first verify check).
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, resolve } from 'node:path';
import {
  launchChrome,
  note,
  onExit,
  ROOT,
  servePage,
  sleep,
  stopChrome,
  until,
} from '../net/browser-kit.mjs';

const OUT = join(ROOT, 'tools/shots/perf/movers');

const DEFAULT_POSES = {
  spawn: { x: 8, eye: 1.7, z: 0, tx: 28, ty: 1.7, tz: 0 },
  'aerial-core': { x: -200, eye: 420, z: 520, tx: -120, ty: 0, tz: -150 },
  'chauncey-st': { x: 594, eye: 1.7, z: 462, tx: 604, ty: 3, tz: 330 },
  'rivn-mid': { x: 965, eye: 1.7, z: 235, tx: 915, ty: 5, tz: 215 },
};

const HELP = `node tools/perf/movers.mjs [--movers] [--verify] [--walk] [--extra '&a=1'] [--label name]
  [--frames-scale s] [--every n] [--baseline label] [--expect-clean] [--poses a,b] [--poses-file f]
  [--no-night] [--no-air] [--air x0,z0,x1,z1] [--settle-max s] [--settle-stable s] [--examples n]
  [--timeout s] [--headful] [--port n] [--eval-end '<js expr>']
  (env DIST: build, default packages/saltline/dist-base)
Run it behind both locks:
  lockf -k tools/shots/perf/.browser.lock tools/hifi/ft-lock.sh node tools/perf/movers.mjs ...`;

// ---------------------------------------------------------------------------------------------
// Options and poses

function parseArgs(argv) {
  const o = {
    movers: false,
    verify: false,
    walk: false,
    extra: '',
    label: '',
    scale: 1,
    every: 15,
    baseline: '',
    expectClean: false,
    poses: '',
    posesFile: join(ROOT, 'tools/perf/poses.json'),
    night: true,
    air: true,
    airLine: null,
    settleMax: 25,
    settleStable: 2,
    examples: 20,
    timeout: 1800,
    headful: false,
    port: 0,
    evalEnd: '',
    help: false,
  };
  const num = (k, v) => {
    const n = Number(v);
    if (!Number.isFinite(n)) throw new Error(`${k} needs a number, got "${v}"`);
    return n;
  };
  for (let i = 0; i < argv.length; i++) {
    let a = argv[i];
    let inline;
    const eq = a.indexOf('=');
    if (a.startsWith('--') && eq > 0) {
      inline = a.slice(eq + 1);
      a = a.slice(0, eq);
    }
    const val = () => {
      if (inline !== undefined) return inline;
      i++;
      if (i >= argv.length) throw new Error(`${a} needs a value`);
      return argv[i];
    };
    switch (a) {
      case '--movers':
        o.movers = true;
        break;
      case '--verify':
        o.verify = true;
        break;
      case '--walk':
        o.walk = true;
        break;
      case '--extra':
        o.extra = val();
        break;
      case '--label':
        o.label = val();
        break;
      case '--frames-scale':
        o.scale = num(a, val());
        break;
      case '--every':
        o.every = Math.max(1, Math.round(num(a, val())));
        break;
      case '--baseline':
        o.baseline = val();
        break;
      case '--expect-clean':
        o.expectClean = true;
        break;
      case '--poses':
        o.poses = val();
        break;
      case '--poses-file':
        o.posesFile = resolve(ROOT, val());
        break;
      case '--no-night':
        o.night = false;
        break;
      case '--no-air':
        o.air = false;
        break;
      case '--air': {
        const v = val()
          .split(',')
          .map((s) => num(a, s));
        if (v.length !== 4) throw new Error('--air needs x0,z0,x1,z1');
        o.airLine = v;
        break;
      }
      case '--settle-max':
        o.settleMax = num(a, val());
        break;
      case '--settle-stable':
        o.settleStable = num(a, val());
        break;
      case '--examples':
        o.examples = Math.max(1, Math.round(num(a, val())));
        break;
      case '--timeout':
        o.timeout = num(a, val());
        break;
      case '--headful':
        o.headful = true;
        break;
      case '--port':
        o.port = Math.round(num(a, val()));
        break;
      case '--eval-end':
        o.evalEnd = val();
        break;
      case '--help':
      case '-h':
        o.help = true;
        break;
      default:
        throw new Error(`unknown option ${a}\n${HELP}`);
    }
  }
  if (!o.movers && !o.verify) o.movers = true;
  if (!(o.scale > 0)) throw new Error('--frames-scale must be > 0');
  if (!o.label) o.label = o.movers ? 'movers' : 'verify';
  if (!/^[\w.-]+$/.test(o.label))
    throw new Error(`--label "${o.label}": letters, digits, . _ - only`);
  return o;
}

const numOr = (v, d) =>
  v === undefined || v === null || v === '' || !Number.isFinite(Number(v)) ? d : Number(v);

const finiteKeys = (p, keys) => keys.every((k) => Number.isFinite(Number(p?.[k])));

/**
 * Poses from a file: an array, { poses: [...] } or { name: pose }. A pose is {x, eye?, z, tx, ty?, tz}
 * (eye and ty are metres above the terrain), {def: {x, eye, z, tx, ty, tz}} as in tools/perf/poses.json
 * (def wins), absolute {x, y, z, lx, ly, lz} or {cam}. An entry whose note says "optional" (or
 * optional: true) is marked optional: loadPoses leaves it out unless --poses names it.
 */
function normPoses(j) {
  let raw = [];
  if (Array.isArray(j)) raw = j;
  else if (Array.isArray(j?.poses)) raw = j.poses;
  else if (j && typeof j === 'object') {
    const src = j.poses && typeof j.poses === 'object' ? j.poses : j;
    raw = Object.entries(src).map(([name, p]) =>
      p && typeof p === 'object' ? { name, ...p } : null,
    );
  }
  const out = [];
  for (const [i, p0] of raw.entries()) {
    if (!p0 || typeof p0 !== 'object') continue;
    const name = String(p0.name ?? p0.id ?? `pose${i}`);
    const optional = p0.optional === true || /\boptional\b/i.test(String(p0.note ?? ''));
    const rel = ['x', 'z', 'tx', 'tz'];
    const p = p0.def && typeof p0.def === 'object' && finiteKeys(p0.def, rel) ? p0.def : p0;
    let cam = p.cam;
    if (typeof cam === 'string') cam = cam.split(',').map(Number);
    if (!cam && Array.isArray(p.pos) && Array.isArray(p.look)) cam = [...p.pos, ...p.look];
    const abs = ['x', 'y', 'z', 'lx', 'ly', 'lz'];
    if (!cam && !finiteKeys(p, rel) && finiteKeys(p, abs)) cam = abs.map((k) => p[k]);
    if (
      Array.isArray(cam) &&
      cam.length >= 6 &&
      cam.slice(0, 6).every((v) => Number.isFinite(+v))
    ) {
      out.push({ name, cam: cam.slice(0, 6).map(Number), ...(optional ? { optional } : {}) });
      continue;
    }
    const x = Number(p.x);
    const z = Number(p.z);
    const tx = Number(p.tx);
    const tz = Number(p.tz);
    if (![x, z, tx, tz].every(Number.isFinite)) {
      note(`poses: skipping "${name}" (needs x, z, tx, tz; def; x, y, z, lx, ly, lz; or cam)`);
      continue;
    }
    out.push({
      name,
      x,
      z,
      tx,
      tz,
      eye: numOr(p.eye, 1.7),
      ty: numOr(p.ty, 2),
      ...(optional ? { optional } : {}),
    });
  }
  return out;
}

function loadPoses(o) {
  let poses = normPoses(DEFAULT_POSES);
  let from = 'built-in';
  if (existsSync(o.posesFile)) {
    try {
      const list = normPoses(JSON.parse(readFileSync(o.posesFile, 'utf8')));
      if (list.length) {
        poses = list;
        from = o.posesFile;
      } else note(`poses: no usable pose in ${o.posesFile}; using the built-in four`);
    } catch (e) {
      note(`poses: ${o.posesFile} unreadable (${e.message}); using the built-in four`);
    }
  }
  if (o.poses) {
    const want = o.poses.split(',').map((s) => s.trim());
    const miss = want.filter((n) => !poses.some((p) => p.name === n));
    if (miss.length) {
      throw new Error(
        `unknown pose(s) ${miss.join(', ')}; have ${poses.map((p) => p.name).join(', ')}`,
      );
    }
    poses = want.map((n) => poses.find((p) => p.name === n));
  } else {
    const opt = poses.filter((p) => p.optional);
    if (opt.length) {
      note(`poses: leaving out optional ${opt.map((p) => p.name).join(', ')} (name it in --poses)`);
      poses = poses.filter((p) => !p.optional);
    }
  }
  return { poses, from };
}

// ---------------------------------------------------------------------------------------------
// The in-page harness. Serialised with toString(): self-contained, nothing from this module.

function harness(cfg) {
  const W = window;
  const G = W.__G;
  const THREE = G.THREE;
  const R = G.render;
  const scene = R?.scene || G.scene;
  const level = G.level;
  const root = level?.root || null;
  const terrain = G.terrain || level?.terrain || null;
  const cam = G.camera;
  const player = G.player;
  const OBR = THREE.Object3D.prototype.onBeforeRender;
  const now = () => performance.now();
  const hAt = (x, z) => {
    try {
      const h = terrain ? terrain.heightAt(x, z) : 0;
      return Number.isFinite(h) ? h : 0;
    } catch {
      return 0;
    }
  };
  if (!scene || !R || typeof R.frame !== 'function')
    throw new Error('no render scene / render.frame');

  const st = {
    phase: 'settle',
    frame: 0,
    seg: 0,
    j: 0,
    done: false,
    error: null,
    errs: [],
    t0: 0,
    t1: 0,
    settleFrames: 0,
    cq: [0, 0, 0, 0, 0, 0, 0, 0],
    ci: 0,
    snapMs: 0,
    mvMs: [],
    vMs: [],
    states: {},
  };
  const end = () => {
    if (st.done) return;
    st.phase = 'done';
    st.done = true;
    st.t1 = now();
    W.__step = 0;
  };
  const fail = (where, e) => {
    const s = `${where}: ${e?.stack || e}`;
    if (st.errs.length < 20) st.errs.push(s);
    if (!st.error) st.error = s;
    end();
  };

  // ---- the route
  const S = cfg.scale;
  const nf = (n) => Math.max(2, Math.round(n * S));
  const poses = cfg.poses.map((p) =>
    p.cam
      ? { name: p.name, x: p.cam[0], z: p.cam[2], pos: p.cam.slice(0, 3), look: p.cam.slice(3, 6) }
      : {
          name: p.name,
          x: p.x,
          z: p.z,
          pos: [p.x, hAt(p.x, p.z) + p.eye, p.z],
          look: [p.tx, hAt(p.tx, p.tz) + p.ty, p.tz],
        },
  );
  const bounds = (() => {
    const b = level?.campus?.bounds;
    if (b && [b.minX, b.maxX, b.minZ, b.maxZ].every(Number.isFinite)) {
      return {
        minX: b.minX,
        maxX: b.maxX,
        minZ: b.minZ,
        maxZ: b.maxZ,
        from: 'level.campus.bounds',
      };
    }
    const t = terrain;
    if (t && [t.x0, t.z0, t.dx, t.dz, t.nx, t.nz].every(Number.isFinite)) {
      return {
        minX: t.x0,
        maxX: t.x0 + t.dx * (t.nx - 1),
        minZ: t.z0,
        maxZ: t.z0 + t.dz * (t.nz - 1),
        from: 'terrain grid',
      };
    }
    return { minX: -1500, maxX: 1500, minZ: -1500, maxZ: 1500, from: 'fallback' };
  })();
  const airLine = () => {
    if (cfg.airLine) return { a: cfg.airLine.slice(0, 2), b: cfg.airLine.slice(2, 4) };
    const I = 50;
    const x0 = bounds.minX + I;
    const x1 = bounds.maxX - I;
    const z0 = bounds.minZ + I;
    const z1 = bounds.maxZ - I;
    const c = poses[0];
    const corners = [
      [x0, z0],
      [x1, z0],
      [x0, z1],
      [x1, z1],
    ];
    let a = corners[0];
    let far = -1;
    for (const q of corners) {
      const d = Math.hypot(q[0] - c.x, q[1] - c.z);
      if (d > far) {
        far = d;
        a = q;
      }
    }
    if (!(c.x > x0 && c.x < x1 && c.z > z0 && c.z < z1))
      return { a, b: [x0 + x1 - a[0], z0 + z1 - a[1]] };
    const len = Math.hypot(c.x - a[0], c.z - a[1]) || 1;
    const ux = (c.x - a[0]) / len;
    const uz = (c.z - a[1]) / len;
    let t = Number.POSITIVE_INFINITY;
    if (ux > 1e-9) t = Math.min(t, (x1 - a[0]) / ux);
    else if (ux < -1e-9) t = Math.min(t, (x0 - a[0]) / ux);
    if (uz > 1e-9) t = Math.min(t, (z1 - a[1]) / uz);
    else if (uz < -1e-9) t = Math.min(t, (z0 - a[1]) / uz);
    if (!Number.isFinite(t) || t < len) t = len;
    return { a, b: [a[0] + ux * t, a[1] + uz * t] };
  };
  const segs = [];
  const line = (k, tag, a, b, extra) => {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    segs.push({
      k,
      tag,
      a,
      b,
      ux: (b[0] - a[0]) / d,
      uz: (b[1] - a[1]) / d,
      metres: Math.round(d),
      n: Math.max(2, Math.round(Math.max(300, d / 6) * S)),
      ...extra,
    });
  };
  for (const [i, p] of poses.entries()) {
    segs.push({ k: 'hold', tag: `${p.name}:hold`, p, n: nf(60) });
    segs.push({ k: 'pan', tag: `${p.name}:pan`, p, n: nf(240) });
    const q = poses[i + 1];
    if (q) line('walk', `walk:${p.name}>${q.name}`, [p.x, p.z], [q.x, q.z]);
  }
  if (cfg.air) {
    const A = airLine();
    line('air', 'air', A.a, A.b, { alt: 150 });
  }
  if (cfg.night) {
    segs.push({ k: 'tod', tag: 'tod:night', p: poses[0], n: 3000 });
    segs.push({ k: 'hold', tag: 'night:settle', p: poses[0], n: nf(90) });
    for (const p of poses) segs.push({ k: 'hold', tag: `night:${p.name}`, p, n: nf(60) });
  }
  const planned = segs.reduce((s, x) => s + (x.k === 'tod' ? 0 : x.n), 0);

  // ---- camera + player pin
  const pin = { on: false, x: 0, y: 0, z: 0 };
  const eyeH = (() => {
    try {
      const d = player.eye.y - player.pos.y;
      return d > 0.5 && d < 2.5 ? d : 1.7;
    } catch {
      return 1.7;
    }
  })();
  const pinPlayer = () => {
    if (!pin.on || !player?.pos) return;
    player.pos.set(pin.x, pin.y - eyeH, pin.z);
    player.vel?.set?.(0, 0, 0);
    player.eye?.set?.(pin.x, pin.y, pin.z);
  };
  if (player && typeof player.update === 'function') {
    const pu = player.update;
    player.update = function (...a) {
      const r = pu.apply(this, a);
      try {
        pinPlayer();
      } catch (e) {
        fail('pin', e);
      }
      return r;
    };
  }
  const apply = (x, y, z, lx, ly, lz) => {
    cam.position.set(x, y, z);
    cam.lookAt(lx, ly, lz);
    pin.on = true;
    pin.x = x;
    pin.y = y;
    pin.z = z;
    pinPlayer();
  };
  const applyPose = (p) => apply(p.pos[0], p.pos[1], p.pos[2], p.look[0], p.look[1], p.look[2]);
  const startTod = (s) => {
    s.t0 = now();
    if (typeof W.__tod !== 'function') {
      s.ok = true;
      s.err = 'no window.__tod';
      return;
    }
    try {
      Promise.resolve(W.__tod('night')).then(
        () => {
          s.ok = true;
        },
        (e) => {
          s.ok = true;
          s.err = String(e);
        },
      );
    } catch (e) {
      s.ok = true;
      s.err = String(e);
    }
  };
  const applySeg = (s, j) => {
    if (s.k === 'hold' || s.k === 'tod') {
      applyPose(s.p);
      if (s.k === 'tod' && j === 0) startTod(s);
      return;
    }
    if (s.k === 'pan') {
      const [x, y, z] = s.p.pos;
      const dx = s.p.look[0] - x;
      const dz = s.p.look[2] - z;
      const hl = Math.hypot(dx, dz) || 1;
      const a = Math.atan2(dx, dz) + (2 * Math.PI * j) / s.n;
      apply(x, y, z, x + Math.sin(a) * hl, s.p.look[1], z + Math.cos(a) * hl);
      return;
    }
    const u = j / (s.n - 1);
    const x = s.a[0] + (s.b[0] - s.a[0]) * u;
    const z = s.a[1] + (s.b[1] - s.a[1]) * u;
    if (s.k === 'walk') {
      const lx = x + s.ux * 30;
      const lz = z + s.uz * 30;
      apply(x, hAt(x, z) + 1.7, z, lx, hAt(lx, lz) + 1.7, lz);
    } else {
      const lx = x + s.ux * 300;
      const lz = z + s.uz * 300;
      apply(x, hAt(x, z) + s.alt, z, lx, hAt(lx, lz), lz);
    }
  };
  const next = () => {
    segs[st.seg].f1 = st.frame;
    st.seg++;
    st.j = 0;
  };
  const benchFrame = () => {
    if (st.phase === 'settle' || st.phase === 'arm') {
      applyPose(poses[0]);
      st.settleFrames++;
      return;
    }
    if (st.phase !== 'route') return;
    const s = segs[st.seg];
    if (!s) return;
    if (st.j === 0) s.f0 = st.frame;
    applySeg(s, st.j);
    st.j++;
    if (s.k === 'tod') {
      if (s.ok || st.j >= s.n || now() - s.t0 > 30000) {
        s.frames = st.j;
        s.ms = Math.round(now() - s.t0);
        if (!s.ok) s.err = 'timed out';
        next();
      }
    } else if (st.j >= s.n) next();
  };
  G.bench = {
    frame() {
      try {
        benchFrame();
      } catch (e) {
        fail('bench', e);
      }
    },
  };
  const segAt = (f) => {
    for (const s of segs)
      if (s.f0 !== undefined && f >= s.f0 && f <= (s.f1 ?? Infinity)) return s.tag;
    return f < 0 ? 'snapshot' : '?';
  };

  // ---- subtree keys, paths
  let modMap = new Map();
  const refreshMods = () => {
    modMap = new Map();
    for (const l of W.__hifi?.hot?.list || [])
      if (l?.group) modMap.set(l.group, l.name || l.id || '?');
  };
  const subNames = [];
  const subIdx = new Map();
  const subOf = (key) => {
    let i = subIdx.get(key);
    if (i === undefined) {
      i = subNames.length;
      subNames.push(key);
      subIdx.set(key, i);
    }
    return i;
  };
  const fam = (o) => (o.name ? o.name.replace(/-?\d+/g, 'N') : o.type || '?');
  const childKey = (parent, c) => {
    if (parent === scene) return c === root ? 'level' : `scene/${fam(c)}`;
    const m = modMap.get(c);
    return m ? `hot:${m}` : `level/${fam(c)}`;
  };
  const keyOf = (o) => {
    if (o === scene) return 'scene';
    if (o === root) return 'level';
    let k = o;
    while (k.parent && k.parent !== scene && k.parent !== root) k = k.parent;
    return k.parent ? childKey(k.parent, k) : 'detached';
  };
  const segOf = (cache, parent, o, i) => {
    if (!parent) return '';
    const nm = o.name;
    if (!nm) return `#${i}`;
    let m = cache.get(parent);
    if (!m) {
      m = new Map();
      for (const c of parent.children) if (c.name) m.set(c.name, (m.get(c.name) || 0) + 1);
      cache.set(parent, m);
    }
    return (m.get(nm) || 0) > 1 ? `${nm}#${i}` : nm;
  };
  const effVisible = (o) => {
    for (let k = o; k; k = k.parent) if (!k.visible) return false;
    return true;
  };

  // ---- movers: a registry of every object of the scene (ids by WeakMap, state in typed arrays)
  const M = new THREE.Matrix4();
  const localOf = (o) =>
    o.matrixAutoUpdate ? M.compose(o.position, o.quaternion, o.scale) : M.copy(o.matrix);
  const ids = new WeakMap();
  const seg = [];
  const typ = [];
  let cap = 0;
  let N = 0;
  let epoch = 0;
  let par;
  let seen;
  let kids;
  let sub;
  let flg; // 1 matrixAutoUpdate, 2 matrixWorldAutoUpdate, 4 mesh, 8 removed, 16 added, 32/64 first flags
  let born;
  let mat;
  const grow = (need) => {
    let nc = cap || 1 << 16;
    while (nc < need) nc *= 2;
    if (nc === cap) return;
    const re = (A, T, k = 1) => {
      const b = new T(nc * k);
      if (A) b.set(A);
      return b;
    };
    par = re(par, Int32Array);
    seen = re(seen, Int32Array);
    kids = re(kids, Int32Array);
    sub = re(sub, Int32Array);
    flg = re(flg, Uint8Array);
    born = re(born, Int32Array);
    mat = re(mat, Float64Array, 16);
    cap = nc;
  };
  const movers = new Map();
  const mover = (id) => {
    let m = movers.get(id);
    if (!m) {
      m = { kinds: 0, n: 0, f0: -1, f1: -1, t0: null, maxD: 0, maxStep: 0, rs: false };
      m.pn = 0;
      m.pf0 = -1;
      m.pf1 = -1;
      m.from = -1;
      m.fn = 0;
      m.ff0 = -1;
      movers.set(id, m);
    }
    return m;
  };
  const addRoots = [];
  const remRoots = [];
  const backs = new Map();
  const conts = new Map();
  const mvTotals = { walks: 0, live: 0, maxLive: 0 };
  const mvWalk = (isSnap) => {
    refreshMods();
    const dup = new Map();
    epoch++;
    const f = isSnap ? -1 : st.frame;
    const curAdd = new Map();
    let live = 0;
    const visit = (o, parent, pid, si, i) => {
      let id = ids.get(o);
      const fl = (o.matrixAutoUpdate ? 1 : 0) | (o.matrixWorldAutoUpdate ? 2 : 0);
      const e = localOf(o).elements;
      live++;
      if (id === undefined) {
        id = N++;
        if (N > cap) grow(N);
        ids.set(o, id);
        par[id] = pid;
        sub[id] = si;
        seg[id] = segOf(dup, parent, o, i);
        typ[id] = o.type;
        kids[id] = o.children.length;
        born[id] = f;
        flg[id] = fl | (o.isMesh ? 4 : 0) | (isSnap ? 0 : 16) | (fl << 5);
        mat.set(e, id * 16);
        if (!isSnap) {
          const r = pid >= 0 ? curAdd.get(pid) : undefined;
          if (r === undefined) {
            curAdd.set(id, addRoots.length);
            addRoots.push({ id, f, desc: 1 });
          } else {
            curAdd.set(id, r);
            addRoots[r].desc++;
          }
        }
      } else {
        if (flg[id] & 8) {
          flg[id] &= ~8;
          backs.set(id, (backs.get(id) || 0) + 1);
        }
        if (par[id] !== pid) {
          const m = mover(id);
          if (!(m.kinds & 2)) {
            m.from = par[id];
            m.pf0 = f;
          }
          m.kinds |= 2;
          m.pn++;
          m.pf1 = f;
          par[id] = pid;
        }
        if ((flg[id] & 3) !== fl) {
          const m = mover(id);
          if (!(m.kinds & 4)) m.ff0 = f;
          m.kinds |= 4;
          m.fn++;
          flg[id] = (flg[id] & ~3) | fl;
        }
        const b = id * 16;
        let moved = false;
        let rs = false;
        for (let k = 0; k < 16; k++) {
          const x = mat[b + k];
          const y = e[k];
          if (x !== y && !(Number.isNaN(x) && Number.isNaN(y))) {
            moved = true;
            if (k < 11 && k % 4 !== 3) rs = true;
          }
        }
        if (moved) {
          const m = mover(id);
          if (!(m.kinds & 1)) {
            m.f0 = f;
            m.t0 = [mat[b + 12], mat[b + 13], mat[b + 14]];
          }
          m.kinds |= 1;
          m.n++;
          m.f1 = f;
          if (rs) m.rs = true;
          const step = Math.hypot(e[12] - mat[b + 12], e[13] - mat[b + 13], e[14] - mat[b + 14]);
          const d = Math.hypot(e[12] - m.t0[0], e[13] - m.t0[1], e[14] - m.t0[2]);
          if (step > m.maxStep) m.maxStep = step;
          if (d > m.maxD) m.maxD = d;
          mat.set(e, b);
        }
        const nk = o.children.length;
        if (nk !== kids[id]) {
          let c = conts.get(id);
          if (!c) {
            c = { n: 0, min: kids[id], max: kids[id] };
            conts.set(id, c);
          }
          c.n++;
          if (nk < c.min) c.min = nk;
          if (nk > c.max) c.max = nk;
          kids[id] = nk;
        }
      }
      seen[id] = epoch;
      const ch = o.children;
      for (let k = 0; k < ch.length; k++) {
        const c = ch[k];
        const csi = o === scene || o === root ? subOf(childKey(o, c)) : si;
        visit(c, o, id, csi, k);
      }
    };
    visit(scene, null, -1, subOf('scene'), 0);
    if (!isSnap) {
      const curRem = new Map();
      for (let id = 0; id < N; id++) {
        if (seen[id] === epoch || flg[id] & 8) continue;
        flg[id] |= 8;
        const pid = par[id];
        const r = pid >= 0 ? curRem.get(pid) : undefined;
        if (r === undefined) {
          curRem.set(id, remRoots.length);
          remRoots.push({ id, f, desc: 1 });
        } else {
          curRem.set(id, r);
          remRoots[r].desc++;
        }
      }
    }
    mvTotals.walks++;
    mvTotals.live = live;
    if (live > mvTotals.maxLive) mvTotals.maxLive = live;
  };
  const pathOf = (id) => {
    const s = [];
    for (let k = id, g = 0; k >= 0 && g < 256; k = par[k], g++) if (seg[k]) s.push(seg[k]);
    return s.reverse().join('/');
  };
  const r3 = (v) => Math.round(v * 1000) / 1000;
  const mvResult = () => {
    const K = cfg.examples;
    const S2 = subNames.map((name) => ({
      subtree: name,
      module: name.startsWith('hot:') ? name.slice(4) : null,
      objects0: 0,
      meshes0: 0,
      objects: 0,
      meshes: 0,
      frozen0: 0,
      movers: 0,
      transform: 0,
      parent: 0,
      flags: 0,
      added: 0,
      addedRoots: 0,
      removed: 0,
      removedRoots: 0,
      back: 0,
      backObjects: 0,
      containers: 0,
      addedBySeg: {},
      removedBySeg: {},
      moverList: [],
      addedList: [],
      removedList: [],
      backList: [],
      containerList: [],
      frozenList: [],
    }));
    const frozenKinds = {};
    for (let id = 0; id < N; id++) {
      const s = S2[sub[id]];
      const fl = flg[id];
      if (born[id] === -1) {
        s.objects0++;
        if (fl & 4) s.meshes0++;
        if ((fl & 96) !== 96) {
          s.frozen0++;
          const kind = `${typ[id]} mau=${!!(fl & 32)} mwau=${!!(fl & 64)}`;
          frozenKinds[kind] = (frozenKinds[kind] || 0) + 1;
          if (s.frozenList.length < K) {
            s.frozenList.push({
              path: pathOf(id),
              type: typ[id],
              matrixAutoUpdate: !!(fl & 32),
              matrixWorldAutoUpdate: !!(fl & 64),
            });
          }
        }
      }
      if (!(fl & 8)) {
        s.objects++;
        if (fl & 4) s.meshes++;
      }
    }
    const mv = [...movers.entries()].sort((a, b) => b[1].n + b[1].pn - (a[1].n + a[1].pn));
    for (const [id, m] of mv) {
      const s = S2[sub[id]];
      s.movers++;
      const kinds = [];
      if (m.kinds & 1) {
        s.transform++;
        kinds.push(m.rs ? 'transform+rot/scale' : 'transform');
      }
      if (m.kinds & 2) {
        s.parent++;
        kinds.push('parent');
      }
      if (m.kinds & 4) {
        s.flags++;
        kinds.push('flags');
      }
      const lim = s.module ? Math.max(K, 500) : K;
      if (s.moverList.length < lim) {
        const e = { path: pathOf(id), type: typ[id], kind: kinds.join(',') };
        if (m.kinds & 1) {
          Object.assign(e, { changes: m.n, first: m.f0, last: m.f1, seg: segAt(m.f0 - 1) });
          Object.assign(e, { maxDelta: r3(m.maxD), maxStep: r3(m.maxStep) });
        }
        if (m.kinds & 2) {
          Object.assign(e, { parentChanges: m.pn, parentFirst: m.pf0, parentLast: m.pf1 });
          e.fromParent = m.from >= 0 ? pathOf(m.from) : null;
        }
        if (m.kinds & 4) Object.assign(e, { flagChanges: m.fn, flagFirst: m.ff0 });
        e.flags = `mau=${!!(flg[id] & 1)} mwau=${!!(flg[id] & 2)}`;
        s.moverList.push(e);
      }
    }
    const roots = (list, key, cnt, rcnt, bySeg) => {
      for (const r of list) {
        const s = S2[sub[r.id]];
        s[cnt] += r.desc;
        s[rcnt]++;
        const tag = segAt(r.f - 1);
        s[bySeg][tag] = (s[bySeg][tag] || 0) + r.desc;
        if (s[key].length < K) {
          s[key].push({
            path: pathOf(r.id),
            type: typ[r.id],
            frame: r.f,
            seg: tag,
            objects: r.desc,
          });
        }
      }
    };
    roots(addRoots, 'addedList', 'added', 'addedRoots', 'addedBySeg');
    roots(remRoots, 'removedList', 'removed', 'removedRoots', 'removedBySeg');
    for (const [id, n] of backs) {
      const s = S2[sub[id]];
      s.back += n;
      s.backObjects++;
      if (s.backList.length < K) s.backList.push({ path: pathOf(id), type: typ[id], times: n });
    }
    for (const [id, c] of [...conts.entries()].sort((a, b) => b[1].n - a[1].n)) {
      const s = S2[sub[id]];
      s.containers++;
      if (s.containerList.length < K) {
        s.containerList.push({
          path: pathOf(id),
          type: typ[id],
          changes: c.n,
          min: c.min,
          max: c.max,
        });
      }
    }
    const tot = (k) => S2.reduce((a, s) => a + s[k], 0);
    const lvl = S2.filter(
      (s) => s.subtree === 'level' || s.subtree.startsWith('level/') || s.module,
    );
    const ltot = (k) => lvl.reduce((a, s) => a + s[k], 0);
    return {
      totals: {
        objects0: tot('objects0'),
        objects: tot('objects'),
        meshes: tot('meshes'),
        movers: tot('movers'),
        transform: tot('transform'),
        parent: tot('parent'),
        flags: tot('flags'),
        added: tot('added'),
        removed: tot('removed'),
        back: tot('back'),
        frozen0: tot('frozen0'),
        containers: tot('containers'),
      },
      level: {
        objects0: ltot('objects0'),
        objects: ltot('objects'),
        movers: ltot('movers'),
        added: ltot('added'),
        removed: ltot('removed'),
        frozen0: ltot('frozen0'),
      },
      walks: mvTotals.walks,
      liveLast: mvTotals.live,
      liveMax: mvTotals.maxLive,
      registered: N,
      frozenKinds,
      subtrees: S2,
    };
  };

  // ---- verify: matrixWorld against parent.matrixWorld × local after render.frame
  const VA = new THREE.Matrix4();
  const VB = new THREE.Matrix4();
  const VC = new THREE.Matrix4();
  const CAP = 20000;
  const vt = { checks: 0, objects: 0, maxObjects: 0, off: 0, offLast: 0, overflow: 0 };
  const vSink = () => ({ stale: new Map(), drift: new Map(), off: new Map(), n: 0, skipped: 0 });
  const vMain = vSink();
  const vStale = vMain.stale;
  const vDrift = vMain.drift;
  const vOff = vMain.off;
  const diff = (x, y) => {
    let m = 0;
    for (let k = 0; k < 16; k++) {
      const a = x[k];
      const b = y[k];
      const d = Math.abs(a - b);
      if (d > 1e-9 * Math.max(1, Math.abs(b))) {
        if (d > m) m = d;
      } else if (Number.isNaN(d) && !(Number.isNaN(a) && Number.isNaN(b)))
        m = Number.POSITIVE_INFINITY;
    }
    return m;
  };
  let vDup = new Map();
  const vPath = (o) => {
    const s = [];
    for (let k = o, g = 0; k?.parent && g < 256; k = k.parent, g++) {
      s.push(segOf(vDup, k.parent, k, k.parent.children.indexOf(k)));
    }
    return s.reverse().join('/');
  };
  const vRec = (map, o, f) => {
    let r = map.get(o);
    if (!r) {
      if (map.size >= CAP) {
        vt.overflow++;
        return null;
      }
      r = {
        path: vPath(o),
        type: o.type,
        name: o.name,
        sub: keyOf(o),
        n: 0,
        first: f,
        last: f,
        maxDelta: 0,
        moved: 0,
        chain: 0,
        inv: 0,
        onBeforeRender: o.onBeforeRender !== OBR,
        visible: effVisible(o),
        mau: o.matrixAutoUpdate,
        mwau: o.matrixWorldAutoUpdate,
      };
      map.set(o, r);
    }
    r.n++;
    r.last = f;
    return r;
  };
  // one tree: every object with matrixWorldAutoUpdate must satisfy matrixWorld == parent.matrixWorld
  // × local (local = compose(p, q, s) when matrixAutoUpdate, else .matrix); cameras also need
  // matrixWorldInverse == inverse(matrixWorld). Reads only: nothing in the tree is updated.
  const vTree = (top, sink, f) => {
    const visit = (o, parent) => {
      sink.n++;
      const mau = o.matrixAutoUpdate;
      if (mau) VA.compose(o.position, o.quaternion, o.scale);
      else VA.copy(o.matrix);
      if (parent) VB.multiplyMatrices(parent.matrixWorld, VA);
      else VB.copy(VA);
      const d = diff(o.matrixWorld.elements, VB.elements);
      if (o.matrixWorldAutoUpdate === true) {
        let inv = 0;
        if (o.isCamera && o.matrixWorldInverse) {
          VC.copy(o.matrixWorld).invert();
          inv = diff(o.matrixWorldInverse.elements, VC.elements);
        }
        if (d > 0 || inv > 0) {
          // why: p/q/s written after the last updateMatrix (moved), and/or matrixWorld not
          // recomputed from parent.matrixWorld × .matrix (parent chain stale)
          let moved = false;
          if (mau) {
            VC.compose(o.position, o.quaternion, o.scale);
            moved = diff(o.matrix.elements, VC.elements) > 0;
          }
          if (parent) VB.multiplyMatrices(parent.matrixWorld, o.matrix);
          else VB.copy(o.matrix);
          const chain = diff(o.matrixWorld.elements, VB.elements) > 0;
          const r = vRec(sink.stale, o, f);
          if (r) {
            const m = Math.max(d, inv);
            if (m > r.maxDelta) r.maxDelta = m;
            if (moved) r.moved++;
            if (chain) r.chain++;
            if (inv > 0) r.inv++;
          }
        }
      } else {
        sink.skipped++;
        if (d > 0) {
          const r = vRec(sink.off, o, f);
          if (r && d > r.maxDelta) r.maxDelta = d;
        }
      }
      if (!mau) {
        VC.compose(o.position, o.quaternion, o.scale);
        const dd = diff(o.matrix.elements, VC.elements);
        if (dd > 0) {
          const r = vRec(sink.drift, o, f);
          if (r && dd > r.maxDelta) r.maxDelta = dd;
        }
      }
      const ch = o.children;
      for (let k = 0; k < ch.length; k++) visit(ch[k], o);
    };
    visit(top, top.parent || null);
  };
  // the view pass renders with render.viewCamera (matrices copied from the main camera, both auto
  // flags off): at the end of a frame it must still match the main camera
  const mainCam = R.camera || cam;
  const viewCam = R.viewCamera && R.viewCamera !== mainCam ? R.viewCamera : null;
  const inSceneOf = (o) => {
    for (let k = o; k; k = k.parent) if (k === scene) return true;
    return false;
  };
  const vView = {
    present: !!viewCam,
    inScene: viewCam ? inSceneOf(viewCam) : null,
    children: viewCam ? viewCam.children.length : null,
    checks: 0,
    bad: 0,
    first: -1,
    last: -1,
    maxDelta: 0,
  };
  const vCheck = () => {
    refreshMods();
    vDup = new Map();
    vt.checks++;
    const f = st.frame;
    const n0 = vMain.n;
    const s0 = vMain.skipped;
    vTree(scene, vMain, f);
    if (viewCam) {
      vView.checks++;
      const d1 = diff(viewCam.matrixWorld.elements, mainCam.matrixWorld.elements);
      VC.copy(viewCam.matrixWorld).invert();
      const d2 = diff(viewCam.matrixWorldInverse.elements, VC.elements);
      if (d1 > 0 || d2 > 0) {
        vView.bad++;
        if (vView.first < 0) vView.first = f;
        vView.last = f;
        vView.maxDelta = Math.max(vView.maxDelta, d1, d2);
      }
    }
    const n = vMain.n - n0;
    const off = vMain.skipped - s0;
    vt.objects += n;
    if (n > vt.maxObjects) vt.maxObjects = n;
    vt.off += off;
    vt.offLast = off;
  };
  // the checker on a detached canary tree with one planted fault of each kind: proves it is not vacuous
  const vSelfTest = () => {
    try {
      const sink = vSink();
      const mk = (name, T = THREE.Object3D) => {
        const o = new T();
        o.name = name;
        return o;
      };
      const A = mk('canary', THREE.Group);
      const B = mk('moved');
      const C = mk('chain');
      const C2 = mk('chain-child');
      const D = mk('drift');
      const E = mk('off');
      const F = mk('still');
      const K = mk('camera', THREE.PerspectiveCamera);
      D.matrixAutoUpdate = false;
      E.matrixWorldAutoUpdate = false;
      A.add(B, C, D, E, F, K);
      C.add(C2);
      A.position.set(1, 2, 3);
      A.rotation.set(0.1, 0.2, 0.3);
      A.updateMatrixWorld(true);
      B.position.x += 0.5; // written after the update: stale, moved
      C.position.y += 1;
      C.updateMatrix(); // .matrix current, matrixWorld not: stale, chain
      D.position.z += 1; // matrixAutoUpdate false: drift
      E.position.x += 2; // matrixWorldAutoUpdate false and wrong: off
      K.matrixWorldInverse.identity(); // camera inverse out of date: stale, inv
      vTree(A, sink, -1);
      const get = (m, nm) => [...m.values()].find((r) => r.name === nm);
      const cases = {
        moved: !!get(sink.stale, 'moved')?.moved && !get(sink.stale, 'moved')?.chain,
        chain: !!get(sink.stale, 'chain')?.chain && !get(sink.stale, 'chain')?.moved,
        drift: !!get(sink.drift, 'drift') && !get(sink.stale, 'drift'),
        off: !!get(sink.off, 'off') && !get(sink.stale, 'off'),
        cameraInverse: !!get(sink.stale, 'camera')?.inv,
        cleanObjectsPass: !get(sink.stale, 'still') && !get(sink.stale, 'canary'),
        // a child of a stale node is consistent with it: only the top stale node is reported
        childOfStaleNotReported: !get(sink.stale, 'chain-child'),
      };
      return {
        ok: Object.values(cases).every(Boolean),
        cases,
        reported: {
          stale: [...sink.stale.values()].map((r) => r.name),
          drift: [...sink.drift.values()].map((r) => r.name),
          off: [...sink.off.values()].map((r) => r.name),
        },
      };
    } catch (e) {
      return { ok: false, error: String(e?.stack || e) };
    }
  };
  const vSelf = cfg.verify ? vSelfTest() : null;
  const top = (sub) =>
    sub === 'level' || sub.startsWith('level/') || sub.startsWith('hot:') ? 'level' : sub;
  const vList = (map) =>
    [...map.values()]
      .sort((a, b) => b.n - a.n || b.maxDelta - a.maxDelta)
      .map((r) => ({
        ...r,
        maxDelta: Number.isFinite(r.maxDelta) ? Number(r.maxDelta.toPrecision(4)) : 'NaN',
        firstSeg: segAt(r.first - 1),
      }));
  const group = (list) => {
    const bySub = {};
    const byTop = {};
    for (const r of list) {
      bySub[r.sub] = (bySub[r.sub] || 0) + 1;
      byTop[top(r.sub)] = (byTop[top(r.sub)] || 0) + 1;
    }
    return { bySub, byTop };
  };
  const vResult = () => {
    const stale = vList(vStale);
    const drift = vList(vDrift);
    const off = vList(vOff);
    return {
      checks: vt.checks,
      objectsPerCheck: vt.checks ? Math.round(vt.objects / vt.checks) : 0,
      maxObjects: vt.maxObjects,
      mwauOffPerCheck: vt.checks ? Math.round(vt.off / vt.checks) : 0,
      mwauOffLast: vt.offLast,
      overflow: vt.overflow,
      selfTest: vSelf,
      viewCamera: { ...vView, maxDelta: Number(vView.maxDelta.toPrecision(4)) },
      staleCount: stale.length,
      driftCount: drift.length,
      offCount: off.length,
      stale: { ...group(stale), list: stale },
      drift: { ...group(drift), list: drift.slice(0, 2000) },
      off: { ...group(off), list: off.slice(0, 2000) },
    };
  };

  // ---- the frame hooks
  const check = () => {
    if (cfg.movers) {
      const t = now();
      mvWalk(false);
      st.mvMs.push(now() - t);
    }
    if (cfg.verify) {
      const t = now();
      vCheck();
      st.vMs.push(now() - t);
    }
    const s = G.game?.state;
    st.states[s] = (st.states[s] || 0) + 1;
  };
  const after = () => {
    if (st.phase === 'settle') {
      // draw calls of the last 8 frames: shadows refresh every other frame at q=high, so one
      // frame's count alternates; the max over a few frames does not
      const s = W.__stats ? W.__stats() : null;
      st.cq[st.ci++ % 8] = s ? s.calls | 0 : 0;
      return;
    }
    if (st.phase === 'arm') {
      st.frame = 0;
      st.seg = 0;
      st.j = 0;
      const t = now();
      if (cfg.movers) mvWalk(true);
      if (cfg.verify) vCheck();
      st.snapMs = now() - t;
      st.phase = 'route';
      st.t0 = now();
      return;
    }
    if (st.phase !== 'route') return;
    st.frame++;
    const last = st.seg >= segs.length;
    if (st.frame % cfg.every === 0 || last) check();
    if (last) end();
  };
  const rf = R.frame;
  R.frame = function (...a) {
    try {
      return rf.apply(this, a);
    } finally {
      try {
        after();
      } catch (e) {
        fail('check', e);
      }
    }
  };

  const ms = (a) => {
    if (!a.length) return null;
    const s = a.reduce((x, y) => x + y, 0);
    return { n: a.length, avg: r3(s / a.length), max: r3(Math.max(...a)), total: Math.round(s) };
  };
  W.__mv = {
    arm() {
      st.phase = 'arm';
      return true;
    },
    status() {
      const s = segs[st.seg];
      return {
        phase: st.phase,
        frame: st.frame,
        seg: st.seg,
        segs: segs.length,
        tag: s ? s.tag : null,
        planned,
        done: st.done,
        error: st.error,
        frames: W.__frames,
        state: G.game?.state ?? null,
        settleFrames: st.settleFrames,
        calls8: Math.max(...st.cq),
      };
    },
    result() {
      const out = {
        phase: st.phase,
        done: st.done,
        error: st.error,
        errors: st.errs,
        frames: st.frame,
        planned,
        routeMs: Math.round((st.done ? st.t1 : now()) - st.t0),
        snapMs: r3(st.snapMs),
        moversMs: ms(st.mvMs),
        verifyMs: ms(st.vMs),
        states: st.states,
        settleFrames: st.settleFrames,
        segs: segs.map((s) => {
          const o = {
            tag: s.tag,
            kind: s.k,
            frames: s.k === 'tod' ? s.frames : s.n,
            f0: s.f0,
            f1: s.f1,
          };
          if (s.metres)
            Object.assign(o, {
              metres: s.metres,
              from: s.a.map(Math.round),
              to: s.b.map(Math.round),
            });
          if (s.k === 'tod') Object.assign(o, { ms: s.ms, err: s.err || null });
          return o;
        }),
        hot: {
          late: W.__hifi?.hot?.late
            ? { pending: W.__hifi.hot.late.pending, built: W.__hifi.hot.late.built }
            : null,
          interiors: W.__hifi?.hot?.interiors
            ? { built: W.__hifi.hot.interiors.built, shown: W.__hifi.hot.interiors.shown }
            : null,
        },
      };
      if (cfg.movers) out.movers = mvResult();
      if (cfg.verify) out.verify = vResult();
      return out;
    },
  };
  return {
    planned,
    bounds,
    eyeH,
    poses: poses.map((p) => ({ name: p.name, pos: p.pos.map(r3), look: p.look.map(r3) })),
    segs: segs.map((s) => ({
      tag: s.tag,
      frames: s.k === 'tod' ? 'until done' : s.n,
      metres: s.metres,
    })),
    cameraInScene: (() => {
      for (let k = cam; k; k = k.parent) if (k === scene) return true;
      return false;
    })(),
  };
}

// ---------------------------------------------------------------------------------------------
// Page info

const PAGE_INFO = `(() => {
  const G = window.__G, R = G.render, sc = (R && R.scene) || G.scene, L = G.level, root = L && L.root;
  let gpu = '';
  try {
    const gl = G.renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info');
    gpu = x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  } catch {}
  const count = (o) => { let n = 0, m = 0; o.traverse((c) => { n++; if (c.isMesh) m++; }); return [n, m]; };
  const chain = [];
  for (let k = G.camera; k; k = k.parent) chain.push(k.name || k.type);
  const hot = window.__hifi && window.__hifi.hot;
  const len = (v) => (Array.isArray(v) ? v.length : v);
  return {
    gpu, state: G.game && G.game.state, quality: G.quality && G.quality.name,
    crossOriginIsolated: !!window.crossOriginIsolated, walk: !!(G.params && G.params.walk),
    scene: sc.children.map((c) => { const [n, m] = count(c); return { name: c.name, type: c.type, objects: n, meshes: m }; }),
    rootChildren: root ? root.children.length : null,
    renderSceneIsGScene: sc === G.scene, cameraChain: chain,
    hot: hot ? { modules: hot.list.length, late: hot.late ? { pending: len(hot.late.pending), built: len(hot.late.built) } : null,
      interiors: hot.interiors ? { pending: len(hot.interiors.pending), built: len(hot.interiors.built) } : null } : null,
    bounds: L && L.campus && L.campus.bounds, frames: window.__frames, step: window.__step,
    stats: window.__stats ? window.__stats() : null, errors: (window.__errors || []).slice(0, 5).map(String),
  };
})()`;

// ---------------------------------------------------------------------------------------------
// Report

const pad = (s, n) => {
  const t = String(s);
  return t.length >= n ? `${t.slice(0, n - 1)}…` : t + ' '.repeat(n - t.length);
};
const lpad = (s, n) => {
  const t = String(s);
  return t.length >= n ? t : ' '.repeat(n - t.length) + t;
};
const tail = (p, k = 3) => {
  const s = String(p).split('/');
  return s.length > k ? `…/${s.slice(-k).join('/')}` : String(p);
};
const looseKey = (r) => `${r.type}|${String(r.path).replace(/#\d+/g, '#')}`;

/**
 * --eval-end: a page expression, evaluated after the route (night pass included; promises are
 * awaited). The value is made JSON-safe: cycles and repeats, Maps, Sets, typed arrays, functions,
 * three.js objects (summarised), non-finite numbers. On a throw: { error }.
 */
async function evalEnd(tab, expr) {
  const js = `(async () => {
    const seen = new WeakSet();
    const safe = (v, d) => {
      if (typeof v === 'function') return '[function]';
      if (typeof v === 'bigint') return String(v);
      if (typeof v === 'number' && !Number.isFinite(v)) return String(v);
      if (v === null || typeof v !== 'object') return v;
      if (seen.has(v)) return '[seen]';
      if (d > 8) return '[depth]';
      seen.add(v);
      if (v.isObject3D) return { type: v.type, name: v.name, children: v.children.length };
      if (v instanceof Map) {
        return { size: v.size, map: [...v.entries()].slice(0, 500).map(([k, x]) => [safe(k, d + 1), safe(x, d + 1)]) };
      }
      if (v instanceof Set) return { size: v.size, set: [...v].slice(0, 500).map((x) => safe(x, d + 1)) };
      if (ArrayBuffer.isView(v)) return { typed: v.constructor.name, length: v.length };
      if (Array.isArray(v)) {
        const a = v.slice(0, 2000).map((x) => safe(x, d + 1));
        if (v.length > 2000) a.push('[+' + (v.length - 2000) + ' more]');
        return a;
      }
      const o = {};
      for (const k of Object.keys(v).slice(0, 500)) o[k] = safe(v[k], d + 1);
      return o;
    };
    try {
      const v = await (${expr});
      return JSON.stringify({ value: safe(v === undefined ? null : v, 0) });
    } catch (e) {
      return JSON.stringify({ error: String((e && e.stack) || e) });
    }
  })()`;
  try {
    const r = await tab.send('Runtime.evaluate', {
      expression: js,
      returnByValue: true,
      awaitPromise: true,
    });
    if (r.exceptionDetails) {
      const x = r.exceptionDetails;
      return { error: x.exception?.description || x.text || 'exception' };
    }
    const out = JSON.parse(r.result?.value ?? '{"value":null}');
    return 'error' in out ? { error: out.error } : out.value;
  } catch (e) {
    return { error: String(e?.message || e) };
  }
}

function printMovers(m) {
  const busy = (s) => s.movers || s.added || s.removed || s.back || s.containers;
  const rows = [];
  const lvl = m.subtrees.filter((s) => s.subtree === 'level' || s.subtree.startsWith('level/'));
  const hot = m.subtrees.filter((s) => s.module);
  const sc = m.subtrees.filter((s) => s.subtree === 'scene' || s.subtree.startsWith('scene/'));
  lvl.sort((a, b) => busy(b) - busy(a) || b.objects - a.objects);
  rows.push(...lvl);
  const hb = hot
    .filter(busy)
    .sort((a, b) => b.movers + b.added + b.removed - (a.movers + a.added + a.removed));
  rows.push(...hb);
  const hs = hot.filter((s) => !busy(s));
  if (hs.length) {
    rows.push({
      subtree: `hot: ${hs.length} static modules`,
      objects0: hs.reduce((a, s) => a + s.objects0, 0),
      objects: hs.reduce((a, s) => a + s.objects, 0),
      meshes: hs.reduce((a, s) => a + s.meshes, 0),
      frozen0: hs.reduce((a, s) => a + s.frozen0, 0),
      movers: 0,
      added: 0,
      addedRoots: 0,
      removed: 0,
      removedRoots: 0,
      back: 0,
      containers: 0,
      moverList: [],
    });
  }
  rows.push(...sc.sort((a, b) => b.objects - a.objects));
  const H = `${pad('subtree', 34)}${lpad('obj@snap', 9)}${lpad('objects', 8)}${lpad('meshes', 8)}${lpad('frozen', 7)}${lpad('movers', 7)}${lpad('added', 11)}${lpad('removed', 11)}${lpad('back', 6)}  example movers`;
  console.log(H);
  console.log('-'.repeat(H.length + 20));
  for (const s of rows) {
    const ex = (s.moverList || [])
      .slice(0, 2)
      .map((e) => `${tail(e.path)} [${e.kind}${e.changes ? ` ×${e.changes}` : ''}]`)
      .join('; ');
    console.log(
      `${pad(s.subtree, 34)}${lpad(s.objects0, 9)}${lpad(s.objects, 8)}${lpad(s.meshes, 8)}${lpad(s.frozen0, 7)}${lpad(s.movers, 7)}` +
        `${lpad(`${s.added}/${s.addedRoots}`, 11)}${lpad(`${s.removed}/${s.removedRoots}`, 11)}${lpad(s.back, 6)}  ${ex}`,
    );
  }
  const t = m.totals;
  console.log(
    `totals: objects ${t.objects0} at snapshot → ${t.objects} at end (level ${m.level.objects0} → ${m.level.objects}); ` +
      `movers ${t.movers} (transform ${t.transform}, parent ${t.parent}, flags ${t.flags}); added ${t.added}, ` +
      `removed ${t.removed}, back ${t.back}; already frozen at snapshot ${t.frozen0}; containers that changed ${t.containers}`,
  );
  console.log(
    '  (obj@snap: objects at the snapshot, objects: at the end; added/removed: objects/roots; frozen: matrixAutoUpdate or matrixWorldAutoUpdate false at snapshot)',
  );
  const hm = hot.flatMap((s) => s.moverList.map((e) => ({ module: s.module, ...e })));
  if (hm.length) {
    console.log(`\nmoving objects under hotspot groups (${hm.length}):`);
    for (const e of hm.slice(0, 80)) {
      console.log(
        `  ${pad(e.module, 22)} ${pad(e.kind, 20)} ${lpad(e.changes ?? e.parentChanges ?? e.flagChanges, 5)}  ${e.path}`,
      );
    }
  }
}

function printVerify(v, cmp) {
  console.log(
    `verify: ${v.checks} checks, ~${v.objectsPerCheck} objects a check (${v.mwauOffPerCheck} with matrixWorldAutoUpdate false, skipped); ` +
      `stale ${v.staleCount}, drift ${v.driftCount}, off-mismatch ${v.offCount}${v.overflow ? `, overflow ${v.overflow}` : ''}`,
  );
  console.log(`  stale by top-level subtree: ${JSON.stringify(v.stale.byTop)}`);
  const t = v.selfTest;
  if (t) {
    console.log(
      `  self-test (planted faults on a detached canary tree): ${t.ok ? 'ok' : 'FAILED'} ` +
        (t.error ? t.error : JSON.stringify(t.cases)),
    );
  }
  const vc = v.viewCamera;
  if (vc?.present) {
    console.log(
      `  view camera (matrixWorld == main camera, inverse current): ${vc.checks} checks, ` +
        `${vc.bad} mismatched${vc.bad ? ` (frames ${vc.first}..${vc.last}, max Δ${vc.maxDelta})` : ''}; ` +
        `in scene ${vc.inScene}, ${vc.children} children`,
    );
  }
  const show = (name, list, extra) => {
    if (!list.length) return;
    console.log(`  ${name}:`);
    for (const r of list.slice(0, 40)) {
      console.log(
        `    ${lpad(`${r.n}/${v.checks}`, 9)}  ${pad(r.sub, 26)} ${pad(r.type, 16)} ${pad(extra(r), 22)} Δ${r.maxDelta}  ${r.path}`,
      );
    }
    if (list.length > 40) console.log(`    … ${list.length - 40} more`);
  };
  show(
    'stale (checks stale / checks)',
    v.stale.list,
    (r) =>
      `moved ${r.moved} chain ${r.chain}${r.inv ? ` inv ${r.inv}` : ''}${r.onBeforeRender ? ' oBR' : ''}`,
  );
  show('drift (matrixAutoUpdate false, p/q/s != matrix)', v.drift.list, (r) =>
    r.visible ? 'visible' : 'hidden',
  );
  show('off (matrixWorldAutoUpdate false, world != parent × local)', v.off.list, (r) =>
    r.visible ? 'visible' : 'hidden',
  );
  if (cmp) {
    console.log(
      `  vs baseline ${cmp.baseline}: new stale ${cmp.stale.length}, new drift ${cmp.drift.length}, ` +
        `new off ${cmp.off.length}, more often than in the baseline ${cmp.worse.length}, ` +
        `view camera ${cmp.view ? 'WORSE' : 'ok'}`,
    );
    for (const k of ['stale', 'drift', 'off', 'worse'])
      for (const r of cmp[k].slice(0, 20))
        console.log(`    ${k === 'worse' ? 'MORE' : 'NEW'} ${k}: ${r.sub} ${r.type} ${r.path}`);
  }
}

// ---------------------------------------------------------------------------------------------
// Main

async function main() {
  const o = parseArgs(process.argv.slice(2));
  if (o.help) {
    console.log(HELP);
    return 0;
  }
  const { poses, from: posesFrom } = loadPoses(o);
  const dist = isAbsolute(process.env.DIST || '')
    ? process.env.DIST
    : resolve(ROOT, process.env.DIST || 'packages/saltline/dist-base');
  if (!existsSync(join(dist, 'index.html'))) throw new Error(`no build at ${dist}`);
  let base = null;
  if (o.baseline) {
    const f = join(OUT, `${o.baseline}-verify.json`);
    if (!existsSync(f)) throw new Error(`baseline ${f} not found`);
    base = JSON.parse(readFileSync(f, 'utf8'));
    if (!base.verify?.keys) throw new Error(`baseline ${f} has no verify keys`);
  }
  mkdirSync(OUT, { recursive: true });
  const common = 'q=high&noaudio=1&dynres=0&tod=noon&step=1&dt=0.016667';
  const query = o.walk ? `walk=1&${common}` : `autostart=1&enemies=off&${common}`;
  const page = `index.html?${query}${o.extra}`;
  const kids = [];
  const dirs = [];
  onExit(kids, dirs);
  const prof = mkdtempSync(join(OUT, '.chrome-'));
  dirs.push(prof);
  const T = { start: Date.now() };
  const server = await servePage(dist, o.port, false);
  const url = `http://127.0.0.1:${server.address().port}/${page}`;
  note(`movers: ${o.movers ? 'movers ' : ''}${o.verify ? 'verify ' : ''}| ${dist} | ${page}`);
  note(
    `movers: poses ${poses.map((p) => p.name).join(', ')} (${posesFrom}); frames-scale ${o.scale}, every ${o.every}`,
  );
  let launch = null;
  let tab = null;
  let code = 0;
  const report = { label: o.label, url: page, dist, poses: posesFrom, options: o };
  try {
    launch = await launchChrome({ headful: o.headful, uncapped: true }, prof, kids);
    T.chrome = Date.now();
    tab = await launch.open(url);
    const ready = await until(tab, 'window.__ready === true', 240_000);
    T.ready = Date.now();
    if (!ready) {
      const errs = await tab.ev('(window.__errors || []).slice(0, 10).map(String)').catch(() => []);
      throw new Error(
        `page not ready after 240 s; errors: ${JSON.stringify(errs)} ${tab.logs.slice(0, 5).join(' | ')}`,
      );
    }
    // the game loop waits on window.__step (step=1): a few frames for the shooter state
    if (!o.walk) {
      let state = await tab.ev('window.__G.game && window.__G.game.state');
      if (state === 'title') {
        note('movers: game state "title": starting it');
        await tab.ev('window.__G.game.start({ skipIntro: true }), window.__step = 5, 0');
        await sleep(1000);
        state = await tab.ev('window.__G.game.state');
      }
      report.stateAtReady = state;
    }
    report.page = await tab.ev(PAGE_INFO);
    note(
      `movers: ready in ${((T.ready - T.chrome) / 1000).toFixed(1)} s; state ${report.page.state}; ` +
        `${report.page.gpu}; scene children ${report.page.scene.length}; hot modules ${report.page.hot?.modules}`,
    );
    const cfg = {
      poses,
      scale: o.scale,
      every: o.every,
      movers: o.movers,
      verify: o.verify,
      night: o.night,
      air: o.air,
      airLine: o.airLine,
      examples: o.examples,
    };
    report.plan = await tab.ev(`(${harness.toString()})(${JSON.stringify(cfg)})`);
    note(
      `movers: route ${report.plan.planned} frames + night wait; ${report.plan.segs.length} segments; ` +
        `air bounds ${report.plan.bounds.from}; camera in scene: ${report.plan.cameraInScene}`,
    );

    // settle: frames until the draw calls hold (within 2 %) for settleStable s, at most settleMax s
    await tab.ev('window.__step = 1e9, 0');
    const t0 = Date.now();
    const hist = [];
    let stable = false;
    while (Date.now() - t0 < o.settleMax * 1000) {
      await sleep(250);
      const s = await tab.ev(
        '(() => { const m = window.__mv.status(); return { calls: m.calls8, frames: window.__frames, err: m.error }; })()',
      );
      if (s.err) throw new Error(`harness: ${s.err}`);
      const t = Date.now();
      hist.push({ t, calls: s.calls, frames: s.frames });
      const w = hist.filter((h) => h.t >= t - o.settleStable * 1000);
      if (
        t - t0 >= o.settleStable * 1000 &&
        w.length >= 4 &&
        w[w.length - 1].frames > w[0].frames
      ) {
        const lo = Math.min(...w.map((h) => h.calls));
        const hi = Math.max(...w.map((h) => h.calls));
        if (hi - lo <= Math.max(2, 0.02 * hi)) {
          stable = true;
          break;
        }
      }
    }
    T.settled = Date.now();
    const lastH = hist[hist.length - 1] || {};
    report.settle = {
      stable,
      ms: T.settled - t0,
      calls: lastH.calls,
      frames: lastH.frames - (hist[0]?.frames ?? 0),
    };
    note(
      `movers: settle ${stable ? 'stable' : 'NOT stable'} after ${(report.settle.ms / 1000).toFixed(1)} s ` +
        `(${report.settle.frames} frames, ${lastH.calls} calls)`,
    );

    // the route
    await tab.ev('window.__mv.arm()');
    let last = { frame: -1, t: Date.now() };
    let lastNote = 0;
    let st;
    for (;;) {
      await sleep(1000);
      st = await tab.ev('window.__mv.status()');
      const t = Date.now();
      if (st.done || st.error) break;
      if (st.frame !== last.frame) last = { frame: st.frame, t };
      if (t - last.t > 90_000) throw new Error(`route stalled at frame ${st.frame} (${st.tag})`);
      if (t - T.settled > o.timeout * 1000)
        throw new Error(`route timed out at frame ${st.frame} (${st.tag})`);
      if (t - lastNote > 10_000) {
        lastNote = t;
        note(`movers:   frame ${st.frame}/${st.planned}+ ${st.tag} (state ${st.state})`);
      }
    }
    T.route = Date.now();
    if (st.error) throw new Error(`harness: ${st.error}`);
    Object.assign(report, JSON.parse(await tab.ev('JSON.stringify(window.__mv.result())')));
    if (o.evalEnd) report.evalEnd = await evalEnd(tab, o.evalEnd);
  } catch (e) {
    code = 2;
    report.failure = String(e?.stack || e);
    note(`movers: FAILED: ${e?.message || e}`);
    if (tab) {
      try {
        Object.assign(
          report,
          JSON.parse(await tab.ev('JSON.stringify(window.__mv ? window.__mv.result() : {})')),
        );
        report.incomplete = true;
      } catch {}
      if (o.evalEnd && !('evalEnd' in report)) report.evalEnd = await evalEnd(tab, o.evalEnd);
    }
  } finally {
    if (tab) {
      report.pageErrors = tab.logs.slice(0, 20);
      report.pageErrorCount = tab.logs.length;
      try {
        report.gameErrors = await tab.ev('(window.__errors || []).slice(0, 20).map(String)');
      } catch {}
    }
    await stopChrome(launch, prof);
    server.close();
  }
  T.end = Date.now();
  report.times = {
    chromeS: T.chrome ? (T.chrome - T.start) / 1000 : null,
    bootS: T.ready ? (T.ready - T.chrome) / 1000 : null,
    settleS: T.settled ? (T.settled - T.ready) / 1000 : null,
    routeS: T.route ? (T.route - T.settled) / 1000 : null,
    totalS: (T.end - T.start) / 1000,
    routeFps:
      T.route && report.frames
        ? Math.round((report.frames / ((T.route - T.settled) / 1000)) * 10) / 10
        : null,
  };

  const { movers, verify, ...rest } = report;
  if (movers) {
    const f = join(OUT, `${o.label}.json`);
    writeFileSync(f, JSON.stringify({ ...rest, movers }, null, 1));
    console.log(`\n== movers (${o.label}) → ${f}`);
    printMovers(movers);
  }
  if (verify) {
    const rates = (list) => {
      const m = {};
      for (const r of list) m[looseKey(r)] = (m[looseKey(r)] || 0) + r.n;
      return m;
    };
    verify.keys = {
      checks: verify.checks,
      stale: [...new Set(verify.stale.list.map(looseKey))],
      drift: [...new Set(verify.drift.list.map(looseKey))],
      off: [...new Set(verify.off.list.map(looseKey))],
      counts: {
        stale: rates(verify.stale.list),
        drift: rates(verify.drift.list),
        off: rates(verify.off.list),
      },
      viewBad: verify.viewCamera?.bad ?? 0,
    };
    let cmp = null;
    if (base) {
      const k = base.verify.keys;
      // a known-noise key counts as worse when it is stale clearly more often than in the baseline
      const scale = verify.checks / Math.max(1, k.checks || verify.checks);
      const worse = [];
      for (const kind of ['stale', 'drift', 'off']) {
        const was = k.counts?.[kind] || {};
        const now = verify.keys.counts[kind];
        for (const [key, n] of Object.entries(now)) {
          if (!(key in was)) continue;
          const exp = was[key] * scale;
          if (n > 2 * exp && n - exp >= 3) {
            const r = verify[kind].list.find((x) => looseKey(x) === key);
            worse.push({
              kind,
              key,
              n,
              baseline: was[key],
              sub: r?.sub,
              type: r?.type,
              path: r?.path,
            });
          }
        }
      }
      cmp = {
        baseline: o.baseline,
        stale: verify.stale.list.filter((r) => !k.stale.includes(looseKey(r))),
        drift: verify.drift.list.filter((r) => !(k.drift || []).includes(looseKey(r))),
        off: verify.off.list.filter((r) => !(k.off || []).includes(looseKey(r))),
        worse,
        view: (verify.viewCamera?.bad ?? 0) > (k.viewBad ?? 0),
      };
      verify.newVsBaseline = {
        baseline: o.baseline,
        stale: cmp.stale.map((r) => ({
          path: r.path,
          type: r.type,
          sub: r.sub,
          n: r.n,
          moved: r.moved,
          chain: r.chain,
          inv: r.inv,
        })),
        drift: cmp.drift.map((r) => ({ path: r.path, type: r.type, sub: r.sub, n: r.n })),
        off: cmp.off.map((r) => ({ path: r.path, type: r.type, sub: r.sub, n: r.n })),
        worse: cmp.worse,
        viewCameraWorse: cmp.view,
      };
    }
    const f = join(OUT, `${o.label}-verify.json`);
    writeFileSync(f, JSON.stringify({ ...rest, verify }, null, 1));
    console.log(`\n== verify (${o.label}) → ${f}`);
    printVerify(verify, cmp);
    if (o.expectClean && code === 0) {
      const why = [];
      const n = cmp
        ? cmp.stale.length + cmp.drift.length + cmp.off.length + cmp.worse.length
        : verify.staleCount + verify.driftCount + verify.offCount;
      if (n)
        why.push(
          `${n} entr${n === 1 ? 'y' : 'ies'} ${cmp ? 'new or worse than the baseline' : 'found'}`,
        );
      if (cmp ? cmp.view : verify.viewCamera?.bad)
        why.push('view camera out of step with the main camera');
      if (!verify.selfTest?.ok) why.push('checker self-test failed');
      if (!verify.checks) why.push('no checks ran');
      if (why.length) {
        console.log(`EXPECT-CLEAN FAILED: ${why.join('; ')}`);
        code = 1;
      } else console.log('expect-clean: ok');
    }
  }
  if (!movers && !verify) {
    const f = join(OUT, `${o.label}-failed.json`);
    writeFileSync(f, JSON.stringify(rest, null, 1));
    console.log(`no results; report → ${f}`);
  }
  const tm = report.times;
  console.log(
    `\ntimes: chrome ${tm.chromeS}s, boot ${tm.bootS}s, settle ${tm.settleS}s, route ${tm.routeS}s ` +
      `(${report.frames ?? '?'} frames, ${tm.routeFps ?? '?'} fps), total ${tm.totalS}s; ` +
      `checks: movers ${JSON.stringify(report.moversMs)}, verify ${JSON.stringify(report.verifyMs)} ms; ` +
      `snapshot ${report.snapMs} ms; game states at checks ${JSON.stringify(report.states)}`,
  );
  if ('evalEnd' in report) {
    const s = JSON.stringify(report.evalEnd) ?? 'undefined';
    console.log(
      `evalEnd (${o.evalEnd}): ${s.length > 2000 ? `${s.slice(0, 2000)}… (${s.length} chars)` : s}`,
    );
  }
  if (report.pageErrorCount)
    console.log(`page errors: ${report.pageErrorCount} (first: ${report.pageErrors[0]})`);
  return code;
}

main().then(
  (c) => process.exit(c),
  (e) => {
    console.error(e?.stack || e);
    process.exit(2);
  },
);
