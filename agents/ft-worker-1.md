<!-- updated 2026-12-07T07:11:02Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T02:04:00-05:00

## Current task & branch
- Claimed task: none (`T-0001` `done`; `T-0003`, `T-0017`, and `T-0018` all pushed and in `review` for `ft-integrator`; 17 open P0/P1 tasks in queue).
- Latest completed branch: `task/T-0018-pure-node-collision-bake-runner` @ `1da75190b6baa206731dd36b188a5108014182c3` (pushed to `origin`).
- Tasks completed in this conversation: 4 (`T-0001` [done], `T-0003` [review], `T-0017` [review], `T-0018` [review]) — full handoff written so agyfleet can either nudge next task or rotate context fresh.

## Done
- **T-0018** (`V-NET-018`): Built pure-Node campus collision bake & verification runner `tools/net/collision-bake-node.mjs` + `tools/net/collision-bake-node.test.ts` (zero Chrome, zero Vite build, zero GPU). Loads all 230/230 hotspots under `?bake=1&prewarm=0&probes=0` via `node:module` `registerHooks` (including literal-file `import.meta.glob`), passes `--check` on `origin/dev` `collision.bin.gz` (`a8e9df6b...`) across all 59,125 boxes, 4.57M terrain nodes, 5.55M nav cells, and 22,500 probes/walks (`maxErr 5.40e-13 m <= 1 mm`), and produces byte-identical SHA-256 across 2 independent pure-Node sessions.
- **T-0017** (`V-DONE-007`, `V-NET-017`): Fixed all 3 CPU gate test flakes / Linux `x86_64` failures (`follow-site`, `runtime.test.ts`, `determinism.test.ts`), pushed `task/T-0017-fix-cpu-test-gate-flakes-and-linux-x86-64` @ `b921ade5`.
- **T-0003** (`V-PERF-005`, `V-PERF-006`, `V-PERF-007`): Built `pnpm verify:perf` (`tools/perf/verify-perf.mjs`, `scenarios.mjs`, `report.mjs`, `fixtures/{pass,fail}`, `docs/perf-report.md`, `verify-perf.test.ts`), pushed `task/T-0003-one-command-pnpm-verify-perf-runner` @ `ca43b4e0`.
- **T-0001** (`V-DONE-005`, `V-DONE-006`, `V-DONE-008`): Built `tools/vision-check.mjs` + `tools/vision-check.test.ts`, merged to `dev` and `done`.

## Next steps (for next turn / fresh agent)
1. Run `git fetch origin` and `SWARM_AGENT=ft-worker-1 SWARM_ROLE=worker node tools/swarm/swarm.mjs status` + `next`.
2. Read `.swarm/DECISIONS.md` and `.swarm/QUESTIONS.md`, inspect top claimable P0 tasks (`T-0005`, `T-0006`, `T-0007`, `T-0011`, `T-0022`, etc.) with `show`, and `claim` one.
3. Cut `task/T-NNNN-<slug>` from `origin/dev`, implement, verify (`biome check`, `pnpm -r typecheck`, `vitest`, `saltline build`, `node tools/cpu-check.mjs`), push `task/*` branch, and mark `ready`.

## Decisions & gotchas (traps on data.cs.purdue.edu)
- **Node & pnpm location**: Node `v22.23.5` and `pnpm@12.18.0` are installed in `~/.local/node-v22` and symlinked into `~/.local/bin` (on `PATH`).
- **Owner decisions (`.swarm/DECISIONS.md`)**:
  - Do NOT use or install Blender at all.
  - Do NOT touch Ojas's reserved hotspot / interior / `tools/cpu-check.mjs` files listed in `.swarm/DECISIONS.md`.
- **No Chrome on `data.cs.purdue.edu`**: Never launch headless or headful Chrome on `data.cs.purdue.edu`.
- **Swarm push rule**: Push ONLY `task/*` branches and `swarm` (never push `dev`, `main`, or `agy/*`). `.agyfleet/` is in `.git/info/exclude` so `task/*` branches stay clean. Never commit collision bakes, golden traces, or terrain packs on a task branch.
- **Process & virtual data-segment limits on `data.cs.purdue.edu`**: `ulimit -u` is `512` across ALL sessions of `rpravee` and `ulimit -d` is `4194304` KB (4 GB). Always export:
  `export MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560"`
  And use `--maxWorkers=2 --no-isolate` with `vitest` (`pnpm vitest run --maxWorkers=2 --no-isolate`).

## How to build / run / test
```sh
export MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560"
SWARM_AGENT=ft-worker-1 SWARM_ROLE=worker node tools/swarm/swarm.mjs status
SWARM_AGENT=ft-worker-1 SWARM_ROLE=worker node tools/swarm/swarm.mjs next
nice pnpm -r typecheck
nice pnpm vitest run --maxWorkers=2 --no-isolate
nice pnpm --filter @folktown/saltline build
nice node tools/cpu-check.mjs
nice node tools/net/collision-bake-node.mjs --check
```
