---
id: T-0059
title: Shared landmark effects table, 2-boost stack and 5 dining-court stations
priority: P0
size: M
vision: [V-INT-026, V-INT-027, V-INT-029]
needs_gpu: false
touches: [packages/sim/src/saltline/landmark-effects.ts, packages/sim/test/saltline/landmark-effects.test.ts]
depends: []
owner: 
claimed_at: 
heartbeat: 
attempts: 0
branch: 
sha: 
created_by: ft-planner
created_at: 2026-12-07T14:01:41Z
---

# T-0059 · Shared landmark effects table, 2-boost stack and 5 dining-court stations

## What to build

Implement the shared landmark effects table, 2-boost stacking engine, per-mode/host-toggle mask, and five campus dining-court station rules (`V-INT-026`, `V-INT-027`, `V-INT-029`) in `packages/sim/src/saltline/landmark-effects.ts` with headless `[cpu]` acceptance tests in `packages/sim/test/saltline/landmark-effects.test.ts`.

**Guardrails:**
- Stay strictly inside `packages/sim/src/saltline/landmark-effects.ts` and `packages/sim/test/saltline/landmark-effects.test.ts`. Do **not** touch `packages/sim/src/saltline/index.ts` (coordinator-owned barrel) or any file owned by another task.
- Obey `packages/sim/test/forbidden-imports.test.ts`: zero `three`, `ws`, `node:*`, `@folktown/{client,saltline,server}`, `window.`, `document.`, `Math.random`, `Date.now`, or `performance.now` anywhere in `packages/sim/src/saltline/landmark-effects.ts` (use `./rng.ts` if needed).

1. **Landmark effects table & shared simulation engine (`V-INT-026`)**:
   - Export `LANDMARK_EFFECTS_TABLE` covering all 7 effect types (`'heal-station'`, `'timed-boost'`, `'item-spawn'`, `'hackable-object'`, `'terminal'`, `'hazard'`, `'objective'`) across campus landmarks, each with:
     - `id`, `landmarkId`, `type`, `triggerBox` (`{ minX, minY, minZ, maxX, maxY, maxZ }`), `useTimeS` (interrupted and reset to `0` if the player takes any damage before completion), `perPlayerCooldownS`, optional `perMatchStock` (or recharge timer), and `modeMask`.
   - Export `createLandmarkEffectsState(opts?)` and `stepLandmarkEffects(state, players, commands, dt)`:
     - Runs identically in single-player worker and online server (tick-for-tick deterministic).
     - Enforces **boost stacking up to `2` distinct landmark boosts at once per player**: applying a 3rd distinct landmark boost replaces the oldest active boost; refreshing the same boost updates its remaining duration.

2. **Mode masks & host toggle (`V-INT-027`)**:
   - All landmark effects active by default in `'ffa'`, `'tdm'`, `'battle-royale'`, `'last-stand'`, and `'sandbox'`.
   - In `'search-and-destroy'`, heal stations and boosts are **off**; only `'objective'`, `'terminal'`, and `'hazard'` effects operate.
   - In `'free-roam'` (weapon-free, zero-damage), **only** peaceful non-combat effects operate (movement boosts `'fast-break'`, `'aviator'`, `'moon-boot'`, climbing wall, elevators, flight simulator, Book Store cosmetics counter, quest givers); heal stations, combat boosts, reveal terminals, hackable robots/drones, Armory weapons cage, fume-hood grenades, damaging hazards, and Wade Utility switchgear are **off** (never granting a weapon, dealing damage, or revealing a player).
   - Room host toggle `hostLandmarkEffectsEnabled === false` disables gameplay landmark effects cleanly across the match.

3. **The five dining courts & 60 s shared cross-court cooldown (`V-INT-029`)**:
   - Declare all 5 dining courts in `LANDMARK_EFFECTS_TABLE`, each with **at least `4` food stations** (`useTimeS: 2.5`, interrupted on taking damage), restoring player health to full (`100`, or `125` for Ford's Hearty max-health cap), granting that court's `45.0 s` boost, and starting a **`60.0 s` per-player shared dining cooldown across all 5 dining courts** (also shareable with PUSH `V-INT-058` via cooldown group `'dining-and-push'`):
     - `ford-dining`: **Hearty** (`+25` max health -> `125` for `45 s`)
     - `wiley-dining`: **Fast Break** (`+15%` sprint speed for `45 s`)
     - `earhart`: **Aviator** (`0` fall damage and `30%` slower airborne descent for `45 s`)
     - `hillenbrand`: **Fortified** (`-15%` incoming weapon/explosive damage for `45 s`)
     - `windsor`: **Second Wind** (`+4` health/s regeneration after `2.0 s` without damage for `45 s`)

## Read first

- `docs/final-vision.md` §4.4–§4.5 (`V-INT-026`, `V-INT-027`, `V-INT-029`–`V-INT-034`, lines 2235–2298)
- `packages/sim/test/forbidden-imports.test.ts`

## Acceptance

- [cpu] Unit tests in `packages/sim/test/saltline/landmark-effects.test.ts` cover every effect type (`heal-station`, `timed-boost`, `item-spawn`, `hackable-object`, `terminal`, `hazard`, `objective`): trigger volume entry, `useTimeS` completion vs interruption on damage, per-player cooldown, finite `perMatchStock` exhaustion, and 2-boost stacking where a 3rd distinct boost evicts the oldest (`V-INT-026`).
- [cpu] Golden-trace equivalence test runs a scripted multi-landmark visit through both a single-player runner and a server runner and asserts tick-for-tick identical state (`V-INT-026`).
- [cpu] Mode-mask test steps every effect under all 7 modes (`ffa`, `tdm`, `search-and-destroy`, `battle-royale`, `last-stand`, `free-roam`, `sandbox`) and with `hostLandmarkEffectsEnabled: false`, verifying S&D disables heals/boosts and Free Roam never grants a weapon, deals damage, or reveals a player (`V-INT-027`).
- [cpu] Dining-court test verifies each of the 5 dining courts (`ford-dining`, `wiley-dining`, `earhart`, `hillenbrand`, `windsor`) defines `>= 4` stations, using a station from `20` health takes `2.5 s` (interrupted on damage), restores full health, grants the court's `45.0 s` boost (verifying Hearty `125` HP, Fast Break `+15%` sprint, Aviator `0` fall damage & `-30%` fall speed, Fortified `-15%` incoming damage, Second Wind `4 HP/s` after `2 s`), and enforces the `60.0 s` cross-court cooldown across all 5 dining courts (`V-INT-029`).
- [cpu] `packages/sim/test/forbidden-imports.test.ts`, `pnpm --filter @folktown/sim test`, and `pnpm -r typecheck` pass.

## Out of scope

- Map/HUD landmark icon screenshots (`V-INT-028` `[gpu]`) and interior 3D visual meshes (`V-INT-030..034` `[gpu]`).
