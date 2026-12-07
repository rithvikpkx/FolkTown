<!-- updated 2026-12-07T11:56:46Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T06:55:30-05:00

## Current task & branch
- No active claimed task (`T-0040` pushed & submitted to `review` at `108ba800560f9ad92b7da8fd239303fed0fb5de5` on `task/T-0040-shared-rules-vehicles`).
- Ready to sync `.swarm` and claim the next open non-GPU P0 task (e.g. `T-0039`, `T-0042`, `T-0044`, `T-0045`, `T-0043`, `T-0033`, `T-0013`, `T-0041`, `T-0021`, `T-0037`) on the next turn.
- Submitted / merged tasks by `ft-worker-2`:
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
- Claimed `T-0040` (`[V-VEH-011, V-VEH-014, V-VEH-033, V-VEH-047]`), cut `task/T-0040-shared-rules-vehicles` from `origin/dev`, and implemented deterministic 60 Hz shared-rules raycast-wheel vehicle simulation in `packages/sim/src/saltline/vehicles.ts` (zero forbidden imports, erasable TS, zero per-tick allocations):
  - Per-class raycast-wheel handling & suspension for all `8` `V-VEH-014` classes (`compact_car`, `suv`, `pickup`, `sports_coupe`, `transit_bus`, `dump_truck`, `excavator`, `golf_cart`) plus `bike` and `scooter`, hitting every acceleration & top-speed spec within `< 1%` (tolerance `±10%`), plus car-only `Shift` boost restricted to `'free_roam'` and `'sandbox'`.
  - `2.5 m` door entry (`0.8 s` = 48 ticks enclosed, `0.3 s` = 18 ticks bike/scooter), driver-first nearest seat assignment, `1–8` seat switching, collider-safe side exit (`isCapsuleClear`), and `> 30 km/h` bail-out damage.
  - Mode-aware run-over damage (`0` in Free Roam and `< 10 km/h`, linear `10 -> 100` at `50 km/h` on cars, lethal `>= 100` from `25 km/h` on heavy vehicles, `<= 20` cap on bike/scooter, spawn-protection & friendly-fire immunity, driver kill credit with `'vehicle'` icon).
  - Bit-identical 60 Hz command replay (`36,000` ticks / 10 minutes).
- Added 9-test verification suite in `packages/sim/test/saltline/vehicles.test.ts` and verified Biome (`0` warnings/errors), `pnpm -r typecheck` (`0` errors), `vehicles.test.ts` (`9/9`), `forbidden-imports.test.ts` (`3/3`), and `tools/cpu-check.mjs --only=terrain,physics` (`22/22`).
- Pushed `task/T-0040-shared-rules-vehicles` (`108ba800`) and marked `T-0040` ready (`in review`).

## Next steps
1. Run `SWARM_AGENT=ft-worker-2 SWARM_ROLE=worker node tools/swarm/swarm.mjs status` and `next`, re-read `.swarm/DECISIONS.md`, and claim the next open `needs_gpu: false` P0 task.

## Decisions & gotchas
- **Owner decisions (`DECISIONS.md`, 2026-12-07, Ojas)**:
  - Never use `pkill`, `killall`, or pattern-based kills.
  - Do NOT use Blender at all in FolkTown.
  - Do NOT touch Ojas's actively reserved files in `packages/saltline/src/campus/hotspots/*` or `tools/cpu-check.mjs`, or coordinator-owned barrel files.
- **Push policy (`.swarm/README.md`)**: Push ONLY `task/*` branches and `swarm` (via `swarm.mjs`). Never push `dev`, `main`, or `agy/*`. Never force-push.
- **Resource limits on `data.cs.purdue.edu`**: Always prefix build/test/Biome commands with `MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 TOKIO_WORKER_THREADS=2 UV_THREADPOOL_SIZE=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560"`.
