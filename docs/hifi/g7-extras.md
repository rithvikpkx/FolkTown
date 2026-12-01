# G7 extras: 3rd & West + campus props

Branch `hifi/g7-extras` (off `high-fidelity-maps` d976982). The modules go in `packages/saltline/src/campus/hotspots/`.

## Status (paused)

Paused on 2026-12-01 at 00:12 at the owner's request. This is a WIP commit.

### Done
- Read the brief, the contract (`docs/hifi-map.md`), `AGENTS.md`, `lib/common.js`, `elliott.js` (style and LOD pump) and `env/trees.js` (`buildWalkTrees` accepts `{x,z,sp,scale}`).
- Created the branch.
- Saved reference photos for 3rd & West in `reference/hifi/third-west/` as 10 small JPGs (see References).
- Wrote `hotspots/lib/g7-extras-kit.js`. It holds shared geometry helpers:
  - `canvasTex`, plus `makeFace`/`fq`/`fRevS`/`fRevY` for face-frame quads and reveals;
  - `fBox`/`xBox`/`aBox`/`rBox` boxes, `tube`, `vCyl` and `blob` (shrubs);
  - `lodPump` (near/far swap), `sumTris`.
  It is untested so far.
- Launched two helper agents in this shared tree:
  - **Vehicles helper**: owns `props-police.js`, `props-citybus.js`, `lib/g7-vehicles.js` (started), `public/campus/hifi/props-police|props-citybus/`, `reference/hifi/props-police|props-citybus/` and `docs/hifi/g7-extras-vehicles.md`.
  - **Statue helper**: owns `props-statue.js`, `public/campus/hifi/props-statue/`, `tools/g7-statue-*.py`, `reference/hifi/props-statue/` and `docs/hifi/g7-extras-statue.md`.
  Both were told to pause and write their own status sections. Whatever they had on disk is in this commit.

### Half-done or not started (file by file)
| file | state |
|---|---|
| `hotspots/third-west.js` | **not written**; the design is complete (below) |
| `hotspots/props-drum.js` | not written; the design is complete (below) |
| `hotspots/props-diversity-tree.js` | not written; the design is complete (below) |
| `hotspots/props-statue.js` | helper: see `docs/hifi/g7-extras-statue.md` (may be missing) |
| `hotspots/props-police.js`, `props-citybus.js`, `lib/g7-vehicles.js` | helper: see `docs/hifi/g7-extras-vehicles.md`; `lib/g7-vehicles.js` is partial |
| `tools/hifi-poses/g7-extras.json` | not created (`tools/hifi-poses/` does not exist yet) |
| `docs/hifi/shots/g7-extras/` | no shots yet |

### Exact next steps
1. **third-west.js** at (-1322,47), OSM way/1324500897.
   - **Footprint.** Use this ring from `data/campus.json`, with `solids = [ring]` (the courtyards are concavities, so they stay walkable):
     `[[-1383.4,1.6],[-1382.5,91.9],[-1275.0,91.6],[-1275.5,36.9],[-1305.7,37.8],[-1347.2,43.7],[-1345.9,57.0],[-1306.0,52.1],[-1291.9,55.8],[-1291.4,76.7],[-1368.3,77.4],[-1367.4,17.9],[-1283.9,16.4],[-1283.7,0.3]]`
     It is a G or spiral shape:
     - The north courtyard (public) opens east onto McCutcheon Dr (x≈-1261) between z 16.4 and 36.9.
     - The south courtyard (private) is joined to the north one through the 20 m gap at x -1367..-1347.
   - **Height.** 5 storeys:
     - ground floor 0–4.4 m;
     - dark band 4.4–4.9 m;
     - 4 floors of 3.1 m, giving a roof line at 17.3 m;
     - dark coping 17.3–17.75 m;
     - the NE sign tower rises to 18.6 m.
     LiDAR says 13.3 m, which looks like an average over the courtyards; the photos clearly show 5 storeys.
   - **Facade zones per ring edge.**
     - Edge numbering: edge *i* runs from ring[i] to ring[i+1]. Edges 0, 1, 2 and 13 face the streets; edges 3–7 are the middle wing (the glazed amenity bar); edges 8–11 face the courtyards; edge 12 is the north wing's east end.
     - Zone types: P = cream panel with dark ribbon windows; B = Norman brick with a dark-metal top floor; T = full brick tower; G = glass corner study-room stack.
     - Ground floor types: s = storefront, b = brick base with punched windows, l = lobby.

     | edge | zones `[s0,s1,type,ground]` |
     |---|---|
     | e0 | `[0,10,B,b] [10,41,P,b] [41,49,B,l] [49,80,P,b] [80,L,B,b]` |
     | e1 | `[0,10,B,b] [10,49,P,b] [49,57,B,b] [57,97,P,b] [97,L,B,b]` |
     | e2 | `[0,10,B,b] [10,32,P,b] [32,46,B,b] [46,L,G,s]` |
     | e3 | `[0,7,G,s] [7,L,P,s]` |
     | e4–e7 | `P,s` |
     | e8 | `P,b` |
     | e9 | `[0,34,P,b] [34,42,B,l] [42,L,P,b]` |
     | e10 | `[0,30,P,b] [30,L,P,s]` |
     | e11 | `[0,40,P,s] [40,48,B,l] [48,L-9,P,s] [L-9,L,T,s]` |
     | e12 | `T,l` (sign face, door "1401") |
     | e13 | `[0,9,T,b] [9,46,P,b] [46,54,B,l] [54,90,P,b] [90,L,B,b]` |

     The tower's raised box covers x -1293..-1283.8, z 0.3..16.4.
   - **Windows.** P zones carry ribbon groups 6.5 m long (5 slots of 1.3 m; patterns such as WWGWW or WWWGW, where G is a grey spandrel) with 1.8 m cream gaps. Each window has a dark frame, a vertical mullion and a light-grey PTAC louvre panel in the lower 0.45 m. The ribbons sit at floor+0.8 to floor+2.55.
   - **Textures** (canvas):
     - cream panel tile 2.4×3.1 m, with joints at the floor lines;
     - red-brown Norman brick (0.305×0.068 m courses);
     - a lit interior backdrop 5 m behind the transparent storefront glass;
     - the "3rd & West" sign: a gold outline box with "3", then "rd &" and "West".
   - **Site.**
     - Brick-paver patio along the amenity bar; a concrete walk from McCutcheon west to the gap; lawns.
     - Mulch beds with shrubs and a white-stone dry creek.
     - Yellow bistro chairs and tables (scb-13), concrete bench blocks, black lamp posts.
     - Bike racks with bikes at the NE plaza (scb-06), and the yellow kerb hatch on McCutcheon.
     - Young trees via `buildWalkTrees` (species pear/linden, scale ≈0.5).
   - **Far LOD.** Prism walls with a baked canvas facade plus the roof, under 1k tris, swapped at 260 m by `lodPump`.
