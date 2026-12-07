# FolkTown Cloud Producer & Local GPU Handoff (`cloud/hifi-v2`)

> **Superseded (6 December 2026).** The cloud-producer / local-GPU split described here was replaced by the agent swarm: one shared task queue on the `swarm` branch (`swarm/README.md`), a standing GPU verifier on an M1, and [`docs/final-vision.md`](final-vision.md) as the goal. Kept for history.

**Updated:** 2026-12-01  
**Base branch:** `origin/cloud/hifi-v2` (seeded from `high-fidelity-maps` after Workstream 0 licensing strip)  
**Production / GPU-verified branch:** `origin/high-fidelity-maps` (only fast-forwarded after Local M1 Air Metal GPU verification)

---

## 1. Architecture: Non-Blocking Cloud Producer vs. Local M1 GPU Validator

All research, LiDAR DEM baking, GLB rigging, UI/minimap/bots/weapons code, shaders, 360° exterior upgrades, and walkable interiors are built **100% in Cloud Remote Agent sessions** with **zero dependency on the owner's M1 Air GPU**.

| Rule | Cloud Remote Agents (`agy --remote-agent`) | Local M1 Air GPU Sessions |
|---|---|---|
| **Branches** | Work on `origin/cloud/<track>`, merge into `origin/cloud/hifi-v2` | Read `origin/cloud/hifi-v2`; promote certified SHAs to `origin/high-fidelity-maps` |
| **Status files** | Only edit `docs/cloud-status.md` (never `docs/gpu-*`) | Only edit `docs/gpu-verify-report.md` and `docs/gpu-feedback.md` (on `origin/local/gpu-feedback`) |
| **Blocking** | **Never wait for Local GPU.** Pass CPU gate (`pnpm verify:cloud`) and keep moving | Run anytime asynchronously (`pnpm verify:gpu` with `--use-angle=metal`) |
| **Assets** | Read `AGENTS.md`: any freely downloadable asset is allowed; **do not** track asset licences in repo files; never bypass paywalls/logins/DRM/CAPTCHAs | Visual inspection, render-vs-photo strips, and real M1 45 fps benchmarking |

---

## 2. Model Allocation Across Remote Agents

| Track / Branch | Assigned Model | Scope |
|---|---|---|
| **Wave 1A:** `cloud/refinement` | `claude-opus-5-5-high` | De-Saltlinify UI/dialogue, Purdue Gold/Obsidian HUD, live `minimap.js` (`M` zoom), `'bot'` humanoid NPC + `Enemies: Bots \| Machines \| Off` toggle (preserving `'hound'` & `'gull'`), multi-part 2K PBR weapons + fixed `hands.js` / `models.js` reload/bolt/slide/ADS math |
| **Wave 1B-East:** `cloud/research-ext-east` | `gemini-4-neon-high` | 360° N/S/E/W street-level exterior photo packs (`<=1600px` JPG) + `style-sheet.md` delta specs for 14 Core/East/South hotspots (`belltower`, `walc`, `engineering-fountain`, `memorial-mall`, `elliott`, `union`, `stewart`, `hicks`, `loeb-fountain`, `math`, `recitation`, `lawson`, `cl50`, `armory`) |
| **Wave 1B-West:** `cloud/research-ext-west` | `gemini-4-carbon-high` | 360° N/S/E/W street-level exterior photo packs (`<=1600px` JPG) + `style-sheet.md` delta specs for 19 West/North/Extras hotspots (`bcc`, `bechtel`, `hagle`, `honors`, `krach`, `cordova`, `tss`, `wiley`, `windsor`, `slayter`, `stadium-mall`, `mackey`, `cary-quad`, `third-west`, `props-*`) |
| **Wave 1C:** `cloud/research-int` | `gemini-4-neon-high` | Public floorplans, architectural sections, wayfinding maps, interior photos, and exact world `(x,z)` dimensional `layout-spec.md` blueprints in `reference/hifi-v2/interiors/<id>/` for the 6 flagships (`walc`, `union`, `stewart-hicks`, `bechtel`, `mackey`, `armory`) + secondary lobbies |
| **Wave 1D:** `cloud/core-engine` | `claude-opus-5-5-high` | `tools/cloud-check.mjs` CPU validator, USGS 3DEP public AWS S3 LiDAR `bake-terrain.py` -> `terrain-rg16.png` + `terrain.js` + `ground.js` displaced mesh + `mats.js` `Kn.terrain` physics + building skirts, unified HDRI `sky.js` on `/` & `?walk=1` (no 50% milky desaturation) + `probes.js` 5 `CubeCamera` PMREM probes + `lib/glass.js` (parallax 3D room & clear Fresnel glass), `hotspots.js` doorway/slab/stair/light contract + `lib/interior-kit.js` |
| **Wave 1 Merge & Wave 2 Fan-Out:** `cloud/hifi-v2` | `gemini-4-carbon-high` + `claude-opus-5-5-high` + `gemini-4-neon-high` | Merge Wave 1 branches into `origin/cloud/hifi-v2`, run `pnpm verify:cloud`, then fan out **Wave 2A** (`cloud/ext-g1..g7` on `gemini-4-carbon-high` for 26 non-flagship 360° exteriors) and **Wave 2B** (`cloud/flagship-*` on `claude-opus-5-5-high` & `gemini-4-neon-high` for the 6 flagship exteriors + seamless walk-in interiors) |

