---
id: T-0057
title: NPC perception, damage matrix, stand-in names, civilian safety and 24h schedule
priority: P0
size: M
vision: [V-NPC-009, V-NPC-010, V-NPC-011, V-NPC-028, V-NPC-038, V-NPC-039, V-NPC-056]
needs_gpu: false
touches: [packages/sim/src/saltline/npc-rules.ts, packages/sim/test/saltline/npc-rules.test.ts]
depends: []
owner: ft-worker-1
claimed_at: 2026-12-07T14:11:21Z
heartbeat: 2026-12-07T14:11:21Z
attempts: 0
branch: task/T-0057-npc-perception-damage-and-schedule
sha: 677b2a99bf1a8e20857aeeb212cdf0b897923da2
created_by: ft-planner
created_at: 2026-12-07T13:51:50Z
---

# T-0057 · NPC perception, damage matrix, stand-in names, civilian safety and 24h schedule

## What to build

Implement the shared NPC perception model (`V-NPC-009`), NPC damageability & mode spawn matrix (`V-NPC-010`, `V-NPC-038`, `V-NPC-039`, `V-NPC-056`), fictional stand-in name & dialogue blocklist validator (`V-NPC-011`), and deterministic 24-hour Free Roam campus schedule model (`V-NPC-028`) in `packages/sim/src/saltline/npc-rules.ts` with comprehensive headless `[cpu]` acceptance tests in `packages/sim/test/saltline/npc-rules.test.ts`.

**Guardrails:**
- Stay strictly inside `packages/sim/src/saltline/npc-rules.ts` and `packages/sim/test/saltline/npc-rules.test.ts`. Do **not** touch `packages/sim/src/saltline/index.ts` (coordinator-owned barrel) or any file owned by another task (`npc.ts`, `bots.ts`, `free-roam.ts`, `mode-rules.ts`, `match.ts`, `player.ts`, `nav.ts`).
- Obey `packages/sim/test/forbidden-imports.test.ts`: zero `three`, `ws`, `node:*`, `@folktown/{client,saltline,server}`, `window.`, `document.`, `Math.random`, `Date.now`, or `performance.now` anywhere in `packages/sim/src/saltline/npc-rules.ts` (use `./rng.ts` for seeded randomness; `node:fs` is allowed in `packages/sim/test/saltline/npc-rules.test.ts` to read `data/names.json`).

1. **Shared NPC perception model: sight, hearing, darkness & weather (`V-NPC-009`)**:
   - Export `evaluateNpcSight(observer, targetPos, env, occluders)`:
     - Eye-to-eye ray inside the observer's view cone (`fovRad`, base `sightRangeM`).
     - Passes through `'glass'` occluders (`transparent: true`), blocked by `'wall'` occluders and `'foliage'` occluders with thickness `> 2.0 m` (`<= 2.0 m` foliage does not block).
     - Effective sight range scales by `0.60` (`60%`) at night (`isNight: true`) when target is away from lamps (`underLamp: false`; `1.0` when `underLamp: true`), and by `0.50` (`50%`) in `'heavy-rain'`, `'snow'`, or `'fog'` (multiplicative or minimum per `V-NPC-009` — document and test each state explicitly).
   - Export `WEAPON_HEARING_RADIUS_M` (`rifle: 150`, `pistol: 90`, `suppressed: 25`, `explosion: 300`, `vehicle_crash: 80`) and `canNpcHearSound(npcPos, soundEvent, wallCountBetween)`:
     - Audible radius scales by `0.30 ** wallCountBetween` (`30%` per intervening wall: rifle outdoors `150 m` -> heard at `149 m`, not at `151 m`; through `1` wall `150 * 0.30 = 45 m` -> heard at `45 m`, not at `46 m`).

