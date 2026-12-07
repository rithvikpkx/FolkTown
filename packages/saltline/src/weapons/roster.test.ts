/**
 * CPU schema, falloff, time-to-kill balance, and loadout validation tests for the 19-weapon roster
 * (`V-WPN-001`, `V-WPN-002`, `V-WPN-008`, `V-WPN-009`, `V-WPN-018`..`036`).
 */
import {
  Btn,
  createCommand,
  createPlayerState,
  createStepEvents,
  DEFAULT_TUNING,
  DEFAULT_WEAPON_TUNING,
  Rng,
  Slot,
  stepWeapon,
  UNLIMITED,
  WEAPON_MOBILITY,
} from '@folktown/sim/saltline';
import { describe, expect, it } from 'vitest';
import {
  baseDamageAtDistance,
  computeBodyTtk,
  damageAtDistance,
  getLoadoutPreset,
  getWeaponDef,
  LOADOUT_PRESET_IDS,
  LOADOUT_PRESETS,
  PICKUP_ONLY_WEAPON_IDS,
  TTK_BANDS,
  validateCustomLoadout,
  WEAPON_IDS,
  WEAPONS,
} from './roster.js';
import manifest from './weapons.json';

const EXPECTED_19_IDS = [
  'm4a1',
  'akm',
  'mp5',
  'p90',
  'm870',
  'm1014',
  'm249',
  'mk14',
  'm24',
  'm82',
  'rpg7',
  'm17',
  'g18',
  'r686',
  'hammer',
  'frag',
  'flash',
  'smoke',
  'c4',
] as const;

const SPREAD_KEYS = [
  'hip',
  'ads',
  'moveHip',
  'moveAds',
  'bloomHip',
  'bloomAds',
  'air',
  'crouch',
  'bloomPerShot',
  'bloomDecay',
] as const;

const RECOIL_KEYS = [
  'pitch',
  'pitchMin',
  'pitchRange',
  'lateBurst',
  'lateScale',
  'yawEarly',
  'waveBurst',
  'wave',
  'waveFreq',
  'yawLate',
] as const;

describe('V-WPN-001 · 19-weapon roster schema', () => {
  it('defines the exact 19 weapon ids with every required stat field and keeps legacy GLB rig entries intact', () => {
    expect(manifest.rifle?.url).toBe('models/weapons/m4a1_tactical.glb');
    expect(manifest.pistol?.url).toBe('models/weapons/pistol_tactical.glb');

    expect(WEAPON_IDS).toEqual(EXPECTED_19_IDS);
    expect(Object.keys(manifest.weapons)).toEqual(EXPECTED_19_IDS);
    expect(Object.keys(WEAPONS)).toEqual(EXPECTED_19_IDS);

    for (const id of EXPECTED_19_IDS) {
      const w = getWeaponDef(id);
      expect(w, `${id} exists`).toBeTruthy();
      if (!w) continue;
      expect(w.id).toBe(id);
      expect(typeof w.name).toBe('string');
      expect(w.name.length).toBeGreaterThan(0);
      expect(typeof w.class).toBe('string');
      expect(['primary', 'sidearm', 'melee', 'lethal', 'tactical']).toContain(w.slot);
      expect(typeof w.loadoutAllowed).toBe('boolean');

      // Core combat & ammo numbers
      expect(typeof w.damage).toBe('number');
      expect(w.damage).toBeGreaterThanOrEqual(0);
      expect(typeof w.minDamage).toBe('number');
      expect(w.minDamage).toBeGreaterThanOrEqual(0);
      expect(w.minDamage).toBeLessThanOrEqual(w.damage);
      expect(typeof w.falloffStart).toBe('number');
      expect(typeof w.falloffEnd).toBe('number');
      expect(w.falloffEnd).toBeGreaterThanOrEqual(w.falloffStart);
      expect(typeof w.range).toBe('number');
      expect(w.range).toBeGreaterThan(0);
      expect(typeof w.rpm).toBe('number');
      expect(w.rpm).toBeGreaterThan(0);
      expect(typeof w.magSize).toBe('number');
      expect(typeof w.reserve).toBe('number');
      expect(typeof w.reloadTac).toBe('number');
      expect(typeof w.reloadEmpty).toBe('number');
      expect(w.reloadEmpty).toBeGreaterThanOrEqual(w.reloadTac);
      expect(typeof w.adsTime).toBe('number');
      expect(typeof w.holster).toBe('number');
      expect(typeof w.draw).toBe('number');
      expect(typeof w.mobility).toBe('number');
      expect(w.mobility).toBe((WEAPON_MOBILITY as Record<string, number>)[id]);

      // Spread & recoil sub-objects
      expect(w.spread && typeof w.spread === 'object', `${id}.spread`).toBe(true);
      for (const k of SPREAD_KEYS) {
        expect(typeof (w.spread as Record<string, unknown>)[k], `${id}.spread.${k}`).toBe('number');
      }
      expect(w.recoil && typeof w.recoil === 'object', `${id}.recoil`).toBe(true);
      for (const k of RECOIL_KEYS) {
        expect(typeof (w.recoil as Record<string, unknown>)[k], `${id}.recoil.${k}`).toBe('number');
      }
      expect(typeof w.ballistics?.type, `${id}.ballistics.type`).toBe('string');
    }

    expect(getWeaponDef('nonexistent')).toBeNull();
  });
});

