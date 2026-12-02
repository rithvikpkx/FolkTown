# frny: Forney Hall of Chemical Engineering

OSM way/117146497, LiDAR 22.9. Two parts: the 1939 Chemical and Metallurgical Engineering building by Walter Scholer (an old L with red tile hips and a copper cornice, the same system as PHYS) and the 2004 Forney addition by Schmidt Associates (Henson Atrium, glass stair tower).

Frame: the same st frame as phys (`lib/alt-academic-eng-phys-kit.js`). s runs NW, t runs NE, W(s,t) = s·U + t·V. The building centre is about W(190,162), world about (10,-250).

## Footprint (OSM, st)
(223.6,151.8) (223.7,134.1) (189.5,133.9) (155.5,133.7) (155.3,162.9) (155.3,191.6) (157.9,191.8) (168.7,191.9) (172.9,191.7) (173.1,189.6) (177.6,189.5) (186.0,189.6) (186.3,190.0) (191.2,191.5) (199.2,192.6) (206.1,192.2) (213.1,190.2) (213.1,184.8) (225.2,184.9) (225.2,177.9) (218.2,177.9) (218.4,151.7)

## Massing (DSM dsm1.npz via scratch sttab.py, plus photos)
- **Old SW wing** s 155.4..223.65 × t 133.8..148.6. At the NW end it is deeper: s 205.5..223.65 × t 133.8..151.8. Hip roof: eave 16.2, overhang about 0.9, pitch about 25-27°, flat top 18.6-19.
- **Old SE wing** s 155.4..172.9 × t 133.8..191.7. Hip roof with ridge at s 164. Brick penthouse s 162.5..167 × t 171.5..179, 23 m.
- **Infill** s 172.9..205.5 × t 148.6..151.8, 13 m.
- **Addition A** s 172.9..185.5 × t 151.8..187.2, 23 m.
  - Penthouse P1 (dark louvres) s 176..184 × t 152..160, 26 m.
  - Penthouse P2 s 176..184 × t 170..182, 24.5 m.
- **Addition B** s 185.5..197, 19 m. Penthouse P3 (dark louvres, seen over the old ridge from the mall) s 186..194 × t 152..166, 22.6 m.
- **Addition C** s 197..218.3, 18 m (parapet 18.4). Mechanical box s 205..209 × t 160..165, about 21.5 m.
- The NE upper wall of A/B/C sits at **t ≈ 187.2**. At ground the one-storey parts project out:
  - Entrance block s 173.1..186 to t 189.6, 5 m.
  - Curved rough-ashlar limestone base 4.5 m along the OSM curve (186,189.6)…(213.1,184.8), with a grille door at its NW end.
  - NW bump s 218.3..225.2 × t 177.9..184.9, 5 m.
- **Glass stair tower** s 173..179 × t 183..187.2, 4.6 to 23.5. Dark blue reflective curtain wall, cells about 1.5 × 1.4, black mullions.
- The old SE wing's NW side wall, t 187.2..191.7, shows one column of old windows next to the tower.

## Old building heights (fl-65309192; y = grade at the wall)
- Basement windows 0.6-2.3 (some with grilles or AC units). Limestone water table 3.2-3.55.
- Recessed window strips between brick piers: strip about 2.2 wide, window about 1.75 wide.
  - F1 4.1-6.9, basket-weave spandrel, F2 8.4-11.2.
