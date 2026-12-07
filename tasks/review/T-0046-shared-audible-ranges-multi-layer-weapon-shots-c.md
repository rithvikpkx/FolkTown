---
id: T-0046
title: Shared audible ranges, multi-layer weapon shots, combat cues and 13-surface footsteps
priority: P0
size: M
vision: [V-AUD-007, V-AUD-010, V-AUD-012, V-AUD-013]
needs_gpu: false
touches: [packages/shared/src/net/audio-ranges.ts, packages/shared/src/net/index.ts, packages/shared/test/net/audio-ranges.test.ts, packages/saltline/src/audio/sound-catalog.js, packages/saltline/src/audio/sound-catalog.test.ts]
depends: []
owner: ft-worker-2
claimed_at: 2026-12-07T13:10:16Z
heartbeat: 2026-12-07T13:10:16Z
attempts: 0
branch: task/T-0046-audio-ranges-catalog-footsteps
sha: 5b42e5481c60c49a52de8f7c49f1a6d9ea436481
created_by: ft-planner
created_at: 2026-12-07T11:54:34Z
---

# T-0046 · Shared audible ranges, multi-layer weapon shots, combat cues and 13-surface footsteps

## What to build

Build the shared weapon/footstep audible-range constants in `@folktown/shared/net` (`packages/shared/src/net/audio-ranges.ts` + `index.ts`) and the weapon layered-shot catalog, combat-feedback cues, and 13-surface footstep catalog/mapper in `packages/saltline/src/audio/sound-catalog.js` (`V-AUD-007`, `V-AUD-010`, `V-AUD-012`, `V-AUD-013`).

**Guardrails:**
- `packages/shared/src/net/audio-ranges.ts` is checked by `packages/sim/test/forbidden-imports.test.ts`: keep it pure erasable TypeScript with **zero** browser, three.js, `ws`, or `node:*` imports.
- Do **not** edit `packages/saltline/src/game/audio.js` (golden-trace dependency), `packages/saltline/src/audio/spatial-cues.js` (`T-0033`), or `packages/saltline/src/audio/bus-graph.js` (`T-0041`).

1. **Shared weapon & footstep audible-range constants (`packages/shared/src/net/audio-ranges.ts` + `index.ts`, `V-AUD-007`, `V-AUD-013`)**:
   - Export and re-export from `packages/shared/src/net/index.ts`:
     - `RIFLE_AUDIBLE_RANGE_M = 600`, `PISTOL_AUDIBLE_RANGE_M = 300`, `WEAPON_DISTANT_CROSSFADE_M = 150`.
     - `WEAPON_AUDIBLE_RANGE_M` mapping all 19 canonical weapon ids (`m4a1`, `akm`, `mp5`, `p90`, `m870`, `m1014`, `m249`, `mk14`, `m24`, `m82`, `rpg7`, `m17`, `g18`, `r686`, `hammer`, `frag`, `flash`, `smoke`, `c4`) plus legacy tuning slot keys (`rifle`, `shotgun`, `pistol`) to exact audible distances in metres (`600` for rifles/LMG/DMR/snipers, `300` for pistols/SMGs, appropriate ranges for shotguns/explosives/melee) and `weaponAudibleRangeM(weaponId)`.
     - `FOOTSTEP_SURFACES` (`13` canonical surface ids: `'concrete'`, `'brick_pavers'`, `'asphalt'`, `'grass'`, `'dirt_mulch'`, `'gravel'`, `'wood'`, `'metal_grating'`, `'tile_linoleum'`, `'carpet'`, `'shallow_water'`, `'snow'`, `'leaves'`).
     - `FOOTSTEP_RANGE_BY_GAIT_M = { stationary: 0, crouch: 5, walk: 15, sprint: 30 }`, `FOOTSTEP_MUFFLED_SURFACE_SCALE = 0.8` (`20%` reduction on `'snow'` and `'grass'`), `remoteFootstepAudibleRangeM(gait, surface)`, and `isRemoteFootstepAudible(distanceM, gait, surface)` (`distanceM <= range && range > 0`).

2. **Weapon multi-layer shot catalog & crossfade curves (`packages/saltline/src/audio/sound-catalog.js`, `V-AUD-007`)**:
   - Export `WEAPON_SOUND_CATALOG` covering every firearm/weapon in the 19-weapon roster (including `m4a1` and `m17`) and legacy tuning table (`packages/sim/src/saltline/weapons.ts`):
     - Each weapon defines `close`, `mid`, `distant`, `indoorTail`, and `outdoorTail` sample lists with **`>= 4` distinct sample variation paths/ids per layer**.
     - Each weapon's `audibleRangeM` and `distantCrossfadeStartM` (`150 m`) come directly from `@folktown/shared/net` (`weaponAudibleRangeM(id)` and `WEAPON_DISTANT_CROSSFADE_M`).
     - Export `computeWeaponLayerGains(weaponId, distanceM, { indoor })` crossfading smoothly from `close`/`mid` to the `distant` layer beyond `150 m` and returning `0` gain beyond `audibleRangeM`.

3. **Combat feedback sounds & shake-scaled ear-ring (`V-AUD-010`)**:
   - Export `COMBAT_FEEDBACK_SOUNDS` and `resolveCombatFeedbackEvent(event, options?)`:
     - Defines distinct, non-colliding sound ids routed to `bus: 'effects'` for all **7** `V-AUD-010` events:
       `'hit_marker'`, `'headshot'`, `'kill_confirm'`, `'take_damage'`, `'armour_break'`, `'low_health_heartbeat'` (active below `30 HP`), and `'ear_ring'`.
     - `computeEarRingDurationS(shakeScale = 1.0)` returns `4.0 s` by default (`shakeScale = 1.0` / `100%`) and scales down linearly to `1.0 s` (`<= 1.0 s`) when `shakeScale = 0` (`0%` shake) (`V-AUD-010`).

