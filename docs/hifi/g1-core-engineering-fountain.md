# G1 core — Engineering Fountain (`engineering-fountain`)

Class of 1939 Water Sculpture ("Engineering Fountain"), Purdue Mall, by sculptor Robert Youngman, unveiled July 1989, 38 ft (11.6 m) tall.

## Measurements (research)

- Google 3D-tiles mesh cropped around the fountain (Blender, `/tmp/ef/crop.blend`, 6.8k tris) and rendered from 8 directions; top-down colour/height rasters measured (`data/debug/topdown.py`).
- Measurements (campus metres, x east, z south; angles = atan2(dz, dx)):
  - Centre **(23.83, -150.88)** (intersection of the four fitted arm lines; all four lines pass within 0.1 m of it).
  - Four arms in an X at **50.8°, 139.3°, 230.8°, 319.3°** (≈ 88.5° apart; X rotated ~5.8° from the 45° diagonals). Arm width in the sweep zone ≈ 0.95 m; tall blades ≈ 1.2-1.4 m.
  - Arm profile (height above plaza vs radius from centre, from the height raster): inner vertical face r ≈ 1.7, top ≈ 11.1 m in the mesh (real 11.6 m) at r 1.9-2.6, then concave sweep: 7.4 m @ 3.2, 5.5 @ 4.0, 3.2 @ 5.2, 2.6 @ 6.4, 2.0 @ 7.6, 1.7 @ 8.4, 1.35 @ 10, outer vertical end at r ≈ 11.4 (h ≈ 1.3 m).
  - Bench ring: 8 straight/arc precast benches centred r ≈ 9.15, top ≈ 0.77 m, gaps at the walk axes (≈ 12°, 90°, 192°, 270°) and the arms cross the ring.
  - Inside the ring the floor is flush with the plaza (no recessed pool in the mesh); central stainless grating zone r ≈ 3.5-4 around a stainless cylinder (Ø ≈ 0.9 m, ≈ 2.4 m tall) with the main jet (≈ 8.5-9 m, from photos).
  - Paved plaza radius ≈ 15.8 m; 8 radiating walks ≈ 5.6 m wide at 12°, 51°, 90°, 141°, 192°, 231°, 270°, 321° (diagonals aligned with the arms; E-W walk tilted 12°, matches OSM footways); lawn segments r 16 → ~27.5 with rounded corners (~3 m), yellow-green hedge line at ~27.5, mulch bed with shrubs r ~27.8-31.2 (pink begonias in photos), narrow concrete ring walk r ~31.2-32.8; stone plinths with lattice domes at walk mouths (photos).
  - Details from photos: two-tier blade tops (taller slab + slightly lower slab side by side), lattice/waffle relief on the lower inner side faces, openwork vertical bars under the low sweeps, small square relief tiles along the bench faces, stainless vertical channels (with lights at night) on the inner blade edges.
- References: 11 Wikimedia Commons photos in `reference/hifi/engineering-fountain/` (table below) + the owner's tour photo. Textures chosen: ambientCG Concrete034 (precast) and PavingStones081 (plaza pavers), see Assets.

## Built (`packages/saltline/src/campus/hotspots/engineering-fountain.js`)

Module id `engineering-fountain`, world centre **(23.83, -150.88)**, all geometry generated in code on y = 0 (no G dependencies).

**Modelled**
- Four X-arm blades at the measured angles. Each tall blade is two 0.55 m slabs side by side, slender (polish round): a sharp point at the inner edge, the top cut at an angle down to r 2.25, then a steep concave flank that only flares below ~4 m into the long low sweep (1.3 m at the r 11.4 end; monotone cubic). The blade heights vary per arm (11.6 / 11.0 / 10.4 / 9.9 m at 319.3 / 230.8 / 50.8 / 139.3°). The second slab is the same shape stepped 0.5 m outward with its point 1.15-1.7 m lower (the two-tier tops in the photos). The two opposite arms at 50.8° and 230.8° end in a tower cut off vertically at r 4.6, then a gap and a detached low concave wing (r 5.7-11.4, 3.7 m high at its vertical inner end), as in the tour photo (left) and the Herzog photo (right). The other two arms sweep down continuously. Lattice relief (diagonal lattice, raised bosses, ladder bands, circuit lines; canvas aoMap + bumpMap) on the lower 3.9 m of the side faces and the tower and wing end faces, plain precast above. Stainless channel + light slot on each inner face, notched "zipper" blocks on the inner edge. The low sweeps have an openwork band (to r 10.6) of vertical bars with alternating cross pieces under a wavy solid band, as in the photos.
- Bench ring: 12 straight precast benches centred r 9.15, top 0.77 m, floating on two recessed legs, gaps at the walk axes (12/90/192/270°) and at the arms, with square relief tiles (4 motifs) along both long faces.
- Centre: stainless grating disc r 0.45-3.6 with a stainless rim, stainless cylinder Ø 0.9 × 2.4 m, wet sheen where the water lands.
- Water (animated in `update` and via the LOD pump): scrolling-alpha core and sheath lathes (~9.2 m jet), plus 6000 GPU point droplets (ballistic jet spray + splashes on the grating) in one ShaderMaterial.
- Site: ambientCG paver disc to r 32.8 (plaza r 15.8, 8 walks 5.6 m wide, ring walk), 8 lawn sectors with filleted inner corners and concrete curbs, yellow-green hedge at r 27.5, begonia mound, mulch bed with purple-leaf / green shrub clusters (instanced), 8 limestone plinths with bronze lattice domes at the four main walk mouths.
- Far LOD (> 250 m, `?far=1` forces it): closed arm prisms with the max profile (split into tower + wing on the detached arms), bench blocks, 10-sided cylinder and a cone jet; the ground set (pavers/lawns/mulch) is shared by both LODs so the swap does not pop the paving.

