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

## Lazy interior (Dec 2026): entrance lobby, main corridor, LILY 1105

Code: `lib/alt-academic-core-lilly-interior.js` (`lillyPlan`, a generator sliced by `runPlan`; materials are lazy and their canvases are painted in `interior.warm`; `lillySeats` puts the 446 chairs in one InstancedMesh). The centre entrance bay is opened: its door glass now covers only the transom (3.72–4.3 m), so the door opening shows the lobby. A backdrop of world quads closes the gaps behind the interior surfaces. The kit frame is origin [−325.1, 397.2] with yaw 0 and base y 1.4, so local x/z run with world x/z. `show: 25`, `see: 60`; `interiorFog` 0.1. Meshes have `castShadow` and `receiveShadow` false.

- **Lobby** (x −336.5..−313.7, z 397.2..406, ceiling 3.6 m): terrazzo, a building sign wall ("LILLY HALL of Life Sciences"), columns, benches, a directory and display cases.
- **Main corridor** (x −383..−313.7, z 406..408.8, ceiling 3.0 m): VCT, cream split-face block (finishes from i02), troffers, wood doors with room signs 1105–1152, a stair door at the west end.
- **LILY 1105** through a door at x −352.7..−350.9 (hall x −381..−350, z 409.1..425.1, ceiling 7 m): 24 tiers (1.1 m deep, 0.16 m rise) rising west from a stage, two seat banks with centre and side aisles, continuous laminate tables with modesty panels, 446 swivel chairs, lectern and demo bench, chalk/marker boards and a screen, acoustic ceiling with light slots (finishes from i01; seat count and bank layout from the i03 seating chart).
- Upper floors are not modelled; the exterior glass still covers them.
- Colliders: `solids()` keeps its indices; index 0 is now the wall ring clipped to west of x −384, and index 1 is the pavilion from z 408.8. `interiorSolids()` appends 16 entries: the B, C and D1 clips around the rooms, the pavilion arms, storefront strips, a lintel over the door bays (noNav), D5, D5b, D4, three floors (top 1.4) and four upper proxies (proxyFrom 0, noNav). The interior adds 148 dry-pass boxes: walls, door jambs, lobby furniture, 24 tier boxes (step-up height, row 0 on the nav map) and the table and chair bands of every row (noNav). navOpen gets the entrance-to-lobby lane. `collision-fixes.json` has no index drops for lilly. **A re-bake and rect audit are needed.**
- Budgets: 32,552 tris (kit 10,252 + seats 22,300), 24 draws, 8 lights. Node mesh pass: 9 slices, the longest 2.3–2.5 ms. Dry pass 6.5–7.7 ms.
- Walk-in, shooter physics, fixes ON (`.scratch/ll-walkin.mjs`): landing, door, lobby cross, the corridor to both ends, the hall door, the stage, up the centre aisle to the top tier, the rear walkway, down the north aisle, up the south aisle, down the centre and out to the landing. The storefront side bays (both sides), corridor walls and ends, lobby wall, hall front, south and back walls, lectern and a row-5 table all block. Jumps in the lobby and on a tier land back.
- Reference: `reference/alt/lilly/interior/` (i01 lecture hall, English106 on Flickr, CC BY 2.0; i02 basement corridor, Flickr, all rights reserved; i03/i04 Purdue Registrar seating charts).
- Shots: `docs/alt/shots/academic-core/int-ll-{approach,door,lobby,corridor,hall-door,hall-front,hall-back}.jpg`.

## Honest gaps

- **Lobby and corridor layout inferred.** No free photos of the ground-floor lobby or the main corridor were found; they are kept generic. LILY 1105's position (behind the entrance, west of the door) is inferred too; its seating follows the registrar chart.
- The interior floor stands about 1.06 m below the module's nominal 1.4 m once lifted (it sits where the landing is; the player walks in level).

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
| Interior canvases (split-face block, terrazzo, VCT, acoustic tile, concrete, laminate, signage, boards, screen) | procedural, `lib/alt-academic-core-lilly-interior.js` | academic-core (code) | project code |
