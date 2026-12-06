/**
 * The state file: how rooms outlive a restart (a deploy, the panel's restart button) or a crash.
 *
 * Every room with people in it (`SavedRooms`, contracts.ts) is written to the file `STATE_FILE`
 * names at two times:
 * - On drain, before any socket closes with 1012.
 * - By the autosave (`startAutosave`, started by main.ts), while anyone is in a room: every
 *   `STATE_SAVE_S` (5 s), and within a second of a seat being taken or freed or getting a new
 *   Resume token, so a crash or a kill loses a few seconds of play rather than the rooms. Once
 *   nobody is in a room it deletes the file, so a crash can't bring back rooms everyone left. A
 *   restored room isn't autosaved until someone comes back to it (rooms.ts `save`), so a room
 *   that crashes the server isn't restored on every start.
 * Both write atomically: a temporary file, flushed to disk, then renamed over the file.
 *
 * The next process takes the file once at startup, before it handles any connection. It first
 * moves the file aside to `<file>.used`, so a restore that crashes the server can't happen again
 * on the next start, and only then checks it and opens the rooms again. Anything there but a
 * regular file (a folder, a link) is refused and left as it is. Once every room in it is open
 * again, `<file>.used` is deleted, since it holds Resume tokens; after a refused file, a room
 * that wasn't restored or a failed restore it stays, for a post-mortem.
 *
 * The check is strict and all or nothing. The whole file is left unused if it is:
 * - older than `STATE_FILE_MAX_AGE_MS`;
 * - from another collision world or of another format;
 * - holding any key or value out of shape.
 *
 * Any server version may restore a file that another version wrote.
 */
import {
  closeSync,
  fsyncSync,
  lstatSync,
  openSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  type Stats,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { open, rename, rm } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import {
  isArenaId,
  isMatchMode,
  isResumeToken,
  isRoomCode,
  MAX_PLAYERS,
  type MatchMode,
  type MatchPhase,
  NAME_MAX_LENGTH,
  NAME_MIN_LENGTH,
  type Team,
} from '@folktown/shared/net';
import { TICK_RATE } from '@folktown/sim/saltline';
import {
  SAVED_ROOMS_FORMAT,
  type SavedMatch,
  type SavedRoom,
  type SavedRooms,
  type SavedSeat,
} from './contracts.ts';
import { type Logger, plural } from './log.ts';
import { every, systemClock, type TickerClock } from './ticker.ts';

/** `STATE_FILE`'s default, in the base folder (next to server.mjs on DanBot). */
export const DEFAULT_STATE_FILE = 'rooms-state.json';
/** `STATE_SAVE_S`'s default: the autosave writes at least this often while anyone is in a room. */
export const DEFAULT_STATE_SAVE_MS = 5000;
/** How often the autosave looks at the rooms, so a seat change is saved within this long. */
export const AUTOSAVE_CHECK_MS = 1000;
/** How often the autosave logs what its writes cost, while it wrote any. */
const AUTOSAVE_LOG_MS = 60_000;
/** The autosave logs at most one error this often; the ones held back are counted. */
const AUTOSAVE_ERROR_LOG_MS = 60_000;
/**
 * An older state file isn't restored. By then the clients have stopped retrying (about 90 s after
 * a drain's 1012, about 20 to 40 s after a crash) and the rooms would only wait out their holds.
 */
export const STATE_FILE_MAX_AGE_MS = 120_000;
/** A file dated later than now by more than this (clock trouble) isn't restored. */
const MAX_CLOCK_SKEW_MS = 5000;
/** A larger file isn't read. 1000 full rooms come to about 4 MB. */
const MAX_FILE_BYTES = 8 * 1024 * 1024;
const MAX_SAVED_ROOMS = 1000;
/** The longest phase a file may hold: a day. */
const MAX_TICKS_LEFT = 24 * 60 * 60 * TICK_RATE;
/** Scores and counts as the wire carries them (`RosterEntry`, `MatchInfo`). */
const MAX_U16 = 0xffff;
const MAX_U32 = 0xffff_ffff;
const PHASES: readonly unknown[] = ['warmup', 'live', 'scoreboard'] satisfies MatchPhase[];
/** What follows `<file>.` in a temporary file's name (`tempFile`). */
const TEMP_SUFFIX = /^\d+\.tmp$/;

const FILE_KEYS = ['format', 'version', 'world', 'savedAt', 'rooms'] as const;
const ROOM_KEYS = ['code', 'isPrivate', 'mode', 'seed', 'tick', 'match', 'seats'] as const;
const MATCH_KEYS = ['phase', 'ticksLeft', 'matchIndex', 'arena', 'teamScores', 'winner'] as const;
const SEAT_KEYS = ['slot', 'token', 'name', 'team', 'eliminations', 'timesEliminated'] as const;

/** What a state file is checked against. */
export interface StateCheck {
  /** Wall-clock milliseconds now (`Date.now()`). */
  readonly now: number;
  /** The loaded collision world's hash: a file saved on another world isn't used. */
  readonly world: string;
  /** Default `STATE_FILE_MAX_AGE_MS`. */
  readonly maxAgeMs?: number;
}

export type ParsedState =
  | { readonly ok: true; readonly state: SavedRooms }
  | { readonly ok: false; readonly reason: string };

/** What `takeStateFile` found. */
export type TakenState =
  | { readonly kind: 'none' }
  | { readonly kind: 'refused'; readonly reason: string }
  | { readonly kind: 'ok'; readonly state: SavedRooms };

/** Why a file is refused. Messages never quote tokens: they are secrets. */
class ShapeError extends Error {}

function bad(path: string, want: string): never {
  throw new ShapeError(`${path} is not ${want}`);
}

function seconds(ms: number): string {
  return `${Math.round(ms / 1000)} s`;
}

function object<K extends string>(
  value: unknown,
  path: string,
  keys: readonly K[],
): Record<K, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) bad(path, 'an object');
  const known: readonly string[] = keys;
  for (const key of Object.keys(value)) {
    if (!known.includes(key)) throw new ShapeError(`${path}.${key} is not a known key`);
  }
  for (const key of keys) {
    if (!Object.hasOwn(value, key)) throw new ShapeError(`${path}.${key} is missing`);
  }
  return value as Record<K, unknown>;
}

