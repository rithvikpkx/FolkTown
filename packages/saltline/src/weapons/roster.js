/**
 * Canonical 19-weapon roster, linear damage-falloff curves, time-to-kill balance helpers, and
 * 6 loadout presets (`V-WPN-001`, `V-WPN-002`, `V-WPN-008`, `V-WPN-009`, `V-WPN-018`..`036`).
 */
import manifest from './weapons.json';

/** Canonical 19 weapon IDs in `V-WPN-001` order. */
export const WEAPON_IDS = Object.freeze([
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
]);

/** Map of all 19 weapon definitions from `weapons.json`. */
export const WEAPONS = Object.freeze({ ...manifest.weapons });

/** Six preset loadouts from `V-WPN-002`. */
export const LOADOUT_PRESETS = Object.freeze({ ...manifest.loadoutPresets });

/** Preset IDs in canonical menu order. */
export const LOADOUT_PRESET_IDS = Object.freeze([
  'rifleman',
  'breacher',
  'runner',
  'marksman',
  'sniper',
  'gunner',
]);

/** Pickup-only heavy weapons forbidden in custom or preset loadouts (`V-WPN-002`). */
export const PICKUP_ONLY_WEAPON_IDS = Object.freeze(['m82', 'rpg7']);

/** Time-to-kill bands in seconds against 100 health at 10 m (`V-WPN-009`). */
export const TTK_BANDS = Object.freeze({
  'assault-rifle': Object.freeze({ min: 0.2, max: 0.3 }),
  smg: Object.freeze({ min: 0.25, max: 0.35 }),
  lmg: Object.freeze({ min: 0.22, max: 0.3 }),
  'marksman-rifle': Object.freeze({ min: 0.35, max: 0.4 }),
  sidearm: Object.freeze({ min: 0.28, max: 0.4 }),
});

/**
 * Returns the weapon definition for `id`, or `null` when unknown.
 * @param {string} id
 */
export function getWeaponDef(id) {
  if (typeof id !== 'string') return null;
  return Object.hasOwn(WEAPONS, id) ? WEAPONS[id] : null;
}

/**
 * Returns a preset loadout copy for `presetId`, or `null` when unknown.
 * @param {string} presetId
 */
export function getLoadoutPreset(presetId) {
  if (typeof presetId !== 'string' || !Object.hasOwn(LOADOUT_PRESETS, presetId)) return null;
  return { ...LOADOUT_PRESETS[presetId] };
}

/**
 * Validates a player loadout (`primary`, `sidearm`, `melee`, `lethal`, `tactical`) against slot
 * rules and `loadoutAllowed` (`V-WPN-002`: rejects `m82`, `rpg7`, unknown IDs, or slot mismatches).
 * @param {Record<string, unknown>} loadout
 * @returns {{ ok: true, loadout: { primary: string, sidearm: string, melee: string, lethal: string, tactical: string } } | { ok: false, reason: string }}
 */
export function validateCustomLoadout(loadout) {
  if (!loadout || typeof loadout !== 'object') {
    return { ok: false, reason: 'loadout must be an object' };
  }
  const slots = [
    ['primary', 'primary'],
    ['sidearm', 'sidearm'],
    ['melee', 'melee'],
    ['lethal', 'lethal'],
    ['tactical', 'tactical'],
  ];
  const resolved = {};
  for (const [key, expectedSlot] of slots) {
    const rawId = key === 'melee' && loadout[key] === undefined ? 'hammer' : loadout[key];
    if (typeof rawId !== 'string') {
      return { ok: false, reason: `${key} weapon id is missing` };
    }
    const def = getWeaponDef(rawId);
    if (!def) {
      return { ok: false, reason: `unknown weapon id: ${rawId}` };
    }
    if (!def.loadoutAllowed) {
      return { ok: false, reason: `${rawId} is pickup-only and not allowed in loadouts` };
    }
    if (def.slot !== expectedSlot) {
      return { ok: false, reason: `${rawId} belongs in slot ${def.slot}, not ${expectedSlot}` };
    }
    resolved[key] = rawId;
  }
  return {
    ok: true,
    loadout: {
      primary: resolved.primary,
      sidearm: resolved.sidearm,
      melee: resolved.melee,
      lethal: resolved.lethal,
      tactical: resolved.tactical,
    },
  };
}

