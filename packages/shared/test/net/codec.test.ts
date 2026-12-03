/**
 * Binary codec: exact round trips, the bit-identical quantisation the client predicts with,
 * snapshot sizes, encoder clamps and refusals, and the error every malformed frame raises.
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
  createNetEvent,
  createPong,
  createServerFrame,
  createSnapshot,
  createWireCommand,
  decodeClientFrame,
  decodeCommands,
  decodePing,
  decodePong,
  decodeServerFrame,
  decodeSnapshot,
  ElimCause,
  EventType,
  encodeCommand,
  encodeCommands,
  encodePing,
  encodePong,
  encodeSnapshot,
  eventBytes,
  MAX_CLIENT_BINARY_BYTES,
  MAX_COMMANDS_PER_MESSAGE,
  MAX_EVENTS_PER_SNAPSHOT,
  MAX_OWN_STATE_BYTES,
  MAX_PLAYERS,
  MAX_SNAPSHOT_BYTES,
  MsgType,
  messageType,
  type NetEvent,
  NO_SLOT,
  NO_WEAPON,
  PING_BYTES,
  PITCH_LIMIT,
  PONG_BYTES,
  quantizeCommand,
  quantizeMove,
  quantizePitch,
  quantizeViewTick,
  quantizeYaw,
  REMOTE_PLAYER_BYTES,
  type RemotePlayer,
  SNAPSHOT_HEADER_BYTES,
  type Snapshot,
  seqAfter,
  type WireCommand,
  Writer,
} from '../../src/net/index.ts';

/** The sim's PlayerState size (`PLAYER_STATE_BYTES`, packages/sim/src/saltline/state.ts). */
const OWN_STATE_BYTES = 144;
const COMMAND_KEYS = ['seq', 'moveX', 'moveZ', 'yaw', 'pitch', 'buttons', 'viewTick'] as const;

/** A small seeded generator (mulberry32), so every run sees the same values. */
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

function codecError(fn: () => unknown): CodecError {
  try {
    fn();
  } catch (e) {
    if (e instanceof CodecError) return e;
    throw e;
  }
  throw new Error('expected a CodecError');
}

function command(fields: Partial<WireCommand> = {}): WireCommand {
  return { ...createWireCommand(), ...fields };
}

/** Field by field with `Object.is`, so −0 and NaN differences count. */
function expectSameCommand(actual: WireCommand, expected: WireCommand): void {
  for (const key of COMMAND_KEYS) expect(actual[key], key).toBe(expected[key]);
}

/** A copy of `bytes`, edited. */
function edited(bytes: Uint8Array, edit: (b: Uint8Array, v: DataView) => void): Uint8Array {
  const b = bytes.slice();
  edit(b, new DataView(b.buffer));
  return b;
}

function concat(bytes: Uint8Array, extra: readonly number[]): Uint8Array {
  const b = new Uint8Array(bytes.length + extra.length);
  b.set(bytes);
  b.set(extra, bytes.length);
  return b;
}

function hex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** A snapshot with a 144 B own block, `players` others (slots 1..) and `events`. */
function busySnapshot(players: number, events: readonly Partial<NetEvent>[] = []): Snapshot {
  const s = createSnapshot();
  s.tick = 0xffff_fffe;
  s.ack = 123_456;
  s.queue = 3;
  s.teleport = true;
  s.starved = false;
  s.ownLength = OWN_STATE_BYTES;
  for (let i = 0; i < OWN_STATE_BYTES; i++) s.own[i] = (i * 37 + 11) & 0xff;
  s.playerCount = players;
  for (let i = 0; i < players; i++) {
    Object.assign(item(s.players, i), {
      slot: i + 1,
      x: -1520 + i * 123.456,
      y: -9 + i * 2.25,
      z: 511 - i * 98.7,
      yaw: -3 + i * 0.4,
      pitch: -1.4 + i * 0.18,
      crouch: i % 2 === 0,
      ads: i % 3 === 0,
      weapon: i % 2,
      inPlay: i % 5 !== 0,
      attacks: i % 4,
      reloading: i % 7 === 0,
      protection: i % 6 === 0,
    } satisfies Partial<RemotePlayer>);
  }
  s.eventCount = events.length;
  for (let i = 0; i < events.length; i++) {
    Object.assign(item(s.events, i), createNetEvent(), events[i]);
  }
  return s;
}

const FOUR_EVENTS: readonly Partial<NetEvent>[] = [
  { type: EventType.HIT, target: 0, actor: 3, damage: 34.6, dir: 1, head: true },
  { type: EventType.HIT, target: 3, actor: 0, damage: 12, dir: -2.5, lethal: true },
  { type: EventType.ELIMINATION, target: 3, actor: 0, cause: ElimCause.ATTACK, weapon: 1 },
  { type: EventType.RESPAWN, target: 7 },
];

function remotePitch(pitch: number): number {
  const c = Math.min(Math.max(pitch, -PITCH_LIMIT), PITCH_LIMIT);
  return Math.round(c * (127 / PITCH_LIMIT)) * (PITCH_LIMIT / 127);
}

