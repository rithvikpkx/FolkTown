/**
 * Protocol constants and JSON control messages: close codes and their client actions, limits,
 * room codes, resume tokens and other wire values, and the validators, which must accept exactly
 * the documented shapes, drop unknown keys, never read through prototypes and check the protocol
 * version first.
 */
import { describe, expect, it } from 'vitest';
import {
  AWAY_TIMEOUT_MS,
  CloseCode,
  COMMAND_BURST,
  COMMANDS_PER_TICK,
  CONTROL_BURST,
  CONTROL_PER_SECOND,
  CodecError,
  type CodecErrorCode,
  closeInfo,
  encodeClientMessage,
  encodeServerMessage,
  HELLO_TIMEOUT_MS,
  type HelloMessage,
  isArenaId,
  isBuildId,
  isMatchMode,
  isResumeToken,
  isRoomCode,
  MAX_CLIENT_BINARY_BYTES,
  MAX_CLIENT_FRAME_BYTES,
  MAX_CLIENT_TEXT_BYTES,
  MAX_PLAYERS,
  MAX_RAW_NAME_LENGTH,
  MAX_REWIND_MS,
  MAX_SERVER_TEXT_BYTES,
  type MatchInfo,
  type MatchMessage,
  MsgType,
  NO_SLOT,
  normalizeRoomCode,
  PING_BURST,
  PINGS_PER_SECOND,
  PROTOCOL_VERSION,
  parseClientMessage,
  parseServerMessage,
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
  type RosterEntry,
  type RosterMessage,
  SEAT_HOLD_MS,
  SNAPSHOT_INTERVAL_TICKS,
  validateClientMessage,
  validateServerMessage,
  type WelcomeMessage,
} from '../../src/net/index.ts';
import type { MatchMode } from '../../src/types.ts';

function codecError(fn: () => unknown): CodecError {
  try {
    fn();
  } catch (e) {
    if (e instanceof CodecError) return e;
    throw e;
  }
  throw new Error('expected a CodecError');
}

function codeOf(fn: () => unknown): CodecErrorCode {
  return codecError(fn).code;
}

const REMOVE = Symbol('remove');
type Path = readonly (string | number)[];
type Node = Record<string | number, unknown>;

/** A deep copy of `message` with the value at `path` replaced, or removed for `REMOVE`. */
function edited(message: object, path: Path, value: unknown): unknown {
  const copy = JSON.parse(JSON.stringify(message)) as Node;
  let node = copy;
  for (const key of path.slice(0, -1)) node = node[key] as Node;
  const last = path[path.length - 1] as string | number;
  if (value === REMOVE) Reflect.deleteProperty(node, last);
  else node[last] = value;
  return copy;
}

const TOKEN = 'k3Yv_9-QpR2sT8wXzA4b';

const HELLO: HelloMessage = {
  t: 'hello',
  protocol: PROTOCOL_VERSION,
  build: '2026.12.01+a1b2c3',
  world: '0123abcd89ef4567',
  name: 'Purdue Pete',
  join: { kind: 'quick' },
  resume: null,
};

const MATCH: MatchInfo = {
  mode: 'tdm',
  phase: 'live',
  arena: 'third-west',
  seed: 0xffff_ffff,
  phaseEndTick: 36_000,
  scoreLimit: 65_535,
  teamScores: [12, 9],
  winner: null,
};

function rosterEntry(id: number): RosterEntry {
  return {
    id,
    name: `Player ${id}`,
    team: id % 2 === 0 ? 0 : 1,
    bot: id > 8,
    away: id === 3,
    eliminations: id * 3,
    timesEliminated: id,
  };
}

const WELCOME: WelcomeMessage = {
  t: 'welcome',
  protocol: PROTOCOL_VERSION,
  id: 15,
  room: 'K7QX2M',
  private: true,
  tick: 4_000_000_000,
  match: MATCH,
  roster: Array.from({ length: MAX_PLAYERS }, (_, id) => rosterEntry(id)),
  tuning: { walkSpeed: 4.5, jump: { height: 1.2 }, weapons: [{ id: 'rifle', damage: 30 }] },
  resume: TOKEN,
};

