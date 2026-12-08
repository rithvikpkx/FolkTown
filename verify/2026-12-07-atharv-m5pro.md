# GPU verifier report: 2026-12-07, Atharv's MacBook Pro M5 Pro (ft-verifier-atharv)

Machine: Apple M5 Pro (15 cores), 24 GB, macOS 27.0.1, Google Chrome 158.0.8127.108 (`--use-angle=metal`), Node 24.22.3,
pnpm 12.18.0. Build worktree: detached `origin/dev`, `pnpm install --frozen-lockfile`,
`pnpm --filter @folktown/saltline build`. All runs headless at 1440×900, DPR 1 (the tools' defaults).

## dev `a7f98513` (first verifier run: this section is the baseline)

**Conditions.** 00:15–00:25 EST. The Mac was **on battery** (80 %, powermode 2), so this section holds only the checks a
power state cannot skew: boot, console errors, world state and shots. The fps table, the arena poses and the throttled
cold first visit run once the Mac is on mains power and are appended below as their own block for this sha.
Other apps open but idle (Chrome with the owner's tabs, Antigravity, T3 Code); memory 73 % free.

### `pnpm verify:gpu` (functional part: `node tools/gpu-verify.mjs --no-build --only=shooter,machines,walk`)

**PASS** in 99 s: every scenario booted, no console errors, no failed hotspot modules.

| Scenario | Page | OK | Hotspots built | Interiors with boxes | Terrain bell / slayter | Player y / ground | Draw calls / tris |
|---|---|---|---|---|---|---|---|
| shooter | `/?` | ✅ | 199, 0 failed | 35 | -0.19 / 25.64 | -3.6 / -3.6 | 1116 / 2.74 M |
| machines | `/?enemies=machines` | ✅ | 186, 0 failed | 35 | -0.19 / 25.64 | -0.19 / -0.19 | 870 / 2.30 M |
| walk | `/?walk=1` | ✅ | 209, 0 failed | 35 | -0.19 / 25.64 | 2.95 / -0.1 (inside BHEE) | 715 / 2.06 M |

Sun 6.50 `#ffecd1`, 5 probes in every scenario. The 6 interiors the walk enters (aquatic, armory, arms, bechtel, beering,
bhee): none fell through its floor.

Observations (not failures of any check, recorded so later runs can compare):
- `machines`: the tool's enemy probe (`G.enemies || G.bots || G.ai.agents`) returns `null`, and no machine is in view in
  the shot 8 s after DEPLOY.
- `walk-interior-aquatic` faces a tiled wall at arm's length: the harness looks along the first interior box's long
  axis. A harness pose, not a game fault.
- Headless Chrome has no pointer lock, so the HUD shows the "mouse capture unavailable" banner (expected).

Shots: [shooter weapon + HUD at WALC](shots/2026-12-07-atharv-a7f98513-shooter-weapon-hud.jpg),
[walk: BHEE interior](shots/2026-12-07-atharv-a7f98513-walk-interior-bhee.jpg).

### Requirements

- **Verified:** none. Nothing is in `merged/` yet.
- **Waiting for the M1:** none yet (no `perf/*.md` exists).
- Checked in passing at this sha, for the planner:
  - V-DONE-008: its `[cpu]` line passes now (`node tools/swarm/vision-lint.mjs docs/final-vision.md --release` exits 0,
    0 DECISION NEEDED, 0 errors). It will be scored once its task T-0001 is done.
  - V-OPS-024: its `[gpu]` line fails today: `docs/gpu-verify-report.md` names neither the verifier machine nor the
    commit (it says only "darwin arm64, Chrome --use-angle=metal").
  - V-PERF-001: its `[cpu]` line fails today: the first-visit tier of the shooter page comes from `UM()` in
    `packages/saltline/src/game/common.js` (called from `boot.js:72`), which picks High for any Apple GPU (only
    SwiftShader, llvmpipe, mobile GPUs and non-Arc Intel get Medium); `?walk=1` defaults to Ultra.

### Regressions

None: this is the first report.


The mains-power block promised above for `a7f98513` was never run. By the time the Mac was on AC (08:36 EST), dev had
moved to `59e26882` and then to `2fc31d23`. The `2fc31d23` section below is this verifier's first fps baseline.

## dev `59e26882` (mains power; superseded by `2fc31d23` within the hour)

**Conditions.** 08:58–09:03 EST, on AC (charging), 1440×900, headless Chrome. Load average 2–4, with Antigravity,
Claude and T3 Code open. This run is only the reference for the next sha: no task was verified on it.

| `pnpm verify:gpu` scenario | Hotspots | Interiors | Draw calls / tris | fps |
|---|---|---|---|---|
| shooter `/?` | 201 | 59 | 1117 / 2.73 M | – |
| machines `/?enemies=machines` | 190 | 59 | 903 / 2.30 M | – |
| walk `/?walk=1` | 208 | 59 | 1143 / 2.63 M | – |
| bench-shooter `/?bench=1` (uncapped) | 202 | 59 | 932 / 2.69 M | **73.5** (736 frames / 10 s) |
| bench-walk `/?walk=1&bench=1` (uncapped) | 202 | 59 | 905 / 2.63 M | **79** (790 frames / 10 s) |

- `verify:gpu` result: PASS in 157 s, 0 console errors, 0 failed hotspots.
- Arena poses (14, q=medium, vsync-capped): every pose ran at 59.9–60.3 fps. Ready after 6.5 s (boot 7409 ms, of which
  hotspots took 5627 ms).
- `node tools/pose-budget.mjs`: exit 1 (stewart +17.5 %). See T-0005 below.

## dev `2fc31d23` (mains power)

**Conditions.** 09:06–09:20 EST, on AC the whole time (`pmset -g log`: AC from 08:36:32 to 09:29:13, charging, 46–60 %).
Headless Chrome 158 with `--use-angle=metal`. Load average 2.3–4.3, with Antigravity, Claude and T3 Code open.

Skew factors:
- **Quality tier.** `verify:gpu` passes no `q=`, so its bench pages run at the page's own tier: High on the shooter page
  (the bench overlay shows `quality high`; see V-PERF-001), and `?walk=1` defaults to Ultra. The arena runs use
  `q=medium`.
- **Resolution.** `verify:gpu` renders 1440×813, because the 1440×900 headless window includes a 87 px frame. The arena
  tools render 1440×900.
- **fps cap.** `alt-world-shots.mjs` is vsync-capped at 60, so at 1× it cannot show differences above 60 on this
  machine. The 2× CPU-throttle run is the sensitive one.
- **Cold-visit overlap.** The cold visit overlapped for about 15 s with a pure-Node `pose-budget` run, after "ready".
  The ready time was not affected. The tail is bandwidth-bound: 64.5 MB at 2.4 Mbit/s is about 215 s.

### `pnpm verify:gpu` (`tools/hifi/ft-lock.sh node tools/gpu-verify.mjs --no-build`)

**PASS** in 157 s:
- Every scenario booted, with 0 console errors and 0 failed hotspot modules.
- 75 interiors have boxes (59 at `59e26882`).
- Terrain: bell −0.19, slayter 25.64. Sun 6.50 `#ffecd1`. 5 probes.

| Scenario | Hotspots | Draw calls / tris | fps | vs `59e26882` |
|---|---|---|---|---|
| shooter | 201 | 1080 / 2.68 M | – | |
| machines | 190 | 1144 / 2.80 M (enemy probe still `null`) | – | |
| walk | 208 | 1160 / 2.64 M | – | |
| bench-shooter (uncapped, High) | 202 | 811 / 2.32 M | **76.5** (766 frames / 10 s) | +4.1 % |
| bench-walk (uncapped) | 202 | 902 / 2.62 M | **81** (811 frames / 10 s) | +2.5 % |

### Arena poses, q=medium

**1× CPU.** Command: `W=1440 H=900 POSES=tools/alt-arena-perf-poses.json node tools/alt-world-shots.mjs`.
- Ready after 7.0 s: boot 7968 ms, of which hotspots took 6114 ms (`59e26882`: 6.5 s / 7409 ms / 5627 ms).
- No console errors. Every pose ran at 59.9–60.2 fps, the vsync cap.

**2× CPU throttle.** Command: `CPU=2 node .agyfleet/verifier-tools/arena-perf.mjs`, 5 s per pose.
- This is the first run, so it is the baseline for this measurement.
- Ready after 6.7 s, no errors, no frame over 50 ms in any pose.

| Pose | fps 1× | fps CPU 2× (p50 / p95 ms) | calls / tris (M) at 1× | Δ tris vs `59e26882` |
|---|---|---|---|---|
| belltower-n | 59.9 | 46.2 (16.7 / 33.4) | 749 / 2.096 | −19.5 % |
| belltower-s | 60.0 | 40.2 (16.8 / 33.4) | 1225 / 2.999 | 0.0 % |
| belltower-e | 59.9 | 46.3 (16.7 / 33.4) | 1039 / 2.747 | +22.6 % |
| belltower-w | 59.9 | 40.9 (16.8 / 33.4) | 936 / 2.175 | −18.3 % |
| union | 60.2 | 54.2 (16.7 / 33.3) | 716 / 2.250 | +17.5 % |
| founders | 60.0 | 43.2 (16.7 / 33.4) | 1138 / 2.773 | +1.3 % |
| lawson | 59.9 | 43.5 (16.7 / 33.4) | 1101 / 2.546 | 0.0 % |
| honors | 60.0 | 40.1 (16.8 / 33.4) | 1288 / 2.685 | +17.4 % |
| krach | 59.9 | 37.0 (33.3 / 33.4) | 1402 / 2.818 | +13.1 % |
| stadium | 59.9 | 60.0 (16.7 / 16.8) | 519 / 1.801 | 0.0 % |
| cary | 59.9 | 59.4 (16.7 / 16.8) | 599 / 2.005 | 0.0 % |
| slayter | 60.0 | 51.9 (16.7 / 33.3) | 825 / 2.254 | +0.3 % |
| statue | 59.9 | 48.4 (16.7 / 33.4) | 914 / 2.670 | +1.5 % |
| third-west | 59.9 | 51.7 (16.7 / 33.4) | 811 / 2.567 | +7.6 % |

**Count swings.** At 1×, belltower-e, union, honors and krach rose 13–23 % and belltower-n and -w fell 18–20 %. This is
not an fps regression: every pose stays at the cap. The 2× run a few minutes later counted different numbers again:
belltower-n 987 calls / 2.60 M and belltower-e 801 / 2.24 M, which are the `59e26882` values. So the counts track what
has streamed in when each pose is measured, the same async effect as T-0005 below, not a content change. Per-pose
counts from these tools cannot be used for >10 % checks until the harness waits for the async layers.

### Cold first visit, 2.4 Mbit/s + 30 ms

Command: `node tools/load/trace.mjs packages/saltline/dist <out> --kbps 2400 --latency 30`, on a local static server
(127.0.0.1, http/1.1) with a temp-profile Chrome. This is the first cold visit, so it is the baseline.

- **Ready after 36.0 s** (levelReadyAt 35786 ms, of which the level build took 31876 ms). First frame at 35.9 s. Every
  request had finished by 237.1 s.
- **Before ready:** 323 requests, **8.46 MB** (js: 307 files, 4.22 MB; models/data: 6 files, 4.09 MB).
- **At ready:** 214 requests totalling 48.26 MB are still in flight, 205 of them images (46.29 MB). Overall:
  762 requests, 64.50 MB.
- **Critical path:** `/campus/hifi/terrain-rg16.h16.gz` (3.13 MB, 6.0 → 19.3 s), then the statue GLBs at 28–31 s.
- No request errors.
- For comparison only (other machine, 6 Dec): 31.6 s / 7.6 MB.

### Task verdicts

**T-0005 (pose-budget gate): reopened.**
- `node tools/pose-budget.mjs` exits 1 at the task commit `3f9bf65e`, at the merge `edadfeb5` and at `2fc31d23`.
- Stewart counts 2,042,509 tris against a baseline of 1,764,948: +15.7 % at `2fc31d23` and +17.5 % at `3f9bf65e`, all of
  it in layer `trees`.
- **Cause:** the gate does not await the async additions to the `trees` group before measuring. Those additions are
  `loadContextTrees`, ctx-forest, ctx-landscape, ctx-farm and ctx-far (`packages/saltline/src/campus/vegetation.js:414-437`);
  the measuring code is `tools/pose-budget.mjs:1122-1193`.
- **Evidence:**
  - Two back-to-back runs at `3f9bf65e` differ: union 773 / 2.075 M, then 767 / 1.971 M.
  - With an 8 s wait before the pose loop (in a scratch copy only), walc rises +16.2 % and stewart +17.5 %.
- `tools/pose-budget.test.ts` passes 3 of 4 at `2fc31d23`, so `pnpm test` on dev is red, and this file is the only cause.
- **Separate from this task (V-PERF-024):** slayter mainDraws 807 > 800 and trees 575k > 500k; bechtel shadowDraws
  252 > 250.

**T-0003 (`pnpm verify:perf`): reopened.**
- Its [cpu] lines pass: `--dry-run` on the pass fixture exits 0 (8/8), the fail fixture exits 1, and
  `verify-perf.test.ts` passes 6/6.
- The live mode, which the M1 depends on, would publish wrong numbers. All references are in
  `tools/perf/verify-perf.mjs`:
  - Shadow draws are never written (l.347/411).
  - Main and shadow passes are mixed in `render.calls`, because autoReset=false (`render.js:1324/1708`).
  - A texture count × 1.5 is reported as MB (l.357).
  - Tab memory is computed as heap + tex + 320 (l.415).
  - Scenario conditions are not applied (l.302-311). `weather` and `seed` are never read, `time` becomes the match time
    limit, S3 bots are capped at 31, there is no sandbox mode, and there are no humans, civilians, vehicles or
    destruction. The only thing applied is a `__setShot` teleport (l.371-391).
- Shots: S8 "22:00 heavy snow" renders a clear afternoon. Compare it with the game's real night (`?tod=night`) at the
  same pose.

### Requirements

**Verified at `2fc31d23` (8):**
- **V-DONE-008:** `node tools/swarm/vision-lint.mjs docs/final-vision.md --release` exits 0 (880 requirements,
  0 DECISION NEEDED, 0 errors, 4 human-only warnings). T-0001 is done.
- **V-GAME-002, V-GAME-005, V-GAME-007, V-GAME-008, V-GAME-016, V-GAME-020, V-GAME-021:** `packages/sim`
  `vision-movement.test.ts` passes 21/21. T-0004 is done. The tuning values equal `DEFAULT_MOVE_TUNING`.

These V-GAME items are verified in `packages/sim`, which runs on the server and in the online client. The offline
single-player client does not use `packages/sim`. It has its own tuning object, `Nt` in
`packages/saltline/src/game/audio.js:2376` (walk 3.8, sprint 6.4, accel 34, gravity 21, coyote 0.12). That gap is
V-GAME-001, which is OPEN.

**Waiting for the M1:** none. T-0003, the runner the M1 needs, is reopened, and there is no `perf/*.md` yet.

**Awaiting owner play-test:** the [human] line of V-DONE-002.

**Checked but not scored:**
- **V-EXP-016:** its acceptance line passes at `2fc31d23`. Compliance-scan exits 0, and the network log shows only
  fonts.googleapis.com and fonts.gstatic.com as third parties (0 of 45 forbidden domains). But its task T-0022
  (self-host Google Fonts) is still in review. Score it after T-0022 is done and a re-scan passes.
- **V-GAME-003, V-GAME-004, V-GAME-006 and V-GAME-018:** the runtime uses `DEFAULT_TUNING`.
  - The values the tests check exist only in tests: `VISION_TUNING` (`adsCancelsSprint: true`, weapon mobility,
    sprintLockout 0.016) and `tuningForMode` / per-mode regen (`packages/sim/src/saltline/tuning.ts:70-95`).
  - At runtime, the sprint lockout is the 0.45 blend threshold (`weapons.ts:247`, about 0.09 s), ADS does not cancel
    sprint, and there is no weapon mobility.
  - V-GAME-003's death screen exists only in sim, and its tuning is a code object, not a data file.
- **V-DONE-006:** needs an RC.
- **V-PERF-005, V-PERF-006, V-PERF-007, V-PERF-008 and V-PERF-024:** their tasks are reopened (above).

### Gaps for the planner (not regressions)

- **V-EXP-018 / V-DONE-001, WALC facade name:** the facade lettering is the real donor name, `THOMAS S. AND HARVEY D.
  WILMETH ACTIVE LEARNING CENTER` (`WALC_NAME`, `packages/saltline/src/campus/hotspots/lib/g1-core-walc.js:112`).
  - It is visible in the S8 and night shots and at arena-belltower-e.
  - `docs/names.md:131` gives the stand-in "Wilmore Learning Center".
  - The scanner misses it because `tools/denylist-names.txt:159` lists only "Donald Wilmeth". So the file is in
    neither T-0036's nor T-0037's list.
- **V-OPS-012, secret scan:** `pnpm verify:cpu` is `vitest run && build && cpu-check`. Its repo-level secret scan runs
  without git history (`tools/compliance-scan.test.ts:288` passes `includeGitHistory: false`; l.296 passes
  `--no-git-history`). The [cpu] line asks for the full history. The standalone CLI does scan history, and passed at
  `2fc31d23`.
- **V-PERF-008 wording:** its [cpu] line says "under SwiftShader", but T-0005 is pure Node by design.
- **V-DONE-001 / V-DONE-002, legacy exemptions:**
  - `compliance-scan` passes only with the legacy exemptions: 178 pending V-EXP-018 signage items and 2 pending clearance
    marks. `--strict-signage` was not run here.
  - `dsai-seal.jpg` is quarantined.
- **V-OPS-024 / V-DONE-007:** `docs/gpu-verify-report.md` still names neither the machine nor the commit (T-0019 is
  open).
- **V-PERF-001:** the first-visit tier on Apple GPUs is High (`UM()` in `packages/saltline/src/game/common.js`).
- **Pilot criterion "dev never broken":** `pnpm test` has been red on dev since `edadfeb5`, only because of
  `tools/pose-budget.test.ts` (T-0005).

### Regressions

None:
- No new console errors in any run.
- Bench fps is up 4.1 % (shooter) and 2.5 % (walk) against `59e26882`.
- The 1× arena run is at the cap at every pose.
- The 2× CPU run and the cold visit are first runs, so they have nothing to compare against yet.

### Shots

- [verify-perf S8 "22:00 heavy snow" renders a clear afternoon](shots/2026-12-07-atharv-2fc31d23-verifyperf-s8-params-ignored.jpg)
  (T-0003; it also shows the WALC lettering)
- [`?tod=night` at the same pose: the game's real night](shots/2026-12-07-atharv-2fc31d23-tod-night.jpg)
- [walk: ARMS atrium interior (fifth bake)](shots/2026-12-07-atharv-2fc31d23-walk-interior-arms.jpg)
- [bench-shooter: overlay shows High tier and a 1440×813 buffer](shots/2026-12-07-atharv-2fc31d23-bench-shooter.jpg)

### Roomkit LIGHT review: batches A and B (on battery, functional checks only)

This follows the LIGHT review rule in DECISIONS 2026-12-07 (Ojas). It ran from 09:48 to 10:05 on battery, so it makes no fps
claims. `docs/build-status.md` says Ojas's local verifier already passed each piece, so this is an independent swarm check.

- **Batch A** (fourth bake; merge `1368ae8c`, roomkit `e8197cec`; 16 buildings): peirce, stone-hall, matthews, young-hall,
  grissom, pao-hall, shreve, harrison, mccutcheon, potr, biochem, agad, fowler, hanley, hansen, horticulture.
  **Sample: horticulture.**
- **Batch B** (fifth bake; merges `5c636d32`, `07660bf9`, and `66e06d20` for fix5; 15 buildings): owen, tarkington, hamp,
  bindley, brees, hawkins, hull-band, frieda-parker, meredith, cov-haas, world-psych-sci, cov-tel, cov-chas,
  world-marriott, world-lambertus. **Sample: hawkins.**
- Each sample was drawn at random from the buildings the authors' smokes did not cover.

**Verdict: both batches PASS.** The review found two cosmetic issues and one repo-hygiene risk. All can be fixed later.

**Diff scope: PASS.**
- The merges touch only these paths:
  - `tools/plans/**`
  - `roomkit/*.js` and `roomkit/layouts/*.json`
  - the hotspot modules and `hotspots/lib/alt-dorms-sw-hm.js`
  - `docs/assets.md`
- No plan file (svg, pdf, dwg, rooms.json) is tracked on dev, and none was ever added.
- All 31 layout JSONs hold geometry only, plus three other fields:
  - a coarse room type `t`: 16 values, all on the allowed list
  - ids and axis values
  - `src.plans`: "Purdue FMS floor plans (internal, not redistributed); geometry only"
- `tools/plans/buildings/*.json` hold only the hotspot id, the FMS code, the ground sheet, the module path and the rings.
- No room names, room numbers, labels or areas appear anywhere. The scan is
  `.agyfleet/verifier-tools/roomkit-scope.mjs` on branch `agy/ft-verifier-atharv`.
- **Risk (fix later): `reference/floorplans/` is not gitignored.**
  - `git check-ignore reference/floorplans/STON/1.svg` returns 1. The root `.gitignore` has only `reference/alt/*/_raw/`,
    and `reference/.gitignore` has only `shots/`.
  - Yet `tools/plans/README.md` calls that folder "internal, gitignored, NEVER committed".
  - `PLAN_ROOT` defaults to a path inside a clone (`tools/plans/lib/plan.mjs:9`), so a single `git add -A` in that
    clone would commit the plans.
  - Suggested fix: add a `.gitignore` line, plus a compliance-scan rule that fails if any tracked path is under
    `reference/floorplans/`.

**`tools/plans/check.mjs`: OK on both samples** (0.8 s for both). The command was
`FT_RK_POSES=… tools/hifi/ft-lock.sh node tools/plans/check.mjs horticulture,hawkins`.

| | horticulture | hawkins |
|---|---|---|
| deterministic rebuild | yes, 570 solids | yes, 750 solids |
| draws / tris / textures | 9 / 6.7k / 5 | 9 / 9.6k / 5 |
| worst build slice | 3.17 ms | 3.26 ms |
| entrances walked in | 2/2 | 3/3 |
| flood fill | 39/39 rooms | 59/59 rooms |
| stair core | none (ground floor only) | 1/1 flights; landing 3.60 m; worst step rise 0.20 m |

- Both warn "1 solid pair shares a face" (a slab against a wall solid, e.g. hawkins x 202.7–208.9, z 476.45–476.85).
- This is known: `docs/build-status.md` plans "no coplanar faces anywhere" for the sixth bake.

**In-browser capsule walk: PASS.** It holds the real `KeyW` input for 3 s from the `-out` pose, through the entrance,
in the real client (`.agyfleet/verifier-tools/rk-walk.mjs`).
- hawkins: from (206.10, −4.76, 507.60) to (205.81, −4.50, 496.18). That is 11.42 m, ending 2.87 m past the lobby
  point. Feet dy +0.26 m, 0 console errors.
- horticulture: from (−29.94, −3.80, 593.94) to (−30.31, −4.02, 605.70). That is 11.76 m, ending 3.21 m past the
  lobby point. Feet dy −0.22 m, 0 console errors.

**Saltline smoke: PASS.** The command was `DIST=packages/saltline/dist PAGE='index.html?at=<id>&interiors=eager'
node tools/saltline-check.mjs`.
- horticulture: rc 0, ready after 10.0 s (limit 20 s), 363 frames, 0 console errors.
- hawkins: rc 0, ready after 9.6 s, 334 frames, 0 console errors.

**Spot-check shots** (`tools/alt-world-shots.mjs`, q=medium, 1440×900, at the check.mjs poses):
- Shots taken: horticulture out and room; hawkins out, room and stair.
- All five show the interior correctly: ceilings, lights, doors, floors and the stair core.
- Two cosmetic issues (fix later):
  1. **Horticulture: a free-standing door casing.**
     - A 2.3 m dark casing stands across the corridor, between two corridor rooms, with no wall at either end.
       See the centre of the [shot](shots/2026-12-07-atharv-2fc31d23-rk-horticulture-free-casing.jpg) (the end
       of the walk).
     - Location: layout door rect [3, −2.6, 5.3, −2.5] in the horticulture layout frame (origin (−34.465, 615.331),
       yaw −0.0698). In world coordinates that is about (−30.3, 612.8).
     - Likely cause: `dressDoors` (`packages/saltline/src/campus/roomkit/dress.js:206ff`) puts a casing on every plan
       doorway 0.6–2.4 m wide, even when no wall meets either end. Lines 222–232 only widen `t0`/`t1`.
  2. **Hawkins: grass at the entrance threshold.**
     - A strip of grass about 2 m × 0.5 m shows between the open door leaves, in front of the metal sill, at about
       (206.1, 502.8). The `hawkins-door` pose is at z 503.1.
     - It looks like terrain showing between the paving edge and the sill. See the bottom centre of the
       [shot](shots/2026-12-07-atharv-2fc31d23-rk-hawkins-grass-threshold.jpg).
- **Not covered:** the other 29 buildings were checked for diff scope only, since the authors' gates cover the rest.
  No fps was measured (on battery).

### Gaps for the planner (found during the LIGHT review; not roomkit, not regressions)

- **V-EXP-018: no scan checks sign strings against official place names.**
  - Its first [cpu] line asks that "a scan of sign, map-label, UI, bot-name and livery strings finds … none on the
    real-names list".
  - `tools/compliance-scan.mjs` checks only the person denylist (`tools/denylist-names.txt`). The `--strict-signage`
    run at `2fc31d23` exits 1 with 180 errors: 178 V-DONE-001 and 2 V-DONE-002.
  - Its only use of `data/names.json` is the street mask (l.302ff). Its mark scan looks only at paths, GLB metadata
    and JSON (`MARK_TOKEN_RE`, l.216).
  - A quick scan (`.agyfleet/verifier-tools/sign-names.mjs`) found **53 sign strings in hotspot modules that spell an
    official name from `data/names.json` or a forbidden token** (Purdue, Boilermaker, West Lafayette). Examples, all in
    `packages/saltline/src/campus/hotspots/`:
    - building names:
      - dorms: `hawkins.js:73` "HAWKINS HALL" with "PURDUE UNIVERSITY RESIDENCES", `hamp.js:56` "HAMPTON HALL",
        `frieda-parker.js:43`
      - other halls: `grissom.js:117,229` "GRISSOM HALL", `harrison.js:23` "HARRISON HALL", `matthews.js:315`,
        `mccutcheon.js:24`, `shreve.js:67`, `young-hall.js:103`, `hanley.js:50`
      - also `bechtel.js:130`, `knoy.js:269`, `krach.js:55`, `tss.js:51`, `world-lambertus.js:48,54`,
        `schwartz-tennis.js:55,214`, `ctx-b-dauch.js:37`
      - `nelson.js:50`
    - forbidden tokens:
      - "BOILERMAKER AQUATIC CENTER" (`aquatic.js:58`)
      - "PURDUE UNIVERSITY POLICE" (`dp-west.js:35`)
      - "PURDUE FIRE DEPARTMENT" (`dp-northwest.js:55`)
      - "CITY OF WEST LAFAYETTE" and other "WEST LAFAYETTE …" signs (`ae-wl-city.js:13`, `ae-wl-south.js:19`,
        `ae-wlhs.js:27`)
  - These strings predate roomkit. Most date from 1–4 Dec (e.g. `hawkins.js:73` from `2f506410`, 2 Dec). The roomkit
    commits did touch a few of the lines (grissom, harrison, matthews), but the parent commits already had the names.
  - T-0036 covers only about 6 of them, because its list comes from the person denylist.
  - The full list is in the `== high confidence (53)` section of
    `.agyfleet/verifier-data/2fc31d23/sign-names-2fc31d23.txt` on branch `agy/ft-verifier-atharv`.
  - Suggested fix: a strict-signage rule that checks against the `real` names in `data/names.json` plus the forbidden
    tokens, then a task that swaps in the stand-ins. Several of these files may sit in areas Ojas has reserved, so check
    DECISIONS first.
- **V-EXP-018: minimap and T-menu labels show internal ids.**
  - When a context module has no name, `labelFor()` falls back to `pretty(v.id)`
    (`packages/saltline/src/campus/alt/travel-menu.js:339`). `minimap3d.js:471` then draws that label.
  - So near Hawkins the minimap reads "Ctx G-301831856", "Ctx G-301831860", "G-301831861" and "Ctx B Dauch" (top
    left of the [shot](shots/2026-12-07-atharv-2fc31d23-rk-hawkins-room-minimap-ids.jpg)).
  - The same minimap also shows real names, such as "Young Hall", "Krannert Building", "Hawkins Hall", "Pao Hall"
    and "Nelson".
  - T-0037 already touches `travel-menu.js`, so it could take the fallback too.

### Re-check: V-GAME-007 (random VERIFIED pick while dev is idle; on battery, functional checks only)

- **Why this check.** dev is still at `2fc31d23`, `tasks/merged/` is empty and there is no new `perf/*.md`, so per
  role step 1 I re-checked one VERIFIED requirement picked at random from the 8: V-GAME-007 (jumping, coyote time,
  input buffer).
- **Saltline test.** `npx vitest run packages/sim/test/saltline/vision-movement.test.ts` passes 21/21, including both
  V-GAME-007 tests (`vision-movement.test.ts:694-780`).
- **Independent sim probe** (`.agyfleet/verifier-tools/vgame007-probe.mjs` on branch `agy/ft-verifier-atharv`).
  - It calls `stepPlayer` + `stepWeapon` at 60 Hz. The runtime `DEFAULT_TUNING` and the tests' `createVisionTuning()`
    give identical numbers.
  - **Standing jump:** peaks at 0.9993 m on tick 19 and is in the air for 38 ticks. PASS (0.98–1.02).
  - **Coyote time:** walking off a 3 m ledge, a press 1–7 ticks after the first airborne tick jumps; 8 or more does
    not. This holds at six start offsets (0.20–0.25 m from the edge, which leave the edge on two different ticks). The
    test's 0.11 s press is tick 7 (fires) and 0.14 s is tick 8 (refused).
  - **Input buffer:** a 3 m drop lands on tick 33. A press up to 7 ticks before tick 34 (the first tick that can jump)
    jumps on tick 34; 8 or more ticks before does not. The test's 0.12 s lead is 7 ticks (fires) and 0.14 s is 8
    (refused).
  - **Low ceiling:** crouched under a 1.4 m ceiling, no jump and y stays 0. Control: crouched in the open, it jumps.
- **In the browser** (`.agyfleet/verifier-tools/vgame007-browser.mjs`).
  - Setup: headless Chrome via `tools/chrome.mjs` at 1440×900. One Space tap, with `__G.player` sampled every frame.
    Every run had 0 console errors.
  - Shooter `/` after Play (the old single-player mover, `audio.js` `Nt`): apex 0.9993 m, 633 ms in the air.
  - Shooter `/?core=shared` (the `packages/sim` mover, `net/local-player.js`): apex 0.9993 m, 633 ms in the air.
  - `?walk=1`: apex 0.851 m, 700 ms in the air. This is expected and outside V-GAME-007.
    - `?walk=1` is the look-judging page (`campus/walk.js:1`). It is not a game mode and not on the title screen.
    - It has its own simple mover: jump 5 m/s, gravity 14, no coyote time or buffer (`campus/walk.js:82-88`).
    - Note for V-GAME-001: if Free Roam is ever built on this page, its movement has to come from `packages/sim`.
- **Verdict: V-GAME-007 stays VERIFIED** (no score change).
- **Acceptance-wording note for the owners (not a defect).**
  - At 60 Hz a tick is 16.7 ms, so "0.11 s and 0.12 s fire, 0.14 s does not" can only be checked after rounding to
    ticks, which is what the test does.
  - Both windows are 7 ticks = 0.117 s. `coyoteTime` 0.12 and `jumpBuffer` 0.13 both become 7 ticks through
    `lastTickAboveZero` (`packages/sim/src/saltline/player.ts:260-261, 273`), and the check is at `player.ts:596-605`.
  - So the requirement's "up to 0.13 s before landing" is really 0.117 s. A press a true 0.12 s (7.2 ticks) before
    touchdown fires or not depending on sub-tick timing.
  - An 8-tick buffer (0.133 s) would match the requirement text, but then the 0.14 s press (8 ticks after rounding)
    would fire too.
  - Stating the acceptance in ticks (7 fire, 8 refused) would remove the ambiguity.
- **Evidence on branch `agy/ft-verifier-atharv`,** under `.agyfleet/verifier-data/2fc31d23/`:
  `vitest-vision-movement-recheck.log`, `vgame007-probe-2fc31d23.txt` and `vgame007-browser-2fc31d23.txt`.

## dev `1c302fb0` (sixth combined bake; on battery, functional checks only)

- **What changed** (`2fc31d23` → `1c302fb0`, 193 files): Ojas's "Sixth combined bake".
  - hero interiors ELLT, UNIV, ME, BRNG and HOVD;
  - roomkit batches B6–B8 (11 new generated interiors, reviewed below);
  - meredith/ford perf work;
  - a world re-bake `666f6c1a` → `3682c9e4` with spliced collision fixes, and a new golden trace.
  - In `packages/sim` only the golden fixture changed (`fixtures/golden/campus.json.gz`, 205,597 → 205,627 bytes).
- **Tasks:** `tasks/merged/` is empty and there is no `perf/*.md`, so this section has no task verdicts.
- **Power:** the whole run was on battery (53 % → 41 %), so this section makes **no fps or load-time claims**. The fps
  baseline (bench, arena 1× and CPU 2×) and the cold visit at 2.4 Mbit/s wait for the next turn on mains power.

### `pnpm verify:gpu` (`tools/hifi/ft-lock.sh node tools/gpu-verify.mjs --no-build`), on battery

**PASS**: rc 0, 158 s, 0 console errors, 0 failed hotspots.

| Scenario | OK | Hotspots (at `2fc31d23`) | Draw calls / tris | fps on battery (AC at `2fc31d23`) |
|---|---|---|---|---|
| shooter `/?` | ✅ | 202 (201) | 951 / 2.32 M | |
| machines `/?enemies=machines` | ✅ | 190 (190) | 1128 / 2.78 M | |
| walk `/?walk=1` | ✅ | 208 (208) | 1241 / 2.39 M | |
| bench-shooter `/?bench=1` | ✅ | 202 (202) | 923 / 2.68 M | 76.1 (76.5) |
| bench-walk `/?walk=1&bench=1` | ✅ | 202 (202) | 908 / 2.63 M | 80 (81) |

- **Interiors registered: 86** (75 at `2fc31d23`). The 11 new ones are exactly the B6–B8 roomkit ids, and none were removed.
- The battery fps only shows that nothing collapsed. It is not comparable and is not a baseline.
- **Evidence** (branch `agy/ft-verifier-atharv`, `.agyfleet/verifier-data/1c302fb0/`): `gpu-verify-1c302fb0-battery.log`,
  `gpu-verify-report-1c302fb0-battery.md`.

### CPU re-checks: the 8 VERIFIED requirements hold at `1c302fb0`

- `npx vitest run packages/sim`: 14 files, 330/330 tests pass. This includes `vision-movement.test.ts` 21/21, which
  covers V-GAME-002, -005, -007, -008, -016, -020 and -021.
- `node tools/swarm/vision-lint.mjs docs/final-vision.md --release`: rc 0, 880 requirements, 0 DECISION NEEDED, 0 errors
  (V-DONE-008). `docs/final-vision.md` did not change.

### Roomkit LIGHT review: batches B6, B7 and B8 (on battery, functional checks only)

This follows the LIGHT rule in DECISIONS 2026-12-07 (Ojas). `docs/build-status.md` says Ojas's local verifier passed each
piece before the bake, so this is the independent swarm check.

- **B6** (07:51): tss `b7809272`, bcc `931a9f12`, cov-crtn `24cac42a`, cov-lyle `8c5ddcdb`. **Sample: tss.**
- **B7** (08:23): fst-east `7a3912ba`, fst-west `7307f14a`, fst-central `04e04e49`, hagle `b5c24701`, plus the re-extraction
  `c524c2ce` (bcc, hagle, horticulture, meredith, stone-hall). **Sample: fst-central.**
- **B8** (09:06): world-univ-church `6a1b2a1c`, hort-greenhouse `7c2033a5`, schwartz-tennis `e2a6e866`.
  **Sample: world-univ-church.**

**Verdict: all three batches pass every gate. The B6 sample, tss, has one visible defect, below, to fix later.** Nothing
here regresses a VERIFIED requirement.

**Diff scope: PASS.**
- The 14 layout JSONs (11 new, 3 re-extracted) hold only geometry, ids and axes, the coarse room type `t`, and
  `src.plans`. There is one new type: `gym`, for schwartz-tennis's tennis hall.
- `tools/plans/buildings/*.json` hold only FMS codes, and the hotspot module diffs add only OSM way ids.
- No plan files, room names, room numbers or areas appear anywhere.
- Still open from batches A and B: `reference/floorplans/` is not gitignored.
- The scan output is `.agyfleet/verifier-data/1c302fb0/roomkit-scope-b6-b8.txt`.

**`tools/plans/check.mjs` on all 11: OK** (3 s). The command was
`FT_RK_POSES=… tools/hifi/ft-lock.sh node tools/plans/check.mjs tss,bcc,cov-crtn,…`. The ids must be comma-separated:
with spaces it builds only the first one.

| id | solids | draws / tris | entrances (connected) | flood fill, rooms reached | stair core (landing) |
|---|---|---|---|---|---|
| tss | 129 | 9 / 10.0k | 5 (5/5) | 51/51 | 1/1 (4.00 m) |
| bcc | 439 | 9 / 5.2k | 1 (1/1) | 26/26 | none |
| cov-crtn | 902 | 10 / 14.4k | 1 (1/1) | 61/63 (a lab and a lounge not reached) | 1/1 (4.60 m) |
| cov-lyle | 1371 | 10 / 18.5k | 2 (2/2) | 95/96 (a restroom) | 1/1 (4.10 m) |
| fst-central | 82 | 9 / 10.4k | 4 (4/4) | 49/51 (2 dorms) | 1/1 (3.90 m) |
| fst-east | 198 | 9 / 9.8k | 4 (4/4) | 59/59 | 1/1 (3.00 m) |
| fst-west | 224 | 9 / 10.2k | 4 (4/4) | 59/61 (2 dorms, as the README notes) | 1/1 (3.00 m) |
| hagle | 99 | 10 / 4.8k | 4 (4/4) | 19/19 | 1/1 (4.60 m) |
| hort-greenhouse | 176 | 9 / 10.0k | 3 (3/3) | 43/43 | none |
| schwartz-tennis | 367 | 9 / 4.4k | 4 (4/4) | 22/22 | 1/1 (4.50 m) |
| world-univ-church | 518 | 9 / 6.0k | 1 (1/1) | 27/27 | none |

- Every building rebuilds deterministically and has 0 coincident collider faces, so the sixth bake's new rule holds.
- The worst build slice is 1.94–3.23 ms (the limit is 8).
- world-univ-church now reaches 27/27 rooms, so the README's 59 % → 100 % fix holds.
- For information only, check.mjs counts coplanar pairs among the facade modules' own solids: hort-greenhouse 1,
  schwartz-tennis 16, world-univ-church 1.

**Saltline smoke: PASS.** The command was `DIST=packages/saltline/dist PAGE='index.html?at=<id>&interiors=eager' node
tools/saltline-check.mjs`. All runs exit 0 with 0 console errors.
- tss: ready after 10.1 s (limit 20 s), 334 frames.
- fst-central: ready after 10.2 s, 351 frames.
- world-univ-church: ready after 10.4 s, 343 frames.

**In-browser capsule walk: all three samples get in, with 0 console errors.** The tool
(`.agyfleet/verifier-tools/rk-walk.mjs`) holds the real `KeyW` for 3 s from the `-out` pose, through the entrance, on
`?walk=1`.
- tss: (−507.60, −0.22, −20.10) → (−507.60, −0.17, −31.86). That is 11.76 m, ending 3.21 m past the lobby point. Feet
  dy +0.05 m.
- fst-central: (−862.85, 1.42, 271.50) → (−862.85, 1.45, 259.74). That is 11.76 m, ending 3.21 m past. Feet dy +0.03 m.
- world-univ-church: (333.37, −2.99, 153.20) → (333.31, −1.99, 141.53). That is 11.67 m, ending 3.12 m past.
  - The tool prints FAIL here only because its |dy| ≤ 0.6 m rule assumes a door at grade.
  - The dy of +1.00 m equals the portico entrance's 1.00 m sill. check.mjs reports "entrance 1 (1.50 m, sill 1.00) … feet
    0.00 m above the floor".
  - **Judged PASS.** This is a limit of my tool, not a defect.

**Spot-check shots** (`tools/alt-world-shots.mjs`, q=medium, 1440×900, at the check.mjs poses, page logs empty).
- Shots taken: tss lobby and room; fst-central door and lobby; hagle lobby and room; world-univ-church lobby and room;
  hort-greenhouse room; schwartz-tennis room.
- These show the interior correctly: the fst-central door and lobby, the hagle room, the world-univ-church lobby and the
  schwartz-tennis room.

**Defect (fix later): tss keeps the module's fake storefront rooms inside the room-kit ground floor.**
- **What the module draws.** `tss.js` builds its ground-floor storefronts with `K.store()`. That helper models a fake room
  behind the glass: a floor, a lit ceiling, a painted back wall, end walls and furniture. They are render-only quads with
  no colliders (`packages/saltline/src/campus/hotspots/lib/alt-fields-corec-halls.js:6` and `:134ff`).
  - F_S mall face: 5 stores, each 5.5 m deep. They come from `brickFace(… { ground: 'store', segs })` (`tss.js:118`),
    which calls `K.store` (`tss.js:86`). The depth is `storeO.dI` 5.5 (`tss.js:71`).
  - F_SE tower-foot entrance: one 'lobby' store (`tss.js:124`).
  - Not checked one by one: the F_E1 store (`tss.js:126`), the F_CN and courtyard `panelFace` stores (`tss.js:99ff`), the
    F_SW glass column (`tss.js:111`) and the tower stores (`tss.js:153`).
- **Why they stay.** `b7809272` put the room-kit ground floor in the same footprint, in auto mode (`tss.js:266`).
  `dropCovered` (`packages/saltline/src/campus/roomkit/auto.js:76`, called at `roomkit/index.js:109`) drops only the
  module's solids and boxes. The store quads stay in the `tss-near` group.
- **The intended fix already exists in the sister building.** `0410a389` gave frieda-parker's ground-floor `K.store` calls
  `GI = { floor: false, ceilQ: false, back: false, ends: [false, false], furn: 'none' }`. Its comment reads "ground-floor
  storefronts look into the room-kit interior: no fake room box behind the glass" (`frieda-parker.js:35-36`). `tss.js`
  has no such override.
- **What the player sees.**
  - **Main entrance.** Past the tower-foot doors the player stands inside the 'lobby' store: blue-grey painted walls with
    poster panels, and a store bench ([shot](shots/2026-12-07-atharv-1c302fb0-rk-tss-lobby-store-box.jpg)).
    - A raycast from the `tss-lobby` pose (−507.6, −28.65) hits the store's back wall 3.95 m ahead (z −32.6) and its end
      wall 1.42 m to the left (x −509.02).
    - The room-kit lobby's own walls stand behind these: 6.73 m ahead (z −35.38) and 11.25 m to the left (x −518.85).
  - **Mall-face lounge** (the largest work room: x −515.6 … −542.4, z −27.9 … −24.9).
    - Pairs of store end walls 0.62 m apart stand across the room at x −524.63/−525.25 and −531.83/−532.45. There are
      single walls at −518.35 and −539.03.
    - The stores' back wall, at z −30, cuts through the room-kit rooms.
    - The check.mjs `tss-room` pose sees only a grey wall 0.26 m away. See the
      [shot from the middle of the lounge](shots/2026-12-07-atharv-1c302fb0-rk-tss-lounge-store-walls.jpg).
  - **The walls have no colliders.** A capsule walk west at full speed from (−519.50, −26.40) went straight through the
    pair at x −524.63/−525.25. It covered 11.77 m in 3 s and ended at x −531.27, 0.00 m off-axis, with 0 errors.
    `FT_RK_PROBE` finds only the floor slab and the upper tower mass at these points.
- **Why the gates missed it.** check.mjs and rk-walk test only colliders, so render-only leftovers pass both. A check that
  flags near-group mesh bounds inside the shell below the first floor (auto mode, deeper than the facade) would catch
  this whole class.
- **Scope.** The other 10 B6–B8 modules have no `K.store` calls, and frieda-parker (batch B) already has the override.
- **Evidence** (branch `agy/ft-verifier-atharv`, `.agyfleet/verifier-data/1c302fb0/`): `roomkit-tss-room-ray.txt`,
  `roomkit-tss-lobby-ray.txt` and `roomkit-tss-ghost-walk.txt`.

**Cosmetic notes (fix later):**
- **hagle lobby:** the lounge's wood floor meets the corridor tile along a stair-stepped edge. See the right half of the
  [shot](shots/2026-12-07-atharv-1c302fb0-rk-hagle-lobby-floor-edge.jpg).
- **world-univ-church hall:**
  - Classroom tables and chairs fill the church's main hall
    ([shot](shots/2026-12-07-atharv-1c302fb0-rk-world-univ-church-hall.jpg)). `docs/build-status.md` already plans a
    worship room type for B9.
  - A thin dark horizontal blade crosses the brick pier on the left wall near the ceiling. It may be a facade piece showing
    through; I did not investigate.
- **hort-greenhouse room pose:** the camera stands behind a door leaf, which is a pose artifact. There may be a small
  grass tuft at the foot of a brick wall; unconfirmed.

**Hero interiors (ELLT, UNIV, ME, BRNG, HOVD):** these get the full review, which I run only on request.
- Functional check only: `verify:gpu` loads all five (`elliott`, `university-hall`, `me`, `beering`, `hovde`) with 0
  console errors.
- FYI for the owners: the hero notes `reference/hifi-v2/interiors/{beering,elliott,hovde,me,univ}/layout-spec.md` cite a
  few room numbers (e.g. hovde "room 119", univ "room 136"). This is outside the LIGHT scope; I took no action.

### Requirements

- **No score changes.** The 8 VERIFIED requirements hold at `1c302fb0` (see the CPU re-checks above).
- **Waiting for the M1:** none. T-0003, the runner the M1 needs, is not done, and there is no `perf/*.md`.
- **Awaiting owner play-test:** the [human] line of V-DONE-002.

### Regressions

None:
- `verify:gpu` passes with 0 console errors in every run.
- No VERIFIED requirement fails.
- fps was not compared, because the run was on battery.

### Shots

- [tss: the main-entrance lobby is the fake 'lobby' store box](shots/2026-12-07-atharv-1c302fb0-rk-tss-lobby-store-box.jpg)
- [tss: store end walls across the mall-face lounge](shots/2026-12-07-atharv-1c302fb0-rk-tss-lounge-store-walls.jpg)
- [hagle: the stair-stepped edge between wood floor and tile](shots/2026-12-07-atharv-1c302fb0-rk-hagle-lobby-floor-edge.jpg)
- [world-univ-church: classroom furniture in the main hall, worship type planned for B9](shots/2026-12-07-atharv-1c302fb0-rk-world-univ-church-hall.jpg)

### Re-check: V-GAME-016 (random VERIFIED pick while dev is idle; on battery, functional checks only)

- **Why this check.** dev is still at `1c302fb0`, `tasks/merged/` is empty and there is no `perf/*.md`. Per role step 1, I
  re-checked one VERIFIED requirement picked at random (`random.SystemRandom`, leaving out V-GAME-007, which I checked
  earlier today): V-GAME-016 (out-of-world rescue).
  - Acceptance: [cpu] "Teleporting a player 5 m under the ground returns them to a walkable surface within 2.1 s with 88
    health left from 100."
- **Verdict: V-GAME-016 stays VERIFIED** (no score change).
  - The acceptance line holds in `packages/sim`, the mover the authoritative server runs. It holds on flat ground, bumpy
    ground and the real campus bake.
  - The rule does break in the client (see the P0 gap below). I kept VERIFIED because the paths that fail are the online
    client's prediction (V-NET-023, OPEN) and the `?core=shared` dev hook (the seed of V-GAME-001, OPEN). The server and
    the default single-player game are fine.
  - If the owners count those client paths as part of V-GAME-016, it should be REGRESSED instead. The evidence below is
    enough for that.

**1. Sim probe** (`.agyfleet/verifier-tools/vgame016-probe.mjs`). It runs `stepPlayer` at 60 Hz with `DEFAULT_TUNING` and
with the tests' `createVisionTuning()`, which give identical numbers. rc 0, 0 failed checks.
- **5 m and 50 m under the ground** (flat ground, a bumpy 9×9 heightfield and a raised 0.6 m slab): rescued on tick 1,
  exactly onto the walkable height, 0 m sideways. Health 88 on tick 1 and still 88 on tick 126 (2.1 s). 1 rescue, 12
  damage, grounded afterwards.
- **Out of bounds past each of the 4 edges:** rescued on tick 1 to 0.4 m inside the edge, 88 health.
- **Stuck, pinched between two boxes:** rescued on tick 120 (2.0 s), standing idle or holding forward. Leaving the pinch
  restarts the timer: a second pinch rescues 119 ticks after it starts.
- **No false rescues** over 10 s each of: standing, pushing into a wall, a corner, a 0.7 m corridor, crouching under a
  1.3 m beam, stairs, a terrain slope, and jumping into a wall.
- **A rescue at 10 health** leaves 0 and eliminates the player. The 12 damage is not capped.
- **Inside a solid block,** depenetration pushes the player out at once, so no rescue is needed.

**2. Real campus bake** (`vgame016-campus.mjs`). It loads `collision.bin.gz` (sha `3682c9e43709`) with the sim's
`loadBake`, as the server does.
- **The bake:** bounds x −3350..800, z −2900..2450; terrain −53.0..47.2 m. On a 10 m grid the median height is 3.41 m,
  and **42.9 % of the play area is below −1 m**.
- **The server World, at 10 points:** 4 low points (around −51.7 m), 3 mid-low (−5.0 to −2.2 m), the spawn (−0.19 m) and
  2 high (22.1 and 34.1 m).
  - 5 m under: rescued on tick 1 with 12 damage, 88 health at every point.
  - Standing still for 3 s: 0 rescues at every point.

**3. Browser** (`vgame016-browser.mjs` and `vgame016-browser-at.mjs`). Headless Chrome through `tools/chrome.mjs`,
1440×900, q=medium, Play pressed. Every run had 0 console errors.

| Page and case | Result |
|---|---|
| `/?core=shared` (the `packages/sim` mover): spawn (8, −0.19, 0), moved 5 m down | **PASS.** Back on a walkable surface on the first frame (17.5 ms), 88 health at 2.1 s, 1 health drop. It lands at y 0, not the −0.19 surface, and drops 0.19 m on the next frame (the `groundY ?? 0` fallback, below). |
| `/?core=shared`: standing still on open ground at (−575, 615), terrain −2.21 m | **Dies.** 100 → 88 on the first frame, then −12 every ~0.33 s: 16 health at 2.1 s, dead at 2.67 s after 9 rescues. The player hangs between y 0 and −1 and never reaches the real ground at −2.21. |
| `/?core=shared`: 5 m under the ground at (−3015, −865), terrain 22.10 m | **No rescue.** Back on the surface after 21.5 ms with 100 health, not 88. |
| `/` (default single-player, the old `audio.js` mover): standing at (−575, 615) | Not affected: 0 drops, 100 health. |

**P0 gap for the planner: the client MoveWorld wrappers drop `terrain`, `groundY` and `groundHeight`.**

This is not a regression. `packages/sim/src`, `packages/saltline/src/net` and `packages/netcode/src` have not changed
since `2fc31d23`, where V-GAME-016 was verified, so the defect was already there.

- **The sim's below-the-floor test depends on these optional fields:**
  - `groundY`, `terrain` and `groundHeight` are optional in `MoveWorld` (`packages/sim/src/saltline/player.ts:201-206`).
  - `baseFloorAt` falls back to `w.groundY ?? 0` (`player.ts:726-730`).
  - `isBelowWalkableFloor` is `y < floor − 1` (`:732-735`), checked before every move (`:621-624`).
  - `tryWalkableAt` places the player at `w.groundY ?? 0` (`:776`), and without `groundHeight` it skips the slab search
    (`:787-788`).
- **Neither client wrapper forwards them:**
  - `surfaceWorld()` (`packages/saltline/src/net/local-player.js:195-221`) is the online prediction world. Path:
    `online.js:629` → `new NetClient({ world })` (`online.js:669`) → `Predictor` (`packages/netcode/src/client.ts:306-307`)
    → `stepPlayer(this.world, …)` (`packages/netcode/src/prediction.ts:331`).
  - `liveWorld()` (`local-player.js:162-189`) is the `?core=shared` world (`installSharedCore`, `:236`).
- **The result:**
  - Wherever the floor is below −1 m, the client "rescues" a player who is standing still.
  - Wherever the floor is 4 m or more above 0, the client does not rescue a player 5 m under it.
- **Same-bake comparison** (`vgame016-campus.mjs`, using a wrapper with exactly `surfaceWorld()`'s fields):
  - Standing for 3 s at the 7 low and mid-low points: 9 rescues, 108 damage, dead. The server World: 0 rescues.
  - 5 m under at the 2 high points: no rescue, 100 health. The server World: 88.
- **Online:**
  - The server is authoritative and correct, and health comes from server events, so players do not die.
  - The predicted position does keep "rescuing" towards y 0 and getting corrected.
  - All 11 arenas are `usable` match arenas. `vgame016-arenas.mjs` measured how much of each arena's walkable surface is
    below −1 m (top surface, 2 m grid, radius 110 m):
    - **3rd & West 77.3 %, Union & Stewart 59 %;**
    - Krach 27 %, Slayter Hill 21.7 %;
    - Lawson 9.6 %, Founders 7.6 %, Honors 4.1 %, Bell Tower 2.3 %;
    - Stadium, Cary and the statue 0 %.
  - I did not run an online session to see this end to end.
- **Affects:**
  - V-NET-023 (OPEN): `pnpm net:checks lag` will not see this unless it includes a low arena such as 3rd & West or Union.
  - V-GAME-001 (OPEN): single-player on `packages/sim` starts from `installSharedCore`.
  - The `?core=shared` dev hook: players die standing in low areas.
- **Likely fix (the planner's call):**
  - Both wrappers forward `terrain`, `groundY` and `groundHeight`. For `liveWorld`, take them from `G.terrain.heightAt`
    and the client physics.
  - Add a test that steps `stepPlayer` through `surfaceWorld(bake.world)` at a low campus point.

**Notes** (not acceptance failures; fix later or owner decision):
- **"Nearest" is measured at ground level.**
  - Pinched on an upper floor (slab top at 4.0 m), the rescue moves the player down to the ground, 4.01 m away. A free
    spot on the same floor is 2.32 m away.
  - Cause: `tryWalkableAt` tries the terrain or ground height, then one slab up to 1.2 m above it (`player.ts:766-803`).
  - The requirement says "nearest valid walkable point".
- **The stuck timer is hidden state.**
  - It lives in a `WeakMap` (`player.ts:491`, used at `:669-679`) and is not part of `writePlayerState`
    (`packages/sim/src/saltline/state.ts:216-222`, `MOVE_STATE_BYTES` 111).
  - A player state copied at tick 60 of a pinch rescues at tick 180, 60 ticks late.
  - The Predictor's reset-and-replay (`prediction.ts:234-245`: reset to tick 50, then replay 10 commands) rescues at tick
    110, 10 ticks early.
  - So server and client can disagree on when a stuck player is rescued (V-NET-023, V-NET-017).
- **`lastSafe` only updates above y −0.5** (`player.ts:648`). It is the fallback when no walkable point is found near the
  player, so in low areas it can be stale.
- **Evidence** (branch `agy/ft-verifier-atharv`, `.agyfleet/verifier-data/1c302fb0/`): `ftv-vgame016-probe.txt`,
  `ftv-vgame016-campus.txt`, `ftv-vgame016-arenas.txt`, `ftv-vgame016-browser-shared.txt`,
  `ftv-vgame016-browser-at.txt`, and the per-frame logs `vgame016-browser-*-samples.json`.

## dev `8782b502` (seventh + eighth combined bakes; mains power, macOS Low Power Mode)

**What changed since `1c302fb0`** (47 commits, 137 files; `packages/sim`, net and netcode untouched apart from the golden
fixture):
- Seventh bake `b111ae40` (world 3682c9e4 → 779fe9cd): Stanley Coulter (new `lib/stanley-coulter-interior.js`), Wetherill,
  roomkit B9 (`worship` / `chancel` types for University Church) and the 6 m meeting-table cap, HOVD/BRNG/ELLT nits,
  render-only light cuts (armory 28 → 8, mackey 24 → 8, windsor 12 → 8), cordova/honors/g4-west-kit canvas work.
- Eighth bake `8782b502` (world 779fe9cd → c1ea2c88): MSEE two-storey atrium (grand stair through a hidden terrain
  sink), roomkit `aebf0e9f` covMerged (`cov-ag-forestry` = layouts cov-eel + cov-fprd; `cov-stadium-health` = cov-heine
  + cov-jnsn + cov-push), the University Church chancel roof and arched windows, the kit sun fill (`materials.js`),
  trec/union texture cuts, SC/ELLT nits.
- Boxes 101,045 → 104,728. 88 interiors have boxes (86 at `1c302fb0`; new: cov-ag-forestry, cov-stadium-health).

**Conditions.** Baseline 19:24–19:38 EST on AC (charging, 47 → 60 %). The A/B control ran 19:38–19:43; the charger
was unplugged at 19:41:01 (`pmset -g log`), so its last arena poses and its last bench ran on battery (marked below).
The CPU re-checks and the roomkit checks after 19:44 are functional only, on battery. An agy server restart then killed
this session before the report was pushed, and the battery ran flat overnight; the reboot wiped the roomkit logs and
shots, so I re-ran the LIGHT evidence on the same build on 12-08 (see "Re-run 12-08" below; that machine state is
much slower, so it gives no fps or load numbers). Headless Chrome 158 with `--use-angle=metal`. Load average 2.7–4.4,
with Antigravity and agy open; `spotlightknowledged` used about 70 % of one core during the benches.

**Skew: macOS Low Power Mode is on, on mains as well as battery.** `pmset -g custom` shows `powermode 1` under both
"Battery Power" and "AC Power" (0 = automatic, 1 = low power, 2 = high power). It caps the GPU and CPU clocks, so every
number in this section is lower than it would be in automatic mode, and none of them can be compared with the
`2fc31d23` baseline taken this morning. I did not change the setting: it is the owner's. To separate code from
power mode, I re-ran the old baseline sha `2fc31d23` under the same conditions, between two runs of `8782b502`
(below, "A/B control"). The other skews are unchanged from the `2fc31d23` section: verify:gpu benches at High (shooter)
and Ultra (walk), 1440×813; the arena tools run q=medium, 1440×900; alt-world-shots is vsync-capped at 60.

### `pnpm verify:gpu` (`tools/hifi/ft-lock.sh node tools/gpu-verify.mjs --no-build`)

**PASS** in 183 s (157 s at `2fc31d23`):
- Every scenario booted, with 0 console errors and 0 failed hotspot modules.
- 88 interiors have boxes (86 at `1c302fb0`, 75 at `2fc31d23`).
- Terrain: bell −0.19, slayter 25.64. Sun 6.50 `#ffecd1`. 5 probes. Shooter spawn on the ground (−3.6 / −3.6).

| Scenario | Hotspots | Draw calls / tris | fps (Low Power Mode) | `2fc31d23` this morning (automatic mode) |
|---|---|---|---|---|
| shooter | 197 | 1088 / 2.70 M | – | 1080 / 2.68 M |
| machines | 184 | 876 / 2.32 M (enemy probe still `null`) | – | 1144 / 2.80 M |
| walk | 208 | 1241 / 2.39 M | – | 1160 / 2.64 M |
| bench-shooter (uncapped, High) | 202 | 889 / 2.68 M | **54.9** (549 frames / 10 s) | 76.5 |
| bench-walk (uncapped) | 202 | 863 / 2.59 M | **57.1** (572 frames / 10 s) | 81 |

### Cold first visit, 2.4 Mbit/s + 30 ms

Command: `node tools/load/trace.mjs packages/saltline/dist <out> --kbps 2400 --latency 30`, then
`node tools/load/report.mjs <out>`. Local static server (127.0.0.1, http/1.1), temp-profile Chrome.

- **Ready after 41.0 s** (levelReadyAt 40561 ms, of which the level build took 35999 ms). First frame at 40.7 s. Every
  request had finished by 235.9 s.
- **Before ready:** 329 requests, **9.27 MB** (models/data: 7 files, 4.59 MB; js: 307 files, 4.41 MB).
- **At ready:** 210 requests totalling 48.01 MB are still in flight, 205 of them images (46.57 MB). Overall: 757
  requests, 64.18 MB.
- **Critical path:** unchanged: `/campus/hifi/terrain-rg16.h16.gz` (3.13 MB, 6.0 → 19.3 s), then the statue GLBs at
  28.7–31.4 s. No request errors.
- **Against `2fc31d23` (36.0 s, 8.46 MB; automatic mode):** +5.0 s and +0.81 MB, but most of it is the power mode:
  - The hifi boot stage `hotspots` (CPU-bound) took 17,033 ms against 13,695 ms; `terrain` (network-bound) is the same
    (13,442 against 13,413 ms).
  - The same boot without the network throttle (arena runs) is 8.8 s for `2fc31d23` in Low Power Mode and 9.1 s for
    `8782b502`, against 6.7 s for `2fc31d23` this morning: Low Power Mode accounts for about 2.1 s of that boot, the
    code for about 0.3 s (+3 %).
  - Of the +0.81 MB, 0.62 MB is files that were requested at the same point of the boot but finished before the later
    ready this time: `/campus/ctx/veg.bin` (0.50 MB; at `2fc31d23` 33.5 → 39.0 s, after ready; now 37.1 → 39.7 s),
    `union/north-wing.jpg` (0.08 MB) and three Saira Condensed woff2 subsets. The other 0.19 MB is module growth (js
    4.22 → 4.41 MB, e.g. the new `cov-stadium-health` chunk, 0.07 MB).

### A/B control: the drop is Low Power Mode, not code

Same tools and the same `.devbuild` worktree, checked out and rebuilt at each sha
(`.agyfleet/verifier-tools/bench-ab.sh`, `gpu-verify --no-build --only=bench`; arena via `arena-perf.mjs`, CPU 2×,
q=medium, 1440×900). The builds really differ: 578 → 594 modules, 75 → 88 interiors in the bench probe.

| | `2fc31d23` this morning (automatic, AC) | `2fc31d23` (Low Power, AC) | `8782b502` (Low Power, AC) | `8782b502` (Low Power, battery) |
|---|---|---|---|---|
| bench-shooter fps | 76.5 | 55.1 | 54.9 | 54.2 |
| bench-walk fps | 81 | 60.6 | 57.1 | 59.7 |
| arena CPU 2×, mean of 14 poses | 47.4 | 38.6 (about poses 8–14 on battery) | 39.0 | – |
| arena boot to ready, no throttle | 6.7 s | 8.8 s | 9.1 s | – |
| when | 09:00–09:20 | 19:38–19:42 | 19:24–19:37 | 19:42–19:43 |

- **Same sha, automatic → Low Power:** bench −28 % (shooter) and −25 % (walk); arena CPU 2× −18.6 % (every pose
  −9.8 to −22.7 %); boot +2.1 s.
- **Same mode, `2fc31d23` → `8782b502`:** bench-shooter −0.4 % and −1.6 %, bench-walk −5.8 % and −1.5 %; arena CPU 2×
  +1.1 % (every pose between −1.2 % and +4.2 %); boot +0.3 s (+3 %). All inside the 10 % rule: **no fps regression.**
- Battery made no visible difference in Low Power Mode: the 8782b502 battery bench is within −1.3 % / +4.6 % of the AC
  one, and the 2fc31d23 poses measured after the unplug (honors to third-west) match 8782b502 on AC within 1.7 %.
- **New like-for-like baseline (Low Power Mode, AC):** bench 54.9 / 57.1, arena CPU 2× mean 39.0, boot 9.1 s. The
  automatic-mode baseline stays `2fc31d23` (76.5 / 81, 47.4, 6.7 s).

### Arena (q=medium, 1440×900)

- **1×** (`tools/alt-world-shots.mjs`, vsync-capped): all 14 poses at 59.9–60.2 fps, as at `2fc31d23`. Ready after
  9.2 s (boot 11,551 ms, hotspots 8,992 ms), against 7.0 s this morning in automatic mode.
- **CPU 2×** (`arena-perf.mjs`), Low Power Mode, AC:

| Pose | `2fc31d23` automatic | `2fc31d23` Low Power | `8782b502` Low Power | Δ same mode |
|---|---|---|---|---|
| belltower-n | 46.2 | 38.0 | 38.9 | +2.4 % |
| belltower-s | 40.2 | 32.0 | 32.5 | +1.6 % |
| belltower-e | 46.3 | 37.6 | 37.7 | +0.3 % |
| belltower-w | 40.9 | 33.0 | 32.6 | −1.2 % |
| union | 54.2 | 43.2 | 45.0 | +4.2 % |
| founders | 43.2 | 33.4 | 33.8 | +1.2 % |
| lawson | 43.5 | 34.8 | 35.9 | +3.2 % |
| honors | 40.1 | 31.3 | 31.3 | 0.0 % |
| krach | 37.0 | 29.0 | 29.5 | +1.7 % |
| stadium | 60.0 | 54.1 | 54.3 | +0.4 % |
| cary | 59.4 | 48.4 | 48.7 | +0.6 % |
| slayter | 51.9 | 43.9 | 44.4 | +1.1 % |
| statue | 48.4 | 40.3 | 40.6 | +0.7 % |
| third-west | 51.7 | 41.0 | 40.7 | −0.7 % |
| **mean** | **47.4** | **38.6** | **39.0** | **+1.1 %** |

  The lowest poses are krach (29.5; two frames over 50 ms) and honors (31.3; two frames over 50 ms, max 133 ms). The
  `2fc31d23` Low Power run has the same spikes (honors 3 frames, max 133 ms; krach 1), so they are not new.
  0 console errors in every run.

### CPU re-checks (`8782b502`)

- `npx vitest run packages/sim`: **330/330** (14 files). `vision-movement.test.ts`: **21/21**.
- `node tools/swarm/vision-lint.mjs docs/final-vision.md --release`: rc 0, 880 requirements, 0 errors.
- In `packages/sim` only the golden fixture changed (205,627 → 205,622 bytes); `net/local-player.js` is unchanged. So the
  8 VERIFIED requirements hold.
- **V-GAME-016 client gap: still open on the new bake.** `vgame016-campus.mjs` on bake `c1ea2c88` (104,728 boxes) gives
  the same table as on `3682c9e4`: the server World rescues correctly at all 10 points with 0 false rescues, while the
  `surfaceWorld()` wrapper (`packages/saltline/src/net/local-player.js:195-221`) kills a player standing on the 7 low
  points (9 rescues, 108 damage in 3 s) and misses the rescue 5 m under the 2 high points.

### Roomkit LIGHT review: B9 (`world-univ-church` worship/chancel) + covMerged (`aebf0e9f`)

**PASS** under the LIGHT rule (DECISIONS, Ojas, 12-07): the issues below are fix-later.

**Diff scope** (`roomkit-scope.mjs` over the 6 layouts and 6 plan files) is clean: geometry plus coarse room types.
- The only strings are:
  - the building codes EEL, FPRD, RHPH, JNSN, PUSH and "1663";
  - the module paths;
  - the room types, including the new `worship` and `chancel` (`retype` in `tools/plans/buildings/world-univ-church.json`);
  - the provenance line "Purdue FMS floor plans (internal, not redistributed); geometry only";
  - one cov-jnsn note ("ground floor only …").
- There are no room names or numbers, no department labels and no plan images.

**`tools/plans/check.mjs cov-eel,cov-fprd,cov-heine,cov-jnsn,cov-push,world-univ-church`: OK**, 3/3 modules, 34 poses.

| Layout (module) | Interior draws / tris | Rooms reached | Entrances | Stair core |
|---|---|---|---|---|
| cov-eel (cov-ag-forestry) | 7 / 2.4k | 17/19 (restroom, service; 97 % of the area) | 2/2, sill 0.05 | – |
| cov-fprd (cov-ag-forestry) | 9 / 4.0k | 25/25 | 1/1, sill 0.45 | – |
| cov-heine (cov-stadium-health) | 9 / 22.2k | 92/92 | 1/1, sill 0.05 | 1/1 flights, landing 3.95 |
| cov-jnsn (cov-stadium-health) | 9 / 5.3k | 36/37 (service) | 2/2, sill 0.05 | – |
| cov-push (cov-stadium-health) | 9 / 9.4k | 67/68 (restroom) | 1/1, sill 0.10 | 1/1, landing 3.40 |
| world-univ-church | 10 / 6.2k | 27/27 | 1/1, sill 1.00 (the portico) | – |

Every layout also passes these checks:
- deterministic colliders;
- 0 coincident faces;
- 2 lights and no shadow casters;
- 4–5 textures, none over 1024 px;
- worst build slice 4.49 ms, against the 8 ms limit.

**Saltline smokes and the capsule walk (12-07, on battery):**
- Smokes `?at=cov-stadium-health&interiors=eager` and `?at=world-univ-church&interiors=eager`: rc 0, ready in about 14.6 s, 0 console errors.
- `rk-walk.mjs cov-heine`: 11.70 m in 3 s, past the lobby, 0 errors.

**Shots** (alt-world-shots, 1440×900). The covMerged rooms are fine:
- cov-heine lobby and landing;
- the cov-eel room and cov-fprd lobby;
- the cov-jnsn and cov-push rooms.

The church nave works as a church:
- pews and a centre aisle;
- arched windows;
- timber trusses;
- the chancel cross.

**Fix-later 1: the University Church annex rooms show the wing roofs inside them** (render-only; colliders are fine).
- **Raycast** from the `world-univ-church-room` pose. The camera is at (364.63, −0.39, 122.95), looking north into the east-wing lab.
  - The first hit is `Mesh < world-univ-church-near` (MeshStandardMaterial #ffffff, double-sided) at y 2.30–2.53. Its normal (−0.39, 0.92, 0.01) is a roof slope.
  - The room-kit ceiling (`interior_roomkit_ceiling`) is behind it at y 3.01.
- **Cause:** the room kit has one ceiling height for the whole building. The module's wings are lower than that ceiling:
  - The kit ceiling: `tools/plans/buildings/world-univ-church.json:16-17` floors `{ y: 1.0, ceil: 5.0 }`, which puts the ceiling 6.0 m above the kit base (y −2.99 + 6.0 = 3.01).
  - EAST wing (`packages/saltline/src/campus/hotspots/world-univ-church.js:69-70`): `top: 5`, slate hip roof `pitch: 3`.
  - CROSS wing (`:65`): `top: 4.2`, hip roof `pitch: 2.6`.
- **What it looks like:** the hip planes come down through the room-kit ceiling near every wing wall.
  - East-wing lab: a dark slate band along the wing's west wall (the right of the shot; the raycast hits are within
    1.5 m of that wall at x ≈ 363.1–363.8).
  - Cross-wing storage room: the roof covers most of the ceiling.
  - Cross corridor: roof triangles over the corridor, and dark roof planes cutting the right-hand wall.
- From outside (aerial from the south-east) the roofs are intact, so the problem is interior-only.
- A fix needs per-wing ceilings or roof heights that agree. I am only describing it, not prescribing.

Shots: `2026-12-07-atharv-8782b502-rk-church-annex-roof.jpg` (the raycast pose) and
`2026-12-07-atharv-8782b502-rk-church-cross-store.jpg`.

**Still open from earlier batches:**
- horticulture's free-standing door casing (`roomkit/dress.js:206ff`) is still there at this sha;
- `reference/floorplans/` is not in `.gitignore`, while `tools/plans/README.md:7` calls it gitignored (0 files are tracked);
- cov-heine's stair landing faces the brick inner face of the façade. This is the known "upper floors solid" gap, not new.

### Re-run 12-08 after the restart (same build `8782b502`, AC, Low Power Mode): functional only

The reboot wiped `/tmp`, so I re-ran the LIGHT evidence (logs in the session branch,
`.agyfleet/verifier-data/8782b502/light/`):
- check.mjs gives identical numbers.
- The raycast gives the same first hit: the module roof at y 2.30–2.53, below the kit ceiling at 3.01.
- I added shots of the cross wing and the east lab.

**The machine is much slower than on 12-07 at the same build**, so this re-run gives no fps or load numbers:
- the same 9 shot poses render at 12–17 fps instead of 60;
- boot to ready takes 21–23 s instead of 9.2 s;
- the `hotspots` boot stage takes 12.6–13.9 s instead of 9.0 s.

The plain smokes and the 3 s walk therefore failed on time only. With the limits relaxed they pass:

| Check | 12-07 (normal machine) | 12-08, default limits | 12-08, relaxed limits |
|---|---|---|---|
| smoke cov-stadium-health | rc 0, about 14.6 s | ready after 20.5 s > `READY_MS` 20000, 0 errors | `READY_MS=40000`: rc 0, ready 23.0 s, 0 errors |
| smoke world-univ-church | rc 0, about 14.6 s | 34.5 s > 20000, 0 errors | rc 0, ready 23.1 s, 0 errors |
| rk-walk cov-heine | 11.70 m in 3 s, PASS | 6.97 m in 3 s, 1.58 m short of the lobby | `HOLD_MS=5000`: 11.82 m, 3.27 m past the lobby, PASS |

The walk covered 2.4 m per wall-clock second at about 15 fps, against 3.9 m/s on 12-07 at 60 fps. I did not check why; a cap on the client's frame step would explain it. It matters only when reading low-fps play-tests.

**Where the slowdown is:** `rafprobe.mjs` serves an empty test page through `tools/chrome.mjs`. The renderer's frame clock and timers are throttled about 5×, with no game load at all:

| Measurement | Result |
|---|---|
| rAF rate | 14.7–15.3 Hz capped, 7.5 Hz uncapped |
| `setTimeout(16)` | fires after a median of 80–97 ms (p90 about 140 ms) |
| `setTimeout(0)` chains | 51–54 per second |
| MessageChannel ping-pong | normal (about 270k/s) |
| Node in the same process tree | `setTimeout(16)` = 18 ms |
| GPU (`ioreg` IOAccelerator) | Device Utilization 24–29 %, both while rendering and idle |

**Ruled out:**
- the display (on during the probes);
- screen lock (not locked);
- `caffeinate -dims` around the probe (no change);
- the GPU path (still ANGLE Metal on the M5 Pro);
- the Chrome version (still 158.0.8127.108);
- a CPU hog (load about 2).

**Likely cause (found 12-08 15:15): this session now runs outside the desktop login session.**
- The battery ran flat overnight and the machine booted at about 12:57 (`uptime`). The agyfleet watchdog's cron `@reboot` job restarted this session at 12:58:36 (`~/agyfleet/watchdog.log`). The desktop login came half an hour later, at 13:30 (`last`).
- So the tmux server, agy, Node and every headless Chrome they launch run in cron's background session. LaunchServices registers the headless Chrome as `type="BackgroundOnly"` in audit session 100001, with no audit user (`lsappinfo list`). The desktop apps (the regular Chrome, Terminal) are `type="Foreground"` in session 100002.
- On 12-07 the session had been created by hand from the logged-in desktop (00:14), and the same build rendered at 60 fps.
- That would explain why Chrome's timers and frame clock are throttled while Node's timers in the same process tree are not.

I have not proven it: that needs the session restarted from the desktop, which only the operator can do.

Also ruled out since (read-only checks):
- the post-reboot media analysis: the GPU is idle now (Device Utilization 2 % at 15:09) and the throttle is unchanged (three more probes at 15:09–15:15: rAF 14.3–17.1 Hz capped, `setTimeout(16)` median 81–89 ms);
- a thermal or performance limit: `pmset -g therm` has none recorded.

**Owner ask (Atharv): restart this session from the desktop.** In a Terminal on the logged-in desktop:
1. `agyctl stop ft-verifier-atharv` (that is `~/agyfleet/agyfleet stop ft-verifier-atharv`; the conversation is kept);
2. `tmux -L agyfleet ls` must then report no server. The cron-started tmux server has to exit, otherwise the new session starts inside it again;
3. `agyctl start ft-verifier-atharv`.

My first step after that is `rafprobe.mjs`. A healthy machine shows `rafEmpty` about 60 Hz and a `timeout16` median of about 17 ms. After any future reboot the cron restart will do the same again, unless the session is restarted by hand after login.

Until then I take functional checks only and say so.

### Task verdicts

None. `tasks/merged/` is empty, and there is no `perf/*.md`.
- T-0005 and T-0003 stay reopened.
- The claims on T-0003 (ft-worker-1) and T-0058 (ft-worker-2) date from 12-07 morning.

### Requirements

- **No score changes.** The 8 VERIFIED requirements hold at `8782b502` (see the CPU re-checks above):
  V-DONE-008, V-GAME-002, V-GAME-005, V-GAME-007, V-GAME-008, V-GAME-016, V-GAME-020, V-GAME-021.
- V-GAME-016 stays VERIFIED with the client-wrapper gap noted (unchanged code, same evidence as the `1c302fb0` re-check).
- **Waiting for the M1:** none. **Awaiting owner play-test:** the [human] line of V-DONE-002.

### Regressions

None:
- `verify:gpu` passes with 0 console errors.
- The A/B control in the same power mode shows every fps number within −5.8 … +4.2 % of `2fc31d23`. All inside the 10 % rule.
- The cold-visit growth is power mode plus earlier-finishing files.
- The 12-08 timing failures are the slowed machine: the same build passed the same checks on 12-07, and passes with relaxed limits.

### Gaps and owner asks (not regressions)

- **P0, still open:** the V-GAME-016 client wrappers in `net/local-player.js:162-221` drop `terrain`, `groundY` and `groundHeight`. Online prediction and `?core=shared` kill players on low ground. See the `1c302fb0` re-check.
- **Owner (Atharv), power:** for fps comparable with 12-07 morning, set Low Power Mode to "Never" or "Only on Battery" for mains power.
- **Owner (Atharv), session:** restart this agyfleet session from the logged-in desktop (see "Re-run 12-08"). Since the cron restart after the 12-08 reboot, headless Chrome runs about 5× slow.
- Unchanged from earlier sections:
  - V-EXP-018 has no sign-name scanner;
  - the minimap shows `pretty(id)` labels (`travel-menu.js:339`);
  - the WALC donor name (`g1-core-walc.js:112`, T-0064).

### Shots

- [world-univ-church: the east-wing slate roof inside the lab, below the room-kit ceiling](shots/2026-12-07-atharv-8782b502-rk-church-annex-roof.jpg)
- [world-univ-church: the cross-wing roof over most of the storage room ceiling](shots/2026-12-07-atharv-8782b502-rk-church-cross-store.jpg)
- [world-univ-church: the nave with the worship/chancel types (pews, aisle, chancel cross)](shots/2026-12-07-atharv-8782b502-rk-church-nave.jpg)
- [cov-stadium-health: the cov-heine lobby (covMerged)](shots/2026-12-07-atharv-8782b502-rk-cov-heine-lobby.jpg)
