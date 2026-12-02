# potr: A.A. Potter Engineering Center

Hotspot module `packages/saltline/src/campus/hotspots/potr.js`, OSM way/117147170, built in the 1970s, with the Siegesmund Engineering Library inside. Everything is generated in code. It uses the shared `walk/concrete` and `walk/pavers` textures plus canvas textures, so it adds no binary assets (42 KB of JS).

- World centre (141, -26). y 0 is grade (LiDAR ground 189.5 m).
- Near: 19.5k tris, 34 draws, 21 trees. Far (beyond 260 m): 314 tris, 3 draws.
- Solids: main ring, NW annex, library pavilion, south pavilion. Boxes cover the SE plaza steps and ramp (noNav) and the name sign.
- `view` stands at (176, 16) on Centennial Mall looking NW at the SE stair tower.
- GPU: about 6 MB of canvas textures (brick 1024², sign 1024x256, small precast/louvre/mulch tiles) plus about 1 MB of geometry.

## Measurements
Heights come from LiDAR. Plan comes from OSM and the Esri ortho; ortho parallax is about 0.3 m north per m of height.

| item | value |
|---|---|
| ground floor FFL / precast band underside / band top | 0.9 / 4.3 / 4.8 m |
| fin facade | fins 0.24 m wide on a 1.52 m module, 0.55 m deep, from the band to the 12.9 m fascia |
| two projecting ledges | on tops of rows 6.6-7.45 m and 9.75-10.6 m, small dark clerestories under each |
| fascia top / roof | 13.7 / 13.45 m (LiDAR 13.6-14.0) |
| brick towers (SE U-tower with round end, N tower, end block) | 14.5 m |
| main penthouse | 18.7 m, x 137.5-148.5, z -45..-14.5 (LiDAR max 18.4) |
| west penthouse | 17.6 m, x 119-137.5, z -44.5..-35 |
| ground floor | brick recessed 0.35 m behind the fin line, piers every 3 modules, windows 3 m wide |
| SE canopy | precast box x 160.9-165.9, z -4.5..-1.1, y 3.45-4.55, brick pier at its front |
| SE plaza | raised 0.45 m, mulch ring r 2.4-4.6 m round the tower, 3 curved steps (r 6-7.05), ramp on the east (x 166.3-169.6) |
| library pavilion | one storey, 4.4 m, glazed W and S above a 0.8 m brick base, ridge skylight over the south part |

## Built
- **Massing.** The OSM footprint is followed edge by edge; the SE canopy notch is reinterpreted from the ortho. The long faces are the buff precast "egg crate": deep fins, two ledges, jointed fascia and band, and recessed brick ground floor with tall dark windows between piers.
- **Brick masses.** Red-brown modular brick with a thin light coping, rising 0.8 m above the fascia:
  - The SE stair tower, a narrow U with a semicircular south end and two slit windows facing ESE.
  - The end block behind the canopy, with the entrance doors and a side window.
  - The north tower.
  - The SW wing round the precast window stack in the notch, plus a vestibule stack.
- **Roof.** Membrane roof with a parapet. Brick penthouses have dark fascias and louvres. The roof also carries a field of exhaust fans on the north-east, AC units and duct runs.
- **Library pavilion and annex.** The library pavilion (west) has dark reflective glass with a parallax interior, a mullion grid, a ridge skylight and roof units. The service annex (north-west) is brick with a door and louvre.
- **Site.**
  - Centennial Mall pavers with benches and Purdue lamps.
  - The SE plaza: ring, steps, ramp, rails, mulch ring with shrubs, and two trees.
  - A raised brick bed with limestone cap along the south recess, holding three locusts.
  - The small dark-roofed pavilion with its hedge.
  - SW brick planter walls with limestone caps, as in the Centennial Mall photo.
  - East foundation bed with slim trees.
  - West mulch bed along the library.
  - North asphalt service yard with dumpsters and the service-door canopy.
  - Bike racks with bikes, bollards and regulatory signs.
  - A limestone-base name sign at the plaza's SW edge, reading "POTTER ENGINEERING CENTER / Siegesmund Engineering Library".

## Rounds
1. **Massing, facade and site check** against four SE-corner photos, the Centennial Mall SW photo and the ortho. Problems found: brick too pink and bright, canopy too thin, library glass reading as an empty black frame, and the SE lamp and east spruce blocking views.
2. **Fixes.**
   - Brick darkened.
   - Canopy deeper and thicker, with a brick pier.
   - Library given dark reflective glass, a brick base and a ridge skylight.
   - Slit windows moved onto the curved tower, matching the photos.
   - SW precast stack given four window rows and a deeper reveal.
   - West penthouse extended to match the ortho.
   - Poses re-framed to match the photo cameras.
3. **Detail.** The SE lamp was moved off the photo sight line, the name sign added, and the east and north poses re-framed. Also checked the aerial and top views against the ortho, and the far view at 400 m.

Shots: `docs/alt/shots/academic-eng/potr-*.jpg`.

## Honest gaps
- **No photos of the west, north or east facades.** These are built from the ortho and the fin system seen on the SE corner and in the east crop.
- **Library pavilion** (glazing pattern, skylight form) and **penthouse elevations** are guesses from the roof seen in the ortho.
- **SE plaza** is the current post-2018 layout read from the ortho. The 2009/13 photos show older straight steps.
- **Purpose of the south pavilion** is unknown.
- **Name sign** position and design are assumed (Purdue standard).
- **Trees** use generic shared species, so autumn colours do not match the summer photos.
- **Interior** is not modelled.

## Assets
No new binary assets. Reference photos are in `reference/alt/potr/` (see `sources.txt`). They are used for reference only and are not shipped:

| file | source | author | licence |
|---|---|---|---|
| coe-potter-se.jpg | https://engineering.purdue.edu/Engr/AboutUs/Facilities/PotterEngineeringCenter/POTR-DSCF1157.jpg | Purdue College of Engineering | unknown, needs-clearance |
| flickr-jkozik-potter-se-2013.jpg | https://www.flickr.com/photos/8405842@N02/8641259310/ | jkozik | all rights reserved, needs-clearance |
| flickr-jkozik-potter-se-2009.jpg | https://www.flickr.com/photos/8405842@N02/3965837629/ | jkozik | all rights reserved, needs-clearance |
| flickr-boilermap-potter-se.jpg | https://www.flickr.com/photos/46322885@N00/64971232/ | BoilerMap | all rights reserved, needs-clearance |
| walc-ref-potter-sw-corner.jpg | copy of reference/hifi-v2/exteriors/walc/05-south-wing-elevation.jpg | BSA LifeStructures / photographer | needs-clearance |

Esri World Imagery crops were used in scratch only and are not committed. LiDAR heights come from USGS 3DEP via `data/pilot/roofs.json`.
