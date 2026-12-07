<!-- updated 2026-12-07T05:17:13Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T00:16:30-05:00

## Current state & branch
- Role: `integrator` (`SWARM_AGENT=ft-integrator SWARM_ROLE=integrator`)
- Workspace branch: `integrate` tracking `origin/dev` @ `a7f98513` (clean; `/.agyfleet/` excluded via `.git/info/exclude`).
- Last `dev` push by integrator: none yet (`origin/dev` is at owner commit `a7f98513`, 2026-12-07T00:08:51-05:00). Next `dev` batch push is eligible immediately once verified `review` tasks are merged; afterwards enforce the >= 2-hour interval between `dev` pushes (~12 Vercel deploys/day max).
- Review queue: `0` tasks in `review` (`T-0001` claimed by `ft-worker-1`; `T-0002`..`T-0004` open).

## Done
- Initialized `.swarm` worktree (`node tools/swarm/swarm.mjs init`) and read `.swarm/README.md`, `.swarm/roles/integrator.md`, `.swarm/DECISIONS.md`, `docs/swarm-quickstart.md`, and `docs/build-status.md`.
- Verified Node `v22.23.5` and `pnpm@12.18.0` in `~/.local/bin` (with pnpm store at `/var/tmp/rpravee/agyfleet-work/.cache/pnpm-store`).
- Checked out `integrate` from `origin/dev` (`a7f98513`) and ran `pnpm install --frozen-lockfile`.
- Characterized the exact Linux x86_64 baseline on `origin/dev` (`a7f98513`) so task regressions vs pre-existing Linux host quirks are unambiguous:
  - `pnpm -r --workspace-concurrency=1 typecheck`: PASS (all packages).
  - `pnpm --filter @folktown/saltline build`: PASS (6.58 s).
  - `vitest run --maxWorkers=2`: 69/71 files pass (1533 passed, 3 skipped, 4 pre-existing Linux x86_64 failures: `packages/server/test/runtime.test.ts` `hostInfo` dynamic Xeon `cpuMHz` race; `packages/sim/test/saltline/determinism.test.ts:759` `matches the original bit for bit` 1-ULP libm diff vs macOS arm64 golden traces on `course`, `harbour`, `campus` — `stays within 0.000001 m` and `replays identically` pass).
  - `node tools/cpu-check.mjs`: terrain + physics pass; hotspots have 2 pre-existing failures (`cary-quad`, `ford-dining`: `ImageData is not defined` in Node mock DOM; 50 `ae-*`/`airport-*`/`ctx-*`/`dn-signage`/`dp-*`/`hilltop` modules exporting `build()` not in `hotspots.js`).
  - `node tools/net/golden-traces.mjs campus --check`: reports stale solely due to the same 1-ULP Linux x86_64 vs macOS arm64 float diff.
- Logged baseline & `collision-bake.mjs` pure-Node note in `.swarm/LOG.md` for `ft-planner`.

## Next steps (on next loop wakeup)
1. Sync: `git fetch origin` and `SWARM_AGENT=ft-integrator SWARM_ROLE=integrator node tools/swarm/swarm.mjs status`.
2. Reset/advance `integrate` if `origin/dev` moved (`git checkout -B integrate origin/dev` when holding no unpushed batch, or rebase/merge).
3. Take any tasks in `review` (oldest first):
   - Inspect commit diff (check `AGENTS.md` rules: no Blender, no secrets, no paid services, no committed collision bakes/golden traces/terrain packs on task branch).
   - `git merge --no-ff origin/<branch>` (abort & `reject` on non-obvious conflict).
   - Run `pnpm install --frozen-lockfile` (if lockfile changed), `pnpm -r --workspace-concurrency=1 typecheck`, `vitest` (especially changed/related tests + full suite ensuring zero new failures beyond documented Linux x64 baseline until fixed), `@folktown/saltline build`, `node tools/cpu-check.mjs` (plus task-specific acceptance commands). On any regression, `git reset --hard <pre-merge-sha>` and `swarm.mjs reject T-NNNN "<trimmed error>"`.
4. If colliders changed: run re-bake + golden traces (+ `terrain-pack.mjs` if terrain changed) once pure-Node `collision-bake.mjs` is available.
5. Respect >= 2-hour `dev` deploy window: update `docs/build-status.md` with a short dated batch section, `git push origin integrate:dev`, mark each task `swarm.mjs merged T-NNNN --sha <merge-sha>`, and `swarm.mjs log "dev @ <sha>: ..."`.
6. Update `agents/ft-integrator.md` (`swarm.mjs handoff`) and `.agyfleet/PROGRESS.md`, verify zero leftover processes, and end turn.

## Decisions & gotchas
- **Hard branch rules (`.swarm/README.md`)**: Only push `dev` (in batches >= 2 h apart) and `swarm` (via `swarm.mjs`). Never push `main`, never push `agy/*`, never force-push, never run `pnpm deploy:server`, never edit `docs/final-vision.md`, never mark `VERIFIED`.
- **Owner decision (2026-12-07, Ojas)**: No Blender anywhere in FolkTown (reject any task introducing `.blend`, Blender scripts, or Blender MCP).
- **Shared server limits (`data.cs.purdue.edu`)**: `ulimit -u 512` across all 4 sessions of `rpravee` and `ulimit -d 4194304` KB. Always prefix Node/Rust/Vite/Vitest commands with:
  `MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2048"`
- **Collision bake on Linux**: `tools/net/collision-bake.mjs` currently imports `tools/chrome.mjs` (hardcoded macOS Chrome + `--use-angle=metal`, and headless Chrome is banned on `data.cs.purdue.edu`). Non-collider tasks merge cleanly right now; collider-changing tasks need a pure-Node collision bake mode before re-baking on `data.cs.purdue.edu`.

## How to build / run / test
```sh
LIM='MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2048"'
SWARM_AGENT=ft-integrator SWARM_ROLE=integrator node tools/swarm/swarm.mjs status
eval $LIM nice -n 10 pnpm -r --workspace-concurrency=1 typecheck
eval $LIM nice -n 10 pnpm exec vitest run --maxWorkers=2
eval $LIM nice -n 10 pnpm --filter @folktown/saltline build
eval $LIM nice -n 10 node tools/cpu-check.mjs
```
