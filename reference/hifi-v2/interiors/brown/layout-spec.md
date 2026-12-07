# Herbert C. Brown Laboratory of Chemistry (BRWN): ground-floor interior (layout spec)

Module: `packages/saltline/src/campus/hotspots/brown.js`. Plan and geometry:
`hotspots/lib/alt-academic-core-brown-interior.js`.

The interior is walk-in. You enter through the main south doors under the centre tower, walk north up corridor 1H02 to the
cross corridor 1H01, and from there either:
- take one of the two back doors into lecture hall BRWN 1154, onto a landing behind row H with an aisle stair up into the rows; or
- continue up corridor 1H03 to 1154's north-west door beside the chalkboard.

The interior frame is the world frame: origin [0, 0], yaw 0, baseY 0, so local = world. The module group sits at the
terrain lift (baseY −2.07, group y ≈ −3.0). The finished floor is at y 0.05.

## Sources

| Source | What it gives | Licence status |
| --- | --- | --- |
| `1154-front-lab-station.jpg`, `1154-lab-station-detail.jpg`, `1154-acoustic.jpg`, `1154-section.jpg`: J.W. McQuiston Architecture, renovation of BRWN 1154 ([page](https://www.jwmcq.com/purduebrownwthr)); see `sources.txt` | 1154 after renovation: demonstration bench (oak veneer, orange end panels and knee space, black epoxy top, sink, goosenecks), chalkboard with light valance, black open deck at the front with ring pendants, acoustic-tile cloud over the seats with linear LED slots, tan acoustic wall panels, grey-green fabric band, tiered seats (tan fabric, mauve-brown shells), handrails along the side walls, the orange lectern, the AV rack, the door beside the board, grey speckled rubber floor | unknown, **needs-clearance** |
| `brwn1154-seating-chart.png`, Purdue Registrar | 1154: rows A (front) to H (back), 76 stations, 13 left-handed, the row G 3-seat block, row H split by the two aisle stairs, wheelchair places at the front | unknown, **needs-clearance** |
| Purdue internal floor plan, BRWN floor 1 (owner's machine, **not committed**) | Room outlines and door positions: corridors 1H01/1H02/1H03, 1154 and closet 1154A, the back doors and the north-west door, the stairs and elevators off 1H01, the doors along 1H02, the north vestibule | internal; only derived metres are used |
| Existing exterior module (brown.js, BoilerMap Flickr photos, see `docs/alt/academic-core/brown.md`) | The shell: centre tower, entrance recess, piers, footprint | as listed there (needs-clearance) |

No free interior photographs of the **corridors** were found (Wikimedia Commons, Openverse, Purdue News and a general web
search, 2026-12-07). The corridor finishes are therefore **inferred**, matched to other 1950s/60s Purdue chemistry and
lecture buildings already in the game.

Tags: **photo** = seen in a photo; **plan** = from the floor plan or the seating chart; **inferred** = a guess.

## Rooms (world metres)

| Room | Clear rectangle (x0, z0 .. x1, z1) | Ceiling | Tag |
| --- | --- | --- | --- |
| Corridor 1H02 (entrance) | 183.0, 79.95 .. 186.0, 93.7 | 3.0 | plan (position, width); inferred (height) |
| Cross corridor 1H01 | 173.0, 76.85 .. 199.5, 79.95 | 3.0 | plan (position); its west/east ends are cut off by closed cross-corridor door pairs (see deviations) |
| Corridor 1H03 (north) | 183.0, 64.3 .. 186.0, 76.85 | 3.0 | plan |
| BRWN 1154 | 186.2, 65.95 .. 195.85, 76.55 | deck 4.15, cloud 3.4 | plan (outline, doors); photo (ceiling) |
| Closet 1154A | 189.0, 75.3 .. 192.95, 76.55 (solid) | to the cloud | plan (position); not built inside |

## Elements

| Element | Tag | Notes |
| --- | --- | --- |
| Main entrance: two glass double-door pairs under the centre tower, bronze frames, centre mullion, transom glass, threshold | photo (exterior); inferred (leaf detail) | Kit `doubleGlassDoors` in the recess plane z 93.62, 2.55 m leaves under the shell's metal transom slab. The shell's door op now draws no glass of its own. |
| Recess floor (concrete walk) | photo (exterior) | One shell walk box, so the recess never shows grass. |
| Corridors: 12 in VCT floor, buff glazed-block wainscot to 1.2 m with a dark cap, painted block above, 2×4 troffers in a lay-in ceiling | inferred | Canvas textures drawn in code (vct, block, acoustic tile). |
| 1H02 doors: stair, 1151, an alcove door, 1147 (west); 1155, the side corridor's closed pair (east); directory, notice board, extinguisher cabinet | plan (doors); inferred (directory, boards, cabinet) | Closed oak doors in steel frames, bronze room plates (numbers only). |
| 1H01: 1154 back doors propped open, mailbox bank, notice board, periodic table, 1160; restroom, elevators, 1145, the stair pair, 1161, a fountain on the south face | plan (doors, stairs, elevators); inferred (fixtures) | |
| 1H03: 1154 north-west door propped open; tinted closed inner doors of the north vestibule at the end | plan (doors); inferred (glass) | See deviations. |
| 1154 floor: grey speckled rubber sheet on the floor, tiers and stairs | photo | |
| 1154 tiers D..H: 5 steps, rise 0.14, 0.9–0.95 m deep; rows A..C on the flat front floor | plan (rows); inferred (rise, depth) | The section render shows a shallow rake; the exact riser heights are inferred. |
| Seats: 76 tablet-arm chairs, 13 left-handed (the west ends of their rows); A 4, B 10, C 11, D–F 12 each, G 3, H 3 + 6 + 3 | plan (seating chart); photo (tan fabric, mauve-brown shells) | Two InstancedMeshes (right / left-handed). |
| Back landings at floor level inside the two back doors; aisle stairs (4 risers) up into row H; row H knee wall with rails | plan (doors, stair positions); inferred (stair form) | |
| Wheelchair places in front of row A (3 floor symbols) | plan (chart) | |
| Ceiling: black open deck over the front, acoustic-tile cloud with a white fascia and 4 linear LED slots over the seats, the projector | photo | |
| Two ring pendants over the bench, a track rail | photo | Drawn as thin rings (the photo's drums are deeper). |
| Walls: tan acoustic panels 2.05–3.35 m, a grey-green fabric band 1.2–2.0 m along the seating, handrails on the side walls | photo | |
| Chalkboard (one long board, light valance), two screen housings with the east screen down | photo (board, valance, housings); inferred (chalk text, slide) | General-chemistry text on the board and slide, Latin-1 glyphs only. |
| Demonstration bench: oak veneer sides, orange end panels and knee space, black epoxy top, sink and goosenecks | photo | 4.9 × 0.75 m, parallel to the board. |
| Lectern (orange, black top, monitor), AV rack in the north-west corner | photo | |
| EXIT signs, room plates (1154, 1154A, 1H01–1H03 and door numbers) | inferred | Room numbers only, no names. |

## Deviations and simplifications

- **North vestibule not built.** 1H03 ends at the vestibule's inner doors, shown as three closed tinted leaves in a bronze
  frame. The vestibule (LB) is still a solid in the shell.
- **1H05 vestibule not built.** The projecting vestibule off 1H01 on the plan is not modelled; 1H01's ends are closed
  cross-corridor door pairs at x 172.85 and 199.65.
- **Recessed brick vestibules** either side of the main doors stay solid (the shell's closed doors), as on dev.
- **Rake levels.** The tier rise (0.14 m per row) and depths are inferred from the section render and the chart's row
  spacing. The back landings stay at floor level because the back doors open from 1H01 at floor level.
- **1154 front access.** Between the bench and the front wall there is a 0.87 m strip from the north-west door to the
  east side of the room. The lectern and AV rack fill the west end beside the seats, as in the photo.
- **Elevators** are drawn as closed doors on 1H01's south face (plan positions); there are no cars.
- **Visibility.** The interior is built within 120 m and shown within 25 m, or whenever the entrance is in view
  (`see` 120). From further away, the dark glass doors hide the unbuilt void.
- **Not built.** Upper floors, the basement, offices and labs behind closed doors, restrooms, stairs (closed doors only).

## Colliders

The building's footprint solid is clipped at x 172 and x 201, and the zone x 172..201, z 62..95.1 is cut by room
(`cutZone` in brown.js): solid outside the rooms, floor + ceiling proxy over each door hole. The rooms' walls, tiers, stairs,
bench, lectern, rack and closet come from the plan's dry pass (eager). The centre tower over the entrance is split into
two piers (x 181.8..183.4 and 185.6..187.2, z 95.0..96.7) and a lintel from 3.0 m, so the doorway is open.
These collider changes need the lander's re-bake.

## Budgets

The targets are ≤40 draws, ≤150k tris, ≤8 lights, ≤6 own textures of ≤1024 px, no interior shadows, and build slices
≤4 ms.

| Measure | Result |
|---|---|
| Draws / tris | 23 / 10,276 (seats: 2 instanced draws, 76 seats) |
| Lights | 8 interior lamps (H2 ×2, H1 ×2, H3 ×1, 1154 ×3), 0 shadow draws |
| Own textures | 6 (vct, rubber, acoustic tile, block canvases, the 1024×512 board/sign atlas, oak 512) |
| Gate (`interior-budget.mjs brown`, STRICT) | ok, no breaches: slice sync / lamp / slice / tail / warm 3.1 / 0.1 / 0 / 0.9 / 0.7 ms, lazy build 66 ms, first show worst 34 ms (re-run on dev 3a9d1f95); own textures ~5.3 MB, geometry 0.5 MB |
| Warm list | `brownWarm()`: 13 staged steps (canvases, font primes, boards, slide, poster, directory, signs), then the materials |
| interior-perf | inside 89 fps; p95 with / without the interior 14.0 / 13.4 ms at 400 m, 14.0 / 13.9 at 200, 13.3 / 13.0 at 100, 12.6 / 13.3 at 50, 13.2 / 12.7 at 20; approach 26 s: worst 30.7 ms, 0 frames over 50 ms, 0 new programs |

## Matched pose

`docs/alt/shots/academic-core/brown-int-sbs-1154.jpg` puts the architect's photo `1154-front-lab-station.jpg` (left)
beside `brown-int-1154-photo.jpg` (right): from the east end of the bench looking west along the front of the hall, with
the chalkboard on the right, the seats rising on the left, and the north-west door, lectern and AV rack at the far end.
