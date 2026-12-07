---
id: T-0021
title: Campus frame, 50 control points, bounds, airport nav and Wabash checks
priority: P0
size: M
vision: [V-MAP-001, V-MAP-002, V-MAP-003, V-MAP-007, V-EXP-005]
needs_gpu: false
touches: [packages/map-tools/src/vision-map-check.ts, packages/map-tools/src/vision-map-check.test.ts]
depends: []
owner: 
claimed_at: 
heartbeat: 
attempts: 0
branch: 
sha: 
created_by: ft-planner
created_at: 2026-12-07T05:48:26Z
---

# T-0021 · Campus frame, 50 control points, bounds, airport nav and Wabash checks

## What to build

Create an automated pure-Node map verification test suite `packages/map-tools/src/vision-map-check.test.ts` verifying the P0 `[cpu]` campus extent, coordinate frame, surveyed control points, OSM coverage, airport reachability, and Wabash boundary invariants (`V-MAP-001`, `V-MAP-002`, `V-MAP-003`, `V-MAP-007`, `V-EXP-005`).

**Important file boundaries:**
- Touch **only** `packages/map-tools/src/vision-map-check.test.ts` (plus a small pure helper `packages/map-tools/src/vision-map-check.ts` if desired). Do **not** edit hotspot files, `tools/cpu-check.mjs`, or `data/zones/hifi-campus.json` unless a genuine data bug is found (if you find any real discrepancy in the map data, report exact numbers/IDs in `swarm.mjs note` rather than weakening any check!).

Concrete checks to implement and run in `packages/map-tools/src/vision-map-check.test.ts`:
1. **Single seamless campus map (`V-MAP-001` `[cpu]`, `V-EXP-005` `[cpu]`)**:
   - Assert `data/zones/` ships `hifi-campus.json` as the single playable zone and client boot (`packages/saltline/src/game/boot.js` / `campus/index.js`) loads no zone-picker UI and every mode references the same campus world (`collision.json` world id).
2. **Campus frame & 50 surveyed control points within `1.0 m` (`V-MAP-002` `[cpu]`)**:
   - Using `packages/map-tools/src/geo.ts` (origin anchored at the Bell Tower `lat = 40.42729, lon = -86.91407`, `x` east, `z` south, `y` up), project **50 surveyed control points** across the detailed area — including the Bell Tower centre `(0, 0)`, Engineering Fountain centre `(23.73, -151.06)`, OSM building corners across core/engineering/dorms/athletics/village, and KLAF runway thresholds — and assert each lies within `<= 1.0 m` horizontally of its corresponding geometry in `data/campus.json` / `data/zones/hifi-campus.json`!
3. **Detailed area & lobes completeness (`V-MAP-003` `[cpu]`)**:
   - Over the detailed bounds (`x: -3350..+800`, `z: -1460..+2450`) plus the Celery Bog lobe (`x: -2600..-1200`, `z: -2600..-1400`) and Lilly Nature Center lobe (`x: -2050..-1600`, `z <= -1460..-2900`), compare `data/campus.json` / `data/zones/hifi-campus.json` (plus context/hotspot layers) against the OSM extract and confirm `>= 99%` of OSM building footprints, highways, footways, and water polygons whose centroid lies inside those bounds have map geometry.
4. **Airport (KLAF) nav & road connectivity (`V-MAP-007` `[cpu]`)**:
   - Confirm KLAF sits at `x: -3200..-1100`, `z: 1150..2150`, and verify on both the road graph (`hifi-campus.json` roads) and the baked collision/nav grid (`loadBake` on `packages/saltline/public/campus/hifi/collision.bin.gz`) that a connected path exists from the PMU spawn to the airport terminal apron!
5. **East of the Wabash is non-walkable backdrop (`V-EXP-005` `[cpu]`)**:
   - Load the campus collision/nav bake and zone data, trace the Wabash River centreline, and verify no walkable nav cell, spawn point, or landable/drivable play-bounds surface exists east of the Wabash River (beyond bridge mid-river play bounds). (If the current world still has open nav cells east of the Wabash because play-bounds clipping `V-MAP-005` / `V-MAP-006` is not yet wired into nav generation, check what `collision.bin.gz` and `hifi-campus.json` actually have right now! Never fake a failing check: if a gap exists in `modes/nav.js` or `alt-bake-zone.py`, document the exact finding or fix the pure data/nav mask cleanly and `note` any touched file!).

## Read first

- `docs/final-vision.md` §1.2 (`V-EXP-005`) and §3.1 (`V-MAP-001`, `V-MAP-002`, `V-MAP-003`, `V-MAP-006`, `V-MAP-007`, lines 587–638)
- `packages/map-tools/src/geo.ts`, `osm.ts`, `layout-audit.py`, `map.test.ts`
- `data/campus.json` and `data/zones/hifi-campus.json`
- `packages/sim/src/saltline/bake.ts` and `nav.ts`

## Acceptance

- [cpu] `packages/map-tools/src/vision-map-check.test.ts` passes in `vitest run`, verifying single zone (`V-MAP-001`), 50 control points within `<= 1.0 m` (`V-MAP-002`), `>= 99%` OSM feature presence in detailed bounds + lobes (`V-MAP-003`), connected road + nav path from PMU to KLAF apron (`V-MAP-007`), and east-of-Wabash non-walkability (`V-EXP-005`).
- [cpu] `pnpm test`, `pnpm -r typecheck`, and `pnpm verify:cpu` pass.

## Out of scope

- Editing Ojas's reserved hotspot files (`.swarm/DECISIONS.md`) or committing a re-baked `collision.bin.gz`.