function expectPlayerDecoded(got: RemotePlayer, sent: RemotePlayer): void {
  expect(got.slot).toBe(sent.slot);
  expect(got.x).toBe(Math.round(sent.x * 256) / 256);
  expect(got.y).toBe(Math.round(sent.y * 256) / 256);
  expect(got.z).toBe(Math.round(sent.z * 256) / 256);
  expect(got.yaw).toBe(quantizeYaw(sent.yaw));
  expect(got.pitch).toBe(remotePitch(sent.pitch));
  expect(got.crouch).toBe(sent.crouch);
  expect(got.ads).toBe(sent.ads);
  expect(got.weapon).toBe(sent.weapon);
  expect(got.inPlay).toBe(sent.inPlay);
  expect(got.attacks).toBe(Math.min(Math.max(Math.round(sent.attacks), 0), 3));
  expect(got.reloading).toBe(sent.reloading);
  expect(got.protection).toBe(sent.protection);
}

describe('quantisation', () => {
  it('rounds move axes to 127 steps and clamps them to ±1', () => {
    expect(quantizeMove(1)).toBe(1);
    expect(quantizeMove(-1)).toBe(-1);
    expect(quantizeMove(0.5)).toBe(64 / 127);
    expect(quantizeMove(5)).toBe(1);
    expect(quantizeMove(Number.NEGATIVE_INFINITY)).toBe(-1);
    expect(quantizeMove(Number.NaN)).toBe(0);
    expect(quantizeMove(-0.001)).toBe(0);
  });

  it('wraps yaw to [−π, π) in 65,536 steps per turn', () => {
    expect(quantizeYaw(0)).toBe(0);
    expect(quantizeYaw(Math.PI / 2)).toBe(Math.PI / 2);
    expect(quantizeYaw(Math.PI)).toBe(-Math.PI);
    expect(quantizeYaw(-Math.PI)).toBe(-Math.PI);
    expect(quantizeYaw(2 * Math.PI + 0.1)).toBe(quantizeYaw(0.1));
    expect(Math.abs(quantizeYaw(0.1) - 0.1)).toBeLessThanOrEqual(Math.PI / 65_536);
    for (const yaw of [7, -7, 1e6, -1e6, 1e15, Number.NaN, Number.POSITIVE_INFINITY]) {
      const q = quantizeYaw(yaw);
      expect(q >= -Math.PI && q < Math.PI, String(yaw)).toBe(true);
    }
    expect(quantizeYaw(Number.NaN)).toBe(0);
    expect(quantizeYaw(Number.POSITIVE_INFINITY)).toBe(0);
    expect(quantizeYaw(-1e-9)).toBe(0);
  });

  it('clamps pitch to ±1.5 rad in steps of 1/16384 rad', () => {
    expect(quantizePitch(1.5)).toBe(1.5);
    expect(quantizePitch(-1.5)).toBe(-1.5);
    expect(quantizePitch(0.25)).toBe(0.25);
    expect(quantizePitch(2)).toBe(PITCH_LIMIT);
    expect(quantizePitch(Number.NEGATIVE_INFINITY)).toBe(-PITCH_LIMIT);
    expect(quantizePitch(Number.NaN)).toBe(0);
    expect(quantizePitch(-1e-9)).toBe(0);
  });

  it('keeps viewTick to a 256th of a tick, wrapped to u32', () => {
    expect(quantizeViewTick(1234)).toBe(1234);
    expect(quantizeViewTick(1234.5)).toBe(1234.5);
    expect(quantizeViewTick(1234.3)).toBe(1234 + 77 / 256);
    expect(quantizeViewTick(-0.5)).toBe(2 ** 32 - 0.5);
    expect(quantizeViewTick(2 ** 32 + 3.25)).toBe(3.25);
    expect(quantizeViewTick(Number.NaN)).toBe(0);
    expect(quantizeViewTick(Number.POSITIVE_INFINITY)).toBe(0);
  });

  it('quantizeCommand rounds every field in place and is idempotent', () => {
    const cmd = command({
      seq: -1,
      moveX: 0.3,
      moveZ: -2,
      yaw: 7,
      pitch: -1.6,
      buttons: 0x1ff,
      viewTick: 99.9,
    });
    expect(quantizeCommand(cmd)).toBe(cmd);
    const expected = command({
      seq: 0xffff_ffff,
      moveX: quantizeMove(0.3),
      moveZ: -1,
      yaw: quantizeYaw(7),
      pitch: -1.5,
      buttons: 0xff,
      viewTick: quantizeViewTick(99.9),
    });
    expectSameCommand(cmd, expected);
    expectSameCommand(quantizeCommand({ ...cmd }), expected);
  });
});

