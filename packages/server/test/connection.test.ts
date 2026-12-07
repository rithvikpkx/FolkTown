import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CloseCode,
  COMMAND_BURST,
  COMMAND_HEADER_BYTES,
  createPong,
  createSnapshot,
  createWireCommand,
  decodePong,
  decodeSnapshot,
  encodeCommands,
  encodePing,
  encodePong,
  encodeSnapshot,
  type HelloMessage,
  MsgType,
  PITCH_LIMIT,
  PROTOCOL_VERSION,
  parseClientMessage,
  parseServerMessage,
  type WelcomeMessage,
  type WireCommand,
  Writer,
} from '@folktown/shared/net';
import { Btn } from '@folktown/sim/saltline';
import { describe, expect, it } from 'vitest';
import {
  CLOSE_GRACE_MS,
  Connection,
  type ConnectionOptions,
  DROP_GAP_MS,
  FRAME_BURST,
  KNOWN_BUTTONS_MASK,
  sanitizeCommand,
  type WireSocket,
  worldMatches,
} from '../src/connection.ts';
import { type ClientLink, createStubRoomFactory, type RoomHandle } from '../src/contracts.ts';
import { silentLogger } from '../src/log.ts';
import { Metrics } from '../src/metrics.ts';
import { type JoinParams, type JoinResult, type Lobby, Rooms, type Session } from '../src/rooms.ts';
import type { TickerClock } from '../src/ticker.ts';

const WORLD = 'ab'.repeat(32);

class FakeClock implements TickerClock {
  t = 0;
  private timers: { at: number; fn: () => void; id: number }[] = [];
  private nextId = 1;

  now(): number {
    return this.t;
  }

  setTimeout(fn: () => void, ms: number): unknown {
    const id = this.nextId++;
    this.timers.push({ at: this.t + ms, fn, id });
    return id;
  }

  clearTimeout(handle: unknown): void {
    this.timers = this.timers.filter((t) => t.id !== handle);
  }

  advance(ms: number): void {
    const end = this.t + ms;
    for (;;) {
      this.timers.sort((a, b) => a.at - b.at || a.id - b.id);
      const next = this.timers[0];
      if (next === undefined || next.at > end) break;
      this.timers.shift();
      this.t = Math.max(this.t, next.at);
      next.fn();
    }
    this.t = Math.max(this.t, end);
  }
}

class FakeSocket implements WireSocket {
  readyState = 1;
  bufferedAmount = 0;
  readonly sent: (Buffer | string)[] = [];
  closed: { code: number; reason: string } | null = null;
  terminated = false;
  pings = 0;

  send(data: Buffer | string): void {
    this.sent.push(data);
  }

  close(code: number, reason: string): void {
    this.closed ??= { code, reason };
    this.readyState = 2;
  }

  terminate(): void {
    this.terminated = true;
    this.readyState = 3;
  }

  ping(): void {
    this.pings++;
  }

  texts(): string[] {
    return this.sent.filter((d): d is string => typeof d === 'string');
  }

  binaries(): Buffer[] {
    return this.sent.filter((d): d is Buffer => typeof d !== 'string');
  }
}

function stubRoom(): RoomHandle {
  return createStubRoomFactory()({
    code: 'ABC234',
    isPrivate: false,
    botFill: 0,
    seed: 1,
    now: () => 0,
    log: silentLogger,
  });
}

class FakeSession implements Session {
  readonly room: RoomHandle = stubRoom();
  readonly slot = 3;
  readonly token = 'resume-token-0123456789';
  current = true;
  readonly seqs: number[] = [];
  readonly calls: string[] = [];

  commands(cmds: readonly WireCommand[], count: number): void {
    this.calls.push(`commands ${count}`);
    for (let i = 0; i < count; i++) this.seqs.push((cmds[i] as WireCommand).seq);
  }

  away(): void {
    this.calls.push('away');
  }

  back(): void {
    this.calls.push('back');
  }

  leave(): void {
    this.calls.push('leave');
    this.current = false;
  }

  dropped(): void {
    if (!this.current) return;
    this.calls.push('dropped');
    this.current = false;
  }
}

class FakeLobby implements Lobby {
  readonly session = new FakeSession();
  readonly joins: JoinParams[] = [];
  result: ((link: ClientLink, params: JoinParams) => JoinResult) | null = null;

