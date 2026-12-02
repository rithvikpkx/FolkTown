/**
 * The Play Online panel: name entry (kept in localStorage), Quick Play, Create Room (public or
 * private), join by code and the invite link. Reads `?room=` on load. Joins go through G1's
 * startOnline(), loaded with a dynamic import so single-player never evaluates the netcode.
 *
 * index.html holds the markup inside #net-home and loads this file after main.js. Once hud.js
 * has built the title menu, the Play online button moves beside Play and the panel moves into
 * the title screen, so both show and hide with it, and the menu's click sound and pad focus
 * cover them. While online, a Copy link button joins the pause screen. Names reach the DOM only
 * through `value` and textContent.
 */

import * as netdebug from './netdebug.js';
import * as status from './status-ui.js';

const NAME_KEY = 'folktown.net.name';
/** Set before a reload that should land on the panel with Quick Play focused. */
const AFTER_KEY = 'folktown.net.after';

// TEMP: local copies of C's rules from @folktown/shared/net (names.ts, protocol.ts), until the
// package index re-exports them. Swap for the imports then.
const NAME_MIN = 2;
const NAME_MAX = 16;
const ROOM_CODE_LENGTH = 6;
const ROOM_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

/** @param {number} c a code point */
function isInvisible(c) {
  return (
    c < 0x20 ||
    (c >= 0x7f && c <= 0x9f) ||
    c === 0xad ||
    (c >= 0x200b && c <= 0x200f) ||
    (c >= 0x202a && c <= 0x202e) ||
    (c >= 0x2060 && c <= 0x2069) ||
    c === 0xfeff
  );
}

/**
 * @param {string} raw
 * @returns {{ ok: true, name: string } | { ok: false, reason: string }}
 */
function checkName(raw) {
  let name = '';
  for (const ch of raw) if (!isInvisible(ch.codePointAt(0) ?? 0)) name += ch;
  name = name.replace(/\s+/g, ' ').trim();
  const length = [...name].length;
  if (length < NAME_MIN) return { ok: false, reason: 'short' };
  if (length > NAME_MAX) return { ok: false, reason: 'long' };
  return { ok: true, name };
}

/** @param {string} raw */
function normalizeRoomCode(raw) {
  const code = raw.trim().toUpperCase();
  if (code.length !== ROOM_CODE_LENGTH) return null;
  for (const ch of code) if (!ROOM_CODE_ALPHABET.includes(ch)) return null;
  return code;
}

const NAME_HINT = '2 to 16 characters. Other players see this name.';
/** @type {Record<string, string>} */
const NAME_PROBLEM = {
  short: 'Use at least 2 characters.',
  long: 'Use 16 characters or fewer.',
  blocked: 'Pick a different name.',
  chars: 'Use letters, numbers and spaces.',
};
const CODE_CHARS_PROBLEM = 'Codes use 2\u20139 and A\u2013Z, without 0, 1, I, L or O.';
const CODE_LENGTH_PROBLEM = 'Codes are 6 characters.';

/** @param {string} id */
const byId = (id) => /** @type {HTMLElement} */ (document.getElementById(id));

const home = byId('net-home');
const openButton = /** @type {HTMLButtonElement} */ (byId('net-open'));
const panel = byId('net-lobby');
const closeButton = byId('net-close');
const nameInput = /** @type {HTMLInputElement} */ (byId('net-name'));
const nameMsg = byId('net-name-msg');
const quickButton = /** @type {HTMLButtonElement} */ (byId('net-quick'));
const privateButton = /** @type {HTMLButtonElement} */ (byId('net-private'));
const publicButton = /** @type {HTMLButtonElement} */ (byId('net-public'));
const createButton = /** @type {HTMLButtonElement} */ (byId('net-create'));
const createNote = byId('net-create-note');
const codeInput = /** @type {HTMLInputElement} */ (byId('net-code'));
const codeMsg = byId('net-code-msg');
const joinButton = /** @type {HTMLButtonElement} */ (byId('net-join'));
const linkInput = /** @type {HTMLInputElement} */ (byId('net-link'));
const copyButton = /** @type {HTMLButtonElement} */ (byId('net-copy'));
const copyMsg = byId('net-copy-msg');
const stateLine = byId('net-state');
const inviteButton = /** @type {HTMLButtonElement} */ (byId('net-invite'));

