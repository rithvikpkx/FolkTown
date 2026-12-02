/**
 * Online match screens: the deploy card, the warm-up countdown, the respawn view and timer,
 * the spawn-protection indicator, the held scoreboard and the end-of-match board, the match clock
 * and score-to-win, the arena-edge countdown, the event feed and server-confirmed hit markers.
 *
 *   G.netMatch = createMatchUi(G, onlineSession()); // online.js, at the first welcome
 *
 * loop.js talks to it online through `menu(name)`, `dead()` and `objective()`. online.js calls
 * `update(dt)` every frame (paused too, after the net step) and `dispose()` when the session ends.
 * Game files reach it through `G.netMatch`: minimap.js draws `dots()`, hands.js ends tracers with
 * `rayPlayers()`, arena.js is told the server's arena.
 *
 * Inputs: `session.client` (`id`, `room`, `match`, `roster`, `remotes`, `stats.serverTick`), the
 * game's player (`alive`, `invulnerable`, which local-player.js writes) and `G.events`
 * (`net:welcome`, `net:match`, `net:roster`, `net:event`). Player names reach the DOM through
 * `textContent` only. Single-player never creates it.
 */

import { ElimCause, EventType, MAX_PLAYERS, NO_SLOT } from '@folktown/shared/net';
import {
  CROUCH_EYE,
  createHitPose,
  createVolumeHit,
  DEFAULT_MATCH_RULES,
  rayPose,
  STAND_EYE,
  TICK_DT,
} from '@folktown/sim/saltline';
import { ARENAS } from '../campus/hifi/arena.js';

/** Server ticks per second. */
const HZ = Math.round(1 / TICK_DT);
const RULES = DEFAULT_MATCH_RULES;

export const MODE_LABEL = Object.freeze({ ffa: 'Free-for-all', tdm: 'Old Gold vs Black' });
const MODE_BADGE = { ffa: 'FFA', tdm: 'TDM' };
export const TEAM_LABEL = Object.freeze(['Old Gold', 'Black']);
const WEAPON_NAME = ['M4A1', 'M17'];

/** How long the deploy card stays up, s. */
const DEPLOY_S = 5;
/** How long "Match live" shows when the warm-up ends, s. */
const LIVE_S = 1.6;
/** The big warm-up numerals start this many seconds before the match goes live. */
const COUNT_S = 3;
/** How long an opponent shows on the minimap after attacking, s. */
const SPOT_S = 2.5;
/** The respawn view's colour and fade (single-player's elimination view uses 0.12 and 0.55). */
const DOWN_SAT = 0.25;
const DOWN_FADE = 0.35;
/** Out of play this long with the player still alive locally: end the respawn view, ms. */
const DOWN_STALE_MS = 750;
/** Gamepad View/Back, which the game leaves unused: held, it shows the board like Tab. */
const PAD_BOARD = 8;

