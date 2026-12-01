# G6 north — Cary Quad, Mackey Arena, Stadium Mall, Slayter Center

## Report (finished 1 Dec 2026)

Four modules in `packages/saltline/src/campus/hotspots/`. They share one kit (`lib/g6-north-kit.js`), the textures listed in the ledger below, and the poses in `tools/hifi-poses/g6-north.json`. Every module builds with `G = {}`, places its group in world coordinates with ground at y = 0, returns solids, and swaps to a far LOD by camera distance (`?far=1` forces the far LOD). No console errors in any render. Final shots are in `docs/hifi/shots/g6-north/`: 6 per building, with a side-by-side against the reference photo on the left wherever a photo exists.

| id | world centre | near tris | far tris | draws near / far | textures (unique) | render rounds | suggested viewpoint (eye cam → look) |
|---|---|---|---|---|---|---|---|
| `slayter` | (-721, -510) | 5.7k | 86 | 17 / 4 | fieldstone 0.6 MB + canvas | 3 + review polish | (-745.4, 1.7, -541.6) → (-721, 7, -510) (lawn, ~40 m) |
| `stadium-mall` | park (-125, -334); arch (-199.6, -424.8) | 47.5k (41k shrubs and flowers, instanced) | 470 | 17 / 7 (+ trees) | pavers 0.4 MB, stone (shared), walk/ (repo) | 2 + review polish | (-213.5, 1.6, -441.9) → (-193.3, 3, -417.1) |
| `mackey` | (-178.1, -671.3) | 18.3k | 733 | 19 / 5 | cary-quad brick and stone (shared) + canvas | 2 after review (4 total) | (-86, 1.6, -598) → (-135, 7, -640) (street corner, as photo 2016_01) |
| `cary-quad` | (-330, -562) | 68.5k (+208 ground) | 454 | 16 / 7 (+ trees) | brick, roof, stone 1.2 MB | 2 + review polish | (-330, 1.7, -578) → (-330, 11, -533) (Spitzer Court); also (-330, 1.7, -496) → (-330, 11, -521) (forecourt) |

The team's own textures total about 2.2 MB. Canvas textures are generated in code: glass, curtain wall, far-wall grid, standing seam, the arch letters, the plaques, the "MACKEY ARENA / SOUTHWEST ENTRANCE" sign, the MACKEY pylon and the "Spitzer Court" pier plaque.

