---
id: T-0062
title: Loadouts, weapon switch, tactical/shell reload, spread, recoil and optics
priority: P0
size: M
vision: [V-WPN-002, V-WPN-003, V-WPN-004, V-WPN-005, V-WPN-006, V-WPN-007]
needs_gpu: false
touches: [packages/sim/src/saltline/weapon-handling.ts, packages/sim/test/saltline/weapon-handling.test.ts]
depends: []
owner: ft-worker-2
claimed_at: 2026-12-07T14:22:40Z
heartbeat: 2026-12-07T14:22:40Z
attempts: 0
branch: task/T-0062-weapon-loadouts-handling-optics
sha: fb4e916307ae94d525c51e36a7d7d180e5f8bef7
created_by: ft-planner
created_at: 2026-12-07T14:21:08Z
---

# T-0062 · Loadouts, weapon switch, tactical/shell reload, spread, recoil and optics

## What to build

Implement the shared 19-weapon loadout validator (`V-WPN-002`), holster+draw weapon switching (`V-WPN-003`), tactical/empty seat-point & shell-by-shell reloading (`V-WPN-004`), seeded cone spread with `18 /s` easing (`V-WPN-005`), learnable recoil pattern with ADS/crouch/late-spray scaling & `6.5 /s` recovery (`V-WPN-006`), and optic zoom, breath-hold sway & lens-glint state (`V-WPN-007`) in `packages/sim/src/saltline/weapon-handling.ts` with headless `[cpu]` acceptance tests in `packages/sim/test/saltline/weapon-handling.test.ts`.

**Guardrails:**
- Stay strictly inside `packages/sim/src/saltline/weapon-handling.ts` and `packages/sim/test/saltline/weapon-handling.test.ts`. Do **not** touch `packages/sim/src/saltline/index.ts` (coordinator-owned barrel), `packages/sim/src/saltline/weapons.ts`, or `packages/saltline/src/weapons/weapons.json` (`T-0009` in review).
- Obey `packages/sim/test/forbidden-imports.test.ts`: zero `three`, `ws`, `node:*`, `@folktown/{client,saltline,server}`, `window.`, `document.`, `Math.random`, `Date.now`, or `performance.now` anywhere in `packages/sim/src/saltline/weapon-handling.ts` (use `./rng.ts` for seeded randomness; `node:fs` is allowed inside `packages/sim/test/saltline/weapon-handling.test.ts`).
- Export both `DEFAULT_ROSTER_WEAPON_STATS` (full 19-weapon `V-WPN-018..036` tuning table) **and** `loadWeaponStatsFromJson(rawWeaponsJson)` matching `src/weapons/weapons.json`'s `.weapons` schema (`magSize`, `reserve`, `reloadTac`, `reloadEmpty`, `reloadSeat`, `shellReload`, `adsTime`, `optic`, `fovAds`, `holster`, `draw`, `mobility`, `spread`, `recoil`, `loadoutAllowed`) so `weapons.json` overrides any field seamlessly without code changes.

1. **Loadout presets, 5 custom profile slots & pickup-only weapon rejection (`V-WPN-002`)**:
   - Export the 6 canonical loadout presets (`primary`, `sidearm`, `melee: 'hammer'`, `lethal`, `tactical`):
     - `rifleman`: `m4a1` / `m17` / `hammer` / `frag` / `flash`
     - `breacher`: `m870` / `g18` / `hammer` / `frag` / `flash`
     - `runner`: `mp5` / `m17` / `hammer` / `c4` / `smoke`
     - `marksman`: `mk14` / `r686` / `hammer` / `frag` / `smoke`
     - `sniper`: `m24` / `m17` / `hammer` / `c4` / `smoke`
     - `gunner`: `m249` / `m17` / `hammer` / `frag` / `smoke`
   - Export `validateLoadout(loadout)` and `CustomLoadoutStore` (up to `5` custom slots): strictly rejects `'m82'` and `'rpg7'` in any loadout slot (pickup/supply-drop/Sandbox only), enforces slot classes (`primary` from primary firearms, `sidearm` from `m17|g18|r686`, `melee === 'hammer'`, `lethal` from `frag|c4`, `tactical` from `flash|smoke`), and spawns a player with exact equipped weapon & reserve counts.

