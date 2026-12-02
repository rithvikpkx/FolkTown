import {
  CloseCode,
  createCommandBatch,
  type JoinRequest,
  ROOM_CODE_ALPHABET,
  type WireCommand,
} from '@folktown/shared/net';
import { describe, expect, it } from 'vitest';
import type {
  ClientLink,
  RoomHandle,
  RoomInfo,
  RoomOptions,
  SeatRequest,
} from '../src/contracts.ts';
import { silentLogger } from '../src/log.ts';
import { Metrics } from '../src/metrics.ts';
import { type JoinResult, Rooms, type RoomsOptions, type Session } from '../src/rooms.ts';

class FakeRoom implements RoomHandle {
  readonly code: string;
  readonly isPrivate: boolean;
  readonly options: RoomOptions;
  tick = 0;
  capacity = 16;
  failStep = false;
  failJoin = false;
  disposed = false;
  readonly links = new Map<number, ClientLink>();
  readonly seated = new Set<number>();
  readonly calls: string[] = [];

  constructor(options: RoomOptions) {
    this.options = options;
    this.code = options.code;
    this.isPrivate = options.isPrivate;
  }

  humanCount(): number {
    return this.seated.size;
  }

  botCount(): number {
    return 0;
  }

  hasSpace(): boolean {
    return this.seated.size < this.capacity;
  }

  join(link: ClientLink, seat: SeatRequest): number {
    if (this.failJoin) throw new Error('join broke');
    if (!this.hasSpace()) return -1;
    let slot = 0;
    while (this.seated.has(slot)) slot++;
    this.seated.add(slot);
    this.links.set(slot, link);
    this.calls.push(`join ${slot} ${seat.name}`);
    return slot;
  }

  detach(slot: number): void {
    this.links.delete(slot);
    this.calls.push(`detach ${slot}`);
  }

  reattach(slot: number, link: ClientLink, _token: string): void {
    this.links.set(slot, link);
    this.calls.push(`reattach ${slot}`);
  }

  leave(slot: number): void {
    this.seated.delete(slot);
    this.links.delete(slot);
    this.calls.push(`leave ${slot}`);
  }

  commands(slot: number, _cmds: readonly WireCommand[], count: number): void {
    this.calls.push(`commands ${slot} ${count}`);
  }

  setAway(slot: number, away: boolean): void {
    this.calls.push(`away ${slot} ${away}`);
  }

  step(): void {
    if (this.failStep) throw new Error('room broke');
    this.tick++;
  }

  dispose(): void {
    this.disposed = true;
  }

  describe(): RoomInfo {
    return {
      code: this.code,
      isPrivate: this.isPrivate,
      mode: 'ffa',
      phase: 'warmup',
      arena: 'stub',
      tick: this.tick,
      humans: this.seated.size,
      bots: 0,
    };
  }
}

let linkIds = 0;

class FakeLink implements ClientLink {
  readonly id = ++linkIds;
  readonly address = '198.51.100.7';
  open = true;
  readonly bufferedAmount = 0;
  closed: { code: number; reason: string | undefined } | null = null;

  sendBinary(): void {}
  sendJson(): void {}
  sendText(): void {}

  close(code: number, reason?: string): void {
    if (this.closed) return;
    this.closed = { code, reason };
    this.open = false;
  }
}

const QUICK: JoinRequest = { kind: 'quick' };
const CODE = new RegExp(`^[${ROOM_CODE_ALPHABET}]{6}$`);
const BATCH = createCommandBatch();