4. **13-surface footstep sets & strict non-fallback ground mapper (`V-AUD-012`, `V-AUD-013`)**:
   - Export `FOOTSTEP_SOUND_CATALOG` covering all **13** `V-AUD-012` surfaces (`concrete`, `brick_pavers`, `asphalt`, `grass`, `dirt_mulch`, `gravel`, `wood`, `metal_grating`, `tile_linoleum`, `carpet`, `shallow_water`, `snow`, `leaves`), each with **`>= 4` variations** for each of `walk`, `run`, `crouch`, `jump`, and `land`.
   - Export `GROUND_MATERIAL_TO_FOOTSTEP_SURFACE` and `mapGroundMaterialToFootstepSurface(material)`:
     - Explicitly maps every collider surface in `packages/saltline/public/campus/hifi/collision.bin.gz` (`concrete`, `wood`, `metal`, `brick`, `stone`, `plaster`, `fabric`, `glass`), every landcover/context tag in `packages/saltline/public/campus/ctx/land.json`, and campus zone/interior floor material aliases (`terrazzo`, `linoleum`, `tile`, `asphalt`, `road`, `path`, `paver`, `lawn`, `turf`, `mulch`, `dirt`, `gravel`, `carpet`, `rug`, `grating`, `stair_metal`, `water`, `puddle`, `snow`, `ice`, `leaves`, `foliage`) to one of the 13 `FOOTSTEP_SURFACES`.
     - **Zero default fallback to `'concrete'`**: passing an unknown, empty, or unmapped material string throws a `RangeError` (`V-AUD-012`).
   - Re-export / wire `remoteFootstepAudibleRangeM` and `isRemoteFootstepAudible` from `@folktown/shared/net` so client audio and server fairness checks share the single source of truth (`V-AUD-013`).

## Read first

- `docs/final-vision.md` §13 (`V-AUD-007`, `V-AUD-010`, `V-AUD-012`, `V-AUD-013`, lines 6014–6085)
- `packages/shared/src/net/index.ts` and `packages/sim/test/forbidden-imports.test.ts`
- `packages/sim/src/saltline/weapons.ts` (read-only)

## Acceptance

- [cpu] Data & unit tests in `packages/saltline/src/audio/sound-catalog.test.ts` and `packages/shared/test/net/audio-ranges.test.ts` confirm every weapon has `close`, `mid`, `distant`, `indoorTail`, and `outdoorTail` layers with `>= 4` variations each, rifles = `600 m`, pistols = `300 m`, distant crossfade > `150 m`, and audible ranges are imported from `@folktown/shared/net` (`V-AUD-007`).
- [cpu] Unit test raises all 7 combat-feedback events (`hit_marker`, `headshot`, `kill_confirm`, `take_damage`, `armour_break`, `low_health_heartbeat`, `ear_ring`), confirms 7 distinct sound ids all on `bus === 'effects'`, and confirms ear-ring duration is `4.0 s` by default and `<= 1.0 s` with shake set to `0%` (`V-AUD-010`).
- [cpu] Data test confirms all 13 `V-AUD-012` surfaces have `>= 4` variations for `walk`, `run`, `crouch`, `jump`, and `land`, scans `collision.bin.gz` and `ctx/land.json` materials to confirm 100% map explicitly with no default fallback, and confirms an unknown material throws rather than falling back to `concrete` (`V-AUD-012`).
- [cpu] Unit test confirms remote footstep audibility at each boundary `±1 m` (`30 m` sprint, `15 m` walk, `5 m` crouch, `0 m` stationary) and the `20%` reduction on `snow` and `grass` (`24 m`, `12 m`, `4 m`) read from `@folktown/shared/net` (`V-AUD-013`).
- [cpu] `packages/sim/test/forbidden-imports.test.ts`, `pnpm test`, `pnpm -r typecheck`, and `pnpm verify:cpu` pass.

## Out of scope

- Editing `packages/saltline/src/game/audio.js`, `packages/saltline/src/audio/spatial-cues.js` (`T-0033`), or `packages/saltline/src/audio/bus-graph.js` (`T-0041`).

## Notes / handoff
- 2026-12-07T13:10:16Z ft-worker-2: claimed
- 2026-12-07T13:19:24Z ft-worker-2: Implemented shared weapon & remote-footstep audible-range constants in @folktown/shared/net (packages/shared/src/net/{audio-ranges,index}.ts) and multi-layer weapon shot catalog, 150 m distant crossfade curves, 7 Effects-bus combat feedback cues (including shake-scaled 4s..1s ear-ring and <30 HP heartbeat), 13-surface footstep catalog, and non-fallback ground material mapper in packages/saltline/src/audio/sound-catalog.js. Verified Biome, workspace typecheck, audio-ranges.test.ts (2/2), sound-catalog.test.ts (6/6 scanning collision.bin.gz, ctx/land.json, and hifi-campus.json), forbidden-imports.test.ts (3/3), and cpu-check (22/22).
- 2026-12-07T13:19:30Z ft-worker-2: ready for merge: task/T-0046-audio-ranges-catalog-footsteps @ 5b42e5481c60c49a52de8f7c49f1a6d9ea436481