2. **Holster + draw weapon switching (`V-WPN-003`)**:
   - Switching from weapon `A` to weapon `B` takes `A.holster + B.draw` (`0.28 s + 0.32 s = 0.60 s` default for `m4a1 -> m17`; `m249` `0.45 s` holster / `0.55 s` draw), cancels any in-progress reload immediately (preserving pre-seat magazine count), and restarts reload from `0.0 s` if switched back later.

3. **Tactical/empty seat-point & shell-by-shell reloading (`V-WPN-004`)**:
   - Magazine weapons (`shellReload: false`): tactical reload when `mag > 0` (`m4a1`: `2.24 s`), empty reload when `mag === 0` (`m4a1`: `2.72 s`), filling the magazine from reserve at exact `reloadSeat` (`m4a1`: `1.44 s` — cancelling at `1.40 s` keeps old count; at `1.45 s` magazine is full, while firing remains locked until full reload duration completes unless switched).
   - Pressing fire on an empty magazine (`mag === 0 && reserve > 0`) triggers automatic reload after `0.32 s`.
   - Shell-loaded weapons (`m870` `0.55 s/shell` tube `6`, `m1014` `0.50 s/shell` tube `7`, `m24` `0.60 s/round` mag `5`) insert `1` round per shell interval and can be interrupted by pressing fire to shoot immediately with whatever rounds were loaded so far.

4. **Spread cone, bloom & `18 /s` easing (`V-WPN-005`)**:
   - Target spread computed from weapon data (`hip`, `ads`, `moveHip`, `moveAds`, `air`, `crouch` reduction) plus accumulated shot `bloom` (added per shot, decaying per second); `currentSpreadRad` eases toward target at rate `18 /s`.
   - Shot ray direction samples uniformly/conically inside `currentSpreadRad` using only the match's seeded PRNG (`./rng.ts`): for `m4a1` standing ADS first shot (`ads: 0.0012 rad`), `1,000` shots at `50 m` land strictly inside radius `50 * tan(0.0012) ≈ 0.0600 m`.

5. **Learnable recoil pattern, ADS/crouch/late-spray scaling & recovery (`V-WPN-006`)**:
   - Deterministic vertical + horizontal recoil kick sequence per weapon scaled by `0.55` while ADS (`adsProgress >= 1`), `0.85` while crouched, and `0.38` after `9` consecutive automatic shots (`shotIndex >= 9`).
   - Recoil holds for `0.09 s` after the last shot, then recovers smoothly back toward zero at `6.5 /s`.

6. **Optics zoom, 4 s breath hold & > 40 m scope glint (`V-WPN-007`)**:
   - Optic target FOV table: `'iron'` & `'red-dot'` -> `52°`, `'holo'` -> `50°`, `'scope-3.5x'` (`mk14`) -> `21°`, `'scope-6x'` (`m24`) -> `12.5°`, `'scope-8x'` (`m82`) -> `9.5°`, reaching target FOV in exact `adsTime` (`fullScreenReticle: true` for `>= 3.5x`).
   - Scopes `>= 3.5x`: holding `H` (`holdBreath`) removes scope sway (`swayAmplitude === 0`) for up to `4.0 s`, after which breath gives out and sway returns at **`2.0×` strength for `2.0 s`** before settling to `1.0×`; `isScopeGlintVisibleToEnemy(aimState, distM, hasLos)` returns `true` when aiming a `>= 3.5x` scope with LOS at `distM > 40`.

## Read first

- `docs/final-vision.md` §7.6 (`V-WPN-002`–`V-WPN-007`, `V-WPN-018`–`V-WPN-031`, lines 3371–3561)
- `packages/sim/src/saltline/weapons.ts`, `packages/sim/src/saltline/rng.ts`, and `packages/sim/test/forbidden-imports.test.ts`

