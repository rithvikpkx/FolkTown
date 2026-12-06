# academic-eng walk-in interiors

Lazy interiors built with `hotspots/lib/interior-kit.js` (colliders eager, meshes built the first time the camera comes
within `show` metres of the anchor). One lib per building: `hotspots/lib/alt-academic-eng-int-<id>.js`.
Budget per building: 40 draws, 150k tris, 8 lights.

## Lawson Computer Science (`lawson`)

Lib: `lib/alt-academic-eng-int-lawson.js`. Anchor (-241, -34), radius 120, show 40. Floor y 0.95 (the raised ground
floor), gallery y 4.1, Commons ceiling 8.35 m above floor.

Spaces
- SE lobby behind the silver storefront on the chamfer: two pairs of glass doors (navOpen through both), 3.75 m soffit,
  maple-clad walls, a bench.
- CS Commons, double height. Six brushed stainless columns on black bases. The dropped S-curve soffit has the blue backlit
  cove along its edge. Pebble carpet sits in terrazzo. There are blue tub chairs, orange cafe chairs and tables, a cafe
  counter and bulletin boards. S and W galleries have a maple fascia, glass guards and a wood handrail, with dark lab
  glazing behind.
- Open maple stair: two straight runs with open treads and maple stringers. A half-round landing sits on a steel column.
  Steps are 0.21 m or less and every step has a collider.
- Study alcove inside the E curtain wall (tables along the glass). The upper floor of the curved wall is reachable from
  the gallery.

Exterior changes (`lawson.js`)
- The storefront and curtain-wall glass are in a veil group that hides while the interior is shown.
- The old full-footprint prism was replaced by perimeter colliders plus y-ranged solids: gallery decks, the core block,
  the drum and the terrace deck. Collision changed, so the bake is stale for `lawson`.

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

Numbers (`tools/hifi/interior-perf.mjs lawson`, after the polish)
- Interior: 21 meshes (draws), about 9.5k tris, 8 lights, lazy.
- Inside, the whole scene is 879 calls and 2.08M tris at 77 fps (headless).
- At 50 m, shipped is 1023 calls against 910 for the build with no interior (noisy baseline, see cl50).
- Approach: worst frame 34.3 ms, no frame over 50 ms, 1 new program.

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
- The upper floors beyond the galleries are not modelled. The lab windows are dark glass with nothing behind them.
- The north wing door (LWSN-N1) is not opened.
- Under the raised floor, the curtain wall shows a dark band from outside.

Shots: `docs/alt/shots/academic-eng/int-lawson-*.jpg` (photo pair, stair, cove, gallery, entry day, entry night).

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
  off (`?interiors=0`). At that frame the interior's built and shown state and the program count do not change. A
  static teleport across z 140 to 144 toggles only `stanley-coulter/campus_trees` meshes. It belongs to the Stanley
  Coulter tree LOD, not to cl50.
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
