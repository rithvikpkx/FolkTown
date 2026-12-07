/**
 * FolkTown raw frame-rate-independent look input (`V-GAME-013`, `V-UI-012`), aspect-invariant
 * constant horizontal FOV & fixed viewmodel projection (`V-UI-013`), and conflict-swap Controls
 * screen + live on-screen prompt synchronizer (`V-UI-014`).
 */

export const PITCH_LIMIT_RAD = 1.5;

export const MIN_SENSITIVITY = 0.1;
export const MAX_SENSITIVITY = 5.0;
export const SENSITIVITY_STEP = 0.01;
export const DEFAULT_SENSITIVITY = 1.0;

export const MIN_ADS_MULTIPLIER = 0.3;
export const MAX_ADS_MULTIPLIER = 1.5;
export const ADS_MULTIPLIER_STEP = 0.01;
export const DEFAULT_ADS_MULTIPLIER = 0.75;

export const DEFAULT_RAD_PER_COUNT = 0.0022;
export const MAX_GAMEPAD_DEADZONE = 0.3;

export const MIN_HFOV_DEG = 60;
export const MAX_HFOV_DEG = 110;
export const DEFAULT_HFOV_DEG = 80;
export const VIEWMODEL_FOV_DEG = 68;

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

function clamp(v, lo, hi) {
  return Math.min(Math.max(v, lo), hi);
}

function quantizeStep(v, lo, hi, step) {
  const clamped = clamp(v, lo, hi);
  return Number((Math.round(clamped / step) * step).toFixed(4));
}

// ---------------------------------------------------------------------------
// Minimal headless DOM helper (used in Node tests when browser `document` is absent)
// ---------------------------------------------------------------------------

export function createMinimalLookDomDocument() {
  function makeElement(tagName) {
    const attrs = new Map();
    const listeners = new Map();
    const children = [];

    const el = {
      tagName: String(tagName).toUpperCase(),
      className: '',
      type: '',
      name: '',
      value: '',
      min: '',
      max: '',
      step: '',
      hidden: false,
      textContent: '',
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
          const found = child.querySelector?.(selector);
          if (found) return found;
        }
        return null;
      },
      querySelectorAll(selector) {
        const out = [];
        const visit = (node) => {
          for (const child of node.children ?? []) {
            if (matchesSelector(child, selector)) out.push(child);
            visit(child);
          }
        };
        visit(el);
        return out;
      },
    };
    return el;
  }

  function matchesSelector(el, selector) {
    const attrEq = /^\[([a-z0-9_-]+)="([^"]*)"\]$/i.exec(selector);
    if (attrEq) {
      return el.getAttribute(attrEq[1]) === attrEq[2];
    }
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
// 1. Raw pointer-lock look, ADS sensitivity, paired slider/number DOM & gamepad (`V-GAME-013`, `V-UI-012`)
// ---------------------------------------------------------------------------

/**
 * Requests raw unaccelerated pointer movement (`unadjustedMovement: true`) where supported by the
 * browser, falling back to standard `requestPointerLock()` if `NotSupportedError` is thrown.
 */
export async function requestRawPointerLock(element) {
  if (!element || typeof element.requestPointerLock !== 'function') {
    return { locked: false, raw: false, fallback: false };
  }
  try {
    await element.requestPointerLock({ unadjustedMovement: true });
    return { locked: true, raw: true, fallback: false };
  } catch (err) {
    if (err && (err.name === 'NotSupportedError' || err instanceof TypeError)) {
      await element.requestPointerLock();
      return { locked: true, raw: false, fallback: true };
    }
    throw err;
  }
}

/**
 * Validates and quantizes look settings (`sensitivity` `0.10–5.00` in `0.01` steps,
 * `adsMultiplier` `0.30–1.50`, `invertY`, and `pitchLimitRad <= 1.5`).
 */
