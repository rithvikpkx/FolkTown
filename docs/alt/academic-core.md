# academic-core: hero exteriors (Oval, Memorial Mall, chemistry, east side)

Branch `alt/academic-core`. Team lead plus three helpers (H1 Beering / Stanley Coulter / Heavilon site, H2 Wetherill / Brown, H3 Krannert / Rawls / Lilly). Per-building helper reports live in `docs/alt/academic-core/<id>.md`; final shots in `docs/alt/shots/academic-core/`.

Shared tooling: `packages/saltline/demo-alt-core.html` (`?h=a,b,c` subject + neighbours, `&season=summer|winter`, `&far=1` forces the far LOD), `tools/alt-core-shots.mjs` (poses in `tools/hifi-poses/alt-academic-core*.json`), `tools/alt-core-sbs.py` (side by side), `tools/alt-core-local.mjs` (footprint in local frame), `tools/alt-core-terrain.py`, `tools/alt-core-commons.py` (Commons fetch with sources), `tools/alt-core-polyhaven.sh` + `tools/alt-core-tex*.py` (texture prep). Shared classical parts: `hotspots/lib/alt-academic-core-classical.js` (lathe, column, dentils, pediment, railing, handrail).

## Status

| Building | Module id | World centre | Near tris / draws | Far tris / draws | State |
|---|---|---|---|---|---|
| Hovde Hall | `hovde` | (−31.8, −105.3) | 49,270 / 24 | 439 / 8 | at bar (4 rounds + 3 roof + 4 approach rounds); lazy plan-based interior (vestibule, main hall, cross corridor, 2 stair halls, rear hall, room 119) 14.3k / 24 |
| University Hall | `university-hall` | (−95.3, 224.3) | 25,760 / 18 | 264 / 9 | at bar (4 rounds) |
| Beering Hall | `beering` | (−170, 190) | 33,720 / 28 | 252 / 7 | at bar (H1, 3 rounds); plan-based hero interior (vestibule, commons hall, drum classroom) 19.1k / 21, see `academic-core/beering.md` |
| Heavilon site | `heavilon-site` | (185, 118) | 4,496 / 7 | 40 / 2 | at bar (H1, webcam rounds), see `academic-core/heavilon-site.md` |
| Stanley Coulter | `stanley-coulter` | (−26, 84) | 28,066 / 22 | 94 / 5 | at bar (3 rounds + H1's first pass) |
| Wetherill | `wetherill` | (82, 90) | 57,158 / 33 | 282 / 7 | at bar (H2, 4 rounds + polish + round 2: warm buff limestone, taller doors with hoods, wall lanterns, clipped hedges), see `academic-core/wetherill.md` |
| Brown Lab | `brown` | (180, 78) | 39,940 / 28 | 426 / 5 | at bar (H2, 4 rounds + round 2: brown-purple brick, weathered board-marked concrete, heavier piers, yew hedges), see `academic-core/brown.md` |
| Krannert | `krannert` | (268, 398) | 35,587 / 33 | 102 / 7 | at bar (H3, 4 rounds + plaza planting), see `academic-core/krannert.md` |
| Rawls Hall | `rawls` | (362, 398) | 17,915 / 31 | 139 / 9 | at bar (H3 + polish: proud glass corner with sunshade fins, paired State St windows, Krannert Dr court), see `academic-core/rawls.md` |
| Lilly Hall | `lilly` | (−355, 445) | 18,886 / 27 (+ lawn 4,574 / 10) | 86 / 6 (+ lawn) | at bar (H3, 4 rounds + polish: white multi-pane windows, curving lawn walks), see `academic-core/lilly.md` |
| Knoy Hall | `knoy` | (252, −58) | 25,823 / 26 (16 trees) | 12,859 / 5 (the 11 firs stay at all distances) | at bar (4 rounds + resume R5–R9) |
| Elliott Hall of Music | `elliott` | (−72.7, −109.4) plan origin; view (−135.4, −20.3) | 36,204 / 31 | 1,802 / 9 | at bar (H5, 4 rounds: SW drum + PURDUE BANDS Art Deco door on the 3rd St loop), see `academic-core/elliott.md` |
| Hicks Undergraduate Library | `hicks` | (119, 312) | 20,062 / 45 (18 trees) | 454 / 6 | resume R1–R9 (entrance pavilion, lightwell, conifer, reflective glass) |
| Mathematical Sciences | `math` | (−144, 122) | 9,517 / 30 | 270 / 4 | resume R1–R9 (brick, undercroft pavers / soffit / columns) |
| Recitation Building | `recitation` | (−95, 170) | 41,968 / 26 (110 windows) | 308 / 8 | resume R1–R9 (sash windows, Ionic porches, doors + transom) |

Textures: `hifi/academic-core/` 2.6 MB (shared brick, limestone, clay tile, UH slate + rock), `hifi/beering/` 1.5 MB.

## Hovde Hall of Administration (`hovde.js`)

Replaces way/75498146. Built: the three-storey red brick block (x ±35.5) with limestone water table, belt courses and cornice; the full-height hexastyle Corinthian portico (lathe columns with capitals, entablature with dentils, pediment, acroterion) over the central limestone bay; 17-riser front stair with cheek blocks, urn finials and centre handrails; side flights with iron railings; window rhythm per wing (6/6 sashes with limestone lintels and sills, arched second-floor centre windows); red clay tile roofs: hipped barrel-tile bands round flat decks on the side blocks and a centre gable (see roof rebuild below); rear service face; the Oval front lawn, paver walks matched to `engineering-fountain`, begonia beds, foundation hedges, flagpole-free lawn, lamp posts, sign. Far LOD from canvas facades. 24 solids (block, portico, stair cheeks, lamps, beds). `view` (0, −34 local) on the Oval axis.

References: `reference/alt/hovde/` (Commons: Julian Herzog CC BY 4.0, Bohao Zhao CC BY 3.0, Diego Delso CC BY-SA 3.0, Geek404 CC BY-SA 3.0, Tstuddud PD, unknown PD; Tichnor Bros postcard PD).

Rounds: 1 massing and portico scale; 2 window rhythm, tile colour, stair; 3 porch side windows, lawn beds; 4 tile tone and porch upper windows (shots `hv-04`, `hv-port`, `hv-air`, `hv-far`, `hv-rear`).

Roof rebuild (session 3, coordinator note "wings need proper hipped clay-tile roofs"). The Esri ortho (zoom 20, rectified to the local frame) shows the real roof is not one continuous hip: each side block is a hipped tile band ~4.8 m deep round a flat grey membrane deck with a few rooftop units, with valleys at the 1.1 / 0.9 m pavilion steps; the centre (|x| < 7.5) is a tile gable running from the portico pediment to a parapet gable at the rear, and the side decks meet it at |x| ≈ 5.7 (ortho and model agree). Rebuilt with the new shared library `hotspots/lib/alt-academic-core-tile.js`: barrel-corrugated Spanish tile faces (0.30 m period, smooth normals), canvas tile albedo (per-tile orange-red mottling, course shadows), half-round hip / ridge / deck-edge rolls, pitch 0.47 (deck 16.26). Rounds: R1 ortho vs top-down (`hv-top`) and telephoto vs photo 04 (band/pediment ratio 0.47 vs 0.5 in the photo from ~100 m); R2 rear parapet gable with coping, no tile overhang at the rear (ortho), lower rooftop units (one showed above the band in the photo-04 view); R3 final set. Near 48.9k tris / 21 draws, far 377 tris / 6 draws.

Gaps: end and rear faces inferred from aerials (fewer photos); side-flight layout, sign and lamp positions estimated. Interior: only the entrance lobby and stair hall behind the centre door (see below); the side doors, upper floors and wings stay closed.

Approach + facade depth (session 4, coordinator note: "short concrete pad and green strip", "window reveals look painted on"). The concrete pad was not Hovde's: `elliott.js` drew every OSM footway within 130 m as a ribbon at y 0.05, paving over Hovde's walk and the fountain ring. Elliott now only draws path segments whose midpoint is outside Hovde's site polygon and more than 34 m from the fountain centre. Hovde forecourt rebuilt from photos 04/06: one warm grey-brown paver walk from the fountain ring to the stair (the invented cross walk is gone) with limestone curbs. Photo 04 (telephoto from the fountain ring) puts the wall, hedge, dome piers and begonia beds at the fountain end of the walk, not at the stair: the limestone dwarf wall (0.74 m with coping and end blocks) with a 1.2 m hedge behind runs |x| 4.6..20 at the walk mouth; the two pairs of lattice-dome piers frame the walk there; the begonia beds (mounded, about 1.4 m deep) curve along the fountain ring (R 32.8 m) in front of the wall; lamp pedestals both sides of the stair foot. The photos show no lions or urns at the stair foot, only the two pairs of lattice-dome piers, which were already there. Facade: brick window reveals 0.22 → 0.36 m; porch doors 0.5 m, porch windows 0.42 m; the porch back wall uses a darker limestone (`limeS`) so the colonnade reads deep. Columns stay smooth with entasis (the real shafts are unfluted). Rounds: R1 `hv-app`/`hv-piers`/`hv-apptop` (flat red bed slabs, too pink walk); R2 mounded beds, less saturated begonia canvas; R3 greyer walk tint; R4 walls, piers and beds moved from the stair foot to the fountain end after re-reading photo 04 (`hovde-sbs-04.jpg`, `hovde-sbs-06.jpg`). Near 49.3k tris / 24 draws, far 439 / 8.

### Hovde interior (7 Dec, plan-based, lazy, sliced)

This replaces the 6 Dec invented lobby and imperial stair. The layout now follows the campus floor plans of the first (portico) floor (internal, not committed; only derived metres, no occupant names) and the interior photographs found. Full spec with photo / plan / inferred tags, deviations and shot poses: `reference/hifi-v2/interiors/hovde/layout-spec.md`; photos and URLs in the same folder (`sources.txt`).

The way in is the centre bronze door of the portico (the side pairs stay closed). Spaces (local y 0 = the porch, 2.75 m above the module base):
- Vestibule (|x| ≤ 3.7, z −9.5..−6.9, ceiling 3.35): tan marble lining, three bronze door pairs, a glazed bronze screen with its centre pair open, the directory (room numbers only) and the dedication plaque.
- Main hall (z −6.9..−3.09): pale grey-green polished tiles, walnut wainscot on a dark marble base, flat white ceiling with flush panels, the full-length red-robed portrait (unnamed, on a pale ground, as in the tour video) and gilt-framed portraits, the US and Indiana flags.
- Cross corridor (|x| ≤ 12.77, z −3.09..0.3): office doors with transoms (100, 101, 147, 148), the elevator in a marble surround, benches, EXIT signs.
- Two stair halls (|x| 3.7..12.77, z 0.3..2.6, ceiling 6.95, white beamed ceiling): one straight marble flight each side (20 risers to the landing at 3.6) behind a solid walnut panelled parapet with a dark marble plinth and square newels (photo), a landing with a closed second-floor door, a low nook under each landing. The ceiling has four stepped cross beams, perimeter bands and a ceiling rose for the drum pendant.
- Rear hall (|x| ≤ 3.7, to z 9.05): dark grey-green carpet, full-height walnut panelling, cove light troughs, marble pilasters round the glazed doors to the Elliott bridge, restroom door.
- Room 119 (x 3.9..14.1, z 3.19..9.05): fluted walnut panelling, carpet, two windows with blinds, a long walnut table with leather chairs, a credenza under John Purdue's portrait, two bowl pendants, the Purdue flag (finish from the Trustees' Room archive photos; the use is inferred).

Implementation: `hotspots/lib/alt-academic-core-hovde-interior.js` (`hovdePlan` generator, `HVI`, `HV_ATLAS`, `hovdeInteriorMats`). A dry pass at load gives the solids, 8 lights, the navOpen carves and the interior boxes; the meshes are built on approach through `interior.build` (`runPlan`, 3 ms budget), castShadow false. Textures: `hifi/univ/marble.jpg` (tinted tan / cream / dark) and `hifi/univ/oak.jpg` (tinted walnut); tiles, the portrait / sign atlas and the contact ramp are canvases. No new runtime download.

Gate (`STRICT=1 interior-budget.mjs hovde`): ok, 24 draws, 14,338 tris, 8 lights, 0 shadow casters, 5 / 6 own textures, worst build slice 3.3 ms, build 95 ms, no live breaches. `cpu-check --hot=hovde`: OK (106 ms build).

