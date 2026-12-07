import { describe, expect, it } from 'vitest';
import {
  AUDIBILITY_GAIN_THRESHOLD,
  BOT_ALERT_RADIUS_METERS,
  botAlertRadiusForSound,
  computeArenaGunfireGain,
  computeFootstepGain,
  computeOcclusionFilterHz,
  computeSpatialPan,
  createWebAudioFootstepBuffer,
  evaluateFootstepCue,
  FOOTSTEP_AUDIBLE_METERS,
  FOOTSTEP_SURFACES,
  generateSurfaceFootstepBuffer,
  getFootstepCueDescriptor,
  isGunfireAudibleInArena,
  maxAudibleFootstepDistance,
  normalizeFootstepSurface,
  SURFACE_FOOTSTEP_CUES,
  shouldAlertBotFromSound,
  UNOCCLUDED_FILTER_HZ,
} from './spatial-cues.js';

function measureThresholdDistanceByScan(
  gait: string,
  opts: { occluded?: boolean; lineOfSight?: boolean; wallCount?: number } = {},
): number {
  let maxAudible = 0;
  for (let cm = 0; cm <= 4_000; cm++) {
    const distance = cm / 100;
    const gain = computeFootstepGain({ distance, gait, ...opts });
    if (gain >= AUDIBILITY_GAIN_THRESHOLD) {
      maxAudible = distance;
    }
  }
  return maxAudible;
}

function rms(samples: Float32Array): number {
  let sumSq = 0;
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i] ?? 0;
    sumSq += s * s;
  }
  return Math.sqrt(sumSq / samples.length);
}

function zeroCrossingRate(samples: Float32Array): number {
  let crossings = 0;
  for (let i = 1; i < samples.length; i++) {
    const prev = samples[i - 1] ?? 0;
    const curr = samples[i] ?? 0;
    if ((prev >= 0 && curr < 0) || (prev < 0 && curr >= 0)) {
      crossings++;
    }
  }
  return crossings / (samples.length - 1);
}

