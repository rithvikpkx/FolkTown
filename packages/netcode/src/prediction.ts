/**
 * Client-side prediction of the local player.
 *
 * Every command is stepped locally the moment it is produced, with exactly what the server will
 * run: the command as the server decodes it (`quantizeCommand`), the same tuning, and the weapon
 * rng seeded `(matchSeed, playerId, seq)`. A ring of the last 128 commands keeps each command and
 * the state it produced (`writePlayerState` bytes).
 *
 * On each snapshot, the own state the server sent for `ack` is compared with the state predicted
 * for `ack`. Equal bytes mean the prediction was right: nothing changes. Otherwise the predicted
 * state is reset to the server's and the commands after `ack` are replayed at once (their events
 * suppressed, since they already played). The simulated state is corrected immediately; what is
 * drawn blends from the old position to the new over 100 ms, unless the correction is over 2 m or
 * the snapshot says teleport, which snap.
 */

import {
  type Command,
  clearStepEvents,
  copyCommand,
  createCommand,
  createPlayerState,
  createStepEvents,
  DEFAULT_TUNING,
  type MoveWorld,
  PLAYER_STATE_BYTES,
  type PlayerState,
  Rng,
  readPlayerState,
  type StepEvents,
  stepPlayer,
  stepWeapon,
  type Tuning,
  type Vec3,
  writePlayerState,
} from '@folktown/sim/saltline';
import { ErrorStats } from './stats.ts';

/** Commands kept for replay. The client stops producing commands when this many are pending. */
export const COMMAND_RING = 128;
const MASK = COMMAND_RING - 1;

export interface PredictorOptions {
  world: MoveWorld;
  tuning?: Readonly<Tuning>;
  matchSeed?: number;
  playerId?: number;
  /** How long a correction takes to blend out of the drawn position, ms (100). */
  blendMs?: number;
  /** Corrections larger than this snap instead of blending, m (2). */
  snapDistance?: number;
  /** Also predict the weapon (`stepWeapon`); on by default. */
  weapons?: boolean;
}

class Entry {
  /** The command's seq; -1 when empty. */
  seq = -1;
  readonly cmd: Command = createCommand();
  readonly bytes = new Uint8Array(PLAYER_STATE_BYTES);
  readonly view = new DataView(this.bytes.buffer);
  /** `bytes` hold the state after the command. */
  hasState = false;
}

function sameBytes(a: Uint8Array, b: DataView, length: number): boolean {
  for (let i = 0; i < length; i++) if (a[i] !== b.getUint8(i)) return false;
  return true;
}

export class Predictor {
  /** The predicted state after the latest command. */
  readonly state: PlayerState;
  /** Position before the latest predicted command, for drawing between ticks. */
  readonly prevPos: Vec3 = { x: 0, y: 0, z: 0 };
  /** Prediction errors (position at `ack`, predicted vs server), m. */
  readonly errors = new ErrorStats();
  /** Error at the last snapshot, m: 0 when the server agreed; NaN when unknown. */
  lastError = Number.NaN;
  /** Snapshots whose state differed from the prediction. */
  corrections = 0;
  /** Corrections that snapped. */
  snaps = 0;
  /** Commands replayed in total. */
  replayed = 0;
  /** Whether the last `reconcile` changed the state, and whether it snapped. */
  lastCorrected = false;
  lastSnapped = false;
  /** A server state has been applied: prediction runs. Before that, commands are only recorded. */
  hasState = false;
  /** Seq of the latest command; 0 when none on this link. */
  latestSeq = 0;
  /** Seq the server applied last; 0 when none on this link. */
  ackSeq = 0;

  world: MoveWorld;
  tuning: Readonly<Tuning>;
  matchSeed: number;
  playerId: number;
  weapons: boolean;
  blendMs: number;
  snapDistance: number;

  private readonly ring: Entry[];
  private readonly events: StepEvents = createStepEvents();
  private readonly scratch: StepEvents = createStepEvents();
  private readonly atAck: PlayerState;
  private readonly rng = new Rng();
  private offX = 0;
  private offY = 0;
  private offZ = 0;
  private offAt = 0;

  constructor(options: PredictorOptions) {
    this.world = options.world;
    this.tuning = options.tuning ?? DEFAULT_TUNING;
    this.matchSeed = options.matchSeed ?? 0;
    this.playerId = options.playerId ?? 0;
    this.weapons = options.weapons ?? true;
    this.blendMs = options.blendMs ?? 100;
    this.snapDistance = options.snapDistance ?? 2;
    this.state = createPlayerState(this.tuning);
    this.atAck = createPlayerState(this.tuning);
    this.ring = Array.from({ length: COMMAND_RING }, () => new Entry());
  }

  /** Commands sent and not yet applied by the server. */
  get pending(): number {
    return Math.max(0, this.latestSeq - this.ackSeq);
  }

  /**
   * Predicts one command (already quantized) and records it. Returns the tick's events, which are
   * valid until the next call; before the first server state they are empty.
   */
  predict(cmd: Command, _nowMs: number): StepEvents {
    const e = this.ring[cmd.seq & MASK] as Entry;
    copyCommand(e.cmd, cmd);
    e.seq = cmd.seq;
    e.hasState = false;
    this.latestSeq = cmd.seq;
    clearStepEvents(this.events);
    if (!this.hasState) return this.events;
    const p = this.state.pos;
    this.prevPos.x = p.x;
    this.prevPos.y = p.y;
    this.prevPos.z = p.z;
    this.step(e.cmd, this.events);
    writePlayerState(e.view, 0, this.state);
    e.hasState = true;
    return this.events;
  }

