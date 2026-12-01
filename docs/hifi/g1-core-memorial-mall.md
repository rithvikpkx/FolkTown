# G1 core: Memorial Mall / Hello Walk (`memorial-mall`)

## Status (paused)

Paused at 2026-12-01 05:14Z, about 15 minutes in. Research and measurement are done. **No code changes yet**: `memorial-mall.js` is untouched. No textures downloaded, no screenshots taken. No Vite/Chrome running, shot lock not held.

### Done
- **References gathered** (saved as ≤900 px copies in `reference/hifi/memorial-mall/`, table below). Key findings:
  - The **Hello Walk plaques** are bronze diamonds set in a concrete diamond frame, with saw-cuts running to the corners and cross-head screw bosses at the corners:
    - (1) "Hello Walk / Smile And Say Hello To Everyone You Meet"
    - (2) "Memorial Mall and Hello Walk Restoration / With Fond Memories / The Class of 1951 / On Their 50th Anniversary"
  - The tour photo looks **east**: the building at the end is Stewart Center (G2), across Memorial Mall Drive.
  - Near the east end are the **four limestone gateway pillars** (Commons, CC0, "once the gateway to Purdue"). Low limestone walls with iron fence run between them, with pink/red begonia beds and grey tumbled-paver plazas.
  - Near University Hall are the **Class of 1894 fountain** (two-tier basin on a pedestal in a round pool), **John Purdue's grave** (iron railing) and a **flagpole** (US + Indiana flags).
  - Lamps are black fluted post lamps with lantern heads. Benches are black metal. The drive has yellow-painted curbs, chain bollards, and medians planted with ornamental grass and juniper.
- **Measured** from the Google top-down rasters (scripts in `reference/hifi/memorial-mall/tools/measure.py` and `rays.py`; output in `hotspots/data/memorial-mall-measure.json`):
  - Hello Walk is **3.1 m wide**, centre line z ≈ 251.7.
  - Slabs have a centre joint plus transverse joints about every 1.55 m (square slabs, from the photo).
  - **West plaza** is a semicircle centred (-59.9, 251.7). Paved r ≈ 9.5 m: an inner tan paver disc r ≈ 7.9 plus a concrete ring. Red flower-bed crescents at r 9.5–11.25. Clipped hedge arcs flank the walk at about x -50.5..-46.6, z 243.3–250.3 and 252.9–257.7.
  - **East circle** is centred (17.75, 251.3), paved r ≈ 10.5. Red crescents at r 10.5–13 in four quadrants. The bike path (asphalt, yellow centre line, x 19.5–22.6) crosses it. Memorial Mall Drive asphalt is at x 29–36.
  - **Plaque positions:** the Restoration plaque is at (-48.6, 251.6), at the west plaza edge between the hedges. The Hello Walk plaque is at (-22.0, 251.6), inside a round widening of the walk (r ≈ 2.1 m).
  - **Fountain** loop is centred (-53.5, 223.7) with r ≈ 4.7; pool r ≈ 2.5. The grave loop is centred (-42.4, 223.6) with r ≈ 3.7.
  - **Walk widths** for 46 OSM ways are in the JSON. Examples: west edge walk 3.8 m, east edge walk 3.4 m, diagonals 2.1–3.0 m, south walk 6 m, bike path 3.0 m.
  - **Trees:** 64 canopy peaks with height and radius. The pears beside Hello Walk match the OSM nodes:
    - near pair (-43, 245.4) and (-41.8, 257.7): h 8–9 m, r 3 m
    - far pair (0.6, 245.7) and (0.5, 257.9): h 12–13 m, r 7–8 m

### Half-done
- Choosing textures. I had just fetched the ambientCG preview list (Concrete0xx, PavingStones0xx, Bark0xx, Ground037/054). Nothing is downloaded yet.

### Next steps (plan)
1. Write `hotspots/data/memorial-mall-hifi.json`: OSM trees merged with canopy peaks (species pear, oak, maple or linden; scale from measured height), measured widths and offsets, plaza, pillar, plaque, fountain and grave geometry.
2. Textures, each ≤1–2K JPG under `public/campus/hifi/memorial-mall/`:
   - concrete slab tile with saw-cut joints (from ambientCG concrete)
   - grey tumbled pavers
   - mulch
   - bronze plaque atlas generated with PIL (both inscriptions, Times/Georgia)
