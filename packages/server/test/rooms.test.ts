import type { InputSampler } from '@folktown/netcode';
import {
  CloseCode,
  createCommandBatch,
  type JoinRequest,
  ROOM_CODE_ALPHABET,
  SEAT_HOLD_MS,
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
import {
  type JoinResult,
  LONELY_ROOM_MS,
  Rooms,
  type RoomsOptions,
  type Session,
} from '../src/rooms.ts';
import { buildCollisionWorld } from '../src/world.ts';
import { connectClient, drive, startTestServer, type TestClient } from './helpers/e2e-harness.ts';
import { makeSyntheticBake } from './helpers/synthetic-bake.ts';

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
      mode: this.options.mode ?? 'ffa',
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
  readonly address: string;
  open = true;
  readonly bufferedAmount = 0;
  closed: { code: number; reason: string | undefined } | null = null;

  constructor(address = '198.51.100.7') {
    this.address = address;
  }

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
const PUBLIC: JoinRequest = { kind: 'create', private: false, mode: 'tdm' };
const PRIVATE: JoinRequest = { kind: 'create', private: true, mode: 'tdm' };
const PUBLIC_FFA: JoinRequest = { kind: 'create', private: false, mode: 'ffa' };
const QUICK_FFA: JoinRequest = { kind: 'quick', mode: 'ffa' };
const CODE = new RegExp(`^[${ROOM_CODE_ALPHABET}]{6}$`);
const BATCH = createCommandBatch();
/** Long enough that no seat is closed as away while a test waits for a room to go lonely. */
const NEVER_AWAY = { awayTimeoutMs: 24 * 3_600_000 };

/** A link from another address. */
function from(address: string): FakeLink {
  return new FakeLink(address);
}

function byCode(session: Session): JoinRequest {
  return { kind: 'room', code: session.room.code };
}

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
    maxRooms: 8,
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
    const { rooms, seat } = setup({ maxRooms: 50, maxRoomsPerIp: 50, maxPrivateRoomsPerIp: 50 });
    for (let i = 0; i < 30; i++) seat(i % 2 === 0 ? PRIVATE : PUBLIC);
    const codes = rooms.describe().map((r) => r.code);
    expect(new Set(codes).size).toBe(30);
    for (const code of codes) expect(code).toMatch(CODE);
  });

  it('are drawn again when already in use', () => {
    const script = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1];
    const { made, seat } = setup({
      randomInt: (max) => (max === ROOM_CODE_ALPHABET.length ? (script.shift() ?? 2) : 7),
    });
    seat(PUBLIC);
    seat(PUBLIC);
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
    const a = seat(PUBLIC).session.room;
    const b = seat(PUBLIC).session.room;
    expect(seat().session.room).toBe(a); // 1 and 1: the oldest
    seat({ kind: 'room', code: b.code });
    seat({ kind: 'room', code: b.code }); // a 2, b 3
    expect(seat().session.room).toBe(b);
  });

  it('Quick Play skips private and full rooms', () => {
    const { made, seat } = setup();
    const priv = seat(PRIVATE).session.room;
    seat({ kind: 'room', code: priv.code });
    const full = seat(PUBLIC).session;
    room(full).capacity = 1;
    const { session } = seat();
    expect(made).toHaveLength(3);
    expect(session.room).not.toBe(priv);
    expect(session.room).not.toBe(full.room);
  });

  it('joins by code, typed loosely', () => {
    const { seat } = setup();
    const priv = seat(PRIVATE).session.room;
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
    seat(PUBLIC);
    const second = seat(PUBLIC).session;
    expect(failure(join(PUBLIC).result)).toEqual({
      code: CloseCode.SERVER_FULL,
      metric: 'rooms-full',
    });
    second.leave();
    const third = seat(PUBLIC).session;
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
    seat(PUBLIC);
    seat(PRIVATE);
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
    const a = seat(PUBLIC);
    const b = seat(PUBLIC);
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
    const b = seat(PRIVATE);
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
        mode: 'tdm',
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
      `${a.session.room.code} public tdm warmup stub tick 0: 3 people (1 playing, 1 away, 1 held), 0 bots`,
    ]);
  });
});

