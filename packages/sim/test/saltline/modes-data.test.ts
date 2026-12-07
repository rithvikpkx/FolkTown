/**
 * CPU acceptance tests for the data-driven 7-mode registry and 11-arena definitions:
 * `V-MODE-001`, `V-MODE-002`, `V-MODE-003`, `V-MODE-004`, `V-EXP-002`, `V-EXP-005`, `V-EXP-015`.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { navWalkable } from '../../src/saltline/bake.ts';
import {
  Btn,
  type Command,
  clearMatchEvents,
  createCommand,
  createHitPose,
  createHitscanResult,
  createMatch,
  createMoveResult,
  createPlayerState,
  createStepEvents,
  DEFAULT_TUNING,
  EliminationCause,
  fillHitPoseFromPlayer,
  HitscanKind,
  HitZone,
  joinMatch,
  loadBake,
  MatchEventType,
  matchDamage,
  type PlayerState,
  Rng,
  resolveAttack,
  stepMatch,
  stepPlayer,
  stepWeapon,
  TICK_RATE,
  World,
} from '../../src/saltline/index.ts';
import {
  ARENA_IDS,
  ARENAS_LIST,
  arenaBoundaryForPlayers,
  arenaRadiusForPlayers,
  buildMatchRulesFromMode,
  getArenaDef,
  getModeDef,
  MODE_IDS,
  MODES_LIST,
  MODES_REGISTRY_DATA,
  parseModesRegistry,
  stepArenaBoundary,
  toMatchArenas,
} from '../../src/saltline/modes-data.ts';

const ROOT = join(import.meta.dirname, '..', '..', '..', '..');
const MODES_JSON_PATH = join(ROOT, 'data', 'modes.json');
const NAMES_JSON_PATH = join(ROOT, 'data', 'names.json');
const DENYLIST_PATH = join(ROOT, 'tools', 'denylist-names.txt');
const CAMPUS_BAKE_PATH = join(
  ROOT,
  'packages',
  'saltline',
  'public',
  'campus',
  'hifi',
  'collision.bin.gz',
);

describe('V-MODE-001, V-EXP-002, V-EXP-005, V-EXP-015 · 7-mode registry and civilian/weapon rules', () => {
  it('matches data/modes.json bit for bit and lists the exact 7 mode ids on one campus world', () => {
    const rawText = readFileSync(MODES_JSON_PATH, 'utf8');
    const parsedFromDisk = parseModesRegistry(rawText);
    expect(parsedFromDisk).toEqual(MODES_REGISTRY_DATA);

    expect(MODE_IDS).toEqual(['ffa', 'tdm', 'snd', 'br', 'last-stand', 'free-roam', 'sandbox']);
    expect(MODES_LIST.map((m) => m.id)).toEqual(MODE_IDS);
    expect(Object.keys(parsedFromDisk.modes)).toEqual(MODE_IDS);

    for (const mode of MODES_LIST) {
      expect(mode.worldId, `${mode.id} worldId`).toBe('hifi-campus');
      expect(mode.titleScreenEntry, `${mode.id} titleScreenEntry`).toBe(true);
      expect(mode.maxHumans).toBe(16);
      expect(getModeDef(mode.id)).toEqual(mode);
    }
    expect(getModeDef('unknown-mode')).toBeNull();
  });

  it('enforces strict Free Roam vs combat-mode separation (civilians only in weapon-free Free Roam)', () => {
    const freeRoam = getModeDef('free-roam');
    const sandbox = getModeDef('sandbox');
    expect(freeRoam).toBeTruthy();
    expect(sandbox).toBeTruthy();
    if (!freeRoam || !sandbox) return;

    // Free Roam: peaceful living campus, zero weapons, zero combat bots, non-combat quests only.
    expect(freeRoam.civilians).toBe(true);
    expect(freeRoam.civilianTraffic).toBe(true);
    expect(freeRoam.weapons).toBe('none');
    expect(freeRoam.allowWeapons).toBe(false);
    expect(freeRoam.nonCombatQuests).toBe(true);
    expect(freeRoam.combatQuests).toBe(false);
    expect(freeRoam.hasPhases).toBe(false);
    expect(freeRoam.usesArenas).toBe(false);
    expect(freeRoam.defaultOnlineBots).toBe(0);
    expect(freeRoam.maxSpBots).toBe(0);
    expect(freeRoam.destruction).toBe(false);

    // Sandbox: open-world combat playground, all weapons unlimited, God mode, spawn menu, combat quests, zero civilians.
    expect(sandbox.civilians).toBe(false);
    expect(sandbox.civilianTraffic).toBe(false);
    expect(sandbox.weapons).toBe('all_unlimited');
    expect(sandbox.allowWeapons).toBe(true);
    expect(sandbox.godModeAvailable).toBe(true);
    expect(sandbox.spawnMenuAvailable).toBe(true);
    expect(sandbox.combatQuests).toBe(true);
    expect(sandbox.nonCombatQuests).toBe(false);
    expect(sandbox.hasPhases).toBe(false);
    expect(sandbox.usesArenas).toBe(false);
    expect(sandbox.maxSpBots).toBe(128);

    // All 6 combat modes have zero civilians and zero civilian traffic.
    const combatIds = ['ffa', 'tdm', 'snd', 'br', 'last-stand', 'sandbox'] as const;
    for (const id of combatIds) {
      const m = getModeDef(id);
      expect(m?.civilians, `${id}.civilians`).toBe(false);
      expect(m?.civilianTraffic, `${id}.civilianTraffic`).toBe(false);
      expect(m?.allowWeapons, `${id}.allowWeapons`).toBe(true);
    }

    // All 5 match modes run 15 s warmup -> live -> 10 s scoreboard (`V-MODE-003`).
    const matchIds = ['ffa', 'tdm', 'snd', 'br', 'last-stand'] as const;
    for (const id of matchIds) {
      const m = getModeDef(id);
      expect(m?.category, `${id}.category`).toBe('match');
      expect(m?.hasPhases, `${id}.hasPhases`).toBe(true);
      expect(m?.warmupSec, `${id}.warmupSec`).toBe(15);
      expect(m?.scoreboardSec, `${id}.scoreboardSec`).toBe(10);
    }

    // Verify S&D round rules (`V-MODE-014`) and BR 900 s ring schedule (`V-MODE-023`).
    const snd = getModeDef('snd');
    expect(snd?.roundRules?.roundsToWin).toBe(6);
    expect(snd?.roundRules?.swapSidesAfterRound).toBe(5);
    expect(snd?.regen).toBe(false);
    expect(snd?.respawn).toBe(false);

    const br = getModeDef('br');
    expect(br?.regen).toBe(false);
    expect(br?.respawn).toBe(false);
    const totalBrRingSec =
      br?.battleRoyale?.ringPhases.reduce((sum, p) => sum + p.waitSec + p.shrinkSec, 0) ?? 0;
    expect(totalBrRingSec).toBe(900);
  });
});

describe('V-MODE-002 · Mode definitions are data', () => {
  it('ends a bot-only FFA match at 20 eliminations when FFA scoreLimit is changed to 20 in mode data with no code edit', () => {
    // Load `data/modes.json` and modify ONLY `modes.ffa.scoreLimit = 20` in the JSON data.
    const rawRegistry = JSON.parse(readFileSync(MODES_JSON_PATH, 'utf8')) as {
      modes: { ffa: { scoreLimit: number } };
    };
    expect(rawRegistry.modes.ffa.scoreLimit).toBe(30);
    rawRegistry.modes.ffa.scoreLimit = 20;

    const customRegistry = parseModesRegistry(JSON.stringify(rawRegistry));
    const rules = buildMatchRulesFromMode(
      'ffa',
      { warmup: 0, respawnDelay: 0.2, protection: 0 },
      customRegistry,
    );
    expect(rules.ffaScoreLimit).toBe(20);

    const SEATS = 6;
    const world = new World({
      bounds: { min: { x: -160, y: 0, z: -160 }, max: { x: 160, y: 60, z: 160 } },
      groundY: 0,
      seaY: -50,
      quayX: 1e6,
    });
    const arenas = toMatchArenas(['belltower'], SEATS, customRegistry);
    // Re-center arena at origin on the synthetic flat world so all spawns lie inside bounds.
    const match = createMatch({
      mode: 'ffa',
      seed: 0x2026_0020,
      tick: 0,
      seats: SEATS,
      arenas: [{ id: arenas[0]?.id ?? 'belltower', x: 0, z: 0, radius: arenas[0]?.radius ?? 80 }],
      rules,
    });

    const players: PlayerState[] = [];
    const cmds: Command[] = [];
    const evs = Array.from({ length: SEATS }, () => createStepEvents());
    const rngs = Array.from({ length: SEATS }, () => new Rng());
    const poses = Array.from({ length: SEATS }, (_, i) => createHitPose(i));
    const hitOut = createHitscanResult();

    for (let i = 0; i < SEATS; i++) {
      players.push(createPlayerState(DEFAULT_TUNING));
      cmds.push(createCommand());
      joinMatch(match, i);
    }
    stepMatch(match, 0, world, players, evs, DEFAULT_TUNING);
    clearMatchEvents(match);
    expect(match.phase).toBe('live');
    expect(match.scoreLimit).toBe(20);

    let endTick = -1;
    for (let tick = 1; tick <= 6000; tick++) {
      // Simple deterministic bot AI: each living bot aims at the nearest living unprotected opponent and fires.
      for (let i = 0; i < SEATS; i++) {
        const me = players[i];
        const cmd = cmds[i];
        const ev = evs[i];
        const rng = rngs[i];
        if (!me || !cmd || !ev || !rng) continue;
        cmd.seq = tick & 0xffff;
        cmd.buttons = 0;
        cmd.moveX = 0;
        cmd.moveZ = 0;

        if (me.alive) {
          let bestDist = Number.POSITIVE_INFINITY;
          let targetPlayer: PlayerState | null = null;
          for (let j = 0; j < SEATS; j++) {
            if (j === i) continue;
            const other = players[j];
            if (!other?.alive || other.invulnerable) continue;
            const d = Math.hypot(other.pos.x - me.pos.x, other.pos.z - me.pos.z);
            if (d < bestDist) {
              bestDist = d;
              targetPlayer = other;
            }
          }
          if (targetPlayer) {
            const dx = targetPlayer.pos.x - me.pos.x;
            const dz = targetPlayer.pos.z - me.pos.z;
            const dy = targetPlayer.pos.y + targetPlayer.eye * 0.75 - (me.pos.y + me.eye);
            const horiz = Math.max(1e-6, Math.hypot(dx, dz));
            cmd.yaw = Math.atan2(-dx, -dz) - me.weapon.viewYaw;
            cmd.pitch = Math.atan2(dy, horiz) - me.weapon.viewPitch;
            if (
              me.weapon.primaryAmmo === 0 &&
              me.weapon.primaryReserve === 0 &&
              me.weapon.slot === 0
            ) {
              cmd.buttons = Btn.SLOT2;
            } else if (
              (me.weapon.slot === 0 && me.weapon.primaryAmmo === 0) ||
              (me.weapon.slot === 1 && me.weapon.sidearmAmmo === 0)
            ) {
              cmd.buttons = Btn.RELOAD;
            } else if (me.weapon.slot === 1) {
              cmd.buttons = Btn.ADS | (tick % 10 === 0 ? Btn.ATTACK : 0);
            } else {
              cmd.buttons = Btn.ADS | Btn.ATTACK;
            }
          }
        }
        rng.seed(0x2026_0020, i, cmd.seq);
        stepPlayer(world, me, cmd, DEFAULT_TUNING, ev);
        stepWeapon(me, cmd, DEFAULT_TUNING, rng, ev);
      }

      for (let i = 0; i < SEATS; i++) {
        const p = players[i];
        const pose = poses[i];
        if (p && pose) fillHitPoseFromPlayer(p, pose, DEFAULT_TUNING.move, i, -1);
      }

      for (let i = 0; i < SEATS; i++) {
        const ev = evs[i];
        if (!ev) continue;
        for (let a = 0; a < ev.attackCount; a++) {
          const atk = ev.attacks[a];
          if (!atk) continue;
          const kind = resolveAttack(world, atk, DEFAULT_TUNING.weapons, poses, i, -1, hitOut);
          if (kind === HitscanKind.PLAYER && hitOut.target >= 0) {
            matchDamage(
              match,
              players,
              hitOut.target,
              i,
              hitOut.damage,
              atk.weapon,
              hitOut.zone === HitZone.HEAD,
            );
          }
        }
      }

      stepMatch(match, tick, world, players, evs, DEFAULT_TUNING);
      clearMatchEvents(match);

      if (match.phase === 'scoreboard') {
        endTick = tick;
        break;
      }
    }

    expect(endTick).toBeGreaterThan(0);
    expect(match.phase).toBe('scoreboard');
    expect(match.winner).toBeGreaterThanOrEqual(0);
    const winningSeat = match.seats[match.winner];
    expect(winningSeat?.eliminations).toBe(20);
    for (const s of match.seats) {
      expect(s.eliminations).toBeLessThanOrEqual(20);
    }
  });
});

describe('V-MODE-004 · 11 arenas, stand-in names, walkable spawns/ammo, and 5 s boundary death', () => {
  it('defines all 11 arenas with valid stand-in labels from data/names.json and zero denylisted Purdue names', () => {
    expect(ARENA_IDS).toEqual([
      'belltower',
      'union',
      'founders',
      'lawson',
      'honors',
      'krach',
      'stadium',
      'cary',
      'slayter',
      'statue',
      'third-west',
    ]);
    expect(ARENAS_LIST.map((a) => a.id)).toEqual(ARENA_IDS);

    const namesDoc = JSON.parse(readFileSync(NAMES_JSON_PATH, 'utf8')) as {
      entries: { real: string; folk: string }[];
    };
    const folkSet = new Set(namesDoc.entries.map((e) => e.folk));

    const denylistTerms = readFileSync(DENYLIST_PATH, 'utf8')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && !l.startsWith('#'));
    const modesRawLower = readFileSync(MODES_JSON_PATH, 'utf8').toLowerCase();
    for (const banned of denylistTerms) {
      expect(modesRawLower, `banned term "${banned}"`).not.toContain(banned.toLowerCase());
    }

    for (const arena of ARENAS_LIST) {
      expect(arena.folkNames.length, `${arena.id} folkNames`).toBeGreaterThan(0);
      for (const folk of arena.folkNames) {
        expect(folkSet.has(folk), `${arena.id} folk "${folk}" in data/names.json`).toBe(true);
      }
      expect(arena.label).toContain(arena.folkNames[0] ?? '');
      expect(getArenaDef(arena.id)).toEqual(arena);
    }
    expect(getArenaDef('nonexistent-arena')).toBeNull();
  });

  it('provides >= 40 walkable spawns, >= 4 walkable ammo boxes, and closed boundaries at 80, 110 and 140 m on the campus bake', () => {
    expect(arenaRadiusForPlayers(1)).toBe(80);
    expect(arenaRadiusForPlayers(6)).toBe(80);
    expect(arenaRadiusForPlayers(7)).toBe(110);
    expect(arenaRadiusForPlayers(12)).toBe(110);
    expect(arenaRadiusForPlayers(13)).toBe(140);
    expect(arenaRadiusForPlayers(16)).toBe(140);

    const rawBake = gunzipSync(readFileSync(CAMPUS_BAKE_PATH));
    const campusWorld = loadBake(rawBake);
    const nav = campusWorld.level?.nav;
    expect(nav).toBeTruthy();
    if (!nav) return;
    const moveOut = createMoveResult();

    for (const arena of ARENAS_LIST) {
      expect(arena.spawns.length, `${arena.id} spawns >= 40`).toBeGreaterThanOrEqual(40);
      expect(arena.ammoBoxes.length, `${arena.id} ammoBoxes >= 4`).toBeGreaterThanOrEqual(4);
      expect(arena.edgeCountdownSec).toBe(5);

      // Closed boundaries at all three player-count tiers (`80 / 110 / 140 m`).
      const bSmall = arenaBoundaryForPlayers(arena, 4);
      const bMedium = arenaBoundaryForPlayers(arena, 10);
      const bLarge = arenaBoundaryForPlayers(arena, 16);
      expect([bSmall.radius, bMedium.radius, bLarge.radius]).toEqual([80, 110, 140]);
      for (const b of [bSmall, bMedium, bLarge]) {
        expect(b.closed).toBe(true);
        expect(b.circumference).toBeCloseTo(2 * Math.PI * b.radius, 9);
      }

      // Every spawn point lies inside all three radii (`<= 80 m`), is nav-walkable, and fits a
      // standing player capsule on the campus collision bake.
      for (let i = 0; i < arena.spawns.length; i++) {
        const sp = arena.spawns[i];
        if (!sp) continue;
        const dist = Math.hypot(sp.x - arena.x, sp.z - arena.z);
        expect(dist, `${arena.id} spawn[${i}] <= 80 m`).toBeLessThanOrEqual(80);
        expect(navWalkable(nav, sp.x, sp.z), `${arena.id} spawn[${i}] walkable`).toBe(true);
        const y = campusWorld.terrain ? campusWorld.terrain.heightAt(sp.x, sp.z) : 0;
        const pos = { x: sp.x, y, z: sp.z };
        const vel = { x: 0, y: 0, z: 0 };
        campusWorld.moveCapsule(pos, vel, 0, 0.32, 1.8, false, moveOut);
        expect(Math.hypot(pos.x - sp.x, pos.z - sp.z)).toBeLessThanOrEqual(0.02);
      }

      // Every ammo box lies inside all three radii (`<= 80 m`) and is nav-walkable.
      for (let i = 0; i < arena.ammoBoxes.length; i++) {
        const box = arena.ammoBoxes[i];
        if (!box) continue;
        const dist = Math.hypot(box.x - arena.x, box.z - arena.z);
        expect(dist, `${arena.id} ammo[${i}] <= 80 m`).toBeLessThanOrEqual(80);
        expect(navWalkable(nav, box.x, box.z), `${arena.id} ammo[${i}] walkable`).toBe(true);
      }
    }
  });

  it('eliminates a player standing 1 m outside the arena boundary after 5.0 s unless they return inside', () => {
    // 1. Direct `stepArenaBoundary` helper check at 80, 110, and 140 m.
    for (const radius of [80, 110, 140] as const) {
      let outsideTicks = 0;
      for (let tick = 1; tick <= 5 * TICK_RATE; tick++) {
        const res = stepArenaBoundary(radius + 1, radius, outsideTicks, 5);
        outsideTicks = res.outsideTicks;
        if (tick < 5 * TICK_RATE) {
          expect(res.eliminated).toBe(false);
          expect(res.outside).toBe(true);
        } else {
          expect(res.eliminated).toBe(true);
          expect(res.remainingSec).toBe(0);
        }
      }
      // Returning inside resets countdown to 0.
      const backInside = stepArenaBoundary(radius - 0.5, radius, 250, 5);
      expect(backInside).toEqual({
        outside: false,
        outsideTicks: 0,
        remainingSec: 5,
        eliminated: false,
      });
    }

    // 2. Full `MatchState` (`stepMatch`) verification: player 0 stands 1 m outside `80 m` boundary,
    // player 1 steps 1 m outside for 4.5 s then returns inside.
    const world = new World({
      bounds: { min: { x: -200, y: 0, z: -200 }, max: { x: 200, y: 60, z: 200 } },
      groundY: 0,
      seaY: -50,
      quayX: 1e6,
    });
    const rules = buildMatchRulesFromMode('ffa', { warmup: 0 });
    const match = createMatch({
      mode: 'ffa',
      seed: 99,
      tick: 0,
      seats: 2,
      arenas: [{ id: 'belltower', x: 0, z: 0, radius: 80 }],
      rules,
    });
    const pOut = createPlayerState(DEFAULT_TUNING);
    const pReturn = createPlayerState(DEFAULT_TUNING);
    const players = [pOut, pReturn];
    const events = [createStepEvents(), createStepEvents()];
    joinMatch(match, 0);
    joinMatch(match, 1);
    stepMatch(match, 0, world, players, events, DEFAULT_TUNING);
    clearMatchEvents(match);

    // Move both players 1 m outside the 80 m boundary (`x = 81, z = 0`) on tick 1.
    pOut.pos.x = 81;
    pOut.pos.z = 0;
    pReturn.pos.x = 81;
    pReturn.pos.z = 0;

    // Tick 1 starts the 5.0 s (`300`-tick) `ARENA_EDGE` countdown (`edgeTick = 1 + 300 = 301`).
    stepMatch(match, 1, world, players, events, DEFAULT_TUNING);
    clearMatchEvents(match);
    expect(pOut.alive).toBe(true);
    expect(pReturn.alive).toBe(true);

    for (let tick = 2; tick <= 300; tick++) {
      // At 4.5 s (`tick = 271`), player 1 steps back inside (`x = 79 m <= 80 m`).
      if (tick === 271) pReturn.pos.x = 79;
      stepMatch(match, tick, world, players, events, DEFAULT_TUNING);
      clearMatchEvents(match);
      expect(pOut.alive).toBe(true);
      expect(pReturn.alive).toBe(true);
    }

    // At exactly 5.0 s (`tick = 301`, 300 ticks after crossing out on tick 1), player 0 dies to
    // `ARENA_EDGE`, while player 1 (who returned inside) stays alive!
    stepMatch(match, 301, world, players, events, DEFAULT_TUNING);
    let sawEdgeElim = false;
    for (let i = 0; i < match.eventCount; i++) {
      const ev = match.events[i];
      if (
        ev &&
        ev.type === MatchEventType.ELIMINATION &&
        ev.target === 0 &&
        ev.cause === EliminationCause.ARENA_EDGE
      ) {
        sawEdgeElim = true;
      }
    }
    clearMatchEvents(match);
    expect(sawEdgeElim).toBe(true);
    expect(pOut.alive).toBe(false);
    expect(pReturn.alive).toBe(true);
  });
});
