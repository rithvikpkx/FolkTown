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
  copyDeltaSnapshot,
  createClientFrame,
  createCommandBatch,
  createDeltaSnapshot,
  createNetEvent,
  createNpcSnap,
  createPong,
  createRemotePlayer,
  createServerFrame,
  createSnapshot,
  createVehicleSnap,
  createWireCommand,
  DELTA_SNAP_MSG_TYPE,
  type DeltaSnapshot,
  decodeClientFrame,
  decodeCommands,
  decodeDeltaSnapshot,
  decodeNpcSnap,
  decodePing,
  decodePong,
  decodeRemotePlayer,
  decodeServerFrame,
  decodeSnapshot,
  decodeVehicleSnap,
  ElimCause,
  EventType,
  encodeCommand,
  encodeCommands,
  encodeDeltaSnapshot,
  encodeNpcSnap,
  encodePing,
  encodePong,
  encodeRemotePlayer,
  encodeSnapshot,
  encodeVehicleSnap,
  eventBytes,
  FULL_ROOM_P99_SNAPSHOT_BYTES,
  MAX_CLIENT_BINARY_BYTES,
  MAX_COMMANDS_PER_MESSAGE,
  MAX_DELTA_SNAPSHOT_BYTES,
  MAX_EVENTS_PER_SNAPSHOT,
  MAX_NPCS,
  MAX_OWN_STATE_BYTES,
  MAX_PLAYERS,
  MAX_SNAPSHOT_BYTES,
  MAX_VEHICLES,
  MsgType,
  messageType,
  type NetEvent,
  NO_SLOT,
  NO_WEAPON,
  NPC_SNAP_BYTES,
  type NpcSnap,
  OWN_PLAYER_MAX_BYTES,
  PING_BYTES,
  PITCH_LIMIT,
  PLAYER_SNAP_BYTES,
  PONG_BYTES,
  quantizeCommand,
  quantizeMove,
  quantizeNpcSnap,
  quantizePitch,
  quantizeRemotePlayer,
  quantizeVehicleSnap,
  quantizeViewTick,
  quantizeYaw,
  REMOTE_PLAYER_BYTES,
  type RemotePlayer,
  SNAPSHOT_HEADER_BYTES,
  type Snapshot,
  seqAfter,
  VEHICLE_SNAP_BYTES,
  type VehicleSnap,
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
    expect(PLAYER_SNAP_BYTES).toBeLessThanOrEqual(13);
    expect(OWN_PLAYER_MAX_BYTES).toBeLessThanOrEqual(144);
    expect(VEHICLE_SNAP_BYTES).toBeLessThanOrEqual(16);
    expect(NPC_SNAP_BYTES).toBeLessThanOrEqual(16);
    expect(MAX_EVENTS_PER_SNAPSHOT).toBeLessThanOrEqual(64);
  });
});

// ---------------------------------------------------------------------------------------------
// V-NET-032: VehicleSnap, NpcSnap, delta-encoded snapshots & 10-minute full-room byte budget

