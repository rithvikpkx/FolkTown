import { describe, expect, it } from 'vitest';
import {
  applyGamepadLook,
  applyMouseLookDelta,
  clampLookSettings,
  computeCameraProjectionForHorizontalFov,
  createKeyRemapController,
  createMinimalLookDomDocument,
  createSensitivityControlDom,
  DEFAULT_HFOV_DEG,
  DEFAULT_V_UI_014_BINDINGS,
  extractHorizontalFovDeg,
  formatInputGlyph,
  PITCH_LIMIT_RAD,
  requestRawPointerLock,
  V_UI_014_ACTIONS,
} from './look-and-prompts.js';

function partitionTotalDelta(total: number, parts: number): number[] {
  const weights: number[] = [];
  let sumW = 0;
  for (let i = 0; i < parts; i++) {
    const w = 1 + 0.6 * Math.sin(i * 1.7 + 0.3);
    weights.push(w);
    sumW += w;
  }
  const slices = weights.map((w) => (total * w) / sumW);
  const partialSum = slices.slice(0, -1).reduce((a, b) => a + b, 0);
  slices[slices.length - 1] = total - partialSum;
  return slices;
}

describe('T-0047 · Raw look input, ADS sensitivity, constant horizontal FOV and conflict-swap prompts', () => {
  describe('[cpu] V-GAME-013 & V-UI-012 · Raw mouse look, ADS multiplier, invert Y, and gamepad curve', () => {
    it('produces identical rotation across 30, 60, and 144 fps within 0.1%, clamps pitch at +-1.5 rad, and requests raw pointer lock', async () => {
      // Raw pointer lock with fallback on NotSupportedError
      const calls: unknown[] = [];
      const rawCapableEl = {
        requestPointerLock(opts?: unknown) {
          calls.push(opts);
          return Promise.resolve();
        },
      };
      const rawRes = await requestRawPointerLock(rawCapableEl);
      expect(rawRes).toEqual({ locked: true, raw: true, fallback: false });
      expect(calls[0]).toEqual({ unadjustedMovement: true });

      const legacyCalls: unknown[] = [];
      const fallbackEl = {
        requestPointerLock(opts?: { unadjustedMovement?: boolean }) {
          legacyCalls.push(opts);
          if (opts?.unadjustedMovement) {
            const err = new Error('Not supported');
            err.name = 'NotSupportedError';
            return Promise.reject(err);
          }
          return Promise.resolve();
        },
      };
      const fbRes = await requestRawPointerLock(fallbackEl);
      expect(fbRes).toEqual({ locked: true, raw: false, fallback: true });
      expect(legacyCalls).toHaveLength(2);

      // Frame-rate independence across 30, 60, and 144 fps slices
      const totalDx = 420;
      const totalDy = 180;
      const opts = { sensitivity: 1.75, adsMultiplier: 0.8, isAiming: false, invertY: false };

      const results = [30, 60, 144].map((fps) => {
        const dxSlices = partitionTotalDelta(totalDx, fps);
        const dySlices = partitionTotalDelta(totalDy, fps);
        const state = { yaw: 0, pitch: 0 };
        for (let i = 0; i < fps; i++) {
          applyMouseLookDelta(state, dxSlices[i] ?? 0, dySlices[i] ?? 0, opts);
        }
        return state;
      });

      const [r30, r60, r144] = results;
      if (!r30 || !r60 || !r144) throw new Error('missing fps state');

      const relYaw60 = Math.abs(r60.yaw - r30.yaw) / Math.abs(r30.yaw);
      const relYaw144 = Math.abs(r144.yaw - r30.yaw) / Math.abs(r30.yaw);
      const relPitch60 = Math.abs(r60.pitch - r30.pitch) / Math.abs(r30.pitch);
      const relPitch144 = Math.abs(r144.pitch - r30.pitch) / Math.abs(r30.pitch);

      expect(relYaw60).toBeLessThan(0.001); // < 0.1%
      expect(relYaw144).toBeLessThan(0.001);
      expect(relPitch60).toBeLessThan(0.001);
      expect(relPitch144).toBeLessThan(0.001);

      // Pitch clamp at +-1.5 rad
      const upClamp = applyMouseLookDelta({ yaw: 0, pitch: 0 }, 0, -50_000, opts);
      const downClamp = applyMouseLookDelta({ yaw: 0, pitch: 0 }, 0, 50_000, opts);
      expect(upClamp.pitch).toBe(PITCH_LIMIT_RAD);
      expect(downClamp.pitch).toBe(-PITCH_LIMIT_RAD);
    });

    it('scales rotation strictly by sensitivity * adsMultiplier, flips pitch with invertY, syncs slider/numeric DOM, and applies gamepad dead zone', () => {
      // Clamping & 0.01 step quantization
      expect(clampLookSettings({ sensitivity: 0.01, adsMultiplier: 0.1 })).toMatchObject({
        sensitivity: 0.1,
        adsMultiplier: 0.3,
      });
      expect(clampLookSettings({ sensitivity: 9.9, adsMultiplier: 4.0 })).toMatchObject({
        sensitivity: 5.0,
        adsMultiplier: 1.5,
      });
      expect(clampLookSettings({ sensitivity: 1.236, adsMultiplier: 0.644 })).toMatchObject({
        sensitivity: 1.24,
        adsMultiplier: 0.64,
      });

      const baseHip = applyMouseLookDelta({ yaw: 0, pitch: 0 }, 100, 60, {
        sensitivity: 1.0,
        adsMultiplier: 0.5,
        isAiming: false,
        invertY: false,
      });
      const scaledAds = applyMouseLookDelta({ yaw: 0, pitch: 0 }, 100, 60, {
        sensitivity: 2.5,
        adsMultiplier: 0.6,
        isAiming: true,
        invertY: false,
      });
      const invertedAds = applyMouseLookDelta({ yaw: 0, pitch: 0 }, 100, 60, {
        sensitivity: 2.5,
        adsMultiplier: 0.6,
        isAiming: true,
        invertY: true,
      });

      // Expected factor = 2.5 * 0.6 = 1.5x
      expect(scaledAds.yaw / baseHip.yaw).toBeCloseTo(2.5 * 0.6, 6);
      expect(scaledAds.pitch / baseHip.pitch).toBeCloseTo(2.5 * 0.6, 6);
      expect(invertedAds.yaw).toBeCloseTo(scaledAds.yaw, 6);
      expect(invertedAds.pitch).toBeCloseTo(-scaledAds.pitch, 6);

      // Paired slider + numeric input synchronization
      const doc = createMinimalLookDomDocument();
      const observed: number[] = [];
      const sensUi = createSensitivityControlDom(doc, {
        initialValue: 1.5,
        onChange: (v: number) => observed.push(v),
      });
      expect(sensUi.slider.value).toBe('1.50');
      expect(sensUi.numberField.value).toBe('1.50');

      sensUi.slider.value = '2.37';
      sensUi.slider.dispatchEvent('input');
      expect(sensUi.numberField.value).toBe('2.37');
      expect(observed[observed.length - 1]).toBe(2.37);

      sensUi.numberField.value = '4.85';
      sensUi.numberField.dispatchEvent('change');
      expect(sensUi.slider.value).toBe('4.85');
      expect(sensUi.getValue()).toBe(4.85);

      // Gamepad dead zone (<= 0.30) and non-linear response curve
      const insideDeadZone = applyGamepadLook({ yaw: 0, pitch: 0 }, 0.08, -0.05, 1 / 60, {
        deadZone: 0.15,
        exponent: 1.8,
      });
      expect(insideDeadZone.yaw).toBe(0);
      expect(insideDeadZone.pitch).toBe(0);

      const gentleDeflect = applyGamepadLook({ yaw: 0, pitch: 0 }, 0.5, 0, 0.1, {
        deadZone: 0.1,
        exponent: 2.0,
      });
      const fullDeflect = applyGamepadLook({ yaw: 0, pitch: 0 }, 1.0, 0, 0.1, {
        deadZone: 0.1,
        exponent: 2.0,
      });
      expect(Math.abs(gentleDeflect.yaw)).toBeGreaterThan(0);
      // Quadratic curve: ~0.444^2 vs 1.0^2 -> full deflection rotates > 4x gentle deflection
      expect(Math.abs(fullDeflect.yaw) / Math.abs(gentleDeflect.yaw)).toBeGreaterThan(4.5);
    });
  });

  describe('[cpu] V-UI-013 · Constant horizontal FOV across aspect ratios and fixed viewmodel FOV', () => {
    it('maintains a constant 90 deg horizontal FOV across 16:9, 21:9, and 4:3 windows and keeps viewmodel projection invariant from 60 to 110 deg', () => {
      expect(DEFAULT_HFOV_DEG).toBe(80);

      const p16x9 = computeCameraProjectionForHorizontalFov(90, 1920, 1080);
      const p21x9 = computeCameraProjectionForHorizontalFov(90, 2560, 1080);
      const p4x3 = computeCameraProjectionForHorizontalFov(90, 1600, 1200);

      expect(extractHorizontalFovDeg(p16x9.projectionMatrix)).toBeCloseTo(90, 8);
      expect(extractHorizontalFovDeg(p21x9.projectionMatrix)).toBeCloseTo(90, 8);
      expect(extractHorizontalFovDeg(p4x3.projectionMatrix)).toBeCloseTo(90, 8);

      // Horizontal focal scale m[0] = 1 / tan(hFOV/2) is identical across all three aspects
      expect(p16x9.projectionMatrix[0]).toBeCloseTo(p21x9.projectionMatrix[0] ?? 0, 10);
      expect(p16x9.projectionMatrix[0]).toBeCloseTo(p4x3.projectionMatrix[0] ?? 0, 10);

      // Vertical FOV adapts inversely to aspect ratio (4:3 taller vFOV > 16:9 > 21:9)
      expect(p4x3.vFovDeg).toBeGreaterThan(p16x9.vFovDeg);
      expect(p16x9.vFovDeg).toBeGreaterThan(p21x9.vFovDeg);

      // Viewmodel projection is completely invariant when world hFOV changes from 60 deg to 110 deg
      const p60 = computeCameraProjectionForHorizontalFov(60, 1920, 1080);
      const p110 = computeCameraProjectionForHorizontalFov(110, 1920, 1080);
      expect(p60.hFovDeg).toBe(60);
      expect(p110.hFovDeg).toBe(110);
      expect(p60.viewmodelProjectionMatrix).toEqual(p110.viewmodelProjectionMatrix);
    });
  });

  describe('[cpu] V-UI-014 · Rebinding all actions, conflict detection + Swap, prompt sync, and Reset', () => {
    it('rebinds every V-UI-014 action, updates prompts and Controls screen, detects conflicts and swaps on confirmation, and resets to defaults', () => {
      expect(V_UI_014_ACTIONS).toHaveLength(25);

      const doc = createMinimalLookDomDocument();
      const remapper = createKeyRemapController(doc);
      const screenContainer = doc.createElement('div');
      remapper.renderControlsScreen(screenContainer);

      // Register a live on-screen HUD prompt for every single action
      const promptElements = new Map<string, ReturnType<typeof doc.createElement>>();
      for (const action of V_UI_014_ACTIONS) {
        const promptEl = doc.createElement('span');
        remapper.bindPromptElement(promptEl, action, `[{key}] ${action}`);
        promptElements.set(action, promptEl);
        const defaultCode =
          DEFAULT_V_UI_014_BINDINGS[action as keyof typeof DEFAULT_V_UI_014_BINDINGS];
        expect(promptEl.textContent).toBe(`[${formatInputGlyph(defaultCode)}] ${action}`);
      }

      // 25 distinct replacement keys not colliding with defaults during sequential rebind
      const customCodes = [
        'F1',
        'F2',
        'F3',
        'F4',
        'F5',
        'F6',
        'F7',
        'F8',
        'F9',
        'F10',
        'F11',
        'F12',
        'KeyI',
        'KeyO',
        'KeyP',
        'KeyU',
        'KeyJ',
        'KeyK',
        'KeyL',
        'KeyN',
        'KeyB',
        'KeyH',
        'BracketLeft',
        'BracketRight',
        'Semicolon',
      ];
      expect(new Set(customCodes).size).toBe(25);

      for (let i = 0; i < V_UI_014_ACTIONS.length; i++) {
        const action = V_UI_014_ACTIONS[i] ?? 'interact';
        const nextCode = customCodes[i] ?? 'F1';
        const res = remapper.attemptBind(action, nextCode);
        expect(res.status).toBe('bound');

        // Prompt element updated immediately
        const expectedGlyph = formatInputGlyph(nextCode);
        expect(promptElements.get(action)?.textContent).toBe(`[${expectedGlyph}] ${action}`);

        // Controls screen button updated immediately
        const keyBtn = screenContainer.querySelector(`[data-control-key="${action}"]`);
        expect(keyBtn?.getAttribute('data-key-code')).toBe(nextCode);
        expect(keyBtn?.textContent).toBe(expectedGlyph);
      }

      // Trigger deliberate conflict: bind `interact` (currently F11) to `grenade`'s key (KeyN)
      const interactBefore = remapper.getBinding('interact'); // F11
      const grenadeBefore = remapper.getBinding('grenade'); // KeyN
      const conflictRes = remapper.attemptBind('interact', grenadeBefore);

      expect(conflictRes.status).toBe('conflict');
      expect(conflictRes.otherAction).toBe('grenade');

      const banner = screenContainer.querySelector('[data-conflict-banner]');
      expect(banner?.hidden).toBe(false);

      // Click Swap in the Controls screen conflict banner
      const swapBtn = screenContainer.querySelector('[data-conflict-swap]');
      expect(swapBtn).not.toBeNull();
      swapBtn?.dispatchEvent('click');

      expect(remapper.getBinding('interact')).toBe(grenadeBefore);
      expect(remapper.getBinding('grenade')).toBe(interactBefore);
      expect(promptElements.get('interact')?.textContent).toBe(
        `[${formatInputGlyph(grenadeBefore)}] interact`,
      );
      expect(promptElements.get('grenade')?.textContent).toBe(
        `[${formatInputGlyph(interactBefore)}] grenade`,
      );
      expect(screenContainer.querySelector('[data-conflict-banner]')?.hidden).toBe(true);

      // Reset to defaults via the Controls screen button
      const resetBtn = screenContainer.querySelector('[data-controls-reset]');
      expect(resetBtn).not.toBeNull();
      resetBtn?.dispatchEvent('click');

      expect(remapper.getBindings()).toEqual(DEFAULT_V_UI_014_BINDINGS);
      for (const action of V_UI_014_ACTIONS) {
        const defaultCode =
          DEFAULT_V_UI_014_BINDINGS[action as keyof typeof DEFAULT_V_UI_014_BINDINGS];
        const expectedGlyph = formatInputGlyph(defaultCode);
        expect(promptElements.get(action)?.textContent).toBe(`[${expectedGlyph}] ${action}`);
        expect(screenContainer.querySelector(`[data-control-key="${action}"]`)?.textContent).toBe(
          expectedGlyph,
        );
      }
    });
  });
});
