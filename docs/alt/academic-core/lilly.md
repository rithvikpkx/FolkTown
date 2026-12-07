# Lilly Hall of Life Sciences (LILY)

Module: `packages/saltline/src/campus/hotspots/lilly.js` (`id: 'lilly'`, `replaces: ['way/117396614']`, `footprints: [FP]`).
Textures: `packages/saltline/public/campus/hifi/lilly/` (brick col/nrm/rgh, stone col/nrm), 0.63 MB, made by a scratch script from Poly Haven `red_brick` (toned to Lilly's red-brown face brick, 1.4 m tile) and `beige_wall_001` (warm Indiana limestone ashlar, 1.2 × 0.6 m courses drawn in a 2.4 m tile). Forecourt paving reuses `hifi/krannert/walk`.

## What is built

- **Entrance pavilion** (x −339.0…−311.2, z 397.1…419.0, parapet 18.6 m) facing State Street: red-brown brick with a projecting limestone frame (x −335.75…−314.45, top 16.5 m, 1.2 m frieze and coping). Five recessed bays (pitch 4.04 m, 2.2 m wide, 0.45 m deep): glazed doors with transoms (parallax interior), then three window tiers over pale fluted spandrel panels. Stepped pilasters between the bays project 0.48 m with three flute grooves each, and carry the lantern sconces; plain edge pilasters at both ends.
- **Entrance stair**: landing at 1.4 m, six treads, limestone cheek blocks with coping, four handrails on the pilaster lines, bins.
- **Wings** (three storeys, parapet 13.0 m) following the OSM ring west, east and south: ribbon windows in groups of five lights (5.4 m groups at a 5.95 m pitch, sills 2.1 / 5.6 / 9.1 m, 1.9 m high); polish round: white-framed multi-pane double-hung lights (mullions at fifths, a meeting rail at half height), limestone piers between groups and at run ends, brick spandrels on limestone sill and head bands, rows of small dark vents in the brick between the ribbons (l1324ee2f), basement lights, limestone base course, brick parapet with coping.
- **Stair-hall windows**: the tall narrow windows either side of the pavilion (west wing north face and the east return).
- **Roofs**: dark membrane over the north-west wing (ortho), pale membrane elsewhere, four rooftop housings, three exhaust stacks and smaller plant; the one-storey link to the south.
- **Site**: forecourt walk, central bed (clipped yew mass with mixed shrubs of varied size and species), foundation hedges along the wings, three acorn lamps on the front walk, 7 trees (big oak west of the forecourt, spruces east of it and by the west cheek block, lindens and locusts along the wing).
- **Lawn** (polish round, `lilly:lawn` group): the curving walks across the State St lawn (north-west diagonal, two north-south walks on the pavilion lines, north-east diagonal, and the asphalt cycleway with yellow centre dashes), corners filleted at 9 m radius, ribbons with side faces and a 0.16 m cut-soil lawn edge; a round mulched bed with steel edging and seven mixed shrubs; a curved boxwood hedge. The base campus walks under them are cleared.
- **Far LOD** (≥250 m): 86 tris, 6 draws (canvas wing and pavilion facades with stone piers and white frames, roofs). The lawn group (4,574 tris, 10 draws) stays on at all distances, so the far total is 4,660 tris.
- **Solids**: 12 (wings, pavilion, link, stair landing, six treads, two cheek blocks).

## References used

`reference/alt/lilly/` (sources in `sources.txt`): l8ade1217 (Purdue Exponent, head on from State St), l8d13b76f (change.org, pavilion close up), l1324ee2f (catholicscientists.org, pavilion and west wing from the north west), l0533591a (Purdue Agronomy, pavilion and stair from the north west), l53a70738 (events.purdue.edu, pavilion and west wing from the north east), l7e48c348 (Etsy pen drawing, frieze and stair layout). Esri World Imagery ortho (`data/raw/alt-academic-core/lilly/ortho.jpg`) for the roof plan and roof colours.

## Measurements

From l8ade1217 at 19.8 px/m (pavilion width 27.8 m known from OSM) and the ortho.

| Part | Extent | Heights |
|---|---|---|
| Pavilion | x −339.0…−311.2, z 397.1…419.0 | frame 16.5, parapet 18.6 |
| Limestone frame | x −335.75…−314.45, 0.35 m proud | frieze 15.3…16.5 |
| Bays | centres −333.18 … −317.02, pitch 4.04, width 2.2 | doors 1.4…4.3, windows 6.0–7.8 / 9.5–11.3 / 13.0–14.9 |
| Wings | OSM ring x −419.4…−289.1, z 396.9…506.5 | parapet 13.0, ribbons 2.1 / 5.6 / 9.1 + 1.9 |
| Stair | x −337.0…−313.2, landing front z 393.6, foot z 390.9 | landing 1.4 |

## Stats

- Near: 18,886 tris, 27 draws, 7 trees, plus lawn 4,574 tris / 10 draws. Far: 86 tris, 6 draws (+ lawn). Textures 0.63 MB.
- `view`: x −335, z 362, looking toward (−325, 400).

## Side by side rounds

Poses in `tools/hifi-poses/alt-academic-core-h3.json`: `l-8ad`, `l-8d1`, `l-132`, `l-053`, `l-53a`, `l-se`, `l-air`, `l-far` (`&far=1`).
Final shots (in-game renders from `tools/alt-core-world.mjs`, poses `li-8ad`, `li-8d1`, `li-132`, `li-053`, `li-53a`, `li-air` in `tools/alt-core-world-poses-h3.json`; extra check `li-win`): `docs/alt/shots/academic-core/lilly-{sbs-8ad,sbs-8d1,sbs-132,sbs-053,sbs-53a,air-far}.jpg`.

1. Round 1 (first pass): massing and bay rhythm right, but the limestone read flat grey, spandrels grey, pilasters barely visible, brick too orange-red, ribbon glass dark and busy with blinds.
2. Round 2: warmer limestone, near-white fluted spandrels, bays widened to 2.2 m, pilasters deepened with flute grooves, lighter ribbon glass with white frames, vents between the ribbon rows, rails moved onto the pilaster lines, closer State St framing.
3. Round 3: brick retoned browner, flat light glass in the pavilion windows, mature oak and spruces added, new l-53a pose.
4. Round 4: brick toned again (less crimson in shade), far LOD brick matched, ornamental trees swapped from white-blossom pears to lindens and locusts, the forecourt bed replanted as a yew mass plus mixed shrubs of varied size (no more identical row); l-53a pose corrected to the north-east viewpoint of the photo.
5. Polish round (in-game shots): white multi-pane strip windows with limestone piers and sills over brick spandrels; lawn walks, cycleway, edging, bed and hedge; two in-game rounds, no console errors.

## Lazy interior (W2, Dec 2026): vestibule, lobby, corridors, LILY 1105

Code: `lib/alt-academic-core-lilly-interior.js` (`lillyPlan`, a generator sliced by `runPlan`; `LLI` holds the plan constants and `LL_ROOMS` the walkable rooms, which `lilly.js` uses for its solids, interior boxes and haze boxes; `lillySeats` puts the chairs in one InstancedMesh). The centre bay of the storefront opens onto a vestibule (1H03) and the lobby behind it. Kit frame: origin [−325.1, 397.2], yaw 0, base y 1.4 (local x = world x + 325.1, local z = world z − 397.2). `show: 25`, `see: 60`, `interiorFog` 0.1, no interior shadows. Layout source and photo/plan/inferred tags: [layout-spec.md](../../../reference/hifi-v2/interiors/lilly/layout-spec.md).

- **Vestibule 1H03** (world x −335.3..−314.9, z 397.35..400): storefront doors, inner glazed screen with doors.
- **Lobby 1D01** (x −339.0..−311.9, z 400..412.7, ceiling 3.6 m with a cove): photo-based on the four OfficeWorks lobby photos. Walnut south wall with the white relief mural (Adolph Wolter), green marble dado and planter ledge, verde marble columns, bench and table units, beige tile with a green/cream checker band.
- **West corridor** (x −385.1..−339, z 407.15..410.05) with the 1418 recess, plus a south-west stub; **east passage** and **east corridor** (x −315.8..−310.4, z 409.9..437.2): VCT, cream block walls, lay-in ceiling, closed wood doors with room-number signs, cork boards, exit signs.
- **LILY 1105** (x −305.16..−289.8, z 418.95..436.9, ceiling 7 m), entered from the east corridor at stage level on the west wall: 12 arced tiers, 216 swivel chairs on continuous tables, a lectern, a demo bench, boards and a projection screen, and an acoustic ceiling with troffers (finishes from i01).
- Upper floors are not modelled; the exterior glass still covers them.
- **Colliders (changed, so re-bake):** `solids()` index 0 is now the wall ring clipped to west of x −385.4. Index 1 is the pavilion rect (YW..YP). `interiorSolids()` is now grid-based over x −385.4..−288, z 396.5..441:
  - solid cells are clipped to the wall ring;
  - room cells get a floor (top BY) plus a ceiling proxy (proxyFrom 0, noNav);
  - the door cell gets a floor plus a lintel solid (noNav);
  - the south wing beyond z 441 is covered too.

  The dry pass gives 264 solids, 105 boxes (walls, jambs, furniture, convex tier chunks, rotated table and chair bands) and 6 navOpen lanes. **The lander must re-bake and audit the rect x −386..−288, z 396..441.**
- **Budgets:** node count 23 draws, 37,442 tris (kit 26,642 + seats 10,800), 8 lights; dry pass 6.1 ms, mesh pass 52.6 ms in slices. interior-perf: 23 meshes, 26.7k tris, 8 lights, lazy; inside 83 fps; approach 90 fps, p95 13.4 ms, worst 33.2 ms, 0 frames over 50 ms, 0 new programs.
- **Reference:** `reference/hifi-v2/interiors/lilly/` (ow-lobby-0..3 from OfficeWorks, plus copies of i01–i04). The older `reference/alt/lilly/interior/` is still in place.
- **Shots:** `docs/alt/shots/academic-core/ll-int-{approach,vest,lobby,lobby-e,wcorr,ecorr,1105-front,1105-back}.jpg`, poses in `tools/alt-core-world-poses-lilly-int.json`. The matched pose `ll-int-lobby` against ow-lobby-0 is in `int-ll-sbs-lobby.jpg`.

## Honest gaps

- **Interior, partly inferred.** The lobby follows photos. Some things are inferred, and layout-spec lists them all:
  - the corridor finishes;
  - the frieze text;
  - the flat back wall of 1105;
  - 216 seats instead of the Registrar's 446 (to fit the budget);
  - the 1105 entry position.
- The interior floor is lower than the module's nominal 1.4 m once lifted (the player walks in level from the landing).
- The render's walnut is darker than in ow-lobby-0. The planters are simple boxes, and the 1105 rows read nearly straight.

- The north (shaded) brick still renders a little more crimson than the brown-red of the photos; the sunlit faces are close.
- Only the north front and the north-west wing were checked against photos; the south, east and west wing faces repeat the same ribbon pattern without photo confirmation.
- Rooftop plant is generic boxes and stacks placed from the ortho.
- Pilaster flutes are three grooves, not the full carved profile; no lettering over the doors.
- The street and crossing come from the base campus; the lawn walk layout follows OSM and the ortho, not ground photos of each walk.
- The lawn is flattened to one height (terrain there varies by only 0.6 m); shrubs and hedges are low-poly.
- In-game shots include the minimap HUD.

## Assets

| Asset | Source | Author | Licence |
|---|---|---|---|
| brick col/nrm/rgh | Poly Haven red_brick (retoned) https://polyhaven.com/a/red_brick | Poly Haven | CC0 |
| stone col/nrm | Poly Haven beige_wall_001 (retoned, ashlar joints drawn) https://polyhaven.com/a/beige_wall_001 | Poly Haven | CC0 |
| walk | `hifi/krannert/walk` (generated / recoloured) | FolkTown | own |
| Fluted spandrel, far LOD textures | canvas, generated in code | FolkTown | own |
| Reference photo l8ade1217 | URL in `sources.txt` | Purdue Exponent | needs-clearance (reference only) |
| Reference photo l8d13b76f | URL in `sources.txt` | change.org petition (unknown) | needs-clearance (reference only) |
| Reference photo l1324ee2f | URL in `sources.txt` | Society of Catholic Scientists (unknown) | needs-clearance (reference only) |
| Reference photos l0533591a, l53a70738 | URLs in `sources.txt` | Purdue University | needs-clearance (reference only) |
| Reference drawing l7e48c348 | URL in `sources.txt` | Etsy seller 6165452 | needs-clearance (reference only) |
| Footprint | OSM way/117396614 | OpenStreetMap contributors | ODbL |
| Ortho | Esri World Imagery | Esri, Maxar et al. | reference only |
| Interior reference photo i01 (not shipped) | https://www.flickr.com/photos/english106/4357006535/ | English106 (Flickr) | CC BY 2.0 |
| Interior reference photo i02 (not shipped) | https://www.flickr.com/photos/dashdrum/3293175922/ | dashdrum (Flickr) | all rights reserved, **needs-clearance** |
| Seating charts i03, i04 (not shipped) | purdue.edu/registrar seating charts (LILY 1105, LILY G126) | Purdue Registrar | unknown, **needs-clearance** |
| int-marble.jpg (lobby verde marble) | ambientCG Marble009 (retoned) https://ambientcg.com/view?id=Marble009 | ambientCG | CC0 |
| int-walnut.jpg (lobby panelling) | ambientCG Wood066 https://ambientcg.com/view?id=Wood066 | ambientCG | CC0 |
| int-mural.png (relief mural decal) | traced from ow-lobby-0 (`make-mural.py`); artwork by Adolph Wolter | derived | **needs-clearance** |
| Lobby reference photos ow-lobby-0..3 (not shipped) | https://officeworks.net/projects/purdue-lilly-hall | OfficeWorks | unknown, **needs-clearance** |
| Interior canvases (split-face block, terrazzo, VCT, acoustic tile, concrete, laminate, signage, boards, screen) | procedural, `lib/alt-academic-core-lilly-interior.js` | academic-core (code) | project code |
