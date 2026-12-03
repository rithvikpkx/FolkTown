import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { MatchMode } from '@folktown/shared';
import {
  createWireCommand,
  ElimCause,
  EventType,
  MAX_PLAYERS,
  type MatchPhase,
  type NetEvent,
  NO_SLOT,
  PROTOCOL_VERSION,
  quantizeCommand,
  SNAPSHOT_INTERVAL_TICKS,
  type WireCommand,
} from '@folktown/shared/net';
import {
  Btn,
  type Command,
  copyCommand,
  copyPlayerState,
  createCommand,
  createMatchRules,
  createPlayerState,
  createStepEvents,
  DEFAULT_TUNING,
  type MatchSeat,
  MatchSeatState,
  PLAYER_STATE_BYTES,
  type PlayerState,
  Rng,
  stepPlayer,
  stepWeapon,
  writePlayerState,
} from '@folktown/sim/saltline';
import { describe, expect, it, vi } from 'vitest';
import {
  type SavedMatch,
  type SavedRoomState,
  type SavedSeat,
  SNAPSHOT_SKIP_BYTES,
  type StepTimes,
} from '../src/contracts.ts';
import { snapshotPhase } from '../src/lagcomp.ts';
import { silentLogger } from '../src/log.ts';
import {
  type BotBrain,
  COMMAND_QUEUE_LENGTH,
  createRoomFactory,
  EVENT_QUEUE_LENGTH,
  FALLBACK_BOT_NAME,
  FALLBACK_PERSON_NAME,
  Room,
  type RoomFactoryDeps,
  STARVE_HOLD_TICKS,
} from '../src/room.ts';
import { buildCollisionWorld, type LoadedWorld, loadCollisionWorld } from '../src/world.ts';
import { FakeLink, NullLink } from './helpers/fake-link.ts';
import { makeSyntheticBake } from './helpers/synthetic-bake.ts';

const bake = makeSyntheticBake();
const loaded = buildCollisionWorld(bake.gz, bake.metaText);

/** Live at once, no protection, quick respawns and scoreboard, two eliminations to win. */
const DUEL_RULES = Object.freeze({
  ...createMatchRules(),
  warmup: 0,
  protection: 0,
  respawnDelay: 0.5,
  scoreboard: 0.5,
  tdmScoreLimit: 2,
  ffaScoreLimit: 2,
});

let tokens = 0;
function token(): string {
  tokens++;
  return `resume-token-${String(tokens).padStart(6, '0')}`;
}

interface RoomSetup {
  botFill?: number;
  seed?: number;
  /** `RoomOptions.mode`. */
  mode?: MatchMode;
  world?: LoadedWorld;
  deps?: Partial<RoomFactoryDeps>;
  /** `RoomOptions.restore`. */
  restore?: SavedRoomState;
  /** `RoomOptions.snapshotStagger`. */
  stagger?: boolean;
}

function makeRoom(o: RoomSetup = {}): Room {
  return new Room(
    {
      code: 'ABCDEF',
      isPrivate: false,
      botFill: o.botFill ?? 0,
      seed: o.seed ?? 7,
      now: () => 0,
      log: silentLogger,
      mode: o.mode,
      restore: o.restore,
      snapshotStagger: o.stagger,
    },
    { world: o.world ?? loaded, ...o.deps },
  );
}

interface Joined {
  link: FakeLink;
  slot: number;
  token: string;
}

function join(room: Room, name: string): Joined {
  const link = new FakeLink();
  const t = token();
  const slot = room.join(link, { name, token: t });
  return { link, slot, token: t };
}

function steps(room: Room, n: number): void {
  for (let i = 0; i < n; i++) room.step();
}

function wire(seq: number, o: Partial<WireCommand> = {}): WireCommand {
  return quantizeCommand({ ...createWireCommand(), ...o, seq });
}

function send(room: Room, slot: number, cmds: readonly WireCommand[]): void {
  for (let i = 0; i < cmds.length; i += 8) {
    const batch = cmds.slice(i, i + 8);
    room.commands(slot, batch, batch.length);
  }
}

function range(from: number, to: number, o: Partial<WireCommand> = {}): WireCommand[] {
  const out: WireCommand[] = [];
  for (let s = from; s <= to; s++) out.push(wire(s, o));
  return out;
}

function place(p: PlayerState, x: number, z: number, yaw: number): void {
  p.pos.x = x;
  p.pos.z = z;
  p.vel.x = 0;
  p.vel.z = 0;
  p.yaw = yaw;
}

/** Yaw and pitch from `p`'s eye to `target` (yaw 0 looks toward -z, pitch up is positive). */
function aimAt(p: Readonly<PlayerState>, target: { x: number; y: number; z: number }) {
  const dx = target.x - p.pos.x;
  const dy = target.y - (p.pos.y + p.eye);
  const dz = target.z - p.pos.z;
  return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
}

function stateBytes(p: PlayerState): number[] {
  const view = new DataView(new ArrayBuffer(PLAYER_STATE_BYTES));
  writePlayerState(view, 0, p);
  return Array.from(new Uint8Array(view.buffer));
}

const idleBrain: BotBrain = { think() {} };

function rosterOf(link: FakeLink) {
  return link.lastMessage('roster')?.roster ?? [];
}

/** Whether `slot` attacked in the tick just stepped. */
function attackedNow(room: Room, slot: number): boolean {
  return (room.player(slot) as PlayerState).weapon.sinceAttack === 0;
}

/**
 * Checks every snapshot on `links` (each link one viewer's slot had) against the ticks `attacker`
 * attacked in: each shows the attacks since that viewer's last snapshot, its own tick and the one
 * before, and no tick is shown twice. Returns how many attacks they showed and the ticks covered.
 */
function attacksShown(
  links: readonly FakeLink[],
  attacker: number,
  ticks: ReadonlySet<number>,
): { shown: number; covered: Set<number> } {
  const covered = new Set<number>();
  let shown = 0;
  for (const link of links) {
    for (const s of link.snapshots()) {
      const at = `attacker ${attacker}, snapshot ${s.tick}`;
      const attacks = s.players.find((r) => r.slot === attacker)?.attacks ?? 0;
      expect(attacks, at).toBe(Number(ticks.has(s.tick)) + Number(ticks.has(s.tick - 1)));
      for (const t of [s.tick - 1, s.tick]) {
        expect(covered.has(t), `${at}: tick ${t} shown twice`).toBe(false);
        covered.add(t);
      }
      shown += attacks;
    }
  }
  return { shown, covered };
}

// ---------------------------------------------------------------------------------------------

describe('Room: joining and snapshots', () => {
  it('sends welcome first, then a teleport snapshot with the own state', () => {
    const room = makeRoom();
    const a = join(room, 'Anna');
    expect(a.slot).toBe(0);
    expect(a.link.frames).toHaveLength(1);
    const welcome = a.link.messages('welcome')[0];
    expect(welcome).toMatchObject({
      t: 'welcome',
      protocol: PROTOCOL_VERSION,
      id: 0,
      room: 'ABCDEF',
      private: false,
      tick: 0,
      resume: a.token,
    });
    expect(welcome?.match.mode).toBe('tdm');
    expect(welcome?.roster).toEqual([
      {
        id: 0,
        name: 'Anna',
        team: 0,
        bot: false,
        away: false,
        eliminations: 0,
        timesEliminated: 0,
      },
    ]);

    steps(room, 1);
    expect(a.link.snapshots()).toHaveLength(0); // odd tick
    steps(room, 1);
    const [s] = a.link.snapshots();
    expect(s).toMatchObject({ tick: 2, ack: 0, queue: 0, teleport: true, starved: true });
    expect(s?.ownLength).toBe(PLAYER_STATE_BYTES);
    expect(s?.players).toEqual([]);
    expect(s?.events.map((e) => [e.type, e.target])).toEqual([[EventType.RESPAWN, 0]]);
    const own = s?.own as PlayerState;
    const p = room.player(0) as PlayerState;
    expect(own.alive).toBe(true);
    expect(own.pos.x).toBeCloseTo(p.pos.x, 4);
    expect(own.pos.z).toBeCloseTo(p.pos.z, 4);
    expect(room.inPlay(0)).toBe(true);

    steps(room, 2);
    expect(a.link.lastSnapshot()?.teleport).toBe(false);
  });

  it('shows every other player, never the recipient', () => {
    const room = makeRoom();
    const a = join(room, 'Anna');
    const b = join(room, 'Boris');
    const c = join(room, 'Anna');
    expect(room.name(c.slot)).toBe('Anna (2)');
    steps(room, 2);
    const sa = a.link.lastSnapshot();
    const sb = b.link.lastSnapshot();
    expect(sa?.players.map((p) => p.slot)).toEqual([b.slot, c.slot]);
    expect(sb?.players.map((p) => p.slot)).toEqual([a.slot, c.slot]);
    const remote = sa?.players[0];
    const pb = room.player(b.slot) as PlayerState;
    expect(remote?.x).toBeCloseTo(pb.pos.x, 2);
    expect(remote?.z).toBeCloseTo(pb.pos.z, 2);
    expect(remote?.inPlay).toBe(true);
    expect(rosterOf(a.link).map((r) => r.name)).toEqual(['Anna', 'Boris', 'Anna (2)']);
    // tdm: teams alternate as people join.
    expect([room.team(a.slot), room.team(b.slot), room.team(c.slot)]).toEqual([0, 1, 0]);
  });

  it('turns a 17th person away and lets a person take a bot seat', () => {
    const room = makeRoom();
    for (let i = 0; i < MAX_PLAYERS; i++) expect(join(room, `Player ${i}`).slot).toBe(i);
    expect(room.hasSpace()).toBe(false);
    const late = new FakeLink();
    expect(room.join(late, { name: 'Late', token: token() })).toBe(-1);
    expect(late.frames).toHaveLength(0);
    expect(room.botToEvict()).toBe(-1);

    const mixed = makeRoom();
    const reset = vi.fn();
    const anna = join(mixed, 'Anna');
    const bots: number[] = [];
    for (let i = 0; i < MAX_PLAYERS - 1; i++)
      bots.push(mixed.addBot('Robo', { think() {}, reset }));
    expect(bots).toEqual(Array.from({ length: 15 }, (_, i) => i + 1));
    expect(mixed.name(2)).toBe('Robo (2)');
    expect(mixed.addBot('Robo', idleBrain)).toBe(-1);
    expect(mixed.hasSpace()).toBe(true);
    expect(mixed.botToEvict()).toBe(15); // teams are even: the newest bot
    const boris = join(mixed, 'Boris');
    expect(boris.slot).toBe(15);
    expect(reset).toHaveBeenCalledWith(mixed, 15);
    expect(mixed.isBot(15)).toBe(false);
    expect(mixed.botCount()).toBe(14);
    expect(mixed.humanCount()).toBe(2);
    expect(anna.slot).toBe(0);
    expect(mixed.botToEvict()).toBe(14);
  });
});

