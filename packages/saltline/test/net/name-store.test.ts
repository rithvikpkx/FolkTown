import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createNameStore,
  loadName,
  NAME_KEY,
  saveName,
  // @ts-expect-error: plain JS module without types.
} from '../../src/net/name-store.js';
// @ts-expect-error: plain JS module without types.
import { createResumeStore } from '../../src/net/resume-store.js';

const SERVER = 'ws://127.0.0.1:9191/';
const ROOM = 'K7M2PQ';
const TOKEN_A = 'tokenOfWindowAAAAAAAAAAA';
const TOKEN_B = 'tokenOfWindowBBBBBBBBBBB';

/** A Map-backed Web Storage. */
function mapStorage() {
  const map = new Map<string, string>();
  return {
    map,
    get length() {
      return map.size;
    },
    key: (i: number) => [...map.keys()][i] ?? null,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, String(v)),
    removeItem: (k: string) => void map.delete(k),
  };
}

type MapStorage = ReturnType<typeof mapStorage>;

/** A window of the browser whose localStorage is `local`, with its own sessionStorage. */
function openWindow(local: MapStorage) {
  const session = mapStorage();
  return { session, names: createNameStore({ session, local }) };
}

/** The window after a reload: a new page, the same tab's sessionStorage. */
const reload = (w: { session: MapStorage }, local: MapStorage) =>
  createNameStore({ session: w.session, local });

describe('name store', () => {
  it("fills in this tab's last name, else the browser's, else nothing", () => {
    const local = mapStorage();
    expect(openWindow(local).names.load()).toBe('');
    const a = openWindow(local);
    a.names.save('Alice');
    expect(a.session.map.get(NAME_KEY)).toBe('Alice');
    expect(local.map.get(NAME_KEY)).toBe('Alice');
    expect(reload(a, local).load()).toBe('Alice');
    // A new tab starts with the browser's last name.
    expect(openWindow(local).names.load()).toBe('Alice');
    // An empty name or something else is not kept.
    a.names.save('');
    a.names.save(undefined);
    expect(reload(a, local).load()).toBe('Alice');
  });

  it("keeps each window's own name across its reloads, while they share the browser's", () => {
    const local = mapStorage();
    const a = openWindow(local);
    const b = openWindow(local);
    a.names.save('Alice');
    b.names.save('Bob');
    expect(local.map.get(NAME_KEY)).toBe('Bob');
    expect(reload(a, local).load()).toBe('Alice');
    expect(reload(b, local).load()).toBe('Bob');
    expect(openWindow(local).names.load()).toBe('Bob');
  });

  it("lets a reload of window A join as a new player, not take window B's seat", () => {
    // A and B play the same room from one browser: one localStorage, one sessionStorage each.
    const local = mapStorage();
    const tokens = createResumeStore({ storage: local });
    const a = openWindow(local);
    const b = openWindow(local);
    a.names.save('Alice');
    tokens.save(SERVER, ROOM, TOKEN_A, 'Alice'); // A's welcome
    b.names.save('Bob');
    tokens.save(SERVER, ROOM, TOKEN_B, 'Bob'); // B's welcome: the room's entry is Bob's now

    // A reloads (the link was down): its field says "Alice", so its join sends no token.
    const name = reload(a, local).load();
    expect(name).toBe('Alice');
    expect(tokens.load(SERVER, ROOM, name)).toBe(null);
    // With the browser's name alone, A would fill in "Bob" and send B's token (4001 for B).
    expect(tokens.load(SERVER, ROOM, local.map.get(NAME_KEY))).toBe(TOKEN_B);
    // B's own reload still resumes its seat.
    expect(tokens.load(SERVER, ROOM, reload(b, local).load())).toBe(TOKEN_B);
  });

  it('never throws: missing, disabled or full storage loads and keeps nothing', () => {
    const full = {
      getItem: () => null,
      setItem() {
        throw new Error('QuotaExceededError');
      },
    };
    const broken = {
      getItem() {
        throw new Error('SecurityError');
      },
      setItem() {
        throw new Error('SecurityError');
      },
    };
    const disabled = () => {
      throw new Error('SecurityError');
    };
    for (const session of [full, broken, disabled, () => null]) {
      const local = mapStorage();
      const names = createNameStore({ session, local });
      expect(() => names.save('Alice')).not.toThrow();
      // The browser's copy still serves.
      expect(local.map.get(NAME_KEY)).toBe('Alice');
      expect(names.load()).toBe('Alice');
    }
    const none = createNameStore({ session: disabled, local: () => null });
    expect(() => none.save('Alice')).not.toThrow();
    expect(none.load()).toBe('');
  });
});

describe('the page name store', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("keeps the name in the page's sessionStorage and localStorage", () => {
    const session = mapStorage();
    const local = mapStorage();
    vi.stubGlobal('sessionStorage', session);
    vi.stubGlobal('localStorage', local);
    saveName('Alice');
    expect(session.map.get(NAME_KEY)).toBe('Alice');
    expect(local.map.get(NAME_KEY)).toBe('Alice');
    expect(loadName()).toBe('Alice');
    local.map.set(NAME_KEY, 'Bob'); // another window typed "Bob"
    expect(loadName()).toBe('Alice');
    session.map.clear(); // a new tab
    expect(loadName()).toBe('Bob');
  });

  it('does nothing without storage', () => {
    vi.stubGlobal('sessionStorage', undefined);
    vi.stubGlobal('localStorage', undefined);
    expect(() => saveName('Alice')).not.toThrow();
    expect(loadName()).toBe('');
  });
});
