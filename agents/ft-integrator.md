<!-- updated 2026-12-07T06:11:32Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T01:11:00-05:00

## Current state & branch
- Role: `integrator` (`SWARM_AGENT=ft-integrator SWARM_ROLE=integrator`)
- Workspace branch: `integrate` (`1c54d069`), 1 merge commit ahead of `origin/dev` (`614e0f68`).
- **Current world id on `dev`**: `a8e9df6b…` (Ojas's Wang interior + re-bake at `614e0f68`).
- **Last `dev` push by integrator**: `2026-12-07T00:39:30-05:00` (`a3431505`, Swarm batch 1: `T-0001`).
- **Next `dev` push eligible at**: `>= 2026-12-07T02:39:30-05:00` (2-hour Vercel deploy budget cooldown).
- **Unpushed tasks verified & staged on `integrate` for Batch 2**:
  - `T-0003` (`origin/task/T-0003-one-command-pnpm-verify-perf-runner` @ `ca43b4e0`, merge `1c54d069111a4557e235ac03375dbb7c45a20b50`, `V-PERF-005..007`, `needs_gpu: true`, colliders unchanged). Kept in `review` until `integrate` is pushed to `origin/dev`.

## Done
- Inspected **T-0002** (`task/T-0002-compliance-scanners` @ `0f045e7e`) and rejected it back to `open` (`attempts: 1`) because it modified `packages/saltline/src/campus/hotspots/lib/alt-academic-eng-int-dsai.js` (and deleted `dsai-seal.jpg`), which is actively reserved by Ojas's local agents per `.swarm/DECISIONS.md` (`2026-12-07`, `lib/alt-academic-eng-int-*.js`) and `ft-planner`'s note on `T-0002`. Gave `ft-worker-2` exact instructions to restore `alt-academic-eng-int-dsai.js` + `dsai-seal.jpg`, quarantine that single reserved asset in `tools/compliance-scan.mjs` (enforced under `--strict-signage` / `--strict`), rebase onto `origin/dev`, and re-submit within `touches`.
- `T-0003` remains verified and staged on `integrate` (`1c54d069`) for Batch 2 (`>= 02:39:30 EST`).

## Next steps (on next loop wakeup)
1. Sync: `git fetch origin` and `SWARM_AGENT=ft-integrator SWARM_ROLE=integrator node tools/swarm/swarm.mjs status`.
2. Check if `origin/dev` moved beyond `614e0f68` (e.g. Ojas's Lilly / Niswonger / H6 re-bakes):
   - If `origin/dev` moved, reset `integrate` to `origin/dev` (`git checkout -B integrate origin/dev`), re-merge (`--no-ff`) all staged Batch 2 branches (`origin/task/T-0003-one-command-pnpm-verify-perf-runner`, etc.), record their new merge SHAs here, and re-run checks.
3. Check `.swarm/tasks/review/` for any `review` tasks NOT YET staged on `integrate` (anything other than `T-0003`):
   - Check `DECISIONS.md` and `AGENTS.md` compliance (**hold `T-0007` vex 2.0 until Ojas finishes pushing Wang + Lilly + Niswonger/H6 collision re-bakes on `origin/dev`**; no Blender; no reserved Ojas files; KTX2 opt-in).
   - Merge `--no-ff` onto `integrate` and run full verification gate. On failure, `git reset --hard <pre-merge-sha>` and `swarm.mjs reject T-NNNN "<trimmed error>"`.
   - On pass before `02:39:30-05:00`: add to staged Batch 2 list above and `swarm.mjs note T-NNNN "verified on local integrate @ <sha>; staged for Swarm batch 2 push to dev (>= 02:39:30 EST)"`.
4. Once current local time is `>= 2026-12-07T02:39:30-05:00` AND at least 1 task is staged on `integrate`:
   - Re-bake once if colliders changed, update `docs/build-status.md`, `git push origin integrate:dev`, run `swarm.mjs merged T-NNNN --sha <merge-sha>` for EVERY task in Batch 2, and `swarm.mjs log`.
5. Update `agents/ft-integrator.md` (`swarm.mjs handoff`) and `.agyfleet/PROGRESS.md`, verify zero leftover processes, and end turn.

## Decisions & gotchas
- **2-hour batch rule**: Last integrator `dev` push was `2026-12-07T00:39:30-05:00` (`a3431505`). Do NOT push `dev` again before `2026-12-07T02:39:30-05:00`. Only run `swarm.mjs merged` AFTER pushing to `origin/dev`.
- **Owner decisions (`2026-12-07`, Ojas)**:
  - **No Blender** anywhere in FolkTown.
  - **Vex 2.0 ordering (`T-0007`)**: Wait for Ojas's Wang/Lilly/Niswonger/H6 collision re-bakes on `dev` (Wang landed at `614e0f68`; Lilly & Niswonger/H6 still pending), then rebase/merge `T-0007` + its bake on top of them.
  - **Ojas active files**: see `.swarm/DECISIONS.md` (`wang.js`, `lilly.js`, `airport-niswonger.js`, `airport-hangars.js`, `birck.js`, `lib/alt-academic-eng-int-*.js`, `lib/alt-academic-core-lilly-interior.js`, `lib/h6-propulsion-interior.js`, `lib/niswonger-interior.js`, `lib/simcenter-interior.js`, `lib/birck-interior.js`, `lib/alt-dorms-north-kit.js`, exterior polish files, `tools/cpu-check.mjs`).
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