const STYLE_ID = 'net-match-style';
const LINE = 'rgba(207,185,145,.26)';
const PLATE = `background:rgba(10,9,8,.72);border:1px solid ${LINE};-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)`;
// The single-player score bar and board (modes/index.js), restyled under the net ids.
const CSS = `.nm{position:fixed;pointer-events:none;transition:opacity .25s}
.nm[hidden],.nm [hidden]{display:none!important}.hud:not(.on)~.nm{opacity:0}
@keyframes nm-in{from{opacity:0;transform:translate(-50%,-8px)}to{opacity:1;transform:translate(-50%,0)}}
#net-score{left:50%;top:calc(80px + var(--sat,0px));transform:translateX(-50%);z-index:5;display:flex;align-items:center;gap:10px;padding:5px 12px 4px 0;white-space:nowrap;${PLATE};border-top:3px solid #cfb991;font:600 12px/1 var(--f-label,sans-serif);letter-spacing:.16em;color:rgba(232,228,218,.8);text-shadow:0 1px 3px rgba(0,0,0,.6)}
#net-score b{font:700 17px/1 var(--f-display,sans-serif);letter-spacing:.02em;color:#e8e4da;font-variant-numeric:tabular-nums}
.nm-badge{align-self:stretch;display:flex;align-items:center;margin:-5px 2px -4px 0;padding:0 9px;background:#cfb991;color:#0a0908;font:800 12px/1 var(--f-label,sans-serif);letter-spacing:.2em;text-shadow:none}
.nm-t0 b{color:#e6d2a8}.nm-t0.me,.nm-t1.me{color:#e6d2a8}.nm-sep{opacity:.5}.nm-of{opacity:.6}
.nm-lim{font:500 10px/1 var(--f-mono,monospace);letter-spacing:.08em;opacity:.55}
.nm-clk{font:500 13px/1 var(--f-mono,monospace);letter-spacing:.06em;color:#e8e4da;padding-left:10px;border-left:1px solid ${LINE}}.nm-clk.warm{color:#e6d2a8}
.nm-ar{font:600 11px/1 var(--f-label,sans-serif);letter-spacing:.2em;color:#cfb991;padding-left:10px;border-left:1px solid ${LINE};text-transform:uppercase}
#net-warmup{left:50%;top:calc(124px + var(--sat,0px));transform:translateX(-50%);z-index:6;display:flex;align-items:center;gap:10px;padding:5px 12px 4px 0;white-space:nowrap;${PLATE};font:600 12px/1 var(--f-label,sans-serif);letter-spacing:.16em;color:rgba(232,228,218,.85);text-transform:uppercase}
#net-warmup b{font:500 13px/1 var(--f-mono,monospace);letter-spacing:.06em;color:#e8e4da}
#net-count{left:50%;top:38%;transform:translate(-50%,-50%);z-index:7;font:800 96px/1 var(--f-display,sans-serif);letter-spacing:.04em;color:#e6d2a8;text-shadow:0 2px 18px rgba(0,0,0,.65);white-space:nowrap}
#net-count.live{font-size:44px;letter-spacing:.2em;text-transform:uppercase}
#net-deploy{left:50%;top:27%;transform:translateX(-50%);z-index:7;min-width:min(380px,86vw);padding:14px 20px 12px;text-align:center;${PLATE};background:rgba(10,9,8,.82);border-top:3px solid #cfb991;color:#e8e4da;font:12px/1.45 var(--f-mono,monospace);animation:nm-in .35s ease-out}
#net-deploy .nm-k{font:600 11px/1 var(--f-label,sans-serif);letter-spacing:.24em;color:#cfb991;text-transform:uppercase}
#net-deploy h3{margin:7px 0 6px;font:700 26px/1 var(--f-display,sans-serif);letter-spacing:.1em;text-transform:uppercase;color:#e6d2a8}
#net-deploy .nm-l{opacity:.75}
.nm-team{display:inline-block;margin-top:9px;padding:4px 10px 3px;font:700 12px/1 var(--f-label,sans-serif);letter-spacing:.2em;text-transform:uppercase;background:#cfb991;color:#0a0908}
.nm-team.t1{background:#3a3d44;color:#e8e4da;outline:1px solid rgba(232,228,218,.35)}
#net-respawn{left:50%;top:33%;transform:translateX(-50%);z-index:7;min-width:min(340px,86vw);text-align:center;color:#e8e4da;font:12px/1.4 var(--f-mono,monospace);text-shadow:0 1px 6px rgba(0,0,0,.75)}
#net-respawn h3{margin:0 0 8px;font:800 40px/1 var(--f-display,sans-serif);letter-spacing:.16em;text-transform:uppercase;color:#e5533d}
#net-respawn .nm-why{font:600 14px/1.2 var(--f-label,sans-serif);letter-spacing:.14em;text-transform:uppercase}
#net-respawn .nm-t{margin-top:16px;font:500 12px/1 var(--f-mono,monospace);letter-spacing:.12em;color:#cfb991;text-transform:uppercase}
.nm-bar{height:3px;width:220px;margin:8px auto 0;background:rgba(232,228,218,.15);overflow:hidden}
.nm-bar>i{display:block;height:100%;background:#cfb991;transform-origin:left;transform:scaleX(0)}
#net-protect{left:50%;bottom:calc(30% + var(--sab,0px));transform:translateX(-50%);z-index:6;padding:6px 14px 7px;${PLATE};font:600 11px/1 var(--f-label,sans-serif);letter-spacing:.22em;color:#e6d2a8;text-transform:uppercase;text-align:center}
#net-protect .nm-bar{width:100%;margin-top:6px}
#net-edge{left:50%;top:30%;transform:translateX(-50%);z-index:8;min-width:min(320px,86vw);padding:11px 22px 12px;text-align:center;background:rgba(40,8,4,.6);border:1px solid rgba(229,83,61,.5);border-top:3px solid #e5533d;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);color:#e8e4da;text-transform:uppercase}
#net-edge .nm-k{font:700 15px/1 var(--f-label,sans-serif);letter-spacing:.22em;color:#e5533d}
#net-edge b{display:block;margin-top:6px;font:800 44px/1 var(--f-display,sans-serif);font-variant-numeric:tabular-nums}
#net-edge .nm-l{margin-top:4px;font:500 11px/1 var(--f-mono,monospace);letter-spacing:.08em;opacity:.75;text-transform:none}
#net-board{inset:0;display:flex;align-items:center;justify-content:center;z-index:60;background:rgba(0,0,0,.5);font:13px/1.35 var(--f-mono,monospace);color:#e8e4da}
#net-board.end{background:rgba(0,0,0,.76)}
#net-board>div{min-width:min(560px,92vw);max-height:86vh;overflow:auto;padding:18px 22px;background:rgba(10,9,8,.9);border:1px solid ${LINE};border-top:3px solid #cfb991;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
#net-board h2{margin:0 0 4px;font:700 22px var(--f-label,sans-serif);letter-spacing:.14em;text-transform:uppercase;color:#e6d2a8}#net-board p{margin:0 0 10px;opacity:.7}
#net-board table{width:100%;border-collapse:collapse}#net-board th{color:#cfb991;font-weight:500;letter-spacing:.12em;border-bottom:1px solid ${LINE}}
#net-board td,#net-board th{padding:3px 8px;text-align:right}#net-board td:nth-child(-n+2),#net-board th:nth-child(-n+2){text-align:left}
#net-board tr.me{color:#e6d2a8;font-weight:700;background:rgba(207,185,145,.1)}#net-board tr.t1 td:nth-child(2){opacity:.75}
#net-board .nm-tr th{padding-top:12px;color:#e6d2a8;font:700 13px var(--f-label,sans-serif);letter-spacing:.16em;text-transform:uppercase}
#net-board .nm-tag{margin-left:8px;padding:0 4px;font-size:10px;font-weight:400;letter-spacing:.1em;color:#a39a86;border:1px solid rgba(163,154,134,.45)}
@media (max-width:720px){#net-score{top:calc(74px + var(--sat,0px));gap:7px;font-size:10px}#net-score b{font-size:14px}.nm-ar,.nm-lim{display:none}#net-warmup{top:calc(112px + var(--sat,0px))}#net-count{font-size:72px}#net-respawn h3{font-size:30px}}`;