describe('Room: mode', () => {
  it('plays the mode its options ask for, else the factory default, else tdm', () => {
    const room = makeRoom({ mode: 'ffa', deps: { mode: 'tdm' } });
    const a = join(room, 'Anna');
    const b = join(room, 'Boris');
    expect(room.mode).toBe('ffa');
    expect(room.match.mode).toBe('ffa');
    expect(room.describe().mode).toBe('ffa');
    const welcome = a.link.messages('welcome')[0];
    expect(welcome?.match.mode).toBe('ffa');
    expect(welcome?.roster.map((r) => r.team)).toEqual([null]);
    steps(room, 2);
    expect(rosterOf(a.link).map((r) => r.team)).toEqual([null, null]);
    expect([room.team(a.slot), room.team(b.slot)]).toEqual([null, null]);

    const factory = createRoomFactory({ world: loaded, mode: 'tdm' });
    const options = {
      code: 'GHJKLM',
      isPrivate: true,
      botFill: 0,
      seed: 1,
      now: () => 0,
      log: silentLogger,
    };
    expect(factory({ ...options, mode: 'ffa' }).describe().mode).toBe('ffa');
    expect(factory(options).describe().mode).toBe('tdm');
    expect(makeRoom({ deps: { mode: 'ffa' } }).mode).toBe('ffa');
    expect(makeRoom().mode).toBe('tdm');
  });
});

describe('Room: commands', () => {
  it('applies one command per tick, acks it, and matches a client replay exactly', () => {
    const room = makeRoom();
    const a = join(room, 'Anna');
    steps(room, 2);
    const p = room.player(a.slot) as PlayerState;
    const local = copyPlayerState(createPlayerState(DEFAULT_TUNING), p);
    const cmds = range(1, 12, { moveZ: 1, moveX: 0.5, yaw: 0.3, buttons: Btn.SPRINT });
    send(room, a.slot, cmds);
    steps(room, 2);
    expect(a.link.lastSnapshot()).toMatchObject({ ack: 2, queue: 10, starved: false });
    steps(room, 10);
    expect(a.link.lastSnapshot()).toMatchObject({ ack: 12, queue: 0, starved: false });
    steps(room, 2);
    expect(a.link.lastSnapshot()).toMatchObject({ ack: 12, starved: true });

    // What the client predicts: the same steps, in order, from the same state.
    const ev = createStepEvents();
    const rng = new Rng();
    const c: Command = createCommand();
    for (const w of cmds) {
      copyCommand(c, w);
      stepPlayer(loaded.world, local, c, DEFAULT_TUNING, ev);
      stepWeapon(local, c, DEFAULT_TUNING, rng.seed(room.seed, a.slot, c.seq), ev);
    }
    expect(Math.hypot(p.pos.x - local.pos.x, p.pos.z - local.pos.z)).toBe(0);
    expect(stateBytes(p)).toEqual(stateBytes(local));
    expect(stateBytes(a.link.lastSnapshot()?.own as PlayerState)).toEqual(stateBytes(local));
  });

  it('holds a player without commands still and says so', () => {
    const room = makeRoom();
    const a = join(room, 'Anna');
    steps(room, 2);
    const p = room.player(a.slot) as PlayerState;
    const before = stateBytes(p);
    // Ticks 2 to 12 held: within STARVE_HOLD_TICKS.
    steps(room, STARVE_HOLD_TICKS - 2);
    expect(stateBytes(p)).toEqual(before);
    expect(a.link.snapshots().every((s) => s.starved)).toBe(true);
    // One command covers one of a snapshot's two ticks: still starved; two cover both.
    send(room, a.slot, [wire(1)]);
    steps(room, 2);
    expect(a.link.lastSnapshot()?.starved).toBe(true);
    send(room, a.slot, [wire(2), wire(3)]);
    steps(room, 2);
    expect(a.link.lastSnapshot()).toMatchObject({ starved: false, ack: 3 });
  });

  it('orders seqs across the u32 wrap and drops repeats and stale ones', () => {
    const room = makeRoom();
    const a = join(room, 'Anna');
    steps(room, 2);
    send(
      room,
      a.slot,
      [0x7fffffff, 0xfffffffe, 0xffffffff, 0, 1].map((s) => wire(s)),
    );
    // A repeat, then two seqs from before the wrap.
    send(room, a.slot, [wire(1), wire(0xffffffff), wire(0xfffffff0)]);
    steps(room, 2);
    expect(a.link.lastSnapshot()).toMatchObject({ ack: 0xfffffffe, queue: 3 });
    steps(room, 2);
    expect(a.link.lastSnapshot()).toMatchObject({ ack: 0, queue: 1 });
    steps(room, 2);
    expect(a.link.lastSnapshot()).toMatchObject({ ack: 1, queue: 0 });
    expect(room.stats.commandsDropped).toBe(0);
  });

  it('drops repeated seqs and, when the queue is full, the oldest commands', () => {
    const room = makeRoom();
    const a = join(room, 'Anna');
    steps(room, 2);
    send(room, a.slot, range(1, 8));
    send(room, a.slot, range(5, 12));
    steps(room, 2);
    expect(a.link.lastSnapshot()).toMatchObject({ ack: 2, queue: 10 });
    expect(room.stats.commandsDropped).toBe(0);
    send(room, a.slot, range(13, 44));
    expect(room.stats.commandsDropped).toBe(10);
    steps(room, 2);
    expect(a.link.lastSnapshot()).toMatchObject({ ack: 14, queue: COMMAND_QUEUE_LENGTH - 2 });
  });

  it('holds a joining seat’s commands until it spawns', () => {
    const room = makeRoom();
    const a = join(room, 'Anna');
    send(room, a.slot, range(1, 4, { moveZ: 1 }));
    steps(room, 2);
    // Tick 1: joining, nothing applied; tick 2: the first command.
    expect(a.link.lastSnapshot()).toMatchObject({ ack: 1, queue: 3, teleport: true });
  });
});

