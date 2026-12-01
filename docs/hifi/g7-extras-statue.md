# G7 extras: "The Boilermaker" statue (`props-statue`)

**Module:** `packages/saltline/src/campus/hotspots/props-statue.js`. The statue is "The Boilermaker" by Jon Hair, dedicated 4 November 2005: an 18 ft, 5,400 lb bronze of a blacksmith in a hard hat hammering a plate on an anvil. It stands on John R. Wooden Dr, between Ross-Ade Stadium and Mollenkopf / the Football Performance Complex.

## What was built
- **Site.** The pedestal centre is at **(−256.8, −818)** in campus.json coordinates (x east, z south). This comes from the Esri z20 aerial plus Mapillary; the campus frame ≈ raw lat/lon-local + (0.2, −4.3). The figure faces **ESE** (world direction (0.914, 0, 0.406), bearing ≈114°), toward the lower plaza. His right leg trails back toward the road, and the hammer arm is on the SSW side. The site is flat at y = 0, as the contract requires.
- **Figure.** A posed human mesh about 7.1 m tall (hammer included; scaled up ×1.3 after the polish round so it dominates the pedestal as in the photos):
  - Built from the MakeHuman CC0 base mesh with the young muscular male targets, its default skeleton and weights, the CC0 casual suit 03 (shirt with sleeves cut short, plus jeans) and boots 03.
  - Heroic bulk: before posing, the rest mesh gets a skin-weight-blended displacement field (`"bulk": 1.4` in the pose JSON) that widens the chest and shoulders ×1.4, thickens the arms radially, enlarges the hands and makes the legs a little heavier. The skeleton and the fitted clothes follow, because MakeHuman joints are vertex groups.
  - Posed headless in Blender by `tools/g7-statue-build.py`, using FK for the spine, neck and head and two-bone IK for the legs and arms. Pose overrides are in `tools/g7-statue-pose.json`.
  - Added in code in the same script: a full-brim hard hat, a short-handled hammer in the raised right fist, a long leather apron (a grid laid over the body's front envelope from the chest to below the knees, skinned with averaged nearby body weights; the trailing right leg's weight is handed to the hips so the skirt hangs instead of following it), a big blocky London-pattern anvil (×1.55) with horn on a wide tapered block close in front of him, a curved plate under the left hand, and a pry bar leaning on the block.
  - Exported as near and far GLBs (the far one is decimated to 2,600 tris), then packed with `tools/g7-statue-pack.mjs` (gltf-transform: dedup, flatten, join, weld, quantize, meshopt).
  - In the module the figure uses one shared bronze `MeshStandardMaterial` (dark brown-black patina 0x1d1510, metalness 0.5, roughness 0.4: a slight sheen, no copper).
- **Pedestal and site, built in code:**
  - Black polished granite pedestal: a low chamfered plinth, a flared truncated-pyramid body, a vertical band and an overhanging polished cap slab, 2.0 m tall with a 5.3 × 4.4 m plinth footprint (plan scaled ×1.12 in the polish round to carry the bigger figure and anvil; `solids` derive from the same plinth octagon).
  - A bronze plaque on the front face.
  - A round gravel pad (r ≈ 5 m) and a crescent mulch band running N → E → S, lined with rows of round clipped shrubs on both edges (taken from the aerial).
  - Concrete sidewalks: the east sidewalk of John R. Wooden Dr (OSM 1073224742), the footway east to the plaza stairs (945019084) and the curved path (945019085).
  - Black railings where the footway meets the plaza stairs.
  - A twin-shoebox street light (8.6 m) WSW of the pedestal at the sidewalk edge.
- **LOD.** A camera pump swaps near and far at 200 m, with 10 m hysteresis; `?far=1` forces the far LOD. The far LOD is the 2.6k-tri GLB plus a one-loft pedestal and the pole. Ground planes (pad, bed, walks) stay visible at all ranges.
- **Robustness.** The GLB load (GLTFLoader + MeshoptDecoder, dynamic import) is wrapped in try/catch. On failure the module logs one `console.warn` and builds a procedural bronze stand-in figure, so `build` never throws.
- **Solids.** The pedestal plinth octagon and a 0.36 m square for the light pole.

## Numbers
Measured in-engine (`window.__stats`), with no console errors:

| | tris | draw calls | files |
|---|---|---|---|
| near (≤200 m) | 74,878 (figure 69,764 + pedestal, shrubs, light, railings, ground) | 11 | `statue.glb` 433 KB |
| far (>200 m) | 2,782 (figure 2,600 + pedestal loft + pole + ground) | 6 | `statue-far.glb` 24 KB |

**Rebuilding the GLBs.** The Blender script reads the MakeHuman files from `/tmp/g7s/mh/`, which is not in the repo. Re-download them first (URLs in the ledger), then run:

```sh
blender -b --factory-startup -P tools/g7-statue-build.py -- --render --export
node tools/g7-statue-pack.mjs
```

