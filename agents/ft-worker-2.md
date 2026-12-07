<!-- updated 2026-12-07T08:23:47Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T03:24:00-05:00

## Current task & branch
- Claimed task: none (`T-0009` submitted to `review` on `task/T-0009-weapon-roster-falloff-ttk` @ `8bc767672ca6d9f8bc3d7b44ea89982c4aa7fe20`; `T-0011` in `review` on `task/T-0011-crash-safe-room-checkpoints` @ `a513e596a9aeea768a9fc0b6eaa68a7c9ed0b807`; `T-0004` and `T-0002` merged into `origin/dev`).
- Workspace branch: `task/T-0009-weapon-roster-falloff-ttk` (clean, pushed to `origin`).

## Done
- **T-0009 (`[V-WPN-001, V-WPN-008, V-WPN-009, V-WPN-018, V-WPN-029]`)** — implemented on `task/T-0009-weapon-roster-falloff-ttk` @ `8bc767672ca6d9f8bc3d7b44ea89982c4aa7fe20`:
  - `packages/saltline/src/weapons/weapons.json`: preserved top-level `rifle` and `pistol` GLB rig manifests while adding all 19 canonical weapon definitions (`m4a1`, `akm`, `mp5`, `p90`, `m870`, `m1014`, `m249`, `mk14`, `m24`, `m82`, `rpg7`, `m17`, `g18`, `r686`, `hammer`, `frag`, `flash`, `smoke`, `c4`) and the 6 `loadoutPresets` (`rifleman`, `breacher`, `runner`, `marksman`, `sniper`, `gunner`) with exact `V-WPN-018`..`036` numbers.
  - `packages/saltline/src/weapons/roster.js`: exported `WEAPON_IDS`, `WEAPONS`, `getWeaponDef`, `LOADOUT_PRESETS`, `LOADOUT_PRESET_IDS`, `getLoadoutPreset`, `validateCustomLoadout` (rejecting pickup-only `m82`/`rpg7` and slot mismatches), `baseDamageAtDistance`, `damageAtDistance`, `TTK_BANDS`, and `computeBodyTtk`.
  - `packages/saltline/src/weapons/roster.test.ts`: added schema validation across all 19 IDs (including `WEAPON_MOBILITY` alignment), 6 loadout preset + `m82`/`rpg7` rejection checks, 10 m step linear falloff + max-range cutoff tests across all 14 guns, 10 m TTK band checks across every weapon class, and `m4a1` (`V-WPN-018`) + `m17` (`V-WPN-029`, unlimited reserve in `stepWeapon`) verification.
  - Verified: Biome `0` warnings, `pnpm -r typecheck` green, `roster.test.ts` (5/5) + `weapons-rig.test.ts` (10/10) green, `@folktown/saltline` Vite build green, `cpu-check --only=terrain,physics` 22/22 green.
- **T-0011 (`[V-NET-039, V-OPS-009]`)** — in `review` on `task/T-0011-crash-safe-room-checkpoints` @ `a513e596`.
- **T-0004 (`[V-GAME-002..008, V-GAME-016, V-GAME-018, V-GAME-020, V-GAME-021]`)** — merged into `origin/dev` (`a8d6fd7b`).
- **T-0002 (`[V-DONE-001, V-DONE-002, V-OPS-012, V-EXP-016]`)** — merged into `origin/dev`.

## Next steps
1. Run `git fetch origin` and `SWARM_AGENT=ft-worker-2 SWARM_ROLE=worker node tools/swarm/swarm.mjs status` + `next`.
2. Inspect top claimable P0 CPU tasks (or any integrator feedback) and claim the next task (`swarm.mjs claim T-NNNN`).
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
eval $LIM nice -n 10 pnpm exec vitest run packages/saltline/src/weapons/roster.test.ts --maxWorkers=1
eval $LIM nice -n 10 pnpm --filter @folktown/saltline build
eval $LIM nice -n 10 node tools/cpu-check.mjs --only=terrain,physics
```
