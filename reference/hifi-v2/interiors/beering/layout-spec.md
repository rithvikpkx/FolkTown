# Beering Hall: walk-in ground floor with the drum classroom (hero interior)

Code: `packages/saltline/src/campus/hotspots/lib/beering-interior.js` (the plan, lights, lazy build, the porch storefront glass),
wired by `packages/saltline/src/campus/hotspots/beering.js` (exterior unchanged except the porch glass; the west block, tall
wing, tower and drum solids are split round the rooms). It replaces the earlier inferred interior
(`lib/alt-academic-core-beering-interior.js`, deleted). Poses: `poses.json` here (`afc-world-shots.mjs` format, heights above the
ground). Photos: the 13 `photo-*.jpg` here (sources in `sources.txt`, all needs-clearance, reference only, not shipped).

Sources, as tagged below:
- **plan**: the official floor plans (internal reference, not committed; no plan room names, numbers or areas are carried over;
  only public names are used: Beering Hall, College of Liberal Arts, College of Education).
- **photo**: the photos here: the 2014 vestibule, lobby and elevator-lobby views, the 2025 first-floor elevator lobby and floor,
  the 2024 basement commons (furniture character), the upper drum room (window rhythm).
- **map**: the exterior already in `beering.js` (OSM footprint, the east porch, the drum and its window facets).
- **inferred**: no source; chosen to fit the plan's walls and the photos' character.

## Frame

World x/z (yaw 0, origin [0, 0]); kit y 0 is the ground floor at the module base BY = 0.05. The porch glazing plane is
x −168.05; the hall runs north–south along the west block's east side (x −186.75 … −177.6); the drum lies east of it, south of
the vestibule (z 199.95 … 226.35), bounded by the exterior arc.

## Elements

| Element | Where (world x, z) | Height (kit y) | Source |
|---|---|---|---|
| Porch door pairs stand open into a two-zone vestibule: bronze storefront mid screen (door pairs, side lights, transom line), inner storefront offset north into the hall | x −177.6 … −168.05, z 190.15 … 198.95; mid screen x −172 | 3.95, doors 2.5 | plan (zones, offset), photo (bronze frames, brick, limestone band, walk-off mats) |
| Commons hall: cream tile with sparse 2 × 2 grey / black checker inlays (one per 2.4 m tile) and a black border band, acoustic 2 × 2 ceiling with round downlights on a 2.4 m grid | x −186.75 … −177.6, z 185.25 … 220.9 | 3.9 | plan (size), photo (finishes) |
| Cherry panel wall: horizontal-grain cherry with brass reveals at 1.3 and 2.2, the two college names in dark Title Case on panels between them, a large silver seal (Ø 1.5 m, centre 1.75) between the names, a cherry-faced soffit with a cove light | west wall, z 189.5 … 199.5 | panels 3.1, letters 1.75 … 2.15 | photo |
| Cherry dado with cap rail on the west wall, drum wall and storefront return; cherry-edged coffer over the panel wall bay | hall | dado 0.95, coffer edge 3.58 … 3.9 | photo |
| Cherry pilasters with brass diamond inlays, cork board, closed cherry doors | west wall | 3.1 | plan (door positions), photo (pilasters) |
| Elevator stub: two stainless cars each side, indicators, call plates, black directory, bulkhead, service door | x −187.25 … −184.1, z 178 … 185.25 | 3.3 | plan (stub, cars), photo (stainless, directory) |
| Stair doors (north wall), a door between dark side lights (south wall), EXIT signs | z 185.25 / 220.9 | | plan |
| Niches between the hall and the drum: a lit display case, a drinking fountain | x −179.6 … −177.6, z 206.25 … 217.5 | 2.4 | plan (niches), inferred (contents) |
| Lobby TV on the drum wall | x −177.6, z 201.6 | 1.28 … 2.12 | photo |
| Bronze glass screen with an open glass door pair into a small lounge (sofa, coffee table) | x −177.6, z 185.25 … 189.85 | 3.3 | plan (opening), inferred (glass screen, furniture) |
| Corridor stub east of the lounge: closed doors, a door with a side light, end door, EXIT | x −174.6 … −169, z 185.25 … 186.95 | 3.3 | plan |
| Active Learning Classroom in the drum: two open cherry doors from the hall, charcoal carpet, 19 round pod tables with 9 black chairs each, projection wall and lectern on the flat west wall, three TVs on the facets, troffers | x −176.8 … the inner arc, z 199.95 … 226.35 | 4.2 | plan (drum, doors), photo (trim casings round the classroom doors, no EXIT over them), inferred (classroom use and furniture; photo of the basement commons for the furniture character) |
| Drum windows: the exterior openings (facets i % 3 = 1) with splayed reveals, cherry sill, bronze transom bar and a daylight panel that follows the time of day | facets 1, 4, 7, 10, 13, 16 | 1.2 … 3.25 | map (openings), photo (drum window rhythm) |