function integer(value: unknown, path: string, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    bad(path, `an integer in ${min}..${max}`);
  }
  return value;
}

function seat(
  value: unknown,
  path: string,
  mode: MatchMode,
  slots: Set<number>,
  tokens: Set<string>,
): SavedSeat {
  const o = object(value, path, SEAT_KEYS);
  const slot = integer(o.slot, `${path}.slot`, 0, MAX_PLAYERS - 1);
  if (slots.has(slot)) bad(`${path}.slot`, 'a slot free in its room');
  slots.add(slot);
  const token = o.token;
  if (!isResumeToken(token) || tokens.has(token)) bad(`${path}.token`, 'a resume token used once');
  tokens.add(token);
  // Only the name's shape here: the room checks it again with checkName and seats a stand-in name
  // if it now fails, so a newer name cleaner or word filter can't end a match.
  const name = o.name;
  const length = typeof name === 'string' ? Array.from(name).length : 0;
  if (typeof name !== 'string' || length < NAME_MIN_LENGTH || length > NAME_MAX_LENGTH) {
    bad(`${path}.name`, `a name of ${NAME_MIN_LENGTH}..${NAME_MAX_LENGTH} characters`);
  }
  let team: Team | null;
  if (mode === 'tdm') {
    if (o.team !== 0 && o.team !== 1) bad(`${path}.team`, '0 or 1 (tdm)');
    team = o.team;
  } else {
    if (o.team !== null) bad(`${path}.team`, 'null (ffa)');
    team = null;
  }
  const eliminations = integer(o.eliminations, `${path}.eliminations`, 0, MAX_U16);
  const timesEliminated = integer(o.timesEliminated, `${path}.timesEliminated`, 0, MAX_U16);
  return { slot, token, name, team, eliminations, timesEliminated };
}

