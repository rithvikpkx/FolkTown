# Agent frame-rate: notes

Branch `agy/frame-rate`, cut from `origin/dev` at `e62847e2`. Item: handoff 2026-12-06 §7, "draw a frame in less time".
Nothing is pushed. Every change has a URL switch that restores the old behaviour; the two that change what the renderer
skips at run time (A4 freeze, C1 lazy shadow) are off by default until Atharv says otherwise.

## Results

Main-thread ms per frame (median / p90) over the fixed path at a 4x CPU throttle, noon, shooter mode, M5 Pro, 1280x720:

| build | spawn | campus-air | chauncey | rivn-mid |
|---|---|---|---|---|
| base `85d214cd` (dev + the roads fix), run 1 | 53.3 / 58.0 | 51.6 / 58.8 | 34.8 / 40.7 | 31.9 / 35.0 |
| base, run 2 | 47.5 / 52.1 | 49.5 / 55.9 | 33.9 / 38.0 | 32.0 / 36.7 |
| now, defaults (`980a60b4`, run 1) | 26.0 / 28.5 | 27.2 / 30.3 | 20.6 / 23.6 | 19.6 / 22.4 |
| now, defaults (run 2) | 26.2 / 29.2 | 27.4 / 30.5 | 21.8 / 25.0 | 19.1 / 21.6 |
| now + `?frfreeze=1` (A4) | 21.4 / 24.6 | 22.1 / 25.8 | 15.2 / 18.7 | 14.2 / 16.8 |
| now, defaults (`2240be37`, run 3) | 26.2 / 28.7 | 27.7 / 30.7 | 19.9 / 22.9 | 19.0 / 21.3 |
| now + `?frshlazy=1` (C1) | 26.5 / 29.4 | 27.1 / 29.9 | 20.0 / 23.5 | 19.5 / 21.9 |

Main-pass draws / triangles at the fixed poses (noon; night in brackets), and shadow-pass draws:

| build | spawn | campus-air | chauncey | rivn-mid |
|---|---|---|---|---|
| base | 878 (878) / 2.45M, s160 | 874 (874) / 2.03M, s50 | 664 (664) / 2.21M, s135 | 683 (683) / 2.40M, s47 |
| now | 819 (829) / 2.49M, s161 | 811 (828) / 2.14M, s50 | 585 (598) / 2.31M, s137 | 582 (598) / 2.52M, s51 |

Draws are 7-15% fewer by day; triangles are 2-5% more, because bigger merged meshes are culled more coarsely (B1, B2,
B4: see each). Program churn (lit materials re-resolving their program every frame) went from 440 / 367 / 265 / 216 to
0 (A1). Run-to-run noise on the path median: about 0.2-1.2 ms now, up to 6 ms at the spawn on the base build.

## How it is measured

- `tools/perf/frame-breakdown.mjs` (usage and method in its header) with `tools/perf/poses.json` (exact cameras):
  per pass (main, shadow, view, post, other) draws and triangles and the owners behind them, program churn, a
  screenshot, and main-thread ms over a fixed path at a 4x CPU throttle (60 frames holding the pose, then 180 frames
  walking forward at 1.5 m/s while turning ±35°; campus-air flies at 15 m/s). Headless fps is not used.
  - Poses: spawn, campus-air (the aerial-core camera), chauncey (chauncey-st), rivn-mid; the original perf-breakdown
    poses were not recorded anywhere, so these stand in (Atharv's call). Noon and night.
  - `--no-path --fixed-frames 2000` steps a fixed number of frames and pins the game's clocks (wind, fountains, the
    weapon) for screenshots that can be compared; `--compare A B` (offline) diffs draws, triangles and pixels and writes
    `diff-vs-A-*.png` (|A-B| x 4) into B's folder. The weapon is masked; the rest is "world".
  - Noise floor for pixels (same build, same switches): world rmse up to 0.0013 with up to 9 isolated pixels above 8
    levels at the spawn by day, 0-0.0001 elsewhere. HUD text (compass, score bar, ammo panel) sometimes antialiases
    differently between runs: about 320 pixels, same text.
  - Run: `lockf -k tools/shots/perf/.browser.lock tools/hifi/ft-lock.sh env DIST=packages/saltline/dist-x
    BUILD_COMMIT=<sha> node tools/perf/frame-breakdown.mjs --label x [--extra '&switch=0']`. Results go to
    `tools/shots/perf/<label>/breakdown.json` (git-ignored).
