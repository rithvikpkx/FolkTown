/**
 * End to end: the real server and the game's own netcode over real WebSockets, through the lag
 * simulator at 80 ± 20 ms round trip.
 *
 * M3 gate: two clients see each other move, and prediction error p99 stays under 0.25 m.
 * Runs on a synthetic bake, and on the committed campus bake when it is present.
 * M4: two clients play a scored match. Then the usual Quick Play room: one person and seven bots
 * on the campus bake.
 */
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { InputSampler, NetClient } from '@folktown/netcode';
import { Btn, createMatchRules } from '@folktown/sim/saltline';
import { describe, expect, it } from 'vitest';
import { BOT_NAMES, fillBots } from '../src/bots.ts';
import type { Room } from '../src/room.ts';
import { buildCollisionWorld, type LoadedWorld, loadCollisionWorld } from '../src/world.ts';
import {
  connectClient,
  describeClient,
  drive,
  startTestServer,
  type TestClient,
} from './helpers/e2e-harness.ts';
import { makeSyntheticBake } from './helpers/synthetic-bake.ts';

const synthetic = makeSyntheticBake();
const REAL_DIR = fileURLToPath(new URL('../../saltline/public/campus/hifi/', import.meta.url));
const hasReal =
  existsSync(`${REAL_DIR}collision.bin.gz`) && existsSync(`${REAL_DIR}collision.json`);

/** How long the scripted players move, then stand. */
const MOVE_MS = 6000;
const SETTLE_MS = 2000;

function wrapAngle(a: number): number {
  const t = Math.PI * 2;
  return ((((a + Math.PI) % t) + t) % t) - Math.PI;
}

/**
 * Walks, sprints with a jump, strafes, then backs off crouched, in 1.5 s legs while turning
 * steadily; stands still after `MOVE_MS`.
 */
function walker(dir: 1 | -1): InputSampler {
  let t0 = -1;
  return (cmd, now) => {
    if (t0 < 0) t0 = now;
    const ms = now - t0;
    cmd.moveX = 0;
    cmd.moveZ = 0;
    cmd.buttons = 0;
    cmd.pitch = 0;
    if (ms >= MOVE_MS) return;
    cmd.yaw = wrapAngle(dir * ms * 0.0006);
    const legMs = ms % 1500;
    switch (Math.floor(ms / 1500) % 4) {
      case 0:
        cmd.moveZ = 1;
        break;
      case 1:
        cmd.moveZ = 1;
        cmd.buttons = Btn.SPRINT | (legMs < 100 ? Btn.JUMP : 0);
        break;
      case 2:
        cmd.moveX = dir;
        cmd.moveZ = 0.5;
        break;
      default:
        cmd.moveZ = -1;
        cmd.buttons = Btn.CROUCH;
        break;
    }
  };
}

/** How far `viewer` saw the player in `slot()` travel, summed frame to frame. */
function pathSeen(viewer: NetClient, slot: () => number) {
  let last: { x: number; z: number } | null = null;
  let metres = 0;
  let frames = 0;
  return {
    sample(): void {
      const r = viewer.remotes[slot()];
      if (!r?.visible) {
        last = null;
        return;
      }
      frames++;
      if (last !== null && !r.snapped) metres += Math.hypot(r.x - last.x, r.z - last.z);
      last = { x: r.x, z: r.z };
    },
    get metres() {
      return metres;
    },
    get frames() {
      return frames;
    },
  };
}

/** How far `c` moved by its own prediction, summed frame to frame. */
function pathWalked(c: NetClient) {
  let last: { x: number; z: number } | null = null;
  let metres = 0;
  return {
    sample(): void {
      const p = c.state.pos;
      if (last !== null) metres += Math.hypot(p.x - last.x, p.z - last.z);
      last = { x: p.x, z: p.z };
    },
    get metres() {
      return metres;
    },
  };
}

