/**
 * Resume tokens kept across tabs and reloads: for each game server and room, the newest token the
 * server welcomed this browser with and the name that joined, in localStorage (one key per server
 * and room, shared by the browser's tabs). A tab that joins the room by its code under that same
 * name sends the token as `hello.resume`: a second tab takes the seat over (the first closes with
 * 4001), and a reload or Rejoin while the link is down claims the seat the server still holds (a
 * connected tab's Leave or pagehide frees it). Under another name the join sends no token and
 * takes a new seat, so two people can play one room from one browser.
 *
 * - The server rotates a seat's token on every welcome (rooms.ts), so save on every welcome.
 * - The name is the one the hello sent (the lobby's name field, cleaned), not the welcome's
 *   de-duplicated one: after a reload the lobby fills in the tab's last name again (name-store.js).
 * - One entry per server and room, the latest welcome's: when two names play one room from one
 *   browser, only the name welcomed last can resume there, and the other joins as a new player.
 * - Clear on Leave only when leaving frees the seat (the link is up) and the stored token is still
 *   this tab's (`clearResume`'s `onlyIfToken`), and when the room is gone (4005) or the seat is
 *   (4006). Keep it on 4001: the tab that took the seat over saved its own.
 * - Every read checks the entry: a room code, a token of the protocol's shape (16–64 base64url
 *   characters), a name (1 to `MAX_RAW_NAME_LENGTH` UTF-16 units), the server and room it is filed
 *   under. Anything else is dropped, entries saved before names were kept included. Nothing
 *   expires on read: the server judges a token, and seats a hello whose token it doesn't know by
 *   its join (rooms.ts `join`).
 * - Every save drops entries older than `MAX_AGE_MS` and keeps the newest `MAX_ROOMS`.
 * - Nothing here throws. Storage that is missing, disabled (a SecurityError on access), full or
 *   read-only (Safari private mode) makes saves return false and loads return null.
 */
import {
  isResumeToken,
  isRoomCode,
  MAX_RAW_NAME_LENGTH,
  normalizeRoomCode,
} from '@folktown/shared/net';

/** A save drops entries older than this, ms (6 h). */
export const MAX_AGE_MS = 6 * 60 * 60 * 1000;
/** A save keeps at most this many rooms, dropping the oldest. */
export const MAX_ROOMS = 8;
/** The localStorage keys: this prefix, the room code, '@' and the server's URL. */
export const KEY_PREFIX = 'folktown.net.resume:';
/** Server URLs longer than this are refused. */
const MAX_SERVER_LENGTH = 512;

/**
 * @typedef {object} StorageLike  The parts of Web Storage (`localStorage`) used here.
 * @property {number} length
 * @property {(index: number) => string | null} key
 * @property {(key: string) => string | null} getItem
 * @property {(key: string, value: string) => void} setItem
 * @property {(key: string) => void} removeItem
 */

/**
 * @typedef {object} ResumeEntry  What one key holds (as JSON).
 * @property {string} server  The server's URL, normalized (`URL.href`).
 * @property {string} room  The room code.
 * @property {string} token  The newest resume token.
 * @property {string} name  The name the token's join sent (`hello.name`).
 * @property {number} at  When it was saved (`Date.now()`).
 */

/**
 * @typedef {object} ResumeStore
 * @property {(server: string, room: string, token: string, name: string) => boolean} save  Files
 *   `token` as the newest for the server and room, with the `name` its join sent; false if it was
 *   not stored (bad arguments, no storage).
 * @property {(server: string, room: string, name: string) => string | null} load  The token filed
 *   for the server and room if it was filed with `name`, else null (the entry stays).
 * @property {(server: string, room: string, onlyIfToken?: string | null) => boolean} clear
 *   Forgets the server and room's token (with `onlyIfToken`, only while that token is the one
 *   filed); true if an entry was removed.
 */

/**
 * A store over `options.storage`: a StorageLike, or a function returning one (called on every
 * operation; it may throw). Default: the page's localStorage.
 *
 * @param {{ storage?: StorageLike | (() => StorageLike | null), now?: () => number }} [options]
 *   `now`: the clock for the saved times (default `Date.now`).
 * @returns {ResumeStore}
 */
export function createResumeStore(options = {}) {
  const source = options.storage ?? pageStorage;
  const now = options.now ?? Date.now;

  /** @returns {StorageLike | null} */
  function storage() {
    try {
      return (typeof source === 'function' ? source() : source) ?? null;
    } catch {
      return null;
    }
  }

  return {
    save(server, room, token, name) {
      const id = place(server, room);
      const s = storage();
      if (!id || !s || !isResumeToken(token) || !isName(name)) return false;
      const at = now();
      try {
        prune(s, at, id.key);
      } catch {}
      try {
        s.setItem(id.key, JSON.stringify({ server: id.server, room: id.room, token, name, at }));
        return true;
      } catch {
        return false;
      }
    },

    load(server, room, name) {
      const id = place(server, room);
      const s = storage();
      if (!id || !s) return null;
      try {
        const entry = read(s, id.key);
        return entry && entry.name === name ? entry.token : null;
      } catch {
        return null;
      }
    },

    clear(server, room, onlyIfToken = null) {
      const id = place(server, room);
      const s = storage();
      if (!id || !s) return false;
      try {
        const raw = s.getItem(id.key);
        if (raw === null) return false;
        const entry = parse(id.key, raw);
        if (entry && onlyIfToken !== null && entry.token !== onlyIfToken) return false;
        s.removeItem(id.key);
        return true;
      } catch {
        return false;
      }
    },
  };
}

