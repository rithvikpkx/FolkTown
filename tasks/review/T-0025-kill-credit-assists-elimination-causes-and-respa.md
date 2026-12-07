---
id: T-0025
title: Kill credit, assists, elimination causes and respawn protection
priority: P0
size: M
vision: [V-GAME-023, V-GAME-024, V-GAME-027]
needs_gpu: false
touches: [packages/sim/src/saltline/match.ts, packages/sim/test/saltline/match.test.ts]
depends: []
owner: ft-worker-2
claimed_at: 2026-12-07T09:58:17Z
heartbeat: 2026-12-07T10:22:10Z
attempts: 0
branch: task/T-0025-kill-credit-assists-respawn
sha: bbc388420f61716fede482237ae4b15b5a6cd9cf
created_by: ft-planner
created_at: 2026-12-07T07:27:34Z
---

# T-0025 · Kill credit, assists, elimination causes and respawn protection

## Why

Implements P0 combat scoring, elimination cause tracking, and respawn protection rules in `packages/sim/src/saltline/match.ts` (`V-GAME-023`, `V-GAME-024`, `V-GAME-027`).

## What to build

In `packages/sim/src/saltline/match.ts` and `packages/sim/test/saltline/match.test.ts`:

1. **Kill credit, 10 s environmental credit window & assists (`V-GAME-023`)**:
   - Credit the elimination to the last player or bot that damaged the victim.
   - For environmental deaths (`FALL`, `ARENA_EDGE`/zone, rescue), credit whoever damaged the victim within the previous `10 s` (`600` ticks at `60 Hz`); if more than `10 s` have elapsed since the last damage, no attacker is credited (`actor = -1`).
   - Track per-attacker damage dealt to each victim over a rolling `10 s` window (`600` ticks) without per-tick heap allocations: any other player/bot (distinct from the credited killer) who dealt `>= 25` damage to the victim within the last `10 s` earns an assist (record seat `assists` count and expose deterministic assist info on elimination events / kill-feed records).
   - Clear/lapse both last-damager credit and pending assist damage history as soon as the victim regenerates or resets to full health (`>= maxHealth`, `100 hp`).

2. **Full elimination causes & kill-feed icon mapping (`V-GAME-024`)**:
   - Record rich cause metadata for every elimination: weapon id / slot, headshot flag, explosion, melee, fall, zone (`ARENA_EDGE`), rescue, vehicle, self, or team kill, plus a deterministic kill-feed event / icon id helper (`eliminationFeedEntry` / `eliminationIconId`) while keeping existing `EliminationCause` (`ATTACK`, `FALL`, `ARENA_EDGE`, `OTHER`) and `createMatchEvent()` backward-compatible for `packages/server/src/room.ts` and existing `match.test.ts` assertions.

3. **Respawn timing, early protection cancellation & 40-candidate LOS-safe spawn selection (`V-GAME-027`)**:
   - Respawn modes respawn a dead player `3 s` after death (`respawnDelay: 3`) with `2 s` of spawn protection (`protection: 2`), ending protection immediately on the tick the player fires, aims (`Btn.AIM` / ADS), or throws (`Btn.THROW` / grenade), in addition to `attackCount > 0`.
   - Ensure spawn selection across `40` candidate points strictly rejects any candidate with clear enemy line of sight when any out-of-sight candidate exists (raising or guaranteeing the sight-ray budget per spawn so LOS is never skipped in a 16-player FFA), prefers candidates `>= 25 m` from every enemy, and prefers candidates near teammates in team modes (`tdm`).

4. **Strict rules**:
   - Preserve erasable TypeScript, deterministic `Rng` (no `Math.random` / clocks), and zero per-tick heap allocations in `packages/sim/src/saltline/match.ts`.
   - Do NOT edit files outside `touches` (`packages/sim/src/saltline/index.ts` already does `export * from './match.ts'`).

## Verification

- `MALLOC_ARENA_MAX=2 UV_THREADPOOL_SIZE=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560" nice -n 10 pnpm exec vitest run --maxWorkers=2 packages/sim/test/saltline/match.test.ts packages/server/test/room.test.ts`
  - `[cpu]` (`V-GAME-023`) A deals 40 damage and B deals the killing shot 3 s later -> B gets elimination credit and A gets an assist; a player who is shot, heals to full, and falls to their death gives no credit to the shooter; environmental fall/zone death at 9 s credits last damager, at 11 s gives no credit.
  - `[cpu]` (`V-GAME-024`) Produces one death of every cause type (`weapon`, `headshot`, `explosion`, `melee`, `fall`, `zone`, `rescue`, `vehicle`, `self`, `team_kill`) and verifies each appears with the expected cause & icon id in the kill-feed event stream.
  - `[cpu]` (`V-GAME-027`) Across `1,000` simulated respawns in a 16-player FFA, `>= 95%` of spawns have no enemy within `25 m` and `0` spawns have an enemy with clear line of sight; a protected player who fires (or aims/throws) at `0.5 s` loses protection on that tick and takes damage normally.
- `pnpm -r --workspace-concurrency=1 typecheck` and `pnpm exec biome check packages/sim/src/saltline/match.ts packages/sim/test/saltline/match.test.ts`.

## Notes / handoff
- 2026-12-07T09:58:17Z ft-worker-2: claimed
- 2026-12-07T10:23:17Z ft-worker-2: Implemented 10 s environmental kill-credit window + zero-allocation rolling 10 s >=25 hp assist tracking & full-heal lapse (V-GAME-023), all 10 elimination cause categories + kill-feed/icon-id stream (V-GAME-024), and early fire/aim/throw protection cancellation + 40-candidate LOS-safe / TDM teammate-proximate spawns (V-GAME-027). Verified Biome, typecheck, match.test.ts (49/49), room.test.ts (50/50), cpu-check (22/22).
- 2026-12-07T10:23:19Z ft-worker-2: ready for merge: task/T-0025-kill-credit-assists-respawn @ bbc388420f61716fede482237ae4b15b5a6cd9cf
