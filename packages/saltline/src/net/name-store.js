/**
 * The lobby's name across reloads and tabs. The name field fills in this tab's last name
 * (sessionStorage: one tab, kept across its reloads), else this browser's (localStorage: the last
 * name any of its tabs used, so a new tab starts with it), else nothing.
 *
 * The tab's own copy matters for resuming: a room's resume token goes only with the name it was
 * filed with (resume-store.js). Say windows A ("Alice") and B ("Bob") of one browser play the same
 * room. The browser's copy says "Bob" once B has typed it, and the room's entry is Bob's once B is
 * welcomed. A's reload still fills in "Alice", so A takes a new seat instead of sending Bob's token
 * and taking B's seat over.
 *
 * Nothing here throws. Storage that is missing, disabled (a SecurityError on access), full or
 * read-only makes loads return '' and saves do nothing.
 */

/** The key, in both storages. */
export const NAME_KEY = 'folktown.net.name';

/**
 * @typedef {object} NameStorage  The parts of Web Storage used here.
 * @property {(key: string) => string | null} getItem
 * @property {(key: string, value: string) => void} setItem
 */

/** @typedef {NameStorage | (() => NameStorage | null | undefined)} StorageSource */

/**
 * @typedef {object} NameStore
 * @property {() => string} load  The name to fill the field with: this tab's, else this browser's,
 *   else ''.
 * @property {(name: string) => void} save  Keeps `name` as this tab's and this browser's.
 */

/**
 * A name store over `options.session` (this tab's storage) and `options.local` (the browser's):
 * each a NameStorage, or a function returning one (called on every operation; it may throw or
 * return null). Defaults: the page's sessionStorage and localStorage.
 *
 * @param {{ session?: StorageSource, local?: StorageSource }} [options]
 * @returns {NameStore}
 */
export function createNameStore(options = {}) {
  const session = options.session ?? pageSession;
  const local = options.local ?? pageLocal;
  return {
    load() {
      return read(session) || read(local);
    },
    save(name) {
      if (typeof name !== 'string' || name === '') return;
      write(session, name);
      write(local, name);
    },
  };
}

const page = createNameStore();

/**
 * The name the lobby's field starts with: this tab's last, else this browser's last, else ''.
 *
 * @returns {string}
 */
export function loadName() {
  return page.load();
}

/**
 * Keeps `name` for this tab's reloads, and as the name a new tab of this browser starts with.
 *
 * @param {string} name  A name that passed `checkName`, cleaned.
 */
export function saveName(name) {
  page.save(name);
}

/**
 * @param {StorageSource} source
 * @returns {NameStorage | null}
 */
function storageOf(source) {
  try {
    return (typeof source === 'function' ? source() : source) ?? null;
  } catch {
    return null;
  }
}

/**
 * @param {StorageSource} source
 * @returns {string}
 */
function read(source) {
  try {
    return storageOf(source)?.getItem(NAME_KEY) || '';
  } catch {
    return '';
  }
}

/**
 * @param {StorageSource} source
 * @param {string} name
 */
function write(source, name) {
  try {
    storageOf(source)?.setItem(NAME_KEY, name);
  } catch {}
}

/** @returns {NameStorage | null} */
function pageSession() {
  return globalThis.sessionStorage ?? null;
}

/** @returns {NameStorage | null} */
function pageLocal() {
  return globalThis.localStorage ?? null;
}
