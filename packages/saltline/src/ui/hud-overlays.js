/**
 * FolkTown HUD overlays (`V-UI-020`, `V-UI-023`, `V-UI-024`, `V-UI-028`, `V-UI-029`, `V-UI-030`):
 * - Connection quality warning icon & 6 s reconnect banner (`V-UI-020`)
 * - Nearest-only live-glyph interaction prompt (`V-UI-023`)
 * - Teammate (120 m) & LOS-gated opponent (40 m) nameplates (`V-UI-024`)
 * - 5-entry, 5 s kill feed with tags & local-player highlight (`V-UI-028`)
 * - 16-player Tab scoreboard with BOT badge & online-only Mute/Report (`V-UI-029`)
 * - Match-rules-driven phase banners, score race, final-30 s alert, respawn & protection timers (`V-UI-030`)
 *
 * DOM writes are guarded by value-change checks so per-frame updates never dirty unchanged nodes.
 */

// ---------------------------------------------------------------------------
// Shared DOM helpers (value-guarded to avoid layout thrash)
// ---------------------------------------------------------------------------

function setText(el, text) {
  const str = String(text);
  if (el.textContent !== str) el.textContent = str;
}

function setHidden(el, hidden) {
  const b = Boolean(hidden);
  if (el.hidden !== b) el.hidden = b;
}

function setAttr(el, name, value) {
  const str = String(value);
  if (typeof el.getAttribute === 'function' && el.getAttribute(name) === str) return;
  el.setAttribute(name, str);
}

function toggleClass(el, className, active) {
  const want = Boolean(active);
  if (el.classList && typeof el.classList.toggle === 'function') {
    if (typeof el.classList.contains === 'function' && el.classList.contains(className) === want) {
      return;
    }
    el.classList.toggle(className, want);
  }
}

function clearChildren(el) {
  if (typeof el.replaceChildren === 'function') {
    el.replaceChildren();
    return;
  }
  while (el.children && el.children.length > 0) {
    const last = el.children[el.children.length - 1];
    if (typeof el.removeChild === 'function') el.removeChild(last);
    else if (typeof last.detach === 'function') last.detach();
    else el.children.pop();
  }
}

/**
 * Formats non-negative seconds as `m:ss` (rounded up to whole seconds while > 0).
 * @param {number} seconds
 * @returns {string}
 */
