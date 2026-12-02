#!/usr/bin/env node
/**
 * Server tick bench (M8 prep): runs rooms of 16 seats in this process, through the server's own
 * `Rooms` registry and `Ticker`, with fake people who move, aim and attack and bots in the other
 * seats, and reports the server tick cost against the PLAN's budgets.
 *
 * Usage: node tools/net/bench-server.mjs [options]
 *
 *   --rooms N        rooms, default 4
 *   --people N       people per room, 1 to 16, default 8; bots fill the other seats (botFill 16)
 *   --minutes M      simulated minutes measured, default 5, after the warm-up
 *   --warmup-s S     simulated seconds run first and left out of the stats (JIT), default 5
 *   --mode M         tdm (default) or ffa
 *   --rules R        live (default): no warm-up phase and no score limit, so everyone fights for
 *                    the whole run. default: the real rules, with warm-up, scoreboard and arenas.
 *   --rewind-ms MS   how far behind the server each person draws the others, default 160. It sets
 *                    their commands' viewTick, so every attack is checked against rewound targets.
 *   --seed N         default 1. Room codes, room seeds and tokens follow it, so runs repeat.
 *   --realtime       tick on the system clock in real time instead of skipping idle time
 *   --json           print the results as one JSON object
 *
 * Method. The ticker runs on a clock that skips idle time: when a tick ends, the clock jumps to the
 * next tick's due time. So 5 simulated minutes take seconds, each tick's cost is real, and a tick
 * is late only when the ticks before it overran (or the garbage collector paused). The fake
 * people's commands are made while the clock is stopped, as the real server reads socket messages
 * between ticks, and reach the rooms through `Session.commands`, as connection.ts delivers them.
 * Each person aims at where the others were at its viewTick, so attacks land and players are
 * eliminated and respawn.
 *
 * Counted: all of `Rooms.step()`, which is what the server's ticker runs and /metrics times. That
 * is each room's step (commands, movement, attacks against rewound targets, the match, bots and
 * their nav, snapshot encoding), the copy connection.ts makes of each frame, and the registry's
 * timers. Not counted: socket sends (ws framing and the write), command decoding and rate limits,
 * and, unless --realtime, timer jitter. tools/net/soak.mjs measures those on a real server through
 * /metrics.
 *
 * Budgets (PLAN, performance budgets): server tick avg ≤ 1 ms and p99 ≤ 4 ms, late ticks
 * < 0.1 %, 4 full rooms < 200 MB, ≤ 15 KB/s down per player. The tick budget is checked against
 * the whole server tick (every room), the stricter reading. Exits 0 when every budget is met,
 * 1 when one is missed or a room failed, 2 for bad arguments.
 *
 * Profile: node --cpu-prof --cpu-prof-dir=DIR tools/net/bench-server.mjs [options]
 */
