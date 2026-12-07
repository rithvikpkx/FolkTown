# Hovde Hall of Administration (HOVD): hero interior (layout spec)

Module: `packages/saltline/src/campus/hotspots/hovde.js`. Plan and geometry:
`hotspots/lib/alt-academic-core-hovde-interior.js` (`hovdePlan` generator, `HVI`, `HV_ATLAS`, `hovdeInteriorMats`).

This replaces the 6 Dec interior (an invented entrance lobby with a terrazzo seal and an imperial stair under a laylight;
see `docs/alt/academic-core.md`). The new interior follows the campus floor plans of the first (portico) floor and the
photographs listed below. It covers the entrance floor's public spine: the vestibule, the main hall, the cross corridor,
the two stair halls up to the second-floor landings, the rear hall toward the Elliott bridge, and conference room 119.
Every other room is a closed door.

The way in is the **centre bronze door of the portico** (the two side pairs stay closed):
1. the vestibule behind the portico wall (tan marble lining, three bronze door pairs, a glazed bronze screen with its
   centre pair open);
2. the main hall (z −6.9..−3.09);
3. the cross corridor along the full width of the centre block and the inner wings (|x| ≤ 12.77);
4. the two stair halls off the corridor: one straight marble flight each side behind a solid walnut parapet, up to a
   landing at the corridor end with a closed second-floor door, and a low nook under each landing;
5. the rear hall (|x| ≤ 3.7, to z 9.05) with the glazed doors to the Elliott bridge, the restroom door and the doorway
   into room 119.

Coordinates are hovde.js's local frame: x along the facade (+x is the viewer's left when facing into the building), −z
toward the front (the fountain), y up from the first floor (the porch, 2.75 m above the module base). `W(x, z)` in
hovde.js (origin (−31.77, −105.32), yaw −0.8831) maps to world.

## Sources