function resolveWeapon(weaponOrId) {
  if (typeof weaponOrId === 'string') return getWeaponDef(weaponOrId);
  return weaponOrId && typeof weaponOrId === 'object' ? weaponOrId : null;
}

/**
 * Computes per-pellet / single-projectile base damage at `distMeters` along the weapon's linear
 * falloff curve (`V-WPN-008`), before hit-zone multipliers. Returns `0` beyond `weapon.range` or
 * for non-positive distances when negative.
 * @param {string | Record<string, any>} weaponOrId
 * @param {number} distMeters
 */
export function baseDamageAtDistance(weaponOrId, distMeters) {
  const w = resolveWeapon(weaponOrId);
  if (!w || !(distMeters >= 0) || distMeters > w.range) return 0;
  if (distMeters <= w.falloffStart || w.falloffEnd <= w.falloffStart) {
    return w.damage;
  }
  if (distMeters >= w.falloffEnd) {
    return w.minDamage;
  }
  const t = (distMeters - w.falloffStart) / (w.falloffEnd - w.falloffStart);
  return w.damage + (w.minDamage - w.damage) * t;
}

/**
 * Computes damage dealt by one shot (or full shotgun blast when `pelletsHit` defaults to
 * `weapon.pellets`) at `distMeters` for `hitZone` (`'body' | 'upper-chest' | 'lower-body' | 'head' | 'back'`).
 * @param {string | Record<string, any>} weaponOrId
 * @param {number} distMeters
 * @param {'body' | 'upper-chest' | 'lower-body' | 'head' | 'back'} [hitZone='body']
 * @param {number} [pelletsHit]
 */
export function damageAtDistance(weaponOrId, distMeters, hitZone = 'body', pelletsHit) {
  const w = resolveWeapon(weaponOrId);
  if (!w || !(distMeters >= 0) || distMeters > w.range) return 0;
  if (w.class === 'melee' && hitZone === 'back' && typeof w.backstabDamage === 'number') {
    return w.backstabDamage;
  }
  let perPellet = baseDamageAtDistance(w, distMeters);
  if (hitZone === 'lower-body' && typeof w.lowerBodyDamage === 'number' && w.damage > 0) {
    perPellet *= w.lowerBodyDamage / w.damage;
  } else if (hitZone === 'head') {
    perPellet *= typeof w.headMultiplier === 'number' ? w.headMultiplier : 1;
  }
  const count = pelletsHit === undefined ? (w.pellets ?? 1) : Math.max(0, pelletsHit);
  return perPellet * count;
}

/**
 * Computes theoretical body-hit time-to-kill in seconds at `distMeters` against `targetHealth`
 * (`V-WPN-009`). One-shot kills return `0`; weapons that deal `0` damage return `Infinity`.
 * @param {string | Record<string, any>} weaponOrId
 * @param {number} [distMeters=10]
 * @param {number} [targetHealth=100]
 * @param {'body' | 'upper-chest' | 'lower-body' | 'head'} [hitZone='body']
 */
export function computeBodyTtk(weaponOrId, distMeters = 10, targetHealth = 100, hitZone = 'body') {
  const w = resolveWeapon(weaponOrId);
  if (!w || !(w.rpm > 0)) return Number.POSITIVE_INFINITY;
  const dmg = damageAtDistance(w, distMeters, hitZone);
  if (!(dmg > 0)) return Number.POSITIVE_INFINITY;
  const shots = Math.ceil(targetHealth / dmg);
  if (shots <= 1) return 0;
  return ((shots - 1) * 60) / w.rpm;
}
