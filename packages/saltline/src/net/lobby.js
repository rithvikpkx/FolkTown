/**
 * The Play Online panel: name entry (kept for the tab and the browser, name-store.js), Quick Play
 * (any mode, FFA or TDM), Create Room (public or private, FFA or TDM), join by code and the invite
 * link. Reads `?room=` on load. Joins go through online.js's startOnline(), loaded with a dynamic
 * import so single-player never evaluates the netcode.
 *
 * index.html holds the markup inside #net-home and loads this file after main.js. Once hud.js
 * has built the title menu, the Play online button moves beside Play and the panel moves into
 * the title screen, so both show and hide with it, and the menu's click sound and pad focus
 * cover them. While online, a Copy link button joins the pause screen. Names reach the DOM only
 * through `value` and textContent.
 */

import {
  CloseCode,
  checkName,
  isMatchMode,
  NAME_MAX_LENGTH,
  NAME_MIN_LENGTH,
  NAME_PROBLEM_TEXT,
  normalizeRoomCode,
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
} from '@folktown/shared/net';
import { loadName, saveName } from './name-store.js';
import * as netdebug from './netdebug.js';
import * as status from './status-ui.js';

const QUICK_MODE_KEY = 'folktown.net.quickMode';
const CREATE_MODE_KEY = 'folktown.net.createMode';
/** Set before a reload that should land on the panel with Quick Play focused. */
const AFTER_KEY = 'folktown.net.after';
/** A new room's mode until the player picks one: the server's default. */
const DEFAULT_CREATE_MODE = 'tdm';

/** @typedef {import('@folktown/shared/net').MatchMode} MatchMode */

/** The modes as the match screens name them (match-ui.js), lower case mid-sentence. */
const MODE_NAME = { ffa: 'free-for-all', tdm: 'Old Gold vs Black' };
const QUICK_NOTE = {
  any: 'Joins the fullest public room with a free seat, or opens one',
  ffa: 'Joins the fullest free-for-all room with a free seat, or opens one',
  tdm: 'Joins the fullest Old Gold vs Black room with a free seat, or opens one',
};
const QUICK_FINDING = {
  any: 'Finding a room\u2026',
  ffa: 'Finding a free-for-all room\u2026',
  tdm: 'Finding an Old Gold vs Black room\u2026',
};
/** What to say when the server refuses a new room with SERVER_FULL (4008), by its close reason. */
const CREATE_REFUSED = new Map([
  ['room limit', 'Too many rooms are open from your network. Join one by code, or use Quick Play.'],
  [
    'private room limit',
    'Too many private rooms are open from your network. Make a public room, or use Quick Play.',
  ],
  [
    'private rooms full',
    'No private rooms are free right now. Make a public room, or use Quick Play.',
  ],
]);
/**
 * What to say when the server refuses any join with SERVER_FULL (4008) 'seat limit': the player's
 * address already holds as many seats as one address may. Everyone behind one address (a campus
 * Wi-Fi, a residence hall, a phone carrier) shares that limit, so the text says it is per network.
 */
const SEAT_LIMIT_TEXT =
  'Too many players from your network are already playing. The limit is per network, shared by ' +
  'everyone on the same Wi-Fi or connection. Try again when one of them leaves.';

/** Shown under an empty or unfinished name; checkName's problems replace it. */
const NAME_HINT = `${NAME_MIN_LENGTH} to ${NAME_MAX_LENGTH} characters, shown to other players`;
const NAME_SAVED = 'Saved on this device';
const CODE_CHARS_PROBLEM = 'Codes use 2\u20139 and A\u2013Z, without 0, 1, I, L or O';
const CODE_LENGTH_PROBLEM = `Codes are ${ROOM_CODE_LENGTH} characters`;
const CODE_MISSING = `Enter the ${ROOM_CODE_LENGTH}-character room code`;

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
const quickNote = byId('net-quick-note');
const quickModeButtons = /** @type {HTMLButtonElement[]} */ ([
  ...document.querySelectorAll('#net-qmode button[data-mode]'),
]);
const createModeButtons = /** @type {HTMLButtonElement[]} */ ([
  ...document.querySelectorAll('#net-cmode button[data-mode]'),
]);
const codeInput = /** @type {HTMLInputElement} */ (byId('net-code'));
const codeMsg = byId('net-code-msg');
const joinButton = /** @type {HTMLButtonElement} */ (byId('net-join'));
const linkInput = /** @type {HTMLInputElement} */ (byId('net-link'));
const copyButton = /** @type {HTMLButtonElement} */ (byId('net-copy'));
const copyMsg = byId('net-copy-msg');
const stateLine = byId('net-state');
const inviteButton = /** @type {HTMLButtonElement} */ (byId('net-invite'));

/** @typedef {import('@folktown/shared/net').JoinRequest} JoinRequest */

