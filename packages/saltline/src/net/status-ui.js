/**
 * Connection status screens for online play:
 * - a banner while connecting or reconnecting, with the attempt count ("Server restarting" after
 *   the server said so), or while Quick Play finds a new room because the old one closed;
 * - the away notice, counting down to removal for inactivity;
 * - a card for close codes that end the session, with Quick Play, Try again and Back to title;
 * - a card with Reload for a version or world mismatch the page won't reload for by itself, after
 *   a welcome (socket.js) or before one (lobby.js, through offerReload).
 *
 * online.js calls these; lobby.js supplies the default card actions with setStatusActions().
 * Nothing runs at import time: the DOM is built inside #app on the first call. Text reaches the
 * DOM only through textContent. The styles live in index.html (the "online" section); the banner
 * and the away notice move below the match bar while it shows.
 */

import { AWAY_TIMEOUT_MS, CloseCode, closeInfo, MAX_PLAYERS } from '@folktown/shared/net';

/** @typedef {import('@folktown/shared/net').CloseInfo} CloseInfo */
/** @typedef {{ retry?: () => void, quickPlay?: () => void, exit?: () => void }} StatusActions */

/**
 * A length of time as the cards say it: whole minutes ("2 minutes"), else seconds ("90 seconds").
 * @param {number} ms
 */
export function durationText(ms) {
  const s = Math.round(ms / 1000);
  const [n, unit] = s % 60 === 0 && s > 0 ? [s / 60, 'minute'] : [s, 'second'];
  return `${n} ${unit}${n === 1 ? '' : 's'}`;
}

/** Allowed action button labels on a close-code card (V-NET-041). */
export const ALLOWED_CARD_ACTIONS = Object.freeze([
  'Quick Play',
  'Rejoin',
  'Try again',
  'Reload',
  'Back to title',
]);

/** Minimum interval between automatic or card-triggered page reloads, ms (at most once a minute, V-NET-041). */
export const RELOAD_GUARD_MS = 60_000;

/**
 * Creates a rate-limiter allowing at most one reload per `windowMs` (default 60,000 ms).
 * @param {{ windowMs?: number, now?: () => number }} [options]
 */
export function createReloadGuard(options = {}) {
  const windowMs = options.windowMs ?? RELOAD_GUARD_MS;
  const now = options.now ?? (() => Date.now());
  let lastReloadAt = -Infinity;
  return {
    canReload() {
      return now() - lastReloadAt >= windowMs;
    },
    tryReload(reloadFn = () => location.reload()) {
      const t = now();
      if (t - lastReloadAt < windowMs) return false;
      lastReloadAt = t;
      reloadFn();
      return true;
    },
    reset() {
      lastReloadAt = -Infinity;
    },
  };
}

const defaultReloadGuard = createReloadGuard();

/** Resets the module-level reload guard (for tests). */
export function resetReloadGuard() {
  defaultReloadGuard.reset();
}

/** One-sentence fallback reason for unknown or future close codes. */
const DEFAULT_CLOSE_DETAIL = 'The connection to the game server closed unexpectedly.';

/**
 * Single-sentence plain-language reason per close code (V-NET-041).
 * @type {ReadonlyMap<number, string>}
 */
const CARD_REASON = new Map([
  [CloseCode.NORMAL, 'The server ended the session.'],
  [CloseCode.PROTOCOL_ERROR, 'The server closed the connection after an invalid message.'],
  [CloseCode.MESSAGE_TOO_BIG, 'The server closed the connection after an oversized message.'],
  [CloseCode.INTERNAL_ERROR, 'The room hit an unexpected server error, so try joining again.'],
  [CloseCode.SERVER_RESTART, 'The game server is restarting and will be back in a moment.'],
  [CloseCode.BAD_HELLO, 'The server refused the join request, so check your name and try again.'],
  [CloseCode.TAKEOVER, 'Your seat is now playing in another tab or window.'],
  [CloseCode.VERSION_MISMATCH, 'Reload the page to load the newest game version.'],
  [CloseCode.WORLD_MISMATCH, 'Reload the page to load the updated campus map.'],
  [
    CloseCode.ROOM_FULL,
    `All ${MAX_PLAYERS} seats in that room are taken, so use Quick Play to find space.`,
  ],
  [
    CloseCode.ROOM_NOT_FOUND,
    'That room has closed or could not be found, so use Quick Play to join another.',
  ],
  [CloseCode.AWAY_TOO_LONG, `Your seat sent nothing for ${durationText(AWAY_TIMEOUT_MS)}.`],
  [
    CloseCode.RATE_LIMIT,
    'The server closed the connection because too many messages arrived at once.',
  ],
  [CloseCode.SERVER_FULL, 'The game server is at full capacity, so try again in a moment.'],
]);

