# Knoy Hall of Technology: ground-floor entrance sequence (hero interior)

Code: `packages/saltline/src/campus/hotspots/lib/knoy-interior.js` (plan, colliders, camera / haze boxes, lights, `knoyCut`),
wired by `packages/saltline/src/campus/hotspots/knoy.js` (storefront centre pair open, storefront glass clears while the
lobby is drawn, the massing solids hollowed round the walkable zones, hidden exterior bar faces skipped). Poses: `poses.json`
here (`afc-world-shots.mjs` format). Photos: none of the interior were found (searched 7 December 2026), so finishes are inferred.

Sources, as tagged below:
- **plan**: the official floor plans (internal reference, not committed; no room names, numbers or areas are carried over).
- **photo**: the exterior reference photos in `reference/alt/knoy` (storefront, brick, bronze frames).
- **map**: the exterior massing already in `knoy.js` (OSM footprint, the entrance pavilion EP, the 45° bars, the tower M).
- **inferred**: no source; chosen to fit the plan's walls and the exterior's character (1985 brick and dark bronze).

## Frame

World x/z, yaw 0, origin [0, 0]; module-local y with the floor at 0.03 (`knoy.js` is not terrain-aware). The lobby sits on the
building's 45° grid: u = (x + z)/√2 (towards SE), v = (x − z)/√2 (towards NE), as in `knoy.js`.

## Elements

| Element | Where | Height | Source |
|---|---|---|---|
| Storefront: 8 panes on the old pitch, centre pair open outward, transom over it, pulls on the fixed doors | x 257.0, z −53.4 … −45.3 | 3.3 head, doors 2.38 | map (storefront line), photo (bronze, pitch) |
| Entrance recess under the brick band | x 256.95 … 259, z −53.4 … −45.3 | 3.3 | map |
| Vestibule: glazed, between the storefront and an inner door row on the 45° grid (centre pair open) | u 141.28 … storefront, v 215.19 … 220.08 | ceiling 3.28 | plan |
| Lobby hall, about 4.9 m × 21.6 m: quarry tile, brick walls, lay-in acoustic ceiling, troffers | u 119.67 … 141.28, v 215.19 … 220.08 | ceiling 3.28 | plan (walls, size), inferred (finishes) |
| Light well: a right triangle on the lobby's south side rising to a skylight; glazed upper-floor openings | WA (240.84, −63.48), WB (246.91, −63.49), WC (246.91, −57.41) | to 12.0 | plan (triangle), inferred (glazing, skylight) |
| Far door row (closed) onto a second vestibule, seen through the glass | u 119.67 | 2.3 | plan (doors), inferred (closed) |
| Strip along the storefront, glazed partition onto a lounge (seen, not entered) | v 212.13 … 215.19, x 247.95 … 256.95 | 3.28 | plan |
| Cross passage to a north–south corridor; restroom doors, elevator, closet, fire doors | x 237.8 … 239.93, z −64.25 … −47.5 | ceiling 2.8 | plan (walls, doors), inferred (finishes: VCT, CMU) |
| Passage with a drinking fountain back to the strip | x 239.93 … 247.95, z −56.57 … −54.13 | 2.8 | plan |
| Two stair vestibules (doors closed) and an alcove with a glazed door (closed) | lobby north wall | | plan (positions), inferred (closed) |
| Benches, display case, notice board, directory, screen, signage (exit, restrooms, accessible, call box) | lobby, corridor | | inferred |

Signs are generic pictograms and words; no room names or numbers from the plans are used.

## Colliders (eager)

- `knoyCut`: each massing solid (`knoy.js` `solids()`) that overlaps a walkable zone is split into convex parts with the zones
  removed; the untouched solids keep their index, the first piece of a cut solid takes its index, the rest go after the trees
  and court walls. Each zone gets a refill solid from its ceiling plenum (3.0 / 3.4 m, the well 12.05 m) to the solid's top
  (`noNav`, `proxyFrom` the original base so the far proxy stays closed).
- Dry-kit walls, door rows (open pairs as gaps, closed doors solid), the VA glass, counters and furniture.
- Shell: the storefront panes split round the open pair, the head over it (raised, `proxyFrom: 0`), the two open leaves.

Audit rect (world): x 230..262, z −76..−40. **Needs a re-bake.** The current `collision-fixes` for knoy (the EP raise and the
pavilion add pad at x 250.25..259, z −55.25..−43.5) predate the interior and block the entry until the lander re-audits them.

## Budget

20 draws (no shadow casters), about 3.3k triangles, 8 lights (lobby 3, vestibule 1, strip 1, corridor 2, fountain passage 1),
6 canvas textures (quarry, VCT, acoustic, brick, CMU, sign atlas; each ≤ 1024 px). Built in 2 ms plan steps.
STRICT gate (interior-budget.mjs, 7 Dec 2026): ok, no breaches. 20 draws, 0 shadow, 3,338 tris, 8 lights, 6/8 textures
(4.3 MB own), worst slice 1.6 ms, build 31 ms, meshes lazy.

## Simplifications and deviations

- The far door row is closed; the second vestibule beyond it is visual only (no colliders past the doors).
- The lounge behind the strip's glazed partition is visual only.
- Corridors end in short stubs with closed doors; offices, restrooms and the elevator car are not built.
- The skylight and the well's upper-floor glazing are inferred (the plans show the well, not its glazing).
- The alcove is a shallow box behind a closed glazed door.
- Exterior bar faces and the tower's foot that are now inside the hollowed massing (bars 1–2's NW faces past the lower bar,
  bars 1–3's SW ends, one SE low face of bar 2, the tower M's north and east faces below 12.2 m) are no longer drawn.
- The storefront glass is tinted from outside and clears while the interior is drawn (within 40 m).