/** @typedef {{ kind: 'quick' } | { kind: 'room', code: string } | { kind: 'create', private: boolean }} JoinRequest */

/** @type {Promise<any> | null} */
let onlineLoad = null;
/** @type {any} */
let online = null;
let busy = false;
/** True once a join has reached a welcome: leaving then means a reload. */
let live = false;
let createPrivate = true;
/** @type {JoinRequest | null} */
let lastJoin = null;
/** @type {string | null} */
let room = null;
let inviteTimer = 0;

if (home && openButton && panel) init();

function init() {
  try {
    nameInput.value = localStorage.getItem(NAME_KEY) || '';
  } catch {}
  showNameCheck(false);

  const params = new URLSearchParams(location.search);
  const roomParam = (params.get('room') || '').trim();
  if (roomParam) codeInput.value = cleanCode(roomParam).slice(0, 12);
  checkCode(!!roomParam);
  updateLink();

  let after = '';
  try {
    after = sessionStorage.getItem(AFTER_KEY) || '';
    sessionStorage.removeItem(AFTER_KEY);
  } catch {}

  wire();
  status.setStatusActions({ quickPlay: quickPlayAgain, retry, exit: exitToTitle });
  netdebug.initNetDebug();
  if (params.has('netdebug')) {
    // A handle for test tools and debugging; only with ?netdebug.
    /** @type {any} */ (window).__net = { openPanel, closePanel, start, status, netdebug };
  }

  const wantPanel = !!roomParam || after === 'quick';
  placeWhenMenuReady(wantPanel, after === 'quick' ? quickButton : null);
}

// ---------------------------------------------------------------------------------------------
// Placement: move the button and panel into hud.js's title menu once it exists.

/**
 * @param {boolean} wantPanel open the panel once placed
 * @param {HTMLElement | null} focusTarget what to focus when the title shows
 */
function placeWhenMenuReady(wantPanel, focusTarget) {
  const place = () => {
    const deploy = document.querySelector('#ui .menu .m-title [data-act="deploy"]');
    const screen = deploy?.closest('.m-screen');
    const menu = screen?.closest('.menu');
    if (!deploy || !screen || !menu) return false;

    deploy.after(openButton);
    screen.appendChild(panel);
    deploy.parentElement?.addEventListener('click', onTitleAction);
    const pausedActions = menu.querySelector('.m-screen[data-s="paused"] .m-actions');
    if (pausedActions && inviteButton) pausedActions.appendChild(inviteButton);
    home.remove();

    // hud focuses Play 30 ms after a screen shows; focus the panel after that.
    const onScreen = () => {
      if (menu.getAttribute('data-screen') === 'title' && !panel.hidden) {
        window.setTimeout(() => focusPanel(focusTarget), 60);
        focusTarget = null;
      }
    };
    new MutationObserver(onScreen).observe(menu, {
      attributes: true,
      attributeFilter: ['data-screen'],
    });
    if (wantPanel) {
      openPanel(false);
      onScreen();
    }
    return true;
  };
  if (place()) return;
  const observer = new MutationObserver(() => {
    if (place()) observer.disconnect();
  });
  observer.observe(document.getElementById('ui') || document.body, {
    childList: true,
    subtree: true,
  });
}

/** Play, Settings or Controls on the title: get out of their way. */
function onTitleAction(/** @type {MouseEvent} */ e) {
  const target = /** @type {HTMLElement} */ (e.target);
  if (!panel.hidden && target.closest('[data-act]')) closePanel(false);
}

// ---------------------------------------------------------------------------------------------
// Panel

