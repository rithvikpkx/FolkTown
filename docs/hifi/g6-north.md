# G6 north — Cary Quad, Mackey Arena, Stadium Mall, Slayter Center

## Status (paused)

Paused 1 Dec 2026 ~00:13 local, about 15 minutes into the build phase. **No hotspot module exists yet**, so no render rounds have been done.

### Done
- Branch `hifi/g6-north` off `high-fidelity-maps` (d976982). `pnpm install` done.
- Research and measurements (all four sites), summarised below.
- Reference photos: small copies (≤1280 px) in `reference/hifi/{cary-quad,mackey,slayter,stadium-mall}/`, each with a `sources.json` (page URL, author, licence).
- Footprints extract (OSM ways and ArcGIS outlines for every target): `reference/hifi/cary-quad/footprints-g6-north.json`.
- Textures (Poly Haven, CC0, resized to 1024² JPG) in `packages/saltline/public/campus/hifi/`:
  - `cary-quad/`: `brick.jpg`, `brick_n.jpg`, `roof.jpg`, `roof_n.jpg`, `stone.jpg` (mackey.js should load the brick from here as well)
  - `slayter/`: `fieldstone.jpg`, `fieldstone_n.jpg`
  - `stadium-mall/`: `pavers.jpg`, `pavers_n.jpg`
- Shared helper written but **untested**: `packages/saltline/src/campus/hotspots/lib/g6-north-kit.js`. It provides canvas textures (glass, far-wall, standing seam), `face`/`fq`/`fband` wall helpers, `wallHoles` (a wall with recessed window or pointed-arch openings, stone surrounds and sills), `bar`/`barFrom` frames, `gableRoof` (parapet gables with coping and kneelers), `crossGable`, `dormer`, `prism`/`ngon`/`crenels`, `lodSwitch` (camera-distance near/far swap, `?far=1` forces far) and `meshes`.

### Half-done / not started (file by file)
- `hotspots/cary-quad.js`: not started (design below)
- `hotspots/mackey.js`: not started
- `hotspots/stadium-mall.js`: not started
- `hotspots/slayter.js`: not started
- `tools/hifi-poses/g6-north.json`: not created
- Comparison shots `docs/hifi/shots/g6-north/`: none yet

### Exact next steps
1. Write `cary-quad.js` using the kit. Use these bars (world x,z; ArcGIS footprints; ridge along the long axis; eave about 12.5 m; 45° pitch; ridge about 19 m; LiDAR roof median 16–16.4 m):
   - CQNE x -325.8..-262.6, z -607.3..-593 (rotated about 1.4°; use `barFrom` with the OSM corners)
   - CQNW x -400.7..-333.3, z -609.4..-595
   - CQW x -422..-408.8, z -608.7..-524.6
   - CQE x -253..-239.6, z -602.6..-521
   - CQS main bar x -373.8..-286.2, z -535..-520.3
   - CQS west arm x -373.6..-359.5, z -520.3..-506; west wing x -416..-359.5, z -506..-492.3
   - CQS east arm x -301.2..-286.2, z -520.3..-504; east wing x -301.5..-246.1, z -504.5..-488.7
   - CQS tower: four octagonal turrets about 4.4 m across at x ≈ -334.8 / -324.6 and z ≈ -533.5 / -523, rising to about 23 m with crenellations and limestone bands. Between them is a central body with a stepped stone parapet at about 19.5 m. The south face has a limestone oriel (2 storeys) over a large gothic tracery window, plus flanking arched doorways reached by steps. The north (courtyard) face has a vertical bay of windows. On each side of the tower is a crenellated 4-storey bay with a gothic arched gateway at ground level (see `tour-Cary_Quad.jpg` and Commons 2016_03).
   - Facades: 4 storeys of 3.0 m above a 1.0 m raised basement, with paired limestone-framed casements about every 3.4 m. Projecting (0.4 m) cross-gabled bays about 7.6 m wide sit about every 16 m on both long sides; each has stone quoin strips and an attic window. Add small gabled dormers between the bays, and chimneys with terracotta pots on the gable ends. The roof is mottled brown-red slate.
   - Grounds: Spitzer Court has two oval lawns (x -390..-255, z -625..-545) with a central N–S walk between CQNE and CQNW. The south forecourt (x -360..-301, z -520..-490) has an X-shaped path, limestone "Spitzer Court" gate piers with lanterns, a paved plaza with brick planters and iron railings north of the tower, and lamps.
   - Solids: the 5 ArcGIS outlines (simplified).
   - Far LOD: prisms using `farWallTex` plus roof planes.
