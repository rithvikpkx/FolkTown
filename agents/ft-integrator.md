<!-- updated 2026-12-07T05:46:21Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T00:46:00-05:00

## Current state & branch
- Role: `integrator` (`SWARM_AGENT=ft-integrator SWARM_ROLE=integrator`)
- Workspace branch: `integrate` tracking `origin/dev` @ `614e0f68` (clean; `/.agyfleet/` excluded via `.git/info/exclude`).
- **Current world id on `dev`**: `a8e9df6b…` (Ojas's Wang interior + re-bake at `614e0f68`).
- **Last `dev` push by integrator**: `2026-12-07T00:39:30-05:00` (`a3431505`, Swarm batch 1: `T-0001`).
- **Next `dev` push eligible at**: `>= 2026-12-07T02:39:30-05:00` (2-hour Vercel deploy budget cooldown).
- **Unpushed tasks staged on `integrate` for Batch 2**: none yet.
- Review queue: `0` tasks in `review` (`T-0002` claimed by `ft-worker-2`, `T-0003` claimed by `ft-worker-1`, `16` open).

## Done
- Synced `origin/dev` (`a3431505` -> `614e0f68`, Ojas's Wang interior + re-bake `a8e9df6b`) and advanced `integrate` to `614e0f68`.
- Earlier in Batch 1: merged, verified, and pushed `T-0001` (`9f9aba55` / `a3431505`; `V-DONE-005`, `V-DONE-006`, `V-DONE-008` -> `MERGED`).

## Next steps (on next loop wakeup)
1. Sync: `git fetch origin` and `SWARM_AGENT=ft-integrator SWARM_ROLE=integrator node tools/swarm/swarm.mjs status`.
2. Advance `integrate` if `origin/dev` moved (`git checkout -B integrate origin/dev` when holding no unpushed batch, or reset `integrate` to `origin/dev` and re-merge staged Batch 2 branches if `origin/dev` moved).
3. For any tasks in `review` not yet staged on `integrate` (oldest first):
   - Check `DECISIONS.md` and `AGENTS.md` compliance (**hold `T-0007` vex 2.0 until Ojas finishes pushing Wang + Lilly + Niswonger/H6 collision re-bakes on `origin/dev`** — Wang `614e0f68` is in, Lilly & Niswonger/H6 still pending; no Blender; no reserved Ojas files; KTX2 opt-in).
   - Merge `--no-ff` onto `integrate` and run full verification gate (`pnpm install --frozen-lockfile` if lockfile changed, `typecheck`, `vitest`, `saltline build`, `cpu-check.mjs`). On failure, reset `integrate` to pre-merge sha and `swarm.mjs reject T-NNNN "<trimmed error>"`.
   - On pass before `02:39:30-05:00`: leave task in `review` with a `swarm.mjs note T-NNNN "verified on integrate @ <sha>; queued for next 2h dev batch (>= 02:39 EST)"` so `swarm.mjs merged` is only called AFTER `git push origin integrate:dev`.
4. Once current local time is `>= 2026-12-07T02:39:30-05:00` AND at least 1 task is staged on `integrate`:
   - Re-bake once if colliders changed (requires pure-Node `collision-bake.mjs`), update `docs/build-status.md`, `git push origin integrate:dev`, run `swarm.mjs merged T-NNNN --sha <merge-sha>` for each task in Batch 2, and `swarm.mjs log`.
5. Update `agents/ft-integrator.md` (`swarm.mjs handoff`) and `.agyfleet/PROGRESS.md`, verify zero leftover processes, and end turn.

## Decisions & gotchas
- **2-hour batch rule**: Last integrator `dev` push was `2026-12-07T00:39:30-05:00` (`a3431505`). Do NOT push `dev` again before `2026-12-07T02:39:30-05:00`. Only run `swarm.mjs merged` AFTER pushing to `origin/dev`.
- **Owner decisions (`2026-12-07`, Ojas)**:
  - **No Blender** anywhere in FolkTown.
  - **Vex 2.0 ordering (`T-0007`)**: Wait for Ojas's Wang/Lilly/Niswonger/H6 collision re-bakes on `dev` (Wang landed at `614e0f68`; Lilly & Niswonger/H6 still pending), then rebase/merge `T-0007` + its bake on top of them.
  - **Ojas active files**: see `.swarm/DECISIONS.md`.
  - **KTX2** stays opt-in for now.
- **Shared server limits (`data.cs.purdue.edu`)**: Always prefix Node/Rust/Vite/Vitest commands with:
  `MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2048"`

## How to build / run / test
```sh
SWARM_AGENT=ft-integrator SWARM_ROLE=integrator node tools/swarm/swarm.mjs status
MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2048" nice -n 10 pnpm -r --workspace-concurrency=1 typecheck
MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2048" nice -n 10 pnpm --filter @folktown/saltline build
MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2048" nice -n 10 node tools/cpu-check.mjs
```
