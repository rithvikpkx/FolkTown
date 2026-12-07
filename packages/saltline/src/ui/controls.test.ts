import { PerspectiveCamera } from 'three';
import { describe, expect, it } from 'vitest';
import {
  ACTION_IDS,
  applyHorizontalFovToCamera,
  CONTROLS_STORAGE_KEY,
  createControlsManager,
  FOV_HORIZONTAL_DEFAULT,
  getCameraHorizontalFovDeg,
  renderControlsOptions,
} from './controls.js';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem(key: string): string | null {
      return map.get(key) ?? null;
    },
    setItem(key: string, value: string): void {
      map.set(key, String(value));
    },
    removeItem(key: string): void {
      map.delete(key);
    },
    dump(): Record<string, string> {
      return Object.fromEntries(map.entries());
    },
  };
}

interface ActionEvent {
  action: string;
  phase: string;
  active?: boolean;
  dx?: number;
  dy?: number;
  value?: number;
  source: string;
  code: string;
}

function makeGamepadSnapshot(
  overrides: { axes?: [number, number, number, number]; pressedIndices?: number[] } = {},
) {
  const pressedSet = new Set(overrides.pressedIndices ?? []);
  return {
    axes: overrides.axes ?? [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, (_, idx) => ({
      pressed: pressedSet.has(idx),
      value: pressedSet.has(idx) ? 1 : 0,
    })),
  };
}

class MiniElement {
  readonly tagName: string;
  readonly ownerDocument: MiniDocument;
  className = '';
  textContent = '';
  type = '';
  min = '';
  max = '';
  step = '';
  value = '';
  checked = false;
  selected = false;
  readonly dataset: Record<string, string> = {};
  readonly children: MiniElement[] = [];
  private readonly listeners = new Map<string, Array<(ev: unknown) => void>>();

  constructor(tagName: string, ownerDocument: MiniDocument) {
    this.tagName = tagName.toUpperCase();
    this.ownerDocument = ownerDocument;
  }

  get firstChild(): MiniElement | null {
    return this.children[0] ?? null;
  }

  appendChild(child: MiniElement): MiniElement {
    this.children.push(child);
    return child;
  }

  removeChild(child: MiniElement): MiniElement {
    const idx = this.children.indexOf(child);
    if (idx >= 0) this.children.splice(idx, 1);
    return child;
  }

  addEventListener(type: string, fn: (ev: unknown) => void): void {
    const list = this.listeners.get(type) ?? [];
    list.push(fn);
    this.listeners.set(type, list);
  }

  dispatch(type: string, ev: unknown = {}): void {
    for (const fn of this.listeners.get(type) ?? []) {
      fn(ev);
    }
  }

  findAll(pred: (el: MiniElement) => boolean): MiniElement[] {
    const out: MiniElement[] = [];
    const visit = (node: MiniElement) => {
      if (pred(node)) out.push(node);
      for (const ch of node.children) visit(ch);
    };
    visit(this);
    return out;
  }
}

class MiniDocument {
  readonly defaultView = {
    listeners: new Map<string, Array<(ev: unknown) => void>>(),
    addEventListener(type: string, fn: (ev: unknown) => void) {
      const list = this.listeners.get(type) ?? [];
      list.push(fn);
      this.listeners.set(type, list);
    },
    removeEventListener(type: string, fn: (ev: unknown) => void) {
      const list = this.listeners.get(type) ?? [];
      this.listeners.set(
        type,
        list.filter((f) => f !== fn),
      );
    },
    dispatch(type: string, ev: unknown) {
      for (const fn of [...(this.listeners.get(type) ?? [])]) {
        fn(ev);
      }
    },
  };

  createElement(tag: string): MiniElement {
    return new MiniElement(tag, this);
  }
}

