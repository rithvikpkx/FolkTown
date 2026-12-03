import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { MatchMode } from '@folktown/shared';
import { checkName, isBlockedName, MAX_PLAYERS } from '@folktown/shared/net';
import {
  type BakeArena,
  type BakeBox,
  type BakeNav,
  BotMode,
  createMatchRules,
  createNavPath,
  createWorld,
  type MatchRules,
  type MatchSeat,
  Nav,
  navFor,
  PLAYER_STATE_BYTES,
  type PlayerState,
  type World,
  writePlayerState,
} from '@folktown/sim/saltline';
import { describe, expect, it } from 'vitest';
import { BOT_NAMES, botsOf, fillBots } from '../src/bots.ts';
import { silentLogger } from '../src/log.ts';
import { createRoomFactory, Room, type RoomFactoryDeps } from '../src/room.ts';
import { buildCollisionWorld, type LoadedWorld, loadCollisionWorld } from '../src/world.ts';
import { FakeLink } from './helpers/fake-link.ts';
import { makeSyntheticBake, packBake, syntheticBakeData } from './helpers/synthetic-bake.ts';

function box(x0: number, z0: number, x1: number, z1: number, h = 3): BakeBox {
  return {
    min: { x: x0, y: 0, z: z0 },
    max: { x: x1, y: h, z: z1 },
    surface: 'concrete',
    tag: 'wall',
    noNav: false,
    hitOnly: false,
    playerOnly: false,
  };
}

/** A 40 m yard with a few walls to break sight lines, the only usable arena. */
const YARD: BakeArena = { id: 'yard', label: 'Yard', x: 0, z: 0, radius: 40, usable: true };
const yardBake = makeSyntheticBake({
  arenas: [YARD],
  boxes: [box(-2, -12, 2, -4), box(8, 8, 14, 10), box(-14, 6, -8, 8, 1.2), box(20, -16, 22, -6)],
});
const yard = buildCollisionWorld(yardBake.gz, yardBake.metaText);
const loaded = buildCollisionWorld(makeSyntheticBake().gz, makeSyntheticBake().metaText);

const REAL_DIR = fileURLToPath(new URL('../../saltline/public/campus/hifi/', import.meta.url));
const realWorld = existsSync(`${REAL_DIR}collision.bin.gz`) ? loadCollisionWorld(REAL_DIR) : null;

let tokens = 0;

interface RoomSetup {
  botFill?: number;
  seed?: number;
  world?: LoadedWorld;
  deps?: Partial<RoomFactoryDeps>;
}

function makeRoom(o: RoomSetup = {}): Room {
  return new Room(
    {
      code: 'B2TS4X',
      isPrivate: false,
      botFill: o.botFill ?? 8,
      seed: o.seed ?? 7,
      now: () => 0,
      log: silentLogger,
    },
    { world: o.world ?? loaded, fillBots, ...o.deps },
  );
}

function join(room: Room, name: string): { link: FakeLink; slot: number } {
  const link = new FakeLink();
  tokens++;
  const slot = room.join(link, { name, token: `resume-token-${String(tokens).padStart(6, '0')}` });
  return { link, slot };
}

function steps(room: Room, n: number): void {
  for (let i = 0; i < n; i++) room.step();
}

function botSlots(room: Room): number[] {
  const out: number[] = [];
  for (let i = 0; i < MAX_PLAYERS; i++) if (room.isBot(i)) out.push(i);
  return out;
}

function stateBytes(room: Room): number[] {
  const view = new DataView(new ArrayBuffer(PLAYER_STATE_BYTES));
  const out: number[] = [];
  for (let i = 0; i < MAX_PLAYERS; i++) {
    const p = room.player(i);
    if (!p) continue;
    writePlayerState(view, 0, p as PlayerState);
    for (const b of new Uint8Array(view.buffer)) out.push(b);
  }
  return out;
}

// ---------------------------------------------------------------------------------------------

