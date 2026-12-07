/**
 * Default keyboard, mouse and W3C standard-gamepad bindings, full input rebinding with conflict
 * resolution, mouse/ADS sensitivity, horizontal FOV (60–110°, default 74°), hold/toggle modes,
 * invert-Y, and localStorage + player-profile persistence (`V-GAME-039`, `V-GAME-040`).
 */

export const CONTROLS_STORAGE_KEY = 'folktown.controls';
export const CONTROLS_SCHEMA_VERSION = 1;

export const SENSITIVITY_MIN = 0.1;
export const SENSITIVITY_MAX = 10.0;
export const FOV_HORIZONTAL_MIN = 60;
export const FOV_HORIZONTAL_MAX = 110;
export const FOV_HORIZONTAL_DEFAULT = 74;

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

/** Ordered action descriptors covering every `V-GAME-039` action. */
export const ACTION_SPECS = Object.freeze([
  Object.freeze({
    id: 'move_forward',
    label: 'Move Forward',
    keys: Object.freeze(['KeyW']),
    gamepad: Object.freeze(['LS_UP']),
  }),
  Object.freeze({
    id: 'move_back',
    label: 'Move Backward',
    keys: Object.freeze(['KeyS']),
    gamepad: Object.freeze(['LS_DOWN']),
  }),
  Object.freeze({
    id: 'move_left',
    label: 'Strafe Left',
    keys: Object.freeze(['KeyA']),
    gamepad: Object.freeze(['LS_LEFT']),
  }),
  Object.freeze({
    id: 'move_right',
    label: 'Strafe Right',
    keys: Object.freeze(['KeyD']),
    gamepad: Object.freeze(['LS_RIGHT']),
  }),
  Object.freeze({
    id: 'look',
    label: 'Look',
    keys: Object.freeze(['MouseMove']),
    gamepad: Object.freeze(['RS']),
  }),
  Object.freeze({
    id: 'fire',
    label: 'Fire',
    keys: Object.freeze(['Mouse0']),
    gamepad: Object.freeze(['GP7']),
  }),
  Object.freeze({
    id: 'aim',
    label: 'Aim Down Sights',
    keys: Object.freeze(['Mouse2']),
    gamepad: Object.freeze(['GP6']),
  }),
  Object.freeze({
    id: 'sprint',
    label: 'Sprint',
    keys: Object.freeze(['ShiftLeft', 'ShiftRight']),
    gamepad: Object.freeze(['GP10']),
  }),
  Object.freeze({
    id: 'jump',
    label: 'Jump',
    keys: Object.freeze(['Space']),
    gamepad: Object.freeze(['GP0']),
  }),
  Object.freeze({
    id: 'crouch',
    label: 'Crouch',
    keys: Object.freeze(['KeyC', 'ControlLeft', 'ControlRight']),
    gamepad: Object.freeze(['GP1']),
  }),
  Object.freeze({
    id: 'reload',
    label: 'Reload',
    keys: Object.freeze(['KeyR']),
    gamepad: Object.freeze(['GP2']),
  }),
  Object.freeze({
    id: 'slot_primary',
    label: 'Primary Weapon',
    keys: Object.freeze(['Digit1']),
    gamepad: Object.freeze(['GP12']),
  }),
  Object.freeze({
    id: 'slot_sidearm',
    label: 'Sidearm',
    keys: Object.freeze(['Digit2']),
    gamepad: Object.freeze(['GP14']),
  }),
  Object.freeze({
    id: 'slot_melee',
    label: 'Hammer / Melee Slot',
    keys: Object.freeze(['Digit3']),
    gamepad: Object.freeze(['GP15']),
  }),
  Object.freeze({
    id: 'weapon_cycle_next',
    label: 'Next Weapon',
    keys: Object.freeze(['WheelDown']),
    gamepad: Object.freeze(['GP3_NEXT']),
  }),
  Object.freeze({
    id: 'weapon_cycle_prev',
    label: 'Previous Weapon',
    keys: Object.freeze(['WheelUp']),
    gamepad: Object.freeze(['GP3_PREV']),
  }),
  Object.freeze({
    id: 'quick_swap',
    label: 'Quick Swap Weapon',
    keys: Object.freeze(['KeyQ']),
    gamepad: Object.freeze(['GP3']),
  }),
  Object.freeze({
    id: 'melee',
    label: 'Quick Melee',
    keys: Object.freeze(['KeyV']),
    gamepad: Object.freeze(['GP11']),
  }),
  Object.freeze({
    id: 'throw_lethal',
    label: 'Lethal Throwable',
    keys: Object.freeze(['KeyG']),
    gamepad: Object.freeze(['GP5']),
  }),
  Object.freeze({
    id: 'throw_tactical',
    label: 'Tactical Throwable',
    keys: Object.freeze(['Digit4']),
    gamepad: Object.freeze(['GP4']),
  }),
  Object.freeze({
    id: 'interact',
    label: 'Interact',
    keys: Object.freeze(['KeyE']),
    gamepad: Object.freeze(['GP2_CONTEXT']),
  }),
  Object.freeze({
    id: 'hold_breath',
    label: 'Hold Breath',
    keys: Object.freeze(['KeyH']),
    gamepad: Object.freeze(['GP10_ADS']),
  }),
  Object.freeze({
    id: 'vehicle_toggle',
    label: 'Enter / Exit Vehicle',
    keys: Object.freeze(['KeyF']),
    gamepad: Object.freeze(['GP13_VEHICLE']),
  }),
  Object.freeze({
    id: 'weapon_skin',
    label: 'Inspect / Weapon Skin',
    keys: Object.freeze(['KeyB']),
    gamepad: Object.freeze(['GP16']),
  }),
  Object.freeze({
    id: 'scoreboard',
    label: 'Scoreboard',
    keys: Object.freeze(['Tab']),
    gamepad: Object.freeze(['GP8']),
  }),
  Object.freeze({
    id: 'map',
    label: 'Campus Map',
    keys: Object.freeze(['KeyM']),
    gamepad: Object.freeze(['GP13']),
  }),
  Object.freeze({
    id: 'fast_travel',
    label: 'Fast Travel',
    keys: Object.freeze(['KeyT']),
    gamepad: Object.freeze(['GP8_HOLD']),
  }),
  Object.freeze({
    id: 'fly',
    label: 'Fly Mode',
    keys: Object.freeze(['KeyY']),
    gamepad: Object.freeze(['GP9_CHORD']),
  }),
  Object.freeze({
    id: 'pause',
    label: 'Pause Menu',
    keys: Object.freeze(['Escape']),
    gamepad: Object.freeze(['GP9']),
  }),
]);

