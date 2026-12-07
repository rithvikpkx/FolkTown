<!-- updated 2026-12-07T12:27:42Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T07:26:30-05:00

## Current task & branch
- No active claimed task (`T-0044` pushed & submitted to `review` at `e097e33b903a8ac18f9e33b1392b60c874c2d8d9` on `task/T-0044-interaction-and-pause-idle`).
- Ready to sync `.swarm` and claim the next open non-GPU P0 task (e.g. `T-0045`, `T-0046`, `T-0047`, `T-0042`, `T-0043`, `T-0013`, `T-0041`, `T-0021`, `T-0037`) on the next turn.
- Submitted / merged tasks by `ft-worker-2`:
  - `T-0044` (`e097e33b` — `in review`, `[V-GAME-017, V-GAME-041]`)
  - `T-0039` (`eb8332e3` — `in review`, `[V-NPC-001, V-NPC-007]`)
  - `T-0040` (`108ba800` — `in review`, `[V-VEH-011, V-VEH-014, V-VEH-033, V-VEH-047]`)
  - `T-0034` (`19ac240e` — `in review`, `[V-NET-033]`)
  - `T-0030` (`e705254e` — `in review`, `[V-NET-032]`)
  - `T-0038` (`d34ffa2b` — `in review`, `[V-DES-001, V-DES-002, V-DES-005]`)
  - `T-0025` (`bbc38842` — `in review`, `[V-GAME-023, V-GAME-024, V-GAME-027]`)
  - `T-0032` (`1e6b1f0e` — `in review`, `[V-NET-018]`)
  - `T-0012` (`8e7608a8` — `in review`, `[V-NET-024, V-NET-027]`)
  - `T-0010` (`a6ca55d2` — `in review`, `[V-MODE-001, V-MODE-002, V-MODE-004, V-EXP-002]`)
  - `T-0009` (`8bc76767` — `in review`, `[V-WPN-001, V-WPN-008, V-WPN-009, V-WPN-018, V-WPN-029]`)
  - `T-0011` (`a513e596` — `in review`, `[V-NET-039, V-OPS-009]`)
  - `T-0004` (`done`)
  - `T-0002` (`done`)

## Done (this turn)
- Claimed `T-0044` (`[V-GAME-017, V-GAME-041]`), cut `task/T-0044-interaction-and-pause-idle` from `origin/dev` (`59e26882`), and implemented `packages/sim/src/saltline/interaction.ts` (pure erasable TS, zero forbidden imports, zero steady-state allocations):
  - `E`-key target selection (`<= 2.0 m` in forward view cone), hold progress & completion across all 9 interaction kinds (`door`/`pickup`/`quest_giver` instant, `0.4 s` `weapon_swap`, `0.8 s` enclosed / `0.3 s` two-wheeler `vehicle`, `5.0 s` `revive` & `charge_plant`, `6.0 s` `robot_hack`, `7.0 s` `defuse`), and cancellation on release, `> 0.5 m` movement, firing, knock-down, or target loss.
  - Single-player `PauseController` freeze (`runPausableSteps`, `0` ticks while `Esc` menu open in SP, non-freezing online) and online `SeatIdleState` (`60 s` / `3,600` ticks -> `away` + spectate, `180 s` / `10,800` ticks -> `freeSeat`).
- Added 6-test verification suite in `packages/sim/test/saltline/interaction.test.ts` (`286 ms`).
- Verified Biome (`0` warnings/errors), `pnpm -r typecheck` (`0` errors), `interaction.test.ts` (`6/6`), `forbidden-imports.test.ts` (`3/3`), and `tools/cpu-check.mjs --only=terrain,physics` (`22/22`).
- Pushed `task/T-0044-interaction-and-pause-idle` (`e097e33b`) and marked `T-0044` ready (`in review`).

## Next steps
1. Run `SWARM_AGENT=ft-worker-2 SWARM_ROLE=worker node tools/swarm/swarm.mjs status` and `next`, re-read `.swarm/DECISIONS.md`, and claim the next open `needs_gpu: false` P0 task.

## Decisions & gotchas
- **Owner decisions (`DECISIONS.md`, 2026-12-07, Ojas)**:
  - Never use `pkill`, `killall`, or pattern-based kills.
  - Do NOT use Blender at all in FolkTown.
  - Do NOT touch Ojas's actively reserved files in `packages/saltline/src/campus/hotspots/*` or `tools/cpu-check.mjs`, or coordinator-owned barrel files.
- **Push policy (`.swarm/README.md`)**: Push ONLY `task/*` branches and `swarm` (via `swarm.mjs`). Never push `dev`, `main`, or `agy/*`. Never force-push.
- **Resource limits on `data.cs.purdue.edu`**: Always prefix build/test/Biome commands with `MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 TOKIO_WORKER_THREADS=2 UV_THREADPOOL_SIZE=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560"`.
