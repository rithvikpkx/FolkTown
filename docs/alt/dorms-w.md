# dorms-w: Windsor Halls, Meredith, Meredith South, First Street Towers, Fowler, Hanley

Team `dorms-w`, branch `alt/dorms-w`. All modules are flat `build()` hotspot modules on the g5 far-west kit (`lib/g5-farwest-kit.js`) with two team libraries:

- `lib/alt-dorms-w-tudor.js` is the Collegiate Gothic kit used by the Windsor group. It covers brick with a limestone dressing, gables with stone copings and kneelers, oriels, Tudor-arch doors, leaded casements, slate roofs, dormers and chimneys.
- `lib/alt-dorms-w-modern.js` is the flat-roofed brick hall kit used by the west group. It provides storey-gridded facades, cast-stone bands, plinths with basement windows, coping, and `westSite`, which partitions the walks and trees among the west-group modules.
- `lib/alt-dorms-w-site.js` holds the Windsor grounds: Windsor Circle, the "Tired Boy" bronze, walks, lamps, hedges and the courtyard gardens.

Every module has a far LOD (FAR 250 m, under 600 tris), solids, a `view` for fast travel and `replaces` for the OSM massing it supersedes. Comparison shots are in `docs/alt/shots/dorms-w/` and poses in `tools/hifi-poses/alt-dorms-w*.json`. Each side by side has the photo on the left and the render on the right.

## Windsor Halls (1934 to 1951, Collegiate Gothic)

| id | world centre | view | near tris | far tris | draws (far) | replaces |
|---|---|---|---|---|---|---|
| `windsor` (Vawter, Warren, Windsor Dining) | (-570, 50) | (-563, -12) | 51.1k | 502 | 28 (5) | way/128488698 |
| `wood` | (-612, 109) | (-578, 109) | 32.4k | 177 | 22 (3) | (inside the Windsor way) |
| `shealy` | (-563, 140) | (-563, 100) | 22.3k | 187 | 18 (3) | way/128488695 |
| `duhme` | (-563, 189) | (-563, 232) | 22.8k | 185 | 19 (3) | way/936763597 |

**What was built.** The halls follow the Purdue GIS footprints, with eave and ridge heights from USGS 3DEP LiDAR.

- **Walls and roofs.** Red brick in a varied blend over a limestone water table. The roofs are slate (Poly Haven roof_slates_03) with copper-green gutters and downspouts. Every cross gable has stone copings and kneelers.
- **Dressings.** Limestone surrounds frame the paired leaded casements. Each hall's entrance pavilion has a limestone oriel over a Tudor-arch door, with a carved panel in the gable. Warren's oriel rises three tiers into the gable, under a leaded pair of lights and a carved shield, with crow-stepped shoulders at the gable foot and foundation shrubs. Windows have limestone mullions and transoms. Brick chimneys carry stone caps.
- **The Dining arch.** Brick piers with limestone base courses, cap blocks and cornices, and iron springing shoes. A low cast-stone wall with pyramid-capped posts runs along the walk.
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
| `meredith` | (-783, 108) | (-700, 108) | 28.2k | 119 | 23 (4) | way/128488696 |

**What was built.**
- **Plan.** The X plan follows the GIS ring: a hub C of three-storey bars around the one-storey dining block (1Bowl / Sushi Boss), plus four 13 m diagonal wings.
- **Facades.** Paired white replacement sashes sit on 3.15 m bays with cast-stone bands under each row of windows. The wings rest on a white precast plinth with large basement windows. Each wing has a side door up a stoop with pipe rails.
- **East front.** The 19 m porch has a platform, a canopy on nine posts, steps and rails, with lounge storefronts behind it. The ogee "MEREDITH HALL" board stands on white posts. The NE brick stair tower has a gridded precast panel in a limestone surround and a white cap. Polish pass: thin grey steel porch posts (m-02), leafy frond shrubs in the porch bed (one burgundy), and sash frames with a small emissive floor so they read white in shade; the porch comparison camera moved next to the sign as in m-02.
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

