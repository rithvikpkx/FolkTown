# athletics: Ross-Ade, Mackey and the athletics hill

Branch `alt/athletics`. Modules live in `packages/saltline/src/campus/hotspots/` (data in `hotspots/data/`, shared parts in `hotspots/lib/alt-athletics-kit.js`). Final comparison shots go in `docs/alt/shots/athletics/`.

Tooling: `tools/alt-athletics/world-shots.mjs` renders in-game poses from `tools/alt-athletics/world-poses.json` (`OUT=dir`, `DIAG='ross|mackey'` prints hotspot visibility; positional args filter poses). It poses `G.camera` before the campus tick so hotspot culling uses the shot camera. Hotspot demo shots: `tools/saltline-hotspot-shots.mjs` with `tools/hifi-poses/alt-athletics.json`.

## Status

| Building | Module id | World centre | State |
|---|---|---|---|
| Ross-Ade Stadium | `ross-ade` | (−368.1, −793.2) | hero built, round 7 |
| Mackey Arena | `mackey` | (−178.1, −671.3) | existing module, round 5 |
| Brees Academic Center | `brees` | (−212, −760) | built, round 2 |
| Kozuch / Mollenkopf | `kozuch` | (−230, −930) | built, round 5 |
| Holloway Gymnasium | (in `mackey`) | (−136, −735) | enterable hall in the north wing, round 1 |
| Lambert Fieldhouse | `lambert` | (−156, −544.5) | built, round 3 |

## Ross-Ade Stadium (`ross-ade.js`)

Local frame: origin at the field centre, x east, z south, yaw 0.2612. Built: the bowl from 52 pieces sharing one row table (lower bowl, north and south end zone sections, east upper deck), aisles and vomitories, the gold-and-black seat pattern; the West Tower (press box and suites, glass bands, white panels, top at terrain + 22.6 m); the FieldTurf field with yard lines, numbers, hash marks, end zones and the P at midfield; the south video board with PURDUE fascia; the east light columns; north fascia and north gate canopies; the concourse buildings from OSM (1095763307 to 1095763315); the terrain carve (field flattened, bowl cut into the real 3DEP hill) and a walk-mode `floor()` for the rows. LOD via `lodPump(near, far, C, 330)`; `view` from local (0, −190) north of the stadium.

Budget: about 57.5k near tris, about 740 far tris.

References: `reference/alt/ross-ade/` (Commons c034, c036, c038, ross-01; purduesports p01 to p17).

Rounds: 1 (predecessor) massing, bowl rows, tower position against the c036 aerial; 2 in-game shots `ath-r1` (aerial, top, NE interior, gate, tower, east exterior) confirm bowl, markings, board and tower read correctly.

