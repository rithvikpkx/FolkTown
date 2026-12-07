---
id: T-0047
title: Raw look input, ADS sensitivity, constant horizontal FOV and conflict-swap prompts
priority: P0
size: M
vision: [V-GAME-013, V-UI-012, V-UI-014]
needs_gpu: false
touches: [packages/saltline/src/ui/look-and-prompts.js, packages/saltline/src/ui/look-and-prompts.test.ts]
depends: []
owner: ft-worker-1
claimed_at: 2026-12-07T13:22:19Z
heartbeat: 2026-12-07T13:22:19Z
attempts: 0
branch: task/T-0047-look-fov-and-prompts
sha: 61278fbf2f379d40582eeb33d9580b973df4c8a1
created_by: ft-planner
created_at: 2026-12-07T12:02:11Z
---

# T-0047 · Raw look input, ADS sensitivity, constant horizontal FOV and conflict-swap prompts

## What to build

Build the raw frame-rate-independent look input processor (`V-GAME-013`, `V-UI-012`), aspect-invariant horizontal FOV projection calculator (`V-UI-013` CPU math), and conflict-aware Controls screen + live on-screen prompt binder (`V-UI-014`) in `packages/saltline/src/ui/look-and-prompts.js` and `packages/saltline/src/ui/look-and-prompts.test.ts`.

**Guardrail:** Stay strictly inside `packages/saltline/src/ui/look-and-prompts.js` and `packages/saltline/src/ui/look-and-prompts.test.ts` — do **not** edit `controls.js` (`T-0031`), `settings.js` (`T-0043`), or `idcard.js` (`T-0013`).

1. **Raw pointer-lock mouse look, gamepad curve/dead-zone & ADS sensitivity (`V-GAME-013`, `V-UI-012`)**:
   - Export `requestRawPointerLock(element)` calling `element.requestPointerLock({ unadjustedMovement: true })` where supported and falling back cleanly to `element.requestPointerLock()` if `NotSupportedError` is thrown.
   - Export `clampLookSettings(opts)` enforcing `V-UI-012` ranges:
     - `sensitivity`: `0.10`–`5.00` quantized/stepped by `0.01` (with paired slider + numeric input DOM binder `createSensitivityControlDom(doc, opts)` keeping slider and numeric field in lockstep)
     - `adsMultiplier`: `0.30`–`1.50`
     - `invertY`: `boolean`
     - `pitchLimitRad`: `1.5` (`±1.5 rad` clamp per `V-GAME-013`)
   - Export `applyMouseLookDelta(viewState, deltaX, deltaY, lookOpts)` with **zero** smoothing, frame-dt scaling, or acceleration:
     - `yaw -= deltaX * radPerCount * sensitivity * (isAiming ? adsMultiplier : 1)`
     - `pitch` clamped to `[-1.5, +1.5]` rad, flipped in sign when `invertY === true`.
     - Equal total mouse delta `(dx, dy)` produces identical rotation regardless of whether it arrives in 30, 60, or 144 frame slices per second (`< 0.1%` error).
   - Export `applyGamepadLook(viewState, stickX, stickY, dtSeconds, gamepadOpts)` supporting radial dead zone (`0`–`0.30`) and response curve (`exponent` `1.0`–`2.5`).

2. **Constant horizontal FOV projection & fixed viewmodel FOV (`V-UI-013` CPU math)**:
   - Export `DEFAULT_HFOV_DEG = 80`, `MIN_HFOV_DEG = 60`, `MAX_HFOV_DEG = 110`, `VIEWMODEL_FOV_DEG = 68`, and `computeCameraProjectionForHorizontalFov(hFovDeg, width, height, near = 0.1, far = 4000)`:
     - Computes vertical FOV `vFovRad = 2 * atan(tan(hFovRad / 2) / aspect)` (holding horizontal FOV constant across `16:9`, `21:9`, `4:3`, and arbitrary window aspect ratios) and returns `{ hFovDeg, vFovDeg, aspect, projectionMatrix, viewmodelProjectionMatrix }` where `viewmodelProjectionMatrix` uses fixed `VIEWMODEL_FOV_DEG` so weapons never stretch when `hFovDeg` changes (`60°`–`110°`).

