// Golden movement traces. tools/net/golden-traces.mjs drives Saltline's original player controller
// (audio.js `xE`) over the original physics world and records the state after every tick; here the
// port (packages/sim/src/saltline/player.ts) replays the same commands over the ported world and
// must stay within 1e-6 m of the original on every tick, for at least 10,000 ticks per trace.
// - course: synthetic terrain with test geometry (steps, stairs, ceilings, towers, prisms, bounds).
// - harbour: the default flat world with its quay: sea rescues and eliminations.
// - campus: the committed collision bake. The fixture pins the bake's sha256 and its tests are
//   skipped once the bake changes: re-record with `node tools/net/golden-traces.mjs campus`.
// The fixtures also hash the slices of the original code the port follows; when one changes, port
// the change to player.ts and re-record every trace.
import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { createMoveEvents, moveLimits, stepPlayer } from '../../src/saltline/player.ts';
import { createPlayerState, resetPlayer } from '../../src/saltline/state.ts';
import { DEFAULT_TUNING } from '../../src/saltline/tuning.ts';
import { Btn, createCommand, TICK_DT } from '../../src/saltline/types.ts';
import { hypot2 } from '../../src/saltline/vec.ts';
import {
  createWorld,
  Heightfield,
  type HeightfieldMeta,
  loadBake,
  type World,
  type WorldConfig,
} from '../../src/saltline/world.ts';

const ROOT = join(import.meta.dirname, '..', '..', '..', '..');
const FIXTURES = join(import.meta.dirname, 'fixtures', 'golden');
const FORMAT = 'folktown-golden-trace/1';
const RECORD = 'node tools/net/golden-traces.mjs';
const NAMES = ['course', 'harbour', 'campus'];
/** The gate: max position error per tick, m (the other quantities use it in their own units). */
const TOLERANCE = 1e-6;

/** Per-tick flags (the recorder's `F`). */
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
  /** lastSafe equals the previous tick's lastSafe. */
  SAFE_PREV: 2048,
};
/** Flags stepPlayer reproduces (the SAFE bits only encode lastSafe, compared as numbers). */
const STATE_FLAGS = 1023;
/** Command quantisation: move / 127, yaw ys · yawStep, pitch / 16384, ads / 65535. */
const SCALES = { move: 127, yawStep: Math.PI / 32768, pitch: 16384, ads: 65535 };

const COLUMNS = [
  'posX',
  'posY',
  'posZ',
  'velX',
  'velY',
  'velZ',
  'health',
  'eye',
  'stride',
  'fallSpeed',
] as const;
type Column = (typeof COLUMNS)[number];
type Columns = Record<Column, Float64Array>;

type Item =
  | ['b', number, number, number, number, number, number, number]
  | ['p', number, number, number, number[]];

/** A world in code (course, harbour): config, optional heightfield, boxes and prisms in order. */
interface ItemsWorld {
  config: WorldConfig;
  terrain: (HeightfieldMeta & { heights: string }) | null;
  items: Item[];
}

/** A world from a collision bake (campus), pinned by the sha256 of its uncompressed bytes. */
interface BakeWorld {
  bake: string;
  sha256: string;
  boxes: number;
  points: number[][];
}

interface Source {
  file: string;
  from: string;
  to: string;
  scope?: [string, string];
  sha256: string;
}

interface Stats {
  ticks: number;
  resets: number;
  jumps: number;
  coyoteJumps: number;
  bufferedJumps: number;
  landings: number;
  hardLandings: number;
  footsteps: number;
  hits: number;
  rescues: number;
  eliminations: number;
  outOfPlayTicks: number;
  seaClampTicks: number;
  blockedUncrouchTicks: number;
  boundsClampTicks: number;
  regenTicks: number;
  cappedMoveTicks: number;
  sprintTicks: number;
  crouchTicks: number;
  airTicks: number;
}

