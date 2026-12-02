# fields-corec: CoRec, Aquatic Center, TREC, Hull, Rankin, NW venues, halls

Team `fields-corec`, branch `alt/fields-corec`. Review shots are in `docs/alt/shots/fields-corec/`. Curated reference photos, each with a `sources.txt`, are in `reference/alt/<id>/`. Raw downloads are in `data/raw/alt-fields-corec/`, which is gitignored.

Stats come from the demo-page renderer (`tools/alt-fields-corec-shots.mjs`). Near and far counts are per module.

## Status

| module | world centre | state | tris near / far | draws near / far | solids |
|---|---|---|---|---|---|
| `cordova` (CoRec) | (−712, −131) | merged bb58984 | 20 481 / 569 | 41 / 11 | 6 |
| `aquatic` (Morgan J. Burke Boilermaker Aquatic Center) | (−778, −92) | merged bb58984 | 7 367 / 228 | 17 / 6 | 5 |
| `trec` (Turf Recreation Exercise Center) | (−864, −136) | round 1 | 3 722 / 30 | 22 / 6 | 2 |
| `hull-band` (Hull Marching Band Complex + Hull Field) | (−915, −95) | building | | | |
| `rankin` (Rankin Track and Field) | (−730, −346) | building | | | |
| `trec` | (−864, −136) | round 1 | 7 367 / 228 | | |
| `hull-band` | (−915, −95) | round 1 | 6 313 / 135 | | |
| `rankin` | (−730, −346) | round 1 | 11 563 / 261 | | |
| `alexander-field` (Alexander Field) | (−2308, −1155) | round 2 (coordinator critique fixed) | 32 565 / 614 | 43 / 13 | 50 |
| `bittinger` (Bittinger Stadium, softball) | (−2205, −992) | round 1 | 16 674 / 281 | | |
| `folk-field` (Folk Field, soccer) | (−2120, −1170) | round 1 | 11 688 / 220 | | |
| halls (krach, tss, honors, frieda-parker) | | predecessor rounds | | | |

## Alexander Field (`hotspots/alexander-field.js`)

What was built: the brick grandstand with its clock tower rotunda and the wide twin entrance stairs. The stairs have a landing, cheek walls and handrails. The ribbon windows have four lights per façade bay. The canopy over the press box is deep: a 1.5 m fascia box, a soffit and purlins on tapered steel cantilever girders with struts. Also built: chairback seating (13 160 chairs, instanced), dugouts, the outfield wall with its 340 and 368 marks, the videoboard, light towers and bullpens. The turf is mowed in contrasting stripes, with a black "Purdue" script behind home plate and gold P panels on the wall. The 87 trees are summer green (oak, maple and linden set explicitly, so the late season does not turn them orange). The travel view is on the entrance plaza at (−2370.5, −1077.5), facing the clock tower, and the travel test confirms it is walkable. The far LOD is 614 tris.

Reference: 18 photos in `reference/alt/alexander-field/` (see `sources.txt` and `facts.md`).

Shots: `alexander-field-compare-entrance` (eye level, photo 05), `-compare-canopy` (photo 02), `-compare-home`, `-air`, `-under`.

Gaps: the clock tower's metal spire cap and the P clock face are simplified. The chairs are one colour, and the berm has no people or blankets.

## CoRec (`hotspots/cordova.js`)

What was built: the east glass box with its folded wedge roof, the climbing wall and the visible interior (parallax rooms and floor slabs behind the curtain wall). The east sign canopy carries the France A. Córdova lettering. Also built: the precast and brick wings with ribbon windows, the west lobby glass box, and the connector canopy along the west plaza with its sign. Around the building there are paved plazas (PavingStones136), concrete walks, the west roundabout with its planter, light poles, benches, bike racks and 24 trees. Footprint is OSM way/128488703. Heights come from the photos and the terrain probe.

