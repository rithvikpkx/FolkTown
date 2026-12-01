# Integrator: `hifi-campus` region, hotspot loader, shooter + walk on the high-fidelity map

Branch `hifi/integrator` (off `high-fidelity-maps` @ d976982). The brief is in `docs/hifi-map.md` (Integrator row) and the coordinator's message.

## Status (paused)

Paused 2026-12-01 ~00:12 at the owner's request. Nothing is wired into the game yet; the default `/` and `?walk=1` behave exactly as on `high-fidelity-maps`. No build or browser test has been run on the new code.

### Done

- **OSM extract** `packages/map-tools/data/hifi-osm-extra.json` (410 KB, Overpass `out geom`, bbox 40.4232,-86.9312 → 40.4346,-86.9090, © OpenStreetMap contributors, ODbL). Holds parking, pedestrian areas, `area:highway`, squares, bicycle parking, and nodes for benches, bins, lamps, crossings, stops, signals, bus stops, hydrants, flagpoles, picnic tables and emergency phones. The Overpass query is in the task log; to re-fetch, POST it to overpass-api.de with a User-Agent header.
- **Bake** `packages/map-tools/src/bake-region.py` now takes a zone argument: `uv run --with pillow python packages/map-tools/src/bake-region.py hifi-campus`. With no argument it still writes `mall-union`; I checked that `data/zones/mall-union.json` comes out byte-identical. For `hifi-campus` it also reads the OSM extract. Output: `data/zones/hifi-campus.json` (688 KB; bounds x -1400..370, z -750..390; 466 buildings, 2490 paths, 3269 trees, plus new keys `areas`, `street` and `fields`):
  - `areas`: 178 plaza, 118 parking, 2 water (`{kind,id,poly}`).
  - `street`: 487 crossings, 150 lamps, 66 benches, 59 bins, 36 stops, 26 bike racks, 21 signals, 14 picnic tables, 12 bus stops, 12 phones, 7 hydrants, 2 flagpoles, 1 fountain (`{k,x,z,dir?}`).
  - `fields`: 17 pitches.
- `packages/saltline/src/campus/facades.js` (shared file, small change): new options `noFar` (no far LOD per chunk) and `lazy` (near geometry built per chunk as the camera approaches). Each chunk keeps its records in `stats.lod`. Old callers get the same behaviour as before.
- `packages/saltline/src/campus/ground.js` (shared file, small change): `zone.maskPx` gives an aspect-correct ground mask (default is still the old 2048 square). `zone.areas` are painted into it: parking and road as asphalt, plaza as pavers.
- New `packages/saltline/src/campus/hifi/hotspots.js` (written, not yet run):
  - `loadAllHotspots`: parallel glob import of `hotspots/*.js`, plus `hifi/stubs/*.js` with `?stubs=1`. `?hot=a,b` loads only those modules; `?hot=0` loads none. Each build has a 90 s timeout. A module that throws or returns nothing goes to `failed` and keeps its massing.
  - Solid heights come from a 2 m height field of the group's vertices.
  - Massing is replaced when a building has the same id or a solid covers more than 30% of it.
  - `installHotspots`: physics prisms, `update(t)` every frame, groups hidden beyond 1100 m.
  - `navFootprints` and `hotspotCovers` (for removing trees and furniture).
  - Optional contract extensions: `view {x,z,yaw}` and `clear` polygons.
- New `packages/saltline/src/campus/hifi/farlayer.js` (written, not yet run): merged far shells per 256 m super-chunk built from `stats.lod`, vertex-coloured. A shader collapses a shell when its chunk is inside the near LOD distance.

### Not started (exact next steps)

1. `hifi/viewpoints.js`: fast travel.
   - `T` opens a list. While it is open, a window capture-phase keydown listener with `stopImmediatePropagation` handles navigation; `Digit1`/`Digit2` are weapon keys and `Esc` is pause. Arrows or W/S select, Enter teleports, `[`/`]` step to the previous/next building.
   - `?at=<id>` and `window.__travel(id)`.
   - Shooter teleport: `G.player.reset({pos, yaw})`. Walk mode: set `pos`, `yaw` and `pitch` directly.
   - Choosing a viewpoint: use the hotspot's `view` if present, then the built-in table (centres below), then an automatic one (8 directions at max(25, 1.1·size) m, walkable on nav and with line of sight).
2. `hifi/arena.js`: rotating fight areas, about one every 3 min, applied when the player respawns. `?arena=` pins one.
   - Arena list: Bell Tower/WALC (30,-40), Union/Stewart (180,270), Math/CL50/Founders (-120,170), Lawson/Armory (-210,-60), Honors/Hagle (-440,40), Krach/Windsor/Córdova (-630,-40), Stadium Mall/Mackey (-170,-520), Cary Quad (-330,-560), Slayter (-718,-507), 3rd & West (-1322,47).
   - Bots spawn 40–120 m from the player, preferring spots with no line of sight. A bot more than 200 m away is retired with `G.enemies.debug.ctx.retire(e)`; the modes loop then respawns it nearby.
   - Small hooks to add in `modes/index.js`: `G.level.botSpawn?.(pos)` in `spawnBot`, `G.level.playerRespawn?.(team, botPositions)` in `respawnPlayer`, and the leash in `update`.
3. `hifi/street.js`:
   - Street furniture from `zone.street`, merged and vertex-coloured per 256 m chunk, hidden beyond 300 m.
   - Road markings: centre and edge lines, crosswalk bars at crossings, curbs, pitch lines, water planes.
   - Skip anything `hotspotCovers` reports.
4. `hifi/index.js` `buildHifi(G, zone, {walk})`: see the plan in this file's history (conversation summary).
   - Order: hotspots first, then ground (`maskPx: 4096`, no ortho or decals), grass, then trees filtered by `hotspotCovers`.
   - Massing goes in its own Group (`?massing=0` hides it and skips its collision): `buildFacades` with `lazy:true, noFar:true, far:120`, plus `buildFarLayer`, `addHips` and `addRoofs`.
   - Collision and nav: massing, hotspot solids and trees.
   - Old `landmarks.js` (pruned when `hotspots/belltower.js` / `engineering-fountain.js` load) and old `buildWalc` + `WALC_SOLIDS` when `hotspots/walc.js` is absent.
   - Then sun follow, street, viewpoints and arena.
   - Walk mode sets `G.walkSolids`, `G.walkTrees`, `G.walkFloor` and `G.walkRegion`.
5. Hooks:
   - `campus/index.js` `buildCampus`: default zone becomes `hifi-campus`; if the zone has `street`/`areas`, hand off to `buildHifi`. `?zone=purdue-mall` keeps the old map.
   - `walk.js`: `?zone=mall-union` takes the old path, otherwise `buildHifi(G, zone, {walk:true})`. `walkPlayer` uses `G.walkRegion || REGION`. Add a bbox early-out in `pushOut`. Fix the bug in fallback `furniture()`, which iterates an undefined `paths` (should be `boxPaths`).
6. Test stubs in `hifi/stubs/` (a box building and one that throws), loaded only with `?stubs=1`.
7. Build. Run `node tools/saltline-check.mjs` and `PAGE='index.html?walk=1' node tools/saltline-check.mjs` (both need BypassSandbox for Chrome). Bench `?q=medium`. Check `dist` size. Screenshots go in `docs/hifi/shots/integrator/`. Update this report, `docs/build-status.md` and `docs/assets.md` (OSM extract, ODbL).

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