import { Buffer } from 'node:buffer';
import { cpus } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { PerformanceObserver, constants as perf, performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import v8 from 'node:v8';
import vm from 'node:vm';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const HIFI_DIR = join(ROOT, 'packages/saltline/public/campus/hifi');
const HZ = 60;
const SEATS = 16;
/** Ticks of position history kept for aiming at rewound targets (lag comp allows 21). */
const HISTORY = 32;
/** People attack the nearest opponent within this range (m) and close in beyond `CLOSE_M`. */
const ENGAGE_M = 80;
const CLOSE_M = 15;
/** People aim this far below the target's eyes (m): the chest, standing or crouched. */
const CHEST_BELOW_EYE = 0.5;

const BUDGET = { tickAvgMs: 1, tickP99Ms: 4, latePct: 0.1, rssMb: 200, downKBps: 15 };

// ---------------------------------------------------------------------------------------------
// Arguments

const USAGE =
  'usage: node tools/net/bench-server.mjs [--rooms N] [--people N] [--minutes M] [--warmup-s S]\n' +
  '       [--mode tdm|ffa] [--rules live|default] [--rewind-ms MS] [--seed N] [--realtime]\n' +
  '       [--json]   (every option is in the header of tools/net/bench-server.mjs)';

function usageError(msg) {
  console.error(`bench-server: ${msg}\n${USAGE}`);
  process.exit(2);
}

function parseOptions() {
  try {
    return parseArgs({
      options: {
        rooms: { type: 'string', default: '4' },
        people: { type: 'string', default: '8' },
        minutes: { type: 'string', default: '5' },
        'warmup-s': { type: 'string', default: '5' },
        mode: { type: 'string', default: 'tdm' },
        rules: { type: 'string', default: 'live' },
        'rewind-ms': { type: 'string', default: '160' },
        seed: { type: 'string', default: '1' },
        realtime: { type: 'boolean', default: false },
        json: { type: 'boolean', default: false },
        help: { type: 'boolean', short: 'h', default: false },
      },
    }).values;
  } catch (err) {
    usageError(err.message);
  }
}

const opt = parseOptions();
if (opt.help) {
  console.log(USAGE);
  process.exit(0);
}

function numberArg(name, min, max, integer = false) {
  const raw = opt[name];
  const v = Number(raw);
  if (!Number.isFinite(v) || v < min || v > max || (integer && !Number.isInteger(v))) {
    usageError(
      `--${name} must be ${integer ? 'an integer ' : ''}from ${min} to ${max}, got ${raw}`,
    );
  }
  return v;
}

const ROOMS = numberArg('rooms', 1, 64, true);
const PEOPLE = numberArg('people', 1, SEATS, true);
const MINUTES = numberArg('minutes', 0.01, 600);
const WARMUP_S = numberArg('warmup-s', 0, 600);
const REWIND_MS = numberArg('rewind-ms', 0, 350);
const SEED = numberArg('seed', 0, 0xffff_ffff, true);
const MODE = opt.mode;
if (MODE !== 'tdm' && MODE !== 'ffa') usageError(`--mode must be tdm or ffa, got ${MODE}`);
if (opt.rules !== 'live' && opt.rules !== 'default') {
  usageError(`--rules must be live or default, got ${opt.rules}`);
}
const REALTIME = opt.realtime;

const WARM_TICKS = Math.round(WARMUP_S * HZ);
const MEASURE_TICKS = Math.max(1, Math.round(MINUTES * 60 * HZ));
const TOTAL_TICKS = WARM_TICKS + MEASURE_TICKS;

// ---------------------------------------------------------------------------------------------
// Memory and GC, before the server modules load

const memStart = process.memoryUsage();
const forceGc = exposeGc();

/** A `gc()` to measure memory after a full collection, or null if V8 won't expose it. */
function exposeGc() {
  if (typeof globalThis.gc === 'function') return globalThis.gc;
  try {
    v8.setFlagsFromString('--expose-gc');
    return vm.runInNewContext('gc');
  } catch {
    return null;
  }
}

const { Rooms } = await import('../../packages/server/src/rooms.ts');
const { createRoomFactory } = await import('../../packages/server/src/room.ts');
const { fillBots } = await import('../../packages/server/src/bots.ts');
const { loadCollisionWorld } = await import('../../packages/server/src/world.ts');
const { systemClock, Ticker } = await import('../../packages/server/src/ticker.ts');
const { createWireCommand, encodeServerMessage, quantizeCommand } = await import(
  '../../packages/shared/src/net/index.ts'
);
const { Btn, createMatchRules, DEFAULT_MATCH_RULES } = await import(
  '../../packages/sim/src/saltline/index.ts'
);

const loadStarted = performance.now();
const world = loadCollisionWorld(HIFI_DIR);
const loadMs = performance.now() - loadStarted;
forceGc?.();
const memLoaded = process.memoryUsage();

// ---------------------------------------------------------------------------------------------
// Clock

/**
 * A `TickerClock` that skips idle time. `runNext` runs the earliest timer, first moving the clock
 * forward to its due time; `pause`/`resume` stop the clock around work that isn't the server's.
 */
class SkipClock {
  offset = 0;
  pausedAt = -1;
  timers = [];

  now() {
    return (this.pausedAt >= 0 ? this.pausedAt : performance.now()) + this.offset;
  }

  setTimeout(fn, ms) {
    const timer = { at: this.now() + Math.max(0, ms), fn };
    this.timers.push(timer);
    return timer;
  }

  clearTimeout(handle) {
    const i = this.timers.indexOf(handle);
    if (i >= 0) this.timers.splice(i, 1);
  }

  pause() {
    this.pausedAt = performance.now();
  }

  resume() {
    this.offset -= performance.now() - this.pausedAt;
    this.pausedAt = -1;
  }

  runNext() {
    if (this.timers.length === 0) return false;
    let k = 0;
    for (let i = 1; i < this.timers.length; i++) {
      if (this.timers[i].at < this.timers[k].at) k = i;
    }
    const [timer] = this.timers.splice(k, 1);
    const ahead = timer.at - this.now();
    if (ahead > 0) this.offset += ahead;
    timer.fn();
    return true;
  }
}

const clock = REALTIME ? systemClock : new SkipClock();
const pausable = REALTIME ? null : clock;

// ---------------------------------------------------------------------------------------------
// Links and logging

let nextLinkId = 1;

/** A `ClientLink` that counts what it is sent, after the copy connection.ts makes for ws. */
class BenchLink {
  id = nextLinkId++;
  address = '127.0.0.1';
  open = true;
  bufferedAmount = 0;
  binaryFrames = 0;
  binaryBytes = 0;
  binaryMax = 0;
  textFrames = 0;
  textBytes = 0;

  sendBinary(bytes) {
    if (!this.open) return;
    const copy = Buffer.from(bytes);
    this.binaryFrames++;
    this.binaryBytes += copy.byteLength;
    if (copy.byteLength > this.binaryMax) this.binaryMax = copy.byteLength;
  }

  sendJson(message) {
    this.sendText(encodeServerMessage(message));
  }

  sendText(text) {
    if (!this.open) return;
    this.textFrames++;
    this.textBytes += Buffer.byteLength(text);
  }

  close() {
    this.open = false;
  }

  resetCounts() {
    this.binaryFrames = 0;
    this.binaryBytes = 0;
    this.binaryMax = 0;
    this.textFrames = 0;
    this.textBytes = 0;
  }
}

const logged = { warn: [], error: [] };
const log = {
  info() {},
  warn: (msg) => logged.warn.push(msg),
  error: (msg) => logged.error.push(msg),
};

/** mulberry32: a small seeded generator for room codes, seeds and tokens. */
function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 0x1_0000_0000;
  };
}

