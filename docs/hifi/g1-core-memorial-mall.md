# G1 core: Memorial Mall / Hello Walk (`memorial-mall`)

## Built (2026-12-01)

`packages/saltline/src/campus/hotspots/memorial-mall.js` (id `memorial-mall`, BOX x -110..70, z 120..400) was rewritten; the API is unchanged: `build(G, zone) -> { id, group, solids, update, stats }`, the trees still go through `buildWalkTrees` with a camera pump. The geometry helpers are in `hotspots/lib/g1-core-mm-geo.js` (a per-material merge bin, mitred offset lines, arc bands, oriented boxes, instancing). Measurements are in `hotspots/data/memorial-mall-measure.json` and the OSM data in `data/mall.json` (unchanged).

### What is modelled
- **Walks:** concrete bands at the measured widths and offsets (46 OSM ways), UV-mapped so the saw-cut joints fall on 2 × 2 square slabs. Hello Walk is 3.1 m wide with 1.55 m slabs. Walks sit in four height tiers so crossings do not z-fight. The bike path is asphalt with a yellow dashed centre line.
- **West plaza:** tan paver half-disc (r 7.9) with a concrete ring (to r 9.5). Flower crescents (r 9.5–11.25) are gapped automatically where walks cross. Two clipped hedge masses flank Hello Walk on mulch.
- **East circle:** grey paver disc, concrete ring and concrete cross, with bike-path dashes across it. Begonia crescents with cannas. The OSM pedestrian ring way is replaced by the modelled ring.
- **Gateway:** four limestone pillars on the circle's west arc. Each has a plinth, rough shaft, mouldings, cornice, a low hipped cap, a carved tablet and a small bronze plate. Between the pillars run concentric low limestone walls (0.85 m, with coping) and an iron picket fence with spear tips, 1.86 m tall.
- **Plaques:** two bronze diamond plaques in darker concrete diamond frames, on the walk's centre joint: Restoration / Class of 1951 at x -48.6, and Hello Walk "Smile And Say Hello To Everyone You Meet" at x -22.0, inside the r 2.1 round widening. The text reads walking east.
- **Furniture:** Purdue black post lanterns (50, instanced, warm emissive glass) every ~26 m along walks ≥ 3.3 m wide and around both plazas. Black metal slat benches (29, instanced) on the plaza crescents, the fountain loop and along the walks.
- **Class of 1894 fountain:** round limestone pool with water, and a lathe-turned two-tier cast basin on a pedestal, on a paved loop.
- **John Purdue's grave:** iron picket railing with gilt finials, headstone and ledger, on a paved loop.
- **Flagpole:** 19.5 m, gilt ball, US and Indiana flags.
- **Memorial Mall Drive:** yellow-painted curbs, chain bollards (3.2 m spacing, sagging chains), and a median with ornamental grass clumps and junipers.
- **Lawn:** mown-tone patches.
- **Trees:** 147. OSM tree nodes are merged with the 64 measured canopy peaks: species comes from height/radius, and scale = measured height / species height.
  - **Hello Walk pears:** Hello Walk itself is lined by small upright Callery pears: a near pair at x ≈ -42.4 (beside the hedges) and a far pair at x ≈ 0.5 (before the gateway).
  - They are placed symmetrically at ±6.1 m off the walk centre, about 6.9 m tall (shared `pear`, scale 0.78), and keep the shared seasonal palette.
  - Between the two pairs the walk is open lawn, as the tour photo and the Google top-down raster both show. The large trees stay farther out.
  - Each pear also passes `sx: 0.62` for a narrow oval crown. The shared tree system currently ignores it, because `env/trees.js` computes `sx` from a hash; honouring `t.sx` there is a one-line change for its owner.
- **Far LOD:** beyond 250 m from (-20, 258), with 15 m hysteresis, via an `onBeforeRender` pump; `?far=1` forces it. It draws lawn, walk/road ribbons, plazas and bed arcs in flat colours.