/**
 * The line under `showClosed()`'s modal headline, preserving multi-sentence guidance where existing UI screens use it.
 * @type {ReadonlyMap<number, string>}
 */
const DETAIL = new Map([
  [CloseCode.NORMAL, 'The server ended the session.'],
  [CloseCode.PROTOCOL_ERROR, 'The server closed the connection.'],
  [CloseCode.MESSAGE_TOO_BIG, 'The server closed the connection.'],
  [CloseCode.BAD_HELLO, 'The server turned the join down. Check your name and try again.'],
  [CloseCode.TAKEOVER, 'Your seat is now playing in another tab or window.'],
  [CloseCode.ROOM_FULL, `All ${MAX_PLAYERS} seats are taken. Quick Play finds a room with space.`],
  [CloseCode.ROOM_NOT_FOUND, 'The room may have closed. Quick Play finds a room with space.'],
  [CloseCode.AWAY_TOO_LONG, `Your seat sent nothing for ${durationText(AWAY_TIMEOUT_MS)}.`],
  [CloseCode.RATE_LIMIT, 'The server closed the connection.'],
  [CloseCode.SERVER_FULL, 'The server is at capacity. Try again in a moment.'],
]);

/**
 * Maps any WebSocket close code (every `CloseCode` in `@folktown/shared/net` plus unknown/future codes)
 * to its user-facing card specification (`title`, one-sentence `reason`, and 1–3 allowed `actions`,
 * with `Reload` gated to at most once per minute via `reloadGuard`).
 *
 * @param {number} code
 * @param {{ reloadGuard?: { canReload: () => boolean } }} [options]
 * @returns {{ code: number, name: string, title: string, reason: string, actions: string[], primary: string }}
 */
export function closeCardFor(code, options = {}) {
  const numeric = Number.isInteger(code) ? code : 0;
  const info = closeInfo(numeric);
  const title = info.message || 'Connection lost';
  const reason = CARD_REASON.get(numeric) ?? DEFAULT_CLOSE_DETAIL;
  const guard = options.reloadGuard ?? defaultReloadGuard;

  /** @type {string[]} */
  let actions;
  if (info.action === 'quick-play') {
    actions = ['Quick Play', 'Back to title'];
  } else if (info.action === 'reload') {
    actions = guard.canReload() ? ['Reload', 'Back to title'] : ['Back to title'];
  } else if (numeric === CloseCode.AWAY_TOO_LONG) {
    actions = ['Rejoin', 'Back to title'];
  } else if (
    numeric === CloseCode.SERVER_FULL ||
    numeric === CloseCode.BAD_HELLO ||
    info.action === 'reconnect'
  ) {
    actions = ['Try again', 'Back to title'];
  } else {
    actions = ['Back to title'];
  }

  return {
    code: numeric,
    name: info.name,
    title,
    reason,
    actions,
    primary: actions[0],
  };
}

/** The card's retry button, for the close codes that have one. */
const RETRY_LABEL = new Map([
  [CloseCode.SERVER_FULL, 'Try again'],
  [CloseCode.AWAY_TOO_LONG, 'Rejoin'],
]);

/** The line under the reload card's headline (4002, 4003). */
const RELOAD_NOTE = 'Reload the page to get it. If this card comes back, wait a minute and reload.';

/** match-ui.js's match bar and warm-up line: while they show, the toasts sit below them. */
const MATCH_BAR_IDS = ['net-score', 'net-warmup'];
/** Space between the match bar and the toasts, px. */
const MATCH_BAR_GAP = 10;