2. **Damageability matrix, civilian Free-Roam exclusivity & unharmable quest givers (`V-NPC-010`, `V-NPC-038`, `V-NPC-039`, `V-NPC-056`)**:
   - Export all 16 canonical NPC types:
     - Combat/robot damageable in combat modes (`'ffa'`, `'tdm'`, `'search-and-destroy'`, `'battle-royale'`, `'last-stand'`, `'sandbox'`): `'bot'`, `'ironvale'`, `'target'`, `'bodyguard'`, `'lab-robot'`, `'moonship'`, `'drone'`.
     - Never damageable in any mode: `'campus-defence'`, `'quest-giver'`, `'wildlife'`.
     - Civilians (spawn **only** in `'free-roam'`, never in any of the 6 combat modes, and never damageable anywhere): `'student'`, `'staff'`, `'vendor'`, `'crowd'`, `'driver'`, `'pilot'`.
   - Export `isNpcAllowedInMode(npcType, modeId)` and `CIVILIAN_BEHAVIOUR_STATES` (strictly peaceful states such as `'walk'`, `'study'`, `'eat'`, `'chat'`, `'wait-crosswalk'`, `'sit'`, `'drive'` — zero `'gunfire'`, `'panic'`, or `'flee-from-shooter'` states).
   - Export `resolveNpcInteractionAndDamage(npc, damageSource, modeId)`:
     - In `'free-roam'`, **nothing** deals damage to any entity (`damageDealt: 0`, `hitMarker: null`, `bloodDecal: false`, `killFeedEvent: null`).
     - For civilians (`'student'`, `'staff'`, `'vendor'`, `'crowd'`, `'driver'`, `'pilot'`), never emits a hit marker, blood decal, kill feed event, death, or ragdoll; a vehicle or player contact (e.g. car at `60 km/h` = `16.67 m/s`) displaces the civilian smoothly aside with `0` health loss.
     - For `'quest-giver'` (`V-NPC-056`), takes `0` damage, `0` knockback, `0` ragdoll, and `0` displacement from every weapon, explosive, fall, player push, or vehicle impact (`vehicleStoppedOnContact: true`), returning `crosshairState: 'no-target'` (`canFireAtTarget: false`), and snaps back to anchor spot within `<= 1 s` if ever externally offset.

3. **Stand-in names & dialogue blocklist validator (`V-NPC-011`)**:
   - Export `FICTIONAL_PMC_NAME = 'Ironvale Security'`, canonical fictional Bot callsigns (`>= 128`), quest-giver titles (`"the President"`, `"the Dean"`, `"the Coach"`, `"the Flight Instructor"`, `"the Lab Director"`, etc.), Ironvale operator/target labels, vendor labels, and dialogue lines.
   - Export `validateNpcTextAgainstBlocklist(strings, namesJsonData)` scanning every NPC name, title, faction, and dialogue string case-insensitively against all `real` entries in `data/names.json` plus `"Purdue"`, `"Boilermaker"`, `"Hoosier"`, `"Indiana University"`, `"Crimson State"`, and `"Hail Purdue"`, returning `{ ok: boolean, violations: string[] }`.

4. **24-hour Free Roam schedule population curve (`V-NPC-028`)**:
   - Export `SCHEDULE_POPULATION = { students: 4000, staff: 300, maxDrawnAroundPlayer: 250 }` and `createDailyPopulationSchedule(seed)`:
     - Generates deterministic 24-hour weekday plans for `4,000` students and `300` staff.
     - `samplePopulationAtMinuteOfDay(schedule, minuteOfDay, playerPos)` computes outdoor-and-visible headcount across `00:00–24:00`: peaks during weekday class-change windows (`08:20` to `16:30`), sits at `35% ± 5%` of peak in the evening (`19:00–22:00`), and sits at `5% ± 5%` of peak overnight (`02:00–06:00`), capping drawn full/reduced entities around the player at `<= 250` while simulating the remainder abstractly (`totalSimulated === 4300`).

## Read first