describe('V-NET-032 entity codecs (RemotePlayer <= 13 B, VehicleSnap <= 16 B, NpcSnap <= 16 B)', () => {
  it('round-trips standalone RemotePlayer, VehicleSnap and NpcSnap within byte limits', () => {
    const rand = mulberry32(2026_1207);
    const w = new Writer();
    const outP = createRemotePlayer();
    const outV = createVehicleSnap();
    const outN = createNpcSnap();

    for (let i = 0; i < 2000; i++) {
      const p: RemotePlayer = {
        slot: i % MAX_PLAYERS,
        x: (rand() - 0.5) * 4000,
        y: (rand() - 0.5) * 80,
        z: (rand() - 0.5) * 4000,
        yaw: (rand() - 0.5) * 12,
        pitch: (rand() - 0.5) * 4,
        crouch: rand() < 0.3,
        ads: rand() < 0.3,
        weapon: i % 2,
        inPlay: rand() < 0.9,
        attacks: Math.floor(rand() * 6) - 1,
        reloading: rand() < 0.2,
        protection: rand() < 0.2,
      };
      const pb = encodeRemotePlayer(w, p).slice();
      expect(pb.length).toBe(PLAYER_SNAP_BYTES);
      expect(pb.length).toBeLessThanOrEqual(13);
      decodeRemotePlayer(pb, outP);
      expect(outP).toEqual(quantizeRemotePlayer({ ...p }));

      const veh: VehicleSnap = {
        id: i % MAX_VEHICLES,
        kind: i % 16,
        x: (rand() - 0.5) * 4000,
        y: (rand() - 0.5) * 80,
        z: (rand() - 0.5) * 4000,
        yaw: (rand() - 0.5) * 12,
        speed: (rand() - 0.5) * 160,
        steer: (rand() - 0.5) * 2.5,
        seatMask: Math.floor(rand() * 300) - 10,
        health: Math.floor(rand() * 300) - 10,
        headlights: rand() < 0.5,
        boosting: rand() < 0.2,
        horn: rand() < 0.1,
        destroyed: rand() < 0.05,
      };
      const vb = encodeVehicleSnap(w, veh).slice();
      expect(vb.length).toBe(VEHICLE_SNAP_BYTES);
      expect(vb.length).toBeLessThanOrEqual(16);
      decodeVehicleSnap(vb, outV);
      expect(outV).toEqual(quantizeVehicleSnap({ ...veh }));

      const npc: NpcSnap = {
        id: i % MAX_NPCS,
        kind: i % 32,
        x: (rand() - 0.5) * 4000,
        y: (rand() - 0.5) * 80,
        z: (rand() - 0.5) * 4000,
        yaw: (rand() - 0.5) * 12,
        health: Math.floor(rand() * 300) - 10,
        anim: Math.floor(rand() * 20) - 2,
        alerted: rand() < 0.4,
        attacking: rand() < 0.2,
        crouching: rand() < 0.2,
        invulnerable: rand() < 0.15,
      };
      const nb = encodeNpcSnap(w, npc).slice();
      expect(nb.length).toBe(NPC_SNAP_BYTES);
      expect(nb.length).toBeLessThanOrEqual(16);
      decodeNpcSnap(nb, outN);
      expect(outN).toEqual(quantizeNpcSnap({ ...npc }));
    }
  });

  it('rejects malformed entity records with CodecError and impossible inputs with RangeError', () => {
    const w = new Writer();
    const goodVeh = encodeVehicleSnap(w, createVehicleSnap()).slice();
    const goodNpc = encodeNpcSnap(w, createNpcSnap()).slice();
    expect(
      codecError(() => decodeVehicleSnap(goodVeh.subarray(0, 15), createVehicleSnap())).code,
    ).toBe('truncated');
    expect(
      codecError(() => decodeVehicleSnap(concat(goodVeh, [0]), createVehicleSnap())).code,
    ).toBe('trailing');
    expect(
      codecError(() =>
        decodeVehicleSnap(
          edited(goodVeh, (b) => b.fill(MAX_VEHICLES, 0, 1)),
          createVehicleSnap(),
        ),
      ).code,
    ).toBe('value');
    expect(
      codecError(() =>
        decodeVehicleSnap(
          edited(goodVeh, (_, v) => v.setInt8(12, -128)),
          createVehicleSnap(),
        ),
      ).code,
    ).toBe('value');

    expect(codecError(() => decodeNpcSnap(goodNpc.subarray(0, 13), createNpcSnap())).code).toBe(
      'truncated',
    );
    expect(
      codecError(() =>
        decodeNpcSnap(
          edited(goodNpc, (b) => b.fill(MAX_NPCS, 0, 1)),
          createNpcSnap(),
        ),
      ).code,
    ).toBe('value');
    expect(
      codecError(() =>
        decodeNpcSnap(
          edited(goodNpc, (b) => b.fill(40, 1, 2)),
          createNpcSnap(),
        ),
      ).code,
    ).toBe('value');

    expect(() => encodeVehicleSnap(w, { ...createVehicleSnap(), id: MAX_VEHICLES })).toThrow(
      RangeError,
    );
    expect(() => encodeVehicleSnap(w, { ...createVehicleSnap(), kind: 16 })).toThrow(RangeError);
    expect(() => encodeNpcSnap(w, { ...createNpcSnap(), id: MAX_NPCS })).toThrow(RangeError);
    expect(() => encodeNpcSnap(w, { ...createNpcSnap(), kind: 32 })).toThrow(RangeError);
  });
});

