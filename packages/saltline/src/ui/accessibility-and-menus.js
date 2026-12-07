/**
 * FolkTown Esc pause menu (`V-UI-037`), unified failure cards & 3-slot / 4 s toast stack
 * (`V-UI-038`), CIEDE2000-verified colour-blind palettes & chevron/square team shape icons
 * (`V-UI-040`), S/M/L radio subtitles & directional sound captions (`V-UI-041`), and
 * `prefers-reduced-motion` / shake / `< 3 Hz` Reduce-flashing governor (`V-UI-043`).
 */

function clamp(v, lo, hi) {
  return Math.min(Math.max(v, lo), hi);
}

// ---------------------------------------------------------------------------
// Minimal headless DOM document helper for pure-Node Vitest
// ---------------------------------------------------------------------------

export function createMinimalUiDomDocument() {
  function makeElement(tagName) {
    const attrs = new Map();
    const styleProps = new Map();
    const listeners = new Map();
    const children = [];

    const style = {
      display: '',
      fontSize: '',
      backgroundColor: '',
      color: '',
      setProperty(k, v) {
        styleProps.set(k, String(v));
      },
      getPropertyValue(k) {
        return styleProps.get(k) ?? '';
      },
    };

    const el = {
      tagName: String(tagName).toUpperCase(),
      className: '',
      type: '',
      hidden: false,
      textContent: '',
      style,
      children,
      setAttribute(name, val) {
        attrs.set(name, String(val));
      },
      getAttribute(name) {
        return attrs.get(name) ?? null;
      },
      append(...nodes) {
        for (const n of nodes) children.push(n);
      },
      replaceChildren(...nodes) {
        children.length = 0;
        for (const n of nodes) children.push(n);
      },
      addEventListener(type, fn) {
        let set = listeners.get(type);
        if (!set) {
          set = new Set();
          listeners.set(type, set);
        }
        set.add(fn);
      },
      removeEventListener(type, fn) {
        listeners.get(type)?.delete(fn);
      },
      dispatchEvent(eventOrType) {
        const evt =
          typeof eventOrType === 'string'
            ? { type: eventOrType, target: el }
            : { ...eventOrType, target: el };
        const set = listeners.get(evt.type);
        if (!set) return;
        for (const fn of Array.from(set)) fn(evt);
      },
      querySelector(selector) {
        for (const child of children) {
          if (matchesSelector(child, selector)) return child;
          const nested = child.querySelector?.(selector);
          if (nested) return nested;
        }
        return null;
      },
      querySelectorAll(selector) {
        const out = [];
        const walk = (node) => {
          for (const child of node.children ?? []) {
            if (matchesSelector(child, selector)) out.push(child);
            walk(child);
          }
        };
        walk(el);
        return out;
      },
    };
    return el;
  }

  function matchesSelector(el, selector) {
    const attrEq = /^\[([a-z0-9_-]+)="([^"]*)"\]$/i.exec(selector);
    if (attrEq) return el.getAttribute(attrEq[1]) === attrEq[2];
    if (selector.startsWith('[') && selector.endsWith(']')) {
      return el.getAttribute(selector.slice(1, -1)) !== null;
    }
    if (selector.startsWith('.')) {
      return String(el.className).split(/\s+/).includes(selector.slice(1));
    }
    return el.tagName.toLowerCase() === selector.toLowerCase();
  }

  return { createElement: makeElement };
}

// ---------------------------------------------------------------------------
// 1. Esc pause menu (`V-UI-037`)
// ---------------------------------------------------------------------------

export const PAUSE_ONLINE_NOTICE_TEXT = 'The match continues';
const CONFIRMATION_REQUIRED_ACTIONS = new Set(['restart_match', 'leave_room', 'quit_to_title']);

/**
 * Creates the Esc pause menu (`V-UI-037`):
 * - Single-player: freezes simulation (`simRunner.paused = true`) and shows `Restart match`.
 * - Online: keeps simulation advancing (`simRunner.paused = false`), shows `"The match continues"`,
 *   and replaces `Restart match` with `Leave room`.
 * - Requires explicit confirmation before `Restart match`, `Leave room`, or `Quit to title`.
 */
