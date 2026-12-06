# Common brief: `high-fidelity-alternate` teams

> **Superseded (6 December 2026).** This brief ran Ojas's local agent teams on `high-fidelity-alternate`, which is now merged. New agent work follows the swarm protocol (`swarm/README.md` on the `swarm` branch) towards [`docs/final-vision.md`](../final-vision.md). This file is kept for its hotspot and asset notes.

You are one team of several building an alternate, larger, higher-fidelity Purdue campus for FolkTown
(Saltline browser FPS, three.js, Vite). Coordinator: the agent that launched you. Owner: Ojas.
Another developer (Rithvik) is building his own version on `high-fidelity-maps`; the owner will compare
the two at the end. **We are not constrained by merge compatibility with his branch: build the best
result you can**, even if it means rewriting existing modules or systems you own.

## Read first
1. `AGENTS.md` (asset rules) and the extra rules below.
2. `docs/alt/PLAN.md` (the whole plan, map extent, hero list, team ownership).
3. `docs/hifi-map.md` (hotspot module contract, budgets, tools, fidelity bar) and
   `docs/hifi/HANDOFF.md` (how the current build works, URLs, tools).
4. The quality bar: `packages/saltline/src/campus/hotspots/third-west.js` and `walc.js`
   (+ `lib/g1-core-walc.js`). Look at their final shots in `docs/hifi/shots/final/`. Everything a hero
   team ships must be at least this good. Also skim `union.js`, `elliott.js`, `lib/common.js`, `lib/glass.js`,
   `lib/interior-kit.js`.

## Working copy and git
- You work ONLY in your own git worktree: `/Users/ojas/Coding/FolkTown/.worktrees/alt-<team>` on branch
  `alt/<team>` (already created from `high-fidelity-alternate`, deps installed). `cd` there in every command.
  Never touch `/Users/ojas/Coding/FolkTown` itself (the owner's checkout with uncommitted work) or other
  teams' worktrees. Never push, never merge into `high-fidelity-alternate`, never touch `high-fidelity-maps`.
- Commit early and often on `alt/<team>`. When you have a milestone that is visibly better and builds
  cleanly, send the coordinator a short message: `READY alt/<team> <sha>: <one line of what changed>`.
  The coordinator merges it and pushes to the owner's live preview. Keep working after that.
- To pick up other teams' merged work: `git merge high-fidelity-alternate` (the coordinator keeps the
  local branch current). Resolve conflicts in files you own; never rewrite others' files to win a conflict.
- pnpm: `npx -y pnpm@12.18.0` (`install --frozen-lockfile`). Build check:
  `npx -y pnpm@12.18.0 --filter @folktown/saltline build` then `node tools/saltline-check.mjs`
  (also `PAGE='index.html?walk=1' node tools/saltline-check.mjs`). Only one check per worktree at a time.

## Machine etiquette (shared Apple M5 Pro, 24 GB, ~10 agents)
- Wrap every heavy job (Vite dev server, headless Chrome shots, `vite build`, big Python bakes) in
  `tools/hifi/ft-lock.sh <cmd...>` so at most a few run at once. Kill any dev server you start.
- Blender is NOT available and must not be installed (owner decision). Build geometry in three.js /
  JS (as the existing modules do) or with Python (numpy, trimesh, pillow via `uv run --with ...`).
  GLB models downloaded from the web are fine; convert/compress them with `tools/glb-to-web.mjs`
  or gltf-transform (`npx @gltf-transform/cli`).
- Large raw downloads go in `data/raw/alt-<team>/` (gitignored). Commit only what the game needs plus
  small reference JPGs.

## Assets (owner rules, override anything in the repo docs)
- Any freely downloadable asset may be used whatever the licence (models, textures, photos, sounds).
  Do not bypass paywalls, logins, DRM, CAPTCHAs or anti-scraping; do not rip assets from commercial games.
- **Record every external asset** (source URL, author, licence or `unknown`, `needs-clearance` if unknown or
  restrictive) in the "Assets" section of your report `docs/alt/<team>.md`. The coordinator folds these into
  `docs/assets.md`.