function expectSameDeltaSnapshot(got: DeltaSnapshot, expected: DeltaSnapshot): void {
  expect(got.tick).toBe(expected.tick >>> 0);
  expect(got.ack).toBe(expected.ack >>> 0);
  expect(got.queue).toBe(Math.min(255, Math.max(0, Math.round(expected.queue))));
  expect(got.teleport).toBe(expected.teleport);
  expect(got.starved).toBe(expected.starved);
  expect(got.ownLength).toBe(expected.ownLength);
  expect(got.own.subarray(0, got.ownLength)).toEqual(expected.own.subarray(0, expected.ownLength));
  expect(got.playerCount).toBe(expected.playerCount);
  for (let i = 0; i < expected.playerCount; i++) {
    expect(item(got.players, i)).toEqual(quantizeRemotePlayer({ ...item(expected.players, i) }));
  }
  expect(got.vehicleCount).toBe(expected.vehicleCount);
  for (let i = 0; i < expected.vehicleCount; i++) {
    expect(item(got.vehicles, i)).toEqual(quantizeVehicleSnap({ ...item(expected.vehicles, i) }));
  }
  expect(got.npcCount).toBe(expected.npcCount);
  for (let i = 0; i < expected.npcCount; i++) {
    expect(item(got.npcs, i)).toEqual(quantizeNpcSnap({ ...item(expected.npcs, i) }));
  }
  expect(got.eventCount).toBe(expected.eventCount);
}

