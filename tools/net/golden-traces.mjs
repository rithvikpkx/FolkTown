// Golden movement traces. Drives Saltline's original player controller (audio.js `xE`) over the
// original physics world (mats.js `v_`, through packages/sim/test/saltline/helpers/original-world.ts)
// with scripted and seeded-random episodes, and records the state after every tick. The port
// (packages/sim/src/saltline/player.ts) replays the same commands in
// packages/sim/test/saltline/determinism.test.ts and must stay within 1e-6 m of every tick.
//
//   node tools/net/golden-traces.mjs                  record course, harbour and campus
//   node tools/net/golden-traces.mjs course harbour   record some of them
//   node tools/net/golden-traces.mjs --check          fail unless the fixtures are current
//   options: --out=DIR (packages/sim/test/saltline/fixtures/golden),
//            --bake=FILE (packages/saltline/public/campus/hifi/collision.bin.gz)
//
// Traces:
// - course: synthetic terrain with test geometry (step heights, stairs, ceilings, a tunnel,
//   towers, prisms, the map bounds) and random hills.
// - harbour: the default flat world with a quay; sea rescues and eliminations.
// - campus: the committed collision bake, pinned by its sha256; re-record after every re-bake.
//
// audio.js is patched in memory, never on disk, so the recorder can read xE's closure state.
// Light Node work: no Chrome or Vite, so no ft-lock slot.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { isAbsolute, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';
import { decodeBake, navWalkable } from '../../packages/sim/src/saltline/bake.ts';
import { Btn, TICK_DT } from '../../packages/sim/src/saltline/types.ts';

const root = fileURLToPath(new URL('../../', import.meta.url));
const FORMAT = 'folktown-golden-trace/1';
const DEFAULT_OUT = 'packages/sim/test/saltline/fixtures/golden';
const DEFAULT_BAKE = 'packages/saltline/public/campus/hifi/collision.bin.gz';
const AUDIO_JS = join(root, 'packages/saltline/src/game/audio.js');
const MIN_TICKS = 10_800;
const MAX_TICKS = 14_400;
/** Command quantisation (the test decodes with the same expressions). */
const YAW_STEP = Math.PI / 32768;
const PITCH_SCALE = 16384;
const PITCH_MAX = 24576;
const ADS_SCALE = 65535;
/** Per-tick flags. */
const F = {
  GROUNDED: 1,
  CROUCHING: 2,
  SPRINTING: 4,
  ALIVE: 8,
  JUMP: 16,
  LAND: 32,
  STEP: 64,
  HIT: 128,
  DEAD: 256,
  RESCUED: 512,
  /** lastSafe equals pos after the tick. */
  SAFE_POS: 1024,
  /** lastSafe equals the previous tick's lastSafe (never on tick 0). */
  SAFE_PREV: 2048,
};
const EVENTS = new Set([
  'player:jump',
  'player:land',
  'player:step',
  'player:hit',
  'player:dead',
  'player:rescued',
]);
/** Facing yaws: forward motion is (-sin yaw, -cos yaw). */
const PX = -Math.PI / 2;
const NX = Math.PI / 2;
const PZ = -Math.PI;
const NZ = 0;
// campus roams at random, so which movement rules it meets depends on the seed and on the bake. The determinism test
// wants buffered jumps and 20 ticks of blocked uncrouching from it: after a re-bake that leaves the roam short of
// either, take the next seed (20261203 until the collision corrections of 3 December 2026: its roam then no longer
// went under a low ceiling; 6 of the next 12 seeds do; 20261204 until the re-bake of 4 December 2026, world id ca2e7c44; 20261205 until the re-bake with
// the firm-plant corrections, world id d7e1dae1).
const SEEDS = { course: 20261201, harbour: 20261202, campus: 20261207 };

class TraceFailure extends Error {}
const fail = (msg) => {
  throw new TraceFailure(msg);
};
const rel = (p) => relative(root, p);
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const num = (n) => n.toLocaleString('en-US');
const r4 = (v) => Math.round(v * 1e4) / 1e4 + 0;
const face = (dx, dz) => Math.atan2(-dx, -dz);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function parseArgs(argv) {
  const o = { check: false, out: DEFAULT_OUT, bake: DEFAULT_BAKE, names: [] };
  for (const a of argv) {
    const i = a.indexOf('=');
    const k = i < 0 ? a : a.slice(0, i);
    const v = i < 0 ? undefined : a.slice(i + 1);
    if (k === '--check' && v === undefined) o.check = true;
    else if ((k === '--out' || k === '--bake') && v) o[k.slice(2)] = v;
    else if (!a.startsWith('-') && a in SEEDS) o.names.push(a);
    else fail(`unknown argument ${a}`);
  }
  if (!o.names.length) o.names = Object.keys(SEEDS);
  return o;
}

// --- encodings (determinism.test.ts decodes them) ---------------------------------------------

/** f64 column: little-endian bytes XORed with the previous value's, split into 8 byte planes. */
function encodeF64(values) {
  const n = values.length;
  const out = new Uint8Array(n * 8);
  const dv = new DataView(new ArrayBuffer(8));
  let lo = 0;
  let hi = 0;
  for (let i = 0; i < n; i++) {
    dv.setFloat64(0, values[i], true);
    const l = dv.getUint32(0, true);
    const h = dv.getUint32(4, true);
    const xl = l ^ lo;
    const xh = h ^ hi;
    lo = l;
    hi = h;
    for (let b = 0; b < 4; b++) {
      out[b * n + i] = (xl >>> (8 * b)) & 255;
      out[(b + 4) * n + i] = (xh >>> (8 * b)) & 255;
    }
  }
  return Buffer.from(out).toString('base64');
}

const INT_KINDS = {
  i8: [1, 'setInt8'],
  u8: [1, 'setUint8'],
  i16: [2, 'setInt16'],
  u16: [2, 'setUint16'],
};

/** Integer column, little-endian. */
function encodeInts(values, kind) {
  const [size, set] = INT_KINDS[kind];
  const dv = new DataView(new ArrayBuffer(values.length * size));
  for (let i = 0; i < values.length; i++) dv[set](i * size, values[i], true);
  return Buffer.from(dv.buffer).toString('base64');
}

function encodeF32(values) {
  const f = Float32Array.from(values);
  const dv = new DataView(new ArrayBuffer(f.length * 4));
  for (let i = 0; i < f.length; i++) dv.setFloat32(i * 4, f[i], true);
  return Buffer.from(dv.buffer).toString('base64');
}

function decodeF32(b64) {
  const bytes = Buffer.from(b64, 'base64');
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const out = new Float32Array(bytes.byteLength / 4);
  for (let i = 0; i < out.length; i++) out[i] = dv.getFloat32(i * 4, true);
  return out;
}

// --- hashed sources: the original code the port follows ---------------------------------------

const XE_SCOPE = ['export function xE(', 'export function ey('];
const SOURCES = [
  // the input layer's cap on the move vector (the recorder applies it, as the game does)
  {
    file: 'packages/saltline/src/game/audio.js',
    from: 'let Ue = Math.hypot(ye, Te);',
    to: 'let Ve = (i.has(',
  },
  {
    file: 'packages/saltline/src/game/audio.js',
    from: 'export var Nt = {',
    to: 'export function xE(',
  },
  {
    file: 'packages/saltline/src/game/audio.js',
    scope: XE_SCOPE,
    from: 'reset(J) {',
    to: 'heal(J) {',
  },
  {
    file: 'packages/saltline/src/game/audio.js',
    scope: XE_SCOPE,
    from: 'function F() {',
    to: 'function H() {',
  },
  {
    file: 'packages/saltline/src/game/audio.js',
    scope: XE_SCOPE,
    from: 'function N(J) {',
    to: 'function Q(J) {',
  },
  {
    file: 'packages/saltline/src/game/audio.js',
    scope: XE_SCOPE,
    from: 'function Q(J) {',
    to: 'if (J > 0) {',
  },
  {
    file: 'packages/saltline/src/game/mats.js',
    from: 'export var hg = 0.42,',
    to: 'export function x_(',
  },
  { file: 'packages/saltline/src/game/common.js', from: 'export var Kn = {', to: 'Z0 = {' },
  { file: 'packages/saltline/src/game/common.js', from: 'zi = {', to: 'Ia = 0,' },
  {
    file: 'packages/saltline/src/game/common.js',
    from: 'export var Hn = ',
    to: 'export var a0 = ',
  },
  // the terrain sampler: one grid's bilinear heightAt and its inset (gridLevel), and createTerrain's
  // heightAt over the grids (the finest that holds the point, blended into the next near its edge)
  {
    file: 'packages/saltline/src/campus/terrain.js',
    from: 'function gridLevel(',
    to: 'function flatten(',
  },
  {
    file: 'packages/saltline/src/campus/terrain.js',
    from: 'export function createTerrain(',
    to: 'function normalAt(',
  },
];

