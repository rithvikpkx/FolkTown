# g7-extras: small props (drum, diversity tree)

Two `hotspots` modules, made by the small-props helper of g7-extras. Both follow the `build(G, zone) -> { id, group, solids, update, stats }` contract. They use world coordinates, sit on y = 0 and switch near/far through the kit's `lodPump` at 200 m.

## 1. `props-drum`: Purdue Big Bass Drum ("World's Largest Drum")

- **File:** `packages/saltline/src/campus/hotspots/props-drum.js`
- **Placement:** centre **(-402, 5)**, on the plaza north of Hagle Hall and clear of its footprint (x -420..-385, z 10–39). The drum axis runs N–S, so the heads face north and south.
- **Size (real):**
  - From Wikipedia, "Purdue Big Bass Drum": 7 ft 3 in × 3 ft 9 in in 1921, enlarged in 1937.
  - Model: head Ø 2.30 m, shell width 1.14 m, axis 1.95 m up, top at about 3.1 m. Wikipedia gives "over 10 ft" on the carriage.
- **Built:**
  - **Gold shell:** 16 panels with the white and black diamond pattern (3 diamonds per panel, alternating white and black panels as in the photos).
  - **Head art:** keyed from a CC-BY Flickr close-up. Includes the gold "Purdue" script with black drop shadow, the Optima-set arched "WORLD'S LARGEST DRUM", and the REMO label.
  - **Hardware:** black counter-hoops, chrome flesh hoops, 16 chrome tension rods with lugs.
  - **Carriage:** black tubular frame with a Model-A axle under the drum, **2 wire-spoke wheels** with gold rims, black tyres and gold hubs.
  - **Bars and legs:** push bars at both ends with chrome grips, and parking legs.
- **Correction vs the design note:** every photo shows **2 wheels**, not 4. The axle runs along the drum axis, so one wheel sits outside each head.
- **Solid:** the carriage rectangle, x ±1.36 × z ±1.2 about the centre.
- **Draws:** near uses 6 draws (shell, head, black, chrome, gold, rubber). Far uses 3 draws: a 24-gon shell, a 256 px head and black wheel/bar boxes.
- **Fast travel:** eye (-403, 1.6, -3), looking at (-402, 1.9, 5).

| | tris | draws | textures |
|---|---|---|---|
| near | 12,536 | 6 | head.jpg 2048² (320 KB), shell.jpg 512×768 (32 KB) |
| far (>200 m) | 392 | 3 | head-far.jpg 256² (20 KB) |

Total group assets: **0.37 MB**.

**Shots** (`docs/hifi/shots/g7-extras/`):
- `drum-sidebyside.jpg`: reference photo next to the render.
- `drum-tour.jpg`, `drum-34.jpg`, `drum-wheel.jpg`, `drum-aerial.jpg`, `drum-far.jpg`.

**Gaps (drum):**
- The second "u" of the head logo is hidden by the beater in every frontal photo. It is cloned from the first "u", and a faint seam or smudge remains near "rd".
- The head is lit by an emissive lift, because the Mylar reads bright in photos even when shaded.
- The parking legs and the exact frame tube layout are approximations from the parade photos.
- There is no drum mallet, crew or bass-drum cover.

## 2. `props-diversity-tree`: the Diversity Tree (painted sycamore by CL50)

TREE_SECTION

## References

**Drum** (small copies in `reference/hifi/props-drum/`, listed in `SOURCES.md`):
- Wikipedia "Purdue Big Bass Drum": https://en.wikipedia.org/wiki/Purdue_Big_Bass_Drum (dimensions, carriage on a Ford Model A rear axle, wire rims, Remo heads)
- Flickr, Maize & Blue Nation, CC-BY-2.0: https://www.flickr.com/photos/53276480@N07/37311067421 (head close-up, used for the logo key), …/37311065891, …/37311064981
- Commons: https://commons.wikimedia.org/wiki/File:Bbddrum.jpg (CC-BY-3.0), File:Pu_drum.jpg (PD), File:Purdue_Drum.jpg (PD), File:Worldslargestdrum.JPG (CC-BY-SA-3.0)
- Dublin parade set, CC-BY-SA-2.0, William Murphy: https://commons.wikimedia.org/wiki/Category:Purdue_University_All-American_Marching_Band
- Repo brief photo: `reference/desktop-campus-map/Research/exterior-references/tour-worlds-largest-drum.jpg`

**Tree** (`reference/hifi/props-diversity-tree/`, listed in `SOURCES.md`):
- Purdue Arboretum, "Diversity Tree": https://www.arboretum.purdue.edu/explorer/features/diversity-tree/ (American planetree; NPHC and MGC paint it). Its photos are behind a WAF and were not downloaded.
- Purdue ArcGIS `CampusLandscapeFeatures_Public/FeatureServer/0`, OBJECTID 1978 (exact position): https://services.arcgis.com/Mh1AYiEF22sva4s8/arcgis/rest/services/CampusLandscapeFeatures_Public/FeatureServer/0
- Repo brief photo: `reference/desktop-campus-map/Research/exterior-references/tour-diversity-tree.jpg`
- Project Google top-down tile crop (crown size).

## Asset ledger

| asset | path | source URL | author | licence |
|---|---|---|---|---|
| drum head art (keyed logo + set type) | `public/campus/hifi/props-drum/head.jpg`, `head-far.jpg` | https://www.flickr.com/photos/53276480@N07/37311067421 (baked by `reference/hifi/props-drum/bake-head.py`) | Maize & Blue Nation (photo); Purdue logo (trademark) | CC-BY-2.0 photo; Purdue marks **needs-clearance** |
| Optima Bold font (head lettering, baked in) | (in head.jpg) | macOS system font | Linotype | system font, needs-clearance for redistribution of the raster |
| drum shell panel (gold + diamonds) | `public/campus/hifi/props-drum/shell.jpg` | procedural (`bake-head.py`) | FolkTown | project |
| plane-tree bark | `public/campus/hifi/props-diversity-tree/bark.jpg` | https://ambientcg.com/view?id=Bark009 | Lennart Demes (ambientCG) | CC0 |
| painted trunk (bark relief under the paint) | `public/campus/hifi/props-diversity-tree/trunk-paint.jpg` | https://ambientcg.com/view?id=Bark004 + https://ambientcg.com/view?id=Bark009, letters drawn by `bake-tree.py` from the tour photo | Lennart Demes / FolkTown | CC0 + project |
| leaf cluster card | `public/campus/hifi/props-diversity-tree/leaves.png` | https://ambientcg.com/view?id=LeafSet010 | Lennart Demes (ambientCG) | CC0 |
| mulch | `public/campus/walk/dirt-albedo.jpg` (existing repo asset, reused) | see `docs/assets.md` | — | as recorded there |
| bench perforated steel | canvas texture in code | procedural | FolkTown | project |
