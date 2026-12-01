## Common brief for every high-fidelity building team

Repo: FolkTown (Saltline browser FPS, three.js r180, Vite), Purdue campus map. You are in your own
working copy of the repo (a shared-repo checkout). Main checkout (read-only reference for gitignored
data) is `/Users/rithvikpraveenkumar/Codebox/Repos/FolkTown`.

**Read first:** `AGENTS.md` (asset rules — any freely downloadable asset may be used; ledger every
asset with source URL/author/licence, `needs-clearance` if unknown; no paywall/login/DRM/anti-bot
bypass; no ripping from commercial games), `docs/hifi-map.md` (THE CONTRACT: hotspot module API,
budgets, tools, fidelity bar), and the existing hotspots `packages/saltline/src/campus/hotspots/union.js`,
`elliott.js`, `memorial-mall.js`, `lib/common.js` for style and helpers. Also skim
`docs/build-status.md` for history and lessons.

**Setup:**
1. `git checkout -b hifi/<GROUP> high-fidelity-maps` (git writes and network need BypassSandbox: true;
   try sandboxed first for everything else).
2. `npx -y pnpm@12.18.0 install --frozen-lockfile` (needs network → BypassSandbox).
3. Gitignored data is NOT in your copy: read it from the main checkout, e.g.
   `/Users/rithvikpraveenkumar/Codebox/Repos/FolkTown/data/google/`, `.../data/raw/streetview/`,
   `.../data/raw/streetview-tiles/`. `data/campus.json` is tracked and present. If you need API keys,
   copy `.env.local` from the main checkout — never print or commit it; keep paid Google calls to a
   few dozen at most.
4. The screenshot tool (`node tools/saltline-hotspot-shots.mjs ...`) starts Vite + headless Chrome and
   must run with BypassSandbox: true. The machine is a 16 GB M1 shared by 8 teams: run screenshot
   batches one at a time, kill any dev servers you start, avoid `vite build` more than needed.

**Reference photos** (the owner's folder; the buildings to build are exactly those with photos):
`reference/desktop-campus-map/Research/exterior-references/` (+ `manifest.json`, `README.md`), and the
research notes in `reference/desktop-campus-map/` (`CAMPUS_HANDOFF.md`, `PURDUE_3D_CAMPUS_AGENT_REPORT.md`).
Several folder photos are interiors — then the exterior must come from web references. Find MANY more
photos per building online (Wikimedia Commons, Purdue news/facilities/architecture pages, Flickr CC,
architect project pages, Mapillary). Save small working copies under `reference/hifi/<id>/`.

**Deliverable quality:** "fully high quality, high fidelity, super detailed". A Purdue student should
recognise each building instantly at eye level and from the air: correct footprint (OSM/ArcGIS),
height (LiDAR `heightLidar` in `data/campus.json`, cross-check with floor counts), roof form, window
rhythm and proportions, brick colour/bond, limestone trim, entrances, steps, canopies, signage, lamps
and the immediate site (plazas, planters, walls, fountains). Use real textures (photo-rectified facade
textures, ambientCG / Poly Haven PBR) and real models where they exist; procedural geometry only where
nothing exists. Respect the budgets in the contract (near LOD + cheap far LOD, merged by material,
≤2K textures, ≤~20 MB assets for your group). Accurate collision `solids`.

**Iterate:** render matching poses with `tools/saltline-hotspot-shots.mjs` (poses in
`tools/hifi-poses/<GROUP>.json`), look at them next to the reference photos, fix, repeat — at least 3
rounds per building, more for hero buildings. Also check an aerial shot and a far-LOD shot (`&far=1`
if you implement that query flag, or a camera 400 m away). No console errors.

**Finish:**
- Ledger + report in `docs/hifi/<GROUP>.md` (what was built per building, references with URLs,
  asset table `| asset | path | source URL | author | licence |`, tris/draws/MB, known gaps).
- Keep final comparison screenshots for each building in `docs/hifi/shots/<GROUP>/` (JPG, ≤300 KB each,
  ≤ 6 per building) — the owner reviews these.
- Run `npx -y pnpm@12.18.0 --filter @folktown/saltline build` once at the end to make sure it builds.
- Commit everything on `hifi/<GROUP>` (do NOT push, do NOT merge into high-fidelity-maps/mvp/main;
  the coordinator merges). Only touch files you own (your hotspot modules, `hotspots/data/<id>*`,
  `hotspots/lib/<GROUP>-*.js`, `public/campus/hifi/<id>/`, `reference/hifi/<id>/`, `docs/hifi/<GROUP>*`,
  `tools/hifi-poses/<GROUP>.json`). If you truly need a change to a shared file, keep it minimal and
  call it out in your final message.
- Final message to the coordinator: branch name, commit SHA, list of hotspot ids with world centre,
  tris/MB, and known gaps. Be honest about what falls short.

Work autonomously and thoroughly; do not stop at a first pass. Aim to finish within roughly 2–3 hours
of wall time.
