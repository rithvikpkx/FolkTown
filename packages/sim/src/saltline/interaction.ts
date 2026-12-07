/**
 * Shared-rules interaction key (`E`) target selection, hold progress & cancellation state machine
 * (`V-GAME-017`), plus single-player pause freeze vs online 60 s away / 180 s idle seat-release
 * rules (`V-GAME-041`).
 *
 * Portable rules-core invariants (`forbidden-imports.test.ts`):
 * - Zero browser/DOM, three.js, ws, or Node imports.
 * - Zero ambient clocks (`Date.now`, `performance.now`) or `Math.random`.
 * - Erasable TypeScript only; zero steady-state heap allocations in per-tick stepping.
 */
import { Btn, TICK_RATE, type Vec3 } from './types.ts';

// ---------------------------------------------------------------------------------------------
// 1. Unified E-key interaction constants, durations & target selection (V-GAME-017)

export const INTERACTION_RANGE_M = 2.0;
export const HOLD_MOVE_CANCEL_M = 0.5;
/** Default forward view-cone half-angle (`55 deg` -> `110 deg` cone). */
export const DEFAULT_INTERACTION_MIN_VIEW_DOT = Math.cos((55 * Math.PI) / 180);

export const INTERACTION_KINDS = [
  'door',
  'pickup',
  'quest_giver',
  'vehicle',
  'weapon_swap',
  'revive',
  'charge_plant',
  'defuse',
  'robot_hack',
] as const;

export type InteractionKind = (typeof INTERACTION_KINDS)[number];

export type VehicleInteractionSubkind = 'enclosed' | 'bike' | 'scooter';

/** Canonical hold durations in seconds (`0` = instant press-edge action; `V-GAME-017`). */
export const INTERACTION_HOLD_SECONDS: Readonly<Record<InteractionKind, number>> = {
  door: 0,
  pickup: 0,
  quest_giver: 0,
  vehicle: 0.8,
  weapon_swap: 0.4,
  revive: 5.0,
  charge_plant: 5.0,
  defuse: 7.0,
  robot_hack: 6.0,
};

export const TWO_WHEELER_HOLD_SECONDS = 0.3;

/** Returns exact 60 Hz ticks required for `kind` (`1` for instant press-edge actions). */
export function getInteractionRequiredTicks(
  kind: InteractionKind,
  subkind?: VehicleInteractionSubkind,
): number {
  if (kind === 'vehicle' && (subkind === 'bike' || subkind === 'scooter')) {
    return Math.round(TWO_WHEELER_HOLD_SECONDS * TICK_RATE); // 18 ticks (0.3 s)
  }
  const secs = INTERACTION_HOLD_SECONDS[kind];
  if (secs <= 0) return 1;
  return Math.round(secs * TICK_RATE);
}

export interface InteractableCandidate {
  readonly id: number;
  readonly kind: InteractionKind;
  readonly subkind?: VehicleInteractionSubkind;
  readonly pos: Readonly<Vec3>;
  /** Defaults to `true` when omitted. */
  readonly usable?: boolean;
}

export type InteractionCancelReason =
  | 'released'
  | 'moved'
  | 'fired'
  | 'knocked_down'
  | 'out_of_range'
  | 'target_unavailable';

export interface InteractionActorInput {
  /** Player eye/interaction origin for range & view-cone checks. */
  readonly eyePos: Readonly<Vec3>;
  /** Forward view unit/non-zero direction vector. */
  readonly viewDir: Readonly<Vec3>;
  /** Player feet/body anchor position for the `> 0.5 m` movement cancellation check (defaults to `eyePos`). */
  readonly actorPos?: Readonly<Vec3>;
  /** Whether the `E` interaction key is held on this tick. */
  readonly interactHeld: boolean;
  /** Optional `Command.buttons` bitmask (`Btn.ATTACK` cancels holds). */
  readonly buttons?: number;
  /** Explicit firing flag (cancels holds). */
  readonly firing?: boolean;
  /** Explicit knock-down flag (cancels holds). */
  readonly knockedDown?: boolean;
}

export interface InteractionState {
  activeTargetId: number | null;
  activeKind: InteractionKind | null;
  anchorX: number;
  anchorY: number;
  anchorZ: number;
  elapsedTicks: number;
  requiredTicks: number;
  progress: number;
  prevInteractHeld: boolean;
}

