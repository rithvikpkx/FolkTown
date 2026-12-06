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
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { SavedRoom, SavedRooms } from '../src/contracts.ts';
import type { Logger } from '../src/log.ts';
import {
  type Autosave,
  dropUsedStateFile,
  parseSavedRooms,
  removeStateFile,
  STATE_FILE_MAX_AGE_MS,
  startAutosave,
  stateFileText,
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

  it("writes the autosave's file the same way, off the main thread", async () => {
    await writeStateFileAsync(file, stateFileText(state()));
    expect(statSync(file).mode & 0o777).toBe(0o600);
    expect(readdirSync(dir)).toEqual(['rooms-state.json']);
    expect(readFileSync(file, 'utf8')).toBe(`${JSON.stringify(state())}\n`);

    // Over an older file, and a temporary file a killed write left.
    writeFileSync(`${file}.${process.pid}.tmp`, 'half a file');
    await writeStateFileAsync(file, stateFileText(state({ version: 'second' })));
    expect(readdirSync(dir)).toEqual(['rooms-state.json']);
    expect(takeStateFile(file, CHECK)).toEqual({ kind: 'ok', state: state({ version: 'second' }) });
  });

  it('rejects when the autosave cannot write, leaving no temporary file behind', async () => {
    await expect(
      writeStateFileAsync(join(dir, 'missing', 'rooms-state.json'), stateFileText(state())),
    ).rejects.toThrow(/ENOENT/);
    expect(readdirSync(dir)).toEqual([]);
    // The rename fails: a folder is in the way.
    mkdirSync(file);
    await expect(writeStateFileAsync(file, stateFileText(state()))).rejects.toThrow();
    expect(readdirSync(dir)).toEqual(['rooms-state.json']);
  });

  it('deletes the file once nobody is in a room, and only a regular file', () => {
    // Nothing to delete.
    expect(removeStateFile(file)).toBeNull();
    writeStateFile(file, state());
    expect(removeStateFile(file)).toBeNull();
    expect(readdirSync(dir)).toEqual([]);

    // A folder or a link in its place isn't one the server made.
    mkdirSync(file);
    expect(removeStateFile(file)).toBeNull();
    expect(readdirSync(dir)).toEqual(['rooms-state.json']);
    rmSync(file, { recursive: true });
    writeStateFile(join(dir, 'real.json'), state());
    symlinkSync(join(dir, 'real.json'), file);
    expect(removeStateFile(file)).toBeNull();
    expect(readdirSync(dir).sort()).toEqual(['real.json', 'rooms-state.json']);
    rmSync(file);

    // One it can't delete stays, and the reason goes to the log.
    writeStateFile(file, state());
    chmodSync(dir, 0o500);
    expect(removeStateFile(file)).toMatch(/^EACCES/);
    expect(existsSync(file)).toBe(true);
  });
});

/** A clock that only moves when told to, firing timers in time order. */
class FakeClock implements TickerClock {
  t = 0;
  private timers: { at: number; fn: () => void; id: number }[] = [];
  private nextId = 1;

  now(): number {
    return this.t;
  }

  setTimeout(fn: () => void, ms: number): unknown {
    const id = this.nextId++;
    this.timers.push({ at: this.t + ms, fn, id });
    return id;
  }

  clearTimeout(handle: unknown): void {
    this.timers = this.timers.filter((t) => t.id !== handle);
  }

  get pending(): number {
    return this.timers.length;
  }

  /** Moves time forward to `t + ms`, firing every timer due on the way. */
  advance(ms: number): void {
    const end = this.t + ms;
    for (;;) {
      this.timers.sort((a, b) => a.at - b.at || a.id - b.id);
      const next = this.timers[0];
      if (next === undefined || next.at > end) break;
      this.timers.shift();
      this.t = Math.max(this.t, next.at);
      next.fn();
    }
    this.t = Math.max(this.t, end);
  }
}

/** Lets settled promises' callbacks run, and the autosave see how its write ended. */
function settle(): Promise<void> {
  return new Promise((resolve) => setImmediate(resolve));
}

/** The rooms in a file the autosave wrote at `now`; fails the test if the file is refused. */
function parsed(text: string | undefined, now: number): SavedRooms {
  const result = parseSavedRooms(text ?? '', { now, world: WORLD });
  if (!result.ok) throw new Error(result.reason);
  return result.state;
}

interface PendingWrite {
  readonly file: string;
  readonly text: string;
  resolve(): void;
  reject(err: unknown): void;
}

