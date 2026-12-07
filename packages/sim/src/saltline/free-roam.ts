/**
 * Free Roam weapon-free open-campus mode rules, living-campus civilian population, zero-damage
 * invariants, and the shared 11-step Fly Mode controller (`V-MODE-035`, `V-MODE-036`, `V-MODE-037`).
 *
 * Pure erasable TypeScript in the shared simulation rules core: zero browser, three.js, ws, Node,
 * or ambient clock/randomness imports.
 */

import { createNavPath, createNavPoint, type Nav, type NavPath, type NavPoint } from './nav.ts';
import {
  createMoveEvents,
  DEFAULT_MOVE_TUNING,
  type MoveEvents,
  type MoveTuning,
  type MoveWorld,
  type StepPlayerTuning,
  stepPlayer,
} from './player.ts';
import { Rng } from './rng.ts';
import { createPlayerState, type PlayerState, resetPlayer } from './state.ts';
import { Btn, type Command, createCommand, TICK_DT, type Vec3 } from './types.ts';
import { hypot2 } from './vec.ts';

// ---------------------------------------------------------------------------
// 1. Free Roam mode configuration & density presets (V-MODE-035, V-MODE-037)
// ---------------------------------------------------------------------------

/** Canonical immutable Free Roam mode invariants (`V-MODE-035`, `V-MODE-037`). */
export const FREE_ROAM_MODE_CONFIG = Object.freeze({
  modeId: 'free-roam' as const,
  maxHumans: 16,
  hasScores: false,
  hasTimeLimit: false,
  hasArenaBoundary: false,
  combatBots: 0,
  hostileForces: 0,
  civiliansEnabled: true,
  weaponsEnabled: false,
  destructionEnabled: false,
});

export type FreeRoamDensity = 'empty' | 'light' | 'default' | 'busy';

export type CivilianPedestrianKind = 'student' | 'staff' | 'vendor';

export type CivilianEntityKind = CivilianPedestrianKind | 'civilian-vehicle';

export const FREE_ROAM_DENSITY_COUNTS: Readonly<
  Record<FreeRoamDensity, { readonly pedestrians: number; readonly vehicles: number }>
> = Object.freeze({
  empty: Object.freeze({ pedestrians: 0, vehicles: 0 }),
  light: Object.freeze({ pedestrians: 16, vehicles: 4 }),
  default: Object.freeze({ pedestrians: 36, vehicles: 10 }),
  busy: Object.freeze({ pedestrians: 64, vehicles: 18 }),
});

// ---------------------------------------------------------------------------
// 2. 11-step Fly Mode controller (V-MODE-036)
// ---------------------------------------------------------------------------

/** Eleven canonical fly speeds in m/s (`V-MODE-036`; 1-based step 6 = 26 m/s). */
export const FLY_SPEED_STEPS_MPS = Object.freeze([
  3, 5, 8, 12, 18, 26, 38, 55, 80, 120, 180,
] as const);

/** Ctrl speed multiplier in fly mode (`V-MODE-036`; 26 m/s * 3 = 78 m/s at step 6). */
export const FLY_BOOST_MULTIPLIER = 3;

/** Maximum altitude ceiling in metres in fly mode (`V-MODE-036`). */
export const FLY_MAX_ALTITUDE_M = 1500;

/** Maximum interval between two Space presses that counts as a double-tap toggle (`V-MODE-036`). */
export const DOUBLE_TAP_SPACE_WINDOW_S = 0.3;

export type FlyAllowedMode =
  | 'free-roam'
  | 'sandbox'
  | 'ffa'
  | 'tdm'
  | 'search-and-destroy'
  | 'battle-royale'
  | 'last-stand';

export interface FlyState {
  flying: boolean;
  /** 1-based speed step in `[1, 11]` (default `6` = `26 m/s`). */
  step: number;
  pos: Vec3;
  vel: Vec3;
  yaw: number;
  pitch: number;
  prevToggleKey: boolean;
  prevSpaceKey: boolean;
  sinceLastSpacePressS: number;
}