  join(link: ClientLink, params: JoinParams): JoinResult {
    this.joins.push(params);
    return this.result ? this.result(link, params) : { ok: true, session: this.session };
  }
}

interface Setup {
  clock: FakeClock;
  socket: FakeSocket;
  metrics: Metrics;
  conn: Connection;
  closedCalls: () => number;
}

function setup(
  lobby: Lobby,
  overrides: Partial<ConnectionOptions> = {},
  clock = new FakeClock(),
): Setup {
  const socket = new FakeSocket();
  const metrics = overrides.metrics ?? new Metrics(() => clock.now());
  let closedCalls = 0;
  const conn = new Connection(socket, {
    id: 1,
    address: '203.0.113.9',
    lobby,
    metrics,
    log: silentLogger,
    clock,
    worldHash: WORLD,
    clientBuilds: [],
    phase: () => 0.5,
    onClosed: () => closedCalls++,
    ...overrides,
  });
  return { clock, socket, metrics, conn, closedCalls: () => closedCalls };
}

function hello(overrides: Partial<Record<keyof HelloMessage, unknown>> = {}): string {
  return JSON.stringify({
    t: 'hello',
    protocol: PROTOCOL_VERSION,
    build: 'dev',
    world: WORLD,
    name: 'Boiler',
    join: { kind: 'quick' },
    resume: null,
    ...overrides,
  });
}

const writer = new Writer(128);

function text(conn: Connection, value: string): void {
  conn.onMessage(Buffer.from(value, 'utf8'), false);
}

function binary(conn: Connection, bytes: Uint8Array): void {
  conn.onMessage(Buffer.from(bytes), true);
}

function cmdFrame(first: number, count = 1): Uint8Array {
  const cmds = Array.from({ length: count }, (_, i) => ({
    ...createWireCommand(),
    seq: (first + i) >>> 0,
  }));
  return encodeCommands(writer, cmds, count);
}

function joined(overrides: Partial<ConnectionOptions> = {}) {
  const lobby = new FakeLobby();
  const s = setup(lobby, overrides);
  text(s.conn, hello());
  expect(s.conn.awaitingHello).toBe(false);
  return { ...s, lobby, session: lobby.session };
}

describe('worldMatches', () => {
  it('accepts the full hash or a prefix of 8 or more digits', () => {
    expect(worldMatches(WORLD, WORLD)).toBe(true);
    expect(worldMatches(WORLD.slice(0, 8), WORLD)).toBe(true);
    expect(worldMatches(WORLD.slice(0, 7), WORLD)).toBe(false);
    expect(worldMatches('cd'.repeat(32), WORLD)).toBe(false);
  });
});

