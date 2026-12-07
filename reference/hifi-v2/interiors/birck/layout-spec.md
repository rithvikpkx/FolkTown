# Birck Nanotechnology Center: entrance atrium (`birck`)

Built by `packages/saltline/src/campus/hotspots/lib/birck-interior.js` (a lazy `interior.build`, with colliders made eagerly) and
wired into `packages/saltline/src/campus/hotspots/birck.js`. It is all code: canvas textures, no GLBs, no Blender.

Frame: FolkTown campus metres (+x east, +z south, +y up). `y` is relative to the module floor; the loader lifts birck.js
onto the terrain (`baseY`). The front faces north (low z), toward the lawn and the Birck sign.

Legend: **[photo]** means it is read from a reference photo. **[inferred]** means it is placed or sized by judgement
(no plan or measured drawing yet). **[map]** means it follows the exterior massing in birck.js (OSM footprint and aerials).

## References

Photos are in `reference/alt/birck-interior/` (see `sources.txt` there for URLs, authors and licences).

| File | Shows | Licence |
|---|---|---|
| fl-1808423723.jpg | skylit slot over the atrium, white walls, black hex-perforated screen, "…Nanotechnology Laboratory" sign | abeolson 2007, all rights reserved: needs-clearance |
| fl-1808424441.jpg | mezzanine lounge: tan, blue and sea-green club chairs, black ottomans, white drum tables, curved track lights, glass rail with a light wood cap, the rust wall beyond | needs-clearance |
| fl-1809271388.jpg | ground-floor lobby: cherry panel wall, grey terrazzo, tan and sea-green chairs | needs-clearance |
| fl-1809271234.jpg | Lego atomic force microscope in its glass case | needs-clearance |
| fl-52297650885.jpg | white floor (2022), tan armchairs, hexagon graphic wall, white columns, curved bulkhead | DoD, public domain (confirm) |
| fl-52296171667.jpg | entrance doors in the curtain wall beside the weathering-steel drum | DoD, public domain (confirm) |
| wm-brk-wiki2.jpg | front elevation: curved curtain wall, rust tower, two projecting glass vestibules with paired doors and a canopy | CC BY-SA 4.0 |
| wm-zchen-2023-rm27973.jpg | light wood rail cap on the mezzanine rail, white walls, skylit ceiling (2023) | CC BY-SA 4.0 |

