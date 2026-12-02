# Integrator: `hifi-campus` region, hotspot loader, shooter + walk on the high-fidelity map

Branch `hifi/integrator` (off `high-fidelity-maps` @ d976982; interim commit b9bca2b, then fast-forwarded to `high-fidelity-maps` c5b787f with the merged building branches). The brief is in `docs/hifi-map.md` (Integrator row) and the coordinator's message.

## Status (wired, 2026-12-01)

The high-fidelity map is now the game's default:

- `/` is the shooter with bots on `hifi-campus`.
- `?walk=1` is walk mode on `hifi-campus`.
- `?zone=purdue-mall` (shooter) and `?walk=1&zone=mall-union` (walk) keep the old maps.

The hotspot loader finds building modules on its own. Fast travel, arenas, street furniture and markings, and the far layer all run. Both `saltline-check` runs pass (results under "Checks").

### URL flags (hifi map)

| Flag | Effect |
|---|---|
| `?at=<id>` | Start at the fast-travel viewpoint `<id>` (ids are in `hifi/viewpoints.json`) |
| `?arena=<id>` / `?arena=free` | Pin an arena (`belltower`, `union`, `founders`, `lawson`, `honors`, `krach`, `stadium`, `cary`, `slayter`, `statue`, `third-west`), or switch arenas off (bots spawn anywhere, as on the old map) |
| `?hot=a,b` / `?hot=0` | Load only these hotspot modules, or none |
| `?stubs=1` | Also load the integrator's test stubs from `hifi/stubs/`. They are never loaded without the flag, so they cannot shadow real ids |
| `?massing=0` | Hide the OSM massing and skip its collision |
| `?far=<m>` | Distance where facades switch from near to far (default 110 m in the shooter, 140 m in walk mode) |
| `?hide=<m>` | Distance where a hotspot switches to its far proxy (default 650 m) |
| `?facades=0` | Walk mode: no photo facades |
| `?bench=1` | Camera tour along the mall to the Union (`TOUR` in `hifi/index.js`) |
| `?prewarm=0` | Skip the texture and shader prewarm (`hifi/prewarm.js`), for comparison |

### Keys

- **`T`** opens the fast-travel menu. W/S or the arrows move the selection, Enter or Space travels, and Esc or T closes it. Entries can also be clicked. While the menu is open it takes the keys first, so Esc does not pause and 1/2 do not switch weapons.
- **`[` / `]`** step to the previous or next building that is actually built. If no module is built, they step through every viewpoint.
- **Console**: `__travel('union')`, `__viewpoints`, `__hifi` (build timings, hotspot lists, arena, street counts).

### Code map (`packages/saltline/src/campus/hifi/`)

| File | What it does |
|---|---|
| `index.js` | `buildHifi(G, zone, {walk})`, the whole level, in this order: hotspots, old built-ins (only for ids with no module), ground, grass and trees, massing, collision, nav, street, walk-mode extras, arenas, viewpoints. Returns the level object (`botSpawn`, `playerRespawn`, `botLeash`, `cinematicPath`, `hifi`) |
| `hotspots.js` | `loadAllHotspots`, `installHotspots`, `navFootprints` and `hotspotCovers`. See "How the loader works" below |
| `farlayer.js` | Far shells: one tinted box per massing building, merged per 256 m super-chunk. A shader collapses each shell once its chunk's near geometry is in range |
| `street.js` | OSM street furniture as instanced meshes, oriented to the nearest path or road. One vertex-coloured markings mesh: road centre and edge lines, continental crosswalks, pitch surfaces and lines. Water surfaces |
| `viewpoints.js` + `viewpoints.json` | Fast travel (see below) |
| `arena.js` | Rotating fight areas for the shooter (see below) |
| `prewarm.js` | Uploads textures and compiles materials behind the loading screen (see "Prewarm" below) |
| `stubs/stub-box.js`, `stubs/stub-throw.js` | Test modules, loaded only with `?stubs=1`. One replaces a massing building with an orange box; the other throws, to exercise the fallback |

### How the loader works

