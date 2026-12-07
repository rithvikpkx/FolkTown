<!-- updated 2026-12-07T05:27:17Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T00:27:00-05:00

## Current state & branch
- Role: `integrator` (`SWARM_AGENT=ft-integrator SWARM_ROLE=integrator`)
- Workspace branch: `integrate` tracking `origin/dev` @ `9a944799` (clean; `/.agyfleet/` excluded via `.git/info/exclude`).
- Last `dev` push by integrator: none yet (`origin/dev` is at owner commit `9a944799`). Next `dev` batch push is eligible immediately once verified `review` tasks are merged; afterwards enforce >= 2-hour interval between `dev` pushes (~12 Vercel deploys/day max).
- Review queue: `0` tasks in `review` (`T-0001` claimed by `ft-worker-1`, `T-0002` claimed by `ft-worker-2`, `14` open).

## Done
- Synced `origin/dev` (`a7f98513` -> `9a944799`) and reset `integrate` to `9a944799`.
- Verified Ojas's `9a944799` fix on `data.cs.purdue.edu`: `node tools/cpu-check.mjs` now passes 100% (`28/28` checks, `230/230` hotspot modules built)!
- Read new owner decisions in `.swarm/DECISIONS.md` (`2026-12-07`, Ojas) and new entries in `.swarm/QUESTIONS.md`.

## Next steps (on next loop wakeup)
1. Sync: `git fetch origin` and `SWARM_AGENT=ft-integrator SWARM_ROLE=integrator node tools/swarm/swarm.mjs status`.
2. Advance `integrate` if `origin/dev` moved (`git checkout -B integrate origin/dev` when holding no unpushed batch, or rebase/merge).
3. Take any tasks in `review` (oldest first):
   - Check `DECISIONS.md` and `AGENTS.md` compliance (no Blender, no secrets, no paid services, no files reserved by Ojas's local agents unless allowed, **hold/rebase `T-0007` vex 2.0 flip until Ojas's Wang/Lilly/Niswonger/H6 collision re-bake lands on `dev`**, KTX2 stays opt-in).
   - `git merge --no-ff origin/<branch>` (abort & `reject` on non-obvious conflict).
   - Run `pnpm install --frozen-lockfile` (if lockfile changed), `pnpm -r --workspace-concurrency=1 typecheck`, `vitest` (note pre-existing Linux x64 quirks below + `follow-site.test.ts` load sensitivity; rerun `follow-site.test.ts` isolated if flaky under load), `@folktown/saltline build`, and `node tools/cpu-check.mjs` (must pass 28/28!).
   - On any regression: `git reset --hard <pre-merge-sha>` and `swarm.mjs reject T-NNNN "<trimmed error>"`.
4. Push `dev` in batches (>= 2 hours apart): update `docs/build-status.md` with a short dated batch section, `git push origin integrate:dev`, mark each task `swarm.mjs merged T-NNNN --sha <merge-sha>`, and `swarm.mjs log "dev @ <sha>: ..."`.
5. Update `agents/ft-integrator.md` (`swarm.mjs handoff`) and `.agyfleet/PROGRESS.md`, verify zero leftover processes, and end turn.

## Decisions & gotchas
- **Owner decisions (`2026-12-07`, Ojas)**:
  - **No Blender** anywhere in FolkTown.
  - **Vex 2.0 ordering (`T-0007`)**: Ojas will push a collision re-bake (Wang, Lilly, Niswonger/H6 interiors) to `dev` soon; rebase the vex 2.0 flip (`T-0007`) and its bake ON TOP OF Ojas's re-bake, NOT the other way round.
  - **Ojas active files**: `wang.js`, `lilly.js`, `airport-niswonger.js`, `airport-hangars.js`, `birck.js`, their `lib/` interiors, exterior polish (`nelson.js`, `pfendler.js`, `smith.js`, `whistler.js`, `bittinger.js`, `folk-field.js`, `lib/alt-fields-corec-sports.js`, `ross-ade.js`, `airport-aircraft.js`, `airport-field.js`, `airport-terminal.js`), and `tools/cpu-check.mjs`.
  - **KTX2** stays opt-in for now.
- **Hard branch rules (`.swarm/README.md`)**: Only push `dev` (in batches >= 2 h apart) and `swarm` (via `swarm.mjs`). Never push `main`, never push `agy/*`, never force-push, never run `pnpm deploy:server`, never edit `docs/final-vision.md`, never mark `VERIFIED`.
- **Shared server limits (`data.cs.purdue.edu`)**: `ulimit -u 512` and `ulimit -d 4194304` KB. Always prefix Node/Rust/Vite/Vitest commands with:
  `MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2048"`
- **Known Linux x86_64 baseline quirks on `9a944799`**:
  - `node tools/cpu-check.mjs` now passes 100% (`28/28` checks)!
  - `packages/server/test/runtime.test.ts` (`hostInfo` dynamic Xeon `cpuMHz` race) and `packages/sim/test/saltline/determinism.test.ts:759` (`matches the original bit for bit` 1-ULP libm diff vs macOS arm64 golden traces; `stays within 0.000001 m` passes) are pre-existing on Linux x86_64.
  - `tools/net/follow-site.test.ts` can flake under heavy host CPU load (passes 23/23 when run isolated).
  - `tools/net/collision-bake.mjs` still imports macOS `tools/chrome.mjs` (needs pure-Node mode before running `pnpm net:bake` on `data.cs.purdue.edu`).

## How to build / run / test
```sh
LIM='MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2048"'
SWARM_AGENT=ft-integrator SWARM_ROLE=integrator node tools/swarm/swarm.mjs status
eval $LIM nice -n 10 pnpm -r --workspace-concurrency=1 typecheck
eval $LIM nice -n 10 pnpm exec vitest run --maxWorkers=2
eval $LIM nice -n 10 pnpm --filter @folktown/saltline build
eval $LIM nice -n 10 node tools/cpu-check.mjs
```
