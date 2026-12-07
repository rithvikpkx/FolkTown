import { describe, expect, it } from 'vitest';
import {
  createInteractionState,
  createInteractionStepResult,
  createPauseController,
  createSeatIdleState,
  createSeatIdleStepResult,
  getInteractionRequiredTicks,
  HOLD_MOVE_CANCEL_M,
  INTERACTION_RANGE_M,
  type InteractableCandidate,
  type InteractionKind,
  ONLINE_AWAY_TICKS,
  ONLINE_IDLE_KICK_TICKS,
  runPausableSteps,
  selectNearestInteractable,
  shouldStepSimulation,
  stepInteraction,
  stepSeatIdle,
  togglePauseMenu,
} from '../../src/saltline/interaction.ts';
import { Btn, type Vec3 } from '../../src/saltline/types.ts';

const ORIGIN: Vec3 = { x: 0, y: 1.68, z: 0 };
const LOOK_NORTH: Vec3 = { x: 0, y: 0, z: -1 };

describe('V-GAME-017 interaction key (E) range, view cone, hold timers & cancellation', () => {
  it('fails a revive released at 4.9 s (294 ticks) and succeeds at 5.0 s (300 ticks)', () => {
    const downedAlly: InteractableCandidate = {
      id: 7,
      kind: 'revive',
      pos: { x: 0, y: 1.0, z: -1.4 },
    };
    const out = createInteractionStepResult();

    // 1. Hold E for 4.9 s (294 ticks), then release on tick 295 -> fails!
    const stateShort = createInteractionState();
    for (let t = 1; t <= 294; t++) {
      stepInteraction(
        stateShort,
        { eyePos: ORIGIN, viewDir: LOOK_NORTH, interactHeld: true },
        [downedAlly],
        out,
      );
      expect(out.completed).toBe(false);
    }
    expect(out.progress).toBeCloseTo(294 / 300, 9);

    stepInteraction(
      stateShort,
      { eyePos: ORIGIN, viewDir: LOOK_NORTH, interactHeld: false },
      [downedAlly],
      out,
    );
    expect(out.completed).toBe(false);
    expect(out.cancelled).toBe(true);
    expect(out.cancelReason).toBe('released');

    // 2. Hold E for full 5.0 s (300 ticks) -> completes on tick 300!
    const stateFull = createInteractionState();
    for (let t = 1; t <= 299; t++) {
      stepInteraction(
        stateFull,
        { eyePos: ORIGIN, viewDir: LOOK_NORTH, interactHeld: true },
        [downedAlly],
        out,
      );
      expect(out.completed).toBe(false);
    }
    stepInteraction(
      stateFull,
      { eyePos: ORIGIN, viewDir: LOOK_NORTH, interactHeld: true },
      [downedAlly],
      out,
    );
    expect(out.completed).toBe(true);
    expect(out.completedTargetId).toBe(7);
    expect(out.completedKind).toBe('revive');
    expect(out.progress).toBe(1);
  });

  it('matches exact hold durations across all 9 interaction kinds and vehicle subkinds', () => {
    const timedSpecs: readonly [
      InteractionKind,
      'enclosed' | 'bike' | 'scooter' | undefined,
      number,
    ][] = [
      ['door', undefined, 1],
      ['pickup', undefined, 1],
      ['quest_giver', undefined, 1],
      ['weapon_swap', undefined, 24], // 0.4 s
      ['vehicle', 'enclosed', 48], // 0.8 s
      ['vehicle', 'bike', 18], // 0.3 s
      ['vehicle', 'scooter', 18], // 0.3 s
      ['revive', undefined, 300], // 5.0 s
      ['charge_plant', undefined, 300], // 5.0 s
      ['robot_hack', undefined, 360], // 6.0 s
      ['defuse', undefined, 420], // 7.0 s
    ];

    const out = createInteractionStepResult();
    for (const [kind, subkind, expectedTicks] of timedSpecs) {
      expect(getInteractionRequiredTicks(kind, subkind), `${kind}/${subkind}`).toBe(expectedTicks);

      const candidate: InteractableCandidate = {
        id: 1,
        kind,
        subkind,
        pos: { x: 0, y: 1.68, z: -1.5 },
      };
      const state = createInteractionState();
      for (let t = 1; t < expectedTicks; t++) {
        stepInteraction(
          state,
          { eyePos: ORIGIN, viewDir: LOOK_NORTH, interactHeld: true },
          [candidate],
          out,
        );
        expect(out.completed, `${kind} tick ${t}`).toBe(false);
      }
      stepInteraction(
        state,
        { eyePos: ORIGIN, viewDir: LOOK_NORTH, interactHeld: true },
        [candidate],
        out,
      );
      expect(out.completed, `${kind} final tick ${expectedTicks}`).toBe(true);
      expect(out.completedKind).toBe(kind);

      // Keeping E held down on the following tick does NOT re-trigger without releasing first.
      stepInteraction(
        state,
        { eyePos: ORIGIN, viewDir: LOOK_NORTH, interactHeld: true },
        [candidate],
        out,
      );
      expect(out.completed).toBe(false);
      expect(out.started).toBe(false);
    }
  });

  it('cancels active holds on moving > 0.5 m, firing, knock-down, or target loss', () => {
    const bombSite: InteractableCandidate = {
      id: 42,
      kind: 'defuse',
      pos: { x: 0, y: 1.2, z: -1.2 },
    };
    const out = createInteractionStepResult();

    // 1. Movement <= 0.5 m keeps hold alive; > 0.5 m cancels immediately.
    const moveState = createInteractionState();
    stepInteraction(
      moveState,
      {
        eyePos: ORIGIN,
        actorPos: { x: 0, y: 0, z: 0 },
        viewDir: LOOK_NORTH,
        interactHeld: true,
      },
      [bombSite],
      out,
    );
    expect(out.started).toBe(true);

    // 0.49 m shift -> still holding
    stepInteraction(
      moveState,
      {
        eyePos: ORIGIN,
        actorPos: { x: HOLD_MOVE_CANCEL_M - 0.01, y: 0, z: 0 },
        viewDir: LOOK_NORTH,
        interactHeld: true,
      },
      [bombSite],
      out,
    );
    expect(out.cancelled).toBe(false);
    expect(out.activeTargetId).toBe(42);

    // 0.51 m shift -> cancelled ('moved')
    stepInteraction(
      moveState,
      {
        eyePos: ORIGIN,
        actorPos: { x: HOLD_MOVE_CANCEL_M + 0.01, y: 0, z: 0 },
        viewDir: LOOK_NORTH,
        interactHeld: true,
      },
      [bombSite],
      out,
    );
    expect(out.cancelled).toBe(true);
    expect(out.cancelReason).toBe('moved');

    // 2. Firing (via Command.buttons Btn.ATTACK) cancels immediately.
    const fireState = createInteractionState();
    stepInteraction(
      fireState,
      { eyePos: ORIGIN, viewDir: LOOK_NORTH, interactHeld: true },
      [bombSite],
      out,
    );
    stepInteraction(
      fireState,
      { eyePos: ORIGIN, viewDir: LOOK_NORTH, interactHeld: true, buttons: Btn.ATTACK },
      [bombSite],
      out,
    );
    expect(out.cancelled).toBe(true);
    expect(out.cancelReason).toBe('fired');

    // 3. Knock-down cancels immediately.
    const kdState = createInteractionState();
    stepInteraction(
      kdState,
      { eyePos: ORIGIN, viewDir: LOOK_NORTH, interactHeld: true },
      [bombSite],
      out,
    );
    stepInteraction(
      kdState,
      { eyePos: ORIGIN, viewDir: LOOK_NORTH, interactHeld: true, knockedDown: true },
      [bombSite],
      out,
    );
    expect(out.cancelled).toBe(true);
    expect(out.cancelReason).toBe('knocked_down');
  });

  it('takes only the 1.9 m pickup when 1.9 m and 2.1 m pickups are in view, and ignores targets behind view', () => {
    expect(INTERACTION_RANGE_M).toBe(2.0);
    const pickup19: InteractableCandidate = {
      id: 101,
      kind: 'pickup',
      pos: { x: 0, y: 1.68, z: -1.9 },
    };
    const pickup21: InteractableCandidate = {
      id: 102,
      kind: 'pickup',
      pos: { x: 0, y: 1.68, z: -2.1 },
    };
    const behindClose: InteractableCandidate = {
      id: 103,
      kind: 'pickup',
      pos: { x: 0, y: 1.68, z: 0.8 }, // 0.8 m behind the player!
    };

    const chosen = selectNearestInteractable(ORIGIN, LOOK_NORTH, [pickup21, behindClose, pickup19]);
    expect(chosen?.id).toBe(101);

    const state = createInteractionState();
    const out = createInteractionStepResult();
    const worldPickups: InteractableCandidate[] = [pickup19, pickup21];

    // Press E -> takes 1.9 m pickup (id 101) ONLY.
    stepInteraction(
      state,
      { eyePos: ORIGIN, viewDir: LOOK_NORTH, interactHeld: true },
      worldPickups,
      out,
    );
    expect(out.completed).toBe(true);
    expect(out.completedTargetId).toBe(101);

    // Remove taken 1.9 m pickup, release E, and press E again with 2.1 m pickup still in view -> takes nothing!
    const remaining = [pickup21];
    stepInteraction(
      state,
      { eyePos: ORIGIN, viewDir: LOOK_NORTH, interactHeld: false },
      remaining,
      out,
    );
    stepInteraction(
      state,
      { eyePos: ORIGIN, viewDir: LOOK_NORTH, interactHeld: true },
      remaining,
      out,
    );
    expect(out.completed).toBe(false);
    expect(out.focusedTargetId).toBeNull();
  });
});