describe('modes', () => {
  it('Quick Play with no mode opens a room in the default mode', () => {
    const tdm = setup();
    tdm.seat();
    expect(tdm.made[0]?.options).toMatchObject({ mode: 'tdm', isPrivate: false });
    const ffa = setup({ defaultMode: 'ffa' });
    ffa.seat();
    expect(ffa.made[0]?.options).toMatchObject({ mode: 'ffa', isPrivate: false });
  });

  it('Quick Play with no mode joins the fullest public room of any mode', () => {
    const { made, seat } = setup();
    const ffa = seat(PUBLIC_FFA).session;
    seat(byCode(ffa));
    seat(PUBLIC);
    expect(seat().session.room).toBe(ffa.room);
    expect(made).toHaveLength(2);
  });

  it('Quick Play with a mode joins the fullest public room of that mode, or opens one', () => {
    const { made, seat } = setup();
    const tdm = seat(PUBLIC).session;
    seat(byCode(tdm));
    seat({ kind: 'create', private: true, mode: 'ffa' });
    const ffa = seat(QUICK_FFA).session.room;
    expect(made).toHaveLength(3);
    expect(made[2]?.options).toMatchObject({ mode: 'ffa', isPrivate: false });
    expect(seat(QUICK_FFA).session.room).toBe(ffa);
    expect(seat({ kind: 'quick', mode: 'tdm' }).session.room).toBe(tdm.room);
    expect(made).toHaveLength(3);
  });

  it('Quick Play takes a room of another mode only when no room can be opened', () => {
    const { made, join, seat } = setup({ maxRooms: 1 });
    const tdm = seat(PUBLIC).session;
    expect(seat(QUICK_FFA).session.room).toBe(tdm.room);
    expect(made).toHaveLength(1);
    room(tdm).capacity = 2;
    expect(failure(join(QUICK_FFA).result)).toEqual({
      code: CloseCode.SERVER_FULL,
      metric: 'rooms-full',
    });
  });

  it('create opens a room of its own mode and privacy, whatever the default', () => {
    const { made, seat } = setup({ defaultMode: 'ffa' });
    seat(PRIVATE);
    seat(PUBLIC);
    seat({ kind: 'create', private: true, mode: 'ffa' });
    expect(made.map((r) => [r.options.mode, r.options.isPrivate])).toEqual([
      ['tdm', true],
      ['tdm', false],
      ['ffa', true],
    ]);
  });
});

