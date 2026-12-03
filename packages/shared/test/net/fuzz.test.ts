/**
 * Fuzzing, from seeded generators so every run sees the same inputs: 100,000 binary frames through
 * every decoder and 20,000 JSON texts through both parsers. Each input must either decode, to a
 * value that encodes back to the same bytes (the same text, for JSON, from the second encoding
 * on), or throw CodecError. Anything else escaping a decoder is a bug.
 */
import { describe, expect, it } from 'vitest';
import {
  type BinaryInput,
  COMMAND_BYTES,
  COMMAND_HEADER_BYTES,
  CodecError,
  type CodecErrorCode,
  createClientFrame,
  createCommandBatch,
  createPong,
  createServerFrame,
  createSnapshot,
  decodeClientFrame,
  decodeCommands,
  decodePing,
  decodePong,
  decodeServerFrame,
  decodeSnapshot,
  type ElimCause,
  EventType,
  encodeClientMessage,
  encodeCommands,
  encodePing,
  encodePong,
  encodeServerMessage,
  encodeSnapshot,
  MAX_CLIENT_BINARY_BYTES,
  MAX_COMMANDS_PER_MESSAGE,
  MAX_EVENTS_PER_SNAPSHOT,
  MAX_OWN_STATE_BYTES,
  MAX_PLAYERS,
  MAX_SNAPSHOT_BYTES,
  MAX_XZ,
  MAX_Y,
  MsgType,
  messageType,
  NO_SLOT,
  NO_WEAPON,
  PING_BYTES,
  PITCH_LIMIT,
  PONG_BYTES,
  PROTOCOL_VERSION,
  parseClientMessage,
  parseServerMessage,
  SNAPSHOT_HEADER_BYTES,
  type Snapshot,
  type WireCommand,
  Writer,
} from '../../src/net/index.ts';

const BINARY_CASES = 100_000;
const JSON_CASES = 20_000;

// ---------------------------------------------------------------------------------------------
// Seeded randomness

/** A small seeded generator (mulberry32). */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function item<T>(list: readonly T[], i: number): T {
  const v = list[i];
  if (v === undefined) throw new Error(`no item ${i}`);
  return v;
}

interface Rng {
  /** [0, 1). */
  real(): number;
  /** An integer in [0, n). */
  int(n: number): number;
  /** An integer in [min, max]. */
  range(min: number, max: number): number;
  chance(p: number): boolean;
  pick<T>(list: readonly T[]): T;
}

function rng(seed: number): Rng {
  const real = mulberry32(seed);
  const int = (n: number): number => Math.floor(real() * n);
  return {
    real,
    int,
    range: (min, max) => min + int(max - min + 1),
    chance: (p) => real() < p,
    pick: <T>(list: readonly T[]): T => item(list, int(list.length)),
  };
}

// ---------------------------------------------------------------------------------------------
// Bytes

function randomBytes(r: Rng, length: number): Uint8Array<ArrayBuffer> {
  const b = new Uint8Array(length);
  for (let i = 0; i < length; i++) b[i] = r.int(256);
  return b;
}

function join(...parts: Uint8Array[]): Uint8Array<ArrayBuffer> {
  let length = 0;
  for (const part of parts) length += part.length;
  const b = new Uint8Array(length);
  let o = 0;
  for (const part of parts) {
    b.set(part, o);
    o += part.length;
  }
  return b;
}

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function hex(b: Uint8Array): string {
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}

/** The same bytes as a plain array, an offset view, an offset `DataView` or an `ArrayBuffer`. */
function asInput(b: Uint8Array, form: number): BinaryInput {
  const padded = new Uint8Array(b.length + 6).fill(0xab);
  padded.set(b, 3);
  switch (form % 4) {
    case 0:
      return b;
    case 1:
      return padded.subarray(3, 3 + b.length);
    case 2:
      return new DataView(padded.buffer, 3, b.length);
    default:
      return b.slice().buffer;
  }
}

// ---------------------------------------------------------------------------------------------
// Valid frames

const TYPES = [MsgType.CMD, MsgType.PING, MsgType.SNAP, MsgType.PONG] as const;
const TIMES = [0, -0, 1, 1e308, -1e308, 5e-324, 2 ** 53, 1234.5];

