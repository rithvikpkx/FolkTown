---
id: T-0058
title: Player-rule combat Bot AI, Easy/Normal/Hard tunings, fairness and anti-stuck
priority: P0
size: M
vision: [V-NPC-013, V-NPC-014, V-NPC-016, V-NPC-019, V-NPC-023, V-NPC-024]
needs_gpu: false
touches: [packages/sim/src/saltline/bot-combat-ai.ts, packages/sim/test/saltline/bot-combat-ai.test.ts]
depends: []
owner: ft-worker-2
claimed_at: 2026-12-07T14:58:30Z
heartbeat: 2026-12-07T14:58:30Z
attempts: 0
branch: 
sha: 
created_by: ft-planner
created_at: 2026-12-07T13:51:53Z
---

# T-0058 · Player-rule combat Bot AI, Easy/Normal/Hard tunings, fairness and anti-stuck

## What to build

Implement the player-rule-enforced combat Bot AI controller (`V-NPC-013`, `V-NPC-019`), Easy / Normal / Hard perception & decision tunings (`V-NPC-014`), tactical behaviour repertoire (`V-NPC-016`), sensory fairness & minimum target-acquisition time (`V-NPC-023`), and 5 s / 10 s anti-stuck replanner (`V-NPC-024`) in `packages/sim/src/saltline/bot-combat-ai.ts` with headless `[cpu]` acceptance tests in `packages/sim/test/saltline/bot-combat-ai.test.ts`.

**Guardrails:**
- Stay strictly inside `packages/sim/src/saltline/bot-combat-ai.ts` and `packages/sim/test/saltline/bot-combat-ai.test.ts`. Do **not** touch `packages/sim/src/saltline/index.ts` (coordinator-owned barrel) or any file owned by another task (`bots.ts`, `npc.ts`, `npc-rules.ts`, `nav.ts`, `player.ts`, `weapons.ts`, `match.ts`).
- Obey `packages/sim/test/forbidden-imports.test.ts`: zero `three`, `ws`, `node:*`, `@folktown/{client,saltline,server}`, `window.`, `document.`, `Math.random`, `Date.now`, or `performance.now` anywhere in `packages/sim/src/saltline/bot-combat-ai.ts` (use `./rng.ts`, `./player.ts`, `./weapons.ts`, `./hitscan.ts`, `./world.ts`, `./nav.ts`; `node:fs`/`node:zlib` are allowed inside `packages/sim/test/saltline/bot-combat-ai.test.ts`).

1. **Bots play strictly by player rules & fight all hostile combatants (`V-NPC-013`, `V-NPC-019`)**:
   - Every Bot has a real physical `PlayerState` body (`100` max health on **all** three `V-NPC-014` difficulties, identical move speeds, weapon damage, spawn protection, and respawn delay to a human player) and acts **solely** by producing a per-tick `PlayerInput` command passed into `stepPlayer` and `stepWeapon` — never mutating position, velocity, health, or ammo outside the player/weapon step functions.
   - Bots evaluate and fight every hostile combatant in the world (other Bots in FFA, opposing-team Bots/humans, hostile operators/robots), never only the human player, and every scoreboard kill comes strictly from a traced simulation hit event (`scoreboardTotalKills === killEvents.length`).

2. **Three difficulty tunings: Easy, Normal, Hard (`V-NPC-014`)**:
   - Export `BOT_DIFFICULTY_TUNINGS` with exact `V-NPC-014` values shared by single-player and server:
     - `easy`: `reactionTimeS: 0.65`, `aimSpreadFarRad: 0.09`, `aimSpreadNearRad: 0.036`, `sightRangeM: 35`, `burstCooldownMinS: 1.1`, `burstCooldownMaxS: 2.3`, `maxSimultaneousAttackers: 1`, `grenadesEnabled: false`, `flankingEnabled: false`
     - `normal`: `reactionTimeS: 0.45`, `aimSpreadFarRad: 0.07`, `aimSpreadNearRad: 0.028`, `sightRangeM: 45`, `burstCooldownMinS: 0.9`, `burstCooldownMaxS: 1.9`, `maxSimultaneousAttackers: 2`, `grenadesEnabled: true`, `flankingEnabled: true`
     - `hard`: `reactionTimeS: 0.30`, `aimSpreadFarRad: 0.05`, `aimSpreadNearRad: 0.02`, `sightRangeM: 60`, `burstCooldownMinS: 0.7`, `burstCooldownMaxS: 1.4`, `maxSimultaneousAttackers: 4`, `grenadesEnabled: true`, `flankingEnabled: true`
   - Export `resolveBotDifficulty(input)` mapping menu selection, URL query `?difficulty=easy|normal|hard` (case-insensitive, defaulting cleanly to `'normal'` on invalid/missing values), and server room setting to the exact tuning object.

