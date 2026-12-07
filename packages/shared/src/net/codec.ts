/**
 * The binary codec: commands, pings, pongs and snapshots.
 *
 * Encoders write into a `Writer` (one per connection) and return a view of its buffer; decoders
 * fill caller-owned out-objects (`create*()`). Neither allocates in steady state, except that a
 * decoder wraps a non-`DataView` input in one `DataView`; pass a `DataView` to avoid even that.
 * Decoders throw `CodecError` for any malformed input and nothing else.
 *
 * Every multi-byte field is little-endian. Byte 0 of every frame is its `MsgType`.
 *
 * Command message, client → server, 6 + 12n bytes for n = 1..8 commands:
 *
 *    0  u8   MsgType.CMD
 *    1  u8   n
 *    2  u32  seq of the first command; command i has seq (first + i) mod 2^32
 *    then n times, 12 B each:
 *    0  i8   moveX × 127, −127..127 (−128 is rejected)
 *    1  i8   moveZ × 127
 *    2  u16  yaw in 65,536 steps per turn, decoded to [−π, π)
 *    4  i16  pitch × 16384, −24576..24576 = ±1.5 rad (anything beyond is rejected)
 *    6  u8   buttons (`Btn` bits)
 *    7  u32  viewTick, whole ticks (mod 2^32)
 *   11  u8   viewTick, fraction in 256ths
 *
 * viewTick is the server time, in ticks, at which the client was drawing the other players
 * (fractional: interpolation sits between snapshots). A 256th of a tick is 0.07 ms, under 1 mm of
 * movement, so lag compensation can reproduce the drawn positions from it.
 *
 * Clients number commands from seq 1 on each socket (a snapshot's ack of 0 means "none yet") and
 * produce one per tick. A message carries the commands produced since the previous message, each
 * once (several when the client steps more than one tick in a frame). The server ignores seqs
 * that aren't `seqAfter` the last one it accepted. Prediction must run on `quantizeCommand`'s
 * output, which is bit-identical to what the server decodes.
 *
 * Ping, client → server, 9 B: [u8 MsgType.PING][f64 clientTime].
 * Pong, server → client, 14 B: [u8 MsgType.PONG][f64 clientTime, echoed][u32 tick][u8 phase].
 * tick is the last tick the server stepped and phase the fraction of a tick that had passed
 * since then, in 256ths, so the server clock at the reply was (tick + phase) ticks.
 *
 * Snapshot, server → client, at most 861 B; about 375 B with 16 players, the sim's 144 B own
 * state and a few events:
 *
 *    0  u8   MsgType.SNAP
 *    1  u32  server tick
 *    5  u32  ack: seq of the last command applied for this client (0 = none)
 *    9  u8   input queue depth: this client's commands waiting on the server (saturates)
 *   10  u8   flags: 1 TELEPORT (respawn: snap instead of blending), 2 INPUT_STARVED (a tick
 *            since the last snapshot had no command from this client); other bits are rejected
 *   11  u8   ownLength, 0..255; 0 = no own state
 *   12  ...  own state: ownLength opaque bytes, laid out by the sim (`writePlayerState`)
 *       u8   playerCount, 0..16, then playerCount × 13 B with slots strictly increasing (the
 *            recipient's own slot is left out: the own state covers it):
 *            0  u8   slot, 0..15
 *            1  i24  x at 1/256 m (±32,768 m)
 *            4  i24  z at 1/256 m
 *            7  i16  y at 1/256 m (±128 m)
 *            9  u16  yaw, as in commands
 *           11  i8   pitch, 127 steps per 1.5 rad (−128 is rejected)
 *           12  u8   state: 1 crouch, 2 ads, 4 sidearm out, 8 in play, bits 4–5 attacks since
 *                    the last snapshot (0..3, saturating), 64 reloading, 128 spawn protection
 *       u8   eventCount, 0..64, then events: [u8 type][u8 target slot] and by type:
 *            HIT, 6 B: [u8 actor][u8 damage][i8 dir][u8 flags: 1 head, 2 lethal]
 *            ELIMINATION, 6 B: [u8 actor][u8 cause][u8 weapon][u8 flags: 1 head]
 *            RESPAWN, PROTECTION_END, 2 B: nothing more
 *            ARENA_EDGE, 4 B: [u16 ticks left before an arena-edge elimination; 0 = back inside]
 *
 * Coordinates are the shared world frame: metres, x east, z south, y up, around the hifi campus
 * map's origin near the Bell Tower, with y = 0 at the Bell Tower plaza. The campus terrain spans
 * x −1520..490 and z −980..511 with heights −9..26 m, and every arena (radius 110 m) lies
 * inside it, so the ranges above leave a wide margin. Encoders clamp anything beyond them.
 */
import {
  CodecError,
  MAX_CLIENT_BINARY_BYTES,
  MAX_COMMANDS_PER_MESSAGE,
  MAX_EVENTS_PER_SNAPSHOT,
  MAX_OWN_STATE_BYTES,
  MAX_PLAYERS,
  MAX_SNAPSHOT_BYTES,
  MsgType,
  NO_SLOT,
  NO_WEAPON,
} from './protocol.ts';

// ---------------------------------------------------------------------------------------------
// Layout constants

export const COMMAND_HEADER_BYTES = 6;
export const COMMAND_BYTES = 12;
export const PING_BYTES = 9;
export const PONG_BYTES = 14;
export const SNAPSHOT_HEADER_BYTES = 11;
export const REMOTE_PLAYER_BYTES = 13;
/** V-NET-032 per-entity and snapshot byte budgets. */
export const PLAYER_SNAP_BYTES = REMOTE_PLAYER_BYTES;
export const OWN_PLAYER_MAX_BYTES = 144;
export const VEHICLE_SNAP_BYTES = 16;
export const NPC_SNAP_BYTES = 14;
export const MAX_VEHICLES = 24;
export const MAX_NPCS = 64;
export const MAX_VEHICLE_KIND = 15;
export const MAX_NPC_KIND = 31;
export const VEHICLE_SPEED_STEP = 0.5;
export const VEHICLE_MAX_SPEED = 127 * VEHICLE_SPEED_STEP;
/** Server → client delta-encoded full-room snapshot frame id (`V-NET-032`). */
export const DELTA_SNAP_MSG_TYPE = 18;
export const DELTA_SNAPSHOT_HEADER_BYTES = 15;
export const MAX_DELTA_SNAPSHOT_BYTES = 4096;
export const FULL_ROOM_P99_SNAPSHOT_BYTES = 1400;

/** Snapshot event types. */
export const EventType = {
  /**
   * An attack hit a player: the attacker's hit marker and the target's damage indicator in one.
   * The server sends it to both.
   */
  HIT: 1,
  /** A player was eliminated: the event feed. */
  ELIMINATION: 2,
  /** A player came back into play at a new position: don't interpolate across the jump. */
  RESPAWN: 3,
  /** A player's spawn protection ended. */
  PROTECTION_END: 4,
  /** A player's arena-edge countdown changed. */
  ARENA_EDGE: 5,
} as const;
export type EventType = (typeof EventType)[keyof typeof EventType];

/** Why a player was eliminated. */
export const ElimCause = {
  ATTACK: 0,
  /** A fall, or other damage from the world. */
  FALL: 1,
  /** Stayed outside the arena too long. */
  ARENA_EDGE: 2,
  OTHER: 3,
} as const;
export type ElimCause = (typeof ElimCause)[keyof typeof ElimCause];

/** Command and remote-player pitch limit, radians. */
export const PITCH_LIMIT = 1.5;
/** Snapshot x and z cover [−MAX_XZ, MAX_XZ) metres; y covers [−MAX_Y, MAX_Y). */
export const MAX_XZ = 32_768;
export const MAX_Y = 128;

const SNAP_TELEPORT = 1;
const SNAP_STARVED = 2;
const SNAP_FLAGS = SNAP_TELEPORT | SNAP_STARVED;

const ST_CROUCH = 1;
const ST_ADS = 2;
const ST_SIDEARM = 4;
const ST_IN_PLAY = 8;
const ST_ATTACKS_SHIFT = 4;
const ST_RELOADING = 64;
const ST_PROTECTION = 128;

const EV_HEAD = 1;
const EV_LETHAL = 2;

const MIN_WRITER_BYTES = MAX_CLIENT_BINARY_BYTES;
const MAX_WRITER_BYTES = 65_536;

/** Encoded size of an event of `type`, or 0 for an unknown type. */
export function eventBytes(type: number): number {
  switch (type) {
    case EventType.HIT:
    case EventType.ELIMINATION:
      return 6;
    case EventType.RESPAWN:
    case EventType.PROTECTION_END:
      return 2;
    case EventType.ARENA_EDGE:
      return 4;
    default:
      return 0;
  }
}

// ---------------------------------------------------------------------------------------------
// Quantisation. Every value the decoder produces is computed exactly as here, so quantising on
// the client and decoding on the server give the same doubles (never −0).

const MOVE_STEPS = 127;
const YAW_TO_STEPS = 32_768 / Math.PI;
const YAW_STEP = Math.PI / 32_768;
const PITCH_STEPS = 16_384;
const PITCH_MAX_STEPS = 24_576;
const REMOTE_PITCH_TO_STEPS = 127 / PITCH_LIMIT;
const REMOTE_PITCH_STEP = PITCH_LIMIT / 127;
const DIR_TO_STEPS = 128 / Math.PI;
const DIR_STEP = Math.PI / 128;
const POS_STEPS = 256;
const VIEW_STEPS = 256;

/** −127..127. NaN becomes 0. */
function moveSteps(v: number): number {
  return Math.round(Math.min(Math.max(v, -1), 1) * MOVE_STEPS) | 0;
}

/** −32768..32767, wrapping whole turns. Non-finite becomes 0. */
function yawSteps(yaw: number): number {
  return (Math.round(yaw * YAW_TO_STEPS) << 16) >> 16;
}

/** −24576..24576. NaN becomes 0. */
function pitchSteps(pitch: number): number {
  return Math.round(clampPitch(pitch) * PITCH_STEPS) | 0;
}

/** −127..127. NaN becomes 0. */
function remotePitchSteps(pitch: number): number {
  return Math.round(clampPitch(pitch) * REMOTE_PITCH_TO_STEPS) | 0;
}

/** Clamped to ±PITCH_LIMIT. NaN stays NaN, which the callers turn into 0. */
function clampPitch(pitch: number): number {
  return Math.min(Math.max(pitch, -PITCH_LIMIT), PITCH_LIMIT);
}

/** −128..127, wrapping whole turns. Non-finite becomes 0. */
function dirSteps(dir: number): number {
  return (Math.round(dir * DIR_TO_STEPS) << 24) >> 24;
}

/** A coordinate in 1/256 m, clamped to `bits` signed bits. NaN becomes 0. */
function posSteps(v: number, bits: number): number {
  const max = 2 ** (bits - 1) - 1;
  const q = Math.round(v * POS_STEPS);
  return q > max ? max : q < -max - 1 ? -max - 1 : q | 0;
}

/** Rounded and clamped to 0..max. NaN becomes 0. */
function clampUint(v: number, max: number): number {
  const r = Math.round(v);
  return r > 0 ? Math.min(r, max) : 0;
}

/** viewTick in 256ths of a tick. Pass to `viewWhole` and `viewFraction`. */
function viewSteps(v: number): number {
  return Math.round(v * VIEW_STEPS);
}

/** The whole ticks of `viewSteps`, wrapped to u32. Non-finite becomes 0. */
function viewWhole(q: number): number {
  return Math.floor(q / VIEW_STEPS) >>> 0;
}

/** The fraction of `viewSteps`, 0..255. Non-finite becomes 0. */
function viewFraction(q: number): number {
  return q & (VIEW_STEPS - 1);
}

/** The move axis value the server decodes for `v`: −1..1 in 127 steps. */
export function quantizeMove(v: number): number {
  return moveSteps(v) / MOVE_STEPS;
}

/** The yaw the server decodes for `yaw`: wrapped to [−π, π) in 65,536 steps per turn. */
export function quantizeYaw(yaw: number): number {
  return yawSteps(yaw) * YAW_STEP;
}

/** The pitch the server decodes for `pitch`: clamped to ±1.5 rad in steps of 1/16384 rad. */
export function quantizePitch(pitch: number): number {
  return pitchSteps(pitch) / PITCH_STEPS;
}

/** The viewTick the server decodes for `tick`: a 256th of a tick, wrapped to [0, 2^32). */
export function quantizeViewTick(tick: number): number {
  const q = viewSteps(tick);
  return viewWhole(q) + viewFraction(q) / VIEW_STEPS;
}

