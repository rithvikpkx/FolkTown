/**
 * Value types shared by every module of the Saltline rules core.
 *
 * Coordinator-owned: modules import from here; ask before changing a field, because the wire
 * codec, prediction and the server all depend on these shapes.
 */

/** Simulation and command rate. */
export const TICK_RATE = 60;
/** Seconds per tick. */
export const TICK_DT = 1 / TICK_RATE;

/** A plain 3D vector. The core mutates these in place instead of allocating. */
export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** Bits of `Command.buttons`. */
export const Btn = {
  JUMP: 1,
  CROUCH: 2,
  SPRINT: 4,
  ADS: 8,
  ATTACK: 16,
  RELOAD: 32,
  SLOT1: 64,
  SLOT2: 128,
} as const;

/**
 * One tick of player input. The client quantises a command (see the wire codec) before it
 * predicts with it, so client and server step with identical values.
 */
export interface Command {
  /** The client's own counter (u32). */
  seq: number;
  /** Strafe input, -1..1, +1 = right (i8 on the wire). */
  moveX: number;
  /** Forward input, -1..1, +1 = forward (i8 on the wire). */
  moveZ: number;
  /** View yaw in radians (u16 on the wire). */
  yaw: number;
  /** View pitch in radians, within ±1.5 (i16 on the wire). */
  pitch: number;
  /** `Btn` bits. */
  buttons: number;
  /** The server tick the client was drawing other players at (for lag compensation). */
  viewTick: number;
}

/** A zeroed command. */
export function createCommand(): Command {
  return { seq: 0, moveX: 0, moveZ: 0, yaw: 0, pitch: 0, buttons: 0, viewTick: 0 };
}

/** Copies every field of `src` into `dst` and returns `dst`. */
export function copyCommand(dst: Command, src: Command): Command {
  dst.seq = src.seq;
  dst.moveX = src.moveX;
  dst.moveZ = src.moveZ;
  dst.yaw = src.yaw;
  dst.pitch = src.pitch;
  dst.buttons = src.buttons;
  dst.viewTick = src.viewTick;
  return dst;
}
