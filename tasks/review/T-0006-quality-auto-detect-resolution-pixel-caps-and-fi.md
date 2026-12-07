---
id: T-0006
title: Quality auto-detect, resolution pixel caps and fixed light-pool tests
priority: P0
size: S
vision: [V-PERF-001, V-PERF-021, V-PERF-023]
needs_gpu: true
touches: [packages/saltline/src/game/render.js, packages/saltline/src/game/render-quality.test.ts, packages/saltline/src/campus/hifi/lights.test.ts]
depends: []
owner: ft-worker-1
claimed_at: 2026-12-07T07:50:00Z
heartbeat: 2026-12-07T07:50:00Z
attempts: 0
branch: task/T-0006-quality-auto-detect-pixel-caps-light-pool
sha: b9688584757da849c37c93e47087e28238c49ac5
created_by: ft-planner
created_at: 2026-12-07T05:20:34Z
---

# T-0006 · Quality auto-detect, resolution pixel caps and fixed light-pool tests

## What to build

Implement and test the rendering quality auto-detect, pixel-budget caps, dynamic render-scale floor, deferred shader-safe quality changes, and fixed interior light pool required by `V-PERF-001`, `V-PERF-021`, and `V-PERF-023`:

1. **Resolution pixel caps & `0.6–1.0` dynamic scale clamp (`V-PERF-023`, `packages/saltline/src/game/render.js`)**:
   - Export pure, testable helpers in `packages/saltline/src/game/render.js` (keeping existing runtime wiring intact) for:
     - `QUALITY_PIXEL_CAPS = { low: 1_000_000, medium: 1_500_000, high: 2_300_000, ultra: 3_700_000 }`
     - `clampRenderScale(scale)` clamping dynamic render scale to `[0.6, 1.0]` — note that `render.js` currently clamps minimum dynamic scale at `0.8` around line 1487; update the dynamic scale floor to `0.6` so it matches `V-PERF-023` ("A dynamic render scale between 0.6 and 1.0 adjusts within the tier to hold the frame target. The game never renders at a scale below 0.6"), stepping down a quality tier and emitting `quality:auto` only once `0.6` cannot hold the floor!
     - `computeRenderBufferSize(cssWidth, cssHeight, dpr, tierName, dynScale)` enforcing both `[0.6, 1.0]` scale and the tier's pixel cap.
2. **Baseline M1 quality auto-detect (`V-PERF-001`, `packages/saltline/src/game/render.js`)**:
   - Export `detectDefaultQuality({ rendererString, width, height, deviceMemory })` (and wire first-visit quality selection when no explicit `?q=` or saved user tier is set) so an Apple M1 GPU string (e.g. `"ANGLE (Apple, Apple M1, OpenGL 4.1)"` or `"Apple M1"`) at `1440×900` picks `'medium'`.
3. **Zero mid-play shader recompile on quality change (`V-PERF-021`)**:
   - In `render.js`, if `setQuality` is called during active play (not paused/menu/respawn) with a change that alters shader-defining flags (`msaa`, `shadow`, `ao`, `volSteps`), queue it as a pending tier change and apply it on the next `player:respawn` / `menu:open` / `match:start` event (with an immediate option when already on title/pause menu).
4. **Unit tests (`packages/saltline/src/game/render-quality.test.ts` and `packages/saltline/src/campus/hifi/lights.test.ts`)**:
   - Test `detectDefaultQuality` with spoofed Apple M1 renderer string + `1440×900` → `'medium'` (`V-PERF-001`).
   - Test all four tier pixel caps (`1.0M`, `1.5M`, `2.3M`, `3.7M`), the `[0.6, 1.0]` dynamic scale clamp, and auto step-down `ultra → high → medium → low` emitting `quality:auto` (`V-PERF-023`, `V-PERF-010`).
   - Test `createLightPool` / `pickLights` in `packages/saltline/src/campus/hifi/lights.js` with `0`, `3`, `8`, and `32` active lights: verify the scene's visible `PointLight` count stays fixed at `POOL` (`8`) and module descriptor lights stay `visible === false` (`V-PERF-021`).

## Read first

- `docs/final-vision.md` §2.1, §2.4, §2.5 (`V-PERF-001`, `V-PERF-010`, `V-PERF-021`, `V-PERF-023`)
- `packages/saltline/src/game/render.js` (lines 1460–1755) and `packages/saltline/src/game/common.js` (`jr` quality presets)
- `packages/saltline/src/campus/hifi/lights.js`

## Acceptance

- [cpu] `render-quality.test.ts` confirms `detectDefaultQuality` picks `medium` for spoofed Apple M1 + `1440×900` (`V-PERF-001`).
- [cpu] `render-quality.test.ts` confirms the four pixel caps (`1.0M`, `1.5M`, `2.3M`, `3.7M`), the `0.6–1.0` dynamic scale clamp, and deferred mid-play shader-changing tier switches (`V-PERF-023`, `V-PERF-021`).
- [cpu] `lights.test.ts` confirms `lights.js` keeps a fixed visible light count regardless of active light descriptors (`V-PERF-021`).
- [gpu] On a GPU verifier machine, F3 at each quality tier shows drawing-buffer pixels within its cap (`V-PERF-023`).
- [cpu] `pnpm test`, `pnpm -r typecheck`, and `pnpm verify:cpu` pass.

## Out of scope

- Changing shadow-map shader math or building hotspot modules.

## Notes / handoff
- 2026-12-07T05:36:46Z ft-planner: Verifier report (2026-12-07-atharv-m5pro.md) pinpointed V-PERF-001: first-visit shooter tier comes from UM() in packages/saltline/src/game/common.js (called from boot.js:72), which currently picks High for any Apple GPU, while ?walk=1 defaults to Ultra. Update UM() in common.js too (note packages/saltline/src/game/common.js on the task; no other task touches it) so Apple M1 at 1440x900 defaults to Medium.
- 2026-12-07T07:50:00Z ft-worker-1: claimed
- 2026-12-07T08:04:04Z ft-worker-1: Implemented detectDefaultQuality (exported from render.js & wired into UM() in common.js per ft-planner note so Apple M1 / 1440x900 picks medium on first visit, V-PERF-001), QUALITY_PIXEL_CAPS (1.0M/1.5M/2.3M/3.7M), clampRenderScale ([0.6, 1.0]), computeRenderBufferSize, stepAutoQuality (ultra->high->medium->low + quality:auto, V-PERF-010/V-PERF-023), and createQualityGate deferring shader-defining tier changes during active play until respawn/menu/match:start (V-PERF-021). Added unit tests in render-quality.test.ts (4/4) and lights.test.ts (2/2). Touches include packages/saltline/src/game/common.js per planner note. Verified biome check, pnpm -r typecheck, vitest, saltline build, and cpu-check (28/28).
- 2026-12-07T08:04:06Z ft-worker-1: ready for merge: task/T-0006-quality-auto-detect-pixel-caps-light-pool @ b9688584757da849c37c93e47087e28238c49ac5
- 2026-12-07T08:11:00Z ft-integrator: verified on local integrate @ a630fa64 (biome, typecheck, render-quality + lights tests, saltline build, compliance-scan, cpu-check 28/28 ok); staged for Swarm batch 3 push to dev (>= 04:58:00 EST per 2h deploy budget)
