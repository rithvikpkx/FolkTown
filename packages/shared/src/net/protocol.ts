/**
 * Protocol constants and control messages: the protocol version, message ids, close codes, size
 * and rate limits, and the JSON control messages with their runtime validators. The binary
 * layouts live in codec.ts.
 *
 * One WebSocket carries two kinds of frame:
 * - text: JSON control messages (`hello`, `away`, `back`, `leave`; `welcome`, `match`, `roster`);
 * - binary: commands, pings, pongs and snapshots. Little-endian; the first byte is a `MsgType`.
 *
 * A connection's first frame must be a `hello`, within `HELLO_TIMEOUT_MS`. The server answers
 * with `welcome`, then streams snapshots; `match` and `roster` follow whenever they change.
 * Validators never trust the sender: they check every field's type and range, ignore unknown
 * keys, and return fresh objects holding only the known fields.
 */
/** How a Match is scored: free-for-all, or team deathmatch between Old Gold and Black. */
export type MatchMode = 'ffa' | 'tdm';

/** A side in team deathmatch: 0 is Old Gold, 1 is Black. */
export type Team = 0 | 1;

/** Bumped whenever the wire format changes; a mismatch closes the socket with 4002. */
export const PROTOCOL_VERSION = 1;

// ---------------------------------------------------------------------------------------------
// Errors

/**
 * Why an incoming frame was rejected:
 * - `type`: not a frame this side accepts (unknown or wrong-direction message id, not bytes);
 * - `truncated`: the frame ends before its layout does;
 * - `trailing`: bytes are left over after a complete message;
 * - `length`: the frame is over its size limit. A bad binary frame closes a seated socket with
 *   1009 (frame too big) for this code and with 1002 for any other;
 * - `value`: a binary field is out of range;
 * - `json`: a text frame that is not JSON;
 * - `shape`: JSON that is not a valid message;
 * - `version`: a `hello` or `welcome` for another `PROTOCOL_VERSION` (the server closes with 4002).
 */
export type CodecErrorCode =
  | 'type'
  | 'truncated'
  | 'trailing'
  | 'length'
  | 'value'
  | 'json'
  | 'shape'
  | 'version';

/**
 * Thrown by every decoder and parser for malformed input, and only for that: anything else that
 * escapes a decoder is a bug. Encoders throw `RangeError` for impossible values (a bug in the
 * caller) and clamp out-of-range continuous values.
 */
export class CodecError extends Error {
  readonly code: CodecErrorCode;

  constructor(code: CodecErrorCode, message: string) {
    super(message);
    this.name = 'CodecError';
    this.code = code;
  }
}

// ---------------------------------------------------------------------------------------------
// Message ids

/** The first byte of every binary frame. Client-to-server ids are below 16. */
export const MsgType = {
  /** Client → server: 1–8 consecutive commands. */
  CMD: 1,
  /** Client → server: a clock sample request carrying the client's time. */
  PING: 2,
  /** Server → client: one snapshot. */
  SNAP: 16,
  /** Server → client: the ping's time echoed, with the server tick. */
  PONG: 17,
} as const;
export type MsgType = (typeof MsgType)[keyof typeof MsgType];

// ---------------------------------------------------------------------------------------------
// Close codes

