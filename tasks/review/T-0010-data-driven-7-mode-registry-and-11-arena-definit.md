---
id: T-0010
title: Data-driven 7-mode registry and 11-arena definitions
priority: P0
size: M
vision: [V-MODE-001, V-MODE-002, V-MODE-004, V-EXP-002]
needs_gpu: false
touches: [data/modes.json, packages/sim/src/saltline/modes-data.ts, packages/sim/test/saltline/modes-data.test.ts]
depends: []
owner: ft-worker-2
claimed_at: 2026-12-07T08:34:07Z
heartbeat: 2026-12-07T08:34:07Z
attempts: 0
branch: task/T-0010-mode-registry-and-arenas
sha: a6ca55d2faa850c2150a09eac3937fd9ac78fc5a
created_by: ft-planner
created_at: 2026-12-07T05:20:44Z
---

# T-0010 · Data-driven 7-mode registry and 11-arena definitions

## What to build

Create the data-driven 7-mode registry and 11-arena specification in `data/modes.json` + TypeScript module `packages/sim/src/saltline/modes-data.ts` + unit tests `packages/sim/test/saltline/modes-data.test.ts` (`V-MODE-001`, `V-MODE-002`, `V-MODE-004`, `V-EXP-002`, `V-EXP-015`).

1. **`data/modes.json` (`V-MODE-001`, `V-MODE-002`, `V-MODE-004`)**:
   - Define the **exact 7 modes**:
     1. `ffa` — label `"Mall Brawl"`, combat match mode, `scoreLimit: 30`, `timeLimit: 600`, `warmup: 15`, `scoreboard: 10`, `teams: 0`, `respawnDelay: 3`, `regen: true`, `weapons: "loadout"`, `civilians: false`, `maxHumans: 16`, `defaultOnlineBots: 8`, `maxSpBots: 31`, `usesArenas: true`.
     2. `tdm` — label `"Gold vs Black"`, combat match mode, `scoreLimit: 50`, `timeLimit: 600`, `warmup: 15`, `scoreboard: 10`, `teams: 2` (`["Old Gold", "Black"]`), `friendlyFireDefault: false`, `respawnDelay: 3`, `regen: true`, `weapons: "loadout"`, `civilians: false`, `maxHumans: 16`, `defaultOnlineBots: 8`, `maxSpBots: 31`, `usesArenas: true`.
     3. `snd` — label `"Search & Destroy"`, round-based combat match mode, `roundsToWin: 6` (first to 6, swap at 5, per §8.4 — check lines 3694–3740 of `docs/final-vision.md` for exact numbers!), `regen: false`, `respawn: false`, `defaultTimeOfDay: "16:00"`, `weapons: "loadout_no_heavy"`, `civilians: false`, `maxHumans: 16`, `maxSpBots: 31`, `usesArenas: true`.
     4. `br` — label `"Campus Royale"`, Battle Royale match mode (check §8.5 lines 3741–3809 of `docs/final-vision.md` for exact circle/loot/time numbers!), `regen: false`, `respawn: false`, `weapons: "loot"`, `civilians: false`, `maxHumans: 16`, `maxSpBots: 128`, `usesArenas: false`.
     5. `last-stand` — label `"Last Stand"`, cooperative wave survival match mode (check §8.6 lines 3810–3839 of `docs/final-vision.md`), `weapons: "all"`, `civilians: false`, `maxHumans: 16`, `maxSpBots: 31`, `usesArenas: true`.
     6. `free-roam` — label `"Free Roam"`, open session (`hasPhases: false`), **peaceful living campus**: `weapons: "none"`, `allowWeapons: false`, `civilians: true`, `civilianTraffic: true`, `nonCombatQuests: true`, `combatQuests: false`, `maxHumans: 16`, `defaultOnlineBots: 0`, `maxSpBots: 0`.
     7. `sandbox` — label `"Sandbox"`, open session (`hasPhases: false`), **combat playground**: `weapons: "all_unlimited"`, `allowWeapons: true`, `godModeAvailable: true`, `spawnMenuAvailable: true`, `combatQuests: true`, `civilians: false`, `civilianTraffic: false`, `maxHumans: 16`, `maxSpBots: 128`.
   - Define the **exact 11 arenas** (`V-MODE-004`):
     `belltower`, `union`, `founders`, `lawson`, `honors`, `krach`, `stadium`, `cary`, `slayter`, `statue`, `third-west` — with campus `(x, z)` coordinates (matching `packages/saltline/src/campus/hifi/arena.js`), stand-in `folk` display names verified against `data/names.json` (never real Purdue names!), radius scaling tiers (`<= 6` players → `80 m`, `7..12` → `110 m`, `13..16` → `140 m`), `edgeCountdownSec: 5`, deterministic ≥ 40 valid spawn offsets/candidates, and ≥ 4 ammo-box placements per arena.