Walk (`.scratch/hovd.mjs`, real physics, `&colfix=0`): porch → vestibule → main hall → both corridor ends → both flights up to the landings and back down → the nooks → rear hall → round room 119 → out to the forecourt, all legs OK; all 8 wall pushes hold.

Perf (`interior-perf.mjs hovde`): inside 75.8 fps (p95 15.7 ms, 865 calls); at 400..20 m, shipped and no-interior are within noise (70–81 fps); approach 25 s: 72 fps, 0 frames over 50 ms, 0 new programs. `saltline-check` with `?at=hovde&interiors=eager`, day and night: 0 errors.

Shots: `shots/academic-core/hovde-int-*.jpg` (vestibule, vest-back, hall, hall-portrait, corr-e, stair-e, stair-ceil, landing-e, rear, r119).

Render-only nits (7 Dec, verifier-brng review of the first pass; no collider change, the solids / interiorBoxes / navOpen hashes are identical): the red-robed portrait is now full length on a pale ground; the rear hall has dark grey-green carpet; the walnut is warmer (0xb07a40 over oak); the closed bronze door pairs (porch sides, screen sides) have see-through glass; the stair-hall ceiling has four stepped cross beams, perimeter bands and a ceiling rose. The 84 ms frame at 20 m does not reproduce: two `interior-perf` runs gave shipped worst frames of 16.5 and 17.2 ms at 20 m, while the no-interior baseline run had a 70.5 ms frame at the same pose. Approach: 0 frames over 50 ms, 0 new programs (the interior is compiled and its textures uploaded while hidden). Inside 78.7–81 fps.

Exterior changes: the `ringW` block solid is split on a coordinate-compressed grid over the rooms and the centre door: cells outside the rooms are solid to the roof; the rooms get the basement under the floor and the upper floors over their ceilings (`proxyFrom 0`); the door gets a lintel. **Needs a re-bake** (the collision bake still has the old shell; check `collision-fixes.json` modules.hovde for stale boxes). The centre door is an open frame (no glass) with a granite threshold. The front flight, the porch and the two side flights are now stepped solids. Before this they were only in `floor()`, so the shooter and the bots could not climb to the porch (the shooter walked through the steps at ground level). The far proxy is unchanged.

## University Hall (`university-hall.js`)

Replaces way/158307901 (footprint verified in local frame: x −10.8…10.9, z −21.6…21.6, θ 0.005). Built: the 1877 four-storey Italianate/Second Empire block with east and west pavilions; rusticated rock-faced limestone basement and water table, four limestone string courses broken at doors; window table per section (eared stone lintels on floors 1–2 of the end bays, segmental heads on floor 3, round-arched centre and pavilion windows, wide mullioned pavilion windows); brick pilasters at pavilion edges; cream bracketed cornice with paired brackets over pilasters; low slate hip; centre mansard with flower-pattern slate and dormers; NE bell-curved mansard with cresting; SE clock-tower pavilion with crossed gables, paired pointed lancets, slate spire with four lucarnes, finial and weather vane (apex 29.6, vane 31.3; photo-measured 30.3 / 32.3); three entrances with stone landings, iron railings, wall lanterns, bronze plaque; east flights descend along the façade toward the centre (photos 06/07); lamp posts, concrete aprons, mulch beds and shrubs; downpipes in re-entrant corners and on the end-face centrelines. Memorial Mall supplies the surrounding trees and walks. Far LOD: canvas brick, bands, hip, mansards, tower box + gables + spire. 7 solids (shell, railings, lamps); `floor` hook for landings and flights. `view` W(34, 2) on the east side.

References: `reference/alt/univ/` 01–09 (Abhijitsathe CC BY 3.0; Bohao Zhao CC BY 3.0; Diego Delso CC BY-SA 3.0 ×2; unknown PD ×2; Julian Herzog CC BY 4.0 ×3).

Rounds: 1 tower too wide/squat, bell mansard flat, hip too prominent, brick saturated; 2 tower narrowed to 5 m, spire lengthened, mansard curved, brick toned; 3 clean-scene matches against 06/07/09, removed a false centre pier on the end faces; 4 stair direction fixed.

Gaps: west façade, roof behind the cornice and the west sides of the mansards and tower are inferred (no west or aerial photos found); lancet tracery and gable trim simplified; stair layout from photos (OSM shows east steps only).

### University Hall interior from the plans (7 Dec, lazy)

Supersedes the 6 Dec Commons below (its north-edge oak stair, north balcony, six columns and the closed end blocks are
gone). Layout from the official floor plans (G/1/2, not committed) registered on the OSM outline; finishes from the two
Commons renderings. Spec with plan/photo/inferred tags and the deviations: `reference/hifi-v2/interiors/univ/layout-spec.md`.

- **Walk-in:** all three pavilion doors. East doors -> vestibules 1H03/1H04 -> iron-and-glass screens (open glass
  leaves, hanging EXIT signs) -> cross corridors 1H01/1H06 -> the Student Commons (void, west aisle with the oak counter,
  east aisle under the slat ceiling with the booths, north-east bay, glass huddle room 136, north-west lobby with the
  elevator). West door -> stair 1S02 (13 + 11 risers, mid landing over the door) -> F2: west corridor 2H02 (glass
  conference room 217, study alcove 213), north corridor 2H06, the Academy Overlook (booths, desks). Classroom 129 off
  1H06 (whiteboard, 36 tablet chairs). Other rooms are closed oak doors with number plaques.
- **Code:** `lib/alt-academic-core-univ-interior.js`: `UNIV_ROOMS` (room rectangles), `univShellSolids(RING)` (the
  outline minus the rooms, merged into wall / floor / slab / roof solids; replaces the footprint prism and the old hand
  solids), `UNIV_SEE` (the windows seen from inside; university-hall.js gives exactly those the see-through `glassC`),
  `univPlan(K, dry)` (generator: dry pass = colliders, 8 lights, nav, containment at load; lazy pass = meshes in ~3 ms
  slices), `univInteriorWarm()` (canvas textures and materials one step at a time, `interior.warm`).
- **Colliders change** (shell, stair, partitions, furniture): needs a re-bake. `collision-fixes.json` has no
  `university-hall` entry on dev 59e26882; run a fresh rect audit (world x -112..-78, z 200..249) after the bake.

- **Finishes (7 Dec follow-up):** the cast-iron columns, collars, fascia beams and brackets are satin grey
  (`column`, 0xbfc2c3, rough 0.5, metal 0.15) instead of near-white; the balcony filigree and rail posts are pale
  nickel (`nickel`, 0xc9cbc8) under the brass cap rail. Render-only.
- **Numbers:** STRICT interior gate ok: 30 draws (28 before the finish split), 0 shadow, 26,452 tris, 8 lights, 6/7 own textures (10.7 MB),
  worst build slice 3.5 ms, build 118 ms, no live breaches. interior-perf: inside 84 fps (p95 13.8 ms); approach 83.5
  fps, worst frame 33.5 ms, 0 frames over 50 ms. saltline-check day (eager) and night (walk) 0 errors; cpu-check OK
  (module built in 39 ms). Colliders: 261 solids, none coplanar with another (the old module had 97 coplanar
  same-side face pairs, from the stair rails and the tower; all now inset 1 mm).
- **Walk (capsule, colfix off):** both east doors -> screens -> 1H01/1H06 -> Commons; west door -> stair up (y 2.13 ->
  4.68 -> 6.83) -> 2H02 -> conference 217 and alcove 213, and -> 2H06 -> Overlook; stair down and out the west door;
  classroom 129 to its back wall; huddle 136 through its door. Pushes stop on their own side: Commons north wall
  (z -2.48), east wall (x 8.43), balcony rail (x -3.74), vestibule screen (x 6.18).
- **Shots:** `docs/alt/shots/academic-core/univ-int-{commons,commons-night,overlook,overlook2,screen,stair,classroom,f2west,huddle}.jpg`
  (poses: `reference/hifi-v2/interiors/univ/poses.json`, world x/z; eye = height above the module base, floors at 1.9 / 6.6).
- **Gaps:** no people or loose props; the G floor and the closed rooms are not built; finishes beyond the Commons
  renderings are inferred. Classroom 129: the Memorial Mall walk trees north of it (trunks at about (-92.4, 201.1),
  (-99.3, 201.4), (-82.5, 202.6)) used to push their crowns through its north ceiling; `memorial-mall.js` `uhClear`
  now narrows any crown that would reach the room's box (render-only crown scale, trunks and colliders unchanged).

### University Hall Student Commons interior (6 Dec, lazy; superseded)

The 2025 renovation's two-storey Student Commons is enterable through the three pavilion doors (both east, NW). The plan is in `hotspots/lib/alt-academic-core-univ-interior.js` (`univPlan`, `univInteriorMats`, `UI`); a dry pass gives the colliders, 8 lights, 6 navOpen carves and the interior boxes at load, and the meshes are built on first approach (meshOnly kit, castShadow false): 20 meshes, 31.1k tris, about 450 ms in Chrome. `interiorFog: 0.25`.

Spaces (from the Purdue Stories renderings `Purdue-UniversityHall-StudentCommons.jpg` and `-Academy-Overlook.jpg`):
- F1 (1.9): white marble with a grey-green patterned carpet under the café tables in the void; round white café tables with taupe chairs, a high oak counter with stools (east), burgundy high-back booths and ottomans (west); oak wainscot with cap rail, oak window casings with the round-cornered surround bead, brass sconces, EXIT signs; an oak slat ceiling under the west balcony;
- the full-height feature wall on the south partition: dark panel, oak shelf grid, plank books and the framed WHY I CHOSE PURDUE screen;
- six hero cast-iron columns on the balcony edges, modelled on the reinstalled original (`Purdue-UniversityHall-original-Column-reinstalled-2025.jpg`): sleeve base, round shaft, bolted collar band, flare under a square cap plate (lathe profiles per storey);
- F2 (6.6) marble balcony on steel fascia beams with brackets, cast-iron filigree railing (alpha texture: bars and stadium loops) with a brass handrail; booths and ottomans west, study desks east; reached by an oak stair along the north edge of the void;
- the oak coffered ceiling over the void (11.75) with square downlights in a white surround (11.2).

Exterior changes: the footprint prism is split into shell solids (closed end blocks |z| ≥ 12.05, centre walls, pavilion jogs and ends, pavilion fronts open at the doors with lintels, attic/roof over the Commons ceiling and the tower with `proxyFrom 0`). Commons windows use a front-side parallax glass so the view from inside goes out; the doors are open frames with a fanlight bar. The entrance landings, every step of the three flights and the west flight/landing rails now have their own colliders (shooter mode climbs solids, not `floor()`).

Walk-in (`.scratch/uh-walkin.mjs`, real physics, capsule r 0.32 h 1.8): with `colfix=0` all 12 checks pass (both east flights, landings and doors, across the Commons, oak stair to the balcony, both balcony railings hold, west door out and down its flight, jump in the void). With the committed collision fixes ON, 5 fail: the 13 `university-hall` adds in `collision-fixes.json` are plugs from the old closed building (railing plugs on the old west stair, a door plug at x ≈ −11.3 across the west door, two bars across the east flights) and need the coordinator's re-bake.

Perf (`tools/hifi/interior-perf.mjs university-hall`): 400/200/100/50/20 m shipped vs no interior within noise (draws equal at 400/200; 85–92 fps), inside 94 fps, p95 12.1 ms, 975 draws; approach 27 s, worst 16.7 ms, 0 frames over 50 ms, 0 new programs.

Shots: `shots/academic-core/int-univ-*.jpg` (entrance, entrance-night, door, commons, void-up, cafe, stair, overlook, overlook2, west, column) and `int-univ-sbs.jpg` (rendering | game).

Polish (6 Dec, coordinator notes): the café chairs are darker walnut in two tones (0x8a5e3e / 0x6a4630) with a scattered yaw, and fewer (8 staggered tables); the carpet medallion repeat is half the size; the filigree and railing posts are dark iron (0x3a3d40). The café colliders changed (needs a re-bake). Re-run after the coordinator's re-bake (a6b9968d) and this pass: `.scratch/uh-walkin.mjs` ALL OK with collision fixes ON and with `colfix=0`. Perf: 21 meshes, 28.4k tris, 8 lights; 400/200 m shipped vs no interior within noise, inside 89 fps, 904 calls; approach 81.3 fps, worst 32.3 ms, 0 over 50 ms, 0 new programs. `int-univ-commons`, `-cafe`, `-overlook`, `-stair` and `int-univ-sbs` re-shot.