describe('server bots: names', () => {
  it('has 16 distinct names that pass the name rules', () => {
    expect(BOT_NAMES).toHaveLength(16);
    expect(new Set(BOT_NAMES.map((n) => n.toLowerCase())).size).toBe(16);
    for (const name of BOT_NAMES) {
      expect(checkName(name)).toEqual({ ok: true, name });
      expect(isBlockedName(name)).toBe(false);
    }
  });

  it('skips names that collide with a person as the room compares names (nameKey)', () => {
    const room = makeRoom({ seed: 0 });
    expect(BOT_NAMES[room.seed % 16]).toBe('Hovde'); // the room's first bot name
    join(room, 'HÖVDE'); // case and accent differ: the same name to the room
    steps(room, 1);
    const names = botSlots(room).map((s) => room.name(s));
    expect(names).toHaveLength(7);
    expect(names[0]).toBe(BOT_NAMES[1]);
    expect(names).not.toContain(BOT_NAMES[0]);
    // Nothing needed a ` (2)` suffix.
    for (const name of names) expect(BOT_NAMES).toContain(name);
  });
});

describe('server bots: filling seats', () => {
  it('fills a room up to the target with named bots, and empties it at 0', () => {
    const room = makeRoom({ seed: 3 });
    const a = join(room, 'Anna');
    steps(room, 1); // the room tops up after a join
    expect(room.humanCount()).toBe(1);
    expect(room.botCount()).toBe(7);
    const names = botSlots(room).map((s) => room.name(s));
    // Names start at BOT_NAMES[seed % 16] and never repeat.
    expect(names[0]).toBe(BOT_NAMES[room.seed % 16]);
    expect(new Set(names).size).toBe(7);
    for (const name of names) expect(BOT_NAMES).toContain(name);
    steps(room, 1); // the roster goes out at the next step
    const roster = a.link.lastMessage('roster')?.roster ?? [];
    expect(roster.filter((r) => r.bot).map((r) => r.name)).toEqual(names);

    room.leave(a.slot);
    steps(room, 1);
    expect(room.botCount()).toBe(0);
    expect(botsOf(room).count()).toBe(0);
    expect(botsOf(room).director.bots).toHaveLength(0);
  });

  it('removes a bot for each person who joins, and adds one back when they leave', () => {
    const room = makeRoom();
    join(room, 'Anna');
    steps(room, 1);
    expect(room.botCount()).toBe(7);
    const b = join(room, 'Boris');
    const c = join(room, 'Carla');
    steps(room, 1);
    expect(room.humanCount() + room.botCount()).toBe(8);
    expect(room.botCount()).toBe(5);
    room.leave(b.slot);
    room.leave(c.slot);
    steps(room, 1);
    expect(room.botCount()).toBe(7);
    expect(botsOf(room).count()).toBe(7);
    expect(botsOf(room).director.bots).toHaveLength(7);
  });

  it('removes the newest bots first when the target drops', () => {
    const room = makeRoom({ deps: { mode: 'ffa' } });
    fillBots(room, 6); // slots 0 to 5, in that order
    room.removeBot(2);
    fillBots(room, 6); // the newest bot takes the freed slot 2
    expect(botSlots(room)).toEqual([0, 1, 2, 3, 4, 5]);
    fillBots(room, 3);
    // By when they were added, not by slot: slot 2 goes first, then 5 and 4.
    expect(botSlots(room)).toEqual([0, 1, 3]);
    expect(botsOf(room).count()).toBe(3);
  });

  it('in tdm removes from the bigger team first', () => {
    const room = makeRoom({ botFill: 7, deps: { mode: 'tdm' } });
    fillBots(room, 6); // teams alternate 0, 1, 0, 1, 0, 1: the newest bot is on team 1
    const slots = botSlots(room);
    expect(slots.map((s) => room.team(s))).toEqual([0, 1, 0, 1, 0, 1]);
    const a = join(room, 'Anna'); // ties go to team 0, now the bigger team
    steps(room, 1); // 7 players: no change
    expect(room.team(a.slot)).toBe(0);
    expect(room.botCount()).toBe(6);
    fillBots(room, 6);
    // The newest team 0 bot (slot 4) goes, not the newest bot (slot 5).
    expect(botSlots(room)).toEqual([0, 1, 2, 3, 5]);
  });

  it('a person joining a full room takes the newest bot seat, and the bots catch up', () => {
    const room = makeRoom({ botFill: 16 });
    join(room, 'Anna');
    steps(room, 1);
    expect(room.botCount()).toBe(15);
    const bots = botsOf(room);
    const b = join(room, 'Boris'); // the room evicts a bot itself
    expect(b.slot).toBe(15); // the newest: bots took slots 1 to 15 in order
    expect(bots.count()).toBe(15); // not told yet
    steps(room, 1);
    expect(room.botCount()).toBe(14);
    expect(bots.count()).toBe(14);
    expect(bots.bots[b.slot]).toBeNull();
    expect(bots.director.bots).toHaveLength(14);
  });

  it('spreads planning over ticks even when bot seats are scattered', () => {
    const room = makeRoom({ botFill: 16 });
    // People in every seat whose slot % 3 is not 0, so bots land in slots 0, 3, 6, ...
    const people: number[] = [];
    for (let i = 0; i < MAX_PLAYERS; i++) people.push(join(room, `Person ${i}`).slot);
    for (const s of people) if (s % 3 === 0) room.leave(s);
    fillBots(room, 16);
    const slots = botSlots(room);
    expect(slots.every((s) => s % 3 === 0)).toBe(true);
    const perPhase = [0, 0, 0];
    for (const s of slots) {
      const bot = botsOf(room).bots[s];
      perPhase[bot?.phase ?? 0] = (perPhase[bot?.phase ?? 0] as number) + 1;
    }
    expect(Math.max(...perPhase) - Math.min(...perPhase)).toBeLessThanOrEqual(1);
  });

  it('shares one bridged nav per grid', () => {
    const nav = navFor(loaded.world);
    expect(nav).not.toBeNull();
    expect(navFor(loaded.world)).toBe(nav);
    expect(nav?.grid).toBe(loaded.level.nav);
    expect(navFor(createWorld())).toBeNull(); // no level, so no grid
  });

  it("is built when the room factory is made, not in a room's first tick", () => {
    // A fresh grid with an island at (105, 105): a ring of blocked cells round 3 x 3 open ones,
    // with nothing in the world there, so bridging walks the standing capsule through the ring.
    const data = syntheticBakeData();
    const grid = data.level?.nav as BakeNav;
    for (let j = 150; j <= 154; j++) {
      for (let i = 150; i <= 154; i++) {
        if (i === 150 || i === 154 || j === 150 || j === 154) grid.blocked[j * grid.w + i] = 1;
      }
    }
    const bake = packBake(data);
    const island = buildCollisionWorld(bake.gz, bake.metaText);
    expect(new Nav(island.level.nav as BakeNav).spawnable(105, 105)).toBe(false);
    const moveCapsule = island.world.moveCapsule.bind(island.world);
    let walked = 0;
    island.world.moveCapsule = (...args: Parameters<World['moveCapsule']>) => {
      walked++;
      return moveCapsule(...args);
    };
    createRoomFactory({ world: island, fillBots });
    expect(walked).toBeGreaterThan(0);
    const built = walked;
    // The rooms' capsule is the default tuning's, so later callers get this nav back unbuilt.
    const nav = navFor(island.world);
    expect(nav?.bridges).toBeGreaterThan(0);
    expect(nav?.spawnable(105, 105)).toBe(true);
    expect(walked).toBe(built);
  });
});