/** @type {StatusActions} */
let defaults = {};
/** @type {StatusActions} */
let current = {};
let lastMax = 10;
let awaySeconds = -1;

/** @type {HTMLElement | null} */
let toasts = null;
/** @type {HTMLElement} */ let banner;
/** @type {HTMLElement} */ let bannerTitle;
/** @type {HTMLElement} */ let bannerNote;
/** @type {HTMLElement} */ let bannerSpin;
/** @type {HTMLElement} */ let away;
/** @type {HTMLElement} */ let awayNote;
/** @type {HTMLElement} */ let veil;
/** @type {HTMLElement} */ let card;
/** @type {HTMLElement} */ let cardTitle;
/** @type {HTMLElement} */ let cardNote;
/** @type {HTMLElement} */ let cardActions;
/** @type {HTMLButtonElement} */ let quickButton;
/** @type {HTMLButtonElement} */ let retryButton;
/** @type {HTMLButtonElement} */ let backButton;

/**
 * @param {string} tag
 * @param {string} className
 * @param {HTMLElement} parent
 */
function make(tag, className, parent) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  parent.appendChild(el);
  return el;
}

/**
 * @param {string} id
 * @param {string} label
 * @param {keyof StatusActions} action
 */
function makeButton(id, label, action) {
  const button = /** @type {HTMLButtonElement} */ (make('button', 'btn', cardActions));
  button.type = 'button';
  button.id = id;
  button.textContent = label;
  button.addEventListener('click', () => run(action));
  return button;
}

function build() {
  if (toasts) return;
  const host = document.getElementById('app') || document.body;

  toasts = make('div', 'net-toasts', host);
  banner = make('div', 'net-toast', toasts);
  banner.id = 'net-status';
  banner.setAttribute('role', 'status');
  banner.setAttribute('aria-live', 'polite');
  banner.hidden = true;
  bannerSpin = make('i', 'net-spin', banner);
  bannerSpin.setAttribute('aria-hidden', 'true');
  bannerTitle = make('b', '', banner);
  bannerNote = make('span', '', banner);

  away = make('div', 'net-toast net-away', toasts);
  away.id = 'net-away';
  away.setAttribute('role', 'status');
  away.setAttribute('aria-live', 'polite');
  away.hidden = true;
  make('b', '', away).textContent = 'Away';
  awayNote = make('span', '', away);

  veil = make('div', 'net-veil', host);
  veil.id = 'net-card';
  veil.hidden = true;
  card = make('div', 'net-card', veil);
  card.setAttribute('role', 'alertdialog');
  card.setAttribute('aria-modal', 'true');
  card.setAttribute('aria-labelledby', 'net-card-h');
  card.setAttribute('aria-describedby', 'net-card-p');
  card.tabIndex = -1;
  make('div', 'net-card-k', card).textContent = 'Online';
  cardTitle = make('h2', '', card);
  cardTitle.id = 'net-card-h';
  cardNote = make('p', '', card);
  cardNote.id = 'net-card-p';
  cardActions = make('div', 'net-card-a', card);
  quickButton = makeButton('net-card-quick', 'Quick Play', 'quickPlay');
  retryButton = makeButton('net-card-retry', 'Try again', 'retry');
  backButton = makeButton('net-card-back', 'Back to title', 'exit');

  card.addEventListener('keydown', (e) => {
    // Enter on the title screen would otherwise start single-player (loop.js listens on window).
    if (e.code === 'Enter' || e.code === 'NumpadEnter') e.stopPropagation();
    if (e.code === 'Tab') trapTab(e);
  });
}

/** @param {KeyboardEvent} e */
function trapTab(e) {
  const buttons = [quickButton, retryButton, backButton].filter((b) => !b.hidden);
  if (!buttons.length) return;
  const first = buttons[0];
  const last = buttons[buttons.length - 1];
  if (e.shiftKey && (document.activeElement === first || document.activeElement === card)) {
    last.focus();
    e.preventDefault();
  } else if (!e.shiftKey && document.activeElement === last) {
    first.focus();
    e.preventDefault();
  }
}

/** Reloads without `room` or with it, for when lobby.js hasn't set the actions. */
const fallback = {
  exit() {
    const url = new URL(location.href);
    url.searchParams.delete('room');
    location.replace(url.href);
  },
  retry() {
    location.reload();
  },
  quickPlay() {
    fallback.exit();
  },
};