/** Distance between how `viewer` draws `other` and where `other` is. */
function viewGap(viewer: NetClient, other: NetClient): number {
  const r = viewer.remotes[other.id];
  if (!r?.visible) return Infinity;
  const p = other.state.pos;
  return Math.hypot(r.x - p.x, r.y - p.y, r.z - p.z);
}

async function movementGate(world: LoadedWorld, label: string): Promise<void> {
  const ts = await startTestServer(world);
  const clients: TestClient[] = [];
  try {
    const a = connectClient(ts, { name: 'Anna', input: walker(1), seed: 1 });
    clients.push(a);
    const b = connectClient(ts, { name: 'Boris', input: walker(-1), seed: 2 });
    clients.push(b);
    const both = [a.client, b.client];

    const joined = await drive(both, 5000, {
      until: () => both.every((c) => c.phase === 'joined' && c.ready),
    });
    expect(joined).toBe(true);
    expect(a.client.room).toMatch(/^[A-Z0-9]{6}$/);
    expect(b.client.room).toBe(a.client.room);
    expect(b.client.id).not.toBe(a.client.id);

    const aSeesB = pathSeen(a.client, () => b.client.id);
    const bSeesA = pathSeen(b.client, () => a.client.id);
    const aWalked = pathWalked(a.client);
    const bWalked = pathWalked(b.client);
    await drive(both, MOVE_MS + SETTLE_MS, {
      each: () => {
        aSeesB.sample();
        bSeesA.sample();
        aWalked.sample();
        bWalked.sample();
      },
    });

    const room = ts.rooms[0];
    console.log(
      `e2e ${label}: Anna saw Boris move ${aSeesB.metres.toFixed(1)} m of ` +
        `${bWalked.metres.toFixed(1)} m, Boris saw Anna move ${bSeesA.metres.toFixed(1)} m of ` +
        `${aWalked.metres.toFixed(1)} m; settled view gaps ` +
        `${(viewGap(a.client, b.client) * 100).toFixed(1)} cm and ` +
        `${(viewGap(b.client, a.client) * 100).toFixed(1)} cm; room ${JSON.stringify(room?.stats)}`,
    );
    console.log(`e2e ${label} ${describeClient('Anna', a.client)}`);
    console.log(`e2e ${label} ${describeClient('Boris', b.client)}`);

    expect(a.closes).toEqual([]);
    expect(b.closes).toEqual([]);
    expect(ts.rooms).toHaveLength(1);
    // Each walked (campus walls can stop a leg short), and each saw the other walk about as far.
    expect(aWalked.metres).toBeGreaterThan(3);
    expect(bWalked.metres).toBeGreaterThan(3);
    expect(aSeesB.metres).toBeGreaterThan(bWalked.metres * 0.8);
    expect(bSeesA.metres).toBeGreaterThan(aWalked.metres * 0.8);
    // Both stood still for the last two seconds: each draws the other where the server has them.
    expect(viewGap(a.client, b.client)).toBeLessThan(0.1);
    expect(viewGap(b.client, a.client)).toBeLessThan(0.1);
    for (const c of both) {
      expect(c.errors.count).toBeGreaterThan(150);
      expect(c.errors.p99).toBeLessThan(0.25);
    }
    expect(room?.stats.commandsDropped).toBe(0);
  } finally {
    for (const c of clients) c.client.close();
    await ts.stop();
  }
}

describe('e2e: two clients over WebSockets at 80 ± 20 ms', () => {
  it('see each other move, with prediction error p99 under 0.25 m (synthetic bake)', async () => {
    await movementGate(buildCollisionWorld(synthetic.gz, synthetic.metaText), 'synthetic');
  }, 30_000);

  it.skipIf(!hasReal)(
    'see each other move, with prediction error p99 under 0.25 m (campus bake)',
    async () => {
      await movementGate(loadCollisionWorld(REAL_DIR), 'campus');
    },
    30_000,
  );

  it('play a scored match to the scoreboard, attacks landing through lag compensation', async () => {
    await scoredMatch();
  }, 45_000);
});