function randomCommands(r: Rng, w: Writer): Uint8Array {
  const count = r.range(1, MAX_COMMANDS_PER_MESSAGE);
  const first = r.chance(0.1) ? 2 ** 32 - r.range(1, 4) : r.int(2 ** 32);
  const cmds: WireCommand[] = [];
  for (let i = 0; i < count; i++) {
    cmds.push({
      seq: first + i,
      moveX: r.real() * 3 - 1.5,
      moveZ: r.pick([0, 1, -1, r.real() * 2 - 1]),
      yaw: r.real() * 20 - 10,
      pitch: r.real() * 4 - 2,
      buttons: r.int(256),
      viewTick: r.chance(0.1) ? r.real() * 2 ** 34 - 2 ** 33 : first + r.real() * 100,
    });
  }
  return encodeCommands(w, cmds).slice();
}

function randomTime(r: Rng): number {
  return r.chance(0.3) ? r.pick(TIMES) : (r.real() - 0.5) * 10 ** r.int(300);
}

function randomSnapshot(r: Rng, w: Writer, s: Snapshot): Uint8Array {
  s.tick = r.int(2 ** 32);
  s.ack = r.int(2 ** 32);
  s.queue = r.range(-5, 300);
  s.teleport = r.chance(0.2);
  s.starved = r.chance(0.2);
  s.ownLength = r.chance(0.5) ? 144 : r.int(MAX_OWN_STATE_BYTES + 1);
  for (let i = 0; i < s.ownLength; i++) s.own[i] = r.int(256);
  const density = r.real();
  let count = 0;
  for (let slot = 0; slot < MAX_PLAYERS; slot++) {
    if (r.real() >= density) continue;
    const p = item(s.players, count);
    count++;
    p.slot = slot;
    p.x = (r.real() - 0.5) * 3 * MAX_XZ;
    p.z = r.chance(0.9) ? (r.real() - 0.5) * 2000 : (r.real() - 0.5) * 3 * MAX_XZ;
    p.y = (r.real() - 0.5) * 3 * MAX_Y;
    p.yaw = r.real() * 20 - 10;
    p.pitch = r.real() * 4 - 2;
    p.crouch = r.chance(0.3);
    p.ads = r.chance(0.3);
    p.weapon = r.int(2);
    p.inPlay = r.chance(0.8);
    p.attacks = r.range(-1, 5);
    p.reloading = r.chance(0.2);
    p.protection = r.chance(0.2);
  }
  s.playerCount = count;
  const eventCount = r.chance(0.05) ? MAX_EVENTS_PER_SNAPSHOT : r.int(12);
  for (let i = 0; i < eventCount; i++) {
    const e = item(s.events, i);
    e.type = r.range(EventType.HIT, EventType.ARENA_EDGE) as EventType;
    e.target = r.int(MAX_PLAYERS);
    e.actor = r.chance(0.2) ? NO_SLOT : r.int(MAX_PLAYERS);
    e.damage = r.range(-10, 300);
    e.dir = r.real() * 20 - 10;
    e.head = r.chance(0.3);
    e.lethal = r.chance(0.2);
    e.cause = r.int(4) as ElimCause;
    e.weapon = r.pick([0, 1, NO_WEAPON]);
    e.ticks = r.range(-10, 70_000);
  }
  s.eventCount = eventCount;
  return encodeSnapshot(w, s).slice();
}

/** About 500 valid frames of every type, with edge cases among them. */
function corpus(r: Rng): Uint8Array[] {
  const w = new Writer();
  const s = createSnapshot();
  const frames: Uint8Array[] = [];
  for (let i = 0; i < 120; i++) frames.push(randomCommands(r, w));
  for (let i = 0; i < 60; i++) frames.push(encodePing(w, randomTime(r)).slice());
  for (let i = 0; i < 60; i++) {
    frames.push(encodePong(w, randomTime(r), r.int(2 ** 32), r.real() * 2 - 0.5).slice());
  }
  for (let i = 0; i < 260; i++) frames.push(randomSnapshot(r, w, s));
  frames.push(encodeSnapshot(w, createSnapshot()).slice());
  return frames;
}