3. Rewrite `memorial-mall.js`, keeping the API, BOX, solids and the `buildWalkTrees` pump:
   - concrete walks UV-mapped to slabs
   - plazas with paver disc and ring
   - flower crescents and clipped hedge arcs
   - diamond plaques
   - limestone pillars, walls and iron fence
   - instanced Purdue lantern lamps and benches
   - fountain (lathe), grave railing, flagpole and flags
   - yellow curbs, chain bollards, median grasses
   - `THREE.LOD` far version (<5k tris: lawn, walk and road polygons)
4. At least 3 shot rounds under `/tmp/g1-core-shot.lock`, using `mm-` poses:
   - Hello Walk photo pose: about (-52, 1.6, 251.7) looking east
   - Street View poses
   - aerial
   - far (~400 m)
5. Final JPGs and report.

### References

| asset | path | source URL | author | licence |
|---|---|---|---|---|
| Hello Walk tour photo | reference/desktop-campus-map/Research/exterior-references/tour-Hello_Walk.jpg | owner folder (Purdue tour) | Purdue | needs-clearance |
| Restoration plaque | reference/hifi/memorial-mall/flickr-hello-walk-1-david441491.jpg | https://www.flickr.com/photos/97578613@N08/13189556755 | David441491 | CC BY-NC-ND |
| Hello Walk plaque | reference/hifi/memorial-mall/flickr-hello-walk-2-david441491.jpg | https://www.flickr.com/photos/97578613@N08/13189850804 | David441491 | CC BY-NC-ND |
| Hello Walk gate view | reference/hifi/memorial-mall/flickr-hello-walk-rasputin243.jpg | https://www.flickr.com/photos/39462315@N03/4640808439 | rasputin243 | CC BY-NC |
| Mall, pillars and flowers | reference/hifi/memorial-mall/flickr-memorial-mall-agius.jpg | https://www.flickr.com/photos/24075890@N00/74651143 | agius | CC BY |
| Mall paver circle and lamps | reference/hifi/memorial-mall/flickr-memorial-mall-thoth188.jpg | https://www.flickr.com/photos/79578372@N00/1224514803 | thoth188 | CC BY-NC-SA |
| Flagpole, snow | reference/hifi/memorial-mall/flickr-mall-flags-snow-vaxomatic.jpg | https://www.flickr.com/photos/21881956@N05/11613208184 | vaxomatic | CC BY |
| 1894 fountain, snow | reference/hifi/memorial-mall/flickr-mall-grave-snow-vaxomatic.jpg | https://www.flickr.com/photos/21881956@N05/11612881575 | vaxomatic | CC BY |
| Mall 2017 | reference/hifi/memorial-mall/flickr-mall-2017-david441491.jpg | https://www.flickr.com/photos/97578613@N08/39815986822 | David441491 | CC BY-NC-ND |
| Mall sign | reference/hifi/memorial-mall/flickr-mall-sign-vaxomatic.jpg | https://www.flickr.com/photos/21881956@N05/11612908485 | vaxomatic | CC BY |
| Flag | reference/hifi/memorial-mall/flickr-mall-flag-boilermakerwes.jpg | https://www.flickr.com/photos/36607954@N05/3608678119 | boilermakerWes | CC BY-NC-ND |
| Mall 2019 | reference/hifi/memorial-mall/flickr-mall-2019-david441491.jpg | https://www.flickr.com/photos/97578613@N08/49601919582 | David441491 | CC BY-NC-ND |
| Mall snow | reference/hifi/memorial-mall/flickr-mall-snow-vaxomatic.jpg | https://www.flickr.com/photos/21881956@N05/11613609676 | vaxomatic | CC BY |
| Mall (wes) | reference/hifi/memorial-mall/flickr-mall-boilermakerwes.jpg | https://www.flickr.com/photos/36607954@N05/3609466092 | boilermakerWes | CC BY-NC-ND |
| Mall (wes) 2 | reference/hifi/memorial-mall/flickr-mall-2-boilermakerwes.jpg | https://www.flickr.com/photos/36607954@N05/3608638553 | boilermakerWes | CC BY-NC-ND |
| Frozen fog | reference/hifi/memorial-mall/flickr-mall-frozen-fog-vaxomatic.jpg | https://www.flickr.com/photos/21881956@N05/6835707851 | vaxomatic | CC BY |
| Limestone gateway pillars | reference/hifi/memorial-mall/commons-limestone-pillars-garbino.jpg | https://commons.wikimedia.org/wiki/File:Limestone_pillars_purdue.jpg | Guilherme Garbino | CC0 |
| Street View frames (4 panos) | data/raw/streetview/memorial-mall/ (gitignored) | Google Street View | Google | needs-clearance (reference only) |
