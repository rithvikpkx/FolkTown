# dorms-north (alt/dorms-north)

Owen, Tarkington, Wiley Hall, Wiley Dining Court, Ford Dining Court, Cary Quadrangle, Hawkins Hall and the Purdue Memorial Union with the Union Club Hotel, built to the third-west/WALC bar.

Shared code:
- `hotspots/lib/alt-dorms-north-hall.js` is the Owen/Tarkington/Wiley hall generator. It covers the wings, the stair towers, the lobby links, the centre block, the annexes and the site helpers.
- `hotspots/lib/alt-dorms-north-kit.js` holds the team's site materials, bikes, benches, dumpsters and parked cars.
- Ford, Cary and Wiley Dining build on the G5 kit (`lib/g5-farwest-kit.js`, read only), which supplies walls, windows, bars, roofs and the far buffers.
- Shot poses are in `tools/hifi-poses/alt-dorms-north.json` (prefix `dn-`). Comparison shots are in `docs/alt/shots/dorms-north/`.

Each building has these LOD levels:
- Near: full detail.
- Far: kit F buffers from 250 m, under 5k tris.
- Hidden: beyond 650 m (loader).

## Buildings

All three halls (generator) share the court-side details added after the coordinator's review of the eye-level court:
- A recessed centre entrance on the court face of the centre block, under a precast canopy with downlights, steel posts and a landing slab, and a concrete walk out to the court walks.
- Mulch beds with concrete mowing strips, foundation shrubs and yews either side of the entrance, two benches, a bike-rack pad and a trash can.
- A precast water table at grade along every block, link and annex face, broken at ground-level openings.
- Roof membrane (all team buildings) is light grey with darker lap seams and stains, instead of white.

| id | building | world centre | view (fast travel) | near tris | far tris |
|---|---|---|---|---|---|
| `owen` | Owen Hall | (-562, -552) | (-560, -470) | 42.3k | 262 |
| `tarkington` | Tarkington Hall | (-562, -366) | (-563, -455) | 41.7k | 386 |
| `wiley` | Wiley Hall | (-562, -262) | (-563, -177) | 46.3k | 381 |
| `wiley-dining` | Wiley Dining Court | (-571, -137.5) | (-637, -137.5), yaw -π/2 (from the plaza) | 19.1k | 252 |
| `ford-dining` | Ford Dining Court | (-468, -535) | (-468, -456.5), yaw 0 (from Stadium Avenue) | 15.4k | 604 |
| `cary-quad` | Cary Quadrangle | (-330, -562) | (-329.9, -478), yaw 0 (south lawn, facing the gate tower) | 117.6k | 646 |
| `hawkins` | Hawkins Hall | (205, 497) | (186, 556), yaw -0.42 (from the drop-off drive) | 49.7k | 126 |
| `union` | Purdue Memorial Union + Union Club Hotel (upgraded, default spawn) | (250, 240) | (251, 342), yaw 0 (front lawn, facing the tower) | 84.0k | 306 far + 2,076 always-drawn masses = 2,382 |
| `hilltop` | Hilltop Apartments (32 buildings) | (-615, -835) | (-523, -722), yaw -1.3 | 197.1k (87.9k of it props, mostly cars) | 1,328 |

The kit car (`car()` in `lib/alt-dorms-north-kit.js`) is a detailed procedural sedan: a lower body with a shoulder crease, a greenhouse, trim bumpers and sill, dark wheel arches, 10-sided tyres, 6-sided hubs, mirrors and tail lamps, with a chamfered shoulder, a separate tumblehome greenhouse with lighter tinted glass and painted A/B/C pillars, in glossy paints picked by `carPaint()` (white, silver, grey, black, blue, red, navy, maroon). It is shared by `hilltop`, `wiley-dining` and `hawkins`, which gained tris without any change to their geometry or colliders. Kenney's free car pack returns 403 to scripted downloads, so no external car model is used.

### Wiley Hall (`wiley`)
- **Generator:** the hall generator, as the z-mirror of Tarkington. Footprint: GIS 290, snapped to the shared joint at z -306.66.
- **Building:** the stair flights run south. There are two lobby links: the lobby at z -258.4..-252.4 and the court link at -228..-223.4. Two one-storey annexes face the north lot.
- **Site:**
  - North parking court, shared with Tarkington, with stripes, curbs and dumpsters.
  - Lobby walks with chain posts, a pole light, a trash can and 0.85-scale spruces either side (photo: center entrance).
  - South court walks: the arc and the X crossing toward the dining court, with benches, lamps, picnic tables and a call box.
  - Bike racks on Jischke Drive and the east lawn.
- **Comparison rounds:** lobby (`dn-wiley-photo`), wing stair tower (`dn-wiley-wing`), centre block court face (`dn-wiley-court`, `dn-wiley-entry`), aerial, 400 m, far LOD.
- **Gaps:**
  - The centre-block interior is not modelled, so its doors are solid.
  - The spruces are generic.

### Wiley Dining Court (`wiley-dining`, new)
- **Footprint:** GIS 282. The window positions come from the GIS pier bumps.
- **Walls:** brick with a limestone base, pier bands, frieze and cornice.
- **N and S gable bays:** each has a segmental arched window (four lights under an elliptical arch, a stone arch band and a keystone), tall side windows, and a parapet gable. The gable has stepped shoulders, two stone bands, a vent slot and a finial.
- **West front:**
  - A limestone bow: six piers, five windows and a tall stone frieze.
  - Bronze door sections with sidelights and transoms, and low brick pavilions. The two door pairs either side of the bow stand open (leaves swung out against stone reveals, a stone threshold) into the interior; the water table is cut at the door holes. The E1 south door stays closed.
  - A west parapet gable with the limestone cross ornament (photo: Russell Street gable).
- **East:** a two-height service block with blind limestone panels and a dock with overhead doors.
- **Roofs:** a dark-grey shingle hip ring around a flat mechanical well, gabled N/S/W arms, and rooftop units. The roof material is single-sided (FrontSide) so the arms' undersides don't show through the hall ceiling; the hip-ring quads face up.
- **Site:**
  - A circular brick-paver plaza with a tan border, and tan paver walks to Russell Street.
  - A mulched perennial bed between the west walks, with sedum and grasses.
  - Dark shoebox pole lights, benches, trash cans and a call box.
  - An east lot with parked cars.
  - The court's lawn trees.
- **Comparison rounds:** west plaza (`dn-wdc-west`), south gable (`dn-wdc-south`), NW winter (`dn-wdc-winter`), east dock (`dn-wdc-east`), aerial, 400 m, far LOD.
- **Gaps:**
  - The interior covers the ground floor only (see below); the upper floors and the east block are not modelled.
  - The east block's two heights are inferred from one photo.
  - The roof shingle is a reused CC0 wood-shingle texture tinted dark grey.
  - The cars are low-poly stand-ins.

### Ford Dining Court (`ford-dining`, new)
- **Footprint:** GIS 40 for the east façade and the kitchen block; the hall, crossings, glass wing and sail are laid out from the Esri aerial (0.227 m/px).
- **Hall:** a long gabled dining hall (eave 10 m, ridge 16 m) in a muted multicolour blend tile (`mixTileMat` palette `ford`: red-brown, purple-brown and warm greys, tiles clustered in runs so it reads as tonal variation, not pixel noise), four gablet vents a side, a ridge cap, a hipped north crossing and a hipped south crossing whose valley meets the hall's east slope; a flat strip between them on the east.
- **South gable** (woody86, Scholer): brick parapet gable with a stone T vent, a 2x2 centre window with stone surround, two side windows, stone rake coping, kneelers and a finial; a downspout to the wing roof.
- **Glass wing:** full-height curtain wall on the SE plaza face in dark champagne mullions, two door pairs near the east end, navy planters with palms (Student Life photo), a stone drip, a brick band and coping; the band's fin climbs to the prow; a clerestory monitor over the servery.
- **Sail:** curved brick wall on the west (Catmull-Rom through the aerial edge), limestone base and water table, a limestone band that follows the rising top, a cap, and at the south end a canopy over the recessed glass entrance with downlights; a limestone pier at the prow.
- **East (Beering Drive):** limestone base and cornice, tall slot windows in the GIS pilaster bays; the "FRED AND MARY FORD / DINING COURT" letters on the brick wall at the SE corner.
- **North:** flat kitchen block with a belt course at the wing drip line, the glazed V-notch entrance, tall west windows, a loading dock with two overhead doors, rooftop units and stacks, a brick dumpster enclosure.
- **Site:** brick-paver plaza crossed by concrete bands, the wide walk (OSM cycleway) and the walk hugging the sail, the Stadium Avenue and Beering walks, juniper beds, Purdue lamps, benches, cans, bike racks, the emergency-vehicles sign, campus trees and young trees.
- **Comparison rounds:** SE entrance and letters (`dn-ford-se` vs Student Life), sail and prow (`dn-ford-scholer` vs Scholer), Stadium Avenue (`dn-ford-street` vs woody86), plaza (`dn-ford-plaza`), north entrance (`dn-ford-north`), aerial vs Esri, 400 m, far LOD. Fixes per round: brick darkened twice toward the photos' red-brown, mullions darkened to bronze, glass darkened, blinds off the SE curtain, roof blend muted and clustered, mullions dark bronze (coordinator), the plaza conifer with broken alpha and a young maple removed, letters white and legible, sail tip raised to 12.8 m with a steeper rise, juniper mounds softened, a young tree removed from the Scholer bed, wide walk widened.
- **Gaps:**
  - No interior; the glass is opaque tinted.
  - The north block's elevations are inferred (no photos of the dock side); its rooftop penthouse is not modelled.
  - The west light wells seen in the aerial are not modelled.
  - The sail's top profile is fitted to two photos, not measured.

### Cary Quadrangle (`cary-quad`, upgraded)
- **References:** 34 photos plus the Esri aerial in `reference/alt/cary-quad/`.
- **Gate tower** (same design on both faces, per the frontal and winter photos): regular octagonal turrets with long-and-short limestone quoins on the diagonal faces, quoined window surrounds, string courses and crenellations; a transomed 3-light ground window and a 3-light window above in stone surrounds; a flat limestone bay on a corbel shelf with two 3-light floors, carved lozenge panels, two singles flanking a niche pier and a cornice; the shield and the stepped parapet. Dark glass of its own (`cary_tower_glass`), since the photos show near-black panes.
- **Flanking blocks:** a limestone frontispiece around each sally-port arch (lozenge band, cap, buttresses), a column of 2-light stone-mullioned windows above, quoined outer angles and a crenellated parapet. The arches stay open and walkable.
- **Wings:** mixed red-brown face brick with darker units and header courses (`brickTex`), a multicolour slate blend roof (`mixTileMat` palette `cary`: grey-green, dark green, dull red, purple, charcoal, per the north-gables photo), limestone water table, quoins on the cross-gable bays, copper-green downspouts with heads either side of each bay.
- **Site:** forecourt with a low stone plinth, step and ball-finial piers instead of the old balustrade (photos show none), iron post-and-rail fences and brick planters; Spitzer Court walks redrawn as the figure eight of two elliptical loops seen in the aerial; mulch ribbons and foundation shrubs along the wing faces, cut at doors and bays; bike racks along both walls of the north passage (photo); benches on the court walk.
- **Comparison rounds:** (1) gate tower and forecourt vs the frontal and wide forecourt photos, passage vs the bike-rack photo: tower rebuilt to the photo design, balustrade removed, planting and racks added. (2) tower glass vs photos, wing brick vs the quoin detail photo, north gables vs the Ross-Ade photo: dark tower glass, darker brick, downspouts. (3) aerial vs Esri: court walks changed to two loops, lawn trees kept inside them; room lighting dimmed. Plus 400 m and far LOD (`dn-cary-far`, `dn-cary-farlod`).
- **Gaps:**
  - No interiors; wing doors are solid.
  - The tower's roof between the turrets is a flat grey deck, unverified.
  - Wing cross-gable count follows the old module, not re-measured against the aerial.
  - The diagonal desire path across the east loop (aerial) and the north parking lot are not modelled.

### Hawkins Hall (`hawkins`, new)
- **Facts:** graduate residence, 1968, 430 W. Wood St. OSM way/117396585 (14 levels, 42.7 m, dark grey roof). References: the Purdue Housing hero photo and the Esri aerial in `reference/alt/hawkins/`.
- **Volumes** (g5 kit, ground floor 3.6 m, typical floor 2.72 m, 2.7 m bays):
  - West slab x 181..198.3, z 449.5..496.1: 9 floors plus a louvred top floor, 31.6 m, light membrane roof with condensers and a roof hatch.
  - Core x 198.3..214: 11 floors, 34.9 m, brick penthouse and condensers.
  - East slab x 214..229.2, z 481.3..545.6: 13 floors plus the louvred top floor, 42.5 m, dark roof with exhaust fans.
  - Glass entrance vestibule under the curved concrete canopy (OSM outline) on five flared columns.
