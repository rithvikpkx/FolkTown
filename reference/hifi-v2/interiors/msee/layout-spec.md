# MSEE (Materials Science and Electrical Engineering): Max W. Brown Atrium (layout spec)

Module: `packages/saltline/src/campus/hotspots/msee.js` (exterior, collider split, veil). Plan and geometry:
`hotspots/lib/alt-academic-eng-int-msee.js` (`mseeInterior`, generator `plan`).

This replaces the 6 Dec interior, which guessed a one-storey atrium behind the SW arch only (a 0..18, plum Rice studio
band, a mezzanine reached by an invented stair). The new interior follows the Purdue FMS floor plans of floors B, 1, 2 and 3
and the three Purdue ECE 2019 photos. It is a **two-storey atrium across the full building depth** on the facade axis,
walk-in from **both long faces**.

Ways in (all four are the side doors beside the central arch, as on the plan; the three arch doors are fixed glazing):
1. SW face (mall side), N and S side doors → glass vestibules (1H04 / 1H05) → atrium;
2. NE face (plaza side), N and S side doors → glass vestibules (1H06 / 1H07) → atrium.

Inside: the atrium floor (1D01 study, 1D02 lounge), the grand stair 1S04 **down** to a basement landing, the SE hall 1H02
(enclosed stair door, elevator, double door at its end) and the café 104 off it. Floor 2 is a ring of slab round the void
behind limestone parapets: seen, not reached (its only stair from here is the enclosed fire stair 1S02, kept shut).

Coordinates are the interior kit's local frame: origin = msee.js frame O (80.8, −246.5), x = a (metres NE, into the building
from the SW face), z = b (metres SE along the SW face), y up from the module base (floor 1 = 0.6 = the stoop landing).

## Sources