/**
 * The sim's `Command`, structurally (shared cannot import the sim): seq u32; moveX, moveZ
 * −1..1; yaw, pitch radians; buttons `Btn` bits; viewTick the server time, in ticks and
 * fractional, at which the client was drawing the other players.
 */
export interface WireCommand {
  seq: number;
  moveX: number;
  moveZ: number;
  yaw: number;
  pitch: number;
  buttons: number;
  viewTick: number;
}

/**
 * Rounds every field of `cmd`, in place, to exactly what the server will decode from it, and
 * returns `cmd`. The client predicts with the result. Idempotent.
 */
export function quantizeCommand<T extends WireCommand>(cmd: T): T {
  cmd.seq = cmd.seq >>> 0;
  cmd.moveX = quantizeMove(cmd.moveX);
  cmd.moveZ = quantizeMove(cmd.moveZ);
  cmd.yaw = quantizeYaw(cmd.yaw);
  cmd.pitch = quantizePitch(cmd.pitch);
  cmd.buttons = cmd.buttons & 0xff;
  cmd.viewTick = quantizeViewTick(cmd.viewTick);
  return cmd;
}

// ---------------------------------------------------------------------------------------------
// Out-objects

/** Another player in a snapshot. */
export interface RemotePlayer {
  slot: number;
  /** Feet position, metres, in 1/256 m steps. */
  x: number;
  y: number;
  z: number;
  /** Radians: yaw in [−π, π), pitch within ±1.5. */
  yaw: number;
  pitch: number;
  crouch: boolean;
  ads: boolean;
  /** 0 primary, 1 sidearm. */
  weapon: number;
  /** False while eliminated and waiting to respawn. */
  inPlay: boolean;
  /** Attacks since the previous snapshot, 0..3 (saturating): attack effects to play. */
  attacks: number;
  reloading: boolean;
  /** Spawn protection is on. */
  protection: boolean;
}

/**
 * A snapshot event. Which fields mean something depends on `type`; the decoder resets the rest
 * (actor `NO_SLOT`, weapon `NO_WEAPON`, numbers 0, flags false).
 */
export interface NetEvent {
  type: EventType;
  /** The player it happened to: the one hit, eliminated, respawned, … */
  target: number;
  /** HIT, ELIMINATION: the attacker (credit), or `NO_SLOT` for the world or nobody. */
  actor: number;
  /** HIT: damage dealt, rounded, 0..255. */
  damage: number;
  /**
   * HIT: the world yaw, from the target, toward the damage source, in [−π, π) and 256 steps
   * per turn. The server computes it as `Math.atan2(-(src.x - target.x), -(src.z - target.z))`
   * (yaw 0 looks toward −z, positive turns left). Meaningless when `actor` is `NO_SLOT`.
   */
  dir: number;
  /** HIT, ELIMINATION: a head hit. */
  head: boolean;
  /** HIT: this hit eliminated the target. */
  lethal: boolean;
  /** ELIMINATION: why. */
  cause: ElimCause;
  /** ELIMINATION: 0 primary, 1 sidearm, or `NO_WEAPON`. */
  weapon: number;
  /** ARENA_EDGE: ticks left before an arena-edge elimination, 0..65535; 0 = back inside. */
  ticks: number;
}

/**
 * A snapshot for one client: the encoder's input and the decoder's out-object. Only the first
 * `playerCount` players and `eventCount` events count.
 */
export interface Snapshot {
  /** Server tick (u32). */
  tick: number;
  /** Seq of the last command applied for this client; 0 = none yet. */
  ack: number;
  /** Commands from this client queued on the server, 0..255. */
  queue: number;
  /** The own state jumped (respawn): snap to it instead of blending. */
  teleport: boolean;
  /** A tick since the last snapshot had no command from this client. */
  starved: boolean;
  /** Bytes of own state in `own`, 0..255; 0 = none. */
  ownLength: number;
  /** The own-state block (255 B capacity), laid out by the sim. */
  readonly own: Uint8Array<ArrayBuffer>;
  /** A view over `own` at byte offset 0, for `writePlayerState`/`readPlayerState`. */
  readonly ownView: DataView;
  playerCount: number;
  /** `MAX_PLAYERS` entries. */
  readonly players: readonly RemotePlayer[];
  eventCount: number;
  /** `MAX_EVENTS_PER_SNAPSHOT` entries. */
  readonly events: readonly NetEvent[];
}

/** A pong, decoded. */
export interface Pong {
  /** The ping's clientTime, echoed unchanged. */
  clientTime: number;
  /** The last tick the server stepped before replying (u32). */
  tick: number;
  /** The fraction of a tick that had passed since `tick`, 0..255/256. */
  phase: number;
}

/** What `decodeClientFrame` fills (on the server). */
export interface ClientFrame {
  /** `MsgType.CMD` or `MsgType.PING`. */
  type: number;
  /** CMD: commands decoded into `commands`, 1..8. */
  commandCount: number;
  /** `MAX_COMMANDS_PER_MESSAGE` entries. */
  readonly commands: readonly WireCommand[];
  /** PING: the client's time. */
  clientTime: number;
}

/** What `decodeServerFrame` fills (on the client). */
export interface ServerFrame {
  /** `MsgType.SNAP` or `MsgType.PONG`. */
  type: number;
  readonly snapshot: Snapshot;
  readonly pong: Pong;
}

export function createWireCommand(): WireCommand {
  return { seq: 0, moveX: 0, moveZ: 0, yaw: 0, pitch: 0, buttons: 0, viewTick: 0 };
}

/** `MAX_COMMANDS_PER_MESSAGE` zeroed commands, for `decodeCommands`. */
export function createCommandBatch(): WireCommand[] {
  return Array.from({ length: MAX_COMMANDS_PER_MESSAGE }, createWireCommand);
}

export function createRemotePlayer(): RemotePlayer {
  return {
    slot: 0,
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    pitch: 0,
    crouch: false,
    ads: false,
    weapon: 0,
    inPlay: false,
    attacks: 0,
    reloading: false,
    protection: false,
  };
}

export function createNetEvent(): NetEvent {
  return {
    type: EventType.HIT,
    target: 0,
    actor: NO_SLOT,
    damage: 0,
    dir: 0,
    head: false,
    lethal: false,
    cause: ElimCause.ATTACK,
    weapon: NO_WEAPON,
    ticks: 0,
  };
}

export function createSnapshot(): Snapshot {
  const own = new Uint8Array(MAX_OWN_STATE_BYTES);
  return {
    tick: 0,
    ack: 0,
    queue: 0,
    teleport: false,
    starved: false,
    ownLength: 0,
    own,
    ownView: new DataView(own.buffer),
    playerCount: 0,
    players: Array.from({ length: MAX_PLAYERS }, createRemotePlayer),
    eventCount: 0,
    events: Array.from({ length: MAX_EVENTS_PER_SNAPSHOT }, createNetEvent),
  };
}

export function createPong(): Pong {
  return { clientTime: 0, tick: 0, phase: 0 };
}

export function createClientFrame(): ClientFrame {
  return { type: 0, commandCount: 0, commands: createCommandBatch(), clientTime: 0 };
}

export function createServerFrame(): ServerFrame {
  return { type: 0, snapshot: createSnapshot(), pong: createPong() };
}

/** A replicated vehicle in a delta snapshot (`VEHICLE_SNAP_BYTES = 16`, `<= 16 B`). */
export interface VehicleSnap {
  /** Room vehicle slot, `0..23` (`< MAX_VEHICLES`). */
  id: number;
  /** Vehicle class id, `0..15`. */
  kind: number;
  /** World position in metres (`1/256 m` steps). */
  x: number;
  y: number;
  z: number;
  /** World heading in `[-π, π)` (`65,536` steps per turn). */
  yaw: number;
  /** Signed forward speed in m/s (`0.5 m/s` steps in `[-63.5, 63.5]`). */
  speed: number;
  /** Steering ratio in `[-1, 1]` (`127` steps). */
  steer: number;
  /** Occupied seat bitmask (`8` seats, `0..255`). */
  seatMask: number;
  /** Quantised vehicle health (`0..255`). */
  health: number;
  headlights: boolean;
  boosting: boolean;
  horn: boolean;
  destroyed: boolean;
}

/** A replicated NPC in a delta snapshot (`NPC_SNAP_BYTES = 14`, `<= 16 B`). */
export interface NpcSnap {
  /** Room NPC slot, `0..63` (`< MAX_NPCS`). */
  id: number;
  /** NPC archetype id, `0..31` (covers all 16 campus/combat NPC types). */
  kind: number;
  /** World feet position in metres (`1/256 m` steps). */
  x: number;
  y: number;
  z: number;
  /** World heading in `[-π, π)` (`65,536` steps per turn). */
  yaw: number;
  /** Quantised NPC health (`0..255`). */
  health: number;
  /** Animation state index (`0..15`). */
  anim: number;
  alerted: boolean;
  attacking: boolean;
  crouching: boolean;
  invulnerable: boolean;
}

/**
 * Full-room snapshot supporting players (`<= 16`), vehicles (`<= 24`), NPCs (`<= 64`),
 * own player state (`<= 144 B`), and bounded events (`<= 64`), encoded as a keyframe or
 * delta-compressed against the last acknowledged `DeltaSnapshot` (`V-NET-032`).
 */
export interface DeltaSnapshot {
  tick: number;
  ack: number;
  queue: number;
  teleport: boolean;
  starved: boolean;
  ownLength: number;
  readonly own: Uint8Array<ArrayBuffer>;
  readonly ownView: DataView;
  playerCount: number;
  readonly players: readonly RemotePlayer[];
  vehicleCount: number;
  readonly vehicles: readonly VehicleSnap[];
  npcCount: number;
  readonly npcs: readonly NpcSnap[];
  eventCount: number;
  readonly events: readonly NetEvent[];
}

export function createVehicleSnap(): VehicleSnap {
  return {
    id: 0,
    kind: 0,
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    speed: 0,
    steer: 0,
    seatMask: 0,
    health: 100,
    headlights: false,
    boosting: false,
    horn: false,
    destroyed: false,
  };
}

export function createNpcSnap(): NpcSnap {
  return {
    id: 0,
    kind: 0,
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    health: 100,
    anim: 0,
    alerted: false,
    attacking: false,
    crouching: false,
    invulnerable: false,
  };
}

export function createDeltaSnapshot(): DeltaSnapshot {
  const own = new Uint8Array(OWN_PLAYER_MAX_BYTES);
  return {
    tick: 0,
    ack: 0,
    queue: 0,
    teleport: false,
    starved: false,
    ownLength: 0,
    own,
    ownView: new DataView(own.buffer),
    playerCount: 0,
    players: Array.from({ length: MAX_PLAYERS }, createRemotePlayer),
    vehicleCount: 0,
    vehicles: Array.from({ length: MAX_VEHICLES }, createVehicleSnap),
    npcCount: 0,
    npcs: Array.from({ length: MAX_NPCS }, createNpcSnap),
    eventCount: 0,
    events: Array.from({ length: MAX_EVENTS_PER_SNAPSHOT }, createNetEvent),
  };
}

// ---------------------------------------------------------------------------------------------
// Writer

/**
 * One connection's encode buffer. Every encoder writes from byte 0 and returns `output(length)`,
 * a view of the first `length` bytes that is cached per length, so encoding allocates nothing.
 *
 * The returned view aliases the buffer and is overwritten by the next encode: send it at once.
 * A browser `WebSocket.send` copies, so the client can reuse its writer immediately. Anything
 * that keeps the bytes must copy them first (`bytes.slice()`): Node's `ws` holds a reference while
 * the socket is congested or compressing, and so would a lag simulator's queue or a test log.
 */
export class Writer {
  /** The whole buffer. */
  readonly bytes: Uint8Array<ArrayBuffer>;
  /** A view over `bytes`. */
  readonly view: DataView;
  private readonly outputs: (Uint8Array<ArrayBuffer> | undefined)[] = [];

  /** `capacity` is 128..65536 bytes; the default holds the largest snapshot. */
  constructor(capacity = MAX_SNAPSHOT_BYTES) {
    if (!Number.isInteger(capacity) || capacity < MIN_WRITER_BYTES || capacity > MAX_WRITER_BYTES) {
      throw new RangeError(
        `writer capacity must be ${MIN_WRITER_BYTES}..${MAX_WRITER_BYTES} bytes`,
      );
    }
    this.bytes = new Uint8Array(capacity);
    this.view = new DataView(this.bytes.buffer);
  }

  get capacity(): number {
    return this.bytes.length;
  }

