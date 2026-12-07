import { spawn } from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  CloseCode,
  PROTOCOL_VERSION,
  ROOM_CODE_ALPHABET,
  type RosterEntry,
} from '@folktown/shared/net';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WebSocket } from 'ws';
import { loadConfig } from '../src/config.ts';
import {
  createStubRoomFactory,
  type RoomFactory,
  type SavedRoom,
  type SavedRooms,
  type SavedSeat,
} from '../src/contracts.ts';
import { silentLogger } from '../src/log.ts';
import { RESTORE_HOLD_MS } from '../src/rooms.ts';
import { type RunningServer, STATE_CHECKPOINT_MS, startServer } from '../src/server.ts';
import {
  dropStateFile,
  dropUsedStateFile,
  parseSavedRooms,
  STATE_FILE_MAX_AGE_MS,
  takeStateFile,
  writeStateFile,
  writeStateFileAsync,
} from '../src/statefile.ts';
import type { TickerClock } from '../src/ticker.ts';

const WORLD = 'ab'.repeat(32);
const NOW = 1_796_000_000_000;
const CHECK = { now: NOW, world: WORLD };
const TOKENS = [
  'aaaaaaaaaaaaaaaaaaaaaaaa',
  'bbbbbbbbbbbbbbbbbbbbbbbb',
  'cccccccccccccccccccccccc',
] as const;

/** A good file: a public tdm room with two people and a private ffa room with one. */
function state(overrides: Partial<SavedRooms> = {}): SavedRooms {
  return {
    format: 1,
    version: 'abc1234',
    world: WORLD,
    savedAt: NOW - 10_000,
    rooms: [
      {
        code: 'ABC234',
        isPrivate: false,
        mode: 'tdm',
        seed: 123_456_789,
        tick: 2404,
        match: {
          phase: 'live',
          ticksLeft: 34_496,
          matchIndex: 0,
          arena: 'third-west',
          teamScores: [3, 5],
          winner: -1,
        },
        seats: [
          { slot: 0, token: TOKENS[0], name: 'Anna', team: 0, eliminations: 3, timesEliminated: 1 },
          {
            slot: 3,
            token: TOKENS[1],
            name: 'Boris',
            team: 1,
            eliminations: 1,
            timesEliminated: 2,
          },
        ],
      },
      {
        code: 'XYZ789',
        isPrivate: true,
        mode: 'ffa',
        seed: 7,
        tick: 0xffff_fff0,
        match: {
          phase: 'scoreboard',
          ticksLeft: 600,
          matchIndex: 4,
          arena: 'mall',
          teamScores: [0, 0],
          winner: 2,
        },
        seats: [
          {
            slot: 2,
            token: TOKENS[2],
            name: 'Çağla (2)',
            team: null,
            eliminations: 25,
            timesEliminated: 0,
          },
        ],
      },
    ],
    ...overrides,
  };
}

type Path = readonly (string | number)[];

/** The good file as text, with the value at `path` replaced, or removed for `undefined`. */
function edited(path: Path, value: unknown): string {
  const json = JSON.parse(JSON.stringify(state())) as Record<string | number, unknown>;
  let node = json;
  for (const key of path.slice(0, -1)) node = node[key] as Record<string | number, unknown>;
  const last = path[path.length - 1] as string | number;
  if (value === undefined) Reflect.deleteProperty(node, last);
  else node[last] = value;
  return JSON.stringify(json);
}

/** Why `text` is refused; fails the test if it is accepted. */
function refusal(text: string, check: Parameters<typeof parseSavedRooms>[1] = CHECK): string {
  const parsed = parseSavedRooms(text, check);
  if (parsed.ok) throw new Error('the file was accepted');
  return parsed.reason;
}

