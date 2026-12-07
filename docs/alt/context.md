# Team `context`: medium and low detail tiers

Branch `alt/context`. Owner of `campus/facades.js`, `campus/env/*`, `campus/vegetation.js`,
`campus/building-styles.json`, `campus/roofs.json`, `hotspots/ctx-*.js`.

## What is built (READY 1)

Every non-hero building the zone lists is rebuilt by `campus/env/ctx-massing.js`
(`facades.js` `buildFacades` delegates to it on the hifi path; `?ctx=0` restores the old
facades for A/B).

* **Typing** (`classify`): OSM `building=*`, `amenity`, name and footprint area pick one of
  academic, residence hall, apartment, house, fraternity/sorority, church, retail, parking
  garage, utility/plant, greenhouse, barn/farm, shed, garage (car), stadium/gym. Tags come
  from the zone collider (`c.tags`) when world provides them, else from
  `campus/env/ctx-buildings.json` (5,434 OSM buildings across the full extent, built by
  `tools/alt-context/build-ctx-buildings.mjs`).
* **Height**: zone `topY` (LiDAR). Houses whose LiDAR top is tree contaminated (>10.5 m)
  are clamped to 8.2 to 10.2 m.
* **Roof form**: `roof:shape` from OSM, then `roofs.json` class (slate and terracotta =>
  pitched), then type default (houses, frats, churches, barns pitched; everything else
  flat). Pitched roofs are fitted on the dominant edge angle with a maximal rectangle
  decomposition of the footprint (hip or gable per rectangle, overhangs, soffits, fascia,
  gable end walls); footprints that rectangles cover poorly fall back to flat. Flat roofs
  get a parapet with limestone coping, membrane cap (colour from `roofs.json` where known),
  rooftop units and penthouses; garages get stair towers.
* **Facades**: one packed, merged mesh per 256 m super chunk, single shader material
  (`ctx-material.js`, a patched `MeshStandardMaterial`). The shader draws per building
  programmes: floor heights per type, window grids with real reveals (ray traced inset,
  sills and lintels shaded as surfaces, interior mapped rooms with lit ceilings and blinds
  behind the glass), spandrels, limestone plinth and string courses,
  ground floor storefronts on retail, doors on the street edge, garage open decks with dark
  interiors and ceiling lights, greenhouse glazing, barn siding, house siding and shutters.
  PBR from an 8 layer texture array (brick x2, limestone, precast, siding, metal, shingle,
  membrane; ambientCG CC0) packed to `public/campus/ctx/facade-{albedo,nrm}.jpg`.
* **Palette**: several real Purdue brick tones (red orange to brown), buff limestone,
  precast, glass for modern halls; house siding in varied colours; chosen per building from
  a hash so neighbours differ.
* **Hips/roof caps**: `region.js` `addHips` and `env/roofs.js` `addRoofs` skip buildings
  the context massing has already roofed (`ctxRoofed`).

## Building features (READY 2)

* Churches: square brick tower with limestone belt at a gable end, crowned with a slate
  spire (55%) or a low pyramid. Greek houses: two storey porticos with posts and a
  pediment (50%). Academic, residence and apartment buildings over 900 m²: precast entrance
  canopies on two columns over doors (65%). Retail: sloped coloured awnings over each door.

## Vegetation (READY 2)

* `tools/alt-context/build-ctx-veg.mjs` bakes `public/campus/ctx/veg.bin` (338 KB, 8 bytes
  a tree) for the full extent: 43,288 trees. OSM trees 5,488 (species from
  `genus`/`species`/`leaf_type`), woods 27,900 (jittered 7 m grid inside the 29 OSM woods,
  McCormick and Stewart Woods included), scrub 376, street trees 6,174 (11 m spacing in the
  tree lawn just beyond each residential/tertiary road's half width), yard trees 3,350
  (front and back yards of houses). Buildings, roads, water, parking, pitches, golf
  playing surfaces, aeroways and farmland are excluded.
* `vegetation.js` `loadContextTrees` streams veg.bin after the zone trees, keeps those in
  the zone bounds, drops duplicates within 2.5 m of zone trees, anything inside hero
  `covers`, colliders, fields and hard areas (parking, plaza, road, water, golf surfaces,
  pitch, track, aeroways). Extra trees are left out of collision (agreed with world).
* `env/trees.js` `buildWalkTrees`: 32 m cell grid with per tree LOD radii (street trees 3D
  to 60 m, billboard cards to 150 m; woods 24/72 m), instanced per species (oak, maple,
  honey locust, linden, ornamental pear, spruce; autumn colours, some bare), capped
  instance counts. Beyond that a GPU impostor layer: static merged quads per 256 m chunk
  with a 7 column atlas (6 species plus bare twigs) that the vertex shader collapses inside
  the near radius, so the whole extent's trees draw in a handful of calls. API unchanged
  for the hotspots that call it.

## Coordinator feedback round (READY 3)

* Season: new default `late` (summer green, leaf 0.06, dry 0.12) in `env/season.js`.
  Every species has a green `late` palette; autumn accents are rare (20% of maples and
  15% of honey locusts carry orange/red/yellow), bare trees about 1.5%.
* Impostors: the atlas is now drawn in code as shaded canopies (dark silhouette mass plus
  46 radial-gradient lobes lit from the upper left, ragged rim clumps, speckle; spruces as
  10 drooping tiers), plus a ground-shade column. Each leafed impostor also emits a flat
  ground-shade quad offset along the sun direction (found from the scene's shadow casting
  light), so trees read as volumes with shadows from the air. Shader `ctx_tree_impostor_v3`
  collapses impostors around the CPU LOD centre (`uLod`) rather than the render camera, so
  aerial shots no longer leave holes.
* Brick: the medium tier palette is darker red-brown with variation (11 tones), terra
  cotta muted, the aerial photo colour blend reduced. Flat-roofed brick buildings over
  5.5 m (collegiate, punched, residence, retail, utility) get a projecting limestone
  cornice band (outer face, soffit and top), on top of the existing window rows and
  limestone base.

## Landscape (READY 3)

* `tools/alt-context/build-ctx-land.mjs` bakes `public/campus/ctx/land.json` from the
  cached OSM extent: 92 fences (77 chain link, 2 metal, 13 rail), 17 hedges, 19 walls
  (12 limestone garden walls, 7 concrete retaining), 35 golf holes, 13 playgrounds, 7
  towers.
* `env/ctx-landscape.js` (loaded by `vegetation.js` after the trees; `?land=0` skips it)
  builds per 256 m chunk and material merged meshes with distance culling (solid 700 m,
  chain link 260 m, pickets 200 m, nets 220 m, hedges 800 m, paint 450 m):
  * fences: chain link 1.9 m with posts every 3 m and top rail (dithered alpha mesh), black
    metal pickets, post-and-rail; hedges swept 0.9 x 1.25 m with a leaf texture; walls.
  * golf: flags on every pin (and green centroids with no pin), tee markers, ball washer,
    hole sign.
  * fields from the zone's `fields` by sport: soccer goals with nets (oversize or
    untagged big pitches are tiled into marked 100 x 64 m pitches with goals), football
    goalposts, baseball/softball backstop arcs and dugouts at the home corner, tennis nets
    per court plus a 3 m perimeter fence on small court groups, basketball hoops,
    volleyball nets.
  * playgrounds (deck tower with pyramid roof, slide, swings), water towers (42 m), lattice
    masts (45 m), brick chimneys (55 m).
  * Probe at spawn: 117 meshes, 63k triangles total, all culled by chunk distance.

## Trees, woods and the outer hotspots (READY 4, resumed effort)

* Near and mid crowns are leaf cards (`env/trees.js`): many small clusters (shell plus fill)
  instead of a few big faceted blobs, the shadow side lifted to a soft green (never black),
  and the leaf atlas upload bug fixed. Ground shades only paint near flat ground (slope and
  height clip), so they no longer climb dorm walls (Owen).
* Happy Hollow, Stewart Woods and the other wooded parks are woods in the veg bake (cls 1/2),
  plus a new understory class (cls 5: young maple, pear, linden and locust under the
  canopy, step 6.5 m, scale 0.28 to 0.52). `ctx/veg.bin` now 65,515 trees (woods 27,900,
  park woods 5,652, understory 16,575), 511 KB. Beyond 72 m the existing impostor band is the
  mid canopy.
* Forest floor (`env/ctx-forest.js`, off with `?floor=0`): a draped, soft edged leaf
  litter patch under every wood tree (kept clear of roads, paths and streams), and litter
  shoulders 1.6 m wide on footways, cycleways, tracks and paths where they run through woods
  (Trolley Line Trail, the Happy Hollow dirt trail). 256 m chunks, hidden beyond 420 m,
  one material. Grass tufts stay off the litter and off ring trails through a no-grass
  registry in `vegetation.js` (the old mask only covered the zone bounds, so tufts grew on
  trails beyond them).
* Celery Bog (`hotspots/ctx-celery-bog.js`): marsh and prairie plants are now shuffled per
  cell and thinned with distance (full density to 40 % of the cell range, 30 % at its edge).
* Also in this round: `env/ctx-farm.js` (corn and soy rows on the farmland), `env/ctx-far.js`
  (far ring blocks and trees), `hotspots/ctx-hort-garden.js`.
* Shots: `s4-hh-*` (Happy Hollow trail, wood, ravine, air), `s4-wabash-bank`, `s4-bog-*`.

### Open items (for whoever resumes)

* Forest floor is 889k triangles in total (47,761 decals at 18 tris); only chunks within 420 m
  draw, but N = 2 decals or a bake into a per-chunk splat texture would cut it a lot.
* Ring buildings without LiDAR use a 6.5 m default height (Hilton Garden Inn way/283273587 is
  far too low); read OSM `building:levels` in the ctx-buildings bake.
* Item 3: Horticulture corridor (black neighbour wall, round shrub blobs) resolved (r7
  `hortg-corridor` reads clean; Horticulture Park built in READY 6). Still open: golf, the Levee,
  frat row and Chauncey detail; check the bog with `?walk=1`.
* Near leaf-card crowns seen from below show flat camo patches; near trunks are 6 sided and
  blocky with a hard black contact ring.
* Green particle dots at noon (bog, Chauncey).

## Ground surface colour (READY 5, ground.js surface blocks only)

* Grass tiling: the 2.6 m grass tile is sampled through `noTile2` (Inigo Quilez's
  texture-repetition technique 3: a value-noise index picks between 8 offset copies of the
  tile, `textureGrad` keeps mips right), so open lawns no longer show a repeating grid. The
  lawn uses `walk/grassflat-albedo-1k.jpg`, the existing Grass004 1K albedo with its
  low-frequency tone removed (`tools/alt-context/grass-highpass.py`, same mean), so the
  macro tone comes only from soft world-space noise (hue at ~90 m, value at ~30 m and ~9 m,
  small amplitudes; fine noise fades out before it is sub-pixel, no new shimmer). Relief
  darkening softened. Ground cache key `campus_ground_v6`.
* Sand (Wabash bars, bunkers): a warm light tan linear albedo (0.54, 0.41, 0.21), ~#cdb98f lit at
  noon, with grain from the grass tile luminance and 9 to 30 m silt patches (was near-white, then
  too muddy). Crisp edge at the mask's half-way contour (slightly ragged, AA by its derivative)
  with a narrow darker turf lip outside and a touch of shade just inside. `r5-sand-tan.jpg`
  (muddy | tan, bunker close-up, air).
* Golf mowing stripes: box-filtered by their own derivative and faded to the mean once
  sub-pixel (the hard step aliased into moire from the air).
* Shots: `r5-grass-*.jpg` (before | after).

## Spruce (READY 5)

