# G1 core — Bell Tower, WALC, Engineering Fountain, Hello Walk / Memorial Mall

Branch `hifi/g1-core` (off `high-fidelity-maps` @ d976982). Team brief: `docs/hifi/BRIEF.md`; contract `docs/hifi-map.md`.
Per-hotspot detail written by the helpers: [`g1-core-engineering-fountain.md`](g1-core-engineering-fountain.md),
[`g1-core-memorial-mall.md`](g1-core-memorial-mall.md). Final shots: `docs/hifi/shots/g1-core/` (`bt-*`, `walc-*`, `ef-*`, `mm-*`).
Poses: `tools/hifi-poses/g1-core.json` (bt-*, walc-*), `g1-core-ef.json`, `g1-core-mm.json`.

## Built

| id | world centre (x, z) | near tris / draws | far tris / draws | solids | own assets | fast-travel view (eye, look-at) |
|---|---|---|---|---|---|---|
| `belltower` | (0.0, 0.7), faces at 48.9° | ~8.0k / 20 | 216 / 8 (>250 m, `?far=1`) | 15 | 0.95 MB (`public/campus/hifi/belltower/`) | (14, 1.7, 22) → (0, 24, 0.7) |
| `walc` | (71.0, -11.5) plan centre (contract table: 70, -2) | ~130k / 38 (building 48k, grasses 67k) + walk trees | 104 / 4 (>250 m, `?far=1`); mid 140–250 m: 8.2k | 59 | 0.41 MB (`public/campus/hifi/walc/`) + 1.2 MB reused `public/campus/walk/walc/` | (27, 1.7, -5) → (48, 8, -8) |
| `engineering-fountain` | (23.83, -150.88) | 32.7k (+6k spray points) / 18 | 1,394 / 6 | 25 | 0.45 MB | (23.0, 1.7, -136.0) → (23.8, 5.0, -150.9) |
| `memorial-mall` | ≈(-20, 258), BOX [-110,70,120,400] | ~76k / 30 (+147 shared trees) | 679 / 4 | 255 | 1.1 MB | (-53.0, 1.7, 251.9) → (0, 1.5, 251.9) |

### `belltower` (hero; 6 render-vs-photo rounds)
`packages/saltline/src/campus/hotspots/belltower.js`, self-contained (no `G.mats`). Plan from OSM way/301837711 (5.4 m
square, rotated 48.9°), heights from the Google 3D-tiles mesh (ortho side renders), then corrected against Julian
Herzog's 2016 telephoto photos and Diego Delso's dd16 full-height photo:
- open Indiana-limestone arcade base (rusticated piers on dark granite plinths, one round arch per face, groin vault,
  time-capsule plaque), brick shaft with the corner slots, 3 limestone bands, stepped cornice;
- clock stage with 4 canvas Roman dials and live hands (`update()`), panel + sloped hood under each dial;
- open belfry: corner posts, twin middle posts, two semicircular arches per face, two projecting beam levels,
  terracotta soffits, the four Heavilon bells (lathe, bronze) on headstocks + hangers;
- chunky entablature (42.0–43.2 m), maroon standing-seam pyramid with silver seams/hips, silver finial to 48.8 m;
- 8 m paved plaza, curb, 4 lamp posts, 4 benches. Far LOD: closed prisms with the belfry read as dark slots.
- Rounds: r1 first run/fixes → r2 brick/stone textures → r3 dd16 proportions → r4 belfry height, thin beams, cap colour
  → r5 bells were silently missing (a `translate`/`push` had been swallowed by a comment) — fixed → r6 entablature
  thickened, cap apex back to the mesh value 47.15, limestone brightened (colour > 1) to the near-white of the photos.
  Shots: `bt-herzog-vs-photo.jpg` (render | Herzog 2016), `bt-tour-vs-photo.jpg` (render | Purdue tour aerial), `bt-eye.jpg`, `bt-arcade.jpg`,
  `bt-aerial.jpg`, `bt-far.jpg`.

### `walc` (hero; building = walc-hifi v7, 3 site rounds here)
`hotspots/walc.js` + `hotspots/lib/g1-core-walc.js` (g1-core copy of `src/campus/walc.js` = branch `walc-hifi` fcb5cfd,
already measured from the Google mesh plan, Apple Maps rectified facades and the 2018 Purdue photo; import path fixed,
`G.camera` dependency removed; the original module is untouched). This hotspot adds:
- the west plaza from the Google colour top-down: light rose concrete pavers x 22.8–44, concrete bands on every colonnade
  pier line (pitch 5.086 m) and every 11.05 m beyond, two wide cross walks, planting strip along the bike path
  (x 19.7–22.8) with grasses/shrubs, two curved limestone seat-wall beds in front of the colonnade, six honey locusts
  in raised beds at x ≈ 31, two long beds south, limestone bench blocks on the band ends, Purdue lamp posts (instanced),
  bike racks + bikes; north grass bed and NW limestone planters (2018 photo);
- 3-level LOD around (71, -11.5): < 140 m full; 140–250 m roofs + the module's textured far boxes + paving; > 250 m (or
  `?far=1`) a 104-tri massing. Returns `floor: walcFloor` (colonnade deck at 0.24 m) besides the contract fields.