export function clampLookSettings(opts = {}) {
  const sensitivity =
    typeof opts.sensitivity === 'number' && Number.isFinite(opts.sensitivity)
      ? quantizeStep(opts.sensitivity, MIN_SENSITIVITY, MAX_SENSITIVITY, SENSITIVITY_STEP)
      : DEFAULT_SENSITIVITY;

  const adsMultiplier =
    typeof opts.adsMultiplier === 'number' && Number.isFinite(opts.adsMultiplier)
      ? quantizeStep(
          opts.adsMultiplier,
          MIN_ADS_MULTIPLIER,
          MAX_ADS_MULTIPLIER,
          ADS_MULTIPLIER_STEP,
        )
      : DEFAULT_ADS_MULTIPLIER;

  const invertY = Boolean(opts.invertY);

  const pitchLimitRad =
    typeof opts.pitchLimitRad === 'number' &&
    Number.isFinite(opts.pitchLimitRad) &&
    opts.pitchLimitRad > 0
      ? Math.min(opts.pitchLimitRad, PITCH_LIMIT_RAD)
      : PITCH_LIMIT_RAD;

  const radPerCount =
    typeof opts.radPerCount === 'number' &&
    Number.isFinite(opts.radPerCount) &&
    opts.radPerCount > 0
      ? opts.radPerCount
      : DEFAULT_RAD_PER_COUNT;

  return {
    sensitivity,
    adsMultiplier,
    invertY,
    pitchLimitRad,
    radPerCount,
  };
}

/**
 * Builds the paired slider + numeric input control (`0.10`–`5.00` in steps of `0.01`) required by
 * `V-UI-012`, keeping both fields synchronized.
 */
export function createSensitivityControlDom(
  doc = typeof document !== 'undefined' ? document : createMinimalLookDomDocument(),
  { initialValue = DEFAULT_SENSITIVITY, onChange } = {},
) {
  const root = doc.createElement('div');
  root.className = 'ft-sensitivity-control';

  const slider = doc.createElement('input');
  slider.type = 'range';
  slider.min = String(MIN_SENSITIVITY);
  slider.max = String(MAX_SENSITIVITY);
  slider.step = String(SENSITIVITY_STEP);

  const numberField = doc.createElement('input');
  numberField.type = 'number';
  numberField.min = String(MIN_SENSITIVITY);
  numberField.max = String(MAX_SENSITIVITY);
  numberField.step = String(SENSITIVITY_STEP);

  let current = clampLookSettings({ sensitivity: initialValue }).sensitivity;

  function syncValues(nextVal, notify) {
    current = clampLookSettings({ sensitivity: nextVal }).sensitivity;
    const formatted = current.toFixed(2);
    slider.value = formatted;
    numberField.value = formatted;
    if (notify && typeof onChange === 'function') {
      onChange(current);
    }
  }

  syncValues(current, false);

  slider.addEventListener('input', () => {
    syncValues(Number(slider.value), true);
  });
  numberField.addEventListener('change', () => {
    syncValues(Number(numberField.value), true);
  });
  numberField.addEventListener('input', () => {
    const parsed = Number(numberField.value);
    if (Number.isFinite(parsed)) {
      syncValues(parsed, true);
    }
  });

  root.append(slider, numberField);
  return {
    root,
    slider,
    numberField,
    getValue: () => current,
    setValue: (val) => syncValues(val, false),
  };
}

/**
 * Applies raw pointer-lock mouse movement `(deltaX, deltaY)` with zero acceleration, zero
 * smoothing, and zero frame-time scaling (`V-GAME-013`, `V-UI-012`).
 * Equal cumulative deltas produce identical rotation at 30, 60, or 144 fps.
 */
export function applyMouseLookDelta(viewState, deltaX = 0, deltaY = 0, lookOpts = {}) {
  const cfg = clampLookSettings(lookOpts);
  const dx = Number.isFinite(deltaX) ? deltaX : 0;
  const dy = Number.isFinite(deltaY) ? deltaY : 0;
  const aimScale = lookOpts.isAiming ? cfg.adsMultiplier : 1;
  const stepRad = cfg.radPerCount * cfg.sensitivity * aimScale;

  const pitchSign = cfg.invertY ? 1 : -1;
  viewState.yaw = (viewState.yaw ?? 0) - dx * stepRad;
  viewState.pitch = clamp(
    (viewState.pitch ?? 0) + pitchSign * dy * stepRad,
    -cfg.pitchLimitRad,
    cfg.pitchLimitRad,
  );
  return viewState;
}

