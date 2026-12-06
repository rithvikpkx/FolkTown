# Team world: map extent, terrain, streets

Branch `alt/world`. Covers goals 1 to 3 of the world brief at a first level of quality. Streaming, furniture and polish come next.

## What changed

**Extent.** The `hifi-campus` zone now covers x −3350…+800, z −1460…+2450 (Bell Tower origin, z positive south) plus a ring of about 1 km. Old zone was about 1.8 × 1.3 km. The old file is kept at `data/raw/alt-world/hifi-campus-old.json` (gitignored).

**Pipeline** (`packages/map-tools/src/`):
- `alt-fetch-osm.py` fetches Overpass for the whole bbox and the ring, caching to `data/raw/alt-world/osm-extent.json`.
- `alt-fetch-dem.py` pulls USGS 3DEP bare earth from the 3DEP ImageServer. It writes a 1 m grid over the detailed area and 6 m over the ring, resampled through each tile's geotransform so there are no seams.
- `alt-bake-terrain.py 2.0` writes `public/campus/hifi/terrain-rg16.png` (2 m, 2136 × 2016), `terrain-ring-rg16.png` (12 m) and `terrain.json` (levels, 60 m blend, datum 189.95). Afterwards run `node tools/terrain-pack.mjs`: it writes the packed heights the page downloads (`*.h16.gz`) and names them in `terrain.json`; `pnpm test` and the site's build fail until it has been run.
- `alt-bake-zone.py` (run with `uv run --with shapely`) writes `data/zones/hifi-campus.json` (4.2 MB) with these counts:
  - 5,412 buildings. Height comes from LiDAR `heightLidar` for 1,359, OSM levels × 3.6 m for 52, manual fixes for 5, OSM height for 1, and a type default for 3,995. Tiers: 1,400 medium, 4,012 low.
  - 7,313 paths, 2,411 areas (48 water, clipped to the ring with holes kept), 2,567 street features, 5,488 trees.
  - Each road carries hw, width, lanes/lanesF/lanesB, oneway, maxspeed, expressway, bridge, layer, junction, turn, sidewalk, ref and name.

**Terrain** (`campus/terrain.js`, `campus/ground.js`). Terrain is multi-level: a fine 2 m grid near campus and a 12 m grid in the ring, blended at the edge and chunked. The climb to Slayter, Mackey and Ross-Ade, the drop to the Wabash, and the bluffs all read. The ground shader paints by landuse (lawn, woods, farmland, pitches, golf and so on). Building pads are flattened by the existing loader.

**Vertical exaggeration** (owner decision: 1.5 is the default; `?vex=1` gives true scale, `?vex=k` any 0.5 < k ≤ 3). `loadTerrain` exaggerates the land form, not the noise: each level gets h += (vex − 1) · lowpass(h), with the low-pass an 8 m block mean and three ~24 m box passes. It runs before any pad flattening or carving, so every consumer reads the same exaggerated field through `heightAt` and `T.heights`: hotspot pads and carves, massing plinths, roads, walks, stairs, water, Ross-Ade's bowl, the player, bots, nav and the minimap. Massing plinths now reach down to the lowest corner of each footprint plus 0.4 m (2 to 14 m) so nothing floats on the steeper grade. The ground shader's light-only slope boost is now 1.8 / vex (×1.2 at the default), so total slope shading is unchanged. Beering Dr rises about 12 m from Stadium Ave to the Tower Dr crest; Stadium Ave rises about 14 m west from the Mackey low to Slayter.

**Road grading** (new `hifi/grade.js`, `?grade=0` off). After the hotspot pads are cut and before the ground is meshed, every OSM road (not bridges, tunnels or areas) gets a level cross-section and a smoothed long profile (Gaussian, σ 7 to 12 m), stamped into the fine grid over the carriageway plus a 3.5 m shoulder fade. Overlapping roads average, the change is softly clamped to ±1.2 m and hotspot pads are left alone. Streets on a side slope no longer tilt sideways or ripple with the LiDAR noise.

**Mackey SW corner** (`hifi/fixes.js`, per `reference/alt/mackey/commons-mackey-02.jpg`). The grass apron west of the Mackey lot (x −213.5…−205, z −598.5…−593.6) is asphalt now, with a concrete corner pad at Wooden Dr and the yellow curb sweeping round a 3 m return into the service road.

**Water** (`hifi/street.js`). Big water areas (over 40,000 m²; the river, already hydro-flattened in 3DEP) are draped on the terrain. Ponds stay flat at their pad height. Holes are honoured.

**Streets** (new `hifi/roads.js`, on by default, `?roads=0` falls back to the old flat lines). Roads are built in 128 m tiles that stream around the camera: built within 520 m, dropped beyond 700 m, one tile every third frame, with a 6 ms cap.
- **Asphalt:** crowned ribbons at OSM width (lanes when width is missing) with a seven-vertex cross-section, CC0 asphalt PBR and a per-vertex wear tint. The crown flattens inside junctions.
- **Curbs:** a concrete gutter pan and a 15 cm curb on urban streets of 40 mph or less. None on expressways or bridges.
- **Walks:** concrete footways with scored 1.5 m joints, asphalt cycleways, and draped concrete plazas.
- **Parking:** draped asphalt lots with 2.75 × 5.4 m stall lines.
- **Markings** (worn paint): double yellow centre lines, dashed white lane lines from the lane tags, and white edge lines on uncurbed arterials. Stop bars at the 70 signalised junctions and at stop-sign approaches. Zebra, ladder or line crosswalks follow the OSM `crossing:markings` tags.
- **Bridges:** the deck is interpolated between the abutments, with slab, parapets, and piers every 24 m.

**Nav** (`modes/nav.js`). Footprints are now rasterised by scanline fill plus a foot-radius capsule along each edge. It gives exactly the same blocked-cell count on the old zone (118,627). On the new zone it builds in 32 ms instead of 62.7 s. Page ready fell from 90 s to about 5 s.

**View distance and haze** (`hifi/index.js`, `game/render.js`). Camera far is now 6000. Far haze is per-frame `G.render.tune.volFarHaze = haze / (1 + agl/250)` (default `?haze=0.12`), so the skyline and the hill read from km away and aerials stay clear.

## Performance and load time (perf lead)

Where the load goes, walk mode, integrated map (`window.__bootT`, `window.__hifi.ms / warm / probes`, measured by `tools/alt-world-perf.mjs`):

1. navigation, JS parse, three: about 0.3 s.
2. `buildHifi` (`boot.level`): terrain, every hotspot module (lazy chunks fetched in parallel, built concurrently), ground, massing + facades, nav, roads prep, street, first road tiles. About 3.2 s; hotspots are 1.4 s of it.
3. `render.onLevelReady`, wrapped as probes(prewarm(render.js)): texture decode + upload near the spawn, parallel shader compile, render.js interior cube probe. Was 4.5 s, now about 2.8 s (1.8 s once the interior probe is deferred).
4. First two frames, then `__ready`.

What the load does now:

- **Deferred hotspots** (`lod.defer`, contract at the top of `campus/hifi/hotspots.js`): modules far from the core (the airport field) are built after `__ready`, one at a time, when the rendered camera comes within `buildAt`. Each gets the same post-processing as an eager module.
- **Texture prewarm** (`hifi/prewarm.js`): every texture is ranked by distance from the spawn camera. Image textures are decoded off the main thread (`fetch` → `createImageBitmap(blob)`) for at most 800 ms, then the nearest are uploaded for 900 ms. The rest trickle in after ready, nearest to the current camera first, 3 ms a frame. Was about 3 s of synchronous decoding inside `texSubImage2D`.
- **Shaders:** `compileAsync` with the main render target's state starts first, so programs link in parallel while textures decode. three's per-program `checkShaderErrors` (three synchronous GPU round trips per program, about 0.9 s) is off during the load. After ready, programs are checked a dozen at a time once they report completion, and link failures are still logged as console errors. `?glcheck=1` keeps three's check.
- **Reflection probes** (`hifi/probes.js`): captured after ready, starting 120 frames in. One cube face every other frame, far plane 400 m. About 0.4 s of work in total, 60 ms worst step. The load used to spend 0.6 to 1.1 s on them. Probes are 256 px so their cube-UV size matches the sky PMREM: the program key is unchanged when a probe is assigned to the ~200 glossy materials, so assigning them no longer recompiles anything.
- **Interior cube probe** (`game/render.js`, team world comment): when the camera opens more than 30 m outside the interior box, the capture runs 2.5 s after ready, one cube face per frame, then PMREM in its own frame, then `compileAsync` against the new environment; only after that are `interiorEnv` and the interior envMaps swapped. Worst step 27–90 ms (was one 220–250 ms frame). `?interior=sync` restores the old order.
- **Texture trickle after ready** rescans the scene for new textures every 300 frames, incrementally at 2 ms a frame (was a full traverse with a forced `updateMatrixWorld` every 120 frames, about 100 ms each).
- **Trees** (`env/trees.js`): crown and trunk geometries and the bark texture are built once per page and shared by the ~26 `buildWalkTrees` callers. Was 1.3 s of the load and 30 duplicate textures.
- **Enemies:** only spawn points within 260 m of the player are scored.
- **Fonts:** the Google Fonts CSS no longer blocks DOMContentLoaded.

| union start (perf tool) | baseline 4ef2fd0 | 3df9c03 on ec15096 | 0e16df2 on ec15096 |
|---|---|---|---|
| page ready, walk | 11.2 s | 9.8 s | 7.1–7.8 s |
| page ready, shooter default (saltline page) | 15.8 s | ~20 s (check: 20.08 s) | 11.6 s |
| onLevelReady | 4.5 s+ | 4.5 s | 1.9–2.2 s |
| heap | 1.45–1.8 GB | 2.5 GB | 1.65 GB |
| hitches in the 4 s after ready | | | walk worst 245 ms (2 frames over 100 ms), shooter worst 94 ms |