2. **props-drum.js.** The drum has no fixed outdoor home: it is kept in the two-storey display window of Hagle Hall (G4). Place it "rolled out" on the 3rd Street Mall plaza in front of Hagle's north face, at about (-402,5) with the head facing north and outside Hagle's footprint (x -420..-385, z 10–39).
   - Size: head Ø 2.3 m, centre about 1.75 m up, shell about 1 m deep, chrome hoops with 24 tension rods.
   - Head graphics (canvas): "WORLD'S LARGEST DRUM" arched at the top, a gold Purdue "P" with "urdue" script, and REMO at the bottom.
   - A black tubular carriage on 4 wire-spoke wheels (gold spokes, black tyres, about 0.88 m) with a tow bar.
   - The solid is the carriage rectangle.
3. **props-diversity-tree.js.** A sycamore just outside CL50 (G3, footprint x -105..-62, z 85–123).
   - Position: the candidate OSM tree is (-59.8,104.2) by the east entrance; alternatives are on the south walk at z≈126–130.
   - Trunk painted red with white Greek letters, then a white band, then a black lower trunk with white letters. Add a mulch ring and black mesh café tables and chairs.
   - The solid is the trunk circle.
4. **Statue** ("The Boilermaker", photo `tour-Greek-1.jpg`). Its real site is about (-243,-791), by Ross-Ade, Brees and Mollenkopf. This is **about 50 m north of the region bound z=-740**, so flag it to the integrator.
5. **Police.** The PUPD building (TERY, (-694,552)) is outside the region, so the cars go at a plausible spot inside it.
6. **CityBus stops.** The chosen stops are Beering Hall on University St (-214,174) and McCutcheon Hall (-1253,198). Others are in OSM:
   - Lilly (-268,363), Grissom (320,98), Physics pulloff (76,-346);
   - Purdue West (-1308,325);
   - BUS251E (-1397,7.5), just outside the x bound.
7. Write the poses file `tools/hifi-poses/g7-extras.json`, then do at least 3 screenshot rounds per item, plus an aerial and a far shot. Use the screenshot mutex `/tmp/g7-shot.lock`. Copy the final JPGs to `docs/hifi/shots/g7-extras/`.
8. Merge the helper docs into this file, run the build once, commit, and report.

## References
- **3rd & West** (saved in `reference/hifi/third-west/`):
  - SCB project page: https://scb.com/project/3rd-and-west/ (images `https://scb.com/wp-content/uploads/2023/09/Purdue_3rd-and-West_NN.jpg`, saved as scb-03-1, 05, 06, 13, 23, 26).
  - Education Snapshots: https://educationsnapshots.com/projects/387577/3rd-west-at-purdue-university/ (es-0, 16, 17, 18).
  - Folder photo: `reference/desktop-campus-map/Research/exterior-references/third-west-news-3rd-west-exterior.png`.
  - Facts:
    - SCB with ACC and Purdue Research Foundation; opened August 2025.
    - 984 beds, 401 units, about 325,000 sq ft.
    - Norman brick and cream panel; two courtyards linked by a glazed amenity bar.
    - Glass corner study rooms at the entry plaza.
- **Drum:** folder photo `tour-worlds-largest-drum.jpg`. The drum is displayed at Hagle Hall (Purdue Bands & Orchestras).
- **Diversity tree:** folder photo `tour-diversity-tree.jpg`. It stands at CL50.
- **Statue:** folder photo `tour-Greek-1.jpg`. "The Boilermaker" statue is near Ross-Ade Stadium (Wikipedia coordinates).

## Asset ledger (so far)
| asset | path | source URL | author | licence |
|---|---|---|---|---|
| 3rd & West reference photos (6) | `reference/hifi/third-west/scb-*.jpg` | https://scb.com/project/3rd-and-west/ | SCB (photographer uncredited on page) | needs-clearance (reference only) |
| 3rd & West reference photos (4) | `reference/hifi/third-west/es-*.jpg` | https://educationsnapshots.com/projects/387577/3rd-west-at-purdue-university/ | Education Snapshots / SCB | needs-clearance (reference only) |
| reused walk textures (planned) | `public/campus/walk/*` | existing repo assets | — | see `docs/assets.md` |

The helpers' rows are in `docs/hifi/g7-extras-vehicles.md` and `docs/hifi/g7-extras-statue.md`.

## Shared-file changes
None.
