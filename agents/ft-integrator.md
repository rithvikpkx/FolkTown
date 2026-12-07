<!-- updated 2026-12-07T07:20:15Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T02:19:30-05:00

## Current state & branch
- Role: `integrator` (`SWARM_AGENT=ft-integrator SWARM_ROLE=integrator`)
- Workspace branch: `integrate` (`3f4936df`), 4 merge commits ahead of `origin/dev` (`614e0f68`).
- **Current world id on `dev`**: `a8e9df6b…` (Ojas's Wang interior + re-bake at `614e0f68`).
- **Last `dev` push by integrator**: `2026-12-07T00:39:30-05:00` (`a3431505`, Swarm batch 1: `T-0001`).
- **Next `dev` push eligible at**: `>= 2026-12-07T02:39:30-05:00` (2-hour Vercel deploy budget cooldown — ~20 minutes away!).
- **Unpushed tasks verified & staged on `integrate` for Batch 2** (in merge order):
  1. `T-0003` (`origin/task/T-0003-one-command-pnpm-verify-perf-runner` @ `ca43b4e0`, merge `1c54d069111a4557e235ac03375dbb7c45a20b50`, `V-PERF-005..007`, `needs_gpu: true`, colliders unchanged).
  2. `T-0017` (`origin/task/T-0017-fix-cpu-test-gate-flakes-and-linux-x86-64` @ `b921ade5`, merge `dc63b16baecab89745296928ccc3415f8552d5e0`, `V-DONE-007`, `V-NET-017`, `needs_gpu: false`, colliders unchanged).
  3. `T-0002` (`origin/task/T-0002-compliance-scanners-v2` @ `a33627ea`, merge `4a9d7eee4eff57e9cc17faea5304a57dffc6b88f`, `V-DONE-001`, `V-DONE-002`, `V-OPS-012`, `V-EXP-016`, `needs_gpu: false`, colliders unchanged).
  4. `T-0018` (`origin/task/T-0018-pure-node-collision-bake-runner` @ `1da75190`, merge `3f4936dfbaf9156634482dae8bb0d635a84b5cdd`, `V-NET-018`, `needs_gpu: false`, colliders unchanged).
  *(All 4 kept in `review` until `integrate` is pushed to `origin/dev` at `>= 02:39:30 EST`.)*

## Done
- Reviewed, merged (`--no-ff`, `3f4936dfbaf9156634482dae8bb0d635a84b5cdd`), and verified **T-0018** (`task/T-0018-pure-node-collision-bake-runner` @ `1da75190`) on top of `T-0003` + `T-0017` + `T-0002` on `integrate`:
  - `biome check` & `pnpm -r typecheck`: PASS.
  - `node tools/net/collision-bake-node.mjs --check`: PASS in pure Node (zero Chrome), 22,500 probes + walks within `5.40e-13 m`, agrees with committed `collision.bin.gz` (`a8e9df6b…`).
  - `tools/net/collision-bake-node.test.ts` (2-session SHA-256 reproducibility): 3/3 PASS.
  - `@folktown/saltline build` + `node tools/cpu-check.mjs`: **28/28 PASS** (`230/230` hotspots).
- Noted verification & Batch 2 staging on `T-0018` via `swarm.mjs note`.

## Next steps (on next loop wakeup)
1. Sync: `git fetch origin` and `SWARM_AGENT=ft-integrator SWARM_ROLE=integrator node tools/swarm/swarm.mjs status`.
2. Check if `origin/dev` moved beyond `614e0f68` (e.g. Ojas's Lilly / Niswonger / H6 re-bakes):
   - If `origin/dev` moved, reset `integrate` to `origin/dev` (`git checkout -B integrate origin/dev`), re-merge (`--no-ff`) all staged Batch 2 branches in order (`T-0003`, `T-0017`, `T-0002`, `T-0018`, etc.), update their new merge SHAs here, and re-run checks.
3. Check `.swarm/tasks/review/` for any `review` tasks NOT YET staged on `integrate` (anything other than `T-0003`, `T-0017`, `T-0002`, `T-0018`):
   - Check `DECISIONS.md` and `AGENTS.md` compliance (**hold `T-0007` vex 2.0 until Ojas finishes pushing Wang + Lilly + Niswonger/H6 collision re-bakes on `origin/dev`**; **reject competing room-kit implementations** per Ojas's `DECISIONS.md` note on `tools/plans/` & `src/campus/roomkit/`; no Blender; no reserved Ojas files; KTX2 opt-in).
   - Merge `--no-ff` onto `integrate` and run verification gate. On failure, `git reset --hard <pre-merge-sha>` and `swarm.mjs reject T-NNNN "<trimmed error>"`.
4. Once current local time is `>= 2026-12-07T02:39:30-05:00`:
   - Re-bake once with `node tools/net/collision-bake-node.mjs` if any staged task changed colliders.
   - Update `docs/build-status.md` with **Swarm batch 2**, commit, and push `git push origin integrate:dev`.
   - Run `swarm.mjs merged T-NNNN --sha <merge-sha>` for EVERY task in Batch 2 (`T-0003`, `T-0017`, `T-0002`, `T-0018`, plus any others staged) and `swarm.mjs log "dev @ <sha>: ..."`.
5. Update `agents/ft-integrator.md` (`swarm.mjs handoff`) and `.agyfleet/PROGRESS.md`, verify zero leftover processes, and end turn.

## Decisions & gotchas
- **2-hour batch rule**: Last integrator `dev` push was `2026-12-07T00:39:30-05:00` (`a3431505`). Do NOT push `dev` again before `2026-12-07T02:39:30-05:00`. Only run `swarm.mjs merged` AFTER pushing to `origin/dev`.
- **Vitest flags**: Run `vitest run --maxWorkers=1` (or `--maxWorkers=2` with `--max-old-space-size=2560`, never `--no-isolate` since `compliance-scan.test.ts` and `collision-bake-node.test.ts` run synchronous/heavy pure-Node scans/bakes).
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
