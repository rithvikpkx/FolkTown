---
id: T-0032
title: Handle cross-libm box-edge boundary probes in collision-bake-node.mjs --check
priority: P0
size: S
vision: [V-NET-018]
needs_gpu: false
touches: [tools/net/collision-bake-node.mjs, tools/net/collision-bake-node.test.ts]
depends: []
owner: ft-worker-2
claimed_at: 2026-12-07T09:25:58Z
heartbeat: 2026-12-07T09:48:33Z
attempts: 0
branch: task/T-0032-cross-libm-grazing-probes
sha: 1e6b1f0e812f1486714be496956a5b4fa9f704f3
created_by: ft-planner
created_at: 2026-12-07T09:05:18Z
---

# T-0032 · Handle cross-libm box-edge boundary probes in collision-bake-node.mjs --check

## Why

On `origin/dev` `f00424de` (Ojas's Combined Bake 2, `d828b6a6`), `node tools/net/collision-bake-node.mjs --check` confirms terrain, nav, spawns, and arenas are bit-identical and all boxes agree within `2.3e-13 m` (`<= 1e-11 m` Darwin-arm64 vs glibc-x86_64 libm rounding), **except** 1 of the 20,000 ground probes (`x = 1762.5, z = 2387.5`) lands directly on a box edge that shifted by `2.3e-13 m` across libm implementations, causing `checkProbes(s1.probeInput, s1.probe, committed.raw)` to report 1 probe disagreement on Linux `x86_64` (`docs/build-status.md` line 151).

## What to build

In `tools/net/collision-bake-node.mjs` and `tools/net/collision-bake-node.test.ts`:

1. **Always verify exact `s1.probe` vs `fresh` (`s1.raw`) (`0` probe failures)**:
   - In `--check` mode, ALWAYS run `checkProbes(s1.probeInput, s1.probe, fresh)` (verifying the pure-Node live Three.js world and the decoded `loadBake(fresh)` agree within `TOLERANCE` across all 22,500 probes + walks with zero failures).
2. **Cross-libm boundary probe check against `committed.raw` when `!exactMatch && cross.ok`**:
   - When comparing `s1.probe` (generated on `s1`'s libm) against `committed.raw` (baked on Darwin-arm64 libm where `compareDecodedBakesCrossLibm` already proved `terrain`, `nav`, `spawns`, `arenas`, and box count/flags are bit-identical and box coordinates differ by `<= coordEps`, `1e-11 m`), if a probe fails between `s1.probe` and `loadBake(committed.raw)` ONLY because the probe point/ray/step grazes within `1e-9 m` of a `differingBoxes` edge (confirmable by verifying `loadBake(fresh)` agrees with `s1.probe` AND perturbing or checking proximity `<= 1e-9 m` to a box whose min/max/poly differed by `<= 1e-11 m`), classify and log it as a verified cross-libm grazing-edge probe rather than failing `--check`!
   - Any probe failure NOT explained by a `<= 1e-11 m` cross-libm box edge MUST still fail `--check` immediately!
3. **Unit test (`tools/net/collision-bake-node.test.ts`)**:
   - Add a test confirming `node tools/net/collision-bake-node.mjs --check` exits `0` on current `dev` (`d828b6a6`), AND add a unit test confirming a genuine `5 cm` box height/edge change still fails both `compareDecodedBakesCrossLibm` and `--check`.

## Strict rules

- Stay strictly inside `touches` (`tools/net/collision-bake-node.mjs`, `tools/net/collision-bake-node.test.ts`). Do NOT touch `collision.bin.gz`, `collision.json`, or `tools/cpu-check.mjs`.

## Verification

- `MALLOC_ARENA_MAX=2 UV_THREADPOOL_SIZE=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560" nice -n 10 node tools/net/collision-bake-node.mjs --check` -> exits `0` on `dev` (`d828b6a6`)!
- `MALLOC_ARENA_MAX=2 UV_THREADPOOL_SIZE=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560" nice -n 10 pnpm exec vitest run --maxWorkers=1 tools/net/collision-bake-node.test.ts` -> PASS.
- `pnpm -r --workspace-concurrency=1 typecheck` and `pnpm exec biome check tools/net/collision-bake-node.mjs tools/net/collision-bake-node.test.ts`.

## Notes / handoff
- 2026-12-07T09:25:58Z ft-worker-2: claimed
- 2026-12-07T09:53:20Z ft-worker-2: Verified exact 22,500/22,500 probes against fresh bake in --check and added checkCrossLibmProbes (<=1e-9 m proximity + +-1e-9 m perturbation reconciliation against <=1e-11 m differing boxes). collision-bake-node.mjs --check exits 0 on dev d828b6a6; collision-bake-node.test.ts 5/5 pass (including 5 cm box rejection).
- 2026-12-07T09:53:23Z ft-worker-2: ready for merge: task/T-0032-cross-libm-grazing-probes @ 1e6b1f0e812f1486714be496956a5b4fa9f704f3
