# hamp: Delon and Elizabeth Hampton Hall of Civil Engineering

OSM way/117146495, LiDAR 21.2. 550 Stadium Mall Drive. Built 1951-52 with additions in 1964, 1988 and 1990. It uses the same st frame as phys/frny (`lib/alt-academic-eng-phys-kit.js`; s runs NW, t runs NE). Centre W(298,162), world about (-64.7,-332.9).

## Massing (OSM + DSM + photos)
- **4-storey L**: the SW bar s 242..334.4 × t 134.2..157.1, plus the SE wing s 242..261.6 to t 190.9. The main-entrance bump is s 278.5..297.9, 0.95 m proud. Eave 16.2, red clay tile hips (pitch 24°) round a flat membrane top at 19.2, and a limestone cornice sweep.
- **NW end block** s 334.4..353.1 × t 146.7..175.3, eave 15.6, lower hip.
- **Lab block** behind the bar: 21 m flat roof, punched windows, penthouses and stacks.
- **One-storey lab/shop block**: 7.2 m, round the open courtyard.
- **Boundary**: ARMS owns the cycleway strip north of z ≈ −388. The HAMP clear polygon starts at t 126, where stadium-mall's park edge sits.

## Facade system (fl-64942125, fl-64943424, fl-4176168821)
- Pairs of light aluminium windows in limestone surrounds on a 5.9 m module:
  - Ground windows at 0.7-2.5.
  - Floors 1 and 2 share one tall surround (3.9-10.4) with a recessed ribbed-brick spandrel at 6.4-7.9.
  - Floor 3 windows at 11.4 to the eave less 2.4.
- Limestone bands at 3.0, 11.0 and the eave less 1.6.
- **2-bay entrances**: a limestone frame to 11.25, two tall glazed bays with doors, a landing of 0.8 plus risers, cheek walls, rails, and sconces. They sit on the SW face at s 252 and s 325 and on the NE end.
- **Main entrance** (night photo fl-8508207963: the frame spans the ground floor and floors 1-2, with floor-3 pairs above it): a 12 m limestone frame of five bays with piers, so the head reaches the floor-3 sill band. Inside it:
  - Each bay, bottom to top: white-framed doors in the outer bays, a short row, a large pane, a short row, the ribbed aluminium panel with a scalloped relief plaque, then the top windows. The plaques show a suspension bridge, an airliner, a dam, a crane and a truss bridge.
  - Sconces on the piers.
  - "DELON AND ELIZABETH / HAMPTON HALL" letters to the right.
  - Wide steps with cheek blocks, post lamps and rails.

## Built (`hotspots/hamp.js`, kit `lib/alt-academic-eng-hamp-kit.js`)
- All parts above, plus foundation beds and shrubs.
- A brick seat wall with a limestone cap in front of the NW end block.
- Limestone block benches, lanterns, bins, bike racks and 14 OSM trees.
- Walks: the Stadium Mall side walk, entrance spurs, the NE footway, the courtyard walk and the service court.
- Far LOD: farTex tiles on the walls plus hips (133 tris). `view` for fast travel, from the Stadium Mall facing the main entrance.

## Stats
Near about 44.4k tris, 26 draws. Far 133 tris, 6 draws. Textures are canvas-generated (windows, ribbed panels, letters, ribbed brick), plus the shared walc brick, limestone and tile files.

## Rounds
1. First build vs fl-4176168821 (main entrance), fl-64942125 (NW 2-bay entrance plus NW end block) and fl-8508207963 (whole SW face). The 2-bay entrances, window system and seat wall matched. The main frame was too tall: it ran to 14.85 with the panels at 8.7-12.
2. Following the night photo, the main frame head was lowered to the floor-3 sill (11.25) and floor-3 window pairs were added above it. The panel/top-window proportions were re-cut from the CC BY-SA photo (fl-27151693336). Panels became square cells with bigger, lighter plaques. Aluminium was lightened. The letters moved to about 5.3 m.
3. A short transom row was added under the panels, panel metalness was cut, and the in-game shots were checked: lifted onto the terrain, the trees are env summer greens, and the walks meet the Stadium Mall.
4. Coordinator critique: white/clear aluminium frames and white doors (were dark blue-teal); clear storefront glass with a baked sky/tree reflection (`glassReflTex`); the relief panels got a Sobel normal map from a height-field version of the art (`ribPanelNormal`) with raised plaque, ribs and sculpted figures plus a cast-shadow pass, so the reliefs read as raised; stone cheek walls stepping down with the risers and tall square aluminium bollard lamps at the main stair; light broom-finished concrete walks (`lightConcTex`).
5. Coordinator note: the limestone piers read olive and dark next to the photo, so the limestone tint was warmed toward the photo's buff (0xe2d8c2 to 0xfbe8c4), plus a faint warm emissive lift using the limestone map, so the piers stay buff in shade too (`hamp-door-sbs.jpg`, in game).
6. Coordinator critique: the storefront glass read too bright and green. Its albedo is now multiplied down (0x8a949c) with metalness 0.3 and envMapIntensity 1.6, so it reads dark with sky reflection.

Shots: `docs/alt/shots/academic-eng/hamp-*.jpg`.

## Gaps
- No interior.
- The lab block and the one-storey block are generic punched-window brick, because there are no close photos of the courtyard side.
- The rooftop units are boxes.
- The letters are one texture, not individual raised letters.

## Reference photos
`reference/alt/hamp/` holds 11 photos, with licences in `sources.txt`. fl-27151693336 (artistmac) is CC BY-SA 2.0. The rest are all-rights-reserved Flickr and marked **needs-clearance**.