describe('V-WPN-002 · Loadout presets and custom loadout validation', () => {
  it('defines all 6 presets matching the vision spec and rejects pickup-only m82 and rpg7 in custom loadouts', () => {
    expect(LOADOUT_PRESET_IDS).toEqual([
      'rifleman',
      'breacher',
      'runner',
      'marksman',
      'sniper',
      'gunner',
    ]);
    expect(PICKUP_ONLY_WEAPON_IDS).toEqual(['m82', 'rpg7']);

    expect(LOADOUT_PRESETS.rifleman).toMatchObject({
      primary: 'm4a1',
      sidearm: 'm17',
      melee: 'hammer',
      lethal: 'frag',
      tactical: 'flash',
    });
    expect(LOADOUT_PRESETS.breacher).toMatchObject({
      primary: 'm870',
      sidearm: 'g18',
      melee: 'hammer',
      lethal: 'frag',
      tactical: 'flash',
    });
    expect(LOADOUT_PRESETS.runner).toMatchObject({
      primary: 'mp5',
      sidearm: 'm17',
      melee: 'hammer',
      lethal: 'c4',
      tactical: 'smoke',
    });
    expect(LOADOUT_PRESETS.marksman).toMatchObject({
      primary: 'mk14',
      sidearm: 'r686',
      melee: 'hammer',
      lethal: 'frag',
      tactical: 'smoke',
    });
    expect(LOADOUT_PRESETS.sniper).toMatchObject({
      primary: 'm24',
      sidearm: 'm17',
      melee: 'hammer',
      lethal: 'c4',
      tactical: 'smoke',
    });
    expect(LOADOUT_PRESETS.gunner).toMatchObject({
      primary: 'm249',
      sidearm: 'm17',
      melee: 'hammer',
      lethal: 'frag',
      tactical: 'smoke',
    });

    for (const id of LOADOUT_PRESET_IDS) {
      const preset = getLoadoutPreset(id);
      expect(preset).toBeTruthy();
      if (!preset) continue;
      const check = validateCustomLoadout(preset);
      expect(check.ok, id).toBe(true);
    }

    // Pickup-only weapons (`m82` and `rpg7`) are rejected in custom loadouts.
    const m82Attempt = validateCustomLoadout({
      primary: 'm82',
      sidearm: 'm17',
      melee: 'hammer',
      lethal: 'frag',
      tactical: 'flash',
    });
    expect(m82Attempt.ok).toBe(false);
    if (!m82Attempt.ok) expect(m82Attempt.reason).toMatch(/m82.*pickup-only/);

    const rpgAttempt = validateCustomLoadout({
      primary: 'rpg7',
      sidearm: 'm17',
      melee: 'hammer',
      lethal: 'frag',
      tactical: 'smoke',
    });
    expect(rpgAttempt.ok).toBe(false);
    if (!rpgAttempt.ok) expect(rpgAttempt.reason).toMatch(/rpg7.*pickup-only/);

    // Slot mismatch and unknown IDs are rejected.
    expect(
      validateCustomLoadout({
        primary: 'm17',
        sidearm: 'm17',
        melee: 'hammer',
        lethal: 'frag',
        tactical: 'flash',
      }).ok,
    ).toBe(false);
    expect(
      validateCustomLoadout({
        primary: 'm4a1',
        sidearm: 'm17',
        melee: 'hammer',
        lethal: 'smoke',
        tactical: 'frag',
      }).ok,
    ).toBe(false);
  });
});

