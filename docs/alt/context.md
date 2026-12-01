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

## Look rounds

* Round 1: grey boxes replaced; palette too uniform. Round 2: NE houses read well, hip
  roofs too dark (zone hip colour), trees near spawn only. Round 3: trees bucketed around
  spawn in shots (fixed in the shot tool), too few street/yard trees in the NE (veg bake
  respaced), bare trees invisible from the air (twig stipple in the impostor atlas).
  Round 4 (`r4-*.jpg`): church spires, NE street and yard trees dense, impostor forest at
  range, all poses error free.

## Stats (today's zone, 466 colliders)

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
* Landscape modules (golf flags and bunker lips, cart paths, fields furniture, farmland
  rows, Horticulture and Pickett Park detail, hedges, fences) are next, on world's extended
  zone.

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
| Building footprints and tags, trees, woods, roads (veg bake) | https://overpass-api.de (OpenStreetMap) | OSM contributors | ODbL |