Reference: 93 Flickr photos (`data/raw/alt-fields-corec/web/flickr-corec/`). I compared against them in three rounds. The curated set is in `reference/alt/cordova/`.

Shots: `cordova-east`, `cordova-se`, `cordova-west`, `cordova-air`, `cordova-far`, `cordova-compare-west` (Flickr fl-029 next to the render).

Gaps: the north and south service elevations are simplified, and the roof equipment is generic.

## Aquatic Center (`hotspots/aquatic.js`)

What was built: the natatorium brick mass and the lower north tier. The tier has dark brick stripes and a light coping. Above the connector canopy is a north ribbon window, and the aquatic entrance has a storefront, two tall narrow windows and a clock. The "BOILERMAKER AQUATIC CENTER" letters sit above the entrance, which has its own white canopy with posts. The west and south walls are brick with precast bands. Footprint is OSM way/128488697, with the north steps merged to match the photos.

Reference: Flickr `purdue aquatic center` (16 photos) and CoRec fl-039, which shows the north entrance under the connector canopy. Three comparison rounds against fl-039. The curated set is in `reference/alt/aquatic/`.

Gaps: no photo shows the south and west elevations, so they are guessed from the aerial. The letter span is approximate.

## Assets

| asset | used for | source | author | licence |
|---|---|---|---|---|
| OpenStreetMap footprints, pitches, tracks, fences, trees | all modules (`hotspots/data/corec-west.json`, `data/raw/alt-fields-corec/osm-north.json`) | https://www.openstreetmap.org (Overpass) | OSM contributors | ODbL 1.0 |
| ESRI World Imagery | reference only (measuring), not shipped | https://services.arcgisonline.com/arcgis/rest/services/World_Imagery/MapServer | Esri, Maxar and others | reference only, needs-clearance |
| PavingStones136 | CoRec plazas (`public/campus/hifi/cordova/plaza-*.jpg`) | https://ambientcg.com/view?id=PavingStones136 | ambientCG (Lennart Demes) | CC0 |
| Concrete044A | CoRec walks (`public/campus/hifi/cordova/walk-*.jpg`) | https://ambientcg.com/view?id=Concrete044A | ambientCG (Lennart Demes) | CC0 |
| bricks085, concrete034 | brick and concrete (shared `pbr()` textures already in the repo) | see `docs/assets.md` | | as recorded there |
| ribbed metal panels | TREC and Hull cladding (`lib/alt-fields-corec-metal.js`) | generated in code | | n/a |
| Hull Field graphics (numbers, P, B1G, AAMB emblem) | `hull-band` | drawn in code from the drone photo | | n/a. The marks belong to Purdue and the Big Ten, so needs-clearance |
| CoRec photos (93) | reference | Flickr, per photo in `reference/alt/cordova/sources.txt` and `data/raw/alt-fields-corec/web/flickr-corec/sources.txt` (e.g. https://www.flickr.com/photos/127125088@N05/15589975381/ aia.columbus, https://www.flickr.com/photos/40960234@N02/8683960758/ Purdue Admissions, PurdueRecWell) | various | all rights reserved, needs-clearance |
| Aquatic Center photos (16) | reference | Flickr, per photo in `reference/alt/aquatic/sources.txt` | various | all rights reserved, needs-clearance |
| TREC photos (19, interior) | reference | Flickr, per photo in `reference/alt/trec/sources.txt` | various | all rights reserved, needs-clearance |
| Hull drone and band building photos | reference | https://www.purdue.edu/bands/facilities/ (https://www.purdue.edu/bands/wp-content/uploads/2023/07/Band-Camp-Hull-scaled.jpg, https://www.purdue.edu/bands/wp-content/uploads/2023/09/DSC_0055-scaled-e1709239222287.jpg) | Purdue Bands & Orchestras | needs-clearance |
| Rankin photos | reference | Flickr `Rankin Track Purdue` (Purdue University account), per photo in `reference/alt/rankin/sources.txt` | Purdue University | all rights reserved, needs-clearance |
