# Stewart Center: walk-in ground floor with Fowler Hall (hero interior)

Code: `packages/saltline/src/campus/hotspots/lib/stewart-interior.js` (the plan, the shell colliders, lights, lazy build), wired
by `packages/saltline/src/campus/hotspots/stewart.js` (exterior unchanged; the two closed masses over Fowler Hall and its stage
are gone from `CLOSED`, kept in `covers`). Poses: `poses.json` here (`afc-world-shots.mjs` format, heights above the ground).
Photos: `photo-fowler-hall-from-rear.jpg`, `photo-lobby.jpg` (sources in `sources.txt`, both needs-clearance, not shipped).

Sources, as tagged below:
- **plan**: the official floor plans (internal reference, not committed; no plan room names, numbers or areas are carried over;
  only public venue names are used: Fowler Hall, Loeb Playhouse, HSSE Library, Hicks).
- **photo**: the two photos above.
- **map**: the exterior already in `stewart.js` (OSM footprint, the three west portals, the east court doors, the south foyers).
- **inferred**: no source; chosen to fit the plan's walls and the photos' character.

## Frame

World x/z (yaw 0, origin [0, 0]); `stewart.js` is terrain-aware and sits at its base BY, so the kit's y 0 is the main floor at
BY + 0.95 and grade is y −0.95. Fowler Hall runs west to east: stage at the west (x 54.2 … 61), the house rising east to the
rear doors on the corridor side (x 78.3 … 82.3), z 274.8 … 288.7.

## Elements

| Element | Where (world x, z) | Height (kit y) | Source |
|---|---|---|---|
| Three portals open into three glazed vestibules (open double glass doors, transoms) in an inner screen wall | lining x ≈ 51.7, screen x 56.5; z 242.0 … 245.8, 248.7 … 252.5, 255.4 … 259.2 | 7.15 hall, doors 2.15 / 2.4 | plan (vestibules), map (portals), photo (glazing) |
| Pockets between the vestibules, closed | x 51.7 … 56.5 | | plan |
| West lobby: terrazzo with brass strips and red diamonds, travertine, coffered ceiling, gold pendants, two lounges | x 56.5 … 66, z 234.4 … 268 | 7.15 | plan (size), photo (terrazzo, travertine) |
| Loeb Playhouse doors (two walnut pairs) under a name band; drinking fountain | north wall z 234.6 | | plan (positions), photo (finishes) |
| East wall: Eugene Savage mural in a travertine frame, the travertine name wall, two library glass doors, HSSE sign, two closed doors | x 66 | mural 2.65 … 6.95 | plan (doors), photo (wall) |
| Grand corridor east to the court: library door, Welcome Center opening, Team Store window, display case, pilasters, gold frieze line | x 56.5 … 175.8, z 268 … 274.8 | 4.2 | plan (openings), photo (display case), inferred (finishes) |
| Fowler Hall rear door from the corridor (open leaves, EXIT sign, name band) | x 78.6 … 80.4 | 2.4 | plan |
| East foyer down to the PMU court doors | x 175.8 … 182, z 268 … 274.8 | grade, 4.2 | plan, map |
| South passages and foyers toward Hicks (steps down to grade, glass doors) | x 82.45 … 89.55 and 150.45 … 157.55 | 4.2 | plan, map |
| Fowler Hall east door into the west passage | x 82.3, z 277.4 … 279.2 | 2.4 | plan |
| Welcome Center with the glazed drum, desk, lounge | x 162 … 181.75, z 274.8 … 287.3 | 4.2 | plan (room), inferred (drum, desk) |
| HSSE Library: rotunda with columns and an oculus, circular desk, stacks, study tables | x 66 … 112.1, z 237.9 … 268 | 4.25, dome 5.6 | plan (room, rotunda), inferred (furniture) |
| Fowler Hall house: maroon carpet, flat front, rake to the rear, 15 rows × 2 sections × 10 maroon seats with wood ends, centre aisle, side aisles | x 61 … 82.3 | front −0.6, rear 0 | plan (rake, aisles), photo (seats, carpet) |
| Wood wainscot with a ledge and a warm cove strip, wash on peach plaster, downlit ceiling | hall walls | wainscot 2.4, ceiling 6.45 | photo |
| Rear soffit (no balcony) with the control-room window, fascia, downlights | x 77.4 … 82.3 | 3.0 | plan (control room), photo |
| Broad black proscenium, grille over the opening | x 60.8, opening z 276.2 … 286.8 | head 5.65 | plan, photo |
| Convex apron spanning nearly the full width, side stairs at the far ends | x 61 … 62.9 | 0.45 | photo |
| Stage: black box, navy back curtain, navy border with the blue LED strip, gathered main-curtain tabs, legs and borders, lectern, batten | x 54.2 … 61 | 0.45, ceiling 7.35 | photo (curtains, LED), inferred (legs, batten) |

Signs: public venue names only (Stewart Center, Fowler Hall, Loeb Playhouse, HSSE Library, Hicks Library, EXIT, Team Store band).

## Colliders (eager)

- Dry-kit walls, doors (open doors are gaps with `navOpen`; glass doors are open double leaves), slabs, stairs, furniture,
  seat rows (one block per row and section, so the seats cannot be walked through), the rear partitions, the apron (8 strips
  following the curve) and the stage floor, the house floor (flat front, 12 rake steps, flat rear; floor colliders `noNav`).
- `shell()` (world): the old closed masses over the hall are replaced by a backstage strip (x 51.1 … 54.2), the strip south of
  the hall (z 288.7 … 289.7 / 291.1), and two raised roof caps over the stage and the house (`noNav`, `proxyFrom` BY − 2 so the
  far proxy stays closed).
- `covers` keeps the old closed masses plus every interior solid, so grass, trees and massing are culled as before.

Audit rect (world): x 40 … 190, z 198 … 292. **Needs a re-bake.** The stewart `collision-fixes` (12 `add` boxes at
x 50.5 … 51.25, the pier fills between the portals) predate this interior; the lander should check them against the new lining.

## Budget

STRICT gate (interior-budget.mjs, STRICT=1, 7 Dec 2026): ok, 30 draws, 0 shadow, 31,354 tris, 8 lights, own textures 6/8
(~11.3 MB), geometry 2.9 MB, worst slice 3.8 ms (4x throttle), build 103 ms, lazy meshes, no breaches. In words: about 31k interior triangles,
30 draws, no shadow casters, 8 lights (lobby 2, corridor 2, Welcome Center 1, library 1, hall 1, stage 1), 6 own textures
(terrazzo, theatre carpet, wood panel, sign atlas with the book-spine tile: canvases; the mural at 1024 × 256; the lobby
walls' veined travertine, a photo texture, ambientCG Travertine009, CC0), built in 2 ms plan steps.

## Simplifications and deviations

- The hall's side walls are straightened (the plan's walls splay slightly); the east door sits at z 277.4 … 279.2.
- The lobby's inner screen wall puts the lobby floor a little west of the plan's; the vestibule depths are rounded.
- The side stairs to the apron are straight runs along the side walls.
- 300 seats (15 rows × 2 sections × 10) against the published 388; the seat layout is simplified to a centre aisle and two side aisles.
- No balcony (none exists): the rear soffit carries the control-room window.
- Loeb Playhouse, the library's upper floors, the stage wings and the back of house are not built; their doors are closed.