/** The text of `s.from` up to `s.to` (CRLF → LF), inside `s.scope` when given. */
export function sourceSlice(text, s) {
  const src = text.replace(/\r\n/g, '\n');
  let lo = 0;
  let hi = src.length;
  if (s.scope) {
    lo = src.indexOf(s.scope[0]);
    hi = lo < 0 ? -1 : src.indexOf(s.scope[1], lo);
    if (lo < 0 || hi < 0) fail(`${s.file}: scope ${JSON.stringify(s.scope)} not found`);
  }
  const area = src.slice(lo, hi);
  const a = area.indexOf(s.from);
  if (a < 0) fail(`${s.file}: ${JSON.stringify(s.from)} not found`);
  if (area.indexOf(s.from, a + 1) >= 0) fail(`${s.file}: ${JSON.stringify(s.from)} is not unique`);
  const b = area.indexOf(s.to, a + s.from.length);
  if (b < 0) fail(`${s.file}: ${JSON.stringify(s.to)} not found after ${JSON.stringify(s.from)}`);
  return area.slice(a, b);
}

function hashSources() {
  return SOURCES.map((s) => {
    const text = readFileSync(join(root, s.file), 'utf8');
    const entry = { file: s.file, from: s.from, to: s.to };
    if (s.scope) entry.scope = s.scope;
    entry.sha256 = sha256(sourceSlice(text, s));
    return entry;
  });
}

// --- the original controller, with its closure state exposed ----------------------------------

const TRACE_HOOK = /(\r?\n[ \t]*)return A;(\s*\}\s*export function ey\()/g;
const audioUrls = new Set([
  pathToFileURL(AUDIO_JS).href,
  pathToFileURL(realpathSync(AUDIO_JS)).href,
]);
let hooked = 0;
registerHooks({
  load(url, context, nextLoad) {
    const result = nextLoad(url, context);
    if (!audioUrls.has(url)) return result;
    const src =
      typeof result.source === 'string'
        ? result.source
        : Buffer.from(result.source).toString('utf8');
    const found = src.match(TRACE_HOOK)?.length ?? 0;
    if (found !== 1) fail(`audio.js: expected one "return A;" before ey(), found ${found}`);
    hooked++;
    // s eye, o capsule height, r coyote, a jump buffer, l grounded, c air time, u fall speed,
    // f stride, T time since damage, R time out of play
    const hook = '$1A.__trace = () => [s, o, r, a, l, c, u, f, T, R];$1return A;$2';
    return { ...result, source: src.replace(TRACE_HOOK, hook) };
  },
});
const { OriginalWorld } = await import(
  pathToFileURL(join(root, 'packages/sim/test/saltline/helpers/original-world.ts')).href
);
const { xE, Nt } = await import(pathToFileURL(AUDIO_JS).href);
const { createTerrain } = await import(
  pathToFileURL(join(root, 'packages/saltline/src/campus/terrain.js')).href
);
if (hooked !== 1) fail(`audio.js was patched ${hooked} times`);

/** ACC[k]: TICK_DT added k times to 0, as xE accumulates air time (c) and time since damage (T). */
const ACC = [0];
for (let k = 1; k <= MAX_TICKS + 1; k++) ACC.push(ACC[k - 1] + TICK_DT);
const ACC_INDEX = new Map(ACC.map((v, k) => [v, k]));

/** Code k for each value of a countdown set to `start`, then `max(0, r - dt)` k times. */
function countdown(start) {
  const codes = new Map();
  for (let r = start, k = 0; r > 0; k++, r = Math.max(0, r - TICK_DT)) codes.set(r, k);
  return codes;
}
const COYOTE_CODES = countdown(Nt.coyote);
const JUMP_CODES = countdown(Nt.jumpBuffer);

/** A command from floats: move -127..127, yaw and pitch in rad, ads 0..1. */
function quant(mx, mz, yaw, b = 0, ads = 0, pitch = 0) {
  return {
    mx: clamp(Math.round(mx), -127, 127),
    mz: clamp(Math.round(mz), -127, 127),
    ys: (Math.round(yaw / YAW_STEP) << 16) >> 16,
    ps: clamp(Math.round(pitch * PITCH_SCALE), -PITCH_MAX, PITCH_MAX),
    b: b & 0xff,
    k: clamp(Math.round(ads * ADS_SCALE), 0, ADS_SCALE),
  };
}

// --- the recorder and the episode driver ------------------------------------------------------

class Trace {
  constructor(name, orig) {
    this.name = name;
    this.seed = SEEDS[name];
    this.rng = mulberry32(this.seed);
    this.orig = orig;
    const events = [];
    this.events = events;
    this.input = {
      move: { x: 0, y: 0 },
      look: { dx: 0, dy: 0 },
      crouch: false,
      sprint: false,
      fire: false,
      ads: false,
      jumpPressed: false,
      pressed(k) {
        return k === 'jump' && this.jumpPressed;
      },
    };
    this.game = {
      camera: {
        position: { copy() {} },
        rotation: { set() {} },
        fov: 74,
        updateProjectionMatrix() {},
      },
      params: { fov: 1 },
      events: { on() {}, emit: (n, p) => events.push([n, p]) },
      input: this.input,
      weapon: { ads: 0 },
      level: { groundSurfaceAt: () => 'concrete' },
      physics: orig.raw,
    };
    this.A = xE(this.game);
    this.t = 0;
    this.pending = null;
    this.prevB = 0;
    this.last = quant(0, 0, 0);
    this.damageAge = -1;
    this.grounded = true;
    this.lastRescued = false;
    this.prevSafe = null;
    this.input_ = { moveX: [], moveZ: [], yaw: [], pitch: [], buttons: [], ads: [] };
    this.columns = {
      posX: [],
      posY: [],
      posZ: [],
      velX: [],
      velY: [],
      velZ: [],
      health: [],
      eye: [],
      stride: [],
      fallSpeed: [],
    };
    this.flags = [];
    this.timers = { coyote: [], jump: [], air: [], damage: [] };
    this.resets = [];
    this.safe = [];
    this.landSpeed = [];
    this.damage = [];
    this.episodes = [];
  }

  get pos() {
    return this.A.pos;
  }

  get alive() {
    return this.A.alive;
  }

  get speed() {
    return this.A.speed;
  }

  /** Ground height under (x, z): the terrain or flat ground, or a box top up to 1.6 m above it. */
  groundAt(x, z) {
    const floor = this.orig.groundHeight(x, z, Number.NEGATIVE_INFINITY);
    return this.orig.groundHeight(x, z, floor + 1.6);
  }

  /** One tick: a pending reset, the command through the input layer, then xE's update. */
  step(c) {
    const { A, input } = this;
    const t = this.t;
    if (t >= MAX_TICKS) fail(`${this.name}: more than ${MAX_TICKS} ticks`);
    const reset = this.pending;
    this.pending = null;
    if (reset) {
      A.reset({ pos: { x: reset.x, y: reset.y, z: reset.z }, yaw: reset.ys * YAW_STEP });
      this.resets.push([t, reset.x, reset.y, reset.z, reset.ys]);
      this.damageAge = -1;
    } else if (t === 0) fail(`${this.name}: tick 0 needs a reset`);
    const aliveStart = A.alive;
    const b = c.b & 0xff;
    input.jumpPressed = (b & Btn.JUMP) !== 0 && (this.prevB & Btn.JUMP) === 0;
    this.prevB = b;
    // the input layer caps the move vector at length 1 (audio.js:2354–2357)
    let ye = c.mx / 127;
    let te = c.mz / 127;
    const len = Math.hypot(ye, te);
    if (len > 1) {
      ye /= len;
      te /= len;
    }
    input.move.x = ye;
    input.move.y = te;
    input.crouch = (b & Btn.CROUCH) !== 0;
    input.sprint = (b & Btn.SPRINT) !== 0;
    input.fire = (b & Btn.ATTACK) !== 0;
    input.ads = (b & Btn.ADS) !== 0;
    this.game.weapon.ads = c.k / ADS_SCALE;
    A.yaw = c.ys * YAW_STEP;
    A.pitch = c.ps / PITCH_SCALE;
    this.events.length = 0;
    this.orig.activate();
    A.update(TICK_DT);
    this.record(c, aliveStart, A.__trace());
    this.last = c;
    this.t = t + 1;
  }

