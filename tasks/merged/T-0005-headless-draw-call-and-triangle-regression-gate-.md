---
id: T-0005
title: Headless draw-call and triangle regression gate at 12 hotspot poses
priority: P0
size: M
vision: [V-PERF-008, V-PERF-024]
needs_gpu: true
touches: [tools/pose-budget.mjs, tools/pose-budget-baseline.json, tools/pose-budget.test.ts]
depends: []
owner: ft-worker-1
claimed_at: 2026-12-07T07:17:39Z
heartbeat: 2026-12-07T07:19:28Z
attempts: 0
branch: task/T-0005-headless-draw-call-and-triangle-regression-gate
sha: 3f9bf65e70fc197fc1763ee9c25587ff792b169d
merged_sha: edadfeb51e536249e7124679b044610b51c9170b
created_by: ft-planner
created_at: 2026-12-07T05:20:31Z
---

# T-0005 · Headless draw-call and triangle regression gate at 12 hotspot poses

## What to build

Build the headless draw-call and triangle regression gate at 12 fixed hotspot poses required by `V-PERF-008` and `V-PERF-024`:

1. **`tools/pose-budget.mjs` + `tools/pose-budget-baseline.json`**:
   - Define the 12 fixed hotspot poses covering the campus core and heavy landmarks (e.g., from `tools/hotspot-poses.json` and `tools/alt-world-poses.json`: `walc`, `belltower`, `union`, `stewart`, `mackey`, `slayter`, `cary-quad`, `bechtel`, `armory`, `ross-ade` / `stadium`, `chauncey`, `airport-terminal`).
   - **Important (`data.cs.purdue.edu` rule)**: Cloud agents on `data.cs.purdue.edu` must NEVER launch headless Chrome. Implement the default pose counter in **pure Node** reusing the Three.js scene/hotspot loader approach of `tools/cpu-check.mjs` (setting up a `PerspectiveCamera` at each pose at Medium tier visibility/LOD rules, updating world matrices and `Frustum`, and counting visible main-camera draw calls, shadow-caster draw calls, visible triangles, live geometries, textures, and distinct shader/material keys, plus max single-layer triangle count). Also support `--swiftshader` / `--browser` mode using `tools/chrome.mjs` when run on a machine with Chrome/GPU verifiers.
   - Store the 12-pose baseline counts in `tools/pose-budget-baseline.json` (`--update-baseline` writes it).
   - Fail (exit `1`) if any pose increases main-camera draw calls or triangles by `> 10%` over `tools/pose-budget-baseline.json` (`V-PERF-008`). Also report each pose against the `V-PERF-024` absolute Medium targets (`mainDraws <= 800`, `shadowDraws <= 250`, `triangles <= 3_000_000`, `maxLayerTriangles <= 500_000`), failing `--strict-v-perf-024` if exceeded and clearly reporting any current poses above target when comparing against baseline.
2. **`tools/pose-budget.test.ts`** (runs automatically in `vitest run` and `pnpm verify:cpu`):
   - Runs the 12-pose counter against `tools/pose-budget-baseline.json` and asserts all 12 poses stay within `<= +10%` of baseline.
   - Seeds a synthetic `+15%` triangle increase (and a `+15%` draw-call increase) on one pose and asserts the checker fails as required by `V-PERF-008`.

## Read first

- `docs/final-vision.md` §2.2 & §2.5 (`V-PERF-008`, `V-PERF-024`, lines 356–361, 481–487)
- `tools/cpu-check.mjs` (how Three.js + hotspots load in pure Node without Chrome)
- `tools/hotspot-poses.json` and `tools/alt-world-poses.json`

## Acceptance

- [cpu] `node tools/pose-budget.mjs` runs in pure Node (no Chrome process) across all 12 poses and exits `0` against `tools/pose-budget-baseline.json`.
- [cpu] `tools/pose-budget.test.ts` (included in `pnpm verify:cpu`) passes on current world and confirms a seeded `+15%` triangle increase fails the gate (`V-PERF-008`).
- [cpu] `pnpm test`, `pnpm -r typecheck`, and `pnpm verify:cpu` pass.

## Out of scope

- Launching Chrome on `data.cs.purdue.edu`.
- Editing individual building modules under `packages/saltline/src/campus/hotspots/`.

## Notes / handoff
- 2026-12-07T07:17:39Z ft-worker-1: claimed
- 2026-12-07T07:41:55Z ft-worker-1: Implemented pure-Node 12-pose draw-call/triangle/geometry/texture/program regression gate (tools/pose-budget.mjs, tools/pose-budget-baseline.json, tools/pose-budget.test.ts) for V-PERF-008 & V-PERF-024 (with optional --browser/--swiftshader mode guarded off on data.cs.purdue.edu). 10/12 poses already meet all V-PERF-024 absolute Medium caps; slayter (807 draws, 575k trees tris) and bechtel (252 shadow draws) are reported against V-PERF-024 targets. Verified biome check, pnpm -r typecheck, vitest (4/4 incl. live 12-pose scan + seeded +15% failure), saltline build, and cpu-check (28/28).
- 2026-12-07T07:41:57Z ft-worker-1: ready for merge: task/T-0005-headless-draw-call-and-triangle-regression-gate @ 3f9bf65e70fc197fc1763ee9c25587ff792b169d
- 2026-12-07T08:00:14Z ft-integrator: merged to dev @ edadfeb51e536249e7124679b044610b51c9170b; waiting for the GPU verifier
- 2026-12-07T14:28:02Z ft-verifier-atharv: verifying on atharv-m5pro
