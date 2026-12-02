/**
 * The network overlay. F3 toggles it once online play has attached its stats, and `?netdebug`
 * opens it on load. It shows:
 * - RTT, jitter and the interpolation delay;
 * - the snapshot rate and prediction error (with its p99 and the correction counters);
 * - the server tick and input queue depth (with the queue target and time dilation);
 * - bytes per second and the netcode cost per frame (plus remote posing and player count);
 * - the rewind time of the last attack.
 *
 * It reads the netcode's NetStats (`@folktown/netcode` stats.ts, plus online.js's frame timings)
 * four times a second while open and never writes to it. Nothing runs per frame, and nothing runs at import
 * time. Missing or non-finite values (NetStats uses NaN for "not known yet") show as a dash. The
 * styles live in index.html (the "online" section).
 */

const REFRESH_MS = 250;
const DASH = '\u2014';

/**
 * One row per stat: its label, the NetStats field it reads, and how to format it. The field
 * names are NetStats', plus online.js's `remoteMsPerFrame` and `remotePlayers`.
 * @type {ReadonlyArray<readonly [label: string, field: string, format: (v: number) => string]>}
 */
const ROWS = [
  ['RTT', 'rttMs', ms],
  ['Jitter', 'jitterMs', ms],
  ['Interp delay', 'interpDelayMs', ms],
  ['Snapshots', 'snapshotRate', perSecond],
  ['Prediction error', 'predictionErrorM', metres],
  ['Error p99', 'predictionErrorP99M', metres],
  ['Corrections', 'corrections', whole],
  ['Snaps', 'snaps', whole],
  ['Underruns', 'underruns', whole],
  ['Server tick', 'serverTick', whole],
  ['Input queue', 'inputQueueDepth', whole],
  ['Queue target', 'queueTarget', tenths],
  ['Dilation', 'dilation', factor],
  ['Skipped ticks', 'skippedTicks', whole],
  ['Bytes in', 'bytesInPerSec', bytesPerSecond],
  ['Bytes out', 'bytesOutPerSec', bytesPerSecond],
  ['Netcode / frame', 'netcodeMsPerFrame', fineMs],
  ['Remote posing', 'remoteMsPerFrame', fineMs],
  ['Remote players', 'remotePlayers', whole],
  ['Last rewind', 'lastRewindMs', ms],
];

/** @param {number} v */
function ms(v) {
  return `${v.toFixed(v < 10 ? 1 : 0)} ms`;
}
/** @param {number} v */
function fineMs(v) {
  return `${v.toFixed(2)} ms`;
}
/** @param {number} v */
function perSecond(v) {
  return `${v.toFixed(1)} /s`;
}
/** @param {number} v */
function tenths(v) {
  return v.toFixed(1);
}
/** @param {number} v */
function factor(v) {
  return `${v.toFixed(3)}\u00d7`;
}
/** @param {number} v */
function metres(v) {
  return v < 1 ? `${(v * 100).toFixed(1)} cm` : `${v.toFixed(2)} m`;
}
/** @param {number} v */
function whole(v) {
  return String(Math.round(v));
}
/** @param {number} v */
function bytesPerSecond(v) {
  return v < 1024 ? `${Math.round(v)} B/s` : `${(v / 1024).toFixed(1)} KB/s`;
}

/** @type {object | (() => object) | null} */
let source = null;
let visible = false;
let keyBound = false;
let timer = 0;

/** @type {HTMLElement | null} */
let root = null;
/** @type {HTMLElement} */
let stateEl;
/** @type {HTMLElement[]} */
const cells = [];
/** The last value written to each cell, so unchanged values skip formatting and the DOM. */
const shown = new Float64Array(ROWS.length);
let shownState = '';

function build() {
  if (root) return;
  const host = document.getElementById('app') || document.body;
  root = document.createElement('div');
  root.id = 'net-debug';
  root.className = 'net-debug';
  root.setAttribute('aria-hidden', 'true');
  root.hidden = true;

  const head = document.createElement('div');
  head.className = 'net-debug-k';
  const title = document.createElement('b');
  title.textContent = 'Net';
  stateEl = document.createElement('span');
  head.append(title, stateEl);

  const list = document.createElement('dl');
  for (const [label] of ROWS) {
    const dt = document.createElement('dt');
    dt.textContent = label;
    const dd = document.createElement('dd');
    dd.textContent = DASH;
    list.append(dt, dd);
    cells.push(dd);
  }
  shown.fill(Number.NaN);

  const foot = document.createElement('div');
  foot.className = 'net-debug-f';
  foot.textContent = 'F3 hides';
  root.append(head, list, foot);
  host.appendChild(root);
}

function refresh() {
  if (!root) return;
  const stats = typeof source === 'function' ? source() : source;
  const state = stats ? 'live' : 'offline';
  if (state !== shownState) {
    shownState = state;
    stateEl.textContent = state;
    root.classList.toggle('offline', !stats);
  }
  for (let i = 0; i < ROWS.length; i++) {
    const raw = stats ? stats[ROWS[i][1]] : undefined;
    const v = typeof raw === 'number' && Number.isFinite(raw) ? raw : Number.NaN;
    if (Object.is(v, shown[i])) continue;
    shown[i] = v;
    cells[i].textContent = Number.isNaN(v) ? DASH : ROWS[i][2](v);
  }
}

function start() {
  if (timer) return;
  refresh();
  timer = window.setInterval(refresh, REFRESH_MS);
}

function stop() {
  if (!timer) return;
  window.clearInterval(timer);
  timer = 0;
}

/** @param {KeyboardEvent} e */
function onKey(e) {
  if (e.code !== 'F3' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  e.preventDefault();
  setNetDebugVisible(!visible);
}

function bindKey() {
  if (keyBound) return;
  keyBound = true;
  window.addEventListener('keydown', onKey);
}

/**
 * Starts reading a stats source (NetStats plus online.js's frame timings) and enables F3.
 * @param {object | (() => object)} stats the stats object, or a function returning it
 */
export function attachNetDebug(stats) {
  source = stats || null;
  bindKey();
  if (visible) refresh();
}

/** Stops reading the stats source; the overlay, if open, shows dashes. */
export function detachNetDebug() {
  source = null;
  if (visible) refresh();
}

/**
 * Shows or hides the overlay.
 * @param {boolean} on
 */
export function setNetDebugVisible(on) {
  visible = !!on;
  if (visible) {
    build();
    if (root) root.hidden = false;
    start();
  } else {
    stop();
    if (root) root.hidden = true;
  }
}

/** Opens the overlay when the URL has `?netdebug` (lobby.js calls this once on load). */
export function initNetDebug() {
  if (!new URLSearchParams(location.search).has('netdebug')) return;
  bindKey();
  setNetDebugVisible(true);
}