describe('e2e: one person and seven bots over WebSockets at 80 ± 20 ms', () => {
  it.skipIf(!hasReal)(
    'the person sees the bots move and attack, and the match reaches the scoreboard (campus bake)',
    async () => {
      await botRoom(loadCollisionWorld(REAL_DIR));
    },
    60_000,
  );
});

// ---------------------------------------------------------------------------------------------
// M4: a scored match

/** One small open arena, away from the cover, so both players are always in range. */
const pit = makeSyntheticBake({
  arenas: [{ id: 'pit', label: 'Pit', x: -100, z: -100, radius: 25, usable: true }],
});

/** Live at once, no protection, quick respawns, four team eliminations to win. */
const MATCH_RULES = Object.freeze({
  ...createMatchRules(),
  warmup: 0,
  protection: 0,
  respawnDelay: 0.5,
  scoreboard: 10,
  tdmScoreLimit: 4,
  ffaScoreLimit: 4,
});

/** Chest height above the feet, inside the body capsule (0.24 to 1.28 m). */
const AIM_HEIGHT = 0.8;

interface AttackerTally {
  /** Ticks with the attack button held while the target was drawn in play. */
  attackTicks: number;
}

/**
 * Stands still aiming down sights at the other player as this client draws them, and attacks
 * in bursts of four. Aims through the recoil spring and reloads an empty magazine.
 */
function attacker(self: () => NetClient, target: () => number, tally: AttackerTally): InputSampler {
  let n = 0;
  return (cmd) => {
    n++;
    const c = self();
    const p = c.state;
    const w = p.weapon;
    cmd.moveX = 0;
    cmd.moveZ = 0;
    cmd.buttons = Btn.ADS;
    const r = c.remotes[target()];
    if (!r?.visible || !r.inPlay || !p.alive) return;
    const dx = r.x - p.pos.x;
    const dy = r.y + AIM_HEIGHT - (p.pos.y + p.eye);
    const dz = r.z - p.pos.z;
    const spring = c.tuning.weapons.springAim;
    cmd.yaw = wrapAngle(Math.atan2(-dx, -dz) - w.viewYaw * spring);
    cmd.pitch = Math.atan2(dy, Math.hypot(dx, dz)) - w.viewPitch * spring;
    if (w.primaryAmmo === 0) cmd.buttons |= Btn.RELOAD;
    else if (w.ads > 0.99 && n % 32 < 20) {
      cmd.buttons |= Btn.ATTACK;
      tally.attackTicks++;
    }
  };
}

/** Faces the other player and strafes across their aim, 0.75 s each way. */
function dodger(self: () => NetClient, target: () => number): InputSampler {
  let n = 0;
  return (cmd) => {
    n++;
    const c = self();
    cmd.buttons = 0;
    cmd.moveZ = 0;
    cmd.moveX = Math.floor(n / 45) % 2 === 0 ? 1 : -1;
    const r = c.remotes[target()];
    if (!r?.visible) return;
    cmd.yaw = Math.atan2(-(r.x - c.state.pos.x), -(r.z - c.state.pos.z));
    cmd.pitch = 0;
  };
}