describe('hello', () => {
  it('seats a valid hello with the cleaned name', () => {
    const lobby = new FakeLobby();
    const { conn, socket } = setup(lobby);
    text(conn, hello({ name: '  Boiler   Up ', join: { kind: 'room', code: 'ABC234' } }));
    expect(lobby.joins).toEqual([
      { join: { kind: 'room', code: 'ABC234' }, resume: null, name: 'Boiler Up' },
    ]);
    expect(conn.awaitingHello).toBe(false);
    expect(conn.currentSession).toBe(lobby.session);
    expect(socket.closed).toBeNull();
  });

  it('closes with 4000 when no hello arrives within 5 s', () => {
    const { conn, socket, clock, metrics } = setup(new FakeLobby());
    clock.advance(4999);
    expect(socket.closed).toBeNull();
    clock.advance(1);
    expect(socket.closed?.code).toBe(CloseCode.BAD_HELLO);
    expect(metrics.rejected.get('hello-timeout')).toBe(1);
    expect(conn.open).toBe(false);
  });

  it('does not time out after a hello', () => {
    const { socket, clock } = joined();
    clock.advance(10_000);
    expect(socket.closed).toBeNull();
  });

  it.each([
    ['a binary first frame', null, 'bad-hello'],
    ['text that is not JSON', 'hello?', 'bad-hello'],
    [
      'a hello with a missing field',
      JSON.stringify({ t: 'hello', protocol: PROTOCOL_VERSION }),
      'bad-hello',
    ],
    ['another message first', JSON.stringify({ t: 'away' }), 'bad-hello'],
    ['an oversize hello', hello({ build: 'x'.repeat(2000) }), 'bad-hello'],
    ['a name too short after cleaning', hello({ name: ' a ' }), 'name'],
    ['a name too long', hello({ name: 'n'.repeat(30) }), 'name'],
  ])('closes with 4000 for %s', (_label, frame, metric) => {
    const lobby = new FakeLobby();
    const { conn, socket, metrics } = setup(lobby);
    if (frame === null) binary(conn, cmdFrame(1));
    else text(conn, frame);
    expect(socket.closed?.code).toBe(CloseCode.BAD_HELLO);
    expect(metrics.rejected.get(metric)).toBe(1);
    expect(lobby.joins).toEqual([]);
  });

  it('closes with 4002 for another protocol version', () => {
    const { conn, socket, metrics } = setup(new FakeLobby());
    text(conn, hello({ protocol: PROTOCOL_VERSION + 1 }));
    expect(socket.closed?.code).toBe(CloseCode.VERSION_MISMATCH);
    expect(metrics.rejected.get('protocol')).toBe(1);
  });

  it('checks the build only when CLIENT_BUILDS is set', () => {
    const a = setup(new FakeLobby(), { clientBuilds: ['1.2.0', '1.2.1'] });
    text(a.conn, hello({ build: '1.1.9' }));
    expect(a.socket.closed?.code).toBe(CloseCode.VERSION_MISMATCH);
    expect(a.metrics.rejected.get('build')).toBe(1);

    const b = setup(new FakeLobby(), { clientBuilds: ['1.2.0', '1.2.1'] });
    text(b.conn, hello({ build: '1.2.1' }));
    expect(b.socket.closed).toBeNull();

    const c = setup(new FakeLobby());
    text(c.conn, hello({ build: 'anything' }));
    expect(c.socket.closed).toBeNull();
  });

  it('closes with 4003 for another world, and accepts a hash prefix', () => {
    const a = setup(new FakeLobby());
    text(a.conn, hello({ world: 'cd'.repeat(32) }));
    expect(a.socket.closed?.code).toBe(CloseCode.WORLD_MISMATCH);
    expect(a.metrics.rejected.get('world')).toBe(1);

    const b = setup(new FakeLobby());
    text(b.conn, hello({ world: WORLD.slice(0, 12) }));
    expect(b.socket.closed).toBeNull();
  });

  it("closes with the lobby's code when it can't seat the hello", () => {
    const lobby = new FakeLobby();
    lobby.result = () => ({
      ok: false,
      code: CloseCode.ROOM_FULL,
      reason: 'room full',
      metric: 'room-full',
    });
    const { conn, socket, metrics } = setup(lobby);
    text(conn, hello());
    expect(socket.closed).toEqual({ code: CloseCode.ROOM_FULL, reason: 'room full' });
    expect(metrics.rejected.get('room-full')).toBe(1);
  });

  it('closes with 1011 when seating throws', () => {
    const lobby = new FakeLobby();
    lobby.result = () => {
      throw new Error('boom');
    };
    const { conn, socket } = setup(lobby);
    text(conn, hello());
    expect(socket.closed?.code).toBe(CloseCode.INTERNAL_ERROR);
  });
});

