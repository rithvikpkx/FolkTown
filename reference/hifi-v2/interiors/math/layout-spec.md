# Mathematical Sciences Building: ground-floor interior (layout spec)

Module: `packages/saltline/src/campus/hotspots/math.js`. Plan and geometry: `hotspots/lib/alt-academic-core-math-interior.js`.
The interior is walk-in: you enter through the connector's glass east entrance, walk corridor 1H03, take the two hall door
pairs into MATH 175, or take the passage south into the tower's north lobby 1H02.
The interior frame is the world frame: origin [0, 0], yaw 0, baseY 0. The finished floor is at y 0.05.

## Sources

| Source | What it gives | Licence status |
| --- | --- | --- |
| `reference/alt/math/01-ne-east-north-faces-entrance.jpg` (exterior, see `reference/alt/math/sources.txt`) | East entrance: centre glass double doors, sidelights, transom, bronze frames, the stone connector, the curved brick hall wing | as listed there (needs-clearance) |
| `reference/hifi-v2/interiors/math/math175-seating-chart.png`, Purdue Registrar ([page](https://www.purdue.edu/registrar/faculty-staff/scheduling/seating-charts/math-175/)) | MATH 175: rows A (front) to M (back), three sections and two aisles, 181 stations, 25 of them left-handed, fixed tablet-arm seats, tiered floor, two wheelchair places in row M | unknown, **needs-clearance** |
| Purdue internal floor plan, MATH floor 1 (owner's machine, **not committed**) | Room outlines and positions: corridor 1H03, lobby 1H02, the passage and its side doors, door positions into MATH 175, booth 175A, the hall's front exits | internal; only derived metres are used |
| Existing exterior module (math.js, 14 photos, Esri ortho) | Shell outlines: CONN, NWING (hall wing), the tower lobby and storefronts | as listed in `reference/alt/math/sources.txt` |

No interior photographs of MATH could be found that are free to download. I searched Wikimedia Commons, Openverse, Purdue
News and a general web search on 2026-12-07. Every interior finish is therefore **inferred** from the period and from other
1960s Purdue lecture halls already in the game (Lilly 1105, Hicks, CL50). Each finish is tagged as inferred below.

Tags: **photo** = seen in a photo; **plan** = from the floor plan or the seating chart; **inferred** = a guess.

## Rooms (world metres)

| Room | Clear rectangle (x0, z0 .. x1, z1) | Ceiling | Tag |
| --- | --- | --- | --- |
| Corridor 1H03 | −149.35, 96.65 .. −135.1, 100.15 | 3.0 | plan (position, length); inferred (height) |
| Passage | −145.65, 100.45 .. −141.55, 103.45 | 3.0 | plan |
| Lobby 1H02 | −155.05, 103.75 .. −132.55, 109.48 | 3.3 | plan (doors); the room is fitted to the tower shell (see deviations) |
| MATH 175 | the NWING outline offset inward (`mathHallRings`), back wall at z 96.5 | 5.0 | plan (outline); photo (curved wing) |

## Elements

| Element | Tag | Notes |
| --- | --- | --- |
| East entrance: glass double doors in the middle, a sidelight each side, glass transom, bronze frames | photo (01) | The shell's x −134.8 face: two sidelights (glassD) and a door hole, 0.3 m bronze reveals. The leaves are kit doubleGlassDoors, 2.3 m tall, with a transom to 3.2. |
| Corridor 1H03: terrazzo floor, painted block walls, 2×4 troffers, acoustic tile | inferred | The terrazzo and block are canvas textures drawn in code. |
| Two hall door pairs (1.8 m) in the corridor's north wall at x −148.2 and −139.9, oak leaves held open | plan (positions); inferred (leaves) | They match the hall's two aisles. |
| West double exit door, EXIT signs, "1H03" and "MATH 175" plaques | plan (door); inferred (signs) | Room numbers only, no occupant names. |
| Notice board with flyers, drinking fountain | inferred | |
| Two glass doors from the corridor into the passage (z 100.3) | plan | |
| Passage side doors "125" and "STAIR" | plan | |
| Lobby 1H02: doors 122, 128, 130 and two stairs on the north wall, directory board, two benches | plan (doors); inferred (directory, benches) | |
| Lobby storefront: three bronze glass bays to the undercroft (south) and the tall narrow window in the east wall | photo (01, 05) | The shell draws them; inside they get a thin lining. |
| MATH 175 rake: rows A..M, 0.78 m deep, 0.12 m rise | plan (13 rows); inferred (rise and depth) | The floor rises toward the back. |
| Seats: 181 tablet-arm chairs, 25 left-handed; side blocks of 2–5 seats, centre blocks of 5–9 | plan (seating chart) | Two InstancedMeshes. |
| Row M: end seats, two wheelchair places, the AV desk, a writing counter | plan (chart) | |
| Cross aisle at row M's level (1.61), inner stairs down from the two doors | inferred | See deviations. |
| Booth 175A behind the cross aisle, with its projection port | plan (position); inferred (form) | |
| Platform 0.25 m, lectern, demo bench, three chalkboards, projection screen | inferred | Typical for the period. |
| Front exits on the splayed side walls, with EXIT signs | plan | Doors closed. |
| Carpet, blue-grey fabric wall panels, acoustic ceiling, downlights | inferred | |

## Deviations

- **Rake.** The chart shows a tiered floor. Here the rows rise from the platform toward the corridor, and the front
  stays at corridor level instead of being sunken. The two door pairs therefore open at floor level under the top of the
  rake, and two inner stairs climb from them to the cross aisle (1.61). The wheelchair places in row M are also reached
  by those stairs; in reality the access is level.
- **Storefront.** The east doors sit flush in the connector face with an interior lining. The real entrance is recessed
  under the canopy (01).
- **Lobby depth.** The lobby's south wall stays at z 109.6 (the existing storefront line). On the plan it is about z 107.
- **Booth.** Booth 175A stands on the cross-aisle fill, not on its own mezzanine.
- **Hall axis.** The hall axis is x −143.8 (the tower's centre line), and the platform is 0.2 m high (inferred).
- **Glass.** The entrance sidelights, the lobby's storefront toward the undercroft and its tall east window use clear glass
  only while the interior is shown; otherwise they switch to the dark bronze glass of the rest of the building, so the
  unbuilt void never shows through.
- **Visibility.** The interior is built within 120 m of the hall and shown whenever an entrance is in view (`see` 120). Seen
  from further than 120 m, the 1.75 × 3.2 m door hole can look see-through. At that distance it is only a few pixels.
- **Not built.** The upper floors, offices (closed doors only), basement, restrooms and the west connector door interior.

## Budgets

The targets are ≤40 draws, ≤150k tris, ≤8 lights, ≤6 own textures of ≤1024 px, no interior shadows, and build slices
≤4 ms.

| Measure | Result |
|---|---|
| Draws / tris | 17 / 17,846 (seats 2 instanced draws, 181 seats) |
| Lights | 7 interior lamps (no real lights, 0 shadow draws) |
| Own textures | 6, ≤1024 px (terrazzo 512, carpet / acoustic / block 256, sign atlas 1024×512, oak 512), ~6.3 MB |
| Dry pass (eager colliders) | 98 solids, 62 boxes, 6 interior boxes, 7 lights, 9 nav openings |
| Gate (`interior-budget.mjs math`, STRICT) | ok: slice sync / lamp / slice / tail / warm 3.5 / 0.2 / 0 / 1.2 / 2.5 ms, lazy build 88 ms, first show worst 38 ms |
| Warm list | `mathWarm()`: terrazzo in 5 steps, the atlas in 11 (3 font primes, 3 boards, slide, directory, EXIT, flyers, signs), then the materials; every step ≤ ~4 ms in headless Chrome |
| interior-perf (M5, 2-slot load) | 17 meshes, 7 lights, lazy; p95 with / without the interior 33.4 / 32.6 ms at 400 m, 33.7 / 33.6 at 200, 32.1 / 31.8 at 100, 33.7 / 32.9 at 50, 31.3 / 29.5 at 20; inside 42 fps (vsync-bound page under load); approach 26 s: worst 52.7 ms, 6 frames over 50 ms, 1 new program (an earlier run on 652c41a6: worst 38 ms, 0 over 50, 0 new programs) |

The chalkboard and slide text use Latin-1 glyphs only (`x -> 0`, `integral`, `^5`): a glyph missing from the primary font
costs a ~40 ms font fallback on first use, which would break the slice budget.

## Matched pose

`docs/alt/shots/academic-core/math-int-sbs-hall.jpg` puts the Registrar seating chart (left, drawn from the lectern) beside
`math-int-hall-back.jpg` (right, from the back of the hall looking at the lectern, eye 3.2 m). The hall has a roof, so no
top view is possible; compare the 3 seat blocks, the 2 aisles, the cross-aisle and the row count (181 seats in both).
There are no photographs of the interior to match against.
