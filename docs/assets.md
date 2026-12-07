# Assets

Every pre-made asset the game ships: what it is, where it came from, its licence. Rule (owner, 12 November 2026): any freely downloadable asset may be used; record source, author and licence status, marking unknown or restrictive ones `needs-clearance`; the owner clears them. Order of preference: (1) an existing CC0 or CC-BY asset, (2) an AI-generated one, only with the owner's approval of cost and licence, (3) generated in code.

| Asset | Used for | Source URL | Licence | Credit needed |
|---|---|---|---|---|
| Rifle_Assault_West.glb (458 KB) | First-person rifle, packages/client/public/models/ | https://opengameart.org/content/cc0-flat-guns-west | CC0 | No (author: Pichuliru) |
| Pistol_Full_West.glb (158 KB) | First-person pistol | https://opengameart.org/content/cc0-flat-guns-west | CC0 | No (author: Pichuliru) |
| Shotgun_Pump_West.glb (120 KB) | First-person shotgun | https://opengameart.org/content/cc0-flat-guns-west | CC0 | No (author: Pichuliru) |

## Material textures (local-textures)
### Weapon models (local-weapons2)

Models are chosen in `packages/client/public/models/weapons.json` (see `weapon-assets.ts`): each weapon id has a `variant` and a `variants` map with file, scale, rotation, offset, muzzle, flash, hip and ADS poses, animated part names and an `assets-notes` field with source and licence. To swap a gun: add a variant, point `variant` at it. Preview and tune with `play.html?bots=1&gun=rifle&variant=ak47&ads=1`, then `node tools/shoot-weapons.mjs` (env `VARIANT`, `ONLY`, `OUT`). All sources below are CC0, so no credits screen is needed; if a CC-BY model is ever added, put its credit line here and add a CREDITS entry to the start menu.

| Asset | Used for | Source URL | Licence | Credit needed |
|---|---|---|---|---|
| Rifle_M4A1_CC0.glb (9,256 tris, 590 KB, 1024 px PBR) | Rifle, default (`m4a1`) | https://3dmodelscc0.itch.io/free-cc0-guns-explosives-pack (3dmodelscc0) | CC0 | No |
| Rifle_AK47_CC0.glb (15,662 tris, 1.3 MB, 1024 px PBR) | Rifle alternate (`ak47`) | https://stein-indie.itch.io/classic-weapons-pack (Stein Games) | CC0 (page and zip licence.txt) | No |
| Pistol_1911_CC0.glb (9,533 tris, 1.1 MB, 1024 px PBR) | Pistol, default (`m1911`) | https://stein-indie.itch.io/classic-weapons-pack (Stein Games) | CC0 | No |
| Shotgun_Pump_CC0.glb (1,740 tris, 350 KB, 1024 px PBR) | Shotgun, default (`pump`) | https://3dmodelscc0.itch.io/free-cc0-guns-explosives-pack (3dmodelscc0) | CC0 | No |

| lab/pistol.glb + pistol_0..2.webp (service_pistol, 16,650 tris, 2K maps; Poly Haven author as listed on the asset page, https://polyhaven.com/a/service_pistol) | Pistol, default (lab variant); copied from reference/photoreal-lab/assets | https://polyhaven.com/a/service_pistol | CC0 | No |
| lab/m4a1.glb + m4a1_0..2.webp (9,256 tris, 2K maps) | Rifle, default (lab variant) | https://3dmodelscc0.itch.io/free-cc0-guns-explosives-pack (3dmodelscc0) | CC0 | No |
| lab/shotgun.glb + shotgun_0..2.webp (1,740 tris, 2K maps) | Shotgun, default (lab variant) | https://3dmodelscc0.itch.io/free-cc0-guns-explosives-pack (3dmodelscc0) | CC0 | No |

The three `lab` models are the Photoreal Lab's quantised, texture-less GLBs; the webp maps are applied at load from the manifest `maps` field. Maps were prepared in the lab (2K, webp); their exact resize/pack steps are in reference/photoreal-lab/assets/manifest.json. The bolt rifle (Poly Haven bolt_action_rifle_7_62) is not copied: the game has no sniper weapon yet.

The Flat Guns West models stay as the `flat` variant of each weapon. FBX files were converted with FBX2glTF; textures resized to 1024 px JPEG (base colour, normal, ORM packed from the roughness/metal maps).

## Material textures (local-materials)

All are ambientCG sets (CC0, no credit needed), 1K JPG from `https://ambientcg.com/get?file=<ID>_1K-JPG.zip`, re-encoded to 1024x1024 JPEG (albedo q82, OpenGL normal q88, roughness greyscale q85) in `packages/client/public/textures/`, about 6 MB in total. They are mapped in `packages/client/src/materials/texture-sets.ts`; remove an entry or file and that material falls back to its procedural maps. Texture memory is about 100 MB decoded (6 sets x 3 maps x 1024^2 RGBA8 + mips); the procedural targets of loaded sets are freed.

| Material | ambientCG ID | Tile (m) | Notes |
|---|---|---|---|
| brick | Bricks101 | 1.6 | |
| limestone | Bricks084 | 1.2 | Source is 2:1; stacked with a vertical mirror copy (normal green flipped) to make a seamless square |
| pavers | PavingStones070 | 1.2 | Roughness raised (x0.5 + 0.5) |
| asphalt | Asphalt031 | 2 | Roughness raised (x0.5 + 0.5) |
| grass | Grass004 | 1.5 | Roughness remapped to 0.7-1.0 (source is too glossy) |
| metal | Metal063 | 1 | Roughness remapped to 0.25-0.85; metalness stays the constant 0.85 |

Not sourced: concrete and roof shingle, because the material table has no such materials yet (add to the table with a procedural fallback first). The AO slot in the manifest is supported but no set uses it.

## Sound effects (local-audio)

All files are in `packages/client/public/audio/` (about 0.5 MB of mono Ogg Vorbis, trimmed with ffmpeg from the originals) and are mapped by `manifest.json` (sound id -> files, volume, rate, pitch spread, max voices, loop). To swap a sound, replace the file or edit the manifest; a missing file is silent. Master volume and mute persist in localStorage (`M` mute, `[` and `]` volume). No sound was synthesised in code.

| Asset | Used for | Source URL | Licence | Credit needed |
|---|---|---|---|---|
| sks.wav, cz.wav, shotty.wav (first shot only) | rifle-shot, pistol-shot, shotgun-shot | https://opengameart.org/content/gunshot-sounds (Tabasco) | Page says CC0; the zip's creativecommons.txt says CC-BY 3.0, copyright 2009 Vincent Sevedge. Treated as CC-BY | Yes: "Gunshot sounds, Vincent Sevedge, CC-BY 3.0" (add to a credits screen) |
| assaultriflereload1_0.wav, reload.wav, Shell in Chamber.mp3 | rifle, pistol, shotgun reload | https://opengameart.org/content/gun-reload-sounds, /content/handgun-reload-sound-effect, /content/shotgun-reload-sound-effects | CC0 | No |
| equipmentclicks.wav (first 0.3 s) | dry-fire, weapon switch | https://opengameart.org/content/equipment-clicks-ii | CC0 | No |
| bfh1_rock_falling_02, bfh1_misc_03, bfh1_metal_hit_05, bfh1_metal_hit_03 | impact-concrete, impact-dirt, hit-tick, headshot | https://opengameart.org/content/75-cc0-breaking-falling-hit-sfx | CC0 | No |
| 01-04-footstep.ogg | footsteps | https://opengameart.org/content/footsteps-0 | CC0 | No |
| hit3.ogg, die1.ogg | player hurt, death | https://opengameart.org/content/5-hit-sounds-dying | CC0 | No |
| qubodup-click1.wav | ui-click, respawn, match start and end (pitched, echoed) | https://opengameart.org/content/button-click-sound-effect-cc0public-domain | CC0 | No |
| windy_ambiance_0.ogg (24 s cut) | wind loop | https://opengameart.org/content/windy-ambient-noise | CC0 | No |
| birds-isaiah658.ogg | birds loop | https://opengameart.org/content/ambient-bird-sounds | CC0 | No |

## Candidates from the graphics research (not in the game yet)

Used only in the prototype page (`docs/graphics-research.md`); the files are in the session scratchpad, not the repo. All are CC0, so no credit is needed. Poly Haven files come from `https://api.polyhaven.com/files/<id>`.

| Asset | Would be used for | Source URL | Licence | Credit needed |
|---|---|---|---|---|
| service_pistol (16,650 tris for one pistol and its loaded magazine; 2K maps) | Pistol | https://polyhaven.com/a/service_pistol | CC0 | No |
| bolt_action_rifle_7_62 (19,985 tris; 2K and 1K maps) | A future sniper rifle | https://polyhaven.com/a/bolt_action_rifle_7_62 | CC0 | No |
| studio_small_08 HDRI (512 px used) | Weapon reflections | https://polyhaven.com/a/studio_small_08 | CC0 | No |
| herringbone_pavement (1K, colour warmed toward red) | Plaza pavers | https://polyhaven.com/a/herringbone_pavement | CC0 | No |
| clay_roof_tiles_02 (1K) | Clay tile hip roofs | https://polyhaven.com/a/clay_roof_tiles_02 | CC0 | No |
| Concrete012 (1K) | Limestone (brightened, joints drawn in), concrete bands | https://ambientcg.com/view?id=Concrete012 | CC0 | No |

## Google data (owner-exported, local only)

| Asset | Source | Licence / status | Credit needed |
|---|---|---|---|
| Photorealistic 3D Tiles around the Mall (`data/google/`, raw in `data/raw/tiles/`) | Google Map Tiles API, official, owner's key (`pnpm map:tiles`, `docs/google-export.md`) | needs-clearance | Attribution strings are recorded in `data/raw/tiles/manifest.json` |
| Street View Static images (`data/raw/streetview/`) | Google Street View Static API, official, owner's key (`pnpm map:streetview`) | needs-clearance | Copyright text per image in its manifest |
| Apple Maps screenshots of WALC (`data/raw/apple-maps-walc/`, reference only, not shipped) | Screenshots of the macOS Apple Maps app window, satellite 3D view, author Apple and its imagery providers (`tools/apple-maps-capture.sh`, `docs/apple-maps-capture.md`) | needs-clearance | Gitignored; per-image camera data in `manifest.json` |

Both are gitignored and not part of any shipped build until cleared.

## Saltline (game base fork)

| Asset | Source | Licence / status | Credit needed |
|---|---|---|---|
| Saltline, a single-file procedural FPS, forked into `packages/saltline` (code only; models, textures and audio are generated in code) | Distributed as a single HTML file; source URL not recorded in the file (supplied by the owner, see `docs/saltline-deep-findings.md`) | Reuse permission granted by Saltline's owner to the FolkTown owner; no licence text in the source. Mark `needs-clearance` until the permission is written down | Credit Saltline's author; the original's page title is "Saltline" |
| Three.js r180 (`three@0.180.0`) used by it | https://github.com/mrdoob/three.js | MIT | Retain the MIT notice (in the npm package) |
| Fonts it loads from Google Fonts: Big Shoulders Display, IBM Plex Mono, Barlow Condensed | https://fonts.google.com | SIL OFL 1.1 | None required |

- Purdue exterior reference photos (35, from Purdue pages; provenance in reference/purdue-photos/manifest.json): owner states Purdue reuse rights; status needs-clearance for non-Purdue images. Purdue ArcGIS building layer (data/raw/purdue-historic-buildings.geojson, reference only).

## Campus ground (`packages/saltline/public/campus/`)

| File | Use | Source | Licence | Needs clearance |
|---|---|---|---|---|
| grass-*.jpg, pavers-*.jpg, asphalt-*.jpg (albedo, normal, roughness, 1024 px) | Ground shader in `src/campus/ground.js` | Copied from `packages/client/public/textures/`; ambientCG Grass (see local-materials table above), PavingStones070, Asphalt031, https://ambientcg.com | CC0 | No |
| mall-paths.json | Footways/roads for the mask, trimmed from `data/campus.json` (OSM) | https://www.openstreetmap.org via `data/campus.json` | ODbL (OSM) | Credit OSM contributors |
| purdue-mall.json | Copy of `data/zones/purdue-mall.json` for the demo page | Generated by the zone pipeline | OSM-derived (ODbL) | Credit OSM contributors |
| Leaf, billboard and tree geometry | `src/campus/vegetation.js` | Generated in code (canvas), no download | n/a | No |

## Pilot free data (`packages/saltline/public/campus/pilot/`, `data/pilot/`)

| File | Use | Source | Licence | Needs clearance |
|---|---|---|---|---|
| pilot/ortho.jpg + ortho.json | 6-inch aerial ground/roof texture, 240 x 250 m, 3150 x 3281 px (7.6 cm/px), flown spring 2023 | Indiana Geographic Information Office orthoimagery, layer `Indiana_2023_SPW_06in`, ImageServer https://di-ingov.img.arcgis.com/arcgis/rest/services/DynamicWebMercator/Indiana_Current_Imagery/ImageServer (IndianaMap / IGIO) | CC0 per the service's copyright text | No (credit IGIO as courtesy) |
| data/pilot/roofs.json | Roof planes, 1 m height rasters, plant boxes for 12 buildings | Derived from USGS 3DEP IN_Statewide_Opt2_B2_2017 QL2 point cloud, https://usgs-lidar-public.s3.amazonaws.com/IN_Statewide_Opt2_B2_2017/ | Public domain (USGS) | No |
| data/raw/purdue-historic-buildings.geojson | Names/years cross-check only (not shipped) | Purdue ArcGIS layer, via research folder | Unknown; Purdue says 3DEP viewer is unrestricted, this layer not stated | needs-clearance |

- reference/purdue-photos/memorial-union-3d-model-screenshot.png: owner-supplied screenshot of the Purdue Memorial Union SketchUp/3D Warehouse model (https://3dwarehouse.sketchup.com/model/1982888bb4c06bc2b4250b90e6223188). Reference only; licence needs-clearance.
## Facade photo textures (v2-photo-textures)

Rectified from real photographs by `tools/make-facade-textures.py` (quad corners picked by eye). Output in `packages/saltline/public/campus/walk/tex/`, described by `packages/saltline/public/campus/walk/facades.json`, proof sheet `docs/img/v2-textures.jpg`. Mapillary API search (about 48 images within the pilot area, all 2020-2021 plus a few 2024) found NO usable image of any WALC face and only distant, tree-occluded views of the Bell Tower.

| Asset | Used for | Source URL | Licence | Credit needed |
|---|---|---|---|---|
| bell-shaft.jpg, bell-clock-stage.jpg, mat-brick-red.jpg, mat-limestone-cream.jpg | Bell Tower shaft and clock stage, red brick and cream stone patches | https://commons.wikimedia.org/wiki/File:Purdue_Bell_Tower_Purdue_University_2016_01.jpg (Julian Herzog) | CC BY 4.0 | Yes: "Julian Herzog, CC BY 4.0, via Wikimedia Commons" |
| mat-brick-dark.jpg, mat-limestone-ashlar.jpg | Dark brick and ashlar limestone patches (from Elliott Hall of Music, not WALC or Bell Tower) | Mapillary image 750908235597635, 2020-10-31, user kennystier (Graph API, token not committed) | CC BY-SA 4.0 (Mapillary); `needs-clearance` for share-alike | Yes: "kennystier, CC BY-SA 4.0, via Mapillary" |
| walc-wall-paired-windows.jpg, walc-wall-tall-slits.jpg, mat-glass-window.jpg | WALC brick wall looks (one corner, compass faces unknown, 800 px source so soft) | https://www.purdue.edu/uns/images/2018/plant-wilmeth-now2LO.jpg (Purdue Today, 2018); copy in reference/purdue-photos | `needs-clearance` (Purdue University photo, rights unknown) | Unknown |

## Bell Tower references (v2-belltower; measured only, not shipped, except bell-shaft.jpg via facades.json)
Wikimedia Commons: Purdue_Bell_Tower_Purdue_University_2016_01.jpg (Julian Herzog, CC BY 4.0); Purdue_BellTower_1.jpg (PD); Purdue_University_belltower.jpg (PD); Purdue_BellTowerTimeCapsule.jpg (PD; plaque text reproduced procedurally); Purdue_Bell_Tower_night.JPG (CC BY-SA 3.0); Purdue_BellTower.jpg (CC BY-SA 3.0); 2122_px_-_Bell_Tower_Purdue_University_Fall_2006.JPG (CC BY 3.0).
## v2-environment (walk scene)

| File | Use | Source | Licence | needs-clearance |
|---|---|---|---|---|
| public/campus/walk/concrete-{albedo,normal}.jpg (2K, concrete_pavement) | Plaza and walk paving, ground.js | https://polyhaven.com/a/concrete_pavement | CC0 | No |
| public/campus/walk/dirt-albedo.jpg (2K, park_dirt) | Worn desire paths | https://polyhaven.com/a/park_dirt | CC0 | No |
| public/campus/walk/leaves-albedo.jpg (2K, leafy_grass) | Fallen-leaf litter | https://polyhaven.com/a/leafy_grass | CC0 | No |
| public/campus/walk/grassflat-albedo-1k.jpg (1K) | Lawn albedo in ground.js (team context): grass-albedo-1k high-passed so only world-space noise sets the macro tone | Derived from Grass004, https://ambientcg.com/view?id=Grass004 (ambientCG, Lennart Demes) | CC0 | No |
| public/campus/env/sky/qwantani_{mid_morning,noon,late_afternoon,sunset}_puresky.jpg, kloofendal_overcast_puresky.jpg | Sky dome and image-based light (?tod=); 2K HDRI converted offline to tonemapped sRGB jpg | https://polyhaven.com/a/qwantani_mid_morning_puresky and siblings, https://polyhaven.com/a/kloofendal_overcast_puresky | CC0 | No |
| public/campus/env/sky/qwantani_night_puresky.jpg | Night sky dome and image-based light (?tod=night and the N key); 2K HDRI darkened and cooled offline by tools/alt-world/night-sky.py (stars kept sharp) | https://polyhaven.com/a/qwantani_night_puresky (Greg Zaal, photography; Jarod Guest, processing) | CC0 | No |

Ortho georeference fit lives in pilot/ortho.json (fit). Trees, shrubs, grasses, furniture, road paint, curbs are generated in code (src/campus/env/, ground.js decals).

- reference/purdue-photos/walc-design-render-aerial.png: architect design render of WALC and the Bell Tower plaza, from the Purdue Active Learning site (owner-supplied screenshot, 12 Nov 2026). Design reference only, not for use as a texture; licence needs-clearance.
- Sketchfab "Purdue University Bell Tower" (uid 37db7dfc51c347849b8e5975d8a89812, Olivia Bultinck, CC Attribution, downloadable, 21,656 faces, stylised recreation, published 2026-07-16): candidate asset; not yet downloaded (needs owner login). Purdue Memorial Union (3D Warehouse 1982888bb4c06bc2b4250b90e6223188) and EveryPoint Purdue scans collection: candidates for later zones; campusmapper.com and cadmapper.com: reference/tools only.

## v3-plaza
| File | Use | Source | Licence | needs-clearance |
|---|---|---|---|---|
| public/campus/walk/brick-{albedo,normal,rough}.jpg (2K, red_brick_pavers) | WALC plaza brick paving, env/plaza.js (anti-tiled in shader) | https://polyhaven.com/a/red_brick_pavers | CC0 | No |
- public/campus/walk/belltower-scan.json + belltower-scan-{0,1}.webp: Sketchfab "Purdue University Bell Tower" by Olivia Bultinck, CC BY 4.0, https://sketchfab.com/3d-models/purdue-university-bell-tower-37db7dfc51c347849b8e5975d8a89812 (original in reference/models/, 20,844 tris, 87 meshes). Converted by tools/glb-to-web.mjs, loaded by src/campus/env/belltower-scan.js behind ?tower=scan (default is the code tower). Attribution is shown in the walk hint when ?tower=scan; keep it wherever the scan ships. Not needs-clearance (CC BY credit only).

## v4-walc-streetview
Google Street View Static API frames bought/downloaded by the owner with their own key (owner states usage rights); raw 640x640 jpgs stay in data/raw/streetview/ (gitignored, not committed). Credit text from the manifest. **All needs-clearance.**
| File | Use | Source | Credit | needs-clearance |
|---|---|---|---|---|
| packages/saltline/public/campus/walk/walc/west-pavilion.jpg, colonnade.jpg, brick-tile.jpg, limestone-tile.jpg | Rectified/colour-corrected albedo of the south pavilion west face; colonnade reference (not mapped); seamless brick strip tile; limestone grain/colour tile (all derived from pano CAoSF0NJSE0wb2dLRUlDQWdJQzZzNVRTbWdF, 2021-09, heading 90) | Google Street View, pano CAoSF0NJSE0wb2dLRUlDQWdJQzZzNVRTbWdF | Google, © Kaho Sakaue | Yes |
| packages/saltline/public/campus/walk/walc/south-bulge.jpg | Rectified albedo of the south bulge face (pano _2SMIzURFlvLO3vHwJQjiA, 2017-09, heading 0) | Google Street View, pano _2SMIzURFlvLO3vHwJQjiA | © 2026 Google | Yes |
| (measurements only) pano CAoSFENJSE0wb2dLRUlDQWdJQzZzNVF5, 2021-09 | all four headings are INTERIOR (STEAM Commons, Au Bon Pain): no east-face exterior coverage; used for nothing | Google Street View | Google, © Kaho Sakaue | Yes |
Tools: tools/walc-rectify.py (rectify + colour correction), tools/walc-sidebyside.py. Roof tile: no roof is visible in any frame (only dark soffits), colour unchanged from the Purdue design render; north face of WALC: COPIED from the south long wall (layout, mirrored in z so x positions are kept), not measured, no photo. Bell tower frames (bell-tower/) not used here (belltower.js is other work).

## v5-union (Purdue Memorial Union hotspot, `packages/saltline/src/campus/hotspots/union.js`)
Google Street View Static API frames bought/downloaded by the owner with their own key (owner states usage rights); raw jpgs stay in data/raw/streetview/memorial-union/ (gitignored, never committed). **All needs-clearance.** Poses fitted by `tools/union-rectify.py` (manifest lat/lon is 7-9 m off the wall; fitted from visible wall ends and the Google-mesh eave height).
| File | Use | Source | Credit | needs-clearance |
|---|---|---|---|---|
| public/campus/hotspots/union/north-wing.jpg | Rectified north-wing wall (37 x 9 m), measuring reference for window size/pitch/dormers; not mapped on the model | Street View pano -6pw5fD2pW12NluOYWf8SQ, 2009-06, heading 180 | (c) 2026 Google | Yes |
| (deleted from the bundle 1 Dec 2026, unused; see § High-fidelity campus) public/campus/hotspots/union/east-gable.jpg, brick-tile.jpg, limestone-tile.jpg | Rectified SE-wing east gable (13 x 10 m, measuring reference); seamless brick tile (patch of that wall, colour-gained); limestone grain tile (sill band, mean forced to cream) | Street View pano 11UvcOX8EMp8eaLSIDAdCA, 2017-07, heading 270 | (c) 2026 Google | Yes |
| slate colour (procedural, no file) | Slate mean colour 97,88,95 sampled from the 2009 frame's roof | pano -6pw5fD2pW12NluOYWf8SQ | (c) 2026 Google | Yes |
| (looked at, not used) panos CAoSFkNJSE0wb2dLRUlDQWdJQ2MyWjJrVEE. (2020-03, (c) Purdue Agriculture) and CAoSF0NJSE0wb2dLRUlDQWdJRDZfSVRPZ2dF (2021-09, (c) Kaho Sakaue) | All eight frames are INTERIOR (lobby, stair, west door with leaded arched glass): confirm the west arched lobby door and portal door only; no exterior coverage | Google Street View | as stated | Yes |
- reference/purdue-photos/memorial-union-3d-model-screenshot.png (SketchUp 3D Warehouse, see above): plan, roof forms, entrance, courtyard; reference only, no geometry or texture taken.
- data/google/mall-area.glb (Google Photorealistic 3D Tiles, local, gitignored): heights only (eave ~9 m, slate plateau ~13 m, tower 19-20 m, west pavilion 17 m, front pavilion 3-7 m); no texture or geometry used.
- Face coverage (tools/saltline-union-shots.mjs, docs/img/v5-union-vs-ref.jpg): **measured** = north wing north face (2009 frame: 3-light windows 3.4 x 4.8 m at 5.2 m pitch, dormers every ~13 m, eave) and the SE-wing east gable north 13 m (arched triple 4.0 m wide, window pairs, eave 8-9 m); **copied** = rest of the east gable face (punched rhythm), all other main-wall faces (generic 3.6 m punched/arcade rhythm); **guessed from SketchUp + mesh** = south front, front limestone pavilions, tower with stone window, portal and steps, west pavilion and canopy, east bays, dormers on all other wings, roof plateau clutter, chimneys, skylight. West face, south face, tower and portal have NO exterior photo. Interior of the building is not modelled.
## v5 hotspots (v5-elliott-mall): Elliott Hall of Music, Memorial Mall

Code-generated scenes `packages/saltline/src/campus/hotspots/{elliott,memorial-mall}.js` (no model files). Subsets of OSM data in `hotspots/data/*.json` via `tools/hotspot-data.py`.

| File / data | Use | Source | Licence | Needs clearance |
|---|---|---|---|---|
| data/raw/streetview/elliott-hall-of-music: HwF9pEOA_GGsn7OmyaXn2A (2007-09), XvCOiCOdmYC3iN9U64hBJg (2019-08), gd8RfryM02nVN5eF4Kj7Sg (2019-08), all 4 headings | measurements only (plan, portico, belts, windows); side-by-side docs/img/v5-elliott-vs-ref.jpg | Google Street View Static API (owner key) | (c) 2026 Google | Yes |
| data/raw/streetview/memorial-mall: edsyJrqna9EH1j_glWMayw (2019-08), eey-GRoIHUgaa9f9gm4QQw (2026-03), G1TnVsgNtp47PJz65TM4_g (2019-08), 4ZJB4xBsLSZSpd_pZk8Zzw (2019-08) | lamps, chain posts, hedge, walk/paver treatment; docs/img/v5-mall-vs-ref.jpg | Google Street View Static API (owner key) | (c) 2026 Google | Yes |
| docs/img/google/elliott-*.jpg, mall-*.jpg, mall-area-topdown.png | massing, roof, tower/drum layout, path and canopy layout | Google Photorealistic 3D Tiles renders | (c) Google | Yes |
| data/pilot/roofs.json (way/74151922), data/heights.json | roof planes (flat ~22.8 m, hip 33.7 deg), heights | USGS 3DEP lidar (see rows above) | public domain | No |
| data/campus.json (Elliott footprint, Memorial Mall park/lawns/gardens/paths/trees) | footprints, paths, trees | OpenStreetMap contributors | ODbL | Attribution |
| Not found | monuments on Memorial Mall: none in OSM or in the 5 frames, none drawn | | | |

Note: the brief called Elliott circular/domed; the data show a rectangular hipped-roof hall with a half-round rotunda. Raw frames for memorial-mall were read from a sibling worktree (gitignored, not committed).

### Layout cross-check (v6-layout)

| Asset | Used for | Source URL | Licence | Credit needed |
|---|---|---|---|---|
| CampusMapper Purdue campus map SVG + places JSON (not shipped; downloaded to data/raw/campusmapper/) | Cross-check of building outlines, official names and Purdue codes (docs/layout-report.md); no artwork copied, names and codes only | https://campusmapper.com/wp-content/uploads/2026/09/purdue-university-campus-map-2d.svg and https://campusmapper.com/wp-content/uploads/campusmapper-data/9332-3153f440b4d9.json | needs-clearance (unknown) | Unknown |
| v6 roof atlas + far-field ground albedo (`public/campus/walk/roofs/atlas-*.webp`, `ground-far.jpg`) | Top-down orthographic render of the Google Photorealistic 3D Tiles mesh (`data/google/mall-area.glb`) by `tools/google-topdown.mjs`, processed by `tools/google-roofs.py` | needs-clearance | Owner states usage rights; attribution "Google" |
## v6-heroes (Union, Elliott, WALC north/east, Memorial Mall polish)
All Street View sources below are Google frames (c) 2026 Google, downloaded by the owner with their own key; raw jpgs stay gitignored (data/raw/streetview/*) and are never committed. **All needs-clearance.**

| File / data | Use | Source | Needs clearance |
|---|---|---|---|
| (deleted from the bundle 1 Dec 2026, unused; see § High-fidelity campus) public/campus/hotspots/union/brick-tile-large.jpg (tools/union-brick-mosaic.py) | 9.2 x 7.0 m brick tile built from the rectified east-gable brick patch (8 x 8 flipped/jittered copies); replaces the 1.15 m repeating tile | Street View pano 11UvcOX8EMp8eaLSIDAdCA (2017-07, heading 270) | Yes |
| public/campus/hotspots/union/north-wing.jpg | now also the far-LOD (> 140 m) wall texture on every Union face | Street View pano -6pw5fD2pW12NluOYWf8SQ (2009-06, heading 180) | Yes |
| Union face layouts (3-light hall windows; arched triple + window pairs) | measured layout duplicated onto every main wall and bay | same two panos | Yes |
| Elliott brick/stone colours (photo-sampled mean (96,80,73) with mortar, std 25) and the stepped cornice, quoin, pilaster-strip, lot-marking and tree observations | colour tuning and detail placement, no photo is mapped | Street View panos gd8RfryM02nVN5eF4Kj7Sg (2019-08) and HwF9pEOA_GGsn7OmyaXn2A (2007-09) | Yes |
| WALC north and east faces | duplicate the measured west-pavilion layout and rectified tile (public/campus/walk/walc/west-pavilion.jpg, already logged) | Street View CAoSF0NJ...TbWdF (2021-09) | Yes (as before) |
| Memorial Mall lawn patches, expansion joints, extra trees along the walks | procedural, tuned by eye to the 2019 frames; no new files | Street View panos edsyJrqna9EH1j_glWMayw, G1TnVsgNtp47PJz65TM4_g (2019-08) | Yes |
## v6-facades (Street View Tiles API, owner key)
Photographic facade tiles for the 52 non-hotspot massing buildings, rectified from Street View panoramas (Map Tiles API, mapType streetview, zoom 4) with the owner's Google key (owner states usage rights). Raw tiles stay in data/raw/streetview-tiles/ (gitignored). Tools: tools/sv-inventory.mjs, sv-select.mjs, sv-download.mjs, facade-extract.py. Output: packages/saltline/public/campus/facades/photo/*.webp + manifest.json (one rectified wall tile per building, exposure-normalised, duplicated onto every face). **All needs-clearance.** Contributor panos are credited as (c) contributor.

| Building (id) | Pano | Date | Credit | Confidence | Candidate panos |
|---|---|---|---|---|---|
| Physics Building (PHYS) (way/74340895) | R5n3-Wan-fR-gmoilcN_9Q | 2025-08 | Google Street View, (c) 2026 Google | 0.998 | 26 |
| Hovde Hall of Administration (HOVD) (way/75498146) | AlEKOl5L6ZaLeS_RFWTraw | 2019-08 | Google Street View, (c) 2026 Google | 0.978 | 20 |
| Heine Pharmacy (RHPH) (way/117146482) | 4Di-384KjxdTvozJdh_icw | 2026-04 | Google Street View, (c) 2026 Google | 0.961 | 15 |
| Union Club Hotel (way/117146483) | kHR6H6noizuVfkj29PCfOQ | 2026-03 | Google Street View, (c) 2026 Google | 0.775 | 18 |
| Stewart Center (STEW) (way/117146484) | wAIHN7NdJxoKqHXyH8FSMw | 2019-08 | Google Street View, (c) 2026 Google | 0.788 | 20 |
| Student Health Center (PUSH) (way/117146486) | 3-WO0G8nTRrBDVY2aPQUng | 2026-04 | Google Street View, (c) 2026 Google | 0.995 | 17 |
| R. B. Wetherill Laboratory of Chemistry (WTHR) (way/117146489) | wJ-Wrf7vCg8ot3AKt_XBIQ | 2017-09 | Google Street View, (c) 2026 Google | 0.836 | 27 |
| Haas (Felix) Hall (HAAS) (way/117147168) | MtZMclI1aQlsgUm1U4Zsiw | 2026-04 | Google Street View, (c) 2026 Google | 0.832 | 19 |
| Armory (AR) (way/117147171) | CAoSFkNJSE0wb2dLRUlDQWdJRHEzY25MZVE. | 2021-04 | Google Street View, (c) Dana Moseson-Tarrh | 0.926 | 28 |
| Matthews Hall (MTHW) (way/117147172) | s1iu6s9n1GN-FE89VbiSFw | 2023-07 | Google Street View, (c) 2026 Google | 0.891 | 22 |
| Stone Hall (STON) (way/117147178) | K9XU9ibaM4m26MfSH41vog | 2019-08 | Google Street View, (c) 2026 Google | 0.871 | 21 |
| Materials Science and Electrical Engineering (MSEE) (way/158307858) | u149QOTu5LDQAa6qdW4bkw | 2025-08 | Google Street View, (c) 2026 Google | 0.998 | 21 |
| Max W & Maileen Brown Family Hall of Electrical Engineering (BHEE) (way/158307860) | yxb2_jy7IK62GQGlRuZMug | 2025-08 | Google Street View, (c) 2026 Google | 0.978 | 35 |
| University Hall (UNIV) (way/158307901) | se50M2E4MsI4SDY51--kTg | 2019-08 | Google Street View, (c) 2026 Google | 0.981 | 14 |
| way/301932783 (way/301932783) | exlBMg_pdUN9R3Cfm1-9jQ | 2025-08 | Google Street View, (c) 2026 Google | 0.999 | 29 |
| University Lutheran Church (way/301932784) | yxb2_jy7IK62GQGlRuZMug | 2025-08 | Google Street View, (c) 2026 Google | 0.998 | 18 |
| Wang Hall (WANG) (way/301932787) | GDRDAdWQDlUVZI2qsD9uTg | 2025-08 | Google Street View, (c) 2026 Google | 0.915 | 38 |
| way/301932790 (way/301932790) | 1CPNSiyIlJzORCXct7K_SA | 2026-03 | Google Street View, (c) 2026 Google | 0.99 | 14 |
| way/860822250 (way/860822250) | MOM0ExItgzNnpRGYGXtlOA | 2017-08 | Google Street View, (c) 2026 Google | 0.765 | 26 |
| American Railway Building (RAIL) (way/932253994) | 6u2Sw1tE8AOViveStsyV9A | 2017-08 | Google Street View, (c) 2026 Google | 0.916 | 5 |
| Purdue Graduate Student Center (way/1103303762) | rb-46OKsv-rCfnUUIYr4vA | 2025-08 | Google Street View, (c) 2026 Google | 0.933 | 19 |
| way/1149668161 (way/1149668161) | SFkpFTnBSvlf7blM-jBa8g | 2026-03 | Google Street View, (c) 2026 Google | 0.87 | 6 |
| Lambertus Hall (LMBS) (way/1383852532) | MOM0ExItgzNnpRGYGXtlOA | 2017-08 | Google Street View, (c) 2026 Google | 0.785 | 9 |
| way/1418955365 (way/1418955365) | fQPNgpqxXOkFgFCUmL8hgw | 2026-03 | Google Street View, (c) 2026 Google | 0.998 | 29 |
| way/1418958953 (way/1418958953) | ycaxPb0AeM9b8EX15LDDOA | 2025-08 | Google Street View, (c) 2026 Google | 1 | 19 |
| Brown Laboratory of Chemistry (BRWN) (way/117146480) | none: colour/class from way/860822250, way/117146489, way/1383852532 | - | - | fallback | 15 |
| Knoy Hall (KNOY) (way/117146487) | none: colour/class from way/1383852532, way/301932783, way/860822250 | - | - | fallback | 27 |
| Johnson Hall of Nursing (JNSN) (way/117146488) | none: colour/class from way/117146482, way/117146486, way/75498146 | - | - | fallback | 4 |
| Hall of Data Science and AI (DSAI) (way/117146492) | none: colour/class from way/75498146, way/117146488, way/117146482 | - | - | fallback | 3 |
| Grissom Hall (way/117146493) | none: colour/class from way/117146480, way/860822250, way/117146483 | - | - | fallback | 22 |
| Hampton Hall of Civil Engineering (HAMP) (way/117146495) | none: colour/class from way/74340895, way/117146486, way/117146488 | - | - | fallback | 9 |
| Forney Hall of Chemical Engineering (FRNY) (way/117146497) | none: colour/class from way/74340895, way/117146495, way/117146492 | - | - | fallback | 4 |
| Schleman Hall (SCHM) (way/117147167) | none: colour/class from way/158307901, way/117147178, way/1149668161 | - | - | fallback | 12 |
| Potter Engineering Center (POTR) (way/117147170) | none: colour/class from way/932253994, way/1383852532, way/860822250 | - | - | fallback | 14 |
| Psychological Sciences Building (PSYC) (way/117147173) | none: colour/class from way/117147168, way/117147167, way/75498146 | - | - | fallback | 34 |
| Beering Hall (BRNG) (way/117147176) | none: colour/class from way/117147167, way/158307901, way/117147172 | - | - | fallback | 15 |
| Mathematical Sciences Building (MATH) (way/117147177) | none: colour/class from way/117147167, way/117147176, way/117147168 | - | - | fallback | 3 |
| Mechanical Engineering (ME) (way/158307862) | none: colour/class from way/932253994, way/117147170, way/158307860 | - | - | fallback | 16 |
| Hicks Undergraduate Library (HIKS) (way/158307900) | none: colour/class from way/117146484, way/117146483, way/117146489 | - | - | fallback | 11 |
| Northwestern Parking Garage (way/283275025) | none: colour/class from way/1418955365, way/1418958953, way/1103303762 | - | - | fallback | 50 |
| way/301932785 (way/301932785) | none: colour/class from way/301932783, way/301932784, way/1418955365 | - | - | fallback | 13 |
| way/301932786 (way/301932786) | none: colour/class from way/301932785, way/301932784, way/1418955365 | - | - | fallback | 5 |
| Class of 1950 Lecture Hall (CL50) (way/309492283) | none: colour/class from way/117147177, way/117147167, way/117147173 | - | - | fallback | 16 |
| Pierce Hall (PRCE) (way/309492284) | none: colour/class from way/309492283, way/117147173, way/117147177 | - | - | fallback | 10 |
| way/607137011 (way/607137011) | none: colour/class from way/301932790, way/283275025, way/1418958953 | - | - | fallback | 12 |
| way/607137013 (way/607137013) | none: colour/class from way/607137011, way/301932790, way/283275025 | - | - | fallback | 12 |
| way/607137015 (way/607137015) | none: colour/class from way/607137013, way/607137011, way/301932790 | - | - | fallback | 12 |
| Chaney-Hale Hall of Science (CHAS) (way/866802210) | none: colour/class from way/117147171, way/117146492, way/75498146 | - | - | fallback | 10 |
| way/1033674918 (way/1033674918) | none: colour/class from way/158307858, way/74340895, way/117146497 | - | - | fallback | 9 |
| way/1033674919 (way/1033674919) | none: colour/class from way/158307858, way/158307860, way/1418958953 | - | - | fallback | 11 |
| way/1033674920 (way/1033674920) | none: colour/class from way/75498146, way/117146492, way/866802210 | - | - | fallback | 2 |
| Dudley Hall (DUDL) (way/1383852533) | none: colour/class from way/860822250, way/1383852532, way/117146493 | - | - | fallback | 22 |
| way/1418750210 (way/1418750210) | none: colour/class from way/1418958953, way/283275025, way/1103303762 | - | - | fallback | 0 |
| way/1418954764 (way/1418954764) | none: colour/class from way/283275025, way/607137011, way/1418750210 | - | - | fallback | 30 |
| way/1419291577 (way/1419291577) | none: colour/class from way/1418750210, way/283275025, way/1418958953 | - | - | fallback | 0 |
| way/1419291578 (way/1419291578) | none: colour/class from way/301932786, way/301932785, way/1418955365 | - | - | fallback | 0 |

## walc-hifi (WALC rebuilt from measurements)

| Asset | Use | Source, author | Licence status | Needs clearance |
|---|---|---|---|---|
| packages/saltline/public/campus/walk/walc/roof-tile.jpg, roof-tile-n.jpg, brick-hifi.jpg, brick-diaper.jpg, brick-n.jpg, limestone-hifi.jpg (1024 px, limestone 512; 1.2 MB in all) | WALC clay tile, brick, diaper brick and limestone albedo and normal maps | Generated by `tools/walc-textures.py` (own work). Only numbers were taken from imagery: tile pitch 0.25 x 0.37 m and mean colours measured on the rectified Apple Maps frames | Own work; no pixels of third-party imagery | No |
| Apple Maps frames west-mid, west-4, east-mid, south-mid (`data/raw/apple-maps-walc/`, not shipped) | Measurement reference: camera poses (`tools/walc-apple.py`, `tools/walc-apple.json`), rectified facades, colour statistics | Apple Maps macOS app, Apple and its imagery providers | Unknown | needs-clearance (reference only; the frames also appear, downscaled, in docs/img/walc-hifi-vs-apple.jpg) |
| Google mesh top-down rasters and slices (`data/google/`, not shipped) | Roof plan, wall lines, heights | Google Map Tiles API, owner's key | See the Google rows above | needs-clearance (reference only) |
| reference/purdue-photos/walc-news-plant-wilmeth-now2LO.jpg | North face layout | Purdue Today, 2018 (already logged) | As logged | As logged |

Removed from the bundle: the v4 Street View tiles public/campus/walk/walc/{west-pavilion,colonnade,south-bulge,brick-tile,limestone-tile}.jpg and colours.json (no longer mapped; `tools/walc-rectify.py` can rebuild them).

## High-fidelity campus (hifi-campus)

This section gathers the asset ledgers from every hifi team doc into one place: `docs/hifi/g1-core*.md`, `g2-southeast*.md`, `g3-southwest.md`, `g4-west.md`, `g5-farwest.md`, `g6-north.md`, `g7-extras*.md` and `integrator.md`. The team docs keep their ledgers, but this table is the one the owner clears from. The textures and models that ship are under `packages/saltline/public/campus/hifi/<id>/` and `packages/saltline/public/campus/hotspots/union/`. The modules are in `packages/saltline/src/campus/hotspots/*.js`. Reference photos live under `reference/` and are **not shipped in the game**. The ambientCG and Poly Haven textures were downloaded as 1K JPG (ambientCG `https://ambientcg.com/get?file=<id>_1K-JPG.zip`, Poly Haven `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/<id>/<id>_diff_1k.jpg`). They were resized or tinted with PIL to 1024 px or less.

> All eight hifi team ledgers are folded in, including the G1–G7 finals (G6 north final d7b81e7, 1 Dec). The team docs keep their own copies.

### Shipped textures and models

| Asset | Path | Used by | Source URL | Author | Licence |
|---|---|---|---|---|---|
| Brick + normal (generated; palette sampled from the Bell Tower photo `walk/tex/bell-shaft.jpg`) | hifi/belltower/brick.jpg, brick-n.jpg | belltower (G1) | https://commons.wikimedia.org/wiki/Category:Purdue_Bell_Tower | FolkTown (code) / Julian Herzog (photo) | CC BY 4.0 (derived): credit Julian Herzog |
| Limestone ashlar, rusticated ashlar + normal, stone, pavers + normal | hifi/belltower/ashlar*.jpg, stone.jpg, pavers*.jpg | belltower (G1) | generated, `reference/hifi/belltower/make-textures.py` | FolkTown | own work |
| Time-capsule plaque | hifi/belltower/plaque.jpg | belltower (G1) | https://commons.wikimedia.org/wiki/File:Purdue_BellTowerTimeCapsule.jpg | see `reference/hifi/belltower/sources.json` | Public domain |
| WALC plaza pavers + normal, concrete, mulch | hifi/walc/*.jpg | walc (G1) | generated, `reference/hifi/walc/make-textures.py`; colours read off Google/Apple aerials (numbers only) | FolkTown | own work |
| WALC building textures (reused) | walk/walc/* | walc (G1) | see § walc-hifi above | — | as logged there |
| Concrete + normal (Concrete034) | hifi/engineering-fountain/concrete*.jpg | engineering-fountain (G1) | https://ambientcg.com/view?id=Concrete034 | ambientCG (Lennart Demes) | CC0 |
| Pavers + normal (PavingStones081, brightened) | hifi/engineering-fountain/pavers*.jpg | engineering-fountain (G1) | https://ambientcg.com/view?id=PavingStones081 | ambientCG (Lennart Demes) | CC0 |
| Concrete slab + saw-cut joints (joints added with PIL) | hifi/memorial-mall/slab.jpg, slab-n.jpg | memorial-mall (G1) | https://ambientcg.com/view?id=Concrete034 | ambientCG (Lennart Demes) | CC0 |
| Grey pavers + normal | hifi/memorial-mall/pavers-grey*.jpg | memorial-mall (G1) | https://ambientcg.com/view?id=PavingStones099 | ambientCG (Lennart Demes) | CC0 |
| Tan pavers + normal (tinted) | hifi/memorial-mall/pavers-tan*.jpg | memorial-mall (G1) | https://ambientcg.com/view?id=PavingStones114 | ambientCG (Lennart Demes) | CC0 |
| Limestone | hifi/memorial-mall/limestone.jpg | memorial-mall (G1) | https://ambientcg.com/view?id=Concrete040 | ambientCG (Lennart Demes) | CC0 |
| Mulch | hifi/memorial-mall/mulch.jpg | memorial-mall (G1) | https://ambientcg.com/view?id=WoodChips002 | ambientCG (Lennart Demes) | CC0 |
| Bronze plaques atlas (generated; inscriptions transcribed from the David441491 Flickr photos; set in Times New Roman Bold) | hifi/memorial-mall/plaques.jpg | memorial-mall (G1) | generated, `reference/hifi/memorial-mall/tools/make_textures.py` | FolkTown | **needs-clearance**: raster of a system font (Times New Roman); inscription text from CC BY-NC-ND photos |
| US / Indiana flags | hifi/memorial-mall/flags.jpg | memorial-mall (G1) | generated, `make_textures.py` | FolkTown | own work (public-domain designs) |
| Granite 006A / 007A / 001A / 004A / 002A, baked | hifi/loeb-fountain/{basin-floor,bollard,ring-granite,cap}.jpg | loeb-fountain (G2) | https://ambientcg.com/view?id=Granite006A (and 007A, 001A, 004A, 002A) | ambientCG (Lennart Demes) | CC0 |
| PMU brick and buff limestone (baked) | hotspots/union/brick-pmu.jpg, limestone-buff.jpg | union (G2) | procedural, `tools/g2-union-bake.py` | FolkTown | own work |
| PMU north-wing rectified tile (far LOD on every Union face). The unused Street View tiles brick-tile-large.jpg, brick-tile.jpg, limestone-tile.jpg and east-gable.jpg, and colours.json, were deleted from the bundle on 1 Dec (integrator; no code referenced them; `tools/union-rectify.py` and `tools/union-brick-mosaic.py` can rebuild them) | hotspots/union/north-wing.jpg | union (G2) | Google Street View pano -6pw5fD2pW12NluOYWf8SQ (2009-06), rectified by `tools/union-rectify.py` | Google | **needs-clearance** (Street View imagery) |
| Brick (Stewart, tinted) | hifi/stewart/brick.jpg | stewart (G2) | https://polyhaven.com/a/red_brick | Poly Haven (Rob Tuytel) | CC0 |
| Clay roof tiles | hifi/stewart/tile.jpg | stewart (G2) | https://polyhaven.com/a/clay_roof_tiles_02 | Poly Haven | CC0 |
| Limestone (brightened) | hifi/stewart/stone.jpg | stewart (G2) | https://polyhaven.com/a/beige_wall_001 | Poly Haven | CC0 |
| Concrete paving | hifi/stewart/conc.jpg, hifi/hicks/conc.jpg | stewart, hicks (G2) | https://polyhaven.com/a/concrete_pavement | Poly Haven | CC0 |
| Brick pavers (tinted) | hifi/stewart/pavers.jpg | stewart (G2) | https://polyhaven.com/a/herringbone_pavement_03 | Poly Haven | CC0 |
| Eugene Savage lobby mural (photo texture; source not recorded when it was added in c41c3190, 1 Dec) and its 1024 x 256 downscale for the hero interior (7 Dec, PIL Lanczos) | hifi/stewart/mural.jpg, hifi/stewart/mural-1k.jpg | stewart interior (lib/stewart-interior.js uses mural-1k.jpg) | unknown | unknown; artwork by Eugene Savage | **needs-clearance** |
| Travertine009, 1K colour map resized to 1024², saturation -30 %, brightness +4 %, faint slab joints drawn on (7 Dec, PIL) | hifi/stewart/travertine-1k.jpg | stewart interior, lobby walls (lib/stewart-interior.js) | https://ambientcg.com/view?id=Travertine009 | ambientCG (Lennart Demes) | CC0 |
| Brick (Hicks, low contrast) | hifi/hicks/brick.jpg | hicks (G2) | https://polyhaven.com/a/red_bricks_04 | Poly Haven | CC0 |
| Grey pavers (cycleway) | hifi/hicks/pavers.jpg | hicks (G2) | https://polyhaven.com/a/brick_pavement_02 | Poly Haven | CC0 |
| Grass | hifi/hicks/grass.jpg | hicks (G2) | https://ambientcg.com/view?id=Grass004 | ambientCG (Lennart Demes) | CC0 |
| Bricks094 dark brick (col/nrm/rgh; tinted per building) | hifi/math/brick-dark-*.jpg | math, cl50, lawson, armory (G3 shared kit) | https://ambientcg.com/view?id=Bricks094 | ambientCG (Lennart Demes) | CC0 |
| Concrete034 (col/nrm/rgh; limestone, concrete and paving, tinted) | hifi/math/concrete-*.jpg | G3 modules (shared kit) | https://ambientcg.com/view?id=Concrete034 | ambientCG (Lennart Demes) | CC0 |
| RoofingTiles007 clay barrel tile (col/nrm/rgh) | hifi/recitation/clay-tile-*.jpg | recitation, armory (G3) | https://ambientcg.com/view?id=RoofingTiles007 | ambientCG (Lennart Demes) | CC0 |
| Bricks101 colour + normal | hifi/g4-west/brick-red*.jpg | honors, hagle, bechtel, bcc (G4) | https://ambientcg.com/view?id=Bricks101 | ambientCG (Lennart Demes) | CC0 |
| Bricks092 colour + normal | hifi/g4-west/brick-orange*.jpg | honors, hagle, bechtel, bcc (G4) | https://ambientcg.com/view?id=Bricks092 | ambientCG (Lennart Demes) | CC0 |
| Bricks097 / Bricks085 / Bricks094 / Bricks066 colour + normal | hifi/g5-farwest/bricks0{97,85,94,66}-{c,n}.jpg | windsor, krach, tss, wiley, cordova (G5) | https://ambientcg.com/view?id=Bricks097 (and Bricks085, Bricks094, Bricks066) | ambientCG (Lennart Demes) | CC0 |
| Concrete034, RoofingTiles003 colour + normal | hifi/g5-farwest/concrete034-*.jpg, roofingtiles003-*.jpg | windsor, krach, tss, wiley, cordova (G5) | https://ambientcg.com/view?id=Concrete034, https://ambientcg.com/view?id=RoofingTiles003 | ambientCG (Lennart Demes) | CC0 |
| Red brick + normal | hifi/cary-quad/brick.jpg, brick_n.jpg | cary-quad, mackey (G6) | https://polyhaven.com/a/red_brick | Rob Tuytel (Poly Haven) | CC0 |
| Slate roof + normal | hifi/cary-quad/roof.jpg, roof_n.jpg | cary-quad (G6) | https://polyhaven.com/a/roof_slates_02 | Rob Tuytel (Poly Haven) | CC0 |
| Limestone / concrete | hifi/cary-quad/stone.jpg | cary-quad (G6) | https://polyhaven.com/a/concrete_wall_008 | Dario Barresi, Charlotte Baglioni (Poly Haven) | CC0 |
| Fieldstone + normal | hifi/slayter/fieldstone.jpg, fieldstone_n.jpg | slayter (G6) | https://polyhaven.com/a/stone_wall_04 | Amal Kumar (Poly Haven) | CC0 |
| Herringbone brick pavers + normal | hifi/stadium-mall/pavers.jpg, pavers_n.jpg | stadium-mall (G6) | https://polyhaven.com/a/herringbone_brick | Rob Tuytel (Poly Haven) | CC0 |
| Drum head art (keyed Purdue logo + set type), near and far | hifi/props-drum/head.jpg, head-far.jpg | props-drum (G7) | https://www.flickr.com/photos/53276480@N07/37311067421 (baked by `reference/hifi/props-drum/bake-head.py`) | Maize & Blue Nation (photo); Purdue University (logo) | Photo CC BY 2.0 (credit); **needs-clearance**: Purdue trademark; Optima Bold lettering (Linotype system font raster) |
| Drum shell panel (gold + diamonds) | hifi/props-drum/shell.jpg | props-drum (G7) | procedural, `bake-head.py` | FolkTown | own work |
| Plane-tree bark | hifi/props-diversity-tree/bark.jpg | props-diversity-tree (G7) | https://ambientcg.com/view?id=Bark009 | ambientCG (Lennart Demes) | CC0 |
| Painted trunk (letters drawn by `bake-tree.py` from the tour photo) | hifi/props-diversity-tree/trunk-paint.jpg | props-diversity-tree (G7) | https://ambientcg.com/view?id=Bark004 + https://ambientcg.com/view?id=Bark009 | ambientCG (Lennart Demes) / FolkTown | CC0 + own work (letter layout copied from a Purdue tour photo, which is needs-clearance) |
| Bark relief normal map | hifi/props-diversity-tree/bark-normal.jpg | props-diversity-tree (G7) | https://ambientcg.com/view?id=Bark004 | ambientCG (Lennart Demes) | CC0 |
| Leaf cluster card | hifi/props-diversity-tree/leaves.png | props-diversity-tree (G7) | https://ambientcg.com/view?id=LeafSet010 | ambientCG (Lennart Demes) | CC0 |
| Boilermaker statue figure: MakeHuman base mesh, skeleton, weights, targets; posed and baked | hifi/props-statue/statue.glb, statue-far.glb | props-statue (G7) | https://github.com/makehumancommunity/makehuman | MakeHuman team (Data Collection AB, Joel Palmius, Jonas Hauquier et al.) | CC0 |
| MakeHuman system assets male_casualsuit03, shoes03 (fitted, baked) | same GLBs | props-statue (G7) | https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip | MakeHuman community | CC0 |
| Hard hat, hammer, anvil, block, plate, pry bar (modelled in Blender) | same GLBs | props-statue (G7) | `tools/g7-statue-build.py` | FolkTown | own work |
| Shared walk textures reused (grass, asphalt, leaves, dirt, concrete, pavers) | public/campus/walk/*.jpg | many modules | see § v2-environment above | — | as logged there |
| OSM street-furniture extract | packages/map-tools/data/hifi-osm-extra.json | hifi zone bake (integrator) | OpenStreetMap contributors via https://overpass-api.de | OpenStreetMap contributors | ODbL 1.0 (attribution: © OpenStreetMap contributors) |
| Baked zone | data/zones/hifi-campus.json | hifi-campus zone (integrator) | derived from OSM by `packages/map-tools/src/bake-region.py hifi-campus` | OpenStreetMap contributors | ODbL 1.0 (derived database; same attribution) |

### Generated in code (no external asset)

- **G1:** fountain relief, bench tiles, grating, water streaks, begonias, leaves and lattice (engineering-fountain); clock dial (belltower); lamps, racks, bikes, grasses and trees (`env/furniture.js`, `env/trees.js`).
- **G2:** Union slate and membranes; the "THE UNION CLUB" lettering; the Union flag atlas.
- **G3:** the "RECITATION BVILDING" inscription, the "LAWSON COMPUTER SCIENCE BUILDING" lettering, the FREEDOM / SQUARE pillar labels, the flag, monitor louvres and far-LOD bay atlases. Lawson and the Armory now use canvas textures plus the shared math/recitation kits. Their earlier Bricks085 (`hifi/lawson/`) and MetalPlates013 (`hifi/armory/`) folders were removed by G3.
- **G4:** ashlar, panels, shingle, sidewalk, triangle paving, grass, sky env and lettering canvases (`lib/g4-west-kit.js`, `hagle.js`).
- **G5:** far-LOD canvas window-grid texture on simple prisms (swaps at about 170 m).
- **G7:** all 3rd & West textures (runtime canvases); bench perforated steel; statue pedestal, ground, shrubs, railings, light and plaque (`props-statue.js`); all police and CityBus geometry, liveries and lettering (`props-police.js`, `props-citybus.js`, `lib/g7-vehicles.js`).
  - The PUPD badge, CityBus icon and wordmarks are hand-drawn approximations of Purdue / GLPTC trademarks: **needs-clearance**.
- **Integrator:** street furniture, road markings, arena markers and the far-LOD shells.

### Reference material (not shipped)

These were used only for measuring, colour-matching and checking. None of them is in the game bundle.

| Reference | Path | Source URL | Author | Licence |
|---|---|---|---|---|
| Bell Tower photos | reference/hifi/belltower/ | see `reference/hifi/belltower/sources.json` (Commons) | Abhijitsathe, Shocksingularity, Two Hearted River, Julian Herzog, Tstuddud et al. | CC BY 3.0 / CC0 / CC BY-SA 3.0 / CC BY 4.0 / PD, per file |
| Hello Walk tour photo | reference/desktop-campus-map/Research/exterior-references/tour-Hello_Walk.jpg | owner folder (Purdue tour) | Purdue University | **needs-clearance** |
| Memorial Mall / Hello Walk Flickr photos (14) | reference/hifi/memorial-mall/flickr-*.jpg | flickr.com/photos/97578613@N08 (13189556755, 13189850804, 39815986822, 49601919582); /39462315@N03/4640808439; /24075890@N00/74651143; /79578372@N00/1224514803; /21881956@N05 (11613208184, 11612881575, 11612908485, 11613609676, 6835707851); /36607954@N05 (3608678119, 3609466092, 3608638553) | David441491, rasputin243, agius, thoth188, vaxomatic, boilermakerWes | CC BY (agius, vaxomatic); CC BY-NC (rasputin243); CC BY-NC-SA (thoth188); CC BY-NC-ND (David441491, boilermakerWes) |
| Limestone gateway pillars | reference/hifi/memorial-mall/commons-limestone-pillars-garbino.jpg | https://commons.wikimedia.org/wiki/File:Limestone_pillars_purdue.jpg | Guilherme Garbino | CC0 |
| Memorial Mall Street View frames (4 panos) | data/raw/streetview/memorial-mall/ (gitignored) | Google Street View | Google | **needs-clearance** |
| Union photos and postcards | reference/hifi/union/ | see `reference/hifi/union/sources.json`; Commons: Purdue_Memorial_Union_Purdue_University_2016_01.jpg, Purdue_Student_Union.JPG, the 2012-10-15 DD 02 and DD 33 photos, postcards 77506 and 77509, PurdueCampus_4.JPG | Julian Herzog; Amerique; Diego Delso (Poco a poco); Junkyardsparkle; Sekidoki | CC BY 4.0; CC BY 3.0; CC BY-SA 3.0; PD; PD |
| Purdue tour photos (PMU, Loeb, Honors, Hagle, Bechtel, BCC, Greek, Police, CityBus) | reference/desktop-campus-map/Research/exterior-references/tour-*.jpg, reference/purdue-photos/ | owner folder / Purdue campus tour site | Purdue University | **needs-clearance** |
| Stewart / Hicks Street View crops, pano, top-downs | reference/hifi/stewart/, reference/hifi/hicks/ | Google Maps / Street View | Google; Kaho Sakaue (user pano) | **needs-clearance** |
| G3 building photos (about 70; math, cl50, lawson, armory, recitation) | reference/hifi/<id>/ | full lists in `reference/hifi/<id>/SOURCES.md`. Main ones: flickr.com/photos/68533579@N00/8247982 (walindsey, math); collections.lib.purdue.edu/campus/buildings/64 (Purdue, math); flickr /26329029@N06/27151728016, /26580278833, /27185084735 (artistmac, recitation and armory); flickr /44953908@N03/4176186789 (bellanox, recitation); flickr /40960234@N02/4427928628 (Purdue Admissions, cl50); flickr /21881956@N05/11612799265 (vaxomatic, cl50); flickr /99491151@N00/53919953513 (courthouselover, armory); purdue.edu newsroom 2026/Q2 armory renovation (Purdue, armory); flickr /82022259@N00/1131171263 (sarbruis, lawson); gibraltardesign.com Lawson portfolio page (Gibraltar Design); commons File:Lawson_Computer_Science_Building.jpg (Moon motif) | various | CC BY-SA 2.0 (artistmac), CC BY 2.0 (vaxomatic), CC BY-SA 4.0 (Moon motif); all-rights-reserved Flickr (walindsey, bellanox, Purdue Admissions, courthouselover, sarbruis), Purdue and Gibraltar photos are **needs-clearance** |
| G3 Google top-down heights, Apple flyover, Street View panos | agent scratch (not committed) | Google Map Tiles / Apple Maps / Street View | Google; Apple | **needs-clearance** |
| Hagle Hall architect photos (3) | reference/hifi/hagle/bd-*.jpg | https://browningday.com/wp-content/uploads/2023/03/Purdue-University-Hagle-Hall-Exterior-{Day-1,Evening-1,Evening-4}-scaled.jpg | Browning Day | **needs-clearance** |
| G4 Mapillary street photos (hagle, honors, bcc, bechtel) | reference/hifi/{hagle,honors,bcc,bechtel}/mly-*.jpg | Mapillary pKeys listed in `docs/hifi/g4-west.md` § References | lectrician1, kennystier, other Mapillary contributors | CC BY-SA 4.0 |
| IndianaMap 2023 orthophoto (Honors) | reference/hifi/honors/ortho-indianamap-2023.jpg | https://di-ingov.img.arcgis.com/arcgis/rest/services/DynamicWebMercator/Indiana_Current_Imagery/ImageServer | IndianaMap / State of Indiana | public (verify): **needs-clearance** until verified |
| G5 Commons photos (Córdova, Windsor, Wood Hall postcard, Meredith South panoramas, Third Street) | reference/hifi/{windsor,cordova}/ | see `reference/hifi/g5-farwest/commons-sources.json` and `docs/hifi/g5-farwest.md` | Julian Herzog; KMart4Cite; Tichnor Brothers; Shocksingularity; JMoga11 | CC BY 4.0; CC BY-SA 4.0; PD; CC0; CC BY-SA 4.0 |
| G5 Street View frames (11 Static API calls) and the `*-vs-sv.jpg` comparison shots | pano ids in `reference/hifi/g5-farwest/sv/log.json` (not committed); docs/hifi/shots/g5-farwest/*-vs-sv.jpg (9 files, committed: Google frames side by side with renders) | Google Street View Static API | Google | **needs-clearance** (the comparison shots are in the repo but not in the game bundle) |
| G5 tour photos | reference/purdue-photos/tour-*.jpg | owner folder | Purdue University | **needs-clearance** |
| Esri World Imagery aerial crops / orthos (G5 far west, G6 north, statue) | reference/hifi/props-statue/esri-aerial-crop.jpg; G5/G6 scratch (not committed); reference/hifi/{windsor,cordova}/aerial-*-overlay.jpg | https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer | Esri, Maxar et al. | **needs-clearance** |
| Purdue ArcGIS historic-building footprints | data/raw/purdue-historic-buildings.geojson; hotspots/data/*.json (G5 rings) | Purdue ArcGIS | Purdue University | **needs-clearance** |
| G6 Cary Quad photos (3) | reference/hifi/cary-quad/Cary_Quad_Purdue_University_2016_01/02/03.jpg | https://commons.wikimedia.org/wiki/File:Cary_Quad_Purdue_University_2016_01.jpg (and _02, _03) | Julian Herzog | CC BY 4.0 |
| G6 Cary Quad and Spitzer Court | reference/hifi/cary-quad/Cary_Quad_and_Spitzer_Court_Purdue_University.jpg | https://commons.wikimedia.org/wiki/File:Cary_Quad_and_Spitzer_Court,_Purdue_University.png | Huw Williams (Huwmanbeing) | Public domain |
| G6 Cary Quadrangle (old) | reference/hifi/cary-quad/Purdue_CaryQuadrangle.jpg | https://commons.wikimedia.org/wiki/File:Purdue_CaryQuadrangle.jpg | unknown | Public domain (author unknown: **needs-clearance** to confirm) |
| G6 Mackey Arena photos (2) | reference/hifi/mackey/Mackey_Arena_Purdue_University_2016_01/02.jpg | https://commons.wikimedia.org/wiki/File:Mackey_Arena_Purdue_University_2016_01.jpg (and _02) | Julian Herzog | CC BY 4.0 |
| G6 Mackey Arena | reference/hifi/mackey/Mackey_Arena.jpg | https://commons.wikimedia.org/wiki/File:Mackey_Arena.JPG | Netbymatt (en.wikipedia) | CC BY-SA 3.0 |
| G6 Mackey Arena (MackeyA) | reference/hifi/mackey/MackeyA.jpg | https://commons.wikimedia.org/wiki/File:MackeyA.jpg | Family guy85 (en.wikipedia) | Public domain |
| G6 Mackey Arena (old) | reference/hifi/mackey/Purdue_MackeyArena.jpg | https://commons.wikimedia.org/wiki/File:Purdue_MackeyArena.jpg | unknown | CC BY-SA 3.0 (author unknown: **needs-clearance** to confirm) |
| G6 Slayter Center | reference/hifi/slayter/Slayter_center.jpg | https://commons.wikimedia.org/wiki/File:Slayter_center.jpg | unknown | CC BY-SA 3.0 (author unknown: **needs-clearance** to confirm) |
| G6 Slayter Center 2016 | reference/hifi/slayter/Slayter_Center_for_the_Performing_Arts_Purdue_University_2016_01.jpg | https://commons.wikimedia.org/wiki/File:Slayter_Center_for_the_Performing_Arts_Purdue_University_2016_01.jpg | Julian Herzog | CC BY 4.0 |
| G6 Gateway to the Future arch (4) | reference/hifi/stadium-mall/Gateway_to_the_Future_Arch_Purdue_University_2016_01..04.jpg | https://commons.wikimedia.org/wiki/File:Gateway_to_the_Future_Arch_Purdue_University_2016_01.jpg (and _02.._04) | Julian Herzog | CC BY 4.0 |
| G6 Purdue arch in winter; Armstrong Hall through the arch | reference/hifi/stadium-mall/Purdue_University_Arch_in_Winter.jpg, Neil_Armstrong_Hall_Between_the_Purdue_Arch.jpg | https://commons.wikimedia.org/wiki/File:Purdue_University_Arch_in_Winter.jpg, https://commons.wikimedia.org/wiki/File:Neil_Armstrong_Hall_Between_the_Purdue_Arch.jpg | JMoga11 | CC BY-SA 4.0 |
| G6 Purdue fieldhouse postcard (77515) | reference/hifi/stadium-mall/Purdue_fieldhouse_and_gymnasium_Purdue_University_West_Lafayette_Indiana_77515_.jpg | https://commons.wikimedia.org/wiki/File:Purdue_fieldhouse_and_gymnasium,_Purdue_University,_West_Lafayette,_Indiana_(77515).jpg | Tichnor Brothers, Publisher | Public domain |
| G6 generated in code (no file) | hotspots/cary-quad.js, mackey.js, slayter.js, stadium-mall.js, lib/g6-north-kit.js | — | FolkTown | own work. Window glass, curtain wall, far-wall grid, standing seam, arch letters, plaques, the Mackey sign and pylon, and the "Spitzer Court" plaque. The Mackey sign and arch lettering reproduce Purdue names: **needs-clearance** (trademark) |
| Boilermaker statue Mapillary photos | reference/hifi/props-statue/mapillary-*.jpg | https://www.mapillary.com/app/?pKey=320337316269232 (+2812524272357093, 472489897173342) | Mapillary contributors | CC BY-SA 4.0 |
| CityBus photos (4) | reference/hifi/props-citybus/commons-*.jpg | https://commons.wikimedia.org/wiki/File:6002_-_Happy_Hollow_-_10-18-18_-1.jpg, File:CityBus-5009.jpg, File:CityBus_-5009.jpg, File:Lafayette_City_Bus.jpg | Balong48 (3); John Schanlaub | CC BY-SA 4.0 |
| Lafayette CityBus 2006 | reference/hifi/props-citybus/commons-lafayette-citybus-2006.jpg | https://commons.wikimedia.org/wiki/File:Lafayette_CityBus.jpg | Marduk | Public domain |
| PUPD Tahoe website image | reference/hifi/props-police/pupd-site-tahoe-2023.jpg | https://www.purdue.edu/ehps/police/images/765x300-car.png | Purdue University | **needs-clearance** (all rights reserved) |
| 3rd & West photos (10) | reference/hifi/third-west/scb-*.jpg, es-*.jpg | https://scb.com/project/3rd-and-west/, https://educationsnapshots.com/projects/387577/3rd-west-at-purdue-university/ | SCB; Education Snapshots | **needs-clearance** |
| Drum and diversity-tree references | reference/hifi/props-drum/, reference/hifi/props-diversity-tree/ | see each `SOURCES.md` | various | per file |

### needs-clearance summary (hifi-campus)

Shipped in the game:
- Union north-wing Street View tile (far LOD). The four unused Union tiles and colours.json were deleted on 1 Dec.
- Drum head: Purdue logo and Optima lettering.
- Memorial Mall plaques: system-font raster, plus inscription text from NC-ND photos.
- PUPD and CityBus marks drawn in code.
- Diversity-tree lettering copied from a Purdue tour photo.
- Purdue names drawn in code on G6 models: the Mackey Arena sign and the Gateway arch lettering (trademark).

Reference only (not in the game bundle): Google Street View and Map Tiles, including the G5 `*-vs-sv.jpg` comparison shots in docs/hifi/shots/g5-farwest/; Apple Maps, Esri aerials, Purdue tour photos, architects' photos (Browning Day, SCB, Gibraltar), all-rights-reserved Flickr photos, Purdue ArcGIS footprints, the IndianaMap ortho (until verified) and the PUPD site image.

<!-- alt-ledger:start (generated by tools/alt-assets-ledger.py, do not edit by hand) -->

## high-fidelity-alternate teams

Per-team asset lists, copied from each team report in `docs/alt/`. Anything marked unknown, all-rights-reserved, NC or ND is `needs-clearance` for the owner.

### academic-core (from `docs/alt/academic-core.md`)

| Asset | Source | Author | Licence |
|---|---|---|---|
| `academic-core/brick-*` | https://polyhaven.com/a/red_brick | Rob Tuytel (Poly Haven) | CC0 |
| `academic-core/tile-*` | https://polyhaven.com/a/clay_roof_tiles_02 | Poly Haven | CC0 |
| `academic-core/lime-*`, `limep-col` | https://polyhaven.com/a/beige_wall_001 | Poly Haven | CC0 |
| `academic-core/univ-slate-*`, `univ-slatep-col` | https://polyhaven.com/a/roof_slates_03 (flower pattern painted in code) | Poly Haven | CC0 |
| `academic-core/univ-rock-*` | https://polyhaven.com/a/rough_block_wall | Poly Haven | CC0 |
| `engineering-fountain/pavers*` (reused) | see the engineering-fountain team report | as that report | as that report / needs-clearance if unknown |
| `walk/grass-albedo.jpg` (reused for hedges) | existing repo asset | see `docs/assets.md` | as recorded there |
| canvas begonia, lattice, far facades | generated in code | FolkTown | n/a |
| canvas Spanish tile (`spanishTileTexture`, Hovde roofs) | generated in code | FolkTown | n/a |
| Esri World Imagery ortho tiles (roof-plan reference only, not shipped; `data/raw/alt-academic-core/hovde/ortho20.jpg`) | https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer | Esri, Maxar, Earthstar Geographics | needs-clearance (reference use only) |
| Hovde interior reference photo (not shipped) `reference/hifi-v2/interiors/hovde/photo-stair-1.jpg` | https://www.flickr.com/photos/dashdrum/5889636490/ | dashdrum (Flickr) | All rights reserved, needs-clearance (reference only) |
| Hovde interior reference frames (not shipped) `reference/hifi-v2/interiors/hovde/photo-hall-walnut-1/2.jpg`, `photo-tour-storyboard-1..3.jpg` | https://www.youtube.com/watch?v=YzpUN79ilcQ (thumbnails and storyboard frames, listed in `sources.txt`) | Purdue University (YouTube, "Tuesday Tour", 2018) | needs-clearance (reference only) |
| Hovde interior archive photos (not shipped) `reference/hifi-v2/interiors/hovde/photo-entrance-doors-1.jpg`, `photo-boardroom-1..4.jpg` | https://earchives.lib.purdue.edu/digital/collection/pada (ids 191, 197, 179, 177, 180; listed in `sources.txt`) | Purdue University Archives | Copyright Purdue University Libraries, needs-clearance (reference only) |
| canvas Hovde interior tiles, portrait/flag/sign atlas, contact ramp | generated in code (`lib/alt-academic-core-hovde-interior.js`) | FolkTown | n/a |
| Beering assets | see `docs/alt/academic-core/beering.md` | | |
| Krannert assets (recoloured textures, reference photos) | see `docs/alt/academic-core/krannert.md` | | |
| Rawls textures `hifi/rawls/` (brick, stone) | https://polyhaven.com/a/red_brick, https://polyhaven.com/a/beige_wall_001 (toned in a script), see `docs/alt/academic-core/rawls.md` | Poly Haven | CC0 |
| Rawls reference photos (not shipped) | `reference/alt/rawls/sources.txt` | various | needs-clearance unless listed |
| Lilly textures `hifi/lilly/` and reference photos | see `docs/alt/academic-core/lilly.md` (Poly Haven red_brick / beige_wall_001 retoned, CC0; photos needs-clearance) | | |
| Knoy: shared `academic-core/brick` tinted, parallax glass, canvas flag, far walls | as above / generated in code | Poly Haven / FolkTown | CC0 / n/a |
| Knoy reference photos (not shipped) `reference/alt/knoy/` | Flickr, listed in `reference/alt/knoy/sources.txt` | boilermakerWes (CC BY-NC-ND 2.0, 3 photos), artistmac (CC BY-SA 2.0, 2 photos), BoilerMap, sarbruis, shlake, Purdue Polytechnic | CC BY-NC-ND / CC BY-SA; the rest needs-clearance |
| Knoy Esri ortho `reference/alt/knoy/aerial-esri.jpg` (reference only) | https://services.arcgisonline.com/arcgis/rest/services/World_Imagery/MapServer | Esri, Maxar et al. | needs-clearance (reference use only) |
| Stewart interior reference photos (not shipped) `reference/hifi-v2/interiors/stewart/photo-fowler-hall-from-rear.jpg`, `photo-lobby.jpg` | https://commons.wikimedia.org/wiki/File:20190402-OSEC-TC-0215_(47580842761).jpg, https://commons.wikimedia.org/wiki/File:Secretary_Perdue_visits_Purdue_University_College_of_Agriculture_(20190402-OSEC-TC-0252).jpg (listed in `reference/hifi-v2/interiors/stewart/sources.txt`) | USDA, Tom Campbell | needs-clearance (Commons: US government work) |
| Stewart interior canvas textures (terrazzo, theatre carpet, wood panel, sign atlas with the book-spine tile) | generated in code (lib/stewart-interior.js) | FolkTown | n/a |
| Elliott interior terrazzo `hifi/elliott/terrazzo.jpg` | https://polyhaven.com/a/terrazzo_tiles | Poly Haven | CC0 |
| Elliott stage deck `hifi/elliott/stage-planks.jpg` | https://polyhaven.com/a/dark_wooden_planks | Poly Haven | CC0 |
| Elliott curtain velour `hifi/elliott/velour.jpg` (red-toned) | https://polyhaven.com/a/velour_velvet | Poly Haven | CC0 |
| Elliott interior fluting, seat fabric, Deco inlay, EXIT signs (canvas) | generated in code | FolkTown | n/a |
| Elliott reference photos (not shipped) `reference/alt/elliott/` | `reference/alt/elliott/sources.txt` | various | needs-clearance unless listed |
| Elliott plan-based interior (2026-12): lobby marble = `hifi/univ/marble.jpg` tinted rose, terrazzo/planks reused; acoustic tile, signs, beams (canvas) | as above / generated in code | as above / FolkTown | CC0 / n/a |
| Elliott interior reference photos (not shipped) `reference/hifi-v2/interiors/elliott/photo-*.jpg` (6) | Flickr, listed in `reference/hifi-v2/interiors/elliott/sources.txt` | gaylordd | CC BY 2.0 (credit required) |
| University Hall interior marble `hifi/univ/marble.jpg` | https://ambientcg.com/view?id=Marble012 | ambientCG (Lennart Demes) | CC0 |
| University Hall interior oak `hifi/univ/oak.jpg` | https://polyhaven.com/a/oak_veneer_01 | Poly Haven | CC0 |
| University Hall interior carpet, iron filigree alpha, screen, EXIT signs (canvas) | generated in code | FolkTown | n/a |
| Hovde interior seal, laylight, portraits, flags, directory, plaque, door signs, contact ramp (canvas); marble/oak/terrazzo reused (`hifi/univ/*`, `hifi/elliott/terrazzo.jpg`) | generated in code / as above | FolkTown / as above | n/a / as above |
| Wetherill plan-based interior (2026-12): tile, wood slats, mosaic, signage, periodic table, Mondrian panels (canvas); oak/marble reused (`hifi/univ/*`) | generated in code / as above | FolkTown / as above | n/a / CC0 |
| University Hall interior reference photos/renderings (not shipped) `reference/alt/univ/interior/` | https://stories.purdue.edu/restoring-purdues-university-hall-as-a-campus-crown-jewel/, https://www.cla.purdue.edu/news/college/2025/university-hall-renovation-and-preservation.html (listed in `sources.txt`) | Purdue University Marketing and Communications / College of Liberal Arts; renderings Workshop Architects / MSKTD; archival Purdue Archives | needs-clearance |
| ME Hollander atrium reference photos (not shipped) `reference/alt/me/interior/metour-{atrium2,clock,commons,toy,historywall}.jpg` | https://engineering.purdue.edu/ME/tour/ (listed in `sources.txt`) | Purdue University School of Mechanical Engineering | needs-clearance |
| ME toy museum reference photo (not shipped) `reference/alt/me/interior/commons-me-toys.jpg` | https://commons.wikimedia.org/wiki/File:Purdue_Mechanical_Engineering_Toys.jpg | A Hazy | CC BY-SA 4.0 |
| ME interior terrazzo, panels, tile, carpet, oak, clock dial, toy cases, lab backdrop, signs, lecture-hall board and screen (canvas) | generated in code | FolkTown | n/a |
| Hicks / Math / Recitation reference photos (not shipped) | `reference/alt/hicks/sources.txt`, `reference/alt/math/sources.txt`, `reference/alt/recitation/sources.txt` | various | needs-clearance unless listed there |
| Hicks reading-room floor `hifi/hicks/oak-floor.jpg` | https://polyhaven.com/a/laminate_floor_02 | Poly Haven | CC0 |
| Hicks booth-chair pattern, carpet (canvas) | generated in code | FolkTown | n/a |
| Hicks / Math / Recitation textures (`hifi/hicks/*`, `hifi/math/*`, `hifi/recitation/*`) | see `docs/assets.md` (Poly Haven / ambientCG) | Poly Haven, ambientCG | CC0 |
| Conifers (geometry and canvas needle texture), trunk colliders, noGrass polygons | generated in code | FolkTown | n/a |
| Recitation door decal (canvas) | generated in code | FolkTown | n/a |
| Wetherill assets | see `docs/alt/academic-core/wetherill.md` | | |
| Brown assets (reference photos BoilerMap, needs-clearance; textures generated by `data/raw/alt-academic-core/brwn_tex.py`) | see `docs/alt/academic-core/brown.md` | | |
| Heavilon site assets | see `docs/alt/academic-core/heavilon-site.md` | | |
| Stanley Coulter textures `hifi/stanley-coulter/stone-*`, `tile-*` (H1) | see H1 notes in `stanley-coulter.js` header; brick now the shared `academic-core/brick` | | as recorded by H1 / needs-clearance if unknown |
| Stanley Coulter reference photos w01–w16 (not shipped; w16 portal: https://cla.purdue.edu/academic/english/images/stanleycoulterhall.jpg) | `reference/alt/stanley-coulter/sources.txt` | various | needs-clearance |
| Reference photos (not shipped) | `reference/alt/*/sources.txt` | various (listed above) | CC BY / CC BY-SA / PD; others needs-clearance |
| Coverage reference photos (not shipped) | `reference/alt/cov-*/sources.txt`, also in `docs/assets.md` | Flickr users, BSA LifeStructures, Ennead | needs-clearance unless listed there |
| House kit (`alt-academic-core-houses.js`): geometry, colours, shader patterns | generated in code; footprints from OSM, heights from the lidar DSM already in the repo; Esri World Imagery ortho used as reference only (not shipped) | FolkTown / OSM contributors / Esri, Maxar | n/a / ODbL / needs-clearance (reference use only) |
| Coverage textures | reuse of the textures above (`hifi/academic-core/*`, `hifi/wetherill/brick`, `hifi/hicks/brick`, `hifi/beering/brick`, `hifi/brown/*`); greenhouse glazing is a canvas texture generated in code | as above / FolkTown | as above / n/a |

### academic-eng (from `docs/alt/academic-eng.md`)

Nothing new is downloaded into the game for these buildings except the statue GLBs and the four ambientCG interior textures below. Every other surface reuses textures already in the repo and already recorded by their owners.

| shipped asset | used by | source | author | licence |
|---|---|---|---|---|
| `public/campus/hifi/arms/statue.glb`, `statue-far.glb` (0.24 MB) | arms | built by `tools/alt-academic-eng/armstrong-statue.py` from the MakeHuman base mesh, skeleton, targets (https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data) and system assets `male_casualsuit05`, `shoes04`, `short02` (https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip) | MakeHuman team | CC0 |
| `hifi/g5-farwest/bricks085` PBR set | arms | https://ambientcg.com/view?id=Bricks085 | ambientCG | CC0 |
| `walk/walc/limestone-hifi.jpg`, `brick-hifi.jpg`, `brick-n.jpg`, `roof-tile*.jpg`, `hifi/walc/pavers.jpg` | arms, phys, dsai, me | reused from the WALC module, recorded in its notes | see WALC | see WALC |
| `walk/concrete-albedo.jpg`, `pavers-albedo.jpg`, `grass-albedo.jpg` | all | reused from the base walk scene, recorded in `docs/assets.md` | see there | see there |
| procedural canvas textures (far-LOD bay atlases, signs, glass, soffit panels) | all | generated in code | n/a | n/a |
| `public/campus/hotspots/academic-eng/maple.jpg` (1024², recoloured to pale maple) | lawson interior (fascia, stair, doors, wall panels) | https://ambientcg.com/view?id=Wood063 | ambientCG | CC0 |
| `public/campus/hotspots/academic-eng/terrazzo.jpg` (1024²) | lawson interior floor | https://ambientcg.com/view?id=Terrazzo013 | ambientCG | CC0 |
| `public/campus/hotspots/academic-eng/walnut.jpg` (1024²) | cl50 interior (Hall 224 desks) | https://ambientcg.com/view?id=Wood066 | ambientCG | CC0 |
| `public/campus/walk/walc/brick-hifi.jpg`, `brick-n.jpg` (reused, no new file) | cl50 interior (concourse walls) | reused from the WALC module (`tools/walc-textures.py`), recorded in its notes | see WALC | see WALC |
| interior canvas textures (split-face CMU block, galaxy / Earth / Shuttle panels, sealed-concrete floor, wayfinding sign atlas, lecture slide) | cl50 interior | generated in code | n/a | n/a |
| `public/campus/hotspots/academic-eng/carpet-blue.jpg` (512²) | lawson interior carpet | https://ambientcg.com/view?id=Carpet012 | ambientCG | CC0 |
| interior canvas textures (acoustic tile grid, pebble carpet pattern, bulletin boards) | lawson interior | generated in code | n/a | n/a |
| interior canvas textures (Apollo CM skin with UNITED STATES lettering and flag, white wall panels, polished concrete mottle) | arms interior | generated in code | n/a | n/a |
| `public/campus/hotspots/academic-eng/maple.jpg` (reused, no new file) | arms interior (bench, doors, lectern; tinted dark for the lecture hall's walnut tables and acoustic panels) | see the rows above | ambientCG | CC0 |
| interior canvas textures (drawn roller blinds, Hohmann-transfer lecture slide; the slide canvas also carries the corridor prints: wayfinding sign strips, restroom plaque, display-case label, notice-board flyers) | arms interior (lecture hall, corridor) | generated in code | n/a | n/a |
| Armstrong Hall interior reference photos (not shipped) `reference/alt/arms/interior/` | `reference/alt/arms/interior/sources.txt` (new: planetkushal on Flickr, the capsule; Lokyam on Commons, the lunar sample display) | various | planetkushal CC BY-NC-SA 2.0 (needs-clearance); Lokyam CC BY-SA 4.0; others as listed there |
| `public/campus/hotspots/academic-eng/granite-tile.jpg` (1024², 1.8 m per tile) | msee interior floor and stair treads | https://polyhaven.com/a/granite_tile_03 | Charlotte Baglioni (Poly Haven) | CC0 |
| `public/campus/hotspots/union/limestone-buff.jpg`, `academic-eng/maple.jpg` (reused, no new file) | msee interior (wainscot, parapets, columns, cheeks; doors, café wall) | recorded by their owners (union team) and in the rows above | see there | see there |
| interior canvas textures (bronze "Max W. Brown Atrium" letters, Rice Design Studio band lettering) | msee interior | generated in code | n/a | n/a |
| `public/campus/hotspots/academic-eng/maple.jpg` (reused, no new file) | krannert interior (slat coffers, pod, fascia, table tops) | see the rows above | ambientCG | CC0 |
| interior canvas textures (cream terrazzo, grey swirl carpet, blue runner, acoustic tile, teal currency mural, fabric weave, starburst upholstery, print upholstery, donor wall, circle lattice, pebbles, Purdue / Drawing Room sign atlas) | krannert interior | generated in code | n/a | n/a |

Reference photographs are not shipped. They are only used for modelling and the side-by-side shots in `docs/alt/shots/academic-eng/`. Each file's URL, author, licence and size is listed in `reference/alt/<id>/sources.txt`:

| id | photos | licences (summary) | `needs-clearance` |
|---|---|---|---|
| arms | 23 | Commons: Julian Herzog CC BY 4.0, Diego Delso CC BY-SA 3.0, JMoga11 CC BY-SA 4.0, Alexeenko CC0. Flickr: rogersmj BY-NC, thoth188 BY-NC-SA, David441491 BY-NC-ND, boilermakerWes BY-NC-ND, English106 BY 2.0 | the 10 NC/ND Flickr images |
| potr | 5 + ortho note | Purdue CoE page, Flickr jkozik and BoilerMap (all rights reserved), BSA LifeStructures photo. Aerial crops (Esri, IndianaMap CC0) scratch only | 5 |
| phys | 8 | Julian Herzog CC BY 4.0, Tichnor Brothers public domain, Boston Public Library BY 2.0; Flickr davydeagle, BoilerMap, laurenkdavis (all rights reserved), thoth188 BY-NC-SA | 5 |
| bhee | 2 | Purdue ECE news (photographer not credited) | both |
| msee | 3 + 3 interior | Purdue ECE pages (unknown), Jainrajat11 CC BY-SA 3.0; interior: Purdue ECE 2019 news story (unknown, `reference/alt/msee/interior/sources.txt`) | 2 + the 3 interior photos |
| krannert interior | 6 | OfficeWorks project page https://officeworks.net/projects/purdue-universitys-krannert-school-of-management-drawing-room (author OfficeWorks, licence unknown; `reference/alt/krannert/interior/sources.txt`) | all 6 |
| dsai | 3 | JMoga11 CC BY-SA 4.0, MSKTD & Associates architect photo (all rights reserved) | 1 |
| me | 19 | Commons: Alh225 CC BY-SA 4.0, Diego Delso CC BY-SA 3.0, Chris Light CC BY-SA 3.0, Jasari and Tichnor Brothers public domain, Amerique, Geek404 | 0 |
| frny | 10 | Commons: Okla201919 CC BY-SA 4.0; Flickr all rights reserved (BoilerMap, Schmidt Associates, bellanox, Aim's Knitting) | 9 |
| hamp | 11 | Flickr: artistmac BY-SA 2.0; the rest all rights reserved (BoilerMap, bellanox, JFeister, janedsh) | 10 |
| wang | 10 (4 exterior + 6 interior) | CSO Architects project photos and Purdue News Service photos (credit unknown) | 10 |
| arms statue | 2 | Flickr David441491 BY-NC-ND 2.0 (see `academic-eng/arms-statue.md`) | both |
| armory | 6 (+1 excluded: 06 is UW-Madison's Red Gym) | vaxomatic CC BY 2.0, artistmac CC BY-SA 2.0; Purdue newsroom/collections, courthouselover and BoilerMap all rights reserved (list in `reference/hifi/armory/SOURCES.md`) | 4 |
| hagle | 9 | Browning Day project photos, Purdue Bands, Google Street View stills 2026, Purdue tour (list in `reference/alt/hagle/sources.txt`) | 9 |
| bechtel | 6 | Purdue tour photo, Google Street View stills 2026 (`reference/alt/bechtel/sources.txt`) | 6 |
| dp | 10 | Commons Jischke photo; Flickr David441491 BY-NC-ND 2.0, rexp2 all rights reserved, c.harnish, dcheath8, vaxomatic (licence unknown); list in `reference/alt/dp/sources.txt` | 9 |

### airport (from `docs/alt/airport.md`)

| Asset | Source | Author | Licence |
|---|---|---|---|
| Aeroways, buildings, fences | OpenStreetMap via the OSM API | OSM contributors | ODbL |
| Ortho imagery (measurement, field mask) | IGIO / IndianaMap 2023 statewide orthoimagery | State of Indiana | public domain / CC0 |
| `det-concrete.jpg` | https://ambientcg.com/view?id=Concrete042A | ambientCG (Lennart Demes) | CC0 |
| `det-asphalt.jpg` | https://ambientcg.com/view?id=Asphalt026C | ambientCG (Lennart Demes) | CC0 |
| `airport-common/brick-c.jpg`, `brick-n.jpg` | https://ambientcg.com/view?id=Bricks085 (recoloured/resized) | ambientCG | CC0 |
| `airport-common/corr-n.jpg` | https://ambientcg.com/view?id=CorrugatedSteel005 (normal map, resized) | ambientCG | CC0 |
| Canvas textures (signs, glass, glass block, ribbed metal, plaques) | generated in code | own work | own work |
| Terminal reference photos (`reference/alt/airport-terminal/`, 19 files) | purdue.edu airport/newsroom pages; listed per file in `sources.txt` | Purdue University (incl. Kelsey Lefever) | unknown (needs-clearance) |
| Terminal reference photos (Flickr) | flickr.com/photos/144923468@N08, flickr.com/photos/nina_pix; listed in `sources.txt` | Danielator36, Nina Haghighi | All Rights Reserved (needs-clearance) |
| Tower reference photos (`reference/alt/airport-tower/`, 9 files) | purdue.edu airport pages + Flickr; listed in `sources.txt` | Purdue University; Danielator36 | unknown / All Rights Reserved (needs-clearance) |
| Niswonger, SimCenter, hangar reference photos (`reference/alt/airport-*/`) | listed per file in each `sources.txt` | Purdue University and others | mostly needs-clearance |
| Powerplant Lab reference photos for the H6 propulsion lab (`reference/hifi-v2/interiors/airport-h6/photos/`: `powerplant-lab-featured.jpg`, `powerplant-lab-1/2/3.jpg`) | https://polytechnic.purdue.edu/facilities/powerplant-lab (image URLs per file in `sources.txt`) | Purdue Polytechnic Institute | unknown (needs-clearance) |
| `airport-aircraft/archer-purdue*.glb`, `seminole-purdue.glb` (PA-28 base) | https://gitlab.com/flightgear/fgdata/-/tree/next/AI/Aircraft/pa-28 | David Megginson; AI model by Brett Harrison | GPL-2.0 |
| `airport-aircraft/cirrus-sr20.glb` (Cirrus SR22 AI model) | https://svn.code.sf.net/p/flightgear/fgaddon/trunk/Aircraft/Cirrus-SR22/AI/Aircraft/Cirrus-SR22/Models/ | Emmanuel Baranger, 2013 | GPL-2.0 |
| `airport-aircraft/citation-bravo.glb` | fgdata `AI/Aircraft/Citation-Bravo` | FlightGear contributors | GPL-2.0 |
| `airport-aircraft/crj200-united.glb` | fgdata `AI/Aircraft/CR2` | Ian (Yves) Tolosa, 2019 | GPL-2.0; United Express livery needs-clearance |
| `airport-aircraft/kingair-b200.glb` | fgdata `AI/Aircraft/beech-200` | Brett Harrison | GPL-2.0 |
| `airport-aircraft/oshkosh-arff.glb` (unused) | fgdata `Models/Airport/Vehicle/hoskosh-ti-1500.ac` | FlightGear contributors | GPL-2.0 |
| `airport-aircraft/da42.glb` (unused) | fgdata `AI/Aircraft/Diamond-Da42` | FlightGear contributors | GPL-2.0 |
| Purdue Motion P (aircraft tails, Hangar 4, Earhart sign wall; redrawn in canvas) | https://upload.wikimedia.org/wikipedia/commons/3/35/Purdue_Boilermakers_logo.svg | Purdue University | trademark, needs-clearance |
| Livery lettering | baked with macOS Arial (pixels only, no font shipped) | Apple / Monotype | baked raster; needs-clearance |

### athletics (from `docs/alt/athletics.md`)

All references are photographs used for modelling reference only (not shipped as textures unless noted).

| File | Source | Author | Licence |
|---|---|---|---|
| ross-ade/commons-c034.jpg | https://commons.wikimedia.org/wiki/File:NightBlockP.JPG | Ezipper | Public domain |
| ross-ade/commons-c036.jpg | https://commons.wikimedia.org/wiki/File:Ross-Ade_Stadium.jpg | Lectrician2 | CC BY-SA 4.0 |
| ross-ade/commons-c038.jpg | https://commons.wikimedia.org/wiki/File:RossAde.JPG | Tstuddud at English Wikipedia | Public domain |
| ross-ade/commons-ross-01.jpg | https://commons.wikimedia.org/wiki/File:Ross-Ade_stadium.jpg | Qsthomson | CC BY-SA 3.0 |
| ross-ade/ps-ross-p01…p17.jpg | https://purduesports.com/facilities/ross-ade-stadium | Purdue Athletics | needs-clearance |
| mackey/commons-mackey-01.jpg, 02.jpg | https://commons.wikimedia.org/wiki/File:Mackey_Arena_Purdue_University_2016_01.jpg (and _02) | Julian Herzog | CC BY 4.0 |
| mackey/commons-mackey-04.jpg | https://commons.wikimedia.org/wiki/File:MackeyA.jpg | Family guy85 at English Wikipedia | Public domain |
| mackey/ps-mackey-p00…p24.jpg | https://purduesports.com/facilities/mackey-arena | Purdue Athletics | needs-clearance |
| mackey/ps-holloway-p00.jpg | https://purduesports.com/facilities/holloway-gymnasium | Purdue Athletics | needs-clearance |
| kozuch/ps-mollenkopf-p00.jpg | https://purduesports.com/facilities/mollenkopf-athletic-center | Purdue Athletics | needs-clearance |
| lambert/commons-lambert-01.jpg | https://commons.wikimedia.org/wiki/File:Purdue_fieldhouse_and_gymnasium,_Purdue_University,_West_Lafayette,_Indiana_(77515).jpg | Tichnor Brothers | Public domain |
| lambert/ps-lambert-p00.jpg, p01.jpg | https://purduesports.com/facilities/lambert-fieldhouse | Purdue Athletics | needs-clearance |

Geometry and textures for the modules are generated in code (canvas textures); no external models or texture files are shipped yet.

### context (from `docs/alt/context.md`)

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
| forest_leaves_04 (1K, `ctx/litter-albedo.jpg`) | https://polyhaven.com/a/forest_leaves_04 | Poly Haven | CC0 |
| brown_mud_leaves_01 (1K, `ctx/litter-green.jpg`) | https://polyhaven.com/a/brown_mud_leaves_01 | Poly Haven | CC0 |
| `walk/grassflat-albedo-1k.jpg` (high-passed copy of `walk/grass-albedo-1k.jpg`) | https://ambientcg.com/view?id=Grass004 | ambientCG (Lennart Demes) | CC0 |
| Building footprints and tags, trees, woods, roads, barriers, golf, playgrounds, towers (veg and land bakes) | https://overpass-api.de (OpenStreetMap) | OSM contributors | ODbL |
| Dauch Alumni Center photo (reference, `reference/alt/chauncey/`) | https://www.flickr.com/photos/79578372@N00/3180770877 | thoth188 | CC BY-NC-SA 2.0 |
| Rise on Chauncey photos (reference) | brinkmannconstructors.com, mkskstudios.com (see `reference/alt/chauncey/sources.txt`) | Brinkmann Constructors / SkyView Aerial Imaging, MKSK | needs-clearance |
| Verve photo (reference) | https://www.wdgarch.com/storage/upload/projects/cover/11215-13_LoRes.JPG | WDG Architecture | needs-clearance |

### dorms-north (from `docs/alt/dorms-north.md`)

New shipped file: `public/campus/hifi/dn-signage/atlas.webp`, the storefront sign atlas (2048×1024), made by `tools/alt-dorms-north-signs.py`. Every logo in it is a trademark, so the whole atlas is **needs-clearance** whatever the file licence says. The source PNGs are in `data/raw/alt-dorms-north/sign/` (gitignored), and the same list is in its `meta.json`:

| Cell | Source | File licence |
|---|---|---|
| Starbucks | https://en.wikipedia.org/wiki/File:Starbucks_Corporation_Logo_2011.svg | fair use (en.wikipedia), needs-clearance |
| Chipotle | https://en.wikipedia.org/wiki/File:Chipotle_Mexican_Grill_logo.svg | fair use, needs-clearance |
| Panda Express | https://en.wikipedia.org/wiki/File:Panda_Express_logo.svg | fair use, needs-clearance |
| Einstein Bros. Bagels | https://en.wikipedia.org/wiki/File:Einstein_Bros._Bagels_(logo).svg | fair use, needs-clearance |
| Noodles & Company | https://en.wikipedia.org/wiki/File:Noodles_%26_Company_logo.png | fair use, needs-clearance |
| Potbelly | https://en.wikipedia.org/wiki/File:Potbelly_Sandwich_Shop_logo.svg | fair use, needs-clearance |
| Wendy's | https://en.wikipedia.org/wiki/File:Wendy%27s_full_logo_2012.svg | fair use, needs-clearance |
| Jimmy John's | https://en.wikipedia.org/wiki/File:Jimmy_John%27s_(logo).svg | public domain (en.wikipedia), trademark needs-clearance |
| Panera Bread | https://commons.wikimedia.org/wiki/File:Panera_Bread_wordmark.svg | public domain (Commons), trademark needs-clearance |
| Raising Cane's | https://commons.wikimedia.org/wiki/File:Raising_Cane%27s_Chicken_Fingers_logo.svg | public domain (Commons), trademark needs-clearance |
| ampm | https://commons.wikimedia.org/wiki/File:Ampm_storechain_logo.svg | public domain (Commons, Benstown), trademark needs-clearance |
| Target | https://commons.wikimedia.org/wiki/File:Target_logo.svg | public domain (Commons), trademark needs-clearance |
| McDonald's | https://commons.wikimedia.org/wiki/File:McDonald%27s_Golden_Arches.svg | public domain (Commons), trademark needs-clearance |
| Chase | https://commons.wikimedia.org/wiki/File:Chase_logo_2007.svg | public domain (Commons, vector by Closeapple), trademark needs-clearance |
| Speedway | https://commons.wikimedia.org/wiki/File:Speedway_LLC_logo.svg | public domain (Commons), trademark needs-clearance |

Local shop names (Harry's Chocolate Shop, Von's, Mad Mushroom Pizza, Greyhouse Coffee, Fiesta Mexican Grill, Maru Sushi, Triple XXX, Boiler Upcycle, Williamsburg on the Wabash, Leasing) are drawn as text in macOS system fonts from `/System/Library/Fonts/Supplemental/`: Arial Bold, Arial Black, Arial Narrow Bold, Georgia Bold, Futura, Gill Sans, Rockwell and DIN Condensed Bold. The fonts are not shipped, only the rasterised words. The names are trademarks of the shops, so these are needs-clearance too.

The Muinzer Building and the Speedway canopy were traced from Esri World Imagery aerials. They are reference only, not shipped, needs-clearance. The aerial crops are in `.scratch` and are not committed.

Meredith South lounges (`meredith-south-interior.js`): four new shipped textures, all 512×512 in `public/campus/hifi/dn-interiors/`:

| File | Use | Source | Author | Licence |
|---|---|---|---|---|
| `ms-quartz.jpg` | kitchen island and counter tops, study cabinet top | https://ambientcg.com/view?id=Marble012 | ambientCG (Lennart Demes) | CC0 |
| `ms-greywood.jpg` | island, counter and study cabinets (oak, greyscaled) | https://polyhaven.com/a/oak_veneer_01 | Poly Haven | CC0 |
| `ms-maple.jpg` | kitchen cafe and bar tables, drum tables (the same oak, lightened) | https://polyhaven.com/a/oak_veneer_01 | Poly Haven | CC0 |
| `ms-carpet.jpg` | study grey plank carpet (greyscaled, levelled, times a plank pattern drawn with ImageMagick) | https://ambientcg.com/view?id=Carpet012 | ambientCG | CC0 |

The reference photos `ms-13-ground-floor-kitchen-view-north-msktd.jpg`, `ms-14-ground-floor-lounge-ur.jpg` and `ms-15-glassbay-lounge-interior-ur.jpg` are reference only, needs-clearance, and already listed in `reference/alt/meredith-south/sources.txt`. Every other Meredith South interior surface is drawn on a canvas in code.

All other textures are already in the repo and recorded in `docs/assets.md`:
- `hifi/g5-farwest/bricks085`, `concrete034`: ambientCG, CC0.
- `hifi/cary-quad/roof.jpg` and `roof_n.jpg`: Poly Haven `roof_slates_02`, Rob Tuytel, CC0.
- `walk/pavers`, `concrete`, `asphalt` and `grass` albedos: see `docs/assets.md`.
- Mulch and far-LOD facade textures are drawn on a canvas in code.
- PMU interior (`union-interior.js`): every texture (ashlar, quarry tile, coffers, beams, carpet, terrazzo, Atlas floor tile, flags, stained glass, vendor signs, menu screens and backsplashes, notice boards) is drawn on a canvas in code. No new files.
- Cary Quad interior (`cary-interior.js`): the four textures (stained brown concrete, ring carpet, red glass mosaic, and an atlas holding the TV picture, vending fronts, table print, KNIGHT SPOT sign and poster) are drawn on a canvas in code. No new files.
- Wiley Dining interior (`wiley-interior.js`): the four textures (terrazzo, wave carpet, wood slats, and an atlas holding the station signs, paintings, menu screens, swipe screen, cooler, lattice wallpaper, grill backsplash, the court's name and the pizza oven face) are drawn on a canvas in code. The brick reuses the exterior's `bricks085` (ambientCG, CC0). No new files.
- `reference/alt/wiley/interior/wiley-servery-open-flame-scholer-0510-03.jpg`, `wiley-dining-hall-counter-scholer-0510-17.jpg`, `wiley-booth-alcove-scholer-0510-18.jpg` and `wiley-servery-hall-terrazzo-scholer-0510-21.jpg` (http://www.scholer.com/portfolio/education/colleges_universities/pu_wl/wiley_dining.html): Scholer Corporation project photos, reference only, needs-clearance. Details in `reference/alt/wiley/interior/sources.txt`.
- `reference/alt/cary-quad/interior/cary-lounge-award-2005.jpg` (https://www.purdue.edu/uns/images/%2B2005/carylounge-award.jpg) and `cary-knightspot-grill-2007.jpg` (https://www.purdue.edu/uns/images/%2B2007/cary-newgrill.jpg): Purdue News Service photos, reference only, needs-clearance. Details in `reference/alt/cary-quad/interior/sources.txt`.

Reference photographs are used for comparison only and are not shipped. The source URL, author and licence of each are listed per building in:
- Wiley Hall lobby interior (`wiley-lobby.js`): the four textures (fleck carpet, teak veneer, plaid, and an atlas with the paintings, posters, P shields, desk sign, piano keys, mailboxes, cork board and name board) are drawn on a canvas in code. No new files.
- `reference/alt/wiley/lobby/wiley-lobby-grilled-cheese-exponent.jpg`, `wiley-lobby-waffle-band-exponent-2026.jpg`, `wiley-lobby-waffle-group-exponent-2026.jpg` and `wiley-halloween-1-exponent-2013.jpg` (purdueexponent.org multimedia pages): Purdue Exponent staff photos, reference only, needs-clearance. URLs in `reference/alt/wiley/sources.txt`.
- `reference/alt/owen/sources.txt`: Purdue Housing, Purdue Exponent, Esri aerial. All needs-clearance.
- `reference/alt/tarkington/sources.txt`: Purdue Housing, Purdue Exponent, Esri aerial. All needs-clearance.
- `reference/alt/wiley/sources.txt`:
  - Purdue Housing, Scholer Corporation, Purdue News Service, Purdue Exponent, Flickr (sajidmc) and Esri: needs-clearance.
  - Flickr agius: CC BY 2.0.
- `reference/alt/ford/sources.txt`: Scholer Corporation, Flickr (woody86, studentlifeatpurdue), Purdue Exponent, Esri. All needs-clearance.
- `reference/alt/cary-quad/sources.txt`: Purdue Exponent, Flickr, Purdue Housing, Esri. Needs-clearance unless marked otherwise there.
- `reference/alt/hawkins/sources.txt`: Purdue Housing hero photo (housing.purdue.edu) and Esri World Imagery aerial. Both needs-clearance.
- `reference/alt/union/sources.txt`: Esri aerial (needs-clearance) and the repo's existing Union photos: Herzog CC BY 4.0, Delso CC BY-SA 4.0, Amerique CC BY 3.0, Junkyardsparkle postcards public domain, and the Flickr and Street View frames (needs-clearance).
- `reference/alt/hilltop/sources.txt`: Purdue Housing hero photo and two Esri World Imagery aerials. All needs-clearance.
- The Union textures are unchanged and already recorded in `docs/assets.md`. The new door, limestone-base and lamp details reuse existing materials or flat colours.

### dorms-sw-mall (from `docs/alt/dorms-sw-mall.md`)

- No new textures or models. Every texture is either generated on a canvas in code or is an existing team texture:
  - code-generated: bloom mats, canna blades, the 1946 plaque
  - existing team textures: `hifi/memorial-mall/limestone.jpg`, `slab.jpg`, `gate-1897.jpg`, `walk/leaves-albedo.jpg`,
    `walk/grass-albedo.jpg`
- Reference photos added under `reference/alt/memorial-mall/` (all Wikimedia Commons, details in its `sources.txt`):
  - `commons-John_purdue_grave.jpg`, Nowimnthing, CC BY-SA 3.0
  - `commons-Purdue_MainCampus.jpg`, Yassie, public domain
  - `commons-Purdue_UniversityHall.jpg`, Yassie, public domain
  - `commons-University_Hall_Purdue_University_2016_01/02/03.jpg`, Julian Herzog, CC BY 4.0
  - `commons-2816_px_-_University_Hall_Purdue_University_Fall_2006.jpg`, Abhijitsathe, CC BY 3.0
  - `commons-Purdue_University_Hall_-_panoramio.jpg`, Panoramio upload bot, CC BY 3.0
- BCC: Commons has no photos of the building, so the existing set in `reference/hifi-v2/exteriors/bcc/` was used. Its licences
  are in that folder's style sheet. The Google Street View frame (02) is `needs-clearance`. `reference/alt/bcc/sources.txt` lists
  what was used.

### dorms-sw (from `docs/alt/dorms-sw.md`)

**Textures:** ambientCG, CC0. Files are downscaled into `public/campus/hifi/alt-dorms-sw/`.

| Texture | Source | Used as |
|---|---|---|
| Bricks059 | https://ambientcg.com/view?id=Bricks059 | `brick-red2` |
| Bricks057 | https://ambientcg.com/view?id=Bricks057 | `brick-brown` |
| Bricks101 | https://ambientcg.com/view?id=Bricks101 | `brick-orange` |
| Concrete048 | https://ambientcg.com/view?id=Concrete048 | `limestone` |
| Concrete034 | https://ambientcg.com/view?id=Concrete034 | `precast`, `cream` |
| Concrete015 | https://ambientcg.com/view?id=Concrete015 | `walk` |
| Asphalt025A | https://ambientcg.com/view?id=Asphalt025A | `asphalt` |
| PavingStones123 | https://ambientcg.com/view?id=PavingStones123 | `pavers` |

**Bell Tower:** `public/campus/hifi/belltower/brick-diaper.jpg` and `brick-diaper-n.jpg` are generated by `reference/hifi/belltower/make-brick-diaper.py` (procedural, own work, colours sampled from the Herzog photos). Reference: full-resolution copies of Julian Herzog, *Purdue Bell Tower Purdue University 2016 01/02*, Wikimedia Commons, CC BY 4.0 (https://commons.wikimedia.org/wiki/File:Purdue_Bell_Tower_Purdue_University_2016_01.jpg, https://commons.wikimedia.org/wiki/File:Purdue_Bell_Tower_Purdue_University_2016_02.jpg), measured at full resolution and stored downscaled to 2400 px as `reference/hifi/belltower/commons-herzog-2016-0{1,2}-2400.jpg` and listed in `sources.json`. The other comparison photos are listed in the same `sources.json`, under CC0, PD, CC BY and CC BY-SA licences. `plaque.jpg` and `plaque-n.jpg` are generated by `reference/hifi/belltower/make-plaque.py` (procedural, own work). Its text and layout are transcribed from *Purdue BellTowerTimeCapsule.jpg*, Wikimedia Commons, public domain (https://commons.wikimedia.org/wiki/File:Purdue_BellTowerTimeCapsule.jpg), stored as `reference/hifi/belltower/commons-timecapsule-pd.jpg`. The granite plinth maps are canvas textures generated in `belltower.js`. `pavers-brick.jpg` and `pavers-brick-n.jpg` are generated by `reference/hifi/belltower/make-pavers.py` (procedural, own work, colours from the time-capsule photo).

**Procedural textures (no attribution needed):** glass atlas, dining and lobby interiors, ceiling, seams, mulch, sand, lattice, diaper brick and concrete pavers.

**Reference photos:** `reference/alt/<building>/sources.txt` gives file, page URL, image URL, author and licence for each photo. They come from Purdue Housing, the Purdue Newsroom, the Purdue Exponent and Flickr.
- Nearly all are all-rights-reserved and marked `needs-clearance`. They are used only as reference and as the left half of the comparison shots.
- One exception: McCutcheon 03 is CC BY-NC-ND 2.0.

**Data sources**

| Source | Licence status |
|---|---|
| OpenStreetMap footprints and site features | ODbL |
| USGS 3DEP LiDAR (heights and terrain) | public domain |
| Esri World Imagery ortho (layout reference only, not shipped) | `needs-clearance` |

### dorms-w (from `docs/alt/dorms-w.md`)

No new binary assets. Every texture is generated on canvas in code or is a shared CC0 texture already in the repo.

| asset | used for | source | author | licence |
|---|---|---|---|---|
| `public/campus/hifi/academic-core/univ-slate-col.jpg`, `-nrm.jpg` (shared, academic-core team) | Windsor slate roofs | https://polyhaven.com/a/roof_slates_03 | Poly Haven | CC0 |
| `public/campus/hifi/academic-core/tile-*.jpg` (shared, academic-core team) | Fowler and Hanley clay-tile roofs | https://polyhaven.com/a/clay_roof_tiles_02 | Poly Haven | CC0 |
| kit `pbr('concrete034')` (existing) | Hanley buff precast | ambientCG concrete034 | ambientCG | CC0 |
| `public/campus/hifi/academic-core/univ-slate-col.jpg`, `-nrm.jpg` (shared) | First Street Towers slate-look roofs (tinted lighter) | https://polyhaven.com/a/roof_slates_03 | Poly Haven | CC0 |
| kit `pbr('concrete034')` (existing) | First Street Towers limestone bays and trim | ambientCG concrete034 | ambientCG | CC0 |
| brick, limestone, membrane, sign, glass and window textures | all modules | generated in code (`canvasTex`) | dorms-w | n/a |

The Ag Mall reference photos (`reference/alt/agmall/sources.txt`, all `needs-clearance`) are reference only and appear only in the comparison shots.

Reference photographs, which are not shipped in the build, are listed with URL, author and licence in each `reference/alt/<building>/sources.txt` (fowler and hanley: mostly `needs-clearance`, the Hanley commons photo is CC0; fst: 29 files, only `commons-meredith-s-view-fste-east.jpg` by Shocksingularity is CC0, the rest are `needs-clearance`). Files marked `needs-clearance` there are reference only and appear in the build only as side-by-side comparison shots in `docs/alt/shots/dorms-w/`.

### fields-corec (from `docs/alt/fields-corec.md`)

| asset | used for | source | author | licence |
|---|---|---|---|---|
| OpenStreetMap footprints, pitches, tracks, fences, trees | all modules (`hotspots/data/corec-west.json`, `data/raw/alt-fields-corec/osm-north.json`) | https://www.openstreetmap.org (Overpass) | OSM contributors | ODbL 1.0 |
| ESRI World Imagery | reference only (measuring), not shipped | https://services.arcgisonline.com/arcgis/rest/services/World_Imagery/MapServer | Esri, Maxar and others | reference only, needs-clearance |
| PavingStones136 | CoRec plazas (`public/campus/hifi/cordova/plaza-*.jpg`) | https://ambientcg.com/view?id=PavingStones136 | ambientCG (Lennart Demes) | CC0 |
| Concrete044A | CoRec walks (`public/campus/hifi/cordova/walk-*.jpg`) | https://ambientcg.com/view?id=Concrete044A | ambientCG (Lennart Demes) | CC0 |
| bricks085, concrete034 | brick and concrete (shared `pbr()` textures already in the repo) | see `docs/assets.md` | | as recorded there |
| ribbed metal panels | TREC and Hull cladding (`lib/alt-fields-corec-metal.js`) | generated in code | | n/a |
| Hull Field graphics (numbers, P, B1G, AAMB emblem) | `hull-band` | drawn in code from the drone photo | | n/a. The marks belong to Purdue and the Big Ten, so needs-clearance |
| CoRec photos (93) | reference | Flickr, per photo in `reference/alt/cordova/sources.txt` and `data/raw/alt-fields-corec/web/flickr-corec/sources.txt` (e.g. https://www.flickr.com/photos/127125088@N05/15589975381/ aia.columbus, https://www.flickr.com/photos/40960234@N02/8683960758/ Purdue Admissions, PurdueRecWell) | various | all rights reserved, needs-clearance |
| Aquatic Center photos (16) | reference | Flickr, per photo in `reference/alt/aquatic/sources.txt` | various | all rights reserved, needs-clearance |
| TREC photos (19, interior) | reference | Flickr, per photo in `reference/alt/trec/sources.txt` | various | all rights reserved, needs-clearance |
| Hull drone and band building photos | reference | https://www.purdue.edu/bands/facilities/ (https://www.purdue.edu/bands/wp-content/uploads/2023/07/Band-Camp-Hull-scaled.jpg, https://www.purdue.edu/bands/wp-content/uploads/2023/09/DSC_0055-scaled-e1709239222287.jpg) | Purdue Bands & Orchestras | needs-clearance |
| Schwartz Tennis Center photo 02 | reference | https://purduesports.com/facilities/schwartz-tennis-center (image https://storage.googleapis.com/purduesports-com-prod/2025/07/03/ZUcg3RNiNpb7NCo7EntHcCnpTGCElMF3BQImH8OO.jpg) | Purdue Athletics | all rights reserved, needs-clearance |
| Schwartz Tennis Center 2005 rendering | reference | https://www.purdue.edu/uns/x/2007a/070510BurkeTennis.html | Purdue University News Service | needs-clearance |
| Schwartz windscreen P logos, BOILERMAKERS, PURDUE TENNIS letters, US flag | `schwartz-tennis` | drawn in code (canvas) | | n/a. Purdue marks, so needs-clearance |
| Rankin photos | reference | Flickr `Rankin Track Purdue` (Purdue University account), per photo in `reference/alt/rankin/sources.txt` | Purdue University | all rights reserved, needs-clearance |

### ui (from `docs/alt/ui.md`)

No external assets used so far.

### world (from `docs/alt/world.md`)

| Asset | Source | Author | Licence |
|---|---|---|---|
| OSM extract (roads, buildings, landuse, water, trees) | https://overpass-api.de (OpenStreetMap) | OpenStreetMap contributors | ODbL 1.0 (attribution required) |
| Bare-earth DEM | USGS 3DEP ImageServer, https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer | USGS | Public domain |
| Building heights (point cloud) | USGS 3DEP Indiana Statewide 2017 QL2 LiDAR, EPT https://usgs-lidar-public.s3.amazonaws.com/IN_Statewide_Opt2_B2_2017/ | USGS | Public domain |
| Asphalt031 (1K colour, normal, roughness) | https://ambientcg.com/view?id=Asphalt031 | ambientCG (Lennart Demes) | CC0 |
| qwantani_night_puresky (2K HDRI, darkened jpg) | https://polyhaven.com/a/qwantani_night_puresky | Greg Zaal, Jarod Guest (Poly Haven) | CC0 |
| Concrete034 (1K colour, normal, roughness) | https://ambientcg.com/view?id=Concrete034 | ambientCG (Lennart Demes) | CC0 |
| KTX2 copies, `public/ktx2/**` (round 9k, derived) | Encoded from the file at the same path under `public/` | Same as that original's row | Same as that original's row |
| Basis Universal transcoder, `public/basis/` | three r180 `examples/jsm/libs/basis/` (https://github.com/BinomialLLC/basis_universal) | Binomial LLC | Apache 2.0 |
| TREC turf hall interior textures (turf, liner, deck, windows, net, scoreboard and EXIT atlas) | `lib/trec-interior.js` | generated in code (canvas), from the 19 PurdueRecWell photos in `data/raw/alt-fields-corec/web/flickr-purdue-turf-recreation-exercise-center/` (fl-000 to fl-018, https://www.flickr.com/photos/75594234@N08/) | PurdueRecWell (photos) | photos all rights reserved, needs-clearance; textures n/a |
| Bindley textures (silver panels, slate slab, sign lettering) | `hotspots/bindley.js` via `lib/alt-dorms-w-disco.js` | generated in code (canvas), from the photos in `reference/alt/bindley/` (sources.txt) | team world (photos: Purdue Libraries Archives, c.harnish, rexp2) | photos needs-clearance; textures n/a |
| Bindley measurements: 2023 ortho and LiDAR grid | `data/raw/alt-dorms-w/ortho-bindley.jpg`, `data/raw/alt-dorms-w/lidar-disco.npz` (dorms-w), from IndianaMap 2023 orthophotography and USGS 3DEP | Indiana Geographic Information Office; USGS | ortho CC0 / public domain; LiDAR public domain |

## high-fidelity-alternate reference photos

Working copies in `reference/alt/<id>/` (used for measuring and, where noted in the team report, for facade textures). One line per file: file, source URL, author, licence.

### agad (6 files, 6 needs-clearance)

```text
arch96.jpg | https://collections.lib.purdue.edu/campus/buildings/96 | Purdue University (campus buildings database) | unknown (needs-clearance) | front (north) today: centre bay, ERECTED A.D. 1908 tablet, steps, cornice
pb120.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/120 | Purdue University Libraries Archives and Special Collections | unknown (needs-clearance) | straight front elevation c.1913
pb80.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/80 | Purdue University Libraries Archives and Special Collections | unknown (needs-clearance) | north-west view 1910s, west face
pb129.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/129 | Purdue University Libraries Archives and Special Collections | unknown (needs-clearance) | north-west view with ivy, 1920s-30s
pb79.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/79 | Purdue University Libraries Archives and Special Collections | unknown (needs-clearance) | north-west view c.1910
fl-53919953823.jpg | https://www.flickr.com/photos/22742744@N05/53919953823/ | jaci starkey (flickr) | all rights reserved (needs-clearance) | north-west view today: west pavilion, salmon standing-seam roof, front walk
```

### agmall (5 files, 5 needs-clearance)

```text
transformation-corner.jpg | https://www.flickr.com/photos/97578613@N08/39174232524 | David441491 (Flickr) | CC BY-NC-ND 2.0 (needs-clearance) | Transformation (Faustino Aizkorbe, 2002) at Marsteller St / Agricultural Mall Dr, raised block planter, lamps, crosswalk (2017)
transformation-planter.jpg | https://www.flickr.com/photos/97578613@N08/25018016497 | David441491 (Flickr) | CC BY-NC-ND 2.0 (needs-clearance) | sculpture from the SE: split-face block planter wall, grey river stone strip, Purdue post-top lantern, prairie grasses, Horticulture tile roof behind
transformation-5.jpg | https://www.flickr.com/photos/97578613@N08/39857201232 | David441491 (Flickr) | CC BY-NC-ND 2.0 (needs-clearance) | sculpture, another side
transformation-3.jpg | https://www.flickr.com/photos/97578613@N08/28109262709 | David441491 (Flickr) | CC BY-NC-ND 2.0 (needs-clearance) | sculpture, another side
transformation-2005.jpg | https://www.flickr.com/photos/47797187@N00/9683304 | acaides (Flickr) | all rights reserved (needs-clearance) | sculpture top silhouette (2005)
```

### airport-aircraft (23 files, 20 needs-clearance)

```text
# filename | source page URL | direct image URL | author | licence
archer-tx-side-view.jpg | https://www.purdue.edu/airport/flight/2023_kal_8051/ | https://www.purdue.edu/airport/wp-content/uploads/2024/03/2023_KAL_8051.jpg | Purdue University (Kelsey Lefever) | unknown (needs-clearance)
archer-tx-front-three-quarter.jpg | https://www.purdue.edu/airport/home/hero-2023_kal_8052_v1/ | https://www.purdue.edu/airport/wp-content/uploads/2024/02/Hero-2023_KAL_8052_v1.jpg | Purdue University (Kelsey Lefever) | unknown (needs-clearance)
archer-tx-fuselage-lettering.jpg | https://www.purdue.edu/airport/meet-the-pilot-from-our-boilermakers-in-flight-video/historyofflight-brittanygallarneau-16x9-hero/ | https://www.purdue.edu/airport/wp-content/uploads/2024/02/HistoryOfFlight-BrittanyGallarneau-16x9-Hero.jpg | Purdue University | unknown (needs-clearance)
archer-tx-livery-closeup.jpg | https://www.purdue.edu/airport/education/purdueaviation_z8c5995-copy/ | https://www.purdue.edu/airport/wp-content/uploads/2024/02/PurdueAviation_Z8C5995-copy.jpg | Purdue University | unknown (needs-clearance)
archer-tx-tail-motion-p.jpg | https://www.purdue.edu/airport/flight/hero_rjw2545/ | https://www.purdue.edu/airport/wp-content/uploads/2024/02/Hero_RJW2545.jpg | Purdue University (Purdue University photographer RJW) | unknown (needs-clearance)
archer-tx-sunset.jpg | https://www.purdue.edu/airport/flight/01-2024_rr17810/ | https://www.purdue.edu/airport/wp-content/uploads/2024/03/01-2024_RR17810.jpg | Purdue University (Purdue University photographer RR) | unknown (needs-clearance)
archer-tx-n541pu.jpg | https://www.purdue.edu/airport/parking/hero-2024_rr17852/ | https://www.purdue.edu/airport/wp-content/uploads/2024/02/Hero-2024_RR17852.jpg | Purdue University (Purdue University photographer RR) | unknown (needs-clearance)
archer-tx-n850pu-2021.jpg | https://www.flickr.com/photos/linyc/51580376065 | https://live.staticflickr.com/65535/51580376065_c5770ef338_b.jpg | Lin.y.c (Flickr) "N850PU Piper PA-28-181 Archer TX" | All Rights Reserved (needs-clearance)
archer-tx-nose-number.jpg | https://www.purdue.edu/newsroom/2024/Q4/purdue-aviation-experts-create-safety-guard-for-piper-archer-aircraft-in-the-purdue-fleet | https://www.purdue.edu/newsroom/wp-content/uploads/2024/11/magneto-davisziulkowski.jpg | Purdue University (John O'Malley) | unknown (needs-clearance)
seminole-n571pu.jpg | https://www.flickr.com/photos/ataindy/15263221635 | https://live.staticflickr.com/3841/15263221635_80505bc2cf_b.jpg | JFeister (Flickr) "Piper Seminole - Purdue University Airport" | All Rights Reserved (needs-clearance)
seminoles-n551pu-n543pu.jpg | https://www.flickr.com/photos/ataindy/4183026281 | https://live.staticflickr.com/2531/4183026281_49d81b2295_b.jpg | JFeister (Flickr) "N551PU & N543PU - Purdue University Airport" | All Rights Reserved (needs-clearance)
sr20-n592pu.jpg | https://www.flickr.com/photos/linyc/44115561974 | https://live.staticflickr.com/1910/44115561974_2c9300cd17_b.jpg | Lin.y.c (Flickr) "N592PU CIRRUS SR20" | All Rights Reserved (needs-clearance)
sr20-n583pu-side.jpg | https://www.flickr.com/photos/ataindy/6256155094 | https://live.staticflickr.com/6215/6256155094_0945556f30_b.jpg | JFeister (Flickr) "Cirrus SR20 N583PU - Purdue University Airport" | All Rights Reserved (needs-clearance)
sr20-n594pu.jpg | https://www.flickr.com/photos/28042007@N07/6753363155 | https://live.staticflickr.com/7025/6753363155_16c55a5189_b.jpg | Flightline Aviation Media (Flickr) "Purdue University Cirrus SR-20 N594PU" | All Rights Reserved (needs-clearance)
sr20-n581pu-flight.jpg | https://www.flickr.com/photos/ataindy/8142315496 | https://live.staticflickr.com/8330/8142315496_79dc6f2d8a_b.jpg | JFeister (Flickr) "Purdue University SR20 N581PU" | All Rights Reserved (needs-clearance)
sr20-lineup.jpg | https://www.flickr.com/photos/ataindy/6239701680 | https://live.staticflickr.com/6041/6239701680_1f384a0a96_b.jpg | JFeister (Flickr) "Purdue University Student Airplanes" | All Rights Reserved (needs-clearance)
sr20-old-livery-2011.jpg | https://commons.wikimedia.org/wiki/File:PU_SR20.jpg | https://upload.wikimedia.org/wikipedia/commons/7/72/PU_SR20.jpg | FlugKerl2 | CC BY-SA 3.0
cirrus-ramp-2014.jpg | https://commons.wikimedia.org/wiki/File:Purdue_Cirrus_Ramp.JPG | https://upload.wikimedia.org/wikipedia/commons/0/0a/Purdue_Cirrus_Ramp.JPG | SkyHigh757 | CC BY-SA 4.0
sr22-n522pu.jpg | https://www.flickr.com/photos/ataindy/26670271051 | https://live.staticflickr.com/1658/26670271051_b7ed088b38_b.jpg | JFeister (Flickr) "Cirrus SR22 N522PU - Purdue University Airport" | All Rights Reserved (needs-clearance)
phenom100-n100pu.jpg | https://www.flickr.com/photos/73886013@N06/16458961747 | https://live.staticflickr.com/8569/16458961747_f918441d50_b.jpg | GeorgeM757 (Flickr) "N100PU Embraer EMB-500 Phenom 100 at KCLE" | All Rights Reserved (needs-clearance)
southern-caravan-n958sp-purdue-livery.jpg | https://www.purdue.edu/airport/southern-purdueplanelo/ | https://www.purdue.edu/airport/wp-content/uploads/2024/05/southern-purdueplaneLO.jpg | Purdue University | unknown (needs-clearance)
crj200-united-express-at-klaf.jpg | https://www.purdue.edu/airport/home/2025_kal_8763/ | https://www.purdue.edu/airport/wp-content/uploads/2025/08/2025_KAL_8763-scaled.jpg | Purdue University (Kelsey Lefever) | unknown (needs-clearance)
```

### airport-field (18 files, 13 needs-clearance)

```text
# filename | source page URL | direct image URL | author | licence
faa-airport-diagram-klaf.jpg | https://aeronav.faa.gov/d-tpp/2612/00220AD.PDF | https://aeronav.faa.gov/d-tpp/2612/00220AD.PDF | FAA Aeronautical Information Services (d-TPP cycle 2612, AL-220) | public domain (US Government work)
airport-site-map-2026-south-up.jpg | https://www.purdue.edu/airport/parking/purdueuniversityairport-map-06222026-2/ | https://www.purdue.edu/airport/wp-content/uploads/2026/06/PurdueUniversityAirport-Map-06222026-2.png | Purdue University | unknown (needs-clearance)
aerial-terminal-area-and-rwy23.jpg | https://www.purdue.edu/airport/home/purdue-airportlo/ | https://www.purdue.edu/airport/wp-content/uploads/2024/02/purdue-airportLO.jpg | Purdue University | unknown (needs-clearance)
aerial-airport-overview.jpg | https://www.purdue.edu/airport/parking/_rjw0917/ | https://www.purdue.edu/airport/wp-content/uploads/2024/02/RJW0917.jpg | Purdue University (Purdue University photographer RJW) | unknown (needs-clearance)
aerial-hangar-rows.jpg | https://www.purdue.edu/airport/home/home-parkingtransportation/ | https://www.purdue.edu/airport/wp-content/uploads/2024/02/Home-ParkingTransportation.jpg | Purdue University | unknown (needs-clearance)
apron-fleet-lineup.jpg | https://www.purdue.edu/airport/home/parkingtransportation-2023_kal_8211/ | https://www.purdue.edu/airport/wp-content/uploads/2024/02/ParkingTransportation-2023_KAL_8211.jpg | Purdue University (Kelsey Lefever) | unknown (needs-clearance)
apron-taxi-line-archers.jpg | https://www.purdue.edu/airport/incentive/2023_kal_8163/ | https://www.purdue.edu/airport/wp-content/uploads/2024/02/2023_KAL_8163.jpg | Purdue University (Kelsey Lefever) | unknown (needs-clearance)
runway-final-approach.jpg | https://www.purdue.edu/airport/flight/flightinformation-costsavings/ | https://www.purdue.edu/airport/wp-content/uploads/2024/03/FlightInformation-CostSavings.jpg | Purdue University | unknown (needs-clearance)
apron-arff-exercise-crj.jpg | https://www.purdue.edu/airport/emergency-exercise-prepares-responders-for-flight-related-incidents-at-purdue-university-airport/exercise-overview-best-1536x1024/ | https://www.purdue.edu/airport/wp-content/uploads/2025/08/Exercise-Overview-Best-1536x1024-1.jpg | Purdue University | unknown (needs-clearance)
apron-water-salute-arff-trucks.jpg | https://www.purdue.edu/newsroom/2025/Q3/history-takes-flight-as-new-amelia-earhart-terminal-opens-at-purdue-university-airport-and-united-express-flights-by-skywest-begins-operation | https://www.purdue.edu/newsroom/wp-content/uploads/2025/08/2508-airport-planetaxi.jpg | Purdue University | unknown (needs-clearance)
runway-fence-rwsl-sensor.jpg | https://www.purdue.edu/newsroom/2024/Q4/purdue-safe-rwsl-surveillance-system-built-to-prevent-airport-runway-incursions | https://www.purdue.edu/newsroom/wp-content/uploads/2024/12/DyMott-runway.jpg | Purdue University | unknown (needs-clearance)
air-to-ground-downwind-2007.jpg | https://commons.wikimedia.org/wiki/File:KLAF.jpg | https://upload.wikimedia.org/wikipedia/commons/c/cc/KLAF.jpg | N419BH | CC BY-SA 3.0
air-to-ground-downwind-2026.jpg | https://commons.wikimedia.org/wiki/File:KLAF_2026.png | https://upload.wikimedia.org/wikipedia/commons/3/37/KLAF_2026.png | Budruffles | CC0
apron-aviation-day-2017.jpg | https://commons.wikimedia.org/wiki/File:Purdue_Aviation_Day_2017.jpg | https://upload.wikimedia.org/wikipedia/commons/a/a2/Purdue_Aviation_Day_2017.jpg | Matthew Groh | CC BY-SA 4.0
apron-busy-ramp-2018.jpg | https://www.flickr.com/photos/151832947@N03/40013503511 | https://live.staticflickr.com/4618/40013503511_37d6f39b0c_b.jpg | parker.lilly747 (Flickr) "Busy Ramp at Purdue University Airport" | All Rights Reserved (needs-clearance)
beacon-lattice-tower.jpg | https://www.flickr.com/photos/f4ephantom/118625796 | https://live.staticflickr.com/46/118625796_a7f9ee6b15_b.jpg | f4ephantom (Flickr) "Beacon" | All Rights Reserved (needs-clearance)
beacon-at-night.jpg | https://www.flickr.com/photos/elationaviation/4328816203 | https://live.staticflickr.com/2742/4328816203_a3fdcdc321_b.jpg | Sarah Hanlon (Flickr) "Purdue University Airport Beacon" | All Rights Reserved (needs-clearance)
```

### airport-hangars (14 files, 13 needs-clearance)

```text
# filename | source page URL | direct image URL | author | licence
p-hangar-side-elevation-with-tower.jpg | https://www.purdue.edu/airport/incentive/incentiveprogram-background-2/ | https://www.purdue.edu/airport/wp-content/uploads/2024/03/IncentiveProgram-Background.jpg | Purdue University | unknown (needs-clearance)
hangars-at-dusk.jpg | https://www.purdue.edu/airport/flight/04_cfj2882/ | https://www.purdue.edu/airport/wp-content/uploads/2024/03/04_CFJ2882.jpg | Purdue University (Purdue University photographer CFJ) | unknown (needs-clearance)
hangar-interior-maintenance.jpg | https://www.purdue.edu/airport/education/hero-2023_kal_8704/ | https://www.purdue.edu/airport/wp-content/uploads/2024/02/Hero-2023_KAL_8704.jpg | Purdue University (Kelsey Lefever) | unknown (needs-clearance)
hangar-interior-lab.jpg | https://www.purdue.edu/airport/innovation/_cfj6485/ | https://www.purdue.edu/airport/wp-content/uploads/2024/11/CFJ6485.jpg | Purdue University (Purdue University photographer CFJ) | unknown (needs-clearance)
hangar-interior-students.jpg | https://www.purdue.edu/airport/home/education-2023_kal_8775/ | https://www.purdue.edu/airport/wp-content/uploads/2024/02/Education-2023_KAL_8775.jpg | Purdue University (Kelsey Lefever) | unknown (needs-clearance)
hangar-interior-twin.jpg | https://www.purdue.edu/airport/innovation/about/screenshot-2025-01-13-083911/ | https://www.purdue.edu/airport/wp-content/uploads/2025/01/Screenshot-2025-01-13-083911-e1736792567178.png | Purdue University | unknown (needs-clearance)
hangar-interior-turbofan-lab.jpg | https://www.purdue.edu/airport/innovation/about/screenshot-2025-01-13-084151/ | https://www.purdue.edu/airport/wp-content/uploads/2025/01/Screenshot-2025-01-13-084151.png | Purdue University | unknown (needs-clearance)
engine-test-cell.jpg | https://polytechnic.purdue.edu/facilities/holleman-niswonger-simulator-center | https://polytechnic.purdue.edu/sites/default/files/lab-photos/engine-test-cell.jpg | Purdue Polytechnic Institute | unknown (needs-clearance)
historic-aerial-hangar-roof-lettering.jpg | https://www.purdue.edu/airport/about/ourhistory-scan032/ | https://www.purdue.edu/airport/wp-content/uploads/2024/02/OurHistory-scan032.jpg | Purdue University | unknown (needs-clearance)
fbo-lafayette-aviation-hangar-2011.jpg | https://www.flickr.com/photos/ataindy/6262550976 | https://live.staticflickr.com/6222/6262550976_632c0969a9_b.jpg | JFeister (Flickr) "Lafayette Aviation - Purdue University Airport" | All Rights Reserved (needs-clearance)
fbo-hangar-with-sr20-2012.jpg | https://www.flickr.com/photos/acw367/8091246532 | https://live.staticflickr.com/8056/8091246532_bd888bfc30_b.jpg | ACW367 (Flickr) "N584PU West Lafayette 6 October 2012" | All Rights Reserved (needs-clearance)
hangar-door-and-jet.jpg | https://www.flickr.com/photos/photoaxis/5250796250 | https://live.staticflickr.com/5250/5250796250_b09dfd5fe6_b.jpg | Lake Effect (Flickr) "Purdue Aviation" | All Rights Reserved (needs-clearance)
hangar-row-and-fleet-2012.jpg | https://www.flickr.com/photos/acw367/8165281887 | https://live.staticflickr.com/7108/8165281887_58ef95d2f8_b.jpg | ACW367 (Flickr) "Purdue University Department of Aviation Technology West Lafayette 6 October 2012" | All Rights Reserved (needs-clearance)
```

### airport-niswonger (13 files, 12 needs-clearance)

```text
# filename | source page URL | direct image URL | author | licence
niswonger-addition-curtain-wall.jpg | https://www.flickr.com/photos/photoaxis/3574460461 | https://live.staticflickr.com/2432/3574460461_5a71810d58_b.jpg | Lake Effect (Flickr) "Purdue Airport" | All Rights Reserved (needs-clearance)
niswonger-sign-on-brick.jpg | https://www.flickr.com/photos/photoaxis/3575272490 | https://live.staticflickr.com/3594/3575272490_23f8ed0deb_b.jpg | Lake Effect (Flickr) "New Addition Niswonger Hall" | All Rights Reserved (needs-clearance)
niswonger-entrance-2016.jpg | https://www.flickr.com/photos/nina_pix/26550436851 | https://live.staticflickr.com/1541/26550436851_dd5e306b03_b.jpg | Nina Haghighi (Flickr) "Entrance to Niswonger Aviation Technology building" | All Rights Reserved (needs-clearance)
niswonger-facade-and-sign-2016.jpg | https://www.flickr.com/photos/nina_pix/26615870275 | https://live.staticflickr.com/1474/26615870275_f585ab525d_b.jpg | Nina Haghighi (Flickr) "Niswonger Aviation Technology building" | All Rights Reserved (needs-clearance)
niswonger-aiaa-historic-plaque.jpg | https://www.flickr.com/photos/photoaxis/3574466359 | https://live.staticflickr.com/3409/3574466359_9315bb68d1_b.jpg | Lake Effect (Flickr) "Plaque on Niswonger Hall of Aviation" | All Rights Reserved (needs-clearance)
niswonger-older-wing-entrance.jpg | https://www.flickr.com/photos/photoaxis/3574470167 | https://live.staticflickr.com/3341/3574470167_944abd555f_b.jpg | Lake Effect (Flickr) "Purdue Aviation Technology" | All Rights Reserved (needs-clearance)
niswonger-atrium.jpg | https://www.flickr.com/photos/elationaviation/4328815553 | https://live.staticflickr.com/2727/4328815553_6ed2e263c7_b.jpg | Sarah Hanlon (Flickr) "Niswonger Atrium" | All Rights Reserved (needs-clearance)
niswonger-atrium-original-hangar-wall-1.jpg | https://www.flickr.com/photos/elationaviation/4328809569 | https://live.staticflickr.com/4049/4328809569_506b796b13_b.jpg | Sarah Hanlon (Flickr) "Purdue University Original Hangar" | All Rights Reserved (needs-clearance)
niswonger-atrium-original-hangar-wall-2.jpg | https://www.flickr.com/photos/elationaviation/4328810337 | https://live.staticflickr.com/2800/4328810337_2d061d6615_b.jpg | Sarah Hanlon (Flickr) "Purdue University Original Hangar 2" | All Rights Reserved (needs-clearance)
niswonger-atrium-original-hangar-wall-3.jpg | https://www.flickr.com/photos/elationaviation/4329546608 | https://live.staticflickr.com/4064/4329546608_6bfa3f66dd_b.jpg | Sarah Hanlon (Flickr) "Purdue University Original Hangar 3" | All Rights Reserved (needs-clearance)
niswonger-atrium-display.jpg | https://www.flickr.com/photos/elationaviation/4329540948 | https://live.staticflickr.com/4066/4329540948_561d25845e_b.jpg | Sarah Hanlon (Flickr) "Purdue University Airport, Niswonger Building" | All Rights Reserved (needs-clearance)
niswonger-atrium-event.jpg | https://www.purdue.edu/airport/home/airport-5glo/ | https://www.purdue.edu/airport/wp-content/uploads/2024/02/airport-5gLO.jpg | Purdue University | unknown (needs-clearance)
```

### airport-simcenter (9 files, 8 needs-clearance)

```text
# filename | source page URL | direct image URL | author | licence
sim-737-ftd-cockpit.jpg | https://polytechnic.purdue.edu/facilities/holleman-niswonger-simulator-center | https://polytechnic.purdue.edu/sites/default/files/lab-photos/simulator-header.jpg | Purdue Polytechnic Institute | unknown (needs-clearance)
sim-hawker-900xp-level-d.jpg | https://polytechnic.purdue.edu/facilities/holleman-niswonger-simulator-center | https://polytechnic.purdue.edu/sites/default/files/lab-photos/hawker-photo.jpg | Purdue Polytechnic Institute | unknown (needs-clearance)
sim-redbird-xwind.jpg | https://polytechnic.purdue.edu/facilities/holleman-niswonger-simulator-center | https://polytechnic.purdue.edu/sites/default/files/lab-photos/sim-lab-2.jpg | Purdue Polytechnic Institute | unknown (needs-clearance)
sim-lab-ga-ftd.jpg | https://polytechnic.purdue.edu/facilities/holleman-niswonger-simulator-center | https://polytechnic.purdue.edu/sites/default/files/lab-photos/sim-lab-3.jpg | Purdue Polytechnic Institute | unknown (needs-clearance)
sim-frasca-ftd.jpg | https://www.purdue.edu/airport/education/schoolofaviationtransportationtech-2023_kal_9368/ | https://www.purdue.edu/airport/wp-content/uploads/2024/02/SchoolofAviationTransportationTech-2023_KAL_9368.jpg | Purdue University (Kelsey Lefever) | unknown (needs-clearance)
sim-jet-cockpit-instructor.jpg | https://www.purdue.edu/airport/about/operator/aircraftoperatorinformation-2023_kal_9253/ | https://www.purdue.edu/airport/wp-content/uploads/2024/02/AircraftOperatorInformation-2023_KAL_9253.jpg | Purdue University (Kelsey Lefever) | unknown (needs-clearance)
sim-airliner-cockpit.jpg | https://www.purdue.edu/airport/education/education-purdueaviation/ | https://www.purdue.edu/airport/wp-content/uploads/2024/02/Education-PurdueAviation.jpg | Purdue University | unknown (needs-clearance)
operations-control-center-hangar5.jpg | https://polytechnic.purdue.edu/facilities/holleman-niswonger-simulator-center | https://polytechnic.purdue.edu/sites/default/files/lab-photos/flight-lab.jpg | Purdue Polytechnic Institute | unknown (needs-clearance)
```

### airport-terminal (20 files, 19 needs-clearance)

```text
# filename | source page URL | direct image URL | author | licence
historic-terminal-airside-south-facade.jpg | https://www.purdue.edu/airport/contact/hero-2024_rr17694/ | https://www.purdue.edu/airport/wp-content/uploads/2024/02/Hero-2024_RR17694.jpg | Purdue University (Purdue University photographer RR) | unknown (needs-clearance)
historic-terminal-airside-sign-band.jpg | https://www.purdue.edu/airport/flight/flightinformation-bookyourflight/ | https://www.purdue.edu/airport/wp-content/uploads/2024/03/FlightInformation-BookYourFlight.jpg | Purdue University | unknown (needs-clearance)
historic-terminal-airside-sign-2016.jpg | https://www.flickr.com/photos/nina_pix/26615869395 | https://live.staticflickr.com/1561/26615869395_a599285f12_b.jpg | Nina Haghighi (Flickr) "Purdue airport sign" | All Rights Reserved (needs-clearance)
historic-terminal-1930s-with-hangar.jpg | https://www.purdue.edu/airport/home/purduehistoryofflight/ | https://www.purdue.edu/airport/wp-content/uploads/2024/02/PurdueHistoryofFlight.jpg | Purdue University | unknown (needs-clearance)
historic-terminal-landside-archive-photo.jpg | https://www.flickr.com/photos/144923468@N08/28137495825 | https://live.staticflickr.com/7459/28137495825_c3413a6d08_b.jpg | Danielator36 (Flickr) "Purdue Airport Terminal" | All Rights Reserved (needs-clearance)
historic-terminal-gate-lounge-interior.jpg | https://www.flickr.com/photos/144923468@N08/28058862441 | https://live.staticflickr.com/7386/28058862441_555588315c_b.jpg | Danielator36 (Flickr) "Purdue University Airport terminal" | All Rights Reserved (needs-clearance)
historic-terminal-airside-windows-interior.jpg | https://www.flickr.com/photos/144923468@N08/27522111333 | https://live.staticflickr.com/7394/27522111333_ec20c38b77_b.jpg | Danielator36 (Flickr) "Windows at the Purdue Airport" | All Rights Reserved (needs-clearance)
historic-terminal-entrance-interior.jpg | https://www.flickr.com/photos/144923468@N08/27856031220 | https://live.staticflickr.com/7440/27856031220_c0a67c7153_b.jpg | Danielator36 (Flickr) "Entrance at the Purdue Airport" | All Rights Reserved (needs-clearance)
historic-terminal-corridor-interior.jpg | https://www.flickr.com/photos/144923468@N08/27522107583 | https://live.staticflickr.com/7427/27522107583_200e35329e_b.jpg | Danielator36 (Flickr) "Purdue Airport Terminal" | All Rights Reserved (needs-clearance)
earhart-terminal-landside-entrance.jpg | https://www.purdue.edu/airport/purdue-travelers-required-to-have-real-id-to-avoid-fees-beginning-feb-1/2025_kal_7211/ | https://www.purdue.edu/airport/wp-content/uploads/2026/01/2025_KAL_7211-scaled.jpg | Purdue University (Kelsey Lefever) | unknown (needs-clearance)
earhart-terminal-landside-sign-wall.jpg | https://www.purdue.edu/airport/home/2025_kal_8610/ | https://www.purdue.edu/airport/wp-content/uploads/2025/08/2025_KAL_8610-scaled.jpg | Purdue University (Kelsey Lefever) | unknown (needs-clearance)
earhart-terminal-landside-curb-bollards.jpg | https://www.purdue.edu/airport/3cb7ef7b-99d5-4ec5-bcc5-571afbdba294/ | https://www.purdue.edu/airport/wp-content/uploads/2025/08/3cb7ef7b-99d5-4ec5-bcc5-571afbdba294-e1754333325573.jpg | Purdue University | unknown (needs-clearance)
earhart-terminal-landside-render.jpg | https://www.purdue.edu/airport/home/bot2401-airportterm-renderlo-2/ | https://www.purdue.edu/airport/wp-content/uploads/2024/05/bot2401-airportterm-renderLO.jpg | Purdue University | unknown (needs-clearance)
earhart-terminal-curb-and-parking.jpg | https://www.purdue.edu/airport/parking/parkinglot/ | https://www.purdue.edu/airport/wp-content/uploads/2026/06/ParkingLot.jpg | Purdue University | unknown (needs-clearance)
earhart-terminal-sign-wall-2026.jpg | https://www.purdue.edu/newsroom/2026/Q4/earhart-expedition-update-crew-departs-from-purdue-university-airport | https://www.purdue.edu/newsroom/wp-content/uploads/2026/10/earhartteamterminal1.jpg | Purdue University | unknown (needs-clearance)
earhart-terminal-ribbon-cutting.jpg | https://www.purdue.edu/airport/history-takes-flight-as-new-amelia-earhart-terminal-opens-at-purdue-university-airport-and-united-express-flights-by-skywest-begins-operation/2508-earhart-ribboncut/ | https://www.purdue.edu/airport/wp-content/uploads/2025/08/2508-earhart-ribboncut.jpg | Purdue University | unknown (needs-clearance)
earhart-terminal-interior-lobby.jpg | https://www.purdue.edu/airport/united-flights-through-purdue-university-airport-carry-17500-passengers-since-august/2025_kal_7392-1536x1024/ | https://www.purdue.edu/airport/wp-content/uploads/2026/03/2025_KAL_7392-1536x1024-1.jpg | Purdue University (Kelsey Lefever) | unknown (needs-clearance)
earhart-terminal-interior-blockp.jpg | https://www.purdue.edu/newsroom/2025/Q3/history-takes-flight-as-new-amelia-earhart-terminal-opens-at-purdue-university-airport-and-united-express-flights-by-skywest-begins-operation | https://www.purdue.edu/newsroom/wp-content/uploads/2025/08/2508-terminal-blockp.jpg | Purdue University (Kelsey Lefever) | unknown (needs-clearance)
earhart-terminal-gate-lounge.jpg | https://www.purdue.edu/airport/15f80b73-f077-42db-be97-b320960f3007/ | https://www.purdue.edu/airport/wp-content/uploads/2025/08/15f80b73-f077-42db-be97-b320960f3007.jpg | Purdue University | unknown (needs-clearance)
```

### airport-tower (10 files, 9 needs-clearance)

```text
# filename | source page URL | direct image URL | author | licence
tower-and-p-hangar-airshow.jpg | https://www.purdue.edu/airport/airportvisitorstenants-2023_rm22554_v2/ | https://www.purdue.edu/airport/wp-content/uploads/2024/02/AirportVisitorsTenants-2023_RM22554_v2.jpg | Purdue University (Purdue University photographer RM) | unknown (needs-clearance)
tower-and-p-hangar-sunset.jpg | https://www.purdue.edu/airport/home/home-hero/ | https://www.purdue.edu/airport/wp-content/uploads/2024/02/Home-Hero.jpg | Purdue University | unknown (needs-clearance)
tower-and-p-hangar-silhouette.jpg | https://www.purdue.edu/airport/innovation/_rr17773-copy/ | https://www.purdue.edu/airport/wp-content/uploads/2024/11/RR17773-copy.jpg | Purdue University (Purdue University photographer RR) | unknown (needs-clearance)
tower-and-p-hangar-wide.jpg | https://www.purdue.edu/airport/incentive/incentiveprogram-background-2/ | https://www.purdue.edu/airport/wp-content/uploads/2024/03/IncentiveProgram-Background.jpg | Purdue University | unknown (needs-clearance)
tower-dusk-with-archer.jpg | https://www.purdue.edu/airport/about/hero-2024_rr17874-2/ | https://www.purdue.edu/airport/wp-content/uploads/2024/02/Hero-2024_RR17874-1-scaled.jpg | Purdue University (Purdue University photographer RR) | unknown (needs-clearance)
tower-sunset-hangar-truss.jpg | https://www.purdue.edu/airport/home/airport-lo/ | https://www.purdue.edu/airport/wp-content/uploads/2024/02/airport-LO.jpg | Purdue University | unknown (needs-clearance)
tower-and-hangar-2018.jpg | https://www.flickr.com/photos/144923468@N08/42179757640 | https://live.staticflickr.com/1795/42179757640_e3401befbf_b.jpg | Danielator36 (Flickr) "Purdue Airport Control Tower & Hangar" | All Rights Reserved (needs-clearance)
tower-cab-interior.jpg | https://www.purdue.edu/airport/flight/05-cfj6160/ | https://www.purdue.edu/airport/wp-content/uploads/2024/03/05-CFJ6160.jpg | Purdue University (Purdue University photographer CFJ) | unknown (needs-clearance)
tower-cab-interior-2.jpg | https://www.purdue.edu/airport/flight/flightinformation-parkingtransportation/ | https://www.purdue.edu/airport/wp-content/uploads/2024/03/FlightInformation-ParkingTransportation.jpg | Purdue University | unknown (needs-clearance)
```

### alexander-field (18 files, 18 needs-clearance)

```text
01-grandstand-pressbox-from-1b-concourse.jpg | https://cdfl.com/purdue-university-alexander-field (image: https://images.squarespace-cdn.com/content/v1/5e5d7e27c9d384390620df61/135bd0a5-8de2-42fc-bbd8-54b7591b3407/Alexander+Resized+3.jpg?format=1500w) | Jeffrey Jacobs Photography for CDFL Architects | unknown needs-clearance
02-pressbox-canopy-from-3b-concourse.jpg | https://www.stadiumjourney.com/stadiums/alexander-field-s1650 (image: https://static.wixstatic.com/media/669cfa_b6b0975517bd47758c60edb3cb28183f~mv2.jpg/v1/fit/w_1280,h_1280,q_85/669cfa_b6b0975517bd47758c60edb3cb28183f~mv2.jpg) | Marc Viquez, Stadium Journey | unknown needs-clearance
03-pressbox-facade-concourse-plaza.jpg | https://www.stadiumjourney.com/stadiums/alexander-field-s1650 (image: https://static.wixstatic.com/media/669cfa_2af3a2a9943d471ab85bc85792a4a63e~mv2.jpg/v1/fit/w_1280,h_1280,q_85/669cfa_2af3a2a9943d471ab85bc85792a4a63e~mv2.jpg) | Marc Viquez, Stadium Journey | unknown needs-clearance
04-clocktower-rotunda-entrance-dusk.jpg | https://cdfl.com/purdue-university-alexander-field (image: https://images.squarespace-cdn.com/content/v1/5e5d7e27c9d384390620df61/7e022a9e-7fe5-49f1-b8f1-f3fc83b32642/Alexander+Resized+1.jpg?format=1500w) | Jeffrey Jacobs Photography for CDFL Architects | unknown needs-clearance
05-clocktower-rotunda-entrance-day.jpg | https://www.stadiumjourney.com/stadiums/alexander-field-s1650 (image: https://static.wixstatic.com/media/669cfa_191e6ebed03e49c584e0f6104fa36ced~mv2.jpg/v1/fit/w_1280,h_1280,q_85/669cfa_191e6ebed03e49c584e0f6104fa36ced~mv2.jpg) | Marc Viquez, Stadium Journey | unknown needs-clearance
06-field-from-behind-home-plate-seats.jpg | https://cdfl.com/purdue-university-alexander-field (image: https://images.squarespace-cdn.com/content/v1/5e5d7e27c9d384390620df61/48be4de5-6da3-48aa-8cb0-106e36b89834/Alexander+Resized+4.jpg?format=1500w) | Jeffrey Jacobs Photography for CDFL Architects | unknown needs-clearance
07-field-from-3b-upper-seats-scoreboard.jpg | https://www.stadiumjourney.com/stadiums/alexander-field-s1650 (image: https://static.wixstatic.com/media/669cfa_f3cb89ec3e134adba909c483c0c278ed~mv2.jpg/v1/fit/w_1280,h_1280,q_85/669cfa_f3cb89ec3e134adba909c483c0c278ed~mv2.jpg) | Marc Viquez, Stadium Journey | unknown needs-clearance
08-concession-front-under-pressbox.jpg | https://www.stadiumjourney.com/stadiums/alexander-field-s1650 (image: https://static.wixstatic.com/media/669cfa_81324ccff3664649834576658c98f7ab~mv2.jpg/v1/fit/w_1280,h_1280,q_85/669cfa_81324ccff3664649834576658c98f7ab~mv2.jpg) | Marc Viquez, Stadium Journey | unknown needs-clearance
09-seating-wall-graphic-1b-line.jpg | https://www.stadiumjourney.com/stadiums/alexander-field-s1650 (image: https://static.wixstatic.com/media/669cfa_23749f88ce4640d9a39ce07623a4b0ac~mv2.jpg/v1/fit/w_1280,h_1280,q_85/669cfa_23749f88ce4640d9a39ce07623a4b0ac~mv2.jpg) | Marc Viquez, Stadium Journey | unknown needs-clearance
10-dugout-3b-with-lf-wall-340.jpg | https://www.stadiumjourney.com/stadiums/alexander-field-s1650 (image: https://static.wixstatic.com/media/669cfa_31af0cdbe6c54ffd96ebe7b3eb1a5198~mv2.jpg/v1/fit/w_1280,h_1280,q_85/669cfa_31af0cdbe6c54ffd96ebe7b3eb1a5198~mv2.jpg) | Marc Viquez, Stadium Journey | unknown needs-clearance
11-videoboard-lcf-wall-368.jpg | https://www.stadiumjourney.com/stadiums/alexander-field-s1650 (image: https://static.wixstatic.com/media/669cfa_dbd69dead9204eaea228902d6486c39f~mv2.jpg/v1/fit/w_1280,h_1280,q_85/669cfa_dbd69dead9204eaea228902d6486c39f~mv2.jpg) | Marc Viquez, Stadium Journey | unknown needs-clearance
12-grandstand-from-1b-on-field.jpg | https://www.stadiumjourney.com/stadiums/alexander-field-s1650 (image: https://static.wixstatic.com/media/669cfa_efe18e236c8043f89e417e07f6a62e25~mv2.jpg/v1/fit/w_1280,h_1280,q_85/669cfa_efe18e236c8043f89e417e07f6a62e25~mv2.jpg) | Marc Viquez, Stadium Journey | unknown needs-clearance
13-lf-berm-looking-at-grandstand.jpg | https://www.stadiumjourney.com/stadiums/alexander-field-s1650 (image: https://static.wixstatic.com/media/669cfa_e185e402a0f142e2b2451c82a7f0b9e8~mv2.jpg/v1/fit/w_1280,h_1280,q_85/669cfa_e185e402a0f142e2b2451c82a7f0b9e8~mv2.jpg) | Marc Viquez, Stadium Journey | unknown needs-clearance
14-grandstand-and-clubhouse-from-outfield.jpg | https://cdfl.com/purdue-university-alexander-field (image: https://images.squarespace-cdn.com/content/v1/5e5d7e27c9d384390620df61/e572e056-506c-470c-8567-6d3c9cf882fa/Alexander+Resized+9.jpg?format=1500w) | Jeffrey Jacobs Photography for CDFL Architects | unknown needs-clearance
15-aerialish-clocktower-clubhouse-lights-night.jpg | https://cdfl.com/purdue-university-alexander-field (image: https://images.squarespace-cdn.com/content/v1/5e5d7e27c9d384390620df61/b2547660-d06e-462b-abd6-25be4b211cbc/Alexander+Resized+7.jpg?format=1500w) | Jeffrey Jacobs Photography for CDFL Architects | unknown needs-clearance
16-pressbox-suite-interior-view.jpg | https://cdfl.com/purdue-university-alexander-field (image: https://images.squarespace-cdn.com/content/v1/5e5d7e27c9d384390620df61/f2c3d234-9358-4577-90d0-859cb1ab8966/Alexander+Resized+5.jpg?format=1500w) | Jeffrey Jacobs Photography for CDFL Architects | unknown needs-clearance
17-pressbox-interior-view-to-field.jpg | https://cdfl.com/purdue-university-alexander-field (image: https://images.squarespace-cdn.com/content/v1/5e5d7e27c9d384390620df61/ae19047c-a835-49a3-9ec2-ec563cd09e82/Alexander+Resized+8.jpg?format=1500w) | Jeffrey Jacobs Photography for CDFL Architects | unknown needs-clearance
18-indoor-batting-cages-clubhouse.jpg | https://cdfl.com/purdue-university-alexander-field (image: https://images.squarespace-cdn.com/content/v1/5e5d7e27c9d384390620df61/59391566-829c-4f2e-aff5-69859a18a514/Alexander+Resized+10.jpg?format=1500w) | Jeffrey Jacobs Photography for CDFL Architects | unknown needs-clearance
```

### aquatic (4 files, 4 needs-clearance)

```text
fl-000-8682844277.jpg	https://www.flickr.com/photos/94911327@N07/8682844277/	Andrew_Silas_Tracy_Mark	all rights reserved (needs-clearance)
fl-001-23292345350.jpg	https://www.flickr.com/photos/75594234@N08/23292345350/	PurdueRecWell	all rights reserved (needs-clearance)	aquatics-20151203-2.jpg
fl-007-3852517788.jpg	https://www.flickr.com/photos/40960234@N02/3852517788/	Purdue Admissions	all rights reserved (needs-clearance)	Water Polo
fl-039-8738798330.jpg	https://www.flickr.com/photos/75594234@N08/8738798330/	PurdueRecWell	all rights reserved (needs-clearance)	CoRec-Spring 2013 40
```

### arms (23 files, 0 needs-clearance)

```text
commons-Gateway-to-the-Future-Arch-Purdue-University-2016-01.jpg | https://commons.wikimedia.org/wiki/File:Gateway_to_the_Future_Arch_Purdue_University_2016_01.jpg | Julian Herzog (Website) | CC BY 4.0 | 2016-12-19 09:01:14 | 5624x3374
commons-Neil-Armstrong-Hall-Between-the-Purdue-Arch.jpg | https://commons.wikimedia.org/wiki/File:Neil_Armstrong_Hall_Between_the_Purdue_Arch.jpg | JMoga11 | CC BY-SA 4.0 | 11/09/2018 (accordin | 4160x3120
commons-Neil-Armstrong-Hall-of-Engineering-Purdue-University-2016-01.jpg | https://commons.wikimedia.org/wiki/File:Neil_Armstrong_Hall_of_Engineering_Purdue_University_2016_01.jpg | Julian Herzog (Website) | CC BY 4.0 | 2016-08-11 19:48:36 | 5433x6992
commons-Neil-Armstrong-Hall-of-Engineering-Purdue-University-2016-02.jpg | https://commons.wikimedia.org/wiki/File:Neil_Armstrong_Hall_of_Engineering_Purdue_University_2016_02.jpg | Julian Herzog (Website) | CC BY 4.0 | 2016-09-18 10:21:14 | 5207x3476
commons-Neil-Armstrong-Hall-of-Engineering-Purdue-University-2016-03.jpg | https://commons.wikimedia.org/wiki/File:Neil_Armstrong_Hall_of_Engineering_Purdue_University_2016_03.jpg | Julian Herzog (Website) | CC BY 4.0 | 2016-08-11 19:47:24 | 5607x3761
commons-Neil-Armstrong-Hall-of-Engineering-Purdue-University-2016-04.jpg | https://commons.wikimedia.org/wiki/File:Neil_Armstrong_Hall_of_Engineering_Purdue_University_2016_04.jpg | Julian Herzog (Website) | CC BY 4.0 | 2016-08-11 19:51:41 | 3896x3118
commons-Neil-Armstrong-Hall-of-Engineering-Purdue-University-2016-05.jpg | https://commons.wikimedia.org/wiki/File:Neil_Armstrong_Hall_of_Engineering_Purdue_University_2016_05.jpg | Julian Herzog (Website) | CC BY 4.0 | 2016-08-11 20:46:25 | 5981x3993
commons-Neil-Armstrong-Hall-of-Engineering-StadiumAveEntrance.jpg | https://commons.wikimedia.org/wiki/File:Neil_Armstrong_Hall_of_Engineering_StadiumAveEntrance.png | Alexeenko | CC0 | 2018-09-13 | 1786x1426
commons-Purdue-University-West-Lafayette-Indiana-Estados-Unidos-2012-10-15-DD-22.jpg | https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_22.jpg | Diego Delso | CC BY-SA 3.0 | 2012-10-15 18:38:31 | 4594x2980
commons-Purdue-University-West-Lafayette-Indiana-Estados-Unidos-2012-10-15-DD-24.jpg | https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_24.jpg | Diego Delso | CC BY-SA 3.0 | 2012-10-15 18:40:35 | 4894x3504
ov-Armstrong-dadc9b.jpg | https://www.flickr.com/photos/75138551@N00/3276031612 | rogersmj | by-nc 2.0 | Armstrong | 1024x721
ov-Neil-Armstrong-Hall-of-Engineering-Purdue-Universi-c08684.jpg | https://www.flickr.com/photos/79578372@N00/3147539074 | thoth188 | by-nc-sa 2.0 | Neil Armstrong Hall of Engineering, Purdue University | 1024x687
ov-Neil-Armstrong-Hall-of-Engineering-Purdue-Universi-b3be56.jpg | https://www.flickr.com/photos/79578372@N00/3146706855 | thoth188 | by-nc-sa 2.0 | Neil Armstrong Hall of Engineering, Purdue University | 1024x687
ov-Purdue-University-08-04-2013-Neil-Armstrong-Statue-098417.jpg | https://www.flickr.com/photos/97578613@N08/13188964845 | David441491 | by-nc-nd 2.0 | Purdue University 08-04-2013 - Neil Armstrong Statue 1 | 1024x876
ov-Purdue-University-08-04-2013-Neil-Armstrong-Statue-764715.jpg | https://www.flickr.com/photos/97578613@N08/13188976695 | David441491 | by-nc-nd 2.0 | Purdue University 08-04-2013 - Neil Armstrong Statue 2 | 840x1024
ov-Neil-Armstrong-Hall-of-Engineering-Purdue-Universi-1e7690.jpg | https://www.flickr.com/photos/79578372@N00/3147539134 | thoth188 | by-nc-sa 2.0 | Neil Armstrong Hall of Engineering, Purdue University | 1024x687
ov-IMG-0123-2-9793a8.jpg | https://www.flickr.com/photos/47381479@N04/4358011938 | English106 | by 2.0 | IMG_0123.2 | 1024x674
ov-Purdue-University-08-04-2013-Neil-Armstrong-Hall-O-71d5dd.jpg | https://www.flickr.com/photos/97578613@N08/13189263004 | David441491 | by-nc-nd 2.0 | Purdue University 08-04-2013 - Neil Armstrong Hall Of Engineering Sign | 1024x734
ov-IMG-0123-222-0aa7c9.jpg | https://www.flickr.com/photos/47381479@N04/4358012140 | English106 | by 2.0 | IMG_0123.222 | 1024x719
ov-Purdue-University-08-04-2013-Armstrong-Hall-of-Eng-7e04e5.jpg | https://www.flickr.com/photos/97578613@N08/13188960265 | David441491 | by-nc-nd 2.0 | Purdue University 08-04-2013 - Armstrong Hall of Engineering 2 | 809x1024
ov-Neil-Armstrong-Hall-of-Engineering-Purdue-Universi-7029a4.jpg | https://commons.wikimedia.org/w/index.php?curid=151494104 | Julian Herzog (Website) | by 4.0 | Neil Armstrong Hall of Engineering Purdue University 2016 04 | 3896x3118
ov-Neil-Armstrong-Hall-of-Engineering-bbbeb9.jpg | https://www.flickr.com/photos/36607954@N05/3609484780 | boilermakerWes | by-nc-nd 2.0 | Neil Armstrong Hall of Engineering | 768x1024
ov-Purdue-University-08-04-2013-Armstrong-Hall-of-Eng-add7fe.jpg | https://www.flickr.com/photos/97578613@N08/13189247324 | David441491 | by-nc-nd 2.0 | Purdue University 08-04-2013 - Armstrong Hall of Engineering 1 | 1024x676
```

### bailey (1 files, 1 needs-clearance)

```text
bailey-aerial-esri.jpg | Esri World Imagery (https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer, Esri, Maxar, Earthstar Geographics) | needs-clearance | made with reference/alt/tools/aerial.py, reference only
```

### bcc (11 files, 1 needs-clearance)

```text
BCC (Black Cultural Center) references used by alt/dorms-sw (mall-bcc helper), 2 Dec 2026.
A Wikimedia Commons file search for "Purdue Black Cultural Center" returned no photographs of the building, so no new photos were
downloaded. The upgrade was checked against the existing team reference set (sources and licences recorded in its style sheet):
reference/hifi-v2/exteriors/bcc/01-se-rotunda-dusk.jpg           SE rotunda, banners, lantern, NE brick block
reference/hifi-v2/exteriors/bcc/02-south-portal-and-notch.jpg    keyhole portal, medallions, planters + fish, notch, pink sedum bed (Google Street View frame, needs-clearance)
reference/hifi-v2/exteriors/bcc/03-north-rear-from-russell-2026.jpg
reference/hifi-v2/exteriors/bcc/04-se-rotunda-entrance-2026.jpg
reference/hifi-v2/exteriors/bcc/05-south-3rd-st-portal.jpg       cast-stone pilaster strips, sloped water table, white sedum + grasses
reference/hifi-v2/exteriors/bcc/06-sw-west-wing-3rd-st.jpg       diamond-net frieze, west stair shaft
reference/hifi-v2/exteriors/bcc/07-ne-russell-brick-tower-2026.jpg  windowless diaper-brick NE block, Russell boxwoods, lamp, bike racks
reference/hifi-v2/exteriors/bcc/style-sheet.md                   source URLs / authors / licences for the above
```

### bechtel (7 files, 6 needs-clearance)

```text
file | URL / origin | author | licence | shows | bytes
01-sw-main-facade-dusk.jpg | Purdue campus tour / BIDC page (copied from reference/hifi-v2/exteriors/bechtel/) | Purdue University | needs-clearance | hero SW: S curtain wall, glass vestibule + charcoal portal, sunshade louvres, sign band, canted silver cornice | 415870
02-sw-corner-entrance-2026.jpg | Google Street View still, 3rd St & N. Russell St, 2026-04 (via reference/hifi-v2) | Google | needs-clearance | SW corner daylight: silver panels, charcoal pier box, W1 curtain wall | 123377
03-west-russell-st-service-2026.jpg | Google Street View still, N. Russell St, 2026-04 (via reference/hifi-v2) | Google | needs-clearance | west rainscreen with staggered slots, clerestory ribbon, NW brick block | 125017
04-nw-loading-north-rear-2026.jpg | Google Street View still, N. Russell St, 2026-04 (via reference/hifi-v2) | Google | needs-clearance | N/NW brick block, horizontal-rib corrugated screen, duct, enclosure, bike racks | 117915
05-se-3rd-st-east-end.jpg | Google Street View still, 3rd St, 2026 (via reference/hifi-v2) | Google | needs-clearance | SE brick return with tall 9-tier stair window, E slots, hydrant, blue light | 149188
06-south-curtain-wall-detail.jpg | Google Street View still, 3rd St, 2026 (via reference/hifi-v2) | Google | needs-clearance | S storefront bays, sign letters, slatted light shelves at upper transoms | 151974
```

### beering (40 files, 39 needs-clearance)

```text
w01.jpg	https://bcrmco.com/wp-content/uploads/2024/07/DJI_0529-scaled.jpg	https://bcrmco.com/projects/beering-hall-purdue/	unknown (needs-clearance)	2560x1920
w02.jpg	https://bcrmco.com/wp-content/uploads/2024/07/DJI_0527-2-scaled.jpg	https://bcrmco.com/projects/beering-hall-purdue/	unknown (needs-clearance)	2560x1920
w03.jpg	https://bcrmco.com/wp-content/uploads/2024/07/DJI_0543-scaled.jpg	https://bcrmco.com/projects/beering-hall-purdue/	unknown (needs-clearance)	2560x1920
w04.jpg	https://bcrmco.com/wp-content/uploads/2024/08/DJI_0528-1024x768.jpg	https://bcrmco.com/projects/beering-hall-purdue/	unknown (needs-clearance)	1024x768
w05.jpg	https://bcrmco.com/wp-content/uploads/2024/08/DJI_0558-1024x768.jpg	https://bcrmco.com/projects/beering-hall-purdue/	unknown (needs-clearance)	1024x768
w06.jpg	https://images.fineartamerica.com/images/artworkimages/mediumlarge/3/1-beering-hall-purdue-university-marsha-williamson-mohr.jpg	https://pixels.com/featured/1-beering-hall-purdue-university-marsha-williamson-mohr.html	unknown (needs-clearance)	900x593
w07.jpg	https://images.fineartamerica.com/images/artworkimages/mediumlarge/3/2-beering-hall-purdue-university-marsha-williamson-mohr.jpg	https://pixels.com/featured/2-beering-hall-purdue-university-marsha-williamson-mohr.html	unknown (needs-clearance)	900x599
w08.jpg	https://c8.alamy.com/comp/FX3AR5/beering-hall-of-liberal-arts-and-education-and-founders-park-purdue-FX3AR5.jpg	https://www.alamy.com/stock-photo-beering-hall-of-liberal-arts-and-education-and-founders-park-purdue-102107241.html	unknown (needs-clearance)	1300x954
w09.jpg	https://c8.alamy.com/comp/FX2B20/beering-hall-of-liberal-arts-and-education-and-founders-park-purdue-FX2B20.jpg	alamy	unknown (needs-clearance)	1300x954
w10.jpg	https://c8.alamy.com/comp/FX2B2H/beering-hall-of-liberal-arts-and-education-and-founders-parkpurdue-FX2B2H.jpg	alamy	unknown (needs-clearance)	1300x946
w11.jpg	https://c8.alamy.com/comp/FX3AR6/beering-hall-of-liberal-arts-and-education-and-founders-park-purdue-FX3AR6.jpg	alamy	unknown (needs-clearance)	1300x954
w12.jpg	https://c8.alamy.com/comp/HA0189/beering-hall-purdue-university-campus-west-lafayette-indiana-united-HA0189.jpg	alamy	unknown (needs-clearance)	866x1390
w13.jpg	https://c8.alamy.com/comp/HA014J/loeb-fountain-purdue-university-campus-with-beering-hall-left-university-HA014J.jpg	alamy	unknown (needs-clearance)	1300x956
w14.jpg	https://c8.alamy.com/comp/HA0158/loeb-fountain-purdue-university-campus-with-beering-hall-left-university-HA0158.jpg	alamy	unknown (needs-clearance)	1300x956
w15.jpg	https://c8.alamy.com/comp/R9HYAD/beering-hall-with-snow-purdue-university-west-lafayette-indiana-united-states-R9HYAD.jpg	alamy	unknown (needs-clearance)	1300x956
w16.jpg	https://c8.alamy.com/comp/R9HYAK/founders-park-in-spring-beering-hall-in-background-purdue-university-west-lafayette-indiana-united-states-R9HYAK.jpg	alamy	unknown (needs-clearance)	1300x956
w17.jpg	https://l450v.alamy.com/450v/fx2b33/beering-hall-of-liberal-arts-and-education-purdue-university-west-fx2b33.jpg	alamy	unknown (needs-clearance)	450x319
w18.jpg	https://education.purdue.edu/wp-content/uploads/2020/09/Beering-4.jpeg	https://education.purdue.edu/	unknown (needs-clearance)
w19.jpg	https://activerain.com/image_store/uploads/6/6/5/3/9/ar13054681993566.jpg	https://activerain.com/blogsview/2297414/purdue-university---beering-hall	unknown (needs-clearance)	800x600
w20.jpg	https://cla.purdue.edu/images2020/page-banners/beering_fountain.jpg	https://www.cla.purdue.edu/	unknown (needs-clearance)	1080x607
w21.jpg	https://cla.purdue.edu/images2020/audience-banners/beering.jpg	https://www.cla.purdue.edu/	unknown (needs-clearance)	1200x800
w23.jpg	https://cla.purdue.edu/communication/wp-content/uploads/2022/12/beering-hall-lambLO.jpg	cla.purdue.edu	unknown (needs-clearance)	800x533
w24.jpg	https://www.cla.purdue.edu/academic/history/images/general-university-images/beering-hall-full.jpg	https://www.cla.purdue.edu/academic/history/index.html	unknown (needs-clearance)	1200x800
w25.jpg	https://www.cla.purdue.edu/academic/history/images/news-images/beering-square-buffer.jpg	cla	unknown (needs-clearance)	650x360
w26.jpg	https://live.staticflickr.com/1425/1465545063_9c65c8080f.jpg	https://www.flickr.com/photos/gaieios/1465545063/	unknown (needs-clearance)	499x334
w27.jpg	https://live.staticflickr.com/2684/4066780490_42493dc943_z.jpg	https://www.flickr.com/photos/ataindy/4066780490/	unknown (needs-clearance)	640x427
w30.jpg	https://live.staticflickr.com/3696/13190162494_44be6eb691.jpg	flickr	unknown (needs-clearance)	500x296
w31.jpg	https://live.staticflickr.com/65535/52960416347_c73634279e_h.jpg	flickr	unknown (needs-clearance)	1600x1067
w33.jpg	https://www.purdue.edu/newsroom/wp-content/uploads/2025/10/2025_KAL_2530_Beering.jpg	https://www.purdue.edu/newsroom/	unknown (needs-clearance)	876x493
w34.jpg	https://aguyfromindiana.com/wp-content/uploads/2019/09/beering-hall-1.jpg	https://aguyfromindiana.com/2020/05/19/40k-word/	unknown (needs-clearance)	800x600
w35.jpg	https://web.ics.purdue.edu/~msimons/images/campusscenes/Beering0876.jpg	web.ics.purdue.edu	unknown (needs-clearance)	600x391
w36.jpg	https://www.purdue.edu/operations/wp-content/uploads/2024/09/Founders-Park-RJM-0474.jpg	purdue.edu/operations	unknown (needs-clearance)	1200x800
w37.jpg	https://www.purdue.edu/academics/ogsps/wp-content/uploads/2025/07/Founders-Park-DSC3463.jpg	purdue.edu	unknown (needs-clearance)	1920x1278
w39.jpg	https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/2/0c/20cf0ee6-6e9e-5b28-9470-2cfb4498893e/6368594c71734.image.jpg?resize=666%2C500	purdueexponent	unknown (needs-clearance)	666x500
w40.jpg	https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/8/6a/86aa4050-1c2e-11e8-9722-7b33790bc520/5a9612e6d1341.image.jpg?resize=750%2C500	purdueexponent	unknown (needs-clearance)	750x500
w41.jpg	https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/2/25/2258c9c2-b8cb-11eb-b102-aba74fa50136/60a5509fe4e38.image.jpg	purdueexponent	unknown (needs-clearance)	1176x1762
w42.jpg	https://localist-images.azureedge.net/photos/40217728193395/card@2x/46173948443d1a464d09536ff4cdde3b5fdb5a5d.jpg	https://events.purdue.edu/steven_c_beering_hall_of_lib_arts_ed	unknown (needs-clearance)	956x620
# interior (layout inferred from these two plus the 2023-25 renovation scope)
interior/i01-basement-corridor.jpg	https://live.staticflickr.com/4046/4418533980_f9f08cee88_b.jpg	https://www.flickr.com/photos/stevenyphotography/4418533980/ (Steven Yang)	All rights reserved (needs-clearance)	basement corridor: cream painted CMU, teal accent wall, wood doors in red frames, two-tone VCT, 2x2 acoustic ceiling
interior/i02-vision-room.jpg	https://live.staticflickr.com/5092/5584680129_450df5e08e_b.jpg	https://www.flickr.com/photos/25238129@N05/5584680129/ (mat231, "Vision Room, Beering Hall")	All rights reserved (needs-clearance)	top-floor curved window wall, round table, recessed downlights
```

### beering hero interior (7 Dec 2026): `reference/hifi-v2/interiors/beering/` (reference only, not shipped)

```text
file	source URL	author	licence	what
reference/hifi-v2/interiors/beering/photo-vestibule-1.jpg	https://www.youtube.com/watch?v=Yqdr1ntrDfg&t=9s (frame grab)	Matt Jaworowski, "EDPS 105 Halls", YouTube 2014-09-29	unknown (needs-clearance)	PRE-RENOVATION 2014, ground floor: entry vestibule, red brick walls with limestone band, two sets of bronze-framed glass doors, dark walk-off mat
reference/hifi-v2/interiors/beering/photo-vestibule-2.jpg	https://www.youtube.com/watch?v=Yqdr1ntrDfg&t=16s (frame grab)	Matt Jaworowski, "EDPS 105 Halls", YouTube 2014-09-29	unknown (needs-clearance)	PRE-RENOVATION 2014: through inner bronze-framed glass doors into main lobby; cherry wall with seal visible behind
reference/hifi-v2/interiors/beering/photo-lobby-1.jpg	https://www.youtube.com/watch?v=Yqdr1ntrDfg&t=23s (frame grab)	Matt Jaworowski, "EDPS 105 Halls", YouTube 2014-09-29	unknown (needs-clearance)	PRE-RENOVATION 2014, ground-floor main lobby: long cherry wood panel wall with brass reveal lines, "College of Liberal Arts / College of Education" lettering + large Purdue seal; polished cream stone/terrazzo floor with black/grey diamond inlays; dropped soffit with cove lighting
reference/hifi-v2/interiors/beering/photo-lobby-2.jpg	https://www.youtube.com/watch?v=Yqdr1ntrDfg&t=30s (frame grab)	Matt Jaworowski, "EDPS 105 Halls", YouTube 2014-09-29	unknown (needs-clearance)	PRE-RENOVATION 2014 lobby: beige walls over cherry dado, cherry double doors, wall TV, framed notice board, cream floor with dark diamond inlays
reference/hifi-v2/interiors/beering/photo-lobby-3.jpg	https://www.youtube.com/watch?v=Yqdr1ntrDfg&t=46s (frame grab)	Matt Jaworowski, "EDPS 105 Halls", YouTube 2014-09-29	unknown (needs-clearance)	PRE-RENOVATION 2014 elevator lobby: cherry pilasters with inset diamond motif and maple band, stainless elevator doors, 2x2 acoustic tile ceiling with round downlights, white floor with black border band
reference/hifi-v2/interiors/beering/photo-entry2-1.jpg	https://www.youtube.com/watch?v=Yqdr1ntrDfg&t=376s (frame grab)	Matt Jaworowski, "EDPS 105 Halls", YouTube 2014-09-29	unknown (needs-clearance)	PRE-RENOVATION 2014, a ground-floor entrance (which facade unknown): bronze glass doors, wooden slatted bench, cherry-framed glazed office wall, brick, light floor
reference/hifi-v2/interiors/beering/photo-entry2-2.jpg	https://www.youtube.com/watch?v=Yqdr1ntrDfg&t=402s (frame grab)	Matt Jaworowski, "EDPS 105 Halls", YouTube 2014-09-29	unknown (needs-clearance)	PRE-RENOVATION 2014, same entrance from outside: bank of bronze-framed glass doors under black fascia lettered "Steven C. Beering Hall of Liberal Arts and Education" (gold), brick jambs, dark mat inside
reference/hifi-v2/interiors/beering/photo-corridor-1.jpg	https://www.youtube.com/watch?v=d54aev4aqVA&t=116s (frame grab)	The Elevator and Airplane Finder, "MODDED! Dover Traction Elevators | Beering Hall", YouTube 2025-04-17	unknown (needs-clearance)	CURRENT 2025, FIRST floor (jamb "1") elevator lobby: beige walls, cherry pilasters, black building directory between stainless elevators, exit signs, 2x2 ceiling, corridor beyond with cream diamond-inlay floor
reference/hifi-v2/interiors/beering/photo-corridor-floor-1.jpg	https://www.youtube.com/watch?v=d54aev4aqVA&t=108s (frame grab)	The Elevator and Airplane Finder, "MODDED! Dover Traction Elevators | Beering Hall", YouTube 2025-04-17	unknown (needs-clearance)	CURRENT 2025, first floor: floor detail, cream/white polished tile, black border band, maroon + beige inlay square; cherry pilaster edge
reference/hifi-v2/interiors/beering/photo-commons-basement-1.jpg	https://www.youtube.com/watch?v=6RpH58rQ8p4&t=276s (frame grab)	Elevator Dude, YouTube 2024-10-04	unknown (needs-clearance)	CURRENT 2024, BASEMENT (jamb "B"): dark wood-look horizontal wall panels by elevators, open glass doors to renovated commons: white walls, light floor, round tables, black chairs, linear pendant lights
reference/hifi-v2/interiors/beering/photo-classroom-1.jpg	https://www.youtube.com/watch?v=1OmZ-hRLpgY&t=70s (frame grab)	PurdueEdu, "Virtual Tour of Purdue College of Education Hot Spots", YouTube 2020-10-22	unknown (needs-clearance)	PRE-RENOVATION 2020, typical BRNG classroom (floor unknown): cream walls, maroon wainscot, blackboards, lectern, plexiglass shield
reference/hifi-v2/interiors/beering/photo-stair-1.jpg	https://live.staticflickr.com/5558/14754773787_15a3c1490f_b.jpg (page https://www.flickr.com/photos/25238129@N05/14754773787/)	Flickr user 25238129@N05	all rights reserved (needs-clearance)	Stairwell (floor unknown): concrete stairs with black metal railings, maroon accent wall, white walls, acoustic ceiling
reference/hifi-v2/interiors/beering/photo-drum-vision-1.jpg	https://live.staticflickr.com/5092/5584680129_450df5e08e_z.jpg (page https://www.flickr.com/photos/25238129@N05/5584680129/)	Flickr user 25238129@N05, "Vision Room, Beering Hall"	all rights reserved (needs-clearance)	UPPER-floor Vision Room at top of drum (B/W): faceted ring of tall mullioned windows, round table; shows drum window rhythm
```

### bhee (2 files, 2 needs-clearance)

```text
century-bhee.jpg | https://engineering.purdue.edu/ECE/News/2025/a-century-of-circuits-and-community-purdues-electrical-engineering-building-turns-100 | Purdue ECE (photographer not credited) | unknown, needs-clearance
century-ee-web.jpg | https://engineering.purdue.edu/ECE/News/2025/a-century-of-circuits-and-community-purdues-electrical-engineering-building-turns-100 | Purdue ECE / Purdue archives (historic photo) | unknown, needs-clearance
```

### bindley (9 files, 9 needs-clearance)

```text
cb126-0.jpg | https://collections.lib.purdue.edu/campus/buildings/126 | Purdue University Libraries, Archives and Special Collections | unknown (needs-clearance) | Purdue campus-buildings DB, Bindley Bioscience Center image 0
cb126-1.jpg | https://collections.lib.purdue.edu/campus/buildings/126 | Purdue University Libraries, Archives and Special Collections | unknown (needs-clearance) | Purdue campus-buildings DB, Bindley Bioscience Center image 1
cb126-2.jpg | https://collections.lib.purdue.edu/campus/buildings/126 | Purdue University Libraries, Archives and Special Collections | unknown (needs-clearance) | Purdue campus-buildings DB, Bindley Bioscience Center image 2
cb126-3.jpg | https://collections.lib.purdue.edu/campus/buildings/126 | Purdue University Libraries, Archives and Special Collections | unknown (needs-clearance) | Purdue campus-buildings DB, Bindley Bioscience Center image 3
cb126-4.jpg | https://collections.lib.purdue.edu/campus/buildings/126 | Purdue University Libraries, Archives and Special Collections | unknown (needs-clearance) | Purdue campus-buildings DB, Bindley Bioscience Center image 4
fl-7154964198.jpg | https://www.flickr.com/photos/11199582@N03/7154964198 | c.harnish | all rights reserved (needs-clearance) | Bindley Bioscience Center
fl-7332032480.jpg | https://www.flickr.com/photos/11199582@N03/7332032480 | c.harnish | all rights reserved (needs-clearance) | Bindley Bioscience Center
fl-10897488636.jpg | https://www.flickr.com/photos/14643312@N02/10897488636 | rexp2 | all rights reserved (needs-clearance) | Bindley Bioscience Center
fl-8250654943.jpg | https://www.flickr.com/photos/11199582@N03/8250654943 | c.harnish | all rights reserved (needs-clearance) | Spring On The Campus: Bindley and the fountain
```

### biochem (1 files, 1 needs-clearance)

```text
cb70-0.jpg..cb70-4.jpg | Purdue campus buildings database, building 70 page https://collections.lib.purdue.edu/campus/buildings/70 (main image plus linked earchives pbuildings images) | Purdue University Libraries, Archives and Special Collections | unknown (needs-clearance) | cb70-0 east portal today (AGRICULTURAL CHEMISTRY frieze, pilasters, carved panels, lanterns, rails); cb70-1, cb70-3, cb70-4 east facade with cupola (1930s-50s); cb70-2 from the south-east (1938 south range, arched dormers)
```

### birck (16 files, 16 needs-clearance)

```text
cb125-0.jpg | https://collections.lib.purdue.edu/campus/buildings/125 | Purdue University Libraries, Archives and Special Collections | unknown (needs-clearance) | Purdue campus-buildings DB, Birck Nanotechnology Center image 0
cb125-1.jpg | https://collections.lib.purdue.edu/campus/buildings/125 | Purdue University Libraries, Archives and Special Collections | unknown (needs-clearance) | Purdue campus-buildings DB, Birck Nanotechnology Center image 1
cb125-2.jpg | https://collections.lib.purdue.edu/campus/buildings/125 | Purdue University Libraries, Archives and Special Collections | unknown (needs-clearance) | Purdue campus-buildings DB, Birck Nanotechnology Center image 2
cb125-3.jpg | https://collections.lib.purdue.edu/campus/buildings/125 | Purdue University Libraries, Archives and Special Collections | unknown (needs-clearance) | Purdue campus-buildings DB, Birck Nanotechnology Center image 3
cb125-4.jpg | https://collections.lib.purdue.edu/campus/buildings/125 | Purdue University Libraries, Archives and Special Collections | unknown (needs-clearance) | Purdue campus-buildings DB, Birck Nanotechnology Center image 4
cb125-5.jpg | https://collections.lib.purdue.edu/campus/buildings/125 | Purdue University Libraries, Archives and Special Collections | unknown (needs-clearance) | Purdue campus-buildings DB, Birck Nanotechnology Center image 5
cm-BRK-Wiki2.jpg | https://commons.wikimedia.org/wiki/File:BRK_Wiki2.jpg | Wikimedia Commons uploader | licence not confirmed (needs-clearance) | frontal view of the north arc and entrance
fl-10864793293.jpg | https://www.flickr.com/photos/14643312@N02/10864793293 | rexp2 | all rights reserved (needs-clearance) | Birck Nanotechnology Center
fl-11262571094.jpg | https://www.flickr.com/photos/14643312@N02/11262571094 | rexp2 | all rights reserved (needs-clearance) | Back of Birck: south yards, silo, stacks
fl-8198089041.jpg | https://www.flickr.com/photos/14643312@N02/8198089041 | rexp2 | all rights reserved (needs-clearance) | Utilities: service yard, lattice stacks
fl-10864170775.jpg | https://www.flickr.com/photos/14643312@N02/10864170775 | rexp2 | all rights reserved (needs-clearance) | Not so nano: massing detail
fl-6422519369.jpg | https://www.flickr.com/photos/51079677@N00/6422519369 | Eric Seibert | all rights reserved (needs-clearance) | Birck Nanotechnology Center
fl-13321346425.jpg | https://www.flickr.com/photos/57870590@N06/13321346425 | teja2389 | all rights reserved (needs-clearance) | Nano 'snowed'
fl-2531734128.jpg | https://www.flickr.com/photos/12359279@N04/2531734128 | D.K.P. | all rights reserved (needs-clearance) | Birck Nanotechnology Center, West Lafayette IN
fl-3932284723.jpg | https://www.flickr.com/photos/25238129@N05/3932284723 | mat231 | all rights reserved (needs-clearance) | Birck Nanotechnology Center
fl-3943407452.jpg | https://www.flickr.com/photos/25238129@N05/3943407452 | mat231 | all rights reserved (needs-clearance) | Birck Nanotechnology Center
```

### bittinger (16 files, 16 needs-clearance)

```text
01-grandstand-pressbox-from-cf.jpg | https://cdfl.com/purdue-university-bittinger-stadium (image: https://images.squarespace-cdn.com/content/v1/5e5d7e27c9d384390620df61/e48b246f-2fbc-4a8e-922b-ae3447e653b2/Bittinger+Resized+1.jpg?format=1500w) | Jeffrey Jacobs Photography for CDFL Architects | unknown needs-clearance
02-grandstand-pressbox-dusk-from-cf.jpg | https://cdfl.com/purdue-university-bittinger-stadium (image: https://images.squarespace-cdn.com/content/v1/5e5d7e27c9d384390620df61/7101b9de-b239-49ba-be0f-66ac44e5adee/Bittinger+Resized+5.jpg?format=1500w) | Jeffrey Jacobs Photography for CDFL Architects | unknown needs-clearance
03-grandstand-wide-dusk-from-outfield.jpg | https://cdfl.com/purdue-university-bittinger-stadium (image: https://images.squarespace-cdn.com/content/v1/5e5d7e27c9d384390620df61/04207cd6-2f5e-47d3-bf83-6e9e5083b43a/Bittinger+Resized+4.jpg?format=1500w) | Jeffrey Jacobs Photography for CDFL Architects | unknown needs-clearance
04-grandstand-1b-angle-sunset.jpg | https://cdfl.com/purdue-university-bittinger-stadium (image: https://images.squarespace-cdn.com/content/v1/5e5d7e27c9d384390620df61/b3eb2db1-45af-4c47-bfbc-f4ccdabf65b9/Bittinger+Resized+3.jpg?format=1500w) | Jeffrey Jacobs Photography for CDFL Architects | unknown needs-clearance
05-grandstand-from-rf-grass.jpg | https://www.stadiumjourney.com/stadiums/bittinger-stadium-purdue-boilermakers (image: https://static.wixstatic.com/media/ca8cc2_4fe3ff0db59e4049b85f0aa6d0c12e49~mv2.jpg/v1/fit/w_1280,h_1280,q_85/ca8cc2_4fe3ff0db59e4049b85f0aa6d0c12e49~mv2.jpg) | Marc Viquez (or Stadium Journey staff), Stadium Journey | unknown needs-clearance
06-pressbox-canopy-from-3b-concourse.jpg | https://www.stadiumjourney.com/stadiums/bittinger-stadium-purdue-boilermakers (image: https://static.wixstatic.com/media/ca8cc2_0d5b85eb95a645dd8434844735fcfb06~mv2.jpg/v1/fit/w_1280,h_1280,q_85/ca8cc2_0d5b85eb95a645dd8434844735fcfb06~mv2.jpg) | Marc Viquez (or Stadium Journey staff), Stadium Journey | unknown needs-clearance
07-exterior-entrance-facade-towers.jpg | https://www.stadiumjourney.com/stadiums/bittinger-stadium-purdue-boilermakers (image: https://static.wixstatic.com/media/ca8cc2_f377846c44b74c01bb34176ca62f33d8~mv2.jpeg/v1/fit/w_1280,h_1280,q_85/ca8cc2_f377846c44b74c01bb34176ca62f33d8~mv2.jpeg) | Marc Viquez (or Stadium Journey staff), Stadium Journey | unknown needs-clearance
08-field-from-3b-seats-scoreboard-lf.jpg | https://www.stadiumjourney.com/stadiums/bittinger-stadium-purdue-boilermakers (image: https://static.wixstatic.com/media/ca8cc2_90e4480c0c40447aa9664996a3786b01~mv2.jpg/v1/fit/w_1280,h_1280,q_85/ca8cc2_90e4480c0c40447aa9664996a3786b01~mv2.jpg) | Marc Viquez (or Stadium Journey staff), Stadium Journey | unknown needs-clearance
09-infield-from-behind-home-cf-wall-220.jpg | https://www.stadiumjourney.com/stadiums/bittinger-stadium-purdue-boilermakers (image: https://static.wixstatic.com/media/ca8cc2_921cf5de71564ed8b40403f4b1009eaa~mv2.jpg/v1/fit/w_1280,h_1280,q_85/ca8cc2_921cf5de71564ed8b40403f4b1009eaa~mv2.jpg) | Marc Viquez (or Stadium Journey staff), Stadium Journey | unknown needs-clearance
10-scoreboard-closeup-rear-legs.jpg | https://www.stadiumjourney.com/stadiums/bittinger-stadium-purdue-boilermakers (image: https://static.wixstatic.com/media/ca8cc2_8dbd9a68b5d844738fe53f22a00ab3f9~mv2.jpeg/v1/fit/w_1280,h_1280,q_85/ca8cc2_8dbd9a68b5d844738fe53f22a00ab3f9~mv2.jpeg) | Marc Viquez (or Stadium Journey staff), Stadium Journey | unknown needs-clearance
11-scoreboard-lf-wall-210-camera-well.jpg | https://www.stadiumjourney.com/stadiums/bittinger-stadium-purdue-boilermakers (image: https://static.wixstatic.com/media/ca8cc2_a682bd6d520c47bb89598d15260eb938~mv2.jpeg/v1/fit/w_1280,h_1280,q_85/ca8cc2_a682bd6d520c47bb89598d15260eb938~mv2.jpeg) | Marc Viquez (or Stadium Journey staff), Stadium Journey | unknown needs-clearance
12-seats-chairback-bench-1b-side.jpg | https://www.stadiumjourney.com/stadiums/bittinger-stadium-purdue-boilermakers (image: https://static.wixstatic.com/media/ca8cc2_6f185ca0f3c442f1abc7696f210b43ff~mv2.jpg/v1/fit/w_1280,h_1280,q_85/ca8cc2_6f185ca0f3c442f1abc7696f210b43ff~mv2.jpg) | Marc Viquez (or Stadium Journey staff), Stadium Journey | unknown needs-clearance
13-seats-3b-side-pressbox-wall.jpg | https://www.stadiumjourney.com/stadiums/bittinger-stadium-purdue-boilermakers (image: https://static.wixstatic.com/media/ca8cc2_fab810dba0ba472690d6bf0afb57fbc2~mv2.jpg/v1/fit/w_1280,h_1280,q_85/ca8cc2_fab810dba0ba472690d6bf0afb57fbc2~mv2.jpg) | Marc Viquez (or Stadium Journey staff), Stadium Journey | unknown needs-clearance
14-dugout-interior-rail.jpg | https://www.stadiumjourney.com/stadiums/bittinger-stadium-purdue-boilermakers (image: https://static.wixstatic.com/media/ca8cc2_c602a36406f94b158fb46d37eddab43b~mv2.jpg/v1/fit/w_1280,h_1280,q_85/ca8cc2_c602a36406f94b158fb46d37eddab43b~mv2.jpg) | Marc Viquez (or Stadium Journey staff), Stadium Journey | unknown needs-clearance
15-concourse-train-car-scoreboard.jpg | https://www.stadiumjourney.com/stadiums/bittinger-stadium-purdue-boilermakers (image: https://static.wixstatic.com/media/ca8cc2_e4941d52ee114c129c96136544c34d01~mv2.jpg/v1/fit/w_1280,h_1280,q_85/ca8cc2_e4941d52ee114c129c96136544c34d01~mv2.jpg) | Marc Viquez (or Stadium Journey staff), Stadium Journey | unknown needs-clearance
16-indoor-batting-cages.jpg | https://cdfl.com/purdue-university-bittinger-stadium (image: https://images.squarespace-cdn.com/content/v1/5e5d7e27c9d384390620df61/0caa3ed5-2666-45ef-9d33-5bccfb9dc7a6/Bittinger+Resized+6.jpg?format=1500w) | Jeffrey Jacobs Photography for CDFL Architects | unknown needs-clearance
```

### book-store (2 files, 2 needs-clearance)

```text
flickr-admissions-4427165647.jpg	https://www.flickr.com/photos/40960234@N02/4427165647 (image https://live.staticflickr.com/4035/4427165647_6df726bc4e_c.jpg)	Purdue Admissions (Flickr)	unknown, all rights reserved per search (needs-clearance)
aerial-esri.jpg	Esri World Imagery (Esri, Maxar, Earthstar Geographics) via reference/alt/tools/aerial.py	Esri	reference only (needs-clearance)
```

### brown (6 files, 4 needs-clearance)

```text
# Brown Lab reference photos (reduced copies, <=640 px). file | source URL | author | licence | title
brown-entrance-tower-fl64939800.jpg | https://www.flickr.com/photos/46322885@N00/64939800 | BoilerMap | all rights reserved (needs-clearance) | Brown Laboratory of Chemistry
brown-entrance-tower2-fl64939399.jpg | https://www.flickr.com/photos/46322885@N00/64939399 | BoilerMap | all rights reserved (needs-clearance) | Brown Laboratory of Chemistry
brown-wetherill-link-fl64938757.jpg | https://www.flickr.com/photos/46322885@N00/64938757 | BoilerMap | all rights reserved (needs-clearance) | Wetherill-Brown Connection
esri-ortho (not stored): Esri World Imagery tiles via data/raw/alt-academic-core/aerial.py | Esri, Maxar, Earthstar Geographics | reference only (needs-clearance)
OSM way/117146480 footprint (data/campus.json) | https://www.openstreetmap.org/way/117146480 | OpenStreetMap contributors | ODbL
```

### campus (30 files, 0 needs-clearance)

```text
01.jpg	https://commons.wikimedia.org/wiki/File:Ardilla_zorro_oriental_(Sciurus_niger),_Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_18.jpg	Diego Delso	CC BY-SA 3.0	1431x948
02.jpg	https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_01.jpg	Diego Delso	CC BY-SA 3.0	3500x2551
03.jpg	https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_02.jpg	Diego Delso	CC BY-SA 3.0	2719x3716
04.jpg	https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_03.jpg	Diego Delso	CC BY-SA 3.0	3500x2551
05.jpg	https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_04.jpg	Diego Delso	CC BY-SA 3.0	3500x2551
06.jpg	https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_05.jpg	Diego Delso	CC BY-SA 3.0	4504x3357
07.jpg	https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_06.jpg	Diego Delso	CC BY-SA 3.0	5135x3500
08.jpg	https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_07.jpg	Diego Delso	CC BY-SA 3.0	5322x3649
09.jpg	https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_08.jpg	Diego Delso	CC BY-SA 3.0	3198x3549
10.jpg	https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_09.jpg	Diego Delso	CC BY-SA 3.0	4009x3376
11.jpg	https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_11.jpg	Diego Delso	CC BY-SA 3.0	5504x3062
12.jpg	https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_12.jpg	Diego Delso	CC BY-SA 3.0	5536x3682
13.jpg	https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_13.jpg	Diego Delso	CC BY-SA 3.0	5439x3626
14.jpg	https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_15.jpg	Diego Delso	CC BY-SA 3.0	2600x3361
15.jpg	https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_16.jpg	Diego Delso	CC BY-SA 3.0	3062x4349
16.jpg	https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_17.jpg	Diego Delso	CC BY-SA 3.0	3551x3193
17.jpg	https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_19.jpg	Diego Delso	CC BY-SA 3.0	4680x2847
18.jpg	https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_20.jpg	Diego Delso	CC BY-SA 3.0	4726x3014
19.jpg	https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_22.jpg	Diego Delso	CC BY-SA 3.0	4594x2980
20.jpg	https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_23.jpg	Diego Delso	CC BY-SA 3.0	4914x3250
21.jpg	https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_24.jpg	Diego Delso	CC BY-SA 3.0	4894x3504
22.jpg	https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_25.jpg	Diego Delso	CC BY-SA 3.0	2783x4460
23.jpg	https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_26.jpg	Diego Delso	CC BY-SA 3.0	5190x3447
24.jpg	https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_27.jpg	Diego Delso	CC BY-SA 3.0	5116x2779
25.jpg	https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_28.jpg	Diego Delso	CC BY-SA 3.0	5404x3175
26.jpg	https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_29.jpg	Diego Delso	CC BY-SA 3.0	5359x3369
27.jpg	https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_30.jpg	Diego Delso	CC BY-SA 3.0	2720x4187
28.jpg	https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_31.jpg	Diego Delso	CC BY-SA 3.0	5209x2901
29.jpg	https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_33.jpg	Diego Delso	CC BY-SA 3.0	4629x3198
30.jpg	https://commons.wikimedia.org/wiki/File:Hall_of_Music_and_administration_building,_Purdue_University,_West_Lafayette,_Indiana_(77510).jpg	Tichnor Brothers, Publisher	Public domain	3353x2175
```

### cary-quad (34 files, 32 needs-clearance)

```text
cary-cqs-south-gate-tower-from-stadium-ave-housing-01.jpg | https://www.housing.purdue.edu/my-housing/options/residence-halls/cary-quad.html | https://www.housing.purdue.edu/images/_hero/ur-caryquad3.jpg | Purdue University Housing | unknown, needs-clearance
cary-cqs-south-gate-tower-forecourt-housing-02.jpg | https://www.housing.purdue.edu/my-housing/options/residence-halls/index.html | https://www.housing.purdue.edu/images/_hero/caryquad.jpg | Purdue University Housing | unknown, needs-clearance
cary-north-side-cqnw-cqne-cqe-from-rossade-pressbox-flickr.jpg | https://www.flickr.com/photos/caryclub/4532085594 | https://live.staticflickr.com/2729/4532085594_c83963ee84_z.jpg | Cary Club (caryclub) | All rights reserved (Flickr), needs-clearance
cary-north-passage-cqnw-cqne-gables-rossade-flickr.jpg | https://www.flickr.com/photos/english106/4357265015 | https://live.staticflickr.com/4054/4357265015_cbc08c7bcc_b.jpg | English106 | CC BY 2.0
cary-cqe-courtyard-west-face-flickr.jpg | https://www.flickr.com/photos/david44149/9090330918 | https://live.staticflickr.com/2826/9090330918_df01706de2_b.jpg | David441491 | CC BY-NC-ND 2.0, needs-clearance
cary-cqs-gate-tower-north-face-courtyard-winter-flickr.jpg | https://www.flickr.com/photos/english106/4357264779 | https://live.staticflickr.com/4025/4357264779_f6afd613be_b.jpg | English106 | CC BY 2.0
cary-cqs-south-forecourt-tower-and-west-arm-flickr.jpg | https://www.flickr.com/photos/ataindy/8139482275 | https://live.staticflickr.com/8056/8139482275_bc73ed8af8_b.jpg | JFeister (ataindy) | All rights reserved (Flickr), needs-clearance
cary-cqs-gate-tower-south-face-oblique-flickr.jpg | https://www.flickr.com/photos/caffino54/5039394549 | https://live.staticflickr.com/4138/5039394549_2a445c3064_b.jpg | Sinhahaha (caffino54) | All rights reserved (Flickr), needs-clearance
cary-cqs-gate-tower-south-face-closeup-flickr.jpg | https://www.flickr.com/photos/david44149/13189539474 | https://live.staticflickr.com/7031/13189539474_9fe3f0304d_b.jpg | David441491 | CC BY-NC-ND 2.0, needs-clearance
cary-cqs-gate-tower-south-face-flickr-boilermap.jpg | https://www.flickr.com/photos/46322885@N00/63097291 | https://live.staticflickr.com/24/63097291_4f219defb7_b.jpg | BoilerMap | All rights reserved (Flickr), needs-clearance
cary-wing-entrance-door-detail-flickr.jpg | https://www.flickr.com/photos/david44149/13189498934 | https://live.staticflickr.com/7276/13189498934_4d7b742c52_b.jpg | David441491 | CC BY-NC-ND 2.0, needs-clearance
cary-wing-quoins-and-bays-detail-flickr.jpg | https://www.flickr.com/photos/-zcox-/5497664501 | https://live.staticflickr.com/5171/5497664501_d624e69668_b.jpg | Zach Cox (-zcox-) | All rights reserved (Flickr), needs-clearance
cary-main-courtyard-walk-along-wing-flickr.jpg | https://www.flickr.com/photos/sarbruis/1131255959 | https://live.staticflickr.com/1043/1131255959_6a4a51ff51_b.jpg | sarbruis | All rights reserved (Flickr), needs-clearance
cary-south-lawn-snow-panorama-upper-window-flickr.jpg | https://www.flickr.com/photos/ataindy/5435284904 | https://live.staticflickr.com/5059/5435284904_f882a38f17_b.jpg | JFeister (ataindy) | All rights reserved (Flickr), needs-clearance
cary-main-courtyard-historic-ww2-flickr.jpg | https://www.flickr.com/photos/caryclub/4531451549 | https://live.staticflickr.com/2495/4531451549_d91d31f05b_b.jpg | Boscher via Cary Club | All rights reserved (Flickr), needs-clearance
cary-street-sign-cary-quadrangle-flickr.jpg | https://www.flickr.com/photos/axle81401/8917816943 | https://live.staticflickr.com/7312/8917816943_7860929a6a_b.jpg | Alex Luyckx (axle81401) | All rights reserved (Flickr), needs-clearance
cary-cqs-south-lawn-sign-wall-and-tower-flickr-courthouselover-01.jpg | https://www.flickr.com/photos/courthouselover/53919697466 | https://live.staticflickr.com/65535/53919697466_cf1e450572_b.jpg | courthouselover | All rights reserved (Flickr), needs-clearance
cary-cqs-south-forecourt-oblique-flickr-courthouselover-02.jpg | https://www.flickr.com/photos/courthouselover/53920053994 | https://live.staticflickr.com/65535/53920053994_e68ba3c388_b.jpg | courthouselover | All rights reserved (Flickr), needs-clearance
cary-cqs-gate-tower-south-face-wide-flickr-courthouselover-03.jpg | https://www.flickr.com/photos/courthouselover/53920054054 | https://live.staticflickr.com/65535/53920054054_cd64ed30cf_b.jpg | courthouselover | All rights reserved (Flickr), needs-clearance
cary-south-lawn-sign-wall-cary-quadrangle-flickr-studentlife.jpg | https://www.flickr.com/photos/studentlifeatpurdue/54499550775 | https://live.staticflickr.com/65535/54499550775_2d246b1f2f_b.jpg | Purdue University (studentlifeatpurdue), photographer AN | All rights reserved (Flickr), needs-clearance
cary-passage-between-wings-bike-racks-flickr-boilermap.jpg | https://www.flickr.com/photos/46322885@N00/64940719 | https://live.staticflickr.com/27/64940719_d938bf901c_b.jpg | BoilerMap | All rights reserved (Flickr), needs-clearance
cary-cqs-gate-tower-and-west-arm-south-lawn-exponent-2016.jpg | https://www.purdueexponent.org/campus/2-22-16-cary/image_dc2aca44-3375-5cff-83f1-25641281400e.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/d/c2/dc2aca44-3375-5cff-83f1-25641281400e/56ca5a2ccadf0.image.jpg | Purdue Exponent (staff photographer) | unknown, needs-clearance ("2/22/16 Cary")
cary-cqs-gate-tower-and-east-arm-oblique-exponent.jpg | https://www.purdueexponent.org/campus/dormitory-stock-photos-cary-quad-4/image_175a10fc-1830-11ec-8bbd-0bd8483cf4b4.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/1/75/175a10fc-1830-11ec-8bbd-0bd8483cf4b4/61455c3121501.image.jpg | Purdue Exponent (staff photographer) | unknown, needs-clearance ("Dormitory Stock Photos, Cary Quad 4")
cary-cqs-gate-tower-south-face-frontal-exponent-2020.jpg | https://www.purdueexponent.org/campus/9-9-20-cary-quad/image_53eb9ba8-f2ed-11ea-b66f-dba42777d4b5.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/5/3e/53eb9ba8-f2ed-11ea-b66f-dba42777d4b5/5f5959c119382.image.jpg | Purdue Exponent (staff photographer) | unknown, needs-clearance ("9/9/20 Cary Quad")
cary-cqs-south-forecourt-wide-exponent-2020.jpg | https://www.purdueexponent.org/campus/9-9-20-cary-quad/image_4037ec4c-f2ed-11ea-ae91-8bfe8c1245e2.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/4/03/4037ec4c-f2ed-11ea-ae91-8bfe8c1245e2/5f59599fbb140.image.jpg | Purdue Exponent (staff photographer) | unknown, needs-clearance ("9/9/20 Cary Quad")
cary-cqs-sign-wall-and-arm-door-exponent.jpg | https://www.purdueexponent.org/campus-building-stock-photos-cary-quad-front-1/image_6e6ac7ec-ed74-11eb-bee4-d7d6c57b97e5.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/6/e6/6e6ac7ec-ed74-11eb-bee4-d7d6c57b97e5/60fdaa7ce9b20.image.jpg | Purdue Exponent (staff photographer) | unknown, needs-clearance ("Campus Building Stock Photos, Cary Quad Front 1")
cary-cqs-gate-tower-and-sign-wall-portrait-exponent.jpg | https://www.purdueexponent.org/campus-building-stock-photos-cary-quad-front-2/image_7a0c41de-ed74-11eb-8c06-872fa04ee4bb.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/7/a0/7a0c41de-ed74-11eb-8c06-872fa04ee4bb/60fdaa90731b5.image.jpg | Purdue Exponent (staff photographer) | unknown, needs-clearance ("Campus Building Stock Photos, Cary Quad Front 2")
cary-cqs-gate-tower-night-axis-exponent-2024.jpg | https://www.purdueexponent.org/multimedia/purdue-university-west-lafayette-indiana-nighttime/image_cd5e9d60-75d8-11ef-aca3-a708c22db410.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/c/d5/cd5e9d60-75d8-11ef-aca3-a708c22db410/66eafbed177c2.image.jpg | Purdue Exponent (staff photographer) | unknown, needs-clearance ("9/18/24 Cary Quadrangle")
cary-north-gables-rossade-scoreboard-exponent.jpg | https://www.purdueexponent.org/campus-building-stock-photos-ross-ade-from-cary/image_54635206-ed74-11eb-87b0-37d202c456cc.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/5/46/54635206-ed74-11eb-87b0-37d202c456cc/60fdaa5146777.image.jpg | Purdue Exponent (staff photographer) | unknown, needs-clearance ("Campus Building Stock Photos, Ross-Ade from Cary")
cary-north-parking-drive-toward-rossade-exponent.jpg | https://www.purdueexponent.org/cary-quad/image_1d14f8d8-c468-4153-be17-c41442153323.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/1/d1/1d14f8d8-c468-4153-be17-c41442153323/68e2d6e509ceb.image.jpg | Purdue Exponent (staff photographer) | unknown, needs-clearance ("Cary Quad")
cary-courtyard-snow-exponent-2025.jpg | https://www.purdueexponent.org/multimedia/cary-quad-courtyard/image_9f2b4a15-27a1-421d-9087-d5d6b6327b61.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/9/f2/9f2b4a15-27a1-421d-9087-d5d6b6327b61/6930d2988518a.image.jpg | Purdue Exponent (staff photographer) | unknown, needs-clearance ("Cary Quad courtyard")
cary-wing-exterior-snow-exponent-2025.jpg | https://www.purdueexponent.org/multimedia/cary-quad-exterior/image_81b55831-425f-4fed-ab61-6b2f47612fb9.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/8/1b/81b55831-425f-4fed-ab61-6b2f47612fb9/6930cdb158153.image.jpg | Purdue Exponent (staff photographer) | unknown, needs-clearance ("Cary Quad exterior")
cary-quad-aerial-esri.jpg | https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer | https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/19/{y}/{x} (z19 tiles stitched, cropped; bounds N 40.4332146 S 40.4314058 W -86.9193810 E -86.9165486; ~0.227 m/px, north up) | Esri, Maxar, Earthstar Geographics, GIS User Community | Esri World Imagery terms, needs-clearance
cary-quad-aerial-esri-grid.jpg | (derived from cary-quad-aerial-esri.jpg) | same tiles with 10 m world grid overlay drawn using the OLD projection (x=(lon+86.91407)*111320*cos(40.42729deg), z=-(lat-40.42729)*110574); prefer recomputing from the lat/lon bounds | Esri, Maxar, Earthstar Geographics | Esri World Imagery terms, needs-clearance
```

### celery-bog (2 files, 0 needs-clearance)

```text
bog1.jpg  https://commons.wikimedia.org/wiki/File:Celery_Bog.jpg  Qsthomson  CC BY-SA 3.0  (wooded swamp: duckweed, dead snags, fallen logs, tall grass edge)
bog2.jpg  https://commons.wikimedia.org/wiki/File:Celery_bog_in_West_Lafayette,_Indiana.jpg  Graceisabird  CC0  (open water from the south/west shore: woods left, golf course right, tall grass shore)
```

### chauncey (7 files, 4 needs-clearance)

```text
Chauncey-side buildings (team context). Reference only, not shipped. Downscaled to 900 px.
dauch-flickr-thoth188.jpg | https://www.flickr.com/photos/79578372@N00/3180770877 | thoth188 (Flickr) | CC BY-NC-SA 2.0 | Dauch Alumni Center, north face on Wood St
rise-brinkmann.jpg | https://brinkmannconstructors.com/wp-content/uploads/2025/04/Rise-on-Chauncey.jpg | Brinkmann Constructors (photo (c) SkyView Aerial Imaging) | needs-clearance | Rise on Chauncey from above State St
rise-brinkmann1.jpg | https://brinkmannconstructors.com/wp-content/uploads/2025/04/Rise-on-Chauncey1.jpg | Brinkmann Constructors | needs-clearance | Rise on Chauncey
rise-mksk.jpg | https://www.mkskstudios.com (project page Rise on Chauncey, squarespace image RiseonChauncey+01.JPG?format=1500w, WebP converted to JPG) | MKSK | needs-clearance | Rise podium deck, aerial
verve-wdg.jpg | https://www.wdgarch.com/storage/upload/projects/cover/11215-13_LoRes.JPG | WDG Architecture | needs-clearance | Verve West Lafayette, Chauncey/Wood corner
No usable photographs were found for hub West Lafayette or Campus Edge on Pierce.
```

### city-hall (2 files, 1 needs-clearance)

```text
morton-school-commons.jpg | https://commons.wikimedia.org/wiki/File:Morton_School,_West_Lafayette.jpg | Nyttend | public domain | south-west corner of Margerum City Hall (former Morton School)
civic-aerial-esri.jpg | Esri World Imagery (https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer, Esri, Maxar, Earthstar Geographics) | needs-clearance | made with reference/alt/tools/aerial.py, reference only
```

### cordova (4 files, 4 needs-clearance)

```text
fl-000-15589975381.jpg	https://www.flickr.com/photos/127125088@N05/15589975381/	aia.columbus	all rights reserved (needs-clearance)	Purdue University France A. Cordova Recreational Sports Center
fl-001-8683960758.jpg	https://www.flickr.com/photos/40960234@N02/8683960758/	Purdue Admissions	all rights reserved (needs-clearance)	France A Cordova Recreational Sports Center (CoRec)
fl-029-29756365323.jpg	https://www.flickr.com/photos/127125088@N05/29756365323/	aia.columbus	all rights reserved (needs-clearance)	Purdue University France A. Cordova Recreational Sports Center Expansion & Renovation
fl-039-8738798330.jpg	https://www.flickr.com/photos/75594234@N08/8738798330/	PurdueRecWell	all rights reserved (needs-clearance)	CoRec-Spring 2013 40
```

### cov-chas (3 files, 2 needs-clearance)

```text
file	page URL	author	licence	note
01-glass-end-long-face.jpg	https://ennead.com/work/purdue-university-chaney-hale-hall-of-science/ (image https://ennead.com/wp-content/uploads/2021/09/10814-03-1024x683.jpg)	Ennead Architects / Brad Feinknopf	needs-clearance	glazed arm end and long brick face, upturned roof with wood soffit
02-entrance.jpg	https://ennead.com/work/purdue-university-chaney-hale-hall-of-science/	Ennead Architects / Brad Feinknopf	needs-clearance	entrance
```

### cov-crtn (2 files, 1 needs-clearance)

```text
file	page URL	author	licence	note
01-north-entrance-ne.jpg	https://www.bsadesign.com/project/agricultural-and-research-facility/ (image https://www.bsadesign.com/wp-content/uploads/2022/12/03590116_00A_N58_large-scaled.jpg)	BSA LifeStructures	needs-clearance	north entrance frame from the NE at dusk: glass lantern, recessed glass bays, brick bar above
```

### cov-greek (3 files, 2 needs-clearance)

```text
file	page URL	author	licence	note
01-pi-beta-phi-kit.jpg	https://www.flickr.com/photos/57744973@N00/3898299671	Kathy Nobles (Flickr)	needs-clearance (All Rights Reserved)	Pi Beta Phi house, red brick colonial with white columned portico: the frat-kit look (not one of the 12 kit lots)
02-alpha-xi-delta-tudor.jpg	https://www.flickr.com/photos/99491151@N00/53920054044	courthouselover (Flickr)	needs-clearance (All Rights Reserved)	Alpha Xi Delta, Tudor brick with half-timbering: the style the kit does not model
```

### cov-haas (3 files, 1 needs-clearance)

```text
file	page URL	author	licence	note
01-south-entrance-se.jpg	https://www.flickr.com/photos/8405842@N02/8640151405	jkozik (Flickr)	needs-clearance (All Rights Reserved)	south entrance end from the SE, limestone with brick strips, tile hip roof on bracketed eaves
02-memorial-gym.jpg	https://www.flickr.com/photos/97578613@N08/13189493595	David Ellis (Flickr)	CC BY-NC-ND 2.0	long side, arched ground-floor windows
```

### cov-health (6 files, 5 needs-clearance)

```text
file	page URL	author	licence	note
01-heine-se-entrance.jpg	https://www.flickr.com/photos/46322885@N00/64976464	BoilerMap (Flickr)	needs-clearance (All Rights Reserved)	Heine Pharmacy Building, slot windows and the recessed entrance
02-jnsn-pass-through.jpg	https://www.flickr.com/photos/46322885@N00/65321763	BoilerMap (Flickr)	needs-clearance (All Rights Reserved)	Johnson Hall of Nursing, cantilevered concrete storey over the pass-through
03-jnsn-cantilever.jpg	https://www.flickr.com/photos/46322885@N00/64954461	BoilerMap (Flickr)	needs-clearance (All Rights Reserved)	Johnson Hall of Nursing, ribbon windows and fins
04-push-urgent-care.jpg	https://www.flickr.com/photos/46322885@N00/64973279	BoilerMap (Flickr)	needs-clearance (All Rights Reserved)	Student Health Center, stair tower with glass block, urgent-care vestibule
05-push-annex.jpg	https://www.flickr.com/photos/46322885@N00/64973053	BoilerMap (Flickr)	needs-clearance (All Rights Reserved)	Student Health Center, two-storey annex with tall windows
```

### cov-tel (2 files, 1 needs-clearance)

```text
file	page URL	author	licence	note
01-east-face-drum.jpg	https://www.flickr.com/photos/46322885@N00/64978998	BoilerMap (Flickr)	needs-clearance (All Rights Reserved)	from the east: dark brick with diamond pattern, glazed NE drum and storefront entrance
```

### discovery (7 files, 6 needs-clearance)

```text
glass-fountain-night.jpg | https://www.flickr.com/photos/e_morgan/5037453397 | the uncarnivore (Flickr) | all rights reserved (needs-clearance) | titled "Ag Mall Fountain" (2010) but it is the Discovery Park glass and stainless crescent fountain with lit cascade steps (matches the Discovery Park photos below)
glass-fountain-detail.jpg | https://www.flickr.com/photos/144923468@N08/36905066663 | Danielator36 (Flickr) | all rights reserved (needs-clearance) | Discovery Park fountain: water sheet over the etched glass crescent, brushed steel rim
glass-fountain-steel.jpg | https://www.flickr.com/photos/11199582@N03/16414372440 | c.harnish (Flickr) | all rights reserved (needs-clearance) | brushed stainless roller and etched base ring
fl-3411536965.jpg | https://www.flickr.com/photos/27216268@N03/3411536965 | theodorejhuff | all rights reserved (needs-clearance) | New Purdue Fountain (2009): crescent, plinth, cascade steps
fl-3411538687.jpg | https://www.flickr.com/photos/27216268@N03/3411538687 | theodorejhuff | all rights reserved (needs-clearance) | How the water will flow
fl-3412343650.jpg | https://www.flickr.com/photos/27216268@N03/3412343650 | theodorejhuff | all rights reserved (needs-clearance) | fountain glass and steel detail
(see also reference/alt/bindley/fl-8250654943.jpg: fountain with Bindley behind)
```

### downtown (1 files, 1 needs-clearance)

```text
downtown-aerial-esri.jpg | Esri World Imagery (https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer, Esri, Maxar, Earthstar Geographics) | needs-clearance | made with reference/alt/tools/aerial.py, reference only
```

### dp (12 files, 11 needs-clearance)

```text
Martin-C.-Jischke-Hall-of-Biomedical-Engineering.jpg	https://commons.wikimedia.org/wiki/File:Martin_C._Jischke_Hall_of_Biomedical_Engineering.jpg	Naanirok	CC BY-SA 4.0
fl-39154626144.jpg	https://www.flickr.com/photos/97578613@N08/39154626144	David441491	CC BY-NC-ND 2.0 (needs-clearance)	Herrick Laboratories (1930s hall), front
fl-24993635337.jpg	https://www.flickr.com/photos/97578613@N08/24993635337	David441491	CC BY-NC-ND 2.0 (needs-clearance)	Herrick Laboratories front: red shingle roof, dormers, cupola, canopy, letters
fl-38965863855.jpg	https://www.flickr.com/photos/97578613@N08/38965863855	David441491	CC BY-NC-ND 2.0 (needs-clearance)	Herrick flat-roofed brick wing with post canopy
fl-2605980637.jpg	https://www.flickr.com/photos/14643312@N02/2605980637	rexp2	all rights reserved (needs-clearance)	Herrick Laboratories late afternoon
fl-6975285468.jpg	https://www.flickr.com/photos/c_harnish/6975285468	c.harnish	unknown (needs-clearance)	Hockmeyer Hall courtyard entrance
fl-2359650144.jpg	https://www.flickr.com/photos/dcheath8/2359650144	dcheath8	unknown (needs-clearance)	Burton D. Morgan Center
fl-2359646998.jpg	https://www.flickr.com/photos/dcheath8/2359646998	dcheath8	unknown (needs-clearance)	Mann Hall
fl-7121389067.jpg	https://www.flickr.com/photos/c_harnish/7121389067	c.harnish	unknown (needs-clearance)	Mann Hall
fl-6835722779.jpg	https://www.flickr.com/photos/vaxomatic/6835722779	vaxomatic	unknown (needs-clearance)	Morgan Center in the background
fl-19017253059.jpg	https://www.flickr.com/photos/rickm2007/19017253059	RickM2007	all rights reserved (needs-clearance)	Purdue Fire Department
fl-1425689906.jpg	https://www.flickr.com/photos/danonbike/1425689906	danonbike	all rights reserved (needs-clearance)	Purdue Fire Station
```

### dsai (3 files, 1 needs-clearance)

```text
ov-Purdue-s-Schleman-Hall-Green-Roof-North-Section-5254a8.jpg | https://commons.wikimedia.org/w/index.php?curid=82282350 | JMoga11 | by-sa 4.0 | Purdue's Schleman Hall Green Roof North Section | 4160x3120
ov-Purdue-s-Schleman-Hall-Green-Roof-North-Section-2-17437e.jpg | https://commons.wikimedia.org/w/index.php?curid=82282351 | JMoga11 | by-sa 4.0 | Purdue's Schleman Hall Green Roof North Section 2 | 4160x3120
msktd-dsai-exterior-v16.jpg | https://www.msktd.com/portfolio/purdue-university-hall-of-data-science-and-ai/ | MSKTD & Associates (architect photo) | all rights reserved, needs-clearance | DSAI SE entrance after renovation
```

### dudley (1 files, 1 needs-clearance)

```text
dudley-aerial-esri.jpg | Esri World Imagery (https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer, Esri, Maxar, Earthstar Geographics) | needs-clearance | made with reference/alt/tools/aerial.py, reference only
```

### earhart (12 files, 11 needs-clearance)

```text
01-tower-dining-wing.jpg | https://www.flickr.com/photos/studentlifeatpurdue/34625614030/ | https://live.staticflickr.com/4245/34625614030_7ba4e0d080_b.jpg | Flickr studentlifeatpurdue Purdue Student Life | All rights reserved (Flickr) [needs-clearance] | Main tower (8 floors over a limestone base storey) with vertical window strips and mauve spandrel panels, louvre panels in some strips, grey metal penthouse; entrance with flat canopy on square precast piers; 'EARHART DINING COURT' low wing at right with statue; lamp post (1024x683)
02-dining-entrance-wide.jpg | https://www.flickr.com/photos/studentlifeatpurdue/35068704221/ | https://live.staticflickr.com/4240/35068704221_7f4fa75d0c_b.jpg | Flickr studentlifeatpurdue Purdue Student Life | All rights reserved (Flickr) [needs-clearance] | Dining court entrance: flat pinkish-beige canopy fascia with 'EARHART DINING COURT' letters, glass doors, Amelia Earhart statue on round limestone plinth, circular paver plaza, tower behind (1024x680)
03-dining-entrance-statue.jpg | https://www.housing.purdue.edu/my-housing/options/residence-halls/earhart.html | https://www.housing.purdue.edu/images/_hero/earhart-exterior-statue.jpg | Purdue University Residences | unknown [needs-clearance] | Purdue Housing hero: dining court entrance and statue, canopy letters (1600x900)
04-dining-entrance-front-sunset.jpg | https://www.purdueexponent.org/campus/general_news/purdue-amelia-earhart-taraia-postponement-conference/article_7fe6b5b8-9238-470a-b88e-43706f91a34f.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/7/fe/7fe6b5b8-9238-470a-b88e-43706f91a34f/68ffd69b33738.preview.jpg | Alex Osburn / Purdue Exponent | unknown (Purdue Exponent, all rights reserved presumed) [needs-clearance] | Front-on view of dining entrance at golden hour: canopy, second-floor ribbon windows with precast piers, statue on plinth, concrete planters, lamp post (1600x1068)
05-dining-entrance-oblique.jpg | https://www.purdueexponent.org/campus/dining-halls-shift-to-takeout-model-leaving-students-with-questions/article_b9431a9a-c2d1-11ea-bebb-3f76a799f978.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/b/90/b90b71a8-c2d1-11ea-9d1d-8f6dc0526c49/5f08a37ba59af.image.jpg | Purdue Exponent | unknown (Purdue Exponent, all rights reserved presumed) [needs-clearance] | Dining entrance oblique with statue and plinth, concrete planter walls, 2020 sign (1600x1200)
06-dining-entrance-statue-close.jpg | https://www.flickr.com/photos/boilermakerwes/3609478746/ | https://live.staticflickr.com/3337/3609478746_b44ef17acd_b.jpg | Flickr boilermakerWes Wes Jackson | CC BY-NC-ND 2.0 [needs-clearance] | Statue close with dining entrance and canopy letters behind; brick tower edge (768x1024)
07-dining-wing-snow.jpg | https://www.flickr.com/photos/boilermakerwes/3609459032/ | https://live.staticflickr.com/2482/3609459032_5d1491c510_b.jpg | Flickr boilermakerWes Wes Jackson | CC BY-NC-ND 2.0 [needs-clearance] | Dining wing in snow: long two-storey glazed wing with precast piers, canopy, plaza, handrail, lamp (1024x768)
08-statue-tower.jpg | https://www.flickr.com/photos/photoaxis/3532115667/ | https://live.staticflickr.com/2380/3532115667_9c66c8c03e_b.jpg | Flickr Lake Effect Kathy Nobles | All rights reserved (Flickr) [needs-clearance] | Statue with tower spandrel strips and canopy behind (685x1023)
09-statue-tower-snow.jpg | https://www.flickr.com/photos/english106/4357529345/ | https://live.staticflickr.com/2771/4357529345_31daca803a_b.jpg | Flickr English106 English106 | CC BY 2.0 | Statue in snow with tower brick and window strips behind (561x920)
10-statue-detail-2009.jpg | https://www.purdue.edu/uns/x/2009a/090415BlackwelderEarhart.html | https://www.purdue.edu/uns/images/+2009/earhart-statue-detail.jpg | Purdue News Service | unknown [needs-clearance] | 2009 statue unveiling, tower brick and spandrel strip detail (1069x1600)
11-statue-unveiling-2009.jpg | https://www.purdue.edu/uns/x/2009a/090415BlackwelderEarhart.html | https://www.purdue.edu/uns/images/+2009/earhart-statue-unveiling.jpg | Purdue News Service | unknown [needs-clearance] | 2009 unveiling ceremony at the dining entrance; tower facade and canopy (1600x1071)
12-context-dusk-aerial.jpg | https://www.flickr.com/photos/ataindy/4062110968/ | https://live.staticflickr.com/2687/4062110968_640358c17d_b.jpg | Flickr JFeister John Feister | All rights reserved (Flickr) [needs-clearance] | Elevated dusk view (caption: 'From left to right: Earhart Hall, First Street Towers, and Harrison Hall'): Earhart at left, lawn walks and lamps between halls (1024x683)
```

### elliott (20 files, 10 needs-clearance)

```text
drum-sw-front.jpg	https://commons.wikimedia.org/wiki/File:Hall_of_Music,_Purdue.JPG	Amerique (also on Flickr as ejojola/3741398573, CC BY 2.0)	CC BY 3.0	SW drum lobby, oblique from the W across the 3rd St loop drive; lower hipped red-tile wing at left, tall brick auditorium block behind, 2009
drum-sw-front-2.jpg	https://www.flickr.com/photos/tracilawson/46268897/	tracilawson	needs-clearance	SW drum lobby near frontal, looking NE from the drive; central limestone entrance surround, pilaster strips, red-tile ring roof
drum-sw-autumn.jpg	https://www.flickr.com/photos/46322885@N00/65297692/	BoilerMap	needs-clearance	SW drum frontal from the parking lot, autumn; drum, stone base storey, auditorium block above with flat parapet
drum-sw-banners.jpg	https://www.flickr.com/photos/courthouselover/55092301469/	courthouselover	needs-clearance	SW drum with concert banners, from across the 3rd St loop crosswalk; low wings both sides
drum-night-belltower.jpg	https://www.flickr.com/photos/boilermakerwes/3609457566/	boilermakerWes	CC BY-NC-ND 2.0	drum lit at night with curved PURDUE UNIVERSITY HALL OF MUSIC lettering; Bell Tower visible to the right (E)
distant-sw-3rd-st-loop.jpg	https://www.flickr.com/photos/sahans/1116815631/	sahans	CC BY-NC-ND 2.0	distant view from the SW across the 3rd St loop and parking; whole drum plus auditorium block roofline and cornice
se-side-long.jpg	https://www.flickr.com/photos/courthouselover/53920054134/	courthouselover	needs-clearance	SE long side looking N; statue bay at left, limestone base storey, plain brick wall with small vents, modern flat canopy at the NE end (right)
se-statue-bay-oblique.jpg	https://www.flickr.com/photos/46322885@N00/64945444/	BoilerMap	needs-clearance	SE long side from the S end, oblique looking NE; statue bay, stair down to the walk, limestone base, autumn trees
se-statue-bay-elevation.jpg	https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_17.jpg	Diego Delso	CC BY-SA 3.0	SE statue bay, straight elevation; six limestone pilasters, three niches with statues, frieze, base with three doors
se-statue-bay-2.jpg	https://www.flickr.com/photos/david44149/39838705851/	David441491	CC BY-NC-ND 2.0	SE statue bay, near frontal, slightly from below; cornice with square stone medallions above
statue-niches.jpg	https://www.flickr.com/photos/8405842@N02/8640150783/	jkozik	needs-clearance	SE statue bay close-up of the three niches and the base-storey doors
statue-single.jpg	https://www.flickr.com/photos/david44149/38939887435/	David441491	CC BY-NC-ND 2.0	single limestone statue in its brick niche, SE bay (texture/detail reference)
statues-detail.jpg	https://www.flickr.com/photos/walindsey/166501639/	walindsey	needs-clearance	the three statues close-up, SE bay
carving-detail.jpg	https://www.flickr.com/photos/walindsey/166501630/	walindsey	needs-clearance	carved limestone anthemion/scroll panel (ornament detail)
entrance-deco-door.jpg	https://www.flickr.com/photos/boilermakerwes/3608639287/	boilermakerWes	CC BY-NC-ND 2.0	Art Deco limestone doorway with musical-note relief and PURDUE BANDS lettering, steps and side benches; bands admin office door
entrance-deco-door-2.jpg	https://www.flickr.com/photos/tracilawson/46268929/	tracilawson	needs-clearance	same PURDUE BANDS doorway close-up, Hall of Music logo on the glass doors
bands-sign.jpg	https://www.flickr.com/photos/boilermakerwes/3608684285/	boilermakerWes	CC BY-NC-ND 2.0	carved PURDUE BANDS lintel with music-staff relief, detail
postcard-oblique-1930s.jpg	https://commons.wikimedia.org/wiki/File:Hall_of_Music_and_administration_building,_Purdue_University,_West_Lafayette,_Indiana_(77510).jpg	Tichnor Brothers, publisher (Boston Public Library)	Public domain	1930s-40s linen postcard, oblique from the SE; statue side, drum at left, Hovde Hall (administration) at right/NE; shows red hipped roofs (idealised)
skyline-from-hawkins-south.jpg	https://commons.wikimedia.org/wiki/File:Purdue_University_from_Hawkins_Hall.jpg	JMoga11	CC BY-SA 4.0	distant skyline from Hawkins Hall 13th floor looking N; Bell Tower centre; Elliott roofline identification tentative
aerial-esri.jpg	https://services.arcgisonline.com/arcgis/rest/services/World_Imagery/MapServer	Esri World Imagery (Maxar et al.), via reference/alt/tools/aerial.py	needs-clearance	vertical aerial, game x -200..50, z -200..50 at 4 px/m, 50 m grid; north up; imagery offset ~10-15 m from OSM
```

### folk-field (4 files, 4 needs-clearance)

```text
01-grandstand-pressbox-from-field-dusk.jpg | https://cdfl.com/purdue-university-folk-field (image: https://images.squarespace-cdn.com/content/v1/5e5d7e27c9d384390620df61/16bf21d6-c5c1-492c-bb73-b8cc144d2edf/Folk+Resized+3.jpg?format=1500w) | Jeffrey Jacobs Photography for CDFL Architects | unknown needs-clearance
02-team-building-pressbox-from-field-night.jpg | https://cdfl.com/purdue-university-folk-field (image: https://images.squarespace-cdn.com/content/v1/5e5d7e27c9d384390620df61/b0992828-81d8-4545-a7e8-b6d4c017dcf0/Folk+Resized+1.jpg?format=1500w) | Jeffrey Jacobs Photography for CDFL Architects | unknown needs-clearance
03-team-building-exterior-corner-pressbox-roof.jpg | https://cdfl.com/purdue-university-folk-field (image: https://images.squarespace-cdn.com/content/v1/5e5d7e27c9d384390620df61/19a15592-a7b0-47fb-ba76-3abf0e1b9e71/Folk+Resized+4.jpg?format=1500w) | Jeffrey Jacobs Photography for CDFL Architects | unknown needs-clearance
04-team-building-rear-entrance-towers.jpg | https://cdfl.com/purdue-university-folk-field (image: https://images.squarespace-cdn.com/content/v1/5e5d7e27c9d384390620df61/cd82232b-2ad6-4945-9314-9c70a0fbacb8/Folk+Resized+5.jpg?format=1500w) | Jeffrey Jacobs Photography for CDFL Architects | unknown needs-clearance
```

### ford (6 files, 6 needs-clearance)

```text
ford-south-plaza-glass-wall-curved-prow-scholer-01.jpg | http://www.scholer.com/portfolio/education/colleges_universities/pu_wl/ford_dining.html | http://www.scholer.com/images/portfolio/education/colleges_universities/pu_wl/ford_dining/0201-17.jpg | Scholer Corporation (architect) | unknown, needs-clearance
ford-south-face-from-stadium-ave-flickr-woody86.jpg | https://www.flickr.com/photos/woody86/1227486836 | https://live.staticflickr.com/1289/1227486836_778fb1b97a_b.jpg | woody86 | All rights reserved (Flickr), needs-clearance
ford-se-corner-entrance-sign-flickr-studentlife.jpg | https://www.flickr.com/photos/studentlifeatpurdue/35365955156 | https://live.staticflickr.com/4245/35365955156_c8d9d4fb3b_b.jpg | Purdue University (studentlifeatpurdue) | All rights reserved (Flickr), needs-clearance
ford-sign-wall-canopy-with-cary-behind-exponent.jpg | https://www.purdueexponent.org/campus-building-stock-photos-ford-dining-court/image_01f3a092-ed75-11eb-8e45-5734e3917aca.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/0/1f/01f3a092-ed75-11eb-8e45-5734e3917aca/60fdab7475164.image.jpg | Purdue Exponent (staff photographer) | unknown, needs-clearance ("Campus Building Stock Photos, Ford Dining Court")
ford-aerial-esri.jpg | https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer | https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/19/{y}/{x} (z19 tiles stitched, cropped; bounds N 40.4329880 S 40.4314691 W -86.9204432 E -86.9191450; ~0.227 m/px, north up) | Esri, Maxar, Earthstar Geographics, GIS User Community | Esri World Imagery terms, needs-clearance
ford-aerial-esri-grid.jpg | (derived from ford-aerial-esri.jpg) | same tiles with 10 m world grid overlay drawn using the OLD projection (x=(lon+86.91407)*111320*cos(40.42729deg), z=-(lat-40.42729)*110574); prefer recomputing from the lat/lon bounds | Esri, Maxar, Earthstar Geographics | Esri World Imagery terms, needs-clearance
```

### fowler (10 files, 10 needs-clearance)

```text
arch128-fowler-house-entrance.jpg | https://collections.lib.purdue.edu/campus/buildings/128 | Purdue University (Campus Buildings DB) | unknown (needs-clearance) | present-day main entrance of the 1924 block: limestone surround with "FOWLER HOUSE" lintel, steps, rails, sconces; camera looks N (entrance faces State St, assumed)
earch1056-poultry-bldg-1924.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/1056 | Purdue University (archives, "Exterior photograph of Poultry", undated, c.1924) | unknown (needs-clearance; credit "Courtesy Purdue University Libraries, Archives and Special Collections") | 1924 Poultry Building (= today's Fowler House south block) newly built: long front with off-centre entrance + one end face, hip tile roof with 3 dormers, chimney; camera looks roughly N/NE at the SW corner (assumed)
earch1057-poultry-bldg-1924b.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/1057 | Purdue University archives, undated c.1924 | unknown (needs-clearance) | same building from the other corner, frame house to the left; camera looks roughly N/NW (assumed)
earch-psd1743-dedication-1924.jpg | https://earchives.lib.purdue.edu/digital/collection/psd/id/1743 | Purdue University archives, 1924-10-15 | unknown (needs-clearance) | dedication crowd; corner of the Poultry Building (hip tile roof, dormer, chimney, brick, limestone sills) at right; direction unknown
earch1619-roof-dormers-1927.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/1619 | Purdue University archives, 1927-11-06 | unknown (needs-clearance) | from the flat roof of the 1927 addition: hipped skylight, rear wall and tile roof of the 1924 block with two dormers and a chimney
earch1620-roof-skylight-1927.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/1620 | Purdue University archives, 1927-11-06 | unknown (needs-clearance) | 1927 addition flat roof with hipped skylight frame under construction
earch1707-1927-addition-construction.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/1707 | Purdue University archives, 1927-09-04 | unknown (needs-clearance) | end wall of the 1927 addition under construction: brick, pilasters, big multi-pane window over a large door opening
earch1898-1927-addition.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/1898 | Purdue University archives, 1927-09-04 | unknown (needs-clearance) | 1927 addition side wall (2 storeys?, flat roof, big multi-pane windows) meeting the 1924 block at left
earch1899-1927-addition-b.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/1899 | Purdue University archives, 1927-09-04 | unknown (needs-clearance) | 1927 addition, other side, with stair/pier at right
earch1055-fowler-1950s-wing.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/1055 | Purdue University archives, undated (1950s) | unknown (needs-clearance) | catalogued as "Poultry"; modernist brick block with a big gridded glass wall and white panel end, flat roof: most likely the 1954-56 Fowler Memorial House (student union B) addition; direction unknown
```

### frieda-parker (6 files, 6 needs-clearance)

```text
# Frieda Parker Hall (ex Griffin Residence Hall North; OSM way/886353320). Reference only — all needs-clearance.
purdue-wasson-griffin.jpg	https://www.purdue.edu/uns/images/2020/wasson-griffin.jpg	Purdue University (news release 2020 Q3)	needs-clearance
plenary-russell.jpg	https://cms.plenary.com/wp-content/uploads/2022/10/PurdueCampus-1475-HDR-Edit-1600x1073.jpg	Plenary Americas	needs-clearance
mm-breezeway.jpg	https://www.mackeymitchell.com/wordpress/wp-content/uploads/2021/02/18220_00_N41_cropped_2000x2000.jpg	Mackey Mitchell Architects	needs-clearance
purdue-parker-halls.jpg	https://stories.purdue.edu/app/uploads/2021/12/Parker-Halls.jpg	Purdue University (stories.purdue.edu)	needs-clearance
vpsl-frieda.jpg	https://www.purdue.edu/vpsl/news/perspectives-stories/fall-2021/_images/frieda-parker-hall.jpg	Purdue University VPSL	needs-clearance
```

### frny (10 files, 9 needs-clearance)

```text
commons-ForneyHall-April2021.jpg | https://commons.wikimedia.org/wiki/File:ForneyHall-April2021.jpg | Okla201919 | CC BY-SA 4.0 | 2021-04-21 13:35:45 | 2016x1512
fl-64950441.jpg | https://www.flickr.com/photos/46322885@N00/64950441 | BoilerMap | all-rights-reserved (needs-clearance) | Forney Hall of Chemical Engineering | 800x600
fl-65309192.jpg | https://www.flickr.com/photos/46322885@N00/65309192 | BoilerMap | all-rights-reserved (needs-clearance) | Forney Hall of Chemical Engineering | 800x600
fl-65308175.jpg | https://www.flickr.com/photos/46322885@N00/65308175 | BoilerMap | all-rights-reserved (needs-clearance) | Forney Hall of Chemical Engineering | 800x600
fl-65305378.jpg | https://www.flickr.com/photos/46322885@N00/65305378 | BoilerMap | all-rights-reserved (needs-clearance) | Forney Hall of Chemical Engineering | 800x600
fl-6060254074.jpg | https://www.flickr.com/photos/52939586@N06/6060254074 | Schmidt Associates Photos | all-rights-reserved (needs-clearance) | Forney Addition | 900x727
fl-6059704417.jpg | https://www.flickr.com/photos/52939586@N06/6059704417 | Schmidt Associates Photos | all-rights-reserved (needs-clearance) | Forney Exterior Existing | 900x717
fl-6059704259.jpg | https://www.flickr.com/photos/52939586@N06/6059704259 | Schmidt Associates Photos | all-rights-reserved (needs-clearance) | Exterior Entrance | 717x900
fl-3354488625.jpg | https://www.flickr.com/photos/8299367@N05/3354488625 | Aim's Knitting | all-rights-reserved (needs-clearance) | Chemical Engineering seal | 1024x768
fl-4176165699.jpg | https://www.flickr.com/photos/44953908@N03/4176165699 | bellanox | all-rights-reserved (needs-clearance) | Chemical engineering building | 768x1024
```

### fst (29 files, 28 needs-clearance)

```text
arch142-fstc-north-court-2009.jpg | https://collections.lib.purdue.edu/campus/buildings/142 | Purdue University (Campus Buildings DB) | unknown (needs-clearance) | Central (FSTC) main entrance courtyard just after completion, wide angle: U-shaped north face, limestone centre bay + gable, 1-storey base arcade, arched portal; camera looks S
earch2935-fstc-north-entrance-2009.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/2935 | Purdue University News Service (PPBUC03026), 2009-07-30 | unknown (needs-clearance; archive credit "Courtesy Purdue University Libraries, Archives and Special Collections") | same view as above, "Exterior view of the main entrance to First Street Towers"; camera looks S
housing-fstc-north-entrance.jpg | https://www.housing.purdue.edu/my-housing/options/residence-halls/first-street.html | Purdue University Residences | unknown (needs-clearance) | Central north face from the circular entrance lawn, wide angle, pole lamps and bollards; camera looks S
exponent-151110.jpg | https://www.purdueexponent.org/campus/11-10-15-first-street-towers/ (image "11/10/15 First Street Towers") | Purdue Exponent staff | unknown (needs-clearance) | Central north face, ultra wide from First Street (road in foreground) showing both U arms; camera looks S
exponent-130925.jpg | https://www.purdueexponent.org/campus/9-25-13-first-street-towers/image_0868cef7-49db-540a-9580-5ab359eb0591.html | Purdue Exponent staff | unknown (needs-clearance) | Central north face, limestone bay, entrance sign, lamp posts; camera looks S/SW
exponent-250914.jpg | https://www.purdueexponent.org/search/?q=first+street+towers&t=image (image "9/14/2025 First Street Towers wide angle") | Purdue Exponent staff | unknown (needs-clearance) | Central north entrance with curving drive, planting beds; camera looks S
exponent-stock3.jpg | https://www.purdueexponent.org/search/?q=first+street+towers&t=image ("Dormitory Stock Photos, First Street Towers 3") | Purdue Exponent staff | unknown (needs-clearance) | close-up of main entrance: "First Street Towers" letters on brick parapet, limestone arched portal, limestone bay above; camera looks S
exponent-stock4.jpg | same search ("Dormitory Stock Photos, First Street Towers 4") | Purdue Exponent staff | unknown (needs-clearance) | portrait of entrance bay up to the gable; camera looks S, tilted up
exponent-stock1.jpg | same search ("Dormitory Stock Photos, First Street Towers 1") | Purdue Exponent staff | unknown (needs-clearance) | Central rear (south) face across the big south lawn, oblique; camera looks N/NE
exponent-stock2.jpg | same search ("Dormitory Stock Photos, First Street Towers 2") | Purdue Exponent staff | unknown (needs-clearance) | Central south face square on: 3 gables, limestone centre bay, 7-bay 1-storey base (community centre); camera looks N
flickr-studentlife-34626119490-fstc-entrance.jpg | https://www.flickr.com/photos/149333630@N07/34626119490 | studentlifeatpurdue (Purdue Student Life) | All Rights Reserved (needs-clearance) | Central north entrance with sign, lawn; camera looks S
flickr-studentlife-48712066906-from-meredith-s.jpg | https://www.flickr.com/photos/149333630@N07/48712066906 | studentlifeatpurdue, Aug 2019 | All Rights Reserved (needs-clearance) | elevated view from Meredith South: FST East north gable end (left foreground), Central east arm gable end, courtyard and 1-storey entrance link with sign, curved paths; camera looks SW
flickr-studentlife-52534724275-entrance-doors.jpg | https://www.flickr.com/photos/149333630@N07/52534724275 | studentlifeatpurdue | All Rights Reserved (needs-clearance) | interior of Central's glazed entrance vestibule (aluminium storefront doors, sidelights); camera looks out N
flickr-dheath-2358865139-construction-2008.jpg | https://www.flickr.com/photos/14635125@N06/2358865139 | Denny Heath (dcheath8), 2008-03-24 | All Rights Reserved (needs-clearance) | "New residence hall": FST (East/Central) framed and in yellow sheathing, gables visible, from street with stop sign; camera looks S (approx.)
flickr-jfeister-4062110968-halls-evening.jpg | https://www.flickr.com/photos/9280188@N04/4062110968 | JFeister | All Rights Reserved (needs-clearance) | "Residence Halls - Purdue University": evening distant view with FST in the middle distance among Earhart/Harrison; direction uncertain
commons-meredith-s-view-fste-east.jpg | https://commons.wikimedia.org/wiki/File:Purdue_University_campus_from_top_floor_of_Meredith_South_residence_hall.jpg | Shocksingularity | CC0 | from Meredith South top floor: FST East's east face and NE corner gables at right, service drive with turnaround, Hanley at left, State St beyond; camera looks S
exponent-paley2.jpg | https://www.purdueexponent.org/campus/9-20-23-purdue-unveils-brand-new-sculpture-at-first-street-towers-albert-paley/ | Purdue Exponent staff, 2023-09-20 | unknown (needs-clearance) | Albert Paley sculpture "Envious Composure" in front of a tower limestone bay and gables; direction unverified
exponent-paley3.jpg | same as above | Purdue Exponent staff | unknown (needs-clearance) | sculpture full height with tower behind; direction unverified
exponent-paley4.jpg | same as above | Purdue Exponent staff | unknown (needs-clearance) | ribbon cutting at sculpture, tower gables and limestone bay behind; direction unverified
exponent-delays.jpg | https://www.purdueexponent.org/campus/despite-delays-building-remains-on-schedule/article_376d170c-bc6f-5f30-8cf7-c82d5e49c5b8.html | Amanda Spearing / Purdue Exponent | unknown (needs-clearance) | a tower nearly complete, seen from a street across a parking lot (likely West tower 2009-10); direction unverified
exponent-fst_social.jpg | https://www.purdueexponent.org/campus/students-social-lives-and-wallets-differ-at-first-street-towers/article_543d6be8-2ce3-5c35-ba33-1449e99dbec8.html | Purdue Exponent | unknown (needs-clearance) | detail: limestone bay with tall mullioned windows rising into a brick gable with limestone bands; camera looks up
yt-OEPbsImJV9I-fstc-dusk.jpg | https://www.youtube.com/watch?v=OEPbsImJV9I (thumbnail i.ytimg.com) | YouTube uploader ("First St Towers Story" news piece) | unknown (needs-clearance) | Central north face at dusk with lit windows; camera looks S
yt-OEPbsImJV9I-fstc-arcade.jpg | https://www.youtube.com/watch?v=OEPbsImJV9I | YouTube uploader | unknown (needs-clearance) | Central base: brick piers with limestone surrounds, square openings, arched portal, curving walk; camera looks S/SE
yt-kA_Kg6XFMW8-tower-review.jpg | https://www.youtube.com/watch?v=kA_Kg6XFMW8 | YouTube uploader ("Purdue University First Street Towers Review"; image looks like an architect's photo) | unknown (needs-clearance) | courtyard face of a side tower (gables, limestone bay, stair glazing strip) with a second tower beyond; direction unverified
yt-oObMxUOxhfo-ratio-portal.jpg | https://www.youtube.com/watch?v=oObMxUOxhfo | RATIO Architects ("Sneak peek" video) | unknown (needs-clearance) | Central arched entrance portal, flat base canopies either side; camera looks S
yt-oObMxUOxhfo-ratio-portal2.jpg | https://www.youtube.com/watch?v=oObMxUOxhfo | RATIO Architects | unknown (needs-clearance) | same portal, slightly different frame; camera looks S
yt-uYk-SKck2n0-timelapse1.jpg | https://www.youtube.com/watch?v=uYk-SKck2n0 | YouTube uploader ("Purdue First Street Towers Construction" time-lapse) | unknown (needs-clearance) | aerial time-lapse frame, towers in white wrap with crane; direction unverified
yt-uYk-SKck2n0-timelapse2.jpg | https://www.youtube.com/watch?v=uYk-SKck2n0 | YouTube uploader | unknown (needs-clearance) | as above, later frame
yt-uYk-SKck2n0-timelapse3.jpg | https://www.youtube.com/watch?v=uYk-SKck2n0 | YouTube uploader | unknown (needs-clearance) | as above, brick complete, gabled roofs in dark shingle
```

### fuse (1 files, 1 needs-clearance)

```text
fuse-aerial-esri.jpg | Esri World Imagery (https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer, Esri, Maxar, Earthstar Geographics) | needs-clearance | made with reference/alt/tools/aerial.py, reference only
```

### greek (5 files, 5 needs-clearance)

```text
pdt-aerial-esri.jpg | Esri World Imagery (https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer, Esri, Maxar, Earthstar Geographics) | needs-clearance | made with reference/alt/tools/aerial.py, reference only, x 70-180 z 340..450 at 3 px/m
triangle-aerial-esri.jpg | Esri World Imagery (same service and authors) | needs-clearance | aerial.py, reference only, x -305..-190 z 150..265 at 3 px/m
east-aerial-esri.jpg | Esri World Imagery (same service and authors) | needs-clearance | aerial.py, reference only, x 310-570 z -50..110 at 3 px/m
grant-aerial-esri.jpg | Esri World Imagery (same service and authors) | needs-clearance | aerial.py, reference only, x 250-450 z -385..-125 at 3 px/m
westc-aerial-esri.jpg | Esri World Imagery (same service and authors) | needs-clearance | aerial.py, reference only, x -485..-270 z -210..270 at 2 px/m
```

### grissom (14 files, 14 needs-clearance)

```text
ea-1115.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/1115 | https://earchives.lib.purdue.edu/iiif/2/pbuildings:1115/full/full/0/default.jpg | Purdue University Libraries, Archives and Special Collections | Courtesy of University News Service, rights unknown (needs-clearance) | Grissom Hall, undated colour (c.2004): west-facing portico of 4 giant limestone Ionic columns in antis on pedestals, entablature + cornice, attic storey of paired small windows, red brick, basket-weave brick panel above centre door, hanging bronze lantern, limestone door surround inscribed GRISSOM HALL, aluminium doors, raised basement with vertical brick slots, hostas, walk to picnic tables
ea-489.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/489 | https://earchives.lib.purdue.edu/iiif/2/pbuildings:489/full/full/0/default.jpg | Purdue University Libraries, Archives and Special Collections | Copyright Purdue University Libraries, all rights reserved (needs-clearance) | Grissom Hall, undated exterior
ea-2238.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/2238 | https://earchives.lib.purdue.edu/iiif/2/pbuildings:2238/full/full/0/default.jpg | Purdue University Libraries, Archives and Special Collections | Copyright Purdue University Libraries, all rights reserved (needs-clearance) | Grissom Hall, 1940s campus view
ea-275.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/275 | https://earchives.lib.purdue.edu/iiif/2/pbuildings:275/full/full/0/default.jpg | Purdue University Libraries, Archives and Special Collections | Copyright Purdue University Libraries, all rights reserved (needs-clearance) | Old Civil Engineering (now Grissom Hall)
ea-290.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/290 | https://earchives.lib.purdue.edu/iiif/2/pbuildings:290/full/full/0/default.jpg | Purdue University Libraries, Archives and Special Collections | Copyright Purdue University Libraries, all rights reserved (needs-clearance) | Civil Engineering building under construction, 30 Dec 1905 (W.E. Stone album)
ea-291.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/291 | https://earchives.lib.purdue.edu/iiif/2/pbuildings:291/full/full/0/default.jpg | Purdue University Libraries, Archives and Special Collections | Copyright Purdue University Libraries, all rights reserved (needs-clearance) | Civil Engineering building under construction, 24 Jan 1906 (W.E. Stone album)
ea-292.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/292 | https://earchives.lib.purdue.edu/iiif/2/pbuildings:292/full/full/0/default.jpg | Purdue University Libraries, Archives and Special Collections | Copyright Purdue University Libraries, all rights reserved (needs-clearance) | Civil Engineering building completed May 1906: 2 storeys over raised basement + attic above main cornice, low hip roof, long face with windows in pairs/triplets, giant-order entrance frontispiece near the right (north) end
ea-293.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/293 | https://earchives.lib.purdue.edu/iiif/2/pbuildings:293/full/full/0/default.jpg | Purdue University Libraries, Archives and Special Collections | Copyright Purdue University Libraries, all rights reserved (needs-clearance) | Sept 1911, civil engineers and wagons in front of building
ie-g1.jpg | https://engineering.purdue.edu/IE/aboutus/facilities/index_html | https://engineering.purdue.edu/IE/aboutus/facilities/g1.jpg | Purdue Edwardson School of Industrial Engineering | unknown (needs-clearance) | Summer colour banner: portico columns, basket-weave brick panels, door surround, paired and triplet double-hung windows with limestone lintel caps, limestone water table over brick basement with vertical slots, main cornice turning the NW corner, trees
x01-portico-frontal-2015.jpg | https://www.purdueexponent.org/10-14-15-grissom-hall/image_95197198-71e9-11e5-97a3-476132455420.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/9/51/95197198-71e9-11e5-97a3-476132455420/561d6a76bdacb.image.jpg | Purdue Exponent staff (10/14/2015) | unknown (needs-clearance) | Frontal west portico: 4 giant Ionic columns, centre door bay with basket-weave panel, lantern, white French door with wall sconces, outer bays with 2 rows of windows with limestone caps, entablature, attic paired windows, brick basement with vertical slots, hedge
x02-portico-oblique-2015.jpg | https://www.purdueexponent.org/10-14-15-grissom-hall/image_ec36142f-171d-51ef-a5ad-3241919e9b63.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/e/c3/ec36142f-171d-51ef-a5ad-3241919e9b63/561d940b6a836.image.jpg | Purdue Exponent staff (10/14/2015) | unknown (needs-clearance) | Oblique view of portico and the west face continuing south: windows in pairs, cornice + attic, walk and lawn
x03-portico-oblique2-2015.jpg | https://www.purdueexponent.org/10-14-15-grissom-hall/image_9841627c-71e9-11e5-b33f-cb569cc9e6fe.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/9/84/9841627c-71e9-11e5-b33f-cb569cc9e6fe/561d6a7c11640.image.jpg | Purdue Exponent staff (10/14/2015) | unknown (needs-clearance) | Portico door bay and columns from the north-west, trees
x04-debedout-plaza-2025.jpg | https://www.purdueexponent.org/multimedia/outdoor-study-spaces-purdue/image_fc6fde34-fe8b-11ef-ae89-d7bce224267a.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/f/c6/fc6fde34-fe8b-11ef-ae89-d7bce224267a/67d0541a1805c.image.jpg | Purdue Exponent staff (3/10/2025) | unknown (needs-clearance) | De Bedout Plaza NW of Grissom: square concrete pavers, black metal tables with grey scalloped umbrellas, black benches, arborvitae, 1-storey flat-roof brick wing with limestone-trimmed window at left
x05-west-wall-blue-light-2024.jpg | https://www.purdueexponent.org/ets-blue-light/image_b7321642-5f36-11ef-874c-fb6815fc1e23.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/b/73/b7321642-5f36-11ef-874c-fb6815fc1e23/66c50366bdac0.image.jpg | Purdue Exponent staff (2024) | unknown (needs-clearance) | Emergency blue-light pole by a chain-link fence, brick wall with windows (context)
```

### hagle (10 files, 9 needs-clearance)

```text
file | URL / origin | author | licence | shows | bytes
01-nw-corner-day-browningday.jpg | https://browningday.com/ (Purdue Hagle Hall project page; copied from reference/hifi-v2/exteriors/hagle/) | Browning Day | needs-clearance | hero NW corner across the 3rd & Russell triangle-paver intersection: drum, prow roof + clerestory, HAGLE HALL canopy, north brick wing | 662262
02-nw-drum-evening-browningday.jpg | https://browningday.com/ (as above) | Browning Day | needs-clearance | NW drum at dusk: soffit downlights, clerestory, interior ring lights | 567570
03-north-entrance-evening-browningday.jpg | https://browningday.com/wp-content/uploads/2023/03/Purdue-University-Hagle-Hall-Exterior-Evening-1-scaled.jpg (reference/hifi/hagle/bd-Exterior-Evening-1.jpg) | Browning Day | needs-clearance | north entry strip, HAGLE HALL canopy, limestone base | 441811
04-browningday-day-alt.jpg | https://browningday.com/wp-content/uploads/2023/03/Purdue-University-Hagle-Hall-Exterior-Day-1-scaled.jpg (reference/hifi/hagle/bd-Exterior-Day-1.jpg) | Browning Day | needs-clearance | north wing window rhythm, drum west flank | 637340
05-bands-dedication-exterior.jpg | Purdue Bands & Orchestras dedication photo (via reference/hifi-v2) | Purdue University | needs-clearance | ground-level north plaza, brick colour in sun | 393143
06-nw-from-russell-2026.jpg | Google Street View still, N. Russell St, 2026-04 (via reference/hifi-v2) | Google | needs-clearance | NW corner from Russell St, west banner block line | 93475
07-sw-russell-west-elevation-2026.jpg | Google Street View still, N. Russell St, 2026-04 (via reference/hifi-v2) | Google | needs-clearance | west face: banner block, carved bands panel, slot canopies | 143505
08-se-south-east-elevation-2026.jpg | Google Street View still, SE parking, 2026-04 (via reference/hifi-v2) | Google | needs-clearance | S and E faces: limestone base, service doors, louvred enclosure, window rows | 127520
tour-hagle-hall.jpeg | Purdue campus tour site (reference/purdue-photos/tour-hagle-hall.jpeg) | Purdue University | needs-clearance | NW corner overview | 115851
```

### hamp (11 files, 10 needs-clearance)

```text
fl-4176168821.jpg | https://www.flickr.com/photos/44953908@N03/4176168821 | bellanox | all-rights-reserved (needs-clearance) | Civil engineering building | 1024x768
fl-64942125.jpg | https://www.flickr.com/photos/46322885@N00/64942125 | BoilerMap | all-rights-reserved (needs-clearance) | Civil Engineering | 800x600
fl-64942333.jpg | https://www.flickr.com/photos/46322885@N00/64942333 | BoilerMap | all-rights-reserved (needs-clearance) | Civil Engineering | 800x600
fl-64943424.jpg | https://www.flickr.com/photos/46322885@N00/64943424 | BoilerMap | all-rights-reserved (needs-clearance) | Civil Engineering | 800x600
fl-64941089.jpg | https://www.flickr.com/photos/46322885@N00/64941089 | BoilerMap | all-rights-reserved (needs-clearance) | Civil Engineering | 800x600
fl-8508207963.jpg | https://www.flickr.com/photos/9280188@N04/8508207963 | JFeister | all-rights-reserved (needs-clearance) | Civil Engineering Building - Purdue University | 1024x576
fl-4176169445.jpg | https://www.flickr.com/photos/44953908@N03/4176169445 | bellanox | all-rights-reserved (needs-clearance) | Civil engineering building | 1024x768
fl-4176170847.jpg | https://www.flickr.com/photos/44953908@N03/4176170847 | bellanox | all-rights-reserved (needs-clearance) | Civil engineering building | 1024x768
fl-4176929118.jpg | https://www.flickr.com/photos/44953908@N03/4176929118 | bellanox | all-rights-reserved (needs-clearance) | Civil engineering building | 1024x768
fl-27151693336.jpg | https://www.flickr.com/photos/26329029@N06/27151693336 | artistmac | by-sa 2.0 | Purdue University #59 | 1024x768
fl-52862246508.jpg | https://www.flickr.com/photos/17346825@N00/52862246508 | janedsh | all-rights-reserved (needs-clearance) | Brian Marches Past the Civil Engineering Building | 1024x768
```

### hanley (5 files, 4 needs-clearance)

```text
arch163-hanley-entrance.jpg | https://collections.lib.purdue.edu/campus/buildings/163 | Purdue University (Campus Buildings DB) | unknown (needs-clearance) | State Street (south) entrance corner: 3-storey brick, deep roof overhang, metal-panel canopy box over glazed doors, grey metal-panel volume, paver patio, bioswale with birches, black playground fence; camera looks N/NE
commons-meredith-s-view-hanley-north.jpg | https://commons.wikimedia.org/wiki/File:Purdue_University_campus_from_top_floor_of_Meredith_South_residence_hall.jpg | Shocksingularity | CC0 | from Meredith South top floor: Hanley north side and hip roof (left), 1-storey white flat-roof lab-school wing, lab-school playground, service drive and parking, FST East (right), State St + Aspire apartments beyond; camera looks S. Green rectangles on Hanley are partly window reflections from the camera's glass.
flickr-mat231-4410566695-construction-2010.jpg | https://www.flickr.com/photos/25238129@N05/4410566695 | mat231, 2010-03-05 | All Rights Reserved (needs-clearance) | "Construction Site, W State Street", B&W: Hanley steel frame with the big roof overhang outriggers, from State St; camera looks N (approx.)
yt-y4eUptrav3Q-playground-facade.jpg | https://www.youtube.com/watch?v=y4eUptrav3Q (thumbnail) | YouTube uploader (Miller Child Development Laboratory School video) | unknown (needs-clearance) | Hanley facade with eave seen over the lab-school playground fence; camera looks S (approx.)
yt-y4eUptrav3Q-fence-banner.jpg | https://www.youtube.com/watch?v=y4eUptrav3Q (thumbnail) | YouTube uploader | unknown (needs-clearance) | "Celebrating 100 years" MCDLS banner on the black playground fence; direction unverified
```

### hansen (1 files, 1 needs-clearance)

```text
cb69-0.jpg | Purdue campus buildings database, building 69 page https://collections.lib.purdue.edu/campus/buildings/69 (main image) | Purdue University Libraries, Archives and Special Collections | unknown (needs-clearance) | Hansen Life Sciences Research Building: brick with bronze metal-panel stair towers
```

### harrison (16 files, 16 needs-clearance)

```text
01-overview-entrance-screenwall.jpg | https://www.housing.purdue.edu/my-housing/options/residence-halls/harrison.html | https://www.housing.purdue.edu/images/_hero/harrison-exterior.jpg | Purdue University Residences | unknown (needs-clearance) | Main entrance side, spring: 1-storey commons with 9 precast breeze-block screen panels between brick piers, glass entrance with steps at right, 8-storey wing corner (brick, limestone base, vertical blue window strip) at right, second wing behind; lawns, curved concrete walks, bike racks
02-commons-screen-facade-full.jpg | https://www.purdueexponent.org/campus/10-24-20-tailgating-wide-angle/image_53771ad8-1635-11eb-a0fa-6bcb97fb0475.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/5/37/53771ad8-1635-11eb-a0fa-6bcb97fb0475/5f948ad16d869.image.jpg | Purdue Exponent staff (10/24/2020) | unknown (needs-clearance) | Full length of the commons/connector facade, frontal: 9 screen panels separated by brick piers, white metal fascia, entrance + wing at left with vertical strips, raised mechanical box behind; lawn, walk, hedge
03-sign-screenwing-penthouse.jpg | https://www.purdueexponent.org/campus/general_news/purdue-bat-rabies-harrison-hall-2026/article_34fcc5d6-a316-4faf-9d76-30aec59ba39f.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/4/9b/49be51e4-8c82-4a99-b578-e01cf487abe2/6922469eacc07.image.jpg | Purdue Exponent staff (11/22/2025) | unknown (needs-clearance) | Wing end wall with HARRISON HALL letters, screen-wall commons, rooftop mechanical penthouse with exposed steel frame, mass bike parking, autumn tree
04-wing-end-sign-2018.jpg | https://www.purdueexponent.org/campus/2-28-18-harrison-hall/image_fe8db9b4-1cd6-11e8-a644-dfa47387936d.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/f/e8/fe8db9b4-1cd6-11e8-a644-dfa47387936d/5a972d8b65f59.image.jpg | Purdue Exponent staff (2/28/2018) | unknown (needs-clearance) | Wing end wall with sign and single vertical window strip near corner, screen-wall connector, second wing beyond, bikes
05-sign-entrance-2014.jpg | https://www.flickr.com/photos/126326820@N05/14809648838/ | https://live.staticflickr.com/3873/14809648838_27bf347e08_k.jpg | Charlie Su (TheCharlieSu), 2014-08-19 | All Rights Reserved (needs-clearance) | HARRISON HALL letters on brick end wall, entrance at left, limestone base band, vertical glazing strip, bikes
06-sign-letters-closeup.jpg | https://www.purdueexponent.org/campus/8-10-18-harrison-hall/image_90de5a54-9cd3-11e8-ac58-4fa84e989f4d.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/9/0d/90de5a54-9cd3-11e8-ac58-4fa84e989f4d/5b6de75fb4d6f.image.jpg | Purdue Exponent staff (8/10/2018) | unknown (needs-clearance) | Close-up looking up: individual metal HARRISON HALL letters on running-bond red brick, corner window strip; good brick/mortar texture reference
07-tower-through-trees-2023.jpg | https://www.flickr.com/photos/149333630@N07/54499382159/ | https://live.staticflickr.com/65535/54499382159_07f18f15d6_k.jpg | Purdue Student Life (photographer AN), 2023-06-09 | All Rights Reserved (needs-clearance) | Portrait view under a tree: wing with vertical blue window strips, screen commons, Adirondack chairs on lawn
08-elevated-wing-longside-2016.jpg | https://www.purdueexponent.org/7-22-16-harrison-residence-hall/image_a5b1ee8e-526e-11e6-b534-77e4cd2e1a7b.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/a/5b/a5b1ee8e-526e-11e6-b534-77e4cd2e1a7b/579618fa1f664.image.jpg | Purdue Exponent staff (7/22/2016) | unknown (needs-clearance) | Elevated view (from a neighbouring tall building): wing long side with paired vertical window strips, plain brick end wall, flat roof with metal coping, steel-framed penthouse on roof, mature trees and walks; gabled First Street-area halls in background
09-wing-longside-from-lawn-2021.jpg | https://www.purdueexponent.org/campus/1-15-21-purdue-empty-campus-harrison-hall/image_feb73890-5773-11eb-b090-0fe301348472.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/f/eb/feb73890-5773-11eb-b090-0fe301348472/6002013f2682c.image.jpg | Purdue Exponent staff (1/15/2021) | unknown (needs-clearance) | Winter: wing long side with vertical strips seen across the lawn between Harrison and Hillenbrand; lamp posts, bike racks, curved walks, bare trees
10-screen-panels-wing-closer.jpg | https://www.purdueexponent.org/campus/10-24-20-tailgating-meghan-gron-bryn-yader-annabelle-hock/image_4b2cbcde-1635-11eb-be9d-d3306526a3bb.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/4/b2/4b2cbcde-1635-11eb-be9d-d3306526a3bb/5f948ac383e60.image.jpg | Purdue Exponent staff (10/24/2020) | unknown (needs-clearance) | Closer oblique of screen panels and white fascia with the wing behind (people in foreground)
11-rear-dock-door-brick.jpg | https://www.purdueexponent.org/overcrowded-housing-spaces-9-25-23-back-dock-door/image_bfe02a8e-6dee-11ee-bd66-b3eaaf51ce77.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/b/fe/bfe02a8e-6dee-11ee-bd66-b3eaaf51ce77/65303690e1ea6.image.jpg | Purdue Exponent staff (9/25/2023) | unknown (needs-clearance) | Back loading dock: white steel door ('The Outback Room'), steel handrail, red running-bond brick with light grey mortar, concrete dock slab
12-rear-loading-dock-2019.jpg | https://www.purdueexponent.org/campus/students-react-to-temporary-housing/article_341cc466-b1ed-5eb7-a316-bf2c0e1eb611.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/2/b8/2b816d57-e097-5f3c-9da9-e71638ed4569/610af5859f92d.image.jpg | Purdue Exponent staff (8/19/2019) | unknown (needs-clearance) | Backside near the loading dock: brick wall, white door, yellow-striped pavement
13-loading-dock-movein-2019.jpg | https://www.purdueexponent.org/8-13-19-temp-housing-move-in/image_2ccda86a-bf6b-11e9-861a-b3c57b4110bc.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/2/cc/2ccda86a-bf6b-11e9-861a-b3c57b4110bc/5d556fc889c3f.image.jpg | Purdue Exponent staff (8/13/2019) | unknown (needs-clearance) | Move-in at the loading dock: dock edge with yellow paint, brick wall, door to temporary unit, carts
14-walk-bollards-lamp-2021.jpg | https://www.purdueexponent.org/campus/4-20-21-snow-photos-harrison-hall/image_7cb56f2a-a213-11eb-9f07-973272453757.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/7/cb/7cb56f2a-a213-11eb-9f07-973272453757/607f33968842d.image.jpg | Purdue Exponent staff (4/20/2021) | unknown (needs-clearance) | Site furniture outside Harrison: wide concrete walk lined with cylindrical concrete bollards, black steel benches, pole lamp with saucer head, hedges; tower faint at left
15-elevated-dusk-context-2009.jpg | https://www.flickr.com/photos/9280188@N04/4062110968/ | https://live.staticflickr.com/2687/4062110968_7f466f4129_k.jpg | JFeister, 2009-09-03 | All Rights Reserved (needs-clearance) | Elevated dusk view: Earhart, First Street Towers and Harrison (far right edge); context of the SW residence cluster
16-archival-2004-sign-entrance.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/1117 | https://earchives.lib.purdue.edu/iiif/2/pbuildings:1117/full/!1600,1600/0/default.jpg | Purdue University Libraries, Archives and Special Collections / University News Service, 06/24/2004 | Purdue archives, rights unknown (needs-clearance) | 2004: wing end wall with HARRISON HALL letters and corner window strip, entrance steps and glazed commons at right, hedges, brick-paver landing (same image as e-Archives id 2734)
```

### hawkins (7 files, 2 needs-clearance)

```text
hawkins-exterior-housing.jpg
  https://www.housing.purdue.edu/images/_hero/hawkins-exterior.jpg
  page: https://www.housing.purdue.edu/my-housing/options/residence-halls/hawkins.html
  author: Purdue University Housing; licence: needs-clearance (reference only)
hawkins-aerial-esri-grid.jpg
  Esri World Imagery tiles (server.arcgisonline.com World_Imagery), world box x140-280 z420-580, 5 px/m, 20 m grid
  made with reference/alt/tools/aerial.py; licence: needs-clearance (reference only)
```

### heavilon-site (7 files, 7 needs-clearance)

```text
w01.jpg	https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/2/08/208d5856-f46d-11ef-9cdd-036a13b4e356/67bf595ca6969.image.jpg	Purdue Exponent 2025-02 Heavilon green space	unknown (needs-clearance)	1763x1175
w02.jpg	https://substackcdn.com/image/fetch/$s_!ypvN!,f_auto,q_auto:good,fl_progressive:steep/https://substack-post-media.s3.amazonaws.com/public/images/b3ce5545-deb9-48ef-8b50-520ee19ef429_4032x3024.jpeg	basedinlafayette Dave Bangert	unknown (needs-clearance)	4032x3024
w03.jpg	https://photos.smugmug.com/2024-Photos/2024-Purdue/i-87nJXxd/0/KXWsXXFCCqtDKMk2XLfv2wcL4dwZ7fKcJJMMQKXfF/L/DAW08522-L.jpg	Dave Wegiel pinolaphoto 2024-11	unknown (needs-clearance)	800x534
w04 https://engineering.purdue.edu/ECN/WebCam/cam91/2025_09_16_13_30.jpg | https://engineering.purdue.edu/ECN/WebCam/cam91/grid | ECN webcam cam91 2025_09_16_13_30 (needs-clearance)
w05 https://engineering.purdue.edu/ECN/WebCam/cam91/2025_05_15_13_00.jpg | https://engineering.purdue.edu/ECN/WebCam/cam91/grid | ECN webcam cam91 2025_05_15_13_00 (needs-clearance)
w06 https://engineering.purdue.edu/ECN/WebCam/cam91/2024_12_15_13_00.jpg | https://engineering.purdue.edu/ECN/WebCam/cam91/grid | ECN webcam cam91 2024_12_15_13_00 (needs-clearance)
w09 https://engineering.purdue.edu/ECN/WebCam/cam91/2025_09_16_08_30.jpg | needs-clearance
```

### hicks (14 files, 12 needs-clearance)

```text
file	page URL	author	licence	facade / direction note
side-east-door-window-wall.jpg	https://commons.wikimedia.org/wiki/File:Purdue_Undergraduate_Library.JPG	Amerique	CC BY 3.0	EAST face from the SE: double door (left), 4-bay window wall over a brick knee wall with rowlock sill, long SE ramp arm with the recessed slot, short NE arm right
west-face-dusk-lamp.jpg	https://www.flickr.com/photos/88674757@N00/1538087996	Dan Cundiff	needs-clearance (Flickr all rights reserved)	WEST face at dusk: 4-bay windows, single door + decal sidelight, long SW arm with slot, ornamental grasses / daylilies / boulder bed, bin, black lantern lamp, grey penthouse over the roof
face-ramps-walk.jpg	https://www.flickr.com/photos/69795809@N00/1796126230	Erica Minton	needs-clearance (Flickr all rights reserved)	WEST face from the curving walk: short NW arm left, long SW arm with slot right, window wall + door, ornamental grass bed, round lawn, black lantern lamp
corner-ramp-stewart.jpg	https://www.flickr.com/photos/7892291@N07/3373401643	EmilyRS	needs-clearance (Flickr all rights reserved)	EAST face from the SE at low sun: long SE ramp arm with slot, hip round the SE corner, window wall right, bin; brick building north-east behind
face-bikes-autumn.jpg	https://www.flickr.com/photos/46322885@N00/64952903	BoilerMap	needs-clearance (Flickr all rights reserved)	EAST face in autumn from the walk: long SE arm with slot left, door + window wall, bin, groundcover bed, bikes on the hoops
oblique-autumn-walk.jpg	https://www.flickr.com/photos/46322885@N00/65320878	BoilerMap	needs-clearance (Flickr all rights reserved)	WEST face from the SW walk in autumn: short NW arm, opening, long SW arm with slot, grass bed, bin
east-face-lamp-mulch.jpg	https://www.flickr.com/photos/68533579@N00/8247979	William	needs-clearance (Flickr all rights reserved)	EAST face (older): groundcover bed at the knee wall, bins by the door, slot back is recessed brick, light metal coping, lantern lamp
corner-ramps-archives.jpg	Purdue University Archives (copied from reference/hifi-v2/exteriors/hicks/01)	Purdue University Archives	needs-clearance	SW corner: two ramp arms meeting in a hip, soldier course over the slot
south-entrance-pano.jpg	Google Maps user photosphere (copied from reference/hifi-v2/exteriors/hicks/02)	Kaho Sakaue	needs-clearance	SOUTH entrance: 6-leaf bronze storefront recessed under a soffit, two bins at the left cheek, apron, mulch beds with grasses + boulders both sides
lightwell-railing-state-st.jpg	Google Street View 2023 (copied from reference/hifi-v2/exteriors/hicks/04)	Google	needs-clearance	SUNKEN GARDEN from the State St sidewalk looking N: mulch strip, low brick parapet with light cap + brown 3-rail railing, trees in the court, far railing, concrete block bench
lightwell-se-oblique.jpg	Google Street View (copied from reference/hifi-v2/exteriors/hicks/05)	Google	needs-clearance	SUNKEN GARDEN from the SE on State St: parapet and railing round the overlook notch, planting below
state-st-walk-ne.jpg	Google Street View (copied from reference/hifi/hicks/sv-s1-ne.jpg)	Google	needs-clearance	State St sidewalk along the garden: brick parapet and brown railing, trees and spruce in the court, lamps
aerial-esri.jpg	https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer	Esri, Maxar, Earthstar Geographics	needs-clearance (reference only)	Ortho crop, north up, x 50..180 z 270..370 local metres (data/raw/alt-academic-core/hicks/ortho20.jpg)
```

### hillenbrand (19 files, 18 needs-clearance)

```text
01-entrance-octagons-front.jpg | https://www.flickr.com/photos/studentlifeatpurdue/34973795056/ | https://live.staticflickr.com/4222/34973795056_2333b7cb92_b.jpg | Flickr studentlifeatpurdue Purdue Student Life | All rights reserved (Flickr) [needs-clearance] | Main 'HILLENBRAND HALL' entrance seen square-on across the lawn: two octagonal pavilions with green standing-seam hipped roofs and glazed clerestory lanterns flank a low brick entry block; recessed glass doors with two square stone bollards; round raised brick planter in a circular paver plaza; 8-9 storey L wing behind showing dark floor string courses and the taller blank stair/elevator bay at right (1024x683)
02-entrance-diamond-glazing.jpg | https://www.housing.purdue.edu/my-housing/options/residence-halls/hillenbrand.html | https://www.housing.purdue.edu/images/_hero/hillenbrand-exterior.jpg | Purdue University Residences | unknown [needs-clearance] | Oblique view of the entrance block: banded red brick with charcoal brick bands and diamond (diaper) pattern, green standing-seam metal fascia, 'HILLENBRAND HALL' raised letters on brick over a cantilevered entry soffit, leaded diamond-pattern window glazing, octagon with lantern, curved brick planters with concrete caps, tower behind (1600x900)
03-entrance-tower-oblique.jpg | https://www.purdue.edu/newsroom/2023/Q3/purdue-trustees-approve-new-residence-hall-with-nearly-900-beds-hillenbrand-hall-south-to-address-increased-demand-for-on-campus-housing-provide-more-space-for-the-data-mine/ | https://www.purdue.edu/newsroom/wp-content/uploads/2024/07/hillenbrand-hallLO.jpg | Purdue University | unknown [needs-clearance] | Entrance block and octagon in front of the tower, from the lawn side; shows tower window rhythm and string courses (800x533)
04-entrance-close.jpg | https://www.purdueexponent.org/campus/purdue-unveils-multi-year-multi-departmental-learning-community/article_d1958008-6fe8-11e8-aea5-676dae5b8724.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/d/10/d10e76c6-6fe8-11e8-a6bc-63d696788ffb/5b228bac82ba7.image.jpg | Purdue Exponent file photo | unknown (Purdue Exponent, all rights reserved presumed) [needs-clearance] | Close oblique of entrance: 'HILLENBRAND HALL' letters on brick band, glass doors, bollards, planters, octagon, tower above (1600x1199)
05-entrance-autumn.jpg | https://www.purdueexponent.org/campus/crime/purdue-hillenbrand-nine-irish-alexander-orange/article_fd21b88e-ab6b-11ef-adf6-1381a0c92343.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/9/47/947a8e54-1830-11ec-8050-7ba971b681bc/61455d030f914.image.jpg | Purdue Exponent file photo | unknown (Purdue Exponent, all rights reserved presumed) [needs-clearance] | Entrance block and octagon from the other side in autumn; light pole; curved planters; tower with stair bay (1600x1280)
06-entrance-under-trees.jpg | https://www.housing.purdue.edu/get-reconnected/2023/12/special-feature.html | https://www.housing.purdue.edu/images/get-reconnected/2023/12/campus-photos-summer2023-an-9.jpg | Purdue University Residences | unknown [needs-clearance] | Entrance seen from under trees on the lawn; octagon roof, letters, lamp post (800x534)
07-octagons-planter-close.jpg | https://www.purdueexponent.org/campus/hillenbrand-resident-reports-two-knives-left-on-bed/article_af41b4f0-abad-11eb-af24-93ce48eb71dc.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/1/32/132a56fe-b586-580d-ae06-cd416addbd23/608f1cb0d6274.image.jpg | Purdue Exponent file photo | unknown (Purdue Exponent, all rights reserved presumed) [needs-clearance] | Close front view of the two octagons, lantern windows lit, entry block and round brick planter; both tower wings in background (1600x1199)
08-octagons-wings-lowangle.jpg | https://www.purdueexponent.org/campus/no-foul-play-suspected-in-hillenbrand-student-death/article_d8543e12-d8e9-11e6-9a65-e34c5e241c74.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/7/8f/78fe6afc-d833-11e6-bbe1-93b0014ee0dc/587686826f608.image.png | Jordan Louie / Purdue Exponent | unknown (Purdue Exponent, all rights reserved presumed) [needs-clearance] | Low-angle view: entrance block with octagon between the two tower wings (NW and SE) whose end bays step up; second octagon roof at right edge (1012x759)
09-dining-court-sign.jpg | https://www.flickr.com/photos/studentlifeatpurdue/26671956928/ | https://live.staticflickr.com/4746/26671956928_3a598bcfab_b.jpg | Flickr studentlifeatpurdue Purdue Student Life | All rights reserved (Flickr) [needs-clearance] | 'HILLENBRAND DINING COURT' raised white letters on the brick band of the low dining block below green standing-seam fascia; large dining windows; tower wing with paired windows at right; picnic table on paver patio (1024x680)
10-dining-frontage-plaza.jpg | https://www.purdueexponent.org/campus/hillenbrand-dining-court-closing-for-renovations/article_bdd5df86-d4f5-11ee-8917-9316fa8ef2b3.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/a/57/a5740f46-d4df-11ee-8196-634ff386d5ee/65dceaaef0071.image.jpg | Madeline Misterka / Purdue Exponent | unknown (Purdue Exponent, all rights reserved presumed) [needs-clearance] | Wide view across a large herringbone/paver plaza to the dining court frontage: low brick block with green fascia, octagon, dining court letters, tower stepping up behind; 2024 (before expansion) (1600x1200)
11-dining-octagon-tree-move.jpg | https://www.purdue.edu/newsroom/purduetoday/2024/Q1/purdue-grounds-department-relocates-28-trees-ahead-of-residence-hall-construction/ | https://www.purdue.edu/newsroom/wp-content/uploads/2024/06/pt-grounds-trees2-800x533-1.jpg | Purdue University | unknown [needs-clearance] | 2024 tree spade relocating trees next to the dining court octagon with 'HILLENBRAND DINING COURT' letters (site being cleared for South Hall connector) (800x533)
12-towers-from-street.jpg | https://www.flickr.com/photos/pokuanglin/5186399986/ | https://live.staticflickr.com/4131/5186399986_b8d1e3beff_b.jpg | Flickr albert810 Po-Kuang Lin | All rights reserved (Flickr) [needs-clearance] | Both L-shaped tower wings seen from the street over trees: brown-red brick, punched windows, taller stair/elevator end bays, flat parapets, parked cars along street (1024x768)
13-construction-1992-plan.jpg | https://www.flickr.com/photos/45009507@N04/5504272581/ | https://live.staticflickr.com/5099/5504272581_54cc1bab68_b.jpg | Flickr Dominic Morrone | All rights reserved (Flickr) [needs-clearance] | May 1992 construction view from McCutcheon (8th floor): octagon roof frames and the diagonal low block under construction, one tower in concrete frame; confirms plan geometry; water tower behind (1024x675)
14-construction-1991-excavation.jpg | https://www.flickr.com/photos/45009507@N04/5504864612/ | https://live.staticflickr.com/5012/5504864612_4c0e0aab62_b.jpg | Flickr Dominic Morrone | All rights reserved (Flickr) [needs-clearance] | 28 Aug 1991 excavation for the hall, from McCutcheon 8th floor; water tower and campus behind (1024x700)
# interior (dining court W8; layout from the official floor plans, not committed; textures generated in code)
interior/i01-seating-renovation-fall2024.jpg | https://housing.purdue.edu/images/get-reconnected/2025/01/hillenbrand-dining-court-renovation-fall2024-ag-57.jpg (page https://housing.purdue.edu/get-reconnected/2025/01/special-feature.html) | Purdue University Residences | unknown, needs-clearance | post-2024 renovation seating: white walls, white lay-in ceiling with a raised coffer, white cylinder pendants, polished terrazzo floor, light blue-grey tables, lime-green and teal mesh chairs, black-framed interior windows
interior/i02-safebytes-station-2025.jpg | https://housing.purdue.edu/images/get-reconnected/2025/08/safe-bytes.png (page https://housing.purdue.edu/get-reconnected/2025/08/staff-feature.html) | Purdue University Residences | unknown, needs-clearance | SafeBytes allergen station: white veined quartz counter on white bevelled brick-tile base, stainless sneeze guard, white large-format tile wall, steel fridges, black double doors, white soffit with downlights (PNG re-encoded to JPEG)
interior/i03-safebytes-quartz-2025.jpg | https://housing.purdue.edu/images/get-reconnected/2025/08/safe-bytes-pork.png (page https://housing.purdue.edu/get-reconnected/2025/08/staff-feature.html) | Purdue University Residences | unknown, needs-clearance | close-up of the quartz counter veining (PNG re-encoded to JPEG)
interior/i04-pre-renovation-2024.jpg | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/d/7f/d7f410f6-d4df-11ee-84c4-b7590f7e84d1/65dceafc266e5.image.jpg (page https://www.purdueexponent.org/campus/hillenbrand-dining-court-closing-for-renovations/article_bdd5df86-d4f5-11ee-8917-9316fa8ef2b3.html) | Purdue Exponent | unknown (all rights reserved presumed), needs-clearance | pre-2024 interior (coloured disc ceiling clouds, lime counters); historical only, not modelled
```

### hilltop (7 files, 2 needs-clearance)

```text
hilltop-hero-housing.jpg
  Purdue University Housing, Hilltop Apartments hero photo (housing.purdue.edu, graduate/family apartments pages;
  exact image URL not recorded at download). Resized to 1280 px.
  author: Purdue University Housing; licence: needs-clearance (reference only)
hilltop-aerial-esri.jpg, hilltop-west-aerial-esri.jpg
  Esri World Imagery tiles (server.arcgisonline.com World_Imagery), made with reference/alt/tools/aerial.py
  licence: needs-clearance (reference only)
```

### honors (7 files, 6 needs-clearance)

```text
# Honors College and Residences (OSM way/470285119 north, way/518434567 south). Reference only — all needs-clearance.
# page: https://www.csoinc.net/projects/honors-college-and-residences/
cso-street.jpg	https://www.csoinc.net/wp-content/uploads/2026/02/02_Honors.jpg	CSO Architects	needs-clearance
cso-court-dusk.jpg	https://www.csoinc.net/wp-content/uploads/2026/02/04_Honors.jpg	CSO Architects	needs-clearance
cso-aerial.jpg	https://www.csoinc.net/wp-content/uploads/2026/02/11_Honors.jpg	CSO Architects	needs-clearance
cso-gable-bikes.jpg	https://www.csoinc.net/wp-content/uploads/2026/02/16_Honors.jpg	CSO Architects	needs-clearance
context-site-plan.jpg	http://context-design.com/wp-content/uploads/2023/12/PurdueHonor_img4-1.jpg	Context Design (landscape)	needs-clearance
```

### horticulture (8 files, 5 needs-clearance)

```text
hort-north-front.jpg | https://collections.lib.purdue.edu/campus/images/buildings/234-horticulture-building.jpeg (page https://collections.lib.purdue.edu/campus/buildings/234) | Purdue University Libraries, Campus Buildings DB | unknown (needs-clearance) | north (mall) front, recessed centre bay: limestone door surround with HORTICULTURE frieze, balcony, window groups, copper cornice, paver plaza and bioswale
hort-east-wing-garden.jpg | https://ag.purdue.edu/department/hla/facilities/_media/garden1.jpg (page https://ag.purdue.edu/department/hla/facilities/janick-garden.html) | Purdue University College of Agriculture | unknown (needs-clearance) | east wing from the Jules Janick garden (SE): tile hip roof, chimney, paired windows, garden beds, timber arbours
hort-garden-gate.jpg | https://ag.purdue.edu/department/hla/facilities/_media/garden2.jpg (page as above) | Purdue University College of Agriculture | unknown (needs-clearance) | brick gate piers with stone caps on the garden walk, pavilions behind
hort-garden-pavilions.jpg | https://ag.purdue.edu/department/hla/_media/gardenheader1.jpg (page https://ag.purdue.edu/department/hla/index.html) | Purdue University College of Agriculture | unknown (needs-clearance) | garden panorama: tile-roofed pavilions, timber screens, greenhouses behind
hort-courtyard-face.jpg | https://www.flickr.com/photos/45626861@N00/49581692501/ | jamesmeisler | all rights reserved (needs-clearance) | courtyard (south) face of HORT: brick, black windows with stone sills, downpipe, tile roof edge, benches and beds
hgrh-headhouse.jpg | https://www.flickr.com/photos/97578613@N08/39464743994/ | David441491 | CC BY-NC-ND 2.0 | greenhouse head house behind HORT: dark brick, clay-tile hip roof, white arched triple window, double doors, glasshouse at left
hort-garden-pergola.jpg | https://www.flickr.com/photos/97578613@N08/39304836635/ | David441491 | CC BY-NC-ND 2.0 | garden paver court, timber pergola gate and bench
hgrh-headhouse-bench.jpg | https://www.flickr.com/photos/97578613@N08/39491582294/ | David441491 | CC BY-NC-ND 2.0 | head house wall, tile eave, bench and paver walk
```

### hovde (12 files, 3 needs-clearance)

```text
01.jpg	https://commons.wikimedia.org/wiki/File:Engineering_Fountain_Purdue_University_2016_01.jpg	Julian Herzog (Website)	CC BY 4.0	8816x4487
02.jpg	https://commons.wikimedia.org/wiki/File:Engineering_Fountain_Purdue_University_2016_02.jpg	Julian Herzog (Website)	CC BY 4.0	5374x3322
03.jpg	https://commons.wikimedia.org/wiki/File:Engineering_Fountain_Purdue_University_2016_03.jpg	Julian Herzog (Website)	CC BY 4.0	5968x3638
04.jpg	https://commons.wikimedia.org/wiki/File:Frederick_L_Hovde_Hall_of_Administration_Purdue_University_2016_01.jpg	Julian Herzog (Website)	CC BY 4.0	5780x3858
05.jpg	https://commons.wikimedia.org/wiki/File:Frederick_L_Hovde_Hall_of_Administration_Purdue_University_2016_02.jpg	Julian Herzog (Website)	CC BY 4.0	5672x3899
06.jpg	https://commons.wikimedia.org/wiki/File:Hovde_Hall_of_Administration_-_panoramio.jpg	Bohao Zhao	CC BY 3.0	4000x3000
07.jpg	https://commons.wikimedia.org/wiki/File:Purdue_HovdeHall.jpg	unknown	Public domain	800x600
21.jpg	https://commons.wikimedia.org/wiki/File:EngineeringMall.jpg	Tstuddud at English Wikipedia	Public domain	2560x1920
22.jpg	https://commons.wikimedia.org/wiki/File:Purdue_Egrfountain_jc.jpg	Geek404	CC BY-SA 3.0	2722x1814
23.jpg	https://www.flickr.com/photos/boilermakerwes/3608672633 (via Openverse f3e7415e; file https://live.staticflickr.com/3634/3608672633_a4ff5955d2_b.jpg)	boilermakerWes	CC BY-NC-ND 2.0 needs-clearance	porch doors
24.jpg	https://www.flickr.com/photos/boilermakerwes/3608649743 (via Openverse 40ed366c; file https://live.staticflickr.com/3635/3608649743_6d9149991a_b.jpg)	boilermakerWes	CC BY-NC-ND 2.0 needs-clearance	name plaque
# interior: no freely downloadable interior photos found (Wikimedia Commons, Openverse); Purdue archives returned 403/unreachable and were not bypassed. Interior is inferred from period practice and the exterior.
```

### knoy (17 files, 12 needs-clearance)

```text
entrance-court-spring.jpg	https://www.flickr.com/photos/boilermakerwes/3608675023/	boilermakerWes	CC BY-NC-ND 2.0	main entrance down the ramped walk with brick planter walls and black rails; KNOY HALL OF TECHNOLOGY on the canted brick band, redbud and maple, spring
entrance-snow.jpg	https://www.flickr.com/photos/boilermakerwes/3609465860/	boilermakerWes	CC BY-NC-ND 2.0	main entrance frontal in snow; recessed glazed doors under the lettered brick band, low brick walls with stone coping, rails
distant-snow-lawn.jpg	https://www.flickr.com/photos/boilermakerwes/3608643465/	boilermakerWes	CC BY-NC-ND 2.0	distant view across the lawn and black iron fence in snowfall, stepped ribbon-window floors behind trees (likely from N Grant St / Northwestern Ave side)
tower-ribbon-windows-autumn.jpg	https://www.flickr.com/photos/46322885@N00/65322569/	BoilerMap	needs-clearance	tall brick block corner with three ribbon-window bands and plain brick stair tower, evergreens, walk; older building at right
entrance-court-flag.jpg	https://www.flickr.com/photos/46322885@N00/65325217/	BoilerMap	needs-clearance	entrance court with flagpole above the low wing, stepped upper block at left, lettering under trees
lettering-sloped-fascia.jpg	https://www.flickr.com/photos/sarbruis/1131090653/	sarbruis	needs-clearance	close-up of KNOY HALL OF TECHNOLOGY aluminium letters on the brick band; stepped parapets with stone coping above
entrance-court-walk.jpg	https://www.flickr.com/photos/sarbruis/1131922338/	sarbruis	needs-clearance	walk into the entrance court; upper block with long ribbon window, angled sloped-brick wing at right
corner-side-door.jpg	https://www.flickr.com/photos/46322885@N00/69087768/	BoilerMap	needs-clearance	plain brick corner with ribbon windows and a secondary door, concrete ramp and block benches (secondary/side entrance)
alley-nuclear-eng.jpg	https://www.flickr.com/photos/46322885@N00/65322312/	BoilerMap	needs-clearance	narrow walk between Knoy (right, tall brick with narrow windows and stair) and the older Nuclear Engineering Building (left); cupola beyond
entrance-lettering-canted.jpg	https://www.flickr.com/photos/shlake/4757037379/	shlake	needs-clearance	canted brick band with lettering over the recessed entrance, planters and rail, from low angle
sloped-wall-detail.jpg	https://www.flickr.com/photos/26329029@N06/27185116045/	artistmac	CC BY-SA 2.0	sloped brick roof/wall planes meeting at an angle, ribbon window strip; brick texture detail
entrance-stepped-facade.jpg	https://www.flickr.com/photos/26329029@N06/27151870146/	artistmac	CC BY-SA 2.0	main entrance frontal; stepped setbacks, stone-coped sloped band with lettering, red Japanese maples
aerial-oblique-2009.jpg	https://www.flickr.com/photos/techpurdue/52386847923/	Purdue Polytechnic	needs-clearance	2009 oblique aerial over campus, autumn (titled Knoy-aerial); Knoy among the brick blocks in the lower middle
aerial-oblique-2009-wide.jpg	https://www.flickr.com/photos/techpurdue/52386709593/	Purdue Polytechnic	needs-clearance	wider version of the same 2009 aerial; Bell Tower and Ross-Ade area visible for orientation
distant-street-monument.jpg	https://www.flickr.com/photos/46322885@N00/65323952/	BoilerMap	needs-clearance	from across the street (N Grant St / Northwestern Ave); brick monument sign, iron fence, flag, building behind autumn trees
distant-street-flag.jpg	https://www.flickr.com/photos/46322885@N00/64954988/	BoilerMap	needs-clearance	from across the street; long low dark-brick facade with ribbon windows, raised blocks, flagpole, traffic light at the corner
aerial-esri.jpg	https://services.arcgisonline.com/arcgis/rest/services/World_Imagery/MapServer	Esri World Imagery (Maxar et al.), via reference/alt/tools/aerial.py	needs-clearance	vertical aerial, game x 150..380, z -180..50 at 4 px/m, 50 m grid; north up; imagery offset ~10-15 m from OSM
```

### kozuch (1 files, 1 needs-clearance)

```text
ps-mollenkopf-p00.jpg | https://purduesports.com/facilities/mollenkopf-athletic-center | Purdue Athletics | needs-clearance
```

### krach (7 files, 6 needs-clearance)

```text
# Krach Leadership Center (OSM way/327303064). Reference only. Photos (c) Scott Pease / Sasaki — needs-clearance.
# page: https://www.sasaki.com/projects/purdue-university-krach-leadership-center/
sasaki-krach-corner.jpg	https://www.sasaki.com/wp-content/uploads/2019/10/01-Krach_CornerView_2014_8789-1800x1200.jpg	Sasaki (photo Scott Pease)	needs-clearance
sasaki-krach-stair.jpg	https://www.sasaki.com/wp-content/uploads/2019/10/02-HR_FrontStair2014_8935-1800x1200.jpg	Sasaki (photo Scott Pease)	needs-clearance
sasaki-3rd-street.jpg	https://www.sasaki.com/wp-content/uploads/2019/10/01-3rdStreetBand_2014_8833-1800x1200.jpg	Sasaki (photo Scott Pease)	needs-clearance
sasaki-krach-windsor-view.jpg	https://www.sasaki.com/wp-content/uploads/2019/10/11-Krach_WindsorView_2014_8709-1800x1200.jpg	Sasaki (photo Scott Pease)	needs-clearance
sasaki-krach-lobby.jpg	https://www.sasaki.com/wp-content/uploads/2019/10/03-HR_Krach_1stFloorMainLobby_9411-1800x1200.jpg	Sasaki (photo Scott Pease)	needs-clearance
```

### krannert (8 files, 6 needs-clearance)

```text
01.jpg	https://commons.wikimedia.org/wiki/File:Krannert_School_of_Management.JPG	Amerique	CC BY 3.0	2592x1944
02.jpg	https://commons.wikimedia.org/wiki/File:Purdue_5.JPG	User:Deepak	CC BY-SA 3.0	640x480
w677f3901.jpg	https://localist-images.azureedge.net/photos/40101317098323/card@2x/622c33e3e979f733293770d758224a878f119e45.jpg (page https://events.purdue.edu/krannert_building)	Purdue University	needs-clearance (reference only)
v4ccce43a.jpg	https://business.purdue.edu/academics/images/daniels-square.webp (page https://business.purdue.edu/academics/)	Purdue University	needs-clearance (reference only)
w5edbe7a2.jpg	https://images-intl.prod.aws.idp-connect.com/commimg/myhotcourses/institution/CH/myhc_339484.jpg (page hotcoursesabroad.com Daniels School)	unknown	needs-clearance (reference only)
wb6a06a25.jpg	https://www.purdue.edu/uns/images/+2007/krannert-skywalk.jpg (page https://www.purdue.edu/uns/x/2007b/070925CosierAnniversary.html)	Purdue University News Service	needs-clearance (reference only)
f64955171.jpg	https://www.flickr.com/photos/46322885@N00/64955171/	46322885@N00	All rights reserved, needs-clearance (reference only)
w0e7b3379.jpg	https://mbagradschools.com/wp-content/uploads/2024/02/Krannert-School-of-Management-at-Purdue-University-building.jpg	mbagradschools.com	needs-clearance (reference only)
```

### lambert (3 files, 2 needs-clearance)

```text
commons-lambert-01.jpg | https://commons.wikimedia.org/wiki/File:Purdue_fieldhouse_and_gymnasium,_Purdue_University,_West_Lafayette,_Indiana_(77515).jpg | Tichnor Brothers, Publisher | Public domain
ps-lambert-p00.jpg | https://purduesports.com/facilities/lambert-fieldhouse | Purdue Athletics | needs-clearance
ps-lambert-p01.jpg | https://purduesports.com/facilities/lambert-fieldhouse | Purdue Athletics | needs-clearance
```

### lambertus (7 files, 7 needs-clearance)

```text
ennead-front.jpg	https://ennead.com/work/purdue-university-dudley-and-lambertus-hall/ (image https://ennead.com/wp-content/uploads/2023/05/Ennead-1922-Purdue-Gateway-01-FinalExtPhoto-0007_medium-1-1024x767.jpg)	Ennead Architects	unknown (needs-clearance)
bsa-n307.jpg	https://www.bsadesign.com/project/dudley-hall-and-lambertus-hall/ (image https://www.bsadesign.com/wp-content/uploads/2022/12/03590127_01A_N307_websitefull.jpg)	BSA LifeStructures	unknown (needs-clearance)
bsa-n313.jpg	https://www.bsadesign.com/project/dudley-hall-and-lambertus-hall/ (image https://www.bsadesign.com/wp-content/uploads/2022/12/03590127_01A_N313_large-scaled.jpg)	BSA LifeStructures	unknown (needs-clearance)
brickworks-gateway-render.jpg	https://www.brickworkssupply.com/inspiration-resources/articles/purdue-university-dudley-hall-lambertus-hall (image https://www.brickworkssupply.com/sites/default/files/migration/brickworks_media/Media/hdvjywg1/1021-gatewaycomplex-a.jpeg)	Brickworks Supply	unknown (needs-clearance)
brickworks-brick.jpg	https://www.brickworkssupply.com/inspiration-resources/articles/purdue-university-dudley-hall-lambertus-hall (image https://www.brickworkssupply.com/sites/default/files/styles/bw_1300/public/migration/brickworks_media/Media/b1sp1ayc/160m.jpg?itok=Fvrsp0-y)	Brickworks Supply	unknown (needs-clearance)
purdue-dedication.jpg	https://www.purdue.edu/newsroom/archive/purduetoday/releases/2023/Q2/dudley-and-lambertus-halls-dedication-set-for-today.html (image https://www.purdue.edu/uns/images/2023/pt-dudley-lambertus-800x450.jpg)	Purdue University	unknown (needs-clearance)
aerial-esri.jpg	Esri World Imagery (Esri, Maxar, Earthstar Geographics) via reference/alt/tools/aerial.py	Esri	reference only (needs-clearance)
```

### lawson (1 files, 0 needs-clearance)

```text
commons-Lawson-Computer-Science-Building.jpg | https://commons.wikimedia.org/wiki/File:Lawson_Computer_Science_Building.jpg | Moon motif | CC BY-SA 4.0 | 2023-02-26 | 4032x3024
```

### lilly (10 files, 9 needs-clearance)

```text
l8ade1217.jpg	https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/a/d1/ad167314-1c27-11e8-af9b-07d5a9732e0b/5a960768cd213.image.jpg (page https://www.purdueexponent.org/campus/general_news/life-sciences-cancer-research-state-lawmakers-purdue-northwest-west-lafayette-fort-wayne/article_5bf35aca-5f13-11ef-8698-07a3ddc0e48f.html)	unknown	needs-clearance (reference only)
l8d13b76f.jpg	https://assets.change.org/photos/4/ap/lc/msaPlCPWnmVJEum-1600x900-noPad.jpg?1491586556 (page https://www.change.org/p/mitch-daniels-president-make-lilly-hall-great-again)	unknown	needs-clearance (reference only)
l1324ee2f.jpg	https://catholicscientists.org/content/uploads/2024/04/2017-04-13.jpg (page https://catholicscientists.org/event/lecture-on-april-9-2024-at-purdue-university-in-west-lafayette-in/)	unknown	needs-clearance (reference only)
l0533591a.jpg	https://ag.purdue.edu/department/agry/_media/lilly-hall-800x533.jpg (page https://ag.purdue.edu/news/department/agry/2023/12/agronomy-looking-back-2023.html)	unknown	needs-clearance (reference only)
l53a70738.jpg	https://localist-images.azureedge.net/photos/40101321425101/card@2x/664571f3c366ffcf70b6e10249618059f4578f2c.jpg (page https://events.purdue.edu/lilly_hall_of_life_sciences)	unknown	needs-clearance (reference only)
l7e48c348.jpg	https://i.etsystatic.com/6165452/r/il/d6f87f/3838444701/il_1080xN.3838444701_bd9q.jpg (page https://www.etsy.com/listing/1196694164/lilly-hall-purdue-university-west)	unknown	needs-clearance (reference only)
interior/i01-lecture-hall-en106.jpg	https://live.staticflickr.com/4013/4357006535_1682ab6478_b.jpg	https://www.flickr.com/photos/english106/4357006535/ (English106, tags "lilly, lecture, desks")	CC BY 2.0 (credit: English106 on Flickr)	tiered lecture hall: tan split-face block, dark acoustic grid with 2x4 troffers, oak modesty panels, continuous laminate tables, black swivel chairs, concrete steps
interior/i02-basement-corridor-dashdrum.jpg	https://live.staticflickr.com/3399/3293175922_5f9e502088_b.jpg	https://www.flickr.com/photos/dashdrum/3293175922/ (dashdrum, "Long Walk")	All rights reserved (needs-clearance)	basement corridor: cream walls, oak doors with louvres and vision panels, oak-framed cork boards, off-white VCT, 2x4 lay-in ceiling, EXIT sign
interior/i03-lily1105-seating-chart.jpg	https://www.purdue.edu/registrar/wp-content/uploads/2026/05/LILY_1105-scaled-e1793024676551-1024x966.jpg	https://www.purdue.edu/registrar/faculty-staff/scheduling/seating-charts/lily-1105/ (Purdue Registrar)	unknown (needs-clearance)	LILY 1105 seating chart: 446 seats, tiered table rows, two banks and aisles
interior/i04-lily-g126-seating-chart.jpg	(Purdue Registrar seating chart image)	https://www.purdue.edu/registrar/faculty-staff/scheduling/seating-charts/lily-g126/ (Purdue Registrar)	unknown (needs-clearance)	LILY G126 seating chart (secondary reference)
```

### lilly interior (W2, Dec 2026): `reference/hifi-v2/interiors/lilly/` and `packages/saltline/public/campus/hifi/lilly/int-*`

```text
file	source URL	author	licence	what
reference/hifi-v2/interiors/lilly/ow-lobby-0.jpg	https://hmdp-officeworks.nyc3.cdn.digitaloceanspaces.com/production/primaryImages/_1200x630_crop_center-center_82_none/PULilly-primary.jpg (page https://officeworks.net/projects/purdue-lilly-hall)	OfficeWorks	unknown (needs-clearance)	lobby south wall: walnut, Wolter mural, marble dado, benches (the matched pose)
reference/hifi-v2/interiors/lilly/ow-lobby-1.jpg	https://hmdp-officeworks.nyc3.cdn.digitaloceanspaces.com/production/primaryImages/_1600x1067_crop_center-center_82_line/PULilly-1.jpg (same page)	OfficeWorks	unknown (needs-clearance)	lobby along the storefront, cove, downlights
reference/hifi-v2/interiors/lilly/ow-lobby-2.jpg	https://hmdp-officeworks.nyc3.cdn.digitaloceanspaces.com/production/primaryImages/_1600x1067_crop_center-center_82_line/PULilly-2.jpg (same page)	OfficeWorks	unknown (needs-clearance)	lobby end: stair-hall glass screen, frieze, ELEVATOR sign, verde columns
reference/hifi-v2/interiors/lilly/ow-lobby-3.jpg	https://hmdp-officeworks.nyc3.cdn.digitaloceanspaces.com/production/primaryImages/_1600x1067_crop_center-center_82_line/PULilly-3.jpg (same page)	OfficeWorks	unknown (needs-clearance)	bench units, tile grid with brass strips
reference/hifi-v2/interiors/lilly/i01..i04	copies of reference/alt/lilly/interior/i01..i04 (above)	see above	see above	lecture hall, corridor, seating charts
packages/saltline/public/campus/hifi/lilly/int-marble.jpg	https://ambientcg.com/view?id=Marble009 (retoned dark verde, 512 px)	ambientCG (Lennart Demes)	CC0	lobby columns, dado, pilasters
packages/saltline/public/campus/hifi/lilly/int-walnut.jpg	https://ambientcg.com/view?id=Wood066 (retoned walnut, 512 px)	ambientCG (Lennart Demes)	CC0	the lobby's south wall panelling
packages/saltline/public/campus/hifi/lilly/int-mural.png	traced from ow-lobby-0.jpg by reference/hifi-v2/interiors/lilly/make-mural.py (1024 x 192 alpha decal)	derived from an OfficeWorks photo; artwork by Adolph Wolter	needs-clearance	the aluminium relief mural over the dado
```

### lynn (8 files, 7 needs-clearance)

```text
file | source URL | author | licence | what | size
lynn-north-entrance.jpg | https://collections.lib.purdue.edu/campus/images/buildings/136-charles-j-lynn-hall-of-veterinary-medicine.jpeg (page https://collections.lib.purdue.edu/campus/buildings/136) | Purdue University Libraries, Archives & Special Collections (Campus Facilities and Buildings Historic Database) | needs-clearance (all rights reserved) | Lynn Hall north face on Harrison St: windowless brick block, raised main entrance, 2-storey ribbon-window wing, "School of Veterinary Medicine" sign | 900x563
vpth-ne.jpg | https://collections.lib.purdue.edu/campus/images/buildings/60-veterinary-pathology-building.jpeg | Purdue University Libraries, ASC | needs-clearance | Veterinary Pathology Building (1916): dark red brick, stone key blocks, hip roof with white soffit, arched-window parapet bay, chimneys, brick ramp walls | 900x564
addl-entrance.jpg | https://collections.lib.purdue.edu/campus/images/buildings/72-animal-disease-diagnostic-laboratory.jpeg | Purdue University Libraries, ASC | needs-clearance | ADDL (1991) entrance: brown brick, ribbon window pairs, stone band, entry porch with brown standing-seam hip roof | 900x511
brunner-entrance-plaza.jpg | https://www.flad.com/content/images/purdue-veterinary-medical-hospital-complex_1.jpg (page https://www.flad.com/work/?page=purdue-veterinary-medical-hospital-complex) | Flad Architects (photographer uncredited) | needs-clearance | Brunner hospital: hip-roofed entrance pavilion, brick + limestone, entrance plaza with brick walks and beds | 900x593
brunner-link.jpg | https://www.flad.com/content/images/purdue-veterinary-medical-hospital-complex_2.jpg | Flad Architects | needs-clearance | Brunner: two hip-roof blocks joined by a glass curtain-wall link, window rhythm, deep dark eaves | 900x593
brunner-corner-dusk.jpg | https://www.pepperconstruction.com/sites/default/files/images/96a9119.jpg (page https://www.pepperconstruction.com/project/purdue-university-veterinary-medicine-teaching-hospitals) | Pepper Construction (photographer uncredited) | needs-clearance | Brunner corner: limestone base/bands, tall 2-storey brick, red tile hip roof, lamp posts | 900x600
brunner-entrance-b-aerial.jpg | https://www.pepperconstruction.com/sites/default/files/images/dji_0570.jpg | Pepper Construction | needs-clearance | Brunner west front from the drone: Entrance B pavilion, limestone ground floor, Emergency entrance, parking, memorial garden | 900x600
```

### mackey (29 files, 26 needs-clearance)

```text
commons-mackey-01.jpg | https://commons.wikimedia.org/wiki/File:Mackey_Arena_Purdue_University_2016_01.jpg | Julian Herzog (Website) | CC BY 4.0
commons-mackey-02.jpg | https://commons.wikimedia.org/wiki/File:Mackey_Arena_Purdue_University_2016_02.jpg | Julian Herzog (Website) | CC BY 4.0
commons-mackey-04.jpg | https://commons.wikimedia.org/wiki/File:MackeyA.jpg | Family guy85 at English Wikipedia | Public domain
ps-holloway-p00.jpg | https://purduesports.com/facilities/holloway-gymnasium | Purdue Athletics | needs-clearance
ps-mackey-p00.jpg | https://purduesports.com/facilities/mackey-arena | Purdue Athletics | needs-clearance
ps-mackey-p01.jpg | https://purduesports.com/facilities/mackey-arena | Purdue Athletics | needs-clearance
ps-mackey-p02.jpg | https://purduesports.com/facilities/mackey-arena | Purdue Athletics | needs-clearance
ps-mackey-p03.jpg | https://purduesports.com/facilities/mackey-arena | Purdue Athletics | needs-clearance
ps-mackey-p04.jpg | https://purduesports.com/facilities/mackey-arena | Purdue Athletics | needs-clearance
ps-mackey-p05.jpg | https://purduesports.com/facilities/mackey-arena | Purdue Athletics | needs-clearance
ps-mackey-p06.jpg | https://purduesports.com/facilities/mackey-arena | Purdue Athletics | needs-clearance
ps-mackey-p07.jpg | https://purduesports.com/facilities/mackey-arena | Purdue Athletics | needs-clearance
ps-mackey-p08.jpg | https://purduesports.com/facilities/mackey-arena | Purdue Athletics | needs-clearance
ps-mackey-p09.jpg | https://purduesports.com/facilities/mackey-arena | Purdue Athletics | needs-clearance
ps-mackey-p10.jpg | https://purduesports.com/facilities/mackey-arena | Purdue Athletics | needs-clearance
ps-mackey-p11.jpg | https://purduesports.com/facilities/mackey-arena | Purdue Athletics | needs-clearance
ps-mackey-p12.jpg | https://purduesports.com/facilities/mackey-arena | Purdue Athletics | needs-clearance
ps-mackey-p13.jpg | https://purduesports.com/facilities/mackey-arena | Purdue Athletics | needs-clearance
ps-mackey-p14.jpg | https://purduesports.com/facilities/mackey-arena | Purdue Athletics | needs-clearance
ps-mackey-p15.jpg | https://purduesports.com/facilities/mackey-arena | Purdue Athletics | needs-clearance
ps-mackey-p16.jpg | https://purduesports.com/facilities/mackey-arena | Purdue Athletics | needs-clearance
ps-mackey-p17.jpg | https://purduesports.com/facilities/mackey-arena | Purdue Athletics | needs-clearance
ps-mackey-p18.jpg | https://purduesports.com/facilities/mackey-arena | Purdue Athletics | needs-clearance
ps-mackey-p19.jpg | https://purduesports.com/facilities/mackey-arena | Purdue Athletics | needs-clearance
ps-mackey-p20.jpg | https://purduesports.com/facilities/mackey-arena | Purdue Athletics | needs-clearance
ps-mackey-p21.jpg | https://purduesports.com/facilities/mackey-arena | Purdue Athletics | needs-clearance
ps-mackey-p22.jpg | https://purduesports.com/facilities/mackey-arena | Purdue Athletics | needs-clearance
ps-mackey-p23.jpg | https://purduesports.com/facilities/mackey-arena | Purdue Athletics | needs-clearance
ps-mackey-p24.jpg | https://purduesports.com/facilities/mackey-arena | Purdue Athletics | needs-clearance
```

### marriott (2 files, 2 needs-clearance)

```text
cso-08-exterior.jpg	https://www.csoinc.net/projects/marriott-hall/ (image https://www.csoinc.net/wp-content/uploads/2026/02/08_Marriott_Hall.jpg)	CSO Architects	unknown (needs-clearance)
aerial-esri.jpg	Esri World Imagery (Esri, Maxar, Earthstar Geographics) via reference/alt/tools/aerial.py	Esri	reference only (needs-clearance)
```

### math (16 files, 10 needs-clearance)

```text
file	page URL	author	licence	note
01-ne-east-north-faces-entrance.jpg	https://collections.lib.purdue.edu/campus/buildings/64	Purdue University Libraries	needs-clearance	from NE looking SW: east face (left), north end face with corner punched column (right), stone NE lobby, glass entrance in connector under light canopy, curved north-wing lecture hall at right
02-east-face-full-elevation-plaza.jpg	https://www.flickr.com/photos/68533579@N00/8247982/	walindsey (Flickr)	needs-clearance (All Rights Reserved)	frontal east long face from the plaza: 5 V-notch strip pairs, punched column near each end, ledge + attic panel band, pilotis
03-west-face-university-st-snow.jpg	unknown Flickr page (copied from reference/hifi-v2/exteriors/math)	unknown	needs-clearance	west long face from University St in snow, penthouse visible, symmetric 5-notch face
04-canopy-strips-closeup.jpg	https://www.flickr.com/photos/75458615@N05/17384407901/	Rob Slaven. (Flickr)	CC BY-NC-SA 2.0	canopy fascia with V-notches, strip pairs in brick V-notches, east face looking up
05-undercroft-pilotis.jpg	https://www.flickr.com/photos/68533579@N00/133496397/	walindsey (Flickr)	needs-clearance (All Rights Reserved)	undercroft through-passage: square concrete columns, soffit with downlights, dark red brick paving
06-east-face-pilotis-planters.jpg	https://www.flickr.com/photos/68533579@N00/8247983/	walindsey (Flickr)	needs-clearance (All Rights Reserved)	east face base: pilotis, canopy, brick planters with stone caps on the plaza
07-elevated-penthouse.jpg	https://www.flickr.com/photos/9280188@N04/4062109632/	JFeister (Flickr)	needs-clearance (All Rights Reserved)	elevated view from the south-west: roof, attic band, brick penthouse with louvres
08-elevated-with-beering.jpg	https://www.flickr.com/photos/9280188@N04/4066780490/	JFeister (Flickr)	needs-clearance (All Rights Reserved)	elevated view with Beering Hall, tower massing and low wings
09-snow-street-penthouse.jpg	https://www.flickr.com/photos/21881956@N05/11612764305/	vaxomatic (Flickr)	CC BY 2.0	tower top in snow with penthouse and coping
10-corner-evening-bikes.jpg	https://www.flickr.com/photos/21881956@N05/21005234994/	vaxomatic (Flickr)	CC BY 2.0	corner at evening: end-face punched windows, canopy, bike racks on the plaza
11-broad-face-evening.jpg	https://www.flickr.com/photos/21881956@N05/21005235484/	vaxomatic (Flickr)	CC BY 2.0	long face at eye level in evening light, lit strips
12-broad-face-plaza-neighbour.jpg	https://www.flickr.com/photos/82022259@N00/1131144281/	sarbruis (Flickr)	needs-clearance (All Rights Reserved)	long face from the plaza with the curved brick north wing
13-canopy-soffit-bw.jpg	https://www.flickr.com/photos/25238129@N05/15099381431/	mat231 (Flickr)	needs-clearance (All Rights Reserved)	canopy soffit and fascia detail, black and white
14-low-angle-corner-evening.jpg	https://www.flickr.com/photos/21881956@N05/21637001291/	vaxomatic (Flickr)	CC BY 2.0	low-angle corner looking up, bookend brick, coping
aerial-esri.jpg	https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer	Esri, Maxar, Earthstar Geographics	needs-clearance (Esri World Imagery terms)	z20 ortho, north up, world x -200..-90, z 60..200, 0.1135 m/px
```

### matthews (17 files, 10 needs-clearance)

```text
# file | page URL | image URL | author | licence
01-south-end-portico-facade.jpg | https://www.flickr.com/photos/99491151@N00/53920151835/ | https://live.staticflickr.com/65535/53920151835_0bedfaf3bc_k.jpg | courthouselover | all rights reserved (needs-clearance)
02-south-end-portico-archive.jpg | https://collections.lib.purdue.edu/campus/buildings/68 | https://collections.lib.purdue.edu/campus/images/buildings/68-mathews-hall.jpeg | Purdue University Archives and Special Collections | unknown (needs-clearance)
03-south-end-autumn.jpg | https://www.flickr.com/photos/46322885@N00/64959733/ | https://live.staticflickr.com/25/64959733_b44b1b6478_c.jpg | BoilerMap | all rights reserved (needs-clearance)
04-portico-closeup.jpg | https://www.flickr.com/photos/26329029@N06/26910345930/ | https://live.staticflickr.com/7432/26910345930_bd9dd2f58d_k.jpg | artistmac | CC BY-SA 2.0
05-west-facade-arched-entrance.jpg | https://www.flickr.com/photos/46322885@N00/64959440/ | https://live.staticflickr.com/34/64959440_96c0916ce2_c.jpg | BoilerMap | all rights reserved (needs-clearance)
06-arched-window-balustrade-detail.jpg | https://www.flickr.com/photos/88674757@N00/1538061200/ | https://live.staticflickr.com/2241/1538061200_5b4bae7dd5_k.jpg | Dan Cundiff | all rights reserved (needs-clearance); titled "Stone Hall" on Flickr but shows Matthews
07-east-facade-from-fountain.jpg | https://www.flickr.com/photos/48076494@N03/52960416347/ | https://live.staticflickr.com/65535/52960416347_d4f596e3c4_k.jpg | Bob Bohmer | all rights reserved (needs-clearance)
08-east-facade-from-fountain-2.jpg | https://www.flickr.com/photos/7611405@N08/1466398758/ | https://live.staticflickr.com/1028/1466398758_a361f130a5_c.jpg | gaieios | all rights reserved (needs-clearance)
09-east-facade-north-part-fountain.jpg | https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_11.jpg | https://upload.wikimedia.org/wikipedia/commons/thumb/c/cb/Purdue_University%2C_West_Lafayette%2C_Indiana%2C_Estados_Unidos%2C_2012-10-15%2C_DD_11.jpg/1920px-Purdue_University%2C_West_Lafayette%2C_Indiana%2C_Estados_Unidos%2C_2012-10-15%2C_DD_11.jpg | Diego Delso | CC BY-SA 3.0
10-east-facade-north-corner-fountain.jpg | https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_12.jpg | https://upload.wikimedia.org/wikipedia/commons/thumb/5/55/Purdue_University%2C_West_Lafayette%2C_Indiana%2C_Estados_Unidos%2C_2012-10-15%2C_DD_12.jpg/1920px-Purdue_University%2C_West_Lafayette%2C_Indiana%2C_Estados_Unidos%2C_2012-10-15%2C_DD_12.jpg | Diego Delso | CC BY-SA 3.0
11-east-facade-fountain-ellis1.jpg | https://www.flickr.com/photos/97578613@N08/13189932723/ | https://live.staticflickr.com/7441/13189932723_87986b6d14_k.jpg | David Ellis | CC BY-NC-ND 2.0 (needs-clearance)
12-east-facade-fountain-ellis3.jpg | https://www.flickr.com/photos/97578613@N08/13189817115/ | https://live.staticflickr.com/2166/13189817115_63892f61f0_k.jpg | David Ellis | CC BY-NC-ND 2.0 (needs-clearance)
13-plaza-matthews-right-stone-left.jpg | https://www.flickr.com/photos/97578613@N08/13190112874/ | https://live.staticflickr.com/3701/13190112874_a51bb4c01a_k.jpg | David Ellis | CC BY-NC-ND 2.0 (needs-clearance)
14-east-facade-north-end-from-se.jpg | https://www.flickr.com/photos/26329029@N06/26910350740/ | https://live.staticflickr.com/7702/26910350740_a4484f1593_k.jpg | artistmac | CC BY-SA 2.0
15-postcard-1930s-long-facade.jpg | https://commons.wikimedia.org/wiki/File:Home_economics_building,_Purdue_University,_West_Lafayette,_Indiana_(77511).jpg | https://upload.wikimedia.org/wikipedia/commons/thumb/d/dc/Home_economics_building%2C_Purdue_University%2C_West_Lafayette%2C_Indiana_%2877511%29.jpg/1920px-Home_economics_building%2C_Purdue_University%2C_West_Lafayette%2C_Indiana_%2877511%29.jpg | Tichnor Brothers (publisher), Boston Public Library | public domain
16-rendering-1922-end-facade.jpg | https://commons.wikimedia.org/wiki/File:Purdue_debris_(1922)_(14777179294).jpg | https://upload.wikimedia.org/wikipedia/commons/thumb/5/58/Purdue_debris_%281922%29_%2814777179294%29.jpg/1920px-Purdue_debris_%281922%29_%2814777179294%29.jpg | Internet Archive Book Images (Purdue Debris yearbook 1922) | no known copyright restrictions
```

### mccutcheon (19 files, 18 needs-clearance)

```text
01-overview-sign-screenwall.jpg | https://www.housing.purdue.edu/my-housing/options/residence-halls/mccutcheon.html | https://www.housing.purdue.edu/images/_hero/mccutcheon-exterior.jpg | Purdue University Residences | unknown (needs-clearance) | McCUTCHEON HALL letters (superscript c) on brick above limestone-clad base, screen-wall commons running left, steel-framed rooftop penthouse, second wing with side door at left, crabapple blossom
02-wing-full-longside-2018.jpg | https://www.purdueexponent.org/campus/2-28-18-mccutcheon-hall/image_0125d490-1cd7-11e8-b77e-f3d11cee3b34.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/0/12/0125d490-1cd7-11e8-b77e-f3d11cee3b34/5a972d8fbb846.image.jpg | Purdue Exponent staff (2/28/2018) | unknown (needs-clearance) | Best massing shot: whole 8-storey wing, end wall with sign + one corner strip, long side with ~13 continuous vertical blue window/spandrel strips, stone base band, flat roof with thin metal coping
03-corner-sign-2009.jpg | https://www.flickr.com/photos/36607954@N05/3608663073/ | https://live.staticflickr.com/3299/3608663073_708c72d356_k.jpg | Wes Jackson (boilermakerWes), 2009-05-09 | CC BY-NC-ND 2.0 | Corner of 8-storey wing with sign, vertical window strips, limestone base; geotag 40.425466,-86.927642
04-sign-screenwall-penthouse-2015.jpg | https://www.flickr.com/photos/149333630@N07/34850404282/ | https://live.staticflickr.com/4247/34850404282_09bc97dc1f_k.jpg | Purdue Student Life, 2015-05-13 | All Rights Reserved (needs-clearance) | Wing end with McCUTCHEON HALL letters, tall blue window strip, stone base, screen-block commons and steel-frame penthouse behind, red fire hydrant, shrubs
05-main-entrance-steps-2015.jpg | https://www.flickr.com/photos/149333630@N07/34881272631/ | https://live.staticflickr.com/4249/34881272631_2972cb7a10_k.jpg | Purdue Student Life, 2015-05-13 | All Rights Reserved (needs-clearance) | Recessed main entrance: wide concrete steps with 2 stainless handrails, glass storefront doors, smooth limestone panel walls, screen-block wall at left, flat fascia, raised planters, brick wing corner with stone base at right. Probably McCutcheon (shot 11 min after DSC_0056 sign photo; Harrison's entrance is identical)
06-entrance-wing-end-2022.jpg | https://www.purdueexponent.org/campus/police-chief-wiete-talks-to-media-5/image_d73deefc-44c1-11ed-9b10-ef3af722d9a9.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/d/73/d73deefc-44c1-11ed-9b10-ef3af722d9a9/633da1bcda2d6.image.jpg | Purdue Exponent staff (10/5/2022) | unknown (needs-clearance) | Entrance plaza + glazed entrance pavilion at left, wing end wall with sign and corner strips, Purdue West apartments in background (people in foreground)
07-wing-service-building-2022.jpg | https://www.purdueexponent.org/campus/10-5-22-mccutcheon-purdue-police/image_d5153644-44a8-11ed-85f1-17cd373c1eff.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/d/51/d5153644-44a8-11ed-85f1-17cd373c1eff/633d781e40f7b.image.jpg | Purdue Exponent staff (10/5/2022) | unknown (needs-clearance) | Wing in warm light with vertical strips, rooftop penthouse frame, adjacent low 1-storey brick block with precast coping and square windows, parking lot (police car foreground)
08-sign-autumn-2021.jpg | https://www.flickr.com/photos/149333630@N07/51931451502/ | https://live.staticflickr.com/65535/51931451502_138969cafb_k.jpg | Purdue Student Life, 2021-11-03 | All Rights Reserved (needs-clearance) | Wing end wall with McCUTCHEON HALL letters, window strip, stone base, hedge, autumn tree (student foreground)
09-silhouette-two-wings-2020.jpg | https://www.purdueexponent.org/campus/11-7-20-daily-photo-sunset-at-mccutcheon/image_05fe319c-220b-11eb-b1b3-f3fc13f41cb2.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/0/5f/05fe319c-220b-11eb-b1b3-f3fc13f41cb2/5fa865ce89d34.image.jpg | Purdue Exponent staff (11/7/2020) | unknown (needs-clearance) | Sunset silhouette: the two 8-storey wings left and right with the low commons between; profile of roof penthouses
10-archival-2004-welcome-sign.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/2768 | https://earchives.lib.purdue.edu/iiif/2/pbuildings:2768/full/!1600,1600/0/default.jpg | Purdue University Libraries, Archives and Special Collections / University News Service, 2004-07-06 | Purdue archives, rights unknown (needs-clearance) | 2004: blue 'WELCOME TO McCUTCHEON HALL' post sign, wing long side with vertical strips, screen-wall commons at right, walks and lawn (e-Archives 1134 is the same image)
11-archival-aerial-front-1960s.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/831 | https://earchives.lib.purdue.edu/iiif/2/pbuildings:831/full/!1600,1600/0/default.jpg | Purdue University Libraries, Archives and Special Collections, undated (c.1963) | Copyright Purdue University Libraries, all rights reserved (needs-clearance) | Aerial: H plan - two 8-storey wings end-on at left/right, long low commons between with glazed front and canopy, ramps/steps, rooftop penthouses on wings, parking along road, tennis courts behind
12-archival-aerial-oblique-1960s.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/830 | https://earchives.lib.purdue.edu/iiif/2/pbuildings:830/full/!1600,1600/0/default.jpg | Purdue University Libraries, Archives and Special Collections, undated (c.1963) | Copyright Purdue University Libraries, all rights reserved (needs-clearance) | Oblique aerial: both wings and commons, flat roofs, courtyards, surrounding streets and lots; other residence halls behind
13-archival-wing-end-street-1960s.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/832 | https://earchives.lib.purdue.edu/iiif/2/pbuildings:832/full/!1600,1600/0/default.jpg | Purdue University Libraries, Archives and Special Collections, undated (c.1963-65) | Copyright Purdue University Libraries, all rights reserved (needs-clearance) | Street-level: wing end with a single vertical strip, long side with original punched windows, low commons with thin piers/fins, 1960s cars
14-archival-wings-commons-1960s.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/834 | https://earchives.lib.purdue.edu/iiif/2/pbuildings:834/full/!1600,1600/0/default.jpg | Purdue University Libraries, Archives and Special Collections, undated (c.1963-65) | Copyright Purdue University Libraries, all rights reserved (needs-clearance) | Both wings with commons between from across a lawn; shows original window pattern and rooftop boxes
15-archival-wide-1960s.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/828 | https://earchives.lib.purdue.edu/iiif/2/pbuildings:828/full/!1600,1600/0/default.jpg | Purdue University Libraries, Archives and Special Collections, undated (c.1963) | Copyright Purdue University Libraries, all rights reserved (needs-clearance) | Wide view of the long composition: wing, commons with colonnade-like front, second wing
16-archival-construction-1962.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/15 | https://earchives.lib.purdue.edu/iiif/2/pbuildings:15/full/!1600,1600/0/default.jpg | Purdue University Libraries, Archives and Special Collections, undated (construction c.1962) | Copyright Purdue University Libraries, all rights reserved (needs-clearance) | Under construction: both wings topped out, commons being built, open lawn
17-screen-block-detail-a.jpg | https://www.flickr.com/photos/18756314@N00/2486289323/ | https://live.staticflickr.com/3256/2486289323_dbf070b8d3_k.jpg | Casey A. Dexter (dexterca), 2007-11-13 | All Rights Reserved (needs-clearance) | Close-up of precast screen blocks (interlocking hooked/stepped units), brick wing edge and metal fascia at right. Found via 'McCutcheon Purdue' search but untagged: Harrison/McCutcheon-type screen
18-screen-block-detail-b.jpg | https://www.flickr.com/photos/18756314@N00/2486293161/ | https://live.staticflickr.com/3237/2486293161_4e66b44338_k.jpg | Casey A. Dexter (dexterca), 2007-11-13 | All Rights Reserved (needs-clearance) | Screen pattern head-on-ish with top fascia and brick pier; glazing visible behind (same series, building unverified)
19-screen-block-detail-c.jpg | https://www.flickr.com/photos/18756314@N00/2487108240/ | https://live.staticflickr.com/3110/2487108240_5e283a36b0_k.jpg | Casey A. Dexter (dexterca), 2007-11-13 | All Rights Reserved (needs-clearance) | Extreme close-up of screen block depth and profile; sandy buff precast with exposed fine aggregate (same series, building unverified)
```

### me (19 files, 0 needs-clearance)

```text
commons-EngineeringMall.jpg | https://commons.wikimedia.org/wiki/File:EngineeringMall.jpg | Tstuddud at English Wikipedia | Public domain | 16 September 2006 (o | 2560x1920
commons-Engineering-Fountain-Purdue-University-2016-01.jpg | https://commons.wikimedia.org/wiki/File:Engineering_Fountain_Purdue_University_2016_01.jpg | Julian Herzog (Website) | CC BY 4.0 | 2016-09-18 09:29:21 | 8816x4487
commons-Engineering-Fountain-Purdue-University-2016-02.jpg | https://commons.wikimedia.org/wiki/File:Engineering_Fountain_Purdue_University_2016_02.jpg | Julian Herzog (Website) | CC BY 4.0 | 2016-09-18 09:40:58 | 5374x3322
commons-Engineering-Fountain-Purdue-University-2016-03.jpg | https://commons.wikimedia.org/wiki/File:Engineering_Fountain_Purdue_University_2016_03.jpg | Julian Herzog (Website) | CC BY 4.0 | 2016-09-18 10:16:54 | 5968x3638
commons-Engineeringmallentrance.jpg | https://commons.wikimedia.org/wiki/File:Engineeringmallentrance.jpg | English106 | CC BY 2.0 | 2010-02-14 | 1024x515
commons-Mechanical-Engineering-Building-Purdue-University-West-Lafayette-Indiana-77514-.jpg | https://commons.wikimedia.org/wiki/File:Mechanical_Engineering_Building,_Purdue_University,_West_Lafayette,_Indiana_(77514).jpg | Tichnor Brothers, Publisher | Public domain | between circa 1930 a | 3365x2183
commons-PurdueCampus-2.jpg | https://commons.wikimedia.org/wiki/File:PurdueCampus_2.JPG | Hmcheng at Chinese Wikipedia | Public domain | 2003-08-02 | 640x480
commons-Purdue-Egrfountain-jc.jpg | https://commons.wikimedia.org/wiki/File:Purdue_Egrfountain_jc.jpg | Geek404 | CC BY-SA 3.0 | 2008-05-22 | 2722x1814
commons-Purdue-EngineeringFountain.jpg | https://commons.wikimedia.org/wiki/File:Purdue_EngineeringFountain.jpg |  | Public domain |  | 800x600
commons-Purdue-EngineeringMall.jpg | https://commons.wikimedia.org/wiki/File:Purdue_EngineeringMall.jpg |  | Public domain |  | 800x600
commons-Purdue-Engineering-Fountain-angle.jpg | https://commons.wikimedia.org/wiki/File:Purdue_Engineering_Fountain,_angle.JPG | Amerique | CC BY-SA 3.0 | 2009-07-18 | 2592x1944
commons-Purdue-Engineering-Fountain.jpg | https://commons.wikimedia.org/wiki/File:Purdue_Engineering_Fountain.JPG | Amerique | CC BY 3.0 | 2009-07-18 | 2484x1931
commons-Purdue-Engineering-Fountain-at-night.jpg | https://commons.wikimedia.org/wiki/File:Purdue_Engineering_Fountain_at_night.jpg | Jasari | Public domain | 2007-04-15 03:54 | 900x547
commons-Purdue-HovdeHall.jpg | https://commons.wikimedia.org/wiki/File:Purdue_HovdeHall.jpg |  | Public domain |  | 800x600
commons-Purdue-Mechanical-Engineering-Building.jpg | https://commons.wikimedia.org/wiki/File:Purdue_Mechanical_Engineering_Building.jpg | Alh225 | CC BY-SA 4.0 | 2024-06-20 | 5456x3632
commons-Purdue-University-West-Lafayette-Indiana-Estados-Unidos-2012-10-15-DD-19.jpg | https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_19.jpg | Diego Delso | CC BY-SA 3.0 | 2012-10-15 18:27:30 | 4680x2847
commons-Purdue-University-West-Lafayette-Indiana-Estados-Unidos-2012-10-15-DD-26.jpg | https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_26.jpg | Diego Delso | CC BY-SA 3.0 | 2012-10-15 18:50:31 | 5190x3447
commons-Purdue-University-West-Lafayette-Indiana-Estados-Unidos-2012-10-15-DD-27.jpg | https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_27.jpg | Diego Delso | CC BY-SA 3.0 | 2012-10-15 18:52:30 | 5116x2779
commons-Purdue-University-Engineering-Quad-Fountain.jpg | https://commons.wikimedia.org/wiki/File:Purdue_University_Engineering_Quad_Fountain.JPG | Chris Light at English Wikipedia | CC BY-SA 3.0 | 2005-04-01 | 640x480
```

### memorial-mall (8 files, 0 needs-clearance)

```text
commons-University_Hall_Purdue_University_2016_01.jpg | page https://commons.wikimedia.org/wiki/File:University_Hall_Purdue_University_2016_01.jpg | image https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b1/University_Hall_Purdue_University_2016_01.jpg/1920px-University_Hall_Purdue_University_2016_01.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail | author Julian Herzog | licence CC BY 4.0
commons-University_Hall_Purdue_University_2016_02.jpg | page https://commons.wikimedia.org/wiki/File:University_Hall_Purdue_University_2016_02.jpg | image https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bb/University_Hall_Purdue_University_2016_02.jpg/1920px-University_Hall_Purdue_University_2016_02.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail | author Julian Herzog | licence CC BY 4.0
commons-University_Hall_Purdue_University_2016_03.jpg | page https://commons.wikimedia.org/wiki/File:University_Hall_Purdue_University_2016_03.jpg | image https://thumb.wikimedia.org/wikipedia/commons/thumb/1/15/University_Hall_Purdue_University_2016_03.jpg/1920px-University_Hall_Purdue_University_2016_03.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail | author Julian Herzog | licence CC BY 4.0
commons-2816_px_-_University_Hall_Purdue_University_Fall_2006.jpg | page https://commons.wikimedia.org/wiki/File:2816_px_-_University_Hall_Purdue_University_Fall_2006.JPG | image https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cc/2816_px_-_University_Hall_Purdue_University_Fall_2006.JPG/1920px-2816_px_-_University_Hall_Purdue_University_Fall_2006.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail | author Abhijitsathe | licence CC BY 3.0
commons-Purdue_University_Hall_-_panoramio.jpg | page https://commons.wikimedia.org/wiki/File:Purdue_University_Hall_-_panoramio.jpg | image https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f5/Purdue_University_Hall_-_panoramio.jpg/1920px-Purdue_University_Hall_-_panoramio.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail | author Panoramio upload bot | licence CC BY 3.0
commons-Purdue_UniversityHall.jpg | page https://commons.wikimedia.org/wiki/File:Purdue_UniversityHall.jpg | image https://upload.wikimedia.org/wikipedia/commons/9/98/Purdue_UniversityHall.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled | author Yassie | licence Public domain
commons-John_purdue_grave.jpg | page https://commons.wikimedia.org/wiki/File:John_purdue_grave.jpg | image https://upload.wikimedia.org/wikipedia/commons/c/c6/John_purdue_grave.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled | author Nowimnthing | licence CC BY-SA 3.0
commons-Purdue_MainCampus.jpg | page https://commons.wikimedia.org/wiki/File:Purdue_MainCampus.jpg | image https://upload.wikimedia.org/wikipedia/commons/4/48/Purdue_MainCampus.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled | author Yassie | licence Public domain
```

### meredith (20 files, 17 needs-clearance)

```text
# Virginia C. Meredith Residence Hall (1952, 201 N Martin Jischke Dr). Working copies: max 1600 px, JPEG.
# Format: filename | source page URL | author | licence | what it shows + compass direction the camera looks
# Every file without CC0/CC BY is needs-clearance (owner to follow up, per AGENTS.md).
m-01-east-porch-court-exponent.jpg | https://www.purdueexponent.org/campus/new-dorms-to-be-influenced-by-existing-residences/article_377967e0-ce30-11e8-b55b-fba3ba11dd1c.html | Purdue Exponent (staff photo) | unknown, needs-clearance | Near-frontal view of the main front: the east face of the central core, with the porch, sign, angled NE wing (right) and SE wing (left), and the stair tower at the NE junction. Camera looks W from the east lawn. The best elevation reference.
m-02-east-porch-sign-stairtower-exponent.jpg | https://www.purdueexponent.org/campus/housing-purdue-transfer-portal-dorms-switching-mid-semester/article_070f9f6e-b260-11ef-a458-0bedc7149c74.html | Purdue Exponent (staff photo, 2024) | unknown, needs-clearance | Oblique view of the porch north end: "MEREDITH HALL" sign, steps with rails, canopy posts, the stair tower with its tall light precast panel, and the NE wing. Camera looks NW/WNW.
m-03-east-porch-sign-2004-archives.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/1136 | Purdue University News Service (2004), Purdue University Archives and Special Collections | All rights reserved, needs-clearance | 2004. East porch with the sign in the foreground, core east face, a conifer at the right junction. Camera looks W/WNW.
m-04-sign-closeup-exponent.jpg | https://www.purdueexponent.org/campus/crime/meredith-dorm-intrusion-loaner-key/article_e28c017e-d4ff-11ef-a4bb-d7f471b64972.html | Purdue Exponent (staff photo, 2025) | unknown, needs-clearance | Interior signage ("NORTH EAST / NORTH WEST" arrow, "MAIN OFFICE") on a door. Confirms the wing naming (NE, NW, SE, SW). Not an exterior shot.
m-05-court-lawn-wing-ur.jpg | https://www.housing.purdue.edu/my-housing/options/residence-halls/meredith.html (image /images/_gallery/meredith-gallery/meredith-exterior.jpg) | Purdue University Residences | unknown, needs-clearance | Spring, east court. Wing face (right) with a raised-basement storey, side door with concrete stoop, and picnic tables on the walk. The core porch is in the background. Camera looks about SW from beside the NE wing (probable).
m-06-lawn-wing-groundfloor-ur.jpg | https://www.housing.purdue.edu/my-housing/options/residence-halls/meredith.html (meredith-studentoutdoors.jpg) | Purdue University Residences | unknown, needs-clearance | Lawn in front of a wing. Shows ground-floor windows close to grade, a picnic table, and the band courses. Direction uncertain.
m-07-east-lawn-to-windsor-ur.jpg | https://www.housing.purdue.edu/my-housing/options/residence-halls/meredith.html (looking-at-windsor-hall-from-meredith-lawn.jpg) | Purdue University Residences | unknown, needs-clearance | Context. From Meredith's east lawn across Martin Jischke Dr to Windsor Halls. Camera looks E.
m-08-east-court-snow-2010-flickr.jpg | https://www.flickr.com/photos/english106/4357754877/ | English106 | CC BY 2.0 (attribution required) | Feb 2010, snow, 600 px. Picnic tables in the east court with the core porch and a wing behind. Camera looks W.
m-09-roof-from-meredith-south-flickr.jpg | https://www.flickr.com/photos/studentlifeatpurdue/48712067126/ | Purdue Student Life | All rights reserved, needs-clearance | From the top floor of Meredith South looking N/NE down at the old Meredith: white flat membrane roof, brick stair/elevator penthouses with light coping, wing bands and windows.
m-10-aerial-1950s-a-archives.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/983 | Purdue University Archives and Special Collections | All rights reserved, needs-clearance | 1950s oblique aerial from the east. The X plan, with the east court, diagonal walks, curved street (now Martin Jischke Dr) and parking. Camera looks W.
m-11-aerial-1950s-b-archives.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/984 | Purdue University Archives and Special Collections | All rights reserved, needs-clearance | 1950s low aerial: 3 wings and the core roof, stair penthouses, wing ends, service court. Direction uncertain (probably from the S/SW).
m-12-aerial-1950s-c-archives.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/987 | Purdue University Archives and Special Collections | All rights reserved, needs-clearance | 1950s aerial with towers and taller dorms behind; a wing in the foreground. Direction uncertain.
m-13-aerial-from-east-windsor-archives.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/2035 | Purdue University Archives and Special Collections | All rights reserved, needs-clearance | 1950s aerial from the east, with Windsor Halls in the foreground. Shows the full X, the east court with walks, the porch, and temporary barracks to the west (gone now). Camera looks W.
m-14-east-facade-1950s-archives.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/985 | Purdue University Archives and Special Collections | All rights reserved, needs-clearance | 1950s. East front across the street and court: long low facade, porch glazing in the centre, diagonal walks. Camera looks W.
m-15-wing-end-1950s-archives.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/986 | Purdue University Archives and Special Collections | All rights reserved, needs-clearance | 1950s. Head-on wing end: 3 storeys over an exposed light basement plinth, 3 windows per floor, band courses, flat roof. The other wings are behind. Which wing it is is uncertain.
m-16-east-court-snow-1950s-archives.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/988 | Purdue University Archives and Special Collections | All rights reserved, needs-clearance | 1950s, snow. A wing receding at the left into the core with the porch glazing, and a stair penthouse on the roof. Camera looks roughly W/SW into the east court.
m-17-room-window-interior-ur.jpg | https://www.housing.purdue.edu/my-housing/options/residence-halls/meredith.html (gallery meredith-room-shots, ur-reshallrooms-meredith-summer2021-ks-1) | Purdue University Residences | unknown, needs-clearance | Interior of a 2021 room. Shows the replacement window type (wide white-framed multi-sash unit, about 1.9–2.0 m wide) and the deep sill.
```

### meredith-south (28 files, 23 needs-clearance)

```text
# Meredith Residence Hall South (1225 First St, opened fall 2020). Working copies: max 1600 px, JPEG.
# Format: filename | source page URL | author | licence | what it shows + compass direction the camera looks
# Every file without CC0/CC BY is needs-clearance (owner to follow up, per AGENTS.md).
ms-01-se-corner-day-purduenews2020.jpg | https://www.purdue.edu/newsroom/archive/releases/2020/Q3/student-housing-facilities-open-on-purdues-west-lafayette-campus.html | Mark Simons / Purdue University | unknown, needs-clearance | Summer 2020, day. South (First St) face and the east-end glass bay seen from the First St / Martin Jischke Dr corner. Camera looks NW. Shows the east part (G+5), the tall west part beyond, the monument sign, round columns under the glass bay, and the old Meredith SE wing at the right edge.
ms-02-se-corner-dusk-ur.jpg | https://www.housing.purdue.edu/my-housing/options/residence-halls/meredith-south.html (image /images/_gallery/meredith-south-gallery/ur-website-meredith-south-resize-1-2.jpg) | Purdue University Residences | unknown, needs-clearance | Dusk. Same corner as ms-01, from across the intersection. Camera looks NW. Lit glass-bay lounges, ground-floor storefront, lamp posts, crosswalks.
ms-03-west-end-south-face-day-ur.jpg | https://www.housing.purdue.edu/my-housing/options/residence-halls/meredith-south.html (image ur-website-meredith-south-resize-2-2.jpg) | Purdue University Residences | unknown, needs-clearance | Day, autumn. West end and south face of the tall west part from the SW, on First St. Camera looks NE/ENE. West-end strip windows, SW glass bay, bike racks, sign.
ms-04-west-end-south-face-msktd.jpg | https://msktd.com/project/purdue-university-meredith-south-residence-hall/ (PurdueCampus-Meredith-South-3009-Edit) | MSKTD & Associates (photographer not credited) | unknown, needs-clearance | Same view as ms-03, wider and sharper. Camera looks ENE along First St. Good for counting storeys on the west part: 7 glass floors over the ground floor.
ms-05-se-corner-dusk-wide-msktd.jpg | https://msktd.com/project/purdue-university-meredith-south-residence-hall/ (3689) | MSKTD & Associates | unknown, needs-clearance | Dusk, wide. East part's south face, east glass bay, and the west block beyond. Camera looks NW from the First/Jischke intersection.
ms-06-east-glassbay-entrance-dusk-msktd.jpg | https://msktd.com/project/purdue-university-meredith-south-residence-hall/ (PurdueCampus-Meredith-South-1500-x-1000) | MSKTD & Associates | unknown, needs-clearance | Dusk, close. East glass bay over the recessed ground-floor entrance and plaza, with round columns, storefront doors, the monument sign, a lamp post and bikes. Camera looks N/NW. The old Meredith SE wing is at the right.
ms-07-east-glassbay-closeup-dusk-msktd.jpg | https://msktd.com/project/purdue-university-meredith-south-residence-hall/ (3728 close-up) | MSKTD & Associates | unknown, needs-clearance | Dusk. Close-up of the curtain-wall glass bay lounges (3 floors visible) between brick piers. Camera looks N.
ms-08-brick-window-detail-msktd.jpg | https://msktd.com/project/purdue-university-meredith-south-residence-hall/ (2278-Edit) | MSKTD & Associates | unknown, needs-clearance | Upward detail of the brick blend, the soldier-course heads, precast sills and two-pane punched windows. Camera looks up, roughly N, at the south face.
ms-09-brick-glassbay-detail-msktd.jpg | https://msktd.com/project/purdue-university-meredith-south-residence-hall/ (3278) | MSKTD & Associates | unknown, needs-clearance | Detail where the brick wall with tall narrow windows meets the glass bay. Shows the mullion pattern. Camera looks N.
ms-10-monument-sign-south-msktd.jpg | https://msktd.com/project/purdue-university-meredith-south-residence-hall/ (3307) | MSKTD & Associates | unknown, needs-clearance | Monument sign "PURDUE UNIVERSITY / MEREDITH RESIDENCE HALL / SOUTH" on a brick base, with the ground-floor base, bike racks, walk and crosswalk. Camera looks NE along the south face, with a glass bay in the distance.
ms-11-monument-sign-firstst-flickr.jpg | https://www.flickr.com/photos/studentlifeatpurdue/50213791248/ | Purdue Student Life (studentlifeatpurdue) | All rights reserved, needs-clearance | Close-up of the monument sign along First St: black panel, gold top band, cast-stone cap and base, red brick plinth. Also a black campus lamp post and a curved black metal bench. Direction uncertain; a crosswalk and a 1950s brick hall are in the background.
ms-12-breezeway-from-south-mma.jpg | https://www.mackeymitchell.com/projects/meredith-residence-hall-south/ (18220_00_N41_cropped) | Mackey Mitchell Architects | unknown, needs-clearance | Ground-level pass-through (breezeway) under the glass connector, with bike hoops. Camera looks N through it to the old Meredith. The connector curtain wall and the vertical strip windows of the flanking blocks are visible.
ms-13-ground-floor-kitchen-view-north-msktd.jpg | https://msktd.com/project/purdue-university-meredith-south-residence-hall/ (0750) | MSKTD & Associates | unknown, needs-clearance | Interior ground-floor community kitchen. Floor-to-ceiling glazing looks N across the lawn to an old Meredith wing (red brick, light bands, white windows).
ms-14-ground-floor-lounge-ur.jpg | https://www.housing.purdue.edu/my-housing/options/residence-halls/meredith-south.html (ur-website-meredith-south-resize-12-2.jpg) | Purdue University Residences | unknown, needs-clearance | Interior ground-floor lounge with storefront glazing, giving the ground-floor glass rhythm from inside.
ms-15-glassbay-lounge-interior-ur.jpg | https://www.housing.purdue.edu/my-housing/options/residence-halls/meredith-south.html (ur-website-meredith-south-resize-5-2.jpg) | Purdue University Residences | unknown, needs-clearance | Interior of an upper-floor glass-bay study lounge, with views out through the curtain wall.
ms-16-north-face-west-part-construction-flickr.jpg | https://www.flickr.com/photos/studentlifeatpurdue/49159282616/ | Purdue Student Life | All rights reserved, needs-clearance | Late 2019, construction. North (courtyard) face of the tall west part, with orange sheathing still on the ground floor. Shows 7 punched-window floors over a tall ground floor. Camera looks S/SSE from the parking area. The old Meredith SW wing end is at the left.
ms-17-north-face-east-part-construction-flickr.jpg | https://www.flickr.com/photos/studentlifeatpurdue/49898356453/ | Purdue Student Life | All rights reserved, needs-clearance | May 2020. North face of the east part (G+5) behind construction fence. The banded-brick ground floor with large openings is still unglazed. Windsor Halls (Tudor) are at the far right. Camera looks E/ENE along the north face.
ms-18-north-face-bridge-construction-flickr.jpg | https://www.flickr.com/photos/studentlifeatpurdue/49898869441/ | Purdue Student Life | All rights reserved, needs-clearance | May 2020. North side. A glass bay is at the right, the glass connector ("bridge") is still in scaffold mid-frame, and the tall west part is at the left. Camera looks W/SW along the north face.
ms-19-east-end-construction-flickr.jpg | https://www.flickr.com/photos/studentlifeatpurdue/49899178087/ | Purdue Student Life | All rights reserved, needs-clearance | May 2020. East end and glass bay from the First St / Jischke corner, with the ground floor under construction. Camera looks NW.
ms-20-roof-screen-pano-v2-commons.jpg | https://commons.wikimedia.org/wiki/File:Purdue_University_South_Meredith_panoramic_view_(v2).jpg | Shocksingularity | CC0 | Taken from the top floor of the tall west part (GPS gives about world (-810,188)), over the lower east-part roof: white membrane, a light-grey horizontally ribbed metal mechanical screen, and parapet. Camera looks E/NE toward campus.
ms-21-roof-screen-pano-commons.jpg | https://commons.wikimedia.org/wiki/File:Purdue_University_Meredith_South_panoramic_view.jpg | Shocksingularity | CC0 | Same position and subject as ms-20, wider sky. Camera looks E/NE.
ms-22-view-east-from-top-floor-commons.jpg | https://commons.wikimedia.org/wiki/File:Purdue_University_campus_from_top_floor_of_Meredith_South_residence_hall.jpg | Shocksingularity | CC0 | Context view from the top floor, about world (-810,188). Shows a looped access road with parking, Tudor-style halls at the right, and a hall with a lounge-glass ground floor at the left. Direction uncertain, roughly E/SE.
ms-23-view-east-to-windsor-flickr.jpg | https://www.flickr.com/photos/studentlifeatpurdue/48712230827/ | Purdue Student Life | All rights reserved, needs-clearance | Context. From the east end of Meredith South (upper floor), looking E at Windsor Halls, the access loop and lawns.
ms-24-view-south-from-top-floor-flickr.jpg | https://www.flickr.com/photos/studentlifeatpurdue/48712066906/ | Purdue Student Life | All rights reserved, needs-clearance | Context. From the south side, upper floor, looking S over First St toward the First Street Towers area. Shows what lies south of the building.
ms-25-monument-sign-wiep.jpg | http://purduewiep.blogspot.com/2024/03/life-in-meredith-south-women-in.html | Purdue Women in Engineering Program blog | unknown, needs-clearance | Monument sign in front of the building (portrait photo, 2024). Camera looks roughly N.
```

### msee (3 files, 2 needs-clearance)

```text
brown-web.jpg | https://engineering.purdue.edu/ECE/Wavelinks/2023/former-electrical-engineering-building-named-max-w-and-maileen-brown-family-hall-renovations-underway | Purdue ECE (photographer not credited) | unknown, needs-clearance
msee_rear.jpg | https://engineering.purdue.edu/~ips/photos/msee_rear.jpg (from https://engineering.purdue.edu/~ips/visit.html) | Purdue ECE IPS lab page | unknown, needs-clearance
msee-commons-2007.jpg | https://commons.wikimedia.org/wiki/File:Material_Science_and_Electrical_Engineering_Building,_Purdue_University_(2007).jpg | Jainrajat11 | CC BY-SA 3.0
```

### nelson (4 files, 3 needs-clearance)

```text
nelson-north-entry.jpg | https://collections.lib.purdue.edu/campus/images/buildings/80-philip-e-nelson-hall-of-food-science.jpeg (page https://collections.lib.purdue.edu/campus/buildings/80) | Purdue University Libraries, Campus Buildings DB | unknown (needs-clearance) | north entrance pavilion from the NE: banded brick, stepped gable parapet, round brick columns, ribbon top floor, herringbone paver walk, cafe tables
nelson-sign.jpg | https://ag.purdue.edu/news/2026/10/_media/phil-nelson-mobile.jpg (page https://ag.purdue.edu/department/foodsci/femi/index.html) | Purdue University College of Agriculture | unknown (needs-clearance) | monument sign (black panel, gold frame, brick base, limestone cap) and the north entrance behind
nelson-letters.jpg | https://ag.purdue.edu/department/foodsci/femi/_media/femi.popcorn.seasoning.jpg (page as above) | Purdue University College of Agriculture | unknown (needs-clearance) | metal letters PHILIP E. NELSON HALL OF FOOD SCIENCE on the brick above the ground-floor limestone band
nelson-north-entry-flipped.jpg: horizontal mirror of nelson-north-entry.jpg made locally (the source frame is mirrored: readable lettering in nelson-sign/nelson-letters puts the large 2x2-window wing on the west); compare renders against this copy.
```

### northapts (1 files, 1 needs-clearance)

```text
northapts-aerial-esri.jpg | Esri World Imagery (https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer, Esri, Maxar, Earthstar Geographics) | needs-clearance | made with reference/alt/tools/aerial.py, reference only, x 355-685 z -130..110 at 3 px/m
```

### northrow (1 files, 1 needs-clearance)

```text
northrow-aerial-esri.jpg | Esri World Imagery (https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer, Esri, Maxar, Earthstar Geographics) | needs-clearance | made with reference/alt/tools/aerial.py, reference only
```

### owen (8 files, 8 needs-clearance)

```text
owen-wing-courtyard-entrance-housing-01.jpg | https://www.housing.purdue.edu/my-housing/options/residence-halls/owen.html | https://www.housing.purdue.edu/images/_hero/owen-exterior.jpg | Purdue University Housing | unknown, needs-clearance
owen-wing-corner-sign-teal-spandrels-exponent-2018.jpg | https://www.purdueexponent.org/campus/2-28-18-owen-hall/image_063de3d2-1cd7-11e8-a70c-733adc31c129.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/0/63/063de3d2-1cd7-11e8-a70c-733adc31c129/5a972d984cb40.image.jpg | Purdue Exponent (staff photographer) | unknown, needs-clearance ("2/28/18 Owen Hall")
owen-wing-long-face-drive-movein-exponent-2016.jpg | https://www.purdueexponent.org/8-15-16-bgr-move-in/image_355a5019-6274-5faa-825b-8fe1a54e21af.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/3/55/355a5019-6274-5faa-825b-8fe1a54e21af/5cfadf9d73e3e.image.jpg | Purdue Exponent (staff photographer) | unknown, needs-clearance ("8/15/16 BGR Move In")
owen-wing-face-lawn-exponent-2023.jpg | https://www.purdueexponent.org/campus/4-6-23-scenes-from-campus-spring-has-sprung-football-in-front-of-owen-hall/image_0e5650cc-d2e9-11ed-82b7-176381cce33a.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/0/e5/0e5650cc-d2e9-11ed-82b7-176381cce33a/642c2010c6ffd.image.jpg | Purdue Exponent (staff photographer) | unknown, needs-clearance ("4/6/23 Scenes from campus: Spring has sprung, football in front of Owen Hall")
owen-wing-corner-sign-side-face-exponent.jpg | https://www.purdueexponent.org/campus/dormitory-stock-photos-owen/image_ae55f7ae-1831-11ec-a93a-9ffa00296390.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/a/e5/ae55f7ae-1831-11ec-a93a-9ffa00296390/61455edbe6029.image.jpg | Purdue Exponent (staff photographer) | unknown, needs-clearance ("Dormitory Stock Photos, Owen")
owen-plaque-home-of-the-hussars-exponent.jpg | https://www.purdueexponent.org/campus-building-stock-photos-owen-hall/image_0de00968-ed75-11eb-b481-d392439775c0.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/0/de/0de00968-ed75-11eb-b481-d392439775c0/60fdab8876b72.image.jpg | Purdue Exponent (staff photographer) | unknown, needs-clearance ("Campus Building Stock Photos, Owen Hall")
owen-aerial-esri.jpg | https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer | https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/19/{y}/{x} (z19 tiles stitched, cropped; bounds N 40.4330779 S 40.4314507 W -86.9217414 E -86.9197351; ~0.227 m/px, north up) | Esri, Maxar, Earthstar Geographics, GIS User Community | Esri World Imagery terms, needs-clearance
owen-aerial-esri-grid.jpg | (derived from owen-aerial-esri.jpg) | same tiles with 10 m world grid overlay drawn using the OLD projection (x=(lon+86.91407)*111320*cos(40.42729deg), z=-(lat-40.42729)*110574); prefer recomputing from the lat/lon bounds | Esri, Maxar, Earthstar Geographics | Esri World Imagery terms, needs-clearance
```

### pao-hall (8 files, 5 needs-clearance)

```text
c01.jpg | https://commons.wikimedia.org/wiki/File:Patti_and_Rusty_Rueff_School_of_Visual_and_Performing_Arts_(Purdue_University_-_College_of_Liberal_Arts).jpg | https://upload.wikimedia.org/wikipedia/commons/c/c0/Patti_and_Rusty_Rueff_School_of_Visual_and_Performing_Arts_%28Purdue_University_-_College_of_Liberal_Arts%29.jpg | PetronioB (2016-11-16) | CC BY-SA 4.0 | Panorama from SW plaza: long gently curved buff brick south wall with thin limestone bands, tall glazed strip at west end, 3 tall limestone-framed recessed panels, white/silver corrugated-metal fly tower, glass stair box at east end, black post lamps, bronze horse with boulders, Brickheads terracotta heads, tall black sculpture
c02.jpg | https://commons.wikimedia.org/wiki/File:Sign_at_Pao_Hall.jpg | https://upload.wikimedia.org/wikipedia/commons/8/8d/Sign_at_Pao_Hall.jpg | PetronioB (2016-11-16) | CC BY-SA 4.0 | Interior lobby sign over buff/tan brick (brick colour reference)
c03.jpg | https://commons.wikimedia.org/wiki/File:PAO.sidewinder2011.jpg | https://upload.wikimedia.org/wikipedia/commons/9/92/PAO.sidewinder2011.jpg | Qsthomson (2011-08-30) | CC BY-SA 3.0 | Temporary 2011 Patrick Dougherty stick sculpture in front of Pao Hall (not modelled); walk, lamps, brick
x01-plaza-from-above-2019.jpg | https://www.purdueexponent.org/campus/9-11-19-monks-at-pao/image_6d84d396-d56a-11e9-bb08-9b77e7678c87.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/6/d8/6d84d396-d56a-11e9-bb08-9b77e7678c87/5d7a577537c1b.image.jpg | Purdue Exponent staff (9/11/2019) | unknown (needs-clearance) | South plaza from the building: red-brown herringbone brick court with tan diamond-grid bands (~3 m), long limestone seat walls with gaps, round limestone planter with green utility box, lawn with small trees, curved walk, south parking lot
x02-brickhead-plaza-2019.jpg | https://www.purdueexponent.org/campus/9-11-19-monks-at-pao/image_6fd15c00-d56a-11e9-919b-138767809a39.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/6/fd/6fd15c00-d56a-11e9-919b-138767809a39/5d7a5779156d1.image.jpg | Purdue Exponent staff (9/11/2019) | unknown (needs-clearance) | Brickhead terracotta head on round limestone plinth in tall feather-reed grass bed, limestone seat wall, diamond pavers, building with tall glazing at right
x03-brickhead-seatwall-2024.jpg | https://www.purdueexponent.org/brickhead-conversations-and-mason/image_105f33a0-4545-11ef-bef6-bbcf6267c62b.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/1/05/105f33a0-4545-11ef-bef6-bbcf6267c62b/66997ca173388.image.jpg | Purdue Exponent staff (2024) | unknown (needs-clearance) | Brickhead close-up: terracotta block head ~3 m on round limestone base, limestone bench wall segments, grasses, building beyond
x04-brickhead-2024.jpg | https://www.purdueexponent.org/brickhead-conversations/image_7dca8d5e-4545-11ef-b1f5-0b4ba9b152c4.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/7/dc/7dca8d5e-4545-11ef-b1f5-0b4ba9b152c4/66997d1cd018b.image.jpg | Purdue Exponent staff (2024) | unknown (needs-clearance) | Brickhead frontal, seat wall
x05-plaza-snow-dusk-2026.jpg | https://www.purdueexponent.org/multimedia/snow-on-ground/image_bd87cae0-f4d0-45cd-8404-1e92e86af054.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/b/d8/bd87cae0-f4d0-45cd-8404-1e92e86af054/69f787b9ba1a6.image.jpg | Purdue Exponent staff | unknown (needs-clearance) | Plaza at dusk in snow: diamond paver court, curved limestone planter wall with grasses, Brickhead, black post lamps, buff brick wall with tall glazing at right
```

### peirce (5 files, 4 needs-clearance)

```text
# file | page URL | image URL | author | licence
01-west-facade-archive.jpg | https://collections.lib.purdue.edu/campus/buildings/196 | https://collections.lib.purdue.edu/campus/images/buildings/196-pierce-hall.jpeg | Purdue University Archives and Special Collections | unknown (needs-clearance)
02-recessed-bay.jpg | https://www.flickr.com/photos/46322885@N00/64971521/ | https://live.staticflickr.com/32/64971521_91cea48165_c.jpg | BoilerMap | all rights reserved (needs-clearance)
03-context-cl50-entrance-peirce-left.jpg | https://www.flickr.com/photos/46322885@N00/65276039/ | https://live.staticflickr.com/32/65276039_25e7d0ac33_c.jpg | BoilerMap | all rights reserved (needs-clearance)
04-context-psych-sciences-north.jpg | https://www.flickr.com/photos/46322885@N00/64972106/ | https://live.staticflickr.com/34/64972106_d910184755_c.jpg | BoilerMap | all rights reserved (needs-clearance)
```

### pfendler (8 files, 8 needs-clearance)

```text
arch28.jpg | https://collections.lib.purdue.edu/campus/buildings/28 | Purdue University (campus buildings database) | unknown (needs-clearance) | front (north) today: pedimented centre pavilion, 3-arch rusticated arcade, steps
pb2553.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/2553 | Purdue University Libraries Archives and Special Collections | unknown (needs-clearance) | front, historic (Agricultural Hall / Entomology Hall)
pb84.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/84 | Purdue University Libraries Archives and Special Collections | unknown (needs-clearance) | north-east view, historic
pb87.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/87 | Purdue University Libraries Archives and Special Collections | unknown (needs-clearance) | historic view of Agricultural Hall
pb2552.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/2552 | Purdue University Libraries Archives and Special Collections | unknown (needs-clearance) | 2004 addition rear, brick and tile hip roof
fl-9405973252.jpg | https://www.flickr.com/photos/22742744@N05/9405973252/ | jaci starkey (flickr) | all rights reserved (needs-clearance) | front today with red tile hip roof
fl-6060192532.jpg | https://www.flickr.com/photos/52939586@N06/6060192532/ | Schmidt Associates Photos (flickr) | all rights reserved (needs-clearance) | original building exterior, centre pavilion
fl-6060192390.jpg | https://www.flickr.com/photos/52939586@N06/6060192390/ | Schmidt Associates Photos (flickr) | all rights reserved (needs-clearance) | west face, old wing and 2004 addition
```

### phys (8 files, 5 needs-clearance)

```text
commons-Physics-Building-Purdue-University-2016-01.jpg | https://commons.wikimedia.org/wiki/File:Physics_Building_Purdue_University_2016_01.jpg | Julian Herzog (Website) | CC BY 4.0 | 2016-10-24 09:27:28 | 5510x3702
commons-Physics-building-Purdue-University-West-Lafayette-Indiana-77516-.jpg | https://commons.wikimedia.org/wiki/File:Physics_building,_Purdue_University,_West_Lafayette,_Indiana_(77516).jpg | Tichnor Brothers, Publisher | Public domain | between circa 1930 a | 3352x2167
ov-Physics-building-Purdue-University-West-Lafayette-984161.jpg | https://www.flickr.com/photos/24029425@N06/8714001879 | Boston Public Library | by 2.0 | Physics building, Purdue University, West Lafayette, Indiana | 1024x662
fl-2929269239.jpg | https://www.flickr.com/photos/21481163@N05/2929269239 | davydeagle | all-rights-reserved (needs-clearance) | Physics Building | 1024x682
fl-64961792.jpg | https://www.flickr.com/photos/46322885@N00/64961792 | BoilerMap | all-rights-reserved (needs-clearance) | Physics Building | 800x600
fl-39457546.jpg | https://www.flickr.com/photos/18471902@N00/39457546 | laurenkdavis | all-rights-reserved (needs-clearance) | msee and physics | 240x180
fl-2929269751.jpg | https://www.flickr.com/photos/21481163@N05/2929269751 | davydeagle | all-rights-reserved (needs-clearance) | Sky Bridge | 1024x682
fl-3146706411.jpg | https://www.flickr.com/photos/79578372@N00/3146706411 | thoth188 | by-nc-sa 2.0 (needs-clearance) | Northwestern Avenue, West Lafayette, Indiana | 1023x687
```

### potr (6 files, 5 needs-clearance)

```text
coe-potter-se.jpg | https://engineering.purdue.edu/Engr/AboutUs/Facilities/PotterEngineeringCenter/POTR-DSCF1157.jpg | Purdue College of Engineering | unknown (needs-clearance) | SE corner, stair tower + entrance canopy
flickr-jkozik-potter-se-2013.jpg | https://www.flickr.com/photos/8405842@N02/8641259310/ | jkozik | all rights reserved (needs-clearance) | "Potter Building", SE corner
flickr-jkozik-potter-se-2009.jpg | https://www.flickr.com/photos/8405842@N02/3965837629/ | jkozik | all rights reserved (needs-clearance) | SE corner 2009
flickr-boilermap-potter-se.jpg | https://www.flickr.com/photos/46322885@N00/64971232/ | BoilerMap | all rights reserved (needs-clearance) | SE corner, fall
walc-ref-potter-sw-corner.jpg | copy of reference/hifi-v2/exteriors/walc/05-south-wing-elevation.jpg (see that folder's sources) | BSA LifeStructures / photographer | needs-clearance | Potter SW wing at right edge
(scratch only, not committed) Esri World Imagery crops via tools/alt-academic-eng/ortho.py; IndianaMap 2023 ortho (CC0); USGS 3DEP LiDAR roof raster data/pilot/roofs.json
```

### psych-sci (5 files, 3 needs-clearance)

```text
commons-mickrine-sign.jpg	https://commons.wikimedia.org/wiki/File:Purdue_Psychological_Sciences_Sign.JPG	Mickrine	CC BY-SA 3.0
commons-mickrine-door.jpg	https://commons.wikimedia.org/wiki/File:Psychological_Sciences_Building_Door.JPG	Mickrine	CC BY-SA 3.0
flickr-iamtheslime-3772699739.jpg	https://www.flickr.com/photos/34809973@N02/3772699739/	iamtheslime	all rights reserved (needs-clearance)
boilermap-64972106-stair-tower.jpg	https://www.flickr.com/photos/46322885@N00/64972106/	BoilerMap	all rights reserved (needs-clearance)
aerial-esri.jpg	Esri World Imagery (Esri, Maxar, Earthstar Geographics) via reference/alt/tools/aerial.py	Esri	reference only (needs-clearance)
```

### rankin (6 files, 6 needs-clearance)

```text
fl-000-7113658513.jpg	https://www.flickr.com/photos/76784751@N07/7113658513/	Purdue University	all rights reserved (needs-clearance)	Purdue Track & Field at the Dave Rankin Invitational
fl-001-6967581330.jpg	https://www.flickr.com/photos/76784751@N07/6967581330/	Purdue University	all rights reserved (needs-clearance)	Purdue Track & Field at the Dave Rankin Invitational
fl-003-7113658685.jpg	https://www.flickr.com/photos/76784751@N07/7113658685/	Purdue University	all rights reserved (needs-clearance)	Purdue Track & Field at the Dave Rankin Invitational
fl-004-6967581038.jpg	https://www.flickr.com/photos/76784751@N07/6967581038/	Purdue University	all rights reserved (needs-clearance)	Purdue Track & Field at the Dave Rankin Invitational
fl-010-7113658011.jpg	https://www.flickr.com/photos/76784751@N07/7113658011/	Purdue University	all rights reserved (needs-clearance)	Purdue Track & Field at the Dave Rankin Invitational
fl-011-7113658129.jpg	https://www.flickr.com/photos/76784751@N07/7113658129/	Purdue University	all rights reserved (needs-clearance)	Purdue Track & Field at the Dave Rankin Invitational
```

### rawls (7 files, 6 needs-clearance)

```text
01.jpg	https://commons.wikimedia.org/wiki/File:Rawls_Hall,_Purdue_University.png	Huw Williams (Huwmanbeing)	Public domain	2500x1500
r0a50d2fc.jpg	https://www.goodyclancy.com/wp-content/uploads/2023/07/Purdue_Rawls-Hall_Goody-Clancy.jpg (page https://www.goodyclancy.com/project/rawls-hall-krannert-school-of-management/)	unknown	needs-clearance (reference only)
ra0283219.jpg	https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/f/e3/fe30da18-4361-11ec-8b24-a72be7dd4cda/618dd445b1320.image.jpg?resize=750%2C500 (page https://www.purdueexponent.org/campus/krannert-bathroom-vandalized-on-wednesday/article_05f07358-90e7-11ec-b888-33eb317da69c.html)	unknown	needs-clearance (reference only)
rdff4fa00.jpg	http://guptayuvraj.github.io/post/images/rawlshall.jpg (page http://guptayuvraj.github.io/post/Orientation-Day-1/)	unknown	needs-clearance (reference only)
ra3d1c62a.jpg	https://find-mba.com/media/cache/socialmedia/uploads/media/school/0001/07/rawls_hall,_purdue_university-7fcc1.jpeg (page https://find-mba.com/board/usa/purdue-launches-one-year-mba-for-stem-professionals-32640?_firewall_context=security.firewall.map.context.main&_security_firewall_run=_security_user)	unknown	needs-clearance (reference only)
raf6bd78f.jpg	https://fastly.4sqi.net/img/general/600x600/38906921_g2fjYb0l6NV9BmRujX5ppp9dEFesF5jl3J8vtFd60FY.jpg (page https://foursquare.com/twittalessrudy/list/purdue-academic-buildings)	unknown	needs-clearance (reference only)
r68b56369.jpg	https://frpinc.com/static/6cbbe74743f0f7c778c11bf79e08b07a/2f1b1/hec_purdue_krannert_04-min-scholer.jpg (page https://frpinc.com/projects/rawls-hall-krannert-school-of-management/)	unknown	needs-clearance (reference only)
```

### recitation (15 files, 11 needs-clearance)

```text
file	page URL	author	licence	note
se-corner-south-flank-east-face.jpg	https://www.flickr.com/photos/26329029@N06/27151728016/	artistmac	CC BY-SA 2.0	SE corner looking NW: south flank (left, 7 narrow bays, pier corbels), S pavilion east face (3 wide bays), south porch, hydrant, bike racks; Beering tower behind
se-corner-east-facade-2023.jpg	not recorded (hifi-v2 set, Flickr per its style sheet)	unknown	needs-clearance	SE corner looking N along Oval Drive, spring 2023+: whole east facade, "HELEN B. SCHLEMAN HALL" sign on the south porch, north porch and pavilion in the distance, CL50 colonnade far right
east-south-porch-pavilion.jpg	https://www.flickr.com/photos/26329029@N06/27089713822/	artistmac	CC BY-SA 2.0	East face looking W at the S pavilion (left) and south porch; bikes, mulch beds
east-porch-closeup.jpg	https://www.flickr.com/photos/26329029@N06/26580278833/	artistmac	CC BY-SA 2.0	East porch close-up: columns, antae, RECITATION BVILDING frieze, wreaths, dentil pediment, olive doors and transom
east-porch-inscription.jpg	https://www.flickr.com/photos/44953908@N03/4176186789/	bellanox (Lisa Pasquinelli Rickey)	needs-clearance (ARR)	East porch frontal in winter, inscription legible, 2F windows above
east-porch-autumn-purdue.jpg	https://collections.lib.purdue.edu/campus/buildings/62	Purdue University	needs-clearance	Official photo of an east porch in autumn, stone shading and pediment depth
east-facade-from-oval-drive.jpg	https://www.flickr.com/photos/99491151@N00/53918811577/	courthouselover	needs-clearance (ARR)	Long east facade from across Oval Drive, south on the left, both porches, hip roofs
se-corner-oblique-street.jpg	https://www.flickr.com/photos/99491151@N00/53918811562/	courthouselover	needs-clearance (ARR)	SE corner oblique from the street, hip roofs, eave and frieze
west-porch-balcony-arched-window.jpg	https://www.flickr.com/photos/68533579@N00/8247996/	walindsey	needs-clearance (ARR)	West face looking E: round-arched stair window over the balustraded porch, north step segment on the left
west-porch-balustrade-above.jpg	https://www.flickr.com/photos/12738795@N00/46269346/	tracilawson (Traci Lawson)	needs-clearance (ARR)	West porch balustrade seen from above (from inside the stair window)
window-bays-corbels-frieze.jpg	https://www.flickr.com/photos/30047287@N04/4046642768/	purduefan10045	needs-clearance (ARR)	Upper window bays, carved pier corbels, rosette frieze, dentils, dark soffit
historic-east-facade-1950s.jpg	https://collections.lib.purdue.edu/campus/buildings/62	Purdue Libraries Archives and Special Collections	needs-clearance	Near-frontal east facade c. 1950s: pavilion/centre widths, 9 upper bays, roof monitors (historic)
with-university-hall-from-south.jpg	https://www.flickr.com/photos/44953908@N03/4176187439/	bellanox (Lisa Pasquinelli Rickey)	needs-clearance (ARR)	Looking N up Oval Drive: University Hall (left) and Recitation's S pavilion behind (right)
aerial-esri.jpg	https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer	Esri, Maxar, Earthstar Geographics	needs-clearance	Ortho crop, north up, world x -120..-70, z 128..202 (zoom 20, 0.114 m/px); tile ring and grey deck
```

### ross-ade (15 files, 11 needs-clearance)

```text
commons-c034.jpg | https://commons.wikimedia.org/wiki/File:NightBlockP.JPG | Ezipper | Public domain
commons-c036.jpg | https://commons.wikimedia.org/wiki/File:Ross-Ade_Stadium.jpg | Lectrician2 | CC BY-SA 4.0
commons-c038.jpg | https://commons.wikimedia.org/wiki/File:RossAde.JPG | Tstuddud at English Wi | Public domain
commons-ross-01.jpg | https://commons.wikimedia.org/wiki/File:Ross-Ade_stadium.jpg | Qsthomson | CC BY-SA 3.0
ps-ross-p01.jpg | https://purduesports.com/facilities/ross-ade-stadium | Purdue Athletics | needs-clearance
ps-ross-p03.jpg | https://purduesports.com/facilities/ross-ade-stadium | Purdue Athletics | needs-clearance
ps-ross-p04.jpg | https://purduesports.com/facilities/ross-ade-stadium | Purdue Athletics | needs-clearance
ps-ross-p06.jpg | https://purduesports.com/facilities/ross-ade-stadium | Purdue Athletics | needs-clearance
ps-ross-p09.jpg | https://purduesports.com/facilities/ross-ade-stadium | Purdue Athletics | needs-clearance
ps-ross-p10.jpg | https://purduesports.com/facilities/ross-ade-stadium | Purdue Athletics | needs-clearance
ps-ross-p12.jpg | https://purduesports.com/facilities/ross-ade-stadium | Purdue Athletics | needs-clearance
ps-ross-p13.jpg | https://purduesports.com/facilities/ross-ade-stadium | Purdue Athletics | needs-clearance
ps-ross-p14.jpg | https://purduesports.com/facilities/ross-ade-stadium | Purdue Athletics | needs-clearance
ps-ross-p15.jpg | https://purduesports.com/facilities/ross-ade-stadium | Purdue Athletics | needs-clearance
ps-ross-p17.jpg | https://purduesports.com/facilities/ross-ade-stadium | Purdue Athletics | needs-clearance
```

### schwartz-tennis (2 files, 2 needs-clearance)

```text
01-architect-rendering-2005.jpg | https://www.purdue.edu/uns/x/2007a/070510BurkeTennis.html (image: https://www.purdue.edu/uns/images/+2005/schwartz-tennisrenderLO.jpg) | Purdue University News Service (rendering) | unknown needs-clearance
02-outdoor-courts-from-bleachers.jpg | https://purduesports.com/facilities/schwartz-tennis-center (image: https://storage.googleapis.com/purduesports-com-prod/2025/07/03/ZUcg3RNiNpb7NCo7EntHcCnpTGCElMF3BQImH8OO.jpg) | Purdue Athletics | all rights reserved, needs-clearance
```

### shreve (10 files, 9 needs-clearance)

```text
01-panorama-two-towers.jpg | https://www.purdueexponent.org/campus/eight-resident-assistants-reportedly-fired-three-weeks-before-finals/article_0aad93bd-7d52-5767-aae5-9329b088c2df.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/4/96/496512e3-22d1-5c5a-9f46-b499c868a1a5/590a55d2a01e7.image.jpg | Alex Kumar / Purdue Exponent | unknown (Purdue Exponent, all rights reserved presumed) [needs-clearance] | Panorama (caption: Shreve Hall at corner of MacArthur Dr and Third St): two 8-storey brick slab towers with vertical window strips flank a two-storey glazed connector with precast piers across a lawn; wide-angle distortion (1600x643)
02-tower-entrance.jpg | https://www.purdueexponent.org/campus/electric-skateboard-causes-fire-in-shreve-hall/article_053bafaa-f6c3-11ea-83d9-4b2155dc3745.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/0/46/0460f798-1cd7-11e8-aaf6-57c62278b2f2/5a972d952e2f0.image.jpg | Purdue Exponent file photo | unknown (Purdue Exponent, all rights reserved presumed) [needs-clearance] | Tower end and long side with vertical window strips, grey metal penthouse, limestone base, entrance with flat canopy, two-storey low wing with tall precast pier (1600x1093)
03-tower-low-wing-autumn.jpg | https://www.flickr.com/photos/studentlifeatpurdue/52616815572/ | https://live.staticflickr.com/65535/52616815572_b6842a49b8_b.jpg | Flickr studentlifeatpurdue Purdue Student Life | All rights reserved (Flickr) [needs-clearance] | Tower and entrance wing in autumn; walk, lawn, low glazed wing at right (1023x681)
04-tower-parking-lot.jpg | https://www.flickr.com/photos/studentlifeatpurdue/52617326956/ | https://live.staticflickr.com/65535/52617326956_9aa0896ecb_b.jpg | Flickr studentlifeatpurdue Purdue Student Life | All rights reserved (Flickr) [needs-clearance] | Tower long side seen across a parking lot with bike rack and light pole (1023x681)
05-tower-end.jpg | https://www.flickr.com/photos/ataindy/4061362341/ | https://live.staticflickr.com/2688/4061362341_0cbf1d555c_b.jpg | Flickr JFeister John Feister | All rights reserved (Flickr) [needs-clearance] | Tall tower corner (caption 'Shreve Hall - Girl's Tower'): blank brick end wall with one vertical window strip, limestone base course (1024x683)
06-entrance-stairs-canopy.jpg | https://www.flickr.com/photos/studentlifeatpurdue/52617814633/ | https://live.staticflickr.com/65535/52617814633_be6b1f1a38_b.jpg | Flickr studentlifeatpurdue Purdue Student Life | All rights reserved (Flickr) [needs-clearance] | Main entrance: wide concrete stairs with rails, flat canopy on square piers, glass doors, raised concrete planters; precast-faced pier at right (1023x681)
07-sign-letters-colonnade.jpg | https://www.flickr.com/photos/studentlifeatpurdue/34975994816/ | https://live.staticflickr.com/4199/34975994816_8f894dccf5_b.jpg | Flickr studentlifeatpurdue Purdue Student Life | All rights reserved (Flickr) [needs-clearance] | 'SHREVE HALL' raised letters on brick end wall; low wing with colonnade of slender piers; tower with penthouse behind (1024x683)
08-courtyard-low-wing.jpg | https://www.housing.purdue.edu/my-housing/options/residence-halls/shreve.html | https://www.housing.purdue.edu/images/_hero/shreve-exterior.jpg | Purdue University Residences | unknown [needs-clearance] | Courtyard side: redbud tree, low wing with precast piers and ribbon windows, tower and penthouse behind, picnic area, steps (1600x900)
09-glazed-wing-bikes.jpg | https://www.flickr.com/photos/studentlifeatpurdue/52617326591/ | https://live.staticflickr.com/65535/52617326591_0d071f40fd_b.jpg | Flickr studentlifeatpurdue Purdue Student Life | All rights reserved (Flickr) [needs-clearance] | Two-storey glazed wing with bike racks along the walk, tower behind (1023x681)
10-interior-lobby-sign.jpg | https://commons.wikimedia.org/wiki/File:Shreve_Hall,_Purdue_University.JPG | https://upload.wikimedia.org/wikipedia/commons/5/57/Shreve_Hall%2C_Purdue_University.JPG | Lilfarmgal (English Wikipedia) | Public domain (PD-user) | INTERIOR lobby: 'SHREVE' stainless letters on textured wall; signage reference only (1600x1200)
```

### smith (4 files, 4 needs-clearance)

```text
cb211-0.jpg | https://collections.lib.purdue.edu/campus/images/buildings/211-smith-hall.jpeg (via https://collections.lib.purdue.edu/campus/buildings/211) | Purdue University Libraries, Archives and Special Collections | unknown (needs-clearance) | Smith Hall north entrance today: limestone surround with SMITH HALL lintel, recessed vestibule, terraces, bronze windows, east wing at left
cb211-1.jpg | https://earchives.lib.purdue.edu/utils/ajaxhelper/?CISOROOT=pbuildings&action=2&CISOPTR=64&DMSCALE=93.896713615023&DMWIDTH=600&DMHEIGHT=600&DMX=0&DMY=0&DMROTATE=0 | Purdue University Libraries, Archives and Special Collections | unknown (needs-clearance) | Smith Hall during construction, 1912-1913
cb211-2.jpg | https://earchives.lib.purdue.edu/utils/ajaxhelper/?CISOROOT=pbuildings&action=2&CISOPTR=68&DMSCALE=93.75&DMWIDTH=600&DMHEIGHT=600&DMX=0&DMY=0&DMROTATE=0 | Purdue University Libraries, Archives and Special Collections | unknown (needs-clearance) | Smith Hall during construction, 1912-1913 (rear creamery block)
cb211-3.jpg | https://earchives.lib.purdue.edu/utils/ajaxhelper/?CISOROOT=pbuildings&action=2&CISOPTR=1302&DMSCALE=102.04081632653&DMWIDTH=600&DMHEIGHT=600&DMX=0&DMY=0&DMROTATE=0 | Purdue University Libraries, Archives and Special Collections | unknown (needs-clearance) | Smith Hall from the north-west in snow (catalogued 1913; the one-storey west wing is in view): bay rhythm, piers, eaves
```

### south-hall (8 files, 8 needs-clearance)

```text
01-facade-wide-2026.jpg | https://www.purdue.edu/newsroom/2026/Q3/purdue-dedicates-south-hall-expanding-west-lafayette-on-campus-housing-by-nearly-900-beds/ | https://www.purdue.edu/newsroom/wp-content/uploads/2026/08/southhall-dedication.jpg | Purdue University | unknown [needs-clearance] | Completed hall (Aug 2026), wide view of main facade: 8 storeys red brick with cream precast frame bay, glazed lounge stack, punched windows, black canopy (876x493)
02-entrance-sign-tall.jpg | https://www.purdueexponent.org/campus/general_news/south-hall-dorm-still-missing-mailroom-residents-redirected/article_c006feff-7711-437d-a94d-a2c56fcc51af.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/2/65/26567e86-42cb-41e9-adb1-efcd13b6d483/6a8f64307e835.image.jpg | Alex Osburn / Purdue Exponent | unknown (Purdue Exponent, all rights reserved presumed) [needs-clearance] | Tall view of entrance: cream precast bay with glass lounge stack, black metal canopy, 'SOUTH HALL' monument sign, paver plaza (1354x1531)
03-monument-sign-entrance.jpg | https://www.purdueexponent.org/campus/features/south-hall-opens-doors-to-community/article_58a6b4e0-aceb-4284-9af5-a044789016d3.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/7/2e/72e69df2-5651-4772-8afd-d17d8922e13f/6a78fbbe0e96b.image.jpg | Claire Austin / Purdue Exponent | unknown (Purdue Exponent, all rights reserved presumed) [needs-clearance] | 'SOUTH HALL' monument sign (brick base, precast cap) on brick paver plaza; black canopy; yellow outdoor furniture; brick wings both sides (1600x1064)
04-balcony-stack-late-construction.jpg | https://www.housing.purdue.edu/get-reconnected/2026/03/special-feature3.html | https://www.housing.purdue.edu/images/get-reconnected/2026/ur-25-1681900-reconnectednl-feb-web-southhall2.jpg | Purdue University Residences | unknown [needs-clearance] | Near-complete exterior: brick wing end with stacked balconies framed in blue-grey metal; glazed corner stair/lounge at right (799x533)
05-ribbon-entrance-storefront.jpg | https://www.purdue.edu/newsroom/2026/Q3/purdue-dedicates-south-hall-expanding-west-lafayette-on-campus-housing-by-nearly-900-beds/ | https://www.purdue.edu/newsroom/wp-content/uploads/2026/08/southhall-ribbon.jpg | Purdue University | unknown [needs-clearance] | Ribbon cutting 7 Aug 2026 in front of storefront entrance and black canopy; brick paver plaza (876x493)
06-rendering-courtyard.jpg | https://www.housing.purdue.edu/my-housing/options/residence-halls/south-hall.html | https://www.housing.purdue.edu/images/_hero/hall-south-of-hillebrand-hero.jpg | Purdue University Residences | unknown [needs-clearance] | MSKTD rendering of courtyard side: brick wings with precast-framed bays and glazed lounge stacks (1600x900)
07-construction-2024-from-garage.jpg | https://www.purdueexponent.org/campus/campus-development-disruption-capital-fund-purdue-student-governmnet-west-lafayette-lafayette-purdue-board-of-trustees/article_f7ff59b0-6e03-11ef-a796-275d8df70790.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/5/b8/5b887758-6e10-11ef-8490-27fb45b377f1/66dded289399e.image.jpg | Leah Majeski / Purdue Exponent | unknown (Purdue Exponent, all rights reserved presumed) [needs-clearance] | Sept 2024 foundation/core construction from the top of McCutcheon Parking Garage; cranes; Hillenbrand towers behind (1600x1066)
08-construction-webcam-north.jpg | https://www.housing.purdue.edu/get-reconnected/2025/01/special-feature.html | https://www.housing.purdue.edu/images/get-reconnected/2025/01/webcam-embedded-in-article.png | Purdue University Residences | unknown [needs-clearance] | Construction webcam looking north: concrete cores and frame, Hillenbrand octagons/green roofs and towers behind (800x452)
```

### st-thomas (2 files, 1 needs-clearance)

```text
st-toms-bell-tower-commons.jpg | https://commons.wikimedia.org/wiki/File:St._Tom%27s_Bell_Tower.jpg | Communications535 | CC BY-SA 4.0 | bell tower: brick, stone lattice window, tile pyramid, metal cross
st-thomas-aerial-esri.jpg | Esri World Imagery (https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer, Esri, Maxar, Earthstar Geographics) | needs-clearance | made with reference/alt/tools/aerial.py, reference only
```

### stanley-coulter (10 files, 10 needs-clearance)

```text
w01.jpg	https://live.staticflickr.com/3687/19049161634_34e1eb3791_b.jpg	https://www.flickr.com/photos/rickm15/19049161634	unknown (needs-clearance)	1024x669
w02.jpg	https://live.staticflickr.com/65535/53918811592_9cbd7d3589_b.jpg	https://www.flickr.com/photos/courthouselover/53918811592	unknown (needs-clearance)	1024x525
w03.jpg	https://localist-images.azureedge.net/photos/40247450408613/card@2x/22c15906673f6d9fd4fe9b74846dd0d5828e2447.jpg	https://events.purdue.edu/stanley_coulter_hall	unknown (needs-clearance)	956x620
w06.jpg	https://images.fineartamerica.com/images/artworkimages/mediumlarge/3/stanley-coulter-hall-and-bell-tower-purdue-university-indiana-marsha-williamson-mohr.jpg	https://fineartamerica.com/featured/stanley-coulter-hall-and-bell-tower-purdue-university-indiana-marsha-williamson-mohr.html	unknown (needs-clearance)	900x598
w07.jpg	https://images.fineartamerica.com/images/artworkimages/mediumlarge/3/math-science-class-of-1950-and-stanley-coulter-buildings-purdue-university-indiana-marsha-williamson-mohr.jpg	https://fineartamerica.com/featured/math-science-class-of-1950-and-stanley-coulter-buildings-purdue-university-indiana-marsha-williamson-mohr.html	unknown (needs-clearance)	900x590
w08.jpg	https://www.mensetmanus.net/inspiration/purdue-interaction-garden/bigimages/anglefront.jpg	https://www.mensetmanus.net/inspiration/purdue-interaction-garden/page2.shtml	unknown (needs-clearance)	600x479
w09.jpg	https://www.mensetmanus.net/inspiration/purdue-interaction-garden/bigimages/sideright.jpg	https://www.mensetmanus.net/inspiration/purdue-interaction-garden/	unknown (needs-clearance)	600x479
w10.jpg	https://mensetmanus.nfshost.com/inspiration/purdue-interaction-garden/bigimages/straightfront.jpg	https://mensetmanus.nfshost.com/inspiration/purdue-interaction-garden/	unknown (needs-clearance)	600x479
w15.jpg	https://collections.lib.purdue.edu/timelines/storage/puhistorical/StanleyCoulterHall.jpg	https://collections.lib.purdue.edu/timelines/puhistorical	unknown (needs-clearance)	315x180
w16.jpg	https://cla.purdue.edu/academic/english/images/stanleycoulterhall.jpg	https://cla.purdue.edu/academic/english/	unknown (needs-clearance)	956x620
```

### statest (1 files, 1 needs-clearance)

```text
statest-aerial-esri.jpg | Esri World Imagery (https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer, Esri, Maxar, Earthstar Geographics) | needs-clearance | made with reference/alt/tools/aerial.py, reference only
```

### stewart (14 files, 13 needs-clearance)

```text
file	page_url	author	licence	note
west-portals-front.jpg	https://www.flickr.com/photos/46322885@N00/64978522	BoilerMap	needs-clearance (Flickr all rights reserved)	West lobby from the State St kerb: three tall limestone portals, 4x3 glazing, silver grille band, doors, broad granite stair with tube rails; main reference for the portals.
west-lobby-street.jpg	https://www.google.com/maps/@?api=1&map_action=pano&pano=1oCxnoDPRMA9xs5nUJzouw	Google Street View (via reference/hifi-v2/exteriors/stewart/01)	needs-clearance	West lobby seen obliquely from State St, planter, banners, lamp post, NW block behind.
west-portals-closeup.jpg	reference/hifi-v2/exteriors/stewart/02 (Purdue University Archives image, no URL recorded)	Purdue University Archives	needs-clearance	Close view of a portal: splayed limestone jambs, soffit downlights, door pairs, grille band.
west-relief-panel.jpg	https://www.flickr.com/photos/97578613@N08/39816070672	David Ellis	CC BY-NC-ND 2.0 (needs-clearance for commercial use)	Limestone relief panel on the south part of the west lobby wall.
west-lamp-planter.jpg	https://www.flickr.com/photos/97578613@N08/49601143513	David Ellis	CC BY-NC-ND 2.0 (needs-clearance for commercial use)	Long limestone planter with white flowers, fluted bollard lamps and small stone-framed windows south of the portals.
nw-block-west.jpg	https://www.google.com/maps/@?api=1&map_action=pano&pano=wAIHN7NdJxoKqHXyH8FSMw	Google Street View (via reference/hifi-v2/exteriors/stewart/05)	needs-clearance	NW block west face: stone base, two blue doors on landings, banded panel, belt course, five square windows, frieze.
south-facade.jpg	https://www.google.com/maps/@?api=1&map_action=pano&pano=vZePHDNffddr4Fnn5KufgQ	Google Street View (via reference/hifi-v2/exteriors/stewart/06)	needs-clearance	South face behind trees: 4-light window groups under the frieze, tile eave.
east-plaza.jpg	reference/hifi-v2/exteriors/stewart/07 (Purdue Operations image, no URL recorded)	Purdue University Operations	needs-clearance	East side toward the Union plaza: brick, office windows, entrance canopy.
air-from-se-mall.jpg	https://www.flickr.com/photos/40960234@N02/4427930020	Purdue University Admissions	needs-clearance (Flickr all rights reserved)	Elevated view looking NW over the Memorial Mall; Stewart SW corner, south face, tile skirts and flat decks at right.
dogwood-wing.jpg	https://www.flickr.com/photos/49901944@N00/473629144	K P	needs-clearance (Flickr all rights reserved)	Three-storey brick wing with tall 4-light groups in stone surrounds and an entrance with aluminium grille; used for the NE block faces (face not certain).
mall-axis-west.jpg	https://www.flickr.com/photos/11199582@N03/7528736514	Chris Harnish	needs-clearance (Flickr all rights reserved)	From Memorial Mall looking east at the lobby and portals.
sv-west-ne.jpg	https://www.google.com/maps/@?api=1&map_action=pano&pano=wAIHN7NdJxoKqHXyH8FSMw	Google Street View (via reference/hifi/stewart/sv-w1-ne)	needs-clearance	State St looking NE: NW block corner and lobby north end.
aerial-esri.jpg	https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer	Esri, Maxar, Earthstar Geographics	needs-clearance (Esri World Imagery terms)	Ortho z19, bbox world x 35..195, z 190..300, 4.4 px/m, north up; roof plan reference (tall parts lean ~0.25 h north).
```

### stone-hall (9 files, 6 needs-clearance)

```text
# file | page URL | image URL | author | licence
01-entry-bay-archive.jpg | https://collections.lib.purdue.edu/campus/buildings/71 | https://collections.lib.purdue.edu/campus/images/buildings/71-winthrop-e-stone-hall.jpeg | Purdue University Archives and Special Collections | unknown (needs-clearance)
02-entry-facade-red-tile-roof.jpg | https://www.flickr.com/photos/46322885@N00/64978787/ | https://live.staticflickr.com/28/64978787_f0d48a5cd7_c.jpg | BoilerMap | all rights reserved (needs-clearance)
03-entry-bay-closeup.jpg | https://www.flickr.com/photos/26329029@N06/27184987905/ | https://live.staticflickr.com/7187/27184987905_93c4493732_k.jpg | artistmac | CC BY-SA 2.0
04-west-face-from-fountain-plaza.jpg | https://www.flickr.com/photos/97578613@N08/13190112874/ | https://live.staticflickr.com/3701/13190112874_a51bb4c01a_k.jpg | David Ellis | CC BY-NC-ND 2.0 (needs-clearance)
05-west-face-sw-wing-from-plaza.jpg | https://www.flickr.com/photos/97578613@N08/13190162494/ | https://live.staticflickr.com/3696/13190162494_46fa135c49_k.jpg | David Ellis | CC BY-NC-ND 2.0 (needs-clearance)
06-east-facade-distant-from-nne.jpg | https://commons.wikimedia.org/wiki/File:University_Hall_Purdue_University_2016_03.jpg | https://upload.wikimedia.org/wikipedia/commons/thumb/1/15/University_Hall_Purdue_University_2016_03.jpg/1920px-University_Hall_Purdue_University_2016_03.jpg | Julian Herzog | CC BY 4.0
07-aerial-from-ese-east-and-south-facades.jpg | https://www.flickr.com/photos/9280188@N04/8541978351/ | https://live.staticflickr.com/8093/8541978351_ef7f07fdec_k.jpg | John Feister | all rights reserved (needs-clearance)
08-west-face-from-loeb-fountain.jpg | https://www.flickr.com/photos/judge-penitent/98876654/ | https://live.staticflickr.com/19/98876654_a313c14970_c.jpg | jamesmeisler | CC BY-NC-SA 2.0 (needs-clearance)
```

### tarkington (9 files, 9 needs-clearance)

```text
tarkington-wing-corner-and-center-block-housing-01.jpg | https://www.housing.purdue.edu/my-housing/options/residence-halls/tarkington.html | https://www.housing.purdue.edu/images/_hero/tarkington-exterior.jpg | Purdue University Housing | unknown, needs-clearance
tarkington-wing-corner-sign-courtyard-exponent-2018.jpg | https://www.purdueexponent.org/campus/2-28-18-tarkington-hall/image_0c29d9ae-1cd7-11e8-9bd4-6bbd421165e9.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/0/c2/0c29d9ae-1cd7-11e8-9bd4-6bbd421165e9/5a972da23dc4f.image.jpg | Purdue Exponent (staff photographer) | unknown, needs-clearance ("2/28/18 Tarkington Hall")
tarkington-center-block-entrance-sign-exponent-2017.jpg | https://www.purdueexponent.org/campus/9-10-17-tarkington-hall/image_41e9aeee-9680-11e7-b075-e7253595e48c.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/4/1e/41e9aeee-9680-11e7-b075-e7253595e48c/59b5cb7669241.image.jpg | Purdue Exponent (staff photographer) | unknown, needs-clearance ("9/10/17 Tarkington Hall")
tarkington-wing-corner-sign-coral-spandrels-exponent.jpg | https://www.purdueexponent.org/campus-building-stock-photos-tarkington-hall/image_250d15c2-ed75-11eb-8ca4-371e54dc60d0.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/2/50/250d15c2-ed75-11eb-8ca4-371e54dc60d0/60fdabaf5a2ab.image.jpg | Purdue Exponent (staff photographer) | unknown, needs-clearance ("Campus Building Stock Photos, Tarkington Hall")
tarkington-northwest-stair-tower-entrance-exponent.jpg | https://www.purdueexponent.org/campus-building-stock-photos-tarkington-hall-northwest/image_2fb8ca20-ed75-11eb-bf9a-17e879c71662.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/2/fb/2fb8ca20-ed75-11eb-bf9a-17e879c71662/60fdabc141646.image.jpg | Purdue Exponent (staff photographer) | unknown, needs-clearance ("Campus Building Stock Photos, Tarkington Hall Northwest")
tarkington-wing-corner-sign-exponent-2021.jpg | https://www.purdueexponent.org/campus/dormitory-stock-photos-tarkington/image_c3756f0c-1831-11ec-8906-739011e85154.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/c/37/c3756f0c-1831-11ec-8906-739011e85154/61455eff5ac98.image.jpg | Purdue Exponent (staff photographer) | unknown, needs-clearance ("Dormitory Stock Photos, Tarkington")
tarkington-wing-outside-exponent-2021.jpg | https://www.purdueexponent.org/tarkington-hall-outside/image_7ddddbb6-e4ea-11eb-8582-574f8e48e1e7.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/7/dd/7ddddbb6-e4ea-11eb-8582-574f8e48e1e7/60ef571703b68.image.jpg | Purdue Exponent (staff photographer) | unknown, needs-clearance ("Tarkington Hall outside")
tarkington-aerial-esri.jpg | https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer | https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/19/{y}/{x} (z19 tiles stitched, cropped; bounds N 40.4312690 S 40.4299133 W -86.9217414 E -86.9197351; ~0.227 m/px, north up) | Esri, Maxar, Earthstar Geographics, GIS User Community | Esri World Imagery terms, needs-clearance
tarkington-aerial-esri-grid.jpg | (derived from tarkington-aerial-esri.jpg) | same tiles with 10 m world grid overlay drawn using the OLD projection (x=(lon+86.91407)*111320*cos(40.42729deg), z=-(lat-40.42729)*110574); prefer recomputing from the lat/lon bounds | Esri, Maxar, Earthstar Geographics | Esri World Imagery terms, needs-clearance
```

### trec (2 files, 2 needs-clearance)

```text
fl-000-8413485771.jpg	https://www.flickr.com/photos/75594234@N08/8413485771/	PurdueRecWell	all rights reserved (needs-clearance)	TREC_Day10#6_completion_west
fl-001-8414585802.jpg	https://www.flickr.com/photos/75594234@N08/8414585802/	PurdueRecWell	all rights reserved (needs-clearance)	TREC_Day9#5
```

### tss (10 files, 9 needs-clearance)

```text
# Winifred Parker Hall (ex Third Street Suites / Griffin South; OSM way/327303065). Reference only. Photos (c) Sasaki — needs-clearance.
# page: https://www.sasaki.com/projects/purdue-university-third-street-suites/
sasaki-site-plan.jpg	https://www.sasaki.com/wp-content/uploads/2019/10/02-Purdue_site_30sc_2012_06_20_FULL-1800x1421.jpg	Sasaki	needs-clearance
sasaki-tss-dusk-corner.jpg	https://www.sasaki.com/wp-content/uploads/2019/10/03-IMG_1918.jpg	Sasaki	needs-clearance
sasaki-tss-dusk-green.jpg	https://www.sasaki.com/wp-content/uploads/2019/10/04-IMG_2024.jpg	Sasaki	needs-clearance
sasaki-tss-panels.jpg	https://www.sasaki.com/wp-content/uploads/2019/10/05-IMG_1852-1800x2700.jpg	Sasaki	needs-clearance
sasaki-tss-cafe.jpg	https://www.sasaki.com/wp-content/uploads/2019/10/06-HR_Starbucks_7963_1-1800x1039.jpg	Sasaki	needs-clearance
sasaki-tss-green.jpg	https://www.sasaki.com/wp-content/uploads/2019/10/07-IMG_1951.jpg	Sasaki	needs-clearance
sasaki-tss-storefront.jpg	https://www.sasaki.com/wp-content/uploads/2019/10/08-IMG_1960.jpg	Sasaki	needs-clearance
vpsl-winifred.jpg	https://www.purdue.edu/vpsl/news/perspectives-stories/fall-2021/_images/winifred-parker-hall.jpg	Purdue University VPSL	needs-clearance
```

### union (14 files, 4 needs-clearance)

```text
Purdue Memorial Union + Union Club Hotel: comparison references (not shipped)
union-aerial-esri-grid.jpg
  Esri World Imagery tiles (server.arcgisonline.com), cropped x160..330, z140..340 at 4 px/m with a 10 m grid drawn on.
  Author: Esri, Maxar and contributors. Licence: needs-clearance.
Already in the repo, reused for comparison:
  reference/hifi-v2/exteriors/union/01..08 + style-sheet.md (sources as listed in the style sheet):
    01 south facade: Julian Herzog, Wikimedia Commons, CC BY 4.0
    02 tower frontispiece: Diego Delso (DD02), Wikimedia Commons, CC BY-SA 4.0
    03 doorway and steps, 04 statue pier: Flickr, needs-clearance
    05 Union Club east: Diego Delso (DD33), Wikimedia Commons, CC BY-SA 4.0
    06 porte-cochere straight on: Google Street View frame, needs-clearance
    07 west terrace wing, 08 north facade: needs-clearance
  reference/hifi/union/: see sources.json there (Junkyardsparkle postcards public domain; Herzog CC BY 4.0;
    Amerique CC BY 3.0; Delso CC BY-SA 4.0).
```

### univ (9 files, 2 needs-clearance)

```text
01.jpg	https://commons.wikimedia.org/wiki/File:2816_px_-_University_Hall_Purdue_University_Fall_2006.JPG	Abhijitsathe	CC BY 3.0	2816x2112
02.jpg	https://commons.wikimedia.org/wiki/File:Purdue_University_Hall_-_panoramio.jpg	Bohao Zhao	CC BY 3.0	4000x3000
03.jpg	https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_08.jpg	Diego Delso	CC BY-SA 3.0	3198x3549
04.jpg	https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_09.jpg	Diego Delso	CC BY-SA 3.0	4009x3376
05.jpg	https://commons.wikimedia.org/wiki/File:Purdue_UniversityHall.jpg	unknown	Public domain	800x600
06.jpg	https://commons.wikimedia.org/wiki/File:University_Hall_Purdue_University_2016_01.jpg	Julian Herzog (Website)	CC BY 4.0	5450x3738
07.jpg	https://commons.wikimedia.org/wiki/File:University_Hall_Purdue_University_2016_02.jpg	Julian Herzog (Website)	CC BY 4.0	4731x3827
08.jpg	https://commons.wikimedia.org/wiki/File:University_Hall_Purdue_University_2016_03.jpg	Julian Herzog (Website)	CC BY 4.0	4608x3570
09.jpg	https://commons.wikimedia.org/wiki/File:UniversityHall.JPG	unknown	Public domain	2560x1920
```

### univ-church (2 files, 1 needs-clearance)

```text
University-Church---panoramio.jpg	https://commons.wikimedia.org/wiki/File:University_Church_-_panoramio.jpg	Bohao Zhao	CC BY 3.0
aerial-esri.jpg	Esri World Imagery (Esri, Maxar, Earthstar Geographics) via reference/alt/tools/aerial.py	Esri	reference only (needs-clearance)
```

### wabash-landing (4 files, 1 needs-clearance)

```text
riverfront-aerial-esri.jpg | Esri World Imagery (https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer, Esri, Maxar, Earthstar Geographics) | needs-clearance | made with reference/alt/tools/aerial.py, reference only, x 1000..1400 z 380..900 at 1.6 px/m
wabash-landing-055.jpg | Wikimedia Commons (https://commons.wikimedia.org/wiki/File:West_Lafayette_Indiana_Wabash_Landing_055.jpg, Chris Light at English Wikipedia) | CC BY-SA 3.0 | reference only, Wabash Landing shop fronts
boathouse-backside.jpg | Wikimedia Commons (https://commons.wikimedia.org/wiki/File:Boathouse_backside.jpg, Kuhl.phill) | CC BY-SA 4.0 | reference only, Purdue Crew boathouse bays
skyline-from-west-lafayette.jpg | Wikimedia Commons (https://commons.wikimedia.org/wiki/File:Lafayette_skyline_from_West_Lafayette.png, Huw Williams (Huwmanbeing)) | Public domain | reference only, converted to JPG; Hilton Garden Inn (right foreground) storey count and colours
```

### wang (10 files, 10 needs-clearance)

```text
cso-01.jpg | https://www.csoinc.net/wp-content/uploads/2026/02/01_Wang.jpg (project page https://www.csoinc.net/projects/seng-liang-wang-hall/) | CSO Architects (photographer not credited) | unknown (needs-clearance) | Seng-Liang Wang Hall from Northwestern Ave, NW corner | 1920x1080
cso-02.jpg | https://www.csoinc.net/wp-content/uploads/2026/02/02_Wang.jpg | CSO Architects (photographer not credited) | unknown (needs-clearance) | aerial from the SE, silver tower and radome | 1920x1080
ded-s.jpg | https://www.purdue.edu/uns/images/2014/wang-dedication.jpg (downscaled) | Purdue University News Service | unknown (needs-clearance) | street front with the entrance tower and canopy | 1000x681
rib-s.jpg | Purdue University News Service ribbon-cutting photo, 2014 (downscaled) | Purdue University News Service | unknown (needs-clearance) | entrance canopy | small
cso-03.jpg | https://www.csoinc.net/wp-content/uploads/2026/02/03_Wang.jpg | CSO Architects (photographer not credited) | unknown (needs-clearance) | the huddle room open to the corridor: white oval high table, drafting stools with orange seats, monitor cart, orange-backed shelf | 1280x720 (downscaled from 1920x1080)
cso-04.jpg | https://www.csoinc.net/wp-content/uploads/2026/02/04_Wang.jpg | CSO Architects (photographer not credited) | unknown (needs-clearance) | the ProEd corridor: navy wall with acrylic word panels, circle-relief panel, wood ProEd plaque, carpet tile, 2x2 ceiling | 1280x720 (downscaled from 1920x1080)
cso-05.jpg | https://www.csoinc.net/wp-content/uploads/2026/02/05_Wang.jpg | CSO Architects (photographer not credited) | unknown (needs-clearance) | the open workspace: white benching desks with frosted screens, blue task chairs, lime armchairs, glass offices | 1280x720 (downscaled from 1920x1080)
cso-06.jpg | https://www.csoinc.net/wp-content/uploads/2026/02/06_Wang.jpg | CSO Architects (photographer not credited) | unknown (needs-clearance) | the cafe: red box soffit with linear LEDs and pendants, orange end wall, glass-tile backsplash, granite waterfall bar | 1280x720 (downscaled from 1920x1080)
cso-07.jpg | https://www.csoinc.net/wp-content/uploads/2026/02/07_Wang.jpg | CSO Architects (photographer not credited) | unknown (needs-clearance) | the ProEd maker lab: green walls, butcher-block benches on black tool chests, white cabinets, orange cord reels | 1280x720 (downscaled from 1920x1080)
cso-08.jpg | https://www.csoinc.net/wp-content/uploads/2026/02/08_Wang.jpg | CSO Architects (photographer not credited) | unknown (needs-clearance) | a ProEd classroom: grey training tables, mesh chairs, patterned carpet tile (reference only, not built) | 1280x720 (downscaled from 1920x1080)
```

### wetherill (18 files, 14 needs-clearance)

```text
# Wetherill reference photos (reduced copies, <=640 px). file | source URL | author | licence | title
fl-47537137301.jpg | https://www.flickr.com/photos/33988281@N00/47537137301 | Brandon Bartoszek | all rights reserved (needs-clearance) | Wetherill Hall of Chemistry
fl-49472148173.jpg | https://www.flickr.com/photos/21820430@N02/49472148173 | tim_1522 | all rights reserved (needs-clearance) | Purdue University
fl-49472635906.jpg | https://www.flickr.com/photos/21820430@N02/49472635906 | tim_1522 | all rights reserved (needs-clearance) | Purdue University
fl-49472636006.jpg | https://www.flickr.com/photos/21820430@N02/49472636006 | tim_1522 | all rights reserved (needs-clearance) | Purdue University
fl-4427166189.jpg | https://www.flickr.com/photos/40960234@N02/4427166189 | Purdue University Admissions | all rights reserved (needs-clearance) | Wetherill Hall
fl-2384044263.jpg | https://www.flickr.com/photos/25266116@N07/2384044263 | ChicagoAtNight | CC BY-ND 2.0 | Wetherill Hall of Chemistry
fl-64938757.jpg | https://www.flickr.com/photos/46322885@N00/64938757 | BoilerMap | all rights reserved (needs-clearance) | Wetherill-Brown Connection
fl-46269178.jpg | https://www.flickr.com/photos/12738795@N00/46269178 | Traci Lawson | all rights reserved (needs-clearance) | The Chemistry Building
esri-ortho (not stored): Esri World Imagery tiles via data/raw/alt-academic-core/aerial.py | Esri, Maxar, Earthstar Geographics | reference only (needs-clearance)
# interior (reference/alt/wetherill/interior/, Dec 2026, for the lazy interior): file | source URL | author | licence | title
interior/i01-claridge-lecture.jpg | https://commons.wikimedia.org/wiki/File:Shelley_Claridge_at_Purdue_University,_lecture_experiment.jpg | Purdue University (YouTube still, 2021) | CC BY 3.0 | chemistry lecture hall, acoustic panels and demonstration bench
interior/i11-commons-sculpture.jpg | https://www.chem.purdue.edu/commons/images/Leighty%20Commons%20Photos/commons1.jpg (page https://www.chem.purdue.edu/commons/) | Purdue University Department of Chemistry | unknown (needs-clearance) | Leighty Commons, caffeine molecule sculpture
interior/i12-commons-busts.jpg | https://www.chem.purdue.edu/commons/images/Leighty%20Commons%20Photos/commons2.jpg | Purdue University Department of Chemistry | unknown (needs-clearance) | Leighty Commons, Nobel laureate busts
interior/i13-commons-study.jpg | https://www.chem.purdue.edu/commons/images/Leighty%20Commons%20Photos/commons3.jpg | Purdue University Department of Chemistry | unknown (needs-clearance) | Leighty Commons, study area
interior/i14-commons-cafe.jpg | https://www.chem.purdue.edu/commons/images/Leighty%20Commons%20Photos/commons4.jpg | Purdue University Department of Chemistry | unknown (needs-clearance) | Catalyst Cafe
interior/i15-commons-display.jpg | https://www.chem.purdue.edu/commons/images/Leighty%20Commons%20Photos/commons5.jpg | Purdue University Department of Chemistry | unknown (needs-clearance) | Shaping the Future Through Chemistry display wall
interior/i16-commons-hallway.jpg | https://www.chem.purdue.edu/commons/images/Leighty%20Commons%20Photos/commons6.jpg | Purdue University Department of Chemistry | unknown (needs-clearance) | hallway outside Lecture Room 200
```

### whistler (1 files, 1 needs-clearance)

```text
arch31.jpg | https://collections.lib.purdue.edu/campus/buildings/31 | Purdue University (campus buildings database) | unknown (needs-clearance) | Whistler Hall exterior today
```

### wiley (19 files, 18 needs-clearance)

```text
wiley-hall-center-entrance-housing-01.jpg | https://www.housing.purdue.edu/my-housing/options/residence-halls/wiley.html | https://www.housing.purdue.edu/images/_hero/20251210_wiley-hall-exterior-hero.jpg | Purdue University Housing | unknown, needs-clearance
wiley-hall-center-block-lounge-housing-02.jpg | https://www.housing.purdue.edu/my-housing/options/residence-halls/index.html | https://www.housing.purdue.edu/images/_hero/wiley-exterior.jpg | Purdue University Housing | unknown, needs-clearance
wiley-dining-south-gable-and-east-wing-scholer-01.jpg | http://www.scholer.com/portfolio/education/colleges_universities/pu_wl/wiley_dining.html | http://www.scholer.com/images/portfolio/education/colleges_universities/pu_wl/wiley_dining/0510-07.jpg | Scholer Corporation (architect) | unknown, needs-clearance
wiley-dining-west-gable-entrance-plaza-uns-2008.jpg | https://web.archive.org/web/2024/https://www.purdue.edu/uns/x/2008b/080731GlebeOpening.html | https://www.purdue.edu/uns/images/+2008/wiley-ext.jpg | Purdue News Service (Jim Schenke?) | unknown, needs-clearance
wiley-dining-west-gable-detail-ribbon-uns-2008.jpg | https://web.archive.org/web/2024/https://www.purdue.edu/uns/x/2008b/080731GlebeOpening.html | https://www.purdue.edu/uns/images/+2008/dining-court-ribbon.jpg | Purdue News Service | unknown, needs-clearance
wiley-hall-wing-stair-tower-entrance-flickr.jpg | https://www.flickr.com/photos/agius/74651195 | https://live.staticflickr.com/36/74651195_7a1eae2975_b.jpg | agius | CC BY 2.0
wiley-dining-west-gable-dusk-context-flickr.jpg | https://www.flickr.com/photos/50626594@N00/48061445073 | https://live.staticflickr.com/65535/48061445073_054b13bc99_b.jpg | sajidmc | All rights reserved (Flickr), needs-clearance
wiley-hall-wing-long-face-hoppers-open-exponent-2021.jpg | https://www.purdueexponent.org/campus/8-25-21-wiley-hall/image_ee5895d6-05e0-11ec-8fb7-5fb2c6dbaac4.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/e/e5/ee5895d6-05e0-11ec-8fb7-5fb2c6dbaac4/6126a47122d4a.image.jpg | Purdue Exponent (staff photographer) | unknown, needs-clearance ("8/25/21 Wiley Hall")
wiley-hall-wing-sign-stair-tower-exponent-01.jpg | https://www.purdueexponent.org/campus/dormitory-stock-photos-wiley-1/image_7cd9f410-1830-11ec-a593-27ae426d3dbf.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/7/cd/7cd9f410-1830-11ec-a593-27ae426d3dbf/61455cdb66bc3.image.jpg | Purdue Exponent (staff photographer) | unknown, needs-clearance ("Dormitory Stock Photos, Wiley 1")
wiley-hall-wing-sign-stair-tower-walk-exponent-02.jpg | https://www.purdueexponent.org/campus/dormitory-stock-photos-wiley-2/image_dae57a74-1831-11ec-bad2-f3d796460544.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/d/ae/dae57a74-1831-11ec-bad2-f3d796460544/61455f26a9423.image.jpg | Purdue Exponent (staff photographer) | unknown, needs-clearance ("Dormitory Stock Photos, Wiley 2")
wiley-hall-wing-sign-limestone-base-block-exponent.jpg | https://www.purdueexponent.org/campus-building-stock-photos-wiley-hall/image_3a328a0e-ed75-11eb-b326-473929e7bd72.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/3/a3/3a328a0e-ed75-11eb-b326-473929e7bd72/60fdabd2cdbde.image.jpg | Purdue Exponent (staff photographer) | unknown, needs-clearance ("Campus Building Stock Photos, Wiley Hall")
wiley-dining-west-face-winter-exponent-2026.jpg | https://www.purdueexponent.org/multimedia/01-31-26-wiley-dining-court/image_2b45047a-b286-4691-b52a-0ab8e9d58262.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/2/b4/2b45047a-b286-4691-b52a-0ab8e9d58262/697e94940f728.image.jpg | Purdue Exponent (staff photographer) | unknown, needs-clearance ("01/31/26 Wiley Dining Court")
wiley-dining-west-gable-russell-st-exponent-2020.jpg | https://www.purdueexponent.org/campus/3-24-20-wiley-dining-hall/image_5d6d8c90-6e27-11ea-8bf3-8beb037d9c94.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/5/d6/5d6d8c90-6e27-11ea-8bf3-8beb037d9c94/5e7a97f1d1fe1.image.jpg | Purdue Exponent (staff photographer) | unknown, needs-clearance ("3/24/20 Wiley Dining Hall")
wiley-aerial-esri.jpg | https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer | https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/19/{y}/{x} (z19 tiles stitched, cropped; bounds N 40.4301379 S 40.4279675 W -86.9218004 E -86.9197941; ~0.227 m/px, north up) | Esri, Maxar, Earthstar Geographics, GIS User Community | Esri World Imagery terms, needs-clearance
wiley-aerial-esri-grid.jpg | (derived from wiley-aerial-esri.jpg) | same tiles with 10 m world grid overlay drawn using the OLD projection (x=(lon+86.91407)*111320*cos(40.42729deg), z=-(lat-40.42729)*110574); prefer recomputing from the lat/lon bounds | Esri, Maxar, Earthstar Geographics | Esri World Imagery terms, needs-clearance
lobby/wiley-lobby-grilled-cheese-exponent.jpg | https://www.purdueexponent.org/multimedia/students-hanging-out-in-wiley-lobby-for-grilled-cheese-night/image_fc093d80-4588-48a5-af48-60b099999349.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/f/c0/fc093d80-4588-48a5-af48-60b099999349/6918cccbce445.image.jpg | Purdue Exponent (staff photographer) | unknown, needs-clearance ("Students hanging out in Wiley lobby for Grilled Cheese Night", Nov 2025)
lobby/wiley-lobby-waffle-band-exponent-2026.jpg | https://www.purdueexponent.org/multimedia/wiley-waffle-night/image_05234308-5dc7-43be-823e-7f1e6a76ce78.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/0/52/05234308-5dc7-43be-823e-7f1e6a76ce78/69a267f875c63.image.jpg | Purdue Exponent (staff photographer) | unknown, needs-clearance ("2/27/26 Band playing")
lobby/wiley-lobby-waffle-group-exponent-2026.jpg | https://www.purdueexponent.org/multimedia/wiley-waffle-night/image_2a8b7fba-774b-4e23-9863-dff5e5a94bc7.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/2/a8/2a8b7fba-774b-4e23-9863-dff5e5a94bc7/69a267f4ae115.image.jpg | Purdue Exponent (staff photographer) | unknown, needs-clearance ("2/27/26 Group waffles")
lobby/wiley-halloween-1-exponent-2013.jpg | https://www.purdueexponent.org/wiley-hall-halloween/image_36ad6e90-4296-11e3-98e1-0019bb30f31a.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/3/6a/36ad6e90-4296-11e3-98e1-0019bb30f31a/5273121b3c195.preview-600.jpg | Purdue Exponent | unknown, needs-clearance ("Wiley Hall Halloween", 2013; red accent wall, wood panels, cove light)
```

### windsor (61 files, 54 needs-clearance)

```text
# filename | source page URL | author | licence | what it shows (hall, camera direction)
# Camera directions are inferred from the plan (world x east, z south) and are estimates unless stated.
wood-concave-east-facade-from-drive-looking-W.jpg | https://commons.wikimedia.org/wiki/File:Windsor_Halls.jpg | KMart4Cite | CC BY-SA 4.0 | Wood Hall concave (east) facade seen across Windsor Circle from the entry drive; Commons caption "View looking toward Wood Hall". Right edge: limestone oriel of the Warren/Shealy apex pavilion. Camera looks W.
wood-entrance-tower-postcard-1940s-looking-W.jpg | https://commons.wikimedia.org/wiki/File:Wood_Hall,_Purdue_University,_West_Lafayette,_Indiana_(77507).jpg | Tichnor Brothers (publisher), Boston Public Library scan | Public domain | 1930-45 linen postcard of Wood Hall's limestone centre frontispiece (entrance tower) on the concave east facade. Camera looks W.
wood-concave-facade-circle-wide-looking-W.jpg | https://www.flickr.com/photos/132365164@N05/18314897164/ | Brittany Thomas (brittanyvthomas) | all rights reserved (needs-clearance) | Wood Hall whole concave east facade from the drive, Windsor Circle island with statue in front. Camera looks W.
wood-concave-facade-circle-statue-looking-W.jpg | https://www.flickr.com/photos/tracilawson/46269419/ | Traci Lawson (tracilawson) | all rights reserved (needs-clearance) | Wood Hall (owner's title) centre tower and concave wings in summer, statue island in front. Camera looks W.
wood-circle-tired-boy-statue-hdr-looking-W.jpg | https://www.flickr.com/photos/lurie/52213781140/ | Jonathan Lurie | all rights reserved (needs-clearance) | Tired Boy statue on round limestone plinth in Windsor Circle (pink flower bed), Wood Hall concave facade behind (HDR). Camera looks W.
wood-concave-facade-circle-wide2-looking-W.jpg | https://www.flickr.com/photos/58368925@N07/7370942194/ | Haoan Liu (haoanliu) | all rights reserved (needs-clearance) | Wood Hall whole concave facade across Windsor Circle (flower ring + statue), wide angle, full length incl. both ends. Camera looks W.
wood-centre-tower-circle-bw-looking-W.jpg | https://www.flickr.com/photos/25953985@N08/36206438333/ | Richard Novak (OldChE) | all rights reserved (needs-clearance) | Wood Hall centre frontispiece, flanking cross gables and chimneys, circle flower bed in front, B&W 8/19/17. Camera looks W.
wood-centre-tower-close-banner-looking-W.jpg | https://www.flickr.com/photos/28653886@N00/330337675/ | Suan Aik Yeo (Suan Aik) | all rights reserved (needs-clearance) | Wood Hall centre limestone frontispiece close (Tudor-arch door, flat-fronted bay on floors 2-3, carved panels, niche in gable), statue island with yellow curb. Camera looks W.
wood-centre-walk-flowerbed-dusk-looking-W.jpg | https://www.purdueexponent.org/campus/dormitory-stock-photos-windsor-wood-1/image_30439288-182f-11ec-b8d0-77c45a68b915.html | Purdue Exponent staff photographer | unknown, (c) Purdue Exponent (needs-clearance) | Exponent caption "Wood": centre entrance tower at dusk with a straight walk and flower bed leading to it, lanterns lit. Camera looks W (inferred).
wood-centre-walk-flowerbed-portrait-looking-W.jpg | https://www.purdueexponent.org/campus/dormitory-stock-photos-windsor-wood-2/image_16826406-1833-11ec-90ea-2310613ab880.html | Purdue Exponent staff photographer | unknown, (c) Purdue Exponent (needs-clearance) | Exponent caption "Wood": same centre entrance tower, portrait framing, walk with central flower strip. Camera looks W (inferred).
windsor-circle-tired-boy-statue-close.jpg | https://www.flickr.com/photos/25953985@N08/36826503296/ | Richard Novak (OldChE) | all rights reserved (needs-clearance) | Close-up of the bronze "Tired Boy - Faith in a Woman" statue on its round limestone plinth with bronze plaque, Windsor Circle (near Wood entrance). B&W.
windsor-circle-statue-snow-wood-entrance-looking-W.jpg | https://www.flickr.com/photos/english106/4357754921/ | English106 (English106) | CC BY 2.0 | Tired Boy statue in snow with Wood Hall's Tudor-arch entrance, stone terrace balustrade and post-top lamp behind. Camera looks W.
windsor-circle-statue-wood-person-looking-W.jpg | https://www.purdueexponent.org/campus/emily-royster-windsor/image_f52a9398-dc2b-517b-a505-82b063e1b3b1.html | Purdue Exponent staff photographer | unknown, (c) Purdue Exponent (needs-clearance) | Windsor Circle (statue, flower ring) with Wood Hall's whole concave facade in evening sun; a person in foreground. Camera looks W.
wood-bike-rack-bw.jpg | https://www.flickr.com/photos/25953985@N08/36178841384/ | Richard Novak (OldChE) | all rights reserved (needs-clearance) | Bike rack (galvanised wave/loop rack) against Wood Hall brick wall with iron grille, B&W.
wood-window-iron-grille-wall-lantern-bw.jpg | https://www.flickr.com/photos/25953985@N08/36206435133/ | Richard Novak (OldChE) | all rights reserved (needs-clearance) | Wood Hall detail: wrought-iron grille over narrow window in brick, limestone frontispiece face with bracketed wall lantern, B&W.
duhme-south-apex-entrance-pavilion-looking-N.jpg | https://www.flickr.com/photos/david44149/25991315458/ | David Ellis (David441491) | CC BY-NC-ND 2.0 | Ophelia Duhme Hall apex (outer, convex) facade: central gabled pavilion with 2-storey limestone oriel over Tudor-arch door, wings receding both sides, curved drive with yellow curb. Camera looks N (Duhme apex faces S).
duhme-apex-pavilion-dusk.jpg | https://www.flickr.com/photos/zhufenghuang/5573478503/ | Zirui.Huang (Zirui Huang) | all rights reserved (needs-clearance) | Duhme Hall (owner's title) apex pavilion at dusk, wide angle, lit windows, oriel and Tudor door. Camera looks N (inferred).
duhme-courtyard-garden-planters.jpg | https://www.flickr.com/photos/tracilawson/46269380/ | Traci Lawson (tracilawson) | all rights reserved (needs-clearance) | Duhme Hall (owner's title) inner courtyard garden: paved walk, round concrete planters, hedges, concave wings with cross gable at centre. Direction uncertain.
duhme-front-door-leaded-glass.jpg | https://www.flickr.com/photos/tracilawson/46269456/ | Traci Lawson (tracilawson) | all rights reserved (needs-clearance) | Duhme front door: dark wood door with leaded/stained glass panel (diamond leading, blue shield/emblem).
duhme-sign-care-honors-college.jpg | https://www.purdueexponent.org/campus/dormitory-stock-photos-windsor-duhme-sign/image_ab544492-1832-11ec-9cbe-cf952857b30b.html | Purdue Exponent staff photographer | unknown, (c) Purdue Exponent (needs-clearance) | Freestanding post sign: gold header "PURDUE UNIVERSITY", "DUHME HALL", "CARE HONORS COLLEGE" on black panel between black posts.
duhme-door-bronze-plaque-carved-surround.jpg | https://www.purdueexponent.org/campus/dormitory-stock-photos-windsor-duhme-vintage-sign/image_c1fa24b4-1832-11ec-891f-ffae962a2736.html | Purdue Exponent staff photographer | unknown, (c) Purdue Exponent (needs-clearance) | Duhme entrance: brass plaque "DUHME HALL" on brick beside carved limestone Tudor-arch surround (shield, foliage spandrels), dark door with leaded glass light.
shealy-north-apex-entrance-pavilion-looking-S.jpg | https://www.flickr.com/photos/92995734@N00/20958835/ | Janine Wright | all rights reserved (needs-clearance) | Shealy Hall apex pavilion close: oriel over Tudor door, carved shield/lion niche in gable, copper-green gutters and downspouts, tall chimney, steps with rails. Camera looks S (Shealy apex faces N).
shealy-apex-entrance-walk-portrait.jpg | https://www.purdueexponent.org/campus/dormitory-stock-photos-windsor-shealy-1/image_462a9f1a-182f-11ec-9ab2-4b5a9340b1d5.html | Purdue Exponent staff photographer | unknown, (c) Purdue Exponent (needs-clearance) | Exponent caption "Shealy": entrance pavilion with oriel at dusk, long straight walk across lawn to the door. Camera looks S (inferred).
shealy-apex-pavilion-dusk-oblique.jpg | https://www.purdueexponent.org/campus/dormitory-stock-photos-windsor-shealy-dusk/image_5b6861f0-182f-11ec-b4c1-23e534b65aad.html | Purdue Exponent staff photographer | unknown, (c) Purdue Exponent (needs-clearance) | Exponent caption "Shealy": pavilion and one wing at dusk, oblique view showing the gable, oriel, chimney and wing cross gables.
shealy-shaded-side-bw.jpg | https://www.flickr.com/photos/25953985@N08/36826507286/ | Richard Novak (OldChE) | all rights reserved (needs-clearance) | Shealy Hall (owner's title), shaded side of a wing behind trees, B&W.
shealy-door-bronze-plaque.jpg | https://www.purdueexponent.org/campus/dormitory-stock-photos-windsor-shealy-vintage-sign/image_d03c9174-1832-11ec-90ac-2bdcb51cb9c4.html | Purdue Exponent staff photographer | unknown, (c) Purdue Exponent (needs-clearance) | Shealy entrance: verdigris bronze plaque on brick beside carved limestone Tudor-arch door surround; dark door with glazed upper panel.
shealy-roof-replacement-scaffold-circle-2024.jpg | https://www.purdueexponent.org/9-5-24-shealy-residence-hall-roof/image_7451328e-6e10-11ef-bc68-a75a5bd2641e.html | Purdue Exponent staff photographer | unknown, (c) Purdue Exponent (needs-clearance) | Shealy Hall during roof replacement (Sep 2024): scaffolding round the wing, roof stripped to deck, end and cross gables visible; Windsor Circle statue island in foreground. Camera looks roughly SE (inferred).
warren-south-apex-pavilion-from-parking-looking-N.jpg | https://www.purdueexponent.org/campus/1-9-2022-warren-outside/image_142d15ee-719c-11ec-95b0-7b55bdc4896a.html | Purdue Exponent staff photographer | unknown, (c) Purdue Exponent (needs-clearance) | Warren Hall apex pavilion (oriel, steps with iron rail) and west wing with cross gables, seen from the parking area; newer tan-brick building at right. Camera looks N (inferred: Warren apex faces S).
warren-apex-pavilion-and-wing-dormers-looking-NE.jpg | https://www.purdueexponent.org/campus/1-9-2-22-students-moving-into-warren-hall/image_178d3f5c-719c-11ec-b8df-33bdcf3e35d7.html | Purdue Exponent staff photographer | unknown, (c) Purdue Exponent (needs-clearance) | Warren Hall pavilion (oriel, louvred gable) and adjoining wing with three gabled dormers + wall gables, large ground-floor lounge windows, basement window wells. Oblique.
warren-door-bronze-plaque.jpg | https://www.purdueexponent.org/campus/dormitory-stock-photos-windsor-warren-vintage-sign/image_e35e2c68-1832-11ec-9c30-070b4d787f32.html | Purdue Exponent staff photographer | unknown, (c) Purdue Exponent (needs-clearance) | Warren entrance: verdigris bronze "WARREN" plaque beside carved limestone Tudor-arch surround with shield, dark door with glazed panel.
warren-door-plaque-closeup.jpg | https://www.purdueexponent.org/campus/1-9-2022-warren-hall-sign/image_1063a022-719c-11ec-8cff-1f2037fc5656.html | Purdue Exponent staff photographer | unknown, (c) Purdue Exponent (needs-clearance) | Warren entrance plaque and carved arch, close.
street-pavilion-oriel-broad-steps-probably-vawter-N-apex.jpg | https://www.purdueexponent.org/campus-building-stock-photos-windsor-hall/image_4687cd96-ed75-11eb-a3db-8fc309db6fff.html | Purdue Exponent staff photographer | unknown, (c) Purdue Exponent (needs-clearance) | Exponent "Windsor Hall" stock (Jul 2021): apex pavilion with 2-storey oriel, three louvred openings in the gable (single-pair-single), broad frontal steps with limestone cheek blocks straight up from a city-street sidewalk. Hall not captioned; by elimination of gable-top details (Duhme 1 louvre, Warren 2 louvres + niche, Shealy shield) probably Vawter's north apex on Third St. Camera looks S if so.
windsor-dining-entrance-arch-walk.jpg | https://www.flickr.com/photos/studentlifeatpurdue/40543107311/ | Purdue Student Life (studentlifeatpurdue) | all rights reserved (needs-clearance) | Windsor Dining Court entrance: wrought-iron arch "WINDSOR DINING" on brick piers with limestone caps and lanterns, covered walk with railing leading to a small hipped-roof entry pavilion between hall wings.
windsor-dining-arch-sign-lantern.jpg | https://www.purdueexponent.org/campus/1-10-22-windsor-dining-hall-sign/image_d4970bb8-7292-11ec-adcf-67c9f72219d3.html | Purdue Exponent staff photographer | unknown, (c) Purdue Exponent (needs-clearance) | Windsor Dining arch close: lit lantern on brick pier, limestone pier cap, entry pavilion and walk behind.
windsor-dining-arch-entry-pavilion.jpg | https://www.purdueexponent.org/10-26-22-students-thoughts-windsor-entry/image_46fc6486-556f-11ed-ad8c-43a0fb705be6.html | Purdue Exponent staff photographer | unknown, (c) Purdue Exponent (needs-clearance) | Windsor Dining arch with the hipped slate-roof entry pavilion behind, hall facade (paired casements) at left.
windsor-dining-arch-snow-sunset.jpg | https://www.purdueexponent.org/campus/windsor-dining-court/image_0b37b1ce-2e43-5e1a-96a2-833bf4419c50.html | Purdue Exponent staff photographer | unknown, (c) Purdue Exponent (needs-clearance) | Windsor Dining arch at sunset in snow, looking outward from the walk toward a parking lot / street.
windsor-lantern-gatepost-fall.jpg | https://www.flickr.com/photos/caseydexter/2487102876/ | Casey A. Dexter (dexterca) | all rights reserved (needs-clearance) | Wrought-iron shepherd-crook lantern on a carved limestone gate post (Gothic gabled cap) with a hall wing behind, fall colour.
windsor-lantern-gatepost-silhouette.jpg | https://www.purdueexponent.org/campus/3-2-23-scenes-from-campus-windsor-light/image_34356624-b792-11ed-a93e-6786db661e57.html | Purdue Exponent staff photographer | unknown, (c) Purdue Exponent (needs-clearance) | Same type of iron lantern on paired limestone gate posts, silhouetted at dusk with a hall behind.
windsor-lampposts-night.jpg | https://www.purdueexponent.org/campus/exponent-unsolved-windsor-edition-lampposts/image_2d643440-9524-11ee-9220-c3db1f88919b.html | Purdue Exponent staff photographer | unknown, (c) Purdue Exponent (needs-clearance) | Black post-top lanterns lighting a courtyard walk at night, hall facade behind.
windsor-drive-snow-toward-wood-looking-W.jpg | https://www.purdueexponent.org/gallery/2-2-23-scenes-from-campus-windsor-snow/image_d7302c04-a1c8-11ed-b012-6348af170b04.html | Purdue Exponent staff photographer | unknown, (c) Purdue Exponent (needs-clearance) | Snow view down the entry drive between two apex pavilions (Warren at right? Shealy at left?) toward Wood's concave facade. Camera looks W (inferred).
windsor-drive-toward-wood-spring-looking-W.jpg | https://www.flickr.com/photos/kat1980/473632560/ | K P (CatTrees) | all rights reserved (needs-clearance) | Entry drive with Wood's concave facade at the end and an apex pavilion/wing at right; spring. Camera looks W (inferred).
windsor-garden-lawn-wing-1.jpg | https://www.flickr.com/photos/kat1980/473632572/ | K P (CatTrees) | all rights reserved (needs-clearance) | "Windsor garden": lawn with trees, bollard light, wing facade behind.
windsor-garden-lawn-wing-2.jpg | https://www.flickr.com/photos/kat1980/473632574/ | K P (CatTrees) | all rights reserved (needs-clearance) | "Windsor garden": wing facade with dormers, flowering trees, bollard lights, steps.
windsor-oriel-closeup.jpg | https://www.flickr.com/photos/ge1910/2758618434/ | *GE* | all rights reserved (needs-clearance) | Close-up of an apex pavilion limestone oriel (canted bay, carved panels) through trees; hall unknown.
windsor-reflection-drive.jpg | https://www.flickr.com/photos/149391784@N03/29166630477/ | Edward Tseng (Edwar9487) | all rights reserved (needs-clearance) | Puddle reflection on the drive between halls, Wood facade at the end.
windsor-gable-oblique-sunglasses.jpg | https://www.flickr.com/photos/chelchica89/2406231970/ | Rachel Paczolt (chelchica89) | all rights reserved (needs-clearance) | Oblique of a pavilion gable and wing (colour shifted, shot through sunglasses).
windsor-winter-trees.jpg | https://www.flickr.com/photos/acalabrese/257918248/ | Annette Calabrese (anndisaster23) | all rights reserved (needs-clearance) | Winter: hall gables behind a bare tree.
street-pavilion-oriel-red-tree-fall-probably-vawter.jpg | https://www.purdueexponent.org/campus/scenes-fall-around-campus-windsor-fall/image_0116e096-7363-11ee-9a66-7770e204e3f6.html | Purdue Exponent staff photographer | unknown, (c) Purdue Exponent (needs-clearance) | Same street-facing apex pavilion as street-pavilion-oriel-broad-steps-probably-vawter-N-apex.jpg (oriel, broad steps to the sidewalk, street with bike lane and yellow lines), oblique with one wing receding right; fall. Probably Vawter on Third St, camera looks SE.
windsor-gable-snow-detail.jpg | https://www.purdueexponent.org/campus/winter-storm-runoff-breaches-windsor-residences-rooms/image_b5e6946f-c539-5279-84cd-548ac5e6c82d.html | Purdue Exponent staff photographer | unknown, (c) Purdue Exponent (needs-clearance) | Detail: wall gable with limestone coping and ball finial, slate/shingle roof with snow, casement window.
windsor-from-beach-volleyball-far.jpg | https://www.flickr.com/photos/agius/8990405/ | Andrew Evans (agius) | CC BY 2.0 | Windsor long facade seen across the beach volleyball courts and tennis courts (far view). Direction uncertain.
windsor-tarkington-aerial-low.jpg | https://www.flickr.com/photos/tc1234c/664957062/ | T.C. Chang (tc1234c) | all rights reserved (needs-clearance) | Low-res oblique aerial from a plane: Windsor complex (diamonds of V-wings) with Tarkington nearby, winter.
windsor-distant-through-trees.jpg | https://www.flickr.com/photos/ge1910/2757743763/ | *GE* | all rights reserved (needs-clearance) | Distant hall facade through trees across a lawn with fencing/construction.
duhme-db-south-apex-pavilion-curved-drive.jpg | https://collections.lib.purdue.edu/campus/buildings/351 | Purdue University Libraries, Campus Buildings database | unknown (needs-clearance) | Official DB photo of Ophelia Duhme Hall: apex pavilion (single louvre at gable top, oriel floors 2-3, Tudor door, side steps) and both wings receding, yellow-curbed curved drive. Camera looks N.
vawter-db-entrance-pavilion-no-oriel.jpg | https://collections.lib.purdue.edu/campus/buildings/353 | Purdue University Libraries, Campus Buildings database | unknown (needs-clearance) | Official DB photo of Everett B. Vawter Hall: a 4-bay brick gable pavilion WITHOUT oriel; plain limestone door surround with lantern, stair with iron rails, paired casements, carved stone panel between the two gable-floor windows, flat-roofed dormer at right. Probably the courtyard/lawn-side lobby entrance. Direction unknown.
warren-db-apex-pavilion-from-drive-looking-NE.jpg | https://collections.lib.purdue.edu/campus/buildings/354 | Purdue University Libraries, Campus Buildings database | unknown (needs-clearance) | Official DB photo of Warren Hall: apex pavilion (oriel, two louvres flanking a carved niche at gable top), east wing with wall gables and chimney, Wood's concave facade across the lawn at far left; drive with double yellow line. Camera looks N-NE.
probably-vawter-NW-wing-and-dining-service-block.jpg | https://www.purdueexponent.org/multimedia/outdoor-study-spaces-purdue/image_f3bf08dc-fe8b-11ef-99a8-f7e6c992f886.html | Kaylee Klimek (Purdue Exponent) | unknown, (c) Purdue Exponent (needs-clearance) | Lawn with picnic tables; hall pavilion at right (louvred gable top, tall ground-floor lounge windows, double flight of steps with rails down to a lower door), wing with four wall gables receding left; at far left a low flat-roofed brick block and parking with a van (probably the dining-court service side). Hall not captioned; probably Vawter seen from the north-west lawn, camera looks SE/S.
windsor-dining-court-roof-parapet-night.jpg | https://www.purdueexponent.org/campus/exponent-unsolved-windsor-edition-dining-court-light/image_5c771cdc-954e-11ee-a16a-276e09440475.html | Ella Moss (Purdue Exponent) | unknown, (c) Purdue Exponent (needs-clearance) | Night: Windsor Dining Court roof edge, brick parapet with limestone coping and a brick pier, hall wall gables with casements behind. Shows the dining court is a flat-roofed brick block below the hall eaves.
windsor-dining-court-foundation-2004.jpg | https://www.purdueexponent.org/campus/residence-halls-receive-face-lift-during-summer/image_3e9cf27b-5e24-505c-98c2-96aa35ecbbfa.html | Molly McClure (Purdue Exponent) | unknown, (c) Purdue Exponent (needs-clearance) | 2004 construction: concrete basement walls of the new Windsor Dining Court in front of a hall wing (low-res, 22 KB).
windsor-from-tennis-courts.jpg | https://www.purdueexponent.org/campus/tennis-courts-remain-unused-for-better/image_880105c8-e790-11e3-8dbb-0017a43b2370.html | Emily Sterneman (Purdue Exponent) | unknown, (c) Purdue Exponent (needs-clearance) | Disused tennis courts "between Brown Apartments and Windsor Hall"; Brown Apts at left, a Windsor gable end and wings in the distance. Low-res.
```

### wl-library (2 files, 0 needs-clearance)

```text
wl-library-commons.jpg | https://commons.wikimedia.org/wiki/File:West_Lafayette_Public_Library.jpg | Moon motif | CC BY-SA 3.0 | south (Columbia St) face: brick piers, glass bays with sunshades, curved-top glass entry
wl-library-aerial-commons.jpg | https://commons.wikimedia.org/wiki/File:West_Lafayette,_Indiana_Public_Library_and_urban_spread.jpg | Qsthomson | CC BY-SA 3.0 | aerial, flat white roof
```

### young-hall (26 files, 26 needs-clearance)

```text
ea-1090.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/1090 | https://earchives.lib.purdue.edu/iiif/2/pbuildings:1090/full/full/0/default.jpg | Purdue University Libraries, Archives and Special Collections | Courtesy of University News Service, rights unknown (needs-clearance) | Young Hall 2004-07-12 colour (Nikon D1X): east face, 9 floors of curtain-wall grid with white aluminium mullions, beige and rose porcelain-enamel panels, windows in alternate modules, recessed ground floor on piers, scalloped porte-cochere
ea-2840.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/2840 | https://earchives.lib.purdue.edu/iiif/2/pbuildings:2840/full/full/0/default.jpg | Purdue University Libraries, Archives and Special Collections | Courtesy of University News Service, rights unknown (needs-clearance) | Young Hall exterior 2004-07-12 colour: porte-cochere with wave fascia on thin posts, curved drive
ea-1414.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/1414 | https://earchives.lib.purdue.edu/iiif/2/pbuildings:1414/full/full/0/default.jpg | Purdue University Libraries, Archives and Special Collections | Copyright Purdue University Libraries, all rights reserved (needs-clearance) | Architect drawing of Young Graduate House
ea-1415.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/1415 | https://earchives.lib.purdue.edu/iiif/2/pbuildings:1415/full/full/0/default.jpg | Purdue University Libraries, Archives and Special Collections | Copyright Purdue University Libraries, all rights reserved (needs-clearance) | Young Graduate House photograph
ea-1416.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/1416 | https://earchives.lib.purdue.edu/iiif/2/pbuildings:1416/full/full/0/default.jpg | Purdue University Libraries, Archives and Special Collections | Copyright Purdue University Libraries, all rights reserved (needs-clearance) | Young Graduate House photograph
ea-1417.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/1417 | https://earchives.lib.purdue.edu/iiif/2/pbuildings:1417/full/full/0/default.jpg | Purdue University Libraries, Archives and Special Collections | Copyright Purdue University Libraries, all rights reserved (needs-clearance) | Young Graduate House photograph: solid limestone-panel end wall with vertical window strip near corner
ea-1418.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/1418 | https://earchives.lib.purdue.edu/iiif/2/pbuildings:1418/full/full/0/default.jpg | Purdue University Libraries, Archives and Special Collections | Copyright Purdue University Libraries, all rights reserved (needs-clearance) | Young Graduate House photograph
ea-1420.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/1420 | https://earchives.lib.purdue.edu/iiif/2/pbuildings:1420/full/full/0/default.jpg | Purdue University Libraries, Archives and Special Collections | Copyright Purdue University Libraries, all rights reserved (needs-clearance) | Young Graduate House during construction
ea-1422.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/1422 | https://earchives.lib.purdue.edu/iiif/2/pbuildings:1422/full/full/0/default.jpg | Purdue University Libraries, Archives and Special Collections | Copyright Purdue University Libraries, all rights reserved (needs-clearance) | Young Graduate House during construction
ea-1423.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/1423 | https://earchives.lib.purdue.edu/iiif/2/pbuildings:1423/full/full/0/default.jpg | Purdue University Libraries, Archives and Special Collections | Copyright Purdue University Libraries, all rights reserved (needs-clearance) | Young Graduate House photograph: end wall and slab
ea-1424.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/1424 | https://earchives.lib.purdue.edu/iiif/2/pbuildings:1424/full/full/0/default.jpg | Purdue University Libraries, Archives and Special Collections | Copyright Purdue University Libraries, all rights reserved (needs-clearance) | Young Graduate House during construction
ea-1425.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/1425 | https://earchives.lib.purdue.edu/iiif/2/pbuildings:1425/full/full/0/default.jpg | Purdue University Libraries, Archives and Special Collections | Copyright Purdue University Libraries, all rights reserved (needs-clearance) | Young Graduate House photograph
ea-1426.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/1426 | https://earchives.lib.purdue.edu/iiif/2/pbuildings:1426/full/full/0/default.jpg | Purdue University Libraries, Archives and Special Collections | Copyright Purdue University Libraries, all rights reserved (needs-clearance) | Young Graduate House during construction
ea-1427.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/1427 | https://earchives.lib.purdue.edu/iiif/2/pbuildings:1427/full/full/0/default.jpg | Purdue University Libraries, Archives and Special Collections | Copyright Purdue University Libraries, all rights reserved (needs-clearance) | Young Graduate House photograph
ea-1428.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/1428 | https://earchives.lib.purdue.edu/iiif/2/pbuildings:1428/full/full/0/default.jpg | Purdue University Libraries, Archives and Special Collections | Copyright Purdue University Libraries, all rights reserved (needs-clearance) | Young Graduate House aerial view during construction
ea-2168.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/2168 | https://earchives.lib.purdue.edu/iiif/2/pbuildings:2168/full/full/0/default.jpg | Purdue University Libraries, Archives and Special Collections | Copyright Purdue University Libraries, all rights reserved (needs-clearance) | Campus aerial c.1967-68 featuring Hawkins and Young graduate houses
ea-70.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/70 | https://earchives.lib.purdue.edu/iiif/2/pbuildings:70/full/full/0/default.jpg | Purdue University Libraries, Archives and Special Collections | Copyright Purdue University Libraries, all rights reserved (needs-clearance) | Young Graduate House exterior during construction
ea-71.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/71 | https://earchives.lib.purdue.edu/iiif/2/pbuildings:71/full/full/0/default.jpg | Purdue University Libraries, Archives and Special Collections | Copyright Purdue University Libraries, all rights reserved (needs-clearance) | Young Graduate House exterior during construction
ea-72.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/72 | https://earchives.lib.purdue.edu/iiif/2/pbuildings:72/full/full/0/default.jpg | Purdue University Libraries, Archives and Special Collections | Copyright Purdue University Libraries, all rights reserved (needs-clearance) | Young Graduate House exterior during construction
ea-73.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/73 | https://earchives.lib.purdue.edu/iiif/2/pbuildings:73/full/full/0/default.jpg | Purdue University Libraries, Archives and Special Collections | Copyright Purdue University Libraries, all rights reserved (needs-clearance) | Young Graduate House exterior during construction
ea-74.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/74 | https://earchives.lib.purdue.edu/iiif/2/pbuildings:74/full/full/0/default.jpg | Purdue University Libraries, Archives and Special Collections | Copyright Purdue University Libraries, all rights reserved (needs-clearance) | Young Graduate House exterior during construction
ea-75.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/75 | https://earchives.lib.purdue.edu/iiif/2/pbuildings:75/full/full/0/default.jpg | Purdue University Libraries, Archives and Special Collections | Copyright Purdue University Libraries, all rights reserved (needs-clearance) | Young Graduate House exterior during construction
ea-76.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/76 | https://earchives.lib.purdue.edu/iiif/2/pbuildings:76/full/full/0/default.jpg | Purdue University Libraries, Archives and Special Collections | Copyright Purdue University Libraries, all rights reserved (needs-clearance) | Young Graduate House exterior during construction
x01-east-street-view-2025.jpg | https://www.purdueexponent.org/09-26-25-young-hall-street-view/image_ce90300f-6c2f-4557-910b-2c01d61875e2.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/c/e9/ce90300f-6c2f-4557-910b-2c01d61875e2/68d6faaa3bff2.image.jpg | Purdue Exponent staff (9/26/2025) | unknown (needs-clearance) | CURRENT east face from Grant St: re-clad full glass curtain wall (pale green-blue glass grid, ~1.25 m modules, floor lines, scattered darker blue panes), stepped slabs, white scalloped porte-cochere on thin posts, dark recessed ground floor, YOUNG HALL letters at right, drive and curb
x02-ground-floor-sign-2021.jpg | https://www.purdueexponent.org/campus/9-28-21-young-hall/image_2f5f1cee-207b-11ec-af09-83b21d0b621b.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/2/f5/2f5f1cee-207b-11ec-af09-83b21d0b621b/61534626e9aa8.image.jpg | Purdue Exponent staff (9/28/2021) | unknown (needs-clearance) | Ground floor: limestone panel piers and fascia, red-brown brick panel with YOUNG HALL steel letters, ribbon windows, glazed entrance, flat canopy edge, junipers
x03-sunset-daniels-young-2023.jpg | https://www.purdueexponent.org/scenes-from-campus-campus-at-sunset-between-daniels-and-young/image_28a4398c-4cc2-11ee-86e1-3bea692dd49e.html | https://bloximages.newyork1.vip.townnews.com/purdueexponent.org/content/tncms/assets/v3/editorial/2/8a/28a4398c-4cc2-11ee-86e1-3bea692dd49e/64f88d686aaa3.image.jpg | Purdue Exponent staff (2023) | unknown (needs-clearance) | Sunset silhouette between Daniels and Young: dark slab end wall with vertical strip, glazed stair (context)
```

<!-- alt-ledger:end -->
## personalize-game (Saltline game details)

| Asset | Used for | Source URL | Licence | Credit needed |
|---|---|---|---|---|
| DiceBear Notionists avatar style (`@dicebear/notionists` 9.4.2, generated offline from a seed; library `@dicebear/core` 9.4.2) | Random avatar on the Folk University ID card, `packages/saltline/src/ui/idcard.js` | https://heyzoish.gumroad.com/l/notionists (design, Zoish); https://www.dicebear.com/styles/notionists/ (code, Florian Körner) | Design CC0 1.0; code MIT | No |
| Moonship robot (model, wheels, antenna flag, MOONSHIP decal) and its whir/chirp/zap/bump sounds | Enemy that replaces the robot dog, `packages/saltline/src/moonship/` | Generated in code (no suitable free delivery-robot model fitted Saltline's procedural style and draw-call budget) | Own work | No |
| Rivet hammer (steel head, black and gold wrapped handle) | Melee weapon, `packages/saltline/src/weapons/hammer.js` | Generated in code | Own work | No |
| Iron-sight overlay (front post with gold dot, rear aperture ring) and weapon skins (Default, Old Gold, Black & Gold) | Rifle ADS and weapon skins, `packages/saltline/src/weapons/sights.js`, `skins.js` | Generated in code | Own work | No |

- Tippecanoe County Courthouse reference photos (team context, `ctx-l-courthouse.js`; reference only, not shipped, no texture taken): https://commons.wikimedia.org/wiki/File:Corte_del_Condado_de_Tippecanoe,_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_01.jpg (Diego Delso, CC BY-SA 3.0) and https://commons.wikimedia.org/wiki/File:Tippecanoe_courthouse_7-2004.jpg (Blross, public domain). Both are used in the comparison shot `docs/alt/shots/context/c27-courthouse.jpg`, so credit "Diego Delso, CC BY-SA 3.0, via Wikimedia Commons".
- Honors College and Residences interior references (team context, `hotspots/honors.js` interior; reference only, no texture taken): `reference/hifi-v2/interiors/honors/honors-web-1..6.jpg`, CSO Architects project photography (licence unknown, needs-clearance). Pointer in `reference/alt/honors/interior/README.md`. Used in comparison shots `docs/alt/shots/context/int-honors-*`.
- Ford Dining Court interior references (team context, `hotspots/ford-dining.js` interior; reference only, no texture taken): Scholer Corporation portfolio photos 0201-24/33/39/65 from http://www.scholer.com/portfolio/education/colleges_universities/pu_wl/ford_dining.html (licence unknown, needs-clearance). Listed in `reference/alt/ford-dining/interior/sources.txt`. Used in comparison shots `docs/alt/shots/context/int-ford-*`.
- CoRec (France A. Córdova Recreational Sports Center) atrium interior references (team context, `hotspots/cordova.js` + `hotspots/lib/cordova-interior.js`; reference only, no texture taken): 27 PurdueRecWell Flickr photos `reference/alt/cordova/interior/rw-*.jpg` (https://www.flickr.com/photos/purecsports/, all rights reserved, needs-clearance), listed per photo in `reference/alt/cordova/interior/sources.txt`. Used in comparison shots `docs/alt/shots/context/int-corec-*`. All interior textures (tile, rock, CMU, perforated metal, signs, screens) are generated in code.
- Lambert Fieldhouse hall interior references (team context, `hotspots/lambert.js` + `hotspots/lib/lambert-interior.js`; reference only, no texture taken): `reference/alt/lambert/ps-lambert-p00.jpg`, `ps-lambert-p01.jpg` from https://purduesports.com/facilities/lambert-fieldhouse (Purdue Athletics, licence unknown, needs-clearance); exterior massing from `commons-lambert-01.jpg`, the Tichnor Brothers postcard 77515 (https://commons.wikimedia.org/wiki/File:Purdue_fieldhouse_and_gymnasium,_Purdue_University,_West_Lafayette,_Indiana_(77515).jpg, public domain). Listed in `reference/alt/lambert/sources.txt`. Used in comparison shots `docs/alt/shots/context/int-lambert-*`. All interior textures (sport floor, roof deck, CMU, brick, daylight windows, banners, pennants, decals, scoreboard) are generated in code.
- Amelia Earhart Terminal interior (team context, `hotspots/airport-terminal.js` + `hotspots/lib/airport-terminal-interior.js`). **Shipped texture:** `packages/saltline/public/campus/hotspots/airport/earhart-portrait.jpg`, a sepia-toned 512x640 crop of Wikimedia Commons "File:Amelia_Earhart,_1928.jpg" (https://commons.wikimedia.org/wiki/File:Amelia_Earhart,_1928.jpg), Wide World Photos, 1928, public domain (no notice, published before 1929). It is painted into the lobby mural (canvas). Layout references, not shipped: `reference/alt/airport-terminal/earhart-terminal-interior-lobby.jpg`, `earhart-terminal-interior-blockp.jpg`, `earhart-terminal-gate-lounge.jpg` (licence per `reference/alt/airport-terminal/sources.txt`, needs-clearance). Used in comparison shots `docs/alt/shots/context/int-airport-*`. Every other interior texture (floor, P inlay, signs, FIDS, TV, mural lettering) is drawn in code.
- Earhart Dining Court interior (dorms-north, `hotspots/earhart.js` + `hotspots/lib/earhart-interior.js`). **Shipped texture:** `packages/saltline/public/campus/hifi/dn-interiors/earhart-photos.jpg` (1024x512 atlas, the framed photos on the dining-room wall), made from two Wikimedia Commons photos: "File:Amelia Earhart with the new Electra 1936.jpg" (https://commons.wikimedia.org/wiki/File:Amelia_Earhart_with_the_new_Electra_1936.jpg), Wide World Photos, 1936, public domain (published in the US without a renewed copyright), and "File:Amelia Earhart standing under nose of her Lockheed Model 10-E Electra, small.jpg" (https://commons.wikimedia.org/wiki/File:Amelia_Earhart_standing_under_nose_of_her_Lockheed_Model_10-E_Electra,_small.jpg), Underwood & Underwood, 1936/37, public domain. The originals are in `reference/alt/earhart/interior/pd-earhart-electra-1936.jpg` and `pd-earhart-electra-nose.jpg`. **Reference only (no texture taken):** `reference/alt/earhart/interior/earhart-souper-deli-award-2004.jpg`, https://www.purdue.edu/uns/images/%2B2004/earhart-award.jpg, Purdue News Service photo by David Umberger, 2004, licence unknown (needs-clearance), used for the Souper Deli drum, the vinyl floor pattern, the green and red wall tile, and the maple counters. Every other surface (vinyl, acoustic tile, wood, granite, menus, signs) is drawn on canvas in code. Sources are listed in `reference/alt/earhart/interior/sources.txt`.
- Windsor Dining Court / Vawter lobby paintings (dorms-north, `hotspots/lib/windsor-interior.js`). **Shipped texture:** `packages/saltline/public/campus/hifi/dn-interiors/windsor-paintings.jpg` (1536x512, three slots), made from three Theodore Clement Steele landscapes scanned by the Indianapolis Museum of Art (Newfields) on Wikimedia Commons, public domain (Steele died 1926): "Brookville Landscape" (1904, IMA 2001.15, https://commons.wikimedia.org/wiki/File:Theodore_Clement_Steele_-_Brookville_Landscape_-_2001.15_-_Indianapolis_Museum_of_Art.jpg), "When the Oaks are Red (Brookville Landscape)" (1916, IMA 1999.156, https://commons.wikimedia.org/wiki/File:Theodore_Clement_Steele_-_When_the_Oaks_are_Red_(Brookville_Landscape)_-_1999.156_-_Indianapolis_Museum_of_Art.jpg), and "Indiana Landscape" (1909, IMA 1994.146, https://commons.wikimedia.org/wiki/File:Theodore_Clement_Steele_-_Indiana_Landscape_-_1994.146_-_Indianapolis_Museum_of_Art.jpg). The originals are in `reference/alt/windsor/paintings/`, listed in `sources.txt` there. The menu boards and every other Windsor surface are drawn on canvas in code.
- Mathematical Sciences Building interior (academic core, `hotspots/math.js` + `hotspots/lib/alt-academic-core-math-interior.js`; east entrance, corridor 1H03, lobby 1H02, MATH 175). **Reference only (no texture taken):** `reference/hifi-v2/interiors/math/math175-seating-chart.png`, https://www.purdue.edu/registrar/wp-content/uploads/2026/07/MATH-175-seating-chart.png (page https://www.purdue.edu/registrar/faculty-staff/scheduling/seating-charts/math-175/), Purdue University Office of the Registrar, licence unknown (needs-clearance), used for the row and seat counts. It also appears in the comparison shot `docs/alt/shots/academic-core/math-int-sbs-hall.jpg`. No interior photographs were found. No new shipped textures: every interior texture (terrazzo, carpet, acoustic tile, block, and the board and sign atlas) is drawn on canvas in code, and the oak veneer reuses `packages/saltline/public/campus/hifi/univ/oak.jpg` (already listed). Sources are in `reference/hifi-v2/interiors/math/sources.txt`; used in shots `docs/alt/shots/academic-core/math-int-*`.
- Holleman-Niswonger Simulator Center interior (team context, `hotspots/airport-hangars.js` + `hotspots/lib/simcenter-interior.js`). **Shipped textures** (1024x1024 JPG atlases, crops and resizes of Wikimedia Commons originals): `packages/saltline/public/campus/hotspots/airport/simcenter-inst.jpg`. It holds the 737 main panel and glareshield (crop) and the overhead panel (crop) from "File:WN 737-8H4 Flight Deck.jpg" (https://commons.wikimedia.org/wiki/File:WN_737-8H4_Flight_Deck.jpg) by N717JG, CC BY-SA 4.0. It also holds the G1000 PFD and MFD screens from "File:Primary Flight Display Garmin G1000.jpg" (https://commons.wikimedia.org/wiki/File:Primary_Flight_Display_Garmin_G1000.jpg) and "File:Multi Function Display Garmin G1000.jpg" (https://commons.wikimedia.org/wiki/File:Multi_Function_Display_Garmin_G1000.jpg), both by WKHarmon / Kyle Harmon, CC BY 2.0. `packages/saltline/public/campus/hotspots/airport/simcenter-vis.jpg` holds the out-the-window views. One is "File:Cumulus clouds panorama.jpg" (https://commons.wikimedia.org/wiki/File:Cumulus_clouds_panorama.jpg) by Fir0002, GFDL 1.2, resized to 1024x320. The other is "File:Final Approach Runway 03R (8417806125).jpg" (https://commons.wikimedia.org/wiki/File:Final_Approach_Runway_03R_(8417806125).jpg) by Joao Carlos Medau, CC BY 2.0, cropped to 1024x704. Share-alike and GFDL terms apply to these crops (attribution needed in credits). Layout references, not shipped: `reference/alt/airport-simcenter/*.jpg` (licence per `reference/alt/airport-simcenter/sources.txt`, needs-clearance). Used in comparison shots `docs/alt/shots/context/int-simcenter-*`. The Redbird, Frasca and FlightSafety lettering, the ops-room monitor wall and every other texture are drawn in code.
- Birck Nanotechnology Center entrance atrium interior (team context, `hotspots/birck.js` + `hotspots/lib/birck-interior.js`; reference only, no texture taken, the interior uses canvas textures): `reference/alt/birck-interior/` (list with URLs in `sources.txt` there). fl-1808423723, fl-1808424441, fl-1809271388, fl-1809271234 from https://www.flickr.com/photos/abeolson/ (abraham.olson, 2007, all rights reserved, needs-clearance); fl-52297650885 and fl-52296171667 from https://www.flickr.com/photos/depsecdef/ (U.S. DoD, federal work, public domain; Flickr shows all rights reserved, confirm); wm-brk-wiki2.jpg https://commons.wikimedia.org/wiki/File:BRK_Wiki2.jpg (DrSwatiVPol, CC BY-SA 4.0); wm-zchen-2023-rm27973.jpg https://commons.wikimedia.org/wiki/File:2023_RM27973_copy.jpg (ZChen_Purdue, CC BY-SA 4.0, 1600 px thumb). Layout notes: `reference/hifi-v2/interiors/birck/layout-spec.md`.
- Herbert C. Brown Laboratory of Chemistry interior (academic core, `hotspots/brown.js` + `hotspots/lib/alt-academic-core-brown-interior.js`; south entrance, corridors 1H01/1H02/1H03, BRWN 1154). **Reference only (no texture taken):** `reference/hifi-v2/interiors/brown/1154-front-lab-station.jpg`, `1154-lab-station-detail.jpg`, `1154-acoustic.jpg`, `1154-section.jpg`, renovation photos and render from https://www.jwmcq.com/purduebrownwthr (J.W. McQuiston Architecture, licence unknown, needs-clearance), used for the 1154 finishes, bench, ceiling and seats; `reference/hifi-v2/interiors/brown/brwn1154-seating-chart.png`, https://www.purdue.edu/registrar/wp-content/uploads/2026/07/BRWN-1154-seating-chart.png, Purdue University Office of the Registrar, licence unknown (needs-clearance), used for the row and seat counts. No new shipped textures: every interior texture (VCT, rubber floor, acoustic tile, block, and the board and sign atlas) is drawn on canvas in code, and the oak veneer reuses `packages/saltline/public/campus/hifi/univ/oak.jpg` (already listed). Sources are in `reference/hifi-v2/interiors/brown/sources.txt`; used in shots `docs/alt/shots/academic-core/brown-int-*`.

## Room-kit interiors (plan-driven, `packages/saltline/src/campus/roomkit/`, `tools/plans/`)

| Asset | Used for | Source URL | Licence | Credit needed |
|---|---|---|---|---|
| `roomkit/layouts/<id>.json` (wall/door/stair rectangles in metres + one coarse room type per room; no names, numbers, labels or areas) | Generated ground-floor interiors of ordinary buildings (pilot: Peirce, Stone, Matthews) | Derived from Purdue FMS floor plans (`reference/floorplans/`, internal, gitignored, never shipped); use approved by the owner 7 Dec 2026 | Purdue internal source, derived simplified geometry only: `needs-clearance` before any public release | Owner to decide |
| Floor speckle (128 px) and ceiling-tile grid (256 px) textures, furniture boxes | Room-kit materials | Generated in code (DataTexture), no download | n/a | No |
