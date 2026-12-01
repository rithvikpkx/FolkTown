# G3 south-west: hi-fi hotspots (math, recitation, cl50, armory, lawson)

Branch `hifi/g3-southwest`, made from `high-fidelity-maps` d976982. Every module lives in `packages/saltline/src/campus/hotspots/<id>.js`, uses the shared kit `hotspots/lib/g3-southwest-kit.js`, and follows the contract `build(G, zone) → { id, group, solids, stats, update }`.

Geometry is in world coordinates on y = 0 (x points east, z points south). Each module has a near LOD and a far LOD that swap at 250 m; `?far=1` forces the far LOD.

## Final report

### Buildings

| id | building | OSM | world centre | near tris / draws | far tris / draws | solids | est. GPU MB | render rounds |
|---|---|---|---|---|---|---|---|---|
| `math` | Mathematical Sciences Building (MATH) | way/117147177 | (-144, 122) | 11.3k / 23 | 97 / 6 | 22 | ≈1.1 | 3 + undercroft polish |
| `recitation` | Recitation Building (today Schleman Hall, SCHM) | way/117147167 | (-97, 165) | 14.0k / 17 | 128 / 3 | 7 | ≈1.4 | 2 + polish |
| `cl50` | Class of 1950 Lecture Hall (CL50) | way/309492283 | (-84, 104) | 4.7k / 9 | 333 / 5 | 13 | ≈0.45 | 2 + polish |
| `armory` | Purdue Armory (ARMS) | way/117147171 | (-187, -81) | 9.1k / 19 | 70 / 7 | 5 | ≈0.85 | 3 + polish |
| `lawson` | Lawson Computer Science Building (LWSN) | way/159752222 | (-248, -55) | 9.0k / 14 | 97 / 4 | 8 | ≈0.9 | 2 + polish |

How the numbers were measured:
- **MB:** geometry estimated at about 96 B per triangle. The shared textures (`public/campus/hifi/math/` 404 KB and `recitation/` 304 KB of JPG, decoded to ≈0.7 MB of GPU memory each) are loaded once for all five buildings.
- **Module JS:** math 23 KB, recitation 18 KB, cl50 12 KB, armory 25 KB, lawson 18 KB.
- **Budgets:** all modules are well inside near ≤150k tris and ≤60 draws, and far ≤12 draws and <5k tris.
- **Smoke test:** every module also loads in Node (no DOM) with finite geometry.

### What was built

**math**
- 37 m brick tower with five projecting bays per long face (V-notches, double window strips) and punched-window end bays.
- Precast top band, parapet, roof guard frame, walkways and penthouse.
- Ground floor:
  - a dark undercroft on slim square pilotis under the deep 4.6 m concrete canopy, with round downlights;
  - recessed dark lobbies at both ends (1.4 m in);
  - an open through-passage.
- North wing with a hip roof, the connector, the south annex and the west blocks.

**recitation**
- H-plan with three storeys of dark brown-red brick (Bricks094 tinted 0x7a4038) on a rough-cut limestone base course (≈1.25 m).
- Belt course, 2-storey limestone corner pilasters on the pavilions, corbels, a dentil course and the frieze.
- Deep dark eaves with copper-brown gutters and downpipes; red clay-tile hip roofs with a flat centre deck and skylights.
- Multi-pane bronze-framed windows.
- Two pedimented east porches; the south one carries the inscription "RECITATION BVILDING".
- West porch with a balustraded balcony and a tall arched window.
- East-front sidewalk and paved recess with a row of 14 inverted-U bike racks; foundation shrubs.

**cl50**
- Curved south colonnade of tall brick piers on limestone bases, carrying a brick fascia with round medallions.
- Bronze spandrel band and dark soffit over a dark, reflective recessed glass upper storey; dark recessed ground-floor entrances.
- Light paved plaza across the curved front (≈11 m deep, stopping short of the Recitation Building).
- Flat roofs with rooftop units; the rear block.

**armory**
- 2-storey front block in red-brown brick:
  - limestone water table;
  - wide multi-pane ground-floor windows and arched upper windows with keystones;
  - stepped parapet with limestone coping;
  - round-arched limestone entrance.
- Drill hall:
  - pale orange-red clay-tile gable roof with a long louvred ridge monitor (67 m, almost end to end);
  - stepped gable parapet: limestone kneelers, sloped coping, a shoulder step on each slope and a raised apex block;
  - one huge semicircular mullioned gable window;
  - buttress piers on the side walls.