describe('Room: seats over time', () => {
  it('detach holds the seat; reattach welcomes the new link and restarts seqs', () => {
    const room = makeRoom();
    const a = join(room, 'Anna');
    const b = join(room, 'Boris');
    steps(room, 2);
    send(room, a.slot, range(1, 3, { moveZ: 1 }));
    steps(room, 2);
    room.detach(a.slot);
    const sent = a.link.frames.length;
    const p = room.player(a.slot) as PlayerState;
    const pos = { ...p.pos };
    steps(room, 6);
    expect(a.link.frames).toHaveLength(sent);
    expect({ ...p.pos }).toEqual(pos);
    expect(rosterOf(b.link).find((r) => r.id === a.slot)?.away).toBe(true);
    expect(room.humanCount()).toBe(2);

    const a2 = new FakeLink();
    const t2 = token();
    room.reattach(a.slot, a2, t2);
    expect(a2.frames[0]).toMatchObject({
      kind: 'json',
      message: { t: 'welcome', id: a.slot, resume: t2 },
    });
    steps(room, 2);
    expect(a2.lastSnapshot()).toMatchObject({ teleport: true, ack: 0 });
    send(room, a.slot, [wire(1), wire(2)]);
    steps(room, 2);
    expect(a2.lastSnapshot()).toMatchObject({ teleport: false, ack: 2 });
    expect(rosterOf(b.link).find((r) => r.id === a.slot)?.away).toBe(false);
    expect(a.link.frames).toHaveLength(sent);
  });

  it('leave frees the seat and the others stop seeing it', () => {
    const room = makeRoom();
    const a = join(room, 'Anna');
    const b = join(room, 'Boris');
    steps(room, 2);
    room.leave(b.slot);
    steps(room, 2);
    expect(rosterOf(a.link).map((r) => r.id)).toEqual([a.slot]);
    expect(a.link.lastSnapshot()?.players).toEqual([]);
    expect(room.seated(b.slot)).toBe(false);
    expect(room.player(b.slot)).toBeNull();
    expect(room.humanCount()).toBe(1);
  });

  it('an away player is held still, not starved, and ignores commands', () => {
    const room = makeRoom();
    const a = join(room, 'Anna');
    const b = join(room, 'Boris');
    steps(room, 2);
    room.setAway(a.slot, true);
    send(room, a.slot, [wire(1), wire(2)]);
    steps(room, 2);
    expect(a.link.lastSnapshot()).toMatchObject({ ack: 0, starved: false });
    expect(rosterOf(b.link).find((r) => r.id === a.slot)?.away).toBe(true);
    room.setAway(a.slot, false);
    send(room, a.slot, [wire(3), wire(4)]);
    steps(room, 2);
    expect(a.link.lastSnapshot()).toMatchObject({ ack: 4, starved: false });
    expect(rosterOf(b.link).find((r) => r.id === a.slot)?.away).toBe(false);
  });

  it('skips snapshots to a backed-up socket and keeps their flags and events', () => {
    const room = makeRoom();
    const a = join(room, 'Anna');
    a.link.bufferedAmount = SNAPSHOT_SKIP_BYTES + 1;
    steps(room, 4);
    expect(a.link.snapshots()).toHaveLength(0);
    expect(room.stats.snapshotsSkipped).toBe(2);
    a.link.bufferedAmount = 0;
    steps(room, 2);
    const snaps = a.link.snapshots();
    expect(snaps).toHaveLength(1);
    expect(snaps[0]?.teleport).toBe(true);
    expect(snaps[0]?.events.map((e) => e.type)).toEqual([EventType.RESPAWN]);
  });

  it('sends at most 64 events a snapshot, carries the rest, and drops the oldest past 128', () => {
    const room = makeRoom();
    const a = join(room, 'Anna');
    const b = join(room, 'Boris');
    steps(room, 2);
    a.link.clear();
    b.link.clear();
    // Every bot that spawns is a RESPAWN event for everyone. Anna's socket is backed up the
    // whole time; Boris gets every event as it happens.
    a.link.bufferedAmount = SNAPSHOT_SKIP_BYTES + 1;
    const rounds = 10;
    const perRound = MAX_PLAYERS - 2;
    for (let round = 0; round < rounds; round++) {
      const bots: number[] = [];
      for (let i = 0; i < perRound; i++) bots.push(room.addBot('Robo', idleBrain));
      room.step();
      for (const slot of bots) room.removeBot(slot);
    }
    // Boris's slot is odd: the last round's events (an even tick) go out on the next one.
    room.step();
    const all = b.link.events();
    expect(all).toHaveLength(rounds * perRound);
    expect(all.every((e) => e.type === EventType.RESPAWN)).toBe(true);
    expect(a.link.snapshots()).toHaveLength(0);
    expect(room.stats.eventsDropped).toBe(rounds * perRound - EVENT_QUEUE_LENGTH);

    a.link.bufferedAmount = 0;
    steps(room, 6);
    expect(a.link.snapshots().map((s) => s.events.length)).toEqual([64, 64, 0]);
    expect(a.link.events()).toEqual(all.slice(-EVENT_QUEUE_LENGTH));
  });

  it('sends nothing to a closed link', () => {
    const room = makeRoom();
    const a = join(room, 'Anna');
    a.link.open = false;
    steps(room, 4);
    expect(a.link.snapshots()).toHaveLength(0);
  });

  it('dispose frees every seat and stops the room', () => {
    const room = makeRoom();
    const a = join(room, 'Anna');
    room.addBot('Robo', idleBrain);
    steps(room, 2);
    room.dispose();
    const sent = a.link.frames.length;
    steps(room, 4);
    expect(room.tick).toBe(2);
    expect(a.link.frames).toHaveLength(sent);
    expect(room.humanCount() + room.botCount()).toBe(0);
    expect(room.hasSpace()).toBe(false);
    expect(room.join(new FakeLink(), { name: 'Late', token: token() })).toBe(-1);
    expect(room.addBot('Robo', idleBrain)).toBe(-1);
  });

  it('describes itself for /metrics', () => {
    const room = makeRoom();
    join(room, 'Anna');
    room.addBot('Robo', idleBrain);
    steps(room, 3);
    expect(room.describe()).toEqual({
      code: 'ABCDEF',
      isPrivate: false,
      mode: 'tdm',
      phase: 'warmup',
      arena: room.match.arenaId,
      tick: 3,
      humans: 1,
      bots: 1,
    });
    expect(['quad', 'mall']).toContain(room.match.arenaId);
  });
});