  record(c, aliveStart, tr) {
    const { A, t } = this;
    const [s, o, r, a, l, air, u, f, T] = tr;
    const at = `${this.name} tick ${t}`;
    let flags =
      (l ? F.GROUNDED : 0) |
      (A.crouching ? F.CROUCHING : 0) |
      (A.sprinting ? F.SPRINTING : 0) |
      (A.alive ? F.ALIVE : 0);
    let hit = 0;
    this.lastRescued = false;
    for (const [n, p] of this.events) {
      if (!EVENTS.has(n)) fail(`${at}: unexpected event ${n}`);
      const bit =
        n === 'player:jump'
          ? F.JUMP
          : n === 'player:land'
            ? F.LAND
            : n === 'player:step'
              ? F.STEP
              : n === 'player:hit'
                ? F.HIT
                : n === 'player:dead'
                  ? F.DEAD
                  : F.RESCUED;
      if (flags & bit && bit !== F.HIT) fail(`${at}: ${n} twice`);
      flags |= bit;
      if (bit === F.LAND) this.landSpeed.push([t, p.speed]);
      else if (bit === F.HIT) {
        hit += p.amount;
        this.damageAge = 0;
      } else if (bit === F.RESCUED) this.lastRescued = true;
    }
    if (hit) this.damage.push([t, hit]);
    if (aliveStart && this.damageAge >= 0) this.damageAge++;

    // what the port derives instead of keeping
    if (aliveStart && A.onGround !== l) fail(`${at}: onGround ${A.onGround} but l ${l}`);
    const speed = aliveStart ? Math.hypot(A.vel.x, A.vel.z) : 0;
    if (!Object.is(A.speed, speed)) fail(`${at}: speed ${A.speed}, expected ${speed}`);
    if (o !== (A.crouching ? Nt.crouchHeight : Nt.standHeight)) fail(`${at}: capsule height ${o}`);
    const coyote = r === 0 ? 255 : COYOTE_CODES.get(r);
    const jump = a === 0 ? 255 : JUMP_CODES.get(a);
    const airTicks = ACC_INDEX.get(air);
    if (coyote === undefined || jump === undefined || airTicks === undefined)
      fail(`${at}: timers off the tick grid (r ${r}, a ${a}, c ${air})`);
    let damage = 65535;
    if (this.damageAge < 0) {
      if (!(T >= 99)) fail(`${at}: T ${T} without damage since the reset`);
    } else if (T !== ACC[this.damageAge]) fail(`${at}: T ${T} ≠ ${this.damageAge} ticks`);
    else damage = this.damageAge;

    const values = [A.pos.x, A.pos.y, A.pos.z, A.vel.x, A.vel.y, A.vel.z, A.health, s, f, u];
    const cols = Object.values(this.columns);
    for (let i = 0; i < values.length; i++) {
      if (!Number.isFinite(values[i])) fail(`${at}: ${Object.keys(this.columns)[i]} not finite`);
      cols[i].push(values[i]);
    }
    const C = A.lastSafe;
    const P = this.prevSafe;
    if (Object.is(C.x, A.pos.x) && Object.is(C.y, A.pos.y) && Object.is(C.z, A.pos.z))
      flags |= F.SAFE_POS;
    else if (P && Object.is(C.x, P[0]) && Object.is(C.y, P[1]) && Object.is(C.z, P[2]))
      flags |= F.SAFE_PREV;
    else this.safe.push([t, C.x, C.y, C.z]);
    this.prevSafe = [C.x, C.y, C.z];

    const inp = this.input_;
    inp.moveX.push(c.mx);
    inp.moveZ.push(c.mz);
    inp.yaw.push(c.ys);
    inp.pitch.push(c.ps);
    inp.buttons.push(c.b & 0xff);
    inp.ads.push(c.k);
    this.flags.push(flags);
    this.timers.coyote.push(coyote);
    this.timers.jump.push(jump);
    this.timers.air.push(Math.min(255, airTicks));
    this.timers.damage.push(damage);
    this.grounded = l;
  }

  /** Runs one episode (a generator of commands) until it ends, the player is out or time's up. */
  run(gen, spawns) {
    for (;;) {
      if (this.t >= MAX_TICKS) {
        gen.return();
        return;
      }
      const { value, done } = gen.next();
      if (done) return;
      this.step(value);
      if (!this.A.alive) {
        gen.return();
        this.outOfPlay(spawns);
        return;
      }
    }
  }

  /** Episodes in order, then `fill` episodes until MIN_TICKS. */
  play(episodes, spawns, fill) {
    for (const ep of episodes) {
      if (this.t >= MAX_TICKS) break;
      const start = this.t;
      this.run(ep(this), spawns);
      this.episodes.push([ep.name || 'episode', start, this.t - start]);
    }
    while (this.t < MIN_TICKS) {
      const start = this.t;
      this.run(fill(this, MIN_TICKS - this.t), spawns);
      this.episodes.push(['fill', start, this.t - start]);
    }
  }

  /** Random commands while out of play (they must be ignored), then a respawn. */
  outOfPlay(spawns) {
    const rng = this.rng;
    const int = (lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
    const n = int(90, 210);
    for (let i = 0; i < n && this.t < MAX_TICKS; i++) {
      this.step({
        mx: int(-127, 127),
        mz: int(-127, 127),
        ys: int(-32768, 32767),
        ps: int(-PITCH_MAX, PITCH_MAX),
        b: int(0, 255),
        k: int(0, ADS_SCALE),
      });
    }
    if (this.t >= MAX_TICKS) return;
    const [x, y, z] = spawns[Math.floor(rng() * spawns.length)];
    // half the time jump stays held through the respawn: no press
    const b = rng() < 0.5 ? this.prevB & Btn.JUMP : 0;
    this.step(this.teleport(x, y, z, (rng() * 2 - 1) * Math.PI, b).next().value);
  }

  // --- episode helpers (generators of commands; use with yield*) ---

  /** Respawns at (x, y, z) (y null: on the ground) on the next tick, which is idle with `b`. */
  *teleport(x, y, z, yaw, b = 0) {
    if (this.pending) fail(`${this.name}: two resets in a row`);
    const gy = y ?? this.groundAt(x, z);
    const ys = quant(0, 0, yaw).ys;
    this.pending = { x: x + 0, y: gy + 0, z: z + 0, ys };
    yield { mx: 0, mz: 0, ys, ps: 0, b: b & 0xff, k: 0 };
  }

  *hold(n, mx, mz, yaw, b = 0, ads = 0, pitch = 0) {
    const c = quant(mx, mz, yaw, b, ads, pitch);
    for (let i = 0; i < n; i++) yield c;
  }

  /** No input, keeping the last view. */
  *idle(n) {
    const c = { ...this.last, mx: 0, mz: 0, b: 0, k: 0 };
    for (let i = 0; i < n; i++) yield c;
  }

  /** Yields make(i) until pred() holds (checked before each tick); returns pred(). */
  *until(max, pred, make) {
    for (let i = 0; i < max; i++) {
      if (pred()) return true;
      yield make(i);
    }
    return pred();
  }

  /** Idles until grounded and nearly still for n ticks in a row. */
  *settle(n = 10, max = 240) {
    const c = { ...this.last, mx: 0, mz: 0, b: 0, k: 0 };
    let calm = 0;
    for (let i = 0; i < max && calm < n; i++) {
      yield c;
      calm = this.grounded && this.A.speed < 0.05 ? calm + 1 : 0;
    }
  }

  /**
   * Walks towards (x, z), steering the view so that `input` ([mx, mz], or a function of the tick)
   * moves the player straight at the target. Returns true on arrival.
   */
  *goTo(x, z, o = {}) {
    const rng = this.rng;
    const pos = this.A.pos;
    const radius = o.radius ?? 0.5;
    const timeout = o.timeout ?? 600;
    let sx = pos.x;
    let sz = pos.z;
    let jump = 0;
    let crouchTap = 0;
    for (let i = 0; i < timeout; i++) {
      const dx = x - pos.x;
      const dz = z - pos.z;
      if (dx * dx + dz * dz <= radius * radius) return true;
      if (o.stop?.()) return false;
      if (i > 0 && i % 24 === 0) {
        const moved = Math.hypot(pos.x - sx, pos.z - sz);
        sx = pos.x;
        sz = pos.z;
        if (moved < 0.25) {
          if (o.stopWhenStuck) return false;
          if (o.stuckJump !== false && jump === 0) jump = 1;
        }
      }
      const [mx, mz] = typeof o.input === 'function' ? o.input(i) : (o.input ?? [0, 127]);
      const ads = typeof o.ads === 'function' ? o.ads(i) : (o.ads ?? 0);
      let b =
        (o.sprint ? Btn.SPRINT : 0) |
        (o.crouch ? Btn.CROUCH : 0) |
        (o.attack ? Btn.ATTACK : 0) |
        (ads > 0 ? Btn.ADS : 0);
      if (jump === 0 && o.jumpProb && rng() < o.jumpProb) jump = 1 + Math.floor(rng() * 8);
      if (jump > 0) {
        b |= Btn.JUMP;
        jump--;
      }
      if (crouchTap === 0 && o.crouchTapProb && rng() < o.crouchTapProb)
        crouchTap = 3 + Math.floor(rng() * 10);
      if (crouchTap > 0) {
        b |= Btn.CROUCH;
        crouchTap--;
      }
      yield quant(mx, mz, face(dx, dz) - Math.atan2(-mx, mz), b, ads, o.pitch ?? 0);
    }
    return false;
  }

  /** Random walks to random targets in `area` [x0, z0, x1, z1] in random styles, for `ticks`. */
  *roam(area, ticks, o = {}) {
    const rng = this.rng;
    const [x0, z0, x1, z1] = area;
    const end = this.t + ticks;
    while (this.t < end) {
      const left = end - this.t;
      if (rng() < 0.08) {
        yield* this.idle(Math.min(left, 10 + Math.floor(rng() * 51)));
        continue;
      }
      let tx = 0;
      let tz = 0;
      let ok = false;
      for (let k = 0; k < 40 && !ok; k++) {
        tx = x0 + rng() * (x1 - x0);
        tz = z0 + rng() * (z1 - z0);
        ok = !o.valid || o.valid(tx, tz, this.A.pos.x, this.A.pos.z);
      }
      if (!ok) {
        yield* this.idle(Math.min(left, 10));
        continue;
      }
      const g = { timeout: Math.min(400, left), pitch: (rng() * 2 - 1) * 1.2, stop: o.stop };
      const s = rng();
      if (s < 0.35) g.sprint = true;
      else if (s < 0.45) g.crouch = true;
      else if (s < 0.55) g.input = [rng() < 0.5 ? 127 : -127, [0, 64, 127][Math.floor(rng() * 3)]];
      else if (s < 0.62) g.input = [0, -127];
      else if (s < 0.7) {
        const m = 20 + rng() * 107;
        const a = (rng() * 2 - 1) * Math.PI;
        g.input = [m * Math.sin(a), m * Math.cos(a)];
      }
      if (rng() < 0.3) g.jumpProb = 0.03;
      if (rng() < 0.15) g.ads = rng();
      if (rng() < 0.1) g.attack = true;
      if (rng() < 0.1) g.crouchTapProb = 0.02;
      yield* this.goTo(tx, tz, g);
    }
  }
}

// --- worlds -----------------------------------------------------------------------------------

const NO_NAV = 1;
const BULLET_ONLY = 2;
const PLAYER_ONLY = 4;

/** World description items: ['b', minX, minY, minZ, maxX, maxY, maxZ, flags], ['p', minY, maxY, flags, poly]. */
class Items {
  constructor() {
    this.list = [];
  }

