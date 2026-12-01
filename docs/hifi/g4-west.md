# G4 west: Honors College & Residences, Hagle Hall, Bechtel IDC, Black Cultural Center

## Status (paused)

Paused at about 00:12 on 1 Dec 2026, roughly 15 minutes into the build. Research and references are done. **No hotspot module code has been written yet.**

### Done
- Branch `hifi/g4-west` off `high-fidelity-maps` (d976982), with `pnpm install` run.
- Footprints pulled from `data/campus.json` and cross-checked against the ArcGIS historic buildings layer:
  - `docs/hifi/g4-west-footprints.json`: OSM rings in local metres.
  - `docs/hifi/g4-west-arcgis.json`: ArcGIS rings and attributes.
  - `docs/hifi/g4-west-siteplan.png`: 10 m grid site plan of the area.
  - Matches:
    - HCRN = OSM way/470285119 (ArcGIS #760, 2014-16, 207,112 sf), LiDAR 26.5 m.
    - HCRS = way/518434567 (#761, 324,800 sf), 27.2 m.
    - Hagle = way/960201468, 14 m, 4 levels. Not in the ArcGIS layer.
    - BIDC = way/693623661 (#767, 2016-17, 34,465 sf), 10.9 m.
    - BCC = way/158620074 (#279, 1997-99, 18,500 sf), 10.1 m.
- References saved in `reference/hifi/<id>/`: Mapillary frames, Browning Day photos of Hagle, and a 2023 IndianaMap orthophoto. Sources are listed below.
- Downloaded ambientCG CC0 2K sets to `/tmp/g4dl/acg/` (Bricks101, Bricks086, Bricks092, Concrete034, PavingStones126A). These are **not yet copied into the repo**. Re-download with `https://ambientcg.com/get?file=<ID>_2K-JPG.zip`.
- `docs/hifi/g4-west-mly.mjs`: Mapillary list/download helper. It reads `MAPILLARY_TOKEN` from the main checkout's `.env.local`, so no token is stored in the file.
  - `node g4-west-mly.mjs list <bbox>`
  - `node g4-west-mly.mjs get <id> <out>`

### Half-done (file by file)
- `packages/saltline/src/campus/hotspots/honors.js`, `hagle.js`, `bechtel.js`, `bcc.js`: **not started**.
- `packages/saltline/src/campus/hotspots/lib/g4-west-kit.js`: **not started**. Planned contents:
  - Canvas textures: ashlar limestone, metal panel, shingle and sidewalk scoring.
  - Materials: glass with a custom sky equirect envMap.
  - Geometry helpers:
    - `face(a, b)`: auto-oriented using an `inPoly` test, so the outward normal is `(-dz, dx)` for `Buf.q` order `P(u0,y0), P(u1,y0), P(u1,y1), P(u0,y1)`.
    - `wall(...)` with rectangular holes, using a grid of cells merged per row.
    - Window: reveal, glass, mullions, limestone sill and lintel.
    - Box, gable roof, hip roof and dormer.
  - Near/far LOD pump, following the elliott.js pattern, with a `?far=1` override read from `location.search`.
- `tools/hifi-poses/g4-west.json`, shots and the final report: not started.

### Exact next steps
1. Copy and convert the textures to `packages/saltline/public/campus/hifi/<id>/` at ≤2048 px JPG:
   - Bricks101 or Bricks086 colour and normal maps (red brick for Honors, Hagle and BCC).
   - Concrete034 for sidewalks and limestone.
2. Write `lib/g4-west-kit.js`, then the modules in this order: `bcc.js` → `bechtel.js` → `hagle.js` → `honors.js`. Each module needs:
   - Near detail plus a far LOD under 5k tris, switching at about 250 m.
   - `solids` set to the OSM ring.
   - `stats {tris, trisFar}`.
3. Write the poses file (Mapillary viewpoints below, plus aerial and far shots). Render with `node tools/saltline-hotspot-shots.mjs <names>` (needs BypassSandbox), and do at least 3 compare rounds per building.
4. Save shots to `docs/hifi/shots/g4-west/`, finish this report, run `npx -y pnpm@12.18.0 --filter @folktown/saltline build`, then commit.

### Design notes from the references
Coordinates: x is east and z is south, with the origin at the Bell Tower. Russell St runs along x ≈ -438, 3rd St along z ≈ 0, 2nd St along z ≈ 114 and 1st St along z ≈ 228.

- **BCC** (x -479..-443, z -41..-12)
  - Red-orange brick wings with an arched brick portal at the east end, and a circular cast-stone medallion on the brick.
  - **Cream cast-stone rotunda at the SE corner** (bulge x -456..-446, z -21..-12) facing the 3rd/Russell intersection:
    - Faceted (octagonal) drum with pilasters that step up above the parapet.
    - Tall window bays and banners on brackets.
  - Flat white roof with an **octagonal lantern/skylight at the roof centre**, at about (-459, -27).
  - Parapet height about 10 m.
- **Bechtel** (x -419..-382, z -43..-9)
  - Two-storey box with a full-height aluminium curtain wall on the south (3rd St) face, with internal timber fins.
  - Horizontal sunshade louvres at the SW corner.
  - Dark band with "BECHTEL INNOVATION DESIGN CENTER" letters.
  - Silver metal-panel ends and a thick silver fascia.
  - Raised **roof monitor** (clipped-hexagon plan) at about x -408..-385, z -34..-23, and mechanical units at the west part of the roof.
  - Rear is brick with loading doors.
- **Hagle** (x -420..-385, z 10..39), from the Browning Day photos:
  - Limestone drum (R ≈ 4.4 m, centre about (-414.5, 12.7)) at the NW corner, with curved glass.
  - Glass curtain-wall strip on the north face.
  - Red brick wing with a limestone base storey, belt courses and cornice, and tall paired/triple windows.
  - 4 storeys with an upper clerestory.
  - Dark overhanging canopy carrying "HAGLE HALL" letters.
  - Flat white roof (ortho) with mechanical boxes.
  - Patterned crosswalk paving at 3rd/Russell, Purdue lamp posts and planters.
- **Honors North** (main bar x -473..-450, z 8..100)
  - Two diagonal wings to the NW (toward 3rd St) and SW, enclosing a courtyard with a semicircular lawn and a circular plaza or fountain at about (-482, 54).
- **Honors South** (bar x -472..-445, z 116..214)
  - Several cross-gabled sections, narrower at the north.
- **Both Honors buildings**
  - 6 brick storeys in running bond with light mortar, plus a **steep dark asphalt-shingle roof**. The ortho shows ridges running N–S along the bars.
  - Many dormers, and white flat tops on the projecting glass bays.
  - Steep front gables with tall **stacked glass-box bays framed in limestone**, and a limestone ground storey at the bays.
  - 4-storey hip-roof sections with dormers at the wing ends.
  - Punched paired windows with limestone sills.
  - Brick sign wall with a stone cap reading "Honors College & Residences" at the 3rd/Russell corner.

## References (saved in `reference/hifi/<id>/`)
| file | source URL | author | licence |
|---|---|---|---|
| hagle/bd-Exterior-Day-1.jpg | https://browningday.com/wp-content/uploads/2023/03/Purdue-University-Hagle-Hall-Exterior-Day-1-scaled.jpg | Browning Day | needs-clearance |
| hagle/bd-Exterior-Evening-1.jpg | https://browningday.com/wp-content/uploads/2023/03/Purdue-University-Hagle-Hall-Exterior-Evening-1-scaled.jpg | Browning Day | needs-clearance |
| hagle/bd-Exterior-Evening-4.jpg | https://browningday.com/wp-content/uploads/2023/03/Purdue-University-Hagle-Hall-Exterior-Evening-4-scaled.jpg | Browning Day | needs-clearance |
| hagle/mly-a1.jpg, mly-a2.jpg | https://www.mapillary.com/app/?pKey=847980792797006 , ?pKey=1485892135084352 (Hagle site under construction, 2021-07) | lectrician1 (Mapillary) | CC-BY-SA 4.0 |
| honors/mly-b3.jpg, mly-b5.jpg | Mapillary pKey 3955190771183606, 4259217774130159 | kennystier (Mapillary) | CC-BY-SA 4.0 |
| honors/mly-c2/c3/c4.jpg | Mapillary pKey 508170657285841, 133982232111607, 1188238048292530 | Mapillary contributor (see pKey) | CC-BY-SA 4.0 |
| honors/mly-d2/d3.jpg | Mapillary pKey 946676429439748, 496734284971617 | Mapillary contributor (see pKey) | CC-BY-SA 4.0 |
| bcc/ and bechtel/ mly-c6/c7/c8.jpg | Mapillary pKey 3764767140317313, 853561688589899, 481173293101180 | Mapillary contributor (see pKey) | CC-BY-SA 4.0 |
| honors/ortho-indianamap-2023.jpg | https://di-ingov.img.arcgis.com/arcgis/rest/services/DynamicWebMercator/Indiana_Current_Imagery/ImageServer (exportImage, bbox lon -86.92026..-86.91843, lat 40.42519..40.42774, imageSR 4326) | IndianaMap / State of Indiana | public (verify) |
| owner folder | reference/desktop-campus-map/Research/exterior-references/tour-Honors.jpg, honors-news-pt-honors-collegeLO.jpg, tour-hagle-hall.jpeg, tour-Bechtel.jpg, tour-BCC.jpg | Purdue | needs-clearance |

Reading the orthophoto: the server squares the degrees, so x = -525 + 0.15·px and z = 91 + 0.196·(py - 940), using full-image pixels.

## Asset ledger (repo assets so far)
| asset | path | source URL | author | licence |
|---|---|---|---|---|
| (none committed yet: planned ambientCG Bricks101/Bricks086/Concrete034, CC0) | | https://ambientcg.com/ | ambientCG (Lennart Demes) | CC0 |
