# dorms-w: Windsor Halls, Meredith, Meredith South, First Street Towers, Fowler, Hanley

Team `dorms-w`, branch `alt/dorms-w`. All modules are flat `build()` hotspot modules on the g5 far-west kit (`lib/g5-farwest-kit.js`) with two team libraries:

- `lib/alt-dorms-w-tudor.js` is the Collegiate Gothic kit used by the Windsor group. It covers brick with a limestone dressing, gables with stone copings and kneelers, oriels, Tudor-arch doors, leaded casements, slate roofs, dormers and chimneys.
- `lib/alt-dorms-w-modern.js` is the flat-roofed brick hall kit used by the west group. It provides storey-gridded facades, cast-stone bands, plinths with basement windows, coping, and `westSite`, which partitions the walks and trees among the west-group modules.
- `lib/alt-dorms-w-site.js` holds the Windsor grounds: Windsor Circle, the "Tired Boy" bronze, walks, lamps, hedges and the courtyard gardens.

Every module has a far LOD (FAR 250 m, under 600 tris), solids, a `view` for fast travel and `replaces` for the OSM massing it supersedes. Comparison shots are in `docs/alt/shots/dorms-w/` and poses in `tools/hifi-poses/alt-dorms-w*.json`. Each side by side has the photo on the left and the render on the right.

## Windsor Halls (1934 to 1951, Collegiate Gothic)

| id | world centre | view | near tris | far tris | draws (far) | replaces |
|---|---|---|---|---|---|---|
| `windsor` (Vawter, Warren, Windsor Dining) | (-570, 50) | (-563, -12) | 50.6k | 502 | 28 (5) | way/128488698 |
| `wood` | (-612, 109) | (-578, 109) | 32.4k | 177 | 22 (3) | (inside the Windsor way) |
| `shealy` | (-563, 140) | (-563, 100) | 22.3k | 187 | 18 (3) | way/128488695 |
| `duhme` | (-563, 189) | (-563, 232) | 22.8k | 185 | 19 (3) | way/936763597 |

**What was built.** The halls follow the Purdue GIS footprints, with eave and ridge heights from USGS 3DEP LiDAR.

- **Walls and roofs.** Red brick in a varied blend over a limestone water table. The roofs are slate (Poly Haven roof_slates_03) with copper-green gutters and downspouts. Every cross gable has stone copings and kneelers.
- **Dressings.** Limestone surrounds frame the paired leaded casements. Each hall's entrance pavilion has a two-storey limestone oriel over a Tudor-arch door, with a carved panel in the gable. Brick chimneys carry stone caps.
- **Windsor Dining.** The arch carries the "WINDSOR" lettering over the drive.
- **Shared spaces.** The Vawter/Warren courtyard has a garden. Duhme and Shealy each have a concave court with round planters.
- **Wood Hall** has its concave east facade, the centre frontispiece and the terrace.
- **Windsor Circle** has its two-tier stone drum, a petunia ring and the bronze "Tired Boy", a seated girl with a sleeping child in her lap.
- **Grounds.** Lamps, benches, racks, hedges, walks and trees come from the Purdue tree inventory.

**References.** `reference/alt/windsor/` holds 60 photographs (sources.txt), the 1930s postcards and the GIS/LiDAR fits in `halls-fit.json`. There are three comparison rounds against Warren's apex pavilion, the street pavilion, the Dining arch, the Circle statue and the Shealy and Duhme apex pavilions. See `windsor-*.jpg`, `wood-*.jpg`, `shealy-*.jpg` and `duhme-*.jpg`.

**Gaps.**
- Wood's SW facade, the Dining service dock and glazing, the court-side doors and the Wood to Vawter link are unphotographed, so they are built to the photographed rhythm.
- The statue is a smooth primitive sculpt that reads at walking distance but is not a portrait of the bronze.
- Stair and entrance interiors are not built.

## Meredith Hall (1952)

| id | world centre | view | near tris | far tris | draws (far) | replaces |
|---|---|---|---|---|---|---|
| `meredith` | (-783, 108) | (-700, 108) | 27.7k | 119 | 21 (4) | way/128488696 |