export interface FlyInput {
  /** Forward/backward axis in `[-1, 1]` (`+1` = forward). */
  readonly moveForward?: number;
  /** Right/left strafe axis in `[-1, 1]` (`+1` = right). */
  readonly moveRight?: number;
  /** Vertical climb/descend axis in `[-1, 1]` (`+1` = up, `-1` = down). */
  readonly moveUp?: number;
  readonly yaw?: number;
  readonly pitch?: number;
  /** State of the `Y` fly-toggle key (`true` when held/pressed). */
  readonly toggleFlyKey?: boolean;
  /** State of `Space` key for double-tap fly toggle. */
  readonly spaceKey?: boolean;
  /** Speed-step change from mouse wheel or `+/-` keys (e.g. `-1`, `0`, `+1`). */
  readonly stepDelta?: number;
  /** True when `Ctrl` is held (`3x` boost). */
  readonly ctrlBoost?: boolean;
}

/** Creates an initialized `FlyState` (`initialStep` defaults to `6` = `26 m/s`, `V-MODE-036`). */
export function createFlyState(initialStep = 6, pos?: Readonly<Vec3>): FlyState {
  const clampedStep = Math.min(FLY_SPEED_STEPS_MPS.length, Math.max(1, Math.round(initialStep)));
  return {
    flying: false,
    step: clampedStep,
    pos: { x: pos?.x ?? 0, y: pos?.y ?? 0, z: pos?.z ?? 0 },
    vel: { x: 0, y: 0, z: 0 },
    yaw: 0,
    pitch: 0,
    prevToggleKey: false,
    prevSpaceKey: false,
    sinceLastSpacePressS: Number.POSITIVE_INFINITY,
  };
}

/** Returns the target fly speed in m/s for 1-based `step` (`1..11`) and `ctrlBoost` (`V-MODE-036`). */
export function flySpeedForStep(step: number, ctrlBoost = false): number {
  const idx = Math.min(FLY_SPEED_STEPS_MPS.length, Math.max(1, Math.round(step))) - 1;
  const base = FLY_SPEED_STEPS_MPS[idx] as number;
  return ctrlBoost ? base * FLY_BOOST_MULTIPLIER : base;
}

/**
 * Advances `flyState` by `dt` seconds (`V-MODE-036`):
 * - Toggles fly only in `'free-roam'` and `'sandbox'` via `Y` (`toggleFlyKey`) or double-tapping
 *   `Space` within `DOUBLE_TAP_SPACE_WINDOW_S` (`0.30 s`).
 * - Adjusts speed step (`1..11`) via `stepDelta`.
 * - Disables gravity and box collision while flying, moves at `flySpeedForStep(step, ctrlBoost)`,
 *   clamps altitude `y <= 1,500 m`, and exits fly cleanly upon descending onto ground.
 */