describe('V-NET-032 delta snapshot codec, packet loss recovery & malformed-frame fuzzing', () => {
  it('round-trips keyframes, unchanged/compact/full deltas, entity additions/removals, and 64 events', () => {
    const w = new Writer(MAX_DELTA_SNAPSHOT_BYTES);
    const s0 = createDeltaSnapshot();
    const s1 = createDeltaSnapshot();
    const s2 = createDeltaSnapshot();
    const clientBase = createDeltaSnapshot();
    const clientOut = createDeltaSnapshot();

    // Keyframe s0: 144 B own state, 6 players, 8 vehicles, 12 NPCs, 64 events.
    s0.tick = 100;
    s0.ack = 42;
    s0.queue = 2;
    s0.ownLength = OWN_PLAYER_MAX_BYTES;
    for (let i = 0; i < OWN_PLAYER_MAX_BYTES; i++) s0.own[i] = (i * 19 + 7) & 0xff;
    s0.playerCount = 6;
    for (let i = 0; i < 6; i++) {
      Object.assign(item(s0.players, i), {
        slot: i * 2 + 1,
        x: -200 + i * 25.5,
        y: 1.25,
        z: 100 - i * 18.75,
        yaw: -1.2 + i * 0.4,
        pitch: -0.3 + i * 0.1,
        inPlay: true,
        weapon: i % 2,
      });
    }
    s0.vehicleCount = 8;
    for (let i = 0; i < 8; i++) {
      Object.assign(item(s0.vehicles, i), {
        id: i * 2,
        kind: i % 8,
        x: -400 + i * 40,
        y: 0.5,
        z: -100 + i * 30,
        yaw: i * 0.3,
        speed: i < 2 ? 14.5 : 0,
        steer: i < 2 ? 0.25 : 0,
        seatMask: i < 2 ? 0b0011 : 0,
        health: 100,
        headlights: i % 2 === 0,
      });
    }
    s0.npcCount = 12;
    for (let i = 0; i < 12; i++) {
      Object.assign(item(s0.npcs, i), {
        id: i * 5,
        kind: i % 16,
        x: -150 + i * 12,
        y: 0,
        z: 220 - i * 8,
        yaw: -2 + i * 0.25,
        health: 100,
        anim: i % 4,
        invulnerable: i === 0,
      });
    }
    s0.eventCount = MAX_EVENTS_PER_SNAPSHOT;
    for (let i = 0; i < MAX_EVENTS_PER_SNAPSHOT; i++) {
      Object.assign(item(s0.events, i), createNetEvent(), {
        type: i % 2 === 0 ? EventType.HIT : EventType.RESPAWN,
        target: i % MAX_PLAYERS,
        actor: (i + 1) % MAX_PLAYERS,
        damage: 26,
        dir: 0.5,
      });
    }

    const keyBytes = encodeDeltaSnapshot(w, s0, null).slice();
    expect(keyBytes[0]).toBe(DELTA_SNAP_MSG_TYPE);
    decodeDeltaSnapshot(keyBytes, null, clientOut);
    expectSameDeltaSnapshot(clientOut, s0);
    copyDeltaSnapshot(clientBase, clientOut);

    // Identical tick-advance delta (all entities unchanged, own unchanged, 0 events) shrinks dramatically!
    copyDeltaSnapshot(s1, s0);
    s1.tick = 102;
    s1.ack = 44;
    s1.eventCount = 0;
    const idleBytes = encodeDeltaSnapshot(w, s1, clientBase).slice();
    expect(idleBytes.length).toBeLessThan(64);
    decodeDeltaSnapshot(idleBytes, clientBase, clientOut);
    expectSameDeltaSnapshot(clientOut, s1);

    // Mixed delta s2 relative to s0 (simulating s1 dropped in transit -> server encodes against acked s0!):
    // - Partial own-state change (3 words)
    // - Remove 1 player, add 1 new player, teleport 1 player (> 1 m jump -> full), walk 3 players (compact)
    // - Move 2 vehicles (compact), damage 1 vehicle (full), leave 5 parked (unchanged)
    // - Remove 2 NPCs, add 2 NPCs, walk 6 NPCs (compact), leave 4 NPCs idle (unchanged)
    copyDeltaSnapshot(s2, s0);
    s2.tick = 104;
    s2.ack = 46;
    s2.eventCount = 2;
    s2.own[0] = 0xfe;
    s2.own[40] = 0xaa;
    // Replace slot 3 with slot 4, teleport slot 5, nudge slot 7.
    Object.assign(item(s2.players, 1), { slot: 4, x: 55.25, y: 2.0, z: -33.5, yaw: 1.1 });
    item(s2.players, 2).x += 25.0; // large jump -> ENTITY_FULL
    item(s2.players, 3).x += 0.18; // small step -> ENTITY_COMPACT
    item(s2.players, 3).z -= 0.12;

    item(s2.vehicles, 0).x += 0.45; // compact vehicle delta
    item(s2.vehicles, 0).speed = 15.0;
    item(s2.vehicles, 1).health = 65; // health changed -> full vehicle record

    // Replace last NPC id 55 with id 60, walk NPCs 1..5
    item(s2.npcs, 11).id = 60;
    for (let i = 1; i <= 5; i++) {
      item(s2.npcs, i).x += 0.05;
      item(s2.npcs, i).z -= 0.04;
      item(s2.npcs, i).anim = 2;
    }

    const deltaBytes = encodeDeltaSnapshot(w, s2, clientBase).slice();
    expect(deltaBytes.length).toBeLessThan(keyBytes.length);
    decodeDeltaSnapshot(deltaBytes, clientBase, clientOut);
    expectSameDeltaSnapshot(clientOut, s2);

    // Wrong baseline tick or missing baseline is rejected with CodecError('value').
    expect(codecError(() => decodeDeltaSnapshot(deltaBytes, null, clientOut)).code).toBe('value');
    const staleBase = createDeltaSnapshot();
    copyDeltaSnapshot(staleBase, clientBase);
    staleBase.tick = 999;
    expect(codecError(() => decodeDeltaSnapshot(deltaBytes, staleBase, clientOut)).code).toBe(
      'value',
    );
  });

  it('throws nothing but CodecError across 5,000 mutated/random delta frames', () => {
    const rand = mulberry32(0xde17_a5ed);
    const w = new Writer(MAX_DELTA_SNAPSHOT_BYTES);
    const base = createDeltaSnapshot();
    base.tick = 50;
    base.ownLength = OWN_PLAYER_MAX_BYTES;
    base.playerCount = 4;
    for (let i = 0; i < 4; i++) item(base.players, i).slot = i;
    base.vehicleCount = 4;
    for (let i = 0; i < 4; i++) item(base.vehicles, i).id = i;
    base.npcCount = 8;
    for (let i = 0; i < 8; i++) item(base.npcs, i).id = i;

    const next = createDeltaSnapshot();
    copyDeltaSnapshot(next, base);
    next.tick = 52;
    item(next.players, 0).x += 0.1;
    item(next.vehicles, 0).x += 0.3;
    item(next.npcs, 0).x += 0.05;

    const seeds = [
      encodeDeltaSnapshot(w, base, null).slice(),
      encodeDeltaSnapshot(w, next, base).slice(),
    ];
    const out = createDeltaSnapshot();

    for (let k = 0; k < 5000; k++) {
      let buf: Uint8Array;
      if (rand() < 0.2) {
        const len = Math.floor(rand() * 260);
        buf = new Uint8Array(len);
        for (let i = 0; i < len; i++) buf[i] = Math.floor(rand() * 256);
        if (len > 0 && rand() < 0.8) buf[0] = DELTA_SNAP_MSG_TYPE;
      } else {
        const src = item(seeds, k & 1).slice();
        const op = Math.floor(rand() * 4);
        if (op === 0) {
          buf = src.subarray(0, Math.floor(rand() * src.length));
        } else if (op === 1) {
          buf = concat(src, [Math.floor(rand() * 256)]);
        } else {
          const at = Math.floor(rand() * src.length);
          if (src.length > 0) src[at] = (src[at] ?? 0) ^ (1 << Math.floor(rand() * 8));
          buf = src;
        }
      }
      try {
        decodeDeltaSnapshot(buf, rand() < 0.5 ? base : null, out);
      } catch (e) {
        expect(e instanceof CodecError, `case ${k}: ${String(e)}`).toBe(true);
      }
    }
  });
});