  box(ax, ay, az, bx, by, bz, flags = 0) {
    this.list.push(['b', r4(ax), r4(ay), r4(az), r4(bx), r4(by), r4(bz), flags]);
  }

  prism(poly, minY, maxY, flags = 0) {
    this.list.push(['p', r4(minY), r4(maxY), flags, poly.map(r4)]);
  }
}

/** A convex polygon around (cx, cz): n vertices at radius r (alternating r2 for a star). */
function polygon(cx, cz, n, r, a0 = 0, r2 = r) {
  const poly = [];
  for (let i = 0; i < n; i++) {
    const a = a0 + (i * 2 * Math.PI) / n;
    const rr = i % 2 ? r2 : r;
    poly.push(cx + rr * Math.cos(a), cz + rr * Math.sin(a));
  }
  return poly;
}

const COURSE_TERRAIN = { x0: -90, z0: -69, dx: 3, dz: 3, nx: 61, nz: 47 };

/** Course terrain: two flat plazas, a bowl-shaped pit, a ramp and rolling hills. */
function courseHeight(x, z) {
  if (z >= -66 && z <= -21 && ((x >= -69 && x <= -3) || (x >= 3 && x <= 69))) return 0;
  if (x >= 72 && x <= 87 && z >= -63 && z <= -33) {
    const u = (x - 79.5) / 7.5;
    const v = (z + 48) / 15;
    return -3 * Math.max(0, 1 - u * u - v * v);
  }
  if (x >= -87 && x <= -75 && z >= -18 && z <= 24) return z >= 6 ? 6 : (6 * (z + 18)) / 24;
  return 1.4 * Math.sin(0.083 * x) * Math.cos(0.097 * z) + 0.9 * Math.sin(0.041 * (x - z)) + 1;
}

function courseWorld(rng) {
  const t = COURSE_TERRAIN;
  const heights = [];
  for (let j = 0; j < t.nz; j++)
    for (let i = 0; i < t.nx; i++)
      heights.push(Math.round(courseHeight(t.x0 + i * t.dx, t.z0 + j * t.dz) * 256) / 256);
  const it = new Items();
  // plaza A (x -69..-3, z -66..-21)
  const steps = [0.05, 0.08, 0.2, 0.3, 0.41, 0.42, 0.4201, 0.43, 0.45, 0.6, 1.0];
  steps.forEach((h, i) => {
    it.box(-66 + 2.6 * i, 0, -61, -66 + 2.6 * i + 1.5, h, -59.5);
  });
  for (let j = 0; j < 8; j++) it.box(-64 + 0.4 * j, 0, -55, -60.8, 0.25 * (j + 1), -52);
  it.box(-60.8, 0, -56, -55, 2, -48);
  const slabs = [1.15, 1.2, 1.5, 1.79, 1.8, 1.85, 2.2];
  slabs.forEach((h, i) => {
    it.box(-66 + 3.6 * i, h, -44, -66 + 3.6 * i + 2.2, h + 0.3, -41);
  });
  it.box(-45, 0, -56, -35, 1.4, -55.6);
  it.box(-45, 0, -54, -35, 1.4, -53.6);
  it.box(-45, 1.4, -56, -35, 1.7, -53.6);
  it.box(-30, 0, -50, -28, 1.2, -48, PLAYER_ONLY);
  it.box(-24, 0, -50, -22, 1.5, -48, BULLET_ONLY);
  it.box(-16, 0, -50, -14, 0.3, -48, NO_NAV);
  // plaza B (x 3..69)
  [5, 8, 10, 12.5, 16, 24].forEach((h, i) => {
    it.box(6 + 6 * i, 0, -63, 9 + 6 * i, h, -60);
  });
  for (const [a, b] of [
    [5, 14],
    [15, 24],
    [24.7, 33],
    [33.6, 41],
  ])
    it.box(a, 0, -48, b, 3, -47.6);
  for (let a = 0; a < 6; a++)
    for (let b = 0; b < 6; b++) it.box(44 + 3 * a, 0, -62 + 3 * b, 44.4 + 3 * a, 3, -61.6 + 3 * b);
  it.prism([8, -38, 12, -38, 10, -34], 0, 1.5);
  it.prism(polygon(18, -36, 4, 1.6, Math.PI / 4), 0, 2);
  it.prism(polygon(27, -35, 10, 2, 0, 0.9), 0, 1.2);
  it.prism([33, -39, 38, -39, 38, -37.5, 34.5, -37.5, 34.5, -33, 33, -33], 0, 2.5);
  it.prism(polygon(45, -35, 6, 1.5), 0, 0.3);
  it.box(53, 0, -30, 55, 1, -28);
  it.box(60, 0, -38, 62, 2, -36);
  it.box(21, 0, -54, 23, 0.4, -52);
  // hills
  const rand = (lo, hi) => lo + rng() * (hi - lo);
  for (let i = 0; i < 50; i++) {
    const x = rand(-65, 85);
    const z = rand(-15, 60);
    const g = courseHeight(x, z);
    const sx = rand(0.6, 6);
    const sz = rand(0.6, 6);
    it.box(x - sx / 2, g - 0.5, z - sz / 2, x + sx / 2, g + rand(0.6, 4), z + sz / 2);
  }
  for (let i = 0; i < 15; i++) {
    const x = rand(-65, 85);
    const z = rand(-15, 60);
    const g = courseHeight(x, z);
    const n = 3 + Math.floor(rng() * 6);
    it.prism(polygon(x, z, n, rand(0.8, 3), rng() * Math.PI), g - 0.5, g + rand(0.2, 3));
  }
  for (let i = 0; i < 10; i++) {
    const x = rand(-65, 85);
    const z = rand(-15, 60);
    const g = courseHeight(x, z) + rand(1.1, 2.7);
    const sx = rand(2, 5);
    const sz = rand(2, 5);
    it.box(x - sx / 2, g, z - sz / 2, x + sx / 2, g + 0.3, z + sz / 2);
  }
  return {
    config: {
      bounds: { min: { x: -90, y: -10, z: -69 }, max: { x: 90, y: 40, z: 69 } },
      groundY: 0,
      seaY: -300,
      quayX: 1e9,
      terrainMinY: Math.min(...heights),
      terrainMaxY: Math.max(...heights),
    },
    terrain: { ...t, heights: encodeF32(heights) },
    items: it.list,
  };
}

function harbourWorld(rng) {
  const it = new Items();
  for (let j = 0; j < 8; j++) it.box(20 + 0.5 * j, 0, -12, 24, 0.25 * (j + 1), -9);
  it.box(24, 0, -12, 28.6, 2, -6);
  it.box(30.4, -1, -4, 37, 0, 4);
  it.box(31.5, -1, 8, 36, 0, 12);
  it.box(32, -4, 14, 38, -3, 24);
  it.box(34, -3, 17, 36, 21, 19);
  it.box(10, 0, 10, 13, 6, 13);
  it.box(16, 0, 10, 19, 14, 13);
  it.box(0, 1.7, -20, 4, 2, -16);
  it.box(6, 2.3, -20, 10, 2.6, -16);
  it.box(-6, 1.3, -20, -2, 1.6, -16);
  it.box(-10, 0, 0, -8, 0.15, 2);
  it.box(-6, 0, 0, -4, 0.35, 2);
  it.box(-2, 0, 0, 0, 0.5, 2);
  it.prism(polygon(-18, -8, 5, 2.2, 0.3), 0, 1.6);
  it.prism(polygon(-26, 4, 3, 2.5, 1.1), 0, 0.4);
  it.prism(polygon(-20, 16, 7, 1.8, 0.7), 0, 2.4);
  const rand = (lo, hi) => lo + rng() * (hi - lo);
  for (let i = 0; i < 20; i++) {
    const x = rand(-38, -12);
    const z = rand(-28, 28);
    const sx = rand(0.6, 4);
    const sz = rand(0.6, 4);
    const y0 = rng() < 0.25 ? rand(1.2, 2.4) : 0;
    it.box(x - sx / 2, y0, z - sz / 2, x + sx / 2, y0 + rand(0.2, 2.5), z + sz / 2);
  }
  return {
    config: {
      bounds: { min: { x: -40, y: 0, z: -30 }, max: { x: 40, y: 30, z: 30 } },
      groundY: 0,
      seaY: -1.6,
      quayX: 30,
      terrainMinY: -40,
      terrainMaxY: 40,
    },
    terrain: null,
    items: it.list,
  };
}

/** The original world for a description (after a JSON round trip, as the test reads it). */
function originalFromItems(desc) {
  const t = desc.terrain;
  const orig = new OriginalWorld({
    ...desc.config,
    terrain: t ? createTerrain(t, decodeF32(t.heights)) : null,
  });
  for (const item of desc.items) {
    const flags = item[0] === 'b' ? item[7] : item[3];
    const opts = {
      noNav: (flags & NO_NAV) !== 0,
      bulletOnly: (flags & BULLET_ONLY) !== 0,
      playerOnly: (flags & PLAYER_ONLY) !== 0,
    };
    if (item[0] === 'b') orig.addBox(item.slice(1, 4), item.slice(4, 7), opts);
    else orig.addPrism(item[4], item[1], item[2], opts);
  }
  return orig;
}

/** The original world for the campus bake, box by box in bake order. */
function originalFromBake(bake) {
  const t = bake.terrain;
  const orig = new OriginalWorld({
    bounds: bake.bounds,
    groundY: bake.groundY,
    seaY: bake.seaY,
    quayX: bake.quayX,
    // the bake's terrain carries terrain.js's `blend` (meta.blend) and its coarser grids
    terrain: t
      ? createTerrain(t, t.heights, {
          levels: (t.levels ?? []).map((l) => ({ meta: l, heights: l.heights })),
        })
      : null,
    terrainMinY: bake.terrainMinY,
    terrainMaxY: bake.terrainMaxY,
  });
  for (const b of bake.boxes) orig.addExact({ ...b, poly: b.poly ?? null });
  return orig;
}

/** True when a standing capsule at (x, z) on the ground touches no solid box. */
function clearAt(d, x, z) {
  const y = d.groundAt(x, z);
  const r = 0.32;
  for (const b of d.orig.raw.boxes) {
    if (b.bulletOnly) continue;
    if (x + r < b.min.x || x - r > b.max.x || z + r < b.min.z || z - r > b.max.z) continue;
    if (b.min.y < y + 1.8 && b.max.y > y + 0.05) return false;
  }
  return true;
}

/** The nearest point to (x, z), within 10 m, where valid(x, z) holds; null if none. */
function spiral(x, z, valid) {
  for (let r = 0; r <= 10; r += 0.5) {
    const n = r === 0 ? 1 : 16;
    for (let k = 0; k < n; k++) {
      const a = (k * 2 * Math.PI) / n;
      const px = r4(x + r * Math.cos(a));
      const pz = r4(z + r * Math.sin(a));
      if (valid(px, pz)) return [px, pz];
    }
  }
  return null;
}

// --- course episodes --------------------------------------------------------------------------

const COURSE_SPAWNS = [
  [-20, 0, -30],
  [30, 0, -26],
  [-12, 0, -60],
  [60, 0, -24],
];

function* warmup(d) {
  yield* d.teleport(-20, 0, -30, PX);
  yield* d.roam([-34, -39, -5, -23], 300);
}

/** Step heights around the 0.42 m step-up, walking, sprinting and crouched. */
function* stepRow(d) {
  yield* d.teleport(-67.6, 0, -60.25, PX);
  yield* d.goTo(-37.5, -60.25, { timeout: 450 });
  yield* d.goTo(-67, -60.25, { sprint: true, timeout: 250 });
  yield* d.goTo(-62, -60.25, { crouch: true, timeout: 200 });
}

function* stairs(d) {
  yield* d.teleport(-66.5, 0, -53.5, PX);
  yield* d.goTo(-53, -53.5, { timeout: 400 });
  yield* d.settle();
  yield* d.teleport(-59, 2, -52, PX);
  yield* d.goTo(-56.2, -52, { sprint: true, timeout: 120 });
  yield* d.hold(1, 0, 127, PX, Btn.SPRINT | Btn.JUMP);
  const fly = quant(0, 127, PX, Btn.SPRINT);
  yield* d.until(
    200,
    () => d.grounded,
    () => fly,
  );
  yield* d.settle();
  yield* d.teleport(-58, 2, -53.5, NX);
  yield* d.goTo(-67, -53.5, { timeout: 300 });
}

/** Jumps k ticks after walking off a ledge: the coyote window. */
function* coyote(d) {
  const walk = quant(0, 127, PX);
  for (let k = 0; k <= 9; k++) {
    yield* d.teleport(-56.5, 2, -52, PX);
    yield* d.idle(10);
    yield* d.until(
      60,
      () => !d.grounded,
      () => walk,
    );
    yield* d.hold(k, 0, 127, PX);
    yield* d.hold(1, 0, 127, PX, Btn.JUMP);
    yield* d.until(
      200,
      () => d.grounded,
      () => walk,
    );
    yield* d.idle(15);
  }
}

/** Jump presses m ticks before touchdown: the jump buffer. */
function* buffer(d) {
  yield* d.teleport(-20, 0, -30, PX);
  yield* d.idle(10);
  const jump = quant(0, 0, PX, Btn.JUMP);
  const rest = quant(0, 0, PX);
  yield jump;
  let air = 0;
  while (!d.grounded && air < 200) {
    yield rest;
    air++;
  }
  yield* d.idle(10);
  for (const m of [0, 1, 2, 4, 6, 7, 8, 9]) {
    yield jump;
    yield* d.hold(air - m - 1, 0, 0, PX);
    yield jump;
    yield* d.settle(10, 120);
  }
}

/** Ceilings: blocked uncrouching, standing clearance and jumps into slabs. */
function* overhangs(d) {
  yield* d.teleport(-63.3, 0, -42.5, PX, Btn.CROUCH);
  yield* d.goTo(-61.3, -42.5, { crouch: true, stuckJump: false, timeout: 200 });
  yield* d.idle(20);
  yield* d.goTo(-59.5, -42.5, { stuckJump: false, timeout: 200 });
  yield* d.idle(20);
  for (let i = 3; i <= 6; i++) {
    const x = -66 + 3.6 * i + 1.1;
    yield* d.teleport(x, 0, -46, PZ);
    yield* d.goTo(x, -39, { stopWhenStuck: true, stuckJump: false, timeout: 200 });
  }
  for (const i of [5, 6]) {
    const x = -66 + 3.6 * i + 1.1;
    yield* d.teleport(x, 0, -42.5, PZ);
    yield* d.idle(5);
    yield* d.hold(1, 0, 0, PZ, Btn.JUMP);
    yield* d.settle();
  }
  yield* d.teleport(-64.9, 0, -42.5, NZ, Btn.CROUCH);
  yield* d.hold(10, 0, 0, NZ, Btn.CROUCH);
  yield* d.hold(1, 0, 0, NZ, Btn.CROUCH | Btn.JUMP);
  yield* d.hold(10, 0, 0, NZ, Btn.CROUCH);
  yield* d.idle(20);
  yield* d.goTo(-64.9, -46, { stuckJump: false, timeout: 200 });
  yield* d.idle(20);
}

function* tunnel(d) {
  yield* d.teleport(-47, 0, -54.8, PX);
  yield* d.goTo(-40, -54.8, { stuckJump: false, timeout: 60 });
  yield* d.goTo(-40, -54.8, { crouch: true, stuckJump: false, timeout: 200 });
  yield* d.hold(1, 0, 0, PX, Btn.CROUCH | Btn.JUMP);
  yield* d.hold(10, 0, 0, PX, Btn.CROUCH);
  yield* d.idle(30);
  yield* d.goTo(-33, -54.8, { stuckJump: false, timeout: 200 });
  yield* d.idle(20);
}

/** Sprint jumps in a row, then strafe jumps with a diagonal (capped) move vector. */
function* bunnyHops(d) {
  const rng = d.rng;
  yield* d.teleport(-60, 0, -24, PX);
  yield* d.idle(5);
  for (let i = 0; i < 6; i++) {
    yield* d.hold(25 + Math.floor(rng() * 21), 0, 127, PX, Btn.SPRINT);
    yield* d.hold(1, 0, 127, PX, Btn.SPRINT | Btn.JUMP);
  }
  const fly = quant(0, 127, PX, Btn.SPRINT);
  yield* d.until(
    200,
    () => d.grounded,
    () => fly,
  );
  for (let i = 0; i < 6; i++) {
    const mx = i % 2 ? 70 : -70;
    const yaw = NX - Math.atan2(-mx, 127);
    const run = quant(mx, 127, yaw, Btn.SPRINT);
    yield* d.hold(20 + Math.floor(rng() * 16), mx, 127, yaw, Btn.SPRINT);
    yield* d.hold(1, mx, 127, yaw, Btn.SPRINT | Btn.JUMP);
    yield* d.until(
      60,
      () => d.grounded,
      () => run,
    );
  }
}

const TOWER_HEIGHTS = [5, 8, 10, 12.5, 16, 24];
const TOWER_MODES = ['walk', 'sprint', 'jump', 'back', 'crouch', 'walk'];

/** Walks off tower i: hard landings (fall damage); the 24 m tower eliminates. */
function tower(i) {
  const x = 7.5 + 6 * i;
  const mode = TOWER_MODES[i];
  const o = {
    sprint: mode === 'sprint',
    crouch: mode === 'crouch',
    input: mode === 'back' ? [0, -127] : undefined,
    timeout: 300,
  };
  const ep = function* (d) {
    yield* d.teleport(x, TOWER_HEIGHTS[i], -61.5, PZ);
    if (mode === 'jump') {
      const walk = quant(0, 127, PZ);
      yield* d.until(
        120,
        () => d.pos.z > -60.5,
        () => walk,
      );
      yield* d.hold(1, 0, 127, PZ, Btn.JUMP);
      yield* d.until(
        200,
        () => d.grounded,
        () => walk,
      );
    }
    yield* d.goTo(x, -55, o);
    yield* d.settle();
  };
  Object.defineProperty(ep, 'name', { value: `tower${i}` });
  return ep;
}

/** Roams between the towers and the wall while health regenerates. */
function* regen(d) {
  yield* d.roam([4, -58.5, 42, -49.5], 330, { valid: (x, z) => clearAt(d, x, z) });
}

function* plazaB(d) {
  for (const x of [14.5, 24.35, 33.3]) {
    yield* d.teleport(x, 0, -52, PZ);
    yield* d.goTo(x, -43, { stopWhenStuck: true, timeout: 200 });
  }
  yield* d.teleport(42.5, 0, -63.5, PZ);
  yield* d.goTo(61, -45.5, { timeout: 400 });
  yield* d.goTo(42.5, -45.5, { timeout: 400 });
  yield* d.goTo(61, -63.5, { sprint: true, timeout: 400 });
  const prisms = [
    [10, -36.67],
    [18, -36],
    [27, -35],
    [35.5, -36],
    [45, -35],
  ];
  for (const [cx, cz] of prisms) {
    for (let k = 0; k < 2; k++) {
      const a = d.rng() * 2 * Math.PI;
      const ux = Math.cos(a);
      const uz = Math.sin(a);
      yield* d.teleport(r4(cx + 4 * ux), 0, r4(cz + 4 * uz), face(-ux, -uz));
      yield* d.goTo(cx - 4 * ux, cz - 4 * uz, { stopWhenStuck: true, timeout: 120 });
    }
  }
}

/** The map bounds: corners and slides along the edges. */
function* bounds(d) {
  yield* d.teleport(86, null, 64, face(1, 1));
  yield* d.goTo(90, 69, { stopWhenStuck: true, timeout: 300 });
  yield* d.teleport(-86, null, -64, face(-1, -1));
  yield* d.goTo(-90, -69, { stopWhenStuck: true, timeout: 300 });
  const slides = [
    [88, 40, 1, 1],
    [-88, 0, -1, -1],
    [40, 67.5, 1, 1],
    [-40, -67.5, -1, -1],
  ];
  for (const [x, z, sx, sz] of slides) {
    yield* d.teleport(x, null, z, face(sx, sz));
    yield* d.hold(40 + Math.floor(d.rng() * 21), 0, 127, face(sx, sz), Btn.SPRINT);
  }
}

/** Sprint and move thresholds, an aim-down-sights ramp, a held jump and crouch taps. */
function* sprintRules(d) {
  const S = Btn.SPRINT;
  const cases = [
    [76, 70, S],
    [77, 70, S],
    [95, 127, S],
    [96, 127, S],
    [0, 70, S],
    [0, 69, S],
    [0, 127, S, 22937],
    [0, 127, S, 22938],
    [0, 127, S | Btn.ATTACK],
    [0, 127, S | Btn.CROUCH],
    [0, -127, S],
    [127, 127, S],
    [0, 13],
    [0, 12],
    [9, 9],
    [9, 8],
  ];
  for (const [mx, mz, b = 0, k = 0] of cases) {
    yield* d.teleport(-30, 0, -31, PX);
    yield* d.hold(40, mx, mz, PX, b, k / ADS_SCALE);
    yield* d.idle(15);
  }
  yield* d.teleport(-30, 0, -31, PX);
  for (let i = 0; i <= 120; i++) yield quant(0, 127, PX, S | Btn.ADS, 1 - Math.abs(i - 60) / 60);
  yield* d.teleport(-30, 0, -31, PX);
  yield* d.hold(90, 0, 60, PX, Btn.JUMP);
  yield* d.teleport(-30, 0, -31, PX);
  for (let i = 0; i < 12; i++) {
    yield* d.hold(3, 0, 127, PX, S | Btn.CROUCH);
    yield* d.hold(5, 0, 127, PX, S);
  }
}

function* hills(d) {
  const valid = (x, z) => clearAt(d, x, z);
  const [x, z] = spiral(0, 20, valid) ?? fail('course: no clear spot near (0, 20)');
  yield* d.teleport(x, null, z, PZ);
  yield* d.roam([-60, -12, 80, 58], 900, { valid });
  yield* d.teleport(-81, null, -24, PZ);
  yield* d.goTo(-81, 15, { timeout: 400 });
  yield* d.goTo(-68, 15, { timeout: 200 });
  yield* d.settle();
  yield* d.teleport(79.5, null, -34.5, NZ);
  yield* d.goTo(79.5, -61, { timeout: 300 });
}

const COURSE_EPISODES = [
  warmup,
  stepRow,
  stairs,
  coyote,
  buffer,
  overhangs,
  tunnel,
  bunnyHops,
  tower(0),
  tower(1),
  regen,
  tower(2),
  tower(3),
  regen,
  tower(4),
  regen,
  tower(5),
  plazaB,
  bounds,
  sprintRules,
  hills,
];

function* courseFill(d, ticks) {
  const [x, y, z] = COURSE_SPAWNS[Math.floor(d.rng() * COURSE_SPAWNS.length)];
  yield* d.teleport(x, y, z, (d.rng() * 2 - 1) * Math.PI);
  yield* d.roam([-66, -64, 66, -22], ticks - 1, { valid: (px, pz) => clearAt(d, px, pz) });
}

// --- harbour episodes -------------------------------------------------------------------------

const HARBOUR_SPAWNS = [
  [8, 0, -6],
  [14, 0, 4],
  [24, 0, 0],
  [-4, 0, -8],
];
/** Land and a strip of sea past the quay (x 30). */
const HARBOUR_AREA = [-12, -14, 33, 8];

function* harbourWarmup(d) {
  yield* d.teleport(8, 0, -6, PX);
  yield* d.roam([-38, -28, 28, 28], 300, { valid: (x, z) => clearAt(d, x, z) });
}

/** Walks off the quay again and again: a rescue about every second until one eliminates. */
function* quickRescues(d) {
  yield* d.teleport(27, 0, 6, PX);
  yield* d.hold(1200, 0, 127, PX);
}

/** Up the stair, then a sprint jump off the platform into the sea; the rescue returns to it. */
function* platform(d) {
  yield* d.teleport(19, 0, -10.5, PX);
  yield* d.goTo(28.2, -10.5, { sprint: true, timeout: 300 });
  yield* d.hold(1, 0, 127, PX, Btn.SPRINT | Btn.JUMP);
  const fly = quant(0, 127, PX, Btn.SPRINT);
  yield* d.until(
    200,
    () => d.lastRescued,
    () => fly,
  );
  yield* d.settle();
}

/** The pier past the quay: off its side, then off its end. */
function* pier(d) {
  const stop = () => d.lastRescued;
  yield* d.teleport(28, 0, 0, PX);
  yield* d.goTo(34, 0, { timeout: 300 });
  yield* d.goTo(34, 7, { stop, timeout: 300 });
  yield* d.settle();
  yield* d.goTo(40, 0, { stop, timeout: 400 });
  yield* d.settle();
}

/** A sprint jump over the gap to the jetty, then off its end. */
function* jetty(d) {
  yield* d.teleport(27, 0, 10, PX);
  yield* d.goTo(29.9, 10, { sprint: true, radius: 0.2, timeout: 200 });
  yield* d.hold(1, 0, 127, PX, Btn.SPRINT | Btn.JUMP);
  const fly = quant(0, 127, PX, Btn.SPRINT);
  yield* d.until(
    200,
    () => d.grounded || d.lastRescued,
    () => fly,
  );
  yield* d.goTo(40, 10, { stop: () => d.lastRescued, timeout: 300 });
  yield* d.settle();
}

/** The reef: a shelf under sea level but above the rescue line; its edges drop into the sea. */
function* reef(d) {
  const stop = () => d.lastRescued;
  yield* d.teleport(36, -3, 22, PX);
  yield* d.goTo(39.5, 22, { stop, timeout: 300 });
  yield* d.settle();
  yield* d.goTo(36, 26, { stop, timeout: 300 });
  yield* d.settle();
}

/** Crouched off the reef tower: a lethal fall, and the body held at the sea clamp. */
function* reefTower(d) {
  yield* d.teleport(35, 21, 18, PZ, Btn.CROUCH);
  yield* d.goTo(35, 22, { crouch: true, timeout: 300 });
  yield* d.settle();
}

/** Off the land towers (a walk and a sprint jump): hard landings, and regeneration between. */
function* landTowers(d) {
  yield* d.teleport(17.5, 14, 11.5, PZ);
  yield* d.goTo(17.5, 17, { timeout: 300 });
  yield* d.settle();
  yield* d.roam([-12, -14, 28, 8], 620, { valid: (x, z) => clearAt(d, x, z) });
  yield* d.teleport(11.5, 6, 10.5, PZ);
  yield* d.goTo(11.5, 12.6, { sprint: true, radius: 0.2, timeout: 200 });
  yield* d.hold(1, 0, 127, PZ, Btn.SPRINT | Btn.JUMP);
  const fly = quant(0, 127, PZ, Btn.SPRINT);
  yield* d.until(
    200,
    () => d.grounded,
    () => fly,
  );
  yield* d.settle();
}

/** Slabs: one blocks standing, a jump hits one, only a crouch fits under one; then low steps. */
function* ceilings(d) {
  yield* d.teleport(2, 0, -13, NZ);
  yield* d.goTo(2, -23, { stopWhenStuck: true, timeout: 300 });
  yield* d.teleport(8, 0, -13, NZ);
  yield* d.goTo(8, -18, { timeout: 200 });
  yield* d.hold(1, 0, 0, NZ, Btn.JUMP);
  yield* d.settle();
  yield* d.goTo(8, -23, { timeout: 200 });
  yield* d.teleport(-4, 0, -13, NZ, Btn.CROUCH);
  yield* d.goTo(-4, -18, { crouch: true, stuckJump: false, timeout: 300 });
  yield* d.idle(20);
  yield* d.goTo(-4, -23, { stuckJump: false, timeout: 300 });
  yield* d.teleport(-12, 0, 1, PX);
  yield* d.goTo(2, 1, { timeout: 400 });
}

function* harbourRoam(d) {
  yield* d.teleport(14, 0, 4, PX);
  yield* d.roam(HARBOUR_AREA, 1200, {
    valid: (x, z) => clearAt(d, x, z),
    stop: () => d.lastRescued,
  });
}

const HARBOUR_EPISODES = [
  harbourWarmup,
  quickRescues,
  platform,
  pier,
  jetty,
  reef,
  reefTower,
  landTowers,
  ceilings,
  harbourRoam,
];

function* harbourFill(d, ticks) {
  const [x, y, z] = HARBOUR_SPAWNS[Math.floor(d.rng() * HARBOUR_SPAWNS.length)];
  yield* d.teleport(x, y, z, (d.rng() * 2 - 1) * Math.PI);
  yield* d.roam(HARBOUR_AREA, ticks - 1, {
    valid: (px, pz) => clearAt(d, px, pz),
    stop: () => d.lastRescued,
  });
}

// --- campus -----------------------------------------------------------------------------------

/** Stewart's east stair (x 182–187, z 264–281) plus a margin: the campus traces keep out. */
const KEEP_OUT = [175, 257, 194, 288];
const CAMPUS_POINTS = 8;
const CAMPUS_ROAM = 1300;
const CAMPUS_REACH = 35;

const outsideKeepOut = (x, z) =>
  x < KEEP_OUT[0] || x > KEEP_OUT[2] || z < KEEP_OUT[1] || z > KEEP_OUT[3];

/** True when the straight walk from (ax, az) to (bx, bz) stays out of the keep-out box. */
function pathClear(ax, az, bx, bz) {
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.5));
  for (let i = 0; i <= n; i++)
    if (!outsideKeepOut(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n)) return false;
  return true;
}

