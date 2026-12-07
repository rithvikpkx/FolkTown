# Birck Nanotechnology Center: entrance atrium and spine (`birck`)

Built by `packages/saltline/src/campus/hotspots/lib/birck-interior.js` (a lazy `interior.build`, with colliders made eagerly) and
wired into `packages/saltline/src/campus/hotspots/birck.js`. It is all code: canvas textures, no GLBs, no Blender.

Frame: FolkTown campus metres (+x east, +z south, +y up). `y` is relative to the module floor; the loader lifts birck.js
onto the terrain (`baseY`). The front faces north (low z), toward the lawn and the Birck sign.

Legend: **[plan]** means it is measured from the building's floor plans (floors 1 and 2; see "Plan calibration").
**[photo]** means it is read from a reference photo. **[inferred]** means it is placed or sized by judgement. **[map]** means
it follows the exterior massing in birck.js (OSM footprint and aerials).

## References

Photos are in `reference/alt/birck-interior/` (see `sources.txt` there for URLs, authors and licences).

| File | Shows | Licence |
|---|---|---|
| fl-1808423723.jpg | skylit slot over the atrium, white walls, black hex-perforated screen, "…Nanotechnology Laboratory" sign | abeolson 2007, all rights reserved: needs-clearance |
| fl-1808424441.jpg | second-floor lounge: tan, blue and sea-green club chairs, black ottomans, white drum tables, curved track lights, glass rail with a light wood cap, the rust wall beyond | needs-clearance |
| fl-1809271388.jpg | ground-floor lobby: cherry panel wall, grey terrazzo, tan and sea-green chairs | needs-clearance |
| fl-1809271234.jpg | Lego atomic force microscope in its glass case | needs-clearance |
| fl-52297650885.jpg | white floor (2022), tan armchairs, hexagon graphic wall, white columns, curved bulkhead | DoD, public domain (confirm) |
| fl-52296171667.jpg | entrance doors in the curtain wall beside the weathering-steel drum | DoD, public domain (confirm) |
| wm-brk-wiki2.jpg | front elevation: curved curtain wall, rust tower, two projecting glass vestibules with paired doors and a canopy | CC BY-SA 4.0 |
| wm-zchen-2023-rm27973.jpg | light wood rail cap on the second-floor rail, white walls, skylit ceiling (2023) | CC BY-SA 4.0 |

## Plan calibration

The building's floor plans (floors 1 and 2) are internal reference material. They are kept outside the repo and are **not**
committed. No room occupants are named here or in the game.

- Scale and anchor: the plan raster was scaled so that the two vestibules and the hall glass line up with the OSM-based
  massing in birck.js (vestibule centres x -903.55 / -884.95, the arc's front-most point z 465.8 on the plan's glass line).
  Floor 1: 0.0334 m per plan pixel. Floor 2: 0.027 m per pixel. There is no rotation or mirror: plan +x is east and plan +y is south.
- Check: the cleanroom block's north wall lands at z ≈ 512 (the lab massing in birck.js), within 0.5 m.
- The plan's slot south edge is z 495.6 (not 493.7 as first estimated).

## Volume

- **[map]** Hall: the curved glass front is an arc, centre (-894.2, 512.3), radius 47.4. It runs from x -911.7 (z 468.2) to x -876.7 (z 468.3); the arc's front-most point is z ≈ 464.9 at x -894.2.
- **[plan]** Wing fronts: the hall's back edge is the two wing fronts, each in cherry panels. West: (wx(472.9), 472.9) to (-902.4, 471.6). East: (-885.7, 471.7) to (ex(472.7), 472.7).
- **[plan]** Spine: a lounge strip running back from the hall between the two spine walls. The walls narrow southward: west x = -902.4 + 0.105·(z − 471.6), east x = -885.7 − 0.1145·(z − 471.7). The strip ends at a curved back wall (centre (-894.2, 517.0), r 10.6, apex z 506.4, ends at z 507.4).
- **[inferred]** Heights: ground floor FY 0.04 (terrazzo), second-floor soffit 4.6, second floor 5.0, upper soffit / bulkhead base 8.6, hall ceiling 12.0, skylight glazing 11.2 over the slot. The door heads follow the facade's 3.0 m transom.
- **[plan] [map]** Rust panel tower (weathering steel): a solid core with corners (-898.7, 465.1), (-889.5, 465.1), (-890.5, 474.3), (-897.7, 474.3). It stands in the hall from the glass back, full height, with doors on its two sides.

## Entrances (sidewalk to hall)

| Id | Where | Outer door (z 463.5) | Inner opening (in the hall glass) | Clear height |
|---|---|---|---|---|
| BRK-VW | west vestibule, x -905.5..-901.6 | paired leaves 1.9 m, held open (swung out to z 462.57) | x ≈ c ± 0.95, snapped to arc vertices; c = -903.55 | 2.5 m outer (transom above), 3.0 m inner |
| BRK-VE | east vestibule, x -886.6..-883.3 | the same | the same; c = -884.95 | the same |

