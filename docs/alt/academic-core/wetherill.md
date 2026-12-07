# Wetherill Laboratory of Chemistry (WTHR, OSM way/117146489)

Module: `packages/saltline/src/campus/hotspots/wetherill.js` (id `wetherill`, replaces `way/117146489`). Helper H2, second pass over the first-pass module.

## What was built

- 1929 Walter Scholer building, three storeys plus attic and semi-basement. Red-brown brick (Poly Haven `red_brick`, tinted toward a browner photo colour) with Indiana limestone (sandstone_blocks_04, tinted to a warm buff cream close to the photo's ~#d8ceb4, with soft blurred weathering, per-block tonal variation and ashlar joints drawn in). Windows have white frames and dark glass.
- South front: two wings, each with 7 limestone window strips and carved chemists' names between floors. SW from the pavilion out: FISCHER, GRIGNARD, GOMBERG, LAVOISIER, LEWIS, VAN'T HOFF, WILLSTATTER. SE: BUNSEN, CURIE, DALTON, FARADAY, GIBBS, PASTEUR, RAMSAY (SE list corrected from photo fl-49472636006 this pass). Also rusticated corner piers and grey basement panels.
- Centre pavilion (29 m): six giant Ionic pilasters with egg-and-dart volute decals and anthemions, 5 bays, 3 tall glazed doors (2.38 m, landing to 4.38 m) in moulded limestone architraves with a hood carrying the alchemical-symbol cartouche up to the window sill, bronze wall lanterns on the four inner pilasters, outer bays with grilles, low-contrast carved spandrels (ANALYTICAL, BIOLOGICAL, INORGANIC, ORGANIC, PHYSICAL), frieze text cut down to the photo's ~8.4 m and made faint, and PRIESTLEY / BERZELIUS flank bays. The brick bays beside the colonnade now run up to the cornice, as in the photo.
- Verdigris copper cornice with dentils and gutter lip, toned down to the photo's dark weathered green.
- **New roof (this pass):** a barrel clay-tile hip skirt built with the lead's `lib/alt-academic-core-tile.js`. It uses five `tileBandRect` pieces (both north wings, the recessed north centre, the south block, the projecting pavilion) with valleys from the upper envelope, `capRoll` hips and deck-edge rolls, and a `spanishTileTexture` tinted to the photo's muted brick red. Run 6.0 m at rise/run 0.55 (~29°), so the red band shows above the cornice from the front walk as in the photos. Flat dark-grey deck at 19.16 m (LiDAR 19.5) with the two light wells cut out. Far LOD uses the same bands, flat and without barrels.
- Roof equipment from the Esri ortho and photos: raised centre membrane block, NE white penthouse, white duct runs, 4 clusters of 4 lab exhaust fans, the two tall white cowled exhaust stacks just west of centre behind the pavilion (about 6.4 m above the deck, placed from the front photo grid; they are the silhouette seen from the front walk) plus four low fans beside them, and a ring of white vent stacks 1.5 to 2.8 m tall (they match the stack silhouette in fl-4427166189 and fl-410000663).
- East, west and north sides: plain punched brick with limestone sills and heads, doors with stoops, west lanterns. The service door at z 79.6 opens into Brown's ground passage. Light wells have brick walls with windows.
- Site: front landing with 12 steps, cheek walls, patina lantern posts with a six-ribbed glazed head, cap and finial, rails, raised planters with low limestone walls running out to z 133 with rounded inner corners (from the Esri ortho), rows of clipped leaf-textured shrub mounds flanking the stair and along the wing walls, a circular paver plaza in front of the steps (concentric ring pavers to r 8.6 m, running bond outside, as in fl-47537137301), the walk band to z 137, sign pillars, benches, bins, lamps, bike racks, a clipped west hedge, 5 trees.

## Measurements

Rectified footprint: XW 44.0, XE 120.36, ZN 59.9 (north wings), ZR 62.52 (north centre recess), ZS 119.5, pavilion x 67.355–96.355 to ZP 122.15 (29 m wide, 2.65 m proud). Verticals above the plaza: water table 4.3, floors at 4.85 / 8.95 / 12.8, cornice 14.8, gutter 15.88, tile eave 15.86, deck 19.16, landing 2.0. Wells x 56–67.5 and 96.2–107.7, z 92.5–108 (ortho with lean correction).

## Stats

| | tris | draws |
|---|---|---|
| near (< 250 m) | 57,158 | 33 |
| far (`lodRoot`, ≥ 250 m) | 282 | 7 |

Solids 7. No console errors in any shot. Textures in `public/campus/hifi/wetherill/` come to 1.0 MB (7 JPGs, 1024²). The old `tile-*` set was deleted because the roof is now procedural. Canvas atlases are generated at runtime. View for fast travel: `{ x: 81.9, z: 160, yaw: 0 }` (front walk, looking north at the pavilion).

## Photo comparison rounds

Poses `wthr-*` are in `tools/hifi-poses/alt-academic-core-h2.json`.
1. Original module vs fl-47537137301 / 49472148173 / 49472635906 / 49472636006. Found: roof too flat (no red band visible from the front), flat metal-looking tile, frieze text too large and dark, spandrels too contrasty, pavilion brick bays stopping at the attic, wrong SE names.
2. After the roof rebuild: tile too saturated and orange, copper too bright.
3. Names, carving tone, pavilion bays fixed. Roof checked against the Esri ortho (centre block and wells match within ~1–2 m).
4. Final pass on tile hue and saturation, copper tone and vent-stack silhouette.
5. Coordinator notes: limestone cooled to cream-grey, white window frames with dark glass, browner brick, the two tall cowled stacks rebuilt at photo size and position, and the forecourt changed from lawn to a circular paver plaza with planter walls. Front pose moved back to 48 m with a 42° lens to match the photo framing. Front and entrance SBS re-shot.
6. Coordinator round 2: the limestone had swung too cold and read as grey concrete, so the texture mean moved to a warm buff (rendered ~#d0c8b4) with blurred weathering and per-block tone. The doors were short dark slots; they are now 2.38 m tall with limestone jambs, plinth blocks, a hood and cornice carrying the cartouche, darker glazed wood, and wall lanterns. The green cones in the planters were replaced by smooth leaf-textured shrub mounds and a clipped hedge (`lib/alt-academic-core-brown-plants.js`). Final shots taken in game (`tools/alt-core-world.mjs`, poses `tools/alt-core-world-poses-h2.json`) with streets and neighbours.

Final shots (`docs/alt/shots/academic-core/`): `wetherill-front-sbs.jpg`, `wetherill-entrance-sbs.jpg`, `wetherill-steps.jpg`, `wetherill-air.jpg`, `wetherill-roof-vs-ortho.jpg`, `wetherill-far400m.jpg`.

Resume round (black blob): the ground-shade blob on the plaza paving was fixed upstream by the world team (impostor ground shades are their own translucent mesh fading in from 60 m, and probe cube cameras no longer drive tree LOD). The dark mass left in the plaza view looking south-east (`wthr-rev`) was the east linden at (106, 135.5): its 3D crown's shaded half, lit only by the weak noon fill, read as a near-black dithered blob beside the evenly lit impostors. Probes showed it was neither the impostor layer nor received shadow. `liftLeaves(trees)` (`lib/alt-academic-core-leaflift.js`) now lifts the indirect light on Wetherill's own leaf material; the crown reads dark green with visible clusters.

## Lazy interior (Dec 2026, plan rewrite): lobby, Leighty Commons, Catalyst Cafe and Room 200

Code: `lib/alt-academic-core-wetherill-interior.js` (`wetherillPlan`, a generator sliced by `runPlan` in ~3 ms slices; the canvases and materials are made ahead in `interior.warm` by `wetherillInteriorWarm`). Layout from the official floor plans (internal, not committed; only derived metres are used), finishes from the photos. Spec, sources and shot poses: `reference/hifi-v2/interiors/wthr/` (`layout-spec.md` tags every room and element plan / photo / inferred and lists the deviations). The kit frame is origin [XC, ZP] with yaw π, so local +z runs north into the building and y 0 is the centre door sill (LAND 2.0).

- **Entrance lobby** (sill level): the glazed side doors, the bronze Leighty Commons plaque, two flights of 10 risers up west and east to the main floor (2.0), and a half flight of 5 down to a closed STAIR door between them.
- **Main floor**: the north corridor with the curved teal bench nook between the two doors of Room 200; side corridors with closed numbered doors, the elevator and the STAIR doors.
- **Leighty Commons** (west, ceiling 5.45): beige tile, the caffeine-molecule sculpture, tables with lime chairs, dark red marble piers, the display wall (i15: a field of blue and white dots, photo panels with yellow labels, the teal neon "Shaping the Future Through Chemistry") and two kiosks, the Nobel niche (busts, banners, backlit strips), the study counter with stools and element posters.
- **Catalyst Cafe** (east): teal walls, wood-slat ceiling with light strips, counter with a return, mosaic backsplash, machines, chalkboard menu, pendants, the logo, four tables.
- **Room 200 / WTHR 200**: a cross aisle at 2.0 behind 15 carpeted rows (1.0 m treads, 0.25 m risers, half steps in the two aisles) down to the stage at the ground; tablet seats in three banks; demonstration bench and lectern; screen between whiteboards, periodic table, acoustic panel; fabric acoustic panels in grey, navy and mid-blue blocks and a white ceiling (i01); ceiling strips; a rear balcony (visual).
- **Windows**: the pavilion's main-floor bays, the PRIESTLEY / BERZELIUS bays and the first two west-wing strips use `glassC` (front-side parallax glass), so the interior looks out through them (`WTHR_SEE`).
- **Colliders**: `wetherillShellSolids` replaces the footprint prism with the outline minus the interior's rooms (walls, the floor under each room, the slabs between storeys and the roof mass; projectile proxies from the ground). The dry pass adds the stairs, the tiers (noNav), the walls with their openings, counters, piers, tables and the bench. The footprint is in `noGrass` (the stage stands on the ground).
- **Budgets**: `STRICT=1 interior-budget wetherill` ok with no waiver (the old waiver entry is removed): 30 draws, 0 shadow, 39.9k tris, 8 lights, own textures 6/7 (tile, slat, oak, marble, atlases A and B; oak and marble are the shared `hifi/univ/*` maps), slice 3.5 ms worst, build 123 ms. `saltline-check ?at=wetherill` 0 errors; `cpu-check --hot=wetherill` OK.
- **Shots**: `docs/alt/shots/academic-core/wetherill-int-{lobby,commons,molecule,display,nobel,cafe,corridor,hall,hall-back}.jpg` (poses in `reference/hifi-v2/interiors/wthr/poses.json`).
- **Walk** (capsule, shooter physics, `.scratch/wthr-walk.test.ts`, not committed): plaza → steps → door → lobby (glazed doors and front wall block) → half flight down (STAIR door blocks) → west flight → corridor → Commons (niche back wall blocks) → west corridor end → Room 200 west door → west aisle down (seat bank blocks) → stage (bench, front wall and lectern block) → east aisle up → east door → east corridor end → cafe (counter blocks) → east flight → lobby → out. All legs OK, max step 0.2 m.
- Gaps: no interior photos of Room 200 itself, the side corridors or the stairs were found; those finishes are inferred from i01 and the Commons photos. The balcony and the lower corridor are not walkable. Busts (socle, chest, neck, head) and the sculpture are simple primitives; the doors are light oak.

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
| copper, paver, ring-court paver, walk, carving atlas | procedural canvases in `wetherill.js` | H2 (code) | project code |
| shrub and hedge leaf texture, bush and hedge meshes | procedural, `lib/alt-academic-core-brown-plants.js` | H2 (code) | project code |
| reference photos (not shipped) | `reference/alt/wetherill/sources.txt` (Flickr: Brandon Bartoszek, tim_1522, Purdue Admissions, BoilerMap, Traci Lawson: all rights reserved, **needs-clearance**; ChicagoAtNight CC BY-ND 2.0) | various | see file |
| roof plan reference | Esri World Imagery (via `data/raw/alt-academic-core/aerial.py`) | Esri, Maxar, Earthstar Geographics | reference only, **needs-clearance** |
| interior reference photos (not shipped) | `reference/alt/wetherill/sources.txt`, interior section: i01 Wikimedia (Purdue University, CC BY 3.0); i11–i16 chem.purdue.edu Leighty Commons page | Purdue University / Department of Chemistry | i01 CC BY 3.0; i11–i16 unknown, **needs-clearance** |
| interior canvases (tile, slats, mosaic, signage, periodic table, panels) | procedural, `lib/alt-academic-core-wetherill-interior.js` | academic-core (code) | project code |
| interior oak and marble (reused) | `hifi/univ/oak.jpg` (Poly Haven oak_veneer_01), `hifi/univ/marble.jpg` (ambientCG Marble012) | Poly Haven / ambientCG | CC0 |

The texture build script is `data/raw/alt-academic-core/wthr_tex.py`. Raw Poly Haven sets are in `data/raw/alt-academic-core/ph/`.