### Numbers
- **Triangles:** about 76k near (shared trees excluded; this includes about 1.45k instanced bedding plants), 679 far.
- **Draw calls:** 30 near, 4 far (+ trees).
- **Solids:** 255 (pillars, walls, hedges, fountain pool, grave railing, flagpole, lamps, benches, tree trunks).
- **Assets:** 1.1 MB (10 JPGs, 512 px–1K).
- **Page errors:** none.

### Suggested fast-travel viewpoint
Camera **(-53.0, 1.7, 251.9)** looking at **(0, 1.5, 251.9)**: the west end of Hello Walk, on the walk just west of the Restoration plaque, looking east down Hello Walk toward the gateway pillars and Stewart Center. This is the tour-photo view.

### Shots
`docs/hifi/shots/g1-core/`: `mm-hello.jpg`, `mm-hello-vs-photo.jpg` (render | tour photo), `mm-gate.jpg`, `mm-fountain.jpg`, `mm-aerial.jpg`. Poses are in `tools/hifi-poses/g1-core-mm.json`.

### Known gaps
- **Flagpole position** is a guess (between the fountain and the grave, from the snow photos); it cannot be resolved on the rasters.
- **Fountain and grave** details are approximate: no carved basin ornament, no inscription on the headstone. The fountain is at the far west end, inside the box.
- The **pillar carvings** (class years, relief) are reduced to a flat tablet and plate. The walls are smooth limestone, not rough ashlar.
- **Season:** the shared tree system is autumn. The tour photo is spring, with flowering Callery pears and bare oaks, so the foliage colour differs.
- **Bedding plants** are low-poly blobs. The hedges are smooth rounded boxes with a leaf texture.
- **Not in this module:** Stewart Center (end of the vista) and the buildings around the mall. A possible third plaque near the gateway is not modelled.
- **Lamp positions** are rule-based (spacing along walks), not surveyed.

### Asset ledger

| asset | path | source URL | author | licence |
|---|---|---|---|---|
| Concrete slab + saw-cut joints | public/campus/hifi/memorial-mall/slab.jpg, slab-n.jpg | https://ambientcg.com/view?id=Concrete034 | ambientCG (Lennart Demes) | CC0 (joints added with PIL) |
| Grey pavers | public/campus/hifi/memorial-mall/pavers-grey.jpg, pavers-grey-n.jpg | https://ambientcg.com/view?id=PavingStones099 | ambientCG (Lennart Demes) | CC0 |
| Tan pavers | public/campus/hifi/memorial-mall/pavers-tan.jpg, pavers-tan-n.jpg | https://ambientcg.com/view?id=PavingStones114 | ambientCG (Lennart Demes) | CC0 (tinted) |
| Limestone | public/campus/hifi/memorial-mall/limestone.jpg | https://ambientcg.com/view?id=Concrete040 | ambientCG (Lennart Demes) | CC0 |
| Mulch | public/campus/hifi/memorial-mall/mulch.jpg | https://ambientcg.com/view?id=WoodChips002 | ambientCG (Lennart Demes) | CC0 |
| Bronze plaques atlas | public/campus/hifi/memorial-mall/plaques.jpg | generated (reference/hifi/memorial-mall/tools/make_textures.py); inscriptions from the David441491 Flickr photos | FolkTown | generated; Times New Roman Bold system font, needs-clearance for redistribution |
| US / Indiana flags | public/campus/hifi/memorial-mall/flags.jpg | generated (make_textures.py) | FolkTown | generated (public-domain designs) |
| Grass, asphalt, leaves | public/campus/walk/grass-albedo.jpg, asphalt-albedo.jpg, leaves-albedo.jpg | existing shared textures (see docs/assets.md) | see docs/assets.md | see docs/assets.md |

Run the texture script from the repo root with `python3.12 reference/hifi/memorial-mall/tools/make_textures.py`; the ambientCG zips go in `/tmp/mmtex/<id>/`. Make the final JPGs with `python3.12 reference/hifi/memorial-mall/tools/final_shots.py`.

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