- **[photo] [plan]** (wm-brk-wiki2, fl-52296171667, plan): two projecting glass vestibules either side of the rust tower, white-framed paired doors, a flat canopy.
- **[inferred]** The doors are shown open (FolkTown keeps walk routes open), and so are the exact leaf widths.
- Vestibules: terrazzo floor at 0.02, a walk-off mat, a ceiling light strip at 3.68, an interior box with fog. Colliders: side walls, front curtains either side of the doorway, a transom from 2.5 m, the roof, and the swung leaves.
- Seen from outside while the interior is not built or is hidden, a dark void mesh (`birck-entrance-void`) fills each doorway; it hides once `int.isShown()`.
- While the atrium shows, birck.js swaps the hall curtain wall and the vestibule panes to clear arch glass so they can be seen through from inside (verifier #38, #65).

## Ground floor

- **[photo]** Near-white polished terrazzo (base `#f3f2ee`, fine chips and faint clouding; the 2022 photos show a white floor). The second floor uses white tile.
- **[photo] [plan]** Cherry panel wing fronts from FY to 4.6, with a dark skirting.
- **[plan]** Spine walls (white) with flush double doors (1.8 × 2.4 m) at z 487.6 and 497.8, on both floors and in both walls.
- **[plan]** Back wall: a 7-point arc in cherry. It has doors on its end segments, and the centre's name sign sits above the middle (y 3.13..3.46).
- **[plan]** The elevator core is a diamond (centre (-896.8, 480.7), half-diagonal 2.33) at the slot's north end, with steel double doors: on floor 1 in the south-east face (toward the stair foot), on floor 2 in the north-west face. **[inferred]** which faces carry the doors.
- **[plan]** Eight white round columns (r 0.25) on both floors, either side of the slot: x ≈ -899.9..-897.7 (west) and -888.5..-890.7 (east), at z 478.0, 485.0, 489.5 and 496.7.
- **[photo]** Club chairs in tan, blue and sea green with black ottomans and white drum tables (fl-1808424441, fl-1809271388, fl-52297650885). **[inferred]** their layout, in the hall and the spine.
- **[photo]** The Lego AFM in a glass case (fl-1809271234). **[inferred]** its position.
- **[inferred]** Exit signs over the inner doors and the corridor doors.

## Stair

- **[plan]** A straight stair inside the slot, climbing south (+z), at x -891.7, 1.8 m wide. Flight A runs from z 484.3 to 488.8, rising to a landing at 2.52 (z 488.8..491.1). Flight B runs from 491.1 to 495.6 and reaches the second floor at 5.0. Treads 0.3 m. Terrazzo treads, white stringers, steel rails; a collider per step and solids under the flights.

## Second floor (5.0 m)

- **[plan]** Front strips follow the glass on both sides of the tower. West edge: (wx(469.73), 469.73) to (-898.37, 468.1). East edge: (-889.83, 468.2) to (ex(469.81), 469.81). They join the spine floor behind the tower, which wraps round a long open slot: north edge on the elevator faces at z 478.5, west edge slanting from x -899.4 to -897.2, south edge z 495.6, east edge x -889.2..-890.7.
- **[photo]** Glass rail 1.07 m with a light wood cap at 1.1 m along the strip edges and the slot (fl-1808424441, wm-zchen-2023).
- **[photo]** At the west end, a black hex-perforated screen 2.2 m tall on a dark frame instead of the rail (fl-1808423723).
- **[photo]** White tile floor, lounge chairs, black ottomans, drum tables. **[inferred]** their layout.
- **[inferred]** Downlights in the second-floor soffit.

## Bulkhead, ceiling, skylight

- **[photo]** A white bulkhead from 8.6 to 12 m along the second-floor edge, carrying a colourful hexagon graphic band (fl-52297650885).
- **[photo] [plan]** A skylight over the slot (z 480..495.6) with white mullions every 2 m (fl-1808423723). The rest of the spine has a flat ceiling at the upper soffit.

## Lights (8 of the 8 allowed)

- 2 high fills behind the glass at x -905 and -883.5 (y 10, z 467.6).
- 2 high fills over the slot at x -894.3 (y 10, z 483.5 and 491).
- 2 warm lights under the second floor (y 4.2, z 476.4 and 501.5).
- 2 warm lights on the second floor (y 8.2, at (-894.2, 476.4) and (-894.4, 501.0)).
- Light pools on the floors are baked into the canvas textures (no lights). The old pool under the stair was removed (verifier #38).

## Simplifications

- The corridor doors in the spine walls and the back wall are flush and closed. The rooms behind them are not modelled.
- The rust tower and the elevator are solid cores (no rooms or cars inside).
- The plan's cross corridor behind the back wall is omitted. The interior ends at the back wall.
- Decision (board #34, no owner answer needed; reversible): the interior was extended from the hall into the spine, as the plans show it.

## Ground

- birck.js `afterLift` sinks the terrain under the interior (`int.noGrass`: hall, spine, both vestibules) by `int.sink` (0.08 under the hall, 0.15 under the spine, 0.01 under the vestibules), graded out over `int.sinkBlend` (0.3 m; 3 m round the spine, which is walled in by the massing, so no terrain cell straddling a spine wall rises through the floor). `noGrass` covers the same polygons.

## Collision

- birck.js carves its massing solids round the interior: the tower, notch and core pieces are split into TMW1/TMW2/NOTCHW, TME1/TME2/NOTCHE and COW/COM/COE, so the spine stays walkable. The skin meshes are unchanged.
- The interior's colliders: the floor slab, side and wing walls, spine walls, back wall, rust tower and elevator cores, second-floor slab (per triangle, with the slot hole), rails, hex screen, columns, stair and vestibules.
- A capsule walk (old collision fixes off) passes: outside → vestibule → hall → spine → past the elevator → the stair foot → flight A → landing → flight B → second floor → the west strip, then back down and out. The front and slot rails block.
- **The collision bake changes, so it needs a re-bake** (lander). Audit rect: x -912..-876, z 455..513. The old `birck` collision-fixes module (70 adds) must be spliced or dropped inside that rect.