On 3704ad9 (stepped interior probe, incremental rescan, 256 px probes), same loaded machine: walk worst frame 368 → 162 ms (two frames over 100 ms), shooter 250 → 100–158 ms; ready 6.5–10 s depending on load (the coordinator's check on 50d1baa: default 6.5 s, walk 5.9 s).

The shooter's `levelReady` → first frame gap (about 1 s) is GPU-bound: a CPU profile of it (`FROM=levelReady tools/alt-world-cpu.mjs`) shows the main thread mostly idle while the GPU process works through texture uploads, mip generation and first draws. Moving texture budget between before and after `levelReady` (`?warmtex=0…900`) does not change the total. The real fix is compressed (KTX2) or smaller far textures.

The map grew by about 15 hotspots between the baseline and ec15096, and the machine load varies ±30%. Shooter mode spent about 2.3 s between `levelReady` and the first frame at 0e16df2; it is about 1 s now (see below).

fps (M5 Pro, uncapped, 1280×720): union about 120–250, mall 68–105, aerial 110–140, with 500–1,300 draw calls and 2.9–4.3 M triangles.

Rules for other teams:

- Late builds run on the main thread, so a deferred module must be fast (under 100 ms) or yield (`await new Promise(requestAnimationFrame)` or a `setTimeout(0)` every ~8 ms between chunks). airport-field now yields per row in its two big loops.
- Distance tests must use the rendered camera. Shot tools and fly mode move the camera after `level.update`; `hifi/index.js` keeps it in `camSeen`.
- Keep far meshes merged (one draw per material) and textures at 1K or less beyond 150 m.
- Use `buildWalkTrees` rather than private tree geometry, so the geometry is shared.
- Grass tufts stay off every hotspot solid. For paving that is not a solid, return `noGrass: [[x,z]...][]` from `build()`, or flatten the pad with `G.terrain.flattenPoly(poly, y, blend, { paved: true })`. Mackey's SW plaza and the Kozuch/FPC forecourt use `noGrass`.
- `onBeforeRender` runs for every render, including the reflection-probe cube faces, whose camera `.position` is the local origin (0, 0, 0). Any LOD pump must skip those cameras: `if (auxCamera(camera)) return;` with `auxCamera = (c) => !c || !c.isPerspectiveCamera || c.parent?.type === 'CubeCamera'` (context exports it from `env/trees.js`, which context owns; `hotspots/lib/g7-extras-kit.js` keeps a local copy). Before this guard, each probe capture moved the shared tree LOD bubble to the map origin, so trees near the real camera became flat impostors and black ground-shade ellipses (the "slab/blob near the camera" reports). `buildWalkTrees().update` and `lodPump` now guard; the other private pumps in 30 hotspot files only flicker for one frame per capture.
- Playable area: `PLAY_LOBES` in `hifi/index.js` adds rectangles beyond `zone.bounds` (now the Celery Bog lobe x −2600…−1200, z −2600…−1400, and the Lilly Nature Center lobe x −2050…−1600 down to z −2900; trailhead travel point (−1680, −2125)). Physics bounds, the nav grid and `G.walkRegion` cover the enclosing rectangle, and the rest of it is walled off (nav, walk solids, player-only physics prisms). `zone.bounds` (ground mask, grass) is unchanged; north of z −1520 the terrain is the ring's 12 m grid, edge-clamped north of z −2520. The nav A* arrays are now allocated on the first path query.
- props-statue is now `terrainAware`: it flattens a 10 m disc under the pedestal, gravel and bed, and drapes its walks and railings on the terrain, instead of the loader flattening its whole 30 m bbox to the pedestal height (which buried the west half of the FPC pavilion front).

Tools:

- `tools/alt-world-perf.mjs [pose…]`: ready time, timeline, hitches, fps, draws and heap per pose. Env: `WALK=0`, `EXTRA='&x=1'`, `OUT=`.
- `tools/alt-world-cpu.mjs`: V8 CPU profile from attach to ready. Use it with an unminified build in `dist-walk/world-dbg`; see the file header.
- `tools/alt-world-late.mjs`: deferred-module state at a pose.
- `tools/alt-world-heap.mjs`: sampling heap profile.

## Numbers before the perf work (this machine, headless Chrome, q=medium)

| | ms |
|---|---|
| terrain | 85 |
| hotspots | 1,358 |
| ground | 177 |
| massing | 126 |
| nav | 37 |
| roads prep | 911 |
| first road tiles | 212 |
| street | 359 |
| total build | 3,331 |

Page ready took 5.4 s before roads and 16.3 s on the last run, on a shared, loaded machine; this needs re-measuring. Every shot pose ran at 60 fps (vsync cap) with 2.2 to 3.3 M triangles and 350 to 1,130 draw calls.

## Shots

`docs/alt/shots/world/`: union, mall, state-grant, northwestern, third-mccutcheon, us231-state, harrison-roundabout, airport-road, hill, aerial; vex15-beering-grade, vex15-stadium-grade and vex1-stadium-grade (the same pose at true scale), mackey-sw-apron (clipped to the cycleway edge, with STOP lettering) (all `&tod=noon`). The shot tool stands the player under the camera so the minimap matches. To regenerate them: `tools/hifi/ft-lock.sh node tools/alt-world-shots.mjs [pose…]` (poses are in `tools/alt-world-poses.json`).

## URL params

- `?vex=<k>`: vertical exaggeration (default 1.5, `?vex=1` true scale).
- `?grade=0`: no road grading pass.
- `?roads=0`: old flat road lines instead of `roads.js`.
- `?haze=<n>`: far haze strength (default 0.12).
- `?at=<id>` and the T menu are unchanged.
- Perf switches:
  - `?eager=1`: build deferred hotspots up front.
  - `?warmtex=<ms>`: texture upload budget before ready (default 900).
  - `?warmc=0`: no prewarm compile.
  - `?bitmap=0`: no off-thread decode.
  - `?bitmapms=<ms>`: decode wait (default 800).
  - `?glcheck=1`: keep three's shader error check.
  - `?probes=0`: no probes. `?probes=sync`: capture during the load. `?probewait=<frames>`: delay before capturing.
  - `?interior=sync`: interior probe during the load.

## Round 2 (3 to 4 December 2026)

- **`hifi_street` triangles** (known gap 111): 1.62 M constant, no culling, down to 254 K. The Wabash surface is an adaptive mesh: a triangle is split only where its edge is 64 m or longer, or where the terrain under it departs from flat by more than the tolerance, and each edge is decided once, so neighbours always agree and there are no T-junction cracks (those had shown the ground as thin green lines across the river). Water is 120 meshes and 99 K triangles. Water normals point straight up, so the draped facets no longer mirror the sky as stripes and dark streaks along the bank.
- **Street furniture:** one InstancedMesh per material and per 512 m cell, so the camera and shadow passes cull the cells out of view. Instance order and colliders unchanged.
- **Rendered triangles** at the arena perf poses (`tools/alt-arena-perf-poses.json`), before and after: belltower-n 4.40 to 2.92 M, belltower-s 4.30 to 2.85 M, belltower-e 4.51 to 2.44 M, belltower-w 4.66 to 3.07 M, union 3.51 to 2.18 M, founders 4.34 to 2.46 M.
- **Street lamps** are lit only at dusk (`?tod=sunset`; `?lamps=1` or `?lamps=0` forces them). By day the globes are frosted glass, not an unlit white glow. That was most of the noon "fireflies"; the sunlit leaf specks that remain belong to context.
- **Shadow fill** (`campus/ground.js`): the sky's indirect diffuse on hifi terrain ×1.6, so cast shadows on lawns and streets read as shade rather than near-black. In the A/B shots, shadowed ground got 9 to 13% brighter and sunlit ground 1 to 4%. `?gfill=1` turns it off; `?gfill=<k>` sets the factor.
- **Mackey SW plaza pad off Wooden Dr** (`hotspots/mackey.js`, `swPlazaPad` only, athletics on hold): the road-side edge is held about 9 m east of the street centreline, so the pad's 5 m blend no longer lifts the street's east lane into a mound (z −618: 4.1 m down to 3.4 m at x −225; z −626: 3.9 m down to 3.4 m at x −231). The cycleway beside it now reads as a concrete walk instead of a beige smear. This is a terrain change, so the collision bake needs a rebake.
- **Steep pad faces, triaged:** 8 of the 12 steep clusters are hidden (inside the Mackey bowl, under the Brees/Kozuch fieldhouse, the Ross-Ade field and stands, under a building at (−618, −618)). The vet hospital (148, 974), (522, 1158) and Slayter read as grass embankments. No change.
- **Vex pose:** `cmp-towerdr-down` (from Tower Dr, looking down the hill toward Ross-Ade) added to `tools/alt-world-poses.json`.

## Round 3 (4 to 5 December 2026)

- **Roads were inside-out** (`hifi/roads.js`). The asphalt ribbons and the straight curbs (gutter, face, top, back) were wound facing down, so front-face culling dropped them on every road. What showed was the ground's far road paint, and the only dark asphalt was the junction fans and parking lots. With the winding fixed, every road has real asphalt, gutters and curb faces, and the junction fans, curb returns and roundabout islands join up with it. Asphalt is ×1.3 (linear) so it matches the far paint at the 520 m hand-off. Triangles and draw calls are about the same.
- **Turn arrows:** 73 per-lane arrows from OSM `turn:lanes` on one-way approaches to a junction, two sets per approach (5 m and 35 m back from the junction), slid back off crosswalks and bent along curves.
- Before and after (left and right): `roads-rb-harrison`, `roads-tl-oval-arrows`, `roads-tl-nw-curbs`, `roads-rb-1136` in `docs/alt/shots/world/`.
- Seen but not changed: looking toward a low sun, asphalt shows a strong specular sheen and reads near-white (fixed in round 3b below).

### Round 3b (5 December 2026): road critique fixes

- **Dark band across Northwestern Ave** (`roads-tl-nw-band`): not a ribbon gap. `hotspotCovers` tested a hotspot solid's padded axis-aligned box, and Wang Hall's footprint is rotated 45°, so its box took in about 100 m of Northwestern Ave. Roads skip covered samples, so the ground's far paint showed through there, ending in a hard edge where the ribbon resumed. `hotspotCovers(hot, pad, { tight: true })` now tests within `pad` of the solid's polygon instead of its whole box. Roads use it for carriageways, junction fans and crosswalks over streets. Service drives, walks, furniture, trees and grass keep the box (module sites draw their own drives). About 580 road samples (2 m each) come back. Most are Northwestern Ave beside Wang; the rest are short stretches of Ross Ade Dr, N Steven Beering Dr and Cary Dr next to rotated hotspot boxes. `out.uncov` lists them.
- **Pale slivers at the roundabouts** (`roads-rb-harrison`): straight curb sides and junction curb returns whose back (0.4 m outside) lies on another road's carriageway are skipped (diverging one-way pairs, splitter islands).
- **Tone and sheen:** the asphalt is now a neutral to slightly warm mid-grey, `color (0.93, 0.905, 0.86)` (it was ×1.3 and read blue-grey). Roughness is ×1.75 over the map (about 0.9), so there is no low-sun sheen. Paint roughness is 0.8. The far road paint in `ground.js` was brought down to match (×0.715 warm, the near colour over 1.3) instead of pushing the near asphalt up, so there is still no seam at the 520 m hand-off. `render.js` is untouched.
- Dropped for now (owner priority, 5 December 2026): haze toward the sun (A/B showed `volSunScale` 0.45 clearly better than 0.85), manholes, curb inlets and bollards. The code is saved as a patch for later, not merged.
- Before and after: `roads-tl-nw-band`, `roads-rb-harrison-slivers`, `roads-tone-tl-oval`, `roads-sheen-airport` in `docs/alt/shots/world/`.

### Round 4 (5 December 2026): heights and materials for generic massing

Owner priority: coverage over polish. The aim is to raise the floor for every building no team has reached yet.

- **Heights from 3DEP LiDAR.** New `tools/alt-world/bldg-lidar.py` reuses the dorms-sw EPT reader. For each footprint it takes the non-ground returns inside the polygon (shrunk 0.75 m) minus the median ground return in a 4 to 20 m ring outside, and reports p50/p90/p98 and `cover` (the share of 1 m cells with a return over 2 m). It checks itself against 11 buildings that already have `heightLidar`: p90 matches to 0.3 m (Wang 23.8 vs 23.9, Lyles-Porter 17.0 vs 17.2, FUSE 20.0 vs 20.2, Dauch 14.9 vs 14.8).
  - Coverage: every collider in the campus box (x -1350..340, z -900..760) whose height was a type default, OSM levels or OSM height, 68 buildings.
  - Skipped: the 32 that a hotspot replaces at runtime (`__hifi.hot.replaced`), because those belong to the building teams.
  - Rules: p90; for houses and small buildings where trees over the roof push p90 (p98 more than 2.5 m over p90, or p90 over 10.5 m), p50 + 1.5 m, with houses kept to 4 to 9.5 m. Footprints with `cover` under 0.5 are newer than the 2017 flight and keep their levels height (Continuum). Aspire at Discovery Park (no returns at all) is set by hand to 4 storeys, 13.5 m.
  - 34 changes of 0.5 m or more went into `footprint-fixes.json` `height` (with `was` and `why`). `alt-bake-zone.py` now applies height fixes to OSM-only buildings too (loop 2). The zone re-bake keeps collider count and order (5,412, all ids in the same slots); only `topY` and `hsrc` change on those 34.
- **Materials and roofs** (`env/ctx-massing.js`, which world now owns). These are render-only. A collision bake check with the zone held fixed gives a result identical to the tree without the change, so no collider top moves.
  - All new picks use their own random stream, so the existing picks, and the roof pitch, eave and collider top that `buildMassing` derives from them, stay as they were.
  - `building:material` and `building:colour` are used first (brick, stone, concrete, glass, wood or vinyl, metal), then `roof:material` on pitched roofs (metal, copper, tile, slate).
  - Colour tags go through a parser that accepts `dark_grey` style names. Unknown names used to fall back to white in three's `Color`.
  - By use: buildings tagged university, college or school (or operated by Purdue) are Purdue brick, 12 % limestone. They use collegiate, punched or ribbon windows, never precast or a curtain wall unless tagged.
  - Apartments get mixed cladding: 60 % of the brick ones have siding or fibre-cement panels above a brick ground floor, split on the floor line. Those skip the limestone cornice.
  - Houses are 80 % siding (was 68 %) and 75 % gabled (was 56 %).
- Before and after (aerials): `gen-ne-houses`, `gen-village`, `gen-frat-west` in `docs/alt/shots/world/`.

### Round 5 (5 December 2026): basic night mode

Night is opt-in: `?tod=night` starts at night, and the N key in walk mode (or `window.__tod(name)`) flips between night and the start preset. The default stays afternoon.

- **Uniforms only, no recompiles.** The moon is the existing sun light, dim and cool (power 0.22, colour 0.55, 0.66, 1). Fog, haze, zenith, volumetric settings, bloom and the exposure clamp come from the `night` preset in `env/sky.js`. The night HDRI is preloaded 1.5 s after start and filtered through one shared PMREM generator, so `scene.environment` swaps to a texture with the same program key. Probes are re-captured over the next frames (`recaptureProbes` in `hifi/probes.js`). `renderer.info.programs` is the same before and after each toggle (142 → 142 in the measured run).
- **Street lamps.** The lamp heads in `roadfurn.js` and `street.js` share one material from `hifi/night.js`. Its emissive is switched on at sunset and night. Light on the ground is a draped additive disc under each lamp (16 segments, falloff rings, no depth write), merged per tile. By day their draw range is 0. There are no real lights per lamp, and `lights.js` is untouched.
- **Windows.** `hotspots/lib/glass.js` gets `setGlassNight`, which drives the existing `uPgDay`/`uPgLit` uniforms on every registered glass material (lit share clamped to 30 to 55 %). The generic massing (`env/ctx-material.js`) gets `uNight`: each window cell is lit or dark from a hash, with a lit share that varies per building around 42 %. Sub-pixel windows far away fade to the mean. Day output is unchanged.
- **Measured** (headless Chrome, q=medium, vsync-capped at 60): the toggle takes 1.1 to 1.2 ms in script (1.4 to 2.2 ms wall), and the probe re-capture finishes about 1.2 s later. Programs: 142 → 142 → 142 from a day start, and 139 → 139 → 139 from `?tod=night` (a cache-key diff showed no new programs). FPS day/night: mall 59.9/59.9, street 59.9/59.9, Union 59.9/60.0.
- **Follow-up (same round):**
  - Canopies no longer glow at night. One shared uniform, `uTreeDay` in `env/trees.js`, scales the constant leaf emissive lift: 1 by day (unchanged) and 0.08 at night. `trees.js` is context's file; the change is that one multiply plus the `setTreeNight` export.
  - Lamp pools blend multiplicatively, `out = dst * (1 + pool)`, so they brighten what is already there in proportion to its albedo. Paving lights up, and grass stays textured grass rather than a flat cream disc. The gain is 11 at night and 0.8 at sunset.
  - The falloff is `(1 - r²)²` over six rings, so no ring edge shows.
  - Day frames match the previous build to within wind sway and JPEG noise.
- **Not done:** a shorter shadow distance (it lives in `game/render.js`), and a settings-panel switch (`game/hud.js` isn't world's; `window.__tod` is there for it). The leaf emissive lift in `env/trees.js` is constant, so trees stay somewhat bright at night. That is for the trees owner. Hotspot modules with their own glass, rather than `glass.js` (the Union front, for one), don't light up yet.
- Nothing was borrowed from the Stanford simulator (stanfordsimulator.com/world): no code and no specific technique.
- Shots: `night-mall`, `night-street`, `night-union` and `night-pair-*` in `docs/alt/shots/world/`.

### Round 6b (5 December 2026): Chauncey night fill, kit night windows, LED lamps

Owner feedback: "the lighting in Chauncey feels dim" and the lamps read as "a bunch of yellow blobs spread out".

- **Why Chauncey was black.** The Chauncey apartment blocks (`ctx-b-*` through `ctx-apt-kit` and `g5-farwest-kit`) glaze with a plain vertex-coloured standard material, so they had no night windows at all, and their far LOD is a baked texture.
  - `glass.js` `nightPaneGlass(m, id)`: one shared night uniform and an emissive term. At night 18 to 42 % of panes (per building) glow warm, picked by a hash of each pane's random tint. Panes with the blind down glow as lit blinds.
  - `glass.js` `nightFarFacade(m, id)`: lit windows on the far facade texture (the window rect is stashed in `map.userData.farWin`), box-filtered so sub-pixel windows fade to the mean.
  - Hook lines in `g5-farwest-kit.js` (approved; owner team held): the import of `nightFarFacade, nightPaneGlass` from `./glass.js`; `const glass = nightPaneGlass(std({...}), id)`; `farTex` returns the texture with `userData.farWin`; and `finish` calls `nightFarFacade(m.material, id)` on each far mesh.
- **Shop windows.** Generic retail massing (`ctx-material.js` style 9) has its ground-floor windows always lit at night.
- **Fill.** Moon power 0.22 → 0.34, sky light ×1.1 → ×1.8, ground bounce 0.012 → 0.025, 0.031, 0.042 (bluish). Moon colour 0.5, 0.64, 1. Exposure 1.0 → 1.15, clamp 1.7 → 1.85.
- **Lamps.**
  - Colour: LED, about 3800 K and low saturation, `(1, 0.86, 0.7)`, was `(1, 0.8, 0.55)`. The cool moon gives the pools a hue contrast as well as a brightness one.
  - Each lamp's pool and halo vary ±10 % from a position hash.
  - Each lamp head gets a soft additive halo sprite (one `Points` per tile/block, the same draw-range toggle as the pools). Halos are kept under the bloom threshold, so only the emissive heads bloom.
  - Pools are bigger so neighbours overlap along a street: acorn radius 7 → 9 m, cobra 11 → 15 m. The gain is 11 → 8.5. Off the paving (more than 2.8 m from a carriageway edge and off walks) a pool vertex is ×0.25, because a full pool on a lawn read neon green.
  - Density: in Chauncey (x 330..830, z 250..720), cobras every 30 m on arterials and 34 m elsewhere, staggered on both sides, plus pedestrian acorns along the sidewalks of every street (15 m). Elsewhere in town, cobras every 38 m on arterials (was 46) and 60 m on residential streets (was 80).
- **Lamp counts:** acorn 1,692 → 1,765, cobra 2,767 → 3,405. Lamps have no colliders.
- **Toggle:** still uniforms and draw ranges only, 1.0 to 1.6 ms in script. At the Chauncey pose, programs went 144 → 145 on the first toggle, then 145 → 145 → 146 over day → night. The only new program on the last step was a shadow depth variant (`:depth,highp,...`), compiled when a streamed caster came into view, so the toggle itself caused none.
- **FPS** (headless, vsync 60), day/night: spawn 60.0/60.1, Chauncey street 60.2/60.0, State St 59.9/59.9, Chauncey aerial 60.0/59.9, mall 60.2/60.1.
- **By day,** Chauncey facades read normally. No module there is dark by day.
- Nothing was borrowed from the Stanford simulator.
- Shots: `night-ch-chauncey`, `night-ch-state`, `night-ch-air` in `docs/alt/shots/world/`. Before is on the left, after is on the right.
- **Next (follow-up):** lamps that light the world, not only the ground. A small grid texture of lamp positions read in the ground, facade and kit materials (smooth falloff × N·L × night), compiled at load.

### Round 6b2 (5 December 2026): neutral, dimmer night fill

Owner: "it weirdly feels too bright in Chauncey now. The blue tint doesn't look as good." The halos, lit shop floors, lamp colour, lit windows and lamp density stay as in 6b.

- **Fill, about halfway back:** moon 0.34 → 0.27, sky light ×1.8 → ×1.4, exposure 1.15 → 1.07, clamp 1.85 → 1.7.
- **Near-neutral, very slightly cool grey instead of blue:**
  - moon colour (0.5, 0.64, 1) → (0.75, 0.8, 0.9)
  - ground bounce → (0.029, 0.03, 0.033)
  - haze → (0.026, 0.029, 0.035)
  - The night sky image is itself blue, so the sky shader has a new `uSat` uniform. It is 1 for the visible sky. The night preset's `envSat: 0.3` desaturates the image only for the image-based-lighting capture, so the sky still looks like a night sky but the light it casts is grey. The uniform is compiled into the sky program at install, so the toggle is unchanged.
- **Toggle:** 0.9 to 1.2 ms. Programs went 144 → 145 on the first toggle and 145 → 145 → 146 over day → night. The only new program each time was a shadow depth variant (`:depth,...`) for a streamed caster, as in 6b.
- **Night draw calls (perf probe: +230 draws and +0.75M triangles at spawn):**
  - Pools and halos used to be built per 128 m road tile: two draws per built tile, about 110 tiles in range. `roads.js` now builds them once per 256 m block (`buildNight`) when the block's first tile streams in, and drops them with the block. That is two draws per block.
  - A pool disc is now 10 sides × 4 rings (70 triangles), down from 16 × 6 (176). Its outer ring is black, so the polygon never shows.
  - Day → night at the mall pose went from 988 → 1141 calls and 2.45 → 2.96M triangles to 983 → 991 calls and 2.45 → 2.58M triangles. At Chauncey it went from 657 → 737 to 651 → 651.
- **FPS** (headless, vsync 60), day/night: mall 60.0/60.0, Chauncey 59.9/59.9, State 60.0/60.0, Chauncey aerial 59.9/60.0, State St west 59.9/60.0.
- **Pools** still read as light against the darker surroundings. Edges are unchanged.
- Shots: `night-neutral-chauncey`, `night-neutral-state`, `night-neutral-air`. Left is c9354449 (blue fill), right is neutral.

### Round 6c (5 December 2026): street lamps light surfaces

The 6b follow-up. The lamps now light the ground, paving, facades and near kit walls. The flat pool discs are gone. Halos, lit shop floors, lamp colour and density stay as in 6b2.

- **Data.** All 5,312 lamp heads (road furniture from `roads.js` plus `street.js` lamps, registered at load) go into a float texture (x, y, z, h). A 16 m grid (389 × 374 cells) lists up to 12 lamps per cell. No cell overflowed. Both textures are uniforms, built once on the frame after registration.
- **Term.** The lamp term is added to `directDiffuse` through `onBeforeCompile` (`night.js` `lampLit`). It is compiled at load and gated by `uLampOn`, so the toggle only sets uniforms. For each lamp in the fragment's cell the term is h² / (r² + 0.15 h²) × N·L × profile × (1 − r²/R²)², with R = 2.6 h. The profile is cos^0.3 from straight down, faded to zero just above the horizontal. On the ground this is roughly cos^3.3, so pools fall off softly and stay separate. Walls get light up to about head height of the lamp and very little above it.
- **Abandoned.** A batwing profile (1/cos) gave nearly even light along a whole street, which read as daylight, not pools.
- **Gain.** light 1.8 at night, 0.55 at dusk. Canopies and trunks get ×0.25 so trees don't glow. Lamp heads stay at emissive 5 and halos at 0.55.
- **Retired.** Pool discs in `roads.js` (per block), `street.js` (`street_lamp_pools`) and `roadfurn.js` (`poolSpot`). Halos stay, drawn only while the lamps are on.
- **Patched materials:** 3,436 at spawn. The terrain ground, road asphalt, concrete, paint, decks and furniture, street.js furniture, generic massing facades (`ctx-material.js`), the near walls of the g5 kit, and everything under the hifi root (`lampLitTree`). Programs stay at 148 across day → night → day. The toggle is 1.3 ms.
- **`?lamplight=0`** turns the term off (A/B and perf).
- **FPS and draws** (headless, vsync 60). Before is 4e823484 (pool discs); after is this round. Calls at spawn swing 904 to 1,183 between runs as tiles and LODs stream, so read these as noisy.

| pose | before fps / calls | after fps / calls |
|---|---|---|
| spawn, day | 54.1 / 917 | 58.0 / 1,183 |
| spawn, night | 59.0 / 1,124 | 59.9 / 904 |
| Chauncey State St, night | 59.9 / 427 | 59.9 / 384 |
| mall, night | 47.3 / 1,143 | 54.9 / 1,132 |
| residential street, night | 59.9 / 351 | 59.9 / 342 |

  Night no longer adds draws for pool discs: spawn night was +207 calls over day before, and is 0 now (904 day, 904 night in one run).
- **Shots:** `night-light-spawn`, `night-light-chstate`, `night-light-mall`, `night-light-res`. Left is before (pool discs), right is after.
- **Hook lines in context-owned files** (one line each plus an import):
  - `ground.js`: `import { lampLit } from './hifi/night.js'` and `lampLit(mat)` on the ground material.
  - `env/ctx-material.js`: `import { lampLit } from '../hifi/night.js'` and `lampLit(m)` on the facade material.
  - `hotspots/lib/g5-farwest-kit.js`: the import, and `lampLit(m.material)` in the near loop of `finish`.
- **Open.** The pools are deliberately subtle. On Chauncey State St the pool under a cobra is faint, because the cream walls and canopies are already lit by fill and emissive. If the owner wants stronger pools, raise `TUNE.light` (2.5 is about the limit before it reads as daylight). Kit hotspots built with `ctx-apt-kit` are covered by `lampLitTree`. Lamps cast no shadows.

### Round 6c2 (5 December 2026): pools, not a wash

Coordinator review of 6c: the street read as a uniform grey wash, evenly floodlit, with no pool under each lamp and no dark gaps. So:

- **Falloff.** The h-relative inverse square × cos^0.3 profile is replaced by a gaussian in the horizontal distance from the pole, exp(−ρ²/2σ²) with σ = 2.3 + 0.13 h. That is 2.85 m for a 4.2 m post top and 3.5 m for a 9 m cobra. The bright core is about 6–7 m across, down to a tenth at about 7 m, and gone by about 10 m (R = 3σ, smooth end). N·L and the cutoff above the head stay, so walls and poles still catch light from the side. The grid uses the same R, so fewer lamps land in each cell.
- **Gain and colour.** light 3.6 at night, 0.9 at dusk. The lamp colour is slightly warmer (1, 0.83, 0.64, about 3500 K). Halos, heads and the tree factor (0.25) are unchanged.
- **Darker gaps.** Ground and road paving (the context ground material `campus_ground*` by name, plus the `roads.js` asphalt, concrete, paint and decks via `lampLit(m, { flat: true })`) scale their night ambient (sky, moon and reflections) by `TUNE.amb` = 0.62 while the lamps are on. Facades, furniture and trees keep the full fill. This is one uniform; nothing recompiles. The program key is now `|lamp3`.
- **Shots** (left 6c, right 6c2): `night-light2-spawn`, `night-light2-chstate`, `night-light2-mall`, `night-light2-res`, and the long streets `night-light2-street` (N Russell St) and `night-light2-street2` (W Stadium Ave). The cobra on Chauncey State St now throws a clear pool with dark road either side of it. Down Russell St, each acorn lights its own patch of curb, grass and road.
- **FPS / calls** (same headless runs): spawn night 60.0 / 907, Chauncey 60.3 / 420, mall 46.7 / 987, residential 59.9 / 367, Stadium Ave 56.9 / 770, Russell St 57.5 / 1,066. That is within the run-to-run noise of 6c (57.4 / 907, 59.9 / 387, 39.7 / 1,135, 60.0 / 367, 59.9 / 794, 60.6 / 1,066).

### Round 7 (5 December 2026): B buildings, pond fix

Three new hero modules built with `lib/ctx-apt-kit.js`. Kit extras (piers, porticoes, awnings) go through a new helper, `hotspots/lib/world-extras.js` (`withExtras`), which adds near and far geometry and extra solids to a kit building. Each module replaces its OSM collider. Each also has a `view` (fast-travel spot, label, category), so the minimap and the T menu name it properly and not "World Book Store". Lambertus and Psych Sci get label-only views ("Lambertus Hall", "Psychological Sciences Building").

| module | replaces | centre (x, z) | tris near / far | draws near / far | solids |
|---|---|---|---|---|---|
| `world-marriott` (Marriott Hall) | way/159752224 | (−250, 298) | 6,844 / 48 | 17 / 4 | 3 (pavilion, brick wing, west wing) |
| `world-univ-church` (University Church) | way/300547969 | (350, 125) | 4,869 / 56 | 14 / 4 | 14 (5 masses, portico floor, 4 steps, 4 columns) |
| `world-book-store` (University Book Store) | way/117396621 | (338, 337) | 3,369 / 25 | 17 / 3 | 1 |

- **Marriott Hall.** A glass pavilion between brick piers with limestone bases, bands and capitals, under a red standing-seam hip roof with 2.2 m eaves and cream brackets. A two-storey brick wing to the north carries the sign, and there is a one-storey west wing. The ridge is 15.4 m, above the 13.2 m LiDAR figure: at 13.2 the roof was edge-on from the street and did not read as the hip in CSO's photo. My site trees are gone. The mature street trees in front of the east face come from the base tree data (the photo, from 2013, shows saplings).
- **University Church.** A brick nave with a slate gable roof, round-arched side windows and a pedimented stone portico (four columns, an oculus in the pediment, three doors with transoms). A brick tower with louvre grids, a stone belfry with urns, a copper drum, a spire and a cross. A stone arcade wing with a hip roof, and a brick east wing. Two of my site trees that blocked the view from State St were removed.
- **University Book Store.** A red brick shop floor with storefronts on Grant St and State St under tan standing-seam awnings. Above that, a tan stucco band with stucco pilasters and a stepped cornice. The State St sign frame now has a darker bronze field behind bigger white letters, because the round-1 letters were unreadable (the photo has the same tan field, so this is a legibility trade).
- **Lambertus west** (fixed pose): the old `lmbs-west` poses stood inside Potter (x 115–167). The new pose stands on the walk between Potter and Lambertus at (171, 6). Psych Sci is unchanged.
- **Shots** (photo left, render right): `lmbs-west`, `psyc-north`, `marriott`, `univ-church`, `book-store`.
- **Ponds** (`hifi/street.js`, the water code only). A small pond was drawn level at its footprint's median terrain height. Where the terrain under it is not level (the 3DEP DEM is hydro-flattened only for big water), it floated, up to 2.7 m at way/283273622 (1263, 53). Now any pond whose terrain spans more than 0.35 m (corners plus about 60 interior samples) is draped like the big water, with edges of at most 6 m so the interior follows the terrain too. Level ponds stay level. Checked in the page: every water vertex within 60 m of (1263, 53) sits 0.12 m above the terrain. The worst vertex anywhere on the map is +0.21 m, a level pond under the 0.35 m tolerance.
- **Night hitch check** (coordinator probe poses, run twice): there are no shader compiles at night campus-air (programs unchanged during the window, 0 new on a day→night toggle). One run had a single 890 ms frame on first arrival and the other had none, so it is a one-off upload or GC under machine load (load average about 9).
- **Not done (context-owned):** the stair-step stripes on the north hillsides come from the contour mow bands in `ground.js` (the TR block, `band`). Fading them on steeper slopes would be a change to the `sw * bnear` factor there, which is context's file.
- **Honest gaps.** Dudley's silver cantilever box in the Lambertus photo belongs to `dn-cover-gateway`, not to me. The church's east wing and arcade proportions come from the aerial and one photo. Book Store window posters and door hardware are not modelled. No interiors.

### Round 8 (5 December 2026): night windows for hotspot-own glass

Older named modules (walc, potr, me and others) make their own glass materials, which `nightPaneGlass` never saw, so they sat dark at night while the kit buildings glowed. `nightGlassTree` (`hotspots/lib/glass.js`) now runs inside `lampLitTree`, so it covers both load-time modules and late ones.

- **Which materials count as glass.** A standard material named like glass, glazing, window, win or pane (roughness at most 0.5), or an unnamed polished one (roughness at most 0.15, metalness 0.1 to 0.9, not near white). Emissive materials, materials another night patch already owns, see-through glazing (opacity below 0.3), and lamps, water, signs and vehicles (by material or object name) are skipped. 98 materials are patched at load.
- **Pattern.** A deterministic lit-window pattern in the fragment shader: rooms 3.4 m wide by 3.8 m storeys, hashed in world space per wall, 25 to 45% of them lit per material, warm or neutral white at a hashed level. Within about 22 m a window texture's dark frames dim the light. Beyond 45 m that mask fades to flat, and the level dims to 60% by 180 m, so distant facades do not glare.
- **Cost.** +12 programs at load (171 against 159 at the mall), and 0 new programs on a day to night toggle (the night switch is a uniform). `?nightglass=0` turns it off for A/B; `window.__hifi.night.glass` reports the patched count and names.
- **The "X" windows** seen in far shots are not in the shader: a telephoto shot shows clean rectangles. They come from AA and bloom on bright quads a few pixels across.
- **Shots** (before `?nightglass=0`, after): `night-glass-mall`, `night-glass-union`, `night-glass-engmall`.
- **Gaps.** Glass with opacity below 0.3 is left alone, horizontal glass (skylights) stays dark, and the room cells cut some windows half lit.

### Round 9 (5 December 2026): interior infrastructure

The contract is documented at the top of `hifi/hotspots.js` ("Lazy interiors"). Colliders are eager and meshes are lazy.

- **Hook.** A module returns `interior: { anchor, radius, show, see, entrances, build }`. Solids, boxes, interiorBoxes, navOpen and light descriptors stay in the eager result, so physics, nav and the bake see the same colliders. `build()` runs once, when the camera first comes within `radius` (120 m), on the late path: lamp and night glass, then env probes, then a parallel compile while hidden. `?interiors=eager|0`, `hot.interiors`, `hot.buildInterior(name)`.
- **Visibility.** The loader shows the group inside the module's interiorBoxes or within `show` m (40) of them. Beyond that it is also shown while an entrance (a 4 m sphere) is within `see` m (90) and in the view frustum. Optional `floors` hide the other floors while the camera is inside. WALC is converted (geometry unmoved, `show: 60`). Armory, Bechtel and Mackey are left for their owners, because Armory's exterior ribbon glass belongs to its interior kit.
- **WALC saving** at 100 m from the interior (same session and pose): 1163 draws and 3.17 M tris with the interior shown (the pre-hook behaviour, shown within 140 m), 1093 draws and 2.94 M tris hidden. That is 70 draws and 229k tris saved.
- **interior-kit.** `lazyInterior(plan, o, lazy)` runs the plan twice, on a dry kit (colliders and data) at load and on a mesh-only kit in build(). `lazy.entrances` are given in the kit's local frame. There is a merged furniture library (chair, table, tableGrid, chairRows, seatRows, counter, railing, fixtureStrip, pendants, lamp, bookshelves) and additive vertex-colour `lightPool`s (one draw per kit).
- **Walk mode.** Hotspot solids keep their world y-range (`hifi/index.js` ySolid). `walk.js` pushOut and `alt/fly.js` walkBlocked skip a solid topped within 0.45 m of the feet or based 1.9 m or more above them, and makeWalkFloor uses solid tops within a step. Rotated interiors (lintels, slabs, steps) can be entered with `?walk=1`.
- **Masks with many interiors.** There are 22 interiorBoxes over 6 modules with `?stubs=1`. `level.interiorBoxes` holds the 4 nearest, with the box containing the camera first, picked without sorting or allocating, from the camera as last rendered (so shot overrides count). The camera was placed inside each module's first box, and that box came first every time. Rain, ground and render masks read those 4.
- **Perf tool.** `tools/hifi/interior-perf.mjs module[@inside pose]` (env `EXTRA` for more page params). WALC: 35 meshes, 114k tris. A moving approach from 300 m gives 0 new programs and 2 frames over 50 ms under machine load.
- **Stub.** `?stubs=1` adds `stub-interior` near (-60, 300): a rotated room with a furniture smoke and an entrance.
- **Interior env probe** (`game/render.js`, `Q.recaptureInteriorProbe(box)`, driven from `hifi/index.js` pickInterior). It is re-captured when the camera enters an interior box of a different module from the last capture, or of the same module 20 m or more away, at most once every 1.5 s. The capture runs one cube face per frame, then the PMREM in its own frame, written into the same target, so materials keep the same texture: no material update, no program and no scene traversal. The cube is now 256 px (it was 128), the sky PMREM's size, so it shares the sky env's program keys. interior-kit's default palette materials are flagged `userData.interior` (opt out with `probe: false`; glass, lights and `materials` overrides are not flagged). Lazy interiors get the env before their compile. Measured inside each of the six interiors under load: the worst single frame was 5 to 27 ms, 143 to 710 ms in total over about 8 frames, and the program count did not change (183 to 188, as before). Shot: `interior-probe-stub` (before left: sky-lit bluish ambient; after: warm ambient from the room's own fixtures). Armory, Bechtel and Mackey use `materials` overrides, so only their view-model reflections change.
- **Probe, round 9b (finished).** The probe's identity now lives in render.js (`Q.interiorProbe.key / at`), seeded by the load-time capture, so walking into the room captured at load costs nothing. pickInterior skips a module whose lazy interior is still `pending` or `building` (retries in 0.5 s), and `onInterior` clears the key when the interior built after its capture, so the env is never of an empty shell. Exactly one re-capture per change of nearest interior, never per frame. Re-measured (`.scratch/int/probe-test.mjs`, walking stub → each interior): worst single frame 6 to 9 ms; totals armory 197 ms, bechtel 178, mackey 148, stewart 297, walc 202, stub 135 (spread over ~8 frames); programs unchanged by the probe; errors []. `?probe=once` keeps only the load capture (A/B). Shots: `interior-probe-walc` (left: WALC lit by the stub's probe, as before; right: WALC's own probe; the glass and floor reflections change, nothing else); `interior-probe-stub` unchanged (sky env vs the stub's own probe).

