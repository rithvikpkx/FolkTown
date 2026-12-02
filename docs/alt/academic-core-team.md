# academic-core team guide (helpers read this first)

Team lead: conversation `9a75440b-7647-43e5-94f2-c4fca5da317e` (send_message; earlier leads fb2aab9d… and 0dde4f92… died). Worktree `/Users/ojas/Coding/FolkTown/.worktrees/alt-academic-core`, branch `alt/academic-core`. `cd` there in every shell command.
Read `docs/alt/BRIEF.md` (bar, budgets, asset rules, machine etiquette) before starting. The bar is WALC / Third & West (`docs/alt/shots/` and `docs/hifi/shots/` final shots, `packages/saltline/src/campus/hotspots/walc.js`, `third-west.js`, `math.js`).

## Rules for helpers
- **Do not** `git commit`, merge, push, or touch the owner checkout `/Users/ojas/Coding/FolkTown` or other worktrees. The lead commits.
- **Do not** run the vite production build or `tools/saltline-check.mjs` (one per worktree; the lead runs them). Rendering shots with `tools/alt-core-shots.mjs` is fine (always via `tools/hifi/ft-lock.sh`).
- Write files with the file-writing tools, not shell heredocs (`cat > f <<EOF` gets denied). Keep shell commands simple.
- Only create/edit files you own: `packages/saltline/src/campus/hotspots/<id>.js`, `hotspots/lib/alt-academic-core-<id>*.js`, `hotspots/data/<id>*.json`, `packages/saltline/public/campus/hifi/<id>/`, `reference/alt/<id>/`, `tools/hifi-poses/alt-academic-core-<you>.json`, `docs/alt/academic-core/<id>.md`. Never edit other teams' kits/modules (import them read-only).
- Python: system python3 has no PIL; use `uv run -q --with pillow --with numpy python ...`. Blender is not available.

## Environment (session 2)
- Rendering shots needs headless Chrome with a debug port: run that single command with `BypassSandbox: true` (it prompts the owner, so batch all poses into one call). Everything else stays sandboxed.
- Before any `npx`/node tool that may fetch packages: `export npm_config_cache=/tmp/ft-npm npm_config_prefer_offline=true`.
- Network (curl, search) may need `BypassSandbox: true`; try sandboxed first.
- About 6 agents share the machine; always wrap Chrome jobs in `tools/hifi/ft-lock.sh`.

## Coordinates
Projection (geo.ts): origin lat 40.42728706, lon −86.91406754; `x = (lon + 86.91406754) * 84666.5`, `z = -(lat - 40.42728706) * 111195.1`. x east, z south, y up, metres, Bell Tower origin.
Footprints: `data/campus.json` (OSM ways, already in world x/z; find by `way/<id>`), `data/raw/osm-campus.json` (raw OSM incl. relations), ArcGIS `data/raw/purdue-historic-buildings.geojson`. LiDAR heights are in campus.json (`h`).
Terrain under a footprint: `uv run -q --with pillow python tools/alt-core-terrain.py <wayid…|x0,z0,x1,z1>`. Modules are built at y=0; the loader lifts compact modules onto `terrain.footprintBaseY` and flattens 5 m around. If relief > ~0.5 m, model a plinth / stepped base so nothing floats or is buried.

## Module contract (see header of `packages/saltline/src/campus/hifi/hotspots.js`)
`export async function build(G, zone)` → `{ id, group, solids, clear?, boxes?, navOpen?, view: {x,z,yaw}, stats, update? }`. World coordinates. `id` should equal the campus.json zone id if one exists, or solids must cover >30% of the old massing footprint so it is dropped. Solids: `[[x,z]...]` or `{poly, baseY, topY, surface}`; entrances stay solid (no interiors). `clear` polygons remove region trees/furniture where you draw your own site.
Far LOD: `lodRoot(ID, near, far, C, 250)` from the G3 kit; far < 5k tris, ≤ 12 draws. Near ≤ 150k tris, ≤ ~60 draws (merge by material). Textures ≤ 2048² JPG, keep each building ≤ ~6 MB.