3. **Bot behaviour repertoire (`V-NPC-016`)**:
   - Finite-state / utility controller supporting `'roam'`, `'investigate'`, `'engage'`, `'search-last-seen'`, `'retreat-recover'`, `'reload-cover'`, `'pickup-item'`, and `'dining-boost'` (when mode allows):
     - Transitions within `<= 1.0 s` (`60` ticks) upon: hearing an unsuppressed gunshot (`-> 'investigate'`), taking damage from behind (`-> 'investigate' / 'engage'` turning toward attacker), losing line-of-sight on an engaged target (`-> 'search-last-seen'` at last known position), dropping below `35` health (`-> 'retreat-recover'`), emptying magazine (`-> 'reload-cover'`), or spotting a needed weapon/ammo/health pickup in reach (`-> 'pickup-item'`).

4. **Sensory fairness & minimum target acquisition (`V-NPC-023`)**:
   - Bots only know targets perceived via line-of-sight, audible events, damage received, or teammates' shared sightings — zero wallhack tracking of silent occluded targets.
   - Aim interpolation acquires a newly perceived target over `>= 0.15 s` (`>= 9` ticks at `60 Hz`) on every difficulty, and first-shot angular aim error on a newly seen target is strictly `> 0 rad` (never a `0.0 rad` snap shot).

5. **5 s / 10 s anti-stuck detector & goal replanner (`V-NPC-024`)**:
   - Tracks rolling `5.0 s` displacement while pursuing an active movement goal: if progress toward the goal over `5.0 s` is `< 1.0 m`, immediately replans a fresh path/steer escape vector, and if still `< 1.0 m` after a second attempt selects a nearby reachable alternative goal so **zero** Bots remain stuck against a goal for `> 10.0 s` anywhere on the campus bake.

## Read first

- `docs/final-vision.md` §9.2 (`V-NPC-013`, `V-NPC-014`, `V-NPC-016`, `V-NPC-019`, `V-NPC-023`, `V-NPC-024`, lines 4081–4160)
- `packages/sim/src/saltline/player.ts`, `packages/sim/src/saltline/weapons.ts`, `packages/sim/src/saltline/hitscan.ts`, `packages/sim/src/saltline/nav.ts`, `packages/sim/src/saltline/bake.ts`, and `packages/sim/test/forbidden-imports.test.ts`

## Acceptance

- [cpu] Test in `packages/sim/test/saltline/bot-combat-ai.test.ts` runs a 10-minute (`36,000`-tick) headless match verifying every Bot state mutation goes strictly through `stepPlayer` and `stepWeapon`, and verifies Bot health (`100`), move speeds, and weapon damage equal a human player's across Easy, Normal, and Hard (`V-NPC-013`).
- [cpu] Test asserts `BOT_DIFFICULTY_TUNINGS` matches every `V-NPC-014` number (`reactionTimeS`, `aimSpreadFarRad`, `aimSpreadNearRad`, `sightRangeM`, `burstCooldown`, `maxSimultaneousAttackers`, `grenadesEnabled`, `flankingEnabled`) and verifies menu, `?difficulty=easy|normal|hard`, and server room settings all resolve to those exact tunings (`V-NPC-014`).
- [cpu] Scenario tests trigger each of the 6 `V-NPC-016` stimuli (heard shot, damage from behind, lost sight, `< 35` health, empty magazine, nearby dropped weapon/ammo/health) and assert the expected behaviour mode transition occurs within `<= 1.0 s` (`V-NPC-016`).
- [cpu] Headless 31-Bot FFA with an idle player confirms Bots actively eliminate one another, every kill event references a real traced weapon hit, and the scoreboard kill sum equals `killEvents.length` (`V-NPC-019`).
- [cpu] Fairness test places a silent player behind a solid wall for `60 s` confirming zero Bots aim within `30°` of them, and measures newly-seen-target acquisition confirming `acquisitionTimeS >= 0.15` and `firstShotAngularErrorRad > 0` across 100 trials on Easy, Normal, and Hard (`V-NPC-023`).
- [cpu] Anti-stuck soak runs a 30-minute (`108,000`-tick) headless 128-Bot full-campus navigation/roam simulation against `packages/saltline/public/campus/hifi/collision.bin.gz` (using lightweight per-bot goal stepping so the Vitest test completes in `< 5 s` CPU time) and asserts `0` stuck events lasting `> 10.0 s` (`V-NPC-024`).
- [cpu] `packages/sim/test/forbidden-imports.test.ts`, `pnpm --filter @folktown/sim test`, and `pnpm -r typecheck` pass.

## Out of scope

- 200-duel win-rate ladder (`V-NPC-015`), cover-point bake density (`V-NPC-017`), server DanBot 8-room CPU soak (`V-NPC-026`), and M1 Air 128-Bot GPU frame budget (`V-NPC-027` `[perf]`).

## Notes / handoff
- 2026-12-07T14:58:30Z ft-worker-2: claimed