- **Discovery**: `import.meta.glob('../hotspots/*.js')`. Only top-level files count; `hotspots/lib/` and `hotspots/data/` are not scanned. Each module is a lazy chunk, and all of them are fetched and built in parallel. A top-level file without a `build` export is skipped silently, so it can be a shared helper.
- **Contract**: `export async function build(G, zone)` returns `{ id, group, solids, update?, stats? }` plus optional extensions:
  - `view: {x, z, yaw}`: this module's fast-travel spot;
  - `clear: [[x,z]...][]`: polygons where the module draws its own ground cover; region trees and furniture there are removed;
  - `floor(x, z)`: walk-mode height of raised decks or terraces, `undefined` elsewhere. G1's `walc.js` returns this.
- **Terrain**: flatten and read terrain (`flattenPoly`, `heightAt`, `footprintBaseY`) only in the synchronous part of `build()`, before its first `await`. Builds start in a fixed order (`BUILD_FIRST` in `hifi/hotspots.js`, then module-id order) so that the server's collision bake reproduces the heightfield, and work after an `await` would run in arrival order.
- **Failure**: a module that throws, takes longer than 90 s, or returns no `group` is listed in `__hifi.hot.failed`. Its building keeps its massing, and a warning (not an error) is logged.
- **Massing replacement**: a zone footprint is dropped when its OSM id equals the returned `id`, or when the returned solids cover more than 30% of it.
- **Collision**:
  - each solid becomes a physics prism, with its height taken from a 2 m height field of the group's vertices;
  - each solid is also a nav footprint, so bots path around it;
  - in walk mode it is also a push-out polygon.
- **No double building**: the old Bell Tower, Engineering Fountain, WALC and plaza models are built only when no module with that id is present:
  - `belltower` removes the old tower;
  - `engineering-fountain` removes the old fountain;
  - `walc` removes the old WALC;
  - either `walc` or `belltower` removes the old `env/plaza.js`.
- **Culling**:
  - each hotspot group gets a merged far proxy (its solids extruded, in a flat stone colour);
  - every frame, a frustum test runs against the group's bounding sphere plus 60 m;
  - the group is visible when it is in view and closer than `HIDE`; the proxy is visible when it is in view and farther than `HIDE`;
  - `update(t)` runs only while the group is visible.
  - OSM massing uses `facades.js` with `lazy:true, noFar:true`: near geometry is built per 64 m chunk as the camera approaches, and the far layer covers everything else.

### How to add a building module

1. Drop `packages/saltline/src/campus/hotspots/<id>.js` exporting `build(G, zone)` as above. It is picked up automatically, with no wiring needed. Put helpers in `hotspots/lib/` and data in `hotspots/data/`.
2. The fast-travel id is the file name. If `<id>` is already in `viewpoints.json`, its table spot is used, or the module's `view` if it returns one. A new id gets an automatic spot: a ring search around the group's bounding box, walkable on the nav grid, with line of sight where possible.
3. To refine table spots, edit `T` in `tools/hifi-viewpoints.py`; a 4th tuple element pins an exact spot. Then run `python3 tools/hifi-viewpoints.py`, which rewrites `viewpoints.json`.

### Viewpoints and fast travel

- `viewpoints.json` has an entry for each of the 33 expected ids: `{label, c:[cx,cz], x, z, yaw, d}`, where yaw follows the game's convention (forward = (-sin yaw, 0, -cos yaw)).
- The generator works from the contract centres with the HANDOFF corrections:
  - Loeb (-150.3, 252.7);
  - Recitation is Schleman Hall (-97, 165);
  - TSS is Winifred Parker Hall;
  - drum (-402, 5);
  - diversity tree (-59.8, 104.2);
  - statue (-257, -818).
- It searches 32 directions × several distances (buildings 35–85 m, props 10–26 m) for walkable ground with line of sight, preferring footways and plazas and away from roads.
- The Boilermaker statue is pinned to (-257, -838), looking south, so the campus is behind it.
- At runtime, `resolveViewpoints` re-checks each spot against the real nav grid, which includes the loaded hotspot solids. Each entry is marked `built`, `massing` or `failed`. A missing module is still listed (marked `massing`, you travel to the massing), but `[`/`]` skip it.
- Travel:
  - in the shooter, `player.reset({pos, yaw})`, keeping current health, and the arena moves to the nearest one;
  - in walk mode, position, yaw, pitch and velocity are set directly.