describe('V-NET-032 10-minute (18,000 snapshots @ 30 Hz) full-room byte budget trace', () => {
  it('maintains p99 <= 1,400 B and exact state reconstruction across 16 players, 64 NPCs, and 24 vehicles', () => {
    const SNAPSHOTS = 18_000; // 10 minutes * 60 s * 30 Hz
    const DT = 1 / 30;
    const rand = mulberry32(0x1400_b799);
    const w = new Writer(MAX_DELTA_SNAPSHOT_BYTES);

    // Simulated authoritative campus entities: 16 players, 24 vehicles, 64 NPCs.
    const px = new Float64Array(MAX_PLAYERS);
    const py = new Float64Array(MAX_PLAYERS);
    const pz = new Float64Array(MAX_PLAYERS);
    const pyaw = new Float64Array(MAX_PLAYERS);
    const pteam = new Uint8Array(MAX_PLAYERS);
    for (let i = 0; i < MAX_PLAYERS; i++) {
      const a = (i / MAX_PLAYERS) * Math.PI * 2;
      const r = i < 10 ? 45 + (i % 5) * 20 : 320 + i * 15;
      px[i] = Math.cos(a) * r;
      pz[i] = Math.sin(a) * r;
      pyaw[i] = a;
      pteam[i] = i & 1;
    }

    const vx = new Float64Array(MAX_VEHICLES);
    const vz = new Float64Array(MAX_VEHICLES);
    const vyaw = new Float64Array(MAX_VEHICLES);
    const vspeed = new Float64Array(MAX_VEHICLES);
    for (let i = 0; i < MAX_VEHICLES; i++) {
      // 6 actively driven campus vehicles, 18 parked across lots/streets.
      const a = (i / MAX_VEHICLES) * Math.PI * 2;
      const r = i < 14 ? 60 + i * 12 : 400 + i * 20;
      vx[i] = Math.cos(a) * r;
      vz[i] = Math.sin(a) * r;
      vyaw[i] = a + Math.PI / 2;
      vspeed[i] = i < 6 ? 8 + (i % 4) * 3.5 : 0;
    }

    const nx = new Float64Array(MAX_NPCS);
    const nz = new Float64Array(MAX_NPCS);
    const nyaw = new Float64Array(MAX_NPCS);
    const nspeed = new Float64Array(MAX_NPCS);
    for (let i = 0; i < MAX_NPCS; i++) {
      const a = (i / MAX_NPCS) * Math.PI * 2;
      // Spread across active arena & wider campus (~36 within 250 m relevance radius, ~28 beyond).
      const r = i < 36 ? 20 + (i % 12) * 18 : 290 + (i - 36) * 18;
      nx[i] = Math.cos(a) * r;
      nz[i] = Math.sin(a) * r;
      nyaw[i] = a;
      // Quest givers / vendors / seated students stationary (~35%), walkers/patrols moving (~65%).
      nspeed[i] = i % 3 === 0 ? 0 : 1.35 + (i % 3) * 0.45;
    }

    const current = createDeltaSnapshot();
    const ackedBaseline = createDeltaSnapshot();
    const clientDecoded = createDeltaSnapshot();
    const farTeammateCacheX = new Float64Array(MAX_PLAYERS);
    const farTeammateCacheZ = new Float64Array(MAX_PLAYERS);
    const farTeammateCacheYaw = new Float64Array(MAX_PLAYERS);
    let hasAcked = false;

    const sizes = new Uint16Array(SNAPSHOTS);
    let totalBytes = 0;
    let maxEventsObserved = 0;
    let verifiedFrames = 0;

    current.ownLength = OWN_PLAYER_MAX_BYTES;
    for (let i = 0; i < OWN_PLAYER_MAX_BYTES; i++) current.own[i] = i & 0xff;

    for (let step = 0; step < SNAPSHOTS; step++) {
      const tick = (step + 1) * 2;
      current.tick = tick;
      current.ack = step + 1;
      current.queue = step % 3;
      current.teleport = false;
      current.starved = false;

      // Advance recipient player (slot 0) and update dynamic fields of 144 B own state (~24 B active kinematics/timers).
      pyaw[0] = (pyaw[0] as number) + 0.025;
      px[0] = Math.cos((pyaw[0] as number) * 0.2) * 40;
      pz[0] = Math.sin((pyaw[0] as number) * 0.2) * 40;
      const selfX = px[0] as number;
      const selfZ = pz[0] as number;
      current.ownView.setFloat32(0, selfX, true);
      current.ownView.setFloat32(4, 0, true);
      current.ownView.setFloat32(8, selfZ, true);
      current.ownView.setFloat32(12, pyaw[0] as number, true);
      current.ownView.setUint32(16, tick, true);
      if (step % 4 === 0) current.own[20] = (step * 7) & 0xff;

      // Advance remote players (slots 1..15) with relevance filtering (250 m full rate, 5 Hz far teammates).
      let pCount = 0;
      for (let slot = 1; slot < MAX_PLAYERS; slot++) {
        const moving = (slot + Math.floor(step / 90)) % 4 !== 0;
        if (moving) {
          const yaw = (pyaw[slot] as number) + 0.03 * ((slot % 3) - 1 || 1);
          pyaw[slot] = yaw;
          px[slot] = (px[slot] as number) + Math.cos(yaw) * 4.8 * DT;
          pz[slot] = (pz[slot] as number) + Math.sin(yaw) * 4.8 * DT;
        }
        const dx = (px[slot] as number) - selfX;
        const dz = (pz[slot] as number) - selfZ;
        const near = dx * dx + dz * dz <= 250 * 250;
        const teammate = pteam[slot] === pteam[0];
        if (!near && !teammate) continue;

        if (!near && teammate && step % 6 === 0) {
          farTeammateCacheX[slot] = px[slot] as number;
          farTeammateCacheZ[slot] = pz[slot] as number;
          farTeammateCacheYaw[slot] = pyaw[slot] as number;
        }

        const outP = item(current.players, pCount++);
        outP.slot = slot;
        outP.x = near ? (px[slot] as number) : (farTeammateCacheX[slot] as number);
        outP.y = py[slot] as number;
        outP.z = near ? (pz[slot] as number) : (farTeammateCacheZ[slot] as number);
        outP.yaw = near ? (pyaw[slot] as number) : (farTeammateCacheYaw[slot] as number);
        outP.pitch = near ? 0.1 * Math.sin(step * 0.05 + slot) : 0;
        outP.crouch = slot % 5 === 0;
        outP.ads = near && step % 60 < 15 && slot % 3 === 0;
        outP.weapon = slot & 1;
        outP.inPlay = true;
        outP.attacks = near && step % 20 === slot ? 1 : 0;
        outP.reloading = false;
        outP.protection = false;
      }
      current.playerCount = pCount;

      // Advance 24 vehicles (relevant within 250 m).
      let vCount = 0;
      for (let id = 0; id < MAX_VEHICLES; id++) {
        const sp = vspeed[id] as number;
        if (sp > 0) {
          const yaw = (vyaw[id] as number) + 0.012;
          vyaw[id] = yaw;
          vx[id] = (vx[id] as number) + Math.cos(yaw) * sp * DT;
          vz[id] = (vz[id] as number) + Math.sin(yaw) * sp * DT;
        }
        const dx = (vx[id] as number) - selfX;
        const dz = (vz[id] as number) - selfZ;
        if (dx * dx + dz * dz > 250 * 250) continue;
        const outV = item(current.vehicles, vCount++);
        outV.id = id;
        outV.kind = id % 8;
        outV.x = vx[id] as number;
        outV.y = 0;
        outV.z = vz[id] as number;
        outV.yaw = vyaw[id] as number;
        outV.speed = sp;
        outV.steer = sp > 0 ? 0.15 : 0;
        outV.seatMask = sp > 0 ? 1 : 0;
        outV.health = 100;
        outV.headlights = id % 2 === 0;
        outV.boosting = false;
        outV.horn = false;
        outV.destroyed = false;
      }
      current.vehicleCount = vCount;

      // Advance 64 NPCs (relevant within 250 m).
      let nCount = 0;
      for (let id = 0; id < MAX_NPCS; id++) {
        const sp = nspeed[id] as number;
        if (sp > 0) {
          const yaw = (nyaw[id] as number) + 0.018 * (id & 1 ? 1 : -1);
          nyaw[id] = yaw;
          nx[id] = (nx[id] as number) + Math.cos(yaw) * sp * DT;
          nz[id] = (nz[id] as number) + Math.sin(yaw) * sp * DT;
        }
        const dx = (nx[id] as number) - selfX;
        const dz = (nz[id] as number) - selfZ;
        if (dx * dx + dz * dz > 250 * 250) continue;
        const outN = item(current.npcs, nCount++);
        outN.id = id;
        outN.kind = id % 16;
        outN.x = nx[id] as number;
        outN.y = 0;
        outN.z = nz[id] as number;
        outN.yaw = nyaw[id] as number;
        outN.health = 100;
        outN.anim = sp > 0 ? 1 : 0;
        outN.alerted = id >= 48 && step % 150 < 45;
        outN.attacking = false;
        outN.crouching = false;
        outN.invulnerable = id < 4;
      }
      current.npcCount = nCount;

      // Combat & match events (steady skirmishes + periodic heavy bursts up to 24 events).
      let evCount = 0;
      if (step % 90 === 45) {
        evCount = 20;
      } else if (rand() < 0.35) {
        evCount = 1 + Math.floor(rand() * 4);
      }
      current.eventCount = evCount;
      if (evCount > maxEventsObserved) maxEventsObserved = evCount;
      for (let e = 0; e < evCount; e++) {
        const ev = item(current.events, e);
        ev.type = e % 5 === 4 ? EventType.ELIMINATION : EventType.HIT;
        ev.target = (step + e) % MAX_PLAYERS;
        ev.actor = (step + e + 3) % MAX_PLAYERS;
        ev.damage = 26;
        ev.dir = 0.5;
        ev.head = e % 4 === 0;
        ev.lethal = ev.type === EventType.ELIMINATION;
        ev.cause = ElimCause.ATTACK;
        ev.weapon = e & 1;
        ev.ticks = 0;
      }

      const baselineArg = hasAcked ? ackedBaseline : null;
      const encoded = encodeDeltaSnapshot(w, current, baselineArg);
      sizes[step] = encoded.length;
      totalBytes += encoded.length;

      // Simulate 2% downstream loss; delivered packets decode cleanly and advance the acked baseline.
      if (step === 0 || rand() >= 0.02) {
        decodeDeltaSnapshot(encoded, baselineArg, clientDecoded);
        if (step % 600 === 0) {
          expectSameDeltaSnapshot(clientDecoded, current);
        } else if (
          clientDecoded.tick !== current.tick ||
          clientDecoded.playerCount !== current.playerCount ||
          clientDecoded.vehicleCount !== current.vehicleCount ||
          clientDecoded.npcCount !== current.npcCount
        ) {
          throw new Error(`mismatch at snapshot ${step}`);
        }
        copyDeltaSnapshot(ackedBaseline, clientDecoded);
        hasAcked = true;
        verifiedFrames++;
      }
    }

    const sorted = Array.from(sizes).sort((a, b) => a - b);
    const p50 = sorted[Math.floor(SNAPSHOTS * 0.5)] ?? 0;
    const p99 = sorted[Math.floor(SNAPSHOTS * 0.99)] ?? 0;
    const meanBytesPerSec = totalBytes / 600;

    expect(verifiedFrames).toBeGreaterThan(17_000);
    expect(maxEventsObserved).toBeLessThanOrEqual(MAX_EVENTS_PER_SNAPSHOT);
    expect(p50).toBeLessThan(800);
    expect(p99).toBeLessThanOrEqual(FULL_ROOM_P99_SNAPSHOT_BYTES);
    // Also stays comfortably within V-NET-031's <= 15 KB/s mean downstream budget!
    expect(meanBytesPerSec).toBeLessThanOrEqual(15 * 1024);
  });
});