describe('parseSavedRooms', () => {
  it('accepts a good file as it was saved', () => {
    expect(parseSavedRooms(JSON.stringify(state()), CHECK)).toEqual({ ok: true, state: state() });
    expect(parseSavedRooms(JSON.stringify(state({ rooms: [] })), CHECK)).toEqual({
      ok: true,
      state: state({ rooms: [] }),
    });
  });

  it('refuses a file older than 2 minutes, or dated more than 5 s ahead', () => {
    const at = (savedAt: number) => JSON.stringify(state({ savedAt }));
    expect(STATE_FILE_MAX_AGE_MS).toBe(120_000);
    expect(parseSavedRooms(at(NOW - 120_000), CHECK).ok).toBe(true);
    expect(refusal(at(NOW - 121_000))).toBe('it was saved 121 s ago, more than 120 s');
    expect(parseSavedRooms(at(NOW + 5000), CHECK).ok).toBe(true);
    expect(refusal(at(NOW + 6000))).toBe('it is dated 6 s in the future');
    expect(refusal(at(NOW - 31_000), { ...CHECK, maxAgeMs: 30_000 })).toBe(
      'it was saved 31 s ago, more than 30 s',
    );
  });

  it('refuses another world, another format, and text that is not a file', () => {
    expect(refusal(edited(['world'], 'cd'.repeat(32)))).toBe(
      'it was saved on another collision world',
    );
    expect(refusal(edited(['format'], 2))).toBe('its format is 2, not 1');
    expect(refusal(edited(['format'], undefined))).toBe('its format is undefined, not 1');
    expect(refusal('{"format":1,')).toBe('it is not JSON');
    expect(refusal('')).toBe('it is not JSON');
    expect(refusal('[]')).toBe('it is not an object');
    expect(refusal('null')).toBe('it is not an object');
  });

  it.each<[string, Path, unknown, string]>([
    ['an unknown file key', ['extra'], 1, 'file.extra is not a known key'],
    ['a missing file key', ['version'], undefined, 'file.version is missing'],
    ['an unknown room key', ['rooms', 0, 'bots'], [], 'rooms[0].bots is not a known key'],
    ['a missing room key', ['rooms', 1, 'seed'], undefined, 'rooms[1].seed is missing'],
    [
      'a missing match key',
      ['rooms', 0, 'match', 'winner'],
      undefined,
      'rooms[0].match.winner is missing',
    ],
    [
      'an unknown seat key',
      ['rooms', 0, 'seats', 1, 'ip'],
      '198.51.100.7',
      'rooms[0].seats[1].ip is not a known key',
    ],
    [
      'a missing seat key',
      ['rooms', 1, 'seats', 0, 'team'],
      undefined,
      'rooms[1].seats[0].team is missing',
    ],
    ['an empty version', ['version'], '', 'version is not a version'],
    ['a long version', ['version'], 'v'.repeat(65), 'version is not a version'],
    [
      'a fractional savedAt',
      ['savedAt'],
      NOW - 0.5,
      'savedAt is not an integer in 0..9007199254740991',
    ],
    ['rooms as an object', ['rooms'], {}, 'rooms is not a list of at most 1000 rooms'],
    ['too many rooms', ['rooms'], Array(1001).fill(0), 'rooms is not a list of at most 1000 rooms'],
    ['a room that is not an object', ['rooms', 1], 'XYZ789', 'rooms[1] is not an object'],
    [
      'a lower-case code',
      ['rooms', 0, 'code'],
      'abc234',
      'rooms[0].code is not a room code used once',
    ],
    [
      'a code used twice',
      ['rooms', 1, 'code'],
      'ABC234',
      'rooms[1].code is not a room code used once',
    ],
    [
      'isPrivate as a string',
      ['rooms', 0, 'isPrivate'],
      'no',
      'rooms[0].isPrivate is not true or false',
    ],
    ['an unknown mode', ['rooms', 0, 'mode'], 'ctf', "rooms[0].mode is not 'ffa' or 'tdm'"],
    [
      'a negative seed',
      ['rooms', 0, 'seed'],
      -1,
      'rooms[0].seed is not an integer in 0..4294967295',
    ],
    [
      'a tick past u32',
      ['rooms', 0, 'tick'],
      2 ** 32,
      'rooms[0].tick is not an integer in 0..4294967295',
    ],
    [
      'an unknown phase',
      ['rooms', 0, 'match', 'phase'],
      'overtime',
      "rooms[0].match.phase is not 'warmup', 'live' or 'scoreboard'",
    ],
    [
      'a phase longer than a day',
      ['rooms', 0, 'match', 'ticksLeft'],
      24 * 3600 * 60 + 1,
      'rooms[0].match.ticksLeft is not an integer in 0..5184000',
    ],
    [
      'a negative match index',
      ['rooms', 0, 'match', 'matchIndex'],
      -1,
      'rooms[0].match.matchIndex is not an integer in 0..4294967295',
    ],
    [
      'an arena name',
      ['rooms', 0, 'match', 'arena'],
      'Third West',
      'rooms[0].match.arena is not an arena id',
    ],
    [
      'one team score',
      ['rooms', 0, 'match', 'teamScores'],
      [3],
      'rooms[0].match.teamScores is not two scores',
    ],
    [
      'a score past u16',
      ['rooms', 0, 'match', 'teamScores'],
      [3, 65_536],
      'rooms[0].match.teamScores[1] is not an integer in 0..65535',
    ],
    [
      'a third team winning tdm',
      ['rooms', 0, 'match', 'winner'],
      2,
      'rooms[0].match.winner is not an integer in -1..1',
    ],
    [
      'slot 16 winning ffa',
      ['rooms', 1, 'match', 'winner'],
      16,
      'rooms[1].match.winner is not an integer in -1..15',
    ],
    ['no seats', ['rooms', 0, 'seats'], [], 'rooms[0].seats is not a list of 1..16 seats'],
    [
      '17 seats',
      ['rooms', 0, 'seats'],
      Array(17).fill(0),
      'rooms[0].seats is not a list of 1..16 seats',
    ],
    [
      'a slot taken twice',
      ['rooms', 0, 'seats', 1, 'slot'],
      0,
      'rooms[0].seats[1].slot is not a slot free in its room',
    ],
    [
      'slot 16',
      ['rooms', 0, 'seats', 0, 'slot'],
      16,
      'rooms[0].seats[0].slot is not an integer in 0..15',
    ],
    [
      'a malformed token',
      ['rooms', 0, 'seats', 0, 'token'],
      'not a token!',
      'rooms[0].seats[0].token is not a resume token used once',
    ],
    [
      'a token used twice',
      ['rooms', 1, 'seats', 0, 'token'],
      TOKENS[0],
      'rooms[1].seats[0].token is not a resume token used once',
    ],
    [
      'a one-letter name',
      ['rooms', 0, 'seats', 0, 'name'],
      'A',
      'rooms[0].seats[0].name is not a name of 2..16 characters',
    ],
    [
      'a 17-letter name',
      ['rooms', 0, 'seats', 0, 'name'],
      'n'.repeat(17),
      'rooms[0].seats[0].name is not a name of 2..16 characters',
    ],
    [
      'a number as a name',
      ['rooms', 0, 'seats', 0, 'name'],
      42,
      'rooms[0].seats[0].name is not a name of 2..16 characters',
    ],
    [
      'no team in tdm',
      ['rooms', 0, 'seats', 0, 'team'],
      null,
      'rooms[0].seats[0].team is not 0 or 1 (tdm)',
    ],
    [
      'a team in ffa',
      ['rooms', 1, 'seats', 0, 'team'],
      0,
      'rooms[1].seats[0].team is not null (ffa)',
    ],
    [
      'eliminations past u16',
      ['rooms', 0, 'seats', 0, 'eliminations'],
      65_536,
      'rooms[0].seats[0].eliminations is not an integer in 0..65535',
    ],
    [
      'negative times eliminated',
      ['rooms', 0, 'seats', 1, 'timesEliminated'],
      -1,
      'rooms[0].seats[1].timesEliminated is not an integer in 0..65535',
    ],
  ])('refuses the whole file for %s', (_, path, value, reason) => {
    expect(refusal(edited(path, value))).toBe(reason);
  });

  it('never quotes a token in a reason, since tokens are secrets', () => {
    const secret = 'a secret with spaces, so not a token';
    for (const text of [
      edited(['rooms', 0, 'seats', 0, 'token'], secret),
      edited(['rooms', 1, 'seats', 0, 'token'], TOKENS[0]),
      edited(['rooms', 0, 'seats', 1, 'token'], TOKENS[0]),
    ]) {
      const reason = refusal(text);
      for (const token of [secret, ...TOKENS]) expect(reason).not.toContain(token);
    }
  });

  it('counts a name in characters, not UTF-16 units', () => {
    const name = '𝔸'.repeat(16);
    expect(name).toHaveLength(32);
    expect(parseSavedRooms(edited(['rooms', 0, 'seats', 0, 'name'], name), CHECK).ok).toBe(true);
    expect(refusal(edited(['rooms', 0, 'seats', 0, 'name'], `${name}𝔸`))).toBe(
      'rooms[0].seats[0].name is not a name of 2..16 characters',
    );
  });
});

