import { describe, expect, it } from 'vitest';
import type { BakeNav } from '../../src/saltline/bake.ts';
import {
  ASSIST_DAMAGE_MIN,
  BTN_THROW,
  CREDIT_WINDOW_SECONDS,
  clearMatchEvents,
  createMatch,
  createMatchEvent,
  createMatchRules,
  DEFAULT_MATCH_RULES,
  ELIMINATION_ICON_IDS,
  EliminationCause,
  EliminationCauseKind,
  type EliminationCauseKindName,
  eliminationFeedEntry,
  eliminationIconId,
  joinMatch,
  type KillFeedEntry,
  leaveMatch,
  MATCH_PHASES,
  type MatchArena,
  type MatchDamageOptions,
  type MatchEvent,
  MatchEventType,
  type MatchModeName,
  type MatchRules,
  type MatchSeat,
  MatchSeatState,
  type MatchState,
  type MatchWorld,
  matchDamage,
  matchTeamSize,
  spawnYaw,
  stepMatch,
} from '../../src/saltline/match.ts';
import { navFor } from '../../src/saltline/nav.ts';
import { hash32 } from '../../src/saltline/rng.ts';
import {
  createPlayerState,
  createStepEvents,
  type PlayerState,
  type StepEvents,
} from '../../src/saltline/state.ts';
import { DEFAULT_TUNING } from '../../src/saltline/tuning.ts';
import { Btn, type Vec3 } from '../../src/saltline/types.ts';
import { Slot } from '../../src/saltline/weapons.ts';
import { createWorld, type World } from '../../src/saltline/world.ts';

const T = DEFAULT_TUNING;
const { HIT, ELIMINATION, RESPAWN, PROTECTION_END, ARENA_EDGE, PHASE, SCORE, TEAM } =
  MatchEventType;
const { EMPTY, JOINING, IN_PLAY, OUT } = MatchSeatState;
/** The spec's timers at 60 ticks/s. */
const WARMUP = 900;
const LIVE = 36000;
const RESPAWN_DELAY = 180;
const PROTECTION = 120;
const EDGE = 300;
const MAIN: MatchArena[] = [{ id: 'main', x: 0, z: 0, radius: 110 }];

const v = (x: number, y: number, z: number): Vec3 => ({ x, y, z });

/** Flat ground at y 0 over ±500 m, nothing else. */
function openWorld(): World {
  return createWorld({ quayX: 1e9, bounds: { min: v(-500, -10, -500), max: v(500, 100, 500) } });
}

interface Room {
  m: MatchState;
  world: MatchWorld;
  players: (PlayerState | null)[];
  events: (StepEvents | null)[];
  tick: number;
}

interface RoomOptions {
  seats?: number;
  seed?: number;
  rules?: Partial<MatchRules>;
  arenas?: MatchArena[];
  world?: MatchWorld;
}

/** A server room at tick 0: seed 1234, one 110 m arena at the origin, 4 seats by default. */
function room(mode: MatchModeName, o: RoomOptions = {}): Room {
  const seats = o.seats ?? 4;
  const m = createMatch({
    mode,
    seed: o.seed ?? 1234,
    tick: 0,
    arenas: o.arenas ?? MAIN,
    seats,
    rules: { ...createMatchRules(), ...o.rules },
  });
  return {
    m,
    world: o.world ?? openWorld(),
    players: new Array<PlayerState | null>(seats).fill(null),
    events: new Array<StepEvents | null>(seats).fill(null),
    tick: 0,
  };
}

function join(r: Room, ...ids: number[]): void {
  for (const id of ids) {
    r.players[id] = createPlayerState(T);
    r.events[id] = createStepEvents();
    joinMatch(r.m, id);
  }
}

function leave(r: Room, id: number): void {
  leaveMatch(r.m, id);
  r.players[id] = null;
  r.events[id] = null;
}

/** One server tick: `before` stands in for the seat steps and attacks, then stepMatch runs. */
function step(r: Room, before?: () => void): MatchEvent[] {
  clearMatchEvents(r.m);
  for (const ev of r.events) {
    if (ev) {
      ev.damaged = 0;
      ev.attackCount = 0;
    }
  }
  r.tick++;
  before?.();
  stepMatch(r.m, r.tick, r.world, r.players, r.events, T);
  return r.m.events.slice(0, r.m.eventCount).map((e) => ({ ...e }));
}

function run(r: Room, n: number): MatchEvent[] {
  const all: MatchEvent[] = [];
  for (let i = 0; i < n; i++) all.push(...step(r));
  return all;
}

const seat = (r: Room, id: number): MatchSeat => r.m.seats[id] as MatchSeat;
const player = (r: Room, id: number): PlayerState => r.players[id] as PlayerState;
const stepEvents = (r: Room, id: number): StepEvents => r.events[id] as StepEvents;
const ofType = (evs: MatchEvent[], type: number): MatchEvent[] =>
  evs.filter((e) => e.type === type);
const brief = (evs: MatchEvent[]): number[][] => evs.map((e) => [e.type, e.target]);

function hit(
  r: Room,
  target: number,
  actor: number,
  amount: number,
  weapon: number = Slot.PRIMARY,
  head = false,
  opts?: MatchDamageOptions,
): number {
  return matchDamage(r.m, r.players, target, actor, amount, weapon, head, opts);
}

function stepWithFeed(
  r: Room,
  before?: () => void,
): { events: MatchEvent[]; feed: KillFeedEntry[] } {
  clearMatchEvents(r.m);
  for (const ev of r.events) {
    if (ev) {
      ev.damaged = 0;
      ev.attackCount = 0;
      ev.rescued = false;
    }
  }
  r.tick++;
  before?.();
  stepMatch(r.m, r.tick, r.world, r.players, r.events, T);
  return {
    events: r.m.events.slice(0, r.m.eventCount).map((e) => ({ ...e })),
    feed: r.m.killFeed.slice(0, r.m.killFeedCount).map(eliminationFeedEntry),
  };
}

/** Puts seat `id`'s player at (dx, dz) from the arena centre, on the ground. */
function place(r: Room, id: number, dx: number, dz: number): void {
  const p = player(r, id);
  p.pos.x = r.m.arenaX + dx;
  p.pos.y = 0;
  p.pos.z = r.m.arenaZ + dz;
}

/** Takes seat `id`'s player out of play the way a fatal fall in the movement step does. */
function fall(r: Room, id: number, damaged: number): void {
  const p = player(r, id);
  p.health = 0;
  p.alive = false;
  stepEvents(r, id).damaged = damaged;
}

/** A room in its live phase (default timers) with seats 0..n-1 in play and unprotected. */
function liveRoom(mode: MatchModeName, n: number, o: RoomOptions = {}): Room {
  const r = room(mode, { seats: n, ...o });
  for (let i = 0; i < n; i++) join(r, i);
  run(r, WARMUP + PROTECTION);
  return r;
}

