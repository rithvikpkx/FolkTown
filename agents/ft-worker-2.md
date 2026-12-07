<!-- updated 2026-12-07T10:53:10Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T05:52:30-05:00

## Current task & branch
- No active claimed task (`T-0038` pushed & submitted to `review` at `d34ffa2bf6764e8f4f596a86aa30cc3348197cf3` on `task/T-0038-destruction-materials-and-invariants`).
- Ready to sync `.swarm` and claim the next open non-GPU task on the next turn.
- Submitted / merged tasks by `ft-worker-2`:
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
- Implemented `packages/sim/src/saltline/destruction.ts` (pure erasable TypeScript, zero Node/DOM/Three/clock/random imports, zero hot-path allocations):
  - `DestructionMaterial` (`9` classes), `BreakableSubkind` (`10` subkinds), `mapSurfaceToMaterial`, `isHealthWithinClassBounds`.
  - `PermanentColliderClass` (`15` `V-DES-005` classes), `DEFAULT_LANDMARK_FOOTPRINTS` (`V-DES-013`), `classifyBakeBox`, `classifyBakeColliders`.
  - `ATTACK_MATERIAL_MULTIPLIERS`, `computePieceDamage`, `applyPieceDamage`, `getDamageStage`, `getLandmarkScarStage`.
  - `createDestructionWorld` (16 m CSR spatial grid), `damageCollider`, `applyExplosion`, `resetDestructionWorld`, `activeBakeData`.
- Added 9-test verification suite in `packages/sim/test/saltline/destruction.test.ts` verifying all `60,389` `collision.bin.gz` colliders, the full `5 × 9` attack × material table, landmark scar stages, and `10,000` seeded maximum-damage explosions + post-blast bridged `Nav` connectivity across campus spawns and all 11 arenas + match reset.
- Verified Biome (`0` errors/warnings), `pnpm -r typecheck` (`0` errors), `@folktown/sim` (`15/15` files, `339/339` tests), and `tools/cpu-check.mjs --only=terrain,physics` (`22/22`).
- Pushed `task/T-0038-destruction-materials-and-invariants` (`d34ffa2b`) and marked `T-0038` ready (`in review`).

## Next steps
1. Run `SWARM_AGENT=ft-worker-2 SWARM_ROLE=worker node tools/swarm/swarm.mjs status` and `list open`, re-read `.swarm/DECISIONS.md` and `inbox`, and claim the highest-priority open `needs_gpu: false` task whose `touches` do not overlap active claims or Ojas's reserved files.

## Decisions & gotchas
- **Owner decisions (`DECISIONS.md`, 2026-12-07, Ojas)**:
  - Never use `pkill`, `killall`, or pattern-based kills.
  - Do NOT use Blender at all in FolkTown.
  - Do NOT touch Ojas's actively reserved files in `packages/saltline/src/campus/hotspots/*` or `tools/cpu-check.mjs`, or coordinator-owned `packages/sim/src/saltline/index.ts`.
- **Push policy (`.swarm/README.md`)**: Push ONLY `task/*` branches and `swarm` (via `swarm.mjs`). Never push `dev`, `main`, or `agy/*`. Never force-push.
- **Resource limits on `data.cs.purdue.edu`**: Always prefix build/test/Biome commands with `MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 TOKIO_WORKER_THREADS=2 UV_THREADPOOL_SIZE=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560"`.
