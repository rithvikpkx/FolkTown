# Elliott Hall of Music (ELLT, OSM way/74151922)

Module: `packages/saltline/src/campus/hotspots/elliott.js` (id `elliott`, replaces `way/74151922`, FAR 250). Helper H5. The old module had a flat block with brick piers every 3.2 m and three rows of windows, under a pinkish hipped canvas roof. This pass rewrites all the building code on the Kit (`lib/g3-southwest-kit.js`) with a `lodRoot` near/far split, the way `hovde.js` does. The site code is kept: the paths that skip Hovde's site polygon and the fountain (34 m), the 130 m radius, the lot markings and the trees.

## What was built

- **Plan frame:** kept as before. Origin (-72.7, -109.4), U = (-0.7727, 0.6347) and V = (0.6347, 0.7727), so local x = OSM v (0 at the NW face, 58.6 at the SE face) and local z = OSM u (0 at the NE end, 56.4 at the SW end). The Group has rotation.y = -0.8831, the same as Hovde.
- **Main hall (58.6 × 56.4):**
  - Limestone base from 0 to 3.95 m. Above it, plain dark red-brown brick to 17.0 m. The shared academic-core `red_brick` is tinted 0xa88a80 (one step lighter than round 2, to get the browner red in the photos). Shallow recessed vertical joints divide the long faces into bays.
  - Some bays have columns of three small square windows in stone frames, with dotted vent panels on either side.
  - Dentil cornice at 14.0–15.2 with small palmette acroteria on it. Above that, a brick frieze with square carved medallions (15.5–16.3, about 8.7 m apart, from se-statue-bay-elevation), then a metal coping and gutter to 17.6.
  - Roof: hipped barrel-tile band (the lead's `tileBandRect` with `spanishTileTexture`, LiDAR pitch 33.7°) round a flat grey membrane deck at 22.5.
  - The old piers and window rows are gone.
- **SE statue bay:** centred on the long SE face (the old placement was off-centre).
  - Projecting limestone podium to 5.35. Six flat pilasters, about 0.95 m wide on a 3.0 m period, run 5.35–11.8 with roundel capitals.
  - Entablature with swag panels between the pilasters and palmettes over each one.
  - Three niches (about 0.9 × 4 m) with draped standing figures, which are limestone lathe figures, and small carved panels above.
  - Three podium doors with lanterns between them.
  - A raised terrace (2.3 m) with a carved retaining wall, and a stair with metal rails at its NE end.
  - A modern flat cantilevered canopy over the door on the low NE annex.
- **NW bay:** the same order, with doors at grade. There are no NW photos, so it is kept modest.
- **SW lobby drum (main entrance, 3rd St loop):**
  - **Lower ring** at the OSM radius (R 21, centre local (29.1, 66.4), world about (-105.5, -44.8)):
    - Limestone base storey 0–3.55 with paired windows in grouped chords.
    - Brick band 3.75–6.1 with paired windows, four AC units and no windows beside the doorway.
    - Stone coping to 6.45 and a pale membrane roof.
  - **Upper drum**, set back to R 14:
    - Brick 6.4–12.9.
    - 15 limestone lesenes on a 12° period, one of them on the door axis as in the aerial, with carved square capitals and medallions.
    - A stone band at capital height and paired vent slits between the strips.
    - Dentil cornice to 13.75.
    - Low terracotta tile half-dome (r 14.5, rising 13.75 → 17.35) with a bronze finial.
  - **"PURDUE BANDS" Art Deco frontispiece** (entrance-deco-door, bands-sign):
    - About 3.4 m wide and 5.6 m tall.
    - Grooved stepped piers, a music-staff relief panel with rolled ribs, and "PURDUE BANDS" letters at 3.0 m.
    - Glass double doors (1.8 × 2.3) in dark bronze.
    - Lanterns on the pier faces.
    - Four steps with metal rails, cheek blocks, and bronze busts on plinths either side.
- **Auditorium box** behind the drum:
  - Flat-topped brick, local x 13–45 (32 m wide), from the drum back to u 40, top 27.8.
  - Stone coping, a stone cornice band 2.25–2.8 m below the top, and stone bands at 13.45–13.85 and 17.1–17.5.
  - Groups of three vertical vent slits at four positions, projecting corner piers, and a small dark penthouse with a glazed band on top.
  - The hall's red hip band shows lower on both sides.
- **NE:** the low annex (OSM outline, 4.5 m) and the connector block that takes Hovde's bridge (to 12.85).
- **Far LOD:** canvas atlas walls with bands, slits, medallion dots, pilaster and lesene strips, the frontispiece and window grids. Flat tile bands on the same hip geometry, a 4-ring tile dome for the drum, and the box. The far tile was darkened (0xa24527) to match the near clay tile, so it no longer reads salmon from 400 m.

## Measurements

| item | value | source |
|---|---|---|
| hall eave / coping | 17.5 / 17.6 | LiDAR, se-statue-bay-elevation scale (57.8 px/m) |
| hall base storey | 3.95 | se-side-long, elevation |
| dentil cornice / palmettes / medallions | 14.0–15.2 / 15.2–15.6 / 15.5–16.3 | elevation (13.6–14.7 / 14.7–15.1 / 15.0–15.7, scaled up slightly to the LiDAR eave) |
| hip deck | 22.5 (LiDAR 22.8) | LiDAR planes, aerial red skirt round a grey deck |
| statue bay pilasters | 6 × 0.95 m, 3.0 m period, 5.35–11.8 | elevation |
| niches | about 0.9 × 4.0, 5.35–9.4 | elevation |
| drum lower ring | R 21, base 3.55, band 3.75–6.1, coping 6.45 | OSM, drum-sw-front, entrance-deco-door (door 1.8 × 2.3 for scale) |
| drum upper | R 14 (photo ratio ≈ 0.62–0.67; aerial tile ring ≈ 14.5 / 9.5), cornice 13.75, dome 16.1 | distant-sw-3rd-st-loop scaled by the hall eave (cornice ≈ 13.6, dome top 16–17), aerial |
| box | 32 m wide (x 13–45), top 27.8 | distant photo (27–28 m, 30–32 m wide); the aerial suggests slightly wider |
| frontispiece | ≈ 3.4 × 5.6, door 1.8 × 2.3, 4 steps | entrance-deco-door |

## Stats

| | tris | draws |
|---|---|---|
| near (< 250 m) | 46,717 | 31 |
| far (`lodRoot`, ≥ 250 m) | 1,947 | 9 |

These counts include the always-on group (paths, lot markings and trees). 45 trees, 11 solids (round 5; before it, 36,204 / 31 near and 1,802 / 9 far with 34 trees). No new texture files: the shared `hifi/academic-core/brick|lime|limep-col`, the walk concrete and asphalt, and runtime canvases (tile, relief, medallion, swag, panel, palmette, vent, lettering and the far atlas). Fast-travel `view`: W(29.1, 105.0) = world (-135.4, -20.3), yaw -0.883. That is on the 3rd St loop walk, 17.6 m in front of the drum door, facing it.

## Photo comparison rounds

Harness poses `el-*` are in `tools/hifi-poses/alt-academic-core-h5.json` (`h=elliott,hovde,engineering-fountain`, summer). In-game poses are in `tools/alt-core-world-poses-h5.json`.

1. **First Kit build, compared with drum-sw-front, drum-sw-front-2, distant-sw-3rd-st-loop, se-statue-bay-elevation, entrance-deco-door and the aerial.**
   - Upper drum too small (R 12.5).
   - Box too wide (36 m) and too low (26 m).
   - Lesenes on a 15° period with none on the door axis.
   - Dome ring too low.
   - Frontispiece too generic: plain piers and a transom.
   - Statue pilasters too far apart.
2. **Fixes from round 1:**
   - Upper drum R 14; 15 lesenes on 12° with one on the axis.
   - Paired slits; dome ring to 16.1.
   - Box 32 m wide and 27.8 m tall, with re-measured bands and slit groups.
   - Lower-ring windows paired per chord.
   - Frontispiece rebuilt per entrance-deco-door: grooved stepped piers, relief with ribs, lettering, lanterns on the piers, no transom.
   - Pilasters on a 3.0 m period.
   - The bay matched se-statue-bay-elevation closely after this round.
3. **Small corrections:**
   - Removed the band windows beside the doorway (the photo shows plain brick there).
   - Far tile darkened toward the near clay tile.
   - Brick lightened a step toward the browner photo red.
   - Lower-ring roof made a pale membrane, as in the aerial.
4. **In-game shots** (`tools/alt-core-world.mjs`, real terrain, streets, lamp posts and neighbours):
   - Moved the door pose off a street lamp.
   - The SE walk is lined with trees, so the bay pose stands close at the terrace foot (about 14 m), looking up.
   - Moved the 400 m view to the SW over the parking lots, where nothing blocks it.
   - The SE recessed bay joints rendered as bright orange slivers in low sun. Their reveals are now dark, so they read as the shallow shadow seams in the photos.
   - Hovde-front check: Elliott sits exactly behind Hovde. In Hovde's frame the hall covers x -29..29.5 and z 29..85.5, and Hovde is ±35.5 wide. So from Hovde's front walk at eye height nothing of Elliott shows: the 27.8 m box sits about 70–85 m behind Hovde's facade and stays below Hovde's roofline (`el-hovde`). From 40 m up on the same axis, the hall's hip band and the box read clearly behind Hovde (`el-hovde40`).
   - The last run (all 11 poses) printed `logs []` and `errors: []`.
5. **Coordinator critique, round 5:**
   - **Dome:** the flat-topped tile ring became a low terracotta tile half-dome (quarter-ellipse from r 14.5 at 13.75 up to 17.35), carried back to the stage-house wall, with a bronze finial. The far LOD uses the same dome with 4 rings.
   - **Stone:** the limestone base, door surround and statues were cooled from cream to a grey-buff (lime 0xe3e0d6, limeP 0xe8e5dc, and the atlas stone #c6c3b8).
   - **Relief:** now real geometry. Seven bullnose ribs with staggered feet, and six stepped panels of raised five-line staves with note heads, stems and flags, set over a darker recessed-panel backing.
   - **Lettering:** "PURDUE BANDS" is 3D stroke lettering (0.26 m tall, dark bronze). It sits clear of the lintel and reads in game.
   - **Trees:** the module plants the OSM trees within 45 m, all in summer leaf, with crowns lifted (oak trunk 5.4 m). None stand in a 40° wedge in front of the door.
   - **Context trees:** the yellow and orange trees came from the context-tree layer. It planted a second copy of each OSM tree with random late-season accents. A 1 m `clear` square on each of the module's tree nodes removes these copies. One orange context tree beside Hovde is outside the 45 m set and is still there.

Final shots (`docs/alt/shots/academic-core/`, all in-game):

- `elliott-drum.jpg`: drum-sw-front and drum-sw-front-2.
- `elliott-door.jpg`: entrance-deco-door.
- `elliott-distant.jpg`: distant-sw-3rd-st-loop.
- `elliott-se.jpg`: se-side-long and se-statue-bay-elevation.
- `elliott-hovde.jpg`: Hovde front at eye height and at 40 m.
- `elliott-aerial-far.jpg`: Esri aerial vs a north-up top view, plus the 400 m far-LOD view from the SW.

## Interior (7 Dec, rebuilt from the floor plans)

The interior was rebuilt from the campus floor plans (floors B, G, 1, 2) and six interior photographs (gaylordd, CC BY 2.0,
`reference/hifi-v2/interiors/elliott/`). The full spec, with photo / plan / inferred tags, deviations and colliders, is
`reference/hifi-v2/interiors/elliott/layout-spec.md`. It replaces the 5–6 Dec interior described below.

- **Way in:** the NE annex front, under the Hovde bridge connector: an open porch, then the glass vestibule GH03.
  The Deco door in the drum is now closed, and the drum and rotunda are sealed.
- **Ground lobby GH01:** rose marble, cream terrazzo with mauve bands and dark insets, and acoustic tile with two light
  lines (photo).
- **Stair halls:** two imperial stair halls in a two-storey annex block (x 14.9..43.5, plan-inferred). From each, a side
  flight climbs to a half landing and a central flight continues to the first-floor lobby 1H01 and the bridge bay.
- **House:** six passages lead to the rear cross aisle (3.4). A fan of curved red rows rakes down to 1.0, with radial
  aisles at ±6° and ±18° and side aisles. There is a mix position, and the balcony is a set piece (not walkable). The
  side walls are dark teal with cream fins; the ceiling is dark, with beams and blue lenses.
- **Front:** a curved forestage (2.1) with stairs at both ends, a black proscenium, and the stage with a band set-up and
  stage-light beams.

Shell changes in elliott.js:
- The two-storey annex block, with the porch cut into its front.
- The NE wall is opened behind the stair halls, and the SW wall is opened to the stage house.
- Explicit solids (sealed drum, connector, fly tower), plus haze boxes for the house and the stage.

The colliders change, so this **needs the lander's re-bake**. Also, **the 77 elliott `add` boxes in
`collision-fixes.json` come from the old interior and must be regenerated by the re-audit**: with them, the capsule is
caught in the +6° aisle at local (32.4, 40.0). With `colfix=0`, the scratch capsule walk passes all 40 legs (porch → GH01 →
W stairs → 1H01 → bridge bay → passage 4 → radial aisle → forestage stair → stage → NW side aisle → passage 1 → E stairs →
out), and the 6 wall pushes hold.

Gates: STRICT interior-budget ok (29 draws, 0 shadow, 47,295 tris, 8 lights, 6/7 own tex, build in ~3 ms slices, worst
3.5 ms); inside ~90 fps; approach 0 frames over 50 ms.

Shots: `elliott-int-{porch,vestibule,gh01-w,stair-w,1h01,house-rear,house-side,house-mid,house-front,stage,air-ne}.jpg`.
Photo side by sides: `elliott-int-sbs-{gh01,stair,house,stage}.jpg`.

Bake-6 review nits (render only, no collider change):
- The terrazzo floors use the shared marble map tinted cream with low roughness, so they read as polished cream terrazzo
  as in the photo. Before, they used a grainy mid-grey terrazzo map.
- Above the bronze line the stair halls are cream ashlar to the ceiling (photo), not plaster. The ashlar and plaster get
  a weak environment term plus a small warm emissive lift. Before, the campus environment map tinted them green-grey.
- The wall under each upper landing is marble up to the soffit. Before, the kit's dark back face of the central flight
  showed as a flat grey panel above the marble.

Bake-7 review nit (render only): the terrazzo repeats at 0.7 m instead of the coarser repeat, with a lighter cream tint
(0xf0e6d2), roughness 0.22 and a weak cream emissive lift, so the marble veins read as fine terrazzo grain rather than
large veins.

![Elliott GH01 sbs](../shots/academic-core/elliott-int-sbs-gh01.jpg)
![Elliott house sbs](../shots/academic-core/elliott-int-sbs-house.jpg)

## Interior (5 Dec, interiors phase; superseded by the 7 Dec rebuild)

The hall is enterable through the PURDUE BANDS door. The interior is a lazy interior (`hotspots/lib/alt-academic-core-elliott-interior.js`, `elliottPlan`): a dry pass in `elliott.js` gives the colliders, 8 lights and nav at load, and the meshes are built on first approach (`interior.build`, meshOnly kit, castShadow false).

Spaces, front to back (local frame, floors relative to the module base):
- **Entrance:** the steps and landing (0.76) now have their own colliders. The bronze door is open, 1.9 x 2.14 m clear through the frontispiece.
- **Foyer ring (0.76):** terrazzo (Poly Haven terrazzo_tiles) with brass inlay rings and a star under the rotunda. Plaster walls over a walnut wainscot with a brass cap, a cove strip under the 5.9 m ceiling, round downlights, twelve plaster columns with gilt capitals on R 13.6, and box office counters at the two ends of the crossover.
- **Rotunda:** drum lining with fluted pilasters, gilt cornice, a shallow ribbed half-dome to 14.9 m with a lit oculus and an Art Deco lantern.
- **Partition (z 56.15):** three 2.4 x 2.6 m doors from the crossover into the back of the house, EXIT signs over them.
- **House:** carpeted rear promenade (0.76) over a gently raked orchestra (28 rows, 2.4 cm risers, four aisles, seatRows lite). Dark walls with cream fluted pilasters on a walnut wainscot, side exit doors with red EXIT signs, a dark ceiling with transverse beams and round downlights.
- **Balcony (6.2):** deep, over the back third, with its own raked rows. Reached by a stair up the west side aisle (since 6 Dec, see below).
- **Stage (1.2):** oak deck (Poly Haven dark_wooden_planks), a 30 x 12.3 m proscenium with a gilt frame, red velour legs and valance (Poly Haven velour_velvet), a band set-up (chairs and stands on four arcs, podium), black stage house. Stairs from the orchestra at both ends of the apron.

Shell: the old prism over the whole ring is replaced by explicit solids (hall walls, ring chords cut at the door, piers and lintel, roofs and box from their soffits with proxyFrom 0, so the far proxy stays closed). The SW face, the ring roof and the box side walls have holes where the interior shows through.

Reference: `reference/alt/elliott/interior/elliott-concert-interior.jpg` (from the balcony: cream pilasters alternating with dark panels, EXIT signs at their base, a dark beamed ceiling with round downlights, a curved balcony fascia). `int-elliott-ref` is the side by side.

Checks:
- Walk-in (`.scratch/el-walkin.mjs`, real game physics, capsule r 0.32 h 1.8): steps, door, foyer, rotunda, centre door, promenade, down the x 19.9 aisle (monotonic), stage stair to the apron (1.20), onto the stage, back out of the door, and a jump in the foyer. All pass.
- Perf (`interior-perf.mjs`): 24 meshes, 48.0k tris, 8 lights. At 400 and 200 m, shipped and no-interior are identical. Inside the house: 809 calls, 2.34M tris, 96.5 fps. Approach: worst frame 17.2 ms, 0 over 50 ms, 2 new programs.

Shots: `int-elliott-entrance`, `-entrance-night`, `-walkin-1`, `-walkin-2`, `-rotunda`, `-crossover`, `-walkin-3`, `-house`, `-house-night`, `-aisle`, `-stage`, `-ref` (side by side).

![Elliott ref](../shots/academic-core/int-elliott-ref.jpg)
![Elliott foyer](../shots/academic-core/int-elliott-walkin-2.jpg)
![Elliott stage](../shots/academic-core/int-elliott-stage.jpg)

### Polish (6 Dec)

Coordinator critique after 82c546b1: the house was too bright and flat, the seats read as one red field, the fascia was straight. Changes (all in `alt-academic-core-elliott-interior.js`):
- **Darker house:** near-black panels, ceiling, beams and proscenium wall; carpet, seats, shells, gaps, risers, panels and proscenium take the interior env probe at `envMapIntensity` 0.35 (the probe sees the lit foyer and stage, and greyed the dark surfaces). The two house lights are cool (0xb8c4ff) at intensity 8.
- **Blue stage wash:** a blue wash light over the apron (it replaces the rear promenade light, still 8 lights), blue light pools on the apron and pit and a pink pool centre stage, blue ceiling lenses and a blue house cove, and 8 additive light beams (6 from the proscenium truss into the house, 2 onto the stage; canvas gradient, MeshBasic, not flagged `userData.interior`, since the env probe would multiply it to black). The striped acoustic panels are kept.
- **Row definition:** a `rowDefs` pass over the seatRows layout (orchestra and balcony) adds dark back shells per seat with a dark gap strip between them, the alternate rows' seat tops in a darker red, and amber step lights at both ends of every run.
- **Curved balcony fascia:** bowed in 16 chords (`FZ(x) = 38.3 − 1.8(1 − ((x − 29.3)/28.8)²)`), with a brass cap and gilt lines, carpet and soffit infill; per-chord colliders replace the straight fascia collider (**colliders changed, needs a re-bake**).
- **Fog:** `interiorFog: 0.3` in the module return (world's opt-in).
- **Balcony stair: deferred.** It needs walkable per-row balcony colliders (the 6 group colliders are 1.05 m steps), a stairwell through the slab or the partition and a walk-in test; proposed as a separate pass.

Numbers: 29 meshes, 73.0k tris, 8 lights, 222 solids, 12 navOpen. Perf (`interior-perf.mjs elliott`): 400 and 200 m shipped vs no interior identical (861 / 801 calls); 100/50/20 m within noise; inside 94 fps, 814 calls, 2.30M tris; approach 86.7 fps, worst frame 63.5 ms, 2 over 50 ms, 2 new programs (the beam material). Walk-in (`.scratch/el-walkin.mjs`): ALL OK with collision fixes ON and with `colfix=0`.

Shots: `int-elliott-ref`, `-ref-night`, `-house`, `-house-night`, `-aisle`, `-stage`, `int-elliott-sbs` (photo | game).

![Elliott sbs](../shots/academic-core/int-elliott-sbs.jpg)

Interior gaps:
- The balcony stair is an invented placement (no plan of the real balcony access was found; the real hall reaches its balcony from the lobby). It fills the west side aisle between rows 9 and 19, so that aisle no longer runs from the promenade to the front: use the x 19.9, 38.7 or east side aisles.
- The volumetric haze uses only the first interior box (`level.interiorBoxes[0]`), and the rotated hall's boxes are world-aligned strips, so the stage view shows a vertical haze seam and glow. This is render infrastructure (world), present with or without `interiorFog`.
- The proscenium wall still reads mid grey at a distance; the blue wash tints it only near the apron.
- The foyer layout, the box offices and the rotunda dome are inferred: no interior photos of the foyer were found.

### Balcony stair and warm panels (6 Dec)

- **Balcony stair:** one straight flight up the west side aisle (`K.stairs`, x 0.95..2.15), from orchestra row 9 (z 29.2, y 0.32) to a landing at the balcony front (z 38.2..38.5, y 6.2). It has 30 steps (0.196 m rise, 0.3 m tread) in carpet with riser and walnut stringer, brass rails, and three amber wall step lights. The open (east) side has a guard collider every 3 steps. The landing has carpet, a soffit and a frame face. The first fascia chord now starts at x 2.3, leaving the landing open. The west exit door at z 32 is dropped, because the stair passes it.
- **Balcony colliders rewritten:** the 6 group colliders are replaced by per-row tiers (17, full width, 0.35 m rise) plus aisle half-steps (0.175 m) in every aisle, so the balcony aisles are walkable. All are noNav/noProxy, because the promenade runs underneath.
- **Warm panels:** the house panels are 0x2b1a13 (dark walnut, roughness 0.8, DIM probe), and the proscenium wall is 0x2a1812, so they no longer read flat grey.
- **Approach spike:** the 2 new programs on approach are shadow `depth` programs. They appear too with `&interiors=0` (worst frame 46 ms), so they don't come from the interior. The shipped re-run had a worst frame of 17.3 ms and 0 frames over 50 ms. Logs: `.scratch/perf-el0.log`, `.scratch/perf-el1.log`, `.scratch/el-progs.log`.
- Node smoke (`.scratch/el-test.mjs`): 343 solids, 8 lights, 12 navOpen, 73.4k tris, 29 draws, 0 nonfinite.
- Walk-in (`.scratch/el-walkin.mjs`, fixes ON, map-refine 80cf345c): ALL OK. It now also covers the x 38.7 and 57.0 aisles, the x 17.0 and 41.2 partition doors, up the balcony stair to the landing (6.20, monotonic), up the balcony side aisle (8.8 at z 46), the stair guard (it holds at x 1.78) and back down the stair.
- Perf (`interior-perf.mjs elliott`): 29 meshes, 73.4k tris, 8 lights. At 400 m, shipped and no-interior are identical (861 calls); 200, 100, 50 and 20 m are within noise. Inside: 91.4 fps, 686 calls, 2.04M tris. Approach: 87.4 fps, worst frame 52.9 ms, 1 frame over 50 ms, 2 new programs. Those are the alpha-tested shadow `depth` variant (key has `uv`), the same as with `&interiors=0`. An exterior alpha-tested caster, probably foliage near the hall, enters the shadow frustum. That is world code, not the interior.

Shots: `int-elliott-stair`, `-balcony`, `-ref`, `-house`, `-aisle`, `int-elliott-sbs`.

Fog: `interiorFog` is lowered from 0.3 to 0.12. The warm glow blob in `int-elliott-stair` and `int-elliott-stage` is unchanged at 0.12, so it isn't the density. It is most likely the volumetric seam: the renderer marches only `interiorBoxes[0]`, and the rotated hall's other boxes seem to fall back to sunlit outdoor air. That is world's fix.

![Elliott stair](../shots/academic-core/int-elliott-stair.jpg)
![Elliott balcony](../shots/academic-core/int-elliott-balcony.jpg)

## Honest gaps

- **NW face:** guessed (no photos). The NW bay copies the SE order with doors at grade.
- **Box size:** the distant photo gives about 30–32 m wide and 27–28 m tall. The aerial suggests a slightly wider block. I used the photo values.
- **Hip roof:** se-side-long shows no red hip from street level, only the metal coping. The LiDAR hip band is kept (the aerial shows the red skirt and the lead asked for it), but it may be shallower or set further back than modelled.
- **Statues:** simple lathe figures, not draped sculpture. The SE carved panels and medallions are canvas decals, so they read flat at grazing angles. The doorway relief is geometry since round 5.
- **Missing lettering:** the curved "PURDUE UNIVERSITY HALL OF MUSIC" lettering on the drum (night photo) is not modelled.
- **Approximate positions:** the bust positions, the NE canopy, the green awning at the SW end of the SE face (not modelled) and the connector block.
- **Lamp post:** the in-game street lamp on the door axis belongs to the roads layer, not to this module.
- **Small windows:** no interiors behind them; they use parallax glass with blinds. The main hall interior is described above.
- **Lower drum ring:** drum-sw-front shows more windows and AC units in the brick band and a slightly lower stone base than modelled.
- **SE bay shot:** the in-game shot is a close look-up, because street trees block a straight elevation. The flat-lawn harness pose `el-bay` gives the clean elevation.
- **Lighting:** in-game, the SE and E views face into the low sun, so they read hazy.

## Assets

| asset | source | author | licence |
|---|---|---|---|
| brick (`hifi/academic-core/brick-*`, shared) | https://polyhaven.com/a/red_brick | Rob Tuytel / Poly Haven | CC0 |
| limestone (`hifi/academic-core/lime-*`, `limep-col`, shared) | https://polyhaven.com/a/sandstone_blocks_04 | Poly Haven | CC0 |
| walk concrete (`walk/concrete-albedo.jpg`) | https://polyhaven.com/a/concrete_pavement | Poly Haven | CC0 |
| asphalt (`walk/asphalt-albedo.jpg`) | https://ambientcg.com (Asphalt031) | ambientCG | CC0 |
| clay tile albedo | procedural, `lib/alt-academic-core-tile.js` `spanishTileTexture` | lead (code) | project code |
| relief, medallion, swag, carved panel, palmette, vent, lettering, far atlas | procedural canvases in `elliott.js` | H5 (code) | project code |
| ref: drum-sw-front.jpg | https://commons.wikimedia.org/wiki/File:Hall_of_Music,_Purdue.JPG | Amerique | CC BY 3.0 |
| ref: se-statue-bay-elevation.jpg | https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_17.jpg | Diego Delso | CC BY-SA 3.0 |
| ref: drum-night-belltower, entrance-deco-door, bands-sign | Flickr boilermakerwes 3609457566, 3608639287, 3608684285 | boilermakerWes | CC BY-NC-ND 2.0 (**needs-clearance** for derivatives) |
| ref: distant-sw-3rd-st-loop | https://www.flickr.com/photos/sahans/1116815631/ | sahans | CC BY-NC-ND 2.0 (**needs-clearance**) |
| ref: se-statue-bay-2, statue-single | Flickr david44149 39838705851, 38939887435 | David441491 | CC BY-NC-ND 2.0 (**needs-clearance**) |
| ref: drum-sw-front-2, entrance-deco-door-2 | Flickr tracilawson 46268897, 46268929 | tracilawson | **needs-clearance** |
| ref: drum-sw-autumn, se-statue-bay-oblique | Flickr 46322885@N00 65297692, 64945444 | BoilerMap | **needs-clearance** |
| ref: drum-sw-banners, se-side-long | Flickr courthouselover 55092301469, 53920054134 | courthouselover | **needs-clearance** |
| ref: statue-niches | Flickr 8405842@N02 8640150783 | jkozik | **needs-clearance** |
| ref: statues-detail, carving-detail | Flickr walindsey 166501639, 166501630 | walindsey | **needs-clearance** |
| ref: postcard-oblique-1930s | Wikimedia Commons (Boston Public Library, Tichnor Brothers) | Tichnor Brothers | public domain |
| ref: skyline-from-hawkins-south | https://commons.wikimedia.org/wiki/File:Purdue_University_from_Hawkins_Hall.jpg | JMoga11 | CC BY-SA 4.0 |
| ref: aerial-esri | Esri World Imagery (Maxar et al.) | Esri | reference only, **needs-clearance** |

Reference photos are not shipped. Full URLs are in `reference/alt/elliott/sources.txt`. Caption corrections to that file: drum-sw-front is taken from the S/SE, not the W, and se-statue-bay-oblique is taken from the NE end looking SW.