describe('createMatch', () => {
  it('starts in warm-up with every seat empty', () => {
    const m = createMatch({ mode: 'ffa', seed: 7, tick: 500, arenas: MAIN, seats: 6 });
    expect(m).toMatchObject({ phase: 'warmup', tick: 500, phaseEndTick: 500 + WARMUP });
    expect(m).toMatchObject({ matchIndex: 0, scoreLimit: 30, winner: -1, eventCount: 0 });
    expect(m.teamScores).toEqual([0, 0]);
    expect(m.sightBudget).toBe(128);
    expect(m.events).toHaveLength(64);
    expect(m.seats.map((s) => s.id)).toEqual([0, 1, 2, 3, 4, 5]);
    for (const s of m.seats) {
      expect(s).toMatchObject({ state: EMPTY, team: -1, eliminations: 0, timesEliminated: 0 });
      expect(s).toMatchObject({ lastDamager: -1, lastWeapon: -1, respawnTick: -1 });
      expect(s).toMatchObject({ protectionEndTick: -1, edgeTick: -1, spawnTick: -1 });
    }
    const tdm = createMatch({ mode: 'tdm', seed: 7, tick: 0, arenas: MAIN });
    expect(tdm.scoreLimit).toBe(50);
    expect(tdm.seats).toHaveLength(16);
  });

  it('keeps the seed as a u32 and picks the first arena from it', () => {
    const arenas: MatchArena[] = [
      { id: 'a', x: 0, z: 0, radius: 110 },
      { id: 'b', x: 200, z: 0, radius: 60 },
      { id: 'c', x: -200, z: 100, radius: 80 },
    ];
    const picked = new Set<string>();
    for (let k = -32; k < 32; k++) {
      const m = createMatch({ mode: 'ffa', seed: k, tick: 0, arenas });
      expect(m.seed).toBe(k >>> 0);
      const i = hash32(k >>> 0) % 3;
      const a = arenas[i] as MatchArena;
      expect([m.arenaIndex, m.arenaId, m.arenaX, m.arenaZ, m.arenaRadius]).toEqual([
        i,
        a.id,
        a.x,
        a.z,
        a.radius,
      ]);
      picked.add(m.arenaId);
    }
    expect(picked.size).toBe(3);
  });

  it('skips unusable arenas, unless none is usable', () => {
    const mixed: MatchArena[] = [
      { id: 'a', x: 0, z: 0, radius: 50, usable: false },
      { id: 'b', x: 100, z: 0, radius: 50 },
      { id: 'c', x: 200, z: 0, radius: 50, usable: false },
      { id: 'd', x: 300, z: 0, radius: 50, usable: true },
    ];
    const none = mixed.map((a) => ({ ...a, usable: false }));
    const seen = new Set<string>();
    for (let seed = 0; seed < 64; seed++) {
      const m = createMatch({ mode: 'ffa', seed, tick: 0, arenas: mixed });
      expect(m.arenaId).toBe(hash32(seed) % 2 === 0 ? 'b' : 'd');
      seen.add(m.arenaId);
      const all = createMatch({ mode: 'ffa', seed, tick: 0, arenas: none });
      expect(all.arenaIndex).toBe(hash32(seed) % 4);
    }
    expect([...seen].sort()).toEqual(['b', 'd']);
  });

  it('throws without arenas', () => {
    expect(() => createMatch({ mode: 'ffa', seed: 1, tick: 0, arenas: [] })).toThrow(RangeError);
  });

  it('defaults to the spec rules', () => {
    expect(createMatchRules()).toEqual({
      ffaScoreLimit: 30,
      tdmScoreLimit: 50,
      timeLimit: 600,
      warmup: 15,
      scoreboard: 10,
      respawnDelay: 3,
      protection: 2,
      edgeCountdown: 5,
      spawnMinDistance: 25,
      spawnCandidates: 40,
      spawnRadius: 0.7,
      spawnSightRays: 128,
    });
    expect(Object.isFrozen(DEFAULT_MATCH_RULES)).toBe(true);
    expect(DEFAULT_MATCH_RULES).toEqual(createMatchRules());
    expect(createMatchRules()).not.toBe(createMatchRules());
    expect(MATCH_PHASES).toEqual(['warmup', 'live', 'scoreboard']);
    expect(createMatchEvent()).toEqual({
      type: HIT,
      target: -1,
      actor: -1,
      damage: 0,
      dir: 0,
      head: false,
      lethal: false,
      cause: EliminationCause.OTHER,
      weapon: -1,
      ticks: 0,
      value: 0,
    });
  });
});

describe('joining and leaving', () => {
  it('spawns a joiner at the next step, protected, inside the arena and facing its centre', () => {
    const r = room('ffa');
    join(r, 2);
    expect(seat(r, 2).state).toBe(JOINING);
    expect(hit(r, 2, -1, 10)).toBe(0);
    expect(step(r)).toEqual([{ ...createMatchEvent(), type: RESPAWN, target: 2 }]);
    expect(seat(r, 2)).toMatchObject({ state: IN_PLAY, spawnTick: 1, respawnTick: -1 });
    expect(seat(r, 2).protectionEndTick).toBe(1 + PROTECTION);
    const p = player(r, 2);
    expect(p).toMatchObject({ alive: true, health: 100, invulnerable: true });
    const d = Math.hypot(p.pos.x, p.pos.z);
    expect(d).toBeGreaterThan(0);
    expect(d).toBeLessThanOrEqual(0.7 * 110);
    expect(p.pos.y).toBe(0);
    // Forward is (-sin yaw, -cos yaw); it points at the centre.
    expect((Math.sin(p.yaw) * p.pos.x + Math.cos(p.yaw) * p.pos.z) / d).toBeCloseTo(1, 12);
  });

  it('keeps an occupied seat as it is and rejects seats out of range', () => {
    const r = room('tdm');
    join(r, 0);
    seat(r, 0).eliminations = 3;
    expect(joinMatch(r.m, 0)).toBe(0);
    expect(seat(r, 0)).toMatchObject({ state: JOINING, eliminations: 3 });
    expect(() => joinMatch(r.m, 4)).toThrow(RangeError);
    expect(() => joinMatch(r.m, -1)).toThrow(RangeError);
    expect(joinMatch(room('ffa').m, 1)).toBe(-1);
    leave(r, 0);
    expect(seat(r, 0)).toMatchObject({ state: EMPTY, team: -1, eliminations: 0 });
    expect(() => leaveMatch(r.m, 0)).not.toThrow();
    expect(() => leaveMatch(r.m, 99)).not.toThrow();
  });

  it('puts TDM joiners on the smaller team, then the one behind on score, then team 0', () => {
    const r = room('tdm', { seats: 6 });
    expect([0, 1, 2, 3].map((i) => joinMatch(r.m, i))).toEqual([0, 1, 0, 1]);
    r.m.teamScores[0] = 5;
    r.m.teamScores[1] = 2;
    expect(joinMatch(r.m, 4)).toBe(1);
    expect(joinMatch(r.m, 5)).toBe(0);
    expect([matchTeamSize(r.m, 0), matchTeamSize(r.m, 1)]).toEqual([3, 3]);
    const q = room('tdm');
    joinMatch(q.m, 0);
    joinMatch(q.m, 1);
    q.m.teamScores[0] = 2;
    q.m.teamScores[1] = 5;
    expect(joinMatch(q.m, 2)).toBe(0);
  });
});

describe('spawn protection', () => {
  it('lasts 120 ticks', () => {
    const r = room('ffa');
    join(r, 0);
    step(r);
    expect(ofType(run(r, PROTECTION - 1), PROTECTION_END)).toEqual([]);
    expect(player(r, 0).invulnerable).toBe(true);
    expect(hit(r, 0, -1, 10)).toBe(0);
    expect(brief(step(r))).toEqual([[PROTECTION_END, 0]]);
    expect(r.tick).toBe(1 + PROTECTION);
    expect(player(r, 0).invulnerable).toBe(false);
    expect(seat(r, 0).protectionEndTick).toBe(-1);
    expect(hit(r, 0, -1, 10)).toBe(10);
  });

  it('ends early when the player attacks', () => {
    const r = room('ffa');
    join(r, 0);
    step(r);
    run(r, 10);
    const evs = step(r, () => {
      stepEvents(r, 0).attackCount = 1;
    });
    expect(brief(evs)).toEqual([[PROTECTION_END, 0]]);
    expect(player(r, 0).invulnerable).toBe(false);
  });
});

