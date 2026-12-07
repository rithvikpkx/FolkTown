# Neil Armstrong Hall of Engineering (`arms`)
**Walk-in ground floor: the capsule atrium, the lounge, the west-wing corridor and the large lecture hall**

> **Frame:** world x/z (kit yaw 0); y is relative to the module base (the loader lifts the module about 2.40 m onto the
> terrain). The lounge uses the diagonal frame `Gp(t, o)` (t along the lab glazing from `C0`, o into the lounge). The wing
> uses the hall frame `H(s, d)`: origin the wing corner `S` (−151.0, −395.8), s along S→T (the glazed SW face of the wing),
> d inward (NE).
> **Exterior source of truth:** `packages/saltline/src/campus/hotspots/arms.js` (plan points `A`..`Z`, `KC`, `ZS`).
> **Code:**
> - `lib/alt-academic-eng-int-arms.js`: the atrium, the materials, the lazy build
> - `lib/alt-academic-eng-int-arms-wing.js`: the lounge, the stair, the corridor, the hall
> - `lib/alt-academic-eng-int-arms-geo.js`: pure plan geometry, shared with `arms.js` for the cut solids

## 0. Plan-registered layout (2026-12-07)

### Sources
- **plan:** the official Purdue floor plan of the ground floor (an internal CAD plan, kept outside the repo and never
  committed). No occupant names, room numbers or areas are used here or in game.
- **registrar:** the Purdue Registrar's classroom capacity for the building's largest ground-floor lecture hall: **150**
  fixed seats. It is called **the large lecture hall** below.
- **photo:** `reference/alt/arms/interior/` (`sources.txt`):
  - the Commons capsule photo (CC0) and two Flickr atrium photos, already used for the atrium;
  - new: `flickr-planetkushal-capsule.jpg` (CC BY-NC-SA 2.0, needs-clearance), the capsule under the skylight with the
    white panel wall behind it;
  - new: `commons-lokyam-lunar-sample.jpg` (CC BY-SA 4.0), the lunar sample display.
  No photographs of the lounge, the corridor or the lecture hall could be found, so their finishes are inferred.

### Registration
- One scale, no mirroring. The plan's exterior corners were fitted to `arms.js`'s footprint points (the plan's outline path
  is truncated, so the fit uses corners only). The atrium's south line `ZS` (z −417.4) and the wing corners `S`, `T` and `Z`
  are the anchors.
- Checks:
  - the plan's lounge spans from the atrium's south wall to the courtyard curtain wall (B→A), matching `ZS`..`A`;
  - the lecture hall's glazed front lands on the wing's SW face S→T (d 0.6 = inner face);
  - the wing in the game is about 3 m NE of the plan's wing and narrower (see Deviations).

### Elements (tag: **plan** = official floor plan, **registrar** = capacity, **photo** = photos, **inferred** = none of these)
| Element | Extent (world x, z or frame; local y) | Tag |
|---|---|---|
| Atrium: the capsule on four cables, ladder trusses, office glazing on the east, the open stair, the bench | x −146..−128, z −433..−417.4 (existing) | photo |
| Atrium south wall: white panel wall with a full-width opening into the lounge; louvre strip above 4.6 | opening x −144.6..−128.6, head 4.4 | photo (white wall) + plan (opening, replaces the vestibule) |
| Lounge floor and ceiling | polygon O, C0, DG, Ain, A, Z; floor 0.15, ceiling 4.4 | plan (outline) + inferred (heights) |
| — courtyard curtain wall, inner face: clear glass between dark mullions at 1.5 m | DG→Ain, 0.3 inside B→A | plan (wall) + photo (exterior mullions) |
| — the diagonal lab glazing: reflective, dark mullions | C0→DG | plan (wall line) + inferred (finish) |
| — four round columns along the courtyard glazing | x −127, −121.5, −116, −110.5 at z −402.2, r 0.22 | plan |
| — the wing's walls either side of the corridor mouth | A→E, W→O | plan |
| — two sofa groups, three round tables, the lunar sample case | around (−131, −411.6) and (−120.5, −404.6) | photo (the sample case) + inferred (furniture) |
| Feature stair along the lab glazing, up to a landing (4.8) in a double-height slot (8.0); the landing door is shut | `Gp` t 6..13.2, o 0.3..2.2; slot t 9..15.6 | plan (stair position) + inferred (direction up, heights) |
| Corridor down the west wing, 2.4 m wide, ceiling 3.2 | centreline H(5.0, 17.6) → H(10.75, 3.3) | plan (route) + inferred (ceiling) |
| — closed doors to the rooms either side (5: three plan rooms, a restroom door with its plaque, one more west room) | plan door positions, approximate | plan + inferred (closed, restroom) |
| — corridor dressing: dark 0.15 m base, walnut bumper rail at 0.92 broken at the doors, two cork notice boards with flyers, a wall display case of model rockets (student teams), two ceiling-hung double-sided wayfinding signs (LECTURE HALL / LOUNGE · ATRIUM) | both corridor walls; signs over the centreline | inferred (generic signage, no room numbers or names) |
| Large lecture hall | H: [11, 0.6], [25.37, 0.6], [25.37, 2.59], [30.08, 4.71], [26.93, 17.85], [14.77, 17.85], [11, 6.07]; ceiling 5.4 | plan (outline) + inferred (ceiling) |
| — side door in the west wall, standing open, exit sign | d 2.4..4.2 | plan (door) |
| — glazed front with canvas blinds drawn between piers | d 0.6 | plan (glazed face) + inferred (blinds) |
| — curved presentation wall with the projection screen (a Hohmann-transfer slide); lectern | s 17.3..23.3, d 2.85..3.6; lectern s 24.15..24.85 | inferred |
| — 8 carpeted tiers (0.17 m rise) and a back cross-aisle (1.68); aisles along both side walls with half steps | tier fronts d 6.65 .. 16.55 | plan (tiered area, aisles) + inferred (tier count, rise) |
| — fixed walnut tables with chairs: **150 seats**, 0.66 m pitch; the front row leaves two places at its door end for wheelchairs | tiers 0..7 | registrar (150) + inferred (rows, pitch, wheelchair places) |
| — walnut acoustic panels on the side walls, downlights | side walls, ceiling | inferred |

