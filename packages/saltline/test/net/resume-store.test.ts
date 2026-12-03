import { MAX_RAW_NAME_LENGTH } from '@folktown/shared/net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clearResume,
  createResumeStore,
  KEY_PREFIX,
  loadResume,
  MAX_AGE_MS,
  MAX_ROOMS,
  saveResume,
  // @ts-expect-error: plain JS module without types.
} from '../../src/net/resume-store.js';

const SERVER = 'ws://127.0.0.1:9191/';
const OTHER_SERVER = 'wss://saltline.example/';
const ROOM = 'K7M2PQ';
const OTHER_ROOM = 'ABCDEF';
const ROOMS = [
  'ABCDEF',
  'BCDEFG',
  'CDEFGH',
  'DEFGHJ',
  'EFGHJK',
  'FGHJKM',
  'GHJKMN',
  'HJKMNP',
  'JKMNPQ',
];
const HOUR = 60 * 60 * 1000;
/** The name the joins send (the hello's name, as typed). */
const NAME = 'Sam';
const OTHER_NAME = 'Alex';

/** A token of the server's shape (24 base64url characters), distinct for each `n`. */
const token = (n: number) => `token_${n}`.padEnd(24, 'x');

/** A Map-backed Web Storage whose methods can be told to throw, like a full or disabled one. */
function fakeStorage(entries: Record<string, string> = {}) {
  const map = new Map(Object.entries(entries));
  const fail = { key: false, get: false, set: false, remove: false };
  return {
    map,
    fail,
    get length() {
      return map.size;
    },
    key(i: number) {
      if (fail.key) throw new Error('key failed');
      return [...map.keys()][i] ?? null;
    },
    getItem(k: string) {
      if (fail.get) throw new Error('SecurityError');
      return map.get(k) ?? null;
    },
    setItem(k: string, v: string) {
      if (fail.set) throw new Error('QuotaExceededError');
      map.set(k, String(v));
    },
    removeItem(k: string) {
      if (fail.remove) throw new Error('removeItem failed');
      map.delete(k);
    },
  };
}

/** A store over a fresh fake storage, with a clock the test sets. */
function setup(entries?: Record<string, string>) {
  const storage = fakeStorage(entries);
  const clock = { t: 1_000_000 };
  const store = createResumeStore({ storage, now: () => clock.t });
  return { storage, clock, store };
}

const keyOf = (server: string, room: string) => `${KEY_PREFIX}${room}@${server}`;
const resumeKeys = (storage: ReturnType<typeof fakeStorage>) =>
  [...storage.map.keys()].filter((k) => k.startsWith(KEY_PREFIX));

