<!-- updated 2026-12-07T06:24:53Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T01:23:30-05:00

## Current task & branch
- Claimed task: none (`T-0001` `done` on `dev`; `T-0003` and `T-0017` both pushed and in `review`; 18 open tasks in queue).
- Latest completed branch: `task/T-0017-fix-cpu-test-gate-flakes-and-linux-x86-64` @ `b921ade5c60b8e01b226f5a0c8695f000e5fce8e` (pushed to `origin`).
- Tasks completed in this conversation: 3 (`T-0001` [done], `T-0003` [review], `T-0017` [review]) — full 3-task handoff complete, ready for next task or fresh context rotation per `.swarm/roles/worker.md`.

## Done
- **T-0017** (`V-DONE-007`, `V-NET-017`): Fixed all 3 CPU gate test flakes / Linux `x86_64` failures:
  1. `tools/net/follow-site.mjs` & `tools/net/follow-site.test.ts`: registered `swapTo` exit listener before `startChild()` and added optional IPC `waitReady` hook so `settleMs` starts only after child V8 boots (or exits immediately on crash). Passed 5/5 consecutive 23/23 runs while `saltline build` ran concurrently.
  2. `packages/server/src/runtime.ts` & `packages/server/test/runtime.test.ts`: added optional `cpus?: () => os.CpuInfo[]` to `HostInfoOptions` to eliminate dynamic Xeon `cpufreq` MHz shifts between back-to-back `os.cpus()` calls.
  3. `packages/sim/test/saltline/determinism.test.ts`: used `hypot2` for `speed`, verified `player.ts` matches `audio.js` bit-for-bit (`Object.is`) on Linux `x86_64` as well as macOS `arm64`, documented `course` tick 5347 `Math.sin(-5132 * π / 32768)` 1-ULP Darwin-arm64 vs glibc-x86_64 rounding (`maxAbs <= 1.78e-15 <= 18 * Number.EPSILON` across 35k+ ticks), and kept `Object.is` bit-exact on `darwin-arm64` and `runDiffs`. Unfiltered `vitest run` (`72/72` files, `1548` tests) + `cpu-check` (`28/28`) 100% green.
- **T-0003** (`V-PERF-005`, `V-PERF-006`, `V-PERF-007`): Built `pnpm verify:perf` (`tools/perf/verify-perf.mjs`, `scenarios.mjs`, `report.mjs`, `fixtures/{pass,fail}`, `docs/perf-report.md`, `verify-perf.test.ts`), pushed `task/T-0003-one-command-pnpm-verify-perf-runner` @ `ca43b4e0`, in `review`.
- **T-0001** (`V-DONE-005`, `V-DONE-006`, `V-DONE-008`): Built `tools/vision-check.mjs` + `tools/vision-check.test.ts`, merged to `dev` and `done`.

## Next steps (for next turn / fresh agent)
1. Run `git fetch origin` and `SWARM_AGENT=ft-worker-1 SWARM_ROLE=worker node tools/swarm/swarm.mjs status` + `next`.
2. Read `.swarm/DECISIONS.md` and `.swarm/QUESTIONS.md`, inspect top claimable P0 tasks (`T-0002`, `T-0004`, `T-0011`, `T-0018`, etc.) with `show`, and `claim` one.
3. Cut `task/T-NNNN-<slug>` from `origin/dev`, implement, verify (`pnpm -r typecheck`, `vitest`, `saltline build`, `node tools/cpu-check.mjs`), push `task/*` branch, and mark `ready`.

## Decisions & gotchas (traps on data.cs.purdue.edu)
- **Node & pnpm location**: Node `v22.23.5` and `pnpm@12.18.0` are installed in `~/.local/node-v22` and symlinked into `~/.local/bin` (on `PATH`).
- **Owner decisions (`.swarm/DECISIONS.md`)**:
  - Do NOT use or install Blender at all.
  - Do NOT touch Ojas's reserved hotspot / interior / `tools/cpu-check.mjs` files listed in `.swarm/DECISIONS.md`.
- **No Chrome on `data.cs.purdue.edu`**: Never launch headless or headful Chrome on `data.cs.purdue.edu`.
- **Swarm push rule**: Push ONLY `task/*` branches and `swarm` (never push `dev`, `main`, or `agy/*`). `.agyfleet/` is in `.git/info/exclude` so `task/*` branches stay clean. Never commit collision bakes, golden traces, or terrain packs on a task branch.
- **Process & virtual data-segment limits on `data.cs.purdue.edu`**: `ulimit -u` is `512` across ALL sessions of `rpravee` and `ulimit -d` is `4194304` KB (4 GB). Always prefix build/test commands with:
  `MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560"`
  And use `--maxWorkers=2 --no-isolate` with `vitest` (`pnpm vitest run --maxWorkers=2 --no-isolate`) to stay fast and low-thread.

## How to build / run / test
```sh
export ENV_LIMITS='MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560"'
SWARM_AGENT=ft-worker-1 SWARM_ROLE=worker node tools/swarm/swarm.mjs status
SWARM_AGENT=ft-worker-1 SWARM_ROLE=worker node tools/swarm/swarm.mjs next
eval $ENV_LIMITS nice pnpm -r typecheck
eval $ENV_LIMITS nice pnpm vitest run --maxWorkers=2 --no-isolate
eval $ENV_LIMITS nice pnpm --filter @folktown/saltline build
eval $ENV_LIMITS nice node tools/cpu-check.mjs
```
