# Heavilon Hall site (HEAV)

Module: `packages/saltline/src/campus/hotspots/heavilon-site.js` (`id: 'heavilon-site'`, `replaces: []`).
Textures: `packages/saltline/public/campus/hifi/heavilon-site/` (concrete col/nrm/rgh), 0.46 MB. Mulch and plant atlas are canvas textures.

## Current state of the site

Heavilon Hall (1959; ArcGIS footprint x 142.3…227.8, z 105.8…125.1) was razed in autumn 2024 (ArcGIS RazeYear 2024, Purdue Exponent 2024 and 2025 coverage). The ECN webcam cam91 on the Union roof shows the lot finished as a green by May 2025 and unchanged in September 2025: lawn panels cut by an X of light concrete walks, two short N–S walks on Brown Lab's entrance axis (x ≈ 185) with perennial beds between them, young trees in the lawns, and black post lanterns along a new walk on Brown's south face. The OSM survey of the new green (paths way/1426753167…1426753175, lawns and gardens way/1426753176…1426753185) matches the webcam and is the layout used.

campus.json has no Heavilon zone, so no old massing has to be removed.

## What is built

- Walk along Brown's south face (z 99.0…102.2) with the jog to the east walk, the entrance plaza on Brown's door axis, two N–S walks, the X of diagonal walks and the round landing at the Academy Park walk (stacked heights so crossings do not z-fight). PBR concrete.
- Four perennial beds (OSM leisure=garden) in textured mulch, planted with alpha-card perennials (black-eyed susan, fountain grass, salvia, low shrubs) at a young-planting density with about 30% bare mulch, as in the 2025 frames.
- 14 Purdue black post lanterns, 5 steel benches facing Brown, 2 litter receptacles.
- 20 young trees (maple, linden, oak at 0.5–0.55 scale; ornamental pears in the beds).
- Lawn panels are the base campus grass (already present); `clear` covers x 130.8…239.6, z 99.0…135.2 so no base trees or furniture land on the walks.
- Far LOD: walks and beds as flat caps.
- Solids: lamps, benches, receptacles (21).

## Seam

Agreed with the Brown Lab helper (ed8c7c22): for x ≥ 130.8 this module draws everything south of z 99.0, including the walk on Brown's south face; Brown's module draws the building and everything north of 99.0 and the Wetherill east lawn (x 120.4…130.5). Base paths way/283274254 (x ≈ 130.8) and way/936496132 are left to the base.

## Stats

- Near: 4,496 tris, 7 draws. Far: 40 tris, 2 draws. 20 trees. Textures 0.46 MB.
- `view`: x 185.4, z 134.0, looking north up the entrance axis toward Brown (185, 100).

## Side by side rounds

Poses (`tools/hifi-poses/alt-academic-core-h1.json`): `heav-cam91` (webcam pose solved by PnP: camera (199.6, 19.0, 212.0) → (191.9, 10.2, 132.9), fov 35.4), `heav-eye`, `heav-air`, `heav-far` (`&far=1`).

1. Faceted clump flowers read as blobs; walks too dark. Replaced with alpha-card perennials and lighter concrete.
2. Seam moved to x 130.8 / z 99.0 after agreeing with the Brown helper; paving and `clear` trimmed to match.
3. Beds too dense and saturated against the young 2025 planting; spacing raised to 0.95 m, 30% bare, greener grasses with fewer plumes; litter bins added.

Final shots: `docs/alt/shots/academic-core/heavilon-site-{sbs-cam91,sbs-eye,eye,air,far}.jpg`.

## Honest gaps

- The webcam view is dominated by Brown Lab, which is another helper's module and not yet in the hotspots folder, so the cam91 side by side shows only the ground plane.
- Lawn is the base grass shader, not a separate turf texture.
- Plant species in the beds are approximated from 640 px webcam frames.
- Tree positions follow the webcam frames and are approximate to about 2 m.

## Assets

| Asset | Source | Author | Licence |
|---|---|---|---|
| conc col/nrm/rgh | https://ambientcg.com/view?id=Concrete034 | ambientCG | CC0 |
| mulch, plant atlas | procedural canvas in the module | FolkTown | project |
| Layout | OSM ways 1426753167…1426753185 | OpenStreetMap contributors | ODbL |
| w01 reference | Purdue Exponent, Feb 2025 (URL in `reference/alt/heavilon-site/sources.txt`) | Purdue Exponent | needs-clearance |
| w02 reference | basedinlafayette (Dave Bangert) substack | Dave Bangert | needs-clearance |
| w03 reference | pinolaphoto smugmug, Nov 2024 | Dave Wegiel | needs-clearance |
| w04, w05, w06, w09 references | https://engineering.purdue.edu/ECN/WebCam/cam91/ frames 2024-12 to 2025-09 | Purdue ECN | needs-clearance |