describe('commands', () => {
  it('decode to exactly what quantizeCommand predicts', () => {
    const rand = mulberry32(1);
    const specials = [0, -0, 1, -1, 0.5, 1.5, -1.5, Math.PI, -Math.PI, 1e300, -1e300];
    const odd = [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, ...specials];
    const pick = (scale: number): number =>
      rand() < 0.2 ? item(odd, Math.floor(rand() * odd.length)) : (rand() * 2 - 1) * scale;
    const w = new Writer();
    const list = new Writer();
    const out = createCommandBatch();
    for (let i = 0; i < 5000; i++) {
      const cmd = command({
        seq: rand() < 0.1 ? 0xffff_ffff : Math.floor(rand() * 2 ** 32),
        moveX: pick(1.2),
        moveZ: pick(1.2),
        yaw: pick(20),
        pitch: pick(2),
        buttons: Math.floor(rand() * 512),
        viewTick: pick(1e5) + 1e5,
      });
      const before = { ...cmd };
      const bytes = encodeCommand(w, cmd);
      expect(bytes.length).toBe(COMMAND_HEADER_BYTES + COMMAND_BYTES);
      expect(encodeCommands(list, [cmd])).toEqual(bytes);
      expect(decodeCommands(bytes, out)).toBe(1);
      expectSameCommand(cmd, before);
      expectSameCommand(item(out, 0), quantizeCommand({ ...cmd }));
    }
  });

  it('carries 1–8 commands with consecutive seqs, wrapping at 2^32', () => {
    const w = new Writer(MAX_CLIENT_BINARY_BYTES);
    const out = createCommandBatch();
    for (let n = 1; n <= MAX_COMMANDS_PER_MESSAGE; n++) {
      const cmds = Array.from({ length: n }, (_, i) =>
        command({ seq: (0xffff_fffd + i) >>> 0, moveX: i / 8, yaw: i, viewTick: 100 + i / 3 }),
      );
      const bytes = encodeCommands(w, cmds);
      expect(bytes.length).toBe(COMMAND_HEADER_BYTES + n * COMMAND_BYTES);
      expect(bytes.length).toBeLessThanOrEqual(MAX_CLIENT_BINARY_BYTES);
      expect(decodeCommands(bytes, out)).toBe(n);
      for (let i = 0; i < n; i++) {
        expectSameCommand(item(out, i), quantizeCommand({ ...item(cmds, i) }));
      }
    }
    expect(item(out, 3).seq).toBe(0);
  });

  it('encodes a prefix of a list, and one command as 18 B', () => {
    const w = new Writer();
    const cmds = [1, 2, 3, 4, 5].map((seq) => command({ seq, moveZ: -1 }));
    expect(encodeCommands(w, cmds, 2).length).toBe(COMMAND_HEADER_BYTES + 2 * COMMAND_BYTES);
    const one = encodeCommands(w, cmds, 1).slice();
    expect(encodeCommand(w, item(cmds, 0))).toEqual(one);
  });

  it('lay out every byte as documented', () => {
    const w = new Writer();
    const first = command({
      seq: 0xffff_ffff,
      moveX: 1,
      moveZ: -0.5,
      yaw: Math.PI / 2,
      pitch: -0.25,
      buttons: 0xa5,
      viewTick: 0x0102_0304 + 0.75,
    });
    const second = command({
      seq: 0,
      moveX: -1,
      yaw: -Math.PI,
      pitch: 1.5,
      viewTick: 2 ** 32 - 0.5,
    });
    // Type, count, first seq; then per command moveX, moveZ, yaw, pitch, buttons, viewTick and
    // its 256ths. Little-endian.
    const header = '01 02 ffffffff';
    const one = '7f c1 0040 00f0 a5 04030201 c0';
    const two = '81 00 0080 0060 00 ffffffff 80';
    expect(hex(encodeCommands(w, [first, second]))).toBe(
      `${header}${one}${two}`.replaceAll(' ', ''),
    );
    expect(hex(encodeCommand(w, first))).toBe(`01 01 ffffffff${one}`.replaceAll(' ', ''));
  });

  it('order seqs across the 2^32 wrap with seqAfter', () => {
    const cases: [number, number, boolean][] = [
      [1, 0, true],
      [0, 0, false],
      [0, 1, false],
      [0, 0xffff_ffff, true],
      [0xffff_ffff, 0, false],
      [5, 0xffff_fffb, true],
      [0xffff_fffb, 5, false],
      [0x7fff_ffff, 0, true],
      [0x8000_0000, 0, false],
      [0x8000_0000, 1, true],
    ];
    for (const [a, b, after] of cases) expect(seqAfter(a, b), `${a} after ${b}`).toBe(after);
    const rand = mulberry32(7);
    for (let i = 0; i < 1000; i++) {
      const b = Math.floor(rand() * 2 ** 32);
      const a = (b + 1 + Math.floor(rand() * 0x7fff_ffff)) >>> 0;
      expect([seqAfter(a, b), seqAfter(b, a), seqAfter(a, a)]).toEqual([true, false, false]);
    }
  });

  it('refuses impossible command lists with RangeError', () => {
    const w = new Writer();
    const many = Array.from({ length: 9 }, (_, i) => command({ seq: i + 1 }));
    expect(() => encodeCommands(w, [command({ seq: 5 }), command({ seq: 7 })])).toThrow(RangeError);
    expect(() => encodeCommands(w, [])).toThrow(RangeError);
    expect(() => encodeCommands(w, [command()], 2)).toThrow(RangeError);
    expect(() => encodeCommands(w, many)).toThrow(RangeError);
    expect(() => decodeCommands(encodeCommands(w, many, 2), [createWireCommand()])).toThrow(
      RangeError,
    );
  });

  it('rejects malformed command messages with CodecError', () => {
    const good = encodeCommands(new Writer(), [command({ seq: 1 }), command({ seq: 2 })]).slice();
    const out = createCommandBatch();
    const cases: [string, Uint8Array, CodecErrorCode][] = [
      ['empty', new Uint8Array(0), 'truncated'],
      ['wrong type', edited(good, (b) => b.fill(MsgType.PING, 0, 1)), 'type'],
      ['short header', good.subarray(0, 5), 'truncated'],
      ['no commands', edited(good, (b) => b.fill(0, 1, 2)), 'value'],
      ['nine commands', edited(good, (b) => b.fill(9, 1, 2)), 'value'],
      ['count over the body', edited(good, (b) => b.fill(3, 1, 2)), 'truncated'],
      ['short body', good.subarray(0, good.length - 1), 'truncated'],
      ['trailing byte', concat(good, [0]), 'trailing'],
      ['moveX −128', edited(good, (_, v) => v.setInt8(6, -128)), 'value'],
      ['moveZ −128, second command', edited(good, (_, v) => v.setInt8(19, -128)), 'value'],
      ['pitch over 1.5', edited(good, (_, v) => v.setInt16(10, 24_577, true)), 'value'],
      ['pitch under −1.5', edited(good, (_, v) => v.setInt16(22, -24_577, true)), 'value'],
    ];
    for (const [what, bytes, code] of cases) {
      expect(codecError(() => decodeCommands(bytes, out)).code, what).toBe(code);
    }
  });

  it('leaves the out-objects untouched when a message is bad', () => {
    const bad = encodeCommands(new Writer(), [command({ seq: 1 }), command({ seq: 2 })]).slice();
    new DataView(bad.buffer).setInt16(22, 30_000, true);
    const out = createCommandBatch();
    const sentinel = command({ seq: 77, moveX: 0.5, viewTick: 9 });
    Object.assign(item(out, 0), sentinel);
    expect(codecError(() => decodeCommands(bad, out)).code).toBe('value');
    expectSameCommand(item(out, 0), sentinel);
  });
});