export function formatHudClock(seconds) {
  if (!Number.isFinite(seconds)) return '';
  const clamped = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

/** Canonical team display names & classes (`Old Gold` = 0, `Black` = 1). */
export const HUD_TEAM_INFO = Object.freeze({
  0: Object.freeze({ id: 0, name: 'Old Gold', hex: '#CFB991', cssClass: 'team-old-gold' }),
  1: Object.freeze({ id: 1, name: 'Black', hex: '#111111', cssClass: 'team-black' }),
});

export function getTeamInfo(team) {
  if (team === 0) return HUD_TEAM_INFO[0];
  if (team === 1) return HUD_TEAM_INFO[1];
  return null;
}

// ---------------------------------------------------------------------------
// 1. V-UI-020 · Connection quality indicator & 6 s reconnect banner
// ---------------------------------------------------------------------------

export const NET_QUALITY_RTT_THRESHOLD_MS = 250;
export const NET_QUALITY_LOSS_THRESHOLD_PCT = 5;
export const NET_QUALITY_GAP_THRESHOLD_MS = 250;
export const NET_RECONNECT_SILENCE_MS = 6000;

/**
 * Creates the online connection-quality HUD (`V-UI-020`).
 * @param {Document} doc
 * @param {{ mountParent?: HTMLElement }} [options]
 */
export function createConnectionQualityHud(doc, options = {}) {
  const rootEl = doc.createElement('div');
  rootEl.id = 'ft-net-quality-root';
  toggleClass(rootEl, 'ft-net-quality-root', true);

  const iconEl = doc.createElement('div');
  iconEl.id = 'ft-net-quality-icon';
  toggleClass(iconEl, 'ft-net-quality-icon', true);
  iconEl.hidden = true;
  setText(iconEl, '!');

  const numbersEl = doc.createElement('div');
  numbersEl.id = 'ft-net-quality-numbers';
  toggleClass(numbersEl, 'ft-net-quality-numbers', true);
  numbersEl.hidden = true;

  const bannerEl = doc.createElement('div');
  bannerEl.id = 'ft-net-reconnect-banner';
  toggleClass(bannerEl, 'ft-net-reconnect-banner', true);
  bannerEl.hidden = true;

  rootEl.appendChild(iconEl);
  rootEl.appendChild(numbersEl);
  rootEl.appendChild(bannerEl);

  const parent = options?.mountParent ?? doc.body;
  if (parent && typeof parent.appendChild === 'function') parent.appendChild(rootEl);

  let hovered = false;
  let lastStats = {
    isOnline: false,
    rttMs: 0,
    lossPct: 0,
    snapshotGapMs: 0,
    silenceMs: 0,
    reconnectAttempt: 0,
    f3Open: false,
  };

  function render() {
    const {
      isOnline,
      rttMs = 0,
      lossPct = 0,
      snapshotGapMs = 0,
      silenceMs = 0,
      reconnectAttempt = 1,
      f3Open = false,
    } = lastStats;

    if (!isOnline) {
      setHidden(iconEl, true);
      setHidden(numbersEl, true);
      setHidden(bannerEl, true);
      return;
    }

    if (silenceMs >= NET_RECONNECT_SILENCE_MS) {
      const attempt = Math.max(1, Math.floor(reconnectAttempt || 1));
      setHidden(iconEl, true);
      setHidden(numbersEl, true);
      setAttr(bannerEl, 'data-attempt', attempt);
      setText(bannerEl, `Connection lost — reconnecting (attempt ${attempt})`);
      setHidden(bannerEl, false);
      return;
    }

    setHidden(bannerEl, true);

    const degraded =
      rttMs > NET_QUALITY_RTT_THRESHOLD_MS ||
      lossPct > NET_QUALITY_LOSS_THRESHOLD_PCT ||
      snapshotGapMs > NET_QUALITY_GAP_THRESHOLD_MS;

    setHidden(iconEl, !degraded);

    const showNumbers = Boolean(f3Open) || (degraded && hovered);
    setHidden(numbersEl, !showNumbers);
    if (showNumbers) {
      const rttTxt = Math.round(rttMs);
      const lossTxt = Number(lossPct.toFixed(1));
      const gapTxt = Math.round(snapshotGapMs);
      setText(numbersEl, `RTT ${rttTxt} ms · Loss ${lossTxt}% · Gap ${gapTxt} ms`);
    }
  }

  if (typeof iconEl.addEventListener === 'function') {
    iconEl.addEventListener('mouseenter', () => {
      hovered = true;
      render();
    });
    iconEl.addEventListener('mouseleave', () => {
      hovered = false;
      render();
    });
  }

  return {
    rootEl,
    iconEl,
    numbersEl,
    bannerEl,
    setHovered(nextHovered) {
      hovered = Boolean(nextHovered);
      render();
    },
    update(stats) {
      lastStats = { ...lastStats, ...stats };
      render();
    },
    getState() {
      return {
        iconVisible: !iconEl.hidden,
        numbersVisible: !numbersEl.hidden,
        numbersText: numbersEl.textContent,
        bannerVisible: !bannerEl.hidden,
        bannerText: bannerEl.textContent,
      };
    },
  };
}

// ---------------------------------------------------------------------------
// 2. V-UI-023 · Nearest-only interaction prompt with live binding glyph
// ---------------------------------------------------------------------------

export const DEFAULT_INTERACTION_REACH_M = 2.0;
export const INTERACTION_PROMPT_MAX_HIDE_MS = 100;

export const DEFAULT_INTERACTION_LABELS = Object.freeze({
  door: 'Open door',
  vehicle: 'Enter vehicle',
  pickup: 'Pick up',
  weapon_swap: 'Swap weapon',
  dining_boost: 'Grab dining-hall boost',
  ladder: 'Climb ladder',
  revive: 'Revive teammate',
  quest_giver: 'Talk',
  charge_plant: 'Plant charge',
  defuse: 'Defuse charge',
  robot_hack: 'Hack robot',
});

/**
 * Creates the nearest-only interaction prompt HUD (`V-UI-023`).
 * @param {Document} doc
 * @param {{
 *   getBindingGlyph?: (action: string) => string,
 *   fadeOutMs?: number,
 *   mountParent?: HTMLElement,
 * }} [options]
 */
export function createInteractionPromptHud(doc, options = {}) {
  const getBindingGlyph = options?.getBindingGlyph ?? (() => 'E');
  const fadeOutMs = Math.min(INTERACTION_PROMPT_MAX_HIDE_MS, Math.max(0, options?.fadeOutMs ?? 0));

  const promptEl = doc.createElement('div');
  promptEl.id = 'ft-interaction-prompt';
  toggleClass(promptEl, 'ft-interaction-prompt', true);
  promptEl.hidden = true;

  const parent = options?.mountParent ?? doc.body;
  if (parent && typeof parent.appendChild === 'function') parent.appendChild(promptEl);

  let activeCandidate = null;
  let outOfRangeElapsedMs = 0;

  function formatActionLabel(candidate) {
    if (typeof candidate.actionLabel === 'string' && candidate.actionLabel.trim().length > 0) {
      return candidate.actionLabel.trim();
    }
    if (candidate.kind === 'door' && candidate.isOpen) {
      return 'Close door';
    }
    if (
      typeof candidate.kind === 'string' &&
      Object.hasOwn(DEFAULT_INTERACTION_LABELS, candidate.kind)
    ) {
      return DEFAULT_INTERACTION_LABELS[candidate.kind];
    }
    return 'Interact';
  }

  function renderActive() {
    if (!activeCandidate) {
      setHidden(promptEl, true);
      setText(promptEl, '');
      return;
    }
    const glyph = String(getBindingGlyph('interact') || 'E').trim();
    const action = formatActionLabel(activeCandidate);
    setAttr(promptEl, 'data-target-id', activeCandidate.id ?? '');
    setAttr(promptEl, 'data-kind', activeCandidate.kind ?? '');
    setText(promptEl, `[${glyph}] ${action}`);
    setHidden(promptEl, false);
  }

  return {
    promptEl,
    update(candidates = [], updateOpts = {}) {
      const maxReachM = updateOpts?.maxReachM ?? DEFAULT_INTERACTION_REACH_M;
      const dtMs = Math.max(0, updateOpts?.dtMs ?? 0);

      let nearest = null;
      let nearestDist = Number.POSITIVE_INFINITY;
      for (let i = 0; i < candidates.length; i++) {
        const c = candidates[i];
        if (!c || c.usable === false) continue;
        const reach = typeof c.maxReachM === 'number' ? c.maxReachM : maxReachM;
        if (typeof c.distanceM !== 'number' || c.distanceM < 0 || c.distanceM > reach) continue;
        if (c.distanceM < nearestDist) {
          nearestDist = c.distanceM;
          nearest = c;
        }
      }

      if (nearest !== null) {
        activeCandidate = nearest;
        outOfRangeElapsedMs = 0;
        renderActive();
        return;
      }

      if (activeCandidate !== null) {
        outOfRangeElapsedMs += dtMs;
        if (fadeOutMs <= 0 || outOfRangeElapsedMs >= fadeOutMs) {
          activeCandidate = null;
          outOfRangeElapsedMs = 0;
        }
      }
      renderActive();
    },
    advance(dtMs) {
      if (activeCandidate !== null && dtMs >= 0) {
        outOfRangeElapsedMs += dtMs;
        if (fadeOutMs <= 0 || outOfRangeElapsedMs >= fadeOutMs) {
          activeCandidate = null;
          outOfRangeElapsedMs = 0;
          renderActive();
        }
      }
    },
    refreshGlyph() {
      renderActive();
    },
    getState() {
      return {
        visible: !promptEl.hidden,
        text: promptEl.textContent,
        targetId: activeCandidate?.id ?? null,
      };
    },
  };
}

// ---------------------------------------------------------------------------
// 3. V-UI-024 · Teammate (120 m) & LOS-gated opponent (40 m) nameplates
// ---------------------------------------------------------------------------

export const TEAMMATE_NAMEPLATE_RANGE_M = 120;
export const OPPONENT_NAMEPLATE_RANGE_M = 40;

/**
 * Pure visibility & presentation rule for a player nameplate (`V-UI-024`):
 * - Teammates show within `120 m` with team colour and health bar (even through walls).
 * - Opponents show ONLY when `hasDirectLineOfSight === true` AND `distanceM <= 40` (never through walls).
 *
 * @param {{ id?: number|string, team?: number, pos?: { x: number, y: number, z: number } }} viewer
 * @param {{
 *   id?: number|string,
 *   name?: string,
 *   team?: number,
 *   health?: number,
 *   maxHealth?: number,
 *   alive?: boolean,
 *   distanceM?: number,
 *   pos?: { x: number, y: number, z: number },
 *   hasDirectLineOfSight?: boolean,
 * }} target
 */
export function evaluateNameplateVisibility(viewer, target) {
  if (!viewer || !target) {
    return {
      visible: false,
      relation: 'invalid',
      distanceM: Number.POSITIVE_INFINITY,
      showHealthBar: false,
      teamInfo: null,
    };
  }
  if (target.alive === false || (viewer.id !== undefined && viewer.id === target.id)) {
    return {
      visible: false,
      relation: 'self_or_dead',
      distanceM: 0,
      showHealthBar: false,
      teamInfo: getTeamInfo(target.team),
    };
  }

  let distanceM = target.distanceM;
  if (typeof distanceM !== 'number') {
    if (viewer.pos && target.pos) {
      const dx = target.pos.x - viewer.pos.x;
      const dy = target.pos.y - viewer.pos.y;
      const dz = target.pos.z - viewer.pos.z;
      distanceM = Math.hypot(dx, dy, dz);
    } else {
      distanceM = Number.POSITIVE_INFINITY;
    }
  }

  const isTeammate =
    typeof viewer.team === 'number' && viewer.team >= 0 && viewer.team === target.team;
  const teamInfo = getTeamInfo(target.team);

  if (isTeammate) {
    const visible = distanceM >= 0 && distanceM <= TEAMMATE_NAMEPLATE_RANGE_M;
    return {
      visible,
      relation: 'teammate',
      distanceM,
      showHealthBar: visible,
      teamInfo,
    };
  }

  const visible =
    target.hasDirectLineOfSight === true &&
    distanceM >= 0 &&
    distanceM <= OPPONENT_NAMEPLATE_RANGE_M;

  return {
    visible,
    relation: 'opponent',
    distanceM,
    showHealthBar: false,
    teamInfo,
  };
}

/**
 * Updates DOM nameplate elements for `players` relative to `viewer` (`V-UI-024`).
 * @param {Document} doc
 * @param {object} viewer
 * @param {readonly object[]} players
 * @param {HTMLElement} [containerEl]
 */
export function updateNameplatesDom(doc, viewer, players, containerEl) {
  const root = containerEl ?? doc.createElement('div');
  if (!containerEl) {
    root.id = 'ft-nameplates';
    toggleClass(root, 'ft-nameplates', true);
  }
  clearChildren(root);

  for (let i = 0; i < players.length; i++) {
    const p = players[i];
    const info = evaluateNameplateVisibility(viewer, p);
    const plateEl = doc.createElement('div');
    toggleClass(plateEl, 'ft-nameplate', true);
    toggleClass(plateEl, `ft-nameplate-${info.relation}`, true);
    if (info.teamInfo) {
      toggleClass(plateEl, info.teamInfo.cssClass, true);
      setAttr(plateEl, 'data-team-colour', info.teamInfo.name);
    }
    setAttr(plateEl, 'data-player-id', p.id ?? i);
    setHidden(plateEl, !info.visible);

    const nameEl = doc.createElement('span');
    toggleClass(nameEl, 'ft-nameplate-name', true);
    setText(nameEl, p.name ?? `Player ${p.id ?? i}`);
    plateEl.appendChild(nameEl);

    if (info.showHealthBar) {
      const maxHp = Math.max(1, p.maxHealth ?? 100);
      const hp = Math.min(maxHp, Math.max(0, p.health ?? maxHp));
      const pct = Math.round((hp / maxHp) * 100);
      const barEl = doc.createElement('div');
      toggleClass(barEl, 'ft-nameplate-health', true);
      setAttr(barEl, 'data-health-pct', pct);
      if (barEl.style) barEl.style.width = `${pct}%`;
      plateEl.appendChild(barEl);
    }

    root.appendChild(plateEl);
  }

  return root;
}

// ---------------------------------------------------------------------------
// 4. V-UI-028 · 5-entry, 5 s kill feed with tags & local-player highlight
// ---------------------------------------------------------------------------

export const KILL_FEED_MAX_ENTRIES = 5;
export const KILL_FEED_TTL_MS = 5000;
export const KILL_FEED_SUPPORTED_TAGS = Object.freeze([
  'HEADSHOT',
  'wallbang',
  'vehicle',
  'destruction',
]);

/**
 * Creates the top-right kill feed HUD (`V-UI-028`).
 * @param {Document} doc
 * @param {{ localPlayerId?: number|string|null, mountParent?: HTMLElement }} [options]
 */
export function createKillFeedHud(doc, options = {}) {
  let localPlayerId = options?.localPlayerId ?? null;
  const rootEl = doc.createElement('div');
  rootEl.id = 'ft-killfeed';
  toggleClass(rootEl, 'ft-killfeed', true);

  const parent = options?.mountParent ?? doc.body;
  if (parent && typeof parent.appendChild === 'function') parent.appendChild(rootEl);

  /** @type {Array<object>} */
  const entries = [];

  function extractTags(event) {
    const tags = [];
    const rawTags = Array.isArray(event.tags) ? event.tags.map((t) => String(t).toLowerCase()) : [];
    if (event.headshot || rawTags.includes('headshot')) tags.push('HEADSHOT');
    if (event.wallbang || rawTags.includes('wallbang')) tags.push('wallbang');
    if (event.vehicle || rawTags.includes('vehicle')) tags.push('vehicle');
    if (event.destruction || rawTags.includes('destruction')) tags.push('destruction');
    return tags;
  }

  function renderDom() {
    clearChildren(rootEl);
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      const rowEl = doc.createElement('div');
      toggleClass(rowEl, 'ft-killfeed-row', true);
      const isLocal =
        localPlayerId !== null &&
        localPlayerId !== undefined &&
        (e.killerId === localPlayerId || e.victimId === localPlayerId);
      toggleClass(rowEl, 'ft-killfeed-local', isLocal);
      setAttr(rowEl, 'data-local-highlight', isLocal ? 'true' : 'false');

      const killerEl = doc.createElement('span');
      toggleClass(killerEl, 'ft-killfeed-killer', true);
      const killerTeam = getTeamInfo(e.killerTeam);
      if (killerTeam) toggleClass(killerEl, killerTeam.cssClass, true);
      setText(killerEl, e.killerName);

      const sep1 = doc.createElement('span');
      setText(sep1, ' · ');

      const weaponEl = doc.createElement('span');
      toggleClass(weaponEl, 'ft-killfeed-weapon', true);
      setText(weaponEl, e.weapon);

      const sep2 = doc.createElement('span');
      setText(sep2, ' · ');

      const victimEl = doc.createElement('span');
      toggleClass(victimEl, 'ft-killfeed-victim', true);
      const victimTeam = getTeamInfo(e.victimTeam);
      if (victimTeam) toggleClass(victimEl, victimTeam.cssClass, true);
      setText(victimEl, e.victimName);

      rowEl.appendChild(killerEl);
      rowEl.appendChild(sep1);
      rowEl.appendChild(weaponEl);
      rowEl.appendChild(sep2);
      rowEl.appendChild(victimEl);

      for (let t = 0; t < e.tags.length; t++) {
        const tag = e.tags[t];
        const tagEl = doc.createElement('span');
        toggleClass(tagEl, 'ft-killfeed-tag', true);
        setAttr(tagEl, 'data-tag', tag);
        setText(tagEl, ` [${tag}]`);
        rowEl.appendChild(tagEl);
      }

      rootEl.appendChild(rowEl);
    }
  }

  function pruneExpired(nowMs) {
    let removed = false;
    for (let i = entries.length - 1; i >= 0; i--) {
      if (nowMs - entries[i].createdAtMs >= KILL_FEED_TTL_MS) {
        entries.splice(i, 1);
        removed = true;
      }
    }
    return removed;
  }

  return {
    rootEl,
    setLocalPlayerId(nextId) {
      localPlayerId = nextId;
      renderDom();
    },
    pushKill(event, nowMs = 0) {
      pruneExpired(nowMs);
      const entry = {
        killerId: event.killerId ?? null,
        killerName: String(event.killerName ?? 'World'),
        killerTeam: event.killerTeam ?? -1,
        victimId: event.victimId ?? null,
        victimName: String(event.victimName ?? 'Unknown'),
        victimTeam: event.victimTeam ?? -1,
        weapon: String(event.weapon ?? 'unknown'),
        tags: extractTags(event),
        createdAtMs: nowMs,
      };
      entries.push(entry);
      if (entries.length > KILL_FEED_MAX_ENTRIES) {
        entries.splice(0, entries.length - KILL_FEED_MAX_ENTRIES);
      }
      renderDom();
    },
    tick(nowMs) {
      if (pruneExpired(nowMs)) {
        renderDom();
      }
    },
    getEntries() {
      return entries.map((e) => ({
        ...e,
        formatted: `${e.killerName} · ${e.weapon} · ${e.victimName}`,
        isLocal:
          localPlayerId !== null &&
          localPlayerId !== undefined &&
          (e.killerId === localPlayerId || e.victimId === localPlayerId),
      }));
    },
  };
}

