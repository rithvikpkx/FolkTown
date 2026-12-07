# Hangar 6 propulsion lab (`airport-hangars`, interior of H6)

**Code:** `packages/saltline/src/campus/hotspots/lib/h6-propulsion-interior.js`, called from
`airport-hangars.js` (the H6 shed). Lazy: `interior.build` builds the meshes in about 6 ms slices on first approach. Colliders,
lights, `interiorBoxes` and `navOpen` are created at load from a dry run of the same plan, so they are eager.

Each element is tagged with its source:
- **[photo]**: matched to a reference photograph.
- **[plan]**: measured from the official space plan, HGR6-1083, 1st floor. The plan is internal: it is not committed, and
  no occupant names are used.
- **[inferred]**: neither of the above, so a design decision.

## 1. Frame

- **Local frame:**
  - The origin is the shed's north-west corner.
  - `+x` runs east along the north wall, from 0 to L = 36.29 m.
  - `+z` runs south, from 0 to D = 23.14 m, ending at the apron-door face.
  - `y` is measured up from the interior floor.
- **World mapping:** `toW(x, z) = [-1703 + 0.9869x - 0.1612z, 1185.21 + 0.1612x + 0.9869z]`. The shed is rotated about 9.3°.
- **Heights:** the interior floor is at world y ≈ -7.3, and the eye at ≈ -5.6. The eave is at SC; the ridge is RISE = 1.5 m above it.
- **Shell world bbox:** x -1706.7..-1667.2, z 1185.2..1213.9.

## 2. Plan mapping (HGR6-1083) [plan]

The plan is titled "Hangar No. 6, 1581 Aviation Drive, 32,393 SF", with north up. The modelled H6 shed is the plan's east block.

| Plan room | Model | Local x / z (m) |
|---|---|---|
| 100 Aircraft Hangar (6,086 SF) | the open lab bay | x XW=6.25..XE=29.9, the full depth |
| West room strip: 110 / 110A / 114 / 118.x | solid strip. **Room 110 is the test cell (the use is inferred).** | x 0..6.25; cell z 0..CZ=7.0 |
| East room strip: 120–132 / 1H01 / 1H02 | solid strip; doors drawn shut | x 29.9..36.29 |
| 100A (restroom / CMU box) | CMU box with a door and a collider | x 26.3..29.9, z 0.15..4.23 |
| L-shaped screen wall south of the east strip | 2 legs, 2.4 m high | x 28.0..28.12 × z 14.6..18.15; x 28..29.9 × z 14.6..14.72 |
| Column line / portal frames | frames at XF = 9.2, 15.3, 20.8, 26.9; north columns only | — |
| North doors | personnel door ND (x 15.7..16.6, exit sign); coiling door OD (x 17..20, h 3.6) | north wall |
| West partition doors | WD 10.2..11.2 (shown at z), 19.1..19.8, 19.8..20.5; window to the cell | west wall |
| East partition door | H1D 14.9..15.8 (exit sign) | east wall |
| Apron door | 6 leaves in two runs, [20.6..27.37] and [8.84..19.0], with a pier between them (x 19.0..20.6) and a personnel wicket PX0..PX1 = 19.25..20.35 (h 2.2) | south wall |

The other plan rooms are not modelled: rooms 150 (H6W, 14,034 SF), 140 Shop (H6E, 3,944 SF) and the office wing 152–174.

**Exterior** (`airport-hangars.js`) [plan]:
- The H6 shed doors are moved to u 8.92..15.69 (2 leaves) and u 17.29..27.45 (3 leaves), to line up with the interior apron door.
- The "6" sign sits over the pier, at u 15.64..17.34.

## 3. Photos

| File | Page | Image URL | Author | Licence |
|---|---|---|---|---|
| `photos/powerplant-lab-featured.jpg` | https://polytechnic.purdue.edu/facilities/powerplant-lab | https://polytechnic.purdue.edu/sites/default/files/lab-photos/powerplant-lab-featured.jpg | Purdue Polytechnic Institute | unknown (needs-clearance) |
| `photos/powerplant-lab-1.jpg` | same | https://polytechnic.purdue.edu/sites/default/files/styles/label_card/public/lab-photos/powerplant-lab-1.jpg | same | needs-clearance |
| `photos/powerplant-lab-2.jpg` | same | …/lab-photos/powerplant-lab-2.jpg | same | needs-clearance |
| `photos/powerplant-lab-3.jpg` | same | …/lab-photos/powerplant-lab-3.jpg | same | needs-clearance |

