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

## Stats (today's zone, 466 colliders)

STATS

## How to check

* `index.html?walk=1&cam=x,y,z,tx,ty,tz&fov=f`; add `&ctx=0` for the old facades.
* `node tools/alt-context/shots.mjs` (poses in `tools/alt-context/poses.json`) writes
  `docs/alt/shots/context/`.

## Gaps (honest)

GAPS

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
| Building footprints and tags | https://overpass-api.de (OpenStreetMap) | OSM contributors | ODbL |