describe('the state file on disk', () => {
  let dir: string;
  let file: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'folktown-statefile-'));
    file = join(dir, 'rooms-state.json');
  });

  afterEach(() => {
    chmodSync(dir, 0o700);
    rmSync(dir, { recursive: true, force: true });
  });

  it('writes the file with mode 600, leaves no temporary file, and takes it back once', () => {
    writeStateFile(file, state());
    expect(statSync(file).mode & 0o777).toBe(0o600);
    expect(readdirSync(dir)).toEqual(['rooms-state.json']);
    expect(readFileSync(file, 'utf8')).toBe(`${JSON.stringify(state())}\n`);

    expect(takeStateFile(file, CHECK)).toEqual({ kind: 'ok', state: state() });
    expect(readdirSync(dir)).toEqual(['rooms-state.json.used']);
    expect(takeStateFile(file, CHECK)).toEqual({ kind: 'none' });
  });

  it('replaces an older file, and a temporary file a crashed write left', () => {
    writeStateFile(file, state({ version: 'first' }));
    writeFileSync(`${file}.${process.pid}.tmp`, 'half a file');
    writeStateFile(file, state({ version: 'second' }));
    expect(readdirSync(dir)).toEqual(['rooms-state.json']);
    expect(takeStateFile(file, CHECK)).toEqual({ kind: 'ok', state: state({ version: 'second' }) });
  });

  it('throws when it cannot write, leaving no temporary file behind', () => {
    expect(() => writeStateFile(join(dir, 'missing', 'rooms-state.json'), state())).toThrow(
      /ENOENT/,
    );
    expect(readdirSync(dir)).toEqual([]);
    // The rename fails: a folder is in the way.
    mkdirSync(file);
    expect(() => writeStateFile(file, state())).toThrow();
    expect(readdirSync(dir)).toEqual(['rooms-state.json']);
  });

  it('finds nothing when there is no file', () => {
    expect(takeStateFile(file, CHECK)).toEqual({ kind: 'none' });
    expect(readdirSync(dir)).toEqual([]);
  });

  it('moves a bad file aside before checking it, so it is tried only once', () => {
    writeFileSync(file, 'not json');
    expect(takeStateFile(file, CHECK)).toEqual({ kind: 'refused', reason: 'it is not JSON' });
    expect(readFileSync(`${file}.used`, 'utf8')).toBe('not json');
    expect(takeStateFile(file, CHECK)).toEqual({ kind: 'none' });

    writeStateFile(file, state({ savedAt: NOW - 200_000 }));
    expect(takeStateFile(file, CHECK)).toEqual({
      kind: 'refused',
      reason: 'it was saved 200 s ago, more than 120 s',
    });
    expect(readdirSync(dir)).toEqual(['rooms-state.json.used']);
  });

  it('refuses a file too large to read, unread', () => {
    writeFileSync(file, Buffer.alloc(8 * 1024 * 1024 + 1, 0x20));
    expect(takeStateFile(file, CHECK)).toEqual({
      kind: 'refused',
      reason: 'it is larger than 8388608 bytes',
    });
    expect(readdirSync(dir)).toEqual(['rooms-state.json.used']);
  });

  it('refuses a file it cannot read, and moves it aside', () => {
    writeStateFile(file, state());
    chmodSync(file, 0o000);
    const taken = takeStateFile(file, CHECK);
    expect(taken.kind).toBe('refused');
    expect(taken.kind === 'refused' && taken.reason).toMatch(/^it can't be read: EACCES/);
    expect(readdirSync(dir)).toEqual(['rooms-state.json.used']);
  });

  it('refuses a file it cannot move aside, rather than risk restoring it on every start', () => {
    writeStateFile(file, state());
    chmodSync(dir, 0o500);
    const taken = takeStateFile(file, CHECK);
    expect(taken.kind).toBe('refused');
    expect(taken.kind === 'refused' && taken.reason).toMatch(/^it can't be moved aside: EACCES/);
    expect(existsSync(file)).toBe(true);
  });

  it('refuses a folder or a link in its place, and leaves it as it is', () => {
    // STATE_FILE=. names the server's own folder.
    expect(takeStateFile(dir, CHECK)).toEqual({
      kind: 'refused',
      reason: 'it is a folder, so it was left as it is',
    });
    expect(existsSync(dir)).toBe(true);
    expect(existsSync(`${dir}.used`)).toBe(false);

    mkdirSync(file);
    expect(takeStateFile(file, CHECK).kind).toBe('refused');
    expect(readdirSync(dir)).toEqual(['rooms-state.json']);
    rmSync(file, { recursive: true });

    // A link isn't followed, even to a good file.
    const real = join(dir, 'real.json');
    writeStateFile(real, state());
    symlinkSync(real, file);
    expect(takeStateFile(file, CHECK)).toEqual({
      kind: 'refused',
      reason: 'it is not a regular file, so it was left as it is',
    });
    expect(readdirSync(dir).sort()).toEqual(['real.json', 'rooms-state.json']);
  });

  it('deletes the temporary files of killed writes at startup, and only those', () => {
    for (const name of ['rooms-state.json.4242.tmp', 'rooms-state.json.17.tmp']) {
      writeFileSync(join(dir, name), 'half a file');
    }
    // Not a temporary file of this state file, or not a file.
    writeFileSync(join(dir, 'rooms-state.json.x.tmp'), 'other');
    writeFileSync(join(dir, 'other.json.17.tmp'), 'other');
    mkdirSync(join(dir, 'rooms-state.json.99.tmp'));
    const kept = ['other.json.17.tmp', 'rooms-state.json.99.tmp', 'rooms-state.json.x.tmp'];
    expect(takeStateFile(file, CHECK)).toEqual({ kind: 'none' });
    expect(readdirSync(dir).sort()).toEqual(kept);

    writeStateFile(file, state());
    writeFileSync(join(dir, 'rooms-state.json.4242.tmp'), 'half a file');
    expect(takeStateFile(file, CHECK)).toEqual({ kind: 'ok', state: state() });
    expect(readdirSync(dir).sort()).toEqual([...kept, 'rooms-state.json.used'].sort());
  });

  it('deletes the used file after a restore, and only a regular file', () => {
    writeStateFile(file, state());
    expect(takeStateFile(file, CHECK).kind).toBe('ok');
    expect(dropUsedStateFile(file)).toBeNull();
    expect(readdirSync(dir)).toEqual([]);
    // Nothing to delete.
    expect(dropUsedStateFile(file)).toBeNull();

    // A folder or a link in its place isn't one the server made.
    mkdirSync(`${file}.used`);
    expect(dropUsedStateFile(file)).toBeNull();
    rmSync(`${file}.used`, { recursive: true });
    writeFileSync(join(dir, 'real.json'), 'kept');
    symlinkSync(join(dir, 'real.json'), `${file}.used`);
    expect(dropUsedStateFile(file)).toBeNull();
    expect(readdirSync(dir).sort()).toEqual(['real.json', 'rooms-state.json.used']);
    rmSync(`${file}.used`);

    // One it can't delete stays, and the reason goes to the log.
    writeFileSync(`${file}.used`, 'used');
    chmodSync(dir, 0o500);
    expect(dropUsedStateFile(file)).toMatch(/^EACCES/);
    expect(existsSync(`${file}.used`)).toBe(true);
  });

  it('writes asynchronously with mode 600, leaves no temporary file, and cleans up stale state files safely', async () => {
    await writeStateFileAsync(file, state());
    expect(statSync(file).mode & 0o777).toBe(0o600);
    expect(readdirSync(dir)).toEqual(['rooms-state.json']);
    expect(takeStateFile(file, CHECK)).toEqual({ kind: 'ok', state: state() });
    expect(dropUsedStateFile(file)).toBeNull();

    // Failure leaves no temporary file behind.
    await expect(
      writeStateFileAsync(join(dir, 'missing', 'rooms-state.json'), state()),
    ).rejects.toThrow(/ENOENT/);
    expect(readdirSync(dir)).toEqual([]);

    // `dropStateFile` removes only a regular state file, never `.used`, folders or symlinks.
    await writeStateFileAsync(file, state());
    writeFileSync(`${file}.used`, 'kept');
    expect(dropStateFile(file)).toBeNull();
    expect(readdirSync(dir)).toEqual(['rooms-state.json.used']);
    expect(dropStateFile(file)).toBeNull();
    rmSync(`${file}.used`);

    mkdirSync(file);
    expect(dropStateFile(file)).toBeNull();
    expect(existsSync(file)).toBe(true);
    rmSync(file, { recursive: true });
  });

  it('serializes and checkpoints 8 full rooms (128 seats) well within the 1 ms tick budget', async () => {
    const rooms: SavedRoom[] = [];
    for (let r = 0; r < 8; r++) {
      const code = Array.from(
        { length: 6 },
        (_, i) => ROOM_CODE_ALPHABET[(r * 3 + i) % ROOM_CODE_ALPHABET.length] ?? 'A',
      ).join('');
      const mode = r % 2 === 0 ? 'tdm' : 'ffa';
      const seats: SavedSeat[] = [];
      for (let s = 0; s < 16; s++) {
        const idx = r * 16 + s;
        const token = idx.toString(36).padStart(24, 'a');
        seats.push({
          slot: s,
          token,
          name: `Player_${r}_${s}`,
          team: mode === 'tdm' ? ((s % 2) as 0 | 1) : null,
          eliminations: (idx * 3) % 30,
          timesEliminated: (idx * 2) % 25,
        });
      }
      rooms.push({
        code,
        isPrivate: r % 3 === 0,
        mode,
        seed: 1000 + r,
        tick: 18_000 + r * 60,
        match: {
          phase: 'live',
          ticksLeft: 18_000,
          matchIndex: r,
          arena: 'mall',
          teamScores: mode === 'tdm' ? [24, 19] : [0, 0],
          winner: -1,
        },
        seats,
      });
    }
    const eightFullRooms = state({ rooms });
    const text = JSON.stringify(eightFullRooms);
    expect(Buffer.byteLength(text, 'utf8')).toBeLessThan(64 * 1024);
    expect(parseSavedRooms(text, CHECK)).toEqual({ ok: true, state: eightFullRooms });

    // Warm up and measure event-loop serialization cost across 50 runs.
    JSON.stringify(eightFullRooms);
    const iters = 50;
    const t0 = performance.now();
    for (let i = 0; i < iters; i++) {
      JSON.stringify(eightFullRooms);
    }
    const avgSerializeMs = (performance.now() - t0) / iters;
    expect(avgSerializeMs).toBeLessThan(1);

    await writeStateFileAsync(file, eightFullRooms);
    expect(takeStateFile(file, CHECK)).toEqual({ kind: 'ok', state: eightFullRooms });
  });
});

