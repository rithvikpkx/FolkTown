# G2 south-east — high-fidelity hotspots (PMU + Union Club, Stewart Center, Hicks Library, Loeb Fountain)

Branch `hifi/g2-southeast`. One team lead plus one subagent, who built Stewart and Hicks; their report is in [g2-southeast-stewart-hicks.md](g2-southeast-stewart-hicks.md). Final shots are in `docs/hifi/shots/g2-southeast/`.

## Summary

| id | module | world centre | near tris / draws | far | assets | render rounds | viewpoint (eye → look) |
|---|---|---|---|---|---|---|---|
| `loeb-fountain` | `campus/hotspots/loeb-fountain.js` | (-150.3, 252.7) | 24.7k + 6.0k instanced spray particles | 2.4k tris | 0.64 MB (4 baked granite / brick JPGs) | 4 | (-150.3, 1.7, 266) → (-150.3, 2, 252.7) |
| `union` | `campus/hotspots/union.js` | PMU (248, 250); Union Club (285, 210) | ~55.8k / ~27 | 5.5k tris (roof, tower and porte-cochère masses + one photo quad per wall) beyond 140 m | 0.35 MB of JPGs + canvas textures | 5 (hero) | south lawn (250.9, 1.7, 330) → (250.9, 10, 300); Union Club at (322, 1.7, 257.5) → (304, 4, 257.5) |
| `stewart` | `campus/hotspots/stewart.js` | (117, 245) | 13.7k / 22 | 0.98k / 11 at 250 m | 0.97 MB | 3 | (36, 1.7, 262) → (55, 6, 252) |
| `hicks` | `campus/hotspots/hicks.js` | (119, 312) | 3.3k / 18 | 0.38k / 10 at 250 m | 1.08 MB (CC0) | 3 | (119, 1.7, 322) → (119, 2.5, 306) |

Every module returns `{ id, group, solids, update?, stats }` in world coordinates. `union` keeps the walk-mode shape `{ id:'union', group, solids, update, setRoofAlbedo }`. The shot tool showed no console errors on any module.

## Loeb Fountain (Founders Park)
- **Location.** It is **not** in front of Hovde Hall. It stood there from 1959 to 1988 and was re-erected in Founders Park in 1993–94. The centre was measured on the Google top-down at (-150.3, 252.7).
- **Plan, measured from the top-down at 0.0873 m/px:**
  - basin floor r 5.4: warm red brick in concentric courses with radial joints, 8 tan dividers, tan border band
  - 24 light grey-pink banded granite bollards on a ring at r 7.4, each with a buff limestone cap and a bronze nozzle
  - granite pavers to r 8.4, a light radial-jointed ring to r 12, a brick band to r 13.1, a mulch bed to r 14.6
  - 8 paths through a hedged garden square 34.4 m across, plus planters, café tables, lamps and trees
- **Water:**
  - GPU ballistic particles (5.1k): each bollard throws an arc inward onto a white foam mound, and a central plume rises about 5.5 m
  - jet tubes with a scrolling-noise shader, and a rippling film
- **Rounds:**
  - Round 1: first run; fixed a dynamic `import('three')`.
  - Round 2: bollards resized to 0.37 m radius × 0.8 m; finer, denser spray; fainter water film.
  - Round 3: the bollard texture was re-baked (`tools/g2-loeb-bake.py`) as a domain-warped banded granite instead of the wood-ring look.
  - Round 4 (coordinator polish): bollards re-baked as light grey-pink banded granite with thin dark seams; basin floor re-baked as warm red brick in radial courses; lighter pavers and caps; the central plume is now a dense white column (opaque core, veil and a frothy skirt to 2.6 m plus 900 skirt particles).

## Purdue Memorial Union + Union Club Hotel (`union.js`, hero)
**Sources:**
- OSM footprints: PMU way/117146490 (`FP`) and Union Club Hotel way/117146483 (`CLUB`, minus the drive-through porte-cochère).
- Google 3D-tiles DSM heights (`data/google/topdown/h_*`) and the top-down orthophoto, for roof materials and the hedge.
- Photos in `reference/hifi/union/` (ledger below).

**Built:**
- **PMU body:** red-brick Collegiate Gothic wings with measured window layouts:
  - north-wing 3-light hall windows
  - east-gable arched triples and pairs
  - arcaded south-front bays
