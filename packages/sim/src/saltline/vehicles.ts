/**
 * Shared-rules 60 Hz raycast-wheel vehicle simulation, entry/exit & seat switching,
 * bail-out & mode-aware run-over damage, and deterministic client/server replay
 * (`V-VEH-011`, `V-VEH-014`, `V-VEH-033`, `V-VEH-047`).
 *
 * Portable rules-core invariants (`forbidden-imports.test.ts`):
 * - Zero browser/DOM, three.js, ws, or Node imports.
 * - Zero ambient clocks or `Math.random`.
 * - Erasable TypeScript only; zero per-tick heap allocations in `stepVehicle`.
 */
import { TICK_DT, type Vec3 } from './types.ts';
import { hypot2 } from './vec.ts';

// ---------------------------------------------------------------------------------------------
// 1. Constants & vehicle class tuning table (V-VEH-014, V-VEH-011, V-VEH-033)

export const KMH_TO_MPS = 1 / 3.6;
export const MPS_TO_KMH = 3.6;

export const VEHICLE_ENTRY_MAX_DIST_M = 2.5;
export const VEHICLE_ENTRY_DURATION_ENCLOSED_S = 0.8;
export const VEHICLE_ENTRY_DURATION_TWO_WHEELER_S = 0.3;
export const VEHICLE_ENTRY_TICKS_ENCLOSED = 48; // 0.8 s at 60 Hz
export const VEHICLE_ENTRY_TICKS_TWO_WHEELER = 18; // 0.3 s at 60 Hz
export const VEHICLE_MAX_SEATS = 8;
export const MAX_WHEELS = 4;
export const NO_OCCUPANT = -1;

export const VEHICLE_BAILOUT_SPEED_KMH = 30;
export const RUNOVER_MIN_DAMAGE_SPEED_KMH = 10;
export const RUNOVER_CAR_LETHAL_SPEED_KMH = 50;
export const RUNOVER_HEAVY_LETHAL_SPEED_KMH = 25;
export const RUNOVER_TWO_WHEELER_MAX_DAMAGE = 20;

export const VEHICLE_CLASS_IDS = [
  'compact_car',
  'suv',
  'pickup',
  'sports_coupe',
  'transit_bus',
  'dump_truck',
  'excavator',
  'golf_cart',
  'bike',
  'scooter',
] as const;

export type VehicleClassId = (typeof VEHICLE_CLASS_IDS)[number];

export type VehicleDamageCategory = 'car' | 'heavy' | 'two_wheeler';

export type VehicleGameMode = 'free_roam' | 'sandbox' | 'ffa' | 'tdm' | 'snd' | 'br' | 'last_stand';

export interface VehicleClassSpec {
  readonly id: VehicleClassId;
  readonly category: VehicleDamageCategory;
  readonly massKg: number;
  readonly seatCount: number;
  readonly wheelCount: 2 | 4;
  readonly halfWidthM: number;
  readonly halfLengthM: number;
  readonly heightM: number;
  readonly wheelbaseM: number;
  readonly suspensionRestM: number;
  readonly wheelRadiusM: number;
  readonly springStiffness: number;
  readonly springDamping: number;
  /** Target flat-asphalt top speed in km/h (`V-VEH-014`). */
  readonly topSpeedKmh: number;
  /** Target acceleration benchmark speed in km/h (`100` for cars, `50` for transit_bus, `null` otherwise). */
  readonly accelTargetKmh: number | null;
  /** Target seconds from `0` to `accelTargetKmh` on flat dry asphalt (`V-VEH-014`). */
  readonly accelTargetSec: number | null;
  /** Initial peak forward acceleration `a_0` (m/s^2) on flat dry asphalt (`dv/dt = a_0 * (1 - v / vMax)`). */
  readonly peakAccelMps2: number;
  readonly reverseMaxKmh: number;
  readonly brakeDecelMps2: number;
  readonly handbrakeDecelMps2: number;
  readonly coastDecelMps2: number;
  readonly lateralGripMps2: number;
  readonly maxSteerRad: number;
  /** True only on cars (`compact_car`, `suv`, `pickup`, `sports_coupe`) per `V-VEH-014`. */
  readonly canBoost: boolean;
  /** Entry animation ticks at 60 Hz (`48` = 0.8 s enclosed/4-wheel, `18` = 0.3 s bike/scooter). */
  readonly entryTicks: number;
  readonly maxHealth: number;
}

function solvePeakAccel(topSpeedKmh: number, targetKmh: number, targetSec: number): number {
  const vMax = topSpeedKmh * KMH_TO_MPS;
  return (-vMax * Math.log(1 - targetKmh / topSpeedKmh)) / targetSec;
}