export function stepFlyMode(
  flyState: FlyState,
  input: FlyInput,
  groundHeightAtXZ: (x: number, z: number) => number,
  dt = TICK_DT,
  allowedMode: FlyAllowedMode = 'free-roam',
): FlyState {
  const flyPermitted = allowedMode === 'free-roam' || allowedMode === 'sandbox';
  if (!flyPermitted) {
    flyState.flying = false;
    flyState.vel.x = 0;
    flyState.vel.y = 0;
    flyState.vel.z = 0;
    flyState.prevToggleKey = Boolean(input.toggleFlyKey);
    flyState.prevSpaceKey = Boolean(input.spaceKey);
    return flyState;
  }

  if (Number.isFinite(flyState.sinceLastSpacePressS)) {
    flyState.sinceLastSpacePressS += dt;
  }

  const toggleNow = Boolean(input.toggleFlyKey);
  const spaceNow = Boolean(input.spaceKey);
  const toggleEdge = toggleNow && !flyState.prevToggleKey;
  const spaceEdge = spaceNow && !flyState.prevSpaceKey;
  flyState.prevToggleKey = toggleNow;
  flyState.prevSpaceKey = spaceNow;

  let doubleTapSpace = false;
  if (spaceEdge) {
    if (flyState.sinceLastSpacePressS <= DOUBLE_TAP_SPACE_WINDOW_S) {
      doubleTapSpace = true;
      flyState.sinceLastSpacePressS = Number.POSITIVE_INFINITY;
    } else {
      flyState.sinceLastSpacePressS = 0;
    }
  }

  if (input.stepDelta !== undefined && input.stepDelta !== 0) {
    flyState.step = Math.min(
      FLY_SPEED_STEPS_MPS.length,
      Math.max(1, Math.round(flyState.step + input.stepDelta)),
    );
  }

  if (toggleEdge || doubleTapSpace) {
    flyState.flying = !flyState.flying;
    if (!flyState.flying) {
      flyState.vel.x = 0;
      flyState.vel.y = 0;
      flyState.vel.z = 0;
      return flyState;
    }
  }

  if (!flyState.flying) {
    return flyState;
  }

  if (typeof input.yaw === 'number') flyState.yaw = input.yaw;
  if (typeof input.pitch === 'number') {
    flyState.pitch = Math.min(1.5, Math.max(-1.5, input.pitch));
  }

  const fwd = Math.min(1, Math.max(-1, input.moveForward ?? 0));
  const right = Math.min(1, Math.max(-1, input.moveRight ?? 0));
  const up = Math.min(1, Math.max(-1, input.moveUp ?? 0));

  const sin = Math.sin(flyState.yaw);
  const cos = Math.cos(flyState.yaw);
  let dx = right * cos - fwd * sin;
  let dz = -right * sin - fwd * cos;
  let dy = up;

  const mag3 = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (mag3 > 1) {
    dx /= mag3;
    dy /= mag3;
    dz /= mag3;
  }

  const speed = flySpeedForStep(flyState.step, Boolean(input.ctrlBoost));
  flyState.vel.x = dx * speed;
  flyState.vel.y = dy * speed;
  flyState.vel.z = dz * speed;

  flyState.pos.x += flyState.vel.x * dt;
  flyState.pos.y += flyState.vel.y * dt;
  flyState.pos.z += flyState.vel.z * dt;

  // Enforce strict 1,500 m ceiling (`V-MODE-036`).
  if (flyState.pos.y > FLY_MAX_ALTITUDE_M) {
    flyState.pos.y = FLY_MAX_ALTITUDE_M;
    if (flyState.vel.y > 0) flyState.vel.y = 0;
  }

  // Descending onto ground snaps feet to ground and exits fly mode (`V-MODE-036`).
  const groundY = groundHeightAtXZ(flyState.pos.x, flyState.pos.z);
  if (flyState.vel.y < 0 && flyState.pos.y <= groundY) {
    flyState.pos.y = groundY;
    flyState.vel.x = 0;
    flyState.vel.y = 0;
    flyState.vel.z = 0;
    flyState.flying = false;
  }

  return flyState;
}

// ---------------------------------------------------------------------------
// 3. Free Roam world session, civilians & zero-damage player simulation
// ---------------------------------------------------------------------------

export interface FreeRoamWorld extends MoveWorld {
  groundHeight(x: number, z: number, maxY?: number): number;
}

export interface FreeRoamBoundaryStatus {
  readonly outside: false;
  readonly countdownS: null;
  readonly killed: false;
}

export interface CivilianEntity {
  readonly id: string;
  readonly kind: CivilianEntityKind;
  pos: Vec3;
  vel: Vec3;
  yaw: number;
  goalX: number;
  goalZ: number;
  cruiseSpeedMps: number;
  health: number;
  readonly maxHealth: number;
}

export interface FreeRoamHumanPlayer {
  readonly id: string;
  readonly playerState: PlayerState;
  readonly fly: FlyState;
  readonly equippedWeapon: null;
  readonly weaponSlots: readonly never[];
  readonly weaponMenuAvailable: false;
  readonly loadoutAvailable: false;
  readonly godModeToggleNeeded: false;
  health: number;
  readonly maxHealth: number;
}

