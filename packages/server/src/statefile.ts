/**
 * The state file: how rooms outlive a restart (a deploy, or the panel's restart button).
 *
 * On drain the server writes every room with people in it (`SavedRooms`, contracts.ts) to the
 * file `STATE_FILE` names, before any socket closes with 1012. The next process takes the file
 * once at startup, before it handles any connection. It first moves the file aside to
 * `<file>.used`, so a restore that crashes the server can't happen again on the next start, and
 * only then checks it and opens the rooms again. Anything there but a regular file (a folder, a
 * link) is refused and left as it is. Once every room in it is open again, `<file>.used` is
 * deleted, since it holds Resume tokens; after a refused file, a room that wasn't restored or a
 * failed restore it stays, for a post-mortem.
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
import { open as openAsync, rename as renameAsync, rm as rmAsync } from 'node:fs/promises';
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

/** `STATE_FILE`'s default, in the base folder (next to server.mjs on DanBot). */
export const DEFAULT_STATE_FILE = 'rooms-state.json';
/**
 * An older state file isn't restored. By then the clients have stopped retrying (they keep trying
 * for about 90 s after the 1012) and the rooms would only wait out their holds.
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

/** Where `writeStateFile` writes before the rename. */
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

/**
 * Deletes `file` when a periodic checkpoint finds zero rooms with human seats left, so a later
 * crash cannot resurrect rooms everyone already left. Anything there but a regular file is left
 * untouched. Returns why the file couldn't be deleted, or null.
 */
export function dropStateFile(file: string): string | null {
  try {
    if (lstatSync(file).isFile()) unlinkSync(file);
    return null;
  } catch (err) {
    return errorCode(err) === 'ENOENT' ? null : message(err);
  }
}

async function syncFolderAsync(dir: string): Promise<void> {
  try {
    const fh = await openAsync(dir, 'r');
    try {
      await fh.sync();
    } finally {
      await fh.close();
    }
  } catch {
    // Not every platform can open or flush a folder; the rename stands anyway.
  }
}

/**
 * Writes `state` to `file` atomically without blocking the 60 Hz tick loop on disk I/O:
 * serializes `state`, writes `<file>.<pid>.tmp` with mode 600, flushes it, renames it over `file`,
 * and flushes the parent folder. Leaves no temporary file behind on failure.
 */
export async function writeStateFileAsync(file: string, state: SavedRooms): Promise<void> {
  const payload = `${JSON.stringify(state)}\n`;
  const tmp = tempFile(file, process.pid);
  try {
    await rmAsync(tmp, { force: true });
    const fh = await openAsync(tmp, 'wx', 0o600);
    try {
      await fh.writeFile(payload, 'utf8');
      await fh.sync();
    } finally {
      await fh.close();
    }
    await renameAsync(tmp, file);
  } catch (err) {
    try {
      await rmAsync(tmp, { force: true });
    } catch {
      // Report the original write/rename failure.
    }
    throw err;
  }
  await syncFolderAsync(dirname(file));
}

/**
 * Writes `state` to `file` atomically: to `<file>.<pid>.tmp` with mode 600, flushed to disk, then
 * renamed over `file`, and the folder flushed so the rename outlasts a host crash. Throws on
 * failure and leaves no temporary file behind.
 */
export function writeStateFile(file: string, state: SavedRooms): void {
  const tmp = tempFile(file, process.pid);
  try {
    rmSync(tmp, { force: true });
    const fd = openSync(tmp, 'wx', 0o600);
    try {
      writeFileSync(fd, `${JSON.stringify(state)}\n`);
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
