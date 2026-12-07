# Mathematical Sciences Building (MATH)

Module: `packages/saltline/src/campus/hotspots/math.js` (`id: 'math'`). This page covers the walk-in ground-floor interior
added on branch `ojas/math-int`. The exterior (tower, undercroft, canopy, low wings) was already on dev.

## Interior: what is built

Lib: `packages/saltline/src/campus/hotspots/lib/alt-academic-core-math-interior.js` (`MI` dimensions, `MATH_ROOMS`,
`mathPlan`, `mathInteriorMats`, `mathSeats`). Layout spec, with each element tagged photo / plan / inferred:
`reference/hifi-v2/interiors/math/layout-spec.md`.

- **East entrance** (x −134.8, z 97.75…99.25): bronze double doors with clear sidelights in the connector's east face,
  opening onto corridor 1H03.
- **Corridor 1H03** (z ≈ 97.7…99.3) running west along the hall's north wall, with closed office doors, a drinking
  fountain, a notice board and the two rear doors into MATH 175.
- **MATH 175**: a raked lecture hall with 13 rows (A at the front, M at the back) in three seat blocks and two aisles,
  181 tablet-arm seats (25 mirrored left-handed, per the Registrar chart), a cross-aisle, booth 175A, the lectern platform,
  chalk / white boards, a projection screen and recessed lights.
- **Passage** (x ≈ −144.6…−142.6) north from the corridor through glass doors to **lobby 1H02** (z 102.6…109.6), whose
  bronze storefront faces the undercroft and has a tall narrow east window.
- **Not built**: the upper floors, offices (closed doors only), the basement, restrooms and the west connector door.

## How it loads

- **Colliders, lights and nav** come from a dry pass of `mathPlan` at module load (7 ms in node). They are returned
  eagerly with the hotspot.
- **Meshes** are built lazily through `interior.build` (time-sliced `runPlan(…, 4)`) when the player comes within 120 m of
  the anchor (−143.5, 95). The loader shows them when an entrance is in view (`see` 120) or within 25 m (`show`).
- **Shell holes.** The exterior shell has holes for the east door, the two hall doors (z 96.5, in the connector and in
  north-wing edge 9) and the passage (z 102.6). New stone walls close the lobby's north side at z 102.6 on both sides of
  the passage.
- **Solids.** The old full-block solids of the lobby, connector and north wing are replaced by a cut grid
  (`cutZone`/`interiorSolids` in math.js): solid cells outside the interior, a floor slab plus a roof proxy over the open
  cells, and the dry-pass colliders inside.
- **Glass.** The sidelights, the storefront toward the undercroft and the lobby's east window use
  `clearArchGlassMaterial` while the interior is shown, and the dark exterior glass otherwise (swapped in the LOD pump's
  `onBeforeRender`).

## Budgets (measured)

See the Budgets section of `reference/hifi-v2/interiors/math/layout-spec.md` (gate STRICT ok: 17 draws, 17,846 tris, 7 lights, 6 own textures, slice ≤3.5 ms).

## Shots

`docs/alt/shots/academic-core/math-int-*.jpg`, taken with the poses in `tools/alt-core-world-poses-math-int.json`:

```
POSES=tools/alt-core-world-poses-math-int.json OUT=docs/alt/shots/academic-core EXTRA='&interiors=eager' \
  tools/hifi/ft-lock.sh node tools/alt-core-world.mjs
```

The shots are approach, entrance, corridor, hall-back, hall-front, passage, lobby, lobby-out and storefront.
`math-int-sbs-hall.jpg` puts the seating chart beside hall-back.

## References

`reference/hifi-v2/interiors/math/sources.txt` lists the MATH 175 seating chart (Purdue Registrar, needs-clearance) and
the exterior photos `reference/alt/math/01..14`. The room layout follows the internal floor plan, which is not committed.
No interior photographs of the building could be found.