- Limestone band 11.45-11.8, small limestone squares on the piers 12.1-12.5, sill band 12.75-13.0.
- Top windows 13.0-14.7 with AC units. Brick corbel 14.7-15.2. Copper cornice 15.2-16.2 (verdigris about #5f8a7a), with modillions.
- Windows: dark replacement sashes in the 2×3 / 2×4 light pattern. Reuse `winAtlas('#1f1d1b')`.
- **SW face** (t 133.8, faces the Stadium Mall): 16 normal bays of about 3.43 m plus a 13.4 m centre section (s 182.8..196.2) with no piers.
  - In the centre section, the flanking windows at ±4.0 m (F1 and F2) have limestone frames.
  - The **arched entrance** sits at s 189.5:
    - Opening 2.6 wide. Sill about 0.9, reached by a landing plus 5 risers. OSM steps run t 133.9→130.1, about 5.5 wide, with cheek walls carrying lanterns.
    - Springline 5.6, arch r 1.3, with a fanlight above a limestone panel "CHEMICAL ENGINEERING" (4.6-5.6) over bronze doors.
    - Limestone moulding ring r 1.3-1.75. Voussoir ring r 1.75-2.75 alternating limestone and brick, with the stone blocks proud (Gibbs style).
    - Limestone pilasters about 1 m wide with capitals at 5.4-5.8.
  - The ChE seal medallion (r about 1.05) sits at y about 10.2 over the arch.
  - Copper downspouts at the centre-section edges.
- **SE face** (s 155.4, faces the lawn, 17 bays of about 3.41): simple limestone doorway in bay 8 (t 162.7).
  - Surround about 2.6 × 4 with an entablature hood and a carved panel. Sill about 0.8, steps s 155.3→150.9 with cheek walls and rails.
  - Glass-block stair windows in that bay at F1, F2 and the top floor.
  - Wall lanterns beside the door. Foundation hedge.
- NW end (s 223.65, t 133.8..151.8): 5 bays. NE end (t 191.7, s 155.4..172.9): 5 bays.

## Addition facade (fl-6060254074, fl-6059704259, fl-64950441)
- Darker red/purple-blend brick in running bond.
- Limestone bands:
  - Sill/water band about 4.6-4.9.
  - Wide band about 12.0-12.45 at the top of the piers.
  - Thin band about 15.7-15.9.
  - Coping at the top.
- Bays about 3.9 m. Brick piers 0.12 proud from 4.9 to 12.0.
- Window rows:
  - Row a 5.3-7.4 (sill on a band).
  - Basket-weave panel 7.6-9.0.
  - Row b 9.3-11.4 (individual limestone sills).
  - Above the wide band, flat brick with rows c (about 13.2-15.0) and d (about 16.0-17.6 on the taller blocks).
- Windows are dark bronze with a centre mullion and a transom about 1/3 down. Some bays have dark louvre panels instead of glass.
- Entrance block:
  - Brick base with a limestone canopy band 3.6-4.5 over a recessed storefront, s about 173.6..181.
  - Door about s 177.6. OSM steps s 177.5, t 195.2→191.9. In the photo the doors look slightly sunken, with rails.
  - Black Purdue lanterns (about 4.5 m) along the walk, a long row of metal benches in front of the ashlar wall, and inverted-U bike hoops near s 168-172.

## Site plan
- Clear about s 147.9..226 × t 127.8..197.2. Inside it I draw my own lawn plus the OSM footway t 193.9..196.9 with a curb.
- SW: lawn strip, a hedge (yews and red barberry), the walk and steps at s 189.5, and grilled basement wells beside the steps.
- SE:
  - Lawn and hedge, steps to the s 146.4 footway.
  - Limestone pine-cone pedestals (about 1.1 m cube with a recessed panel and cap, carrying a 0.7 m diamond-patterned dome) on a low limestone-capped wall line, about ±7 m from the door (fl-65305378, Commons April 2021).
- OSM trees: (154,131.5) (154.1,170.9) (154.2,178.9) (152,190.7) (219.9,128.8), plus flowering crabs/pears.
- Boundaries: `stadium-mall.js` owns t 105..126. The MSEE helper owns nothing here.

## Built (`hotspots/frny.js`)
- 1939 L: recessed window strips with the 2x3/2x4 sash atlas, basket-weave spandrels, limestone water table and bands, brick corbel, verdigris copper cornice with modillions, red tile hips, brick penthouse.
- SW arched entrance at s 189.5: pilasters, moulding ring, 17-piece Gibbs voussoir ring with keystone, fanlight, "CHEMICAL ENGINEERING" panel, bronze doors, steps with cheek walls and lanterns, ChE seal medallion, framed flanking windows.
- SE limestone doorway with hood, glass-block stair bay, steps and rails.
- 2004 addition A/B/C: darker brick, pier/band system, bronze windows with transoms, louvre bays, dark reflective glass stair tower, entrance block with limestone canopy, curved rough-ashlar base with grille door, NW bump, penthouses P1-P3 and mechanical box.
- Site: lawn, hedges, OSM trees, walks, benches, lanterns, bike hoops; Engineering Mall walk (s 100.5..147.9, t 160.95..164.55) to the SE door with 4 limestone pedestals carrying lattice domes and low walls along the mall edge.
- Far LOD: farTex tiles on boxes plus hips. `view` for fast travel.

## Stats
Near 27,534 tris, 36 draws (incl. the mall walk, 5 blossom trees as a separate instanced group). Far 246 tris, 8 draws. Textures are canvas-generated (no files).

## Rounds
1. Initial build vs fl-65309192 (arch), fl-6060254074 (addition), Commons (mall).
2. Voussoirs reworked (17 pieces, keystone), tower glass darkened, Engineering Mall walk and pedestals added.
3. Walk start moved to s 100.5 so the low walls meet the world paving; door panel text checked (not mirrored).
4. Coordinator mall critique against the Commons photo:
   - Pedestals cut to about 1.15 m to the cone tip, walls to 0.58 m with a cap.
   - Warm limestone (pedestals, caps, cone) over greyer wall stone. Smaller bronze plaques.
   - Light concrete walk with a soldier-course brick edge and a brick-paver apron at the mall.
   - Five flowering crabapples/pears along the walk: a white and pink blossom variant of the shared pear, through the `species` override of `buildWalkTrees`.
5. The walk still read dark grey (shared concrete texture under the tint): all FRNY walks now use the light broom-finished canvas concrete `lightConcTex` (phys kit) with 2 m score joints.

Shots: `docs/alt/shots/academic-eng/frny-*.jpg` (arch, ne, mall side-by-sides; door; aerial; far).

## Gaps
- No interior. Pedestal plaques blank. Ashlar base sits on flat grade (the real street drops toward the NE).
- World street trees (env, not ours) block the arch view from the Stadium Mall.

## Reference photos
`reference/alt/frny/` holds 10 photos, with licences in `sources.txt`. The Commons photo is CC BY-SA 4.0. The rest are all-rights-reserved Flickr (BoilerMap, Schmidt Associates) and marked **needs-clearance**. Raw extras are in `data/raw/alt-academic-eng/frny/` (gitignored); fl-9403228467 shows the arched entrance.
