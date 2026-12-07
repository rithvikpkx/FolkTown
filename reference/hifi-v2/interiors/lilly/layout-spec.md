# Lilly Hall of Life Sciences: interior layout spec (W2, Dec 2026)

Module: `packages/saltline/src/campus/hotspots/lilly.js` (shell, solids) and
`packages/saltline/src/campus/hotspots/lib/alt-academic-core-lilly-interior.js` (the interior plan).
Frame: `createInterior` origin world `[-325.1, 397.2]` (the centre bay's glass plane), yaw 0, floor at the stair landing
(module y 1.4). Local x = world x + 325.1; local z = world z - 397.2 (south, into the building).

## Sources

| file | what it shows | used for |
|---|---|---|
| `ow-lobby-0.jpg` (OfficeWorks) | lobby south wall head-on: walnut panelling, white relief mural (Adolph Wolter), green marble dado and ledge with plants, verde columns, bench units, beige tile with a brown grid and a green/cream checker band | the matched pose; the walnut wall, the mural decal, the dado, the floor pattern, the benches |
| `ow-lobby-1.jpg` (OfficeWorks) | along the storefront: aluminium storefront, marble piers, the light cove, recessed downlights | the storefront line, the cove band, the downlight grid |
| `ow-lobby-2.jpg` (OfficeWorks) | lobby end: glass screen to a stair hall with a lettered frieze, corridor opening, ELEVATOR sign, chamfered verde columns, sand-finish plaster ceiling | the stair-hall screens, the frieze band, the column shape, the ceiling |
| `ow-lobby-3.jpg` (OfficeWorks) | bench detail: grey upholstered backs in white frames, charcoal seats, white tables; the tile's brass strips | the bench units |
| `i01-lecture-hall-en106.jpg` (Flickr, CC BY 2.0) | a Lilly tiered lecture hall: tan split-face block, dark acoustic grid with 2 x 4 troffers, oak modesty panels, continuous laminate tables, concrete steps | 1105's finishes |
| `i02-basement-corridor-dashdrum.jpg` (Flickr) | a Lilly corridor: cream walls, oak doors with louvres and vision strips, oak-framed cork boards, VCT, lay-in ceiling, EXIT sign | both corridors |
| `i03-lily1105-seating-chart.jpg` (Purdue Registrar) | LILY 1105 seating: curved table rows in two banks, centre and side aisles, 446 seats | 1105's tier and aisle layout |
| `i04-lily-g126-seating-chart.jpg` (Purdue Registrar) | LILY G126 seating | cross-check only |
| LILY first-floor plan (internal, **not in the repo**) | room numbers, walls, doors, dimensions | every room's position and size |

The floor plan was registered to the OSM footprint at about 41.7 px/m (the pavilion's front and the east block's corners as
control points). It is internal: it is not committed, and no occupant names from it appear in the game or the docs; only
room numbers do.

## Zones (local metres; LL_ROOMS)

| zone | rect x0, z0 to x1, z1 | ceiling | source |
|---|---|---|---|
| 1H03 vestibule | -10.2, 0.15 to 10.2, 2.8 | 3.0 | plan; finishes inferred (terrazzo, plaster) |
| 1D01 lobby | -13.9, 2.8 to 13.2, 15.5 (walnut wall at 14.6) | 3.6 (cove band), 3.25 (inner) | plan (size), photos (all finishes) |
| 1S06 / 1S01 stair halls | either side of the lobby behind the glass screens | 3.6 | plan (position); interiors inferred; seen only through glass |
| west corridor, rooms 1407 to 1436 | -60, 9.95 to -13.9, 12.85 | 2.9 | plan (doors, the 1418 recess); finishes from i02 |
| south-west stub | -13.3, 14.6 to -9.2, 22 | 2.9 | plan |
| east passage, east corridor (rooms 1101 to 1136, 1403) | 13.2, 9.8 to 18.9, 12.7; 9.3, 12.7 to 14.7, 40 | 2.9 | plan (doors, column line); finishes from i02 |
| passage to 1105 (1104 off it) | 14.7, 34.9 to 19.94, 37.5 | 2.9 | plan |
| LILY 1105 | 19.94, 21.75 to 35.3, 39.7 | 7.0 | plan (walls, door); i01 (finishes); i03 (rows, aisles) |

Rooms behind the corridor doors are closed (doors are decorative, signs carry the room numbers). Only the zones above can be
entered. Real doorways: the centre bay's outer doors and the storefront's centre pair (open), the lobby's west door to the
west corridor, the 1418 recess, the east corridor's door to the 1105 passage, and 1105's entry pair.

## What is photo-based, plan-based and inferred

- **Photo-based:** lobby finishes (walnut wall, the mural, the verde marble dado and ledge with plants, the chamfered verde
  columns, the beige tile with its grid and the checker band, the sand-finish ceiling with the cove along the storefront,
  the downlight grid, the glass screens with a frieze, the ELEVATOR sign, the bench units); corridor finishes (cream walls,
  oak doors with louvres and vision strips, cork boards, VCT, lay-in ceiling, EXIT signs); 1105's finishes (split-face
  block, dark acoustic ceiling, troffers, oak modesty panels, laminate tables, concrete tiers).
- **Plan-based:** every room's position and size, door positions and room numbers, the stair halls' and elevator's
  positions, the east corridor's column line, 1105's walls, entry and stage.
- **Inferred:** the frieze text ("LILLY HALL OF LIFE SCIENCES": the photo shows a lettered band, the words are not legible);
  the smoke doors at the corridor ends; the stair halls' interiors; the elevator's finish; the directory and the TV
  contents; flyers, whiteboard and slide contents; the vestibule's terrazzo; 1105's lectern, desk and screen position.

## Conflicts and decisions

- 1105's back wall is flat in the game; the plan shows a zig-zag. Flat keeps the tiers simple and the colliders few.
- 1105 has 12 curved tiers with 216 seats; the Registrar lists 446. The seat pitch (0.62 m) and the tier depth (1.05 m)
  follow i01 and i03; the plan's room size cannot fit 446 at that pitch on 12 tiers without the balcony rows, which are not
  modelled.
- The storefront's door pairs are 1.8 m wide (the plan's opening scaled to the bays).
- 1105's entry pair was moved to stage level on the west wall (z 35.75 to 37.35) so the passage meets it at floor level;
  the east passage is shortened to end at 18.9.
- West corridor room 1436's door moved 0.7 m east so its sign fits before the end wall; 1403's door moved 0.6 m south for
  the same reason.

## Budgets (measured)

- Draws 23 (limit 40), triangles about 37.4k with the 216 chairs (limit 150k), lights 8 (limit 8).
- Textures specific to the interior: 5 (a 1024 canvas sheet, a 1024 canvas atlas, int-marble 512, int-walnut 512,
  int-mural 1024 x 192), plus the shared `hifi/univ/oak.jpg`.
- Colliders: 264 solids and 105 boxes from the dry pass; the wing's solids are cut round the rooms on a grid
  (`interiorSolids` in lilly.js).

## Matched pose

`tools/alt-core-world-poses-lilly-int.json`, pose `ll-int-lobby`: world (-325.1, 400.6), eye about 1.5 m above the lobby
floor, looking south at the mural (fov 42), approximating `ow-lobby-0.jpg`. The side-by-side is
`docs/alt/shots/academic-core/int-ll-sbs-lobby.jpg`. The match is approximate: the photo's lens and position are estimated.