const named = (name, fn) => Object.defineProperty(fn, 'name', { value: name });

/**
 * Roams around the bake's spawn and its usable arena centres, snapped to open, walkable ground
 * (centres with none within 10 m are skipped), CAMPUS_ROAM ticks each.
 */
function campusPlan(d, bake) {
  const level = bake.level ?? fail('campus: the bake has no level data');
  const nav = level.nav ?? fail('campus: the bake has no nav grid');
  const valid = (x, z, px, pz) =>
    outsideKeepOut(x, z) &&
    navWalkable(nav, x, z) &&
    clearAt(d, x, z) &&
    (px === undefined || pathClear(px, pz, x, z));
  const centres = [
    ...level.spawns.map((s) => [s.x, s.z]),
    ...level.arenas.filter((a) => a.usable).map((a) => [a.x, a.z]),
  ];
  const points = [];
  for (const [x, z] of centres) {
    const p = points.length < CAMPUS_POINTS ? spiral(x, z, (px, pz) => valid(px, pz)) : null;
    if (p) points.push(p);
  }
  if (points.length < CAMPUS_POINTS) fail(`campus: open ground near ${points.length} centres`);
  const area = ([x, z]) => [x - CAMPUS_REACH, z - CAMPUS_REACH, x + CAMPUS_REACH, z + CAMPUS_REACH];
  const episodes = points.map(([x, z], i) =>
    named(`point${i}`, function* (t) {
      yield* t.teleport(x, null, z, (t.rng() * 2 - 1) * Math.PI);
      yield* t.roam(area([x, z]), CAMPUS_ROAM - 1, { valid });
    }),
  );
  const last = points[points.length - 1];
  function* fill(t, ticks) {
    yield* t.teleport(last[0], null, last[1], (t.rng() * 2 - 1) * Math.PI);
    yield* t.roam(area(last), ticks - 1, { valid });
  }
  return { episodes, spawns: points.map(([x, z]) => [x, null, z]), fill, points };
}