describe('frames after the hello', () => {
  it('passes new commands and drops seqs already passed on', () => {
    const { conn, session } = joined();
    binary(conn, cmdFrame(1, 3));
    binary(conn, cmdFrame(2, 4)); // 2..5: only 4 and 5 are new
    binary(conn, cmdFrame(4, 2)); // nothing new
    expect(session.seqs).toEqual([1, 2, 3, 4, 5]);
    expect(session.calls).toEqual(['commands 3', 'commands 2']);
  });

  it('follows seqs across the u32 wrap', () => {
    const { conn, session } = joined();
    binary(conn, cmdFrame(0x7fff_fff0));
    binary(conn, cmdFrame(0xc000_0000));
    binary(conn, cmdFrame(0xffff_fffe, 3)); // …fffe, …ffff, 0
    binary(conn, cmdFrame(1));
    binary(conn, cmdFrame(0xffff_ffff)); // old
    expect(session.seqs).toEqual([0x7fff_fff0, 0xc000_0000, 0xffff_fffe, 0xffff_ffff, 0, 1]);
  });

  it('allows one command per tick in bursts of COMMAND_BURST, keeping the newest', () => {
    const { conn, session, metrics, clock } = joined();
    const seqs = (from: number, to: number) =>
      Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);
    // Frames of 8 until the bucket runs dry, with a frame to spare: 40 commands for a burst of 30.
    const sent = (Math.ceil(COMMAND_BURST / 8) + 1) * 8;
    for (let seq = 1; seq <= sent; seq += 8) binary(conn, cmdFrame(seq, 8));
    // Whole frames while the tokens last, then the newest of the frame that runs out.
    const whole = Math.floor(COMMAND_BURST / 8) * 8;
    const rest = COMMAND_BURST - whole;
    expect(session.seqs).toEqual([...seqs(1, whole), ...seqs(whole + 9 - rest, whole + 8)]);
    expect(metrics.dropped).toBe(sent - COMMAND_BURST);
    expect(metrics.drops).toMatchObject({ commands: sent - COMMAND_BURST, frames: 0, afterGap: 0 });
    clock.advance(1000 / 60);
    binary(conn, cmdFrame(sent + 1, 2)); // one token: the newer of the two
    expect(session.seqs.slice(COMMAND_BURST)).toEqual([sent + 2]);
  });

  it('answers pings with the room tick and phase, two a second in bursts of 8', () => {
    const { conn, socket, session, metrics } = joined();
    const times = { bots: 0, sim: 0, snapshots: 0, sends: 0 };
    session.room.step(times);
    session.room.step(times);
    socket.sent.length = 0;
    for (let i = 0; i < 10; i++) binary(conn, encodePing(writer, 1000 + i));
    const pongs = socket.binaries();
    expect(pongs).toHaveLength(8);
    const pong = decodePong(pongs[0] as Buffer, createPong());
    expect(pong).toEqual({ clientTime: 1000, tick: 2, phase: 0.5 });
    expect((pongs[0] as Buffer)[0]).toBe(MsgType.PONG);
    expect(metrics.dropped).toBe(2);
    expect(metrics.drops).toMatchObject({ pings: 2, frames: 0, afterGap: 0 });
  });

  it('passes away and back, rate limited, and never drops leave', () => {
    const { conn, session, socket } = joined();
    for (let i = 0; i < 6; i++) {
      text(conn, '{"t":"away"}');
      text(conn, '{"t":"back"}');
    }
    expect(session.calls).toHaveLength(10);
    text(conn, '{"t":"leave"}');
    expect(session.calls.at(-1)).toBe('leave');
    expect(socket.closed).toEqual({ code: CloseCode.NORMAL, reason: 'left' });
  });

  it.each([
    ['an oversize binary frame', () => new Uint8Array(129).fill(1), CloseCode.MESSAGE_TOO_BIG],
    ['an unknown binary type', () => Uint8Array.of(9, 0, 0), CloseCode.PROTOCOL_ERROR],
    ['a truncated command message', () => cmdFrame(1, 2).slice(0, 20), CloseCode.PROTOCOL_ERROR],
    [
      'a command message with a trailing byte',
      () => Uint8Array.of(...cmdFrame(1, 2), 0),
      CloseCode.PROTOCOL_ERROR,
    ],
  ])('closes for %s', (_label, frame, code) => {
    const { conn, socket, session } = joined();
    binary(conn, frame());
    expect(socket.closed?.code).toBe(code);
    expect(session.calls).toEqual(['dropped']);
  });

  it.each([
    ['a second hello', hello()],
    ['text that is not JSON', 'nope'],
    ['an unknown message', '{"t":"shout"}'],
  ])('closes with 1002 for %s', (_label, frame) => {
    const { conn, socket } = joined();
    text(conn, frame);
    expect(socket.closed?.code).toBe(CloseCode.PROTOCOL_ERROR);
  });

  it('closes with 4007 after 5 s of flooding', () => {
    const { conn, socket, clock, metrics } = joined();
    let seq = 1;
    let closedAt = -1;
    for (let t = 0; t <= 6000 && closedAt < 0; t += 50) {
      for (let i = 0; i < 5; i++) {
        binary(conn, cmdFrame(seq, 8));
        seq += 8;
      }
      if (socket.closed) closedAt = clock.t;
      clock.advance(50);
    }
    expect(socket.closed?.code).toBe(CloseCode.RATE_LIMIT);
    expect(closedAt).toBeGreaterThanOrEqual(4000);
    expect(closedAt).toBeLessThanOrEqual(5000);
    expect(metrics.closed.get(String(CloseCode.RATE_LIMIT))).toBe(1);
  });

  it('closes a frame flood with 4007 too', () => {
    const { conn, socket, clock } = joined();
    for (let t = 0; t <= 6000 && !socket.closed; t += 10) {
      for (let i = 0; i < 10; i++) binary(conn, encodePing(writer, t));
      clock.advance(10);
    }
    expect(socket.closed?.code).toBe(CloseCode.RATE_LIMIT);
  });

  it('only trims a burst after a stall', () => {
    const { conn, socket, clock, session } = joined();
    let seq = 1;
    for (let i = 0; i < 600; i++) binary(conn, cmdFrame(seq++));
    for (let t = 0; t < 10_000; t += 50) {
      clock.advance(50);
      binary(conn, cmdFrame(seq, 3));
      seq += 3;
    }
    expect(socket.closed).toBeNull();
    expect(session.seqs.at(-1)).toBe(seq - 1);
  });

  it('counts drops by limit, and those in the backlog a stall releases as afterGap', () => {
    const { conn, socket, clock, metrics, session } = joined();
    let seq = 1;
    // A second of play at 60 frames a second, one command each, drops nothing.
    for (let i = 0; i < 60; i++) {
      binary(conn, cmdFrame(seq++));
      clock.advance(1000 / 60);
    }
    expect(metrics.dropped).toBe(0);
    // Then a second without frames, and its 60 frames in three reads 1 ms apart: the frame
    // bucket (full again) passes the oldest FRAME_BURST of them.
    clock.advance(1000);
    for (let i = 0; i < 60; i++) {
      if (i > 0 && i % 20 === 0) clock.advance(1);
      binary(conn, cmdFrame(seq++));
    }
    const backlog = 60 - FRAME_BURST;
    expect(metrics.drops).toEqual({
      frames: backlog,
      commands: 0,
      pings: 0,
      control: 0,
      afterGap: backlog,
    });
    expect(session.seqs).toHaveLength(60 + FRAME_BURST);
    // Steady frames for longer than DROP_GAP_MS, then a ping flood: not after a gap.
    for (let t = 0; t <= DROP_GAP_MS; t += 50) {
      clock.advance(50);
      binary(conn, cmdFrame(seq++));
    }
    for (let i = 0; i < 10; i++) binary(conn, encodePing(writer, i));
    expect(metrics.drops).toMatchObject({ frames: backlog, pings: 2, afterGap: backlog });
    expect(metrics.dropped).toBe(backlog + 2);
    expect(socket.closed).toBeNull();
  });
});