## Kit
Template: `hotspots/math.js` (full building with G3 kit). Kit `hotspots/lib/g3-southwest-kit.js` exports `Kit` (box, obox, cyl, ringWalls, cap, prism, wall(a,b,{y0,y1,ops:[{u0,u1,v0,v1,depth,glass,frame,fw,mull,tran,sill,head,…}],mat,su,sv}), band, parapet, hipRect, gableRect, hipRing, steps, group), `pbr(prefix,{color,ns})` (loads `public/campus/hifi/<prefix>-col|nrm|rgh.jpg`), `flat`, `parallaxGlass`, `clearGlass`, `edges`, `wallEdges`, `offsetRing`, `archHead`, `fanMuntins`, `faceZ`, `lodRoot`, `bayTexture`, `shrubCluster`, `strokeText3D` (limited glyphs: no K/Y/X/J/Q/Z/digits — draw signage text to a canvas texture instead). Read the kit source before use. Other kits in `hotspots/lib/` may be imported read-only. Existing reusable textures: `public/campus/hifi/math/*`, `recitation/*` (clay tile), `walc/*`, `stewart/*`, `memorial-mall/*`.
Textures: real photo textures preferred (rectify crops from reference photos for signage/limestone details) plus CC0 PBR sets (ambientCG, Poly Haven) for brick/limestone/slate/roof; record every one in your report's Assets section.

## References
- `python3 tools/alt-core-commons.py <id> "<search>|Category:X" [max] [width]` → `data/raw/alt-academic-core/<id>/NN.jpg` (full) + 640 px copies and `sources.txt` in `reference/alt/<id>/`. Delete irrelevant hits and fix sources.txt.
- Also: Wikipedia, Purdue pages (purdue.edu, facilities, archives e-archives.lib.purdue.edu), Flickr CC, architect pages, news photos. Use `search_web` and `curl -L`. No paywalls/logins/CAPTCHA. Gather many photos: every side + aerial.
- Measure: footprint ring from campus.json, LiDAR height, count floors and bays from photos; bay width = facade length / bay count.

## Shots and comparison
- Viewer: `packages/saltline/demo-alt-core.html?h=<subject>,<neighbour>,…`.
- Shots: `tools/hifi/ft-lock.sh node tools/alt-core-shots.mjs 'name:{"h":"<id>,<nbr>","cam":"x,y,z,tx,ty,tz","fov":60,"size":900}'` (several specs per call ok), or put named poses in `tools/hifi-poses/alt-academic-core-<you>.json` (`{"name": {"h":…,"cam":…,"fov":…,"size":…}}`) and pass the names. Always pass names (no names = render every pose of every teammate). Ports are random, so parallel runs are fine. Output `tools/shots/ac-<name>.png`. ~60 s per call; batch poses.
- Side by side: `uv run -q --with pillow python tools/alt-core-sbs.py out.jpg ref1.jpg shot1.png [ref2 shot2 …]` (auto ≤ 300 KB). Match each reference photo's camera position. At least 3 rounds per building (look, list differences, fix), plus an aerial and a 400 m far view.
- Final shots (≤ 6 per building, JPG ≤ 300 KB) → `docs/alt/shots/academic-core/<id>-*.jpg`.

## Report
`docs/alt/academic-core/<id>.md`: what was built, refs used, measurements, tris near/far, draws, MB, `view`, honest gaps, **Assets** (source URL, author, licence, `needs-clearance` if unknown/restrictive). The lead folds these into `docs/alt/academic-core.md`.

## Clay-tile roofs (session 3)
`hotspots/lib/alt-academic-core-tile.js` (lead-owned, import read-only): `tileBandRect` (hipped band of run R round a flat deck, or a full hip when R >= half the width; per-side `sloped` flags; overlapping rects give the upper envelope of stepped plans), `tileGable`, `tileFace` (any sloped face, barrel-corrugated when `barrel: {P, A, seg}`), `capRoll` (ridge/hip rolls), `spanishTileTexture` (canvas albedo, uv already in texture units, repeat 1). Example: `hovde.js` `roofs()`. Use `barrel: null` + a flat colour for far LOD.