export const VEHICLE_CLASSES: Readonly<Record<VehicleClassId, VehicleClassSpec>> = {
  compact_car: {
    id: 'compact_car',
    category: 'car',
    massKg: 1350,
    seatCount: 4,
    wheelCount: 4,
    halfWidthM: 0.92,
    halfLengthM: 2.15,
    heightM: 1.45,
    wheelbaseM: 2.65,
    suspensionRestM: 0.34,
    wheelRadiusM: 0.32,
    springStiffness: 38_000,
    springDamping: 4_800,
    topSpeedKmh: 170,
    accelTargetKmh: 100,
    accelTargetSec: 9.0,
    peakAccelMps2: solvePeakAccel(170, 100, 9.0),
    reverseMaxKmh: 38,
    brakeDecelMps2: 9.8,
    handbrakeDecelMps2: 7.2,
    coastDecelMps2: 1.1,
    lateralGripMps2: 18.0,
    maxSteerRad: 0.58,
    canBoost: true,
    entryTicks: VEHICLE_ENTRY_TICKS_ENCLOSED,
    maxHealth: 600,
  },
  suv: {
    id: 'suv',
    category: 'car',
    massKg: 2150,
    seatCount: 5,
    wheelCount: 4,
    halfWidthM: 1.02,
    halfLengthM: 2.45,
    heightM: 1.78,
    wheelbaseM: 2.9,
    suspensionRestM: 0.42,
    wheelRadiusM: 0.38,
    springStiffness: 52_000,
    springDamping: 6_400,
    topSpeedKmh: 180,
    accelTargetKmh: 100,
    accelTargetSec: 10.0,
    peakAccelMps2: solvePeakAccel(180, 100, 10.0),
    reverseMaxKmh: 36,
    brakeDecelMps2: 9.2,
    handbrakeDecelMps2: 6.8,
    coastDecelMps2: 1.05,
    lateralGripMps2: 16.5,
    maxSteerRad: 0.55,
    canBoost: true,
    entryTicks: VEHICLE_ENTRY_TICKS_ENCLOSED,
    maxHealth: 800,
  },
  pickup: {
    id: 'pickup',
    category: 'car',
    massKg: 2300,
    seatCount: 4,
    wheelCount: 4,
    halfWidthM: 1.04,
    halfLengthM: 2.7,
    heightM: 1.85,
    wheelbaseM: 3.25,
    suspensionRestM: 0.44,
    wheelRadiusM: 0.39,
    springStiffness: 56_000,
    springDamping: 6_800,
    topSpeedKmh: 175,
    accelTargetKmh: 100,
    accelTargetSec: 9.5,
    peakAccelMps2: solvePeakAccel(175, 100, 9.5),
    reverseMaxKmh: 36,
    brakeDecelMps2: 9.0,
    handbrakeDecelMps2: 6.8,
    coastDecelMps2: 1.1,
    lateralGripMps2: 16.0,
    maxSteerRad: 0.54,
    canBoost: true,
    entryTicks: VEHICLE_ENTRY_TICKS_ENCLOSED,
    maxHealth: 800,
  },
  sports_coupe: {
    id: 'sports_coupe',
    category: 'car',
    massKg: 1480,
    seatCount: 2,
    wheelCount: 4,
    halfWidthM: 0.96,
    halfLengthM: 2.22,
    heightM: 1.3,
    wheelbaseM: 2.68,
    suspensionRestM: 0.28,
    wheelRadiusM: 0.33,
    springStiffness: 48_000,
    springDamping: 5_800,
    topSpeedKmh: 250,
    accelTargetKmh: 100,
    accelTargetSec: 5.0,
    peakAccelMps2: solvePeakAccel(250, 100, 5.0),
    reverseMaxKmh: 45,
    brakeDecelMps2: 11.2,
    handbrakeDecelMps2: 8.0,
    coastDecelMps2: 1.2,
    lateralGripMps2: 22.0,
    maxSteerRad: 0.56,
    canBoost: true,
    entryTicks: VEHICLE_ENTRY_TICKS_ENCLOSED,
    maxHealth: 600,
  },
  transit_bus: {
    id: 'transit_bus',
    category: 'heavy',
    massKg: 12_500,
    seatCount: 8,
    wheelCount: 4,
    halfWidthM: 1.28,
    halfLengthM: 6.0,
    heightM: 3.15,
    wheelbaseM: 6.2,
    suspensionRestM: 0.45,
    wheelRadiusM: 0.52,
    springStiffness: 220_000,
    springDamping: 28_000,
    topSpeedKmh: 90,
    accelTargetKmh: 50,
    accelTargetSec: 12.0,
    peakAccelMps2: solvePeakAccel(90, 50, 12.0),
    reverseMaxKmh: 18,
    brakeDecelMps2: 6.8,
    handbrakeDecelMps2: 5.0,
    coastDecelMps2: 0.85,
    lateralGripMps2: 12.5,
    maxSteerRad: 0.62,
    canBoost: false,
    entryTicks: VEHICLE_ENTRY_TICKS_ENCLOSED,
    maxHealth: 1500,
  },
  dump_truck: {
    id: 'dump_truck',
    category: 'heavy',
    massKg: 14_000,
    seatCount: 2,
    wheelCount: 4,
    halfWidthM: 1.25,
    halfLengthM: 4.3,
    heightM: 3.1,
    wheelbaseM: 4.6,
    suspensionRestM: 0.48,
    wheelRadiusM: 0.55,
    springStiffness: 250_000,
    springDamping: 30_000,
    topSpeedKmh: 80,
    accelTargetKmh: null,
    accelTargetSec: null,
    peakAccelMps2: 2.35,
    reverseMaxKmh: 18,
    brakeDecelMps2: 6.5,
    handbrakeDecelMps2: 4.8,
    coastDecelMps2: 0.9,
    lateralGripMps2: 12.0,
    maxSteerRad: 0.55,
    canBoost: false,
    entryTicks: VEHICLE_ENTRY_TICKS_ENCLOSED,
    maxHealth: 1200,
  },
  excavator: {
    id: 'excavator',
    category: 'heavy',
    massKg: 18_000,
    seatCount: 1,
    wheelCount: 4,
    halfWidthM: 1.45,
    halfLengthM: 3.2,
    heightM: 3.15,
    wheelbaseM: 3.0,
    suspensionRestM: 0.25,
    wheelRadiusM: 0.45,
    springStiffness: 360_000,
    springDamping: 45_000,
    topSpeedKmh: 10,
    accelTargetKmh: null,
    accelTargetSec: null,
    peakAccelMps2: 1.9,
    reverseMaxKmh: 8,
    brakeDecelMps2: 5.5,
    handbrakeDecelMps2: 5.5,
    coastDecelMps2: 1.5,
    lateralGripMps2: 14.0,
    maxSteerRad: 0.75,
    canBoost: false,
    entryTicks: VEHICLE_ENTRY_TICKS_ENCLOSED,
    maxHealth: 1500,
  },
  golf_cart: {
    id: 'golf_cart',
    category: 'car',
    massKg: 480,
    seatCount: 2,
    wheelCount: 4,
    halfWidthM: 0.62,
    halfLengthM: 1.25,
    heightM: 1.75,
    wheelbaseM: 1.68,
    suspensionRestM: 0.22,
    wheelRadiusM: 0.23,
    springStiffness: 16_000,
    springDamping: 2_200,
    topSpeedKmh: 25,
    accelTargetKmh: null,
    accelTargetSec: null,
    peakAccelMps2: 2.8,
    reverseMaxKmh: 12,
    brakeDecelMps2: 7.5,
    handbrakeDecelMps2: 6.0,
    coastDecelMps2: 1.0,
    lateralGripMps2: 15.0,
    maxSteerRad: 0.65,
    canBoost: false,
    entryTicks: VEHICLE_ENTRY_TICKS_ENCLOSED,
    maxHealth: 300,
  },
  bike: {
    id: 'bike',
    category: 'two_wheeler',
    massKg: 95,
    seatCount: 1,
    wheelCount: 2,
    halfWidthM: 0.32,
    halfLengthM: 0.92,
    heightM: 1.15,
    wheelbaseM: 1.08,
    suspensionRestM: 0.16,
    wheelRadiusM: 0.33,
    springStiffness: 6_500,
    springDamping: 950,
    topSpeedKmh: 30,
    accelTargetKmh: null,
    accelTargetSec: null,
    peakAccelMps2: 3.1,
    reverseMaxKmh: 6,
    brakeDecelMps2: 8.0,
    handbrakeDecelMps2: 6.5,
    coastDecelMps2: 0.7,
    lateralGripMps2: 16.0,
    maxSteerRad: 0.68,
    canBoost: false,
    entryTicks: VEHICLE_ENTRY_TICKS_TWO_WHEELER,
    maxHealth: 60,
  },
  scooter: {
    id: 'scooter',
    category: 'two_wheeler',
    massKg: 110,
    seatCount: 1,
    wheelCount: 2,
    halfWidthM: 0.34,
    halfLengthM: 0.88,
    heightM: 1.2,
    wheelbaseM: 1.02,
    suspensionRestM: 0.14,
    wheelRadiusM: 0.2,
    springStiffness: 7_200,
    springDamping: 1_050,
    topSpeedKmh: 25,
    accelTargetKmh: null,
    accelTargetSec: null,
    peakAccelMps2: 3.4,
    reverseMaxKmh: 5,
    brakeDecelMps2: 8.2,
    handbrakeDecelMps2: 6.5,
    coastDecelMps2: 0.8,
    lateralGripMps2: 16.5,
    maxSteerRad: 0.7,
    canBoost: false,
    entryTicks: VEHICLE_ENTRY_TICKS_TWO_WHEELER,
    maxHealth: 60,
  },
};

