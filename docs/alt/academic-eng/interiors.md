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
- Cafe 1114 (plan): quarter-round wall, centre (-249.75, -19.0), r 5.6, glazed on its N three segments, E wall at
  x -244.15 with the door from the entry. Counter along x -249.6, cooler, menu boards, two tables.
- Lobby 1H01 under 2H01 (plan): the 1122/1124 restroom block (x -242.4..-233.6, z -38.3..-25.9) is a closed solid with
  the curved maple SW corner (centre (-236.7, -31.27), r 5.67) and closed doors (1118, 1120, two on the W face). The W wall
  has bulletin boards, maple doors and the 1123 office glass.
- Stair (plan): a U. Run 1 (x -247.15..-245.45) climbs N from z -34.7 to the half-round landing (centre (-245.1, -38.9),
  R 2.2, y 2.05 on a steel column); run 2 (x -244.75..-243.05) climbs S back to z -34.7 at the 2nd floor (4.1). Ten
  0.205 m steps per run, open treads, maple stringers, glass guard round the landing.
- CS Commons (plan): double height (ceiling 8.35) N of the stair, between the W gallery and the curtain wall. Brushed
  stainless columns at x -247.6 (z -34.5, -42.8, -52.0) carry the gallery edge. The dropped S-curve soffit (7.85) with the
  blue backlit cove runs N of z = -45.6 + 2.6 sin(2pi(x + 247.3)/13.5). Pebble carpet set in terrazzo, four blue lounge
  groups, round cafe tables along the curtain wall, meeting room 1142's doors (closed) in the N wall.
- 2nd floor (plan): lobby 2H01 over the 1H01 lobby (x -251.0..-242.4, z -34.7..-25.6, ceiling 7.1, maple fascia along the
  void), with doors to 2121, the 2116 suite, 2122 and 2123 (closed). The W gallery (x -251.0..-247.3) runs N to the
  commons N wall in front of the 2133 lab glass (x -250.45), with the glass guard and wood rail at x -247.33.
- Ways through: storefront -> entry -> cafe door; entry -> lobby -> run 1 -> landing -> run 2 -> 2H01 -> gallery; lobby ->
  W aisle under 2H01 and the gallery -> commons -> curtain wall.
- Lights (8): entry, cafe, lobby, stair void, commons S, two under the dropped soffit, 2H01. 9 interiorBoxes, 3 navDiscs.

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

Spaces
- Curved U-concourse behind the recessed ground storefront. Two glass door banks (SW and SE) open into lobbies, with
  navOpen through every leaf. Round columns sit on the colonnade's pier lines. Offices 121/125/129 are between the door
  banks, and two side corridors run north along the hall to its lower front doors (dark wood pairs).
- Lecture Hall 224: stage, lectern and demo bench at the north wall, chalkboards and a screen. 474 blue seats behind
  long walnut desks, from kit `seatRows` (14 tiered rows in the centre block and 8 in each side block). Split-face tan
  CMU walls carry the galaxy, Earth and Shuttle panels. There is a proscenium soffit and a coffered ceiling with
  downlights.
- Two stairs at the corridor ends (steps 0.2 m, one collider each) climb to the 2nd-floor lobby behind the curved
  bronze curtain wall. That lobby opens into the top rear doors of the hall.

Exterior changes (`cl50.js`)
- The curtain parallax glass, door panes, mullions and push bands moved into a `cl50-veil` group. It hides while the
  interior is shown (`update()`), so the real interior is seen through the clear door banks.
- The old full prism was replaced by 10 piers, a curtain band, the colonnade roof (noNav), the two wing prisms,
  door-bank step colliders and the interior's own walls, tiers and slabs. Collision changed, so the bake is stale for
  `cl50`.
- The ground floor sits at 0.34 because memorial-mall's 0.15 m pad lifts the terrain 0.28 m over cl50's module base in
  the west half. Grass and terrain showed through the floor at 0.12. The plaza paving was raised by 0.15 to match
  (`plzY` 0.34 west, 0.19 east).