// ---------------------------------------------------------------------------------------------
// Invalid frames

const INTERESTING = [0, 1, 2, 3, 4, 8, 15, 16, 17, 32, 64, 65, 127, 128, 129, 144, 254, 255];

/** Any bytes, mostly short, usually starting with a real message type. */
function randomFrame(r: Rng): Uint8Array {
  const b = randomBytes(r, r.chance(0.9) ? r.int(141) : r.int(1100));
  if (b.length > 0 && r.chance(0.75)) b[0] = r.pick(TYPES);
  return b;
}

/** A message type and random bytes, at about a valid length for that type. */
function typedFrame(r: Rng): Uint8Array {
  const type = r.pick(TYPES);
  const near = r.range(-1, 1);
  let length = r.range(SNAPSHOT_HEADER_BYTES + 3, 900);
  if (type === MsgType.CMD) length = COMMAND_HEADER_BYTES + COMMAND_BYTES * r.int(10) + near;
  if (type === MsgType.PING) length = PING_BYTES + near;
  if (type === MsgType.PONG) length = PONG_BYTES + near;
  const b = randomBytes(r, Math.max(1, length));
  b[0] = type;
  if (type === MsgType.CMD && b.length > 1 && r.chance(0.9)) {
    b[1] = Math.max(0, Math.round((b.length - COMMAND_HEADER_BYTES) / COMMAND_BYTES));
  }
  if (type === MsgType.SNAP && r.chance(0.8)) b[10] = r.int(4);
  return b;
}

/** A valid frame with one to three random edits. */
function mutate(r: Rng, frames: readonly Uint8Array[]): Uint8Array {
  let b = r.pick(frames).slice();
  const edits = r.range(1, 3);
  for (let k = 0; k < edits; k++) {
    const at = r.int(b.length + 1);
    switch (r.int(7)) {
      case 0:
        if (at < b.length) b[at] = (b[at] ?? 0) ^ (1 << r.int(8));
        break;
      case 1:
        if (at < b.length) b[at] = r.chance(0.6) ? r.pick(INTERESTING) : r.int(256);
        break;
      case 2:
        b = b.slice(0, at);
        break;
      case 3:
        b = join(b, randomBytes(r, r.range(1, 8)));
        break;
      case 4:
        b = join(b.subarray(0, at), b.subarray(at + r.range(1, 4)));
        break;
      case 5:
        b = join(b.subarray(0, at), randomBytes(r, r.range(1, 4)), b.subarray(at));
        break;
      default:
        b = join(b.subarray(0, at), r.pick(frames).subarray(r.int(b.length + 1)));
        break;
    }
  }
  return b;
}

// ---------------------------------------------------------------------------------------------
// Decoding

const DECODERS = [
  'messageType',
  'decodeCommands',
  'decodePing',
  'decodePong',
  'decodeSnapshot',
  'decodeClientFrame',
  'decodeServerFrame',
] as const;
type DecoderName = (typeof DECODERS)[number];

/**
 * The size limit each decoder enforces. A `length` error means the frame is over it, never that
 * bytes are left after a whole message (that is `trailing`).
 */
const SIZE_LIMIT: Record<DecoderName, number> = {
  messageType: Number.POSITIVE_INFINITY,
  decodeCommands: Number.POSITIVE_INFINITY,
  decodePing: Number.POSITIVE_INFINITY,
  decodePong: Number.POSITIVE_INFINITY,
  decodeSnapshot: MAX_SNAPSHOT_BYTES,
  decodeClientFrame: MAX_CLIENT_BINARY_BYTES,
  decodeServerFrame: MAX_SNAPSHOT_BYTES,
};

/** The CodecError code `decode` throws, or `'decoded'`. Anything else propagates. */
function errorCode(decode: () => unknown): CodecErrorCode | 'decoded' {
  try {
    decode();
  } catch (e) {
    if (e instanceof CodecError) return e.code;
    throw e;
  }
  return 'decoded';
}

interface Failure {
  readonly index: number;
  readonly decoder: DecoderName;
  readonly hex: string;
  readonly error: string;
}