describe('damage and credit', () => {
  it('applies attack damage with a HIT event and records credit', () => {
    const r = liveRoom('ffa', 3);
    place(r, 0, 0, 0);
    place(r, 1, 10, 0);
    let applied = 0;
    const evs = step(r, () => {
      applied = hit(r, 0, 1, 26);
    });
    expect(applied).toBe(26);
    expect(evs).toEqual([
      {
        type: HIT,
        target: 0,
        actor: 1,
        damage: 26,
        dir: -Math.PI / 2,
        head: false,
        lethal: false,
        cause: EliminationCause.ATTACK,
        weapon: Slot.PRIMARY,
        ticks: 0,
        value: 0,
      },
    ]);
    expect(player(r, 0).health).toBe(74);
    expect(seat(r, 0)).toMatchObject({ lastDamager: 1, lastWeapon: Slot.PRIMARY, lastHead: false });
  });

  it('eliminates on a lethal hit and scores it in the live phase', () => {
    const r = liveRoom('ffa', 3);
    const evs = step(r, () => hit(r, 0, 1, 150, Slot.SIDEARM, true));
    expect(evs.map((e) => e.type)).toEqual([HIT, ELIMINATION, SCORE]);
    expect(evs[0]).toMatchObject({ damage: 150, lethal: true, head: true, weapon: Slot.SIDEARM });
    expect(evs[1]).toMatchObject({ target: 0, actor: 1, cause: EliminationCause.ATTACK });
    expect(evs[1]).toMatchObject({ weapon: Slot.SIDEARM, head: true, lethal: true });
    expect(evs[2]).toMatchObject({ target: 0, actor: 1, value: 1 });
    expect(seat(r, 0)).toMatchObject({ state: OUT, timesEliminated: 1, lastDamager: -1 });
    expect(seat(r, 0).respawnTick).toBe(r.tick + RESPAWN_DELAY);
    expect(seat(r, 1).eliminations).toBe(1);
    expect(player(r, 0).alive).toBe(false);
  });

  it('ignores self-damage, empty or unknown seats, bad amounts, and protected or out targets', () => {
    const r = liveRoom('ffa', 3, { seats: 4 });
    const evs = step(r, () => {
      expect(hit(r, 0, 0, 10)).toBe(0);
      expect(hit(r, 3, 0, 10)).toBe(0);
      expect(hit(r, 0, 3, 10)).toBe(0);
      expect(hit(r, 9, 0, 10)).toBe(0);
      expect(hit(r, 0, 9, 10)).toBe(0);
      expect(hit(r, 0, 1, 0)).toBe(0);
      expect(hit(r, 0, 1, -5)).toBe(0);
      expect(hit(r, 0, 1, Number.NaN)).toBe(0);
    });
    expect(evs).toEqual([]);
    expect(player(r, 0).health).toBe(100);
    expect(seat(r, 0).lastDamager).toBe(-1);
    step(r, () => hit(r, 0, 1, 100));
    expect(hit(r, 0, 2, 10)).toBe(0);
    run(r, RESPAWN_DELAY);
    expect(seat(r, 0).state).toBe(IN_PLAY);
    expect(hit(r, 0, 2, 10)).toBe(0);
  });

  it('takes damage without an attacker, with no credit', () => {
    const r = liveRoom('ffa', 2);
    const evs = step(r, () => hit(r, 0, -1, 30));
    const base = { ...createMatchEvent(), type: HIT, target: 0, cause: EliminationCause.ATTACK };
    expect(evs).toEqual([{ ...base, damage: 30 }]);
    expect(seat(r, 0).lastDamager).toBe(-1);
    const out = step(r, () => hit(r, 0, -1, 70));
    expect(out.map((e) => e.type)).toEqual([HIT, ELIMINATION, SCORE]);
    expect(out[1]).toMatchObject({ actor: -1, weapon: -1, head: false });
    expect(out[2]).toMatchObject({ actor: -1, value: 0 });
    expect(seat(r, 0).timesEliminated).toBe(1);
  });

  it('reports fall damage, and credits a fatal fall to the last attacker', () => {
    const r = liveRoom('ffa', 3);
    player(r, 1).health = 80;
    const minor = step(r, () => {
      stepEvents(r, 1).damaged = 20;
    });
    expect(minor).toEqual([
      { ...createMatchEvent(), type: HIT, target: 1, damage: 20, cause: EliminationCause.FALL },
    ]);
    step(r, () => hit(r, 0, 2, 30, Slot.SIDEARM, true));
    const evs = step(r, () => fall(r, 0, 70));
    expect(evs.map((e) => e.type)).toEqual([HIT, ELIMINATION, SCORE]);
    expect(evs[0]).toMatchObject({ target: 0, actor: -1, damage: 70, lethal: true });
    expect(evs[0]).toMatchObject({ cause: EliminationCause.FALL, weapon: -1 });
    expect(evs[1]).toMatchObject({ target: 0, actor: 2, cause: EliminationCause.FALL });
    expect(evs[1]).toMatchObject({ weapon: -1, head: false });
    expect(evs[2]).toMatchObject({ actor: 2, value: 1 });
  });

  it('drops credit once health is full again, and when the attacker leaves', () => {
    const r = liveRoom('ffa', 3);
    step(r, () => hit(r, 0, 1, 10));
    expect(seat(r, 0).lastDamager).toBe(1);
    player(r, 0).health = 100;
    step(r);
    expect(seat(r, 0)).toMatchObject({ lastDamager: -1, lastWeapon: -1, lastHead: false });
    const evs = step(r, () => fall(r, 0, 0));
    expect(evs.map((e) => e.type)).toEqual([ELIMINATION, SCORE]);
    expect(evs[0]).toMatchObject({ actor: -1, cause: EliminationCause.OTHER });
    expect(evs[1]).toMatchObject({ actor: -1, value: 0 });
    expect(seat(r, 1).eliminations).toBe(0);

    step(r, () => hit(r, 2, 1, 10, Slot.SIDEARM, true));
    expect(seat(r, 2)).toMatchObject({ lastDamager: 1, lastWeapon: Slot.SIDEARM, lastHead: true });
    leave(r, 1);
    expect(seat(r, 2)).toMatchObject({ lastDamager: -1, lastWeapon: -1, lastHead: false });
  });

  it('respawns 180 ticks after an elimination, healed and protected', () => {
    const r = liveRoom('ffa', 2);
    step(r, () => hit(r, 0, 1, 100));
    const out = r.tick;
    expect(ofType(run(r, RESPAWN_DELAY - 1), RESPAWN)).toEqual([]);
    expect(brief(step(r))).toEqual([[RESPAWN, 0]]);
    expect(r.tick).toBe(out + RESPAWN_DELAY);
    expect(seat(r, 0)).toMatchObject({ state: IN_PLAY, spawnTick: r.tick, respawnTick: -1 });
    expect(seat(r, 0).protectionEndTick).toBe(r.tick + PROTECTION);
    expect(player(r, 0)).toMatchObject({ alive: true, health: 100, invulnerable: true });
  });
});