## First Street Towers (2009 to 2010, RATIO Architects)

Three hero hotspot modules for First Street Towers (2009–10, RATIO Architects): Central, East and West. Reference photos and the research write-up are in `reference/alt/fst/` (`notes.md`, `sources.txt`). Heights come from the LiDAR grid (`data/raw/alt-dorms-w/lidar-fst.npz`), and plans come from the GIS rings `fstw`, `fstc` and `fste` in `data/alt-dorms-w.json`, hand-squared.

### Files

| file | role |
|---|---|
| `packages/saltline/src/campus/hotspots/lib/alt-dorms-w-fst.js` | Shared engine: `fstMats` (brick, mid-grey slate, pale buff limestone, bronze, sign letters), `fstKit` (building walls from a tagged ring, punched windows with stone surrounds, bands, pitched blocks with gable or hip ends, gables with stone coping and bands, limestone bays, stair slots, door sets, downpipes, vents, far LOD), `mirror()` |
| `packages/saltline/src/campus/hotspots/fst-central.js` | `fst-central` |
| `packages/saltline/src/campus/hotspots/fst-east.js` | `fst-east`; exports `EAST_SPEC` and `towerSite()` for West |
| `packages/saltline/src/campus/hotspots/fst-west.js` | `fst-west` = `EAST_SPEC` mirrored about Central's axis (x = −888.7) |
| `tools/hifi-poses/alt-dorms-w-fst.json` | 19 poses `dw-fst-*` |
| `docs/alt/shots/dorms-w/fst-*.jpg` | saved shots (below) |

### Modules

| id | centre | replaces | near tris | far tris | draws (near/far) | trees | view |
|---|---|---|---|---|---|---|---|
| `fst-central` | (−888, 258) | `way/283274998` | 45,257 | 239 | 33 / 6 | 18 | (−888.6, 216), yaw π (looks S at the portal) |
| `fst-east` | (−824, 268) | `way/283274999` | 34,873 | 225 | 19 / 6 | 20 | (−858, 268), yaw −π/2 (looks E across the court) |
| `fst-west` | (−954, 268) | `way/283274997` | ~34,870 | 225 | 19 / 6 | 18 | (−919.4, 268), yaw π/2 (looks W across the court) |

The far LOD switches at 250 m (kit `FAR: 250`). New asset files: **0 MB** (only reused repo textures and canvas textures).

#### Central (FSTC)
- **Plan**: a 30-vertex ring following the GIS footprint, made of:
  - two 6-storey wings with gabled north heads;
  - west and east cross-arms with outer gables;
  - two south heads with south gables;
  - a 5-storey mid bar (ridge 22.85) across the court;
  - a taller limestone-bay cross block (eave 20.6, ridge 25.9) with gables north and south.
  The east half is a mirror of the west half.
- **Heights**: eaves 19.1 and ridges 23.0 (from LiDAR). The ground floor is the 3.85 m community floor; the residential floors above are about 3.0 m.
- **Walls and windows**:
  - White-framed punched windows (6 lights) in 0.22 m limestone reveals, with limestone jambs, lintels and projecting sills, a stone band at the 2nd floor, and a stone cornice.
  - Glazed stair slots at the inner corners.
  - The north heads carry one central limestone strip of tall single windows (flickr-48712066906). The south heads carry one column of wide paired windows plus flanking singles, with brick corner piers (exponent-stock2).
  - Dark-bronze downspouts at the head corners and beside the north bay.
- **Limestone bays**: on the court sides, north and south. They have angled faces with window pairs, a central pier, floor bands and stone parapets. The bays rise to 19.4 and the gabled cross block sits behind them.
- **North base**:
  - Two 1-storey brick arcade flanks with 4 loggias each (warm-lit storefronts), and a flat canopy ledge with stone edge either side of the portal.
  - A segmental-arched limestone portal: voussoir band, imposts, a deep stone soffit, a door set with sidelights and a window inside.
  - Sconces either side.
  - The "First Street Towers" sign: white individual letters on the brick parapet above the arch.
