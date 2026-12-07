---
id: T-0033
title: Spatial audio cues: 30/15/5 m footsteps, 7 surfaces and gunfire bot alerts
priority: P0
size: M
vision: [V-GAME-034]
needs_gpu: false
touches: [packages/saltline/src/audio/spatial-cues.js, packages/saltline/src/audio/spatial-cues.test.ts]
depends: []
owner: ft-worker-1
claimed_at: 2026-12-07T11:59:51Z
heartbeat: 2026-12-07T11:59:51Z
attempts: 0
branch: task/T-0033-spatial-audio-cues
sha: ea7a32eee4c0b924a1ddedf7751668c8f36f8622
created_by: ft-planner
created_at: 2026-12-07T09:05:21Z
---

# T-0033 · Spatial audio cues: 30/15/5 m footsteps, 7 surfaces and gunfire bot alerts

## Why

Implements P0 spatial audio cues: 3D enemy footstep audibility (`30 m` sprinting, `15 m` walking, `5 m` crouching) with wall occlusion, 7 distinct surface footstep sets (`stone`, `grass`, `wood`, `metal`, `tile`, `carpet`, `water`), and unsuppressed (`45 m`) vs quiet/melee (`15 m`) gunfire bot-alert rules (`V-GAME-034`).

## Important gotcha (`audio.js`)

Do **NOT** edit `packages/saltline/src/game/audio.js` (`tools/net/golden-traces.mjs` patches `audio.js` in memory and `determinism.test.ts` compares `player.ts` bit-for-bit against `audio.js`!). Implement this cleanly as a standalone ES module under `packages/saltline/src/audio/spatial-cues.js` with comprehensive pure-Node tests in `packages/saltline/src/audio/spatial-cues.test.ts`.

## What to build

In `packages/saltline/src/audio/spatial-cues.js` and `packages/saltline/src/audio/spatial-cues.test.ts`:

1. **Enemy footstep audibility & 3D wall occlusion (`V-GAME-034`)**:
   - Export `FOOTSTEP_AUDIBLE_METERS = { sprint: 30, walk: 15, crouch: 5 }` and `AUDIBILITY_GAIN_THRESHOLD` (e.g. `0.01`).
   - Export `computeFootstepGain({ distance, gait, occluded = false, wallCount = occluded ? 1 : 0 })` and `maxAudibleFootstepDistance(gait, opts)`:
     - Unoccluded enemy footsteps reach `AUDIBILITY_GAIN_THRESHOLD` at `30 m` (`sprint`), `15 m` (`walk`), and `5 m` (`crouch`) within `+-1 m`, dropping strictly below `AUDIBILITY_GAIN_THRESHOLD` (`0`) past the audibility radius.
     - Wall occlusion (`lineOfSight === false` / `occluded === true`) attenuates gain and applies a low-pass filter cutoff (`computeOcclusionFilterHz`) while preserving 3D stereo/HRTF pan vector (`computeSpatialPan(listenerPos, listenerYaw, sourcePos)`).

2. **7 surface footstep sets (`V-GAME-034`)**:
   - Export `FOOTSTEP_SURFACES = ['stone', 'grass', 'wood', 'metal', 'tile', 'carpet', 'water']` with distinct procedural WebAudio buffer synthesis recipes (`generateSurfaceFootstepBuffer(surface, variant, sampleRate)`) and sample/cue descriptors for all **7** surfaces (`stone`, `grass`, `wood`, `metal`, `tile`, `carpet`, `water`), mapping legacy `"concrete"`/`"asphalt"` tags cleanly to `"stone"`.

3. **Arena-wide gunfire audibility & bot-alert distance rules (`V-GAME-034`)**:
   - Export `BOT_ALERT_RADIUS_METERS = { unsuppressed: 45, quiet: 15 }` and `shouldAlertBotFromSound({ weaponId, suppressed, isMelee, distance, arenaRadius })`:
     - Unsuppressed gunfire is audible to players across the whole arena, and alerts bots within `45 m` (`44 m` -> `true`, `46 m` -> `false`).
     - Suppressed/quiet weapons and melee (`hammer`, knife, `isMelee: true` or `suppressed: true`) alert bots only within `15 m` (`14 m` -> `true`, `16 m` -> `false`).

## Verification

- `MALLOC_ARENA_MAX=2 UV_THREADPOOL_SIZE=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560" nice -n 10 pnpm exec vitest run --maxWorkers=1 packages/saltline/src/audio/spatial-cues.test.ts`
  - `[cpu]` Bot alert tests: rifle shot at `44 m` alerts a bot (`true`); at `46 m` does not (`false`); hammer strike at `16 m` does not (`false`); hammer/suppressed shot at `14 m` alerts (`true`).
  - `[cpu]` Footstep audibility distances measured by the audio system's gain threshold match `30 m` (`sprint`), `15 m` (`walk`), and `5 m` (`crouch`) within `1 m`, and verify wall occlusion attenuation + all 7 distinct surface generators (`stone`, `grass`, `wood`, `metal`, `tile`, `carpet`, `water`).
- `pnpm -r --workspace-concurrency=1 typecheck` and `pnpm exec biome check packages/saltline/src/audio/spatial-cues.js packages/saltline/src/audio/spatial-cues.test.ts`.

## Notes / handoff
- 2026-12-07T11:59:51Z ft-worker-1: claimed
- 2026-12-07T12:16:55Z ft-worker-1: Implemented V-GAME-034 spatial audio cues in packages/saltline/src/audio/spatial-cues.js + spatial-cues.test.ts (audio.js untouched): 30/15/5 m unoccluded footstep audibility thresholds, multi-wall occlusion gain + low-pass cutoff with preserved 3D HRTF/stereo pan vector, deterministic synthesis across all 7 canonical surfaces (stone, grass, wood, metal, tile, carpet, water) + concrete/asphalt aliases, and 45 m unsuppressed vs 15 m quiet/melee bot-alert rules. Verified biome, vitest (4/4), typecheck, saltline build, and cpu-check (28/28) @ ea7a32eee4c0b924a1ddedf7751668c8f36f8622.
- 2026-12-07T12:17:27Z ft-worker-1: ready for merge: task/T-0033-spatial-audio-cues @ ea7a32eee4c0b924a1ddedf7751668c8f36f8622