### Round 9c (5 December 2026): loader visibility for Armory, Bechtel and Mackey

The three interiors now use `interior: { group, show, see, entrances }`. Their teams have stopped, so world took the files over.

- **The shell layer.** Exterior-visible parts moved out of the interior group so hiding it changes nothing from outside. interior-kit gained `K.layer('shell')` / `K.inShell(fn)`: geometry drawn there merges into `K.shell`, which stays with the exterior. Moved to the shell:
  - Armory: the floors and threshold steps, the perimeter walls with their ribbon-window glass, the gable faces, the lobby wall seen through the south door, the ceilings and lit pendants, the FL2 slab, and the trusses, purlins, lamps and roof underside seen through the north arch window.
  - Bechtel: everything seen through the storefronts, the showcase curtain wall and the clerestory: slabs, accent walls, partitions, the stair, LED strips, the crane, trusses, ducts, acoustic clouds and light bars. The loose equipment and furniture (makerspace and onward) stays in the group.
  - Mackey: the concourse bays behind the open entrances (floor, soffit, walls, column) and all of the SW vestibule and East atrium block (2C). The bowl, court, dome, Holloway and the closed bays stay in the group.
- **Group size, before → after.** Armory: 16 → 13 meshes, 9.7k → 4.1k tris. Bechtel: 24 → 14 meshes, 8.9k → 3.6k tris. Mackey: 36 → 36 meshes, 24.7k → 24.3k tris.
- **show and see.** Armory and Bechtel use `show: 60, see: 80`. Mackey uses `show: 25, see: 35`: the doorway bays are shell, so the bowl only shows through a vomitory up close.
- **Saving.** Measured at a true 100 m from the union of the interiorBoxes (`.scratch/int/vis100.mjs`). The loader's state was compared with the group forced visible in the same pose:

  | Module | Hidden at 100 m | Draws saved | Tris saved |
  |---|---|---|---|
  | Armory | yes | 13 | 4.1k |
  | Bechtel | yes | 15 | 3.6k |
  | Mackey | yes (also at 60 and 40 m) | 38 | 24.3k |

  These are the honest numbers. The renderer alternates by about 107 draws and 257k tris between frames, whatever the camera does. That is where the earlier, larger shipped-vs-noInterior differences came from. Approach worst frames did not change measurably under machine load.