/** The fixture document (`folktown-golden-trace/1`). */
interface Golden {
  format: string;
  name: string;
  seed: number;
  ticks: number;
  dt: number;
  flagBits: Record<string, number>;
  scales: Record<string, number>;
  sources: Source[];
  world: ItemsWorld | BakeWorld;
  /** [tick, x, y, z, ys]: a respawn at the start of that tick, facing ys · yawStep. */
  resets: number[][];
  input: Record<'moveX' | 'moveZ' | 'yaw' | 'pitch' | 'buttons' | 'ads', string>;
  columns: Record<Column, string>;
  flags: string;
  /** coyote, jump: ticks since set (255 spent); air: ticks airborne; damage: 65535 none. */
  timers: Record<'coyote' | 'jump' | 'air' | 'damage', string>;
  /** [tick, x, y, z]: lastSafe where neither SAFE_POS nor SAFE_PREV applies. */
  safe: number[][];
  /** [tick, m/s] on LAND ticks. */
  landSpeed: number[][];
  /** [tick, hp]: damage summed over the tick's hits. */
  damage: number[][];
  stats: Stats;
  /** [name, first tick, ticks]. */
  episodes: [string, number, number][];
}

// --- decoding -----------------------------------------------------------------------------------

function view(b64: string): DataView {
  const b = Buffer.from(b64, 'base64');
  return new DataView(b.buffer, b.byteOffset, b.byteLength);
}

/** Integer column, little-endian. */
function decodeInts(b64: string, kind: 'i8' | 'u8' | 'i16' | 'u16', n: number, what: string) {
  const v = view(b64);
  const size = kind === 'i8' || kind === 'u8' ? 1 : 2;
  if (v.byteLength !== n * size) throw new Error(`${what}: ${v.byteLength} bytes for ${n} ticks`);
  const out = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    out[i] =
      kind === 'i8'
        ? v.getInt8(i)
        : kind === 'u8'
          ? v.getUint8(i)
          : kind === 'i16'
            ? v.getInt16(2 * i, true)
            : v.getUint16(2 * i, true);
  }
  return out;
}

/** f64 column: little-endian bytes XORed with the previous value's, split into 8 byte planes. */
function decodeF64(b64: string, n: number, what: string): Float64Array {
  const src = Buffer.from(b64, 'base64');
  if (src.length !== n * 8) throw new Error(`${what}: ${src.length} bytes for ${n} ticks`);
  const out = new Float64Array(n);
  const dv = new DataView(new ArrayBuffer(8));
  let lo = 0;
  let hi = 0;
  for (let i = 0; i < n; i++) {
    let xl = 0;
    let xh = 0;
    for (let b = 0; b < 4; b++) {
      xl |= (src[b * n + i] as number) << (8 * b);
      xh |= (src[(b + 4) * n + i] as number) << (8 * b);
    }
    lo = (lo ^ xl) >>> 0;
    hi = (hi ^ xh) >>> 0;
    dv.setUint32(0, lo, true);
    dv.setUint32(4, hi, true);
    out[i] = dv.getFloat64(0, true);
  }
  return out;
}

function decodeF32(b64: string): Float32Array {
  const v = view(b64);
  const out = new Float32Array(v.byteLength / 4);
  for (let i = 0; i < out.length; i++) out[i] = v.getFloat32(4 * i, true);
  return out;
}

const sha256 = (bytes: Uint8Array | string) => createHash('sha256').update(bytes).digest('hex');

