---
id: T-0063
title: Sniper/RPG/grenade projectiles, 11-arena ammo boxes, mode weapons & rivet hammer
priority: P0
size: M
vision: [V-WPN-010, V-WPN-013, V-WPN-017, V-WPN-032]
needs_gpu: false
touches: [packages/sim/src/saltline/weapon-projectiles-and-melee.ts, packages/sim/test/saltline/weapon-projectiles-and-melee.test.ts]
depends: []
owner: ft-worker-2
claimed_at: 2026-12-07T14:43:03Z
heartbeat: 2026-12-07T14:43:03Z
attempts: 0
branch: task/T-0063-projectiles-ammo-hammer
sha: 4d78d2f0c5ae2912e26274982279bad4d039bd7b
created_by: ft-planner
created_at: 2026-12-07T14:29:48Z
---

# T-0063 · Sniper/RPG/grenade projectiles, 11-arena ammo boxes, mode weapons & rivet hammer

## What to build

Implement shared hitscan vs physical projectile ballistics (`V-WPN-010`), 11-arena cover ammo-box resupply & 5 Battle Royale ammo types (`V-WPN-013`), online/offline weapon availability per mode (`V-WPN-017`), and the rivet hammer melee + quick-swing + server hit validator (`V-WPN-032`) in `packages/sim/src/saltline/weapon-projectiles-and-melee.ts` with headless `[cpu]` acceptance tests in `packages/sim/test/saltline/weapon-projectiles-and-melee.test.ts`.

**Guardrails:**
- Stay strictly inside `packages/sim/src/saltline/weapon-projectiles-and-melee.ts` and `packages/sim/test/saltline/weapon-projectiles-and-melee.test.ts`. Do **not** touch `packages/sim/src/saltline/index.ts` (coordinator-owned barrel), `weapon-handling.ts` (`T-0062`), `weapons.ts`, `hitscan.ts`, or `packages/saltline/src/weapons/*`.
- Obey `packages/sim/test/forbidden-imports.test.ts`: zero `three`, `ws`, `node:*`, `@folktown/{client,saltline,server}`, `window.`, `document.`, `Math.random`, `Date.now`, or `performance.now` anywhere in `packages/sim/src/saltline/weapon-projectiles-and-melee.ts` (use `./rng.ts`, `./world.ts`, `./hitscan.ts`, `./hitbox.ts`; `node:fs`/`node:zlib` are allowed inside `packages/sim/test/saltline/weapon-projectiles-and-melee.test.ts`).

1. **Hitscan & physical projectile ballistics (`V-WPN-010`)**:
   - Classify all 19 roster weapons:
     - Hitscan within max range (with server lag-compensation rewind callback): `m17`, `g18`, `r686`, `mp5`, `p90`, `m4a1`, `akm`, `m870`, `m1014`, `m249`, `mk14`.
     - Sniper projectiles (`m24`, `m82`): muzzle speed `850 m/s`, gravity drop `9.8 m/s²` (`m24` max range `900 m`, `m82` max range `1,200 m`), swept per `60 Hz` tick (with sub-tick analytic ray/parabola intersection so hit time and drop height are exact).
     - Launcher & throwable physical projectiles (`rpg7` `115 m/s` arming after `5.0 m` travel, `frag` `18 m/s` overhand / `9 m/s` underhand `4.0 s` cookable fuse, `flash` `1.5 s` fuse, `smoke`, `c4` `<= 10 m` throw sticking to surface): stepped deterministically at `60 Hz` against world solid boxes and player hit volumes.

2. **11-arena ammo resupply & Battle Royale 5-type loot ammo (`V-WPN-013`)**:
   - Export `ARENA_AMMO_BOXES` covering all 11 campus arenas (`belltower`, `union`, `founders`, `lawson`, `honors`, `krach`, `stadium`, `cary`, `slayter`, `statue`, `third-west`) with **`>= 4` ammo box positions per arena** placed inside the `80 m` minimum arena radius on walkable cover spots (verified against `collision.bin.gz` / arena centres).
   - Export `createAmmoBoxState(arenaId)` and `tryUseAmmoBox(state, boxId, playerLoadoutState, nowS)`:
     - Refills all carried weapons and throwables back to their starting reserve and enters a **`30.0 s` recharge cooldown** (`nowS < readyAtS` refuses refill with `{ refilled: false }`).
   - Export `BR_AMMO_TYPES = ['pistol', 'smg', 'rifle', 'shotgun', 'sniper'] as const` and per-type carry caps used in `'battle-royale'` (where arena ammo boxes are disabled).

3. **Weapon availability by mode, online & offline (`V-WPN-017`)**:
   - Export `ALL_19_WEAPON_IDS` and `getModeWeaponAvailability(modeId, environment: 'single-player' | 'online')` (identical rules offline & online):
     - `'ffa'` & `'tdm'`: `mechanism: 'loadout'`, `loadoutWeaponIds` (`17` ids excluding `'m82'`, `'rpg7'`), `obtainableWeaponIds` (`19` ids including map pickups + `'hammer'`).
     - `'search-and-destroy'`: `mechanism: 'loadout-no-heavy'`, `obtainableWeaponIds` (`17` ids — all `19` strictly **excluding** `'m82'` and `'rpg7'`).
     - `'battle-royale'`: `mechanism: 'loot'`, `obtainableWeaponIds` (`19` ids — `'m82'` and `'rpg7'` via supply drops only, plus `'hammer'`).
     - `'last-stand'`: `mechanism: 'wave-progression'`, `obtainableWeaponIds` (`19` ids — `'m82'` and `'rpg7'` via 5th-wave heavy crates, plus `'hammer'`).
     - `'sandbox'`: `mechanism: 'armoury-unlimited'`, `obtainableWeaponIds` (`19` ids with `unlimitedAmmo: true`).
     - `'free-roam'`: `mechanism: 'weapon-free'`, `obtainableWeaponIds: []`, `loadoutWeaponIds: []` (zero firearms, zero `'hammer'`, zero throwables).