describe('arena edge', () => {
  it('counts down 300 ticks outside the arena, then takes the player out of play', () => {
    const r = liveRoom('ffa', 2);
    step(r, () => hit(r, 0, 1, 10));
    place(r, 0, 110.5, 0);
    expect(step(r)).toEqual([{ ...createMatchEvent(), type: ARENA_EDGE, target: 0, ticks: EDGE }]);
    expect(seat(r, 0).edgeTick).toBe(r.tick + EDGE);
    expect(run(r, EDGE - 1)).toEqual([]);
    const evs = step(r);
    expect(evs.map((e) => e.type)).toEqual([ELIMINATION, SCORE]);
    expect(evs[0]).toMatchObject({ target: 0, actor: 1, cause: EliminationCause.ARENA_EDGE });
    expect(evs[1]).toMatchObject({ actor: 1, value: 1 });
    expect(player(r, 0)).toMatchObject({ alive: false, health: 0 });
    expect(seat(r, 0).edgeTick).toBe(-1);
  });

  it('cancels the countdown on return and restarts it on the next exit', () => {
    const r = liveRoom('ffa', 2);
    place(r, 0, 0, 110);
    expect(step(r)).toEqual([]);
    place(r, 0, 0, -111);
    expect(brief(step(r))).toEqual([[ARENA_EDGE, 0]]);
    expect(run(r, 100)).toEqual([]);
    place(r, 0, 50, 0);
    expect(step(r)).toEqual([{ ...createMatchEvent(), type: ARENA_EDGE, target: 0, ticks: 0 }]);
    expect(seat(r, 0).edgeTick).toBe(-1);
    place(r, 0, -120, 0);
    expect(step(r).map((e) => e.ticks)).toEqual([EDGE]);
  });

  it('applies through spawn protection', () => {
    const r = room('ffa', { rules: { protection: 10, edgeCountdown: 1 } });
    join(r, 0);
    step(r);
    place(r, 0, 200, 0);
    expect(step(r).map((e) => [e.type, e.ticks])).toEqual([[ARENA_EDGE, 60]]);
    run(r, 59);
    const evs = step(r);
    expect(evs).toHaveLength(1);
    expect(evs[0]).toMatchObject({ type: ELIMINATION, target: 0, actor: -1 });
    expect(evs[0]).toMatchObject({ cause: EliminationCause.ARENA_EDGE });
    expect(player(r, 0).alive).toBe(false);
    expect(seat(r, 0).protectionEndTick).toBe(-1);
  });
});

describe('phases', () => {
  it('does not score in warm-up', () => {
    const r = room('ffa');
    join(r, 0, 1);
    run(r, PROTECTION + 1);
    const evs = step(r, () => hit(r, 0, 1, 100));
    expect(evs.map((e) => e.type)).toEqual([HIT, ELIMINATION]);
    expect([seat(r, 1).eliminations, seat(r, 0).timesEliminated]).toEqual([0, 0]);
    expect(r.m.phase).toBe('warmup');
  });

  it('goes live after 900 ticks: scores reset and everyone respawns', () => {
    const r = room('ffa', { seats: 3 });
    join(r, 0, 1, 2);
    run(r, WARMUP - 2);
    step(r, () => hit(r, 0, 1, 100));
    seat(r, 1).eliminations = 4;
    const evs = step(r);
    expect(r.tick).toBe(WARMUP);
    expect(evs.map((e) => [e.type, e.target, e.value])).toEqual([
      [PHASE, -1, 1],
      [RESPAWN, 0, 0],
      [RESPAWN, 1, 0],
      [RESPAWN, 2, 0],
    ]);
    expect(r.m).toMatchObject({ phase: 'live', phaseEndTick: WARMUP + LIVE, winner: -1 });
    expect(seat(r, 1).eliminations).toBe(0);
    for (let i = 0; i < 3; i++) {
      expect(seat(r, i)).toMatchObject({ state: IN_PLAY, spawnTick: WARMUP });
      expect(seat(r, i).protectionEndTick).toBe(WARMUP + PROTECTION);
    }
  });

  it('ends FFA at 30 eliminations and freezes the scores', () => {
    const r = liveRoom('ffa', 16);
    const sweep = (): void => {
      for (let j = 1; j < 16; j++) hit(r, j, 0, 100);
    };
    const first = step(r, sweep);
    run(r, RESPAWN_DELAY + PROTECTION);
    const last = step(r, () => {
      sweep();
      fall(r, 0, 0);
    });
    const values = [...ofType(first, SCORE), ...ofType(last, SCORE)].map((e) => e.value);
    expect(values).toEqual(Array.from({ length: 30 }, (_, i) => i + 1));
    expect(r.m).toMatchObject({ winner: 0, phase: 'scoreboard', phaseEndTick: r.tick + 600 });
    expect(seat(r, 0)).toMatchObject({ eliminations: 30, timesEliminated: 0, state: OUT });
    expect(last[last.length - 1]).toMatchObject({ type: PHASE, value: 2 });
    expect(r.players.every((p) => p?.invulnerable)).toBe(true);
  });

  it('ends TDM at 50 team eliminations', () => {
    const r = liveRoom('tdm', 16);
    const values: number[] = [];
    for (let round = 0; round < 7; round++) {
      if (round > 0) run(r, RESPAWN_DELAY + PROTECTION);
      const evs = step(r, () => {
        for (let j = 1; j < 16; j += 2) hit(r, j, j - 1, 100);
      });
      values.push(...ofType(evs, SCORE).map((e) => e.value));
    }
    expect(values).toEqual(Array.from({ length: 50 }, (_, i) => i + 1));
    expect(r.m).toMatchObject({ winner: 0, phase: 'scoreboard' });
    expect(r.m.teamScores).toEqual([50, 0]);
    expect([0, 2, 4].map((i) => seat(r, i).eliminations)).toEqual([7, 7, 6]);
  });

  it('decides a timed-out match: most eliminations, then fewest times out; else a draw', () => {
    const rules = { warmup: 1, timeLimit: 3, protection: 0.5 };
    const play = (mode: MatchModeName, script: (r: Room) => void): number => {
      const r = room(mode, { rules });
      join(r, 0, 1, 2, 3);
      run(r, 60 + 30);
      step(r, () => script(r));
      run(r, 239 - r.tick);
      expect(r.m.phase).toBe('live');
      step(r);
      expect(r.m.phase).toBe('scoreboard');
      return r.m.winner;
    };
    // Seats 0 and 2 both eliminate once; 2 was also out once.
    expect(play('ffa', (r) => hit(r, 3, 2, 100) + hit(r, 2, 0, 100))).toBe(0);
    expect(play('ffa', (r) => hit(r, 1, 0, 100) + hit(r, 3, 2, 100))).toBe(-1);
    expect(play('tdm', (r) => hit(r, 0, 1, 100))).toBe(1);
    expect(play('tdm', () => {})).toBe(-1);
  });

  it('on the scoreboard: no damage or respawns, joiners spawn, protection holds, edges cancel', () => {
    const r = room('ffa', { rules: { warmup: 1, timeLimit: 1, scoreboard: 5, protection: 0.25 } });
    join(r, 0, 1, 2);
    run(r, 60 + 15);
    step(r, () => hit(r, 1, 0, 100));
    place(r, 2, 200, 0);
    run(r, 119 - r.tick);
    const evs = step(r);
    expect(r.m).toMatchObject({ phase: 'scoreboard', winner: 0, phaseEndTick: 120 + 300 });
    expect(evs.map((e) => [e.type, e.target, e.value, e.ticks])).toEqual([
      [PHASE, -1, 2, 0],
      [ARENA_EDGE, 2, 0, 0],
    ]);
    expect([0, 1, 2].map((i) => player(r, i).invulnerable)).toEqual([true, true, true]);
    expect(seat(r, 0).protectionEndTick).toBe(-1);
    expect(hit(r, 0, 2, 10)).toBe(0);
    join(r, 3);
    expect(brief(run(r, 419 - r.tick))).toEqual([[RESPAWN, 3]]);
    expect(seat(r, 1)).toMatchObject({ state: OUT, respawnTick: 76 + RESPAWN_DELAY });
    expect(player(r, 3).invulnerable).toBe(true);
    expect(brief(step(r))).toEqual([
      [PHASE, -1],
      [RESPAWN, 0],
      [RESPAWN, 1],
      [RESPAWN, 2],
      [RESPAWN, 3],
    ]);
    expect(r.m).toMatchObject({ phase: 'warmup', matchIndex: 1, winner: -1 });
    expect(r.m.phaseEndTick).toBe(420 + 60);
    expect(seat(r, 0).eliminations).toBe(0);
  });

  it('rotates through the usable arenas, one match each', () => {
    const arenas: MatchArena[] = [
      { id: 'a', x: 0, z: 0, radius: 60 },
      { id: 'b', x: 200, z: 0, radius: 60, usable: false },
      { id: 'c', x: -200, z: 100, radius: 80 },
      { id: 'd', x: 0, z: 300, radius: 50 },
    ];
    const r = room('ffa', { arenas, rules: { warmup: 1, timeLimit: 1, scoreboard: 1 } });
    join(r, 0);
    const ids = [r.m.arenaId];
    for (let k = 0; k < 4; k++) {
      run(r, 180);
      ids.push(r.m.arenaId);
      const p = player(r, 0);
      const d = Math.hypot(p.pos.x - r.m.arenaX, p.pos.z - r.m.arenaZ);
      expect(d).toBeLessThanOrEqual(0.7 * r.m.arenaRadius);
    }
    const order = ['a', 'c', 'd'];
    const s = order.indexOf(ids[0] as string);
    expect(s).toBeGreaterThanOrEqual(0);
    expect(ids).toEqual([0, 1, 2, 3, 4].map((k) => order[(s + k) % 3]));
    expect(r.m).toMatchObject({ matchIndex: 4, phase: 'warmup' });
  });
});

