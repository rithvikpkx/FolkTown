/**
 * What saving the rooms costs with 8 full rooms: the autosave's parts (statefile.ts), timed one by
 * one, then `startAutosave` itself on a fake clock with real writes. 8 rooms of 16 people with the
 * longest names play 5 s on the real campus bake (the synthetic bake if the campus isn't checked
 * out) before the first save, and one tick of play runs before each timed save, as on the server.
 * It prints one block and asserts only loose bounds, so a slow machine can't fail it.
 *
 * macOS's fsync is F_FULLFSYNC, which waits for the drive to empty its cache: the write times here
 * overstate Linux's.
 */
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { arch, cpus, platform, tmpdir } from 'node:os';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import {
  createWireCommand,
  type JoinRequest,
  MAX_PLAYERS,
  type MatchMode,
  NAME_MAX_LENGTH,
  quantizeCommand,
  type WireCommand,
} from '@folktown/shared/net';
import { Btn, createMatchRules, type PlayerState, TICK_RATE } from '@folktown/sim/saltline';
import { describe, expect, it } from 'vitest';
import { fillBots } from '../src/bots.ts';
import { SAVED_ROOMS_FORMAT, type SavedRoom, type SavedRooms } from '../src/contracts.ts';
import { silentLogger } from '../src/log.ts';
import { createRoomFactory, type Room } from '../src/room.ts';
import { Rooms, type Session } from '../src/rooms.ts';
import {
  AUTOSAVE_CHECK_MS,
  DEFAULT_STATE_SAVE_MS,
  parseSavedRooms,
  seatKey,
  startAutosave,
  stateFileText,
  writeStateFile,
  writeStateFileAsync,
} from '../src/statefile.ts';
import type { TickerClock } from '../src/ticker.ts';
import { buildCollisionWorld, type LoadedWorld, loadCollisionWorld } from '../src/world.ts';
import { NullLink } from './helpers/fake-link.ts';
import { makeSyntheticBake } from './helpers/synthetic-bake.ts';

const ROOMS = 8;
/** Play before the first save: 5 s. */
const PLAY_TICKS = 5 * TICK_RATE;
/** Timed runs of each main-thread part, and of each kind of write. */
const MAIN_RUNS = 200;
const WRITE_RUNS = 30;
/** Checks the autosave makes on the fake clock: 20 writes at the default interval. */
const AUTOSAVE_CHECKS = 20 * (DEFAULT_STATE_SAVE_MS / AUTOSAVE_CHECK_MS);
/** Ticks between two writes (300 at 60 Hz) and between two checks (60). */
const TICKS_PER_SAVE = (DEFAULT_STATE_SAVE_MS * TICK_RATE) / 1000;
const TICKS_PER_CHECK = (AUTOSAVE_CHECK_MS * TICK_RATE) / 1000;
/** A version as build.mjs makes them. */
const VERSION = 'a9182883-dirty';
/** The largest values the file allows (statefile.ts's checks). */
const MAX_U16 = 0xffff;
const MAX_U32 = 0xffff_ffff;
const MAX_TICKS_LEFT = 24 * 60 * 60 * TICK_RATE;

const CAMPUS_DIR = fileURLToPath(new URL('../../saltline/public/campus/hifi/', import.meta.url));

/** Live at once, with no score limit: 5 s of play leaves eliminations and scores to save. */
const RULES = Object.freeze({
  ...createMatchRules(),
  warmup: 0,
  protection: 0,
  respawnDelay: 1,
  ffaScoreLimit: 65_535,
  tdmScoreLimit: 65_535,
});

function loadWorld(): { world: LoadedWorld; which: string } {
  if (existsSync(`${CAMPUS_DIR}collision.bin.gz`)) {
    return { world: loadCollisionWorld(CAMPUS_DIR), which: 'real campus bake' };
  }
  const bake = makeSyntheticBake();
  return {
    world: buildCollisionWorld(bake.gz, bake.metaText),
    which: 'synthetic bake (no campus bake checked out)',
  };
}

interface Person {
  readonly session: Session;
  readonly room: Room;
  readonly slot: number;
  seq: number;
}

/** A clock the test moves on: Rooms' monotonic milliseconds. */
interface Clock {
  now: number;
}

/**
 * 8 full rooms. The first person in each creates it, public or private, tdm or ffa (two rooms of
 * each), and the other 15 join by its code. Every NullLink has the one address, so the limits on
 * rooms per address are raised.
 */