describe('Room: snapshot schedule', () => {
  it.each([true, false])(
    'sends each person a snapshot every second tick (stagger %s)',
    (stagger) => {
      // Staggered, even and odd slots take turns; else everyone gets theirs on the even ticks.
      const room = makeRoom({ stagger });
      const people = [
        join(room, 'Anna'),
        join(room, 'Boris'),
        join(room, 'Cleo'),
        join(room, 'Dara'),
      ];
      room.addBot('Robo', idleBrain);
      expect(people.map((p) => p.slot)).toEqual([0, 1, 2, 3]);
      expect(people.map((p) => snapshotPhase(p.slot, stagger))).toEqual(
        stagger ? [0, 1, 0, 1] : [0, 0, 0, 0],
      );
      for (let i = 0; i < 20; i++) {
        const before = people.map((p) => p.link.snapshots().length);
        room.step();
        for (let k = 0; k < people.length; k++) {
          const p = people[k] as Joined;
          const snaps = p.link.snapshots();
          const due = room.tick % SNAPSHOT_INTERVAL_TICKS === snapshotPhase(p.slot, stagger);
          expect(snaps.length - (before[k] as number)).toBe(due ? 1 : 0);
          if (due) expect(snaps[snaps.length - 1]?.tick).toBe(room.tick);
        }
      }
      for (const p of people) {
        const ticks: number[] = [];
        for (let t = 1; t <= 20; t++) {
          if (t % SNAPSHOT_INTERVAL_TICKS === snapshotPhase(p.slot, stagger)) ticks.push(t);
        }
        expect(p.link.snapshots().map((s) => s.tick)).toEqual(ticks);
      }
    },
  );

  it.each([true, false])('shows each attack once to everyone (stagger %s)', (stagger) => {
    // room.ts sums a seat's attacks over two ticks (attacksPrev + attacksNow) for each snapshot.
    expect(SNAPSHOT_INTERVAL_TICKS, 'the attack window is one snapshot interval only at 2').toBe(2);
    const room = makeRoom({ stagger, deps: { rules: DUEL_RULES } });
    const people = [
      join(room, 'Anna'),
      join(room, 'Boris'),
      join(room, 'Cleo'),
      join(room, 'Dara'),
    ];
    steps(room, 2);
    // Anna (even) and Boris (odd) hold the attack button, aiming at the sky.
    const attackers = people.slice(0, 2);
    const attacked = attackers.map(() => new Set<number>());
    for (let seq = 1; seq <= 40; seq++) {
      for (const p of attackers) {
        room.commands(p.slot, [wire(seq, { buttons: Btn.ATTACK, pitch: 1.4 })], 1);
      }
      room.step();
      for (let k = 0; k < attackers.length; k++) {
        if (attackedNow(room, (attackers[k] as Joined).slot)) attacked[k]?.add(room.tick);
      }
    }
    steps(room, 3);
    for (let k = 0; k < attackers.length; k++) {
      const x = attackers[k] as Joined;
      const ticks = attacked[k] as Set<number>;
      expect(ticks.size).toBeGreaterThan(3);
      for (const viewer of people) {
        if (viewer === x) continue;
        expect(attacksShown([viewer.link], x.slot, ticks).shown).toBe(ticks.size);
      }
    }
  });

  it('shows each attack at most once across mid-burst joins, takeovers and resumes', () => {
    const room = makeRoom({ stagger: true, deps: { rules: DUEL_RULES } });
    const attackers = [join(room, 'Anna'), join(room, 'Boris')];
    // Every link each viewer's slot has had, oldest first.
    const links = new Map<number, FakeLink[]>();
    const enter = (name: string): number => {
      const j = join(room, name);
      links.set(j.slot, [j.link]);
      return j.slot;
    };
    const relink = (slot: number): void => {
      const link = new FakeLink();
      room.reattach(slot, link, token());
      links.get(slot)?.push(link);
    };
    const cleo = enter('Cleo');
    const dara = enter('Dara');
    steps(room, 2);
    let eve = -1;
    let finn = -1;
    let gus = -1;
    const attacked = attackers.map(() => new Set<number>());
    for (let seq = 1; seq <= 40; seq++) {
      const next = room.tick + 1;
      if (next === 12) eve = enter('Eve');
      if (next === 15) finn = enter('Finn');
      if (next === 18) relink(cleo);
      if (next === 21) relink(dara);
      if (next === 25) relink(eve);
      if (next === 28) room.detach(finn);
      if (next === 31) gus = enter('Gus');
      if (next === 33) relink(finn);
      for (const p of attackers) {
        room.commands(p.slot, [wire(seq, { buttons: Btn.ATTACK, pitch: 1.4 })], 1);
      }
      room.step();
      for (let k = 0; k < attackers.length; k++) {
        if (attackedNow(room, (attackers[k] as Joined).slot)) attacked[k]?.add(room.tick);
      }
    }
    steps(room, 3);
    // Each joiner takes the half with fewer people (Finn still counts while away).
    expect([cleo, dara, eve, finn, gus]).toEqual([2, 3, 4, 5, 6]);
    for (const [slot, list] of links) {
      let shown = 0;
      let covered = new Set<number>();
      for (let k = 0; k < attackers.length; k++) {
        const ticks = attacked[k] as Set<number>;
        expect(ticks.size).toBeGreaterThan(3);
        const r = attacksShown(list, (attackers[k] as Joined).slot, ticks);
        shown += r.shown;
        covered = r.covered;
      }
      expect(shown, `slot ${slot}`).toBeGreaterThan(0);
      for (const link of list) expect(link.snapshots().length, `slot ${slot}`).toBeGreaterThan(0);
      const first = Math.min(...covered);
      const last = Math.max(...covered);
      if (slot === finn) {
        // Nothing went to Finn while away (after tick 27, back before tick 33).
        expect([27, 32].every((t) => covered.has(t))).toBe(true);
        expect([28, 29, 30, 31].some((t) => covered.has(t))).toBe(false);
      } else {
        // A takeover link carries on where the one it replaced stopped: no gap, no repeat.
        expect(last - first + 1, `slot ${slot}`).toBe(covered.size);
      }
      if (slot === gus) expect(first).toBe(31); // its first snapshot, tick 32, shows 31 and 32
    }
  });

  it("shows a bot's attacks once to people in both halves", () => {
    const room = makeRoom({ stagger: true, deps: { rules: DUEL_RULES } });
    const viewers = [join(room, 'Anna'), join(room, 'Boris')];
    expect(viewers.map((v) => snapshotPhase(v.slot, true))).toEqual([0, 1]);
    let firing = true;
    const bot = room.addBot('Robo', {
      think(_view, _slot, out) {
        if (!firing) return;
        out.buttons = Btn.ATTACK;
        out.pitch = 1.4;
      },
    });
    const attacked = new Set<number>();
    for (let i = 0; i < 43; i++) {
      if (i === 40) firing = false;
      room.step();
      if (attackedNow(room, bot)) attacked.add(room.tick);
    }
    expect(attacked.size).toBeGreaterThan(3);
    for (const v of viewers) {
      expect(attacksShown([v.link], bot, attacked).shown, `slot ${v.slot}`).toBe(attacked.size);
    }
  });

  it('flags a respawn in the next snapshot when it falls on a tick the seat gets none', () => {
    const room = makeRoom({ stagger: true, deps: { rules: DUEL_RULES } });
    const people = [join(room, 'Anna'), join(room, 'Boris')];
    steps(room, 2);
    // Out of play on ticks 3 and 4, so back half a second later: on an odd tick for even Anna
    // and an even one for odd Boris.
    for (const p of people) {
      (room.player(p.slot) as PlayerState).alive = false;
      room.step();
    }
    const back = people.map(() => -1);
    while (room.tick < 45) {
      const before = people.map((p) => room.inPlay(p.slot));
      room.step();
      people.forEach((p, k) => {
        if (!before[k] && room.inPlay(p.slot)) back[k] = room.tick;
      });
    }
    for (let k = 0; k < people.length; k++) {
      const p = people[k] as Joined;
      const r = back[k] as number;
      const label = `slot ${p.slot} back on tick ${r}`;
      expect(r, label).toBeGreaterThan(30);
      expect(r % SNAPSHOT_INTERVAL_TICKS, label).not.toBe(snapshotPhase(p.slot, true));
      const at = (t: number) => p.link.snapshots().find((s) => s.tick === t);
      expect(at(r + 1)?.teleport, label).toBe(true);
      const respawns = at(r + 1)?.events.filter((e) => e.type === EventType.RESPAWN);
      expect(
        respawns?.map((e) => e.target),
        label,
      ).toContain(p.slot);
      expect(at(r - 1)?.teleport, label).toBe(false);
      expect(at(r + 3)?.teleport, label).toBe(false);
    }
  });

  it('seats a joining person in the half with fewer people, else the lowest free slot', () => {
    // Bots get no snapshots, so they don't count. With the stagger off there is one phase.
    for (const stagger of [true, false]) {
      const filled = makeRoom({ stagger, botFill: 8, deps: { fillBots: idleFill } });
      expect(join(filled, 'Anna').slot).toBe(0);
      filled.step();
      expect(filled.botCount()).toBe(7); // slots 1 to 7
      expect(join(filled, 'Boris').slot).toBe(stagger ? 9 : 8);
    }

    // People who left don't count; a tie takes the lowest free slot.
    const room = makeRoom({ stagger: true });
    const [anna, boris, cleo] = [join(room, 'Anna'), join(room, 'Boris'), join(room, 'Cleo')];
    expect([anna.slot, boris.slot, cleo.slot]).toEqual([0, 1, 2]);
    room.leave(anna.slot);
    room.leave(boris.slot);
    expect(join(room, 'Dara').slot).toBe(1);
    expect(join(room, 'Eve').slot).toBe(0);
  });

  it('replaces a bot from the half with fewer people when the room is full', () => {
    // With the stagger off there is one phase: the newest bot, as before.
    const off = makeRoom({ mode: 'ffa' });
    join(off, 'Anna');
    for (let i = 1; i < MAX_PLAYERS; i++) off.addBot('Robo', idleBrain);
    off.removeBot(2);
    off.addBot('Robo', idleBrain);
    expect(off.botToEvict()).toBe(2);

    const room = makeRoom({ stagger: true, mode: 'ffa' });
    expect(join(room, 'Anna').slot).toBe(0);
    for (let i = 1; i < MAX_PLAYERS; i++) expect(room.addBot('Robo', idleBrain)).toBe(i);
    room.removeBot(2);
    expect(room.addBot('Robo', idleBrain)).toBe(2); // now the newest bot
    // Full: the newest bot in the odd half, which has no people, before the newer slot 2.
    expect(room.botToEvict()).toBe(15);
    // Not full, so a bot leaves as bots.ts trims: the newest.
    room.removeBot(4);
    expect(room.botToEvict()).toBe(2);
    // A free slot comes before any bot's.
    expect(join(room, 'Boris').slot).toBe(4);
    expect(join(room, 'Cleo').slot).toBe(15);
    expect(join(room, 'Dara').slot).toBe(13);
    // Two people in each half: the newest bot again.
    expect(room.botToEvict()).toBe(2);
    expect(join(room, 'Eve').slot).toBe(2);
    expect(room.humanCount()).toBe(5);
    expect(room.botCount()).toBe(MAX_PLAYERS - 5);
  });

  it.each([true, false])(
    'sends every event once and in order across joins, takeovers and seat changes (stagger %s)',
    (stagger) => {
      const room = makeRoom({ stagger });
      // Every link the room sent to: its slot, the tick it was attached after, and the tick it was
      // let go after (detach, takeover or leave).
      interface Watched {
        link: FakeLink;
        slot: number;
        from: number;
        until: number;
      }
      const watched: Watched[] = [];
      const current = new Map<number, Watched>();
      const attach = (slot: number, link: FakeLink): void => {
        const w = { link, slot, from: room.tick, until: Number.POSITIVE_INFINITY };
        watched.push(w);
        current.set(slot, w);
      };
      const letGo = (slot: number): void => {
        const w = current.get(slot);
        if (w) w.until = room.tick;
        current.delete(slot);
      };
      const enter = (name: string): number => {
        const j = join(room, name);
        attach(j.slot, j.link);
        return j.slot;
      };
      const takeOver = (slot: number): void => {
        letGo(slot);
        const link = new FakeLink();
        room.reattach(slot, link, token());
        attach(slot, link);
      };

      const anna = enter('Anna');
      const boris = enter('Boris');
      let cleo = -1;
      let bot = -1;
      // The slots that came into play in each tick, lowest first: each is a RESPAWN for everyone
      // linked.
      const spawned = new Map<number, number[]>();
      while (room.tick < 30) {
        const next = room.tick + 1;
        // A bot comes and goes every tick, so every tick has an event for everyone.
        if (bot >= 0) room.removeBot(bot);
        bot = room.addBot('Robo', idleBrain);
        if (next === 5) cleo = enter('Cleo');
        if (next === 9) takeOver(boris);
        if (next === 13) {
          letGo(anna);
          room.detach(anna);
        }
        if (next === 16) takeOver(anna);
        if (next === 19) {
          letGo(cleo);
          room.leave(cleo);
          expect(enter('Dara')).toBe(3);
          cleo = enter('Cleo');
          expect(cleo).toBe(4); // the other half now, when staggered
        }
        const before: boolean[] = [];
        for (let i = 0; i < MAX_PLAYERS; i++) before.push(room.inPlay(i));
        room.step();
        const now: number[] = [];
        for (let i = 0; i < MAX_PLAYERS; i++) if (room.inPlay(i) && !before[i]) now.push(i);
        spawned.set(room.tick, now);
      }
      expect(spawned.get(19)).toEqual([2, 3, 4]);

      // Each link hears every event from the tick after it was attached, each in the first snapshot
      // it gets after the event. Events queued after a link's last snapshot and before a detach,
      // takeover or leave are dropped with it: a new link's welcome carries the state.
      expect(watched).toHaveLength(7);
      for (const w of watched) {
        const label = `slot ${w.slot} from tick ${w.from}`;
        const snaps = w.link.snapshots();
        expect(snaps.length, label).toBeGreaterThan(1);
        expect(snaps[0]?.teleport, label).toBe(true);
        expect((snaps[0]?.tick ?? 0) - w.from, label).toBeLessThanOrEqual(SNAPSHOT_INTERVAL_TICKS);
        let prev = w.from;
        for (const s of snaps) {
          const at = `${label}, snapshot ${s.tick}`;
          expect(s.tick % SNAPSHOT_INTERVAL_TICKS, at).toBe(snapshotPhase(w.slot, stagger));
          if (prev !== w.from) expect(s.tick - prev, at).toBe(SNAPSHOT_INTERVAL_TICKS);
          expect(s.tick, at).toBeLessThanOrEqual(w.until);
          const want: number[] = [];
          for (let t = prev + 1; t <= s.tick; t++) want.push(...(spawned.get(t) ?? []));
          expect(
            s.events.every((e) => e.type === EventType.RESPAWN),
            at,
          ).toBe(true);
          expect(
            s.events.map((e) => e.target),
            at,
          ).toEqual(want);
          prev = s.tick;
        }
      }
    },
  );
});

