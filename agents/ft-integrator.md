<!-- updated 2026-12-07T06:37:33Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T01:36:30-05:00

## Current state & branch
- Role: `integrator` (`SWARM_AGENT=ft-integrator SWARM_ROLE=integrator`)
- Workspace branch: `integrate` (`dc63b16b`), 2 merge commits ahead of `origin/dev` (`614e0f68`).
- **Current world id on `dev`**: `a8e9df6b…` (Ojas's Wang interior + re-bake at `614e0f68`).
- **Last `dev` push by integrator**: `2026-12-07T00:39:30-05:00` (`a3431505`, Swarm batch 1: `T-0001`).
- **Next `dev` push eligible at**: `>= 2026-12-07T02:39:30-05:00` (2-hour Vercel deploy budget cooldown).
- **Unpushed tasks verified & staged on `integrate` for Batch 2**:
  1. `T-0003` (`origin/task/T-0003-one-command-pnpm-verify-perf-runner` @ `ca43b4e0`, merge `1c54d069111a4557e235ac03375dbb7c45a20b50`, `V-PERF-005..007`, `needs_gpu: true`, colliders unchanged).
  2. `T-0017` (`origin/task/T-0017-fix-cpu-test-gate-flakes-and-linux-x86-64` @ `b921ade5`, merge `dc63b16baecab89745296928ccc3415f8552d5e0`, `V-DONE-007`, `V-NET-017`, `needs_gpu: false`, colliders unchanged).
  *(Both kept in `review` until `integrate` is pushed to `origin/dev` at `>= 02:39:30 EST`.)*
- Review queue: `2` tasks (`T-0003`, `T-0017` — both already staged); active claims: `T-0002` (`ft-worker-2`), `T-0018` (`ft-worker-1`).

## Done
- Reviewed, merged (`--no-ff`, `dc63b16baecab89745296928ccc3415f8552d5e0`), and verified **T-0017** on top of `T-0003` on `integrate`:
  - `biome check` & `pnpm -r typecheck`: PASS.
  - **Unfiltered** full `vitest` suite: **73/73 files PASS** (`runtime.test.ts`, `determinism.test.ts` 15/15, `follow-site.test.ts` 23/23 all 100% green on Linux `x86_64`!).
  - `@folktown/saltline build` + `node tools/cpu-check.mjs`: **28/28 PASS** (`230/230` hotspots).
- Noted verification & Batch 2 staging on `T-0017` via `swarm.mjs note`.

## Next steps (on next loop wakeup)
1. Sync: `git fetch origin` and `SWARM_AGENT=ft-integrator SWARM_ROLE=integrator node tools/swarm/swarm.mjs status`.
2. Check if `origin/dev` moved beyond `614e0f68` (e.g. Ojas's Lilly / Niswonger / H6 re-bakes):
   - If `origin/dev` moved, reset `integrate` to `origin/dev` (`git checkout -B integrate origin/dev`), re-merge (`--no-ff`) all staged Batch 2 branches in order (`origin/task/T-0003-one-command-pnpm-verify-perf-runner`, `origin/task/T-0017-fix-cpu-test-gate-flakes-and-linux-x86-64`, etc.), update their new merge SHAs here, and re-run checks.
3. Check `.swarm/tasks/review/` for any `review` tasks NOT YET staged on `integrate` (anything other than `T-0003` and `T-0017`):
   - Check `DECISIONS.md` and `AGENTS.md` compliance (**hold `T-0007` vex 2.0 until Ojas finishes pushing Wang + Lilly + Niswonger/H6 collision re-bakes on `origin/dev`**; no Blender; no reserved Ojas files; KTX2 opt-in).
   - Merge `--no-ff` onto `integrate` and run full unfiltered verification gate (`pnpm -r typecheck`, `vitest run --maxWorkers=2`, `saltline build`, `cpu-check.mjs`). On failure, `git reset --hard <pre-merge-sha>` and `swarm.mjs reject T-NNNN "<trimmed error>"`.
   - On pass before `02:39:30-05:00`: add to staged Batch 2 list above and `swarm.mjs note T-NNNN "verified on local integrate @ <sha>; staged for Swarm batch 2 push to dev (>= 02:39:30 EST)"`.
4. Once current local time is `>= 2026-12-07T02:39:30-05:00` AND at least 1 task is staged on `integrate`:
   - Re-bake once if colliders changed, update `docs/build-status.md`, `git push origin integrate:dev`, run `swarm.mjs merged T-NNNN --sha <merge-sha>` for EVERY task in Batch 2, and `swarm.mjs log`.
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
MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2048" nice -n 10 pnpm exec vitest run --maxWorkers=2
MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2048" nice -n 10 pnpm --filter @folktown/saltline build
MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2048" nice -n 10 node tools/cpu-check.mjs
```
