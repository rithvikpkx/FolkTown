# fields-corec: CoRec, Aquatic Center, TREC, Hull, Rankin, NW venues, halls

Team `fields-corec`, branch `alt/fields-corec`. Review shots are in `docs/alt/shots/fields-corec/`. Curated reference photos, each with a `sources.txt`, are in `reference/alt/<id>/`. Raw downloads are in `data/raw/alt-fields-corec/`, which is gitignored.

Stats come from the demo-page renderer (`tools/alt-fields-corec-shots.mjs`). Near and far counts are per module.

## Status

| module | world centre | state | tris near / far | draws near / far | solids |
|---|---|---|---|---|---|
| `cordova` (CoRec) | (−712, −131) | round 5 (wedge prow, west plaza) | 21 063 / 617 | 42 / 12 | 6 |
| `aquatic` (Morgan J. Burke Boilermaker Aquatic Center) | (−778, −92) | merged bb58984 | 7 367 / 228 | 17 / 6 | 5 |
| `trec` (Turf Recreation Exercise Center) | (−864, −136) | round 2 (south end from the drone photo, site) | 7 367 / 228 | | |
| `hull-band` (Hull Marching Band Complex + Hull Field) | (−915, −95) | round 3 (band building 7.4 m, emblem at photo proportions) | 6 313 / 135 | | |
| `rankin` (Rankin Track and Field) | (−730, −346) | round 1 | 11 563 / 261 | | |
| `alexander-field` (Alexander Field) | (−2308, −1155) | round 5 (raised berm, lettering, press box, soffit, belt) | 33 302 / 634 | 44 / 13 | 52 |
| `bittinger` (Bittinger Stadium, softball) | (−2205, −992) | round 1 | 16 674 / 281 | | |
| `folk-field` (Folk Field, soccer) | (−2120, −1170) | round 1 | 11 688 / 220 | | |
| `schwartz-tennis` (Schwartz Tennis Center) | (−2045, −1000) | round 1 | 9 486 / 152 | 41 / 13 | 26 |
| `krach` (Krach Leadership Center) | (−607, −30) | round 2 (two-slot stack, cornice, storefront) | 25 341 / 56 | 37 / 4 | 1 |
| halls (tss, honors, frieda-parker) | | predecessor rounds | | | |

## Alexander Field (`hotspots/alexander-field.js`)

What was built: the brick grandstand with its clock tower rotunda and the wide twin entrance stairs. The stairs have a landing, cheek walls and handrails. The ribbon windows have four lights per façade bay. The canopy over the press box is deep: a 1.5 m fascia box, a soffit and purlins on tapered steel cantilever girders with struts. Also built: chairback seating (13 160 chairs, instanced), dugouts, the outfield wall with its 340 and 368 marks, the videoboard, light towers and bullpens. The turf is mowed in contrasting stripes, with a black "Purdue" script behind home plate and gold P panels on the wall. The 87 trees are summer green (oak, maple and linden set explicitly, so the late season does not turn them orange). The travel view is on the entrance plaza at (−2370.5, −1077.5), facing the clock tower, and the travel test confirms it is walkable. The far LOD is 614 tris.

Round 3 (aerial fill, from photos 07 and 13 and the ESRI aerial): the LF lawn berm now slopes from 0.05 m at the foul wall to 1.15 m, with a 2 m walk along the clubhouse. It has a walk-mode `floor` hook, so players walk up it instead of sinking. Behind CF there is now a 28 × 10 m black batter's eye on seven steel posts with back braces, and a light concrete service apron runs from the videoboard round the RF wall to the SE walk. The LF bullpen has a bench shelter, and the south walk now reaches the site edge. 13 more trees stand beyond the LF/LCF wall and along the SE walk (100 in total). The parking lot west of the clubhouse is outside SITE and is drawn by the base map, so I left it alone. Near 33 302 tris, far 634.

Round 4 (coordinator critique of round 3): along the berm (z −1173 to the LF foul pole) the 3B foul wall is now a knee-high (0.78 m) pale precast wall with a coping and no fence, as in photo 13; the brick wall and black rail stay only along the 3B bleachers. The bleachers already run continuously from the main stand past the 3B bag (z −1147.8) to z −1170, where the berm begins. The outfield tree belt is now a mixed woodland edge: irregular spacing, gaps, spruce clumps, big oaks over small pears, lindens, maples and locusts, scale 0.6 to 1.55. The berm and aerial comparisons are now in-game renders (walk mode, `tools/hifi/afc-world-shots.mjs` with `&at=alexander-field`, poses in `tools/hifi/afc-world-poses.json`).