function wire() {
  openButton.addEventListener('click', () => {
    if (panel.hidden) openPanel(true);
    else closePanel(true);
  });
  closeButton.addEventListener('click', () => closePanel(true));
  panel.addEventListener('keydown', onPanelKey);

  nameInput.addEventListener('input', () => {
    const result = showNameCheck(false);
    if (result.ok) saveName(result.name);
  });
  nameInput.addEventListener('blur', () => {
    if (nameInput.value) showNameCheck(true);
  });

  codeInput.addEventListener('input', () => {
    const cleaned = cleanCode(codeInput.value);
    if (cleaned !== codeInput.value) {
      const at = Math.min(codeInput.selectionStart ?? cleaned.length, cleaned.length);
      codeInput.value = cleaned;
      codeInput.setSelectionRange(at, at);
    }
    checkCode(false);
    updateLink();
  });
  codeInput.addEventListener('paste', (e) => {
    const text = e.clipboardData?.getData('text') || '';
    if (!/room=/i.test(text)) return;
    e.preventDefault();
    codeInput.value = cleanCode(text).slice(0, ROOM_CODE_LENGTH);
    checkCode(true);
    updateLink();
  });

  quickButton.addEventListener('click', () => start({ kind: 'quick' }));
  createButton.addEventListener('click', () => start({ kind: 'create', private: createPrivate }));
  joinButton.addEventListener('click', join);
  privateButton.addEventListener('click', () => setPrivate(true));
  publicButton.addEventListener('click', () => setPrivate(false));
  copyButton.addEventListener('click', () => copyLink(copyMsg));
  linkInput.addEventListener('focus', () => linkInput.select());
  inviteButton?.addEventListener('click', copyInvite);
}

/** @param {boolean} focus */
function openPanel(focus = true) {
  if (panel.hidden) {
    const menus = /** @type {any} */ (window).__G?.game?.menus;
    if (menus?.panelOpen) menus.closePanel();
    panel.hidden = false;
    openButton.setAttribute('aria-expanded', 'true');
    loadOnline();
  }
  if (focus) focusPanel(null);
}

/** @param {boolean} restoreFocus */
function closePanel(restoreFocus = true) {
  if (panel.hidden) return;
  panel.hidden = true;
  openButton.setAttribute('aria-expanded', 'false');
  if (restoreFocus) focusQuietly(openButton);
}

/** @param {HTMLElement | null} target */
function focusPanel(target) {
  if (panel.hidden || status.isStatusCardOpen()) return;
  if (!target) {
    if (!checkName(nameInput.value).ok) target = nameInput;
    else if (normalizeRoomCode(codeInput.value)) target = joinButton;
    else target = quickButton;
  }
  focusQuietly(target);
}

/** @param {HTMLElement} el */
function focusQuietly(el) {
  try {
    el.focus({ preventScroll: true });
  } catch {}
}

/** @param {KeyboardEvent} e */
function onPanelKey(e) {
  if (e.code === 'Escape') {
    e.preventDefault();
    e.stopPropagation();
    closePanel(true);
  } else if (e.code === 'Enter' || e.code === 'NumpadEnter') {
    // loop.js starts single-player on Enter from anything but a button.
    e.stopPropagation();
    if (e.target === nameInput) {
      e.preventDefault();
      const result = showNameCheck(true);
      if (!result.ok) return;
      if (normalizeRoomCode(codeInput.value)) join();
      else focusQuietly(quickButton);
    } else if (e.target === codeInput) {
      e.preventDefault();
      join();
    }
  } else if (e.code === 'Tab') {
    const items = [...panel.querySelectorAll('button, input')].filter(
      (el) => !(/** @type {HTMLButtonElement} */ (el).disabled) && el.getClientRects().length > 0,
    );
    if (!items.length) return;
    const first = /** @type {HTMLElement} */ (items[0]);
    const last = /** @type {HTMLElement} */ (items[items.length - 1]);
    if (e.shiftKey && (document.activeElement === first || document.activeElement === panel)) {
      last.focus();
      e.preventDefault();
    } else if (!e.shiftKey && document.activeElement === last) {
      first.focus();
      e.preventDefault();
    }
  }
}

/** @param {boolean} on */
function setPrivate(on) {
  createPrivate = on;
  privateButton.setAttribute('aria-pressed', String(on));
  publicButton.setAttribute('aria-pressed', String(!on));
  createNote.textContent = on
    ? 'Private rooms take players by code or link only.'
    : 'Public rooms also take Quick Play players.';
}

/**
 * @param {HTMLElement} el
 * @param {string} text
 * @param {'' | 'ok' | 'bad'} tone
 */