export function createPauseMenu(
  doc = typeof document !== 'undefined' ? document : createMinimalUiDomDocument(),
  {
    isOnline = false,
    simRunner = {
      tick: 0,
      paused: false,
      step() {
        if (!this.paused) this.tick++;
      },
    },
    onNavigate,
    onRestartMatch,
    onLeaveRoom,
    onQuitToTitle,
  } = {},
) {
  let openState = false;
  let pendingConfirmAction = null;

  const root = doc.createElement('div');
  root.className = 'ft-pause-menu';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', 'Pause menu');
  root.hidden = true;

  function syncSimState() {
    if (!simRunner || typeof simRunner !== 'object') return;
    if (isOnline) {
      // Online matches never freeze the simulation when Esc opens the menu
      simRunner.paused = false;
    } else {
      simRunner.paused = openState;
    }
  }

  function triggerAction(actionId) {
    if (actionId === 'resume') {
      close();
      return { status: 'resumed' };
    }
    if (actionId === 'settings' || actionId === 'controls' || actionId === 'id_card') {
      onNavigate?.(actionId);
      return { status: 'navigated', panel: actionId };
    }
    if (CONFIRMATION_REQUIRED_ACTIONS.has(actionId)) {
      pendingConfirmAction = actionId;
      render();
      return { status: 'confirm_required', action: actionId };
    }
    return { status: 'ignored' };
  }

  function confirmPendingAction() {
    if (!pendingConfirmAction) return { status: 'none' };
    const actionId = pendingConfirmAction;
    pendingConfirmAction = null;
    close();
    if (actionId === 'restart_match') onRestartMatch?.();
    else if (actionId === 'leave_room') onLeaveRoom?.();
    else if (actionId === 'quit_to_title') onQuitToTitle?.();
    return { status: 'confirmed', action: actionId };
  }

  function cancelPendingAction() {
    pendingConfirmAction = null;
    render();
    return { status: 'cancelled' };
  }

  function render() {
    root.hidden = !openState;
    if (!openState) {
      root.replaceChildren();
      return root;
    }

    const children = [];

    if (isOnline) {
      const notice = doc.createElement('p');
      notice.className = 'ft-pause-online-notice';
      notice.setAttribute('data-pause-online-notice', '');
      notice.textContent = PAUSE_ONLINE_NOTICE_TEXT;
      children.push(notice);
    }

    const actionsSpec = [
      { id: 'resume', label: 'Resume' },
      { id: 'settings', label: 'Settings' },
      { id: 'controls', label: 'Controls' },
      { id: 'id_card', label: 'ID card' },
      isOnline
        ? { id: 'leave_room', label: 'Leave room' }
        : { id: 'restart_match', label: 'Restart match' },
      { id: 'quit_to_title', label: 'Quit to title' },
    ];

    const list = doc.createElement('div');
    list.className = 'ft-pause-actions';
    for (const item of actionsSpec) {
      const btn = doc.createElement('button');
      btn.type = 'button';
      btn.setAttribute('data-pause-action', item.id);
      btn.setAttribute('aria-label', item.label);
      btn.textContent = item.label;
      btn.addEventListener('click', () => triggerAction(item.id));
      list.append(btn);
    }
    children.push(list);

    if (pendingConfirmAction) {
      const confirmBox = doc.createElement('div');
      confirmBox.className = 'ft-pause-confirm';
      confirmBox.setAttribute('data-pause-confirm', pendingConfirmAction);

      const prompt = doc.createElement('p');
      prompt.setAttribute('data-confirm-prompt', '');
      const actionWords = {
        restart_match: 'Restart this match?',
        leave_room: 'Leave the online room?',
        quit_to_title: 'Quit to the title screen?',
      };
      prompt.textContent = actionWords[pendingConfirmAction] ?? 'Are you sure?';

      const acceptBtn = doc.createElement('button');
      acceptBtn.type = 'button';
      acceptBtn.setAttribute('data-confirm-accept', '');
      acceptBtn.textContent = 'Confirm';
      acceptBtn.addEventListener('click', () => confirmPendingAction());

      const cancelBtn = doc.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.setAttribute('data-confirm-cancel', '');
      cancelBtn.textContent = 'Cancel';
      cancelBtn.addEventListener('click', () => cancelPendingAction());

      confirmBox.append(prompt, acceptBtn, cancelBtn);
      children.push(confirmBox);
    }

    root.replaceChildren(...children);
    return root;
  }

  function open() {
    openState = true;
    pendingConfirmAction = null;
    syncSimState();
    render();
  }

  function close() {
    openState = false;
    pendingConfirmAction = null;
    syncSimState();
    render();
  }

  function toggle() {
    if (openState) close();
    else open();
    return openState;
  }

  function handleKeyDown(event) {
    if (event?.key !== 'Escape' && event?.code !== 'Escape') return false;
    if (openState && pendingConfirmAction) {
      cancelPendingAction();
      return true;
    }
    toggle();
    return true;
  }

  return {
    root,
    get isOpen() {
      return openState;
    },
    get pendingConfirmation() {
      return pendingConfirmAction;
    },
    open,
    close,
    toggle,
    handleKeyDown,
    selectAction: triggerAction,
    confirmPendingAction,
    cancelPendingAction,
  };
}

// ---------------------------------------------------------------------------
// 2. Unified error cards & 3-visible / 4 s toast stack (`V-UI-038`)
// ---------------------------------------------------------------------------

export const TOAST_MAX_VISIBLE = 3;
export const TOAST_DURATION_MS = 4_000;

