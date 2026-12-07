# Physics Building (`phys`)
**Walk-in ground floor: entrance stair hall, first-floor corridor, two tiered lecture halls**

> **Frame:** the st frame of `lib/alt-academic-eng-phys-kit.js`. World `x = s·U0 + t·V0`, `z = s·U1 + t·V1`, with
> `U = [−0.6363383, −0.7714101]` (s runs NW) and `V = [0.7714101, −0.6363383]` (t runs NE). The interior kit's local x is s
> and its local z is t; y is relative to the module base (the loader lifts the module about 1.03 m onto the terrain).
> **Exterior source of truth:** `packages/saltline/src/campus/hotspots/phys.js`, which keeps `HR`, `LOW`, `ANX`, `PRJ` and `VEST`
> and gets the SE-wing door in bay 7 from `mainFace`.
> **Code:** `packages/saltline/src/campus/hotspots/lib/phys-interior.js`.

## 0. Plan-registered layout (2026-12-07)

### Sources
- **plan:** the official Purdue floor plan of the 1st floor (an internal CAD plan, kept outside the repo and never committed).
  No occupant names, room numbers or areas are used here or in game.
- **registrar:** the Purdue Registrar's public seating charts for the two lecture halls (row letters, seats per block,
  wheelchair positions), from the classroom seating charts published under https://www.purdue.edu/registrar/ (the two
  ground-floor halls of this building; kept outside the repo).
  Below they are called the **SW hall** and the **NE hall**.
- **photo:** the exterior set in `reference/alt/phys/` (`sources.txt`; Herzog 2016, CC BY 4.0, is the main one). No interior
  photographs of these rooms could be found, so all interior finishes are inferred.

### Registration
- One scale, no mirroring. The plan was rotated so that the SE wall's inner face and the NW wall of the lecture block land
  on the walls in `phys.js`:
  **`s = 155.4 + 0.02307·(5057 − px)`, `t = 264.4 − 0.02331·(py − 256)`** (px/py are plan-image pixels).
- Checks:
  - the SE-wall inner face lands on s 155.9–156.0, against `HR`'s outer face at 155.5 (a 0.4–0.5 m wall);
  - the lecture-block back wall lands on s 167.6 and the front wall on s 187.2, inside `LOW` (s 171..192.7, extended at the
    back by the chase);
  - the hall side walls land on t 214.8 / 230.5 / 231.9 / 247.2, inside `LOW`'s t 208.9..245.5 plus the NE ring;
  - the SE door opening (plan t 235.8..238.5) contains the model's bay-7 doorway (t 235.75..237.55).

### Elements (tag: **plan** = official floor plan, **registrar** = seating charts, **photo** = exterior photos, **inferred** = none of these)
| Element | Extent (s, t; local y) | Tag |
|---|---|---|
| SE door, bay 7: bronze leaves standing open; the outer door is a veil hidden while the interior shows | t 235.75..237.55, sill at the site plane (walk plinth + 3 steps outside), head 2.9 | photo (doorway, bronze) + plan (opening, steps) |
| Entrance stair hall | s 155.88..164.5, t 234.65..239.1, ceiling 6.4 | plan (walls) |
| — vestibule at grade, then up flight 1 (5 risers), mid landing, up flight 2 (5 risers), upper landing to the corridor | flights s 157.0..158.4 and 161.3..162.7; landing 0.895; floor 1 at 1.75 | plan (flight positions, the UP arrow, landing length); riser heights inferred |
| — closed bronze double doors DN to the ground floor off the mid landing | SE side wall, s ~159.85 | plan (door) + inferred (closed) |
| — tall window over the door, lantern pendants | SE wall, y 4.0..6.2 | photo (the stair window over each doorway) |
| Corridor | s 164.5..167.6 (clear 164.65..167.33), t 213..249, floor 1.75, ceiling 4.95 | plan |
| — open hall doors on the NW side | t 220.3 / 229.55 (SW hall), 233.1 / 245.98 (NE hall), 1.5 m wide | plan |
| — closed doors on the SE side, closed double doors at both ends | SE side t 217.6, 225.4, 229.8, 241.5, 246.6; ends t 213 / 249 | plan (door positions) + inferred (closed) |
| — notice boards, drinking fountain, ceiling grid | NW wall | inferred |
| SW hall | s 167.6..187.2, t 214.8..230.5, chamfered front corners, ceiling 7.6 | plan |
| NE hall | s 167.6..187.2, t 231.9..247.2, chamfered front corners, ceiling 7.6 | plan |
| — 14 tiered rows, A (front) to N (back), 0.83 m pitch; blocks of 5, 11 and 5 seats; two aisles | row A front edge s 182.2; aisles t 218.27..219.49 / 226.31..227.54 (SW), 234.9..236.1 / 242.9..243.97 (NE) | plan (rows, aisles) + registrar (row letters, seats per block) |
| — outer block rows G..K left open (wheelchair places) | outer block | plan + registrar |
| — back cross-aisle; risers up from the door landings | SW: one riser at t 227.7 (1.92 / 1.75); NE: two each side (2.09 / 1.92 / 1.75) | plan (the UP marks) + inferred (levels) |
| — pit at grade, demonstration bench, lectern; two tiers of sliding chalkboards; lowered projection screen | front wall s 187.2 | plan (bench outline) + inferred (boards, screen, apparatus) |
| — closed doors in the chamfers (to the prep room and vestibule) | chamfer midpoints | plan (doors) + inferred (closed) |
| — walnut acoustic panels, clock, light strips | side walls, ceiling | inferred |

