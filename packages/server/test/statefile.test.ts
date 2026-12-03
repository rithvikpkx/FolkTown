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
import type { SavedRooms } from '../src/contracts.ts';
import {
  dropUsedStateFile,
  parseSavedRooms,
  STATE_FILE_MAX_AGE_MS,
  takeStateFile,
  writeStateFile,
} from '../src/statefile.ts';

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
});
