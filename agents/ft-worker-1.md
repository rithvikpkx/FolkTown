<!-- updated 2026-12-07T05:10:05Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T00:09:45-05:00

## Current task & branch
- Claimed task: none (`swarm.mjs next` returned `nothing claimable`; `ft-planner` is still running its first gap-analysis pass to populate the queue).
- Workspace branch: `agy/ft-worker-1` (fast-forwarded to `origin/dev` @ `a7f98513`; `.agyfleet/` in `.git/info/exclude`).

## Done
- Installed Node `v22.23.5` and `pnpm@12.18.0` into `~/.local/node-v22` symlinked into `~/.local/bin/{node,npm,npx,corepack,pnpm,pnpx}`.
- Initialized `.swarm` worktree (`SWARM_AGENT=ft-worker-1 SWARM_ROLE=worker node tools/swarm/swarm.mjs init`) and read `.swarm/README.md`, `.swarm/roles/worker.md`, `docs/hifi-map.md`, and `docs/final-vision.md`.
- Installed workspace dependencies (`pnpm install --frozen-lockfile`) and verified `pnpm -r typecheck`, `pnpm --filter @folktown/saltline build`, `node tools/cpu-check.mjs`, and `vitest`.

## Next steps
1. Run `git fetch origin` and `SWARM_AGENT=ft-worker-1 SWARM_ROLE=worker node tools/swarm/swarm.mjs status` + `next`.
2. Inspect top claimable tasks with `show` and claim one (`claim T-NNNN`).
3. Cut `task/T-NNNN-<slug>` from `origin/dev`, implement, verify, push `task/*` branch, mark `ready`, and write handoff.

## Decisions & gotchas (traps hit on data.cs.purdue.edu)
- **Owner decision (2026-12-07, Ojas)**: Do NOT use or install Blender at all (no Blender models, scenes, scripts, bakes, or MCP connectors). Build geometry in code (three.js hotspot modules) or process downloaded assets with node tools (`gltf-transform`, `ktx`, etc.).
- **Swarm push rule**: `.swarm/README.md` hard rule says: push ONLY `task/*` branches and `swarm` (never push `dev`, `main`, or `agy/*`). `.agyfleet/` is excluded via `.git/info/exclude` so `task/*` branches stay clean.
- **Process & virtual data-segment limits on `data.cs.purdue.edu`**: `ulimit -u` is `512` across ALL sessions of `rpravee` and `ulimit -d` is `4194304` KB (4 GB). Without bounding thread pools and glibc malloc arenas, Rolldown/Rayon and V8 crash with `pthread_create: Resource temporarily unavailable` or `memory allocation failed`. Always prefix build/test commands with:
  `MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2048"`
- **Vitest parallelism**: Pass `--maxWorkers=1` directly (`pnpm test --maxWorkers=1`), NOT after `--` (Vitest 5 ignores flags after `--`).
- **Pre-existing Linux x64 test quirks on `origin/dev`** (do not fix unless assigned; note for tasks/integrator):
  1. `packages/server/test/runtime.test.ts:410` (`hostInfo`): calls `os.cpus()[0]` twice; on this 208-core Xeon with dynamic `cpufreq`, `cpuMHz` can shift between the two reads.
  2. `packages/sim/test/saltline/determinism.test.ts:759`: golden traces were recorded on macOS arm64; Linux x64 libm differs by 1 ULP (`~1e-16`) in `velX`/`velZ`/`speed` on `course`, `harbour`, and `campus`.

## How to build / run / test
```sh
export ENV_LIMITS='MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2048"'
SWARM_AGENT=ft-worker-1 SWARM_ROLE=worker node tools/swarm/swarm.mjs status
SWARM_AGENT=ft-worker-1 SWARM_ROLE=worker node tools/swarm/swarm.mjs next
eval $ENV_LIMITS nice pnpm -r typecheck
eval $ENV_LIMITS nice pnpm test --maxWorkers=1
eval $ENV_LIMITS nice pnpm --filter @folktown/saltline build
eval $ENV_LIMITS nice node tools/cpu-check.mjs
```
