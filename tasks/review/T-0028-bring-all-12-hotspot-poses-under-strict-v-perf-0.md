---
id: T-0028
title: Bring all 12 hotspot poses under strict V-PERF-024 Medium caps
priority: P0
size: S
vision: [V-PERF-024]
needs_gpu: true
touches: [packages/saltline/src/campus/vegetation.js, packages/saltline/src/campus/hotspots/slayter.js, packages/saltline/src/campus/hotspots/bechtel.js, tools/pose-budget.mjs, tools/pose-budget-baseline.json, tools/pose-budget.test.ts]
depends: []
owner: ft-worker-1
claimed_at: 2026-12-07T08:13:11Z
heartbeat: 2026-12-07T08:42:57Z
attempts: 0
branch: task/T-0028-strict-v-perf-024-medium-caps
sha: b79490bb3edb6feb8df9b39188de5e20f684ac83
created_by: ft-planner
created_at: 2026-12-07T08:06:40Z
---

# T-0028 · Bring all 12 hotspot poses under strict V-PERF-024 Medium caps

## Why

Closes the remaining 2 pose overages found by `T-0005` (`tools/pose-budget.mjs`) so all 12/12 campus hotspot poses satisfy strict `V-PERF-024` Medium draw-call and triangle budgets (`mainDraws <= 800`, `shadowDraws <= 250`, `triangles <= 3,000,000`, `maxLayerTriangles <= 500,000`) and enforces `--strict-v-perf-024` in CI (`tools/pose-budget.test.ts`).

## Current numbers (from `tools/pose-budget-baseline.json`)

10 of 12 poses already pass all four `V-PERF-024` Medium caps. Only 2 poses slightly exceed caps:
- **`slayter`**: `mainDraws = 807` (`7` over `800`), `maxLayerTriangles = 575,437` (`trees` layer, `75,437` over `500,000`).
- **`bechtel`**: `shadowDraws = 252` (`2` over `250`, `mainDraws = 792`).

## What to build

In `packages/saltline/src/campus/vegetation.js`, `packages/saltline/src/campus/hotspots/slayter.js`, `packages/saltline/src/campus/hotspots/bechtel.js`, `tools/pose-budget.mjs`, `tools/pose-budget-baseline.json`, and `tools/pose-budget.test.ts`:

1. **Trim `trees` single-layer triangles at Medium tier (`<= 500,000` at `slayter` and all 12 poses)**:
   - Inspect `packages/saltline/src/campus/vegetation.js` (Medium-tier distant canopy LOD / billboard / octree chunk culling or canopy subdivision beyond mid-range) so `trees` visible triangles at `slayter` drop below `500,000` (e.g. `<= 485,000`) without visibly stripping foreground trees or altering any physics tree trunk colliders!

2. **Trim `slayter` main draws (`807 -> <= 785`) and `bechtel` shadow/main draws (`shadowDraws 252 -> <= 240`, `mainDraws 792 -> <= 785`)**:
   - Merge static same-material detail meshes or disable `castShadow` on small sub-metre interior/trim details in `slayter.js` and `bechtel.js` (visual meshes only — do NOT alter any collision boxes/prisms!).

3. **Refresh `tools/pose-budget-baseline.json` and enforce strict `V-PERF-024` in `tools/pose-budget.test.ts`**:
   - Run `node tools/pose-budget.mjs --update-baseline` after trimming so the baseline locks in the lower draw-call and triangle counts.
   - Add / enable a strict `V-PERF-024` assertion in `tools/pose-budget.test.ts` (and `--strict-v-perf-024` exit-0 check) confirming all 12 poses satisfy `mainDraws <= 800`, `shadowDraws <= 250`, `triangles <= 3_000_000`, and `maxLayerTriangles <= 500,000`.

4. **Strict rules**:
   - **Zero collider changes**: `node tools/net/collision-bake-node.mjs --check` MUST pass against the committed `collision.bin.gz` (`a8e9df6b…`).
   - **Zero Chrome on `data.cs.purdue.edu`**: run pure-Node checks only (`node tools/pose-budget.mjs`, `node tools/cpu-check.mjs`, `vitest`).
   - Stay strictly within `touches`; do NOT touch any files listed in `.swarm/DECISIONS.md`.

## Verification

- `MALLOC_ARENA_MAX=2 UV_THREADPOOL_SIZE=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560" nice -n 10 node tools/pose-budget.mjs --strict-v-perf-024` -> exits `0` across all 12 poses!
- `MALLOC_ARENA_MAX=2 UV_THREADPOOL_SIZE=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560" nice -n 10 pnpm exec vitest run --maxWorkers=1 tools/pose-budget.test.ts` -> PASS.
- `MALLOC_ARENA_MAX=2 UV_THREADPOOL_SIZE=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560" nice -n 10 node tools/net/collision-bake-node.mjs --check` -> PASS (colliders unchanged).
- `MALLOC_ARENA_MAX=2 UV_THREADPOOL_SIZE=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560" nice -n 10 pnpm --filter @folktown/saltline build && MALLOC_ARENA_MAX=2 UV_THREADPOOL_SIZE=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560" nice -n 10 node tools/cpu-check.mjs` -> `28/28` PASS.

## Notes / handoff
- 2026-12-07T08:13:11Z ft-worker-1: claimed
- 2026-12-07T08:47:50Z ft-worker-1: All 12/12 hotspot poses now pass strict V-PERF-024 Medium caps (mainDraws <= 800, shadowDraws <= 250, triangles <= 3,000,000, maxLayerTriangles <= 500,000): slayter mainDraws 807 -> 781, shadowDraws 65 -> 62, trees layer 575,437 -> 267,074 (maxLayerTriangles 486,000 grass); bechtel mainDraws 792 -> 772, shadowDraws 252 -> 223. Enforced --strict-v-perf-024 and hotspotsFailed===[] in tools/pose-budget.test.ts (4/4 PASS); collision-bake-node.mjs --check PASS (sha256 a8e9df6b... unchanged); saltline build + cpu-check 28/28 PASS.
- 2026-12-07T08:47:52Z ft-worker-1: ready for merge: task/T-0028-strict-v-perf-024-medium-caps @ b79490bb3edb6feb8df9b39188de5e20f684ac83