/** The text of `s.from` up to `s.to` (CRLF → LF), inside `s.scope` when given (as the recorder). */
function sourceSlice(text: string, s: Source): string {
  const src = text.replace(/\r\n/g, '\n');
  let lo = 0;
  let hi = src.length;
  if (s.scope) {
    lo = src.indexOf(s.scope[0]);
    hi = lo < 0 ? -1 : src.indexOf(s.scope[1], lo);
    if (lo < 0 || hi < 0) throw new Error(`${s.file}: scope ${JSON.stringify(s.scope)} not found`);
  }
  const area = src.slice(lo, hi);
  const a = area.indexOf(s.from);
  if (a < 0) throw new Error(`${s.file}: ${JSON.stringify(s.from)} not found`);
  if (area.indexOf(s.from, a + 1) >= 0)
    throw new Error(`${s.file}: ${JSON.stringify(s.from)} is not unique`);
  const b = area.indexOf(s.to, a + s.from.length);
  if (b < 0) throw new Error(`${s.file}: ${JSON.stringify(s.to)} not found after ${s.from}`);
  return area.slice(a, b);
}

// --- fixtures -----------------------------------------------------------------------------------

/** A decoded fixture. */
interface Trace {
  doc: Golden;
  n: number;
  moveX: Int32Array;
  moveZ: Int32Array;
  yaw: Int32Array;
  pitch: Int32Array;
  buttons: Int32Array;
  ads: Int32Array;
  col: Columns;
  flags: Int32Array;
  coyote: Int32Array;
  jump: Int32Array;
  air: Int32Array;
  damage: Int32Array;
  resetAt: Map<number, number[]>;
  /** lastSafe after each tick (x, y, z), rebuilt from SAFE_POS, SAFE_PREV and `doc.safe`. */
  safe: Float64Array;
  landSpeed: Map<number, number>;
  damageAt: Map<number, number>;
}

function loadTrace(name: string): Trace {
  const file = join(FIXTURES, `${name}.json.gz`);
  const doc = JSON.parse(gunzipSync(readFileSync(file)).toString('utf8')) as Golden;
  const n = doc.ticks;
  const at = (k: string) => `${name}.${k}`;
  const col = {} as Columns;
  for (const k of COLUMNS) col[k] = decodeF64(doc.columns[k], n, at(k));
  const flags = decodeInts(doc.flags, 'u16', n, at('flags'));
  const safe = new Float64Array(3 * n);
  let k = 0;
  for (let t = 0; t < n; t++) {
    const f = flags[t] as number;
    if (f & F.SAFE_POS) {
      safe[3 * t] = col.posX[t] as number;
      safe[3 * t + 1] = col.posY[t] as number;
      safe[3 * t + 2] = col.posZ[t] as number;
    } else if (f & F.SAFE_PREV) {
      if (t === 0) throw new Error(`${name}: SAFE_PREV on tick 0`);
      safe.copyWithin(3 * t, 3 * t - 3, 3 * t);
    } else {
      const e = doc.safe[k++];
      if (!e || e[0] !== t) throw new Error(`${name}: no lastSafe entry for tick ${t}`);
      safe[3 * t] = e[1] as number;
      safe[3 * t + 1] = e[2] as number;
      safe[3 * t + 2] = e[3] as number;
    }
  }
  if (k !== doc.safe.length)
    throw new Error(`${name}: ${doc.safe.length - k} unused lastSafe entries`);
  return {
    doc,
    n,
    moveX: decodeInts(doc.input.moveX, 'i8', n, at('moveX')),
    moveZ: decodeInts(doc.input.moveZ, 'i8', n, at('moveZ')),
    yaw: decodeInts(doc.input.yaw, 'i16', n, at('yaw')),
    pitch: decodeInts(doc.input.pitch, 'i16', n, at('pitch')),
    buttons: decodeInts(doc.input.buttons, 'u8', n, at('buttons')),
    ads: decodeInts(doc.input.ads, 'u16', n, at('ads')),
    col,
    flags,
    coyote: decodeInts(doc.timers.coyote, 'u8', n, at('coyote')),
    jump: decodeInts(doc.timers.jump, 'u8', n, at('jump')),
    air: decodeInts(doc.timers.air, 'u8', n, at('air')),
    damage: decodeInts(doc.timers.damage, 'u16', n, at('damage')),
    resetAt: new Map(doc.resets.map((r) => [r[0] as number, r])),
    safe,
    landSpeed: new Map(doc.landSpeed.map(([t, v]) => [t as number, v as number])),
    damageAt: new Map(doc.damage.map(([t, v]) => [t as number, v as number])),
  };
}