export const FAILURE_CARDS = Object.freeze({
  close_4000: Object.freeze({
    key: 'close_4000',
    title: 'Game update required',
    cause: 'Your browser tab is running an older version than the game server.',
    actions: Object.freeze([
      Object.freeze({ id: 'reload', label: 'Reload page' }),
      Object.freeze({ id: 'offline', label: 'Play single-player' }),
    ]),
  }),
  close_4002: Object.freeze({
    key: 'close_4002',
    title: 'Room is full',
    cause: 'All 16 player seats in that room are currently taken.',
    actions: Object.freeze([
      Object.freeze({ id: 'quick_play', label: 'Quick Play' }),
      Object.freeze({ id: 'create_room', label: 'Create a room' }),
      Object.freeze({ id: 'title', label: 'Back to title' }),
    ]),
  }),
  close_4003: Object.freeze({
    key: 'close_4003',
    title: 'Campus map updated',
    cause: 'The server loaded a newer campus map build than this tab.',
    actions: Object.freeze([
      Object.freeze({ id: 'reload', label: 'Reload to update' }),
      Object.freeze({ id: 'title', label: 'Back to title' }),
    ]),
  }),
  close_4005: Object.freeze({
    key: 'close_4005',
    title: 'Disconnected for inactivity',
    cause: 'Your seat was freed after two minutes without input.',
    actions: Object.freeze([
      Object.freeze({ id: 'rejoin', label: 'Rejoin room' }),
      Object.freeze({ id: 'title', label: 'Back to title' }),
    ]),
  }),
  close_code: Object.freeze({
    key: 'close_code',
    title: 'Connection closed',
    cause: 'The connection to the online match server ended unexpectedly.',
    actions: Object.freeze([
      Object.freeze({ id: 'reconnect', label: 'Reconnect' }),
      Object.freeze({ id: 'offline', label: 'Play single-player' }),
      Object.freeze({ id: 'title', label: 'Back to title' }),
    ]),
  }),
  asset_load_failure: Object.freeze({
    key: 'asset_load_failure',
    title: 'Could not load campus files',
    cause: 'A required campus model or audio file failed to download over your connection.',
    actions: Object.freeze([
      Object.freeze({ id: 'retry_load', label: 'Retry download' }),
      Object.freeze({ id: 'title', label: 'Back to title' }),
    ]),
  }),
  gpu_context_loss: Object.freeze({
    key: 'gpu_context_loss',
    title: 'Graphics driver reset',
    cause: 'The browser lost access to your graphics processor while drawing the scene.',
    actions: Object.freeze([
      Object.freeze({ id: 'restore_gpu', label: 'Restore graphics' }),
      Object.freeze({ id: 'safe_preset', label: 'Switch to Low preset' }),
      Object.freeze({ id: 'reload', label: 'Reload page' }),
    ]),
  }),
  camera_denied: Object.freeze({
    key: 'camera_denied',
    title: 'Camera access blocked',
    cause: 'Browser permissions prevented the game from reading your camera for a selfie avatar.',
    actions: Object.freeze([
      Object.freeze({ id: 'use_preset_avatar', label: 'Use cartoon ID portrait' }),
      Object.freeze({ id: 'retry_camera', label: 'Try camera again' }),
    ]),
  }),
  storage_full: Object.freeze({
    key: 'storage_full',
    title: 'Browser storage is full',
    cause: 'Your device has no free browser storage space to save settings or offline stats.',
    actions: Object.freeze([
      Object.freeze({ id: 'continue_session', label: 'Continue without saving' }),
      Object.freeze({ id: 'clear_cache', label: 'Clear cached replays' }),
    ]),
  }),
  unsupported_browser: Object.freeze({
    key: 'unsupported_browser',
    title: 'Browser feature missing',
    cause: 'This browser does not support WebGL 2, which FolkTown needs to render the campus.',
    actions: Object.freeze([Object.freeze({ id: 'reload', label: 'Try reloading' })]),
  }),
});

export function resolveFailureCard(failure) {
  if (typeof failure === 'number') {
    return FAILURE_CARDS[`close_${failure}`] ?? FAILURE_CARDS.close_code;
  }
  if (typeof failure === 'string') {
    if (Object.hasOwn(FAILURE_CARDS, failure)) return FAILURE_CARDS[failure];
    if (/^\d{4}$/.test(failure)) {
      return FAILURE_CARDS[`close_${failure}`] ?? FAILURE_CARDS.close_code;
    }
    return FAILURE_CARDS.close_code;
  }
  if (failure && typeof failure === 'object') {
    if (typeof failure.closeCode === 'number') {
      return FAILURE_CARDS[`close_${failure.closeCode}`] ?? FAILURE_CARDS.close_code;
    }
    if (typeof failure.type === 'string' && Object.hasOwn(FAILURE_CARDS, failure.type)) {
      return FAILURE_CARDS[failure.type];
    }
  }
  return FAILURE_CARDS.close_code;
}

export function createErrorCardHud(
  doc = typeof document !== 'undefined' ? document : createMinimalUiDomDocument(),
  { onAction } = {},
) {
  const root = doc.createElement('div');
  root.className = 'ft-error-card';
  root.setAttribute('role', 'alertdialog');
  root.hidden = true;

  let activeCard = null;

  function showFailure(failure) {
    const spec = resolveFailureCard(failure);
    activeCard = spec;
    root.hidden = false;
    root.setAttribute('data-failure-key', spec.key);

    const titleEl = doc.createElement('h2');
    titleEl.setAttribute('data-error-title', '');
    titleEl.textContent = spec.title;

    const causeEl = doc.createElement('p');
    causeEl.setAttribute('data-error-cause', '');
    causeEl.textContent = spec.cause;

    const actionsWrap = doc.createElement('div');
    actionsWrap.className = 'ft-error-actions';
    for (const act of spec.actions.slice(0, 3)) {
      const btn = doc.createElement('button');
      btn.type = 'button';
      btn.setAttribute('data-error-action', act.id);
      btn.textContent = act.label;
      btn.addEventListener('click', () => onAction?.(act.id, spec));
      actionsWrap.append(btn);
    }

    root.replaceChildren(titleEl, causeEl, actionsWrap);
    return spec;
  }

  function dismiss() {
    activeCard = null;
    root.hidden = true;
    root.replaceChildren();
  }

  return {
    root,
    get activeCard() {
      return activeCard;
    },
    showFailure,
    dismiss,
  };
}

const DEFAULT_TOAST_TEXT = Object.freeze({
  player_joined: 'Player joined the room',
  player_left: 'Player left the room',
  link_copied: 'Invite link copied',
  reconnected: 'Reconnected to match',
});

/**
 * Displays at most `3` minor event toasts at once, expiring each after `4,000 ms` (`V-UI-038`).
 */
