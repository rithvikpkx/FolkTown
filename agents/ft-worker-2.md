<!-- updated 2026-12-07T14:51:49Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T09:51:00-05:00

## Current task & branch
- No active claimed task (`T-0063` pushed & submitted to `review` at `4d78d2f0c5ae2912e26274982279bad4d039bd7b` on `task/T-0063-projectiles-ammo-hammer`).
- Ready to sync `.swarm` and claim the next open non-GPU P0 task (e.g. `T-0058`, `T-0059`, `T-0060`, `T-0061`, `T-0054`, `T-0042`, `T-0021`, `T-0037`) on the next turn.
- Submitted / merged tasks by `ft-worker-2` (21 total):
  - `T-0063` (`4d78d2f0` — `in review`, `[V-WPN-010, V-WPN-013, V-WPN-017, V-WPN-032]`)
  - `T-0062` (`fb4e9163` — `in review`, `[V-WPN-002, V-WPN-003, V-WPN-004, V-WPN-005, V-WPN-006, V-WPN-007]`)
  - `T-0055` (`b6d7edd5` — `in review`, `[V-MODE-035, V-MODE-036, V-MODE-037]`)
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
- Claimed `T-0063` (`[V-WPN-010, V-WPN-013, V-WPN-017, V-WPN-032]`), cut `task/T-0063-projectiles-ammo-hammer` from `origin/dev`, and implemented `packages/sim/src/saltline/weapon-projectiles-and-melee.ts` + `packages/sim/test/saltline/weapon-projectiles-and-melee.test.ts`:
  - `WEAPON_BALLISTICS_SPECS`, `resolveLagCompensatedHitscan`, `createProjectile`, `stepProjectile`, & `detonateC4Projectile` (`V-WPN-010`): lag-compensated hitscan for 11 firearms + exact parabolic `850 m/s` / `9.8 m/s²` sniper rounds (`m24` at `400 m` arrives at `0.4706 s` with `1.085 m` drop), `115 m/s` `5.0 m`-arming `rpg7` rockets, cookable bouncing `frag`/`flash`/`smoke`, and sticky remote-detonated `c4`.
  - `ARENA_AMMO_BOXES`, `createAmmoBoxState`, `tryUseAmmoBox`, & `BR_AMMO_TYPES` (`V-WPN-013`): 44 walkable ground-level ammo box spots (`4` per arena across all 11 campus arenas inside `<= 80 m` radius, verified against `collision.bin.gz`), `30.0 s` recharge cooldown, and 5 Battle Royale loot ammo types (`pistol`, `smg`, `rifle`, `shotgun`, `sniper`).
  - `getModeWeaponAvailability` (`V-WPN-017`): exact online/offline weapon availability across all 7 modes (`S&D` `17` ids excluding `m82`/`rpg7`, `Sandbox` `19` ids with unlimited ammo, `Free Roam` empty `[]`).
  - `RIVET_HAMMER_TIMING`, `stepHammerSwing`, `evaluateHammerStrike`, & `validateServerHammerHit` (`V-WPN-032`): `0.13 s / 0.09 s / 0.12 s / 0.26 s` (`0.60 s`) 4-stage swing + quick-melee `V`, `2.2 m` centre + `7°` ring reach (`2.0 m` deals `70`, `2.4 m` misses), `60°` rear instant-kill backstab, Free Roam suppression, and online server hit validation.
- Verified Biome (`0` warnings/errors), `pnpm -r typecheck` (`0` errors), `weapon-projectiles-and-melee.test.ts` (`4/4` in `1.07 s`), `forbidden-imports.test.ts` (`3/3`), and `tools/cpu-check.mjs --only=terrain,physics` (`22/22`).
- Pushed `task/T-0063-projectiles-ammo-hammer` (`4d78d2f0`) and marked `T-0063` ready (`in review`).

## Next steps
1. Run `SWARM_AGENT=ft-worker-2 SWARM_ROLE=worker node tools/swarm/swarm.mjs status` and `next`, re-read `.swarm/DECISIONS.md`, and claim the next open `needs_gpu: false` P0 task with non-overlapping `touches` (e.g. `T-0058`, `T-0059`, `T-0060`, `T-0061`, `T-0054`, or `T-0042`).

## Decisions & gotchas
- **Owner decisions (`DECISIONS.md`, 2026-12-07, Ojas)**:
  - Never use `pkill`, `killall`, or pattern-based kills.
  - Do NOT use Blender at all in FolkTown.
  - Do NOT touch Ojas's actively reserved files in `packages/saltline/src/campus/hotspots/*` or `tools/cpu-check.mjs`, or coordinator-owned barrel files.
- **Push policy (`.swarm/README.md`)**: Push ONLY `task/*` branches and `swarm` (via `swarm.mjs`). Never push `dev`, `main`, or `agy/*`. Never force-push.
- **Resource limits on `data.cs.purdue.edu`**: Always prefix build/test/Biome commands with `MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 TOKIO_WORKER_THREADS=2 UV_THREADPOOL_SIZE=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560"`.