### What is built
- **slayter**: the OSM platform quad as a raised fieldstone plinth (retaining wall) with iron railings, plus a concrete apron notch in front of the stage platform. The stage deck has a curved back, 14 tall white tapering fins of varying height on the arc with a rust-brown screen band behind them. The tripod has three weathered rust-brown steel legs to footings, a mast, and a thick, light, slightly dished canopy disc with recessed lights, hung on cables. Also a flagpole and shrubs. The audience faces NW. Solid = the platform minus the walkable apron notch. Far LOD = plinth, canopy, legs, fins.
- **stadium-mall**: the OSM park strip: lawns, the four curved roundel beds and the corner beds (shrubs plus marigold borders), footways and the main walk. The Gateway to the Future arch has stepped light buff limestone piers with carved recessed panels (double frame, fillets) on all four faces, lanterns, CLASS OF 1959 plaques, and a black steel segmental arch with cut-out PURDUE UNIVERSITY letters. Also a red-paver cross band, lamps, benches, and trees on the OSM tree nodes (shared `env/trees.js`). Solids = piers, lamps, benches, trees.
- **mackey**: a least-squares drum (r 45.4) with 24 bays of limestone pilasters, alternating 8-slot and 5-slot window groups, a tan fascia with soffit, and a copper ribbed shallow dome that springs steeply just inside the fascia so it shows above it from the street, with a lantern. The south and west brick base has deep limestone bands and the SOUTHWEST ENTRANCE portico (sign, recessed glass doors, bollards). The two-storey east wing on the street has deep limestone banding (water table, broad mid band, double band, heavy cornice), tall windows, a ground-floor colonnade (deep dark bays between brick piers) either side of a curved two-storey glass pavilion, the tall white vertical MACKEY blade sign at the pavilion's north corner, a north glass rotunda, three rooftop clerestories and rooftop units. A black two-rail iron fence and lantern posts run along the street. Solids = drum polygon + base + wing (OSM). Far LOD = cylinder, fascia ring, dome, prisms, glass.
- **cary-quad**: nine bars from the ArcGIS footprints (NW, NE, W, E, the two halves of CQ South, and the four arms and wings around the forecourt). The brick is a light pinkish red with a lot of white limestone: each wing has 4 storeys of paired limestone-framed leaded casements on a 3.4 m bay, a stone water table, a proud string course, an eave cornice, and limestone quoins on every cross-gable bay and gable end. Roofs are 45° slate with parapeted gable ends (coping, kneelers), projecting cross-gable bays with attic windows, dormers, and chimneys with terracotta pots. The gate tower has four chamfered crenellated turrets to 22.4 m. On the court side, the central body carries a Tudor tracery window under a corbelled three-storey white limestone oriel; on the forecourt side, a stacked 3-light window panel. Both faces have a stepped gable and shield. The flanking crenellated blocks have arched gateways. Grounds: the two lawns ringed by stadium-shaped paths, the central N–S walk with its tree avenue, the E–W walk, the north terrace, the forecourt plaza with X paths, brick planters and iron railings, the "Spitzer Court" lantern piers, and lamp posts. Solids = wing bars, turrets, tower block, planters, piers, trees. Far LOD = window-grid boxes, roof planes, tower prisms.

### Holes check
`tools/hotspot-holes.mjs` (shared, not modified) only carries configs for union and elliott, so a scratch copy with volume configs for `mackey` (drum, base, wing) and `cary-quad` (wing bars, tower block) was run against the built modules. cary-quad: A escapes 3 / 269,200 rays (one hairline seam at a west-wing gable), B 1 / 156,540, C 0. mackey: A 41 / 488,000 (it was 97 before this round), B 16 / 144,117, C 0. 40 of the 41 A escapes come from two probe cells, one in the portico and one in the colonnade; the last one is a single stray ray. Most of the B rays look from the street into those same open bays. The portico and colonnade are open-air loggias by design, so those escapes are expected. The drum / base / wing transitions were closed this round with exact-angle roof annuli and radial end walls. Slayter (a platform) and stadium-mall (piers and props) have no enclosed volume to check.

### Honest gaps
- Ground is flat (y = 0). There is no hill or slope at Slayter, which in reality sits on a grassy rise.
- Trees come from the shared `env/trees.js` species and season mix (autumn colours), not the actual species.
- Window counts, cross-gable and dormer positions, door positions and chimneys at Cary are approximated from photos. The interior courtyards of the forecourt arms are simplified. Only one roof texture is used (no colour variation between slates).
- Mackey's rotunda glazing, wing window rhythm, colonnade bay count, pavilion glazing pattern, sign size, rooftop units and clerestory heights are guessed. The dome profile is shaped for the photo look, not measured. No interiors. The dome ribs are a texture, not geometry. The fence and lamp posts have no solids.
- Mall shrubs and flowers are stylised instanced blobs. Lamp and bench positions are guessed.
- The Esri ortho was used only as a measuring reference and is not committed.

### Shared files touched
None. Mackey and stadium-mall load the team's own `hifi/cary-quad/` brick and stone; stadium-mall and cary-quad load existing repo textures from `public/campus/walk/` and use `env/trees.js` read-only.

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

Generated in code (no file): window glass, curtain wall, far-wall grid, standing seam, arch letters, plaques, Mackey sign and pylon, "Spitzer Court" plaque. Reused repo textures (already ledgered by the repo): `public/campus/walk/grass-albedo.jpg`, `concrete-albedo.jpg`, `pavers-albedo.jpg`.
