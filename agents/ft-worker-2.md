<!-- updated 2026-12-07T10:23:22Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T05:23:00-05:00

## Current task & branch
- Claimed task: none (`T-0025` submitted to `review` on `task/T-0025-kill-credit-assists-respawn` @ `bbc388420f61716fede482237ae4b15b5a6cd9cf`; `T-0032` in `review` @ `1e6b1f0e`; `T-0012` @ `8e7608a8`; `T-0010` @ `a6ca55d2`; `T-0009` @ `8bc76767`; `T-0011` @ `a513e596`; `T-0004` and `T-0002` done).
- Workspace branch: `task/T-0025-kill-credit-assists-respawn` (clean, pushed to `origin`).

## Done
- **T-0025 (`[V-GAME-023, V-GAME-024, V-GAME-027]`)** — implemented on `task/T-0025-kill-credit-assists-respawn` @ `bbc388420f61716fede482237ae4b15b5a6cd9cf`:
  - `packages/sim/src/saltline/match.ts`:
    - `V-GAME-023`: 10 s (`600`-tick) environmental kill-credit window (`CREDIT_WINDOW_SECONDS = 10`) and zero-allocation typed-array rolling 10 s assist history (`ASSIST_DAMAGE_MIN = 25`), crediting `MatchSeat.assists` and `KillFeedEntry.assisters` and clearing both kill credit and assist damage on full-health regeneration (`health >= maxHealth`) or attacker departure.
    - `V-GAME-024`: pooled `MatchState.killFeed` stream (`KillFeedEntry`), `EliminationCauseKind` (`weapon`, `headshot`, `explosion`, `melee`, `fall`, `zone`, `rescue`, `vehicle`, `self`, `team_kill`), `ELIMINATION_ICON_IDS`, `eliminationIconId`, `eliminationFeedEntry`, and `MatchDamageOptions` while keeping `EliminationCause` and `createMatchEvent()` 100% backward-compatible.
    - `V-GAME-027`: early spawn-protection cancellation on fire (`Btn.ATTACK` / `attackCount > 0`), aim (`Btn.ADS`), or throw (`BTN_THROW` / `threw`), plus 40-candidate LOS-safe spawn selection (`lastSeer` + nearest-opponent ray ordering, `< 25 m` unseen fallback, golden-angle cover fallback on maps with cover, and TDM teammate proximity preference).
  - `packages/sim/test/saltline/match.test.ts`: added `[cpu]` acceptance tests covering A=40 / B=kill 3 s assist & kill credit, full-heal credit/assist lapse, 9 s vs 11 s environmental window, all 10 cause types + icon IDs, 0.5 s fire/aim/throw protection drop, and 1,000 respawns in 16-player FFA (`>= 95%` `>= 25 m`, `0` in enemy LOS) + TDM teammate preference.
  - Verified: Biome `0` issues, `pnpm -r typecheck` green, `match.test.ts` (`49/49`), `room.test.ts` (`50/50`), `forbidden-imports.test.ts` (`3/3`), `cpu-check --only=terrain,physics` (`22/22`).
- **T-0032**, **T-0012**, **T-0010**, **T-0009**, **T-0011** — in `review` / `merged` / `done`.
- **T-0004**, **T-0002** — merged into `origin/dev`.

## Next steps
1. Run `git fetch origin` and `SWARM_AGENT=ft-worker-2 SWARM_ROLE=worker node tools/swarm/swarm.mjs status` + `next`.
2. Inspect top claimable P0 CPU tasks (`T-0035`, `T-0022`, `T-0013`, `T-0007`, etc.) and claim the next task (`swarm.mjs claim T-NNNN`).
3. Cut `task/T-NNNN-<slug>` from `origin/dev`, implement strictly within `touches`, verify, push, mark `ready`, and write handoff.

## Decisions & gotchas
- **Owner decisions (`DECISIONS.md`, 2026-12-07, Ojas)**:
  - Do NOT use Blender at all in FolkTown.
  - Do NOT touch Ojas's actively reserved files in `packages/saltline/src/campus/hotspots/*` or `tools/cpu-check.mjs`.
- **Push policy (`.swarm/README.md`)**: Push ONLY `task/*` branches and `swarm` (via `swarm.mjs`). Never push `dev`, `main`, or `agy/*`. Never force-push. Do not leave background tasks running across `agyfleet` turns.
- **Resource limits on `data.cs.purdue.edu`**: Always prefix build/test/Biome commands with `MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 TOKIO_WORKER_THREADS=2 UV_THREADPOOL_SIZE=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560"`.