// ---------------------------------------------------------------------------------------------
// Pure helpers (exported for tests)

/** `m:ss`, rounded up; '' for an unknown time. */
export function clock(seconds) {
  if (!Number.isFinite(seconds)) return '';
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Free-for-all order: eliminations, then fewer times eliminated, then seat. A new array. */
export function rankRoster(roster) {
  return [...(roster || [])].sort(
    (a, b) =>
      b.eliminations - a.eliminations || a.timesEliminated - b.timesEliminated || a.id - b.id,
  );
}

/**
 * Places for a ranked list. Players level on eliminations and times eliminated share one, as the
 * match calls that a draw (1, 1, 3).
 */
export function places(ranked) {
  const out = [];
  for (let i = 0; i < ranked.length; i++) {
    const a = ranked[i];
    const b = ranked[i - 1];
    const level = b && a.eliminations === b.eliminations && a.timesEliminated === b.timesEliminated;
    out.push(level ? out[i - 1] : i + 1);
  }
  return out;
}

/** An arena's display name, from arena.js's list. */
export function arenaLabel(id) {
  const a = ARENAS.find((x) => x.id === id);
  if (a) return a.label;
  return String(id || '')
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/** The objective plate's line for a match phase. */
export function objectiveText(match, room = '') {
  if (!match) return room ? `Online · ${room}` : 'Online';
  const mode = MODE_LABEL[match.mode] || 'Online';
  if (match.phase === 'warmup') return `Warm-up · ${mode}`;
  if (match.phase === 'scoreboard') return `Match over · ${mode}`;
  return `${mode} · first to ${match.scoreLimit}`;
}

/** The end board's title. */
export function resultTitle(match, roster, myId) {
  if (!match) return '';
  if (match.winner == null) return 'Draw';
  if (match.mode === 'tdm') return `${TEAM_LABEL[match.winner] || 'A team'} wins`;
  if (match.winner === myId) return 'You win';
  const w = (roster || []).find((r) => r.id === match.winner);
  return w ? `${w.name} wins` : 'Match over';
}

/** The event-feed word for an elimination with no attack behind it. */
export function causeWord(cause) {
  if (cause === ElimCause.FALL) return 'FELL';
  if (cause === ElimCause.ARENA_EDGE) return 'OUT OF BOUNDS';
  return 'OUT OF PLAY';
}

/**
 * The respawn card's line for this player's elimination.
 * @param {{actor: number, cause: number, weapon: number, head: boolean}} ev
 * @param {(id: number) => string} nameOf
 * @param {(weapon: number) => string} weaponOf
 * @param {number} myId
 */
export function eliminationLine(ev, nameOf, weaponOf, myId) {
  if (!ev) return '';
  if (ev.cause === ElimCause.FALL) return 'Fell';
  if (ev.cause === ElimCause.ARENA_EDGE) return 'Out of bounds';
  if (ev.cause !== ElimCause.ATTACK || ev.actor === NO_SLOT || ev.actor === myId) {
    return 'Out of play';
  }
  const w = weaponOf(ev.weapon);
  return `By ${nameOf(ev.actor)}${w ? ` · ${w}` : ''}${ev.head ? ' · headshot' : ''}`;
}

// ---------------------------------------------------------------------------------------------
// DOM helpers

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
const put = (e, text) => {
  if (e.textContent !== text) e.textContent = text;
};
const vis = (e, on) => {
  if (e.hidden === on) e.hidden = !on;
};
const cls = (e, name) => {
  if (e.className !== name) e.className = name;
};
const bar = (fill, f) => {
  const t = `scaleX(${Math.max(0, Math.min(1, f || 0)).toFixed(3)})`;
  if (fill.style.transform !== t) fill.style.transform = t;
};
const pop = (e) => {
  try {
    e.animate(
      [
        { opacity: 0, transform: 'translate(-50%,-50%) scale(1.45)' },
        { opacity: 1, transform: 'translate(-50%,-50%) scale(1)', offset: 0.3 },
        { opacity: 0.9, transform: 'translate(-50%,-50%) scale(0.96)' },
      ],
      { duration: 700, easing: 'ease-out' },
    );
  } catch {}
};
const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);

/**
 * @param {any} G the game object (`window.__G`)
 * @param {any} [session] `onlineSession()`: `{ client, remote, link, lp, room, private }`
 */
export function createMatchUi(G, session) {
  const client = session?.client || null;
  const hasDom = typeof document !== 'undefined';
  const unsub = [];
  const on = (name, fn) => {
    const u = G.events?.on?.(name, fn);
    if (typeof u === 'function') unsub.push(u);
  };

  let myId = client ? client.id : -1;
  let room = session?.room || client?.room || '';
  let match = null;
  let roster = [];
  let ranked = [];
  let placed = [];
  let boardDirty = true;
  let objectiveDirty = true;

  let deployT = DEPLOY_S;
  let liveT = 0;
  let tabHeld = false;
  /** The player's alive flag last frame; null until the first update. */
  let wasAlive = null;

  // The respawn view.
  let down = false;
  let downAt = 0;
  let downTick = Number.NaN;
  let downWhy = '';
  let baseSat = 1;
  let satCur = 1;
  let fadeCur = 0;

  // The arena-edge countdown and spawn protection, from this player's events.
  let edgeOn = false;
  let edgeEnd = Number.NaN;
  let edgeLocal = 0;
  let protectEnd = Number.NaN;

  /** performance.now() until which each seat shows on the minimap as an opponent. */
  const spotted = new Float64Array(MAX_PLAYERS);
  const dotList = [];
  const dotPool = [];
  const pose = createHitPose(0);
  const volume = createVolumeHit();
  let lastCount = '';
  let platesShown = true;
  /** After dispose(), frames that still arrive draw nothing (the screens stay gone). */
  let disposed = false;
  /** @type {any} */
  let d = null;
  /** @type {any} */
  let sc = null;

  const entry = (id) => {
    for (const r of roster) if (r.id === id) return r;
    return null;
  };
  const teamOf = (id) => {
    const t = entry(id)?.team;
    return t === 0 || t === 1 ? t : null;
  };
  const nameOf = (id) => {
    if (id === myId) return 'You';
    return entry(id)?.name || `Player ${id + 1}`;
  };
  const weaponOf = (w) => {
    if (w !== 0 && w !== 1) return '';
    const rig = w === 1 ? G.weapon?.rigs?.pistol : G.weapon?.rigs?.rifle;
    return String(rig?.slot?.name || WEAPON_NAME[w]).toUpperCase();
  };
  const secsUntil = (tick) => {
    const t = client?.stats?.serverTick;
    return Number.isFinite(t) && Number.isFinite(tick) ? (tick - t) / HZ : Number.NaN;
  };
  const spot = (slot) => {
    if (slot >= 0 && slot < MAX_PLAYERS) spotted[slot] = performance.now() + SPOT_S * 1000;
  };

  // -------------------------------------------------------------------------------------------
  // Match state

  function setMatch(m) {
    if (!m || m === match) return;
    const prev = match;
    match = m;
    boardDirty = true;
    if (!prev || prev.arena !== m.arena) G.level?.hifi?.arena?.setCurrent?.(m.arena);
    if (prev && prev.phase === 'warmup' && m.phase === 'live') liveT = LIVE_S;
    if (prev && prev.phase === 'scoreboard' && m.phase !== 'scoreboard') deployT = DEPLOY_S;
    if (!prev || prev.phase !== m.phase || prev.mode !== m.mode) objectiveDirty = true;
  }

  function setRoster(r) {
    if (!Array.isArray(r) || r === roster) return;
    roster = r;
    ranked = rankRoster(r);
    placed = places(ranked);
    boardDirty = true;
  }

  function sync() {
    if (!client) return;
    if (client.id >= 0) myId = client.id;
    if (client.room) room = client.room;
    setMatch(client.match);
    setRoster(client.roster);
  }

  function startDown() {
    if (down) return;
    down = true;
    downAt = performance.now();
    downTick = Number.NaN;
    downWhy = '';
    edgeOn = false;
    protectEnd = Number.NaN;
    const post = G.render?.post;
    baseSat = typeof post?.saturation === 'number' ? post.saturation : 1;
    satCur = baseSat;
    fadeCur = post?.fade || 0;
  }

  function endDown() {
    if (down) {
      down = false;
      const post = G.render?.post;
      if (post) post.saturation = baseSat;
    }
    edgeOn = false;
    // local-player.js resets the player but not the weapon view.
    G.weapon?.reset?.();
  }

  function feedLine(ev) {
    const f = document.createDocumentFragment();
    const sep = () => f.appendChild(el('i', '', '\u00b7'));
    const me = ev.target === myId;
    const victim = el('b', me ? 'k-me' : '', me ? 'YOU' : nameOf(ev.target).toUpperCase());
    if (ev.actor !== NO_SLOT && ev.actor !== ev.target) {
      const mine = ev.actor === myId;
      f.appendChild(
        el('span', mine ? 'k-me' : 'k-o', mine ? 'YOU' : nameOf(ev.actor).toUpperCase()),
      );
      sep();
      const how = ev.cause === ElimCause.ATTACK ? weaponOf(ev.weapon) : causeWord(ev.cause);
      f.appendChild(el('span', 'k-w', how || '\u2014'));
      sep();
      f.appendChild(victim);
    } else {
      f.appendChild(victim);
      sep();
      f.appendChild(el('span', 'k-w', causeWord(ev.cause)));
    }
    if (ev.head && ev.cause === ElimCause.ATTACK) f.appendChild(el('em', 'k-hs', 'HEADSHOT'));
    return f;
  }

  function onEvent(ev, tick) {
    if (!ev) return;
    const t = Number.isFinite(tick) ? tick : Number.NaN;
    switch (ev.type) {
      case EventType.HIT:
        if (ev.actor !== NO_SLOT) spot(ev.actor);
        if (ev.actor === myId && ev.target !== myId) {
          G.hud?.hitmarker?.(ev.lethal ? 'kill' : ev.head ? 'weak' : 'hit');
        }
        break;
      case EventType.ELIMINATION:
        if (ev.actor !== NO_SLOT && ev.actor !== ev.target) spot(ev.actor);
        if (hasDom && G.hud?.feed) G.hud.feed(feedLine(ev));
        if (ev.target === myId) {
          startDown();
          downTick = t;
          downWhy = eliminationLine(ev, nameOf, weaponOf, myId);
        }
        break;
      case EventType.RESPAWN:
        if (ev.target === myId) {
          protectEnd = t + RULES.protection * HZ;
          edgeOn = false;
        }
        break;
      case EventType.PROTECTION_END:
        if (ev.target === myId) protectEnd = Number.NaN;
        break;
      case EventType.ARENA_EDGE:
        if (ev.target === myId) {
          edgeOn = ev.ticks > 0;
          edgeEnd = t + ev.ticks;
          edgeLocal = performance.now() + (ev.ticks / HZ) * 1000;
        }
        break;
    }
  }

  on('net:welcome', (p) => {
    if (typeof p?.id === 'number') myId = p.id;
    if (p?.room) room = p.room;
    if (!p?.resumed) deployT = DEPLOY_S;
    sync();
    boardDirty = true;
    objectiveDirty = true;
  });
  on('net:match', (p) => setMatch(p?.match ?? p));
  on('net:roster', (p) => setRoster(Array.isArray(p) ? p : p?.roster));
  on('net:event', (p) => onEvent(p?.ev ?? p, p?.tick));

  // -------------------------------------------------------------------------------------------
  // Input: Tab, or the pad's View button, held shows the board.

  const onKey = (e) => {
    if (e.code !== 'Tab') return;
    const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || ''))) return;
    if (G.game?.state !== 'playing') {
      tabHeld = false;
      return;
    }
    e.preventDefault();
    tabHeld = e.type === 'keydown';
  };
  const onBlur = () => {
    tabHeld = false;
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    window.addEventListener('blur', onBlur);
  }
  const padHeld = () => {
    const pads = typeof navigator !== 'undefined' ? navigator.getGamepads?.() : null;
    if (!pads) return false;
    for (const p of pads) if (p?.connected && p.buttons[PAD_BOARD]?.pressed) return true;
    return false;
  };

  // -------------------------------------------------------------------------------------------
  // Screens

  function build() {
    if (d || !hasDom || disposed) return d;
    if (!document.getElementById(STYLE_ID)) {
      const st = el('style', '', CSS);
      st.id = STYLE_ID;
      document.head.appendChild(st);
    }
    const ui = document.getElementById('ui') || document.body;
    const mk = (id, parent = ui) => {
      const e = el('div', 'nm');
      e.id = id;
      e.hidden = true;
      parent.appendChild(e);
      return e;
    };
    const add = (parent, tag, c, text) => parent.appendChild(el(tag, c, text));
    d = {};
    // Siblings after .hud in #ui, so they fade with it; the board covers the page, as in single-player.
    d.score = mk('net-score');
    d.score.setAttribute('aria-hidden', 'true');
    d.warm = mk('net-warmup');
    add(d.warm, 'span', 'nm-badge', 'WARM-UP');
    add(d.warm, 'span', '', 'Match starts in');
    d.warmT = add(d.warm, 'b', '', '');
    d.count = mk('net-count');
    d.deploy = mk('net-deploy');
    d.depK = add(d.deploy, 'div', 'nm-k', '');
    d.depH = add(d.deploy, 'h3', '', '');
    d.depL1 = add(d.deploy, 'div', 'nm-l', '');
    d.depL2 = add(d.deploy, 'div', 'nm-l', '');
    d.depTeam = add(d.deploy, 'div', 'nm-team', '');
    d.respawn = mk('net-respawn');
    add(d.respawn, 'h3', '', 'Eliminated');
    d.resWhy = add(d.respawn, 'div', 'nm-why', '');
    d.resT = add(d.respawn, 'div', 'nm-t', '');
    d.resBar = add(add(d.respawn, 'div', 'nm-bar'), 'i');
    d.protect = mk('net-protect');
    add(d.protect, 'div', '', 'Spawn protection');
    d.protBar = add(add(d.protect, 'div', 'nm-bar'), 'i');
    d.edge = mk('net-edge');
    add(d.edge, 'div', 'nm-k', 'Return to the arena');
    d.edgeN = add(d.edge, 'b', '', '');
    d.edgeL = add(d.edge, 'div', 'nm-l', '');
    d.board = mk('net-board', document.body);
    const panel = add(d.board, 'div');
    d.boardH = add(panel, 'h2', '', '');
    d.boardP = add(panel, 'p', '', '');
    d.table = add(panel, 'table');
    return d;
  }

  function buildScore(mode) {
    d.score.replaceChildren();
    d.scoreMode = mode;
    sc = {};
    d.score.appendChild(el('span', 'nm-badge', MODE_BADGE[mode] || 'ONLINE'));
    if (mode === 'tdm') {
      sc.a = el('span', 'nm-t0');
      sc.t0 = el('b', '', '0');
      sc.a.append('OLD GOLD ', sc.t0);
      sc.b = el('span', 'nm-t1');
      sc.t1 = el('b', '', '0');
      sc.b.append(sc.t1, ' BLACK');
      d.score.append(sc.a, el('span', 'nm-sep', '\u2013'), sc.b);
    } else {
      const e = el('span');
      sc.elims = el('b', '', '0');
      e.append('ELIMS ', sc.elims);
      const r = el('span');
      sc.rank = el('b', '', '\u2013');
      sc.of = el('span', 'nm-of', '');
      r.append('RANK ', sc.rank, sc.of);
      d.score.append(e, el('span', 'nm-sep', '\u00b7'), r);
    }
    sc.lim = el('span', 'nm-lim', '');
    sc.clk = el('span', 'nm-clk', '');
    sc.ar = el('span', 'nm-ar', '');
    d.score.append(sc.lim, sc.clk, sc.ar);
  }

  function paintScore(m, secs) {
    if (d.scoreMode !== m.mode) buildScore(m.mode);
    if (m.mode === 'tdm') {
      const ts = m.teamScores || [0, 0];
      put(sc.t0, String(ts[0] ?? 0));
      put(sc.t1, String(ts[1] ?? 0));
      const mine = teamOf(myId);
      sc.a.classList.toggle('me', mine === 0);
      sc.b.classList.toggle('me', mine === 1);
    } else {
      const i = ranked.findIndex((r) => r.id === myId);
      put(sc.elims, String(i >= 0 ? ranked[i].eliminations : 0));
      put(sc.rank, i >= 0 ? String(placed[i]) : '\u2013');
      put(sc.of, `/${ranked.length}`);
    }
    put(sc.lim, `TO ${m.scoreLimit}`);
    const c = clock(secs);
    let text = c;
    if (m.phase === 'scoreboard') text = 'FINAL';
    else if (m.phase === 'warmup') text = c ? `WARM-UP ${c}` : 'WARM-UP';
    put(sc.clk, text);
    sc.clk.classList.toggle('warm', m.phase !== 'live');
    put(sc.ar, arenaLabel(m.arena));
  }

  function paintDeploy(m) {
    put(d.depK, session?.private ? `Private room · ${room}` : room ? `Online · ${room}` : 'Online');
    put(d.depH, (m && MODE_LABEL[m.mode]) || 'Online');
    put(d.depL1, m ? `${arenaLabel(m.arena)} · first to ${m.scoreLimit}` : 'Joining\u2026');
    let people = 0;
    for (const r of roster) if (!r.bot) people++;
    const bots = roster.length - people;
    const many = (n, one, more) => `${n} ${n === 1 ? one : more}`;
    put(
      d.depL2,
      many(people, 'player', 'players') + (bots ? ` · ${many(bots, 'bot', 'bots')}` : ''),
    );
    const t = m?.mode === 'tdm' ? teamOf(myId) : null;
    vis(d.depTeam, t !== null);
    if (t !== null) {
      put(d.depTeam, `You are on ${TEAM_LABEL[t]}`);
      cls(d.depTeam, `nm-team t${t}`);
    }
  }

  function paintRespawn(now, m, secs) {
    put(d.resWhy, downWhy);
    if (m?.phase === 'scoreboard') {
      put(d.resT, Number.isFinite(secs) ? `Next match in ${Math.max(0, Math.ceil(secs))}` : '');
      bar(d.resBar, 0);
      return;
    }
    let left = secsUntil(downTick + RULES.respawnDelay * HZ);
    if (!Number.isFinite(left)) left = RULES.respawnDelay - (now - downAt) / 1000;
    put(d.resT, left > 0.05 ? `Respawn in ${Math.ceil(left)}` : 'Respawning\u2026');
    bar(d.resBar, 1 - left / RULES.respawnDelay);
  }

  function row(r, n, tdm) {
    const tr = el('tr', [r.id === myId ? 'me' : '', r.team === 1 ? 't1' : ''].join(' ').trim());
    tr.appendChild(el('td', '', String(n)));
    const name = el('td', '', r.name);
    if (r.bot) name.appendChild(el('span', 'nm-tag', 'BOT'));
    if (r.away) name.appendChild(el('span', 'nm-tag', 'AWAY'));
    tr.appendChild(name);
    if (tdm) tr.appendChild(el('td', '', TEAM_LABEL[r.team] ?? ''));
    tr.appendChild(el('td', '', String(r.eliminations)));
    tr.appendChild(el('td', '', String(r.timesEliminated)));
    return tr;
  }

  function buildTable(m) {
    const tdm = m.mode === 'tdm';
    const head = el('tr');
    for (const h of tdm
      ? ['#', 'Name', 'Team', 'Elims', 'Eliminated']
      : ['#', 'Name', 'Elims', 'Eliminated']) {
      head.appendChild(el('th', '', h));
    }
    const thead = el('thead');
    thead.appendChild(head);
    const parts = [thead];
    if (!tdm) {
      const body = el('tbody');
      for (let k = 0; k < ranked.length; k++) body.appendChild(row(ranked[k], placed[k], false));
      parts.push(body);
    } else {
      for (const team of [0, 1]) {
        const body = el('tbody');
        const tr = el('tr', 'nm-tr');
        const th = el('th', '', `${TEAM_LABEL[team]} · ${m.teamScores?.[team] ?? 0}`);
        th.colSpan = 5;
        tr.appendChild(th);
        body.appendChild(tr);
        const mates = ranked.filter((r) => r.team === team);
        const at = places(mates);
        for (let k = 0; k < mates.length; k++) body.appendChild(row(mates[k], at[k], true));
        parts.push(body);
      }
    }
    d.table.replaceChildren(...parts);
  }

  function paintBoard(m, end, secs) {
    d.board.classList.toggle('end', end);
    put(d.boardH, end ? resultTitle(m, roster, myId) : MODE_LABEL[m.mode] || 'Online');
    let sub;
    if (end) sub = Number.isFinite(secs) ? `Next match in ${Math.max(0, Math.ceil(secs))}` : '';
    else {
      const c = clock(secs);
      sub = [
        room ? `Room ${room}` : '',
        arenaLabel(m.arena),
        `First to ${m.scoreLimit}`,
        m.phase === 'warmup' ? `Warm-up ${c}`.trim() : c,
      ]
        .filter(Boolean)
        .join(' · ');
    }
    put(d.boardP, sub);
    if (boardDirty) {
      boardDirty = false;
      buildTable(m);
    }
  }

  function render(now) {
    if (!build()) return;
    const m = match;
    const live = G.game?.state === 'playing' && !!m;
    const phase = m ? m.phase : '';
    const secs = m ? secsUntil(m.phaseEndTick) : Number.NaN;
    const alive = G.player?.alive !== false;
    const inMatch = live && phase !== 'scoreboard';

    vis(d.score, live);
    if (live) paintScore(m, secs);

    const warm = live && phase === 'warmup';
    vis(d.warm, warm);
    if (warm) put(d.warmT, clock(secs));
    let count = '';
    if (warm && secs > 0 && secs <= COUNT_S) count = String(Math.ceil(secs));
    else if (live && liveT > 0 && phase === 'live') count = 'Match live';
    vis(d.count, count !== '');
    if (count !== lastCount) {
      lastCount = count;
      put(d.count, count);
      d.count.classList.toggle('live', count.length > 1);
      if (count) pop(d.count);
    }

    const deploy = inMatch && deployT > 0 && !down;
    vis(d.deploy, deploy);
    if (deploy) paintDeploy(m);

    vis(d.respawn, live && down);
    if (live && down) paintRespawn(now, m, secs);

    const prot = inMatch && alive && !down && !!G.player?.invulnerable;
    vis(d.protect, prot);
    if (prot) {
      const left = secsUntil(protectEnd);
      bar(d.protBar, Number.isFinite(left) ? left / RULES.protection : 1);
    }

    let edge = Number.NaN;
    if (inMatch && alive && !down && edgeOn) {
      edge = secsUntil(edgeEnd);
      if (!Number.isFinite(edge)) edge = (edgeLocal - now) / 1000;
    }
    const showEdge = edge > -0.25;
    vis(d.edge, showEdge);
    if (showEdge) {
      const n = Math.max(0, Math.ceil(edge));
      put(d.edgeN, String(n));
      put(d.edgeL, `Out of play in ${n} s`);
    }

    const end = live && phase === 'scoreboard';
    const board = end || (live && (tabHeld || padHeld()));
    vis(d.board, board);
    if (board) paintBoard(m, end, secs);

    // Nameplates hide behind the respawn view and the board (remote-players.js).
    const plates = !(live && down) && !board;
    if (plates !== platesShown) {
      platesShown = plates;
      session?.remote?.setPlatesVisible?.(plates);
    }
  }

  sync();
  return {
    /** loop.js's menu callbacks online ('deploy', 'restart', 'retry', 'redeploy'): back in play. */
    menu(_name) {
      G.audio?.resume?.();
      G.input?.requestLock?.();
      const st = G.game?.state;
      if (st === 'paused') G.game.resume?.();
      else if (st !== 'playing') G.game?.start?.({ skipIntro: true });
    },
    /** loop.js's `player:dead` online: the respawn view (the state stays 'playing'). */
    dead() {
      if (!disposed) startDown();
    },
    /** loop.js's objective line. */
    objective() {
      return objectiveText(match, room);
    },
    update(dt) {
      if (disposed) return;
      const step = Math.min(0.25, Math.max(0, Number(dt) || 0));
      const now = performance.now();
      sync();
      const alive = G.player?.alive !== false;
      if (wasAlive === null) wasAlive = alive;
      else if (wasAlive && !alive) startDown();
      else if (!wasAlive && alive) endDown();
      wasAlive = alive;
      if (down && alive && now - downAt > DOWN_STALE_MS) endDown();
      const rem = client?.remotes;
      if (rem) for (const r of rem) if (r?.visible && r.attacks > 0) spot(r.slot);
      deployT = Math.max(0, deployT - step);
      liveT = Math.max(0, liveT - step);
      if (down) {
        const post = G.render?.post;
        if (post) {
          satCur = damp(satCur, DOWN_SAT, 2.2, step);
          fadeCur = damp(fadeCur, DOWN_FADE, 1.4, step);
          post.saturation = satCur;
          post.fade = fadeCur;
        }
      }
      if (objectiveDirty && match) {
        objectiveDirty = false;
        G.hud?.setObjective?.(objectiveText(match, room));
        G.hud?.setTally?.(null);
      }
      render(now);
    },
    /**
     * Minimap dots online: teammates always, opponents for a moment after they attack.
     * @returns {{alive: boolean, pos: {x: number, z: number}, side: string, type: string}[]}
     */
    dots() {
      dotList.length = 0;
      const rem = client?.remotes;
      if (!rem) return dotList;
      const now = performance.now();
      const mine = match?.mode === 'tdm' ? teamOf(myId) : null;
      for (const r of rem) {
        if (!r?.visible || !r.inPlay || r.slot === myId || r.slot >= MAX_PLAYERS) continue;
        const friend = mine !== null && teamOf(r.slot) === mine;
        if (!friend && !(spotted[r.slot] > now)) continue;
        let dot = dotPool[r.slot];
        if (!dot) {
          dot = { alive: true, pos: { x: 0, z: 0 }, side: 'hostile', type: 'player', slot: r.slot };
          dotPool[r.slot] = dot;
        }
        dot.pos.x = r.x;
        dot.pos.z = r.z;
        dot.side = friend ? 'friend' : 'hostile';
        dotList.push(dot);
      }
      return dotList;
    },
    /**
     * Distance to the nearest opponent's hit volume along a ray (the tracer's end), or -1. The
     * server decides hits; this only ends the local tracer at the player it passes through.
     * @param {{x: number, y: number, z: number}} origin
     * @param {{x: number, y: number, z: number}} dir unit vector
     * @param {number} maxDist
     */
    rayPlayers(origin, dir, maxDist) {
      const rem = client?.remotes;
      if (!rem) return -1;
      const mine = match?.mode === 'tdm' ? teamOf(myId) : null;
      // The room's eye heights (the welcome tuning); the crouched capsule drops with them.
      const move = client?.tuning?.move;
      pose.standEye = move?.standEye ?? STAND_EYE;
      pose.crouchEye = move?.crouchEye ?? CROUCH_EYE;
      let best = -1;
      for (const r of rem) {
        if (!r?.visible || !r.inPlay || r.slot === myId) continue;
        if (mine !== null && teamOf(r.slot) === mine) continue;
        pose.id = r.slot;
        pose.team = -1;
        pose.alive = true;
        pose.x = r.x;
        pose.y = r.y;
        pose.z = r.z;
        pose.eye = pose.standEye + (pose.crouchEye - pose.standEye) * (Number(r.crouch) || 0);
        pose.yaw = r.yaw;
        if (rayPose(origin, dir, pose, best >= 0 ? best : maxDist, volume)) best = volume.dist;
      }
      return best;
    },
    /** Which screens show (checks and test tools). */
    screens() {
      const s = {};
      if (d) {
        for (const k of [
          'score',
          'warm',
          'count',
          'deploy',
          'respawn',
          'protect',
          'edge',
          'board',
        ]) {
          s[k] = !d[k].hidden;
        }
      }
      return s;
    },
    dispose() {
      disposed = true;
      for (const u of unsub.splice(0)) u();
      if (typeof window !== 'undefined') {
        window.removeEventListener('keydown', onKey);
        window.removeEventListener('keyup', onKey);
        window.removeEventListener('blur', onBlur);
      }
      if (down) {
        down = false;
        const post = G.render?.post;
        if (post) post.saturation = baseSat;
      }
      if (!platesShown) {
        platesShown = true;
        session?.remote?.setPlatesVisible?.(true);
      }
      if (d) {
        for (const k of [
          'score',
          'warm',
          'count',
          'deploy',
          'respawn',
          'protect',
          'edge',
          'board',
        ]) {
          d[k].remove();
        }
        d = null;
      }
      if (hasDom) document.getElementById(STYLE_ID)?.remove();
    },
  };
}