async function scoredMatch(): Promise<void> {
  const world = buildCollisionWorld(pit.gz, pit.metaText);
  const ts = await startTestServer(world, { rules: MATCH_RULES, mode: 'tdm' });
  const clients: TestClient[] = [];
  const tally: AttackerTally = { attackTicks: 0 };
  let attacks = 0;
  /** Attacks Anna made while the server already had Boris out of play. */
  let late = 0;
  let hits = 0;
  let damage = 0;
  let annaFeed = 0;
  let borisFeed = 0;
  try {
    let anna: NetClient | null = null;
    let boris: NetClient | null = null;
    const a = connectClient(ts, {
      name: 'Anna',
      seed: 3,
      input: attacker(
        () => anna as NetClient,
        () => boris?.id ?? -1,
        tally,
      ),
      events: {
        predicted(ev) {
          attacks += ev.attackCount;
          // The server runs in this process, so this is its state as Anna attacks.
          if (boris && ts.rooms[0]?.inPlay(boris.id) === false) late += ev.attackCount;
        },
        hit() {
          hits++;
        },
        elimination() {
          annaFeed++;
        },
      },
    });
    anna = a.client;
    clients.push(a);
    const b = connectClient(ts, {
      name: 'Boris',
      seed: 4,
      input: dodger(
        () => boris as NetClient,
        () => anna?.id ?? -1,
      ),
      events: {
        damage() {
          damage++;
        },
        elimination() {
          borisFeed++;
        },
      },
    });
    boris = b.client;
    clients.push(b);
    const both = [a.client, b.client];

    const over = await drive(both, 40_000, {
      until: () => both.every((c) => c.match?.phase === 'scoreboard'),
    });
    // Let the last roster and events arrive.
    await drive(both, 300);

    const annaTeam = a.client.roster.find((r) => r.id === a.client.id)?.team;
    const annaRow = b.client.roster.find((r) => r.id === a.client.id);
    const borisRow = a.client.roster.find((r) => r.id === b.client.id);
    console.log(
      `e2e match: over ${over}, ${JSON.stringify(a.client.match)}; Anna made ${attacks} attacks ` +
        `(${tally.attackTicks} attack ticks, ${late} at Boris out of play on the server), ` +
        `hit ${hits} (${((hits / Math.max(1, attacks)) * 100).toFixed(0)}%), ` +
        `Boris took ${damage} hits; feeds ${annaFeed}/${borisFeed}; ` +
        `rewind ~${a.client.stats.lastRewindMs.toFixed(0)} ms; room ${JSON.stringify(ts.rooms[0]?.stats)}`,
    );
    console.log(`e2e match ${describeClient('Anna', a.client)}`);
    console.log(`e2e match ${describeClient('Boris', b.client)}`);

    expect(over).toBe(true);
    expect(a.closes).toEqual([]);
    expect(b.closes).toEqual([]);
    for (const c of both) {
      expect(c.match).toMatchObject({ phase: 'scoreboard', arena: 'pit', winner: annaTeam });
      expect(c.match?.teamScores[annaTeam as number]).toBe(4);
    }
    expect(annaRow).toMatchObject({ eliminations: 4, timesEliminated: 0 });
    expect(borisRow).toMatchObject({ eliminations: 0, timesEliminated: 4 });
    expect(annaFeed).toBe(4);
    expect(borisFeed).toBe(4);
    expect(damage).toBe(hits);
    // Boris strafes at walking speed while Anna aims at where her client draws him, about
    // 150 ms in his past: only the server's rewind to her view makes most of these land. Hits
    // stop at 16 (four eliminations of four body hits); the misses are the attacks made after
    // each lethal one, before Anna sees it (8 of 24 in practice, 4 to 6 of them at a Boris the
    // server already had out of play).
    expect(hits / attacks).toBeGreaterThan(0.5);
    for (const c of both) expect(c.errors.p99).toBeLessThan(0.25);
  } finally {
    for (const c of clients) c.client.close();
    await ts.stop();
  }
}

// ---------------------------------------------------------------------------------------------
// The usual Quick Play room: one person, topped up with seven bots

/**
 * Live at once, and the first team elimination wins; a short scoreboard. Respawns and protection
 * stay as in play.
 */
const BOT_MATCH_RULES = Object.freeze({
  ...createMatchRules(),
  warmup: 0,
  scoreboard: 3,
  tdmScoreLimit: 1,
});

/**
 * The room seed, which picks the arenas, spawns and bot names. On the campus bake of 2 December
 * 2026 it plays `cary`, then `slayter`, and a bot scores about 9 s in. Over 30 seeds the first
 * score came 6 to 25 s in.
 */
const BOT_ROOM_SEED = 3;

/** Stands still and keeps sending commands, as a person who has just joined. */
const idle: InputSampler = (cmd) => {
  cmd.moveX = 0;
  cmd.moveZ = 0;
  cmd.buttons = 0;
};