// ---------------------------------------------------------------------------------------------
// The M5 gate: a bots-only room plays a scored match to the end at full speed.

interface MatchRun {
  ticks: number;
  liveTicks: number;
  ms: number;
  winner: number;
  scores: number[];
  /** Bot-ticks holding attack in a burst, and in the engage mode. */
  attacks: number;
  engaged: number;
  /** Damage taken by all players, and how often. */
  damage: number;
  hits: number;
  /** Farthest any bot got from where it first spawned, m. */
  roamed: number;
}

function playMatch(
  world: LoadedWorld,
  mode: MatchMode,
  rules: Readonly<MatchRules>,
  seed: number,
  maxTicks: number,
): MatchRun {
  const room = makeRoom({ world, seed, deps: { mode, rules } });
  fillBots(room, 8);
  expect(room.botCount()).toBe(8);
  const bots = botsOf(room);
  let liveFrom = -1;
  let attacks = 0;
  let engaged = 0;
  const start = new Map<number, { x: number; z: number }>();
  let roamed = 0;
  let damage = 0;
  let hits = 0;
  const health = new Float64Array(MAX_PLAYERS);
  const t0 = performance.now();
  let t = 0;
  for (; t < maxTicks; t++) {
    room.step();
    if (liveFrom < 0 && room.phase === 'live') liveFrom = room.tick;
    for (const s of botSlots(room)) {
      const bot = bots.bots[s];
      const p = room.player(s);
      if (!bot || !p) continue;
      if (bot.attacking) attacks++;
      if (bot.mode === BotMode.ENGAGE) engaged++;
      if (!start.has(s) && p.alive) start.set(s, { x: p.pos.x, z: p.pos.z });
      const s0 = start.get(s);
      if (s0) roamed = Math.max(roamed, Math.hypot(p.pos.x - s0.x, p.pos.z - s0.z));
      if (p.health < (health[s] as number)) {
        damage += (health[s] as number) - p.health;
        hits++;
      }
      health[s] = p.alive ? p.health : 0;
    }
    if (room.phase === 'scoreboard') break;
  }
  const ms = performance.now() - t0;
  const m = room.match;
  const scores =
    mode === 'tdm'
      ? [m.teamScores[0] as number, m.teamScores[1] as number]
      : m.seats.map((x: MatchSeat) => x.eliminations);
  expect(room.stats.botErrors).toBe(0);
  return {
    ticks: room.tick,
    liveTicks: liveFrom < 0 ? 0 : room.tick - liveFrom,
    ms,
    winner: m.winner,
    scores,
    attacks,
    engaged,
    damage,
    hits,
    roamed,
  };
}

