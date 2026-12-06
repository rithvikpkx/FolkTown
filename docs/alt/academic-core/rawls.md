# Rawls Hall (RAWL)

Module: `packages/saltline/src/campus/hotspots/rawls.js` (`id: 'rawls'`, `replaces: ['way/117396593']`, `footprints: [FP]`).
Textures: `packages/saltline/public/campus/hifi/rawls/` (brick col/nrm/rgh, stone col/nrm), 0.63 MB, made by a scratch script from Poly Haven `red_brick` (toned to the tan brick) and `beige_wall_001` (limestone ashlar). The Grant St paving and walks reuse `hifi/krannert/`.

## What is built

- **State Street block** (x 331.7…387.0, z 378.4; east block to x 400.4): buff limestone ashlar, a ground storey (top 4.9 m) of storefront glazing (3.9 m bays) in deep stone frames, four upper floors at a 3.92 m pitch with eight larger paired windows at a 5.75 m pitch (polish round: fewer, larger openings per photo 01), a stone cornice band and parapet at 21.3 m.
- **Green bay**: the projecting sea-green glass bay on the north face (x 333.0…336.6) with its stone surround.
- **West entrance** (Grant St side, z 380…384): recessed glazed entry, flat metal canopy, and the "RAWLS HALL" letters (canvas sign on unit UVs with alpha blend).
- **Glass tower** on the Grant St corner (x 323.2…331.7, z 385.6…393.4): the curtain wall steps 0.5 m proud of the limestone (glass returns, soffit bands, corner post, cap) with closed white horizontal sunshade fins (0.45 m deep, 19 rows) on the west and north faces; slightly darker curtain glass so it no longer glares white.
- **Barrel hall** behind (to z 404.1): tan brick with paired dark brick bands, glazed gable planes east and west, and the blank brick south wall behind the Krannert skybridge.
- **Wave roof**: the silver standing-seam barrel from the low north eave (z 385) over a 21.4 m section to the south crest (28.5 m) that curls down to a cantilevered tip at 27.0 m over a glass clerestory.
- **South-west block** (x 334.1…349.9, z 404.1…421.7, 17.8 m): four storeys of brick with punched windows.
- **Krannert Dr frontage** (service road along the south side, way/1103237492, curb z ≈ 423.1): paved court, sidewalk and curb, two raised limestone planters with mixed shrubs and a maple / linden each (layout from the Esri ortho), benches, bollards, a shrub bed along the west wall, acorn lamps.
- Rooftop plant boxes on the flat roofs, Grant St plaza edge, lamps, 7 trees.
- **Far LOD** (≥250 m): 139 tris, 9 draws (north face uses the new 5.75 m window pitch; proud glass corner).
- **Solids**: 11 (blocks, tower, proud glass corner, barrel volume to 28.6 m, SW block, canopy as a `box`, two Krannert Dr planters).

## References used

`reference/alt/rawls/` (sources in `sources.txt`). Main matches: 01 (Wikimedia, north facade on State St), r0a50d2fc (Goody Clancy, NW corner with glass tower), ra0283219 (Purdue Exponent, west entrance and sign), rdff4fa00 (wave roof and brick hall from the south east), wb6a06a25 (Purdue News 2007, in `reference/alt/krannert/`, skybridge landing and blank brick wall), plus ra3d1c62a, raf6bd78f, r68b56369. Esri World Imagery ortho for the roof plan.

## Measurements

| Part | Extent | Heights |
|---|---|---|
| State St block | x 331.7…387.0 (east block to 400.4), z 378.4… | ground 4.9, floors 3.92, roof deck 20.6, parapet 21.3 |
| Glass tower | x 323.2…331.7, z 385.6…393.4 | 21.3 |
| Barrel hall | x 323.6…378.0, z 385…404.1 | walls 23.6, crest 28.5, tip 27.0 |
| SW block | x 334.1…349.9, z 404.1…421.7 | 17.8 |

## Stats

- Near: 17,915 tris, 31 draws, 7 trees. Far: 139 tris, 9 draws. Textures 0.63 MB.
- `view`: x 309, z 356, looking toward (352, 394).

## Side by side rounds