4. **Rivet hammer melee, quick-swing `V` & server hit validation (`V-WPN-032`)**:
   - Export `RIVET_HAMMER_TIMING = { windupS: 0.13, strikeS: 0.09, followThroughS: 0.12, recoverS: 0.26, totalS: 0.60, reachM: 2.2, ringHalfAngleRad: (7 * Math.PI) / 180, frontDamage: 70, backstabAngleDeg: 60 }`.
   - Export `stepHammerSwing(swingState, input, dt, modeId)` supporting dedicated slot-3 hammer swing and quick-melee (`V`) with any weapon equipped in all 6 combat modes (completely disabled in `'free-roam'`).
   - Export `evaluateHammerStrike(attacker, targets, world)` and `validateServerHammerHit(matchState, attackerId, cmd, rewoundTargets, world)`:
     - Casts centre ray + `7°` ring rays out to `2.2 m` (blocked by solid world geometry), hitting the first target within `<= 2.2 m` (`2.0 m` hits, `2.4 m` misses).
     - Deals `70` damage on front/flank hits, and **instant backstab kill** (`damage >= target.health + target.armour`, killing from `100` health in one blow) when attacking from behind within `60°` of the victim's rear direction.
     - Server validator enforces combat mode, alive/non-staggered state, windup/cooldown timing, `<= 2.2 m` lag-compensated reach, and unobstructed world LOS.

## Read first

- `docs/final-vision.md` §7.6 (`V-WPN-010`, `V-WPN-013`, `V-WPN-017`, `V-WPN-032`, lines 3424–3568)
- `packages/sim/src/saltline/hitscan.ts`, `packages/sim/src/saltline/hitbox.ts`, `packages/sim/src/saltline/bake.ts`, and `packages/sim/test/forbidden-imports.test.ts`
- `packages/saltline/public/campus/hifi/collision.bin.gz`

## Acceptance

- [cpu] Ballistics test in `packages/sim/test/saltline/weapon-projectiles-and-melee.test.ts` fires an `m24` shot (`850 m/s`, `9.8 m/s²` gravity) at a target `400 m` away and confirms arrival time `0.47 s ± 0.02 s` and vertical drop `1.1 m ± 0.1 m` without scope zeroing, plus hitscan range cutoffs and `rpg7` `5 m` arming check (`V-WPN-010`).
- [cpu] Ammo resupply test verifies `>= 4` valid in-bounds walkable ammo box coordinates inside every one of the 11 campus arenas against `collision.bin.gz`, verifies using an ammo box twice within `30.0 s` refills only the first time and succeeds again after `30.0 s`, and verifies the 5 Battle Royale ammo types (`V-WPN-013`).
- [cpu] Mode availability test starts all 7 modes in both `'single-player'` and `'online'` configurations and confirms exact obtainable weapon ID sets (including `S&D` excluding `m82`/`rpg7`, `Sandbox` granting all 19 with unlimited ammo, and `Free Roam` returning the empty set `[]`) (`V-WPN-017`).
- [cpu] Rivet hammer test confirms a front hit at `2.0 m` deals `70` damage, a swing at `2.4 m` misses (`0` damage), a strike from directly behind (within `60°` of rear) instantly kills a `100`-health target, `Free Roam` ignores hammer swings, and simulated online server match validation accepts valid `<= 2.2 m` hits while rejecting out-of-range / cooldown-violating swings (`V-WPN-032`).
- [cpu] `packages/sim/test/forbidden-imports.test.ts`, `pnpm --filter @folktown/sim test`, and `pnpm -r typecheck` pass.

## Out of scope

- Bullet wall penetration (`V-WPN-011`), dropped weapon despawn (`V-WPN-012`), and 3D hammer/weapon meshes (`V-WPN-015`).

## Notes / handoff
- 2026-12-07T14:43:03Z ft-worker-2: claimed
- 2026-12-07T14:50:12Z ft-worker-2: Implemented lag-compensated hitscan + exact parabolic 850 m/s sniper, 115 m/s 5 m-armed RPG-7, cookable frag/flash/smoke, and sticky C4 projectiles (V-WPN-010), 44 walkable ground-level cover ammo box positions across all 11 campus arenas with 30 s recharge + 5 BR ammo types (V-WPN-013), online/offline weapon availability across all 7 modes (V-WPN-017), and Rivet Hammer 4-stage melee + quick-swing V + 70-dmg front / 60-deg instant-kill backstab + server validator (V-WPN-032) in packages/sim/src/saltline/weapon-projectiles-and-melee.ts + weapon-projectiles-and-melee.test.ts (4/4 in 1.07s). Verified Biome, workspace typecheck, forbidden-imports (3/3), and cpu-check (22/22).
- 2026-12-07T14:50:14Z ft-worker-2: ready for merge: task/T-0063-projectiles-ammo-hammer @ 4d78d2f0c5ae2912e26274982279bad4d039bd7b