Gaps: two Memorial Mall trees (`memorial-mall.js`, not ours) 4 m off the east centre wall at about (−82.1, 228.0) and (−81.6, 220.4) push their crowns through the wall under the F2 slab (int-univ-column; world is fixing them); no people, laptops or table props; the F2 rooms off the balcony are fake doors; the stair is a straight oak flight (the ref's stair hall is off-camera); the west windows look out on inferred landscaping.

## Stanley Coulter Hall (`stanley-coulter.js`)

First pass by H1 (U of 1917 wings + 1994 north addition, ArcGIS footprint, Esri ortho roof plan). Lead pass (session 4) against photos w01 (south front from Oval Drive), w02 (SW corner), w03 (portal), w06 (east face with the Bell Tower):
- The portal showed brick through the door: the south centre facade had no opening behind the recessed door glass. Both the base and brick walls now have a hole in the portal bay, and the door gets a round-arched head (stone spandrels and soffit outside a semicircle springing at 3.5 m), as in w03.
- Brick switched to the shared academic-core red brick (dark mortar), tinted to the deep red-brown of w01/w03. H1's own brick had pale mortar and pale patches.
- Eave: fascia 0.3 → 0.45 m and darker (0x33251c), soffit darker; paired-bay brackets (three stepped dark blocks) at every bay line on the 1917 faces, as in w02.
- Interaction Garden flowers muted from saturated purple to lavender-grey.
- Poses re-solved from the photos: w01 at (−28, 150) looking at the portal with fov 66 puts the SW spruce at 20 % of the frame as in the photo; w02 at (−60, 128).
Rounds: R1 (portal hole, brick colour, eave, purple flowers, poses blocked), R2 (portal open + arched head, darker brick; w02 pose inside a neighbouring building), R3 (brackets, deeper eave, re-solved w01/w02/w06). Near 28.1k tris / 22 draws, far 94 / 5, view (−22, 132).
Shots: `stanley-coulter-sbs-w01.jpg` is rendered with the SC module alone, so the memorial-mall trees are hidden; the others use the full neighbourhood. Gaps: the OSM trees on Memorial Mall's north lawn (memorial-mall module, z ≈ 130) are full summer canopies and hide much of the front from Oval Drive, where the winter photo w01 shows bare branches. The portal reads as columns in front of a flat stone wall; the real one has a deeper vestibule inside a taller eared stone frame. The frieze panels between the w02 brackets are not modelled.

### Stanley Coulter interior (6 Dec, lazy)

The south portal is now enterable. The plan is in `hotspots/lib/alt-academic-core-sc-interior.js` (`scPlan`, `scInteriorMats`, `SCI`). A dry pass gives the colliders (51 boxes), 8 lights, 4 navOpen carves and 4 interior boxes at load. The meshes are built on first approach (meshOnly kit, castShadow false): 31 meshes, 5.7k tris. `interiorFog: 0.12`.

Spaces (ground floor, FL 1.19 local = the top of the seven portal steps):
- Lobby (x −30.4..−21.5, z 99..108): terrazzo with a dark border and a centre inlay, dark-oak wainscot with a cap rail, plaster walls with a crown moulding, a beamed plaster ceiling with two box pendants. Aluminium glass double doors sit under the arched transom of the portal. A bronze STANLEY COULTER HALL plaque, a heritage display case (specimen jars, for the 1917 Biology Building), benches, a directory board and a cork board.
- Corridors (z 102..105, lay-in ceiling at 3.0): west to the lecture hall, east to a closed double door. Closed classroom doors with vision panels, cork boards, a bottle filler, EXIT signs.
- Lecture hall (west pavilion, x −53.9..−40.4, z 91.8..108.1, ceiling 5.0): six carpeted tiers rising north (0.3 m risers), continuous desks with 96 fold-down seats in two runs, three aisles with half steps, a cross aisle at the back. The front wall is oak slats with a 6 m chalkboard, a centre projection screen and two side displays. A lecture bench with a document camera, a lectern, blinds on the west windows, acoustic panels.

References: `reference/alt/stanley-coulter/w16.jpg` (the portal with its glass double doors under the arched transom) and w01–w15 (exterior). No interior photographs were found, so the rooms are inferred from the Registrar room data (SC 239: tiered lecture room, about 90 stations, 20 ft chalkboard, several AV screens, document camera, lectern; SC G060: ground-level classroom) and the 2023–26 College of Liberal Arts renovation. The canvas textures (terrazzo, carpet, slats, chalkboard, screens) are generated in code.

Exterior changes: the south-block prism is replaced by a hollow shell (walls, ceilings over the hall, corridors and lobby with `proxyFrom 0`, a solid over the door). The portal has its own solids (cheek walls, piers, lintel, entablature, columns). The seven steps and the recess floor are hotspot boxes, and the door is an open frame (no glass).

Walk-in (`.scratch/sc-walkin.mjs`, real physics): ALL OK with collision fixes ON, with `colfix=0`, and in `?walk=1`. It covers the steps into the lobby, the west corridor through the hall door, all three aisles up to the back cross aisle, down the centre aisle, the east corridor to its end, out down the steps, and a jump in the lobby. walkcol (`?walk=1` key walker), SC portal: 15 m in to the lobby, at floor 0.8, with boxes on and off. The `stanley-coulter` collision fixes have no stale plugs at the portal.

Perf (`interior-perf.mjs stanley-coulter`): at 400/200/100/50/20 m, shipped vs no interior is within noise. Inside: 74 fps, 897 calls. Approach: 26 s, worst frame 34.7 ms, 0 frames over 50 ms, 0 new programs.

Shots: `shots/academic-core/int-sc-*.jpg` (entrance, lobby, corridor, hall-front, hall-back) and `int-sc-sbs.jpg` (w16 | game).

Polish (6 Dec, coordinator critique). Corridors: a two-tone VCT floor (cream and warm grey, 0.3 m tiles, canvas) with a dark border course, a dark base strip, room-number plaques by every door (G002 to G070, from a 512² canvas atlas), three flyers on each cork board, a detailed bottle filler (housing, display, spout, basin) and a recycling bin with a steel lid. Lobby: the display case now mixes book runs, two framed sepia photos on easels, a shelf plaque and jars. The centre floor square is gone; a carpet walk-off mat with a steel edge sits inside the doors. A stepped cornice runs under the ceiling, plus a bronze dedication plaque. The doors are now our own leaves, standing open 90° against the jambs (1.53 m clear, no collider). Hall: the lights are 12 at y 3.7 (were 14 at 4.6) and the panel emissive is 1.65 (was 2.0), so the ceiling no longer blows out at the back. Contact darkening comes from cheap alpha-ramp strips (one transparent material, polygonOffset) at the wall/floor and wall/ceiling joints in all three rooms and under each tier. The seat/back split was skipped: `seatRows` is kit-generated. Mesh: 34 draws, 6.1k tris. Colliders unchanged.

Dark door, root cause: `op()` in `stanley-coulter.js` turned `glass: null` into the default `'glass'` (`null ?? 'glass'`), so the portal opening carried a reflective parallax `sc_glass` pane with its fake room, and that pane hid the real lobby. It now keeps `null`. The interior was already being shown at 25 m via the entrance rule, so `show` did not need changing (`int-sc-door25.jpg`, `int-sc-step.jpg`).

Gaps: the upper floors and the 1994 north addition stay closed. The classroom doors are fake. The rooms are inferred, not photographed.

## Knoy Hall of Technology (`knoy.js`)

Replaces way/117146487 (centre (252, −58), FAR 250). Built from 17 Flickr photos plus the Esri ortho (`reference/alt/knoy/`, notes in `notes.md`): the 1977 brutalist-brick complex with continuous dark ribbon windows (no sills), white membrane roofs and light concrete copings. South block (top 17.6) with three ribbon floors and the raised east jog in the top ribbon (photo tower-ribbon-windows-autumn); the spine (14.2); the windowless wedge-top brick tower between the south block and the bars (16.4 → 20.6) and the SW stair tower (19.4); the four north bars on the 45° grid, each with a vertical NW face, flat roof, big sloped brick SE plane, low SE face, pentagon ends and coping lines (B4 carries the extra terrace copings seen above the entrance); the single-storey east entrance pavilion with the projecting brick band, "KNOY HALL OF TECHNOLOGY" in raised metal letters (local stroke font, the kit font has no K or Y) over a recessed dark storefront; the court with the concrete walk between stepped raised ivy planters (brick walls, concrete caps, black rails), Japanese maples, concrete benches and round planters, lamps; rooftop solar panels, mechanical boxes, the B2 penthouse with flagpole and flag; spruces along the south face; the Purdue monument sign on the Grant St corner. Far LOD from canvas walls and roofs. 16 solids. `view` from the court walk (292, −49.4) toward the doors.

Rounds: R1 massing against the street, flag and aerial photos (wedge tower, terraces, penthouse flag read right; brick too orange, far LOD salmon, lit interiors where the photos show sky-reflecting glass); R2 darker red-brown brick, far wall colour, larger lettering (8.7 m, about 1.4× the door group as in entrance-stepped-facade), ground ribbons on the south face, raised east part of the top ribbon, spruces moved onto the south face; R3 desaturated brick (the photos show a pinkish red-brown with light mortar), lighter sky-reflecting glass, lettering lowered to sit just above the door head, the low black iron fence along the Grant St lawn edge (distant-street-flag, distant-snow-lawn). Shots `knoy-sbs-spring`, `-stepped`, `-street`, `-tower`, `knoy-air-far` (the 2009 aerial is an oblique over the whole campus; Knoy is the stepped brick mass in its lower middle). Near 9.8k tris / 23 draws, far 153 / 3.

R4 (coordinator critique: darker purple-brown brick, deeper reveals, in-game comparison shots): brick tint 0x857a8a (dark purple-brown) with matching far walls (#5a423e); ribbon windows narrowed to ~0.9 m strips at a 3.95 m floor pitch, set in 0.40 m reveals (were 0.16); brick-coloured parapet caps on the flat roofs, grey copings only on the sloped planes; south block raised to 20.4 m (G+4, LiDAR 20.1 + parapet); the windowless stair tower moved to the SE corner, 2.6 m proud of the east face, with the stepped top ribbon on the east face, planters, bench and lamp at its foot, and 5 spruces hugging the east face (tower-ribbon-windows-autumn); Japanese maples rebuilt as low layered domes. All Knoy comparison shots are now in-game renders (`tools/alt-core-world.mjs`, poses `kn-*` in `tools/alt-core-world-poses.json`, `&tod=morning`), not harness renders.

R5 (resume): all Knoy comparison shots re-taken in game at `tod=noon` (`knoy-sbs-spring`, `-stepped`, `-street` now paired with `entrance-court-flag`, `-tower`, `knoy-air-far`). At noon the east entrance and the north faces are in shade, so the brick reads darker than in the earlier morning shots. The court trees' 3D crowns went near-black on the side away from the sun; `lib/alt-academic-core-leaflift.js` (`liftLeaves`) doubles the indirect diffuse and adds a little leaf transmission on this module's own leaf material (own program key, other modules untouched). The same fix cleared the Wetherill plaza blob.

Gaps: the brick is the shared Poly Haven texture tinted, so its mottling is not Knoy's own; the north and west faces are inferred from the aerials (few ground photos); the curved low brick wall in front of the court and the link to the Nuclear Engineering building are not modelled. (The two-rail fence and the stepped planters were fixed in R8.)

R6 (resume, December): brick about 35 % lighter and warmer (tint 0xdcb6a6 with `liftMaterial` gain 2.0 so the shaded faces do not go maroon-black), the entry block in the same brick, caps 0x8e6a5e, far walls #8e5e50; shrubs and ivy toned from lime to dark green (0x243c20 / 0x1f331c / ivy 0x233a20); the south-face spruces are stacked-cone conifers with grey-brown trunks (`lib/alt-academic-core-conifer.js`); court walk `noGrass`; trunk colliders appended. Shots `knoy-sbs-tower`, `-spring`, `-stepped`, `-street` re-taken at noon.

## Shared resume work (all academic-core modules)

- Conifers: the shared walk-tree spruce reads as a flat teal cutout, so every academic-core spruce is now a conifer from `hotspots/lib/alt-academic-core-conifer.js` (`conifers(list)`, grey-brown trunk). R7 rebuilt it after the coordinator said the three stacked cones read as low-poly cartoon: 8 to 12 jittered tiers per tree (overlapping, each a three-ring shell from the trunk out to a star-shaped drooping skirt with alternating long tips and short notches), a dark belly under each tier, 8 to 12 narrow tapering frond cards hanging past the rim, a thin leader spire, and a canvas needle texture (hanging branchlets on an opaque body, ragged alpha skirt, bright tip flecks; `alphaTest` 0.5). Dark blue-green 0x1c3024 to 0x48684c by vertex colour with per-tree hue jitter and lighter tips; lifted lightly (gain 1.35) so the north sides stay readable. About 1.2k tris per tree. In Knoy, Hicks (well spruce, drawn before the garden lid), Stanley Coulter, Lilly and Beering (bald cypresses, season-aware colours). Teal cutouts drawn by modules or shared code outside academic-core are not touched (routed to the coordinator).
- Tree trunk colliders: `coniferSolids` / `walkTreeSolids` append square trunk solids (surface wood) at the END of the solids of knoy, hicks, stanley-coulter, lilly, beering, heavilon-site, wetherill, krannert, rawls, hovde, elliott, math.
- `noGrass`: the loader keeps the near grass tufts off module `noGrass` polygons. New `hotspots/lib/alt-academic-core-nograss.js` (`segPoly`, `walkNoGrass`, `trackPaving`, which records thin paving drawn through a Kit) gives every academic-core module its paving as `noGrass`: elliott (path ribbons + apron), knoy (court walk), hicks (aprons, patio, walks), math (plaza, undercroft pavers), recitation (pads, beds), hovde (walk, forecourt), university-hall (pads, beds), beering, heavilon-site, stanley-coulter, wetherill, brown, krannert, rawls, lilly (Kit paving + lawn walks).
- The Elliott sign pier in `elliott-distant.jpg` is drawn by `armory.js` (`armory-near-ext:brick`, world (−185.1, −22.3)); academic-eng owns it.

## Hicks Undergraduate Library (`hicks.js`)

G2's module (pavilion with corner ramps, sunken garden court on State St). Resume pass against `reference/alt/hicks/` (south-entrance-pano, side-east-door-window-wall, lightwell photos): pavilion brick and soldier courses get `liftMaterial` (gain 2.0) and a warm tint 0xffdcc6, so the faces read brown-red instead of near-black purple in shade, far atlas #6c4c44; pipe railings mid brown 0x7a5a44; the well spruce is a stacked-cone conifer (renderOrder −2, drawn with the garden before the lid); `noGrass` on the S apron, E patio, the Stewart walk and every walk ribbon (tufts grew on the east walk); trunk colliders appended. Shots `hicks-sbs-ent`, `hicks-sbs-east`, `hicks-sbs-well`.

R7 (entrance): the coordinator read the south-entrance pano as a curved brick half-dome; face-ramps-walk, corner-ramps-archives and side-east-door-window-wall all show a flat rectangular pavilion, so the curve is the equirectangular projection and the box stays (agreed with the coordinator). Fixed instead: the brick / soldier `liftMaterial` calls had been swallowed into a comment, so the upper wall rendered unlifted and near-black (now on their own line, gain 2.0); the entrance soffit is a lifted light concrete 0xe2ddd2; the storefront glass is lighter (0x4a5866, interior visible) in lifted bronze frames 0x5c4836, so the door wall reads as glazed doors instead of a dark slot. Sloped side wings and planter unchanged. Gaps: the skylight / lightwell glazing is the existing parallax glass, not re-checked against photos in this pass; the window walls read dark at noon where the photos show reflections of the trees.

### Hicks H8 interior (underground reading room)

References: `reference/hifi-v2/interiors/stewart-hicks/layout-spec.md` (Hicks part), `local-hicks-reading-room.jpg`, `reference/alt/hicks/interior`.

Spaces: the pavilion is the entrance lobby (S storefront 2.3×2.35 m and E double door 2.1×2.3 m open, `navOpen`; terrazzo floor round a stair void at B+0.05). Twin grand stairs drop 4.25 m to the reading court G950 (x 76..140, z 302..331.4, floor B−4.2, ceiling B−0.5). The court has charcoal carpet, an oak walkway, concrete columns with leaning oak V-fins, linear LED strips, grey booth pods with mustard armchairs, stacks on the west and glass group rooms on the east. On the south, the lit curtain wall looks onto the sunken garden. There is no tunnel to Stewart, and `hotspots/stewart.js` is untouched. The interior is a lazy `interior` hook (anchor [119,316], radius 120, show 60): 14 meshes, 59.6k tris, 8 lights.

**TERRAIN/COLLIDER CHANGE (terrain.js, ground.js, vegetation.js), hidden sink:** `terrain.flattenPoly(poly, y, blend, { hidden: true, holes: [[x0,z0,x1,z1], …] })`.
- Physics `heightAt` takes the sunk height inside the poly. `renderHeightAt`, the chunk geometry and normals, `reliefLattice` and the grass height texture stay at grade.
- `holes` (at most 8 in total across all sinks) cut the rendered ground away over the stair void, the sunken garden and the east well. The cut is compiled into the ground shader only while a hole exists.
- Hicks sinks PIT 74..142 × 300..333.4 to B−4.45. Roof-slab boxes at B carry the lawn.
- Proof (`.scratch/proof/sink-proof-real.mjs`, real campus terrain, old 9016bc9b vs new, 6.06M samples):
  - With no hidden poly: 0 diffs in every output.
  - With the sink: only physics `heightAt` differs, at 1540 samples (max 4.45 m), all inside the PIT bbox plus the 0.05 m blend.
  - `renderHeightAt`, 156 chunks / 388k verts, the terrain ground geometry, 4.3M fine grass texels and 263k ring texels: 0 diffs.

Walk-in (scripted, real physics), ALL OK:
- lawn to lobby (0.05);
- down the W stair to the court floor (B−4.20);
- across the court S to z 329.9 and W to x 91.6;
- a jump keeps the head at −1.41, below the ceiling at −0.5;
- back up, out to the lawn (0.00);
- E door (0.05);
- the lawn over the room walks at grade (0.00, x 139.5→86.6).

Perf (`tools/hifi/interior-perf.mjs`):
- Within 100 m, the interior adds 14 to 16 draws and about 60k tris. At 400 m it adds nothing.
- Inside: 860 calls, 2.57M tris, 88 fps.
- Approach: 69.9 fps, worst frame 47.3 ms, 0 frames over 50 ms, 0 new programs.
- At 200 m, shipped vs no-interior differed by 85 calls. This was not investigated and may be shadow variance.

Smokes `saltline-check` (day and `walk=1&tod=night`): errors [].

Shots: `int-hicks-ref` (reference vs render), `int-hicks-walkin-1..3`, and `int-hicks-entrance`, `-entrance-night`, `-court`, `-court-night`, `-top`, `-top-night`, `-aerial`, `-aerial-night`, `-lawn-eye`, `-lawn-eye-night`, `-lawn-e`, `-lawn-w`, `-street`, `-garden`. In the day and night views from above and from eye height there is no pit, crest halo or seam, and nothing floats.

![Hicks ref vs render](shots/academic-core/int-hicks-ref.jpg)
![Hicks walk-in](shots/academic-core/int-hicks-walkin-2.jpg)
![Hicks top night](shots/academic-core/int-hicks-top-night.jpg)
![Hicks lawn eye](shots/academic-core/int-hicks-lawn-eye.jpg)

#### H8 polish (5 Dec)

The coordinator found the room too cool next to the reference photo. Changes:
- The court floor is now oak planks (`hifi/hicks/oak-floor.jpg`, Poly Haven laminate_floor_02). Thin carpet islands (8 mm, mesh only) sit under the stacks, the tables, the booth pods and the group rooms, with oak aisles between them.
- Every concrete column has two leaning oak-clad posts forming a V.
- The booth chairs are the patterned high-back kind from the photo: a mustard bucket seat with side wings on chrome sled legs, and a tall tapered back in a canvas grey-gold diamond pattern. The study-table chairs use the same pattern.
- Lights are warmer (#ffe8cc over the court) and the floor has warm light pools.
- No Hicks interior or shell mesh casts sun shadows (castShadow=false on traversal, the bf86ce4c pattern).
- Night lawn: the six lantern posts register with `hifi/night.js` `addLampLights`, so the lawn and the walk around the lamps are lit. This fixes the dark, sparse bottom-left patch in the lawn-eye night shot. The interior materials carry `userData.lampLit`, so the lamps do not light the buried hall through the roof slab.
- Colliders, the hidden sink and the terrain are unchanged.

Perf (`interior-perf.mjs hicks`, after merging f2799d8a):
- The interior is 17 meshes, 64.2k tris and 8 lights.
- At 400 m, shipped and no-interior are identical (1189 calls, 2.91M tris).
- Inside: 1092 calls, 2.78M tris, 33 fps on the shared headless GPU.
- Approach: 59.7 fps, worst frame 50.7 ms, 1 frame over 50 ms, 0 new programs.
- At 200, 100 and 50 m, the shipped vs hidden deltas (+85, +19 and +115 calls) are noisy, as in the previous run.

Shots (re-shot): `int-hicks-ref` is now a side by side, the reference photo on the left and the render on the right. Also re-shot: `int-hicks-lawn-eye`, `-lawn-eye-night`, `-entrance`, `-entrance-night`, `-court`, `-court-night` and `-walkin-3`.

![Hicks lawn eye night](shots/academic-core/int-hicks-lawn-eye-night.jpg)
![Hicks court](shots/academic-core/int-hicks-court.jpg)

#### H8 polish 2 (6 Dec)

These are the coordinator notes after H8, set against `local-hicks-reading-room.jpg`:
- **Ceiling:** white panels, 0xf7f5f0 with a faint warm emissive (0xfff8ee at 0.16), so the back of the hall no longer falls off to dark. The tile grid is a light 0xe4e1da.
- **Light strips:** continuous fluorescent rows every 2.4 m in z across the full width (x 76.6–139.4). For z < 309.8 they split around the stair void.
- **Concrete columns:** square, 0.62 m, board-formed (canvas `concTex`), standing between the two oak posts.
- **Posts:** fatter, 0.34 × 0.46 m.
- **Collider change:** the post collider is widened from x±0.55 z±0.2 to x±0.7 z±0.23 (re-bake needed). The column collider is unchanged.
- **Walk-in:** `.scratch/hk-walkin.mjs` with fixes ON on map-refine 80cf345c: ALL OK.
- Perf (`interior-perf.mjs hicks`): 17 meshes, 64.0k tris, 8 lights. At 200 m, shipped and no-interior are identical; 400, 100, 50 and 20 m are within noise. Inside: 75.1 fps, 1034 calls, 2.48M tris. Approach: 76.7 fps, worst frame 33 ms, 0 frames over 50 ms, 0 new programs.

Shots, re-shot: `int-hicks-ref` (side by side), `-lawn-eye`, `-lawn-eye-night`, `-entrance`, `-entrance-night`, `-court`, `-court-night` and `-walkin-3`. New: `int-hicks-booth`.

![Hicks ref](shots/academic-core/int-hicks-ref.jpg)

#### H8 polish 3 (6 Dec)

These are the coordinator notes after 543b04cc:
- **Haze:** the module now sets `interiorFog: 0.12`. Before, the default dusty air washed the court out past about 10 m. Now the back rows, the far posts and the curtain wall read crisply.
- **Posts:** wide light oak-veneer panels, 0.6 m deep and 0.3 m thick, leaning from ±0.49 to ±0.92 m. They use a new `oak` material with a canvas `veneerTex` (rotary-cut grain, leaf joints) in place of the floor planks. The collider changes again, to x±0.66 z±0.3 (re-bake needed).
- **Density:**
  - Laptops (base, lid, lit screen) sit on about 55% of the study-table seats, half of the pod side tables and about 45% of the group-room seats. The deterministic `rnd(311)` gives the same layout every pass.
  - The front row of study tables (z 312.6) are computer desks, with a monitor on a foot plus a keyboard at each seat.
  - Under the booth pods the carpet is now a dark patterned loop pile (`carpet2Tex`: charcoal-brown with a rust, slate and ochre fleck grid).
  - The devices are mesh only, with no colliders. They add 4 materials (oak, carpet2, device, screen).
- Perf (`interior-perf.mjs hicks`): 21 meshes, 67.0k tris, 8 lights. Far distances are within noise. Inside: 89.9 fps, 950 calls. Approach: worst frame 31.2 ms, 0 frames over 50 ms, 0 new programs. Walk-in (`hk-walkin.mjs`, fixes ON, map-refine a6af9f50): ALL OK.

Shots re-shot: `int-hicks-ref` (side by side), `-court`, `-court-night`, `-booth`, `-walkin-3`.

- **Ceiling nit (after 90917ed3):** the tiles read cool blue-grey against the ref's warm off-white acoustic tile. The ceiling and grid albedo are now warm (0xfbf2e2 / 0xebe3d3) with a warm emissive lift (0xffe9c8, 0.5 / 0.3), and both use a `greyEnv` hook (the krach.js pattern) so the sky env no longer tints them blue. Re-shot `int-hicks-ref` and `-court`.

#### H8 re-layout from the plans (7 Dec)

The walk-in spaces now follow the official B, G and 1 floor plans. The plans are internal: they stay out of the repo, and occupant rooms are just "offices". Frames, registration and the element table are in `reference/hifi-v2/interiors/stewart-hicks/layout-spec.md` §6. The hero features stay: the court, booth pods, V-fin posts and curtain wall.

- **Lobby (grade):**
  - The glass box on the slab is now plan-shaped, x 106.65..132.15 × z 299.55..312.75, with the plan's glass partitions, closed lobby rooms and glass doors.
  - The single old void in the ground is replaced by two stair-well holes (x 107.22..117.28 and 121.94..131.58, z 300.86..305.45). The sunken-garden and well holes are unchanged.
- **Stairs:** twin two-flight stairs (16 risers of 0.133 m, landing at 2.125 m) with a spine wall, balustrade and glass rails. They replace the old single void and the two cores.
- **Hall (floor G):**
  - New perimeter walls follow the plan.
  - The door row at z 308.1 has two openings, x 116.19..118.89 and 120.33..123.03.
  - Also new: the west restroom block, lightwells, service shafts, curtain-wall piers and parapets.
  - The V-fin posts sit on the plan column grid.
- **Rooms:**
  - New north (4) and east (2) group-study rooms.
  - Offices are closed walls with door leaves.
  - 3 angled study counters are added.
  - The stacks, study tables and pods are re-placed to fit the plan.
  - Not built: the basement (floor B), the east restroom block, the tunnel and the exterior stair (see §6).
- **Colliders changed (re-bake needed, not done):**
  - Everything within x 76..140.15 × z 300.05..331.4, plus the lobby rect above.
  - PIT z 300 → 298.2 and the first roof box z 298 → 296.
  - Audit rect ≈ x 72..144 × z 296..335.4.
- **Walk** (capsule, raw solids): OK. All 70 waypoints were reached, and the lobby rail, landing rail, parapet and curtain wall all block as they should.
- **Perf:**
  - `interior-perf.mjs hicks`: 21 meshes, 44.4k tris (was 67.0k), 8 lights. Inside: 69.8 fps, 1040 calls. Approach: worst frame 50.6 ms, 1 frame over 50 ms, 0 new programs.
  - Budget gate (`interior-budget.mjs`, STRICT): ok. 4 own textures (≤512 px), worst slice 6.4 ms (dev 6.7), build 39 ms.
- **Checks:**
  - Smokes: day and night ready, 0 errors.
  - Tests 1548 pass / 3 skip. Typecheck clean.
  - Biome findings unchanged from dev. cpu-check OK.

Shots: `int-hicks-plan-{lobby,stairs,hall,court,rooms,curtain}` and `-court-night`, `-lobby-night`.

![Hicks plan stairs](shots/academic-core/int-hicks-plan-stairs.jpg)
![Hicks plan curtain](shots/academic-core/int-hicks-plan-curtain.jpg)

## Elliott Hall of Music interior (`elliott.js`, lazy)

The hall is enterable through the PURDUE BANDS door. The plan is in `hotspots/lib/alt-academic-core-elliott-interior.js` (`elliottPlan`, `elliottInteriorMats`, `HALL_POLY`). A dry pass gives the colliders, 8 lights and nav at load. The meshes are built on first approach (meshOnly kit, castShadow false): 24 meshes and 48.0k tris.

Spaces:
- terrazzo foyer ring with a rotunda (fluted drum, ribbed half-dome, oculus, Deco lantern);
- a partition with three doors;
- a carpeted promenade over a gently raked orchestra (seatRows lite, four aisles);
- a balcony reached by a stair up the west side aisle (since 6 Dec);
- a 1.2 m stage behind a gilt proscenium with velour legs and a band set-up, reached by stairs at both ends of the apron.

The exterior prism over the ring is replaced by explicit shell solids, and the entrance landing and steps now have their own colliders. Polish (6 Dec): darker house, blue stage wash with additive beams, row definition (dark shells, alternate seat tones, step lights), curved balcony fascia (colliders changed), `interiorFog: 0.3`; 29 meshes, 73.0k tris. Full notes, the walk-in test, perf and gaps are in `academic-core/elliott.md` (Interior).

Walk-mode entry (6 Dec): the sidewalk sits 0.1–0.2 m below the module base. walk.js uses R 0.4 against a bottom tread 0.32 deep, so a `?walk=1` walker standing on the ground already touched step 2 (0.47 m above its feet) and stalled 1.45 m in. A 0.4 m curb step (solid and mesh, top local 0.04) in front of the bottom tread keeps every rise ≤ 0.24 m. walkcol el-door: 23.5 m in, to the house at 0.45, with boxes on and off. el-walkin (shooter, fixes ON): ALL OK.

![Elliott ref](shots/academic-core/int-elliott-ref.jpg)

## Mathematical Sciences Building (`math.js`)

H8's module (tower with V-notch strips, pilotis undercroft, stone lobbies, low wings, east plaza). Resume pass against `reference/alt/math/` 01, 02, 03, 05: brick tint 0xe2b8a2 with `liftMaterial` gain 2.0 (orange-red as in 02, the north wing no longer near-maroon), far atlas brick lightened; canopy and base concrete 0xf6f4ee, stone lobbies 0xfaf6ee and the soffit 0xf2efe8, all lifted (gain 1.7–1.8), so the NE corner reads white as in 01; plaza and undercroft pavers `noGrass`; trunk colliders appended. Shots `math-sbs-w01`, `-w02`, `-w03`, `-w05`. Gaps: the undercroft floor reads darker than photo 05; the west wings' facades are unverified (ortho only).

## Recitation Building (`recitation.js`)

G3's module (1903 brick block with two Ionic east porches and the west balcony porch). Resume pass against `reference/alt/recitation/` (east-porch-closeup, se-corner photos): brick tint 0xa8b4bc with `liftMaterial` gain 1.7 (mid red-brown, not near-black); porch doors rebuilt from a four-leaf grid into a khaki-bronze (0x9a8660) double door with three lites per leaf, kick plates and one large transom light, as in east-porch-closeup; pads and mulch beds `noGrass`. Shots `recitation-sbs-se`, `-porch`, `-east`.

R7 (windows, porch): windows enlarged (ground floor 1.35 to 4.0 m, second 5.4 to 8.4, third 9.4 to 12.35; bays 2.0 to 2.2 m wide) with light painted muntins (0xe6e2d6, lifted) inside a lighter olive-bronze outer frame (0x948e74) with a meeting rail and centre mullion, so they read as white multi-pane sash as in window-bays-corbels-frieze; fewer blinds; the far texture uses the same light muntins. Porch door leaves now have two columns of lites each and a white "Recitation Building" decal on the right leaf. The porch, base, belts and trim limestone is a warm cream (0xfaeedb, lifted gain 1.45; frieze lifted too) instead of the grey-green it read at noon. Shots `recitation-sbs-porch`, `-east`, new `-win` (window-bays-corbels-frieze); `hicks-sbs-ent` and `knoy-sbs-tower` (conifers) re-taken. Gaps: no door pull hardware; the cream still greys slightly in full shade.

### Recitation (Schleman Hall) ground-floor interior (7 Dec, lazy)

The ground floor can be walked into through both east porch doors. The plan is in `hotspots/lib/alt-academic-core-recitation-interior.js` (`recPlan`, `recInteriorMats`, `recShellSolids`, `REC`); the layout spec, with photo / plan / inferred tags and the deviations, is `reference/hifi-v2/interiors/recitation/layout-spec.md`. A dry pass gives the colliders, 8 lights, the nav carves and the interior boxes at load. The meshes are built on first approach (meshOnly kit in about 3 ms slices, per-room yields, castShadow false; the canvases are painted in five per-texture `interior.warm` steps): 21 draws, 31,040 tris, 6 own canvas textures plus the shared University Hall oak.

What is built:
- the vestibules behind the porch doors, with bronze glazed screens into the cross corridors;
- the spine corridor (terrazzo with brass strips, oak-capped wainscot, plaster, fixture strips);
- classrooms 103 / 108 (east) and 113 / 122 (the end pavilions): VCT, slate boards, teacher desks, tablet-arm chairs, clocks;
- two stone stairs up to an F2 corridor slice with closed doors.
Other rooms are closed oak doors with number plaques.

Exterior changes:
- The footprint prism solid is replaced by shell solids: the ring minus the rooms, with full-height walls, the floor, the slabs and the roof mass (`proxyFrom 0`).
- The east porches get stoop and landing solids.
- While the interior is shown (`update()`), the closed east door leaves (E buckets) hide, since the interior draws them standing open, and the ground-floor windows into built rooms (glassG) and the door transoms (glassT) swap to clear glass.
- Exterior near draws: 17 to 23 (tris 41,968 to 42,022).
- **The collider changes need a re-bake.** There are no recitation entries in `collision-fixes.json`.

Checks:
- Capsule walks (real physics) pass: in through each porch door, across both screens and corridors, into all four classrooms, up both stairs to F2 (y +4.65) and back down, and out the other door. The 108/spine wall holds.
- STRICT interior-budget gate: ok (slice 6.3 ms, build 76 ms, first show worst 34 ms). After the slicing follow-up: slices sync 3.2 / later 3.1 / tail 3.0 / warm 1.5 ms (were 6.3 / 2.5 / 2.7 / 4.3), build 92 ms.
- The raw collision audit over -115,135..-75,195 flags no recitation collider.

Shots: `shots/academic-core/recitation-int-*.jpg`.


## R8 (coordinator notes after 5004fab)

- Recitation porch door: a bronze double door with 2 × 4 lites per leaf (heavier stiles, 0.3 m bottom rail, top rail) under a 0.16 m transom bar and a tall four-light glazed transom (about 0.8 m, the transom-to-leaf ratio of east-porch-closeup); door glass now uses the windows' reflective sky tint (parallax glass 0x7d8a92, no blinds) instead of the dark storefront glass; brushed metal vertical pulls on the meeting stiles. Shot `recitation-sbs-porch`.
- Knoy conifers: about 15 % narrower (radius 2.3 × scale, ±10 % jitter), height ±16 % per tree, and a per-tree lean of 1 to 3.5° in a random direction (`lean` / `leanDir` in `conifer.js`; tiers and leader drift with height), tier radius jitter widened. Colliders keep the R6 sizes (`firSolidPts`). The stepped court planters are replaced by one ramped planter per side (sloped brick wall and cap following the walk, ivy, pipe rail) as in entrance-court-spring; collider rects unchanged. The Grant St fence has three rails. New low curved court wall (entrance-court-spring, right of the walk): 0.55 m brick with a concrete cap and black pipe rail, leaving the south planter's door end and bending away along the lawn (a quadratic curve in six straight runs); the six runs are appended as colliders (0.65 m). Shots `knoy-sbs-spring` (from a little further back so the court reads), `-tower`.
- Math undercroft: pavers lifted to a mid red-brown (`paverTexture` tinted 0xffe8dc, gain 1.5), the concrete warmed (0xfaf0e2), the soffit warmed toward the grey-brown of photo 05. Shot `math-sbs-w05`.
- Hicks: the at-grade mulch bed north of the lightwell and both State St mulch strips are now `noGrass` along with the garden and lightwell rings (tufts grew through the shrub bed). Shot `hicks-sbs-well`.

## R9 (coordinator notes after f9fb120)

- Recitation porch: the door opening is about 27 % wider (2.0 → 2.55 m, the doors and transom now nearly fill the bay between the antae; surround and landing follow), the transom is one big sheet per side (single centre bar), the 2 × 4 leaf lites keep a centre muntin below the transom bar only, door glass darker and less lit from inside (0x56616a, lit 0.05). Limestone warmed to cream: the indirect gain was turning the texture olive under the blue sky, so `limeP` / `frz` now use less sky gain and a neutral fill (`through` 0.2) with a red-leaning tint. A limestone threshold slab fills the door recess (grass showed through at the sill). Shot `recitation-sbs-porch`.
- Knoy spring entry: the walk is plain warm broom-finished concrete (canvas `broomTex`: faint broom streaks across the walk, one tooled control joint per 2 m), not grey square pavers. Ivy groundcover now fills both court beds out to the lamps (x 263 → 278.6, also `noGrass`); the planter ivy mounds are flat mats; the two round shrubs in the beds are gone; a fourth Japanese maple, all maples a deeper red. Brick: the shared texture is itself a saturated orange (mean 147, 86, 69), so Knoy's tint now leans blue-green (0xd9f6ff, gain 2.35) to pull it to a darker brown-red with the grey mortar visible; far-LOD walls and caps follow (#7c625a, 0x7e6660). Shot `knoy-sbs-spring`.
- Knoy tower conifers: darker blue-green (0x13241c / 0x34544a), two of the east-face spruces about 12 % taller (they reach the 3rd ribbon band), and a staggered second row of five smaller firs between and behind them so the group reads as one dense overlapping cluster. Shot `knoy-sbs-tower`.
- Math undercroft: columns are a new warm grey-brown concrete (`col`, darker, low gain), not the canopy's near-white; the undercroft side and lobby walls use a toned-down warm stone (`stoneU`). Board-form texture not added (the photo is too dark to read the board marks). Shot `math-sbs-w05`.
- Hicks well: the foreground walk with the brick paver strip in the photo lies south of the module's extent (camera z 350, `noGrass` ends at z 344.3), in shared paving/terrain, so it is left as is.
- Knoy link to Nuclear Engineering: skipped; no photo or aerial pins its position.
- Colliders changed in R9: five fir trunk colliders appended after the court-wall runs (existing collider order and sizes unchanged).
- R9 final tweaks (after 4eb973c): Knoy brick tint back to a warm red-brown (0xffbd8d, gain 2.25; the blue-green tint read dusty mauve), daylight average about (111, 58, 50) against the #7a4334 target; Knoy firs lifted toward dark green (0x1b3226 / 0x46695a); Recitation limestone a hair more neutral (0xffe9dd, frieze 0xffeee6; reads about 127, 124, 114). Hicks window and lightwell glass more reflective (fresnel 2.6–2.8, envMapIntensity 2.0–2.1, metalness 0.3, less interior light).

## Perf pass (5 Dec): draw calls

No visual change intended, and none seen; tris and colliders are unchanged.

- `lib/alt-academic-core-pack.js` `packPlain(...kits[, skipRegExp])`, called right before `Kit.group()` in all 15 named modules and inside the coverage kit. Every bucket whose material is a plain untextured `MeshStandardMaterial` (no maps, not transparent, not emissive, no shader hook or extra defines, no glass/lamp/lit name) joins the other plain buckets that share its render state (side, envMapIntensity, polygon offset, depth flags). Each group becomes one mesh: colour goes into vertex colours, roughness and metalness into a per-vertex `acRM` attribute that a small `onBeforeCompile` hook reads in place of the uniforms. Every surface keeps its exact colour and finish. Buckets named by a module's no-shadow rule (for example Wetherill `lawn|mulch|paver|court|walk|carve`, Hicks `conc|mulch|gcover|…`) are passed as the skip pattern, so the castShadow rules that run after `group()` still apply.
- Bug found while verifying: three adds `defines = { STANDARD: '' }` to every `MeshStandardMaterial`, so the first version rejected every material and packed nothing. `plain()` now ignores that key.
- Coverage kit (`lib/alt-academic-core-cov.js`, all 12 `cov-*` modules): the "always" kit (roofs, parapets, cornices) is folded into both the near and the far kit (`packedGroups`), so a material used by walls and roof is one draw. The roof tris are stored twice but drawn once. The kit then runs `packPlain`. This replaces the first draft's three fixed vertex-colour finishes, which shifted roughness and metalness by up to 0.15.
- `cov-ag-forestry` is one `covMerged` cluster with `{ loaderLift: true }` (one LOD root instead of three; the loader still lifts it as before). Its 7 solids are unchanged.
- Colliders: none changed (solids counts and order are identical in every module).

Isolated module stats (`tools/alt-core-shots.mjs`, `window.__stats`; logs `docs/alt/academic-core-perf-before.log` / `-after.log`):

| Module | Near tris | Near draws | Far draws | Solids |
|---|---|---|---|---|
| `cov-haas` | 11,682 | 12 → 7 | 6 → 6 | 2 |
| `cov-tel` | 1,062 | 11 → 7 | 7 → 4 | 1 |
| `cov-crtn` | 11,202 | 16 → 7 | 17 → 9 | 8 |
| `cov-lyle` | 12,368 | 15 → 9 | 11 → 8 | 3 |
| `cov-chas` | 6,678 | 12 → 8 | 8 → 5 | 1 |
| `cov-lsr` | 3,138 | 17 → 8 | 13 → 8 | 17 |
| `cov-ag-forestry` | 13,518 | 37 → 10 | 25 → 12 | 7 |
| `cov-west-greek` | 39,887 | 33 → 21 | 28 → 22 | 49 |
| `cov-stadium-health` | 29,170 | 35 → 21 | 32 → 24 | 41 |
| `cov-far-sw` | 128,961 | 42 → 33 | 44 → 42 | 36 |
| `cov-far-west` | 10,914 | 27 → 17 | 18 → 13 | 11 |
| `cov-far-singles` | 36,257 | 32 → 20 | 26 → 21 | 17 |
| `hovde` | 49,284 | 25 → 19 | 9 → 8 | 36 |
| `university-hall` | 25,760 | 18 → 11 | 9 → 6 | 7 |
| `beering` | 40,352 | 30 → 14 | 9 → 7 | 24 |
| `heavilon-site` | 4,238 | 8 → 7 | 2 → 2 | 41 |
| `stanley-coulter` | 30,490 | 24 → 12 | 7 → 6 | 29 |
| `wetherill` | 57,158 | 33 → 22 | 7 → 4 | 12 |
| `brown` | 39,940 | 28 → 19 | 5 → 2 | 21 |
| `krannert` | 35,587 | 33 → 16 | 7 → 3 | 33 |
| `rawls` | 17,915 | 31 → 12 | 9 → 4 | 18 |
| `lilly` | 18,886 | 27 → 8 (lawn 12 → 4) | 6 → 3 | 19 |
| `knoy` | 25,823 | 26 → 12 | 5 → 5 | 43 |
| `elliott` | 46,717 | 31 → 19 | 9 → 6 | 56 |
| `hicks` | 20,062 | 45 → 27 | 6 → 5 | 35 |
| `math` | 9,517 | 30 → 17 | 4 → 4 | 34 |
| `recitation` | 41,968 | 26 → 17 | 8 → 3 | 20 |
| **total** | | **704 → 400** | **337 → 242** | |

In-world A/B (`tools/alt-world-shots.mjs`, `.scratch/p31.json`): the baseline (e5dfea44) and this commit were built and shot one after the other, with the same per-hotspot visible-mesh probe. Draws of the visible hotspot meshes (the 40 biggest visible hotspots per pose) went from 822 to 735 (warm), 816 to 713 (pA), 664 to 585 (pB), 773 to 686 (gA) and 805 to 725 (gB), about 11 to 13 % of all hotspot draws in view. Visible hotspot tris were identical; the only exception is `cov-ag-forestry`, 24 tris fewer from the two LOD-pump boxes that are gone. The renderer's whole-frame `calls` / `tris` are not usable for A/B here: two runs of the same baseline build gave pB 1002 calls / 2.17 M tris and then 1158 / 2.55 M, because non-hotspot layers stream in with timing. Headless fps is equally noisy (37 to 60 between identical runs). Close-ups of 15 named modules (`alt-core-shots`, base vs after, ImageMagick compare): the building pixels are identical, and the only differences are wind-animated tree leaves.

## House kit (small unnamed houses)

Assignment D from the coordinator. The coverage tooling only counts footprints of 500 m² or more, so the small houses around campus were still generic massing.

**Selection.** `.scratch/coverage-dump.mjs` dumps the runtime replaced set; `.scratch/houses.py` keeps OSM footprints with `building` = house / detached / residential / yes / semidetached_house (plus garage / shed outbuildings, and anything under 40 m²) under 500 m², inside the campus zone, not replaced by any module and not east of the Wabash (x > 1460 for z −1100..700). Result: 854 houses plus 64 outbuildings (house + detached + residential alone is 436; the rest are `yes`). The ids are in `hotspots/data/ac-houses.json`, split into three areas: north (z < −640) 310, east (x > 0, −640 ≤ z < 256: Chauncey, New Chauncey, the village) 521, sw (the rest, mostly south of campus and the village core) 87, cut to 74 after the overlap check below. Shipped: 905 buildings.

**Kit** (`hotspots/lib/alt-academic-core-houses.js`, `buildHouses`). Per footprint:
- body fitted to the OSM ring at its local terrain floor (terrainAware: floor at the shared `footprintBaseY`, foundation band down to the lowest ring sample);
- height from lidar, capped by area (under 70 m² → 7.6 m, under 120 → 9.2, else 10.6), because tree canopy inflates the lidar top over most houses; 1 or 2 storeys from the capped height;
- roof: gable per rectangle wing (`rectCover`) or hip for square footprints and about 30 % of the rest, with an under-cap where wings meet; a flat brick apartment variant with parapet for large tall footprints, very large low ones and `apartments` tags;
- one body material with per-vertex colour and a pattern id (siding, brick, shingle, garage grooves) drawn in the shader, twelve siding, five brick and a few painted colours, each jittered per house, white or dark trim, shutters on some;
- window strips and doors in a second material through world's `nightPaneGlass`, so windows light at night;
- porch with posts and roof, or a stoop, on the edge facing the nearest non-service road; garages get a door on the road side; chimney on some, its height following the roof surface;
- merged per material per 256 m block, so two draws per block.

No textures: everything is vertex colour plus procedural shader patterns.

| Area | Houses | Tris | Tris / house | Draws | Collider boxes |
|---|---|---|---|---|---|
| north (`ac-houses-north`) | 310 | 54,691 | 176 | 30 | 470 |
| east (`ac-houses-east`) | 521 | 93,045 | 179 | 28 | 873 |
| sw (`ac-houses-sw`) | 74 | 18,797 | 254 | 18 | 98 |
| **total** | **905** | **166,533** | 184 | 76 | 1,441 |

House counts include the outbuildings (sheds, garages) of each area. sw has more tris per house because more of its buildings are the larger flat brick variant.

**Overlap check** (`.scratch/hk-overlap.mjs`, runtime with every deferred module built): every one of the 918 house prisms (before the sw cut) was tested against every other module's solids, footprints and boxes taller than 1.5 m, including the dorms-north `dn-cover-*` and context `ctx-*` modules around Chauncey and the village. Nothing overlaps. The only hit in the first run was a 55 m² `yes` building beside Lilly touching the Lilly footprint corner. It and the other 12 isolated campus-west `yes` buildings of the sw list (x < −100: farm and utility sheds, not houses) were dropped and stay generic massing, so sw went from 87 to 74.

**Colliders.** One prism per building on the drawn ring, from just below the floor to the eave (parapet top for flat roofs). Porch decks and stoop steps get walkable `boxes` only when the front edge is within about 4° of a world axis, since `boxes` are axis aligned; on skewed houses the porch is not walkable but still drawn and has no invisible wall. noGrass under porch slabs.

**Checks.** Aerial against the Esri ortho of the same frame: roof orientation, gable direction and placement match street by street. Street shots read as Midwest houses (siding, porches, shutters, chimneys); at night the window strips light.

![north aerial vs ortho](shots/academic-core/houses-north-air-vs-ortho.jpg)
![north oblique](shots/academic-core/houses-n-obl.jpg)
![Leslie Ave](shots/academic-core/houses-n-leslie.jpg)
![Ravinia Rd](shots/academic-core/houses-n-ravinia.jpg)
![Leslie Ave at night](shots/academic-core/houses-n-leslie-night.jpg)

East (Chauncey, New Chauncey, the village) and south:

![east aerial vs ortho](shots/academic-core/houses-east-air-vs-ortho.jpg)
![east oblique](shots/academic-core/houses-e-obl.jpg)
![east street](shots/academic-core/houses-e-st2.jpg)
![east lawn](shots/academic-core/houses-e-lawn.jpg)
![DeHart St](shots/academic-core/houses-e-dehart.jpg)
![east lawn at night](shots/academic-core/houses-e-lawn-night.jpg)
![east oblique at night](shots/academic-core/houses-e-obl-night.jpg)
![south aerial vs ortho (village core, mostly other massing)](shots/academic-core/houses-south-air-vs-ortho.jpg)
![south street](shots/academic-core/houses-s-south.jpg)
![Andrew Pl](shots/academic-core/houses-s-andrew.jpg)
![Chauncey street](shots/academic-core/houses-v-chauncey-st.jpg)
![Chauncey oblique](shots/academic-core/houses-v-chauncey-obl.jpg)
![village street](shots/academic-core/houses-v-village-st.jpg)
![village street 2](shots/academic-core/houses-v-village-st2.jpg)

## Open items

- House kit: small `yes` buildings in the village core (sw) may be shops and get a house treatment; window glass can look maroon in low sun (env reflection, same glass settings as the g5 kit); no far LOD (the whole module hides past 650 m); porch boxes only on axis-aligned fronts.
- Hicks: the sunken-garden curtain wall and skylights have no reference photos (the lightwell photos show only the street parapet, rail, shrubs and trees); window-wall reflections.
- Hicks H8: no Stewart/PMU tunnel (by design); the garden night pose is blocked by a tree, so no garden-night shot; ground holes are capped at 8 in total across all hidden sinks (shared with PMU's Atlas level); colliders changed in hicks.
- Math: west wing facades (ortho only); the lifted soffit still leans slightly olive in deep shade.
- Knoy: NE link to Nuclear Engineering (alley-nuclear-eng shows a side door with a brick-cheeked stair; its place on the footprint is uncertain); the court wall's exact line is from the photo, not surveyed.
- Colliders changed in R8: six Knoy court-wall runs appended; R9: five Knoy fir trunks appended. Run the bake check after merge.
- Stanley Coulter: memorial-mall summer canopies hide the front in the winter photo pose (memorial-mall is another team's).
- Teal cutout spruces outside academic-core modules (shared `env/trees.js` spruce): routed to the coordinator.
- Elliott interior: the balcony stair placement is invented, and it fills the west side aisle between rows 9 and 19. The orchestra rake is shallow. Colliders changed in elliott: balcony tiers, stair, guard and landing (6 Dec).
- Colliders changed in this pass: run the collision bake check after merge (never baked here).

## Handoff

State at the end of the resume pass (branch `ojas/academic-core`, merged into `ojas/map-refine` by the coordinator each round).

**Hotspots owned** (all in `packages/saltline/src/campus/hotspots/`): `hovde`, `university-hall`, `beering`, `heavilon-site`, `stanley-coulter`, `wetherill`, `brown`, `krannert`, `rawls`, `lilly`, `elliott`, `knoy`, `hicks`, `math`, `recitation`. Shared libraries: `lib/alt-academic-core-classical.js` (columns, lathe, dentils, pediment, railings), `lib/alt-academic-core-tile.js` (clay tile roofs), `lib/alt-academic-core-conifer.js` (dense spruces + trunk colliders, `walkTreeSolids`). Textures under `public/campus/hifi/academic-core/`, `hifi/beering/`, `hifi/math/`.

**Budgets**: near / far tris and draws per hotspot are in the Status table (Knoy, Hicks, Math, Recitation re-measured in R9 with `tools/alt-core-shots.mjs` → `window.__stats`). Largest near: Wetherill 57k, Hovde 49k, Recitation 42k. Knoy's far LOD carries its 11 firs (about 12.7k tris), as they are kept at all distances.

**Colliders**: all lists append-only. Since the last bake: Knoy six court-wall runs (R8) and five second-row fir trunks (R9) appended at the end of `knoy` solids. The collision bake was never run here; `collision-bake --check` reports stale (box count +11, nav diff around (264, −60); the terrain diff at x −54..−4, z 122..126 is not academic-core's).

**Tooling**: `tools/alt-world-shots.mjs` (in-world poses, `POSES=… OUT=…`), `tools/alt-core-shots.mjs` (isolated hotspot page + stats), `tools/alt-core-sbs.py` (photo | shot side by sides ≤300 KB). Run every build / Chrome job through `tools/hifi/ft-lock.sh`. Do not use `tools/alt-core-knoy-sbs.sh` (writes outside the worktree).

**Known gaps**

- Shared brick texture (`hifi/academic-core/brick`) is itself a saturated orange (mean 147, 86, 69); each module corrects it by tint and `liftMaterial` gain, so brick hue is tuned per module and per lighting. A neutral-mortar brick texture would remove the per-module fiddling.
- `liftMaterial` gain amplifies the blue sky in indirect light (olive limestone, mauve brick); warm materials need a lower gain plus a neutral `through` fill.
- Knoy: NE link to Nuclear Engineering not built (position unpinned); court wall line from the photo, not surveyed; the small court trees are the shared walk-tree pear (round crowns), the photo shows sparser redbuds.
- Hicks: no photos of the sunken-garden curtain wall or skylights; the State St foreground walk / brick paver strip is outside the module.
- Math: west wing facades from the ortho only; no board-form texture on the undercroft columns.
- Recitation: the ground floor is enterable through the east porches (7 Dec); the west porch door stays closed and keeps the R2 proportions; upper floors are parallax glass.
- Stanley Coulter: memorial-mall summer canopies (another team's) hide the front in the winter photo pose.
- Teal cutout spruces from shared `env/trees.js`: routed to the coordinator (context team).
- Assets: see the Assets section; anything marked `needs-clearance` there still needs the owner's follow-up.

## Coverage

The academic-core list in `docs/alt/coverage.md`: footprints that were still generic OSM massing. One shared data-driven kit, `lib/alt-academic-core-cov.js` (parts = footprint ring + height; textured walls with punched window rows, doors, canopies, curtain walls, bands; flat / hip / mansard / gable roofs; a far LOD with a one-bay window texture; `porch()` for the Greek houses), and one small module per building (`cov-*.js`). One photo pair and one round each. Side by sides in `docs/alt/shots/academic-core/cov-*.jpg`, photo sources in `reference/alt/cov-*/sources.txt` and `docs/assets.md`.

| Building | Module | OSM | Near tris / draws | Far tris / draws | Solids | Basis |
|---|---|---|---|---|---|---|
| Felix Haas Hall | `cov-haas` | way/117147168 | 11,682 / 12 | 98 / 6 | 2 | Flickr photos (SE end, long side), ortho |
| Telecommunications | `cov-tel` | way/159752232 | 1,062 / 11 | 166 / 7 | 1 | BoilerMap photo from the east, ortho |
| Creighton Hall of Animal Sciences | `cov-crtn` | way/886346925 | 11,202 / 16 | 436 / 17 | 8 | BSA photo of the north entrance, ortho |
| Lyles-Porter Hall | `cov-lyle` | way/886348186 | 12,368 / 15 | 706 / 11 | 3 | ortho only (pair is aerial vs top view) |
| Chaney-Hale Hall of Science | `cov-chas` | way/866802210 | 6,678 / 12 | 92 / 8 | 1 | Ennead photos, ortho |
| Lilly greenhouses + older range building | `cov-lsr` | way/587549840, way/159752239 | 3,138 / 17 | 646 / 13 | 17 | ortho only |
| Forestry, EEL greenhouse range, FPRD | `cov-ag-forestry` | way/117396612, way/301958646, way/117396588 | 13,518 / 37 | 412 / 25 | 7 | ortho only |
| West Greek row (12 lots, frat kit) | `cov-west-greek` | 12 ways (see below) | 39,887 / 33 | 2,433 / 28 | 49 | ortho per lot, Pi Beta Phi photo for the kit look |
| Stadium Ave health cluster: Heine Pharmacy, Johnson Hall of Nursing, Student Health Center + six chapter-house-sized "school" lots | `cov-stadium-health` | way/117146482, 117146488, 117146486, 301840867, 301841249, 301841248, 301841254, 301841253, 301841251 | 29,170 / 35 | 2,186 / 32 | 41 | BoilerMap photos (Heine SE face, Nursing, PUSH), ortho; houses ortho only |
| Far-SW apartment complexes, WL Christian Church, care home, C2 row | `cov-far-sw` | 36 ways (see below) | 128,961 / 42 | 7,331 / 44 | 36 | ortho only (aerial pairs) |
| Far west: Klondike Library, Northview Church, apartments, sheds | `cov-far-west` | way/177654660, 588794337, 861209613, 861209614, 447875886–890, 874217223 | 10,914 / 27 | 1,904 / 18 | 11 | ortho only |
| Far-ring singletons: 11 houses, SE complex, plant, domed tank | `cov-far-singles` | 17 ways (see below) | 36,257 / 32 | 3,551 / 26 | 17 | ortho only |

Per building:

- **Haas** (1909 gym, limestone): hip tile roof on bracketed eaves, brick strips, arched ground-floor windows, east annex. Height from lidar. Gap: the annex roof is really a cross-gable round a flat centre.
- **TEL**: dark brick with a limestone band at 8.15 m, quarter-drum glazed NE corner (R 11.7 m), storefront and door on the drum. Gap: the roofline arc and the diamond brick pattern are approximate.
- **Creighton** (2021): 4-storey brick north bar, 2-storey limestone entrance frame with the glass lantern and recessed glass bays, cantilevered canopy, south lab wing, link, hip-roofed pavilion with skylight ridge. Gap: the photo is a dusk shot; the lantern does not project from the frame.
- **Lyles-Porter** (2012): brick wings round two courts under nine tile hip roofs (roof-only parts, no extra solids), low south porch block, glazed west bump. No ground photo could be found (the architect's site sits behind an anti-bot page, not bypassed).
- **Chaney-Hale** (2021): glazed ground floor + four brick floors (eave 18.8 m from the photo; the 13.1 m lidar predates completion), full-height glass at both arm ends, thin upturned metal roof over a wood soffit. Gap: windows simplified to pairs.
- **Lilly greenhouses**: brick headhouse (7.2 m, flat), glass spine corridor, 5 west + 6 east glass gable ranges (eave 3, ridge 6.2), the south ridge-and-furrow block, the older west brick range building, benches of plants inside. Glass is a canvas mullion texture. Gap: no ground photo; vents and fans not modelled.
- **Forestry / EEL / FPRD**: Forestry is two brick parts under tile hip roofs (eave 11 m, three window rows, arched south door); EEL is a tile-gabled head part, a flat east block and a three-bay glasshouse plus a single range; FPRD is a flat 12.3 m brick block. Gap: no ground photos; window rhythm guessed from the kit.
- **West Greek row** (`cov-west-greek`, ids `cov-greek-*`): Zeta Tau Alpha (way/301921255), FarmHouse (way/301923755, the 2016 rebuild, from the ortho), Chi Omega (way/301841245), Hillel (way/301838026, flat 5.4 m), LDS chapel (way/301838025, low 0.18 hip), Alpha Kappa Lambda (way/301841244 hip south part + flat north annex), unnamed lots way/301836574, 301840869, 301840871, 301838781, 301840870, 301836568. One kit: brick walls on the OSM ring, white sash windows by storey on limestone sills and heads, limestone base, a grey shingle cross-hip roof (the simplified ring is covered by overlapping wing rectangles, one hip each, eave solved from the lidar top at slope 0.62), and a white columned porch with a pediment on the south entry. Gaps: generic Georgian look for every lot (Tudor houses like Alpha Xi Delta are not on this list but the style is not in the kit); no dormers, chimneys or shutters.
- **Merged clusters** (`covMerged` in the lib): the Greek row and the health cluster build many buildings into shared kits, one mesh per material per cluster and one LOD root per cluster (Greek row near draws 127 to 33, far 67 to 28). These modules are `terrainAware`: each building is set on the median terrain height round its footprint bbox (the loader's rule for sprawling modules), the ground is flattened under bbox + 3.5 m, and its vertices and solids are shifted before the buffers close. Colliders are the same polys as before.
- **Stadium Ave health cluster** (`cov-stadium-health`, taken from world's generic massing). Heine Pharmacy: 21.1 m brick block, six full-height window slots grouped mid-face with blank ends (minimum face 16 m), a light panel in each slot under two concrete belts, concrete coping, the recessed glazed entrance with four piers in the middle of the SE face, dark roof with the penthouse; a 9.5 m south wing and an 8.5 m west annex with roof plant. Johnson Hall of Nursing: brick ground floor set 1.3 m in under a cantilevered exposed-aggregate storey (4.2 to 12 m) with one ribbon of windows high up and fins between them (the cantilever is a no-nav collider above 3.85 m). Student Health Center: four-storey brick bar, white sash windows in stone surrounds, stone belts, cornice and a red tile hip (eave 12.6, ridge ~15.9), the stair tower with the glass-block strip over the urgent-care door and the glazed vestibule onto the west lot, a 7 m flat annex with tall windows and a stepped entrance. Six frat-kit houses (501, 503, 519, 525, 607, 608 Stadium Ave / University St). Gaps: Heine's NE face is blank (the photo is the SE face); the houses have no dormers (the ortho shows many) and 608's flat white north wing is under the hip; no ground photos of the houses.
- **Far-ring kits** (`hipBlock()` in the lib): one data-driven block for the cheap coverage pass. A footprint ring plus floors (2.9 m), wall material (tan or grey siding, brick, metal), an optional base course, punched windows by storey, doors, and a hip, gable or flat roof. Hip roofs on jogged rings are a flat under-deck plus one hip per `rectCover` wing rectangle. The base part carries the solid. `covMerged` gained `opts.farDist` (a number or one per cluster), so spread-out low-tri clusters stay near: far-singles' houses (spread over ~5 km) use 6000 m and the SE group 1000 m; far-west uses 900 m for the library/apartments/sheds and 600 m for Northview.
- **Far-SW** (`cov-far-sw`, ids `cov-far-sw-*`), x −2706..−1832, z −2480..−1929, three clusters. West + south: way/449580364, 449580365, 449580713–716 (three storeys: tan siding over a brick base storey, grey shingle hips), clubhouse 449580712, 449582009 and 871051718–722 (two storeys, grey siding), 1089399577/578 (white flat roofs). East: the garden-apartment blocks way/449547869, 449547870, 449547871, 449547872, 449548085, 449548086, 449548088, 449548089, 449548092, the clubhouses 449548097 and 1347896061, the houses 449547506/507, WL Christian Church 449581201 (brick, brown shingle), the care home 449547866 (sprawling wings, rectCover up to 16 rectangles). C2 row (x −764..−525, z −2445..−2329): way/862880931, 862894986, 862894993, 862894994, 862894995, 862894998.
- **Far west** (`cov-far-west`), x −4242..−3430, z −2350..−1968. Klondike Library (brick cross-hip), apartments 861209613/614, sheds 447875886–890 (pale metal walls, low metal hips), 874217223 (brown metal roof). Northview Church: a 7.2 m stucco block with a flat white roof, a curtain wall on the north entrance facing the lot, and the taller auditorium to 11.5 m on the west (its own solid).
- **Singletons** (`cov-far-singles`), scattered (x −4368..990, z −2464..3469). Houses: way/874197932, 874194599, 1422117934, 1435008245, 993057300, 868251606, 956340169, 869293532, 888258020, 1089876378, 278460781 (mostly two-storey siding or brick under grey or brown shingle cross-hips; 868251606 and 278460781 are single-storey brick). SE: 1208620031 (green gable), 1208620032 (grey low hip), 1204493788 (12 m flat metal plant and warehouse strip), 1208600828 and 1211923762 (two-storey brick under brown shingle), and the domed tank 1204493781 (concrete wall to 12 m, dome to 21.1 m, 16-gon solid).
- Gaps (far ring): walls, window rhythm and storey counts are guessed from the ortho only; roofs read a little cooler and bluer than the ortho's brown-grey shingle; no dormers, chimneys, balconies or garages (skipped on purpose); 956340169, 869293532 and 888258020 are bare lots in the ortho (newer houses, kit default); 449547866's white flat centre sits under the hip; the plant and the tank are simplified.

## Assets

| Asset | Source | Author | Licence |
|---|---|---|---|
| `academic-core/brick-*` | https://polyhaven.com/a/red_brick | Rob Tuytel (Poly Haven) | CC0 |
| `academic-core/tile-*` | https://polyhaven.com/a/clay_roof_tiles_02 | Poly Haven | CC0 |
| `academic-core/lime-*`, `limep-col` | https://polyhaven.com/a/beige_wall_001 | Poly Haven | CC0 |
| `academic-core/univ-slate-*`, `univ-slatep-col` | https://polyhaven.com/a/roof_slates_03 (flower pattern painted in code) | Poly Haven | CC0 |
| `academic-core/univ-rock-*` | https://polyhaven.com/a/rough_block_wall | Poly Haven | CC0 |
| `engineering-fountain/pavers*` (reused) | see the engineering-fountain team report | as that report | as that report / needs-clearance if unknown |
| `walk/grass-albedo.jpg` (reused for hedges) | existing repo asset | see `docs/assets.md` | as recorded there |
| canvas begonia, lattice, far facades | generated in code | FolkTown | n/a |
| canvas Spanish tile (`spanishTileTexture`, Hovde roofs) | generated in code | FolkTown | n/a |
| Esri World Imagery ortho tiles (roof-plan reference only, not shipped; `data/raw/alt-academic-core/hovde/ortho20.jpg`) | https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer | Esri, Maxar, Earthstar Geographics | needs-clearance (reference use only) |
| Beering assets | see `docs/alt/academic-core/beering.md` | | |
| Krannert assets (recoloured textures, reference photos) | see `docs/alt/academic-core/krannert.md` | | |
| Rawls textures `hifi/rawls/` (brick, stone) | https://polyhaven.com/a/red_brick, https://polyhaven.com/a/beige_wall_001 (toned in a script), see `docs/alt/academic-core/rawls.md` | Poly Haven | CC0 |
| Rawls reference photos (not shipped) | `reference/alt/rawls/sources.txt` | various | needs-clearance unless listed |
| Lilly textures `hifi/lilly/` and reference photos | see `docs/alt/academic-core/lilly.md` (Poly Haven red_brick / beige_wall_001 retoned, CC0; photos needs-clearance) | | |
| Knoy: shared `academic-core/brick` tinted, parallax glass, canvas flag, far walls | as above / generated in code | Poly Haven / FolkTown | CC0 / n/a |
| Knoy reference photos (not shipped) `reference/alt/knoy/` | Flickr, listed in `reference/alt/knoy/sources.txt` | boilermakerWes (CC BY-NC-ND 2.0, 3 photos), artistmac (CC BY-SA 2.0, 2 photos), BoilerMap, sarbruis, shlake, Purdue Polytechnic | CC BY-NC-ND / CC BY-SA; the rest needs-clearance |
| Knoy Esri ortho `reference/alt/knoy/aerial-esri.jpg` (reference only) | https://services.arcgisonline.com/arcgis/rest/services/World_Imagery/MapServer | Esri, Maxar et al. | needs-clearance (reference use only) |
| Elliott interior terrazzo `hifi/elliott/terrazzo.jpg` | https://polyhaven.com/a/terrazzo_tiles | Poly Haven | CC0 |
| Elliott stage deck `hifi/elliott/stage-planks.jpg` | https://polyhaven.com/a/dark_wooden_planks | Poly Haven | CC0 |
| Elliott curtain velour `hifi/elliott/velour.jpg` (red-toned) | https://polyhaven.com/a/velour_velvet | Poly Haven | CC0 |
| Elliott interior fluting, seat fabric, Deco inlay, EXIT signs (canvas) | generated in code | FolkTown | n/a |
| Elliott reference photos (not shipped) `reference/alt/elliott/` | `reference/alt/elliott/sources.txt` | various | needs-clearance unless listed |
| University Hall interior marble `hifi/univ/marble.jpg` | https://ambientcg.com/view?id=Marble012 | ambientCG (Lennart Demes) | CC0 |
| University Hall interior oak `hifi/univ/oak.jpg` | https://polyhaven.com/a/oak_veneer_01 | Poly Haven | CC0 |
| University Hall interior carpet, iron filigree alpha, screen, EXIT signs (canvas) | generated in code | FolkTown | n/a |
| Hovde interior seal, laylight, portraits, flags, directory, plaque, door signs, contact ramp (canvas); marble/oak/terrazzo reused (`hifi/univ/*`, `hifi/elliott/terrazzo.jpg`) | generated in code / as above | FolkTown / as above | n/a / as above |
| University Hall interior reference photos/renderings (not shipped) `reference/alt/univ/interior/` | https://stories.purdue.edu/restoring-purdues-university-hall-as-a-campus-crown-jewel/, https://www.cla.purdue.edu/news/college/2025/university-hall-renovation-and-preservation.html (listed in `sources.txt`) | Purdue University Marketing and Communications / College of Liberal Arts; renderings Workshop Architects / MSKTD; archival Purdue Archives | needs-clearance |
| Hicks / Math / Recitation reference photos (not shipped) | `reference/alt/hicks/sources.txt`, `reference/alt/math/sources.txt`, `reference/alt/recitation/sources.txt` | various | needs-clearance unless listed there |
| Hicks reading-room floor `hifi/hicks/oak-floor.jpg` | https://polyhaven.com/a/laminate_floor_02 | Poly Haven | CC0 |
| Hicks booth-chair pattern, carpet (canvas) | generated in code | FolkTown | n/a |
| Hicks / Math / Recitation textures (`hifi/hicks/*`, `hifi/math/*`, `hifi/recitation/*`) | see `docs/assets.md` (Poly Haven / ambientCG) | Poly Haven, ambientCG | CC0 |
| Conifers (geometry and canvas needle texture), trunk colliders, noGrass polygons | generated in code | FolkTown | n/a |
| Recitation door decal (canvas) | generated in code | FolkTown | n/a |
| Wetherill assets | see `docs/alt/academic-core/wetherill.md` | | |
| Brown assets (reference photos BoilerMap, needs-clearance; textures generated by `data/raw/alt-academic-core/brwn_tex.py`) | see `docs/alt/academic-core/brown.md` | | |
| Heavilon site assets | see `docs/alt/academic-core/heavilon-site.md` | | |
| Stanley Coulter textures `hifi/stanley-coulter/stone-*`, `tile-*` (H1) | see H1 notes in `stanley-coulter.js` header; brick now the shared `academic-core/brick` | | as recorded by H1 / needs-clearance if unknown |
| Stanley Coulter reference photos w01–w16 (not shipped; w16 portal: https://cla.purdue.edu/academic/english/images/stanleycoulterhall.jpg) | `reference/alt/stanley-coulter/sources.txt` | various | needs-clearance |
| Reference photos (not shipped) | `reference/alt/*/sources.txt` | various (listed above) | CC BY / CC BY-SA / PD; others needs-clearance |
| Coverage reference photos (not shipped) | `reference/alt/cov-*/sources.txt`, also in `docs/assets.md` | Flickr users, BSA LifeStructures, Ennead | needs-clearance unless listed there |
| House kit (`alt-academic-core-houses.js`): geometry, colours, shader patterns | generated in code; footprints from OSM, heights from the lidar DSM already in the repo; Esri World Imagery ortho used as reference only (not shipped) | FolkTown / OSM contributors / Esri, Maxar | n/a / ODbL / needs-clearance (reference use only) |
| Coverage textures | reuse of the textures above (`hifi/academic-core/*`, `hifi/wetherill/brick`, `hifi/hicks/brick`, `hifi/beering/brick`, `hifi/brown/*`); greenhouse glazing is a canvas texture generated in code | as above / FolkTown | as above / n/a |