- **Facade:** orange-red brick, a precast water table and a ground-floor band, two belts under the louvre floor, brick pilasters at every bay line, two-pane sliders with thick white frames, white pyramid vent hoods on the top floor, secondary doors with hoods at both slab ends, a loading dock on the east slab north face. Shared walls are not drawn.
- **Site:** horseshoe drop-off drive round a lawn island (oak in a mulch ring, a mulch-and-shrub arc on the drive side, a spruce, maple and linden), its arm to the south street, curbs, the concrete walk under the canopy, a service yard with dumpsters, walks to the west and south streets, mulch foundation beds with shrubs and yews, lamps, benches, cans, two bike rows, three cars and a brick monument sign.
- **Comparison rounds:** (1) massing, canopy and drive vs the Housing photo and the aerial. (2) brick lightened to the orange-salmon of the photo, thicker canopy fascia, thicker white window frames, the island given lawn, mulch and shrubs. (3) island shrub scale; all poses re-shot (photo, canopy, west, lot, aerial, 400 m, far LOD).
- **Gaps:** no interiors (doors solid); window layout on the north and back faces follows the bay rule, not measured; only one usable eye-level photo was found.

### Purdue Memorial Union + Union Club Hotel (`union`, upgraded)
- **Scope:** the existing module (`hotspots/union.js`, the default spawn `?at=union`) brought up to the bar. Exterior only in these rounds; the interior is in the next section. The module is not deferred.
- **References:** `reference/hifi-v2/exteriors/union/01-08` and their style sheet, `reference/hifi/union/` (Herzog 2016, Delso DD02/DD33, Amerique, postcards), and a new Esri aerial with a 10 m grid (`reference/alt/union/union-aerial-esri-grid.jpg`).
- **Comparison rounds:**
  1. Against photos 07 and 08: the south-west limestone porch with its balustrade, the pergola and the terrace planters. The north court is now herringbone brick with bollards and café tables, and the rear Great Hall windows are tall gridded units.
  2. Against photo 01 and the aerial: cross gables and dormers on the south roofs, and the east terrace with umbrellas. The site layer (pavers, mulch, curbs, props) is now draped on the terrain. The loader lifts this sprawling module by one median, so the layer is draped against `heightAt - median`, clamped to ±1.5 m. Nothing floats or sinks on the slope.
  3. Against photos 01 and 03 (east wing, front bay, door): east of the tower the hall windows became the real sequence of basement pairs on a limestone base, round-arched three-light windows and small square windows under the eave. The front-high bay gets the same arched windows over a stone base. The main doors are now warm taupe with raised panels, and the step lamps are five-globe candelabra like the real ones.
  4. Coordinator critique, against photos 01, 03, 05 and 06: the Union Club entrance is now a porte-cochère over a cobble drive, with a THE UNION CLUB fascia, lanterns and flags. The brick is a darker tapestry, the stone a grey-buff limestone. The tower parapet is ornate (stone strips and a gablet). The frontispiece is wider, with a wide round-arched door under tracery and panelled leaves.
  5. Coordinator critique round 2 (code only, cut short by the wrap-up): the brick multiplier went from a grey-brown [0.64, 1.15, 1.12] to a warm [1.08, 0.98, 0.8]. The porte-cochère is rebuilt as a projecting gabled brick mass (piers 1.25 m, opening 3.75, limestone frieze 3.75..4.95 with THE UNION CLUB carved on the east and south faces, stone bands at 5.55 and the eave, gable band 8.3, apex 10.3, kneelers, finial), with the flags on the face and the centre pole past the apex. The door leaves have leaded diamond lites. The steps are now 8 risers of 0.125 m with red tread bands, the lower two running across the pedestal fronts. The lumpy blob shrubs are clipped box hedges (bed rows, pergola, pots).
  6. Owner review, 3 Dec (photos 01 and 03):
     - Brick: the multiplier went from [1.08, 0.98, 0.8] to [2.65, 1.85, 1.03]. The noon wall now reads (174, 104, 79) instead of (123, 91, 83), a warm red-orange about 20% lighter. The far-LOD north-wing texture is lifted to match.
     - Main door: the diamond lattice is replaced by square leaded lites (4 × 5 panes under the round head) in light weathered-lead cames, with a raised paint moulding, as in photo 03.
     - Steps: 8 risers with red tread bands (round 2). Each tread now has a bullnose lip, so every riser throws a shadow line. Lawn tufts are cleared off the lower treads.
     - Hedges: clipped box hedges (0.95 m) either side of the flight, each in a mulch bed with a low limestone curb. A pergola post and a café table that stood there were removed.
     - The black slab: it was the shadowed west face of OSM's `se-bay-2` bump (x 273.7..283.4, 4.6 m), which read as a freestanding slab by the umbrellas. The bump is gone. The main south wall now runs straight with its full window rows. The solid and floor use the outline without the bump (`FPS`).
     - The porte-cochère is unchanged.
  7. Tower bands, against Delso DD02: the stone bands are thinner (±0.09 m) and close-set, with a thinner intermediate band 0.6 m above each. Two lower bands at 14.75 and 15.35 m break around the hood of the big south window. The corner piers carry their own staggered bands (14.45 to 19.25 m every 1.2 m). Shot `union-tower`.
  8. Coordinator critique, 4 Dec, and photo 04:
     - Brick: round 6 read too orange and saturated beside the photo. The multiplier went from [2.65, 1.85, 1.03] to [1.45, 0.68, 0.36]. The sunlit tower now reads (138, 77, 66) against the target #8a4a3a (138, 74, 58). The far-LOD north-wing texture follows ([0.75, 0.5, 0.48]).
     - Statue piers: the stacked-box figures are replaced by half-round relief figures built from lathed half-sections (head, neck, shoulders, waist, hem, arms, drapery folds). Each front face carries a man and a woman with joined hands inside a sunk panel with raised margins, as in photo 04. Each outer side face carries one more figure near the front. Shot `union-statue`. About 1.5k tris more.
  9. Coordinator critique, 4 Dec (the close-up brick still read bright orange-red):
     - Brick: the cause was the tint, not the texture. `brick-pmu.jpg` is already brown-red (brick units about (138, 70, 54), grey mortar, mean (128, 79, 66)). The strong per-channel multiplier [1.45, 0.68, 0.36] also dyed the grey mortar orange, so the wall read as one flat orange. The multiplier is now a near-neutral warm lift, [1.3, 1.08, 1.02]: the mortar stays light grey and the texture carries the hue. The sunlit tower reads (128, 88, 83), brown-red by eye beside photo 04 and DD02. The far-LOD texture follows ([1.0, 0.93, 0.9]).
     - West wing (photo 07): the south front west of the tower drops the tall gridded hall windows. It now has 3-light rectangles (2.2 m) at ground level behind the porch, and round-arched 3-light windows (2.4 m, 4.6 to 7.5 m) above the porch roof at a 4.6 m pitch, with the belt at 4.35 m. Shot `union-west`. Photo 07's third row (rectangles above the arches) has no room under the 8.2 m eave.
     - North and east service roofs: limestone coping on the 0.6 m parapets of `east-court-roof`, `east-court-low` and `north-bay`. On the 8.4 m roof, the plain boxes are replaced by two packaged rooftop units (grey-beige casings, louvre bands, dark fan discs in steel rings, steel curbs), a supply duct on stands, a condenser, a roof hatch and three vent stacks. On the 3.4 m pavilion there are two small condensers and vent pipes; on the north bay, an exhaust fan and a hatch. About 3k tris more. All of it is visual only, with no collider change.
  10. Coordinator critique, 5 Dec, from the round 9 side-by-sides:
     - Tower crown (DD02): the many evenly spaced pale stripes are gone. Two thin limestone bands remain (16.25 and 19.85 m), and only those run round the corner piers. Between and below them are patterned brick courses in a darker brick: a projecting soldier course with a dentil row (17.45, 18.65 and 15.3 m, the last broken round the window hood). The tower brick is darker than the wings: a 0.8 vertex tint, and 0.6 for the patterned courses. The crown is stepped: a raised brick parapet with its own coping over the middle 6.4 m of each face. There is a corbel table under the coping and a small finial on every coping step.
     - Main tower window: broader (5.1 m, was 4.2) under a flatter four-centred head (spring 13.6, rise 1.5). Denser tracery: 11 narrow lancets in 3 tiers, with three arched tracery rings in the head. The hood follows the new head. The big window and the 6-light lancet window use a new `glasslit` material that glows warm (emissive 0xffb45e, 0.9) at `tod=sunset` and matches the other glass by day.
     - Entry plinths: the lamp pedestals are now tall square limestone plinths (1.6 × 1.7 m, top 2.25 m with a two-step cap to 2.49 m). Each has a base course, a sunk front panel and a necking band. Behind each plinth the cheek runs back at landing height. The candelabra stand on the plinth centres, raised 0.74 m.
     - West wing third row: kept as a known gap (see Gaps). Raising the 8.2 m eave there would break the continuous slate skirt round the main body.
     - About 8k tris more (76.0k to 84.0k).
- **Shots:** six Union shots, all in-game at `tod=noon`, each a photo beside the in-game shot:
  - `union-photo` (photo 01, round 9), `union-door` (photo 03, round 10), `union-tower` (DD02 beside noon and sunset, round 10), `union-statue` (photo 04, round 9), `union-west` (photo 07, round 9), `union-club` (photo 05).
  - The round-1 `union-far` and `union-porte` and the round-3 `union-aerial` were dropped to stay within six. The porte-cochère is still in `union-club`.
- **Load time** (`SALT=1 WALK=1 tools/alt-world-perf.mjs union`, two runs each on a busy shared machine):
  - Baseline (integration `union.js`): ready 9,358 / 7,229 ms. The union build was under 81 / 26 ms, too small to make the slowest-twelve list.
  - After: ready 9,925 / 6,485 ms, union build 49 / 35 ms.
  - The page is flat within noise. The module costs about 10 to 20 ms more to build.
- **Tris:** 84.0k near (budget 150k). The far LOD is 306 tris plus 2,076 always-drawn masses (roofs, tower, porte-cochère), 2,382 in total, beyond 230 m.
- **Open items (for whoever resumes):**
  - Colliders: solid 0 lost the `se-bay-2` bump. Its bounding box is unchanged, so the existing corrections still match, but the bake needs a refresh for the wall line at x 273.7..283.4.
  - The world's concrete walk south of the steps used to show lawn tufts through it. A `clear` rectangle over the terrace and walk (x 244.2..257.7, z 301.4..308.05) now keeps them off.
- **Gaps:**
  - The statue figures are simplified, stylised forms, not portraits. Their faces and hands are not carved.
  - The west wing has two window rows, not photo 07's three. The top row of rectangles needs the eave raised above 8.2 m, which would break the continuous slate skirt round the main body. This is a known gap (coordinator agreed).
  - The tower's patterned brick is a soldier course and dentils in darker brick, not the real diaper and basket-weave panels. The dusk glow lights the frontispiece windows only; the rest of the Union stays unlit at sunset.
  - The rooftop plant is generic (procedural units placed from the DSM bumps), not a survey of the real equipment.