  /**
   * Applies the server's own state for command `ack` (`own`: `ownLength` bytes laid out by
   * `writePlayerState`). Returns the prediction error at `ack` in metres: 0 when the prediction
   * matched, NaN when it can't be measured (no own state, nothing predicted for `ack`, or a
   * teleport).
   */
  reconcile(
    ack: number,
    own: DataView,
    ownLength: number,
    teleport: boolean,
    nowMs: number,
  ): number {
    this.lastCorrected = false;
    this.lastSnapped = false;
    if (ownLength !== PLAYER_STATE_BYTES) return Number.NaN;
    this.ackSeq = ack;
    const e = ack > 0 ? (this.ring[ack & MASK] as Entry) : null;
    const entry = e !== null && e.seq === ack && e.hasState ? e : null;
    if (!teleport && this.hasState && entry !== null && sameBytes(entry.bytes, own, ownLength)) {
      this.lastError = 0;
      this.errors.add(0);
      return 0;
    }

    const s = this.state;
    const oldX = s.pos.x;
    const oldY = s.pos.y;
    const oldZ = s.pos.z;
    const hadState = this.hasState;
    readPlayerState(own, 0, s);
    let error = Number.NaN;
    if (entry !== null) {
      readPlayerState(entry.view, 0, this.atAck);
      error = Math.hypot(
        this.atAck.pos.x - s.pos.x,
        this.atAck.pos.y - s.pos.y,
        this.atAck.pos.z - s.pos.z,
      );
      // The own state carries no view angles: they come from the command.
      s.yaw = entry.cmd.yaw;
      s.pitch = entry.cmd.pitch;
    }
    this.hasState = true;

    // Replay the commands the server has not applied yet.
    let seq = (ack + 1) >>> 0;
    for (let n = 0; n < COMMAND_RING && this.latestSeq !== ack; n++) {
      const r = this.ring[seq & MASK] as Entry;
      if (r.seq !== seq) break;
      this.step(r.cmd, this.scratch);
      writePlayerState(r.view, 0, s);
      r.hasState = true;
      this.replayed++;
      if (seq === this.latestSeq) break;
      seq = (seq + 1) >>> 0;
    }

    const dx = s.pos.x - oldX;
    const dy = s.pos.y - oldY;
    const dz = s.pos.z - oldZ;
    this.corrections++;
    this.lastCorrected = true;
    if (!hadState || teleport || Math.hypot(dx, dy, dz) > this.snapDistance) {
      this.offX = 0;
      this.offY = 0;
      this.offZ = 0;
      this.prevPos.x = s.pos.x;
      this.prevPos.y = s.pos.y;
      this.prevPos.z = s.pos.z;
      this.snaps++;
      this.lastSnapped = true;
    } else {
      // Keep the drawn position where it was: shift the tick-to-tick lerp with the correction
      // and fold the jump into the blended offset.
      const w = this.blendWeight(nowMs);
      this.offX = this.offX * w - dx;
      this.offY = this.offY * w - dy;
      this.offZ = this.offZ * w - dz;
      this.offAt = nowMs;
      this.prevPos.x += dx;
      this.prevPos.y += dy;
      this.prevPos.z += dz;
    }
    if (!teleport && hadState && !Number.isNaN(error)) this.errors.add(error);
    this.lastError = teleport ? Number.NaN : error;
    return this.lastError;
  }

  /**
   * The position to draw: between the previous and current tick by `alpha` (0..1), plus the
   * correction still blending out at `nowMs`.
   */
  renderPosition(alpha: number, nowMs: number, out: Vec3): Vec3 {
    const p = this.state.pos;
    const q = this.prevPos;
    const w = this.blendWeight(nowMs);
    out.x = q.x + (p.x - q.x) * alpha + this.offX * w;
    out.y = q.y + (p.y - q.y) * alpha + this.offY * w;
    out.z = q.z + (p.z - q.z) * alpha + this.offZ * w;
    return out;
  }

  /** The correction still blending out at `nowMs` (drawn minus simulated), m. */
  correction(nowMs: number, out: Vec3): Vec3 {
    const w = this.blendWeight(nowMs);
    out.x = this.offX * w;
    out.y = this.offY * w;
    out.z = this.offZ * w;
    return out;
  }

  /** Drops every recorded command (a new link: seqs restart at 1). The state is kept. */
  clearCommands(): void {
    for (const e of this.ring) {
      e.seq = -1;
      e.hasState = false;
    }
    this.latestSeq = 0;
    this.ackSeq = 0;
  }

  /** Forgets the state too (a fresh join): prediction waits for the next server state. */
  reset(): void {
    this.clearCommands();
    this.hasState = false;
    this.offX = 0;
    this.offY = 0;
    this.offZ = 0;
    this.lastError = Number.NaN;
  }

  private blendWeight(nowMs: number): number {
    if (this.blendMs <= 0) return 0;
    const w = 1 - (nowMs - this.offAt) / this.blendMs;
    // NaN (no time yet) counts as fully blended out.
    return !(w > 0) ? 0 : w >= 1 ? 1 : w;
  }

  private step(cmd: Command, ev: StepEvents): void {
    clearStepEvents(ev);
    stepPlayer(this.world, this.state, cmd, this.tuning, ev);
    if (this.weapons) {
      stepWeapon(
        this.state,
        cmd,
        this.tuning,
        this.rng.seed(this.matchSeed, this.playerId, cmd.seq),
        ev,
      );
    }
  }
}