class FakeClock implements TickerClock {
  private time = 0;
  private nextId = 1;
  private readonly timers = new Map<number, { at: number; fn: () => void }>();

  now(): number {
    return this.time;
  }

  setTimeout(fn: () => void, ms: number): unknown {
    const id = this.nextId++;
    this.timers.set(id, { at: this.time + Math.max(0, ms), fn });
    return id;
  }

  clearTimeout(handle: unknown): void {
    this.timers.delete(handle as number);
  }

  advance(ms: number): void {
    const end = this.time + ms;
    while (true) {
      let dueId = -1;
      let dueAt = Number.POSITIVE_INFINITY;
      for (const [id, t] of this.timers) {
        if (t.at <= end && t.at < dueAt) {
          dueAt = t.at;
          dueId = id;
        }
      }
      if (dueId < 0) break;
      const entry = this.timers.get(dueId);
      this.timers.delete(dueId);
      this.time = dueAt;
      entry?.fn();
    }
    this.time = end;
  }
}

/** Wraps `createStubRoomFactory` so tests can bump eliminations and teamScores before a crash. */
function createScoringRoomFactory(
  scoreOverrides: Map<
    string,
    {
      teamScores?: [number, number];
      seats?: Record<number, { eliminations: number; timesEliminated: number }>;
    }
  >,
): RoomFactory {
  const base = createStubRoomFactory();
  return (options) => {
    const room = base(options);
    return {
      ...room,
      get tick() {
        return room.tick;
      },
      save() {
        const saved = room.save();
        const ov = scoreOverrides.get(options.code);
        if (!ov) return saved;
        return {
          ...saved,
          match: {
            ...saved.match,
            teamScores: ov.teamScores ?? saved.match.teamScores,
          },
          seats: saved.seats.map((s) => {
            const seatOv = ov.seats?.[s.slot];
            return seatOv ? { ...s, ...seatOv } : s;
          }),
        };
      },
    };
  };
}