describe('teams', () => {
  it('moves a respawning player to the smaller team when the teams differ by 2', () => {
    const r = liveRoom('tdm', 4);
    expect(hit(r, 2, 0, 10)).toBe(0);
    leave(r, 1);
    leave(r, 3);
    step(r, () => hit(r, 2, -1, 100));
    run(r, RESPAWN_DELAY - 1);
    expect(step(r).map((e) => [e.type, e.target, e.value])).toEqual([
      [TEAM, 2, 1],
      [RESPAWN, 2, 0],
    ]);
    expect([matchTeamSize(r.m, 0), matchTeamSize(r.m, 1)]).toEqual([1, 1]);
  });

  it("drops credit when the attacker has since moved to the target's team", () => {
    const r = liveRoom('tdm', 6);
    step(r, () => hit(r, 1, 0, 26) + hit(r, 0, 3, 100));
    leave(r, 3);
    leave(r, 5);
    run(r, RESPAWN_DELAY);
    expect(seat(r, 0).team).toBe(1);
    expect(seat(r, 1)).toMatchObject({ team: 1, lastDamager: 0 });
    expect(hit(r, 1, 0, 10)).toBe(0);
    const evs = step(r, () => fall(r, 1, 74));
    expect(evs.map((e) => e.type)).toEqual([HIT, ELIMINATION, SCORE]);
    expect(evs[1]).toMatchObject({ target: 1, actor: -1, cause: EliminationCause.FALL });
    expect(evs[2]).toMatchObject({ actor: -1, value: 0 });
    expect(seat(r, 0).eliminations).toBe(0);
    expect(r.m.teamScores).toEqual([0, 1]);
  });

  it('rebalances the teams at warm-up, moving the highest seat of the bigger team', () => {
    const r = room('tdm', { seats: 6, rules: { warmup: 1, timeLimit: 1, scoreboard: 1 } });
    join(r, 0, 1, 2, 3, 4, 5);
    run(r, 120);
    expect(r.m.phase).toBe('scoreboard');
    leave(r, 1);
    leave(r, 3);
    expect(run(r, 60).map((e) => [e.type, e.target, e.value])).toEqual([
      [PHASE, -1, 0],
      [TEAM, 4, 1],
      [RESPAWN, 0, 0],
      [RESPAWN, 2, 0],
      [RESPAWN, 4, 0],
      [RESPAWN, 5, 0],
    ]);
    expect([0, 2, 4, 5].map((i) => seat(r, i).team)).toEqual([0, 0, 1, 1]);
  });
});

