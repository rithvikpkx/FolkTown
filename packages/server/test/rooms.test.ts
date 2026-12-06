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
  SavedMatch,
  SavedRoom,
  SavedRoomState,
  SeatRequest,
  StepTimes,
} from '../src/contracts.ts';
import { silentLogger } from '../src/log.ts';
import { Metrics } from '../src/metrics.ts';
import {
  EMPTY_ROOM_MS,
  type JoinResult,
  LONELY_ROOM_MS,
  RESTORE_HOLD_MS,
  RETIRED_TOKENS_PER_SEAT,
  Rooms,
  type RoomsOptions,
  type Session,
} from '../src/rooms.ts';
import { buildCollisionWorld } from '../src/world.ts';
import { connectClient, drive, startTestServer, type TestClient } from './helpers/e2e-harness.ts';
import { makeSyntheticBake } from './helpers/synthetic-bake.ts';

/** The match every FakeRoom saves, unless it was restored with another. */
const FAKE_MATCH: SavedMatch = {
  phase: 'live',
  ticksLeft: 3600,
  matchIndex: 2,
  arena: 'stub',
  teamScores: [3, 1],
  winner: -1,
};

class FakeRoom implements RoomHandle {
  readonly code: string;
  readonly isPrivate: boolean;
  readonly options: RoomOptions;
  tick = 0;
  capacity = 16;
  failStep = false;
  failJoin = false;
  failSave = false;
  disposed = false;
  match: SavedMatch = FAKE_MATCH;
  readonly links = new Map<number, ClientLink>();
  readonly seated = new Set<number>();
  readonly names = new Map<number, string>();
  readonly calls: string[] = [];

  constructor(options: RoomOptions) {
    this.options = options;
    this.code = options.code;
    this.isPrivate = options.isPrivate;
    const restore = options.restore;
    if (restore) {
      this.tick = restore.tick;
      this.match = restore.match;
      for (const s of restore.seats) {
        this.seated.add(s.slot);
        this.names.set(s.slot, s.name);
      }
    }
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
    this.names.set(slot, seat.name);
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
    this.names.delete(slot);
    this.calls.push(`leave ${slot}`);
  }

  commands(slot: number, _cmds: readonly WireCommand[], count: number): void {
    this.calls.push(`commands ${slot} ${count}`);
  }

  setAway(slot: number, away: boolean): void {
    this.calls.push(`away ${slot} ${away}`);
  }

  step(times?: StepTimes): void {
    if (this.failStep) throw new Error('room broke');
    this.tick++;
    if (times) {
      times.sim += 1;
      times.bots += 0.5;
      times.snapshots += 0.25;
      times.sends += 0.125;
    }
  }