- **No visual change.** 11 exterior poses, day and night, before (15f0790c) vs after: RMSE 0.007 to 0.04, and at most 0.5% of pixels differ at 8% fuzz. All of those differences are foliage sway and sky edges.
- **Shots** (left before, right after): `loader-vis-armory-{day,night}`, `loader-vis-bechtel-{day,night}`, `loader-vis-mackey-{day,night}` (top: an entrance bay at 10 m; bottom: 110 m).

### Round 9d (5 December 2026): Krach lobby interior

The Krach Leadership Center ground floor is now enterable through the two south storefront doors and the west corner door. The refs are in `reference/hifi-v2/interiors/krach/` (the Sasaki lobby and front-stair photos, the 1st-floor plan and `lobby-notes.md`). Krach was alt/fields-corec's module (902e92fb, bb057a23), originally Rithvik's g5-farwest. That team is inactive, so world edited it.

- **Eager shell** (in krach-near, seen through the storefront and the stair hall glass): cream terrazzo floor at 0.16, a white tile ceiling at 4.69 that drops to 4.25 over the storefront zone, the honey-oak north wall, plaster returns, and the atrium stair. The stair is a switchback of 14 + 14 light treads on steel-blue stringers, with a landing at 2.6, up to the FL1 mezzanine at 5.0, and frosted-glass balustrades on the flights and the mezzanine edges. The doors stand open (halls lib `openDoors`).
- **Lazy plan** (`lazyInterior`, built within 40 m and shown from 90 m): charcoal terrazzo stripes along the spine, round charcoal columns, and the SW lounge with yellow chairs, tan and grey box benches, patterned poufs and lounge seating. The Dean's Commons has oak round tables, a long table, and a banquette along the oak wall with two-tops. There are also drum pendants, LED ceiling slots, the door portals, a display case and a plaque, plus 7 light pools and 4 `K.light`s.
- **Colliders.** The ring's one footprint solid is split into 62: the walls (the storefront bays get door gaps), the lobby slab flush at 0.16, the entrance thresholds, the stair treads and landing, and the balustrades. Only the 18 tall ones go into the far proxy (`proxyFrom`, `noProxy`: new per-solid options in the hotspots.js header).
- **The site lift.** krach-near spans more than 160 m with its walks, so the loader gave it the module median (−0.044). The far LOD, which carries the colliders, got the building pad's −0.763, so the drawn building stood 0.72 m above its own floor. New contract: a sprawling module's child with `userData.liftWith = sibling` takes that sibling's lift, and so do the colliders inside its bbox. krach-near and props now follow krach-far.
- **Draping the site.** The ground around the pad is not level: it falls 0.4–0.8 m to the west and north and rises 0.3 m to the east, so one lift for the whole site always leaves something floating or buried. The old median left the SW plaza and its bollards 1.1 m in the air on a visible ledge, and the pad lift sank the east walk. New hook `afterLift({ terrain, baseY, baseAt })`, called once after the loader's lift and flatten. Krach uses it to move every site vertex (and tree instance) 2.2 m or more outside the ring onto the terrain: walks, plaza, beds, lamps, bollards, benches and trees. The building, canopy and lobby stay on the pad.
- **covers.** Splitting the footprint solid moved one roads.js acorn lamp at the corner, and the lamp sequence after it along that road. Roads and street furniture test `hotspotCovers`, which pads each solid's bbox by 0.8 m. A module can now pass `covers: [poly…]` to stand in for its solids there. Krach passes its old RING, so street furniture placement is exactly what it was (verified: 0 changed solids/clears near Krach in any other module, lamp gone). It passes `noGrass: [RING]` too.
- **Halls lib options** (alt-fields-corec-halls.js, shared with tss, frieda-parker and trec): `openDoors`, `furn: 'none'` (draws the same rng values so site jitter is unchanged), and on `stairHall`: `from`, `floor`, `backY0` and `endY0`. The other three modules were checked unchanged in lift, mesh and tri counts.
- **interior-kit.** Only the shell layer casts sun shadows now (bf86ce4c's rule, for every kit user). `box()` side-face UVs were transposed: u ran up the height scaled by the width, so tiled textures ran sideways and stretched (dorms-north's report). They are fixed for all kit users, which slightly changes textured kit boxes in Armory, Bechtel and Mackey.
- **Perf** (`tools/hifi/interior-perf.mjs krach`, `.scratch/int/vis100.mjs krach`): lazy interior 15 meshes / 4,280 tris, 4 point lights (K.light), plus about 6 eager shell meshes in krach-near. On a quiet machine (perf-a, before the f2799d8a merge): inside, 1,111 calls / 2.42M tris; at 100 m the shipped build matches no-interior (973 calls, hidden); approach worst frame 49.6 ms, 0 frames over 50 ms, 0 new programs. Rerun after the merge (perf-f) on a loaded machine (the no-interior baseline also fell from 75 to 59 fps): 100 m still 907 = 907 calls, inside 1,111 / 2.42M, approach worst 99 ms with 7 frames over 50 ms and 0 new programs. vis100: hidden at 100 m and shown at 60 and 40 m.
- **Walk test.** From the 3rd St forecourt through the centre door, along the spine, up both flights to the landing (1.84) and FL1 (4.24), and back along the mezzanine: all 12 waypoints reached, no errors.
- **Shots:** `int-krach-{lounge,spine,commons,commons-night,stair,stair-up,fl1,fl1b,walk-1..3,ext-entrance,ext-entrance-night,ext-corner,ext-corner-night,ext-air,ext-eastwalk,ref-lobby,ref-stair-night}`, the ref pairs `int-krach-pair-{lobby,stair}`, and the exterior before/after `int-krach-ab-{day,night}` (left before, right after: corner, aerial, entrance, east walk, south, SE). Expected changes: the drawn building is 0.72 m lower, on its own collider floor; the west and south plaza, its walks and its furniture lie on the ground (the old ledge is gone); the storefront shows the lobby; the doors stand open; the stair is visible through the glass. Street lamps are unchanged. **Known issue, not Krach's:** windsor-near draws a flat textured drive ribbon at y 0.2, with a yellow-painted mesh (bbox x −663..−472, z −12..61), over 3rd St north of Krach, where the terrain and the roads.js asphalt are at about −1.1. It has no collider. Krach's north-edge bollards (z −6.6), its two planters (z −8.2) and the storefront hedge sat 0.27 m under that ribbon before and now sit about 1.3 m under it, so they vanish in the entrance and corner views. A player on 3rd St wades waist-deep through the ribbon (int-krach-walk-1). The fix belongs to Windsor's site (alt-dorms-w-site.js / windsor.js): drape that ribbon on the terrain or drop it in favour of roads.js. The crosswalk zigzags in the aerial came in with the map-refine merge.
- No new assets: everything is procedural (canvas terrazzo, oak and pouf textures).

