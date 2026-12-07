import { describe, expect, it } from 'vitest';
import { BM, jr, UM } from './common.js';
import {
  clampRenderScale,
  computeRenderBufferSize,
  createQualityGate,
  DYNAMIC_SCALE_MAX,
  DYNAMIC_SCALE_MIN,
  detectDefaultQuality,
  needsShaderRecompile,
  QUALITY_PIXEL_CAPS,
  stepAutoQuality,
} from './render.js';

describe('render quality auto-detect, pixel budgets, and shader-safe tier gate', () => {
  it('picks Medium on first visit for spoofed Apple M1 GPU strings at 1440x900 (V-PERF-001)', () => {
    expect(
      detectDefaultQuality({
        rendererString: 'ANGLE (Apple, Apple M1, OpenGL 4.1)',
        width: 1440,
        height: 900,
        deviceMemory: 16,
      }),
    ).toBe('medium');

    expect(
      detectDefaultQuality({
        rendererString: 'ANGLE (Apple, ANGLE Metal Renderer: Apple M1, Unspecified Version)',
        width: 1440,
        height: 900,
        deviceMemory: 8,
      }),
    ).toBe('medium');

    expect(
      detectDefaultQuality({
        rendererString: 'Apple M1',
        width: 1440,
        height: 900,
      }),
    ).toBe('medium');

    // Safari privacy-masked Apple GPU string on baseline 1440x900 screen
    expect(
      detectDefaultQuality({
        rendererString: 'Apple GPU',
        width: 1440,
        height: 900,
      }),
    ).toBe('medium');

    // boot.js UM() first-visit helper returns full Medium preset on Apple M1
    const preset = UM('', {
      rendererString: 'ANGLE (Apple, Apple M1, OpenGL 4.1)',
      width: 1440,
      height: 900,
    });
    expect(preset.name).toBe('medium');
    expect(preset.shadow).toBe(2048);

    // GPU verifier / discrete desktop hardware picks High; Intel Iris Xe / mobile picks Low
    expect(
      detectDefaultQuality({
        rendererString: 'ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Pro, Unspecified Version)',
        width: 1728,
        height: 1117,
      }),
    ).toBe('high');
    expect(
      detectDefaultQuality({
        rendererString: 'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11)',
        width: 1920,
        height: 1080,
      }),
    ).toBe('low');
    expect(
      detectDefaultQuality({
        rendererString: 'Apple GPU',
        userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile',
        maxTouchPoints: 5,
        width: 390,
        height: 844,
      }),
    ).toBe('low');
  });

  it('enforces the 4 tier pixel caps and clamps dynamic render scale to 0.6-1.0 (V-PERF-023)', () => {
    expect(QUALITY_PIXEL_CAPS).toEqual({
      low: 1_000_000,
      medium: 1_500_000,
      high: 2_300_000,
      ultra: 3_700_000,
    });
    expect(DYNAMIC_SCALE_MIN).toBe(0.6);
    expect(DYNAMIC_SCALE_MAX).toBe(1.0);

    expect(clampRenderScale(0.2)).toBe(0.6);
    expect(clampRenderScale(0.59)).toBe(0.6);
    expect(clampRenderScale(0.6)).toBe(0.6);
    expect(clampRenderScale(0.85)).toBe(0.85);
    expect(clampRenderScale(1.0)).toBe(1.0);
    expect(clampRenderScale(1.4)).toBe(1.0);
    expect(clampRenderScale(Number.NaN)).toBe(1.0);

    const viewports = [
      [1440, 900, 1],
      [1440, 900, 2],
      [2560, 1440, 2],
      [3840, 2160, 2],
    ] as const;

    for (const tier of ['low', 'medium', 'high', 'ultra'] as const) {
      const cap = QUALITY_PIXEL_CAPS[tier];
      for (const [w, h, dpr] of viewports) {
        const full = computeRenderBufferSize(w, h, dpr, tier, 1.0);
        expect(full.pixels).toBeLessThanOrEqual(cap);
        expect(full.width * full.height).toBe(full.pixels);

        const belowMin = computeRenderBufferSize(w, h, dpr, tier, 0.25);
        expect(belowMin.clampedDynScale).toBe(0.6);
        expect(belowMin.pixels).toBeLessThanOrEqual(cap);
      }
    }
  });

  it('steps down Ultra -> High -> Medium -> Low after holding the 0.6 scale floor and emits quality:auto (V-PERF-010, V-PERF-023)', () => {
    const events = BM();
    const notices: string[] = [];
    events.on('quality:auto', (ev: { name: string }) => notices.push(ev.name));

    let currentTier = 'ultra';
    const state = { scale: 1.0, upDelay: 4, upWait: 4, floorHits: 0, settle: 0 };

    // Feed heavy 38 ms windows until all tier step-downs complete
    for (let i = 0; i < 24; i++) {
      const res = stepAutoQuality(state, 38, currentTier);
      expect(state.scale).toBeGreaterThanOrEqual(0.6);
      expect(state.scale).toBeLessThanOrEqual(1.0);
      if (res.droppedTo) {
        currentTier = res.droppedTo;
        events.emit('quality:auto', { name: res.droppedTo });
      }
    }

    expect(notices).toEqual(['high', 'medium', 'low']);
    expect(currentTier).toBe('low');
    expect(state.scale).toBe(0.6);
  });

  it('defers shader-changing setQuality calls during active play until respawn or menu (V-PERF-021)', () => {
    expect(needsShaderRecompile(jr.medium, jr.high)).toBe(true);
    expect(needsShaderRecompile(jr.high, jr.ultra)).toBe(true);
    expect(needsShaderRecompile(jr.medium, { ...jr.medium, scale: 0.75, motionBlur: true })).toBe(
      false,
    );

    const events = BM();
    let activeQuality = { ...jr.medium };
    let gameState = 'playing';
    const applied: string[] = [];

    const gate = createQualityGate({
      getQuality: () => activeQuality,
      isPlaying: () => gameState === 'playing',
      applyNow: (q: typeof jr.medium) => {
        activeQuality = q;
        applied.push(q.name);
      },
      events,
    });

    // 1. Shader-defining change during active play is queued, not compiled mid-fight
    const r1 = gate.setQuality(jr.high);
    expect(r1.deferred).toBe(true);
    expect(r1.applied).toBe(false);
    expect(activeQuality.name).toBe('medium');
    expect(applied).toEqual([]);
    expect(gate.getPending()?.name).toBe('high');

    // Flush on player:respawn
    events.emit('player:respawn', {});
    expect(activeQuality.name).toBe('high');
    expect(applied).toEqual(['high']);
    expect(gate.getPending()).toBeNull();

    // 2. Queue another shader-defining change during play and flush on menu:open
    const r2 = gate.setQuality(jr.low);
    expect(r2.deferred).toBe(true);
    expect(activeQuality.name).toBe('high');
    events.emit('menu:open', {});
    expect(activeQuality.name).toBe('low');
    expect(applied).toEqual(['high', 'low']);

    // 3. Queue during play and flush on match:start
    expect(gate.setQuality(jr.ultra).deferred).toBe(true);
    events.emit('match:start', { mode: 'ffa' });
    expect(activeQuality.name).toBe('ultra');

    // 4. Non-shader change during play applies immediately
    const nonShader = { ...jr.ultra, motionBlur: false, scale: 0.9 };
    const r4 = gate.setQuality(nonShader);
    expect(r4.applied).toBe(true);
    expect(r4.deferred).toBe(false);
    expect(activeQuality.motionBlur).toBe(false);

    // 5. While paused or on title menu, shader-defining change applies immediately
    gameState = 'paused';
    const r5 = gate.setQuality(jr.medium);
    expect(r5.applied).toBe(true);
    expect(r5.deferred).toBe(false);
    expect(activeQuality.name).toBe('medium');
  });
});
