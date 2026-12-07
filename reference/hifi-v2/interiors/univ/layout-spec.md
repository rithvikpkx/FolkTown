# University Hall (UNIV): ground floor, Student Commons and F2 overlook (layout spec)

Module: `packages/saltline/src/campus/hotspots/university-hall.js`. Plan and geometry:
`hotspots/lib/alt-academic-core-univ-interior.js` (`univPlan`, `univInteriorWarm`, `univInteriorMats`,
`univShellSolids`, `UNIV_ROOMS`, `UNIV_SEE`, `UI`).

The interior is walk-in through all three pavilion doors (both east, north-west). The east doors open into the
pavilion vestibules (1H03 south, 1H04 north). An iron-and-glass screen with a pair of open glass doors leads from each
vestibule into a cross corridor (1H01 south, 1H06 north), and both corridors open into the two-storey Student Commons
(113). The north-west door opens into stair 1S02, which climbs to F2: the west corridor (2H02) and the north corridor
(2H06) lead round the stair head to the Academy Overlook (237) on the east side of the void. Classroom 129 opens off
1H06. All other rooms are closed doors.

The interior frame is the module's local frame: origin (-95.3, 224.3), yaw 0.005, baseY 0. The kit's `toW` is
university-hall.js `W()`. x runs east (towards the Memorial Mall) and z runs south. F1 is at 1.9 (the entrance
landings), F2 at 6.6.

## Sources

See `sources.txt`. In short:

| Source | What it gives | Licence status |
| --- | --- | --- |
| Commons and Overlook renderings, `reference/alt/univ/interior/` | Finishes, ceiling, columns, railing, feature wall, furniture, sconces, EXIT signs | Purdue publicity, needs-clearance |
| Reinstalled-column photo, same folder | Column profile | Purdue publicity, needs-clearance |
| Exterior photographs, `reference/alt/univ/` | Window rhythm, door positions | as listed there |
| Purdue internal floor plans, UNIV floors G, 1 and 2 (owner's machine, **not committed**) | Room outlines, door positions, room numbers | internal; only derived metres are used |

Plan registration: the plans were scaled and rotated onto the OSM outline (the pavilion jogs and the end walls).

Tags: **plan** = from the floor plan; **photo** = seen in a rendering or photo; **inferred** = a guess.

## Rooms (local metres, clear rectangles)

| Room | x0..x1, z0..z1 | Floor / ceiling | Tag |
| --- | --- | --- | --- |
| Commons void (`cv`) | -3.3..3.3, -2.8..6.0 | 1.9 / 11.75 (coffers; surround 11.2) | plan (outline), photo (finish) |
| Commons west aisle (`cw1`) | -8.75..-3.3, -2.8..6.0 | 1.9 / 6.2 | plan |
| Commons east aisle (`ce1`, slat ceiling) | 3.3..8.75, -2.8..6.0 | 1.9 / 6.2 | plan, photo |
| North-west lobby (`lob`, elevator) | -5.2..-3.3, -6.0..-2.8 | 1.9 / 6.2 | plan |
| North-east bay (`bay`) | 3.4..8.75, -6.0..-2.8 | 1.9 / 6.2 | plan |
| Huddle room 136 (glass east side) | 0..3.2, -6.0..-3.0 | 1.9 / 4.8 | plan |
| F2 west corridor 2H02 (`bw`) | -6.6..-3.3, -6.0..6.0 | 6.6 / 11.2 | plan |
| Academy Overlook 237 (`be`) | 3.3..8.75, -6.0..6.0 | 6.6 / 11.2 | plan, photo |
| Conference 217 (glass east side) | -8.75..-6.8, -2.4..2.1 | 6.6 / 9.9 | plan |
| Study alcove 213 | -8.75..-6.6, 2.9..6.0 | 6.6 / 11.2 | plan |
| F2 north corridor 2H06 (`h26`, `h2e`) | -3.1..5.3, -11.3..-7.9; 3.4..5.3, -7.9..-6.5 | 6.6 / 10.3 | plan |
| North corridor 1H06 (`h6`, `h6e`) | -3.1..6.5, -11.3..-7.9; 3.4..6.5, -7.9..-6.5 | 1.9 / 5.6 | plan |
| North vestibule 1H04 (`v4`) | 6.7..10.35, -11.3..-6.5 | 1.9 / 5.6 | plan |
| Stair 1S02 (`st`) | -10.35..-3.3, -11.3..-6.5 | 1.9 / 10.9 | plan (outline), inferred (flights) |
| Classroom 129 | 0.25..8.75, -21.15..-11.75 | 1.9 / 5.6 | plan (position), see deviations |
| South corridor 1H01 (`h1`, `h1w`, `h1e`) | -5.3..6.5, 7.9..11.3; -5.3..-3.4 and 3.4..6.5, 6.5..7.9 | 1.9 / 5.6 | plan |
| South vestibule 1H03 (`v3`) | 6.7..10.35, 6.5..11.3 | 1.9 / 5.6 | plan |

Doorways (open, oak-cased): Commons to 1H06 (x 3.8..5.6) and to 1H01 (x -5.3..-3.4 and 3.85..5.9); lobby to the stair
(x -4.9..-3.5); stair to 1H06 and to 2H06 (z -9.4..-8.4); 1H06 to classroom 129 (x 0.9..1.9); 2H06 to the Overlook
(x 3.6..5.1); F2 landing to 2H02 (x -4.9..-3.5); bay to huddle 136 (x 3.2..3.4, z -4.2..-3.3); 2H02 to
conference 217 (x -6.8..-6.6, z -2.25..-1.35). Exterior doors: z +-8.15..9.65 at x 10.35..10.8 (east) and
x -10.8..-10.35 (west), head 5.35. All plan.

## Elements

| Element | Tag | Notes |
| --- | --- | --- |
| Oak coffered ceiling over the void (5 x 7 coffers, recess 11.75) in a white surround (11.2) with square downlights | photo | |
| Four cast-iron columns on the balcony edges at x +-3.45, z -2.65 / 2.93, two storeys (lathe profiles: sleeve base, collar band, flare under a square cap plate) | photo (form), plan (count, z) | |
| Steel fascia beams and a cast-iron filigree railing (alpha texture) with an oak/brass handrail on both void edges | photo | |
| Feature wall closing the south side of the void (dark panel, oak grid, plank books, framed screen) | photo | |
| Oak slat ceiling over the east aisle | photo | |
| Marble floors, patterned carpet under the cafe tables, oak wainscot with cap rail | photo | corridors and stair inferred |
| Windows: oak reveals, stool, apron, casing; round-cornered surround bead in the wainscoted rooms; plaster tympanum behind the arched F2 heads | photo (Commons), inferred (elsewhere) | exterior glass is front-side clear-ish parallax (`glassC`) for every window in `UNIV_SEE` |
| Iron-and-glass vestibule screens with a pair of open glass doors and hanging EXIT signs | inferred (plan gives the door line) | |
| Glass partitions of huddle 136 and conference 217 (`surface: 'glass'` colliders) | plan (position), inferred (glazing) | |
| Elevator doors (steel) on the lobby and the F2 landing | plan | closed, decorative |
| Closed oak doors with room-number plaques: 101, 107, 119, 121, 127, 227, 229, 235 and the 1S01 STAIR door; plaques by the open doorways 129, 136, 213, 217 | plan | |
| Stair 1S02: 13 risers west from x -5.22 to a mid landing (x -10.35..-8.73, top 4.45), 11 risers east to the F2 landing (x -5.76..-3.3), railings at the landing edges | inferred | |
| Furniture: cafe tables with walnut chairs in the void, high oak counter with stools (west aisle), burgundy booths and ottomans (east aisle and Overlook), study desks (Overlook, 213), conference table (217), corridor benches, cork boards, brass sconces | photo (Commons, Overlook), inferred (elsewhere) | |
| Classroom 129: whiteboard and projector case on the west wall, 36 tablet-arm chairs in two blocks, teacher desk, clock | inferred | |
| Lights: 8 warm-white point lights (void, aisles, Overlook, both corridors, stair, classroom) plus fixtures and fake light pools | inferred | |

## Deviations from the plans

1. The renderings' oak stair inside the Commons (the old model's north-edge flight) is removed: the plans have no stair
   in the void. F2 is reached by 1S02 only.
2. The plans put the elevator and huddle room 236 over 136 on F2, so there is no north balcony: the void's north side
   is a wall up to 11.2 with an iron fascia plate, and 2H02 and the Overlook join through 2H06 (as in the plan).
3. Partitions are moved 0.25 to 0.5 m towards the shell where the plan's lines fell inside the exterior wall depth
   (the model's walls are 0.45 m thick at the centre range).
4. Classroom 129's north end wall is at z -21.15 (the end wall's inner face) where the plan has -20.33 (the plan shows
   a service strip; omitted).
5. The columns stand at x +-3.45 where the plan has +-3.6, so they sit on the fascia line the renderings show.
6. 1S02's flight split (13 / 11), its mid landing over the upper part of the west door (head 5.35, landing soffit
   4.15) and the walk-under from the west door are inferred; the plan shows the stair hall outline and the door only.
7. No stair down to G; stair 1S01 (south-west) is a closed door. The west F2 rooms are closed except conference 217
   (glass) and study alcove 213.
8. Furniture follows the renderings (counter west, booths east), not the furniture plan.
9. Door plaques show room numbers only.