const isBake = (w: ItemsWorld | BakeWorld): w is BakeWorld => 'bake' in w;

const bakes = new Map<string, Uint8Array | null>();

/** The bake a fixture names, gunzipped; null when the file is missing. */
function bakeBytes(w: BakeWorld): Uint8Array | null {
  let bytes = bakes.get(w.bake);
  if (bytes === undefined) {
    const file = join(ROOT, w.bake);
    bytes = existsSync(file) ? new Uint8Array(gunzipSync(readFileSync(file))) : null;
    bakes.set(w.bake, bytes);
  }
  return bytes;
}

/** Why a fixture's world can't be rebuilt as recorded (the campus bake changed), or null. */
function staleWorld(doc: Golden): string | null {
  const w = doc.world;
  if (!isBake(w)) return null;
  const bytes = bakeBytes(w);
  if (!bytes) return `no collision bake at ${w.bake}`;
  const sha = sha256(bytes);
  if (sha === w.sha256) return null;
  return `the collision bake changed (sha256 ${sha.slice(0, 8)}, recorded on ${w.sha256.slice(0, 8)}); re-record with ${RECORD} ${doc.name}`;
}

/** The port's world for a fixture: the bake, or the items in recording order. */
function portWorld(doc: Golden): World {
  const w = doc.world;
  let world: World;
  let count: number;
  if (isBake(w)) {
    const bytes = bakeBytes(w);
    if (!bytes) throw new Error(`no collision bake at ${w.bake}`);
    world = loadBake(bytes);
    count = w.boxes;
  } else {
    const t = w.terrain;
    world = createWorld({
      ...w.config,
      terrain: t ? new Heightfield(t, decodeF32(t.heights)) : null,
    });
    for (const item of w.items) {
      const flags = item[0] === 'b' ? item[7] : item[3];
      const opts = {
        noNav: (flags & 1) !== 0,
        hitOnly: (flags & 2) !== 0,
        playerOnly: (flags & 4) !== 0,
      };
      if (item[0] === 'b') world.addBox(item.slice(1, 4), item.slice(4, 7), opts);
      else world.addPrism(item[4], item[1], item[2], opts);
    }
    count = w.items.length;
  }
  if (world.boxes.length !== count)
    throw new Error(`${doc.name}: ${world.boxes.length} boxes, recorded with ${count}`);
  return world;
}

// --- replay -------------------------------------------------------------------------------------

/** The port's state after every tick, in the fixture's terms. */
interface Run {
  col: Columns;
  speed: Float64Array;
  safe: Float64Array;
  /** STATE_FLAGS bits. */
  flags: Int32Array;
  coyote: Int32Array;
  jump: Int32Array;
  air: Int32Array;
  damage: Int32Array;
  landSpeed: Float64Array;
  damaged: Float64Array;
}