* The shared spruce in `env/trees.js` drew its near and mid crowns from leaf cards and read as
  a flat teal cutout. It now uses stacked jagged needle tiers (the build of academic-core's
  conifers at Knoy) in dark blue-green (palette mean ~#2f4a3a), lighter rims with ~30%
  yellow-green tips, a dark belly under each tier and the same shaded-side lift (indirect x1.7).
  About 200 triangles near, 84 mid (cards were ~880 and ~330). Shots `r5-spruce-hawk.jpg`
  (cards | tiers, Hawkins) and `r5-spruce-vs-knoy.jpg` (shared spruce | Knoy's conifers).
  Impostors use the updated palette. No collider change.

## Horticulture Park (READY 6, `hotspots/ctx-hort-park.js`)

* Deferred hotspot `horticulture-park`, centre (-1640, 110), radius 270, builds within 420 m,
  hides past 460 m. Travel menu entry "Purdue Horticulture Park" (Landmarks).
* Todd's Creek: the OSM centreline (two runs) Chaikin smoothed and densified to 1.5 m, a
  1.9 to 3.3 m dark water ribbon in the DEM channel, mud banks (wet, mud, olive edge) and a
  dark sedge-green skirt draped up the channel wall to where it flattens (the bare wall read as
  a pale grey kerb). Cattail and rush at the edge, a sedge shelf up the bank, shrubs, limestone
  riprap on the outside of bends and at the two culvert headwalls on the gravel road (x ~ -1680).
* Meadow strips with flower heads along the corridor, two overlook decks off the cycleway near
  (-1573, 81) and (-1450, 49) with boardwalk, rails, bench and a "TODD'S CREEK" panel (walkable
  via `floor`, navOpen), five cycleway benches, bluebird boxes and bat houses, the monument sign
  at (-1419, -36).
* Arboretum genus groves on the lawn (32 m grid, 3 to 6 trees each): 121 trees (oak 44, spruce
  34, maple 18, pear 12, locust 8, linden 5), bbox x -1864..-1410, z -103..322. Positions are in
  `window.__ctx.hortParkTrees`. They have no colliders until the tree audit is re-run.
* No collision boxes (`solids: []`). Module 254k triangles; instanced cells cattail 1,135, rush
  473, sedge 4,125, shrub 163, meadow 2,049, flower heads 1,281, rock 449. Views 300 to 920 draw
  calls, 1.5 to 2.5M scene triangles, 60 fps. Shared streamed instancing moved to `ctx-kit.js`
  (`Cells`, prefix option); the bog is unchanged.
* Gap: the creek's far bank still reads as a dark kerb-like face at eye level. With the bank and
  water meshes hidden the drawn ground there is nearly flat, so `terrain.heightAt` and the drawn
  ground seem to disagree along the channel; not traced further (priority change).
* Shots `r8-hort-*.jpg`.

## Farmland edge and spruce variety (READY 6)

* The sand lip and tan in the ground landuse block are gated by the sand mask only: a 4 tap
  (+-3.5 m) max of the bare-earth channel switches them off next to farmland, so ploughed edges
  no longer get a tan ring. `r8-farm-edge.jpg`.
* Spruce: three variants hashed per tree (9/6, 7/5 or 11/7 tiers near/mid, lean 0.05 to 0.11,
  taper 0.9 to 1.12), so stands no longer read as identical Christmas trees. `r8-spruce-hawk.jpg`.

## Chauncey buildings (READY 7, coverage over polish)

* Shared kit `hotspots/lib/ctx-apt-kit.js`: `building(id, spec)` turns a list of masses (ring,
  top, storey height, bay width, podium, courtyard, roof) into a merged exterior on the g5 kit.
  `style(c)` picks material, proud offset, windows, curtain glass or balconies per bay. It also
  handles entrances (door, canopy, sign, walk), wall signs (also vertical), a courtyard deck with
  pool, roof mech and trellis frames, apron, shrubs, trees and lamps, plus a far LOD swap at 170 m.
  Hip and gable roofs on 4-point masses (`roof: { pitch, mat, gable }`) were added for the
  smaller blocks still to come.
* Modules (all non-deferred, collider replaced by id):

| Module | Building | Replaces | Tris | Draws |
|---|---|---|---|---|
| `ctx-b-dauch.js` | Dauch Alumni Center | way/117396626 | 8.3k | 15 |
| `ctx-b-verve.js` | Verve | way/1424680532 | 29.7k | 18 |
| `ctx-b-rise.js` | Rise on Chauncey | way/604071163 | 43.6k | 20 |
| `ctx-b-hub.js` | hub West Lafayette | way/843163261 | 40.5k | 21 |
| `ctx-b-campus-edge.js` | Campus Edge on Pierce | way/886359911 | 31.6k | 18 |

* Colliders: the five massing boxes are replaced by the mass rings. One new solid sits outside
  the old poly: the Rise podium deck in the State St notch (x 618 to 646, z 478 to 520, top 8 m).
* In game: `failed []`, 60 fps, 380 to 540 draw calls, 1.7 to 2.1 M scene triangles.
* Shots `c1-dauch`, `c2-verve`, `c3-rise` (photo | game), `c4-hub`, `c5-campus-edge` (game only),
  `c6-chauncey-air`.
* Gaps: there are no usable photos of hub or Campus Edge, so their walls follow the listings and the
  block's house style. LiDAR predates all five except Dauch, so heights come from storey counts.
  Dauch's north street trees were thinned to two pears so the facade shows.

## Chauncey buildings batch 2 (READY 8)

* Kit additions in `ctx-apt-kit.js`:
  * pitched roofs: `roof: { pitch, mat: 'shingle', gable, over }` on 4-point rings (shingle helper
    on `shingleTex`);
  * `pod.store` may be a function of the face, so storefronts go on the street faces only;
  * `curtain.y0`: curtain glass from y0 up, punched (arched) windows below.
* Dauch fix: the NW block of the Wood St face and the whole west face now carry full-height
  curtain-wall bays above the ground floor (y0 4.75 m), with the arched ground windows kept, as
  in the photo.
* Modules (non-deferred, collider replaced by id):

| Module | Building | Replaces | Design | Tris | Draws |
|---|---|---|---|---|---|
| `ctx-b-state-st-towers.js` | State Street Towers | way/116427251 | 22.3 m, red brick, precast bands, 4.5 m retail podium on River Rd and the north face, lobby on the north | 17.5k | 17 |
| `ctx-b-univ-terrace.js` | University Terrace | way/301931864 | 4 storeys, tan brick, stacked balconies | 8.4k | 14 |
| `ctx-b-crossing.js` | Crossing at Chauncey Hill | way/886359912 | 14.3 m, red-brick base, grey, white and charcoal panels, balconies on Chauncey | 7.6k | 16 |
| `ctx-b-arches.js` | The Arches | way/886359913 | 2 storeys, red brick, arched ground windows | 4.8k | 11 |
| `ctx-b-arches-2.js` | The Arches II | way/886359914 | 3 storeys, arched top floor, stone bands, entrance on Salisbury | 6.0k | 12 |
| `ctx-b-riverbend.js` | Riverbend | way/283273591 | gable roof (eave 8.6 m, rise 2.5 m), 16 townhouse doors on River Rd | 9.2k | 10 |

* Colliders: the six massing boxes are replaced by the mass rings. No new solids outside the old
  polys. The bake is stale (terrain flattened under the new modules); not baked.
* Shots `c7-dauch-glass` (photo | game), `c8-state-st-towers`, `c9-univ-terrace`, `c10-crossing`,
  `c11-arches`, `c12-riverbend` (game only).
* Gaps: no usable photos of the six new buildings (web and Commons searches came up empty), so the
  walls follow listings and the block's house style. Crossing's LiDAR predates it, so its height
  comes from the storey count. Riverbend's roof form is assumed.

## Chauncey buildings batch 3 (READY 9)

* Kit (`ctx-apt-kit.js`):
  * `S.extra(K, {B, F, uv})` hook runs before finish, for per-building props (signs, fences, yards);
  * collider fix: solids now follow the drawn masses. Each mass is its own solid at its own top
    (plus roof pitch), so no mass takes a taller neighbour's LiDAR top. A courtyard mass becomes a
    podium solid up to the deck (only if the podium is taller than 0.3 m) plus two band pieces
    around the hole (`bandPieces`: split at the hole centre along the longer axis), so the court
    above the deck is open. Hub, Verve and Campus Edge now have 3 solids each, Rise 4 (one per
    mass at its own top). This fixes the `m:ctx-b-hub:s0` block the spot-check found.
  * terrain fix: all 17 kit modules are now `terrainAware` (`build(G)` calls `useTerrain(G)`). The loader's pad for
    non-aware modules is the axis-aligned bbox of the whole group, and on the Chauncey hillside the rotated blocks' pads
    overlapped and cascaded (State St Towers flattened its bbox to -37.7 m, University Terrace then sampled that and
    flattened again), cutting a 12 m pit into Salisbury St between hub and University Terrace. Now each building samples
    the median ground round its own walls, flattens only its hull plus apron + 0.3 m (2.5 m blend; the construction site
    also levels its fenced yard via `pad`), gets a concrete plinth skirt down to the lowest ground under its walls, and
    plants its trees on the terrain. Ground on Salisbury is now within 1 to 3 m of the bare-earth heights (was up to 12 m).
    Hub and University Terrace no longer plant street trees on their Salisbury St faces (they stood in the road).
* Modules (non-deferred, collider replaced by id):

| Module | Building | Replaces | Design | Tris | Draws |
|---|---|---|---|---|---|
| `ctx-b-grant-st-station.js` | Grant Street Station, 320 S Grant St | way/970455221 | L plan, 23.4 m, red-brown brick with charcoal bays, 4.4 m podium with storefronts on Grant and Harrison, lobby and sign at the corner chamfer, second door on Grant | 22.3k | 17 |
| `ctx-b-frat-grant.js` | fraternity house on Grant St (chapter unnamed) | way/970455222 | 3 storeys, red brick, hip roof (eave 11.2 m, rise 5.6 m), ridge chimneys, white portico entrance | 4.7k | 12 |
| `ctx-b-salisbury-apts.js` | apartments on Salisbury (unnamed) | way/301931866 | 4 storeys, cream brick, balconies on the stepped east face, lobby on Salisbury | 5.4k | 13 |
| `ctx-b-wood-river-apts.js` | apartments at Wood St and River Rd (unnamed) | way/301931873 | 4 storeys, red-brown brick, west-face balconies, entrance on Wood St | 9.3k | 13 |
| `ctx-b-chauncey-annex.js` | one-storey retail strip on Chauncey | way/71497499 | 7.1 m, tan brick, storefronts on the street faces, dark band, "FOR LEASE" sign (vacant per local news), 3 doors | 1.2k | 12 |
| `ctx-construction.js` | construction site on the old Chauncey Hill Mall lot | way/344865995 | concrete podium plus a wrapped frame to 18 m with dark open bays, dirt yard, gravel pad, dark green screen fence with gate, site sign, lumber stack, trailer | 12.3k | 16 |

* Colliders: the six massing boxes are replaced by the mass rings; no new solids outside the old
  polys. Kit buildings now have per-mass solids (above). The bake is stale; not baked.
* Shots `c13-grant-st-station`, `c14-frat-grant`, `c15-salisbury-apts`, `c16-wood-river-apts`,
  `c17-chauncey-annex`, `c18-construction` (game only).
* Gaps: no photos of any of the six; the frat chapter is unnamed in OSM so it carries no letters;
  the construction height is a guess and the available aerial predates the work (it still shows
  the L-shaped mall); the annex vacancy comes from web news; no crane and no fence colliders.
* Rise ground fix shots (owner report: crumpled concrete and grass wall by the curving road east of Rise):
  `c19-rise-wall-before` and `c20-rise-wall-after`, each a 2x2 of the same two poses (top: S Salisbury St at (700, 569)
  looking north to the State St crosswalk; bottom: W State St at (675, 490) looking east down the curve), day left, `?tod=night` right.
  Before: the street sits in a 12 m pit with the crumpled road bank and the hub hanging over it. After: the street follows the hill.

## Chauncey core list batch 4 (READY 9, generic kit)

* `lib/ctx-generic.js`: one call per unnamed block on the apt kit (terrain aware, one solid per block).
  Footprint is the collider ring, top is the LiDAR top, storeys follow from the top (3.1 m per storey,
  0.9 m parapet). Options: roof `flat`, `hip` or `gable` (pitched only on four-point rings, rise up to
  2.8 m), wall preset (red, brown, tan, buff, Purdue brick), optional lap siding over a brick base,
  balconies on alternate bays of the long faces, door points projected onto the nearest wall, store
  fronts, frame colour, window width and roof mech. Modules are generated by a script so each is a
  few lines.
* Modules (all unnamed in OSM, no photographs; style guessed from the footprint, the LiDAR top and the
  houses round them):

| Module | Where | Design | Tris | Draws |
|---|---|---|---|---|
| `ctx-g-970455224.js` | east of S Chauncey, parking court | 3 storeys, hip roof, tan brick base with light siding, balconies | 3.4k | 11 |
| `ctx-g-970455225.js` | parking aisle west of Chauncey | 1 storey brown brick service block, 3 doors | 2.2k | 12 |
| `ctx-g-970455238.js` | parking court | 2 storeys, L plan, red brick, flat roof | 5.0k | 12 |
| `ctx-g-970455242.js` | south end of the parking court | stepped buff brick block, flat roof | 6.0k | 12 |
| `ctx-g-970455244.js` | east of Chauncey | 3 storeys, gable roof, brown brick base with grey siding, balconies | 2.9k | 11 |
| `ctx-g-970455247.js` | facing S Chauncey | 3 storeys, hip roof, brown brick, balconies | 5.2k | 12 |
| `ctx-g-970455250.js` | Pierce St | 3 storeys, red brick, flat roof | 4.2k | 12 |
| `ctx-g-970455261.js` | Harrison St | tan brick apartments, balconies | 6.0k | 13 |
| `ctx-g-970455268.js` | Chauncey parking lot | 2 storeys, L plan, brown brick, 2 doors on the footpaths | 7.4k | 12 |
| `ctx-g-970455278.js` | east of Chauncey | 3 storeys, hip roof, red brick base with cream siding, balconies | 3.0k | 11 |
| `ctx-g-968223044.js` | off S River Rd | 2 storeys, gable roof, red brick, balconies | 4.9k | 12 |
| `ctx-g-1093265929.js` | north of State St | 3 storeys, L plan, buff brick, door on the east sidewalk | 5.3k | 12 |
| `ctx-g-301831856.js` | east of Marsteller St (building=university) | Purdue brick, limestone-frame windows, flat roof | 6.3k | 13 |
| `ctx-g-301831858.js` | west of the Sheetz St sidewalk (university) | as above | 7.3k | 11 |
| `ctx-g-301831860.js` | west of the Sheetz St sidewalk (university) | as above | 5.2k | 13 |
| `ctx-g-301831861.js` | parking aisle east of Sheetz St (university) | as above | 5.6k | 13 |

* Colliders: each massing box replaced by one solid on the same ring (terrain-aware base and top); no
  new solids outside the old polys. Bake stale; not baked.
* Shots `c21-chauncey-generic-aerial`, `c22-uni-blocks-aerial`, `c23-generic-street` (montage of four street views).
* Gaps: no photos or names for any of the 16; wall colours, roof forms and balconies are guesses; the
  four university blocks carry no signage because OSM gives no name.

## Lafayette band, 700 ≤ z < 1600 (READY 10)

The owner decided (5 December 2026) that nothing east of the Wabash needs detail. The coordinator's
band is x ≥ 1000, 700 ≤ z < 1600, taken from the list of still-generic footprints of at least 500 m².
Footprints on the east bank, named ones included, get the cheapest massing that still has the right
height, roof form and wall colour. Footprints on the west bank (the Levee) are held to the usual
one-round bar.

* `lib/ctx-laf.js`, `cluster(id, G, items)`:
  * One prism per footprint, faced with a one-bay by one-storey window texture (`farTex`).
  * A flat roof with parapet and coping, or a hip or gable roof. Pitched roofs go on four-point
    rings, or on the oriented bounding box when it fits the ring at 78 % or better.
  * An optional drum, elongated dome and lantern (used for the courthouse).
  * The whole cluster is merged per material: one draw per wall colour, plus membrane, coping,
    shingle, plinth and dome.
  * Each footprint stands on the median ground round its walls. There is no flattening, so a
    downtown row steps with the street grade. A concrete plinth runs down to the lowest ground.
  * One solid per footprint, with a single LOD.
* `lib/ctx-generic.js` gains `parts`: the footprint can be given as overlapping four-point wings,
  each with its own hip or gable roof.

| Module | Where | Design | Tris | Draws |
|---|---|---|---|---|
| `ctx-l-downtown.js` | east bank, courthouse square to the rail yards (33 footprints) | flat roofs, red, brown, tan, buff, limestone, grey and metal walls; downtown storeys 4.0 m | 3.8k | 10 |
| `ctx-l-courthouse.js` | Tippecanoe County Courthouse (way/283273584), owner's one exception east of the river | Second Empire limestone on the Greek-cross footprint: rusticated base to 4.5 m, two storeys of arched windows to a 16.4 m cornice, attic to 17.2 m (round 2, scaled from Delso's square-on photo of the 34 m east front); on each arm end a 12.5 m portico with a rusticated pier stage and arched door to 9 m, a balustraded balcony, four one-storey columns and a pediment; slate mansards with dormers and chimneys on the four corner pavilions of the east and west arms; four small square slate domes with lanterns on the outer corners of the north and south arms; square tower base to 27 m, clock drum with colonnettes and four faces, ribbed white bell dome, lantern, finial and Justice statue at 64.6 m (212 ft) | 3.4k | 10 |
| `ctx-g-283273589.js` | one-storey shops next to the Hilton (west bank) | 4.4 m, brown brick, storefronts on the parking face | 3.4k | 10 |
| `ctx-g-968223045.js` | off S River Rd, next to 968223044 | LiDAR 10.3 m, red brick, three wings under hip roofs | 3.6k | 10 |

* Heights:
  * The east bank has no LiDAR. Heights come from OSM levels where tagged (283537202 has 4 levels)
    and from known storey counts (Nova Tower 5 storeys; courthouse dome and statue 212 ft).
  * The rest are storey counts judged from the Esri aerial.
* Colliders: every listed way is replaced by one solid on its ring (968223045 has three, one per
  wing). The courthouse adds a podium solid under each of its four porticoes (9.5 m tall, to the
  balcony, reaching 2.5 m out past the ring), a roof solid for the tower, and (round 2, appended
  last) four mansard solids and four corner dome solids; otherwise no new solids sit outside the old polygons. The bake is stale and has not been rebaked.
* Skipped: the Hilton Garden Inn (283273587) and Hampton Inn (555857540) are built in more detail by
  dorms-north. Lafayette Sanitation (955895146), Cartesian (1204056895), Buckles Feed (955895162) and Bauer
  (476470905) are drawn by academic-eng in ae-l7-n0. Footprints in the band smaller than 500 m² stay with world's generic massing. No garages
  were in the band.
* Gaps:
  * The east bank has no shop windows, cornices, doors or signage (owner decision).
  * Wall colours and storey counts are guesses from the aerial.
  * The Esri aerials used for reference stay in `.scratch` and are not committed.
* Shots: `c24-laf-downtown.jpg` (aerial, courthouse square, Main St, Levee), `c25-levee-968.jpg`
  (Levee hotels, since dropped for dorms-north, and 968223045 against its aerial), `c26-laf-aerial-pair.jpg` (downtown in game next
  to the Esri aerial), `c27-courthouse.jpg` (round 2: east front next to Diego Delso's square-on photo,
  from the NW next to the 2004 photo, and from the air).

## West-bank fixes (READY 11)

Shot `c28-westbank-fixes.jpg`: before on the left, after on the right. Rows: S Salisbury St at
(700,569), the same from above, the north edge, and the farm tip.

* **River Rd / Levee (1080,690).** No change. dorms-north's riverfront pave already covers it in
  the integrated build.
* **S Salisbury St (700,569).** The University Terrace pad was cut to the State St lobby level
  (−31.0), and its blend ran 4 m into the street. That left ground poking up to +0.3 m through the
  road, and the east curb was torn.
  * New kit option `site.keepGrade: [[mass, edge]]` in `lib/ctx-apt-kit.js`: the pad is cut back
    2.6 m inside that face, so the street keeps its own grade and the wall's foot is buried.
  * New kit option `win.minY`: no windows below that height on a face.
  * University Terrace uses both on its Salisbury face (edge 0): the ground floor there is a blind
    basement wall, with no shrubs.
  * Colliders: none changed.
* **North edge (z ≈ −1460).**
  * The grey discs on the woods were bare-tree impostors (the late-season 1.5 % bare roll). In
    `env/trees.js`, wood and far-ring trees are now never bare.
  * The stripes are not terrain steps: heightAt lines in 1 m steps are smooth. They are the ground
    shader's mown bands, with long low-sun shadows across them. That is the material setup, so I left it alone.
* **Dark slab (≈ 850,1275).** This is the NE tip of farmland relation/12999180 (corn), not a
  bridge; the tip is real per the aerial.
  * `env/ctx-farm.js` now masks each field on a 2 m grid: blocked cells removed, then a 6 m
    opening. Canopy triangles and stalk walls follow the same mask, so narrow slivers drop out and
    every canopy edge has a wall down to the ground (picked: wall dy −0.06, top +2.53).
* **Wabash Landing plinth (1120,610).** This belongs to dorms-north. The fix was passed to the
  coordinator.
* **Trees in water.** None. 0 zone or ctx trees fall inside water polygons. These are all real per
  the Esri aerial:
  * the wooded spit at x 1330–1420, z −330…−100
  * the island at (1300,−273)
  * the tree ring round pond way/283273622

## Perf #4 / #5 and slope bands (READY 12)

Shot `c29-perf-and-bands.jpg`. Rows 1–2 are perf before and after (spawn bus stop, Memorial Mall):
they look the same. Rows 3–5 are the north edge before and after the band fade.

Main-pass draws / tris at noon (`.scratch/breakdown.mjs`). Before is bc9f695b. After is this
commit, on top of map-refine 5f99284b, so the totals also include world's new modules.

| pose | total | campus tree impostors | impostor + shade, all owners | street furniture | hifi_street water |
|---|---|---|---|---|---|
| spawn | 909/2273k → 855/2444k | 68/127k → 22/231k | 136 → 93 | 63/62k → 19/67k | 22 → 11 |
| campus-air | 1341/2730k → 1208/2877k | 87/171k → 33/255k | 208 → 165 | 93/92k → 29/96k | 53 → 27 |
| chauncey | 548/1951k → 561/2089k | 52/113k → 17/209k | 67 → 34 | 46/18k → 12/25k | 25 → 12 |
| rivn-mid | 964/2207k → 814/2420k | 124/176k → 37/262k | 150 → 66 | 132/105k → 38/103k | 48 → 30 |

* **Tree impostors (`env/trees.js`).** They were already 2 tris per tree. The draws came from every
  `addTrees` batch (zone trees, ctx trees, the ctx-far ring) building its own overlapping chunk set,
  with small chunks. Now each trees instance keeps one chunk registry. A batch rebuilds only the
  chunks it touches. Chunks are 4096 m (far), 2048 m (shade) and 1024 m (impostors); before they were
  2048, 1024 and 512. Bigger chunks draw about 100k more cheap quad tris and save 45–87 draws.
  Materials, wind, the near/mid InstancedMeshes and trunk colliders are unchanged.
* **Street furniture (`hifi/street.js`, furniture part).** Each prototype part is transformed in
  place and merged per `FURN_TILE` cell into three meshes:
  * `street_furniture`: casts shadows. It uses one packed material with vertex colours, and
    per-vertex roughness/metalness/emissive (`furnPackMaterial`, wrapped in `lampLit`).
  * a no-shadow bin: hydrants.
  * `street_lamp_globes`: lamp glass.

  World's lamp halos and lights are untouched.
* **Water (the unnamed `hifi_street>Group`).** River, lake and pond triangles share one tile grid.
  `WATER_TILE` is 512 m (was 256), so there is one `hifi_water` mesh per tile instead of overlapping
  per-polygon tiles plus one mesh per pond. World's draped ponds are kept.
* **Slope bands (`ground.js` TR block).** Mown bands now fade out between sin(slope) 0.2 and 0.35, which
  removes the stair-step stripes on the north-edge banks. Slayter Hill (≈0.12) keeps its bands. The
  fix was traced by world.
* **Left as is:**
  * ~50–70 impostor/shade draws from hotspot modules' own `buildWalkTrees`. Those are hidden with
    their hotspot past its draw distance, so a shared registry would change what shows.
  * ~125 unnamed hotspot-child draws at rivn-mid.
* Colliders: none changed.

## Interiors: Honors College and Residences (`hotspots/honors.js`, `hotspots/lib/honors-interior.js`)

Spaces, all reachable on foot from the north portal (navOpen through the portal doors):

* **North limestone portal lobby.** Double glass doors in the limestone portal, a coffered
  mahogany beam ceiling with downlights, terrazzo-grey tile, navy rugs with lounge seating,
  a brick feature wall with the "John Martinson Honors College" wordmark, a reception
  counter, lift doors, and a cased opening south into the Great Hall.
* **Great Hall.** The Collegiate Gothic hall from honors-web-4: dark mahogany curved
  ceiling ribs springing from slim pilasters with the brick piers showing either side, a
  flat pale ceiling between them, ring chandeliers with candle lamps, wall sconces,
  mahogany wainscot, library shelving along one wall, a warm travertine tile floor, framed
  campus landscapes with picture lights on both end walls, rows of dark study tables and
  chairs with gaps between tables and a wide cross aisle (42 tables), and the full-height
  courtyard glass wall (mullioned, with doors) looking onto the courtyard and the
  residence wings.
* **Residence corridor stub.** A short double-loaded corridor with navy carpet, mahogany
  room doors with number plates and handles, and ceiling panels, ending at a closed door.

References: `reference/hifi-v2/interiors/honors/lobby-notes.md` and honors-web-1..6
(CSO Architects project photography; web-4 is the Great Hall looking west at a bay,
web-3 the courtyard at dusk). Reference only, nothing taken as a texture.

Notes:

* Honors is a sprawling module lifted by the median of the terrain, so the terrain poked
  through the interior floors. The interior now returns `pads` (lobby, hall, corridor), and
  `honors.js` flattens each pad to its local 1 m grid minimum − 0.6 with a 0.25 blend. The
  corridor pad is one grid cell wider than the walls, otherwise the 1 m grid interpolates a
  grass strip into the corridor.
* Solids under the interior are carved so the colliders match what is drawn; the
  interior adds wall and furniture colliders (`colliders: yes: honors`).

Polish pass (coordinator notes): hall floor warmer and darker, tables thinned 54 → 42,
brick piers lit with their own interior brick material beside narrower pilasters, end-wall
art, and interior meshes no longer cast sun shadows (the 20 m draw gap below was 19
meshes × 3 cascades).

Second polish (tone): the hall travertine is warmer and honed (rougher, less sky reflection, so
it no longer reads grey), tables and chairs are cherry instead of near-black, the mahogany is a
redder cherry with more sheen, the pale ceiling carries a little emissive for bounce, and the
chandelier lights are a bit stronger (19, range 17). No geometry or collider change.

Window wall pass (coordinator notes, no colliders): the hero clear glass in `honors.js` is now
near-colourless and less reflective (tint 0xeef2f0, alpha 0.03 to 0.45, env 0.7). The hero
windows' mullions use their own near-black bronze. A multiply "daylight veil" quad sits just
inside each courtyard bay (dst × about 1.65, one mesh, no light) so the courtyard reads bright the
way web-4 is exposed for the room. At night it only lifts the lamps a little. The brick piers
take a little emissive from their own map so they read red in the hall's shade. The ceiling has
32 round recessed cans (lamp disc in a white trim ring, emissive only) in place of the 16
square ones. The table and chair cherry is matte (roughness 0.64, env 0.28) so the tops lose
the sky sheen. Now 22 meshes, 64,934 triangles, 8 lights. Draws: 20 m 821 shipped vs 848
hidden, 50 m 928 / 901, 200 m and 400 m within noise. Inside: 751 calls at 99 fps. Approach:
worst frame 34.6 ms, 0 frames over 50 ms, 0 new programs. Shots: `int-honors-bay.jpg`,
`int-honors-bay-night.jpg`, and a refreshed `int-honors-hall.jpg`.

Draws at 20 m, re-measured after the shadow fix (`interior-perf.mjs honors`): shipped 818 calls
vs 847 with the interior hidden (within noise; before the fix 874 vs 797, the +77 being 19 meshes
drawn into 3 shadow cascades plus the main pass). 50 m 925 / 900, 200 m and 400 m identical,
inside 794 calls at 100 fps; walking in, worst frame 28.8 ms, no new programs.

Numbers: interior 21 meshes, 63,424 triangles, 8 lights, 21 materials, 91 collider boxes,
7 solids. Numbers before the polish: Frame at the inside pose (−452, 1.84, 66 → −470, 3.74, 45): 879 calls, 2.43 M
triangles, 186 programs, 77.5 fps. At 20 m out 874 calls / 2.62 M (no-interior baseline 797 /
2.43 M), 50 m 929 / 2.54 M, 400 m 959 / 2.48 M, street pose 1103 / 3.13 M / 176 programs. Walking
in: no frame over 50 ms, no new programs, worst frame 34.9 ms.

Shots (`docs/alt/shots/context/`): `int-honors-hall-vs-ref.jpg` (honors-web-4 left, render
right), `int-honors-hall.jpg`, `int-honors-lobby.jpg`, `int-honors-corridor.jpg`,
`int-honors-hall-south.jpg` (south end wall), `int-honors-entrance-daynight.jpg`
(portal and courtyard, day top, night bottom),
`int-honors-walkin.jpg`.

Gaps: the hall is one storey (no upper gallery); chairs and tables are kit boxes; the
library shelves are a canvas texture; only one corridor stub, no rooms.

| Asset | Source | Author | Licence |
|---|---|---|---|
| All interior surfaces, wordmark and book spines | generated in code (ashlar and `textTex` canvas textures, kit geometry) | own work | own |
| Honors interior photos (reference only) | https://www.csoinc.net/projects/honors-college-and-residences/ | CSO Architects | needs-clearance |

## Interiors: Ford Dining Court (`hotspots/ford-dining.js`, `hotspots/lib/ford-interior.js`)

Spaces, all reachable on foot from the SE glass entrance (double doors in the curtain wall):

* **Entrance lobby.** The SE glass wing: champagne mullions with interior mullions in line
  with the exterior, terrazzo floor, steel round columns, downlights, a host counter, a
  "Today at Ford" menu board and the FORD DINING COURT sign over a 10 m opening into the hall.
* **Main dining room.** The gabled hall from scholer-0201-39: a timber lattice ceiling hung
  under dark steel girders, white drum pendants on long cords, a brick east wall with the
  tall slot windows and wall sconces, two murals on the end wall, and the curved mezzanine
  (white parapet, glass rail, steel columns, navy banquette under it with tables). Kit
  furniture: maple four-tops (west field) and round four-seat tables (east fields) in two
  blocks each side of a 3 m cross aisle, plus the long communal table.
* **Thyme Square servery.** Through two openings in the hall's west wall: an acoustic tile
  ceiling, the round soffit with the blue cove ring and blue glass pendants over the
  salad island, glossy white terrazzo with a magenta terrazzo band hugging the island,
  steel pans heaped with salad under angled sneeze guards (front glass, glass shelf, steel
  rails), the "thyme square" name on a green produce backdrop over the salad/deli station,
  beige stone tile to 2.4 m on the station walls and warm plaster above, and wall
  stations with signs (Grill, Pizza, Desserts).
* **Upper dining gallery** (scholer-0201-24 stair, -33 upper room). The mezzanine is now a
  walkable second room. A straight flight of 18 grey terrazzo risers (0.167 m by 0.29 m,
  1.3 m wide) rises south along the west wall from the north end of the mezzanine, cut into
  the deck. It has a limestone stair wall, steel handrails on both sides, a glass guard on
  the deck edge of the slot and cans over it. Up top: an acoustic tile soffit, a navy
  tufted banquette on the west wall with five square two-tops (maroon and grey-blue
  tops, dark pedestals), cherry chairs, warm artichoke-style pendants over each table,
  two murals, and the curved glass rail looking over the hall. One light (moved from the
  lobby, which now has one) lights the gallery and its stair. Touch-up (coordinator notes, no
  colliders): the treads take a little emissive from their own terrazzo map so they read
  mid-grey in the slot, the deck columns are matte painted (limestone white, no metal), and the
  two-tops are a laminate with a faint streak and speckle map that also drives the roughness.

The servery island now has perforated silver front panels in maple frames, and three
set-back plate cubbies with two shelves of white plate stacks (scholer-0201-65). The
station counters have the same perforated fronts. Each pan is a heaped mound of pieces in
two tones of one dish instead of three loose boxes. The hall lights are a bit stronger
(30 → 36) and the ceiling between the lattice is lifted.

Hero glass: the gable windows, the hall's east slots, the SE curtain wall and its east return
use their own glass mesh. While the interior is shown it swaps to clear glass
(`update()`), so you can see in from outside, and at night the lit room shows through.

References: `reference/alt/ford-dining/interior/` (scholer-0201-24, -33, -39, -65; see
`sources.txt`). Reference only, nothing taken as a texture.

Colliders: **changed.** The shell solids are hollow now. The glass-wing prism is cut around
the servery and the lobby, the dining room, servery and lobby keep only the roofs above
their ceilings, and the SE curtain wall is strips with a door gap and a door-head collider.
The interior adds walls, mezzanine slab and furniture (80 boxes, 63 solids in the record).
Until the next re-audit, `collision-fixes.json` `ford-dining.add[0]` (an old plug over the
east aisle) still blocks the east third of the dining room, and `raise ["s",3]` is stale.
The walk test (`&colfix=0`) is clear on these paths: outside → doors → lobby,
lobby → hall → south end, the cross aisle, and hall → servery.

Polish pass: servery as above; the dining room light, pendant pools and lamp glow are
warmer, the lattice and plaster warmer, and the carpet is the photo's grey-blue small
diamond tread. Interior meshes do not cast sun shadows.

Numbers: interior 34 meshes, 44,864 triangles, 8 lights (before the gallery 30 meshes,
37,346 triangles). interior-perf, shipped vs no interior: 400 m 789/789 calls, 200 m
526/566, 100 m 532/497 (streaming noise: the triangle gap is bigger than the whole
interior), 50 m 530/493 and 20 m 557/520 (the interior is shown through the glass up to
70 m, one call per mesh). Inside, 544 calls at 110 fps. Approach: worst frame 15 ms,
0 frames over 50 ms, 0 new programs.

Gallery colliders (**changed**): the mezzanine slab is split around the stair slot; there
is one solid per tread from the floor; and there are guards on the slot (x −470.6), the
north edge and every segment of the curved glass rail (to deck + 1.05 m). The deck
columns, the upper banquette and the five tables also have colliders. Capsule walk with
fixes ON: up the flight to deck y +3.0, along the gallery and back down OK. The guards
stop at x −470.18 (slot), z −520.03 (north) and the curved rail (−466.9 at z −510).
The old paths (lobby → hall, x −453.45 east aisle, hall → servery around the island) are
unchanged.

Shots (`docs/alt/shots/context/`): `int-ford-dining-vs-ref.jpg` (scholer-0201-39 left,
render right), `int-ford-servery-vs-ref.jpg` (scholer-0201-65 left),
`int-ford-servery-thyme.jpg` (island and the Thyme Square backdrop), `int-ford-dining.jpg`,
`int-ford-mezzanine.jpg`, `int-ford-servery.jpg`, `int-ford-lobby.jpg`,
`int-ford-entrance-daynight.jpg` (entrance and east side, day top, night bottom),
`int-ford-walkin.jpg` (outside, doors, lobby, into the hall), `int-ford-stair.jpg` (the
flight from the hall), `int-ford-stair-up.jpg`, `int-ford-upper.jpg` (the gallery),
`int-ford-upper-view.jpg` (over the rail into the hall), `int-ford-upper-night.jpg`,
`int-ford-island.jpg` (perforated fronts and plate cubbies).

Gaps: chairs and tables are kit boxes; the stair is a plain straight flight inside a
slot, where the photo's stair is a wider open flight in a terrazzo concourse; the gallery
has no windows (the west wall is the servery wing).

| Asset | Source | Author | Licence |
|---|---|---|---|
| All interior surfaces, signs, murals | generated in code (canvas textures, kit geometry) | own work | own |
| Ford interior photos (reference only) | see `reference/alt/ford-dining/interior/sources.txt` | Scholer Corporation | needs-clearance |

## Interiors: CoRec atrium (`hotspots/cordova.js`, `hotspots/lib/cordova-interior.js`)

The east entrance of the France A. Córdova Recreational Sports Center, behind the angled
three-storey glass box. Reachable on foot through the glass vestibule under the sign canopy.

* **Vestibule.** Two pairs of double glass doors in the outer line and two in the inner line,
  silver frames, a rubber walk-off mat, a white header and LED downlights.
* **Atrium.** Polished cream terrazzo with the black and gold inlay bands (it carries up
  onto the decks), silver columns on black bases, the level 2 decks with yellow fascias and
  perforated metal guards, cardio machines along the glass and the balcony, the level 3
  running track (grey lanes, white lane lines), mid-grey upper walls to the yellow band at track
  level and white above, emissive orange, green, blue and gold LED bars (one solid colour
  each, staggered heights, under the band) at deck level with
  white sconces between them, the MAC doors, the court windows above the track, and LED
  strips on a white beam ceiling. The ceiling carries a little emissive as a stand-in for
  bounce light.
* **Stair.** A switchback from the café corner to the east deck, in a hole cut in the deck:
  flight A runs north along the east wall, a landing on the brick, flight B runs back south
  onto the deck. 34 risers of 0.176 m, 0.29 m treads, flights 1.18 m and 1.3 m wide. A white
  core with a clear glass guard and steel rails faces the café and carries the PURDUE RecWell
  sign; a solid white wall separates the flights. The core has shadow-gap reveals (base
  gap, a stringer line along the pitch, two panel joints). Deck guards close the hole on three sides
  and leave the top of flight B open.
* **Climbing wall.** The sculpted grey tower in the rock-wall bays: faceted rock panels with a
  code-drawn relief normal map (blobs, cracks, panel joints), about 150 coloured holds, top ropes, a grey split-face CMU parapet with a cap, blue mats.
* **Front desk.** The white member services desk with the gold band and the PURDUE RecWell
  front, three screens, the hanging MEMBER SERVICES sign, a directory totem, the TV wall
  and clock on the brick, the olive lounge and the "fuel" café counter with its green glow.
* **Gym glimpse.** Ground-floor glass on the north brick wall, looking into a basketball
  court: maple floor with markings, white CMU with the blue stripe, trusses, LED strips,
  backboards, and mats on the end wall.

Shell: the box glass splits into a hero curtain (storefront and transom, which turns clear
while the interior shows), the upper glass (`ebglass`, which also turns clear), and a
vertex-coloured stand-in (`fk`: floors, deck edges, track, the rock quad, holds) that shows
from far away and hides once the interior is shown. The old rock, track and machine meshes
are gone, so the shell mesh count is unchanged. Interior meshes do not cast sun shadows.
`see` is 40 m: farther out you see the stand-in.

References: `reference/alt/cordova/interior/` (27 PurdueRecWell Flickr photos, see
`sources.txt`; rw-24965997414 balcony and lobby, rw-25070524024 rock wall, rw-23123973284
lobby from above) and `reference/hifi-v2/interiors/cordova/local-cordova-dusk-climbing-wall.jpg`.
Reference only. Every texture is drawn in code.

Colliders: **changed.** Zone M (the glass box massing) is hollowed into 9 pieces: the
deck slab, the upper slabs split around the rock pocket, and the roof above the ceiling.
The interior adds the glass lines with door gaps, columns, deck guards, desk, totem, café
counter, the climbing enclosure, furniture and the gym glass (129 solids in the record).
The stair pass (December) changes them again: the east deck slab is cut by the stair hole
(s 27.55 to 30.2, d 9.4 to 16), and the stair adds 32 tread boxes, the landing, the stepped
guard walls and three deck guards. Two café tables moved off the stair footprint: one now
stands at (22.1, 11.7), the other was removed. 183 solids in the record now.
`collision-fixes.json` still has old cordova plugs that fill the atrium until the next
re-audit. The capsule walk (r 0.32, h 1.8, step-up, `&colfix=0`) is clear: outside →
both door pairs → vestibule → atrium → desk; desk → past the columns → gym glass; along the
gym glass; atrium → café counter; vestibule → lounge. With fixes ON after the stair pass, the
walk goes café → flight A → landing → flight B → east deck (world y 5.49), along the west
strip and the east strip of the deck, and back down to the café. The only stops are on
purpose: the climbing parapet, the lounge sofa, and the three hole guards (E sd 30.57,
W 27.10, S d 9.03).

Numbers: interior 18 meshes after the stair pass (one more for the LED bars), about 16k
triangles, 8 lights. Far cost after the stair pass is unchanged: the same 59 visible meshes
at 50 m and 100 m and 14 at 200 m and 400 m. Frames inside are 670 to 1030
calls. Outside, by distance to the atrium (old → new calls, min/max of 5 samples): 20 m
666/712 → 682/729 (the interior is shown through the glass, +16 meshes); 50 m 674/722 →
719/719 (stand-in, same 59 meshes); 100 m 778/832 → 776/830; 200 m 848/888 → 847/887;
400 m 778/822 → 777/821.

Shots (`docs/alt/shots/context/`): `int-corec-atrium-vs-ref.jpg` (rw-24965997414 left),
`int-corec-climbing-vs-ref.jpg` (rw-25070524024 left), `int-corec-lobby-vs-ref.jpg`
(rw-23123973284 left), `int-corec-entrance-night-vs-ref.jpg` (dusk photo left),
`int-corec-atrium.jpg`, `int-corec-climbing.jpg`, `int-corec-desk.jpg`,
`int-corec-gym-glimpse.jpg`, `int-corec-deck.jpg`, `int-corec-entrance-daynight.jpg`,
`int-corec-stair.jpg`, `int-corec-stair-flight.jpg`, `int-corec-stair-top.jpg`,
`int-corec-walls.jpg`, `int-corec-atrium-night.jpg`.

Gaps: no stairs, so the decks and the track can't be reached; cardio machines, sofas and
tables are kit boxes; the rock is a faceted shell with box holds, not sculpted relief;
the gym is a glimpse box, not the real court hall; there are no people.

## Interiors: Lambert Fieldhouse hall (`hotspots/lambert.js`, `hotspots/lib/lambert-interior.js`)

The 1937 fieldhouse hall under its arched steel ribs, entered on foot from the west entrance
tower. Cleared by the coordinator to edit the athletics module `lambert.js` (the athletics
team is not active this phase); the edits there are kept to the hook, the door and the solids.

* **Entrance.** The west tower face opens on a bronze storefront (z -571.17 to -559.93, head
  3.0 m) with two door pairs swung open 90 degrees into the vestibule (clear openings 2.0 m by
  2.3 m), clear glass and transoms, limestone jamb reveals and a limestone landing outside.
* **Vestibule.** Cream terrazzo with a dark walk-off mat, grey wainscot under cream painted
  block, a trophy case with gold trophies, the LAMBERT FIELDHOUSE name, three LED strips, and
  a 4 m by 3 m opening (dark steel frame) into the hall through the west end wall.
* **Hall** (90 m by 50 m). Dark charcoal sport floor in the infield, a 5-lane charcoal oval
  with thin white lane lines and finish lines, the bright gold 8-lane sprint straight with
  upside-down lane numbers, a big gold and black motion P (15 m by 9.4 m), the pole-vault and
  high-jump pits (tan pad tops on black bases with PURDUE lettering on the sides, PURDUE TRACK & FIELD, the P
  square), uprights and bars, the long-jump sand pit and board, hurdle carts and PPP plyo boxes.
* **Balconies.** North and south: black fascias with PURDUE RECORD banners and BOILER UP /
  HAMMER DOWN, doors under them, an aisle and 5-row bleachers (4 sections each), rails, and a
  walkable stair at the open end of each (north at x -200.2 to -195.4, south at x -116.4 to
  -121.2; 0.3 m treads to the 3.25 m deck).
* **Walls.** Pilasters under every rib; arched daylight windows along the south wall; small dark
  windows and one big daylight window on the north; end walls of white block under dark brown
  brick with a limestone ledge, six tall daylight windows each (the centre pair taller), Big Ten
  pennants, the flag, a P banner, doors and scoreboards.
* **Roof.** 14 arched steel ribs (haunch posts, top chords, diagonals), four purlin lattices per
  slope, the dark grey fluted deck following the gable roof (off-white ribs read against it),
  130 bright LED bars, the speaker cluster.

Polish round (no collider change): infield darkened to charcoal, the gold straight and the P
brighter and bigger, the roof deck dark grey with brighter LED bars, PURDUE labels on the black
pit sides (tan tops kept, as in ref p01), and the lane lines thinner (3.6 cm, 4 cm on the
gold straight) so they no longer read heavy at distance.

Daylight windows follow the time of day (dark at night). The hall air is set to `fog: 1.3`
(the default dusty interior air veiled the far end wall of a 90 m hall). Interior meshes do
not cast sun shadows. `see` is 80 m; the dark void quad in the storefront shows while the
interior is hidden.

`lambert.js` edits: (1) import and call `lambertInterior(Y0)`, flatten the terrain under the
hall / vestibule pads (below the slab) and level the west apron (paved); (2) the west tower face
segment of the ring is split around the storefront (stone walls either side, only the band above
the head over it, the base course split); (3) the flat H3 cap is now only over the front block
(z >= -539.75) plus a 0.35 m slit by the east gable, so the hall is hollow under the gable roof;
(4) the west tower's door glass quad is replaced by the void quad (`update()` hides it while the
interior shows); (5) the RAW ring solid and the hall rect solid are replaced by a shell: the
north strip, west walls around the vestibule (2a/2b), the front block, the east wall with the
east tower, the west gable top, a lintel over the opening, the vestibule ceiling, the east gable
top, and the gable roof as 12 stepped bands per slope (top at the band's mid roof height, max
0.36 m off the drawn roof), plus the interior's solids; (6) the module returns `boxes`,
`interiorBoxes`, `lights`, `navOpen`, `interior`, `noGrass`.