export interface InteractionStepResult {
  focusedTargetId: number | null;
  activeTargetId: number | null;
  activeKind: InteractionKind | null;
  progress: number;
  started: boolean;
  completed: boolean;
  completedTargetId: number | null;
  completedKind: InteractionKind | null;
  cancelled: boolean;
  cancelledTargetId: number | null;
  cancelReason: InteractionCancelReason | null;
}

export function createInteractionState(): InteractionState {
  return {
    activeTargetId: null,
    activeKind: null,
    anchorX: 0,
    anchorY: 0,
    anchorZ: 0,
    elapsedTicks: 0,
    requiredTicks: 0,
    progress: 0,
    prevInteractHeld: false,
  };
}

export function createInteractionStepResult(): InteractionStepResult {
  return {
    focusedTargetId: null,
    activeTargetId: null,
    activeKind: null,
    progress: 0,
    started: false,
    completed: false,
    completedTargetId: null,
    completedKind: null,
    cancelled: false,
    cancelledTargetId: null,
    cancelReason: null,
  };
}

function distSq3(ax: number, ay: number, az: number, bx: number, by: number, bz: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  return dx * dx + dy * dy + dz * dz;
}

/**
 * Selects the nearest usable interactable within `maxRangeM` (`2.0 m` default) inside the
 * player's forward view cone (`dot >= minViewDot`), tie-breaking deterministically by lowest `id`.
 */
export function selectNearestInteractable(
  eyePos: Readonly<Vec3>,
  viewDir: Readonly<Vec3>,
  candidates: readonly InteractableCandidate[],
  maxRangeM: number = INTERACTION_RANGE_M,
  minViewDot: number = DEFAULT_INTERACTION_MIN_VIEW_DOT,
): InteractableCandidate | null {
  const vLen = Math.sqrt(viewDir.x * viewDir.x + viewDir.y * viewDir.y + viewDir.z * viewDir.z);
  if (!(vLen > 0)) return null;
  const nvx = viewDir.x / vLen;
  const nvy = viewDir.y / vLen;
  const nvz = viewDir.z / vLen;
  const maxRSq = maxRangeM * maxRangeM;

  let best: InteractableCandidate | null = null;
  let bestDistSq = Number.POSITIVE_INFINITY;

  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    if (!c || c.usable === false) continue;
    const dx = c.pos.x - eyePos.x;
    const dy = c.pos.y - eyePos.y;
    const dz = c.pos.z - eyePos.z;
    const dSq = dx * dx + dy * dy + dz * dz;
    if (dSq > maxRSq) continue;

    if (dSq > 1e-12) {
      const invD = 1 / Math.sqrt(dSq);
      const dot = (dx * nvx + dy * nvy + dz * nvz) * invD;
      if (dot < minViewDot) continue;
    }

    if (
      best === null ||
      dSq < bestDistSq - 1e-12 ||
      (Math.abs(dSq - bestDistSq) <= 1e-12 && c.id < best.id)
    ) {
      best = c;
      bestDistSq = dSq;
    }
  }

  return best;
}

function clearActiveHold(state: InteractionState): void {
  state.activeTargetId = null;
  state.activeKind = null;
  state.elapsedTicks = 0;
  state.requiredTicks = 0;
  state.progress = 0;
}

function resetStepResult(out: InteractionStepResult): void {
  out.focusedTargetId = null;
  out.activeTargetId = null;
  out.activeKind = null;
  out.progress = 0;
  out.started = false;
  out.completed = false;
  out.completedTargetId = null;
  out.completedKind = null;
  out.cancelled = false;
  out.cancelledTargetId = null;
  out.cancelReason = null;
}

function findCandidateById(
  candidates: readonly InteractableCandidate[],
  id: number,
): InteractableCandidate | null {
  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    if (c && c.id === id) return c;
  }
  return null;
}

/**
 * Steps the 60 Hz `E`-key interaction state machine into `outResult` with zero heap allocations.
 */