// ---------------------------------------------------------------------------------------------
// Rooms

const runSeconds = Math.ceil(TOTAL_TICKS / HZ);
const rules =
  opt.rules === 'live'
    ? Object.freeze({
        ...createMatchRules(),
        warmup: 0,
        ffaScoreLimit: 65_535,
        tdmScoreLimit: 65_535,
        timeLimit: Math.max(600, runSeconds + 60),
      })
    : DEFAULT_MATCH_RULES;

/** Each room's step time, [tick * ROOMS + room], and the whole server tick's, [tick]. */
const SLACK = 8;
const roomMs = new Float64Array((TOTAL_TICKS + SLACK) * ROOMS);
const tickMs = new Float64Array(TOTAL_TICKS + SLACK);
const lateAt = new Uint8Array(TOTAL_TICKS + SLACK);
let tickIndex = 0;

const roomList = [];
const baseFactory = createRoomFactory({ world, fillBots, rules });
const factory = (options) => {
  const room = baseFactory(options);
  const index = roomList.length;
  const step = room.step.bind(room);
  room.step = () => {
    const t0 = performance.now();
    step();
    roomMs[tickIndex * ROOMS + index] = performance.now() - t0;
  };
  roomList.push(room);
  return room;
};

const random = seededRandom(SEED);
const randomInt = (max) => Math.floor(random() * max);
const rooms = new Rooms({
  factory,
  log,
  maxRooms: ROOMS,
  // Every bench link has one address, which creates every room.
  maxRoomsPerIp: ROOMS,
  botFill: SEATS,
  now: () => clock.now(),
  randomInt,
  randomToken: () => {
    const bytes = Buffer.alloc(18);
    for (let i = 0; i < bytes.length; i++) bytes[i] = randomInt(256);
    return bytes.toString('base64url');
  },
});

/** The fake people, in join order. */
const people = [];
for (let r = 0; r < ROOMS; r++) {
  let code = null;
  for (let i = 0; i < PEOPLE; i++) {
    const link = new BenchLink();
    const join =
      code === null ? { kind: 'create', private: false, mode: MODE } : { kind: 'room', code };
    const result = rooms.join(link, { join, resume: null, name: `Bench ${r + 1}-${i + 1}` });
    if (!result.ok) {
      console.error(`bench-server: room ${r + 1} person ${i + 1}: ${result.reason}`);
      process.exit(1);
    }
    const session = result.session;
    code = session.room.code;
    const n = people.length;
    people.push({
      link,
      session,
      room: session.room,
      roomIndex: r,
      slot: session.slot,
      n,
      seq: 0,
      // Spread the rewinds a little so they don't all fall on one fraction of a tick.
      rewind: (REWIND_MS * HZ) / 1000 + (n % 4) * 0.25,
    });
  }
}