interface AutosaveHarness {
  readonly clock: FakeClock;
  readonly autosave: Autosave;
  /** Every log line, as `info …`, `warn …` or `error …`. */
  readonly lines: string[];
  /** The text of every write started, oldest first. */
  readonly texts: string[];
  /** Writes started and not yet finished, oldest first. */
  readonly pending: PendingWrite[];
  /** What the autosave's checks see (`save(true)`). */
  rooms: readonly SavedRoom[];
  /** What `stop` sees (`save(false)`): restored rooms nobody came back to too. Null: `rooms`. */
  drainRooms: readonly SavedRoom[] | null;
  /** Finishes the oldest write, writing the file for real if `disk`, or fails it with `err`. */
  finish(err?: Error): Promise<void>;
  /** Moves the clock on `ms`, a second at a time, finishing each write it starts. */
  run(ms: number, err?: Error): Promise<void>;
}

/**
 * An autosave of the good file's rooms to `file`, every 5 s, on a fake clock whose time 0 is the
 * wall clock's `NOW`. Its writes wait for `finish`, which writes the file for real if `disk`. It
 * looks at the rooms every `checkMs`, a second by default.
 */
function autosaveOn(file: string, disk = false, checkMs?: number): AutosaveHarness {
  const clock = new FakeClock();
  const lines: string[] = [];
  const log: Logger = {
    info: (msg) => lines.push(`info ${msg}`),
    warn: (msg) => lines.push(`warn ${msg}`),
    error: (msg) => lines.push(`error ${msg}`),
  };
  const texts: string[] = [];
  const pending: PendingWrite[] = [];
  const h: AutosaveHarness = {
    clock,
    lines,
    texts,
    pending,
    rooms: state().rooms,
    drainRooms: null,
    autosave: startAutosave({
      file,
      save: (periodic) => (periodic ? h.rooms : (h.drainRooms ?? h.rooms)),
      world: WORLD,
      version: 'abc1234',
      intervalMs: 5000,
      ...(checkMs === undefined ? {} : { checkMs }),
      log,
      clock,
      wallNow: () => NOW + clock.now(),
      write: (to, text) =>
        new Promise<void>((resolve, reject) => {
          texts.push(text);
          pending.push({ file: to, text, resolve, reject });
        }),
    }),
    async finish(err) {
      const w = pending.shift();
      if (w === undefined) throw new Error('no write is waiting');
      let done = Promise.resolve();
      if (err !== undefined) done = Promise.reject(err);
      else if (disk) done = writeStateFileAsync(w.file, w.text);
      await done.then(w.resolve, w.reject);
      await settle();
    },
    async run(ms, err) {
      for (let left = ms; left > 0; left -= 1000) {
        clock.advance(Math.min(1000, left));
        while (pending.length > 0) await h.finish(err);
      }
    },
  };
  return h;
}

