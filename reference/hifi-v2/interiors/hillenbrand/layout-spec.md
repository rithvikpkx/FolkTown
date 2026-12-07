# Hillenbrand Hall: dining court interior (W8)

Code: `packages/saltline/src/campus/hotspots/lib/hillenbrand-interior.js` (plan, colliders, camera / haze boxes, lights),
wired by `packages/saltline/src/campus/hotspots/hillenbrand.js` (dining storefront doors open, octagon glass clear, the
base-block solids cut round the public zone). Poses: `poses.json` here (`afc-world-shots.mjs` format, eye heights above
terrain). Photos: `reference/alt/hillenbrand/interior/` (i01 seating, renovated 2024; i02 / i03 SafeBytes 2025; i04 the hall
before the renovation, 2024; sources in `sources.txt`).

Sources, as tagged below:
- **plan**: the official floor plans (internal reference, not committed; no room names, numbers or areas are carried over).
  Plan to world registration: X = px − 1132.9, Z = 137.4 − py (the same frame as the exterior massing).
- **photo**: the reference photos above.
- **map**: the exterior massing already in `hillenbrand.js` (OSM / survey outline, part rings 413 / 414 / 415, CLER).
- **inferred**: no source; chosen to fit the plan's walls and the photos' character.

## Frame

Local frame: origin A = (−1062.2, 85.5), the dining face's first corner (`DINING_FACE[0]`). s runs along the face to
B = (−1082.3, 105.1) (cos −0.716, sin −0.698); d points inward (north-west). World = A + s·(CY, −SY) + d·(SY, CY).
Module-local y: the floor is at 0.03 (`hillenbrand.js` is terrain-aware; colliders are at baseY + y).

## Elements

| Element | Where (s, d in m) | Height | Source |
|---|---|---|---|
| Storefront, two open door pairs, swipe podium | face s 14.4–27.4; doors s 16.9 / 23.4 | 2.95 | map (face), photo (glass, frames) |
| Leaded lattice windows (exterior), white reveals and sills | face s 1.8–5.4, 7.9–11.5 | 0.6–2.95 | map, photo |
| Corridor behind the lattice windows, partition with black-framed interior windows, name board | s 0.4–13.6, d 0.4–3.8 | ceiling 3.0 | plan (partition), photo i01 (frames) |
| Hall: public zone | s −6.6–28.07, d 0–16.9, plus the court s −6.6–13.2, d 16.9–20.3 | ceiling 3.6, coffer 3.9 | plan |
| Columns | s 6.4 / 13.0 / 19.7 / 26.4, d 13 | full height | plan |
| Terrazzo floor, white walls, acoustic tile ceiling, troffers, cylinder pendants | hall | | photo i01 / i04 |
| 4-top tables, lime and teal chairs | hall, octagon | | photo i01 (colours); layout inferred |
| Beverage counter, dispensers | hall east wall, s 27.4–28.07, d 8.5–12.5 (north of the octagon doorway) | 0.94 | inferred |
| SafeBytes recess: large-format tile, waterfall quartz counter on bevel tile, sneeze guard, steel fridges, kitchen doors, soffit and sign, allergen sign | s −9.4–−6.6, d 8.5–15 | soffit 2.75 | plan (recess), photo i02 / i03 (finish) |
| Grill and home style bay: counter, sneeze guard, tile back wall, signs and menus | s 14–27.3, d 16.9–18.6 | soffit 2.75 | plan (bay), inferred (fit-out) |
| Pizza, deli, salads band round the court: counters, pizza oven, menus | s −5.6–13.0, d 20.3–25.5 | | plan (band), inferred (fit-out) |
| Light well over the band up to the clerestory ribbon glass (follows time of day) | s −5.6–13.0, d 20.6–25.5 | 3.6–7.0, glass 5.75–6.6 | map (CLER band), plan (servery under it) |
| Octagon lounge: through a doorway in the hall's east wall; clear exterior glass; hip ceiling, open lantern light shaft, chandelier, round tables | part 415, s 28.1–44.2 | ceiling 4.2, lantern above | map (outline), plan (doorway), inferred (fit-out) |
| Kitchens, back of house behind the counters | | | not built (colliders only) |

Menus and signs are generic station names; no menus or prices from the photos are copied.

## Colliders (eager, dry kit; all polygons since the frame is yawed)

- Base block 413 ring cut round the public zone (`cut413`): the zone's outline from the storefront back wall round the
  hall, court and east wall; the SafeBytes recess (s < −6.6) and grill bay (d > 16.9) stay inside the solid, behind counters.
- 415 prism replaced by the octagon's wall strips (window openings glazed and solid), its roof and floor.
- Storefront wall solids with door gaps (s 14.4–27.4 less the two doors) and lintels over them.
- Hall roof slab from 3.9 + 0.1 up to 5.5 (the mansard / roof line).
- Corridor partition (d 3.8–4.0) with an opening at the corridor's east end (s 13.6).
- Counters, sneeze guards, columns, tables, chairs, podium, beverage counter.
- 414 (the clerestory band, top 5.5) and CLER (top 7.4) stay solid; only the 414 roof's render is cut over the light
  well (`cutWell`).

Audit rect (world): x −1104..−1058, z 62..122. Interior extent: x −1099.6..−1062.4, z 66.4..118.7.

## Budget

17 draws (0 shadow casters), about 23.3k triangles, 8 lights (hall 4, corridor 1, court 1, grill bay 1, octagon 1), 5 canvas textures
(terrazzo 512, acoustic, tile, quartz 1024 × 512, atlas 1024 × 512). Built in 2 ms plan steps (`runPlan(plan, 2)`); STRICT budget gate ok: slices at most 3.0 ms
(build sync, lamp, longest plan slice, finish, longest warm item), build 54 ms total. 14 poses, including
`hillenbrand-well` (close to the serving counter, looking up at the ribbon glass of the light well).

## Simplifications and deviations

- The link to the south dining room and the back of house are out of scope (walls, not openings).
- The octagon is a lounge with round tables; its real fit-out is unknown.
- Station fit-outs other than SafeBytes are inferred; the plan gives only the counters' footprints.
- The light well's ribbon glass is an emissive panel (time-of-day tinted), not a view to the sky.
- The storefront doors stand open (no door animation).