class WsTestClient {
  readonly ws: WebSocket;
  readonly texts: Record<string, unknown>[] = [];
  closed: { code: number; reason: string } | null = null;
  readonly opened: Promise<boolean>;

  constructor(port: number) {
    this.ws = new WebSocket(`ws://127.0.0.1:${port}/`, { origin: 'http://localhost:5173' });
    this.ws.on('message', (data, isBinary) => {
      if (!isBinary) {
        this.texts.push(JSON.parse(data.toString()) as Record<string, unknown>);
      }
    });
    this.ws.on('close', (code, reason) => {
      this.closed = { code, reason: reason.toString() };
    });
    this.opened = new Promise((resolve) => {
      this.ws.once('open', () => resolve(true));
      this.ws.once('error', () => resolve(false));
    });
  }

  async join(overrides: Record<string, unknown> = {}): Promise<Record<string, unknown>> {
    expect(await this.opened).toBe(true);
    const before = this.texts.length;
    this.ws.send(
      JSON.stringify({
        t: 'hello',
        protocol: PROTOCOL_VERSION,
        build: 'dev',
        world: WORLD,
        name: 'Player',
        join: { kind: 'quick' },
        resume: null,
        ...overrides,
      }),
    );
    await vi.waitFor(() => {
      expect(this.texts.slice(before).some((m) => m.t === 'welcome')).toBe(true);
    });
    return this.texts.slice(before).find((m) => m.t === 'welcome') as Record<string, unknown>;
  }

