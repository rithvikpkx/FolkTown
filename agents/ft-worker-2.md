<!-- updated 2026-12-07T13:22:10Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T08:19:45-05:00

## Current task & branch
- No active claimed task (`T-0046` pushed & submitted to `review` at `5b42e5481c60c49a52de8f7c49f1a6d9ea436481` on `task/T-0046-audio-ranges-catalog-footsteps`).
- Ready to sync `.swarm` and claim the next open non-GPU P0 task (e.g. `T-0047`, `T-0049`, `T-0050`, `T-0053`, `T-0042`, `T-0021`, `T-0037`) on the next turn.
- Submitted / merged tasks by `ft-worker-2`:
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
- Confirmed `T-0045` (`34670464` on `task/T-0045-staircase-slope-collision-soak`) was already pushed and `in review` prior to restart, and synced swarm handoff.
- Claimed `T-0046` (`[V-AUD-007, V-AUD-010, V-AUD-012, V-AUD-013]`), cut `task/T-0046-audio-ranges-catalog-footsteps` from `origin/dev`, and implemented:
  - `packages/shared/src/net/audio-ranges.ts` + `index.ts` exporting shared weapon audible ranges (`600 m` rifles, `300 m` pistols, `150 m` distant crossfade, all 19 roster weapons + legacy slots), the 13 `FOOTSTEP_SURFACES`, gait ranges (`30 m` sprint, `15 m` walk, `5 m` crouch, `0 m` stationary), and `20%` snow/grass reduction (`remoteFootstepAudibleRangeM`, `isRemoteFootstepAudible`).
  - `packages/saltline/src/audio/sound-catalog.js` exporting `WEAPON_SOUND_CATALOG` (`close`, `mid`, `distant`, `indoorTail`, `outdoorTail` with `>= 4` variations per layer), `computeWeaponLayerGains`, `COMBAT_FEEDBACK_SOUNDS` + `resolveCombatFeedbackEvent` + `computeEarRingDurationS` (`4.0 s` default down to `1.0 s` at `0%` shake, `< 30 HP` heartbeat, all 7 on `bus: 'effects'`), `FOOTSTEP_SOUND_CATALOG`, and `mapGroundMaterialToFootstepSurface` (explicitly mapping 100% of `collision.bin.gz`, `ctx/land.json`, and `hifi-campus.json` materials with zero default fallback to `concrete`).
  - Added `packages/shared/test/net/audio-ranges.test.ts` (`2/2`) and `packages/saltline/src/audio/sound-catalog.test.ts` (`6/6`).
- Verified Biome (`0` warnings/errors), `pnpm -r typecheck` (`0` errors), Vitest (`11/11` including `forbidden-imports.test.ts`), and `tools/cpu-check.mjs --only=terrain,physics` (`22/22`).
- Pushed `task/T-0046-audio-ranges-catalog-footsteps` (`5b42e548`) and marked `T-0046` ready (`in review`).

## Next steps
1. Run `SWARM_AGENT=ft-worker-2 SWARM_ROLE=worker node tools/swarm/swarm.mjs status` and `next`, re-read `.swarm/DECISIONS.md`, and claim the next open `needs_gpu: false` P0 task with non-overlapping `touches` (e.g. `T-0047`, `T-0049`, `T-0050`, `T-0053`, or `T-0042`).

## Decisions & gotchas
- **Owner decisions (`DECISIONS.md`, 2026-12-07, Ojas)**:
  - Never use `pkill`, `killall`, or pattern-based kills.
  - Do NOT use Blender at all in FolkTown.
  - Do NOT touch Ojas's actively reserved files in `packages/saltline/src/campus/hotspots/*` or `tools/cpu-check.mjs`, or coordinator-owned barrel files.
- **Push policy (`.swarm/README.md`)**: Push ONLY `task/*` branches and `swarm` (via `swarm.mjs`). Never push `dev`, `main`, or `agy/*`. Never force-push.
- **Resource limits on `data.cs.purdue.edu`**: Always prefix build/test/Biome commands with `MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 TOKIO_WORKER_THREADS=2 UV_THREADPOOL_SIZE=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560"`.