/**
 * Applies right-stick gamepad look with radial dead zone (`0`–`30%`) and power response curve
 * (`V-GAME-013`, `V-UI-015`).
 */
export function applyGamepadLook(
  viewState,
  stickX = 0,
  stickY = 0,
  dtSeconds = 0,
  gamepadOpts = {},
) {
  if (!Number.isFinite(dtSeconds) || dtSeconds <= 0) return viewState;

  const deadZone =
    typeof gamepadOpts.deadZone === 'number' && Number.isFinite(gamepadOpts.deadZone)
      ? clamp(gamepadOpts.deadZone, 0, MAX_GAMEPAD_DEADZONE)
      : 0.1;
  const exponent =
    typeof gamepadOpts.exponent === 'number' && Number.isFinite(gamepadOpts.exponent)
      ? clamp(gamepadOpts.exponent, 1.0, 2.5)
      : 1.6;
  const yawSpeedRadPerSec =
    typeof gamepadOpts.yawSpeedRadPerSec === 'number' && gamepadOpts.yawSpeedRadPerSec > 0
      ? gamepadOpts.yawSpeedRadPerSec
      : 3.2;
  const pitchSpeedRadPerSec =
    typeof gamepadOpts.pitchSpeedRadPerSec === 'number' && gamepadOpts.pitchSpeedRadPerSec > 0
      ? gamepadOpts.pitchSpeedRadPerSec
      : 2.2;

  const cfg = clampLookSettings(gamepadOpts);
  const mag = Math.hypot(stickX, stickY);
  if (mag <= deadZone) return viewState;

  const normalizedMag = clamp((mag - deadZone) / Math.max(1e-6, 1 - deadZone), 0, 1);
  const curvedMag = normalizedMag ** exponent;
  const dirX = stickX / mag;
  const dirY = stickY / mag;

  const aimScale = gamepadOpts.isAiming ? cfg.adsMultiplier : 1;
  const sensScale = cfg.sensitivity * aimScale;
  const pitchSign = cfg.invertY ? 1 : -1;

  viewState.yaw =
    (viewState.yaw ?? 0) - dirX * curvedMag * yawSpeedRadPerSec * sensScale * dtSeconds;
  viewState.pitch = clamp(
    (viewState.pitch ?? 0) +
      pitchSign * dirY * curvedMag * pitchSpeedRadPerSec * sensScale * dtSeconds,
    -cfg.pitchLimitRad,
    cfg.pitchLimitRad,
  );
  return viewState;
}

// ---------------------------------------------------------------------------
// 2. Constant horizontal FOV camera & fixed viewmodel projection (`V-UI-013`)
// ---------------------------------------------------------------------------

function buildPerspectiveMatrix(vFovRad, aspect, near, far) {
  const f = 1.0 / Math.tan(vFovRad * 0.5);
  const nf = 1.0 / (near - far);
  const out = new Float64Array(16);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = (far + near) * nf;
  out[11] = -1;
  out[14] = 2 * far * near * nf;
  return out;
}

/**
 * Recovers horizontal FOV in degrees from a column-major perspective projection matrix.
 */
export function extractHorizontalFovDeg(projectionMatrix) {
  const m00 = projectionMatrix?.[0] ?? 1;
  return 2 * Math.atan(1 / m00) * RAD_TO_DEG;
}

/**
 * Computes aspect-invariant horizontal-FOV world projection (`60°`–`110°`, default `80°`) and
 * fixed-FOV viewmodel projection so weapons never stretch across window sizes or world FOV settings
 * (`V-UI-013`).
 */