  /** The first `length` bytes of the buffer, as a view cached per length. */
  output(length: number): Uint8Array<ArrayBuffer> {
    const cached = this.outputs[length];
    if (cached !== undefined) return cached;
    if (!Number.isInteger(length) || length < 0 || length > this.bytes.length) {
      throw new RangeError(`output length ${length} is outside the writer`);
    }
    const out = this.bytes.subarray(0, length);
    this.outputs[length] = out;
    return out;
  }
}

// ---------------------------------------------------------------------------------------------
// Decoding helpers

/**
 * What decoders accept: an `ArrayBuffer` (a browser socket's `binaryType = 'arraybuffer'`) or any
 * view (a Node `Buffer`).
 */
export type BinaryInput = ArrayBuffer | ArrayBufferView;

function toView(src: BinaryInput): DataView {
  if (src instanceof DataView) return src;
  try {
    return ArrayBuffer.isView(src)
      ? new DataView(src.buffer, src.byteOffset, src.byteLength)
      : new DataView(src);
  } catch {
    throw new CodecError('type', 'a binary frame must be an ArrayBuffer or a typed array');
  }
}

function truncated(what: string): never {
  throw new CodecError('truncated', `${what} is truncated`);
}

/** Bytes left over after a complete message: malformed (1002), not oversize (1009). */
function trailing(what: string): never {
  throw new CodecError('trailing', `${what} has trailing bytes`);
}

function invalid(what: string): never {
  throw new CodecError('value', what);
}

function expectType(v: DataView, type: number, what: string): void {
  if (v.byteLength < 1) truncated(what);
  if (v.getUint8(0) !== type) throw new CodecError('type', `not a ${what}`);
}

function expectLength(v: DataView, length: number, what: string): void {
  if (v.byteLength < length) truncated(what);
  if (v.byteLength > length) trailing(what);
}

/** The `MsgType` of a binary frame. Throws `CodecError` if it is empty or the type is unknown. */
export function messageType(src: BinaryInput): MsgType {
  const v = toView(src);
  if (v.byteLength < 1) truncated('frame');
  const type = v.getUint8(0);
  if (
    type !== MsgType.CMD &&
    type !== MsgType.PING &&
    type !== MsgType.SNAP &&
    type !== MsgType.PONG
  ) {
    throw new CodecError('type', `unknown message type ${type}`);
  }
  return type;
}

// ---------------------------------------------------------------------------------------------
// Commands

/**
 * Whether seq `a` comes after seq `b`: 1 to 2^31 − 1 ahead of it, counting modulo 2^32, so the
 * order holds across the u32 wrap. The server accepts a command only if its seq is after the
 * last one it accepted.
 */
export function seqAfter(a: number, b: number): boolean {
  return ((a - b) | 0) > 0;
}

/** Writes a command message's header: `count` commands, the first with seq `first`. */
function writeCommandHeader(v: DataView, count: number, first: number): void {
  v.setUint8(0, MsgType.CMD);
  v.setUint8(1, count);
  v.setUint32(2, first, true);
}

/** Writes one command's 12 bytes at `o`, quantised as by `quantizeCommand`. */
function writeCommand(v: DataView, o: number, c: WireCommand): void {
  const view = viewSteps(c.viewTick);
  v.setInt8(o, moveSteps(c.moveX));
  v.setInt8(o + 1, moveSteps(c.moveZ));
  v.setInt16(o + 2, yawSteps(c.yaw), true);
  v.setInt16(o + 4, pitchSteps(c.pitch), true);
  v.setUint8(o + 6, c.buttons & 0xff);
  v.setUint32(o + 7, viewWhole(view), true);
  v.setUint8(o + 11, viewFraction(view));
}

/**
 * Encodes `cmds[0..count)` as one message. Their seqs must be consecutive (mod 2^32), and
 * `count` 1..8. Values are quantised as by `quantizeCommand`; the commands are not modified.
 */
export function encodeCommands(
  w: Writer,
  cmds: readonly WireCommand[],
  count = cmds.length,
): Uint8Array<ArrayBuffer> {
  if (!Number.isInteger(count) || count < 1 || count > MAX_COMMANDS_PER_MESSAGE) {
    throw new RangeError(`a command message carries 1..${MAX_COMMANDS_PER_MESSAGE} commands`);
  }
  if (count > cmds.length) throw new RangeError('count is larger than the command list');
  const v = w.view;
  const first = (cmds[0] as WireCommand).seq >>> 0;
  writeCommandHeader(v, count, first);
  for (let i = 0; i < count; i++) {
    const c = cmds[i] as WireCommand;
    if (c.seq >>> 0 !== (first + i) >>> 0) {
      throw new RangeError('commands in one message need consecutive seqs');
    }
    writeCommand(v, COMMAND_HEADER_BYTES + i * COMMAND_BYTES, c);
  }
  return w.output(COMMAND_HEADER_BYTES + count * COMMAND_BYTES);
}

/** Encodes one command as a message of its own (18 B). */
export function encodeCommand(w: Writer, cmd: WireCommand): Uint8Array<ArrayBuffer> {
  writeCommandHeader(w.view, 1, cmd.seq >>> 0);
  writeCommand(w.view, COMMAND_HEADER_BYTES, cmd);
  return w.output(COMMAND_HEADER_BYTES + COMMAND_BYTES);
}

function readCommands(v: DataView, out: readonly WireCommand[]): number {
  const n = v.byteLength;
  expectType(v, MsgType.CMD, 'command message');
  if (n < COMMAND_HEADER_BYTES) truncated('command message');
  const count = v.getUint8(1);
  if (count < 1 || count > MAX_COMMANDS_PER_MESSAGE) {
    invalid(`command count ${count} is not 1..${MAX_COMMANDS_PER_MESSAGE}`);
  }
  expectLength(v, COMMAND_HEADER_BYTES + count * COMMAND_BYTES, 'command message');
  if (out.length < count) throw new RangeError(`out needs ${MAX_COMMANDS_PER_MESSAGE} commands`);
  // Validate everything before touching `out`, so a bad message leaves it as it was.
  for (let i = 0; i < count; i++) {
    const o = COMMAND_HEADER_BYTES + i * COMMAND_BYTES;
    if (v.getInt8(o) === -128 || v.getInt8(o + 1) === -128) invalid('move axis is -128');
    const pitch = v.getInt16(o + 4, true);
    if (pitch > PITCH_MAX_STEPS || pitch < -PITCH_MAX_STEPS) invalid('pitch is beyond 1.5 rad');
  }
  const first = v.getUint32(2, true);
  for (let i = 0; i < count; i++) {
    const o = COMMAND_HEADER_BYTES + i * COMMAND_BYTES;
    const c = out[i] as WireCommand;
    c.seq = (first + i) >>> 0;
    c.moveX = v.getInt8(o) / MOVE_STEPS;
    c.moveZ = v.getInt8(o + 1) / MOVE_STEPS;
    c.yaw = v.getInt16(o + 2, true) * YAW_STEP;
    c.pitch = v.getInt16(o + 4, true) / PITCH_STEPS;
    c.buttons = v.getUint8(o + 6);
    c.viewTick = v.getUint32(o + 7, true) + v.getUint8(o + 11) / VIEW_STEPS;
  }
  return count;
}

/**
 * Decodes a command message into `out[0..n)` and returns n (1..8). `out` needs
 * `MAX_COMMANDS_PER_MESSAGE` entries (`createCommandBatch()`); on error it is left untouched.
 */
export function decodeCommands(src: BinaryInput, out: readonly WireCommand[]): number {
  return readCommands(toView(src), out);
}

// ---------------------------------------------------------------------------------------------
// Ping and pong

/** Encodes a ping carrying `clientTime` (any finite number, typically milliseconds). */
export function encodePing(w: Writer, clientTime: number): Uint8Array<ArrayBuffer> {
  if (!Number.isFinite(clientTime)) throw new RangeError('clientTime must be finite');
  const v = w.view;
  v.setUint8(0, MsgType.PING);
  v.setFloat64(1, clientTime, true);
  return w.output(PING_BYTES);
}

function readPing(v: DataView): number {
  expectType(v, MsgType.PING, 'ping');
  expectLength(v, PING_BYTES, 'ping');
  const time = v.getFloat64(1, true);
  if (!Number.isFinite(time)) invalid('ping time is not finite');
  return time;
}

/** Decodes a ping and returns its clientTime. */
export function decodePing(src: BinaryInput): number {
  return readPing(toView(src));
}

/**
 * Encodes a pong: `clientTime` from the ping, `tick` the last tick stepped, `phase` the fraction
 * of a tick that has passed since (0..1, clamped).
 */
export function encodePong(
  w: Writer,
  clientTime: number,
  tick: number,
  phase: number,
): Uint8Array<ArrayBuffer> {
  if (!Number.isFinite(clientTime)) throw new RangeError('clientTime must be finite');
  const v = w.view;
  const q = Math.floor(phase * 256);
  v.setUint8(0, MsgType.PONG);
  v.setFloat64(1, clientTime, true);
  v.setUint32(9, tick >>> 0, true);
  v.setUint8(13, q > 0 ? Math.min(q, 255) : 0);
  return w.output(PONG_BYTES);
}

function readPong(v: DataView, out: Pong): void {
  expectType(v, MsgType.PONG, 'pong');
  expectLength(v, PONG_BYTES, 'pong');
  const time = v.getFloat64(1, true);
  if (!Number.isFinite(time)) invalid('pong time is not finite');
  out.clientTime = time;
  out.tick = v.getUint32(9, true);
  out.phase = v.getUint8(13) / 256;
}

/** Decodes a pong into `out` and returns it. */
export function decodePong(src: BinaryInput, out: Pong): Pong {
  readPong(toView(src), out);
  return out;
}

// ---------------------------------------------------------------------------------------------
// Snapshots

function slotByte(slot: number, what: string): number {
  if (!Number.isInteger(slot) || slot < 0 || slot >= MAX_PLAYERS) {
    throw new RangeError(`${what} ${slot} is not a slot`);
  }
  return slot;
}

function actorByte(actor: number): number {
  return actor === NO_SLOT ? NO_SLOT : slotByte(actor, 'event actor');
}

function writeEvent(v: DataView, o: number, e: NetEvent): number {
  const type = e.type;
  v.setUint8(o, type);
  v.setUint8(o + 1, slotByte(e.target, 'event target'));
  switch (type) {
    case EventType.HIT:
      v.setUint8(o + 2, actorByte(e.actor));
      v.setUint8(o + 3, clampUint(e.damage, 255));
      v.setInt8(o + 4, dirSteps(e.dir));
      v.setUint8(o + 5, (e.head ? EV_HEAD : 0) | (e.lethal ? EV_LETHAL : 0));
      return o + 6;
    case EventType.ELIMINATION: {
      const cause = e.cause;
      const weapon = e.weapon;
      if (!Number.isInteger(cause) || cause < ElimCause.ATTACK || cause > ElimCause.OTHER) {
        throw new RangeError(`elimination cause ${cause} is unknown`);
      }
      if (weapon !== 0 && weapon !== 1 && weapon !== NO_WEAPON) {
        throw new RangeError(`elimination weapon ${weapon} is not 0, 1 or NO_WEAPON`);
      }
      v.setUint8(o + 2, actorByte(e.actor));
      v.setUint8(o + 3, cause);
      v.setUint8(o + 4, weapon);
      v.setUint8(o + 5, e.head ? EV_HEAD : 0);
      return o + 6;
    }
    case EventType.RESPAWN:
    case EventType.PROTECTION_END:
      return o + 2;
    case EventType.ARENA_EDGE:
      v.setUint16(o + 2, clampUint(e.ticks, 0xffff), true);
      return o + 4;
    default:
      throw new RangeError(`event type ${type} is unknown`);
  }
}

/**
 * Encodes `s` for one client. The server fills it per recipient: the header, the own state (write
 * the sim's block into `s.ownView` at offset 0 and set `s.ownLength`), the other players in
 * increasing slot order, and the events since that client's last snapshot (at most 64; carry
 * any excess over). Continuous values are clamped; impossible ones (a bad slot, weapon, cause or
 * event type, counts over the limits) throw `RangeError`.
 */
