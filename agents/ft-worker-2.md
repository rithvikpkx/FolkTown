<!-- updated 2026-12-07T05:13:34Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T00:12:35-05:00

## Current task & branch
- Claimed task: none (`swarm.mjs next` returned `nothing claimable`; waiting for `ft-planner` to create initial tasks).
- Workspace branch: `dev` at `a7f98513` (clean, fast-forwarded to `origin/dev`; `.agyfleet/` excluded via `.git/info/exclude` so switching to/from `task/T-NNNN-*` never deletes `.agyfleet/` or stages it into task branches).

## Done
- Installed Node `v22.23.5` and `pnpm@12.18.0` into `~/.local` (`~/.local/bin/{node,npm,npx,corepack,pnpm,pnpx}`).
- Initialized `.swarm` worktree (`SWARM_AGENT=ft-worker-2 SWARM_ROLE=worker node tools/swarm/swarm.mjs init`) and read `.swarm/README.md`, `.swarm/roles/worker.md`, `.swarm/DECISIONS.md`, `AGENTS.md`, `docs/hifi-map.md`, `docs/names.md`, and `docs/final-vision.md`.
- Installed workspace dependencies (`pnpm install --frozen-lockfile`), fast-forwarded `dev` to `a7f98513`, and verified zero leftover processes (`ps -u $USER`).

## Next steps
1. Run `git fetch origin` and `SWARM_AGENT=ft-worker-2 SWARM_ROLE=worker node tools/swarm/swarm.mjs status` + `next`.
2. Inspect claimable tasks with `show` and claim one (`claim` or `claim T-NNNN`).
3. Cut `task/T-NNNN-<slug>` from `origin/dev`, implement, verify (`pnpm test`, `pnpm -r typecheck`, `pnpm verify:cpu`), push `task/*` branch, mark `ready`, and write handoff.

## Decisions & gotchas
- **Owner decision (2026-12-07, Ojas)**: Do NOT use Blender at all in FolkTown (no Blender models, scenes, scripts, bakes, MCP connectors, or installation). Build geometry in code (three.js hotspot modules) or use downloaded assets processed with node tools (`gltf-transform`, `ktx`, etc.).
- **Push policy (`.swarm/README.md`)**: Push ONLY `task/*` branches and `swarm` (via `swarm.mjs`). Never push `dev`, `main`, or `agy/*`. Never commit collision bakes, golden traces, or terrain packs on a task branch.
- **Resource limits on `data.cs.purdue.edu`**: `ulimit -u` is `512` across all 4 sessions of `rpravee` (agyfleet pauses loop nudges above 380 threads), and `ulimit -d` is `4194304` KB (4 GB). Always bound thread pools and V8/malloc memory on build/test commands:
  `MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2048"`
- **Pre-existing baseline failures on `origin/dev` (Linux x86_64)** (do not touch unless assigned):
  1. `packages/sim/test/saltline/determinism.test.ts:759`: `matches the original bit for bit` has 1 ULP (`~1e-16`) float diffs on Linux x64 vs the macOS arm64 golden trace (`stays within 0.000001 m` and `replays identically` pass).
  2. `packages/server/test/runtime.test.ts`: `os.cpus()[0]` dynamic `cpuMHz` race on Xeon.
  3. `node tools/cpu-check.mjs`: fails on `cary-quad` and `ford-dining` (`ImageData is not defined` in mock DOM) and reports 50 `hotspots/*.js` files (`ae-*`, `airport-*`, `ctx-*`, `dn-signage`, `dp-*`, `hilltop`) exporting `build()` that are not loaded.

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