- `tools/perf/movers.mjs`: what moves, appears or disappears in the scene along a fixed route (`--movers`), and
  whether any world matrix is stale at the end of a frame (`--verify`, with planted-fault self-tests). The proof for A1
  and A4.
- CPU profiles: `frame-breakdown.mjs --profile` on an unminified build (`dist-perfb3`); findings below.

## Commits

| commit | change | switch (restores the old) |
|---|---|---|
| `85d214cd` | roads: undo the accidental comment from 21bddc16 (no road tile had been drawn since) | none |
| `9cefaf73` | A2a hifi lights | `?frlights=0` |
| `86cbbe2a` | A3a night halos | `?frhalo=0` |
| `facdbe4d` | A3c camera via the scene's onBeforeRender | `?frprobe=0` |
| `f7cc1c50` | tool: movers.mjs | |
| `c321b163` | A1 view pass (render.js) | `?frview=0` |
| `704cd11b` | B2 street tiles | `?watertile=512`, `?furntile=512` |
| `0a345b9d` | B4 partial road blocks merged | `?roadpart=0` |
| `c7707c12` | A3b texture re-scan | `?frscan=0` |
| `555096ba` | A4 freeze (off by default) | `?frfreeze=1` turns it on |
| `7024a0e8` | B1 proxy blocks | `?proxyblk=256` |
| `afc2ee3f` | A2b far-pack pumps | `?frpump=0` |
| `ab0c9f19` | tool: frame-breakdown.mjs, poses.json | |
| `980a60b4` | B3 textured far meshes merged | `?texpack=0` |
| `fd7047c8` | tool: far-pack and freeze stats | |
| `2240be37` | C1 lazy sun shadow map (off by default) | `?frshlazy=1` turns it on |
| `648201c8` | tool: lazy shadow stats | |

`c7707c12` was amended once (from `8880fb0b`, which imported freeze.js before freeze.js existed); nothing else was.

## Changes

Each was measured on its own by turning only its switch off on the build with everything else (path: `b3` against
`b3-<switch>0`; pixels and draws: `b3-det` against `b3-<switch>0-det`; A2b and A3b paths on the B1 build).

### A1 view pass (render.js, `?frview=0`), the big one

The view pass (the weapon, arms and flash, camera on layer Ro) rendered the main scene again. three r180 keeps one
render state per scene; the view pass sees 2 directional + 6 point lights, the main pass 1 + 14, so every render call
bumped the shared lights version and every lit material re-ran getProgram (parameters, cache key, uniforms) in the next
pass, every frame. It also updated the whole scene graph a second time and walked every visible campus object to find
the few on Ro. Now it renders a scene of its own that shares the main scene's children array (its own render state),
skips the second matrix update (nothing moves between the passes: `movers.mjs --verify`, 0 stale), leaves the level root
out while a scan has found nothing on Ro under it, and is skipped while nothing can draw on Ro (walk mode). The comment
above `Vstep` in render.js has the details.

- Path: -15.3 / -13.3 / -12.4 / -9.6 ms (b3-view0 41.3 / 40.5 / 33.0 / 29.2 against b3).
- Same draws in every pass, program churn 440 / 367 / 265 / 216 to 0, pixels at the noise floor (world rmse 0.0002).

### A2a hifi lights (lights.js, hotspots.js, `?frlights=0`)

One parent-chain update per run of sibling lights instead of getWorldPosition per light, and modules whose lights are
all out of range are skipped. Same lights. Path within noise (b3-lights0 +0.5 / +0.2 / -0.1 / -0.1 ms); draws and
pixels identical.

