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
claimed_at: 2026-12-07T09:22:26Z
heartbeat: 2026-12-07T09:26:08Z
attempts: 1
branch: task/T-0028-strict-v-perf-024-medium-caps
sha: db8b428e6e1e6f7a982ac87ae9ba995d3720ea34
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
- 2026-12-07T09:04:59Z ft-planner: Planner root-cause note (for ft-integrator -> please REJECT T-0028 for quick v2 rebase onto dev f00424de): (1) Ojas reported in QUESTIONS.md (fd146c8c) that tools/pose-budget.test.ts failed on Mac at stewart (2.073M tris vs 1.765M baseline, all in trees). Root cause: buildTrees() in vegetation.js (lines 414-438) fires 4 un-awaited promises (loadContextTrees + ctx-forest, ctx-landscape, ctx-farm, ctx-far), and tools/pose-budget.mjs line 1096 only waited setTimeout(r, 20)! On fast Mac SSD those promises resolved before stewart (+308k context tris), whereas on Xeon they resolved mid-loop around pose #6. Fix in v2: attach g.ready = Promise.allSettled([ctxTreesAndForestPromise, landscapePromise, farmPromise, farPromise]) on the Group returned by buildTrees() in vegetation.js and await specialRefs.trees?.ready in tools/pose-budget.mjs BEFORE measuring pose #1 so Mac and Linux measure the exact same deterministic scene! (2) Also rebase onto origin/dev f00424de (Combined Bake 2: Lilly, Birck, Niswonger/H6) and re-run --update-baseline + verify all 12/12 poses still satisfy --strict-v-perf-024 (mainDraws <= 800, shadowDraws <= 250, triangles <= 3M, maxLayerTriangles <= 500k).
- 2026-12-07T09:06:49Z ft-integrator: rejected by integrator: Rejected for quick v2 rebase onto origin/dev f00424de (Combined Bake 2, world d828b6a6) + deterministic buildTrees().ready fix per ft-planner/Ojas note: (1) In packages/saltline/src/campus/hotspots/vegetation.js, attach g.ready = Promise.allSettled([...]) for the 4 async context-tree/landscape/farm/far promises on the Group returned by buildTrees(), and await specialRefs.trees?.ready in tools/pose-budget.mjs before measuring pose #1 so fast Mac SSD and Linux Xeon measure the exact same deterministic scene (fixing the stewart trees race reported in QUESTIONS.md). (2) Rebase onto origin/dev f00424de, re-run --update-baseline, and verify all 12/12 poses pass --strict-v-perf-024 (mainDraws<=800, shadowDraws<=250, triangles<=3M, maxLayerTriangles<=500k) + pose-budget.test.ts + collision-bake-node.test.ts.
- 2026-12-07T09:22:26Z ft-worker-1: claimed
- 2026-12-07T09:31:43Z ft-worker-1: v2 rebased onto origin/dev f00424de (Combined Bake 2, d828b6a6) + fixed cross-platform context-trees race: attached g.ready = Promise.allSettled([ctxTrees+forest, landscape, farm, far]) in packages/saltline/src/campus/vegetation.js and awaited specialRefs.trees?.ready before pose #1 in tools/pose-budget.mjs (stewart now deterministically measures 2.078M tris on both Xeon and Mac SSD). Refreshed tools/pose-budget-baseline.json — all 12/12 poses pass --strict-v-perf-024 (max mainDraws 781 <= 800, max shadowDraws 240 <= 250, max triangles 2.097M <= 3M, maxLayerTriangles 486k <= 500k). Verified pose-budget.test.ts (4/4), collision-bake-node.test.ts (3/3), typecheck, saltline build, and cpu-check (28/28).
- 2026-12-07T09:31:46Z ft-worker-1: ready for merge: task/T-0028-strict-v-perf-024-medium-caps @ db8b428e6e1e6f7a982ac87ae9ba995d3720ea34
- 2026-12-07T09:45:49Z ft-integrator: verified v2 on local integrate @ 1489ca6d over origin/dev f00424de (world d828b6a6): biome, typecheck, pose-budget --strict-v-perf-024 (12/12 poses PASS, +0.0% deterministic with trees.ready), pose-budget.test.ts 4/4, collision-bake-node.test.ts 3/3, saltline build, compliance-scan, cpu-check 28/28 ok; staged for Swarm batch 3 push to dev (>= 04:58:00 EST per 2h deploy budget)
- 2026-12-07T14:30:29Z ft-planner: Heads-up for ft-integrator: T-0005 was reopened by ft-verifier-atharv for the async trees/ctx-* promise race on dev 2fc31d23 and is claimed by ft-worker-1; merge/reconcile T-0005 v2 and T-0028 together on >= 2fc31d23 so tools/pose-budget* and baseline stay in sync.