| Source | What it gives | Licence status |
| --- | --- | --- |
| Purdue internal campus floor plans, HOVD first floor (owner's machine, **not committed**) | Room outlines and door positions: the vestibule and its screen wall, the main hall, the cross corridor and its office doors, the elevator, the two stair halls and their flights, the rear hall, the restrooms, room 119 and its chase notch, the bridge doors | internal; only derived metres are used, no occupant names |
| `photo-stair-1.jpg` (dashdrum, Flickr) | The stair foot: a solid dark walnut panelled parapet with a flat cap, a dark marble plinth, a square walnut newel, pale grey-green polished stone tiles, cream plaster, a low wood wainscot, a white beamed ceiling | All rights reserved, needs-clearance (reference only) |
| `photo-hall-walnut-1.jpg`, `photo-hall-walnut-2.jpg`, `photo-tour-storyboard-1..3.jpg` (Purdue University, YouTube "Tuesday Tour \| Hovde Hall and Elliott Hall of Music", 2018) | Vestibule: tall bronze-framed glass doors, marble jamb walls. Main hall: pale stone tile floor, dark wood wainscot about 1 m, cream plaster, a flat white ceiling with fluorescent fittings, wood doors with transoms, the stair's dark wood parapet, a red-robed portrait. Rear hall: floor-to-ceiling walnut panelling with reeded strips, cove light troughs, tan / grey veined marble pilasters, glazed doors, gilt-framed portraits | needs-clearance (reference only) |
| `photo-entrance-doors-1.jpg` (Purdue University Archives, pada 191) | The three bronze door pairs of the portico with grille transoms | Copyright Purdue University Libraries, needs-clearance (reference only) |
| `photo-boardroom-1..4.jpg` (Purdue University Archives, pada 197, 179, 177, 180) | The Trustees' Room of the Executive Building: fluted dark wood panelling, a frieze of framed portraits, bowl pendants, venetian blinds, a long dark table, carpet | Copyright Purdue University Libraries, needs-clearance (reference only) |
| Existing exterior module (hovde.js, `docs/alt/academic-core.md`) | The shell: portico, porch level 2.75, wings, rear bump and the Elliott bridge | as listed there |

Full URLs: `sources.txt`. Textures used inside: `hifi/univ/marble.jpg` (ambientCG Marble012, CC0; tinted tan, cream and
dark) and `hifi/univ/oak.jpg` (tinted walnut). The stone tiles, the portrait / flag / directory / plaque / sign / EXIT
atlas and the contact-shadow ramp are canvases drawn in code. No new downloaded runtime asset.

Tags: **photo** = seen in a photo; **plan** = from the floor plans; **inferred** = a guess.

## Rooms (local metres, floor y 0)

| Room | Clear outline (x0, z0 .. x1, z1) | Ceiling | Tag |
| --- | --- | --- | --- |
| Vestibule | −3.7, −9.5 .. 3.7, −6.97 (screen wall at z −6.9, 0.14 thick) | 3.35 | plan (outline, screen, door positions); photo (marble lining, bronze doors) |
| Main hall | −3.7, −6.83 .. 3.7, −3.09 | 3.35 | plan; photo (finishes) |
| Cross corridor | −12.77, −3.09 .. 12.77, 0.3 | 3.35 | plan (outline, doors 100 / 101 / 147 / 148, elevator); photo (wainscot, tiles, ceiling) |
| Stair halls W, E | 3.7..12.77 (mirrored), z 0.3 .. 2.6; flight x 3.77..9.47, 20 risers of 0.18 to the landing at 3.6; landing x 9.47..12.77 | 6.95 (beamed) | plan (position, flight direction, landing); photo (parapet, newel, beamed ceiling); inferred (heights) |
| Nooks under the landings | x 9.47..12.77, z 0.3 .. 2.6 | 3.35 (landing soffit) | plan (outline); inferred (use) |
| Rear hall | −3.7, 0.3 .. 3.7, 9.05 (open to the corridor) | 3.35 | plan; photo (walnut panelling, cove lights, marble pilasters, glazed doors) |
| Conference room 119 | 3.9, 3.19 .. 14.1, 9.05, minus the chase notch x 9.4..11.6, z 3.19..3.8; doorway z 6.0..7.85 in a 0.2 m partition at x 3.8 | 3.35 | plan (outline, notch, door, windows); inferred (use and finish: styled after the Trustees' Room archive photos) |

## Elements

| Element | Tag | Notes |
| --- | --- | --- |
| Portico doors: centre pair open (leaves swung against the reveals), side pairs closed with clear glass (you see into the vestibule) and grille transoms | photo (doors); plan (positions) | The porch doors are at x ±2.56 to match the exterior's column bays; the plan has ±2.66. |
| Vestibule: tan marble lining, dark marble base, EXIT over the door, a bronze-edged walk-off runner, the directory (rooms by number only) and the bronze dedication plaque, a bronze drum light | photo (marble, doors); inferred (directory, plaque, runner, light) | |
| Inner screen: marble-lined wall with the glazed bronze centre pair open and closed pairs of clear glass either side | plan (screen); photo (marble-lined openings, see-through glass doors) | |
| Main hall: pale grey-green polished tiles, walnut wainscot (1.1 m) on a dark marble base, cream plaster, stepped cornice, flat white ceiling with flush fluorescent panels | photo | |
| Portraits: the full-length red-robed portrait on a pale ground in the main hall (no name; between the wainscot cap and the cornice, no picture light), presidents' portraits in gilt frames with picture lights, a US and an Indiana flag at the crossing | photo (red-robed portrait, gilt frames); inferred (sitters, flags) | The red-robed sitter is not named. |
| Corridor: four office doors with transoms and number signs (100, 101, 147, 148), the elevator in a tan marble surround, benches, EXIT signs at both ends, marble piers at the hall corners | plan (doors, elevator); photo (doors with transoms, marble surround) | |
| Stairs: straight marble flights, solid walnut parapets with a cap rail, panel stiles and a dark marble plinth, square walnut newels at the foot and the landing, a walnut wall rail on bronze brackets, a raking marble skirting | photo (parapet, newel, plinth); plan (flight position) | |
| Landings: tiled, walnut guard on the open edge, a closed second-floor door at the corridor end, a bench | plan (landing); inferred (door at the end wall, bench) | |
| Stair-hall ceiling: four white plaster cross beams with stepped soffits, perimeter bands, a ceiling rose, bronze drum pendant | photo (beamed ceiling); inferred (beam count and spacing, rose, pendant) | |
| Rear hall: dark grey-green carpet, floor-to-ceiling walnut panelling with reeded stiles, cove light troughs along both sides, tan marble pilasters round the glazed bridge doors (ELLIOTT HALL sign), restroom door, two portraits, a bench, a bronze plaque | photo (carpet, panelling, coves, pilasters, glazed doors); plan (door positions); inferred (sign, bench, plaque) | |
| Room 119: fluted walnut panelling with a walnut cornice, carpet, two windows with walnut casings, marble stools and venetian blinds, a long walnut table with leather chairs, a credenza under John Purdue's portrait, a frieze of small portraits, two bowl pendants, the Purdue flag | archive photo (Trustees' Room finish); plan (outline, windows) | The room's use as a conference room is inferred. |

## Deviations from the plan

- The stairs are simplified to one straight flight per side up to a landing at the corridor end; the plan's down
  flights to the ground floor are omitted.
- Each landing is extended to the end wall, with an inferred closed door there.
- Room 119's use and finish are inferred from the Trustees' Room archive photos.
- The porch doors sit at x ±2.56 (exterior column bays) instead of the plan's ±2.66.
- The plan was fitted to the exterior with about 2.7% anisotropy in z.
- Ceiling heights (3.35 for the rooms, 6.95 for the stair halls) are inferred.
- The old interior's terrazzo seal and laylight are dropped: no photo shows them.

## Colliders and shell

- The interior colliders, lights (8) and nav carves come from a dry pass of `hovdePlan` at load. The meshes are built
  lazily on approach (`interior.build`, `runPlan` with a 3 ms budget).
- The exterior shell is split on a coordinate-compressed grid over the ring blocks (`HVI.ROOMS` plus the centre door):
  cells outside the rooms are solid to the roof; the rooms get the basement under the floor and the upper floors over
  their ceilings as projectile proxies (`proxyFrom 0`, from 3.35, or 6.95 over the stair halls); the door gets a
  lintel from 2.4.
- Camera containment: world-aligned 1 m rows of runs inside the rooms, plus the stair halls to 6.95.

## Budget and perf

See `docs/alt/academic-core.md` (Hovde interior) for the gate, perf and walk numbers.

## Shot poses (local [x, y, z] → target, fov; y includes the 2.75 porch)

| Shot | Pose |
| --- | --- |
| `hovde-int-vestibule` | [0, 4.45, −9.25] → [0, 4.25, −3], 70 |
| `hovde-int-vest-back` | [0.3, 4.45, −7.25] → [0, 4.0, −12], 72 |
| `hovde-int-hall` | [0, 4.45, −6.5] → [0, 4.3, 3], 70 |
| `hovde-int-hall-portrait` | [1.6, 4.45, −5.6] → [−3.7, 4.6, −4.7], 70 |
| `hovde-int-corr-e` | [2.5, 4.45, −1.6] → [13, 4.3, −1.2], 72 |
| `hovde-int-stair-e` | [2.2, 4.45, 1.5] → [10, 6.6, 1.6], 72 |
| `hovde-int-stair-ceil` | [3.0, 4.45, 1.45] → [9.5, 9.7, 1.45], 72 |
| `hovde-int-landing-e` | [12.2, 8.05, 1.5] → [4, 5.4, 1.4], 72 |
| `hovde-int-rear` | [0, 4.45, 2.8] → [0, 4.2, 9.05], 70 |
| `hovde-int-r119` | [4.6, 4.45, 8.2] → [13, 3.8, 4.5], 72 |
