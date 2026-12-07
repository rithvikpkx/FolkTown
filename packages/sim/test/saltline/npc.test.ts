import { describe, expect, it } from 'vitest';
import {
  canNpcTakeDamage,
  createHeadlessNpcSession,
  hashHeadlessNpcState,
  isNpcAllowedInMode,
  NPC_GAME_MODES,
  NPC_ROSTER,
  NPC_ROSTER_LIST,
  NPC_TIER_FULL_RADIUS_M,
  NPC_TIER_REDUCED_RADIUS_M,
  NPC_TYPES,
  runHeadlessFfa128,
  selectNpcSimTier,
  stepHeadlessNpcSession,
} from '../../src/saltline/npc.ts';

describe('V-NPC-001 unified 16-type NPC data roster', () => {
  it('enumerates all 16 canonical NPC types in exact order with complete data entries', () => {
    expect(NPC_TYPES).toEqual([
      'bot',
      'student',
      'staff',
      'vendor',
      'crowd',
      'campus-defence',
      'ironvale',
      'target',
      'bodyguard',
      'quest-giver',
      'lab-robot',
      'moonship',
      'drone',
      'driver',
      'pilot',
      'wildlife',
    ]);
    expect(NPC_ROSTER_LIST).toHaveLength(16);

    const validDamageRules = new Set([
      'combat',
      'invulnerable_bollard',
      'civilian_push_only',
      'destructible_machine',
      'wildlife_flee',
    ]);
    const validBehaviours = new Set([
      'combat_bot',
      'campus_schedule',
      'vendor_stall',
      'crowd_mingle',
      'campus_patrol',
      'tactical_squad',
      'vip_evade',
      'vip_escort',
      'quest_station',
      'lab_patrol',
      'delivery_rover',
      'aerial_recon',
      'road_driver',
      'air_traffic',
      'campus_wildlife',
    ]);
    const validTiers = new Set(['full', 'reduced', 'abstract']);
    const validModes = new Set<string>(NPC_GAME_MODES);

    for (let i = 0; i < NPC_TYPES.length; i++) {
      const id = NPC_TYPES[i];
      expect(id).toBeDefined();
      if (!id) continue;
      const entry = NPC_ROSTER[id];
      expect(entry.id).toBe(id);
      expect(entry.index).toBe(i);

      // Non-empty model list & complete 4-clip animation set
      expect(entry.models.length, `${id} models`).toBeGreaterThan(0);
      for (const m of entry.models) {
        expect(m.trim().length, `${id} model id`).toBeGreaterThan(0);
      }
      expect(entry.animations.idle.length, `${id} idle`).toBeGreaterThan(0);
      expect(entry.animations.move.length, `${id} move`).toBeGreaterThan(0);
      expect(entry.animations.action.length, `${id} action`).toBeGreaterThan(0);
      expect(entry.animations.react.length, `${id} react`).toBeGreaterThan(0);

      // Perception bounds
      expect(entry.perception.sightRangeM, `${id} sightRangeM`).toBeGreaterThan(0);
      expect(entry.perception.sightFovDeg, `${id} sightFovDeg`).toBeGreaterThan(0);
      expect(entry.perception.hearingRangeM, `${id} hearingRangeM`).toBeGreaterThan(0);

      // Damage rule, behaviour tree, simulation tier, and allowed modes
      expect(validDamageRules.has(entry.damageRule), `${id} damageRule`).toBe(true);
      expect(validBehaviours.has(entry.behaviour), `${id} behaviour`).toBe(true);
      expect(validTiers.has(entry.tier), `${id} tier`).toBe(true);
      expect(entry.tierThresholds).toEqual({
        fullRadiusM: NPC_TIER_FULL_RADIUS_M,
        reducedRadiusM: NPC_TIER_REDUCED_RADIUS_M,
      });
      expect(entry.allowedModes.length, `${id} allowedModes`).toBeGreaterThan(0);
      for (const mode of entry.allowedModes) {
        expect(validModes.has(mode)).toBe(true);
      }
    }
  });

  it('enforces civilian Free Roam spawn exclusivity, damage matrix, and distance tiers', () => {
    for (const civ of ['student', 'staff', 'vendor', 'crowd', 'driver', 'pilot'] as const) {
      expect(isNpcAllowedInMode(civ, 'free_roam')).toBe(true);
      expect(isNpcAllowedInMode(civ, 'ffa')).toBe(false);
      expect(isNpcAllowedInMode(civ, 'sandbox')).toBe(false);
      expect(canNpcTakeDamage(civ, 'free_roam')).toBe(false);
    }

    for (const invuln of ['campus-defence', 'quest-giver', 'wildlife'] as const) {
      for (const mode of NPC_GAME_MODES) {
        expect(canNpcTakeDamage(invuln, mode), `${invuln} in ${mode}`).toBe(false);
      }
    }

    for (const combatant of [
      'bot',
      'ironvale',
      'target',
      'bodyguard',
      'lab-robot',
      'moonship',
      'drone',
    ] as const) {
      expect(canNpcTakeDamage(combatant, 'free_roam')).toBe(false);
      expect(canNpcTakeDamage(combatant, 'sandbox')).toBe(true);
    }

    expect(selectNpcSimTier('student', 40)).toBe('full');
    expect(selectNpcSimTier('student', 80)).toBe('full');
    expect(selectNpcSimTier('student', 81)).toBe('reduced');
    expect(selectNpcSimTier('student', 300)).toBe('reduced');
    expect(selectNpcSimTier('student', 301)).toBe('abstract');
    expect(selectNpcSimTier('student', 500, true)).toBe('full');

    expect(() =>
      createHeadlessNpcSession({
        seed: 1,
        mode: 'ffa',
        spawns: [{ type: 'student', count: 4 }],
      }),
    ).toThrow(RangeError);
  });
});