describe('V-WPN-008 · Linear damage falloff and maximum range', () => {
  const GUN_IDS = [
    'm4a1',
    'akm',
    'mp5',
    'p90',
    'm870',
    'm1014',
    'm249',
    'mk14',
    'm24',
    'm82',
    'rpg7',
    'm17',
    'g18',
    'r686',
  ] as const;

  it('matches the linear falloff curve in weapons.json at 10 m steps and hits nothing beyond range', () => {
    for (const id of GUN_IDS) {
      const w = getWeaponDef(id);
      expect(w).toBeTruthy();
      if (!w) continue;

      let prevDamage = Number.POSITIVE_INFINITY;
      for (let dist = 0; dist <= w.range + 20; dist += 10) {
        const actual = damageAtDistance(w, dist, 'body');
        if (dist > w.range) {
          expect(actual, `${id} @ ${dist}m > range ${w.range}m`).toBe(0);
          continue;
        }
        let expectedPerPellet: number;
        if (dist <= w.falloffStart || w.falloffEnd <= w.falloffStart) {
          expectedPerPellet = w.damage;
        } else if (dist >= w.falloffEnd) {
          expectedPerPellet = w.minDamage;
        } else {
          const t = (dist - w.falloffStart) / (w.falloffEnd - w.falloffStart);
          expectedPerPellet = w.damage + (w.minDamage - w.damage) * t;
        }
        const expected = expectedPerPellet * (w.pellets ?? 1);
        expect(baseDamageAtDistance(w, dist), `${id} base @ ${dist}m`).toBeCloseTo(
          expectedPerPellet,
          9,
        );
        expect(actual, `${id} @ ${dist}m`).toBeCloseTo(expected, 9);
        expect(actual).toBeLessThanOrEqual(prevDamage + 1e-9);
        prevDamage = actual;
      }
      // Strictly beyond max range returns 0.
      expect(damageAtDistance(w, w.range + 0.01, 'body')).toBe(0);
    }
  });
});