// ---------------------------------------------------------------------------
// 5. V-UI-029 · 16-player Tab scoreboard with BOT badge & online-only Mute/Report
// ---------------------------------------------------------------------------

/**
 * Pure descending sort by `score`, then `kills` descending, `deaths` ascending, then `id` (`V-UI-029`).
 * @param {readonly object[]} rows
 */
export function sortScoreboardRows(rows = []) {
  return [...rows].sort((a, b) => {
    const scoreDiff = (b.score ?? 0) - (a.score ?? 0);
    if (scoreDiff !== 0) return scoreDiff;
    const killDiff = (b.kills ?? 0) - (a.kills ?? 0);
    if (killDiff !== 0) return killDiff;
    const deathDiff = (a.deaths ?? 0) - (b.deaths ?? 0);
    if (deathDiff !== 0) return deathDiff;
    return String(a.id ?? '').localeCompare(String(b.id ?? ''), undefined, { numeric: true });
  });
}

/**
 * Computes aggregate team totals (`Old Gold` = 0, `Black` = 1) (`V-UI-029`).
 * @param {readonly object[]} rows
 */
export function computeScoreboardTeamTotals(rows = []) {
  const totals = {
    0: { team: 0, name: 'Old Gold', score: 0, kills: 0, deaths: 0, assists: 0, players: 0 },
    1: { team: 1, name: 'Black', score: 0, kills: 0, deaths: 0, assists: 0, players: 0 },
  };
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (r.team === 0 || r.team === 1) {
      const bucket = totals[r.team];
      bucket.score += r.score ?? 0;
      bucket.kills += r.kills ?? 0;
      bucket.deaths += r.deaths ?? 0;
      bucket.assists += r.assists ?? 0;
      bucket.players += 1;
    }
  }
  return totals;
}

