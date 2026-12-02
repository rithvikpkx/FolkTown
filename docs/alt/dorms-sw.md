# dorms-sw: southwest residence halls (exteriors)

Branch `alt/dorms-sw`. The modules live in `packages/saltline/src/campus/hotspots/` and the loader picks them up automatically. Each one has a far LOD, solids and a `view`.

| id | building(s) | world centre [x, z] | view | tris near / far | draws near / far | status |
|---|---|---|---|---|---|---|
| `hillenbrand` | Hillenbrand Hall + Hillenbrand Dining Court | [-1066, 66] | (-1050.3, 4), looking north up the entrance walk | 64.5k / 681 | 33 / 10 | shipped |
| `south-hall` | South Hall (2026) | [-1068, 150] | courtyard | 49.8k / 93 | 31 / 6 | shipped |
| `earhart` | Earhart Hall + Earhart Dining Court | about [-922, 162] | | | | next |
| `shreve` | Shreve Hall | about [-922, 60] | | | | to do |
| `harrison` | Harrison Hall | about [-1075, 248] | | | | to do |
| `mccutcheon` | McCutcheon Hall | about [-1185, 249] | | | | to do |

The team's texture folder `public/campus/hifi/alt-dorms-sw/` holds 2.6 MB in total. Every other texture is drawn on a canvas at load time.

## Shared code

- `hotspots/lib/alt-dorms-sw-kit.js` is the kit. It builds walls with real window holes and reveals, a glass atlas with interior variety, storefronts, roofs with parapets and rooftop units, stalls, cars, lamps, bike racks, hedges, beds, `ringPlaza` paver annuli, far-LOD materials and `finish()`.
- `hotspots/lib/alt-dorms-sw-site-hill.js` and `-site-es.js` hold the OSM and ortho site data: walks, parking, trees, bikes and misc.
- `hotspots/lib/alt-dorms-sw-es.js` holds `buildTwin()`, the builder shared by the 1950s twins Earhart and Shreve.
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