- Rounds: r1 first run (no errors; 68 draws, 194k tris) → r2 pavers lightened/desaturated to the Apple aerial colour,
  trees enlarged to the ~8 m crowns of the aerials, NW photo pose matched, draw count fixed (empty instanced meshes
  skipped) → r3 grasses thinned (194k → 169k tris) → r4 grasses thinned again per coordinator (169k → 130k;
  planter/bed spacing ~doubled, middle NW planter left bare). Shots: `walc-nw-vs-photo.jpg` (render | 2018 Purdue photo),
  `walc-colonnade.jpg`, `walc-plaza.jpg`, `walc-aerial.jpg`, `walc-south.jpg`, `walc-far.jpg`.

### `engineering-fountain`, `memorial-mall`
See the helper files linked above (built sections, numbers, gaps, ledgers).

## Integration notes
- `walk.js` (`?walk=1`) still builds `buildWalc` + `buildPlaza` (incl. `belltower_base_surround`) + plaza trees itself;
  when the `walc` / `belltower` hotspots are loaded those must be skipped (double geometry otherwise).
- `walc` near budget: ~130k (≤ 150k); about half the triangles are shared-builder grass clumps (`env/furniture.js`
  `buildUnderstory`).
- Shared file touched: `packages/saltline/src/campus/env/trees.js` line 177, `sx: t.sx ?? (old hash)` — additive, lets
  memorial-mall pass narrow pear crowns (coordinator-approved). Nothing else shared was edited; hotspots import
  `env/furniture.js`, `env/trees.js`, `facades.js`, `lib/common.js` read-only.

## Honest gaps
- Bell Tower: widths from the top-down raster + OSM (± 0.1 m); base details from night Street View; bells are generic
  lathe profiles; dial numerals are a canvas font; limestone shade depends on the scene lighting (tuned in the demo).
- WALC: plaza layout from top-down approximations (± 0.5 m); north/east site inferred; bike path x 17–19.7 not modelled
  (belongs to the ground layer); trees use the shared walk-tree builder (map-wide season, default autumn); north face of
  the building is still the walc-hifi layout (2018 photo, partly mirrored).
- Fountain / Hello Walk: see helper files.

## Measurements (Bell Tower)
- Plan: OSM way/301837711 square, sides 5.4 m, edges at 48.9° / −41.1° to campus +x; centre (0.0, 0.7).
- Heights above plaza (Google mesh side renders): base cornice 9.1, brick bands 15.0 / 21.0 / 27.2, shaft cornice 33.4,
  clock sill 37.3, belfry cornice 43.3, cap apex ~47.1; OSM 48.8 to the finial tip. Photo-match rounds: belfry posts
  37.55–41.3, arches to 42.0, entablature 42.0–43.2, apex 47.15.

## References
| what | URL / path | author | licence |
|---|---|---|---|
| Bell Tower photos (12) | listed with URLs in `reference/hifi/belltower/sources.json` (Commons) | Julian Herzog (CC BY 4.0) ×2, Shocksingularity (CC0), Tstuddud (PD), netbymatt (CC BY-SA 3.0), Two Hearted River (CC BY-SA 3.0), Bohao Zhao (CC BY 3.0), Abhijitsathe (CC BY 3.0), Diego Delso (CC BY-SA 3.0), Huw Williams (PD), time-capsule (PD), Arejay (CC BY-SA 3.0) | as listed |
| Street View under/around the tower and WALC | `data/raw/streetview/{bell-tower,walc}/` (gitignored, main checkout) | Google / contributors | reference only, needs-clearance |
| Google 3D tiles mesh + top-down rasters | `data/google/` (gitignored) | Google | reference only (measuring), needs-clearance |
| Apple Maps WALC frames | `data/raw/apple-maps-walc/`, `data/raw/apple-maps-walkthrough/walc/` (not shipped, not committed) | Apple and imagery providers | needs-clearance (reference only) |
| WALC north-west photo | `reference/purdue-photos/walc-news-plant-wilmeth-now2LO.jpg` (also in `walc-nw-vs-photo.jpg`) | Purdue Today 2018 | needs-clearance |
| tour photos | `reference/purdue-photos/tour-Bell_Tower.jpg`, `tour-WALC.jpg` | Purdue | needs-clearance (reference) |

## Asset ledger
| asset | path | source URL | author | licence |
|---|---|---|---|---|
| brick + normal | `public/campus/hifi/belltower/brick*.jpg` | generated; palette sampled from `public/campus/walk/tex/bell-shaft.jpg` (https://commons.wikimedia.org/wiki/Category:Purdue_Bell_Tower) | FolkTown (code) / Julian Herzog photo | CC BY 4.0 (derived) |
| limestone ashlar / rusticated ashlar + normal / stone | `public/campus/hifi/belltower/ashlar*.jpg`, `stone.jpg` | generated in code (`reference/hifi/belltower/make-textures.py`) | FolkTown | own |
| pavers + normal | `public/campus/hifi/belltower/pavers*.jpg` | generated in code | FolkTown | own |
| time-capsule plaque | `public/campus/hifi/belltower/plaque.jpg` | https://commons.wikimedia.org/wiki/File:Purdue_BellTowerTimeCapsule.jpg | see sources.json | Public domain |
| clock dial | canvas texture in `belltower.js` | generated in code | FolkTown | own |
| WALC plaza pavers + normal, concrete, mulch | `public/campus/hifi/walc/*.jpg` | generated in code (`reference/hifi/walc/make-textures.py`); colours read off the Google top-down / Apple aerials (numbers only) | FolkTown | own |
| WALC building textures (reused) | `public/campus/walk/walc/*` | already logged in `docs/assets.md` § walc-hifi | — | as logged |
| lamps, racks, bikes, grasses, trees (reused) | `env/furniture.js`, `env/trees.js` (code) | — | FolkTown | own |
| Fountain / Hello Walk assets | see helper files | | | |