describe('ping and pong', () => {
  it('round-trip', () => {
    const w = new Writer();
    const ping = encodePing(w, 12_345.678);
    expect(ping.length).toBe(PING_BYTES);
    expect(decodePing(ping)).toBe(12_345.678);
    const pong = encodePong(w, 12_345.678, 2 ** 32 + 7, 0.5);
    expect(pong.length).toBe(PONG_BYTES);
    expect(decodePong(pong, createPong())).toEqual({ clientTime: 12_345.678, tick: 7, phase: 0.5 });
  });

  it('clamps the pong phase to 0..255/256', () => {
    const w = new Writer();
    const cases: [number, number][] = [
      [0, 0],
      [0.25, 0.25],
      [0.999, 255 / 256],
      [1, 255 / 256],
      [7, 255 / 256],
      [-1, 0],
      [Number.NaN, 0],
    ];
    for (const [phase, expected] of cases) {
      expect(decodePong(encodePong(w, 1, 2, phase), createPong()).phase, String(phase)).toBe(
        expected,
      );
    }
  });

  it('refuses non-finite times', () => {
    const w = new Writer();
    expect(() => encodePing(w, Number.NaN)).toThrow(RangeError);
    expect(() => encodePong(w, Number.POSITIVE_INFINITY, 0, 0)).toThrow(RangeError);
    const ping = edited(encodePing(w, 1), (_, v) => v.setFloat64(1, Number.NaN, true));
    const pong = edited(encodePong(w, 1, 2, 0), (_, v) => v.setFloat64(1, -Infinity, true));
    expect(codecError(() => decodePing(ping)).code).toBe('value');
    expect(codecError(() => decodePong(pong, createPong())).code).toBe('value');
  });

  it('rejects wrong types and lengths', () => {
    const w = new Writer();
    const ping = encodePing(w, 1).slice();
    const pong = encodePong(w, 1, 2, 0).slice();
    expect(codecError(() => decodePing(ping.subarray(0, 8))).code).toBe('truncated');
    expect(codecError(() => decodePing(concat(ping, [0]))).code).toBe('trailing');
    expect(codecError(() => decodePing(pong)).code).toBe('type');
    expect(codecError(() => decodePong(pong.subarray(0, 13), createPong())).code).toBe('truncated');
    expect(codecError(() => decodePong(concat(pong, [0]), createPong())).code).toBe('trailing');
    expect(codecError(() => decodePong(ping, createPong())).code).toBe('type');
  });
});