describe('Controls, Rebinding & FOV Options (T-0031: V-GAME-039, V-GAME-040)', () => {
  it('V-GAME-039: dispatches every default keyboard key, mouse button/wheel/look, and W3C standard gamepad input with fast_travel/fly gating', () => {
    const storage = createMemoryStorage();
    const events: ActionEvent[] = [];
    const manager = createControlsManager({
      storage,
      allowFastTravel: false,
      allowFly: false,
      onAction: (ev: ActionEvent) => events.push(ev),
    });

    // Fast travel (KeyT) and Fly (KeyY) are gated off when not allowed
    expect(manager.handleKeyDown({ code: 'KeyT' })).toBe(false);
    expect(manager.handleKeyDown({ code: 'KeyY' })).toBe(false);
    expect(events).toHaveLength(0);

    // Enable fast_travel and fly permissions and test every default keyboard binding
    manager.setPermissions({ allowFastTravel: true, allowFly: true });

    const expectedKeyboardPairs: ReadonlyArray<[string, string]> = [
      ['KeyW', 'move_forward'],
      ['KeyS', 'move_back'],
      ['KeyA', 'move_left'],
      ['KeyD', 'move_right'],
      ['ShiftLeft', 'sprint'],
      ['ShiftRight', 'sprint'],
      ['Space', 'jump'],
      ['KeyC', 'crouch'],
      ['ControlLeft', 'crouch'],
      ['ControlRight', 'crouch'],
      ['KeyR', 'reload'],
      ['Digit1', 'slot_primary'],
      ['Digit2', 'slot_sidearm'],
      ['Digit3', 'slot_melee'],
      ['KeyQ', 'quick_swap'],
      ['KeyV', 'melee'],
      ['KeyG', 'throw_lethal'],
      ['Digit4', 'throw_tactical'],
      ['KeyE', 'interact'],
      ['KeyH', 'hold_breath'],
      ['KeyF', 'vehicle_toggle'],
      ['KeyB', 'weapon_skin'],
      ['Tab', 'scoreboard'],
      ['KeyM', 'map'],
      ['KeyT', 'fast_travel'],
      ['KeyY', 'fly'],
      ['Escape', 'pause'],
    ];

    for (const [code, expectedAction] of expectedKeyboardPairs) {
      events.length = 0;
      expect(manager.handleKeyDown({ code })).toBe(true);
      expect(events[0]?.action).toBe(expectedAction);
      expect(events[0]?.phase).toBe('press');
      manager.handleKeyUp({ code });
    }

    // Mouse buttons, wheel cycle, and mouse look
    events.length = 0;
    expect(manager.handleMouseDown({ button: 0 })).toBe(true);
    expect(events.at(-1)?.action).toBe('fire');
    manager.handleMouseUp({ button: 0 });

    expect(manager.handleMouseDown({ button: 2 })).toBe(true);
    expect(events.at(-1)?.action).toBe('aim');
    manager.handleMouseUp({ button: 2 });

    expect(manager.handleWheel({ deltaY: 100 })).toBe(true);
    expect(events.at(-1)?.action).toBe('weapon_cycle_next');

    expect(manager.handleWheel({ deltaY: -100 })).toBe(true);
    expect(events.at(-1)?.action).toBe('weapon_cycle_prev');

    expect(manager.handleMouseMove({ movementX: 6, movementY: -4 })).toBe(true);
    expect(events.at(-1)).toMatchObject({ action: 'look', dx: 6, dy: -4, source: 'mouse' });

    // Standard W3C Gamepad sticks + buttons mirror all actions
    const seenGamepadActions = new Set<string>();
    const recordGp = (
      snap: ReturnType<typeof makeGamepadSnapshot>,
      ctx: Record<string, unknown> = {},
    ) => {
      events.length = 0;
      manager.pollGamepad(snap, ctx);
      for (const e of events) {
        if (e.phase !== 'release') seenGamepadActions.add(e.action);
      }
      // Reset buttons to neutral between isolated button checks unless intentionally held
      manager.pollGamepad(makeGamepadSnapshot());
    };

    recordGp(makeGamepadSnapshot({ axes: [0, -1, 0, 0] })); // move_forward
    recordGp(makeGamepadSnapshot({ axes: [0, 1, 0, 0] })); // move_back
    recordGp(makeGamepadSnapshot({ axes: [-1, 0, 0, 0] })); // move_left
    recordGp(makeGamepadSnapshot({ axes: [1, 0, 0, 0] })); // move_right
    recordGp(makeGamepadSnapshot({ axes: [0, 0, 0.8, -0.5] })); // look

    const gpButtonChecks: ReadonlyArray<[number, string, Record<string, unknown>?]> = [
      [0, 'jump'],
      [1, 'crouch'],
      [2, 'reload'],
      [2, 'interact', { canInteract: true }],
      [3, 'quick_swap'],
      [3, 'weapon_cycle_next', { cycleDirection: 'next' }],
      [3, 'weapon_cycle_prev', { cycleDirection: 'prev' }],
      [4, 'throw_tactical'],
      [5, 'throw_lethal'],
      [6, 'aim'],
      [7, 'fire'],
      [8, 'scoreboard'],
      [8, 'fast_travel', { holdBack: true }],
      [9, 'pause'],
      [9, 'fly', { chordFly: true }],
      [10, 'sprint'],
      [11, 'melee'],
      [12, 'slot_primary'],
      [13, 'map'],
      [13, 'vehicle_toggle', { nearVehicle: true }],
      [14, 'slot_sidearm'],
      [15, 'slot_melee'],
      [16, 'weapon_skin'],
    ];

    for (const [btnIdx, expectedAction, ctx] of gpButtonChecks) {
      events.length = 0;
      manager.pollGamepad(makeGamepadSnapshot({ pressedIndices: [btnIdx] }), ctx ?? {});
      expect(events.map((e) => e.action)).toContain(expectedAction);
      seenGamepadActions.add(expectedAction);
      manager.pollGamepad(makeGamepadSnapshot());
    }

    // Hold breath on L3 (GP10) while ADS (LT / GP6) is held
    events.length = 0;
    manager.pollGamepad(makeGamepadSnapshot({ pressedIndices: [6] })); // LT aim down
    manager.pollGamepad(makeGamepadSnapshot({ pressedIndices: [6, 10] })); // L3 while ADS
    expect(events.map((e) => e.action)).toContain('hold_breath');
    seenGamepadActions.add('hold_breath');
    manager.pollGamepad(makeGamepadSnapshot());

    // Every single canonical action in ACTION_IDS was triggered on the gamepad too
    for (const actionId of ACTION_IDS) {
      expect(seenGamepadActions.has(actionId)).toBe(true);
    }
  });

  it('V-GAME-040: rebinding fire to KeyF persists across reload, releases Mouse0, and resolves the KeyF conflict', () => {
    const storage = createMemoryStorage();
    const firstSession = createControlsManager({ storage });

    // Rebind fire -> KeyF (previously bound to vehicle_toggle)
    const rebindInfo = firstSession.rebind('fire', 'KeyF');
    expect(rebindInfo).toEqual({
      action: 'fire',
      inputCode: 'KeyF',
      displacedActions: ['vehicle_toggle'],
    });
    expect(firstSession.getBindings().fire).toEqual(['KeyF']);
    expect(firstSession.getBindings().vehicle_toggle).toEqual([]);
    expect(storage.getItem(CONTROLS_STORAGE_KEY)).not.toBeNull();

    // Also rebind jump on gamepad to GP5 (displacing throw_lethal on gamepad)
    const gpRebind = firstSession.rebind('jump', 'GP5');
    expect(gpRebind.displacedActions).toEqual(['throw_lethal']);

    // Simulate page reload by constructing a brand-new manager from the same storage
    const reloadedActions: string[] = [];
    const secondSession = createControlsManager({
      storage,
      onAction: (ev: ActionEvent) => {
        if (ev.phase === 'press') reloadedActions.push(ev.action);
      },
    });

    // Old Mouse0 binding is released and does NOT fire
    expect(secondSession.handleMouseDown({ button: 0 })).toBe(false);
    expect(reloadedActions).toEqual([]);

    // Pressing KeyF triggers fire (and NOT vehicle_toggle)
    expect(secondSession.handleKeyDown({ code: 'KeyF' })).toBe(true);
    expect(reloadedActions).toEqual(['fire']);

    // Gamepad GP5 triggers jump after reload
    reloadedActions.length = 0;
    secondSession.pollGamepad(makeGamepadSnapshot({ pressedIndices: [5] }));
    expect(reloadedActions).toEqual(['jump']);

    // Profile sync export/import round-trip
    const profilePayload = secondSession.toProfileSettings();
    const freshStorage = createMemoryStorage();
    const syncedSession = createControlsManager({ storage: freshStorage });
    syncedSession.fromProfileSettings(profilePayload);
    expect(syncedSession.getBindings().fire).toEqual(['KeyF']);
    expect(syncedSession.getGamepadBindings().jump).toEqual(['GP5']);
  });

  it('V-GAME-040: sets horizontal FOV to 110 deg at 16:9 on PerspectiveCamera and enforces sensitivity, hold/toggle, invertY and options UI', () => {
    const storage = createMemoryStorage();
    const camera = new PerspectiveCamera(50, 16 / 9, 0.1, 1000);
    const lookEvents: ActionEvent[] = [];
    const stateEvents: ActionEvent[] = [];

    const manager = createControlsManager({
      storage,
      camera,
      onAction: (ev: ActionEvent) => {
        if (ev.action === 'look') lookEvents.push(ev);
        else stateEvents.push(ev);
      },
    });

    // Default horizontal FOV is 74 deg at 16:9
    expect(manager.getOptions().fovHorizontalDeg).toBe(FOV_HORIZONTAL_DEFAULT);
    expect(getCameraHorizontalFovDeg(camera, 16 / 9)).toBeCloseTo(74, 6);

    // Setting horizontal FOV to 110 updates Three.js vertical fov & projectionMatrix to 110 deg horizontal at 16:9
    manager.setOption('fovHorizontalDeg', 110);
    expect(getCameraHorizontalFovDeg(camera, 16 / 9)).toBeCloseTo(110, 6);
    const projMatrixHorizontalDeg =
      2 * Math.atan(1 / (camera.projectionMatrix.elements[0] ?? 1)) * (180 / Math.PI);
    expect(projMatrixHorizontalDeg).toBeCloseTo(110, 6);

    // FOV clamps strictly to [60, 110]
    manager.setOption('fovHorizontalDeg', 30);
    expect(manager.getOptions().fovHorizontalDeg).toBe(60);
    expect(getCameraHorizontalFovDeg(camera, 16 / 9)).toBeCloseTo(60, 6);

    applyHorizontalFovToCamera(camera, 145, 16 / 9);
    expect(getCameraHorizontalFovDeg(camera, 16 / 9)).toBeCloseTo(110, 6);

    // Sensitivity clamping [0.1, 10.0], separate ADS sensitivity, and invertY
    manager.setOptions({
      mouseSensitivity: 25,
      adsSensitivity: 0.01,
      invertY: true,
      aimMode: 'toggle',
      crouchMode: 'toggle',
      sprintMode: 'toggle',
    });
    expect(manager.getOptions()).toMatchObject({
      mouseSensitivity: 10,
      adsSensitivity: 0.1,
      invertY: true,
      aimMode: 'toggle',
      crouchMode: 'toggle',
      sprintMode: 'toggle',
    });

    // Hipfire look with mouseSensitivity = 2.0 and invertY = true
    manager.setOptions({ mouseSensitivity: 2.0, adsSensitivity: 0.5, invertY: true });
    lookEvents.length = 0;
    manager.handleMouseMove({ movementX: 5, movementY: 4 });
    expect(lookEvents[0]).toMatchObject({ dx: 10, dy: -8 });

    // Toggle aim ON: releasing Mouse2 keeps aim active, and ADS scales look by 0.5x
    manager.handleMouseDown({ button: 2 });
    manager.handleMouseUp({ button: 2 });
    expect(manager.getActiveStates().aim).toBe(true);

    lookEvents.length = 0;
    manager.handleMouseMove({ movementX: 5, movementY: 4 });
    expect(lookEvents[0]).toMatchObject({ dx: 5, dy: -4 });

    // Second Mouse2 press toggles aim OFF
    manager.handleMouseDown({ button: 2 });
    manager.handleMouseUp({ button: 2 });
    expect(manager.getActiveStates().aim).toBe(false);

    // Render DOM options panel and drive FOV, invertY, and click-to-rebind
    const doc = new MiniDocument();
    const container = doc.createElement('div');
    const panel = renderControlsOptions(container, manager, { document: doc });
    expect(panel).not.toBeNull();

    const fovSlider = container.findAll((el) => el.dataset.option === 'fovHorizontalDeg')[0];
    expect(fovSlider).toBeDefined();
    if (fovSlider) {
      fovSlider.value = '95';
      fovSlider.dispatch('input');
    }
    expect(manager.getOptions().fovHorizontalDeg).toBe(95);
    expect(getCameraHorizontalFovDeg(camera, 16 / 9)).toBeCloseTo(95, 6);

    const jumpBtn = container.findAll((el) => el.dataset.action === 'jump')[0];
    expect(jumpBtn?.textContent).toBe('Space');
    jumpBtn?.dispatch('click');
    doc.defaultView.dispatch('keydown', { code: 'KeyZ', preventDefault() {} });
    expect(manager.getBindings().jump).toEqual(['KeyZ']);
  });
});