describe('V-WPN-009, V-WPN-018..032 · Time-to-kill bands and signature weapon stats', () => {
  it('places every firearm within its stated 10 m body-hit TTK band against 100 health', () => {
    const bandedClasses: [keyof typeof TTK_BANDS, readonly string[]][] = [
      ['assault-rifle', ['m4a1', 'akm']],
      ['smg', ['mp5', 'p90']],
      ['lmg', ['m249']],
      ['marksman-rifle', ['mk14']],
      ['sidearm', ['m17', 'g18', 'r686']],
    ];

    for (const [cls, ids] of bandedClasses) {
      const band = TTK_BANDS[cls];
      for (const id of ids) {
        const ttk = computeBodyTtk(id, 10, 100);
        expect(ttk, `${id} (${cls}) >= ${band.min}s`).toBeGreaterThanOrEqual(band.min - 1e-9);
        expect(ttk, `${id} (${cls}) <= ${band.max}s`).toBeLessThanOrEqual(band.max + 1e-9);
      }
    }

    // Pump shotgun (`m870`): one-shot kill within 8 m (even with 7 of 8 pellets), < 60 at 20 m.
    expect(damageAtDistance('m870', 6, 'body', 7)).toBeGreaterThanOrEqual(100);
    expect(computeBodyTtk('m870', 8, 100)).toBe(0);
    expect(damageAtDistance('m870', 20, 'body')).toBeLessThan(60);

    // Semi-auto shotgun (`m1014`): 2 centred shots at 8 m kill within 0.30 s; 1 shot does not.
    expect(damageAtDistance('m1014', 8, 'body')).toBeLessThan(100);
    expect(computeBodyTtk('m1014', 8, 100)).toBeCloseTo(0.3, 6);

    // Marksman (`mk14`): 3 body hits at 100 m kill in ~0.36 s; 1 headshot (105.6) kills.
    expect(computeBodyTtk('mk14', 100, 100)).toBeCloseTo(120 / 330, 6);
    expect(damageAtDistance('mk14', 100, 'head')).toBeCloseTo(105.6, 6);
    expect(computeBodyTtk('mk14', 100, 100, 'head')).toBe(0);

    // Snipers: M24 kills upper-chest/head at 300 m (105) and deals 80 to lower body; M82 one-shots
    // 100 health + 100 armour (`armourBypass: true`, `damage: 160`).
    expect(damageAtDistance('m24', 300, 'upper-chest')).toBe(105);
    expect(computeBodyTtk('m24', 300, 100, 'upper-chest')).toBe(0);
    expect(damageAtDistance('m24', 300, 'lower-body')).toBeCloseTo(80, 9);
    const m82 = getWeaponDef('m82');
    expect(m82?.armourBypass).toBe(true);
    expect(damageAtDistance('m82', 300, 'body')).toBe(160);
    expect(computeBodyTtk('m82', 300, 100)).toBe(0);

    // Rivet hammer (`V-WPN-032`): 70 front at 2.0 m, 0 at 2.4 m, 100 instant kill from behind.
    expect(damageAtDistance('hammer', 2.0, 'body')).toBe(70);
    expect(damageAtDistance('hammer', 2.4, 'body')).toBe(0);
    expect(damageAtDistance('hammer', 2.0, 'back')).toBe(100);
  });

  it('matches V-WPN-018 M4A1 (4 body hits at 30 m = 0.25 s) and V-WPN-029 M17 (3 body hits at 15 m = 0.29 s, unlimited reserve) against sim tuning', () => {
    const m4a1 = getWeaponDef('m4a1');
    const m17 = getWeaponDef('m17');
    expect(m4a1).toBeTruthy();
    expect(m17).toBeTruthy();
    if (!m4a1 || !m17) return;

    // Exact alignment with `DEFAULT_WEAPON_TUNING` in `@folktown/sim/saltline`.
    expect(m4a1.damage).toBe(DEFAULT_WEAPON_TUNING.primary.damage);
    expect(m4a1.rpm).toBe(DEFAULT_WEAPON_TUNING.primary.rpm);
    expect(m4a1.magSize).toBe(DEFAULT_WEAPON_TUNING.primary.magSize);
    expect(m4a1.reserve).toBe(DEFAULT_WEAPON_TUNING.primary.reserve);
    expect(m4a1.adsTime).toBe(DEFAULT_WEAPON_TUNING.primary.adsTime);
    expect(m4a1.reloadTac).toBe(DEFAULT_WEAPON_TUNING.primary.reloadTac);
    expect(m4a1.reloadEmpty).toBe(DEFAULT_WEAPON_TUNING.primary.reloadEmpty);
    expect(m4a1.reloadSeat).toBe(DEFAULT_WEAPON_TUNING.primary.reloadSeat);
    expect(m4a1.spread.hip).toBe(DEFAULT_WEAPON_TUNING.primary.spreadHip);
    expect(m4a1.spread.ads).toBe(DEFAULT_WEAPON_TUNING.primary.spreadAds);
    expect(damageAtDistance(m4a1, 30, 'body')).toBe(26);
    expect(computeBodyTtk(m4a1, 30, 100)).toBeCloseTo(0.25, 6);

    expect(m17.damage).toBe(DEFAULT_WEAPON_TUNING.sidearm.damage);
    expect(m17.rpm).toBe(DEFAULT_WEAPON_TUNING.sidearm.rpm);
    expect(m17.magSize).toBe(DEFAULT_WEAPON_TUNING.sidearm.magSize);
    expect(m17.reserve).toBe(UNLIMITED);
    expect(m17.adsTime).toBe(DEFAULT_WEAPON_TUNING.sidearm.adsTime);
    expect(m17.reloadTac).toBe(DEFAULT_WEAPON_TUNING.sidearm.reloadTac);
    expect(m17.reloadEmpty).toBe(DEFAULT_WEAPON_TUNING.sidearm.reloadEmpty);
    expect(damageAtDistance(m17, 15, 'body')).toBe(34);
    expect(computeBodyTtk(m17, 15, 100)).toBeCloseTo(120 / 420, 6); // 0.2857 s (~0.29 s)

    // Verify M17 unlimited reserve never decreases across firing and tactical reload in sim.
    const player = createPlayerState(DEFAULT_TUNING);
    player.weapon.slot = Slot.SIDEARM;
    const cmd = createCommand();
    const rng = new Rng();
    const ev = createStepEvents();

    // Fire 3 shots (`c.seq = 1..30` with presses).
    for (let tick = 1; tick <= 30; tick++) {
      cmd.seq = tick;
      cmd.buttons = tick % 10 === 1 ? Btn.ATTACK : 0;
      rng.seed(1, 0, tick);
      stepWeapon(player, cmd, DEFAULT_TUNING, rng, ev);
    }
    expect(player.weapon.sidearmAmmo).toBe(12);
    expect(player.weapon.sidearmReserve).toBe(UNLIMITED);

    // Reload back to 15 rounds; reserve stays `UNLIMITED`.
    for (let tick = 31; tick <= 160; tick++) {
      cmd.seq = tick;
      cmd.buttons = tick === 31 ? Btn.RELOAD : 0;
      rng.seed(1, 0, tick);
      stepWeapon(player, cmd, DEFAULT_TUNING, rng, ev);
    }
    expect(player.weapon.sidearmAmmo).toBe(15);
    expect(player.weapon.sidearmReserve).toBe(UNLIMITED);
  });
});