describe('close codes', () => {
  it('map every code to a name, a message and the next step', () => {
    const table: [number, string, string, string][] = [
      [1000, 'NORMAL', 'Disconnected', 'none'],
      [1002, 'PROTOCOL_ERROR', 'Connection closed', 'none'],
      [1009, 'MESSAGE_TOO_BIG', 'Connection closed', 'none'],
      [1011, 'INTERNAL_ERROR', 'Server error', 'reconnect'],
      [1012, 'SERVER_RESTART', 'Server restarting', 'reconnect'],
      [4000, 'BAD_HELLO', "Couldn't join", 'none'],
      [4001, 'TAKEOVER', 'Playing in another tab', 'none'],
      [4002, 'VERSION_MISMATCH', 'A new version is available', 'reload'],
      [4003, 'WORLD_MISMATCH', 'The map has been updated', 'reload'],
      [4004, 'ROOM_FULL', 'That room is full', 'quick-play'],
      [4005, 'ROOM_NOT_FOUND', 'Room not found', 'quick-play'],
      [4006, 'AWAY_TOO_LONG', 'Removed for inactivity', 'none'],
      [4007, 'RATE_LIMIT', 'Connection closed', 'none'],
      [4008, 'SERVER_FULL', 'Server full, try again', 'none'],
    ];
    expect(table.map(([code]) => code).sort()).toEqual(Object.values(CloseCode).sort());
    for (const [code, name, message, action] of table) {
      expect(closeInfo(code), String(code)).toEqual({ name, message, action });
      expect(CloseCode[name as keyof typeof CloseCode]).toBe(code);
      expect(Object.isFrozen(closeInfo(code))).toBe(true);
    }
  });

  it('treat codes the server never sends as a lost connection', () => {
    for (const code of [1001, 1005, 1006, 1015, 3000, 4009, 4999, Number.NaN]) {
      expect(closeInfo(code), String(code)).toEqual({
        name: 'UNKNOWN',
        message: 'Connection lost',
        action: 'reconnect',
      });
    }
  });

  it('are unique, with FolkTown codes 4000–4008', () => {
    const codes = Object.values(CloseCode);
    expect(new Set(codes).size).toBe(codes.length);
    for (let code = 4000; code <= 4008; code++) expect(codes).toContain(code);
  });
});

describe('message ids and limits', () => {
  it('keep client ids below 16 and server ids at 16 and above', () => {
    expect([MsgType.CMD, MsgType.PING]).toEqual([1, 2]);
    expect([MsgType.SNAP, MsgType.PONG]).toEqual([16, 17]);
    expect(new Set(Object.values(MsgType)).size).toBe(4);
  });

  it('hold the documented values', () => {
    expect(PROTOCOL_VERSION).toBe(1);
    expect(HELLO_TIMEOUT_MS).toBe(5000);
    expect([COMMANDS_PER_TICK, COMMAND_BURST]).toEqual([1, 30]);
    expect([PINGS_PER_SECOND, PING_BURST, CONTROL_PER_SECOND, CONTROL_BURST]).toEqual([
      2, 8, 2, 10,
    ]);
    expect([SEAT_HOLD_MS, AWAY_TIMEOUT_MS, MAX_REWIND_MS]).toEqual([30_000, 120_000, 350]);
    expect(SNAPSHOT_INTERVAL_TICKS).toBe(2);
    expect(MAX_PLAYERS).toBeLessThan(NO_SLOT);
    expect(MAX_CLIENT_FRAME_BYTES).toBe(Math.max(MAX_CLIENT_TEXT_BYTES, MAX_CLIENT_BINARY_BYTES));
    expect(MAX_SERVER_TEXT_BYTES).toBeGreaterThan(MAX_CLIENT_TEXT_BYTES);
  });
});