function inRange(v: number, min: number, max: number): boolean {
  return v >= min && v <= max;
}

/** Throws a plain Error, which the fuzzer records, if a decoded batch breaks the contract. */
function checkCommands(cmds: readonly WireCommand[], count: number): void {
  const first = item(cmds, 0).seq;
  for (let i = 0; i < count; i++) {
    const c = item(cmds, i);
    const ok =
      c.seq === (first + i) >>> 0 &&
      inRange(c.moveX, -1, 1) &&
      inRange(c.moveZ, -1, 1) &&
      c.yaw >= -Math.PI &&
      c.yaw < Math.PI &&
      inRange(c.pitch, -PITCH_LIMIT, PITCH_LIMIT) &&
      Number.isInteger(c.buttons) &&
      inRange(c.buttons, 0, 255) &&
      c.viewTick >= 0 &&
      c.viewTick < 2 ** 32;
    if (!ok) throw new Error(`command ${i} is out of range: ${JSON.stringify(c)}`);
  }
}

function checkSnapshot(s: Snapshot): void {
  let last = -1;
  for (let i = 0; i < s.playerCount; i++) {
    const p = item(s.players, i);
    const ok =
      p.slot > last &&
      p.slot < MAX_PLAYERS &&
      p.x >= -MAX_XZ &&
      p.x < MAX_XZ &&
      p.z >= -MAX_XZ &&
      p.z < MAX_XZ &&
      p.y >= -MAX_Y &&
      p.y < MAX_Y &&
      p.yaw >= -Math.PI &&
      p.yaw < Math.PI &&
      inRange(p.pitch, -PITCH_LIMIT, PITCH_LIMIT) &&
      (p.weapon === 0 || p.weapon === 1) &&
      inRange(p.attacks, 0, 3);
    if (!ok) throw new Error(`player ${i} is out of range: ${JSON.stringify(p)}`);
    last = p.slot;
  }
  for (let i = 0; i < s.eventCount; i++) {
    const e = item(s.events, i);
    const ok =
      inRange(e.type, EventType.HIT, EventType.ARENA_EDGE) &&
      e.target < MAX_PLAYERS &&
      (e.actor < MAX_PLAYERS || e.actor === NO_SLOT) &&
      inRange(e.damage, 0, 255) &&
      e.dir >= -Math.PI &&
      e.dir < Math.PI &&
      inRange(e.cause, 0, 3) &&
      (e.weapon === 0 || e.weapon === 1 || e.weapon === NO_WEAPON) &&
      inRange(e.ticks, 0, 0xffff);
    if (!ok) throw new Error(`event ${i} is out of range: ${JSON.stringify(e)}`);
  }
}

