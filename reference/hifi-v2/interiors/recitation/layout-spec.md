# Recitation Building / Helen B. Schleman Hall (SCHM): ground-floor interior (layout spec)

Module: `packages/saltline/src/campus/hotspots/recitation.js`. Plan and geometry:
`hotspots/lib/alt-academic-core-recitation-interior.js` (`recPlan`, `recInteriorMats`, `recShellSolids`, `REC`).

The interior is walk-in through both east porch doors. Each door opens into a vestibule. A bronze glazed screen (a door,
side lites and a transom) leads from the vestibule into the cross corridor that runs west to the north-south spine
corridor. From the spine you can reach:
- classrooms 103 and 108 behind the east centre range windows;
- classrooms 113 and 122 in the north and south end pavilions;
- the two stairs, one beside each cross corridor, up to the F2 corridor.

The interior frame is the module's local frame: origin (-96.52, 164.6), yaw 0.0207, baseY 0. The kit's `toW` is
recitation.js `W()`. x runs east (towards Oval Drive) and z runs south. F1 is at 0.39 (the porch landing).

## Sources

See `sources.txt`. In short:

| Source | What it gives | Licence status |
| --- | --- | --- |
| Exterior photographs, `reference/alt/recitation/` | Porch doors and transoms, window rhythm, vestibule depth seen through the doors, the west stair window | as listed there (needs-clearance) |
| Purdue internal floor plans, SCHM floors 1 and 2 (owner's machine, **not committed**) | Room outlines, door positions, room numbers | internal; only derived metres are used |

No free interior photographs were found (Wikimedia Commons, Openverse, Purdue News, general web search, 2026-12-07).
All finishes are therefore **inferred**, chosen to fit a 1923 Purdue classroom block.

Tags: **photo** = seen in a photo; **plan** = from the floor plan; **inferred** = a guess.

## Rooms (local metres; the north copy mirrors z)

| Room | Clear rectangle (x0..x1, z0..z1) | Floor / ceiling | Tag |
| --- | --- | --- | --- |
| Spine corridor | -1.9..1.9, -13.1..13.1 | 0.39 / 4.15 | plan |
| Cross corridors (S, N) | -7.15..6.3, 13.1..16.36 | 0.39 / 4.15 | plan |
| Cross corridor west ends | -9.68..-7.15, 11.7..16.36 | 0.39 / 4.15 | plan |
| Vestibules | 6.5..8.51, 11.25..16.36 | 0.39 / 4.15 | plan (position); moved inside (see deviations) |
| Stair halls | -6.97..-2.05, 9.7..12.96 | 0.39 / 8.5 | plan (position); inferred (stair form) |
| Pavilion bays | -4.86..4.84, 16.36..19.53 | 0.39 / 4.15 | plan |
| Classrooms 122 (S) / 113 (N) | -4.76..4.74, 19.73..25.74 | 0.39 / 4.15 | plan |
| Classroom 108 | 2.1..8.51, -10.1..2.54 | 0.39 / 4.15 | plan (position); 103/108 wall moved (see deviations) |
| Classroom 103 | 2.1..8.51, 2.74..10.1 | 0.39 / 4.15 | plan |
| Elevator alcove (S only) | 1.9..3.8, 10.3..12.9 | 0.39 / 4.15 | plan |
| F2 corridor slice | -1.9..1.9, -12.9..12.9 | 4.65 / 8.5 | plan |

## Elements

| Element | Tag | Notes |
| --- | --- | --- |
| East porch doors: bronze double doors with a 4-light transom; in the interior the leaves stand open out onto the landing | photo (exterior); inferred (open) | While the interior is shown, the exterior's closed leaves (the E buckets: frameE, pullE, glassE, decalE) are hidden and the transom glass (glassT) goes clear. |
| Ground-floor windows into built rooms (glassG) | photo | These swap from parallax glass to clear glass (`rc_clear`, tint 0x9fb2b8, alpha 0.2..0.82) while the interior is shown. |
| Window reveals, oak stools, aprons and casings on the inside of the 0.35 m wall | inferred | Built from the WIN face table, matched to recitation.js GF bays (sill 1.35, head 4.0). |
| Bronze glazed screens between the vestibules and the cross corridors: a centre door standing open, side lites, transom | inferred | A typical 1920s entrance screen. |
| Corridors: terrazzo with brass divider strips, oak-capped wainscot to 1.2 m, plaster above, a plaster ceiling with fixture strips | inferred | Canvas terrazzo texture. |
| Closed oak doors with vision lites, steel frames and bronze room-number plaques (numbers only) | plan (positions, numbers); inferred (finish) | DECO face table. ELEV marks elevator doors. |
| Classrooms: VCT floor, slate board with a chalk tray, teacher desk, rows of tablet-arm chairs, a clock | inferred | |
| Stairs: two stone flights (1.56 m wide, 0.28 m treads), a landing at 2.52, bronze rails | plan (position); inferred (form) | Kit `stairs`, per-step colliders. |
| Bay columns at the cross-corridor / bay junction | plan | Kit `column`, with colliders. |
| Corkboards, EXIT signs, a bench, vending machines, a drinking fountain | inferred | Fixtures have colliders. |

## Deviations and simplifications

- **Vestibules moved inside.** The vestibules sit inside the east wall line (x 6.5..8.51) behind the porch doors, so the
  porch landing stays as on the exterior.
- **Step-face door omitted.** The plan's door on the west step face is not built (the wall stays closed).
- **103/108 wall** sits at z 2.54..2.74 between the two rooms, and the rooms' outer corridor walls at z ±10.1, to line up
  with the exterior window bays.
- **Elevator alcove** is on the south side only.
- **Stairs simplified**: two straight flights and a landing, 1.56 m wide, in each stair hall.
- **West porch door stays closed** (follow-up): its interior would need the west cross-corridor end to reach the porch.
- **F2** is only a corridor slice with closed doors. The F3 stair and the rest of the upper floors are not built.
- **Finishes are inferred** (no interior photos).
- **Inward muntins dropped.** The exterior window bars are double-sided, so they read from inside too.

## Colliders

The footprint prism solid is replaced by `recShellSolids(RING)` (113 solids): the ring minus the room rectangles. They
form full-height walls, the floor under the rooms, the slabs between storeys and the roof mass over them (`proxyFrom 0`).
The plan's dry pass adds 60 more colliders (stairs, landings, closets, columns, furniture, fixtures). Both east porches
gain a stoop solid (top 0.2) and a landing solid (top 0.39); floor() already returned these heights. The total is 196
solids, up from 20. **These collider changes need the lander's re-bake.** `collision-fixes.json` has no recitation
entries.

## Budgets

| Measure | Result |
|---|---|
| Interior draws / tris | 21 / 31,040 |
| Lights | 8 interior lamps, 0 shadow draws |
| Own textures | 6 (terrazzo, VCT, slate board, sign/clock/cork atlas 1024x512, EXIT canvases; oak.jpg shared with University Hall) |
| Gate (`interior-budget.mjs recitation`, STRICT) | ok, no breaches: slice 6.3 ms, lazy build 76 ms, first show worst 34 ms; own textures ~6.4 MB, geometry 2.8 MB |
| Exterior near | 42,022 tris / 23 draws (dev 41,968 / 17: the E, G and T buckets) |