// ---------------------------------------------------------------------------------------------
// Fake people

/** Chest positions per room and seat over the last `HISTORY` ticks; NaN when out of play. */
const history = new Float64Array(ROOMS * SEATS * HISTORY * 3);
/** Whether each seat was in play at the last feed, for counting eliminations. */
const wasInPlay = new Uint8Array(ROOMS * SEATS);
const outs = { people: 0, bots: 0 };
/** Ticks in which a person or a bot attacked (its weapon's `sinceAttack` is 0 after the step). */
const attacks = { people: 0, bots: 0 };
const batch = [createWireCommand()];
const aimPoint = { x: 0, y: 0, z: 0 };

function historyIndex(r, slot, tick) {
  return ((r * SEATS + slot) * HISTORY + (tick % HISTORY)) * 3;
}

function recordRoom(r, room) {
  const tick = room.tick;
  for (let s = 0; s < SEATS; s++) {
    const k = historyIndex(r, s, tick);
    const p = room.player(s);
    const inPlay = p !== null && room.inPlay(s);
    if (inPlay) {
      history[k] = p.pos.x;
      history[k + 1] = p.pos.y + p.eye - CHEST_BELOW_EYE;
      history[k + 2] = p.pos.z;
    } else {
      history[k] = Number.NaN;
    }
    if (measuring && wasInPlay[r * SEATS + s] === 1 && !inPlay && p !== null) {
      if (room.isBot(s)) outs.bots++;
      else outs.people++;
    }
    if (measuring && inPlay && p.weapon.sinceAttack === 0) {
      if (room.isBot(s)) attacks.bots++;
      else attacks.people++;
    }
    wasInPlay[r * SEATS + s] = inPlay ? 1 : 0;
  }
}

/** Where `slot` was drawn at `viewTick` (between two recorded ticks), into `aimPoint`. */
function rewoundChest(r, room, slot, viewTick) {
  const tick = room.tick;
  const k0 = Math.floor(viewTick);
  const f = viewTick - k0;
  if (k0 >= 0 && k0 > tick - HISTORY + 1 && k0 < tick) {
    const a = historyIndex(r, slot, k0);
    const b = historyIndex(r, slot, k0 + 1);
    if (!Number.isNaN(history[a]) && !Number.isNaN(history[b])) {
      aimPoint.x = history[a] + (history[b] - history[a]) * f;
      aimPoint.y = history[a + 1] + (history[b + 1] - history[a + 1]) * f;
      aimPoint.z = history[a + 2] + (history[b + 2] - history[a + 2]) * f;
      return;
    }
  }
  const q = room.player(slot);
  aimPoint.x = q.pos.x;
  aimPoint.y = q.pos.y + q.eye - CHEST_BELOW_EYE;
  aimPoint.z = q.pos.z;
}

/** One command per person: close in on the nearest opponent, strafe, and attack in bursts. */
function feed() {
  for (let r = 0; r < roomList.length; r++) recordRoom(r, roomList[r]);
  for (const person of people) {
    const room = person.room;
    const i = person.slot;
    const n = person.n;
    const me = room.player(i);
    if (me === null) continue;
    const t = room.tick;
    const myTeam = room.team(i);
    let target = -1;
    let targetD = Number.POSITIVE_INFINITY;
    for (let j = 0; j < SEATS; j++) {
      if (j === i || !room.inPlay(j)) continue;
      const team = room.team(j);
      if (team !== null && team === myTeam) continue;
      const q = room.player(j);
      const d = Math.hypot(q.pos.x - me.pos.x, q.pos.z - me.pos.z);
      if (d < targetD) {
        targetD = d;
        target = j;
      }
    }
    const c = batch[0];
    c.seq = ++person.seq;
    const far = targetD > CLOSE_M;
    c.moveZ = far ? 1 : 0.4 * Math.sin((t + n * 13) / 40);
    c.moveX = far ? 0 : Math.sin((t + n * 37) / 50);
    let buttons = 0;
    if (far) buttons |= Btn.SPRINT;
    else if ((t + n * 11) % 120 < 60) buttons |= Btn.ADS;
    if ((t + n * 29) % 240 === 0) buttons |= Btn.JUMP;
    if ((t + n * 17) % 600 < 60) buttons |= Btn.CROUCH;
    if ((t + n * 53) % 1800 === 0) buttons |= (t + n * 53) % 3600 === 0 ? Btn.SLOT1 : Btn.SLOT2;
    // Where this person draws the others: `rewind` ticks behind the tick this command runs in.
    const viewTick = Math.max(0, t + 1 - person.rewind);
    if (target >= 0) {
      rewoundChest(person.roomIndex, room, target, viewTick);
      const dx = aimPoint.x - me.pos.x;
      const dy = aimPoint.y - (me.pos.y + me.eye);
      const dz = aimPoint.z - me.pos.z;
      c.yaw = Math.atan2(-dx, -dz);
      c.pitch = Math.atan2(dy, Math.hypot(dx, dz));
      // Bursts, as people attack: a trigger held through a magazine never auto-reloads.
      if (targetD < ENGAGE_M && (t + n * 7) % 50 < 40) buttons |= Btn.ATTACK;
    } else {
      c.yaw = me.yaw + 0.01;
      c.pitch = 0;
    }
    c.buttons = buttons;
    c.viewTick = viewTick;
    quantizeCommand(c);
    person.session.commands(batch, 1);
  }
}