/** WebSocket close codes the server uses. 4000–4008 are FolkTown's own. */
export const CloseCode = {
  /** The server ended the session normally, for example after `leave`. */
  NORMAL: 1000,
  /** A malformed frame after the hello. */
  PROTOCOL_ERROR: 1002,
  /** A frame over the size limit (`ws` sends this itself when `maxPayload` is exceeded). */
  MESSAGE_TOO_BIG: 1009,
  /** The room failed on the server: reconnect. */
  INTERNAL_ERROR: 1011,
  /** The server is restarting or draining: reconnect with the resume token. */
  SERVER_RESTART: 1012,
  /** `hello` missing, malformed or later than `HELLO_TIMEOUT_MS`, or its name was rejected. */
  BAD_HELLO: 4000,
  /** The same player resumed in another tab, which took the seat over. */
  TAKEOVER: 4001,
  /** Protocol or build mismatch. */
  VERSION_MISMATCH: 4002,
  /** Collision world hash mismatch. */
  WORLD_MISMATCH: 4003,
  ROOM_FULL: 4004,
  ROOM_NOT_FOUND: 4005,
  /** Away longer than `AWAY_TIMEOUT_MS`. */
  AWAY_TOO_LONG: 4006,
  /** A rate limit was exceeded. */
  RATE_LIMIT: 4007,
  /** The server is at its connection cap. */
  SERVER_FULL: 4008,
} as const;
export type CloseCode = (typeof CloseCode)[keyof typeof CloseCode];

/** What the client does after a close. */
export type CloseAction = 'none' | 'reload' | 'reconnect' | 'quick-play';

export interface CloseInfo {
  /** The `CloseCode` key, or `UNKNOWN`. */
  readonly name: string;
  /** What the client shows. */
  readonly message: string;
  /** What the client does next. `quick-play` offers a Quick Play button. */
  readonly action: CloseAction;
}

const CLOSE_TEXT: Readonly<Record<CloseCode, readonly [message: string, action: CloseAction]>> = {
  [CloseCode.NORMAL]: ['Disconnected', 'none'],
  [CloseCode.PROTOCOL_ERROR]: ['Connection closed', 'none'],
  [CloseCode.MESSAGE_TOO_BIG]: ['Connection closed', 'none'],
  [CloseCode.INTERNAL_ERROR]: ['Server error', 'reconnect'],
  [CloseCode.SERVER_RESTART]: ['Server restarting', 'reconnect'],
  [CloseCode.BAD_HELLO]: ["Couldn't join", 'none'],
  [CloseCode.TAKEOVER]: ['Playing in another tab', 'none'],
  [CloseCode.VERSION_MISMATCH]: ['A new version is available', 'reload'],
  [CloseCode.WORLD_MISMATCH]: ['The map has been updated', 'reload'],
  [CloseCode.ROOM_FULL]: ['That room is full', 'quick-play'],
  [CloseCode.ROOM_NOT_FOUND]: ['Room not found', 'quick-play'],
  [CloseCode.AWAY_TOO_LONG]: ['Removed for inactivity', 'none'],
  [CloseCode.RATE_LIMIT]: ['Connection closed', 'none'],
  [CloseCode.SERVER_FULL]: ['Server full, try again', 'none'],
};

const CLOSE_INFO = new Map<number, CloseInfo>();
for (const [name, code] of Object.entries(CloseCode)) {
  const [message, action] = CLOSE_TEXT[code];
  CLOSE_INFO.set(code, Object.freeze({ name, message, action }));
}
const UNKNOWN_CLOSE: CloseInfo = Object.freeze({
  name: 'UNKNOWN',
  message: 'Connection lost',
  action: 'reconnect',
});

/**
 * The name, message and next step for a close code. Codes the server never sends (1001, 1006
 * when the network drops, …) mean "connection lost, reconnect".
 */
export function closeInfo(code: number): CloseInfo {
  return CLOSE_INFO.get(code) ?? UNKNOWN_CLOSE;
}

// ---------------------------------------------------------------------------------------------
// Limits

/** Seats per room. Player ids are seat slots, 0..15. */
export const MAX_PLAYERS = 16;
/** A slot byte meaning "no player": world damage, an elimination with no credit. */
export const NO_SLOT = 255;
/** A weapon byte meaning "no weapon" (0 is the primary, 1 the sidearm). */
export const NO_WEAPON = 255;
/** The server sends each client a snapshot every 2 ticks: 30 a second at 60 Hz. */
export const SNAPSHOT_INTERVAL_TICKS = 2;