function setup(overrides: Partial<RoomsOptions> = {}) {
  let t = 0;
  let tokens = 0;
  const made: FakeRoom[] = [];
  const metrics = new Metrics(() => t);
  const rooms = new Rooms({
    factory: (options) => {
      const room = new FakeRoom(options);
      made.push(room);
      return room;
    },
    log: silentLogger,
    metrics,
    maxRooms: 3,
    botFill: 8,
    now: () => t,
    randomToken: () => `token-${String(++tokens).padStart(18, '0')}`,
    ...overrides,
  });
  const join = (
    request: JoinRequest = QUICK,
    resume: string | null = null,
    link = new FakeLink(),
  ) => {
    const result = rooms.join(link, { join: request, resume, name: 'Boiler' });
    return { result, link };
  };
  const seat = (
    request: JoinRequest = QUICK,
    resume: string | null = null,
    link = new FakeLink(),
  ) => {
    const { result } = join(request, resume, link);
    if (!result.ok) throw new Error(`join failed: ${result.code} ${result.reason}`);
    return { session: result.session, link };
  };
  const advance = (ms: number) => {
    t += ms;
    rooms.step();
  };
  return { rooms, made, metrics, join, seat, advance };
}

function failure(result: JoinResult) {
  if (result.ok) throw new Error('expected the join to fail');
  return { code: result.code, metric: result.metric };
}

function room(session: Session): FakeRoom {
  return session.room as FakeRoom;
}

describe('room codes', () => {
  it('are six characters of the unambiguous alphabet, unique', () => {
    const { rooms, seat } = setup({ maxRooms: 50 });
    for (let i = 0; i < 30; i++) seat({ kind: 'create', private: i % 2 === 0 });
    const codes = rooms.describe().map((r) => r.code);
    expect(new Set(codes).size).toBe(30);
    for (const code of codes) expect(code).toMatch(CODE);
  });

  it('are drawn again when already in use', () => {
    const script = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1];
    const { made, seat } = setup({
      randomInt: (max) => (max === ROOM_CODE_ALPHABET.length ? (script.shift() ?? 2) : 7),
    });
    seat({ kind: 'create', private: false });
    seat({ kind: 'create', private: false });
    expect(made.map((r) => r.code)).toEqual(['222222', '333333']);
    expect(made[0]?.options).toMatchObject({ botFill: 8, seed: 7, isPrivate: false });
  });
});

describe('joining', () => {
  it('Quick Play starts a public room when there is none', () => {
    const { made, seat } = setup();
    const { session } = seat();
    expect(made).toHaveLength(1);
    expect(room(session).isPrivate).toBe(false);
    expect(session.slot).toBe(0);
    expect(session.token).toMatch(/^token-/);
  });

  it('Quick Play joins the public room with the most people, the oldest on a tie', () => {
    const { seat } = setup();
    const a = seat({ kind: 'create', private: false }).session.room;
    const b = seat({ kind: 'create', private: false }).session.room;
    expect(seat().session.room).toBe(a); // 1 and 1: the oldest
    seat({ kind: 'room', code: b.code });
    seat({ kind: 'room', code: b.code }); // a 2, b 3
    expect(seat().session.room).toBe(b);
  });

  it('Quick Play skips private and full rooms', () => {
    const { made, seat } = setup();
    const priv = seat({ kind: 'create', private: true }).session.room;
    seat({ kind: 'room', code: priv.code });
    const full = seat({ kind: 'create', private: false }).session;
    room(full).capacity = 1;
    const { session } = seat();
    expect(made).toHaveLength(3);
    expect(session.room).not.toBe(priv);
    expect(session.room).not.toBe(full.room);
  });

  it('joins by code, typed loosely', () => {
    const { seat } = setup();
    const priv = seat({ kind: 'create', private: true }).session.room;
    const { session } = seat({ kind: 'room', code: ` ${priv.code.toLowerCase()} ` });
    expect(session.room).toBe(priv);
    expect(session.slot).toBe(1);
  });

  it('refuses unknown codes with 4005 and full rooms with 4004', () => {
    const { join, seat } = setup();
    expect(failure(join({ kind: 'room', code: 'ZZZZZZ' }).result)).toEqual({
      code: CloseCode.ROOM_NOT_FOUND,
      metric: 'room-not-found',
    });
    const { session } = seat();
    room(session).capacity = 1;
    expect(failure(join({ kind: 'room', code: session.room.code }).result)).toEqual({
      code: CloseCode.ROOM_FULL,
      metric: 'room-full',
    });
  });

  it('refuses a new room at the room cap with 4008, unless an empty room can go', () => {
    const { rooms, made, join, seat } = setup({ maxRooms: 2 });
    seat({ kind: 'create', private: false });
    const second = seat({ kind: 'create', private: true }).session;
    expect(failure(join({ kind: 'create', private: false }).result)).toEqual({
      code: CloseCode.SERVER_FULL,
      metric: 'rooms-full',
    });
    second.leave();
    const third = seat({ kind: 'create', private: false }).session;
    expect(made[1]?.disposed).toBe(true);
    expect(rooms.roomCount()).toBe(2);
    expect(third.room).toBe(made[2]);
  });

  it('refuses with 1011 when the room fails to seat', () => {
    const { join, seat } = setup();
    const { session } = seat();
    room(session).failJoin = true;
    expect(failure(join({ kind: 'room', code: session.room.code }).result)).toEqual({
      code: CloseCode.INTERNAL_ERROR,
      metric: 'join-error',
    });
  });
});

