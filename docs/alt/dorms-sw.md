# dorms-sw: southwest residence halls (exteriors)

Branch `alt/dorms-sw`. The modules live in `packages/saltline/src/campus/hotspots/` and the loader picks them up automatically. Each one has a far LOD, solids and a `view`.

| id | building(s) | world centre [x, z] | view | tris near / far | draws near / far | status |
|---|---|---|---|---|---|---|
| `hillenbrand` | Hillenbrand Hall + Hillenbrand Dining Court | [-1066, 66] | (-1050.3, 4), looking north up the entrance walk | 74.6k / 681 | 33 / 10 | shipped |
| `south-hall` | South Hall (2026) | [-1068, 150] | courtyard | 53.1k / 93 | 32 / 6 | shipped |
| `earhart` | Earhart Hall + Earhart Dining Court | [-922, 162] | (-937, 211), looking north at the statue plaza | 43.1k / 176 | 32 / 16 | shipped |
| `shreve` | Shreve Hall | [-922, 55] | (-925, 2), looking south across the front lawn | 44.6k / 184 | 31 / 15 | shipped |
| `harrison` | Harrison Hall | [-1075, 248] | (-1012, 248), looking west at the commons screen | 53.6k / 210 | 33 / 16 | shipped |
| `mccutcheon` | McCutcheon Hall | [-1185, 249] | (-1250, 249), looking east at the commons screen | 60.3k / 210 | 33 / 16 | shipped |

The team's texture folder `public/campus/hifi/alt-dorms-sw/` holds 2.6 MB in total. Every other texture is drawn on a canvas at load time.

## Shared code

- `hotspots/lib/alt-dorms-sw-kit.js` is the kit. It builds walls with real window holes and reveals, a glass atlas with interior variety, storefronts, roofs with parapets and rooftop units, stalls, cars, lamps, bike racks, hedges, beds, `ringPlaza` paver annuli, far-LOD materials and `finish()`.
- `hotspots/lib/alt-dorms-sw-site-hill.js` and `-site-es.js` hold the OSM and ortho site data: walks, parking, trees, bikes and misc.
- `hotspots/lib/alt-dorms-sw-es.js` holds `buildTwin()`, the builder shared by the 1950s twins Earhart and Shreve.
- No module lays a lawn plane over its whole pad: the shared terrain grass shows through the flattened pad, so each site blends into the world grass with no hard square edge (coordinator critique, 2 Dec). Walks, plazas, lots and beds sit on top. Shreve onwards add `siteKit().lawns()`: textured, mottled lawns only on the OSM grass areas between walks (`K.lawnPoly`), coloured to sit on the world grass.
- `tools/alt-dorms-sw/world-shots.mjs` (team copy of `tools/alt-world-shots.mjs`, poses in `world-poses.json`) takes walk-mode shots; a pose's `at` fast-travels there first, because hotspots far from the spawn are hidden.
- `tools/alt-dorms-sw/` holds the data scripts. They handle the OSM parse, ring heights from LiDAR, ortho crops, site export, reference sheets and photo|render pairs (`pair.py`).
- `tools/hifi-poses/alt-dorms-sw.json` holds the shot poses.

## Hillenbrand Hall + Dining Court (`hillenbrand`)

**What was built**
- Three 8- to 10-storey brick slabs on the real OSM footprint (way/128487952 plus parts). Heights come from LiDAR.
- Paired windows with uniform glass, faint soldier courses, and a parapet with coping and rooftop units.
- Low base blocks in striped brick, with leaded diamond-lattice glazing and green standing-seam mansard octagons topped by clerestory lanterns.
- The HILLENBRAND HALL sign, set over a dark bronze storefront entry.
- Round brick planters with flowers, ringed by concentric concrete pavers (`ringPlaza`), and two limestone bollards.
- The Dining Court, with its sign, a wide storefront and a grey paver plaza with tables.

**Grounds:** OSM walks, the asphalt service yard with dumpsters, 19 lantern lamps, 82 trees from the ortho, shrub beds, benches and bike racks.

**References:** `reference/alt/hillenbrand/` (14 photos). Pairs are in `docs/alt/shots/dorms-sw/hl-*.jpg`.

**Gaps**
- The brick still reads a little more orange than the photos in direct sun.
- The octagon lanterns are simplified.
- There are no interior lights at night.
- Trees are generic species.

**Polish (coordinator critique, 2 Dec):**
- The octagon ground floors are now continuous dark storefront glazing with thin bronze mullions (`darkStore`). The low blocks keep the leaded lattice.
- The tower brick is darker and browner. Windows are larger and sit in recessed vertical channels with precast sills. The parapets step up at the corners.

## South Hall (`south-hall`)

**What was built**
- An 8-storey brick and white precast block, 26.3 m to the parapet, on way/1558636642.
- Glass corner stair and lounge stacks, and a ground-floor storefront with canopy.
- The SOUTH HALL monument sign.
- The courtyard, with seating and planting.

**References:** `reference/alt/south-hall/` (8 photos). Pairs are in `docs/alt/shots/dorms-sw/sh-*.jpg`.