function match(value: unknown, path: string, mode: MatchMode): SavedMatch {
  const o = object(value, path, MATCH_KEYS);
  const phase = o.phase;
  if (!PHASES.includes(phase)) bad(`${path}.phase`, "'warmup', 'live' or 'scoreboard'");
  const ticksLeft = integer(o.ticksLeft, `${path}.ticksLeft`, 0, MAX_TICKS_LEFT);
  const matchIndex = integer(o.matchIndex, `${path}.matchIndex`, 0, MAX_U32);
  const arena = o.arena;
  if (!isArenaId(arena)) bad(`${path}.arena`, 'an arena id');
  const scores = o.teamScores;
  if (!Array.isArray(scores) || scores.length !== 2) bad(`${path}.teamScores`, 'two scores');
  const teamScores: readonly [number, number] = [
    integer(scores[0], `${path}.teamScores[0]`, 0, MAX_U16),
    integer(scores[1], `${path}.teamScores[1]`, 0, MAX_U16),
  ];
  // -1: undecided, or a draw. A slot in ffa, a team in tdm.
  const winner = integer(o.winner, `${path}.winner`, -1, mode === 'tdm' ? 1 : MAX_PLAYERS - 1);
  return { phase: phase as MatchPhase, ticksLeft, matchIndex, arena, teamScores, winner };
}

function room(value: unknown, path: string, codes: Set<string>, tokens: Set<string>): SavedRoom {
  const o = object(value, path, ROOM_KEYS);
  const code = o.code;
  if (!isRoomCode(code) || codes.has(code)) bad(`${path}.code`, 'a room code used once');
  codes.add(code);
  const isPrivate = o.isPrivate;
  if (typeof isPrivate !== 'boolean') bad(`${path}.isPrivate`, 'true or false');
  const mode = o.mode;
  if (!isMatchMode(mode)) bad(`${path}.mode`, "'ffa' or 'tdm'");
  const seed = integer(o.seed, `${path}.seed`, 0, MAX_U32);
  const tick = integer(o.tick, `${path}.tick`, 0, MAX_U32);
  const saved = match(o.match, `${path}.match`, mode);
  const list = o.seats;
  if (!Array.isArray(list) || list.length < 1 || list.length > MAX_PLAYERS) {
    bad(`${path}.seats`, `a list of 1..${MAX_PLAYERS} seats`);
  }
  const slots = new Set<number>();
  const seats = list.map((s, i) => seat(s, `${path}.seats[${i}]`, mode, slots, tokens));
  return { code, isPrivate, mode, seed, tick, match: saved, seats };
}

function savedRooms(value: unknown, check: StateCheck): SavedRooms {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) bad('it', 'an object');
  const format = (value as { format?: unknown }).format;
  if (format !== SAVED_ROOMS_FORMAT) {
    throw new ShapeError(`its format is ${JSON.stringify(format)}, not ${SAVED_ROOMS_FORMAT}`);
  }
  const o = object(value, 'file', FILE_KEYS);
  const version = o.version;
  if (typeof version !== 'string' || version.length < 1 || version.length > 64) {
    bad('version', 'a version');
  }
  if (o.world !== check.world) throw new ShapeError('it was saved on another collision world');
  const savedAt = integer(o.savedAt, 'savedAt', 0, Number.MAX_SAFE_INTEGER);
  const age = check.now - savedAt;
  const maxAgeMs = check.maxAgeMs ?? STATE_FILE_MAX_AGE_MS;
  if (age > maxAgeMs) {
    throw new ShapeError(`it was saved ${seconds(age)} ago, more than ${seconds(maxAgeMs)}`);
  }
  if (age < -MAX_CLOCK_SKEW_MS) throw new ShapeError(`it is dated ${seconds(-age)} in the future`);
  const list = o.rooms;
  if (!Array.isArray(list) || list.length > MAX_SAVED_ROOMS) {
    bad('rooms', `a list of at most ${MAX_SAVED_ROOMS} rooms`);
  }
  const codes = new Set<string>();
  const tokens = new Set<string>();
  const rooms = list.map((r, i) => room(r, `rooms[${i}]`, codes, tokens));
  return { format: SAVED_ROOMS_FORMAT, version, world: check.world, savedAt, rooms };
}