export interface FreeRoamPlayerInput extends FlyInput {
  readonly sprint?: boolean;
  readonly crouch?: boolean;
  readonly jump?: boolean;
  // Combat inputs accepted and strictly ignored (`V-MODE-037`)
  readonly fire?: boolean;
  readonly aim?: boolean;
  readonly reload?: boolean;
  readonly melee?: boolean;
  readonly throw?: boolean;
}

export interface FreeRoamStepStats {
  shotsFired: number;
  meleeSwings: number;
  throwsTriggered: number;
  damageEvents: number;
  destructionEvents: number;
  boundaryWarnings: number;
  boundaryDeaths: number;
  rescuesTriggered: number;
}

export interface FreeRoamSessionOptions {
  readonly seed?: number;
  readonly density?: FreeRoamDensity;
  readonly maxHumans?: number;
  readonly moveTuning?: Readonly<MoveTuning>;
}

export interface FreeRoamSession {
  readonly config: typeof FREE_ROAM_MODE_CONFIG;
  readonly world: FreeRoamWorld;
  readonly nav: Nav | null;
  readonly density: FreeRoamDensity;
  readonly scores: null;
  readonly timeLimitS: null;
  readonly ammoBoxCount: 0;
  readonly weaponPickupCount: 0;
  readonly combatBotCount: 0;
  readonly hostileForceCount: 0;
  readonly humans: Map<string, FreeRoamHumanPlayer>;
  readonly civilians: CivilianEntity[];
  readonly stats: FreeRoamStepStats;
  tick: number;
  evaluateBoundary(x: number, z: number): FreeRoamBoundaryStatus;
  joinHuman(playerId: string, spawnPos?: Partial<Vec3>): FreeRoamHumanPlayer;
  leaveHuman(playerId: string): boolean;
  countPedestrians(): number;
  countCivilianVehicles(): number;
  stepSession(dt?: number): void;
}

const ZERO_DAMAGE_BOUNDARY: FreeRoamBoundaryStatus = Object.freeze({
  outside: false,
  countdownS: null,
  killed: false,
});

const EMPTY_WEAPON_SLOTS: readonly never[] = Object.freeze([]);

const PEDESTRIAN_KINDS: readonly CivilianPedestrianKind[] = Object.freeze([
  'student',
  'staff',
  'vendor',
]);

function createZeroDamageMoveTuning(base: Readonly<MoveTuning>): Readonly<MoveTuning> {
  return Object.freeze({
    ...base,
    adsCancelsSprint: true,
    fallDamageSpeed: Number.POSITIVE_INFINITY,
    fallDamageScale: 0,
    rescueDamage: 0,
    regenEnabled: true,
  });
}

function pickWalkableCampusPoint(
  world: FreeRoamWorld,
  nav: Nav | null,
  rng: Rng,
  out: NavPoint,
): Vec3 {
  if (nav) {
    const cx = nav.minX + nav.w * nav.cell * 0.5;
    const cz = nav.minZ + nav.h * nav.cell * 0.5;
    const radius = Math.max(80, Math.min(nav.w, nav.h) * nav.cell * 0.35);
    if (nav.randomPoint(cx, cz, radius, rng, out)) {
      return {
        x: out.x,
        y: world.groundHeight(out.x, out.z, 80),
        z: out.z,
      };
    }
  }
  const b = world.bounds;
  const x = b ? rng.range(b.min.x * 0.5, b.max.x * 0.5) : rng.range(-100, 100);
  const z = b ? rng.range(b.min.z * 0.5, b.max.z * 0.5) : rng.range(-100, 100);
  return { x, y: world.groundHeight(x, z, 80), z };
}

/**
 * Creates a weapon-free, boundary-free Free Roam campus session populated with deterministic
 * civilian pedestrians and street vehicles (`V-MODE-035`, `V-MODE-037`).
 */