/** Surface & weather grip table (`V-VEH-015`). */
export const SURFACE_GRIP: Readonly<Record<string, number>> = {
  asphalt: 1.0,
  concrete: 0.95,
  brick: 0.9,
  wet_asphalt: 0.75,
  dirt: 0.65,
  grass: 0.6,
  snow: 0.4,
  ice: 0.2,
};

const GRAVITY_MPS2 = 9.81;
const BOOST_ACCEL_MULTIPLIER = 1.35;
const BOOST_TOP_SPEED_MULTIPLIER = 1.15;
const BOOST_DRAIN_PER_SEC = 0.5; // 2.0 s full boost
const BOOST_RECHARGE_PER_SEC = 0.25; // 4.0 s full recharge

// ---------------------------------------------------------------------------------------------
// 2. Vehicle state, command & environment interfaces

export interface PendingSeatEntry {
  playerId: number;
  seatIndex: number;
  ticksRemaining: number;
}

export interface VehicleState {
  id: number;
  classId: VehicleClassId;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Heading in radians (`0` faces `+z`, turning toward `+x` as `sin(yaw), cos(yaw)`). */
  yaw: number;
  pitch: number;
  roll: number;
  yawRate: number;
  steerAngle: number;
  /** Signed forward speed along chassis heading in m/s. */
  forwardSpeedMps: number;
  /** Per-wheel suspension compression in metres (`0..suspensionRestM`). */
  readonly wheelCompression: Float64Array;
  /** `1` if wheel ray hit within rest length, else `0`. */
  readonly wheelGrounded: Uint8Array;
  groundedWheels: number;
  boostEnergy: number;
  boosting: boolean;
  health: number;
  /** Occupant player IDs per seat (`0` = driver, `NO_OCCUPANT = -1` when empty). */
  readonly seats: Int32Array;
  driverId: number;
  driverTeam: number | null;
  readonly pendingEntries: PendingSeatEntry[];
}

export interface VehicleCommand {
  seq: number;
  /** Forward throttle in `[0, 1]` (`W`). */
  throttle: number;
  /** Brake / reverse input in `[0, 1]` (`S`). */
  brake: number;
  /** Steering input in `[-1, 1]` (`-1` left / `A`, `+1` right / `D`). */
  steer: number;
  /** Handbrake (`Space`). */
  handbrake: boolean;
  /** Short boost (`Shift`; cars only in `'free_roam'` and `'sandbox'`). */
  boost: boolean;
  /** Interact press (`E`, enter/exit). */
  interact: boolean;
  /** Seat switch key `1..8` (`0` = none). */
  seatSelect: number;
}

export interface VehicleStepEnvironment {
  readonly mode?: VehicleGameMode;
  readonly surfaceGrip?: number;
  readonly groundHeightAt?: (x: number, z: number) => number;
}

export function createVehicleCommand(): VehicleCommand {
  return {
    seq: 0,
    throttle: 0,
    brake: 0,
    steer: 0,
    handbrake: false,
    boost: false,
    interact: false,
    seatSelect: 0,
  };
}

export function createVehicleState(
  classId: VehicleClassId,
  init?: {
    id?: number;
    x?: number;
    y?: number;
    z?: number;
    yaw?: number;
    driverTeam?: number | null;
  },
): VehicleState {
  const spec = VEHICLE_CLASSES[classId];
  const seats = new Int32Array(VEHICLE_MAX_SEATS);
  seats.fill(NO_OCCUPANT);
  const wheelCompression = new Float64Array(MAX_WHEELS);
  const wheelGrounded = new Uint8Array(MAX_WHEELS);
  // Initialise resting equilibrium compression on flat ground (`y = 0`).
  const restEq = Math.min(
    spec.suspensionRestM,
    (spec.massKg * GRAVITY_MPS2) / (spec.wheelCount * spec.springStiffness),
  );
  for (let w = 0; w < spec.wheelCount; w++) {
    wheelCompression[w] = restEq;
    wheelGrounded[w] = 1;
  }
  const restChassisY = spec.wheelRadiusM + (spec.suspensionRestM - restEq);
  const pendingEntries: PendingSeatEntry[] = Array.from({ length: VEHICLE_MAX_SEATS }, () => ({
    playerId: NO_OCCUPANT,
    seatIndex: -1,
    ticksRemaining: 0,
  }));

  return {
    id: init?.id ?? 0,
    classId,
    x: init?.x ?? 0,
    y: init?.y ?? restChassisY,
    z: init?.z ?? 0,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: init?.yaw ?? 0,
    pitch: 0,
    roll: 0,
    yawRate: 0,
    steerAngle: 0,
    forwardSpeedMps: 0,
    wheelCompression,
    wheelGrounded,
    groundedWheels: spec.wheelCount,
    boostEnergy: 1.0,
    boosting: false,
    health: spec.maxHealth,
    seats,
    driverId: NO_OCCUPANT,
    driverTeam: init?.driverTeam ?? null,
    pendingEntries,
  };
}