// --- recording and the fixture document -------------------------------------------------------

/** Records one trace. Returns the Trace, its world description and the config the stats read. */
function recordTrace(name, o) {
  if (name === 'campus') {
    const bakePath = isAbsolute(o.bake) ? o.bake : join(root, o.bake);
    if (!existsSync(bakePath)) fail(`campus: no collision bake at ${bakePath}`);
    const bytes = new Uint8Array(gunzipSync(readFileSync(bakePath)));
    const bake = decodeBake(bytes);
    const d = new Trace(name, originalFromBake(bake));
    const plan = campusPlan(d, bake);
    d.play(plan.episodes, plan.spawns, plan.fill);
    const world = {
      bake: rel(bakePath).replaceAll('\\', '/'),
      sha256: sha256(bytes),
      boxes: bake.boxes.length,
      points: plan.points,
    };
    return { d, world, cfg: bake };
  }
  const worldRng = mulberry32((SEEDS[name] ^ 0x9e3779b9) >>> 0);
  const desc = name === 'course' ? courseWorld(worldRng) : harbourWorld(worldRng);
  const world = JSON.parse(JSON.stringify(desc));
  const d = new Trace(name, originalFromItems(world));
  if (name === 'course') d.play(COURSE_EPISODES, COURSE_SPAWNS, courseFill);
  else d.play(HARBOUR_EPISODES, HARBOUR_SPAWNS, harbourFill);
  return { d, world, cfg: world.config };
}

