import { describe, expect, it } from 'vitest';
import {
  AUDIO_BUS_NAMES,
  applyAudioSettings,
  applyGraphicsPreset,
  applyGraphicsSettings,
  applyHudSettingsToDom,
  CROSSHAIR_COLOR_NAMES,
  CROSSHAIR_COLORS,
  CROSSHAIR_STYLES,
  CURRENT_SETTINGS_STORAGE_KEY,
  CURRENT_SETTINGS_VERSION,
  compressAudioTransient,
  createHudSettingsDom,
  createMinimalDomDocument,
  DEFAULT_SETTINGS,
  downmixStereoBuffers,
  GRAPHICS_CONTROL_KEYS,
  GRAPHICS_PRESET_NAMES,
  GRAPHICS_PRESETS,
  isValidGraphicsControlValues,
  loadSettings,
  MINIMAP_MODES,
  migrateSettings,
  mixStereoSample,
  requiresReload,
  resetAllSettings,
  resolveGraphicsPreset,
  saveSettings,
} from './settings.js';

class MemoryStorage {
  readonly map = new Map<string, string>();

  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.map.set(key, String(value));
  }

  removeItem(key: string): void {
    this.map.delete(key);
  }
}

function peakAbs(buf: Float32Array): number {
  let max = 0;
  for (let i = 0; i < buf.length; i++) {
    const a = Math.abs(buf[i] ?? 0);
    if (a > max) max = a;
  }
  return max;
}

