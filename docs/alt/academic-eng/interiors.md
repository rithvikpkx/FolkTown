# academic-eng walk-in interiors

Lazy interiors built with `hotspots/lib/interior-kit.js` (colliders eager, meshes built the first time the camera comes
within `show` metres of the anchor). One lib per building: `hotspots/lib/alt-academic-eng-int-<id>.js`.
Budget per building: 40 draws, 150k tris, 8 lights.

## Lawson Computer Science (`lawson`)

Lib: `lib/alt-academic-eng-int-lawson.js`. Anchor (-241, -34), radius 120, show 40. Floor y 0.95 (the raised ground
floor), gallery y 4.1, Commons ceiling 8.35 m above floor.

Plan-based layout (December 7, from the FMS floor plans LWSN floors 1 and 2; the plans are internal and not committed)
- Registration: floor 1 world X = -226.46 - py, Z = -13.79 - px (plan metres); floor 2 X = -229.64 - py, same Z. The plan
  W wall lands on x -251.0, the E wall on -233.8, the commons N wall on z -56.4. The plan's N end is 0.6 m longer than
  the game footprint, so the plan is aligned to the S (storefront) end.
- Entry (1H04) behind the silver storefront on the chamfer: two pairs of glass doors (navOpen through both), 3.75 m
  soffit, maple walls, one bench.
- Cafe 1114: quarter-round wall, centre (-249.75, -19.0), r 5.6, glazed on its N three segments, E wall at
  x -244.15 with the door from the entry. Counter along x -249.6, cooler, menu boards, two tables.
- Lobby 1H01 under 2H01: the 1122/1124 restroom block (x -242.4..-233.6, z -38.3..-25.9) is a closed solid with
  the curved maple SW corner (centre (-236.7, -31.27), r 5.67) and closed doors (1118, 1120, two on the W face). The W wall
  has bulletin boards, maple doors and the 1123 office glass.
- Stair: a U. Run 1 (x -247.15..-245.45) climbs N from z -34.7 to the half-round landing (centre (-245.1, -38.9),
  R 2.2, y 2.05 on a steel column); run 2 (x -244.75..-243.05) climbs S back to z -34.7 at the 2nd floor (4.1). Ten
  0.205 m steps per run, open treads, maple stringers, glass guard round the landing.
- CS Commons: double height (ceiling 8.35) N of the stair, between the W gallery and the curtain wall. Brushed
  stainless columns at x -247.6 (z -34.5, -42.8, -52.0) carry the gallery edge. The dropped S-curve soffit (7.85) with the
  blue backlit cove runs N of z = -45.6 + 2.6 sin(2pi(x + 247.3)/13.5). Pebble carpet set in terrazzo, four blue lounge
  groups, round cafe tables along the curtain wall, meeting room 1142's doors (closed) in the N wall.
- 2nd floor: lobby 2H01 over the 1H01 lobby (x -251.0..-242.4, z -34.7..-25.6, ceiling 7.1, maple fascia along the
  void), with doors to 2121, the 2116 suite, 2122 and 2123 (closed). The W gallery (x -251.0..-247.3) runs N to the
  commons N wall in front of the 2133 lab glass (x -250.45), with the glass guard and wood rail at x -247.33.
- Ways through: storefront -> entry -> cafe door; entry -> lobby -> run 1 -> landing -> run 2 -> 2H01 -> gallery; lobby ->
  W aisle under 2H01 and the gallery -> commons -> curtain wall.
- Lights (8): entry, cafe, lobby, stair void, commons S, two under the dropped soffit, 2H01. 9 interiorBoxes, 3 navDiscs.

Sources by element

| Element | Source |
|---|---|
| Registration, W / E / N walls, cafe 1114 wall, 1H01 lobby and restroom block, 2H01, W gallery, 2133 glass, room numbers | plan (LWSN 1, 2) |
| U stair: runs, half-round landing, levels | plan (layout); photos (open treads, glass guard) |
| Commons columns, double-height extent | plan |
| S-curve soffit and blue cove, pebble carpet, maple, boards, band | photos (`local-lawson-commons-atrium.jpg`, lobby notes) |
| Furniture (lounge groups, cafe tables, counter, benches) | photos, placement inferred |
| Entry 1H04 | game storefront kept (the plan's diamond vestibule is not used) |

Exterior changes (`lawson.js`)
- The storefront and curtain-wall glass are in a veil group that hides while the interior is shown.
- Perimeter colliders plus y-ranged solids. With the plan layout the P1 prism now leaves the whole walk-in volume
  (x -251.3..-233.6, z -15..-56.4) open, and the y-ranged solids are: cafe/entry block above the soffit, the pavilion and
  its block, the tower, the restroom block (soffit to the top), the W wall strip, the 2H01 block above its ceiling, the
  core over the gallery and the commons block above the commons ceiling. The old full-height S-wing block and the
  under-gallery solid are gone. Exterior visuals are unchanged.
- Collision changed (lawson.js and the interior lib), so the `lawson` bake is stale. Rect: x -251.3..-231.7,
  z -56.4..-13.9.

Polish pass (coordinator review, December 5)
- The S-curve cove now glows clearly: emissive blue fascia strip, an emissive lip on the soffit underside, and an additive
  vertex-colour wash on the upper ceiling. The wash is offset straight south (+z), not along the curve normal. The
  sine's radius of curvature (about 1.5 m) is shorter than the 2.2 m wash, so normal offsets crossed over into white
  triangle fans.
- Bright white tile ceiling with dense recessed downlights (1.7 m grid, r 0.15). The downlight discs of all three
  academic-eng interiors were wound facing up (invisible from below) until this pass. They now face down.
- Finer, paler maple (repeat 1.15) on the feature wall, fascia and stair.
- The stair has thin treads with open risers, and a curved glass guard round the half-round landing.
- Black and white horizontal band with blue dots at gallery level.
- Interior meshes cast no sun shadows (`castShadow = false`, same for cl50 and arms).

Numbers (`tools/hifi/interior-perf.mjs lawson`, after the plan layout; the polish numbers before it were 21 meshes, 9.5k
tris, 8 lights)
- Interior: 21 meshes (draws), about 7.8k tris, 8 lights, lazy.
- Inside, the whole scene is 830 to 882 calls and 1.67 to 1.81M tris at 85 to 94 fps (headless). The old layout measured
  883 calls and 1.82M tris at 88 fps in the same run.
- Approach: worst frame 34.5 to 35.2 ms, no frame over 50 ms, 0 new programs (old layout 34.7 ms). One of three runs
  showed 2 frames just over 50 ms (53 ms); it did not repeat.
- Capsule walk (in-page `G.physics.moveCapsule`): storefront -> entry -> cafe; lobby -> run 1 -> landing (+2.05) -> run 2
  -> 2H01 (+4.1) -> gallery N end; lobby -> W aisle -> commons -> curtain wall. Stops only at furniture, the gallery guard
  and the closed restroom block.

References
- `reference/hifi-v2/interiors/lawson/lobby-notes.md`.
- `reference/alt/lawson/interior/local-lawson-commons-atrium.jpg` (the photo matched in `int-lawson-photo.jpg`).

Textures (`public/campus/hotspots/academic-eng/`, all CC0 ambientCG, see `docs/assets.md`):
- maple.jpg (Wood063, recoloured)
- terrazzo.jpg (Terrazzo013)
- carpet-blue.jpg (Carpet012)
- walnut.jpg (Wood066), which is shared with cl50

The ceiling tile, pebble carpet and board textures are canvas generated.

Build: a sliced `function*` plan (a yield per section, `runPlan(…, 4)`), materials painted in one `warm` item. Budget
gate (perf's `interior-budget.mjs`): ok, 5 interior-specific textures, first build slice 4.7 ms (was 8.8 ms, one
synchronous build), warm 1.7 to 3 ms.

Gaps
- The real stair is a continuous curved cantilever. Ours is two straight runs around the half-round landing.
- The real 1H04 entry is a diamond glass vestibule about 1.6 m inside the game chamfer; the game storefront is kept.
- The cafe is clipped at x -251.0 (the game's W wall); the real one runs on to about -253.8.
- The 1123 office front is flat glass; the real one is curved.
- Rooms behind closed doors (restrooms, offices, 1142, the 2nd-floor rooms and labs) are not modelled. The lab windows
  are dark glass with nothing behind them.
- The north wing door (LWSN-N1) is not opened.
- Under the raised floor, the curtain wall shows a dark band from outside.

Shots: `docs/alt/shots/academic-eng/int-lawson-*.jpg` (photo pair, stair, cove, gallery, entry day, entry night; from
before the plan layout) and `int-lawson-plan-*.jpg` (plan layout: entry, cafe, lobby-stair, commons, atrium, gallery,
2h01, and `int-lawson-plan-before-after.jpg`).

## Class of 1950 Lecture Hall (`cl50`)

Lib: `lib/alt-academic-eng-int-cl50.js`, called from `cl50.js` with the colonnade centre and door-bank angles. Anchor
(-84, 104), radius 120, show 40. Ground floor y 0.34 above the module base, upper lobby 4.6, hall ceiling 9.4.

Plan source (December 7): the official FMS floor plans for CL50, floors 1 and 2 (`reference/floorplans/CL50/`, local
only, never committed; no occupant names are used, only room plaques). Before this pass the layout was inferred from
photos and the exits sketch.
- Transform, plan metres to world: X = x - 105.31, Z = 122.57 - y. Scale 1, no rotation, no mirror (plan north is world
  -z). The hall's axis maps to x -83.6, the colonnade centre. The plan's floor-2 glazing arc lands on the module's curtain
  glass to within about 0.3 m.
- The plan is about 1 m narrower than the module (inner faces -104.0 / -63.2 against -105.0 / -62.5). Internal walls keep
  their plan positions, and walls that meet the exterior are snapped to the module's inner faces.

Sources by element

| Element | Source |
|---|---|
| Vestibules 1H03 / 1H04, concourse 1H02, alcove, arms, stairs and wells, offices / room numbers | plan (CL50 1, 2) |
| Hall 224 polygon, rake (tread / rise), aisles, cross-aisle, upper lobby, alcoves, booth 224A | plan |
| Vestibule outer faces, piers, door-bank arcs | module storefront (`cl50.js`), not the plan |
| Seat rows (468 vs the real 474), tablet desks | plan rake; row layout inferred |
| Finishes: CMU, walnut, navy seats, brick, space panels, stage, signs | photo `local-cl50-lecture-hall-224.jpg`, lobby notes |
| Basement, north rooms, custodial closet | not modelled (closed masses) |

Spaces (plan room codes)
- Floor 1: two vestibules (1H03 / 1H04) inside the glass door banks, each closed by a bronze and glass inner screen with
  two door pairs. They open onto the straight concourse 1H02 (z 108.7 to 111.1) that runs across the building under the
  hall's top rows. A column alcove (two round columns, the title sign) is set into the tiers' underside. Offices 121 /
  125 / 129 sit behind its south wall as closed doors. Hanging STAIRS / HALL 224 signs.
- Side corridors (arms) run north along the hall's splayed front walls to its lower front doors (dark wood pairs).
  Rooms 113 / 115 (west) and 1U01 (east) are closed doors. The north row (restrooms, 1H05 and so on) is a closed mass.
- Stairs 1S02 / 2S02 and 1S03 / 2S03 in the two corner wells: run 1 rises north along the outer wall to a landing, run 2
  returns south to the upper lobby, with rails round the well. Run 2 is open: thin steps over a sloped plaster soffit,
  dark steel stringers (a deep fascia on the open side) with mid-rails under the handrail, and a guard across the gap at
  the landing. Under it is a cream-block store with a dark base and trim cap up to landing height. The arm wall is
  block-faced on the well side, and the floor-2 slab edge over the well mouth has a dark fascia.
- Lecture Hall 224 on the plan's polygon: stage wall at z 89.55, splayed front walls, straight sides, chamfered rear
  corners and the rear wall at z 114.75. Stage, lectern, demo bench, boards, screen and slide, proscenium soffit,
  coffered ceiling and the galaxy / Earth / Shuttle panels as before. 14 tiers on the plan's rake (tread 1.157, rise
  0.304) from z 96.6, with a centre aisle and two side aisles that splay with the walls (half steps in each). 468 seats
  in four blocks a row (kit `seatRows`, pitch 0.65; the real hall has 474) behind walnut tablet desks. A cross-aisle
  behind the top row sits at the upper-lobby level.
- Floor 2: the upper lobby 2H01 behind the curved bronze curtain wall, with side lobbies over the corridors (restroom
  doors 216 / 232, benches). It reaches the cross-aisle through two rear alcoves with door pairs in their outer walls, on
  either side of projection booth 224A (window onto the hall). The alcove and booth block is cream CMU like the hall,
  with a closed booth door and 224A plaque on its lobby face and 224 plaques by the alcove door pairs. It and the
  hall's lobby faces carry a dark base and a trim crown.

What changed from the inferred layout
- The door banks moved out to the plan's vestibules (`cl50.js` DOORS [[-0.43,-0.30],[0.29,0.43]]; they were
  [[-0.31,-0.19],[0.13,0.25]]).
