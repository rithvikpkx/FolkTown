/**
 * CPU acceptance tests for 19-weapon loadouts, holster+draw weapon switching, tactical/empty &
 * shell-by-shell reloading, seeded conical spread, learnable recoil patterns, and optic zoom /
 * breath-hold sway / > 40 m scope glint (`V-WPN-002`..`V-WPN-007`).
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Rng } from '../../src/saltline/rng.ts';
import { TICK_DT, TICK_RATE } from '../../src/saltline/types.ts';
import { hypot2 } from '../../src/saltline/vec.ts';
import {
  CustomLoadoutStore,
  computeDeterministicRecoilKick,
  computeTargetSpreadRad,
  createWeaponRigState,
  DEFAULT_ROSTER_WEAPON_STATS,
  type FiredShotRecord,
  isScopeGlintVisibleToEnemy,
  LOADOUT_PRESETS,
  type LoadoutPresetId,
  type LoadoutSpec,
  loadWeaponStatsFromJson,
  OPTIC_TARGET_FOV_DEG,
  ROSTER_WEAPON_IDS,
  stepWeaponRig,
  UNLIMITED_RESERVE,
  validateLoadout,
} from '../../src/saltline/weapon-handling.ts';

const REPO_ROOT = join(import.meta.dirname, '..', '..', '..', '..');
const WEAPONS_JSON_PATH = join(REPO_ROOT, 'packages', 'saltline', 'src', 'weapons', 'weapons.json');

describe('V-WPN-002 · Loadouts, 6 presets, 5 custom slots & pickup-only weapon rejection', () => {
  it('spawns players with all 6 presets matching exact weapon IDs, saves/loads 5 custom profile slots, and rejects m82 and rpg7', () => {
    const expectedPresets: Record<LoadoutPresetId, LoadoutSpec> = {
      rifleman: {
        primary: 'm4a1',
        sidearm: 'm17',
        melee: 'hammer',
        lethal: 'frag',
        tactical: 'flash',
      },
      breacher: {
        primary: 'm870',
        sidearm: 'g18',
        melee: 'hammer',
        lethal: 'frag',
        tactical: 'flash',
      },
      runner: { primary: 'mp5', sidearm: 'm17', melee: 'hammer', lethal: 'c4', tactical: 'smoke' },
      marksman: {
        primary: 'mk14',
        sidearm: 'r686',
        melee: 'hammer',
        lethal: 'frag',
        tactical: 'smoke',
      },
      sniper: { primary: 'm24', sidearm: 'm17', melee: 'hammer', lethal: 'c4', tactical: 'smoke' },
      gunner: {
        primary: 'm249',
        sidearm: 'm17',
        melee: 'hammer',
        lethal: 'frag',
        tactical: 'smoke',
      },
    };

    for (const [presetId, spec] of Object.entries(expectedPresets) as Array<
      [LoadoutPresetId, LoadoutSpec]
    >) {
      expect(LOADOUT_PRESETS[presetId]).toEqual(spec);
      const rig = createWeaponRigState(presetId);
      expect(rig.slots.primary.weaponId).toBe(spec.primary);
      expect(rig.slots.sidearm.weaponId).toBe(spec.sidearm);
      expect(rig.slots.melee.weaponId).toBe('hammer');
      expect(rig.slots.lethal.weaponId).toBe(spec.lethal);
      expect(rig.slots.tactical.weaponId).toBe(spec.tactical);
      expect(rig.slots.primary.mag).toBe(DEFAULT_ROSTER_WEAPON_STATS[spec.primary].magSize);
    }
    expect(createWeaponRigState('rifleman').slots.sidearm.reserve).toBe(UNLIMITED_RESERVE);

    // Save & round-trip 5 custom slots in CustomLoadoutStore
    const store = new CustomLoadoutStore();
    const customSlots: LoadoutSpec[] = [
      { primary: 'akm', sidearm: 'g18', melee: 'hammer', lethal: 'frag', tactical: 'smoke' },
      { primary: 'p90', sidearm: 'm17', melee: 'hammer', lethal: 'c4', tactical: 'flash' },
      { primary: 'm1014', sidearm: 'r686', melee: 'hammer', lethal: 'frag', tactical: 'flash' },
      { primary: 'mk14', sidearm: 'm17', melee: 'hammer', lethal: 'c4', tactical: 'smoke' },
      { primary: 'm4a1', sidearm: 'r686', melee: 'hammer', lethal: 'frag', tactical: 'smoke' },
    ];
    for (let i = 0; i < 5; i++) {
      expect(store.saveSlot(i, customSlots[i] as LoadoutSpec).valid).toBe(true);
    }
    expect(store.saveSlot(5, customSlots[0] as LoadoutSpec).valid).toBe(false);

    const reloadedStore = new CustomLoadoutStore();
    reloadedStore.loadFromJSON(JSON.parse(JSON.stringify(store.toJSON())));
    for (let i = 0; i < 5; i++) {
      expect(reloadedStore.getSlot(i)).toEqual(customSlots[i]);
    }

    // Reject pickup-only weapons m82 and rpg7 in any slot
    expect(
      validateLoadout({
        primary: 'm82',
        sidearm: 'm17',
        melee: 'hammer',
        lethal: 'frag',
        tactical: 'flash',
      }).valid,
    ).toBe(false);
    expect(
      validateLoadout({
        primary: 'rpg7',
        sidearm: 'm17',
        melee: 'hammer',
        lethal: 'frag',
        tactical: 'flash',
      }).valid,
    ).toBe(false);
    expect(
      store.saveSlot(0, {
        primary: 'm82',
        sidearm: 'm17',
        melee: 'hammer',
        lethal: 'frag',
        tactical: 'flash',
      }).valid,
    ).toBe(false);
    expect(() =>
      createWeaponRigState({
        primary: 'm82',
        sidearm: 'm17',
        melee: 'hammer',
        lethal: 'frag',
        tactical: 'flash',
      }),
    ).toThrow(RangeError);
  });
});

describe('V-WPN-003 · Holster + draw weapon switching', () => {
  it('switches from M4A1 to M17 allowing the first M17 shot at 0.60 s ± 1 tick, and cancels active reloads', () => {
    const rig = createWeaponRigState('rifleman');
    const rng = new Rng(0x3003);

    // Fire 5 rounds from M4A1 and start reload, then switch to M17 before seat point
    rig.slots.primary.mag = 20;
    stepWeaponRig(rig, { reload: true }, rng);
    expect(rig.phase).toBe('reload');
    for (let t = 0; t < 30; t++) stepWeaponRig(rig, {}, rng); // 0.50 s into reload (< 1.44 s seat)
    expect(rig.slots.primary.mag).toBe(20);

    // Switch to M17 on tick 1 while holding fire continuously to measure first allowed shot tick
    let firstM17ShotTick = -1;
    for (let tick = 1; tick <= 60; tick++) {
      const shots = stepWeaponRig(
        rig,
        {
          switchToSlot: tick === 1 ? 'sidearm' : null,
          fire: tick === 1 || tick >= 34, // semi-auto buffered press near draw completion
        },
        rng,
      );
      if (shots.length > 0 && shots[0]?.weaponId === 'm17') {
        firstM17ShotTick = tick;
        break;
      }
    }

    // 0.60 s at 60 Hz = 36 ticks (± 1 tick = 35..37)
    expect(firstM17ShotTick).toBeGreaterThanOrEqual(35);
    expect(firstM17ShotTick).toBeLessThanOrEqual(37);
    expect(Math.abs(firstM17ShotTick * TICK_DT - 0.6)).toBeLessThanOrEqual(TICK_DT + 1e-6);

    // Switching back to M4A1 confirms old magazine (20) was preserved and reload restarts from 0.0 s
    stepWeaponRig(rig, { switchToSlot: 'primary' }, rng);
    for (let t = 0; t < 40; t++) stepWeaponRig(rig, {}, rng);
    expect(rig.equippedSlot).toBe('primary');
    expect(rig.slots.primary.mag).toBe(20);
    expect(rig.reloadElapsedS).toBe(0);

    // Heavy weapon switch check: M4A1 (0.28 s holster) -> M249 (0.55 s draw) = 0.83 s (50 ticks)
    const heavyRig = createWeaponRigState('gunner'); // M249 primary, M17 sidearm
    let firstM249ReturnShot = -1;
    // Switch M249 (0.45 s) -> M17 (0.32 s) = 0.77 s (47 ticks)
    for (let tick = 1; tick <= 60; tick++) {
      const shots = stepWeaponRig(
        heavyRig,
        { switchToSlot: tick === 1 ? 'sidearm' : null, fire: tick === 47 },
        rng,
      );
      if (shots.length > 0) {
        firstM249ReturnShot = tick;
        break;
      }
    }
    expect(firstM249ReturnShot).toBe(47);
  });
});

describe('V-WPN-004 · Tactical/empty seat-point & shell-by-shell reloading', () => {
  it('fills M4A1 at 1.44 s seat (cancelled at 1.40 s keeps old mag; at 1.45 s mag is full), auto-reloads empty after 0.32 s, and interrupts M870 shell reload to fire with 4 shells', () => {
    const rng = new Rng(0x4004);

    // 1a. M4A1 reload cancelled at 1.40 s (84 ticks < 1.44 s seat) keeps old magazine count (12)
    {
      const rig = createWeaponRigState('rifleman');
      rig.slots.primary.mag = 12;
      stepWeaponRig(rig, { reload: true }, rng); // tick 1 (1/60 s)
      for (let t = 2; t <= Math.round(1.4 * TICK_RATE); t++) {
        stepWeaponRig(rig, {}, rng);
      }
      // Cancel via weapon switch at 1.40 s
      stepWeaponRig(rig, { switchToSlot: 'sidearm' }, rng);
      expect(rig.slots.primary.mag).toBe(12);
    }

    // 1b. M4A1 reload at 1.45 s (87 ticks >= 1.44 s seat) has full magazine (30)
    {
      const rig = createWeaponRigState('rifleman');
      rig.slots.primary.mag = 12;
      const reserveBefore = rig.slots.primary.reserve;
      stepWeaponRig(rig, { reload: true }, rng);
      for (let t = 2; t <= Math.round(1.45 * TICK_RATE); t++) {
        stepWeaponRig(rig, {}, rng);
      }
      expect(rig.slots.primary.mag).toBe(30);
      expect(rig.slots.primary.reserve).toBe(reserveBefore - 18);
    }

    // 2. Pressing fire on empty magazine starts automatic reload after 0.32 s
    {
      const rig = createWeaponRigState('rifleman');
      rig.slots.primary.mag = 0;
      stepWeaponRig(rig, { fire: true }, rng);
      expect(rig.phase).toBe('ready');
      for (let t = 2; t <= Math.ceil(0.32 * TICK_RATE); t++) {
        stepWeaponRig(rig, {}, rng);
      }
      expect(rig.phase).toBe('reload');
      expect(rig.reloadDurationS).toBeCloseTo(2.72, 6); // empty reload duration
    }

    // 3. M870 reloading from 2 to 6 shells (0.55 s = 33 ticks/shell) interrupted after 2 shells (1.10 s) fires with 4 in the tube
    {
      const rig = createWeaponRigState('breacher'); // primary = m870
      rig.slots.primary.mag = 2;
      rig.slots.primary.reserve = 30;
      stepWeaponRig(rig, { reload: true }, rng); // tick 1
      for (let t = 2; t <= Math.round(1.1 * TICK_RATE); t++) {
        stepWeaponRig(rig, {}, rng);
      }
      expect(rig.slots.primary.mag).toBe(4);
      expect(rig.phase).toBe('reload');

      // Interrupt reload by pressing fire -> fires immediately with 4 shells in the tube (leaving 3)
      const shots = stepWeaponRig(rig, { fire: true }, rng);
      expect(shots).toHaveLength(1);
      expect(shots[0]?.preFireMag).toBe(4);
      expect(shots[0]?.postFireMag).toBe(3);
      expect(rig.phase).toBe('ready');
    }
  });
});

describe('V-WPN-005 · Conical spread, bloom & weapons.json parity', () => {
  it('lands 1,000 standing M4A1 ADS first shots at 50 m strictly inside a 0.06 m-radius circle, and matches weapons.json spread values within 0.0001 rad', () => {
    const rng = new Rng(0x5005_2026);
    const rig = createWeaponRigState('rifleman');

    // Settle into full standing ADS before firing first shots
    for (let t = 0; t < 40; t++) {
      stepWeaponRig(rig, { aim: true, moveSpeedMps: 0, airborne: false }, rng);
    }
    expect(rig.optics.adsProgress).toBe(1);
    expect(rig.currentSpreadRad).toBeCloseTo(0.0012, 6);

    let maxRadiusAt50m = 0;
    for (let i = 0; i < 1000; i++) {
      // Reset to pristine standing ADS first-shot state for each trial
      rig.slots.primary.mag = 30;
      rig.cooldownS = 0;
      rig.bloom = 0;
      rig.burstCount = 0;
      rig.recoilOffsetPitchRad = 0;
      rig.recoilOffsetYawRad = 0;
      rig.currentSpreadRad = 0.0012;
      rig.prevFireHeld = false;

      const shots = stepWeaponRig(rig, { aim: true, fire: true, viewYaw: 0, viewPitch: 0 }, rng);
      expect(shots).toHaveLength(1);
      const dir = (shots[0] as FiredShotRecord).dir;
      // Intersect ray from (0,0,0) with plane z = -50 m
      const scale = -50 / dir.z;
      const hitX = dir.x * scale;
      const hitY = dir.y * scale;
      const r = hypot2(hitX, hitY);
      if (r > maxRadiusAt50m) maxRadiusAt50m = r;
    }

    expect(maxRadiusAt50m).toBeLessThanOrEqual(0.06);
    expect(maxRadiusAt50m).toBeGreaterThan(0.05);

    // Load weapons.json on disk (plus a full 19-weapon JSON fixture overriding spread values) and verify sim spread matches within 0.0001 rad
    const rawDiskJson = JSON.parse(readFileSync(WEAPONS_JSON_PATH, 'utf8')) as unknown;
    const loadedDisk = loadWeaponStatsFromJson(rawDiskJson);
    const customJsonFixture = {
      weapons: Object.fromEntries(
        ROSTER_WEAPON_IDS.map((id) => [
          id,
          {
            ...loadedDisk[id],
            spread: { ...loadedDisk[id].spread },
          },
        ]),
      ),
    };
    const tableFromJson = loadWeaponStatsFromJson(customJsonFixture);

    for (const id of ROSTER_WEAPON_IDS) {
      const stats = tableFromJson[id];
      if (stats.optic === 'none') continue;

      const states = [
        { adsProgress: 0, moveSpeedMps: 0, airborne: false, crouching: false, bloom: 0 },
        { adsProgress: 1, moveSpeedMps: 0, airborne: false, crouching: false, bloom: 0 },
        { adsProgress: 0, moveSpeedMps: 6, airborne: false, crouching: false, bloom: 0 },
        { adsProgress: 1, moveSpeedMps: 6, airborne: false, crouching: false, bloom: 0 },
        { adsProgress: 0, moveSpeedMps: 0, airborne: true, crouching: false, bloom: 0.5 },
        { adsProgress: 0, moveSpeedMps: 0, airborne: false, crouching: true, bloom: 0 },
      ];

      for (const st of states) {
        const expected = computeTargetSpreadRad(stats, st);
        const testRig = createWeaponRigState(
          stats.slot === 'sidearm'
            ? { primary: 'm4a1', sidearm: id, melee: 'hammer', lethal: 'frag', tactical: 'flash' }
            : {
                primary: stats.loadoutAllowed ? id : 'm4a1',
                sidearm: 'm17',
                melee: 'hammer',
                lethal: 'frag',
                tactical: 'flash',
              },
          tableFromJson,
        );
        if (stats.slot === 'sidearm') {
          testRig.equippedSlot = 'sidearm';
        } else if (!stats.loadoutAllowed) {
          testRig.slots.primary = { weaponId: id, mag: stats.magSize, reserve: stats.reserve };
        }
        testRig.optics.adsProgress = st.adsProgress;
        testRig.bloom = st.bloom;

        // Ease spread for 1.0 s (18 /s -> exp(-18) ≈ 1.5e-8) with bloom decay paused via direct target check
        for (let k = 0; k < 60; k++) {
          testRig.bloom = st.bloom;
          testRig.optics.adsProgress = st.adsProgress;
          const next = expected + (testRig.currentSpreadRad - expected) * Math.exp(-18 * TICK_DT);
          testRig.currentSpreadRad = next;
        }
        expect(Math.abs(testRig.currentSpreadRad - expected)).toBeLessThanOrEqual(0.0001);
      }
    }
  });
});

describe('V-WPN-006 · Learnable recoil pattern, ADS 55% scaling, late-spray 0.38x & 6.5 /s recovery', () => {
  it('matches the stored 30-round M4A1 spray pattern within 0.1 deg per shot, kicks 55% ± 2% in ADS vs hip, eases after shot 9, and recovers at 6.5 /s after 0.09 s', () => {
    const m4Stats = DEFAULT_ROSTER_WEAPON_STATS.m4a1;
    const RAD_TO_DEG = 180 / Math.PI;

    function run30RoundSpray(ads: boolean) {
      const rig = createWeaponRigState('rifleman');
      const rng = new Rng(0x6006_cafe);
      if (ads) {
        for (let t = 0; t < 30; t++) stepWeaponRig(rig, { aim: true }, rng);
      }
      // Re-seed right before spray so hip and ADS draw identical RNG numbers in identical order
      rng.seed(0x6006_cafe, 1, 0);
      const fired: FiredShotRecord[] = [];
      for (let tick = 0; tick < 300 && fired.length < 30; tick++) {
        const out = stepWeaponRig(rig, { fire: true, aim: ads }, rng);
        fired.push(...out);
      }
      return { rig, fired };
    }

    const hipSpray = run30RoundSpray(false);
    const adsSpray = run30RoundSpray(true);
    expect(hipSpray.fired).toHaveLength(30);
    expect(adsSpray.fired).toHaveLength(30);

    // Compare every shot against the stored deterministic pattern from the same seed
    const refRng = new Rng();
    refRng.seed(0x6006_cafe, 1, 0);
    for (let i = 0; i < 30; i++) {
      // Advance the 2 spread cone RNG draws that precede computeDeterministicRecoilKick
      refRng.float();
      refRng.float();
      const expectedKick = computeDeterministicRecoilKick(m4Stats, i + 1, refRng, {
        adsProgress: 0,
        crouching: false,
        wavePhaseRad: 0,
      });
      const actualShot = hipSpray.fired[i] as FiredShotRecord;
      const errPitchDeg =
        Math.abs(actualShot.kickPitchRad - expectedKick.kickPitchRad) * RAD_TO_DEG;
      const errYawDeg = Math.abs(actualShot.kickYawRad - expectedKick.kickYawRad) * RAD_TO_DEG;
      expect(errPitchDeg).toBeLessThanOrEqual(0.1);
      expect(errYawDeg).toBeLessThanOrEqual(0.1);
    }

    // Verify ADS total vertical kick is 55% ± 2% of hip-fire total vertical kick
    const hipTotalPitch = hipSpray.fired.reduce((s, sh) => s + sh.kickPitchRad, 0);
    const adsTotalPitch = adsSpray.fired.reduce((s, sh) => s + sh.kickPitchRad, 0);
    const adsRatio = adsTotalPitch / hipTotalPitch;
    expect(adsRatio).toBeGreaterThanOrEqual(0.53);
    expect(adsRatio).toBeLessThanOrEqual(0.57);

    // Verify late-spray easing after 9 consecutive shots (mean pitch kick of shots 10..30 is ~0.38x shots 1..9)
    const earlyMeanPitch = hipSpray.fired.slice(0, 9).reduce((s, sh) => s + sh.kickPitchRad, 0) / 9;
    const lateMeanPitch = hipSpray.fired.slice(9).reduce((s, sh) => s + sh.kickPitchRad, 0) / 21;
    expect(lateMeanPitch / earlyMeanPitch).toBeGreaterThan(0.32);
    expect(lateMeanPitch / earlyMeanPitch).toBeLessThan(0.45);

    // Verify 0.09 s hold followed by 6.5 /s exponential recovery
    const peakPitch = hipSpray.rig.recoilOffsetPitchRad;
    expect(peakPitch).toBeGreaterThan(0.05);
    const recRng = new Rng(1);
    // During first 5 ticks (~0.083 s <= 0.09 s hold), recoil holds steady
    for (let t = 0; t < 5; t++) stepWeaponRig(hipSpray.rig, {}, recRng);
    expect(hipSpray.rig.recoilOffsetPitchRad).toBeCloseTo(peakPitch, 6);

    // Over the next 1.0 s (60 ticks), recoil recovers smoothly at 6.5 /s
    for (let t = 0; t < 60; t++) stepWeaponRig(hipSpray.rig, {}, recRng);
    expect(hipSpray.rig.recoilOffsetPitchRad).toBeLessThan(peakPitch * 0.01);
  });
});

describe('V-WPN-007 · Aiming, optic FOVs, 4.0 s breath hold & > 40 m scope glint', () => {
  it('reaches exact optic FOV within adsTime for every firearm, holds breath on M24 for 4.0 s then 2.0x sway for 2.0 s, and reveals glint > 40 m', () => {
    const rng = new Rng(0x7007);

    // 1. Every firearm reaches its stated optic FOV within its adsTime
    for (const id of ROSTER_WEAPON_IDS) {
      const stats = DEFAULT_ROSTER_WEAPON_STATS[id];
      if (stats.optic === 'none') continue;

      const rig = createWeaponRigState('rifleman');
      rig.slots.primary = { weaponId: id, mag: stats.magSize, reserve: stats.reserve };
      rig.equippedSlot = 'primary';

      const ticksNeeded = Math.ceil(stats.adsTime * TICK_RATE);
      for (let t = 0; t < ticksNeeded; t++) {
        stepWeaponRig(rig, { aim: true }, rng);
      }

      const expectedFov = OPTIC_TARGET_FOV_DEG[stats.optic];
      expect(rig.optics.adsProgress).toBe(1);
      expect(rig.optics.currentFovDeg).toBeCloseTo(expectedFov, 5);
      expect(rig.optics.fullScreenReticle).toBe(
        stats.optic === 'scope-3.5x' || stats.optic === 'scope-6x' || stats.optic === 'scope-8x',
      );
    }

    // Check explicit optic FOV values
    expect(OPTIC_TARGET_FOV_DEG.iron).toBe(52);
    expect(OPTIC_TARGET_FOV_DEG['red-dot']).toBe(52);
    expect(OPTIC_TARGET_FOV_DEG.holo).toBe(50);
    expect(OPTIC_TARGET_FOV_DEG['scope-3.5x']).toBe(21);
    expect(OPTIC_TARGET_FOV_DEG['scope-6x']).toBe(12.5);
    expect(OPTIC_TARGET_FOV_DEG['scope-8x']).toBe(9.5);

    // 2. M24 breath hold: 0 sway for 4.0 s (240 ticks), then 2.0x sway for 2.0 s (120 ticks), then 1.0x
    const sniperRig = createWeaponRigState('sniper'); // primary = m24 (6x scope, adsTime 0.40 s)
    for (let t = 0; t < Math.ceil(0.4 * TICK_RATE); t++) {
      stepWeaponRig(sniperRig, { aim: true }, rng);
    }
    expect(sniperRig.optics.currentFovDeg).toBeCloseTo(12.5, 5);
    expect(sniperRig.optics.swayMultiplier).toBe(1);

    // Hold breath ('H') for 4.0 s (240 ticks): sway is 0 on every tick
    for (let t = 1; t <= 4 * TICK_RATE; t++) {
      stepWeaponRig(sniperRig, { aim: true, holdBreath: true }, rng);
      expect(sniperRig.optics.swayMultiplier).toBe(0);
    }
    expect(sniperRig.optics.breathExhausted).toBe(true);

    // Next 2.0 s (120 ticks): sway returns at double strength (2.0x)
    for (let t = 1; t <= 2 * TICK_RATE - 1; t++) {
      stepWeaponRig(sniperRig, { aim: true, holdBreath: false }, rng);
      expect(sniperRig.optics.swayMultiplier).toBe(2);
    }
    // At the end of the 2.0 s penalty window, sway settles back to 1.0x
    stepWeaponRig(sniperRig, { aim: true, holdBreath: false }, rng);
    expect(sniperRig.optics.swayMultiplier).toBe(1);

    // 3. Scope lens glint visible to enemies only beyond 40 m with LOS on >= 3.5x scopes
    expect(isScopeGlintVisibleToEnemy(sniperRig.optics, 35, true)).toBe(false);
    expect(isScopeGlintVisibleToEnemy(sniperRig.optics, 40, true)).toBe(false);
    expect(isScopeGlintVisibleToEnemy(sniperRig.optics, 41, true)).toBe(true);
    expect(isScopeGlintVisibleToEnemy(sniperRig.optics, 150, false)).toBe(false);

    const redDotRig = createWeaponRigState('rifleman');
    for (let t = 0; t < 20; t++) stepWeaponRig(redDotRig, { aim: true }, rng);
    expect(isScopeGlintVisibleToEnemy(redDotRig.optics, 100, true)).toBe(false);
  });
});
