---
id: T-0026
title: Simulated-player bot invariants and Normal/Hard/Brutal difficulty presets
priority: P0
size: M
vision: [V-GAME-037, V-GAME-038]
needs_gpu: false
touches: [packages/sim/src/saltline/bots.ts, packages/sim/test/saltline/bots.test.ts]
depends: []
owner: ft-worker-1
claimed_at: 2026-12-07T10:48:35Z
heartbeat: 2026-12-07T11:01:44Z
attempts: 0
branch: task/T-0026-bot-invariants-and-difficulty-presets
sha: 1be9cad2b2f9c8c555f82e121a3d7c892f1521f9
created_by: ft-planner
created_at: 2026-12-07T07:27:37Z
---

# T-0026 · Simulated-player bot invariants and Normal/Hard/Brutal difficulty presets

## Why

Implements P0 simulated-player bot invariants and Normal / Hard / Brutal difficulty presets in `packages/sim/src/saltline/bots.ts` (`V-GAME-037`, `V-GAME-038`).

## What to build

In `packages/sim/src/saltline/bots.ts` and `packages/sim/test/saltline/bots.test.ts`:

1. **Difficulty presets: Normal, Hard, Brutal (`V-GAME-038`)**:
   - Export `BotDifficulty = 'normal' | 'hard' | 'brutal'` (`BOT_DIFFICULTIES = ['normal', 'hard', 'brutal'] as const`) and preset factory/table (`DIFFICULTY_PRESETS` / `botDifficultyPreset(difficulty)` / `createBotTuneForDifficulty(difficulty)`):
     - **Bot max health**: `100` (`normal`), `115` (`hard`), `130` (`brutal`).
     - **Bot reaction time**: `0.45 s` (`normal`), `0.38 s` (`hard`), `0.30 s` (`brutal`) — ensure unalerted roaming bot reaction time distribution / staggered plan ticks yield measured median reaction times within `+-0.02 s` of `0.45 s`, `0.38 s`, and `0.30 s` across `1,000` sampled reactions!
     - **Max simultaneous firing tokens against one target**: `2` (`normal`), `3` (`hard`), `4` (`brutal`) — enforce strictly in `BotDirector` (including crowd mode when a difficulty preset is configured so `brutal` never grants `> 4` tokens, `hard` never `> 3`, `normal` preset never `> 2`, while keeping default `createBotTune()` backward-compatible for existing `bots.test.ts` tests!).
     - **Player health regeneration parameters** exported on the preset for sim/server/SP callers: regen delay `4.0 s` / `5.5 s` / `7.0 s` and regen rate `25` / `16` / `10` hp/s for `normal` / `hard` / `brutal`.

2. **Bots obey player rules & quiet/unsuppressed weapon hearing (`V-GAME-037`)**:
   - Ensure `Bot` produces standard `Command` inputs stepped through `stepPlayer` / `stepWeapon` with identical hit volumes, ammo, reloads, spread, and movement speed limits (`<= 6.4 m/s * weapon mobility`, never exceeding player sprint speed).
   - Support per-attack hearing radius (`45 m` for unsuppressed firearms vs `15 m` for quiet weapons and melee / hammer strikes when weapon slot or quiet flag is melee/suppressed) while keeping default firearm hearing at `45 m`.

3. **Strict rules**:
   - Preserve erasable TypeScript, deterministic `Rng` (no `Math.random` / clocks), and zero per-tick allocations in `packages/sim/src/saltline/bots.ts`.
   - Keep existing `createBotTune()`, `BOT_TUNE`, `Bot`, and `BotDirector` signatures backward-compatible so `packages/server/src/bots.ts` and existing `bots.test.ts` pass unchanged.
   - Do NOT edit files outside `touches` (`packages/sim/src/saltline/index.ts` already does `export * from './bots.ts'`).

## Verification

- `MALLOC_ARENA_MAX=2 UV_THREADPOOL_SIZE=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560" nice -n 10 pnpm exec vitest run --maxWorkers=2 packages/sim/test/saltline/bots.test.ts packages/server/test/bots.test.ts`
  - `[cpu]` (`V-GAME-037`) Runs a 31-bot (+ 1 player or 32-seat) simulated FFA match using `stepPlayer`, `stepWeapon`, `hitscan`, and `stepMatch` and verifies every elimination corresponds to a physical weapon hit in the simulation log (zero off-screen ambient kills), and verifies maximum measured bot horizontal speed never exceeds `6.4 m/s * weapon mobility`.
  - `[cpu]` (`V-GAME-038`) Samples `1,000` bot reactions per preset (`normal`, `hard`, `brutal`) and verifies median reaction times are within `0.02 s` of `0.45 s`, `0.38 s`, and `0.30 s` respectively, plus preset health (`100/115/130`) and player regen (`4/5.5/7 s` at `25/16/10 hp/s`).
  - `[cpu]` (`V-GAME-038`) Simulates a `10-minute` (`36,000`-tick) Brutal soak with multiple bots engaging a single target and verifies no more than `4` bots hold firing tokens against the same target on any tick.
- `pnpm -r --workspace-concurrency=1 typecheck` and `pnpm exec biome check packages/sim/src/saltline/bots.ts packages/sim/test/saltline/bots.test.ts`.

## Notes / handoff
- 2026-12-07T10:48:35Z ft-worker-1: claimed
- 2026-12-07T11:04:08Z ft-worker-1: Implemented simulated-player bot invariants and Normal/Hard/Brutal difficulty presets in packages/sim/src/saltline/bots.ts + packages/sim/test/saltline/bots.test.ts (V-GAME-037, V-GAME-038): exported BOT_DIFFICULTIES, DIFFICULTY_PRESETS, botDifficultyPreset, createBotTuneForDifficulty, BOT_TUNES_BY_DIFFICULTY, applyBotDifficultyToPlayer, createPlayerTuningForDifficulty, and attackHearingRadius (45 m unsuppressed vs 15 m quiet/suppressed/melee); enforced strict 2/3/4 simultaneous firing token caps in BotDirector across crowd sizes while keeping legacy BOT_TUNE bit-for-bit identical. Verified 1,000-sample reaction medians (0.4500s / 0.3833s / 0.3000s, all within <=0.0033s of 0.45/0.38/0.30s), 36,000-tick Brutal soak (peak 4/4 tokens, 0 violations), 31-bot + 1-player FFA physical hit trace & <=6.4*mobility speed check, full sim+server bot suites (351/351), biome check, pnpm -r typecheck, and cpu-check (28/28).
- 2026-12-07T11:04:11Z ft-worker-1: ready for merge: task/T-0026-bot-invariants-and-difficulty-presets @ 1be9cad2b2f9c8c555f82e121a3d7c892f1521f9