- The concourse is a straight band under the hall's top rows, not a U round the hall. The hall now reaches under the
  upper lobby (14 tiers instead of a short rake) and sits on the plan's polygon. It is wider, symmetric about x -83.6.
- The corridors, the stairs (two runs with a landing instead of one) and the two upper entries (alcoves either side of
  the booth instead of one wide opening) follow the plan.

Colliders (the collision bake is stale for `cl50`; re-bake audit rect about x -106..-61, z 85..123)
- `cl50.js`: REAR block is now x -97..-69.6 and WING_E x -69.6..-63.3 (were -97..-76 and -76..-63.3), so the wider hall
  fits; the north wall skips x -97..-69.6. Door-bank step colliders follow the moved banks.
- Interior (eager): 62 solids and 168 boxes. Vestibule screens (glass is solid, doors open), concourse walls, alcove back
  wall and columns, office and arm doors closed, closed masses (north rows, west rooms, 1U01, under the runs), stairs and
  rails (the open upper runs collide per step; the landing guard and a thin rail line keep the lower run off the store
  top), floor-2 slabs and rails round the wells, hall walls with open front and rear doors, tier steps split where the
  floor below changes (floor / alcove ceiling / concourse ceiling), aisle half steps, cross-aisle, booth window, stage,
  lectern and demo bench. 14 interior boxes, 31 navOpen entries.
- Capsule walk (`moveCapsule`, interior solids on flat ground): all four storefront doors into the vestibules, the
  concourse and the alcove; the west arm to the stage and the east arm through its front door; both stairs to floor 2;
  the upper lobby through both alcoves to the cross-aisle and down the centre aisle; a side aisle up from the front. Blocked
  as expected: rails round the wells, under the upper run, office doors, the alcove back wall, the concourse north wall,
  the booth window, the hall's rear chamfer wall and the arm into room 113.

Exterior changes (`cl50.js`)
- The curtain parallax glass, door panes, mullions and push bands are in a `cl50-veil` group. It hides while the
  interior is shown (`update()`), so the real interior is seen through the clear door banks.
- The old full prism was replaced by 10 piers, a curtain band, the colonnade roof (noNav), the two wing prisms, the rear
  block, door-bank step colliders and the interior's own walls, tiers and slabs.
- The ground floor sits at 0.34 because memorial-mall's 0.15 m pad lifts the terrain 0.28 m over cl50's module base in
  the west half. The plaza paving was raised by 0.15 to match (`plzY` 0.34 west, 0.19 east).

Materials (from the December 5 polish pass, kept): continuous walnut tablet desks and navy seats, split-face tan CMU,
tan sealed-concrete floors (light taupe in the concourse and upper lobby), WALC brick on the concourse walls, canvas
sign atlas, recessed cans on a grid, warm 3000 K concourse lights and floor pools. Interior meshes cast no sun shadows.

Numbers (`tools/hifi/interior-perf.mjs cl50`, after the stair and rear-wall finish)
- Interior: 23 meshes, 27.8k tris, 8 lights, lazy (meshes build on approach, colliders eager), no shadow casters.
- Approach walk on a loaded machine: 1556 frames, p95 34.1 ms, worst 52.3 ms, 2 frames over 50 ms, 0 new shader
  programs (the no-interior baseline in the same run also hit 51.8 ms; the unloaded plan-pass run was 1826 frames, worst
  34.9 ms, none over 50). Inside the hall: 1045 calls, 64 fps, p95 31.8 ms.
- perf's interior budget gate (`interior-budget.mjs cl50`, M5): ok. 6 own textures (floor, CMU, and one 1024 x 1024
  sign + space-panel atlas; brick, brick-n and walnut are shared), all at most 1024 px, about 22 MB own. Build slice
  worst 6.6 ms (slices 4.2, 0.4, 5.5, 4.2, 6.6); the build runs in 3 ms runPlan slices and each canvas is
  painted in stages (14 warm items, worst about 2 ms). The arrows on the signs are drawn paths, because arrow glyphs set
  off a 30 ms font-fallback search.
- Earlier (polish pass): 22 meshes, 25.9k tris. The approach hitch at about (-83.9, 142) is `roads.js` areaFill, not cl50
  (fixed on map-refine).

References
- FMS floor plans CL50 floors 1-2 (local, not committed).
- `reference/hifi-v2/interiors/cl50/lobby-notes.md`, `plan-cl50-exits.png`.
- `reference/hifi-v2/interiors/cl50/local-cl50-lecture-hall-224.jpg` (the photo matched in `int-cl50-photo.jpg`).

Textures: walnut is reused from Lawson and brick-hifi / brick-n from WALC, so there are no new files. The split-face
CMU, sealed-concrete floor, sign atlas, slide and space panels are canvas generated.

Gaps
- Side glazing on the floor-2 W/E walls (plan z 103 to 117) is not modelled; the module has brick there.
- The vestibules follow the storefront arc instead of the plan's flat face at z 114.3. The alcove starts at z 107.0, not
  106.85. Pier positions are the module's, not the plan's.
- The west arm's north part is bounded by the wing prism at x -97, not the plan's -99.97.
- North rooms, offices, 1U01 and the basement are closed; the custodial closet is omitted. Restroom door 216 sits at
  x -99.6 because the plan's x -101.5 is over the stair well.
- The rake is uniform; the plan's loose front tables are fixed rows here. The space panels are painted in code.
- Plaza grass masking still depends on memorial-mall's pad height near the curb.

Shots: `docs/alt/shots/academic-eng/int-cl50-*.jpg` (pre-plan pass). Plan pass before/after pairs:
`tools/shots/cl50-plan/{before,after}/` (gitignored).

## Neil Armstrong Hall, main atrium (`arms`)

Lib: `lib/alt-academic-eng-int-arms.js`, called from `arms.js` with the atrium door positions on the west glass. Atrium
about (-137, -425), floor y 0.15 above the module base, glass top 16.6, ceiling deck 17.9, NE landing 4.8.

Spaces
- The NW glass atrium under the red "A" prow. A full-size Apollo command module replica (lathe mesh with a canvas skin:
  light grey heat shield, panel lines, windows, UNITED STATES and the flag on the north face) hangs on four cables at
  mid-height (heat shield at 7.2 m) under the skylight.
- The west and north faces are clear glass with white ladder trusses. The two west doors are kit double glass doors that
  swing inward, with navOpen through both. The east side is the reflective office glazing with dark spandrels and a
  decorative landing door. The south side is a white panel wall with a louvre strip and the light grey vestibule (glass
  doors, exit sign). There is a bench by the west glass and a plaque stand.
- An open steel stair (23 steps of 0.20 m, thin treads, open risers, a glass guard on the open side) climbs north along
  the east glazing to a glass-railed landing in the NE corner on two steel columns.
- Floor: polished grey concrete with faint saw-cut joints.

Exterior changes (`arms.js`)
- The atrium's parallax glass, mullions and roof soffit moved into an `arms-veil` group, which hides while the interior
  is shown. The atrium doors are now real leaves in a grid with no mullion across the doors.
- The atrium prism collider was replaced by the interior's own walls, stair steps, guards, landing slab and columns.
  Collision changed, so the bake is stale for `arms`.

Numbers (`tools/hifi/interior-perf.mjs arms`)
- Interior: 14 meshes, 8.4k tris, 8 lights, lazy.
- Inside: 952 calls, 2.57M tris (whole scene), 91 fps (headless, uncapped).
- Approach walk: worst frame 15.7 ms, 0 frames over 50 ms, 1 new shader program (re-measured after the polish:
  downlight discs now face down, interior meshes cast no sun shadows).
- Far-pack: the 14 interior meshes are never in a pack (the only pack is `arms_far:pack`). At (-200, -470), about 77 m
  out, the interior is still shown. At (-245, -525) it is hidden (group invisible) and the veil is back.

