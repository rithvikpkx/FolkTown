# academic-core: hero exteriors (Oval, Memorial Mall, chemistry, east side)

Branch `alt/academic-core`. Team lead plus three helpers (H1 Beering / Stanley Coulter / Heavilon site, H2 Wetherill / Brown, H3 Krannert / Rawls / Lilly). Per-building helper reports live in `docs/alt/academic-core/<id>.md`; final shots in `docs/alt/shots/academic-core/`.

Shared tooling: `packages/saltline/demo-alt-core.html` (`?h=a,b,c` subject + neighbours, `&season=summer|winter`, `&far=1` forces the far LOD), `tools/alt-core-shots.mjs` (poses in `tools/hifi-poses/alt-academic-core*.json`), `tools/alt-core-sbs.py` (side by side), `tools/alt-core-local.mjs` (footprint in local frame), `tools/alt-core-terrain.py`, `tools/alt-core-commons.py` (Commons fetch with sources), `tools/alt-core-polyhaven.sh` + `tools/alt-core-tex*.py` (texture prep). Shared classical parts: `hotspots/lib/alt-academic-core-classical.js` (lathe, column, dentils, pediment, railing, handrail).

## Status

| Building | Module id | World centre | Near tris / draws | Far tris / draws | State |
|---|---|---|---|---|---|
| Hovde Hall | `hovde` | (−31.8, −105.3) | 36,667 / 20 | 322 / 5 | at bar (4 rounds) |
| University Hall | `university-hall` | (−95.3, 224.3) | 25,760 / 18 | 264 / 9 | at bar (4 rounds) |
| Beering Hall | `beering` | (−170, 190) | 33,720 / 28 | 252 / 7 | at bar (H1, 3 rounds), see `academic-core/beering.md` |
| Heavilon site | `heavilon-site` | | | | in progress (H1) |
| Stanley Coulter | | | | | in progress (H1) |
| Wetherill / Brown | `wetherill` | | | | in progress (H2) |
| Krannert / Rawls / Lilly | `krannert` | | | | in progress (H3) |
| Knoy Hall | | | | | queued |

Textures: `hifi/academic-core/` 2.6 MB (shared brick, limestone, clay tile, UH slate + rock), `hifi/beering/` 1.5 MB.

## Hovde Hall of Administration (`hovde.js`)

Replaces way/75498146. Built: the three-storey red brick block (x ±35.5) with limestone water table, belt courses and cornice; the full-height hexastyle Corinthian portico (lathe columns with capitals, entablature with dentils, pediment, acroterion) over the central limestone bay; 17-riser front stair with cheek blocks, urn finials and centre handrails; side flights with iron railings; window rhythm per wing (6/6 sashes with limestone lintels and sills, arched second-floor centre windows); red clay tile hip roofs with the low central hip; rear service face; the Oval front lawn, paver walks matched to `engineering-fountain`, begonia beds, foundation hedges, flagpole-free lawn, lamp posts, sign. Far LOD from canvas facades. 24 solids (block, portico, stair cheeks, lamps, beds). `view` (0, −34 local) on the Oval axis.

References: `reference/alt/hovde/` (Commons: Julian Herzog CC BY 4.0, Bohao Zhao CC BY 3.0, Diego Delso CC BY-SA 3.0, Geek404 CC BY-SA 3.0, Tstuddud PD, unknown PD; Tichnor Bros postcard PD).

Rounds: 1 massing and portico scale; 2 window rhythm, tile colour, stair; 3 porch side windows, lawn beds; 4 tile tone and porch upper windows (shots `hv-04`, `hv-port`, `hv-air`, `hv-far`, `hv-rear`).

Gaps: end and rear faces inferred from aerials (fewer photos); side-flight layout, sign and lamp positions estimated; no interior behind the portico doors.

## University Hall (`university-hall.js`)

Replaces way/158307901 (footprint verified in local frame: x −10.8…10.9, z −21.6…21.6, θ 0.005). Built: the 1877 four-storey Italianate/Second Empire block with east and west pavilions; rusticated rock-faced limestone basement and water table, four limestone string courses broken at doors; window table per section (eared stone lintels on floors 1–2 of the end bays, segmental heads on floor 3, round-arched centre and pavilion windows, wide mullioned pavilion windows); brick pilasters at pavilion edges; cream bracketed cornice with paired brackets over pilasters; low slate hip; centre mansard with flower-pattern slate and dormers; NE bell-curved mansard with cresting; SE clock-tower pavilion with crossed gables, paired pointed lancets, slate spire with four lucarnes, finial and weather vane (apex 29.6, vane 31.3; photo-measured 30.3 / 32.3); three entrances with stone landings, iron railings, wall lanterns, bronze plaque; east flights descend along the façade toward the centre (photos 06/07); lamp posts, concrete aprons, mulch beds and shrubs; downpipes in re-entrant corners and on the end-face centrelines. Memorial Mall supplies the surrounding trees and walks. Far LOD: canvas brick, bands, hip, mansards, tower box + gables + spire. 7 solids (shell, railings, lamps); `floor` hook for landings and flights. `view` W(34, 2) on the east side.

References: `reference/alt/univ/` 01–09 (Abhijitsathe CC BY 3.0; Bohao Zhao CC BY 3.0; Diego Delso CC BY-SA 3.0 ×2; unknown PD ×2; Julian Herzog CC BY 4.0 ×3).

Rounds: 1 tower too wide/squat, bell mansard flat, hip too prominent, brick saturated; 2 tower narrowed to 5 m, spire lengthened, mansard curved, brick toned; 3 clean-scene matches against 06/07/09, removed a false centre pier on the end faces; 4 stair direction fixed.

Gaps: west façade, roof behind the cornice and the west sides of the mansards and tower are inferred (no west or aerial photos found); lancet tracery and gable trim simplified; stair layout from photos (OSM shows east steps only).

## Assets

| Asset | Source | Author | Licence |
|---|---|---|---|
| `academic-core/brick-*` | https://polyhaven.com/a/red_brick | Rob Tuytel (Poly Haven) | CC0 |
| `academic-core/tile-*` | https://polyhaven.com/a/clay_roof_tiles_02 | Poly Haven | CC0 |
| `academic-core/lime-*`, `limep-col` | https://polyhaven.com/a/beige_wall_001 | Poly Haven | CC0 |
| `academic-core/univ-slate-*`, `univ-slatep-col` | https://polyhaven.com/a/roof_slates_03 (flower pattern painted in code) | Poly Haven | CC0 |
| `academic-core/univ-rock-*` | https://polyhaven.com/a/rough_block_wall | Poly Haven | CC0 |
| `engineering-fountain/pavers*` (reused) | see the engineering-fountain team report | as that report | as that report / needs-clearance if unknown |
| `walk/grass-albedo.jpg` (reused for hedges) | existing repo asset | see `docs/assets.md` | as recorded there |
| canvas begonia, lattice, far facades | generated in code | FolkTown | n/a |
| Beering assets | see `docs/alt/academic-core/beering.md` | | |
| Reference photos (not shipped) | `reference/alt/*/sources.txt` | various (listed above) | CC BY / CC BY-SA / PD; others needs-clearance |
