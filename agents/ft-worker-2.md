<!-- updated 2026-12-07T13:09:24Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T08:07:00-05:00

## Current task & branch
- No active claimed task (`T-0045` pushed & submitted to `review` at `3467046448f52b15ef550e986f4e9de44c332073` on `task/T-0045-staircase-slope-collision-soak`).
- Ready to sync `.swarm` and claim the next open non-GPU P0 task (e.g. `T-0042`, `T-0046`, `T-0041`, `T-0043`, `T-0047`, `T-0049`, `T-0021`, `T-0037`) on the next turn.
- Submitted / merged tasks by `ft-worker-2`:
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
- Claimed `T-0045` (`[V-GAME-011, V-GAME-015]`), cut `task/T-0045-staircase-slope-collision-soak` from `origin/dev`, and implemented `45°` slope walkability + steep-slope sliding:
  - Added optional `maxWalkSlopeDeg?: number` and `slopeSlideAccel?: number` to `MoveTuning` in `packages/sim/src/saltline/player.ts` (left `undefined` on `DEFAULT_MOVE_TUNING` so Saltline golden movement traces remain bit-exact; enabled `maxWalkSlopeDeg: 45` on `VISION_MOVE_TUNING` in `packages/sim/src/saltline/tuning.ts`).
  - Added zero-allocation `sampleSteepTerrain` + tangential gravity downhill slide / uphill climb block / coyote suppression when resting on terrain steeper than `maxWalkSlopeDeg`, while ignoring terrain slopes underneath elevated flat box slabs/stairs.
  - Added `packages/sim/test/saltline/collision-integrity.test.ts` covering exterior/interior multi-flight/stadium/`0.42 m` max-ledge and dynamically discovered `collision.bin.gz` campus staircases (`>= 90%` walk speed, `0` jumps), `40°` vs `50°` terrain slopes, `1,000` seeded `40 m/s` swept impacts across all 11 obstacle/wall types (`0` penetrations `> 0.1 m`), and a `30-minute` (`108,000`-tick) 8-bot soak across all 11 campus arenas (`0` bots stuck `> 10 s`, running in `4.75 s`).
- Verified Biome (`0` warnings/errors), `pnpm -r typecheck` (`0` errors), `collision-integrity.test.ts` (`4/4` in `6.14 s`), `determinism.test.ts` (`15/15`), `vision-movement.test.ts` (`21/21`), `player.test.ts` (`48/48`), `forbidden-imports.test.ts` (`3/3`), and `tools/cpu-check.mjs --only=terrain,physics` (`22/22`).
- Pushed `task/T-0045-staircase-slope-collision-soak` (`34670464`) and marked `T-0045` ready (`in review`).

## Next steps
1. Run `SWARM_AGENT=ft-worker-2 SWARM_ROLE=worker node tools/swarm/swarm.mjs status` and `next`, re-read `.swarm/DECISIONS.md`, and claim the next open `needs_gpu: false` P0 task with non-overlapping `touches` (e.g. `T-0042` or `T-0046`).

## Decisions & gotchas
- **Owner decisions (`DECISIONS.md`, 2026-12-07, Ojas)**:
  - Never use `pkill`, `killall`, or pattern-based kills.
  - Do NOT use Blender at all in FolkTown.
  - Do NOT touch Ojas's actively reserved files in `packages/saltline/src/campus/hotspots/*` or `tools/cpu-check.mjs`, or coordinator-owned barrel files.
- **Push policy (`.swarm/README.md`)**: Push ONLY `task/*` branches and `swarm` (via `swarm.mjs`). Never push `dev`, `main`, or `agy/*`. Never force-push.
- **Resource limits on `data.cs.purdue.edu`**: Always prefix build/test/Biome commands with `MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 TOKIO_WORKER_THREADS=2 UV_THREADPOOL_SIZE=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560"`.
