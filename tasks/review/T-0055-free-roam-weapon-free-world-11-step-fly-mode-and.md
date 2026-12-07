---
id: T-0055
title: Free Roam weapon-free world, 11-step fly mode and zero-damage rules
priority: P0
size: M
vision: [V-MODE-035, V-MODE-036, V-MODE-037]
needs_gpu: false
touches: [packages/sim/src/saltline/free-roam.ts, packages/sim/test/saltline/free-roam.test.ts]
depends: []
owner: ft-worker-2
claimed_at: 2026-12-07T14:01:06Z
heartbeat: 2026-12-07T14:01:06Z
attempts: 0
branch: task/T-0055-free-roam-fly-zero-damage
sha: b6d7edd52e2d9ebbaca80c5ec3aada01356db49e
created_by: ft-planner
created_at: 2026-12-07T13:35:00Z
---

# T-0055 · Free Roam weapon-free world, 11-step fly mode and zero-damage rules

## What to build

Implement the deterministic Free Roam mode rules (`V-MODE-035`, `V-MODE-037`) and the shared Free Roam / Sandbox 11-step Fly Mode controller (`V-MODE-036`) in `packages/sim/src/saltline/free-roam.ts` with comprehensive headless `[cpu]` acceptance tests in `packages/sim/test/saltline/free-roam.test.ts`.

**Guardrails:**
- Stay strictly inside `packages/sim/src/saltline/free-roam.ts` and `packages/sim/test/saltline/free-roam.test.ts`. Do **not** touch `packages/sim/src/saltline/index.ts` (coordinator-owned barrel) or any file owned by another task (`modes-data.ts`, `match.ts`, `npc.ts`, `vehicles.ts`, `player.ts`, `nav.ts`).
- Obey `packages/sim/test/forbidden-imports.test.ts`: zero `three`, `ws`, `node:*`, `@folktown/{client,saltline,server}`, `window.`, `document.`, `Math.random`, `Date.now`, or `performance.now` anywhere in `packages/sim/src/saltline/free-roam.ts` (use `./rng.ts` for deterministic seeded randomness; `node:fs`/`node:zlib` are allowed inside `packages/sim/test/saltline/free-roam.test.ts` to load `collision.bin.gz` and `viewpoints.json`).

1. **Free Roam open-campus world & living-campus population (`V-MODE-035`)**:
   - Export `FREE_ROAM_MODE_CONFIG` (`modeId: 'free-roam'`, `maxHumans: 16`, `hasScores: false`, `hasTimeLimit: false`, `hasArenaBoundary: false`, `combatBots: 0`, `hostileForces: 0`, `civiliansEnabled: true`, `weaponsEnabled: false`, `destructionEnabled: false`).
   - Export `createFreeRoamSession(world, nav, opts?)`:
     - Supports 1–16 human players on the full walkable campus with **no** scores, **no** match clock/time limit, and **no** arena boundary (`evaluateBoundary()` always returns `{ outside: false, countdownS: null, killed: false }` across the entire campus).
     - Populates and steps deterministic living-campus civilian pedestrians (`'student' | 'staff' | 'vendor'`) and civilian street vehicles (`'civilian-vehicle'`) at configurable density (`'empty' | 'light' | 'default' | 'busy'`, default `'default'`), while strictly forbidding combat bots and hostile forces (`combatBotCount === 0` at every tick).

2. **11-step Fly Mode controller (`V-MODE-036`)**:
   - Export `FLY_SPEED_STEPS_MPS = [3, 5, 8, 12, 18, 26, 38, 55, 80, 120, 180] as const` (11 steps; 1-based step 6 = index `5` = `26 m/s`), `FLY_BOOST_MULTIPLIER = 3`, `FLY_MAX_ALTITUDE_M = 1500`, and `DOUBLE_TAP_SPACE_WINDOW_S = 0.30`.
   - Export `createFlyState(initialStep = 6)` and `stepFlyMode(flyState, input, groundHeightAtXZ, dt, allowedMode = 'free-roam')`:
     - Toggles fly only when `allowedMode === 'free-roam' || allowedMode === 'sandbox'`, via `input.toggleFlyKey` (`Y`) or double-tapping `Space` within `DOUBLE_TAP_SPACE_WINDOW_S`.
     - Steps speed index (`1..11` clamped) on mouse wheel / `+/-` (`input.stepDelta`).
     - When flying: disables gravity, solid-box collision, and damage; moves at exact speed `FLY_SPEED_STEPS_MPS[step - 1] * (input.ctrlBoost ? 3 : 1)` (`26 m/s` at step 6, `78 m/s` with `Ctrl`); clamps `y <= 1500` (`FLY_MAX_ALTITUDE_M`); and when descending onto ground (`y <= groundHeightAtXZ(x, z)` with downward vertical input/velocity) snaps cleanly onto `groundHeightAtXZ(x, z)` and exits fly mode (`flying = false`).