  dispose(): void {
    this.disposed = true;
    // As the real room does: every seat is emptied.
    this.seated.clear();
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

  /** Saves a stale token for every seat: rooms.ts must put in the ones it holds. */
  save(): SavedRoomState {
    if (this.failSave) throw new Error('save broke');
    const seats = [...this.seated]
      .sort((a, b) => a - b)
      .map((slot) => ({
        slot,
        token: 'stale-token-from-the-room',
        name: this.names.get(slot) ?? '?',
        team: null,
        eliminations: slot + 1,
        timesEliminated: 2,
      }));
    return { tick: this.tick, match: this.match, seats };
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

  it('refuses an older token with 4001 while another tab plays in the seat', () => {
    const { rooms, join, seat } = setup();
    const a = seat();
    a.session.dropped(); // tab A's link is down
    const b = seat(byCode(a.session), a.session.token); // tab B takes the seat with the token
    b.session.commands(BATCH, 1);
    // A comes back with the token it had: no second seat, and B keeps this one.
    expect(join(byCode(a.session), a.session.token).result).toEqual({
      ok: false,
      code: CloseCode.TAKEOVER,
      reason: 'taken over',
      metric: 'retired-token',
    });
    expect(b.link.closed).toBeNull();
    expect(b.session.current).toBe(true);
    expect(rooms.playerCount()).toBe(1);
    expect(room(b.session).seated.size).toBe(1);
  });

  it('counts away and back, as well as commands, as a tab playing in the seat', () => {
    const { join, seat } = setup();
    for (const signal of ['away', 'back'] as const) {
      const a = seat();
      a.session.dropped();
      const b = seat(byCode(a.session), a.session.token);
      b.session[signal]();
      const again = join(byCode(a.session), a.session.token).result;
      expect(failure(again).metric).toBe('retired-token');
    }
  });

  it('gives the seat back to an older token after a lost welcome, not a second seat', () => {
    const { rooms, seat } = setup();
    const a = seat();
    a.session.dropped();
    // A resume rotates the token, but its welcome is lost with the link.
    const lost = seat(byCode(a.session), a.session.token);
    lost.session.dropped();
    // The tab comes back with the token it still has: the same seat, so the same score.
    const back = seat(byCode(a.session), a.session.token).session;
    expect(back.slot).toBe(0);
    expect(back.current).toBe(true);
    expect(room(back).calls).toEqual([
      'join 0 Boiler',
      'detach 0',
      'reattach 0',
      'detach 0',
      'reattach 0',
    ]);
    expect(rooms.playerCount()).toBe(1);
  });

  it('lets an older token take the seat from a socket that never spoke after its welcome', () => {
    // A lost welcome whose socket the server still counts as open (keepalive takes up to 45 s).
    const { rooms, seat } = setup();
    const a = seat();
    a.session.dropped();
    const lost = seat(byCode(a.session), a.session.token);
    const back = seat(byCode(a.session), a.session.token).session;
    expect(lost.link.closed).toEqual({ code: CloseCode.TAKEOVER, reason: 'taken over' });
    expect(lost.session.current).toBe(false);
    expect(back.current).toBe(true);
    expect(back.slot).toBe(0);
    expect(rooms.playerCount()).toBe(1);
  });

  it("forgets a seat's tokens, old and new, once the seat is freed", () => {
    const { rooms, seat, advance } = setup();
    const a = seat();
    a.session.dropped();
    const b = seat(byCode(a.session), a.session.token);
    b.session.dropped();
    advance(SEAT_HOLD_MS);
    expect(rooms.playerCount()).toBe(0);
    for (const token of [a.session.token, b.session.token]) {
      const fresh = seat(byCode(a.session), token).session;
      expect(room(fresh).calls.at(-1)).toBe('join 0 Boiler');
      fresh.leave();
    }
  });

  it(`keeps a seat's newest ${RETIRED_TOKENS_PER_SEAT} older tokens`, () => {
    const { seat } = setup();
    let s = seat().session;
    const tokens = [s.token];
    for (let i = 0; i <= RETIRED_TOKENS_PER_SEAT; i++) {
      s.dropped();
      s = seat(byCode(s), s.token).session;
      tokens.push(s.token);
    }
    s.dropped();
    // The oldest is forgotten, so its hello's join seats it anew; the next still resumes.
    expect(seat(byCode(s), tokens[0] as string).session.slot).toBe(1);
    expect(seat(byCode(s), tokens[1] as string).session.slot).toBe(0);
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

  it("adds up every room's step times, from zero each tick", () => {
    const { rooms, seat } = setup();
    seat(PUBLIC);
    seat(PRIVATE);
    rooms.step();
    rooms.step();
    expect(rooms.stepTimes).toEqual({ sim: 2, bots: 1, snapshots: 0.5, sends: 0.25 });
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
      `${a.session.room.code} public tdm warmup stub tick 0: ` +
        '3 people (1 playing, 1 away, 1 held), 0 bots',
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

  it('create with no mode (an older client) opens a room of the default mode', () => {
    // The cast covers the type from before `create` had an optional mode.
    const noMode = { kind: 'create', private: true } as JoinRequest;
    const tdm = setup();
    tdm.seat(noMode);
    expect(tdm.made[0]?.options).toMatchObject({ mode: 'tdm', isPrivate: true });
    const ffa = setup({ defaultMode: 'ffa' });
    ffa.seat(noMode);
    expect(ffa.made[0]?.options).toMatchObject({ mode: 'ffa', isPrivate: true });
  });
});

/** A saved public tdm room with a seat per token, in slots 0, 1, … */
function savedRoom(code: string, tokens: readonly string[], extra: Partial<SavedRoom> = {}) {
  const room: SavedRoom = {
    code,
    isPrivate: false,
    mode: 'tdm',
    seed: 42,
    tick: 1000,
    match: FAKE_MATCH,
    seats: tokens.map((token, slot) => ({
      slot,
      token,
      name: `Player ${slot}`,
      team: slot % 2 === 0 ? 0 : 1,
      eliminations: 4,
      timesEliminated: 1,
    })),
    ...extra,
  };
  return room;
}

describe('restarts', () => {
  it('saves every room with people: settings, tick, match and seats with current tokens', () => {
    const { rooms, made, seat, advance } = setup();
    const a = seat(PRIVATE);
    const b = seat(byCode(a.session));
    seat(PUBLIC_FFA).session.leave(); // an empty room isn't saved
    b.session.dropped(); // a held seat is
    const again = seat(byCode(a.session), a.session.token); // a resume rotates the token
    advance(16);
    expect(rooms.save()).toEqual([
      {
        code: a.session.room.code,
        isPrivate: true,
        mode: 'tdm',
        seed: made[0]?.options.seed,
        tick: 1,
        match: FAKE_MATCH,
        seats: [
          { slot: 0, token: again.session.token, name: 'Boiler', team: null, ...stats(1) },
          { slot: 1, token: b.session.token, name: 'Boiler', team: null, ...stats(2) },
        ],
      },
    ]);

    function stats(eliminations: number) {
      return { eliminations, timesEliminated: 2 };
    }
  });

  it('leaves out a room whose save throws', () => {
    const { rooms, made, seat } = setup();
    seat(PUBLIC);
    const ok = seat(PUBLIC_FFA).session;
    (made[0] as FakeRoom).failSave = true;
    expect(rooms.save().map((r) => r.code)).toEqual([ok.room.code]);
  });

  it('restores the saved rooms with the same codes and settings, and holds every seat', () => {
    const before = setup();
    const a = before.seat(PRIVATE);
    before.seat(byCode(a.session));
    before.seat(PUBLIC_FFA);
    before.advance(16);
    const saved = before.rooms.save();
    before.rooms.drain();

    const after = setup();
    expect(after.rooms.restore(saved, 10_000)).toEqual({ rooms: 2, seats: 3, skipped: 0 });
    expect(after.made.map((r) => r.options)).toEqual(
      saved.map((s) => ({
        code: s.code,
        isPrivate: s.isPrivate,
        mode: s.mode,
        seed: s.seed,
        botFill: 8,
        now: expect.any(Function),
        log: silentLogger,
        restore: { tick: 1 + 600, match: s.match, seats: s.seats },
      })),
    );
    expect(after.rooms.playerCount()).toBe(3);
    expect(after.rooms.describe().map((r) => [r.code, r.held, r.connected])).toEqual([
      [a.session.room.code, 2, 0],
      [saved[1]?.code, 1, 0],
    ]);
  });

  it('gives a restored seat back to its token: same room and slot, a new token', () => {
    const before = setup();
    const a = before.seat(PRIVATE);
    const b = before.seat(byCode(a.session));
    const saved = before.rooms.save();

    // Tokens of their own: a new process doesn't hand out the tokens the old one did.
    let fresh = 0;
    const after = setup({ randomToken: () => `fresh-token-${String(++fresh).padStart(6, '0')}` });
    after.rooms.restore(saved, 0);
    const restored = after.made[0] as FakeRoom;
    const back = after.seat({ kind: 'room', code: a.session.room.code }, b.session.token);
    expect(back.session.room).toBe(restored);
    expect(back.session.slot).toBe(1);
    expect(back.session.token).not.toBe(b.session.token);
    expect(restored.calls).toEqual(['reattach 1']);
    // The saved token is retired: while Boris plays it gets 4001, and never a seat of its own.
    back.session.commands(BATCH, 1);
    expect(failure(after.join(byCode(a.session), b.session.token).result)).toEqual({
      code: CloseCode.TAKEOVER,
      metric: 'retired-token',
    });
    // A stranger with the code gets a new seat.
    expect(after.seat(byCode(a.session)).session.slot).toBe(2);
  });

  it('frees an unclaimed seat after 60 s, and then closes the empty room as usual', () => {
    const { rooms, made, advance } = setup();
    rooms.restore([savedRoom('AAAAAA', ['saved-token-0000000001'])], 0);
    advance(SEAT_HOLD_MS);
    expect(rooms.playerCount()).toBe(1);
    advance(RESTORE_HOLD_MS - SEAT_HOLD_MS);
    expect(rooms.playerCount()).toBe(0);
    expect(made[0]?.calls).toEqual(['leave 0']);
    advance(EMPTY_ROOM_MS);
    expect(rooms.roomCount()).toBe(0);
    expect(made[0]?.disposed).toBe(true);
  });

  it('carries the tick on by the time since the save, at most 2 minutes', () => {
    const ticks = (savedTick: number, elapsedMs: number) => {
      const { rooms, made } = setup();
      rooms.restore(
        [savedRoom('AAAAAA', ['saved-token-0000000001'], { tick: savedTick })],
        elapsedMs,
      );
      return made[0]?.options.restore?.tick;
    };
    expect(ticks(1000, 10_000)).toBe(1600);
    expect(ticks(1000, 16)).toBe(1001);
    expect(ticks(1000, -5000)).toBe(1000);
    expect(ticks(1000, 999_999)).toBe(1000 + 120 * 60);
    expect(ticks(0xffff_ffff, 1000)).toBe(59);
  });

  it('leaves out rooms past the room cap, and rooms whose code or tokens are in use', () => {
    const { rooms, made } = setup({ maxRooms: 3 });
    const summary = rooms.restore(
      [
        savedRoom('AAAAAA', ['saved-token-0000000001']),
        savedRoom('AAAAAA', ['saved-token-0000000002']),
        savedRoom('BBBBBB', ['saved-token-0000000001']),
        savedRoom('CCCCCC', ['saved-token-0000000003']),
        savedRoom('DDDDDD', ['saved-token-0000000004']),
        savedRoom('EEEEEE', ['saved-token-0000000005']),
      ],
      0,
    );
    expect(summary).toEqual({ rooms: 3, seats: 3, skipped: 3 });
    expect(made.map((r) => r.code)).toEqual(['AAAAAA', 'CCCCCC', 'DDDDDD']);
  });

  it('leaves out a room the factory refuses or that seats too few people', () => {
    const made: FakeRoom[] = [];
    const warnings: string[] = [];
    const { rooms } = setup({
      log: { ...silentLogger, warn: (msg) => warnings.push(msg) },
      factory: (options) => {
        if (options.code === 'AAAAAA') throw new RangeError('no such arena');
        const room = new FakeRoom(options);
        if (options.code === 'BBBBBB') room.seated.delete(1);
        made.push(room);
        return room;
      },
    });
    const summary = rooms.restore(
      [
        savedRoom('AAAAAA', ['saved-token-0000000001']),
        savedRoom('BBBBBB', ['saved-token-0000000002', 'saved-token-0000000003']),
        savedRoom('CCCCCC', ['saved-token-0000000004']),
      ],
      0,
    );
    expect(summary).toEqual({ rooms: 1, seats: 1, skipped: 2 });
    expect(made.map((r) => [r.code, r.disposed])).toEqual([
      ['BBBBBB', true],
      ['CCCCCC', false],
    ]);
    expect(rooms.playerCount()).toBe(1);
    // The count is taken before the room is disposed, which empties its seats.
    expect(warnings).toEqual([
      'room AAAAAA not restored: no such arena',
      'room BBBBBB not restored: the room seated 1 of 2 people',
    ]);
  });

  it("doesn't count restored rooms against any address", () => {
    const { rooms, seat } = setup();
    const privateRoom = (code: string, token: string) =>
      savedRoom(code, [token], { isPrivate: true });
    rooms.restore(
      [
        privateRoom('AAAAAA', 'saved-token-0000000001'),
        privateRoom('BBBBBB', 'saved-token-0000000002'),
        privateRoom('CCCCCC', 'saved-token-0000000003'),
      ],
      0,
    );
    for (let i = 0; i < 3; i++) seat(PRIVATE);
    expect(rooms.roomCount()).toBe(6);
  });

  it('leaves a restored room out of the autosave until someone comes back to it or joins', () => {
    const { rooms, made, seat, join } = setup();
    rooms.restore(
      [
        savedRoom('AAAAAA', ['saved-token-0000000001', 'saved-token-0000000002']),
        savedRoom('BBBBBB', ['saved-token-0000000003']),
        savedRoom('CCCCCC', ['saved-token-0000000004']),
      ],
      0,
    );
    const codes = (periodic: boolean) => rooms.save({ periodic }).map((r) => r.code);
    // The drain saves every restored room, the autosave none: a room that crashes the server
    // must not come back on every start.
    expect(codes(false)).toEqual(['AAAAAA', 'BBBBBB', 'CCCCCC']);
    expect(codes(true)).toEqual([]);

    // A resume claims its room, and so does a join by code; a refused join doesn't.
    seat({ kind: 'room', code: 'AAAAAA' }, 'saved-token-0000000001');
    seat({ kind: 'room', code: 'BBBBBB' });
    const full = made.find((r) => r.code === 'CCCCCC');
    if (full === undefined) throw new Error('CCCCCC was not restored');
    full.capacity = 1;
    expect(failure(join({ kind: 'room', code: 'CCCCCC' }).result).code).toBe(CloseCode.ROOM_FULL);
    expect(codes(true)).toEqual(['AAAAAA', 'BBBBBB']);
    // With every seat, the ones still held for a resume too.
    expect(rooms.save({ periodic: true })[0]?.seats.map((s) => s.slot)).toEqual([0, 1]);
    expect(codes(false)).toEqual(['AAAAAA', 'BBBBBB', 'CCCCCC']);
  });

  it('logs a room the autosave cannot save only the first time, and on every drain', () => {
    const errors: string[] = [];
    const { rooms, made, seat } = setup({
      log: { ...silentLogger, error: (msg) => errors.push(msg) },
    });
    const broken = seat(PUBLIC).session.room.code;
    seat(PUBLIC_FFA);
    (made[0] as FakeRoom).failSave = true;
    for (let i = 0; i < 3; i++) expect(rooms.save({ periodic: true })).toHaveLength(1);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(new RegExp(`^room ${broken} wasn't saved: Error: save broke`));
    rooms.save();
    rooms.save();
    expect(errors).toHaveLength(3);
  });

  it('saves nothing from an empty server, and restores nothing from an empty list', () => {
    const { rooms } = setup();
    expect(rooms.save()).toEqual([]);
    expect(rooms.restore([], 0)).toEqual({ rooms: 0, seats: 0, skipped: 0 });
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

describe('seats per address', () => {
  it('refuses a join by code, Quick Play and create past the limit with 4008, opening nothing', () => {
    const { rooms, join, seat } = setup({ maxSeatsPerIp: 3 });
    const first = seat(PUBLIC);
    seat(byCode(first.session));
    seat(PUBLIC_FFA);
    const refused = {
      ok: false,
      code: CloseCode.SERVER_FULL,
      reason: 'seat limit',
      metric: 'seat-limit',
    };
    expect(join(byCode(first.session)).result).toEqual(refused);
    expect(join(QUICK).result).toEqual(refused);
    expect(join(PUBLIC).result).toEqual(refused);
    expect(join(PRIVATE).result).toEqual(refused);
    expect(rooms.roomCount()).toBe(2);
    expect(rooms.playerCount()).toBe(3);
    // Other addresses are not limited by it, and a seat that is left frees its place at once.
    seat(QUICK, null, from('203.0.113.9'));
    seat(PUBLIC, null, from('203.0.113.9'));
    first.session.leave();
    seat(QUICK);
  });

  it('counts a held seat until its hold ends, even before the seat is freed', () => {
    let now = 0;
    const { join, seat } = setup({ maxSeatsPerIp: 2, now: () => now });
    seat();
    seat().session.dropped();
    now = SEAT_HOLD_MS - 1;
    expect(failure(join().result).metric).toBe('seat-limit');
    // No step has run, so the seat is still held; past its hold it no longer counts.
    now = SEAT_HOLD_MS;
    seat();
  });

  it('never refuses a resume or a takeover, even at the limit', () => {
    const { rooms, join, seat } = setup({ maxSeatsPerIp: 2 });
    const a = seat();
    const b = seat();
    b.session.dropped();
    expect(failure(join().result).metric).toBe('seat-limit');
    expect(seat(QUICK, b.session.token).session.slot).toBe(b.session.slot);
    seat(QUICK, a.session.token);
    expect(a.link.closed?.code).toBe(CloseCode.TAKEOVER);
    expect(rooms.playerCount()).toBe(2);
  });

  it('counts a resumed seat for the address it came back from', () => {
    const { join, seat } = setup({ maxSeatsPerIp: 1 });
    const wifi = seat(QUICK, null, from('203.0.113.1'));
    seat(QUICK, null, from('203.0.113.2'));
    // The player moves to another network: the seat goes with them, past that address's limit.
    const phone = seat(QUICK, wifi.session.token, from('203.0.113.2'));
    expect(phone.session.slot).toBe(wifi.session.slot);
    expect(failure(join(QUICK, null, from('203.0.113.2')).result).metric).toBe('seat-limit');
    seat(QUICK, null, from('203.0.113.1'));
  });

  it('counts restored seats for no address until they are resumed', () => {
    const { rooms, join, seat } = setup({ maxSeatsPerIp: 1 });
    rooms.restore([savedRoom('AAAAAA', ['saved-token-0000000001', 'saved-token-0000000002'])], 0);
    const restored: JoinRequest = { kind: 'room', code: 'AAAAAA' };
    // Addresses aren't saved, so the two held seats count for no one.
    seat(restored);
    expect(failure(join(restored).result).metric).toBe('seat-limit');
    // A resume goes through at the limit, and its seat counts from then on.
    seat(restored, 'saved-token-0000000001');
    seat(restored, 'saved-token-0000000002', from('203.0.113.9'));
    expect(failure(join(restored, null, from('203.0.113.9')).result).metric).toBe('seat-limit');
    expect(rooms.playerCount()).toBe(3);
  });

  it('counts IPv6 addresses by /64', () => {
    const { join, seat } = setup({ maxSeatsPerIp: 2 });
    seat(QUICK, null, from('2001:db8:1:2::1'));
    seat(QUICK, null, from('2001:db8:1:2:ffff::2'));
    expect(failure(join(QUICK, null, from('2001:db8:1:2::3')).result).metric).toBe('seat-limit');
    seat(QUICK, null, from('2001:db8:1:3::1'));
  });

  it('has no limit unless one is given', () => {
    const { rooms, seat } = setup();
    for (let i = 0; i < 40; i++) seat();
    expect(rooms.playerCount()).toBe(40);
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
    expect(lonely.link.closed).toEqual({
      code: CloseCode.ROOM_NOT_FOUND,
      reason: 'room reclaimed',
    });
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
    expect(b.link.closed).toEqual({ code: CloseCode.ROOM_NOT_FOUND, reason: 'room reclaimed' });
    expect(a.link.closed).toBeNull();
    seat(PUBLIC);
    expect(a.link.closed).toEqual({ code: CloseCode.ROOM_NOT_FOUND, reason: 'room reclaimed' });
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