### Deviations from the plan
- **SE steps moved to the walk's end.** The plan has a few exterior steps up to the SE door. In the game the door sill is
  at the module's floor (0.04, world ≈1.07). The drawn site plane (lawns and walks) sits at that level too, but on this side
  the terrain is ≈0.56 m lower (world 0.47). So the SE door walk is a concrete plinth flush with the sill (t 235.4..237.9,
  now on the door's axis; dev drew it at t 236.4..238.9). Three steps of ≈0.19 m at its outer end (s 145.9..146.5) go down
  to the ground, and each step and the plinth have colliders. The step count follows the plan ("a few"); riser heights and
  tread depths (0.30) are inferred.
- **SE lawn (existing, out of scope).** The SE lawn strip is drawn at the site plane like the walk, but its collider ground is
  the terrain, ≈0.56 m lower. This was already the case on dev: someone walking on that lawn sinks into it. Only the walk
  route to the door is fixed here.
- **Door position.** The model's bay-7 doorway is at t 236.65 ± 0.9. The plan opening is t 235.8..238.5, so the game's door is
  0.6 m narrower and sits at the SW end of that opening.
- **Closed doors.** The SE-side rooms, the corridor ends, the DN doors and the chamfer doors are not walk-in. They are drawn shut
  and the walls behind them are solid.
- **SW hall lower door.** The plan's riser at t 227.7 makes the SW hall's lower door landing one 0.17 m step below the back aisle.
- **Screen size.** The screen is 7.2 × 4.05 m (27′ diagonal). The hall is wide enough for 30′, but the chalkboards would then
  disappear behind it.
- **Heights.** The plan gives no levels. Floor 1 at 1.75, the ceilings, the tier rise and the cross-aisle levels are all
  inferred.
- **Wheelchair gaps.** Each hall's gap is in its outer block. The SW hall chart also shows partial seats in row H and a
  missing right-block seat run; the game simply opens rows G..K.
- **Upper floors and the ground floor** are not walk-in. Everything outside the cut is solid.
- **Terrazzo grain.** The terrazzo texture repeats every 0.5 m (repeat 2.0 per metre), so the chips read at ≈1 cm, like the
  real cement-matrix floors. Repeat 0.3 made the chips look like gravel.
- **Corridor corner shading (known, renderer-wide).** In the 2.7 m corridor, the corners where the walls meet the floor and
  the ceiling near the camera get soft dark wedges. This comes from the game's global screen-space AO (`render.js`,
  `aoRadius` 0.9), whose sample radius is large relative to a narrow corridor seen close up. It is not geometry, and the
  interior cannot opt out, so it is left for the renderer owner.

