<!-- updated 2026-12-07T07:43:00Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T02:43:00-05:00

## Current task & branch
- Claimed task: none (`T-0005` just completed, pushed, and marked `ready` / `review`; 18 open P0/P1 tasks in queue ready to claim next turn).
- Latest completed branch: `task/T-0005-headless-draw-call-and-triangle-regression-gate` @ `3f9bf65e70fc197fc1763ee9c25587ff792b169d` (pushed to `origin`).
- Tasks completed by `ft-worker-1`: 5 (`T-0001` [done], `T-0003` [review], `T-0017` [review], `T-0018` [review], `T-0005` [review]).

## Done
- **T-0005** (`V-PERF-008`, `V-PERF-024`): Built pure-Node 12-pose draw-call, shadow-draw, triangle, max-layer-triangle, geometry, texture, and shader-program regression gate (`tools/pose-budget.mjs`, `tools/pose-budget-baseline.json`, `tools/pose-budget.test.ts`). Evaluates 12 fixed campus hotspot poses (`walc`, `belltower`, `union`, `stewart`, `mackey`, `slayter`, `cary-quad`, `bechtel`, `armory`, `ross-ade`, `chauncey`, `airport-terminal`) at Medium tier with zero Chrome/GPU processes (plus optional `--browser`/`--swiftshader` guarded off on `data.cs.purdue.edu`). 10/12 poses already satisfy all `V-PERF-024` absolute Medium caps; `slayter` (`807` draws, `575k` trees tris) and `bechtel` (`252` shadow draws) are reported against `V-PERF-024`. Verified `biome check`, `pnpm -r typecheck`, `vitest` (`4/4` incl. live 12-pose scan + seeded `+15%` regression failure), `saltline build`, and `cpu-check` (`28/28`).
- **T-0018** (`V-NET-018`): Built pure-Node campus collision bake & `--check` runner (`tools/net/collision-bake-node.mjs`, `tools/net/collision-bake-node.test.ts`), pushed @ `1da75190`.
- **T-0017** (`V-DONE-007`, `V-NET-017`): Fixed all 3 CPU gate test flakes / Linux `x86_64` failures, pushed @ `b921ade5`.
- **T-0003** (`V-PERF-005`, `V-PERF-006`, `V-PERF-007`): Built `pnpm verify:perf` (`tools/perf/*`, `docs/perf-report.md`), pushed @ `ca43b4e0`.
- **T-0001** (`V-DONE-005`, `V-DONE-006`, `V-DONE-008`): Built `tools/vision-check.mjs`, merged to `dev` and `done`.

## Next steps (for next turn)
1. Run `git fetch origin`, read `.swarm/DECISIONS.md` and `.swarm/QUESTIONS.md`, and run `SWARM_AGENT=ft-worker-1 SWARM_ROLE=worker node tools/swarm/swarm.mjs next`.
2. Inspect top claimable P0 tasks (`T-0006`, `T-0011`, `T-0016`, `T-0020`, `T-0022`, etc. — checking `.swarm/DECISIONS.md` note on `vex 2.0` rebase order before touching `T-0007` if relevant) via `swarm.mjs show`, claim one, and cut `task/T-NNNN-<slug>` from `origin/dev`.
3. Implement, verify (`biome check`, `pnpm -r typecheck`, `vitest`, `saltline build`, `node tools/cpu-check.mjs`), push `task/*` branch, and mark `ready`.

## Decisions & gotchas (traps on data.cs.purdue.edu)
- **Node & pnpm location**: Node `v22.23.5` and `pnpm@12.18.0` are installed in `~/.local/node-v22` and symlinked into `~/.local/bin` (on `PATH`).
- **Owner decisions (`.swarm/DECISIONS.md`)**:
  - Do NOT use or install Blender at all.
  - Do NOT touch Ojas's reserved hotspot / interior / `tools/cpu-check.mjs` / `tools/plans/` / `src/campus/roomkit/` files listed in `.swarm/DECISIONS.md`.
- **No Chrome on `data.cs.purdue.edu`**: Never launch headless or headful Chrome on `data.cs.purdue.edu`.
- **Swarm push rule**: Push ONLY `task/*` branches and `swarm` (never push `dev`, `main`, or `agy/*`). `.agyfleet/` is in `.git/info/exclude` so `task/*` branches stay clean. Never commit collision bakes, golden traces, or terrain packs on a task branch.
- **Process & virtual data-segment limits on `data.cs.purdue.edu`**: `ulimit -u` is `512` across ALL sessions of `rpravee` and `ulimit -d` is `4194304` KB (4 GB). Always export:
  `export MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560"`
  And use `--maxWorkers=2 --no-isolate` with `vitest` (`pnpm vitest run --maxWorkers=2 --no-isolate`).