- **South base**: a community-centre front with 7 openings (outer two pairs are loggias, centre three are glass, the middle one a door), a brick parapet with stone coping, and two vent hoods.
- **Site**:
  - Walks via `westSite`, a round planter with shrubs in front of the portal, hedge beds along the base.
  - Black pole lamps, bollards, racks and benches.
  - The black free-standing sign board on the north lawn. The south lawn.
- **Solids**: the GIS ring plus the north-base ring, which the GIS footprint omits.
- **References used**: arch142, earch2935, exponent-130925/151110/250914, exponent-stock1–4, flickr-34626119490, flickr-48712066906 (from Meredith South), yt-OEPbsImJV9I (arcade and dusk), yt-oObMxUOxhfo (portal), housing-fstc-north-entrance.

#### East (FSTE)
- **Plan**: a long N–S spine (hipped both ends) with a gabled north head, a NW cross-arm (west gable) and a NE cross-arm (east gable), mirrored at the south end. A mid-length cross gable (eave 16.3, ridge 21.5) sits over limestone bays on both long sides. The west bay (court side) has the entrance door set and canopy.
- **Floors**: 0/3/6/9/12. Eaves 15.0 (16.3 on the bay cross gable) and spine ridge about 18.5 (OSM 18.4; LiDAR checked).
- Same wall, window, gable and roof language as Central. Stair slot and flat-roofed stair connector at the north inner corner. Explicit downpipes at the bay corners and head corners.
- **Site** (`towerSite`): walks, lamps, racks, benches, shrubs, trees.
- **References used**: commons-meredith-s-view (CC0, east face), flickr-48712066906 (north end), yt-kA_Kg6XFMW8-tower-review (court bay), exponent-paley2–4.

#### West (FSTW)
- `EAST_SPEC` mirrored about x = −888.7. The solid is the FSTW GIS ring (68 points). The brick uses a different seed so the two towers do not tile identically.
- The site is the mirrored `towerSite` rect.

### Photo comparisons (7 rounds)
1. **Round 1**: massing, gables, court and portal against arch142, stock2 and tower-review.
2. **Round 2**:
   - Sign letters changed from grey metal to white (metalness 0.7 → 0.15, slight emissive), to match stock3.
   - Brick paled from (128, 56, 42) to (138, 66, 52).
   - Added comparison poses `dw-fst-c-mers` (flickr from Meredith South) and `dw-fst-e-commons` (CC0 Commons photo).
3. **Round 3**:
   - Limestone was reading grey. It is now pale buff (`concrete034` tinted 0xfff3da), like the near-white bays in stock3 and flickr.
   - The north heads changed from paired windows to a single limestone strip of tall windows, as in the flickr photo.
   - Downspouts added on Central.
4. **Round 4**: the roof was still near-black against the photos' mid-grey slate, so it was lightened (slate tint 0xf0ece6). Brick desaturated to (130, 68, 58) to match the brown-red in flickr-48712066906.
5. **Round 5** (lead review): the brick still read orange-red. Pixel sampling of the brick in the portal and flickr photos against the renders showed the real brick is lighter and much less saturated (mauve brown-red), so `BRICK` went to (124, 82, 74) and the far colours followed. The limestone bay glazing was enlarged (taller lights, slimmer stone bands and mullion) to match the near-continuous glass of the portal bay.
6. **Round 6** (coordinator critique of `fst-c-portal-sbs`):
   - **Bay**: projects 1.0 m (was 0.8) with angled cheeks; glazing in 0.32 m deep reveals; limestone spandrel at each floor (sill drip 0.16 proud plus a head band). The limestone carries a small emissive floor so the shaded north bay still reads near-white.
   - **Punched windows**: 0.22 m reveals in a darker limestone (`stoneR`, for the occlusion), 6-light white sash, proud jambs, a 0.26 m limestone lintel and a 0.11 m projecting sill.
   - **Portal**: the lobby behind the vestibule glass is lit warm (bright transoms, dimmer below), sconces either side, and the beds before the piers carry plum-leaved shrubs (two layers of arching plum fronds) instead of green blobs.
   - **Base brick**: the 1-storey community base, the portal face and returns use a darker red-brown brick (128, 64, 54) than the mauve upper brick.
   - **Downspouts**: dark bronze, one window out from each bay corner, as in the photo. The bollards moved to the walk edge.
   - The comparison camera was moved to the photo's viewpoint (eye height 2.6 m, 17.6 m out, fov 50).
