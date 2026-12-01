# G2 south-east — Stewart Center & Hicks Undergraduate Library

## Status (paused)

Paused 2026-12-01 ~00:12 local, about 10 minutes into the task. **No module code has been written yet.** I have done research only.

### Done
- Read the brief, the contract, union.js, common.js and elliott.js.
- Measured Stewart massing and heights from the Google top-down and height tiles (`hgt.py` sampler). The polygons and heights are below.
- Used Street View panos from the main checkout to read the Stewart west facade and NW block: 1oCxnoDPRMA9xs5nUJzouw at (33,267), wAIHN7NdJxoKqHXyH8FSMw at (33,217), vZePHDNffddr4Fnn5KufgQ at (105,360) and kRBatQLIgnOBB2a7PBHZVA at (136,361). The perspective crops are in my scratch folder: `/Users/rithvikpraveenkumar/.gemini/antigravity/brain/e7075b05-567e-4bcf-8a44-914b7fde42e2/scratch/`.
- Fetched 18 Street View tiles (zoom 3) of the user pano `CAoSFkNJSE0wb2dLRUlDQWdJQzZoLWVqSGc.` by Kaho Sakaue, taken just south of the Hicks pavilion at about (122,313). They are in scratch `sv/CAoSFkNJSE0wb2dLRUlDQWdJQzZoLWVqSGc_/` and are **not stitched yet**. The paid-tile counter is in workspace `data/raw/streetview-tiles/usage.json` (18 tiles).

### File by file
- `hotspots/stewart.js`: not started.
- `hotspots/hicks.js`: not started.
- `tools/hifi-poses/g2-southeast.json` (g2-stew-*/g2-hicks-* keys): not added.
- No public assets downloaded and no shots taken.

### Measured facts (for whoever resumes)
Heights are above ground. Ground is about 1.0 on the west side and 1.7 on the south side.

**Materials and west facade (from Street View):** red-brown brick in running bond, with limestone trim and copings. The flat roofs are ringed by red clay-tile hip "skirts" about 4.8 m wide at roughly 32°.

**Stewart blocks:**
- **Upper mass:** eave 12.6, flat top about 16. The ring is (47.6,203.8),(83,203.8),(83,234.4),(107.4,234.4),(107.4,226.6),(134.9,226.6),(134.9,258.4),(173.3,258.4),(173.3,260.6),(182,260.6),(182,287.3),(162,287.4),(162,290.8),(146.6,290.9),(146.6,287.5),(93.2,287.7),(93.2,291.1),(79,291.1),(79,268),(66,268),(66,234.4),(47.6,234.4).
- **Fly tower:** x 83..97.4, z 198.8..234.4, height about 23, white roof with 5 skylights.
- **West lobby (L-shaped):** height about 9 with a limestone coping. Polygon (50.9,234.4),(66,234.4),(66,268),(79,268),(79,289.6),(51.1,289.7).
  - The north end has 3 tall limestone-framed entrance portals (about 5×7 m), each with mullioned glass, plus steps and handrails.
  - There is a planter, black lamp posts and a brick-paver plaza.
- **NW block, west face:** a belt course at 9.5 m with 5 small square windows above it, a plinth, and 2 doors with steps.
- **North wing:** x 97.4..107.4, z 203.8..234.4, height 9.
- **Connector:** x 107.4..129.2, z 220.5..226.6, height 5.
- **NE block:**
  - Two N–S hipped tile wings at x 135..149 and x 158.6..173, z 209.7..236. Eave 12.7, ridge 15.4.
  - A flat link between them at x 149..158.6, height 11.
  - A south hip-ring block at x 135..173, z 231..258.4. Eave 12.4, flat top 14.4.
- **Raised auditorium box:** x 99..128, z 260.6..268, top 20.2.
- **Solids:** use the OSM ring way/117146484 in data/campus.json.

**Hicks pavilion and surroundings:**
- **Pavilion:** x 106.8..133, z 298.2..312.3, top about 4.3, white roof with a brick-red rim.
- **Corner skylight hips:** four low terracotta pieces, each 0.7–1 m high:
  - SW: x 103.8..116.2, z 307.2..314.8
  - SE: x 123.5..135.1, z 307.2..314.8
  - NW: x 103.8..111.1, z 296.3..300.6
  - NE: x 127.8..135.1, z 296.3..300.3
- **Planter:** x 115.8..123.5, z 317..320.
- **Lawns:** D-shaped lawns at x 95..114 and x 125..144, z 307..320.
- **Walks:** an E–W walk at z about 322 (x 93..143) and a N–S walk at x 142..147 (z 299..347).
- **Curved walk:** runs from (53,293) to (93,322).
- **Sunken areas:**
  - A sunken light-well band at x 73..143, z 326.6..330, with brick walls and brown pipe railings.
  - A round sunken court at x 110..121, z 335..343.
- **Edges and street:**
  - A tree row along Stewart's south face at z 291..297.
  - The State St walk at z 341..346, then a brick bike path at z 347..353.
- **Solids:** use the OSM ring way/158307900.

### Exact next steps
1. Stitch the Hicks pano tiles with PIL into a 2944×1472 image (pano heading 18.57), then use `persp.py` to make views.
2. Write `stewart.js` in the union.js style:
   - Materials: one Bucket per material, `ring`/`offset` for the partial tile skirts.
   - Blocks: the fly tower, the lobby with its 3 portals, the NE hipped wings and window rows.
   - Far LOD under 5k tris, switched at about 250 m by a pump mesh; stats; OSM solids.
3. Write `hicks.js`:
   - The pavilion and its 4 skylight hips.
   - The sunken band and round court, with walls and floors below y=0 and railings.
   - Lawns, walks, planter and lamps; a far LOD; solids.
4. Add the poses:
   - g2-stew-west, cam 33,1.7,267 looking east
   - g2-stew-nw, from 33,1.7,217
   - g2-stew-south, from 105,1.7,360
   - g2-hicks-s, from 122,1.7,313
   - an aerial and a far shot for each building
5. Run at least 3 render rounds under the shots lock, then save the final JPGs and finish this report.

### References
| asset | path | source URL | author | licence |
|---|---|---|---|---|
| Street View pano 1oCxnoDPRMA9xs5nUJzouw (scratch only, not in repo) | main checkout data/raw/streetview | Google Street View | Google | needs-clearance |
| Street View pano wAIHN7NdJxoKqHXyH8FSMw (scratch only) | main checkout data/raw/streetview | Google Street View | Google | needs-clearance |
| Street View pano vZePHDNffddr4Fnn5KufgQ (scratch only) | main checkout data/raw/streetview | Google Street View | Google | needs-clearance |
| Street View pano kRBatQLIgnOBB2a7PBHZVA (scratch only) | main checkout data/raw/streetview | Google Street View | Google | needs-clearance |
| User pano CAoSFkNJSE0wb2dLRUlDQWdJQzZoLWVqSGc. (18 tiles, scratch only) | scratch sv/ | Google Street View (user contribution) | Kaho Sakaue | needs-clearance |

I found no usable online exterior photos of Stewart or Hicks. Wikimedia Commons and web searches returned only history: Stewart opened in 1958 as the Memorial Center, architect Walter Scholer.
