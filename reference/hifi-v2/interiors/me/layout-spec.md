# Mechanical Engineering, Gatewood Wing: Hollander atrium, east entry and lecture hall (layout spec)

Module: `packages/saltline/src/campus/hotspots/me.js`. Plan and geometry:
`hotspots/lib/alt-academic-eng-int-me.js` (`meInterior()`, `meCuts()`).

The interior is walk-in. You enter through the east door on the MID block (MIDW face 3, world ≈ (101.6, −73.6)), pass two
glass vestibule screens, walk west along the entry corridor into the two-storey Dr. Milton B. Hollander atrium (world
centre ≈ (84, −90)), and from the atrium go through either of two door alcoves in the room strip into the tiered lecture
hall behind it (world centre ≈ (97.7, −100.4)). The upper level (offices, commons, gallery round the void, the Heavilon
clock balcony, the skylight well) is visual only: it is seen from the atrium floor and has no colliders.

Frame: the me module's st frame (`alt-academic-eng-phys-kit.js`): local x = s, local z = t, world = s·U + t·V with
U = (−0.6363, −0.7714), V = (0.7714, −0.6363); baseY 0, floor at 0.02. The Gatewood frame GF (origin (42.7, −74.9), u along
(0.98491, 0.17304)) gives the Gatewood lines: the big block's north face v = 22, the atrium's south wall v = 18.1, the
void edge v = 19, the upper office front v = 16.2.

## Sources