### Arenas (shooter)

- The campus is about 1.8 × 1.25 km, so a match is played in one arena at a time. There are 11 arenas (list in `arena.js`).
- Arenas whose centre area is mostly blocked on the nav grid are dropped at load.
- Bots spawn 40–120 m from the player, pulled inside the arena (radius 110 + 40 m), on walkable cells, preferring spots without line of sight to the player.
- The player respawns near the arena centre, away from bots.
- A bot more than `botLeash` (200 m) from the player is retired (no kill credit) and respawns nearby. This is what makes fast travel and arena changes work.
- The arena rotates every 180 s, taking effect at the next player respawn.
- Hooks in `modes/index.js`: `G.level.botSpawn`, `G.level.playerRespawn` and `G.level.botLeash`. Each is used only when the level provides it, so old maps behave exactly as before.

### Prewarm (load-time texture upload and shader compile)

- **Problem:** a hotspot's 1–2K textures (Memorial Mall, Loeb, BCC, Bechtel, CL50, Math, Bell Tower…) uploaded to the GPU the first time the hotspot came into view. Each upload stalled that frame by 80–700 ms. This was found by sampling which textures became resident on each long frame. Pathfinding, campus ticks and hotspot `update()` calls each cost under 0.2 ms per frame and are not the cause.
- **Fix:** `installPrewarm(G, root)` wraps `G.render.onLevelReady` once:
  - before it runs, every hidden object under the level root is made visible (culled hotspots, far proxies, module LOD levels), and every texture whose image is ready is uploaded with `renderer.initTexture`;
  - then the normal `onLevelReady` does its `compileAsync(scene, camera)`, so the programs match the real render target, lights and fog;
  - then visibility is restored.
- Textures whose images were still loading are uploaded afterwards, at most one per frame. The level root is rescanned every 120 frames to catch textures that modules create lazily.
- Stats are in `__hifi.warm`: `{textures, shown, ms, pending, late}`.
- No shared file changed.
- Checks with prewarm, after merging `high-fidelity-maps` 954de84:
  - `node tools/saltline-check.mjs`: exit 0, 0 console errors. The first attempt failed with "chrome did not start" while the machine was loaded; the rerun passed.
  - `PAGE='index.html?walk=1' node tools/saltline-check.mjs`: exit 0, 0 console errors.
- **Cost:** about 4 s more under "Waiting for golden hour" on the loading screen; 272 textures are uploaded up front.
- **Result, all modules, `q=medium`, uncapped, same machine load:**

  | Run | p99 | Frames > 60 ms | Frames > 150 ms | Max |
  |---|---|---|---|---|
  | Shooter bench, prewarm off | 57.5 ms | 21 | 6 | 429 ms |
  | Shooter bench, prewarm on | 47.3 ms | 11 | 2 | 313 ms |
  | Walk at the Union (16 s), prewarm off | 75 ms | 26 | | |
  | Walk at the Union (16 s), prewarm on | 46 ms | 1 | | 62 ms |

  - With prewarm on, no long frame in the shooter bench uploads a hifi texture.
  - The remaining shooter hitches are the first gunfight's effects (`fx_lit`, `fx_add`, `post-depthcopy` programs, decal textures), enemy textures and a few frames with no GPU work. Those belong to the shooter's own effects and enemies, not the map.
- **The Union "38 fps":** this was measured in the first seconds after load, while textures were still uploading on first sight.
  - Steady-state frame medians at the Union in walk mode are 11–17 ms (60–90 fps uncapped).
  - Nothing at the Union is pathological. The cost is spread across hotspots, massing and street, and the CPU time per frame roughly equals the frame time.

### South extension (statue)

- `hifi-campus` now reaches z -860. `bake-region.py` sets `minZ=-860`.
- The OSM extract gained a strip covering 40.4340–40.4360 N, 86.9312–86.9090 W (35 elements).
- The re-baked zone has bounds x -1400..370, z -860..390:
  - 466 buildings, 2489 paths and 3269 trees;
  - areas: 178 plaza, 129 parking, 2 water;
  - 920 street items and 17 fields.