Round 5 (coordinator critique of round 4): the berm now climbs from 0.25 m at the back of the knee-high wall (about 0.5 m of the wall's back still shows, where people sit in photo 13) to 1.7 m at mid-slope and a 1.9 m crest, then drops steeply to the clubhouse walk, so from the berm you look down over the wall onto the field (walk-mode floor follows the same profile). The press-level fascia band between the box glazing and the canopy carries white bold sans "ALEXANDER FIELD" lettering centred on the main block (photos 02, 13, 14). The press box glass is a lighter blue-grey with open blinds so it reads lit, and the canopy soffit is pale grey with a little self-light, so it stays pale under the backlit afternoon sun. The outfield tree belt is five staggered rows with clumps and gaps. The yellow-green glitter patch SW of the grandstand in the round 4 aerial was the game's camera-following grass tufts (`campus/vegetation.js`, about 22 m round the player) at the `&at=alexander-field` spawn on the entrance plaza, seen from the detached shot camera; it is not part of the module, and aerial shot poses now hide `campus_grass`.

Reference: 18 photos in `reference/alt/alexander-field/` (see `sources.txt` and `facts.md`).

Shots: `alexander-field-compare-entrance` (eye level, photo 05), `-compare-canopy` (photo 14 next to an in-game shot from the infield: lettering, glazing, soffit), `-compare-home`, `-compare-berm` (photo 13, in game from the berm), `-cf-eye` (batter's eye and videoboard from CF), `-air`.

Gaps: the clock tower's metal spire cap and the P clock face are simplified. The chairs are one colour, and the berm has no people or blankets. The batter's eye has no dark P, and the service apron is bare (no carts or equipment).

## CoRec (`hotspots/cordova.js`)

What was built: the east glass box with its folded wedge roof, the climbing wall and the visible interior (parallax rooms and floor slabs behind the curtain wall). The east sign canopy carries the France A. Córdova lettering. Also built: the precast and brick wings with ribbon windows, the west lobby glass box, and the connector canopy along the west plaza with its sign. Around the building there are paved plazas (PavingStones136), concrete walks, the west roundabout with its planter, light poles, benches, bike racks and 24 trees. Footprint is OSM way/128488703. Heights come from the photos and the terrain probe.

Reference: 93 Flickr photos (`data/raw/alt-fields-corec/web/flickr-corec/`). I compared against them in three rounds. The curated set is in `reference/alt/cordova/`.

Shots: `cordova-east`, `cordova-se`, `cordova-west`, `cordova-air`, `cordova-far`, `cordova-compare-west` (Flickr fl-029 next to the round 4 render).

Round 4 (west entrance, from fl-029): the lobby box is now a cantilevered white picture-frame prow (deep white fascia, soffit and returns) over a two-storey curtain wall. W1 has white mullions under a deep fascia. The brick faces of the south zone facing the west plaza have a clerestory band. The plaza trees are explicit summer species (oak, maple, linden), so no late-season orange.

Round 5 (coordinator critique of round 4): the prow is now a sharp wedge. Its white frame rakes up from 15.8 m at the south jamb to an 18.7 m point at the north end, and in plan it projects 2.6 m at the south top and 5.4 m at the north point, with the bottom slab and the angled glass plane following (1.6 to 3.2 m, 1.2 to 2.6 m). The curtain glass runs full height to the frame head on that angled plane, with white fins and transoms, a raked ceiling inside the cantilever and edge trims on the jambs. The west plaza is pale grey concrete slabs, including the strip under the connector canopy up to the Aquatic Center wall, and two long bench planters with junipers face the canopy (fl-029). The plaza shots load `cordova,aquatic` together: the lawn in the round 4 foreground was the demo page's stand-in ground where the Aquatic Center was not loaded.

Shots (round 5): `cordova-compare-west` (fl-029 next to `cor-wnw`), `cordova-west-eye` (eye level by the planters).

Gaps: the north and south service elevations are simplified, and the roof equipment is generic. The grey volume behind the prow is plainer than the photo.

## Schwartz Tennis Center (`hotspots/schwartz-tennis.js`, new)

What was built: the indoor hall (95.6 × 41.7 m, OSM way/283069991), a low gable with a light grey standing-seam roof, ridge vents, and light grey vertical-ribbed panels down to a concrete curb, with slim pilasters, wall-pack lights and exit doors. The west service annex is dark metal with a flat roof. The SE entrance block is two-storey red brick with cast-stone bands, a storefront under a canopy, "PURDUE TENNIS" letters and a gold P. A gold P and the centre's name sit on the east gable, and a flag pole stands by the entrance. Outside are 12 courts in two banks of 3 + 3 either side of a central walk. The courts are charcoal in a light grey surround with white lines and nets, and each has player benches and a scoreboard. Each block has black chain link with a black windscreen printed with white P logos, and "BOILERMAKERS" runs on the north fence. Eight twin-head light poles stand on the outer edges. Along the hall's south side is a beige concrete terrace with two aluminium bleacher sets with guard rails, plus courtside benches, the east entrance plaza, racks, lamps, planting beds, the service shed north of the hall, and 13 trees. The far LOD is 152 tris.

Reference: purduesports photo 02 (outdoor courts from the bleachers), the 2005 architect's rendering, the ESRI aerial and OSM. See `reference/alt/schwartz-tennis/` (facts.md, sources.txt).

Shots: `schwartz-tennis-compare-bleachers` (photo 02 vs render), `-air`, `-eye` (eye level on the terrace).

Round 2: a near tree belt inside the module, so the horizon past the fences is not empty: a dense line along the west edge (x −2109, every 6.2 m), one along the south edge (z −929, every 6.8 m) and a looser one along the east edge, all explicit summer species at varied scale. The fields beyond are context's.

Gaps: no photo of the entrance block or the gables was found, so those follow the 2005 rendering. The annex colour is a guess from the aerial. The view is (−1995, −1006). The travel menu already has a `schwartz-tennis` PLACES entry, and the module's `view` (with `label` and `category: 'Athletics & Rec'`) supersedes it, so `travel-menu.js` is not edited on this branch.

## Krach Leadership Center (`hotspots/krach.js`)

Round 2 (coordinator critique): the signature window stack on the west face is split by a 0.52 m precast pier into two vertical glass slots, wide and narrow. A thin limestone cornice (0.28 m slab projecting 0.5 m, frieze band, lip) replaces the heavy precast cornice on every face. The glass storefront now runs the whole Third Street frontage with two door sets, and the street trees are linden and oak (summer green, no orange blobs).

Reference: Sasaki photos in `reference/alt/krach/`. Shots: `krach-compare` (corner photo vs render), `krach-corner`, `krach-stair`, `krach-air`, `krach-windsor`, `krach-north`.

Gaps: the far LOD is a 56-tri box. The lobby interior behind the storefront is a parallax room.

## Aquatic Center (`hotspots/aquatic.js`)

What was built: the natatorium brick mass and the lower north tier. The tier has dark brick stripes and a light coping. Above the connector canopy is a north ribbon window, and the aquatic entrance has a storefront, two tall narrow windows and a clock. The "BOILERMAKER AQUATIC CENTER" letters sit above the entrance, which has its own white canopy with posts. The west and south walls are brick with precast bands. Footprint is OSM way/128488697, with the north steps merged to match the photos.

Reference: Flickr `purdue aquatic center` (16 photos) and CoRec fl-039, which shows the north entrance under the connector canopy. Three comparison rounds against fl-039. The curated set is in `reference/alt/aquatic/`.

Gaps: no photo shows the south and west elevations, so they are guessed from the aerial. The letter span is approximate.

## TREC (`hotspots/trec.js`)

What was built: the pre-engineered hall on the OSM ring (way/283275002) with the LiDAR eave and ridge (10.5 / 14.3 m): white standing-seam gable roof with gutters, ridge cap and exhaust fans, cream ribbed wall panels over a brick wainscot with a cast-stone cap, white downspouts at every other frame line, a row of small high windows along both long sides, gable louvres, and the glazed NE vestibule toward the CoRec. The two sand volleyball courts east of it have timber edging, blue tapes, posts and nets.

Round 2 (drone photo `web/hull/001.jpg`, ESRI ortho): the end walls were swapped in round 1. The south gable (facing Hull Field and the band building) now has only its three high windows over plain brick, as in the drone photo, and the roll-up door, man doors and concrete apron are on the north end. Along the south end west of the band building there is now a gravel strip at the wall base, a row of about fourteen bikes at staple racks, a black dumpster and an orange scissor lift at the west corner, and a tall lot light at the band building's NW corner. A gravel strip runs along the west wall, with a walk behind a grass strip; an east walk runs from the vestibule door down to the band building corner, with a short light on it. Three trees (linden, maple, oak) stand between the east walk and the courts. The module now uses the team hall kit (`lib/alt-fields-corec-halls.js`) for the bikes.

Reference: the Purdue Bands drone photo (south end and west wall from the air), 19 Flickr interior photos (`reference/alt/trec/`), ESRI ortho, LiDAR.

Shots: `trec-compare-south` (drone photo crop next to an in-game drone view), `trec-sw` (eye level from Hull Field), `trec-air`.

Gaps: the north end and east wall have no close photo, so their doors are guessed. The bikes are one generic model. Interior not built (exteriors only).

## Hull Field and the band building (`hotspots/hull-band.js`)

What was built: the asphalt practice field on OSM way/301911804 with college lines, hash marks, numbers with arrows, the gold midfield P and two B1G logos; light concrete walks on the west and north; three director towers clad in dark perforated panels (the centre one under a yellow roof) and the podium scaffold by the tennis fence; the four green tennis courts and the sand volleyball court to the north; the band equipment trailer at the NW corner; chain link and two lot lights along the east edge; and the charcoal ribbed band building (way/1167600633) with its light band, roll-up door and white double doors on the west face (photo 003).

Round 2 (coordinator: the band building showed no logo, drone photo `web/hull/001.jpg`): the field graphics and the emblem used alpha test, so their mipmapped alpha fell under the cutoff and they vanished beyond about 40 m. They now blend, with a 0.04 cutoff that discards the empty texels (blending alone left a dark plate behind the emblem). The emblem itself is redrawn from a crop of the drone photo: white PURDUE over the flag shield, the gold elliptical swoosh, the gold "All-American" script and MARCHING BAND, about 6.4 × 3.7 m, a third of the way along the south face from the west corner, with the light band stopping at it. The south face lost its guessed doors (the photo shows a plain wall). The field numbers are bolder and 30% larger, the walks use the light shared concrete texture instead of the dark one, seven big trees (oak, maple, linden) stand along the west edge, the director towers have ladders instead of floating stair treads, and the trailer now stands on round tandem wheels and landing legs with ribbed sides.

Reference: the Purdue Bands drone photo (field, towers, band building south face and emblem) and photo 003 (band building west face close up), ESRI ortho.

Round 3 (coordinator: the building at TREC's south end lacked its Purdue sign): measured off the full 2560 px drone photo, the band building is much lower than rounds 1 and 2 had it. The light band (4.3 to 5.05 m in photo 003) sits about 65% up the south and west faces, so the wall is 7.4 m (OSM says two levels); the old 12 m came from LiDAR, which predates the 2023 building, and it made the band building tower over TREC's eave where the photo shows its roof just above TREC's brick. The rooftop units are gone (the photo shows a clean membrane). The emblem is redrawn at the photo's proportions and position: 5.4 × 3.4 m, centred 4.3 m in from the SW corner, the big white italic PURDUE just above the light band, the flag shield starting at the band's top, a gold crescent swoosh opening right, gold "All-American" script with a dark keyline across the shield, and MARCHING BAND below.

Shots: `hull-band-compare-emblem` (drone crops next to in-game views: the emblem face from the SW, and TREC's south end from the field), `trec-compare-south`.

Gaps: the emblem is drawn, not the official artwork. The building height (7.4 m) is measured off the drone photo's proportions, not surveyed. The parking lot and white trailers east of the fence are outside the module. The director towers' cladding is a flat translucent panel.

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
| Schwartz Tennis Center photo 02 | reference | https://purduesports.com/facilities/schwartz-tennis-center (image https://storage.googleapis.com/purduesports-com-prod/2025/07/03/ZUcg3RNiNpb7NCo7EntHcCnpTGCElMF3BQImH8OO.jpg) | Purdue Athletics | all rights reserved, needs-clearance |
| Schwartz Tennis Center 2005 rendering | reference | https://www.purdue.edu/uns/x/2007a/070510BurkeTennis.html | Purdue University News Service | needs-clearance |
| Schwartz windscreen P logos, BOILERMAKERS, PURDUE TENNIS letters, US flag | `schwartz-tennis` | drawn in code (canvas) | | n/a. Purdue marks, so needs-clearance |
| Rankin photos | reference | Flickr `Rankin Track Purdue` (Purdue University account), per photo in `reference/alt/rankin/sources.txt` | Purdue University | all rights reserved, needs-clearance |