export function encodeSnapshot(w: Writer, s: Snapshot): Uint8Array<ArrayBuffer> {
  const ownLength = s.ownLength;
  const playerCount = s.playerCount;
  const eventCount = s.eventCount;
  if (!Number.isInteger(ownLength) || ownLength < 0 || ownLength > MAX_OWN_STATE_BYTES) {
    throw new RangeError(`ownLength ${ownLength} is not 0..${MAX_OWN_STATE_BYTES}`);
  }
  if (!Number.isInteger(playerCount) || playerCount < 0 || playerCount > MAX_PLAYERS) {
    throw new RangeError(`playerCount ${playerCount} is not 0..${MAX_PLAYERS}`);
  }
  if (!Number.isInteger(eventCount) || eventCount < 0 || eventCount > MAX_EVENTS_PER_SNAPSHOT) {
    throw new RangeError(`eventCount ${eventCount} is not 0..${MAX_EVENTS_PER_SNAPSHOT}`);
  }
  let size = SNAPSHOT_HEADER_BYTES + 3 + ownLength + playerCount * REMOTE_PLAYER_BYTES;
  for (let i = 0; i < eventCount; i++) {
    const bytes = eventBytes((s.events[i] as NetEvent).type);
    if (bytes === 0) throw new RangeError(`event ${i} has an unknown type`);
    size += bytes;
  }
  if (size > w.capacity) {
    throw new RangeError(`the snapshot needs ${size} bytes; the writer holds ${w.capacity}`);
  }

  const v = w.view;
  const b = w.bytes;
  v.setUint8(0, MsgType.SNAP);
  v.setUint32(1, s.tick >>> 0, true);
  v.setUint32(5, s.ack >>> 0, true);
  v.setUint8(9, clampUint(s.queue, 255));
  v.setUint8(10, (s.teleport ? SNAP_TELEPORT : 0) | (s.starved ? SNAP_STARVED : 0));
  v.setUint8(11, ownLength);
  let o = SNAPSHOT_HEADER_BYTES + 1;
  const own = s.own;
  for (let i = 0; i < ownLength; i++) b[o + i] = own[i] as number;
  o += ownLength;

  v.setUint8(o, playerCount);
  o += 1;
  let last = -1;
  for (let i = 0; i < playerCount; i++) {
    const p = s.players[i] as RemotePlayer;
    const slot = slotByte(p.slot, 'player slot');
    if (slot <= last) throw new RangeError('players must be in increasing slot order');
    last = slot;
    if (p.weapon !== 0 && p.weapon !== 1) {
      throw new RangeError(`player weapon ${p.weapon} is not 0 or 1`);
    }
    const x = posSteps(p.x, 24);
    const z = posSteps(p.z, 24);
    const attacks = clampUint(p.attacks, 3);
    v.setUint8(o, slot);
    v.setUint16(o + 1, x & 0xffff, true);
    v.setInt8(o + 3, x >> 16);
    v.setUint16(o + 4, z & 0xffff, true);
    v.setInt8(o + 6, z >> 16);
    v.setInt16(o + 7, posSteps(p.y, 16), true);
    v.setInt16(o + 9, yawSteps(p.yaw), true);
    v.setInt8(o + 11, remotePitchSteps(p.pitch));
    v.setUint8(
      o + 12,
      (p.crouch ? ST_CROUCH : 0) |
        (p.ads ? ST_ADS : 0) |
        (p.weapon === 1 ? ST_SIDEARM : 0) |
        (p.inPlay ? ST_IN_PLAY : 0) |
        (attacks << ST_ATTACKS_SHIFT) |
        (p.reloading ? ST_RELOADING : 0) |
        (p.protection ? ST_PROTECTION : 0),
    );
    o += REMOTE_PLAYER_BYTES;
  }

  v.setUint8(o, eventCount);
  o += 1;
  for (let i = 0; i < eventCount; i++) o = writeEvent(v, o, s.events[i] as NetEvent);
  return w.output(o);
}

function readEvent(v: DataView, o: number, e: NetEvent): number {
  const n = v.byteLength;
  if (n < o + 2) truncated('snapshot');
  const type = v.getUint8(o);
  const size = eventBytes(type);
  if (size === 0) invalid(`event type ${type} is unknown`);
  if (n < o + size) truncated('snapshot');
  const target = v.getUint8(o + 1);
  if (target >= MAX_PLAYERS) invalid('event target is not a slot');
  let actor = NO_SLOT;
  let flags = 0;
  if (type === EventType.HIT || type === EventType.ELIMINATION) {
    actor = v.getUint8(o + 2);
    flags = v.getUint8(o + 5);
    if (actor >= MAX_PLAYERS && actor !== NO_SLOT) invalid('event actor is not a slot');
  }
  e.type = type as EventType;
  e.target = target;
  e.actor = actor;
  e.damage = 0;
  e.dir = 0;
  e.head = false;
  e.lethal = false;
  e.cause = ElimCause.ATTACK;
  e.weapon = NO_WEAPON;
  e.ticks = 0;
  switch (type) {
    case EventType.HIT:
      if ((flags & ~(EV_HEAD | EV_LETHAL)) !== 0) invalid('hit event has unknown flags');
      e.damage = v.getUint8(o + 3);
      e.dir = v.getInt8(o + 4) * DIR_STEP;
      e.head = (flags & EV_HEAD) !== 0;
      e.lethal = (flags & EV_LETHAL) !== 0;
      break;
    case EventType.ELIMINATION: {
      const cause = v.getUint8(o + 3);
      const weapon = v.getUint8(o + 4);
      if (cause > ElimCause.OTHER) invalid(`elimination cause ${cause} is unknown`);
      if (weapon > 1 && weapon !== NO_WEAPON) invalid(`elimination weapon ${weapon} is unknown`);
      if ((flags & ~EV_HEAD) !== 0) invalid('elimination event has unknown flags');
      e.cause = cause as ElimCause;
      e.weapon = weapon;
      e.head = flags !== 0;
      break;
    }
    case EventType.ARENA_EDGE:
      e.ticks = v.getUint16(o + 2, true);
      break;
    default:
      break;
  }
  return o + size;
}

function readSnapshot(v: DataView, out: Snapshot): void {
  const n = v.byteLength;
  expectType(v, MsgType.SNAP, 'snapshot');
  if (n > MAX_SNAPSHOT_BYTES)
    throw new CodecError('length', `snapshot over ${MAX_SNAPSHOT_BYTES} B`);
  if (n < SNAPSHOT_HEADER_BYTES + 3) truncated('snapshot');
  const flags = v.getUint8(10);
  if ((flags & ~SNAP_FLAGS) !== 0) invalid('snapshot has unknown flags');
  out.tick = v.getUint32(1, true);
  out.ack = v.getUint32(5, true);
  out.queue = v.getUint8(9);
  out.teleport = (flags & SNAP_TELEPORT) !== 0;
  out.starved = (flags & SNAP_STARVED) !== 0;

  const ownLength = v.getUint8(SNAPSHOT_HEADER_BYTES);
  let o = SNAPSHOT_HEADER_BYTES + 1;
  if (n < o + ownLength + 2) truncated('snapshot');
  const own = out.own;
  for (let i = 0; i < ownLength; i++) own[i] = v.getUint8(o + i);
  out.ownLength = ownLength;
  o += ownLength;

  const playerCount = v.getUint8(o);
  o += 1;
  if (playerCount > MAX_PLAYERS) invalid(`player count ${playerCount} is over ${MAX_PLAYERS}`);
  if (n < o + playerCount * REMOTE_PLAYER_BYTES + 1) truncated('snapshot');
  let last = -1;
  for (let i = 0; i < playerCount; i++) {
    const slot = v.getUint8(o);
    if (slot >= MAX_PLAYERS || slot <= last) invalid('player slots must increase within 0..15');
    last = slot;
    const pitch = v.getInt8(o + 11);
    if (pitch === -128) invalid('player pitch is -128');
    const state = v.getUint8(o + 12);
    const p = out.players[i] as RemotePlayer;
    p.slot = slot;
    p.x = (v.getUint16(o + 1, true) | (v.getInt8(o + 3) << 16)) / POS_STEPS;
    p.z = (v.getUint16(o + 4, true) | (v.getInt8(o + 6) << 16)) / POS_STEPS;
    p.y = v.getInt16(o + 7, true) / POS_STEPS;
    p.yaw = v.getInt16(o + 9, true) * YAW_STEP;
    p.pitch = pitch * REMOTE_PITCH_STEP;
    p.crouch = (state & ST_CROUCH) !== 0;
    p.ads = (state & ST_ADS) !== 0;
    p.weapon = (state & ST_SIDEARM) !== 0 ? 1 : 0;
    p.inPlay = (state & ST_IN_PLAY) !== 0;
    p.attacks = (state >> ST_ATTACKS_SHIFT) & 3;
    p.reloading = (state & ST_RELOADING) !== 0;
    p.protection = (state & ST_PROTECTION) !== 0;
    o += REMOTE_PLAYER_BYTES;
  }
  out.playerCount = playerCount;

  const eventCount = v.getUint8(o);
  o += 1;
  if (eventCount > MAX_EVENTS_PER_SNAPSHOT) {
    invalid(`event count ${eventCount} is over ${MAX_EVENTS_PER_SNAPSHOT}`);
  }
  for (let i = 0; i < eventCount; i++) o = readEvent(v, o, out.events[i] as NetEvent);
  out.eventCount = eventCount;
  if (o !== n) trailing('snapshot');
}

/**
 * Decodes a snapshot into `out` (`createSnapshot()`) and returns it. On error `out` may be
 * partly overwritten: discard it.
 */
export function decodeSnapshot(src: BinaryInput, out: Snapshot): Snapshot {
  readSnapshot(toView(src), out);
  return out;
}

// ---------------------------------------------------------------------------------------------
// Frames

/**
 * Decodes any binary frame a client may send (command message or ping) into `out` and returns
 * its type. Anything else, including frames over `MAX_CLIENT_BINARY_BYTES`, throws `CodecError`.
 */
export function decodeClientFrame(src: BinaryInput, out: ClientFrame): number {
  const v = toView(src);
  if (v.byteLength < 1) truncated('frame');
  if (v.byteLength > MAX_CLIENT_BINARY_BYTES) {
    throw new CodecError('length', `binary frame over ${MAX_CLIENT_BINARY_BYTES} B`);
  }
  const type = v.getUint8(0);
  if (type === MsgType.CMD) {
    out.commandCount = readCommands(v, out.commands);
  } else if (type === MsgType.PING) {
    out.clientTime = readPing(v);
  } else {
    throw new CodecError('type', `message type ${type} is not a client message`);
  }
  out.type = type;
  return type;
}

/**
 * Decodes any binary frame the server may send (snapshot or pong) into `out` and returns its
 * type. To decode snapshots into pooled objects instead, switch on `messageType` and call
 * `decodeSnapshot`/`decodePong` directly.
 */
export function decodeServerFrame(src: BinaryInput, out: ServerFrame): number {
  const v = toView(src);
  if (v.byteLength < 1) truncated('frame');
  const type = v.getUint8(0);
  if (type === MsgType.SNAP) {
    readSnapshot(v, out.snapshot);
  } else if (type === MsgType.PONG) {
    readPong(v, out.pong);
  } else {
    throw new CodecError('type', `message type ${type} is not a server message`);
  }
  out.type = type;
  return type;
}

// ---------------------------------------------------------------------------------------------
// Per-entity codecs & delta-encoded full-room snapshots (V-NET-032)

const DELTA_HAS_BASELINE = 4;
const DELTA_OWN_DIFF = 8;
const DELTA_SNAP_FLAGS = SNAP_TELEPORT | SNAP_STARVED | DELTA_HAS_BASELINE | DELTA_OWN_DIFF;

const VEH_HEADLIGHTS = 1;
const VEH_BOOSTING = 2;
const VEH_HORN = 4;
const VEH_DESTROYED = 8;

const NPC_ALERTED = 16;
const NPC_ATTACKING = 32;
const NPC_CROUCHING = 64;
const NPC_INVULNERABLE = 128;

const ENTITY_UNCHANGED = 0;
const ENTITY_COMPACT = 1;
const ENTITY_FULL = 2;

const POS24_MAX = 2 ** 23 - 1;
const POS24_MIN = -(2 ** 23);
const POS16_MAX = 32_767;
const POS16_MIN = -32_768;

// Reusable scratch index maps (module-internal, single-threaded JS, zero steady-state allocations).
const BASE_PLAYER_IDX = new Int8Array(MAX_PLAYERS);
const BASE_VEHICLE_IDX = new Int8Array(MAX_VEHICLES);
const BASE_NPC_IDX = new Int8Array(MAX_NPCS);
const MODE_SCRATCH = new Uint8Array(MAX_NPCS);

function vehicleSpeedSteps(speed: number): number {
  const clamped = Math.min(Math.max(speed, -VEHICLE_MAX_SPEED), VEHICLE_MAX_SPEED);
  return Math.round(clamped / VEHICLE_SPEED_STEP) | 0;
}

