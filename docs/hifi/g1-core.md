# G1 core — Bell Tower, WALC, Engineering Fountain, Hello Walk / Memorial Mall

Branch `hifi/g1-core` (off `high-fidelity-maps` @ d976982). Team brief: `docs/hifi/BRIEF.md`; contract `docs/hifi-map.md`.

## Status (paused)

Session paused by the owner on 2026-12-01 ~00:13 local, about 20 min into the modelling phase. Nothing has been
screenshot-verified yet; nothing is integrated.

### Done
- Research for the Bell Tower: 12 Wikimedia Commons photos (below), 32 Street View frames under/around the tower
  (`data/raw/streetview/bell-tower/`, gitignored), Google 3D-tiles mesh measurements (top-down raster + ortho side renders).
- Measurement tools (gitignored, in `data/debug/`): `topdown.py` (crop the Google top-down colour/height rasters, run with
  `python3.12`), `side.py` (Blender ortho side renders of `data/google/mall-area.glb`:
  `blender -b -P data/debug/side.py -- data/debug/side/bt 0 0.7 25 26 "-41.1,48.9,138.9,228.9" 1400 4`; needs
  BypassSandbox for Metal). Note: these tools and `data/google/`, `data/raw/streetview/` were copied from the main checkout
  into this worktree and are gitignored, so a fresh session must re-copy them.
- Bell Tower textures generated (`reference/hifi/belltower/make-textures.py` → `packages/saltline/public/campus/hifi/belltower/`):
  `brick.jpg`/`brick-n.jpg` (palette sampled from the shaft photo), `ashlar.jpg`, `stone.jpg`, `pavers.jpg`/`pavers-n.jpg`,
  `plaque.jpg` (rectified from the PD time-capsule photo). Total 816 KB.

### Half-done (file by file)
- `packages/saltline/src/campus/hotspots/belltower.js` — **written in full, never run**. Self-contained (no `G.mats`),
  rotated 48.9° about (0.0, 0.7), heights from the Google mesh: open limestone arcade base (granite plinths, round arch per
  face, groin vault, plaque), brick shaft with corner slots + 3 bands + slot blocks, stepped cornice, clock stage with 4
  canvas dials, live hands (`update()` rewrites them each minute), panel + sloped hood under each dial, belfry (corner
  posts, twin middle posts, 2 arches/face, rail, terracotta soffits), 4 lathe bronze bells in a steel frame, entablature,
  maroon standing-seam pyramid w/ silver seams + hips, finial, 8 m paved plaza with limestone curb, 4 lamp posts, 4
  limestone benches; far LOD (closed prisms) swapped at 250 m, `&far=1` forces it; solids = 4 corner piers + lamps +
  benches. Expect syntax/winding bugs on first run.
- `hotspots/engineering-fountain.js` — delegated to a helper subagent; see `docs/hifi/g1-core-engineering-fountain.md` if
  present (status written by the helper on pause). Reference photos in `reference/hifi/engineering-fountain/`.
- `hotspots/memorial-mall.js` (Hello Walk upgrade) — delegated to a helper subagent; see
  `docs/hifi/g1-core-memorial-mall.md` if present. Reference photos in `reference/hifi/memorial-mall/`.
- `hotspots/walc.js` — **not started**.

### Exact next steps
1. Run `belltower.js` in `demo-hotspot.html?h=belltower` via `tools/saltline-hotspot-shots.mjs` (BypassSandbox), fix
   errors; poses to add to `tools/hifi-poses/g1-core.json`: photo-match of `tour-Bell_Tower.jpg` (aerial from the SW at
   dusk, ~`-60,60,40,0,30,0`), eye level under the arcade, Herzog-style telephoto of the top
   (`-35,20,30,0,40,0`, fov 25), aerial, far (`-400,60,0,0,25,0`). Iterate ≥3 rounds vs `reference/hifi/belltower/`.
2. Check the open questions: limestone-base height (Google mesh says ~8.7–9.1 m, old code had 5.4 m), arch opening size,
   shaft width (mesh profile ~4.6–5.0 m, OSM 5.4 m — used 5.2), whether the plaque sits under the tower or in the plaza.
3. `walc.js`: wrap `buildWalc` / `WALC_SOLIDS` from `src/campus/walc.js` (imports `../facades.js` helpers and
   `public/campus/walk/walc/` textures), add a camera-distance far LOD (old code needs `G.camera`), site details per the
   north-west photo `reference/purdue-photos/walc-news-plant-wilmeth-now2LO.jpg`; references in
   `data/raw/apple-maps-walc/` and `data/raw/streetview/walc/` (main checkout). `tour-WALC.jpg` is an interior — useless.
4. Review helpers' fountain / mall output, merge their md into this file, collect their `ef-` / `mm-` poses.
5. Asset/size check, one `npx -y pnpm@12.18.0 --filter @folktown/saltline build`, final commit + report.
- Also untracked in this worktree but NOT committed: `data/raw/apple-maps-walkthrough/` (1.4 GB, has a `bell-tower/`
  capture set — useful reference, do not commit).

## Measurements (Bell Tower)
- Plan: OSM way/301837711 square, sides 5.4 m, edges at 48.9° / −41.1° to campus +x; centre (0.0, 0.7).
- Heights above plaza (Google mesh side renders): base cornice 9.1, brick bands 15.0 / 21.0 / 27.2, shaft cornice 33.4,
  clock sill 37.3, belfry cornice 43.3, cap apex ~47.1; OSM 48.8 to the finial tip.

## References
| what | URL / path | author | licence |
|---|---|---|---|
| Bell Tower photos (12) | listed with URLs in `reference/hifi/belltower/sources.json` (Commons) | Julian Herzog (CC BY 4.0) ×2, Shocksingularity (CC0), Tstuddud (PD), netbymatt (CC BY-SA 3.0), Two Hearted River (CC BY-SA 3.0), Bohao Zhao (CC BY 3.0), Abhijitsathe (CC BY 3.0), Diego Delso (CC BY-SA 3.0), Huw Williams (PD), time-capsule (PD), Arejay (CC BY-SA 3.0) | as listed |
| Street View under/around the tower | `data/raw/streetview/bell-tower/` (gitignored) | Google / contributors (Evan Nichols, CI Pham …) | reference only |
| Google 3D tiles mesh | `data/google/mall-area.glb` (gitignored) | Google | reference only (measuring) |
| tour photo | `reference/purdue-photos/tour-Bell_Tower.jpg` | Purdue | needs-clearance (reference) |

## Asset ledger (so far)
| asset | path | source URL | author | licence |
|---|---|---|---|---|
| brick + normal | `public/campus/hifi/belltower/brick*.jpg` | generated; palette sampled from `public/campus/walk/tex/bell-shaft.jpg` (https://commons.wikimedia.org/wiki/Category:Purdue_Bell_Tower) | FolkTown (code) / Julian Herzog photo | CC BY 4.0 (derived) |
| limestone ashlar / stone | `public/campus/hifi/belltower/ashlar.jpg`, `stone.jpg` | generated in code | FolkTown | own |
| pavers + normal | `public/campus/hifi/belltower/pavers*.jpg` | generated in code | FolkTown | own |
| time-capsule plaque | `public/campus/hifi/belltower/plaque.jpg` | https://commons.wikimedia.org (Purdue Bell Tower time capsule, see `reference/hifi/belltower/sources.json`) | see sources.json | Public domain |
| clock dial | canvas texture in `belltower.js` | generated in code | FolkTown | own |