describe('room codes, resume tokens and other wire values', () => {
  it('accept six characters of the unambiguous alphabet', () => {
    expect(ROOM_CODE_LENGTH).toBe(6);
    for (const excluded of ['0', '1', 'I', 'L', 'O']) {
      expect(ROOM_CODE_ALPHABET).not.toContain(excluded);
    }
    expect(isRoomCode('K7QX2M')).toBe(true);
    expect(isRoomCode('ABC234')).toBe(true);
    for (const bad of ['ABC123', 'abc234', 'K7QX2', 'K7QX2MM', 'K7 X2M', '', 42, null]) {
      expect(isRoomCode(bad), String(bad)).toBe(false);
    }
  });

  it('normalise what people type', () => {
    expect(normalizeRoomCode(' k7qx2m ')).toBe('K7QX2M');
    expect(normalizeRoomCode('K7QX2M')).toBe('K7QX2M');
    expect(normalizeRoomCode('k7qx2')).toBeNull();
    expect(normalizeRoomCode('O0IL15')).toBeNull();
    expect(normalizeRoomCode('')).toBeNull();
  });

  it('accept 16–64 base64url characters as a resume token', () => {
    expect(isResumeToken('a'.repeat(16))).toBe(true);
    expect(isResumeToken('Az09_-'.repeat(10).slice(0, 64))).toBe(true);
    expect(isResumeToken(TOKEN)).toBe(true);
    for (const bad of ['a'.repeat(15), 'a'.repeat(65), `${'a'.repeat(15)}+`, `${TOKEN}=`, 7]) {
      expect(isResumeToken(bad), String(bad)).toBe(false);
    }
  });

  it('accept 1–64 characters of [A-Za-z0-9._+-] as a build id', () => {
    for (const id of [HELLO.build, 'dev', 'A-z_0.9+', 'b', 'b'.repeat(64)]) {
      expect(isBuildId(id), id).toBe(true);
    }
    for (const bad of ['', 'b'.repeat(65), '2026 12', 'v1/2', 'café', 2026, null, undefined]) {
      expect(isBuildId(bad), String(bad)).toBe(false);
    }
  });

  it('accept 1–32 characters of [a-z0-9-] as an arena id', () => {
    for (const id of [MATCH.arena, 'a', '0', '-', 'a'.repeat(32)]) {
      expect(isArenaId(id), id).toBe(true);
    }
    for (const bad of ['', 'a'.repeat(33), 'Bell Tower', 'Third-West', 'third_west', 7, null]) {
      expect(isArenaId(bad), String(bad)).toBe(false);
    }
  });

  it('accept exactly the match modes', () => {
    const modes: Record<MatchMode, true> = { ffa: true, tdm: true };
    for (const mode of Object.keys(modes)) expect(isMatchMode(mode), mode).toBe(true);
    for (const bad of ['FFA', 'Tdm', 'dm', 'ctf', '', null, undefined, 0, true, {}, ['ffa']]) {
      expect(isMatchMode(bad), String(bad)).toBe(false);
    }
  });
});