/** Decodes frames with every decoder, re-encoding what decodes and checking it is unchanged. */
function createFuzzer() {
  const w = new Writer();
  const commands = createCommandBatch();
  const pong = createPong();
  const snapshot = createSnapshot();
  const client = createClientFrame();
  const server = createServerFrame();
  const failures: Failure[] = [];
  const errors: Partial<Record<CodecErrorCode, number>> = {};
  const accepted = Object.fromEntries(DECODERS.map((name) => [name, 0])) as Record<
    DecoderName,
    number
  >;
  const reencode: Record<DecoderName, (input: BinaryInput, bytes: Uint8Array) => Uint8Array> = {
    messageType: (input, bytes) => {
      const type = messageType(input);
      if (type !== bytes[0]) throw new Error(`type ${type} is not byte 0`);
      return bytes;
    },
    decodeCommands: (input) => {
      const count = decodeCommands(input, commands);
      checkCommands(commands, count);
      return encodeCommands(w, commands, count);
    },
    decodePing: (input) => encodePing(w, decodePing(input)),
    decodePong: (input) => {
      const p = decodePong(input, pong);
      if (!inRange(p.phase, 0, 255 / 256)) throw new Error(`phase ${p.phase}`);
      return encodePong(w, p.clientTime, p.tick, p.phase);
    },
    decodeSnapshot: (input) => {
      checkSnapshot(decodeSnapshot(input, snapshot));
      return encodeSnapshot(w, snapshot);
    },
    decodeClientFrame: (input) => {
      const type = decodeClientFrame(input, client);
      if (type === MsgType.PING) return encodePing(w, client.clientTime);
      checkCommands(client.commands, client.commandCount);
      return encodeCommands(w, client.commands, client.commandCount);
    },
    decodeServerFrame: (input) => {
      const type = decodeServerFrame(input, server);
      const p = server.pong;
      if (type === MsgType.PONG) return encodePong(w, p.clientTime, p.tick, p.phase);
      checkSnapshot(server.snapshot);
      return encodeSnapshot(w, server.snapshot);
    },
  };

  function decodeAll(bytes: Uint8Array, input: BinaryInput, index: number): number {
    let decoded = 0;
    for (const decoder of DECODERS) {
      try {
        const again = reencode[decoder](input, bytes);
        accepted[decoder]++;
        if (decoder !== 'messageType') decoded++;
        if (!sameBytes(again, bytes)) {
          failures.push({ index, decoder, hex: hex(bytes), error: `re-encoded as ${hex(again)}` });
        }
      } catch (e) {
        if (!(e instanceof CodecError)) {
          failures.push({ index, decoder, hex: hex(bytes), error: String(e) });
        } else {
          errors[e.code] = (errors[e.code] ?? 0) + 1;
          if (e.code === 'length' && bytes.length <= SIZE_LIMIT[decoder]) {
            failures.push({ index, decoder, hex: hex(bytes), error: `within limit: ${e.message}` });
          }
        }
      }
    }
    return decoded;
  }

  return { decodeAll, failures, accepted, errors };
}

describe('binary fuzzing', () => {
  it('decodes every valid frame and encodes it back to the same bytes', () => {
    const frames = corpus(rng(1));
    const fuzzer = createFuzzer();
    for (let i = 0; i < frames.length; i++) {
      const bytes = item(frames, i);
      // Exactly two decoders take each frame: its own and the frame dispatcher for its side.
      expect(fuzzer.decodeAll(bytes, asInput(bytes, i), i), hex(bytes)).toBe(2);
    }
    expect(fuzzer.failures).toEqual([]);
  });

  it(`throws nothing but CodecError for ${BINARY_CASES} seeded frames`, () => {
    const r = rng(0xf022_5eed);
    const frames = corpus(r);
    const fuzzer = createFuzzer();
    let decoded = 0;
    for (let i = 0; i < BINARY_CASES; i++) {
      const kind = r.real();
      const bytes = kind < 0.25 ? randomFrame(r) : kind < 0.75 ? mutate(r, frames) : typedFrame(r);
      if (fuzzer.decodeAll(bytes, asInput(bytes, i), i) > 0) decoded++;
    }
    expect(fuzzer.failures.slice(0, 5)).toEqual([]);
    // Frames with bytes after a whole message and frames over a size limit are both common.
    expect(fuzzer.errors.trailing ?? 0).toBeGreaterThan(BINARY_CASES * 0.1);
    expect(fuzzer.errors.length ?? 0).toBeGreaterThan(BINARY_CASES * 0.05);

    // The fuzzer reaches past the first checks: thousands of frames decode.
    const n = fuzzer.accepted;
    expect(decoded).toBeGreaterThan(BINARY_CASES * 0.05);
    for (const decoder of [
      'decodeCommands',
      'decodePing',
      'decodePong',
      'decodeSnapshot',
    ] as const) {
      expect(n[decoder], decoder).toBeGreaterThan(BINARY_CASES * 0.005);
    }
    // The dispatchers agree with the decoders they dispatch to (no command message or ping is
    // over the client size limit).
    expect(n.decodeClientFrame).toBe(n.decodeCommands + n.decodePing);
    expect(n.decodeServerFrame).toBe(n.decodeSnapshot + n.decodePong);
  });

  it('reports bytes after a whole message as trailing, and a cut message as truncated', () => {
    const r = rng(0x7a11_b17e);
    const commands = createCommandBatch();
    const pong = createPong();
    const snapshot = createSnapshot();
    const client = createClientFrame();
    const server = createServerFrame();
    type Decode = readonly [DecoderName, (b: Uint8Array) => unknown];
    const toClient: Decode = ['decodeClientFrame', (b) => decodeClientFrame(b, client)];
    const toServer: Decode = ['decodeServerFrame', (b) => decodeServerFrame(b, server)];
    // Each frame goes through its own decoder and the frame dispatcher for its side.
    const decoders = new Map<number, readonly Decode[]>([
      [MsgType.CMD, [['decodeCommands', (b) => decodeCommands(b, commands)], toClient]],
      [MsgType.PING, [['decodePing', decodePing], toClient]],
      [MsgType.PONG, [['decodePong', (b) => decodePong(b, pong)], toServer]],
      [MsgType.SNAP, [['decodeSnapshot', (b) => decodeSnapshot(b, snapshot)], toServer]],
    ]);
    const failures: string[] = [];
    const counts = { trailing: 0, length: 0, truncated: 0 };
    for (const frame of corpus(r)) {
      const both = decoders.get(frame[0] ?? 0);
      if (both === undefined) throw new Error(`no decoders for ${hex(frame)}`);
      for (const [name, decode] of both) {
        const longer = join(frame, randomBytes(r, r.range(1, 40)));
        const expected = longer.length > SIZE_LIMIT[name] ? 'length' : 'trailing';
        const got = errorCode(() => decode(longer));
        if (got === expected) counts[expected]++;
        else failures.push(`${name} ${hex(longer)}: ${got}, expected ${expected}`);
        const cut = frame.subarray(0, r.int(frame.length));
        const gotCut = errorCode(() => decode(cut));
        if (gotCut === 'truncated') counts.truncated++;
        else failures.push(`${name} ${hex(cut)}: ${gotCut}, expected truncated`);
      }
    }
    expect(failures.slice(0, 5)).toEqual([]);
    // Both sides of the client limit come up: a few command messages end up over 128 B.
    expect(counts.length).toBeGreaterThan(0);
    expect(counts.trailing).toBeGreaterThan(counts.length);
  });
});