/** The `hello` must arrive within this long of the socket opening; else the server sends 4000. */
export const HELLO_TIMEOUT_MS = 5000;
/** A resume token holds a dropped player's seat this long. */
export const SEAT_HOLD_MS = 30_000;
/** A seat away this long (after `away`, or sending no commands) is closed with 4006. */
export const AWAY_TIMEOUT_MS = 120_000;
/**
 * Lag compensation rewinds at most this far (21 ticks); older view ticks are treated as this old.
 * Covers about 200 ms round trip on top of the interpolation delay and the input queue.
 */
export const MAX_REWIND_MS = 350;

/** Text frames from a client: the parser counts UTF-16 units, the transport caps bytes. */
export const MAX_CLIENT_TEXT_BYTES = 1024;
/** Binary frames from a client. The largest command message is 6 + 8 × 12 = 102 B. */
export const MAX_CLIENT_BINARY_BYTES = 128;
/** The server socket's `maxPayload`: the larger of the two client limits. */
export const MAX_CLIENT_FRAME_BYTES = Math.max(MAX_CLIENT_TEXT_BYTES, MAX_CLIENT_BINARY_BYTES);
/** Text frames from the server (`welcome` carries the tuning). */
export const MAX_SERVER_TEXT_BYTES = 65_536;
/** Snapshot frames. The largest possible snapshot is 861 B. */
export const MAX_SNAPSHOT_BYTES = 1024;

/** Commands in one command message. */
export const MAX_COMMANDS_PER_MESSAGE = 8;
/** Events in one snapshot. The server carries any excess over to the next snapshot. */
export const MAX_EVENTS_PER_SNAPSHOT = 64;
/** The own-state block in a snapshot (its length is one byte). */
export const MAX_OWN_STATE_BYTES = 255;
/** A raw name in `hello`, in UTF-16 units; `checkName` then applies the real rules. */
export const MAX_RAW_NAME_LENGTH = 64;

/**
 * The command token bucket: it refills one command per server tick and holds at most 30, so the
 * backlog after an uplink stall of up to half a second gets through (the server's input queue
 * holds 32). It counts new commands, not messages: the server first drops seqs that aren't
 * `seqAfter` the last one it accepted, so a message of three new commands costs three tokens.
 */
export const COMMANDS_PER_TICK = 1;
export const COMMAND_BURST = 30;
/** The ping token bucket (the clock pings once a second, five times quickly on join). */
export const PINGS_PER_SECOND = 2;
export const PING_BURST = 8;
/** The token bucket for JSON control messages after the hello (`away`, `back`, `leave`). */
export const CONTROL_PER_SECOND = 2;
export const CONTROL_BURST = 10;

// ---------------------------------------------------------------------------------------------
// Room codes, tokens and other wire values

export const ROOM_CODE_LENGTH = 6;
/** Room code characters: digits and capitals without 0/O, 1/I/L, which are easy to misread. */
export const ROOM_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

const ROOM_CODE = new RegExp(`^[${ROOM_CODE_ALPHABET}]{${ROOM_CODE_LENGTH}}$`);
const RESUME_TOKEN = /^[A-Za-z0-9_-]{16,64}$/;
const BUILD_ID = /^[A-Za-z0-9._+-]{1,64}$/;
const WORLD_HASH = /^[0-9a-f]{8,64}$/;
const ARENA_ID = /^[a-z0-9-]{1,32}$/;

/** Whether `value` is a canonical room code: six characters of `ROOM_CODE_ALPHABET`. */
export function isRoomCode(value: unknown): value is string {
  return typeof value === 'string' && ROOM_CODE.test(value);
}

/** A room code typed or pasted by a person (`?room=k7qx2m `), canonicalised, or null if invalid. */
export function normalizeRoomCode(raw: string): string | null {
  const code = raw.trim().toUpperCase();
  return isRoomCode(code) ? code : null;
}

/** Whether `value` is a well-formed resume token: 16–64 base64url characters. */
export function isResumeToken(value: unknown): value is string {
  return typeof value === 'string' && RESUME_TOKEN.test(value);
}

