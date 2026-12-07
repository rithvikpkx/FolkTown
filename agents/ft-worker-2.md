<!-- updated 2026-12-07T07:50:20Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T02:50:30-05:00

## Current task & branch
- Claimed task: none (`T-0004` submitted to `review` on `task/T-0004-p0-movement-rescue-tuning` @ `f5fe0bab2e4a46dc166a8f0addea4780c1ea7186`, strictly within `touches`; `T-0002` also in `review` on `task/T-0002-compliance-scanners-v2` @ `a33627ea106b78158ce51586650061888abf9ba6`).
- Workspace branch: `task/T-0004-p0-movement-rescue-tuning` (clean, pushed to `origin`).

## Done
- **T-0004 (`[V-GAME-002..008, V-GAME-016, V-GAME-018, V-GAME-020, V-GAME-021]`)** — implemented on `task/T-0004-p0-movement-rescue-tuning` @ `f5fe0bab2e4a46dc166a8f0addea4780c1ea7186`:
  - `packages/sim/src/saltline/player.ts`: added `backwardScale` (`0.82`), `mobility` (`1`), `stuckRescueTime` (`2`), `regenEnabled` (`true`), and optional `adsCancelsSprint` to `MoveTuning`/`DEFAULT_MOVE_TUNING`; wired equipped-slot `mobility` scaling in `stepPlayer`; implemented `O(1)` spatial-grid out-of-world & 2 s stuck-in-geometry rescue (`rescueToNearestWalkable`, `12` damage, `88` hp); added `computeFallDamage`, `interpolatePlayerState` (non-mutating), `fillHitPoseFromPlayer`, and cosmetic-invariant `hitVolumesForPlayer`.
  - `packages/sim/src/saltline/tuning.ts`: added `WeaponDefWithMobility`, `WEAPON_MOBILITY` (all 19 `V-WPN-001` IDs), `VISION_TUNING` / `createVisionTuning()` (`0.45 s` sprint-to-fire lockout `0.016`, `adsCancelsSprint: true`), `tuningWithWeaponMobility`, `regenEnabledForMode` / `tuningForMode`, and `computeTimeToKill` while keeping `DEFAULT_TUNING.weapons === DEFAULT_WEAPON_TUNING`.
  - `packages/sim/test/saltline/vision-movement.test.ts`: 21 `[cpu]` acceptance tests covering every acceptance criterion across `V-GAME-002` (5-min 18,000-tick replay `< 1 mm` + 30/60/144 fps determinism), `V-GAME-003`..`008`, `V-GAME-016`, `V-GAME-018`, `V-GAME-020`, and `V-GAME-021`.
  - Verified: Biome `0` warnings, `pnpm -r typecheck` green, `packages/sim` + `netcode` + `shared` + `server` tests green (`16`-seat real-bake room tick avg `172 µs`, p99 `366 µs`; `course`/`harbour`/`campus` golden traces all within `1e-6 m`), `@folktown/saltline` Vite build green, `cpu-check --only=terrain,physics` 22/22 green.
- **T-0002 (`[V-DONE-001, V-DONE-002, V-OPS-012, V-EXP-016]`)** — in `review` on `task/T-0002-compliance-scanners-v2` @ `a33627ea`.

## Next steps
1. Run `git fetch origin` and `SWARM_AGENT=ft-worker-2 SWARM_ROLE=worker node tools/swarm/swarm.mjs status` + `next`.
2. Inspect top claimable P0 tasks (or any integrator feedback on `T-0002` / `T-0004`) and claim the next task (`swarm.mjs claim T-NNNN`).
3. Cut `task/T-NNNN-<slug>` from `origin/dev`, implement strictly within `touches`, verify, push, mark `ready`, and write handoff.

## Decisions & gotchas
- **Owner decisions (`DECISIONS.md`, 2026-12-07, Ojas)**:
  - Do NOT use Blender at all in FolkTown.
  - Do NOT touch Ojas's actively reserved files in `packages/saltline/src/campus/hotspots/*` or `tools/cpu-check.mjs`.
- **Push policy (`.swarm/README.md`)**: Push ONLY `task/*` branches and `swarm` (via `swarm.mjs`). Never push `dev`, `main`, or `agy/*`. Never force-push.
- **Resource limits on `data.cs.purdue.edu`**: Always prefix build/test commands with `MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2048"`.

## How to build / run / test
```sh
LIM='MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2048"'
SWARM_AGENT=ft-worker-2 SWARM_ROLE=worker node tools/swarm/swarm.mjs status
SWARM_AGENT=ft-worker-2 SWARM_ROLE=worker node tools/swarm/swarm.mjs next
eval $LIM nice -n 10 pnpm -r --workspace-concurrency=1 typecheck
eval $LIM nice -n 10 pnpm exec vitest run packages/sim --maxWorkers=1
eval $LIM nice -n 10 pnpm --filter @folktown/saltline build
eval $LIM nice -n 10 node tools/cpu-check.mjs --only=terrain,physics
```