// ---------------------------------------------------------------------------------------------
// Measurement window

let measuring = false;
let measureStartedAt = 0;
const gcPauses = [];
const gcObserver = new PerformanceObserver((list) => {
  for (const entry of list.getEntries()) {
    if (!measuring || entry.startTime < measureStartedAt) continue;
    gcPauses.push({
      ms: entry.duration,
      major: entry.detail?.kind === perf.NODE_PERFORMANCE_GC_MAJOR,
    });
  }
});
gcObserver.observe({ entryTypes: ['gc'] });

function startMeasuring() {
  measuring = true;
  measureStartedAt = performance.now();
  for (const person of people) person.link.resetCounts();
}

// ---------------------------------------------------------------------------------------------
// Run

const yieldToLoop = () => new Promise((done) => setImmediate(done));
let finish = () => {};
const finished = new Promise((done) => {
  finish = done;
});

const ticker = new Ticker({
  clock,
  step: () => {
    pausable?.pause();
    if (tickIndex === WARM_TICKS) startMeasuring();
    feed();
    pausable?.resume();
    const t0 = performance.now();
    rooms.step();
    tickMs[tickIndex] = performance.now() - t0;
    tickIndex++;
  },
  onTick: (_ms, late) => {
    lateAt[tickIndex - 1] = late ? 1 : 0;
    if (tickIndex >= TOTAL_TICKS) {
      ticker.stop();
      finish();
    }
  },
  onError: (err) => {
    console.error('bench-server: tick failed:', err);
    process.exit(1);
  },
});

if (!opt.json) {
  const bots = SEATS - PEOPLE;
  const config = `${ROOMS} rooms × ${SEATS} seats (${PEOPLE} people + ${bots} bots each)`;
  console.log(`bench-server: ${config}, ${MODE}, ${opt.rules} rules, running…`);
}
const runStarted = performance.now();
ticker.start();
if (REALTIME) {
  await finished;
} else {
  let nextYield = HZ;
  while (tickIndex < TOTAL_TICKS && ticker.isRunning) {
    clock.runNext();
    if (tickIndex >= nextYield) {
      // Let the GC observer run, with the clock stopped.
      nextYield += HZ;
      clock.pause();
      await yieldToLoop();
      clock.resume();
    }
  }
}
ticker.stop();
const runMs = performance.now() - runStarted;
await yieldToLoop();
await yieldToLoop();
gcObserver.disconnect();
measuring = false;

const memEnd = process.memoryUsage();
forceGc?.();
const memGc = process.memoryUsage();

// ---------------------------------------------------------------------------------------------
// Results

function summarize(values) {
  const sorted = Float64Array.from(values).sort();
  const n = sorted.length;
  let sum = 0;
  for (const v of sorted) sum += v;
  const at = (q) => sorted[Math.min(n - 1, Math.floor(q * n))];
  return { avg: sum / n, p50: at(0.5), p99: at(0.99), p999: at(0.999), max: sorted[n - 1] };
}