function packPlayerStateByte(p: RemotePlayer): number {
  if (p.weapon !== 0 && p.weapon !== 1) {
    throw new RangeError(`player weapon ${p.weapon} is not 0 or 1`);
  }
  const attacks = clampUint(p.attacks, 3);
  return (
    (p.crouch ? ST_CROUCH : 0) |
    (p.ads ? ST_ADS : 0) |
    (p.weapon === 1 ? ST_SIDEARM : 0) |
    (p.inPlay ? ST_IN_PLAY : 0) |
    (attacks << ST_ATTACKS_SHIFT) |
    (p.reloading ? ST_RELOADING : 0) |
    (p.protection ? ST_PROTECTION : 0)
  );
}

function unpackPlayerStateByte(state: number, p: RemotePlayer): void {
  p.crouch = (state & ST_CROUCH) !== 0;
  p.ads = (state & ST_ADS) !== 0;
  p.weapon = (state & ST_SIDEARM) !== 0 ? 1 : 0;
  p.inPlay = (state & ST_IN_PLAY) !== 0;
  p.attacks = (state >> ST_ATTACKS_SHIFT) & 3;
  p.reloading = (state & ST_RELOADING) !== 0;
  p.protection = (state & ST_PROTECTION) !== 0;
}

function packVehicleKindFlags(veh: VehicleSnap): number {
  if (!Number.isInteger(veh.kind) || veh.kind < 0 || veh.kind > MAX_VEHICLE_KIND) {
    throw new RangeError(`vehicle kind ${veh.kind} is not 0..${MAX_VEHICLE_KIND}`);
  }
  const flags =
    (veh.headlights ? VEH_HEADLIGHTS : 0) |
    (veh.boosting ? VEH_BOOSTING : 0) |
    (veh.horn ? VEH_HORN : 0) |
    (veh.destroyed ? VEH_DESTROYED : 0);
  return (veh.kind & 0x0f) | (flags << 4);
}

function unpackVehicleKindFlags(byte: number, out: VehicleSnap): void {
  out.kind = byte & 0x0f;
  const flags = byte >>> 4;
  out.headlights = (flags & VEH_HEADLIGHTS) !== 0;
  out.boosting = (flags & VEH_BOOSTING) !== 0;
  out.horn = (flags & VEH_HORN) !== 0;
  out.destroyed = (flags & VEH_DESTROYED) !== 0;
}

function packNpcAnimFlags(npc: NpcSnap): number {
  if (!Number.isInteger(npc.kind) || npc.kind < 0 || npc.kind > MAX_NPC_KIND) {
    throw new RangeError(`npc kind ${npc.kind} is not 0..${MAX_NPC_KIND}`);
  }
  const anim = clampUint(npc.anim, 15);
  return (
    anim |
    (npc.alerted ? NPC_ALERTED : 0) |
    (npc.attacking ? NPC_ATTACKING : 0) |
    (npc.crouching ? NPC_CROUCHING : 0) |
    (npc.invulnerable ? NPC_INVULNERABLE : 0)
  );
}

function unpackNpcAnimFlags(byte: number, out: NpcSnap): void {
  out.anim = byte & 0x0f;
  out.alerted = (byte & NPC_ALERTED) !== 0;
  out.attacking = (byte & NPC_ATTACKING) !== 0;
  out.crouching = (byte & NPC_CROUCHING) !== 0;
  out.invulnerable = (byte & NPC_INVULNERABLE) !== 0;
}

function copyPlayer(dst: RemotePlayer, src: RemotePlayer): void {
  dst.slot = src.slot;
  dst.x = src.x;
  dst.y = src.y;
  dst.z = src.z;
  dst.yaw = src.yaw;
  dst.pitch = src.pitch;
  dst.crouch = src.crouch;
  dst.ads = src.ads;
  dst.weapon = src.weapon;
  dst.inPlay = src.inPlay;
  dst.attacks = src.attacks;
  dst.reloading = src.reloading;
  dst.protection = src.protection;
}

function copyVehicle(dst: VehicleSnap, src: VehicleSnap): void {
  dst.id = src.id;
  dst.kind = src.kind;
  dst.x = src.x;
  dst.y = src.y;
  dst.z = src.z;
  dst.yaw = src.yaw;
  dst.speed = src.speed;
  dst.steer = src.steer;
  dst.seatMask = src.seatMask;
  dst.health = src.health;
  dst.headlights = src.headlights;
  dst.boosting = src.boosting;
  dst.horn = src.horn;
  dst.destroyed = src.destroyed;
}

function copyNpc(dst: NpcSnap, src: NpcSnap): void {
  dst.id = src.id;
  dst.kind = src.kind;
  dst.x = src.x;
  dst.y = src.y;
  dst.z = src.z;
  dst.yaw = src.yaw;
  dst.health = src.health;
  dst.anim = src.anim;
  dst.alerted = src.alerted;
  dst.attacking = src.attacking;
  dst.crouching = src.crouching;
  dst.invulnerable = src.invulnerable;
}

function copyEvent(dst: NetEvent, src: NetEvent): void {
  dst.type = src.type;
  dst.target = src.target;
  dst.actor = src.actor;
  dst.damage = src.damage;
  dst.dir = src.dir;
  dst.head = src.head;
  dst.lethal = src.lethal;
  dst.cause = src.cause;
  dst.weapon = src.weapon;
  dst.ticks = src.ticks;
}

/** Copies `src` into `dst` in place (quantising continuous entity fields to wire precision) with zero allocation. */
export function copyDeltaSnapshot(dst: DeltaSnapshot, src: DeltaSnapshot): DeltaSnapshot {
  dst.tick = src.tick >>> 0;
  dst.ack = src.ack >>> 0;
  dst.queue = clampUint(src.queue, 255);
  dst.teleport = src.teleport;
  dst.starved = src.starved;
  dst.ownLength = src.ownLength;
  for (let i = 0; i < src.ownLength; i++) dst.own[i] = src.own[i] as number;
  dst.playerCount = src.playerCount;
  for (let i = 0; i < src.playerCount; i++) {
    copyPlayer(dst.players[i] as RemotePlayer, src.players[i] as RemotePlayer);
    quantizeRemotePlayer(dst.players[i] as RemotePlayer);
  }
  dst.vehicleCount = src.vehicleCount;
  for (let i = 0; i < src.vehicleCount; i++) {
    copyVehicle(dst.vehicles[i] as VehicleSnap, src.vehicles[i] as VehicleSnap);
    quantizeVehicleSnap(dst.vehicles[i] as VehicleSnap);
  }
  dst.npcCount = src.npcCount;
  for (let i = 0; i < src.npcCount; i++) {
    copyNpc(dst.npcs[i] as NpcSnap, src.npcs[i] as NpcSnap);
    quantizeNpcSnap(dst.npcs[i] as NpcSnap);
  }
  dst.eventCount = src.eventCount;
  for (let i = 0; i < src.eventCount; i++) {
    copyEvent(dst.events[i] as NetEvent, src.events[i] as NetEvent);
  }
  return dst;
}

/** Rounds a `RemotePlayer` in place to exact wire precision (`13 B`). */
export function quantizeRemotePlayer<T extends RemotePlayer>(p: T): T {
  slotByte(p.slot, 'player slot');
  if (p.weapon !== 0 && p.weapon !== 1) {
    throw new RangeError(`player weapon ${p.weapon} is not 0 or 1`);
  }
  p.x = posSteps(p.x, 24) / POS_STEPS;
  p.z = posSteps(p.z, 24) / POS_STEPS;
  p.y = posSteps(p.y, 16) / POS_STEPS;
  p.yaw = yawSteps(p.yaw) * YAW_STEP;
  p.pitch = remotePitchSteps(p.pitch) * REMOTE_PITCH_STEP;
  p.attacks = clampUint(p.attacks, 3);
  return p;
}

/** Rounds a `VehicleSnap` in place to exact wire precision (`16 B`). */
export function quantizeVehicleSnap<T extends VehicleSnap>(veh: T): T {
  if (!Number.isInteger(veh.id) || veh.id < 0 || veh.id >= MAX_VEHICLES) {
    throw new RangeError(`vehicle id ${veh.id} is not 0..${MAX_VEHICLES - 1}`);
  }
  if (!Number.isInteger(veh.kind) || veh.kind < 0 || veh.kind > MAX_VEHICLE_KIND) {
    throw new RangeError(`vehicle kind ${veh.kind} is not 0..${MAX_VEHICLE_KIND}`);
  }
  veh.x = posSteps(veh.x, 24) / POS_STEPS;
  veh.z = posSteps(veh.z, 24) / POS_STEPS;
  veh.y = posSteps(veh.y, 16) / POS_STEPS;
  veh.yaw = yawSteps(veh.yaw) * YAW_STEP;
  veh.speed = vehicleSpeedSteps(veh.speed) * VEHICLE_SPEED_STEP;
  veh.steer = moveSteps(veh.steer) / MOVE_STEPS;
  veh.seatMask = clampUint(veh.seatMask, 255);
  veh.health = clampUint(veh.health, 255);
  return veh;
}

/** Rounds an `NpcSnap` in place to exact wire precision (`14 B`). */
export function quantizeNpcSnap<T extends NpcSnap>(npc: T): T {
  if (!Number.isInteger(npc.id) || npc.id < 0 || npc.id >= MAX_NPCS) {
    throw new RangeError(`npc id ${npc.id} is not 0..${MAX_NPCS - 1}`);
  }
  if (!Number.isInteger(npc.kind) || npc.kind < 0 || npc.kind > MAX_NPC_KIND) {
    throw new RangeError(`npc kind ${npc.kind} is not 0..${MAX_NPC_KIND}`);
  }
  npc.x = posSteps(npc.x, 24) / POS_STEPS;
  npc.z = posSteps(npc.z, 24) / POS_STEPS;
  npc.y = posSteps(npc.y, 16) / POS_STEPS;
  npc.yaw = yawSteps(npc.yaw) * YAW_STEP;
  npc.health = clampUint(npc.health, 255);
  npc.anim = clampUint(npc.anim, 15);
  return npc;
}

function writePlayerBody(v: DataView, o: number, p: RemotePlayer): number {
  const x = posSteps(p.x, 24);
  const z = posSteps(p.z, 24);
  v.setUint16(o, x & 0xffff, true);
  v.setInt8(o + 2, x >> 16);
  v.setUint16(o + 3, z & 0xffff, true);
  v.setInt8(o + 5, z >> 16);
  v.setInt16(o + 6, posSteps(p.y, 16), true);
  v.setInt16(o + 8, yawSteps(p.yaw), true);
  v.setInt8(o + 10, remotePitchSteps(p.pitch));
  v.setUint8(o + 11, packPlayerStateByte(p));
  return o + 12;
}

function readPlayerBody(v: DataView, o: number, slot: number, out: RemotePlayer): number {
  if (v.byteLength < o + 12) truncated('player record');
  const pitch = v.getInt8(o + 10);
  if (pitch === -128) invalid('player pitch is -128');
  out.slot = slot;
  out.x = (v.getUint16(o, true) | (v.getInt8(o + 2) << 16)) / POS_STEPS;
  out.z = (v.getUint16(o + 3, true) | (v.getInt8(o + 5) << 16)) / POS_STEPS;
  out.y = v.getInt16(o + 6, true) / POS_STEPS;
  out.yaw = v.getInt16(o + 8, true) * YAW_STEP;
  out.pitch = pitch * REMOTE_PITCH_STEP;
  unpackPlayerStateByte(v.getUint8(o + 11), out);
  return o + 12;
}

function writeVehicleBody(v: DataView, o: number, veh: VehicleSnap): number {
  const x = posSteps(veh.x, 24);
  const z = posSteps(veh.z, 24);
  v.setUint8(o, packVehicleKindFlags(veh));
  v.setUint16(o + 1, x & 0xffff, true);
  v.setInt8(o + 3, x >> 16);
  v.setUint16(o + 4, z & 0xffff, true);
  v.setInt8(o + 6, z >> 16);
  v.setInt16(o + 7, posSteps(veh.y, 16), true);
  v.setInt16(o + 9, yawSteps(veh.yaw), true);
  v.setInt8(o + 11, vehicleSpeedSteps(veh.speed));
  v.setInt8(o + 12, moveSteps(veh.steer));
  v.setUint8(o + 13, clampUint(veh.seatMask, 255));
  v.setUint8(o + 14, clampUint(veh.health, 255));
  return o + 15;
}

