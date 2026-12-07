import { describe, expect, it } from 'vitest';
import {
  computeDopplerPitch,
  createAudioBusGraph,
  createAudioLifecycleController,
  createHeadlessAudioContext,
  createWorldSoundSource,
  EFFECTS_SUB_BUS_NAMES,
  MAX_TRUE_PEAK_DBTP,
  measureLoudness,
  renderOfflineMatchAudio,
  TOP_LEVEL_BUS_NAMES,
  VISIBILITY_FADE_SECONDS,
  WORLD_SOUND_CATEGORIES,
  WORLD_SOUND_CATEGORY_NAMES,
} from './bus-graph.js';

function createMockEventTarget() {
  const listeners = new Map<string, Set<(event: unknown) => void>>();
  return {
    addEventListener(type: string, fn: (event: unknown) => void) {
      let set = listeners.get(type);
      if (!set) {
        set = new Set();
        listeners.set(type, set);
      }
      set.add(fn);
    },
    removeEventListener(type: string, fn: (event: unknown) => void) {
      listeners.get(type)?.delete(fn);
    },
    dispatchEvent(type: string, detail: Record<string, unknown> = {}) {
      const set = listeners.get(type);
      if (!set) return;
      for (const fn of Array.from(set)) {
        fn({ type, ...detail });
      }
    },
  };
}