describe('snapshots', () => {
  it('round-trip every field', () => {
    const events: Partial<NetEvent>[] = [
      ...FOUR_EVENTS,
      { type: EventType.ELIMINATION, target: 2, cause: ElimCause.FALL, head: false },
      { type: EventType.PROTECTION_END, target: 9 },
      { type: EventType.ARENA_EDGE, target: 4, ticks: 300 },
      { type: EventType.ARENA_EDGE, target: 4, ticks: 0 },
    ];
    const sent = busySnapshot(15, events);
    sent.starved = true;
    const out = createSnapshot();
    decodeSnapshot(encodeSnapshot(new Writer(), sent), out);

    expect(out.tick).toBe(0xffff_fffe);
    expect(out.ack).toBe(123_456);
    expect(out.queue).toBe(3);
    expect(out.teleport).toBe(true);
    expect(out.starved).toBe(true);
    expect(out.ownLength).toBe(OWN_STATE_BYTES);
    expect(out.own.subarray(0, OWN_STATE_BYTES)).toEqual(sent.own.subarray(0, OWN_STATE_BYTES));
    expect(out.ownView.buffer).toBe(out.own.buffer);
    expect(out.playerCount).toBe(15);
    for (let i = 0; i < 15; i++) expectPlayerDecoded(item(out.players, i), item(sent.players, i));
    expect(out.eventCount).toBe(events.length);
    const reset = { ...createNetEvent(), actor: NO_SLOT, weapon: NO_WEAPON };
    expect(out.events.slice(0, events.length)).toEqual([
      {
        ...reset,
        type: EventType.HIT,
        target: 0,
        actor: 3,
        damage: 35,
        dir: (41 * Math.PI) / 128,
        head: true,
      },
      {
        ...reset,
        type: EventType.HIT,
        target: 3,
        actor: 0,
        damage: 12,
        dir: (-102 * Math.PI) / 128,
        lethal: true,
      },
      {
        ...reset,
        type: EventType.ELIMINATION,
        target: 3,
        actor: 0,
        cause: ElimCause.ATTACK,
        weapon: 1,
      },
      { ...reset, type: EventType.RESPAWN, target: 7 },
      { ...reset, type: EventType.ELIMINATION, target: 2, cause: ElimCause.FALL },
      { ...reset, type: EventType.PROTECTION_END, target: 9 },
      { ...reset, type: EventType.ARENA_EDGE, target: 4, ticks: 300 },
      { ...reset, type: EventType.ARENA_EDGE, target: 4 },
    ]);
  });

  it('fit 16 players, the 144 B own state and a few events in under 400 B', () => {
    const bytes = encodeSnapshot(new Writer(), busySnapshot(MAX_PLAYERS - 1, FOUR_EVENTS));
    const expected =
      SNAPSHOT_HEADER_BYTES +
      1 +
      OWN_STATE_BYTES +
      1 +
      (MAX_PLAYERS - 1) * REMOTE_PLAYER_BYTES +
      1 +
      FOUR_EVENTS.reduce((sum, e) => sum + eventBytes(e.type ?? 0), 0);
    expect(bytes.length).toBe(expected);
    expect(bytes.length).toBe(373);
    expect(bytes.length).toBeLessThan(400);
  });

  it('encode the largest possible snapshot within MAX_SNAPSHOT_BYTES', () => {
    const s = busySnapshot(MAX_PLAYERS);
    for (let i = 0; i < MAX_PLAYERS; i++) item(s.players, i).slot = i;
    s.ownLength = MAX_OWN_STATE_BYTES;
    s.eventCount = MAX_EVENTS_PER_SNAPSHOT;
    for (const e of s.events) Object.assign(e, { type: EventType.HIT, target: 1, actor: 2 });
    const bytes = encodeSnapshot(new Writer(), s);
    expect(bytes.length).toBe(861);
    expect(bytes.length).toBeLessThanOrEqual(MAX_SNAPSHOT_BYTES);
    const out = decodeSnapshot(bytes, createSnapshot());
    expect(out.playerCount).toBe(MAX_PLAYERS);
    expect(out.eventCount).toBe(MAX_EVENTS_PER_SNAPSHOT);
    expect(out.ownLength).toBe(MAX_OWN_STATE_BYTES);
  });

  it('encode an empty snapshot in 14 B', () => {
    const s = createSnapshot();
    const bytes = encodeSnapshot(new Writer(), s);
    expect(bytes.length).toBe(SNAPSHOT_HEADER_BYTES + 3);
    const out = decodeSnapshot(bytes, busySnapshot(4, FOUR_EVENTS));
    expect([out.ownLength, out.playerCount, out.eventCount]).toEqual([0, 0, 0]);
  });

  it('clamp continuous values to their ranges', () => {
    const s = busySnapshot(4, [
      { type: EventType.HIT, target: 1, actor: NO_SLOT, damage: 300, dir: Math.PI },
      { type: EventType.HIT, target: 1, actor: 2, damage: -5, dir: Number.NaN },
      { type: EventType.ARENA_EDGE, target: 1, ticks: 70_000 },
    ]);
    s.queue = 300;
    Object.assign(item(s.players, 0), { x: 1e9, y: 500, z: -1e9, pitch: 9, attacks: 7 });
    Object.assign(item(s.players, 1), { x: Number.NaN, y: -500, z: Number.NaN, pitch: -9 });
    Object.assign(item(s.players, 2), { attacks: -2, yaw: Number.POSITIVE_INFINITY });
    const out = decodeSnapshot(encodeSnapshot(new Writer(), s), createSnapshot());
    expect(out.queue).toBe(255);
    const [a, b, c] = out.players;
    expect([a?.x, a?.y, a?.z, a?.pitch, a?.attacks]).toEqual([
      (2 ** 23 - 1) / 256,
      32_767 / 256,
      -32_768,
      1.5,
      3,
    ]);
    expect([b?.x, b?.y, b?.z, b?.pitch]).toEqual([0, -128, 0, -1.5]);
    expect([c?.attacks, c?.yaw]).toEqual([0, 0]);
    const [hit, low, edge] = out.events;
    expect([hit?.actor, hit?.damage, hit?.dir]).toEqual([NO_SLOT, 255, -Math.PI]);
    expect([low?.damage, low?.dir]).toEqual([0, 0]);
    expect(edge?.ticks).toBe(0xffff);
  });

  it('refuse impossible snapshots with RangeError', () => {
    const w = new Writer();
    const refuse = (what: string, edit: (s: Snapshot) => void): void => {
      const s = busySnapshot(3, FOUR_EVENTS);
      edit(s);
      expect(() => encodeSnapshot(w, s), what).toThrow(RangeError);
    };
    refuse('slots not increasing', (s) => {
      item(s.players, 1).slot = item(s.players, 0).slot;
    });
    refuse('slot 16', (s) => {
      item(s.players, 2).slot = 16;
    });
    refuse('weapon 2', (s) => {
      item(s.players, 0).weapon = 2;
    });
    refuse('17 players', (s) => {
      s.playerCount = 17;
    });
    refuse('65 events', (s) => {
      s.eventCount = 65;
    });
    refuse('256 B own state', (s) => {
      s.ownLength = 256;
    });
    refuse('fractional count', (s) => {
      s.playerCount = 1.5;
    });
    refuse('unknown event type', (s) => {
      item(s.events, 0).type = 9 as EventType;
    });
    refuse('event target 16', (s) => {
      item(s.events, 0).target = 16;
    });
    refuse('event actor 16', (s) => {
      item(s.events, 0).actor = 16;
    });
    refuse('elimination cause 4', (s) => {
      item(s.events, 2).cause = 4 as ElimCause;
    });
    refuse('elimination weapon 2', (s) => {
      item(s.events, 2).weapon = 2;
    });
    expect(() => encodeSnapshot(new Writer(128), busySnapshot(15, FOUR_EVENTS))).toThrow(
      RangeError,
    );
  });

  it('reset event fields that the type does not use', () => {
    const elimination = {
      type: EventType.ELIMINATION,
      target: 1,
      actor: 2,
      cause: ElimCause.OTHER,
    };
    const out = decodeSnapshot(
      encodeSnapshot(new Writer(), busySnapshot(0, [elimination])),
      createSnapshot(),
    );
    const respawn = { type: EventType.RESPAWN, target: 5 };
    decodeSnapshot(encodeSnapshot(new Writer(), busySnapshot(0, [respawn])), out);
    expect(item(out.events, 0)).toEqual({
      ...createNetEvent(),
      type: EventType.RESPAWN,
      target: 5,
    });
  });

  it('reject malformed snapshots with CodecError', () => {
    const events: Partial<NetEvent>[] = [
      { type: EventType.HIT, target: 1, actor: 2, damage: 10 },
      { type: EventType.ELIMINATION, target: 1, actor: 2, weapon: 0 },
    ];
    const good = encodeSnapshot(new Writer(), busySnapshot(2, events)).slice();
    const P = SNAPSHOT_HEADER_BYTES + 1 + OWN_STATE_BYTES + 1;
    const E = P + 2 * REMOTE_PLAYER_BYTES + 1;
    const set = (offset: number, value: number) =>
      edited(good, (b) => b.fill(value, offset, offset + 1));
    const cases: [string, Uint8Array, CodecErrorCode][] = [
      ['wrong type', set(0, MsgType.PONG), 'type'],
      ['unknown flag', set(10, 4), 'value'],
      ['own state past the end', set(SNAPSHOT_HEADER_BYTES, 250), 'truncated'],
      ['17 players', set(P - 1, 17), 'value'],
      ['player count past the end', set(P - 1, 9), 'truncated'],
      ['repeated slot', set(P + REMOTE_PLAYER_BYTES, good[P] ?? 0), 'value'],
      ['slot 16', set(P, 16), 'value'],
      ['pitch −128', set(P + 11, 0x80), 'value'],
      ['65 events', set(E - 1, 65), 'value'],
      ['event count past the end', set(E - 1, 3), 'truncated'],
      ['event type 0', set(E, 0), 'value'],
      ['event type 6', set(E, 6), 'value'],
      ['event target 16', set(E + 1, 16), 'value'],
      ['event actor 16', set(E + 2, 16), 'value'],
      ['unknown hit flag', set(E + 5, 4), 'value'],
      ['elimination cause 4', set(E + 9, 4), 'value'],
      ['elimination weapon 2', set(E + 10, 2), 'value'],
      ['unknown elimination flag', set(E + 11, 2), 'value'],
      ['trailing byte', concat(good, [0]), 'trailing'],
      [
        'over 1024 B',
        edited(new Uint8Array(MAX_SNAPSHOT_BYTES + 1), (b) => b.fill(MsgType.SNAP, 0, 1)),
        'length',
      ],
    ];
    for (const [what, bytes, code] of cases) {
      expect(codecError(() => decodeSnapshot(bytes, createSnapshot())).code, what).toBe(code);
    }
    expect(decodeSnapshot(set(E + 2, NO_SLOT), createSnapshot()).events[0]?.actor).toBe(NO_SLOT);
    for (let length = 0; length < good.length; length++) {
      const prefix = good.subarray(0, length);
      expect(codecError(() => decodeSnapshot(prefix, createSnapshot())).code, `${length}`).toBe(
        'truncated',
      );
    }
  });
});

