# Wetherill Laboratory of Chemistry (WTHR): entrance lobby, Leighty Commons, Catalyst Cafe and Room 200 (layout spec)

Module: `packages/saltline/src/campus/hotspots/wetherill.js`. Plan and geometry:
`hotspots/lib/alt-academic-core-wetherill-interior.js` (`wetherillPlan`, `wetherillInteriorWarm`,
`wetherillInteriorMats`, `wetherillShellSolids`, `WTHR_ROOMS`, `WTHR_SEE`, `WTI`).

The interior is walk-in through the centre door of the limestone pavilion. The door opens into the entrance lobby at
sill level. Two flights climb west and east to the main floor (floor 2), and a half flight between them goes down to
the lower corridor (closed STAIR door). On the main floor, the north corridor runs past a curved bench nook between the
two doors of Room 200. Leighty Commons is to the west and the Catalyst Cafe to the east, and the side corridors run
out to the stairs and the elevator. Room 200 is a raked lecture hall, entered at its back cross aisle, with fifteen
rows down to the stage and a rear balcony. The balcony is visual only. All other rooms are closed doors.

The interior frame is origin [XC, ZP] = (81.855, 122.15), at the pavilion's front face on the door axis, with yaw π.
Local +z runs into the building (world north) and local +x is world west. y 0 is the centre door sill (world LAND
2.0). Main floor 2.0, lower corridor -1.0, hall stage -2.0 (world ground).

## Sources

See `sources.txt`. In short:

