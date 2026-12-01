# Integrator: `hifi-campus` region, hotspot loader, shooter + walk on the high-fidelity map

Branch `hifi/integrator` (off `high-fidelity-maps` @ d976982). The brief is in `docs/hifi-map.md` (Integrator row) and the coordinator's message.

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
| `stubs/stub-box.js`, `stubs/stub-throw.js` | Test modules, loaded only with `?stubs=1`. One replaces a massing building with an orange box; the other throws, to exercise the fallback |

### How the loader works

- **Discovery**: `import.meta.glob('../hotspots/*.js')`. Only top-level files count; `hotspots/lib/` and `hotspots/data/` are not scanned. Each module is a lazy chunk, and all of them are fetched and built in parallel. A top-level file without a `build` export is skipped silently, so it can be a shared helper.
- **Contract**: `export async function build(G, zone)` returns `{ id, group, solids, update?, stats? }` plus optional extensions:
  - `view: {x, z, yaw}`: this module's fast-travel spot;
  - `clear: [[x,z]...][]`: polygons where the module draws its own ground cover; region trees and furniture there are removed;
  - `floor(x, z)`: walk-mode height of raised decks or terraces, `undefined` elsewhere. G1's `walc.js` returns this.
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