// ---------------------------------------------------------------------------------------------
// JSON

const TOKEN = 'k3Yv_9-QpR2sT8wXzA4b';
const KEYS = [
  't',
  'protocol',
  'build',
  'world',
  'name',
  'join',
  'kind',
  'code',
  'private',
  'resume',
  'id',
  'room',
  'tick',
  'match',
  'roster',
  'tuning',
  'mode',
  'phase',
  'arena',
  'seed',
  'phaseEndTick',
  'scoreLimit',
  'teamScores',
  'winner',
  'team',
  'bot',
  'away',
  'eliminations',
  'timesEliminated',
  '__proto__',
  'constructor',
  'toString',
];
const UNKNOWN_KEYS = ['extra', 'x', '', '__proto__', 'constructor', 'toString', 'hasOwnProperty'];
const WORDS = [
  '',
  'hello',
  'welcome',
  'match',
  'roster',
  'away',
  'back',
  'leave',
  'quick',
  'room',
  'create',
  'ffa',
  'tdm',
  'warmup',
  'live',
  'scoreboard',
  'belltower',
  'K7QX2M',
  'k7qx2m',
  'O0I1L5',
  TOKEN,
  '0123abcd',
  '__proto__',
];
const NUMBERS = [
  0,
  -0,
  1,
  -1,
  2,
  15,
  16,
  255,
  256,
  65_535,
  65_536,
  2 ** 32 - 1,
  2 ** 32,
  2 ** 53,
  1.5,
  -0.5,
  1e308,
];
const TEXT_TOKENS = [
  '{',
  '}',
  '[',
  ']',
  '"',
  ':',
  ',',
  '0',
  '1',
  '-',
  '.',
  'e',
  '+',
  ' ',
  '\\',
  '\\u',
  'null',
  'true',
  '1e400',
  '"x"',
  '\ud800',
  'é',
  '\u0000',
];

function match(): Record<string, unknown> {
  return {
    mode: 'tdm',
    phase: 'live',
    arena: 'belltower',
    seed: 3_141_592_653,
    phaseEndTick: 36_000,
    scoreLimit: 50,
    teamScores: [12, 9],
    winner: null,
  };
}