describe('the autosave', () => {
  let dir: string;
  let file: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'folktown-autosave-'));
    file = join(dir, 'rooms-state.json');
  });

  afterEach(() => {
    chmodSync(dir, 0o700);
    rmSync(dir, { recursive: true, force: true });
  });

  it('writes at the first check, every 5 s after, and within a second of a seat changing', async () => {
    const h = autosaveOn(file);
    await h.run(999);
    expect(h.texts).toEqual([]);
    await h.run(1);
    // The whole file, as the next process will check it.
    expect(h.texts).toHaveLength(1);
    expect(parsed(h.texts[0], NOW + 1000)).toEqual(state({ savedAt: NOW + 1000 }));
    expect(h.autosave.stats()).toMatchObject({ saves: 1, failures: 0, onDisk: true });

    // Nothing changed: the next write is 5 s after the last.
    await h.run(4000);
    expect(h.texts).toHaveLength(1);
    await h.run(1000);
    expect(h.texts).toHaveLength(2);

    // A new token (a resume), a seat freed, a seat taken: each is written at the next check, since
    // a token the file doesn't hold can't resume after a crash.
    const [tdm, ffa] = state().rooms;
    if (tdm === undefined || ffa === undefined) throw new Error('the good file has two rooms');
    const [anna, boris] = tdm.seats;
    if (anna === undefined || boris === undefined) throw new Error('the tdm room has two seats');
    const newToken = 'dddddddddddddddddddddddd';
    h.rooms = [{ ...tdm, seats: [{ ...anna, token: newToken }, boris] }, ffa];
    await h.run(1000);
    expect(h.texts).toHaveLength(3);
    expect(parsed(h.texts[2], NOW + 7000).rooms[0]?.seats[0]?.token).toBe(newToken);
    h.rooms = [{ ...tdm, seats: [{ ...anna, token: newToken }] }, ffa];
    await h.run(1000);
    expect(h.texts).toHaveLength(4);
    h.rooms = [
      {
        ...tdm,
        seats: [
          { ...anna, token: newToken },
          { ...boris, slot: 5 },
        ],
      },
      ffa,
    ];
    await h.run(1000);
    expect(h.texts).toHaveLength(5);

    // A score changes but no seat: it waits for the interval.
    const scored = { ...anna, token: newToken, eliminations: 4 };
    h.rooms = [{ ...tdm, seats: [scored, { ...boris, slot: 5 }] }, ffa];
    await h.run(4000);
    expect(h.texts).toHaveLength(5);
    await h.run(1000);
    expect(h.texts).toHaveLength(6);
    expect(parsed(h.texts[5], NOW + 14_000).rooms[0]?.seats[0]?.eliminations).toBe(4);
  });

  it('writes on time when its checks come a little early', async () => {
    // Node's timers run on a whole-millisecond loop clock, so a check often comes a fraction of a
    // millisecond short of a second after the last. Here every check is a millisecond short.
    const h = autosaveOn(file, false, 999);
    const savedAt = (): number[] => h.texts.map((text) => JSON.parse(text).savedAt - NOW);
    await h.run(6000);
    // Checks at 999, 1998 … 5994 ms: the first writes, and the sixth, 4995 ms on, is on time.
    expect(savedAt()).toEqual([999, 5994]);
    await h.run(5000);
    expect(savedAt()).toEqual([999, 5994, 10_989]);
  });

  it('runs one write at a time, and tries a failed one again at the next change or interval', async () => {
    const h = autosaveOn(file);
    h.clock.advance(1000);
    expect(h.texts).toHaveLength(1);
    // While a write is under way, checks start no other, even after a seat changed.
    const [, ffa] = state().rooms;
    if (ffa === undefined) throw new Error('the good file has two rooms');
    h.rooms = [ffa];
    h.clock.advance(6000);
    expect(h.texts).toHaveLength(1);
    await h.finish();
    h.clock.advance(1000);
    expect(h.texts).toHaveLength(2);
    expect(parsed(h.texts[1], NOW + 8000).rooms).toEqual([ffa]);

    // It fails: logged, and tried again at the interval rather than at every check.
    const full = new Error('ENOSPC: no space left on device');
    await h.finish(full);
    expect(h.lines).toEqual([`error state file ${file} not written: ${full.message}`]);
    expect(h.autosave.stats()).toMatchObject({ saves: 1, failures: 1, onDisk: true });
    await h.run(4000, full);
    expect(h.texts).toHaveLength(2);
    // It keeps failing: one error a minute, with a count of the ones held back.
    await h.run(60_000, full);
    expect(h.texts).toHaveLength(14);
    expect(h.lines.filter((line) => line.startsWith('error'))).toEqual([
      `error state file ${file} not written: ${full.message}`,
      `error state file ${file} not written: ${full.message}; 11 more since the last one logged`,
    ]);
    expect(h.autosave.describe()).toMatch(/; 13 writes failed$/);

    // The disk has room again.
    await h.run(5000);
    expect(h.autosave.stats()).toMatchObject({ saves: 2, failures: 13, onDisk: true });
  });

  it('deletes the file it wrote once nobody is in a room, and writes it again for the next', async () => {
    const h = autosaveOn(file, true);
    await h.run(1000);
    expect(statSync(file).mode & 0o777).toBe(0o600);
    expect(readdirSync(dir)).toEqual(['rooms-state.json']);
    expect(parsed(readFileSync(file, 'utf8'), NOW + 1000)).toEqual(state({ savedAt: NOW + 1000 }));

    // Everyone leaves: a crash now must not bring the rooms back.
    h.rooms = [];
    await h.run(1000);
    expect(readdirSync(dir)).toEqual([]);
    expect(h.lines).toEqual([`info nobody is in a room: deleted ${file}`]);
    expect(h.autosave.stats()).toMatchObject({ saves: 1, removals: 1, onDisk: false });
    expect(h.autosave.describe()).toBe('autosave every 5 s: no file (no rooms to save)');
    await h.run(10_000);
    expect(h.lines).toHaveLength(1);

    // Someone joins.
    h.rooms = state().rooms;
    await h.run(1000);
    expect(readdirSync(dir)).toEqual(['rooms-state.json']);

    // A file it can't delete is tried again at every check until it goes.
    chmodSync(dir, 0o500);
    h.rooms = [];
    await h.run(1000);
    expect(existsSync(file)).toBe(true);
    expect(h.lines[1]).toMatch(/^error state file .+ not deleted: EACCES/);
    chmodSync(dir, 0o700);
    await h.run(1000);
    expect(readdirSync(dir)).toEqual([]);
    expect(h.autosave.stats()).toMatchObject({ saves: 2, removals: 2, onDisk: false });
  });

  it('says why there is no file', async () => {
    const h = autosaveOn(file);
    await h.run(1000, new Error('EACCES: permission denied'));
    expect(h.autosave.describe()).toBe(
      'autosave every 5 s: no file (the last write failed); 1 write failed',
    );
    await h.run(5000);
    expect(h.autosave.describe()).toMatch(
      /^autosave every 5 s: last saved 0 s ago, 2 rooms with 3 seats, \d+\.\d KB; 1 write failed$/,
    );
    h.rooms = [];
    await h.run(1000);
    expect(h.autosave.describe()).toBe(
      'autosave every 5 s: no file (no rooms to save); 1 write failed',
    );
  });

  it('leaves alone a file it did not write', async () => {
    writeFileSync(file, 'not one of ours');
    const h = autosaveOn(file, true);
    h.rooms = [];
    await h.run(3000);
    await h.autosave.stop();
    expect(readFileSync(file, 'utf8')).toBe('not one of ours');
    expect(h.lines).toEqual([]);
  });

  it('stops for a drain once its write is on disk, keeping the file if anyone is in a room', async () => {
    const h = autosaveOn(file, true);
    h.clock.advance(1000);
    expect(h.pending).toHaveLength(1);
    let stopped = false;
    const stopping = h.autosave.stop().then(() => {
      stopped = true;
    });
    await settle();
    expect(stopped).toBe(false);
    await h.finish();
    await stopping;
    expect(stopped).toBe(true);
    // The drain writes over it next.
    expect(parsed(readFileSync(file, 'utf8'), NOW + 1000)).toEqual(state({ savedAt: NOW + 1000 }));

    // Stopped: no timers left, no more writes, and stopping again does nothing.
    expect(h.clock.pending).toBe(0);
    h.clock.advance(60_000);
    expect(h.texts).toHaveLength(1);
    await h.autosave.stop();
    expect(h.autosave.describe()).toBe('autosave every 5 s: stopped');
    expect(h.lines).toEqual([]);
  });

  it('deletes the file when stopped with nobody in a room, but not for a restored room', async () => {
    const h = autosaveOn(file, true);
    await h.run(1000);
    h.rooms = [];
    await h.autosave.stop();
    expect(readdirSync(dir)).toEqual([]);
    expect(h.lines).toEqual([`info nobody is in a room: deleted ${file}`]);

    // Left: a restored room nobody has come back to. The autosave leaves it out, but the drain
    // saves it, so the file stays for the drain to write over.
    const g = autosaveOn(file, true);
    await g.run(1000);
    g.rooms = [];
    g.drainRooms = state().rooms.slice(0, 1);
    await g.autosave.stop();
    expect(readdirSync(dir)).toEqual(['rooms-state.json']);
    expect(g.lines).toEqual([]);
  });

  it('logs what its writes cost once a minute while it made any, and describes itself', async () => {
    const h = autosaveOn(file);
    expect(h.autosave.describe()).toBe('autosave every 5 s: no file (no rooms to save)');
    await h.run(60_000);
    const kb = (Buffer.byteLength(h.texts.at(-1) ?? '') / 1024).toFixed(1);
    expect(h.lines).toHaveLength(1);
    expect(h.lines[0]).toMatch(
      new RegExp(
        `^info autosave: 12 writes in 60 s \\(last 2 rooms, 3 seats, ${kb} KB\\); ` +
          'main thread \\d+\\.\\d\\d ms a write \\(\\d+\\.\\d\\d max\\), \\d+\\.\\d\\d ms a check; ' +
          'disk \\d+\\.\\d ms a write \\(\\d+\\.\\d max\\)$',
      ),
    );
    expect(h.autosave.describe()).toBe(
      `autosave every 5 s: last saved 4 s ago, 2 rooms with 3 seats, ${kb} KB`,
    );

    // A minute with nobody in a room: the file goes, and no cost line.
    h.rooms = [];
    await h.run(60_000);
    expect(h.lines).toEqual([
      expect.stringMatching(/^info autosave:/),
      `info nobody is in a room: deleted ${file}`,
    ]);
  });
});
