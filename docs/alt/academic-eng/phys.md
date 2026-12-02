# phys: Physics Building

Hotspot module `packages/saltline/src/campus/hotspots/phys.js` with its kit `hotspots/lib/alt-academic-eng-phys-kit.js` (the kit is shared by `frny` and `hamp`). OSM way/74340895. Walter Scholer, 1941. Everything is generated in code. The only textures used are the existing `walk/walc/*` brick, limestone and roof tile plus canvas textures, so the module adds no binary assets (51 KB of JS).

- World centre (48, -312). Local frame st: s runs along U = (-0.636, -0.771), heading NW up Northwestern Ave; t runs along V = (0.771, -0.636), heading NE.
- Near: 41.5k tris, 24 draws, 16 trees. Far (beyond 250 m): 206 tris, 5 draws. Solids: 6 polygons. `view` looks from the Northwestern Ave sidewalk at the main entrance.

## Built
- **Massing.** A squared "C" of four-storey wings around a light well that opens SW, following the OSM ring exactly. Each wing has a deep copper cornice with modillions at 15.0-16.35 m and a red clay tile hip roof, eave 16.35 m, with flat membrane tops at about 18.7 m (LiDAR 17.9). The hips form a union, so creases are capped only where they are real; the Esri ortho shows the red hip band about 6.5 m wide with grey flat tops. Also built: the penthouse, the brick chimney, two silver exhaust stacks, the 8.3 m lecture block, the annexes and two one-storey projections on the SW face.
- **NE front on Northwestern** (19 bays):
  - Limestone water table (2.3-2.6 m) with grade windows below it.
  - Recessed window strips between brick piers, each pair of windows separated by a patterned brick spandrel.
  - Pier-cap band with square limestone medallions, then a sill band, then short top-floor windows, some with AC units.
  - Three glass-block stair windows over three limestone doorways with bronze doors.
  - The incised PHYSICS panel with four limestone fans above it, and two downspouts.
- **SE front:** 15 bays, door in bay 7. Bay 5 is blank brick where `bhee`'s PHYS-MSEE skywalk lands (s 155.5, t 242.4-245.5, y 5-15.6).
- **NW block:** a storefront-style ground floor with limestone wainscot and lintels, read from fl-3146706411.
- **Site:**
  - Lawn and concrete walk along Northwestern.
  - Mulch strip with bollards and chain at the curb, as in Herzog's photo.
  - Flared concrete entrance apron with two benches, a pair of black lantern lamps and a bin.
  - Notch court in pavers.
  - Brick-paver walk with red pears in mulch beds in front of the NW block.
  - SE and SW door walks, the SW stoop, foundation yews, three bike racks, 16 trees.

## Rounds
1. **Form check against Herzog 2016.** Massing and rhythm matched. Brick was too orange, the limestone too white and heavy, and the roof was not visible above the cornice.
2. **Fixes:** brick 0xb0806e, limestone 0xd9cfba, roof pitch 25°, gutter lip lowered, wider flared apron, darker blinds, lighter grey glass block.
3. **Detail fixes:** the PHYSICS panel was mirrored and is now flipped; window blinds and curtains are toned down; the NW paver walk with pears was added. Checked the entrance close-up against fl-64961792, the NW walk against fl-3146706411, the aerial against the ortho, and the far view at 400 m.

Shots: `docs/alt/shots/academic-eng/phys-*.jpg`.

## Honest gaps
- The **NW block facade** ("add" style) and the **light-well courtyard facades** are inferred from one photo and the ortho. No close-up exists of the courtyard, the lecture block's windows or the annexes.
- **Window AC units** are random, not mapped one to one.
- **Doors** are a generic bronze-and-glass texture. The glass block is a canvas texture.
- **Trees** use the shared generic species; their positions are approximate, taken from the ortho.
- **Interior** is not modelled; the windows are opaque atlas glass.

## Assets
No new binary assets. Reference photos are in `reference/alt/phys/` (see `sources.txt`). They are used for reference only and are not shipped:

| file | source | author | licence |
|---|---|---|---|
| commons-Physics-Building-Purdue-University-2016-01.jpg | https://commons.wikimedia.org/wiki/File:Physics_Building_Purdue_University_2016_01.jpg | Julian Herzog | CC BY 4.0 |
| commons-Physics-building-...-77516-.jpg | https://commons.wikimedia.org/wiki/File:Physics_building,_Purdue_University,_West_Lafayette,_Indiana_(77516).jpg | Tichnor Brothers | Public domain |
| ov-Physics-building-...-984161.jpg | https://www.flickr.com/photos/24029425@N06/8714001879 | Boston Public Library | CC BY 2.0 |
| fl-2929269239.jpg, fl-2929269751.jpg | https://www.flickr.com/photos/21481163@N05/2929269239 | davydeagle | all rights reserved, needs-clearance |
| fl-64961792.jpg | https://www.flickr.com/photos/46322885@N00/64961792 | BoilerMap | all rights reserved, needs-clearance |
| fl-39457546.jpg | https://www.flickr.com/photos/18471902@N00/39457546 | laurenkdavis | all rights reserved, needs-clearance |
| fl-3146706411.jpg | https://www.flickr.com/photos/79578372@N00/3146706411 | thoth188 | CC BY-NC-SA 2.0, needs-clearance |