function readVehicleBody(v: DataView, o: number, id: number, out: VehicleSnap): number {
  if (v.byteLength < o + 15) truncated('vehicle record');
  const speed = v.getInt8(o + 11);
  const steer = v.getInt8(o + 12);
  if (speed === -128) invalid('vehicle speed is -128');
  if (steer === -128) invalid('vehicle steer is -128');
  out.id = id;
  unpackVehicleKindFlags(v.getUint8(o), out);
  out.x = (v.getUint16(o + 1, true) | (v.getInt8(o + 3) << 16)) / POS_STEPS;
  out.z = (v.getUint16(o + 4, true) | (v.getInt8(o + 6) << 16)) / POS_STEPS;
  out.y = v.getInt16(o + 7, true) / POS_STEPS;
  out.yaw = v.getInt16(o + 9, true) * YAW_STEP;
  out.speed = speed * VEHICLE_SPEED_STEP;
  out.steer = steer / MOVE_STEPS;
  out.seatMask = v.getUint8(o + 13);
  out.health = v.getUint8(o + 14);
  return o + 15;
}

function writeNpcBody(v: DataView, o: number, npc: NpcSnap): number {
  const animFlags = packNpcAnimFlags(npc);
  const x = posSteps(npc.x, 24);
  const z = posSteps(npc.z, 24);
  v.setUint8(o, npc.kind);
  v.setUint16(o + 1, x & 0xffff, true);
  v.setInt8(o + 3, x >> 16);
  v.setUint16(o + 4, z & 0xffff, true);
  v.setInt8(o + 6, z >> 16);
  v.setInt16(o + 7, posSteps(npc.y, 16), true);
  v.setInt16(o + 9, yawSteps(npc.yaw), true);
  v.setUint8(o + 11, clampUint(npc.health, 255));
  v.setUint8(o + 12, animFlags);
  return o + 13;
}

function readNpcBody(v: DataView, o: number, id: number, out: NpcSnap): number {
  if (v.byteLength < o + 13) truncated('npc record');
  const kind = v.getUint8(o);
  if (kind > MAX_NPC_KIND) invalid(`npc kind ${kind} is over ${MAX_NPC_KIND}`);
  out.id = id;
  out.kind = kind;
  out.x = (v.getUint16(o + 1, true) | (v.getInt8(o + 3) << 16)) / POS_STEPS;
  out.z = (v.getUint16(o + 4, true) | (v.getInt8(o + 6) << 16)) / POS_STEPS;
  out.y = v.getInt16(o + 7, true) / POS_STEPS;
  out.yaw = v.getInt16(o + 9, true) * YAW_STEP;
  out.health = v.getUint8(o + 11);
  unpackNpcAnimFlags(v.getUint8(o + 12), out);
  return o + 13;
}

/** Encodes one standalone `RemotePlayer` record (`13 B`). */
export function encodeRemotePlayer(w: Writer, p: RemotePlayer): Uint8Array<ArrayBuffer> {
  const slot = slotByte(p.slot, 'player slot');
  w.view.setUint8(0, slot);
  writePlayerBody(w.view, 1, p);
  return w.output(PLAYER_SNAP_BYTES);
}

/** Decodes one standalone `RemotePlayer` record (`13 B`). */
export function decodeRemotePlayer(src: BinaryInput, out: RemotePlayer): RemotePlayer {
  const v = toView(src);
  expectLength(v, PLAYER_SNAP_BYTES, 'player record');
  const slot = v.getUint8(0);
  if (slot >= MAX_PLAYERS) invalid(`player slot ${slot} is over ${MAX_PLAYERS - 1}`);
  readPlayerBody(v, 1, slot, out);
  return out;
}

/** Encodes one standalone `VehicleSnap` record (`16 B`). */
export function encodeVehicleSnap(w: Writer, veh: VehicleSnap): Uint8Array<ArrayBuffer> {
  if (!Number.isInteger(veh.id) || veh.id < 0 || veh.id >= MAX_VEHICLES) {
    throw new RangeError(`vehicle id ${veh.id} is not 0..${MAX_VEHICLES - 1}`);
  }
  w.view.setUint8(0, veh.id);
  writeVehicleBody(w.view, 1, veh);
  return w.output(VEHICLE_SNAP_BYTES);
}

/** Decodes one standalone `VehicleSnap` record (`16 B`). */
export function decodeVehicleSnap(src: BinaryInput, out: VehicleSnap): VehicleSnap {
  const v = toView(src);
  expectLength(v, VEHICLE_SNAP_BYTES, 'vehicle record');
  const id = v.getUint8(0);
  if (id >= MAX_VEHICLES) invalid(`vehicle id ${id} is over ${MAX_VEHICLES - 1}`);
  readVehicleBody(v, 1, id, out);
  return out;
}

/** Encodes one standalone `NpcSnap` record (`14 B`, `<= 16 B`). */
export function encodeNpcSnap(w: Writer, npc: NpcSnap): Uint8Array<ArrayBuffer> {
  if (!Number.isInteger(npc.id) || npc.id < 0 || npc.id >= MAX_NPCS) {
    throw new RangeError(`npc id ${npc.id} is not 0..${MAX_NPCS - 1}`);
  }
  w.view.setUint8(0, npc.id);
  writeNpcBody(w.view, 1, npc);
  return w.output(NPC_SNAP_BYTES);
}

/** Decodes one standalone `NpcSnap` record (`14 B`, `<= 16 B`). */
export function decodeNpcSnap(src: BinaryInput, out: NpcSnap): NpcSnap {
  const v = toView(src);
  expectLength(v, NPC_SNAP_BYTES, 'npc record');
  const id = v.getUint8(0);
  if (id >= MAX_NPCS) invalid(`npc id ${id} is over ${MAX_NPCS - 1}`);
  readNpcBody(v, 1, id, out);
  return out;
}

function writePackedModes(b: Uint8Array, o: number, count: number): number {
  const bytes = (count + 3) >> 2;
  for (let i = 0; i < bytes; i++) b[o + i] = 0;
  for (let i = 0; i < count; i++) {
    const byteIdx = o + (i >> 2);
    const shift = (i & 3) << 1;
    b[byteIdx] = ((b[byteIdx] as number) | ((MODE_SCRATCH[i] as number) << shift)) & 0xff;
  }
  return o + bytes;
}

function readPackedModes(v: DataView, o: number, count: number, what: string): number {
  const bytes = (count + 3) >> 2;
  if (v.byteLength < o + bytes) truncated(what);
  for (let i = 0; i < count; i++) {
    const byte = v.getUint8(o + (i >> 2));
    const mode = (byte >>> ((i & 3) << 1)) & 3;
    if (mode === 3) invalid(`${what} mode 3 is reserved`);
    MODE_SCRATCH[i] = mode;
  }
  const rem = count & 3;
  if (rem !== 0) {
    const lastByte = v.getUint8(o + bytes - 1);
    const padMask = 0xff << (rem << 1);
    if ((lastByte & padMask) !== 0) invalid(`${what} mode padding bits are non-zero`);
  }
  return o + bytes;
}

function ensureCapacity(w: Writer, needed: number): void {
  if (needed > w.capacity) {
    throw new RangeError(`delta snapshot needs ${needed} bytes; writer holds ${w.capacity}`);
  }
}

/**
 * Encodes a full-room `DeltaSnapshot` relative to an optional acknowledged `baseline` (`V-NET-032`).
 * Pass `null` (or omit `baseline`) for a self-contained keyframe. Zero steady-state allocations.
 */