describe('resume store', () => {
  it('loads the token saved for a server and room, and only for that server and room', () => {
    const { store } = setup();
    expect(store.save(SERVER, ROOM, token(1), NAME)).toBe(true);
    expect(store.load(SERVER, ROOM, NAME)).toBe(token(1));
    expect(store.load(OTHER_SERVER, ROOM, NAME)).toBe(null);
    expect(store.load(SERVER, OTHER_ROOM, NAME)).toBe(null);
  });

  it('keeps one entry per room, holding the newest token', () => {
    const { storage, store } = setup();
    store.save(SERVER, ROOM, token(1), NAME);
    store.save(SERVER, ROOM, token(2), NAME);
    expect(store.load(SERVER, ROOM, NAME)).toBe(token(2));
    expect(resumeKeys(storage)).toEqual([keyOf(SERVER, ROOM)]);

    // Another name welcomed into the room (a second player in this browser) takes the entry over.
    store.save(SERVER, ROOM, token(3), OTHER_NAME);
    expect(store.load(SERVER, ROOM, NAME)).toBe(null);
    expect(store.load(SERVER, ROOM, OTHER_NAME)).toBe(token(3));
    expect(resumeKeys(storage)).toEqual([keyOf(SERVER, ROOM)]);
  });

  it('loads the token only under the name it was saved with, and keeps it for that name', () => {
    const { storage, store } = setup();
    store.save(SERVER, ROOM, token(1), NAME);
    for (const name of [OTHER_NAME, 'sam', `${NAME} `, `${NAME} (2)`, '', undefined]) {
      expect(store.load(SERVER, ROOM, name)).toBe(null);
    }
    expect(storage.map.has(keyOf(SERVER, ROOM))).toBe(true);
    expect(store.load(SERVER, ROOM, NAME)).toBe(token(1));

    const longest = 'n'.repeat(MAX_RAW_NAME_LENGTH);
    expect(store.save(SERVER, OTHER_ROOM, token(2), longest)).toBe(true);
    expect(store.load(SERVER, OTHER_ROOM, longest)).toBe(token(2));
  });

  it('normalizes the server URL and the room code', () => {
    const { storage, clock, store } = setup();
    expect(store.save('ws://127.0.0.1:9191', ' k7m2pq ', token(1), NAME)).toBe(true);
    expect(store.load(SERVER, ROOM, NAME)).toBe(token(1));
    expect(store.load('ws://127.0.0.1:9191', 'k7m2pq', NAME)).toBe(token(1));
    expect(JSON.parse(storage.map.get(keyOf(SERVER, ROOM)) ?? '')).toEqual({
      server: SERVER,
      room: ROOM,
      token: token(1),
      name: NAME,
      at: clock.t,
    });
  });

  it.each([
    ['a room code of five characters', SERVER, 'K7M2P', token(1)],
    ['a room code of seven characters', SERVER, 'K7M2PQR', token(1)],
    ['a room code with I', SERVER, 'K7M2PI', token(1)],
    ['a room code with 0', SERVER, 'K7M2P0', token(1)],
    ['an empty room code', SERVER, '', token(1)],
    ['a room code that is not a string', SERVER, 123456, token(1)],
    ['a token of 15 characters', SERVER, ROOM, 'a'.repeat(15)],
    ['a token of 65 characters', SERVER, ROOM, 'a'.repeat(65)],
    ['a token with + and /', SERVER, ROOM, 'abc+def/ghijklmnopqr'],
    ['a token with padding', SERVER, ROOM, 'abcdefghijklmnopqr=='],
    ['a token that is not a string', SERVER, ROOM, null],
    ['a server that is not a URL', 'not a url', ROOM, token(1)],
    ['an empty server', '', ROOM, token(1)],
    ['a server that is not a string', null, ROOM, token(1)],
    ['a server URL over 512 characters', `ws://${'a'.repeat(600)}.example/`, ROOM, token(1)],
  ])('refuses %s and stores nothing', (_, server, room, tok) => {
    const { storage, store } = setup();
    expect(store.save(server, room, tok, NAME)).toBe(false);
    expect(storage.map.size).toBe(0);
    expect(store.load(server, room, NAME)).toBe(null);
    expect(store.clear(server, room)).toBe(false);
  });

  it.each([
    ['an empty name', ''],
    [`a name over ${MAX_RAW_NAME_LENGTH} units`, 'n'.repeat(MAX_RAW_NAME_LENGTH + 1)],
    ['a name that is not a string', 7],
    ['no name', undefined],
  ])('refuses a token with %s and stores nothing', (_, name) => {
    const { storage, store } = setup();
    expect(store.save(SERVER, ROOM, token(1), name)).toBe(false);
    expect(storage.map.size).toBe(0);
    expect(store.load(SERVER, ROOM, name)).toBe(null);
  });

  const KEY = keyOf(SERVER, ROOM);
  const entry = (fields: object) =>
    JSON.stringify({ server: SERVER, room: ROOM, token: token(1), name: NAME, at: 5, ...fields });
  it.each([
    ['text that is not JSON', 'not json'],
    ['JSON null', 'null'],
    ['a number', '42'],
    ['a token of the wrong shape', entry({ token: 'short' })],
    ['a token over 64 characters', entry({ token: 'a'.repeat(65) })],
    ['no token', entry({ token: undefined })],
    ['another room than its key', entry({ room: OTHER_ROOM })],
    ['a room code in lower case', entry({ room: 'k7m2pq' })],
    ['another server than its key', entry({ server: OTHER_SERVER })],
    ['a server URL that is not normalized', entry({ server: 'ws://127.0.0.1:9191' })],
    ['no time', entry({ at: undefined })],
    ['a time that is not a number', entry({ at: '5' })],
    ['no name (saved before names were kept)', entry({ name: undefined })],
    ['an empty name', entry({ name: '' })],
    [`a name over ${MAX_RAW_NAME_LENGTH} units`, entry({ name: 'n'.repeat(65) })],
    ['a name that is not a string', entry({ name: 7 })],
  ])('drops an entry holding %s when it reads it', (_, raw) => {
    const { storage, store } = setup({ [KEY]: raw });
    expect(store.load(SERVER, ROOM, NAME)).toBe(null);
    expect(storage.map.has(KEY)).toBe(false);
  });

  it('clears an entry, or with a token only while that token is the one filed', () => {
    const { store } = setup();
    store.save(SERVER, ROOM, token(1), NAME);
    expect(store.clear(SERVER, ROOM, token(2))).toBe(false);
    expect(store.load(SERVER, ROOM, NAME)).toBe(token(1));
    expect(store.clear(SERVER, ROOM, token(1))).toBe(true);
    expect(store.load(SERVER, ROOM, NAME)).toBe(null);
    expect(store.clear(SERVER, ROOM, token(1))).toBe(false);

    store.save(SERVER, ROOM, token(3), NAME);
    expect(store.clear(SERVER, ROOM)).toBe(true);
    expect(store.load(SERVER, ROOM, NAME)).toBe(null);
    expect(store.clear(SERVER, ROOM)).toBe(false);
  });

  it('clears a malformed entry even when given a token', () => {
    const { storage, store } = setup({ [KEY]: 'not json' });
    expect(store.clear(SERVER, ROOM, token(1))).toBe(true);
    expect(storage.map.has(KEY)).toBe(false);
  });

  it('lets tabs share a room: a tab whose seat was taken over leaves the newer token alone', () => {
    const storage = fakeStorage();
    const first = createResumeStore({ storage });
    const second = createResumeStore({ storage });
    first.save(SERVER, ROOM, token(1), NAME);
    // Only a tab under the same name gets the token (and takes the seat over).
    expect(second.load(SERVER, ROOM, OTHER_NAME)).toBe(null);
    expect(second.load(SERVER, ROOM, NAME)).toBe(token(1));
    second.save(SERVER, ROOM, token(2), NAME);
    expect(first.clear(SERVER, ROOM, token(1))).toBe(false);
    expect(first.load(SERVER, ROOM, NAME)).toBe(token(2));
    expect(second.clear(SERVER, ROOM, token(2))).toBe(true);
    expect(first.load(SERVER, ROOM, NAME)).toBe(null);
  });

  it('does not expire an entry when it reads it, and drops it at a later save', () => {
    const { clock, store } = setup();
    store.save(SERVER, ROOM, token(1), NAME);
    store.save(SERVER, ROOMS[0], token(2), NAME);
    clock.t += MAX_AGE_MS - HOUR;
    store.save(SERVER, ROOMS[1], token(3), NAME);
    clock.t += 2 * HOUR;
    expect(store.load(SERVER, ROOM, NAME)).toBe(token(1));
    store.save(SERVER, ROOMS[0], token(4), NAME);
    expect(store.load(SERVER, ROOM, NAME)).toBe(null);
    expect(store.load(SERVER, ROOMS[0], NAME)).toBe(token(4));
    expect(store.load(SERVER, ROOMS[1], NAME)).toBe(token(3));
  });

  it('drops entries saved more than six hours ahead of the clock, which was set back', () => {
    const { clock, store } = setup();
    store.save(SERVER, ROOM, token(1), NAME);
    clock.t -= MAX_AGE_MS + HOUR;
    store.save(SERVER, OTHER_ROOM, token(2), NAME);
    expect(store.load(SERVER, ROOM, NAME)).toBe(null);
    expect(store.load(SERVER, OTHER_ROOM, NAME)).toBe(token(2));
  });

  it(`keeps the ${MAX_ROOMS} newest rooms`, () => {
    const { storage, clock, store } = setup();
    for (const room of ROOMS.slice(0, MAX_ROOMS)) {
      clock.t += 1000;
      store.save(SERVER, room, token(1), NAME);
    }
    expect(resumeKeys(storage)).toHaveLength(MAX_ROOMS);

    clock.t += 1000;
    store.save(SERVER, ROOMS[2], token(2), NAME);
    expect(resumeKeys(storage)).toHaveLength(MAX_ROOMS);

    clock.t += 1000;
    store.save(SERVER, ROOMS[0], token(3), NAME);
    clock.t += 1000;
    store.save(SERVER, ROOMS[MAX_ROOMS], token(4), NAME);
    expect(resumeKeys(storage)).toHaveLength(MAX_ROOMS);
    expect(store.load(SERVER, ROOMS[1], NAME)).toBe(null);
    expect(store.load(SERVER, ROOMS[0], NAME)).toBe(token(3));
    expect(store.load(SERVER, ROOMS[2], NAME)).toBe(token(2));
    expect(store.load(SERVER, ROOMS[MAX_ROOMS], NAME)).toBe(token(4));
  });

  it('counts the rooms of every server together', () => {
    const { storage, clock, store } = setup();
    for (const room of ROOMS.slice(0, MAX_ROOMS)) {
      clock.t += 1000;
      store.save(room === ROOMS[0] ? OTHER_SERVER : SERVER, room, token(1), NAME);
    }
    clock.t += 1000;
    store.save(OTHER_SERVER, ROOMS[MAX_ROOMS], token(2), NAME);
    expect(resumeKeys(storage)).toHaveLength(MAX_ROOMS);
    expect(store.load(OTHER_SERVER, ROOMS[0], NAME)).toBe(null);
  });

  it('leaves keys outside its prefix alone and drops malformed ones inside it at a save', () => {
    const others = {
      'folktown.net.name': 'Pete',
      'folktown.net.resume': 'no colon',
      'ft.net.reload': '1',
    };
    const { storage, clock, store } = setup({ ...others, [`${KEY_PREFIX}junk`]: token(1) });
    for (const room of ROOMS) {
      clock.t += 1000;
      store.save(SERVER, room, token(1), NAME);
    }
    for (const [k, v] of Object.entries(others)) expect(storage.map.get(k)).toBe(v);
    expect(storage.map.has(`${KEY_PREFIX}junk`)).toBe(false);
    expect(resumeKeys(storage)).toHaveLength(MAX_ROOMS);
  });

  it('never throws when the storage does', () => {
    const { storage, store } = setup();
    store.save(SERVER, ROOM, token(1), NAME);

    storage.fail.set = true;
    expect(store.save(SERVER, ROOM, token(2), NAME)).toBe(false);
    expect(store.load(SERVER, ROOM, NAME)).toBe(token(1));
    storage.fail.set = false;

    storage.fail.key = true;
    expect(store.save(SERVER, OTHER_ROOM, token(3), NAME)).toBe(true);
    expect(store.load(SERVER, OTHER_ROOM, NAME)).toBe(token(3));
    storage.fail.key = false;

    storage.fail.remove = true;
    expect(store.clear(SERVER, ROOM)).toBe(false);
    storage.map.set(keyOf(SERVER, ROOMS[3]), 'not json');
    expect(store.load(SERVER, ROOMS[3], NAME)).toBe(null);
    storage.fail.remove = false;

    storage.fail.get = true;
    expect(store.load(SERVER, ROOM, NAME)).toBe(null);
    expect(store.clear(SERVER, ROOM)).toBe(false);
    expect(store.save(SERVER, ROOM, token(4), NAME)).toBe(true);
    storage.fail.get = false;
    expect(store.load(SERVER, ROOM, NAME)).toBe(token(4));
  });

  it.each([
    [
      'a storage getter that throws',
      () => {
        throw new Error('SecurityError');
      },
    ],
    ['no storage', () => null],
  ])('saves and loads nothing with %s', (_, storage) => {
    const store = createResumeStore({ storage });
    expect(store.save(SERVER, ROOM, token(1), NAME)).toBe(false);
    expect(store.load(SERVER, ROOM, NAME)).toBe(null);
    expect(store.clear(SERVER, ROOM)).toBe(false);
  });
});