describe('spawn choice', () => {
  /** Seat 1 holds the arena centre; seat 0 rejoins `n` times, one tick apart. */
  function spawns(o: RoomOptions, n: number): Vec3[] {
    const r = room('ffa', o);
    join(r, 1);
    step(r);
    place(r, 1, 0, 0);
    const at: Vec3[] = [];
    for (let k = 0; k < n; k++) {
      leave(r, 0);
      join(r, 0);
      step(r);
      const p = player(r, 0);
      at.push(v(p.pos.x, p.pos.y, p.pos.z));
    }
    return at;
  }

  function navWorld(blocked: (x: number, z: number) => boolean): World {
    const world = openWorld();
    const nav: BakeNav = {
      minX: -100,
      minZ: -100,
      cell: 2,
      w: 100,
      h: 100,
      blocked: new Uint8Array(100 * 100),
      zone: { minX: -100, minZ: -100, maxX: 100, maxZ: 100 },
    };
    for (let i = 0; i < 100 * 100; i++) {
      nav.blocked[i] = blocked(-100 + (i % 100) * 2, -100 + Math.floor(i / 100) * 2) ? 1 : 0;
    }
    world.level = { nav, spawns: [], arenas: [] };
    return world;
  }

  it('spawns at least 25 m from opponents, within 0.7 of the arena radius', () => {
    for (const p of spawns({}, 40)) {
      const d = Math.hypot(p.x, p.z);
      expect(d).toBeGreaterThanOrEqual(25);
      expect(d).toBeLessThanOrEqual(0.7 * 110);
      expect(p.y).toBe(0);
    }
  });

  it('prefers points the opponents cannot see', () => {
    const world = openWorld();
    world.addBox([30, 0, -200], [32, 50, 200]);
    const eye = T.move.standEye;
    for (const p of spawns({ world }, 20)) {
      expect(p.x).toBeGreaterThanOrEqual(30);
      expect(world.lineOfSight(v(0, eye, 0), v(p.x, p.y + eye, p.z))).toBe(false);
    }
  });

  it('falls back to the point farthest from the opponents', () => {
    for (const p of spawns({ arenas: [{ id: 'tiny', x: 0, z: 0, radius: 10 }] }, 20)) {
      const d = Math.hypot(p.x, p.z);
      expect(d).toBeGreaterThan(0.85 * 7);
      expect(d).toBeLessThanOrEqual(7);
    }
  });

  it('only spawns on open nav cells, and at the arena centre when none is open', () => {
    for (const p of spawns({ world: navWorld((x) => x < 0) }, 20)) {
      expect(p.x).toBeGreaterThanOrEqual(0);
    }
    for (const p of spawns({ world: navWorld(() => true) }, 3)) {
      expect([p.x, p.y, p.z]).toEqual([0, 0, 0]);
    }
  });

  it('spawns nearest the centre on the main component when no candidate fits', () => {
    // The nav grid is blocked for -10 <= x < 8 and for x >= 30, leaving the x < -10 side (the
    // main component) and an island strip at 8 <= x < 30, too far from it to bridge. Every
    // candidate (within 0.7 x 12 m of the centre) is blocked or on the island, so the fallback
    // takes the main component's fitting cell centre nearest the centre, not the island's
    // nearer (9, -1).
    const arenas = [{ id: 'tiny', x: 0, z: 0, radius: 12 }];
    const blocked = (x: number) => (x >= -10 && x < 8) || x >= 30;
    const nav = navFor(navWorld(blocked));
    const cells = [nav?.spawnable(-11, -1), nav?.isWalkable(9, -1), nav?.spawnable(9, -1)];
    expect(cells).toEqual([true, true, false]);
    for (const p of spawns({ world: navWorld(blocked), arenas }, 3)) {
      expect([p.x, p.y, p.z]).toEqual([-11, 0, -1]);
    }
    // (-11, 1) is as near; the scan order takes (-11, -1) first, and (-11, 1) once a slab 0.7 m
    // up over (-11, -1) keeps a standing player from fitting there.
    const slab = navWorld(blocked);
    slab.addBox([-12, 0.7, -2], [-10, 1, 0]);
    for (const p of spawns({ world: slab, arenas }, 3)) {
      expect([p.x, p.y, p.z]).toEqual([-11, 0, 1]);
    }
    // With no nav grid it scans a 1 m lattice around the centre: under a slab over the middle
    // 16 m square nothing fits, and (0, -9) is the nearest point clear of it.
    const open = openWorld();
    open.addBox([-8, 0.7, -8], [8, 1, 8]);
    for (const p of spawns({ world: open, arenas: [{ id: 'tiny', x: 0, z: 0, radius: 10 }] }, 3)) {
      expect([p.x, p.y, p.z]).toEqual([0, 0, -9]);
    }
  });

  it('is deterministic for a seed and differs across seeds', () => {
    const a = spawns({ seed: 99 }, 5);
    expect(spawns({ seed: 99 }, 5)).toEqual(a);
    expect(spawns({ seed: 100 }, 5)).not.toEqual(a);
  });

  it('only spawns where a standing player fits', () => {
    // A floor slab 0.7 m up (more than a step) over x > 10: a player spawned under it would stand
    // through it. A 0.3 m platform (within a step) over x < -10 is stood on.
    const world = openWorld();
    world.addBox([10, 0.7, -200], [200, 1, 200]);
    world.addBox([-200, 0, -200], [-10, 0.3, 200]);
    const at = spawns({ world }, 40);
    for (const p of at) {
      expect(p.x).toBeLessThanOrEqual(10 - T.move.radius + 0.01);
      expect(p.y).toBe(p.x <= -10 ? 0.3 : 0);
    }
    expect(at.some((p) => p.x <= -10)).toBe(true);
    // The same draws without the slab do land under it.
    expect(spawns({}, 40).some((p) => p.x > 10)).toBe(true);
  });

  it('only spawns where players can walk to the rest of the map', () => {
    // Blocked cells at 18 <= x < 20 cut the nav grid in two; the x >= 20 side is the smaller.
    const cut = (x: number) => x >= 18 && x < 20;
    // Walled off, that side is an island: open cells, hidden from the opponent, that nobody
    // spawned there could leave.
    const walled = navWorld(cut);
    walled.addBox([18, 0, -200], [20, 3, 200]);
    const nav = navFor(walled);
    expect([nav?.isWalkable(50, 0), nav?.spawnable(50, 0), nav?.spawnable(-50, 0)]).toEqual([
      true,
      false,
      true,
    ]);
    for (const p of spawns({ world: walled }, 40)) expect(p.x).toBeLessThan(18);
    // With no wall (a gateway the grid closed off) the cut bridges, and spawns land past it.
    expect(spawns({ world: navWorld(cut) }, 40).some((p) => p.x >= 20)).toBe(true);
  });

  it('probes at most spawnCandidates points per spawn, standing still', () => {
    const base = openWorld();
    base.addBox([10, 0.7, -200], [200, 1, 200]);
    let probes = 0;
    const world: MatchWorld = {
      lineOfSight: (a, b) => base.lineOfSight(a, b),
      groundHeight: (x, z, maxY) => base.groundHeight(x, z, maxY),
      terrain: base.terrain,
      level: base.level,
      bounds: base.bounds,
      moveCapsule: (pos, vel, dt, radius, height, stepUp, out) => {
        probes++;
        expect([vel.x, vel.y, vel.z, dt, radius, height, stepUp]).toEqual([
          0,
          0,
          0,
          0,
          T.move.radius,
          T.move.standHeight,
          true,
        ]);
        return base.moveCapsule(pos, vel, dt, radius, height, stepUp, out);
      },
    };
    const r = room('ffa', { world });
    join(r, 1);
    step(r);
    place(r, 1, 0, 0);
    for (let k = 0; k < 20; k++) {
      leave(r, 0);
      join(r, 0);
      probes = 0;
      step(r);
      expect(probes).toBeGreaterThan(0);
      expect(probes).toBeLessThanOrEqual(DEFAULT_MATCH_RULES.spawnCandidates);
    }
  });

  it('casts at most 128 sight rays per tick, and none with a budget of 0', () => {
    const raysPerTick = (rules: Partial<MatchRules>): number[] => {
      const base = openWorld();
      let rays = 0;
      const world: MatchWorld = {
        lineOfSight: (a, b) => {
          rays++;
          return base.lineOfSight(a, b);
        },
        groundHeight: (x, z, maxY) => base.groundHeight(x, z, maxY),
        terrain: base.terrain,
        level: base.level,
        bounds: base.bounds,
        moveCapsule: (pos, vel, dt, radius, height, stepUp, out) =>
          base.moveCapsule(pos, vel, dt, radius, height, stepUp, out),
      };
      const r = room('ffa', { seats: 16, world, rules });
      for (let i = 0; i < 16; i++) join(r, i);
      const counts: number[] = [];
      for (let k = 0; k < WARMUP; k++) {
        rays = 0;
        step(r);
        counts.push(rays);
      }
      return counts;
    };
    const capped = raysPerTick({});
    expect(Math.max(...capped)).toBe(128);
    expect([capped[0], capped[WARMUP - 1]]).toEqual([128, 128]);
    expect(raysPerTick({ spawnSightRays: 0 }).every((n) => n === 0)).toBe(true);
  });
});

describe('spawnYaw', () => {
  const ARENA = { x: 30, z: -40 };

  it('faces the arena centre', () => {
    // Forward is (-sin yaw, -cos yaw): east of the centre faces -x, south of it (+z) faces -z.
    expect(spawnYaw(40, -40, ARENA)).toBeCloseTo(Math.PI / 2, 12);
    expect(spawnYaw(20, -40, ARENA)).toBeCloseTo(-Math.PI / 2, 12);
    expect(spawnYaw(30, -30, ARENA)).toBeCloseTo(0, 12);
    expect(Math.abs(spawnYaw(30, -50, ARENA))).toBeCloseTo(Math.PI, 12);
    for (const [x, z] of [
      [47, -12],
      [-3, -90],
      [30.5, -39.25],
    ] as const) {
      const yaw = spawnYaw(x, z, ARENA);
      const d = Math.hypot(ARENA.x - x, ARENA.z - z);
      const along = -Math.sin(yaw) * (ARENA.x - x) - Math.cos(yaw) * (ARENA.z - z);
      expect(along / d).toBeCloseTo(1, 12);
    }
  });

  it('is the facing every spawn gets, joining or respawning', () => {
    const arenas: MatchArena[] = [{ id: 'off', x: 30, z: -40, radius: 60 }];
    const r = liveRoom('ffa', 3, { arenas });
    const facesCentre = (id: number): void => {
      const p = player(r, id);
      expect(p.yaw).toBe(spawnYaw(p.pos.x, p.pos.z, arenas[0] as MatchArena));
    };
    for (let i = 0; i < 3; i++) facesCentre(i);
    step(r, () => hit(r, 0, 1, 100));
    run(r, RESPAWN_DELAY);
    expect(seat(r, 0).state).toBe(IN_PLAY);
    facesCentre(0);
  });
});

