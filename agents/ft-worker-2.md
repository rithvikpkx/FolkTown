<!-- updated 2026-12-07T13:56:19Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T08:56:00-05:00

## Current task & branch
- No active claimed task (`T-0056` pushed & submitted to `review` at `7a5bf48a42d13bb553b3ec38c2ad4c41967de113` on `task/T-0056-match-phase-room-settings-tdm-ffa`).
- Ready to sync `.swarm` and claim the next open non-GPU P0 task (e.g. `T-0055`, `T-0054`, `T-0053`, `T-0042`, `T-0021`, `T-0037`) on the next turn.
- Submitted / merged tasks by `ft-worker-2`:
  - `T-0056` (`7a5bf48a` — `in review`, `[V-MODE-003, V-MODE-005, V-MODE-007, V-MODE-010, V-MODE-011, V-MODE-012]`)
  - `T-0049` (`99ffcb52` — `in review`, `[V-UI-020, V-UI-023, V-UI-024, V-UI-028, V-UI-029, V-UI-030]`)
  - `T-0046` (`5b42e548` — `in review`, `[V-AUD-007, V-AUD-010, V-AUD-012, V-AUD-013]`)
  - `T-0045` (`34670464` — `in review`, `[V-GAME-011, V-GAME-015]`)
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
- Claimed `T-0056` (`[V-MODE-003, V-MODE-005, V-MODE-007, V-MODE-010, V-MODE-011, V-MODE-012]`), cut `task/T-0056-match-phase-room-settings-tdm-ffa` from `origin/dev`, and implemented `packages/sim/src/saltline/mode-rules.ts` + `packages/sim/test/saltline/mode-rules.test.ts`:
  - `createMatchPhaseController` (`V-MODE-003`): `15.0 s` warmup (zero score/stat mutations) -> `live` -> exact score/time-limit `scoreboard` (`10.0 s`) -> automatic rollover into fresh `warmup` with scores reset and scoreboard joiners activated; open `'open'` phase for `'free-roam'` and `'sandbox'`.
  - `resolveRoomSettings`, `mapOpenMeteoWeatherCode`, & `mapHourToTimeOfDay` (`V-MODE-005`): full room setting resolution with West Lafayette Open-Meteo defaults, host overrides, and competitive `playlistPinnedClearWeather` forcing `'clear'`.
  - `resolveJoinPlacement` & `onParticipantDeathAutoBalance` (`V-MODE-007`): mode-aware mid-match joins and TDM `>= 2` death auto-balance (`6 vs 4 -> 5 vs 5`, `5 vs 4` untouched).
  - `rankFfaParticipants` (`V-MODE-008`, `V-MODE-010`), `10.0 s` bullet-hit combat attribution for 31-bot single-player Mall Brawl (`V-MODE-011`), and `8v8` TDM friendly-fire protection, `selectTdmRespawnPoint`, and `canSeeTeammateNameplateThroughWalls` (`<= 60 m`, `V-MODE-012`).
- Verified Biome (`0` warnings/errors), `pnpm -r typecheck` (`0` errors), `mode-rules.test.ts` (`6/6` in `247 ms`), `forbidden-imports.test.ts` (`3/3`), and `tools/cpu-check.mjs --only=terrain,physics` (`22/22`).
- Pushed `task/T-0056-match-phase-room-settings-tdm-ffa` (`7a5bf48a`) and marked `T-0056` ready (`in review`).

## Next steps
1. Run `SWARM_AGENT=ft-worker-2 SWARM_ROLE=worker node tools/swarm/swarm.mjs status` and `next`, re-read `.swarm/DECISIONS.md`, and claim the next open `needs_gpu: false` P0 task with non-overlapping `touches` (e.g. `T-0055`, `T-0054`, `T-0053`, or `T-0042`).

## Decisions & gotchas
- **Owner decisions (`DECISIONS.md`, 2026-12-07, Ojas)**:
  - Never use `pkill`, `killall`, or pattern-based kills.
  - Do NOT use Blender at all in FolkTown.
  - Do NOT touch Ojas's actively reserved files in `packages/saltline/src/campus/hotspots/*` or `tools/cpu-check.mjs`, or coordinator-owned barrel files.
- **Push policy (`.swarm/README.md`)**: Push ONLY `task/*` branches and `swarm` (via `swarm.mjs`). Never push `dev`, `main`, or `agy/*`. Never force-push.
- **Resource limits on `data.cs.purdue.edu`**: Always prefix build/test/Biome commands with `MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 TOKIO_WORKER_THREADS=2 UV_THREADPOOL_SIZE=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560"`.