**What was built.**
- **Plan.** The X plan follows the GIS ring: a hub C of three-storey bars around the one-storey dining block (1Bowl / Sushi Boss), plus four 13 m diagonal wings.
- **Facades.** Paired white replacement sashes sit on 3.15 m bays with cast-stone bands under each row of windows. The wings rest on a white precast plinth with large basement windows. Each wing has a side door up a stoop with pipe rails.
- **East front.** The 19 m porch has a platform, a canopy on nine posts, steps and rails, with lounge storefronts behind it. The ogee "MEREDITH HALL" board stands on white posts. The NE brick stair tower has a gridded precast panel and a white cap.
- **Roof.** White membrane with four stair/elevator penthouses, brick stacks, rooftop units and vents.
- **Grounds.** West-lawn walks, picnic tables, lamps, racks and benches.

**References.** `reference/alt/meredith/` holds 17 images (sources.txt, notes.md): the east porch and stair tower, the wing and lawn, the roof seen from Meredith South, 1950s aerials and elevations, and LiDAR. The three comparison rounds are `meredith-*.jpg`.

**Gaps.**
- The west face of the hub, the dining block's west storefront and the NW and SW wing faces are known only from 1950s aerials, so they are built to the same rhythm.
- Window counts per wing face are estimated.

## Meredith South (2020)

| id | world centre | view | near tris | far tris | draws (far) | replaces |
|---|---|---|---|---|---|---|
| `meredith-south` | (-773, 190) | (-773, 236) | 33k | 155 | 23 (5) | way/859157050 |

**What was built.**
- **Massing.** A 148 m bar along First St in three height blocks: west G+7, middle G+6, east G+5. Ground floor 4.8 m, upper floors 3.05 m. The east block's north face angles to follow the OSM ring. A 7 m breezeway is open at grade under a seven-storey glass bridge, with a precast-framed glass stair/lounge tower east of it.
- **Facades.** Dark red-brown running-bond brick with paired casements on 3.1 m centres, precast sills and corbelled darker brick heads. A precast cap band runs over a ground floor of banded brick and green-tinted storefronts. Silver metal coping.
- **Strip windows.** Wide two-light strip windows run up the south faces either side of the breezeway (ms-12), with a narrow strip on the west end (ms-04).
- **Glass bays.** Stacked glass lounge bays with white floor bands: SW corner, the east block's SW corner (a storey above it) and the SE end over the colonnade.
- **SE corner.** The ground floor is recessed behind round white columns. A café plaza in front has tables, chairs, planters and benches.
- **Roof.** White membrane with ribbed light-grey mechanical screens around rooftop units on each block (positions from the 2023 ortho), brick penthouses and vents.
- **Grounds.** Two "MEREDITH RESIDENCE HALL SOUTH" monument signs, shrub beds, bike racks (SW cluster and breezeway) and lamps. Walks and trees are clipped to a rectangle so the module's bounding box stays under the loader's 160 m diagonal.

**References.** `reference/alt/meredith-south/` holds 25 images (sources.txt, notes.md): the SE corner, the west end, the breezeway, sign, brick and window detail, north faces under construction and roof panoramas, plus the 2023 IndianaMap ortho in `data/raw/alt-dorms-w/`. The comparison rounds are `msouth-*.jpg`.

**Gaps.**
- The north face is known only from construction photos, so the finished doors and landscaping are assumed.
- The middle block's storey count (G+6) and the east end above the colonnade are estimated.
- The lounges seen through the glass have no interiors.

## First Street Towers, Fowler, Hanley

These are in progress. Notes will be added as each lands. The FST and Fowler/Hanley builders keep working notes in `docs/alt/dorms-w-fst.md` and `docs/alt/dorms-w-fh.md`.

## Assets

No new binary assets. Every texture is generated on canvas in code or is a shared CC0 texture already in the repo.

| asset | used for | source | author | licence |
|---|---|---|---|---|
| `public/campus/hifi/academic-core/univ-slate-col.jpg`, `-nrm.jpg` (shared, academic-core team) | Windsor slate roofs | https://polyhaven.com/a/roof_slates_03 | Poly Haven | CC0 |
| brick, limestone, membrane, sign, glass and window textures | all modules | generated in code (`canvasTex`) | dorms-w | n/a |

Reference photographs, which are not shipped in the build, are listed with URL, author and licence in each `reference/alt/<building>/sources.txt`. Files marked `needs-clearance` there are reference only and appear in the build only as side-by-side comparison shots in `docs/alt/shots/dorms-w/`.
