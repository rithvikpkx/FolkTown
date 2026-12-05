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