export function createFreeRoamSession(
  world: FreeRoamWorld,
  nav: Nav | null = null,
  opts: FreeRoamSessionOptions = {},
): FreeRoamSession {
  const seed = (opts.seed ?? 0xf7ee_70a4) >>> 0;
  const rng = new Rng(seed);
  const density: FreeRoamDensity = opts.density ?? 'default';
  const maxHumans = Math.min(
    FREE_ROAM_MODE_CONFIG.maxHumans,
    Math.max(1, Math.floor(opts.maxHumans ?? FREE_ROAM_MODE_CONFIG.maxHumans)),
  );
  const zeroDmgMove = createZeroDamageMoveTuning(opts.moveTuning ?? DEFAULT_MOVE_TUNING);
  const stepTuning: StepPlayerTuning = { move: zeroDmgMove };

  const counts = FREE_ROAM_DENSITY_COUNTS[density];
  const civilians: CivilianEntity[] = [];
  const scratchPt = createNavPoint();

  // Populate living-campus civilian pedestrians (students, staff, vendors).
  for (let i = 0; i < counts.pedestrians; i++) {
    const start = pickWalkableCampusPoint(world, nav, rng, scratchPt);
    const goal = pickWalkableCampusPoint(world, nav, rng, scratchPt);
    const kind = PEDESTRIAN_KINDS[i % PEDESTRIAN_KINDS.length] as CivilianPedestrianKind;
    civilians.push({
      id: `civ-ped-${i}`,
      kind,
      pos: { x: start.x, y: start.y, z: start.z },
      vel: { x: 0, y: 0, z: 0 },
      yaw: Math.atan2(start.x - goal.x, start.z - goal.z),
      goalX: goal.x,
      goalZ: goal.z,
      cruiseSpeedMps: rng.range(1.25, 1.65),
      health: 100,
      maxHealth: 100,
    });
  }

  // Populate civilian street vehicles (CityBus / campus cars).
  for (let i = 0; i < counts.vehicles; i++) {
    const start = pickWalkableCampusPoint(world, nav, rng, scratchPt);
    const goal = pickWalkableCampusPoint(world, nav, rng, scratchPt);
    civilians.push({
      id: `civ-veh-${i}`,
      kind: 'civilian-vehicle',
      pos: { x: start.x, y: start.y, z: start.z },
      vel: { x: 0, y: 0, z: 0 },
      yaw: Math.atan2(start.x - goal.x, start.z - goal.z),
      goalX: goal.x,
      goalZ: goal.z,
      cruiseSpeedMps: rng.range(6.0, 10.5),
      health: 100,
      maxHealth: 100,
    });
  }

  const humans = new Map<string, FreeRoamHumanPlayer>();
  const stats: FreeRoamStepStats = {
    shotsFired: 0,
    meleeSwings: 0,
    throwsTriggered: 0,
    damageEvents: 0,
    destructionEvents: 0,
    boundaryWarnings: 0,
    boundaryDeaths: 0,
    rescuesTriggered: 0,
  };

  const session: FreeRoamSession & { readonly _stepTuning: StepPlayerTuning; readonly _rng: Rng } =
    {
      config: FREE_ROAM_MODE_CONFIG,
      world,
      nav,
      density,
      scores: null,
      timeLimitS: null,
      ammoBoxCount: 0,
      weaponPickupCount: 0,
      combatBotCount: 0,
      hostileForceCount: 0,
      humans,
      civilians,
      stats,
      tick: 0,
      _stepTuning: stepTuning,
      _rng: rng,

      evaluateBoundary(_x: number, _z: number): FreeRoamBoundaryStatus {
        return ZERO_DAMAGE_BOUNDARY;
      },

      joinHuman(playerId: string, spawnPos?: Partial<Vec3>): FreeRoamHumanPlayer {
        if (!humans.has(playerId) && humans.size >= maxHumans) {
          throw new RangeError(`Free Roam room is full (max ${maxHumans} humans)`);
        }
        const sx = spawnPos?.x ?? 0;
        const sz = spawnPos?.z ?? 0;
        const sy = spawnPos?.y ?? world.groundHeight(sx, sz, 80);

        const ps = createPlayerState({
          move: zeroDmgMove,
          weapons: {
            primary: { magSize: 0, reserve: 0 } as never,
            sidearm: { magSize: 0, reserve: 0 } as never,
          } as never,
        });
        resetPlayer(ps, sx, sy, sz, 0, {
          move: zeroDmgMove,
          weapons: {
            primary: { magSize: 0, reserve: 0 } as never,
            sidearm: { magSize: 0, reserve: 0 } as never,
          } as never,
        });
        ps.weapon.primaryAmmo = 0;
        ps.weapon.primaryReserve = 0;
        ps.weapon.sidearmAmmo = 0;
        ps.weapon.sidearmReserve = 0;

        const human: FreeRoamHumanPlayer = {
          id: playerId,
          playerState: ps,
          fly: createFlyState(6, { x: sx, y: sy, z: sz }),
          equippedWeapon: null,
          weaponSlots: EMPTY_WEAPON_SLOTS,
          weaponMenuAvailable: false,
          loadoutAvailable: false,
          godModeToggleNeeded: false,
          health: 100,
          maxHealth: 100,
        };
        humans.set(playerId, human);
        return human;
      },

      leaveHuman(playerId: string): boolean {
        return humans.delete(playerId);
      },

      countPedestrians(): number {
        let count = 0;
        for (let i = 0; i < civilians.length; i++) {
          const c = civilians[i] as CivilianEntity;
          if (c.kind !== 'civilian-vehicle') count++;
        }
        return count;
      },

      countCivilianVehicles(): number {
        let count = 0;
        for (let i = 0; i < civilians.length; i++) {
          const c = civilians[i] as CivilianEntity;
          if (c.kind === 'civilian-vehicle') count++;
        }
        return count;
      },

      stepSession(dt = TICK_DT): void {
        session.tick += 1;
        for (let i = 0; i < civilians.length; i++) {
          const c = civilians[i] as CivilianEntity;
          const dx = c.goalX - c.pos.x;
          const dz = c.goalZ - c.pos.z;
          const dist = hypot2(dx, dz);
          if (dist < 1.5) {
            const nextGoal = pickWalkableCampusPoint(world, nav, rng, scratchPt);
            c.goalX = nextGoal.x;
            c.goalZ = nextGoal.z;
          } else {
            const step = Math.min(dist, c.cruiseSpeedMps * dt);
            c.vel.x = (dx / dist) * c.cruiseSpeedMps;
            c.vel.z = (dz / dist) * c.cruiseSpeedMps;
            c.pos.x += (dx / dist) * step;
            c.pos.z += (dz / dist) * step;
            c.pos.y = world.groundHeight(c.pos.x, c.pos.z, c.pos.y + 4);
            c.yaw = Math.atan2(-dx, -dz);
          }
          // Civilians in Free Roam are strictly invulnerable (`V-MODE-037`).
          c.health = c.maxHealth;
        }
      },
    };

  return session;
}