function fillRooms(world: LoadedWorld, clock: Clock): { rooms: Rooms; people: Person[] } {
  const rooms = new Rooms({
    factory: createRoomFactory({ world, fillBots, rules: RULES }),
    log: silentLogger,
    maxRooms: ROOMS,
    maxRoomsPerIp: ROOMS,
    maxPrivateRoomsPerIp: ROOMS,
    publicRoomReserve: 0,
    botFill: MAX_PLAYERS,
    now: () => clock.now,
  });
  const people: Person[] = [];
  for (let r = 0; r < ROOMS; r++) {
    const mode: MatchMode = r % 4 < 2 ? 'tdm' : 'ffa';
    let code: string | null = null;
    for (let i = 0; i < MAX_PLAYERS; i++) {
      const join: JoinRequest =
        code === null ? { kind: 'create', private: r % 2 === 1, mode } : { kind: 'room', code };
      // NAME_MAX_LENGTH characters: `Boilermaker 0042`.
      const name = `Boilermaker ${String(r * MAX_PLAYERS + i).padStart(4, '0')}`;
      const result = rooms.join(new NullLink(), { join, resume: null, name });
      if (!result.ok) throw new Error(`room ${r + 1}, person ${i + 1}: ${result.reason}`);
      const { session } = result;
      code = session.room.code;
      people.push({ session, room: session.room as Room, slot: session.slot, seq: 0 });
    }
  }
  return { rooms, people };
}

function aimAt(p: Readonly<PlayerState>, target: { x: number; y: number; z: number }) {
  const dx = target.x - p.pos.x;
  const dy = target.y - (p.pos.y + p.eye);
  const dz = target.z - p.pos.z;
  return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
}

const batch: WireCommand[] = [createWireCommand()];

/**
 * One command, as room.test.ts's cost test sends them: close in on the nearest opponent, strafe,
 * and attack it in bursts.
 */
function sendCommand(person: Person): void {
  const { room, slot } = person;
  const p = room.player(slot);
  if (p === null) return;
  const team = room.team(slot);
  let best: Readonly<PlayerState> | null = null;
  let bestD = Number.POSITIVE_INFINITY;
  for (let j = 0; j < MAX_PLAYERS; j++) {
    const q = room.player(j);
    if (j === slot || q === null || !room.inPlay(j)) continue;
    if (team !== null && room.team(j) === team) continue;
    const d = Math.hypot(q.pos.x - p.pos.x, q.pos.z - p.pos.z);
    if (d < bestD) {
      bestD = d;
      best = q;
    }
  }
  const t = person.seq + slot * 37;
  const c = batch[0] as WireCommand;
  c.seq = ++person.seq;
  c.moveZ = bestD > 15 ? 1 : 0;
  c.moveX = bestD > 15 ? 0 : Math.sin(t / 50);
  c.yaw = p.yaw;
  c.pitch = 0;
  c.buttons = t % 120 < 60 ? Btn.ADS : 0;
  if (best !== null) {
    const aim = aimAt(p, { x: best.pos.x, y: best.pos.y + 0.9, z: best.pos.z });
    c.yaw = aim.yaw;
    c.pitch = aim.pitch;
    if (t % 50 < 40) c.buttons |= Btn.ATTACK;
  }
  c.viewTick = room.tick;
  quantizeCommand(c);
  person.session.commands(batch, 1);
}

/** One server tick: everyone's command, then every room's step. */
function tick(rooms: Rooms, people: readonly Person[], clock: Clock): void {
  for (const person of people) sendCommand(person);
  clock.now += 1000 / TICK_RATE;
  rooms.step();
}

function fileOf(rooms: readonly SavedRoom[], world: LoadedWorld): SavedRooms {
  return {
    format: SAVED_ROOMS_FORMAT,
    version: VERSION,
    world: world.hash,
    savedAt: Date.now(),
    rooms,
  };
}

/** A name of NAME_MAX_LENGTH 4-byte characters (CJK Extension B): the most UTF-8 a name takes. */
function wideName(n: number): string {
  let name = '';
  for (let k = 0; k < NAME_MAX_LENGTH; k++) {
    name += String.fromCodePoint(0x2_0000 + n * NAME_MAX_LENGTH + k);
  }
  return name;
}