describe('the link', () => {
  it('copies binary frames before sending', () => {
    const { conn, socket, metrics } = joined();
    const bytes = Uint8Array.of(1, 2, 3);
    conn.sendBinary(bytes);
    bytes[0] = 9;
    expect([...(socket.binaries()[0] as Buffer)]).toEqual([1, 2, 3]);
    expect(metrics.bytesOut).toBe(3);
  });

  it('sends checked JSON, and nothing once closed', () => {
    const { conn, socket } = joined();
    conn.sendJson({ t: 'roster', roster: [] });
    expect(socket.texts()).toEqual(['{"t":"roster","roster":[]}']);
    conn.close(CloseCode.NORMAL, 'bye');
    conn.sendText('{"t":"roster","roster":[]}');
    conn.sendBinary(Uint8Array.of(1));
    expect(socket.sent).toHaveLength(1);
    expect(conn.open).toBe(false);
  });

  it('cuts a socket that stops reading, holding the seat', () => {
    const { conn, socket, session, metrics } = joined();
    socket.bufferedAmount = 2 * 1024 * 1024;
    conn.sendBinary(Uint8Array.of(1));
    expect(socket.terminated).toBe(true);
    expect(socket.sent).toHaveLength(0);
    expect(session.calls).toEqual(['dropped']);
    expect(metrics.closed.get('backpressure')).toBe(1);
  });

  it('cuts a socket that misses two keepalive pings', () => {
    const { conn, socket, metrics } = joined();
    conn.heartbeat();
    conn.onPong();
    conn.heartbeat();
    conn.heartbeat();
    expect(socket.terminated).toBe(false);
    expect(socket.pings).toBe(3);
    conn.heartbeat();
    expect(socket.terminated).toBe(true);
    expect(metrics.closed.get('keepalive')).toBe(1);
  });

  it('holds the seat when the peer closes, and reports the close once', () => {
    const { conn, session, closedCalls } = joined();
    conn.onSocketClose();
    conn.onSocketClose();
    expect(session.calls).toEqual(['dropped']);
    expect(closedCalls()).toBe(1);
  });

  it('records frames ws refused', () => {
    const { conn, session, metrics } = joined();
    conn.onError(
      Object.assign(new RangeError('Max payload size exceeded'), {
        code: 'WS_ERR_UNSUPPORTED_MESSAGE_LENGTH',
      }),
    );
    expect(metrics.closed.get('1009')).toBe(1);
    expect(session.calls).toEqual(['dropped']);
  });

  it('closes once, and cuts the socket if the close handshake stalls', () => {
    const { conn, socket, clock, metrics } = joined();
    conn.close(CloseCode.SERVER_RESTART, 'server restarting');
    conn.close(CloseCode.NORMAL, 'again');
    expect(socket.closed).toEqual({ code: CloseCode.SERVER_RESTART, reason: 'server restarting' });
    expect(metrics.closed.get('1012')).toBe(1);
    clock.advance(CLOSE_GRACE_MS - 1);
    expect(socket.terminated).toBe(false);
    clock.advance(1);
    expect(socket.terminated).toBe(true);
  });

  it('does not cut a socket whose close finished', () => {
    const { conn, socket, clock } = joined();
    conn.close(CloseCode.NORMAL, 'bye');
    conn.onSocketClose();
    clock.advance(CLOSE_GRACE_MS);
    expect(socket.terminated).toBe(false);
  });
});