/** Clones `src` into `dst` in place without allocating. */
export function copyVehicleState(dst: VehicleState, src: Readonly<VehicleState>): VehicleState {
  dst.id = src.id;
  dst.classId = src.classId;
  dst.x = src.x;
  dst.y = src.y;
  dst.z = src.z;
  dst.vx = src.vx;
  dst.vy = src.vy;
  dst.vz = src.vz;
  dst.yaw = src.yaw;
  dst.pitch = src.pitch;
  dst.roll = src.roll;
  dst.yawRate = src.yawRate;
  dst.steerAngle = src.steerAngle;
  dst.forwardSpeedMps = src.forwardSpeedMps;
  dst.wheelCompression.set(src.wheelCompression);
  dst.wheelGrounded.set(src.wheelGrounded);
  dst.groundedWheels = src.groundedWheels;
  dst.boostEnergy = src.boostEnergy;
  dst.boosting = src.boosting;
  dst.health = src.health;
  dst.seats.set(src.seats);
  dst.driverId = src.driverId;
  dst.driverTeam = src.driverTeam;
  for (let i = 0; i < VEHICLE_MAX_SEATS; i++) {
    const dp = dst.pendingEntries[i];
    const sp = src.pendingEntries[i];
    if (dp && sp) {
      dp.playerId = sp.playerId;
      dp.seatIndex = sp.seatIndex;
      dp.ticksRemaining = sp.ticksRemaining;
    }
  }
  return dst;
}

/** Horizontal speed of `vehicle` in km/h. */
export function getVehicleSpeedKmh(vehicle: Readonly<VehicleState>): number {
  return hypot2(vehicle.vx, vehicle.vz) * MPS_TO_KMH;
}

/** True when boost is permitted for `classId` in `mode` (`V-VEH-014`: cars only in Free Roam and Sandbox). */
export function isBoostAllowed(classId: VehicleClassId, mode: VehicleGameMode): boolean {
  const spec = VEHICLE_CLASSES[classId];
  return spec.canBoost && (mode === 'free_roam' || mode === 'sandbox');
}

function wrapYaw(angle: number): number {
  let a = angle;
  while (a >= Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(Math.max(v, lo), hi);
}

// ---------------------------------------------------------------------------------------------
// 3. Entry, exit, seat switching & bail-out damage (V-VEH-011)

export type EnterRejectReason = 'too_far' | 'full' | 'already_seated';

export interface EnterVehicleResult {
  readonly ok: boolean;
  readonly seatIndex: number;
  readonly ticksRequired: number;
  readonly reason: EnterRejectReason | null;
}

export interface ExitVehicleResult {
  readonly ok: boolean;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly vx: number;
  readonly vy: number;
  readonly vz: number;
  readonly side: 'left' | 'right' | 'rear' | 'front' | 'top' | null;
  readonly bailOut: boolean;
  readonly bailOutDamage: number;
  readonly reason: 'not_seated' | 'blocked' | null;
}

function localToWorldXZ(
  veh: Readonly<VehicleState>,
  lx: number,
  lz: number,
  out: { x: number; z: number },
): void {
  const s = Math.sin(veh.yaw);
  const c = Math.cos(veh.yaw);
  // Local +z is forward `(sin yaw, cos yaw)`; local +x is right `(cos yaw, -sin yaw)`.
  out.x = veh.x + lx * c + lz * s;
  out.z = veh.z - lx * s + lz * c;
}

function seatLocalOffset(
  spec: VehicleClassSpec,
  seatIndex: number,
  out: { lx: number; lz: number },
): void {
  if (spec.seatCount === 1) {
    out.lx = 0;
    out.lz = 0;
    return;
  }
  // Seat 0 = front-left driver, seat 1 = front-right, seats 2..7 = rear rows alternating left/right.
  const isLeft = seatIndex % 2 === 0;
  const row = seatIndex >> 1;
  out.lx = (isLeft ? -1 : 1) * Math.max(0.35, spec.halfWidthM * 0.55);
  out.lz = spec.halfLengthM * 0.35 - row * 0.95;
}

function doorLocalOffset(
  spec: VehicleClassSpec,
  seatIndex: number,
  out: { lx: number; lz: number },
): void {
  if (spec.wheelCount === 2) {
    out.lx = 0;
    out.lz = 0;
    return;
  }
  seatLocalOffset(spec, seatIndex, out);
  out.lx = (out.lx < 0 ? -1 : 1) * spec.halfWidthM;
}

const TMP_WORLD_PT = { x: 0, z: 0 };
const TMP_LOCAL_PT = { lx: 0, lz: 0 };

function isSeatReservedOrOccupied(vehicle: Readonly<VehicleState>, seatIndex: number): boolean {
  if (vehicle.seats[seatIndex] !== NO_OCCUPANT) return true;
  for (let i = 0; i < VEHICLE_MAX_SEATS; i++) {
    const pe = vehicle.pendingEntries[i];
    if (pe && pe.ticksRemaining > 0 && pe.seatIndex === seatIndex) return true;
  }
  return false;
}

/** Finds the seat index currently occupied by `playerId`, or `-1`. */
export function findOccupantSeat(vehicle: Readonly<VehicleState>, playerId: number): number {
  const spec = VEHICLE_CLASSES[vehicle.classId];
  for (let i = 0; i < spec.seatCount; i++) {
    if (vehicle.seats[i] === playerId) return i;
  }
  return -1;
}

/**
 * Validates `E` entry distance (`<= 2.5 m` from any vehicle door/mount), selects the seat
 * (`driver` seat `0` first when free, otherwise nearest free passenger seat), and starts the
 * class entry timer (`0.8 s` = 48 ticks enclosed, `0.3 s` = 18 ticks bike/scooter; `V-VEH-011`).
 */
export function tryStartEnterVehicle(
  vehicle: VehicleState,
  playerId: number,
  playerPos: Readonly<Vec3>,
  driverTeam: number | null = null,
): EnterVehicleResult {
  if (findOccupantSeat(vehicle, playerId) >= 0) {
    return { ok: false, seatIndex: -1, ticksRequired: 0, reason: 'already_seated' };
  }
  for (let i = 0; i < VEHICLE_MAX_SEATS; i++) {
    const pe = vehicle.pendingEntries[i];
    if (pe && pe.ticksRemaining > 0 && pe.playerId === playerId) {
      return { ok: false, seatIndex: -1, ticksRequired: 0, reason: 'already_seated' };
    }
  }

  const spec = VEHICLE_CLASSES[vehicle.classId];
  let nearestDoorDist = Number.POSITIVE_INFINITY;
  for (let s = 0; s < spec.seatCount; s++) {
    doorLocalOffset(spec, s, TMP_LOCAL_PT);
    localToWorldXZ(vehicle, TMP_LOCAL_PT.lx, TMP_LOCAL_PT.lz, TMP_WORLD_PT);
    const dx = playerPos.x - TMP_WORLD_PT.x;
    const dy = playerPos.y - vehicle.y;
    const dz = playerPos.z - TMP_WORLD_PT.z;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d < nearestDoorDist) nearestDoorDist = d;
  }

  if (nearestDoorDist > VEHICLE_ENTRY_MAX_DIST_M) {
    return { ok: false, seatIndex: -1, ticksRequired: 0, reason: 'too_far' };
  }

  // Driver seat (0) takes priority whenever unoccupied; otherwise pick nearest free passenger seat.
  let chosenSeat = -1;
  if (!isSeatReservedOrOccupied(vehicle, 0)) {
    chosenSeat = 0;
  } else {
    let bestDistSq = Number.POSITIVE_INFINITY;
    for (let s = 1; s < spec.seatCount; s++) {
      if (isSeatReservedOrOccupied(vehicle, s)) continue;
      seatLocalOffset(spec, s, TMP_LOCAL_PT);
      localToWorldXZ(vehicle, TMP_LOCAL_PT.lx, TMP_LOCAL_PT.lz, TMP_WORLD_PT);
      const dx = playerPos.x - TMP_WORLD_PT.x;
      const dz = playerPos.z - TMP_WORLD_PT.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        chosenSeat = s;
      }
    }
  }

  if (chosenSeat < 0) {
    return { ok: false, seatIndex: -1, ticksRequired: 0, reason: 'full' };
  }

  for (let i = 0; i < VEHICLE_MAX_SEATS; i++) {
    const pe = vehicle.pendingEntries[i];
    if (pe && pe.ticksRemaining === 0) {
      pe.playerId = playerId;
      pe.seatIndex = chosenSeat;
      pe.ticksRemaining = spec.entryTicks;
      if (chosenSeat === 0 && driverTeam !== null) {
        vehicle.driverTeam = driverTeam;
      }
      return {
        ok: true,
        seatIndex: chosenSeat,
        ticksRequired: spec.entryTicks,
        reason: null,
      };
    }
  }
  return { ok: false, seatIndex: -1, ticksRequired: 0, reason: 'full' };
}

