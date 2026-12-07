# Seng-Liang Wang Hall interior (`wang`): layout spec

Lib: `packages/saltline/src/campus/hotspots/lib/alt-academic-eng-int-wang.js` (`wangInterior()`, `wangNotch()`), exterior
`packages/saltline/src/campus/hotspots/wang.js`.

**Frame:** wang.js's st frame. W(s, t) = s·U + t·V, U = (-0.6363, -0.7714) (NW), V = (0.7714, -0.6363) (NE); the kit's local
(x, z) is (s, t); y is above grade (wang.js is not terrain aware; the loader lifts the module by its base). Larger s is further
NW (west along Northwestern Ave); larger t is further NE (into the building, away from the avenue).

**Sources:**
- **plan**: Purdue FMS floor plans, WANG floors 1 and 2 (internal reference, `reference/floorplans/WANG/`, **not committed**).
  Calibrated from the SVG: 107.0 raw units per metre; s = 242.6 − (x − 54) / 107, t = 307.8 + (y + 5050) · 30.6 / (−3399).
  The labels.json coordinates do not match the drawing, so the raw SVG geometry was used. Room numbers are used in game; occupant
  names (offices, named conference rooms) are not.
- **photo**: CSO Architects project photos `reference/alt/wang/cso-03..07.jpg` (needs-clearance; `sources.txt`).
- **inferred**: neither shows it; chosen to fit.

## Known discrepancy (exterior)

The plan's entrance tower spans s 182.3 to 199.5; wang.js's `TWR` spans s 178 to 199.5, so the exterior tower is about 4.5 m too
wide on the SE side. The exterior is kept and the interior fitted inside it: s 178 to 183.4 behind the tower is solid on floor 1
(the 1H02 commons, outside the walk-in) and, on floor 2, east of 2501. Possible future fix: narrow `TWR` (and the curtain wall
c0 / c1) to the plan.

## Floor 1 (floor y 0.05, ceiling 4.3)