function rosterEntry(id: number): Record<string, unknown> {
  return {
    id,
    name: `Player ${id}`,
    team: id % 2,
    bot: id > 8,
    away: id === 3,
    eliminations: id * 3,
    timesEliminated: id,
  };
}

function hello(join: unknown, resume?: unknown): Record<string, unknown> {
  return {
    t: 'hello',
    protocol: PROTOCOL_VERSION,
    build: '2026.12.01+a1b2c3',
    world: '0123abcd89ef4567',
    name: ' Purdue Pete ',
    join,
    resume,
  };
}

const CLIENT_SEEDS = [
  hello({ kind: 'quick' }, null),
  hello({ kind: 'quick', mode: 'tdm' }),
  hello({ kind: 'room', code: 'K7QX2M' }, TOKEN),
  hello({ kind: 'create', private: true, mode: 'ffa' }),
  hello({ kind: 'create', private: false }),
  { t: 'away' },
  { t: 'back' },
  { t: 'leave' },
].map((m) => JSON.stringify(m));

const SERVER_SEEDS = [
  {
    t: 'welcome',
    protocol: PROTOCOL_VERSION,
    id: 3,
    room: 'K7QX2M',
    private: false,
    tick: 4000,
    match: match(),
    roster: Array.from({ length: MAX_PLAYERS }, (_, id) => rosterEntry(id)),
    tuning: { walkSpeed: 4.5, jump: { height: 1.2 }, weapons: [{ id: 'rifle', damage: 30 }] },
    resume: TOKEN,
  },
  { t: 'match', match: { ...match(), mode: 'ffa', phase: 'scoreboard', winner: 4 } },
  { t: 'roster', roster: [0, 5, 9].map(rosterEntry) },
  { t: 'roster', roster: [] },
].map((m) => JSON.stringify(m));

function randomValue(r: Rng, depth = 0): unknown {
  switch (r.int(depth > 1 ? 9 : 11)) {
    case 0:
      return null;
    case 1:
      return r.chance(0.5);
    case 2:
      return r.pick(NUMBERS);
    case 3:
      return r.int(2 ** 32);
    case 4:
      return r.pick(WORDS);
    case 5:
      return Array.from({ length: r.int(20) }, () => r.pick(TEXT_TOKENS)).join('');
    case 6:
      return 'x'.repeat(r.pick([1, 15, 16, 63, 64, 65, 1025]));
    case 7:
      return [];
    case 8:
      return {};
    case 9:
      return [randomValue(r, depth + 1), randomValue(r, depth + 1)];
    default:
      return own({}, r.pick(KEYS), randomValue(r, depth + 1));
  }
}

/** Sets an own enumerable property, even `__proto__`. */
function own(o: object, key: string, value: unknown): object {
  Object.defineProperty(o, key, { value, enumerable: true, writable: true, configurable: true });
  return o;
}

interface Place {
  set(value: unknown): void;
  remove(): void;
}

/** Every value inside `value`, as places to replace or remove. */
function places(value: unknown, out: Place[], objects: object[]): void {
  if (Array.isArray(value)) {
    const list: unknown[] = value;
    for (let i = 0; i < list.length; i++) {
      out.push({
        set: (v) => {
          list[i] = v;
        },
        remove: () => {
          list.splice(i, 1);
        },
      });
      places(list[i], out, objects);
    }
  } else if (typeof value === 'object' && value !== null) {
    objects.push(value);
    for (const [key, child] of Object.entries(value)) {
      out.push({
        set: (v) => own(value, key, v),
        remove: () => Reflect.deleteProperty(value, key),
      });
      places(child, out, objects);
    }
  }
}

/** One to three edits of the parsed message: add a key, or replace or remove a value. */
function mutateValue(r: Rng, json: string): string {
  const root = { message: JSON.parse(json) as unknown };
  const list: Place[] = [];
  const objects: object[] = [];
  places(root, list, objects);
  const edits = r.chance(0.6) ? 1 : r.range(2, 3);
  for (let k = 0; k < edits; k++) {
    const op = r.int(4);
    // Unknown keys leave the message valid: the validators must drop them.
    const key = r.chance(0.5) ? r.pick(UNKNOWN_KEYS) : r.pick(KEYS);
    if (op === 0) own(r.pick(objects), key, randomValue(r));
    else if (op === 1) r.pick(list).remove();
    else r.pick(list).set(randomValue(r));
  }
  return JSON.stringify(root.message) ?? 'undefined';
}