| Source | What it gives | Licence status |
| --- | --- | --- |
| Purdue FMS floor plans, MSEE floors B, 1, 2, 3 (owner's machine, **not committed**) | Atrium outline (b 30.75..44.75, wall to wall), the OPEN TO BELOW void on floor 2 and its size, floor 3 with no void (so the atrium is two storeys), the four vestibules and their doors, the arch doors drawn as glazing, column positions, the grand stair 1S04 going down from a well with a NE semicircle, the SE hall 1H02 with stair 1S02 and elevator 1E02, café 104, room/door positions on the NW and SE walls, the floor-2 office wall and doors | internal; derived metres only, no occupant names |
| `reference/alt/msee/interior/brown-atrium-name-wall.jpg` (Purdue ECE, 2019) | The name wall: blue-grey paint, bronze "Max W. Brown Atrium" letters with a soft shadow, limestone wainscot and cap; the limestone parapet with a stainless rail round the stair well (lower left); a charcoal pier to the right; a glass storefront onto a warm wood-lined room to the left (the café); white soffit with linear LED slots | needs-clearance (already in docs/assets.md) |
| `reference/alt/msee/interior/atrium-ring-pendant.jpg` (Purdue ECE, 2019) | Three interlocking tilted white LED ring pendants on cables under a black ceiling with a grid of downlights | needs-clearance (already in docs/assets.md) |
| `reference/alt/msee/interior/rice-design-studio.jpg` (Purdue ECE, 2019) | The Rice Design Studio (plum band, maple door, white tables, blue-seat chairs, grey carpet): used only for the furniture palette, the studio itself is omitted | needs-clearance (already in docs/assets.md) |
| Existing exterior module (msee.js) | The shell: arch (r 3.7, springing 4.9), door and stair-window openings, bays, stoops | as listed in docs/assets.md |

Full URLs: `sources.txt` here and `reference/alt/msee/interior/sources.txt`. No new runtime asset: textures are the
existing `hotspots/academic-eng/granite-tile.jpg`, `maple.jpg` and `hotspots/union/limestone-buff.jpg`; the name letters
are a canvas.

Tags: **photo** = seen in a photo; **plan** = from the floor plans; **inferred** = a guess.

## Spaces (local metres)

| Space | Outline (x0, z0 .. x1, z1) | Floor / ceiling | Tag |
| --- | --- | --- | --- |
| Atrium, floor 1 | 0.45, 30.75 .. 34.65, 44.75 | 0.6 / 5.45 soffit under floor 2, 10.0 over the void | plan (outline); inferred (heights) |
| Floor-2 void (OPEN TO BELOW) | 4.5, 32.9 .. 20.5, 42.6, plus an extension 0.45..4.5 × 34.05..41.45 at the SW end | open to 10.0 | plan (void); inferred (the SW extension, widened to the arch so the fan light reads from inside) |
| Floor-2 ring | the rest of the atrium outline to the office wall x 25.7, slab 5.8 (0.35 thick) | 5.8 / 10.0 | plan; inferred (carpet, furniture) |
| SW vestibules 1H04 / 1H05 | 0.45..4.0 × 30.75..34.05 and 41.45..44.75 | 0.6 / 5.45 | plan (glass walls, doors); inferred (finish) |
| NE vestibules 1H06 / 1H07 | 31.3..34.65 × the same z ranges | 0.6 / 5.45 | plan |
| Grand stair 1S04 (down) | well 14.3..21.3 × 36.6..38.9 + NE semicircle r 1.15; upper flight 14.3..17.9 (12 risers), mid landing 17.9..19.3 at −1.56, lower flight 19.3..21.7 (8 risers) | down to −3.0 | plan (well, direction, semicircle); photo (limestone parapet, stainless rail); inferred (split into two flights, riser counts) |
| Basement landing | 21.7..24.8 × 36.1..39.4 with a closed glass door at x 24.8 | −3.0 / 0.15 | inferred (the plan's basement is not modelled; the landing stops the stair). Walkable through a hidden terrain sink with a ground hole (msee.js afterLift) |
| SE hall 1H02 | 20.4..25.7 × 44.75..53.1 | 0.6 / 4.85 | plan (stair 1S02 door, elevator 1E02, end double door); inferred (finish) |
| Café 104 | 25.7..34.65 × 44.75..53.1 | 0.6 / 3.9 | plan (outline, door off the hall); photo (glass storefront, warm wood lining); inferred (counter, tables, menu panels; unbranded) |

## Elements

| Element | Tag | Notes |
| --- | --- | --- |
| Arch doors (three, under the fan light) as fixed glazing with dark stiles and rails, both faces | plan | The doors on the exterior are veiled while the interior shows. |
| Side doors (four) with open double glass leaves | plan (positions); inferred (leaf style) | Each faces a vestibule door on the same axis. |
| Glass vestibule walls with open double doors, glass partitions to the centre bay, charcoal mullions | plan (walls, doors); inferred (glazing height 2.6, paint band above) | |
| Fan light and SW stair windows seen from inside, clear glass, plaster reveals, stone sills | plan (openings from msee.js); inferred (finish) | The NE fan and stair windows are behind solid wall (floor-2 offices) and keep the exterior parallax glass. |
| Black ceiling with a downlight grid over the void | photo | |
| White soffits with linear LED slots under floor 2 | photo | |
| Three tilted LED rings on cables, y 8.3..8.9 over the SW part of the void | photo (form); inferred (exact size and position) | |
| Name wall: blue-grey, bronze letters (7.2 × 0.9 m), limestone wainscot and cap, charcoal pier to its right | photo; plan (it is the SE atrium wall between the corridor room door and the hall) | |
| Café storefront to the left of the name wall (z 44.75, x 25.7..30) and onto the hall (x 25.7), wood-lined café, two NE windows | photo (storefront, wood); plan (outline, windows = facade bays 5, 6) | The two café windows on the NE facade are veiled while the interior shows. |
| Limestone parapet round the stair well with a stainless rail, open at the SW end (stair head) | photo | |
| Round limestone columns, r 0.45, at (12.3 / 23.6, 34.0 / 41.5) and (23.6, 45.5) | plan (positions); inferred (finish, radius) | |
| Floor-2 parapets: limestone, 1.0 high, stainless rail | inferred (matched to the photo's stair parapet) | |
| NW wall: doors 150 and 190, lab sidelights (frosted, lit) over a laptop bar | plan (doors, sidelights); inferred (bar) | |
| Floor-2 office wall x 25.7 with five doors, NW/SE floor-2 doors | plan | Closed. |
| Furniture: 1D02 lounge (blue and grey sofas, low table, round tables), 1D01 study tables with blue-seat chairs, 2D02 tables on floor 2 | inferred (palette from the Rice studio photo) | |
| Granite-look tile floor | inferred | |

## Deviations from the plan

- The floor-2 void is widened at the SW end to the arch width (0.45..4.5 × 34.05..41.45) so the fan light and stair windows
  read from the atrium; the plan shows floor-2 slab there.
- The facade axis CB is 37.75 (msee.js entrance centre, = B1/2); the plan's centre line is about 37.95.
- Floor 2 is not reachable (fire stair kept shut).
- The basement landing at the stair foot is inferred; the basement is not modelled. The stair below ground walks
  because msee.js `afterLift` sinks the physics terrain there (terrain.js `flattenPoly` opts.hidden) and cuts the
  rendered ground out of the well (opts.holes).
- The Rice Design Studio is omitted (its room on the plan could not be identified with certainty).
- The arch doors are fixed glazing (as drawn on the plan), so the arch itself is not a way in.
- The café is unbranded.

## Shots (docs/alt/shots/academic-eng/int-msee-*.jpg)

| Shot | Camera (local x, y, z → target) |
| --- | --- |
| entry | −16, 1.7, 37.75 → 0, 5.2, 37.75 (SW face from the walk) |
| vest-sw | 0.9, 2.3, 32.13 → 12, 2.7, 36.5 (SW-N vestibule into the atrium) |
| wide | 1.6, 2.3, 37.75 → 30, 4.2, 37.75 (centre bay, the full depth) |
| photo-rings | 14.5, 2.3, 33.6 → 9, 8.6, 38.2 (the ring pendants; cf. atrium-ring-pendant.jpg) |
| photo-name | 14.2, 2.3, 34.6 → 19.5, 3.2, 44.75 (cf. brown-atrium-name-wall.jpg) |
| photo-stair | 12.6, 2.3, 35.0 → 21.5, −0.8, 37.75 (stair head and parapet) |
| landing | 24.3, −1.3, 37.75 → 14, 1.6, 37.75 (looking back up the stair) |
| hall | 22.9, 2.3, 42.6 → 23.2, 2.0, 53 (SE hall) |
| cafe | 26.3, 2.3, 45.6 → 33.5, 1.9, 51.5 |
| study | 31.2, 2.3, 33.0 → 22, 3.0, 41.5 (1D01) |
| vest-ne | 34.2, 2.3, 43.37 → 22, 2.8, 38 (NE-S vestibule) |
| l2 | 10, 2.3, 41.5 → 22, 7.4, 33 (floor 2 from below) |
| entry-ne | 51.1, 1.7, 37.75 → 35.1, 5.2, 37.75 (NE face from the plaza) |
| night-entry, night-wide, night-entry-ne | as above with `&tod=night` |