/** How far the server moved the player in `slot` while in play, summed frame to frame. */
function pathTrue(room: Room, slot: number) {
  let last: { x: number; z: number } | null = null;
  let metres = 0;
  return {
    sample(): void {
      const p = room.player(slot);
      if (!p || !room.inPlay(slot)) {
        last = null;
        return;
      }
      if (last !== null) metres += Math.hypot(p.pos.x - last.x, p.pos.z - last.z);
      last = { x: p.pos.x, z: p.pos.z };
    },
    get metres() {
      return metres;
    },
  };
}

function totalMetres(paths: readonly { readonly metres: number }[]): number {
  return paths.reduce((sum, p) => sum + p.metres, 0);
}

/** Distance between how `viewer` draws the player in `slot` and where the server has them. */
function serverGap(viewer: NetClient, room: Room, slot: number): number {
  const r = viewer.remotes[slot];
  const p = room.player(slot);
  if (!r?.visible || !p) return Infinity;
  return Math.hypot(r.x - p.pos.x, r.y - p.pos.y, r.z - p.pos.z);
}

async function botRoom(world: LoadedWorld): Promise<void> {
  const ts = await startTestServer(
    world,
    { fillBots, rules: BOT_MATCH_RULES, mode: 'tdm' },
    { BOT_FILL: '8' },
    { seed: BOT_ROOM_SEED },
  );
  const clients: TestClient[] = [];
  /** Anna's event feed, as [actor, target] slots. */
  const feed: [number, number][] = [];
  /** Who hit Anna, a slot per hit. */
  const hitsTaken: number[] = [];
  try {
    const a = connectClient(ts, {
      name: 'Anna',
      seed: 5,
      input: idle,
      events: {
        elimination(ev) {
          feed.push([ev.actor, ev.target]);
        },
        damage(ev) {
          hitsTaken.push(ev.actor);
        },
      },
    });
    clients.push(a);
    const anna = a.client;
    const joined = await drive([anna], 5000, {
      until: () =>
        anna.phase === 'joined' && anna.ready && anna.match !== null && anna.roster.length === 8,
    });
    expect(joined).toBe(true);
    expect(ts.rooms).toHaveLength(1);
    const room = ts.rooms[0] as Room;
    expect(room.humanCount()).toBe(1);
    expect(room.botCount()).toBe(7);

    // The roster: Anna and seven bots with distinct hall names, four a side.
    const bots = anna.roster.filter((r) => r.bot);
    expect(anna.roster.find((r) => !r.bot)).toMatchObject({ id: anna.id, name: 'Anna' });
    expect(bots).toHaveLength(7);
    expect(new Set(bots.map((r) => r.name)).size).toBe(7);
    for (const r of bots) {
      expect(BOT_NAMES).toContain(r.name);
      expect(room.isBot(r.id)).toBe(true);
    }
    expect(anna.roster.filter((r) => r.team === 0)).toHaveLength(4);
    expect(anna.roster.filter((r) => r.team === 1)).toHaveLength(4);
    const botIds = bots.map((r) => r.id);
    const isBot = (slot: number) => botIds.includes(slot);

    // Live until a team scores the one elimination that wins.
    const firstArena = anna.match?.arena;
    const seen = botIds.map((id) => pathSeen(anna, () => id));
    const walked = botIds.map((id) => pathTrue(room, id));
    let drawnAttacks = 0;
    const liveFrom = performance.now();
    const scored = await drive([anna], 40_000, {
      each: () => {
        for (const p of seen) p.sample();
        for (const p of walked) p.sample();
        for (const id of botIds) drawnAttacks += anna.remotes[id]?.attacks ?? 0;
      },
      until: () => anna.match?.phase === 'scoreboard',
    });
    const liveMs = performance.now() - liveFrom;
    const scoreboard = structuredClone(anna.match);

    // A second into the scoreboard the bots stand still: Anna draws each where the server has it.
    await drive([anna], 1000);
    let gap = 0;
    for (const id of botIds) if (room.inPlay(id)) gap = Math.max(gap, serverGap(anna, room, id));

    // The next arena: everyone respawns there, and the bots set off again.
    const nextLive = await drive([anna], (BOT_MATCH_RULES.scoreboard + 2) * 1000, {
      until: () => anna.match?.phase === 'live' && anna.match.arena !== firstArena,
    });
    const seenNext = botIds.map((id) => pathSeen(anna, () => id));
    await drive([anna], 4000, {
      each: () => {
        for (const p of seenNext) p.sample();
      },
    });
    const arena = world.level.arenas.find((x) => x.id === anna.match?.arena);
    const fromCentre = arena
      ? Math.hypot(anna.state.pos.x - arena.x, anna.state.pos.z - arena.z)
      : Infinity;

    const names = new Map(anna.roster.map((r) => [r.id, r.name]));
    const who = (slot: number) => names.get(slot) ?? 'nobody';
    const winner = scoreboard?.winner ?? -1;
    const metres = (paths: readonly { readonly metres: number }[]) =>
      paths.map((p) => p.metres.toFixed(0)).join('/');
    console.log(
      `e2e bots: seed ${BOT_ROOM_SEED}, ${firstArena} then ${anna.match?.arena}; scoreboard ` +
        `${(liveMs / 1000).toFixed(1)} s in, team ${winner} won; feed ` +
        `${feed.map(([actor, target]) => `${who(actor)} > ${who(target)}`).join(', ')}; ` +
        `Anna took ${hitsTaken.length} hits; ${drawnAttacks} bot attacks drawn; bots seen moving ` +
        `${totalMetres(seen).toFixed(0)} m of ${totalMetres(walked).toFixed(0)} m ` +
        `(${metres(seen)}), then ${metres(seenNext)} m in 4 s in the next arena; scoreboard ` +
        `gap ${(gap * 100).toFixed(1)} cm; Anna respawned ${fromCentre.toFixed(0)} m from the ` +
        `centre (radius ${arena?.radius}); ${a.snapshots.count} snapshots, mean ` +
        `${(a.snapshots.total / Math.max(1, a.snapshots.count)).toFixed(0)} B, max ` +
        `${a.snapshots.max} B; room ${JSON.stringify(room.stats)}`,
    );
    console.log(`e2e bots ${describeClient('Anna', anna)}`);

    // A bot scored the elimination that ended the match.
    expect(scored).toBe(true);
    expect(scoreboard).toMatchObject({
      mode: 'tdm',
      phase: 'scoreboard',
      arena: firstArena,
      scoreLimit: 1,
    });
    expect([0, 1]).toContain(winner);
    expect(scoreboard?.teamScores[winner]).toBe(1);
    expect(feed.some(([actor]) => isBot(actor))).toBe(true);
    // Anna saw the bots attack, and saw them move about as far as they did.
    expect(drawnAttacks).toBeGreaterThan(0);
    expect(seen.filter((p) => p.metres > 3).length).toBeGreaterThanOrEqual(5);
    expect(totalMetres(seen)).toBeGreaterThan(totalMetres(walked) * 0.8);
    expect(gap).toBeLessThan(0.1);
    // Then the next arena: Anna in it, the bots moving again.
    expect(nextLive).toBe(true);
    expect(fromCentre).toBeLessThan(arena?.radius ?? 0);
    expect(seenNext.filter((p) => p.metres > 3).length).toBeGreaterThanOrEqual(5);
    // Small snapshots; no closes, bot errors or dropped commands.
    expect(a.snapshots.count).toBeGreaterThan(300);
    expect(a.snapshots.max).toBeLessThan(400);
    expect(a.closes).toEqual([]);
    expect(room.stats.botErrors).toBe(0);
    expect(room.stats.commandsDropped).toBe(0);
    expect(anna.errors.p99).toBeLessThan(0.25);
  } finally {
    for (const c of clients) c.client.close();
    await ts.stop();
  }
}
