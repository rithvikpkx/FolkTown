/**
 * CPU acceptance tests for sniper/RPG/throwable physical projectiles + lag-compensated hitscan,
 * 11-arena cover ammo resupply + 5 Battle Royale ammo types, online/offline weapon availability
 * per mode, and Rivet Hammer melee + quick-swing V + server hit validation (`V-WPN-010`,
 * `V-WPN-013`, `V-WPN-017`, `V-WPN-032`).
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { beforeAll, describe, expect, it } from 'vitest';
import { createHitPose } from '../../src/saltline/hitbox.ts';
import { HitscanKind } from '../../src/saltline/hitscan.ts';
import { Nav } from '../../src/saltline/nav.ts';
import { TICK_DT } from '../../src/saltline/types.ts';
import { hypot2 } from '../../src/saltline/vec.ts';
import {
  ALL_19_WEAPON_IDS,
  ARENA_AMMO_BOXES,
  ARENA_IDS_11,
  BR_AMMO_TYPES,
  createAmmoBoxState,
  createBrAmmoPouch,
  createHammerSwingState,
  createProjectile,
  detonateC4Projectile,
  evaluateHammerStrike,
  getModeWeaponAvailability,
  LOADOUT_17_WEAPON_IDS,
  type ProjectileImpactEvent,
  pickupBrAmmoLoot,
  RIVET_HAMMER_TIMING,
  resolveLagCompensatedHitscan,
  stepHammerSwing,
  stepProjectile,
  tryUseAmmoBox,
  validateServerHammerHit,
} from '../../src/saltline/weapon-projectiles-and-melee.ts';
import { createWorld, loadBake, type World } from '../../src/saltline/world.ts';

const REPO_ROOT = join(import.meta.dirname, '..', '..', '..', '..');
const BAKE_PATH = join(
  REPO_ROOT,
  'packages',
  'saltline',
  'public',
  'campus',
  'hifi',
  'collision.bin.gz',
);

let campusWorld: World;
let campusNav: Nav;

beforeAll(() => {
  campusWorld = loadBake(gunzipSync(readFileSync(BAKE_PATH)));
  const bakeNav = campusWorld.level?.nav;
  if (!bakeNav) throw new Error('campus bake missing level.nav');
  campusNav = new Nav(bakeNav);
});

describe('V-WPN-010 · Hitscan lag compensation & sniper / RPG-7 / grenade projectiles', () => {
  it('simulates an M24 shot at 400 m arriving in 0.47 s ± 0.02 s with 1.1 m ± 0.1 m gravity drop, plus RPG-7 5 m arming, C4 stick, and lag-compensated hitscan', () => {
    const rangeWorld = createWorld({
      bounds: { min: { x: -50, y: -20, z: -600 }, max: { x: 50, y: 100, z: 50 } },
      groundY: -10,
      seaY: -100,
      quayX: 1e6,
    });

    // 1. M24 fired horizontally from y = 2.20 m at a standing target 400 m away along -z (feet at y = 0).
    // Expected flight time = 400 / 850 = 0.4706 s; expected drop = 0.5 * 9.8 * t^2 = 1.085 m -> hits chest at y ≈ 1.115 m!
    const target400 = createHitPose(1);
    target400.x = 0;
    target400.y = 0;
    target400.z = -400;

    const m24Proj = createProjectile(
      101,
      'm24',
      0,
      -1,
      { x: 0, y: 2.2, z: 0 },
      { x: 0, y: 0, z: -1 },
    );

    let impact: ProjectileImpactEvent | null = null;
    for (let tick = 0; tick < 60 && m24Proj.alive; tick++) {
      impact = stepProjectile(m24Proj, rangeWorld, [target400], TICK_DT);
      if (impact) break;
    }

    expect(impact).not.toBeNull();
    expect(impact?.hitKind).toBe('player');
    expect(impact?.targetPlayerId).toBe(1);
    // Arrival time: 0.47 s ± 0.02 s
    expect(impact?.arrivalTimeS).toBeGreaterThanOrEqual(0.45);
    expect(impact?.arrivalTimeS).toBeLessThanOrEqual(0.49);
    // Gravity drop without scope adjustment: 1.1 m ± 0.1 m
    expect(impact?.verticalDropM).toBeGreaterThanOrEqual(1.0);
    expect(impact?.verticalDropM).toBeLessThanOrEqual(1.2);
    // Hit at y ≈ 1.115 m (>= 1.0 m upper chest) -> 105 one-shot kill damage!
    expect(impact?.directDamage).toBe(105);

    // 2. RPG-7 arming distance check (V-WPN-028 / V-WPN-010): wall at 3 m does NOT explode; wall at 6 m explodes!
    {
      const nearWallWorld = createWorld({
        bounds: { min: { x: -30, y: -10, z: -30 }, max: { x: 30, y: 30, z: 30 } },
        groundY: 0,
        seaY: -50,
        quayX: 1e6,
      });
      nearWallWorld.addBox([-5, 0, -3.2], [5, 4, -3.0], { surface: 'concrete' });
      const dudRocket = createProjectile(
        201,
        'rpg7',
        0,
        -1,
        { x: 0, y: 1.5, z: 0 },
        { x: 0, y: 0, z: -1 },
      );
      let dudImpact: ProjectileImpactEvent | null = null;
      for (let t = 0; t < 20 && dudRocket.alive; t++) {
        dudImpact = stepProjectile(dudRocket, nearWallWorld, [], TICK_DT);
        if (dudImpact) break;
      }
      expect(dudImpact?.armed).toBe(false);
      expect(dudImpact?.exploded).toBe(false);
    }

    {
      const farWallWorld = createWorld({
        bounds: { min: { x: -30, y: -10, z: -30 }, max: { x: 30, y: 30, z: 30 } },
        groundY: 0,
        seaY: -50,
        quayX: 1e6,
      });
      farWallWorld.addBox([-5, 0, -6.2], [5, 4, -6.0], { surface: 'concrete' });
      const bystander = createHitPose(2);
      bystander.x = 2.0;
      bystander.y = 0;
      bystander.z = -5.5;

      const armedRocket = createProjectile(
        202,
        'rpg7',
        0,
        -1,
        { x: 0, y: 1.5, z: 0 },
        { x: 0, y: 0, z: -1 },
      );
      let liveImpact: ProjectileImpactEvent | null = null;
      for (let t = 0; t < 20 && armedRocket.alive; t++) {
        liveImpact = stepProjectile(armedRocket, farWallWorld, [bystander], TICK_DT);
        if (liveImpact) break;
      }
      expect(liveImpact?.armed).toBe(true);
      expect(liveImpact?.exploded).toBe(true);
      expect(liveImpact?.splashDamages.length).toBe(1);
      expect(liveImpact?.splashDamages[0]?.damage).toBeGreaterThan(60);
    }

    // 3. Cookable frag grenade (cooked 2.5 s of 4.0 s -> detonates after 1.5 s) & sticky C4
    {
      const flatWorld = createWorld({
        bounds: { min: { x: -40, y: -10, z: -40 }, max: { x: 40, y: 30, z: 40 } },
        groundY: 0,
        seaY: -50,
        quayX: 1e6,
      });
      const frag = createProjectile(
        301,
        'frag',
        0,
        -1,
        { x: 0, y: 1.6, z: 0 },
        { x: 0, y: 0.2, z: -1 },
        { cookedS: 2.5 },
      );
      let fragImpact: ProjectileImpactEvent | null = null;
      for (let t = 0; t < 120 && frag.alive; t++) {
        fragImpact = stepProjectile(frag, flatWorld, [], TICK_DT);
        if (fragImpact) break;
      }
      expect(fragImpact?.hitKind).toBe('fuse');
      expect(fragImpact?.exploded).toBe(true);
      expect(fragImpact?.arrivalTimeS).toBeCloseTo(1.5, 1);

      const c4 = createProjectile(
        302,
        'c4',
        0,
        -1,
        { x: 0, y: 1.5, z: 0 },
        { x: 0, y: -0.4, z: -1 },
      );
      for (let t = 0; t < 60; t++) stepProjectile(c4, flatWorld, [], TICK_DT);
      expect(c4.stuck).toBe(true);
      expect(c4.alive).toBe(true);
      const targetNearC4 = createHitPose(5);
      targetNearC4.x = c4.pos.x + 1;
      targetNearC4.y = 0;
      targetNearC4.z = c4.pos.z;
      const boom = detonateC4Projectile(c4, [targetNearC4]);
      expect(boom.exploded).toBe(true);
      expect(boom.splashDamages[0]?.damage).toBeGreaterThan(150);
    }

    // 4. Lag-compensated hitscan rewinds target pose to shooter's view timestamp
    {
      const rewoundTarget = createHitPose(9);
      rewoundTarget.x = 0;
      rewoundTarget.y = 0;
      rewoundTarget.z = -30;
      let requestedViewTime = -1;

      const hit = resolveLagCompensatedHitscan(
        rangeWorld,
        'm4a1',
        { x: 0, y: 1.2, z: 0 },
        { x: 0, y: 0, z: -1 },
        0,
        -1,
        12.35,
        (t) => {
          requestedViewTime = t;
          return [rewoundTarget];
        },
      );
      expect(requestedViewTime).toBeCloseTo(12.35, 6);
      expect(hit.kind).toBe(HitscanKind.PLAYER);
      expect(hit.target).toBe(9);
      expect(hit.damage).toBe(26);
    }
  });
});

describe('V-WPN-013 · 11-arena cover ammo resupply & 5 Battle Royale loot ammo types', () => {
  it('places >= 4 walkable unobstructed ammo boxes inside every one of the 11 campus arenas, enforces 30 s recharge, and defines 5 BR ammo types', () => {
    const bakeArenas = new Map((campusWorld.level?.arenas ?? []).map((a) => [a.id, a]));
    expect(ARENA_IDS_11).toHaveLength(11);

    for (const arenaId of ARENA_IDS_11) {
      const boxes = ARENA_AMMO_BOXES[arenaId];
      expect(boxes.length, `${arenaId} must have >= 4 ammo boxes`).toBeGreaterThanOrEqual(4);
      const arenaCenter = bakeArenas.get(arenaId);
      expect(arenaCenter, `missing bake arena ${arenaId}`).toBeDefined();

      for (const box of boxes) {
        // Every ammo box sits inside the smallest 80 m arena radius on walkable, unobstructed ground
        const distFromCenter = hypot2(box.x - (arenaCenter?.x ?? 0), box.z - (arenaCenter?.z ?? 0));
        expect(distFromCenter, `${box.id} within 80 m radius`).toBeLessThanOrEqual(80);
        expect(campusNav.spawnable(box.x, box.z), `${box.id} spawnable on campus nav`).toBe(true);
        expect(
          campusWorld.headroom({ x: box.x, y: box.y, z: box.z }, 0.32, 1.15, 1.8),
          `${box.id} clear standing headroom`,
        ).toBe(true);
      }
    }

    // Verify 30.0 s recharge: using an ammo box twice within 30 s refills only the first time
    const state = createAmmoBoxState('belltower', 'ffa');
    const firstBoxId = state.boxes[0]?.def.id ?? 'belltower-ammo-1';
    const inv = {
      slots: {
        primary: { reserve: 15, startingReserve: 150 },
        lethal: { reserve: 0, startingReserve: 1 },
        tactical: { reserve: 0, startingReserve: 1 },
      },
    };

    const firstUse = tryUseAmmoBox(state, firstBoxId, inv, 10.0);
    expect(firstUse.refilled).toBe(true);
    expect(inv.slots.primary.reserve).toBe(150);
    expect(inv.slots.lethal.reserve).toBe(1);
    expect(inv.slots.tactical.reserve).toBe(1);

    // Spend ammo and try again at 25.0 s (15 s later < 30 s recharge): refused!
    inv.slots.primary.reserve = 30;
    inv.slots.lethal.reserve = 0;
    const secondUseEarly = tryUseAmmoBox(state, firstBoxId, inv, 25.0);
    expect(secondUseEarly.refilled).toBe(false);
    expect(inv.slots.primary.reserve).toBe(30);
    expect(inv.slots.lethal.reserve).toBe(0);

    // At 40.0 s (exact 30.0 s later): refills again!
    const thirdUseReady = tryUseAmmoBox(state, firstBoxId, inv, 40.0);
    expect(thirdUseReady.refilled).toBe(true);
    expect(inv.slots.primary.reserve).toBe(150);
    expect(inv.slots.lethal.reserve).toBe(1);

    // Battle Royale disables arena ammo boxes and uses 5 loot ammo types instead
    expect(createAmmoBoxState('belltower', 'battle-royale').enabled).toBe(false);
    expect(BR_AMMO_TYPES).toEqual(['pistol', 'smg', 'rifle', 'shotgun', 'sniper']);
    const pouch = createBrAmmoPouch();
    expect(pickupBrAmmoLoot(pouch, 'rifle', 90)).toBe(90);
    expect(pickupBrAmmoLoot(pouch, 'rifle', 500)).toBe(120); // capped at 210
    expect(pouch.rifle).toBe(210);
  });
});

describe('V-WPN-017 · Weapon availability by mode (online & offline)', () => {
  it('matches exact obtainable weapon ID sets across all 7 modes identically offline and online, with empty set in Free Roam', () => {
    expect(ALL_19_WEAPON_IDS).toHaveLength(19);
    expect(LOADOUT_17_WEAPON_IDS).toHaveLength(17);

    const modes = [
      'ffa',
      'tdm',
      'search-and-destroy',
      'battle-royale',
      'last-stand',
      'sandbox',
      'free-roam',
    ] as const;

    for (const mode of modes) {
      const sp = getModeWeaponAvailability(mode, 'single-player');
      const online = getModeWeaponAvailability(mode, 'online');
      expect(sp.obtainableWeaponIds).toEqual(online.obtainableWeaponIds);
      expect(sp.loadoutWeaponIds).toEqual(online.loadoutWeaponIds);
      expect(sp.unlimitedAmmo).toBe(online.unlimitedAmmo);
      expect(sp.hammerAvailable).toBe(online.hammerAvailable);

      if (mode === 'free-roam') {
        expect(online.obtainableWeaponIds).toEqual([]);
        expect(online.loadoutWeaponIds).toEqual([]);
        expect(online.hammerAvailable).toBe(false);
      } else if (mode === 'search-and-destroy') {
        expect(online.obtainableWeaponIds).toEqual(LOADOUT_17_WEAPON_IDS);
        expect(online.obtainableWeaponIds).not.toContain('m82');
        expect(online.obtainableWeaponIds).not.toContain('rpg7');
        expect(online.obtainableWeaponIds).toContain('hammer');
      } else if (mode === 'sandbox') {
        expect(online.obtainableWeaponIds).toEqual(ALL_19_WEAPON_IDS);
        expect(online.unlimitedAmmo).toBe(true);
      } else {
        expect(online.obtainableWeaponIds).toEqual(ALL_19_WEAPON_IDS);
        expect(online.obtainableWeaponIds).toContain('hammer');
      }
    }
  });
});

describe('V-WPN-032 · Rivet hammer melee, quick-swing V & server hit validation', () => {
  it('deals 70 front damage at 2.0 m, misses at 2.4 m, instantly kills from behind (within 60 deg), disables in Free Roam, and validates server hits', () => {
    const arenaWorld = createWorld({
      bounds: { min: { x: -30, y: -10, z: -30 }, max: { x: 30, y: 30, z: 30 } },
      groundY: 0,
      seaY: -50,
      quayX: 1e6,
    });

    expect(RIVET_HAMMER_TIMING.windupS).toBeCloseTo(0.13, 6);
    expect(RIVET_HAMMER_TIMING.strikeS).toBeCloseTo(0.09, 6);
    expect(RIVET_HAMMER_TIMING.followThroughS).toBeCloseTo(0.12, 6);
    expect(RIVET_HAMMER_TIMING.recoverS).toBeCloseTo(0.26, 6);
    expect(RIVET_HAMMER_TIMING.totalS).toBeCloseTo(0.6, 6);

    // 1. Front hit at 2.0 m deals 70 damage (victim facing +z towards attacker at (0,0,0) facing -z)
    const frontTarget2m = {
      ...createHitPose(2),
      x: 0,
      y: 0,
      z: -2.0,
      yaw: Math.PI, // facing +z (looking at attacker)
      health: 100,
    };
    const hit2m = evaluateHammerStrike(
      { id: 1, team: -1, pos: { x: 0, y: 0, z: 0 }, yaw: 0 },
      [frontTarget2m],
      arenaWorld,
    );
    expect(hit2m.hit).toBe(true);
    expect(hit2m.isBackstab).toBe(false);
    expect(hit2m.damage).toBe(70);

    // 2. Swing at 2.4 m misses cleanly (0 damage)
    const target24m = {
      ...createHitPose(3),
      x: 0,
      y: 0,
      z: -2.4,
      yaw: Math.PI,
      health: 100,
    };
    const miss24m = evaluateHammerStrike(
      { id: 1, team: -1, pos: { x: 0, y: 0, z: 0 }, yaw: 0 },
      [target24m],
      arenaWorld,
    );
    expect(miss24m.hit).toBe(false);
    expect(miss24m.damage).toBe(0);

    // 3. Strike from directly behind (victim at (0,0,-1.8) also facing -z, yaw = 0 -> attacker is at 0 deg off victim's back <= 60 deg) kills from 100 HP!
    const backTarget = {
      ...createHitPose(4),
      x: 0,
      y: 0,
      z: -1.8,
      yaw: 0, // facing -z (away from attacker!)
      health: 100,
      armour: 50,
    };
    const backstab = evaluateHammerStrike(
      { id: 1, team: -1, pos: { x: 0, y: 0, z: 0 }, yaw: 0 },
      [backTarget],
      arenaWorld,
    );
    expect(backstab.hit).toBe(true);
    expect(backstab.isBackstab).toBe(true);
    expect(backstab.instantKill).toBe(true);
    expect(backstab.damage).toBeGreaterThanOrEqual(150);

    // 4. Quick-melee V state machine timing & Free Roam suppression
    const swing = createHammerSwingState();
    expect(stepHammerSwing(swing, { quickMeleeKeyV: true }, TICK_DT, 'free-roam', 0).phase).toBe(
      'idle',
    );

    let strikeTick = -1;
    let doneTick = -1;
    for (let tick = 1; tick <= 45; tick++) {
      const res = stepHammerSwing(
        swing,
        { quickMeleeKeyV: tick === 1, currentEquippedWeapon: 'm4a1' },
        TICK_DT,
        'ffa',
        tick * TICK_DT,
      );
      if (res.strikeReadyThisTick) strikeTick = tick;
      if (tick > 1 && res.phase === 'idle') {
        doneTick = tick;
        break;
      }
    }
    // Windup 0.13 s = 7.8 -> enters strike on tick 8; total 0.60 s = 36 ticks
    expect(strikeTick).toBe(8);
    expect(doneTick).toBe(36);

    // 5. Online server match validator accepts valid <= 2.2 m swing, rejects rapid cooldown spam & out-of-range swings
    const serverCtx = {
      modeId: 'ffa' as const,
      lastAcceptedSwingTimeByAttacker: new Map<number, number>(),
    };
    const validClaim = validateServerHammerHit(
      serverCtx,
      { id: 1, team: -1, pos: { x: 0, y: 0, z: 0 }, yaw: 0, alive: true },
      10.0,
      [frontTarget2m],
      arenaWorld,
    );
    expect(validClaim.accepted).toBe(true);
    expect(validClaim.strike?.damage).toBe(70);

    // Rapid second claim 0.20 s later (< 0.60 s total swing duration) rejected
    const spamClaim = validateServerHammerHit(
      serverCtx,
      { id: 1, team: -1, pos: { x: 0, y: 0, z: 0 }, yaw: 0, alive: true },
      10.2,
      [frontTarget2m],
      arenaWorld,
    );
    expect(spamClaim.accepted).toBe(false);
    expect(spamClaim.reason).toBe('swing-cooldown-violation');

    // Out-of-range claim at 2.4 m after cooldown rejected
    const farClaim = validateServerHammerHit(
      serverCtx,
      { id: 1, team: -1, pos: { x: 0, y: 0, z: 0 }, yaw: 0, alive: true },
      11.0,
      [target24m],
      arenaWorld,
    );
    expect(farClaim.accepted).toBe(false);
  });
});