- **Roof:** a slate hip skirt with gabled stone dormers rises to a light membrane plateau at 13.2 m, and the plateau has a real hole over the courtyard. The courtyard has light wells at 3.5 m with decks, flat blocks, and a slate slope falling west.
  - Also on the roof: a dark membrane north strip, chimneys, plant boxes, a penthouse at 15.1 m and a small glazed skylight.
  - The east service roofs sit at 8.4 m and 3.4 m, and the main body steps in to meet them.
- **Entrance tower,** 14.2 × 15.5 m with its parapet at 21.5 m above grade (DSM: roof about 19.8 m, parapet about 21 m):
  - a plain brick shaft
  - in the top third, four strong horizontal limestone bands alternating with brick courses, short pendant drops under the lowest band, small carved plaques, stepped corner buttresses with stone caps and small finials, a nearly flat parapet with low crenels and small finial bumps, a central gablet with finial, and coping
- **Limestone frontispiece** (x 247.3..254.6), measured from the photos at about 47 px/m:
  - statue piers up to 11.4 m with relief figures
  - a pointed Tudor-arch recessed doorway with a stone hood mould and label stops, four dark oak leaves, and a lancet-tracery fanlight
  - a fluted band, a gridded 6-light × 3-row window band with two tiers of lancet heads between the statue piers, and a carved band with drops
  - a big arched 7-light window with lancet heads at the spring line and a glazed arch head
- **Steps:** a landing and two flights with cheek walls and black handrails, stone pedestals carrying 3-globe cast-iron lamps, and the **PURDUE hedge** in boxwood capitals.
- **West pavilion** (14.8 m) with an arched lobby door and a canopy on piers.
- **Union Club Hotel:**
  - a 5-storey L-shaped north block: eave 16 m, slate mansard to a dark flat top at 18.4 m
  - a stair tower at 21.4 m
  - 3-storey slate-hipped wings: eave 10.4 m, top 13.1–13.2 m
  - a low east link: eave 4.8 m, top 6.6 m
  - a court fill at 6 m and a penthouse
  - the **porte-cochère on Grant St:** a deep drive-through canopy (attic and slate roof run back to the building) on 4 brick piers 1.2 m square with stone bases and caps, a brick attic with "THE UNION CLUB" lettering, an east gable to 8.3 m, and three flags (Purdue to the south, the US flag centre, Indiana to the north) on leaning poles
  - a dark recessed entry with glass doors in stone frames, black iron railings either side of the drive, a planter wall on the kerb with lamps
  - a slate-roofed skylight wing south of the porte (5-pane glazed strip on the low east roof)
- **Solids:** the PMU footprint, the entrance steps, the Union Club footprint, the 4 porte-cochère piers, the Grant St planter wall and the PURDUE hedge.
- **LOD:**
  - Near: everything.
  - Far, beyond 140 m: roofs, the tower and frontispiece stone, the porte-cochère masses, and one rectified north-wing photo quad per wall. That is about 4.5k tris.
  - Props are merged per material (about 6 draws).

**Rounds:**
1. First render of the rewrite.
   - The tower had full-height white quoins, which the real tower does not have.
   - The tower top was a dense white waffle.
   - The front bays were stone instead of brick.
   - The flags were mirrored.
   - The plateau was too bright.
2. Fixes from round 1:
   - Removed the quoins.
   - Thinned the strips and cut the bands to 3.
   - Made the front bays brick with arched windows, as in the Herzog 2016 photo.
   - Swapped the flags so Purdue is on the south.
   - Enlarged the lettering.
   - Gave the Union Club lighter slate, as in DD33.
   - Toned down the membrane.
   - Added handrails.
3. Added stepped corner buttresses with stone caps to the tower top (DD02) and lowered the hedge.
4. Darker, browner brick; a segmental door arch instead of Tudor; lighter oak doors.
5. Coordinator hero polish:
   - Tower raised to 21.5 m to match the DSM, so it now rises well above the wing eaves; the vertical post grid at the top became strong horizontal bands, with pinnacle bumps on a crenellated parapet.
   - New baked textures (`tools/g2-union-bake.py`): a smooth buff limestone with faint ashlar joints instead of the rainbow-noise Street View tile, and darker brown-red brick with grey mortar instead of the orange tile. Feature boxes now get world-metre UVs, so the brick is no longer stretched on piers and buttresses.
   - Gothic tracery: lancet heads in the window band, the big window and the door fanlight; a pointed Tudor door with hood mould and dark oak leaves. The big window's arch head was then re-glazed in full panes (the first try left dark spikes).
   - Union Club: deep porte-cochère with 4 brick piers and stone caps, a dark recessed entry, black railings, and the slate-roof skylight wing.