No official floor plan was used. Purdue Space Management needs a Purdue sign-in (board #22). If a plan arrives in
`/Users/ojas/Coding/FolkTown/reference/floorplans/BRK/`, re-check every **[inferred]** line below against it.

## Volume

- **[map]** Hall: the curved glass front is an arc, centre (-894.2, 512.3), radius 47.4. It runs from x -911.7 (z 468.2) to x -876.7 (z 468.3); the arc's front-most point is z ≈ 464.9 at x -894.2. Back wall face ZB = 480.9. The side walls (white) start at ZW = 471.2, where the wings begin.
- **[inferred]** Heights: ground floor FY 0.04 (terrazzo), mezzanine soffit 4.6, mezzanine floor 5.0, upper soffit / bulkhead base 8.6, ceiling 12.0. The skylight slot is 3 to 7 m behind the glass line, glazed at 12.28. The facade's glass storey lines (bay 1.55 m, row 1.1 m from y -0.3) give a transom at 3.0 m, which the door heads match.
- **[map]** Rust panel tower (weathering steel): x -898.6..-889.7, back face z 466. It stands in the hall from the glass line back, full height.

## Entrances (sidewalk to hall)

| Id | Where | Outer door (z 463.5) | Inner opening (in the hall glass) | Clear height |
|---|---|---|---|---|
| BRK-VW | west vestibule, x -905.5..-901.6 | paired leaves 1.9 m, held open (swung out to z 462.57) | x ≈ c ± 0.95, snapped to arc vertices; c = -903.55 | 2.5 m outer (transom above), 3.0 m inner |
| BRK-VE | east vestibule, x -886.6..-883.3 | the same | the same; c = -884.95 | the same |

- **[photo]** (wm-brk-wiki2, fl-52296171667): two projecting glass vestibules either side of the rust tower, white-framed paired doors, a flat canopy.
- **[inferred]** The doors are shown open (FolkTown keeps walk routes open), the exact door widths, and the inner door position (straight behind the outer one).
- Vestibules: terrazzo floor at 0.02, a walk-off mat, a ceiling light strip at 3.68, interior box with fog. Colliders: side walls, front curtains either side of the doorway, a transom from 2.5 m, the roof, and the swung leaves.
- Seen from outside while the interior is not built or is hidden, a dark void mesh (`birck-entrance-void`) fills each doorway; it hides once `int.isShown()`.

## Ground floor

- **[photo]** Light grey terrazzo (fl-1809271388). The 2022 photo shows white tile, so the floor may have changed. The mezzanine uses the white tile.
- **[photo]** Cherry panel wall along the back (ZB) from FY to 4.6, with a dark skirting, a light wood double door at the centre (x -894.2, 1.8 × 2.6 m) and a name plate above it (y 3.15..3.65). **[inferred]** door size and position.
- **[photo]** Club chairs in tan, blue and sea green with black ottomans and white drum tables (fl-1808424441, fl-1809271388, fl-52297650885). **[inferred]** layout: rings of four at (-908.3, 470.5), (-899.5, 470.3), (-894.2, 469.6), (-889.4, 470.3), plus pairs along the cherry wall.
- **[photo]** Lego AFM in a glass case (fl-1809271234). **[inferred]** its position.
- **[inferred]** Exit signs over the inner doors and the back door.

## Stair

- **[inferred]** A straight stair at the east end: x -880, width 1.8 m, from 1.8 m behind the glass, 25 risers of 0.2 m on 0.3 m treads, up to the mezzanine at 5.0 m. Terrazzo treads, white stringers, steel rails. No photo shows the stair; check it against a plan.

## Mezzanine (5.0 m)

- **[photo]** A curved slab following the glass, 9.0 m behind the arc (edge zf = arcZ + 9.0), on white round columns (r 0.25) at x -906, -899.5, -893, -886.5. **[inferred]** column count, spacing and the 9 m depth.
- **[photo]** Glass rail 1.07 m with a light wood cap at 1.1 m (fl-1808424441, wm-zchen-2023).
- **[photo]** At the west end (x ≤ -904.5), a black hex-perforated screen 2.2 m tall on a dark frame instead of the rail (fl-1808423723).
- **[photo]** White tile floor, lounge chairs facing the hall, black ottomans, drum tables; light wood single doors in the back wall at x -903 and -886. **[inferred]** door positions.
- **[photo]** Curved black track with spotlights under the upper soffit, 2.2 m behind the edge (fl-1808424441).
- Downlights in the mezzanine soffit on a 2.4 × 2.0 m grid. **[inferred]**

## Bulkhead, ceiling

- **[photo]** A white curved bulkhead from 8.6 to 12 m along the mezzanine edge, carrying a colourful hexagon graphic (y 9.0..11.6, x -906..-882.5) (fl-52297650885).
- **[photo]** A skylight slot in the 12 m ceiling, with white fins across it (fl-1808423723). **[inferred]** its depth (3 to 7 m behind the glass).

## Lights (7 of the 8 allowed)

- 3 high fills under the skylight at x -903, -894, -885, y 10 (intensity 60, distance 26).
- 2 warm lights under the mezzanine (y 4.2, z 478.5) and 2 on the mezzanine (y 8.2, z 478.5).
- Light pools on the floors are baked into the canvas textures (no lights).

## Ground

- birck.js `afterLift` sinks the terrain under the hall and both vestibules to baseY - 0.08 (graded out over 0.3 m), so it stays under the floors at 0.04 and 0.02. Without it, the lawn showed through the terrazzo. `noGrass` covers the same polygons.

## Collision

- The hall prism (piece C in birck.js) is no longer a solid. The interior's colliders replace it: the floor slab, side and back walls, rust tower, mezzanine slab, rail, hex screen, columns, stair and vestibules. **The collision bake changes, so it needs a re-bake** (lander).