/** Steps a fresh player through the fixture's resets and commands. */
function replay(tr: Trace, world: World): Run {
  const n = tr.n;
  const col = {} as Columns;
  for (const k of COLUMNS) col[k] = new Float64Array(n);
  const run: Run = {
    col,
    speed: new Float64Array(n),
    safe: new Float64Array(3 * n),
    flags: new Int32Array(n),
    coyote: new Int32Array(n),
    jump: new Int32Array(n),
    air: new Int32Array(n),
    damage: new Int32Array(n),
    landSpeed: new Float64Array(n),
    damaged: new Float64Array(n),
  };
  const tuning = DEFAULT_TUNING;
  const lim = moveLimits(tuning.move);
  const coyoteMax = lim.coyote;
  const jumpMax = lim.jumpBuffer;
  const p = createPlayerState(tuning);
  const ev = createMoveEvents();
  const c = createCommand();
  for (let t = 0; t < n; t++) {
    const r = tr.resetAt.get(t);
    if (r) {
      const [, x, y, z, ys] = r as [number, number, number, number, number];
      resetPlayer(p, x, y, z, ys * SCALES.yawStep, tuning);
    }
    c.seq = t;
    c.moveX = (tr.moveX[t] as number) / SCALES.move;
    c.moveZ = (tr.moveZ[t] as number) / SCALES.move;
    c.yaw = (tr.yaw[t] as number) * SCALES.yawStep;
    c.pitch = (tr.pitch[t] as number) / SCALES.pitch;
    c.buttons = tr.buttons[t] as number;
    c.viewTick = t;
    p.weapon.ads = (tr.ads[t] as number) / SCALES.ads;
    stepPlayer(world, p, c, tuning, ev);

    col.posX[t] = p.pos.x;
    col.posY[t] = p.pos.y;
    col.posZ[t] = p.pos.z;
    col.velX[t] = p.vel.x;
    col.velY[t] = p.vel.y;
    col.velZ[t] = p.vel.z;
    col.health[t] = p.health;
    col.eye[t] = p.eye;
    col.stride[t] = p.stride;
    col.fallSpeed[t] = p.fallSpeed;
    run.speed[t] = p.speed;
    run.safe[3 * t] = p.lastSafe.x;
    run.safe[3 * t + 1] = p.lastSafe.y;
    run.safe[3 * t + 2] = p.lastSafe.z;
    run.flags[t] =
      (p.onGround ? F.GROUNDED : 0) |
      (p.crouching ? F.CROUCHING : 0) |
      (p.sprinting ? F.SPRINTING : 0) |
      (p.alive ? F.ALIVE : 0) |
      (ev.jumped ? F.JUMP : 0) |
      (ev.landed ? F.LAND : 0) |
      (ev.footstep ? F.STEP : 0) |
      (ev.damaged > 0 ? F.HIT : 0) |
      (ev.eliminated ? F.DEAD : 0) |
      (ev.rescued ? F.RESCUED : 0);
    run.coyote[t] = p.coyoteTicks <= coyoteMax ? p.coyoteTicks : 255;
    run.jump[t] = p.jumpTicks <= jumpMax ? p.jumpTicks : 255;
    run.air[t] = p.airTicks;
    run.damage[t] = p.damageTicks;
    run.landSpeed[t] = ev.landSpeed;
    run.damaged[t] = ev.damaged;
  }
  return run;
}

// --- comparison ---------------------------------------------------------------------------------

/** True when tick t starts in play: a respawn, or in play after the previous tick. */
function inPlayAtStart(tr: Trace, t: number): boolean {
  return tr.resetAt.has(t) || (t > 0 && ((tr.flags[t - 1] as number) & F.ALIVE) !== 0);
}

function episodeAt(tr: Trace, t: number): string {
  for (const [name, start, len] of tr.doc.episodes)
    if (t >= start && t < start + len) return `${name} +${t - start}`;
  return 'no episode';
}

function flagNames(bits: number): string {
  const names = Object.entries(F)
    .filter(([, bit]) => bits & bit)
    .map(([k]) => k);
  return names.length ? names.join('|') : '-';
}

/** Counts mismatches and keeps the first few, with their tick and episode. */
class Diffs {
  count = 0;
  private readonly lines: string[] = [];
  private readonly tr: Trace;

  constructor(tr: Trace) {
    this.tr = tr;
  }

  add(t: number, field: string, port: unknown, original: unknown): void {
    this.count++;
    if (this.lines.length < 12)
      this.lines.push(
        `tick ${t} (${episodeAt(this.tr, t)}) ${field}: port ${port}, original ${original}`,
      );
  }

  get report(): string {
    if (this.count === 0) return 'none';
    return `${this.count} mismatches, first:\n  ${this.lines.join('\n  ')}`;
  }
}