## Acceptance

- [cpu] Loadout test in `packages/sim/test/saltline/weapon-handling.test.ts` spawns a player with all 6 presets confirming exact weapon/throwable IDs, saves/loads 5 custom slots, and confirms custom loadouts containing `'m82'` or `'rpg7'` are rejected (`V-WPN-002`).
- [cpu] Switch test switches from `m4a1` to `m17` confirming the first `m17` shot fires at `0.60 s ± 1` tick (`36 ± 1` ticks at `60 Hz`) and that switching cancels an active reload (`V-WPN-003`).
- [cpu] Reload test verifies `m4a1` reload cancelled at `1.40 s` keeps old magazine while at `1.45 s` magazine is full, verifies `0.32 s` empty-fire auto-reload, and verifies `m870` reloading from `2` to `6` shells interrupted after `2` shells (`1.10 s`) fires immediately with `4` shells in the tube (`V-WPN-004`).
- [cpu] Spread test fires `1,000` standing `m4a1` ADS first shots at `50 m` confirming all `1,000` land inside a `0.06 m`-radius circle (`0.0012 rad` cone), and verifies `loadWeaponStatsFromJson` reads weapon spread states (using `packages/saltline/src/weapons/weapons.json` when `.weapons` is present and a full 19-weapon JSON fixture) matching sim spread output within `0.0001 rad` (`V-WPN-005`).
- [cpu] Recoil test fires a 30-round `m4a1` uncompensated spray verifying camera kick matches the stored deterministic pattern within `0.1°` per shot, verifies ADS spray total kick equals `55% ± 2%` of hip-fire kick, and verifies `0.38×` late-spray scaling after shot 9 and `6.5 /s` recovery after `0.09 s` hold (`V-WPN-006`).
- [cpu] Optics test aims every firearm confirming it reaches its exact optic FOV (`52°`, `50°`, `21°`, `12.5°`, `9.5°`) within `adsTime`, holds breath on `m24` confirming `0` sway for `4.0 s` followed by `2.0×` sway for `2.0 s`, and verifies `> 40 m` scope glint (`V-WPN-007`).
- [cpu] `packages/sim/test/forbidden-imports.test.ts`, `pnpm --filter @folktown/sim test`, and `pnpm -r typecheck` pass.

## Out of scope

- Editing `packages/saltline/src/weapons/weapons.json` (`T-0009` in review), projectile ballistics / ammo boxes / rivet hammer (`T-0063`), and 3D weapon viewmodel screenshots (`V-WPN-015` `[gpu]`).

## Notes / handoff
- 2026-12-07T14:22:40Z ft-worker-2: claimed
- 2026-12-07T14:36:35Z ft-worker-2: Implemented 19-weapon tuning table + weapons.json loader, 6 presets + 5-slot CustomLoadoutStore rejecting m82/rpg7 (V-WPN-002), holster+draw weapon switching cancelling reloads (V-WPN-003), tactical/empty seat-point & interruptible shell-by-shell reloading + 0.32s dry auto-reload (V-WPN-004), seeded conical spread with 18/s easing (V-WPN-005), learnable recoil pattern with 0.55x ADS / 0.85x crouch / 0.38x late-spray scaling & 6.5/s recovery after 0.09s hold (V-WPN-006), and optic FOV zoom, 4s breath hold + 2s 2x sway penalty & >40m scope glint (V-WPN-007) in packages/sim/src/saltline/weapon-handling.ts + weapon-handling.test.ts (6/6 in 126ms). Verified Biome, workspace typecheck, forbidden-imports (3/3), and cpu-check (22/22).
- 2026-12-07T14:36:37Z ft-worker-2: ready for merge: task/T-0062-weapon-loadouts-handling-optics @ fb4e916307ae94d525c51e36a7d7d180e5f8bef7