const GATE_RULES: Readonly<MatchRules> = Object.freeze({
  ...createMatchRules(),
  warmup: 1,
  scoreboard: 1,
  ffaScoreLimit: 5,
  tdmScoreLimit: 10,
  timeLimit: 400,
});

describe('server bots: M5 gate', () => {
  for (const mode of ['ffa', 'tdm'] as const) {
    it(`a bots-only ${mode} room finishes a scored match at full speed`, () => {
      const run = playMatch(yard, mode, GATE_RULES, 11, 60 * 420);
      const limit = mode === 'tdm' ? GATE_RULES.tdmScoreLimit : GATE_RULES.ffaScoreLimit;
      const seconds = run.ticks / 60;
      console.info(
        `M5 ${mode}: scoreboard after ${run.ticks} ticks (${seconds.toFixed(0)} s of play, ${(run.liveTicks / 60).toFixed(0)} s live) in ${run.ms.toFixed(0)} ms: ${(seconds / (run.ms / 1000)).toFixed(0)}x real time, ${((run.ms * 1000) / run.ticks).toFixed(0)} µs/tick; winner ${run.winner}, scores ${run.scores.join(' ')}; ${run.hits} hits for ${run.damage.toFixed(0)} damage, ${run.attacks} bot-ticks attacking, ${run.engaged} engaged`,
      );
      expect(run.winner).toBeGreaterThanOrEqual(0);
      // The eliminations came from attacks: at least a full health bar of damage per point.
      expect(run.damage).toBeGreaterThanOrEqual(limit * 100);
      // Won on score, not on the time limit.
      expect(Math.max(...run.scores)).toBeGreaterThanOrEqual(limit);
      expect(run.liveTicks).toBeLessThan(GATE_RULES.timeLimit * 60);
    });
  }
});

describe('server bots: determinism', () => {
  it('two rooms with the same seed play the same match', () => {
    const run = (): number[] => {
      const room = makeRoom({ world: yard, seed: 99, deps: { mode: 'ffa', rules: GATE_RULES } });
      fillBots(room, 8);
      steps(room, 60 * 20);
      return stateBytes(room);
    };
    expect(run()).toEqual(run());
  });
});