3. **Weapon-free & zero-damage Free Roam enforcement (`V-MODE-037`)**:
   - Players spawn in Free Roam with `equippedWeapon: null`, empty weapon slots, `weaponMenuAvailable: false`, `loadoutAvailable: false`, `ammoBoxCount: 0`, `weaponPickupCount: 0`, and `godModeToggleNeeded: false`.
   - `stepFreeRoamPlayer(session, playerId, input, dt)` ignores `fire`, `aim`, `reload`, `melee`, and `throw` inputs completely (emitting `0` shots, `0` melee swings, `0` throws, and `0` damage events).
   - Falls of any height (including `50 m` free-fall onto ground), vehicle-civilian and vehicle-player collisions (including `20 m/s` impacts), and out-of-world rescue (`y < -50` returning player to nearest walkable point) deal `0` damage to players and civilians (`health` stays `100`) and trigger `0` destruction events.

## Read first

- `docs/final-vision.md` §8.7 (`V-MODE-035`, `V-MODE-036`, `V-MODE-037`, lines 3840–3863)
- `packages/sim/src/saltline/bake.ts`, `packages/sim/src/saltline/world.ts`, `packages/sim/src/saltline/player.ts`, and `packages/sim/test/forbidden-imports.test.ts`
- `packages/saltline/src/campus/hifi/viewpoints.json` (`belltower`, `stadium-mall`, `armory` coordinates) and `packages/saltline/public/campus/hifi/collision.bin.gz`

## Acceptance

- [cpu] Test in `packages/sim/test/saltline/free-roam.test.ts` loads `packages/saltline/public/campus/hifi/collision.bin.gz` and walks a player in one continuous Free Roam session from Bell Tower -> Stadium Mall -> Armory with `0` boundary warnings and `0` boundary deaths, and runs a 10-minute (`36,000` ticks at `60 Hz`) Free Roam session at default density confirming `> 0` civilian pedestrians, `> 0` civilian vehicles, and `0` combat bots throughout (`V-MODE-035`).
- [cpu] Test verifies all 11 speed steps `[3, 5, 8, 12, 18, 26, 38, 55, 80, 120, 180]`, `Y` + double-Space toggle, exact `26 m/s` forward speed at step 6 and `78 m/s` with `Ctrl`, strict `1,500 m` altitude ceiling under sustained climb, and automatic exit from fly mode upon landing on ground (`V-MODE-036`).
- [cpu] Test holds `fire`, `aim`, `reload`, `melee`, and `throw` for `60 s` (`3,600` ticks) in Free Roam confirming `0` shots, `0` swings, `0` throws, and `0` damage events, and simulates both a `50 m` fall onto ground and a `20 m/s` vehicle hitting a civilian confirming both player and civilian remain at `100` full health (`V-MODE-037`).
- [cpu] `packages/sim/test/forbidden-imports.test.ts`, `pnpm --filter @folktown/sim test`, and `pnpm -r typecheck` pass.

## Out of scope

- Free Roam vehicle call menu (`V-MODE-038`), world time/weather/density UI & fast travel (`V-MODE-039`), online host guest permissions (`V-MODE-040`), and quests (`V-MODE-041+`).

## Notes / handoff
- 2026-12-07T14:01:06Z ft-worker-2: claimed
- 2026-12-07T14:12:36Z ft-worker-2: Implemented Free Roam open-campus world & civilian pedestrian/vehicle population (V-MODE-035), shared 11-step Fly Mode controller with Y/double-Space toggle, 26 m/s & 78 m/s Ctrl boost, 1500 m ceiling, and ground-landing exit (V-MODE-036), and weapon-free zero-damage invariants across 60s combat inputs, 50 m falls, out-of-world rescue, and 20 m/s vehicle impacts (V-MODE-037) in packages/sim/src/saltline/free-roam.ts + free-roam.test.ts (4/4 in 1.79s, walking Bell Tower -> Stadium Mall -> Armory on collision.bin.gz). Verified Biome, workspace typecheck, forbidden-imports (3/3), and cpu-check (22/22).
- 2026-12-07T14:12:39Z ft-worker-2: ready for merge: task/T-0055-free-roam-fly-zero-damage @ b6d7edd52e2d9ebbaca80c5ec3aada01356db49e