export function computeCameraProjectionForHorizontalFov(
  hFovDeg = DEFAULT_HFOV_DEG,
  width = 1920,
  height = 1080,
  near = 0.1,
  far = 4_000,
) {
  const clampedHFovDeg =
    typeof hFovDeg === 'number' && Number.isFinite(hFovDeg)
      ? clamp(hFovDeg, MIN_HFOV_DEG, MAX_HFOV_DEG)
      : DEFAULT_HFOV_DEG;
  const aspect =
    typeof width === 'number' && typeof height === 'number' && width > 0 && height > 0
      ? width / height
      : 16 / 9;

  const hFovRad = clampedHFovDeg * DEG_TO_RAD;
  const vFovRad = 2 * Math.atan(Math.tan(hFovRad * 0.5) / aspect);
  const vFovDeg = vFovRad * RAD_TO_DEG;
  const projectionMatrix = buildPerspectiveMatrix(vFovRad, aspect, near, far);

  // Viewmodel keeps its own fixed horizontal FOV (`VIEWMODEL_FOV_DEG`) independent of `hFovDeg`
  const vmHFovRad = VIEWMODEL_FOV_DEG * DEG_TO_RAD;
  const vmVFovRad = 2 * Math.atan(Math.tan(vmHFovRad * 0.5) / aspect);
  const vmVFovDeg = vmVFovRad * RAD_TO_DEG;
  const viewmodelProjectionMatrix = buildPerspectiveMatrix(vmVFovRad, aspect, 0.02, 10);

  return {
    hFovDeg: clampedHFovDeg,
    vFovDeg,
    aspect,
    measuredHFovDeg: extractHorizontalFovDeg(projectionMatrix),
    projectionMatrix,
    viewmodelHFovDeg: VIEWMODEL_FOV_DEG,
    viewmodelVFovDeg: vmVFovDeg,
    viewmodelProjectionMatrix,
  };
}

// ---------------------------------------------------------------------------
// 3. Conflict-swap Controls screen & live on-screen prompt synchronizer (`V-UI-014`)
// ---------------------------------------------------------------------------

export const V_UI_014_ACTIONS = Object.freeze([
  'move_forward',
  'move_back',
  'move_left',
  'move_right',
  'sprint',
  'crouch',
  'jump',
  'fire',
  'aim',
  'reload',
  'interact',
  'weapon_slot_1',
  'weapon_slot_2',
  'weapon_slot_3',
  'weapon_slot_4',
  'weapon_slot_5',
  'melee',
  'grenade',
  'map',
  'fast_travel',
  'scoreboard',
  'chat',
  'quick_chat',
  'fly_mode',
  'pause',
]);

export const ACTION_LABELS = Object.freeze({
  move_forward: 'Move forward',
  move_back: 'Move backward',
  move_left: 'Strafe left',
  move_right: 'Strafe right',
  sprint: 'Sprint',
  crouch: 'Crouch',
  jump: 'Jump',
  fire: 'Fire',
  aim: 'Aim down sights',
  reload: 'Reload',
  interact: 'Interact',
  weapon_slot_1: 'Primary weapon',
  weapon_slot_2: 'Sidearm',
  weapon_slot_3: 'Melee slot',
  weapon_slot_4: 'Tactical slot',
  weapon_slot_5: 'Special slot',
  melee: 'Quick melee',
  grenade: 'Throw grenade',
  map: 'Map',
  fast_travel: 'Fast travel',
  scoreboard: 'Scoreboard',
  chat: 'Chat',
  quick_chat: 'Quick chat',
  fly_mode: 'Fly mode',
  pause: 'Pause',
});

export const DEFAULT_V_UI_014_BINDINGS = Object.freeze({
  move_forward: 'KeyW',
  move_back: 'KeyS',
  move_left: 'KeyA',
  move_right: 'KeyD',
  sprint: 'ShiftLeft',
  crouch: 'KeyC',
  jump: 'Space',
  fire: 'Mouse0',
  aim: 'Mouse2',
  reload: 'KeyR',
  interact: 'KeyE',
  weapon_slot_1: 'Digit1',
  weapon_slot_2: 'Digit2',
  weapon_slot_3: 'Digit3',
  weapon_slot_4: 'Digit4',
  weapon_slot_5: 'Digit5',
  melee: 'KeyV',
  grenade: 'KeyG',
  map: 'KeyM',
  fast_travel: 'KeyT',
  scoreboard: 'Tab',
  chat: 'Enter',
  quick_chat: 'KeyZ',
  fly_mode: 'KeyY',
  pause: 'Escape',
});