References
- `reference/alt/arms/interior/commons-armstrong-interior-capsule.jpg` (CC0, the photo matched in `int-arms-photo.jpg`)
  and two David441491 Flickr photos (BY-NC-ND, reference only). Facts are in `sources.txt`.

Textures: no new files. The capsule skin, wall panels and concrete are canvas generated, and the bench reuses maple.

Gaps
- No floor plan was found, so the stair and landing position (NE corner) are inferred.
- The lower-level well behind the glass guard in the CC0 photo is not modelled, and neither is the upper walkway.
- The capsule decals are painted in code.
- The landing door and the vestibule lead nowhere (decorative).

Shots: `docs/alt/shots/academic-eng/int-arms-*.jpg` (photo pair, stair, landing, skylight, entry day, entry night).

## MSEE, Max W. Brown Atrium (`msee`)

Lib: `lib/alt-academic-eng-int-msee.js` (`mseeInterior()`), called from `msee.js`. The kit frame is the msee module frame
(origin (80.8, -246.5), local a = metres NE into the building from the SW face, b = metres SE along it), so local (a, b)
maps to world x = 80.8 + a·sin 50.6° + b·cos 50.6°, z = -246.5 - a·cos 50.6° + b·sin 50.6°. Anchor local (17, 37.75) =
world (117.9, -228.1). Layout spec with photo / plan / inferred tags: `reference/hifi-v2/interiors/msee/layout-spec.md`.

Plan-based (7 Dec; replaces the 6 Dec guess of a one-storey atrium behind the SW arch only). It follows the Purdue FMS
floor plans of floors B, 1, 2 and 3 (internal, not committed; derived metres only, no occupant names) and the three
Purdue ECE 2019 photos.

Spaces
- The atrium runs the full building depth on the facade axis: a 0.45 to 34.65, b 30.75 to 44.75, floor 0.6 (the stoop
  landing level). It is two storeys: floor 2 is a ring of slab (5.8) round the plan's OPEN TO BELOW void behind limestone
  parapets, under a black ceiling at 10.0 with a downlight grid. Floor 2 is seen, not reached (its stair from here is the
  enclosed fire stair, kept shut).
- Ways in: the four side doors beside the central arch on both long faces, each through a glass vestibule (two on the SW,
  two on the NE). The three arch doors on each face are fixed glazing, as drawn on the plan.
- The grand stair goes DOWN from a well with a NE semicircle: two flights (mid landing -1.56) to a basement landing at
  -3.0 with a closed glass door. The basement itself is not modelled.
- The SE hall (a 20.4 to 25.7, b 44.75 to 53.1) with the enclosed stair door, the elevator and a double door at its end,
  and the café off it (a 25.7 to 34.65), wood-lined behind a glass storefront, unbranded.
- Atrium floor: the lounge (sofas, low and round tables) on the SW half, study tables with blue-seat chairs on the NE
  half, a laptop bar under lit lab sidelights on the NW wall.

What is modelled
- Hero: the three interlocking tilted white LED-ring pendants on cables under the black ceiling (photo).
- The name wall under floor 2 on the SE side: blue-grey paint, muted bronze-grey "Max W. Brown Atrium" letters (canvas) with a
  soft shadow, limestone wainscot and cap, with the café storefront to its left (photo).
- The limestone parapet with a stainless rail round the stair well, open at the stair head (photo); round limestone
  columns at the plan's positions; white soffits with linear LED slots under floor 2 (photo).
- The fan light and SW stair windows seen from inside (the floor-2 void is widened to the arch width at the SW end so
  they read); the NE fan and stair windows are behind floor-2 offices and keep the exterior parallax glass.
- Floor: granite-look tile; café floor maple.

Exterior changes (`msee.js`)
- Colliders change, so the bake is stale for `msee` and a re-bake is needed. The slab collider is split into three rects
  round the interior (a 0 to 35.1 × b 0 to 30.75; a 0 to 35.1 × b 53.1 to 75.5; a 0 to 20.4 × b 44.75 to 53.1) in the
  same list positions. Both stoops have landing and step solids (the NE stoop is new), and the interior adds its own
  solids (walls, vestibules, stair, parapets, columns, furniture). `collision-fixes.json` has no msee references.
- Lift: the module spans more than 160 m, so `liftModule` lifts each child separately (a sprawl). `msee_near` (stoops,
  doors, veil) used to get the median lift (0.06) while `msee_far`, the interior, the colliders and the flattened terrain
  sit at 0.47, so all near geometry was 0.41 m low and grass showed at the facade base through the open riser under
  the interior floor. `near.userData.liftWith = far` makes near ride far's lift (the windsor/krach pattern). Near's
  colliders outside far's box now also take far's lift, which is part of the re-bake.
- Both arch doorways (SW and NE) get a limestone threshold from the stoop landing to the interior floor.
- Veil (`msee-veil`, hidden while the interior is shown): the door leaves of both entrances, the SW fan light and stair
  windows, and the two café ground windows on the NE face (bays 5 and 6). The interior draws its own glazing there.
- `afterLift` digs a hidden terrain sink (terrain.js `flattenPoly` opts.hidden) under the grand stair to 3.6 m below the
  interior's lift (`baseAt` at the atrium centre, not the sprawl median), below the basement landing (local rect a 12.3 to 26.8, b 34.1 to 41.4, world AABB x 111.9 to 127.8, z -237.2 to -222.3), so
  the physics ground lets the flights walk while the rendered ground keeps its height. Its ground hole (opts.holes, world
  AABB x 114.8 to 125.0, z -234.3 to -225.1, inside the building under the atrium floor) cuts the rendered ground out of
  the well and the landing. It is the fifth of the 8 global ground holes (hicks uses 4).
- Capsule walk (in-page, `moveCapsule` against the live colliders): in through both SW and both NE doors and
  vestibules, the atrium, down the stair to the mid landing (-1.56) and the basement landing (-3.0) and back up, round
  the well, the name wall, the SE hall, into the café and out. Pushes are held by the arch glazing (both faces, in and
  out), the vestibule partitions, the name wall, the NW and SE walls, the café storefront and counter, the stair
  parapet, the hall end door and the basement door.

Numbers
- `interior-budget.mjs msee` (STRICT): ok. 25 draws, 0 shadow casters, 12.6k tris, 8 lights, own textures 4/6
  (12.7 MB), build 86 ms in slices [4.9, 0.1, 0.3, 1, 0.9] ms, show 33 ms, lazy.
- `interior-perf.mjs msee`: inside 106 fps (p95 11.5 ms); approach worst frame 35.5 ms, 0 frames over 50 ms.
- saltline-check `?at=msee&interiors=eager`, day and night: 0 errors.
- `cpu-check --hot=msee`: OK (28 checks).

References: `reference/alt/msee/interior/` (three Purdue ECE 2019 news photos, needs-clearance, already in
`docs/assets.md`); `reference/hifi-v2/interiors/msee/sources.txt`.

Textures: no new asset. `granite-tile.jpg` and `maple.jpg` (academic-eng), limestone reuses
`hotspots/union/limestone-buff.jpg`. The name letters are a canvas.

Gaps
- The heights (floor-2 level, the 10.0 ceiling) and the stair split into two flights are inferred; the ring pendants'
  size and position are matched to the photo by eye.
- The basement, floor 2 and the rooms off the atrium (doors 150, 190, the NW labs, the floor-2 offices) are closed.
- The Rice Design Studio is omitted (its room on the plan could not be identified with certainty).

Shots: `docs/alt/shots/academic-eng/int-msee-*.jpg`: entry, vest-sw, wide, photo-rings, photo-name, photo-stair,
landing, hall, cafe, study, vest-ne, l2, entry-ne, night-entry, night-wide, night-entry-ne (poses in the layout spec).

## Krannert Building, Krannert Drawing Room (`krannert`)

Lib: `lib/alt-academic-eng-int-krannert.js` (`krannertInterior()`), called from `krannert.js`. World coordinates, no
module frame. Note: `krannert.js` is an academic-core hero module (cross-team ownership). The edits there are limited
to the facade openings, the veil buckets and the slab solid split described below, and each one is commented.

Plan source
- The layout follows the official Purdue FMS floor plan for building code KRAN: floor 1, which is the game ground floor
  (FL 0.02), plus floor 2 for the landing. The plans were used only as a reference and are not committed. The game
  shows no occupant names, only room-number plaques (105A, 105B, 116, 117). The names on the donor wall are donors,
  not occupants.
- Registration (scale 1, no rotation). Floor 1: world x = plan x + 234.87, world z = 424.89 − plan y. Floor 2:
  x = plan x + 236.60, z = 423.13 − plan y.
- The KRAN plan has an empty columns layer (S-COLS), so there are no columns. The maple pillars at the island ends come
  from the photos.

Sources by element

| Element | Source |
|---|---|
| Commons outline, east bulge, vestibule 1H02, rooms 116 / 117, corridor stub, block BK, island with 105A / 105B, stair hall | plan (KRAN 1) |
| Helical stair and landing stub | plan (position, landing on floor 2); photos (form, white finish, glass guards) |
| Lift position | inferred from photos |
| Maple pillars, lounges, booths, cafe end, swirl carpet (blue-grey) and blue runners, terrazzo, coffers | photos (`reference/alt/krannert/interior/`) |
| Donor wall, mural, lattice screen, posters | photos (content redrawn) |
| Facade glazing | module windows (`krannert.js`, academic-core), not the plan |

Plan and heights
- Ground floor, floor 0.02 (FL), ceiling 3.7 (CE), ceiling board / plenum top 3.95 (CB). The window wall is at z 383.4
  and the inner face at 383.75. The south wall's inner face is at 404.8, with the window counters at 403.6.
- Commons (the Drawing Room proper): x 261 to 296.92, z 383.75 to 404.8. The east wall bulges to x 296.25 for
  z 387.24 to 401.15 (the 1S01 doors). Its plan curves are chamfered.
- Vestibule 1H02: x 265.26 to 270.83, z 383.75 to 386.92, with an outer and an inner door pair (both pairs walkable).
- Rooms 116 / 117: a block x 261 to 265.26, z to 391.32 / 392.4, with closed doors and room-number plaques. Room 117
  keeps the facade grille.
- Corridor stub to the west: x 257.6 to 261, z 395 to 398.6. It holds a lift (position inferred from photos), the
  1S02 door, a poster, and the circle-lattice screen and blue wall at its mouth.