Poses in `tools/hifi-poses/alt-academic-core-h3.json`: `r-01`, `r-0a5`, `r-a02`, `r-b6a`, `r-dff`, `r-se`, `r-air`, `r-far` (`&far=1`).
Final shots (in-game renders from `tools/alt-core-world.mjs`, poses `ra-01`, `ra-0a5`, `ra-a02`, `ra-b6a`, `ra-dff`, `ra-air` in `tools/alt-core-world-poses-h3.json`; extra checks `ra-fin`, `ra-kd`): `docs/alt/shots/academic-core/rawls-{sbs-01,sbs-0a5,sbs-a02,sbs-b6a,sbs-dff,air-far}.jpg`.

1. Rounds 1–2: massing set from the OSM ring, the ortho and photo pixel measurements (floor pitch, parapet, wave roof crest against LiDAR ≈28.3 m); glass tower line and the stone wall beside it corrected against 01 and r0a50d2fc.
2. Round 3: the parallax curtain glass read near black, so the tower and gable glazing moved to a flat light glass; stone strip beside the tower lowered.
3. Rounds 4–5: facade details and colours checked against all five photos; west entrance canopy and sign added; far LOD tidied.
4. Round 6: barrel hall south wall made blank behind the skybridge (per wb6a06a25), sign rebuilt on unit UVs (was garbled), pose framings matched to the photos.
5. Polish round (in-game shots): glass corner stepped out 0.5 m with sunshade fins, State St window count lowered, Krannert Dr frontage. First in-game pass showed the fin undersides lit green by the hemisphere light (open boxes); fins rebuilt as closed boxes with a slight emissive, glass darkened; reshot clean (no console errors).

## Honest gaps

- Storefront interiors read dark. The exception is the walk-in atrium behind the Grant St door (alt/academic-eng, December
  2026): `lib/alt-academic-eng-int-rawls.js` plus a hook here (veiled lobby storefronts and door glass, a roof cap hole over
  the atrium, solids [0] and [1] carved in place and `slabSolids()` appended). Details in
  `docs/alt/academic-eng/interiors.md` (Rawls Hall atrium).
- Curtain glass is flat light glass, not reflective like the photos.
- Brick is a little lighter and more even than the photos; the limestone reads a shade warmer and darker than the pale stone in r0a50d2fc.
- Rooftop plant is generic boxes; the SW block ground floor is generic.
- The "RAWLS HALL" sign is small and faint at distance.
- The base campus still shows lawn where the photos show Grant St paving beyond the plaza.
- "Krannert Dr" is taken to be the unnamed OSM service road on the south side; the planter layout comes from the ortho, not a ground photo.
- The in-game aerial (`rawls-air-far`) caught the far LOD on its first frame (LOD pump lags one frame after a teleport); the near model is in all street shots.
- In-game shots include the minimap HUD.

## Assets

| Asset | Source | Author | Licence |
|---|---|---|---|
| brick col/nrm/rgh | Poly Haven red_brick (retoned) https://polyhaven.com/a/red_brick | Poly Haven | CC0 |
| stone col/nrm | Poly Haven beige_wall_001 (retoned, ashlar joints drawn) https://polyhaven.com/a/beige_wall_001 | Poly Haven | CC0 |
| paving, walk | `hifi/krannert/` (generated / recoloured) | FolkTown | own |
| Sign, far LOD textures | canvas, generated in code | FolkTown | own |
| Reference photo 01 | https://commons.wikimedia.org/wiki/File:Rawls_Hall,_Purdue_University.png | Huw Williams (Huwmanbeing) | Public domain |
| Reference photo r0a50d2fc | URL in `sources.txt` | Goody Clancy | needs-clearance (reference only) |
| Reference photo ra0283219 | URL in `sources.txt` | Purdue Exponent | needs-clearance (reference only) |
| Reference photo r68b56369 | URL in `sources.txt` | FRP Inc. / Scholer | needs-clearance (reference only) |
| Reference photos rdff4fa00, ra3d1c62a, raf6bd78f | URLs in `sources.txt` | guptayuvraj blog; find-mba; Foursquare user | needs-clearance (reference only) |
| Reference photo wb6a06a25 | `reference/alt/krannert/sources.txt` | Purdue News Service | needs-clearance (reference only) |
| Footprint | OSM way/117396593 | OpenStreetMap contributors | ODbL |
| Ortho | Esri World Imagery | Esri, Maxar et al. | reference only |
