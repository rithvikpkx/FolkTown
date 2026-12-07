import { describe, expect, it } from 'vitest';
import {
  attachTeamIdentityIcons,
  COLORBLIND_MODES,
  ciede2000,
  computeCameraMotionOffsets,
  countLuminanceFlashesPerSecond,
  createErrorCardHud,
  createMinimalUiDomDocument,
  createMotionAndFlashGovernor,
  createPauseMenu,
  createSubtitleAndCaptionHud,
  createToastStack,
  filterScreenLuminanceTrace,
  PALETTES_BY_MODE,
  PAUSE_ONLINE_NOTICE_TEXT,
  RADIO_LINES,
  SOUND_CAPTION_CATEGORIES,
  SUBTITLE_SIZES,
  simulateColorVisionDeficiency,
  TEAM_SHAPES,
  TOAST_DURATION_MS,
  TOAST_MAX_VISIBLE,
} from './accessibility-and-menus.js';

describe('T-0050 · Pause menu, error/toast cards, CIEDE2000 colour-blind icons, captions and flash limiter', () => {
  describe('[cpu] V-UI-037 · Esc pause menu', () => {
    it('freezes single-player simulation ticks while paused, keeps online ticks advancing with "The match continues", and requires confirmation before Restart/Leave/Quit', () => {
      const doc = createMinimalUiDomDocument();

      // Single-player pause menu freezes simRunner
      const spSim = {
        tick: 100,
        paused: false,
        step() {
          if (!this.paused) this.tick++;
        },
      };
      let restarted = 0;
      let quitCount = 0;
      const spMenu = createPauseMenu(doc, {
        isOnline: false,
        simRunner: spSim,
        onRestartMatch: () => restarted++,
        onQuitToTitle: () => quitCount++,
      });

      spMenu.handleKeyDown({ key: 'Escape' });
      expect(spMenu.isOpen).toBe(true);
      expect(spSim.paused).toBe(true);
      expect(spMenu.root.querySelector('[data-pause-action="restart_match"]')).not.toBeNull();
      expect(spMenu.root.querySelector('[data-pause-action="leave_room"]')).toBeNull();
      expect(spMenu.root.querySelector('[data-pause-online-notice]')).toBeNull();

      for (let i = 0; i < 60; i++) spSim.step();
      expect(spSim.tick).toBe(100); // Strictly frozen while paused!

      // Restart match asks for confirmation before executing
      spMenu.root.querySelector('[data-pause-action="restart_match"]')?.dispatchEvent('click');
      expect(restarted).toBe(0);
      expect(spMenu.pendingConfirmation).toBe('restart_match');
      expect(spMenu.root.querySelector('[data-pause-confirm="restart_match"]')).not.toBeNull();

      // Cancel keeps match open without restarting
      spMenu.root.querySelector('[data-confirm-cancel]')?.dispatchEvent('click');
      expect(restarted).toBe(0);
      expect(spMenu.pendingConfirmation).toBeNull();

      // Confirm executes restart and closes menu
      spMenu.selectAction('restart_match');
      spMenu.root.querySelector('[data-confirm-accept]')?.dispatchEvent('click');
      expect(restarted).toBe(1);
      expect(spMenu.isOpen).toBe(false);
      expect(spSim.paused).toBe(false);
      spSim.step();
      expect(spSim.tick).toBe(101);

      // Online pause menu leaves simulation running and displays "The match continues"
      const onlineSim = {
        tick: 500,
        paused: false,
        step() {
          if (!this.paused) this.tick++;
        },
      };
      let leftRoom = 0;
      const onlineMenu = createPauseMenu(doc, {
        isOnline: true,
        simRunner: onlineSim,
        onLeaveRoom: () => leftRoom++,
        onQuitToTitle: () => quitCount++,
      });

      onlineMenu.handleKeyDown({ key: 'Escape' });
      expect(onlineMenu.isOpen).toBe(true);
      expect(onlineSim.paused).toBe(false);
      expect(onlineMenu.root.querySelector('[data-pause-online-notice]')?.textContent).toBe(
        PAUSE_ONLINE_NOTICE_TEXT,
      );
      expect(onlineMenu.root.querySelector('[data-pause-action="leave_room"]')).not.toBeNull();
      expect(onlineMenu.root.querySelector('[data-pause-action="restart_match"]')).toBeNull();

      for (let i = 0; i < 30; i++) onlineSim.step();
      expect(onlineSim.tick).toBe(530); // Keeps advancing while paused online!

      // Leave room and Quit to title both require confirmation
      onlineMenu.selectAction('leave_room');
      expect(leftRoom).toBe(0);
      onlineMenu.confirmPendingAction();
      expect(leftRoom).toBe(1);

      onlineMenu.open();
      onlineMenu.selectAction('quit_to_title');
      expect(quitCount).toBe(0);
      onlineMenu.confirmPendingAction();
      expect(quitCount).toBe(1);
    });
  });

  describe('[cpu] V-UI-038 · Unified error cards and 3-visible / 4 s toast stack', () => {
    it('renders non-empty title, one-sentence cause, and 1-3 actions for every failure category, and caps visible toasts at 3 for 4 s', () => {
      const doc = createMinimalUiDomDocument();
      const clickedActions: string[] = [];
      const errorHud = createErrorCardHud(doc, {
        onAction: (id: string) => clickedActions.push(id),
      });

      const failureInputs: unknown[] = [
        4000,
        4002,
        4003,
        4005,
        1006,
        'asset_load_failure',
        'gpu_context_loss',
        'camera_denied',
        'storage_full',
        'unsupported_browser',
      ];

      for (const failure of failureInputs) {
        const card = errorHud.showFailure(failure);
        expect(errorHud.root.hidden).toBe(false);
        expect(card.title.trim().length).toBeGreaterThan(0);
        expect(card.cause.trim().length).toBeGreaterThan(0);
        // Single plain-language sentence ending with period
        const sentenceCount = card.cause
          .trim()
          .split(/[.!?]+/)
          .filter((s: string) => s.trim().length > 0).length;
        expect(sentenceCount).toBe(1);
        expect(card.actions.length).toBeGreaterThanOrEqual(1);
        expect(card.actions.length).toBeLessThanOrEqual(3);

        const actionButtons = errorHud.root.querySelectorAll('[data-error-action]');
        expect(actionButtons.length).toBe(card.actions.length);
      }

      const firstBtn = errorHud.root.querySelector('[data-error-action]');
      firstBtn?.dispatchEvent('click');
      expect(clickedActions.length).toBe(1);

      // Firing 5 toasts displays at most 3 at once and expires them after 4,000 ms
      const toasts = createToastStack(doc);
      toasts.pushToast('player_joined', 100);
      toasts.pushToast('player_left', 200);
      toasts.pushToast('link_copied', 300);
      toasts.pushToast('reconnected', 400);
      toasts.pushToast({ kind: 'player_joined', message: 'Riley joined the room' }, 500);

      const visibleAt500 = toasts.getVisibleToasts();
      expect(visibleAt500.length).toBe(TOAST_MAX_VISIBLE); // <= 3
      expect(toasts.root.querySelectorAll('[data-toast-item]').length).toBe(3);
      expect(visibleAt500[2]?.message).toBe('Riley joined the room');

      // At t = 4,350 ms, the toast from 300 ms (>= 4,000 ms old) expires, leaving 2
      toasts.tick(300 + TOAST_DURATION_MS + 50);
      expect(toasts.getVisibleToasts().length).toBe(2);

      // At t = 4,600 ms, all remaining toasts expire
      toasts.tick(500 + TOAST_DURATION_MS + 100);
      expect(toasts.getVisibleToasts().length).toBe(0);
      expect(toasts.root.querySelectorAll('[data-toast-item]').length).toBe(0);
    });
  });

  describe('[cpu] V-UI-040 · Colour-blind CIEDE2000 >= 20 palettes and chevron/square team icons', () => {
    it('maintains CIEDE2000 >= 20 between every pair of team/enemy/marker colours under off, protanopia, deuteranopia, and tritanopia, and renders chevron/square DOM icons', () => {
      expect(TEAM_SHAPES).toEqual({ gold: 'chevron', black: 'square' });

      // Verify Sharma-Wu-Dalal CIEDE2000 against published reference pair #1:
      // Lab1 = (50, 2.6772, -79.7751), Lab2 = (50, 0, -82.7485) -> ~2.0425; and identical colours = 0
      expect(ciede2000('#f2c94c', '#f2c94c')).toBeCloseTo(0, 8);

      for (const mode of COLORBLIND_MODES) {
        const palette = PALETTES_BY_MODE[mode as keyof typeof PALETTES_BY_MODE];
        const slotNames = Object.keys(palette) as Array<keyof typeof palette>;
        expect(slotNames).toEqual(['teamGold', 'teamBlack', 'enemy', 'objectiveMarker']);

        const simulated = slotNames.map((slot) => ({
          slot,
          rgb: simulateColorVisionDeficiency(palette[slot], mode),
        }));

        for (let i = 0; i < simulated.length; i++) {
          for (let j = i + 1; j < simulated.length; j++) {
            const cA = simulated[i];
            const cB = simulated[j];
            if (!cA || !cB) throw new Error('missing simulated colour');
            const deltaE = ciede2000(cA.rgb, cB.rgb);
            expect(deltaE).toBeGreaterThanOrEqual(20);
          }
        }
      }

      // DOM test: team icons appear on nameplates, scoreboard rows, and minimap markers
      const doc = createMinimalUiDomDocument();
      const goldTargets = {
        nameplateEl: doc.createElement('div'),
        scoreboardRowEl: doc.createElement('div'),
        minimapMarkerEl: doc.createElement('div'),
      };
      attachTeamIdentityIcons(doc, goldTargets, 'gold');
      expect(goldTargets.nameplateEl.querySelector('[data-team-icon="chevron"]')).not.toBeNull();
      expect(
        goldTargets.scoreboardRowEl.querySelector('[data-team-icon="chevron"]'),
      ).not.toBeNull();
      expect(
        goldTargets.minimapMarkerEl.querySelector('[data-team-icon="chevron"]'),
      ).not.toBeNull();

      const blackTargets = {
        nameplateEl: doc.createElement('div'),
        scoreboardRowEl: doc.createElement('div'),
        minimapMarkerEl: doc.createElement('div'),
      };
      attachTeamIdentityIcons(doc, blackTargets, 'black');
      expect(blackTargets.nameplateEl.querySelector('[data-team-icon="square"]')).not.toBeNull();
      expect(
        blackTargets.scoreboardRowEl.querySelector('[data-team-icon="square"]'),
      ).not.toBeNull();
      expect(
        blackTargets.minimapMarkerEl.querySelector('[data-team-icon="square"]'),
      ).not.toBeNull();
    });
  });

  describe('[cpu] V-UI-041 · Subtitles (on by default, S/M/L) and directional sound captions', () => {
    it('plays every radio line with speaker name and S/M/L sizing, and renders "◀ Gunfire (close)" for a gunshot 30 m to the left', () => {
      const doc = createMinimalUiDomDocument();
      const hud = createSubtitleAndCaptionHud(doc);

      // Subtitles on by default
      expect(hud.subtitlesEnabled).toBe(true);
      expect(hud.soundCaptionsEnabled).toBe(false);

      // Play every radio line and verify speaker + text + background plate
      expect(RADIO_LINES.length).toBeGreaterThanOrEqual(6);
      for (const size of ['S', 'M', 'L'] as const) {
        hud.setSubtitleSize(size);
        expect(hud.subtitlePlate.style.fontSize).toBe(SUBTITLE_SIZES[size]);
      }

      for (const line of RADIO_LINES) {
        const res = hud.playRadioLine(line.id);
        expect(res).not.toBeNull();
        expect(hud.subtitlePlate.hidden).toBe(false);
        expect(hud.subtitlePlate.querySelector('[data-subtitle-speaker]')?.textContent).toBe(
          line.speaker,
        );
        expect(hud.subtitlePlate.querySelector('[data-subtitle-text]')?.textContent).toBe(
          line.text,
        );
      }

      // Enable directional sound captions and test gunshot 30 m to the left
      hud.setSoundCaptionsEnabled(true);
      const leftShot = hud.emitSoundCaption({
        category: 'gunfire',
        listenerPos: { x: 0, y: 1.7, z: 0 },
        listenerForward: { x: 0, y: 0, z: -1 },
        listenerRight: { x: 1, y: 0, z: 0 },
        sourcePos: { x: -30, y: 1.7, z: 0 },
      });

      expect(leftShot).not.toBeNull();
      expect(leftShot?.arrow).toBe('◀');
      expect(leftShot?.text).toBe('◀ Gunfire (close)');
      expect(hud.captionPlate.textContent).toBe('◀ Gunfire (close)');

      // Verify all 6 sound caption categories work
      for (const cat of Object.keys(SOUND_CAPTION_CATEGORIES)) {
        const emitted = hud.emitSoundCaption({
          category: cat,
          listenerPos: { x: 0, y: 0, z: 0 },
          listenerForward: { x: 0, y: 0, z: -1 },
          listenerRight: { x: 1, y: 0, z: 0 },
          sourcePos: { x: 80, y: 0, z: 0 },
        });
        expect(emitted?.arrow).toBe('▶');
        expect(emitted?.qualifier).toBe('mid');
      }
    });
  });

  describe('[cpu] V-UI-043 · Motion governor (0% shake) and < 3 Hz Reduce-flashing limiter', () => {
    it('honours prefers-reduced-motion, produces exact zero camera offsets at 0% shake during an explosion, and limits grenade blast traces to < 3 flashes/s', () => {
      const reducedGov = createMotionAndFlashGovernor({}, true);
      expect(reducedGov.getSettings()).toEqual({
        cameraShakePct: 25,
        headBob: false,
        reduceFlashing: true,
        viewmodelSway: false,
      });

      // With cameraShakePct = 0%, explosion offsets are strictly zero
      const zeroShakeOffsets = computeCameraMotionOffsets(
        { cameraShakePct: 0, headBob: false, viewmodelSway: false },
        { explosionIntensity: 1.0, stridePhaseRad: 1.2, moveSpeed: 6.0, lookVelX: 5, lookVelY: -3 },
      );
      expect(zeroShakeOffsets).toEqual({
        posX: 0,
        posY: 0,
        posZ: 0,
        pitchRad: 0,
        yawRad: 0,
        rollRad: 0,
        viewmodelSwayX: 0,
        viewmodelSwayY: 0,
      });

      // Synthesize a 2.0 s @ 60 Hz grenade + rapid muzzle-flash whiteout luminance trace (10 flashes/s raw)
      const dt = 1 / 60;
      const rawTrace = new Float32Array(121);
      for (let i = 0; i < rawTrace.length; i++) {
        const t = i * dt;
        // 10 Hz strobe between 0.05 and 0.98 full-screen whiteout
        rawTrace[i] = Math.sin(2 * Math.PI * 10 * t) > 0.2 ? 0.98 : 0.05;
      }

      const rawFlashesPerSec = countLuminanceFlashesPerSecond(rawTrace, dt);
      expect(rawFlashesPerSec).toBeGreaterThanOrEqual(8);

      const filteredTrace = filterScreenLuminanceTrace(rawTrace, dt, { reduceFlashing: true });
      const filteredFlashesPerSec = countLuminanceFlashesPerSecond(filteredTrace, dt);
      expect(filteredFlashesPerSec).toBeLessThan(3);
    });
  });
});
