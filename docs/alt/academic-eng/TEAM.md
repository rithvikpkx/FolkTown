# academic-eng: internal team rules (lead + helpers share ONE worktree)

Worktree: `/Users/ojas/Coding/FolkTown/.worktrees/alt-academic-eng`, branch `alt/academic-eng`. `cd` there in every command.
Read first: `docs/alt/BRIEF.md`, `docs/alt/PLAN.md`, `docs/hifi-map.md`, the top comment of
`packages/saltline/src/campus/hifi/hotspots.js`, and the quality-bar modules `hotspots/third-west.js`, `hotspots/walc.js`
(+ `lib/g1-core-walc.js`), `lib/common.js`, `lib/g7-extras-kit.js` (makeFace / fq / fBox / holey-wall patterns), `lib/glass.js`
(`parallaxGlassMaterial` = window glass with fake rooms; use it for glazing), `env/furniture.js` (MATS / PROTO lamps, racks,
bikes, benches + `buildUnderstory`), `env/trees.js` (`buildWalkTrees`). Final shots for the bar: `docs/hifi/shots/final/{third-west,walc,union}.jpg`.

## File ownership (several agents work in this worktree at the same time)
Each building owner touches ONLY their own files:
- `packages/saltline/src/campus/hotspots/<id>.js` (module), `hotspots/lib/alt-academic-eng-<id>*.js` (helpers),
  `hotspots/data/<id>*.json`, `packages/saltline/public/campus/hifi/<id>/` (textures, ≤2048², JPG/WebP),
  `tools/hifi-poses/alt-academic-eng-<id>.json` (poses), `reference/alt/<id>/` (small JPG refs + `sources.txt`),
  `data/raw/alt-academic-eng/<id>/` (big raw downloads, gitignored), `docs/alt/academic-eng/<id>.md` (your notes/report),
  `docs/alt/shots/academic-eng/<id>-*.jpg` (final comparison shots, ≤300 KB each, ≤6 per building).
- Shared, read-only for helpers: everything else (other modules, kits, tools). If you need a shared change, message the lead.
- Ids: `arms`, `potr`, `bhee` (BHEE + MSEE + the 2 skywalks way/1033674918, way/1033674919), `me`, `phys`, `frny`, `hamp`, `dsai`, `wang`.

## Git (shared index: be careful)
- Commit ONLY your own paths: `git add <your paths> && git commit -m "academic-eng/<id>: ..." -- <your paths>` (the `-- paths` form
  commits just those files even if others have staged things). If `index.lock` exists, wait a few seconds and retry.
- Never `git merge`, `rebase`, `checkout`, `stash`, `reset`, `clean`, `push`, never `git add -A` / `git add .`, never commit others' files.
- Never edit files outside the worktree. Never touch `/Users/ojas/Coding/FolkTown` itself.

## Heavy jobs
- Wrap every Chrome/Vite job in `tools/hifi/ft-lock.sh ...`. Batch several poses into ONE `tools/saltline-hotspot-shots.mjs` call
  (each call starts its own Vite server, ~60-70 s). Shots land in `tools/shots/hs-<name>.png` (gitignored scratch): prefix pose names with your id.
- Do NOT run `vite build` / `tools/saltline-check.mjs` (only the lead runs those, one at a time). Syntax check: `node --check` is not enough for
  ESM imports; the shot run reporting `no errors` + the hud stats is the module check.
- Blender is not available (do not install). Python via `uv run -q --with pillow --with numpy python ...`.

## Workflow per building (hero bar)
1. Photos: `uv run -q --with pillow python tools/alt-academic-eng/commons-fetch.py <id> --cat "Category:<commons category>" --search "<query>"`
   (writes `data/raw/alt-academic-eng/<id>/` + small copies and `sources.txt` in `reference/alt/<id>/`). Also Purdue news/engineering pages,
   architect pages, Flickr, Mapillary etc. via `search_web` + `curl` (no logins / paywalls / CAPTCHAs). Aim for all four sides + aerial,
   and recent (2023-2026) photos for buildings that changed. Record every source (URL, author, licence or `unknown`).
2. Measure: footprint from `data/campus.json` (OSM `outer`, `heightLidar`) and `data/raw/purdue-historic-buildings.geojson`; floor count,
   floor-to-floor, bay widths, window sizes from photos (scale from doors ~2.1 m, brick courses, storeys). Write the numbers in your notes.
3. Build in code (three.js, merged by material via `Buf`), world coordinates, y=0 at grade. Real textures where possible (rectified facade
   crops from photos, ambientCG/Poly Haven PBR, or careful canvas textures matched to photo colours: brick colour + bond, limestone,
   precast, glass tint, mullion rhythm). Massing, roof form, parapets, rooftop mechanical penthouses, window rhythm, entrances (doors,
   canopies, steps, ramps, railings), signage (building name letters as on the real building), lamps, site work (walks meeting the
   campus paths in `data/campus.json`, planters, bike racks with bikes, benches, trees). Terrain: the loader lifts the module to
   `terrain.footprintBaseY`; add a plinth/base course reaching ~1 m below y=0 so slopes never show a gap.
4. Return `{ id, group, solids, update, stats, view: {x, z, yaw}, clear? }`. `solids` = accurate footprint polygons (doorways solid);
   `view` = a nice eye-level fast-travel pose (yaw radians; check how other modules / `campus/hifi/viewpoints.js` interpret yaw).
   Far LOD < 5k tris beyond ~250 m (`lodPump` from g7-extras-kit or the walc pattern). Budgets: near ≤150k tris, ≤60 draws, far ≤12 draws.
5. Compare: poses in `tools/hifi-poses/alt-academic-eng-<id>.json` matching your reference photos (+ one aerial, one 400 m far view);
   make side-by-sides (PIL: ref left, render right) and LOOK at them critically. At least 3 improvement rounds per building. Fix what
   differs (proportions first, then rhythm, colour, detail).
6. Notes in `docs/alt/academic-eng/<id>.md`: what was built, measurements, references, tris/draws/MB, honest gaps, and an **Assets**
   list (every external photo/texture/model: URL, author, licence or unknown, `needs-clearance` if unknown/restrictive).
   Copy ≤6 final side-by-sides per building to `docs/alt/shots/academic-eng/` (JPG ≤300 KB).
7. Commit after each round. Tell the lead (send_message) when a building reaches the bar: `<id> at bar <sha>: <one line>`.

## Projection (coordinator correction 2026-12-01)
If you convert lat/lon yourself use geo.ts: origin lat 40.42728706, lon -86.91406754; x = (lon + 86.91406754) * 84666.5,
z = -(lat - 40.42728706) * 111195.1 (BRIEF.md's 110574 was wrong). `data/campus.json` is already in this frame.