const reusableCmd: Command = createCommand();
const reusableMoveEvents: MoveEvents = createMoveEvents();

/**
 * Steps one Free Roam human player by `dt` seconds (`V-MODE-035`, `V-MODE-036`, `V-MODE-037`):
 * - Ignores `fire`, `aim`, `reload`, `melee`, and `throw` inputs completely (`0` attacks/damage).
 * - Runs 11-step Fly Mode when toggled, or swept zero-damage ground movement otherwise.
 * - Falls, vehicle impacts, and out-of-world rescues cost `0` health (`health === 100`).
 */
export function stepFreeRoamPlayer(
  session: FreeRoamSession,
  playerId: string,
  input: FreeRoamPlayerInput,
  dt = TICK_DT,
): FreeRoamHumanPlayer {
  const player = session.humans.get(playerId);
  if (!player) {
    throw new RangeError(`Unknown Free Roam player: ${playerId}`);
  }

  const ps = player.playerState;
  const fly = player.fly;

  // Sync fly origin from current player state before evaluating toggle.
  if (!fly.flying) {
    fly.pos.x = ps.pos.x;
    fly.pos.y = ps.pos.y;
    fly.pos.z = ps.pos.z;
    fly.yaw = ps.yaw;
    fly.pitch = ps.pitch;
  }

  stepFlyMode(fly, input, (x, z) => session.world.groundHeight(x, z, 1600), dt, 'free-roam');

  if (fly.flying) {
    ps.pos.x = fly.pos.x;
    ps.pos.y = fly.pos.y;
    ps.pos.z = fly.pos.z;
    ps.vel.x = fly.vel.x;
    ps.vel.y = fly.vel.y;
    ps.vel.z = fly.vel.z;
    ps.yaw = fly.yaw;
    ps.pitch = fly.pitch;
    ps.onGround = false;
    ps.airTicks = 0;
    ps.fallSpeed = 0;
  } else {
    // If we just landed out of fly mode, sync landed feet position back to PlayerState.
    if (ps.pos.x !== fly.pos.x || ps.pos.y !== fly.pos.y || ps.pos.z !== fly.pos.z) {
      ps.pos.x = fly.pos.x;
      ps.pos.y = fly.pos.y;
      ps.pos.z = fly.pos.z;
      ps.vel.x = 0;
      ps.vel.y = 0;
      ps.vel.z = 0;
      ps.onGround = true;
      ps.airTicks = 0;
      ps.fallSpeed = 0;
    }

    // Build movement-only command: fire, aim, reload, melee, and throw are strictly ignored!
    reusableCmd.seq = (reusableCmd.seq + 1) & 0xffff;
    reusableCmd.moveX = Math.min(1, Math.max(-1, input.moveRight ?? 0));
    reusableCmd.moveZ = Math.min(1, Math.max(-1, input.moveForward ?? 0));
    reusableCmd.yaw = input.yaw ?? ps.yaw;
    reusableCmd.pitch = input.pitch ?? ps.pitch;
    let buttons = 0;
    if (input.sprint) buttons |= Btn.SPRINT;
    if (input.crouch) buttons |= Btn.CROUCH;
    if (input.jump) buttons |= Btn.JUMP;
    reusableCmd.buttons = buttons;

    const internal = session as FreeRoamSession & { readonly _stepTuning: StepPlayerTuning };
    stepPlayer(session.world, ps, reusableCmd, internal._stepTuning, reusableMoveEvents);
    if (reusableMoveEvents.rescued) {
      session.stats.rescuesTriggered += 1;
    }
  }

  // Enforce zero-damage & boundary-free invariants (`V-MODE-035`, `V-MODE-037`).
  ps.alive = true;
  ps.health = ps.maxHealth;
  player.health = player.maxHealth;

  const boundary = session.evaluateBoundary(ps.pos.x, ps.pos.z);
  if (boundary.outside) session.stats.boundaryWarnings += 1;
  if (boundary.killed) session.stats.boundaryDeaths += 1;

  return player;
}

