<!-- updated 2026-12-07T08:05:43Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T03:06:00-05:00

## Current task & branch
- Claimed task: none (`T-0011` submitted to `review` on `task/T-0011-crash-safe-room-checkpoints` @ `a513e596a9aeea768a9fc0b6eaa68a7c9ed0b807`; `T-0004` in `review` on `task/T-0004-p0-movement-rescue-tuning` @ `f5fe0bab2e4a46dc166a8f0addea4780c1ea7186`; `T-0002` `done`).
- Workspace branch: `task/T-0011-crash-safe-room-checkpoints` (clean, pushed to `origin`).

## Done
- **T-0011 (`[V-NET-039, V-OPS-009]`)** — implemented on `task/T-0011-crash-safe-room-checkpoints` @ `a513e596a9aeea768a9fc0b6eaa68a7c9ed0b807`:
  - `packages/server/src/statefile.ts`: added non-blocking atomic `writeStateFileAsync` (`<file>.<pid>.tmp` mode `0o600` -> `fh.sync()` -> `rename` -> `syncFolderAsync`) and `dropStateFile` (safely removes regular `rooms-state.json` when all human seats empty without touching `.used`, folders, or symlinks).
  - `packages/server/src/server.ts`: added `STATE_CHECKPOINT_MS = 10_000` (`10 s`), `ServerOptions.checkpointIntervalMs`, `RunningServer.checkpoint()`, and single-flight periodic `every(clock, checkpointIntervalMs, ...)` checkpointing cleared on `drain()` (awaiting any in-flight checkpoint before writing final synchronous drain state).
  - `packages/server/test/statefile.test.ts`: added 4 new tests (60 total) covering `writeStateFileAsync`/`dropStateFile`, 8-full-room (`8 × 16 = 128` seats) serialization benchmark (`< 1 ms` on event loop), `10 s` clock-driven checkpoint updates + stale-checkpoint cleanup after all seats empty, and a real OS `SIGKILL` (`kill -9`) child-process crash test restoring 4 active rooms (8 players, codes, privacy, modes, teams, and scores) with `60 s` seat holds (`RESTORE_HOLD_MS`).
  - Verified: Biome `0` warnings, `pnpm -r typecheck` green, `statefile.test.ts` (60/60) + `http.test.ts` (27/27) + `rooms.test.ts` (68/68) + `connection`/`metrics`/`config`/`ticker` all green, `cpu-check --only=terrain,physics` 22/22 green.
- **T-0004 (`[V-GAME-002..008, V-GAME-016, V-GAME-018, V-GAME-020, V-GAME-021]`)** — in `review` on `task/T-0004-p0-movement-rescue-tuning` @ `f5fe0bab`.
- **T-0002 (`[V-DONE-001, V-DONE-002, V-OPS-012, V-EXP-016]`)** — merged/done.

## Next steps
1. Run `git fetch origin` and `SWARM_AGENT=ft-worker-2 SWARM_ROLE=worker node tools/swarm/swarm.mjs status` + `next`.
2. Inspect top claimable P0 CPU tasks (or any integrator feedback) and claim the next task (`swarm.mjs claim T-NNNN`).
3. Cut `task/T-NNNN-<slug>` from `origin/dev`, implement strictly within `touches`, verify, push, mark `ready`, and write handoff.

## Decisions & gotchas
- **Owner decisions (`DECISIONS.md`, 2026-12-07, Ojas)**:
  - Do NOT use Blender at all in FolkTown.
  - Do NOT touch Ojas's actively reserved files in `packages/saltline/src/campus/hotspots/*` or `tools/cpu-check.mjs`.
- **Push policy (`.swarm/README.md`)**: Push ONLY `task/*` branches and `swarm` (via `swarm.mjs`). Never push `dev`, `main`, or `agy/*`. Never force-push.
- **Resource limits on `data.cs.purdue.edu`**: Always prefix build/test commands with `MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2048"`.

## How to build / run / test
```sh
LIM='MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2048"'
SWARM_AGENT=ft-worker-2 SWARM_ROLE=worker node tools/swarm/swarm.mjs status
SWARM_AGENT=ft-worker-2 SWARM_ROLE=worker node tools/swarm/swarm.mjs next
eval $LIM nice -n 10 pnpm -r --workspace-concurrency=1 typecheck
eval $LIM nice -n 10 pnpm exec vitest run packages/server/test/statefile.test.ts --maxWorkers=1
eval $LIM nice -n 10 node tools/cpu-check.mjs --only=terrain,physics
```