7. **Round 7** (coordinator, second portal pass):
   - Downspouts moved into the narrow brick strip between each bay edge and the next window column (0.7 m off the bay), so they no longer cross windows.
   - The vestibule glazing is now clear glass (transparent pane, thin bronze frame, mullions, transom and transom splits) onto a modelled lobby 5 m deep: polished floor, warm plaster walls, ceiling with light panels, a reception desk and art on the back wall.
   - A paved forecourt runs from the drive's round planter (now on a paved circle) up to the doors, with plum shrub beds either side of the walk and a plum shrub in the planter. The arcade beds use leafy frond bushes instead of the kit's faceted blobs.

### Shots
Saved in `docs/alt/shots/dorms-w/`:
- `fst-c-mers-sbs.jpg`, `fst-c-portal-sbs.jpg`, `fst-c-south-sbs.jpg` (photo | render), `fst-c-court.jpg`, `fst-c-aerial.jpg`, `fst-c-far.jpg` (far LOD)
- `fst-e-commons-sbs.jpg`, `fst-e-court.jpg`, `fst-e-east.jpg`, `fst-e-aerial.jpg`, `fst-e-far.jpg`
- `fst-w-court.jpg`, `fst-w-nw.jpg`, `fst-w-aerial.jpg`, `fst-w-far.jpg`

The side-by-sides render only the one module, so the neighbouring buildings in the photos (Meredith South, Hanley, the other towers) are absent from the right-hand frames.

### Gaps (honest)
- **Gable pitch**: the LiDAR ridges (Central 23.0 over a 19.1 eave) give roofs of about 37°, but the gables in exponent-stock2 read steeper (about 45°). I kept the LiDAR values, so the gables look a little low in the south comparison.
- **West tower**: none of its own facades is photographed. It is modelled as the exact mirror of East.
- **Unphotographed parts**: the tower south ends, Central's east and west end walls, and the tower east and west faces apart from the Commons view. These reuse the shared language.
- **Mid bays**: the ortho shows "bowed" mid-length bays on the towers. No photo shows them, so they are modelled as the same faceted limestone bay used on Central.
- **Entrances**: tower entrance positions are guesses (court-side bay door, stair-slot doors).
- **Central roof kink**: the diagonal ridge at the W wing / SW head kink (LiDAR) is modelled with hips, which leaves a small valley.
- **Central floor heights**: estimated, not measured. The window rhythm is regularised.
- **North loggias**: they sit inside the N-base solid (seen, not walkable). There are no interiors.
- **Not modelled**: the Paley sculpture ("Envious Composure", 2023), because its spot is unverified. The service-drive turnaround and parking east of FST East belong to the site/roads layer, not these modules.
- **Brick**: canvas-generated running bond. It reads slightly noisier than the real smooth face brick at close range.

## Fowler and Hanley: shared notes

Fowler and Hanley are flat `build()` hotspot modules on the g5 far-west kit (`lib/g5-farwest-kit.js`). They share a helper library, `lib/alt-dorms-w-fh.js`, which provides:

- `clayTile`: clay-tile material
- `hipRoof`: boxed-eave hip roof with an optional flat top
- `archDormer`, `chimney`, `railing` (picket rails), `sconce`
- `carvedTex`: carved limestone lettering
- `panelTex`, `paverTex`, `picketMat`
- `cafeSet`, `shadeSail`, `vq`

Walks, lamps, racks, benches and trees come from `westSite` in `lib/alt-dorms-w-modern.js`. The far LOD switches at FAR 250 m. Poses are in `tools/hifi-poses/alt-dorms-w-fh.json` and use the names `dw-fowler-*` and `dw-hanley-*`. Shots are in `docs/alt/shots/dorms-w/fowler-*.jpg` and `hanley-*.jpg`, with the photo on the left and the render on the right. Both modules accept `?notrees=1` in the URL, which hides their trees. This is a debug toggle for comparing against the tree-less 1924 archive photos.

## Fowler Memorial House (1924 Poultry Building, 1927 addition, 1956 Student Union B, north wing)

| id | world centre | view | near tris | far tris | draws (far) | replaces |
|---|---|---|---|---|---|---|
| `fowler` | (-694, 266) | (-694, 322) looking N | 17.8k | 139 | 28 (5) | way/283275001, way/1095783106 |

**What was built.** The walls follow the Purdue GIS footprint `fwlr`. Heights come from USGS 3DEP LiDAR (`lidar-fowler.npz`, ground 191.34 m). Elevations are read from arch128 at about 60 px/m. The brick is a dark brown-purple blend with dark mortar (coordinator review against arch128).

- **1924 block.** Two storeys over a raised basement, not the 3 the brief assumed; LiDAR and both the 1924 and present-day photos agree.
  - 13 bays on State Street with the door in the centre bay, and 5 bays on each end.
  - Red brick with a limestone water table and a belt course at the 2nd-floor sills.
  - Raised brick spandrel panels at three levels.
  - Dark bronze windows, fixed lights over operable ones, with limestone sills. Basement lights sit behind black mesh grilles.
  - The roof is a 22° clay-tile hip with a 0.9 m boxed eave at 10.0 to 10.3 m and the ridge at 13.0 m. It has three arched dormers on each long slope and two brick chimneys on the north wall, rising to 14.3 m.
- **End projections.** A west stair block, plus an east entrance block with a door to the east walk.
- **Entrance (arch128).**
  - Limestone surround, 3.3 m wide, with rope-moulded jambs, a lintel, the "FOWLER HOUSE" carved frieze and a cornice tied into the belt course.
  - Bronze double doors with stiles and panels, and a transom row.
  - Two black lanterns.
  - Nine concrete steps with black picket rails.
  - A waste bin and a foundation shrub row.
- **North parts.** These are massed from GIS and LiDAR.
  - The 1-storey 1927 flanks, roof at 3.9 m.
  - The 2-storey 1956 hall, roof at 7.8 m and parapet at 8.3 m, with gridded steel windows modelled on earch1055.
  - A stair and lift penthouse at 10.5 m.
  - The white 1-storey north wing, parapet at 4.9 m, with finned window groups.
  - The service strip with a loading door, and the outbuilding (way/1095783106).
- **Site.**
  - Walks via `westSite`.
  - 5 lamps, 2 racks and 3 benches.
  - 31 trees from the Purdue inventory.
- **Solids:** the GIS ring and the outbuilding.

**References.** `reference/alt/fowler/` holds 10 archive photos (see sources.txt), plus the LiDAR, the ortho and the GIS footprint. There were three comparison rounds:
- arch128, the present-day entrance, against the `dw-fowler-a` pose
- earch1056, the 1924 front, against the `dw-fowler-b` pose
- a check of the 1924 dormers and chimney layout against earch1619

Saved shots:
- `fowler-entrance-sbs.jpg` and `fowler-1924-sbs.jpg`: side-by-side comparisons
- `fowler-aerial.jpg` (from the SE) and `fowler-aerial-se.jpg` (from the NE)
- `fowler-nw.jpg`: ground level, NW
- `fowler-far.jpg`: about 400 m away, far LOD