describe('V-GAME-034 · Spatial audio cues', () => {
  describe('[cpu] enemy footstep audibility distances and 3D wall occlusion', () => {
    it('matches 30 m (sprint), 15 m (walk), and 5 m (crouch) audibility thresholds within 1 m', () => {
      expect(FOOTSTEP_AUDIBLE_METERS).toEqual({
        sprint: 30,
        walk: 15,
        crouch: 5,
      });

      const measuredSprint = measureThresholdDistanceByScan('sprint');
      const measuredWalk = measureThresholdDistanceByScan('walk');
      const measuredCrouch = measureThresholdDistanceByScan('crouch');

      expect(Math.abs(measuredSprint - 30)).toBeLessThanOrEqual(1);
      expect(Math.abs(measuredWalk - 15)).toBeLessThanOrEqual(1);
      expect(Math.abs(measuredCrouch - 5)).toBeLessThanOrEqual(1);

      expect(maxAudibleFootstepDistance('sprint')).toBeCloseTo(30, 5);
      expect(maxAudibleFootstepDistance('walk')).toBeCloseTo(15, 5);
      expect(maxAudibleFootstepDistance('crouch')).toBeCloseTo(5, 5);
      expect(maxAudibleFootstepDistance('stationary')).toBe(0);

      // Boundary checks +-1 m around 30 / 15 / 5 m
      expect(computeFootstepGain({ distance: 29, gait: 'sprint' })).toBeGreaterThan(
        AUDIBILITY_GAIN_THRESHOLD,
      );
      expect(computeFootstepGain({ distance: 30, gait: 'sprint' })).toBeCloseTo(
        AUDIBILITY_GAIN_THRESHOLD,
        6,
      );
      expect(computeFootstepGain({ distance: 31, gait: 'sprint' })).toBe(0);

      expect(computeFootstepGain({ distance: 14, gait: 'walk' })).toBeGreaterThan(
        AUDIBILITY_GAIN_THRESHOLD,
      );
      expect(computeFootstepGain({ distance: 15, gait: 'walk' })).toBeCloseTo(
        AUDIBILITY_GAIN_THRESHOLD,
        6,
      );
      expect(computeFootstepGain({ distance: 16, gait: 'walk' })).toBe(0);

      expect(computeFootstepGain({ distance: 4, gait: 'crouch' })).toBeGreaterThan(
        AUDIBILITY_GAIN_THRESHOLD,
      );
      expect(computeFootstepGain({ distance: 5, gait: 'crouch' })).toBeCloseTo(
        AUDIBILITY_GAIN_THRESHOLD,
        6,
      );
      expect(computeFootstepGain({ distance: 6, gait: 'crouch' })).toBe(0);
    });

    it('attenuates gain and applies low-pass filtering through walls while preserving 3D spatial pan', () => {
      const listenerPos = { x: 10, y: 1.7, z: 20 };
      const sourceRight = { x: 18, y: 1.7, z: 20 };
      const sourceLeft = { x: 2, y: 1.7, z: 20 };
      const sourceFront = { x: 10, y: 1.7, z: 12 };
      const sourceBehind = { x: 10, y: 1.7, z: 28 };
      const sourceAboveRight = { x: 14, y: 5.7, z: 16 };

      const panRight = computeSpatialPan(listenerPos, 0, sourceRight);
      const panLeft = computeSpatialPan(listenerPos, 0, sourceLeft);
      const panFront = computeSpatialPan(listenerPos, 0, sourceFront);
      const panBehind = computeSpatialPan(listenerPos, 0, sourceBehind);
      const panAboveRight = computeSpatialPan(listenerPos, 0, sourceAboveRight);

      expect(panRight.pan).toBeCloseTo(1, 6);
      expect(panLeft.pan).toBeCloseTo(-1, 6);
      expect(panFront.pan).toBeCloseTo(0, 6);
      expect(panFront.forward).toBeCloseTo(1, 6);
      expect(panBehind.pan).toBeCloseTo(0, 6);
      expect(panBehind.forward).toBeCloseTo(-1, 6);
      expect(panAboveRight.elevationRad).toBeGreaterThan(0.5);

      // Turning 90 deg left (yaw = +pi/2) puts -X ahead and -Z to the right
      const panTurned = computeSpatialPan(listenerPos, Math.PI / 2, sourceFront);
      expect(panTurned.pan).toBeCloseTo(1, 6);

      const clearCue = evaluateFootstepCue({
        listenerPos,
        listenerYaw: 0,
        sourcePos: sourceAboveRight,
        gait: 'walk',
        surface: 'wood',
        occluded: false,
        lineOfSight: true,
      });
      const occludedCue = evaluateFootstepCue({
        listenerPos,
        listenerYaw: 0,
        sourcePos: sourceAboveRight,
        gait: 'walk',
        surface: 'wood',
        lineOfSight: false,
      });
      const twoWallCue = evaluateFootstepCue({
        listenerPos,
        listenerYaw: 0,
        sourcePos: sourceAboveRight,
        gait: 'walk',
        surface: 'wood',
        occluded: true,
        wallCount: 2,
      });

      expect(clearCue.audible).toBe(true);
      expect(occludedCue.gain).toBeLessThan(clearCue.gain);
      expect(twoWallCue.gain).toBeLessThan(occludedCue.gain);

      expect(clearCue.filterHz).toBe(UNOCCLUDED_FILTER_HZ);
      expect(occludedCue.filterHz).toBeLessThan(2_000);
      expect(twoWallCue.filterHz).toBeLessThan(occludedCue.filterHz);
      expect(computeOcclusionFilterHz(5)).toBeGreaterThanOrEqual(280);

      // Wall occlusion preserves exact 3D stereo/HRTF pan vector
      expect(occludedCue.spatial).toEqual(clearCue.spatial);
      expect(twoWallCue.spatial).toEqual(clearCue.spatial);

      const occludedWalkMax = measureThresholdDistanceByScan('walk', { occluded: true });
      expect(occludedWalkMax).toBeLessThan(15);
      expect(
        Math.abs(occludedWalkMax - maxAudibleFootstepDistance('walk', { occluded: true })),
      ).toBeLessThan(0.02);
    });
  });

  describe('[cpu] 7 distinct surface footstep sets', () => {
    it('synthesizes distinct, deterministic procedural buffers for all 7 canonical surfaces and maps legacy concrete/asphalt tags', () => {
      expect(FOOTSTEP_SURFACES).toEqual([
        'stone',
        'grass',
        'wood',
        'metal',
        'tile',
        'carpet',
        'water',
      ]);

      expect(normalizeFootstepSurface('concrete')).toBe('stone');
      expect(normalizeFootstepSurface('asphalt')).toBe('stone');
      expect(normalizeFootstepSurface('TILE')).toBe('tile');
      expect(() => normalizeFootstepSurface('lava_plasma')).toThrow(RangeError);

      const buffersBySurface = new Map<string, Float32Array>();

      for (const surface of FOOTSTEP_SURFACES) {
        const cue = getFootstepCueDescriptor(surface);
        expect(cue).toBe(SURFACE_FOOTSTEP_CUES[surface as keyof typeof SURFACE_FOOTSTEP_CUES]);
        expect(cue.variants).toBeGreaterThanOrEqual(4);

        const v0 = generateSurfaceFootstepBuffer(surface, 0, 32_000);
        const v0Repeat = generateSurfaceFootstepBuffer(surface, 0, 32_000);
        const v1 = generateSurfaceFootstepBuffer(surface, 1, 32_000);

        expect(v0).toBeInstanceOf(Float32Array);
        expect(v0.length).toBeGreaterThan(3_000);
        expect(v0).toEqual(v0Repeat);

        let maxAbs = 0;
        let diffFromV1 = 0;
        let allFinite = true;
        const compareLen = Math.min(v0.length, v1.length);
        for (let i = 0; i < v0.length; i++) {
          const sample = v0[i] ?? 0;
          if (!Number.isFinite(sample)) allFinite = false;
          const abs = Math.abs(sample);
          if (abs > maxAbs) maxAbs = abs;
        }
        for (let i = 0; i < compareLen; i++) {
          diffFromV1 += Math.abs((v0[i] ?? 0) - (v1[i] ?? 0));
        }

        expect(allFinite).toBe(true);
        expect(maxAbs).toBeCloseTo(cue.peak, 4);
        expect(rms(v0)).toBeGreaterThan(0.02);
        expect(diffFromV1 / compareLen).toBeGreaterThan(0.005);
        expect(v0[0]).toBe(0);
        expect(v0[v0.length - 1]).toBe(0);

        buffersBySurface.set(surface, v0);
      }

      // Legacy concrete/asphalt aliases resolve cleanly to stone
      expect(generateSurfaceFootstepBuffer('concrete', 0, 32_000)).toEqual(
        buffersBySurface.get('stone'),
      );
      expect(generateSurfaceFootstepBuffer('asphalt', 2, 32_000)).toEqual(
        generateSurfaceFootstepBuffer('stone', 2, 32_000),
      );

      // Pairwise distinctness across all 21 pairs of the 7 surfaces
      for (let i = 0; i < FOOTSTEP_SURFACES.length; i++) {
        for (let j = i + 1; j < FOOTSTEP_SURFACES.length; j++) {
          const a = buffersBySurface.get(FOOTSTEP_SURFACES[i] ?? '');
          const b = buffersBySurface.get(FOOTSTEP_SURFACES[j] ?? '');
          if (!a || !b) throw new Error('missing synthesized buffer');
          const minLen = Math.min(a.length, b.length);
          let meanAbsDiff = 0;
          for (let k = 0; k < minLen; k++) {
            meanAbsDiff += Math.abs((a[k] ?? 0) - (b[k] ?? 0));
          }
          meanAbsDiff /= minLen;
          expect(meanAbsDiff).toBeGreaterThan(0.02);
        }
      }

      // Spectral sanity: carpet is heavily damped compared to bright ceramic tile
      const carpetBuf = buffersBySurface.get('carpet');
      const tileBuf = buffersBySurface.get('tile');
      if (!carpetBuf || !tileBuf) throw new Error('missing carpet/tile buffer');
      expect(zeroCrossingRate(carpetBuf)).toBeLessThan(zeroCrossingRate(tileBuf));

      // WebAudio AudioBuffer wrapper
      const mockCtx = {
        sampleRate: 32_000,
        createBuffer(channels: number, length: number, sr: number) {
          const data = new Float32Array(length);
          return {
            numberOfChannels: channels,
            length,
            sampleRate: sr,
            getChannelData: () => data,
          };
        },
      };
      const wrapped = createWebAudioFootstepBuffer(mockCtx, 'metal', 0);
      expect(wrapped.sampleRate).toBe(32_000);
      expect(wrapped.getChannelData(0)).toEqual(buffersBySurface.get('metal'));
    });
  });

  describe('[cpu] arena gunfire audibility and bot-alert distance rules', () => {
    it('alerts bots at 44 m but not 46 m for unsuppressed rifle gunfire, and at 14 m but not 16 m for hammer/quiet weapons', () => {
      expect(BOT_ALERT_RADIUS_METERS).toEqual({
        unsuppressed: 45,
        quiet: 15,
      });

      expect(botAlertRadiusForSound({ weaponId: 'm4a1' })).toBe(45);
      expect(botAlertRadiusForSound({ weaponId: 'hammer' })).toBe(15);
      expect(botAlertRadiusForSound({ weaponId: 'm4a1', suppressed: true })).toBe(15);
      expect(botAlertRadiusForSound({ weaponId: 'm17', isMelee: true })).toBe(15);

      // Required V-GAME-034 acceptance probes:
      // Rifle shot at 44 m alerts a bot; at 46 m it does not
      expect(shouldAlertBotFromSound({ weaponId: 'm4a1', distance: 44 })).toBe(true);
      expect(shouldAlertBotFromSound({ weaponId: 'm4a1', distance: 45 })).toBe(true);
      expect(shouldAlertBotFromSound({ weaponId: 'm4a1', distance: 46 })).toBe(false);

      // Hammer strike at 16 m does not alert; at 14 m it alerts
      expect(shouldAlertBotFromSound({ weaponId: 'hammer', isMelee: true, distance: 16 })).toBe(
        false,
      );
      expect(shouldAlertBotFromSound({ weaponId: 'hammer', distance: 16 })).toBe(false);
      expect(shouldAlertBotFromSound({ weaponId: 'hammer', distance: 14 })).toBe(true);

      // Suppressed shot at 14 m alerts; at 16 m does not
      expect(shouldAlertBotFromSound({ weaponId: 'm4a1', suppressed: true, distance: 14 })).toBe(
        true,
      );
      expect(shouldAlertBotFromSound({ weaponId: 'm4a1', suppressed: true, distance: 16 })).toBe(
        false,
      );

      // Unsuppressed gunfire is audible to players across the whole arena
      expect(isGunfireAudibleInArena({ weaponId: 'm4a1', distance: 450, arenaRadius: 500 })).toBe(
        true,
      );
      expect(
        computeArenaGunfireGain({ weaponId: 'm4a1', distance: 500, arenaRadius: 500 }),
      ).toBeGreaterThanOrEqual(AUDIBILITY_GAIN_THRESHOLD);
      expect(isGunfireAudibleInArena({ weaponId: 'm4a1', distance: 520, arenaRadius: 500 })).toBe(
        false,
      );
      expect(isGunfireAudibleInArena({ weaponId: 'hammer', distance: 25, arenaRadius: 500 })).toBe(
        false,
      );
    });
  });
});