Signs: public names only (College of Liberal Arts, College of Education, Beering Hall on the directory, EXIT). The seal is a
generic silver disc with dark rings, "Purdue University 1869" ring text, a shield with a chevron and wing strokes.

## Colliders (eager)

- Dry-kit walls (open doors are gaps with `navOpen`, glass doors are open double leaves), the drum's wall facets (one quad per
  facet between the inner face and the exterior arc), the south face, floors (`noNav`, `noProxy`), the niches, the display case,
  fountain, lectern, pod tables and the sofa.
- `beering.js` `solids()` keeps indices 0–9 (`collision-fixes.json` drops `["s", 9]`): 0 is the west block west of the hall,
  1 the tall wing north of the lounge / corridor, 2 the tower from 4.05 up (proxy), 7 the drum from 4.35 up (proxy).
  `interiorSolids()` appends the rest of the west block (north of the stub, south of the hall, east of the stub), the tall wing
  east of and beside the corridor stub, the strip north of the vestibule, projectile proxies over the hall, lounge, corridor and
  vestibule (`proxyFrom` 0, `noNav`), then the unchanged porch jambs, recess lintel and columns.
- Each glass door pair gets a seam collider (0.88 m × 0.24 m fin covering the mullion and the back-to-back swung leaves), and
  the porch side bays (x −168.05, z 190.16 … 192.78 and 196.32 … 198.94) are closed up to 3.98, so the only way in is
  through the open leaves.
- navOpen keeps the porch-to-vestibule lane.

**Needs a re-bake** (the colliders changed). The walk (`.scratch/brng-walk.test.ts`, shooter capsule on the module's own
colliders): porch, vestibule, both storefronts, hall, elevator stub, lounge, corridor stub, both classroom doors, between the
pods, and back out, by the north pairs and again by the south pairs; the door-pair seams (porch, mid, inner), both porch
side bays, side lights, panel wall, service door, sofa, corridor end, a pod table, the hall's south wall and the drum
wall all block.

## Budget

STRICT gate (interior-budget.mjs, STRICT=1, 7 Dec 2026): ok, 21 draws, 0 shadow, 19,116 tris, 8 lights, own textures 6/8
(~5.3 MB), geometry 1.7 MB, worst slice 2.8 ms, build 34 ms, show worst 33 ms, lazy meshes, no breaches. In words: about 19k
interior triangles (over half of them the 171 classroom chairs), 21 draws, no shadow casters, 8 lights (vestibule 1, lounge 1,
hall 3, classroom 3), 6 own canvas textures (tile, acoustic ceiling, carpet, cherry, brick, the sign atlas), built in 2 ms plan
steps.

## Simplifications and deviations

- The vestibule's outer zone is drawn to the porch glazing; the plan's outer door line sits a little further in (x ≈ −171.9),
  so the mid screen stands at x −172 in its place.
- The drum's north wall is straight (the plan shows a slight angle where it meets the vestibule).
- The classroom use of the drum is inferred: the 2022 plan shows offices there before the renovation; the published renovation
  scope covers the drum, so an Active Learning Classroom stands in.
- The commons finishes come from the 2014 lobby photos and the 2025 first-floor photos (the same finishes on both floors).
- The glass screen to the lounge is inferred (the plan shows an opening).
- A daylight panel stands behind each drum window (no exterior view from inside).
- Upper floors, the basement, the stairs and the west block's offices are not built; their doors are closed.