describe('frames', () => {
  const w = new Writer();
  const cmd = encodeCommands(w, [command({ seq: 4 }), command({ seq: 5 })]).slice();
  const ping = encodePing(w, 99).slice();
  const pong = encodePong(w, 99, 1000, 0.5).slice();
  const snap = encodeSnapshot(w, busySnapshot(2, FOUR_EVENTS)).slice();

  it('name their type in byte 0', () => {
    expect([cmd, ping, snap, pong].map((b) => messageType(b))).toEqual([
      MsgType.CMD,
      MsgType.PING,
      MsgType.SNAP,
      MsgType.PONG,
    ]);
    expect(codecError(() => messageType(new Uint8Array(0))).code).toBe('truncated');
    expect(codecError(() => messageType(Uint8Array.of(3))).code).toBe('type');
  });

  it('dispatch client frames on the server', () => {
    const frame = createClientFrame();
    expect(decodeClientFrame(cmd, frame)).toBe(MsgType.CMD);
    expect([frame.type, frame.commandCount, frame.commands[1]?.seq]).toEqual([MsgType.CMD, 2, 5]);
    expect(decodeClientFrame(ping, frame)).toBe(MsgType.PING);
    expect([frame.type, frame.clientTime]).toEqual([MsgType.PING, 99]);
    // The size limit comes first: a busy snapshot is over 128 B, an empty one is not.
    expect(codecError(() => decodeClientFrame(snap, frame)).code).toBe('length');
    const smallSnap = encodeSnapshot(w, createSnapshot()).slice();
    expect(codecError(() => decodeClientFrame(smallSnap, frame)).code).toBe('type');
    expect(codecError(() => decodeClientFrame(pong, frame)).code).toBe('type');
    expect(codecError(() => decodeClientFrame(Uint8Array.of(99), frame)).code).toBe('type');
    expect(codecError(() => decodeClientFrame(new Uint8Array(0), frame)).code).toBe('truncated');
    const big = new Uint8Array(MAX_CLIENT_BINARY_BYTES + 1).fill(MsgType.CMD, 0, 1);
    expect(codecError(() => decodeClientFrame(big, frame)).code).toBe('length');
  });

  it('dispatch server frames on the client', () => {
    const frame = createServerFrame();
    expect(decodeServerFrame(snap, frame)).toBe(MsgType.SNAP);
    expect([frame.type, frame.snapshot.playerCount, frame.snapshot.eventCount]).toEqual([
      MsgType.SNAP,
      2,
      4,
    ]);
    expect(decodeServerFrame(pong, frame)).toBe(MsgType.PONG);
    expect([frame.type, frame.pong.tick, frame.pong.phase]).toEqual([MsgType.PONG, 1000, 0.5]);
    expect(codecError(() => decodeServerFrame(cmd, frame)).code).toBe('type');
    expect(codecError(() => decodeServerFrame(ping, frame)).code).toBe('type');
    expect(codecError(() => decodeServerFrame(new Uint8Array(0), frame)).code).toBe('truncated');
  });

  it('report bytes after a whole message as trailing and only oversize frames as length', () => {
    // The server closes with 1009 (frame too big) for `length` and 1002 for `trailing`.
    const client = createClientFrame();
    const server = createServerFrame();
    const one = encodeCommand(w, command({ seq: 1 })).slice();
    const eight = encodeCommands(
      w,
      Array.from({ length: MAX_COMMANDS_PER_MESSAGE }, (_, i) => command({ seq: i + 1 })),
    ).slice();
    /** `bytes` and then zeros, `length` bytes in all. */
    const padTo = (bytes: Uint8Array, length: number): Uint8Array => {
      const b = new Uint8Array(length);
      b.set(bytes);
      return b;
    };
    const clientCases: [string, Uint8Array, CodecErrorCode][] = [
      ['one command and a byte (19 B)', concat(one, [0]), 'trailing'],
      ['a ping and a byte', concat(ping, [0]), 'trailing'],
      ['eight commands, padded to the limit', padTo(eight, MAX_CLIENT_BINARY_BYTES), 'trailing'],
      [
        'eight commands, padded past the limit',
        padTo(eight, MAX_CLIENT_BINARY_BYTES + 1),
        'length',
      ],
    ];
    for (const [what, bytes, code] of clientCases) {
      expect(codecError(() => decodeClientFrame(bytes, client)).code, what).toBe(code);
    }
    const serverCases: [string, Uint8Array, CodecErrorCode][] = [
      ['a snapshot and a byte', concat(snap, [0]), 'trailing'],
      ['a pong and a byte', concat(pong, [0]), 'trailing'],
      ['a snapshot, padded to the limit', padTo(snap, MAX_SNAPSHOT_BYTES), 'trailing'],
      ['a snapshot, padded past the limit', padTo(snap, MAX_SNAPSHOT_BYTES + 1), 'length'],
    ];
    for (const [what, bytes, code] of serverCases) {
      expect(codecError(() => decodeServerFrame(bytes, server)).code, what).toBe(code);
    }
  });

  it('decode from an ArrayBuffer, an offset view or a DataView', () => {
    const reference = decodeSnapshot(snap, createSnapshot());
    const padded = new Uint8Array(snap.length + 10);
    padded.set(snap, 7);
    const forms: BinaryInput[] = [
      snap.slice().buffer,
      padded.subarray(7, 7 + snap.length),
      new DataView(padded.buffer, 7, snap.length),
    ];
    for (const form of forms) expect(decodeSnapshot(form, createSnapshot())).toEqual(reference);
  });

  it('reject input that is not binary', () => {
    for (const bad of ['text', null, undefined, 42, {}]) {
      const input = bad as unknown as BinaryInput;
      expect(codecError(() => messageType(input)).code, String(bad)).toBe('type');
      expect(codecError(() => decodeClientFrame(input, createClientFrame())).code).toBe('type');
      expect(codecError(() => decodeServerFrame(input, createServerFrame())).code).toBe('type');
    }
  });
});