**Gaps.**
- No modern photos exist of the north and west parts (the 1927 flanks, the 1956 hall and the north wing). Their facades are designed from the GIS and LiDAR massing and earch1055.
- The roof hue is approximate. The tile is the Poly Haven texture, tinted to read brown like the ortho.
- The lantern and door hardware are simplified.
- No interiors.
- The photo set is thin. The web search turned up nothing new, and purdue.edu pages are blocked by a firewall from this machine.

## Hanley Hall (2011, VOA Associates)

| id | world centre | view | near tris | far tris | draws (far) | replaces |
|---|---|---|---|---|---|---|
| `hanley` | (-746, 287) | (-705, 312) toward (-728, 290) | 16.6k | 77 | 38 (8) | way/283275000, way/1072474689 (Fowler link), way/988509816/17/18 (playground sheds) |

**What was built.** The walls follow the GIS footprint `hnly`, simplified to its pier lines. The State Street face kinks with the street.

- **Walls.**
  - 3 storeys of dark red-brown brick, with piers every 8.9 m carrying buff precast dots.
  - Each bay stacks a tall ground storefront, a beige metal spandrel and a 2nd-floor window in one recessed strip.
  - A buff band runs at the 3rd-floor sill. The 3rd floor is a continuous ribbon of windows and white panels.
  - The north 2nd-floor glass has a green tint, as in the commons photo.
- **Roof.**
  - One low clay-tile hip with a 2.5 m boxed overhang: light grey soffit at 12.3 m and a thin dark fascia.
  - The flat top at 15.4 m is a dark membrane, matching the ortho, with three rooftop units.
- **Entrance (arch163).**
  - On the east face near the SE corner, in the GIS recess.
  - Glazed double door between two storefronts, under a 7.7 × 3.3 m box canopy in champagne metal panels.
  - The grey metal-panel block next to it.
  - A name plaque on the corner pier.
  - A red paver patio with concrete bands, 4 black mesh cafe sets and a stainless bollard.
  - A bioswale with small trees along State Street, and a lush corner bed SW of the door (arch163): fern rosettes in two greens (canvas alpha fronds, `ferns()`) with a few shrubs. The glass is lighter and more reflective.
  - Patio pavers (canvas): a light buff-pink field, 0.3 m concrete bands and darker red accent fields with a soldier outline, as in arch163.
  - Brick darkened toward the photo's sunlit pier (sampled about 124, 87, 66), and the soffit brightened to a cream-white bounce-lit metal. The fascia material was accidentally commented out and is restored.
- **North and site.**
  - The 1-storey white-panel lab-school wing.
  - The 2-storey link to Fowler.
  - The Miller Child Development Laboratory School playground, laid out on the OSM shed footprints:
    - a brown gabled shed, a red playhouse and a storage box
    - a shade sail, a sand pit, a slide tower and a picnic table
    - a black picket fence with two gates
  - 7 lamps, 2 racks and 1 bench.
  - 33 trees.
- **Solids:** the GIS ring and the link.

**References.** `reference/alt/hanley/` holds 5 photos (see sources.txt), plus the LiDAR, the ortho and the GIS footprint. There were three comparison rounds:
- arch163, the entrance corner, against the `dw-hanley-a` pose
- the CC0 Wikimedia Commons photo from Meredith South, showing the north side, playground and roof, against the `dw-hanley-b` pose

Saved shots:
- `hanley-entrance-sbs.jpg` and `hanley-north-sbs.jpg`: side-by-side comparisons
- `hanley-aerial.jpg`
- `hanley-south.jpg`: State Street
- `hanley-far.jpg`: far LOD