3. **Conflict-swap Controls screen & live on-screen prompt synchronization (`V-UI-014`)**:
   - Export `V_UI_014_ACTIONS` covering every action required by `V-UI-014`:
     `move_forward`, `move_back`, `move_left`, `move_right`, `sprint`, `crouch`, `jump`, `fire`, `aim`, `reload`, `interact`, `weapon_slot_1`, `weapon_slot_2`, `weapon_slot_3`, `weapon_slot_4`, `weapon_slot_5`, `melee`, `grenade`, `map`, `fast_travel`, `scoreboard`, `chat`, `quick_chat`, `fly_mode`, and `pause`.
   - Export `createKeyRemapController(doc, initialBindings?)`:
     - `attemptBind(action, inputCode)`: if `inputCode` is already bound to another action `otherAction`, returns `{ status: 'conflict', action, otherAction, inputCode }` and shows the conflict banner/dialog in the Controls screen offering **Swap** (`confirmConflictSwap()`) or **Cancel** (`cancelConflict()`). Confirming Swap exchanges the bindings between `action` and `otherAction`.
     - `resetToDefaults()`: restores the exact default binding map across all 25 actions.
     - `renderControlsScreen(container)` and `bindPromptElement(element, action, labelTemplate)`: every Controls screen row and every registered on-screen prompt (e.g. `"[E] Open door"`, `"[G] Throw grenade"`) updates synchronously whenever an action is rebound, swapped, or reset to defaults.

## Read first

- `docs/final-vision.md` §7.2 (`V-GAME-013`, lines 3156–3162) and §13.3 (`V-UI-012`, `V-UI-013`, `V-UI-014`, lines 5700–5718)

## Acceptance

- [cpu] Unit test in `packages/saltline/src/ui/look-and-prompts.test.ts` splits identical cumulative mouse deltas across `30`, `60`, and `144 fps` frame steps and confirms rotation matches within `< 0.1%`, pitch clamps at `±1.5 rad`, rotation scales strictly with `sensitivity × adsMultiplier` (`0.1–5.0` step `0.01`, ADS `0.3–1.5`), and `invertY` flips pitch (`V-GAME-013`, `V-UI-012`).
- [cpu] Unit test computes camera projection for `16:9`, `21:9`, and `4:3` windows at `90°` horizontal FOV and confirms constant `90°` horizontal FOV across all three while viewmodel projection remains invariant between `60°` and `110°` (`V-UI-013` CPU check).
- [cpu] Unit test rebinds every `V-UI-014` action, confirms both on-screen prompts and the Controls screen display the new keys, triggers a deliberate binding conflict and verifies conflict detection + Swap behavior, and confirms `"Reset to defaults"` restores every original key (`V-UI-014`).
- [cpu] `pnpm test`, `pnpm -r typecheck`, and `pnpm verify:cpu` pass.

## Out of scope

- Editing `packages/saltline/src/ui/controls.js` (`T-0031`), `packages/saltline/src/ui/settings.js` (`T-0043`), or GPU M4A1 viewmodel screenshots (`V-UI-013` `[gpu]`).

## Notes / handoff
- 2026-12-07T13:22:19Z ft-worker-1: claimed
- 2026-12-07T13:28:47Z ft-worker-1: Implemented V-GAME-013, V-UI-012, V-UI-013, and V-UI-014 in packages/saltline/src/ui/{look-and-prompts.js,look-and-prompts.test.ts}: requestRawPointerLock ({ unadjustedMovement: true } with fallback), frame-rate-independent applyMouseLookDelta (30/60/144 fps invariant, +-1.5 rad pitch clamp, sensitivity 0.10-5.00 step 0.01 + paired slider/numeric DOM, ADS 0.30-1.50, invertY), applyGamepadLook (radial dead zone <= 0.30 + power curve), computeCameraProjectionForHorizontalFov (constant hFOV across 16:9, 21:9, 4:3 + fixed viewmodel FOV), and createKeyRemapController across all 25 V-UI-014 actions with conflict detection + Swap banner, live HUD prompt sync, and Reset to defaults. Verified biome (0 issues), vitest (4/4), typecheck, saltline build, and cpu-check (28/28) @ 61278fbf2f379d40582eeb33d9580b973df4c8a1.
- 2026-12-07T13:28:49Z ft-worker-1: ready for merge: task/T-0047-look-fov-and-prompts @ 61278fbf2f379d40582eeb33d9580b973df4c8a1