describe('T-0041 · Web Audio bus graph, -16 LUFS limiter, HRTF panners and focus lifecycle', () => {
  describe('[cpu] V-AUD-002 · Bus hierarchy, compressor/limiter, and -16 +- 2 LUFS offline match render', () => {
    it('routes Effects (gun, near, tail, world), Ambience, Music, Voice, and Interface through masterCompressor and masterLimiter', () => {
      const ctx = createHeadlessAudioContext();
      const graph = createAudioBusGraph(ctx);

      // Every effects sub-bus connects into `effects`
      for (const sub of EFFECTS_SUB_BUS_NAMES) {
        const subNode = graph.effectsSubBuses[sub as keyof typeof graph.effectsSubBuses];
        expect(subNode.connections).toContain(graph.buses.effects);
      }

      // Every top-level bus connects into `masterCompressor`
      for (const top of TOP_LEVEL_BUS_NAMES) {
        const busNode = graph.getBusNode(top);
        expect(busNode.connections).toContain(graph.masterCompressor);
      }
      expect(graph.getBusNode('voice_radio')).toBe(graph.buses.voice);
      expect(() => graph.getBusNode('nonexistent_bus')).toThrow(RangeError);

      // Master chain: masterCompressor -> makeupGain -> masterLimiter -> brickwallShaper -> masterGain -> destination
      expect(graph.masterCompressor.connections).toContain(graph.makeupGain);
      expect(graph.makeupGain.connections).toContain(graph.masterLimiter);
      expect(graph.masterLimiter.connections).toContain(graph.brickwallShaper);
      expect(graph.brickwallShaper?.connections).toContain(graph.masterGain);
      expect(graph.masterGain.connections).toContain(ctx.destination);
    });

    it('renders a 2-minute busy TDM match through the graph at -16 +- 2 LUFS, true peak <= -1 dBTP, and 0 full-scale samples', () => {
      // Verify BS.1770-4 meter accuracy on a 997 Hz reference sine at 48 kHz
      const srRef = 48_000;
      const refTone = new Float32Array(srRef * 2);
      const amp = 10 ** (-16 / 20);
      for (let i = 0; i < refTone.length; i++) {
        refTone[i] = amp * Math.sin((2 * Math.PI * 997 * i) / srRef);
      }
      const refMetrics = measureLoudness(refTone, refTone, srRef);
      expect(refMetrics.integratedLufs).toBeGreaterThan(-17.5);
      expect(refMetrics.integratedLufs).toBeLessThan(-14.5);

      // Full 120-second (2-minute) busy TDM offline match render at 48 kHz
      const render = renderOfflineMatchAudio({
        durationSec: 120,
        sampleRate: 48_000,
      });

      expect(render.durationSec).toBe(120);
      expect(render.left.length).toBe(120 * 48_000);
      expect(render.right.length).toBe(120 * 48_000);

      // Integrated loudness within -16 +- 2 LUFS ([-18, -14] LUFS)
      expect(render.integratedLufs).toBeGreaterThanOrEqual(-18.0);
      expect(render.integratedLufs).toBeLessThanOrEqual(-14.0);

      // True peak <= -1.0 dBTP and 0 samples at full scale
      expect(render.truePeakDbtp).toBeLessThanOrEqual(MAX_TRUE_PEAK_DBTP);
      expect(render.clippedSamples).toBe(0);
    });
  });

  describe('[cpu] V-AUD-004 · HRTF spatial panner, category distance curves, front/back filtering, and Doppler', () => {
    it('creates every world sound category with an HRTF PannerNode, category distance curve, front-vs-back filtering, and vehicle/aircraft Doppler', () => {
      const ctx = createHeadlessAudioContext();
      const graph = createAudioBusGraph(ctx);

      expect(WORLD_SOUND_CATEGORY_NAMES.length).toBeGreaterThanOrEqual(10);

      for (const category of WORLD_SOUND_CATEGORY_NAMES) {
        const spec = WORLD_SOUND_CATEGORIES[category as keyof typeof WORLD_SOUND_CATEGORIES];
        const source = createWorldSoundSource(graph, category, {
          sourcePos: { x: 12, y: 1.5, z: -20 },
        });

        expect(source.panner.panningModel).toBe('HRTF');
        expect(source.panner.distanceModel).toBe(spec.distanceModel);
        expect(source.panner.refDistance).toBe(spec.refDistance);
        expect(source.panner.maxDistance).toBe(spec.maxDistance);
        expect(source.panner.rolloffFactor).toBe(spec.rolloffFactor);
        expect(source.panner.positionX.value).toBe(12);
        expect(source.panner.positionY.value).toBe(1.5);
        expect(source.panner.positionZ.value).toBe(-20);

        source.disconnect();
      }

      expect(() => createWorldSoundSource(graph, 'unknown_category')).toThrow(RangeError);

      // Front vs back mirror-image spectral filtering check
      const gunshotFront = createWorldSoundSource(graph, 'gun_near', {
        listenerPos: { x: 0, y: 1.7, z: 0 },
        listenerForward: { x: 0, y: 0, z: -1 },
        sourcePos: { x: 6, y: 1.7, z: -15 },
      });
      const gunshotRearMirror = createWorldSoundSource(graph, 'gun_near', {
        listenerPos: { x: 0, y: 1.7, z: 0 },
        listenerForward: { x: 0, y: 0, z: -1 },
        sourcePos: { x: 6, y: 1.7, z: 15 },
      });

      expect(gunshotFront.frontBackFilter.type).toBe('lowpass');
      expect(gunshotFront.frontBackFilter.frequency.value).toBeGreaterThan(15_000);
      expect(gunshotRearMirror.frontBackFilter.frequency.value).toBeLessThan(7_000);
      expect(
        gunshotFront.frontBackFilter.frequency.value -
          gunshotRearMirror.frontBackFilter.frequency.value,
      ).toBeGreaterThan(8_000);
      expect(gunshotFront.dopplerPitch).toBe(1.0);

      // Doppler shift on vehicles and aircraft (approaching > 1.0, receding < 1.0)
      const approachingVehicle = createWorldSoundSource(graph, 'vehicle', {
        listenerPos: { x: 0, y: 0, z: 0 },
        listenerVel: { x: 0, y: 0, z: 0 },
        sourcePos: { x: 0, y: 0, z: -40 },
        sourceVel: { x: 0, y: 0, z: 22 },
      });
      expect(approachingVehicle.dopplerPitch).toBeGreaterThan(1.05);
      expect(approachingVehicle.sourceNode.playbackRate.value).toBeCloseTo(
        approachingVehicle.dopplerPitch,
        6,
      );

      const recedingAircraft = createWorldSoundSource(graph, 'aircraft', {
        listenerPos: { x: 0, y: 0, z: 0 },
        listenerVel: { x: 0, y: 0, z: 0 },
        sourcePos: { x: 0, y: 120, z: 200 },
        sourceVel: { x: 0, y: 0, z: 55 },
      });
      expect(recedingAircraft.dopplerPitch).toBeLessThan(0.9);
      expect(recedingAircraft.sourceNode.playbackRate.value).toBeCloseTo(
        recedingAircraft.dopplerPitch,
        6,
      );

      expect(
        computeDopplerPitch({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }),
      ).toBe(1.0);
    });
  });

  describe('[cpu] V-AUD-022 · First-gesture unlock, 200 ms visibility fade, and interrupted recovery', () => {
    it('keeps context suspended before first gesture, unlocks on gesture, fades masterGain to 0 within 200 ms on hidden, and recovers from interrupted state', () => {
      const ctx = createHeadlessAudioContext({ initialState: 'suspended' });
      const graph = createAudioBusGraph(ctx, { masterGain: 0.85 });

      const gestureBus = createMockEventTarget();
      const docEvents = createMockEventTarget();
      const winEvents = createMockEventTarget();
      const mockDoc = {
        visibilityState: 'visible',
        addEventListener: docEvents.addEventListener.bind(docEvents),
        removeEventListener: docEvents.removeEventListener.bind(docEvents),
      };

      const lifecycle = createAudioLifecycleController(graph, {
        gestureTarget: gestureBus,
        document: mockDoc,
        window: winEvents,
        muteWhenHidden: true,
        masterVolume: 0.85,
      });

      // Before first user gesture: nothing plays, resume() never called even on focus/statechange
      let playedCount = 0;
      expect(lifecycle.isUnlocked).toBe(false);
      expect(lifecycle.canPlay()).toBe(false);
      expect(lifecycle.playGuarded(() => playedCount++)).toBe(false);
      expect(playedCount).toBe(0);

      winEvents.dispatchEvent('focus');
      ctx.dispatchStateChange();
      expect(ctx.resumeCount).toBe(0);
      expect(ctx.state).toBe('suspended');

      // First user gesture unlocks and resumes AudioContext
      gestureBus.dispatchEvent('pointerdown');
      expect(lifecycle.isUnlocked).toBe(true);
      expect(ctx.resumeCount).toBe(1);
      expect(ctx.state).toBe('running');
      expect(lifecycle.canPlay()).toBe(true);
      expect(lifecycle.playGuarded(() => playedCount++)).toBe(true);
      expect(playedCount).toBe(1);

      // Tab hidden with muteWhenHidden = true -> ramps masterGain to 0 within 200 ms
      ctx.currentTime = 10.0;
      mockDoc.visibilityState = 'hidden';
      docEvents.dispatchEvent('visibilitychange');

      const rampEvents = graph.masterGain.gain.events.filter(
        (e: { type: string }) => e.type === 'linearRampToValueAtTime',
      );
      const hideRamp = rampEvents[rampEvents.length - 1];
      expect(hideRamp).toBeDefined();
      expect(hideRamp?.value).toBe(0);
      expect(hideRamp?.endTime).toBeCloseTo(10.0 + VISIBILITY_FADE_SECONDS, 6);
      expect((hideRamp?.endTime ?? 0) - 10.0).toBeLessThanOrEqual(0.200001);
      expect(graph.masterGain.gain.valueAtTime(10.1)).toBeCloseTo(0.425, 4);
      expect(graph.masterGain.gain.valueAtTime(10.2)).toBe(0);

      // Tab visible -> fades back to 0.85 over 200 ms
      ctx.currentTime = 15.0;
      mockDoc.visibilityState = 'visible';
      docEvents.dispatchEvent('visibilitychange');
      expect(graph.masterGain.gain.valueAtTime(15.2)).toBeCloseTo(0.85, 5);

      // When muteWhenHidden is false -> hiding tab leaves masterGain untouched
      lifecycle.setMuteWhenHidden(false);
      ctx.currentTime = 20.0;
      mockDoc.visibilityState = 'hidden';
      docEvents.dispatchEvent('visibilitychange');
      expect(graph.masterGain.gain.value).toBeCloseTo(0.85, 5);
      mockDoc.visibilityState = 'visible';
      docEvents.dispatchEvent('visibilitychange');

      // Post-gesture 'interrupted' and 'suspended' transitions recover automatically
      const resumesBeforeInterrupt = ctx.resumeCount;
      ctx.setInterruptedState('interrupted');
      expect(ctx.state).toBe('running');
      expect(ctx.resumeCount).toBeGreaterThan(resumesBeforeInterrupt);

      const resumesBeforeSuspend = ctx.resumeCount;
      ctx.setInterruptedState('suspended');
      expect(ctx.state).toBe('running');
      expect(ctx.resumeCount).toBeGreaterThan(resumesBeforeSuspend);

      lifecycle.dispose();
    });
  });
});