describe('Room: bots', () => {
  it('bots think from an idle command and the room numbers it', () => {
    const calls: { tick: number; seq: number; viewTick: number; idle: boolean }[] = [];
    const brain: BotBrain = {
      think(view, slot, out) {
        const p = view.player(slot) as PlayerState;
        calls.push({
          tick: view.tick,
          seq: out.seq,
          viewTick: out.viewTick,
          idle: out.moveX === 0 && out.moveZ === 0 && out.buttons === 0 && out.yaw === p.yaw,
        });
        out.moveZ = 1;
      },
      reset: vi.fn(),
    };
    const room = makeRoom();
    const a = join(room, 'Anna');
    const bot = room.addBot('Robo', brain);
    expect(room.isBot(bot)).toBe(true);
    expect(room.name(bot)).toBe('Robo');
    steps(room, 1);
    expect(calls).toHaveLength(0); // joining
    expect(brain.reset).toHaveBeenCalledWith(room, bot); // spawned
    const start = { ...(room.player(bot) as PlayerState).pos };
    steps(room, 3);
    expect(calls.map((c) => c.tick)).toEqual([2, 3, 4]);
    expect(calls.every((c) => c.idle)).toBe(true);
    expect(calls.map((c) => [c.seq, c.viewTick])).toEqual([
      [0, 0],
      [1, 1],
      [2, 2],
    ]);
    const now = (room.player(bot) as PlayerState).pos;
    expect(Math.hypot(now.x - start.x, now.z - start.z)).toBeGreaterThan(0.05);
    const seen = a.link.lastSnapshot()?.players.find((r) => r.slot === bot);
    expect(seen?.x).toBeCloseTo(now.x, 2);
    expect(rosterOf(a.link).find((r) => r.id === bot)).toMatchObject({ bot: true, away: false });
  });

  it('contains a throwing brain', () => {
    const room = makeRoom();
    const a = join(room, 'Anna');
    room.addBot('Robo', {
      think() {
        throw new Error('boom');
      },
      reset() {
        throw new Error('bang');
      },
    });
    steps(room, 6);
    expect(room.tick).toBe(6);
    expect(room.stats.botErrors).toBe(6); // the spawn's reset, then 5 thinks
    expect(a.link.lastSnapshot()?.players).toHaveLength(1);
  });

  it('a bad bot name falls back', () => {
    const room = makeRoom();
    expect(room.name(room.addBot('', idleBrain))).toBe(FALLBACK_BOT_NAME);
  });

  it('fillBots tops the room up after people come and go', () => {
    const targets: number[] = [];
    const fillBots = (r: Room, target: number) => {
      targets.push(target);
      while (r.humanCount() + r.botCount() < target && r.addBot('Robo', idleBrain) >= 0);
      for (let i = MAX_PLAYERS - 1; i >= 0 && r.humanCount() + r.botCount() > target; i--) {
        if (r.isBot(i)) r.removeBot(i);
      }
    };
    const room = makeRoom({ botFill: 6, deps: { fillBots } });
    const a = join(room, 'Anna');
    steps(room, 1);
    expect(targets).toEqual([6]);
    expect(room.botCount()).toBe(5);
    steps(room, 5);
    expect(targets).toEqual([6]); // bots coming and going do not call it
    const b = join(room, 'Boris');
    steps(room, 1);
    expect(targets).toEqual([6, 6]);
    expect(room.botCount()).toBe(4);
    room.leave(a.slot);
    room.leave(b.slot);
    steps(room, 1);
    expect(targets).toEqual([6, 6, 0]);
    expect(room.botCount()).toBe(0);
  });

  it('a throwing fillBots does not stop the room', () => {
    const room = makeRoom({
      botFill: 4,
      deps: {
        fillBots() {
          throw new Error('no bots today');
        },
      },
    });
    join(room, 'Anna');
    steps(room, 3);
    expect(room.tick).toBe(3);
    expect(room.stats.botErrors).toBe(1);
  });
});

// ---------------------------------------------------------------------------------------------
// Step times

describe('Room: step times', () => {
  it('adds each phase of the step to its own time', () => {
    // A fake clock that only moves in bot brains, the bot fill and the link's sends, each by its
    // own amount, so every phase's total says exactly what it counted.
    let clock = 0;
    const now = vi.spyOn(performance, 'now').mockImplementation(() => clock);
    try {
      let thinks = 0;
      let fills = 0;
      const brain: BotBrain = {
        think() {
          thinks++;
          clock += 1;
        },
      };
      const fillBots = (r: Room, target: number) => {
        fills++;
        clock += 100;
        while (r.humanCount() + r.botCount() < target && r.addBot('Robo', brain) >= 0);
      };
      const room = makeRoom({ botFill: 3, deps: { fillBots } });
      const { link } = join(room, 'Anna');
      const sendBinary = link.sendBinary.bind(link);
      const sendText = link.sendText.bind(link);
      link.sendBinary = (bytes) => {
        clock += 10_000;
        sendBinary(bytes);
      };
      link.sendText = (text) => {
        clock += 1_000_000;
        sendText(text);
      };
      const before = link.frames.length;
      const times: StepTimes = { bots: 0, sim: 0, snapshots: 0, sends: 0 };
      for (let i = 0; i < 20; i++) room.step(times);

      const frames = link.frames.slice(before);
      const snapshots = frames.filter((f) => f.kind === 'snapshot').length;
      const texts = frames.length - snapshots;
      expect([fills, room.botCount(), snapshots]).toEqual([1, 2, 10]);
      expect(thinks).toBeGreaterThan(0);
      expect(texts).toBeGreaterThan(0);
      expect(times).toEqual({
        bots: 100 * fills + thinks,
        sim: 0,
        snapshots: 0,
        sends: 10_000 * snapshots + 1_000_000 * texts,
      });
      expect(times.bots + times.sends).toBe(clock);
    } finally {
      now.mockRestore();
    }
  });

  it('counts a real step in every phase', () => {
    const room = makeRoom({ botFill: 4, deps: { fillBots: idleFill } });
    join(room, 'Anna');
    const times: StepTimes = { bots: 0, sim: 0, snapshots: 0, sends: 0 };
    for (let i = 0; i < 30; i++) room.step(times);
    expect(times.bots).toBeGreaterThan(0);
    expect(times.sim).toBeGreaterThan(0);
    expect(times.snapshots).toBeGreaterThan(0);
    expect(times.sends).toBeGreaterThan(0);
    room.dispose();
    const total = times.bots + times.sim + times.snapshots + times.sends;
    room.step(times);
    expect(times.bots + times.sim + times.snapshots + times.sends).toBe(total);
  });
});

// ---------------------------------------------------------------------------------------------
// Restarts

/** Tops a room up with idle bots, as bots.ts would. */
function idleFill(r: Room, target: number): void {
  while (r.humanCount() + r.botCount() < target && r.addBot('Robo', idleBrain) >= 0);
  while (r.humanCount() + r.botCount() > target) {
    const slot = r.botToEvict();
    if (slot < 0) break;
    r.removeBot(slot);
  }
}

function matchSeat(room: Room, slot: number): MatchSeat {
  return room.match.seats[slot] as MatchSeat;
}

/** ROT13, so the source doesn't spell out a blocked word. */
function rot13(s: string): string {
  return s.replace(/[a-z]/gi, (c) => {
    const base = c <= 'Z' ? 65 : 97;
    return String.fromCharCode(((c.charCodeAt(0) - base + 13) % 26) + base);
  });
}

/** A state a room can carry on from: two people on team 0 (null in ffa), live on the Mall. */
function savedState(mode: MatchMode = 'tdm'): SavedRoomState {
  const team = mode === 'tdm' ? 0 : null;
  return {
    tick: 1000,
    match: {
      phase: 'live',
      ticksLeft: 3600,
      matchIndex: 2,
      arena: 'mall',
      teamScores: mode === 'tdm' ? [5, 4] : [0, 0],
      winner: -1,
    },
    seats: [
      { slot: 3, token: token(), name: 'Anna', team, eliminations: 2, timesEliminated: 0 },
      { slot: 9, token: token(), name: 'Boris', team, eliminations: 3, timesEliminated: 1 },
    ],
  };
}

