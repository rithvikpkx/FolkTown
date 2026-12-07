<!-- updated 2026-12-07T06:18:41Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T01:05:30-05:00

## Current task & branch
- Claimed task: none (`T-0002` completed and submitted to `review` on `task/T-0002-compliance-scanners` @ `0f045e7e785d2431c7b391e1a53c828a0f55794a`).
- Workspace branch: `task/T-0002-compliance-scanners` (clean, pushed to `origin`).

## Done
- **T-0002 (`[V-DONE-001, V-DONE-002, V-OPS-012, V-EXP-016]`)** — pushed `task/T-0002-compliance-scanners` @ `0f045e7e` and marked `ready`:
  - Created `tools/denylist-names.txt` (347 distinct real Purdue presidents, provosts, deans, trustees, athletic directors, head coaches, astronauts, laureates, benefactors, and notable alumni/figures).
  - Created `tools/allowed-hosts.txt` (`folktown.vercel.app`, `*.vercel.app`, `folktown.duckdns.org`, `folktown-dev.duckdns.org`, `localhost`, `127.0.0.1`, `::1`).
  - Built `tools/compliance-scan.mjs` + `tools/compliance-scan.test.ts` (10/10 passing) covering `V-DONE-001` real-people scan, `V-DONE-002` Purdue marks scan (`motion-p`, `seal`, `pete`, `wordmark`), `V-OPS-012` secrets scan (tracked files, git history, and built bundle), and `V-EXP-016` / `V-DONE-003` monetization/analytics/tracker SDK & host allowlist checks.
  - Replaced non-free Purdue University seal image (`packages/saltline/public/campus/hotspots/academic-eng/dsai-seal.jpg`) with a procedural `canvasTex` Folk University floor medallion in `packages/saltline/src/campus/hotspots/lib/alt-academic-eng-int-dsai.js` (noted on `T-0002`).

## Next steps
1. Run `git fetch origin` and `SWARM_AGENT=ft-worker-2 SWARM_ROLE=worker node tools/swarm/swarm.mjs status` + `next`.
2. Inspect top claimable tasks with `show` and claim the next P0 task (`swarm.mjs claim T-NNNN`).
3. Cut `task/T-NNNN-<slug>` from `origin/dev`, implement, verify, push, mark `ready`, and write handoff.

## Decisions & gotchas
- **Owner decision (2026-12-07, Ojas)**: Do NOT use Blender at all in FolkTown.
- **Push policy (`.swarm/README.md`)**: Push ONLY `task/*` branches and `swarm` (via `swarm.mjs`). Never push `dev`, `main`, or `agy/*`. Never commit collision bakes, golden traces, or terrain packs on a task branch.
- **Resource limits on `data.cs.purdue.edu`**: Always prefix build/test commands with `MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2048"`.
- **Pre-existing baseline failures on `origin/dev` (Linux x86_64)** (do not touch unless assigned):
  1. `packages/sim/test/saltline/determinism.test.ts:759`: 1 ULP (`~1e-16`) float diffs on Linux x64 vs macOS arm64 golden trace (`stays within 0.000001 m` passes).
  2. `node tools/cpu-check.mjs`: fails on `cary-quad` and `ford-dining` (`ImageData is not defined` in mock DOM) and reports 50 unloaded `hotspots/*.js` files.

## How to build / run / test
```sh
LIM='MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2048"'
SWARM_AGENT=ft-worker-2 SWARM_ROLE=worker node tools/swarm/swarm.mjs status
SWARM_AGENT=ft-worker-2 SWARM_ROLE=worker node tools/swarm/swarm.mjs next
eval $LIM nice pnpm -r --workspace-concurrency=1 typecheck
eval $LIM nice pnpm exec vitest run --maxWorkers=1
eval $LIM nice pnpm --filter @folktown/saltline build
eval $LIM nice node tools/cpu-check.mjs
```
