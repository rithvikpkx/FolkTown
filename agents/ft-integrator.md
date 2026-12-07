<!-- updated 2026-12-07T05:41:25Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T00:40:00-05:00

## Current state & branch
- Role: `integrator` (`SWARM_AGENT=ft-integrator SWARM_ROLE=integrator`)
- Workspace branch: `integrate` tracking `origin/dev` @ `a3431505` (clean; `/.agyfleet/` excluded via `.git/info/exclude`).
- **Last `dev` push by integrator**: `2026-12-07T00:39:30-05:00` (`a3431505`, Swarm batch 1: `T-0001`).
- **Next `dev` push eligible at**: `>= 2026-12-07T02:39:30-05:00` (2-hour Vercel deploy budget cooldown).
- **Unpushed tasks staged on `integrate` for Batch 2**: none yet.
- Review queue after Batch 1: `0` tasks in `review`.

## Done
- Reviewed, merged (`--no-ff`, `9f9aba55f848f517290fd32856027855f2572ca1`), and verified **T-0001** (`task/T-0001-vision-and-scoreboard-check-cli` @ `c12a899f`, `V-DONE-005`, `V-DONE-006`, `V-DONE-008`):
  - `biome check`, `vision-check --lint`, `vision-lint --release`, `pnpm -r typecheck`: PASS.
  - `tools/vision-check.test.ts`: 11/11 PASS.
  - `@folktown/saltline build` + `node tools/cpu-check.mjs`: 28/28 PASS.
  - Full `vitest` suite: 70/70 non-trace files PASS (1520 passed, 3 skipped) + `determinism.test.ts` `stays within 0.000001 m` 3/3 PASS.
- Updated `docs/build-status.md` (`a3431505e5d844fe8fb46bcc81f023b6be36734d`) and pushed `integrate:dev`.
- Recorded `swarm.mjs merged T-0001 --sha 9f9aba55f848f517290fd32856027855f2572ca1` (`T-0001` -> `done`, `V-DONE-005/006/008` -> `MERGED`) and logged Batch 1 in `.swarm/LOG.md`.

## Next steps (on next loop wakeup)
1. Sync: `git fetch origin` and `SWARM_AGENT=ft-integrator SWARM_ROLE=integrator node tools/swarm/swarm.mjs status`.
2. Check if `origin/dev` moved (e.g. Ojas's Wang/Lilly/Niswonger/H6 re-bake):
   - If `integrate` has no unpushed tasks, `git checkout -B integrate origin/dev`.
   - If `integrate` already holds verified Batch 2 merges and `origin/dev` moved, reset `integrate` to `origin/dev` and cleanly re-merge (`--no-ff`) the staged Batch 2 branches, re-running checks.
3. For any tasks in `review` not yet staged on `integrate` (oldest first):
   - Check `DECISIONS.md` and `AGENTS.md` compliance (**hold `T-0007` vex 2.0 until Ojas's Wang/Lilly/Niswonger/H6 collision re-bake has landed on `origin/dev`**; no Blender; no reserved Ojas files; KTX2 opt-in).
   - Merge `--no-ff` onto `integrate` and run full verification gate. On failure, reset `integrate` to pre-merge sha and `swarm.mjs reject T-NNNN "<trimmed error>"`.
   - On pass before `02:39:30-05:00`: leave task in `review` with a `swarm.mjs note T-NNNN "verified on integrate @ <sha>; queued for next 2h dev batch (>= 02:39 EST)"` so we only call `swarm.mjs merged` AFTER `git push origin integrate:dev`!
4. Once current local time is `>= 2026-12-07T02:39:30-05:00` AND at least 1 task is staged on `integrate`:
   - Re-bake once if colliders changed (requires pure-Node `collision-bake.mjs`), update `docs/build-status.md`, `git push origin integrate:dev`, run `swarm.mjs merged T-NNNN --sha <merge-sha>` for each task in Batch 2, and `swarm.mjs log`.
5. Update `agents/ft-integrator.md` (`swarm.mjs handoff`) and `.agyfleet/PROGRESS.md`, verify zero leftover processes, and end turn.

## Decisions & gotchas
- **2-hour batch rule**: Last `dev` push was `2026-12-07T00:39:30-05:00` (`a3431505`). Do NOT push `dev` again before `2026-12-07T02:39:30-05:00`. Only run `swarm.mjs merged` AFTER pushing to `origin/dev` so verifiers and dependent tasks never see `MERGED` before `origin/dev` actually has the code.
- **Owner decisions (`2026-12-07`, Ojas)**:
  - **No Blender** anywhere in FolkTown.
  - **Vex 2.0 ordering (`T-0007`)**: Wait for Ojas's Wang/Lilly/Niswonger/H6 collision re-bake on `dev`, then rebase/merge `T-0007` + its bake on top of it.
  - **Ojas active files**: see `.swarm/DECISIONS.md`.
  - **KTX2** stays opt-in for now.
- **Shared server limits (`data.cs.purdue.edu`)**: Always prefix Node/Rust/Vite/Vitest commands with:
  `MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2048"`
  (Do not pass `|` inside `eval` strings; assign env vars directly.)

## How to build / run / test
```sh
SWARM_AGENT=ft-integrator SWARM_ROLE=integrator node tools/swarm/swarm.mjs status
MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2048" nice -n 10 pnpm -r --workspace-concurrency=1 typecheck
MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2048" nice -n 10 pnpm --filter @folktown/saltline build
MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2048" nice -n 10 node tools/cpu-check.mjs
```