/**
 * Creates the 16-player Tab scoreboard HUD (`V-UI-029`).
 * Opens synchronously within the same frame when `Tab` is held.
 *
 * @param {Document} doc
 * @param {{
 *   isOnline?: boolean,
 *   isTeamMode?: boolean,
 *   onMute?: (playerId: unknown, row: object) => void,
 *   onReport?: (playerId: unknown, row: object) => void,
 *   mountParent?: HTMLElement,
 * }} [options]
 */
export function createScoreboardHud(doc, options = {}) {
  let isOnline = Boolean(options?.isOnline);
  let isTeamMode = options?.isTeamMode ?? true;
  const mutedIds = new Set();

  const rootEl = doc.createElement('div');
  rootEl.id = 'ft-scoreboard';
  toggleClass(rootEl, 'ft-scoreboard', true);
  rootEl.hidden = true;

  const teamTotalsEl = doc.createElement('div');
  teamTotalsEl.id = 'ft-scoreboard-team-totals';
  toggleClass(teamTotalsEl, 'ft-scoreboard-team-totals', true);

  const headerEl = doc.createElement('div');
  headerEl.id = 'ft-scoreboard-header';
  toggleClass(headerEl, 'ft-scoreboard-header', true);

  const rowsContainerEl = doc.createElement('div');
  rowsContainerEl.id = 'ft-scoreboard-rows';
  toggleClass(rowsContainerEl, 'ft-scoreboard-rows', true);

  rootEl.appendChild(teamTotalsEl);
  rootEl.appendChild(headerEl);
  rootEl.appendChild(rowsContainerEl);

  const parent = options?.mountParent ?? doc.body;
  if (parent && typeof parent.appendChild === 'function') parent.appendChild(rootEl);

  let currentRows = [];

  function renderHeader() {
    clearChildren(headerEl);
    const cols = ['Avatar', 'Name', 'Team', 'Kills', 'Deaths', 'Assists', 'Score', 'Ping'];
    if (isOnline) cols.push('Actions');
    for (let i = 0; i < cols.length; i++) {
      const colEl = doc.createElement('span');
      toggleClass(colEl, 'ft-sb-col-header', true);
      setText(colEl, cols[i]);
      headerEl.appendChild(colEl);
    }
  }

  function renderRows() {
    renderHeader();
    const sorted = sortScoreboardRows(currentRows);

    if (isTeamMode) {
      const totals = computeScoreboardTeamTotals(sorted);
      setHidden(teamTotalsEl, false);
      setAttr(teamTotalsEl, 'data-old-gold-score', totals[0].score);
      setAttr(teamTotalsEl, 'data-black-score', totals[1].score);
      setText(
        teamTotalsEl,
        `Old Gold: ${totals[0].score} pts (${totals[0].kills} K) · Black: ${totals[1].score} pts (${totals[1].kills} K)`,
      );
    } else {
      setHidden(teamTotalsEl, true);
      setText(teamTotalsEl, '');
    }

    clearChildren(rowsContainerEl);
    for (let i = 0; i < sorted.length; i++) {
      const r = sorted[i];
      const rowEl = doc.createElement('div');
      toggleClass(rowEl, 'ft-scoreboard-row', true);
      setAttr(rowEl, 'data-player-id', r.id ?? i);
      setAttr(rowEl, 'data-score', r.score ?? 0);

      const teamInfo = getTeamInfo(r.team);
      if (teamInfo) toggleClass(rowEl, teamInfo.cssClass, true);

      // 1. Avatar thumbnail
      const avatarEl = doc.createElement('img');
      toggleClass(avatarEl, 'ft-sb-avatar', true);
      setAttr(avatarEl, 'src', r.avatarUrl || `/avatars/preset-${(Number(r.id) || 0) % 10}.png`);
      setAttr(avatarEl, 'alt', `${r.name ?? 'Player'} avatar`);
      rowEl.appendChild(avatarEl);

      // 2. Name + BOT tag
      const nameCellEl = doc.createElement('span');
      toggleClass(nameCellEl, 'ft-sb-name-cell', true);
      const nameEl = doc.createElement('span');
      toggleClass(nameEl, 'ft-sb-name', true);
      setText(nameEl, r.name ?? `Player ${r.id ?? i}`);
      nameCellEl.appendChild(nameEl);

      if (r.isBot) {
        const botBadgeEl = doc.createElement('span');
        toggleClass(botBadgeEl, 'ft-sb-bot-tag', true);
        setText(botBadgeEl, 'BOT');
        nameCellEl.appendChild(botBadgeEl);
      }
      rowEl.appendChild(nameCellEl);

      // 3. Team
      const teamEl = doc.createElement('span');
      toggleClass(teamEl, 'ft-sb-team', true);
      setText(teamEl, teamInfo ? teamInfo.name : 'FFA');
      rowEl.appendChild(teamEl);

      // 4. Kills
      const killsEl = doc.createElement('span');
      toggleClass(killsEl, 'ft-sb-kills', true);
      setText(killsEl, r.kills ?? 0);
      rowEl.appendChild(killsEl);

      // 5. Deaths
      const deathsEl = doc.createElement('span');
      toggleClass(deathsEl, 'ft-sb-deaths', true);
      setText(deathsEl, r.deaths ?? 0);
      rowEl.appendChild(deathsEl);

      // 6. Assists
      const assistsEl = doc.createElement('span');
      toggleClass(assistsEl, 'ft-sb-assists', true);
      setText(assistsEl, r.assists ?? 0);
      rowEl.appendChild(assistsEl);

      // 7. Score
      const scoreEl = doc.createElement('span');
      toggleClass(scoreEl, 'ft-sb-score', true);
      setText(scoreEl, r.score ?? 0);
      rowEl.appendChild(scoreEl);

      // 8. Ping
      const pingEl = doc.createElement('span');
      toggleClass(pingEl, 'ft-sb-ping', true);
      setText(pingEl, r.isBot ? 'BOT' : `${Math.max(0, Math.round(r.pingMs ?? 0))} ms`);
      rowEl.appendChild(pingEl);

      // 9. Online-only Mute and Report actions
      if (isOnline) {
        const actionsEl = doc.createElement('span');
        toggleClass(actionsEl, 'ft-sb-actions', true);

        const muteBtn = doc.createElement('button');
        muteBtn.type = 'button';
        toggleClass(muteBtn, 'ft-sb-mute', true);
        setText(muteBtn, mutedIds.has(r.id) ? 'Unmute' : 'Mute');
        if (typeof muteBtn.addEventListener === 'function') {
          muteBtn.addEventListener('click', () => {
            if (mutedIds.has(r.id)) mutedIds.delete(r.id);
            else mutedIds.add(r.id);
            setText(muteBtn, mutedIds.has(r.id) ? 'Unmute' : 'Mute');
            options?.onMute?.(r.id, r);
          });
        }

        const reportBtn = doc.createElement('button');
        reportBtn.type = 'button';
        toggleClass(reportBtn, 'ft-sb-report', true);
        setText(reportBtn, 'Report');
        if (typeof reportBtn.addEventListener === 'function') {
          reportBtn.addEventListener('click', () => {
            options?.onReport?.(r.id, r);
          });
        }

        actionsEl.appendChild(muteBtn);
        actionsEl.appendChild(reportBtn);
        rowEl.appendChild(actionsEl);
      }

      rowsContainerEl.appendChild(rowEl);
    }
  }

  return {
    rootEl,
    teamTotalsEl,
    headerEl,
    rowsContainerEl,
    setOpen(open) {
      setHidden(rootEl, !open);
    },
    isOpen() {
      return !rootEl.hidden;
    },
    handleKeyDown(ev) {
      if (ev?.key === 'Tab' || ev?.code === 'Tab') {
        if (typeof ev.preventDefault === 'function') ev.preventDefault();
        setHidden(rootEl, false);
        return true;
      }
      return false;
    },
    handleKeyUp(ev) {
      if (ev?.key === 'Tab' || ev?.code === 'Tab') {
        setHidden(rootEl, true);
        return true;
      }
      return false;
    },
    update({ rows, isOnline: nextOnline, isTeamMode: nextTeamMode } = {}) {
      if (typeof nextOnline === 'boolean') isOnline = nextOnline;
      if (typeof nextTeamMode === 'boolean') isTeamMode = nextTeamMode;
      if (Array.isArray(rows)) currentRows = rows;
      renderRows();
    },
  };
}