References: `reference/alt/lambert/ps-lambert-p00.jpg` (east end looking west) and
`ps-lambert-p01.jpg` (SE balcony looking WNW), Purdue Athletics facility photos
(needs-clearance); the Tichnor postcard for the exterior. Reference only. Every texture is
drawn in code.

Colliders: **changed** (Lambert squares). 33 interior solids plus 257 boxes (stairs,
bleachers) and 33 shell solids. Capsule walk (r 0.32, h 1.8, step-up, fixes ON on
map-refine d026f428 + this branch): outside → door pair 1 → vestibule → opening → hall, and
the same through door pair 2, and back out; a lap around the track; up the north stair
(world y 3.61 to 6.81), along the north aisle to x -170 and back down; the same on the south
stair to x -150. The only stops are on purpose: the balcony fascia rail and the pole-vault
pit.

Numbers: interior 19 meshes, about 16k triangles, 5 lights (4 hall, 1 vestibule). Calls
(shipped / no interior): inside 394; 20 m 508 / 488; 50 m 530 / 510; 100 m 506 / 506; 200 m
545 / 545; 400 m 632 / 586 (the first sample of the run, before streaming settled). The
approach has no frame over 50 ms and no new programs.

Shots (`docs/alt/shots/context/`): `int-lambert-p00-vs-ref.jpg`, `int-lambert-p01-vs-ref.jpg`
(ref left), `int-lambert-hall-daynight.jpg`, `int-lambert-walkin.jpg`,
`int-lambert-vestibule.jpg`, `int-lambert-roof.jpg`, `int-lambert-entrance-daynight.jpg`,
`int-lambert-entrance-oblique.jpg`, `int-lambert-air.jpg`.

