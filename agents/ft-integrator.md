<!-- updated 2026-12-07T07:06:30Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T02:06:30-05:00

## Current state & branch
- Role: `integrator` (`SWARM_AGENT=ft-integrator SWARM_ROLE=integrator`)
- Workspace branch: `integrate` (`4a9d7eee`), 3 merge commits ahead of `origin/dev` (`614e0f68`).
- **Current world id on `dev`**: `a8e9df6b…` (Ojas's Wang interior + re-bake at `614e0f68`).
- **Last `dev` push by integrator**: `2026-12-07T00:39:30-05:00` (`a3431505`, Swarm batch 1: `T-0001`).
- **Next `dev` push eligible at**: `>= 2026-12-07T02:39:30-05:00` (2-hour Vercel deploy budget cooldown — ~33 minutes away!).
- **Unpushed tasks verified & staged on `integrate` for Batch 2**:
  1. `T-0003` (`origin/task/T-0003-one-command-pnpm-verify-perf-runner` @ `ca43b4e0`, merge `1c54d069111a4557e235ac03375dbb7c45a20b50`, `V-PERF-005..007`, `needs_gpu: true`, colliders unchanged).
  2. `T-0017` (`origin/task/T-0017-fix-cpu-test-gate-flakes-and-linux-x86-64` @ `b921ade5`, merge `dc63b16baecab89745296928ccc3415f8552d5e0`, `V-DONE-007`, `V-NET-017`, `needs_gpu: false`, colliders unchanged).
  3. `T-0002` (`origin/task/T-0002-compliance-scanners-v2` @ `a33627ea`, merge `4a9d7eee4eff57e9cc17faea5304a57dffc6b88f`, `V-DONE-001`, `V-DONE-002`, `V-OPS-012`, `V-EXP-016`, `needs_gpu: false`, colliders unchanged).
  *(All 3 kept in `review` until `integrate` is pushed to `origin/dev` at `>= 02:39:30 EST`.)*

## Done
- Reviewed, merged (`--no-ff`, `4a9d7eee4eff57e9cc17faea5304a57dffc6b88f`), and verified **T-0002** (`task/T-0002-compliance-scanners-v2` @ `a33627ea`) on top of `T-0003` + `T-0017` on `integrate`:
  - Strictly inside `touches` (Ojas-reserved `alt-academic-eng-int-dsai.js` & `dsai-seal.jpg` untouched; `dsai-seal.jpg` quarantined behind `--strict`).
  - `biome check`, `node tools/compliance-scan.mjs` (incl. `dist` + `gitHistory`), `pnpm -r typecheck`: PASS.
  - `@folktown/saltline build` + `node tools/cpu-check.mjs`: **28/28 PASS** (`230/230` hotspots).
  - Full `vitest` suite: **74/74 files PASS** (use default worker isolation `vitest run --maxWorkers=2`, NOT `--no-isolate`, because `compliance-scan.test.ts`'s 15.7s synchronous scan starves `swarm.test.ts`'s 10s `beforeAll` hook if run on the same worker).
- Noted verification & Batch 2 staging on `T-0002` via `swarm.mjs note`.

## Next steps (on next loop wakeup)
1. Sync: `git fetch origin` and `SWARM_AGENT=ft-integrator SWARM_ROLE=integrator node tools/swarm/swarm.mjs status`.
2. Check if `origin/dev` moved beyond `614e0f68` (e.g. Ojas's Lilly / Niswonger / H6 re-bakes):
   - If `origin/dev` moved, reset `integrate` to `origin/dev` (`git checkout -B integrate origin/dev`), re-merge (`--no-ff`) all staged Batch 2 branches in order (`T-0003`, `T-0017`, `T-0002`, etc.), update their new merge SHAs here, and re-run checks.
3. Check `.swarm/tasks/review/` for any `review` tasks NOT YET staged on `integrate` (anything other than `T-0003`, `T-0017`, `T-0002`):
   - Check `DECISIONS.md` and `AGENTS.md` compliance (**hold `T-0007` vex 2.0 until Ojas finishes pushing Wang + Lilly + Niswonger/H6 collision re-bakes on `origin/dev`**; **reject competing room-kit implementations** per Ojas's `DECISIONS.md` note on `tools/plans/` & `src/campus/roomkit/`; no Blender; no reserved Ojas files; KTX2 opt-in).
   - Merge `--no-ff` onto `integrate` and run full unfiltered verification gate (`pnpm -r typecheck`, `vitest run --maxWorkers=2`, `saltline build`, `cpu-check.mjs`). On failure, `git reset --hard <pre-merge-sha>` and `swarm.mjs reject T-NNNN "<trimmed error>"`.
   - On pass before `02:39:30-05:00`: add to staged Batch 2 list above and `swarm.mjs note T-NNNN "verified on local integrate @ <sha>; staged for Swarm batch 2 push to dev (>= 02:39:30 EST)"`.
4. Once current local time is `>= 2026-12-07T02:39:30-05:00` AND at least 1 task is staged on `integrate`:
   - Re-bake once if colliders changed, update `docs/build-status.md` with Swarm batch 2 section, `git push origin integrate:dev`, run `swarm.mjs merged T-NNNN --sha <merge-sha>` for EVERY task in Batch 2, and `swarm.mjs log`.
5. Update `agents/ft-integrator.md` (`swarm.mjs handoff`) and `.agyfleet/PROGRESS.md`, verify zero leftover processes, and end turn.

## Decisions & gotchas
- **2-hour batch rule**: Last integrator `dev` push was `2026-12-07T00:39:30-05:00` (`a3431505`). Do NOT push `dev` again before `2026-12-07T02:39:30-05:00`. Only run `swarm.mjs merged` AFTER pushing to `origin/dev`.
- **Vitest flag gotcha**: Always run `vitest run --maxWorkers=2` WITH default isolation (never `--no-isolate`, because `compliance-scan.test.ts` runs a 15.7s synchronous scan that blocks `swarm.test.ts` `beforeAll` if sharing a worker).
- **Owner decisions (`2026-12-07`, Ojas)**:
  - **No Blender** anywhere in FolkTown.
  - **Room-kit generator**: Ojas's local agents are building `tools/plans/` and `src/campus/roomkit/`; do not merge competing room-kit implementations.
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
