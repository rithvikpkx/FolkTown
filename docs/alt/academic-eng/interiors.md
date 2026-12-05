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

Numbers (`tools/hifi/interior-perf.mjs lawson`)
- Interior: 20 meshes (draws), about 8.5k tris, 8 lights, lazy.
- Inside, the whole scene is 942 calls and 2.27M tris at 81 fps (headless).
- At 50 m, shipped is 934 calls against 999 for the build with no interior.
- Approach: no frame over 50 ms, 1 new program.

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

Numbers (`tools/hifi/interior-perf.mjs cl50`)
- Interior: 18 meshes, 23.8k tris, 8 lights, lazy (built in 38 ms on first approach).
- Inside the hall: 942 calls, 2.46M tris (whole scene), 59.8 fps.
- Approach walk: worst frame 87.6 ms, 2 frames over 50 ms, 0 new shader programs.
- Calls, shipped against `?interiors=0`: 20 m 1072/877, 50 m 1123/934, 100 m 1105/954, 200 m equal, 400 m 1196/1285.
  The 100 m difference is not cl50: its interior is hidden there (checked in the page). `?interiors=0` changes what
  other modules draw, so treat that baseline as noisy.
- Far-pack: the 18 interior meshes are never in a pack (the only pack is `cl50-far`). At 110 m and 125 m the interior is
  hidden and the veil is back.

References
- `reference/hifi-v2/interiors/cl50/lobby-notes.md`, `plan-cl50-exits.png`.
- `reference/hifi-v2/interiors/cl50/local-cl50-lecture-hall-224.jpg` (the photo matched in `int-cl50-photo.jpg`).

Textures: walnut, terrazzo and carpet-blue are reused from Lawson, so there are no new files. The split-face CMU and
the space panels are canvas generated.

Gaps
- The space panels are painted in code and are not copies of the real artwork.
- The real hall's front area has loose tables. Ours has fixed rows down to the stage step.
- The offices are closed doors with nothing behind them, and the basement is not modelled.
- Plaza grass masking still depends on memorial-mall's pad height near the curb.

Shots: `docs/alt/shots/academic-eng/int-cl50-*.jpg` (photo pair, hall from the rear, SW lobby, upper lobby, entry day,
entry night).
