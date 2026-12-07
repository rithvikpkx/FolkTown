---
id: T-0031
title: Default keyboard/mouse/gamepad controls, rebinding and FOV options
priority: P0
size: M
vision: [V-GAME-039, V-GAME-040]
needs_gpu: false
touches: [packages/saltline/src/ui/controls.js, packages/saltline/src/ui/controls.test.ts]
depends: []
owner: ft-worker-1
claimed_at: 2026-12-07T11:36:51Z
heartbeat: 2026-12-07T11:43:07Z
attempts: 0
branch: task/T-0031-controls-rebinding-and-fov
sha: 8b8fd672c182bcde3f8427ae8ca5b44c8f1f3573
created_by: ft-planner
created_at: 2026-12-07T08:39:20Z
---

# T-0031 · Default keyboard/mouse/gamepad controls, rebinding and FOV options

## Why

Implements P0 default keyboard/mouse/gamepad action mapping, full input rebinding, sensitivity/FOV/toggle/invert-Y options, and `localStorage` + profile persistence (`V-GAME-039`, `V-GAME-040`).

## What to build

In `packages/saltline/src/ui/controls.js` and `packages/saltline/src/ui/controls.test.ts`:

1. **Default keyboard, mouse & gamepad bindings (`V-GAME-039`)**:
   - Define the canonical action table and default bindings covering every `V-GAME-039` action:
     - `move_forward` (`KeyW`), `move_back` (`KeyS`), `move_left` (`KeyA`), `move_right` (`KeyD`), `look` (`MouseMove` / right stick),
     - `fire` (`Mouse0`), `aim` (`Mouse2`), `sprint` (`ShiftLeft` / `ShiftRight`), `jump` (`Space`), `crouch` (`KeyC` and `ControlLeft` / `ControlRight`), `reload` (`KeyR`),
     - `slot_primary` (`Digit1`), `slot_sidearm` (`Digit2`), `slot_melee` (`Digit3`), `weapon_cycle_next` / `weapon_cycle_prev` (`WheelDown` / `WheelUp`), `quick_swap` (`KeyQ`),
     - `melee` (`KeyV`), `throw_lethal` (`KeyG`), `throw_tactical` (`Digit4`), `interact` (`KeyE`), `hold_breath` (`KeyH`), `vehicle_toggle` (`KeyF`), `weapon_skin` (`KeyB`),
     - `scoreboard` (`Tab`), `map` (`KeyM`), `fast_travel` (`KeyT`, gated by `allowFastTravel`), `fly` (`KeyY`, gated by `allowFly`), `pause` (`Escape`).
   - Mirror every action on a standard W3C Gamepad (`standard` mapping: left stick move, right stick look, `RT`/`B7` fire, `LT`/`B6` aim, `L3`/`B10` sprint/hold-breath, `A`/`B0` jump, `B`/`B1` crouch, `X`/`B2` reload/interact, `Y`/`B3` quick-swap/cycle, `R3`/`B11` melee, `RB`/`B5` lethal, `LB`/`B4` tactical, D-pad slots/map/skin/vehicle, `Back`/`B8` scoreboard, `Start`/`B9` pause).
   - Provide `createControlsManager({ storage, onAction, camera, allowFastTravel, allowFly })` that dispatches action events from keyboard, mouse button, wheel, and gamepad polling/snapshots, plus a clean DOM options/rebinding panel builder (`renderControlsOptions(container, manager)`) ready for pause/options UI wiring.

2. **Full rebinding, options clamping, camera horizontal FOV & persistence (`V-GAME-040`)**:
   - Allow rebinding any action to any key (`KeyboardEvent.code`), mouse button (`Mouse0`..`Mouse4`, `WheelUp`, `WheelDown`), or gamepad button (`GP0`..`GP16`):
     - Rebinding an action replaces its previous primary binding (releasing the old binding) and cleanly unbinds/resolves any conflicting action previously using the new input!
   - Options with strict range clamping:
     - `mouseSensitivity`: `0.1–10.0` (default `1.0`),
     - `adsSensitivity`: `0.1–10.0` (default `0.75`),
     - `fovHorizontalDeg`: `60–110` degrees (default `74`), with helper `applyHorizontalFovToCamera(camera, hFovDeg, aspect = camera.aspect || 16 / 9)` setting `camera.fov` (vertical degrees in Three.js `PerspectiveCamera`) via `2 * atan(tan(hFovRad / 2) / aspect)` so the resulting horizontal FOV at `16:9` equals `hFovDeg` (`110 deg` when set to `110`)!
     - `aimMode`, `crouchMode`, `sprintMode`: `'hold' | 'toggle'`,
     - `invertY`: `boolean` (default `false`).
   - Persist bindings + options under `folktown.controls` in `localStorage` (surviving page reload) and expose `toProfileSettings()` / `fromProfileSettings(data)` for server player-profile sync.

3. **Strict rules**:
   - Stay strictly within `touches` (`packages/saltline/src/ui/controls.js`, `packages/saltline/src/ui/controls.test.ts` — do NOT touch `idcard.js`, `audio.js`, or `hud.js`).

## Verification

- `MALLOC_ARENA_MAX=2 UV_THREADPOOL_SIZE=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560" nice -n 10 pnpm exec vitest run --maxWorkers=1 packages/saltline/src/ui/controls.test.ts`
  - `[cpu]` (`V-GAME-039`) Dispatches every default keyboard key, mouse button/wheel, and standard gamepad button/stick and verifies the exact matching action event fires (including `allowFastTravel` / `allowFly` gating).
  - `[cpu]` (`V-GAME-040`) Rebinds `fire` to `KeyF`, simulates a page reload from the same `storage`, presses `KeyF` -> `fire` triggers, and pressing the old `Mouse0` binding does NOT fire (and old `KeyF` conflict is cleanly released).
  - `[cpu]` (`V-GAME-040`) Sets horizontal FOV to `110` on a `PerspectiveCamera` at `16:9` (`aspect = 16/9`) and verifies the camera's computed horizontal FOV equals `110 deg` (`within 1e-6 deg`), plus sensitivity `0.1–10`, hold/toggle modes, and `invertY`.
- `pnpm -r --workspace-concurrency=1 typecheck` and `pnpm exec biome check packages/saltline/src/ui/controls.js packages/saltline/src/ui/controls.test.ts`.

## Notes / handoff
- 2026-12-07T11:36:51Z ft-worker-1: claimed
- 2026-12-07T11:45:36Z ft-worker-1: Implemented default keyboard/mouse/gamepad controls, full rebinding with conflict resolution, sensitivity/hold-toggle/invertY/FOV options, and localStorage + profile persistence in packages/saltline/src/ui/controls.js + controls.test.ts (V-GAME-039, V-GAME-040): covers all 29 canonical actions across keyboard, mouse/wheel, and W3C standard gamepad, allowFastTravel/allowFly gating, rebind releasing old binding & unbinding conflicting actions across reloads under folktown.controls, applyHorizontalFovToCamera (60-110 deg, default 74 deg, exact 110 deg horizontal at 16:9 on Three.js PerspectiveCamera), and renderControlsOptions DOM panel. Verified biome check (0 issues), vitest (3/3), pnpm -r typecheck, saltline build, and cpu-check (28/28).
- 2026-12-07T11:45:39Z ft-worker-1: ready for merge: task/T-0031-controls-rebinding-and-fov @ 8b8fd672c182bcde3f8427ae8ca5b44c8f1f3573
