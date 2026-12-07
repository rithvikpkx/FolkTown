import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ALL_NPC_TYPES,
  BOT_CALLSIGNS,
  CIVILIAN_BEHAVIOUR_STATES,
  CIVILIAN_NPC_TYPES,
  COMBAT_GAME_MODES,
  canNpcHearSound,
  createDailyPopulationSchedule,
  DAMAGEABLE_COMBAT_NPC_TYPES,
  type DamageSourceKind,
  evaluateNpcSight,
  FICTIONAL_PMC_NAME,
  IRONVALE_OPERATOR_LABELS,
  isNpcAllowedInMode,
  type NamesJsonLike,
  NPC_DIALOGUE_LINES,
  QUEST_GIVER_TITLES,
  resolveNpcInteractionAndDamage,
  SCHEDULE_POPULATION,
  samplePopulationAtMinuteOfDay,
  simulateModeNpcSpawns,
  VENDOR_LABELS,
  validateNpcTextAgainstBlocklist,
  WEAPON_HEARING_RADIUS_M,
} from '../../src/saltline/npc-rules.ts';

describe('T-0057 · NPC perception, damage matrix, stand-in names, civilian safety and 24h schedule', () => {
  describe('[cpu] V-NPC-009 · Shared sight, hearing, darkness, and weather perception', () => {
    const observer = {
      eyePos: { x: 0, y: 1.65, z: 0 },
      forward: { x: 0, y: 0, z: -1 },
      fovRad: (120 * Math.PI) / 180,
      sightRangeM: 100,
    };

    it('sees through glass and <= 2 m foliage, is blocked by walls and > 2 m foliage, and scales with night lamps and weather', () => {
      const target40 = { x: 0, y: 1.65, z: -40 };

      // Clear line of sight
      expect(evaluateNpcSight(observer, target40).visible).toBe(true);

      // Sees through glass window
      const glassWindow = {
        kind: 'glass' as const,
        box: { minX: -2, minY: 0, minZ: -20.1, maxX: 2, maxY: 3, maxZ: -19.9 },
      };
      expect(evaluateNpcSight(observer, target40, {}, [glassWindow]).visible).toBe(true);

      // Blocked by solid wall
      const solidWall = {
        kind: 'wall' as const,
        box: { minX: -2, minY: 0, minZ: -20.2, maxX: 2, maxY: 3, maxZ: -19.8 },
      };
      const wallRes = evaluateNpcSight(observer, target40, {}, [solidWall]);
      expect(wallRes.visible).toBe(false);
      expect(wallRes.reason).toBe('blocked-by-wall');

      // Thin foliage card (1.5 m <= 2.0 m) passes; thick hedge (2.4 m > 2.0 m) blocks
      const thinFoliage = {
        kind: 'foliage' as const,
        box: { minX: -2, minY: 0, minZ: -21.5, maxX: 2, maxY: 3, maxZ: -20.0 },
      };
      const thickFoliage = {
        kind: 'foliage' as const,
        box: { minX: -2, minY: 0, minZ: -22.4, maxX: 2, maxY: 3, maxZ: -20.0 },
      };
      expect(evaluateNpcSight(observer, target40, {}, [thinFoliage]).visible).toBe(true);
      const foliageBlocked = evaluateNpcSight(observer, target40, {}, [thickFoliage]);
      expect(foliageBlocked.visible).toBe(false);
      expect(foliageBlocked.reason).toBe('blocked-by-foliage');

      // Outside view cone (behind observer)
      expect(evaluateNpcSight(observer, { x: 0, y: 1.65, z: 25 }).reason).toBe('outside-fov');

      // Night away from lamp = 60% range (60 m): 58 m visible, 62 m out-of-range
      expect(
        evaluateNpcSight(observer, { x: 0, y: 1.65, z: -58 }, { isNight: true, underLamp: false })
          .visible,
      ).toBe(true);
      expect(
        evaluateNpcSight(observer, { x: 0, y: 1.65, z: -62 }, { isNight: true, underLamp: false })
          .visible,
      ).toBe(false);

      // Night under a lamp = full 100% range (95 m visible)
      expect(
        evaluateNpcSight(observer, { x: 0, y: 1.65, z: -95 }, { isNight: true, underLamp: true })
          .visible,
      ).toBe(true);

      // Every weather state: clear/cloudy/light-rain = 100%, heavy-rain/snow/fog = 50% (50 m)
      for (const mild of ['clear', 'cloudy', 'light-rain'] as const) {
        expect(
          evaluateNpcSight(observer, { x: 0, y: 1.65, z: -85 }, { weather: mild }).visible,
        ).toBe(true);
      }
      for (const severe of ['heavy-rain', 'snow', 'fog'] as const) {
        expect(
          evaluateNpcSight(observer, { x: 0, y: 1.65, z: -48 }, { weather: severe }).visible,
        ).toBe(true);
        expect(
          evaluateNpcSight(observer, { x: 0, y: 1.65, z: -52 }, { weather: severe }).visible,
        ).toBe(false);
      }
    });

    it('hears a rifle shot at 149 m outdoors (not 151 m) and through one wall at 45 m (not 46 m)', () => {
      expect(WEAPON_HEARING_RADIUS_M).toEqual({
        rifle: 150,
        pistol: 90,
        suppressed: 25,
        explosion: 300,
        vehicle_crash: 80,
      });

      const npcPos = { x: 0, y: 0, z: 0 };

      // Rifle outdoors (0 walls): 149 m -> true, 151 m -> false
      expect(canNpcHearSound(npcPos, { kind: 'rifle', pos: { x: 149, y: 0, z: 0 } }, 0)).toBe(true);
      expect(canNpcHearSound(npcPos, { kind: 'rifle', pos: { x: 151, y: 0, z: 0 } }, 0)).toBe(
        false,
      );

      // Rifle through 1 wall (150 * 0.30 = 45 m): 45 m -> true, 46 m -> false
      expect(canNpcHearSound(npcPos, { kind: 'rifle', pos: { x: 45, y: 0, z: 0 } }, 1)).toBe(true);
      expect(canNpcHearSound(npcPos, { kind: 'rifle', pos: { x: 46, y: 0, z: 0 } }, 1)).toBe(false);

      // Explosions (300 m) and vehicle crashes (80 m)
      expect(canNpcHearSound(npcPos, { kind: 'explosion', pos: { x: 299, y: 0, z: 0 } }, 0)).toBe(
        true,
      );
      expect(canNpcHearSound(npcPos, { kind: 'explosion', pos: { x: 301, y: 0, z: 0 } }, 0)).toBe(
        false,
      );
      expect(
        canNpcHearSound(npcPos, { kind: 'vehicle_crash', pos: { x: 79, y: 0, z: 0 } }, 0),
      ).toBe(true);
      expect(
        canNpcHearSound(npcPos, { kind: 'vehicle_crash', pos: { x: 81, y: 0, z: 0 } }, 0),
      ).toBe(false);
    });
  });

  describe('[cpu] V-NPC-010, V-NPC-038, V-NPC-039, V-NPC-056 · Damage matrix, civilian exclusivity, and quest givers', () => {
    const allDamageSources: ReadonlyArray<{
      kind: DamageSourceKind;
      amount: number;
      speedKmh?: number;
    }> = [
      { kind: 'rifle', amount: 34 },
      { kind: 'pistol', amount: 26 },
      { kind: 'shotgun', amount: 80 },
      { kind: 'smg', amount: 24 },
      { kind: 'sniper', amount: 110 },
      { kind: 'lmg', amount: 32 },
      { kind: 'melee', amount: 55 },
      { kind: 'explosion', amount: 120 },
      { kind: 'fall', amount: 45 },
      { kind: 'fire', amount: 20 },
      { kind: 'vehicle', amount: 100, speedKmh: 60 },
    ];

    it('enforces the exact V-NPC-010 damage matrix in Sandbox and zero health loss across all Free Roam NPCs', () => {
      expect(ALL_NPC_TYPES).toHaveLength(16);
      const damageableSet = new Set<string>(DAMAGEABLE_COMBAT_NPC_TYPES);

      // Table-driven Sandbox matrix check across every NPC type allowed in Sandbox
      const sandboxTypes = ALL_NPC_TYPES.filter((t) => isNpcAllowedInMode(t, 'sandbox'));
      expect(sandboxTypes.length).toBe(10); // 7 combat/robot + campus-defence + quest-giver + wildlife (0 civilians!)

      for (const npcType of sandboxTypes) {
        for (const src of allDamageSources) {
          const npc = {
            id: `sb-${npcType}`,
            type: npcType,
            health: 100,
            maxHealth: 100,
            pos: { x: 10, y: 0, z: 10 },
            anchorPos: { x: 10, y: 0, z: 10 },
          };
          const res = resolveNpcInteractionAndDamage(npc, src, 'sandbox');
          if (damageableSet.has(npcType)) {
            const expectedDelta = Math.min(100, src.amount);
            expect(res.damageDealt).toBe(expectedDelta);
            expect(res.newHealth).toBe(100 - expectedDelta);
          } else {
            expect(res.damageDealt).toBe(0);
            expect(res.newHealth).toBe(100);
          }
        }
      }

      // Free Roam test: vehicles (60 km/h), falls, explosions, and weapons deal 0 damage to every allowed type
      const freeRoamTypes = ALL_NPC_TYPES.filter((t) => isNpcAllowedInMode(t, 'free-roam'));
      expect(freeRoamTypes).toEqual(
        expect.arrayContaining([
          ...CIVILIAN_NPC_TYPES,
          'quest-giver',
          'wildlife',
          'campus-defence',
        ]),
      );

      for (const npcType of freeRoamTypes) {
        for (const src of allDamageSources) {
          const npc = {
            id: `fr-${npcType}`,
            type: npcType,
            health: 100,
            maxHealth: 100,
            pos: { x: 0, y: 0, z: 0 },
            anchorPos: { x: 0, y: 0, z: 0 },
          };
          const res = resolveNpcInteractionAndDamage(npc, src, 'free-roam');
          expect(res.damageDealt).toBe(0);
          expect(res.newHealth).toBe(100);
          expect(res.killed).toBe(false);
          expect(res.ragdoll).toBe(false);
          expect(res.hitMarker).toBeNull();
          expect(res.bloodDecal).toBe(false);
          expect(res.killFeedEvent).toBeNull();
        }
      }

      // 60 km/h car hitting a student in Free Roam displaces them cleanly with 0 health change
      const studentHit = resolveNpcInteractionAndDamage(
        {
          id: 'student-1',
          type: 'student',
          health: 100,
          maxHealth: 100,
          pos: { x: 5, y: 0, z: 5 },
        },
        { kind: 'vehicle', amount: 150, speedKmh: 60, impulseDir: { x: 1, y: 0, z: 0 } },
        'free-roam',
      );
      expect(studentHit.newHealth).toBe(100);
      expect(studentHit.displacedM).toBeGreaterThan(0.5);
      expect(studentHit.hitMarker).toBeNull();
      expect(studentHit.bloodDecal).toBe(false);
      expect(studentHit.killFeedEvent).toBeNull();
    });

    it('spawns 0 civilians and 0 civilian vehicles in every combat mode over 10 minutes, and keeps quest givers completely unharmable', () => {
      for (const mode of COMBAT_GAME_MODES) {
        for (const civ of CIVILIAN_NPC_TYPES) {
          expect(isNpcAllowedInMode(civ, mode)).toBe(false);
        }
        const sim10m = simulateModeNpcSpawns(mode, 10, 0x12345678);
        expect(sim10m.civilianCount).toBe(0);
        expect(sim10m.civilianTrafficCount).toBe(0);
      }

      // Civilian behaviour tree states contain zero gunfire, panic, or flee-from-shooter states
      for (const state of CIVILIAN_BEHAVIOUR_STATES) {
        expect(state).not.toMatch(/gun|shoot|panic|flee|terror|cower/i);
      }

      // Quest giver (`V-NPC-056`): empty every weapon, explosive, and 60 km/h vehicle; 0 health
      // loss, vehicle stops on contact, no-target crosshair, and 0 displacement after 1 s
      const anchor = { x: 25, y: 0, z: -12 };
      for (const src of [...allDamageSources, { kind: 'player_push' as const, amount: 0 }]) {
        const qg = {
          id: 'qg-dean',
          type: 'quest-giver' as const,
          health: 100,
          maxHealth: 100,
          // Start slightly offset to confirm step-back to anchor within 1.0 s
          pos: { x: anchor.x + 0.4, y: anchor.y, z: anchor.z - 0.3 },
          anchorPos: anchor,
        };
        const res = resolveNpcInteractionAndDamage(qg, src, 'sandbox', 1.0);
        expect(res.damageDealt).toBe(0);
        expect(res.newHealth).toBe(100);
        expect(res.ragdoll).toBe(false);
        expect(res.knockback).toEqual({ x: 0, y: 0, z: 0 });
        expect(res.displacedM).toBeCloseTo(0, 8);
        expect(res.newPos).toEqual(anchor);
        expect(res.crosshairState).toBe('no-target');
        expect(res.canFireAtTarget).toBe(false);
        if (src.kind === 'vehicle') {
          expect(res.vehicleStoppedOnContact).toBe(true);
        }
      }
    });
  });

  describe('[cpu] V-NPC-011 · Stand-in names and real-person/Purdue blocklist audit', () => {
    it('passes all 128 Bot callsigns, quest-giver titles, Ironvale labels, vendors, and dialogue against data/names.json and catches forbidden terms', () => {
      const namesJsonPath = resolve(process.cwd(), 'data/names.json');
      const namesData = JSON.parse(readFileSync(namesJsonPath, 'utf8')) as NamesJsonLike;

      expect(BOT_CALLSIGNS.length).toBeGreaterThanOrEqual(128);
      expect(QUEST_GIVER_TITLES.length).toBeGreaterThanOrEqual(12);
      expect(FICTIONAL_PMC_NAME).toBe('Ironvale Security');

      const allNpcStrings = [
        FICTIONAL_PMC_NAME,
        ...BOT_CALLSIGNS,
        ...QUEST_GIVER_TITLES,
        ...IRONVALE_OPERATOR_LABELS,
        ...VENDOR_LABELS,
        ...NPC_DIALOGUE_LINES,
      ];

      const audit = validateNpcTextAgainstBlocklist(allNpcStrings, namesData);
      expect(audit.violations).toEqual([]);
      expect(audit.ok).toBe(true);

      // Deliberate blocklist probes must fail
      for (const bad of [
        'Welcome to Purdue University!',
        'Go Boilermakers!',
        'Beat the Hoosiers from Indiana University',
        'Crimson State squad inbound',
        'Singing Hail Purdue on the steps',
        'Meet outside Cary Quadrangle',
        'Patrol near Hovde Hall',
      ]) {
        const res = validateNpcTextAgainstBlocklist([bad], namesData);
        expect(res.ok).toBe(false);
        expect(res.violations.length).toBeGreaterThan(0);
      }
    });
  });

  describe('[cpu] V-NPC-028 · 24-hour Free Roam population schedule (4,000 students + 300 staff)', () => {
    it('peaks during weekday class changes (08:20-16:30), hits 35% +- 5 pts in the evening and 5% +- 5 pts overnight, and caps drawn NPCs at <= 250', () => {
      const schedule = createDailyPopulationSchedule(0x20261207);
      expect(schedule.studentCount).toBe(4_000);
      expect(schedule.staffCount).toBe(300);
      expect(schedule.totalSimulated).toBe(4_300);

      let peakCount = 0;
      let peakMinute = -1;
      const samples = [];

      // Sample every 10 game-minutes across 24 hours (00:00 .. 23:50)
      for (let minute = 0; minute < 1_440; minute += 10) {
        const s = samplePopulationAtMinuteOfDay(schedule, minute, { x: -40, y: 0, z: 20 });
        samples.push(s);
        expect(s.totalSimulated).toBe(4_300);
        expect(s.drawnCount).toBeLessThanOrEqual(SCHEDULE_POPULATION.maxDrawnAroundPlayer);
        expect(s.drawnCount + s.abstractCount).toBe(4_300);

        if (s.outdoorVisibleCount > peakCount) {
          peakCount = s.outdoorVisibleCount;
          peakMinute = minute;
        }
      }

      // Peak falls squarely in the weekday class-change window 08:20 (500) .. 16:30 (990)
      expect(peakCount).toBeGreaterThan(1_500);
      expect(peakMinute).toBeGreaterThanOrEqual(8 * 60 + 20);
      expect(peakMinute).toBeLessThanOrEqual(16 * 60 + 30);

      // Evening window (19:00..22:00 = 1140..1320): 35% +- 5 percentage points of peak
      const eveningSamples = samples.filter(
        (s) => s.minuteOfDay >= 19 * 60 && s.minuteOfDay <= 22 * 60,
      );
      const eveningMean =
        eveningSamples.reduce((acc, s) => acc + s.outdoorVisibleCount, 0) / eveningSamples.length;
      const eveningPct = (eveningMean / peakCount) * 100;
      expect(eveningPct).toBeGreaterThanOrEqual(30);
      expect(eveningPct).toBeLessThanOrEqual(40);

      // Overnight window (02:00..06:00 = 120..360): 5% +- 5 percentage points of peak (> 0 and <= 10%)
      const nightSamples = samples.filter(
        (s) => s.minuteOfDay >= 2 * 60 && s.minuteOfDay <= 6 * 60,
      );
      const nightMean =
        nightSamples.reduce((acc, s) => acc + s.outdoorVisibleCount, 0) / nightSamples.length;
      const nightPct = (nightMean / peakCount) * 100;
      expect(nightPct).toBeGreaterThan(1);
      expect(nightPct).toBeGreaterThanOrEqual(0);
      expect(nightPct).toBeLessThanOrEqual(10);
      expect(Math.abs(nightPct - 5)).toBeLessThanOrEqual(5);
    });
  });
});