describe('with rooms and the stub room', () => {
  function world() {
    const clock = new FakeClock();
    const metrics = new Metrics(() => clock.now());
    let n = 0;
    const rooms = new Rooms({
      factory: createStubRoomFactory(),
      log: silentLogger,
      metrics,
      maxRooms: 4,
      botFill: 0,
      now: () => clock.now(),
      randomToken: () => `token-${String(++n).padStart(18, '0')}`,
    });
    return { clock, metrics, rooms };
  }

  it('welcomes, sends snapshots, and lets a resume take the seat over', () => {
    const { clock, metrics, rooms } = world();
    const a = setup(rooms, { metrics }, clock);
    text(a.conn, hello());
    const welcome = parseServerMessage(a.socket.texts()[0] as string) as WelcomeMessage;
    expect(welcome).toMatchObject({ t: 'welcome', protocol: PROTOCOL_VERSION, id: 0 });
    rooms.step();
    rooms.step();
    const snap = decodeSnapshot(a.socket.binaries()[0] as Buffer, createSnapshot());
    expect(snap.teleport).toBe(true);

    const b = setup(rooms, { metrics }, clock);
    text(b.conn, hello({ resume: welcome.resume }));
    expect(a.socket.closed?.code).toBe(CloseCode.TAKEOVER);
    const again = parseServerMessage(b.socket.texts()[0] as string) as WelcomeMessage;
    expect(again.id).toBe(0);
    expect(again.resume).not.toBe(welcome.resume);
    expect(rooms.playerCount()).toBe(1);
  });

  it('holds a dropped seat for a resume', () => {
    const { clock, metrics, rooms } = world();
    const a = setup(rooms, { metrics }, clock);
    text(a.conn, hello());
    const welcome = parseServerMessage(a.socket.texts()[0] as string) as WelcomeMessage;
    a.conn.onSocketClose();
    expect(rooms.describe()[0]).toMatchObject({ held: 1, connected: 0 });
    clock.advance(10_000);
    const b = setup(rooms, { metrics }, clock);
    text(b.conn, hello({ resume: welcome.resume }));
    expect(rooms.describe()[0]).toMatchObject({ held: 0, connected: 1 });
  });
});

const THIS_DIR = dirname(fileURLToPath(import.meta.url));
const SHARED_NET_DIR = resolve(THIS_DIR, '../../shared/src/net');