**Numbers**: near **32.5k tris** (+6k spray points), far **1.4k tris** (+ shared ground); draws **18 near / 6 far**; assets **0.45 MB** (4 JPGs); **27 solids** (6 arm footprints: 2 continuous arms + 2 towers + 2 wings, 12 benches, central jet/cylinder disc r 1.15, 8 plinths). The area inside the bench ring is walkable (flush floor, as in the mesh/photos).

**Shots** (`docs/hifi/shots/g1-core/`): `ef-tour.jpg` (render | owner tour photo), `ef-herzog.jpg` (render | Herzog 2016-02), `ef-eye.jpg` (eye level inside the bench ring), `ef-aerial.jpg`. Poses in `tools/hifi-poses/g1-core-ef.json` (+ `ef-far`). 3 render-vs-photo rounds: (1) first build; (2) fixed lawn-sector wrap bug that covered the plaza, softened relief, denser water, leaf texture; (3) lighter stainless grating, finer spray, bed trees replaced by low shrubs (photos show shrubs, the trees blocked the tour view).

**Suggested eye-level fast-travel viewpoint**: camera **(23.0, 1.7, -136.0)** looking at **(23.8, 5.0, -150.9)** — on the 90° (south) walk at the plaza edge, facing north into the fountain between the SE and SW arms.

**Known gaps**
- Relief motifs are generic (drawn in code from the photos' look, not traced panel by panel); bench tiles likewise.
- No water cascades / film down the blades and no night lighting in the stainless channels (only the daytime jet).
- Blade top cuts are single planes; the real inner slab edges have more stepped reveals, and the per-arm heights and the wing geometry are estimated from photos (no measured mesh detail).
- Plinth domes are a generic lattice hemisphere; shrubs are simple lobed clusters; hedge/begonias are textured boxes.
- Lawn/bed geometry is idealised (perfect circles, symmetric walks) from the measured radii; the surrounding mall walks beyond r 32.8 belong to `memorial-mall` / the region ground.

## References

| file | source URL | author | licence |
|---|---|---|---|
| reference/desktop-campus-map/Research/exterior-references/tour-Engi_Fountain.jpg | owner folder (Purdue tour) | Purdue | needs-clearance |
| commons-engineering-fountain-purdue-university-2016-01.jpg | https://commons.wikimedia.org/wiki/File:Engineering_Fountain_Purdue_University_2016_01.jpg | Julian Herzog | CC BY 4.0 |
| commons-engineering-fountain-purdue-university-2016-02.jpg | https://commons.wikimedia.org/wiki/File:Engineering_Fountain_Purdue_University_2016_02.jpg | Julian Herzog | CC BY 4.0 |
| commons-engineering-fountain-purdue-university-2016-03.jpg | https://commons.wikimedia.org/wiki/File:Engineering_Fountain_Purdue_University_2016_03.jpg | Julian Herzog | CC BY 4.0 |
| commons-purdue-engineering-fountain.jpg | https://commons.wikimedia.org/wiki/File:Purdue_Engineering_Fountain.JPG | Amerique | CC BY 3.0 |
| commons-purdue-engineering-fountain-angle.jpg | https://commons.wikimedia.org/wiki/File:Purdue_Engineering_Fountain,_angle.JPG | Amerique | CC BY-SA 3.0 |
| commons-purdue-egrfountain-jc.jpg | https://commons.wikimedia.org/wiki/File:Purdue_Egrfountain_jc.jpg | Geek404 | CC BY-SA 3.0 |
| commons-purdue-engineering-fountain-at-night.jpg | https://commons.wikimedia.org/wiki/File:Purdue_Engineering_Fountain_at_night.jpg | Jasari | Public domain |
| commons-purdue-university-engineering-quad-fountain.jpg | https://commons.wikimedia.org/wiki/File:Purdue_University_Engineering_Quad_Fountain.JPG | Chris Light | CC BY-SA 3.0 |
| commons-engineeringmall.jpg | https://commons.wikimedia.org/wiki/File:EngineeringMall.jpg | Tstuddud | Public domain |
| commons-purdue-engineeringmall.jpg | https://commons.wikimedia.org/wiki/File:Purdue_EngineeringMall.jpg | (unknown) | Public domain |
| commons-purduecampus-2.jpg | https://commons.wikimedia.org/wiki/File:PurdueCampus_2.JPG | Hmcheng | Public domain |

Facts: Wikipedia "Purdue University" / Purdue Alumnus (Class of 1939 Water Sculpture, Robert Youngman, 1989, 38 ft).

## Assets

| asset | path | source URL | author | licence |
|---|---|---|---|---|
| concrete.jpg, concrete-n.jpg (Concrete034 1K, normal downsized to 512×256) | packages/saltline/public/campus/hifi/engineering-fountain/ | https://ambientcg.com/view?id=Concrete034 | ambientCG (Lennart Demes) | CC0 |
| pavers.jpg (PavingStones081 1K, brightened/warmed to the photo buff), pavers-n.jpg (512) | packages/saltline/public/campus/hifi/engineering-fountain/ | https://ambientcg.com/view?id=PavingStones081 | ambientCG (Lennart Demes) | CC0 |
| grass albedo (reused, not new) | packages/saltline/public/campus/walk/grass-albedo.jpg | (existing repo asset) | — | see docs/assets.md |
| relief, bench tiles, grating, water streaks, begonias, leaves, lattice | generated in code (canvas) | — | FolkTown | n/a |