**Gaps.**
- The west and north elevations and the white wing's detailing are designed from the photographed rhythm, because no close photos of them exist.
- The plaque text and position are unverified.
- No downpipes were modelled, since none show in the photos (they are probably internal).
- The bioswale birches are stand-ins from the generic tree set.
- The playground equipment layout is approximate, read from the commons photo and the ortho.
- The entrance comparison camera now sits on the photo's SE diagonal (fov 75), but the photo's lens is wider still, so the canopy proportions are only checked roughly. The soffit still renders a shade greyer than the sunlit cream in the photo.
- No interiors.

## Ag Mall strip (`ag-mall`, centre (-68, 565))

This module covers Agricultural Mall Drive from University St (x -157) to Marsteller St (x 20) and from z 530.6 to z 598: both drives, the central lawns, Horticulture Drive, the walks, and the Transformation sculpture and its planter. The buildings around it are separate modules.

**Layout.** The drive edges, the parking and the planter were measured from the Esri and IndianaMap orthos at 0.15 m/px. Walks and trees come from OSM, with trees pushed at least 1.2 m clear of the drives. Every vertex is draped on the terrain, and `update` re-drapes once on the first frame so that pads flattened late by neighbouring modules are picked up.

**Surfaces.**
- The drives are sun-bleached light-grey asphalt with irregular black crack-seal lines, matching the corner photo.
- The walks are concrete on 2 m cells with world-planar UVs, so overlapping walks line up.
- The curbs are precast concrete, painted yellow on the returns at Horticulture Drive.

**Markings.** Parallel-parking T ticks run every 6.7 m. Cars fill about 80% of the bays (62 cars). There are continental crosswalks at the University St and Marsteller ends.

**Transformation (Faustino Aizkorbe, 2002).**
- A dark grey-green patina slab tapers up to 10 m, with a lower pier behind it and three offset blocks stacked on the west side.
- It stands in a planter with a split-face block retaining wall (0.2 m courses, running bond).
- Around the planter: a grey river-stone strip, mulch, boulders at the west end, shrubs, prairie grasses, uplights, and four Purdue post-top lanterns on white bases.

**Signs.** The black-and-gold blade sign (AGRICULTURAL MALL DR / MARSTELLER ST) and the stop sign stand at the NE corner. The stop sign has a plain steel back.

**Other.** The white modular office building in the west island (x -150..-135) has a north landing, a ramp and rails.

**Budget.** 39.2k tris near and 1.6k far (FAR 300), 26 draws near and 4 far. There are 101 solids: the planter, the sculpture, the white building, the cars and the tree trunks.

**Shots.**
- `agmall-corner.jpg` and `agmall-planter.jpg`: photo beside render.
- `agmall-air.jpg` and `agmall-drive.jpg`: renders.
- `agmall-world.jpg`: in-world aerial from the NE.

**Gaps.**
- The lamp positions along the grass strips are assumed: one every 28 m.
- The University St blade sign is by analogy with the Marsteller corner. It was not observed.
- An object that looked like a display aircraft on the University St west lawn could not be confirmed from the ortho, so it was omitted.
- The use of the white modular building is unknown.
- The sculpture's curved front face is approximated by a tapered box.
- The lanterns use the kit's generic post-top lamp.

## Ag Mall batch 1 critique: Pfendler, Smith, Nelson (December 2026)

Every pair below is real photo on the left and an in-game `&tod=noon` shot on the right (real terrain, world trees, neighbours, minimap), made with `tools/alt-dorms-w-world-shots.mjs` and `tools/alt-dorms-w-sbs.sh`. Poses are in `tools/hifi-poses/world/alt-dorms-w-{east,west,south}.json`.

