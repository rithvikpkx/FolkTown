/**
 * Lag compensation: every seat's hit-volume pose for the last 32 ticks, so an attack is judged
 * against what its attacker was drawing.
 *
 * A client draws the other players between two of its snapshots and stamps each command with that
 * fractional `viewTick`. Each seat's snapshots go out on every `SNAPSHOT_INTERVAL_TICKS`th tick at
 * its own phase (`snapshotPhase` below: with the stagger off, the default, every seat on the even
 * ticks; on, even slots on even ticks and odd ones on odd ticks).
 * `rewind` puts every possible target back there: it blends the poses recorded at the same two
 * snapshot ticks of the attacker's, so the hit volumes sit where the attacker saw them. Rewinds
 * reach back at most `MAX_REWIND_MS` (older view ticks are treated as that old), never past the
 * newest recorded tick, and only players in play now can take damage.
 *
 * No allocation after construction.
 */

import { MAX_PLAYERS, MAX_REWIND_MS, SNAPSHOT_INTERVAL_TICKS } from '@folktown/shared/net';
import { createHitPose, type HitPose, TICK_RATE, type Vec3 } from '@folktown/sim/saltline';

/**
 * The snapshot schedule: seat `slot` gets its snapshot on the ticks where
 * `tick % SNAPSHOT_INTERVAL_TICKS === snapshotPhase(slot, stagger)` (room.ts sends them), one every
 * `SNAPSHOT_INTERVAL_TICKS` ticks (30 a second).
 * - `stagger` false (config SNAPSHOT_STAGGER=0, the default): phase 0 for every slot, so every
 *   seat's snapshot goes out on the same ticks, the even ones.
 * - `stagger` true: with the interval at 2, even slots go on even ticks and odd slots on odd ones,
 *   so each tick sends to about half the people instead of every second tick sending to all of
 *   them at once. To keep the halves about even, a joining person takes a free slot in the phase
 *   with fewer people (room.ts `joinSlot`; in a full room, `Room.botToEvict` picks a bot from that
 *   phase when the teams allow).
 */
export function snapshotPhase(slot: number, stagger: boolean): number {
  return stagger ? slot % SNAPSHOT_INTERVAL_TICKS : 0;
}

/**
 * Ticks of history kept (about 0.53 s): the longest rewind plus the snapshot tick before it, with
 * room to spare.
 */
export const LAG_RING_TICKS = 32;

/** `MAX_REWIND_MS` in ticks (21). */
export const MAX_REWIND_TICKS = Math.round((MAX_REWIND_MS * TICK_RATE) / 1000);

/**
 * A pose that moves further than this (squared metres) between the two snapshot ticks jumped
 * (respawn, sea rescue): it is not blended, the nearer tick is used. A full-speed fall covers
 * about 1.3 m in two ticks.
 */
const JUMP_DIST_SQ = 4 * 4;

const TWO_PI = Math.PI * 2;

/** What lagcomp reads from a seat: Room's seats fit it. */
export interface PoseSource {
  readonly used: boolean;
  /** Team (0 or 1) in tdm, null in ffa. */
  readonly team: number | null;
  readonly player: {
    readonly pos: Readonly<Vec3>;
    readonly eye: number;
    readonly yaw: number;
    readonly alive: boolean;
  };
}

/**
 * `MAX_PLAYERS` poses for `LagComp.rewind` to fill. `rewind` sets each pose's place, eye, yaw,
 * id, team and alive but leaves the eye heights as made here, so pass the room tuning's
 * (`t.move.standEye`, `t.move.crouchEye`; hitscan sizes crouched bodies from them).
 */
export function createPoseBuffer(standEye?: number, crouchEye?: number): HitPose[] {
  return Array.from({ length: MAX_PLAYERS }, (_, i) => createHitPose(i, standEye, crouchEye));
}

export class LagComp {
  /** `ring[tick % LAG_RING_TICKS][slot]`. */
  private readonly ring: HitPose[][];
  /** The tick each ring row holds, or -1. */
  private readonly rowTick: Float64Array;
  private newest = -1;
  private oldest = -1;
  /** The room's snapshot stagger (`snapshotPhase`), which says what each attacker drew. */
  readonly stagger: boolean;

  constructor(stagger = false) {
    this.stagger = stagger;
    this.ring = Array.from({ length: LAG_RING_TICKS }, () => createPoseBuffer());
    this.rowTick = new Float64Array(LAG_RING_TICKS).fill(-1);
  }

  /** The newest tick recorded, or -1. */
  get newestTick(): number {
    return this.newest;
  }

  /** Records every seat's pose at the end of `tick` (after all seats and the match stepped). */
  record(tick: number, seats: readonly PoseSource[]): void {
    const r = tick % LAG_RING_TICKS;
    const row = this.ring[r] as HitPose[];
    this.rowTick[r] = tick;
    for (let slot = 0; slot < MAX_PLAYERS; slot++) {
      const pose = row[slot] as HitPose;
      const seat = seats[slot];
      if (!seat?.used) {
        pose.alive = false;
        continue;
      }
      const p = seat.player;
      pose.team = seat.team ?? -1;
      pose.alive = p.alive;
      pose.x = p.pos.x;
      pose.y = p.pos.y;
      pose.z = p.pos.z;
      pose.eye = p.eye;
      pose.yaw = p.yaw;
    }
    this.newest = tick;
    if (this.oldest < 0 || tick < this.oldest) this.oldest = tick;
  }