Earlier references are in `reference/alt/airport-hangars/` (see `sources.txt`): `hangar-interior-turbofan-lab.jpg`,
`engine-test-cell.jpg`, `hangar-interior-lab.jpg` and `hangar-interior-students.jpg`.

## 4. Elements

| Element | Source |
|---|---|
| Glossy white epoxy floor, yellow walk lines, painted safety box | [photo] turbofan-lab, powerplant-lab-featured |
| White painted block walls, blue stripe at 3.1 m | [photo] |
| Ribbed white deck, white rafters, red sprinkler mains, LED high bays | [photo] hangar-interior-lab |
| Room 100 extents, partitions, doors, 100A, apron door split, column lines | [plan] |
| Small turbofan on a blue stand, blue rolling platform | [photo] turbofan-lab |
| Big turbofan (PW4000-like) on a stand, south | [photo] powerplant-lab-featured |
| Flat-four piston engines on orange stands | [photo] powerplant-lab-1/2 |
| Dark tool cabinets, teaching posters, red roll cabinets, flammables cabinet | [photo] powerplant-lab-3, hangar-interior-students |
| Test cell: turboprop on a black frame, baffles, intake louvre, red prop line, DANGER sign, double door | [photo] engine-test-cell; **position in room 110 [inferred]** |
| Observation window, control desk with gauge screens | [inferred] (the size and position follow the plan's west wall) |
| Coiling-door detail (slats, hood, guides, button station) | [inferred] (the opening is [plan]) |
| L-screen height (2.4 m) | [inferred] |
| 3D printer, PROPULSION LAB banner, helicopter blade, carts, toolbox, tyre | [inferred] clutter consistent with the photos |
| The lab's use (propulsion) in Hangar 6 | [inferred]: the real Powerplant Lab is in the Terminal Hangar 2 complex, and the real test cells are NISW 108/110 |

## 5. Colliders (eager, world bboxes, rounded)

| Collider | World x | World z |
|---|---|---|
| Shell | -1706.7..-1667.2 | 1185.2..1213.9 |
| West strip, solid (cell walls inside) | -1706.7..-1698.0 | 1192.1..1209.1 |
| Test cell envelope | -1704.1..-1696.8 | 1185.2..1193.1 |
| East strip, solid | -1677.2..-1667.2 | 1190.0..1213.9 |
| 100A box | -1677.7..-1673.5 | 1189.6..1194.2 |
| L screen | -1678.3..-1675.9 | 1204.1..1207.9 |

The plan also has 24 local `solid()` furniture and partition boxes (cabinets, booths, engines, carts and so on). The lander
re-bakes once; the combined rect is H6 x ≈ -1707..-1667, z ≈ 1185..1214.

## 6. Lights (7, budget ≤ 8)

| Lights | Position (local) | Notes |
|---|---|---|
| 4 high-bay | x 12.5 / 24, y SC−0.6, z 6 / 17.5 | — |
| Test cell | (3.1, CH−0.5, 3.6) | intensity 14, distance 8 |
| Warm | (19.8, 2.8, 21.4) | by the wicket |
| Desk | (7.8, 3.0, 4.8) | intensity 8, distance 7 |

There are also fake light pools at (TFX−1.5, TFZ), (11, 19.4) and (3.1, 3.6).

## 7. Deviations from the plan

- **100A:** extended north to the wall. The plan shows it from z ≈ 1.4; the gap is probably a chase.
- **Apron door:** split at the wicket into a pier, so the exterior shed doors and the "6" sign moved to match.
- **Unbuilt line:** an unidentified grey plan line at z ≈ 4.3 is not built.
- **Room strips:** closed solids, not rooms. Their doors are drawn shut.