- `docs/final-vision.md` §9.1 & §9.3 & §9.6 (`V-NPC-009`, `V-NPC-010`, `V-NPC-011`, `V-NPC-028`, `V-NPC-038`, `V-NPC-039`, `V-NPC-056`, lines 4049–4068, 4185–4190, 4248–4260, 4374–4379)
- `data/names.json` and `packages/sim/test/forbidden-imports.test.ts`

## Acceptance

- [cpu] Unit tests in `packages/sim/test/saltline/npc-rules.test.ts` verify sight through glass, blocked by wall & `> 2 m` foliage, night `60%` range away from lamps vs full under a lamp, `50%` range in heavy rain/snow/fog, and gunshot hearing at `149 m` vs `151 m` outdoors and `45 m` vs `46 m` through 1 wall (`V-NPC-009`).
- [cpu] Table-driven Sandbox & Free Roam tests fire every weapon class, explosion, fall, and vehicle impact (`60 km/h` car) at every allowed NPC type: health changes strictly match the `V-NPC-010` matrix, combat modes spawn `0` civilians and `0` civilian vehicles over 10-minute runs, civilian behaviour states contain zero gunfire/panic/flee-from-shooter states, civilians never produce hit markers/blood/kill-feed events, and quest givers record `0` health loss, `0` displacement after `1 s`, `vehicleStoppedOnContact === true`, and `'no-target'` crosshair state (`V-NPC-010`, `V-NPC-038`, `V-NPC-039`, `V-NPC-056`).
- [cpu] Blocklist test loads `data/names.json` and scans every NPC callsign, quest-giver title, faction (`Ironvale Security`), vendor, and dialogue string against all `real` entries in `data/names.json` plus `"Purdue"`, `"Boilermaker"`, `"Hoosier"`, `"Indiana University"`, `"Crimson State"`, `"Hail Purdue"` (`0` hits), and confirms deliberate blocklist strings fail (`V-NPC-011`).
- [cpu] Headless 24-hour Free Roam schedule test (`4,000` students + `300` staff, sampled every `10` game-minutes) confirms weekday class-change peak (`08:20–16:30`), evening ratio within `35% ± 5` percentage points of peak, `02:00–06:00` night ratio within `5% ± 5` percentage points of peak, and drawn count `<= 250` (`V-NPC-028`).
- [cpu] `packages/sim/test/forbidden-imports.test.ts`, `pnpm --filter @folktown/sim test`, and `pnpm -r typecheck` pass.

## Out of scope

- Distance-tier GPU fly-through (`V-NPC-008`), 3D character mesh/impostor rendering (`V-NPC-012`), and combat bot tactics (`T-0058`).

## Notes / handoff
- 2026-12-07T14:11:21Z ft-worker-1: claimed
- 2026-12-07T14:20:01Z ft-worker-1: Implemented V-NPC-009, V-NPC-010, V-NPC-011, V-NPC-028, V-NPC-038, V-NPC-039, and V-NPC-056 in packages/sim/{src,test}/saltline/npc-rules*: shared eye-to-eye view-cone sight (glass transparent, wall & >2 m foliage blocked, 60% unlit night, 50% heavy-rain/snow/fog) + 0.30^walls gunshot hearing; 16-type NPC damageability & mode-spawn matrix (0 civilians/traffic in all 6 combat modes, peaceful-only civilian states, 60 km/h vehicle gentle displacement with 0 HP loss/markers/blood, unharmable quest givers snapping back to anchor in <=1 s with vehicle stop & no-target crosshair); 128 stand-in callsigns + Ironvale Security + data/names.json blocklist scanner; and deterministic 4,000-student + 300-staff 24h schedule (08:20-16:30 peak, 35% evening, 5% overnight, <=250 drawn). Verified biome, forbidden-imports, vitest (9/9), typecheck, and cpu-check (28/28) @ 677b2a99bf1a8e20857aeeb212cdf0b897923da2.
- 2026-12-07T14:20:04Z ft-worker-1: ready for merge: task/T-0057-npc-perception-damage-and-schedule @ 677b2a99bf1a8e20857aeeb212cdf0b897923da2