### A2b far-pack pumps (far-pack.js, hotspots.js, `?frpump=0`)

A hidden module's pumps are passed over at once instead of walking up from each, and far-pack checks compare in place
(numbers taken once into a Float64Array per source). Same pumps, same checks. Path -0.5 / -0.3 / -0.8 / -0.4 ms (b1
against b1-pump0); draws and pixels identical.

### A3a night halos (night.js, `?frhalo=0`)

The shared lamp-halo material is hidden while the lamps are off instead of drawing empty halos: 10-17 fewer draws by
day, the same at night. Pixels identical. Path within noise.

### A3b texture re-scan (prewarm.js, hotspots.js, `?frscan=0`)

The after-ready texture re-scan started a pass every 300 frames, new textures or not; a pass walks the whole level at
~2 ms a frame for as long as it lasts. Now a pass starts at those marks only when a texture was made since the last one,
when a late module or interior asked for one, or every 3600 frames anyway. Scans at the four poses 5 / 7 / 5 / 4 with 1 /
1 / 2 / 4 skipped; the textures found, and who found them, identical. Path +0.2 / -1.1 / -0.2 / -0.7 ms (b1 against
b1-scan0), mostly within noise: whether a pass falls inside the 240 timed frames varies.

### A3c camera as rendered (index.js, `?frprobe=0`)

The camera is recorded from the scene's onBeforeRender instead of an empty probe mesh: one draw fewer in the main
pass. Pixels identical. Path within noise.

### A4 freeze (freeze.js, hotspots.js; off by default, `?frfreeze=1`)

Every render starts with a matrix update of every object in the scene, hidden or not; the hotspot modules hold about
10k objects. A frozen module skips its whole subtree in that update while its own transform and its parent's world
matrix are unchanged, nothing was added to or removed from its subtree (add, remove and attach are watched), it is not
warming or building an interior, and the game is ready; otherwise it runs the normal update. A watchdog compares 512
frozen objects a frame, round robin, with their last transform; a module in which one moved anyway is updated in full
from then on (one console warning). A forced update (`updateMatrixWorld(true)`) always runs in full.

What moves (Atharv asked for the list before anything is turned off):
- Static audit of every transform writer under the level root after load: only two objects, both every frame, both at
  the airport: the Niswonger beacon head (`hotspots/airport-niswonger.js:487`) and the wind sock with its mesh
  (`hotspots/airport-field.js:582`). These two modules are never frozen (freeze.js `NEVER`).
- No doors, gates, elevators, fans, flags, clocks, birds or clouds move: every door is baked geometry
  (union-interior.js:60, mackey.js:481-484, lib/g1-core-walc.js:216, lib/alt-fields-corec-halls.js:146,
  lib/alt-dorms-north-hall.js:239, cary-quad.js:579-581, honors-interior.js:137, alt-academic-eng-int-msee.js:272). No
  AnimationMixer, SkinnedMesh, camera-facing billboard, attach or removeFromParent anywhere in campus/.
- The rest changes visibility (LOD pumps in about 15 modules and the kit helpers), uniforms (fountains, pool water),
  vertices (the bell tower's clock hands, once a minute) or children (lazy interiors, far-pack reverts, late trees, road
  and ground streaming): none needs a per-frame matrix update; a child added under a frozen module is caught by the
  watchdog.
- At run time, `movers.mjs --movers` on the base build over the four poses: 25 objects moved, 3 under the level root
  (the two above), the rest outside it (the weapon rig 12, the light pool 8, the sun and its target).