- Checked with `?at=props-statue`:
  - ground and grass are present;
  - the arena `statue` is active, with 8 bots spawned 30–110 m away on walkable ground;
  - walk mode stands on ground with the campus massing visible to the south.

### Shared files changed (all small)

- `packages/saltline/src/campus/index.js` (+2 lines): `buildCampus` defaults to `hifi-campus` and hands off to `buildHifi` when the zone has `street` and `areas`.
- `packages/saltline/src/campus/walk.js` (+9/−3):
  - `buildWalk` hands off to `buildHifi(…, {walk:true})` unless `?zone=mall-union`;
  - `walkPlayer` starts at `G.walkStart` and bounds to `G.walkRegion`;
  - `pushOut` has a bounding-box early-out;
  - fixed the fallback `furniture()` bug (`paths` → `boxPaths`).
- `packages/saltline/src/modes/index.js` (+11/−3): optional `G.level.botSpawn`, `playerRespawn` and `botLeash` hooks.
- From the earlier WIP commit:
  - `campus/facades.js` gained `lazy`/`noFar` options;
  - `campus/ground.js` gained `zone.maskPx` and paints `zone.areas`.
- Data and tools:
  - `packages/map-tools/src/bake-region.py` (zone argument, hifi bounds);
  - `packages/map-tools/data/hifi-osm-extra.json`;
  - `data/zones/hifi-campus.json`;
  - new `tools/hifi-viewpoints.py`.

### Checks

See "Checks and measurements" at the end.

### Known gaps

- Viewpoints were placed against massing. Refine them after the building branches merge, in `tools/hifi-viewpoints.py` or with a module's `view`.
- In hifi walk mode there is no ortho photo ground or far-photo ground, and no ground decals (curbs, worn paths). The ground is the procedural mask: paths, roads, plazas and parking.
- Hotspot `floor(x,z)` is honoured in walk mode only. In the shooter, raised decks are solid prisms.
- Arenas are untuned: centres and radius are first guesses, and there are no cover points or objectives.
- The shooter's player start is the zone spawn next to the Bell Tower. `?at=` overrides it.
- Grass can show through at the edges of some paved OSM areas, because the ground mask resolution is about 0.43 m/px.
- `windsor` and `cary-quad` have no module yet; fast travel lists them as massing, and `[`/`]` skip them.
- Performance with every module loaded meets the 45 fps target on a shared M1 at most spots. Prewarm removed the map's texture-upload hitches (see "Prewarm"). What remains:
  - first-use shader and texture hitches in the shooter's own effects and enemies;
  - lazy facade chunk builds (rare, under 100 ms).
- `props-statue` takes about 0.9 s to build, about 9× the slowest other module. It is G7's to optimise.
- Merge note: G2 changed `hotspots/union.js` and G1 changed `hotspots/memorial-mall.js`. Each file was changed by only one team, so git merges them cleanly, but the merged tree must keep those versions.

### Done earlier (WIP commit bdc203f)


- **OSM extract** `packages/map-tools/data/hifi-osm-extra.json` (410 KB, Overpass `out geom`, bbox 40.4232,-86.9312 → 40.4346,-86.9090, © OpenStreetMap contributors, ODbL). Holds parking, pedestrian areas, `area:highway`, squares, bicycle parking, and nodes for benches, bins, lamps, crossings, stops, signals, bus stops, hydrants, flagpoles, picnic tables and emergency phones. The Overpass query is in the task log; to re-fetch, POST it to overpass-api.de with a User-Agent header.
- **Bake** `packages/map-tools/src/bake-region.py` now takes a zone argument: `uv run --with pillow python packages/map-tools/src/bake-region.py hifi-campus`. With no argument it still writes `mall-union`; I checked that `data/zones/mall-union.json` comes out byte-identical. For `hifi-campus` it also reads the OSM extract. Output: `data/zones/hifi-campus.json` (688 KB; bounds x -1400..370, z -750..390; 466 buildings, 2490 paths, 3269 trees, plus new keys `areas`, `street` and `fields`):
  - `areas`: 178 plaza, 118 parking, 2 water (`{kind,id,poly}`).
  - `street`: 487 crossings, 150 lamps, 66 benches, 59 bins, 36 stops, 26 bike racks, 21 signals, 14 picnic tables, 12 bus stops, 12 phones, 7 hydrants, 2 flagpoles, 1 fountain (`{k,x,z,dir?}`).
  - `fields`: 17 pitches.
