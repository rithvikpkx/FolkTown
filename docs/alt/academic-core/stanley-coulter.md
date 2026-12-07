# Stanley Coulter Hall (SC)

Module: `packages/saltline/src/campus/hotspots/stanley-coulter.js` (`id: 'stanley-coulter'`, centre (−26, 84), no base massing).
The exterior (1917 U-plan brick and limestone, south portal, clay-tile hip roofs, 1994 north addition, site) is described in
`docs/alt/academic-core.md`, section "Stanley Coulter Hall"; its references are `reference/alt/stanley-coulter/` w01–w16.

## Hero interior (7 Dec 2026, plan-based): vestibule, stair, corridors, two classrooms

Code: `lib/stanley-coulter-interior.js` (`stanleyCoulterInterior`, `SCI`). Colliders, lights, nav and interior boxes come from a
dry kit pass at load; meshes are built lazily in 2 ms slices, and the canvases and materials are made in `interior.warm`. It
replaces the earlier inferred lobby / corridor / tiered lecture hall interior (`lib/alt-academic-core-sc-interior.js`, deleted;
its shots `int-sc-*.jpg` are replaced). Layout, element sources (plan / map / inferred), colliders and deviations:
`reference/hifi-v2/interiors/stanley-coulter/layout-spec.md`; poses: `poses.json` there.

- **Entry**: the portal's glass door pair stands open into an airlock vestibule (limestone wainscot, terrazzo with a border
  band, a walk-off mat, a bronze STANLEY COULTER HALL 1917 plaque). A bronze storefront screen with an open glass pair (leaves
  swung south) leads to a six-step stone stair with a centre rail and wall rails, up to floor 1 (+1.06 m).
- **South-leg corridor** (x −47.5 … −4.67): terrazzo, cream plaster, closed oak doors with bronze frames, vision panels and
  illegible plates, cork boards, a shuttered service window at the stair head, a bottle filler, double end doors with EXIT signs.
- **West-leg corridor** north along the west wing to a double door.
- **Two classrooms** on the west wall through open oak doors: carpet, whiteboard, projection screen and projector, lectern,
  tables in rows (21 tables, 42 chairs). The windows are the west face's floor-1 openings, with reveals, stone sills, dark
  frames (jambs, head, meeting rail, a centre mullion on the wider openings), glass, a roller shade over the top, and a
  painted outside view (sky, a brick building, trees, lawn) whose tint follows the time of day.
- `stanley-coulter.js`: `shell()` subtracts the five `SCI.HOLLOW` rects from the west wing and south block solids (11 rects),
  adds a ceiling block over each hollow (`proxyFrom` 0, `noNav`) and keeps the portal solids; the recess floor box now ends at
  the vestibule (z 108.0). Exterior meshes unchanged. **Re-bake needed.**
- STRICT gate (7 Dec): ok, 18 draws, 0 shadow, 9,000 tris, 8 lights (vestibule, stair, 3 corridor, west leg, 2 classrooms),
  own textures 5/7 (~5 MB), geometry 0.8 MB, worst slice 2.5 ms, build 41 ms, show worst 37 ms, lazy, no breaches. The
  `stanley-coulter` tex-count waiver (12) is removed.
- Walk (`.scratch/sc-walk.test.ts`, shooter capsule on the module's colliders): lawn → portal → airlock → stair → both corridor
  ends → west leg → both classrooms → back down the other half of the stair and out; leaves, sidelight, centre rail, end
  walls, a table, a classroom window and the classroom partition block.
- Shots: `docs/alt/shots/academic-core/int-sc-*.jpg` (day) and `int-sc-night-*.jpg`.

### Bake-7 review nits (render only, no collider change, no re-bake)

- **Orange-tan walls fixed:** the interior meshes do not receive shadows, so the sun lit every interior face turned towards
  it through the shell (the west-leg partition and the classroom window wall read orange-tan). Walls, trim, doors, signs
  and fittings now take the sun as a flat 0.35 fill along their own normal (`noSun`, an `onBeforeCompile` patch), so both
  orientations match the cream. Floors and carpet keep the sun. The wall and ceiling get a small cream emissive lift.
- **Night corridor AO:** at night the wall and ceiling lift rises (0.34 and 0.3), so the screen-space AO, which fades on
  brighter surfaces, leaves softer smudges at the wall and ceiling junctions.
- **Real classroom windows:** see the classroom bullet above. The view is a region of the sign atlas (no new texture);
  each window samples a different slice. It goes warm at sunset and dark at night, when the glass shows reflections.

## Honest gaps

- **No interior photographs exist in the references**: the layout follows the floor plans; finishes and the classroom fit-out
  are inferred. A search on 7 Dec 2026 (web searches, the Purdue learning-spaces and classroom pages, which return 404,
  Wikimedia Commons, which has only yearbook scans, and the 2022 trustees renovation news item, which has no images) found
  no public interior photos.
- The airlock is about 1.5 m deeper than the plan (the outer doors stay in the exterior portal at z 108.1).
- Only the ground floor's walk-in rooms are built; the other rooms are closed doors; floor 2, the basement and the 1994 addition
  are not built.

## Assets

| Asset | Source | Author | Licence |
|---|---|---|---|
| Interior canvases (terrazzo, acoustic tile, carpet, oak, sign atlas) | procedural, `lib/stanley-coulter-interior.js` | FolkTown (code) | project code |
| Exterior textures and reference photos | see `docs/alt/academic-core.md` and `docs/assets.md` (Stanley Coulter rows) | various | as recorded there |