/** Whether `value` is a build id, as `hello.build` carries it: 1–64 of `[A-Za-z0-9._+-]`. */
export function isBuildId(value: unknown): value is string {
  return typeof value === 'string' && BUILD_ID.test(value);
}

/** Whether `value` is an arena id, as `MatchInfo.arena` carries it: 1–32 of `[a-z0-9-]`. */
export function isArenaId(value: unknown): value is string {
  return typeof value === 'string' && ARENA_ID.test(value);
}

/** Whether `value` is a match mode: `'ffa'` or `'tdm'`. */
export function isMatchMode(value: unknown): value is MatchMode {
  return value === 'ffa' || value === 'tdm';
}

// ---------------------------------------------------------------------------------------------
// Control messages

/** How a `hello` asks to be seated. */
export type JoinRequest =
  /**
   * Quick Play: the fullest open public room of `mode`, or a new public room. With no `mode`
   * (missing or null on the wire) any mode will do, and a new room gets the server's default.
   */
  | { kind: 'quick'; mode?: MatchMode }
  /** A room by code (from a link or typed), whatever its mode. */
  | { kind: 'room'; code: string }
  /**
   * A new room of `mode`, public (Quick Play may fill it) or private (code only). With no `mode`
   * (missing or null on the wire, as clients from before the mode picker send it) the room gets
   * the server's default mode.
   */
  | { kind: 'create'; private: boolean; mode?: MatchMode };

/** Client → server, first frame. */
export interface HelloMessage {
  t: 'hello';
  /** `PROTOCOL_VERSION` of the client. Checked first: a mismatch is a `version` error (4002). */
  protocol: number;
  /** The client build id, 1–64 of `[A-Za-z0-9._+-]`. */
  build: string;
  /** The collision world hash the client loaded, 8–64 lowercase hex digits. */
  world: string;
  /** The name as typed, at most `MAX_RAW_NAME_LENGTH` units; the server runs `checkName` on it. */
  name: string;
  join: JoinRequest;
  /** The token from a previous `welcome`, to take the held seat back, or null. */
  resume: string | null;
}

/** Client → server: the tab was hidden; the server keeps the seat and holds the player still. */
export interface AwayMessage {
  t: 'away';
}

/** Client → server: the tab is visible again. */
export interface BackMessage {
  t: 'back';
}

/** Client → server: leaving on purpose; the server frees the seat at once and closes with 1000. */
export interface LeaveMessage {
  t: 'leave';
}

export type ClientMessage = HelloMessage | AwayMessage | BackMessage | LeaveMessage;

export type MatchPhase = 'warmup' | 'live' | 'scoreboard';

/** The current match. Sent in `welcome`, then in `match` whenever any field changes. */
export interface MatchInfo {
  mode: MatchMode;
  phase: MatchPhase;
  /** The arena id, as in the client's arena list (for example `belltower`, `third-west`). */
  arena: string;
  /** The match seed (u32). */
  seed: number;
  /** The server tick at which the current phase ends (u32). */
  phaseEndTick: number;
  /** Eliminations (ffa) or team eliminations (tdm) to win, 0..65535. */
  scoreLimit: number;
  /** Team scores in tdm, [0, 0] in ffa. */
  teamScores: [number, number];
  /** On the scoreboard: the winning slot (ffa) or team (tdm); otherwise, or on a draw, null. */
  winner: number | null;
}

/** One seated player, person or bot. */
export interface RosterEntry {
  /** Seat slot, 0..15, unique in a roster: the id snapshots use. */
  id: number;
  /** The cleaned, de-duplicated name. Render with `textContent`. */
  name: string;
  /** Null in ffa. */
  team: Team | null;
  bot: boolean;
  away: boolean;
  /** Eliminations this player made, 0..65535. */
  eliminations: number;
  /** Times this player was eliminated, 0..65535. */
  timesEliminated: number;
}