describe('Room: restarts', () => {
  it('saves people, not bots, and a new room carries on from the save', () => {
    const rules = Object.freeze({ ...createMatchRules(), warmup: 1 });
    const deps = { rules, fillBots: idleFill };
    const room = makeRoom({ botFill: 6, deps });
    const a = join(room, 'Anna');
    const b = join(room, 'Boris');
    steps(room, 90);
    expect(room.phase).toBe('live');
    expect(room.botCount()).toBe(4);
    Object.assign(matchSeat(room, a.slot), { eliminations: 3, timesEliminated: 1 });
    Object.assign(matchSeat(room, b.slot), { eliminations: 0, timesEliminated: 2 });
    room.match.teamScores[0] = 3;
    room.match.teamScores[1] = 1;

    // The state file is JSON.
    const saved = JSON.parse(JSON.stringify(room.save())) as SavedRoomState;
    expect(saved).toEqual({
      tick: 90,
      match: {
        phase: 'live',
        ticksLeft: room.match.phaseEndTick - 90,
        matchIndex: 0,
        arena: room.match.arenaId,
        teamScores: [3, 1],
        winner: -1,
      },
      seats: [
        { slot: 0, token: a.token, name: 'Anna', team: 0, eliminations: 3, timesEliminated: 1 },
        { slot: 1, token: b.token, name: 'Boris', team: 1, eliminations: 0, timesEliminated: 2 },
      ],
    });

    // The next process, ten seconds on: rooms.ts moves the tick on by the restart.
    const tick = 90 + 600;
    const next = makeRoom({ botFill: 6, deps, restore: { ...saved, tick } });
    expect(next.tick).toBe(tick);
    expect(next.phase).toBe('live');
    expect(next.match.phaseEndTick - tick).toBe(saved.match.ticksLeft);
    const where = (r: Room) => {
      const m = r.match;
      return [m.arenaIndex, m.arenaId, m.arenaX, m.arenaZ, m.arenaRadius];
    };
    expect(where(next)).toEqual(where(room));
    expect(next.match.teamScores).toEqual([3, 1]);
    expect(next.seed).toBe(room.seed);
    expect(next.humanCount()).toBe(2);
    expect(next.botCount()).toBe(4); // at once, before the first spawn
    expect([next.name(0), next.team(0), next.isBot(0)]).toEqual(['Anna', 0, false]);
    expect([next.name(1), next.team(1), next.isBot(1)]).toEqual(['Boris', 1, false]);
    expect(matchSeat(next, 0)).toMatchObject({
      state: MatchSeatState.JOINING,
      eliminations: 3,
      timesEliminated: 1,
    });

    // Anna resumes; Boris is still held.
    const a2 = new FakeLink();
    const t2 = token();
    next.reattach(0, a2, t2);
    const welcome = a2.messages('welcome')[0];
    expect(welcome).toMatchObject({ id: 0, room: 'ABCDEF', tick, resume: t2 });
    expect(welcome?.match).toMatchObject({
      phase: 'live',
      seed: room.seed,
      phaseEndTick: next.match.phaseEndTick,
      teamScores: [3, 1],
    });
    expect(welcome?.roster.filter((r) => !r.bot)).toEqual([
      {
        id: 0,
        name: 'Anna',
        team: 0,
        bot: false,
        away: false,
        eliminations: 3,
        timesEliminated: 1,
      },
      {
        id: 1,
        name: 'Boris',
        team: 1,
        bot: false,
        away: true,
        eliminations: 0,
        timesEliminated: 2,
      },
    ]);
    steps(next, 2);
    expect(next.inPlay(0) && next.inPlay(1)).toBe(true);
    expect(a2.lastSnapshot()).toMatchObject({ tick: tick + 2, teleport: true, ack: 0 });
    expect(next.save().seats.map((s) => s.token)).toEqual([t2, b.token]);
  });

  it('keeps tdm teams as saved: bots fill in around the people before they spawn', () => {
    const saved = savedState();
    const room = makeRoom({ botFill: 6, deps: { fillBots: idleFill }, restore: saved });
    expect(room.match.arenaId).toBe('mall');
    expect(room.arena.id).toBe('mall');
    expect(room.match.matchIndex).toBe(2);
    expect(room.botCount()).toBe(4);
    steps(room, 1);
    expect([room.team(3), room.team(9)]).toEqual([0, 0]);
    expect([room.inPlay(3), room.inPlay(9)]).toEqual([true, true]);
    const teams = [0, 1].map((t) => Array.from({ length: 16 }, (_, i) => room.team(i) === t));
    expect(teams.map((on) => on.filter(Boolean).length)).toEqual([3, 3]);

    // Nobody resumes: the holds expire, the bots go, and rooms.ts closes the empty room.
    room.leave(3);
    room.leave(9);
    steps(room, 1);
    expect(room.humanCount() + room.botCount()).toBe(0);
  });

  it('runs the phase clock on from where it stood, at most a whole phase', () => {
    const saved = savedState();
    const long = makeRoom({ restore: { ...saved, match: { ...saved.match, ticksLeft: 1e9 } } });
    expect(long.match.phaseEndTick - long.tick).toBe(Math.round(createMatchRules().timeLimit * 60));

    const due = { ...saved, match: { ...saved.match, phase: 'warmup' as const, ticksLeft: 0 } };
    const room = makeRoom({ restore: due });
    expect(room.phase).toBe('warmup');
    steps(room, 1);
    expect(room.phase).toBe('live');
    expect(room.tick).toBe(1001);
  });

  it('keeps a winner that comes back and drops an ffa winner that was a bot', () => {
    const ffa = savedState('ffa');
    const scoreboard = (winner: number) => ({
      phase: 'scoreboard' as const,
      ticksLeft: 60,
      winner,
    });
    const restore = (s: SavedRoomState, winner: number) => ({
      ...s,
      match: { ...s.match, ...scoreboard(winner) },
    });
    expect(makeRoom({ mode: 'ffa', restore: restore(ffa, 9) }).match.winner).toBe(9);
    expect(makeRoom({ mode: 'ffa', restore: restore(ffa, 5) }).match.winner).toBe(-1);
    expect(makeRoom({ restore: restore(savedState(), 1) }).match.winner).toBe(1);
  });

  it('gives a stand-in to a saved name that checkName now refuses', () => {
    const good = savedState();
    const [first, second] = good.seats as [SavedSeat, SavedSeat];
    const named = (a: string, b: string) => ({
      ...good,
      seats: [
        { ...first, name: a },
        { ...second, name: b },
      ],
    });
    // Too short, and blocked by the word filter (ROT13, as in names.test.ts).
    const refused = makeRoom({ restore: named('A', rot13('Fuvg')) });
    expect([refused.name(first.slot), refused.name(second.slot)]).toEqual([
      FALLBACK_PERSON_NAME,
      `${FALLBACK_PERSON_NAME} (2)`,
    ]);
    expect(refused.humanCount()).toBe(2);
    // A name the cleaner would tidy comes back tidied.
    const tidied = makeRoom({ restore: named(' Anna\u200b ', 'Boris') });
    expect([tidied.name(first.slot), tidied.name(second.slot)]).toEqual(['Anna', 'Boris']);
  });

  it('refuses a state it cannot carry on from', () => {
    const good = savedState();
    const [first, second] = good.seats as [SavedSeat, SavedSeat];
    const match = (m: Partial<SavedMatch>) => ({ ...good, match: { ...good.match, ...m } });
    const seat = (s: Partial<SavedSeat>) => ({ ...good, seats: [{ ...first, ...s }, second] });
    const bad: [string, SavedRoomState][] = [
      ['unknown arena', match({ arena: 'nowhere' })],
      ['unusable arena', match({ arena: 'swamp' })],
      ['unknown phase', match({ phase: 'overtime' as unknown as MatchPhase })],
      ['negative time left', match({ ticksLeft: -1 })],
      ['fractional tick', { ...good, tick: 1.5 }],
      ['one team score', match({ teamScores: [1] as unknown as [number, number] })],
      ['tdm winner 2', match({ winner: 2 })],
      ['slot 16', seat({ slot: 16 })],
      ['a slot twice', seat({ slot: second.slot })],
      ['a name that is not a string', seat({ name: 42 as unknown as string })],
      ['short token', seat({ token: 'short' })],
      ['no tdm team', seat({ team: null })],
      ['negative stats', seat({ eliminations: -1 })],
    ];
    for (const [what, state] of bad) {
      expect(() => makeRoom({ restore: state }), what).toThrow(RangeError);
    }
    const ffa = savedState('ffa');
    const teamInFfa = { ...ffa, seats: [{ ...(ffa.seats[0] as SavedSeat), team: 0 as const }] };
    expect(() => makeRoom({ mode: 'ffa', restore: teamInFfa })).toThrow(RangeError);
    expect(makeRoom({ restore: good }).humanCount()).toBe(2);
    expect(makeRoom({ mode: 'ffa', restore: ffa }).humanCount()).toBe(2);
  });
});

// ---------------------------------------------------------------------------------------------
// M4: attacks, lag compensation and the match

/**
 * Anna at (0, 20) faces Boris near (0, 10) while he strafes right at walking speed. At tick t0
 * Anna's view of him is recorded; 13 ticks later she attacks once, aimed where he was at t0,
 * with the view tick `viewTick(t0, now)`. Returns the HIT events each of them received.
 */