/** Checks a state file's text. The reason, on failure, is one line for the log. */
export function parseSavedRooms(text: string, check: StateCheck): ParsedState {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'it is not JSON' };
  }
  try {
    return { ok: true, state: savedRooms(json, check) };
  } catch (err) {
    if (err instanceof ShapeError) return { ok: false, reason: err.message };
    throw err;
  }
}

function errorCode(err: unknown): string | undefined {
  return (err as NodeJS.ErrnoException | null)?.code;
}

function message(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/** Renames `file` to `<file>.used`, or deletes it; returns why neither worked, or null. */
function moveAside(file: string): string | null {
  try {
    renameSync(file, `${file}.used`);
    return null;
  } catch (err) {
    try {
      unlinkSync(file);
      return null;
    } catch {
      return message(err);
    }
  }
}

/** Where `writeStateFile` and `writeStateFileAsync` write before the rename. */
function tempFile(file: string, pid: number): string {
  return `${file}.${pid}.tmp`;
}

/**
 * Deletes the temporary files of writes that never finished (the server was killed midway). Only
 * one server uses a state file and a write takes milliseconds, so at startup any is left over.
 */
function removeLeftovers(file: string): void {
  const dir = dirname(file);
  const prefix = `${basename(file)}.`;
  let names: string[];
  try {
    names = readdirSync(dir);
  } catch {
    return;
  }
  for (const name of names) {
    if (!name.startsWith(prefix) || !TEMP_SUFFIX.test(name.slice(prefix.length))) continue;
    const path = join(dir, name);
    try {
      if (lstatSync(path).isFile()) unlinkSync(path);
    } catch {
      // Left for the next start.
    }
  }
}

/** Flushes a folder's entries to disk, so a rename in it outlasts a host crash. */
function syncFolder(dir: string): void {
  try {
    const fd = openSync(dir, 'r');
    try {
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
  } catch {
    // Not every platform can open or flush a folder (Windows can't); the rename stands anyway.
  }
}

/**
 * Takes the state file for a restore: reads it, moves it aside to `<file>.used` (deletes it if it
 * can't be renamed), and only then checks it. 'none' when there is no file. 'refused', with a
 * reason for the log, when it can't be used, including when it can't be moved aside: a crash
 * during the restore would then restore it again on every start. Anything but a regular file is
 * refused untouched. Temporary files that killed writes left beside it are deleted.
 */
export function takeStateFile(file: string, check: StateCheck): TakenState {
  let info: Stats | undefined;
  try {
    info = lstatSync(file);
  } catch (err) {
    if (errorCode(err) !== 'ENOENT') {
      return { kind: 'refused', reason: `it can't be checked: ${message(err)}` };
    }
  }
  // Only a regular file is read or moved aside: `STATE_FILE=.` names the server's own folder.
  if (info !== undefined && !info.isFile()) {
    const what = info.isDirectory() ? 'a folder' : 'not a regular file';
    return { kind: 'refused', reason: `it is ${what}, so it was left as it is` };
  }
  removeLeftovers(file);
  if (info === undefined) return { kind: 'none' };
  let text: string | null = null;
  let unreadable: string | null = null;
  if (info.size > MAX_FILE_BYTES) {
    unreadable = `it is larger than ${MAX_FILE_BYTES} bytes`;
  } else {
    try {
      text = readFileSync(file, 'utf8');
    } catch (err) {
      unreadable = `it can't be read: ${message(err)}`;
    }
  }
  const stuck = moveAside(file);
  if (stuck !== null) return { kind: 'refused', reason: `it can't be moved aside: ${stuck}` };
  if (text === null) return { kind: 'refused', reason: unreadable ?? 'it is empty' };
  const parsed = parseSavedRooms(text, check);
  return parsed.ok
    ? { kind: 'ok', state: parsed.state }
    : { kind: 'refused', reason: parsed.reason };
}

/**
 * Deletes `<file>.used`, for after a restore that opened every room in it: the rooms run again,
 * and its Resume tokens needn't stay on disk. Anything there but a regular file isn't one the
 * server made and is left as it is. Returns why the file couldn't be deleted, or null.
 */
export function dropUsedStateFile(file: string): string | null {
  const used = `${file}.used`;
  try {
    if (lstatSync(used).isFile()) unlinkSync(used);
    return null;
  } catch (err) {
    return errorCode(err) === 'ENOENT' ? null : message(err);
  }
}

/** A state file's text: compact JSON and a newline. */
export function stateFileText(state: SavedRooms): string {
  return `${JSON.stringify(state)}\n`;
}

/**
 * Writes `state` to `file` atomically: to `<file>.<pid>.tmp` with mode 600, flushed to disk, then
 * renamed over `file`, and the folder flushed so the rename outlasts a host crash. Throws on
 * failure and leaves no temporary file behind. The drain's write.
 */
export function writeStateFile(file: string, state: SavedRooms): void {
  const tmp = tempFile(file, process.pid);
  try {
    rmSync(tmp, { force: true });
    const fd = openSync(tmp, 'wx', 0o600);
    try {
      writeFileSync(fd, stateFileText(state));
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
    renameSync(tmp, file);
  } catch (err) {
    try {
      rmSync(tmp, { force: true });
    } catch {
      // The write's own error is the one worth reporting.
    }
    throw err;
  }
  syncFolder(dirname(file));
}

/** `syncFolder` off the main thread. */
async function syncFolderAsync(dir: string): Promise<void> {
  try {
    const handle = await open(dir, 'r');
    try {
      await handle.sync();
    } finally {
      await handle.close();
    }
  } catch {
    // As in syncFolder: the rename stands anyway.
  }
}

/**
 * `writeStateFile` for the autosave, with the disk work (write, flush, rename) off the main
 * thread; `text` is `stateFileText`'s. It uses the same temporary file, so never run it alongside
 * another write to `file`: the autosave runs one at a time and waits for it before a drain
 * writes. Rejects on failure and leaves no temporary file behind.
 */
export async function writeStateFileAsync(file: string, text: string): Promise<void> {
  const tmp = tempFile(file, process.pid);
  try {
    await rm(tmp, { force: true });
    const handle = await open(tmp, 'wx', 0o600);
    try {
      await handle.writeFile(text);
      await handle.sync();
    } finally {
      await handle.close();
    }
    await rename(tmp, file);
  } catch (err) {
    // The write's own error is the one worth reporting.
    await rm(tmp, { force: true }).catch(() => {});
    throw err;
  }
  await syncFolderAsync(dirname(file));
}

/**
 * Deletes the state file, as the autosave does once nobody is in a room. Anything there but a
 * regular file isn't one the server made and is left as it is. Returns why the file couldn't be
 * deleted, or null (also when there was none).
 */
export function removeStateFile(file: string): string | null {
  try {
    if (lstatSync(file).isFile()) unlinkSync(file);
    return null;
  } catch (err) {
    return errorCode(err) === 'ENOENT' ? null : message(err);
  }
}

/** What the autosave reads and where it writes; see `startAutosave`. */
export interface AutosaveOptions {
  /** The state file (`STATE_FILE`). */
  readonly file: string;
  /**
   * The rooms with people in them (`Rooms.save`). `periodic` is true for the autosave's own
   * writes, which leave out restored rooms nobody has come back to, and false for the check when
   * it stops.
   */
  readonly save: (periodic: boolean) => readonly SavedRoom[];
  /** The loaded collision world's hash, for the file. */
  readonly world: string;
  /** This server's version, for the file. */
  readonly version: string;
  /** Write at least this often while anyone is in a room (`STATE_SAVE_S`); above 0. */
  readonly intervalMs: number;
  /** How often to look at the rooms. Default `AUTOSAVE_CHECK_MS`. */
  readonly checkMs?: number;
  /** How often to log what the writes cost, while there were any. Default a minute; 0 never. */
  readonly logMs?: number;
  readonly log: Logger;
  /** Timers and monotonic time. Default `systemClock`. */
  readonly clock?: TickerClock;
  /** Wall-clock milliseconds, for `savedAt`. Default `Date.now`. */
  readonly wallNow?: () => number;
  /** Writes the file. Default `writeStateFileAsync`; tests swap it. */
  readonly write?: (file: string, text: string) => Promise<void>;
}

/** The autosave's last write: when (wall clock), how large, and what it held. */
export interface AutosaveWrite {
  readonly savedAt: number;
  readonly bytes: number;
  readonly rooms: number;
  readonly seats: number;
}

/** What the autosave has done since it started. */
export interface AutosaveStats {
  /** Files written. */
  readonly saves: number;
  /** Writes that failed. */
  readonly failures: number;
  /** Times it deleted the file because nobody was in a room. */
  readonly removals: number;
  /** Null before the first write. */
  readonly last: AutosaveWrite | null;
  /** The file it wrote is still there (it hasn't deleted it since). */
  readonly onDisk: boolean;
}

export interface Autosave {
  /**
   * Stops for a drain: no more writes; waits for one in flight; then deletes the file if nobody
   * is in any room (`save(false)` is empty), so a drain with nothing to save leaves no file
   * behind. The drain's own write comes after. Never rejects; calling it again does nothing.
   */
  stop(): Promise<void>;
  stats(): AutosaveStats;
  /** One line for the console's `status` command. */
  describe(): string;
}

/**
 * Every seat's room, slot and token: when it changes, the file must change with it. The autosave
 * compares it at every check; exported for the cost test.
 */
export function seatKey(rooms: readonly SavedRoom[]): string {
  let key = '';
  for (const r of rooms) {
    key += r.code;
    for (const s of r.seats) key += ` ${s.slot}:${s.token}`;
    key += ';';
  }
  return key;
}

function seatCount(rooms: readonly SavedRoom[]): number {
  let n = 0;
  for (const r of rooms) n += r.seats.length;
  return n;
}

function kilobytes(bytes: number): string {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

/**
 * Saves the rooms with people in them to the state file between drains, so the next process
 * restores them after a crash or a kill too. Every `checkMs` it takes `save(true)`; it writes
 * when `intervalMs` has passed since its last write, or at once when a seat was taken or freed
 * or got a new Resume token, since a token the file doesn't hold can't resume. Only the JSON is
 * made on the main thread; one write runs at a time, and a failed one is tried again at the next
 * change or interval. Once nobody is in a room it deletes the file it wrote. Errors are logged at
 * most once a minute, and what the writes cost once a minute while it made any.
 */
export function startAutosave(options: AutosaveOptions): Autosave {
  const { file, log, intervalMs } = options;
  const checkMs = options.checkMs ?? AUTOSAVE_CHECK_MS;
  const clock = options.clock ?? systemClock;
  const wallNow = options.wallNow ?? Date.now;
  const write = options.write ?? writeStateFileAsync;
  const logMs = options.logMs ?? AUTOSAVE_LOG_MS;

  let stopped = false;
  let stopping: Promise<void> | null = null;
  let inFlight: Promise<void> | null = null;
  let onDisk = false;
  let lastKey = '';
  let lastWriteAt = Number.NEGATIVE_INFINITY;
  let saves = 0;
  let failures = 0;
  let removals = 0;
  let last: AutosaveWrite | null = null;
  // Whether the last write failed (cleared once nobody is in a room), for `describe`.
  let lastFailed = false;
  let lastErrorAt = Number.NEGATIVE_INFINITY;
  let heldBack = 0;
  // Since the last cost line: checks and their main-thread time, writes and their times.
  let checks = 0;
  let checkMsSum = 0;
  let writes = 0;
  let mainMsSum = 0;
  let mainMsMax = 0;
  let writeMsSum = 0;
  let writeMsMax = 0;

  function report(what: string, why: unknown): void {
    const now = clock.now();
    if (now - lastErrorAt < AUTOSAVE_ERROR_LOG_MS) {
      heldBack++;
      return;
    }
    lastErrorAt = now;
    const more = heldBack > 0 ? `; ${heldBack} more since the last one logged` : '';
    heldBack = 0;
    log.error(`${what}: ${message(why)}${more}`);
  }

  function remove(): void {
    const why = removeStateFile(file);
    if (why !== null) {
      report(`state file ${file} not deleted`, why);
      return;
    }
    onDisk = false;
    removals++;
    log.info(`nobody is in a room: deleted ${file}`);
  }

  function check(): void {
    if (stopped || inFlight !== null) return;
    const started = performance.now();
    let rooms: readonly SavedRoom[];
    try {
      rooms = options.save(true);
    } catch (err) {
      report(`state file ${file} not written: the rooms couldn't be saved`, err);
      return;
    }
    if (rooms.length === 0) {
      lastKey = '';
      lastFailed = false;
      if (onDisk) remove();
      return;
    }
    const key = seatKey(rooms);
    const now = clock.now();
    // Half a check of slack: Node's timers run on a whole-millisecond loop clock, so a check often
    // comes a fraction of a millisecond short of a second after the last, and a write due on it
    // would otherwise wait a whole check more.
    if (key === lastKey && now - lastWriteAt < intervalMs - checkMs / 2) {
      checks++;
      checkMsSum += performance.now() - started;
      return;
    }
    const state: SavedRooms = {
      format: SAVED_ROOMS_FORMAT,
      version: options.version,
      world: options.world,
      savedAt: wallNow(),
      rooms,
    };
    const text = stateFileText(state);
    const record: AutosaveWrite = {
      savedAt: state.savedAt,
      bytes: Buffer.byteLength(text),
      rooms: rooms.length,
      seats: seatCount(rooms),
    };
    const mainMs = performance.now() - started;
    checks++;
    checkMsSum += mainMs;
    // Taken before the write ends, so a failing write is tried again at the next change or
    // interval, not every check.
    lastKey = key;
    lastWriteAt = now;
    const writeStarted = performance.now();
    inFlight = write(file, text)
      .then(
        () => {
          const writeMs = performance.now() - writeStarted;
          onDisk = true;
          lastFailed = false;
          saves++;
          last = record;
          writes++;
          mainMsSum += mainMs;
          mainMsMax = Math.max(mainMsMax, mainMs);
          writeMsSum += writeMs;
          writeMsMax = Math.max(writeMsMax, writeMs);
        },
        (err: unknown) => {
          failures++;
          lastFailed = true;
          report(`state file ${file} not written`, err);
        },
      )
      .finally(() => {
        inFlight = null;
      });
  }

  function logCost(): void {
    if (writes === 0 || last === null) return;
    log.info(
      `autosave: ${plural(writes, 'write')} in ${seconds(logMs)} ` +
        `(last ${plural(last.rooms, 'room')}, ${plural(last.seats, 'seat')}, ` +
        `${kilobytes(last.bytes)}); main thread ${(mainMsSum / writes).toFixed(2)} ms a write ` +
        `(${mainMsMax.toFixed(2)} max), ${(checkMsSum / Math.max(1, checks)).toFixed(2)} ms a ` +
        `check; disk ${(writeMsSum / writes).toFixed(1)} ms a write ` +
        `(${writeMsMax.toFixed(1)} max)`,
    );
    checks = 0;
    checkMsSum = 0;
    writes = 0;
    mainMsSum = 0;
    mainMsMax = 0;
    writeMsSum = 0;
    writeMsMax = 0;
  }

  const stopChecks = every(clock, checkMs, check);
  const stopLogging = logMs > 0 ? every(clock, logMs, logCost) : null;

  async function finish(): Promise<void> {
    stopped = true;
    stopChecks();
    stopLogging?.();
    if (inFlight !== null) await inFlight;
    if (!onDisk) return;
    try {
      if (options.save(false).length === 0) remove();
    } catch (err) {
      log.error(`state file ${file}: the rooms couldn't be saved: ${message(err)}`);
    }
  }

  return {
    stop() {
      stopping ??= finish();
      return stopping;
    },
    stats: () => ({ saves, failures, removals, last, onDisk }),
    describe() {
      const head = `autosave every ${seconds(intervalMs)}`;
      const failed = failures > 0 ? `; ${plural(failures, 'write')} failed` : '';
      if (stopped) return `${head}: stopped${failed}`;
      if (!onDisk || last === null) {
        const why = lastFailed ? 'the last write failed' : 'no rooms to save';
        return `${head}: no file (${why})${failed}`;
      }
      const age = seconds(Math.max(0, wallNow() - last.savedAt));
      return (
        `${head}: last saved ${age} ago, ${plural(last.rooms, 'room')} with ` +
        `${plural(last.seats, 'seat')}, ${kilobytes(last.bytes)}${failed}`
      );
    },
  };
}