/** @param {keyof StatusActions} action */
function run(action) {
  const fn = current[action] || defaults[action] || fallback[action];
  hideCard();
  try {
    fn();
  } catch (err) {
    console.error('[status-ui] action failed', err);
  }
}

/**
 * Moves the toasts below the match bar and warm-up line while they show, and back to the place
 * index.html gives them when they don't.
 */
function placeToasts() {
  if (!toasts) return;
  let bottom = 0;
  for (const id of MATCH_BAR_IDS) {
    const r = document.getElementById(id)?.getBoundingClientRect();
    if (r && r.height > 0) bottom = Math.max(bottom, r.bottom);
  }
  const host = toasts.parentElement?.getBoundingClientRect().top ?? 0;
  const top = bottom > 0 ? `${Math.round(bottom - host + MATCH_BAR_GAP)}px` : '';
  if (toasts.style.top !== top) toasts.style.top = top;
}

/**
 * @param {string} title
 * @param {string} note
 * @param {boolean} spin
 */
function showBanner(title, note, spin) {
  build();
  bannerTitle.textContent = title;
  bannerNote.textContent = note;
  bannerNote.hidden = !note;
  bannerSpin.hidden = !spin;
  placeToasts();
  if (banner.hidden) banner.hidden = false;
}

function hideCard() {
  if (veil && !veil.hidden) veil.hidden = true;
  current = {};
}

/**
 * @param {{ title: string, note: string, primary: 'quick' | 'retry' | 'back',
 *   quick: boolean, retry: string, actions?: StatusActions }} spec
 */
function showCard(spec) {
  build();
  if (!banner.hidden) banner.hidden = true;
  current = spec.actions || {};
  cardTitle.textContent = spec.title;
  cardNote.textContent = spec.note;
  cardNote.hidden = !spec.note;
  quickButton.hidden = !spec.quick;
  retryButton.hidden = !spec.retry;
  if (spec.retry) retryButton.textContent = spec.retry;

  const primary =
    spec.primary === 'quick' ? quickButton : spec.primary === 'retry' ? retryButton : backButton;
  for (const button of [quickButton, retryButton, backButton]) {
    button.classList.toggle('primary', button === primary);
  }
  cardActions.prepend(primary);
  veil.hidden = false;

  // The card needs the mouse: leave pointer lock (the session is over either way).
  if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
  try {
    primary.focus({ preventScroll: true });
  } catch {}
}

/** Shows the "Connecting" banner. */
export function showConnecting() {
  hideCard();
  showBanner('Connecting', '', true);
}

/**
 * Shows the reconnect banner with the attempt count.
 * @param {number} attempt 1-based attempt number
 * @param {number} [max] attempts before "Server unavailable"
 * @param {boolean} [restarting] the server said it is restarting (close 1012)
 */
export function showReconnecting(attempt, max = 10, restarting = false) {
  lastMax = max;
  hideCard();
  const title = restarting ? closeInfo(CloseCode.SERVER_RESTART).message : 'Reconnecting';
  showBanner(title, `Attempt ${attempt} of ${max}`, true);
}

/** Shows "That room closed · Finding another…" while Quick Play looks for a room. */
export function showRequeue() {
  hideCard();
  showBanner('That room closed', 'Finding another\u2026', true);
}

/** Shows the "Server unavailable" card, with Try again and Back to title. */
export function showUnavailable() {
  showCard({
    title: 'Server unavailable',
    note: `Couldn't reach the game server after ${lastMax} tries.`,
    primary: 'retry',
    quick: false,
    retry: 'Try again',
  });
}

/**
 * Shows or updates the away notice. Cheap to call every frame: the DOM changes once a second.
 * @param {number} secondsLeft seconds until the server removes the seat for inactivity
 */
export function showAway(secondsLeft) {
  build();
  const s = Math.max(0, Math.ceil(secondsLeft));
  if (s !== awaySeconds) {
    awaySeconds = s;
    const ss = s % 60;
    awayNote.textContent = `Removed for inactivity in ${Math.floor(s / 60)}:${ss < 10 ? '0' : ''}${ss}`;
    away.classList.toggle('warn', s <= 30);
    placeToasts();
  }
  if (away.hidden) away.hidden = false;
}