describe('events', () => {
  it('grows the pool past 64 and resets every field of a reused event', () => {
    const r = liveRoom('ffa', 2);
    const evs = step(r, () => {
      for (let k = 0; k < 70; k++) hit(r, 1, 0, 1, Slot.SIDEARM, true);
    });
    expect(evs).toHaveLength(70);
    expect(r.m.events.length).toBeGreaterThanOrEqual(70);
    expect(player(r, 1).health).toBe(30);
    leave(r, 1);
    join(r, 1);
    expect(step(r)).toEqual([{ ...createMatchEvent(), type: RESPAWN, target: 1 }]);
  });

  it('replays a scripted match identically', () => {
    const play = (seed: number) => {
      const r = room('tdm', { seats: 6, seed });
      join(r, 0, 1, 2, 3, 4, 5);
      const log: MatchEvent[] = [];
      for (let k = 0; k < WARMUP + 3000; k++) {
        const attack = (): void => {
          const j = Math.floor(k / 7) % 6;
          if (k % 7 === 0 && seat(r, j).state === IN_PLAY) {
            hit(r, (j + 1) % 6, j, 40, j % 2, j % 3 === 0);
          }
        };
        log.push(...step(r, attack));
      }
      const at = r.players.map((p) => (p ? { ...p.pos } : null));
      return { log, seats: r.m.seats.map((s) => ({ ...s })), at };
    };
    const a = play(99);
    expect(ofType(a.log, SCORE).length).toBeGreaterThan(10);
    expect(play(99)).toEqual(a);
    expect(play(100).at).not.toEqual(a.at);
  });
});

