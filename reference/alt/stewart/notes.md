# Stewart Center: reference notes (H6, academic-core alt)

World frame = Bell Tower local metres (x east, z south). OSM way/117146484, bbox x 47.6..182, z 198.8..291.1. 1958, Walter Scholer & Associates. LiDAR roof 16.4 m (main deck), fly tower 23 m.

## Terrain
`tools/alt-core-terrain.py way/117146484`: footprint min -1.15 (118,221), max -0.68 (150,291); site box min -2.06. Module is terrainAware: base = footprintBaseY(footprint), site flattened (blend 3 m).

## Ortho (aerial-esri.jpg, 4.4 px/m, x = 35 + px/4.4, z = 190 + py/4.4)
Ground features are true; tall parts lean north by ~0.25 x height (tower top ~5.7 m north of its base).
- One big flat light-grey membrane deck (main mass) ringed by a red clay-tile hip skirt ~4.8 m run, eave 12.6.
- NW block (x 47.6..83, z 203.8..234.4): darker deck, skirts N, W, S.
- Skirt along the west edges of the main mass at x 66 (z 234.4..268) and x 79 (z 268..291), sloping down onto the lower west lobby roof (dark, flat, white vent dots).
- Fly tower (x 83..97.4, z 198.8..234.4) white roof, 5 skylights at x ~88..93, z ~211..223.
- North wing flat dark (x 97.4..107.4), connector (x 107.4..129.2, z 220.5..226.6) low.
- Raised auditorium box x ~99.5..128.5, z ~260..268.5, dark.
- NE block: two hipped tile wings (x 134.8..148.6, 159.1..172.8, z 209.8..234, hip ends north), flat link between, south block (x 134.9..173.3, z 234..258.4) tile ring round a dark deck with roof units.
- South edge skirt continuous x 93..182 at z ~287.5; SE block east skirt at x 182.

## Faces
- West lobby (x 51, z 234.4..289.6): brick to 8.4, heavy limestone coping 8.4..9.1. Three portals centred z 243.9 / 250.6 / 257.3 (pitch 6.7): surround 5.4 w, deep splayed jambs, glazed opening 3.7 x 6.2 above the stair top (doors 0..2.0, silver grille band 2.0..2.65, 4 x 2 lights above). Brick piers between with black/gold banners. Stair 6 risers x 0.15, treads 0.35, grey granite, ~20 m wide, tube rails. North of portals: a small stone-framed window and low cheek wall; south: row of small stone-framed windows, relief panel near z 283 (y 3.5..6), full-height limestone SW corner pilaster, long limestone planter (z 261..270), bollard lamps.
- NW block west (x 47.6): stone base, string course 3.5..3.8, belt 8.8..9.45, 5 square stone-framed windows (1.25) at 10..11.25, frieze 11.9..12.6, two blue doors on landings (u 7.4..9.6 and 21.6..24.0), banded stone panel between.
- South faces: groups of 4 lights in one limestone surround right under the frieze (9.95..11.45, ~7 m pitch) and lower windows; SW bump south face: 3 small upper windows + a tall 3-light group.
- East (x 182) and NE block: brick with tall 4-light groups in stone surrounds, belt course, 3-light upper groups (dogwood-wing.jpg); east entrance with aluminium vestibule.

## Neighbours
Hicks Library pavilion x 103.8..135, z 296.6..315.5 (other helper): site work stays north of z 293 for x 95..145. Memorial Mall trees and walks (memorial-mall.js) to the west are not duplicated.