describe('the page store', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("keeps tokens in the page's localStorage, with the name", () => {
    const storage = fakeStorage();
    vi.stubGlobal('localStorage', storage);
    expect(saveResume('ws://127.0.0.1:9191', 'k7m2pq', token(1), NAME)).toBe(true);
    expect([...storage.map.keys()]).toEqual([keyOf(SERVER, ROOM)]);
    expect(loadResume(SERVER, ROOM, NAME)).toBe(token(1));
    expect(loadResume(SERVER, ROOM, OTHER_NAME)).toBe(null);
    expect(clearResume(SERVER, ROOM, token(2))).toBe(false);
    expect(clearResume(SERVER, ROOM, token(1))).toBe(true);
    expect(loadResume(SERVER, ROOM, NAME)).toBe(null);
  });

  it('does nothing without localStorage', () => {
    vi.stubGlobal('localStorage', undefined);
    expect(saveResume(SERVER, ROOM, token(1), NAME)).toBe(false);
    expect(loadResume(SERVER, ROOM, NAME)).toBe(null);
    expect(clearResume(SERVER, ROOM)).toBe(false);
  });

  it('does nothing when reading localStorage throws, as a disabled one does', () => {
    const before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('SecurityError');
      },
    });
    try {
      expect(saveResume(SERVER, ROOM, token(1), NAME)).toBe(false);
      expect(loadResume(SERVER, ROOM, NAME)).toBe(null);
      expect(clearResume(SERVER, ROOM)).toBe(false);
    } finally {
      if (before) Object.defineProperty(globalThis, 'localStorage', before);
      else Reflect.deleteProperty(globalThis, 'localStorage');
    }
  });
});