const tick = summarize(tickMs.subarray(WARM_TICKS, TOTAL_TICKS));
const room = summarize(roomMs.subarray(WARM_TICKS * ROOMS, TOTAL_TICKS * ROOMS));
let late = 0;
for (let k = WARM_TICKS; k < TOTAL_TICKS; k++) late += lateAt[k];
let warmLate = 0;
for (let k = 0; k < WARM_TICKS; k++) warmLate += lateAt[k];

const measuredS = MEASURE_TICKS / HZ;
let frames = 0;
let snapBytes = 0;
let snapMax = 0;
let textBytes = 0;
for (const { link } of people) {
  frames += link.binaryFrames;
  snapBytes += link.binaryBytes;
  snapMax = Math.max(snapMax, link.binaryMax);
  textBytes += link.textBytes;
}
const personCount = people.length;
const snapshots = {
  count: frames,
  meanBytes: frames > 0 ? snapBytes / frames : 0,
  maxBytes: snapMax,
  perSecondPerPerson: frames / personCount / measuredS,
};
const down = {
  snapshotKBps: snapBytes / personCount / measuredS / 1000,
  jsonKBps: textBytes / personCount / measuredS / 1000,
};
down.totalKBps = down.snapshotKBps + down.jsonKBps;

const roomStats = { commandsDropped: 0, eventsDropped: 0, snapshotsSkipped: 0, botErrors: 0 };
const seats = { people: 0, bots: 0 };
for (const r of roomList) {
  for (const key of Object.keys(roomStats)) roomStats[key] += r.stats[key] ?? 0;
  seats.people += r.humanCount();
  seats.bots += r.botCount();
}
const roomsOpen = rooms.roomCount();
const botSeats = ROOMS * (SEATS - PEOPLE);
const perSecond = (count, seatCount) =>
  seatCount > 0 ? (count / seatCount / measuredS).toFixed(2) : '-';

const mb = (bytes) => bytes / (1024 * 1024);
const memory = {
  start: { rssMb: mb(memStart.rss), heapUsedMb: mb(memStart.heapUsed) },
  loaded: { rssMb: mb(memLoaded.rss), heapUsedMb: mb(memLoaded.heapUsed) },
  end: {
    rssMb: mb(memEnd.rss),
    heapUsedMb: mb(memEnd.heapUsed),
    heapTotalMb: mb(memEnd.heapTotal),
    externalMb: mb(memEnd.external),
  },
  afterGc: forceGc ? { rssMb: mb(memGc.rss), heapUsedMb: mb(memGc.heapUsed) } : null,
};

let gcTotal = 0;
let gcMax = 0;
let gcMajor = 0;
for (const pause of gcPauses) {
  gcTotal += pause.ms;
  gcMax = Math.max(gcMax, pause.ms);
  if (pause.major) gcMajor++;
}
const gc = { count: gcPauses.length, totalMs: gcTotal, maxMs: gcMax, major: gcMajor };

const latePct = (late / MEASURE_TICKS) * 100;
const budgets = {
  tickAvg: tick.avg <= BUDGET.tickAvgMs,
  tickP99: tick.p99 <= BUDGET.tickP99Ms,
  late: latePct < BUDGET.latePct,
  rss: memory.end.rssMb < BUDGET.rssMb,
  down: down.totalKBps <= BUDGET.downKBps,
};
const healthy = roomsOpen === ROOMS && logged.error.length === 0 && roomStats.botErrors === 0;
const ok = healthy && Object.values(budgets).every(Boolean);

const cpu = cpus()[0]?.model ?? 'unknown CPU';
const result = {
  config: {
    rooms: ROOMS,
    peoplePerRoom: PEOPLE,
    botsPerRoom: SEATS - PEOPLE,
    mode: MODE,
    rules: opt.rules,
    rewindMs: REWIND_MS,
    seed: SEED,
    clock: REALTIME ? 'realtime' : 'skip-idle',
    warmupTicks: WARM_TICKS,
    measuredTicks: MEASURE_TICKS,
  },
  env: {
    node: process.version,
    cpu,
    world: world.hash,
    boxes: world.counts?.boxes ?? null,
    worldLoadMs: loadMs,
    runMs,
  },
  tickMs: tick,
  roomStepMs: room,
  late: { ticks: late, pct: latePct, warmupTicks: warmLate, skipped: ticker.skippedTicks },
  snapshots,
  downKBps: down,
  memory,
  gc,
  rooms: { open: roomsOpen, seats, outs, attacks, ...roomStats, logErrors: logged.error.length },
  budgets,
  ok,
};