- Block BK, x 266.54 to 269.59, z 393.43 to 394.94: its use is unknown from the plan; the donor wall ("THE KRANNERT
  DRAWING ROOM", name rows, gold rails) is on its north face.
- Island: x 273.61 to 291.8, z 391.47 to 396.92. Glass meeting rooms 105B (x 276.86 to 281.22) and 105A (284.18 to
  288.53) have frosted bands, tables, displays and pendants. Three back-to-back booth-niche pairs face north and
  south, and the island ends have maple pillars and counters with stools.
- Stair hall in the SW corner: a double-height space x 261 to 268.15, z 396.4 to 404.8, ceiling 8.9. The white helical
  stair is centred at (264.2, 401), radii 1.35 to 2.65, with 26 risers from 223° clockwise through 270° to the landing
  at 5.4 (L2). The landing is a stub at z 396.4 to 398.3 with a quadrant over the stair foot. It has the Parrish
  Library doors (closed, decorative), a PURDUE band and a Drawing Room poster, and glass guards on its open edges. The
  teal currency-symbol mural is on the double-height wall, with a planter at the stair foot.
- North and south lounges along the windows: sectionals, club and tub chairs, high-back booths, window counters with
  stools, maple-slat coffers and linear pendants. The café end is at the east.
- Lights: 8, all warm (vestibule / lobby, stair hall, north lounge ×2, south lounge ×2, island, east end). No interior
  mesh casts shadows, and the meshes build lazily via `interior.build`.

What changed vs the inferred layout
- Removed: the west lounge (x 245.2 to 257.5; the plan has rooms and the corridor there), the lift core beside the
  stair, the team-room block, the service block and the wedge pod.
- The island (two glass rooms plus booth niches) replaces the five team rooms. The stair moved from the north void
  behind the lattice to the plan's SW stair hall. The block with the donor wall is the plan's solid block east of the
  stair hall.
- The sign atlas gained room-number plaques. The fabric, carpet, terrazzo, tile, coffer and booth work from the earlier
  polish passes is kept.

Exterior changes (`krannert.js`)
- North ground floor: windows at 242.5, 247.9 and 253.3 stay plain (rooms west of the commons). The windows at 280,
  285.4 and 290.8 are veiled glass. The 117 grille (261.4 to 264.7) is plain. Two door pairs at the vestibule
  (265.83 to 267.5 and 268.62 to 270.29, centre mullion) have veiled glass and frames. A veiled grille runs from
  271.5 to 274.7. The narrow window is dropped.
- South: a door at 265.4 to 267.4 (under the stair hall, closed); the three windows at 272.5, 287.1 and 294.4 are
  veiled glass; the door at 279.2 to 282 stays closed, where the plan shows glazing.
- Colliders: solid index 0 is now the west strip rect(XW, ZN, 257.6, ZL). `slabSolids()` is rewritten into 15 pieces,
  appended after the walk-tree trunks:
  - the corridor stub, with a noNav piece over it from 3.7
  - the south and east parts, and the tower
  - the north wall in three pieces, with two noNav lintels from 2.4
  - noNav over-ceiling pieces from 3.95 over the commons
  - a noNav piece from 8.9 over the stair hall
- The interior appends its own colliders: in total 110 solids, 93 boxes, 4 interior boxes and 9 navOpen (the old
  layout had 97 solids and 82 boxes). There are no krannert entries in `collision-fixes.json`. The bake is stale for
  `krannert`, so the lander must re-bake it (audit rect about x 257.6 to 297.9, z 383.4 to 405.1, plus the unchanged
  tower slab).
- Capsule walk (`moveCapsule` on the real module colliders, module base −2.64). These routes all pass:
  - outside → each door pair → vestibule → commons
  - the loop round the island
  - lobby → corridor stub (to x 258.2)
  - stair foot → helix → landing at 5.4 → west end of the landing

  These hold as blocks: north windows and the 117 grille (z 383.08), the 116 / 117 fronts (x 265.58), the south wall
  and its door, the south counters, the block BK, the east wall (x 295.93), the stub end (x 257.92) and the landing
  guards (east x 267.83, south z 397.98).

Numbers
- Interior: 22 meshes, 14.1k tris, 8 lights (K.light), lazy, no interior mesh casts shadows (budget ≤40 draws,
  ≤150k tris, ≤8 lights).
- Approach walk (`tools/hifi/interior-perf.mjs krannert`, uncapped): 2707 frames, 97.9 fps, p95 12.5 ms, worst
  29.1 ms, 0 frames over 50 ms, 0 new shader programs. Inside: 614 calls (whole scene), 98.4 fps, p95 11.8 ms, worst
  45.8 ms. Shipped vs no interior at 20 m: 675 vs 650 calls, p95 12.7 vs 10.9 ms.
- Whole scene, inside (uncapped headless, about 60 fps): entry 619 calls / 1.97M tris, lobby 821 / 2.32M, stair
  991 / 2.49M, island 780 / 2.35M, west 1073 / 2.54M, landing 573 / 1.88M.
- `saltline-check` on `?at=krannert` and on `?at=krannert&interiors=eager&tod=night`: 0 console errors.
- Far-pack: interior meshes are never packed; away from the building the interior is hidden and the veil is back.
- Budget gate (perf's `interior-budget.mjs`, V-INT-022/023): 6 interior-specific canvases (was 12), largest 1024 × 768,
  plus `maple.jpg`. Worst warm item 2.0 ms (was 45 ms: the mural's rupee / won / yuan / bitcoin glyphs forced a
  fallback-font search; the mural now uses only $ € £ ¥ ¢), first build slice 4.5 ms (`runPlan(…, 4)`), later slices
  ≤ 1.3 ms. The carpet and terrazzo paint over three and two warm items.

References: `reference/alt/krannert/interior/` (six OfficeWorks project photos, needs-clearance; list in
`sources.txt`), and the FMS KRAN floor plans (local only).

Textures: maple reuses `maple.jpg`. Terrazzo, swirl carpet, tile, print upholstery, lattice and one picture atlas
(1024 × 768: signs with the room plaques, donor wall, mural, starburst upholstery; each material is a clone sharing the
atlas source, with its own offset / repeat) are generated on canvas. The blue runner is the carpet tinted blue, the
planter pebbles are the terrazzo tinted grey, the sectional fabric is the print upholstery.

Gaps
- The facade glazing is the module's windows, not the plan's near-continuous glazing (academic-core owns the facade).
- The south doors are closed and not walkable; the module's door at 279.2 to 282 sits where the plan shows glazing.
- Rooms 105A / 105B and 116 / 117 cannot be entered.
- Floor 2 is a landing stub with closed doors only.
- The block's use is unknown, and the lift position is inferred from photos.
- The east-wall curves are chamfered.

Not interior: the hitch near Stanley Coulter (see the CL50 section) came from `roads.js` areaFill tile builds, not from
the trees and not from any interior here. It is fixed on map-refine.

Shots: plan pass, `tools/shots/krannert-plan/{before,after}/` (gitignored; entry, door, vest, lobby, stair, island,
east, west, south, corridor, landing, landing2). The earlier shots `docs/alt/shots/academic-eng/int-krannert-*.jpg`
show the old inferred layout and are kept for history.

## ME Gatewood Wing, Dr. Milton B. Hollander Atrium (`me`)

Lib: `lib/alt-academic-eng-int-me.js` (`meInterior()`, `meCuts()`), called from `me.js`. Rebuilt from the official floor
plans (ME floors 1 and 2, registered to the me.js massing at IoU .839; the plans stay on the owner's machine and are not
committed). Layout spec with plan / photo / registrar / inferred tags: `reference/hifi-v2/interiors/me/layout-spec.md`.
The kit frame is the me module's st frame (`alt-academic-eng-phys-kit.js`): local (x, z) = (s, t), world = s·U + t·V,
U = (-0.6363, -0.7714), V = (0.7714, -0.6363). Note: `me.js` belongs to an inactive owner team; the edits there are
minimal and each one is commented at the top of the file.

Plan (all plan-derived unless marked)
- Entry: the east door on MID face 3 (world ≈ (101.6, -73.6)), the vestibule with two glass screens and centre door
  pairs, then the entry corridor west into the atrium.
- Hollander atrium: south wall on the Gatewood line v = 18.1 from (2.93, 128.06) to s = 25.86, east wall s = 25.86, north
  side the room strip (s 7.32 to 23.23) with the two lecture-hall door alcoves. Floor 0.02, ground ceiling 4.1, upper floor
  4.6, upper ceiling 8.1 (heights inferred).
- Two-storey void from the v = 19 line to t 127.3 and the (21.5, 121.5) corner, the column under its corner, the clock
  balcony on its north edge (s 14 to 17.5), the skylight well (to 8.9) under me.js's sloped glazing.
- Lecture hall behind the room strip: s 4.70 to 25.89, t 131.42 to 147.25; flat front to t 137.7, three tiers (+0.18 each)
  with side ramps, the recessed board wall. 120 stations, 30 ft chalkboard and AV screen from the Registrar listing.
- Upper level (offices, ochre commons, gallery, lounge) is visual only.

What is modelled
- Hero: the 1895 Heavilon Hall clock on the balcony facing the atrium (Roman dial ring with a clear centre, brown tube
  arches, green cast-iron movement on a wood plinth, pendulum rod into a glass case under the soffit, bronze plaque).
- Terrazzo floor (canvas, desaturated env), cream two-tier panels with reveals, oak doors at the plan door positions,
  acoustic tile ceilings with downlights, frosted glass guards with a wood rail round the void, the lab glazing on the
  south-west wall with a lit workshop backdrop, toy museum cases on the room strip, signs and a banner.
- Lecture hall: oak tables in rows with navy task chairs (centre aisle), white risers, carpet, ramps with rails, the
  chalkboard, the PURDUE screen, lectern, projector, oak wainscot and light strips.
- 8 warm point lights, no shadows.

Exterior changes (`me.js`)
- The door moved from MID face 5 to face 3 (the plan's east entry); a `me-veil` group (the door and its glass) hides while
  the interior is shown. The old face-5 SE door, roof shaft hole and patch are gone; the skylight gable is plain exterior.
- Colliders changed: `meCuts()` splits the MID solid into `MIDNW` (index 4) and `MIDSE` (index 5) round the atrium,
  corridor and lecture hall, and the Gatewood block solid loses its north strip over the atrium (`GBBCUT`). The interior's
  solids (floors, walls, room strip, tiers, ramps, seat rows, furniture, screens, roof caps) are appended. The 9 `me` adds
  in `collision-fixes.json` lie outside the cut, but indices shifted: the bake is stale for `me` (re-bake and re-audit).
- Capsule walk (`moveCapsule`, me.js colliders, 35 legs): in through the east door and both vestibule screens, along the
  corridor into the atrium, round the void, into both alcoves and the lecture hall; the tiers climb to 0.20 / 0.38 / 0.56
  and the ramps to 0.20; the screen, room strip, side walls, back wall and the outside face-5 push all block; out again
  through the east door.

Numbers
- Interior (STRICT `interior-budget.mjs me`): 18 draws, 0 shadow casters, 12.6k tris, 8 lights, slice 3.6 ms, build 99 ms,
  no breaches.
- Near module: 33 draws, 32.2k tris; far: 9 draws, 239 tris. 78 solids, 58 interiorBoxes, 10 navOpen.
- Inside (whole scene): 540 to 1120 calls, 60 fps in the shot runs.
- `interior-perf.mjs me`: inside 73.3 fps (p95 15.4 ms); approach 1820 frames, 71.4 fps, p95 15.9 ms, worst 35.3 ms,
  0 frames over 50 ms, 0 new programs. Static samples at 400 / 200 / 100 / 50 / 20 m match the no-interior runs.
- `saltline-check` on `?at=me&interiors=eager` (day and `&tod=night`): 0 console errors.

References: `reference/alt/me/interior/` (five Purdue ME tour photos, needs-clearance; the A Hazy toys photo, CC BY-SA
4.0; list in `sources.txt`).

Textures: all canvas generated (terrazzo, panels, tile, carpet, oak, dial, toy cases, lab backdrop, signs); `maple.jpg`
is no longer used here.

Gaps
- Heights and the seat layout within the tiers are inferred; the upper level is not walkable (the plan's stairs are in
  closed rooms).
- The room strip rooms and the south-west labs are only walls, doors and glazing; office doors are decorative.
- The clock movement is simplified (table, wheels and drive rod, no gear train).

Shots: `docs/alt/shots/academic-eng/int-me-*.jpg` (photo references: photo-atrium, photo-clock, photo-commons, photo-toys;
model: entry, vest, corr, atrium, atrium2, clock, up, lect-front, lect-back, lect-door, aerial).

## Hall of Data Science and AI (`dsai`)

Lib: `lib/alt-academic-eng-int-dsai.js` (`dsaiInterior(baseY)`), called from `dsai.js` (ours). The kit frame is the dsai
module's (s, t) frame: origin O (-61.94, -223.72), U = (0.6243, 0.7812), V = (-0.7812, 0.6243), yaw atan2(-U1, U0), so
local (x, z) = (s, t) and world = O + s·U + t·V. The 2024 entrance (door centre s 9, t 27.2) is at world (-77.57, -199.71).
Lazy like the others: colliders eager, meshes built the first time the camera comes near.

Inferred plan and heights (no floor plan found; inferred from the dsai.js masses and the nine MSKTD photos)
- Lobby in the NW bar behind the storefront: s 9.9 to 15.6, t 22.4 to 30.8, white terrazzo, ceiling 4.2. The Purdue
  seal is a round inlay (r 1.43) flush in the terrazzo at (13.15, 27.2), gold field in a brass ring, upright from the door.
  The donor wall (cream stone tiles) on the north wall, board-formed concrete columns, green lounge pair, planters.
- Commons in the one-storey infill: s 15.6 to 25.8, t 17.9 to 40.2, dark porcelain, ceiling 4.9, round oak tables with
  white shell chairs, high oak tables with stools, lounge pairs, a kitchenette with oak cabinets on the south wall.
- Atrium in the cross wing: s 26.1 to 33.5, ceiling 8.9, the cross wing's real upper windows (6.1 to 8.5) open in its
  walls. The learning stair: 10 oak tiers (s 27.9 to 31.9, t 23.6 to 31.6) with cushions, a frosted glass guard on the
  open side, and a 22-step stair lane beside it (s 31.9 to 33.5) up to the gallery at 4.6 (t 31.6 to 40.2) over a
  glass-front computer classroom (glass at s 29.6) and open seating.

What is modelled
- Heroes: the oak learning stair with teal, blue, purple and grey cushions and step lights; the purple-blue data-network
  wall (canvas) on the atrium east wall, a trapezoid that follows the stair, and again on the gallery south wall; the
  round gold seal inlay in white terrazzo, using the real seal artwork (greyEnv on the terrazzo and seal so the sky does
  not tint them).
- Exposed white structure with linear LED pendants, ducts and cable trays; the blue band over the whiteboard wall; dark
  gallery fascia; the "DATA SCIENCE AND AI" name sign and the oak slat wall on the atrium north side.
- PURDUE UNIVERSITY wall panel on the gallery east wall over a navy wingback and a tan ottoman (v18).
- The storefront from inside (dsai.js veils its own glass, mullions, transoms and leaves while the interior shows).
- 8 point lights (warm), light pools, no shadows.

Polish pass (after the first shots)
- Oak lightened to a pale white oak (it read orange and brick-like); the seal was mirrored and is now a diamond that reads
  from the door; the sign atlas grew to 1024 × 768 for the PURDUE panel; the tier side face got a dark stepped edge band
  (tread and riser lines) so it reads as steps, not a wedge; the gallery got the panel, wingback and ottoman.
- Second polish (coordinator notes): the seal is a round inlay (48-segment disc on the seal material, r 1.43) with the real
  seal artwork (en.wikipedia `File:Purdue_University_seal.svg`, rasterized and composited with ImageMagick into
  `public/campus/hotspots/academic-eng/dsai-seal.jpg`: gold field, brass ring, dark bronze art; needs-clearance), mapped
  image up = +s and right = +t so it reads upright from the door (checked from the door and from the side). The donor
  wall canvas is drawn at 2048 × 1536 (2x) so the header and name plaques are crisp. Lobby glare softened: terrazzo and
  seal roughness 0.14 to 0.3, envMapIntensity 1.0 to 0.75, lobby light pool 0.16 to 0.1.

Exterior changes (`dsai.js`, commented in its header)
- Imports `dsaiInterior`; `slab()` takes a `y0` so solids can start above the interior: the NW bar is split round the
  lobby (y0 4.2 over it), the infill round the commons, and the cross wing above 8.9. The 12 original masses are kept as
  `covers` (for the tree `covered()` test) and returned.
- The entrance storefront glass, mullions, transoms and door leaves (`leaves` takes a `pull` param) go into a `dsai-veil`
  group in `near`, hidden while the interior is shown.
- `solids` = exterior solids (with baseY + y0) followed by the interior solids; boxes, interiorBoxes, lights, navOpen
  and interior are returned. The bake is stale for `dsai`.

Capsule walk (`moveCapsule`, dsai.js colliders, fixes ON and OFF; identical results; the 15 `dsai` adds in
`collision-fixes.json` are all outside the interior, stale 0)
- Door lanes at t 26.7, 27.2 and 27.7 reach the lobby (s 12.9); walking back out works.
- Blocks: storefront glass from inside (s 10.27) and outside (9.53 / 9.28), lobby north wall, commons north wall, the
  kitchenette, the tier side (s 27.58), atrium east wall, the lane rail, the gallery edge guard (t 31.96), the gallery
  south wall (39.88), the classroom glass (s 29.23), the gallery wingback (the ottoman is a step).
- The lane climbs to 2.10 midway and 4.60 at the gallery; from the gallery to the top tier stays at 4.6 and down the
  tiers ends at 0.02. Roofs hold: infill 5.40, cross wing 13.90, NW bar 13.70.

Numbers
- Interior: 17 meshes, 12.8k tris, 8 lights, 183 solids, 33 interiorBoxes, 5 navOpen, lazy, no interior mesh casts
  shadows.
- Near module: 30 draws (veil included), 32k tris; far: 8 draws.
- Inside: 820 to 1240 calls (whole scene), 53 to 60 fps in the shot runs.
- Uncapped static samples (`tools/hifi/interior-perf.mjs dsai`, quiet run): 400 / 200 / 100 / 50 / 20 m p95 11.6 / 13.3 /
  15.9 / 14.0 / 16.2 ms against 12.2 / 13.2 / 15.1 / 16.3 / 15.9 ms with no interior; inside 70 fps (mean 14.2 ms), p95
  19.1 ms, worst 33.7 ms. The approach walk timed out in CDP on that run.
- Approach walk (second run, machine busy: every sample incl. no interior sat at p95 ~34 ms): 1458 frames in 25.6 s,
  57 fps (mean 17.5 ms), p95 34.0 ms, worst 35.2 ms, 0 frames over 50 ms, 0 new shader programs. No prewarm needed.

References: `reference/alt/dsai/interior/` (nine MSKTD architect photos, all rights reserved, needs-clearance; list in
`sources.txt`), plus the seal SVG `purdue-university-seal.svg`.

Textures: wood reuses `maple.jpg`; the seal is `dsai-seal.jpg` (real artwork, needs-clearance); terrazzo, porcelain, network wall, donor tiles, signs and the PURDUE panel are
canvas generated.

Build (perf, V-INT-022/023): the donor canvas is 1024 x 768 at 1x (was 2048 x 1536). The materials are a
`function*` of 10 warm steps (one per canvas and maple), and the plan is a sliced `function*` run by `runPlan(…, 4)`.
The whiteboard formulas are ASCII (`s(z) = 1 / (1 + e^-z)`, ...), because the Greek glyphs needed a fallback font that
cost about 30 ms on the first draw. No build slice or warm item exceeds about 4.5 ms. The layout and colliders are
unchanged.

Gaps
- The plan is inferred; the upper floors, offices and the locker / slat-ceiling study area (v13) are not modelled.
- The wingbacks are plain navy, not plaid; the carpet patchwork of v18 is not on the gallery.

Shots: `docs/alt/shots/academic-eng/int-dsai-*.jpg` (entry, door, lobby, seal, sealdoor, name, commons, stair,
stairside, gallery, net, netS, far).

## Max W & Maileen Brown Family Hall, first floor (`bhee`)

Lib: `lib/alt-academic-eng-int-bhee.js` (`bheeInterior()`, `bheeNotch()`), called from `bhee.js` (ours; unchanged by the
plan rework). The kit frame is bhee's (a, b) frame: origin O (130, -168.3), U = (cos 50.6°, sin 50.6°), V = (sin 50.6°,
-cos 50.6°), world = O + a·V + b·U, yaw π/2 - 50.6°, so local (x, z) = (a, b). bhee is not terrain aware: y 0 is grade.
The centre door of the NE front (a 57, b 34.7) is at world (196.1, -177.7). The build is a sliced `function*` plan (yields
between rooms, `runPlan(…, 4)`), the canvases and the materials are painted in `warm` (the sign atlas in two slices on one
canvas, so no warm item passes about 6 ms on a loaded M5); colliders, camera boxes, nav lanes
and light descriptors come from a dry run of the same plan at load. Lazy: meshes are built the first time the camera
comes near (show 45 m).

Plan source (December 2026 rework)
- Purdue FMS floor plan BHEE, floor 1 (read-only reference, not committed). Plan to module: a = 57 + 1.036·(y_plan -
  62.6), b = 34.7 + 1.036·(x_plan - 37.35), plan unit 0.009872 m, no rotation or mirror. k = 1.036 (3.6 %) fits the plan's
  NE front to bhee.js's 64.2 m front, so every room is 3.6 % large; the bays (`edg(k) = 69.4 - (2.6 + 64.2/19·k)`) still
  line up with the plan's window piers.
- Levels: entry landing (door sill) 0.45, first floor 3.05, front mid-landing 5.3, second-floor landing 7.6, ground floor
  -0.81 (seven 0.18 risers down; estimated), collaboration area 3.69 (four 0.16 risers up from the lounge). Ceilings:
  corridor 6.05, studio / lounge / collaboration 7.2 (open deck), HKN 6.95, stair hall 10.6.
- No occupant names anywhere: room numbers on plaques only (129, 130, 126, 122, 136, 134, 138, 141, 142, 140, 1S02).

Sources by element

| Element | Source |
|---|---|
| Room outlines: stair hall 1S01, corridor 1H01, studio 130, 1H02, HKN 138, lounge 141, collaboration area, light well, room numbers | plan (BHEE 1, scaled by 1.036) |
| Stair hall flights (central, outer, upper) and landings | plan (layout); levels and riser counts estimated |
| Ground floor -0.81, collaboration area 3.69, ceiling heights | inferred (the plan gives no heights) |
| HKN, lounge (gold cloud, carpets, sectional), corridor finishes | photos (MSKTD, `reference/alt/bhee/interior/`) |
| Studio 130 and collaboration area look | photo 3 (its location is uncertain) |
| Room 126 contents, stair hall wall graphics | inferred |

Rooms as the plan has them (the old inferred layout put the stair, corridor, lounge and HKN in the wrong places)
- Stair hall 1S01 (bays 8 to 10, b 30.32 to 39.08, a 49.6 to 56.4): vestibule (a 54.98 to 56.4) behind the three doors
  with a glazed inner screen in line with the door pairs (centre pair swung open, side pairs closed). From the entry
  landing a central flight of 12 risers climbs to the first floor at a 49.97 between solid white cheeks with brass rails
  and a centre handrail; the two outer flights climb from the first floor back to a full-width front mid-landing (5.3)
  over the vestibule, and a central upper flight with glass balustrades climbs to the second-floor landing (7.6) with a
  closed pair into the second floor. Under the outer flights two flights go down from the entry landing to ground-floor
  landings with closed doors. Coffered 10.6 m ceiling, three drum pendants, the school's name on the fascia over the
  corridor.
- Corridor 1H01 (a 46.4 to 49.6, b 12 to 49.5): grey LVT, 2x2 tile ceiling with an LED slot. On the back wall: the
  courtyard windows, a lit display case, a TV, lecture hall 129's two closed pairs with plaques, the directory, a plaque
  and a photo. The front side is research studio 130's glazing (b 0.36 to 30.17) and, past the stair hall, the 126 glass
  and door and the 122 door. The west end is a teal wall with a door and a dark sidelight; the east end a white wall
  with an exit pair.
- Research studio 130 (front bays 11 to 18, a 49.75 to 56.4): glazed to the corridor with a shallow display case, door
  130 open (leaf collider), front windows (row 1), shaded NW window, green wall with whiteboard and TV, open white deck
  with joists, ducts and light strips, a teal bulkhead, three pods of desks with task chairs, four round tables, two
  booths.
- Cross corridor 1H02 (a 30.48 to 46.4, b 13 to 16.5) to the NW wing: offices 136 / 134 (closed doors), a courtyard
  window, a downstand at a 30.48.
- HKN hub 138 (a 30.63 to 36.3, b 0.36 to 13.0): glass front and chamfer on 1H02 with aluminium framing, the chapter
  plaque frieze and gold pennants; the open red-wood door is in its south-west wall, from the lounge. Counters on black
  posts with stools along the glass and the end wall, the LOUNGE OPEN table, a sofa, round tables, the TV, shaded NW
  windows.
- Undergraduate teaming lounge 141 (a 20 to 30.48, b 6.6 to 16.5), the hero: doors 142 / 140 / 1S02 (closed), the framed
  cartoon, a room plate, the steel courtyard windows, blue walls, tile strip with LED and a downstand over the walkway,
  the black open deck with joists and ducts, the folded gold cloud (seeded rng 160) and nine black cans, LVT meeting
  charcoal carpet on a curve, three terrazzo treads and a landing up to the collaboration area beside a white half-wall
  with rails, the tan sectional, tables, blue armchairs, a high-top, the TV.
- Collaboration area (part of 1H08; a 14.6 to 19.7, b 4.6 to 16.5, floor 3.69): through an opening in the a 20 wall;
  ceiling, cans, whiteboard, TV, three round tables with shell chairs, a high table with stools, a plant.
- Courtyard light well (a 19 to 46.1, b 16.8 to 27): brick walls with dark windows, gravel and shrubs, a sky cap. Seen
  through the corridor, 1H02 and lounge windows only.
- Front bays 4 to 7 (behind 126 / 122): glass with drawn blinds facing the street, since bhee.js veils that glass.

What is modelled and lit
- The front wall from inside: the three doorways (centre leaves swung in against the jambs, side doors closed with inside
  faces and push bars), transoms, the entrance-bay windows (6.4 to 9.1), the row-1 windows of the studio (4.25 to 7.0).
- 8 warm point lights (stair hall, corridor ×2, studio ×2, HKN, lounge, collaboration), 8 light pools, no interior shadows
  (interior meshes neither cast nor receive). Camera boxes for every room (interior env probe captured in the room).

Colliders (bhee.js and its `CUT` keyhole are unchanged; the notch walls still come from `CUT`)
- 231 interior solids (was 128) plus the 7 outside step and rail solids, 53 camera boxes, 11 nav lanes. New: the
  vestibule screen and swung leaves, the stair hall side walls, the central / outer / upper flights and landings, the
  cheeks (to 8.65), the centre handrail, the second-floor balustrades and back wall, the corridor / studio partition with
  the door-130 leaf, the HKN glass, chamfer and south-west wall with its open leaf, the a-20 wall with its opening, the
  lounge treads and half-wall, the collaboration floor and the furniture. The light well and room 126 are visual only
  (inside the `CUT` solid).
- The ground-floor flights are view only: the terrain is a hard floor in game physics and the ground floor (-0.81) is
  below it, so a glass gate (collider to 2.85) closes each flight head.
- The bake is stale for the `bhee` rect (interior solids changed; no re-bake in this change).

Capsule walk (`moveCapsule`, `CUT` + interior solids, flat terrain at 0, 4.5 m/s, step-up 0.42; 7 routes, 50 waypoints)
- Street → steps → centre door → vestibule (0.45) → central flight → first floor (3.05) → corridor both ways.
- First floor → each outer flight → mid-landing (5.3) → upper flight → second-floor landing (7.6).
- Corridor → door 130 → studio, end to end. Corridor → 1H02 → lounge → HKN door → HKN (round the furniture) → back.
- Lounge → treads → opening → collaboration area (3.69), round its tables; and all the way back out to the street (0).
- 18 containment probes hold: corridor / studio glazing (a 49.28), HKN glass (b 11.88, the counter), HKN south-west wall
  from the lounge, collaboration outer wall, front wall from outside (57.32) and from the studio (56.08), the
  second-floor balustrade (49.59), the light-well wall (b 13.21), the corridor back wall and 129's doors (46.72), office
  136, the hall side wall, both corridor ends (b 12.32, 49.18), both ground-floor gates (53.55).

Numbers
- Interior: 18 meshes, 15.5k tris, 8 lights, 231 solids (128 before) plus 7 outside, 53 interiorBoxes, 11 navOpen, lazy, no
  interior mesh casts shadows. Dry plan 6.5 to 10 ms in node.
- Textures: six own canvases, all ≤ 1024 px (sign atlas 1024 × 512), plus the shared `maple.jpg`.
- Build: warm items worst 3.8 ms; first build slice 6.7 ms, longest later slice 2.6 ms, plan steps ≤ 2.5 ms (M-series,
  `runPlan` at 6 ms a frame).
- Uncapped static samples (`tools/hifi/interior-perf.mjs bhee`, before the atlas shrink): 400 / 200 / 100 / 50 / 20 m p95
  10.1 / 13.1 / 15.2 / 33.4 / 33.2 ms against 11.1 / 13.8 / 14.7 / 31.0 / 33.7 ms with no interior; inside 60 fps, p95
  33.8 ms, worst 69.2 ms.
- Approach walk: 1840 frames in 25.9 s, 71 fps, p95 18.8 ms, worst 34.6 ms, 0 frames over 50 ms, 1 new shader program.
- `saltline-check`: 0 console errors with `?at=bhee`, `&interiors=eager` and `&interiors=eager&tod=night`;
  `cpu-check --hot=bhee` OK.

References: `reference/alt/bhee/interior/` (14 MSKTD architect photos, all rights reserved, needs-clearance; list in
`sources.txt`). Textures: wood reuses `maple.jpg`; six canvases: terrazzo, LVT, carpet tile, herringbone carpet, acoustic
tile and the sign atlas (name, plaques, room plates, HKN plaques, directory, screens, whiteboard, cartoon; laid out in
2048 × 1024 px, painted at half scale on 1024 × 512 for the texture budget). The light well's brick is a clone of the LVT
canvas (shared source) turned 90° so its staggered planks read as courses, tinted by the material colour. No new external
assets.

Gaps
- The ground floor and the second floor stop at their landings (closed doors); 129, 126, 122, 136, 134, the restrooms
  and 1S02 are closed or seen through glass only (126's contents are inferred).
- The courtyard is a backdrop; the NW wing windows are shaded rather than looking out.
- Front bays 15 to 18 keep bhee.js's parallax glass from outside (the veil covers bays 4 to 14).
- The ground-floor level and the riser counts are estimated (the plan gives no heights); the k = 1.036 scale makes every
  room 3.6 % large.
- The location of photo 3 (the teaming studio look used for studio 130 and the collaboration area) is uncertain.
- The stair hall walls are plain; the real wall graphics and donor names are not known.

Shots: `docs/alt/shots/academic-eng/int-bhee-*.jpg` are from the inferred layout (not re-shot here); the plan layout's
before / after set is in `tools/shots/bhee-plan/{before,after}/` (gitignored; poses in `poses.json`, plus `well` and
`wellUp` from `well2.json`).

## Rawls Hall atrium (`rawls`)

Lib: `lib/alt-academic-eng-int-rawls.js` (`rawlsInterior()`, `RAWLS_INT`), called from `rawls.js` (alt/academic-core's
module; a small hook by the krannert.js precedent, commented in its header). Frame: world metres, x east, z south, y above
grade (rawls.js is not terrain aware; the loader lifts the module, -3.79 m in cpu-check). The build is a sliced `function*`
plan (yields between parts, `runPlan(…, 2.5)`, about 2.5 ms a frame); the three canvases (cream plaster panels, carpet, sign
atlas; the specks batched one path per colour) are painted one per item in `warm`. Colliders come from a dry run of the same plan at load. Lazy: meshes are built the
first time the camera comes near.

Plan source (7 Dec, replaces the inferred layout)
- Purdue FMS floor plans RAWL, floors 1 to 4 (`reference/floorplans/RAWL/`, internal, never committed). Floor 5 repeats
  floor 4 (no sheet).
- Registered to the world at scale 1.00, no rotation or mirror, about ±0.5 m: world (x, z) = (plan_x + tx, tz - plan_y).

  | Floor | tx | tz |
  |---|---|---|
  | 1 | 300.11 | 426.64 |
  | 2 | 320.54 | 423.42 |
  | 3 | 320.55 | 423.58 |
  | 4 | 298.73 | 423.44 |

- Levels as before: floor 0.04, floors 2 to 5 at 4.9 / 8.82 / 12.74 / 16.66, roof slab 20.58, under the wave-roof vault.

Sources by element

| Element | Source |
|---|---|
| Floor-1 loop (vestibule, strip, east and ring corridors, classroom block, lobby), elevator, room plates | plan (RAWL 1) |
| Stairs 1S04 / 2S04 and 2S05, floor-2 deck, reception, Q1 / Q3, floor-3 balcony and curve FA | plan (RAWL 2, 3) |
| Floor 4, bridge, east block, columns | plan (RAWL 4) |
| Floor 5 | inferred (repeats floor 4) |
| Barrel vault, pilasters, cherry, cove bands, finishes, signs | photos and renderings (`reference/alt/rawls/interior/`) |
| Strip ramp | modelled level (not the plan's ramp) |

Layout (plan rooms; room-number plates only, no occupant names)
- Floor 1 is a loop. The Grant St vestibule (x 332.2 to 337) has the glass screen at x 337 with four leaves. The State St
  corridor ("strip", x 337 to 374.6, z 378.9 to 385.8, ceiling 4.4) runs behind the six big storefronts. The east corridor
  goes down to the ring corridor round the closed classroom block (1057 / 1071 / 1055, plan polygon CB, curved walls LA / SA).
  The ring corridor runs along the diagonal south wall and the south corridor back to the lobby (x 337.6 to 348.5). The
  lobby has the elevator (EL), the lobby's south doors, and stair 1S04 / 2S04.
- Stair 1S04 / 2S04: flight 1 runs north to south along the west wall (16 risers to the landing at 2.43; door 1011 under
  it, 2.18 m clear), then flight 2 runs west to east along the south wall (16 risers to 4.9). Glass guards, steel rails,
  cherry stringers.
- Floor 2 (4.9) is the commons deck R2 over the lobby round the stair void V2, with reception, the offices Q1 / Q3 north
  of the stair, and the cherry counter. Stair 2S05 rises east from (348.7, 396.36) beside Q1's slatted cherry wall: 14
  risers, a landing at 6.86, 14 more risers to floor 3 at 8.82 (30 × 0.131 m, 0.33 m treads).
- Floor 3 (8.82) is the balcony D3 round the atrium void O3. Its south edge is the plan's curve FA. It has an east deck
  with a lounge, a south band, a west end with a lounge, and glass guards with cherry rails. The north wall (z 388.92) has
  interior windows, the glazed office front, and door 3029.
- Floors 4 and 5 and the roof slab (D4) are the south band, the north-south bridge (x 346 to 349) and the east block, with
  warm soffits. They are seen from below; colliders are noNav and the guards are visual only (no stair above floor 3).
- The north wall above floor 2 has blue-grey pilasters (x 336.7 to 373.7), cove bands, windows and doors per floor
  (where the bridge lands, a double door). The south wall follows the floor-1 line: diagonal A to B, the jog, the run
  west. It has windows and office doors per floor. The white barrel vault spans z 388.92 to 401.9, clipped by the
  diagonal.
- Columns from the plan: three in the lobby to 8.32, one at the east corridor to the roof slab, six on the south band
  from floor 2 to the roof slab.
- Signs (atlas 1024×512, drawn at half scale from the old 2048×1024 layout): the name band, plaque, directory (floor 1 is
  "Lobby · Auditoria · Classrooms"), TV slide, EXIT, room plates from the plan, clock, medallion, donor wall, a RAWL 1011
  poster, and banners. The café menu and café strip are gone; the plan has no café on floor 1.

Exterior changes (`rawls.js`, commented in its header)
- The two lobby storefronts and the door glass are `veil_` buckets, as before. New: the strip's six State St storefronts
  (PN k = 0..5, the pairs with c + 1.95 < `RAWLS_INT.LX1`) are veiled too (`stores:` entries `[c, 3.9, 'veil_sglass']`), so
  the strip behind them shows. PN k = 6, 7 (east of the carve) are unchanged.
- `RAWLS_INT` changes, which `slabSolids()` and the roof caps follow automatically:
  - `LX1` goes from 340.6 to 374.6. The strip carve now runs to x 374.6; LX1..378 × LZ0..AZ0 stays solid.
  - `AZ1` goes from 399 to 401.9. The atrium carve and the roof-cap hole now reach the plan's south wall run. The wave
    roof (to z 406.4) still covers the hole. XD..AX1 × AZ1..404.1 stays solid.
  - AZ1 goes beyond the brief (#55 approved only the veil and LX1). It is needed because the plan's south corridor and
    south band sit at z 399 to 401.9.

Colliders (interior; all new or moved, so the bake is stale for `rawls` and needs a lander re-bake)
- The floor: outline O1 (vestibule, strip, lobby and ring corridor) and the door apron.
- Solid blocks:
  - the classroom block CB from 0 to 4.9 and the elevator EL to 4.4
  - the west commons strip (x 332.2 to 337.6, outside the carve) to 4.4
  - south of the diagonal (SBB, SBA, AX1/AZ1, SBJ) from 0 to 24
  - behind the floor-2 north wall (z 385.8 to 387.04) from 4.4 to 24
  - the north block (z 387.04 to 388.92) from 8.32 to 24
- Walls and partitions:
  - the strip's north wall
  - the vestibule screen with its leaves' head
  - the lobby's north walls W1a / W1b (door heads 2.62)
  - the east wall pieces
  - the south corridor wall
- Floor 2:
  - the deck pieces (R2 round V2 and the stair well)
  - reception and the Q1 / Q3 blocks to 8.32
  - the counter
- Stairs:
  - 1S04 / 2S04: solid treads to each step's top, the landing (2.18 m clear under it), guard strips on the open sides
  - 2S05: rotated tread boxes from 4.4 and side prisms to 9.9, which double as the floor-3 guard beside the stair head
- Upper floors:
  - floor 3: the deck D3 (8.32 to 8.82) and the guards round O3 (to 9.9)
  - floors 4 and 5 and the roof slab: D4 ×3, noNav
- Furniture, column rings, planters and door leaves.
- Counts:
  - before: 42 solids, 104 boxes, 7 navOpen
  - now: 73 solids (35 noNav), 123 boxes, 5 interiorBoxes, 16 navOpen
  - the module total in the loader is 102 solids and 124 boxes

Capsule walk (`moveCapsule` on the loader's rawls colliders, raw, no fixes; scratch script)
- Every leg reaches its waypoints:
  - Grant St to the vestibule, through the screen, down the strip, the east corridor, the ring corridor, the lobby's south
    doors, the foot of 1S04
  - flight 1 (2.43), the landing, flight 2 to floor 2 (4.90)
  - 2S05 to floor 3 (8.82)
  - the floor-3 east deck loop, the south band and the west end (round the lounges)
  - back out through the ring corridor and the strip to Grant St (0.00)
- The guards hold:
  - floor 2 into the V2 void stops at flight 2's guard
  - floor 3 into O3 stops at the east guard (x 353.6), the south band's curve (z 398.2) and the west end (x 336.8), with
    no drop
- Under the landing: 2.18 m clear above the floor.

Numbers
- Interior: 14 meshes, 13.4k tris, 8 lights (warm), lazy, no interior shadows.
- Textures: 5 own, all ≤1024 px: cream 512², carpet 512², sign atlas 1024×512 (was 2048×1024), plus `granite-tile.jpg`
  1024² and `maple.jpg` 1024² (each loaded by `tex()`).
- Budget gate (`interior-budget.mjs rawls`, STRICT, 2 runs): ok, no breaches; 14 draws, 0 shadow, 13,398 tris, 8 lights,
  5 own textures (all <= 1024 px, ~16 MB); slices [sync, lamp, later, tail, warm] 3.1/0.2/3.0/1.6/3.4 and
  3.6/0.2/2.9/1.6/3.7 ms; build 119-125 ms; first-show worst frame 33-41 ms
- `tools/hifi/interior-perf.mjs rawls` (M5, other jobs on the machine), p95 shipped / no interior:
  - 400 m: 14.5 / 14.9 ms; 200 m: 12.8 / 13.0 ms; 100 m: 13.6 / 13.7 ms; 50 m: 12.9 / 15.7 ms; 20 m: 14.9 / 30.7 ms
  - inside: 75 fps, p95 16 ms, 516 calls
  - approach: 1887 frames in 28.7 s, p95 31.8 ms, 1 frame over 50 ms (86.5), 0 new shader programs

References: the plans above, and `reference/alt/rawls/interior/` (7 photos: Purdue News Service, FRP Inc. / Scholer
renderings, Krannert School pages; author unknown, needs-clearance; list in `sources.txt`).

Gaps
- The west commons (x 323.6 to 332.2 on the plan) stays outside the carve, behind the vestibule.
- The strip's ramp is modelled level.
- The plan's floors 2 to 5 continue east of x 376.6 and south of z 401.9; here they end at end walls with doors.
- Floor 5 is inferred (it repeats floor 4).
- Stairs 3S05 / 3S06 above floor 3 are not modelled, so floors 4 and 5 cannot be reached.
- The window pitch on State St is 5.75 m (rawls.js) against the plan's 6.17 m.
- The south wall above floor 1 follows the floor-1 line, not each upper floor's own.
- The 1H04.1 niche and the tiered seating in 1057 are not modelled; the classroom block is closed behind doors.
- The collision bake is stale for `rawls` (colliders changed); it needs a lander re-bake.

## Seng-Liang Wang Hall, floors 1 and 2 (`wang`)

Lib: `lib/alt-academic-eng-int-wang.js` (`wangInterior()`, `wangNotch()`), called from `wang.js` (ours). The kit frame is
wang.js's st frame: W(s, t) = s·U + t·V with U = (-0.6363, -0.7714) (NW) and V = (0.7714, -0.6363) (NE), kit origin
[0, 0], yaw atan2(Vx, Vz), so local (x, z) = (s, t); y is above grade (the loader lifts the module by its base, about 0.67).

**Plan based (7 Dec 2026).** Laid out from the Purdue FMS floor plans of WANG floors 1 and 2 (internal, in
`reference/floorplans/WANG/`, not committed; room numbers used, no occupant names). Element-by-element provenance (plan /
photo / inferred), the SVG calibration and the deviations are in `reference/hifi-v2/interiors/wang/layout-spec.md`.
The fit-out of the café, hub and huddle room still follows the CSO photos (cso-03..07).

Build: a sliced `function*` plan over three mesh-only kits (lobby, core, suite) sharing one material set (`runPlan(…, 6)`);
the three tile canvases, the sign atlas (in ~15 slices, see below) and the materials are made in `warm`; colliders, camera
boxes and navOpen come from a dry run at load. Lazy: built within 120 m, shown within 40 m or with an entrance in view
within 90 m. Anchor W(190.5, 318); entrance W(194.465, 305.6) ≈ (112.0, -344.5).

Floor 1 (floor 0.05, ceiling 4.3)
- Entrance in the tower's **west bay (bay 2)**, s 193.465 to 195.465: both glass leaves swung in. The old bay-0 door is gone.
- West vestibule s 191.03 to 197.9, t 306.6 to 309.6: walk-off floor, white soffit, inner glass wall with a swung door pair.
- Front zone behind bay 1 (s 186.47 to 191.03), glazed to the vestibule: bench, art collage.
- Through-lobby s 184.9 to 196.8, t 309.6 to 319.2: commons 1H02 glazing on the east wall and the tenant's frosted
  frontage on the west wall (neither walkable); the directory, lettering and TV on the core's south face.
- Core: stair 1S01 (s 185.4 to 188.8, t 319.5 to 325.9; 26 risers of 0.1865 m, mid landing 2.48, top 4.90, door on the
  north hall), the passage (s 189.2 to 192.5) and the two-car lift block (s 192.5 to 196.8).
- North hall 1H01 (t 326.2 to 336.4) with the two parking-lot vestibules behind closed glass doors, and the restroom stub
  (s 179 to 184.9, t 327 to 329.4; ceiling 3.0).

Floor 2 (floor 4.9, ceiling 7.6)
- Conference 2501 (s 183.5 to 193.4, t 305.4 to 315.5) behind the tower curtain wall: white spandrel to 5.0, daylight
  above, double door onto the lift lobby.
- Lift lobby / 2H03 (s 189.2 to 193.4, t 315.5 to 319.2) and the floor-2 passage.
- Lounge 2H02 as the café (s 172.5 to 189.2, t 315.5 to 319.2): red box soffit, orange end wall, glass-tile backsplash,
  granite bar with stools, lime armchairs and a low table against the south wall. Storage 2409 (closed).
- Spatial Computing Hub 2500.7 (s 193.4 to 204.5, t 313.8 to 319.2, the slot included): benching, maker bench, office
  fronts with closed frosted doors.
- Conference 2503 as the huddle room (s 193.8 to 197.7, t 307.6 to 313.8), entered from the hub.
- North corridor 2H03 (t 326.2 to 329.6): the navy wall with the word panels, circle relief, the oak PROFESSIONAL
  EDUCATION plaque and mission text; Multi-Function Room A 2599 (closed), exit doors at both ends.
- 8 point lights; interior meshes neither cast nor receive shadows. The `day` panels behind the window atlas follow the
  time of day (`interior.tod()`, from wang.js `update()`).

Deviations (layout-spec): the exterior `TWR` is ~4.5 m wider than the plan's tower (kept; the strip s 178 to 183.4 is solid
on floor 1 and east of 2501 on floor 2); the hub is trimmed to t 319.2; the café's north wall sits on the core line; 2503 is
entered from the hub (door side inferred); restroom door assignment, lift count and all furniture are inferred.

Exterior changes (`wang.js`, header)
- The keyhole of `wangNotch()` (18 points, s 172.5 to 204.5, t 305.2 to 336.4) is cut into SOLID through its full height
  (solid 0, `CUT`; bbox unchanged, `STW` stays at index 1). Every part of it that is not walkable is filled by an interior
  collider; a roof cap (8.2 to 18.3 m) closes it above floor 2.
- The bay-1 and bay-2 storefront and the bay-2 door are in the `wang-veil` group (hidden while the interior is shown);
  bay 0 is ordinary glass again; the bay-2 middle mullion is dropped (the open door).

Collision: world rect of the keyhole x 110.6 to 141.8, z -365.9 to -333.8 (old layout: inside the x 64..192, z -448..-256
audit square). The `modules.wang` collision fixes and the bake predate this layout: re-audited and re-baked in the
lander's combined bake (until then the stale fixes block the new door lane on the baked world).

Capsule walk (`moveCapsule` on the module colliders, radius 0.32, height 1.8, fixes off): Northwestern Ave → bay-2 door →
vestibule → lobby → front zone → passage → north hall → restrooms → stair (flight A, mid 2.48, flight B, top 4.90) →
corridor 2H03 → lift lobby → 2501 → hub → 2503 → café → back down and out: all reached (WALK OK).

Numbers
- Interior: 32 meshes in three groups, 10.7k tris, 8 lights, 152 solids, 91 camera boxes, lazy.
- `tools/hifi/interior-perf.mjs wang` (quiet machine, before the atlas split): 400 / 200 / 100 / 50 / 20 m p95 12.4 / 12.9
  / 12.2 / 13.7 / 11.8 ms against 12.3 / 12.1 / 13.2 / 12.5 / 12.6 with no interior; inside 98 fps, p95 11.9; approach
  2254 frames in 25.4 s, worst 30.7 ms, 0 over 50 ms, 0 new programs.
- First-show hitch under load (verifier saw one 420 ms frame on a busy machine). Traced with a per-frame tracer (approach
  300 m → bay-2 door → 10 m inside at 12 m/s, CDP CPU throttle 6×, 1280 × 720): the worst frame was 213 ms with
  `&interiors=0` against 228 ms with the interior (242 ms after the fix), i.e. the same noise. The worst frames carry no
  interior work: they are GC (~30 MB every ~10 frames) and ordinary render cost, and they also appear in the baseline.
  Interior-specific costs found: (1) the sign atlas was painted in one warm call, 55.5 ms in one frame at 6× (32 ms at 4×);
  it is now a generator painted over 16 warm slices, the largest warm slice is 11.7 ms. (2) A 2048 × 2048 ImageBitmap
  upload (57 ms at 6×) in the loader's `uploadTextures` in the frame after `build()` starts: not a Wang interior texture
  (the interior's largest was then the 2048 × 1024 sign canvas, then `maple.jpg` 1024²), so it belongs to another module or the
  exterior; left for the perf gate. (3) `compileAsync`'s synchronous part, 28 ms (loader). `build()` itself is 10.7 ms sync,
  longest slice 7.9 ms; the show frame has no hitch (61 ms against a 66 ms p50 at 6×).
- Atlas at half scale (perf #88, V-INT-023): the sign canvas is now 1024 × 512 (laid out in 2048 × 1024 units and
  painted through `g.scale(0.5)`; UVs are fractions, so nothing else moved). This saves 6 MB of GPU memory and halves
  the upload. Re-measured on 2-slot load:
  - `interior-perf.mjs wang`: 400 / 200 / 100 / 50 / 20 m p95 11.8 / 12.5 / 11.6 / 11.5 / 12.0 ms against 11.8 / 13.2 /
    11.8 / 11.8 / 11.5 ms with no interior; inside 92.6 fps, p95 13.1; approach 2372 frames, 0 new programs.
  - Hitch tracer (4×): the largest warm slice is 4.4 ms; `build()` is 8.6 ms sync.
  - `interior-budget.mjs wang` STRICT: ok. 32 draws, 0 shadow, 10.7k tris, 8 lights, textures 5 own / 7 total, own ~10 MB,
    slice 5.2 ms, build 91 ms, no breaches.
  - The approach had 1 frame over 50 ms, at 132.5 ms. The tracer's worst frames (70–109 ms) carry no interior work,
    which matches the GC/render load seen before. Signs stay legible in the hall and lobby shots.

References: `reference/alt/wang/cso-03..07.jpg` (CSO Architects, needs-clearance; `sources.txt`); the FMS plans (internal).

Textures: wood reuses `maple.jpg`; porcelain, carpet tile, acoustic tile and the sign atlas (letters, word panels, plaque,
mission text, screens, pegboard, whiteboard, exit, room and restroom plates, tenant lettering, wayfinding) are canvas
generated. The atlas (1024 × 512, laid out at 2048 × 1024 and painted at half scale) is painted by a generator over 16
warm slices (`signStep`); the largest warm slice is ~4.4 ms at 4× throttle.

Gaps
- Floors 3 and 4 are not modelled; the offices, commons, tenant, 2599 and the kitchenette are closed or solid.
- The exterior tower width (above).

Shots: `docs/alt/shots/academic-eng/int-wang-*.jpg` (ext, ext-night, vest, lobby, lobby-night, front, hall, stair, c2,
r2501, hub, r2503, cafe).