export const ACTION_IDS = Object.freeze(ACTION_SPECS.map((spec) => spec.id));
const ACTION_ID_SET = new Set(ACTION_IDS);

/** Default options (`V-GAME-040`). */
export const DEFAULT_CONTROL_OPTIONS = Object.freeze({
  mouseSensitivity: 1.0,
  adsSensitivity: 0.75,
  fovHorizontalDeg: FOV_HORIZONTAL_DEFAULT,
  aimMode: 'hold',
  crouchMode: 'hold',
  sprintMode: 'hold',
  invertY: false,
  gamepadDeadzone: 0.15,
});

const GAMEPAD_BUTTON_RE = /^GP(?:[0-9]|1[0-6])$/;
const MOUSE_CODE_RE = /^(?:Mouse[0-4]|WheelUp|WheelDown|MouseMove)$/;
const KEY_CODE_RE = /^[A-Za-z][A-Za-z0-9]{0,24}$/;

/** Returns fresh mutable default keyboard/mouse bindings map (`action -> string[]`). */
export function createDefaultBindings() {
  const out = {};
  for (const spec of ACTION_SPECS) {
    out[spec.id] = [...spec.keys];
  }
  return out;
}

/** Returns fresh mutable default W3C standard gamepad bindings map (`action -> string[]`). */
export function createDefaultGamepadBindings() {
  const out = {};
  for (const spec of ACTION_SPECS) {
    out[spec.id] = [...spec.gamepad];
  }
  return out;
}

/** Returns fresh mutable default control options. */
export function createDefaultOptions() {
  return { ...DEFAULT_CONTROL_OPTIONS };
}