describe('Writer', () => {
  it('returns cached views of one buffer, overwritten by the next encode', () => {
    const w = new Writer();
    expect(w.capacity).toBe(MAX_SNAPSHOT_BYTES);
    const first = encodePing(w, 1);
    const second = encodePing(w, 2);
    expect(second).toBe(first);
    expect(first.buffer).toBe(w.bytes.buffer);
    expect(decodePing(first)).toBe(2);
    expect(w.output(5)).toBe(w.output(5));
  });

  it('refuses capacities outside 128..65536 and lengths outside the buffer', () => {
    for (const capacity of [127, 65_537, 200.5]) {
      expect(() => new Writer(capacity), String(capacity)).toThrow(RangeError);
    }
    expect(new Writer(128).capacity).toBe(128);
    const w = new Writer(128);
    expect(() => w.output(129)).toThrow(RangeError);
    expect(() => w.output(-1)).toThrow(RangeError);
  });
});

describe('sizes', () => {
  it('match the documented layouts', () => {
    expect(eventBytes(EventType.HIT)).toBe(6);
    expect(eventBytes(EventType.ELIMINATION)).toBe(6);
    expect(eventBytes(EventType.RESPAWN)).toBe(2);
    expect(eventBytes(EventType.PROTECTION_END)).toBe(2);
    expect(eventBytes(EventType.ARENA_EDGE)).toBe(4);
    expect(eventBytes(0)).toBe(0);
    expect(eventBytes(6)).toBe(0);
    const largestCommands = COMMAND_HEADER_BYTES + MAX_COMMANDS_PER_MESSAGE * COMMAND_BYTES;
    expect(largestCommands).toBe(102);
    expect(largestCommands).toBeLessThanOrEqual(MAX_CLIENT_BINARY_BYTES);
    const largestSnapshot =
      SNAPSHOT_HEADER_BYTES +
      3 +
      MAX_OWN_STATE_BYTES +
      MAX_PLAYERS * REMOTE_PLAYER_BYTES +
      MAX_EVENTS_PER_SNAPSHOT * 6;
    expect(largestSnapshot).toBe(861);
    expect(largestSnapshot).toBeLessThanOrEqual(MAX_SNAPSHOT_BYTES);
  });
});