/** Coverage counts (determinism.test.ts recomputes its minimums from the columns). */
function traceStats(d, cfg) {
  const fl = d.flags;
  const { buttons, moveX, moveZ } = d.input_;
  const { posX, posY, posZ, health } = d.columns;
  const resetAt = new Set(d.resets.map((r) => r[0]));
  const lo = { x: cfg.bounds.min.x + 0.4, z: cfg.bounds.min.z + 0.4 };
  const hi = { x: cfg.bounds.max.x - 0.4, z: cfg.bounds.max.z - 0.4 };
  const s = {
    ticks: d.t,
    resets: d.resets.length,
    jumps: 0,
    coyoteJumps: 0,
    bufferedJumps: 0,
    landings: 0,
    hardLandings: d.landSpeed.filter(([, v]) => v > 13).length,
    footsteps: 0,
    hits: 0,
    rescues: 0,
    eliminations: 0,
    outOfPlayTicks: 0,
    seaClampTicks: 0,
    blockedUncrouchTicks: 0,
    boundsClampTicks: 0,
    regenTicks: 0,
    cappedMoveTicks: 0,
    sprintTicks: 0,
    crouchTicks: 0,
    airTicks: 0,
  };
  for (let t = 0; t < d.t; t++) {
    const f = fl[t];
    const reset = resetAt.has(t);
    const aliveStart = reset || (fl[t - 1] & F.ALIVE) !== 0;
    const b = buttons[t];
    const pb = t > 0 ? buttons[t - 1] : 0;
    if (f & F.JUMP) {
      s.jumps++;
      if (!reset && !(fl[t - 1] & F.GROUNDED)) s.coyoteJumps++;
      if (!(b & Btn.JUMP) || pb & Btn.JUMP) s.bufferedJumps++;
    }
    if (f & F.LAND) s.landings++;
    if (f & F.STEP) s.footsteps++;
    if (f & F.HIT) s.hits++;
    if (f & F.RESCUED) s.rescues++;
    if (f & F.DEAD) s.eliminations++;
    if (f & F.SPRINTING) s.sprintTicks++;
    if (f & F.CROUCHING) s.crouchTicks++;
    if (!aliveStart) {
      s.outOfPlayTicks++;
      if (posY[t] === cfg.seaY - 1) s.seaClampTicks++;
      continue;
    }
    if (!(f & F.GROUNDED)) s.airTicks++;
    if (f & F.CROUCHING && !(b & Btn.CROUCH)) s.blockedUncrouchTicks++;
    if (posX[t] === lo.x || posX[t] === hi.x || posZ[t] === lo.z || posZ[t] === hi.z)
      s.boundsClampTicks++;
    if (!reset && health[t] > health[t - 1]) s.regenTicks++;
    if (moveX[t] * moveX[t] + moveZ[t] * moveZ[t] > 127 * 127) s.cappedMoveTicks++;
  }
  return s;
}