export function stepInteraction(
  state: InteractionState,
  input: InteractionActorInput,
  candidates: readonly InteractableCandidate[],
  outResult: InteractionStepResult = createInteractionStepResult(),
  maxRangeM: number = INTERACTION_RANGE_M,
  minViewDot: number = DEFAULT_INTERACTION_MIN_VIEW_DOT,
): InteractionStepResult {
  resetStepResult(outResult);

  const focused = selectNearestInteractable(
    input.eyePos,
    input.viewDir,
    candidates,
    maxRangeM,
    minViewDot,
  );
  outResult.focusedTargetId = focused ? focused.id : null;

  const actorPos = input.actorPos ?? input.eyePos;
  const isFiring = input.firing === true || ((input.buttons ?? 0) & Btn.ATTACK) !== 0;
  const isKnockedDown = input.knockedDown === true;
  const pressEdge = input.interactHeld && !state.prevInteractHeld;
  state.prevInteractHeld = input.interactHeld;

  // 1. If a timed hold is already active, check cancellation rules first, then advance timer.
  if (state.activeTargetId !== null) {
    const activeId = state.activeTargetId;
    const target = findCandidateById(candidates, activeId);
    let cancelReason: InteractionCancelReason | null = null;

    if (isKnockedDown) {
      cancelReason = 'knocked_down';
    } else if (isFiring) {
      cancelReason = 'fired';
    } else if (!input.interactHeld) {
      cancelReason = 'released';
    } else if (
      distSq3(state.anchorX, state.anchorY, state.anchorZ, actorPos.x, actorPos.y, actorPos.z) >
      HOLD_MOVE_CANCEL_M * HOLD_MOVE_CANCEL_M
    ) {
      cancelReason = 'moved';
    } else if (!target || target.usable === false) {
      cancelReason = 'target_unavailable';
    } else if (
      distSq3(
        input.eyePos.x,
        input.eyePos.y,
        input.eyePos.z,
        target.pos.x,
        target.pos.y,
        target.pos.z,
      ) >
      maxRangeM * maxRangeM
    ) {
      cancelReason = 'out_of_range';
    }

    if (cancelReason !== null) {
      clearActiveHold(state);
      outResult.cancelled = true;
      outResult.cancelledTargetId = activeId;
      outResult.cancelReason = cancelReason;
      return outResult;
    }

    state.elapsedTicks++;
    if (state.elapsedTicks >= state.requiredTicks) {
      const doneKind = state.activeKind;
      clearActiveHold(state);
      outResult.completed = true;
      outResult.completedTargetId = activeId;
      outResult.completedKind = doneKind;
      outResult.progress = 1;
      return outResult;
    }

    state.progress = state.elapsedTicks / state.requiredTicks;
    outResult.activeTargetId = state.activeTargetId;
    outResult.activeKind = state.activeKind;
    outResult.progress = state.progress;
    return outResult;
  }

  // 2. No active hold: start an instant or timed interaction only on a clean `E` press edge.
  if (!pressEdge || isKnockedDown || isFiring || focused === null) {
    return outResult;
  }

  const reqTicks = getInteractionRequiredTicks(focused.kind, focused.subkind);
  if (reqTicks <= 1) {
    // Instant action (`door`, `pickup`, `quest_giver`).
    outResult.started = true;
    outResult.completed = true;
    outResult.completedTargetId = focused.id;
    outResult.completedKind = focused.kind;
    outResult.progress = 1;
    return outResult;
  }

  state.activeTargetId = focused.id;
  state.activeKind = focused.kind;
  state.anchorX = actorPos.x;
  state.anchorY = actorPos.y;
  state.anchorZ = actorPos.z;
  state.elapsedTicks = 1;
  state.requiredTicks = reqTicks;
  state.progress = 1 / reqTicks;

  outResult.started = true;
  outResult.activeTargetId = focused.id;
  outResult.activeKind = focused.kind;
  outResult.progress = state.progress;
  return outResult;
}

// ---------------------------------------------------------------------------------------------
// 2. Single-player pause freeze vs online 60 s away / 180 s seat-release rules (V-GAME-041)

export const ONLINE_AWAY_SECONDS = 60;
export const ONLINE_AWAY_TICKS = ONLINE_AWAY_SECONDS * TICK_RATE; // 3,600 ticks
export const ONLINE_IDLE_KICK_SECONDS = 180;
export const ONLINE_IDLE_KICK_TICKS = ONLINE_IDLE_KICK_SECONDS * TICK_RATE; // 10,800 ticks

export interface PauseController {
  readonly isOnline: boolean;
  menuOpen: boolean;
  steppedTicks: number;
  frozenFrames: number;
}

export function createPauseController(options: { readonly isOnline: boolean }): PauseController {
  return {
    isOnline: options.isOnline,
    menuOpen: false,
    steppedTicks: 0,
    frozenFrames: 0,
  };
}