export function createToastStack(
  doc = typeof document !== 'undefined' ? document : createMinimalUiDomDocument(),
) {
  const root = doc.createElement('div');
  root.className = 'ft-toast-stack';
  root.setAttribute('aria-live', 'polite');

  let nextId = 1;
  const entries = []; // { id, kind, message, createdAtMs }

  function render() {
    const nodes = entries.map((entry) => {
      const item = doc.createElement('div');
      item.className = 'ft-toast-item';
      item.setAttribute('data-toast-item', String(entry.id));
      item.setAttribute('data-toast-kind', entry.kind);
      item.textContent = entry.message;
      return item;
    });
    root.replaceChildren(...nodes);
  }

  function pruneExpired(nowMs) {
    for (let i = entries.length - 1; i >= 0; i--) {
      if (nowMs - entries[i].createdAtMs >= TOAST_DURATION_MS) {
        entries.splice(i, 1);
      }
    }
  }

  function pushToast(eventOrKind, nowMs = 0) {
    pruneExpired(nowMs);
    const kind =
      typeof eventOrKind === 'string'
        ? eventOrKind
        : typeof eventOrKind?.kind === 'string'
          ? eventOrKind.kind
          : 'info';
    const message =
      typeof eventOrKind === 'object' && typeof eventOrKind?.message === 'string'
        ? eventOrKind.message
        : (DEFAULT_TOAST_TEXT[kind] ?? String(eventOrKind));

    entries.push({
      id: nextId++,
      kind,
      message,
      createdAtMs: nowMs,
    });

    while (entries.length > TOAST_MAX_VISIBLE) {
      entries.shift();
    }
    render();
    return getVisibleToasts();
  }

  function tick(nowMs) {
    pruneExpired(nowMs);
    render();
    return getVisibleToasts();
  }

  function getVisibleToasts() {
    return entries.map((e) => ({ ...e }));
  }

  return {
    root,
    pushToast,
    tick,
    getVisibleToasts,
  };
}

// ---------------------------------------------------------------------------
// 3. Colour independence: chevron/square team icons & CIEDE2000 >= 20 (`V-UI-040`)
// ---------------------------------------------------------------------------

export const TEAM_SHAPES = Object.freeze({
  gold: 'chevron',
  black: 'square',
});

export const COLORBLIND_MODES = Object.freeze(['off', 'protanopia', 'deuteranopia', 'tritanopia']);

/**
 * Semantic team / enemy / objective palettes verified to maintain `CIEDE2000 >= 20` across all 6
 * colour pairs under normal vision and simulated Protanopia, Deuteranopia, and Tritanopia.
 */
export const PALETTES_BY_MODE = Object.freeze({
  off: Object.freeze({
    teamGold: '#f2c94c', // Bright Old Gold (L* ~82, warm +b*)
    teamBlack: '#181a20', // Obsidian Black (L* ~10)
    enemy: '#e11d48', // Crimson hostile (L* ~48, +a*)
    objectiveMarker: '#38bdf8', // Sky cyan marker (L* ~74, -a*/-b*)
  }),
  protanopia: Object.freeze({
    teamGold: '#facc15', // High-luminance yellow (L* ~84, strong +b*)
    teamBlack: '#14161d', // Deep charcoal (L* ~8)
    enemy: '#1d4ed8', // Saturated cobalt blue (L* ~36, strong -b*)
    objectiveMarker: '#f8fafc', // Crisp ice-white beacon (L* ~98, neutral)
  }),
  deuteranopia: Object.freeze({
    teamGold: '#eab308', // Warm gold-yellow (L* ~76, strong +b*)
    teamBlack: '#14161d', // Deep charcoal (L* ~8)
    enemy: '#2563eb', // Royal blue (L* ~44, strong -b*)
    objectiveMarker: '#f8fafc', // Crisp ice-white beacon (L* ~98, neutral)
  }),
  tritanopia: Object.freeze({
    teamGold: '#38bdf8', // Bright cyan-ice friendly (L* ~75, strong -a* in tritan plane)
    teamBlack: '#14161d', // Deep charcoal (L* ~8)
    enemy: '#dc2626', // Vivid red hostile (L* ~46, strong +a* in tritan plane)
    objectiveMarker: '#fff1f2', // Near-white rose beacon (L* ~96)
  }),
});

export function normalizeTeamKey(team) {
  if (team === 0 || team === 'gold' || team === 'old_gold' || team === 'Old Gold') {
    return 'gold';
  }
  return 'black';
}

/**
 * Creates a DOM team-shape badge (`chevron` for Old Gold, `square` for Black) so team identity
 * never relies on colour alone (`V-UI-040`).
 */
export function renderTeamShapeBadge(
  doc = typeof document !== 'undefined' ? document : createMinimalUiDomDocument(),
  team = 'gold',
) {
  const key = normalizeTeamKey(team);
  const shape = TEAM_SHAPES[key];
  const badge = doc.createElement('span');
  badge.className = `ft-team-shape ft-team-shape-${shape}`;
  badge.setAttribute('data-team-icon', shape);
  badge.setAttribute('data-team', key);
  badge.setAttribute('aria-label', key === 'gold' ? 'Old Gold team' : 'Black team');
  badge.textContent = shape === 'chevron' ? '▲' : '■';
  return badge;
}

/**
 * Attaches the required chevron/square team shape icons to a nameplate, scoreboard row, and
 * minimap marker (`V-UI-040`).
 */
