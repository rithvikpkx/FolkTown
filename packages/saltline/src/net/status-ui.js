/**
 * Connection status screens for online play:
 * - a banner while connecting or reconnecting, with the attempt count;
 * - the away notice, counting down to removal for inactivity;
 * - a card for close codes that end the session, with Quick Play, Try again and Back to title.
 *
 * online.js calls these; lobby.js supplies the default card actions with setStatusActions().
 * Nothing runs at import time: the DOM is built inside #app on the first call. Text reaches the
 * DOM only through textContent. The styles live in index.html (the "online" section).
 */

// TEMP: a copy of closeInfo() from @folktown/shared/net (protocol.ts), until the package index
// re-exports it. Keep the text identical; C owns it.
/** @type {Record<number, [string, CloseInfo['action']]>} */
const CLOSE_TEXT = {
  1000: ['Disconnected', 'none'],
  1002: ['Connection closed', 'none'],
  1009: ['Connection closed', 'none'],
  1012: ['Server restarting', 'reconnect'],
  4000: ["Couldn't join", 'none'],
  4001: ['Playing in another tab', 'none'],
  4002: ['A new version is available', 'reload'],
  4003: ['The map has been updated', 'reload'],
  4004: ['That room is full', 'quick-play'],
  4005: ['Room not found', 'quick-play'],
  4006: ['Removed for inactivity', 'none'],
  4007: ['Connection closed', 'none'],
  4008: ['Server full, try again', 'none'],
};
const CLOSE_NAMES = {
  1000: 'NORMAL',
  1002: 'PROTOCOL_ERROR',
  1009: 'MESSAGE_TOO_BIG',
  1012: 'SERVER_RESTART',
  4000: 'BAD_HELLO',
  4001: 'TAKEOVER',
  4002: 'VERSION_MISMATCH',
  4003: 'WORLD_MISMATCH',
  4004: 'ROOM_FULL',
  4005: 'ROOM_NOT_FOUND',
  4006: 'AWAY_TOO_LONG',
  4007: 'RATE_LIMIT',
  4008: 'SERVER_FULL',
};

/**
 * @param {number} code
 * @returns {CloseInfo}
 */
function closeInfo(code) {
  const text = CLOSE_TEXT[code];
  if (!text) return { name: 'UNKNOWN', message: 'Connection lost', action: 'reconnect' };
  return { name: CLOSE_NAMES[code], message: text[0], action: text[1] };
}

/** @typedef {{ name: string, message: string, action: 'none' | 'reload' | 'reconnect' | 'quick-play' }} CloseInfo */
/** @typedef {{ retry?: () => void, quickPlay?: () => void, exit?: () => void }} StatusActions */

/** The line under the card's headline. */
const DETAIL = {
  1000: 'The server ended the session.',
  1002: 'The server closed the connection.',
  1009: 'The server closed the connection.',
  4000: 'The server turned the join down. Check your name and try again.',
  4001: 'Your seat is now playing in another tab or window.',
  4004: 'All 16 seats are taken. Quick Play finds a room with space.',
  4005: 'The room may have closed. Quick Play finds a room with space.',
  4006: 'Your seat sent nothing for two minutes.',
  4007: 'The server closed the connection.',
  4008: 'The server is at capacity. Try again in a moment.',
};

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
 */
export function showReconnecting(attempt, max = 10) {
  lastMax = max;
  hideCard();
  showBanner('Reconnecting', `Attempt ${attempt} of ${max}`, true);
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
    const retry = code === 4008 ? 'Try again' : code === 4006 ? 'Rejoin' : '';
    showCard({
      title: info.message,
      note: DETAIL[code] || '',
      primary: quick ? 'quick' : retry ? 'retry' : 'back',
      quick,
      retry,
      actions,
    });
  }
  return info;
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