| Source | What it gives | Licence status |
| --- | --- | --- |
| Leighty Commons photos, `reference/alt/wetherill/interior/i11-i16` | Finishes, sculpture, busts, display wall, cafe, study counter, the hallway outside Room 200 | Purdue Chemistry, needs-clearance |
| Lecture photo, `reference/alt/wetherill/interior/i01` | Room 200: acoustic panels, demonstration bench, boards | CC BY 3.0 |
| Exterior photographs, `reference/alt/wetherill/` | Window rhythm, door positions | as listed there |
| Purdue internal floor plans, WTHR floors 1, 2 and 3 (owner's machine, **not committed**) | Room outlines, door positions, stairs, the hall's rows, room numbers | internal; only derived metres are used |

Plan registration: the plans were scaled to metres and placed on the OSM outline using the pavilion's front face and
the wing fronts.

Tags: **plan** = from the floor plan; **photo** = seen in a photo; **inferred** = a guess.

## Rooms (local metres, clear rectangles)

| Room | x0..x1, z0..z1 | Floor / ceiling | Tag |
| --- | --- | --- | --- |
| Centre door (`ed`) | -0.8..0.8, 0..0.59 | 0 / 2.38 | plan, photo (exterior) |
| Entrance lobby (`lob`, `lobC`) | -4.35..4.35, 0.59..4.58; -2.13..2.13, 4.58..5.04 | 0 / 5.45 | plan |
| Flights up west and east (`stW`, `stE`) and their landings | ±(2.13..4.25), 4.58..8.18 | 0 to 2.0 / 5.45 | plan (outline, top edge), inferred (risers) |
| Half flight down (`dn`) | -1.32..1.32, 5.04..7.39 | -1.0 / 5.45 | plan |
| North corridor (`h2`, `h2n`) | -8.36..6.22, 8.18..13.46 | 2.0 / 4.9 | plan |
| West side corridor (`h2w`) | 6.22..17.47, 10.41..13.46 | 2.0 / 4.9 | plan |
| East side corridor (`h2e`, elevator) | -13.89..-8.36, 10.41..13.46 | 2.0 / 4.9 | plan |
| Leighty Commons (`c1`, `c2`, `c3`) | 4.45..13.5, 0.59..7.61; 6.22..13.5, 7.61..10.41; 13.5..21.55, 3.37..9.85 | 2.0 / 5.45 | plan (outline), photo (finish) |
| Catalyst Cafe (`cafe`, `cfo`) | -13.57..-4.46, 0.59..7.61; -8.36..-5.3, 7.61..8.18 | 2.0 / 5.45 (slats) | plan, photo |
| Room 200 doors (`d200W`, `d200E`) | 3.47..4.99 and -5.01..-3.49, 13.46..13.92 | 2.0 / 4.3 | plan |
| Room 200 under the balcony (`h200s`) | -9.28..9.26, 13.92..18.87 | tiers / 5.5 | plan |
| Room 200 (`h200`) | -9.28..9.26, 18.87..36 | -2.0 stage / 9.5 | plan (outline, rows), photo (finish) |
| Balcony (`b300`, visual) | -9.28..9.26, 13.92..18.87 | 5.8 / 9.5 | plan (outline), inferred (seats) |

Doorways: lobby to the flights (open); the flights' landings to the north corridor; corridor to the Commons
(x 4.45..6.22) and to the cafe (`cfo`); Room 200's two doors (leaves open) onto the cross aisle. Plan.

## Elements

| Element | Tag | Notes |
| --- | --- | --- |
| Beige porcelain tile floors, plaster walls and ceilings, dark base trim | photo (Commons), inferred (corridors) | |
| Caffeine-molecule sculpture: glowing N, O and H atoms on dark hubs, steel bonds | photo | |
| Dark red marble cladding and two piers at x 13.5 | photo (finish), plan (pier positions) | |
| Department display wall (x 4.45) with the neon line and two kiosks | photo | |
| Nobel niche (x 20.65..21.55, z 4.0..9.0): busts on grey pedestals, banners, backlit fluted and mosaic strips | photo | |
| Study counter with stools and element posters (z 9.85) | photo | |
| Catalyst Cafe: teal walls, wood-slat ceiling, counter with a return, mosaic backsplash, machines, chalkboard menu, pendants, logo, 4 tables | photo | |
| Curved bench nook with teal fins and a soffit in the north corridor | photo (i16) | |
| Bronze Leighty Commons plaque in the lobby | photo | position inferred |
| Glazed exterior side doors (lobby north wall), elevator doors, closed numbered doors 222, 262, 262B, 278, 299, STAIR, KIT, EXIT | plan | closed, decorative |
| Room 200: 15 carpeted rows (1.0 m treads, 0.25 m risers), three seat banks, two aisles with half steps, tablet seats | plan (rows, aisles), inferred (riser height) | tier colliders `noNav`, aisles walkable |
| Room 200 front: screen between whiteboards, periodic table (west), acoustic panel (east), demonstration bench and lectern | photo (i01) | |
| Room 200 side walls: grey bands and Mondrian-pattern panels; ceiling light strips; projector | photo (i01) | |
| Windows: the pavilion's five main-floor bays and the PRIESTLEY / BERZELIUS bays (lobby, cafe, Commons), the first two west-wing strips (Commons) | plan | exterior glass is front-side parallax (`glassC`) for every window in `WTHR_SEE` |
| Lights: 8 point lights (lobby, Commons ×2, cafe, corridor, balcony, hall ×2) plus fixtures and fake light pools | inferred | |

## Deviations from the plans

1. The flights to the main floor are drawn as one straight run of 10 risers each (0.2 m), up to the landing at z
   7.37..8.18; the half flight down has 5. The plan shows the stair outlines and the flights' top edges only.
2. Room 200's stage is at world ground (-2.0 local) and the cross aisle at 2.0. The plan gives the row count and the
   aisles; the 0.25 m riser is inferred from the hall's depth.
3. The balcony (floor 3) is visual: parapet, two risers and three seat rows, with no way up.
4. The lower corridor (floor 1) is not built: the half flight down ends at a closed STAIR door.
5. Partitions are moved up to 0.3 m towards the shell where the plan's lines fell inside the exterior wall depth.
6. Furniture follows the photos, not the furniture plan.
7. Door plaques show room numbers only.