describe('client messages', () => {
  it('accept a hello for every way of joining', () => {
    const joins: HelloMessage['join'][] = [
      { kind: 'quick' },
      { kind: 'quick', mode: 'ffa' },
      { kind: 'quick', mode: 'tdm' },
      { kind: 'room', code: 'K7QX2M' },
      { kind: 'create', private: true, mode: 'ffa' },
      { kind: 'create', private: false, mode: 'tdm' },
      { kind: 'create', private: false },
    ];
    for (const join of joins) {
      const hello: HelloMessage = { ...HELLO, join, resume: TOKEN };
      expect(parseClientMessage(JSON.stringify(hello))).toEqual(hello);
    }
  });

  it('read a missing or null Quick Play or create mode as no mode, leaving the key out', () => {
    const cases: [Record<string, unknown>, HelloMessage['join']][] = [
      [{ kind: 'quick' }, { kind: 'quick' }],
      [{ kind: 'quick', mode: null }, { kind: 'quick' }],
      // Clients from before the mode picker send no create mode; the server's default applies.
      [
        { kind: 'create', private: true },
        { kind: 'create', private: true },
      ],
      [
        { kind: 'create', private: false, mode: null },
        { kind: 'create', private: false },
      ],
    ];
    for (const [join, expected] of cases) {
      const hello = validateClientMessage({ ...HELLO, join }) as HelloMessage;
      expect(hello).toEqual({ ...HELLO, join: expected });
      expect(Object.keys(hello.join)).toEqual(Object.keys(expected));
    }
    const old =
      '{"t":"hello","protocol":1,"build":"b","world":"0123abcd","name":"Pete",' +
      '"join":{"kind":"create","private":true},"resume":null}';
    expect((parseClientMessage(old) as HelloMessage).join).toEqual({
      kind: 'create',
      private: true,
    });
  });

  it('read a missing or null resume as null', () => {
    expect(validateClientMessage(edited(HELLO, ['resume'], REMOVE))).toEqual(HELLO);
    expect(validateClientMessage(edited(HELLO, ['resume'], null))).toEqual(HELLO);
  });

  it('return fresh objects holding only the known fields', () => {
    const raw = {
      ...HELLO,
      extra: 1,
      join: { kind: 'room', code: 'K7QX2M', private: true, mode: 'ffa', extra: 2 },
    };
    const hello = validateClientMessage(raw);
    expect(hello).toEqual({ ...HELLO, join: { kind: 'room', code: 'K7QX2M' } });
    expect(hello).not.toBe(raw);
    expect(parseClientMessage('{"t":"away","extra":1}')).toEqual({ t: 'away' });
    expect(parseClientMessage('{"t":"back"}')).toEqual({ t: 'back' });
    expect(parseClientMessage('{"t":"leave"}')).toEqual({ t: 'leave' });
  });

  it('never read through the prototype chain', () => {
    const polluted = '{"__proto__":{"t":"hello","polluted":true},"t":"away"}';
    expect(parseClientMessage(polluted)).toEqual({ t: 'away' });
    expect(codeOf(() => parseClientMessage('{"__proto__":{"t":"away"}}'))).toBe('shape');
    expect(codeOf(() => validateClientMessage(Object.create({ t: 'away' })))).toBe('shape');
    const inherited = Object.assign(Object.create({ build: HELLO.build }), {
      ...HELLO,
      build: undefined,
    });
    expect(codeOf(() => validateClientMessage(inherited))).toBe('shape');
    expect(Object.hasOwn(Object.prototype, 'polluted')).toBe(false);
  });

  it('check the protocol version before anything else', () => {
    expect(codeOf(() => parseClientMessage('{"t":"hello","protocol":2}'))).toBe('version');
    expect(codeOf(() => validateClientMessage({ ...HELLO, protocol: 0 }))).toBe('version');
    for (const protocol of ['1', 1.5, -1, null, REMOVE]) {
      const code = codeOf(() => validateClientMessage(edited(HELLO, ['protocol'], protocol)));
      expect(code, String(protocol)).toBe('shape');
    }
  });

  it('reject every malformed hello field', () => {
    const cases: [Path, unknown][] = [
      [['build'], ''],
      [['build'], 'b'.repeat(65)],
      [['build'], '2026 12'],
      [['build'], 2026],
      [['world'], '0123ABCD'],
      [['world'], '0123abc'],
      [['world'], 'a'.repeat(65)],
      [['world'], 'xyz01234'],
      [['world'], REMOVE],
      [['name'], 'n'.repeat(MAX_RAW_NAME_LENGTH + 1)],
      [['name'], 42],
      [['name'], REMOVE],
      [['join'], REMOVE],
      [['join'], null],
      [['join'], []],
      [['join'], 'quick'],
      [['join', 'kind'], 'other'],
      [['join', 'kind'], REMOVE],
      [['join'], { kind: 'room' }],
      [['join'], { kind: 'room', code: 'k7qx2m' }],
      [['join'], { kind: 'create', mode: 'ffa' }],
      [['join'], { kind: 'create', private: 'yes', mode: 'ffa' }],
      [['join'], { kind: 'create', private: true, mode: 'dm' }],
      [['join'], { kind: 'create', private: true, mode: 'FFA' }],
      [['join'], { kind: 'create', private: true, mode: 1 }],
      [['join'], { kind: 'create', private: true, mode: true }],
      [['join', 'mode'], 'dm'],
      [['join', 'mode'], ''],
      [['join', 'mode'], 0],
      [['join', 'mode'], false],
      [['join', 'mode'], {}],
      [['join', 'mode'], ['ffa']],
      [['resume'], 'short'],
      [['resume'], 123],
      [['resume'], {}],
    ];
    for (const [path, value] of cases) {
      const code = codeOf(() => validateClientMessage(edited(HELLO, path, value)));
      expect(code, `${path.join('.')} = ${String(value)}`).toBe('shape');
    }
    const badMode = edited(HELLO, ['join', 'mode'], 'dm');
    expect(codecError(() => validateClientMessage(badMode)).message).toBe(
      "hello.join.mode: expected 'ffa' or 'tdm'",
    );
    const longest = { ...HELLO, name: 'n'.repeat(MAX_RAW_NAME_LENGTH), resume: 'r'.repeat(64) };
    expect(validateClientMessage(longest)).toEqual(longest);
    expect(validateClientMessage({ ...HELLO, name: '' })).toEqual({ ...HELLO, name: '' });
  });

  it('reject anything that is not a client message', () => {
    for (const value of [null, [], 'hello', 42, {}, { t: 'welcome' }, { t: 'HELLO' }]) {
      expect(
        codeOf(() => validateClientMessage(value)),
        JSON.stringify(value),
      ).toBe('shape');
    }
    expect(codeOf(() => parseClientMessage('{"t":"away"'))).toBe('json');
    expect(codeOf(() => parseClientMessage(''))).toBe('json');
    for (const raw of [null, undefined, 42, {}, new ArrayBuffer(4)]) {
      expect(codeOf(() => parseClientMessage(raw as unknown as string))).toBe('type');
    }
  });

  it(`limit text frames to ${MAX_CLIENT_TEXT_BYTES} units`, () => {
    const bare = JSON.stringify({ ...HELLO, pad: '' });
    const fits = JSON.stringify({ ...HELLO, pad: 'p'.repeat(MAX_CLIENT_TEXT_BYTES - bare.length) });
    expect(fits.length).toBe(MAX_CLIENT_TEXT_BYTES);
    expect(parseClientMessage(fits)).toEqual(HELLO);
    expect(codeOf(() => parseClientMessage(`${fits} `))).toBe('length');
  });

  it('encode only valid messages, with only the known fields', () => {
    const text = encodeClientMessage({ ...HELLO, extra: 1 } as HelloMessage);
    expect(JSON.parse(text)).toEqual(HELLO);
    expect(parseClientMessage(text)).toEqual(HELLO);
    expect(encodeClientMessage({ t: 'leave' })).toBe('{"t":"leave"}');
    const unnamed = { ...HELLO, name: 7 } as unknown as HelloMessage;
    expect(codeOf(() => encodeClientMessage(unnamed))).toBe('shape');
    expect(codeOf(() => encodeClientMessage({ ...HELLO, protocol: 2 }))).toBe('version');
  });
});