/** @type {Promise<any> | null} */
let onlineLoad = null;
/** @type {any} */
let online = null;
let busy = false;
/** True once a join has reached a welcome: leaving then means a reload. */
let live = false;
let createPrivate = true;
/** @type {MatchMode | null} Quick Play's mode; null takes any. */
let quickMode = null;
/** @type {MatchMode} */
let createMode = DEFAULT_CREATE_MODE;
/** @type {JoinRequest | null} */
let lastJoin = null;
/** @type {HTMLElement | null} The panel control focused when the current attempt started. */
let attemptFocus = null;
/** @type {string | null} */
let room = null;
let inviteTimer = 0;
/** True once the lobby listens for the session's later welcomes (watchWelcomes). */
let watchingWelcomes = false;

if (home && openButton && panel) init();

function init() {
  // This tab's last name, else the browser's (name-store.js). A reload keeps this tab's name,
  // which decides whether a join by code sends the room's resume token.
  nameInput.value = loadName();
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
  setPrivate(createPrivate);
  setQuickMode(readMode(QUICK_MODE_KEY), false);
  setCreateMode(readMode(CREATE_MODE_KEY) || DEFAULT_CREATE_MODE, false);
  status.setStatusActions({ quickPlay: quickPlayAgain, retry, exit: exitToTitle });
  netdebug.initNetDebug();
  if (params.has('netdebug')) {
    // A handle for test tools and debugging; only with ?netdebug. (online.js owns window.__net.)
    /** @type {any} */ (window).__lobby = {
      openPanel,
      closePanel,
      start,
      status,
      netdebug,
      lastJoin: () => lastJoin,
    };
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
  // Walk mode has no title menu: once the game runs without one, stop looking.
  const observer = new MutationObserver(() => {
    if (place() || /** @type {any} */ (window).__ready) observer.disconnect();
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

  codeInput.addEventListener('input', (e) => {
    if (/** @type {InputEvent} */ (e).isComposing) return;
    const cleaned = cleanCode(codeInput.value).slice(0, ROOM_CODE_LENGTH);
    if (cleaned !== codeInput.value) {
      const at = Math.min(codeInput.selectionStart ?? cleaned.length, cleaned.length);
      codeInput.value = cleaned;
      codeInput.setSelectionRange(at, at);
    }
    checkCode(false);
    updateLink();
  });
  codeInput.addEventListener('paste', (e) => {
    // A pasted invite link becomes its code; anything else goes through the input handler.
    const text = e.clipboardData?.getData('text') || '';
    if (!/room=/i.test(text)) return;
    e.preventDefault();
    codeInput.value = cleanCode(text).slice(0, ROOM_CODE_LENGTH);
    checkCode(true);
    updateLink();
  });

  quickButton.addEventListener('click', () => start(quickRequest()));
  createButton.addEventListener('click', () =>
    start({ kind: 'create', private: createPrivate, mode: createMode }),
  );
  joinButton.addEventListener('click', join);
  privateButton.addEventListener('click', () => setPrivate(true));
  publicButton.addEventListener('click', () => setPrivate(false));
  for (const button of quickModeButtons) {
    button.addEventListener('click', () => setQuickMode(button.dataset.mode, true));
  }
  for (const button of createModeButtons) {
    button.addEventListener('click', () => setCreateMode(button.dataset.mode, true));
  }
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
  showCreateNote();
}

/**
 * @param {unknown} mode a match mode; anything else means any mode
 * @param {boolean} save keep the choice in localStorage
 */
function setQuickMode(mode, save) {
  quickMode = isMatchMode(mode) ? mode : null;
  for (const button of quickModeButtons) {
    button.setAttribute('aria-pressed', String((button.dataset.mode || null) === quickMode));
  }
  quickNote.textContent = QUICK_NOTE[quickMode || 'any'];
  if (save) saveMode(QUICK_MODE_KEY, quickMode);
}

/**
 * @param {unknown} mode a match mode; anything else is ignored
 * @param {boolean} save keep the choice in localStorage
 */
function setCreateMode(mode, save) {
  if (!isMatchMode(mode)) return;
  createMode = mode;
  for (const button of createModeButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
  }
  showCreateNote();
  if (save) saveMode(CREATE_MODE_KEY, mode);
}

function showCreateNote() {
  createNote.textContent = createPrivate
    ? `A private ${MODE_NAME[createMode]} room: players join by code or link only`
    : `A public ${MODE_NAME[createMode]} room: Quick Play players can join too`;
}

/** @returns {JoinRequest} */
function quickRequest() {
  return quickMode ? { kind: 'quick', mode: quickMode } : { kind: 'quick' };
}

/**
 * @param {string} key
 * @returns {MatchMode | null}
 */
function readMode(key) {
  try {
    const mode = localStorage.getItem(key);
    return isMatchMode(mode) ? mode : null;
  } catch {
    return null;
  }
}

/**
 * @param {string} key
 * @param {MatchMode | null} mode null forgets the choice
 */
function saveMode(key, mode) {
  try {
    if (mode) localStorage.setItem(key, mode);
    else localStorage.removeItem(key);
  } catch {}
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
 * Validates the name field with the shared name rules and shows the result. Not strict: an
 * unfinished name only shows the hint.
 * @param {boolean} strict
 */
function showNameCheck(strict) {
  const result = checkName(nameInput.value);
  if (result.ok) {
    setMsg(nameMsg, NAME_SAVED, 'ok');
    nameInput.removeAttribute('aria-invalid');
  } else if (!strict && result.problem === 'too-short') {
    setMsg(nameMsg, NAME_HINT, '');
    nameInput.removeAttribute('aria-invalid');
  } else {
    setMsg(nameMsg, NAME_PROBLEM_TEXT[result.problem], 'bad');
    nameInput.setAttribute('aria-invalid', 'true');
  }
  return result;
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
    if (msg) setMsg(msg, 'Enter a room code first, or create a room', 'bad');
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
  if (msg) setMsg(msg, ok ? 'Link copied' : 'Select the link and copy it', ok ? 'ok' : 'bad');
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
    if (!codeInput.value) setMsg(codeMsg, CODE_MISSING, 'bad');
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
  const active = document.activeElement;
  attemptFocus = active instanceof HTMLElement && panel.contains(active) ? active : null;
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
  if (request.kind === 'quick') return QUICK_FINDING[request.mode || 'any'];
  if (request.kind === 'create') {
    const mode = MODE_NAME[request.mode] || 'new';
    return `Creating a ${request.private ? 'private' : 'public'} ${mode} room\u2026`;
  }
  return `Joining room ${request.code}\u2026`;
}

/** @param {{ room?: string, private?: boolean } | undefined} info */
function joined(info) {
  setBusy(false);
  live = true;
  attemptFocus = null;
  const code = info && typeof info.room === 'string' ? info.room : '';
  if (code) {
    showRoom(code, !!info?.private);
  } else {
    setState('joined', '');
    showInvite();
  }
  closePanel(false);
  watchWelcomes();
}

/**
 * Shows the room the player is in: `?room=` in the address bar, the code box, the invite link,
 * the state line and the pause screen's Copy link button.
 * @param {string} code
 * @param {boolean} isPrivate
 */
function showRoom(code, isPrivate) {
  room = code;
  const url = new URL(location.href);
  url.searchParams.set('room', code);
  history.replaceState(history.state, '', url.href);
  codeInput.value = code;
  checkCode(false);
  updateLink();
  setState('joined', `In room ${code}${isPrivate ? ' (private)' : ''}`);
  showInvite();
}

/**
 * The first welcome resolves startOnline (joined). A later one can name another room: when
 * Quick Play's room is gone by the time the player reconnects, the session is re-queued into a
 * new room. Show that room instead, so the link and Retry point at it.
 */
function watchWelcomes() {
  const events = /** @type {any} */ (window).__G?.events;
  if (watchingWelcomes || typeof events?.on !== 'function') return;
  watchingWelcomes = true;
  events.on('net:welcome', (/** @type {any} */ w) => {
    const code = w && typeof w.room === 'string' ? w.room : '';
    if (live && code && code !== room) showRoom(code, !!w.private);
  });
}

/** @param {any} err */
function failed(err) {
  setBusy(false);
  const code = err && typeof err.code === 'number' ? err.code : -1;
  if (code < 0) console.error('[lobby] startOnline failed', err);
  const reason = err && typeof err.reason === 'string' ? err.reason : '';
  // Nothing seats a player whose network is at its seat limit, Quick Play included.
  const seatLimit = code === CloseCode.SERVER_FULL && reason === 'seat limit';
  const refusedCreate = code === CloseCode.SERVER_FULL && lastJoin?.kind === 'create' && !seatLimit;
  const message =
    (seatLimit && SEAT_LIMIT_TEXT) ||
    (refusedCreate && CREATE_REFUSED.get(reason)) ||
    (err && typeof err.message === 'string' && err.message
      ? err.message
      : code >= 0
        ? status.showClosed(code).message
        : "Couldn't connect. Try again.");
  setState('error', message);
  // A version or world mismatch the page didn't reload for, since it reloaded for one a moment
  // ago: the card with Reload. While it shows, focusPanel leaves the focus on it.
  status.offerReload(code);
  // Quick Play can still seat the player in a room with space when no new room can open.
  const noRoom = code === CloseCode.ROOM_FULL || code === CloseCode.ROOM_NOT_FOUND;
  if (noRoom || refusedCreate) focusPanel(quickButton);
  else if (code === CloseCode.BAD_HELLO) focusPanel(nameInput);
  // Starting a join takes the pointer lock, which focuses the canvas: bring focus back so
  // Escape and Tab work in the panel again.
  else if (!panel.contains(document.activeElement)) focusPanel(attemptFocus);
  attemptFocus = null;
}

/** @param {boolean} on */
function setBusy(on) {
  busy = on;
  const buttons = [quickButton, createButton, joinButton, privateButton, publicButton];
  for (const button of [...buttons, ...quickModeButtons, ...createModeButtons]) {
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
    // Show the panel so the progress and any error are visible.
    openPanel(false);
    start(quickRequest());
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
    openPanel(false);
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
    if (panel.hidden) focusQuietly(openButton);
    else focusPanel(null);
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