/** Immediately seats `playerId` (e.g. spawn-in-seat or after entry timer completes). */
export function seatOccupantImmediate(
  vehicle: VehicleState,
  playerId: number,
  seatIndex: number,
  driverTeam: number | null = null,
): boolean {
  const spec = VEHICLE_CLASSES[vehicle.classId];
  if (seatIndex < 0 || seatIndex >= spec.seatCount) return false;
  if (vehicle.seats[seatIndex] !== NO_OCCUPANT) return false;
  vehicle.seats[seatIndex] = playerId;
  if (seatIndex === 0) {
    vehicle.driverId = playerId;
    vehicle.driverTeam = driverTeam;
  }
  return true;
}

/**
 * Switches a seated occupant to seat key `1..8` (`seatKey1To8 = 1` is driver seat `0`) if valid
 * and unoccupied (`V-VEH-011`).
 */
export function switchVehicleSeat(
  vehicle: VehicleState,
  playerId: number,
  seatKey1To8: number,
): boolean {
  if (!Number.isInteger(seatKey1To8) || seatKey1To8 < 1 || seatKey1To8 > VEHICLE_MAX_SEATS) {
    return false;
  }
  const targetSeat = seatKey1To8 - 1;
  const spec = VEHICLE_CLASSES[vehicle.classId];
  if (targetSeat >= spec.seatCount) return false;
  const currentSeat = findOccupantSeat(vehicle, playerId);
  if (currentSeat < 0) return false;
  if (currentSeat === targetSeat) return true;
  if (isSeatReservedOrOccupied(vehicle, targetSeat)) return false;

  vehicle.seats[currentSeat] = NO_OCCUPANT;
  vehicle.seats[targetSeat] = playerId;
  vehicle.driverId = vehicle.seats[0] as number;
  return true;
}

/** Deterministic bail-out fall/tumble damage for exiting above `30 km/h` (`0` at `<= 30 km/h`). */
export function computeBailOutDamage(speedKmh: number): number {
  if (!(speedKmh > VEHICLE_BAILOUT_SPEED_KMH)) return 0;
  return Math.min(100, (speedKmh - VEHICLE_BAILOUT_SPEED_KMH) * 0.9);
}

const EXIT_SIDES_LEFT_FIRST = ['left', 'right', 'rear', 'front', 'top'] as const;
const EXIT_SIDES_RIGHT_FIRST = ['right', 'left', 'rear', 'front', 'top'] as const;

/**
 * Exits `playerId` from `vehicle` onto the nearest clear side verified by `isCapsuleClear`,
 * triggering a momentum-carrying bail-out with speed-scaled damage when speed `> 30 km/h` (`V-VEH-011`).
 */