// ---------------------------------------------------------------------------
// 6. V-UI-030 · Rule-driven match phase banners & timers
// ---------------------------------------------------------------------------

export const FINAL_SECONDS_ALERT_THRESHOLD_S = 30;

function validateMatchRules(rules) {
  if (
    !rules ||
    typeof rules !== 'object' ||
    typeof rules.warmupSeconds !== 'number' ||
    typeof rules.matchSeconds !== 'number' ||
    typeof rules.respawnSeconds !== 'number' ||
    typeof rules.spawnProtectionSeconds !== 'number'
  ) {
    throw new TypeError(
      'createMatchPhaseHud requires explicit matchRules { warmupSeconds, matchSeconds, respawnSeconds, spawnProtectionSeconds }',
    );
  }
}

/**
 * Creates the rule-driven match phase banners & timers HUD (`V-UI-030`).
 * Every duration comes strictly from `matchRules`; zero hard-coded warmup/respawn/protection numbers.
 *
 * @param {Document} doc
 * @param {{ mountParent?: HTMLElement }} [options]
 */
export function createMatchPhaseHud(doc, options = {}) {
  const rootEl = doc.createElement('div');
  rootEl.id = 'ft-match-phase-hud';
  toggleClass(rootEl, 'ft-match-phase-hud', true);

  const warmupBannerEl = doc.createElement('div');
  warmupBannerEl.id = 'ft-match-warmup-banner';
  toggleClass(warmupBannerEl, 'ft-match-warmup-banner', true);
  warmupBannerEl.hidden = true;

  const playBarEl = doc.createElement('div');
  playBarEl.id = 'ft-match-play-bar';
  toggleClass(playBarEl, 'ft-match-play-bar', true);
  playBarEl.hidden = true;

  const scoreRaceEl = doc.createElement('span');
  scoreRaceEl.id = 'ft-match-score-race';
  toggleClass(scoreRaceEl, 'ft-match-score-race', true);

  const matchClockEl = doc.createElement('span');
  matchClockEl.id = 'ft-match-clock';
  toggleClass(matchClockEl, 'ft-match-clock', true);

  playBarEl.appendChild(scoreRaceEl);
  playBarEl.appendChild(matchClockEl);

  const finalAlertEl = doc.createElement('div');
  finalAlertEl.id = 'ft-match-final-alert';
  toggleClass(finalAlertEl, 'ft-match-final-alert', true);
  finalAlertEl.hidden = true;

  const respawnBannerEl = doc.createElement('div');
  respawnBannerEl.id = 'ft-match-respawn-banner';
  toggleClass(respawnBannerEl, 'ft-match-respawn-banner', true);
  respawnBannerEl.hidden = true;

  const spawnProtectionEl = doc.createElement('div');
  spawnProtectionEl.id = 'ft-match-spawn-protection';
  toggleClass(spawnProtectionEl, 'ft-match-spawn-protection', true);
  spawnProtectionEl.hidden = true;

  rootEl.appendChild(warmupBannerEl);
  rootEl.appendChild(playBarEl);
  rootEl.appendChild(finalAlertEl);
  rootEl.appendChild(respawnBannerEl);
  rootEl.appendChild(spawnProtectionEl);

  const parent = options?.mountParent ?? doc.body;
  if (parent && typeof parent.appendChild === 'function') parent.appendChild(rootEl);

  return {
    rootEl,
    warmupBannerEl,
    playBarEl,
    scoreRaceEl,
    matchClockEl,
    finalAlertEl,
    respawnBannerEl,
    spawnProtectionEl,
    update(matchRules, state = {}) {
      validateMatchRules(matchRules);

      const phase = state.phase ?? 'warmup';
      const isWarmup = phase === 'warmup';
      const isLive = phase === 'live' || phase === 'play';

      // 1. Warm-up banner & countdown driven by matchRules.warmupSeconds
      if (isWarmup) {
        const rem =
          typeof state.warmupRemainingSeconds === 'number'
            ? Math.max(0, state.warmupRemainingSeconds)
            : typeof state.remainingSeconds === 'number'
              ? Math.max(0, state.remainingSeconds)
              : matchRules.warmupSeconds;
        const shownSec = Math.ceil(rem);
        setAttr(warmupBannerEl, 'data-rule-warmup-s', matchRules.warmupSeconds);
        setText(
          warmupBannerEl,
          `Warm-up · Match starts in ${shownSec}s (${matchRules.warmupSeconds}s warm-up)`,
        );
        setHidden(warmupBannerEl, false);
      } else {
        setHidden(warmupBannerEl, true);
      }

      // 2. Live play score race, match clock & final-30 s alert driven by matchRules.matchSeconds
      if (isLive) {
        const rem =
          typeof state.remainingSeconds === 'number'
            ? Math.max(0, state.remainingSeconds)
            : matchRules.matchSeconds;
        const scoreRaceText =
          typeof state.scoreRaceText === 'string'
            ? state.scoreRaceText
            : typeof matchRules.scoreLimit === 'number'
              ? `${state.team0Score ?? 0} — ${state.team1Score ?? 0} · First to ${matchRules.scoreLimit}`
              : `${state.team0Score ?? 0} — ${state.team1Score ?? 0}`;
        setText(scoreRaceEl, scoreRaceText);
        setText(matchClockEl, formatHudClock(rem));
        setAttr(matchClockEl, 'data-rule-match-s', matchRules.matchSeconds);
        setHidden(playBarEl, false);

        const inFinal30 = rem > 0 && rem <= FINAL_SECONDS_ALERT_THRESHOLD_S;
        setHidden(finalAlertEl, !inFinal30);
        if (inFinal30) {
          setText(finalAlertEl, `Final ${Math.ceil(rem)} s remaining!`);
        }
      } else {
        setHidden(playBarEl, true);
        setHidden(finalAlertEl, true);
      }

      // 3. Respawn countdown driven strictly by matchRules.respawnSeconds
      const isDead =
        Boolean(state.isDead) ||
        (typeof state.respawnRemainingSeconds === 'number' && state.respawnRemainingSeconds > 0);
      if (isDead && matchRules.respawnSeconds > 0) {
        const remRespawn =
          typeof state.respawnRemainingSeconds === 'number'
            ? Math.max(0, state.respawnRemainingSeconds)
            : matchRules.respawnSeconds;
        setAttr(respawnBannerEl, 'data-rule-respawn-s', matchRules.respawnSeconds);
        setText(
          respawnBannerEl,
          `Respawning in ${Math.ceil(remRespawn)}s (${matchRules.respawnSeconds}s respawn)`,
        );
        setHidden(respawnBannerEl, false);
      } else {
        setHidden(respawnBannerEl, true);
      }

      // 4. Spawn protection indicator driven strictly by matchRules.spawnProtectionSeconds
      const hasProtection =
        !isDead &&
        ((typeof state.spawnProtectionRemainingSeconds === 'number' &&
          state.spawnProtectionRemainingSeconds > 0) ||
          Boolean(state.spawnProtected));
      if (hasProtection && matchRules.spawnProtectionSeconds > 0) {
        const remProt =
          typeof state.spawnProtectionRemainingSeconds === 'number'
            ? Math.max(0, state.spawnProtectionRemainingSeconds)
            : matchRules.spawnProtectionSeconds;
        setAttr(spawnProtectionEl, 'data-rule-protection-s', matchRules.spawnProtectionSeconds);
        setText(
          spawnProtectionEl,
          `Spawn protection active · ${Math.ceil(remProt)}s / ${matchRules.spawnProtectionSeconds}s`,
        );
        setHidden(spawnProtectionEl, false);
      } else {
        setHidden(spawnProtectionEl, true);
      }
    },
  };
}