/** Server → client, the answer to a valid `hello`. */
export interface WelcomeMessage {
  t: 'welcome';
  /** The server's `PROTOCOL_VERSION`. */
  protocol: number;
  /** The player's own slot, 0..15. */
  id: number;
  /** The room code, for the share link. */
  room: string;
  private: boolean;
  /** The server tick when the welcome was sent (u32). */
  tick: number;
  /** The match, including its seed and arena. */
  match: MatchInfo;
  roster: RosterEntry[];
  /** The sim's `Tuning`. Checked only to be a plain object here; the sim validates its fields. */
  tuning: unknown;
  /** Keep it to resume the seat after a drop (`hello.resume`). */
  resume: string;
}

/** Server → client: the match changed (phase, scores, arena, seed). */
export interface MatchMessage {
  t: 'match';
  match: MatchInfo;
}

/** Server → client: the full roster, whenever a player joins, leaves, scores or goes away. */
export interface RosterMessage {
  t: 'roster';
  roster: RosterEntry[];
}

export type ServerMessage = WelcomeMessage | MatchMessage | RosterMessage;

// ---------------------------------------------------------------------------------------------
// Parsing and validation

const MAX_U16 = 0xffff;
const MAX_U32 = 0xffff_ffff;

type JsonObject = Record<string, unknown>;

function shape(path: string, expected: string): never {
  throw new CodecError('shape', `${path}: expected ${expected}`);
}

function object(value: unknown, path: string): JsonObject {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    shape(path, 'an object');
  }
  return value as JsonObject;
}

/** An own property only, so `__proto__`, `constructor` and the like never leak in. */
function get(o: JsonObject, key: string): unknown {
  return Object.hasOwn(o, key) ? o[key] : undefined;
}

function integer(o: JsonObject, key: string, path: string, min: number, max: number): number {
  const v = get(o, key);
  if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max) {
    shape(`${path}.${key}`, `an integer in ${min}..${max}`);
  }
  return v;
}

function boolean(o: JsonObject, key: string, path: string): boolean {
  const v = get(o, key);
  if (typeof v !== 'boolean') shape(`${path}.${key}`, 'a boolean');
  return v;
}

function matching(o: JsonObject, key: string, path: string, re: RegExp, what: string): string {
  const v = get(o, key);
  if (typeof v !== 'string' || !re.test(v)) shape(`${path}.${key}`, what);
  return v;
}

function text(o: JsonObject, key: string, path: string, min: number, max: number): string {
  const v = get(o, key);
  if (typeof v !== 'string' || v.length < min || v.length > max) {
    shape(`${path}.${key}`, `a string of ${min}..${max} units`);
  }
  return v;
}

function isU16(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= MAX_U16;
}

function parseJson(raw: string, limit: number): unknown {
  if (typeof raw !== 'string') throw new CodecError('type', 'control messages are text frames');
  if (raw.length > limit) throw new CodecError('length', `text frame over ${limit} units`);
  try {
    return JSON.parse(raw);
  } catch {
    throw new CodecError('json', 'text frame is not JSON');
  }
}

function matchMode(o: JsonObject, path: string): MatchMode {
  const v = get(o, 'mode');
  if (!isMatchMode(v)) shape(`${path}.mode`, "'ffa' or 'tdm'");
  return v;
}

function checkProtocol(o: JsonObject, path: string): number {
  const v = get(o, 'protocol');
  if (typeof v !== 'number' || !Number.isSafeInteger(v) || v < 0) {
    shape(`${path}.protocol`, 'a protocol version');
  }
  if (v !== PROTOCOL_VERSION) {
    throw new CodecError('version', `${path}.protocol: ${v} is not ${PROTOCOL_VERSION}`);
  }
  return v;
}