/** Hides the away notice. */
export function hideAway() {
  if (away && !away.hidden) away.hidden = true;
  awaySeconds = -1;
}

/**
 * Shows the message for a close code: a card for codes that end the session, a brief notice for
 * 4002 and 4003 (online.js reloads the page) and for codes that reconnect.
 * @param {number} code WebSocket close code
 * @param {StatusActions} [actions] overrides the default card actions
 * @returns {CloseInfo}
 */
export function showClosed(code, actions) {
  const info = closeInfo(code);
  if (info.action === 'reload') {
    hideCard();
    showBanner(info.message, 'Reloading', true);
  } else if (info.action === 'reconnect') {
    hideCard();
    showBanner(info.message, '', true);
  } else {
    const quick = info.action === 'quick-play';
    const retry = RETRY_LABEL.get(code) ?? '';
    showCard({
      title: info.message,
      note: DETAIL.get(code) ?? CARD_REASON.get(code) ?? DEFAULT_CLOSE_DETAIL,
      primary: quick ? 'quick' : retry ? 'retry' : 'back',
      quick,
      retry,
      actions,
    });
  }
  return info;
}

/**
 * Shows the card for a version or world mismatch (4002, 4003) when the page won't reload by
 * itself (it reloaded for one a moment ago): Reload and Back to title.
 * @param {number} code WebSocket close code
 */
export function showReloadNeeded(code, options = {}) {
  const guard = options.reloadGuard ?? defaultReloadGuard;
  const canReload = options.enforceGuard ? guard.canReload() : true;
  showCard({
    title: closeInfo(code).message,
    note: RELOAD_NOTE,
    primary: canReload ? 'retry' : 'back',
    quick: false,
    retry: canReload ? 'Reload' : '',
    actions: {
      retry: () => {
        guard.tryReload(() => location.reload());
      },
    },
  });
}

/**
 * Renders the user-facing modal card for any close code (including reconnect/reload/unknown codes
 * once retries are exhausted or when displaying a terminal close card directly, V-NET-041).
 * @param {number} code
 * @param {StatusActions & { reloadGuard?: ReturnType<typeof createReloadGuard> }} [options]
 */
export function showCloseCard(code, options = {}) {
  const spec = closeCardFor(code, { reloadGuard: options.reloadGuard });
  const quick = spec.actions.includes('Quick Play');
  const retryLabel =
    spec.actions.find((a) => a === 'Rejoin' || a === 'Try again' || a === 'Reload') ?? '';
  const guard = options.reloadGuard ?? defaultReloadGuard;
  const actions =
    retryLabel === 'Reload'
      ? {
          ...options,
          retry: () => {
            guard.tryReload(options.retry ?? (() => location.reload()));
          },
        }
      : options;
  showCard({
    title: spec.title,
    note: spec.reason,
    primary: quick ? 'quick' : retryLabel ? 'retry' : 'back',
    quick,
    retry: retryLabel,
    actions,
  });
  return spec;
}

/**
 * After a join fails before its first welcome: shows the Reload card when the close code asks for
 * a reload (4002, 4003). The link reloads the page for those, so a failed join carries one only
 * when the guard declined a second reload within its window. lobby.js calls this; its panel and
 * status line say the rest.
 * @param {number} code WebSocket close code, or 0 or less for a problem on this side
 * @returns {boolean} whether the card shows
 */
export function offerReload(code) {
  if (code <= 0 || closeInfo(code).action !== 'reload') return false;
  showReloadNeeded(code);
  return true;
}

/** Hides the banner and the card (not the away notice). */
export function hideStatus() {
  if (banner && !banner.hidden) banner.hidden = true;
  hideCard();
}

/**
 * Sets the default card actions (lobby.js calls this once).
 * @param {StatusActions} actions
 */
export function setStatusActions(actions) {
  defaults = actions || {};
}

/** Whether the close card is showing (lobby.js leaves focus alone while it is). */
export function isStatusCardOpen() {
  return !!veil && !veil.hidden;
}