**Pfendler (`pfendler`, centre (-115, 417)).**
- The 1902 hip roof is now steep (slope 0.58, tile ridge 20.8 m) and warmer red, so from the street it rises behind the pediment as the main silhouette (`pfendler-aerial.jpg`, `pfendler-front.jpg`).
- Front lawn to Mitch Daniels Blvd: a straight concrete mall walk from the sidewalk to the steps, a black three-rail iron fence with ball-finial posts along the back of the sidewalk (open at the walk, `ironFence` in `lib/alt-dorms-w-ag-east.js`), a stone urn of petunias at the curb, a linden and a tall honey locust either side of the walk and a maple to the east.
- Foundation beds: deep mulch, a near-continuous back row of clipped yews, a lighter low front row and a big shrub either side of the steps (`pfendler-nw.jpg` against arch28).
- Pairs: `pfendler-front.jpg` (fl-9405973252), `pfendler-nw.jpg` (arch28); `pfendler-aerial.jpg` in game.

**Smith (`smith`).** Darker, less saturated red-brown brick at a finer course scale; dense broad-leaf hosta clumps (17 to 22 leaves each, mounded and overlapping) in the forecourt beds instead of blob shrubs; big locusts and maples over the forecourt. Pair: `smith-front.jpg` (cb211-0).

**Nelson (`nelson`).** The big windows of floors 1 and 2 are 2×2 white-mullioned grids; the plaza beds are yellow-green spirea masses along the facade and the west bed, with the burgundy bed kept at the plaza's west end, instead of potted cones. Pair: `nelson-entry.jpg` (north entry photo, flipped to the true orientation).

**Open items for whoever resumes.**
- Pfendler: the street-side crowns render dark from below, and the front-photo framing is still a little tighter than the real lens; the yew row is the generic dome shrub.
- Smith: the north face is in shade at noon, so the limestone surround reads grey; a sunlit-time pair would show the true cream.
- Nelson: brick reads darker than the sunlit photo for the same reason; the burgundy bed sits outside the pair's frame.
- Not yet brought to the new bar with in-game pairs: AGAD, Whistler, Biochem, Hansen, Horticulture, the Horticulture greenhouse and the Ag Mall strip (their shots in `docs/alt/shots/dorms-w/` are older harness renders).
- Discovery Park (Birck WIP in `birck.js` and `lib/alt-dorms-w-disco.js`, Bindley) has not been started on this branch beyond that WIP.

## Assets

No new binary assets. Every texture is generated on canvas in code or is a shared CC0 texture already in the repo.

| asset | used for | source | author | licence |
|---|---|---|---|---|
| `public/campus/hifi/academic-core/univ-slate-col.jpg`, `-nrm.jpg` (shared, academic-core team) | Windsor slate roofs | https://polyhaven.com/a/roof_slates_03 | Poly Haven | CC0 |
| `public/campus/hifi/academic-core/tile-*.jpg` (shared, academic-core team) | Fowler and Hanley clay-tile roofs | https://polyhaven.com/a/clay_roof_tiles_02 | Poly Haven | CC0 |
| kit `pbr('concrete034')` (existing) | Hanley buff precast | ambientCG concrete034 | ambientCG | CC0 |
| `public/campus/hifi/academic-core/univ-slate-col.jpg`, `-nrm.jpg` (shared) | First Street Towers slate-look roofs (tinted lighter) | https://polyhaven.com/a/roof_slates_03 | Poly Haven | CC0 |
| kit `pbr('concrete034')` (existing) | First Street Towers limestone bays and trim | ambientCG concrete034 | ambientCG | CC0 |
| brick, limestone, membrane, sign, glass and window textures | all modules | generated in code (`canvasTex`) | dorms-w | n/a |

The Ag Mall reference photos (`reference/alt/agmall/sources.txt`, all `needs-clearance`) are reference only and appear only in the comparison shots.

Reference photographs, which are not shipped in the build, are listed with URL, author and licence in each `reference/alt/<building>/sources.txt` (fowler and hanley: mostly `needs-clearance`, the Hanley commons photo is CC0; fst: 29 files, only `commons-meredith-s-view-fste-east.jpg` by Shocksingularity is CC0, the rest are `needs-clearance`). Files marked `needs-clearance` there are reference only and appear in the build only as side-by-side comparison shots in `docs/alt/shots/dorms-w/`.