---

## 3. Strict File Ownership Boundaries (Wave 1 — Zero Merge Conflicts)

- **`cloud/refinement` ONLY touches:**
  - `packages/saltline/index.html`
  - `packages/saltline/src/game/{hud,loop,minimap,enemies,hands,weapon,audio}.js`
  - `packages/saltline/src/modes/index.js`
  - `packages/saltline/src/weapons/{models.js,weapons.json}`
  - `packages/saltline/public/models/`
- **`cloud/research-ext-east` ONLY touches:**
  - `reference/hifi-v2/exteriors/{belltower,walc,engineering-fountain,memorial-mall,elliott,union,stewart,hicks,loeb-fountain,math,recitation,lawson,cl50,armory}/`
- **`cloud/research-ext-west` ONLY touches:**
  - `reference/hifi-v2/exteriors/{bcc,bechtel,hagle,honors,krach,cordova,tss,wiley,windsor,slayter,stadium-mall,mackey,cary-quad,third-west,props-statue,props-drum,props-diversity-tree,props-police,props-citybus}/`
- **`cloud/research-int` ONLY touches:**
  - `reference/hifi-v2/interiors/`
- **`cloud/core-engine` ONLY touches:**
  - `tools/cloud-check.mjs`, `tools/chrome.mjs`, root `package.json` (`verify:cloud` script)
  - `packages/map-tools/src/bake-terrain.py`
  - `packages/saltline/public/campus/hifi/terrain*`
  - `packages/saltline/src/campus/{terrain,ground,vegetation,facades,region,walk}.js`
  - `packages/saltline/src/campus/env/{sky,roofs}.js`
  - `packages/saltline/src/campus/hifi/{index,farlayer,street,hotspots,viewpoints,arena,prewarm,probes}.js`
  - `packages/saltline/src/campus/hotspots/lib/{glass,interior-kit}.js`
  - `packages/saltline/src/game/mats.js` (lines ~2205–2383 `Kn.terrain` heightfield hooks) & `packages/saltline/src/game/common.js` (`Kn.terrain = null`)

---

## 4. Detailed Wave Specifications