const SPECIAL_GLYPHS = Object.freeze({
  Mouse0: 'LMB',
  Mouse1: 'MMB',
  Mouse2: 'RMB',
  Mouse3: 'MB4',
  Mouse4: 'MB5',
  ShiftLeft: 'Shift',
  ShiftRight: 'RShift',
  ControlLeft: 'Ctrl',
  ControlRight: 'RCtrl',
  AltLeft: 'Alt',
  AltRight: 'RAlt',
  Space: 'Space',
  Escape: 'Esc',
  Enter: 'Enter',
  Tab: 'Tab',
  Backquote: '`',
});

/**
 * Formats a DOM `KeyboardEvent.code` / mouse code into a concise HUD prompt glyph.
 */
export function formatInputGlyph(inputCode) {
  if (typeof inputCode !== 'string' || inputCode.length === 0) return '?';
  if (Object.hasOwn(SPECIAL_GLYPHS, inputCode)) return SPECIAL_GLYPHS[inputCode];
  if (inputCode.startsWith('Key') && inputCode.length === 4) return inputCode.slice(3);
  if (inputCode.startsWith('Digit') && inputCode.length === 6) return inputCode.slice(5);
  return inputCode;
}

/**
 * Creates a conflict-detecting key remapping controller that synchronizes both the Controls
 * screen and every registered on-screen HUD prompt (`V-UI-014`).
 */