export function exitVehicle(
  vehicle: VehicleState,
  playerId: number,
  isCapsuleClear?: (x: number, y: number, z: number) => boolean,
): ExitVehicleResult {
  const seatIndex = findOccupantSeat(vehicle, playerId);
  if (seatIndex < 0) {
    return {
      ok: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      side: null,
      bailOut: false,
      bailOutDamage: 0,
      reason: 'not_seated',
    };
  }

  const spec = VEHICLE_CLASSES[vehicle.classId];
  seatLocalOffset(spec, seatIndex, TMP_LOCAL_PT);
  const seatLz = TMP_LOCAL_PT.lz;
  const order = seatIndex % 2 === 0 ? EXIT_SIDES_LEFT_FIRST : EXIT_SIDES_RIGHT_FIRST;
  const clearance = 0.65;

  let chosenSide: 'left' | 'right' | 'rear' | 'front' | 'top' | null = null;
  let exitX = vehicle.x;
  let exitY = vehicle.y;
  let exitZ = vehicle.z;

  for (let i = 0; i < order.length; i++) {
    const side = order[i];
    if (!side) continue;
    let lx = 0;
    let lz = seatLz;
    let wy = Math.max(0, vehicle.y - spec.wheelRadiusM);
    if (side === 'left') {
      lx = -(spec.halfWidthM + clearance);
    } else if (side === 'right') {
      lx = spec.halfWidthM + clearance;
    } else if (side === 'rear') {
      lx = 0;
      lz = -(spec.halfLengthM + clearance);
    } else if (side === 'front') {
      lx = 0;
      lz = spec.halfLengthM + clearance;
    } else {
      lx = 0;
      lz = 0;
      wy = vehicle.y + spec.heightM + 0.15;
    }
    localToWorldXZ(vehicle, lx, lz, TMP_WORLD_PT);
    const clear = isCapsuleClear ? isCapsuleClear(TMP_WORLD_PT.x, wy, TMP_WORLD_PT.z) : true;
    if (clear) {
      chosenSide = side;
      exitX = TMP_WORLD_PT.x;
      exitY = wy;
      exitZ = TMP_WORLD_PT.z;
      break;
    }
  }

  if (chosenSide === null) {
    return {
      ok: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      side: null,
      bailOut: false,
      bailOutDamage: 0,
      reason: 'blocked',
    };
  }

  vehicle.seats[seatIndex] = NO_OCCUPANT;
  vehicle.driverId = vehicle.seats[0] as number;
  if (vehicle.driverId === NO_OCCUPANT) {
    vehicle.driverTeam = null;
  }

  const speedKmh = getVehicleSpeedKmh(vehicle);
  const bailOut = speedKmh > VEHICLE_BAILOUT_SPEED_KMH;
  const bailOutDamage = computeBailOutDamage(speedKmh);
  let evx = 0;
  let evy = 0;
  let evz = 0;
  if (bailOut) {
    const rightX = Math.cos(vehicle.yaw);
    const rightZ = -Math.sin(vehicle.yaw);
    const sideSign = chosenSide === 'left' ? -1 : chosenSide === 'right' ? 1 : 0;
    evx = vehicle.vx * 0.65 + rightX * sideSign * 2.5;
    evy = 2.0;
    evz = vehicle.vz * 0.65 + rightZ * sideSign * 2.5;
  }

  return {
    ok: true,
    x: exitX,
    y: exitY,
    z: exitZ,
    vx: evx,
    vy: evy,
    vz: evz,
    side: chosenSide,
    bailOut,
    bailOutDamage,
    reason: null,
  };
}

// ---------------------------------------------------------------------------------------------
// 4. Mode-aware run-over damage & driver kill credit (V-VEH-033)

export interface RunOverVictim {
  readonly id: number;
  readonly team?: number | null;
  readonly health: number;
  readonly spawnProtected?: boolean;
  readonly vx?: number;
  readonly vz?: number;
}

export interface RunOverModeOptions {
  readonly mode: VehicleGameMode;
  readonly friendlyFire?: boolean;
}

export interface RunOverImpactResult {
  readonly damage: number;
  readonly remainingHealth: number;
  readonly lethal: boolean;
  readonly pushOnly: boolean;
  readonly ragdoll: boolean;
  readonly creditedDriverId: number | null;
  readonly causeIcon: 'vehicle' | null;
  readonly knockback: Vec3;
}

/**
 * Computes mode-aware run-over damage, ragdoll knockback, and driver kill credit (`V-VEH-033`):
 * - `'free_roam'`: `0` damage at every speed (`pushOnly: true`).
 * - `< 10 km/h`: `0` damage (`pushOnly: true`).
 * - Cars (`compact_car`, `suv`, `pickup`, `sports_coupe`, `golf_cart`): linear `10` at `10 km/h` to `100` at `50 km/h`.
 * - Heavy (`transit_bus`, `dump_truck`, `excavator`): linear `10` at `10 km/h` to `100` (lethal) at `25 km/h`.
 * - Two-wheelers (`bike`, `scooter`): linear `5` at `10 km/h` capped at `20` from `25 km/h`.
 */