describe.skipIf(!realWorld)('server bots: campus bake', () => {
  it('bots play a tdm match on the real campus', () => {
    const run = playMatch(realWorld as LoadedWorld, 'tdm', GATE_RULES, 5, 60 * 420);
    console.info(
      `campus tdm: ${run.ticks} ticks in ${run.ms.toFixed(0)} ms (${((run.ms * 1000) / run.ticks).toFixed(0)} µs/tick), winner ${run.winner}, scores ${run.scores.join(' ')}, roamed ${run.roamed.toFixed(0)} m`,
    );
    expect(run.roamed).toBeGreaterThan(10);
  });

  it('labels the campus nav grid once, and fails queries across its parts without a search', () => {
    const grid = (realWorld as LoadedWorld).level.nav as BakeNav;
    expect(grid).not.toBeNull();
    const t0 = performance.now();
    const nav = new Nav(grid);
    const labelMs = performance.now() - t0;
    // Cells in each component, and the first cell of each.
    const size = new Int32Array(nav.components + 1);
    const first = new Int32Array(nav.components + 1).fill(-1);
    for (let i = 0; i < grid.w * grid.h; i++) {
      const c = nav.component(nav.cellX(i), nav.cellZ(i));
      size[c] = (size[c] as number) + 1;
      if ((first[c] as number) < 0) first[c] = i;
    }
    const ids = Array.from({ length: nav.components }, (_, k) => k + 1);
    ids.sort((a, b) => (size[b] as number) - (size[a] as number));
    const main = ids[0] as number;
    console.info(
      `campus nav: ${grid.w}x${grid.h} cells, ${nav.components} components labelled in ${labelMs.toFixed(1)} ms; largest ${ids
        .slice(0, 5)
        .map((c) => size[c])
        .join(', ')} cells`,
    );
    expect(nav.components).toBeGreaterThan(0);
    if (nav.components < 2) return; // every walkable cell is joined: nothing to fail across
    // From the main part to another one: the original floods all of the main part first.
    const a = first[main] as number;
    const b = first[ids[1] as number] as number;
    const path = createNavPath();
    let joined = 0;
    const t1 = performance.now();
    for (let k = 0; k < 1000; k++) {
      if (nav.findPath(nav.cellX(a), nav.cellZ(a), nav.cellX(b), nav.cellZ(b), path)) joined++;
    }
    const us = performance.now() - t1; // ms for 1000 queries: µs per query
    console.info(`campus nav: a query across components fails in ${us.toFixed(2)} µs`);
    expect(joined).toBe(0);
    expect(path.length).toBe(0);
    expect(nav.expanded).toBe(0);
  });

  it('joins the WALC atrium and the Stewart rotunda to the main component, not the Bittinger field', () => {
    const { world, level } = realWorld as LoadedWorld;
    const grid = level.nav as BakeNav;
    const plain = new Nav(grid);
    const t0 = performance.now();
    const nav = new Nav(grid, world);
    const ms = performance.now() - t0;
    const size = new Int32Array(nav.components + 1);
    for (let i = 0; i < grid.w * grid.h; i++) {
      const c = nav.component(nav.cellX(i), nav.cellZ(i));
      size[c] = (size[c] as number) + 1;
    }
    const left = Array.from({ length: nav.components }, (_, k) => k + 1)
      .filter((c) => c !== nav.mainComponent)
      .map((c) => size[c] as number)
      .sort((a, b) => b - a);
    console.info(
      `campus bridges: ${nav.bridges} cells opened, ${nav.joined} island cells joined in ${ms.toFixed(0)} ms; ${plain.components} components to ${nav.components}; islands left ${left.slice(0, 6).join(', ')}${left.length > 6 ? ', ...' : ''} cells`,
    );
    expect(nav.bridges).toBeGreaterThan(0);
    // The WALC atrium, an island of the bake's grid, joins the main component.
    expect(plain.component(65, -23)).not.toBe(plain.mainComponent);
    expect(nav.spawnable(65, -23)).toBe(true);
    expect(nav.component(65, -15)).toBe(nav.mainComponent);
    const path = createNavPath();
    expect(plain.findPath(65, -29, 65, -15, path)).toBe(false);
    expect(nav.findPath(65, -29, 65, -15, path)).toBe(true);
    // The HSSE Library rotunda in Stewart, behind its ring of columns (cuts two cells wide), joins too.
    expect(plain.component(91, 249)).toBe(plain.mainComponent);
    expect(plain.component(101, 249)).not.toBe(plain.mainComponent);
    expect(nav.spawnable(101, 249)).toBe(true);
    expect(plain.findPath(91, 249, 101, 249, path)).toBe(false);
    expect(nav.findPath(91, 249, 101, 249, path)).toBe(true);
    expect(nav.isWalkable(93, 249) && nav.isWalkable(95, 249)).toBe(true);
    expect(plain.isWalkable(93, 249) || plain.isWalkable(95, 249)).toBe(false);
    // Bittinger Stadium's walled-in softball field stays apart.
    expect(nav.component(-2207, -983)).toBeGreaterThan(0);
    expect(nav.spawnable(-2207, -983)).toBe(false);
    // The bridge into the atrium is open in the nav, not in the bake's grid.
    expect(nav.isWalkable(65, -25)).toBe(true);
    expect(plain.isWalkable(65, -25)).toBe(false);
  });
});