/**
 * Resolves a vehicle collision against a civilian, human player, or world structure in Free Roam
 * (`V-MODE-037`): deals `0` damage, leaves all participants at `100` full health, and triggers `0`
 * destruction events.
 */
export function resolveFreeRoamVehicleImpact(
  session: FreeRoamSession,
  impact: {
    readonly speedMps: number;
    readonly vehicleDirX?: number;
    readonly vehicleDirZ?: number;
    readonly civilianIndex?: number;
    readonly playerId?: string;
  },
): {
  readonly appliedDamage: 0;
  readonly destructionTriggered: false;
  readonly targetHealthAfter: number;
} {
  const pushX = impact.vehicleDirX ?? 1;
  const pushZ = impact.vehicleDirZ ?? 0;
  const norm = hypot2(pushX, pushZ) || 1;
  const nudge = Math.min(1.2, Math.max(0, impact.speedMps * 0.04));

  if (impact.civilianIndex !== undefined) {
    const civ = session.civilians[impact.civilianIndex];
    if (civ) {
      civ.pos.x += (pushX / norm) * nudge;
      civ.pos.z += (pushZ / norm) * nudge;
      civ.pos.y = session.world.groundHeight(civ.pos.x, civ.pos.z, civ.pos.y + 4);
      civ.health = civ.maxHealth;
      return {
        appliedDamage: 0,
        destructionTriggered: false,
        targetHealthAfter: civ.health,
      };
    }
  }

  if (impact.playerId !== undefined) {
    const human = session.humans.get(impact.playerId);
    if (human) {
      human.playerState.pos.x += (pushX / norm) * nudge;
      human.playerState.pos.z += (pushZ / norm) * nudge;
      human.playerState.pos.y = session.world.groundHeight(
        human.playerState.pos.x,
        human.playerState.pos.z,
        human.playerState.pos.y + 4,
      );
      human.playerState.health = human.playerState.maxHealth;
      human.health = human.maxHealth;
      return {
        appliedDamage: 0,
        destructionTriggered: false,
        targetHealthAfter: human.health,
      };
    }
  }

  return {
    appliedDamage: 0,
    destructionTriggered: false,
    targetHealthAfter: 100,
  };
}

