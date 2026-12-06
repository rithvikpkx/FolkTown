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

## Lazy interior (Dec 2026): south lobby, main corridor, classroom

Code: `lib/alt-academic-core-beering-interior.js` (`beeringPlan`, a generator sliced by `runPlan`; materials are lazy and their canvases are painted in `interior.warm`). The south porch storefront is opened: its parallax glass is replaced by three plain glass quads (the two side bays and the transom), and the two door pairs stand open. The mullions stay and line up with the interior frames. The kit frame is origin [−168.05, 194.55] with yaw −π/2 and base y 0.05, so local +z runs west and local +x runs south. `show: 25`, `see: 60`.

- **Lobby** (x −176.6..−168.25, z 189.05..199.75, ceiling 4.4 m): terrazzo floor, a building sign wall, a lounge group, a teal TV wall, open storefront leaves.
- **Main corridor** (x −176.6..−142.6, z 185.45..189.05, ceiling 3.7 m): VCT, troffers, cork boards, wood doors in painted frames, and seating nooks with armchairs and a high-top table. The windows line up with the tower's ground-floor windows.
- **Alcoves** 1 and 2 off the corridor (ceiling 3.0 m), each with a bench.
- **Classroom** through a door (x −176.6..−166.55, z 176.95..185.15, ceiling 3.0 m): flat floor, rows of tables and chairs on a centre aisle, whiteboard and screen at the front.
- Upper floors are not modelled; the exterior glass still covers them.
- Colliders: `solids()` keeps indices 0–9 stable (`collision-fixes.json` drops `["s", 9]`). Index 1 is now the tower's north part (to z 176.65), and index 7 is the south part of the porch block (from z 199.95). `interiorSolids()` adds 17 entries at 10–26: tower blocks around the interior (E1a–E1d, TW-E2, the south strip), upper proxies over the corridor, classroom, both alcoves and the lobby (proxyFrom 0, noNav), the porch jambs, a recess lintel from 4.0 (noNav) and the two porch columns. The interior adds 67 dry-pass boxes (walls, furniture, the centre mullion between the door pairs, the open door leaves, noNav). navOpen gets the porch-to-lobby lane. A re-bake and rect audit are needed.
- Budgets: 8,396 tris, 29 draws, 7 lights, castShadow false. Node mesh pass: 8 slices, the longest 1.6 ms. Dry pass 3.5 ms.
- Walk-in, shooter physics (`.scratch/br-walkin.mjs`): porch, north door pair, lobby, both corridor ends, alcove 2 in and out, the classroom door, the centre aisle to the front, and out through the south door pair. The storefront side bay (from both sides), window wall, classroom table, corridor end, a nook armchair and the alcove bench all block. A jump in the lobby lands on the floor.
- Reference: `reference/alt/beering/interior/` (i01 basement corridor, i02 Vision Room; Flickr, all rights reserved, needs-clearance). These give the finishes (cream CMU, teal accent wall, wood doors in red frames, two-tone VCT, acoustic ceiling).
- Shots: `docs/alt/shots/academic-core/int-br-{approach,porch,lobby,corr,nook,class}.jpg`.

## Honest gaps

- **Layout inferred.** No free photos of the ground-floor lobby or main corridor were found. The plan is inferred from the shell, the two photos and the renovation scope, and is kept generic: no signature features are invented.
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
| Interior reference photos i01–i02 (not shipped) | `reference/alt/beering/sources.txt`, interior section (Flickr: Steven Yang; mat231) | various | all rights reserved, **needs-clearance** |
| Interior canvases (painted block, terrazzo, VCT, carpet, acoustic tile, cork, signage, whiteboard, screen) | procedural, `lib/alt-academic-core-beering-interior.js` | academic-core (code) | project code |