| Item | Extent (s, t) | Source | Notes |
|---|---|---|---|
| Entrance door pair | bay 2, s 193.465..195.465 at t 305.2..306.6 | plan | The plan's entrance is the tower's west bay. Both glass leaves are shown swung in; the old bay-0 entrance is closed (non-veil glass). |
| West vestibule | s 191.03..197.9, t 306.6..309.6 | plan | Dark walk-off floor, white soffit at 3.95, inner glass wall at t 309.6 with its door pair swung into the lobby. |
| Front zone (behind bay 1) | s 186.47..191.03, t 306.6..309.6 | plan | Glass partition to the vestibule. The bench and the art collage are inferred. |
| Lobby (1H02 side, through-lobby) | s 184.9..196.8, t 309.6..319.2 | plan | Steps in at pier 186.47 east of the front zone (a deviation: the plan's lobby is slightly wider there). |
| Commons 1H02 glazing (east wall) | s 184.9 | plan (wall), inferred (frosted glass, door) | The commons is not walkable: it lies in the tower strip the exterior overstates. |
| Tenant frontage (west wall) | s 196.8 | plan (wall), inferred (frosted glass, door, lettering) | Purdue Federal is not in the plan's room list (a non-Purdue tenant), but the space is. Its name on the glass is from the public tenant listing. |
| Core: stair 1S01 | s 185.4..188.8, t 319.5..325.9 (walls to 184.9 / 189.2, 319.2 / 326.2) | plan (footprint, door on the north hall) | Flight directions inferred: flight A rises toward −t from the foot landing, mid landing at the south end, flight B rises back to the top landing over the foot landing. 26 risers of 0.1865 m, tread 0.29. |
| Passage | s 189.2..192.5, t 319.2..326.2 | plan | Between the stair and the lift block. |
| Lifts 1E01 | lift block s 192.5..196.8, t 319.2..326.2 | plan | Two car doors on the passage face (t 321.5, 323.9), inferred count and spacing. |
| North hall 1H01 | s 184.9..196.8, t 326.2..336.4 | plan | Two parking-lot vestibules beyond closed glass door pairs (s 185.5..188.5, 193.2..196.2; not walkable, daylight panel). |
| Restroom stub | s 179.0..184.9, t 327.0..329.4 | plan (stub), inferred (which door is men's / women's) | Ceiling 3.0. A closed door at its end. |
| Directory, lettering, TV | on the core's south face | inferred | Directory lists floors 1 and 2 only. |
| Furniture, finishes | — | inferred | Porcelain floor, tile ceiling with downlights, lounge chairs, benches, plants. |

## Floor 2 (floor y 4.9, ceiling 7.6)

| Item | Extent (s, t) | Source | Notes |
|---|---|---|---|
| Conference 2501 | s 183.5..193.4, t 305.4..315.5 | plan | Behind the tower's curtain wall (wang.js `cw`, s 183.4..194.1, y 5..17): white spandrel to 5.0, glass and daylight above, mullions at the 1.78 m panel rhythm. Double door at s 190.3..192.3 onto the lift lobby. Table, chairs, display, whiteboard inferred. |
| Lift lobby / corridor 2H03 | s 189.2..193.4, t 315.5..319.2 and the passage s 189.2..192.5 to t 326.2 | plan | Lifts on the lift block's west face, as on floor 1. |
| Lounge 2H02 as the café | s 172.5..189.2, t 315.5..319.2 | plan (room), photo (fit-out: cso-06) | Red box soffit with linear LEDs and pendants, orange end wall, glass-tile backsplash, fridge, granite waterfall bar with white stools. Lime armchairs (cso-05) against the south wall. Deviation: the north wall sits at t 319.2 (the core line). |
| Storage 2409 | s 185.2..189.2, t 318.0..319.2 | plan | Closed door. |
| Spatial Computing Hub 2500.7 | s 193.4..204.5, t 313.8..319.2 | plan (room), photo (fit-out: cso-05 benching, cso-07 maker bench) | Deviation: depth trimmed to t 319.2 (the plan's hub runs further NE, into the lift block line). The slot (s 199.5..204.5) is part of it. Office fronts on its south and north sides and the west end: frosted, closed doors (inferred). |
| Conference 2503 as the huddle room | s 193.8..197.7, t 307.6..313.8 | plan (room), photo (fit-out: cso-03) | Oval high table, drafting stools, dual-monitor cart, orange-backed shelf, whiteboard. Deviation: entered from the hub through an opening in its north wall (s 195.8..197.0); the plan's door side is inferred. |
| Corridor 2H03 (north) | s 184.9..196.8, t 326.2..329.6 | plan (corridor), photo (cso-04 navy wall) | Navy wall with the four acrylic word panels, the circle relief, the oak PROFESSIONAL EDUCATION plaque and mission text, on the north side; doors to Multi-Function Room A 2599 (closed); exit doors at both ends. Stair door at s 187.2..188.6. |
| Kitchenette 2066, conference rooms beyond | — | plan | Not modelled (outside the walk-in). |

## Colliders and keyhole

- `wangNotch()` cuts wang.js's SOLID through its full height:
  `[183.4,305.2] [183.4,315.5] [172.5,315.5] [172.5,319.2] [184.9,319.2] [184.9,327.0] [179.0,327.0] [179.0,329.4] [184.9,329.4]
  [184.9,336.4] [196.8,336.4] [196.8,319.2] [204.5,319.2] [204.5,313.8] [197.9,313.8] [197.9,306.6] [195.465,306.6] [195.465,305.2]`.
- Every part of the keyhole that is not walkable on a floor is filled by an interior collider (floor 1: the commons strip, the
  tenant, the space under the café; floor 2: over the vestibule, east of 2501, in front of 2503), and a cap from 8.2 m to 18.3 m
  closes the hole above the second floor.
- Capsule walk on the module colliders (radius 0.32, height 1.8): Northwestern Ave → door → vestibule → lobby → front zone →
  passage → north hall → restrooms → stair (flight A, mid landing 2.48, flight B, top 4.90) → corridor 2H03 → lift lobby → 2501 →
  hub → 2503 → café → back down and out: all reached.
