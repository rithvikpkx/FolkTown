---
id: T-0009
title: Full 19-weapon roster schema, falloff and TTK balance in weapons.json
priority: P0
size: M
vision: [V-WPN-001, V-WPN-008, V-WPN-009, V-WPN-018, V-WPN-029]
needs_gpu: false
touches: [packages/saltline/src/weapons/weapons.json, packages/saltline/src/weapons/roster.js, packages/saltline/src/weapons/roster.test.ts]
depends: []
owner: ft-worker-2
claimed_at: 2026-12-07T08:13:59Z
heartbeat: 2026-12-07T08:13:59Z
attempts: 0
branch: task/T-0009-weapon-roster-falloff-ttk
sha: 8bc767672ca6d9f8bc3d7b44ea89982c4aa7fe20
created_by: ft-planner
created_at: 2026-12-07T05:20:42Z
---

# T-0009 · Full 19-weapon roster schema, falloff and TTK balance in weapons.json

## What to build

Define the complete 19-weapon roster, linear damage-falloff curves, and time-to-kill balance data in `packages/saltline/src/weapons/weapons.json` + helper module `packages/saltline/src/weapons/roster.js` + unit tests `packages/saltline/src/weapons/roster.test.ts` (`V-WPN-001`, `V-WPN-008`, `V-WPN-009`, `V-WPN-018`, `V-WPN-029`).

1. **`packages/saltline/src/weapons/weapons.json` (`V-WPN-001`)**:
   - **Keep the existing top-level `"rifle"` and `"pistol"` model-rig objects intact** so `packages/saltline/src/weapons/models.js` and `weapons-rig.test.ts` continue to work with zero breakage!
   - Add `"weapons"` (or top-level keyed entries alongside a clean `ROSTER_IDS` export in `roster.js`) containing all **19 exact weapon IDs** from `V-WPN-001`:
     - Assault rifles: `m4a1`, `akm`
     - SMGs: `mp5`, `p90`
     - Shotguns: `m870`, `m1014`
     - LMG: `m249`
     - Marksman rifle: `mk14`
     - Sniper rifles: `m24`, `m82`
     - Launcher: `rpg7`
     - Sidearms: `m17`, `g18`, `r686`
     - Melee: `hammer`
     - Throwables: `frag`, `flash`, `smoke`, `c4`
   - Populate every weapon's exact stats from `V-WPN-003`..`010` and `V-WPN-018`..`036` (`id`, `name`, `class`, `slot`, `damage`, `minDamage`, `falloffStart`, `falloffEnd`, `range`, `pellets`, `headMultiplier`, `upperChestMultiplier`, `rpm`, `auto`, `fireMode`, `magSize`, `reserve`, `reloadTac`, `reloadEmpty`, `reloadSeat`, `shellReload`, `adsTime`, `optic`, `fovAds`, `holster`, `draw`, `mobility`, `spread`, `recoil`, `ballistics` / `projectileSpeed` / `gravityDrop`, `explosive` / `fuse` / `splashRadius`, `loadoutAllowed`).
2. **`packages/saltline/src/weapons/roster.js` (`V-WPN-002` presets, `V-WPN-008`, `V-WPN-009`)**:
   - Export `WEAPON_IDS` (the 19 canonical IDs), `getWeaponDef(id)`, `LOADOUT_PRESETS` (the 6 presets from `V-WPN-002`: Rifleman, Breacher, Runner, Marksman, Sniper, Gunner, plus `validateCustomLoadout` rejecting `m82` and `rpg7`), `damageAtDistance(weapon, distMeters, hitZone)` implementing linear falloff between `falloffStart` and `falloffEnd` and `0` beyond `range` (`V-WPN-008`), and `computeBodyTtk(weapon, distMeters, health = 100)` (`V-WPN-009`).