- Site: FREEDOM SQUARE pillars and the HONOR flagpole plinth.

**lawson**
- 3-storey wings in dark purple-brown brick (Bricks094 tinted 0x6c3b38) with a limestone base, band and coping.
- Limestone corner entrance pavilion on the SE chamfer:
  - glazed recessed entry up six steps with handrails;
  - a deep semi-elliptical projecting canopy drum with "LAWSON COMPUTER SCIENCE BUILDING" wrapping round it;
  - a 2nd-floor ribbon window under an incised arch, a set-back 3rd floor and the square tower block (19 m).
- South wing: a bowed 3rd-floor glass band, cantilevered 2.4 m, with a visible soffit.
- East wing: curved dark-glass curtain-wall tower.
- Plaza across the full front: red pavers framed by concrete, raised 0.9 m terraces with rails either side of the stair, and planters with shrubs.

### Shots
All shots are in `docs/hifi/shots/g3-southwest/`. In the side-by-sides, the render is on the left and the reference photo on the right.

| building | files |
|---|---|
| math | `math-photo-vs-tour.jpg`, `math-east-vs-elevation.jpg`, `math-far.jpg` |
| recitation | `recitation-photo-vs-tour.jpg`, `recitation-corner-vs-photo.jpg`, `recitation-porch-vs-photo.jpg`, `recitation-air.jpg`, `recitation-far.jpg` |
| cl50 | `cl50-front-vs-sunny.jpg`, `cl50-front-vs-snow.jpg`, `cl50-under.jpg`, `cl50-air.jpg`, `cl50-far.jpg` |
| armory | `armory-front-vs-pillars.jpg`, `armory-front-vs-flagpole.jpg`, `armory-gable-vs-photo.jpg`, `armory-air.jpg`, `armory-far.jpg` |
| lawson | `lawson-photo-vs-portico.jpg`, `lawson-south-vs-architect.jpg`, `lawson-east-vs-photo.jpg`, `lawson-air.jpg`, `lawson-far.jpg` |

Poses are in `tools/hifi-poses/g3-southwest.json`. Re-render with `node tools/saltline-hotspot-shots.mjs g3-law-photo …`.

### Suggested fast-travel viewpoints
All are eye level (y = 1.6) on walkable ground.

| id | camera (x, y, z) | look target |
|---|---|---|
| math | (-112, 1.6, 162) | (-140, 20, 122) |
| recitation | (-58, 1.6, 192) | (-95, 9, 170) |
| cl50 | (-84, 1.6, 135.5) | (-84, 6, 115) |
| armory | (-187, 1.6, -6) | (-187, 6, -40) |
| lawson | (-212, 1.6, 4) | (-236, 8, -19) |

### Main references
The full lists (≈70 photos) are in `reference/hifi/<id>/SOURCES.md`. These are reference only: none are used as textures.

| building | photo | URL | author | licence |
|---|---|---|---|---|
| math | tour-MATH-1.jpg (repo `reference/purdue-photos/`) | (repo) | n/a | n/a |
| math | elevation | https://www.flickr.com/photos/68533579@N00/8247982/ | walindsey | ARR, needs-clearance |
| math | SW corner | https://collections.lib.purdue.edu/campus/buildings/64 | Purdue University | needs-clearance |
| recitation | tour-REC.jpg (repo `reference/purdue-photos/`) | (repo) | n/a | n/a |
| recitation | corner, two facades | https://www.flickr.com/photos/26329029@N06/27151728016/ | artistmac | CC BY-SA 2.0 |
| recitation | inscription porch | https://www.flickr.com/photos/44953908@N03/4176186789/ | bellanox | needs-clearance |
| recitation | porch close-up | https://www.flickr.com/photos/26329029@N06/26580278833/ | artistmac | CC BY-SA 2.0 |
| cl50 | colonnade, sunny | https://www.flickr.com/photos/40960234@N02/4427928628/ | Purdue Admissions | ARR, needs-clearance |
| cl50 | colonnade, snow | https://www.flickr.com/photos/21881956@N05/11612799265/ | vaxomatic | CC BY 2.0 |
| armory | drill-hall gable | https://www.flickr.com/photos/26329029@N06/27185084735/ | artistmac | CC BY-SA 2.0 |
| armory | Freedom Square pillars | https://www.flickr.com/photos/99491151@N00/53919953513/ | courthouselover | ARR, needs-clearance |
| armory | front block + flagpole | https://www.purdue.edu/newsroom/2026/Q2/trustees-approve-renovation-of-classrooms-offices-in-historic-purdue-armory/ | Purdue University | needs-clearance |
| lawson | portico, sunny | https://www.flickr.com/photos/82022259@N00/1131171263/ | sarbruis | ARR, needs-clearance |
| lawson | architect photo | https://gibraltardesign.com/portfolio_page/purdue-universitys-lawson-computer-science-building/ | Gibraltar Design | needs-clearance |
| lawson | elevated corner | https://commons.wikimedia.org/wiki/File:Lawson_Computer_Science_Building.jpg | Wikimedia Commons | see page |