function strafeDuel(viewTick: (t0: number, now: number) => number) {
  const room = makeRoom({ deps: { rules: DUEL_RULES } });
  const a = join(room, 'Anna');
  const b = join(room, 'Boris');
  steps(room, 2);
  const pa = room.player(a.slot) as PlayerState;
  const pb = room.player(b.slot) as PlayerState;
  place(pa, 0, 20, 0);
  place(pb, -2.5, 10, 0);
  let seqB = 0;
  const strafe = () => send(room, b.slot, [wire(++seqB, { moveX: 1 })]);
  for (let i = 0; i < 30; i++) {
    strafe();
    room.step();
  }
  const t0 = room.tick;
  const target = { x: pb.pos.x, y: pb.pos.y + 0.9, z: pb.pos.z };
  for (let i = 0; i < 12; i++) {
    strafe();
    room.step();
  }
  const now = room.tick + 1;
  const moved = Math.abs(pb.pos.x - target.x);
  send(room, a.slot, [
    wire(1, { ...aimAt(pa, target), buttons: Btn.ATTACK, viewTick: viewTick(t0, now) }),
  ]);
  strafe();
  room.step();
  steps(room, 2);
  const hits = (link: FakeLink) => link.events().filter((e) => e.type === EventType.HIT);
  return { room, a, b, moved, toA: hits(a.link), toB: hits(b.link) };
}

describe('Room: attacks (M4)', () => {
  it('judges an attack against the targets as its attacker drew them', () => {
    const rewound = strafeDuel((t0) => t0);
    expect(rewound.moved).toBeGreaterThan(0.6); // well past the body's 0.24 m radius
    expect(rewound.toB).toHaveLength(1);
    const hit = rewound.toB[0] as NetEvent;
    expect(hit).toMatchObject({ target: rewound.b.slot, actor: rewound.a.slot, damage: 26 });
    expect(hit.lethal).toBe(false);
    expect(rewound.toA).toEqual(rewound.toB);
    expect((rewound.room.player(rewound.b.slot) as PlayerState).health).toBe(74);

    // The same aim judged against where Boris is now misses.
    const current = strafeDuel((_t0, now) => now - 1);
    expect(current.toB).toHaveLength(0);
    expect(current.toA).toHaveLength(0);
  });

  it('two players finish a scored match, then the next one starts', () => {
    const room = makeRoom({ deps: { rules: DUEL_RULES } });
    const a = join(room, 'Anna');
    const b = join(room, 'Boris');
    steps(room, 2);
    expect(room.phase).toBe('live');
    const teamA = room.team(a.slot);
    expect(room.team(b.slot)).toBe(teamA === 0 ? 1 : 0);
    const pa = room.player(a.slot) as PlayerState;
    const pb = room.player(b.slot) as PlayerState;
    let seq = 0;
    let wasInPlay = false;
    for (let i = 0; i < 3000 && room.phase !== 'scoreboard'; i++) {
      const inPlay = room.inPlay(b.slot);
      if (inPlay && !wasInPlay) {
        place(pa, 0, 20, 0);
        place(pb, 0, 10, 0);
      }
      wasInPlay = inPlay;
      const aim = aimAt(pa, { x: pb.pos.x, y: pb.pos.y + 0.9, z: pb.pos.z });
      send(room, a.slot, [
        wire(++seq, { ...aim, buttons: inPlay ? Btn.ATTACK : 0, viewTick: room.tick }),
      ]);
      room.step();
    }
    expect(room.phase).toBe('scoreboard');
    expect(room.match.winner).toBe(teamA);
    steps(room, 2);

    const final = a.link.lastMessage('match')?.match;
    expect(final).toMatchObject({ phase: 'scoreboard', winner: teamA });
    expect(final?.teamScores[teamA as number]).toBe(2);
    expect(rosterOf(b.link).find((r) => r.id === a.slot)).toMatchObject({ eliminations: 2 });
    expect(rosterOf(a.link).find((r) => r.id === b.slot)).toMatchObject({ timesEliminated: 2 });
    for (const link of [a.link, b.link]) {
      const elims = link.events().filter((e) => e.type === EventType.ELIMINATION);
      expect(elims.map((e) => [e.target, e.actor, e.cause])).toEqual([
        [b.slot, a.slot, ElimCause.ATTACK],
        [b.slot, a.slot, ElimCause.ATTACK],
      ]);
      expect(link.events().filter((e) => e.type === EventType.HIT && e.lethal)).toHaveLength(2);
    }

    // Scoreboard (0.5 s), then the next match's warm-up (0 s) in the next arena, scores reset.
    const arena = room.match.arenaId;
    a.link.clear();
    steps(room, 40);
    expect(room.phase).toBe('live');
    expect(room.match.arenaId).not.toBe(arena);
    const phases = a.link.messages('match').map((m) => m.match.phase);
    expect(phases).toEqual(['warmup', 'live']);
    expect(a.link.lastMessage('match')?.match).toMatchObject({ teamScores: [0, 0], winner: null });
    expect(a.link.snapshots().some((s) => s.teleport)).toBe(true);
    expect(rosterOf(a.link).every((r) => r.eliminations === 0 && r.timesEliminated === 0)).toBe(
      true,
    );
  });

  it('teammates cannot hurt each other in tdm', () => {
    const room = makeRoom({ deps: { rules: DUEL_RULES } });
    const a = join(room, 'Anna');
    join(room, 'Boris');
    const c = join(room, 'Carla'); // Anna's team
    steps(room, 2);
    expect(room.team(c.slot)).toBe(room.team(a.slot));
    const pa = room.player(a.slot) as PlayerState;
    const pc = room.player(c.slot) as PlayerState;
    place(pa, 0, 20, 0);
    place(pc, 0, 10, 0);
    steps(room, 2);
    const cmds: WireCommand[] = [];
    for (let s = 1; s <= 30; s++) {
      const aim = aimAt(pa, { x: pc.pos.x, y: pc.pos.y + 0.9, z: pc.pos.z });
      cmds.push(wire(s, { ...aim, buttons: Btn.ATTACK, viewTick: room.tick }));
    }
    send(room, a.slot, cmds);
    steps(room, 32);
    expect(pc.health).toBe(pc.maxHealth);
    expect(c.link.events().filter((e) => e.type === EventType.HIT)).toHaveLength(0);
  });

  it('sends match events with the codec’s types and causes', () => {
    const rules = Object.freeze({ ...DUEL_RULES, protection: 0.1, edgeCountdown: 0.5 });
    const room = makeRoom({ deps: { rules } });
    const a = join(room, 'Anna');
    const b = join(room, 'Boris');
    let seq = 0;
    const play = (n: number) => {
      for (let i = 0; i < n; i++) {
        seq++;
        send(room, a.slot, [wire(seq)]);
        send(room, b.slot, [wire(seq)]);
        room.step();
      }
    };
    play(20); // spawned, and protection over
    const pa = room.player(a.slot) as PlayerState;
    const pb = room.player(b.slot) as PlayerState;
    const m = room.match;
    // Anna walks out of the arena; Boris drops from 30 m.
    place(pa, m.arenaX, m.arenaZ + m.arenaRadius + 20, 0);
    pb.pos.y += 30;
    pb.vel.y = 0;
    pb.onGround = false;
    play(150);

    const toA = a.link.events();
    const toB = b.link.events();
    const types: number[] = Object.values(EventType);
    expect([...toA, ...toB].every((e) => types.includes(e.type))).toBe(true);
    const has = (events: NetEvent[], e: Partial<NetEvent>) =>
      expect(events).toContainEqual(expect.objectContaining(e));
    has(toA, { type: EventType.RESPAWN, target: a.slot });
    has(toA, { type: EventType.PROTECTION_END, target: a.slot });
    has(toA, { type: EventType.ARENA_EDGE, target: a.slot, ticks: 30 });
    has(toA, {
      type: EventType.ELIMINATION,
      target: a.slot,
      actor: NO_SLOT,
      cause: ElimCause.ARENA_EDGE,
    });
    // A hit carries no cause on the wire; the elimination that follows does.
    has(toB, { type: EventType.HIT, target: b.slot, actor: NO_SLOT, lethal: true });
    has(toA, { type: EventType.ELIMINATION, target: b.slot, cause: ElimCause.FALL });
  });
});

// ---------------------------------------------------------------------------------------------
// Missing input

/** One empty command, as the room steps a person with no input past the hold. */
function stepEmpty(room: Room, slot: number, p: PlayerState, seq: number): void {
  const c = createCommand();
  c.seq = seq;
  c.yaw = p.yaw;
  c.pitch = p.pitch;
  quantizeCommand(c);
  const ev = createStepEvents();
  stepPlayer(loaded.world, p, c, DEFAULT_TUNING, ev);
  stepWeapon(p, c, DEFAULT_TUNING, new Rng().seed(room.seed, slot, seq), ev);
}

/** Empty commands a copy of `from` needs to land. */
function ticksToLand(room: Room, slot: number, from: PlayerState): number {
  const p = copyPlayerState(createPlayerState(DEFAULT_TUNING), from);
  for (let t = 1; t <= 600; t++) {
    stepEmpty(room, slot, p, 25);
    if (p.onGround) return t;
  }
  return -1;
}

/**
 * Anna settles, jumps, and is still rising when her 25 commands run out; `quiet` then cuts her
 * input. Returns her seat, her player and a copy of her state at that moment.
 */
