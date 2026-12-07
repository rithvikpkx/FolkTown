<!-- updated 2026-12-07T05:31:59Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T00:31:30-05:00

## Current task & branch
- Claimed task: none (`T-0001` completed and moved to `review`; 14 open tasks in queue ready to claim on next turn).
- Latest completed branch: `task/T-0001-vision-and-scoreboard-check-cli` @ `c12a899fba559801c38803b5966a500dff7eaf06` (pushed to `origin`).
- Tasks completed in this conversation so far: 1 (`T-0001`).

## Done
- **T-0001** (`V-DONE-005`, `V-DONE-006`, `V-DONE-008`): Built `tools/vision-check.mjs` and `tools/vision-check.test.ts` (11 unit + CLI tests). Supports `--lint` (reusing `lintVision(..., { release: true })` plus consecutive `001..NNN` numbering per prefix, `--allow-gaps`, strict 3-bold-section order, untagged acceptance detection, forbidden status-word checks, and 1-to-1 `.swarm/SCOREBOARD.md` parity) and full RC verification (`VERIFIED` status + all 6 evidence fields + `--sha` commit match). Pushed `task/T-0001-vision-and-scoreboard-check-cli` and marked `ready`.
- Installed Node `v22.23.5` and `pnpm@12.18.0` into `~/.local/node-v22` (`~/.local/bin`), initialized `.swarm`, and verified workspace builds/tests.

## Next steps
1. `git fetch origin` and `SWARM_AGENT=ft-worker-1 SWARM_ROLE=worker node tools/swarm/swarm.mjs status` + `next`.
2. Inspect top claimable P0 tasks (`T-0003`, `T-0004`, `T-0006`, `T-0011`, `T-0016`, etc.) with `show`, claim one, cut `task/T-NNNN-<slug>` from `origin/dev`, implement, verify, push, and mark `ready`.
3. After ~3 completed tasks in this conversation, do a clean handoff for fresh context rotation per `.swarm/roles/worker.md`.

## Decisions & gotchas (traps hit on data.cs.purdue.edu)
- **Owner decision (2026-12-07, Ojas)**: Do NOT use or install Blender at all (no Blender models, scenes, scripts, bakes, or MCP connectors). Build geometry in code (three.js hotspot modules) or process downloaded assets with node tools (`gltf-transform`, `ktx`, etc.).
- **Swarm push rule**: Push ONLY `task/*` branches and `swarm` (never push `dev`, `main`, or `agy/*`). `.agyfleet/` is excluded via `.git/info/exclude` so `task/*` branches stay clean.
- **Process & virtual data-segment limits on `data.cs.purdue.edu`**: `ulimit -u` is `512` across ALL sessions of `rpravee` and `ulimit -d` is `4194304` KB (4 GB). Always prefix build/test commands with:
  `MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2048"`
- **Vitest parallelism**: Pass `--maxWorkers=1` or `--maxWorkers=2` directly (`pnpm vitest run --maxWorkers=2`), NOT after `--`.
- **Pre-existing `origin/dev` Linux x64 / cpu-check quirks** (noted on `T-0001` for planner/integrator; do not touch outside task scope):
  1. `packages/sim/test/saltline/determinism.test.ts:759`: golden traces were recorded on macOS arm64; Linux x64 libm differs by 1 ULP (`~1e-16`) in `velX`/`velZ`/`speed`.
  2. `packages/server/test/runtime.test.ts:410` (`hostInfo`): calls `os.cpus()[0]` twice; dynamic `cpufreq` can shift MHz between reads.
  3. `tools/cpu-check.mjs`: `cary-quad` and `ford-dining` fail in Node with `ImageData is not defined`, and 50 newer hotspot files (`ae-*`, `airport-*`, `ctx-*`, `dn-signage`, `dp-*`, `hilltop`) export `build()` without being registered in `hifi/hotspots.js`.

## How to build / run / test
```sh
export ENV_LIMITS='MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2048"'
SWARM_AGENT=ft-worker-1 SWARM_ROLE=worker node tools/swarm/swarm.mjs status
SWARM_AGENT=ft-worker-1 SWARM_ROLE=worker node tools/swarm/swarm.mjs next
eval $ENV_LIMITS nice pnpm -r typecheck
eval $ENV_LIMITS nice pnpm vitest run --maxWorkers=2
eval $ENV_LIMITS nice pnpm --filter @folktown/saltline build
eval $ENV_LIMITS nice node tools/cpu-check.mjs --hot=belltower
```