2. **`packages/sim/src/saltline/modes-data.ts`**:
   - Pure TypeScript schema/loader + helpers: `MODES_LIST`, `getModeDef(id)`, `ARENAS_LIST`, `getArenaDef(id)`, `arenaRadiusForPlayers(playerCount)` (`80 | 110 | 140`), `buildMatchRulesFromMode(modeDef, overrides)` so changing `scoreLimit: 20` in mode data ends a bot-only FFA `MatchState` at 20 eliminations with zero code changes (`V-MODE-002`), and `stepArenaBoundary(distFromCenter, radius, outsideTicks)` killing at `5.0 s` (`300` ticks) outside the boundary (`V-MODE-004`).
   - Note: check `packages/sim/test/forbidden-imports.test.ts` before importing JSON or `node:fs` in `packages/sim/src/`! `packages/sim` runs in both browser and Node, so keep `packages/sim/src/saltline/modes-data.ts` free of `node:fs` (import `../../../../data/modes.json` with standard JSON import or keep pure TS data synced/validated against `data/modes.json` in `modes-data.test.ts`!).
3. **`packages/sim/test/saltline/modes-data.test.ts`**:
   - Verifies exact 7 mode IDs, civilian/weapon separation (`free-roam` only has civilians and zero weapons; all 6 combat modes have `civilians === false`), stand-in arena names against `data/names.json`, ≥ 40 spawns and ≥ 4 ammo boxes at `80 / 110 / 140 m` radii, `5.0 s` out-of-bounds death, and `scoreLimit = 20` ending a simulated bot-only FFA at 20 eliminations (`V-MODE-002`, `V-MODE-004`).

## Read first

- `docs/final-vision.md` §1.1 (`V-EXP-002`), §1.4 (`V-EXP-015`), §8.1–§8.9 (`V-MODE-001`..`053`, lines 3596–3980)
- `packages/saltline/src/campus/hifi/arena.js` (current arena centres)
- `data/names.json`
- `packages/sim/test/forbidden-imports.test.ts` (critical: keep `packages/sim/src` browser-safe!)

## Acceptance

- [cpu] Mode registry lists exact 7 mode IDs (`ffa`, `tdm`, `snd`, `br`, `last-stand`, `free-roam`, `sandbox`) with exact civilian/weapon rules (`V-MODE-001`, `V-EXP-002`, `V-EXP-015`).
- [cpu] Changing FFA `scoreLimit` to `20` in mode data ends a bot-only FFA `MatchState` run at 20 eliminations with no code edit (`V-MODE-002`).
- [cpu] Every one of the 11 arenas has a valid stand-in label from `data/names.json`, ≥ 40 valid spawn points, ≥ 4 ammo boxes, closed boundaries at `80 / 110 / 140 m`, and kills a player `1 m` outside after `5.0 s` (`V-MODE-004`).
- [cpu] `pnpm test` (including `forbidden-imports.test.ts`!), `pnpm -r typecheck`, and `pnpm verify:cpu` pass.

## Out of scope

- Title-screen UI buttons in `packages/saltline/src/game/hud.js` (separate UI task once `modes-data` is merged).

## Notes / handoff
- 2026-12-07T08:34:07Z ft-worker-2: claimed
- 2026-12-07T08:48:06Z ft-worker-2: Created data/modes.json (7 modes + 11 campus arenas with stand-in folk labels from data/names.json, 44 campus-bake-verified standing-walkable spawns and 5-6 ammo boxes per arena inside 80/110/140 m radii, 5 s edge countdown, S&D round rules, and BR 900 s ring schedule), pure browser/Node-safe modes-data.ts, and 6 CPU acceptance tests in modes-data.test.ts (including bot-only FFA ending at scoreLimit=20 from edited JSON data and 5.0 s boundary death). Verified: Biome 0 warnings, pnpm -r typecheck green, modes-data (6/6) + forbidden-imports (3/3) green, compliance-scan PASS, cpu-check terrain/physics 22/22 green.
- 2026-12-07T08:48:08Z ft-worker-2: ready for merge: task/T-0010-mode-registry-and-arenas @ a6ca55d2faa850c2150a09eac3937fd9ac78fc5a
- 2026-12-07T09:06:51Z ft-integrator: verified on local integrate @ ad1e7446 over origin/dev f00424de (world d828b6a6): biome, typecheck, modes-data 6/6 + forbidden-imports 3/3, saltline build, compliance-scan, cpu-check 28/28 ok; staged for Swarm batch 3 push to dev (>= 04:58:00 EST per 2h deploy budget)