### Round 9e (6 December 2026): Windsor and TSS ribbons over 3rd St

The flat ribbon over 3rd St north of Krach turned out to be two flat path nets. Windsor's site lib (`alt-dorms-w-site.js`) laid its OSM walks at y 0.2 over x −663..−472. TSS (`tss.js`, the g5-farwest kit `paths()`) laid its walks, the 10 m asphalt "3rd Street Mall" and its double yellow at y −0.15 over x −671..−379. The probed terrain on the mall falls from −0.06 at x −465 to −1.18 at x −650, so both nets floated 0.5–1.4 m over the street and hid Krach's north bollards, planters and hedge. Both are now dropped outside their own sites. roads.js draws the OSM walks and the 3rd Street Bike Path on the terrain there, and Krach's draped site still draws the mall with its double yellow. roads.js has no centre line of its own there because OSM tags the mall `highway=pedestrian`.

- **Windsor.** The site lib has a new opt-in `keepSeg(a, b)`. Windsor keeps only the segments on its flat pad (x −612..−527, z 8..100, 0.24, probed). Pad trees stay in finish. Off-pad trees are added in `afterLift` at terrain height (`addTrees` with y; trees.update rebuilds instances, so moving instances would not stick). The four frontage lamps and the bike rack along 3rd St move by the terrain at their centres. windsor-near and props now `liftWith` windsor-far, so the shrunken near box does not flatten terrain, and near no longer sits 5 cm under far (0.185 → 0.237). wood, shealy and duhme don't pass the option and are byte-identical in the lift check.
- **TSS.** `afterLift` keeps only the asphalt, concrete and yellow ribbon triangles whose three corners all lie within TSS's site box (x −562..−496, z −105..−10) plus 2 m. The 3rd St ribbon is meshed as ~90 m triangles, so a triangle with one corner on the site edge still spanned the street. The yellow mesh goes entirely (hidden). The drop runs after the lift so the module still sprawls (>160 m) and its lift and terrain flatten are unchanged (near −0.186, far −0.224). The site paths are unchanged in the aerial A/B. tss was fields-corec's file. That team is inactive, so the coordinator approved world editing it.
- **Lift check** (windsor, wood, shealy, duhme, krach, tss): only windsor-near/props change (0.185 → 0.237); windsor tris 73,144 → 72,952; no errors.
- **Top-surface probe**: at Krach's planters, bollards, hedge line and on the mall between x −660 and −500, the top surface is now roads.js or the terrain at terrain + 0.05, where it was tss at −0.15. Windsor's lamps stand on the terrain.
- **Walks**: the Krach route (12/12) and a 3rd St walk from x −655 to −520 at terrain height; no errors.
- **Shots:** `wd-ribbon-ab-day`, `wd-ribbon-ab-night` (Krach north, the corner, the mall looking east), `wd-ribbon-ab-day2` (the mall looking west, the Windsor frontage, aerial), `wd-ribbon-ab-tss` (the TSS site: aerial, forecourt). Left is before, right is after.
- **Still floating, not fixed:** Windsor's service yard asphalt and dumpsters (x −631..−611, z 46–61) sit on the 0.24 pad, but the terrain falls to −1.15 at the yard's west edge (up to 1.2 m). The TSS forecourt at −0.14 sits over terrain at about −0.4..−0.6 near z −13. Grass blades poke through the roads.js walk at the west end of the mall (vegetation, not touched). Krach's `afterLift` tree instance moves are probably overwritten by trees.update, as above.

### Round 9f (6 December 2026): Krach lightening, yard and forecourt drape, interior fog

The coordinator's critique: next to the ref, the Krach lobby looked dark and grey. The ref has a near-white terrazzo with crisp charcoal bands and a warm, light maple wall. Ours had a mid-grey floor and dark wood. Two leftover floats from round 9e are folded in here, plus an opt-in fog override for interiors.