function clampRange(value, min, max, fallback) {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function normalizeHoldToggle(value, fallback = 'hold') {
  return value === 'toggle' || value === 'hold' ? value : fallback;
}

/** Validates and clamps partial control options against `base`. */
export function sanitizeControlOptions(partial = {}, base = DEFAULT_CONTROL_OPTIONS) {
  return {
    mouseSensitivity: clampRange(
      partial.mouseSensitivity ?? base.mouseSensitivity,
      SENSITIVITY_MIN,
      SENSITIVITY_MAX,
      DEFAULT_CONTROL_OPTIONS.mouseSensitivity,
    ),
    adsSensitivity: clampRange(
      partial.adsSensitivity ?? base.adsSensitivity,
      SENSITIVITY_MIN,
      SENSITIVITY_MAX,
      DEFAULT_CONTROL_OPTIONS.adsSensitivity,
    ),
    fovHorizontalDeg: clampRange(
      partial.fovHorizontalDeg ?? base.fovHorizontalDeg,
      FOV_HORIZONTAL_MIN,
      FOV_HORIZONTAL_MAX,
      DEFAULT_CONTROL_OPTIONS.fovHorizontalDeg,
    ),
    aimMode: normalizeHoldToggle(partial.aimMode, base.aimMode),
    crouchMode: normalizeHoldToggle(partial.crouchMode, base.crouchMode),
    sprintMode: normalizeHoldToggle(partial.sprintMode, base.sprintMode),
    invertY:
      typeof partial.invertY === 'boolean'
        ? partial.invertY
        : Boolean(base.invertY ?? DEFAULT_CONTROL_OPTIONS.invertY),
    gamepadDeadzone: clampRange(
      partial.gamepadDeadzone ?? base.gamepadDeadzone,
      0.02,
      0.5,
      DEFAULT_CONTROL_OPTIONS.gamepadDeadzone,
    ),
  };
}

/** True when `code` is a valid gamepad button code (`GP0`..`GP16`). */
export function isGamepadButtonCode(code) {
  return typeof code === 'string' && GAMEPAD_BUTTON_RE.test(code);
}

/** True when `code` is a valid keyboard, mouse, wheel, or gamepad input token. */
export function isValidBindingCode(code) {
  if (typeof code !== 'string' || code.length === 0) return false;
  return isGamepadButtonCode(code) || MOUSE_CODE_RE.test(code) || KEY_CODE_RE.test(code);
}

/**
 * Converts a horizontal FOV in degrees (`60–110°`) to Three.js vertical `PerspectiveCamera.fov`
 * in degrees for `aspect` (`default 16/9`).
 */
export function horizontalToVerticalFovDeg(hFovDeg, aspect = 16 / 9) {
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 16 / 9;
  const clampedH = clampRange(
    hFovDeg,
    FOV_HORIZONTAL_MIN,
    FOV_HORIZONTAL_MAX,
    FOV_HORIZONTAL_DEFAULT,
  );
  const hRad = clampedH * DEG_TO_RAD;
  const vRad = 2 * Math.atan(Math.tan(hRad * 0.5) / safeAspect);
  return vRad * RAD_TO_DEG;
}

/**
 * Computes a Three.js `PerspectiveCamera`'s horizontal FOV in degrees from `camera.fov` and
 * `aspect` (`default camera.aspect || 16/9`).
 */
export function getCameraHorizontalFovDeg(camera, aspect = camera?.aspect || 16 / 9) {
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 16 / 9;
  const vRad = Number(camera?.fov ?? 50) * DEG_TO_RAD;
  return 2 * Math.atan(Math.tan(vRad * 0.5) * safeAspect) * RAD_TO_DEG;
}

/**
 * Applies `hFovDeg` (clamped to `60–110°`) to a Three.js `PerspectiveCamera`, updating
 * `camera.fov` (vertical degrees) and calling `camera.updateProjectionMatrix()` (`V-GAME-040`).
 */
export function applyHorizontalFovToCamera(camera, hFovDeg, aspect = camera?.aspect || 16 / 9) {
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 16 / 9;
  const vDeg = horizontalToVerticalFovDeg(hFovDeg, safeAspect);
  if (camera && typeof camera === 'object') {
    camera.aspect = safeAspect;
    camera.fov = vDeg;
    if (typeof camera.updateProjectionMatrix === 'function') {
      camera.updateProjectionMatrix();
    }
  }
  return vDeg;
}

function evalGate(gate) {
  return typeof gate === 'function' ? Boolean(gate()) : Boolean(gate);
}

function readStorage(storage, key) {
  if (!storage || typeof storage.getItem !== 'function') return null;
  try {
    const raw = storage.getItem(key);
    return typeof raw === 'string' ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeStorage(storage, key, payload) {
  if (!storage || typeof storage.setItem !== 'function') return;
  try {
    storage.setItem(key, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors in restricted tabs.
  }
}

function cloneBindingsMap(map) {
  const out = {};
  for (const id of ACTION_IDS) {
    const list = map?.[id];
    out[id] = Array.isArray(list) ? list.filter((c) => typeof c === 'string') : [];
  }
  return out;
}

const TOGGLEABLE_ACTIONS = new Set(['aim', 'crouch', 'sprint']);

function modeKeyFor(action) {
  if (action === 'aim') return 'aimMode';
  if (action === 'crouch') return 'crouchMode';
  if (action === 'sprint') return 'sprintMode';
  return null;
}

/**
 * Creates a stateful controls manager handling keyboard, mouse, wheel and W3C standard gamepad
 * dispatch, full rebinding with conflict resolution, FOV/sensitivity/toggle/invertY options, and
 * `localStorage` + profile persistence (`V-GAME-039`, `V-GAME-040`).
 */
export function createControlsManager(config = {}) {
  const storage =
    config.storage !== undefined
      ? config.storage
      : typeof globalThis.localStorage !== 'undefined'
        ? globalThis.localStorage
        : null;
  const storageKey = config.storageKey ?? CONTROLS_STORAGE_KEY;
  let camera = config.camera ?? null;
  let allowFastTravel = config.allowFastTravel ?? false;
  let allowFly = config.allowFly ?? false;
  const listeners = new Set();
  if (typeof config.onAction === 'function') {
    listeners.add(config.onAction);
  }

  let bindings = createDefaultBindings();
  let gamepadBindings = createDefaultGamepadBindings();
  let options = createDefaultOptions();

  const heldInputs = new Set();
  const prevGamepadButtons = new Array(17).fill(false);
  const activeStates = {
    move_forward: false,
    move_back: false,
    move_left: false,
    move_right: false,
    fire: false,
    aim: false,
    sprint: false,
    crouch: false,
    hold_breath: false,
    scoreboard: false,
  };

  function applyLoadedData(saved, persistAfter = false) {
    if (!saved || typeof saved !== 'object') return;
    if (saved.bindings && typeof saved.bindings === 'object') {
      const next = createDefaultBindings();
      for (const id of ACTION_IDS) {
        if (Array.isArray(saved.bindings[id])) {
          next[id] = saved.bindings[id].filter(
            (c) => isValidBindingCode(c) && !isGamepadButtonCode(c),
          );
        }
      }
      bindings = next;
    }
    if (saved.gamepadBindings && typeof saved.gamepadBindings === 'object') {
      const nextGp = createDefaultGamepadBindings();
      for (const id of ACTION_IDS) {
        if (Array.isArray(saved.gamepadBindings[id])) {
          nextGp[id] = saved.gamepadBindings[id].filter((c) => typeof c === 'string');
        }
      }
      gamepadBindings = nextGp;
    }
    if (saved.options && typeof saved.options === 'object') {
      options = sanitizeControlOptions(saved.options, options);
    }
    if (camera) {
      applyHorizontalFovToCamera(camera, options.fovHorizontalDeg);
    }
    if (persistAfter) {
      persist();
    }
  }

  function serializeState() {
    return {
      version: CONTROLS_SCHEMA_VERSION,
      bindings: cloneBindingsMap(bindings),
      gamepadBindings: cloneBindingsMap(gamepadBindings),
      options: { ...options },
    };
  }

  function persist() {
    writeStorage(storage, storageKey, serializeState());
  }

  // Hydrate from localStorage on startup and sync camera FOV
  const initialSaved = readStorage(storage, storageKey);
  if (initialSaved) {
    applyLoadedData(initialSaved, false);
  } else if (camera) {
    applyHorizontalFovToCamera(camera, options.fovHorizontalDeg);
  }

  function isActionAllowed(action) {
    if (action === 'fast_travel') return evalGate(allowFastTravel);
    if (action === 'fly') return evalGate(allowFly);
    return true;
  }

  function emit(event) {
    if (!isActionAllowed(event.action)) return false;
    for (const fn of listeners) {
      fn(event);
    }
    return true;
  }

  function actionsForKeyOrMouse(code) {
    const matched = [];
    for (const id of ACTION_IDS) {
      const list = bindings[id];
      if (Array.isArray(list) && list.includes(code)) {
        matched.push(id);
      }
    }
    return matched;
  }

  function triggerPress(action, source, code) {
    if (!isActionAllowed(action)) return false;
    const modeKey = modeKeyFor(action);
    if (modeKey !== null && options[modeKey] === 'toggle') {
      const next = !activeStates[action];
      activeStates[action] = next;
      return emit({ action, phase: 'toggle', active: next, source, code });
    }
    if (action in activeStates) {
      activeStates[action] = true;
    }
    return emit({ action, phase: 'press', active: true, source, code });
  }

  function triggerRelease(action, source, code) {
    if (!isActionAllowed(action)) return false;
    const modeKey = modeKeyFor(action);
    if (modeKey !== null && options[modeKey] === 'toggle') {
      return false;
    }
    if (action in activeStates) {
      activeStates[action] = false;
    }
    return emit({ action, phase: 'release', active: false, source, code });
  }

  function handleInputDown(code, source, repeat = false) {
    if (repeat) return false;
    heldInputs.add(code);
    const actions = actionsForKeyOrMouse(code);
    let fired = false;
    for (const action of actions) {
      if (triggerPress(action, source, code)) fired = true;
    }
    return fired;
  }

  function handleInputUp(code, source) {
    heldInputs.delete(code);
    const actions = actionsForKeyOrMouse(code);
    let fired = false;
    for (const action of actions) {
      // Keep held state if another key bound to the same action is still down
      const othersStillDown = (bindings[action] ?? []).some((k) => k !== code && heldInputs.has(k));
      if (othersStillDown) continue;
      if (triggerRelease(action, source, code)) fired = true;
    }
    return fired;
  }

  return {
    getOptions() {
      return { ...options };
    },

    getBindings() {
      return cloneBindingsMap(bindings);
    },

    getGamepadBindings() {
      return cloneBindingsMap(gamepadBindings);
    },

    getActiveStates() {
      return { ...activeStates };
    },

    onAction(listener) {
      if (typeof listener !== 'function') return () => {};
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    setCamera(nextCamera) {
      camera = nextCamera ?? null;
      if (camera) {
        applyHorizontalFovToCamera(camera, options.fovHorizontalDeg);
      }
    },

    setPermissions(perms = {}) {
      if ('allowFastTravel' in perms) allowFastTravel = perms.allowFastTravel;
      if ('allowFly' in perms) allowFly = perms.allowFly;
    },

    /**
     * Rebinds `action` to `inputCode`, releasing `action`'s old binding on that device family and
     * unbinding any conflicting action that previously held `inputCode` (`V-GAME-040`).
     */
    rebind(action, inputCode) {
      if (!ACTION_ID_SET.has(action)) {
        throw new RangeError(`Unknown control action: ${String(action)}`);
      }
      if (!isValidBindingCode(inputCode)) {
        throw new RangeError(`Invalid input binding code: ${String(inputCode)}`);
      }

      const displacedActions = [];
      if (isGamepadButtonCode(inputCode)) {
        for (const id of ACTION_IDS) {
          if (id === action) continue;
          const prev = gamepadBindings[id] ?? [];
          if (prev.includes(inputCode)) {
            gamepadBindings[id] = prev.filter((c) => c !== inputCode);
            displacedActions.push(id);
          }
        }
        gamepadBindings[action] = [inputCode];
      } else {
        for (const id of ACTION_IDS) {
          if (id === action) continue;
          const prev = bindings[id] ?? [];
          if (prev.includes(inputCode)) {
            bindings[id] = prev.filter((c) => c !== inputCode);
            displacedActions.push(id);
          }
        }
        bindings[action] = [inputCode];
      }

      persist();
      return { action, inputCode, displacedActions };
    },

    unbind(action, device = 'keyboard') {
      if (!ACTION_ID_SET.has(action)) {
        throw new RangeError(`Unknown control action: ${String(action)}`);
      }
      if (device === 'gamepad') {
        gamepadBindings[action] = [];
      } else {
        bindings[action] = [];
      }
      persist();
    },

    setOption(key, value) {
      return this.setOptions({ [key]: value });
    },

    setOptions(partial) {
      options = sanitizeControlOptions(partial, options);
      if (camera) {
        applyHorizontalFovToCamera(camera, options.fovHorizontalDeg);
      }
      persist();
      return { ...options };
    },

    resetDefaults() {
      bindings = createDefaultBindings();
      gamepadBindings = createDefaultGamepadBindings();
      options = createDefaultOptions();
      if (camera) {
        applyHorizontalFovToCamera(camera, options.fovHorizontalDeg);
      }
      persist();
    },

    toProfileSettings() {
      return serializeState();
    },

    fromProfileSettings(profileData) {
      applyLoadedData(profileData, true);
      return this.toProfileSettings();
    },

    // --- Input event dispatchers ---

    handleKeyDown(event) {
      const code = typeof event === 'string' ? event : event?.code;
      if (typeof code !== 'string') return false;
      return handleInputDown(code, 'keyboard', Boolean(event?.repeat));
    },

    handleKeyUp(event) {
      const code = typeof event === 'string' ? event : event?.code;
      if (typeof code !== 'string') return false;
      return handleInputUp(code, 'keyboard');
    },

    handleMouseDown(event) {
      const button = typeof event === 'number' ? event : Number(event?.button ?? 0);
      if (!Number.isInteger(button) || button < 0 || button > 4) return false;
      return handleInputDown(`Mouse${button}`, 'mouse', false);
    },

    handleMouseUp(event) {
      const button = typeof event === 'number' ? event : Number(event?.button ?? 0);
      if (!Number.isInteger(button) || button < 0 || button > 4) return false;
      return handleInputUp(`Mouse${button}`, 'mouse');
    },

    handleWheel(event) {
      const deltaY = typeof event === 'number' ? event : Number(event?.deltaY ?? 0);
      if (!Number.isFinite(deltaY) || deltaY === 0) return false;
      const code = deltaY > 0 ? 'WheelDown' : 'WheelUp';
      const actions = actionsForKeyOrMouse(code);
      let fired = false;
      for (const action of actions) {
        if (emit({ action, phase: 'press', active: true, source: 'wheel', code })) {
          fired = true;
        }
      }
      return fired;
    },

    handleMouseMove(event) {
      const rawDx = Number(event?.movementX ?? event?.dx ?? 0);
      const rawDy = Number(event?.movementY ?? event?.dy ?? 0);
      if ((!Number.isFinite(rawDx) || rawDx === 0) && (!Number.isFinite(rawDy) || rawDy === 0)) {
        return false;
      }
      const actions = actionsForKeyOrMouse('MouseMove');
      if (actions.length === 0) return false;
      const scale = activeStates.aim
        ? options.mouseSensitivity * options.adsSensitivity
        : options.mouseSensitivity;
      const dx = (Number.isFinite(rawDx) ? rawDx : 0) * scale;
      const dy = (Number.isFinite(rawDy) ? rawDy : 0) * scale * (options.invertY ? -1 : 1);
      let fired = false;
      for (const action of actions) {
        if (emit({ action, phase: 'move', dx, dy, source: 'mouse', code: 'MouseMove' })) {
          fired = true;
        }
      }
      return fired;
    },

    /**
     * Polls a W3C Standard Gamepad snapshot (`{ axes: [lx, ly, rx, ry], buttons: [{ pressed, value }] }`)
     * and dispatches matching movement, look and button actions (`V-GAME-039`).
     */
    pollGamepad(gamepad, context = {}) {
      if (!gamepad || typeof gamepad !== 'object') return false;
      let anyDispatched = false;
      const dz = options.gamepadDeadzone;
      const axes = Array.isArray(gamepad.axes) ? gamepad.axes : [];
      const lx = Number(axes[0] ?? 0);
      const ly = Number(axes[1] ?? 0);
      const rx = Number(axes[2] ?? 0);
      const ry = Number(axes[3] ?? 0);

      // Left stick -> move_forward / move_back / move_left / move_right
      const stickDirs = [
        ['move_forward', ly < -dz, Math.min(1, -ly)],
        ['move_back', ly > dz, Math.min(1, ly)],
        ['move_left', lx < -dz, Math.min(1, -lx)],
        ['move_right', lx > dz, Math.min(1, lx)],
      ];
      for (const [dirAction, active, magnitude] of stickDirs) {
        const prev = activeStates[dirAction];
        if (active) {
          activeStates[dirAction] = true;
          if (
            emit({
              action: dirAction,
              phase: prev ? 'hold' : 'press',
              active: true,
              value: magnitude,
              source: 'gamepad',
              code: gamepadBindings[dirAction]?.[0] ?? 'LS',
            })
          ) {
            anyDispatched = true;
          }
        } else if (prev) {
          activeStates[dirAction] = false;
          emit({
            action: dirAction,
            phase: 'release',
            active: false,
            value: 0,
            source: 'gamepad',
            code: gamepadBindings[dirAction]?.[0] ?? 'LS',
          });
        }
      }

      // Right stick -> look (respecting sensitivity, ADS sensitivity, and invertY)
      if (Math.hypot(rx, ry) > dz) {
        const scale = activeStates.aim
          ? options.mouseSensitivity * options.adsSensitivity
          : options.mouseSensitivity;
        const dx = rx * scale;
        const dy = ry * scale * (options.invertY ? -1 : 1);
        if (emit({ action: 'look', phase: 'move', dx, dy, source: 'gamepad', code: 'RS' })) {
          anyDispatched = true;
        }
      }

      // Standard W3C buttons 0..16
      const btns = Array.isArray(gamepad.buttons) ? gamepad.buttons : [];
      const isDown = (idx) => {
        const b = btns[idx];
        if (typeof b === 'boolean') return b;
        if (typeof b === 'number') return b > 0.5;
        return Boolean(b?.pressed || Number(b?.value ?? 0) > 0.5);
      };

      const maxButtons = Math.min(17, Math.max(btns.length, prevGamepadButtons.length));
      for (let idx = 0; idx < maxButtons; idx++) {
        const down = isDown(idx);
        const wasDown = Boolean(prevGamepadButtons[idx]);
        prevGamepadButtons[idx] = down;
        if (down === wasDown) continue;

        const gpCode = `GP${idx}`;
        const matched = [];
        for (const id of ACTION_IDS) {
          const gpList = gamepadBindings[id] ?? [];
          if (gpList.includes(gpCode)) {
            matched.push(id);
          }
        }

        // Standard contextual chord disambiguation on default W3C layout:
        if (down) {
          if (
            idx === 2 &&
            context.canInteract &&
            (gamepadBindings.interact ?? []).includes('GP2_CONTEXT')
          ) {
            if (triggerPress('interact', 'gamepad', 'GP2_CONTEXT')) anyDispatched = true;
            continue;
          }
          if (
            idx === 10 &&
            activeStates.aim &&
            (gamepadBindings.hold_breath ?? []).includes('GP10_ADS')
          ) {
            if (triggerPress('hold_breath', 'gamepad', 'GP10_ADS')) anyDispatched = true;
            continue;
          }
          if (
            idx === 13 &&
            context.nearVehicle &&
            (gamepadBindings.vehicle_toggle ?? []).includes('GP13_VEHICLE')
          ) {
            if (triggerPress('vehicle_toggle', 'gamepad', 'GP13_VEHICLE')) anyDispatched = true;
            continue;
          }
          if (
            idx === 3 &&
            context.cycleDirection === 'next' &&
            (gamepadBindings.weapon_cycle_next ?? []).includes('GP3_NEXT')
          ) {
            if (triggerPress('weapon_cycle_next', 'gamepad', 'GP3_NEXT')) anyDispatched = true;
            continue;
          }
          if (
            idx === 3 &&
            context.cycleDirection === 'prev' &&
            (gamepadBindings.weapon_cycle_prev ?? []).includes('GP3_PREV')
          ) {
            if (triggerPress('weapon_cycle_prev', 'gamepad', 'GP3_PREV')) anyDispatched = true;
            continue;
          }
          if (
            idx === 8 &&
            context.holdBack &&
            (gamepadBindings.fast_travel ?? []).includes('GP8_HOLD')
          ) {
            if (triggerPress('fast_travel', 'gamepad', 'GP8_HOLD')) anyDispatched = true;
            continue;
          }
          if (idx === 9 && context.chordFly && (gamepadBindings.fly ?? []).includes('GP9_CHORD')) {
            if (triggerPress('fly', 'gamepad', 'GP9_CHORD')) anyDispatched = true;
            continue;
          }
        }

        for (const action of matched) {
          if (down) {
            if (triggerPress(action, 'gamepad', gpCode)) anyDispatched = true;
          } else if (triggerRelease(action, 'gamepad', gpCode)) {
            anyDispatched = true;
          }
        }
      }

      return anyDispatched;
    },

    /** Attaches DOM window/element listeners; returns a clean `dispose()` teardown function. */
    attachDomListeners(target = globalThis.window) {
      if (!target || typeof target.addEventListener !== 'function') {
        return () => {};
      }
      const onKeyDown = (e) => this.handleKeyDown(e);
      const onKeyUp = (e) => this.handleKeyUp(e);
      const onMouseDown = (e) => this.handleMouseDown(e);
      const onMouseUp = (e) => this.handleMouseUp(e);
      const onWheel = (e) => this.handleWheel(e);
      const onMouseMove = (e) => this.handleMouseMove(e);

      target.addEventListener('keydown', onKeyDown);
      target.addEventListener('keyup', onKeyUp);
      target.addEventListener('mousedown', onMouseDown);
      target.addEventListener('mouseup', onMouseUp);
      target.addEventListener('wheel', onWheel, { passive: true });
      target.addEventListener('mousemove', onMouseMove);

      return () => {
        target.removeEventListener('keydown', onKeyDown);
        target.removeEventListener('keyup', onKeyUp);
        target.removeEventListener('mousedown', onMouseDown);
        target.removeEventListener('mouseup', onMouseUp);
        target.removeEventListener('wheel', onWheel);
        target.removeEventListener('mousemove', onMouseMove);
      };
    },
  };
}

/**
 * Builds an interactive Controls & Options DOM panel inside `container` (`V-GAME-040`).
 */
export function renderControlsOptions(container, manager, uiOptions = {}) {
  const doc = uiOptions.document ?? container?.ownerDocument ?? globalThis.document;
  if (!doc || !container) return null;

  while (container.firstChild) {
    container.removeChild(container.firstChild);
  }

  const root = doc.createElement('section');
  root.className = 'ft-controls-options';

  const opts = manager.getOptions();

  function addRangeRow(labelText, key, min, max, step, currentVal) {
    const row = doc.createElement('label');
    row.className = 'ft-controls-row';
    const title = doc.createElement('span');
    title.textContent = labelText;
    const input = doc.createElement('input');
    input.type = 'range';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(currentVal);
    input.dataset.option = key;
    const readout = doc.createElement('output');
    readout.textContent = String(currentVal);
    input.addEventListener('input', () => {
      const updated = manager.setOption(key, Number(input.value));
      readout.textContent = String(updated[key]);
    });
    row.appendChild(title);
    row.appendChild(input);
    row.appendChild(readout);
    root.appendChild(row);
  }

  addRangeRow(
    'Mouse Sensitivity',
    'mouseSensitivity',
    SENSITIVITY_MIN,
    SENSITIVITY_MAX,
    0.05,
    opts.mouseSensitivity,
  );
  addRangeRow(
    'ADS Sensitivity',
    'adsSensitivity',
    SENSITIVITY_MIN,
    SENSITIVITY_MAX,
    0.05,
    opts.adsSensitivity,
  );
  addRangeRow(
    'Horizontal FOV',
    'fovHorizontalDeg',
    FOV_HORIZONTAL_MIN,
    FOV_HORIZONTAL_MAX,
    1,
    opts.fovHorizontalDeg,
  );

  for (const [labelText, key] of [
    ['Aim Mode', 'aimMode'],
    ['Crouch Mode', 'crouchMode'],
    ['Sprint Mode', 'sprintMode'],
  ]) {
    if (!TOGGLEABLE_ACTIONS.has(key.replace('Mode', ''))) continue;
    const row = doc.createElement('label');
    row.className = 'ft-controls-row';
    const title = doc.createElement('span');
    title.textContent = labelText;
    const select = doc.createElement('select');
    select.dataset.option = key;
    for (const mode of ['hold', 'toggle']) {
      const optEl = doc.createElement('option');
      optEl.value = mode;
      optEl.textContent = mode === 'hold' ? 'Hold' : 'Toggle';
      if (opts[key] === mode) optEl.selected = true;
      select.appendChild(optEl);
    }
    select.addEventListener('change', () => {
      manager.setOption(key, select.value);
    });
    row.appendChild(title);
    row.appendChild(select);
    root.appendChild(row);
  }

  const invertRow = doc.createElement('label');
  invertRow.className = 'ft-controls-row';
  const invertTitle = doc.createElement('span');
  invertTitle.textContent = 'Invert Y Axis';
  const invertInput = doc.createElement('input');
  invertInput.type = 'checkbox';
  invertInput.checked = Boolean(opts.invertY);
  invertInput.dataset.option = 'invertY';
  invertInput.addEventListener('change', () => {
    manager.setOption('invertY', invertInput.checked);
  });
  invertRow.appendChild(invertTitle);
  invertRow.appendChild(invertInput);
  root.appendChild(invertRow);

  const bindingsWrap = doc.createElement('div');
  bindingsWrap.className = 'ft-controls-bindings';

  function refreshBindingButtons() {
    while (bindingsWrap.firstChild) {
      bindingsWrap.removeChild(bindingsWrap.firstChild);
    }
    const currentBindings = manager.getBindings();
    for (const spec of ACTION_SPECS) {
      if (spec.id === 'look') continue;
      const row = doc.createElement('div');
      row.className = 'ft-controls-bind-row';
      const labelEl = doc.createElement('span');
      labelEl.textContent = spec.label;
      const btn = doc.createElement('button');
      btn.type = 'button';
      btn.dataset.action = spec.id;
      const assigned = currentBindings[spec.id] ?? [];
      btn.textContent = assigned.length > 0 ? assigned.join(' / ') : 'Unbound';
      btn.addEventListener('click', () => {
        btn.textContent = 'Press any key…';
        const win = doc.defaultView ?? globalThis.window;
        if (!win || typeof win.addEventListener !== 'function') return;
        const cleanup = () => {
          win.removeEventListener('keydown', onCaptureKey, true);
          win.removeEventListener('mousedown', onCaptureMouse, true);
        };
        const onCaptureKey = (ev) => {
          ev.preventDefault?.();
          cleanup();
          if (ev.code) manager.rebind(spec.id, ev.code);
          refreshBindingButtons();
        };
        const onCaptureMouse = (ev) => {
          ev.preventDefault?.();
          cleanup();
          if (typeof ev.button === 'number') manager.rebind(spec.id, `Mouse${ev.button}`);
          refreshBindingButtons();
        };
        win.addEventListener('keydown', onCaptureKey, true);
        win.addEventListener('mousedown', onCaptureMouse, true);
      });
      row.appendChild(labelEl);
      row.appendChild(btn);
      bindingsWrap.appendChild(row);
    }
  }

  refreshBindingButtons();
  root.appendChild(bindingsWrap);

  const resetBtn = doc.createElement('button');
  resetBtn.type = 'button';
  resetBtn.className = 'ft-controls-reset';
  resetBtn.textContent = 'Reset to Defaults';
  resetBtn.addEventListener('click', () => {
    manager.resetDefaults();
    renderControlsOptions(container, manager, uiOptions);
  });
  root.appendChild(resetBtn);

  container.appendChild(root);
  return root;
}