if (opt.json) {
  console.log(JSON.stringify(result, null, 2));
} else {
  const ms = (v) => v.toFixed(3);
  const whole = (v) => v.toFixed(0);
  const mark = (pass) => (pass ? 'ok' : 'OVER');
  /** A results row: its label in a column 25 wide, then its parts run together. */
  const row = (label, ...parts) => label.padEnd(25) + parts.join('');
  const spread = (s) =>
    `avg ${ms(s.avg)}  p50 ${ms(s.p50)}  p99 ${ms(s.p99)}  ` +
    `p99.9 ${ms(s.p999)}  max ${ms(s.max)} ms`;
  const afterGc = memory.afterGc
    ? `; after a full GC at the end RSS ${whole(memory.afterGc.rssMb)} MB, ` +
      `heap ${whole(memory.afterGc.heapUsedMb)} MB`
    : '';
  const allLogged = [...logged.error, ...logged.warn];
  const lines = [
    `world ${world.hash.slice(0, 12)}…, ${world.counts?.boxes ?? '?'} boxes; ` +
      `node ${process.version}, ${cpu}`,
    `${REALTIME ? 'real-time' : 'skip-idle'} clock; ` +
      `measured ${MINUTES} min (${MEASURE_TICKS} ticks) after ${WARMUP_S} s of warm-up; ` +
      `took ${(runMs / 1000).toFixed(1)} s`,
    `seats at the end: ${seats.people} people, ${seats.bots} bots in ${roomsOpen} rooms`,
    '',
    row(
      'server tick (all rooms)',
      spread(tick),
      `   budget avg ≤ ${BUDGET.tickAvgMs}, p99 ≤ ${BUDGET.tickP99Ms}: `,
      mark(budgets.tickAvg && budgets.tickP99),
    ),
    row('room step (each)', spread(room)),
    row(
      'late ticks',
      `${late} of ${MEASURE_TICKS} (${latePct.toFixed(3)} %), ${ticker.skippedTicks} skipped; `,
      `${warmLate} late in the warm-up   budget < ${BUDGET.latePct} %: ${mark(budgets.late)}`,
    ),
    row(
      'snapshots',
      `mean ${whole(snapshots.meanBytes)} B, max ${snapMax} B, `,
      `${snapshots.perSecondPerPerson.toFixed(1)}/s per person`,
    ),
    row(
      'down per person',
      `${down.totalKBps.toFixed(2)} KB/s (snapshots ${down.snapshotKBps.toFixed(2)}, `,
      `JSON ${down.jsonKBps.toFixed(2)}; no ws framing)   `,
      `budget ≤ ${BUDGET.downKBps}: ${mark(budgets.down)}`,
    ),
    row(
      'memory at the end',
      `RSS ${whole(memory.end.rssMb)} MB, heap ${whole(memory.end.heapUsedMb)} `,
      `of ${whole(memory.end.heapTotalMb)} MB, external ${whole(memory.end.externalMb)} MB`,
      `   budget RSS < ${BUDGET.rssMb}: ${mark(budgets.rss)}`,
    ),
    `  start RSS ${whole(memory.start.rssMb)} MB; world loaded RSS ` +
      `${whole(memory.loaded.rssMb)} MB, heap ${whole(memory.loaded.heapUsedMb)} MB${afterGc}`,
    row(
      'GC while measured',
      `${gc.count} pauses (${gc.major} major), ${gc.totalMs.toFixed(1)} ms total, `,
      `max ${gc.maxMs.toFixed(2)} ms`,
    ),
    row(
      'play',
      `attacks ${perSecond(attacks.people, personCount)}/s per person, `,
      `${perSecond(attacks.bots, botSeats)}/s per bot; `,
      `out of play: ${outs.people} people, ${outs.bots} bots`,
    ),
    row(
      'room stats',
      `commands dropped ${roomStats.commandsDropped}, events dropped ${roomStats.eventsDropped}, `,
      `snapshots skipped ${roomStats.snapshotsSkipped}, bot errors ${roomStats.botErrors}`,
    ),
    row(
      'log',
      `${logged.error.length} errors, ${logged.warn.length} warnings`,
      allLogged.length > 0 ? `; first: ${allLogged[0]}` : '',
    ),
    '',
    ok ? 'every budget met' : healthy ? 'over budget' : 'a room failed or logged an error',
  ];
  console.log(lines.join('\n'));
}
process.exit(ok ? 0 : 1);