export function computeRunOverImpact(
  vehicle: Readonly<VehicleState>,
  victim: Readonly<RunOverVictim>,
  modeOpts: RunOverModeOptions,
): RunOverImpactResult {
  const rvx = vehicle.vx - (victim.vx ?? 0);
  const rvz = vehicle.vz - (victim.vz ?? 0);
  const relSpeedMps = hypot2(rvx, rvz);
  const relSpeedKmh = relSpeedMps * MPS_TO_KMH;

  let dirX = Math.sin(vehicle.yaw);
  let dirZ = Math.cos(vehicle.yaw);
  if (relSpeedMps > 1e-6) {
    dirX = rvx / relSpeedMps;
    dirZ = rvz / relSpeedMps;
  }
  const pushSpeed = Math.max(2.0, Math.min(18.0, relSpeedMps * 0.75));
  const knockback: Vec3 = {
    x: dirX * pushSpeed,
    y: relSpeedKmh >= RUNOVER_MIN_DAMAGE_SPEED_KMH ? Math.min(5.5, 1.5 + relSpeedMps * 0.2) : 0.4,
    z: dirZ * pushSpeed,
  };

  if (modeOpts.mode === 'free_roam' || relSpeedKmh < RUNOVER_MIN_DAMAGE_SPEED_KMH) {
    return {
      damage: 0,
      remainingHealth: victim.health,
      lethal: false,
      pushOnly: true,
      ragdoll: false,
      creditedDriverId: null,
      causeIcon: null,
      knockback,
    };
  }

  if (victim.spawnProtected === true) {
    return {
      damage: 0,
      remainingHealth: victim.health,
      lethal: false,
      pushOnly: true,
      ragdoll: false,
      creditedDriverId: null,
      causeIcon: null,
      knockback,
    };
  }

  const sameTeam =
    vehicle.driverTeam !== null &&
    vehicle.driverTeam >= 0 &&
    victim.team !== undefined &&
    victim.team !== null &&
    victim.team === vehicle.driverTeam;
  if (sameTeam && modeOpts.friendlyFire !== true) {
    return {
      damage: 0,
      remainingHealth: victim.health,
      lethal: false,
      pushOnly: true,
      ragdoll: false,
      creditedDriverId: null,
      causeIcon: null,
      knockback,
    };
  }

  const spec = VEHICLE_CLASSES[vehicle.classId];
  let damage = 0;
  if (spec.category === 'car') {
    const t =
      (relSpeedKmh - RUNOVER_MIN_DAMAGE_SPEED_KMH) /
      (RUNOVER_CAR_LETHAL_SPEED_KMH - RUNOVER_MIN_DAMAGE_SPEED_KMH);
    damage = clamp(10 + 90 * t, 10, 120);
    if (relSpeedKmh >= RUNOVER_CAR_LETHAL_SPEED_KMH && damage < 100) damage = 100;
  } else if (spec.category === 'heavy') {
    const t =
      (relSpeedKmh - RUNOVER_MIN_DAMAGE_SPEED_KMH) /
      (RUNOVER_HEAVY_LETHAL_SPEED_KMH - RUNOVER_MIN_DAMAGE_SPEED_KMH);
    damage = clamp(10 + 90 * t, 10, 150);
    if (relSpeedKmh >= RUNOVER_HEAVY_LETHAL_SPEED_KMH && damage < 100) damage = 100;
  } else {
    const t = (relSpeedKmh - RUNOVER_MIN_DAMAGE_SPEED_KMH) / 15;
    damage = clamp(5 + 15 * t, 5, RUNOVER_TWO_WHEELER_MAX_DAMAGE);
  }

  const remainingHealth = Math.max(0, victim.health - damage);
  const lethal = remainingHealth <= 0;
  const driverCredit = vehicle.driverId !== NO_OCCUPANT ? vehicle.driverId : null;

  return {
    damage,
    remainingHealth,
    lethal,
    pushOnly: false,
    ragdoll: true,
    creditedDriverId: driverCredit,
    causeIcon: 'vehicle',
    knockback,
  };
}

// ---------------------------------------------------------------------------------------------
// 5. Deterministic 60 Hz raycast-wheel physics step (V-VEH-014, V-VEH-047)

/**
 * Steps `vehicle` forward by one fixed simulation tick (`dt = TICK_DT = 1/60 s` by default).
 * Zero heap allocations; identical `VehicleCommand` sequences produce bit-identical state on
 * client prediction and server authority (`V-VEH-047`).
 */