  waitClosed(): Promise<{ code: number; reason: string }> {
    if (this.closed) return Promise.resolve(this.closed);
    return new Promise((resolve) => {
      this.ws.once('close', (code, reason) => resolve({ code, reason: reason.toString() }));
    });
  }
}

describe('periodic crash-safe server checkpoints (V-NET-039, V-OPS-009)', () => {
  let dir = '';
  let stateFile = '';
  const openSockets: WebSocket[] = [];
  let runningServer: RunningServer | undefined;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'folktown-checkpoint-'));
    stateFile = join(dir, 'rooms-state.json');
  });

  afterEach(async () => {
    for (const ws of openSockets.splice(0)) ws.terminate();
    await runningServer?.drain();
    runningServer = undefined;
    rmSync(dir, { recursive: true, force: true });
  });

  it('writes atomic checkpoints every 10 s on the server clock and clears stale checkpoints once all seats empty', async () => {
    expect(STATE_CHECKPOINT_MS).toBe(10_000);
    expect(RESTORE_HOLD_MS).toBe(60_000);

    const clock = new FakeClock();
    const overrides = new Map<
      string,
      {
        teamScores?: [number, number];
        seats?: Record<number, { eliminations: number; timesEliminated: number }>;
      }
    >();
    const srv = await startServer(
      loadConfig({ HOST: '127.0.0.1', SERVER_PORT: '0' }),
      silentLogger,
      {
        roomFactory: createScoringRoomFactory(overrides),
        worldHash: WORLD,
        clock,
        ticker: false,
        metricsLogMs: 0,
        seatHoldMs: 5_000,
        stateFile,
      },
    );
    runningServer = srv;

    const c = new WsTestClient(srv.port);
    openSockets.push(c.ws);
    const w = await c.join({
      name: 'Anna',
      join: { kind: 'create', private: false, mode: 'tdm' },
    });
    const code = w.room as string;
    overrides.set(code, {
      teamScores: [7, 4],
      seats: { [w.id as number]: { eliminations: 7, timesEliminated: 2 } },
    });

    // Before 10 s, no periodic checkpoint has fired yet.
    clock.advance(9_999);
    expect(existsSync(stateFile)).toBe(false);

    // At 10.0 s, the periodic checkpoint writes `rooms-state.json` atomically.
    clock.advance(1);
    await vi.waitFor(() => expect(existsSync(stateFile)).toBe(true));
    const snap1 = JSON.parse(readFileSync(stateFile, 'utf8')) as SavedRooms;
    expect(snap1.rooms).toHaveLength(1);
    expect(snap1.rooms[0]?.match.teamScores).toEqual([7, 4]);
    expect(snap1.rooms[0]?.seats[0]?.eliminations).toBe(7);

    // Scores advance at t = 14 s; at t = 20 s, checkpoint updates to the fresh scores.
    overrides.set(code, {
      teamScores: [12, 6],
      seats: { [w.id as number]: { eliminations: 12, timesEliminated: 3 } },
    });
    clock.advance(10_000);
    await vi.waitFor(() => {
      const snap2 = JSON.parse(readFileSync(stateFile, 'utf8')) as SavedRooms;
      expect(snap2.rooms[0]?.match.teamScores).toEqual([12, 6]);
      expect(snap2.rooms[0]?.seats[0]?.eliminations).toBe(12);
    });

    // Player disconnects and seat hold expires (`5_000 ms`), leaving 0 human seats; next 10 s
    // checkpoint deletes the stale `rooms-state.json`.
    c.ws.close();
    await c.waitClosed();
    clock.advance(6_000);
    srv.rooms.step();
    expect(srv.rooms.playerCount()).toBe(0);
    clock.advance(10_000);
    await vi.waitFor(() => expect(existsSync(stateFile)).toBe(false));
  });

  it('recovers 4 active rooms, codes, teams and scores after SIGKILL (kill -9) with no drain, holding seats 60 s', async () => {
    const serverModuleUrl = pathToFileURL(join(import.meta.dirname, '../src/server.ts')).href;
    const configModuleUrl = pathToFileURL(join(import.meta.dirname, '../src/config.ts')).href;
    const contractsModuleUrl = pathToFileURL(join(import.meta.dirname, '../src/contracts.ts')).href;
    const logModuleUrl = pathToFileURL(join(import.meta.dirname, '../src/log.ts')).href;

    const childScript = `
      import { startServer } from ${JSON.stringify(serverModuleUrl)};
      import { loadConfig } from ${JSON.stringify(configModuleUrl)};
      import { createStubRoomFactory } from ${JSON.stringify(contractsModuleUrl)};
      import { silentLogger } from ${JSON.stringify(logModuleUrl)};

      const base = createStubRoomFactory();
      const scoreByRoom = new Map();
      let roomIdx = 0;
      const presetScores = [
        { teamScores: [11, 8], elims: [6, 8] },
        { teamScores: [4, 15], elims: [4, 9] },
        { teamScores: [0, 0], elims: [14, 7] },
        { teamScores: [0, 0], elims: [19, 3] },
      ];

      const srv = await startServer(
        loadConfig({
          HOST: '127.0.0.1',
          SERVER_PORT: '0',
          MAX_ROOMS_PER_IP: '8',
          MAX_PRIVATE_ROOMS_PER_IP: '8',
          MAX_SOCKETS_PER_IP: '32',
          MAX_JOINS_PER_IP: '32',
        }),
        silentLogger,
        {
          roomFactory: (opts) => {
            const room = base(opts);
            const preset = presetScores[roomIdx++ % presetScores.length];
            scoreByRoom.set(opts.code, preset);
            return {
              ...room,
              get tick() { return room.tick; },
              save() {
                const s = room.save();
                const p = scoreByRoom.get(opts.code);
                return {
                  ...s,
                  match: { ...s.match, teamScores: p.teamScores },
                  seats: s.seats.map((seat, idx) => ({
                    ...seat,
                    eliminations: p.elims[idx] ?? seat.eliminations,
                    timesEliminated: idx + 1,
                  })),
                };
              },
            };
          },
          worldHash: ${JSON.stringify(WORLD)},
          metricsLogMs: 0,
          stateFile: ${JSON.stringify(stateFile)},
          checkpointIntervalMs: 150,
        },
      );
      process.stdout.write(JSON.stringify({ port: srv.port }) + '\\n');
    `;

    const child = spawn(process.execPath, ['--input-type=module', '-e', childScript], {
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    try {
      const childPort = await new Promise<number>((resolve, reject) => {
        let buf = '';
        let errBuf = '';
        child.stderr.on('data', (chunk) => {
          errBuf += chunk.toString();
        });
        child.stdout.on('data', (chunk) => {
          buf += chunk.toString();
          const nl = buf.indexOf('\n');
          if (nl >= 0) {
            resolve((JSON.parse(buf.slice(0, nl)) as { port: number }).port);
          }
        });
        child.once('exit', (code, signal) => {
          reject(new Error(`child exited early (${code ?? signal}): ${errBuf}`));
        });
      });

      const specs = [
        { mode: 'tdm', priv: false, names: ['Anna', 'Boris'], teamScores: [11, 8], elims: [6, 8] },
        { mode: 'tdm', priv: true, names: ['Clara', 'David'], teamScores: [4, 15], elims: [4, 9] },
        { mode: 'ffa', priv: false, names: ['Elena', 'Farid'], teamScores: [0, 0], elims: [14, 7] },
        { mode: 'ffa', priv: true, names: ['Grace', 'Henry'], teamScores: [0, 0], elims: [19, 3] },
      ] as const;

      interface JoinedRecord {
        code: string;
        priv: boolean;
        mode: 'tdm' | 'ffa';
        teamScores: readonly [number, number];
        players: {
          name: string;
          id: number;
          resume: string;
          elim: number;
          client: WsTestClient;
        }[];
      }

      const records: JoinedRecord[] = [];
      for (const spec of specs) {
        const c0 = new WsTestClient(childPort);
        openSockets.push(c0.ws);
        const w0 = await c0.join({
          name: spec.names[0],
          join: { kind: 'create', private: spec.priv, mode: spec.mode },
        });
        const code = w0.room as string;

        const c1 = new WsTestClient(childPort);
        openSockets.push(c1.ws);
        const w1 = await c1.join({
          name: spec.names[1],
          join: { kind: 'room', code },
        });

        records.push({
          code,
          priv: spec.priv,
          mode: spec.mode,
          teamScores: spec.teamScores,
          players: [
            {
              name: spec.names[0],
              id: w0.id as number,
              resume: w0.resume as string,
              elim: spec.elims[0],
              client: c0,
            },
            {
              name: spec.names[1],
              id: w1.id as number,
              resume: w1.resume as string,
              elim: spec.elims[1],
              client: c1,
            },
          ],
        });
      }

      // Wait for a periodic checkpoint that captures all 4 rooms (8 seats) with age <= 10 s.
      await vi.waitFor(() => {
        expect(existsSync(stateFile)).toBe(true);
        const checkpoint = JSON.parse(readFileSync(stateFile, 'utf8')) as SavedRooms;
        expect(checkpoint.rooms).toHaveLength(4);
        expect(Date.now() - checkpoint.savedAt).toBeLessThanOrEqual(STATE_CHECKPOINT_MS);
      });

      // Simulate hard crash (`kill -9` / SIGKILL): zero drain, zero 1012 close frames.
      const exitPromise = new Promise<{ code: number | null; signal: NodeJS.Signals | null }>(
        (resolve) => {
          child.once('exit', (code, signal) => resolve({ code, signal }));
        },
      );
      child.kill('SIGKILL');
      const exitInfo = await exitPromise;
      expect(exitInfo.signal).toBe('SIGKILL');

      for (const rec of records) {
        for (const pl of rec.players) {
          const closed = await pl.client.waitClosed();
          expect(closed.code).not.toBe(CloseCode.SERVER_RESTART);
        }
      }

      // Start fresh server on the same stateFile with a fake clock to verify 60 s restore hold.
      const recoveryClock = new FakeClock();
      const recovered = await startServer(
        loadConfig({
          HOST: '127.0.0.1',
          SERVER_PORT: '0',
          MAX_SOCKETS_PER_IP: '32',
          MAX_JOINS_PER_IP: '32',
        }),
        silentLogger,
        {
          roomFactory: createStubRoomFactory(),
          worldHash: WORLD,
          clock: recoveryClock,
          ticker: false,
          metricsLogMs: 0,
          stateFile,
        },
      );
      runningServer = recovered;

      expect(recovered.restored).toEqual({ rooms: 4, seats: 8, skipped: 0 });
      expect(readdirSync(dir)).toEqual([]);

      // Seats stay held across 59.999 s (`RESTORE_HOLD_MS = 60_000`).
      recoveryClock.advance(RESTORE_HOLD_MS - 1);
      recovered.rooms.step();
      expect(recovered.rooms.roomCount()).toBe(4);
      expect(recovered.rooms.playerCount()).toBe(8);

      // All 8 players reconnect with their pre-crash resume tokens into their exact rooms, seats,
      // teams and scores.
      for (const rec of records) {
        for (const pl of rec.players) {
          const reconnect = new WsTestClient(recovered.port);
          openSockets.push(reconnect.ws);
          const welcome = await reconnect.join({
            name: pl.name,
            join: { kind: 'room', code: rec.code },
            resume: pl.resume,
          });
          expect(welcome).toMatchObject({
            id: pl.id,
            room: rec.code,
            private: rec.priv,
          });
          const matchMsg = welcome.match as { mode: string; teamScores: [number, number] };
          expect(matchMsg.mode).toBe(rec.mode);
          expect(matchMsg.teamScores).toEqual(rec.teamScores);

          const roster = welcome.roster as RosterEntry[];
          const ownEntry = roster.find((r) => r.id === pl.id);
          expect(ownEntry).toMatchObject({
            id: pl.id,
            name: pl.name,
            eliminations: pl.elim,
            away: false,
          });
        }
      }
    } finally {
      if (child.exitCode === null && child.signalCode === null) {
        child.kill('SIGKILL');
      }
    }
  });
});