/**
 * Helper to walk a Free Roam player along an A* `NavPath` on the campus world (`V-MODE-035`).
 */
export function followNavPathInFreeRoam(
  session: FreeRoamSession,
  playerId: string,
  goalX: number,
  goalZ: number,
  maxTicks = 12_000,
): { reached: boolean; ticks: number; pathWaypoints: number } {
  const player = session.humans.get(playerId);
  if (!player || !session.nav) {
    return { reached: false, ticks: 0, pathWaypoints: 0 };
  }

  const path: NavPath = createNavPath(64);
  const ok = session.nav.findPath(
    player.playerState.pos.x,
    player.playerState.pos.z,
    goalX,
    goalZ,
    path,
  );
  if (!ok || path.length === 0) {
    return { reached: false, ticks: 0, pathWaypoints: 0 };
  }

  let wp = 0;
  let ticks = 0;
  let stallTicks = 0;
  let evadeTicks = 0;
  let evadeDir = 1;
  let anchorX = player.playerState.pos.x;
  let anchorZ = player.playerState.pos.z;

  while (ticks < maxTicks && wp < path.length) {
    const tx = path.xz[wp * 2] as number;
    const tz = path.xz[wp * 2 + 1] as number;
    const dx = tx - player.playerState.pos.x;
    const dz = tz - player.playerState.pos.z;
    if (hypot2(dx, dz) <= 1.2) {
      wp += 1;
      stallTicks = 0;
      evadeTicks = 0;
      anchorX = player.playerState.pos.x;
      anchorZ = player.playerState.pos.z;
      continue;
    }

    if (hypot2(player.playerState.pos.x - anchorX, player.playerState.pos.z - anchorZ) >= 0.45) {
      anchorX = player.playerState.pos.x;
      anchorZ = player.playerState.pos.z;
      stallTicks = 0;
    } else {
      stallTicks += 1;
      if (stallTicks >= 15 && evadeTicks === 0) {
        // Slide clear of a 2 m nav-cell doorway jamb or prop edge, then replan from the cleared spot.
        evadeTicks = 45;
        stallTicks = 0;
      }
    }

    const yaw = Math.atan2(-dx, -dz);
    let moveRight = 0;
    if (evadeTicks > 0) {
      moveRight = evadeDir;
      evadeTicks -= 1;
      if (evadeTicks === 0) {
        evadeDir = -evadeDir;
        if (
          session.nav.findPath(
            player.playerState.pos.x,
            player.playerState.pos.z,
            goalX,
            goalZ,
            path,
          ) &&
          path.length > 0
        ) {
          wp = path.length > 1 ? 1 : 0;
        }
        anchorX = player.playerState.pos.x;
        anchorZ = player.playerState.pos.z;
      }
    }

    stepFreeRoamPlayer(session, playerId, {
      yaw,
      moveForward: 1,
      moveRight,
      sprint: evadeTicks === 0,
    });
    ticks += 1;
  }

  const finalDist = hypot2(goalX - player.playerState.pos.x, goalZ - player.playerState.pos.z);
  return {
    reached: wp >= path.length && finalDist <= 2.0,
    ticks,
    pathWaypoints: path.length,
  };
}