describe('server messages', () => {
  it('round-trip welcome, match and roster', () => {
    const match: MatchMessage = {
      t: 'match',
      match: { ...MATCH, mode: 'ffa', phase: 'scoreboard', teamScores: [0, 0], winner: 15 },
    };
    const roster: RosterMessage = {
      t: 'roster',
      roster: [{ ...rosterEntry(4), team: null }, rosterEntry(0)],
    };
    for (const message of [WELCOME, match, roster, { t: 'roster', roster: [] } as RosterMessage]) {
      expect(parseServerMessage(encodeServerMessage(message))).toEqual(message);
    }
  });

  it('return fresh objects holding only the known fields, and the tuning as it came', () => {
    const raw = {
      ...WELCOME,
      extra: 1,
      match: { ...MATCH, extra: 2 },
      roster: [{ ...rosterEntry(2), socket: {} }],
      tuning: { walkSpeed: 4.5, extra: 3 },
    };
    const welcome = validateServerMessage(raw) as WelcomeMessage;
    expect(welcome).toEqual({ ...WELCOME, roster: [rosterEntry(2)], tuning: raw.tuning });
    expect(welcome.match).not.toBe(raw.match);
    expect(welcome.roster[0]).not.toBe(raw.roster[0]);
    expect(welcome.tuning).toBe(raw.tuning);
    // Server-side records can go straight to the encoder.
    expect(encodeServerMessage(raw)).not.toContain('socket');
  });

  it('read a missing winner or team as null', () => {
    const match = validateServerMessage(
      edited({ t: 'match', match: MATCH }, ['match', 'winner'], REMOVE),
    );
    expect(match).toEqual({ t: 'match', match: MATCH });
    const entry = edited({ t: 'roster', roster: [rosterEntry(1)] }, ['roster', 0, 'team'], REMOVE);
    expect(validateServerMessage(entry)).toEqual({
      t: 'roster',
      roster: [{ ...rosterEntry(1), team: null }],
    });
  });

  it('check the protocol version before anything else', () => {
    expect(codeOf(() => parseServerMessage('{"t":"welcome","protocol":2}'))).toBe('version');
    expect(codeOf(() => validateServerMessage(edited(WELCOME, ['protocol'], '1')))).toBe('shape');
  });

  it('reject every malformed welcome, match and roster field', () => {
    const cases: [Path, unknown][] = [
      [['protocol'], REMOVE],
      [['id'], MAX_PLAYERS],
      [['id'], -1],
      [['id'], 1.5],
      [['room'], 'k7qx2m'],
      [['room'], REMOVE],
      [['private'], 'false'],
      [['tick'], -1],
      [['tick'], 2 ** 32],
      [['tick'], Number.NaN],
      [['tuning'], []],
      [['tuning'], null],
      [['tuning'], 'fast'],
      [['tuning'], REMOVE],
      [['resume'], 'short'],
      [['resume'], REMOVE],
      [['match'], null],
      [['match', 'mode'], 'ctf'],
      [['match', 'phase'], 'over'],
      [['match', 'arena'], 'Bell Tower'],
      [['match', 'arena'], ''],
      [['match', 'arena'], 'a'.repeat(33)],
      [['match', 'seed'], -1],
      [['match', 'seed'], 2 ** 32],
      [['match', 'seed'], 0.5],
      [['match', 'phaseEndTick'], 2 ** 32],
      [['match', 'scoreLimit'], 65_536],
      [['match', 'teamScores'], [1]],
      [
        ['match', 'teamScores'],
        [1, 2, 3],
      ],
      [
        ['match', 'teamScores'],
        [1, '2'],
      ],
      [
        ['match', 'teamScores'],
        [-1, 0],
      ],
      [['match', 'teamScores'], { 0: 1, 1: 2 }],
      [['match', 'winner'], MAX_PLAYERS],
      [['match', 'winner'], -1],
      [['match', 'winner'], '3'],
      [['roster'], REMOVE],
      [['roster'], {}],
      [['roster'], [...WELCOME.roster, rosterEntry(0)]],
      [['roster', 1, 'id'], 0],
      [['roster', 0, 'id'], MAX_PLAYERS],
      [['roster', 0, 'id'], REMOVE],
      [['roster', 0], null],
      [['roster', 0, 'name'], ''],
      [['roster', 0, 'name'], 'n'.repeat(MAX_RAW_NAME_LENGTH + 1)],
      [['roster', 0, 'team'], 2],
      [['roster', 0, 'team'], '0'],
      [['roster', 0, 'bot'], REMOVE],
      [['roster', 0, 'away'], 'no'],
      [['roster', 0, 'eliminations'], 65_536],
      [['roster', 0, 'timesEliminated'], -1],
    ];
    for (const [path, value] of cases) {
      const code = codeOf(() => validateServerMessage(edited(WELCOME, path, value)));
      expect(code, `${path.join('.')} = ${String(value)}`).toBe('shape');
    }
  });

  it('reject anything that is not a server message', () => {
    for (const value of [
      null,
      [],
      'welcome',
      {},
      { t: 'hello' },
      { t: 'match' },
      { t: 'roster' },
    ]) {
      expect(
        codeOf(() => validateServerMessage(value)),
        JSON.stringify(value),
      ).toBe('shape');
    }
    expect(codeOf(() => parseServerMessage('{"t":'))).toBe('json');
    expect(codeOf(() => parseServerMessage(7 as unknown as string))).toBe('type');
  });

  it(`limit text frames to ${MAX_SERVER_TEXT_BYTES} units`, () => {
    const huge = { ...WELCOME, tuning: { notes: 'n'.repeat(MAX_SERVER_TEXT_BYTES) } };
    expect(codeOf(() => encodeServerMessage(huge))).toBe('length');
    expect(codeOf(() => parseServerMessage(JSON.stringify(huge)))).toBe('length');
    const unnamed = edited(WELCOME, ['roster', 0, 'name'], '') as WelcomeMessage;
    expect(codeOf(() => encodeServerMessage(unnamed))).toBe('shape');
  });
});

describe('CodecError', () => {
  it('is an Error with a name and a code', () => {
    const e = new CodecError('value', 'pitch is -128');
    expect(e).toBeInstanceOf(Error);
    expect([e.name, e.code, e.message]).toEqual(['CodecError', 'value', 'pitch is -128']);
  });
});