| Source | What it gives | Licence status |
| --- | --- | --- |
| Purdue FMS floor plans, ME floors 1 and 2 (owner's machine via `tools/plans`, **not committed**), registered to the me.js massing (IoU .839) | Outline of the atrium, corridor and vestibule; the east door and the two vestibule screens; the lab glazing and doors on the south-west wall; the room strip; the lecture hall (door alcoves, recessed board wall, tier lines, side ramps); the two-storey void, column and clock balcony; second-floor office front, commons and skylight | internal; only derived metres are used |
| `reference/alt/me/interior/` (five Purdue ME tour photos, `sources.txt`) | Terrazzo floor, cream panel walls, oak doors, acoustic tile ceilings, glass-guard gallery with a wood rail, the Heavilon Hall clock (Roman dial with a clear centre, brown tube arches, green cast-iron movement, pendulum in a glass case), the ochre commons, the history wall | unknown, **needs-clearance** |
| `commons-me-toys.jpg` (A Hazy, Wikimedia Commons) | The toy museum cases | CC BY-SA 4.0 |
| Purdue Registrar room data for the lecture hall | 120 stations at fixed tables on a tiered floor, large AV screen, 30 ft chalkboard, wheelchair places | public listing; facts only |

Tags: **plan** = from the registered floor plan; **photo** = seen in a photo; **registrar** = from the registrar listing;
**inferred** = a guess.

## Rooms (st metres; world = s·U + t·V)

| Room | Outline | Ceiling | Tag |
| --- | --- | --- | --- |
| East vestibule | MIDW face 3, u −0.36..4.24, depth to 5.76 (west) / t 130.7 (east); screens at depth 2.10 and 4.89, door opening u 1.05..3.41 | 4.1 | plan |
| Entry corridor | from the vestibule to the atrium, north wall t 130.7 (s −5.7..4.5), south wall a1 → (−1.63, 127.33) → (0.64, 125.37) | 4.1 | plan (outline); inferred (height) |
| Hollander atrium | south wall GF v = 18.1 from (2.93, 128.06) to s = 25.86; east wall s = 25.86 to t 130.46; north side the room strip and the two alcoves | 4.1 (tile), 8.1 over the void | plan (outline); photo (finishes); inferred (heights) |
| Two-storey void | GF v = 19 line to t 127.3, (21.5, 127.3), (21.5, 121.5), (25.86, 121.5) | 8.1, skylight well to 8.9 | plan |
| Room strip (solid) | s 7.32..23.23, t 128.8..133.46 with the board-wall recess | solid | plan |
| Lecture hall | s 4.70..25.89, t 131.42..147.25 (alcoves s 5.05..7.32 and 23.23..25.52); flat front to t 137.7, tiers at 137.7 / 140.6 / 143.7 (+0.18 each) | 4.1 | plan (outline, tier lines, ramps); registrar (seats); inferred (heights) |
| Clock balcony (visual) | s 14..17.5, t 124.8..127.3, soffit 3.85 | upper level | plan (position); photo (clock) |
| Upper level (visual) | office front GF v = 16.2 round to (4.5, 133); floor 4.6, ceiling 8.1 | 8.1 | plan (outline); photo (commons ochre, gallery) |
| Skylight well (visual) | GF u 28..40, v 22.3..24.8, under me.js's sloped glazing | 8.9 | plan (position); photo |

## Elements

| Element | Tag | Notes |
| --- | --- | --- |
| East entry door in the MID facade (face 3), outer leaves standing open | plan (position); inferred (leaves) | me.js now puts its door on face 3 (one bay); the door and its glass are in the veil, hidden while the interior is shown. The old SE door on face 5 is gone. |
| Two glass vestibule screens with centre door pairs, dark frames, entry mats, the "Mechanical Engineering" sign | plan (screens); inferred (frames, sign) | |
| Terrazzo floor (cream, fine speckle), env reflection desaturated | photo | canvas |
| Cream two-tier wall panels with reveals and a dark base band | photo | canvas |
| Lab glazing on the south-west wall (deep reveals, lit workshop backdrop, school band above) | plan (glazing position); photo (look) | |
| Oak doors at the plan door positions on the atrium and corridor walls | plan (positions); photo (finish) | closed, decorative |
| Toy museum cases on the room strip's atrium face | photo | lit canvas of toys |
| Wall screen and school banner, the column under the void corner | plan (column); inferred (screen, banner) | |
| Acoustic tile ceiling at 4.1 with downlights; tile over the void at 8.1 | photo | |
| Void fascias, frosted glass guards with a wood rail, the atrium name on the fascia | photo | |
| Upper walls, office doors, commons (ochre), posters, upper columns, lounge | plan (outline); photo (commons colour) | visual only |
| Heavilon Hall clock (1895) on the balcony facing −t: Roman dial ring with a clear centre, hands, brown tube arches, green cast-iron movement on a wood plinth, pendulum rod into a glass case under the balcony, bronze plaque | photo | dial centre (15.75, 6.8, 125.4) |
| Lecture hall: three tiers with white risers and a band, carpet, two side ramps to the first tier with curbs and steel rails | plan (tiers, ramps); registrar (wheelchair places) | |
| 120 stations: oak tables in rows (2 per tier, 8/10/12 seats per half), navy task chairs, centre aisle s 15..16.2 | registrar (count); inferred (layout within the tiers) | |
| 30 ft chalkboard on the recessed board wall, AV screen above, lectern, instructor table, ceiling projector | registrar (board, screen); plan (recess); inferred (furniture) | |
| Oak wainscot to 1 m, cream panels, chair rail, tile ceiling with light strips | inferred | |
| Atrium furniture: oak benches, high tables, bins, planter | inferred | interior-only colliders |
| 8 warm point lights, no shadows | inferred | |

## Colliders and solids

- me.js splits the MID solid with `meCuts()`: the west part (MIDW 0..3 + `nw`, closing on the Gatewood east face) and the
  east part (`se`, from the Gatewood north face round the atrium's east wall, the lecture hall and the corridor's north wall
  back to the door, + MIDW 4..14). The Gatewood block loses its north strip over the atrium (`gbb`).
- The interior supplies the floor slabs, the walls, the room strip, the tiers, ramps, seat rows, furniture, the vestibule
  screens and the roof colliders (ground ceiling to the MID roof, the void to the roof, the Gatewood strip to 16.4).
- Solid indices changed (MID is now indices 4 and 5); the 9 `me` adds in collision-fixes.json lie outside the cut area, but
  the lander must re-bake and re-audit me.

## Deviations

- The upper level is not walkable (no stair modelled; the plan's stairs are in closed rooms).
- The room strip's rooms and the south-west labs are shown only as walls, doors and glazing.
- Seat layout within the tiers is inferred to match the registrar count.
