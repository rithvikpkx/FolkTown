# Ag Mall east group: AGAD, Pfendler, Whistler

Three hero hotspots at the east end of the Agricultural Mall cluster, exteriors only, each with a shallow lit lobby behind clear entrance glass.
Shared helpers (`frame`, `slab`, `gableRoof`, `lobby`, cornice and tile pieces) live in `packages/saltline/src/campus/hotspots/lib/alt-dorms-w-ag-east.js`.
Plans come from Purdue GIS footprints squared into a local frame (u east, v south). Heights come from 2018 Indiana LiDAR (first returns minus ground, gridded at 1 to 1.5 m). The 0.15 m/px aerial orthophoto crops in `data/raw/alt-dorms-w/` (`ortho-pfwh.jpg`, `ortho-agad-ov.jpg`) were used to read roofs and site.
Comparison images are in `docs/alt/shots/dorms-w/` and listed in `reference/alt/agmall/shots-east.txt`. Camera poses are in `tools/hifi-poses/alt-dorms-w-east.json` (`dw-ag-agad-*`, `dw-ag-pf-*`, `dw-ag-wh-*`).

## agad: Agricultural Administration Building (1908 to 1913)

- Module `agad.js`, centre (-29, 436), frame `frame([-60.09, 415.14], atan(0.0215))`. GIS buildingidlong 96. `replaces: ['way/117396610']`.
- Built: E-shaped three-storey front of hipped end pavilions, recessed mid bays and a pedimented centre projection. Dark red-brown brick sits over a raised limestone basement with stone quoins, belt courses and window surrounds. A heavy grey modillion cornice runs at 14.5 m. Salmon standing-seam hip roofs rise to ridges at 21.0 (wings) and 20.5 (bar). The centre entrance has the ERECTED / A.D. 1908 tablet, bronze doors with a transom, sidelights, concrete steps with rails, and a lit lobby. The rear (south) bar steps down as LiDAR shows. Site: front walk, steps, foundation shrubs.
- Stats: tris 39305 near / 72 far, draws 29 near / 4 far.
- Clear (local): [[-2.5,-2.5],[29,-2.5],[29,-13],[34.4,-13],[34.4,-2.5],[65.3,-2.5],[65.3,43.3],[16,43.3],[16,32.2],[-2.5,32.2]].
- References: cdb arch96 (front today), e-archives pb120 (front 1913), pb80, pb79 and pb129 (north-west, 1910s to 1930s), flickr 53919953823 (north-west today).
- Comparison rounds: 3 (front vs arch96, ne vs flickr 53919953823, nw vs pb80), plus aerial and 400 m far.
- Gaps: the west basement door and the chimney seen in pb80 are not modelled. The 1913 "AGRICULTURAL EXPERIMENT STATION" frieze lettering is skipped. Window glass is a flat tint with no mullion depth on the rear. The roof colour comes from the flickr photo (salmon metal), not the historic red tile.

## pfendler: David C. Pfendler Hall of Agriculture (1902, renovated and extended 2001 to 2004)

- Module `pfendler.js`, centre (-115, 417), frame `frame([-139.51, 394.85], 0.008569)`. GIS id 28. `replaces: ['way/117396619']`. That OSM way merges Pfendler and Whistler. This module draws the north part and whistler.js draws the south part from the GIS line z about 442. Together they cover the whole way.
- Built: the 1902 Agricultural Hall H-plan north block in orange-red brick over a rusticated limestone basement, with two quoined end wings, grouped double-hung windows between continuous stone bands, a dentil cornice and a red clay-tile hip roof with a flat top (eaves 15.2, top 19.2). The pedimented centre pavilion has a brick tympanum, the AGRICULTURE frieze, three tall windows under three small arched ones and a three-arch rusticated arcade over the front steps with rails. The centre arch has clear doors and a lit lobby. The 2004 Schmidt Associates south block has brick on a stone base, tile-hipped east and west legs (17.1 to 17.4), a taller flat-roofed lab block (18.1) with rooftop units, a court (15.5) and a low glazed link/atrium (13.5) with a curtain wall and skylights. Site: front beds and shrubs, entrance plaza, west bike pad.
- Stats: tris 25615 near / 138 far, draws 25 near / 4 far.
- Clear (local): [[-3,-3],[18.5,-3],[18.5,-7],[31.7,-7],[31.7,-3],[53.2,-3],[53.2,22.5],[45.3,22.5],[45.3,46.3],[15,46.3],[15,46],[5.8,46],[5.8,33],[-3,33]].
- References: cdb arch28 (front today), flickr 9405973252 (front with tile roof), Schmidt Associates flickr 6060192532 (centre pavilion) and 6060192390 (west face, old wing and addition), e-archives pb2553, pb84 and pb87 (historic Agricultural Hall), pb2552 (2004 addition rear).
- Comparison rounds: 3 (front vs flickr 9405973252, nw vs arch28, ne vs pb2553, west vs flickr 6060192390, door), plus aerial and 400 m far.
- Gaps: the addition's roof layout and wing extents are inferred from LiDAR and the orthophoto, with no ground photo of the south and east faces of the addition. Site details behind the building are guesses. The north-face limestone reads grey in shade.