**Gaps**
- The precast panel jointing is coarser than the real building.
- The courtyard furniture is simplified.

**Polish (2 Dec):** a larger paver plaza, 9 café tables with yellow and black chairs and umbrellas, 7 young street trees with grates, and white panel stair cores lifted so they read as in the photo.

## Earhart Hall + Dining Court (`earhart`)

**What was built**
- Two 8-storey brick slabs (the 1950s Earhart and Shreve twin pattern, via `buildTwin()` in `lib/alt-dorms-sw-es.js`) on the OSM footprints, with heights from LiDAR.
- Vertical window strips with mauve spandrel panels, a limestone base, rooftop penthouses and coping.
- The low dining wing with the EARHART DINING COURT fascia, a deep flat canopy on square columns, and a glazed storefront.
- The Amelia Earhart statue plaza: a round paver plaza, a limestone plinth and a bronze figure holding a propeller. The figure is procedural, built from smooth swept profiles.
- Parking lot with poles, service dock, lamps, trees, shrub beds and benches.

**References:** `reference/alt/earhart/` (12 photos, sources in `sources.txt`). Pairs are in `docs/alt/shots/dorms-sw/ea-*.jpg`.

**Gaps**
- The front edge of the dining wing is simplified to a straight line at z 187.1.
- There are no photos of the rear dock, so it is generic.
- The statue is a procedural stand-in, not a scan.

**Polish (2 Dec):** the plaza is now paved concrete right to the doors over the paver ring, with low limestone planter walls and shrubs either side. The statue drum is 1.64 m across and 1.0 m tall with a tapered lip, a base ring and a bronze inscription plaque (AMELIA EARHART / 1897 - 1937); the figure stands on a 0.2 m bronze base above it.

## Shreve Hall (`shreve`)

**What was built**
- Earhart's twin, mirrored (`buildTwin()`): two 8-storey brick slabs (20.7 m, LiDAR) with full-height window strips over pale mauve-grey spandrels, limestone base storey, ribbed penthouses (25.8 m), joined by the 2-storey cast-stone front wing whose front faces north onto the lawn between the tower ends.
- Raised main entrance at x -947.4: 7 wide concrete risers with side and centre rails, a flat canopy on square columns, a glass storefront, and raised concrete planters of ornamental grasses either side.
- SHREVE HALL in aluminium capitals on the blank brick south end of the west tower, beside its window strip, as in photos 01, 02 and 07.
- Glazed storefront bays, a small vestibule box and a garden-door bay along the front wing; centre hall (7.9 m) and monitor lantern (11.4 m) behind; dock and low service blocks on the south side.