- `packages/saltline/src/campus/facades.js` (shared file, small change): new options `noFar` (no far LOD per chunk) and `lazy` (near geometry built per chunk as the camera approaches). Each chunk keeps its records in `stats.lod`. Old callers get the same behaviour as before.
- `packages/saltline/src/campus/ground.js` (shared file, small change): `zone.maskPx` gives an aspect-correct ground mask (default is still the old 2048 square). `zone.areas` are painted into it: parking and road as asphalt, plaza as pavers.
- New `packages/saltline/src/campus/hifi/hotspots.js` (now run and debugged):
  - `loadAllHotspots`: parallel glob import of `hotspots/*.js`, plus `hifi/stubs/*.js` with `?stubs=1`. `?hot=a,b` loads only those modules; `?hot=0` loads none. Each build has a 90 s timeout. A module that throws or returns nothing goes to `failed` and keeps its massing.
  - Solid heights come from a 2 m height field of the group's vertices.
  - Massing is replaced when a building has the same id or a solid covers more than 30% of it.
  - `installHotspots`: physics prisms, `update(t)` every frame, groups hidden beyond 1100 m.
  - `navFootprints` and `hotspotCovers` (for removing trees and furniture).
  - Optional contract extensions: `view {x,z,yaw}` and `clear` polygons.
- New `packages/saltline/src/campus/hifi/farlayer.js` (now run): merged far shells per 256 m super-chunk built from `stats.lod`, vertex-coloured. A shader collapses a shell when its chunk is inside the near LOD distance.

### Findings

- Photo-building centres (OSM centroids, x east, z south):

  | Building | Centre (x, z) |
  |---|---|
  | mackey | (-174,-671) |
  | elliott | (-78,-64) |
  | cary-quad | ≈(-330,-570) |
  | hovde | (-31,-106) |
  | union | (243,268) |
  | stewart | (117,245) |
  | armory | (-177,-80) |
  | math | (-146,119) |
  | windsor | (-581,74) |
  | cordova | (-712,-131) |
  | hicks | (119,307) |
  | bcc | (-459,-25) |
  | lawson | (-243,-41) |
  | wiley | (-579,-138) |
  | slayter | (-718,-507) |
  | krach | (-617,-34) |
  | honors | N (-473,59), S (-457,160) |
  | bechtel | (-404,-23) |
  | hagle | (-411,19) |
  | stadium-mall | park centroid (-125,-334) |
  | belltower | (0,1) |
  | walc | (70,-2) |
  | engineering-fountain | (24,-151) |
  | memorial-mall | ≈(-22,250) |
  | loeb-fountain | (-150.3,252.7), Founders Park (coordinator) |
  | third-west | (-1322,47) |
  | cl50 | (-87,103) |
  | tss | unknown |
  | recitation | to be decided by G3 |
- Free shooter keys: `T`, `[` and `]`. Used: WASD, Space, Shift, C, Ctrl, R, E, F, V, Esc, P, Q, 1, 2, Enter, arrows, IJKL and Tab.
- The OSM nav grid at 2 m cells over 1770×1140 m is about 504k cells, which is fine.
- `public/campus/walk` is 32 MB. Watch the `dist` size.
- Overpass: a request without a User-Agent gets 406. overpass-api.de answered; kumi.systems did not.

## Checks and measurements (1 December 2026)

- `node tools/saltline-check.mjs`: exit 0: ready, 361 frames, 0 console errors (shot `tools/shots/saltline.png`)
- `PAGE='index.html?walk=1' node tools/saltline-check.mjs`: exit 0: ready, 230 frames, 0 console errors
- `dist` size: 63 MB (`packages/saltline/dist`)
- Browser probes, headless Chrome with ANGLE Metal on the M1, against a Vite dev server: no console errors on any of these pages:
  - `/?autostart=1`
  - `?walk=1`
  - `?walk=1&stubs=1`
  - `?zone=purdue-mall`
  - `?at=props-statue` (shooter and walk)
  - `?stubs=1` with `__travel('stub-box')`
  - the `T` menu