/** `rooms` as long as their file can get: the widest names, every number at its largest. */
function longest(rooms: readonly SavedRoom[]): SavedRoom[] {
  let n = 0;
  return rooms.map((room) => ({
    ...room,
    isPrivate: false,
    seed: MAX_U32,
    tick: MAX_U32,
    match: {
      ...room.match,
      phase: 'scoreboard',
      ticksLeft: MAX_TICKS_LEFT,
      matchIndex: MAX_U32,
      teamScores: [MAX_U16, MAX_U16],
      winner: -1,
    },
    seats: room.seats.map((seat) => ({
      ...seat,
      name: wideName(n++),
      eliminations: MAX_U16,
      timesEliminated: MAX_U16,
    })),
  }));
}

/** Timers that run only when the test moves the clock on. */
class FakeTimers implements TickerClock {
  private time = 0;
  private nextId = 1;
  private readonly timers = new Map<number, { at: number; fn: () => void }>();

  now(): number {
    return this.time;
  }

  setTimeout(fn: () => void, ms: number): unknown {
    const id = this.nextId++;
    this.timers.set(id, { at: this.time + ms, fn });
    return id;
  }

  clearTimeout(handle: unknown): void {
    this.timers.delete(handle as number);
  }

  /** Moves on by `ms`, running the timers that fall due in order; returns how long each ran. */
  advance(ms: number): number[] {
    const end = this.time + ms;
    const ran: number[] = [];
    for (;;) {
      let id = -1;
      let at = Number.POSITIVE_INFINITY;
      for (const [k, timer] of this.timers) {
        if (timer.at <= end && timer.at < at) {
          id = k;
          at = timer.at;
        }
      }
      const timer = this.timers.get(id);
      if (timer === undefined) break;
      this.timers.delete(id);
      this.time = at;
      const t0 = performance.now();
      timer.fn();
      ran.push(performance.now() - t0);
    }
    this.time = end;
    return ran;
  }
}

interface Spread {
  mean: number;
  p50: number;
  p95: number;
  p99: number;
  max: number;
}

function spread(samples: readonly number[]): Spread {
  const s = [...samples].sort((x, y) => x - y);
  const at = (q: number) => s[Math.min(s.length - 1, Math.floor(q * s.length))] as number;
  const mean = s.reduce((sum, x) => sum + x, 0) / s.length;
  return { mean, p50: at(0.5), p95: at(0.95), p99: at(0.99), max: s[s.length - 1] as number };
}

function sum(samples: readonly number[]): number {
  return samples.reduce((total, x) => total + x, 0);
}

function row(label: string, samples: readonly number[]): string {
  const s = spread(samples);
  const cells = [s.mean, s.p50, s.p95, s.p99, s.max].map((x) => x.toFixed(3).padStart(9));
  return `  ${label.padEnd(54)}${cells.join('')}`;
}

function us(ms: number): string {
  return `${(ms * 1000).toFixed(2)} µs`;
}

function nextTurn(): Promise<void> {
  return new Promise((resolve) => setImmediate(resolve));
}