### Wave 1A (`cloud/refinement` — `claude-opus-5-5-high`)
1. **De-Saltlinify UI & Dialogue:** Remove `Vu` (`"Dispatch to you..."`, `"Overseer"`, `"three beacons"`, `"Drones fly..."`, `"shuttle"`) radio triggers in `hud.js`/`loop.js`; hide `.h-relays` when `relays.length === 0`; remove `legacy-v8` (`oT`/`rT`/`aT`) and `.m-callout`; update title note from `"The Mall is a stand-in..."` to `"Purdue West Lafayette · 1.8 × 1.25 km Campus · Press [T] to Fast Travel"`; replace `"PORT AUTHORITY — BERTH 4"` gun stamps in `weapon.js`. Style HUD in Boilermaker Gold (`#CFB991`) & Obsidian (`#0B0A09`) with always-visible HP bar, clean `YOU · [M4A1] · BOT 04` (+ `HEADSHOT`) kill feed, and cohesive match score + arena banner.
2. **Live HUD Minimap (`packages/saltline/src/game/minimap.js`):** Bake offscreen static layer (roads, walkways, water, OSM buildings, 33 hotspot footprints in Boilermaker Gold `#cfb991` with short codes); draw rotating `176×176` HUD radar per frame (player chevron + FOV cone, rotating `N` badge, active arena ring, friendly/hostile dots); `M` key cycles `140 m` -> `340 m` -> `460×460` north-up campus tactical map.
3. **Humanoid Tactical Bots + Dogs/Drones Toggle (`enemies.js`, `modes/index.js`, `hud.js`):** Preserve `'hound'` and `'gull'` 100% intact! Add `enemies: "bots" | "machines" | "off"` (`?enemies=`, default `"bots"`, selector on Title & Settings). Implement `'bot'` (`~1.78 m` rigged tactical operator GLB or articulated humanoid `Oh` `SkinnedMesh` with helmet/vest/carbine, distinct head vs body hitboxes with headshot multiplier, rifle burst + world gunshot sound, zero servo loops).
4. **Weapons & Reload/ADS Fix (`weapons/*`, `hands.js`):** Build/pack high-detail 2K PBR `m4a1_tactical.glb` & `pistol_tactical.glb` (`public/models/weapons/`, leaving `public/models/lab/*` intact) with separated `Magazine`, `ChargingHandle`/`Bolt`, `Slide`, `Trigger` meshes and `loc_grip`, `loc_fore`, `loc_mag`, `loc_bolt`, `loc_sight`, `loc_muzzle`, `loc_eject` empties (via `@gltf-transform/core`; not Blender, which is no longer used (owner decision, Ojas, 7 December 2026; see `AGENTS.md`)). Expose `boltGroup` on rifle (`D`) and `magGroup` + `slideGroup` on pistol (`me`) in `hands.js`; set `magGroup` pivot + rest vector `u`/`f` to `loc_mag` so magazines drop/insert straight without swinging in broken arcs; hook bolt/slide reciprocation + lock-back; align RMB ADS dead-center through `loc_sight` on both rifle and pistol.

### Wave 1B (`cloud/research-ext-east` & `cloud/research-ext-west`)
- Search Wikimedia Commons API, Purdue Facilities/Tour/News pages, and architect project portfolios (BSA LifeStructures, SCB, Perkins&Will, Workshop Architects, etc.) to download 4–8 street-level N/S/E/W photos (`<=1600px` JPEG, verified valid images `>10 KB`) per hotspot into `reference/hifi-v2/exteriors/<id>/`.
- Write `reference/hifi-v2/exteriors/<id>/style-sheet.md` comparing `docs/hifi/shots/final/<id>.jpg` against real ground-level photos: exact N/S/E/W bay counts, masonry/trim, doorway locations, colonnade soffits, signage, and top 3–6 geometry upgrades.

### Wave 1C (`cloud/research-int`)
- Inspect existing interior photos in `reference/desktop-campus-map/Research/exterior-references/` & `reference/purdue-photos/` plus web floorplans/evacuation diagrams/architectural sections.
- Save reference images/diagrams and write exact world `(x,z)` `layout-spec.md` blueprints (cross-referenced against `data/zones/hifi-campus.json` and `packages/saltline/src/campus/hotspots/<id>.js`) in `reference/hifi-v2/interiors/<id>/` for the **6 flagships**: `walc`, `union`, `stewart-hicks`, `bechtel`, `mackey`, and `armory` (+ summary packs for `krach`, `cl50`, `lawson`, `elliott`, `cordova`, `honors`).

