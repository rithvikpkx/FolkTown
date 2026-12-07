import { describe, expect, it } from 'vitest';
import {
  FOOTSTEP_GAITS,
  FOOTSTEP_MUFFLED_SURFACE_SCALE,
  FOOTSTEP_MUFFLED_SURFACES,
  FOOTSTEP_RANGE_BY_GAIT_M,
  FOOTSTEP_SURFACES,
  isFootstepSurface,
  isMuffledFootstepSurface,
  isRemoteFootstepAudible,
  LEGACY_WEAPON_SLOT_IDS,
  PISTOL_AUDIBLE_RANGE_M,
  RIFLE_AUDIBLE_RANGE_M,
  remoteFootstepAudibleRangeM,
  WEAPON_AUDIBLE_RANGE_M,
  WEAPON_DISTANT_CROSSFADE_M,
  WEAPON_ROSTER_IDS,
  weaponAudibleRangeM,
} from '../../src/net/index.ts';

describe('shared audio audible-range constants (V-AUD-007, V-AUD-012, V-AUD-013)', () => {
  it('defines rifle (600 m), pistol (300 m), distant crossfade (150 m), and all 19 roster + legacy weapons (V-AUD-007)', () => {
    expect(RIFLE_AUDIBLE_RANGE_M).toBe(600);
    expect(PISTOL_AUDIBLE_RANGE_M).toBe(300);
    expect(WEAPON_DISTANT_CROSSFADE_M).toBe(150);
    expect(WEAPON_ROSTER_IDS).toHaveLength(19);

    for (const id of WEAPON_ROSTER_IDS) {
      const range = weaponAudibleRangeM(id);
      expect(range).toBeGreaterThan(0);
      expect(range).toBe(WEAPON_AUDIBLE_RANGE_M[id]);
    }
    for (const id of LEGACY_WEAPON_SLOT_IDS) {
      expect(weaponAudibleRangeM(id)).toBe(WEAPON_AUDIBLE_RANGE_M[id]);
    }

    expect(weaponAudibleRangeM('m4a1')).toBe(600);
    expect(weaponAudibleRangeM('M4A1')).toBe(600);
    expect(weaponAudibleRangeM('akm')).toBe(600);
    expect(weaponAudibleRangeM('m249')).toBe(600);
    expect(weaponAudibleRangeM('mk14')).toBe(600);
    expect(weaponAudibleRangeM('m24')).toBe(600);
    expect(weaponAudibleRangeM('m82')).toBe(600);
    expect(weaponAudibleRangeM('m17')).toBe(300);
    expect(weaponAudibleRangeM('g18')).toBe(300);
    expect(weaponAudibleRangeM('r686')).toBe(300);
    expect(weaponAudibleRangeM('mp5')).toBe(300);
    expect(weaponAudibleRangeM('p90')).toBe(300);

    expect(() => weaponAudibleRangeM('')).toThrow(RangeError);
    expect(() => weaponAudibleRangeM('phaser')).toThrow(RangeError);
  });

  it('defines all 13 canonical footstep surfaces and exact ±1 m remote audibility boundaries including 20% snow/grass reduction (V-AUD-012, V-AUD-013)', () => {
    expect(FOOTSTEP_SURFACES).toEqual([
      'concrete',
      'brick_pavers',
      'asphalt',
      'grass',
      'dirt_mulch',
      'gravel',
      'wood',
      'metal_grating',
      'tile_linoleum',
      'carpet',
      'shallow_water',
      'snow',
      'leaves',
    ]);
    expect(FOOTSTEP_GAITS).toEqual(['stationary', 'crouch', 'walk', 'sprint']);
    expect(FOOTSTEP_RANGE_BY_GAIT_M).toEqual({
      stationary: 0,
      crouch: 5,
      walk: 15,
      sprint: 30,
    });
    expect(FOOTSTEP_MUFFLED_SURFACES).toEqual(['snow', 'grass']);
    expect(FOOTSTEP_MUFFLED_SURFACE_SCALE).toBe(0.8);

    for (const surface of FOOTSTEP_SURFACES) {
      expect(isFootstepSurface(surface)).toBe(true);
      const muffled = surface === 'snow' || surface === 'grass';
      expect(isMuffledFootstepSurface(surface)).toBe(muffled);

      const expectedSprint = muffled ? 24 : 30;
      const expectedWalk = muffled ? 12 : 15;
      const expectedCrouch = muffled ? 4 : 5;

      expect(remoteFootstepAudibleRangeM('sprint', surface)).toBe(expectedSprint);
      expect(remoteFootstepAudibleRangeM('walk', surface)).toBe(expectedWalk);
      expect(remoteFootstepAudibleRangeM('crouch', surface)).toBe(expectedCrouch);
      expect(remoteFootstepAudibleRangeM('stationary', surface)).toBe(0);

      // Sprint boundary ±1 m
      expect(isRemoteFootstepAudible(expectedSprint - 1, 'sprint', surface)).toBe(true);
      expect(isRemoteFootstepAudible(expectedSprint, 'sprint', surface)).toBe(true);
      expect(isRemoteFootstepAudible(expectedSprint + 1, 'sprint', surface)).toBe(false);

      // Walk boundary ±1 m
      expect(isRemoteFootstepAudible(expectedWalk - 1, 'walk', surface)).toBe(true);
      expect(isRemoteFootstepAudible(expectedWalk, 'walk', surface)).toBe(true);
      expect(isRemoteFootstepAudible(expectedWalk + 1, 'walk', surface)).toBe(false);

      // Crouch boundary ±1 m
      expect(isRemoteFootstepAudible(expectedCrouch - 1, 'crouch', surface)).toBe(true);
      expect(isRemoteFootstepAudible(expectedCrouch, 'crouch', surface)).toBe(true);
      expect(isRemoteFootstepAudible(expectedCrouch + 1, 'crouch', surface)).toBe(false);

      // Stationary is silent at every distance (0 m and +1 m)
      expect(isRemoteFootstepAudible(0, 'stationary', surface)).toBe(false);
      expect(isRemoteFootstepAudible(1, 'stationary', surface)).toBe(false);
      expect(isRemoteFootstepAudible(-1, 'sprint', surface)).toBe(false);
    }

    expect(isFootstepSurface('lava')).toBe(false);
    expect(() =>
      remoteFootstepAudibleRangeM(
        'sprint',
        'lava' as unknown as (typeof FOOTSTEP_SURFACES)[number],
      ),
    ).toThrow(RangeError);
  });
});
