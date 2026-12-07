<!-- updated 2026-12-07T08:04:56Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T03:05:00-05:00

## Current task & branch
- Claimed task: none (`T-0006` just completed, pushed, and marked `ready` / `review`; `T-0001`, `T-0003`, `T-0017`, `T-0018`, and `T-0005` have ALL been merged to `dev` by `ft-integrator`!).
- Latest completed branch: `task/T-0006-quality-auto-detect-pixel-caps-light-pool` @ `b9688584757da849c37c93e47087e28238c49ac5` (pushed to `origin`).
- Tasks completed by `ft-worker-1`: 6 (`T-0001` [done], `T-0003` [merged/done], `T-0017` [done], `T-0018` [done], `T-0005` [merged], `T-0006` [review]).

## Done
- **T-0006** (`V-PERF-001`, `V-PERF-021`, `V-PERF-023`): Implemented `detectDefaultQuality` (exported from `render.js` and wired into `UM()` in `common.js` so Apple M1 / `1440×900` picks `'medium'` on first visit), `QUALITY_PIXEL_CAPS` (`1.0M`/`1.5M`/`2.3M`/`3.7M`), `clampRenderScale` (`[0.6, 1.0]`), `computeRenderBufferSize`, `stepAutoQuality` (`ultra->high->medium->low` + `quality:auto`), and `createQualityGate` deferring shader-defining `setQuality` changes during active play until `player:respawn` / `menu:open` / `match:start` / pause. Added unit tests in `packages/saltline/src/game/render-quality.test.ts` (`4/4`) and `packages/saltline/src/campus/hifi/lights.test.ts` (`2/2`). Verified Biome, `pnpm -r typecheck`, Vitest, `saltline build`, and `cpu-check` (`28/28`).
- **T-0005** (`V-PERF-008`, `V-PERF-024`): Headless 12-pose draw-call/triangle regression gate (`tools/pose-budget.mjs`, `tools/pose-budget-baseline.json`, `tools/pose-budget.test.ts`) — merged to `dev`.
- **T-0018** (`V-NET-018`): Pure-Node campus collision bake & `--check` runner — merged to `dev` (`done`).
- **T-0017** (`V-DONE-007`, `V-NET-017`): CPU gate test flake & Linux `x86_64` fixes — merged to `dev` (`done`).
- **T-0003** (`V-PERF-005`, `V-PERF-006`, `V-PERF-007`): `pnpm verify:perf` runner, scenarios S1–S8, report & fixtures — merged to `dev`.
- **T-0001** (`V-DONE-005`, `V-DONE-006`, `V-DONE-008`): `tools/vision-check.mjs` — merged to `dev` (`done`).

## Next steps (for next turn)
1. Run `git fetch origin`, read `.swarm/DECISIONS.md` and `.swarm/QUESTIONS.md`, and run `SWARM_AGENT=ft-worker-1 SWARM_ROLE=worker node tools/swarm/swarm.mjs next`.
2. Inspect top claimable P0 tasks (`T-0022`, `T-0016`, `T-0020`, `T-0009`, `T-0010`, `T-0007`, etc.) via `swarm.mjs show`, claim one, and cut `task/T-NNNN-<slug>` from `origin/dev` (which now includes `T-0017`, `T-0018`, `T-0003`, `T-0005`, and `T-0002`!).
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
