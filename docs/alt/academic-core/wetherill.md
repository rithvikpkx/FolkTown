# Wetherill Laboratory of Chemistry (WTHR, OSM way/117146489)

Module: `packages/saltline/src/campus/hotspots/wetherill.js` (id `wetherill`, replaces `way/117146489`). Helper H2, second pass over the first-pass module.

## What was built

- 1929 Walter Scholer building, three storeys plus attic and semi-basement. Red-brown brick (Poly Haven `red_brick`, tinted toward the photo colour) with Indiana limestone (sandstone_blocks_04, desaturated toward cream, with ashlar joints drawn in).
- South front: two wings, each with 7 limestone window strips and carved chemists' names between floors. SW from the pavilion out: FISCHER, GRIGNARD, GOMBERG, LAVOISIER, LEWIS, VAN'T HOFF, WILLSTATTER. SE: BUNSEN, CURIE, DALTON, FARADAY, GIBBS, PASTEUR, RAMSAY (SE list corrected from photo fl-49472636006 this pass). Also rusticated corner piers and grey basement panels.
- Centre pavilion (29 m): six giant Ionic pilasters with egg-and-dart volute decals and anthemions, 5 bays, 3 doors with alchemical-symbol panels, outer bays with grilles, low-contrast carved spandrels (ANALYTICAL, BIOLOGICAL, INORGANIC, ORGANIC, PHYSICAL), frieze text cut down to the photo's ~8.4 m and made faint, and PRIESTLEY / BERZELIUS flank bays. The brick bays beside the colonnade now run up to the cornice, as in the photo.
- Verdigris copper cornice with dentils and gutter lip, toned down to the photo's dark weathered green.
- **New roof (this pass):** a barrel clay-tile hip skirt built with the lead's `lib/alt-academic-core-tile.js`. It uses five `tileBandRect` pieces (both north wings, the recessed north centre, the south block, the projecting pavilion) with valleys from the upper envelope, `capRoll` hips and deck-edge rolls, and a `spanishTileTexture` tinted to the photo's muted brick red. Run 6.0 m at rise/run 0.55 (~29°), so the red band shows above the cornice from the front walk as in the photos. Flat dark-grey deck at 19.16 m (LiDAR 19.5) with the two light wells cut out. Far LOD uses the same bands, flat and without barrels.
- Roof equipment from the Esri ortho and photos: raised centre membrane block, NE white penthouse, white duct runs, 4 clusters of 4 lab exhaust fans, the 2×3 big silver-cowled exhausts behind the pavilion (seen in the front photo), and a ring of white vent stacks 1.5 to 2.8 m tall (they match the stack silhouette in fl-4427166189 and fl-410000663).
- East, west and north sides: plain punched brick with limestone sills and heads, doors with stoops, west lanterns. The service door at z 79.6 opens into Brown's ground passage. Light wells have brick walls with windows.
- Site: front landing with 12 steps, cheek walls, patina lanterns, rails, raised lawn planters with limestone curbs, roses and shrubs, paver court with an apsidal end, walks, sign pillars, benches, bins, lamps, bike racks, west hedge, 5 trees.

## Measurements

Rectified footprint: XW 44.0, XE 120.36, ZN 59.9 (north wings), ZR 62.52 (north centre recess), ZS 119.5, pavilion x 67.355–96.355 to ZP 122.15 (29 m wide, 2.65 m proud). Verticals above the plaza: water table 4.3, floors at 4.85 / 8.95 / 12.8, cornice 14.8, gutter 15.88, tile eave 15.86, deck 19.16, landing 2.0. Wells x 56–67.5 and 96.2–107.7, z 92.5–108 (ortho with lean correction).

## Stats

| | tris | draws |
|---|---|---|
| near (< 250 m) | 61,835 | 33 |
| far (`lodRoot`, ≥ 250 m) | 282 | 7 |

Solids 7. No console errors in any shot. Textures in `public/campus/hifi/wetherill/` come to 1.0 MB (7 JPGs, 1024²). The old `tile-*` set was deleted because the roof is now procedural. Canvas atlases are generated at runtime. View for fast travel: `{ x: 81.9, z: 160, yaw: 0 }` (front walk, looking north at the pavilion).

## Photo comparison rounds

Poses `wthr-*` are in `tools/hifi-poses/alt-academic-core-h2.json`.
1. Original module vs fl-47537137301 / 49472148173 / 49472635906 / 49472636006. Found: roof too flat (no red band visible from the front), flat metal-looking tile, frieze text too large and dark, spandrels too contrasty, pavilion brick bays stopping at the attic, wrong SE names.
2. After the roof rebuild: tile too saturated and orange, copper too bright.
3. Names, carving tone, pavilion bays fixed. Roof checked against the Esri ortho (centre block and wells match within ~1–2 m).
4. Final pass on tile hue and saturation, copper tone and vent-stack silhouette.

Final shots (`docs/alt/shots/academic-core/`): `wetherill-front-sbs.jpg`, `wetherill-entrance-sbs.jpg`, `wetherill-wings-sbs.jpg`, `wetherill-air.jpg`, `wetherill-roof-vs-ortho.jpg`, `wetherill-far400m.jpg`.

## Honest gaps

- Windows are parallax-glass panes with mullions. No real sash depth or AC-unit variety, and AC boxes are random.
- Carvings (names, spandrels, symbols, volutes) are canvas decals, not relief. They read flat at grazing angles.
- Copper still reads slightly greener than the photo in direct sun.
- Roof ductwork is simplified: the ortho shows many more duct runs and small fans.
- North, east and west faces were checked only against the ortho and two oblique photos. North-side doors and window counts are approximate.
- Grade: the terrain falls 1.08 m south to north. The module sits on one base and the plinth covers it, but north-side stoops may sit slightly high.

## Assets

| asset | source | author | licence |
|---|---|---|---|
| brick textures (`brick-col/nrm/rgh`) | https://polyhaven.com/a/red_brick | Rob Tuytel / Poly Haven | CC0 |
| limestone (`lime-*`, `limep-col`) | https://polyhaven.com/a/sandstone_blocks_04 | Poly Haven | CC0 |
| clay tile albedo | procedural, `lib/alt-academic-core-tile.js` `spanishTileTexture` | lead (code) | project code |
| copper, paver, walk, carving atlas | procedural canvases in `wetherill.js` | H2 (code) | project code |
| reference photos (not shipped) | `reference/alt/wetherill/sources.txt` (Flickr: Brandon Bartoszek, tim_1522, Purdue Admissions, BoilerMap, Traci Lawson: all rights reserved, **needs-clearance**; ChicagoAtNight CC BY-ND 2.0) | various | see file |
| roof plan reference | Esri World Imagery (via `data/raw/alt-academic-core/aerial.py`) | Esri, Maxar, Earthstar Geographics | reference only, **needs-clearance** |

The texture build script is `data/raw/alt-academic-core/wthr_tex.py`. Raw Poly Haven sets are in `data/raw/alt-academic-core/ph/`.
