# G1 core — Engineering Fountain (`engineering-fountain`)

Class of 1939 Water Sculpture ("Engineering Fountain"), Purdue Mall, by sculptor Robert Youngman, unveiled July 1989, 38 ft (11.6 m) tall.

## Status (paused)

**Done (research + measurement, no code yet):**
- References gathered (11 Wikimedia Commons photos, 1000-1280 px) in `reference/hifi/engineering-fountain/` (table below).
- Google 3D-tiles mesh cropped around the fountain (Blender, `/tmp/ef/crop.blend`, 6.8k tris) and rendered from 8 directions; top-down colour/height rasters measured (`data/debug/topdown.py`).
- Measurements (campus metres, x east, z south; angles = atan2(dz, dx)):
  - Centre **(23.83, -150.88)** (intersection of the four fitted arm lines; all four lines pass within 0.1 m of it).
  - Four arms in an X at **50.8°, 139.3°, 230.8°, 319.3°** (≈ 88.5° apart; X rotated ~5.8° from the 45° diagonals). Arm width in the sweep zone ≈ 0.95 m; tall blades ≈ 1.2-1.4 m.
  - Arm profile (height above plaza vs radius from centre, from the height raster): inner vertical face r ≈ 1.7, top ≈ 11.1 m in the mesh (real 11.6 m) at r 1.9-2.6, then concave sweep: 7.4 m @ 3.2, 5.5 @ 4.0, 3.2 @ 5.2, 2.6 @ 6.4, 2.0 @ 7.6, 1.7 @ 8.4, 1.35 @ 10, outer vertical end at r ≈ 11.4 (h ≈ 1.3 m).
  - Bench ring: 8 straight/arc precast benches centred r ≈ 9.15, top ≈ 0.77 m, gaps at the walk axes (≈ 12°, 90°, 192°, 270°) and the arms cross the ring.
  - Inside the ring the floor is flush with the plaza (no recessed pool in the mesh); central stainless grating zone r ≈ 3.5-4 around a stainless cylinder (Ø ≈ 0.9 m, ≈ 2.4 m tall) with the main jet (≈ 8.5-9 m, from photos).
  - Paved plaza radius ≈ 15.8 m; 8 radiating walks ≈ 5.6 m wide at 12°, 51°, 90°, 141°, 192°, 231°, 270°, 321° (diagonals aligned with the arms; E-W walk tilted 12°, matches OSM footways); lawn segments r 16 → ~27.5 with rounded corners (~3 m), yellow-green hedge line at ~27.5, mulch bed with shrubs r ~27.8-31.2 (pink begonias in photos), narrow concrete ring walk r ~31.2-32.8; stone plinths with lattice domes at walk mouths (photos).
  - Details from photos: two-tier blade tops (taller slab + slightly lower slab side by side), lattice/waffle relief on the lower inner side faces, openwork vertical bars under the low sweeps, small square relief tiles along the bench faces, stainless vertical channels (with lights at night) on the inner blade edges.
- Candidate PBR textures downloaded to `/tmp/ef/acg/` (not yet in repo): ambientCG PavingStones081/099/144, Concrete016/025/034/048.

**Half-done:** texture choice (paver + light precast concrete) — previews only.

**Next steps:**
1. Write `packages/saltline/src/campus/hotspots/engineering-fountain.js`: arms (two-slab blades + sweep, concave profile above, relief canvas textures), benches with relief tiles, central grating + cylinder, plaza/walks/lawns/hedges/beds/shrubs/domes, animated jet (scrolling alpha cylinders + GPU points spray), blade cascades, water film; far LOD < 5k tris swapped at 250 m; solids (arms, benches, central basin disc).
2. Copy chosen textures (≤1K JPG) to `public/campus/hifi/engineering-fountain/`.
3. ≥3 shot rounds (poses below are the plan), final JPGs to `docs/hifi/shots/g1-core/`.

Planned poses: tour photo `ef-tour` cam ≈ `62,1.6,-152,23.8,5,-151`; Herzog 02 (camera NNE looking SSW toward Bell Tower) `ef-herzog`; aerial `ef-aerial` `60,45,-110,23.8,0,-151`; far `ef-far` ≈ 400 m away.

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
| (none committed yet) | | | | |