Round 3 (`ath-r2` to `ath-r4`, after the coordinator's critique): seat sections now gold and charcoal blocks with aisle breaks, row shading and gold nosing; a black 1.5 m wall round the field (with solids); the West Tower's suite levels are dark blue grey glass ribbons with a white top band carrying PURDUE UNIVERSITY and ROSS-ADE STADIUM wordmarks on the field face; the west face is charcoal vertical metal with the stacked ROSS-ADE STADIUM wordmark over the charcoal Motion P with white keyline and grey outer band (as in p15); concourse buildings got brick piers, door banks, canopies and GATE / TICKETS signs; the far LOD tower and concourse buildings now read red brick and charcoal, not cream. Side-by-sides: `ra-sbs-bowl` (p14), `ra-sbs-tower` (p15), `ra-sbs-air` (Commons c036, pose `ra-air-c036`).

The uphill: the real climb is the John R. Wooden Drive cycleway north of Mackey, from about 2.6 m at (−236, −646) to 14.4 m at (−300, −880) on the 3DEP terrain, steepest (about 11 %) between z −726 and −765. Northwestern Ave is nearly flat (2.3 to 4.4 m); Steven Beering Dr climbs 5 m between z −674 and −715 and reaches 14.9 m at z −960. Poses `wooden-up`, `wooden-down`, `beering-up`, `nw-ave`; `ath-uphill-wooden.jpg` looks back down the hill past the Boilermaker statue to Mackey. Slayter Hill is at about (−760, −550), outside the athletics area, so it is for the world / context team.

Round 4 (`ath-r6`, coordinator round 4): end-zone lettering checked against p14 and is not mirrored (letters read from midfield, PURDUE north, BOILERMAKERS south); the west wall Motion P now fills about 60 % of the wall height (charcoal fill, white keyline, grey outer band) under the stacked ROSS-ADE STADIUM wordmark, on vertical standing-seam ribs every 0.9 m (pose `ra-wall`); gold GATE A to F signs on the gate buildings (TICKETS on every third); window rhythm (white frames, dark glass, sills) between the brick piers on the concourse buildings' blank faces; black seat blocks in the lower bowl alternating with gold, visible from the field.

Round 5 (`ath-br2`, coordinator round 5): the whole west street face of the tower (both wings and the centre bump, and the bump side returns) is now charcoal standing-seam metal with ribs every 0.9 m down to a 3.6 m brick plinth; the suite levels show as narrow recessed glass slots instead of pale bands; the Motion P outline is light silver with a blue-grey band and a thin dark keyline round the charcoal fill (p15); far LOD west face charcoal too. Pose `ra-sw-far` (400 m from the south-west).

Round 6 (`ath-k3`): the east light rack is now a lattice truss (horizontal ties at mid height and under the light bar, X bracing in the top bay, diagonals in the mid bay; pose `ra-east-out`).

Round 7 (`ath-r7`, `ath-r8`): the tower's south and north end faces are white panel on the field half and charcoal ribbed metal on the street half, matching the west wall (far LOD too; pose `ra-tower-s`); the video board back has vertical ribs and three service catwalks with rails (pose `ra-board-back`); the east light rack is slimmer (tapered 0.5 to 0.6 m columns, one top chord and X bracing in the top bay only), so from the FPC forecourt it reads as a light frame behind the building.

Gaps so far: approach plazas and stairs along the Wooden Dr climb still basic.

## Mackey Arena (`mackey.js`)

Round 1: dome toned to pale bronze to match the Commons photos; fast travel `view` at the SW plaza facing the Burke entrance (`mk-view`). 

Round 2 (`ath-mk2`, against Commons 2016_02): the Burke south-west entrance recess now reads dark (deep soffit, dark anodised door frames, dark brick reveals in the portico bays); the 41 m blank west base wall and the other plain base segments got the window rhythm. Holloway Gymnasium is the module's east wing (pose `mk-hol`). Poses `mk-sw-c` (photo angle), `mk-nw`, `mk-air`, `mk-hol`, `mk-far`. The SW plaza paving, bollards and bike racks had been built facing into the arena (the chord across the portico arc flipped the face normal); they now face out, the plaza runs 17 m out and the eight bollards curve along its outer edge as in the photo (`ath-k5`, `mk-sw-top`). Side-by-side `mk-sbs-sw.jpg`; 400 m view `mk-far` from the south-east. Gaps: grass blades draw through hotspot paving (world grass mask, `vegetation.js`); slope plinths near the SW plaza pad.

Round 3 (`ath-r9`, `ath-r10`, coordinator round 6 against commons-mackey-02): the upper drum now runs plain brick, slits, slits between the tan pilasters, each slit bay with five tall louvered strips from just above the base roof to under the fascia (they had been short windows, and two per bay were dropped at facet joints); the brick is browner; the Burke entrance is a projecting flat canopy (2.8 m out, brick fascia with limestone bands and coping, dark soffit with downlights) on four brick piers with limestone bases and LED strips, with the two-line sign on the canopy fascia; the exterior dome crown is raised to 29.6 m (profile exponent 0.9) so the ribbed copper-tan cap reads over the fascia from the plaza and from about 60 m (pose `mk-sw-60`); five young street trees and a second bike rack row on the plaza edge, with trunk and pier colliders. Round 4 (`ath-r14`, coordinator round 7): the SW plaza polygon is now in the module's `clear` list, so world trees no longer stand in front of the portico; `mk-sbs-sw.jpg` is re-shot from the photo's spot across the street south-west of the plaza (pose `mk-ph7`), with the bollards, the canopy on its piers and the fascia sign in the middle of the frame. Farther-back positions matching the photo exactly are blocked by the dorms near (−200, −570). Round 5 (`ath-r16` to `ath-r18`, coordinator round 8): each slit bay now has seven narrow dark blue-grey glass slits (0.36 m wide, 0.75 m apart, matte so the low sun no longer washes them white); the beds outside the bollards are solid mown lawn with a mulch edge and stone curbs, two beds either side of a paved walk; the second bike rack row moved to the base wall east of the portico; the East Atrium floor no longer z-fights the grade (terrain sunk under the slab, kept off the grass mask). `mk-sbs-sw.jpg` is now shot from about 70 m across the street at FOV 50 (pose `mk-70b`, from (−225, −568)); the dorm on the right still crops that side, and spots farther west put trees or the dorm walls in front.

## Holloway Gymnasium (in `mackey.js`, section 2E)

The volleyball hall (ps-holloway-p00) is built inside Mackey's north wing, world x −151 to −121, z −756 to −714, reached from the East Atrium through a lobby (x −132 to −121, z −714 to −702) with HOLLOWAY GYMNASIUM signs over both openings. The rest of the north wing stays solid (five collider pieces clipped around the hall). Inside: maple floor with the black PURDUE volleyball surround (9 × 18 m court, the wordmark reads from the east stands), white block walls with a gold wainscot and black band, a tan steel deck ceiling at 11.3 m on exposed trusses, ducts, light boxes, 13-row grey bleachers along the east wall with two aisle stairs, net and posts, referee stand, team chairs, a video board on the north wall and twelve banners on the east wall (16 ATKINSON, 20 CLEVELAND, NCAA 2022 and 2023, BIG TEN, as legible in the photo). The terrain under the hall and lobby is sunk 0.4 m below the floor and kept off the grass mask. Poses `hol-int` (photo angle from the SW corner), `hol-bl` (from the top of the bleachers), `hol-lobby` (from the atrium). Side-by-side `hol-sbs-int.jpg`. Gaps: one interior photo only, so the court orientation and the far walls are inferred; no exterior photo, so the outside stays the Mackey expansion brick; no separate Northwestern Ave entrance yet.

## Lambert Fieldhouse (`lambert.js`)

OSM way 128488701 (`data/athletics-bldgs.json`), flat site at 2.4 m, frame yaw 0 at (−156, −544.5). The three-storey brick gymnasium block on a limestone base, steel-sash windows in groups of five between brick piers with continuous white sill and head bands, three limestone pilaster entrance towers (W, E, S) with fins and glass slots, and the fieldhouse hall behind under a red-brown gabled roof (ridge east-west, 23.1 m) with stepped brick Art Deco gables and limestone fins with dark glass slots, as the Tichnor postcard 77515. Rounds: 1 (`ath-lb1`) massing and windows, 2 (`ath-r6`) piers, 3 (`ath-k2`) window groups of five, redder brick, roof colour, slimmer gable fins. Poses `lb-pc` (postcard angle), `lb-air`, `lb-n`, `lb-far` (400 m from the east); fast travel from the SW corner. Gaps: interior (arched trusses, ps-lambert-p00/p01) not built.

## Football Performance Complex (`kozuch.js`)

OSM way 128488700 ("Purdue Football Performance Complex"), the L on the 6.6 m pad north-east of Ross-Ade; frame yaw 0.0517 at (−230, −930). Mollenkopf Athletic Center and the Kozuch complex from the purduesports Mollenkopf photo: the three-storey office and locker block in light grey vertical metal panel with two dark ribbon-window bands, the upper one shaded by a projecting top band, dark cap, concrete curb, rooftop air handlers; the low charcoal entrance pavilion on the south with dark red brick piers, brick sill walls, big dark glazing and white MOLLENKOPF / ATHLETIC CENTER caps; the indoor practice field to the north (124 × 55 m) under a light grey gabled metal roof (eave 15 m, ridge 26 m) with a translucent clerestory band and overhead doors on the east gable; a two-storey annex on the west. The stadium side and north side of the pad sit below the surrounding ground, so the walls run down to the lowest edge (plinth) and the hill buries them. Round 3 (`ath-k3`): the pavilion front sat under an 11 m berm in game, so the module now flattens a 16 m entrance forecourt in front of it (`T.flattenPoly`, concrete paving, cleared of trees) and `fpc-pc` stands on it; west of the pavilion centre the ground belongs to the Boilermaker statue plaza (`props-statue`, lifted on its own), so the court covers the east half. Side-by-side `fpc-sbs-pc.jpg`. Poses `fpc-pc` (photo angle), `fpc-w`, `fpc-air`, `fpc-far` (about 420 m). Round 4 (`ath-r8`, coordinator round 6): the pavilion front follows the photo: charcoal ribbed metal box with a projecting fascia carrying white MOLLENKOPF / ATHLETIC CENTER, a big glazed front on a brick sill with 3.4 m mullions and a transom, recessed glass doors under a soffit at the west end beside a brick pier, and one wide brick corner pier on the east; the upper floors use a vertical ribbed silver panel texture (charcoal ribbed for the dark bands); a landscaped bed with mulch, a concrete curb and ornamental grass clumps on the west of the entrance. Round 5 (`ath-r12`, coordinator round 7): the forecourt and entrance plaza use a warm light grey broom-finish concrete slab texture with control joints (`slabTex`) instead of the mottled paving. Gaps: only one reference photo; Kozuch's own facade (2017) is not documented in the references, so it shares the Mollenkopf treatment.

## Brees Student-Athlete Academic Center (`brees.js`)

OSM way 128488702 on the 4.0 m pad between Mackey (south) and the Football Performance Complex (north); frame yaw 0 at (−212, −760). No usable reference photo (none on Commons, the purduesports page is a 404), so it uses the brick and cast stone language of the Mackey expansion it adjoins: three storeys (14.2 m) of red brick on a 1.3 m cast stone base, paired punched windows in a 3.6 m bay rhythm with cast stone sills, cast stone parapet band, full-height curtain wall at the north entrance vestibule (the OSM bump) with a canopy and entry slab, and on the south-east corner toward Mackey; flat roof with air handlers. John R. Wooden Drive climbs past the west side, so the west wall runs down as a buried plinth and the ground-floor windows are dropped where the hill covers them. Rounds: 1 (`ath-br1`) massing and windows, 2 (`ath-br2`) vestibule glass to full height with the stone band, poses moved off the embankment. Poses `br-pc` (north entrance), `br-e` (east side between Brees and the Mackey east wing), `br-air`, `br-far` (about 390 m from the east). Gaps: no photo, so the facade is an informed guess; needs a real reference.

## Shots (`docs/alt/shots/athletics/`)

`ra-sbs-bowl.jpg`, `ra-sbs-tower.jpg`, `ra-sbs-air.jpg` (photo left, game right), `ath-air.jpg` (aerial over Mackey toward Ross-Ade), `ath-uphill-wooden.jpg` (the Wooden Dr climb), `mk-view.jpg` (Mackey fast travel view), `ra-sbs-wall.jpg` (p15 vs the west wall), `lb-sbs-pc.jpg` (Lambert postcard), `fpc-air.jpg`, `br-pc.jpg`, `br-e.jpg`, `mk-sbs-sw.jpg` (Commons Mackey 2016_02 vs `mk-70b`), `hol-sbs-int.jpg` (purduesports Holloway vs `hol-int`), `fpc-sbs-pc.jpg` (purduesports Mollenkopf vs `fpc-pc`).

## Assets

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