function validateJoin(value: unknown): JoinRequest {
  const path = 'hello.join';
  const o = object(value, path);
  switch (get(o, 'kind')) {
    case 'quick': {
      const mode = get(o, 'mode');
      if (mode === undefined || mode === null) return { kind: 'quick' };
      return { kind: 'quick', mode: matchMode(o, path) };
    }
    case 'room':
      return { kind: 'room', code: matching(o, 'code', path, ROOM_CODE, 'a room code') };
    case 'create': {
      const isPrivate = boolean(o, 'private', path);
      const mode = get(o, 'mode');
      if (mode === undefined || mode === null) return { kind: 'create', private: isPrivate };
      return { kind: 'create', private: isPrivate, mode: matchMode(o, path) };
    }
    default:
      return shape(`${path}.kind`, "'quick', 'room' or 'create'");
  }
}

function validateHello(o: JsonObject): HelloMessage {
  const path = 'hello';
  const protocol = checkProtocol(o, path);
  const build = matching(o, 'build', path, BUILD_ID, 'a build id');
  const world = matching(o, 'world', path, WORLD_HASH, 'a world hash');
  const name = text(o, 'name', path, 0, MAX_RAW_NAME_LENGTH);
  const join = validateJoin(get(o, 'join'));
  const token = get(o, 'resume');
  let resume: string | null = null;
  if (token !== undefined && token !== null) {
    if (!isResumeToken(token)) shape(`${path}.resume`, 'a resume token or null');
    resume = token;
  }
  return { t: 'hello', protocol, build, world, name, join, resume };
}

/**
 * Checks a parsed client message, returning a fresh object with only the known fields. Throws
 * `CodecError`: `version` for a `hello` from another protocol version (checked before anything
 * else, so the server can answer 4002), `shape` for anything else wrong. A `hello` is only
 * valid as the first frame, and only as the first; that is the server's to enforce.
 */
export function validateClientMessage(value: unknown): ClientMessage {
  const o = object(value, 'message');
  const t = get(o, 't');
  switch (t) {
    case 'hello':
      return validateHello(o);
    case 'away':
    case 'back':
    case 'leave':
      return { t };
    default:
      return shape('message.t', 'a client message type');
  }
}

function validateMatch(value: unknown, path: string): MatchInfo {
  const o = object(value, path);
  const mode = matchMode(o, path);
  const phase = get(o, 'phase');
  if (phase !== 'warmup' && phase !== 'live' && phase !== 'scoreboard') {
    shape(`${path}.phase`, "'warmup', 'live' or 'scoreboard'");
  }
  const arena = matching(o, 'arena', path, ARENA_ID, 'an arena id');
  const seed = integer(o, 'seed', path, 0, MAX_U32);
  const phaseEndTick = integer(o, 'phaseEndTick', path, 0, MAX_U32);
  const scoreLimit = integer(o, 'scoreLimit', path, 0, MAX_U16);
  const scores = get(o, 'teamScores');
  if (!Array.isArray(scores) || scores.length !== 2 || !isU16(scores[0]) || !isU16(scores[1])) {
    shape(`${path}.teamScores`, `two integers in 0..${MAX_U16}`);
  }
  const teamScores: [number, number] = [scores[0], scores[1]];
  const winnerValue = get(o, 'winner');
  let winner: number | null = null;
  if (winnerValue !== null && winnerValue !== undefined) {
    winner = integer(o, 'winner', path, 0, MAX_PLAYERS - 1);
  }
  return { mode, phase, arena, seed, phaseEndTick, scoreLimit, teamScores, winner };
}

function validateTeam(o: JsonObject, path: string): Team | null {
  const v = get(o, 'team');
  if (v === null || v === undefined) return null;
  if (v === 0 || v === 1) return v;
  return shape(`${path}.team`, '0, 1 or null');
}

