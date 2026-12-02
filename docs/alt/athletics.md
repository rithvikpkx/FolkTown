# athletics: Ross-Ade, Mackey and the athletics hill

Branch `alt/athletics`. Modules live in `packages/saltline/src/campus/hotspots/` (data in `hotspots/data/`, shared parts in `hotspots/lib/alt-athletics-kit.js`). Final comparison shots go in `docs/alt/shots/athletics/`.

Tooling: `tools/alt-athletics/world-shots.mjs` renders in-game poses from `tools/alt-athletics/world-poses.json` (`OUT=dir`, `DIAG='ross|mackey'` prints hotspot visibility; positional args filter poses). It poses `G.camera` before the campus tick so hotspot culling uses the shot camera. Hotspot demo shots: `tools/saltline-hotspot-shots.mjs` with `tools/hifi-poses/alt-athletics.json`.

## Status

| Building | Module id | World centre | State |
|---|---|---|---|
| Ross-Ade Stadium | `ross-ade` | (−368.1, −793.2) | hero built, round 2 |
| Mackey Arena | `mackey` | (−178.1, −671.3) | existing module, upgrade queued |
| Brees Academic Center | | (−223, −767) | queued |
| Kozuch / Mollenkopf | | (−223, −912) | queued |
| Holloway Gymnasium | | (−161, −693) | queued |
| Lambert Fieldhouse | | (−156, −543) | queued |

## Ross-Ade Stadium (`ross-ade.js`)

Local frame: origin at the field centre, x east, z south, yaw 0.2612. Built: the bowl from 52 pieces sharing one row table (lower bowl, north and south end zone sections, east upper deck), aisles and vomitories, the gold-and-black seat pattern; the West Tower (press box and suites, glass bands, white panels, top at terrain + 22.6 m); the FieldTurf field with yard lines, numbers, hash marks, end zones and the P at midfield; the south video board with PURDUE fascia; the east light columns; north fascia and north gate canopies; the concourse buildings from OSM (1095763307 to 1095763315); the terrain carve (field flattened, bowl cut into the real 3DEP hill) and a walk-mode `floor()` for the rows. LOD via `lodPump(near, far, C, 330)`; `view` from local (0, −190) north of the stadium.

Budget: about 57.5k near tris, about 740 far tris.

References: `reference/alt/ross-ade/` (Commons c034, c036, c038, ross-01; purduesports p01 to p17).

Rounds: 1 (predecessor) massing, bowl rows, tower position against the c036 aerial; 2 in-game shots `ath-r1` (aerial, top, NE interior, gate, tower, east exterior) confirm bowl, markings, board and tower read correctly.

Gaps so far: far LOD tower is a plain box; board back plain; east terrain lip under the light columns; north gate canopies read dark; approach plazas and stairs from the Mackey side still basic; no photos of the tower's west face.

## Assets

All references are photographs used for modelling reference only (not shipped as textures unless noted).

| File | Source | Author | Licence |
|---|---|---|---|
| ross-ade/commons-c034.jpg | https://commons.wikimedia.org/wiki/File:NightBlockP.JPG | Ezipper | Public domain |
| ross-ade/commons-c036.jpg | https://commons.wikimedia.org/wiki/File:Ross-Ade_Stadium.jpg | Lectrician2 | CC BY-SA 4.0 |
| ross-ade/commons-c038.jpg | https://commons.wikimedia.org/wiki/File:RossAde.JPG | Tstuddud at English Wikipedia | Public domain |
| ross-ade/commons-ross-01.jpg | https://commons.wikimedia.org/wiki/File:Ross-Ade_stadium.jpg | Qsthomson | CC BY-SA 3.0 |
| ross-ade/ps-ross-p01…p17.jpg | https://purduesports.com/facilities/ross-ade-stadium | Purdue Athletics | needs-clearance |
| mackey/commons-mackey-01.jpg, 02.jpg | https://commons.wikimedia.org/wiki/File:Mackey_Arena_Purdue_University_2016_01.jpg (and _02) | Julian Herzog | CC BY 4.0 |
| mackey/commons-mackey-04.jpg | https://commons.wikimedia.org/wiki/File:MackeyA.jpg | Family guy85 at English Wikipedia | Public domain |
| mackey/ps-mackey-p00…p24.jpg | https://purduesports.com/facilities/mackey-arena | Purdue Athletics | needs-clearance |
| mackey/ps-holloway-p00.jpg | https://purduesports.com/facilities/holloway-gymnasium | Purdue Athletics | needs-clearance |
| kozuch/ps-mollenkopf-p00.jpg | https://purduesports.com/facilities/mollenkopf-athletic-center | Purdue Athletics | needs-clearance |
| lambert/commons-lambert-01.jpg | https://commons.wikimedia.org/wiki/File:Purdue_fieldhouse_and_gymnasium,_Purdue_University,_West_Lafayette,_Indiana_(77515).jpg | Tichnor Brothers | Public domain |
| lambert/ps-lambert-p00.jpg, p01.jpg | https://purduesports.com/facilities/lambert-fieldhouse | Purdue Athletics | needs-clearance |

Geometry and textures for the modules are generated in code (canvas textures); no external models or texture files are shipped yet.