**Grounds:** OSM walks, the south parking lot (clipped at z 106 where Earhart's pad starts) with stalls, cars, light poles, dumpsters and a bike rack; bike racks and benches on the front walk, hedges, three redbuds, lantern lamps and the OSM/ortho trees.

**References:** `reference/alt/shreve/` (10 photos, sources in `sources.txt`). Pairs are in `docs/alt/shots/dorms-sw/sr-*.jpg`.

**Gaps**
- The front wing face is simplified to one plane at z 28.8 (OSM has the ends 1 m back), and its height is a uniform 7.0 m where LiDAR shows 5.0 to 7.0.
- The tall precast-clad pier beside the entry (photos 02, 06) is omitted.
- The dock and rear are generic (no photos); tower side-door positions are from OSM entrance nodes.
- The `clear` pad removes the walk-mode grass blades inside the site, so the textured lawns are flat close up; far tree impostors use the global species sizes, not the per-tree scale.

**Polish (coordinator critique, 2 Dec):**
- The front wing is grey metal panel with tall upper ribbon glazing (photo 09), via a new `wing` option on `buildTwin()`; Earhart keeps its pink-beige cast stone.
- The X of wide lawn walks is Chaikin-smoothed into curves (2.9 m wide).
- Mottled textured lawns on the OSM grass areas (`K.lawnPoly`: grass-albedo map, per-cell vertex colour noise, dry patches, shade under each crown), clipped to the pad; they blend with the world grass in the walk-mode aerial.
- Mature trees with dark branching trunks (per-site species tuning `TREE_SP` over the shared `buildWalkTrees`); the row in front of the connector is young ornamental pears, so the glazed connector shows between the towers as in photo 01.
- Dense mixed shrub and grass beds against the wing, and the store-door terrace: a concrete platform with guard rails, a galvanised steel stair parallel to the front, and a 10 m concrete ramp with a steel rail along the glazing.
- Now 44.6k tris near, 184 far, 31 draws. `sr-1-front` and `sr-6-eye` are walk-mode shots (`tools/alt-dorms-sw/world-shots.mjs`, which fast-travels first so the hotspot is in range).

**Critique fixes (coordinator, 01:35):**
- The two locusts nearest the axis are crown-lifted and thinned, so both 8-storey towers read top to bottom from the front walk.
- The connector is dark grey precast (`wing.tint`, `pier`, a darker flat fascia `fas`) with dark recessed ribbon glazing (`dk`), dark bronze storefront frames, and a limestone strip at each end.
- The lawn walks are S-curves (`sBend`) rather than the straight X.
- `w-sr-front` stands back on the front road at the photo's position (z -18, fov 55).

## Harrison Hall (`harrison`) and McCutcheon Hall (`mccutcheon`)

Both buildings come from one builder, `lib/alt-dorms-sw-hm.js` (`buildHM`). The geometry is authored in the Harrison frame on OSM way/508846928 and mirrored for McCutcheon (x' = -2260.5 - x, z' = z + 0.6), which matches way/508846929 to about 0.5 m. McCutcheon's wings are 3 to 4 m shorter at the court end (`cfg.wingW`). Site data is in `lib/alt-dorms-sw-site-hm.js`; the two pads share the service court and parking between them (`SHARED_HM`, split at x -1130.5).

**What was built**
- An H plan: two 8-storey brick slab wings (20.4 m to the coping) joined by one-storey limestone links round two glazed light courts, and a 6.1 m commons with a taller box behind.
- Wings: a buff limestone base storey with a projecting band, then brick (stretcher bond texture, tinted to the photo red) with evenly spaced single full-height window strips (white frames over sky-blue spandrels). The blank end walls have one strip about a third of the way in from the outer corner, and the aluminium capitals HARRISON HALL / McCUTCHEON HALL in the larger brick field.
- The commons front, the signature: nine precast breeze-block screen panels, each a 4 x 7 grid of alternating hooked units standing proud of dark glazing. Harrison's panels sit between brick piers under a deep white fascia (photo 02). McCutcheon's are separated by recessed dark glazing strips with precast reveals under a grey metal fascia (photos 01, 04, 17 to 19).
- Raised main entrances in the link bays: a limestone panel wall, a recessed aluminium storefront with transom and doors, six concrete risers with stainless rails, and raised limestone planters with shrubs and a young pear either side. Harrison's south entrance has the flat white canopy with soffit lights (photo 05). McCutcheon's are taupe limestone under a grey metal fascia with no canopy (photo 05 of that set).
- Corrugated grey penthouses on the wing roofs, one with the open steel frame (photo 03), plus rooftop units and coping.
- Rear service court: dock with doors, dumpsters, stalls with cars, light poles.

**Grounds:** OSM walks with concrete bollards near the entrances, clipped hedges and benches along the screen lawn, bike racks, lantern lamps and the OSM/ortho trees.

**References:** `reference/alt/harrison/` (16 photos) and `reference/alt/mccutcheon/` (19 photos), each with `notes.md` and `sources.txt`. Pairs are in `docs/alt/shots/dorms-sw/ha-*.jpg` and `mc-*.jpg`.

**Gaps**
- Orientation follows the ortho and OSM (Harrison's screen front faces the east lawn, McCutcheon's the west, with the shared service court between). This overrides the notes' claim that the entrances face each other across a shared lawn.
- The screen block is a simplified hooked unit (4 x 7 per panel, not the real 8 x 6 interlock), and the panels show no exposed-aggregate detail close up.
- The brick has no scattered dark flashed headers.
- A faint upside-down copy of the lobby texture's WELCOME sign shows through the entrance glazing at some angles.
- The dock and rear court are generic (only photos 11 to 13 of Harrison's dock).
- The wing heights use 2.45 m floors to match LiDAR (20.4 m), lower than the notes' 25 m estimate.

## Assets

**Textures:** ambientCG, CC0. Files are downscaled into `public/campus/hifi/alt-dorms-sw/`.

| Texture | Source | Used as |
|---|---|---|
| Bricks059 | https://ambientcg.com/view?id=Bricks059 | `brick-red2` |
| Bricks057 | https://ambientcg.com/view?id=Bricks057 | `brick-brown` |
| Bricks101 | https://ambientcg.com/view?id=Bricks101 | `brick-orange` |
| Concrete048 | https://ambientcg.com/view?id=Concrete048 | `limestone` |
| Concrete034 | https://ambientcg.com/view?id=Concrete034 | `precast`, `cream` |
| Concrete015 | https://ambientcg.com/view?id=Concrete015 | `walk` |
| Asphalt025A | https://ambientcg.com/view?id=Asphalt025A | `asphalt` |
| PavingStones123 | https://ambientcg.com/view?id=PavingStones123 | `pavers` |

**Procedural textures (no attribution needed):** glass atlas, dining and lobby interiors, ceiling, seams, mulch, sand, lattice, diaper brick and concrete pavers.

**Reference photos:** `reference/alt/<building>/sources.txt` gives file, page URL, image URL, author and licence for each photo. They come from Purdue Housing, the Purdue Newsroom, the Purdue Exponent and Flickr.
- Nearly all are all-rights-reserved and marked `needs-clearance`. They are used only as reference and as the left half of the comparison shots.
- One exception: McCutcheon 03 is CC BY-NC-ND 2.0.

**Data sources**

| Source | Licence status |
|---|---|
| OpenStreetMap footprints and site features | ODbL |
| USGS 3DEP LiDAR (heights and terrain) | public domain |
| Esri World Imagery ortho (layout reference only, not shipped) | `needs-clearance` |