describe('kill credit, assists, causes, and respawn rules (V-GAME-023, V-GAME-024, V-GAME-027)', () => {
  it('credits B with the kill and A with an assist when A deals 40 damage and B finishes 3 s later (V-GAME-023)', () => {
    expect(CREDIT_WINDOW_SECONDS).toBe(10);
    expect(ASSIST_DAMAGE_MIN).toBe(25);
    const r = liveRoom('ffa', 4);
    step(r, () => {
      hit(r, 0, 1, 40, Slot.PRIMARY, false, { weaponId: 'm4a1' });
      hit(r, 0, 3, 24, Slot.SIDEARM, false, { weaponId: 'm17' });
    });
    run(r, 179);
    const { events, feed } = stepWithFeed(r, () => {
      hit(r, 0, 2, 40, Slot.PRIMARY, false, { weaponId: 'akm' });
    });
    const elim = ofType(events, ELIMINATION)[0];
    expect(elim).toMatchObject({ target: 0, actor: 2, cause: EliminationCause.ATTACK });
    expect(seat(r, 2).eliminations).toBe(1);
    expect(seat(r, 2).assists).toBe(0);
    expect(seat(r, 1).eliminations).toBe(0);
    expect(seat(r, 1).assists).toBe(1);
    expect(seat(r, 3).assists).toBe(0);
    expect(feed).toHaveLength(1);
    expect(feed[0]).toMatchObject({
      victim: 0,
      killer: 2,
      assisters: [1],
      assistCount: 1,
      weaponId: 'akm',
    });
  });

  it('lapses both kill credit and assist damage on full heal, and enforces the 10 s rolling window (V-GAME-023)', () => {
    const r = liveRoom('ffa', 4);
    step(r, () => hit(r, 0, 1, 40));
    player(r, 0).health = 100;
    step(r);
    const healedFall = stepWithFeed(r, () => fall(r, 0, 100));
    expect(healedFall.feed[0]).toMatchObject({
      victim: 0,
      killer: -1,
      assisters: [],
      causeKind: EliminationCauseKind.FALL,
    });
    expect(seat(r, 1).eliminations).toBe(0);
    expect(seat(r, 1).assists).toBe(0);

    run(r, RESPAWN_DELAY + PROTECTION);

    // Environmental fall at 9 s (540 ticks <= 600) credits last damager and >=25 assister.
    step(r, () => {
      hit(r, 0, 2, 30);
      hit(r, 0, 1, 15);
    });
    run(r, 539);
    const at9s = stepWithFeed(r, () => fall(r, 0, 55));
    expect(at9s.feed[0]).toMatchObject({
      victim: 0,
      killer: 1,
      assisters: [2],
      causeKind: EliminationCauseKind.FALL,
    });
    expect(seat(r, 1).eliminations).toBe(1);
    expect(seat(r, 2).assists).toBe(1);

    run(r, RESPAWN_DELAY + PROTECTION);

    // Environmental fall at 11 s (660 ticks > 600) gives no credit and expires old assist damage.
    step(r, () => hit(r, 0, 1, 40));
    run(r, 540);
    step(r, () => hit(r, 0, 2, 15));
    run(r, 660);
    const at11s = stepWithFeed(r, () => fall(r, 0, 45));
    expect(at11s.feed[0]).toMatchObject({
      victim: 0,
      killer: -1,
      assisters: [],
      causeKind: EliminationCauseKind.FALL,
    });
    expect(seat(r, 1).eliminations).toBe(1);
    expect(seat(r, 1).assists).toBe(0);
  });

  it('produces all 10 elimination cause types with matching kill-feed icon IDs (V-GAME-024)', () => {
    const seen = new Map<EliminationCauseKindName, KillFeedEntry>();
    const r = liveRoom('ffa', 3, {
      rules: { edgeCountdown: 0.5, respawnDelay: 0.5, protection: 0.1 },
    });
    const waitReady = () => run(r, 40);

    seen.set(
      'weapon',
      stepWithFeed(r, () => hit(r, 0, 1, 100, Slot.PRIMARY, false, { weaponId: 'm4a1' }))
        .feed[0] as KillFeedEntry,
    );
    waitReady();

    seen.set(
      'headshot',
      stepWithFeed(r, () => hit(r, 0, 1, 100, Slot.PRIMARY, true, { weaponId: 'awm' }))
        .feed[0] as KillFeedEntry,
    );
    waitReady();

    seen.set(
      'explosion',
      stepWithFeed(r, () =>
        hit(r, 0, 1, 100, -1, false, { damageKind: 'explosion', weaponId: 'frag' }),
      ).feed[0] as KillFeedEntry,
    );
    waitReady();

    seen.set(
      'melee',
      stepWithFeed(r, () =>
        hit(r, 0, 1, 100, -1, false, { damageKind: 'melee', weaponId: 'knife' }),
      ).feed[0] as KillFeedEntry,
    );
    waitReady();

    seen.set('fall', stepWithFeed(r, () => fall(r, 0, 100)).feed[0] as KillFeedEntry);
    waitReady();

    place(r, 0, 200, 0);
    step(r);
    run(r, 29);
    seen.set('zone', stepWithFeed(r).feed[0] as KillFeedEntry);
    waitReady();

    seen.set(
      'rescue',
      stepWithFeed(r, () => {
        const p = player(r, 0);
        p.health = 0;
        p.alive = false;
        const ev = stepEvents(r, 0);
        ev.damaged = 12;
        ev.rescued = true;
      }).feed[0] as KillFeedEntry,
    );
    waitReady();

    seen.set(
      'vehicle',
      stepWithFeed(r, () =>
        hit(r, 0, 1, 100, -1, false, { damageKind: 'vehicle', weaponId: 'campus-bus' }),
      ).feed[0] as KillFeedEntry,
    );
    waitReady();

    seen.set(
      'self',
      stepWithFeed(r, () =>
        hit(r, 0, 0, 100, -1, false, {
          damageKind: 'explosion',
          weaponId: 'frag',
          allowSelf: true,
        }),
      ).feed[0] as KillFeedEntry,
    );

    const tdm = liveRoom('tdm', 4);
    expect(seat(tdm, 0).team).toBe(seat(tdm, 2).team);
    expect(hit(tdm, 0, 2, 26)).toBe(0);
    expect(
      hit(tdm, 0, 2, 26, Slot.PRIMARY, false, { friendlyFireScale: 0.5, weaponId: 'm4a1' }),
    ).toBe(13);
    const tk = stepWithFeed(tdm, () => {
      hit(tdm, 0, 2, 200, Slot.PRIMARY, false, { friendlyFireScale: 0.5, weaponId: 'm4a1' });
    });
    seen.set('team_kill', tk.feed[0] as KillFeedEntry);
    expect(seat(tdm, 2).eliminations).toBe(-1);

    const allKinds: EliminationCauseKindName[] = [
      'weapon',
      'headshot',
      'explosion',
      'melee',
      'fall',
      'zone',
      'rescue',
      'vehicle',
      'self',
      'team_kill',
    ];
    for (const kind of allKinds) {
      const entry = seen.get(kind);
      expect(entry, `missing kill-feed entry for ${kind}`).toBeDefined();
      expect(entry?.causeKind).toBe(kind);
      expect(entry?.iconId).toBe(ELIMINATION_ICON_IDS[kind]);
      expect(entry?.iconId).toBe(eliminationIconId(kind));
    }
    expect(seen.get('headshot')?.headshot).toBe(true);
    expect(seen.get('self')?.selfKill).toBe(true);
    expect(seen.get('team_kill')?.teamKill).toBe(true);
  });

  it('cancels spawn protection at 0.5 s on fire, aim, or throw and applies normal damage (V-GAME-027)', () => {
    for (const action of ['fire-btn', 'aim-btn', 'throw-btn', 'throw-ev'] as const) {
      const r = room('ffa');
      join(r, 0, 1);
      step(r);
      run(r, 29);
      expect(player(r, 0).invulnerable).toBe(true);
      expect(hit(r, 0, 1, 25)).toBe(0);

      const evs = step(r, () => {
        if (action === 'fire-btn') player(r, 0).buttons = Btn.ATTACK;
        else if (action === 'aim-btn') player(r, 0).buttons = Btn.ADS;
        else if (action === 'throw-btn') player(r, 0).buttons = BTN_THROW;
        else (stepEvents(r, 0) as StepEvents & { threw?: boolean }).threw = true;
      });
      player(r, 0).buttons = 0;
      (stepEvents(r, 0) as StepEvents & { threw?: boolean }).threw = false;

      expect(ofType(evs, PROTECTION_END), action).toHaveLength(1);
      expect(player(r, 0).invulnerable, action).toBe(false);
      expect(seat(r, 0).protectionEndTick, action).toBe(-1);
      expect(hit(r, 0, 1, 26), action).toBe(26);
      expect(player(r, 0).health, action).toBe(74);
    }
  });

  it('keeps >= 95% of 1,000 respawns >= 25 m from enemies and 0 in enemy LOS in a 16-player FFA, and prefers teammates in TDM (V-GAME-027)', () => {
    const world = openWorld();
    for (let gx = -90; gx <= 90; gx += 30) {
      for (let gz = -90; gz <= 90; gz += 30) {
        if (gx === 0 && gz === 0) continue;
        world.addBox([gx - 6, 0, gz - 6], [gx + 6, 8, gz + 6]);
      }
    }
    const arenas: MatchArena[] = [{ id: 'plaza', x: 0, z: 0, radius: 140 }];
    const r = liveRoom('ffa', 16, {
      arenas,
      world,
      seed: 2026,
      rules: { timeLimit: 10_000, ffaScoreLimit: 10_000 },
    });
    const eye = T.move.standEye;

    let totalRespawns = 0;
    let clearDistCount = 0;
    let inEnemySightCount = 0;

    const zones: readonly [number, number][] = [
      [-52, -48],
      [52, -46],
      [-48, 52],
      [50, 48],
      [0, -56],
    ];
    let victim = 0;
    while (totalRespawns < 1000) {
      // Advance active FFA combatants around 5 arena engagement zones.
      for (let j = 0; j < 16; j++) {
        if (seat(r, j).state !== IN_PLAY) continue;
        const pj = player(r, j);
        const [zx, zz] = zones[(j + Math.floor(totalRespawns / 20)) % zones.length] as [
          number,
          number,
        ];
        const angle = (r.tick * 0.02 + j * 1.3) % (Math.PI * 2);
        const rad = 8 + ((j * 5 + totalRespawns) % 14);
        pj.pos.x = zx + Math.cos(angle) * rad;
        pj.pos.z = zz + Math.sin(angle) * rad;
        pj.pos.y = world.groundHeight(pj.pos.x, pj.pos.z, 0.42);
      }
      const killer = (victim + 1) % 16;
      player(r, victim).invulnerable = false;
      seat(r, victim).protectionEndTick = -1;
      seat(r, killer).eliminations = 0;
      step(r, () => hit(r, victim, killer, 100));
      run(r, RESPAWN_DELAY - 1);
      const evs = step(r);
      const resp = ofType(evs, RESPAWN).find((e) => e.target === victim);
      expect(resp).toBeDefined();

      const pv = player(r, victim);
      let minEnemyDist = Number.POSITIVE_INFINITY;
      let seenByEnemy = false;
      const spawnEye = v(pv.pos.x, pv.pos.y + eye, pv.pos.z);
      for (let j = 0; j < 16; j++) {
        if (j === victim || seat(r, j).state !== IN_PLAY) continue;
        const pj = player(r, j);
        if (!pj.alive) continue;
        const d = Math.hypot(pj.pos.x - pv.pos.x, pj.pos.z - pv.pos.z);
        if (d < minEnemyDist) minEnemyDist = d;
        if (world.lineOfSight(v(pj.pos.x, pj.pos.y + pj.eye, pj.pos.z), spawnEye)) {
          seenByEnemy = true;
        }
      }

      totalRespawns++;
      if (minEnemyDist >= 25) clearDistCount++;
      if (seenByEnemy) inEnemySightCount++;
      victim = (victim + 1) % 16;
    }

    expect(clearDistCount / totalRespawns).toBeGreaterThanOrEqual(0.95);
    expect(inEnemySightCount).toBe(0);

    // TDM teammate proximity check: team 0 holds (-60, 0) behind cover while team 1 holds (+60, 0).
    const tdmWorld = openWorld();
    tdmWorld.addBox([-5, 0, -150], [5, 12, 150]);
    const tdm = liveRoom('tdm', 4, { arenas, world: tdmWorld, seed: 77 });
    place(tdm, 2, -60, 0);
    place(tdm, 1, 60, -20);
    place(tdm, 3, 60, 20);
    for (let k = 0; k < 20; k++) {
      player(tdm, 0).invulnerable = false;
      seat(tdm, 0).protectionEndTick = -1;
      seat(tdm, 1).eliminations = 0;
      tdm.m.teamScores[1] = 0;
      step(tdm, () => hit(tdm, 0, 1, 100));
      run(tdm, RESPAWN_DELAY);
      const p0 = player(tdm, 0);
      const distToMate = Math.hypot(p0.pos.x - -60, p0.pos.z);
      const distToEnemy = Math.hypot(p0.pos.x - 60, p0.pos.z);
      expect(p0.pos.x).toBeLessThan(0);
      expect(distToMate).toBeLessThan(distToEnemy);
    }
  });
});