## whistler: Roy L. Whistler Hall of Agricultural Research (1980)

- Module `whistler.js`, centre (-125, 485), same frame as pfendler.js. GIS id 31. No `replaces`, because pfendler.js replaces the merged OSM way.
- Built: a 1980 brick research block with a flat roof at 9.1 m and a 0.9 m parapet with a dark coping. There is a raised glazed skylight monitor along the east side and a louvred penthouse with rooftop units. A two-storey connector links it to Pfendler, with a stair core in the middle and a storefront east entrance under a steel canopy with clear doors and a lobby. Ribbon clerestory windows run at 6 to 7 m. On the west side there is an areaway indent with a curb and railing, and stepped low blocks at 4.5 and 5 m to the south-west. The tall entrance block sits over the recessed south entrance (brick reveals, soffit downlights, storefront, clear doors, lobby) and has a dark slit window and a wall lamp on the low block. There is a brick headhouse and a lean-to greenhouse to the south (roof falling from 6.8 to 3.2 m, brick knee wall, aluminium bars) and louvred service doors. Site: south entrance walk to the Ag Mall Dr sidewalk, east entrance apron, mulch beds and yews.
- Stats: about 6.3k tris near / 118 far, draws 24 near / 5 far.
- Clear (local): [[-1.5,56],[4.6,56],[4.6,47],[34.8,47],[34.8,56],[32.4,56],[32.4,135],[8.8,135],[8.8,123.3],[-1.5,123.3]]. The south edge at v135 is z about 530, inside the Ag Mall Dr sidewalk limit.
- References: cdb arch31 (south entrance from the south-west), plus LiDAR and the orthophoto.
- Comparison rounds: 3 (sw vs arch31 for massing, entrance proportions, ribbon height and brick), plus se, door, west, east, aerial and 400 m far.
- Gaps: arch31 is the only ground photo. The east and west faces, the greenhouse and the rooftop are inferred from LiDAR and the orthophoto. The real areaway is about 2.7 m deep and is drawn as a filled floor with a railing. The spruce and ornamental tree in arch31 are left to the base campus trees.

## Assets

All references are photographs used for comparison only. No textures were taken from them; brick, stone, tile and glass are procedural canvas textures. Licences have not been checked and all are marked needs-clearance.

| File | Source URL | Author | Licence |
|---|---|---|---|
| reference/alt/agad/arch96.jpg | https://collections.lib.purdue.edu/campus/buildings/96 | Purdue University (campus buildings database) | unknown (needs-clearance) |
| reference/alt/agad/pb120.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/120 | Purdue University Libraries Archives and Special Collections | unknown (needs-clearance) |
| reference/alt/agad/pb80.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/80 | Purdue University Libraries Archives and Special Collections | unknown (needs-clearance) |
| reference/alt/agad/pb129.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/129 | Purdue University Libraries Archives and Special Collections | unknown (needs-clearance) |
| reference/alt/agad/pb79.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/79 | Purdue University Libraries Archives and Special Collections | unknown (needs-clearance) |
| reference/alt/agad/fl-53919953823.jpg | https://www.flickr.com/photos/22742744@N05/53919953823/ | jaci starkey (flickr) | all rights reserved (needs-clearance) |
| reference/alt/pfendler/arch28.jpg | https://collections.lib.purdue.edu/campus/buildings/28 | Purdue University (campus buildings database) | unknown (needs-clearance) |
| reference/alt/pfendler/pb2553.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/2553 | Purdue University Libraries Archives and Special Collections | unknown (needs-clearance) |
| reference/alt/pfendler/pb84.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/84 | Purdue University Libraries Archives and Special Collections | unknown (needs-clearance) |
| reference/alt/pfendler/pb87.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/87 | Purdue University Libraries Archives and Special Collections | unknown (needs-clearance) |
| reference/alt/pfendler/pb2552.jpg | https://earchives.lib.purdue.edu/digital/collection/pbuildings/id/2552 | Purdue University Libraries Archives and Special Collections | unknown (needs-clearance) |
| reference/alt/pfendler/fl-9405973252.jpg | https://www.flickr.com/photos/22742744@N05/9405973252/ | jaci starkey (flickr) | all rights reserved (needs-clearance) |
| reference/alt/pfendler/fl-6060192532.jpg | https://www.flickr.com/photos/52939586@N06/6060192532/ | Schmidt Associates Photos (flickr) | all rights reserved (needs-clearance) |
| reference/alt/pfendler/fl-6060192390.jpg | https://www.flickr.com/photos/52939586@N06/6060192390/ | Schmidt Associates Photos (flickr) | all rights reserved (needs-clearance) |
| reference/alt/whistler/arch31.jpg | https://collections.lib.purdue.edu/campus/buildings/31 | Purdue University (campus buildings database) | unknown (needs-clearance) |
| LiDAR heights | Indiana statewide LiDAR 2018 (IndianaMap) | State of Indiana | public data |
| Orthophoto crops | aerial imagery saved in data/raw/alt-dorms-w (reference only, not shipped) | see that folder | needs-clearance |