Proof: `movers.mjs --verify` with the freeze on, every frame: 3267 checks of ~14,290 objects over the four poses, 0
stale, 0 drift; the airport route 2573 checks, 0 stale. The freezer's own report: 215 module roots frozen, 0 moved, never
= airport-field, airport-niswonger. Pixels and draws identical (b3-frz-det). Path -4.6 / -5.1 / -5.4 / -5.4 ms (the
main pass's scene update goes from ~7 ms to 1.3 ms).

### B1 proxy blocks (hotspots.js, `?proxyblk=256`)

Far proxies were merged into 256 m blocks (77 blocks) whose index buffer was rewritten whenever the set of shown proxies
changed. Now 2048 m blocks (8 blocks, at most 59,112 vertices each), each module with a fixed slot in its block's index
buffer: a hidden slot is degenerate (draws nothing) and only changed slots are rewritten. The collision bake keeps 256 m
blocks.

- Draws -9 / -14 / -9 / -30; triangles +5.6k / +11.4k / +21.3k / +9.3k (a 2048 m block is culled as one).
- World pixels identical; HUD text antialiasing differed in this run (see the noise floor).

### B2 street tiles (street.js, `?watertile=512`, `?furntile=512`)

Water culling tiles 512 m to 2048 m, merged street furniture cells to 1024 m.

- Draws -17 / -19 / -18 / -31; main triangles +38k / +104k / +78k / +98k and shadow triangles +29k to +52k (coarser
  culling).
- Pixels at the noise floor.

### B3 textured far meshes (far-pack.js, hotspots.js, `?texpack=0`)

Within one module, far meshes that share a material are merged across its far groups (at the spawn: 208 meshes into 85
in 28 modules, 1.9 MB of index and vertex data) and drawn per visible group: the index is rewritten from the pump
driver's after() when the far groups shown change.

- Main draws -22 / -12 / -28 / -15; shadow draws +1 to +6 (a merged mesh casts as one when any part is shown);
  triangles +41 / +212 / 0 / +43.
- Pixels at the noise floor. Path within noise.

### B4 partial road blocks (roads.js, `?roadpart=0`)

The built tiles of a road block that is not complete yet are merged per material into a view once nothing is waiting to
be built. Draws -10 at chauncey, -8 at rivn-mid; triangles +10.6k at rivn-mid. World pixels identical (HUD as B1).

### C1 lazy sun shadow map (shadow-lazy.js, index.js, hotspots.js; off by default, `?frshlazy=1`)

render.js draws the sun's shadow map every other frame at quality high: 50-161 shadow draws, 0.4-1.0 ms a frame on
average over the path. The map's box follows the player, not the view, so while the player stands or turns most of
those draws give the same map. With `?frshlazy=1`, a hook on the scene's onBeforeRender keeps the map on a frame that
would draw it, when nothing it draws can have changed since its last draw. The hook runs after three's scene update and
before its shadow pass. It checks:
- the sun, the light's box and the main camera's layers;
- `hot.shadowEpoch`, which hotspots.js bumps when it shows or hides a module, an interior or a floor, and when it
  reverts a far pack;
- the level root's children, other casting lights, and the airport's two movers;
- a record of every caster outside the level root that is in the box (bots, other players, props, effects).
What it cannot see under the root (a module's pump flipping a LOD, a far-pack index rewrite, trees, a late texture) is
bounded by `?frshage=<frames>`, 30 by default. The header of shadow-lazy.js has the full list.

- Same pixels: at every pose and time of day the screenshots match the build without it (c1-det against c1-lazy-det:
  world rmse 0.0013 at the spawn by day with the same 9 noise pixels, 0 elsewhere), and the kept frame has 0 shadow
  draws instead of 50-161.
- Proof: `?frshcheck=1` also records every caster in the box, under the root too, and counts the kept frames whose map
  would have differed. Over the path: 0 at all four poses (158 / 80 / 132 / 50 casters in the box). During warm-up,
  before the path: 11-66 such frames per tab, each at most 30 frames after a real draw. Causes: trees swapping
  (env/trees.js), far-pack index rewrites (B3), roads furniture appearing, and material versions bumped without a change
  the map would show (the bell tower, glass). With `?frshhyst=2` the box stays put while the player walks, and then
  18 / 15 / 19 / 2 of the 77 / 56 / 73 / 80 kept frames on the path would have differed: almost all trees (env/trees.js
  rewrites its instances every 0.5 m walked), plus one mesh in elliott and one in ctx-rise.
- Draws saved: holding the pose, 2 redraws in 60 frames instead of 30. Walking and turning, still 90 in 180, because the
  box follows the player in 4 cm steps. With `?frshhyst=2` (the box stays put until the player has moved 2 m), 41 / 62
  / 45 / 37, most of them hotspot view culling bumping the epoch while the view turns.
- Time: little. A kept frame skips the shadow pass (1.9 / 1.3 / 1.3 / 0.9 ms in c1). But the frames in between are
  where the minimap draws (30 times a second, 1.9 ms at the spawn), and they were already as heavy as the frames with
  the shadow map, so the median frame does not move (c1 against c1-lazy, within run-to-run noise). Compared with the
  minimap's frames, kept frames come out 0.3 / 1.0 / 0.7 / 0.4 ms lighter than in c1, about half of the shadow pass
  they skip. Over the 60 frames holding the pose, the mean frame moves -0.2 / -1.3 / -0.3 / +0.2 ms. The check itself
  costs about 0.2 ms a call, within noise (c1-age1: the check on every call, with the map drawn anyway).
- Look: none with the defaults. `?frshtexel=1` (the box snapped to the map's texel) moves shadow edges by up to a texel
  (0.10-0.12% of pixels by day at the spawn and chauncey, 0.01% at rivn-mid, 0 at campus-air). `?frshhyst=2` lets the
  box lag the player by up to 2 m; `?frshoff=2,2` and `?frshoff=-2,-2` show that much lag: shadow edges move a little
  (0.10-0.35% of pixels by day, up to 0.12% at night, 0 at campus-air), which is hard to see even enlarged 3x.

Not worth turning on as it is: it would pay only if the minimap's frames got cheaper too (game/minimap3d.js, not my file;
see the ideas below). Whether to keep it, off by default, or drop it with one revert commit is Atharv's call. A v2 would
add epoch bumps, in my files, for what the map cannot see today: pump flips, far-pack index rewrites, and roads
furniture and tiles being added.

## Checks

All at `648201c8` (the game code is as at `2240be37`), 2026-12-06:

- `pnpm test`: 71 test files, 1566 tests passed, 3 skipped.
- `pnpm -r typecheck`: passes (Saltline has no typecheck script of its own).
- `node tools/net/collision-bake.mjs --check`: current (`collision.bin.gz` sha256 `dcf60010…`, 22,500 queries exact).
  The collision world is unchanged.
- `node tools/net/golden-traces.mjs campus --check`: current (10,800 ticks).
- `pnpm --filter @folktown/saltline build`, then `node tools/saltline-check.mjs` on that build
  (`DIST=packages/saltline/dist`) in headless Chrome: ready after 8.5 s, title screen and Play, `console errors: []`;
  again with `PAGE='index.html?walk=1'`: ready after 8.2 s, `console errors: []`. The 55 frame-breakdown runs behind
  the numbers above (212 tabs: four poses, noon and night, every switch) also logged no page exceptions or console
  errors.
- `npx biome check`: the seven new files (freeze.js and its test, shadow-lazy.js and its test,
  `tools/perf/frame-breakdown.mjs`, `movers.mjs`, `poses.json`) are clean. The changed hifi files (far-pack.js and its
  test, hotspots.js, index.js, lights.js, night.js, prewarm.js, roads.js, street.js) report the same diagnostics as at
  `e62847e2`, rule for rule. render.js is biome-ignored (`packages/saltline/src/game` in biome.json), as before.

## Merging with dev

`origin/dev` is at `1375a1dd` now, 93 commits past `e62847e2`; I have not merged it. In my files it changes only
`hifi/collision-fixes.json`, which this branch does not touch. Its new per-frame hooks (airport-hangars, trec, rawls,
bhee, and the niswonger, simcenter and trec interiors) change visibility and material colours, not transforms, so the
A4 list above still holds as far as reading the code goes. Before A4 is made the default on top of it, re-run
`movers.mjs --verify` with `?frfreeze=1` on the merged build.

## CPU profile (unminified build, 4x throttle, spawn / chauncey, noon)

- The main pass's scene update costs 7.5 / 7.0 ms a frame; A4 takes 5.8 / 5.4 ms of it.
- In the frozen frame, drawing dominates: setProgram 7.4 / 4.3 ms. About 25 / 12 program switches a frame come from
  materials shared between object kinds (instanced and plain meshes), ~40 µs each.
- The shadow pass is 2.07 / 1.49 ms when it draws (every other frame at quality high).
- The minimap is 1.05 ms a frame (drawStreets 0.43-0.52 ms, game/minimap3d.js:727); the hifi update 0.89-1.19 ms.
- env/trees.js:669-671, the sun lookup, 0.33-0.58 ms a frame with spikes to 4.9 ms.

## Not done, in my files (proposals for Atharv)

- C2: draw the night shadow map less often, or at 2048.
- C3: small objects stop casting shadows (count them first).
- C4: simpler far roads; street furniture hidden past ~500 m by day.
- C2 and C3 lighten only the frames that draw the shadow map; as C1 showed, the frames in between (the minimap's) then
  set the median. C4 cuts main-pass draws in every frame, so it should go first.
- Hotspot view culling (hotspots.js): a module whose bounding sphere, padded 60 m, is out of view is hidden in every
  pass, so its shadow leaves the map too. At a low sun a building more than 60 m behind the player can cast a longer
  shadow into view, and that shadow is missing today. Culling the shadow pass by the light's box instead would bring
  those shadows back (a visible change, more shadow draws). It is also what makes the C1 map redraw while turning.
- B5: merge near meshes that share a material (~200 draws).
- B6: shadow-only merged casters.
- B3 v2: bake the translation of cov-* / dn-cover modules so more far meshes can merge.
- Per-kind material variants so instanced and plain meshes stop sharing one program (up to ~1.3 ms; materials with
  onBeforeCompile need care when cloned).

## Ideas outside my files (for whoever owns them; not touched)

- `campus/env/trees.js:668-672`: every tree group's update walks the whole scene once every 60 calls to find the sun,
  and about 50 hotspot files build tree groups. Pass the sun in, or look it up once a frame.
- `campus/env/trees.js:664-701`: every tree set's instances are rewritten, and marked changed, each time the camera has
  moved 0.5 m, whether or not a tree crossed a near/mid line. Trees are the main thing a lazy shadow map (C1) cannot
  see; a counter bumped only when a casting (near) instance list really changes would let it.
- `game/minimap3d.js`: prefilter drawStreets (:727), and redraw the minimap's shadow only when the sun moves. The minimap
  draws on the frames between the sun's shadow map draws (about 1.9 ms each at the spawn at 4x), so those frames set the
  frame time as much as the shadow map's do: a cheaper shadow pass (C1, C2) alone does not move the median.
- `campus/env/trees.js`: one shared impostor registry (about 50-70 draws) and bounding spheres for near trees.
- Freeze the static subtrees outside the hotspot modules too (roads, ground, street, massing, grass, trees; up to
  1.0-1.3 ms), with the same re-dirty rule.
- ctx-massing: 2048 m chunks. `game/ground.js`: fewer far terrain blocks, a smaller LOD0 radius. ctx_landscape, ctx_far,
  ctx_forest: hide by distance (`camera.far` is 6 km).
- The reflection pre-pass updates the scene graph again.

## Corrections to older docs

- The "minimap pass" in `docs/alt/perf-breakdown.md` and in the handoff (line 237) is the post chain (about 25
  full-screen draws at quality high), not the minimap. The minimap has its own renderer.
- The B1, B2 and B4 commit messages say "same triangles": the same objects are shown, but the GPU gets 2-5% more
  triangles because bigger meshes are culled as one (numbers above).
- hotspots.js said proxy blocks were not in the collision bake; they are (256 m blocks there). Fixed in B1.
- Biome reported errors in hifi files before this branch; render.js is biome-ignored. The hifi files keep the same
  diagnostics as at the base.