describe('T-0043 · Graphics presets, audio/HUD settings applicators and versioned storage migration', () => {
  describe('[cpu] V-UI-011 · Graphics presets and live control application', () => {
    it('maps every preset (Low, Medium, High, Ultra, Auto) to defined, valid values for every individual control', () => {
      expect(GRAPHICS_PRESET_NAMES).toEqual(['low', 'medium', 'high', 'ultra', 'auto']);

      for (const presetName of ['low', 'medium', 'high', 'ultra'] as const) {
        const preset = GRAPHICS_PRESETS[presetName];
        expect(preset).toBeDefined();
        for (const controlKey of GRAPHICS_CONTROL_KEYS) {
          expect(preset[controlKey as keyof typeof preset]).toBeDefined();
        }
        expect(isValidGraphicsControlValues(preset)).toBe(true);

        const resolved = resolveGraphicsPreset(presetName);
        expect(isValidGraphicsControlValues(resolved)).toBe(true);
        expect(resolved.resolvedTier).toBe(presetName);
      }

      // Auto picks the highest preset holding >= 60 fps
      const autoM1 = resolveGraphicsPreset('auto', {
        presetMedianFps: { ultra: 41, high: 54, medium: 66, low: 98 },
      });
      expect(autoM1.preset).toBe('auto');
      expect(autoM1.resolvedTier).toBe('medium');
      expect(isValidGraphicsControlValues(autoM1)).toBe(true);

      const autoDesktop = resolveGraphicsPreset('auto', {
        presetMedianFps: { ultra: 64, high: 88, medium: 120, low: 165 },
      });
      expect(autoDesktop.resolvedTier).toBe('ultra');
      expect(isValidGraphicsControlValues(autoDesktop)).toBe(true);

      // Every option except renderBackend applies without a reload
      for (const key of GRAPHICS_CONTROL_KEYS) {
        expect(requiresReload(key)).toBe(false);
      }
      expect(requiresReload('renderBackend')).toBe(true);
      expect(requiresReload('graphics.renderBackend')).toBe(true);

      const appliedState: Record<string, unknown> = {};
      const liveHooks = {
        setRenderScale: (v: number) => {
          appliedState.renderScale = v;
        },
        setShadowQuality: (v: string) => {
          appliedState.shadowQuality = v;
        },
        setViewDistance: (v: string) => {
          appliedState.viewDistance = v;
        },
        setFoliageDensity: (v: number) => {
          appliedState.foliageDensity = v;
        },
        setReflections: (v: string) => {
          appliedState.reflections = v;
        },
        setPostProcessing: (v: boolean) => {
          appliedState.postProcessing = v;
        },
        setFpsCap: (v: number | string) => {
          appliedState.fpsCap = v;
        },
        setFpsCounter: (v: boolean) => {
          appliedState.fpsCounter = v;
        },
      };

      const expandedHigh = applyGraphicsPreset(DEFAULT_SETTINGS.graphics, 'high');
      const liveRes = applyGraphicsSettings(expandedHigh, liveHooks, 'webgl2');
      expect(liveRes.reloadRequired).toBe(false);
      expect(appliedState.renderScale).toBeCloseTo(0.9, 5);
      expect(appliedState.shadowQuality).toBe('high');
      expect(appliedState.foliageDensity).toBeCloseTo(0.8, 5);

      const backendChangeRes = applyGraphicsSettings(
        { ...expandedHigh, renderBackend: 'webgpu' },
        liveHooks,
        'webgl2',
      );
      expect(backendChangeRes.reloadRequired).toBe(true);
    });
  });

  describe('[cpu] V-UI-016 · Audio sliders, mono summing, and Night dynamic range', () => {
    it('sets each of the 6 audio sliders to 0 independently without altering any other bus', () => {
      expect(AUDIO_BUS_NAMES).toEqual([
        'master',
        'effects',
        'music',
        'ambience',
        'voice',
        'interface',
      ]);

      const baselineSliders = {
        master: 80,
        effects: 85,
        music: 60,
        ambience: 70,
        voice: 90,
        interface: 75,
        mono: false,
        muteWhenHidden: true,
        dynamicRange: 'full' as const,
      };

      for (const zeroedBus of AUDIO_BUS_NAMES) {
        const buses = {
          master: { gain: { value: 1 } },
          effects: { gain: { value: 1 } },
          music: { gain: { value: 1 } },
          ambience: { gain: { value: 1 } },
          voice: { gain: { value: 1 } },
          interface: { gain: { value: 1 } },
        };

        // First apply baseline across all 6 buses
        applyAudioSettings(baselineSliders, buses);

        // Now set ONLY `zeroedBus` to 0
        applyAudioSettings({ [zeroedBus]: 0 }, buses);

        for (const bus of AUDIO_BUS_NAMES) {
          const actualGain = buses[bus as keyof typeof buses].gain.value;
          if (bus === zeroedBus) {
            expect(actualGain).toBe(0);
          } else {
            const expected = baselineSliders[bus as keyof typeof baselineSliders];
            expect(actualGain).toBeCloseTo(Number(expected) / 100, 6);
          }
        }
      }
    });

    it('sums left and right channels equally in Mono mode and compresses loud transients by >= 6 dB in Night mode', () => {
      // Mono summing checks
      expect(mixStereoSample(0.8, -0.2, false)).toEqual([0.8, -0.2]);
      const [monoL, monoR] = mixStereoSample(0.8, -0.2, true);
      expect(monoL).toBeCloseTo(0.3, 6);
      expect(monoR).toBeCloseTo(0.3, 6);
      expect(monoL).toBe(monoR);

      const leftBuf = new Float32Array([1.0, 0.4, -0.6, 0.2]);
      const rightBuf = new Float32Array([0.0, -0.4, -0.2, 0.6]);
      const downmixed = downmixStereoBuffers(leftBuf, rightBuf, true);
      expect(downmixed.left).toEqual(downmixed.right);
      expect(downmixed.left[0]).toBeCloseTo(0.5, 6);
      expect(downmixed.left[1]).toBeCloseTo(0.0, 6);
      expect(downmixed.left[2]).toBeCloseTo(-0.4, 6);
      expect(downmixed.left[3]).toBeCloseTo(0.4, 6);

      const outputTarget = { output: { channelCount: 2, channelCountMode: 'max' } };
      applyAudioSettings({ mono: true }, outputTarget);
      expect(outputTarget.output.channelCount).toBe(1);

      // Night dynamic-range compression >= 6 dB on loud gunfire/explosion transient
      const sampleRate = 48_000;
      const gunshot = new Float32Array(Math.round(sampleRate * 0.12));
      for (let i = 0; i < gunshot.length; i++) {
        const t = i / sampleRate;
        // Loud gunshot/explosion impulse peaking near 0.96 (-0.35 dBFS)
        gunshot[i] = 0.96 * Math.exp(-t / 0.025) * Math.sin(2 * Math.PI * 180 * t + i * 0.37);
      }

      const fullOut = compressAudioTransient(gunshot, 'full', sampleRate);
      const nightOut = compressAudioTransient(gunshot, 'night', sampleRate);

      const fullPeakDb = 20 * Math.log10(peakAbs(fullOut));
      const nightPeakDb = 20 * Math.log10(peakAbs(nightOut));
      const reductionDb = fullPeakDb - nightPeakDb;
      expect(reductionDb).toBeGreaterThanOrEqual(6);
    });
  });

  describe('[cpu] V-UI-017 · HUD and crosshair DOM applicator', () => {
    it('updates computed styles, data attributes, and element visibility for every HUD and crosshair option', () => {
      expect(CROSSHAIR_COLOR_NAMES).toHaveLength(6);
      expect(CROSSHAIR_STYLES).toEqual(['dot', 'cross', 'circle']);
      expect(MINIMAP_MODES).toEqual(['rotating', 'north-up']);

      const doc = createMinimalDomDocument();
      const hud = createHudSettingsDom(doc);

      // Test all 3 crosshair styles
      for (const style of CROSSHAIR_STYLES) {
        applyHudSettingsToDom({ ...DEFAULT_SETTINGS.hud, crosshairStyle: style }, hud);
        expect(hud.crosshair.getAttribute('data-crosshair-style')).toBe(style);
        const computed = doc.getComputedStyle(hud.crosshair);
        expect(computed.borderRadius).toBe(style === 'cross' ? '0px' : '50%');
      }

      // Test crosshair size bounds (2..14 px) and opacity bounds (20..100%)
      for (const sizePx of [2, 8, 14]) {
        applyHudSettingsToDom({ ...DEFAULT_SETTINGS.hud, crosshairSizePx: sizePx }, hud);
        const computed = doc.getComputedStyle(hud.crosshair);
        expect(computed.width).toBe(`${sizePx}px`);
        expect(computed.height).toBe(`${sizePx}px`);
      }

      for (const opacity of [20, 65, 100]) {
        applyHudSettingsToDom({ ...DEFAULT_SETTINGS.hud, crosshairOpacity: opacity }, hud);
        expect(Number(doc.getComputedStyle(hud.crosshair).opacity)).toBeCloseTo(opacity / 100, 2);
      }

      // Test all 6 crosshair colour choices (including colour-blind-safe cyan & magenta)
      for (const colorName of CROSSHAIR_COLOR_NAMES) {
        applyHudSettingsToDom({ ...DEFAULT_SETTINGS.hud, crosshairColor: colorName }, hud);
        const expectedHex = CROSSHAIR_COLORS[colorName as keyof typeof CROSSHAIR_COLORS].hex;
        expect(doc.getComputedStyle(hud.crosshair).color).toBe(expectedHex);
        expect(hud.crosshair.getAttribute('data-crosshair-color')).toBe(colorName);
      }

      // Test HUD scale (75..150%) and minimap mode (rotating vs north-up)
      for (const scale of [75, 100, 125, 150]) {
        applyHudSettingsToDom({ ...DEFAULT_SETTINGS.hud, hudScale: scale }, hud);
        expect(doc.getComputedStyle(hud.root).transform).toBe(`scale(${(scale / 100).toFixed(2)})`);
        expect(doc.getComputedStyle(hud.root).getPropertyValue('--ft-hud-scale')).toBe(
          (scale / 100).toFixed(2),
        );
      }

      for (const mode of MINIMAP_MODES) {
        applyHudSettingsToDom({ ...DEFAULT_SETTINGS.hud, minimapMode: mode }, hud);
        expect(hud.minimap.getAttribute('data-minimap-mode')).toBe(mode);
      }

      // Test visibility toggles for nameplates, killFeed, and hints
      applyHudSettingsToDom(
        {
          ...DEFAULT_SETTINGS.hud,
          nameplates: false,
          killFeed: false,
          hints: false,
        },
        hud,
      );
      expect(doc.getComputedStyle(hud.nameplates).display).toBe('none');
      expect(doc.getComputedStyle(hud.killFeed).display).toBe('none');
      expect(doc.getComputedStyle(hud.hints).display).toBe('none');
      expect(hud.nameplates.hidden).toBe(true);
      expect(hud.killFeed.hidden).toBe(true);
      expect(hud.hints.hidden).toBe(true);

      applyHudSettingsToDom(
        {
          ...DEFAULT_SETTINGS.hud,
          nameplates: true,
          killFeed: true,
          hints: true,
        },
        hud,
      );
      expect(doc.getComputedStyle(hud.nameplates).display).toBe('block');
      expect(doc.getComputedStyle(hud.killFeed).display).toBe('block');
      expect(doc.getComputedStyle(hud.hints).display).toBe('block');
    });
  });

  describe('[cpu] V-UI-018 · Versioned localStorage forward migration and confirmed reset', () => {
    it('migrates a v1 settings blob into v2 preserving every v1 value while giving new keys defaults, and requires confirmation to reset', () => {
      const storage = new MemoryStorage();

      // Seed a v1 settings blob with custom user choices and omitted v2-only keys
      const v1Blob = {
        version: 1,
        graphics: {
          preset: 'high',
          resolutionScale: 84, // v1 alias for renderScale
          shadows: 'high', // v1 alias for shadowQuality
          viewDistance: 'far',
          reflections: 'high',
          bloom: false, // v1 alias for postProcessing
          fpsCap: 30,
          // foliageDensity and fpsCounter omitted in v1 -> must receive DEFAULT_SETTINGS values
        },
        audio: {
          master: 55,
          sfx: 70, // v1 alias for effects
          music: 25,
          ambience: 40,
          voiceRadio: 95, // v1 alias for voice
          ui: 65, // v1 alias for interface
          mono: true,
          // muteWhenHidden and dynamicRange omitted in v1 -> must receive DEFAULT_SETTINGS values
        },
        hud: {
          crosshairStyle: 'circle',
          crosshairSize: 10, // v1 alias for crosshairSizePx
          crosshairOpacity: 75,
          crosshairColor: 'cyan',
          hudScale: 120,
          nameplates: false,
          // minimapMode, killFeed, hints omitted in v1 -> must receive DEFAULT_SETTINGS values
        },
      };

      storage.setItem('folktown.settings.v1', JSON.stringify(v1Blob));
      expect(storage.getItem(CURRENT_SETTINGS_STORAGE_KEY)).toBeNull();

      const loaded = loadSettings(storage);
      expect(loaded.version).toBe(CURRENT_SETTINGS_VERSION);

      // Every v1 user value preserved
      expect(loaded.graphics.preset).toBe('high');
      expect(loaded.graphics.renderScale).toBe(84);
      expect(loaded.graphics.shadowQuality).toBe('high');
      expect(loaded.graphics.viewDistance).toBe('far');
      expect(loaded.graphics.reflections).toBe('high');
      expect(loaded.graphics.postProcessing).toBe(false);
      expect(loaded.graphics.fpsCap).toBe(30);

      expect(loaded.audio.master).toBe(55);
      expect(loaded.audio.effects).toBe(70);
      expect(loaded.audio.music).toBe(25);
      expect(loaded.audio.ambience).toBe(40);
      expect(loaded.audio.voice).toBe(95);
      expect(loaded.audio.interface).toBe(65);
      expect(loaded.audio.mono).toBe(true);

      expect(loaded.hud.crosshairStyle).toBe('circle');
      expect(loaded.hud.crosshairSizePx).toBe(10);
      expect(loaded.hud.crosshairOpacity).toBe(75);
      expect(loaded.hud.crosshairColor).toBe('cyan');
      expect(loaded.hud.hudScale).toBe(120);
      expect(loaded.hud.nameplates).toBe(false);

      // Every new v2 key got its default value
      expect(loaded.graphics.foliageDensity).toBe(DEFAULT_SETTINGS.graphics.foliageDensity);
      expect(loaded.graphics.fpsCounter).toBe(DEFAULT_SETTINGS.graphics.fpsCounter);
      expect(loaded.graphics.renderBackend).toBe(DEFAULT_SETTINGS.graphics.renderBackend);
      expect(loaded.audio.muteWhenHidden).toBe(DEFAULT_SETTINGS.audio.muteWhenHidden);
      expect(loaded.audio.dynamicRange).toBe(DEFAULT_SETTINGS.audio.dynamicRange);
      expect(loaded.hud.minimapMode).toBe(DEFAULT_SETTINGS.hud.minimapMode);
      expect(loaded.hud.killFeed).toBe(DEFAULT_SETTINGS.hud.killFeed);
      expect(loaded.hud.hints).toBe(DEFAULT_SETTINGS.hud.hints);

      // Persisted under folktown.settings.v2
      const savedV2Raw = storage.getItem(CURRENT_SETTINGS_STORAGE_KEY);
      expect(savedV2Raw).not.toBeNull();
      expect(JSON.parse(savedV2Raw ?? '{}')).toEqual(loaded);

      // Direct migrateSettings check too
      expect(migrateSettings(1, v1Blob)).toEqual(loaded);

      // Unconfirmed reset is a no-op
      const unconfirmed = resetAllSettings(storage, { confirmed: false });
      expect(unconfirmed.reset).toBe(false);
      expect(unconfirmed.settings.audio.master).toBe(55);

      // Confirmed reset restores DEFAULT_SETTINGS and persists to v2
      const confirmed = resetAllSettings(storage, { confirmed: true });
      expect(confirmed.reset).toBe(true);
      expect(confirmed.settings).toEqual(DEFAULT_SETTINGS);
      expect(loadSettings(storage)).toEqual(DEFAULT_SETTINGS);

      // Explicit saveSettings persists updates cleanly
      saveSettings(storage, {
        ...DEFAULT_SETTINGS,
        audio: { ...DEFAULT_SETTINGS.audio, master: 42 },
      });
      expect(loadSettings(storage).audio.master).toBe(42);
    });
  });
});