describe('rooms per address', () => {
  it('allows 4 open rooms per address, public or private, then refuses with 4008', () => {
    const { join, seat } = setup();
    seat(PUBLIC);
    seat(PRIVATE);
    seat(PUBLIC_FFA);
    seat(PRIVATE);
    expect(join(PUBLIC).result).toEqual({
      ok: false,
      code: CloseCode.SERVER_FULL,
      reason: 'room limit',
      metric: 'room-limit',
    });
    // Other addresses are not limited by it, and Quick Play still seats this one.
    seat(PUBLIC, null, from('203.0.113.9'));
    seat(QUICK);
  });

  it('is checked before the private room limit', () => {
    const { join, seat } = setup();
    for (let i = 0; i < 3; i++) seat(PRIVATE);
    expect(failure(join(PRIVATE).result).metric).toBe('private-room-limit');
    seat(PUBLIC);
    expect(failure(join(PRIVATE).result).metric).toBe('room-limit');
  });

  it("doesn't count rooms that Quick Play opens", () => {
    const { rooms, join, seat } = setup();
    // Each room fills up, so the next Quick Play opens another.
    for (let i = 0; i < 2; i++) room(seat(QUICK).session).capacity = 1;
    for (let i = 0; i < 4; i++) seat(PUBLIC);
    expect(rooms.roomCount()).toBe(6);
    expect(failure(join(PUBLIC).result).metric).toBe('room-limit');
  });

  it('counts IPv6 addresses by /64', () => {
    const { join, seat } = setup();
    for (let i = 1; i <= 4; i++) seat(PUBLIC, null, from(`2001:db8:1:2::${i}`));
    expect(failure(join(PUBLIC, null, from('2001:db8:1:2:ffff::1')).result).metric).toBe(
      'room-limit',
    );
    seat(PUBLIC, null, from('2001:db8:1:3::1'));
  });

  it('counts a room until it closes, even after its creator leaves', () => {
    const { join, seat, advance } = setup();
    const first = seat(PUBLIC);
    for (let i = 0; i < 3; i++) seat(PUBLIC);
    first.session.leave(); // the room is empty, and closes 60 s later
    advance(59_999);
    expect(failure(join(PUBLIC).result).metric).toBe('room-limit');
    advance(1);
    seat(PUBLIC);
    expect(failure(join(PUBLIC).result).metric).toBe('room-limit');
  });

  it('leaves room for private rooms from other addresses, at the default 8 rooms', () => {
    const { join, seat } = setup();
    for (let i = 0; i < 4; i++) seat(PUBLIC);
    expect(failure(join(PUBLIC).result).metric).toBe('room-limit');
    seat(PRIVATE, null, from('203.0.113.1'));
    seat(PRIVATE, null, from('203.0.113.2'));
    expect(failure(join(PRIVATE, null, from('203.0.113.3')).result).metric).toBe(
      'private-rooms-full',
    );
  });

  it('allows no creates at 0, while Quick Play still seats', () => {
    const { join, seat } = setup({ maxRoomsPerIp: 0 });
    expect(failure(join(PUBLIC).result).metric).toBe('room-limit');
    expect(failure(join(PRIVATE).result).metric).toBe('room-limit');
    seat(QUICK);
    seat(QUICK_FFA);
  });
});

describe('private rooms per address', () => {
  it('allows 3 open private rooms per address, then refuses with 4008', () => {
    const { join, seat } = setup();
    for (let i = 0; i < 3; i++) seat(PRIVATE);
    expect(failure(join(PRIVATE).result)).toEqual({
      code: CloseCode.SERVER_FULL,
      metric: 'private-room-limit',
    });
    // Other addresses, and public rooms from this one, are not limited by it.
    seat(PRIVATE, null, from('203.0.113.9'));
    seat(PUBLIC);
  });

  it('counts IPv6 addresses by /64', () => {
    const { join, seat } = setup();
    for (let i = 1; i <= 3; i++) seat(PRIVATE, null, from(`2001:db8:1:2::${i}`));
    expect(failure(join(PRIVATE, null, from('2001:db8:1:2:ffff::1')).result).metric).toBe(
      'private-room-limit',
    );
    seat(PRIVATE, null, from('2001:db8:1:3::1'));
  });

  it('counts a room until it closes, even after its creator leaves', () => {
    const { join, seat, advance } = setup();
    const a = seat(PRIVATE);
    const b = seat(PRIVATE);
    seat(PRIVATE);
    seat(byCode(a.session), null, from('203.0.113.9'));
    a.session.leave(); // a friend is still in the room
    b.session.leave(); // the room is empty, and closes 60 s later
    advance(59_999);
    expect(failure(join(PRIVATE).result).metric).toBe('private-room-limit');
    advance(1);
    seat(PRIVATE);
    expect(failure(join(PRIVATE).result).metric).toBe('private-room-limit');
  });

  it('turns private rooms off at 0', () => {
    const { join, seat } = setup({ maxPrivateRoomsPerIp: 0 });
    expect(failure(join(PRIVATE).result).metric).toBe('private-room-limit');
    seat(PUBLIC);
  });
});

