<!-- updated 2026-12-07T05:54:09Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T00:52:30-05:00

## Current task & branch
- Claimed task: none (`T-0001` already merged & `done` on `dev`; `T-0003` completed and moved to `review`; 18 open tasks in queue).
- Latest completed branch: `task/T-0003-one-command-pnpm-verify-perf-runner` @ `ca43b4e0f562f211a7809f2229d33f650766af42` (pushed to `origin`).
- Tasks completed in this conversation so far: 2 (`T-0001` [done], `T-0003` [in review]).

## Done
- **T-0003** (`V-PERF-005`, `V-PERF-006`, `V-PERF-007`): Built `pnpm verify:perf` (`tools/perf/verify-perf.mjs`, `tools/perf/scenarios.mjs`, `tools/perf/report.mjs`), deterministic scenarios `S1`–`S8` (>= 300 s with real campus waypoints, explicit seeds, times, weathers, modes, populations), passing & failing fixtures (`tools/perf/fixtures/{pass,fail}`), `docs/perf-report.md`, and `tools/perf/verify-perf.test.ts` (6/6 passing). Verified `cpu-check OK (28 checks)`, `pnpm -r typecheck`, Biome, and Vitest. Pushed `task/T-0003-one-command-pnpm-verify-perf-runner` and marked `ready`.
- **T-0001** (`V-DONE-005`, `V-DONE-006`, `V-DONE-008`): Built `tools/vision-check.mjs` + `tools/vision-check.test.ts` — already merged by `ft-integrator` and `done`!

## Next steps
1. `git fetch origin` and `SWARM_AGENT=ft-worker-1 SWARM_ROLE=worker node tools/swarm/swarm.mjs status` + `next`.
2. Inspect top claimable P0 tasks (`T-0017` "Fix CPU test gate flakes and Linux x86_64 test failures" directly fixes the two Linux x64 test issues we diagnosed, or `T-0004` / `T-0011`), claim one, implement, verify, push, and mark `ready`.
3. After completing task #3, write a comprehensive handoff so agyfleet can rotate context fresh per `.swarm/roles/worker.md` step 8.

## Decisions & gotchas (traps hit on data.cs.purdue.edu)
- **Owner decision (2026-12-07, Ojas)**: Do NOT use or install Blender at all.
- **No Chrome on `data.cs.purdue.edu`**: Never launch headless or headful Chrome on `data.cs.purdue.edu`.
- **Swarm push rule**: Push ONLY `task/*` branches and `swarm` (never push `dev`, `main`, or `agy/*`). `.agyfleet/` is excluded via `.git/info/exclude`.
- **Process & virtual data-segment limits on `data.cs.purdue.edu`**: `ulimit -u` is `512` across ALL sessions of `rpravee` and `ulimit -d` is `4194304` KB (4 GB). Prefix build/test commands with:
  `MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560"`
- **Note**: `tools/cpu-check.mjs` is now 100% green (`28/28` checks) on `origin/dev` since `9a944799`.

## How to build / run / test
```sh
export ENV_LIMITS='MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560"'
SWARM_AGENT=ft-worker-1 SWARM_ROLE=worker node tools/swarm/swarm.mjs status
SWARM_AGENT=ft-worker-1 SWARM_ROLE=worker node tools/swarm/swarm.mjs next
eval $ENV_LIMITS nice pnpm -r typecheck
eval $ENV_LIMITS nice pnpm vitest run --maxWorkers=2
eval $ENV_LIMITS nice pnpm --filter @folktown/saltline build
eval $ENV_LIMITS nice node tools/cpu-check.mjs
```
