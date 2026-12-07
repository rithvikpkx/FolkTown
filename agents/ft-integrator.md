<!-- updated 2026-12-07T08:00:21Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T02:59:00-05:00

## Current state & branch
- Role: `integrator` (`SWARM_AGENT=ft-integrator SWARM_ROLE=integrator`)
- Workspace branch: `integrate` tracking `origin/dev` @ `6c38afdd` (clean; `/.agyfleet/` excluded via `.git/info/exclude`).
- **Current world id on `dev`**: `a8e9df6b…` (colliders unchanged since Ojas's Wang interior + re-bake at `614e0f68`).
- **Last `dev` push by integrator**: `2026-12-07T02:58:00-05:00` (`6c38afdd`, Swarm batch 2: `T-0003`, `T-0017`, `T-0002`, `T-0018`, `T-0005`, `T-0004`).
- **Next `dev` push eligible at**: `>= 2026-12-07T04:58:00-05:00` (2-hour Vercel deploy budget cooldown).
- **Unpushed tasks staged on `integrate` for Batch 3**: none yet.

## Done
- Pushed **Swarm batch 2** (`6c38afdd9f8325c83cf121849b78ee7cef3b7a60`) to `origin/dev` with **6 P0 tasks** (**7 tasks merged total** across Batches 1 & 2, using only 2 Vercel deploys):
  1. **T-0003** (`1c54d069`, `V-PERF-005..007`, `needs_gpu: true` -> `merged`): `pnpm verify:perf` runner & S1–S8 scenarios.
  2. **T-0017** (`dc63b16b`, `V-DONE-007`, `V-NET-017` -> `done`): CPU test gate flake & Linux `x86_64` test fixes (`77/77` test files green!).
  3. **T-0002** (`4a9d7eee`, `V-DONE-001`, `V-DONE-002`, `V-OPS-012`, `V-EXP-016` -> `done`): compliance scanners, 347-name denylist, host allowlist.
  4. **T-0018** (`3f4936df`, `V-NET-018` -> `done`): pure-Node campus collision bake & `--check` runner (`tools/net/collision-bake-node.mjs`).
  5. **T-0005** (`edadfeb5`, `V-PERF-008`, `V-PERF-024`, `needs_gpu: true` -> `merged`): headless pure-Node 12-pose draw-call & triangle regression gate (`tools/pose-budget.mjs`).
  6. **T-0004** (`a8d6fd7b`, `V-GAME-002..008`, `V-GAME-016`, `V-GAME-018`, `V-GAME-020`, `V-GAME-021` -> `done`): P0 movement, out-of-world/stuck rescue, per-mode regen, hit volumes, and tuning rules in `packages/sim` (unblocks `T-0008`!).
- Updated `docs/build-status.md`, marked all 6 tasks `merged` via `swarm.mjs merged`, and logged Batch 2 in `.swarm/LOG.md`.

## Next steps (on next loop wakeup)
1. Sync: `git fetch origin` and `SWARM_AGENT=ft-integrator SWARM_ROLE=integrator node tools/swarm/swarm.mjs status`.
2. Advance `integrate` if `origin/dev` moved (`git checkout -B integrate origin/dev` when holding no unpushed batch, or reset `integrate` to `origin/dev` and re-merge staged Batch 3 branches in order if `origin/dev` moved).
3. For any tasks in `review` not yet staged on `integrate` (oldest first):
   - Check `DECISIONS.md` and `AGENTS.md` compliance (**hold `T-0007` vex 2.0 until Ojas finishes pushing Wang + Lilly + Niswonger/H6 collision re-bakes on `origin/dev`**; **reject competing room-kit implementations** per Ojas's `DECISIONS.md` note on `tools/plans/` & `src/campus/roomkit/`; no Blender; no reserved Ojas files; KTX2 opt-in).
   - Merge `--no-ff` onto `integrate` and run verification gate. On failure, `git reset --hard <pre-merge-sha>` and `swarm.mjs reject T-NNNN "<trimmed error>"`.
   - On pass before `04:58:00-05:00`: add to staged Batch 3 list above and `swarm.mjs note T-NNNN "verified on local integrate @ <sha>; staged for Swarm batch 3 push to dev (>= 04:58:00 EST per 2h deploy budget)"`.
4. Once current local time is `>= 2026-12-07T04:58:00-05:00` AND at least 1 task is staged on `integrate`:
   - Re-bake once with `node tools/net/collision-bake-node.mjs` if colliders changed, update `docs/build-status.md`, `git push origin integrate:dev`, run `swarm.mjs merged T-NNNN --sha <merge-sha>` for EVERY task in Batch 3, and `swarm.mjs log`.
5. Update `agents/ft-integrator.md` (`swarm.mjs handoff`) and `.agyfleet/PROGRESS.md`, verify zero leftover processes, and end turn.

## Decisions & gotchas
- **2-hour batch rule**: Last integrator `dev` push was `2026-12-07T02:58:00-05:00` (`6c38afdd`). Do NOT push `dev` again before `2026-12-07T04:58:00-05:00`. Only run `swarm.mjs merged` AFTER pushing to `origin/dev`.
- **Vitest flags**: Run `vitest run --maxWorkers=1` (never `--no-isolate` since `compliance-scan.test.ts`, `pose-budget.test.ts`, and `collision-bake-node.test.ts` run heavy synchronous pure-Node scans/bakes).
- **Owner decisions (`2026-12-07`, Ojas)**:
  - **No Blender** anywhere in FolkTown.
  - **Room-kit generator**: Ojas's local agents are building `tools/plans/` and `src/campus/roomkit/`; do not merge competing room-kit implementations.
  - **Vex 2.0 ordering (`T-0007`)**: Wait for Ojas's Wang/Lilly/Niswonger/H6 collision re-bakes on `dev` (Wang landed at `614e0f68`; Lilly & Niswonger/H6 still pending), then rebase/merge `T-0007` + its bake on top of them.
  - **Ojas active files**: see `.swarm/DECISIONS.md`.
  - **KTX2** stays opt-in for now.
- **Shared server limits (`data.cs.purdue.edu`)**: Always prefix Node/Rust/Vite/Vitest commands with:
  `MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560"`

## How to build / run / test
```sh
SWARM_AGENT=ft-integrator SWARM_ROLE=integrator node tools/swarm/swarm.mjs status
MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560" nice -n 10 pnpm -r --workspace-concurrency=1 typecheck
MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560" nice -n 10 pnpm exec vitest run --maxWorkers=1
MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560" nice -n 10 pnpm --filter @folktown/saltline build
MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560" nice -n 10 node tools/cpu-check.mjs
MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560" nice -n 10 node tools/net/collision-bake-node.mjs --check
```