function validateRoster(value: unknown, path: string): RosterEntry[] {
  if (!Array.isArray(value) || value.length > MAX_PLAYERS) {
    shape(path, `an array of at most ${MAX_PLAYERS} players`);
  }
  const list: readonly unknown[] = value;
  const roster: RosterEntry[] = [];
  let seen = 0;
  for (let i = 0; i < list.length; i++) {
    const at = `${path}[${i}]`;
    const e = object(list[i], at);
    const id = integer(e, 'id', at, 0, MAX_PLAYERS - 1);
    if ((seen & (1 << id)) !== 0) shape(`${at}.id`, 'an id not already in the roster');
    seen |= 1 << id;
    roster.push({
      id,
      name: text(e, 'name', at, 1, MAX_RAW_NAME_LENGTH),
      team: validateTeam(e, at),
      bot: boolean(e, 'bot', at),
      away: boolean(e, 'away', at),
      eliminations: integer(e, 'eliminations', at, 0, MAX_U16),
      timesEliminated: integer(e, 'timesEliminated', at, 0, MAX_U16),
    });
  }
  return roster;
}

function validateWelcome(o: JsonObject): WelcomeMessage {
  const path = 'welcome';
  const protocol = checkProtocol(o, path);
  const id = integer(o, 'id', path, 0, MAX_PLAYERS - 1);
  const room = matching(o, 'room', path, ROOM_CODE, 'a room code');
  const isPrivate = boolean(o, 'private', path);
  const tick = integer(o, 'tick', path, 0, MAX_U32);
  const match = validateMatch(get(o, 'match'), `${path}.match`);
  const roster = validateRoster(get(o, 'roster'), `${path}.roster`);
  const tuning = object(get(o, 'tuning'), `${path}.tuning`);
  const resume = matching(o, 'resume', path, RESUME_TOKEN, 'a resume token');
  return {
    t: 'welcome',
    protocol,
    id,
    room,
    private: isPrivate,
    tick,
    match,
    roster,
    tuning,
    resume,
  };
}

/**
 * Checks a parsed server message, returning a fresh object with only the known fields (the
 * `tuning` object is returned as parsed). Throws `CodecError`: `version` for a `welcome` from
 * another protocol version, `shape` for anything else wrong.
 */
export function validateServerMessage(value: unknown): ServerMessage {
  const o = object(value, 'message');
  switch (get(o, 't')) {
    case 'welcome':
      return validateWelcome(o);
    case 'match':
      return { t: 'match', match: validateMatch(get(o, 'match'), 'match.match') };
    case 'roster':
      return { t: 'roster', roster: validateRoster(get(o, 'roster'), 'roster.roster') };
    default:
      return shape('message.t', 'a server message type');
  }
}

/**
 * Parses and validates a text frame on the server. Throws `CodecError`: `type` for a non-string,
 * `length` over `MAX_CLIENT_TEXT_BYTES`, `json`, then as `validateClientMessage`.
 */
export function parseClientMessage(raw: string): ClientMessage {
  return validateClientMessage(parseJson(raw, MAX_CLIENT_TEXT_BYTES));
}

/**
 * Parses and validates a text frame on the client. Throws `CodecError`: `type` for a non-string,
 * `length` over `MAX_SERVER_TEXT_BYTES`, `json`, then as `validateServerMessage`.
 */
export function parseServerMessage(raw: string): ServerMessage {
  return validateServerMessage(parseJson(raw, MAX_SERVER_TEXT_BYTES));
}

function stringify(message: ClientMessage | ServerMessage, limit: number): string {
  const json = JSON.stringify(message);
  if (json.length > limit) throw new CodecError('length', `text frame over ${limit} units`);
  return json;
}

/**
 * Serialises a client message after checking it with the server's own rules, so a bad message
 * fails here, with the `CodecError` the server would raise, instead of closing the socket.
 * Only the known fields are written.
 */
export function encodeClientMessage(message: ClientMessage): string {
  return stringify(validateClientMessage(message), MAX_CLIENT_TEXT_BYTES);
}

/**
 * Serialises a server message after checking it with the client's own rules, so a bad message
 * fails here, with the `CodecError` the client would raise. Only the known fields are written,
 * so server-side records can be passed straight in.
 */
export function encodeServerMessage(message: ServerMessage): string {
  return stringify(validateServerMessage(message), MAX_SERVER_TEXT_BYTES);
}