describe('State file: cost', () => {
  it('saves 8 full rooms in a sliver of a tick', async () => {
    const started = performance.now();
    const { world, which } = loadWorld();
    const loadMs = performance.now() - started;
    const clock: Clock = { now: 0 };
    const { rooms, people } = fillRooms(world, clock);
    for (let t = 0; t < PLAY_TICKS; t++) tick(rooms, people, clock);
    const setupMs = performance.now() - started;

    // The very first save, before anything is warm.
    let t0 = performance.now();
    let saved = rooms.save({ periodic: true });
    let lastKey = seatKey(saved);
    let text = stateFileText(fileOf(saved, world));
    const coldMs = performance.now() - t0;

    // a, b, c: the autosave's main-thread parts, each after one tick of play.
    const save: number[] = [];
    const drainSave: number[] = [];
    const key: number[] = [];
    const toText: number[] = [];
    const mainPerSave: number[] = [];
    let unchanged = 0;
    for (let i = 0; i < MAIN_RUNS; i++) {
      tick(rooms, people, clock);
      t0 = performance.now();
      saved = rooms.save({ periodic: true });
      const t1 = performance.now();
      const k = seatKey(saved);
      if (k === lastKey) unchanged++;
      lastKey = k;
      const t2 = performance.now();
      text = stateFileText(fileOf(saved, world));
      const t3 = performance.now();
      rooms.save();
      drainSave.push(performance.now() - t3);
      save.push(t1 - t0);
      key.push(t2 - t1);
      toText.push(t3 - t2);
      mainPerSave.push(t3 - t0);
    }
    const state = fileOf(saved, world);
    text = stateFileText(state);
    const seats = saved.reduce((n, r) => n + r.seats.length, 0);
    const eliminations = saved.reduce(
      (n, r) => n + r.seats.reduce((m, s) => m + s.timesEliminated, 0),
      0,
    );

    // The largest file 8 full rooms can make, for the size bound.
    const big = fileOf(longest(saved), world);
    const bigText: number[] = [];
    let bigFile = '';
    for (let i = 0; i < MAIN_RUNS; i++) {
      t0 = performance.now();
      bigFile = stateFileText(big);
      bigText.push(performance.now() - t0);
    }

    const dir = mkdtempSync(join(tmpdir(), 'folktown-statefile-cost-'));
    try {
      const file = join(dir, 'rooms-state.json');
      // d, e: the drain's write and the autosave's, taking turns.
      const syncWrite: number[] = [];
      const asyncWall: number[] = [];
      const asyncFirst: number[] = [];
      const asyncMain: number[] = [];
      for (let i = 0; i < WRITE_RUNS; i++) {
        t0 = performance.now();
        writeStateFile(file, state);
        syncWrite.push(performance.now() - t0);
        const elu = performance.eventLoopUtilization();
        t0 = performance.now();
        const pending = writeStateFileAsync(file, text);
        asyncFirst.push(performance.now() - t0);
        await pending;
        asyncWall.push(performance.now() - t0);
        // The main thread's time over the whole write: the event loop's active time.
        asyncMain.push(performance.eventLoopUtilization(elu).active);
      }
      const bytes = statSync(file).size;
      const parsed = parseSavedRooms(readFileSync(file, 'utf8'), {
        now: Date.now(),
        world: world.hash,
      });

      const bigPath = join(dir, 'largest.json');
      writeStateFile(bigPath, big);
      const bigBytes = statSync(bigPath).size;
      const bigParsed = parseSavedRooms(readFileSync(bigPath, 'utf8'), {
        now: Date.now(),
        world: world.hash,
      });

      // The autosave itself, as main.ts starts it, on a fake clock: one tick of play, then a check.
      const timers = new FakeTimers();
      const writes: Promise<void>[] = [];
      const autosave = startAutosave({
        file: join(dir, 'autosave.json'),
        save: (periodic) => rooms.save({ periodic }),
        world: world.hash,
        version: VERSION,
        intervalMs: DEFAULT_STATE_SAVE_MS,
        logMs: 0,
        log: silentLogger,
        clock: timers,
        write: (path, body) => {
          const write = writeStateFileAsync(path, body);
          writes.push(write);
          return write;
        },
      });
      const quietChecks: number[] = [];
      const writeChecks: number[] = [];
      const afterHandoff: number[] = [];
      for (let i = 0; i < AUTOSAVE_CHECKS; i++) {
        tick(rooms, people, clock);
        const ran = timers.advance(AUTOSAVE_CHECK_MS);
        const write = writes.pop();
        if (write === undefined) {
          quietChecks.push(...ran);
          continue;
        }
        writeChecks.push(...ran);
        const elu = performance.eventLoopUtilization();
        await write;
        await nextTurn(); // the autosave's own then and finally
        afterHandoff.push(performance.eventLoopUtilization(elu).active);
      }
      await autosave.stop();
      const stats = autosave.stats();

      // Per tick at 60 Hz: a check (a + b) every TICKS_PER_CHECK ticks, and every TICKS_PER_SAVE
      // ticks one of them also makes the text (c) and hands it to the write (e's main thread).
      const mean = (samples: readonly number[]) => spread(samples).mean;
      const checkPerTick = (mean(save) + mean(key)) / TICKS_PER_CHECK;
      const writePerTick = (mean(toText) + mean(asyncMain)) / TICKS_PER_SAVE;
      const autosaveMs = sum(quietChecks) + sum(writeChecks) + sum(afterHandoff);
      const autosaveTicks = AUTOSAVE_CHECKS * TICKS_PER_CHECK;
      // The longest the main thread is held at once: a save (the first, cold, or a later one) and
      // the write's start. The write's later turns are each far shorter.
      const stall = Math.max(coldMs, ...mainPerSave) + Math.max(...asyncFirst);
      const wallMs = performance.now() - started;

      const cpu = cpus()[0]?.model ?? 'unknown CPU';
      const head = `${'ms'.padEnd(54)}${['mean', 'p50', 'p95', 'p99', 'max']
        .map((h) => h.padStart(9))
        .join('')}`;
      console.log(
        [
          `State file cost: ${ROOMS} full rooms (${seats} people, ${NAME_MAX_LENGTH}-character ` +
            `names), ${which}, after ${PLAY_TICKS / TICK_RATE} s of play ` +
            `(${eliminations} eliminations)`,
          `  ${platform()} ${arch()}, ${cpu}, Node ${process.version}; world load ` +
            `${(loadMs / 1000).toFixed(2)} s, setup ${(setupMs / 1000).toFixed(2)} s`,
          `  file: ${bytes} bytes (${text.length} characters of JSON with its newline); the ` +
            `largest ${ROOMS} full rooms can make (every name ${NAME_MAX_LENGTH} 4-byte ` +
            `characters, every number at its maximum): ${bigBytes} bytes`,
          `  ${head}`,
          row(`a. rooms.save({ periodic: true })`, save),
          row(`   rooms.save() (the drain's; runs right after a)`, drainSave),
          row(`b. seat key (seatKey and the compare)`, key),
          row(`c. stateFileText`, toText),
          row(`a+b+c: main thread per save`, mainPerSave),
          row(`   stateFileText of the largest file`, bigText),
          row(`d. writeStateFile (sync: all on the main thread)`, syncWrite),
          row(`e. writeStateFileAsync, wall`, asyncWall),
          row(`   its main thread until its first await`, asyncFirst),
          row(`   its main thread over the whole write (loop active)`, asyncMain),
          `  first save of the process (a+b+c, cold): ${coldMs.toFixed(3)} ms`,
          `  per tick at ${TICK_RATE} Hz, a check every ${AUTOSAVE_CHECK_MS / 1000} s and a write ` +
            `every ${DEFAULT_STATE_SAVE_MS / 1000} s: check (a+b)/${TICKS_PER_CHECK} = ` +
            `${us(checkPerTick)}, write (c + e's main thread)/${TICKS_PER_SAVE} = ` +
            `${us(writePerTick)}, together ${us(checkPerTick + writePerTick)} of the ` +
            `${(1000 / TICK_RATE).toFixed(1)} ms tick`,
          `  largest single main-thread stall: ${stall.toFixed(3)} ms (the longest a+b+c, cold ` +
            `first save included, plus max e until its first await)`,
          `  startAutosave on a fake clock, real writes: ${AUTOSAVE_CHECKS} checks, ` +
            `${stats.saves} writes, ${stats.failures} failed`,
          row(`   a check that doesn't write`, quietChecks),
          row(`   a check that writes, until it hands the text off`, writeChecks),
          row(`   the write's main thread after the handoff`, afterHandoff),
          `   per tick: ${us(autosaveMs / autosaveTicks)} (its main-thread time over ` +
            `${autosaveTicks} ticks)`,
          `  macOS fsync is F_FULLFSYNC (it waits for the drive's cache), so d and e overstate ` +
            `Linux. Test wall time ${(wallMs / 1000).toFixed(2)} s.`,
        ].join('\n'),
      );

      expect(seats).toBe(ROOMS * MAX_PLAYERS);
      expect(unchanged).toBe(MAIN_RUNS);
      expect(text.length).toBe(Buffer.byteLength(text));
      expect(bytes).toBe(text.length);
      expect(bytes).toBeLessThan(64 * 1024);
      expect(bigBytes).toBe(Buffer.byteLength(bigFile));
      expect(bigBytes).toBeLessThan(64 * 1024);
      if (!parsed.ok) throw new Error(`the written file was refused: ${parsed.reason}`);
      if (!bigParsed.ok) throw new Error(`the largest file was refused: ${bigParsed.reason}`);
      expect(parsed.state.rooms).toHaveLength(ROOMS);
      expect(parsed.state.rooms.reduce((n, r) => n + r.seats.length, 0)).toBe(seats);
      expect(parsed.state).toEqual(state);
      expect(bigParsed.state).toEqual(big);
      expect(stats.saves).toBe(AUTOSAVE_CHECKS / (DEFAULT_STATE_SAVE_MS / AUTOSAVE_CHECK_MS));
      expect(stats.failures).toBe(0);
      expect(spread(mainPerSave).p50).toBeLessThan(20);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
