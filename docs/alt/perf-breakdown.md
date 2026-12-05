# Draw-call breakdown (academic-eng, 5 December 2026)

Profiling only, with no code changes. Branch `ojas/academic-eng` at d9267859, which is `ojas/map-refine` b6f75081 (with world's lamp lighting) merged on top of academic-eng feeb866e (dp clusters plus plain-material packing). Built dist, `index.html?walk=1&q=high&noaudio=1`, 1280×720, headless Chrome, uncapped.

## Method

`.scratch/breakdown.mjs` wraps `renderer.renderBufferDirect` for exactly one frame. The wrapper is installed in a rAF callback after the game's render of frame N and removed after frame N+1, so it sees every draw three.js submits in that one frame. Each draw is recorded by pass:

- **main**: the player camera.
- **shadow**: three calls with `scene === null`.
- **minimap**: the orthographic camera.

Tris = index (or position) count, clamped by drawRange and group, divided by 3, times the instance count. Points and lines count 0.

The owner is the hotspot module whose `group` is an ancestor, from `__hifi.hot.list`. If there is none, the owner is the first two names below `level` (for example `hifi_roads>roads_block`). Categories:

- terrain = `campus_ground`
- roads = `hifi_roads`
- lamps/night = `roads_night` halos, `street_lamp*`
- street furniture = the rest of `hifi_street`
- ctx-massing = `hifi_massing`
- vegetation/trees = `campus_trees`
- hotspot far proxies = `hotspot_proxy_*`, the one-mesh stand-in installHotspots adds for each module
- hotspots, split academic-eng (`ae-*`, `dp-*`) vs other

"Glass" is a cross-cutting tally of main draws whose material has transmission or a glass/window name. Poses: `spawn`, `campus-air` and `chauncey` come from high-fidelity-alternate's perf-probe. `rivn-mid` is the w-ae-rivn-mid pose (target 5 m above the ground). Each pose is visited once before measuring so that nearby deferred modules are built.

fps is not reported: headless fps varies 40 to 100 at the same pose, so draws and tris are the signal.

## Per pose

| pose | tod | info.calls | info.tris | programs | main draws | main tris | shadow draws | shadow tris | minimap draws | glass draws (tris) |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| spawn | noon | 949 | 2.29 M | 168 | 925 | 2.29 M | 0 * | 0 | 24 | 23 (58 k) |
| spawn | night | 1162 | 2.87 M | 169 | 925 | 2.29 M | 216 | 577 k | 21 | 23 (58 k) |
| campus-air | noon | 1401 | 2.73 M | 168 | 1377 | 2.73 M | 0 * | 0 | 24 | 33 (103 k) |
| campus-air | night | 1398 | 2.73 M | 170 | 1377 | 2.73 M | 0 * (98 / 194 k in run 1) | 0 | 21 | 33 (103 k) |
| chauncey | noon | 656 | 1.99 M | 168 | 632 | 1.99 M | 0 * (44 / 92 k in run 1) | 0 | 24 | 14 (15 k) |
| chauncey | night | 653 | 1.99 M | 170 | 632 | 1.99 M | 0 * (47 / 97 k in run 1) | 0 | 21 | 14 (15 k) |
| rivn-mid | noon | 1022 | 2.25 M | 168 | 998 | 2.25 M | 0 * | 0 | 24 | 20 (40 k) |
| rivn-mid | night | 1019 | 2.25 M | 170 | 998 | 2.25 M | 0 * | 0 | 21 | 20 (40 k) |

\* The shadow map is redrawn on demand, not every frame, so a one-frame sample catches it only sometimes. When it does, it adds 40 to 220 draws and 0.1 to 0.6 M tris to that frame (spawn night: walc 65, elliott 28, belltower 23, stanley-coulter 18). Treat the shadow column as "cost of a refresh frame", not as a steady cost.

**Night adds nothing on the main camera.** At all four poses the per-owner main draws and tris are identical at noon and night. Lamp halos (Points) and lamp heads are submitted by day too. By day the halos have draw range 0, so they cost a call site but almost no GPU work. Night adds 1 or 2 programs (168 → 170) and nothing else.

## By category (main camera, noon; night identical)

| category | spawn | campus-air | chauncey | rivn-mid |
|---|---|---|---|---|
| hotspots, other teams | 526 / 566 k | 798 / 481 k | 229 / 293 k | 224 / 86 k |
| hotspots, academic-eng | 26 / 0.4 k | 14 / 0.2 k | 61 / 1.3 k | 62 / 29 k |
| hotspot far proxies | 8 / 1.2 k | 72 / 12 k | 8 / 1.2 k | 126 / 35 k |
| vegetation/trees | 119 / 807 k | 160 / 955 k | 94 / 776 k | 202 / 852 k |
| street furniture | 76 / 68 k | 129 / 129 k | 69 / 52 k | 153 / 67 k |
| terrain | 64 / 308 k | 72 / 414 k | 62 / 317 k | 63 / 469 k |
| roads | 60 / 298 k | 66 / 569 k | 69 / 337 k | 67 / 350 k |
| ctx-massing | 25 / 220 k | 35 / 125 k | 25 / 213 k | 67 / 308 k |
| lamps/night | 19 / 23 k | 29 / 48 k | 13 / 0.4 k | 31 / 57 k |
| other (sky, curbs) | 2 | 2 | 2 | 3 |

(Each cell is draws / tris.)

## What stands out

1. **Hotspot modules are most of the draws** at campus poses: 57 % at spawn (walc alone 90, potr 51, me 43, bhee 36) and 58 % at campus-air. These are other teams' modules. Academic-eng's dp clusters are small everywhere (14 to 62 draws).
2. **Far-LOD scraps.** Many modules draw 5 to 20 far pieces of under 60 tris each. Examples: frny 18 draws / 330 tris, dn-cover-northapts 16 / 263, wang 12 / 322, arms 12 / 589. Ours: ae-south-mix 15 / 284, ae-l6-landing 17 / 375, ae-l6-brown 16 / 370, ae-l5-river-n 14 / 280. In total that is 137 draws at spawn, 293 at campus-air, 77 at chauncey and 149 at rivn-mid. Merging each module's far LOD into one vertex-colour mesh (one draw per module, or per cluster for dp) would remove most of them. For dp this is the obvious next step: the far meshes are per farW material per cluster, and they would pack like the near plain materials do.
3. **Hotspot far proxies are one draw per module.** All share `proxyMat`. That is 72 draws at campus-air and 126 at rivn-mid, where most of campus is past its hide distance, for only 12 k to 35 k tris. Merging them into one mesh per 256 m block, rebuilt (or drawRange-toggled per module) when a module flips between near and proxy, would remove about 70 to 120 draws.
4. **Tree impostors are not instanced:** 51 to 122 draws, plus 25 instanced tree meshes, and the most tris of any category (0.8 to 0.95 M). Also `ctx_landscape` 14 to 38 and `ctx_far` 12.
5. **Street furniture** is 69 to 153 draws, about half of them per-type instanced (busstop 15 to 39, bench 12 to 22, phone, lamp) plus unnamed `hifi_street>Group` 23 to 54. Merging the per-cell instance sets per type would roughly halve it.
6. Roads, terrain and ctx-massing are few draws with heavy tris (`roads_block` 0.27 to 0.56 M, `ground_chunk` about 0.26 M, `ctx_massing` 0.12 to 0.31 M). They are tris-bound, not draw-bound.
7. The minimap orthographic camera adds 21 to 24 draws every frame. Glass is 14 to 33 draws.

## Night hook check (pack material under world's lampLit)

- **Eager dp modules are fine.** There is one pack material (finish key `ae-dp-pack-rm`). `lampLitTree` wraps it at load. `userData.lampLit` is true, the program key ends `ae-dp-pack-rm|lamp2`, and the compiled program contains both the per-vertex roughness/metalness patch (`vRM` in the vertex and fragment shaders) and the lamp term (`uLampOn`). So lampLit calls the earlier hook through, as designed. Night shots with `lamplight=1` vs `lamplight=0` (w-dp-herrick, w-ae-tapa) show no colour shift on facades. They differ only in the lamp pools on paving and grass, which are too far from these facades to light them visibly.
- **Deferred dp modules miss lamp light.** `lampLitTree(root)` runs once at load. Modules built later (`lod.defer`, after `__ready`) get no lamp patch, and the dp kit's `mergeCluster` does not call `lampLit` itself, unlike g5-farwest-kit's `finish()`. At night, after visiting the poses, 8 deferred academic-eng modules (ae-l5-north-w, ae-l5-wwtp, ae-l6-tapa, ae-north-svc, ae-se-apts, ae-wl-city, ae-l6-laf-n, ae-l6-laf-s) had about half their standard materials unpatched (6 to 24 each): the cluster and farW materials created at deferred build time. Shared materials such as the pack material were already patched. The same modules opened with `?cam=` near them (built eagerly) are fully patched. This affects every deferred module from any team that does not call `lampLit` itself. 24 modules were still pending, including the airport modules, which were not built in this run.
  - Fix options (not applied):
    - (a) `hifi/hotspots.js` deferred path: call `lampLitTree(l.group)` after build and before its prewarm. This is general and covers all teams.
    - (b) dp kit: call `lampLit(material)` in `mergeCluster` and on far/sign materials. This covers academic-eng only.
  - (a) is the right owner-level fix. (b) is a two-line local fix I can make if wanted.

## Per-pose top 15 (main camera, noon; night identical)

`instanced draws` counts draws of InstancedMesh objects. `hotspot_proxy_*` rows are folded into one line.

### spawn: 925 main draws, 2.29 M tris

By category (main camera): hotspots (other) 526 / 566 k · vegetation/trees 119 / 807 k · street furniture 76 / 68 k · terrain 64 / 308 k · roads 60 / 298 k · hotspots (academic-eng) 26 / 414 · ctx-massing 25 / 220 k · lamps/night 19 / 23 k · hotspot far proxies 8 / 1.2 k · other 2 / 12

| # | owner | category | draws | tris | instanced draws |
|---:|---|---|---:|---:|---:|
| 1 | walc | hotspots (other) | 90 | 254 k | 18 |
| 2 | campus_trees>tree_impostors | vegetation/trees | 67 | 126 k | 0 |
| 3 | campus_ground>ground_chunk | terrain | 57 | 256 k | 0 |
| 4 | potr | hotspots (other) | 51 | 38 k | 19 |
| 5 | me | hotspots (other) | 43 | 37 k | 8 |
| 6 | hifi_roads>roads_block | roads | 43 | 272 k | 0 |
| 7 | bhee | hotspots (other) | 36 | 41 k | 7 |
| 8 | hovde | hotspots (other) | 31 | 53 k | 2 |
| 9 | engineering-fountain | hotspots (other) | 27 | 55 k | 1 |
| 10 | campus_trees>Mesh | vegetation/trees | 25 | 18 k | 25 |
| 11 | hifi_massing>ctx_massing | ctx-massing | 23 | 220 k | 0 |
| 12 | hifi_street>Group | street furniture | 23 | 29 k | 0 |
| 13 | frny | hotspots (other) | 18 | 330 | 0 |
| 14 | elliott | hotspots (other) | 17 | 18 k | 12 |
| 15 | dn-cover-northapts | hotspots (other) | 16 | 263 | 0 |

Hotspot modules drawn: 43, 552 draws. Modules with ≥5 draws under 60 tris per draw (far LOD scraps): 13, 137 draws.

### campus-air: 1377 main draws, 2.73 M tris

By category (main camera): hotspots (other) 798 / 481 k · vegetation/trees 160 / 955 k · street furniture 129 / 129 k · terrain 72 / 414 k · hotspot far proxies 72 / 12 k · roads 66 / 569 k · ctx-massing 35 / 125 k · lamps/night 29 / 48 k · hotspots (academic-eng) 14 / 207 · other 2 / 12

| # | owner | category | draws | tris | instanced draws |
|---:|---|---|---:|---:|---:|
| 1 | campus_trees>tree_impostors | vegetation/trees | 87 | 170 k | 0 |
| 2 | hotspot_proxy_* (72 modules, one draw each) | hotspot far proxies | 72 | 12 k | 0 |
| 3 | hifi_roads>roads_block | roads | 60 | 557 k | 0 |
| 4 | campus_ground>ground_chunk | terrain | 54 | 261 k | 0 |
| 5 | hifi_street>Group | street furniture | 54 | 88 k | 0 |
| 6 | stewart | hotspots (other) | 40 | 64 k | 0 |
| 7 | me | hotspots (other) | 35 | 32 k | 0 |
| 8 | bhee | hotspots (other) | 34 | 41 k | 7 |
| 9 | hifi_massing>ctx_massing | ctx-massing | 33 | 125 k | 0 |
| 10 | dsai | hotspots (other) | 32 | 32 k | 8 |
| 11 | hovde | hotspots (other) | 32 | 49 k | 0 |
| 12 | cov-far-singles | hotspots (other) | 27 | 22 k | 0 |
| 13 | engineering-fountain | hotspots (other) | 27 | 55 k | 1 |
| 14 | campus_trees>ctx_landscape | vegetation/trees | 27 | 26 k | 0 |
| 15 | stadium-mall | hotspots (other) | 25 | 54 k | 15 |

Hotspot modules drawn: 75, 812 draws. Modules with ≥5 draws under 60 tris per draw (far LOD scraps): 34, 293 draws.

### chauncey: 632 main draws, 1.99 M tris

By category (main camera): hotspots (other) 229 / 293 k · vegetation/trees 94 / 776 k · roads 69 / 337 k · street furniture 69 / 52 k · terrain 62 / 317 k · hotspots (academic-eng) 61 / 1.3 k · ctx-massing 25 / 213 k · lamps/night 13 / 408 · hotspot far proxies 8 / 1.2 k · other 2 / 12

| # | owner | category | draws | tris | instanced draws |
|---:|---|---|---:|---:|---:|
| 1 | campus_ground>ground_chunk | terrain | 55 | 265 k | 0 |
| 2 | campus_trees>tree_impostors | vegetation/trees | 51 | 112 k | 0 |
| 3 | dn-cover-downtown | hotspots (other) | 47 | 77 k | 4 |
| 4 | hifi_roads>roads_block | roads | 38 | 277 k | 0 |
| 5 | hifi_roads>roads_tile | roads | 30 | 58 k | 0 |
| 6 | ctx-b-rise | hotspots (other) | 28 | 47 k | 4 |
| 7 | ctx-b-hub | hotspots (other) | 28 | 44 k | 2 |
| 8 | hifi_street>Group | street furniture | 26 | 35 k | 0 |
| 9 | campus_trees>Mesh | vegetation/trees | 25 | 18 k | 25 |
| 10 | hifi_massing>ctx_massing | ctx-massing | 25 | 213 k | 0 |
| 11 | ctx-b-verve | hotspots (other) | 17 | 33 k | 2 |
| 12 | ae-l6-landing | hotspots (academic-eng) | 17 | 375 | 0 |
| 13 | ae-l6-brown | hotspots (academic-eng) | 16 | 370 | 0 |
| 14 | dn-cover-riverfront | hotspots (other) | 14 | 52 k | 0 |
| 15 | ae-l5-river-n | hotspots (academic-eng) | 14 | 280 | 0 |

Hotspot modules drawn: 23, 290 draws. Modules with ≥5 draws under 60 tris per draw (far LOD scraps): 6, 77 draws.

### rivn-mid: 998 main draws, 2.25 M tris

By category (main camera): hotspots (other) 224 / 86 k · vegetation/trees 202 / 852 k · street furniture 153 / 67 k · hotspot far proxies 126 / 35 k · ctx-massing 67 / 308 k · roads 67 / 350 k · terrain 63 / 469 k · hotspots (academic-eng) 62 / 29 k · lamps/night 31 / 57 k · other 3 / 52

| # | owner | category | draws | tris | instanced draws |
|---:|---|---|---:|---:|---:|
| 1 | hotspot_proxy_* (126 modules, one draw each) | hotspot far proxies | 126 | 35 k | 0 |
| 2 | campus_trees>tree_impostors | vegetation/trees | 122 | 175 k | 0 |
| 3 | hifi_massing>ctx_massing | ctx-massing | 65 | 308 k | 0 |
| 4 | hifi_roads>roads_block | roads | 50 | 327 k | 0 |
| 5 | hifi_street>Group | street furniture | 49 | 21 k | 0 |
| 6 | dn-cover-downtown | hotspots (other) | 47 | 46 k | 0 |
| 7 | campus_ground>ground_chunk | terrain | 40 | 250 k | 0 |
| 8 | hifi_street>street_busstop | street furniture | 39 | 3.7 k | 39 |
| 9 | campus_trees>ctx_landscape | vegetation/trees | 38 | 40 k | 0 |
| 10 | ae-l5-river-n | hotspots (academic-eng) | 30 | 28 k | 0 |
| 11 | campus_trees>Mesh | vegetation/trees | 25 | 18 k | 25 |
| 12 | campus_ground>ground_block | terrain | 22 | 203 k | 0 |
| 13 | dn-cover-northapts | hotspots (other) | 20 | 323 | 0 |
| 14 | hifi_street>street_bench | street furniture | 20 | 7.6 k | 20 |
| 15 | hifi_roads>roads_tile | roads | 16 | 22 k | 0 |

Hotspot modules drawn: 28, 286 draws. Modules with ≥5 draws under 60 tris per draw (far LOD scraps): 15, 149 draws.


Scripts: `.scratch/breakdown.mjs` (capture), `.scratch/bd-report.mjs` (tables), `.scratch/bd-hook.mjs` (program check); raw data `.scratch/breakdown.json` (worktree only, not committed).

## Loader perf pass (academic-eng, 5 December 2026)

Three changes in `packages/saltline/src/campus/hifi/hotspots.js`, with the packing code in the new `hifi/far-pack.js` (the header comment there describes it in full):

1. **Deferred lamp light.** `lateBuild` now calls `lampLitTree(l.group)` after `onLate` and before compile and prewarm, so modules built late (all 8 ae-* modules and the airport set) pick up night lamp light like modules built at boot. Before the change, the audit found every material in the 8 deferred ae-* modules unlit by lamps. After it, there were none, and `airport-aircraft` (built late during the test) was lit as well. `?lamplight=0` turns this off.
2. **Pump driver and far-group packing.** Near/far pumps (1 cm, colour-write-off meshes whose `onBeforeRender` flips LOD visibility) were each costing a draw call. They are now driven from one chained `scene.onBeforeRender`, which runs a pump only when the pump and all its ancestors are visible in the scene being rendered and its layer matches the camera. The pump's own layer mask is set to 0. When a module loads, the loader probes its pumps with a far camera to find what the far set is. Plain untextured materials in that set (same finish, shadow flags, render order, layers and culling) are merged into one vertex-colour mesh per render state, using the shared `pack_plain` material from dp-kit. That material is lit and goes through lampLit, so far packs share the dp program and add no new one. Textured, glass, emissive, transparent and name-excluded meshes (trees, impostors, lamps, windows, signs) stay as they are. Visibility and pump semantics are unchanged. The packed mesh sits where its sources sat, under the same visibility parent. A periodic `check()` reverts a pack if any source changes geometry, material, colour, transform or parent (animated or re-draped modules). No reverts happened in any run.
3. **Proxy blocks.** The `hotspot_proxy_*` far boxes are merged into one mesh per 256 m block (`hotspot_proxy_block_<k>`), keyed by module centre. `l.proxy` is now a handle with the same `visible` flag. When a module's proxy visibility changes, its block's dynamic index buffer is rewritten that frame, so hiding per module still works. Modules added late rebuild their block.

Opt-outs: `?pumps=0`, `?farpack=0`, `?proxyblock=0` (page flags), and `farPack: false` on a module record or its `lod`. Collision bake sees none of this (`bake` disables all three), and colliders are unchanged.

### Before / after (same dist, main camera; night is identical)

The "off" column is the same build with `&farpack=0&pumps=0&proxyblock=0`, which matches the earlier baseline (925 / 1377 / 632 / 998).

| pose | main draws off → on | proxy draws off → on | far-scrap draws off → on | main tris | programs noon/night off → on |
|---|---:|---:|---:|---|---|
| spawn | 925 → 849 | 8 → 9 | 137 → 82 | unchanged (2.29 M) | 163/164 → 164/164 |
| campus-air | 1378 → 1201 | 73 → 29 | 293 → 196 | unchanged (2.73 M) | 164/165 → 164/165 |
| chauncey | 632 → 591 | 8 → 8 | 77 → 57 | unchanged (1.99 M) | 164/165 → 164/165 |
| rivn-mid | 1001 → 858 | 129 → 43 | 149 → 115 | unchanged (2.25 M) | 164/165 → 164/165 |

Pack stats from load: 41 modules packed, 140 far meshes merged into 41, about 285 pumps driven, 69 to 71 proxy blocks, 0 reverts. Main draws fall 6 to 14 percent depending on pose. Shadow-pass draws are not compared, because the shadow map updates on a cadence and a given capture frame may or may not include it.

Visual check: at every pose and time of day, the off/on image RMSE falls within the noise of two "on" runs (campus-air noon: off/on 0.0328, on/on 0.0320). The diff images show only scattered tree, shadow and edge noise.

### What is left

Most of the remaining far scraps are textured far façades (`+map`). A follow-up could merge them by identical material while keeping UVs, which would also be exact. Tree impostors (67 draws at spawn) and street furniture (76) are the next large categories, and both are scheduled for later.