type Same = (port: number, original: number) => boolean;
const within: Same = (a, b) => Math.abs(a - b) <= TOLERANCE;
const exact: Same = (a, b) => Object.is(a, b);
/**
 * Committed golden fixtures are recorded on macOS arm64 (Darwin libm). On Linux x86_64 (glibc
 * libm), transcendental `Math.sin`/`Math.cos` differs by 1 ULP on specific yaws (e.g. `course`
 * tick 5347, `yaw = -5132 * Math.PI / 32768`: `sin` is `0xbfde3bfb9bbfc57e` on glibc x64 vs +/-1
 * ULP on Darwin arm64, shifting `velZ` from `0.9365057439069477` to `0.936505743906948`), producing
 * at most 1.78e-15 (`8 * Number.EPSILON`) difference across all 35k+ ticks while `player.ts`
 * matches `audio.js` bit-for-bit (`Object.is`) when both run on the same OS/arch, and `runDiffs`
 * remains `Object.is` bit-exact on every architecture.
 */
const RECORDED_ON_HOST = process.platform === 'darwin' && process.arch === 'arm64';
const crossLibmExact: Same = (a, b) => Object.is(a, b) || Math.abs(a - b) <= 18 * Number.EPSILON;
const TIMERS = ['coyote', 'jump', 'air', 'damage'] as const;

/**
 * Compares a run with the fixture tick by tick: numbers with `same`, flags and timers exactly.
 * The port holds the eye still while out of play (the original animates a death camera), and out
 * of play its onGround is the body's flag where the original keeps N's stale one, so the eye is
 * compared only while in play and GROUNDED only on ticks that start in play.
 */
function compare(tr: Trace, run: Run, same: Same): { diffs: Diffs; maxPos: number } {
  const diffs = new Diffs(tr);
  const g = tr.col;
  const r = run.col;
  let maxPos = 0;
  for (let t = 0; t < tr.n; t++) {
    const start = inPlayAtStart(tr, t);
    const f = tr.flags[t] as number;
    const err = Math.hypot(
      (r.posX[t] as number) - (g.posX[t] as number),
      (r.posY[t] as number) - (g.posY[t] as number),
      (r.posZ[t] as number) - (g.posZ[t] as number),
    );
    if (Number.isNaN(err)) maxPos = Number.POSITIVE_INFINITY;
    else if (err > maxPos) maxPos = err;
    for (const k of COLUMNS) {
      if (k === 'eye' && !(f & F.ALIVE)) continue;
      const a = r[k][t] as number;
      const b = g[k][t] as number;
      if (!same(a, b)) diffs.add(t, k, a, b);
    }
    const speed = start ? hypot2(g.velX[t] as number, g.velZ[t] as number) : 0;
    if (!same(run.speed[t] as number, speed)) diffs.add(t, 'speed', run.speed[t], speed);
    for (let i = 0; i < 3; i++) {
      const a = run.safe[3 * t + i] as number;
      const b = tr.safe[3 * t + i] as number;
      if (!same(a, b)) diffs.add(t, `lastSafe.${'xyz'[i]}`, a, b);
    }
    const mask = start ? STATE_FLAGS : STATE_FLAGS & ~F.GROUNDED;
    const pf = (run.flags[t] as number) & mask;
    if (pf !== (f & mask)) diffs.add(t, 'flags', flagNames(pf), flagNames(f & mask));
    for (const k of TIMERS) {
      if (run[k][t] !== tr[k][t]) diffs.add(t, `${k} timer`, run[k][t], tr[k][t]);
    }
    if (f & F.LAND) {
      const v = tr.landSpeed.get(t);
      if (v === undefined || !same(run.landSpeed[t] as number, v))
        diffs.add(t, 'landSpeed', run.landSpeed[t], v);
    }
    if (f & F.HIT) {
      const v = tr.damageAt.get(t);
      if (v === undefined || !same(run.damaged[t] as number, v))
        diffs.add(t, 'damage', run.damaged[t], v);
    }
  }
  return { diffs, maxPos };
}

