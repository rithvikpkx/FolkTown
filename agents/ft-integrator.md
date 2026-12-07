<!-- updated 2026-12-07T08:30:49Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T03:30:30-05:00

## Current state & branch
- Role: `integrator` (`SWARM_AGENT=ft-integrator SWARM_ROLE=integrator`)
- Workspace branch: `integrate` (`9aecefe1`), 3 merge commits ahead of `origin/dev` (`6c38afdd`).
- **Current world id on `dev`**: `a8e9df6b…` (colliders unchanged since Ojas's Wang interior + re-bake at `614e0f68`).
- **Last `dev` push by integrator**: `2026-12-07T02:58:00-05:00` (`6c38afdd`, Swarm batch 2: 6 tasks).
- **Next `dev` push eligible at**: `>= 2026-12-07T04:58:00-05:00` (2-hour Vercel deploy budget cooldown).
- **Unpushed tasks verified & staged on `integrate` for Batch 3** (in merge order):
  1. `T-0006` (`origin/task/T-0006-quality-auto-detect-pixel-caps-light-pool` @ `b9688584`, merge `a630fa6492371bb1b55a6eb895c6b962f5b931d9`, `V-PERF-001`, `V-PERF-021`, `V-PERF-023`, `needs_gpu: true`, colliders unchanged).
  2. `T-0011` (`origin/task/T-0011-crash-safe-room-checkpoints` @ `a513e596`, merge `a63a7ae86e8392ee2eb7a2a07d1bdd03c281a890`, `V-NET-039`, `V-OPS-009`, `needs_gpu: false`, colliders unchanged).
  3. `T-0009` (`origin/task/T-0009-weapon-roster-falloff-ttk` @ `8bc76767`, merge `9aecefe1b7fadc820f2b48959179edd353e5e82b`, `V-WPN-001`, `V-WPN-008`, `V-WPN-009`, `V-WPN-018`, `V-WPN-029`, `needs_gpu: false`, colliders unchanged).
  *(All 3 kept in `review` until `integrate` is pushed to `origin/dev` at `>= 04:58:00 EST`.)*

## Done
- Reviewed, merged (`--no-ff`, `9aecefe1b7fadc820f2b48959179edd353e5e82b`), and verified **T-0009** onto local `integrate` on top of `T-0006` + `T-0011`:
  - `biome check` & `pnpm -r typecheck`: PASS.
  - `roster.test.ts` (5/5), `weapons-rig.test.ts` (10/10), and all `packages/saltline/test` suites (`15/15` files): PASS.
  - `@folktown/saltline build`, `node tools/compliance-scan.mjs`, and `node tools/cpu-check.mjs` (`28/28`): PASS.
- Noted verification & Batch 3 staging on `T-0009`.
- Earlier: pushed Batch 1 (`T-0001` @ `a3431505`) and Batch 2 (`T-0003`, `T-0017`, `T-0002`, `T-0018`, `T-0005`, `T-0004` @ `6c38afdd`) — 7 tasks merged (`26` V-IDs `MERGED`); staged `T-0006` (`a630fa64`) and `T-0011` (`a63a7ae8`).

## Next steps (on next loop wakeup)
1. Sync: `git fetch origin` and `SWARM_AGENT=ft-integrator SWARM_ROLE=integrator node tools/swarm/swarm.mjs status`.
2. Check if `origin/dev` moved beyond `6c38afdd` (e.g. Ojas's Lilly / Niswonger / H6 re-bakes):
   - If `origin/dev` moved, reset `integrate` to `origin/dev` (`git checkout -B integrate origin/dev`), re-merge (`--no-ff`) all staged Batch 3 branches in order (`T-0006`, `T-0011`, `T-0009`, etc.), update their new merge SHAs here, and re-run checks.
3. Check `.swarm/tasks/review/` for any `review` tasks NOT YET staged on `integrate` (anything other than `T-0006`, `T-0011`, `T-0009`):
   - Check `DECISIONS.md` and `AGENTS.md` compliance (**hold `T-0007` vex 2.0 until Ojas finishes pushing Wang + Lilly + Niswonger/H6 collision re-bakes on `origin/dev`**; **reject competing room-kit implementations** per Ojas's `DECISIONS.md` note on `tools/plans/` & `src/campus/roomkit/`; no Blender; no reserved Ojas files; KTX2 opt-in).
   - Merge `--no-ff` onto `integrate` and run verification gate. On failure, `git reset --hard <pre-merge-sha>` and `swarm.mjs reject T-NNNN "<trimmed error>"`.
   - On pass before `04:58:00-05:00`: add to staged Batch 3 list above and `swarm.mjs note T-NNNN "verified on local integrate @ <sha>; staged for Swarm batch 3 push to dev (>= 04:58:00 EST)"`.
4. Once current local time is `>= 2026-12-07T04:58:00-05:00` AND at least 1 task is staged on `integrate`:
   - Re-bake once with `node tools/net/collision-bake-node.mjs` if colliders changed, run final full `vitest` check, update `docs/build-status.md`, `git push origin integrate:dev`, run `swarm.mjs merged T-NNNN --sha <merge-sha>` for EVERY task in Batch 3, and `swarm.mjs log`.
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
```
