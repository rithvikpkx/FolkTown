# fields-corec: shared notes for helpers (internal)

Team `fields-corec`, worktree `/Users/ojas/Coding/FolkTown/.worktrees/alt-fields-corec`, branch `alt/fields-corec`.
Read first: `docs/alt/BRIEF.md`, `docs/alt/PLAN.md` (follow exactly), then `docs/hifi-map.md` (budgets, kit usage; NOTE Blender is NOT allowed, owner decision).
Quality bar: `docs/hifi/shots/final/walc.jpg`, `docs/hifi/shots/final/third-west.jpg` (look at them).

## Projection (geo.ts; BRIEF is authoritative)
`x = (lon + 86.91406754) * 84666.5`, `z = -(lat - 40.42728706) * 111195.1` (z negative = north).

## Tools already here
- `python3 reference/alt/tools/osm_xz.py near X Z R | get way/ID | grep TEXT` : cached OSM (`data/raw/alt-fields-corec/osm-north.json`, bbox lat 40.424..40.452, lon -86.945..-86.905) in world coords. Overpass mirror that works: `https://overpass.private.coffee/api/interpreter` (send a User-Agent; overpass-api.de is often 429).
- `python3 reference/alt/tools/commons.py search "..." | cat "Category:..." | get <outdir> "File:..."` (polite Commons API, writes sources.txt).
- ESRI aerial (reference only, not a game texture): `https://services.arcgisonline.com/arcgis/rest/services/World_Imagery/MapServer/export?bbox=lon0,lat0,lon1,lat1&bboxSR=4326&imageSR=4326&size=W,H&format=jpg&f=image`.
- Shots: `tools/hifi/ft-lock.sh node tools/saltline-hotspot-shots.mjs 'name:{"h":"<module id>","cam":"x,y,z,tx,ty,tz","fov":60,"size":900}'` -> `tools/shots/hs-name.png` (spawns its own vite, prints tris/draws/solids and console errors). Add `"far":1`? (check the tool for `?far=1` support) for far LOD. Keep poses in `tools/hifi-poses/alt-fields-corec-<part>.json`.
- Always wrap Chrome/vite/build/big Python jobs in `tools/hifi/ft-lock.sh` (shared machine, ~10 agents, 24 GB).
- Python: `uv run --with pillow --with numpy python3 ...`.

## Code
- Modules: `packages/saltline/src/campus/hotspots/<id>.js`, auto-registered by glob. Contract and terrain rules: header of `packages/saltline/src/campus/hifi/hotspots.js`.
- Kit: `hotspots/lib/g5-farwest-kit.js` (`kit(id, mats)` -> face/wall/blk/win/curtain/prism/box/cyl/flatRoof/bar/paths/lamp/shrubs/bench/rack/bollard/finish; far LOD swap; `pbr(name)` ambientCG textures). Helpers `hotspots/lib/common.js`. Canvas textures: `hotspots/lib/g7-extras-kit.js` `canvasTex`. Good examples: `third-west.js`, `walc.js`, `slayter.js` (terrainAware, `G.terrain.footprintBaseY`, `T.flattenPoly`).
- Do not edit kits/libs other teams own; new helpers go in `hotspots/lib/alt-fields-corec-*.js`, data in `hotspots/data/<id>*.json`, textures `public/campus/hifi/<id>/` (<=2048 JPG/WebP).
- Budgets: near <=150k tris per building (<=250k big complexes), far <5k tris, <=~60 draws near, <=12 far. Return `view: {x, z, yaw}`, accurate `solids`, far LOD.
- `G` may be `{}` (demo page): guard `G.terrain?.`. Large/sprawling venues: `terrainAware: true` and place on `G.terrain.heightAt` yourself, flatten pitches with `T.flattenPoly`.

## Process per building
Gather many photos (Purdue sites, purduesports.com facility pages, Commons, Flickr, Mapillary, news), save small JPGs to `reference/alt/<id>/` with `sources.txt` (URL, author, licence or `needs-clearance`). Measure (OSM footprint, LiDAR heights, photo bay counts), build, then at least 3 side-by-side comparison rounds (photo vs same-pose shot), aerial + far (400 m) view, walk-check. Never bypass logins/paywalls/CAPTCHAs/anti-scraping.

## Git discipline (shared worktree)
- Only touch files you own. Commit only your own paths: `git add <paths> && git commit -m "alt/fields-corec: ..." -- <paths>`; retry if `index.lock` exists. Never `git add -A`, never stash/reset/checkout others' files, never push, never merge.
- Do NOT run the full package build or `saltline-check` yourself (the lead does that serially); the shot tool is fine.
- Report: write your section(s) to `docs/alt/fields-corec-<part>.md` (per building: what was built, refs, tris/draws/MB, gaps, Assets list); final JPG shots (<=300 KB, <=6 per building) in `docs/alt/shots/fields-corec/`.