function setMsg(el, text, tone) {
  el.textContent = text;
  el.classList.toggle('ok', tone === 'ok');
  el.classList.toggle('bad', tone === 'bad');
}

/**
 * Validates the name field and shows the result. Not strict: a short name only shows the hint.
 * @param {boolean} strict
 */
function showNameCheck(strict) {
  const result = checkName(nameInput.value);
  if (result.ok) {
    setMsg(nameMsg, 'Saved on this device. Other players see this name.', 'ok');
    nameInput.removeAttribute('aria-invalid');
  } else if (!strict && result.reason === 'short') {
    setMsg(nameMsg, NAME_HINT, '');
    nameInput.removeAttribute('aria-invalid');
  } else {
    setMsg(nameMsg, NAME_PROBLEM[result.reason] || NAME_PROBLEM.blocked, 'bad');
    nameInput.setAttribute('aria-invalid', 'true');
  }
  return result;
}

/** @param {string} name */
function saveName(name) {
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch {}
}

/**
 * Uppercases, drops spaces and dashes, and pulls the code out of a pasted link.
 * @param {string} raw
 */
function cleanCode(raw) {
  let text = raw;
  const match = /[?&#]room=([^&#\s]*)/i.exec(text);
  if (match) {
    try {
      text = decodeURIComponent(match[1]);
    } catch {
      text = match[1];
    }
  }
  return text.toUpperCase().replace(/[\s-]+/g, '');
}

/**
 * Validates the code field and shows the result.
 * @param {boolean} strict flag an incomplete code too
 * @returns {string | null} the code, if valid
 */
function checkCode(strict) {
  const raw = codeInput.value;
  const code = raw ? normalizeRoomCode(raw) : null;
  let problem = '';
  if (raw && !code) {
    const badChar = [...raw].some((ch) => !ROOM_CODE_ALPHABET.includes(ch));
    if (badChar) problem = CODE_CHARS_PROBLEM;
    else if (strict || raw.length > ROOM_CODE_LENGTH) problem = CODE_LENGTH_PROBLEM;
  }
  setMsg(codeMsg, problem, problem ? 'bad' : '');
  if (problem) codeInput.setAttribute('aria-invalid', 'true');
  else codeInput.removeAttribute('aria-invalid');
  return code;
}

// ---------------------------------------------------------------------------------------------
// Invite link

/** @param {string} code */
function linkFor(code) {
  return `${location.origin}${location.pathname}?room=${code}`;
}

function currentLink() {
  const code = room || normalizeRoomCode(codeInput.value);
  return code ? linkFor(code) : '';
}

function updateLink() {
  linkInput.value = currentLink();
}

/**
 * Copies the invite link and reports the result in `msg`.
 * @param {HTMLElement | null} msg
 * @returns {Promise<boolean>}
 */
async function copyLink(msg) {
  const link = currentLink();
  if (!link) {
    if (msg) setMsg(msg, 'Enter a room code first, or create a room.', 'bad');
    return false;
  }
  linkInput.value = link;
  let ok = false;
  try {
    await navigator.clipboard.writeText(link);
    ok = true;
  } catch {
    // No clipboard permission (or an old browser): copy from the selected field instead.
    try {
      linkInput.focus();
      linkInput.select();
      ok = document.execCommand('copy');
    } catch {}
  }
  if (msg) setMsg(msg, ok ? 'Link copied.' : 'Select the link and copy it.', ok ? 'ok' : 'bad');
  return ok;
}

async function copyInvite() {
  const ok = await copyLink(null);
  inviteButton.textContent = ok ? 'Link copied' : `Room ${room}`;
  window.clearTimeout(inviteTimer);
  inviteTimer = window.setTimeout(showInvite, 2000);
}

function showInvite() {
  if (!inviteButton) return;
  inviteButton.hidden = !(live && room);
  if (room) inviteButton.textContent = `Copy link \u00b7 ${room}`;
}

// ---------------------------------------------------------------------------------------------
// Joining

function loadOnline() {
  if (!onlineLoad) {
    onlineLoad = import('./online.js').then(
      (mod) => {
        online = mod;
        return mod;
      },
      (err) => {
        onlineLoad = null;
        throw err;
      },
    );
  }
  return onlineLoad;
}

function join() {
  const code = checkCode(true);
  if (!code) {
    if (!codeInput.value) setMsg(codeMsg, 'Enter the 6-character room code.', 'bad');
    focusQuietly(codeInput);
    return;
  }
  start({ kind: 'room', code });
}

/**
 * Starts online play. Call it from a click or key handler: startOnline takes pointer lock and
 * resumes audio while the gesture is still valid.
 * @param {JoinRequest} request
 */
function start(request) {
  if (busy) return;
  const check = showNameCheck(true);
  if (!check.ok) {
    openPanel(false);
    focusQuietly(nameInput);
    return;
  }
  if (nameInput.value !== check.name) nameInput.value = check.name;
  saveName(check.name);
  lastJoin = request;
  setBusy(true);
  setState('connecting', connectingText(request));

  const options = { name: check.name, join: request };
  /** @type {Promise<any>} */
  let result;
  try {
    result = online
      ? Promise.resolve(online.startOnline(options))
      : loadOnline().then((mod) => mod.startOnline(options));
  } catch (err) {
    result = Promise.reject(err);
  }
  result.then(joined, failed);
}

/** @param {JoinRequest} request */
function connectingText(request) {
  if (request.kind === 'quick') return 'Finding a room\u2026';
  if (request.kind === 'create') {
    return request.private ? 'Creating a private room\u2026' : 'Creating a public room\u2026';
  }
  return `Joining room ${request.code}\u2026`;
}

/** @param {{ room?: string, private?: boolean } | undefined} info */
function joined(info) {
  setBusy(false);
  live = true;
  const code = info && typeof info.room === 'string' ? info.room : '';
  if (code) {
    room = code;
    const url = new URL(location.href);
    url.searchParams.set('room', code);
    history.replaceState(history.state, '', url.href);
    codeInput.value = code;
    checkCode(false);
    updateLink();
  }
  setState('joined', code ? `In room ${code}${info?.private ? ' (private)' : ''}` : '');
  showInvite();
  closePanel(false);
}

/** @param {any} err */
function failed(err) {
  setBusy(false);
  const code = err && typeof err.code === 'number' ? err.code : -1;
  if (code < 0) console.error('[lobby] startOnline failed', err);
  const message =
    err && typeof err.message === 'string' && err.message
      ? err.message
      : code >= 0
        ? status.showClosed(code).message
        : "Couldn't connect. Try again.";
  setState('error', message);
  if (code === 4004 || code === 4005) focusPanel(quickButton);
  else if (code === 4000) focusPanel(nameInput);
}

/** @param {boolean} on */
function setBusy(on) {
  busy = on;
  for (const button of [quickButton, createButton, joinButton, privateButton, publicButton]) {
    button.disabled = on;
  }
}

/**
 * @param {'idle' | 'connecting' | 'joined' | 'error'} state
 * @param {string} text
 */
function setState(state, text) {
  panel.dataset.state = state;
  stateLine.textContent = text;
}

// ---------------------------------------------------------------------------------------------
// Status card actions

function quickPlayAgain() {
  if (!live) {
    start({ kind: 'quick' });
    return;
  }
  // The session is over and the page can't host a second one: reload onto the panel.
  try {
    sessionStorage.setItem(AFTER_KEY, 'quick');
  } catch {}
  leave(null);
}

function retry() {
  if (!lastJoin) {
    exitToTitle();
    return;
  }
  if (!live) {
    start(lastJoin);
    return;
  }
  // Reload with the room in the URL: the panel opens on it with Join focused.
  leave(room);
}

function exitToTitle() {
  if (!live) {
    status.hideStatus();
    setState('idle', '');
    focusPanel(null);
    return;
  }
  leave(null);
}

/**
 * Leaves the room and reloads, keeping `room` in the URL or dropping it.
 * @param {string | null} keepRoom
 */
function leave(keepRoom) {
  try {
    online?.stopOnline?.();
  } catch (err) {
    console.error('[lobby] stopOnline failed', err);
  }
  const url = new URL(location.href);
  if (keepRoom) url.searchParams.set('room', keepRoom);
  else url.searchParams.delete('room');
  location.replace(url.href);
}
