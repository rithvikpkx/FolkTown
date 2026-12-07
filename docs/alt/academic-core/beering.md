# Beering Hall of Liberal Arts and Education (BRNG)

Module: `packages/saltline/src/campus/hotspots/beering.js` (`id: 'beering'`, `replaces: ['way/117147176']`, `footprints: [FP]`).
Textures: `packages/saltline/public/campus/hifi/beering/` (brick, stone, tile; col/nrm/rgh, 1024² JPG), 1.5 MB total.

## What is built

- **West block** (two storeys over a raised base, 1990s red brick) x −206.2…−176.8, z 152.6…227.9: brick walls with stone water table, sill and belt courses that stop at openings, paired punched windows at the measured bay rhythm, stone frieze band under the eave, red clay hip roof (eave 13.6 m, ridge 18.4 m) with soffit/fascia and the grey rooftop mechanical boxes.
- **Drum**: the curved two‑storey rotunda on the south side of the west block (wall top 8.7 m, cornice 9.75 m) with the flat grey roof deck and banded stone courses.
- **Tower block** (7 levels) x −176.8…−133.1, z 171.4…189.6: brick with the tall dark curtain‑glass bays (parallax glass) between brick piers, top floor in cream stone with the colonnade attic (top 24.25 m, attic 27.2 m), the square stair/lantern tower with the stepped red hip and white loggia (lantern 31.2 m), and the higher NE block (28.6 m).
- **Entrances**: south porch with canopy and steps, west entrance, tower‑base doors; downspouts, rooftop units.
- **Site**: walks tying into Memorial Mall / Loeb fountain paths, lawn, mulch beds and hedges along the base, 14 trees (spruces and deciduous), lamps, benches, bike racks, the drum garden.
- **Far LOD**: 252 tris, 7 draws (boxes with bay textures and hip caps).
- **Solids**: 10 boxes (west block, drum, tower, NE block, porch, steps).

## References used

`reference/alt/beering/` w01–w42 (sources in `sources.txt`). Main matches: w02 (bcrmco drone, SE elevated, matched by PnP), w01 (drone south), w19 (south porch at eye level), w26 (Flickr, from SE at eye level), w21/w24 (cla.purdue.edu facade). Esri World Imagery ortho for the footprint (reference only).

## Measurements

| Part | Extent | Heights |
|---|---|---|
| West block | x −206.2…−176.8, z 152.6…227.9 | eave 13.6, ridge 18.4 |
| Drum | radius ~11 m on the south face | wall 8.7, cornice 9.75 |
| Tower block | x −176.8…−133.1, z 171.4…189.6 | top 24.25, attic 27.2 |
| Lantern tower | | 31.2 (LiDAR 30.5) |
| NE block | | 28.6 |

Terrain is flat (0.14…0.28), so everything sits at grade 0.

## Stats

- Near: 33,720 tris, 28 draws. Far: 252 tris, 7 draws. 14 trees. Textures 1.5 MB.
- `view`: x −122, z 236, looking toward (−158, 196).

## Side by side rounds

Poses in `tools/hifi-poses/alt-academic-core-h1.json`: `b-w02` (PnP solved, fov 31), `b-w01`, `b-w26`, `b-w19`, `b-air`, `b-far` (`&far=1`).
Final shots: `docs/alt/shots/academic-core/beering-{sbs-w02,sbs-w01,sbs-w19,w26,air,far}.jpg`.

Round 1 (v1) had wrong roof pitch, missing drum cornice and a flat tower top. Round 2 fixed the massing, added the attic colonnade, lantern and courses. Round 3 corrected the w02 camera by PnP and moved a lamp out of the porch.

## Hero interior (7 Dec 2026, plan-based): vestibule, commons hall, drum classroom

Code: `lib/beering-interior.js` (`beeringInterior`, colliders from a dry kit pass, meshes built lazily in 2 ms slices; canvases
and materials made in `interior.warm`). It replaces the earlier inferred lobby / corridor / classroom interior
(`lib/alt-academic-core-beering-interior.js`, deleted; its shots `int-br-*.jpg` removed). Layout, element sources (plan / photo /
inferred), colliders, budget and deviations: `reference/hifi-v2/interiors/beering/layout-spec.md`; poses: `poses.json` there.

- **Vestibule** behind the open porch doors (bronze storefront screens, brick linings, limestone band), into the **commons hall**
  along the west block's east side: horizontal cherry panel wall with brass reveals, the two college names in dark Title Case
  at mid-height and a large silver seal (Ø 1.5 m, as in the lobby photos), cherry dado with cap rail, cherry-edged coffer,
  pilasters, tile with sparse 2×2 checker inlays, acoustic ceiling with downlights, elevator stub, niches, a lounge behind a
  glass screen and a corridor stub.
- **Active Learning Classroom** in the drum, through two doors from the hall: 19 pod tables, projection wall, TVs on the
  facets; the drum's exterior windows get reveals and daylight panels that follow the time of day. The classroom doors
  have trim casings (no EXIT signs over them).
- Door pairs have seam colliders (mullion plus the swung leaves) and the porch side bays are closed, so the player
  enters only through the open leaves.
- The porch storefront glass (`mats().sglass`) is tinted while the interior is not drawn and clears when it is.
- `solids()` keeps indices 0–9; the west block, tall wing, tower and drum are split round the rooms. **Re-bake needed.**
- STRICT gate: 21 draws, 0 shadow, 19,116 tris, 8 lights, worst slice 2.8 ms.
- Shots: `docs/alt/shots/academic-core/int-brng-*.jpg`.
- Bake-6 review nit (render only): the cherry dado and cap rail now also run along the niche wall between the drum doors,
  on its three faces and both returns, so the drum-side wall of the hall is no longer plain cream.

## Honest gaps

- **Interior partly inferred.** The layout follows the floor plans and the finishes the photos; the classroom use of the drum and its furniture are inferred (see the layout spec).
- The player stands 5 cm below the interior floor surface (base y 0.05), the same as on the porch paving.
- The porch canopy is a straight box, not the slight curve in photos.
- Reference photos span 2008–2025; tree sizes follow the recent drone shots.
- The 2024 drum‑garden construction fence in w02 is left out (temporary).
- Conifer species approximated by the shared spruce.

## Assets

| Asset | Source | Author | Licence |
|---|---|---|---|
| brick col/nrm/rgh | https://ambientcg.com/view?id=Bricks059 | ambientCG (Lennart Demes) | CC0 |
| stone col/nrm/rgh | https://ambientcg.com/view?id=Concrete034 | ambientCG | CC0 |
| tile col/nrm/rgh | recoloured copy of `hifi/recitation` clay tile (see recitation report for its source) | as recitation | as recitation |
| Reference photos w01–w42 | URLs in `reference/alt/beering/sources.txt` (bcrmco.com, alamy, cla.purdue.edu, Flickr, purdue.edu, Purdue Exponent, activerain, fineartamerica) | various | needs-clearance (reference only, not shipped) |
| Footprint | OSM way/117147176 | OpenStreetMap contributors | ODbL |
| Hero-interior reference photos (13 files, not shipped) | `reference/hifi-v2/interiors/beering/`; per-file rows in `docs/assets.md`, section "beering hero interior" | various | **needs-clearance** |
| Interior reference photos i01–i02 (not shipped) | `reference/alt/beering/sources.txt`, interior section (Flickr: Steven Yang; mat231) | various | all rights reserved, **needs-clearance** |
| Interior canvases (tile, acoustic tile, carpet, cherry, brick, sign atlas) | procedural, `lib/beering-interior.js` | FolkTown (code) | project code |