describe('seats', () => {
  it('passes commands, away and back to the room', () => {
    const { seat } = setup();
    const { session } = seat();
    session.commands(BATCH, 2);
    session.away();
    session.away();
    session.back();
    expect(room(session).calls.slice(1)).toEqual(['commands 0 2', 'away 0 true', 'away 0 false']);
  });

  it('frees the seat at once on leave', () => {
    const { rooms, seat, join } = setup();
    const { session } = seat();
    session.leave();
    expect(room(session).calls.at(-1)).toBe('leave 0');
    expect(rooms.playerCount()).toBe(0);
    expect(session.current).toBe(false);
    // The old token no longer resumes anything: the hello's join is used instead.
    const again = join(QUICK, session.token).result;
    expect(again.ok && again.session.slot).toBe(0);
  });

  it('holds a dropped seat for 30 s for a resume, with a new token', () => {
    const { rooms, seat, advance } = setup();
    const { session } = seat();
    session.dropped();
    expect(room(session).calls.at(-1)).toBe('detach 0');
    expect(rooms.describe()[0]).toMatchObject({ held: 1, connected: 0, humans: 1 });
    advance(29_999);
    const link = new FakeLink();
    const resumed = seat(QUICK, session.token, link).session;
    expect(resumed.slot).toBe(0);
    expect(resumed.room).toBe(session.room);
    expect(resumed.token).not.toBe(session.token);
    expect(room(session).calls.at(-1)).toBe('reattach 0');
    expect(room(session).links.get(0)).toBe(link);
    expect(rooms.describe()[0]).toMatchObject({ held: 0, connected: 1 });
  });

  it('frees a held seat after 30 s', () => {
    const { rooms, seat, advance, join } = setup();
    const { session } = seat();
    session.dropped();
    advance(29_999);
    expect(rooms.playerCount()).toBe(1);
    advance(1);
    expect(rooms.playerCount()).toBe(0);
    expect(room(session).calls.at(-1)).toBe('leave 0');
    const fresh = join(QUICK, session.token).result;
    expect(fresh.ok && fresh.session.token).not.toBe(session.token);
  });

  it('closes the old socket with 4001 when a resume takes the seat over', () => {
    const { rooms, seat } = setup();
    const first = seat();
    const second = seat(QUICK, first.session.token);
    expect(first.link.closed).toEqual({ code: CloseCode.TAKEOVER, reason: 'taken over' });
    expect(room(first.session).calls.slice(-2)).toEqual(['detach 0', 'reattach 0']);
    expect(first.session.current).toBe(false);
    expect(second.session.current).toBe(true);
    // The old session can no longer touch the seat.
    first.session.commands(BATCH, 1);
    first.session.dropped();
    first.session.leave();
    expect(room(first.session).calls.at(-1)).toBe('reattach 0');
    expect(rooms.playerCount()).toBe(1);
  });

  it('closes a seat away for 120 s with 4006', () => {
    const { rooms, seat, advance } = setup();
    const { session, link } = seat();
    advance(1000);
    session.away();
    advance(119_999);
    expect(link.closed).toBeNull();
    advance(1);
    expect(link.closed).toEqual({ code: CloseCode.AWAY_TOO_LONG, reason: 'away too long' });
    expect(room(session).calls.at(-1)).toBe('leave 0');
    expect(rooms.playerCount()).toBe(0);
  });

  it('closes a seat that sends no commands for the away timeout', () => {
    const { seat, advance } = setup({ awayTimeoutMs: 60_000 });
    const { session, link } = seat();
    advance(50_000);
    session.commands(BATCH, 1);
    advance(59_999);
    expect(link.closed).toBeNull();
    advance(1);
    expect(link.closed?.code).toBe(CloseCode.AWAY_TOO_LONG);
  });

  it('counts back as activity', () => {
    const { seat, advance } = setup();
    const { session, link } = seat();
    session.away();
    advance(100_000);
    session.back();
    advance(100_000);
    expect(link.closed).toBeNull();
  });
});