- Use as many real photographs per building as you can find (Wikimedia Commons, Purdue news / facilities /
  housing / athletics pages, architect project pages, Flickr, Mapillary, Street View stills if reachable
  without login). Save small working copies in `reference/alt/<id>/` with a `sources.txt`. Use photos for
  measuring and for rectified facade textures; PBR sets from ambientCG / Poly Haven for materials.

## Coordinates and data
- World: origin = Bell Tower centroid (lat 40.42728706, lon -86.91406754); x east, z south, y up, metres.
  Use the `geo.ts` projection that `data/campus.json`, the terrain and all modules use (R = 6371008.8):
  `x = (lon + 86.91406754) * 84666.5`, `z = -(lat - 40.42728706) * 111195.1`.
  (Do NOT use 110574 for z: it is 0.56% short, ~9 m wrong at the airport.)
- Footprints/heights: `data/campus.json` (OSM + LiDAR `heightLidar`) covers lat 40.415–40.440, lon −86.940 to
  −86.905 only. Outside that (airport, far west, far north), fetch OSM yourself from the Overpass API
  (be polite: one bbox query, cache it under `data/raw/alt-<team>/`). Purdue ArcGIS footprints:
  `data/raw/purdue-historic-buildings.geojson`.
- Terrain: `packages/saltline/src/campus/terrain.js` (USGS 3DEP heightfield). The world team is extending it to
  the whole map; the hotspot loader lifts modules onto it. Buildings on slopes must include a plinth / exposed
  basement / stepped base that reaches down to the lowest terrain point under them, so no gaps appear.

## Hotspot modules (building teams)
- One module per building (or tight group) at `packages/saltline/src/campus/hotspots/<id>.js`, contract in
  `docs/hifi-map.md` (+ the terrain/interior extensions documented at the top of
  `packages/saltline/src/campus/hifi/hotspots.js`). Return a `view: {x, z, yaw}` so fast travel (T menu, `?at=<id>`)
  works without editing `viewpoints.json`.
- Your helpers go in `hotspots/lib/alt-<team>-*.js`. You may *read* and *import* existing kits; if you need to change
  an existing kit or module you own (see PLAN ownership), edit it directly; do not edit kits other teams own.
- Data: `hotspots/data/<id>*.json`; textures/models: `packages/saltline/public/campus/hifi/<id>/`.
- Budgets (keep the M1-class 45 fps target with the whole map): near ≤150k tris per building (≤250k for big
  complexes like Ross-Ade), far LOD < 5k tris beyond ~250 m, merge by material, textures ≤2048² (JPG/WebP),
  ≤ ~30 MB of assets per team. Accurate `solids`; doorways stay solid unless an interior exists.
- Fidelity bar: a Purdue student recognises every hero building instantly, from eye level and from the air:
  correct footprint, height, massing, roof form, window rhythm, brick colour and bond, limestone trim, entrances,
  steps, canopies, signage, lamps, and the immediate site (plazas, planters, bike racks, walls, fountains).
- Iterate with `tools/saltline-hotspot-shots.mjs` (poses in `tools/hifi-poses/alt-<team>.json`) and
  `demo-hotspot.html?h=<id>`. Compare side by side with reference photos (`tools/hotspot-sidebyside.py`).
  At least 3 rounds for every hero building. Also check an aerial and a far (400 m) view, and walk it in game
  (`index.html?walk=1&at=<id>`). No console errors.

## Reporting
- Keep `docs/alt/<team>.md` current: per building what was built, references, tris/draws/MB, known gaps,
  and the Assets section. Final comparison shots in `docs/alt/shots/<team>/` (JPG ≤300 KB, ≤6 per building).
- Messages to the coordinator stay short (it is coordinating many teams): READY lines, blocking questions,
  and a final summary (branch, SHA, ids with world centre, tris/MB, honest gaps).
- Work autonomously. Do not stop at a first pass: keep improving until your list meets the bar, then report.