function jumpThenQuiet(quiet?: (room: Room, slot: number) => void) {
  const room = makeRoom({ deps: { rules: DUEL_RULES } });
  const a = join(room, 'Anna');
  steps(room, 2);
  const cmds = [...range(1, 20), wire(21, { buttons: Btn.JUMP }), ...range(22, 25)];
  send(room, a.slot, cmds);
  steps(room, cmds.length);
  quiet?.(room, a.slot);
  const p = room.player(a.slot) as PlayerState;
  return { room, a, p, at: copyPlayerState(createPlayerState(DEFAULT_TUNING), p) };
}

describe('Room: missing input', () => {
  const quiets: [string, ((room: Room, slot: number) => void) | undefined, boolean | null][] = [
    ['stops sending', undefined, true],
    ['goes away', (room, slot) => room.setAway(slot, true), false],
    ['disconnects', (room, slot) => room.detach(slot), null],
  ];
  for (const [way, quiet, starved] of quiets) {
    it(`a mid-air player who ${way} hangs ${STARVE_HOLD_TICKS} ticks at most, then falls`, () => {
      const { room, a, p, at } = jumpThenQuiet(quiet);
      expect(at.onGround).toBe(false);
      expect(at.vel.y).toBeGreaterThan(0);
      const frames = a.link.frames.length;
      steps(room, STARVE_HOLD_TICKS);
      expect(stateBytes(p)).toEqual(stateBytes(at));
      // Then empty commands: no movement, no buttons, the last aim; gravity and drag act.
      const local = copyPlayerState(createPlayerState(DEFAULT_TUNING), at);
      let ticks = 0;
      while (!p.onGround && ticks < 600) {
        room.step();
        stepEmpty(room, a.slot, local, 25);
        expect(stateBytes(p)).toEqual(stateBytes(local));
        ticks++;
      }
      expect(p.onGround).toBe(true);
      expect(ticks).toBe(ticksToLand(room, a.slot, at));
      if (starved === null) {
        expect(a.link.frames).toHaveLength(frames);
      } else {
        const since = a.link
          .snapshots()
          .slice(-Math.floor((STARVE_HOLD_TICKS + ticks) / SNAPSHOT_INTERVAL_TICKS));
        expect(since.every((s) => s.ack === 25 && s.starved === starved)).toBe(true);
      }
    });
  }

  it(`late commands replay exactly after a ${STARVE_HOLD_TICKS}-tick gap, not one more`, () => {
    const run = (gap: number) => {
      const room = makeRoom({ deps: { rules: DUEL_RULES } });
      const a = join(room, 'Anna');
      steps(room, 2);
      const p = room.player(a.slot) as PlayerState;
      const local = copyPlayerState(createPlayerState(DEFAULT_TUNING), p);
      const move = { moveZ: 1, yaw: 0.3 };
      const early = [
        ...range(1, 20, move),
        wire(21, { ...move, buttons: Btn.JUMP }),
        ...range(22, 25, move),
      ];
      const late = range(26, 33, move);
      send(room, a.slot, early);
      steps(room, early.length + gap);
      send(room, a.slot, late);
      // And one held tick, so a snapshot (slot 0: even ticks only) has carried the last ack.
      steps(room, late.length + 1);
      // The client's prediction: every command once, in order, from the same state.
      const ev = createStepEvents();
      const rng = new Rng();
      const c: Command = createCommand();
      for (const w of [...early, ...late]) {
        copyCommand(c, w);
        stepPlayer(loaded.world, local, c, DEFAULT_TUNING, ev);
        stepWeapon(local, c, DEFAULT_TUNING, rng.seed(room.seed, a.slot, c.seq), ev);
      }
      return { p, local, ack: a.link.lastSnapshot()?.ack };
    };
    const held = run(STARVE_HOLD_TICKS);
    expect(held.ack).toBe(33);
    expect(held.p.onGround).toBe(false); // still in the air, so the match means something
    expect(stateBytes(held.p)).toEqual(stateBytes(held.local));
    const over = run(STARVE_HOLD_TICKS + 1);
    expect(over.p.onGround).toBe(false);
    expect(stateBytes(over.p)).not.toEqual(stateBytes(over.local));
  });

  for (const every of [2, STARVE_HOLD_TICKS, 3 * STARVE_HOLD_TICKS]) {
    it(`one command every ${every} ticks cannot keep a player in the air`, () => {
      const { room, a, p, at } = jumpThenQuiet();
      const normal = ticksToLand(room, a.slot, at);
      expect(normal).toBeGreaterThan(20);
      let seq = 25;
      let ticks = 0;
      while (!p.onGround && ticks < 2000) {
        if (ticks % every === 0) send(room, a.slot, [wire(++seq)]);
        room.step();
        ticks++;
      }
      expect(p.onGround).toBe(true);
      // At worst every other tick is held, after the first window.
      expect(ticks).toBeLessThanOrEqual(2 * normal + STARVE_HOLD_TICKS);
    });
  }
});

// ---------------------------------------------------------------------------------------------
// Cost

const REAL_DIR = fileURLToPath(new URL('../../saltline/public/campus/hifi/', import.meta.url));
const realWorld = existsSync(`${REAL_DIR}collision.bin.gz`) ? loadCollisionWorld(REAL_DIR) : null;

/** A long live match: no warm-up, quick respawns, no score limit to end it. */
const BENCH_RULES = Object.freeze({
  ...createMatchRules(),
  warmup: 0,
  protection: 0,
  respawnDelay: 1,
  tdmScoreLimit: 65_535,
});

/**
 * Times `ticks` steps of a full room: 16 people strafing and attacking the nearest opponent,
 * so attacks hit, players are eliminated and respawn (spawn choice casts sight rays).
 */
function timeFullRoom(world: LoadedWorld, ticks: number) {
  const room = makeRoom({ world, deps: { rules: BENCH_RULES } });
  const links: NullLink[] = [];
  for (let i = 0; i < MAX_PLAYERS; i++) {
    const link = new NullLink();
    links.push(link);
    room.join(link, { name: `Player ${i}`, token: token() });
  }
  const batch = [createWireCommand()];
  const times: number[] = [];
  const warm = 120;
  for (let t = 0; t < warm + ticks; t++) {
    for (let i = 0; i < MAX_PLAYERS; i++) {
      const p = room.player(i) as PlayerState;
      let best = -1;
      let bestD = Infinity;
      for (let j = 0; j < MAX_PLAYERS; j++) {
        const q = room.player(j);
        if (j === i || !q || !room.inPlay(j) || room.team(j) === room.team(i)) continue;
        const d = Math.hypot(q.pos.x - p.pos.x, q.pos.z - p.pos.z);
        if (d < bestD) {
          bestD = d;
          best = j;
        }
      }
      const c = batch[0] as WireCommand;
      c.seq = t + 1;
      // Close in on the nearest opponent, then strafe while attacking it.
      c.moveZ = bestD > 15 ? 1 : 0;
      c.moveX = bestD > 15 ? 0 : Math.sin((t + i * 37) / 50);
      c.yaw = p.yaw;
      c.pitch = 0;
      c.buttons = (t + i) % 120 < 60 ? Btn.ADS : 0;
      const q = best >= 0 ? room.player(best) : null;
      if (q) {
        const aim = aimAt(p, { x: q.pos.x, y: q.pos.y + 0.9, z: q.pos.z });
        c.yaw = aim.yaw;
        c.pitch = aim.pitch;
        // Bursts, as people attack: a trigger held through two magazines never auto-reloads.
        if ((t + i * 7) % 50 < 40) c.buttons |= Btn.ATTACK;
      }
      // Aimed at the poses of the last completed tick, as a client with no delay would draw them.
      c.viewTick = room.tick;
      quantizeCommand(c);
      room.commands(i, batch, 1);
    }
    const t0 = performance.now();
    room.step();
    const dt = performance.now() - t0;
    if (t >= warm) times.push(dt);
  }
  times.sort((x, y) => x - y);
  const avg = times.reduce((s, x) => s + x, 0) / times.length;
  const p99 = times[Math.floor(times.length * 0.99)] as number;
  const bytes = links.reduce((s, l) => s + l.binaryBytes, 0);
  const frames = links.reduce((s, l) => s + l.binaryFrames, 0);
  const eliminations = room.match.seats.reduce((s, x) => s + x.timesEliminated, 0);
  return {
    avg,
    p99,
    max: times[times.length - 1] as number,
    snapshotBytes: bytes / frames,
    eliminations,
  };
}

describe('Room: cost', () => {
  it('steps a full room well inside the 60 Hz budget', () => {
    const synth = timeFullRoom(loaded, 1200);
    const real = realWorld ? timeFullRoom(realWorld, 1200) : null;
    const fmt = (r: typeof synth) =>
      `avg ${(r.avg * 1000).toFixed(0)} µs, p99 ${(r.p99 * 1000).toFixed(0)} µs, ` +
      `max ${(r.max * 1000).toFixed(0)} µs, snapshot ${r.snapshotBytes.toFixed(0)} B, ` +
      `${r.eliminations} eliminations`;
    console.log(`16-seat room tick, synthetic bake: ${fmt(synth)}`);
    if (real) console.log(`16-seat room tick, real bake: ${fmt(real)}`);
    // Generous guards (other jobs share the machine); the budget is 1 ms average, 4 ms p99.
    for (const r of real ? [synth, real] : [synth]) {
      expect(r.avg).toBeLessThan(2);
      expect(r.p99).toBeLessThan(8);
    }
  });
});