- Load timings: `buildHifi` total 0.35–1.8 s, depending on machine load. Hotspots take 0.2–0.6 s, nav 0.05–0.27 s and street 0.03–0.1 s.
- Stubs:
  - `stub-box` replaced its massing building (`replaced` went from 2 to 3) and travel took me to it;
  - `stub-throw` was listed in `failed` and the game ran on.
- Bots spawned 30–110 m from the player, inside the arena: 7 at the Bell Tower and 8 at the statue.
- `?bench=1`, `q=medium`, uncapped, 1440×813, other teams' jobs running at the same time:

  | Page | Median frame | p99 | Bench fps | Draw calls / triangles |
  |---|---|---|---|---|
  | hifi shooter (3 base hotspots) | 9.7 ms | 26.5 ms | 92 | 324 / 1.16 M |
  | old map `?zone=purdue-mall` | 11.3 ms | 22.5 ms | 85 | 201 / 0.74 M |
  | hifi walk `?walk=1` | 5.3 ms | 75.5 ms | 97 | 437 / 1.65 M |

  The live counter in a gameplay session at the spawn read 48 fps at scale 1.0. Under heavy load from other teams it read 24 fps on hifi against 23 on the old map, with dynamic resolution at 0.6 for both.
- All-buildings run: every team's module together. This was a local preview built from the integrator commit plus the working copies of all seven teams' `hotspots/` and `public/campus/hifi/`, with G1's `env/trees.js` and G2's `union.js`. Same Chrome setup, other teams' jobs running at the same time.
  - **All 31 modules loaded and none failed.** 25 massing buildings were replaced. `old` is all false: the old tower, fountain, WALC and plaza are suppressed.
  - Viewpoints: 31 are `built`. `windsor` and `cary-quad` are `massing`, because they have no module yet.
  - Total build time 1.7–3.7 s. Hotspots take 1.6–2.8 s; `props-statue` alone takes about 0.9 s, every other module 5–105 ms.
  - Shooter at spawn: 240 calls, 0.94 M triangles, live counter **46 fps** at scale 0.9.
  - `?bench=1` shooter: median 10.8 ms, p99 201 ms (load hitches), 43 fps.
  - `?walk=1&bench=1`: median 13.5 ms, p99 96 ms, 56 fps, 458 calls, 1.5 M triangles.
  - Live counter at viewpoints, dynamic scale 0.6–0.7:

    | Viewpoint | fps |
    |---|---|
    | `?at=belltower` (shooter) | 52 |
    | `?at=cordova` (shooter) | 49 |
    | `?walk=1&at=walc` | 48 |
    | `?walk=1&at=props-statue` | 50 |
    | `?walk=1&at=union` | 38 (densest spot) |

  - No console errors on any page.
  - `?hide=` sweep at the Union (walk): 650/350/250 m left 28/13/6 hotspot groups visible, but draw calls only went 329/320/290. Distant hotspots are not the bottleneck, so the default stays at 650 m, which keeps the Bell Tower and Union crisp from across campus.
  - Shots: `docs/hifi/shots/integrator/merged-*.jpg`.

## Final verification pass (1 December 2026, high-fidelity-maps 72f4b02 with all seven teams' finals)

Run on the shared M1 with other teams' jobs running, at `q=medium`, 1280×720 headless Chrome. Each heavy job went through the slot lock, one at a time.

**Fix made during the pass (`hifi/hotspots.js`).** Group bounds now skip degenerate helper meshes. The kits' 1 cm `lod-pump` boxes and empty `<id>-lod` placeholders sit at the world origin, and `Box3.setFromObject` stretched 20 of 33 hotspot boxes to (0,0). Two examples:
- mackey: centre (-121,-411), radius 429 → (-173,-712), radius 131.
- bcc: radius 241 → 25.

This mattered for two things. Distance culling (`HIDE` 650 m) never hid those groups. The automatic viewpoint fallback also used the bad centre: that is why `mackey` had landed at Elliott before G6's table spot.