2. `mackey.js`:
   - Dome ring: OSM radius about 47 m, centre about (-178,-671). The drum is brick with limestone pilasters and vertical slot-window panels, with a tan/copper fascia band at about 15 m. The low standing-seam dome rises to 23.6 m and has an oculus.
   - Base ring: 1 storey with limestone bands, plus the "MACKEY ARENA SOUTHWEST ENTRANCE" canopy and bollards.
   - 2011 expansion (OSM way/195521218, 12.6 m): an east wing x -160..-114, z -616..-822 with a rounded north end. It is 2-storey brick with limestone bands, tall slot windows, glass clerestory boxes and a vertical "MACKEY" sign. There is also a SW concourse segment and a west block x -241..-226, z -709..-668.
   - Note: the ortho is offset about 12 m north of the footprints, so trust the footprints.
3. `stadium-mall.js` (park way/301604963):
   - The mall runs on a diagonal from (-1,-197) to a rounded NW end at about (-200,-430).
   - Arch at about (-195,-420): two limestone piers with lanterns and a black steel letter arch reading "PURDUE UNIVERSITY", over a band of red-brick pavers.
   - Also: central concrete walk, lawns, shrub beds, lamps, benches, trees.
   - The tour photo looks SE from the NW end. Lambert does **not** frame the view; Neil Armstrong Hall and the Student Health Center do. Skip Lambert.
4. `slayter.js`:
   - Platform: the quad (-706.3,-534.2), (-747,-507.4), (-722.9,-486.2), (-696.2,-501.4), raised about 1 m with fieldstone retaining walls and steps. Solid = this quad. The engine ground is flat, so the hill itself is not walkable. Plan: no tall mound; at most a gentle visual swell NW of the stage.
   - Tripod feet: about (-742,-507) (W), (-709,-523) (NE) and (-712,-500) (SE, the back leg). Apex about 24 m above the feet centroid (-721,-510), with a spire.
   - Roof: a saucer about 26 m across (OSM roof way/1193671969 polygon). Flat top at about 11.6 m, curved white underside with downlights, hung by a fan of stainless cables from the apex.
   - About 22 white tapered stelae (about 6 m) stand in an arc on the SE side behind the stage, with rust-coloured panels between them.
   - The audience faces NW (up the hill).
5. Write the poses file, then do 3 or more render rounds per building with `node tools/saltline-hotspot-shots.mjs` (BypassSandbox).
6. Write this report, save the shots, build once, commit, and report back.

### Scratch (not committed)
`~/.gemini/antigravity/brain/330d5ade-44af-4856-8e5c-bcb38c7aeb38/scratch/` contains:
- Esri World Imagery orthos: `ortho-cary.jpg` (x -440..-230, z -625..-485, 0.1 m/px), `ortho-mackey.jpg`, `ortho-slayter.jpg`, `ortho-mall.jpg`
- Scripts: `ortho.py`, `commons.py`, `map.py`, `overlay.py`
- `fp.json`