  /** Forgets a slot's history, for a seat taken by someone new. */
  clearSeat(slot: number): void {
    for (let r = 0; r < LAG_RING_TICKS; r++)
      ((this.ring[r] as HitPose[])[slot] as HitPose).alive = false;
  }

  /** Forgets everything. */
  reset(): void {
    this.rowTick.fill(-1);
    this.newest = -1;
    this.oldest = -1;
  }

  /**
   * The view tick a rewind at tick `now` (the tick being stepped) uses: no newer than the newest
   * recorded tick, no older than `now - MAX_REWIND_TICKS` or the oldest tick still held.
   */
  clampView(viewTick: number, now: number): number {
    const hi = this.newest;
    let lo = now - MAX_REWIND_TICKS;
    const floor = this.floorTick();
    if (lo < floor) lo = floor;
    if (lo > hi) lo = hi;
    let v = viewTick;
    if (!(v <= hi)) v = hi; // also NaN
    if (v < lo) v = lo;
    return v;
  }

  /**
   * Fills `out` with every seat that can take damage from `attacker`, rewound to `viewTick`, and
   * returns how many. Left out: the attacker, teammates (`attackerTeam` 0/1; -1 in ffa), empty
   * seats, players out of play now (per `seats`), and players out of play at the rewound time.
   */
  rewind(
    viewTick: number,
    now: number,
    attacker: number,
    attackerTeam: number,
    seats: readonly PoseSource[],
    out: readonly HitPose[],
  ): number {
    if (this.newest < 0) return clearTail(out, 0);
    const v = this.clampView(viewTick, now);
    // The attacker's snapshot ticks on either side of v.
    const interval = SNAPSHOT_INTERVAL_TICKS;
    const phase = snapshotPhase(attacker, this.stagger);
    let a = Math.floor((v - phase) / interval) * interval + phase;
    const floor = this.floorTick();
    if (a < floor) {
      // Only when the view reaches the oldest tick held, which in a room (`now` is the newest tick
      // plus one) means a ring younger than LAG_RING_TICKS: a new or restored room. The attacker's
      // first phase tick from there, so the blend still uses ticks they drew, or the oldest tick
      // when the ring holds none of theirs yet.
      const up = floor + ((((phase - floor) % interval) + interval) % interval);
      a = up <= this.newest ? up : floor;
    }
    let b = a + interval;
    if (b > this.newest) b = this.newest;
    let alpha = b > a ? (v - a) / (b - a) : 0;
    if (alpha < 0) alpha = 0;
    else if (alpha > 1) alpha = 1;
    const rowA = this.row(a);
    const rowB = this.row(b);
    if (!rowA || !rowB) return clearTail(out, 0);

    let n = 0;
    for (let slot = 0; slot < MAX_PLAYERS; slot++) {
      if (slot === attacker) continue;
      const seat = seats[slot];
      if (!seat?.used || !seat.player.alive) continue;
      const team = seat.team ?? -1;
      if (attackerTeam >= 0 && team === attackerTeam) continue;
      const dst = out[n] as HitPose;
      if (!blend(dst, rowA[slot] as HitPose, rowB[slot] as HitPose, alpha)) continue;
      dst.id = slot;
      dst.team = team;
      dst.alive = true;
      n++;
    }
    return clearTail(out, n);
  }

  /** The oldest tick still in the ring. */
  private floorTick(): number {
    return Math.max(this.newest - (LAG_RING_TICKS - 1), this.oldest);
  }

  private row(tick: number): HitPose[] | null {
    const r = tick % LAG_RING_TICKS;
    return this.rowTick[r] === tick ? (this.ring[r] as HitPose[]) : null;
  }
}

/** Marks `out[n..]` out of play (hitscan walks the whole buffer) and returns `n`. */
function clearTail(out: readonly HitPose[], n: number): number {
  for (let i = n; i < out.length; i++) (out[i] as HitPose).alive = false;
  return n;
}

/** Blends `a` toward `b` by `alpha` into `dst`; false if the result is out of play. */
function blend(dst: HitPose, a: HitPose, b: HitPose, alpha: number): boolean {
  if (alpha <= 0 || a === b) return take(dst, a);
  if (alpha >= 1) return take(dst, b);
  if (!a.alive || !b.alive) return take(dst, alpha < 0.5 ? a : b);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dz = b.z - a.z;
  if (dx * dx + dy * dy + dz * dz > JUMP_DIST_SQ) return take(dst, alpha < 0.5 ? a : b);
  dst.x = a.x + dx * alpha;
  dst.y = a.y + dy * alpha;
  dst.z = a.z + dz * alpha;
  dst.eye = a.eye + (b.eye - a.eye) * alpha;
  let dyaw = b.yaw - a.yaw;
  dyaw -= TWO_PI * Math.round(dyaw / TWO_PI);
  dst.yaw = a.yaw + dyaw * alpha;
  return true;
}

function take(dst: HitPose, src: HitPose): boolean {
  if (!src.alive) return false;
  dst.x = src.x;
  dst.y = src.y;
  dst.z = src.z;
  dst.eye = src.eye;
  dst.yaw = src.yaw;
  return true;
}