export function encodeDeltaSnapshot(
  w: Writer,
  s: DeltaSnapshot,
  baseline: DeltaSnapshot | null = null,
): Uint8Array<ArrayBuffer> {
  const ownLength = s.ownLength;
  const playerCount = s.playerCount;
  const vehicleCount = s.vehicleCount;
  const npcCount = s.npcCount;
  const eventCount = s.eventCount;

  if (!Number.isInteger(ownLength) || ownLength < 0 || ownLength > OWN_PLAYER_MAX_BYTES) {
    throw new RangeError(`ownLength ${ownLength} is not 0..${OWN_PLAYER_MAX_BYTES}`);
  }
  if (!Number.isInteger(playerCount) || playerCount < 0 || playerCount > MAX_PLAYERS) {
    throw new RangeError(`playerCount ${playerCount} is not 0..${MAX_PLAYERS}`);
  }
  if (!Number.isInteger(vehicleCount) || vehicleCount < 0 || vehicleCount > MAX_VEHICLES) {
    throw new RangeError(`vehicleCount ${vehicleCount} is not 0..${MAX_VEHICLES}`);
  }
  if (!Number.isInteger(npcCount) || npcCount < 0 || npcCount > MAX_NPCS) {
    throw new RangeError(`npcCount ${npcCount} is not 0..${MAX_NPCS}`);
  }
  if (!Number.isInteger(eventCount) || eventCount < 0 || eventCount > MAX_EVENTS_PER_SNAPSHOT) {
    throw new RangeError(`eventCount ${eventCount} is not 0..${MAX_EVENTS_PER_SNAPSHOT}`);
  }

  // Validate increasing entity IDs & build presence masks up front before touching Writer.
  let playerMask = 0;
  let lastSlot = -1;
  for (let i = 0; i < playerCount; i++) {
    const p = s.players[i] as RemotePlayer;
    const slot = slotByte(p.slot, 'player slot');
    if (slot <= lastSlot) throw new RangeError('players must be in increasing slot order');
    lastSlot = slot;
    packPlayerStateByte(p);
    playerMask |= 1 << slot;
  }

  let vehicleMask = 0;
  let lastVeh = -1;
  for (let i = 0; i < vehicleCount; i++) {
    const veh = s.vehicles[i] as VehicleSnap;
    if (!Number.isInteger(veh.id) || veh.id < 0 || veh.id >= MAX_VEHICLES) {
      throw new RangeError(`vehicle id ${veh.id} is not 0..${MAX_VEHICLES - 1}`);
    }
    if (veh.id <= lastVeh) throw new RangeError('vehicles must be in increasing id order');
    lastVeh = veh.id;
    packVehicleKindFlags(veh);
    vehicleMask |= 1 << veh.id;
  }

  let npcMaskLo = 0;
  let npcMaskHi = 0;
  let lastNpc = -1;
  for (let i = 0; i < npcCount; i++) {
    const npc = s.npcs[i] as NpcSnap;
    if (!Number.isInteger(npc.id) || npc.id < 0 || npc.id >= MAX_NPCS) {
      throw new RangeError(`npc id ${npc.id} is not 0..${MAX_NPCS - 1}`);
    }
    if (npc.id <= lastNpc) throw new RangeError('npcs must be in increasing id order');
    lastNpc = npc.id;
    packNpcAnimFlags(npc);
    if (npc.id < 32) npcMaskLo = (npcMaskLo | (1 << npc.id)) >>> 0;
    else npcMaskHi = (npcMaskHi | (1 << (npc.id - 32))) >>> 0;
  }

  let eventsBytesTotal = 0;
  for (let i = 0; i < eventCount; i++) {
    const eb = eventBytes((s.events[i] as NetEvent).type);
    if (eb === 0) throw new RangeError(`event ${i} has an unknown type`);
    eventsBytesTotal += eb;
  }

  // Worst-case upper bound check on Writer capacity before writing.
  const worstCase =
    DELTA_SNAPSHOT_HEADER_BYTES +
    1 +
    ownLength +
    2 +
    4 +
    playerCount * 12 +
    3 +
    6 +
    vehicleCount * 15 +
    8 +
    16 +
    npcCount * 13 +
    1 +
    eventsBytesTotal;
  ensureCapacity(w, worstCase);

  const v = w.view;
  const b = w.bytes;
  let flags = (s.teleport ? SNAP_TELEPORT : 0) | (s.starved ? SNAP_STARVED : 0);
  if (baseline !== null) flags |= DELTA_HAS_BASELINE;

  v.setUint8(0, DELTA_SNAP_MSG_TYPE);
  v.setUint32(1, s.tick >>> 0, true);
  v.setUint32(5, baseline !== null ? baseline.tick >>> 0 : 0, true);
  v.setUint32(9, s.ack >>> 0, true);
  v.setUint8(13, clampUint(s.queue, 255));
  v.setUint8(15, ownLength);
  let o = 16;

  // 1. Own player state (raw or 4-byte word diff against baseline.own when smaller).
  let usedOwnDiff = false;
  if (baseline !== null && ownLength > 0 && baseline.ownLength === ownLength) {
    const chunks = (ownLength + 3) >> 2;
    const maskBytes = (chunks + 7) >> 3;
    let diffPayload = 0;
    for (let c = 0; c < chunks; c++) {
      const start = c << 2;
      const end = Math.min(ownLength, start + 4);
      let same = true;
      for (let k = start; k < end; k++) {
        if (s.own[k] !== baseline.own[k]) {
          same = false;
          break;
        }
      }
      if (!same) diffPayload += end - start;
    }
    if (maskBytes + diffPayload < ownLength) {
      usedOwnDiff = true;
      flags |= DELTA_OWN_DIFF;
      for (let m = 0; m < maskBytes; m++) b[o + m] = 0;
      let p = o + maskBytes;
      for (let c = 0; c < chunks; c++) {
        const start = c << 2;
        const end = Math.min(ownLength, start + 4);
        let same = true;
        for (let k = start; k < end; k++) {
          if (s.own[k] !== baseline.own[k]) {
            same = false;
            break;
          }
        }
        if (!same) {
          const mb = o + (c >> 3);
          b[mb] = ((b[mb] as number) | (1 << (c & 7))) & 0xff;
          for (let k = start; k < end; k++) b[p++] = s.own[k] as number;
        }
      }
      o = p;
    }
  }
  if (!usedOwnDiff) {
    for (let i = 0; i < ownLength; i++) b[o + i] = s.own[i] as number;
    o += ownLength;
  }
  v.setUint8(14, flags);

  // 2. Players section.
  v.setUint16(o, playerMask, true);
  o += 2;
  if (baseline === null) {
    for (let i = 0; i < playerCount; i++) {
      o = writePlayerBody(v, o, s.players[i] as RemotePlayer);
    }
  } else if (playerCount > 0) {
    BASE_PLAYER_IDX.fill(-1);
    for (let i = 0; i < baseline.playerCount; i++) {
      const bp = baseline.players[i] as RemotePlayer;
      if (bp.slot >= 0 && bp.slot < MAX_PLAYERS) BASE_PLAYER_IDX[bp.slot] = i;
    }
    const modeOffset = o;
    o += (playerCount + 3) >> 2;
    for (let i = 0; i < playerCount; i++) {
      const p = s.players[i] as RemotePlayer;
      const bIdx = BASE_PLAYER_IDX[p.slot] as number;
      if (bIdx < 0) {
        MODE_SCRATCH[i] = ENTITY_FULL;
        o = writePlayerBody(v, o, p);
        continue;
      }
      const bp = baseline.players[bIdx] as RemotePlayer;
      const qx = posSteps(p.x, 24);
      const qz = posSteps(p.z, 24);
      const qy = posSteps(p.y, 16);
      const qyaw = yawSteps(p.yaw);
      const qpitch = remotePitchSteps(p.pitch);
      const qstate = packPlayerStateByte(p);

      const bx = posSteps(bp.x, 24);
      const bz = posSteps(bp.z, 24);
      const by = posSteps(bp.y, 16);
      const byaw = yawSteps(bp.yaw);
      const bpitch = remotePitchSteps(bp.pitch);
      const bstate = packPlayerStateByte(bp);

      if (
        qx === bx &&
        qz === bz &&
        qy === by &&
        qyaw === byaw &&
        qpitch === bpitch &&
        qstate === bstate
      ) {
        MODE_SCRATCH[i] = ENTITY_UNCHANGED;
        continue;
      }
      const dx = qx - bx;
      const dz = qz - bz;
      const dy = qy - by;
      if (dx >= -127 && dx <= 127 && dz >= -127 && dz <= 127 && dy >= -127 && dy <= 127) {
        MODE_SCRATCH[i] = ENTITY_COMPACT;
        v.setInt8(o, dx);
        v.setInt8(o + 1, dz);
        v.setInt8(o + 2, dy);
        v.setInt16(o + 3, qyaw, true);
        v.setInt8(o + 5, qpitch);
        v.setUint8(o + 6, qstate);
        o += 7;
      } else {
        MODE_SCRATCH[i] = ENTITY_FULL;
        o = writePlayerBody(v, o, p);
      }
    }
    writePackedModes(b, modeOffset, playerCount);
  }

  // 3. Vehicles section.
  v.setUint16(o, vehicleMask & 0xffff, true);
  v.setUint8(o + 2, (vehicleMask >>> 16) & 0xff);
  o += 3;
  if (baseline === null) {
    for (let i = 0; i < vehicleCount; i++) {
      o = writeVehicleBody(v, o, s.vehicles[i] as VehicleSnap);
    }
  } else if (vehicleCount > 0) {
    BASE_VEHICLE_IDX.fill(-1);
    for (let i = 0; i < baseline.vehicleCount; i++) {
      const bv = baseline.vehicles[i] as VehicleSnap;
      if (bv.id >= 0 && bv.id < MAX_VEHICLES) BASE_VEHICLE_IDX[bv.id] = i;
    }
    const modeOffset = o;
    o += (vehicleCount + 3) >> 2;
    for (let i = 0; i < vehicleCount; i++) {
      const veh = s.vehicles[i] as VehicleSnap;
      const bIdx = BASE_VEHICLE_IDX[veh.id] as number;
      if (bIdx < 0) {
        MODE_SCRATCH[i] = ENTITY_FULL;
        o = writeVehicleBody(v, o, veh);
        continue;
      }
      const bv = baseline.vehicles[bIdx] as VehicleSnap;
      const qkf = packVehicleKindFlags(veh);
      const qx = posSteps(veh.x, 24);
      const qz = posSteps(veh.z, 24);
      const qy = posSteps(veh.y, 16);
      const qyaw = yawSteps(veh.yaw);
      const qspeed = vehicleSpeedSteps(veh.speed);
      const qsteer = moveSteps(veh.steer);
      const qseat = clampUint(veh.seatMask, 255);
      const qhp = clampUint(veh.health, 255);

      const bkf = packVehicleKindFlags(bv);
      const bx = posSteps(bv.x, 24);
      const bz = posSteps(bv.z, 24);
      const by = posSteps(bv.y, 16);
      const byaw = yawSteps(bv.yaw);
      const bspeed = vehicleSpeedSteps(bv.speed);
      const bsteer = moveSteps(bv.steer);
      const bseat = clampUint(bv.seatMask, 255);
      const bhp = clampUint(bv.health, 255);

      if (
        qkf === bkf &&
        qx === bx &&
        qz === bz &&
        qy === by &&
        qyaw === byaw &&
        qspeed === bspeed &&
        qsteer === bsteer &&
        qseat === bseat &&
        qhp === bhp
      ) {
        MODE_SCRATCH[i] = ENTITY_UNCHANGED;
        continue;
      }
      const dx = qx - bx;
      const dz = qz - bz;
      const dy = qy - by;
      if (
        qkf === bkf &&
        qseat === bseat &&
        qhp === bhp &&
        dx >= -32_767 &&
        dx <= 32_767 &&
        dz >= -32_767 &&
        dz <= 32_767 &&
        dy >= -127 &&
        dy <= 127
      ) {
        MODE_SCRATCH[i] = ENTITY_COMPACT;
        v.setInt16(o, dx, true);
        v.setInt16(o + 2, dz, true);
        v.setInt8(o + 4, dy);
        v.setInt16(o + 5, qyaw, true);
        v.setInt8(o + 7, qspeed);
        v.setInt8(o + 8, qsteer);
        o += 9;
      } else {
        MODE_SCRATCH[i] = ENTITY_FULL;
        o = writeVehicleBody(v, o, veh);
      }
    }
    writePackedModes(b, modeOffset, vehicleCount);
  }

  // 4. NPCs section.
  v.setUint32(o, npcMaskLo, true);
  v.setUint32(o + 4, npcMaskHi, true);
  o += 8;
  if (baseline === null) {
    for (let i = 0; i < npcCount; i++) {
      o = writeNpcBody(v, o, s.npcs[i] as NpcSnap);
    }
  } else if (npcCount > 0) {
    BASE_NPC_IDX.fill(-1);
    for (let i = 0; i < baseline.npcCount; i++) {
      const bn = baseline.npcs[i] as NpcSnap;
      if (bn.id >= 0 && bn.id < MAX_NPCS) BASE_NPC_IDX[bn.id] = i;
    }
    const modeOffset = o;
    o += (npcCount + 3) >> 2;
    for (let i = 0; i < npcCount; i++) {
      const npc = s.npcs[i] as NpcSnap;
      const bIdx = BASE_NPC_IDX[npc.id] as number;
      if (bIdx < 0) {
        MODE_SCRATCH[i] = ENTITY_FULL;
        o = writeNpcBody(v, o, npc);
        continue;
      }
      const bn = baseline.npcs[bIdx] as NpcSnap;
      const qaf = packNpcAnimFlags(npc);
      const qx = posSteps(npc.x, 24);
      const qz = posSteps(npc.z, 24);
      const qy = posSteps(npc.y, 16);
      const qyaw = yawSteps(npc.yaw);
      const qhp = clampUint(npc.health, 255);

      const baf = packNpcAnimFlags(bn);
      const bx = posSteps(bn.x, 24);
      const bz = posSteps(bn.z, 24);
      const by = posSteps(bn.y, 16);
      const byaw = yawSteps(bn.yaw);
      const bhp = clampUint(bn.health, 255);

      if (
        npc.kind === bn.kind &&
        qx === bx &&
        qz === bz &&
        qy === by &&
        qyaw === byaw &&
        qhp === bhp &&
        qaf === baf
      ) {
        MODE_SCRATCH[i] = ENTITY_UNCHANGED;
        continue;
      }
      const dx = qx - bx;
      const dz = qz - bz;
      const dy = qy - by;
      if (
        npc.kind === bn.kind &&
        qhp === bhp &&
        dx >= -127 &&
        dx <= 127 &&
        dz >= -127 &&
        dz <= 127 &&
        dy >= -127 &&
        dy <= 127
      ) {
        MODE_SCRATCH[i] = ENTITY_COMPACT;
        v.setInt8(o, dx);
        v.setInt8(o + 1, dz);
        v.setInt8(o + 2, dy);
        v.setInt16(o + 3, qyaw, true);
        v.setUint8(o + 5, qaf);
        o += 6;
      } else {
        MODE_SCRATCH[i] = ENTITY_FULL;
        o = writeNpcBody(v, o, npc);
      }
    }
    writePackedModes(b, modeOffset, npcCount);
  }

  // 5. Bounded events section (`0..64`).
  v.setUint8(o, eventCount);
  o += 1;
  for (let i = 0; i < eventCount; i++) {
    o = writeEvent(v, o, s.events[i] as NetEvent);
  }

  if (o > MAX_DELTA_SNAPSHOT_BYTES) {
    throw new RangeError(`delta snapshot ${o} B exceeds ${MAX_DELTA_SNAPSHOT_BYTES} B`);
  }
  return w.output(o);
}

/**
 * Decodes a `DeltaSnapshot` frame into `out`, reconstructing unchanged and delta-encoded entities
 * from `baseline` (`null` for keyframes). Throws `CodecError` on any malformed or mismatched input.
 */