export function attachTeamIdentityIcons(
  doc,
  { nameplateEl, scoreboardRowEl, minimapMarkerEl } = {},
  team = 'gold',
) {
  if (nameplateEl) nameplateEl.append(renderTeamShapeBadge(doc, team));
  if (scoreboardRowEl) scoreboardRowEl.append(renderTeamShapeBadge(doc, team));
  if (minimapMarkerEl) minimapMarkerEl.append(renderTeamShapeBadge(doc, team));
}

export function parseHexRgb(rgbOrHex) {
  if (Array.isArray(rgbOrHex) && rgbOrHex.length >= 3) {
    return [
      clamp(Number(rgbOrHex[0]), 0, 255),
      clamp(Number(rgbOrHex[1]), 0, 255),
      clamp(Number(rgbOrHex[2]), 0, 255),
    ];
  }
  const clean = String(rgbOrHex ?? '#000000')
    .trim()
    .replace(/^#/, '');
  const full =
    clean.length === 3
      ? `${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`
      : clean;
  const num = Number.parseInt(full, 16);
  if (!Number.isFinite(num)) return [0, 0, 0];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function srgbToLinear(channel255) {
  const c = channel255 / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function linearToSrgb255(linearVal) {
  const c = clamp(linearVal, 0, 1);
  const encoded = c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
  return clamp(encoded * 255, 0, 255);
}

// Machado, Oliveira & Fernandes (2009) severity 1.0 linear-RGB CVD matrices
const CVD_LINEAR_MATRICES = Object.freeze({
  off: [1, 0, 0, 0, 1, 0, 0, 0, 1],
  protanopia: [
    0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998,
  ],
  deuteranopia: [
    0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881,
  ],
  tritanopia: [
    1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039,
  ],
});

/**
 * Simulates how an sRGB colour (`#rrggbb` or `[r, g, b]`) appears under `'off'`, `'protanopia'`,
 * `'deuteranopia'`, or `'tritanopia'` (`V-UI-040`).
 */
export function simulateColorVisionDeficiency(rgbOrHex, mode = 'off') {
  const [r8, g8, b8] = parseHexRgb(rgbOrHex);
  const m = CVD_LINEAR_MATRICES[mode] ?? CVD_LINEAR_MATRICES.off;
  const lr = srgbToLinear(r8);
  const lg = srgbToLinear(g8);
  const lb = srgbToLinear(b8);

  const sr = m[0] * lr + m[1] * lg + m[2] * lb;
  const sg = m[3] * lr + m[4] * lg + m[5] * lb;
  const sb = m[6] * lr + m[7] * lg + m[8] * lb;

  return [linearToSrgb255(sr), linearToSrgb255(sg), linearToSrgb255(sb)];
}

export function rgbToLab(rgbOrHex) {
  const [r8, g8, b8] = parseHexRgb(rgbOrHex);
  const r = srgbToLinear(r8);
  const g = srgbToLinear(g8);
  const b = srgbToLinear(b8);

  // sRGB to XYZ (D65)
  const x = (r * 0.4124564 + g * 0.3575761 + b * 0.1804375) / 0.95047;
  const y = (r * 0.2126729 + g * 0.7151522 + b * 0.072175) / 1.0;
  const z = (r * 0.0193339 + g * 0.119192 + b * 0.9503041) / 1.08883;

  const f = (t) => (t > 216 / 24_389 ? Math.cbrt(t) : (841 / 108) * t + 4 / 29);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);

  return {
    L: 116 * fy - 16,
    a: 500 * (fx - fy),
    b: 200 * (fy - fz),
  };
}

/**
 * Exact Sharma, Wu & Dalal (2005) CIE DE2000 perceptual colour difference (`V-UI-040`).
 */
export function ciede2000(colorA, colorB) {
  const lab1 = rgbToLab(colorA);
  const lab2 = rgbToLab(colorB);

  const L1 = lab1.L;
  const a1 = lab1.a;
  const b1 = lab1.b;
  const L2 = lab2.L;
  const a2 = lab2.a;
  const b2 = lab2.b;

  const rad = Math.PI / 180;
  const deg = 180 / Math.PI;

  const C1 = Math.hypot(a1, b1);
  const C2 = Math.hypot(a2, b2);
  const meanC = 0.5 * (C1 + C2);
  const meanC7 = meanC ** 7;
  const G = 0.5 * (1 - Math.sqrt(meanC7 / (meanC7 + 6_103_515_625))); // 25^7 = 6103515625

  const a1p = (1 + G) * a1;
  const a2p = (1 + G) * a2;
  const C1p = Math.hypot(a1p, b1);
  const C2p = Math.hypot(a2p, b2);

  const hueDeg = (ap, bp) => {
    if (ap === 0 && bp === 0) return 0;
    const angle = Math.atan2(bp, ap) * deg;
    return angle < 0 ? angle + 360 : angle;
  };
  const h1p = hueDeg(a1p, b1);
  const h2p = hueDeg(a2p, b2);

  const dLp = L2 - L1;
  const dCp = C2p - C1p;

  let dhp = 0;
  if (C1p * C2p !== 0) {
    const diff = h2p - h1p;
    if (Math.abs(diff) <= 180) dhp = diff;
    else if (diff > 180) dhp = diff - 360;
    else dhp = diff + 360;
  }
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin(0.5 * dhp * rad);

  const meanLp = 0.5 * (L1 + L2);
  const meanCp = 0.5 * (C1p + C2p);

  let meanHp = h1p + h2p;
  if (C1p * C2p !== 0) {
    if (Math.abs(h1p - h2p) <= 180) meanHp = 0.5 * (h1p + h2p);
    else if (h1p + h2p < 360) meanHp = 0.5 * (h1p + h2p + 360);
    else meanHp = 0.5 * (h1p + h2p - 360);
  }

  const T =
    1 -
    0.17 * Math.cos((meanHp - 30) * rad) +
    0.24 * Math.cos(2 * meanHp * rad) +
    0.32 * Math.cos((3 * meanHp + 6) * rad) -
    0.2 * Math.cos((4 * meanHp - 63) * rad);

  const dTheta = 30 * Math.exp(-(((meanHp - 275) / 25) ** 2));
  const meanCp7 = meanCp ** 7;
  const RC = 2 * Math.sqrt(meanCp7 / (meanCp7 + 6_103_515_625));
  const lTerm = (meanLp - 50) ** 2;
  const SL = 1 + (0.015 * lTerm) / Math.sqrt(20 + lTerm);
  const SC = 1 + 0.045 * meanCp;
  const SH = 1 + 0.015 * meanCp * T;
  const RT = -Math.sin(2 * dTheta * rad) * RC;

  const lRatio = dLp / SL;
  const cRatio = dCp / SC;
  const hRatio = dHp / SH;

  return Math.sqrt(lRatio * lRatio + cRatio * cRatio + hRatio * hRatio + RT * cRatio * hRatio);
}

// ---------------------------------------------------------------------------
// 4. Subtitles (on by default, S/M/L) & directional sound captions (`V-UI-041`)
// ---------------------------------------------------------------------------

export const SUBTITLE_SIZES = Object.freeze({
  S: '14px',
  M: '18px',
  L: '24px',
});

export const RADIO_LINES = Object.freeze([
  Object.freeze({
    id: 'match_start_tdm',
    speaker: 'Campus Dispatch',
    text: 'All squads active on Memorial Mall. Hold the quad.',
    durationMs: 3_500,
  }),
  Object.freeze({
    id: 'zone_capture_bell',
    speaker: 'Squad Lead',
    text: 'Taking the Bell Tower plaza — watch the rooftop sightlines.',
    durationMs: 3_200,
  }),
  Object.freeze({
    id: 'enemy_spotted_union',
    speaker: 'Teammate',
    text: 'Hostiles moving past Folk Memorial Union.',
    durationMs: 2_800,
  }),
  Object.freeze({
    id: 'low_time_30s',
    speaker: 'Campus Dispatch',
    text: 'Thirty seconds left in the round.',
    durationMs: 2_600,
  }),
  Object.freeze({
    id: 'npc_crosswalk_excuse',
    speaker: 'Student Pedestrian',
    text: 'Watch it — late for lab at Hall of Engineering!',
    durationMs: 2_500,
  }),
  Object.freeze({
    id: 'npc_shuttle_stop',
    speaker: 'Campus Shuttle',
    text: 'Next stop: Carry Quad South and Tarkton Hall.',
    durationMs: 3_000,
  }),
]);

export const SOUND_CAPTION_CATEGORIES = Object.freeze({
  gunfire: 'Gunfire',
  footsteps: 'Footsteps',
  vehicle: 'Vehicle',
  explosion: 'Explosion',
  structure_break: 'Structure break',
  bell_tower: 'Bell Tower chime',
});

function directionArrowFromAngles(forwardDot, rightDot) {
  const deg = (Math.atan2(rightDot, forwardDot) * 180) / Math.PI;
  if (deg >= -22.5 && deg <= 22.5) return '▲';
  if (deg > 22.5 && deg <= 67.5) return '◥';
  if (deg > 67.5 && deg <= 112.5) return '▶';
  if (deg > 112.5 && deg <= 157.5) return '◢';
  if (deg < -22.5 && deg >= -67.5) return '◤';
  if (deg < -67.5 && deg >= -112.5) return '◀';
  if (deg < -112.5 && deg >= -157.5) return '◣';
  return '▼';
}

function distanceQualifier(distanceM) {
  if (distanceM <= 35) return 'close';
  if (distanceM <= 120) return 'mid';
  return 'far';
}

/**
 * Renders radio/NPC subtitles (on by default, S/M/L with speaker + dark plate) and optional
 * directional sound captions (`V-UI-041`).
 */
export function createSubtitleAndCaptionHud(
  doc = typeof document !== 'undefined' ? document : createMinimalUiDomDocument(),
  options = {},
) {
  let subtitlesEnabled =
    options.subtitlesEnabled !== undefined ? Boolean(options.subtitlesEnabled) : true;
  let subtitleSize = Object.hasOwn(SUBTITLE_SIZES, options.subtitleSize)
    ? options.subtitleSize
    : 'M';
  let soundCaptionsEnabled = Boolean(options.soundCaptionsEnabled);

  const root = doc.createElement('div');
  root.className = 'ft-captions-hud';

  const subtitlePlate = doc.createElement('div');
  subtitlePlate.className = 'ft-subtitle-plate';
  subtitlePlate.setAttribute('data-subtitle-plate', '');
  subtitlePlate.style.backgroundColor = 'rgba(10, 9, 8, 0.86)';
  subtitlePlate.style.color = '#f8fafc';
  subtitlePlate.style.fontSize = SUBTITLE_SIZES[subtitleSize];
  subtitlePlate.hidden = true;

  const captionPlate = doc.createElement('div');
  captionPlate.className = 'ft-sound-caption-plate';
  captionPlate.setAttribute('data-sound-caption', '');
  captionPlate.style.backgroundColor = 'rgba(10, 9, 8, 0.86)';
  captionPlate.style.color = '#f2c94c';
  captionPlate.style.fontSize = SUBTITLE_SIZES[subtitleSize];
  captionPlate.hidden = true;

  root.append(subtitlePlate, captionPlate);

  const lineById = new Map(RADIO_LINES.map((l) => [l.id, l]));

  function setSubtitleSize(size) {
    if (!Object.hasOwn(SUBTITLE_SIZES, size)) return subtitleSize;
    subtitleSize = size;
    subtitlePlate.style.fontSize = SUBTITLE_SIZES[subtitleSize];
    captionPlate.style.fontSize = SUBTITLE_SIZES[subtitleSize];
    subtitlePlate.setAttribute('data-subtitle-size', subtitleSize);
    return subtitleSize;
  }

  function playRadioLine(lineIdOrObj) {
    const entry = typeof lineIdOrObj === 'string' ? lineById.get(lineIdOrObj) : lineIdOrObj;
    if (!entry || !subtitlesEnabled) {
      subtitlePlate.hidden = true;
      subtitlePlate.replaceChildren();
      return null;
    }

    subtitlePlate.hidden = false;
    subtitlePlate.setAttribute('data-subtitle-size', subtitleSize);
    subtitlePlate.style.fontSize = SUBTITLE_SIZES[subtitleSize];

    const speakerEl = doc.createElement('strong');
    speakerEl.setAttribute('data-subtitle-speaker', '');
    speakerEl.textContent = entry.speaker;

    const sep = doc.createElement('span');
    sep.textContent = ': ';

    const textEl = doc.createElement('span');
    textEl.setAttribute('data-subtitle-text', '');
    textEl.textContent = entry.text;

    subtitlePlate.replaceChildren(speakerEl, sep, textEl);
    return {
      speaker: entry.speaker,
      text: entry.text,
      rendered: `${entry.speaker}: ${entry.text}`,
      size: subtitleSize,
    };
  }

  function emitSoundCaption({
    category = 'gunfire',
    listenerPos = { x: 0, y: 0, z: 0 },
    listenerForward = { x: 0, y: 0, z: -1 },
    listenerRight = { x: 1, y: 0, z: 0 },
    sourcePos = { x: 0, y: 0, z: 0 },
  } = {}) {
    if (!soundCaptionsEnabled) {
      captionPlate.hidden = true;
      return null;
    }
    const label = SOUND_CAPTION_CATEGORIES[category];
    if (!label) {
      throw new RangeError(`Unknown sound caption category: ${category}`);
    }

    const dx = (sourcePos?.x ?? 0) - (listenerPos?.x ?? 0);
    const dy = (sourcePos?.y ?? 0) - (listenerPos?.y ?? 0);
    const dz = (sourcePos?.z ?? 0) - (listenerPos?.z ?? 0);
    const distance = Math.hypot(dx, dy, dz);

    const forwardDot =
      dx * (listenerForward?.x ?? 0) +
      dy * (listenerForward?.y ?? 0) +
      dz * (listenerForward?.z ?? -1);
    const rightDot =
      dx * (listenerRight?.x ?? 1) + dy * (listenerRight?.y ?? 0) + dz * (listenerRight?.z ?? 0);

    const arrow = distance <= 1e-6 ? '●' : directionArrowFromAngles(forwardDot, rightDot);
    const qual = distanceQualifier(distance);
    const formatted = `${arrow} ${label} (${qual})`;

    captionPlate.hidden = false;
    captionPlate.setAttribute('data-caption-category', category);
    captionPlate.setAttribute('data-caption-arrow', arrow);
    captionPlate.textContent = formatted;
    return { arrow, label, qualifier: qual, text: formatted, distance };
  }

  return {
    root,
    subtitlePlate,
    captionPlate,
    get subtitlesEnabled() {
      return subtitlesEnabled;
    },
    get subtitleSize() {
      return subtitleSize;
    },
    get soundCaptionsEnabled() {
      return soundCaptionsEnabled;
    },
    setSubtitlesEnabled(enabled) {
      subtitlesEnabled = Boolean(enabled);
      if (!subtitlesEnabled) subtitlePlate.hidden = true;
    },
    setSubtitleSize,
    setSoundCaptionsEnabled(enabled) {
      soundCaptionsEnabled = Boolean(enabled);
      if (!soundCaptionsEnabled) captionPlate.hidden = true;
    },
    playRadioLine,
    emitSoundCaption,
  };
}

// ---------------------------------------------------------------------------
// 5. Motion & `< 3 Hz` Reduce-flashing governor (`V-UI-043`)
// ---------------------------------------------------------------------------

/**
 * Counts upward full-screen luminance flash transitions (`delta >= 0.10` relative luminance rise)
 * per second across a sampled luminance trace (`V-UI-043` / WCAG 2.3.1 `< 3` flashes/s).
 */
export function countLuminanceFlashesPerSecond(luminanceSamples, dtSeconds) {
  if (!luminanceSamples || luminanceSamples.length < 2 || !(dtSeconds > 0)) return 0;

  const totalDurationSec = (luminanceSamples.length - 1) * dtSeconds;
  let flashCount = 0;
  let armed = true;
  let trough = luminanceSamples[0] ?? 0;
  let peak = luminanceSamples[0] ?? 0;

  for (let i = 1; i < luminanceSamples.length; i++) {
    const lum = luminanceSamples[i] ?? 0;
    if (armed) {
      if (lum < trough) trough = lum;
      if (lum - trough >= 0.1) {
        flashCount++;
        armed = false;
        peak = lum;
      }
    } else {
      if (lum > peak) peak = lum;
      if (peak - lum >= 0.1) {
        armed = true;
        trough = lum;
      }
    }
  }

  return flashCount / totalDurationSec;
}

/**
 * Filters a full-screen luminance trace (`[0..1]` per frame). When `reduceFlashing === true`,
 * replaces harsh muzzle-flash / grenade whiteouts with a gentle, rate-limited dimmer envelope
 * strictly under `< 3` flashes per second (`V-UI-043`).
 */
export function filterScreenLuminanceTrace(
  luminanceSamples,
  dtSeconds,
  { reduceFlashing = false } = {},
) {
  const out = Float32Array.from(luminanceSamples);
  if (!reduceFlashing || out.length === 0 || !(dtSeconds > 0)) {
    return out;
  }

  // Clamp peak luminance excursions (< 0.08 excursion above smoothed baseline) and slew-limit
  // rising rate to <= 0.18 / s so full-screen flashes >= 0.10 cannot occur at >= 3 Hz.
  const maxRisePerSample = 0.18 * dtSeconds;
  const maxFallPerSample = 0.45 * dtSeconds;
  const ceiling = 0.28;

  let current = Math.min(out[0] ?? 0, ceiling);
  out[0] = current;

  for (let i = 1; i < out.length; i++) {
    const target = Math.min(out[i] ?? 0, ceiling);
    const delta = target - current;
    if (delta > maxRisePerSample) {
      current += maxRisePerSample;
    } else if (delta < -maxFallPerSample) {
      current -= maxFallPerSample;
    } else {
      current = target;
    }
    out[i] = clamp(current, 0, ceiling);
  }
  return out;
}

/**
 * Computes camera shake, head-bob, and viewmodel sway offsets (`V-UI-043`).
 * When `cameraShakePct === 0`, explosion/recoil shake transform offsets are exact `0`.
 */
export function computeCameraMotionOffsets(
  motionSettings = {},
  { explosionIntensity = 0, stridePhaseRad = 0, moveSpeed = 0, lookVelX = 0, lookVelY = 0 } = {},
) {
  const shakeScale = clamp(Number(motionSettings.cameraShakePct ?? 100), 0, 100) / 100;
  const bobEnabled = Boolean(motionSettings.headBob);
  const swayEnabled = Boolean(motionSettings.viewmodelSway);

  const shakeAmp = explosionIntensity * shakeScale;
  const shakeX = shakeAmp === 0 ? 0 : shakeAmp * 0.06;
  const shakeY = shakeAmp === 0 ? 0 : shakeAmp * 0.09;
  const shakeRoll = shakeAmp === 0 ? 0 : shakeAmp * 0.045;
  const shakePitch = shakeAmp === 0 ? 0 : -shakeAmp * 0.035;

  const bobFactor = bobEnabled && moveSpeed > 0.1 ? clamp(moveSpeed / 6.4, 0, 1) : 0;
  const bobX = bobFactor === 0 ? 0 : Math.cos(stridePhaseRad * 0.5) * 0.018 * bobFactor;
  const bobY = bobFactor === 0 ? 0 : Math.abs(Math.sin(stridePhaseRad)) * 0.028 * bobFactor;

  const viewmodelSwayX = swayEnabled ? clamp(-lookVelX * 0.004, -0.04, 0.04) : 0;
  const viewmodelSwayY = swayEnabled ? clamp(-lookVelY * 0.004, -0.04, 0.04) : 0;

  return {
    posX: shakeX + bobX,
    posY: shakeY + bobY,
    posZ: 0,
    pitchRad: shakePitch,
    yawRad: 0,
    rollRad: shakeRoll,
    viewmodelSwayX,
    viewmodelSwayY,
  };
}

/**
 * Creates the motion & flashing governor honouring `prefers-reduced-motion: reduce` (`V-UI-043`).
 */
export function createMotionAndFlashGovernor(options = {}, prefersReducedMotion = false) {
  let cameraShakePct =
    options.cameraShakePct !== undefined
      ? Math.round(clamp(Number(options.cameraShakePct), 0, 100))
      : prefersReducedMotion
        ? 25
        : 100;
  let headBob = options.headBob !== undefined ? Boolean(options.headBob) : !prefersReducedMotion;
  let reduceFlashing =
    options.reduceFlashing !== undefined
      ? Boolean(options.reduceFlashing)
      : Boolean(prefersReducedMotion);
  let viewmodelSway =
    options.viewmodelSway !== undefined ? Boolean(options.viewmodelSway) : !prefersReducedMotion;

  function getSettings() {
    return {
      cameraShakePct,
      headBob,
      reduceFlashing,
      viewmodelSway,
    };
  }

  return {
    getSettings,
    setCameraShakePct(pct) {
      cameraShakePct = Math.round(clamp(Number(pct), 0, 100));
    },
    setHeadBob(enabled) {
      headBob = Boolean(enabled);
    },
    setReduceFlashing(enabled) {
      reduceFlashing = Boolean(enabled);
    },
    setViewmodelSway(enabled) {
      viewmodelSway = Boolean(enabled);
    },
    computeOffsets(impulse) {
      return computeCameraMotionOffsets(getSettings(), impulse);
    },
    filterLuminance(samples, dtSeconds) {
      return filterScreenLuminanceTrace(samples, dtSeconds, { reduceFlashing });
    },
  };
}