- **Krach floor.** The terrazzo canvas is now near-white (`#f2f0ea`) with 0.8–2.6 px speckles in charcoal, white and tan. The material is roughness 0.18, emissive 0x46443f, and `envMapIntensity` 1.8 with `userData.keepEnvIntensity` (render.js otherwise resets it). The charcoal bands are 0x2a2c2f.
- **Krach wood.** The boards are a light maple, `rgb(242,196,154)` ×0.93–1.03, with faint grain and seams. The material is emissive 0x1e140c with env 1.0. A brighter try (emissive 0x2a1c11, env 1.2) barely changed the read and was dropped.
- **Krach ceiling and plaster.** The plaster is 0xf0ede7 at env 1.4. The lobby ceiling is a clone of the kit `ceil` material with emissiveIntensity 0.62 (was 0.45). It is deliberately not flagged as interior: the interior env probe's −Y face sees the lawn (the floor is lazy and not captured), so any down-facing interior-flagged surface turns green. The first try did exactly that. The light pools are now 0.5, and the 4 `K.light`s are 13 at 14 m.
- **Windsor service yard** (windsor.js, dorms-w's file):
  - The yard was a flat asphalt plate on the 0.24 pad while the terrain falls to −1.15 at its west edge. It is now laid as a 1 m grid (`gridFill`, clipped to the yard ring), and `afterLift` drapes each vertex onto the terrain.
  - grade.js re-beds the service drive after `afterLift` (hifi/index.js order), which left the terrain up to 0.075 above the drape at the west edge. So off-pad vertices get up to +0.08, ramped in by how far the terrain falls below the pad.
  - The two dumpsters move to the low, level part (−625.6 / −629.4, 47.4); they stood on the slope at −622 / −626.2.
  - Probe: the yard surface is terrain +0.05 to +0.12 at six points, never under it.
- **TSS forecourt** (tss.js, fields-corec's file, approved):
  - The forecourt box (x −560.5..−494, z −26.5..−8) is gridded at 2 m and draped in `afterLift`. The drape blends from 0.4 m to 2.0 m off the building ring with a smoothstep, so the steps and doors still meet the pad.
  - The canopies (rel y > 2.5 within 2.6 m) are skipped. The 5 forecourt trees are re-added at terrain height with `addTrees`.
  - Probe: the paving is at terrain +0.05 and the beds at +0.07..0.09 at 10 points.
- **Interior fog override** (world infra; render.js, hifi/hotspots.js, interior-kit.js):
  - render.js' volumetric haze multiplies extinction inside `level.interiorBoxes[0]` by 1 + `volInteriorDust`, which is 7× outdoor air. That suits the Saltline shed's sun shafts, but it veils a 30 m hall by day.
  - A module can now set `interiorFog: n` on its result, or `fog: n` on a single interiorBox, or call `I.interior(area, y0, y1, { fog: n })`. The value is the air density in the box relative to outdoors: 0 is clear air, 1 is the outdoor air, and unset keeps the old 7×.
  - postProcess copies the value onto the loader's box object. render.js sets `uBoxDust = fog − 1` when present. It is the same single uniform write per frame as before and no shader change, so it costs nothing when unused or outside.
  - Krach opts in at 0.25. Elliott (academic-core) is to be the next user.
- **Lift check** (windsor, wood, shealy, duhme, krach, tss): every lift is unchanged (windsor 0.237; krach −0.763; tss near −0.186, far −0.224, props −0.186). The tri changes are the grids: windsor 72,952 → 73,495 and tss 65,290 → 65,635. krach-near gains one mesh (the ceiling material). wood, shealy and duhme are identical. No errors.
- **Perf** (`interior-perf krach`): inside 1,107 calls / 2.42M tris at 82 fps. At 100 m: 974 calls vs 908 with no interior. At 50 m: 1,061 vs 1,109. Approach worst frame 48.6 ms, 0 frames over 50 ms, 0 new programs. 4 point lights.
- **Walks:**
  - Service yard, from 3rd St around Windsor's west side into the yard: 8/8 waypoints, on the drape at −1.06..−1.07, onto the pad at 0.21.
  - TSS forecourt, along 3rd St and through the forecourt: 9/9 waypoints at terrain height (−0.56..−0.32).
  - No errors.
- **Smokes:** day and night are ready with no errors. **Bake check:** stale with the same diff as before (the pending Krach re-bake). No collider changes.
- **Shots** (left before, right after):
  - `int-krach-light-ab` (lounge, spine, ref view, commons) and `int-krach-light-ab-night`.
  - `int-krach-pair-lobby2` (ref | now).
  - `wd-yard-tss-ab` (yard from the south and the north, TSS forecourt ×2).
  - `int-fog-ab` (left: the old default 7× air, right: Krach at 0.25).
  - `int-krach-{lounge,spine,commons}` are refreshed.
- **Still open:** at night the floor reads slightly grey-blue from the specular env (fixed in round 9h). Grass still pokes through the roads.js walk at the west end of the mall (skipped, as asked). No new assets.

### Round 9h (6 December 2026): Krach nits, Krach trees, the Stanley Coulter hitch, University Hall trees

The coordinator's notes on round 9f were: (a) the right-hand floor zone read salmon, (b) the columns were near-black and fat, (c) the floor turned grey-blue at night. Three further items came after: Krach's tree moves, the 65 ms hitch near Stanley Coulter, and two memorial mall crowns that went through University Hall's east wall.

- **Salmon floor (a).** Probes showed the same floor material everywhere in the lobby. With the sun off, or the texture map off, the floor stayed salmon. With the env map off, the salmon went away. The cause is the interior env probe. It is a cube map with no parallax, so through the glass it picks up the brick across the street and lays it on the glossy terrazzo. The charcoal bands read brown for the same reason.
  - Fix: a module-scope `greyEnv(m, key)` in krach.js. It hooks `onBeforeCompile` at `#include <lights_fragment_maps>` and, under `USE_ENVMAP` only, pulls `radiance` and `iblIrradiance` down to 15 % saturation (Rec.709 luminance). It has its own `customProgramCacheKey`, and night.js' lamp shader chains onto it. It is applied to the terrazzo and the band material. The floor keeps its gloss, but the reflection is now neutral.
- **Night floor (c).** The grey-blue came from the same env, which at night is the blue sky dome. greyEnv takes out the colour. The terrazzo env strength is now 1.8 by day and 0.7 at night, through a new `onTodLook(fn)` hook in env/sky.js that is called when the time-of-day look changes.
- **Columns (b).** The material is now mid-grey steel: 0x9ba1a7, roughness 0.5, metalness 0.15 (was 0.4 on a dark 0x6a7178) and a faint emissive. The visual radius is 0.2 m (was 0.3). The kit's `column()` takes an optional `cr` for the collider half-size, and Krach passes `cr: 0.3`, so **the colliders are unchanged**.
- **Krach trees.** `trees.update` rewrote instance matrices from its own list, so the `afterLift` instance moves were lost. env/trees.js now has `g.relift(fn)`. It moves the entries in the tree list and re-uploads them, so the moves survive updates. Krach's `afterLift` uses it. A probe of every off-pad trunk: all stand on the terrain. One tree at (−560, −50) sits 0.27 m into the ground (y −0.62 against terrain −0.35) because the terrain there still reads pad height inside the 2.2 m ring margin when `afterLift` runs. It is buried, not floating, so it is left as is.
- **Stanley Coulter hitch.** academic-eng traced it to the Stanley Coulter tree toggle. A `PROF=1` profile of the worst frame (46.9 ms at z 142.3) said otherwise. About 16 ms of it was in hifi `update`, inside roads.js `buildTile`, inside `areaFill`: one tile with a large parking and plaza polygon. `areaFill` cut each triangle 4 ways down to depth 7 and sampled terrain height and normal at every corner of every sub-triangle. The trees were not involved.
  - roads.js `areaFill` now uses longest-edge bisection. It stops when the longest edge is under 4 m or after 16 levels, so slivers and huge triangles are both bounded. A vertex cache (keyed on the position rounded to 1/64 m) samples each shared vertex once. Offline, a 200 m triangle builds as 8,192 tris in 1.5 ms.
  - Tile builds over 8 ms are logged to `stats.slow` as `[tile, ms, tris]`. The log costs nothing on faster builds.
  - Re-measured twice on the same flight (z 396 to 85 at 12 m/s, Stanley Coulter interior on). The frame at z 142.3 is now 30.6–30.8 ms (render 10.5–11.2 ms, update ≈ 0), down from 46.9–49 ms. The approach p95 is 15.6–15.8 ms. The worst frames were 49.8 ms (z 89.4, render-bound, no roads work) and 34.1 ms, with 0 frames over 50 ms. The slowest roads tile build left is 8.5–11.2 ms (one 20,142-tri tile).
- **University Hall trees** (memorial-mall.js, coordinator request). Two trees at (−82.1, 228.0) and (−81.6, 220.4) pushed their crowns through the east wall (x −86.1, z 219..229.6) into the Student Commons interior. The trees stay where they are. Their crowns are narrowed with the tree system's horizontal scale `sx`. `uhClear` works out `sx` from each species' crown radius so the crown stays 0.5 m clear of the wall. The result is 0.38 for the oak at 228.0 (crown 3.1 m against a 3.5 m gap) and 0.63 for the linden at 220.4 (3.9 m against 4.0 m). Trunks and **colliders are unchanged**. From the ground the two trees read as narrow upright trees.
- **Lift check** (windsor, wood, shealy, duhme, krach, tss, memorial-mall): every lift is unchanged (windsor 0.237, wood 0.945, shealy 0.421, duhme 0.949, krach −0.763, tss −0.186 near / −0.224 far, memorial-mall 0). There are no errors.
- **Perf** (`interior-perf krach`): inside, 1,047 calls / 2.03M tris at 79 fps. At 50 m: 1,059 calls vs 979 with no interior. Approach worst 48.7 ms, 0 frames over 50 ms. 4 point lights.
- **Smokes:** day (ready at 8.9 s) and night (8.8 s), no errors. **Walks:** the Krach route through the east door and up the switchback to FL1, 11/11 waypoints (y 4.24). A lobby loop in through the west door, along the spine past the columns and back out, 12/12. No errors. **Bake check:** current (sha256 6e02de4b…, after the map-refine re-bake). No collider changes.
- **Shots:** `int-krach-nits-ab` and `int-krach-nits-ab-night` (spine, lounge, commons; left before, right after). `int-krach-{spine,ref-lobby,commons,lounge}` and `int-krach-commons-night` are refreshed. `mm-uh-trees` (aerial over University Hall's east side, and the view from the north-east).
- No new assets.

### Round 9i (6 December 2026): approach spikes, walk-mode boxes, haze boxes, groupBox audit

The coordinator asked for 0 frames over 50 ms on approach anywhere, after a campus fly-through found a 525 ms frame at Honors and "2 new programs" frames near Elliott, Bechtel, Krach and University Hall.

- **Airport frame yields.** The deferred airport-field build now yields between its heavy steps, so its 3 s of work no longer lands in a few frames. ImageBitmap decodes are used for the texture uploads where the browser has them.
- **Shadow depth prewarm** (prewarm.js `compileShadowDepth`). The sun shadow pass draws casters with three's own depth material, and each variant (instanced, side, alpha map and test, displacement) linked inside the frame where its first caster came into the shadow camera. One proxy mesh per variant is now compiled under a render target at load and with every lazy interior and late module. The light-state catch: the shadow pass keys with the light state left by the previous render, which in play is the viewmodel pass. So the proxies are compiled once per camera, world and viewmodel (`shadowCams(G)`).
- **Eager interior cull.** Interiors that are not lazy (Stewart) get `group.visible = false` when the camera is outside their area by more than the see distance and no entrance is in view. stewart.js is not touched. A/B at 95 m shows no pixel difference.
- **see/show.** Honors see 60. Hicks show 25, see 60. WALC was tried and reverted (pop-in from the approach paths).
- **Interior warm** (`interior.warm`). The Krach approach "2 programs" frame was not a late link. Those programs are the loader's own async compile of Cordova's lazy interior, which is correct. The long frame after it (56–62 ms) was the build itself: Cordova's lazy materials draw their canvas textures (rock, CMU, perforated guard) on first read. The loader now reads an interior's `warm` list ahead of the build, at most 4 ms a frame, while the camera is between `radius` and `radius + 80` m. `warm` is a function, an object of lazy getters, or an array of either. The kit's `lazyInterior` passes its `materials` by default (Krach), and cordova-interior.js passes its `materials`. On a far approach (x −400 to −632) the Cordova build went from 83 ms to 28–44 ms and its long frame is gone.
- **hazeBoxes.** The volumetric interior haze takes up to 4 oriented boxes, `level.hazeBoxes = [{ c: [x, y, z], h: [hx, hy, hz], yaw, fog? }]`. Without it the haze falls back to `[interiorBoxes[0]]`. Still one pass, compiled once. Elliott sets one box that follows the rotated hall.
- **Walk-mode box collision** (walk.js, `makeWalkBoxes`). Walk mode walked through hotspot boxes (Windsor's counters). hotspots.js builds an 8 m grid of every hotspot box (4,314). walk.js pushes the player's circle (R 0.32, the shooter's radius) out of boxes that overlap the band from feet + 0.45 to feet + 1.9, after the solids loop. Floors and stairs are unchanged. Windsor counters block, Hicks posts and railings block, Hicks aisles and stair pass, WALC's 6 entrances pass. Elliott has no boxes, so nothing changed there. Cost +0.013 ms a frame. Walk mode still ignores collision-fixes boxes and tree trunks.
- **groupBox tree extent** (opt-in). groupBox unioned the tree impostor chunks, whose bounding box carries a 40 m / 12 m margin, so modules with built-in trees got an over-wide terrain flatten. `treeBounds: 'real'` per module, or `?gbox=new` for all, uses the real trunk extent. The default is unchanged. An audit with it on: 56 modules change their flatten, 11 bases move by 0.3 m or more (list in the team scratch). A wide switch waits for the owner's re-bake.
- **Campus fly-through** (same route, before / after): p50 11.1 → 10.4 ms, p99 23.5 → 17.9 ms, worst 525 → 194 ms, new programs on the route 21 → 12, Honors worst 525 → 137 ms. The slow frames left show no program, texture or geometry change (HUD, minimap, GC). Routed to their owners: the minimap HUD (UI), a 50 cm label fillText (academic), the probe capture (render.js), airport maskGrass (ground.js).
- No new assets.

### Round 9j (6 December 2026): minimap rebuild on late modules

The "no counter change" slow frames were the HUD minimap, which renders with its own WebGLRenderer, so the main renderer counters never see it. Its world signature includes the hotspot count, so every deferred module (e.g. airport-field) triggered a full synchronous rebuild (91 ms), and the next radar render re-uploaded the 4096 px ground texture (41 ms). That made a 102 ms frame and then a 52 ms frame.

- When only the hotspot count changed, `buildWorld(G, renderer, prev)` keeps the ground texture, terrain mesh, skirt and trees, and skips the ground bake and AO. A late module's own contact shadow is left out until the next full rebuild.
- Per-footprint caches carried across rebuilds: terrain base, colours and centre per collider; the hero solid's source collider (keyed by the replaced count); triangles and edges as typed arrays (keyed by base, top, colours, hero, holes). The building buffers are assembled with `set` instead of `push`.
- Airport line (x −400 → −632): rebuild 91 → 23 ms, the next render 41 → 11 ms, the frame 102 → under 40 ms (no frame over 40 ms at the swap). The reused world matches a forced full rebuild exactly: same position, colour, edge and owner sums.
- No new assets.

### Round 9k (6 December 2026): KTX2 textures, opt-in trial (`?ktx2=1`)

GPU-compressed copies of the 120 photo textures that go through the three shared loaders: `ground.js` `loadSet`, `hotspots/lib/common.js` `tex()` and the roofs atlas in `env/roofs.js`. They're used only with `?ktx2=1`. Without the parameter, `loadTex` is exactly `TextureLoader.load(url)`: no `/ktx2` or `/basis` requests, no transcoder, same textures. Whether to make it the default is the owner's call.

- **Helper:** `hifi/ktx2.js` `loadTex(url, { flipY })` returns its texture synchronously, as TextureLoader does.
  - Per file, one transcode in KTX2Loader's workers (4), from `public/ktx2/<same path>.ktx2` with the transcoder in `public/basis/`.
  - Every texture asking for that file, and every clone of one (made before or after the transcode lands), shares the transcoded `Source`, so the GPU upload happens once per file and sampler.
  - A file not in `ktx2-manifest.js`, or asked for with the other flipY, gets the jpg. If the transcode fails, the same texture objects fall back to the jpg.
  - Counters are in `window.__ktx2`.
- **Encoder:** `tools/alt-world-ktx2.mjs <list.json>` uses `basisu` 2.50 (`brew install basis_universal`). KTX-Software has no brew formula and its pkg needs sudo; basisu writes the same KTX2 / Basis Universal files.
  - Colour maps: ETC1S at quality 90, with sRGB mips.
  - Normal maps: UASTC + zstd, linear, renormalised mips.
  - Data maps: UASTC, linear.
  - Files read with flipY = true are encoded flipped (`-y_flip`), because compressed uploads ignore flipY. The roofs atlas (flipY = false) is not flipped.
  - Sizes are rounded to multiples of 4. The jpg / png / webp originals stay in place as fallbacks.
- **Files:** 120 textures, 81 ETC1S, 38 UASTC normal and 1 UASTC data. Disk: 31 MB of originals, 39 MB of `.ktx2` (the UASTC normals are larger on disk than the jpgs). GPU: 675 MB as RGBA8 with mips becomes 175 MB transcoded.
- **A/B, uncapped:** two runs per mode on a machine shared with other teams' Chrome jobs, so the frame numbers are noisy.

  | Measure | jpg (A) | KTX2 (B) |
  |---|---|---|
  | Load-time upload ms | 1,423 / 1,877 | 1,098 / 1,296 |
  | GPU-process footprint after ready | 5,792 / 5,735 MB | 5,352 / 5,127 MB (about −500 MB) |
  | Time to ready | 12.3 / 19.7 s | 14.5 / 22.9 s (about +2.5 s, the transcode queue) |
  | Mall approach: upload ms in the leg | 63 / 104 (worst frame 38 / 63) | 10 / 15 (worst frame 5 / 10) |
  | Mall approach: frames over 50 ms | 3 / 7 | 3 / 14 |
  | Elliott approach: frames over 50 ms | 1 / 5 | 1 / 1 |

  The B2 mall run's 14 was the busiest run (p50 20 ms in both modes).
- **Shots:** `ktx-mall`, `ktx-roofs` and `ktx-fountain` (A | B side by side) show no visible banding on the sky, pavers, normals or roof atlas.
- **Assets:** no new sources. Each `.ktx2` under `public/ktx2/` is a derived copy of the file at the same path under `public/` and inherits that file's source, author and licence row. The Basis transcoder (`public/basis/basis_transcoder.{js,wasm}`) is copied from three r180 (`examples/jsm/libs/basis/`); Binomial basis_universal, Apache 2.0.

### Round 9l (6 December 2026): sliced interior builds

The approach hitches left after 9i were the lazy interiors' synchronous `build()` (up to 67 ms in one frame), not program links. The other interiors' programs that showed up on the Windsor approach were not what made those frames slow; the geometry build was.

- **Kit `runPlan(g, budget = 0)`** in `hotspots/lib/interior-kit.js`. A plan is a generator that `yield`s between steps.
  - Budget 0, or a value that isn't an iterator: the plan runs synchronously and `runPlan` returns its result. So the old sync builders work unchanged, and the dry pass (colliders, `pad`, seats) always runs unsliced and produces exactly the same output.
  - Budget > 0: it returns a promise. A slice ends at the first yield after the budget has passed (default 6 ms) and the next slice runs on the next rAF. If the last slice ran past half the budget, it waits one more frame before resolving, so `K.finish` (2 to 5 ms of buffer merging) gets a fresh frame.
  - `lazyInterior({ plan, budget })` uses it directly. `budget` is removed from the fields passed to the build, and a build in progress is cached so a second request waits on the same promise.
- **Loader (`hifi/hotspots.js`)**:
  - Inside the radius, an interior's `warm` list has to drain (a few ms per frame) before its build starts, so `build()` never paints canvases. Before this, a neighbour built without warm painted its canvases inside the build (cl50: 73.7 ms).
  - Warm also runs while another interior is building. Only the build itself waits on `ibusy`.
  - Diagnostics: `IN.sync[name] = [first-frame ms, lamp + onInterior ms, longest later slice ms, finish tail ms]`. `?itrace=1` records the per-step ms in `IN.trace[name]`, with `|` between frames.
- **Converted to generator plans** (each edit marked `world:`; painting moved into `warm`): honors, ford, cordova, union, wiley, lambert, aquatic, cary, cl50, elliott (`elliottPlan`), hicks (`contentPlan`), University Hall (`univPlan`) and Krannert (its 13 canvases share one rng, so `materialSteps` is a generator the warm list steps through in order, one group of canvases per slice). The heaviest single steps were split: the honors bookcases (14 ms), the hicks stacks (23 ms), the Elliott seats (11 ms) and the three cl50 seat blocks (12 to 14 ms).
- **Build frame, before and after** (uncapped, one fresh approach each, ms; after = first frame / longest later slice / finish tail). The machine is shared with other teams' Chrome jobs, so single values vary by up to 2×.

  | Interior | Before (sync build) | After |
  |---|---|---|
  | honors | 67 (42) | 6.7 / 7.2 / 4.5 |
  | ford-dining | 54 (46.7) | 8.4 / 6.4 / 3.4 |
  | cordova | 50.3 | 7.5 / 2.7 / 1.6 |
  | krannert | 42.9 | 7.6 to 9.8 / 3.4 / 1.4 to 1.9 |
  | cl50 | 41.3 | 6.5 to 10.8 / 8.1 / 3.9 |
  | union | 34.4 | 7.7 / 7.6 / 3.6 |
  | elliott | 30.8 | 11.1 to 15.9 / 7.3 to 11.9 / 6 to 9.6 |
  | hicks | 30.3 | 8.1 / 7.1 / 4.5 |
  | wiley-dining | 26.6 | 11.7 to 16.4 / 6.1 / 5 to 6.9 |
  | dsai | 25.6 | not converted (academic-eng's own async build) |
  | lambert | 24.3 | 8.6 / 0.6 / 1.8 |
  | aquatic | 21.1 | 6.3 / 3.6 / 2.0 |
  | university-hall | 13.9 (27.9) | 6.4 / 5.4 / 2.4 |
  | cary-quad | 12.2 (31.5) | 6.8 / 3.2 / 2.3 |

  The rest (windsor, lawson, wiley, msee, arms, me, stanley-coulter, krach) build in under 13 ms and stay synchronous.
- **Checks:** `collision-bake --check` reports current (colliders unchanged), the smoke is clean, and A/B shots of honors, ford, union, hicks, cary and lambert differ only by sub-pixel edge aliasing (RMSE 0.008 to 0.03).
- No new assets.

### Round 9m (6 December 2026): shared canvas textures

The canvas audit found 66.8 MB of byte-identical canvas textures: the same painter run with the same parameters by several buildings, each with its own upload.

- **`sharedTex(key, make)`** in `hotspots/lib/g7-extras-kit.js`. On the first call for a key it paints the texture once and keeps it as a pristine master that is never handed out. Every call returns `master.clone()`. A clone shares the master's `Source`, and three's WebGLTextures keys uploads by Source, so there is one canvas and one upload however many callers there are, while each caller can still set its own repeat, offset or colour space. `Texture.copy` sets `needsUpdate`, which bumps `source.version`, so the helper restores the version after cloning to avoid a re-upload. Disposing a clone is safe.
- **Keys** are the painter id plus every parameter the canvas depends on, so only truly identical canvases merge (a 32×32 hash match alone is not enough; several non-identical pairs collide at that size):
  - bhee-kit brick normal: `bhee-kit:brickNrm:flemish:units:courses` (bhee and the Lynn wings via vet-kit)
  - phys-kit: `winAtlas:fr:seed`, `glassBlock`, `mulch`, `lightConc`, `membrane` (each painter uses its own fixed-seed rng)
  - dorms-north-kit site mulch: `dorms-north-kit:mulch`
  - west-kit seam-panel normal: `west-kit:seamNrm:px:tile:pw:ph:ribs`
  - dorms-w-tudor: `tudor:brick:seed:base:mortar`, `tudor:lead`
  - fields corec-halls: `corec-halls:interior:kind:seed`, `corec-halls:ceil`
- **Excluded:** anything repainted or flagged `needsUpdate` after creation, the vehicle canvases (which shrink their canvases), hash collisions that are not identical (west-kit seam normals with different params, the cary/ford mixTile normals), modules outside `lib` (the rankin board and mackey jumbotron reuse the same canvas for map and emissive), and copies made by different painters (mulch in arms, dsai, potr, third-west and sw-kit; aquatic/lambert; the cordova cmu).
- **Result** (canvas audit, default walk): 1338 → 1305 canvas sources, 1483 → 1439.1 MB, duplicates 66.8 → 23.0 MB (57 → 47 groups). **43.9 MB saved.** There are 1234 distinct content hashes before and after. The 40 hashes that differ between the two runs also differ between two runs of the unchanged code; they come from nondeterministic painters this round did not touch (dorms-w-fh, ag-south, ag-east, corec-west, hansen, meredith). No touched painter's hash changed.
- **Checks:** `collision-bake --check` reports current (dcf60010), the smoke is clean, and A/B shots at bhee, wang, duhme and the TSS differ only by foliage and haze noise (RMSE 0.009 to 0.037).
- No new assets.

### Round 9n (6 December 2026): half-res interior signs, one canvas for map and emissive

- **Interior sign atlases at half resolution.** The Ford dining sign atlas (`ford_int_sign`, 1024×1152), the Córdova sign/screen/LED atlas (`corec_int_sign`, 1024×1024) and the MSEE "Max W. Brown Atrium" name (`msee_int_name`, 2048×256) now paint into a canvas half the size in each direction, after `g.scale(0.5, 0.5)`. The drawing code, `measureText` widths (unaffected by the transform) and the normalized uvs are unchanged. Each edit is marked `world:`.
- **Map and emissive share one canvas** on the Rankin scoreboard (`rankin.js` `board`), the Mackey centre jumbotron and the Holloway board (`mackey.js`). Each used to call its deterministic painter twice.
- **Result** (canvas audit, eager interiors): 1305 → 1302 canvas sources, 1439.1 → 1425.3 MB, **13.8 MB saved** (about 10.4 MB from the signs and 3.3 MB from the reuse). Distinct hashes stay at 1234. The hashes that change are the three resized signs plus the same nondeterministic painters as in 9m.
- **Legibility:** A/B shots at 2.5, 5 and 10 m (Ford "thyme square" and SERVERY, Córdova "fuel" and the upper signs, the MSEE name at 5 and 10 m) and of the Rankin, Mackey and Holloway boards. Everything reads the same as before. At 2.5 m the script on the Ford sign is very slightly softer. The pixel-block look on Córdova's lower "fuel" boards is part of the painted design and appears in A as well. The B shots also show screen-space AO and sharper mips that A lacks. That comes from the renderer's adaptive quality under machine load, not from this change (the Rankin and Holloway shots show it too), so the RMSE of 0.035 to 0.125 mostly measures that.
- **Checks:** `collision-bake --check` reports current (dcf60010) and the smoke is clean.
- **Suggestion for frame-rate (Atharv):** `roads_signfaces` in `hifi/signs.js:91` is the largest single sign canvas. Painting it at half size the same way (half-size canvas plus `scale(0.5)`) would save about 75 % of its memory, as long as the street-blade names stay legible at 5 to 10 m. It was not changed here because `hifi/` belongs to frame-rate.
- No new assets.

### Round 9o (6 December 2026): TREC turf hall interior

- **What it is.** `lib/trec-interior.js` builds the TREC indoor turf hall from the 19 PurdueRecWell photos: a full-length turf field with painted lines, centre circle and end zones, a cream liner band on the walls with pilasters and louvres, the steel frames and purlins under a white roof deck, a perimeter safety net, pendant lamps, the roll-up door, the scoreboard and EXIT signs. Man doors on the east wall line up with the exterior doors at 0.5 L and 0.83 L.
- **Way in.** The east vestibule (local x 21.5 to 23.2, z -0.57 to 5.73) now has an open door with two glazed leaves swung out, a transom and frame jambs. A 2 x 2.4 m hall door in the east wall leads from the vestibule into the hall. The south face of the vestibule only glazes the part outside the hall. A black void quad covers the hall door from far away and hides once the interior is built.
- **Build.** A sliced `function*` plan through `runPlan`, plus `warm`, with lazy materials. All textures are painted on canvas (turf, liner, deck, windows, net, and one atlas for the scoreboard and EXIT signs). castShadow is false on everything.
- **Budget.** 11 draws, 5.3k tris, 11 materials, 0 new shader programs (214 before and after), 7 point lights through `K.light` (6 in the hall, 1 in the vestibule). Renderer: 460 calls and 1.456M tris outside before the build, 486 and 1.504M outside after it, 673 and 1.643M from mid hall.
- **Build frames** (`ibuild`, ONLY=trec): sync 1.8 ms, the plan finishes in the first slice, total 13 ms, worst frame 17.2 ms.
- **Colliders** changed, so the bake needs a re-bake: hall walls, the vestibule door and leaves, the hall door jambs, and `interiorBoxes`. The terrain diff is 0.000 m everywhere, so the flatten level and lift are unchanged. The floor sits at y -1.84, on the terrain.
- **Capsule walk** with fixes on and with `&colfix=0` gives the same result: the east approach, vestibule, hall door and laps of the hall all pass, both ways. The expected stalls hold (west wall, north end wall, vestibule north glass, hall east wall from outside, the north goal post against the wall).
- **Shots** against fl-009, fl-010 and fl-011: the cream band, pilasters, louvres, frames, pendants, centre circle, roll-up door and scoreboard match. The roof deck reads a little green next to the refs' grey white, and the refs show more and brighter ceiling lights (both fixed in round 9q).
- **Files of other teams:** `hotspots/trec.js` (fields-corec), each edit marked `world:`.

### Round 9q (6 December 2026): TREC hall polish

- **Turf.** The turf is now a darker olive carpet. It has 16 brushed bands across the hall, soft worn and infilled patches, a speck grain laid from one 256 px tile as a canvas pattern (one blit, so the warm slice stays cheap), and long faint brushing streaks. It replaces the flat saturated green.
- **Roof.** The deck and the steel faced the turf, so the hemisphere's green ground colour tinted them. They now take less diffuse and more neutral glow. The deck reads grey white like fl-009, and the frames read white.
- **Lights.** 160 round LED high-bays (8 across, two per bay) sit close under the deck, with grey housings and brighter discs. They replace the 60 low black domes. The 6 hall point lights are raised to 9 m and are brighter (125, distance 40). There are still 7 point lights in total.
- **Divider.** A white vinyl divider curtain hangs rolled up on its batten at 8.3 to 9.6 m beside the bunched black net at mid-length, on four lift lines (fl-000).
- **Build frames** (`ibuild`, ONLY=trec): the worst frame was 15.9 ms in the quietest run (17.2 ms before the polish). With the machine under load (load average 9 to 13), runs gave 33 to 52 ms worst, and the next three frames were inflated just as much, so those runs measure the machine and not the build.
- **Colliders** are unchanged. The bake check is ok against b871ae88, and the smoke is clean.
- **Shots** against fl-009, fl-010 and fl-011: `.scratch/pf/trec-sheet-polish.jpg` (alt-world worktree).

### Round 9p (6 December 2026): Bindley Bioscience Center exterior

- **What it is.** New eager hotspot `hotspots/bindley.js` (OSM way/159752220, replaces its massing), built on the Discovery Park kit `lib/alt-dorms-w-disco.js` like Birck, with no kit edits. The pieces come from the OSM ring, the 2023 ortho and the USGS 3DEP LiDAR grid: the north office block (10.8 m) with three projecting window bays and the round stair drum under a panel box, the dark slate slab (13.2 m) beside the glass entrance boxes, the slot frame on the east box, the east vestibule under a flat 4 m canopy (the main door faces the cycleway, walk way/1033653849), the east wing with its long curtain wall and floor bands, the rounded blank volume at its south end, the lab block behind a 13.5 m louvred screen with the louvred penthouse (14.7 m), two white flues and air handlers, the west glass gallery facing Birck's yard, the stub of Birck's skybridge (x -806 to -804.2), the south block with a white roof, its louvred plant core (13.5 m), two docks and a steel door on the west, the south-east vestibule and the covered walk.
- **Site.** Walks inside the clear box are redrawn with `walkIn`, concrete aprons at the east and west doors and the west dock, mulch beds with shrubs on the east and north faces, the corten sign wall "BINDLEY BIOSCIENCE CENTER" left of the door (fl-7154964198, cb126-0), pole lamps, benches, a bike rack row, and the campus trees replanted with `replantD`.
- **Budget.** 26 draws and 10.3k tris near, 6 draws and 0.5k tris far, 11 trees. No point lights.
- **Colliders** are new (the piece rings, the vestibules, the bays and the drum), so the bake needs a re-bake.
- **Ground.** The loader levels one pad over the clear box (x -819.8 to -768.5, z 446 to 557) at the footprint median, 1.24 m. `h.treeBounds = 'real'` (the TREC precedent) keeps the canopies from stretching the pad further over the south slope. The land falls about 3 m from north to south here, so the pad meets the lower lawn south of z 557 in a bank up to about 2.6 m high, on the 5 m loader blend. Bake check before the re-bake: terrain 2120 nodes differ (max 2.563 m) within x -834 to -764, z 442 to 584; levels[0] 50 nodes (max 1.935 m); nav 16 cells. Smoke is clean.
- **Shots** against cb126-0 (north-east, high) and fl-7154964198 (entrance): slab, frame box, bays, drum, canopy, sign wall, east curtain and penthouse sit where the photos have them. Not modelled: the planted beds and paving pattern of the plaza east of the door, which read as lawn here.

### Round 9r (6 December 2026): Bindley polish, no sun shadows inside interiors

- **Bindley cladding.** The panel material (`silverL`) is now bright brushed aluminium (216, 220, 226) with a faint neutral glow, in place of the kit's blue grey. Pilasters, mullions, copings and the far facade textures are paler to match. The kit's `silver` is left alone, so the skybridge stub still matches Birck's half.
- **Bindley glass.** The entrance boxes, the lobby, the west gallery, the window bays, the drum slot and the bridge stub use one blue grey tint (0.24, 0.34, 0.46) with no blinds and a silver head band. The glass is a half metal (`metalness` 0.3, `roughness` 0.16, `envMapIntensity` 0.65), so it reflects sky without mirroring the env probe's brick as orange, and fewer panes light at dusk. At noon the panes read dark blue grey and reflective (cb126-1). In the default afternoon light they pick up the warm low sun and read olive on the south-west faces. The east wing's long curtain wall keeps a few pale panes, because the kit's curtain op does not pass `blinds` (a kit limitation in `lib/alt-dorms-w-disco.js`, not changed).
- **Interior sun shadows.** The interiors sit in collider-only shells with no shadow-casting roof, so the sun's shadow map reached inside and drew grainy dark streaks on walls and floors by day. Lazy kit interiors (`meshOnly`) now set `receiveShadow = false` on every mesh that isn't the shell, in `interior-kit.js` `finish()`. Eager kit builds and shells are unchanged, so exteriors draw exactly as before. The TREC, Cordova and Ford traversals set it too. A/B shots: Cordova's streaks are gone; TREC and Ford look the same.
- **Other teams' interiors** with their own mesh traversals (Earhart, Union, Wiley, Honors, Windsor, Cary, Lambert, aquatic, the airport terminal, Niswonger, the sim center, the academic-eng interiors) only get this for kit-built meshes. Each may need one line, `m.receiveShadow = false`, next to its own `castShadow = false`.
- **Colliders** are unchanged. The bake check is ok and the smoke is clean.

## Known gaps and next steps

1. **Junctions:** curb returns, corner fillets, roundabout island edges and turn arrows are in (round 3). No driveway aprons; service-road junctions get asphalt fans but no curb returns. Medians aren't needed so far (OSM maps dual carriageways as separate ways). Bridge decks are visual only, with no walk floor.
2. **Furniture:** done. Acorn lamps (1,720), cobra-heads (2,768), signal mast arms (160), stop signs (108) with street-name blades, bus shelters, hydrants, bike racks, benches and bins are all in `street.js`/`roads.js`/`signs.js`.
3. **Streaming:** hotspots can be deferred or hidden (`lod`), and massing has the far layer (`hifi/farlayer.js`), but nothing is unloaded yet. Next steps: make the late airport build yield, stream the massing super-chunks, and cut the 1.4 s hotspot build stage.
4. **Heights:** every non-hotspot building in the campus box now has a LiDAR or storey height (round 4). Outside the box, about 3,900 buildings still use type defaults; `bldg-lidar.py` takes any box, so the same pass can run there. Named apartment complexes that are tagged `building=yes` (Crosswalk Commons) are still classed academic; reclassing them would change their roof form and collider top, so that is left to the building teams.
5. **Haze:** the grey band at the apron edge is gone (re-shot `aerial`, `hill`, `cmp-hill-air`, `slayter-air` on 4 December 2026: the ground fades into the sky). Not yet checked: whether it reads too white looking toward the sun.
6. **Polish:** landuse edges. Manholes, drains, street bollards and haze toward the sun were written and shot, then dropped for now (round 3b).

### Open items at wrap-up (2 December 2026)

- **Street signs:** `hifi/signs.js` letters every STOP sign and puts the cross-street name on stop and mast-arm blades (one atlas mesh, 88 names, 1 draw call). Nameless streets get no blade.
- **Vex comparison:** the owner still has to choose between `vex` 1.5 (the default) and 2. The comparison poses are `cmp-stadium-low`, `cmp-slayter-below`, `cmp-hill-air` and `cmp-towerdr-down` (the downhill view from Tower Dr), all in `tools/alt-world-poses.json`. Mackey sits only 3 to 5 m above Northwestern, so the grade toward Mackey and Lambert can't read strongly at any vex.
- **Done in round 2 (see above):** shadow fill, the Wooden Dr mound, pad-face triage, lamp gating, the Tower Dr vex pose.
- **Context's:** the Slayter lawn colour and mow bands (grass blocks in `ground.js`), the sunlit leaf specks, and grass blades drawing through the `mall` footpath (seen in the shadow-fill A/B).
- **Still open:** a slight green tint where the Wooden Dr cycleway meets the Mackey plaza bank (the steep-face rule), and the `union` shot pose now stands against a wall.

## Assets

| Asset | Source | Author | Licence |
|---|---|---|---|
| OSM extract (roads, buildings, landuse, water, trees) | https://overpass-api.de (OpenStreetMap) | OpenStreetMap contributors | ODbL 1.0 (attribution required) |
| Bare-earth DEM | USGS 3DEP ImageServer, https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer | USGS | Public domain |
| Building heights (point cloud) | USGS 3DEP Indiana Statewide 2017 QL2 LiDAR, EPT https://usgs-lidar-public.s3.amazonaws.com/IN_Statewide_Opt2_B2_2017/ | USGS | Public domain |
| Asphalt031 (1K colour, normal, roughness) | https://ambientcg.com/view?id=Asphalt031 | ambientCG (Lennart Demes) | CC0 |
| qwantani_night_puresky (2K HDRI, darkened jpg) | https://polyhaven.com/a/qwantani_night_puresky | Greg Zaal, Jarod Guest (Poly Haven) | CC0 |
| Concrete034 (1K colour, normal, roughness) | https://ambientcg.com/view?id=Concrete034 | ambientCG (Lennart Demes) | CC0 |
| KTX2 copies, `public/ktx2/**` (round 9k, derived) | Encoded from the file at the same path under `public/` | Same as that original's row | Same as that original's row |
| Basis Universal transcoder, `public/basis/` | three r180 `examples/jsm/libs/basis/` (https://github.com/BinomialLLC/basis_universal) | Binomial LLC | Apache 2.0 |
| TREC turf hall interior textures (turf, liner, deck, windows, net, scoreboard and EXIT atlas) | `lib/trec-interior.js` | generated in code (canvas), from the 19 PurdueRecWell photos in `data/raw/alt-fields-corec/web/flickr-purdue-turf-recreation-exercise-center/` (fl-000 to fl-018, https://www.flickr.com/photos/75594234@N08/) | PurdueRecWell (photos) | photos all rights reserved, needs-clearance; textures n/a |
| Bindley textures (silver panels, slate slab, sign lettering) | `hotspots/bindley.js` via `lib/alt-dorms-w-disco.js` | generated in code (canvas), from the photos in `reference/alt/bindley/` (sources.txt) | team world (photos: Purdue Libraries Archives, c.harnish, rexp2) | photos needs-clearance; textures n/a |
| Bindley measurements: 2023 ortho and LiDAR grid | `data/raw/alt-dorms-w/ortho-bindley.jpg`, `data/raw/alt-dorms-w/lidar-disco.npz` (dorms-w), from IndianaMap 2023 orthophotography and USGS 3DEP | Indiana Geographic Information Office; USGS | ortho CC0 / public domain; LiDAR public domain |