### Colliders (eager, dry kit)
- `phys.js` splits its footprint solids: `HR1` + `HR2` (the main ring less the corridor and stair-hall keyhole) and `LOW1`
  (the lecture block less the halls) replace `HR` / `LOW` as colliders. The drawn shell is unchanged.
- The interior adds its own solids from the dry kit: walls, flights, landings, the corridor and hall floors, the tier blocks,
  seat blocks (aisles stay walkable), the bench and lectern, the leftovers between and beside the halls, and the roofs over
  the cut, up to the LOW roof (8.4) or the main roof (16.4).
- `phys.js` also adds 3 solids outside the door: the SE walk plinth (`SE_WALK`, top 0.034) and two steps (`SE_STEPS`, tops
  −0.153 / −0.34). All three extend down to −1.06.
- Audit rect for the lander: the whole module, squares **−64,−448 .. 128,−192**. The colliders change in world x ~37..95,
  z −308..−252. A raw audit on this branch (run before the SE walk solids were added) gives `modules.phys` fixes identical to the committed ones (13 adds, all
  outside the building), so `collision-fixes.json` needs no change. Only the bake does.

### Verification
All results below are from a local bake on this branch (on dev 3a9d1f95: 2250/2250 exact, sha256 edef4274…; collision files reverted,
not committed). The lander does the real bake.

- **Capsule walk** (r 0.32, h 1.8, 3 m/s, 36 legs; every leg `ok`). The route runs from the ground outside (y −0.56), up the
  3 steps onto the walk plinth (0.03), through the door and vestibule (0.04), up flight 1 to the landing (0.90) and flight 2 to
  the corridor (1.75). It then enters the SW hall by its upper door (back aisle 1.92), goes down aisle 2 to the pit (0.04),
  along the pit, up aisle 1 and out by the lower door. The NE hall is next: in by its door (back aisle 2.09 over the risers),
  down aisle 1, along the pit, up aisle 2 and out by door 2. Last, back along the corridor, down both flights, over the
  plinth and down the steps to the ground.
- **Pushes** (walk into a wall and record where it stops):
  - Every wall held, with no fall-through: corridor E, W, S end and N end; both halls' front walls; the SW outer chamfer; the
    seat blocks crossed side-on (the SW hall drops 0.06 between rows); the demo bench; the NE back wall; the stair hall's S
    and N walls.
  - The diagonal "vestibule jamb" push goes out of the door and drops off the side of the walk plinth onto the ground (−0.56)
    beside the bike rack. That is expected: it is aimed outside.
- **Photo comparison** (`docs/alt/shots/academic-eng/int-phys-plan-ext-sbs.jpg`, Herzog 2016 next to the game):
  - Matches: the limestone doorway (pilasters, hood and cap, bronze leaves in a 0.3 m reveal), the brick and limestone belt
    at the sill, and the glass-block or 6-light windows above.
  - Differs: the photo shows the NE main entrance (three doorways). The SE door is the same doorway design, and none of the
    photos cover the SE door itself. Its walk plinth and steps come from the plan, with inferred heights.
  - No interior photos exist, so the halls are compared only against the plan and the registrar seat counts per block.
- **Shots** (`docs/alt/shots/academic-eng/int-phys-plan-*.jpg`): ext, ext-steps, vestibule, stair, stair-down, corridor-n,
  corridor-s, hall-sw-{back,pit,side}, hall-ne-{back,pit,front}, night-{ext-steps,hall-sw-back,corridor-n}, ext-sbs.
- **Budget** (STRICT `interior-budget.mjs`): ok, no live breaches. 16 draws, 0 shadow, 26,192 tris, 7 lights, 5/7 own textures
  (17.7 MB), 2.4 MB geometry, slice 2.5 ms (sync 0), build 104 ms, show worst 15 ms. The two canvases (chalkboards, screen)
  are painted one per frame; doing both in the build call was a 16.9 ms slice.
- **interior-perf:** inside 81 fps (p95 13.9 ms). Approach: 87.7 fps, worst 29.6 ms, 0 frames over 50 ms, 0 new programs.
- **saltline-check** `at=phys&interiors=eager` (plus `&tod=night` and `&walk=1`): 0 errors. **cpu-check** `--hot=phys`: OK (28).
