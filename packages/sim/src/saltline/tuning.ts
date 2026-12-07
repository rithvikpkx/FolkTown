/**
 * Game tuning shared by the server and its clients. The defaults equal Saltline's constants; the
 * server sends its tuning in `welcome`, so clients predict with the server's numbers.
 */

import { DEFAULT_MOVE_TUNING, type MoveTuning } from './player.ts';
import {
  createWeaponTuning,
  DEFAULT_WEAPON_TUNING,
  type WeaponDef,
  type WeaponTuning,
} from './weapons.ts';

/** Weapon definition extended with optional movement mobility multiplier (`V-GAME-004`, §7.6). */
export type WeaponDefWithMobility = WeaponDef & {
  /** Movement speed multiplier while this weapon is equipped (default 1.0). */
  mobility?: number;
};

/** Weapon tuning with optional per-slot `mobility` multipliers. */
export type WeaponTuningWithMobility = Omit<WeaponTuning, 'primary' | 'sidearm'> & {
  primary: WeaponDefWithMobility;
  sidearm: WeaponDefWithMobility;
};

export interface Tuning {
  /** Movement and health (player.ts). */
  move: MoveTuning;
  /** The two weapons (weapons.ts). */
  weapons: WeaponTuningWithMobility;
}

/** Saltline's constants. Frozen: build a new object to change a value. */
export const DEFAULT_TUNING: Readonly<Tuning> = Object.freeze({
  move: DEFAULT_MOVE_TUNING,
  weapons: DEFAULT_WEAPON_TUNING,
});

/** Canonical 19-weapon roster mobility multipliers (`V-GAME-004`, `V-WPN-001`, `V-WPN-018`..`036`). */
export const WEAPON_MOBILITY = Object.freeze({
  m4a1: 1.0,
  akm: 0.97,
  mp5: 1.06,
  p90: 1.06,
  m870: 0.95,
  m1014: 0.95,
  m249: 0.85,
  mk14: 0.93,
  m24: 0.9,
  m82: 0.8,
  rpg7: 0.85,
  m17: 1.05,
  g18: 1.05,
  r686: 1.05,
  hammer: 1.0,
  frag: 1.0,
  flash: 1.0,
  smoke: 1.0,
  c4: 1.0,
} as const);

export type WeaponRosterId = keyof typeof WEAPON_MOBILITY;

/** Mobility multiplier for a weapon id (`1.0` for unknown ids). */
export function weaponMobility(weaponId: string): number {
  const m = (WEAPON_MOBILITY as Record<string, number | undefined>)[weaponId];
  return typeof m === 'number' ? m : 1;
}

/** Sprint-to-fire lockout duration in seconds (`V-GAME-006`). */
export const VISION_SPRINT_LOCKOUT_SECONDS = 0.45;

/**
 * Sprint-blend threshold matching a `0.45 s` sprint-to-fire lockout at `sprintRate = 9 /s`
 * (`exp(-9 * 0.45) ≈ 0.01742`, next tick `≈ 0.01499 < 0.016`).
 */
export const VISION_SPRINT_LOCKOUT_BLEND = 0.016;

/** Vision P0 movement tuning (`V-GAME-004`..`008`, `V-GAME-011`, `V-GAME-016`, `V-GAME-018`, `V-GAME-021`). */
export const VISION_MOVE_TUNING: Readonly<MoveTuning> = Object.freeze({
  ...DEFAULT_MOVE_TUNING,
  adsCancelsSprint: true,
  maxWalkSlopeDeg: 45,
});

/** Fresh mutable Vision P0 tuning (`V-GAME-003`..`008`, `V-GAME-016`, `V-GAME-018`, `V-GAME-020`, `V-GAME-021`). */
export function createVisionTuning(): Tuning {
  const weapons = createWeaponTuning() as WeaponTuningWithMobility;
  weapons.primary = { ...weapons.primary, mobility: WEAPON_MOBILITY.m4a1 };
  weapons.sidearm = { ...weapons.sidearm, mobility: WEAPON_MOBILITY.m17 };
  weapons.sprintLockout = VISION_SPRINT_LOCKOUT_BLEND;
  return {
    move: { ...VISION_MOVE_TUNING },
    weapons,
  };
}

function deepFreezeWeaponDef(def: WeaponDefWithMobility): Readonly<WeaponDefWithMobility> {
  return Object.freeze(def);
}

const frozenVisionTuning = (() => {
  const t = createVisionTuning();
  Object.freeze(t.move);
  deepFreezeWeaponDef(t.weapons.primary);
  deepFreezeWeaponDef(t.weapons.sidearm);
  Object.freeze(t.weapons);
  return Object.freeze(t);
})();

/** Frozen Vision P0 tuning preset. */
export const VISION_TUNING: Readonly<Tuning> = frozenVisionTuning;

/** Returns a tuning copy with `weaponId`'s mobility applied to the given slot (`V-GAME-004`). */
export function tuningWithWeaponMobility(
  weaponId: string,
  slot: 'primary' | 'sidearm' = 'primary',
  base: Readonly<Tuning> = VISION_TUNING,
): Tuning {
  const mobility = weaponMobility(weaponId);
  return {
    move: { ...base.move },
    weapons: {
      ...base.weapons,
      primary:
        slot === 'primary' ? { ...base.weapons.primary, mobility } : { ...base.weapons.primary },
      sidearm:
        slot === 'sidearm' ? { ...base.weapons.sidearm, mobility } : { ...base.weapons.sidearm },
    },
  };
}

/** Game mode identifiers for health-regeneration rules (`V-GAME-018`). */
export type GameModeId =
  | 'ffa'
  | 'tdm'
  | 'battle-royale'
  | 'br'
  | 'search-and-destroy'
  | 'snd'
  | 'last-stand'
  | 'sandbox'
  | 'free-roam';

/** True when health regenerates in `mode`; false in Battle Royale and Search & Destroy (`V-GAME-018`). */
export function regenEnabledForMode(mode: GameModeId | string): boolean {
  const norm = mode.trim().toLowerCase();
  if (
    norm === 'battle-royale' ||
    norm === 'br' ||
    norm === 'search-and-destroy' ||
    norm === 'snd'
  ) {
    return false;
  }
  return true;
}

/** Returns a tuning copy configured for `mode`'s health-regeneration rule (`V-GAME-018`). */
export function tuningForMode(
  mode: GameModeId | string,
  base: Readonly<Tuning> = VISION_TUNING,
): Tuning {
  return {
    move: { ...base.move, regenEnabled: regenEnabledForMode(mode) },
    weapons: {
      ...base.weapons,
      primary: { ...base.weapons.primary },
      sidearm: { ...base.weapons.sidearm },
    },
  };
}

/**
 * Computes time-to-kill in seconds from weapon tuning data (`V-GAME-003`, `V-WPN-009`).
 * One-shot kills return `0`; non-positive damage returns `Infinity`.
 */
export function computeTimeToKill(
  weapon: Pick<WeaponDef, 'damage' | 'rpm'>,
  targetHealth = DEFAULT_MOVE_TUNING.maxHealth,
  multiplier = 1,
): number {
  const hitDamage = weapon.damage * multiplier;
  if (!(hitDamage > 0) || !(weapon.rpm > 0)) return Number.POSITIVE_INFINITY;
  const shots = Math.ceil(targetHealth / hitDamage);
  if (shots <= 1) return 0;
  return ((shots - 1) * 60) / weapon.rpm;
}