### Deviations from the plan
- **Wing position.** The game's west wing (from `arms.js`) is about 3 m NE of the plan's wing and a little narrower. The
  corridor and the hall follow the game's wing walls; the hall keeps the plan's shape, fitted inside them.
- **Vestibule removed.** The plan has a vestibule between the atrium and the lounge. The game opens the atrium's south wall
  instead (x −144.6..−128.6), so the capsule can be seen from the lounge, as in the photos.
- **Lounge diagonal.** The lab glazing (C0→DG) is shifted to meet the game's bar footprint.
- **Stair.** The plan shows a stair along the diagonal glazing but not its direction. Up, to a shut door on a landing,
  is inferred.
- **Hall front.** The plan's glazed SW face is drawn with the blinds down and a curved presentation wall in front.
  Both are inferred.
- **Heights and finishes.** The plan gives no levels. The ceilings (lounge 4.4, corridor 3.2, hall 5.4), the tiers, the
  carpet, walnut and fabric are inferred.
- **Seats.** 150 seats (the registrar's count) on 8 tiers. The real row layout is not known.
- **Closed rooms.** The west rooms off the corridor, the labs behind the diagonal glazing and the upper floors are not
  walk-in. Everything outside the cut is solid.
- **Courtyard glazing.** The exterior courtyard curtain wall is one opaque parallax pane, so the lounge cannot be seen from
  the courtyard. From inside, the view out works. The interior's entrances are therefore only the atrium doors.

### Colliders (eager, dry kit)
- `arms.js` replaces its footprint solids with `GEO.barSolid` (the bar less the lounge) and `GEO.wingSolid` (the west wing
  less the corridor and the hall). The drawn shell is unchanged.
- The interior adds its own solids from the dry kit: walls, the lounge and hall floors, the ceilings and roofs over the cut
  (up to 18.3), the stair and landing, the tier blocks, the seat blocks (merged into runs; the aisles stay walkable), the
  lectern, the presentation wall and the columns.
- Audit rect for the lander: world **x −160..−100, z −436..−372** (squares −192,−448 .. −64,−320).

### Verification
All results below are from a local bake on this branch (on dev 59e26882: 2250/2250 exact, sha256 e522c7dc…; collision files
reverted, not committed). The lander does the real bake.

- **Capsule walk** (r 0.32, h 1.8, 38 legs, every leg `ok`). The route runs from the atrium through the south opening into
  the lounge (0.15), to the corridor mouth and down the corridor's 7 legs, out of and back in through the hall's side door,
  across the front past the lectern, up the east aisle's half steps to the back cross-aisle (1.68), along it, down the
  west aisle, out by the side door and back up the corridor. It ends in the lounge, up the feature stair to the landing
  (4.80), down again, and back through the opening into the atrium.
- **Pushes** (walk into a wall and record where it stops). Every wall held, with no fall-through: the courtyard glass, the
  diagonal lab glazing, the lounge's west wall, the atrium's east stub, both corridor walls, the hall front (blinds), the
  presentation wall, the seats crossed side-on (stays on its tier at 1.00), the hall's east chamfer and west wall. The
  "opening" push reaches the lounge, as it should.
- **Photo comparison** (`docs/alt/shots/academic-eng/int-arms-plan-capsule-sbs.jpg`, planetkushal on Flickr next to the
  game, from the NE stair height):
  - Matches: the capsule apex-up on its cables, the white panel wall behind it, the window wall with the white ladder
    trusses on the right.
  - Differs: the photo's capsule is grey and carries more detail (hatch, windows, RCS ports). Its cables are thinner. The
    reflective office glazing on the left is out of the game frame.
  - No interior photos of the lounge, corridor or hall exist, so they are compared only against the plan and the
    registrar's count.
- **Shots** (`docs/alt/shots/academic-eng/int-arms-plan-*.jpg`): atrium-open, lounge, lounge-back, stair, corridor,
  corridor-mid, corridor-mid-rev, corridor-case, corridor-board, hall-door, hall-back, hall-front, hall-aisle, ext,
  night-{atrium-open,lounge,hall-back,corridor}, capsule-sbs.
- **Budget** (STRICT `interior-budget.mjs`): ok, no live breaches. 21 draws, 0 shadow, 18,424 tris, 8 lights, 6/8 own
  textures (17.7 MB), 1.4 MB geometry, slice 3.0 ms, build 137 ms, show worst 32 ms. The five canvases are painted one per
  frame. The walnut reuses the maple map, tinted, and the carpet is a flat colour, to stay within 6 own textures. The
  screen canvas is 1024x768: the lecture slide in the top 512 rows, and below it the corridor prints (sign strips, the
  restroom plaque, the case label, eight flyers) drawn as uv rects of the same texture. Corridor dressing follow-up
  (render-only, colliders unchanged): +2 draws (paper, cork), +1.0k tris.
- **interior-perf:** inside 84.9 fps (p95 13.9 ms). Approach: 91.3 fps, worst 17.3 ms, 0 frames over 50 ms, 0 new programs.
- **saltline-check** `at=arms&interiors=eager` (plus `&tod=night` and `&walk=1`): 0 errors. **cpu-check** `--hot=arms`: OK (28).