describe('rooms', () => {
  it('steps every room', () => {
    const { made, seat, advance } = setup();
    seat({ kind: 'create', private: false });
    seat({ kind: 'create', private: true });
    advance(16);
    advance(16);
    expect(made.map((r) => r.tick)).toEqual([2, 2]);
  });

  it('closes a room 60 s after the last person leaves, unless someone joins', () => {
    const { rooms, made, seat, advance } = setup();
    const { session } = seat();
    session.leave();
    advance(59_000);
    const again = seat({ kind: 'room', code: session.room.code }).session;
    advance(30_000);
    again.leave();
    advance(59_999);
    expect(rooms.roomCount()).toBe(1);
    advance(1);
    expect(rooms.roomCount()).toBe(0);
    expect(made[0]?.disposed).toBe(true);
  });

  it('closes a room whose step throws, with 1011 for its sockets', () => {
    const { rooms, metrics, made, seat, advance } = setup();
    const a = seat({ kind: 'create', private: false });
    const b = seat({ kind: 'create', private: false });
    room(a.session).failStep = true;
    advance(16);
    expect(a.link.closed?.code).toBe(CloseCode.INTERNAL_ERROR);
    expect(b.link.closed).toBeNull();
    expect(made[0]?.disposed).toBe(true);
    expect(rooms.roomCount()).toBe(1);
    expect(rooms.playerCount()).toBe(1);
    expect(metrics.roomErrors).toBe(1);
  });

  it('drains: 1012 for every seat, then no more joins', () => {
    const { rooms, made, seat, join } = setup();
    const a = seat();
    const b = seat({ kind: 'create', private: true });
    a.session.dropped();
    rooms.drain();
    expect(rooms.draining).toBe(true);
    expect(b.link.closed?.code).toBe(CloseCode.SERVER_RESTART);
    expect(made.every((r) => r.disposed)).toBe(true);
    expect(rooms.roomCount()).toBe(0);
    expect(rooms.playerCount()).toBe(0);
    expect(failure(join().result)).toEqual({
      code: CloseCode.SERVER_RESTART,
      metric: 'draining',
    });
  });

  it('describes each room for /metrics and the console', () => {
    const { rooms, seat } = setup();
    const a = seat();
    const b = seat();
    seat();
    a.session.dropped();
    b.session.away();
    expect(rooms.describe()).toEqual([
      {
        code: a.session.room.code,
        isPrivate: false,
        mode: 'ffa',
        phase: 'warmup',
        arena: 'stub',
        tick: 0,
        humans: 3,
        bots: 0,
        connected: 1,
        away: 1,
        held: 1,
      },
    ]);
    expect(rooms.describeLines()).toEqual([
      `${a.session.room.code} public ffa warmup stub tick 0: 3 people (1 playing, 1 away, 1 held), 0 bots`,
    ]);
  });
});