**Shots:**
- `union-vs-photo`, the south lawn against tour-PMU
- `union-tower-vs-photo`, against DD02
- `union-club-vs-photo`, against DD33
- `union-porte`, the deep porte-cochère seen obliquely from Grant St
- `union-se`, `union-far`

## Stewart Center and Hicks Library
These were built by the subagent; see [g2-southeast-stewart-hicks.md](g2-southeast-stewart-hicks.md) for their references, measurements, rounds, stats and gaps.

## Honest gaps
- **Union:**
  - The pier statues are simple blocky relief figures, not carved sculpture.
  - The tracery is simplified: flat lancet heads on the glass plane, no cusping or carved mullions.
  - A few rooftop parapet and court-wall faces still use per-quad brick UVs that are slightly mis-scaled (only visible from the air).
  - The north, west and Union Club elevations reuse measured window types from other faces; only the south front, the tower and the porte-cochère were matched to photos.
  - The Union Club roof tops are flat dark membrane, a DSM-based guess, and its windows are generic 2×2.
  - No interior.
  - The far LOD uses the north-wing photo on every wall.
- **Loeb:** the water is stylised (particles and noise tubes), with no wet-surface reflections; the hedged garden and planters follow the top-down, not photos.
- **Stewart and Hicks:** see the subagent report.

## Asset ledger

| asset | path | source URL | author | licence |
|---|---|---|---|---|
| Granite 006A (red), 007A (tan), 001A (pink), 004A (brown), 002A (grey), 1K JPG colour maps (baked) | `packages/saltline/public/campus/hifi/loeb-fountain/{basin-floor,bollard,ring-granite,cap}.jpg` | https://ambientcg.com/view?id=Granite006A (and …007A, …001A, …004A, …002A) | ambientCG (Lennart Demes) | CC0 |
| concrete / grass / pavers / leaves albedo (reused; leaves = PURDUE hedge) | `packages/saltline/public/campus/walk/*.jpg` | existing repo assets (see docs/assets.md) | — | as recorded in docs/assets.md |
| PMU brick and buff limestone (baked) | `packages/saltline/public/campus/hotspots/union/{brick-pmu,limestone-buff}.jpg` | procedural, `tools/g2-union-bake.py` | own work (FolkTown) | own work |
| PMU north-wing rectified tile (far LOD; brick-tile-large / limestone-tile / east-gable tiles are no longer used by the module) | `packages/saltline/public/campus/hotspots/union/*.jpg` | Google Street View (rectified by tools/union-rectify.py) | Google | needs-clearance |
| Purdue Memorial Union 2016 (reference) | `reference/hifi/union/wc-herzog-2016.jpg` | https://commons.wikimedia.org/wiki/File:Purdue_Memorial_Union_Purdue_University_2016_01.jpg | Julian Herzog | CC BY 4.0 |
| Purdue Student Union (reference) | `reference/hifi/union/wc-Purdue_Student_Union.jpg` | https://commons.wikimedia.org/wiki/File:Purdue_Student_Union.JPG | Amerique | CC BY 3.0 |
| PMU tower, DD 02 (reference) | `reference/hifi/union/wc-DD02-tower.jpg` | https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_02.jpg | Diego Delso (Poco a poco) | CC BY-SA 3.0 |
| Union Club porte-cochère, DD 33 (reference) | `reference/hifi/union/wc-DD33-union-club.jpg` | https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_33.jpg | Diego Delso (Poco a poco) | CC BY-SA 3.0 |
| Memorial Union postcards 77506 / 77509 (reference) | `reference/hifi/union/postcard-7750{6,9}.jpg` | https://commons.wikimedia.org/wiki/File:Headquarters_--_Memorial_Union_Bldg.,_Purdue_University,_West_Lafayette,_Indiana_(77506).jpg and https://commons.wikimedia.org/wiki/File:Memorial_Union_Building,_Purdue_University,_West_Lafayette,_Indiana_(77509).jpg | Junkyardsparkle (upload) | public domain |
| tour photos (reference only) | `reference/desktop-campus-map/Research/exterior-references/tour-{PMU,Loeb}*.jpg` | Purdue campus tour site (existing repo reference) | Purdue University | needs-clearance (reference only) |
| Stewart / Hicks textures and references | see [g2-southeast-stewart-hicks.md](g2-southeast-stewart-hicks.md) | | Poly Haven et al. | CC0 / as listed there |

Canvas-generated in code, because no asset applied: the slate, the membranes, the "THE UNION CLUB" lettering and the flag atlas.