describe('slots kept for public rooms', () => {
  it('refuses a private room that would leave fewer than 2 free slots, with 4008', () => {
    const { rooms, join, seat } = setup({ maxRooms: 5 });
    seat(PRIVATE, null, from('203.0.113.1'));
    seat(PRIVATE, null, from('203.0.113.2'));
    seat(PRIVATE, null, from('203.0.113.3'));
    expect(failure(join(PRIVATE, null, from('203.0.113.4')).result)).toEqual({
      code: CloseCode.SERVER_FULL,
      metric: 'private-rooms-full',
    });
    seat(PUBLIC);
    seat(PUBLIC);
    expect(rooms.roomCount()).toBe(5);
    expect(failure(join(PUBLIC).result).metric).toBe('rooms-full');
  });

  it('counts empty rooms as free, closing the one empty longest when its slot is taken', () => {
    const { made, join, seat, advance } = setup({ maxRooms: 3, publicRoomReserve: 1 });
    const a = seat(PUBLIC);
    const b = seat(PUBLIC);
    seat(PUBLIC);
    a.session.leave();
    advance(1000);
    b.session.leave();
    seat(PRIVATE); // 2 free, 1 left after it
    expect(made[0]?.disposed).toBe(true);
    expect(made[1]?.disposed).toBe(false);
    expect(made[3]?.options.isPrivate).toBe(true);
    expect(failure(join(PRIVATE).result).metric).toBe('private-rooms-full');
  });

  it('turns private rooms off when the reserve is the whole room cap', () => {
    const { join } = setup({ maxRooms: 2, publicRoomReserve: 2 });
    expect(failure(join(PRIVATE).result).metric).toBe('private-rooms-full');
  });
});

describe('reclaiming lonely private rooms', () => {
  /** Two slots: one private room with one person in it, one public room. */
  function full(overrides: Partial<RoomsOptions> = {}) {
    const s = setup({ maxRooms: 2, publicRoomReserve: 0, ...NEVER_AWAY, ...overrides });
    const lonely = s.seat(PRIVATE);
    const open = s.seat(PUBLIC);
    return { ...s, lonely, open };
  }

  it('lets a new public room reclaim a private room with one person after 5 min', () => {
    const { rooms, made, metrics, join, seat, advance, lonely } = full();
    advance(LONELY_ROOM_MS - 1);
    expect(failure(join(PUBLIC).result)).toEqual({
      code: CloseCode.SERVER_FULL,
      metric: 'rooms-full',
    });
    advance(1);
    const { session } = seat(PUBLIC);
    expect(lonely.link.closed).toEqual({ code: CloseCode.NORMAL, reason: 'room reclaimed' });
    expect(made[0]?.disposed).toBe(true);
    expect(session.room).toBe(made[2]);
    expect(rooms.roomCount()).toBe(2);
    expect(metrics.roomsReclaimed).toBe(1);
  });

  it('reclaims the room that has been lonely longest', () => {
    const { seat, advance } = setup({ maxRooms: 3, publicRoomReserve: 0, ...NEVER_AWAY });
    const a = seat(PRIVATE);
    const friend = seat(byCode(a.session));
    advance(1000);
    const b = seat(PRIVATE); // lonely from 1 s
    seat(PUBLIC);
    advance(1000);
    friend.session.leave(); // a lonely from 2 s
    advance(LONELY_ROOM_MS);
    seat(PUBLIC);
    expect(b.link.closed?.reason).toBe('room reclaimed');
    expect(a.link.closed).toBeNull();
    seat(PUBLIC);
    expect(a.link.closed?.reason).toBe('room reclaimed');
  });

  it('keeps a room with two people, and starts its time again when one leaves', () => {
    const { join, seat, advance, lonely } = full();
    const guest = seat(byCode(lonely.session));
    advance(LONELY_ROOM_MS);
    expect(failure(join(PUBLIC).result).metric).toBe('rooms-full');
    guest.session.leave();
    advance(LONELY_ROOM_MS - 1);
    expect(failure(join(PUBLIC).result).metric).toBe('rooms-full');
    advance(1);
    seat(PUBLIC);
    expect(lonely.link.closed?.reason).toBe('room reclaimed');
  });

  it('counts a held seat as a person until its hold ends', () => {
    const { join, seat, advance, lonely } = full();
    advance(LONELY_ROOM_MS);
    seat(byCode(lonely.session)).session.dropped();
    advance(SEAT_HOLD_MS - 1);
    expect(failure(join(PUBLIC).result).metric).toBe('rooms-full');
    advance(1); // the hold ends: lonely again, from now
    advance(LONELY_ROOM_MS - 1);
    expect(failure(join(PUBLIC).result).metric).toBe('rooms-full');
    advance(1);
    seat(PUBLIC);
    expect(lonely.link.closed?.reason).toBe('room reclaimed');
  });

  it('never reclaims for a private room', () => {
    const { metrics, join, advance, lonely } = full();
    advance(LONELY_ROOM_MS);
    expect(failure(join(PRIVATE, null, from('203.0.113.9')).result)).toEqual({
      code: CloseCode.SERVER_FULL,
      metric: 'private-rooms-full',
    });
    expect(lonely.link.closed).toBeNull();
    expect(metrics.roomsReclaimed).toBe(0);
  });

  it('closes an empty room before reclaiming a lonely one', () => {
    const { made, metrics, seat, advance, lonely, open } = full();
    advance(LONELY_ROOM_MS);
    open.session.leave();
    seat(PUBLIC);
    expect(made[1]?.disposed).toBe(true);
    expect(lonely.link.closed).toBeNull();
    expect(metrics.roomsReclaimed).toBe(0);
  });

  it('lets Quick Play reclaim a room for its mode before taking a room of another mode', () => {
    const { made, seat, advance, lonely, open } = full();
    advance(LONELY_ROOM_MS);
    const { session } = seat(QUICK_FFA);
    expect(lonely.link.closed?.reason).toBe('room reclaimed');
    expect(session.room).not.toBe(open.session.room);
    expect(made[2]?.options).toMatchObject({ mode: 'ffa', isPrivate: false });
  });
});