### PMU interior (`union`, interiors phase)
- **Code:** `hotspots/lib/union-interior.js` (plan, canvas textures, exterior carving helpers), wired in `hotspots/union.js` through the lazy `interior` hook: colliders eager, meshes built on first approach (within 120 m of (242, 288)).
- **Spaces** (main floor 1.0, Atlas −2.8, in the module frame):
  - Main entrance: the middle pair of the frontispiece doors stands open (1.95 × 2.34 m clear) into a short vestibule.
  - Great Hall: warm amber limestone ashlar (4.8 × 2.4 m texture repeat with per-block tone and broad weathering stains, so it does not tile visibly), a three-bay Tudor arcade on the north wall with a stone gallery balustrade above, a cream ceiling with red sunk coffers and gold rosettes on cream beams with a blue and gold strip, three large brass chandeliers (centre 4 m across, sides 2.8 m) under warm tungsten light, stained-glass clerestory lancets, a quarry tile floor in taupe and buff, the campus model case between the US and Indiana flags, eight bronze busts on marble plinths (four at the arcade piers, four at the south end), panelled oak double doors in the side arches and oak benches.
  - Stair hall and gallery behind the arcade: a marble flight up to a landing, twin flights on to the gallery deck at 5.6 (walkable, balustraded round the well), doors east and west.
  - East and West Main Lounges along the south front: carpet with a border, dark oak beams, panelled dado, arched windows, limestone fireplaces, sofa groups (legs, plinth, seat and back cushions, rolled arms) and study tables with lamps.
  - Twin stairs from the hall down to the lower lobby at −2.8 (trophy case on red baize, cork notice boards), and on into the Atlas Family Marketplace: a black open ceiling with joists, exposed ducts and pipes, linear LED pendants over the tables, round light concrete columns, a light grey porcelain tile floor, and nine food-counter storefronts (black bulkhead fascia with a lit sign and a menu screen, glazed backsplash in orange waves or green and white brick, terrazzo counter front with a quartz top and a glass guard: Sol Toro, Aatish, BBQ District, Chef Bill Kim's, Fresh Fare, Pizza & Parm Shop, Sushi Boss, Zen, Starbucks), and café seating (pedestal two- and four-tops with ladder-back chairs).
  - The ballrooms are closed double doors. There is no Stewart tunnel (`stewart.js` untouched).
- **References:** `reference/hifi-v2/interiors/union/` (layout-spec.md, the floor plans, the Wikimedia Great Hall and DD05 photos, the Tipton and Workshop Atlas photos).
- **Perf** (medium, headless, 1280×720): inside, 38 draws, 45.4k tris, 8 lights, 60 fps (after the polish round; before it, 36 draws and 29.2k tris). The interior shows within 18 m of its footprint, or when the front door is in view within 45 m. Otherwise it is hidden, and beyond 120 m it is not built. Outside: from the far lawn (251, 360) and from above (285, +36, 340) the interior is hidden (0 draws, 0 tris). From the near lawn at 31 m with the door in view it shows: up to 36 draws and 29k tris. Against `?interiors=0`, the first `show 30 / see 70` setting cost +38 calls and +32k tris at both of those far poses, so it was tightened. Whole-frame call counts vary by ±150 between runs here (streaming), so they are not compared.
- **Colliders (changed module: `union`):**
  - `union.js` solids[1] was a full-height prism over the whole front flight, which shut the open door. It is now only the top landing (base −1, top 1.0). Indices 0 and 2..8 are unchanged.
  - New kit boxes in `union-interior.js` match the drawn frontispiece: step-height boxes for the flight and landings, the piers, jambs and over-arch, and the plinths and their cheeks.
  - Polish round: the Atlas columns are round (0.6 m square colliders), each café table has a collider, the four new bust plinths and the side-arch door leaves are solid, and the Atlas fireplace lounge and its colliders are gone.
  - `collision-fixes.json` `modules.union` add[0] (a wall at z 301.25..302 across the front) still blocks the door until the next collision audit regenerates the file. The walk-in was tested with `&colfix=0` (index.js then skips the fixes). **For the audit: use `&colfix=0` to see the PMU front door without add[0].** The capsule (r 0.32, h 1.8) walks lawn, steps, landing, door, hall and back, and the plinths and piers block it.
- **Atlas terrain sink:** the flatten polygons reach one terrain cell past the basement walls and stay inside the building footprint. The aerial shots show no pit, halo or floating grass, so the hidden-sink API was not needed.
- **Shots** (`docs/alt/shots/dorms-north/`):
  - Pairs: `int-pmu-hall-sbs` (Great Hall photo vs the hall from the vestibule), `int-pmu-stair-sbs` (DD05 vs the gallery), `int-pmu-atlas-sbs` (Tipton vs Atlas).
  - Eye level: `int-pmu-elounge`, `int-pmu-wlounge`, `int-pmu-lobby`, `int-pmu-atlas`, `int-pmu-atlas-c` (the food counters across the seating).
  - Walk-in: `int-pmu-walk1`, `int-pmu-walk2`, `int-pmu-walk3`.
  - Exterior: `int-pmu-entrance-day`, `int-pmu-entrance-night`, `int-pmu-above` (from above, south-east).
- **Gaps:**
  - The gallery balustrade has plain balusters, not the cast-iron scrollwork in DD05.
  - The furniture is built from kit boxes and cylinders (no GLB). The Atlas vendor signs are lit text panels with generic logos, not the real metal signage, and the menu screens are generic.
  - The kit's `box` puts u up the side faces (sized by the box width), so tiled textures stretch on box sides. The Atlas counter fronts are re-skinned with a metre-scale quad to work round it.
  - The exterior step lamps do not glow at night (exterior module, unchanged).

### Cary Quad interior (`cary-quad`, interiors phase)
- **Code:** `hotspots/lib/cary-interior.js`, wired in `hotspots/cary-quad.js` through the lazy `interior` hook. The colliders load eagerly. The meshes are built on first approach (within 120 m of (−359, −527)).
- **Spaces** (the ground floor of the north range of Cary South, at 1.0 in the module frame, behind the S wing's centre door on the north court):
  - Entrance: the arched door stands open (two leaves swung out flat, 1.94 × 2.35 m clear, a dark tympanum). A paved apron runs out to the court walk. Inside, six steps rise between plastered cheek walls with handrails to the floor at 1.0.
  - Knight Spot grill (west, after the 2007 photo): glossy amber stained concrete with saw-cut arcs; an elliptical honey-wood cloud that vaults from 3.2 m at its red fascia to 3.42 m at the centre, with dark slat reveals every 0.12 m and downlights; a high counter with ten red stools (round seats, tall back pads, thin splayed legs, foot rings) under five pendants; glowing wall discs between the high windows; red glass mosaic columns; round tables with yellow printed tops and thin black chairs (arched back bands, padded pale-yellow seats); the KNIGHT SPOT sign, a Cary poster and a wall TV. Warm khaki walls under warm (0xffc684) light.
  - Lounge (east, after the 2005 photo): a grid acoustic ceiling with cross beams, drum lights and downlights, cream round columns, a ring-pattern carpet with a curving brass edge, a glossy caramel terrazzo floor (roughness 0.1, a fine mottle) with a gold inlay grid, a curved channel-tufted sectional facing a TV, round tables with red-seat black chairs, and a glazed vending room with three machines.
  - Two closed doors (one on the grill's back wall, one in the lounge's east wall).
- **References:** `reference/alt/cary-quad/interior/` (two Purdue News Service photos, `sources.txt`).
- **Perf** (medium, headless, 1280×720): inside, 27 draws, 15.2k tris, 7 lights (after the polish pass; headless is pinned at 30 fps since the d03171c9 merge). Interior meshes cast no sun shadows. The interior shows within 4 m of its footprint, or when the door is in view within 35 m. Outside, it is hidden (0 draws, 0 tris) from above (−330, +40, −560), from the court at 41 m (−354.8, −575) and from the far corner (−329.9, −478). Against `?interiors=0`, the whole-frame calls at those poses are within the ±150 streaming noise.
- **Colliders (changed module: `cary-quad`):**
  - The S wing's west solid (x −373.8..−344.6, z −533.9..−520.3) now starts at 3.6 instead of −2, so the rooms below it can be walked.
  - New: the interior shell walls, floors, lintel and stair steps; the cheek walls; the counter, columns, tables, sectional and vending glass and machines; and the two open door leaves (wood, noNav).
  - navOpen through the door and stairs.
  - The capsule (r 0.32, h 1.8) walks court, door, stairs, grill, lounge, vending room and back out, with collision fixes on. The north walls, the counter and the vending glass block it.
- **Shots** (`docs/alt/shots/dorms-north/`):
  - Pairs: `int-cary-lounge-sbs` (2005 photo), `int-cary-grill-sbs` (2007 photo).
  - Eye level: `int-cary-lounge`, `int-cary-lounge-s`, `int-cary-grill`, `int-cary-grill-w`.
  - Walk-in: `int-cary-walk1`, `int-cary-walk2`, `int-cary-walk3`.
  - Exterior: `int-cary-entrance-day`, `int-cary-entrance-night`, `int-cary-above`.
- **Gaps:**
  - The wall discs sit on tan panels, not dark ones.
  - The counter is straight, not curved.
  - The slat reveals alias into dashes beyond ~8 m (geometry lines, no texture slot left).
  - The sectional is still built from kit boxes.
  - The day panes are blind (no view out).

### Wiley Dining interior (`wiley-dining`, interiors phase)
- **Code:** `hotspots/lib/wiley-interior.js`, wired in `hotspots/wiley-dining.js` through the lazy `interior` hook. The colliders load eagerly. The meshes are built on first approach (within 120 m of (−578, −138.5)).
- **Spaces** (the ground floor behind the bowed west front, floor 0.1 in the module frame, entered by the two open bronze door pairs either side of the bow):
  - Lobby: cream terrazzo, plaster with a honey wainscot, a coffered slat ceiling with an amber bowl chandelier and downlights, the court's name in gold on walnut, paintings, two card-swipe podiums.
  - Bow: five burgundy high-back booths under the tall windows, each with a radial table and an amber mini pendant (after 0510-18).
  - Dining hall (after 0510-17): a sloped honey wood-slat ceiling rising from the walls to a flat well on six tall dark columns, slim dark beams, white cylinder-cluster chandeliers on long rods, brick walls with a stone band, wave carpet under rows of slate tables with honey ladder-back chairs, a cream terrazzo aisle with a wide dark inlay band, brass edge lines and light medallions.
  - The bar (the hall's signature piece, 0510-17): a curved dark-wood bar in two arcs either side of the aisle, with a slate top, a brass foot rail and sixteen tall ladder-back stools with cream seats. Above it hangs a round soffit (cream underside with downlights, a deep cherry fascia with a brass reveal) with twelve mini cylinder pendants over the bar top. West of it, 34 white cylinder pendants hang on long rods at staggered heights (4.3 to 7.5 m). All of these are emissive meshes, with no new lights.
  - Servery (after 0510-03 and -21): curved veneer counters with slate tops, sneeze guards and food pans; a soffit with a red fascia and black station letters (OPEN FLAME and others), amber pendants; a dark terrazzo arc band with a brass line; a back counter with the HEARTH pizza oven and the hooded grill; lattice wallpaper and menu screens.
  - Corners: the CAFFE ORIGINS coffee bar (NE) and drink coolers with a cup counter (SE).
  - Closed doors: two restroom doors (to the pavilions) and steel double doors to the kitchen.
- **References:** `reference/alt/wiley/interior/` (four Scholer Corporation project photos, `sources.txt`).
- **Perf** (medium, headless, 1280×720): inside, 31 draws, 45.2k tris, 8 lights after the polish pass (29 draws and 40.2k tris before it). Interior meshes cast no sun shadows. The interior shows within 4 m of its footprint, or when a door is in view within 35 m. Outside, it is hidden (0 draws, 0 tris) from above (−645, +43.5, −178) and from the far lawn (−652, −108); from the plaza at 24 m it shows through the open doors (29 draws). Against `?interiors=0`, the whole-frame calls at those poses are within the ±150 streaming noise (out-plaza 1270 vs 1044, out-far 864 vs 1083, above 1037 vs 1240).
- **Colliders (changed module: `wiley-dining`):**
  - Exterior solids raised so the rooms below can be walked: the hall now starts at 5.3, the west door block at 4.4, the bow at 4.4 (all were full height).
  - New: the interior shell walls, floors and ceilings; the counters, columns, tables, booths, podiums, coffee bar and coolers; and the four open door leaves (metal, noNav).
  - navOpen through both door pairs.
  - The capsule (r 0.32, h 1.8) walks plaza, N door, lobby, hall aisle, servery, bow, S door and back to the plaza, with collision fixes on. The lobby N wall, a table, the servery counter and the bow wall block it.
- **Shots** (`docs/alt/shots/dorms-north/`):
  - Pairs: `int-wiley-hall-sbs` (0510-17, from the `int-wiley-bar` pose), `int-wiley-servery-sbs` (0510-03), `int-wiley-terrazzo-sbs` (0510-21), `int-wiley-alcove-sbs` (0510-18).
  - Eye level: `int-wiley-hall`, `int-wiley-bar`, `int-wiley-hall-n`, `int-wiley-servery`, `int-wiley-flame`, `int-wiley-alcove`, `int-wiley-lobby`.
  - Walk-in: `int-wiley-walk1`, `int-wiley-walk2`, `int-wiley-walk3`.
  - Exterior: `int-wiley-entrance-day`, `int-wiley-entrance-night`, `int-wiley-above`.
- **Gaps:**
  - The exterior panes are tinted and opaque, so the rooms are seen only through the open doors.
  - The chandeliers are smaller than in the photo, and the booth benches are boxy kit shapes.
  - The bar stands at the servery edge, about 27 m from the west aisle, so it reads small from the lobby end.
  - The upper floors, kitchen and restrooms are not modelled (closed doors).

### Wiley Hall lobby + upper lounge (`wiley`, interiors phase)
- **Code:** `hotspots/lib/wiley-lobby.js`, wired in `hotspots/wiley.js` through the lazy `interior` hook. The colliders load eagerly. The meshes are built on first approach (within 120 m of (−578, −255)). The hall's west lobby storefront becomes enterable through a new opt-in `open` option on `store()` in `lib/alt-dorms-north-hall.js`, passed only for Wiley's west lobby (`S.openLobby`). It removes the vestibule box, splits the glass around the door span and swings the two leaves inward. Owen and Tarkington are unchanged.
- **Spaces:**
  - Lobby: the two-storey west link, floor 0.85 and ceiling 6.5 in the hall frame, entered from the lot up the existing walk and steps. It has terrazzo with a gold P medallion and a dark entrance mat, cream plaster over a teak skirting, and the WILEY HALL board and P shield over a teak front desk with a FRONT DESK sign. Also: brass mailboxes, a cork board with tub chairs, plants, a window bench with a plaid cushion, three white cylinder pendants and downlights. The court wall has the link's windows on both floors.
  - Stair: a straight stair (12 steps) along the court wall to a landing at 2.85, then a doorway into the block.
  - Upper lounge (the block's NW corner, 14.2 × 22 m, ceiling 5.9, after the Exponent photos): blue-grey fleck carpet with gold border bands, a white acoustic tile grid with downlights, and a cream bulkhead over navy window walls (N and W) with daylight panes, pleated curtain stacks and teak window seats with plaid cushions. The E wall is teak with a closed door pair and an Albers-style painting. The S wall is teak with a red feature panel, two event posters and a corridor door.
  - Lounge furniture: plaid sofas round yellow ottomans, navy tub chairs and teak cube tables, a study table with benches, bistro tables with bentwood chairs, a grand piano with its lid propped, and a red drum kit.
- **References:** `reference/alt/wiley/lobby/` (four Purdue Exponent photos: Grilled Cheese Night 2025, Waffle Night 2026 ×2, Halloween 2013) and `reference/alt/wiley/wiley-hall-center-entrance-housing-01.jpg`.
- **Perf** (medium, headless, 1280×720):
  - Inside: 27 draws, 11.9k tris, 8 lights (2 lobby, 6 lounge). Interior meshes cast no shadows.
  - The interior shows within 6 m of its boxes, or when the storefront is in view within 50 m.
  - Hidden (0 draws) from the far lot (−600, −336) and from above (−640, +43.6, −300).
  - Before the interior, the Wiley Hall module was 46.3k tris with 44 near draws.
- **Colliders (changed module: `wiley`):**
  - The west lobby link prism goes. It is replaced by the interior's walls, floor, roof slab, lot wall either side of the door, lintel and the two open leaves.
  - The block prism is split into two prisms, [−566.07, −265.7, −544.05, −217.5] and [−581.1, −242.9, −566.07, −217.5], so the NW corner is the lounge. The lounge has its own walls, floor and ceiling slab.
  - New: the stair (one collider per step), the landing, the desk, the window seats, sofas, ottomans, tables, the piano and the drum kit.
  - navOpen through the storefront door.
  - The capsule (r 0.32, h 1.8) walks lot → storefront → lobby → stair → landing → lounge and back. The desk, the lounge W wall and a sofa block it. ALL OK with collision fixes on and with `&colfix=0`.
- **Shots** (`docs/alt/shots/dorms-north/`):
  - Pairs: `int-wileyhall-lounge-sbs` (Grilled Cheese Night), `int-wileyhall-piano-sbs` (Waffle Night), `int-wileyhall-entrance-sbs` (Housing centre entrance).
  - Eye level: `int-wileyhall-desk`, `int-wileyhall-stair`, `int-wileyhall-in`, `int-wileyhall-lounge`, `int-wileyhall-piano`, `int-wileyhall-sw`.
  - Walk-in: `int-wileyhall-walk1`, `int-wileyhall-walk2`, `int-wileyhall-walk3`.
  - Exterior and night: `int-wileyhall-entrance-day`, `int-wileyhall-entrance-night`, `int-wileyhall-lounge-night`, `int-wileyhall-above`.
- **Polish pass (6 Dec):**
  - Lounge windows: the lounge's block windows are now see-through. A new opt-in hall hook, `S.blockClear(f, a, b)`, is passed only by Wiley, for the N bays from x −581.1 to −566.5 and the W bays. Those bays get clear `cglass` instead of parallax glass, plus holes in the recessed stone backing. The interior's window reveals now run 0.37 m out to that glass, with no daylight pane.
  - The N and W window walls are interior entrances, so the lounge shows from the lot within 50 m. Its stand-in back walls, floor and ceiling in `wiley.js` cover it beyond that.
  - Cost: +1 exterior draw (`cglass`). The interior is unchanged at 27 draws. Owen and Tarkington are unchanged, since their `cglass` buffer stays empty and the kit skips it.
  - Lobby approach: the dark strip in the entrance pair was grass tufts growing through the lobby walk. The halls never passed the loader `noGrass`. `wiley.js` now records every walk and pad it lays, plus the stair footprint, as `noGrass`.
  - Clipped hedges now run either side of the steps. The block-side spruce moves to 0.72 × its offset, because its branches came through the lounge's W windows.
  - No collider changes.
  - Shots: `int-wileyhall-ext-north`, `int-wileyhall-ext-lounge`, `int-wileyhall-windows`, and `int-wileyhall-entrance-day` (retaken).
- **Gaps:**
  - Tarkington and Owen still have no `noGrass` on their walks.
  - The sofas are kit boxes with a canvas plaid, not the real rounded-arm sofas.
  - The ceiling has no supply-air grilles, and the curtains are stacks rather than drawn panels.
  - The upper floors and corridors beyond the lounge doors are not modelled (closed doors).

### Wiley Dining and Cary polish (6 Dec)
- **Wiley Dining:**
  - The cylinder pendant cluster and the bar's mini pendants now have dark top caps, with the wire starting at the cap.
  - New hero pose `int-wiley-bar-hero`: standing at the south end of the bar arc, with the stools and soffit in the foreground.
  - Perf: 31 draws, 47.4k tris.
- **Cary:**
  - The slat cloud moiré is fixed. The slat reveal geometry is gone. A new 256 px `slatTex` (eight 0.12 m honey slats with 22 mm dark reveals, world-UV mapped) carries the reveals, and its mipmaps fade them to plain honey at distance.
  - The lounge carpet is busier, with 260 rings and dots plus 46 concentric ring clusters.
  - The lounge T-bar grid is thinner (14 mm) and off-white (`reveal`) instead of grey aluminium.
  - Perf: 28 draws, 14.5k tris.
  - No collider changes.

### Windsor: Vawter apex lobby and PAV vestibule (6 Dec, `windsor-interior.js`)
- **Vawter lobby**, behind the street door at the apex:
  - a patterned navy carpet (canvas trellis with sprays and rosettes);
  - oak wainscot;
  - a fireplace with a sofa group;
  - the front desk;
  - Tudor lanterns;
  - the back door out to the courtyard.
- **Vestibule** behind the PAV's glazed doors: a small oak-cased room with a menu board, looking back out through the doors.
- **Kit opt-ins** in `alt-dorms-w-tudor.js` (both default off and documented):
  - `S.openDoors` opens the entry and back `tudorDoor`s.
  - `sty.foot` / `sty.footRise` add treads below the broad steps. The street falls about 0.8 m below the old lowest tread at the Vawter door.
- **`windsor.js`** (every edit marked `interior:`):
  - `hv` has `openDoors`, and the entry gets `foot: 3, footRise: 0.2`.
  - The PAV back glazed door is now a transom over an open lower half.
  - The porch opening `K.win` has `cols: 0`, so its back pane no longer hides the doorway.
  - Finish solids are `vawterShell(vRing)`, so the Vawter shell has door gaps and step colliders.
  - afterLift and the service-yard drape are untouched.
- **Warm:** the module opts into `interior.warm`, which pre-draws the canvas textures and pre-builds the materials. This covers Windsor and Vawter, since they share the module.
- **Budgets:** 36 draws and 44.5k tris for the whole Windsor interior. There are 12 light descriptors, and the hifi pool keeps the nearest 8.
- **Shots:** `docs/alt/shots/dorms-north/int-vawter-{ext,entry,fireplace,desk,back,vest,porch}.jpg`.
- **Polish (6 Dec, edits marked `polish:`):**
  - Upholstery: sofas and wingbacks are built from a chamfered-box helper (`rbox`). Each has a skirted base, a framed back with a camel hump, rolled arms and loose seat and back cushions. Wingbacks also get wings.
  - Paintings: three real public-domain T. C. Steele landscapes in one texture (`public/campus/hifi/dn-interiors/windsor-paintings.jpg`). Sources are in `reference/alt/windsor/paintings/sources.txt` and `docs/assets.md`. Two hang on the nave piers and two in the Vawter lobby.
  - Menus: three real-text boards (GRILL/DELI, HOME STYLE/PASTA, SOUP & SALAD/SWEETS) drawn into the atlas, which is now 1024 × 1024. They are on the nave bulkhead screens and the vestibule screen.
  - Vestibule: the open leaves have oak stiles and rails, a raised lower panel and glass in the upper sash with a muntin cross.
  - Colliders are unchanged, so no re-bake is needed. Budgets: 37 draws and 47.5k tris.
  - Build: the module uses the kit's `runPlan` (IN.sync and `?itrace=1` diagnostics). The plan now has 17 slices, because the lobby, the nave furniture and each aisle were split. No step is over 6.4 ms. Frames total 7.6 to 8.8 ms, with 8.7 to 9.3 ms sync and a 7.2 to 8.7 ms `K.finish` tail. The approach A/B against `&interiors=0` (2 runs each) shows no programs from Windsor, and its long frames are at the baseline level.
  - Shots: `int-vawter-sofa.jpg` and `int-windsor-menu.jpg`, plus refreshed `int-vawter-{fireplace,back,vest}.jpg` and `int-windsor-nave.jpg`.

### Earhart Dining Court interior (6 Dec, `earhart-interior.js`)
- **Code:** `hotspots/lib/earhart-interior.js`, wired in `hotspots/earhart.js` (every edit marked `interior:`). Colliders, interiorBoxes, navOpen and the 8 light descriptors come from a dry pass at load; the meshes are built on approach by a sliced plan (16 sections of 0.1 to about 5 ms each, run about 6 ms a frame) behind a promise guard, so leaving and re-entering mid-build cannot start a second build. `interior.warm` draws the six canvas textures and builds the materials ahead of the build frame.
- **Room** (37.4 × 25.5 m, behind the storefront): the 2004 award photo's look.
  - Vinyl floor drawn once over the room: terracotta servery band, sage border, taupe-mauve field, slate band, and an arc in front of the deli.
  - Lay-in acoustic ceiling with troffers. A black fascia carries brushed station signs (GRILL, SOUPER DELI, PIZZA, HOME STYLE, BEVERAGES).
  - The Souper Deli drum is an arc counter with soup kettles under a curved soffit. The grill, pizza and home-style stations are straight maple counters with black granite tops, sneeze glass, food pans and heat lamps. Behind them are back counters, an oven, real-text menu boards, and kitchen doors set in sage and red tile.
  - Salad, beverage and dessert islands. Booths along the glass, 2-tops and 4-tops, maple-cased columns, and a host podium.
  - Two framed public-domain photos of Amelia Earhart with the Electra (`public/campus/hifi/dn-interiors/earhart-photos.jpg`).
- **Vestibule:** both door pairs in the outer front and in the inner screen stand open. Glass is split round the open spans.
- **Kit opt-ins** (default off and documented, so Shreve is unchanged):
  - `K.store` `open` (door centres whose leaves stand open);
  - `inter: null` (no fake room behind the glass);
  - `buildTwin` `cfg.open.store` and `cfg.vest.open`.
- **`earhart.js`:**
  - Eager stand-ins (floor, ceiling, back and end walls) show until the interior builds.
  - The FRONT and VEST solids are replaced by the interior shell colliders: the blocks either side, the glass line, the vestibule sides and front split at the doors, and everything above the ceiling. The lantern solid is clipped to z ≤ 161.
  - `covers` keeps the full footprint for hotspot covers.
- **Budgets:** 22 draws, 29.3k tris, 8 lights. Interior meshes cast no shadows.
- **Perf** (uncapped approach from (-937, 480) to the vestibule, headless, 2 runs per arm, interior on vs `&interiors=0`):
  - Frames over 50 ms: 10 and 9 with the interior on, 9 and 11 with it off. Worst frame 119 and 138 ms on, 96 and 119 ms off. p50 14.3 and 16.0 ms on, 13.4 and 15.8 ms off. p95 33.1 and 34.0 ms on, 30.9 and 33.4 ms off. All the long frames come in the load and streaming phase, away from the build.
  - Build: 250–270 ms over about 12 frames. The sync part is 6–8 ms, and frames in the build window run 18–35 ms. One run had a single 58 ms frame on the build-start frame.
  - The interior adds 2 programs, both `interior_light_pool` (the kit's shared floor-pool material). They compile asynchronously while the interior is hidden, before its first draw.
- **Colliders:** checked with the capsule sim (`moveCapsule`), not `?walk=1`. The route through both vestibule door pairs, the room, and out the other pair passes. Walking into each servery counter, the deli arc, the booths along the glass and the vestibule glass stops at the face. No stale plugs at the opened doors.
- **Shots:** `docs/alt/shots/dorms-north/int-earhart-*.jpg`.
- **Polish (6 Dec, edits marked `polish:`, one kit edit marked `interior:`):**
  - Vestibule soffit z-fight: the kit vestibule ceiling sat at 3.12, the same height as the canopy soffit. With `cfg.vest.open` (Earhart only, the one module with a `vest`) it now sits at 3.105, so Shreve and the other twins are unchanged. The vestibule light disc moved down with it.
  - Floor: the vinyl colours are a step lighter, and roughness went from 0.35 to 0.5. At 0.35 the floor mirrored the dark plenum at grazing angles and read black looking north.
  - Booths: the seat is a bevelled cushion (`rbox`, the chamfered box from windsor-interior.js). The back is a bevelled cushion with a dark tufted seam and a rounded roll under the maple cap, which is raised 30 mm. The booth collider is unchanged.
  - Tables: there are now two long tables (row 176.8 mid room with 8 chairs a side, and row 182.6 by the front seating with 6 a side, on two pedestals), replacing five grid cells. About three in ten of the remaining cells are 2-tops on either axis, and the rest are 4-tops. Every table is nudged off the grid by up to ±0.11 m. Every chair is pulled out and turned a little, and about one in four is pulled well out (0.15 to 0.3 m, up to ±0.45 rad). The jitter comes from its own seeded stream, so the colours and the food are unchanged. The aisles the capsule route uses stay clear.
  - **The table colliders changed, so the Earhart module needs a re-bake.**
  - Build: the module now uses the kit's `runPlan` (IN.sync and `?itrace=1`). No step is over 2.6 ms. Budgets: 22 draws and 30.7k tris.
  - Perf, uncapped approach, 2 runs per arm, on vs `&interiors=0`: the build frame was 35.4 and 33.5 ms, with 6.3 to 6.8 ms sync. Frames over 50 ms: 9 and 9 on, 8 and 8 off, all in the load phase, away from the build. The only programs added are the two shared `interior_light_pool` ones, as before.
  - Capsule route: every pass leg is ok, and every walk-into leg stops at the face.
  - Shots: refreshed `int-earhart-{vest,room}.jpg`, plus a new `int-earhart-booths.jpg`.

### Meredith South lounges (6 Dec, `meredith-south-interior.js`)
- **Code:** `hotspots/lib/meredith-south-interior.js`, wired in `hotspots/meredith-south.js` (every edit marked `interior:`). Colliders, interiorBoxes, navOpen and the 6 light descriptors come from a dry pass at load. The meshes are built on approach by the kit's `runPlan` (10 sections, about 6 ms a frame), behind a promise guard. `interior.warm` draws the canvases and builds the materials first.
- **References:** `reference/alt/meredith-south/ms-13` (kitchen), `ms-14` (study lounge) and `ms-15` (glass-bay lounge).
- **Community kitchen** (ms-13, walkable): you enter it through the storefront door from the north courtyard.
  - Polished concrete floor, a charcoal lay-in ceiling, and a white floating soffit over the island with three bronze open-cube LED pendants.
  - A grey-wood island with a quartz top, waterfall ends and three mesh bar stools.
  - The east wall counter: range, sink, dishwasher and microwave, with a walnut end panel, a tumbling-block backsplash and a steel chimney hood.
  - Two maple cafe tables, a bar-height round table, the round white column and a bulletin board.
- **Study lounge** (ms-14, walkable): you reach it through the door in the partition at its west end.
  - Grey plank carpet, a lay-in ceiling with LED slots and a bulkhead.
  - White T-leg tables with black task chairs, and grey-wood cabinets with a quartz top under a green-framed window into the kitchen.
  - A projection screen between drapes on the First Street windows, a whiteboard and a column.
  - The glass wall to the lobby is see-only (lime and yellow walls, TV, reception counter, bench).
- **Glass-bay lounges** (ms-15), see-only from First Street on six floors: carpet with yellow chevrons, grey club chairs and light-wood drum tables.
- **`meredith-south.js`:**
  - North face of M: a storefront hole with a door bay (`storefrontN`).
  - South face: two clear windows into the study (`clearAt`).
  - GBE glass: clear below the spandrel (`glass(..., {clear})`). A new `clearG` material is used for the clear panes. The GBE prism is replaced by precast quads, so the bays are hollow.
  - Eager stand-ins (walls, ceilings and floors set back behind the interior faces) show until the interior builds.
  - The M footprint solid is replaced by the interior shell, furniture solids and floor boxes. `covers` keeps the full M footprint.
  - Everything else is byte-identical: trees, props, the far group and every other near bucket, so the RNG stream is unchanged. No shared kit was edited.
- **Budgets:** 19 draws, 18.1k tris, 6 lights. Interior meshes cast no shadows.
- **Perf** (uncapped approach from (-772, 30), 148 m out, to the courtyard door, headless; 2 runs per arm, interleaved; interior on with `&itrace=1` vs `&interiors=0`):
  - Build: 127 and 199 ms. The build frame was 16.5 and 34.3 ms, with 6.2 and 9.6 ms of sync work. The longest single plan step was 3.9 ms, and the whole plan is about 6 ms.
  - `warm` (5 steps) had finished before the build both times.
  - Frames over 50 ms: 8 and 3 with the interior on, 2 and 5 with it off. All of them come in the load phase or around Niswonger's `airport_brick` compile, away from the build. p50 was 12.4 and 15.2 ms on, 15.4 and 15.5 ms off; p95 was about 33 ms in all four runs.
  - The interior adds 2 programs, the kit's shared `interior_light_pool`, the same as Earhart. They compile asynchronously while the interior is hidden.
- **Colliders:** checked with the capsule sim (`moveCapsule`). The route goes from the courtyard, through the storefront door and the kitchen, through the partition door and the study, and back out. Every pass leg is ok. Walking into each of these stops at its face: the First Street wall (z 194.15), the study east wall (x −765.5), the lobby glass (x −780.5), the partition from both sides (z 183.65 and 185.18 at the cabinets), the island (x −770.85), the counter (x −768.5), and the storefront from inside (z 174.7) and outside (z 173.65). The door step is 0.02 m.
- **Textures** (CC0, 512², in `public/campus/hifi/dn-interiors/`): `ms-quartz.jpg` (ambientCG Marble012), `ms-greywood.jpg` and `ms-maple.jpg` (Poly Haven oak_veneer_01, greyed and lightened), `ms-carpet.jpg` (ambientCG Carpet012, greyed and multiplied by a drawn plank pattern). Everything else is drawn on canvas in code.
- **Shots:** `docs/alt/shots/dorms-north/int-mersouth-*.jpg`.

### Owen Hall (`owen`): context fixes
The coordinator flagged three objects from a camera at (-520, g+6, -560). That camera is inside the east wing (GIS x -531.6..-519.5), so two of the three are the building seen from within:
- The grey slab at y 11.3 is the east wing's roof seen from below. It is not floating.
- The grey door box at (-535, 4.8, -566) is the lobby vestibule (a 4.2 m recess in the lobby link), seen through the joint where the link meets the wing. From outside it reads as the glazed lobby.
- The tree in the wall was real: the east lobby spruce stood 0.4 m off the wing's inner face. Each lobby spruce now steps in (5.6, 4.8, 4.0 m from the steps) until it is 2 m clear of every volume, or is skipped.
- Checked at noon and with `vex=1.5`: `docs/alt/shots/dorms-north/owen-ctx.jpg` (the flagged view beside the north-lot view after the fix, pose `dn-owen-lot`). The old harness `owen-lobby.jpg` is gone.

### Hilltop Apartments (`hilltop`, new)
- `hotspots/hilltop.js`: 32 OSM buildings in five clusters, typed 1949, 1957 and 1969. Deferred and terrain-aware, with a far swap at 260 m. Fast travel (-523, -722).
- **Reference:** `reference/alt/hilltop/` (the Purdue Housing hero photo and two Esri aerials).
- **Comparison round 1** (hero photo vs `dn-hill-w-street` and `dn-hill-w-cars`; the earlier shots are the r3 set):
  - Brick: the shaded walls read dark grey-brown (60, 51, 53) against the photo's orange-red. The three brick materials are now tinted warm (A 1.9/1.35/1.0, B 1.6/1.25/1.0, C 1.5/1.2/1.0) and read red-orange at noon.
  - Belt course and sills: the `concrete034` map read as dark slate. They are now a flat light limestone (0xe6dcc6).
  - Cars: the box cars are replaced by a lofted sedan (body, greenhouse, roof, pillars, bumpers, capped wheels, lamps), shared with Wiley Dining and Hawkins.
- **Comparison round 2** (coordinator critique, hero photo vs `dn-hill-w-street`, `dn-hill-w-cars` and `dn-hill-w-court`):
  - Roofs: the 1949 type was already flat with the deep white fascia (0.8 m overhang, 0.65 m tall). The 1957 hips stay, because the Esri aerial shows them (coordinator agreed).
  - Entries: the flat white canopy on thin posts stays. The door is now a white panelled leaf with a glazed top and muntin cross. The wide 1949 entries add glazed sidelights in white frames.
  - Windows: white 6-over-6 sash units (two sashes of 3 × 2 lites, meeting rail, white frame) on the limestone sills.
  - Cars: the white boxes are replaced by the detailed kit sedan in a mixed glossy paint palette (see above).
- **Comparison round 3** (coordinator: the near car still read as an olive slab): the car body is chamfered above the shoulder crease. The greenhouse is a separate, narrower volume with tumblehome (0.74 m half-width at the belt, 0.59 at the roof), a raked windscreen and lighter blue-grey glass. Painted A, B and C pillars and a black belt moulding stand proud of the side glass. Olive green and khaki are out of the palette, replaced by navy and maroon. Shot `hilltop-cars` (the hero photo beside the lot, `dn-hill-w-lot`).
- **Comparison round 4** (coordinator: the whites read blue-grey in shade): the fascia, soffit, window frames and doors are warmed slightly in albedo (0xf1ede2, 0xe8e3d6, 0xf3efe3, 0xf6f2e7). They also carry a faint warm emissive bounce term (0x463826), and the limestone a smaller one (0x3a2e1e). Faces lit only by the blue sky now read warm off-white, as in the photo. The kit car hubs drop from metalness 0.8 to 0.35, because they mirrored the lawn and read green.
- **Comparison round 5** (coordinator: the wheels read hexagonal and the body a hard box): the kit car's lower and upper body now taper in plan past |u| 1.85 m, so the four corners round off. The lower body tucks under at the sill, and the bumpers follow the taper. The tyres are 16-sided, in a matte near-black (`carTyre`), with a lighter 12-sided hub disc and a dark centre. The tyres are open inboard and the outer faces are single discs, so each car costs about 100 tris more (Hilltop 184k to 197k, props 87.9k).
- **Shots:** `hilltop-photo` (hero photo beside `dn-hill-w-street`, round 5), `hilltop-cars` (round 3), `hilltop-court` (round 2) (the hero photo beside the inner court) and `hilltop-aerial` (Esri beside `dn-hill-w-air`, taken before the brick tint).
- **Colliders:** unchanged.
- **Gaps:**
  - The warm term is a constant, so the whites read slightly lifted in deep shade (under the canopies, inside the courts). There is no real bounce light.
  - The window glass is dark, so the 6/6 sashes read darker overall than the photo's.
  - There is one eye-level photo, so the 1957 and 1969 types are inferred from the aerial and OSM levels.
  - The cars are procedural, and they make up most of the module's props tris.

### Purdue Village: not modelled
Purdue Village (family housing, opened 1958) closed in December 2022 and has been demolished; the Discovery Park District now covers the site. The coordinator agreed to skip it. The one remaining OSM building, `way/283274993` "Purdue Village Administration Building" at about (-837, 786), stays as world massing with its existing collider.

## Assets

New shipped file: `public/campus/hifi/dn-signage/atlas.webp`, the storefront sign atlas (2048×1024), made by `tools/alt-dorms-north-signs.py`. Every logo in it is a trademark, so the whole atlas is **needs-clearance** whatever the file licence says. The source PNGs are in `data/raw/alt-dorms-north/sign/` (gitignored), and the same list is in its `meta.json`:

| Cell | Source | File licence |
|---|---|---|
| Starbucks | https://en.wikipedia.org/wiki/File:Starbucks_Corporation_Logo_2011.svg | fair use (en.wikipedia), needs-clearance |
| Chipotle | https://en.wikipedia.org/wiki/File:Chipotle_Mexican_Grill_logo.svg | fair use, needs-clearance |
| Panda Express | https://en.wikipedia.org/wiki/File:Panda_Express_logo.svg | fair use, needs-clearance |
| Einstein Bros. Bagels | https://en.wikipedia.org/wiki/File:Einstein_Bros._Bagels_(logo).svg | fair use, needs-clearance |
| Noodles & Company | https://en.wikipedia.org/wiki/File:Noodles_%26_Company_logo.png | fair use, needs-clearance |
| Potbelly | https://en.wikipedia.org/wiki/File:Potbelly_Sandwich_Shop_logo.svg | fair use, needs-clearance |
| Wendy's | https://en.wikipedia.org/wiki/File:Wendy%27s_full_logo_2012.svg | fair use, needs-clearance |
| Jimmy John's | https://en.wikipedia.org/wiki/File:Jimmy_John%27s_(logo).svg | public domain (en.wikipedia), trademark needs-clearance |
| Panera Bread | https://commons.wikimedia.org/wiki/File:Panera_Bread_wordmark.svg | public domain (Commons), trademark needs-clearance |
| Raising Cane's | https://commons.wikimedia.org/wiki/File:Raising_Cane%27s_Chicken_Fingers_logo.svg | public domain (Commons), trademark needs-clearance |
| ampm | https://commons.wikimedia.org/wiki/File:Ampm_storechain_logo.svg | public domain (Commons, Benstown), trademark needs-clearance |
| Target | https://commons.wikimedia.org/wiki/File:Target_logo.svg | public domain (Commons), trademark needs-clearance |
| McDonald's | https://commons.wikimedia.org/wiki/File:McDonald%27s_Golden_Arches.svg | public domain (Commons), trademark needs-clearance |
| Chase | https://commons.wikimedia.org/wiki/File:Chase_logo_2007.svg | public domain (Commons, vector by Closeapple), trademark needs-clearance |
| Speedway | https://commons.wikimedia.org/wiki/File:Speedway_LLC_logo.svg | public domain (Commons), trademark needs-clearance |

Local shop names (Harry's Chocolate Shop, Von's, Mad Mushroom Pizza, Greyhouse Coffee, Fiesta Mexican Grill, Maru Sushi, Triple XXX, Boiler Upcycle, Williamsburg on the Wabash, Leasing) are drawn as text in macOS system fonts from `/System/Library/Fonts/Supplemental/`: Arial Bold, Arial Black, Arial Narrow Bold, Georgia Bold, Futura, Gill Sans, Rockwell and DIN Condensed Bold. The fonts are not shipped, only the rasterised words. The names are trademarks of the shops, so these are needs-clearance too.

The Muinzer Building and the Speedway canopy were traced from Esri World Imagery aerials. They are reference only, not shipped, needs-clearance. The aerial crops are in `.scratch` and are not committed.

Meredith South lounges (`meredith-south-interior.js`): four new shipped textures, all 512×512 in `public/campus/hifi/dn-interiors/`:

| File | Use | Source | Author | Licence |
|---|---|---|---|---|
| `ms-quartz.jpg` | kitchen island and counter tops, study cabinet top | https://ambientcg.com/view?id=Marble012 | ambientCG (Lennart Demes) | CC0 |
| `ms-greywood.jpg` | island, counter and study cabinets (oak, greyscaled) | https://polyhaven.com/a/oak_veneer_01 | Poly Haven | CC0 |
| `ms-maple.jpg` | kitchen cafe and bar tables, drum tables (the same oak, lightened) | https://polyhaven.com/a/oak_veneer_01 | Poly Haven | CC0 |
| `ms-carpet.jpg` | study grey plank carpet (greyscaled, levelled, times a plank pattern drawn with ImageMagick) | https://ambientcg.com/view?id=Carpet012 | ambientCG | CC0 |

The reference photos `ms-13-ground-floor-kitchen-view-north-msktd.jpg`, `ms-14-ground-floor-lounge-ur.jpg` and `ms-15-glassbay-lounge-interior-ur.jpg` are reference only, needs-clearance, and already listed in `reference/alt/meredith-south/sources.txt`. Every other Meredith South interior surface is drawn on a canvas in code.

All other textures are already in the repo and recorded in `docs/assets.md`:
- `hifi/g5-farwest/bricks085`, `concrete034`: ambientCG, CC0.
- `hifi/cary-quad/roof.jpg` and `roof_n.jpg`: Poly Haven `roof_slates_02`, Rob Tuytel, CC0.
- `walk/pavers`, `concrete`, `asphalt` and `grass` albedos: see `docs/assets.md`.
- Mulch and far-LOD facade textures are drawn on a canvas in code.
- PMU interior (`union-interior.js`): every texture (ashlar, quarry tile, coffers, beams, carpet, terrazzo, Atlas floor tile, flags, stained glass, vendor signs, menu screens and backsplashes, notice boards) is drawn on a canvas in code. No new files.
- Cary Quad interior (`cary-interior.js`): the four textures (stained brown concrete, ring carpet, red glass mosaic, and an atlas holding the TV picture, vending fronts, table print, KNIGHT SPOT sign and poster) are drawn on a canvas in code. No new files.
- Wiley Dining interior (`wiley-interior.js`): the four textures (terrazzo, wave carpet, wood slats, and an atlas holding the station signs, paintings, menu screens, swipe screen, cooler, lattice wallpaper, grill backsplash, the court's name and the pizza oven face) are drawn on a canvas in code. The brick reuses the exterior's `bricks085` (ambientCG, CC0). No new files.
- `reference/alt/wiley/interior/wiley-servery-open-flame-scholer-0510-03.jpg`, `wiley-dining-hall-counter-scholer-0510-17.jpg`, `wiley-booth-alcove-scholer-0510-18.jpg` and `wiley-servery-hall-terrazzo-scholer-0510-21.jpg` (http://www.scholer.com/portfolio/education/colleges_universities/pu_wl/wiley_dining.html): Scholer Corporation project photos, reference only, needs-clearance. Details in `reference/alt/wiley/interior/sources.txt`.
- `reference/alt/cary-quad/interior/cary-lounge-award-2005.jpg` (https://www.purdue.edu/uns/images/%2B2005/carylounge-award.jpg) and `cary-knightspot-grill-2007.jpg` (https://www.purdue.edu/uns/images/%2B2007/cary-newgrill.jpg): Purdue News Service photos, reference only, needs-clearance. Details in `reference/alt/cary-quad/interior/sources.txt`.

Reference photographs are used for comparison only and are not shipped. The source URL, author and licence of each are listed per building in:
- Wiley Hall lobby interior (`wiley-lobby.js`): the four textures (fleck carpet, teak veneer, plaid, and an atlas with the paintings, posters, P shields, desk sign, piano keys, mailboxes, cork board and name board) are drawn on a canvas in code. No new files.
- `reference/alt/wiley/lobby/wiley-lobby-grilled-cheese-exponent.jpg`, `wiley-lobby-waffle-band-exponent-2026.jpg`, `wiley-lobby-waffle-group-exponent-2026.jpg` and `wiley-halloween-1-exponent-2013.jpg` (purdueexponent.org multimedia pages): Purdue Exponent staff photos, reference only, needs-clearance. URLs in `reference/alt/wiley/sources.txt`.
- `reference/alt/owen/sources.txt`: Purdue Housing, Purdue Exponent, Esri aerial. All needs-clearance.
- `reference/alt/tarkington/sources.txt`: Purdue Housing, Purdue Exponent, Esri aerial. All needs-clearance.
- `reference/alt/wiley/sources.txt`:
  - Purdue Housing, Scholer Corporation, Purdue News Service, Purdue Exponent, Flickr (sajidmc) and Esri: needs-clearance.
  - Flickr agius: CC BY 2.0.
- `reference/alt/ford/sources.txt`: Scholer Corporation, Flickr (woody86, studentlifeatpurdue), Purdue Exponent, Esri. All needs-clearance.
- `reference/alt/cary-quad/sources.txt`: Purdue Exponent, Flickr, Purdue Housing, Esri. Needs-clearance unless marked otherwise there.
- `reference/alt/hawkins/sources.txt`: Purdue Housing hero photo (housing.purdue.edu) and Esri World Imagery aerial. Both needs-clearance.
- `reference/alt/union/sources.txt`: Esri aerial (needs-clearance) and the repo's existing Union photos: Herzog CC BY 4.0, Delso CC BY-SA 4.0, Amerique CC BY 3.0, Junkyardsparkle postcards public domain, and the Flickr and Street View frames (needs-clearance).
- `reference/alt/hilltop/sources.txt`: Purdue Housing hero photo and two Esri World Imagery aerials. All needs-clearance.
- The Union textures are unchanged and already recorded in `docs/assets.md`. The new door, limestone-base and lamp details reuse existing materials or flat colours.

## Handoff (5 Dec, branch `ojas/dorms-north`)

**State:** every assigned item is done and merged into `ojas/map-refine`, apart from this last round. Union: brick (texture-led brown-red with grey mortar), main door, flight and hedges, the stray slab, statues, west-wing windows, service roofs, tower crown, big window with dusk glow, tall lamp plinths. Hilltop rounds 1 to 4. Purdue Village was skipped (demolished). The porte-cochère (`porte()`) is untouched since the owner approved it.

**Colliders:** no module's colliders changed since 5fc8204. Everything after that is visual only. Solids are footprints, and the steps-and-plinth rectangle is unchanged. `collision-bake.mjs --check` passed against d7e1dae1 after the rebake.

**Hotspots** (id, world centre, near tris, draws):
- union (250, 240): 84.0k, far 2,382
- hilltop (-615, -835): 197k (87.9k props), far 1,328
- owen (-562, -552): 42.3k, 44 draws
- tarkington (-562, -366): 41.7k, 44 draws
- wiley (-562, -262): 46.3k, 44 draws
- wiley-dining (-571, -137.5): 19.1k, 38 draws
- ford-dining (-468, -535): 15.4k, 30 draws
- cary-quad (-330, -562): 117.6k, 29 draws
- hawkins (205, 497): 49.7k, 33 draws

The scene in the team's shots ran at 60 fps, with 320 to 920 draw calls and 1.4 to 2.5M tris.

**How to iterate:**
- Poses: `tools/alt-dorms-north-world-poses.json`.
- Shots: `EXTRA='&tod=noon' OUT=<dir> tools/hifi/ft-lock.sh node tools/alt-dorms-north-world-shots.mjs <poses>`. This prints fps, draw calls and per-hotspot `hotstats`.
- Checks: both `tools/saltline-check.mjs` runs (title and `?walk=1`).
- Useful Union poses: `dn-union-w-tower`, `-door`, `-statue`, `-sw`, `-north`, `-air`. Hilltop: `dn-hill-w-street`, `-court`, `-lot`.

**Open for whoever resumes (in priority order):**
1. Union west wing third window row (needs a local eave lift and a slate skirt break).
2. Real diaper brick panels on the tower crown (a texture or relief).
3. Carved faces and hands on the statue figures.
4. A dusk/night glow for the rest of the Union's windows.
5. A second eye-level Hilltop photo, to check the 1957 and 1969 types.
6. A free low-poly car GLB, if one can be fetched legitimately; it would replace most of Hilltop's 74.8k prop tris.


## Coverage (generic massing → cover kit)

The coverage list in `docs/alt/coverage.md` is built with a shared spec-driven kit: `hotspots/lib/alt-dorms-north-cover.js` (`coverModule`) with polys and heights in `hotspots/data/alt-dorms-north-cover.json`. Each area module lists buildings as specs; parts take a rect or a ring, a roof kind (flat, hip, gable, saw), wall and roof materials, a window rhythm, entries, and optional `lower` (a base-material split), `extra` meshes and `extraSolid` boxes. Solids replace the OSM massing on the same polys.

How to add a building: copy its poly from the data JSON (the key is the OSM way id), take the height from the collider topY, then add a spec to the nearest `dn-cover-*.js` module. Frat houses and small houses should start from the exported `FRAT` spec, which gives brick, a hip roof, a white portico and an entry facing the street (`dir: 'road'`).

### Batch 1

| Building | OSM | Module | Notes |
|---|---|---|---|
| Dudley Hall | way/1383852533 | dn-cover-gateway | 4-floor main block, curtain on S, saw-tooth glass arcade, mech penthouse |
| Bailey Hall | way/332361174 | dn-cover-gateway | hip metal main, flat E wing, S entry bump |
| WL Public Library | way/71497515 | dn-cover-civic | pier bays, curved glass entry, teal strips |
| Margerum City Hall | way/159752237 | dn-cover-civic | brown brick, grouped windows, quoins, stepped pavilion parapets |
| St Thomas Aquinas | way/117396617 | dn-cover-stthomas | nave, narthex, chancel, wings, bell tower (extra solid) |
| FUSE | way/256639574 | dn-cover-fuse | 5 floors, red brick with grey panel bumps, shopfront ground floor on W |

Gaps: the FUSE courtyards, the Library pier caps and the Dudley sunshades are not modelled. Bailey, Dudley and FUSE have only aerial references (Esri), and Commons has no photos of them.

### Batch 2

| Building | OSM | Module | Notes |
|---|---|---|---|
| Hi Vine | way/860826644 | dn-cover-statest | 5 storeys; light panels with brick on the short jogs and a brick base; shops on the S and W faces |
| Granite Student Living | way/301838019 | dn-cover-statest | 5 storeys of tan siding on a 2-storey brick base, grey hip roof |
| Kappa Sigma | way/671108496 | dn-cover-statest | `FRAT`, two hipped wings, portico facing the street |
| Delta Tau Delta | way/860901808 | dn-cover-northrow | Tudor: brick ground storey, stucco with half-timbering above (`timber: true`), three steep gables |
| Our Saviour Lutheran | way/860901797 | dn-cover-northrow | steep gable nave, flat S wing, angled NW narthex, steel cross |

All five have aerial references only. The stray line in the first cv-library shot was not from the cover kit. The camera stood inside a context-massing building at x 547–593, z 281–295, and what showed was the edge of its roof. The library pose has since been moved into the street.

### Batch 3 (`dn-cover-downtown`, West Lafayette village)

Seventeen footprints around State Street between the Vine Street block and the east apartments. Three helper specs in the module cover them:

- `RET(wall, on)`: two- to four-storey brick retail with a cornice, stone lintels and a shopfront on the street face. Used for 116427224, 116427226, 116427249, 71497514, 116427239 (hipped shingle roof), Von's 116427236 (shops on the N face) and 301838021 (one storey, shop on the W face).
- `MID(wall, on)`: mid-rise mixed use, a brick shop base with panel or brick floors above and a flat coping. Used for 302408404 (shops W), 860916350 (shops S), 955677965 and 860910546 (brick, no base split).
- `HOUSE(wall)`: a gabled shingle-roof apartment house with its entry facing the road. Used for 301838016, 71497505, 71497489 (brick base, grey siding), 955889856, 955889857 (blue siding on brick) and 764679346.

Kit changes:

- `clusterR` on `coverModule` (default 110) sets the radius for grouping buildings into one far-LOD cluster. Downtown uses 170, which cut it to 73 draws near and 22 far.
- `sidingTan` is warmer (0xe2ccb2) so it no longer reads olive in shade.

References are aerial only (`reference/alt/downtown`, Esri, about 100 m crops in the side-by-sides). None of these buildings has a free photo, so the walls are generic choices that match the roof colour and type in the aerial.

Shots: cv-statest, cv-vons, cv-midrise, cv-sidest, cv-eastapts, cv-downtown-air. Hotstats: 119213 tris, 627 far, 73 draws, 22 far.

#### Downtown hardscape (batch 4)

The coordinator noticed that downtown State Street read as lawn: grass strips in front of the shops, wooden post-and-rail fences along the curb, and grassed lots. The fences were OSM barriers. They come from `land.json` and are drawn by `env/ctx-landscape.js` (world's layer), not by the cover kit. That layer skips anything inside a module's clear polygons, so the fix sits entirely in the kit:

- `tools/alt-dorms-north-pave.py` writes `hotspots/data/alt-dorms-north-pave.json` from the zone roads, the colliders and the cover data. The script works on a 1.5 m grid.
  - A cell is paved when its nearest cover building belongs to the module and lies within that spec's `paveD`. Retail and mid-rise blocks get 40 m. House specs get 0, so their lawns stay.
  - Paved cells stay clear of every carriageway (OSM width / 2 + 0.35 m) and outside every footprint.
  - Cells within 3.6 m of a road edge or 3 m of a building face are concrete. The rest are asphalt.
  - Cells are merged into rectangles (755 for downtown).
  - The script also places lamps every 26 m and street trees every 13 m along the non-service roads inside the paving. It is needed because the roads layer drops its own furniture inside clear polygons.
  - It also writes thin clear-only strips around the OSM fences at the curb (31 for downtown). Those fences sit on the road edge, outside the paved cells.
- `coverModule({ pave: true })` reads that file. It drapes the rectangles (concrete / asphalt), adds them to `clear` and `noGrass`, adds the fence strips to `clear`, and draws the lamps and trees.
- To regenerate after changing a module's buildings, run `python3 tools/alt-dorms-north-pave.py`. The module list and `paveD` table are at the top of the script.
- The drape uses 3.5 m cells. At 1.5 m the paving alone cost about 150k tris. Downtown hotstats with paving, lamps and trees: 149131 tris (29918 of them paving and props), 627 far, 77 draws, 22 far. Re-shot pair: cv-statest.

### Batch 4 (`dn-cover-northapts`, between Northwestern Ave and Vine St)

| Building | OSM | Spec | Notes |
|---|---|---|---|
| Houses on an L lot | way/860901807 | HOUSE, 2 rects | grey siding and red brick gables |
| One-storey house | way/860901804 | HOUSE, 2 rects | brown brick, 1 floor, low gable |
| U-plan apartments | way/970736949 | APT | brown brick with tan panel bays, flat roof (white in the aerial), S entry |
| Apartments | way/860901802 | APT | red brick, white sash, flat |
| Hall | way/860901801 | hip, clay tile | tan brick, stone surround entry facing Fowler |
| Two-storey block | way/860901803 | APT, 2 floors | brick with grey siding jogs. The aerial is newer than the OSM / lidar and shows a large new block here. The footprint and height follow the collider. |
| Apartments | way/860903232 | APT | grey panels over a brown brick base, rotated plan |
| Two-storey block | way/970736973 | APT, 2 floors | tan brick |
| Chevron house block | way/860826641 | HOUSE, hipish roof | tan siding over brick, next to Bailey Hall |
| Brick house | way/860910542 | `FRAT` | brown brick, hip roof, portico facing the street |

Reference: `reference/alt/northapts` (Esri aerial, x 355–685, z −130..110, 3 px/m). Shots with pairs: cv-fowlerw, cv-fowlermid, cv-fowlere, cv-vinest and cv-diag. I also took in-game poses without pairs (dn-cv-fowlers, dn-cv-chevron, dn-cv-hivines and dn-cv-northapts-air in the poses file) to stay at six pairs per round. Hotstats: 42428 tris, 311 far, 62 draws, 19 far.

With batch 4, every footprint in the dorms-north section of `docs/alt/coverage.md` with z > −140 is covered. The section's z < −140 entries moved to academic-eng.

## Greek row (chapter houses → FRAT variants)

The second coverage list: named fraternity, sorority and co-op houses that were still generic massing, plus the Grant St chapter-house blocks and four houses west of campus. Unnamed single-family houses are left to world's HOUSE upgrade in ctx-massing.

New exports in `hotspots/lib/alt-dorms-north-cover.js`, added after `FRAT` (the `FRAT` spec and its API are unchanged):

- `FRAT_COLONIAL`: brown brick, stone quoins, and a two-storey white pedimented portico (8 m wide, 3 m deep, 4 columns) on the street face.
- `FRAT_TUDOR`: stucco upper floor with dark half-timbering over a 3.6 m brown brick lower storey, steep gable (rise 5 m), three-column window groups, no canopy.
- `FRAT_BLOCK`: three-storey flat-roofed brick block with a stone cornice, a belt course at 3.5 m and a flat-topped columned porch (no pediment).

All of them keep `solidParts: true`, so each part gets its own collider solid. An entry with `dir: 'road'` goes on the face nearest a street. A part can override it with an explicit `dir`.

### Batch 1 (`dn-cover-greek-east`, `dn-cover-greek-pdt`, `dn-cover-greek-west`)

| Building | OSM | Spec | Notes |
|---|---|---|---|
| Phi Delta Theta | way/117396592 | `FRAT_COLONIAL`, 3 parts | two joined three-storey brick ranges under hip roofs and a flat one-storey vestibule on the south. Portico forced to the north face, on State St |
| Triangle Fraternity | way/159752228 | `FRAT_BLOCK` + `FRAT` wing | flat-roofed brick block (white roof in the aerial), two-storey hipped wing to the north-west and a two-storey flat link to the east, porch towards University St |
| Pi Kappa Phi | way/860826643 | `FRAT`, 2 rects | red brick, hip roof, pedimented portico facing Grant St |
| Shoemaker Cooperative | way/860826642 | `FRAT`, tan brick, 2 rotated parts | small two-column portico. The two parts overlap a little and the seam shows as a faint vertical strip |
| Phi Kappa Tau | way/860903228 | `FRAT_TUDOR` | half-timbered upper floor over brick, gable roof |
| Alpha Chi Sigma | way/558268041 | `FRAT`, 3 floors | three-storey red brick, hip roof, portico on the street |

Reference: `reference/alt/greek` (Esri aerials, see `sources.txt`). No free photos of these houses were found. The photo half of the pair uses academic-core's kit photo `reference/alt/cov-greek/01-pi-beta-phi-kit.jpg` (Flickr, needs-clearance) as a stand-in for the colonial look. The Esri aerial is newer than OSM and the lidar here: around Fowler Ave and Northwestern it shows building sites and a large new U-plan block, and the Alpha Chi Sigma lot looks cleared. Footprints and heights follow the collider data. Shots with pairs: gk-east (aerial), gk-pkp (kit photo), gk-pdt (aerial), gk-triangle (aerial). Poses: dn-gk-pdt, dn-gk-pkp, dn-gk-shoe, dn-gk-pkt, dn-gk-acs, dn-gk-triangle, dn-gk-east-air.

Hotstats: greek-east 12305 tris, 132 far, 28 draws, 6 far. greek-pdt 10125 tris, 62 far, 13 draws, 3 far. greek-west 7638 tris, 58 far, 14 draws, 3 far. fps at noon, medium: 52 to 60.

### Batch 2 (`dn-cover-greek-grant`, N Grant St)

The eight large houses along N Grant St between Stadium Ave and Northwestern Ave have no names in OSM. They are treated as chapter houses / large residential, using the FRAT variants.

| Building | OSM | Spec | Notes |
|---|---|---|---|
| Block west of Grant St | way/301932789 | `FRAT_BLOCK` | brown brick, flat, three floors |
| House west of Grant St | way/301932790 | `FRAT` | red brick, hip roof |
| House west of Grant St | way/301932786 | `FRAT_COLONIAL` | rect from the ring, portico on Grant St |
| Two-storey block | way/301932785 | `FRAT_BLOCK`, 2 floors, tan brick, 2 parts | the white flat roof shows in the aerial |
| House east of Grant St | way/301932792 | `FRAT_TUDOR`, rise 3.8 | half-timbered upper floor |
| House east of Grant St | way/301932791 | `FRAT_COLONIAL` | quoins, brown brick |
| House east of Grant St | way/301932793 | `FRAT`, brown brick | hip roof |
| Block east of Grant St | way/301932794 | `FRAT_BLOCK`, red brick | flat porch |

Reference: `reference/alt/greek/grant-aerial-esri.jpg`. Pairs: gk-grant-air (aerial), gk-grant-tudor (academic-core's Tudor kit photo, `reference/alt/cov-greek/02-alpha-xi-delta-tudor.jpg`), gk-grant-colonial (colonial kit photo). Poses: dn-gk-grant-w, dn-gk-grant-sw, dn-gk-grant-e, dn-gk-grant-s, dn-gk-grant-air. Hotstats: 27168 tris, 182 far, 34 draws, 10 far. fps 60.

### Batch 3 (added to `dn-cover-greek-west`)

| Building | OSM | Spec | Notes |
|---|---|---|---|
| Alpha Chi Rho | way/301921258 | `FRAT_TUDOR`, rise 4.2, L plan in 2 parts | dark gable roofs in the aerial, half-timbered upper floor, Russell St |
| Twin Pines Cooperative | way/301934836 | `FRAT`, tan brick, 2 parts | light grey hip roof, two-storey rear wing |
| Chapter house by Russell St | way/301840873 | `FRAT_BLOCK`, red brick | 12.9 m, three floors, flat porch |
| Tall cross-gabled house | way/301934833 | `FRAT_COLONIAL`, 3 floors, rise 5, 3 parts | 16.5 m with roof. Main hipped range, a gabled north wing (top 14.5 m) and a flat one-storey east bay |

Reference: `reference/alt/greek/westc-aerial-esri.jpg` (x −485..−270, z −210..270, 2 px/m). Pairs: gk-westc-air (aerial), gk-acr (Tudor kit photo), gk-833 (colonial kit photo). Poses: dn-gk-acr, dn-gk-twinpines, dn-gk-873, dn-gk-833, dn-gk-westc-air. Hotstats for the whole module (Triangle plus these four): 27196 tris, 226 far, 45 draws, 10 far. fps 60.

With batch 3, every house on the confirmed Greek row list (A, B and the four from C) is built. Not built here: the six Stadium Ave / University St school houses (academic-core), way/970455222 (context), and the unnamed single-family houses (world's HOUSE upgrade).

## West bank riverfront (`dn-cover-riverfront`)

These are the named buildings with x ≥ 1000 on the West Lafayette side of the Wabash. The owner decided nothing east of the river gets detail. academic-eng's `ae-l6-landing` covers the unnamed ways around Wabash Landing, and none of its footprints overlap these.

| Building | OSM | Spec | Notes |
|---|---|---|---|
| Wabash Landing, shopping centre | relation/13928949#1 | 4 parts cut from the ring | NW cinema block (10.6 m, blank faces, tan brick base); one-storey shop row (stucco, shop windows, red awnings) facing the lot; south end with a corner tower; NE tip |
| Wabash Landing, apartments | relation/13928949 | 4 floors | stucco over buff brick |
| Hilton Garden Inn | way/283273587 | 6 floors, `beige` wall, OBB along the long edge | gabled parapets (3 on faces ≥ 30 m, 1 on the short faces), porte-cochère on the west |
| Hampton Inn & Suites | way/555857540 | 5 floors, grey/white panel | canopy on the west |
| Purdue Crew boathouse | way/283273616 | gable, metal roof | beige shed over a 3.9 m brick wainscot, 6 roll-up bays and gable windows on the west gable, 3 bays on the east |
| Better World Market | way/283273618 | gable, metal roof | shop front on the south, green awning |
| JL Records | way/283273619 | gable, grey siding | |
| Levee Laundry & Tan | way/283273600 | one storey, tan brick strip | shop front on the south, 4 awnings |
| CrossFit | way/230052559 | grey panel shed | 3 bays on the east |
| Riverside Skating Center | way/547374963 | 2 hipped parts, brown roof | in the park, no paving |

There is no lidar here. Heights come from storey counts in photos: the skyline photo shows the Hilton at six storeys, beige, with gabled parapets; the boathouse photo shows the shed, the wainscot and the bays; the Wabash Landing photo shows one-storey shop fronts facing the lot. Reference: `reference/alt/wabash-landing` (see `sources.txt`).

Paving: `tools/alt-dorms-north-pave.py` has a new module entry, and its table keys can now be full ids (`relation/…`). A per-module `OPTS` entry (`svc`, `apron`) treats service drives as part of the lot. Service drives get no concrete side strips, and the lot asphalt runs right under the drive (roads.js lifts the road 0.06 m with a polygon offset, the drape sits at 0.03), so no grass seam shows along the cell edges. Building aprons are 2 m here. The downtown output is unchanged.

Pairs: rf-air (Esri aerial), rf-landing (Wabash Landing shop fronts), rf-crew (boathouse), rf-hilton (skyline photo). Poses: dn-rf-landing, dn-rf-hilton, dn-rf-crew, dn-rf-levee, dn-rf-bwm, dn-rf-air, dn-rf-air2. Hotstats: 93045 tris (about 51k of them paving, lamps and trees), 918 far, 104 draws, 18 far. fps 60 at noon.

Wabash Landing plinth (sizing round, 5 Dec): the NE tip part (x ≥ 1114) used to stand its brick base band about 1 m above grade on its low side, because the kit puts the floor at pct(ring, 0.6) + 0.25. A cover part can now set its own floor with `flPct` / `flUp` (in `lib/alt-dorms-north-cover.js`). The part is built at that floor, its buffers are lifted by the difference, and `g` is reduced by the same amount so the roof and the solids top stay at the plan height. The NE tip uses `flPct: 0.15, flUp: 0.05, base: 0.3`. Shot `wl-plinth` (pose dn-wl-plinth, near (1120, 610)). The cinema part to the west still shows about 1.2 m of red base on its low side. That part was out of scope and is left as is.

## Storefront signage (`dn-signage`)

Real shop signs on the State Street, Chauncey and Wabash Landing fronts and on the batch 5 retail below. The coordinator approved lists A to D in `docs/alt/dorms-north-signage-wip.md`. Vienna Coffee House is left out because it has closed. Positions come from OSM POIs (Overpass, 2026-12-05), checked against the frontage in the shots.

How it is built:

- One atlas, `public/campus/hifi/dn-signage/atlas.webp`, 2048×1024, 29 cells on a 128 px quarter grid. Each cell has a 6 px gutter filled by extruding its edge pixels, so mips do not bleed between cells. Wide fronts (Target, Harry's) take two cell widths. Target is the red fascia panel with the bullseye. `mcdsq` (the arches on red, for the pylon) reuses the McDonald's logo. `pole` and `back` are flat grey cells for posts and the backs of slabs. `tools/alt-dorms-north-signs.py` makes it and writes the cell UVs to `data/alt-dorms-north-signs.json`. Chain logos are en.wikipedia or Commons PNG thumbs (listed under Assets). Local names (Harry's, Von's, Mad Mushroom, Greyhouse, Fiesta, Maru, Triple XXX, Boiler Upcycle, Williamsburg, Leasing) are set in macOS system fonts on painted panels.
- Each wall sign is one quad 2 cm proud of the drawn face, 4 cm on The Rise. On cover-kit buildings it sits 14 cm proud and is centred on the shop band (band top g−0.25). Sizes follow real fascia letter heights from the photos: anchors (Harry's, Von's, Target, Triple XXX, McDonald's) are 0.9–1.1 m tall and 4–9 m wide; the others are 0.6–0.9 m. Harry's blade is 2.8 m tall. Faces come from the drawn geometry, not the OSM ring:
  - cover-kit plans exported by `dn-cover-downtown`, `dn-cover-riverfront` and `dn-cover-fringe`;
  - the ctx-massing collider ring, with `topY` and `baseY`, for generic-massing footprints;
  - the ctx-b-rise footprint for Raising Cane's;
  - the Speedway canopy fascia from `CANOPY`.
- A sign on a massing wall is clamped to sit 0.3 m below the wall top, so none pokes above a parapet. McDonald's north sign used to.
- Signs merge into one mesh and one material per block: west, chauncey, village, east, landing, fringe and wburg. Each block hides beyond 330 m. Wall signs have no colliders, because they sit flat on walls that already have them. Two free-standing signs were added in the sizing round. The McDonald's pylon (at (778, 538.3), 8.6 m, a 2.4 m arches panel over a 2.8 × 0.7 m name board) has a pole solid (0.36 m square, metal) in the module's `solids`. The Triple XXX roof sign (8.6 × 1.08 m, two-sided, 2 m above the roof on two posts) is above head height and has no collider.
- Night: `nightSign(m, k)` in `lib/glass.js` adds the atlas as emission scaled by the shared `uKgNight` uniform, with `NIGHT_K` 0.35. A per-vertex `aSignK` attribute multiplies it: 1.7 on the anchor logos (about 0.6 effective), 1 elsewhere. Even the anchors stay below the lit shop windows. It is dim on purpose, because the owner found night too bright before. It shares the KG_NIGHT update, so the time-of-day toggle needs no recompile.
- One more draw comes from a colorWrite-off pump that updates the block uniforms.
- To hide the signs in a pose, set `material.visible = false` on the `dn_signs_*` meshes. Setting `group.visible` does nothing, because the hotspot loader sets it every frame.

| Block | Signs |
|---|---|
| west | Harry's Chocolate Shop (wall sign and blade), Von's, Mad Mushroom, Target ×2 (S and E of the Muinzer Building), Greyhouse Coffee, Einstein Bros., Jimmy John's, Potbelly, Panda Express, ampm, Maru Sushi, Fiesta, Noodles & Company ×2, Chase, Chipotle ×2 |
| chauncey | Raising Cane's (on the spandrel of The Rise podium's west face, toward Chauncey) |
| village | Triple XXX ×2 and roof sign, McDonald's ×2 and pylon |
| east | Starbucks |
| landing | Panera Bread (Wabash Landing tower) |
| fringe | Wendy's ×2, Speedway store, Speedway canopy ×2 fascias, Boiler Upcycle |
| wburg | Williamsburg on the Wabash (clubhouse), Leasing |

Stats: 36 signs, 142 tris (was 70 before the sizing round, because of the slabs and posts), 7 draws plus the pump, 0 missing. The whole-frame renderer counts in the shots move with streaming (±40 calls between identical frames), so the module stats are the reliable before/after number: signage adds at most 7 draws near and none beyond 330 m.

The Muinzer Building (300 W State St, `dn/muinzer` in `dn-cover-downtown`) was added so Target has a real front. It is not in OSM. The footprint is traced from the Esri aerial: the white roof between way/116427249 and Northwestern Ave. It uses `MID` panelWhite, four floors, top 15.3 m, with shops on the S and E faces. The S entry has no canopy, so the TARGET fascia over the door is not hidden. Its collider is drawn like the other cover buildings. The pave table has a matching entry, and only the downtown cells changed.

Poses: dn-sg-chauncey, dn-sg-canes (Cane's moved off the north face, which sits below the State St walk behind trees; it is now on the white spandrel of the west face, 8.3 m above the podium base, seen from Chauncey Ave), dn-sg-village, dn-sg-triple, dn-sg-roof, dn-sg-pylon, dn-sg-target-s, dn-sg-target-e, dn-sg-target, dn-sg-harrys, dn-sg-panera, plus `-off` (signs hidden) and `-night` variants. Night shots use `EXTRA='&tod=night'`. Shots in `docs/alt/shots/dorms-north/`: sg-chauncey (day, night, off), sg-village (Triple XXX and McDonald's corner, day, night, off), sg-roof and sg-pylon (day, night), sg-canes, sg-triple, sg-target (S face, day and night), sg-target-e, sg-harrys (day, night), sg-panera. Known gap: a street tree partly covers Target E from the State St walk.

## Coverage batch 5 (`dn-cover-fringe`, the cheap seven)

| Building | OSM | Spec | Notes |
|---|---|---|---|
| Wendy's | way/116427259 | one storey, tan brick over a dark brick base, brown cornice | shop glass W (lot) and S (street), entry canopies on both |
| Speedway | way/860777066 | one storey, white panel, red cornice band | glass W (pumps) and N; fuel canopy 19×20 m turned 30°, 4.9 m clear, 1 m red and white fascia, two islands with 4 dispensers, recessed lights |
| Boiler Upcycle | way/860684560 | grey metal box, flat roof | glass on the S (lot) face |
| Williamsburg clubhouse | way/283273633 | two storeys, tan siding on a brick base, hipped shingle roof | glass entry with a canopy on the road side |
| Williamsburg leasing | way/349878282 | one storey, tan siding, hipped roof | entry and canopy mid W face |
| Happy Hollow shelter East | way/673013634 | open timber shelter | slab, posts, gabled shingle roof, picnic tables |
| Happy Hollow shelter 1 | way/673008965 | open timber shelter | as above |

The Speedway canopy is not in OSM. It is placed from the Esri aerial: a light gridded square west of the store. The canopy columns and the dispensers are solids, and the deck is above head height. The shelters have no walls, so only the posts are colliders. There are no free photos of any of the seven, so the walls are generic choices that match the roof colour in the aerial.

Hotstats: 6961 tris, 159 far, 59 draws near, 10 far (5 clusters). Adding the Muinzer Building took `dn-cover-downtown` to 155244 tris, 79 draws near and 23 far, 18 buildings. Pose: dn-b2-aerial (shot `docs/alt/shots/dorms-north/b2-aerial.jpg`), plus dn-b2-wendys, -speedway, -upcycle, -wburg, -shelter1 and -shelterE.
