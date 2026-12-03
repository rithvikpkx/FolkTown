/**
 * Game tuning shared by the server and its clients. The defaults equal Saltline's constants; the
 * server sends its tuning in `welcome`, so clients predict with the server's numbers.
 */

import { DEFAULT_MOVE_TUNING, type MoveTuning } from './player.ts';
import { DEFAULT_WEAPON_TUNING, type WeaponTuning } from './weapons.ts';

export interface Tuning {
  /** Movement and health (player.ts). */
  move: MoveTuning;
  /** The two weapons (weapons.ts). */
  weapons: WeaponTuning;
}

/** Saltline's constants. Frozen: build a new object to change a value. */
export const DEFAULT_TUNING: Readonly<Tuning> = Object.freeze({
  move: DEFAULT_MOVE_TUNING,
  weapons: DEFAULT_WEAPON_TUNING,
});