Polish pass (coordinator review, December 5)
- Hall 224: a continuous walnut tablet desk per row (0.05 m slab plus a front lip, merged into the one `desk` mesh with
  the kit's modesty panels) and darker navy seats.
- The galaxy, Earth and Shuttle panels hang high on the front of the E wall (the photo's left wall), slightly emissive so
  they read. A bigger lectern with monitor and mic, and a screen with a PHYS 17200 slide, stand at the front. The
  lectern collider grew to match it (`cl50` colliders changed).
- Floors are a smooth tan sealed-concrete canvas (hall) and a light taupe version (concourse, upper lobby). Terrazzo and
  carpet are gone from cl50.
- Rows of recessed cans: a 1.6 m grid in the coffer and round it, and a 1.8 m grid in the concourse and upper lobby.
- Concourse: WALC brick (reused files) on the storefront, office front and corridor walls; a title plaque, hanging
  double-sided wayfinding signs (STAIRS / HALL 224), office and hall plaques (canvas atlas); warm 3000 K lights, warm
  floor pools and a warmer ceiling.
- Interior meshes cast no sun shadows.

Numbers (`tools/hifi/interior-perf.mjs cl50`, after the polish)
- Interior: 22 meshes, 25.9k tris, 8 lights, lazy.
- Inside the hall: 1112 calls, 2.83M tris (whole scene), 74 fps.
- Approach walk: worst frame 65 ms, 1 frame over 50 ms, 0 new shader programs (was 87.6 ms and 2 frames).
- The remaining hitch is not the interior. It always fires at about (-83.9, 142), 41 m from the hall, with interiors on or
  off (`?interiors=0`). At that frame the interior's built and shown state and the program count do not change, so it
  is not cl50. Correction (world team profile, 6 Dec): I first put it down to the Stanley Coulter tree LOD, because a
  teleport there toggles `stanley-coulter/campus_trees`. The real cause was `roads.js` areaFill tile builds for a large
  plaza polygon. That is fixed on map-refine (the 47 ms frame is now about 31 ms).
- Calls, shipped against `?interiors=0`: 20 m 1072/877, 50 m 1123/934, 100 m 1105/954, 200 m equal, 400 m 1196/1285.
  The 100 m difference is not cl50: its interior is hidden there (checked in the page). `?interiors=0` changes what
  other modules draw, so treat that baseline as noisy.
- Far-pack: the 18 interior meshes are never in a pack (the only pack is `cl50-far`). At 110 m and 125 m the interior is
  hidden and the veil is back.

References
- `reference/hifi-v2/interiors/cl50/lobby-notes.md`, `plan-cl50-exits.png`.
- `reference/hifi-v2/interiors/cl50/local-cl50-lecture-hall-224.jpg` (the photo matched in `int-cl50-photo.jpg`).

Textures: walnut is reused from Lawson and brick-hifi / brick-n from WALC, so there are no new files. The split-face
CMU, sealed-concrete floor, sign atlas, slide and space panels are canvas generated.

Gaps
- The space panels are painted in code and are not copies of the real artwork.
- The real hall's front area has loose tables. Ours has fixed rows down to the stage step.
- The offices are closed doors with nothing behind them, and the basement is not modelled.
- Plaza grass masking still depends on memorial-mall's pad height near the curb.

Shots: `docs/alt/shots/academic-eng/int-cl50-*.jpg` (photo pair, hall from the rear, stage view, SW lobby, concourse,
wayfinding sign, upper lobby, entry day, entry night).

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
(origin (80.8, -246.5), local a along the SW facade normal, b along the facade), so local (a, b) maps to world
x = 80.8 + a·sin 50.6° + b·cos 50.6°, z = -246.5 - a·cos 50.6° + b·sin 50.6°. Anchor local (9, 37.75) = world
(111.7, -223.0).

Inferred plan and heights (no wide photo or floor plan exists; all inferred from the facade and the three ECE photos)
- The atrium fills the 7-bay entrance zone behind the SW arch: a 0.45 to 18, b 29.75 to 45.75 (17.5 × 16 m).
- Floor 0.6 above the module base (the stoop landing level). Galleries at 5.8 (L2) and 10.4 (L3), 0.35 slabs,
  3 m deep, on the NW, SE and NE sides; the SW side is open to the arch and the stair windows. Black ceiling at 14.9,
  roof at 20.6 (unchanged exterior).
- Stair: 26 risers of 0.2 m from (7.2, 33.75) running +a along the NW gallery edge up to L2 at a 15, granite treads,
  limestone cheeks.
- Two limestone columns carry the NE gallery corners at a 15.3, b 32.45 and 43.05.
- Rooms behind glass storefronts on the ground floor: ECE advising (NW, carpet, maple back wall), a café (NE, lit maple
  wall, counter, display case) and the Bill and Shirley Rice Design Studio (SE, charcoal walls, magenta band with the
  name, 15 white tables, blue-seat chairs). Gallery levels have office doors and the elevator at the SE end of the NE wall.

What is modelled
- Hero: the triple interlocking white LED-ring pendant hung on cables from the black ceiling, with a downlight grid.
- The name wall under the NE gallery: blue-grey paint, bronze "Max W. Brown Atrium" letters (canvas, with a soft shadow
  quad), limestone wainscot and cap.
- The SW wall is a plaster Shape with real holes for the arch, the 5 entrance doors (kit double glass doors that swing in,
  navOpen through each), the two tall stair windows and the w3 windows, with reveals and clear glass.
- Gallery parapets in limestone with steel rails and soffit LED strips; atrium tables and chairs; light pools.
- Floor: polished granite tile.

Exterior changes (`msee.js`)
- The entrance glass, frames and door metal moved into an `msee-veil` group that hides while the interior is shown.
- Colliders changed: the solid ring around the atrium is split into three rects (NW, SE, NE) so the atrium is open,
  the SW stoop gets a landing, 3 steps, 2 balustrades and 2 pedestals, and the interior adds its own solids (walls,
  stair chunks, cheeks, parapets, columns, room furniture). The two new ring rects are appended after the site and
  skywalk solids so the existing `collision-fixes.json` msee references (solids 37 to 48) keep their indices. The bake
  is stale for `msee`.
- Capsule walk (`moveCapsule`, msee.js colliders, flat ground): all five entrance doors lead in onto the 0.6 floor,
  the stair climbs to L2 (5.8) and back, and the gallery parapet, studio glass and name wall block.

Numbers (`tools/hifi/interior-perf.mjs msee`)
- Interior: 27 meshes, 11.1k tris, 8 lights, lazy, no interior mesh casts shadows.
- Approach walk: worst frame 46.7 ms, 0 frames over 50 ms, 0 new shader programs. Inside: 650 calls (whole scene).
- Far-pack: interior meshes are never packed (only `msee_far:pack`). At about 130 m out it is hidden and the veil is
  back. Within the 90 m `see` range, looking at the entrance, it stays shown by design.

References: `reference/alt/msee/interior/` (three Purdue ECE 2019 news photos, needs-clearance; facts in `sources.txt`).

Textures: `granite-tile.jpg` (new, Poly Haven CC0). Limestone reuses `hotspots/union/limestone-buff.jpg`; wood reuses
`maple.jpg`. The name letters and the studio band are canvas generated.

Gaps
- The atrium volume, gallery depth and stair position are inferred.
- Rooms are shallow set dressing (advising 3 m, café 3.5 m, studio 6 m deep); gallery office doors are decorative.
- Upper floors beyond the galleries are not modelled.

Shots: `docs/alt/shots/academic-eng/int-msee-*.jpg` (name-wall photo pair, ring photo pair, studio photo pair, wide,
stair, L2 gallery, entry day, entry night).

## Krannert Building, Krannert Drawing Room (`krannert`)

Lib: `lib/alt-academic-eng-int-krannert.js` (`krannertInterior()`), called from `krannert.js`. World coordinates, no
module frame. Note: `krannert.js` is an academic-core hero module (cross-team ownership); the edits there are limited to
the north-facade veil buckets, the slab solid split and the build hook-up described below.

Inferred plan and heights (no published floor plan exists; inferred from the six OfficeWorks photos and the north facade
openings in `krannert.js`)
- Ground floor behind the north facade, floor at 0.02 (FL), ceiling 3.7 (CE), ceiling board / plenum top 3.95 (CB).
  Window wall at z 383.4, glass 383.55, door line 383.65, inner wall face 383.75.
- West lounge: x 245.2 to 257.5, z 383.75 to 397.0, carpet with a blue runner. A blue wall stub at x 257.4 to 257.6,
  z 383.75 to 388 and a circle-lattice screen at z 388.35 to 390.25; the lounge is entered south of 390.25.
- Lobby: x 257.5 to 269.5, terrazzo, behind the main door (centre x 265.9, clear opening 2.0 × 2.4 m).
- Stair hall: a double-height void x 259.6 to 266.6, z 389.8 (north edge an arc z = 389.8 + 0.1247(x − 263.4)²) to
  398.6, ceiling 8.9. White helical stair centred (262.6, 393.8), radii 1.0 to 2.3, 26 risers of 0.207 m from θ 90° to
  360°, up to a landing at 5.4 (L2, 0.35 slab): landing x 262.6 to 266.6, z 393.8 to 396.6, and a strip x 259.6 to
  266.6, z 396.6 to 398.6 with two L2 doors at z 397.6 (decorative). Glass guards on the open edges.
  Lift core x 266.6 to 269.5, z 389.8 to 396.6. Teal currency-symbol mural on the double-height wall.
- East wing: x 269.7 to 297.5, z 383.75 to 398.6, carpet with a blue runner, maple-slat coffers. Team block x 273 to
  288.5: four rooms of 3.875 m, fronts at z 394.45 / 394.7 with trapezoid glass openings and booth alcoves to z 396.1
  under a blue LED fascia (alcove seats reachable; rooms not enterable). A free-standing maple-slat wedge pod
  x 290.4 to 293.0 (both ends lean out, 3.1 m tall) with a quartz bar and 5 teal stools on its east face, after photo
  4383. Service block x 288.5 to 293.0 south of the pod. Café tables, a credenza and a Purdue screen at the east end.

What is modelled
- Hero: the white spiral stair in the double-height void with the teal mural behind it, seen through the lattice screen.
- The lounge set (curved blue sectional, starburst tub chairs, high-back booths with lime cushions, a high-back chair,
  club chairs), window counters with stools, east-wing club chairs, sectional, booths, pod and bar, posters.
- Floor finishes: canvas terrazzo (cream with fine chips) in the lobby, canvas carpet with a blue runner elsewhere,
  acoustic tile ceiling.

Exterior changes (`krannert.js`)
- The north facade ground-floor windows 247.9 to 290.8, both grilles, the door glass and frame and the narrow window moved
  into a `krannert-veil` group that hides while the interior is shown.
- Colliders changed: the footprint slab solid is split. Solid index 0 is now the west strip rect(XW, ZN, 245.2, ZL), and
  13 slab pieces are appended after the walk-tree trunks (south and west parts, the tower, the north walls either side
  of the door, a noNav lintel, the lift core, and noNav over-ceiling solids at 3.95 up, 8.9 up over the void). The
  interior appends its own colliders (97 solids, 79 boxes after the polish, which added booth and club-chair boxes; 82 after the density pass: the display case and the tub pair).
  There are no krannert entries in `collision-fixes.json`. No `krannert.js` collider change since the first pass.
  The bake is stale for `krannert`.
- Capsule walk (`moveCapsule`, krannert.js colliders): canopy → door → lobby → lounge (and the deep lounge) → window
  counter blocks; lobby → east wing → pod/bar aisle; door side leaves block; stair foot → helix to 5.4 → landing →
  strip; the guards and the window glass block.

Polish pass (after photos 4351 / 4374)
- Upholstery: the curved sectional, the club chairs and the lounge seats use a printed fabric canvas (grey diamond,
  dot and fleck print on a 0.5 m tile, tinted blue / teal by vertex colour).
- Carpet: light grey (#a7acb4) field with small dark curling swirls and speckle, with the blue runner kept.
- Ceiling: a suspended maple-slat cloud over the lounge (x 248.0 to 255.6, z 391.4 to 395.6, at 3.42) with a black
  backer and fascia, linear LED lines and cables; three maple-slat coffers in the east wing; the linear pendants now
  run parallel to the windows (z 385.9, at 3.2), one per window bay, with a light strip.
- Density: tall blue-backed booths in the lounge and two in the east wing, round side tables, more tub and club
  chairs, a wood table with tubs; window counters with blue stools as before.
- Stair room: the void's west and south upper walls are maple with black reveals every 1.2 m; a donor wall on the
  south wall (maple backer, navy panel "THE KRANNERT DRAWING ROOM" with name rows, gold rails).
- Light: all eight lights warm (0xffe2c0) and lifted; tile and terrazzo emissives warmed.

Density pass (coordinator note after photo pair 4374)
- Team rooms: the glass openings are taller and wider (about 1.9 x 2.65 m), each with a white door mullion and head rail,
  a pair of steel pulls and a frosted manifestation band at 1.08 to 1.38 m, so the fronts read as glass at a grazing
  angle instead of a grey wall. The rooms behind are bright (a `vcE` bucket: vertex colour with a stronger emissive, the
  same shader program as `vc`), the alcoves have room-side faces, and the chairs are blue / teal.
- The closed service block (x 288.5 to 293.0) is now a fifth glass meeting room with a maple table, six orange chairs
  and a screen. On its east face, towards the cafe, there is a lit display case (maple plinth, glass box, two shelves,
  gold awards and books) under a Drawing Room poster.
- Foreground: a tub-chair pair and a side table on the runner edge in front of the east sectional (photo 4374).
- Upholstery print: a heathered weave of long horizontal light and dark dashes with channel seams every 0.125 m, over
  smaller diamonds, so the sectionals and club chairs still read as patterned fabric at 10 m or more.
- The team-room light moved to (283, 2.7, 396.6), distance 12, to cover all five rooms. There are still 8 lights.

Third polish (coordinator notes after the density pass)
- Alcove blotch: the booth alcoves (walls and ceiling) moved from `vc` to the brighter `vcE` bucket (same program). The
  dark patch was the screen-space AO in a small deep box on a mid green; that AO fades on bright pixels, so the green
  and blue alcoves now read evenly lit. No new light (still 8).
- Booth backs: no longer one 1.45 m slab. The body stops at 1.36, with two top rolls split at mid (stepped for a rounded
  read), vertical channel seams at the quarters and a horizontal seam just above the lime cushion, on both faces, all
  as thin proud strips in a darker blue on the existing `fab` bucket.
- Rooms read occupied from the corridor: each team room has a wall display (black bezel, glowing team-project screen,
  y 1.30 to 2.05) on the alcove's room-side face, just inside the glass, and a white drum pendant with a lit underside on
  a cable over the table. The fifth room has a display on its east wall and two pendants. The displays sit above the
  frosted band, so they show through the clear upper glass at a grazing angle.
- Draws unchanged (all on existing buckets); colliders unchanged.

Numbers
- Interior: 22 meshes, 14.7k tris (density pass), 8 lights (K.light), lazy, no interior mesh casts shadows.
- Near module: 19 module draws plus the 22 interior meshes, about 50k tris (4 of the module draws are the veil meshes);
  far: 3 draws.
- Approach walk (`tools/hifi/interior-perf.mjs krannert`, after the density pass, uncapped): 1990 frames, mean 13.1 ms
  (76 fps), p95 14.9 ms, worst 30.7 ms, 0 frames over 50 ms, 0 new shader programs. Inside: 686 calls (whole scene), mean
  12.2 ms (82 fps), p95 13.8 ms.
- Capsule walk after the density pass, fixes ON and OFF identical (0 krannert fixes, 0 stale): every route passes, door
  lanes x 265.2 / 265.9 / 266.6 reach the lobby, and the new display case, the tub pair and the room-5 glass block.
- Far-pack: interior meshes are never packed. At (410, 372) the interior is hidden and the veil is back.

References: `reference/alt/krannert/interior/` (six OfficeWorks project photos, needs-clearance; list in
`sources.txt`).

Textures: maple reuses `maple.jpg`; terrazzo, swirl carpet, runner, tile, mural, fabrics, print upholstery, donor wall,
lattice and signs are canvas generated.

Gaps
- The stair position, void size and L2 are inferred; L2 is a landing stub only.
- Team rooms (now five, including the former service block) are not enterable; the pod was moved to match photo 4383.
- The lounge depth (to z 397) is inferred.

Not interior: the hitch near Stanley Coulter (see the CL50 section) came from `roads.js` areaFill tile builds, not from
the trees and not from any interior here. It is fixed on map-refine.

Shots: `docs/alt/shots/academic-eng/int-krannert-*.jpg` (photo pairs 4351, 4374, 4383, 4400; stair, landing, entry day,
entry night, wide, far; density pass: rooms, case; third polish: rooms re-shot, plus booths and pod).

## ME Gatewood Wing, Dr. Milton B. Hollander Atrium (`me`)

Lib: `lib/alt-academic-eng-int-me.js` (`meInterior()`, `meNotch()`), called from `me.js`. The kit frame is the me module's
st frame from `alt-academic-eng-phys-kit.js` (origin (0, 0), yaw atan2(V0, U0), U = (-0.6363, -0.7714),
V = (0.7714, -0.6363)), so local (x, z) = (s, t) and world = s·U + t·V. Anchor local (8, 139.7) = world (102.7, -95.1);
the SE entrance (the MID block's middle door) is at world (110.9, -81.7). Note: `me.js` belongs to an inactive owner
team; the edits there are minimal and each one is commented at the top of the file.

Inferred plan and heights (no floor plan exists; inferred from the MID block facade in `me.js` and the six reference
photos)
- The atrium sits behind the SE door of the MID block: hall s -6.62 to 23.5, t 129.8 to 149.6. Floor 0.02 (FL),
  ground ceiling 4.1 (CE), L2 floor 4.6 (0.35 slab), upper ceiling 8.1 (CE2).
- Two-storey void s 10 to 21, t 135 to 146 with frosted glass guards and a wood rail on all four sides. The galleries
  (near at s 7.5 to 10, far at s 21 to 23.5, left at t 129.8 to 135, right at t 146 to 149.6) carry carpet, club
  chairs, office doors and the elevators.
- Stair: straight along the void's left edge, x 10.1 at t 135.8, 1.6 m wide, 26 risers of 0.176, tread 0.29, ending at
  s 17.64; landing to s 21 between t 135 and 136.6. Glass guards both sides with a wood rail.
- Clock balcony: s 17 to 21, t 142.5 to 146, white soffit at 3.85, projecting into the void from the far gallery. Dial
  centre (17.6, 6.8, 144.25), radius 1.07 (was 0.95 before the polish), facing the door; arch tops at 8.05.
- Skylight shaft over the void: s 11 to 17, t 136 to 146, from 8.1 to 12.6 with white walls and L3 interior windows;
  a glazed gable on top (eave 13.6, ridge 16), which is where `me.js` drew its opaque roof gable.
- Brown round columns on a 4 m rhythm around the void; rooms under the far gallery (the 3D printing lab storefront,
  offices), the capstone lab glass in the t 129.8 wall, and the toy museum cases on the t 149.6 wall.

What is modelled
- Hero: the 1895 Heavilon Hall clock. A Roman dial ring with a clear centre and an aluminium bar (alpha canvas), hands at
  about 11:58, two brown tube arches over it, the green cast-iron movement on curved legs on a wood plinth, and the
  pendulum rod dropping through the balcony to a glass case hung under the soffit. A bronze "Heavilon Hall Clock 1895"
  plaque on the balcony front.
- Terrazzo ground floor (canvas, 2 m tile), cream two-tier wall panels with reveals, oak doors with brass plaques,
  acoustic tile ceilings with downlights, "Dr. Milton B. Hollander Atrium" lettering on the near gallery fascia.
- Toy cases (cherry, glass shelves, lit canvas of toys), a blue-draped table, easels with posters, booths, bins.
- Lab glass with a lit workshop canvas behind, the 3D printing storefront, office glass on the near gallery.
- 8 point lights (warm), no shadows.

Polish pass (after the first review)
- Terrazzo: warm cream base (#ede6d8) with a fine warm speckle (16k chips, 0.7 to 2.3 px), roughness 0.16, and the env
  reflection desaturated with `greyEnv()` (same approach as `krach.js`) so the sky does not tint it blue.
- Stair: the side cheeks take the cream panel tone, with a dark painted-steel stringer plate (0.35 m deep, 3 cm over the
  nosings) on both sides and a 4 cm aluminium edge band along its top, so it reads as a stair, not a wedge.
- Lobby: two maple benches on steel frames (s -2.6, t 145.9 and 133.5), two high tables (s 4.6, t 143.5 and 136.5) and
  a poster easel by the centre columns (6.4, 134.7). All merge into the existing material meshes (no new draws) and each
  has an interior-only collider; the me-walk lanes stay clear.
- Clock dial 12% larger (radius 1.07, centre 6.8).

Exterior changes (`me.js`)
- A `me-veil` group hides while the interior is shown: the SE door and its ground-floor glass and transom on MID face 5
  (new `gv` option in `gwFace`), the skylight gable and its ribs, and a roof patch over the shaft.
- The MID flat roof now has a hole over the shaft (s 11 to 17, t 136 to 146), patched by the veil.
- Colliders changed: the MID wall solid (index 4) is replaced by `MIDCUT`, the same outline with a keyhole notch
  (`meNotch()`) cut in from the SE door into the hall. Index 4 and the bbox are kept, so the 9 `me` adds in
  `collision-fixes.json` are unaffected (none of them is in the hall). The interior's own solids (walls, stair chunks,
  guards, columns, cases, clock table, gable) are appended after the existing ones. The bake is stale for `me`.
- Capsule walk (`moveCapsule`, me.js colliders, fixes ON and OFF): all 3 door lanes reach the lobby; the void floor and
  the far doors block; the stair climbs to 4.60 and back to 0.02; the far, right, near and left galleries, the landing
  and the clock balcony are reachable, and the guards block at the void; toy cases, booth, lab glass and the clock table
  block; walking back out works; outside window pushes stop at s ≈ -7.4; the roof holds at 13 and the gable at 16.

Numbers
- Interior: 18 meshes, 8.6k tris, 8 lights, 149 solids, 47 interiorBoxes, 7 navOpen, lazy, no interior mesh casts
  shadows.
- Near module: 36 draws (5 are the veil), 32k tris; far: 9 draws.
- Inside: 700 to 1070 calls (whole scene), 60 fps in the shot runs.
- Approach walk (`tools/hifi/interior-perf.mjs me`): worst frame 35.3 ms, 0 frames over 50 ms, 0 new shader programs.
  Static samples at 400 / 200 / 100 / 20 m and inside: p95 15.5 to 16.5 ms, the same as with no interior; one 52.9 ms
  frame in the 50 m sample (the lazy build), none on the walk.
- After the polish (map-refine 215edcc0 merged, uncapped): approach 1906 frames, 74.9 fps (mean 13.4 ms), p95 15.6 ms,
  worst 47.2 ms, 0 frames over 50 ms, 0 new programs. Static p95 14.9 to 15.6 ms at 200 / 100 / 50 / 20 m and inside,
  matching the no-interior runs. The 400 m sample (the first after load, interior hidden) had one 177 ms frame, which
  is load-time streaming, not the interior.
- Within the 90 m `see` range, looking at the entrance, the interior stays shown by design (like MSEE).

References: `reference/alt/me/interior/` (five Purdue ME tour photos, needs-clearance; the A Hazy toys photo, CC BY-SA
4.0; list in `sources.txt`).

Textures: wood reuses `maple.jpg`; terrazzo, panels, tile, carpet, dial, toy cases, lab backdrop and signs are canvas
generated.

Gaps
- The atrium plan, void size, stair position and shaft are inferred.
- The rooms are shallow set dressing; gallery office doors are decorative; L3 is not modelled (shaft windows only).
- The clock movement is simplified (table, wheels and drive rod, no gear train).

Shots: `docs/alt/shots/academic-eng/int-me-*.jpg` (photo pairs: atrium, clock, commons, toys; lobby, stair, L2
gallery, shaft, entry day).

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

Gaps
- The plan is inferred; the upper floors, offices and the locker / slat-ceiling study area (v13) are not modelled.
- The wingbacks are plain navy, not plaid; the carpet patchwork of v18 is not on the gallery.

Shots: `docs/alt/shots/academic-eng/int-dsai-*.jpg` (entry, door, lobby, seal, sealdoor, name, commons, stair,
stairside, gallery, net, netS, far).

## Max W & Maileen Brown Family Hall, first floor (`bhee`)

Lib: `lib/alt-academic-eng-int-bhee.js` (`bheeInterior()`, `bheeNotch()`), called from `bhee.js` (ours). The kit frame is
bhee's (a, b) frame: origin O (130, -168.3), U = (cos 50.6°, sin 50.6°), V = (sin 50.6°, -cos 50.6°), world = O + a·V +
b·U, yaw π/2 - 50.6°, so local (x, z) = (a, b). bhee is not terrain aware: y 0 is grade. The centre door of the NE front
(a 57, b 34.7) is at world (196.1, -177.7). The build is a sliced `function*` plan (yields between rooms, `runPlan(…, 6)`),
the six canvases and the materials are painted in `warm`; colliders come from a dry run of the same plan at load. Lazy:
meshes are built the first time the camera comes near (show 40 m).

Inferred plan and heights (no floor plan found; inferred from bhee.js's bays and the 14 MSKTD photos)
- Bays: `edg(k) = 69.4 - (2.6 + 64.2/19·k)`. The entrance hall is bays 8 to 10 (b 29.63 to 39.77), the lounge bays 4 to 7
  (b 39.77 to 53.28), the HKN hub bays 11 to 14 (b 16.12 to 29.63); the inner face of the front wall is a 56.4.
- Vestibule at 0.45 (three entrance steps outside), a 53.4 to 56.4: buff terrazzo with a dark border and a walk-off mat,
  the plaque and the building directory on the cheek fronts.
- Feature stair (8): 16 grey terrazzo risers with steel nosings, b 32.2 to 37.2, from a 53.4 up to the landing (a 45.6 to
  48.9) at the first floor, 3.05. Solid cheeks either side carry terrazzo galleries, white half-wall balustrades (1.05) with
  brass rails, a 9.5 m coffered ceiling with three drum pendants, the school's name on the downstand over the landing.
- Corridor a 41.6 to 45.6, b 14 to 56, grey wood-look LVT, acoustic tile ceiling at 6.05 with linear LEDs; the EMMETT KILGORE
  UNDERGRADUATE WING letters and the meter display (6) by the stair.
- Undergraduate teaming lounge (8, 7, 9), the hero: blue walls, open black deck, the folded gold cloud panels, LVT meeting
  charcoal carpet on a curve, the tan leather U sectional under the windows, blue tube-frame armchairs round white tables,
  two oak high-tops with woven stools.
- HKN hub (11, Header12): glass front on the corridor with aluminium framing and the open red-wood door (b 28.3 to 29.3),
  the frieze of chapter plaques, gold pennants, white counters on black posts with white stools along the glass and the
  end wall, the LOUNGE OPEN table with its sticker and a chess board, a sofa, round tables by the windows, the TV.
- Collaboration platform (8, 3) at 3.53, a 33 to 41.6, b 42.5 to 54, up two terrazzo steps from the corridor between white
  half-walls with steel rails: green wall with whiteboard and TV, white exposed deck and ducts, black cans, round oak
  tables with blue shell chairs, a high table, a planter.
- An instructional lab (4, 5) behind the corridor glass (a 32 to 41.6, b 16.5 to 29.4), not walkable: benches, monitors.

What is modelled
- The front wall from inside: the three doorways (the centre door's leaves swung in against its jambs, the side doors
  closed with inside faces and push bars), the entrance-bay windows (6.4 to 9.1) and the row-1 windows of the lounge and
  HKN (4.25 to 7.0) with white or blue reveals, clear glass and black 3 × 4 steel frames on the inside.
- 8 point lights (warm), light pools, no shadows; terrazzo spec kept matte (roughness 0.42, envMapIntensity 0.55).

Exterior changes (`bhee.js`, commented in its header)
- The solid footprint is now `CUT`: bhee's ring with the keyhole of `bheeNotch()` inserted at the NE front (centre door,
  hall, corridor, lounge, HKN, platform). `RING` is kept for `clear`.
- `doorway()` and `classical()` take a `veil` option: the centre door's leaves below the transom and the row-1 / entrance
  glass of bays 4 to 14 go into a `bhee-veil` group (louvres forced off there, the rng sequence kept), hidden while the
  interior is shown (`update()`), so the outside sees in through clear glass and the inside sees no exterior leaves.
- `solids` = `[CUT, ...interior solids, ...site solids]`; boxes, interiorBoxes, lights, navOpen and interior are returned.
  The interior adds solids for the three entrance steps (0.15 / 0.30 / 0.45) and the four hand rails outside. The bake
  is stale for `bhee`.

Capsule walk (`moveCapsule`, bhee.js colliders, fixes ON; the 16 `bhee` adds in `collision-fixes.json` are all elsewhere
on the site, stale 0)
- Door lanes at b 34.0, 34.7 and 35.4 climb the steps and reach the vestibule at 0.45; the stair reaches 3.05 at the
  landing; corridor, lounge, HKN (through the door) and the platform (3.53) are reachable; walking back down and out to
  the street (y 0) works; the steps climb from an oblique approach too.
- Blocks: the front wall and side doors from inside (a 56.08) and outside (57.32 on the steps or grade), the hall
  partitions (lounge side b 40.19, HKN side 29.21, vestibule 39.35), the HKN end wall and the HKN glass (stopped by the
  counter at 46.72), the lab glass (41.92), the platform half-walls (41.92), the green wall (33.32), both corridor ends
  (b 14.32, 55.68), the stair balustrade from the steps (b 32.52), the sofa and tables in the lounge. The galleries over
  the cheeks are walkable at 3.05 from the landing, with the half-wall over the vestibule holding.

Numbers
- Interior: 16 meshes, 10.2k tris, 8 lights, 128 solids (plus the 7 step and rail solids outside), 45 boxes,
  6 navOpen, lazy, no interior mesh casts shadows. Dry plan (colliders, at load) 8.6 ms in node.
- Inside: 466 to 1135 calls (whole scene), 31 to 60 fps in the shot run (machine shared with other teams).
- `tools/hifi/interior-perf.mjs bhee`, second run (busy machine: the no-interior samples sat at p95 24 to 34 ms):
  400 / 200 / 100 / 50 / 20 m p95 31.1 / 33.0 / 29.9 / 25.7 / 33.8 ms against 15.3 / 34.2 / 30.3 / 24.1 / 34.0 ms with no
  interior; inside 56 fps, p95 33.6 ms, worst 35 ms. Approach walk: 1408 frames in 25.4 s, 55 fps, p95 33.3 ms, 2 frames
  over 50 ms (worst 212.6), 0 new shader programs. The first run had 7 over 50 (worst 76) on the approach and one 310 ms
  frame in the 50 m static sample; neither repeated, and the no-interior samples had 63 and 84 ms frames in the same
  runs, so they read as machine noise, not a build hitch. Re-check on a quiet machine.

References: `reference/alt/bhee/interior/` (14 MSKTD architect photos, all rights reserved, needs-clearance; list in
`sources.txt`).

Textures: wood reuses `maple.jpg`; terrazzo, LVT, carpet tile, herringbone carpet, acoustic tile and the sign atlas (name,
wing letters, plaques, HKN plaques, directory, screens, whiteboard, sticker) are canvas generated.

Gaps
- The plan is inferred; the graduate teaming studio (1.2, 2) on the upper floors, the offices and the far side of the
  first floor are not modelled. The lab is seen through glass only.
- The stair hall walls are plain; the real wall graphics and donor names are not known.

Polish (coordinator notes after the first review: flat paper-kite cloud, saturated blue wall, boxy chairs)
- Cloud: each of the 20 panels' four facets is coloured by the side it turns to (toward the windows, +a, is lighter) with
  an alternating bias, between 0xb8925a and 0xf6dcae ('gold' is now a vertex-coloured bucket, emissive lowered to
  0x2a1e10 so the dark side stays dark). The rng order is unchanged, so the panels sit where they did.
- Blue wall 0x0f6a98 to 0x3f6f8c (a muted slate blue).
- Armchairs: a darker deck and backboard, an inset seat cushion, and two back cushions split by a seam, leaning back about
  10 degrees (a tilted box helper). Their colliders are unchanged.
- Interior env: the plan now registers five camera boxes (lounge, stair hall, HKN, corridor, platform; air `fog` 1.0).
  It had none, so its `userData.interior` materials held whatever probe another module captured last; on the current
  base that probe was lawn green and tinted every ceiling and wall green. Now the probe is captured in the room.
- Colliders unchanged (the camera boxes are not colliders, but the collision audit reads interiorBoxes).
- Sun shadows: the shells are collider-only, so the sun's shadow map reached inside and streaked the corridor parapet
  (the dark smear in int-bhee-corr.jpg). Interior meshes now neither cast nor receive shadows, here and in krannert,
  rawls, lawson and cl50 (the enclosed rooms; the skylit atriums keep receiving).

Shots: `docs/alt/shots/academic-eng/int-bhee-*.jpg` (entry, door, vest, stair, landing, hall, lounge, lounge2, hkn, hkn2,
plat2, corr, out).

## Rawls Hall atrium (`rawls`)

Lib: `lib/alt-academic-eng-int-rawls.js` (`rawlsInterior()`, `RAWLS_INT`), called from `rawls.js` (alt/academic-core's
module; a small hook by the krannert.js precedent, commented in its header). Frame: world metres, x east, z south, y above
grade (rawls.js is not terrain aware; its base is -5.11). The build is a sliced `function*` plan (yields between parts,
`runPlan`, about 6 ms a frame), the two canvases (cream plaster panels and the sign atlas) are painted in `warm`; colliders come from a
dry run of the same plan at load (4.9 ms in node). Lazy: meshes are built the first time the camera comes near.

Inferred plan and heights (no floor plan found; inferred from rawls.js's shell and the 7 reference photos)
- Lobby x 332.2 to 340.6, z 378.9 to 385.8, behind the Grant St double door (z 381 to 383): dark granite with a darker
  border and the Krannert seal inlaid at the door, a walk-off mat, cream ceiling at 4.4 with downlights, the two State St
  storefronts seen from inside (cream reveals, clear glass, the dark green mullion and transom), sidelights and the door
  leaves swung in against the jambs, the cherry east wall with the school's name band, the building plaque and the
  directory, a cherry bench.
- Atrium x 332.2 to 376.6, z 385.8 to 399 under the wave roof, navy-charcoal carpet. Balconies along the north side at
  the four upper floors (4.9, 8.82, 12.74, 16.66), each with its own wave-shaped edge (the curves of r3d835368 and
  rbed4cc58), plus the roof slab's straight edge at 20.58.
- Stair: 28 risers (0.172 m, 0.28 m treads) rising east from x 338.6 to the landing at 4.9 that joins the first balcony;
  dark carpet treads with steel nosings, a sloped glass guard with steel rail on the north, the stepped cherry cheek
  block (2.6 / 4.3 / 6.0 m, slat grooves) on the south (rf02479ad, r98c63a73).
- Two bridges from the balconies to the south wall: level 1 (8.82) at x 361.6 to 364.6, level 2 (12.74) at x 343.2 to
  346.2 (r3d835368, r15748b62).
- A colonnade of six columns (r 0.36, x 336 to 373 every 7.4 m, z 389.75) from the floor to the roof slab.
- Floor: two navy lounge clusters with low tables, the café (cherry counter on the west wall, round white tables, wood
  chairs), planters by the columns, black and old gold KRANNERT / PURDUE banners under the top balcony.

What is modelled
- Balconies: carpet floors, cream fascias following each wave, warm soffits with a cove LED line, frameless glass guards
  with cherry rails; back walls with cream panels, blue-grey pilasters every 3.7 m and cherry office doors (rbed4cc58).
- South wall: cherry panels and four doors on the ground storey, a cream band, then punched windows (12 a floor, dark panes,
  cream reveals) and doors where the bridges land. End walls cream to the springing (23.6) with a tympanum under the vault;
  the east wall's tall cherry feature panel (r15748b62).
- The barrel vault: white panels on the roof's curve, grey transverse ribs every 2.22 m and three purlins, under the
  exterior's clerestory glass.
- 8 point lights (warm), light pools, no shadows.

Exterior changes (`rawls.js`, commented in its header)
- The two lobby storefronts on State St and the Grant St door glass are `veil_` buckets in a `rawls-veil` group, hidden
  while the interior is shown (`update()`); the door frame loses its centre post (fractions 0 / .25 / .75 / 1).
- The main roof cap is three caps round a hole over the atrium (x 332.2 to 376.6, z 385.8 to 399).
- Colliders: solids [0] (the main block) now starts at x 378 and [1] (the west block) ends at the wall line x 331.7, both
  replaced in place; `slabSolids()` (11 solids: the State St block and barrel hall west of x 378 carved round the lobby,
  door and atrium; door head, lobby ceiling and the slabs over the vault are noNav with `proxyFrom: 0` so the far proxy
  stays closed) and the interior's solids and boxes are appended. The bake is stale for `rawls`.
- `world-book-store.js` sets `treeBounds: 'real'` (trec.js precedent). Its loader lift box took the default tree bounds of
  its two Grant St maples, so its flatten reached z 380.5 and its 5 m blend, run after Rawls's own (module-id order), raised
  the Rawls lobby, the door apron and the State St sidewalk by up to 0.84 m (grass showed through the lobby floor; the walk
  floor would have stood on it). With real bounds the terrain is -5.11 across the lobby and apron, and the Rawls sidewalk and
  planter on State St show again.

Capsule walk (`moveCapsule`, rawls.js colliders, fixes ON; no `rawls` entry in `collision-fixes.json`)
- Door lanes at z 381.6, 382.0 and 382.4 reach the lobby; the stair reaches 4.90 at the landing and the first balcony is
  walkable; walking back down (0.04) and out to Grant St (0) works.
- Blocks: lobby north wall (z 379.22), east wall (x 340.28), sidelight (x 332.56); a column (z 389.05); on the first balcony
  the guard (z 390.54 where the edge is 390.97), the back wall (386.12), the east end (x 376.28), the west end (x 332.52), a
  column at x 336 (z 389.09); on the floor the cheek block (z 392.97), café counter (x 333.34), south wall (398.68), east wall
  (x 376.28), a sofa (394.08), the north wall (386.12); mid-stair the guard (z 390.83) and the cheek (391.93); outside the
  State St face (z 378.08), the west wall (x 331.38) and the glass tower (x 322.88).

Numbers
- Interior: 12 meshes, 13.3k tris, 8 lights, 42 solids and 104 boxes (plus the 11 shell slabs), 3 interiorBoxes, 7 navOpen,
  lazy, no interior mesh casts shadows. Dry plan (colliders, at load) 4.9 ms in node; lazy build 190 ms wall time over
  slices.
- `tools/hifi/interior-perf.mjs rawls` (with and without interiors): 400 / 200 / 100 / 50 / 20 m p95 22.0 / 11.8 / 12.2 /
  11.0 / 10.6 ms against 29.7 / 11.3 / 11.7 / 11.2 / 11.2 ms with no interior (worst 34.2 / 15 / 16.1 / 12.9 / 12.2 against
  34.6 / 12.7 / 14.4 / 12.3 / 78.4); inside 111 fps, p95 10.4 ms, worst 12.6 ms, 512 calls. Approach walk: 2979 frames in
  28.7 s, 104 fps, p95 11.6 ms, worst 25 ms, 0 frames over 50 ms, 0 new shader programs.

References: `reference/alt/rawls/interior/` (7 photos: Purdue News Service, FRP Inc. / Scholer renderings, Krannert
School pages; author unknown, needs-clearance; list in `sources.txt`).

Textures: wood reuses `maple.jpg` (cherry by vertex colour) and the granite `granite-tile`
(CC0, see `docs/assets.md`); the cream plaster panels, the carpet and the sign atlas (name band, plaque, directory, TV slide, café menu,
EXIT, room plates, clock, the floor medallion, donor wall, posters, banners) are canvas generated.

Gaps
- The layout is inferred; offices, classrooms and the upper floors' rooms are doors only. Only the first balcony can be
  reached (the stair stops there; the upper balconies and bridges are walk-solid but have no stair).
- The clerestory is the exterior's glass; the tympanum glass is opaque. The real fascias are thicker than ours
  (int-rawls-sbs.jpg).

Polish (coordinator notes after the first review: too dark, near-black floor, green guards, orange-red cherry)
- Plaster (`cream`) self-lit warm (emissive 0x7a7262 through the plaster canvas, envMap 0.3) so the walls and fascias read
  daylit, not lit only by the point lights. The balcony soffits and the back walls' top 1.3 m band use a new `glow`
  plaster (amber emissive 0xd08a42), and the strip at each fascia's lip is a warm `cove` emissive rather than the white
  light strip (r3d835368). The two balcony lights are now warm cove washes in the void just off the wave edges (346,
  7.2, 391.6 and 366, 11.5, 391.8). The vault light is neutral white at 60 (was 40, blue). Still 8 lights.
- The vault and the end tympana: white self-lit (`vault`, envMap 0) that follows the time of day (white by day, warm at
  sunset, dark blue at night) via `interior.tod()`, which rawls.js `update()` calls.
- Carpet: a canvas mid charcoal (#737880 after the second note, which lifted it about 15%; was #64686f) with light, dark and blue flecks replaces the dark `carpet-blue` tint. Treads and
  balcony floors are a shade darker.
- Glass guards: tint 0xf0f4f3, alpha 0.04 to 0.4, neutral edge, so you see through them (rbed4cc58).
- Cherry 0xdab896 (honey, refs rf02479ad and r15748b62), doors 0xbc9068, grooves 0x80603e. The colonnade columns above
  the cherry sleeves are smooth pale tan plaster (0xf2dcb4), not wood. The pilasters are a lighter blue-grey (0xa4b8cc).
- Two draws added (`glow`, `cove`): 14 meshes, 13.3k tris. Colliders unchanged. Perf after the polish: inside p95 10.3 ms,
  worst 11.6; approach 2917 frames, p95 11.5 ms, worst 29.4, 0 over 50 ms, 0 new programs.
- Touch-up (with the BHEE polish): carpet lifted about 15% (#737880, emissive 0x2a2c31), and two camera boxes (atrium,
  lobby; air `fog` 1.0) so the interior env probe is captured in the atrium instead of in whatever module came last (see
  BHEE). The look barely changed on this base. Colliders unchanged.

Shots: `docs/alt/shots/academic-eng/int-rawls-*.jpg` (entry, entry-night, lobby, lobby2, ref3d, atrium-night, stair, floor,
upper, down, l0, out) and `int-rawls-sbs.jpg` (r3d835368 / ref3d, rf02479ad / stair, r15748b62 / floor, rbed4cc58 / down).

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