Gaps: the ribs stop on pilasters at 5.4 m rather than dropping to the floor behind the
bleachers; the speckled floor is coarser than the real one; no people, no hanging nets or
pole-vault standards detail; the east and south tower doors stay closed.

## Interiors: Morgan J. Burke Aquatic Center natatorium (`hotspots/aquatic.js`, `hotspots/lib/aquatic-interior.js`)

The natatorium and its north lobby, entered on foot from the plaza under the white entrance
canopy. Cleared by the coordinator to edit `aquatic.js` (kept to the hook, the opening and the
solids) and, for one line, `trec.js` (below).

* **Entrance.** A 4.5 m by 3.3 m opening in the NL brick face at the canopy's west end
  (x -781.0 to -776.5), with a precast head. The interior draws the storefront: glass side
  lites, a transom and sliding leaves standing open (2.2 m clear by 2.4 m).
* **Lobby** (13 m by 12 m, 7.6 m ceiling). Speckled terrazzo with the gold and black motion P,
  grey CMU wainscot under cream block, the MORGAN J. BURKE BOILERMAKER AQUATIC CENTER sign, a
  desk, high windows, and a glass partition onto the north deck with two open door pairs
  (1.8 m by 2.3 m).
* **Hall** (35 m by 81 m; 18.4 m ceiling, stepping to 12.6 m over the south block). White
  small-tile decks, and a 50 m 8-lane competition pool split by a walkable bulkhead, with lane
  lines and T ends, end-wall targets and lane ropes (gold near the walls, black with blue).
  Starting blocks with lane numbers and the P plate. A dive well with 1 m and 3 m springboards
  and a 5 / 7.5 / 10 m platform tower. Aluminium bleachers on the east (4 sections, 6 rows,
  walkable aisles, a top rail). A gold wall band under a navy line with cream CMU above,
  white NCAA pennants alternating with blue triangles across the hall, small gold and black
  pennants on the side walls, high daylight windows (west, north), dark windows high on the
  east, the scoreboard and the records board on the south wall, the P on the dive well wall,
  and white trusses with LED fixtures under the roof deck.