/** One to three edits of the text. */
function mutateText(r: Rng, json: string): string {
  let t = json;
  const edits = r.chance(0.6) ? 1 : r.range(2, 3);
  for (let k = 0; k < edits; k++) {
    const at = r.int(t.length + 1);
    switch (r.int(7)) {
      case 0:
        t = `${t.slice(0, at)}${t.slice(at + r.range(1, 4))}`;
        break;
      case 1:
        t = `${t.slice(0, at)}${r.pick(TEXT_TOKENS)}${t.slice(at)}`;
        break;
      case 2:
        t = `${t.slice(0, at)}${r.pick(TEXT_TOKENS)}${t.slice(at + 1)}`;
        break;
      case 3:
        t = t.slice(0, at);
        break;
      case 4: {
        const end = r.int(t.length + 1);
        t = `${t.slice(0, at)}${t.slice(Math.min(at, end), Math.max(at, end))}${t.slice(at)}`;
        break;
      }
      case 5: {
        // A key the validators must not read through the prototype chain.
        const brace = t.indexOf('{', at);
        const key = r.pick(['__proto__', 'constructor', 'hasOwnProperty']);
        const value = JSON.stringify(randomValue(r)) ?? 'null';
        if (brace >= 0) t = `${t.slice(0, brace + 1)}"${key}":${value},${t.slice(brace + 1)}`;
        break;
      }
      default:
        t = r.chance(0.5) ? `[${t}]` : JSON.stringify(t);
        break;
    }
  }
  return t;
}

/**
 * Parses `text` and, if it parses, checks that encoding is a fixed point from the first
 * encoding on. Returns whether it parsed.
 */
function checkText<M>(
  side: 'client' | 'server',
  text: string,
  parse: (raw: string) => M,
  encode: (message: M) => string,
  failures: string[],
): boolean {
  let message: M;
  try {
    message = parse(text);
  } catch (e) {
    if (!(e instanceof CodecError)) failures.push(`${side} parse ${String(e)}: ${text}`);
    return false;
  }
  try {
    const once = encode(message);
    const twice = encode(parse(once));
    if (twice !== once) failures.push(`${side} ${once} became ${twice}`);
  } catch (e) {
    // Escaping lone surrogates lengthens text, which can push a server message over its limit.
    const tooLong = e instanceof CodecError && e.code === 'length' && side === 'server';
    if (!tooLong) failures.push(`${side} encode ${String(e)}: ${text}`);
  }
  return true;
}

describe('JSON fuzzing', () => {
  it('starts from valid messages', () => {
    for (const text of CLIENT_SEEDS) expect(() => parseClientMessage(text), text).not.toThrow();
    for (const text of SERVER_SEEDS) expect(() => parseServerMessage(text), text).not.toThrow();
  });

  it(`throws nothing but CodecError for ${JSON_CASES} seeded texts`, () => {
    const r = rng(0x15_0e_c0de);
    const seeds = [...CLIENT_SEEDS, ...SERVER_SEEDS];
    const failures: string[] = [];
    let parsed = 0;
    for (let i = 0; i < JSON_CASES; i++) {
      const seed = r.pick(seeds);
      const text = r.chance(0.5) ? mutateText(r, seed) : mutateValue(r, seed);
      if (checkText('client', text, parseClientMessage, encodeClientMessage, failures)) parsed++;
      if (checkText('server', text, parseServerMessage, encodeServerMessage, failures)) parsed++;
    }
    expect(failures.slice(0, 5)).toEqual([]);
    expect(parsed).toBeGreaterThan(JSON_CASES * 0.1);
    // Nothing reached a prototype.
    expect(Object.keys(Object.prototype)).toEqual([]);
    expect(Object.hasOwn(Object.prototype, 't')).toBe(false);
  });
});