### Wave 1D (`cloud/core-engine` — `claude-opus-5-5-high`)
1. **CPU Cloud Gate (`tools/cloud-check.mjs`):** Pure Node.js scene-graph + Moller-Trumbore raycast + terrain/capsule walkability + weapon GLB validator (`npx -y pnpm@12.18.0 verify:cloud`).
2. **USGS 3DEP Bare-Earth LiDAR Elevation (`packages/map-tools/src/bake-terrain.py`):** Stream class-2 ground returns from public AWS S3 (`https://usgs-lidar-public.s3.amazonaws.com/IN_Statewide_Opt2_B2_2017/`, EPT hierarchy depth <= 5, zero API keys), smooth roads/aprons, zero `(0, 1)` Bell Tower datum, emit `public/campus/hifi/terrain-rg16.png` + `terrain.json` capturing Slayter Hill bowl/ridge, Boilermaker Statue slope, and Mall-to-PMU grade. Add `terrain.js`, displace `ground.js` mesh + normals, place grass/trees/street/massing/hotspots/viewpoints/spawns on `terrain.heightAt(x,z)` with `2 m` foundation skirts, and hook `Kn.terrain` into `mats.js` (`groundHeight`, `moveCapsule`, `raycast`) + `walk.js`.
3. **Lighting, Campus Probes & Glass (`env/sky.js`, `hifi/probes.js`, `lib/glass.js`):** Enable HDRI `sky.js` on **both `/` and `?walk=1`** for `hifi-campus` (remove the 50% milky desaturation line in `sky.js` and disable harbour sheet lightning), capture 5 localized `CubeCamera` -> `PMREMGenerator` campus probes at load, and export `parallaxGlassMaterial` (Fresnel + ray-cast 3D interior rooms) and `clearArchGlassMaterial` (double-sided see-through Fresnel glazing for enterable buildings).
4. **Interior Physics & Kit (`hifi/hotspots.js`, `lib/interior-kit.js`):** Support `boxes` (`G.physics.addBox` slabs, ceilings, `<=0.24 m` stair steps), `interiorBoxes` (dynamically feeding `level.interiorBoxes[0]` when player enters), distance-culled `lights`, `navPortals`, and auto-derived `floor(x,z)` in walk mode; build `interior-kit.js` (`wallWithOpenings`, `slab`, `stairs`, ceilings, tables, bookshelves, benches, bleachers).

### Wave 2 (`cloud/ext-g1..g7` & `cloud/flagship-*`, branched off merged Wave 1 `origin/cloud/hifi-v2`)
- **Wave 2A (26 Non-Flagship Hotspots):** Upgrade street-level entrances, trim, signage, rear/side elevations, `parallaxGlassMaterial`, and terrain steps across all 26 non-flagship hotspots using `reference/hifi-v2/exteriors/<id>/style-sheet.md`.
- **Wave 2B (6 Flagship Modules — `walc`, `union`, `stewart`+`hicks`, `bechtel`, `mackey`, `armory`):** One subagent per flagship upgrades both its 360° street-level exterior entrances and its seamless walk-in interior (`interior-kit.js` + `clearArchGlassMaterial`), verified via `node tools/cloud-check.mjs` capsule doorway & stair walk-in simulation.

---

## 5. Pure-CPU Wave Tracker (`high-fidelity-maps`)

