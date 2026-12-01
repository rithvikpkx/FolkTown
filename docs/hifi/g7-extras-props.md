# g7-extras: small props (drum, diversity tree)

Two `hotspots` modules, made by the small-props helper of g7-extras. Both follow the `build(G, zone) -> { id, group, solids, update, stats }` contract. They use world coordinates, sit on y = 0 and switch near/far through the kit's `lodPump` at 200 m.

## 1. `props-drum`: Purdue Big Bass Drum ("World's Largest Drum")

- **File:** `packages/saltline/src/campus/hotspots/props-drum.js`
- **Placement:** centre **(-402, 5)**, on the plaza north of Hagle Hall and clear of its footprint (x -420..-385, z 10–39). The drum axis runs N–S, so the heads face north and south.
- **Size (real):**
  - From Wikipedia, "Purdue Big Bass Drum": 7 ft 3 in × 3 ft 9 in in 1921, enlarged in 1937.
  - Purdue keeps the modern size an "AAMB secret"; published estimates are 7.5–8 ft.
  - Model: **head Ø 2.38 m (7 ft 10 in)**, shell width 1.14 m, axis 1.98 m up, top at 3.17 m. This meets Wikipedia's "over 10 ft tall" on the carriage.
  - **Diameter re-check:** in the tour photo the marcher standing beside the drum is ~420 px tall (≈1.85 m with helmet, ≈227 px/m), and the head's visible vertical extent is ≥450 px. That puts the head at roughly 2.1–2.5 m, consistent with 7 ft 3 in + the 1937 enlargement. A 3.0 m head would put the top near 3.8 m (12.5 ft), more than the published "over 10 ft", so 2.38 m was kept.
  - **Wheels:** Ø 0.94 m, ~40% of the head, as in the tour photo. A stock Model-A 19" wire wheel is ~0.73 m, so these may run oversized tyres.
- **Built:**
  - **Gold shell:** 16 panels with the white and black diamond pattern (3 diamonds per panel, alternating white and black panels as in the photos).
  - **Head art:** keyed from a CC-BY Flickr close-up, with the current repaint's big spade-P drawn as a vector. Includes the gold "Purdue" script with black drop shadow, the Optima-set arched "WORLD'S LARGEST DRUM", and the REMO label.
  - **Hardware:** black counter-hoops, chrome flesh hoops, 16 chrome tension rods with lugs.
  - **Carriage:** black tubular frame with a Model-A axle under the drum, **2 wire-spoke wheels** (Ø 0.94 m) with gold rims and spokes, black tyres and gold hubs.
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
- The head is lit by an emissive lift (map × 0.69), because the Mylar reads bright in photos even when shaded.
- The parking legs and the exact frame tube layout are approximations from the parade photos.
- There is no drum mallet, crew or bass-drum cover.
- **Spade-P:** the head follows the current repaint seen in the tour photo: a full spade (two lower lobes, thick black outline, gold band, white inside, gold P stroke) drawn as a vector in `bake-head.py` over the erased 2017 bowl. "urdue" and the P stem are still keyed from the 2017 photo, so letter shapes differ slightly from the repaint, and the spade is a parametric heart curve rather than a traced outline.

## 2. `props-diversity-tree`: the Diversity Tree (painted sycamore by CL50)

- **File:** `packages/saltline/src/campus/hotspots/props-diversity-tree.js`
- **Placement:** trunk at **(-70.9, 138.4)**, in the brick plaza south of CL50 (footprint x -106..-62, z 86–123) and east of Schleman Hall (x ≥ -83 clear). It is **not** at the brief's (-59.8, 104.2), which lies inside CL50's north lawn area. Two sources set the position:
  - Purdue's own ArcGIS landscape-features layer: feature 1978 "Diversity Tree", LOCATION CL50, 40.4260469 N, -86.9149094 E, which is local (-71.3, 137.1);
  - the nearest OSM tree node, (-70.9, 138.4). The ~17 m crown shows there in the Google top-down tile.
- **Species:** American planetree (sycamore), from the Purdue Arboretum page.
- **Built:**
  - **Trunk:** a custom flared trunk ring mesh, **Ø ≈ 0.9 m** at chest height, with a ~1.5 m root flare/buttresses and slight lean. The rough bark relief comes from the baked relief (×0.28) plus an ambientCG Bark004 normal map (`bark-normal.jpg`) on both the paint and the bark. The painted lower 4 m (baked `trunk-paint.jpg`) has:
    - a black band 0–0.95 m with "ZΘ" in front and Ζ Φ Β / Σ Γ Ρ letters around the back;
    - a white stripe;
    - red to a ragged edge at ~3.5 m, with a vertical "Δ Σ Θ" stack and a vertical "1913" on the east face, toward the walk, as in the photo;
    - mottled pale sycamore bark above.
  - **Crown:** fork at 4.8 m, 6 leaders (4 rising, 2 low spreading) with secondaries, all tapered bark tubes. 962 crossed leaf-cluster cards (CC0 palmate leaves) are clumped on the outer limbs, giving a crown ~17 m across from 4.5 to ~16 m high.
  - **Plot:** mulch disc R 3.55 m with a concrete curb. **8 black perforated-steel benches** stand in an octagon, facing **outward**: in the photo people sit with their backs to the tree.
- **Solids:** the trunk 12-gon (r 0.62, covers the root flare) plus 8 bench rectangles.
- **Far LOD:** painted trunk cylinder, 3 limb stubs and 60 crossed leaf-card pairs. No benches, which are invisible at 200 m.
- **Fast travel:** eye (-64, 1.6, 136), looking at (-70.9, 2.0, 138.4). This stands on the plaza east of the plot, and the painted letters face this way.

| | tris | draws | textures |
|---|---|---|---|
| near | 10,618 | 7 (paint, bark, leaf, mulch, curb, steel, mesh) | trunk-paint.jpg 1024×1707 (576 KB), bark.jpg 1024² (256 KB), bark-normal.jpg 512² (148 KB), leaves.png 512² RGBA (324 KB), reused walk/dirt-albedo.jpg |
| far (>200 m) | 286 | 3 | same textures |

Total new group assets: **1.3 MB**.

**Shots:**
- `tree-sidebyside.jpg`: reference photo next to the render.
- `tree-photo.jpg`, `tree-plot.jpg`, `tree-wide.jpg`, `tree-aerial.jpg`, `tree-far.jpg`.

**Gaps (tree):**
- Only one photo of the tree exists in the repo, and no freely licensed extra photo was found (the Arboretum page's images sit behind a WAF and were not fetched).
- Hence the letters on the back and sides, and the paint above the photo frame, are plausible inventions. The paint changes every year anyway.
- The bench count and layout are inferred from one photo plus the top-down tile.
- The foliage is a card cloud: dense from below, with no seasonal colour or animation.
- The far-LOD cards show a few bright vertical streaks from the side.
- The placement differs from the brief (see above).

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
| bark relief normal map | `public/campus/hifi/props-diversity-tree/bark-normal.jpg` | https://ambientcg.com/view?id=Bark004 | Lennart Demes (ambientCG) | CC0 |
| leaf cluster card | `public/campus/hifi/props-diversity-tree/leaves.png` | https://ambientcg.com/view?id=LeafSet010 | Lennart Demes (ambientCG) | CC0 |
| mulch | `public/campus/walk/dirt-albedo.jpg` (existing repo asset, reused) | see `docs/assets.md` | — | as recorded there |
| bench perforated steel | canvas texture in code | procedural | FolkTown | project |