function buildDocument(name, rec, sources) {
  const { d, world, cfg } = rec;
  const inp = d.input_;
  const columns = {};
  for (const [k, v] of Object.entries(d.columns)) columns[k] = encodeF64(v);
  return {
    format: FORMAT,
    name,
    seed: d.seed,
    ticks: d.t,
    dt: TICK_DT,
    flagBits: F,
    /** Commands: move / 127 (the port caps the vector), yaw ys * yawStep, pitch / pitch, ads / ads. */
    scales: { move: 127, yawStep: YAW_STEP, pitch: PITCH_SCALE, ads: ADS_SCALE },
    sources,
    world,
    /** [tick, x, y, z, ys]: a respawn at the start of that tick, facing ys * yawStep. */
    resets: d.resets,
    input: {
      moveX: encodeInts(inp.moveX, 'i8'),
      moveZ: encodeInts(inp.moveZ, 'i8'),
      yaw: encodeInts(inp.yaw, 'i16'),
      pitch: encodeInts(inp.pitch, 'i16'),
      buttons: encodeInts(inp.buttons, 'u8'),
      ads: encodeInts(inp.ads, 'u16'),
    },
    columns,
    flags: encodeInts(d.flags, 'u16'),
    /** coyote, jump: ticks since set (255 spent); air: ticks airborne; damage: 65535 none. */
    timers: {
      coyote: encodeInts(d.timers.coyote, 'u8'),
      jump: encodeInts(d.timers.jump, 'u8'),
      air: encodeInts(d.timers.air, 'u8'),
      damage: encodeInts(d.timers.damage, 'u16'),
    },
    /** [tick, x, y, z]: lastSafe where neither SAFE_POS nor SAFE_PREV applies. */
    safe: d.safe,
    landSpeed: d.landSpeed,
    damage: d.damage,
    stats: traceStats(d, cfg),
    episodes: d.episodes,
  };
}

async function main(o) {
  const outDir = isAbsolute(o.out) ? o.out : join(root, o.out);
  const sources = hashSources();
  let stale = 0;
  for (const name of o.names) {
    const started = performance.now();
    const rec = recordTrace(name, o);
    const doc = buildDocument(name, rec, sources);
    const text = JSON.stringify(doc);
    const file = join(outDir, `${name}.json.gz`);
    const secs = ((performance.now() - started) / 1000).toFixed(1);
    if (o.check) {
      const old = existsSync(file) ? gunzipSync(readFileSync(file)).toString('utf8') : null;
      if (old === text) console.log(`${name}: current (${num(doc.ticks)} ticks, ${secs} s)`);
      else {
        stale++;
        const why = old === null ? 'missing' : 'stale';
        console.log(`${name}: ${rel(file)} is ${why}: node tools/net/golden-traces.mjs ${name}`);
      }
      continue;
    }
    mkdirSync(outDir, { recursive: true });
    const gz = gzipSync(text, { level: 9 });
    writeFileSync(file, gz);
    console.log(`${name}: ${num(doc.ticks)} ticks, ${num(gz.length)} B → ${rel(file)} (${secs} s)`);
    if (name === 'campus') console.log(`  bake ${doc.world.bake} sha256 ${doc.world.sha256}`);
    console.log(`  stats ${JSON.stringify(doc.stats)}`);
    console.log(`  episodes ${doc.episodes.map(([n, , k]) => `${n} ${k}`).join(', ')}`);
  }
  if (stale) fail(`${stale} fixture(s) out of date`);
}

const isMain =
  process.argv[1] && pathToFileURL(realpathSync(process.argv[1])).href === import.meta.url;
if (isMain) {
  try {
    await main(parseArgs(process.argv.slice(2)));
  } catch (e) {
    if (!(e instanceof TraceFailure)) throw e;
    console.error(`FAIL: ${e.message}`);
    process.exitCode = 1;
  }
}
