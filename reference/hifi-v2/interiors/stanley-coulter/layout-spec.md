# Stanley Coulter Hall: walk-in ground floor (hero interior, plan-based)

Code: `packages/saltline/src/campus/hotspots/lib/stanley-coulter-interior.js` (the plan, lights, lazy build), wired by
`packages/saltline/src/campus/hotspots/stanley-coulter.js` (exterior unchanged; the west wing and south block solids are cut
round the rooms from `SCI.HOLLOW`). It replaces the earlier inferred lobby / corridors / tiered lecture hall
(`lib/alt-academic-core-sc-interior.js`, deleted). Poses: `poses.json` here (`afc-world-shots.mjs` format, heights above the
ground, so the floor-1 poses carry the 2.25 m floor in `eye`).

Sources, as tagged below:
- **plan**: the official floor plans (internal reference, not committed; no plan room names, numbers or areas are carried over;
  only public names are used: Stanley Coulter Hall, 1917).
- **map**: the exterior already in `stanley-coulter.js` (ArcGIS footprint, the portal, the west face's window bays).
- **inferred**: no source. No interior photographs of Stanley Coulter were found; finishes are chosen for a renovated 1917
  building now used by College of Liberal Arts departments (terrazzo, cream plaster, oak doors, lay-in ceilings).

## Frame

World x/z (yaw 0, origin [0, 0]); kit y 0 is the vestibule floor at world 1.19 (the top of the seven portal steps); floor 1 is
kit 1.06 (world 2.25), reached by a six-step stair. Plan to world: X = −26.45 + (px − 30.54) · 1.044 + 0.5,
Z = 111.6 − (py − 0.37) · 1.015 (plan feet, fitted on the portal axis and the west-face bays).

## Elements

| Element | Where (world x, z) | Height (kit y) | Source |
|---|---|---|---|
| Portal doorway (stone reveals through the wall) with the glass door pair standing open into the airlock, fanlight to the arch | x −26.9 … −25.0, z 108.1 … 108.5 | doors 2.31, fanlight 3.26 | plan (door line), map (portal) |
| Airlock vestibule: limestone wainscot, terrazzo with a dark border band, walk-off mat, bronze STANLEY COULTER HALL 1917 plaque | x −28.26 … −23.65, z 104.64 … 108.1 | ceiling 4.11 | plan (size), inferred (finishes) |
| Inner bronze storefront screen: sidelights, transom, open glass door pair (leaves swung south, egress) | z 104.64 | 2.45 / 3.3 | plan (screen line, door), inferred (bronze) |
| Stone stair up to floor 1 (6 risers), centre handrail and wall rails, bulkhead at the landing | x −28.26 … −23.65, z 101.5 … 103.3 | rise 1.06 | plan |
| South-leg corridor: terrazzo with border bands, cream plaster, closed oak doors with bronze frames, vision panels and illegible plates, cork boards, a service window with a closed shutter, a bottle filler | x −47.5 … −4.67, z 97.42 … 100.52 | floor 1.06, ceiling 4.11 | plan (walls, doors), inferred (finishes, fittings) |
| Corridor ends: double doors west (between dark sidelights) and east, EXIT signs | x −47.5 / −4.67 | | plan |
| West-leg corridor north along the west wing, double door at its north end | x −47.5 … −45.43, z 73.93 … 97.42 | ceiling 4.11 | plan |
| Two classrooms on the west wall, through open oak doors in the corridor partition: carpet, whiteboard, projection screen and ceiling projector, lectern, 12 / 9 tables with two chairs each | x −53.95 … −47.7, z 73.93 … 83.29 and 83.49 … 91.04 | ceiling 4.31 | plan (rooms, doors), inferred (classroom fit-out) |
| Classroom windows: the west face's floor-1 openings, splayed reveals, stone sills, mullions and a transom bar, roller shades, a daylight panel behind each that follows the time of day | z 75.86 … 77.86, 79.17 … 81.17, 85.79 … 87.79, 89.15 … 90.95 | 1.81 … 4.21 | map (openings) |

Signs: public names only (STANLEY COULTER HALL 1917 on the plaque, EXIT). Door plates are illegible on purpose. The whiteboard
and slide carry generic writing-class notes (no department names).

## Colliders (eager)

- `stanley-coulter.js` `shell()`: the west wing (to 12.9) and the south block (to 14.9) minus the five `SCI.HOLLOW` rects
  (rect subtraction merged back into 11 rects), a ceiling block over each hollow (`proxyFrom` 0, `noNav`; over the doorway from
  4.45), then the unchanged portal cheek walls, piers, lintel, entablature and columns. The envelope faces drawn inside are visual
  only; these solids are their colliders.
- Dry-kit colliders: the floor slabs (solid down to the ground), the stair, the inner storefront (glass included), both glass
  door pairs' swung leaves, the centre stair rail, the corridor partition and the A / B partition (kit walls inset 1 cm from the
  shell faces), the service-window shelf, the bottle filler, lecterns and tables. Closed doors are drawn on the walls (no
  openings behind them).
- navOpen: the portal-to-landing lane, the south-leg corridor and the west leg; the kit's open doors add their own.
- `collision-fixes.json` has only exterior "add" polygons for `stanley-coulter`, so the solids order is free.

**Needs a re-bake** (the colliders changed). The walk (`.scratch/sc-walk.test.ts`, shooter capsule on the module's own
colliders): lawn, steps, portal, airlock, inner doors, up the west half of the stair, the south-leg corridor to both ends, the
west leg to its north door, into both classrooms (front aisle, west aisle, back row), and back down the east half of the stair
and out; the outer and inner leaves, the airlock and corridor end walls, a sidelight, the centre rail, a table, a classroom
window and the A / B partition all block.

## Budget

STRICT gate (interior-budget.mjs, STRICT=1, 7 Dec 2026): ok, 18 draws, 0 shadow, 9,000 tris, 8 lights, own textures 5/7
(~5 MB), geometry 0.8 MB, worst slice 2.5 ms, build 41 ms, show worst 37 ms, lazy meshes, no breaches. About a third of the
triangles are the classroom table and chair legs. 8 lights: vestibule, stair, three in the south-leg corridor, west leg, one per
classroom. 5 own canvas textures (terrazzo, acoustic ceiling, carpet, oak, the sign atlas).

## Simplifications and deviations

- The plan's outer door line is at z ≈ 106.65; the doors stay in the exterior's portal at z 108.1, so the airlock is about
  1.5 m deeper than drawn.
- Only the ground floor's walk-in rooms are built (vestibule, stair, the two corridors, two classrooms); every other room is a
  closed door on the corridor wall, and floor 2, the basement and the 1994 north addition are not built.
- The classroom fit-out (tables in rows, whiteboard, projector) and all finishes are inferred.
- A daylight panel stands behind each classroom window (no exterior view from inside).