3. **`packages/saltline/src/weapons/roster.test.ts`**:
   - Schema check: loads `weapons.json` and verifies all 19 exact IDs and every required field (`class`, `damage`, `rpm`/fire rate, `magSize`, `reserve`, `reloadTac`/`reloadEmpty`, `spread`, `recoil`, `range`, `mobility`) (`V-WPN-001`).
   - Falloff check: tests `damageAtDistance` at 10 m steps from 0 m past max range for every gun against `weapons.json` (`V-WPN-008`).
   - TTK band balance check at 10 m (`V-WPN-009` & `V-WPN-018`..`031`):
     - assault rifles (`m4a1`, `akm`): `0.20–0.30 s` (`m4a1` 4 hits at 30 m = `0.25 s`, `akm` 3 hits at 20 m = `0.20 s`);
     - SMGs (`mp5`, `p90`): `0.25–0.35 s` at close range;
     - LMG (`m249`): `0.22–0.30 s` (`0.24 s` at 40 m);
     - pump shotgun (`m870`): one-shot kill (`>= 100` damage) within 8 m;
     - marksman rifle (`mk14`): `0.35–0.40 s` (`0.36 s` 3 body hits, or 1 headshot `105.6`);
     - sniper rifles: `m24` one-shot head/upper-chest (`105`), `80` lower body; `m82` one-shot (`160`, kills 100 hp + 100 armour);
     - sidearms (`m17`, `g18`, `r686`): `0.28–0.40 s` (`m17` 3 hits at 15 m = `0.286 s`, unlimited reserve).
   - Loadout preset & `m82`/`rpg7` custom-loadout rejection check (`V-WPN-002`).

## Read first

- `docs/final-vision.md` §7.6 (`V-WPN-001`..`010`, `V-WPN-017`..`036`, lines 3361–3595)
- `packages/saltline/src/weapons/weapons.json`, `models.js`, `hammer.js`, `weapons-rig.test.ts`
- `packages/sim/src/saltline/weapons.ts`

## Acceptance

- [cpu] Schema test loads `weapons.json` and verifies all 19 weapon IDs and all required stat fields (`V-WPN-001`).
- [cpu] Falloff test at 10 m steps matches every gun's curve and drops to 0 past `range` (`V-WPN-008`).
- [cpu] TTK balance test at 10 m passes every class band in `V-WPN-009`, plus exact `m4a1` (`V-WPN-018`), `m17` (`V-WPN-029`), and loadout preset checks (`V-WPN-002`).
- [cpu] Existing `weapons-rig.test.ts`, `pnpm test`, `pnpm -r typecheck`, and `pnpm verify:cpu` pass.

## Out of scope

- 3D GLB weapon model authoring for new guns (separate asset tasks).

## Notes / handoff
- 2026-12-07T08:13:59Z ft-worker-2: claimed
- 2026-12-07T08:23:42Z ft-worker-2: Added full 19-weapon roster + 6 loadout presets in weapons.json (preserving top-level rifle and pistol GLB rig manifests), linear falloff/range + TTK + loadout validation helpers in roster.js, and 5 comprehensive test suites in roster.test.ts covering V-WPN-001, V-WPN-002, V-WPN-008, V-WPN-009, and V-WPN-018..036. Verified: Biome 0 warnings, pnpm -r typecheck green, roster.test.ts (5/5) + weapons-rig.test.ts (10/10) green, @folktown/saltline Vite build green, cpu-check terrain/physics 22/22 green.
- 2026-12-07T08:23:44Z ft-worker-2: ready for merge: task/T-0009-weapon-roster-falloff-ttk @ 8bc767672ca6d9f8bc3d7b44ea89982c4aa7fe20
- 2026-12-07T08:30:47Z ft-integrator: verified on local integrate @ 9aecefe1 (biome, typecheck, roster 5/5 + weapons-rig 10/10 + saltline tests, build, compliance-scan, cpu-check 28/28 ok); staged for Swarm batch 3 push to dev (>= 04:58:00 EST per 2h deploy budget)