/** Toggles the `Esc` pause menu (`V-GAME-041`). */
export function togglePauseMenu(ctrl: PauseController): boolean {
  ctrl.menuOpen = !ctrl.menuOpen;
  return ctrl.menuOpen;
}

export function setPauseMenuOpen(ctrl: PauseController, open: boolean): void {
  ctrl.menuOpen = open;
}

/**
 * True when the simulation should advance on this tick (`false` in single-player while `menuOpen`
 * is true; always `true` online per `V-GAME-041`).
 */
export function shouldStepSimulation(ctrl: Readonly<PauseController>): boolean {
  return ctrl.isOnline ? true : !ctrl.menuOpen;
}

/**
 * Runs `frames` fixed-rate steps gated by `shouldStepSimulation(ctrl)` and returns how many
 * simulation ticks actually advanced (`0` while paused in single-player).
 */
export function runPausableSteps(
  ctrl: PauseController,
  frames: number,
  stepFn: () => void,
): number {
  let advanced = 0;
  for (let i = 0; i < frames; i++) {
    if (shouldStepSimulation(ctrl)) {
      stepFn();
      ctrl.steppedTicks++;
      advanced++;
    } else {
      ctrl.frozenFrames++;
    }
  }
  return advanced;
}

export interface SeatIdleCommandSample {
  readonly moveX: number;
  readonly moveZ: number;
  readonly buttons: number;
  readonly yawDelta?: number;
  readonly pitchDelta?: number;
}

export interface SeatIdleState {
  idleTicks: number;
  away: boolean;
  moveToSpectate: boolean;
  freeSeat: boolean;
}

export interface SeatIdleStepResult {
  idleTicks: number;
  away: boolean;
  becameAway: boolean;
  moveToSpectate: boolean;
  freeSeat: boolean;
  becameFreed: boolean;
}

export function createSeatIdleState(): SeatIdleState {
  return {
    idleTicks: 0,
    away: false,
    moveToSpectate: false,
    freeSeat: false,
  };
}

export function createSeatIdleStepResult(): SeatIdleStepResult {
  return {
    idleTicks: 0,
    away: false,
    becameAway: false,
    moveToSpectate: false,
    freeSeat: false,
    becameFreed: false,
  };
}

/** True when a command sample carries non-zero movement, button press, or look delta. */
export function hasCommandInputActivity(sample: SeatIdleCommandSample): boolean {
  return (
    sample.moveX !== 0 ||
    sample.moveZ !== 0 ||
    sample.buttons !== 0 ||
    (sample.yawDelta ?? 0) !== 0 ||
    (sample.pitchDelta ?? 0) !== 0
  );
}

/**
 * Steps online seat idle tracking for one `60 Hz` tick (`V-GAME-041`):
 * - `60 s` (`3,600` ticks) with no input -> `away = true`, `moveToSpectate = true`.
 * - `180 s` (`10,800` ticks) with no input -> `freeSeat = true`.
 * - Any active input prior to `freeSeat` clears `idleTicks`, `away`, and `moveToSpectate`.
 */
export function stepSeatIdle(
  state: SeatIdleState,
  inputActiveOrSample: boolean | SeatIdleCommandSample,
  outResult: SeatIdleStepResult = createSeatIdleStepResult(),
): SeatIdleStepResult {
  const active =
    typeof inputActiveOrSample === 'boolean'
      ? inputActiveOrSample
      : hasCommandInputActivity(inputActiveOrSample);

  const wasAway = state.away;
  const wasFreed = state.freeSeat;

  if (!state.freeSeat) {
    if (active) {
      state.idleTicks = 0;
      state.away = false;
      state.moveToSpectate = false;
    } else {
      state.idleTicks++;
      if (state.idleTicks >= ONLINE_AWAY_TICKS) {
        state.away = true;
        state.moveToSpectate = true;
      }
      if (state.idleTicks >= ONLINE_IDLE_KICK_TICKS) {
        state.freeSeat = true;
      }
    }
  }

  outResult.idleTicks = state.idleTicks;
  outResult.away = state.away;
  outResult.becameAway = !wasAway && state.away;
  outResult.moveToSpectate = state.moveToSpectate;
  outResult.freeSeat = state.freeSeat;
  outResult.becameFreed = !wasFreed && state.freeSeat;
  return outResult;
}