What remains large is real geometry:
- elliott (383, pre-hifi);
- the G5 kit's `*-near` meshes, 300–520 m across (cordova, krach, tss, wiley, windsor);
- props-citybus, whose two buses are 1 km apart.

**1. Hole check** (`node tools/hotspot-holes.mjs`, exit 1):
- elliott: clean, 0 escapes, 0 see-through, 0 seen from below.
- union: 3523/319000 escapes, 41 see-through, 7 seen from below. The tool's union volumes (MAIN polygon and BAYS) are still hardcoded for the v5 Union. G2 rebuilt `union.js`, so most of these are probably a config mismatch. For example, the bay-3 probes at (200.5,16,238) exit at once. Two clusters are worth a G2 look:
  - upward rays from (217,4.5,226) and around x≈254, z 262–272, y 8–12 (possible missing roof);
  - see-through cells around x 256–268, z 236–276.

**2. Screenshot tour.** Shots are in `docs/hifi/shots/final/<id>.jpg`, 33 files of 64–116 KB, taken with `?walk=1` and `__travel(id)` plus 3.5 s for textures.
- All 33 viewpoints are `built`, with 0 console errors.
- Every eye is at 1.7 m with ground below, nothing overhead and no wall within 1 m. No id lands inside geometry or below ground, and none shows massing instead of its module.
- Good framing: armory, bcc, bechtel, belltower, cary-quad, cl50, cordova, elliott, engineering-fountain, hagle, hicks, honors, lawson, loeb-fountain, mackey (street view of the arena, as in the 2016 photo), props-*, recitation, slayter, stadium-mall, stewart, third-west, union, walc, windsor.
- Weak framing. These are suggestions only; the coordinator owns `viewpoints.json`. Each candidate was tested in-game. Yaw 0 looks north (-z) and yaw π/2 looks west.

  | id | now (x, z, yaw) | problem | suggested (x, z, yaw) |
  |---|---|---|---|
  | math | -112, 162, 0.61 | tree trunk and a utility box in front | -185, 135, -1.264 (from the west: tower and low wing) |
  | tss | -497, -8, 0.84 | Krach and trees block the view | -560, -5, -0.661 (THIRD STREET SUITES sign and the building) |
  | krach | -680, -5, -1.46 | Córdova in front, Krach small | -607, 15, 0.0 (south front with the glass entrance) |
  | memorial-mall | -53, 251.9, -1.57 | path and trees only | 15, 250, 1.571 (from the east: gate piers and flower beds) |
  | wiley | -586, -279, 3.05 | very dark canopies in front | keep; the G5 module's tree canopies render almost black (look at the material) |

**3. Shooter playtest** (`/`, `q=medium`, uncapped):
- **Bots:** 8 bots spawn 30–80 m from the player in the `belltower` arena. Over 6 s they closed in on the player (paths change every sample), and after 30 s they had converged on the player.
- **Ground:** after `__travel` to union, walc, cl50, windsor, cary-quad and props-statue, the player's y stayed 0.00 for 5 s at each spot and bot y stayed 0. Nobody fell through.
- **Arena:** the arena switched with the spot (union, founders, honors, cary, statue).
- **`T`:** opens the menu (33 rows). Arrow keys plus Enter travel and close it; `T` opens it again and Esc closes it.
- **`[` / `]`:** move the player and show the toast.
- **`?at=union`:** starts exactly on the viewpoint (250.9, 330), in the union arena, with bots around the Union.
- **Frame times:**

  | Run | Median frame | p99 | Frames > 60 ms | Live fps |
  |---|---|---|---|---|
  | Gameplay at spawn, 15 s | 11.0 ms (91 fps) | 24 ms | 3 of 1273 | 85–100 |
  | `?bench=1` camera tour, 22 s | 15.8 ms (63 fps) | 46.6 ms | 7 of 1268 (max 622 ms, one hitch) | 61 |

  The previous all-modules p99 was 201 ms without prewarm and 47.3 ms with it.
- Live fps at the six spots was 65–124. Walk-mode live fps at the end of the tour was 37 at scale 0.6, under load.