Other sources:
- **Measurements:** Google photorealistic 3D-tiles top-down height grids (math, recitation, cl50, armory) and Apple Maps flyover captures, both used as reference only and **not committed**.
- **Footprints:** OSM data in `data/campus.json`.
- **Lawson heights:** Lawson is outside the Google tile coverage, so its heights come from photos and storey counts.

> Note: `reference/hifi/recitation/long-facade-lawn-*.jpg` and `modern-entrance-canopy-wing-roofs.jpg` show the *other* Schleman building (Student Services). They were not used.

## Asset ledger

| asset | path | source URL | author | licence |
|---|---|---|---|---|
| Bricks094 (dark brick, col/nrm/rgh; tinted per building) | public/campus/hifi/math/brick-dark-*.jpg | https://ambientcg.com/view?id=Bricks094 | ambientCG (Lennart Demes) | CC0 |
| Concrete034 (limestone/concrete/paving, tinted) | public/campus/hifi/math/concrete-*.jpg | https://ambientcg.com/view?id=Concrete034 | ambientCG | CC0 |
| RoofingTiles007 (clay barrel tile) | public/campus/hifi/recitation/clay-tile-*.jpg | https://ambientcg.com/view?id=RoofingTiles007 | ambientCG | CC0 |
| Canvas textures: "RECITATION BVILDING" inscription, "LAWSON COMPUTER SCIENCE BUILDING" lettering, FREEDOM / SQUARE pillar labels, flag, monitor louvres, far-LOD bay atlases | generated in code (modules + kit) | n/a | FolkTown | own work |
| Reference photos | reference/hifi/&lt;id&gt;/ | see reference/hifi/&lt;id&gt;/SOURCES.md | various | needs-clearance (reference only) |

Removed this round because they were no longer used: Bricks085 (`hifi/lawson/brick-red-*`, too orange) and MetalPlates013 (`hifi/armory/metal-*`, since the armory roof is clay tile).

Build: `pnpm --filter @folktown/saltline build` passes (run once at the end through the shared lock).

## Shared files touched
None. Everything is in owned paths: the five modules, `lib/g3-southwest-kit.js`, `public/campus/hifi/{math,recitation}/`, `reference/hifi/<id>/`, `docs/hifi/g3-southwest.md`, `docs/hifi/shots/g3-southwest/` and `tools/hifi-poses/g3-southwest.json`. `docs/assets.md` was not edited: the integrator should copy the ledger above into it.

## Honest gaps
- **math:**
  - The lobby solids use the full footprint, so they are 1.4 m larger than the recessed lobby walls at the two ends.
  - The undercroft piers are not separate solids.
- **recitation:**
  - The window muntins are simplified to mullions and transoms.
  - The corbels are boxes, not carved scrolls.
  - The bike racks have no bikes.
  - The base course is a tinted texture, not separate rough blocks.
- **cl50:** the side and rear walls are plainer than the real building (no return piers on the side elevations, few side doors).
- **armory:**
  - The stepped gable parapet is simplified to one shoulder step per side.
  - The iron balcony over the entrance is minimal.
  - The side-wall service annexes are approximated.
- **lawson:**
  - No Google height data, so heights come from photos (±1 m).
  - The east glass tower's top detailing and the rooftop plant are generic.
  - The north and west wing elevations repeat the punched-window rhythm without the real exceptions.
- **All five:**
  - Interiors are not modelled.
  - Shrubs are simple frustums and there are no trees: trees are left to the campus vegetation layer.
  - Ground around the buildings is mostly left to the campus base, apart from the recitation sidewalk and the lawson plaza.
