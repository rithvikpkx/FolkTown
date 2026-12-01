# Team world: map extent, terrain, streets

Branch `alt/world`. Covers goals 1 to 3 of the world brief at a first level of quality. Streaming, furniture and polish come next.

## What changed

**Extent.** The `hifi-campus` zone now covers x −3350…+800, z −1460…+2450 (Bell Tower origin, z positive south) plus a ring of about 1 km. Old zone was about 1.8 × 1.3 km. The old file is kept at `data/raw/alt-world/hifi-campus-old.json` (gitignored).

**Pipeline** (`packages/map-tools/src/`):
- `alt-fetch-osm.py` fetches Overpass for the whole bbox and the ring, caching to `data/raw/alt-world/osm-extent.json`.
- `alt-fetch-dem.py` pulls USGS 3DEP bare earth from the 3DEP ImageServer. It writes a 1 m grid over the detailed area and 6 m over the ring, resampled through each tile's geotransform so there are no seams.
- `alt-bake-terrain.py 2.0` writes `public/campus/hifi/terrain-rg16.png` (2 m, 2136 × 2016), `terrain-ring-rg16.png` (12 m) and `terrain.json` (levels, 60 m blend, datum 189.95).
- `alt-bake-zone.py` (run with `uv run --with shapely`) writes `data/zones/hifi-campus.json` (4.2 MB) with these counts:
  - 5,412 buildings. Height comes from LiDAR `heightLidar` for 1,359, OSM levels × 3.6 m for 52, manual fixes for 5, OSM height for 1, and a type default for 3,995. Tiers: 1,400 medium, 4,012 low.
  - 7,313 paths, 2,411 areas (48 water, clipped to the ring with holes kept), 2,567 street features, 5,488 trees.
  - Each road carries hw, width, lanes/lanesF/lanesB, oneway, maxspeed, expressway, bridge, layer, junction, turn, sidewalk, ref and name.

**Terrain** (`campus/terrain.js`, `campus/ground.js`). Terrain is multi-level: a fine 2 m grid near campus and a 12 m grid in the ring, blended at the edge and chunked. The climb to Slayter, Mackey and Ross-Ade, the drop to the Wabash, and the bluffs all read. The ground shader paints by landuse (lawn, woods, farmland, pitches, golf and so on). Building pads are flattened by the existing loader.

**Water** (`hifi/street.js`). Big water areas (over 40,000 m²; the river, already hydro-flattened in 3DEP) are draped on the terrain. Ponds stay flat at their pad height. Holes are honoured.

**Streets** (new `hifi/roads.js`, on by default, `?roads=0` falls back to the old flat lines). Roads are built in 128 m tiles that stream around the camera: built within 520 m, dropped beyond 700 m, one tile every third frame, with a 6 ms cap.
- **Asphalt:** crowned ribbons at OSM width (lanes when width is missing) with a seven-vertex cross-section, CC0 asphalt PBR and a per-vertex wear tint. The crown flattens inside junctions.
- **Curbs:** a concrete gutter pan and a 15 cm curb on urban streets of 40 mph or less. None on expressways or bridges.
- **Walks:** concrete footways with scored 1.5 m joints, asphalt cycleways, and draped concrete plazas.
- **Parking:** draped asphalt lots with 2.75 × 5.4 m stall lines.
- **Markings** (worn paint): double yellow centre lines, dashed white lane lines from the lane tags, and white edge lines on uncurbed arterials. Stop bars at the 70 signalised junctions and at stop-sign approaches. Zebra, ladder or line crosswalks follow the OSM `crossing:markings` tags.
- **Bridges:** the deck is interpolated between the abutments, with slab, parapets, and piers every 24 m.

**Nav** (`modes/nav.js`). Footprints are now rasterised by scanline fill plus a foot-radius capsule along each edge. It gives exactly the same blocked-cell count on the old zone (118,627). On the new zone it builds in 32 ms instead of 62.7 s. Page ready fell from 90 s to about 5 s.

**View distance and haze** (`hifi/index.js`, `game/render.js`). Camera far is now 6000. Far haze is per-frame `G.render.tune.volFarHaze = haze / (1 + agl/250)` (default `?haze=0.12`), so the skyline and the hill read from km away and aerials stay clear.

## Numbers (this machine, headless Chrome, q=medium)

| | ms |
|---|---|
| terrain | 85 |
| hotspots | 1,358 |
| ground | 177 |
| massing | 126 |
| nav | 37 |
| roads prep | 911 |
| first road tiles | 212 |
| street | 359 |
| total build | 3,331 |

Page ready took 5.4 s before roads and 16.3 s on the last run, on a shared, loaded machine; this needs re-measuring. Every shot pose ran at 60 fps (vsync cap) with 2.2 to 3.3 M triangles and 350 to 1,130 draw calls.

## Shots

`docs/alt/shots/world/`: union, mall, state-grant, northwestern, third-mccutcheon, us231-state, harrison-roundabout, airport-road, hill, aerial. To regenerate them: `tools/hifi/ft-lock.sh node tools/alt-world-shots.mjs [pose…]` (poses are in `tools/alt-world-poses.json`).

## URL params

- `?roads=0`: old flat road lines instead of `roads.js`.
- `?haze=<n>`: far haze strength (default 0.12).
- `?at=<id>` and the T menu are unchanged.

## Known gaps and next steps

1. **Junctions:** no curb returns, corner fillets, turn arrows, medians, roundabout island curbs or driveway aprons yet. Bridge decks are visual only, with no walk floor.
2. **Furniture:** acorn lamps, cobra-heads, signal mast arms, stop and name signs, bus shelters.
3. **Streaming:** massing, trees and hotspots are not yet chunked or hidden by distance. There is no far layer for the ring. Enemy spawns and bots need limiting to the player's area. The 4 MB zone JSON could move into a public fetch.
4. **Heights:** 3,995 buildings still use type defaults (DSM minus DEM would fix that).
5. **Haze:** too white looking toward the sun, and there is a grey band at the apron edge in aerials.
6. **Polish:** landuse edges, manholes, drains, hydrants, bollards, bike racks.

## Assets

| Asset | Source | Author | Licence |
|---|---|---|---|
| OSM extract (roads, buildings, landuse, water, trees) | https://overpass-api.de (OpenStreetMap) | OpenStreetMap contributors | ODbL 1.0 (attribution required) |
| Bare-earth DEM | USGS 3DEP ImageServer, https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer | USGS | Public domain |
| Asphalt031 (1K colour, normal, roughness) | https://ambientcg.com/view?id=Asphalt031 | ambientCG (Lennart Demes) | CC0 |
| Concrete034 (1K colour, normal, roughness) | https://ambientcg.com/view?id=Concrete034 | ambientCG (Lennart Demes) | CC0 |
