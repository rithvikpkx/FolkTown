---
id: T-0051
title: Minimap 5-zoom & 2s reveal, 3D/Light/Dark big map and stand-in UI string audit
priority: P0
size: M
vision: [V-UI-033, V-UI-034, V-UI-045]
needs_gpu: true
touches: [packages/saltline/src/ui/campus-maps.js, packages/saltline/src/ui/campus-maps.test.ts]
depends: []
owner: 
claimed_at: 
heartbeat: 
attempts: 0
branch: 
sha: 
created_by: ft-planner
created_at: 2026-12-07T12:51:50Z
---

# T-0051 · Minimap 5-zoom & 2s reveal, 3D/Light/Dark big map and stand-in UI string audit

## What to build

Build the FolkTown 5-zoom minimap state/reveal controller (`V-UI-033`), full-screen 3D/Light/Dark campus map with search & waypoints (`V-UI-034`), and comprehensive stand-in UI string table + audit (`V-UI-045`) in `packages/saltline/src/ui/campus-maps.js` and `packages/saltline/src/ui/campus-maps.test.ts`.

**Guardrail:** Stay strictly inside `packages/saltline/src/ui/campus-maps.js` and `packages/saltline/src/ui/campus-maps.test.ts` — do **not** edit `packages/saltline/src/campus/alt/travel-menu.js` (`T-0037`), `data/names.json`, `docs/campus-building-list.md`, or existing `packages/saltline/src/game/minimap*.js`.

1. **Minimap 5-zoom radar & 2 s sound/rule enemy reveal (`V-UI-033`)**:
   - Export `MINIMAP_ZOOM_RADII_M = [55, 95, 160, 280, 480]` and `ENEMY_REVEAL_DURATION_MS = 2000` (`2.0 s`).
   - Export `createMinimapController(options?)`:
     - Cycles/selects strictly among the 5 zoom radii (`55`, `95`, `160`, `280`, `480` m) and toggles orientation between `'rotating'` (heading-up with player yaw) and `'north-up'`.
     - Tracks revealed enemies via `revealEnemy(enemyId, nowMs, reason)` (`reason: 'sound' | 'rule'`):
       - Always emits markers within the active zoom radius for the local player, teammates, objectives, active pings/waypoints, and vehicles.
       - Emits an enemy marker **if and only if** the enemy is inside the zoom radius **and** `nowMs - revealedAtMs < 2000` (`< 2.0 s`) — an unrevealed enemy within `30 m` is **never** drawn, and a revealed enemy disappears from the minimap once `2.0 s` elapse without a new reveal (`V-UI-033`).

2. **Full-screen campus map (`M`), `B` style cycle, stand-in building labels, search & waypoints (`V-UI-034`)**:
   - Export `CAMPUS_MAP_STYLES = ['3d', 'light', 'dark']` and `buildCampusMapIndex(campusBuildingListMarkdown, namesJson)`:
     - Parses every building entry in `docs/campus-building-list.md` and resolves its canonical stand-in `folk` display name from `data/names.json` (e.g. Hovde Hall -> `"Hove Hall"`, Wilmeth Active Learning Center -> `"Wilmore Learning Center"`), guaranteeing **100% of buildings in `docs/campus-building-list.md` have a map label equal to their `folk` name** and zero differing `real` Purdue names appear on map labels (`V-UI-034`).
   - Export `createBigCampusMap(doc, { buildings, onWaypointChange })`:
     - `M` toggles the full-screen map; `B` cycles styles in order `'3d'` -> `'light'` -> `'dark'` -> `'3d'`.
     - Supports pan (`panBy(dx, dz)`) and zoom (`setZoom(...)`), renders stand-in `folk` labels, and provides a search input (`search(query)`): searching `"Hove"` (case-insensitive substring/prefix over `folk` names, never matching hidden `real` names) filters and centres the map camera `(centerX, centerZ)` directly on **Hove Hall** (the Hovde Hall building footprint) (`V-UI-034`).
     - Placing a waypoint (`setWaypoint({ x, z, label })`) updates both the compass bearing/distance descriptor and the minimap waypoint marker (`V-UI-034`).

3. **Stand-in names across all UI strings, subtitles, quests & announcer lines (`V-UI-045`)**:
   - Export `UI_PLACE_AND_ANNOUNCER_STRINGS` (canonical string registry/formatter for map/minimap labels, location cards, loading cards, fast-travel labels, ID card headers, quest prompts, subtitles, and announcer lines — using `"Folk University"` and `"Folktown"`) plus `auditUiStringsAgainstNames(strings, namesJson)`:
     - Scans every string in the UI string tables, subtitle/announcer tables, and generated map labels against `data/names.json`, failing if **any** `real` name that differs from its `folk` counterpart appears, or if `"Purdue"` (case-insensitive) appears anywhere (`V-UI-045`).

## Read first

- `docs/final-vision.md` §13.6 (`V-UI-033`, `V-UI-034`, `V-UI-045`, lines 5873–5904)
- `docs/campus-building-list.md` and `data/names.json`

## Acceptance

- [cpu] Unit test in `packages/saltline/src/ui/campus-maps.test.ts` confirms `MINIMAP_ZOOM_RADII_M` equals `[55, 95, 160, 280, 480]`, rotating vs north-up projection works, an unrevealed enemy within range is not drawn, and a sound/rule-revealed enemy is drawn for `2.0 s` then hidden (`V-UI-033`).
- [cpu] Data & DOM test reads `docs/campus-building-list.md` + `data/names.json`, confirms 100% of listed campus buildings have a map label equal to their `folk` name, confirms `B` cycles `'3d'` / `'light'` / `'dark'`, confirms waypoints propagate to compass + minimap, and confirms searching `"Hove"` centres the map on **Hove Hall** (`V-UI-034`).
- [cpu] String audit test runs `auditUiStringsAgainstNames` across all generated map labels, location/loading labels, subtitle/announcer lines, and UI tables, finding zero differing `real` names from `data/names.json` and zero `"Purdue"` occurrences, and fails on a seeded `"Purdue"` / `"Hovde Hall"` violation (`V-UI-045`).
- [gpu] Opening the big map on the M1 baseline takes `<= 200 ms` (`V-UI-034` `[perf]`, verified on weekly M1 run).
- [cpu] `pnpm test`, `pnpm -r typecheck`, and `pnpm verify:cpu` pass.

## Out of scope

- Editing `packages/saltline/src/campus/alt/travel-menu.js` (`T-0037`), `data/names.json`, or `docs/campus-building-list.md`.