const page = createResumeStore();

/**
 * Files `token` as the newest resume token for the server and room, in localStorage, with the
 * name its join sent.
 *
 * @param {string} server  The game server's URL (`ws://` or `wss://`).
 * @param {string} room  The room code (the welcome's `room`).
 * @param {string} token  The welcome's `resume`.
 * @param {string} name  The hello's `name`: the name as typed, not the welcome's.
 * @returns {boolean} false if it was not stored (bad arguments, no storage, storage full)
 */
export function saveResume(server, room, token, name) {
  return page.save(server, room, token, name);
}

/**
 * The resume token filed for the server and room, if it was filed with `name`; else null.
 *
 * @param {string} server
 * @param {string} room
 * @param {string} name  The name the join sends.
 * @returns {string | null}
 */
export function loadResume(server, room, name) {
  return page.load(server, room, name);
}

/**
 * Forgets the server and room's token. With `onlyIfToken`, only while that token is the one
 * filed: a tab whose seat another tab took over leaves the newer token alone.
 *
 * @param {string} server
 * @param {string} room
 * @param {string | null} [onlyIfToken]
 * @returns {boolean} true if an entry was removed
 */
export function clearResume(server, room, onlyIfToken = null) {
  return page.clear(server, room, onlyIfToken);
}

/** @returns {StorageLike | null} */
function pageStorage() {
  return globalThis.localStorage ?? null;
}

/**
 * The normalized server and room and their key, or null when either is not valid.
 *
 * @param {unknown} server
 * @param {unknown} room
 * @returns {{ server: string, room: string, key: string } | null}
 */
function place(server, room) {
  const href = serverHref(server);
  const code = typeof room === 'string' ? normalizeRoomCode(room) : null;
  if (href === null || code === null) return null;
  return { server: href, room: code, key: keyOf(href, code) };
}

/**
 * @param {unknown} server
 * @returns {string | null}
 */
function serverHref(server) {
  if (typeof server !== 'string' || server.length > MAX_SERVER_LENGTH) return null;
  try {
    const href = new URL(server).href;
    return href.length > MAX_SERVER_LENGTH ? null : href;
  } catch {
    return null;
  }
}

/**
 * @param {string} server
 * @param {string} room
 */
function keyOf(server, room) {
  return `${KEY_PREFIX}${room}@${server}`;
}

/**
 * A name a hello can carry: 1 to `MAX_RAW_NAME_LENGTH` UTF-16 units.
 *
 * @param {unknown} name
 * @returns {name is string}
 */
function isName(name) {
  return typeof name === 'string' && name.length > 0 && name.length <= MAX_RAW_NAME_LENGTH;
}

/**
 * The entry `raw` holds if it is well-formed and filed under its own key `key`, else null.
 *
 * @param {string} key
 * @param {string} raw
 * @returns {ResumeEntry | null}
 */
function parse(key, raw) {
  let v;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!v || typeof v !== 'object') return null;
  const { server, room, token, name, at } = v;
  if (!isRoomCode(room) || !isResumeToken(token) || !isName(name) || !Number.isFinite(at)) {
    return null;
  }
  if (serverHref(server) !== server || keyOf(server, room) !== key) return null;
  return { server, room, token, name, at };
}

/**
 * The entry at `key`; a malformed one is removed.
 *
 * @param {StorageLike} s
 * @param {string} key
 * @returns {ResumeEntry | null}
 */
function read(s, key) {
  const raw = s.getItem(key);
  if (raw === null) return null;
  const entry = parse(key, raw);
  if (!entry) s.removeItem(key);
  return entry;
}

/**
 * Before a save to `saving`: removes malformed entries and those saved more than `MAX_AGE_MS`
 * from `at` (either way, in case the clock moved), then the oldest beyond `MAX_ROOMS - 1`.
 *
 * @param {StorageLike} s
 * @param {number} at
 * @param {string} saving
 */
function prune(s, at, saving) {
  const keys = [];
  for (let i = 0; i < s.length; i++) {
    const k = s.key(i);
    if (k !== null && k !== saving && k.startsWith(KEY_PREFIX)) keys.push(k);
  }
  const kept = [];
  for (const k of keys) {
    const entry = read(s, k);
    if (!entry) continue;
    if (Math.abs(at - entry.at) > MAX_AGE_MS) s.removeItem(k);
    else kept.push({ k, at: entry.at });
  }
  kept.sort((a, b) => b.at - a.at);
  for (const { k } of kept.slice(MAX_ROOMS - 1)) s.removeItem(k);
}