export function stepVehicle(
  vehicle: VehicleState,
  cmd: Readonly<VehicleCommand>,
  dt: number = TICK_DT,
  env?: VehicleStepEnvironment,
): void {
  const spec = VEHICLE_CLASSES[vehicle.classId];
  const mode = env?.mode ?? 'sandbox';
  const grip = clamp(env?.surfaceGrip ?? 1.0, 0.05, 1.5);
  const groundFn = env?.groundHeightAt;

  // 1. Advance pending seat entry timers (`0.8 s` enclosed / `0.3 s` bike & scooter).
  for (let i = 0; i < VEHICLE_MAX_SEATS; i++) {
    const pe = vehicle.pendingEntries[i];
    if (!pe || pe.ticksRemaining <= 0) continue;
    pe.ticksRemaining--;
    if (pe.ticksRemaining === 0) {
      if (vehicle.seats[pe.seatIndex] === NO_OCCUPANT) {
        vehicle.seats[pe.seatIndex] = pe.playerId;
        if (pe.seatIndex === 0) {
          vehicle.driverId = pe.playerId;
        }
      }
      pe.playerId = NO_OCCUPANT;
      pe.seatIndex = -1;
    }
  }

  // Handle driver seat switch command if requested (`1..8`).
  if (
    cmd.seatSelect >= 1 &&
    cmd.seatSelect <= VEHICLE_MAX_SEATS &&
    vehicle.driverId !== NO_OCCUPANT
  ) {
    switchVehicleSeat(vehicle, vehicle.driverId, cmd.seatSelect);
  }

  // 2. Raycast wheels downward against terrain/ground and solve vertical spring-damper forces.
  const sinYaw = Math.sin(vehicle.yaw);
  const cosYaw = Math.cos(vehicle.yaw);
  const wheelCount = spec.wheelCount;
  const halfWheelbase = spec.wheelbaseM * 0.5;
  const halfTrack = wheelCount === 2 ? 0 : spec.halfWidthM * 0.82;

  let totalVerticalForce = 0;
  let pitchTorqueSum = 0;
  let rollTorqueSum = 0;
  let groundedCount = 0;

  for (let w = 0; w < wheelCount; w++) {
    let lx = 0;
    let lz = 0;
    if (wheelCount === 2) {
      lz = w === 0 ? halfWheelbase : -halfWheelbase;
    } else {
      lx = (w & 1) === 0 ? -halfTrack : halfTrack;
      lz = w < 2 ? halfWheelbase : -halfWheelbase;
    }
    const wx = vehicle.x + lx * cosYaw + lz * sinYaw;
    const wz = vehicle.z - lx * sinYaw + lz * cosYaw;
    const groundY = groundFn ? groundFn(wx, wz) : 0;

    const attachOffsetY = -lz * Math.sin(vehicle.pitch) + lx * Math.sin(vehicle.roll);
    const wheelHubBottomY = vehicle.y + attachOffsetY - spec.wheelRadiusM;
    const distToGround = wheelHubBottomY - groundY;

    const prevComp = vehicle.wheelCompression[w] as number;
    if (distToGround <= spec.suspensionRestM + 0.02) {
      groundedCount++;
      vehicle.wheelGrounded[w] = 1;
      const comp = clamp(spec.suspensionRestM - distToGround, 0, spec.suspensionRestM);
      const compRate = (comp - prevComp) / dt;
      vehicle.wheelCompression[w] = comp;
      const springForce = Math.max(0, spec.springStiffness * comp + spec.springDamping * compRate);
      totalVerticalForce += springForce;
      pitchTorqueSum += -lz * springForce;
      rollTorqueSum += lx * springForce;
    } else {
      vehicle.wheelGrounded[w] = 0;
      vehicle.wheelCompression[w] = 0;
    }
  }
  vehicle.groundedWheels = groundedCount;
  const groundedFraction = groundedCount / wheelCount;

  // Vertical chassis integration (never sinking through ground).
  const vertAccel = totalVerticalForce / spec.massKg - GRAVITY_MPS2;
  vehicle.vy += vertAccel * dt;
  vehicle.y += vehicle.vy * dt;
  const centerGroundY = groundFn ? groundFn(vehicle.x, vehicle.z) : 0;
  const minChassisY = centerGroundY + spec.wheelRadiusM;
  if (vehicle.y < minChassisY) {
    vehicle.y = minChassisY;
    if (vehicle.vy < 0) vehicle.vy = 0;
  }

  // Smooth pitch & roll stabilization from suspension moments.
  const targetPitch = clamp(
    pitchTorqueSum / (spec.massKg * GRAVITY_MPS2 * Math.max(1, spec.wheelbaseM)),
    -0.35,
    0.35,
  );
  const targetRoll = clamp(
    rollTorqueSum / (spec.massKg * GRAVITY_MPS2 * Math.max(0.6, spec.halfWidthM * 2)),
    -0.35,
    0.35,
  );
  vehicle.pitch += (targetPitch - vehicle.pitch) * Math.min(1, 10 * dt);
  vehicle.roll += (targetRoll - vehicle.roll) * Math.min(1, 10 * dt);

  // 3. Decompose horizontal velocity into forward & lateral components in chassis frame.
  const throttle = clamp(cmd.throttle, 0, 1);
  const brake = clamp(cmd.brake, 0, 1);
  const steer = clamp(cmd.steer, -1, 1);

  let forwardSpeed = vehicle.vx * sinYaw + vehicle.vz * cosYaw;
  let lateralSpeed = vehicle.vx * cosYaw - vehicle.vz * sinYaw;

  // 4. Car-only short boost (`Shift`, allowed ONLY on cars in `'free_roam'` and `'sandbox'`).
  const canUseBoost = isBoostAllowed(vehicle.classId, mode);
  if (cmd.boost && canUseBoost && throttle > 0 && vehicle.boostEnergy > 0) {
    vehicle.boosting = true;
    vehicle.boostEnergy = Math.max(0, vehicle.boostEnergy - BOOST_DRAIN_PER_SEC * dt);
  } else {
    vehicle.boosting = false;
    if (!cmd.boost) {
      vehicle.boostEnergy = Math.min(1.0, vehicle.boostEnergy + BOOST_RECHARGE_PER_SEC * dt);
    }
  }

  const vMaxBase = spec.topSpeedKmh * KMH_TO_MPS;
  const vMax = vehicle.boosting ? vMaxBase * BOOST_TOP_SPEED_MULTIPLIER : vMaxBase;
  const peakAccel =
    (vehicle.boosting ? spec.peakAccelMps2 * BOOST_ACCEL_MULTIPLIER : spec.peakAccelMps2) * grip;

  // 5. Longitudinal drive / brake / reverse / handbrake dynamics.
  if (groundedFraction > 0) {
    if (cmd.handbrake) {
      const hbStep = spec.handbrakeDecelMps2 * grip * groundedFraction * dt;
      if (Math.abs(forwardSpeed) <= hbStep) forwardSpeed = 0;
      else forwardSpeed -= Math.sign(forwardSpeed) * hbStep;
    } else if (throttle > 0 && (brake === 0 || forwardSpeed >= -0.05)) {
      if (forwardSpeed < 0) {
        // Braking out of reverse before accelerating forward.
        forwardSpeed = Math.min(
          0,
          forwardSpeed + spec.brakeDecelMps2 * grip * groundedFraction * dt,
        );
      } else if (forwardSpeed < vMax) {
        const accel = peakAccel * throttle * (1 - forwardSpeed / vMax) * groundedFraction;
        forwardSpeed = Math.min(vMax, forwardSpeed + accel * dt);
      } else {
        // Above unboosted vMax after boost ends: aerodynamic drag settles back to vMax.
        forwardSpeed = Math.max(vMax, forwardSpeed - spec.coastDecelMps2 * 2.5 * dt);
      }
    } else if (brake > 0) {
      if (forwardSpeed > 0.2) {
        const decel = spec.brakeDecelMps2 * brake * grip * groundedFraction * dt;
        forwardSpeed = Math.max(0, forwardSpeed - decel);
      } else {
        const revMax = spec.reverseMaxKmh * KMH_TO_MPS;
        const revRatio = Math.max(0, 1 - Math.abs(forwardSpeed) / revMax);
        const revAccel = spec.peakAccelMps2 * 0.65 * brake * revRatio * grip * groundedFraction;
        forwardSpeed = Math.max(-revMax, forwardSpeed - revAccel * dt);
      }
    } else {
      const coast = spec.coastDecelMps2 * groundedFraction * dt;
      if (Math.abs(forwardSpeed) <= coast) forwardSpeed = 0;
      else forwardSpeed -= Math.sign(forwardSpeed) * coast;
    }

    // Lateral tyre cornering friction (handbrake loosens rear grip).
    const latStep =
      spec.lateralGripMps2 * grip * (cmd.handbrake ? 0.45 : 1.0) * groundedFraction * dt;
    if (Math.abs(lateralSpeed) <= latStep) lateralSpeed = 0;
    else lateralSpeed -= Math.sign(lateralSpeed) * latStep;

    // Speed-sensitive Ackermann/bicycle steering yaw rate.
    const speedFactor = 1 / (1 + Math.abs(forwardSpeed) * 0.045);
    vehicle.steerAngle = steer * spec.maxSteerRad * speedFactor;
    if (Math.abs(forwardSpeed) > 0.05) {
      vehicle.yawRate = (forwardSpeed / spec.wheelbaseM) * Math.tan(vehicle.steerAngle);
    } else {
      vehicle.yawRate = 0;
    }
  } else {
    vehicle.yawRate *= 0.99;
  }

  vehicle.yaw = wrapYaw(vehicle.yaw + vehicle.yawRate * dt);
  const newSin = Math.sin(vehicle.yaw);
  const newCos = Math.cos(vehicle.yaw);
  vehicle.forwardSpeedMps = forwardSpeed;
  vehicle.vx = forwardSpeed * newSin + lateralSpeed * newCos;
  vehicle.vz = forwardSpeed * newCos - lateralSpeed * newSin;
  vehicle.x += vehicle.vx * dt;
  vehicle.z += vehicle.vz * dt;
}