## References
| building | file | source URL | author | licence |
|---|---|---|---|---|
| cary-quad | Cary_Quad_Purdue_University_2016_01/02/03.jpg | https://commons.wikimedia.org/wiki/File:Cary_Quad_Purdue_University_2016_01.jpg (and _02, _03) | Julian Herzog | CC BY 4.0 |
| cary-quad | Cary_Quad_and_Spitzer_Court_Purdue_University.jpg | https://commons.wikimedia.org/wiki/File:Cary_Quad_and_Spitzer_Court,_Purdue_University.png | Huw Williams | Public domain |
| cary-quad | Purdue_CaryQuadrangle.jpg | https://commons.wikimedia.org/wiki/File:Purdue_CaryQuadrangle.jpg | unknown | Public domain |
| mackey | Mackey_Arena_Purdue_University_2016_01/02.jpg | https://commons.wikimedia.org/wiki/File:Mackey_Arena_Purdue_University_2016_01.jpg (and _02) | Julian Herzog | CC BY 4.0 |
| mackey | Mackey_Arena.jpg | https://commons.wikimedia.org/wiki/File:Mackey_Arena.JPG | Netbymatt | CC BY-SA 3.0 |
| mackey | MackeyA.jpg | https://commons.wikimedia.org/wiki/File:MackeyA.jpg | Family guy85 | Public domain |
| mackey | Purdue_MackeyArena.jpg | https://commons.wikimedia.org/wiki/File:Purdue_MackeyArena.jpg | unknown | CC BY-SA 3.0 |
| slayter | Slayter_center.jpg | https://commons.wikimedia.org/wiki/File:Slayter_center.jpg | unknown | CC BY-SA 3.0 |
| slayter | Slayter_Center_for_the_Performing_Arts_Purdue_University_2016_01.jpg | https://commons.wikimedia.org/wiki/File:Slayter_Center_for_the_Performing_Arts_Purdue_University_2016_01.jpg | Julian Herzog | CC BY 4.0 |
| stadium-mall | Gateway_to_the_Future_Arch_Purdue_University_2016_01..04.jpg | https://commons.wikimedia.org/wiki/File:Gateway_to_the_Future_Arch_Purdue_University_2016_01.jpg (and _02.._04) | Julian Herzog | CC BY 4.0 |
| stadium-mall | Purdue_University_Arch_in_Winter.jpg, Neil_Armstrong_Hall_Between_the_Purdue_Arch.jpg | https://commons.wikimedia.org/wiki/File:Purdue_University_Arch_in_Winter.jpg | JMoga11 | CC BY-SA 4.0 |
| stadium-mall | Purdue fieldhouse postcard (77515) | https://commons.wikimedia.org/wiki/File:Purdue_fieldhouse_and_gymnasium,_Purdue_University,_West_Lafayette,_Indiana_(77515).jpg | Tichnor Brothers | Public domain |
| all | Esri World Imagery ortho (scratch only, not committed) | https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer | Esri, Maxar et al. | needs-clearance (reference only) |

## Asset ledger
| asset | path | source URL | author | licence |
|---|---|---|---|---|
| red brick (diffuse, normal) | public/campus/hifi/cary-quad/brick.jpg, brick_n.jpg | https://polyhaven.com/a/red_brick | Rob Tuytel | CC0 |
| slate roof (diffuse, normal) | public/campus/hifi/cary-quad/roof.jpg, roof_n.jpg | https://polyhaven.com/a/roof_slates_02 | Rob Tuytel | CC0 |
| limestone / concrete | public/campus/hifi/cary-quad/stone.jpg | https://polyhaven.com/a/concrete_wall_008 | Dario Barresi, Charlotte Baglioni | CC0 |
| fieldstone (diffuse, normal) | public/campus/hifi/slayter/fieldstone.jpg, fieldstone_n.jpg | https://polyhaven.com/a/stone_wall_04 | Amal Kumar | CC0 |
| herringbone brick pavers (diffuse, normal) | public/campus/hifi/stadium-mall/pavers.jpg, pavers_n.jpg | https://polyhaven.com/a/herringbone_brick | Rob Tuytel | CC0 |

Total assets so far: about 2.2 MB.