**4. Build and size:**
- `pnpm --filter @folktown/saltline build` passes.
- Both `saltline-check` runs (`/` and `?walk=1`) exit 0 with 0 console errors.
- `du -sh packages/saltline/dist` = **78 MB**. Of that:
  - `campus/walk` 39 MB: the v2–v6 walk textures, about 3 MB each for the normals and ground-far;
  - `campus/hifi` 14 MB;
  - `campus/facades` 7.4 MB;
  - `campus/landmarks` 4.3 MB;
  - JS `assets` 4.1 MB;
  - `models` 2.7 MB.

## Follow-ups after the final pass

### Wiley spruces rendered near-black
- **Cause:** the shared spruce crown palette in `env/trees.js` is very dark (`#1f3d2c` / `#27493a`, about 0.03–0.05 linear). The Wiley viewpoint looks south into the sun, under the low crowns of the big entrance-walk spruces that `wiley.js` adds. Backlit, they read as black. Front-lit elsewhere, the same palette reads as dark green.
- **Fix:**
  - `buildWalkTrees(zone)` takes an optional `zone.species` override per call: a one-line change that is a no-op when absent.
  - The G5 kit's `finish({ species })` passes it through.
  - Only `wiley.js` sets it, lifting its spruces to `#3a6448` / `#447054`.
  - Other modules and the random campus trees are unchanged.
  - Shot: `shots/final/wiley.jpg` (re-taken).

### Union hole check
- `tools/hotspot-holes.mjs` now uses G2's current Union volumes from 62c4ff2:
  - the east service court is stepped in under a 3.4 m roof;
  - the main body is split around the open courtyard.
- The earlier v5 hits were false positives. The one real gap, the porte-cochère eave soffits, is fixed in 62c4ff2.
- Re-run with `node tools/hotspot-holes.mjs union elliott --write`:
  - union 0/227000 escapes, 0/50655 see-through, 0/35712 tile-from-below;
  - elliott 0/0/0.

### Dist trim: `public/campus/walk` (report only, nothing deleted)
Checked against every load path: hifi `/`, `?walk=1` (hifi with walk:true), the legacy `?walk=1&zone=mall-union` (walk.js) and the old `?zone=purdue-mall` (buildCampus, `campus/` top-level textures). `ground.js` `loadSet` only loads grass/pave `[albedo, normal]` and asphalt `[albedo]`; roughness maps were dropped for the sampler limit. Hifi and walk always use `paveName: 'concrete'`.

**Not referenced by any code (safe to delete), 7.69 MB:**

| file | bytes |
|---|---|
| asphalt-normal.jpg | 2,560,772 |
| asphalt-roughness.jpg | 932,726 |
| grass-roughness.jpg | 753,338 |
| pavers-normal.jpg | 2,641,841 |
| pavers-roughness.jpg | 438,265 |
| facades.json (bell-shaft metadata, comments only) | 7,758 |
| tex/bell-clock-stage.jpg | 84,490 |
| tex/mat-brick-dark.jpg | 80,312 |
| tex/mat-brick-red.jpg | 67,399 |
| tex/mat-glass-window.jpg | 5,852 |
| tex/mat-limestone-ashlar.jpg | 7,383 |
| tex/mat-limestone-cream.jpg | 1,188 |
| tex/walc-wall-paired-windows.jpg | 42,421 |
| tex/walc-wall-tall-slits.jpg | 69,702 |

Also unreferenced, at the top level of `public/campus/` (old map): asphalt-normal, asphalt-roughness, grass-roughness and pavers-roughness, 1.12 MB. Note that `walk/pavers-albedo.jpg` IS used, by loeb-fountain, cary-quad and third-west.

**Opt-in only, 0.80 MB:** `belltower-scan.json` + `belltower-scan-0/1.webp`. Loaded only with `?walk=1&zone=mall-union&tower=scan` (the scan-vs-code comparison).

**Legacy and fallback only, 9.72 MB; keep while `zone=mall-union` and the hifi fallbacks exist:**
- `ground-far.jpg/.json` (walk.js far field).
- `brick-albedo/normal/rough.jpg` and `concrete-normal.jpg` (`env/plaza.js`). Plaza is used by the legacy walk and by the hifi fallback when both the walc and belltower hotspots are missing.