describe('V-NPC-007 deterministic 10-minute headless Sandbox, Free Roam & 128-Bot FFA', () => {
  it('reproduces identical state hashes every 600 ticks across two 10-minute 32-Bot Sandbox runs', () => {
    const runA = createHeadlessNpcSession({
      seed: 0x5a4d_b032,
      mode: 'sandbox',
      spawns: [{ type: 'bot', count: 32 }],
      observerProbesXZ: [0, 0],
    });
    const runB = createHeadlessNpcSession({
      seed: 0x5a4d_b032,
      mode: 'sandbox',
      spawns: [{ type: 'bot', count: 32 }],
      observerProbesXZ: [0, 0],
    });
    const runDifferentSeed = createHeadlessNpcSession({
      seed: 0x5a4d_b033,
      mode: 'sandbox',
      spawns: [{ type: 'bot', count: 32 }],
      observerProbesXZ: [0, 0],
    });

    let divergedCount = 0;
    // 60 checkpoints * 600 ticks = 36,000 ticks (10 minutes at 60 Hz).
    for (let cp = 1; cp <= 60; cp++) {
      stepHeadlessNpcSession(runA, 600);
      stepHeadlessNpcSession(runB, 600);
      stepHeadlessNpcSession(runDifferentSeed, 600);

      const hashA = hashHeadlessNpcState(runA);
      const hashB = hashHeadlessNpcState(runB);
      const hashDiff = hashHeadlessNpcState(runDifferentSeed);

      expect(hashA, `sandbox checkpoint ${cp}`).toBe(hashB);
      if (hashA !== hashDiff) divergedCount++;
    }

    expect(runA.tick).toBe(36_000);
    expect(divergedCount).toBe(60);

    let totalEliminations = 0;
    for (let i = 0; i < runA.count; i++) totalEliminations += runA.kills[i] ?? 0;
    expect(totalEliminations).toBeGreaterThan(20);
  });

  it('reproduces identical state hashes every 600 ticks across two 10-minute Free Roam Full campus-life runs', () => {
    const roamA = createHeadlessNpcSession({
      seed: 0xf2ee_2026,
      mode: 'free_roam',
      observerProbesXZ: [25, -40, 180, 250],
    });
    const roamB = createHeadlessNpcSession({
      seed: 0xf2ee_2026,
      mode: 'free_roam',
      observerProbesXZ: [25, -40, 180, 250],
    });
    const roamDiff = createHeadlessNpcSession({
      seed: 0xf2ee_9999,
      mode: 'free_roam',
      observerProbesXZ: [25, -40, 180, 250],
    });

    expect(roamA.count).toBeGreaterThanOrEqual(60);

    let divergedCount = 0;
    for (let cp = 1; cp <= 60; cp++) {
      stepHeadlessNpcSession(roamA, 600);
      stepHeadlessNpcSession(roamB, 600);
      stepHeadlessNpcSession(roamDiff, 600);

      const hashA = hashHeadlessNpcState(roamA);
      const hashB = hashHeadlessNpcState(roamB);
      const hashDiff = hashHeadlessNpcState(roamDiff);

      expect(hashA, `free_roam checkpoint ${cp}`).toBe(hashB);
      if (hashA !== hashDiff) divergedCount++;
    }

    expect(roamA.tick).toBe(36_000);
    expect(divergedCount).toBe(60);

    // In Free Roam zero NPCs ever lose health or die.
    for (let i = 0; i < roamA.count; i++) {
      expect(roamA.alive[i]).toBe(1);
      expect(roamA.health[i]).toBe(roamA.maxHealth[i]);
      expect(roamA.deaths[i]).toBe(0);
    }
  });

  it('finishes a headless 128-Bot free-for-all deterministically with a winner', () => {
    const first = runHeadlessFfa128(0x0128_ffaa);
    const second = runHeadlessFfa128(0x0128_ffaa);

    expect(first.winnerId).toBeGreaterThanOrEqual(0);
    expect(first.winnerId).toBeLessThan(128);
    expect(first.winnerKills).toBeGreaterThan(0);
    expect(first.ticks).toBeGreaterThan(0);
    expect(second).toEqual(first);
  });
});