// ---------------------------------------------------------------------------------------------
// End to end: the real server, Room and netcode

/** Stands still and keeps sending commands. */
const idle: InputSampler = (cmd) => {
  cmd.moveX = 0;
  cmd.moveZ = 0;
  cmd.buttons = 0;
};

describe('modes end to end', () => {
  const bake = makeSyntheticBake();
  const world = buildCollisionWorld(bake.gz, bake.metaText);
  const names = ['Anna', 'Boris', 'Chen', 'Dana'];

  /** Connects a client per join, one after another; returns the mode each one's match reports. */
  async function modesSeen(
    env: Record<string, string>,
    joins: readonly JoinRequest[],
  ): Promise<(string | undefined)[]> {
    const ts = await startTestServer(world, {}, env);
    const clients: TestClient[] = [];
    try {
      for (const [i, join] of joins.entries()) {
        const c = connectClient(ts, { name: names[i] ?? 'Erin', input: idle, seed: i + 1, join });
        clients.push(c);
        const all = clients.map((x) => x.client);
        expect(await drive(all, 5000, { until: () => c.client.match !== null })).toBe(true);
      }
      return clients.map((c) => c.client.match?.mode);
    } finally {
      for (const c of clients) c.client.close();
      await ts.stop();
    }
  }

  it('an ffa room reaches the client as MatchInfo.mode', async () => {
    const joins: JoinRequest[] = [
      PUBLIC_FFA,
      { kind: 'quick' }, // the ffa room: the only one
      { kind: 'quick', mode: 'tdm' }, // opens a tdm room
      QUICK_FFA, // back to the ffa room
    ];
    expect(await modesSeen({}, joins)).toEqual(['ffa', 'ffa', 'tdm', 'ffa']);
  });

  it('a room Quick Play opens for no mode has DEFAULT_MODE', async () => {
    expect(await modesSeen({}, [{ kind: 'quick' }])).toEqual(['tdm']);
    expect(await modesSeen({ DEFAULT_MODE: 'ffa' }, [{ kind: 'quick' }])).toEqual(['ffa']);
  });
});