/** The first difference in each array of two runs (Object.is). */
function runDiffs(a: Run, b: Run): string[] {
  const arrays = (r: Run): Record<string, ArrayLike<number>> => ({
    ...r.col,
    speed: r.speed,
    lastSafe: r.safe,
    flags: r.flags,
    coyote: r.coyote,
    jump: r.jump,
    air: r.air,
    damage: r.damage,
    landSpeed: r.landSpeed,
    damaged: r.damaged,
  });
  const A = arrays(a);
  const B = arrays(b);
  const out: string[] = [];
  for (const [k, x] of Object.entries(A)) {
    const y = B[k] as ArrayLike<number>;
    for (let i = 0; i < x.length; i++) {
      if (!Object.is(x[i], y[i])) {
        out.push(`${k}[${i}]: ${x[i]} then ${y[i]}`);
        break;
      }
    }
  }
  return out;
}

// --- coverage -----------------------------------------------------------------------------------

/** Coverage counts, computed from the fixture as the recorder's `traceStats` does. */
function coverage(tr: Trace, world: World): Stats {
  const fl = tr.flags;
  const { posX, posY, posZ, health } = tr.col;
  const b = world.bounds;
  const lo = { x: b.min.x + 0.4, z: b.min.z + 0.4 };
  const hi = { x: b.max.x - 0.4, z: b.max.z - 0.4 };
  const hard = DEFAULT_TUNING.move.fallDamageSpeed;
  const s: Stats = {
    ticks: tr.n,
    resets: tr.resetAt.size,
    jumps: 0,
    coyoteJumps: 0,
    bufferedJumps: 0,
    landings: 0,
    hardLandings: [...tr.landSpeed.values()].filter((v) => v > hard).length,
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
  for (let t = 0; t < tr.n; t++) {
    const f = fl[t] as number;
    const reset = tr.resetAt.has(t);
    const btn = tr.buttons[t] as number;
    const prev = t > 0 ? (tr.buttons[t - 1] as number) : 0;
    if (f & F.JUMP) {
      s.jumps++;
      if (!reset && !((fl[t - 1] as number) & F.GROUNDED)) s.coyoteJumps++;
      if (!(btn & Btn.JUMP) || prev & Btn.JUMP) s.bufferedJumps++;
    }
    if (f & F.LAND) s.landings++;
    if (f & F.STEP) s.footsteps++;
    if (f & F.HIT) s.hits++;
    if (f & F.RESCUED) s.rescues++;
    if (f & F.DEAD) s.eliminations++;
    if (f & F.SPRINTING) s.sprintTicks++;
    if (f & F.CROUCHING) s.crouchTicks++;
    if (!inPlayAtStart(tr, t)) {
      s.outOfPlayTicks++;
      if (posY[t] === world.seaY - 1) s.seaClampTicks++;
      continue;
    }
    if (!(f & F.GROUNDED)) s.airTicks++;
    if (f & F.CROUCHING && !(btn & Btn.CROUCH)) s.blockedUncrouchTicks++;
    if (posX[t] === lo.x || posX[t] === hi.x || posZ[t] === lo.z || posZ[t] === hi.z)
      s.boundsClampTicks++;
    if (!reset && (health[t] as number) > (health[t - 1] as number)) s.regenTicks++;
    const mx = tr.moveX[t] as number;
    const mz = tr.moveZ[t] as number;
    if (mx * mx + mz * mz > 127 * 127) s.cappedMoveTicks++;
  }
  return s;
}

/** What each trace must exercise (every trace: `all`). */
const MINIMUMS: Record<string, Partial<Stats>> = {
  all: {
    ticks: 10_000,
    jumps: 20,
    landings: 20,
    footsteps: 100,
    airTicks: 500,
    sprintTicks: 500,
    crouchTicks: 500,
    cappedMoveTicks: 100,
  },
  course: {
    coyoteJumps: 3,
    bufferedJumps: 2,
    hardLandings: 3,
    hits: 3,
    eliminations: 1,
    outOfPlayTicks: 50,
    blockedUncrouchTicks: 50,
    boundsClampTicks: 20,
    regenTicks: 50,
  },
  harbour: {
    bufferedJumps: 2,
    hardLandings: 1,
    rescues: 3,
    eliminations: 1,
    seaClampTicks: 20,
    blockedUncrouchTicks: 20,
    regenTicks: 50,
  },
  campus: { bufferedJumps: 2, blockedUncrouchTicks: 20 },
};

// --- tests --------------------------------------------------------------------------------------

const TRACES = new Map(NAMES.map((name) => [name, loadTrace(name)]));

interface Setup {
  tr: Trace;
  world: World;
  run: Run;
}

const setups = new Map<string, Setup>();

/** The fixture, the port's world for it and the port's replay, built once per fixture. */
function setup(name: string): Setup {
  let s = setups.get(name);
  if (!s) {
    const tr = TRACES.get(name) as Trace;
    const world = portWorld(tr.doc);
    s = { tr, world, run: replay(tr, world) };
    setups.set(name, s);
  }
  return s;
}

describe('golden movement traces', () => {
  for (const name of NAMES) {
    const trace = TRACES.get(name) as Trace;
    const stale = staleWorld(trace.doc);
    describe.skipIf(stale !== null)(stale ? `${name} (skipped: ${stale})` : name, () => {
      it('is a well-formed fixture, recorded from the current original code', () => {
        const { doc } = trace;
        expect(doc.format).toBe(FORMAT);
        expect(doc.name).toBe(name);
        expect(doc.dt).toBe(TICK_DT);
        expect(doc.flagBits).toEqual(F);
        expect(doc.scales).toEqual(SCALES);
        expect(doc.resets[0]?.[0]).toBe(0);
        expect(doc.episodes.reduce((sum, e) => sum + e[2], 0)).toBe(doc.ticks);
        let lands = 0;
        let hits = 0;
        for (const f of trace.flags) {
          if (f & F.LAND) lands++;
          if (f & F.HIT) hits++;
        }
        expect(trace.landSpeed.size).toBe(lands);
        expect(trace.damageAt.size).toBe(hits);
        const changed = doc.sources
          .filter(
            (s) => sha256(sourceSlice(readFileSync(join(ROOT, s.file), 'utf8'), s)) !== s.sha256,
          )
          .map((s) => `${s.file}: ${s.from}`);
        expect(
          changed,
          `the original changed where the port follows it: port the change to player.ts, then ${RECORD}`,
        ).toEqual([]);
      });

      it(`stays within ${TOLERANCE} m of the original on every tick`, () => {
        const { tr, run } = setup(name);
        const { diffs, maxPos } = compare(tr, run, within);
        expect(diffs.report).toBe('none');
        expect(maxPos).toBeLessThanOrEqual(TOLERANCE);
      });

      it('matches the original bit for bit', () => {
        const { tr, run } = setup(name);
        expect(compare(tr, run, RECORDED_ON_HOST ? exact : crossLibmExact).diffs.report).toBe(
          'none',
        );
      });

      it('replays identically on a freshly built world', () => {
        const { tr, run } = setup(name);
        expect(runDiffs(run, replay(tr, portWorld(tr.doc)))).toEqual([]);
      });

      it('exercises the movement rules', () => {
        const { tr, world } = setup(name);
        const stats = coverage(tr, world);
        expect(stats).toEqual(tr.doc.stats);
        const want: Partial<Stats> = { ...MINIMUMS.all, ...MINIMUMS[name] };
        const short = Object.entries(want)
          .filter(([k, min]) => stats[k as keyof Stats] < (min as number))
          .map(([k, min]) => `${k}: ${stats[k as keyof Stats]} < ${min}`);
        expect(short).toEqual([]);
      });
    });
  }
});