export function createKeyRemapController(
  doc = typeof document !== 'undefined' ? document : createMinimalLookDomDocument(),
  initialBindings = {},
) {
  const bindings = { ...DEFAULT_V_UI_014_BINDINGS };
  for (const action of V_UI_014_ACTIONS) {
    const custom = initialBindings?.[action];
    if (typeof custom === 'string' && custom.length > 0) {
      bindings[action] = custom;
    }
  }

  let pendingConflict = null;
  const boundPrompts = new Set(); // { element, action, labelTemplate }
  const screenContainers = new Set();

  function formatPromptText(glyph, code, template) {
    if (typeof template === 'function') {
      return template(glyph, code);
    }
    const str = String(template ?? '[{key}]');
    if (str.includes('{key}')) {
      return str.replaceAll('{key}', glyph);
    }
    return `[${glyph}] ${str}`;
  }

  function syncPromptEntry(entry) {
    const code = bindings[entry.action];
    const glyph = formatInputGlyph(code);
    entry.element.textContent = formatPromptText(glyph, code, entry.labelTemplate);
    entry.element.setAttribute?.('data-bound-key', code);
    entry.element.setAttribute?.('data-bound-glyph', glyph);
  }

  function syncAll() {
    for (const entry of boundPrompts) {
      syncPromptEntry(entry);
    }
    for (const screen of screenContainers) {
      renderControlsScreen(screen);
    }
  }

  function assertKnownAction(action) {
    if (!V_UI_014_ACTIONS.includes(action)) {
      throw new RangeError(`Unknown control action: ${String(action)}`);
    }
  }

  function attemptBind(action, inputCode) {
    assertKnownAction(action);
    if (typeof inputCode !== 'string' || inputCode.trim().length === 0) {
      throw new RangeError('Input code must be a non-empty string');
    }
    const code = inputCode.trim();
    if (bindings[action] === code) {
      pendingConflict = null;
      syncAll();
      return { status: 'unchanged', action, inputCode: code };
    }

    for (const otherAction of V_UI_014_ACTIONS) {
      if (otherAction !== action && bindings[otherAction] === code) {
        pendingConflict = {
          action,
          otherAction,
          inputCode: code,
        };
        syncAll();
        return {
          status: 'conflict',
          action,
          otherAction,
          inputCode: code,
          message: `${formatInputGlyph(code)} is already bound to ${ACTION_LABELS[otherAction]}. Swap bindings?`,
        };
      }
    }

    bindings[action] = code;
    pendingConflict = null;
    syncAll();
    return { status: 'bound', action, inputCode: code };
  }

  function confirmConflictSwap() {
    if (!pendingConflict) {
      return { status: 'none' };
    }
    const { action, otherAction, inputCode } = pendingConflict;
    const previousCode = bindings[action];
    bindings[action] = inputCode;
    bindings[otherAction] = previousCode;
    pendingConflict = null;
    syncAll();
    return {
      status: 'swapped',
      action,
      otherAction,
      inputCode,
      swappedCode: previousCode,
    };
  }

  function cancelConflict() {
    pendingConflict = null;
    syncAll();
    return { status: 'cancelled' };
  }

  function resetToDefaults() {
    Object.assign(bindings, DEFAULT_V_UI_014_BINDINGS);
    pendingConflict = null;
    syncAll();
    return { ...bindings };
  }

  function bindPromptElement(element, action, labelTemplate = '[{key}]') {
    assertKnownAction(action);
    const entry = { element, action, labelTemplate };
    boundPrompts.add(entry);
    syncPromptEntry(entry);
    return () => boundPrompts.delete(entry);
  }

  function renderControlsScreen(container) {
    screenContainers.add(container);

    const banner = doc.createElement('div');
    banner.className = 'ft-controls-conflict';
    banner.setAttribute('data-conflict-banner', '');
    if (pendingConflict) {
      banner.hidden = false;
      const msg = doc.createElement('span');
      msg.setAttribute('data-conflict-message', '');
      msg.textContent = `${formatInputGlyph(pendingConflict.inputCode)} is already used by ${ACTION_LABELS[pendingConflict.otherAction]}.`;

      const swapBtn = doc.createElement('button');
      swapBtn.type = 'button';
      swapBtn.setAttribute('data-conflict-swap', '');
      swapBtn.textContent = 'Swap';
      swapBtn.addEventListener('click', () => confirmConflictSwap());

      const cancelBtn = doc.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.setAttribute('data-conflict-cancel', '');
      cancelBtn.textContent = 'Cancel';
      cancelBtn.addEventListener('click', () => cancelConflict());

      banner.append(msg, swapBtn, cancelBtn);
    } else {
      banner.hidden = true;
    }

    const list = doc.createElement('div');
    list.className = 'ft-controls-list';
    for (const action of V_UI_014_ACTIONS) {
      const row = doc.createElement('div');
      row.className = 'ft-controls-row';
      row.setAttribute('data-control-action', action);

      const label = doc.createElement('span');
      label.className = 'ft-controls-label';
      label.textContent = ACTION_LABELS[action];

      const keyBtn = doc.createElement('button');
      keyBtn.type = 'button';
      keyBtn.className = 'ft-controls-key';
      keyBtn.setAttribute('data-control-key', action);
      keyBtn.setAttribute('data-key-code', bindings[action]);
      keyBtn.textContent = formatInputGlyph(bindings[action]);

      row.append(label, keyBtn);
      list.append(row);
    }

    const resetBtn = doc.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'ft-controls-reset';
    resetBtn.setAttribute('data-controls-reset', '');
    resetBtn.textContent = 'Reset to defaults';
    resetBtn.addEventListener('click', () => resetToDefaults());

    if (typeof container.replaceChildren === 'function') {
      container.replaceChildren(banner, list, resetBtn);
    } else {
      container.textContent = '';
      container.append(banner, list, resetBtn);
    }

    return container;
  }

  return {
    getBindings: () => ({ ...bindings }),
    getBinding: (action) => {
      assertKnownAction(action);
      return bindings[action];
    },
    getGlyph: (action) => {
      assertKnownAction(action);
      return formatInputGlyph(bindings[action]);
    },
    getPendingConflict: () => (pendingConflict ? { ...pendingConflict } : null),
    attemptBind,
    confirmConflictSwap,
    cancelConflict,
    resetToDefaults,
    bindPromptElement,
    renderControlsScreen,
  };
}