export function decodeDeltaSnapshot(
  src: BinaryInput,
  baseline: DeltaSnapshot | null,
  out: DeltaSnapshot,
): DeltaSnapshot {
  if (baseline === out) {
    throw new RangeError('decodeDeltaSnapshot requires distinct baseline and out buffers');
  }
  const v = toView(src);
  const n = v.byteLength;
  expectType(v, DELTA_SNAP_MSG_TYPE, 'delta snapshot');
  if (n > MAX_DELTA_SNAPSHOT_BYTES) {
    throw new CodecError('length', `delta snapshot over ${MAX_DELTA_SNAPSHOT_BYTES} B`);
  }
  if (n < DELTA_SNAPSHOT_HEADER_BYTES + 1 + 2 + 3 + 8 + 1) {
    truncated('delta snapshot');
  }

  const tick = v.getUint32(1, true);
  const baselineTick = v.getUint32(5, true);
  const ack = v.getUint32(9, true);
  const queue = v.getUint8(13);
  const flags = v.getUint8(14);
  if ((flags & ~DELTA_SNAP_FLAGS) !== 0) invalid('delta snapshot has unknown flags');

  const hasBaseline = (flags & DELTA_HAS_BASELINE) !== 0;
  const ownDiff = (flags & DELTA_OWN_DIFF) !== 0;
  if (!hasBaseline) {
    if (baselineTick !== 0) invalid('keyframe delta snapshot has non-zero baselineTick');
    if (ownDiff) invalid('keyframe delta snapshot cannot set DELTA_OWN_DIFF');
  } else {
    if (baseline === null) invalid('delta snapshot requires a baseline');
    if (baseline.tick >>> 0 !== baselineTick) {
      invalid(`delta baselineTick ${baselineTick} does not match ${baseline.tick >>> 0}`);
    }
  }

  const ownLength = v.getUint8(15);
  if (ownLength > OWN_PLAYER_MAX_BYTES) {
    invalid(`ownLength ${ownLength} is over ${OWN_PLAYER_MAX_BYTES}`);
  }
  let o = 16;

  // 1. Own state.
  if (ownDiff) {
    if (baseline === null || ownLength === 0 || baseline.ownLength !== ownLength) {
      invalid('DELTA_OWN_DIFF requires matching non-zero baseline ownLength');
    }
    const chunks = (ownLength + 3) >> 2;
    const maskBytes = (chunks + 7) >> 3;
    if (n < o + maskBytes) truncated('delta snapshot own mask');
    const rem = chunks & 7;
    if (rem !== 0) {
      const lastMask = v.getUint8(o + maskBytes - 1);
      if ((lastMask & (0xff << rem)) !== 0) invalid('own diff mask padding bits are non-zero');
    }
    let p = o + maskBytes;
    for (let c = 0; c < chunks; c++) {
      const start = c << 2;
      const end = Math.min(ownLength, start + 4);
      const changed = (v.getUint8(o + (c >> 3)) & (1 << (c & 7))) !== 0;
      if (changed) {
        if (n < p + (end - start)) truncated('delta snapshot own diff');
        for (let k = start; k < end; k++) out.own[k] = v.getUint8(p++);
      } else {
        for (let k = start; k < end; k++) out.own[k] = baseline.own[k] as number;
      }
    }
    o = p;
  } else {
    if (n < o + ownLength) truncated('delta snapshot own state');
    for (let i = 0; i < ownLength; i++) out.own[i] = v.getUint8(o + i);
    o += ownLength;
  }
  out.ownLength = ownLength;

  // 2. Players section.
  if (n < o + 2) truncated('delta snapshot players mask');
  const playerMask = v.getUint16(o, true);
  o += 2;
  let playerCount = 0;
  for (let slot = 0; slot < MAX_PLAYERS; slot++) {
    if ((playerMask & (1 << slot)) !== 0) playerCount++;
  }
  if (!hasBaseline) {
    let idx = 0;
    for (let slot = 0; slot < MAX_PLAYERS; slot++) {
      if ((playerMask & (1 << slot)) === 0) continue;
      o = readPlayerBody(v, o, slot, out.players[idx++] as RemotePlayer);
    }
  } else if (playerCount > 0 && baseline !== null) {
    BASE_PLAYER_IDX.fill(-1);
    for (let i = 0; i < baseline.playerCount; i++) {
      const bp = baseline.players[i] as RemotePlayer;
      if (bp.slot < 0 || bp.slot >= MAX_PLAYERS) invalid('baseline player slot out of range');
      BASE_PLAYER_IDX[bp.slot] = i;
    }
    o = readPackedModes(v, o, playerCount, 'player delta');
    let idx = 0;
    for (let slot = 0; slot < MAX_PLAYERS; slot++) {
      if ((playerMask & (1 << slot)) === 0) continue;
      const mode = MODE_SCRATCH[idx] as number;
      const dst = out.players[idx++] as RemotePlayer;
      const bIdx = BASE_PLAYER_IDX[slot] as number;
      if (mode === ENTITY_UNCHANGED) {
        if (bIdx < 0) invalid('unchanged player missing from baseline');
        copyPlayer(dst, baseline.players[bIdx] as RemotePlayer);
        quantizeRemotePlayer(dst);
      } else if (mode === ENTITY_COMPACT) {
        if (bIdx < 0) invalid('compact delta player missing from baseline');
        if (n < o + 7) truncated('compact player delta');
        const dx = v.getInt8(o);
        const dz = v.getInt8(o + 1);
        const dy = v.getInt8(o + 2);
        const pitch = v.getInt8(o + 5);
        if (dx === -128 || dz === -128 || dy === -128) invalid('player position delta is -128');
        if (pitch === -128) invalid('player pitch is -128');
        const bp = baseline.players[bIdx] as RemotePlayer;
        const qx = posSteps(bp.x, 24) + dx;
        const qz = posSteps(bp.z, 24) + dz;
        const qy = posSteps(bp.y, 16) + dy;
        if (qx < POS24_MIN || qx > POS24_MAX || qz < POS24_MIN || qz > POS24_MAX) {
          invalid('player x/z delta overflows i24');
        }
        if (qy < POS16_MIN || qy > POS16_MAX) invalid('player y delta overflows i16');
        dst.slot = slot;
        dst.x = qx / POS_STEPS;
        dst.z = qz / POS_STEPS;
        dst.y = qy / POS_STEPS;
        dst.yaw = v.getInt16(o + 3, true) * YAW_STEP;
        dst.pitch = pitch * REMOTE_PITCH_STEP;
        unpackPlayerStateByte(v.getUint8(o + 6), dst);
        o += 7;
      } else {
        o = readPlayerBody(v, o, slot, dst);
      }
    }
  }
  out.playerCount = playerCount;

  // 3. Vehicles section.
  if (n < o + 3) truncated('delta snapshot vehicles mask');
  const vehicleMask = v.getUint16(o, true) | (v.getUint8(o + 2) << 16);
  o += 3;
  let vehicleCount = 0;
  for (let id = 0; id < MAX_VEHICLES; id++) {
    if ((vehicleMask & (1 << id)) !== 0) vehicleCount++;
  }
  if (!hasBaseline) {
    let idx = 0;
    for (let id = 0; id < MAX_VEHICLES; id++) {
      if ((vehicleMask & (1 << id)) === 0) continue;
      o = readVehicleBody(v, o, id, out.vehicles[idx++] as VehicleSnap);
    }
  } else if (vehicleCount > 0 && baseline !== null) {
    BASE_VEHICLE_IDX.fill(-1);
    for (let i = 0; i < baseline.vehicleCount; i++) {
      const bv = baseline.vehicles[i] as VehicleSnap;
      if (bv.id < 0 || bv.id >= MAX_VEHICLES) invalid('baseline vehicle id out of range');
      BASE_VEHICLE_IDX[bv.id] = i;
    }
    o = readPackedModes(v, o, vehicleCount, 'vehicle delta');
    let idx = 0;
    for (let id = 0; id < MAX_VEHICLES; id++) {
      if ((vehicleMask & (1 << id)) === 0) continue;
      const mode = MODE_SCRATCH[idx] as number;
      const dst = out.vehicles[idx++] as VehicleSnap;
      const bIdx = BASE_VEHICLE_IDX[id] as number;
      if (mode === ENTITY_UNCHANGED) {
        if (bIdx < 0) invalid('unchanged vehicle missing from baseline');
        copyVehicle(dst, baseline.vehicles[bIdx] as VehicleSnap);
        quantizeVehicleSnap(dst);
      } else if (mode === ENTITY_COMPACT) {
        if (bIdx < 0) invalid('compact delta vehicle missing from baseline');
        if (n < o + 9) truncated('compact vehicle delta');
        const dx = v.getInt16(o, true);
        const dz = v.getInt16(o + 2, true);
        const dy = v.getInt8(o + 4);
        const speed = v.getInt8(o + 7);
        const steer = v.getInt8(o + 8);
        if (dx === -32_768 || dz === -32_768 || dy === -128) {
          invalid('vehicle position delta uses reserved minimum');
        }
        if (speed === -128 || steer === -128) invalid('vehicle speed/steer is -128');
        const bv = baseline.vehicles[bIdx] as VehicleSnap;
        const qx = posSteps(bv.x, 24) + dx;
        const qz = posSteps(bv.z, 24) + dz;
        const qy = posSteps(bv.y, 16) + dy;
        if (qx < POS24_MIN || qx > POS24_MAX || qz < POS24_MIN || qz > POS24_MAX) {
          invalid('vehicle x/z delta overflows i24');
        }
        if (qy < POS16_MIN || qy > POS16_MAX) invalid('vehicle y delta overflows i16');
        copyVehicle(dst, bv);
        quantizeVehicleSnap(dst);
        dst.id = id;
        dst.x = qx / POS_STEPS;
        dst.z = qz / POS_STEPS;
        dst.y = qy / POS_STEPS;
        dst.yaw = v.getInt16(o + 5, true) * YAW_STEP;
        dst.speed = speed * VEHICLE_SPEED_STEP;
        dst.steer = steer / MOVE_STEPS;
        o += 9;
      } else {
        o = readVehicleBody(v, o, id, dst);
      }
    }
  }
  out.vehicleCount = vehicleCount;

  // 4. NPCs section.
  if (n < o + 8) truncated('delta snapshot npcs mask');
  const npcMaskLo = v.getUint32(o, true);
  const npcMaskHi = v.getUint32(o + 4, true);
  o += 8;
  let npcCount = 0;
  for (let id = 0; id < 32; id++) if ((npcMaskLo & (1 << id)) !== 0) npcCount++;
  for (let id = 0; id < 32; id++) if ((npcMaskHi & (1 << id)) !== 0) npcCount++;

  if (!hasBaseline) {
    let idx = 0;
    for (let id = 0; id < MAX_NPCS; id++) {
      const present =
        id < 32 ? (npcMaskLo & (1 << id)) !== 0 : (npcMaskHi & (1 << (id - 32))) !== 0;
      if (!present) continue;
      o = readNpcBody(v, o, id, out.npcs[idx++] as NpcSnap);
    }
  } else if (npcCount > 0 && baseline !== null) {
    BASE_NPC_IDX.fill(-1);
    for (let i = 0; i < baseline.npcCount; i++) {
      const bn = baseline.npcs[i] as NpcSnap;
      if (bn.id < 0 || bn.id >= MAX_NPCS) invalid('baseline npc id out of range');
      BASE_NPC_IDX[bn.id] = i;
    }
    o = readPackedModes(v, o, npcCount, 'npc delta');
    let idx = 0;
    for (let id = 0; id < MAX_NPCS; id++) {
      const present =
        id < 32 ? (npcMaskLo & (1 << id)) !== 0 : (npcMaskHi & (1 << (id - 32))) !== 0;
      if (!present) continue;
      const mode = MODE_SCRATCH[idx] as number;
      const dst = out.npcs[idx++] as NpcSnap;
      const bIdx = BASE_NPC_IDX[id] as number;
      if (mode === ENTITY_UNCHANGED) {
        if (bIdx < 0) invalid('unchanged npc missing from baseline');
        copyNpc(dst, baseline.npcs[bIdx] as NpcSnap);
        quantizeNpcSnap(dst);
      } else if (mode === ENTITY_COMPACT) {
        if (bIdx < 0) invalid('compact delta npc missing from baseline');
        if (n < o + 6) truncated('compact npc delta');
        const dx = v.getInt8(o);
        const dz = v.getInt8(o + 1);
        const dy = v.getInt8(o + 2);
        if (dx === -128 || dz === -128 || dy === -128) invalid('npc position delta is -128');
        const bn = baseline.npcs[bIdx] as NpcSnap;
        const qx = posSteps(bn.x, 24) + dx;
        const qz = posSteps(bn.z, 24) + dz;
        const qy = posSteps(bn.y, 16) + dy;
        if (qx < POS24_MIN || qx > POS24_MAX || qz < POS24_MIN || qz > POS24_MAX) {
          invalid('npc x/z delta overflows i24');
        }
        if (qy < POS16_MIN || qy > POS16_MAX) invalid('npc y delta overflows i16');
        copyNpc(dst, bn);
        quantizeNpcSnap(dst);
        dst.id = id;
        dst.x = qx / POS_STEPS;
        dst.z = qz / POS_STEPS;
        dst.y = qy / POS_STEPS;
        dst.yaw = v.getInt16(o + 3, true) * YAW_STEP;
        unpackNpcAnimFlags(v.getUint8(o + 5), dst);
        o += 6;
      } else {
        o = readNpcBody(v, o, id, dst);
      }
    }
  }
  out.npcCount = npcCount;

  // 5. Events section.
  if (n < o + 1) truncated('delta snapshot event count');
  const eventCount = v.getUint8(o);
  o += 1;
  if (eventCount > MAX_EVENTS_PER_SNAPSHOT) {
    invalid(`event count ${eventCount} is over ${MAX_EVENTS_PER_SNAPSHOT}`);
  }
  for (let i = 0; i < eventCount; i++) {
    o = readEvent(v, o, out.events[i] as NetEvent);
  }
  if (o !== n) trailing('delta snapshot');
  out.eventCount = eventCount;

  out.tick = tick;
  out.ack = ack;
  out.queue = queue;
  out.teleport = (flags & SNAP_TELEPORT) !== 0;
  out.starved = (flags & SNAP_STARVED) !== 0;
  return out;
}