Total assets: **0.43 MB**, in `packages/saltline/public/campus/hifi/props-statue/`. All textures are 256² canvas textures (gravel, mulch, concrete speckle).

## Shots (`docs/hifi/shots/g7-extras/`)
Poses are in `tools/hifi-poses/g7-extras-statue.json`.
- `statue-vs-ref.jpg`: tour-Greek-1 and Mapillary 320337316269232 beside the same views in-engine.
- `statue-ref.jpg`: front 3/4 view from the ESE, low.
- `statue-road.jpg`: from John R. Wooden Dr, looking N.
- `statue-side.jpg`: from the SSW.
- `statue-air.jpg`: aerial view.
- `statue-far.jpg`: forced far LOD.

Two render-vs-photo rounds were done in-engine (the owner cut the requirement to 2 for props), after two Blender pose rounds (IK fixes, lean, hammer length).

**Fast-travel viewpoint:** eye (−250.0, 1.7, −804.5), on the footway SE of the statue; look at (−256.8, 4.0, −818).

## References
- **Reference photo:** `reference/desktop-campus-map/Research/exterior-references/tour-Greek-1.jpg`.
- **Working references:** `reference/hifi/props-statue/` (see its `sources.md`). They are Mapillary 320337316269232 (side view, the main reference for the pose), 2812524272357093 and 472489897173342, plus the Esri aerial crop.
- **Facts:**
  - https://www.purdue.edu/uns/html3month/2005/051103.Burke.statded.html
  - https://en.wikipedia.org/wiki/The_Boilermaker
- **Commons photo, not used** (the API returned 429): https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_08.jpg (Diego Delso, CC BY-SA).
- **OSM ways:** 945019084, 945019085, 1073224742, 5330616, 128488700, 128488702.

## Asset ledger
| asset | path | source URL | author | licence |
|---|---|---|---|---|
| MakeHuman base mesh, default skeleton and weights, targets (caucasian-male-young, universal-male-young-maxmuscle/averagemuscle-averageweight); posed and baked into the statue GLBs | packages/saltline/public/campus/hifi/props-statue/statue.glb, statue-far.glb | https://github.com/makehumancommunity/makehuman (makehuman/data: 3dobjs/base.obj, rigs/default.mhskel, default_weights.mhw, targets/) | MakeHuman team (Data Collection AB, Joel Palmius, Jonas Hauquier et al.) | CC0 |
| MakeHuman system assets: male_casualsuit03 (shirt and jeans), shoes03 (boots); fitted and baked into the GLBs | same GLBs | https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip | MakeHuman community | CC0 |
| Hard hat, hammer, anvil, block, plate, pry bar (modelled in Blender) | same GLBs | tools/g7-statue-build.py | FolkTown (generated) | project |
| Pedestal, ground, shrubs, railings, light, plaque, canvas textures | props-statue.js | (generated in code) | FolkTown | project |
| Mapillary street photos (reference only) | reference/hifi/props-statue/mapillary-*.jpg | https://www.mapillary.com/app/?pKey=320337316269232 (+2812524272357093, 472489897173342) | Mapillary contributors | CC BY-SA 4.0 |
| Esri World Imagery aerial crop (reference only) | reference/hifi/props-statue/esri-aerial-crop.jpg | https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/20/{y}/{x} | Esri, Maxar et al. | needs-clearance |
| tour-Greek-1 group photo (reference only, already in repo) | reference/desktop-campus-map/Research/exterior-references/tour-Greek-1.jpg | Purdue tour material | Purdue | needs-clearance |

## Gaps (honest)
- **Generic sculpt.** The face, hands and clothing folds are generic MakeHuman, not Jon Hair's sculpt. The shirt is a fitted casual-suit shirt with no rolled sleeves or work-shirt pockets. The bulk is a uniform displacement, not sculpted muscle. The apron is a smooth sheet, with no straps, pockets or folds.
- **Pose and props are approximate.** The pose is fitted by eye to two photos: the torso lean and the hammer angle are within roughly ±10°, and the stride and anvil height match the Mapillary side view. The anvil, plate and pry bar are simple shapes.
- **Flat site.** The real site slopes: the road climbs to the south and the plaza east of it is lower, with stairs. The module keeps everything flat at y = 0, so the stairs are only suggested by the railings, and the plinth is not stepped into the slope.
- **Missing surroundings.** No road, curb or trees are drawn; the base map and the tree layer are left to supply them. The Football Performance Complex north of the statue and Ross-Ade across the road are not part of this module.
- **No real plaque inscription.** The plaque is a blank bronze plate.
- **Far-shot framing.** The far shot uses the `?far=1` flag at the reference viewpoint; the distance swap works the same way (camera pump, 200 m).
- **Polish-round shots.** All six statue shots show the polished figure; `statue-road` and `statue-far` were re-rendered by the team lead.