* **Dry basins.** The pool and dive well floors are walkable at -1.94 m (module frame) and
  reached by corner step stairs with rails (pool SW and NE corners, dive well NW). The water is
  a transparent sheet at -0.1 m. Its caustic texture scrolls with one texture offset per
  frame, only while the interior is shown. Swimming is not simulated.

Daylight windows follow the time of day (dark at night). The hall air is `fog: 1.1`. Interior
meshes do not cast sun shadows. `see` is 70 m, and `show` 8 m. A dark void quad fills the
opening while the interior is hidden.

`aquatic.js` edits:
1. Import and call `aquaticInterior()`.
2. The NL north face has the entrance opening: the precast base and brick get a hole, and the
   precast head goes over it. The old drawn door glass is replaced by the void quad (in
   `extraNear`; `update()` hides it while the interior shows). The opening test allows a
   0.25 m margin from the face ends (EX0 sits 0.49 m from the corner).
3. The zone prisms are replaced by a shell. Every zone is cut on one grid around the rooms
   (hall north / south, lobby) and merged into runs. The rooms get roof slabs from their
   ceiling to the zone top (`proxyFrom: 0`, `noNav`). Strips form the lobby's north brick wall
   beside and over the opening. The interior's solids are added.
4. The module returns `boxes`, `interiorBoxes`, `lights`, `navOpen`, `interior`, `noGrass` and
   `update`.