describe('V-GAME-041 single-player pause freeze vs online 60 s away & 180 s seat release', () => {
  it('freezes single-player bot positions and match clock for 30 s while paused, and never freezes online', () => {
    let matchClockTicks = 0;
    const botX = new Float64Array([10, -25, 42, -8]);
    const botZ = new Float64Array([-15, 30, 12, -50]);
    const stepMatchAndBots = (): void => {
      matchClockTicks++;
      for (let i = 0; i < botX.length; i++) {
        botX[i] = (botX[i] as number) + 4.5 / 60;
        botZ[i] = (botZ[i] as number) - 3.2 / 60;
      }
    };

    const spPause = createPauseController({ isOnline: false });
    expect(shouldStepSimulation(spPause)).toBe(true);

    // Run 5 s (300 ticks) unpaused.
    expect(runPausableSteps(spPause, 300, stepMatchAndBots)).toBe(300);
    expect(matchClockTicks).toBe(300);
    const frozenClock = matchClockTicks;
    const frozenX = botX.slice();
    const frozenZ = botZ.slice();

    // Press Esc to open pause menu and run 30 s (1,800 frames at 60 Hz).
    expect(togglePauseMenu(spPause)).toBe(true);
    expect(shouldStepSimulation(spPause)).toBe(false);
    expect(runPausableSteps(spPause, 1800, stepMatchAndBots)).toBe(0);

    // Match clock and every bot position are completely unchanged!
    expect(matchClockTicks).toBe(frozenClock);
    expect(botX).toEqual(frozenX);
    expect(botZ).toEqual(frozenZ);

    // Unpause -> simulation resumes cleanly.
    expect(togglePauseMenu(spPause)).toBe(false);
    expect(runPausableSteps(spPause, 60, stepMatchAndBots)).toBe(60);
    expect(matchClockTicks).toBe(360);

    // Online pause menu opens UI without freezing simulation stepping.
    const onlinePause = createPauseController({ isOnline: true });
    togglePauseMenu(onlinePause);
    expect(onlinePause.menuOpen).toBe(true);
    expect(shouldStepSimulation(onlinePause)).toBe(true);
    expect(runPausableSteps(onlinePause, 120, stepMatchAndBots)).toBe(120);
  });

  it('flags an idle online seat away + spectate at 60 s (3,600 ticks) and frees the seat at 180 s (10,800 ticks)', () => {
    expect(ONLINE_AWAY_TICKS).toBe(3600);
    expect(ONLINE_IDLE_KICK_TICKS).toBe(10_800);

    const idle = createSeatIdleState();
    const out = createSeatIdleStepResult();
    const noInput = { moveX: 0, moveZ: 0, buttons: 0, yawDelta: 0, pitchDelta: 0 };

    // Up to 59.983 s (3,599 ticks): still active.
    for (let t = 1; t <= 3599; t++) {
      stepSeatIdle(idle, noInput, out);
      expect(out.away).toBe(false);
      expect(out.moveToSpectate).toBe(false);
      expect(out.freeSeat).toBe(false);
    }

    // At 60.0 s (tick 3,600): flagged away and moved to spectate!
    stepSeatIdle(idle, noInput, out);
    expect(out.away).toBe(true);
    expect(out.becameAway).toBe(true);
    expect(out.moveToSpectate).toBe(true);
    expect(out.freeSeat).toBe(false);

    // Player nudges mouse before 180 s -> clears away & resets timer; then goes idle again for full 180 s!
    stepSeatIdle(idle, { moveX: 0, moveZ: 0, buttons: 0, yawDelta: 0.05 }, out);
    expect(out.idleTicks).toBe(0);
    expect(out.away).toBe(false);
    expect(out.moveToSpectate).toBe(false);

    for (let t = 1; t <= 10_799; t++) {
      stepSeatIdle(idle, false, out);
      expect(out.freeSeat).toBe(false);
    }
    expect(out.away).toBe(true);

    // At 180.0 s (tick 10,800): seat is freed!
    stepSeatIdle(idle, false, out);
    expect(out.freeSeat).toBe(true);
    expect(out.becameFreed).toBe(true);
  });
});