| Wave / Track | Branch | Model | Status | Commit SHA | Notes |
|---|---|---|---|---|---|
| Workstream 0 | `high-fidelity-maps` | `gemini-4-carbon-high` | `done` | `a747c15` | Stripped legacy licence-ledger tracking across 38 files |
| Wave 1D Core Engine | `cpu/core-engine` | `claude-opus-5-5-high` | `done` | `9af6a97` | USGS 3DEP LiDAR DEM, HDRI Sky/Probes/Glass, Interior Physics & Kit, `cpu-check.mjs`, deferred `gpu-verify.mjs` |
| Wave 1A Refinement | `cpu/refinement` | `claude-opus-5-5-high` | `done` | `9fbd80a` | Purdue Gold/Obsidian HUD, `minimap.js` (`M`), `'bot'` NPC + Machines toggle, 2K PBR weapons & fixed reloads/ADS |
| Wave 1B-East + 1B-West + 1C Research | `high-fidelity-maps` | `gemini-4-neon-high` + `gemini-4-carbon-high` | `done` | `184df20` | 230 street-level exterior photos + 33 `style-sheet.md` specs + 64 interior CAD/photo refs + 6 flagship `layout-spec.md` blueprints |
| Hollow Massing Fix | `high-fidelity-maps` | `claude-opus-5-5-high` | `done` | `5843006` | Ensure enterable hollow shells (`interiorBoxes`/`footprints`/`replaces`) suppress solid OSM massing blocks |
| Wave 2 Shard 4 (G4 West) | `cpu/w2-4-west` | `gemini-4-neon-high` | `done` | `25b2862` | `bechtel` (360° + walk-in High Bay & mezzanine), `bcc`, `hagle`, `honors` |
| Wave 2 Shard 3 (G3 Southwest) | `cpu/w2-3-sw` | `gemini-4-neon-high` | `done` | `4002920` | `armory` (360° + walk-in Drill Hall & ROTC gallery), `math`, `recitation`, `lawson`, `cl50` |
| Wave 2 Shard 5 (G6 North) | `cpu/w2-5-north` | `gemini-4-neon-high` | `done` | `4ef51e7` | `mackey` (360° + walk-in concourse, vomitories & `-5.2 m` Keady Court), `cary-quad`, `slayter`, `stadium-mall` |
| Wave 2 Shard 1 (G1 Core) | `cpu/w2-1-core` | `claude-opus-5-5-high` | `done` | `b5ac4c2` | `walc` (360° + walk-in Atrium, Reading Room 2001 & L3), `belltower`, `engineering-fountain`, `memorial-mall` |
| Wave 2 Shard 2A (G2 SE: PMU) | `cpu/w2-2-se` | `claude-opus-5-5-high` | `done` | `f527140` | `union` (360° + walk-in Great Hall & `-2.78 m` Marketplace), `elliott`, `loeb-fountain` |
| Wave 2 Shard 6 (G5 Far-West + G7) | `cpu/w2-6-farwest-extras` | `gemini-4-carbon-high` | `done` | `b67909b` | `krach`, `cordova`, `tss`, `wiley`, `windsor`, `third-west`, `props-statue` (`20 ms` solo), `props-drum`, `props-diversity-tree`, `props-police`, `props-citybus` |
| Wave 2 Shard 2B (G2 SE: Stewart + Hicks) | `cpu/w2-2-se` | `claude-opus-5-5-high` | `done` | `c41c319` | `stewart` (360° + walk-in Mural Lobby, HSSE Rotunda & Grand Corridor) & `hicks` (360° + walk-in `-4.2 m` Reading Court `G950`) |

---

## 6. Deferred Local M1 Air Hardware GPU Verification Pass

All implementation waves above were built and verified strictly on pure CPU (`nice -n 15 npx -y pnpm@12.18.0 verify:cpu` — Vitest + Vite build + `tools/cpu-check.mjs`) with **zero GPU/WebGL processes launched**.

When you are ready to run the hardware M1 GPU verification pass locally (render-vs-photo visual checks, WebGL shader compilation, and 45 fps frame-budget benchmarking), run:

```bash
npx -y pnpm@12.18.0 verify:gpu
```