5. `afterLift` sinks the terrain under the hall and lobby decks (baseY - 0.6) and deeper
   under the basins (baseY - 2.7, with a 2.5 m apron).

`trec.js` edit (one statement, marked `aquatic:`): TREC builds three trees inside its group.
The tree impostor and shade chunk meshes carry a hand-set bounding box with a 12 m / 40 m
margin (`env/trees.js`). The loader's `groupBox` unioned it, so TREC's bbox flatten reached
x -794.7. That flatten runs after aquatic (module-id order) and lifted the terrain to -1.84 over
the west half of the pool and the dive well: grass inside the basin, and a floor 0.7 m too high
for physics. TREC now returns `treeBounds: 'real'` (world's opt-in, 7b860fa9), so the loader
measures the real tree extent and TREC's flatten ends at about x -820, z -97.8. TREC's own pad
still covers its building, walks and courts (`int-aquatic-trec-pad.jpg`). World has queued
the map-wide switch as a separate task.

References: `reference/alt/aquatic/fl-000-8682844277.jpg` (starting blocks, lane ropes),
`fl-001-23292345350.jpg` (gold band, pennants, bleachers), `fl-039-8738798330.jpg` (the
entrance). Reference only. Every texture is drawn in code (canvas), so there are no
`assets.md` entries.

Colliders: **changed** (aquatic shell and interior, TREC flatten extent). There are 28
interior solids, 194 boxes (stairs, bleachers, blocks, rails) and the split shell. The capsule
walk (G.physics.moveCapsule, r 0.32, h 1.8, step-up, fixes ON, `.scratch/aqwalk.mjs`) passes:
* plaza → opening → lobby, through both partition door pairs onto the north deck, and back
  out to the plaza;
* the west deck end to end, the south deck, and across the bulkhead;
* down each corner stair into the pool (south and north halves) and the dive well, across the
  basin floors at -2.54 world, and back up.

Expected blocks (all confirmed with moveCapsule): the east and west pool walls and the dive
well's north wall from the basin floor, and the bleachers' top rail (the aisles climb to it).

Numbers: interior 22 meshes, 22.4k triangles, 5 lights (4 hall, 1 lobby). Calls (shipped / no interior, eager page): inside 817; 20 m 863 / 811; 50 m 862 / 887; 100 m
863 / 828; 200 m 821 / 856; 400 m 745 / 745. Samples within about 50 calls of each other are
streaming noise. The 300 m to inside approach runs at 91 fps with a worst frame of 31.9 ms, no
frame over 50 ms and no new programs.

Shots (`docs/alt/shots/context/`): `int-aquatic-blocks-vs-ref.jpg`,
`int-aquatic-hall-vs-ref.jpg`, `int-aquatic-entrance-vs-ref.jpg` (ref left),
`int-aquatic-hall-daynight.jpg`, `int-aquatic-lobby-daynight.jpg`,
`int-aquatic-dry-basins.jpg`, `int-aquatic-bleachers.jpg`, `int-aquatic-air.jpg`,
`int-aquatic-trec-pad.jpg`.

Polish (after merge): the roof deck, trusses, ceiling and walls use a fully desaturated env map
(`greyEnv`) and neutral grey/off-white colours, so the ceiling no longer reads teal. The water
sheet and the basin floor glow fade (opacity 0.6 → 0.08) in `onBeforeRender` when the eye is
below the sheet, so from a basin floor the pool reads dry. Rect audit (04:33Z): the shell has
no gap at x -768 / -760 (moveCapsule stalls at -768.92 from the hall and -751.3..-753.1 from
outside), so no plugs. The E-zone shell runs now top out at the drawn roof deck (zone h - 0.9,
5.70 world) instead of the thin parapet (6.61), marked `aquatic:` in `aquatic.js`.

Gaps: there are no people, no water polo goals or backstroke flags, and the west leisure pool
behind the window wall stays exterior only.

## Interiors: Amelia Earhart Terminal (`hotspots/airport-terminal.js`, `hotspots/lib/airport-terminal-interior.js`)

The lobby and gate lounge of the Purdue University Airport terminal, entered on foot from the
landside plaza through the cream portal on the north face. Cleared by the coordinator to edit
`airport-terminal.js` (hook, door, solids split, marked `context:`).

* **Portal.** The middle two glazing bays of the portal (x -1480.9 to -1478.9, 2.5 m high) are
  sliding doors parked open behind the side lites. The room side gets its own frame: full height
  jambs and door bay posts, the meeting post only above the door head, and no sill bar across
  the door bays.
* **Lobby** (18.5 m by 14.6 m between the bag room and the service corridor, 5.6 m to the black deck). Polished grey concrete with the large gold
  motion-P inlay. The long dark mural on the east wall carries a sepia Earhart portrait,
  "WELCOME TO / AMELIA EARHART TERMINAL / PURDUE UNIVERSITY AIRPORT" and a ghosted Electra, behind
  a belt stanchion line. United check-in counters, kiosks and the baggage sign stand on the west
  side. A white partition at the south end holds the TSA checkpoint (X-ray with roller tables,
  walk-through arch, open exit lane), the Baggage Claim doors and the hanging TSA / Baggage
  Claim signs.
* **Gate lounge** (22 m by 18 m). Black beam seating in back-to-back rows (three bands, two
  groups) facing the apron windows, a TV, the gate desk and sign, the FIDS, and restroom doors.
* Both rooms share a white wall with a black band, a black open ceiling (deck, open-web joists,
  girders), round black ducts with diffusers and white flat LED panels.

Five lights (lobby and lounge). Interior meshes cast no sun shadows. The build is lazy:
colliders, lights, `interiorBoxes` and `navOpen` come from a dry plan at load, the meshes on
first approach.

`airport-terminal.js` edits (all marked `context:`):
1. Import and call `airportTerminalInterior(ab)`.
2. Glass split. The portal `sash()` now draws only the frame and transom. Its side lites and
   transom glass, the south airside sashes and the lounge window go to a new glass group (GE);
   the door bay glass goes to GD. The bag room window stays in the old group. While the interior
   shows, `update()` swaps GE from the parallax glass to a clear glass mesh that shares its
   geometry and hides GD (the doors read open). The door pulls are removed.
3. Solids: the AE prism is replaced by a shell in world y: north strips either side of the
   door gap, a lintel from the door head (`noNav`, `proxyFrom`), the south, west and east walls,
   a roof slab from the deck to the top (`proxyFrom`), and the interior's solids.
4. The module returns `covers` (TM, the plaza slab, AE, so the terrain stays under the
   footprint), `boxes`, `interiorBoxes`, `lights`, `navOpen`, `interior`, `noGrass` and `update`.

References: `reference/alt/airport-terminal/earhart-terminal-interior-lobby.jpg` (mural, P,
stanchions, TSA sign), `earhart-terminal-interior-blockp.jpg` (counters, kiosks, United sign,
Baggage Claim), `earhart-terminal-gate-lounge.jpg` (seating, ceiling, windows). The portrait is
Wikimedia Commons "Amelia Earhart, 1928.jpg" (Wide World Photos, public domain), sepia toned at
`public/campus/hotspots/airport/earhart-portrait.jpg` (in `assets.md`). Everything else is canvas.

Colliders: **changed** (the AE prism becomes a shell plus interior boxes; 9 solids, 30 boxes).
The capsule walk (G.physics.moveCapsule, r 0.32, h 1.8, step-up, fixes ON, `.scratch/atwalk.mjs`)
passes: plaza → door gap → lobby → TSA exit lane and the arch lane → lounge aisles → gate area
→ back out to the plaza, on a floor at -6.43 world. Expected blocks (all confirmed): the X-ray
roller table, the north wall from inside and outside, the side lites from both sides, the south
wall from outside and the closed airside door from inside, the west and east walls both ways,
the partition, the counter, the mural stanchions and the seating bands. Ground tops: floor
-6.43, roof -0.42, lintel -0.03, plaza -6.57.

Numbers: interior 12 meshes, 19.2k triangles, 5 lights, within the 30 / 90k / 5 budget. Calls
(shipped / no interior): inside 415; 20 m 410 / 364; 50 m 414 / 368; 100 m 384 / 384; 200 m
371 / 371; 400 m 402 / 402. fps 92 to 117 throughout. The approach run (27.8 s) holds 115 fps
with a worst frame of 30.3 ms, no frame over 50 ms and no new programs.

Shots (`docs/alt/shots/context/`): `int-airport-lobby-vs-ref.jpg`,
`int-airport-blockp-vs-ref.jpg`, `int-airport-gate-vs-ref.jpg`, `int-airport-tsa.jpg` (ref
left), `int-airport-lobby-daynight.jpg`, `int-airport-exterior-daynight.jpg`.

Gaps: there are no people, no baggage claim room or restroom interiors, the bag room and the
service corridor stay solid, and the airside door is closed.

Polish (after merge, no collider change):
* **Screens fixed.** The screen material read `this.atlas` with `this` bound to the definitions,
  so it had no map. Every screen (TV, FIDS, kiosks, gate sign, exit signs) drew plain white. The
  lazy material getter now binds the material set.
* **Floor.** A lighter, even terrazzo field with fine aggregate (22k flecks per tile, repeated
  1.6 times per 2 m). The large dark blotches are gone. Colour 0xdcdad6. Roughness goes from 0.22
  to 0.34 and env from 1.2 to 1.0, so the point lights give a soft sheen instead of two hot spots.
* **Ceiling.** The ducts get lighter seam bands every 1.2 m (spiral duct). The drops are longer
  (to 3.9 m), with large round diffusers in two greys. A grey sprinkler main runs along z, with
  branch lines every 3.2 m and pendant heads. A four-conduit bundle runs along the east side.
  These merge into existing buffers, so the mesh count doesn't change.
* **Mural.** The portrait panel is warmer sepia charcoal and meets the welcome panel on a slanted
  seam. "A LEGEND. / A BOILERMAKER." is set large (84 px, about 0.55 m) over the portrait's
  shoulder. A tan hanging "TSA →" sign over the mural's north end follows the ref, with the
  arrow turned to this layout's checkpoint (west).
* **Walls and seats.** Wall albedo is lowered (0xdedcd7). The dark base strip is now 0.16 m on
  every wall run. White wheelchair markers sit on the west end seats of the first two
  north-facing rows.

The interior is now 12 meshes, 23.0k triangles and 5 lights. The capsule walk re-run is
unchanged. Shot: `int-airport-polish.jpg` (mural, TSA sign, ceiling, accessible seat, TV, FIDS).
The other `int-airport-*` composites are refreshed. Perf (machine load about 12): calls with the
interior vs without are 370/402 at 400 m, 403/403 at 200 m, 416/416 at 100 m, 414/400 at 50 m
and 378/396 at 20 m, and 383 inside. The approach run's worst frame is 35.3 ms, with 0 frames
over 50 ms and 0 new programs.

## Interiors: Niswonger Aviation Technology (`hotspots/airport-niswonger.js`, `hotspots/lib/niswonger-interior.js`)

The lobby, the 2009 glass atrium and the old hangar bay of the Niswonger Aviation Technology
Building at the airport, entered from the west plaza through the lobby's door pair. Cleared by the
coordinator to edit `airport-niswonger.js` (owned by alt/airport, which isn't running); every
edit there is marked `context:`.

* **Lobby** (the glazed west vestibule). The door pair stands open, swung in. Cream walls, a tile
  floor, a walk-off mat, a directory and a bench, under the module's canopy soffit.
* **Atrium** (x -1329.4 to -1287, z 1200 to 1211.9). Cream tile with dark bands and a sloped white
  deck on doubled dark steel beams. There is a spiral duct, pendant fixtures, and sixteen hanging
  national flags plus Indiana's. A round grey sofa ring and cherry-wood boxes (one with a niche
  seat) sit at the west end. Along the north wall are the donor display with its navy "In Honor"
  screen and the office doors.
* **Original hangar wall** (the atrium's south side). Red brick with five tall barred windows
  and "PURDUE UNIVERSITY AIRPORT" laid in cream brick. It has a tan base, sills and soldier
  courses, a silver ledge, slim dark steel columns with a standpipe, black benches, and the open
  doorway into the hangar at its east end.
* **Hangar bay** (x -1316.2 to -1287.4, z 1212.6 to 1245.5). The 1930s hangar, now the maintenance
  lab. White-painted brick with glass-block strips, and a white deck on light trusses with LED
  strips and a red sprinkler run. The epoxy floor has yellow lines. Around it are workbenches with
  a pegboard, yellow cabinets, carts, an engine stand and a rolling stair.
* **Aircraft.** The Piper Seminole in Purdue livery at (-1304, 1222) and a Cirrus SR20 at
  (-1297, 1236.5), both nose north. They are `public/campus/hifi/airport-aircraft/seminole-purdue.glb`
  and `cirrus-sr20.glb` (FlightGear fgdata, GPL-2.0; the P livery is needs-clearance, in
  `assets.md`). Textured parts keep their material, and the untextured rest merges into one
  vertex-colour mesh. Colliders (fuselage, wings, tail) come from the dry plan.

Six lights: three in the atrium, three in the hangar. There are no interior shadows. The build
is sliced: `plan()` is a generator with nine yields. It runs whole on a dry kit at load
(colliders, lights, `interiorBoxes`, `navOpen`). On first approach it runs in 6 ms slices on a
mesh-only kit. `interior.warm` starts the aircraft fetch, paints one canvas per slice and makes
the materials. `build()` returns one memoised promise. The aircraft join the group when their
GLBs land.

`airport-niswonger.js` edits (all marked `context:`):
1. Import `niswongerInterior` and call it after `tb`.
2. **Lobby door bay.** The lobby sash is split into a left sash, a right sash and a transom over
   the 1.42 m door pair. The door glass goes to a new group GD. The mid stiles and pulls move to a
   new group DL.
3. **Glass swap.** `add()` returns its mesh. `update()` swaps the curtain-wall and lobby
   parallax glass for clear glass meshes on the same geometry while the interior shows, and hides
   GD and DL (the doors read open).
4. **Solids.** The lobby, glass-link (WG) and old-hangar (O) prisms are replaced by
   `int.shell` plus the interior solids. The shell is in world y: glazing either side of the
   door gap, a door head (`noNav`, `proxyFrom`), the canopy, the atrium's west and south-west glass,
   the junction pier, the brick wall with its doorway gap and lintel, the header over the lobby
   opening, the east upper strip, the sloped roof in four bands, the hangar's west, south and east
   walls, and its roof slab. The order of the module's solids changes.
5. The module returns `covers` (the three footprint rects), `boxes`, `interiorBoxes`, `lights`,
   `navOpen`, `interior` and `noGrass`.
6. The walkway `drapeRect` is clipped to x -1331.4 to -1329.6. It used to run on through the
   atrium as a grey slab.

Colliders: **changed** (35 solids, 39 boxes). Stale plugs: collision-fixes has three `add`
entries for this module. #24 sits inside the junction pier, so it's harmless. #25 is the fence
and #26 is outside the bay. None touch the door lane, the lobby to atrium opening or the hangar
doorway. The module's drop and raise lists are empty.

The capsule walk (G.physics.moveCapsule, r 0.32, h 1.8, step-up, fixes ON, `.scratch/niswalk.mjs`)
passes: plaza → door pair → lobby → atrium → sofa ring → along the brick wall → hangar doorway →
around both aircraft → back to the plaza via (-1329.5, 1194.5). The floor is at -5.97 world. All
28 expected blocks hold. These are the lobby glass north and south (in and out), the lobby's east
and south walls, the pier, the atrium west wall (in and out), the south-west glass (in and out),
the brick wall and its windows, and the atrium north and east walls. In the hangar they are the
west, south and east walls, both aircraft and their wings, the sofa and the door leaves. Tops:
lobby roof -0.3, atrium 5.72, hangar 2.47, lintel 7.1.

Numbers: the interior is 22 meshes and 25.0k triangles after the polish (21.0k before; the
aircraft are 8.6k) with 6 lights, within the 30 / 90k / 6 budget. The sliced build takes 395 ms of wall time. Perf (machine
load about 8), calls with the interior vs without:

| distance | calls | fps |
| --- | --- | --- |
| inside | 513 | 85 |
| 20 m | 483 / 494 | 72 / 78 |
| 50 m | 482 / 492 | 83 / 79 |
| 100 m | 509 / 477 | 76 / 86 |
| 200 m | 552 / 552 | 78 / 90 |
| 400 m | 592 / 560 | 75 / 65 |

The approach run (25.9 s) holds 83 fps. Its worst frame is 35.7 ms, with no frame over 50 ms and
no new programs.

Shots (`docs/alt/shots/context/`, ref on the left): `int-niswonger-atrium.jpg` (atrium, hangar
wall, event view), `int-niswonger-display.jpg` (donor display, plaza entrance),
`int-niswonger-hangar.jpg` (twin, maintenance). `int-niswonger-views.jpg` shows the lobby, the
hangar doorway, the ceiling, the wing by day, and the plaza, wing and atrium at night.
`int-niswonger-polish.jpg` shows the tug and roll cabs, the east benches and Cirrus chocks, the
sash windows, and the bay at night.

**Lobby night fill** (coordinator note: no seventh light). The lobby ceiling is one quad with a
baked canvas: the 0.6 m tile grid plus radial pools under each downlight, as an emissive map at
0.38. The east and south walls are wash quads with one baked scallop per bay, emissive at 0.14.
By day it barely shows, and at night the lobby reads lit from the plaza. This adds two meshes.

**Hangar polish** (coordinator notes: empty and pale vs the refs). The floor is a glossy white
epoxy (roughness 0.32, the interior probe at full weight with its colour dropped) with a 2 m
grey line grid and a saw cut every 4 m. The glass-block strips are now tall steel sash windows:
a sky-gradient pane texture plus real frame, mullion, glazing-bar and transom bars 5 cm proud.
They glow by day and go dark at night (an `update()` pump on the time of day). The deck carries
an emissive copy of its texture, the brick a faint warm self-light, and the three hangar lights
are warmer (0xfff2e0, 40). Clutter: two red roll cabs, a yellow tug with tow bar, a second
(yellow) engine stand, an A-frame ladder, two drums, two blue east workbenches with pegboards
and parts bins, blue legs on the west bench, a south-wall hose reel and yellow wheel chocks at
both aircraft. Interior meshes no longer receive sun shadows: the roof shell is collider-only,
so the sun map reached in and drew grainy streaks (trusses, tails) by day. The bay's haze is
0.3 (was the outdoor 1).

Polish colliders (new, `metal`): roll cabs at x -1316.15 to -1315.6, z 1217.2 to 1218.4 and
x -1294 to -1292.6, z 1244.85 to 1245.45 (1.45 m); the tug at x -1309 to -1306.6, z 1230.2 to
1231.4 (1.1 m); engine stand 2 at x -1305.2 to -1303.8, z 1238.6 to 1240.6 (1.15 m); the ladder
at x -1294.8 to -1294.2, z 1219.1 to 1219.9 (1.86 m); drums (r 0.29, 0.88 m) at (-1315.3,
1244.6) and (-1314.5, 1244.7); east benches at x -1288.1 to -1287.35, z 1231.2 to 1234.6 and
1239.6 to 1242 (0.92 m). Chocks, tow bar and hose reel have none. All clear of the navOpen
lanes and doors, and of collision-fixes #24 to #26.

Gaps: there are no people, offices or classrooms. The lobby floor still goes dark at night
away from the door. From outside, the glass-block strips stay dark at night. The old rolling
stair keeps its plain yellow rails. The hangar's big apron door stays closed and solid.

**W3 (glass block and plan partition).** By owner decision (board #34), the hangar's south and west strips are **glass
block inside and out**. The interior uses a glass-block texture whose glow follows the time of day (`currentTod`). Only the
north wall on the atrium-brick side keeps its steel sash. The exterior is dev's glass block again.

The south end of the bay is now laid out from the NISW space plan (floor 1, internal, at about 0.0374 m/px):
- **Partition:** a wall between hangar 115 and the room strip 120/121/122/1S01/124 at z 1238.3, with six door leaves
  (PDOORS) and an exit sign.
- **Room strip:** solid from 1238.3 to 1245.45.
- **Moved:** the trusses, the aircraft (Seminole to z 1219.06, Cirrus to z 1229.46) and the clutter move north to suit.

`reference/hifi-v2/interiors/airport-niswonger/layout-spec.md` marks each element photo-based, plan-based or inferred, and
lists the deviations: the hangar is 28.8 m wide against a real ~32 m, the atrium is narrower on the plan, the real west side
has sliding hangar doors, and the plan's racetrack outline is ignored.

Numbers: 22 meshes, 22.5k triangles and 6 lights. Inside: 151 fps; approach run: 132 fps, worst 13.1 ms, 0 new programs.
saltline-check day and night: ready, with 0 console errors. Shots: `int-niswonger-w3-day.jpg` and
`int-niswonger-w3-night.jpg`.

Colliders: **changed**, so the lander must re-bake. The hangar rect is x -1316.5 to -1287, z 1212.2 to 1245.8.

## Interiors: Holleman-Niswonger Simulator Center (`hotspots/airport-hangars.js`, `hotspots/lib/simcenter-interior.js`)

The SIML brick office wing and the simulator shed behind it, at the airport hangar row. You enter
through the wing's storefront door pair on the west side. Refs: `reference/alt/airport-simcenter/*`
(8 photos, needs-clearance). Cleared by the coordinator to edit `airport-hangars.js`. Every edit
there is marked `context:`.

* **Wing** (local x -6.24 to 0, z 0 to 17.64; origin Pn (-1775.49, 1157.66), yaw -0.171). There is
  a lobby with a walk-off mat, a bench, the HOLLEMAN-NISWONGER graphic, a schedule board and an
  EXIT sign. The ops room has a two-panel monitor wall with weather radar, a traffic display and
  the sim schedule, and a three-seat desk. The briefing room has a table and six chairs. Both
  rooms are behind partitions at z 4.98 and 12.48, with doors at x -2.1 to -1.1. The ceilings are
  dark acoustic tile with lay-in panels.
* **Shed.** A white liner on dark steel frames with LED strips and a sprinkler main, over a grey
  floor. A 2.4 m opening from the lobby leads into the lab: RTD consoles in two rows on carpet,
  two Redbird Xwinds behind a barrier, Frasca cubicles in light grey fabric (open to the west), a
  737 flight deck box with an overhead panel, glareshield, screens and a cumulus visual, and the
  Hawker 900XP Level D pod on its motion legs, behind a yellow rail and lit blue.

Textures: `simcenter-inst.jpg` (737 panels, G1000 screens) and `simcenter-vis.jpg`
(out-the-window views) are Wikimedia Commons crops listed in `assets.md`. Everything else is
drawn on canvas in code.

The build is sliced. `plan()` is a generator with yields between rooms, and it runs whole on a dry
kit at load for colliders, lights and `interiorBoxes`. Canvases are painted in `interior.warm`.
`build()` returns one memoised promise. There are 8 lights and no interior shadows.

`airport-hangars.js` edits (all marked `context:`):
1. Import `simInterior`. Call it after both slab datums.
2. `wallHoles` gets `o.holes` (plain openings) and `o.noCop`. Face 2 gets the 2.4 m opening into
   the shed, and loses the coping that stood proud of the liner.
3. The wing glazing goes to a new group, WG. The 4-bay storefront is split into sidelights, a
   transom, door glass (GD) and door leaves (DL).
4. `add()` returns its mesh. `update()` swaps WG for clear glass while the interior shows, and
   hides GD and DL.
5. **Solids.** The SIML shed and wing footprint prisms are replaced by `SI.shell` plus
   `SI.solids` (89 solids in the module record). The order of solids changes. `covers` keeps
   every footprint.

Colliders: **changed**. Stale plugs: collision-fixes has no `airport-hangars` entries, and no
world adds near x -1790 to -1750, z 1150 to 1205.

The capsule walk (r 0.32, h 1.8, fixes ON, `.scratch/simwalk.mjs`, floor -7.02) passes all 44
waypoints with 0 stalls. The route runs pad → doors → lobby → ops → briefing → opening → lab
aisle → Redbirds → Frasca → into the 737 → past the Hawker → out. Every expected block holds:
the sidelights and the wing's W, N and S walls (in and out), both partitions, the shared wall
(both sides), the shed's W, N, S and E walls (in and out where reachable), the Redbird barrier,
the 737 wall, the Hawker rail, a Frasca partition and a console. Head clearance in the jump test:
wing 1.25 m, opening 0.80 m, entrance 0.40 m, shed 1.79 m. No invisible tops.

Numbers: 16 meshes and 13.4k triangles (11.7k before the polish) with 8 lights, within the 40 / 150k / 8 budget. The
sliced build takes 108 ms of wall time. Every trace slice is under 1 ms, and the worst frame
during the build is 11.6 ms. Perf, calls with the interior vs without:

| distance | calls | fps |
| --- | --- | --- |
| inside | 319 | 138 |
| 20 m | 298 / 281 | 146 / 151 |
| 50 m | 317 / 299 | 144 / 154 |
| 100 m | 309 / 309 | 144 / 149 |
| 200 m | 316 / 348 | 142 / 136 |
| 400 m | 368 / 336 | 147 / 131 |

The approach run (25.4 s) holds 135 fps. Its worst frame is 27 ms, with no frame over 50 ms and
no new programs.

Shots (`docs/alt/shots/context/`, ref on the left): `int-simcenter-ops-lab.jpg` (ops room, lab,
Redbirds) and `int-simcenter-sims.jpg` (Frasca, 737, Hawker). `int-simcenter-views.jpg` shows the
lobby, the briefing room, the bay by day and at night, and the exterior by day and at night.

**Polish.** Each RTD console has a PFD and MFD, gauge faces and a switch row from the canvas
atlas, a ram's-horn yoke and a throttle quadrant. The Frasca cubicles have real seats (pan, back,
headrest, base) instead of boxes. The dark grainy smudges on the lobby and ops walls were sun
shadows, not probe noise: the shell is collider-only, so the sun map reached in. Interior meshes
no longer receive shadows. The haze boxes now set `fog` (bay 0.5, wing 0); unset, they got the
7x dusty-shed air. Colliders unchanged.

Gaps: there are no people and no instructor stations. The shed's east side abuts the link to 6W,
so its outside face can't be reached. The wing exterior and entrance are assumed, since there is no photo.

## Interiors: Hangar 6 propulsion lab (`hotspots/airport-hangars.js`, `hotspots/lib/h6-propulsion-interior.js`)

The east block of Hangar 6 (W3) is fitted out as a propulsion lab, with an engine test cell. The layout of room 100
(Aircraft Hangar, 6,086 SF) comes from the official space plan, HGR6-1083, 1st floor. The plan is internal: it is not
committed, and no occupant names are used. The plan supplies:
- the bay between the west room strip (x 0 to 6.25) and the east strip (x 29.9 to 36.29), both closed solids with their
  doors drawn shut;
- the 100A CMU box;
- the L screen wall;
- the portal-frame lines;
- the north doors: a personnel door with an exit sign, and a 3 m coiling door;
- the six-leaf apron door with its wicket.

Two placements are inferred: the test cell in room 110 behind the west partition (with the observation window and the
control desk outside it), and the lab's use as a whole. The real Powerplant Lab is in the Terminal Hangar 2 complex, and
the real test cells are NISW 108/110.

The look comes from `reference/hifi-v2/interiors/airport-h6/photos/` (Polytechnic Powerplant Lab, 4 photos,
needs-clearance) and from `reference/alt/airport-hangars/`. It has:
- a white epoxy floor with walk lines;
- block walls with a blue stripe;
- a ribbed deck with red sprinkler mains;
- a small turbofan on a blue stand with a work platform, and a big turbofan;
- flat-fours on orange stands;
- tool cabinets and posters, red roll cabinets, run booths and a rotor blade;
- in the cell, a turboprop on a black frame with baffles and a red prop line.

`reference/hifi-v2/interiors/airport-h6/layout-spec.md` marks each element photo-based, plan-based or inferred.

`airport-hangars.js`: the H6 shed doors move to u 8.92 to 15.69 (2 leaves) and u 17.29 to 27.45 (3 leaves), to match the
apron door's pier. The "6" sign moves over the pier (u 15.64 to 17.34). The SIM and H6 interiors go to the loader as one,
through `mergeInteriors`.

The build is lazy and sliced, like the SimCenter's. Colliders, lights and `navOpen` come from a dry run at load. There are
7 lights, served from the hotspot light pool.

Numbers:
- **H6 alone:** about 12 meshes and 13.7k triangles. The merged SIM+H6 group is 28 meshes and 27.1k triangles, with
  15 lights pooled (8 + 7). That is within the 40 / 150k / 8 budget per interior.
- **interior-perf** (viewpoint at SimCenter):
  - inside: 87 fps (worst 33 ms)
  - approach run (25.4 s): 86 fps, worst 34.9 ms, no frame over 50 ms, 0 new programs
- **saltline-check** with `?at=airport-hangars&interiors=eager`: day and night both ready, with 0 console errors.

Shots: `docs/alt/shots/context/int-h6-day.jpg` and `int-h6-night.jpg`. They show the cell, the desk and window, the
east wall, the exterior, the north wall, the big turbofan, and the bay from the south-east and south-west.

Colliders: **changed**, so the lander must re-bake. The H6 rect is x ≈ -1707 to -1667, z ≈ 1185 to 1214.

## Look rounds

* Round 1: grey boxes replaced; palette too uniform. Round 2: NE houses read well, hip
  roofs too dark (zone hip colour), trees near spawn only. Round 3: trees bucketed around
  spawn in shots (fixed in the shot tool), too few street/yard trees in the NE (veg bake
  respaced), bare trees invisible from the air (twig stipple in the impostor atlas).
  Round 4 (`r4-*.jpg`): church spires, NE street and yard trees dense, impostor forest at
  range, all poses error free.
  Round 5 (`r5-*`, `r5b-*`, full extent after world's zone): aerial trees green with few
  accents, shaded impostors, darker brick. Round 6 (`r6-*`): tennis fences, IM soccer goals,
  golf flags, baseball backstops/dugouts, water tower all render at the right places;
  street trees in leaf.

## Stats (full extent, after world's zone, 5.4k buildings)

* Context meshes 325, 548k triangles (massing + trees + landscape); whole frame at the
  aerial poses 3.1 to 3.7 M triangles, 600 to 800 draw calls (all teams). Landscape 63k
  triangles in 117 chunk meshes. Trees: 20,947 in the zone after filtering.

## Stats (READY 1, original zone, 466 colliders)

* 466 zone colliders, all non-hero ones rebuilt: 37 merged meshes (one draw each, one
  material), 43,670 triangles in total for the medium tier (walls are one quad per edge; all
  window, door and reveal detail is in the shader). Whole frame at the aerial poses: 1.38 M
  triangles, 207 draw calls (all teams' content).
* Textures: `facade-albedo.jpg` 1.3 MB + `facade-nrm.jpg` 2.3 MB (8 layers of 1024 squared).
* `ctx-buildings.json` 180 KB (5,434 buildings, full extent).
* No separate far LOD yet: at about 90 triangles a building the near mesh is already
  cheaper than the 5k far budget; the shader drops reveal ray marching with distance.

## How to check

* `index.html?walk=1&cam=x,y,z,tx,ty,tz&fov=f`; add `&ctx=0` for the old facades.
* `node tools/alt-context/shots.mjs` (poses in `tools/alt-context/poses.json`) writes
  `docs/alt/shots/context/`.

## Gaps (honest)

* Roof forms come from OSM `roof:shape` (2 buildings), `roofs.json` classes (60) and type
  defaults. A LiDAR roof shape bake is next; until then some flat roofed halls may be hipped
  and the other way round.
* Colours are per type palette plus hash, not yet sampled per building from aerial or
  Street View photos.
* Retail has storefronts and awnings but no signs. Today's zone has little State St
  retail; the extended zone brings it.
* Landscape still to do: baseball infield skins/mounds/bases (world draws outlines only),
  farmland rows and windbreaks in the SW, Horticulture and Pickett Park detail, golf bunker
  lips (OSM has no cart paths), foundation shrubs. Landscape furniture has no collision.
* Whole-map triangle count (3.7 M at aerial) needs a far LOD / culling pass on the context
  massing to be safe for M1 45 fps.

## Assets

| Asset | Source | Author | Licence |
|---|---|---|---|
| Bricks086 | https://ambientcg.com/view?id=Bricks086 | ambientCG (Lennart Demes) | CC0 |
| Bricks101 | https://ambientcg.com/view?id=Bricks101 | ambientCG (Lennart Demes) | CC0 |
| Bricks008 (limestone ashlar) | https://ambientcg.com/view?id=Bricks008 | ambientCG (Lennart Demes) | CC0 |
| Concrete034 | https://ambientcg.com/view?id=Concrete034 | ambientCG (Lennart Demes) | CC0 |
| WoodSiding009 | https://ambientcg.com/view?id=WoodSiding009 | ambientCG (Lennart Demes) | CC0 |
| CorrugatedSteel007A | https://ambientcg.com/view?id=CorrugatedSteel007A | ambientCG (Lennart Demes) | CC0 |
| RoofingTiles003 | https://ambientcg.com/view?id=RoofingTiles003 | ambientCG (Lennart Demes) | CC0 |
| Concrete031 | https://ambientcg.com/view?id=Concrete031 | ambientCG (Lennart Demes) | CC0 |
| forest_leaves_04 (1K, `ctx/litter-albedo.jpg`) | https://polyhaven.com/a/forest_leaves_04 | Poly Haven | CC0 |
| brown_mud_leaves_01 (1K, `ctx/litter-green.jpg`) | https://polyhaven.com/a/brown_mud_leaves_01 | Poly Haven | CC0 |
| `walk/grassflat-albedo-1k.jpg` (high-passed copy of `walk/grass-albedo-1k.jpg`) | https://ambientcg.com/view?id=Grass004 | ambientCG (Lennart Demes) | CC0 |
| Building footprints and tags, trees, woods, roads, barriers, golf, playgrounds, towers (veg and land bakes) | https://overpass-api.de (OpenStreetMap) | OSM contributors | ODbL |
| Dauch Alumni Center photo (reference, `reference/alt/chauncey/`) | https://www.flickr.com/photos/79578372@N00/3180770877 | thoth188 | CC BY-NC-SA 2.0 |
| Rise on Chauncey photos (reference) | brinkmannconstructors.com, mkskstudios.com (see `reference/alt/chauncey/sources.txt`) | Brinkmann Constructors / SkyView Aerial Imaging, MKSK | needs-clearance |
| Verve photo (reference) | https://www.wdgarch.com/storage/upload/projects/cover/11215-13_LoRes.JPG | WDG Architecture | needs-clearance |