function extractInterfaceProperties(source: string, interfaceName: string): string[] {
  const re = new RegExp(`export interface ${interfaceName}\\s*\\{([\\s\\S]*?)\\n\\}`, 'm');
  const m = re.exec(source);
  if (!m) throw new Error(`Interface ${interfaceName} not found`);
  const body = m[1] ?? '';
  const props: string[] = [];
  for (const line of body.split('\n')) {
    const trimmed = line.trim();
    if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) continue;
    const propMatch = /^(?:readonly\s+)?([A-Za-z0-9_]+)\??\s*:/.exec(trimmed);
    if (propMatch?.[1]) props.push(propMatch[1]);
  }
  return props;
}

describe('V-NET-014 & V-NET-022: server authority audit and command validation', () => {
  it('V-NET-014: protocol audit confirms no client-to-server message or command carries position, health, hit or damage fields', () => {
    const protocolSrc = readFileSync(resolve(SHARED_NET_DIR, 'protocol.ts'), 'utf8');
    const codecSrc = readFileSync(resolve(SHARED_NET_DIR, 'codec.ts'), 'utf8');

    // Verify ClientMessage union contains only HelloMessage | AwayMessage | BackMessage | LeaveMessage
    const unionMatch = /export type ClientMessage\s*=\s*([^;]+);/.exec(protocolSrc);
    expect(unionMatch).not.toBeNull();
    const clientTypes = (unionMatch?.[1] ?? '')
      .split('|')
      .map((s) => s.trim())
      .filter(Boolean);
    expect(clientTypes).toEqual(['HelloMessage', 'AwayMessage', 'BackMessage', 'LeaveMessage']);

    // Verify MsgType client-to-server ids (< 16) are strictly CMD and PING
    const clientMsgIds = Object.entries(MsgType).filter(([, code]) => code < 16);
    expect(clientMsgIds).toEqual([
      ['CMD', 1],
      ['PING', 2],
    ]);

    const forbiddenFields = new Set([
      'pos',
      'position',
      'x',
      'y',
      'z',
      'vel',
      'velocity',
      'health',
      'hp',
      'maxHealth',
      'hit',
      'hits',
      'damage',
      'kills',
      'eliminations',
      'score',
      'teamScores',
      'ammo',
    ]);

    for (const iface of clientTypes) {
      const fields = extractInterfaceProperties(protocolSrc, iface);
      expect(fields.length).toBeGreaterThan(0);
      for (const field of fields) {
        expect(forbiddenFields.has(field)).toBe(false);
      }
    }

    const wireCmdFields = extractInterfaceProperties(codecSrc, 'WireCommand');
    expect(wireCmdFields).toEqual(['seq', 'moveX', 'moveZ', 'yaw', 'pitch', 'buttons', 'viewTick']);
    for (const field of wireCmdFields) {
      expect(forbiddenFields.has(field)).toBe(false);
    }

    // Extra forged authority fields injected into hello are stripped by parseClientMessage
    const parsedHello = parseClientMessage(
      JSON.stringify({
        t: 'hello',
        protocol: PROTOCOL_VERSION,
        build: 'dev',
        world: WORLD,
        name: 'Honest',
        join: { kind: 'quick' },
        resume: null,
        pos: [100, 0, -50],
        health: 999,
        damage: 500,
        hit: { target: 1 },
      }),
    );
    expect(Object.keys(parsedHello).sort()).toEqual([
      'build',
      'join',
      'name',
      'protocol',
      'resume',
      't',
      'world',
    ]);
  });

  it('V-NET-014: rejects forged client position, hit, damage and server-snapshot frames with 1002 without mutating room state', () => {
    const forgedTextFrames = [
      JSON.stringify({ t: 'pos', x: 500, y: 20, z: -300 }),
      JSON.stringify({ t: 'position', pos: [500, 20, -300], health: 250 }),
      JSON.stringify({ t: 'hit', target: 0, damage: 100, head: true }),
      JSON.stringify({ t: 'damage', target: 0, amount: 999 }),
    ];

    for (const forged of forgedTextFrames) {
      const { conn, socket, session } = joined();
      text(conn, forged);
      expect(socket.closed).toEqual({ code: CloseCode.PROTOCOL_ERROR, reason: 'bad message' });
      expect(session.seqs).toEqual([]);
      expect(session.calls).toEqual(['dropped']);
    }

    const forgedSnap = encodeSnapshot(writer, createSnapshot()).slice();
    const forgedPong = encodePong(writer, 1234, 10, 0).slice();
    for (const forgedBin of [forgedSnap, forgedPong]) {
      const { conn, socket, session } = joined();
      binary(conn, forgedBin);
      expect(socket.closed).toEqual({ code: CloseCode.PROTOCOL_ERROR, reason: 'bad frame' });
      expect(session.seqs).toEqual([]);
      expect(session.calls).toEqual(['dropped']);
    }
  });

  it('V-NET-022: sanitizeCommand clamps oversized move axes, NaN/out-of-range angles and unknown buttons, and Connection counts invalid commands', () => {
    // 1. Valid command passes untouched
    const clean: WireCommand = {
      seq: 7,
      moveX: -0.5,
      moveZ: 1,
      yaw: 1.25,
      pitch: -0.75,
      buttons: Btn.SPRINT | Btn.ATTACK,
      viewTick: 120.5,
    };
    expect(sanitizeCommand(clean)).toBe(true);
    expect(clean.buttons & ~KNOWN_BUTTONS_MASK).toBe(0);

    // 2. Oversized move axes, out-of-range yaw & pitch, and unknown button bits are clamped
    const over: WireCommand = {
      seq: 8,
      moveX: 42,
      moveZ: -99,
      yaw: Math.PI * 5,
      pitch: 3.1,
      buttons: 0xff00 | Btn.SPRINT | Btn.JUMP,
      viewTick: 100,
    };
    expect(sanitizeCommand(over)).toBe(false);
    expect(over.moveX).toBe(1);
    expect(over.moveZ).toBe(-1);
    expect(over.yaw).toBeGreaterThanOrEqual(-Math.PI);
    expect(over.yaw).toBeLessThan(Math.PI);
    expect(over.pitch).toBe(PITCH_LIMIT);
    expect(over.buttons).toBe(Btn.SPRINT | Btn.JUMP);

    // 3. NaN / non-finite move axes, angles, buttons and viewTick sanitize to safe zeros
    const nanCmd: WireCommand = {
      seq: Number.NaN,
      moveX: Number.NaN,
      moveZ: Number.POSITIVE_INFINITY,
      yaw: Number.NaN,
      pitch: Number.NEGATIVE_INFINITY,
      buttons: Number.NaN,
      viewTick: Number.NaN,
    };
    expect(sanitizeCommand(nanCmd)).toBe(false);
    expect(nanCmd).toEqual({
      seq: 0,
      moveX: 0,
      moveZ: 0,
      yaw: 0,
      pitch: 0,
      buttons: 0,
      viewTick: 0,
    });

    // 4. Out-of-range binary & JSON command frames increment metrics.invalidCommands
    const badMove = Buffer.from(cmdFrame(1, 1));
    badMove[COMMAND_HEADER_BYTES] = 0x80; // moveX = -128 (out of range)
    const s1 = joined();
    binary(s1.conn, badMove);
    expect(s1.socket.closed?.code).toBe(CloseCode.PROTOCOL_ERROR);
    expect(s1.metrics.invalidCommands).toBe(1);
    expect(s1.metrics.snapshot().invalidCommands).toBe(1);

    const badPitch = Buffer.from(cmdFrame(1, 1));
    badPitch.writeInt16LE(25_000, COMMAND_HEADER_BYTES + 4); // |pitch| > 1.5 rad
    const s2 = joined();
    binary(s2.conn, badPitch);
    expect(s2.socket.closed?.code).toBe(CloseCode.PROTOCOL_ERROR);
    expect(s2.metrics.invalidCommands).toBe(1);

    const badJsonCmd = JSON.stringify({
      t: 'cmd',
      seq: 1,
      moveX: 50,
      moveZ: -50,
      yaw: null,
      pitch: 99,
      buttons: 0xffff,
    });
    const s3 = joined();
    text(s3.conn, badJsonCmd);
    expect(s3.socket.closed?.code).toBe(CloseCode.PROTOCOL_ERROR);
    expect(s3.metrics.invalidCommands).toBe(1);
  });
});
