# FolkTown build status

The handoff file. Update it at the end of every work package, so a session that hits a usage limit or loses its transcript loses nothing.

## The final vision and the agent swarm (6 December 2026)

[`docs/final-vision.md`](final-vision.md) is the end-state spec: every requirement has a `V-…` ID and acceptance checks, and it overrides the implementation plan where they disagree. Long-running agy sessions (on data.cs.purdue.edu under Rithvik's and Ojas's accounts, plus a GPU verifier on each of Atharv's and Ojas's M5 Pro MacBooks whenever they are awake) work towards it; the `[perf]` budgets are measured weekly, by hand, on Rithvik's M1 Air. They coordinate through one shared task queue on the orphan `swarm` branch: `SCOREBOARD.md` shows each requirement's state, `tasks/` holds the queue, `QUESTIONS.md` holds what agents need humans to decide. Read `swarm/README.md` on that branch; the tool is `pnpm swarm` (`tools/swarm/swarm.mjs`). Agents merge to `dev` only after the checks pass; only people release `dev` to `main` and deploy the live server. This file stays the handoff for people; agents hand off on the `swarm` branch.

## Swarm batch 2 (7 December 2026, 02:57 EST): ON DEV, NOT ON MAIN

- **T-0003** (`V-PERF-005`, `V-PERF-006`, `V-PERF-007`, merge `1c54d069`): added one-command `pnpm verify:perf` (`tools/perf/verify-perf.mjs`), deterministic 300 s scenarios `S1`–`S8` (`tools/perf/scenarios.mjs`), dry-run fixtures, report generator (`docs/perf-report.md`), and M1 baseline enforcement.
- **T-0017** (`V-DONE-007`, `V-NET-017`, merge `dc63b16b`): eliminated child-startup races in `tools/net/follow-site.{mjs,test.ts}`, dynamic Xeon `cpuMHz` race in `packages/server/test/runtime.test.ts`, and cross-libm `Math.sin`/`Math.cos` 1-ULP false failures in `determinism.test.ts` (`76/76` test files green on Linux `x86_64`).
- **T-0002** (`V-DONE-001`, `V-DONE-002`, `V-OPS-012`, `V-EXP-016`, merge `4a9d7eee`): added `tools/compliance-scan.mjs` (+ 11 tests), `tools/denylist-names.txt` (347 real names), and `tools/allowed-hosts.txt`.
- **T-0018** (`V-NET-018`, merge `3f4936df`): added `tools/net/collision-bake-node.mjs` (+ reproducibility tests) for pure-Node campus collision baking and `--check` (22,500 probes vs world `a8e9df6b…`, zero Chrome).
- **T-0005** (`V-PERF-008`, `V-PERF-024`, merge `edadfeb5`): added headless pure-Node 12-pose draw-call, shadow-draw, and triangle regression gate (`tools/pose-budget.mjs`, `tools/pose-budget-baseline.json`, `tools/pose-budget.test.ts`).
- **T-0004** (`V-GAME-002`..`008`, `V-GAME-016`, `V-GAME-018`, `V-GAME-020`, `V-GAME-021`, merge `a8d6fd7b`): added P0 movement speeds/lockouts, out-of-world & 2 s stuck rescue, per-mode health regen, cosmetic-invariant hit volumes, non-mutating render interpolation, and data-driven weapon mobility/TTK tuning in `packages/sim/src/saltline/{player,tuning}.ts` (+ 21 tests). Colliders unchanged (world `a8e9df6b…`).

## Swarm batch 1 (7 December 2026, 00:39 EST): ON DEV, NOT ON MAIN

- **T-0001** (`V-DONE-005`, `V-DONE-006`, `V-DONE-008`, merge `9f9aba55`): added `tools/vision-check.mjs` and `tools/vision-check.test.ts` (11 tests) to lint `docs/final-vision.md`, enforce 1-to-1 parity with `SCOREBOARD.md` (880 requirements, 0 open decisions), and verify six-field RC evidence rows. Colliders unchanged (world `d0b4afb2…`).

## v1.0.0 (2 December 2026): START HERE

**Atharv and Ojas (and your agents):** what each of you needs to do after the release is in [team/v1-handoff.md](team/v1-handoff.md); its branch workflow is superseded by the paragraph below.

**Atharv's next agent:** start with [team/handoff-2026-12-06.md](team/handoff-2026-12-06.md): where `main` and `dev` stand, how to run the self-deploying servers and the load measurements, the rules, and the ordered list of server, frame-rate and loading work.

**Branches:** two long-lived branches since 3 December. `main` is production: Vercel deploys every push to it to `https://folktown.vercel.app`. `dev` is for testing: merge finished work into it, check its preview (`https://folktown-git-dev-rithvikpkx-7614s-projects.vercel.app`), then merge `dev` into `main`. Work on a short-lived branch off `main`. `v1-release`, `high-fidelity-alternate`, `multiplayer` and `mvp` were deleted once `main` held all of their commits; the tag `v1.0.0` marks the release. The sections below date from before the merge: their branch instructions (`v2-walk`, `mvp`, "don't merge to `main`") no longer apply.

**What v1 holds:** Ojas's whole-campus map from `high-fidelity-alternate` (the 3D minimap, fast travel and flying), Rithvik's Stewart Center with its walk-in interior and the WALC and Armory interiors, Ojas's `personalize-game` (the Folk University ID card, skins, the hammer, Moonship enemies), and Atharv's online play from `multiplayer`. The Collision bake was ported to the map's two-level terrain (bake version 2) and re-baked: world id `7c470831…`. Ojas's map merges of 2 December re-baked it again (`68d93502…`), and the collision corrections of 3 December once more (`05e6bb4c…`), and the bench fix of 4 December again: the world id on `main` is `dfca46d7…`.

**Online play:** works on the site. The game server was last deployed on 4 December with the bench fix (`pnpm deploy:server`, see `docs/multiplayer.md`), and `/healthz` reports world `dfca46d7…`, the same as the site. When the colliders change, re-bake, then deploy the server right before the site, or the server refuses clients with 4003.

**Testing a branch online (on `dev` since 5 December; a branch made before then needs `dev` merged in first):** nobody deploys a server for testing any more. The `dev` preview and every other branch preview play on servers that take their builds from the previews themselves (`docs/multiplayer.md`, "The dev server" and "Test servers"). **Agents:** when the person you work with wants to try a branch online, or you have pushed a branch that changes the colliders or the server, ask them whether to start a test server; on a yes run `pnpm test-server up` (push the branch first), and `pnpm test-server down` when they are done or the branch is merged. `pnpm test-server status` shows who holds what. A branch whose server and world are the same as `dev`'s needs none. The live server is still deployed by hand, right before a release to `main`. After a terrain re-bake run `node tools/terrain-pack.mjs` and commit what it writes; `pnpm test` and the preview's build fail until then.

**Checks on v1 (2 December, on an M1 MacBook with 16 GB):**
- `pnpm test` (78 files, 1500 passed, 3 skipped) and `pnpm -r typecheck` pass. The Collision bake's 22,500 probes agree with the game, and the golden traces are current.
- The shooter and walk smoke checks load with no console errors.
- `pnpm net:checks` passes all four cases: drop and takeover on the first run, lag and names on the second. On the first run the lag case stalled for 10 s after joining; the pre-merge `multiplayer` build also failed two of its checks on this machine. The names case flagged the head's non-blocking font sheet (it has an `onload`), so the check now looks only in the body.
- The two-window check passes 18 of 21 on each of two runs; the pre-merge build passes 21 of 21 on the same machine. The two checks that fail both times time the second tab's frames. v1 draws 31–34 frames a second in each of the two tabs, against 41–44 for the pre-merge build, and less evenly (known gap 111).
- A 1-minute soak of 4 Rooms of 16 Bots kept the Tick at 0.94 ms on average, with no late Ticks. Memory peaked at 275 MB (known gap 108).

## Servers that deploy themselves: the dev server and test servers (5 December 2026): ON DEV, NOT ON MAIN

Until now only the holder of the panel key could put a world on a game server, so a branch that re-baked the collision could not be played online until he deployed. Now a server takes its build from the site's preview:

- **The site's build** (`tools/net/site-build.mjs`, which `vercel.json` runs) also builds the game server and serves it at `/server/server.mjs`, listed with the Collision bake in `/server/manifest.json`. Its version is made from the contents (`site-` and 12 hex digits), and is the same on Vercel and on a laptop.
- **A follower** (`tools/net/follow-site.mjs`, on the server as `follow.mjs`) runs the game server, reads that list every 20 s, and on a new version downloads what changed, checks the SHA-256s, drains, swaps and restarts. A build that does not stay up 30 s is taken back out.
- **The dev server** (DanBot "Dev Server", `af2d7cbd`, node Dono-01, `wss://folktown-dev.duckdns.org:2089`) follows the `dev` preview for good.
- **Ten test servers** follow whichever branch preview claims them and run nothing otherwise: `t5` to `t10` on the dev server's node, behind its name and certificate, and `t1` to `t4` on the live server's node, behind the live server's. `up` takes `t5` to `t10` first, so testers stay off the live server's computer. `pnpm test-server up` claims one for the branch that is checked out, `down` gives it back, `status` shows them all. A claim is a ref, `refs/test-servers/<slot>/<preview host>`, so push access is all it takes.
- **A preview's page** is built with the list of servers and joins the one whose `/healthz` reports the version in its own manifest (`packages/saltline/src/net/servers.js`). Production is unchanged: one server, its address from `VITE_GAME_SERVER_URL`.

Checked on 5 December:

- The preview of the branch this was built on (`https://folktown-git-claude-purdue-sho-9ef1b1-rithvikpkx-7614s-projects.vercel.app`) was claimed with `pnpm test-server up`: `t1` went from idle to the preview's build (`site-8d8e1ec1152f`, world `bac211ac…`) by itself, and a headless Chrome on the preview created a Room on it (the server showed 1 Room, 1 player; no console errors).
- The version built on Vercel is the one a local build of the same commit gives.
- Once this was on `dev` and the dev server had its name and certificate (`folktown-dev.duckdns.org`, issued 5 December), the dev server took the `dev` preview's build by itself and a headless Chrome on the `dev` preview created a Room on it. Before the certificate existed the same check passed on `t4`, which held `dev` for an hour.
- `t5`, one of the six servers added that evening, was claimed by hand, took the claimed preview's build, and a browser on the `dev` preview opened a WebSocket to it.
- `pnpm test` passed (66 files, 1,487 tests, 3 skipped), among them the follower against stand-in servers that are real processes, the claim tool against a real git repository, and a whole deploy to the fake panel that ends on the site's build. `pnpm -r typecheck` passes. `pnpm lint` fails only in files this work did not touch (`tools/sv-*.mjs`, `docs/hifi/g4-west-*`, `packages/map-tools/…`, two JSON files under `tools/`).

Not finished:

- **A branch made before this reached `dev` has to merge `dev` in** before it can use the servers, because its preview has to serve `/server/manifest.json` and its page has to look for a server.
- **The certificates are renewed by hand** (known gap 78): `folktown-dev.duckdns.org` runs out on 6 March 2027 and `folktown.duckdns.org` on 2 March 2027. Every server holds a copy, so after a renewal the dev server and the test servers are deployed again (the commands are in `docs/multiplayer.md`).
- `AGENTS.md` (and `CLAUDE.md`, a link to it) does not mention test servers, because the team's rule is not to edit it until Ojas and Rithvik agree. The instruction for agents is in the START HERE section above and in `docs/multiplayer.md`.
- Known gaps 123 to 125.

## A smaller first download: packed terrain heights (5 December 2026): ON DEV, NOT ON MAIN

The first visit was measured again before anything was changed. The two-minute loads of 4 December were the host's delivery that day: on 5 December the live site was ready 9.7 s into a cold first visit and the `dev` preview after 11.1 s. On a fast line that time is the computer building the campus (165 buildings, none of them the hog). On a slow line it is the download, and the largest single file the start waits for was the terrain.

- **The terrain's heights are served packed** (`packages/saltline/src/campus/terrain-pack.js`): each height is predicted from its three neighbours and only the difference is kept, gzipped. `terrain-rg16.h16.gz` is 3.13 MB where the PNG is 4.88 MB, and the ring 0.29 MB for 0.41 MB. Nothing is rounded: the page gets the same numbers.
- **The PNGs stay**, as the source and for the tools and the bake that read them. `terrain.json` names each level's pack (`pack`) beside its PNG (`file`); the page reads the pack, and the PNG if the pack fails or with `?terrain=png`.
- **After a terrain re-bake run `node tools/terrain-pack.mjs`** and commit what it writes. `pnpm test` and the site's build fail while a pack is missing or does not unpack to exactly its PNG, so a stale one is never served. A `terrain.json` without `pack` entries (what the bake writes) makes the page read the PNGs.

Checked on 5 December:

- In a browser, the terrain grids of the built game have the same SHA-256 read from the packs and read from the PNGs (4,306,176 and 263,069 heights), and `heightAt` answers the same.
- The Collision bake is untouched (world id `bac211ac…`, so nothing to deploy), and `node tools/net/golden-traces.mjs campus --check` is current.
- A first visit of the local build on a line held to 2.4 Mbit/s with 30 ms latency: ready after 42.5 s with 10.4 MB finished, against 49.2 s and 12.3 MB reading the PNGs. Same build, same run, one after the other.
- `pnpm test` passes (67 files, 1,493 tests, 3 skipped).

Not done, and why: coarser height steps would cut the terrain further, but they would move the ground by millimetres and need a new Collision bake. The other two ideas of that day are the next section.

## A sooner start on a slow line: textures wait their turn (6 December 2026): ON DEV, NOT ON MAIN

The start waits for the game's code, the terrain and the two statue models, about 8 MB. It does not wait for textures, but every building asks for its textures as it is built, so on a slow line about 190 textures were downloading beside the files the start does wait for.

- **Textures are held back on a slow line** (`packages/saltline/src/campus/hifi/texture-hold.js`). While the campus is put together, an image asked for through three's `TextureLoader` is queued instead of requested, and all are requested, in the order they were asked for, once the buildings are built. A line counts as slow until a large file has come at 0.75 MB/s or better, or out of the cache; on a fast line nothing is held (the hold opened 1 to 2 ms after it closed in every unthrottled run). `?texhold=1` holds whatever the line, `?texhold=0` never does.
- **A load that code waits for is never held:** one that was given an error callback (a promise around a load, `loadAsync`, a GLTFLoader's textures) and anything at a `blob:` or `data:` address. A held load that a module waited for would stall that module until it is left out of the world after 90 s, so the rule errs on that side. A load nobody waits for that still has an error callback (a colour to fall back to) wraps it in `canWait(...)` to be held: `union.js`, `lib/g2-southeast-sh-kit.js` and the other time of day's sky (`env/sky.js`) do. `window.__hifi.texHold` says what happened (`held`, `passed`, `why`, `ms`, `line`).
- **The statue models are asked for when the builds start** (`hifi/ahead.js`), not when the two statues' own builds come up at the end. A module whose `build` waits for a file exports `ahead()`; the loader calls it as the first build starts, which is when the line goes idle while the processor works through 165 builds. The build takes the bytes with `takeAhead(url)`, or loads the ordinary way when there are none. The loader warns about a file asked for ahead that no build took.
- The rule for module authors is in the header of `hifi/hotspots.js` ("Downloads").

Measured on 6 December, local build, line held to the rate given, each pair one after the other:

| Line | Ready, textures held | Ready, `?texhold=0` | Held? |
| --- | --- | --- | --- |
| 2.4 Mbit/s | 31.6 s (7.6 MB in before ready) | 37.5 s (9.2 MB) | yes, 628 loads, for 23 s |
| 5 Mbit/s | 19.2 s | 20.4 s | yes |
| 8 Mbit/s | 15.0 s | 15.3 s | no: the line showed it is fast |
| 16 Mbit/s | 12.0 s | 11.9 s | no |
| not held to a rate | 9.2 s | 9.2 s | no |

- At 2.4 Mbit/s the same build was ready after 42.5 s before either change (and 49.2 s before the terrain pack): the statue models asked for ahead account for 5 s of the difference, the hold for 6 s.
- **What it costs:** on a slow line the textures start later (30.3 s instead of 25.3 s at 2.4 Mbit/s), so the world is untextured a few seconds longer after the start: 51 textures were in after 60 s against 62, and 131 against 138 after 90 s. An earlier version held on any line under 3 MB/s and until the whole campus was built; at 16 Mbit/s that brought the start 0.4 s forward and made the textures start 4 s later, so the limit came down and the hold now opens when the buildings are built.
- The world is the same either way. With `?texhold=1` and `?texhold=0`, in the shooter and in `?walk=1`: the same modules built (none failed), the same 139 (walk: 135) distinct textures all with their image, the same statue geometry, no console errors. `node tools/net/collision-bake.mjs --check` says the committed bake is current (world id `bac211ac…`, so nothing to deploy), and `node tools/net/golden-traces.mjs campus --check` is current.
- `pnpm test` passes (69 files, 1,519 tests, 3 skipped).

Not finished: these are numbers from this machine with Chrome's line throttle, which serves the site over HTTP/1.1; Vercel serves it over HTTP/2, where all the downloads share one connection. The hold should matter more there, not less, but it has not been measured on a real slow line. Known gap 112 has what is left.

## Eighth combined bake, 7 December 2026 (Ojas's local swarm, branch `ojas/land`): ON DEV, NOT ON MAIN

This is `dev` (`b111ae40`, world `779fe9cd…`) plus the work below, absorbed on `ojas/land` and re-baked once. Each piece passed a verifier before it was absorbed. **When `dev` goes to `main`, the release server must be deployed with it.**

- **MSEE from the plans** (`?at=msee`, `ojas/msee-plan` `9a5fb39b`): the Max W. Brown Atrium.
  - **Interior:** SW and NE arch vestibules, the atrium with three LED-ring pendants and the name wall, a grand stair down to the basement landing (walkable through a hidden terrain sink, the 5th of the 8 global ground holes), the SE hall and an unbranded café.
  - **Facade-base grass band fixed:** `near.userData.liftWith = far` puts the near site on far's lift. Before, it sat 0.41 m low, which buried the forecourt and mall-walk pavers under grass.
- **The roomkit** (`ojas/roomkit` `aebf0e9f`):
  - **Multi-layout covMerged modules:** `cov-ag-forestry` (EEL and FPRD) and `cov-stadium-health` (Heine, JNSN and PUSH) are fitted out from the plans.
  - **University Church:** chancel roof and arched windows.
  - **Kit:** sun fill.
- **Render-only:**
  - perf-tex `4ddd61d6`: the trec and union textures (union 13 → 10).
  - The SC and ELLT nits (`def4f5d2`): SC noSun flat fill, the west-leg windows, the ELLT terrazzo and floor.
- **Tools only:** gate-kit `b142111a`. `interior-budget` counts a texture's users by module (`texUsers`), and the tex-count waivers are re-baselined.

**It changes the colliders: the Collision bake has world id `c1ea2c88…`** (sha256 `c1ea2c8854292514fa123eb85a0fcecfaa36755e5d1fff3efdaa3bc282f9769a`; it was `779fe9cd…`).
- Boxes 101,045 → 104,728; prisms 47,803 → 51,470; 14.6 MB gzipped; 0 boxes dropped.
- All 40 rect audits were re-run on the final build, because the roomkit's shared code changed again. MSEE and its neighbours (msee, me, armshamp) were re-audited after MSEE was merged.
- Two new rects were added:
  - agfor −128, 448, 0, 512;
  - stadh −512, −384, −64, −192. It was widened because the module reaches x −479.
- Three modules' fixes changed:
  - **cov-ag-forestry:** new, 0/0/8.
  - **cov-stadium-health:** new, 0/0/11.
  - **brees:** 3/0/3 → none. The roomkit change makes the old cheek fixes unnecessary; its rect audits clean without them.
- Every other module is unchanged. msee needs no fixes.

- Capsule walks on the new bake:
  - Regression walks: PMU, Hicks, Lilly, Birck, Niswonger, CL50, Rawls, Wang and Math. They match the seventh bake.
  - Physics and Brown Chrome walks pass, with all 27 pushes held. The Knoy walk test passes. `tools/plans/check.mjs` is OK.
  - The verifier's walk of the bake is the gate for the push to `dev`.
- Checks:
  - `pnpm test`: 2,185 passed, 3 skipped. The one failure is `tools/pose-budget.test.ts`, the same as on `dev`.
  - Chrome `collision-bake.mjs --check`: current. `collision-bake-node.mjs --check`: passes, all 22,500 probes.
  - The golden traces: campus re-recorded, `--check` current.
  - `pnpm -r typecheck`; `cpu-check` on all the modules above (28 checks OK).
  - The smoke checks: shooter, `?walk=1&tod=night`, and `?at=` cov-ag-forestry, cov-stadium-health, world-univ-church, union, trec, msee, stanley-coulter, hawkins, elliott and stone-hall with `interiors=eager`. No console errors.

Not in this bake, and planned for a ninth (all passed review, all need the re-bake):
- roomkit `f3a06be0`: the church nave/chancel join, JNSN pads and the FORS layout.
- lilly's sprawl-lift scan `658fba46`: 18 modules' sites, props and trees ride the building's lift.
- Under review: Owen's front door (roomkit `817f187a`), KRCH and FRNY.

## Seventh combined bake, 7 December 2026 (Ojas's local swarm, branch `ojas/land`): ON DEV, NOT ON MAIN

This is `dev` (`1c302fb0`, world `3682c9e4…`) plus the work below, absorbed on `ojas/land` and re-baked once. Each piece passed a verifier before it was absorbed. **When `dev` goes to `main`, the release server must be deployed with it.**

- **Plan-based hero interiors** (laid out from the official floor plans; the plans themselves are not committed):
  - **Stanley Coulter** (SC, `?at=stanley-coulter`, `7775730d`): portal doors → airlock vestibule → bronze storefront → 6-step stair → south corridor → west leg → classrooms A and B. The shell is cut round 5 hollow rects. The west-strip maple moved off classroom A.
  - **Wetherill** (WTHR, `?at=wetherill`, `40f2806e`, then the render-only nits `5b39266d`): lobby flights, Leighty Commons (molecule, display wall, Nobel niche), Catalyst Cafe, and Room 200 with its tiers and stage. Shell solids replace the footprint prism, and the interior-budget waiver is removed.
- **The roomkit** (`ojas/roomkit` `acfb6801`):
  - meeting tables are capped at 6 m; 16 rooms now get two tables end to end;
  - B9: `worship` and `chancel` room types, so University Church gets pews, an open timber roof, a chancel platform and an altar.
- **Render-only:**
  - The HOVD nits (`acd2257a`): full-length portrait, dark rear-hall carpet, warmer walnut, see-through bronze glass, and a beamed stair-hall ceiling.
  - The BRNG and ELLT nits (`0b4f6fef`): the drum-side dado, cream terrazzo and ashlar, and the stair-hall marble.
  - perf `30cf434f`:
    - armory, mackey and windsor each down to 8 real lights, with lightPool fakes;
    - mackey textures 18 → 8;
    - the cordova warm slice 17.6 → 8.9 ms;
    - honors warm 10.9 → 5.6 ms.

**It changes the colliders: the Collision bake has world id `779fe9cd…`** (sha256 `779fe9cd240e4cdc84e2abcbf3cb4e140f602fc3815a31b182c390bc885e13c9`; it was `3682c9e4…`).
- Boxes 100,810 → 101,045; prisms 47,680 → 47,803; 14.3 MB gzipped.
- All 40 rect audits were re-run on the final build, because the roomkit's shared code changed again. Two new rects were added: SC −128, 0, 64, 128 and WTHR 0, 64, 128, 128.
- Only two modules' fixes changed:
  - **wetherill:** the same front-step cheek fixes (2 drops, 4 adds), re-indexed to the new shell solids s73/s74.
  - **world-univ-church:** 0/0/7 → 0/0/6.
- Every other module is unchanged, including stanley-coulter's 5 exterior adds, hawkins 20 and meredith 95.

- Capsule walks on the new bake:
  - Regression walks: PMU, Hicks, Lilly, Birck, Niswonger, CL50, Rawls, Wang and Math. They match the sixth bake.
  - Physics and Brown Chrome walks pass, with every push held. The Knoy walk test passes. `tools/plans/check.mjs` is OK.
  - The verifier's walk of the bake is the gate for the push to `dev`.
- Checks:
  - `pnpm test`: 2,123 passed, 3 skipped. The one failure is `tools/pose-budget.test.ts`, the same as on `dev`.
  - Chrome `collision-bake.mjs --check`: current. `collision-bake-node.mjs --check`: passes, all 22,500 probes.
  - The golden traces: campus re-recorded, `--check` current.
  - `pnpm -r typecheck`; `cpu-check` on all the modules above (28 checks OK).
  - The smoke checks: shooter, `?walk=1&tod=night`, and `?at=` stanley-coulter, wetherill, world-univ-church, hawkins, armory, mackey, windsor, cordova, honors, elliott, beering, hovde and stone-hall with `interiors=eager`. No console errors.

Not in this bake, and planned for an eighth:
- MSEE from the plans (`ojas/msee-plan`): it needs a re-bake, and a render-only threshold fix is pending.
- KRCH (claimed).
- The SC nits and the church nits (the chancel ceiling and the arched windows).
- Multi-layout roomkit support.
- perf's next batch: dsai, trec, union and the 7-texture modules.

## Sixth combined bake, 7 December 2026 (Ojas's local swarm, branch `ojas/land`): ON DEV, NOT ON MAIN

This is `dev` (`2fc31d23`, world `666f6c1a…`) plus the work below, absorbed on `ojas/land` and re-baked once. Each piece passed a verifier before it was absorbed. **When `dev` goes to `main`, the release server must be deployed with it.**

- **Plan-based hero interiors** (laid out from the official floor plans; the plans themselves are not committed):
  - **Elliott** (ELLT, `?at=elliott`).
  - **University Hall** (UNIV, `?at=university-hall`), with render-only nits.
  - **ME** (`?at=me`).
  - **Beering** (BRNG, `?at=beering`): vestibule, commons hall with the cherry panel wall and seal, and the drum Active Learning Classroom.
  - **Hovde** (HOVD, `?at=hovde`): portico, vestibule, hall, corridor, both stairs to the landings, the rear hall and 119.
- **The roomkit** (`ojas/roomkit` up to `77b34a9a`):
  - B6: TSS, BCC, Cov Curtain and Cov Lyle.
  - The furniture fix.
  - B7: FST east, west and central, and Hagle. fst-west is levelled with `baseAt`, and door aprons fill low ground at entrances without a stoop.
  - No coplanar collider faces anywhere (`ca29725f`). `tools/plans/check.mjs` now fails on them.
  - Re-extracted bcc, hagle, horticulture, meredith and stone-hall plans.
  - B8: University Church, the Horticulture greenhouse and Schwartz Tennis.
- **Render-only perf work:**
  - Meredith South atlas (`cc6f7964`): own textures 9 → 6. The g3 southwest kit now loads its textures through the common `tex()`.
  - Ford Dining (`71d34ed3`): own textures 9 → 6, worst warm step 10 → 3.3 ms.

**It changes the colliders: the Collision bake has world id `3682c9e4…`** (sha256 `3682c9e437097e995d579dda6af46dd18f2f17bd2396aa659c974999444a54d8`; it was `666f6c1a…`).
- The bake grows from 13.8 MB to 14.3 MB gzipped: boxes 91,350 → 100,810, prisms 42,066 → 47,680.
- `collision-fixes.json` was spliced per module from raw rect audits, each square with a 32 m margin:
  - every bake-5 rect was re-audited, because the roomkit's shared code changed;
  - the rects next to ME, Hovde, Beering and the church were audited again on the final build;
  - new rects were added for each new module.
- Every module's extent lies inside its rect. One old elliott add lies 1 m west of the Elliott rect. A separate audit of −192, −128, −128, −64 still produces it, so it was kept.
- Modules whose fixes changed:

| audit squares (x0, z0, x1, z1) | modules: drops / raises / adds, old → new |
|---|---|
| −128, −128, 0, 0 | elliott 0/0/77 → 7/0/28 (the old ones were stale) |
| −1024, 192, −768, 320 | fst-central 0/1/14 → 0/0/11, fst-east 0/0/11 → 0/0/12, fst-west 0/0/11 → 0/0/8 |
| −448, 0, −384, 64 | hagle 0/0/5 → 0/0/7 |
| −576, −128, −448, 0 | tss 0/0/5 → 0/0/14, bcc 0/0/23 → 0/0/16 |
| −512, 640, −128, 768 | cov-crtn none → 0/0/8, cov-lyle none → 0/0/11 |
| 320, 64, 384, 192 | world-univ-church 0/0/2 → 0/0/7 |
| −128, 640, 64, 768 | hort-greenhouse 0/0/35 → 0/0/31 |
| −2112, −1088, −1984, −896 | schwartz-tennis 0/0/79 → 0/0/88 |
| −896, 0, −704, 192 | meredith 0/0/21 → 0/0/95 (its plan was re-extracted) |
| 64, −128, 192, 64 | potr 0/0/23 → 0/0/28 |
| −256, 256, −64, 320 | matthews 0/0/12 → 0/0/11 |
| −1216, 192, −1024, 320 | mccutcheon 0/0/31 → 0/0/30; harrison 37 (contents changed) |
| −768, 192, −640, 320 | fowler 0/0/2 → 0/0/1 |
| −64, 384, 0, 640; −320, 448, −128, 576; −640, −640, −512, −512 | agad 5, hansen 15, owen 13 (contents changed) |

Re-audited and unchanged: university-hall none, me 9, beering 1/0/30, hovde 1, and every other bake-5 module.

- Capsule walks on the new bake:
  - Regression walks: PMU, Hicks, Lilly, Birck, Niswonger, CL50, Rawls, Wang and Math. Their wall pushes hold, the same as on the fifth bake.
  - Physics and Brown Chrome walks pass, with every push held. The Knoy walk test passes. `tools/plans/check.mjs` is OK.
  - The verifier's walk of the bake is the gate for the push to `dev`.
- Checks:
  - `pnpm test`: 2,123 passed, 3 skipped. The one failure is `tools/pose-budget.test.ts`, which fails the same way on `dev`.
  - `node tools/net/collision-bake.mjs --check`: current.
  - `collision-bake-node.mjs --check`: passes, all 22,500 probes (22,387 exact, max error 2.2e-11).
  - The golden traces: campus re-recorded, `--check` current.
  - `pnpm -r typecheck`; `cpu-check` on all the modules above (28 checks OK).
  - The smoke checks: shooter, `?walk=1&tod=night`, and `?at=` elliott, university-hall, me, fst-central, fst-west, hagle, tss, cov-lyle, world-univ-church, hort-greenhouse, schwartz-tennis, beering, hovde, meredith-south, ford-dining and meredith with `interiors=eager`. No console errors.

Not in this bake, and planned for a seventh:
- roomkit B9 (church worship room type and more).
- Render-only nits:
  - HOVD's 6 cosmetic nits;
  - BRNG's drum-side dado;
  - ELLT's GH01 floor tone and the band above the marble.
- Stanley Coulter from the plans (claimed).

## Fifth combined bake, 7 December 2026 (Ojas's local swarm, branch `ojas/land`): ON DEV, NOT ON MAIN

This is `dev` (`59e26882`, world `180e7fb9…`) plus the work below, absorbed on `ojas/land` and re-baked once. Each piece passed a verifier before it was absorbed. **When `dev` goes to `main`, the release server must be deployed with it.**

- **Plan-based hero interiors** (laid out from the official floor plans; the plans themselves are not committed):
  - **ARMS** (`?at=arms`), plus a render-only corridor nit.
  - **Stewart** (`?at=stewart`), plus render-only nits (travertine, fog).
  - **Recitation** (`?at=recitation`), plus render/build-only slicing. Also the MSEE NE stoop.
- **The roomkit** (`ojas/roomkit` up to `7875ebcf`, plus the collider fix `758c22e9`):
  - outline walls, dress v2, and Owen, Tarkington and Hampton;
  - batches 3–4: Bindley, Brees, Hawkins, the Hull band, Frieda Parker, Meredith, Cov Haas, Psych Sci and Cov Tel;
  - batch 5: Cov Chas, Marriott and Lambertus;
  - the fixes the verifier asked for in the fourth bake.
- **Collider fix `758c22e9`:** overlapping interior wall rects now collide only where no earlier rect does. Before it, pairs of wall colliders shared a face, and the pure-Node bake check (`collision-bake-node.mjs --check`, run by `pnpm test`) failed on ray ties between them. Hampton alone had 846 such pairs. Now `tools/plans/check.mjs` reports coplanar collider faces.

**It changes the colliders: the Collision bake has world id `666f6c1a…`** (sha256 `666f6c1a7f488591be902abe5d4a83c2c10862e98601951a090223bb64c185b0`; it was `180e7fb9…`).
- The bake grows from 12.9 MB to 13.8 MB gzipped: boxes 74,878 → 91,350, prisms 31,260 → 42,066.
- `collision-fixes.json` was spliced per module from 26 raw rect audits. Each audit square has a 32 m margin, and the splice rect includes it. Every module's extent and all of its old adds lie inside its rect, so each one was replaced whole.
- Modules whose fixes changed:

| audit squares (x0, z0, x1, z1) | modules: drops / raises / adds, old → new |
|---|---|
| −192, −448, 64, −256 | hamp 0/0/137 → 0/0/8 (outline walls), arms 0/0/6 → 0/0/6 |
| −256, 0, 0, 128 | cov-haas 0/0/1 → 0/0/4, world-psych-sci 0/0/2 → 0/0/2, peirce none |
| −256, 256, −64, 320 | matthews 0/0/16 → 0/0/12, stone-hall none |
| −832, 448, −768, 576 | bindley 0/0/11 → 0/0/15 |
| −256, −832, −192, −704 | brees none → 3/0/3 (re-audited after `758c22e9`) |
| −512, −192, −448, −64 | frieda-parker 0/0/2 → 0/0/7 |
| −896, 0, −704, 192 | meredith 0/0/13 → 0/0/21 |
| −640, −640, −512, −512 | owen 0/0/11 → 0/0/13 |
| 64, −128, 192, 64 | potr 0/0/38 → 0/0/23, world-lambertus 0/0/4 → 0/0/4 |
| −320, 256, −192, 320 | world-marriott 0/1/36 → 0/0/12 (the old ones were stale) |

Re-audited and unchanged: stewart 12, recitation none, cov-tel none, cov-chas none, msee none, tarkington 17, hawkins 20, hull-band 63, horticulture 39, agad 5, hansen 15, biochem 11, young-hall none, grissom 17, brown 0/2/2, pao-hall 1/0/49, harrison 37, mccutcheon 31, hanley 7, fowler 2 and shreve 44.

- Capsule walks on the new bake:
  - Regression walks: PMU, Hicks, Lilly, Birck, Niswonger, CL50, Rawls, Wang and Math. Their wall pushes hold.
  - Physics and Brown Chrome walks pass, with every push held. The Knoy walk test passes. `tools/plans/check.mjs` is OK.
  - The verifier's walk of the bake is the gate for the push to `dev`.
- Checks:
  - `pnpm test`: 1,991 passed, 3 skipped. The one failure is `tools/pose-budget.test.ts`, which fails the same way on `dev`. The `collision-bake-node` test passes.
  - `node tools/net/collision-bake.mjs --check`: 22,500 probes exact.
  - `collision-bake-node.mjs --check` with its default 22,500 probes flags 1 ground probe at (−222.2, −1894.8). The probe starts exactly on the top of an older rotated roof box (#3104, top 48.327…), and the pure-Node libm puts that top 1e-14 m higher, so the probe misses it. It is a cross-libm tie, not a geometry change.
  - The golden traces: campus re-recorded, `--check` current.
  - `pnpm -r typecheck`; `cpu-check` on all the modules above (28 checks OK).
  - The smoke checks: shooter, `?walk=1&tod=night`, and `?at=` arms, stewart, recitation, msee, hamp, owen, meredith, bindley, cov-haas, world-psych-sci, cov-tel, cov-chas, world-marriott, world-lambertus, matthews and potr with `interiors=eager`. No console errors.

Not in this bake, and planned for a sixth:
- roomkit `ca29725f`: B6 (tss, bcc, cov-crtn, cov-lyle), furniture placement, B7 (FST east/west/central, Hagle) and no coplanar faces anywhere. The fst-west stoops must be fixed first.
- ELLT (`ojas/ellt-plan` `457595e7`, passed; its 77 stale elliott adds must be re-audited).
- UNIV, ME, BRNG and HOVD.
- The Meredith South atlas and the Niswonger warm split.

## Fourth combined bake, 7 December 2026 (Ojas's local swarm, branch `ojas/land`): ON DEV, NOT ON MAIN

This is `dev` (`3a9d1f95`, world `05370158…`) plus the work below, absorbed on `ojas/land` and re-baked once. Each piece passed a verifier before it was absorbed. **When `dev` goes to `main`, the release server must be deployed with it.**

- **Plan-based hero interiors** (laid out from the official floor plans; the plans themselves are not committed):
  - **Physics** (`?at=phys`): the stair hall, the corridor and two tiered lecture halls, with a walk plinth and steps at the SE door. The terrazzo repeat is 2.0 (chips about 1 cm).
  - **Knoy** (`?at=knoy`, V-MAP-044). Its covers are the uncut solids, so dev's tree, grass and grade culling is kept.
  - **Brown** (`?at=brown`): the entrance, 1H01/1H02/1H03 and the tiered BRWN 1154 with its seating chart. The entrance bin is off the doorway axis.
- **The roomkit** (`ojas/roomkit` up to `e8197cec`): plan layouts → generated ground-floor interiors (walls, doors, stair cores, dress and furniture), checked by `node tools/plans/check.mjs` (determinism, budgets, step rise, entrance walks, flood fill, stair climbs). It covers 16 buildings:
  - the pilot: Peirce, Stone Hall and Matthews;
  - batch 1: Young, Grissom, Pao, Shreve, Harrison and McCutcheon;
  - batch 2: Potter, Biochem, AGAD, Fowler, Hanley, Hansen and Horticulture (Horticulture has the ground floor only).
- **Render-only:**
  - MSEE: the stoop cheek pedestals are drawn where their colliders are (they were drawn at z 0), plus the NE stoop balustrade.
  - Krannert: the blue-grey carpet field.
  - CL50: a cream bulkhead over the vestibule screens.
  - The acad-eng provenance is now in per-building source tables.

**It changes the colliders: the Collision bake has world id `180e7fb9…`** (sha256 `180e7fb9f9e6c5b9302b43bb9ba1964322f5c92cf6415a9d34e889e2b8b87b11`; it was `05370158…`). The bake grows from 11.9 MB to 12.9 MB gzipped (boxes 60,849 → 74,878, prisms 18,222 → 31,260). `collision-fixes.json` was spliced per module from raw rect audits. Each audit square has a 32 m margin, and the splice rect includes it. Every module's extent and all of its old adds lie inside its rect, so each one was replaced whole:

| audit squares (x0, z0, x1, z1) | modules: drops / raises / adds, old → new |
|---|---|
| −256, 256, −64, 320 | matthews 0/0/33 → 0/0/16; stone-hall none |
| −128, 0, −64, 128 | peirce none |
| 256, 384, 320, 576 | young-hall none |
| −64, 384, 0, 640 | horticulture 0/0/39 → 0/0/39, agad 0/0/5 → 0/0/5 |
| −320, 448, −128, 576 | hansen 0/0/14 → 0/0/15, biochem 0/0/18 → 0/0/11 |
| 128, 0, 320, 128 | grissom 0/0/16 → 0/0/17, brown none → 0/2/2 |
| 0, 448, 192, 576 | pao-hall 1/0/45 → 1/0/49 |
| 64, −128, 192, 64 | potr 0/0/29 → 0/0/38 (the msee squares give the same 38) |
| 64, −288, 192, 0 | msee 10/0/11 → none (the drops were the stoop solids that msee-ped now draws) |
| −1216, 192, −1024, 320 | harrison 0/0/37 → 0/0/37, mccutcheon 0/0/38 → 0/0/31 |
| −768, 192, −640, 320 | hanley 0/0/10 → 0/0/7, fowler 0/0/13 → 0/0/2 |
| −960, 0, −896, 96 | shreve 0/0/48 → 0/0/44 |
| 192, −128, 320, 0 | knoy 0/1/20 → 0/0/17 |

Physics re-audits identical (0/0/13, squares −64, −448, 128, −192).

- Capsule walks on the new bake:
  - Physics and Brown (the authors' walks) and Knoy (its walk test) pass.
  - `tools/plans/check.mjs` is OK for all 16 roomkit buildings.
  - Regression walks pass on world `180e7fb9`: PMU, Hicks, Lilly, Birck, Niswonger, CL50, Rawls, Wang and Math. Their wall pushes all hold.
- Checks:
  - `pnpm test`: 1,795 passed, 3 skipped. The one failure is `tools/pose-budget.test.ts`, which fails the same way on `dev`.
  - `node tools/net/collision-bake.mjs --check`: 22,500 probes exact. `collision-bake-node.mjs --check`: boxes within 1.8e-12 m.
  - The golden traces: campus re-recorded, `--check` current.
  - `pnpm -r typecheck`; `cpu-check` on all the modules above (28 checks OK).
  - The smoke checks: shooter, `?walk=1&tod=night`, and `?at=` phys, knoy, brown, msee, krannert, cl50, shreve, pao-hall, harrison, fowler, matthews and young-hall with `interiors=eager`. No console errors.

Not in this bake, and planned for a fifth:
- roomkit HEAD: Owen, Tarkington and Hampton, outline walls, dress v2, and batch 3 (Bindley, Brees, Hawkins, the Hull band, Frieda Parker; Meredith is over budget);
- ELLT, Stewart and ARMS;
- the Meredith South atlas and the Niswonger warm split.

## Third combined bake, 7 December 2026 (Ojas's local swarm, branch `ojas/land`): ON DEV, NOT ON MAIN

This is `dev` (`f00424de`, world `d828b6a6…`) plus the work below, absorbed on `ojas/land` and re-baked once. Each piece passed a verifier before it was absorbed. **When `dev` goes to `main`, the release server must be deployed with it.**

- **Plan-based interiors** (laid out from the official floor plans; the plans themselves are not committed):
  - **PMU** (`?at=union`): the Great Hall, main corridor, imperial stair and main lounges.
  - **Hicks** (`?at=hicks`): the B/G/1 spaces with the twin stairs, stair-hall door row, lightwells and group rooms; the court, pods and curtain wall stay.
  - **Hillenbrand** (`?at=hillenbrand`): the dining court after the 2024 renovation, SafeBytes, the octagon; blue-grey tables.
  - **Wang** (`?at=wang`): the bay-2 entrance, core, 2501, the hub, 2503 and the café, both floors.
  - **acad-eng:** Lawson, Krannert, BHEE (with the keyhole over the centre door closed), CL50 and Rawls.
  - **Math** (`?at=math`): the east entrance, corridor 1H03, the passage, lobby 1H02 and MATH 175.
- **Render-only:** Lilly (finer build slices, planters, split-face block), MSEE and DSAI perf, and the airport perf pass (Niswonger, the hangars and the terminal: shared textures, fewer lights, sliced builds, sign atlases at 1024 px or less).
- **Texture sharing:** `tex()` and the g3 kit's `T()` load, decode and upload each file once; callers get clones that share the Source. The aquatic and Lambert sign atlases are 1024×512, and the Lambert vestibule sign no longer clips ("AMBERT FIELDHOUS").
- **Interior dispose** (V-INT-025): built interiors free their GPU side beyond 400 m and come back lazily. **The interior budget gate** (W6, V-INT-022/023): `tools/hifi/interior-budget.mjs`.

**It changes the colliders: the Collision bake has world id `05370158…`** (sha256 `05370158e4ac7efe90e2fd86e71cf19fe6e4075186d56ac0168fe91a23d2c177`; it was `d828b6a6…`). `collision-fixes.json` was spliced per module from raw rect audits. Each rect includes the audit's 32 m margin, because new adds can land in it:

| area | spliced x / z rect | modules | result (drops / raises / adds) |
|---|---|---|---|
| north | x 32..352, z 112..384 | union, hicks | union 2 / 0 / 104 (same drops), hicks 3 / 0 / 7 |
| Wang | x 32..224, z −480..−224 | wang, wang-fence | wang 0 / 1 / 5 (was 109 adds), wang-fence 0 / 0 / 4 |
| Hillenbrand | x −1184..−992, z −32..160 | hillenbrand | 0 / 0 / 110 (was 112) |

The acad-eng fixes were committed with that branch and re-audit identical (Lawson, Krannert, CL50, Rawls, and BHEE after the keyhole fix). Math has no fixes.

- Capsule walks on the new bake: PMU, Hicks, Math and Wang (both floors, the café and 2503) walk; their wall pushes all hold. Lilly, Birck and Niswonger walk as before.
- Checks:
  - `pnpm test`: 1,608 passed, 3 skipped. The one failure is `tools/pose-budget.test.ts`, which fails the same way on `dev` (see the second bake). `compliance-scan.test.ts` failed once while a build was rewriting `dist` beside it and passed when rerun alone.
  - `node tools/net/collision-bake.mjs --check`: 22,500 probes exact. `collision-bake-node.mjs --check`: terrain, nav, spawns and arenas bit-identical; boxes within 2.8e-12 m.
  - The golden traces: campus re-recorded, `--check` current.
  - `pnpm -r typecheck`; `cpu-check` on all the modules above.
  - The smoke checks: shooter, `?walk=1&tod=night`, and `?at=` union, hicks, lilly, hillenbrand, wang, math, krannert, bhee, cl50, rawls, lawson, the three airport modules, aquatic, lambert and elliott with `interiors=eager`. No console errors.
  - `interior-perf wang`: 93 fps inside; the 25 s approach has one frame over 50 ms (67.7) and no new programs.

Not in this bake: the roomkit pilot and its batches, and the further hero interiors. They follow in a fourth bake.

## Second combined bake, 7 December 2026 (Ojas's local swarm, branch `ojas/land`): ON DEV, NOT ON MAIN

This is `dev` (`614e0f68`) plus four pieces of work, absorbed on `ojas/land` and re-baked once. **When `dev` goes to `main`, the release server must be deployed with it.**

- **Lilly Hall** (`?at=lilly`, `ojas/lilly` up to `21a22dc2`): the interior was rebuilt from the first-floor plan. It has the south vestibule, the lobby with its marble, walnut and the mural, the east and west corridors, and the tiered lecture hall LILY 1105. Lilly's solids are cut on the room grid. The pre-plan backdrop box no longer draws a wall across the east passage. Beering, Elliott, Hovde and Wetherill interior meshes no longer receive the sun's shadow.
- **Airport** (W3):
  - The **H6 propulsion lab**: room 100 from the HGR6 plan, with the test cell in room 110, the powerplant kit and the six-leaf apron door with its wicket.
  - **Niswonger**: hangar 115 partition and room strip from the space plan, glass-block S/W strips inside and out, and steel sash outside.
  - Colliders on the aircraft's plan rectangles, taxiway direction signs and the centreline clip.
- **Birck** (W4, `ojas/birck` up to `c154a5f6`): the atrium interior, from the plan. It has the vestibules, the spine, the stair in the slot, the elevator and tower cores, and the floor-2 slab. The hall glass is clear from inside, the floor is lighter terrazzo, and the terrain is sunk under the hall. The sign atlas is 1024×512.
- **Exterior polish:**
  - The Bittinger canopy, towers and forecourt, Folk Field and soft field marks.
  - The alt-dorms-w exterior.

**It changes the colliders: the Collision bake has world id `d828b6a6…`** (sha256 `d828b6a62bd20c9844c5a92b0d122cb80438ee3c0dd0cf973b7131ecebc6182a`; it was `a8e9df6b…`). `collision-fixes.json` was spliced per module from raw rect audits of four areas:

| area | x / z rect |
|---|---|
| core | x −448..−64, z 320..704 |
| Birck | x −1024..−768, z 384..640 |
| Bittinger | x −2304..−1984, z −1280..−896 |
| airport | x −3136..−1152, z 1152..2112 |

In each rect the new drops, raises and adds replace the old ones; adds outside the rect are kept. Results by module:

| module | before | after |
|---|---|---|
| Birck adds | 70 | 50 (the old Birck fixes are gone) |
| airport-aircraft drops / raises / adds | 27 / 4 / 257 | 12 / 2 / 12 |
| pfendler adds | 83 | 31 |
| whistler adds | 1 | 7 |
| lilly adds | 7 | 7, re-audited |
| airport-field adds | 449 | 455 |

The `world`, `trees` and `massing` modules are unchanged. On the bake, capsule walks with the corrections on all pass: Lilly (vestibule → lobby → W corridor and room 1418's recess → E passage and E corridor → LILY 1105, from the stage to the top tier → out), Birck (outside → vestibule → hall → spine), Niswonger and H6, and Wang (the 7 December route).

- **Font-independent airport signs.** The airport-field taxiway and holding signs used to size their panels, and so their colliders, with `measureText`. The pure-Node bake (T-0018) drew 37 of them about 0.5 m narrower and opened 26 nav cells. The panels now take their width from a fixed Arial Narrow Bold advance table that matches Chrome's metrics, so the Chrome bake is unchanged and `collision-bake-node.test.ts` passes.
- Checks (after rebasing on `dev` `6c38afdd`):
  - `pnpm test`: 1,592 passed, 3 skipped. The one failure is `tools/pose-budget.test.ts`, which fails the same way on `dev` `6c38afdd` on this Mac: the stewart pose has 2.073M triangles against the 1.765M baseline, all of it in the `trees` layer. It is not from this bake.
  - Before the rebase, `follow-site` and the `room` cost test failed under load (load average 20) and passed when rerun alone.
  - `node tools/net/collision-bake-node.mjs --check`: terrain, nav, spawns and arenas are bit-identical, and boxes agree within 2.3e-13 m. One of the 20,000 ground probes differs by libm noise: it is placed exactly on a box top, at x 1762.5, z 2387.5.
  - `pnpm -r typecheck`.
  - `cpu-check --hot=lilly,beering,elliott,hovde,wetherill`.
  - The Collision bake check: 22,500 probes exact.
  - The golden traces: campus re-recorded.
  - The smoke checks: shooter, `?walk=1&tod=night`, and `?at=` lilly, birck, airport-hangars and airport-niswonger with `interiors=eager`. No console errors.

Not in this bake: Krannert, BHEE, Lawson, Rawls and CL50 from the acad-eng plan pass, the plan-based Wang, Hicks and PMU. They follow in a third bake.

## Interiors of 7 December 2026 (Ojas's local swarm, branch `ojas/land`): ON DEV, NOT ON MAIN

`ojas/land` is `dev` (`a3431505`) plus the walk-in **Seng-Liang Wang Hall** interior and an academic-eng shadow fix, from `ojas/academic-eng` (`7c072f97`, `0b1de111`; both were also in `ojas/map-refine`). It went to `dev` on 7 December, ahead of the fleet's vex 2.0 flip (DECISIONS.md on `swarm`, 7 Dec: our re-bake first, the flip rebased on top). The Lilly, airport (Niswonger, H6 propulsion lab), Birck and exterior-polish work follows in a second combined re-bake. **When `dev` goes to `main`, the release server must be deployed with it.**

- **Wang** (`?at=wang`): the ground lobby behind the entrance tower's west door (layout inferred: no photo of it was found), a straight stair, and the ProEd suite on floor 2 from five CSO photos (open workspace, café bay, the navy corridor with the word panels, the huddle room, the maker lab and the glass offices behind glass). Built lazily in slices; 29 meshes, 11k triangles, 8 lights. Outside, Wang's solid 0 is now a keyhole `CUT` and the tower storefront hides while the interior shows. Notes: `docs/alt/academic-eng/interiors.md`.
- BHEE, Krannert, Rawls, Lawson and CL50: interior meshes no longer receive the sun's shadow (clears the BHEE parapet smear).

**It changes the colliders: the Collision bake has world id `a8e9df6b…`** (sha256 `a8e9df6bb2e61e701a72147c3a5532292d0f5f1856c958816a61d88d94b448a7`; was `d0b4afb2…`). The `wang` module of `collision-fixes.json` comes from a raw rect audit (x 64..192, z -448..-256): 109 adds replace the 142 that filled Wang's old ground floor and blocked the new door lane. On the bake, a capsule walk (corrections on) goes from Northwestern Ave through the door, round the lobby, up the stair to the suite corridor and back out; on the old fixes it stopped at the door. The bake will change again when Lilly and the airport interiors are absorbed.

- Checks: `pnpm test` (71 files, 1,537 passed, 3 skipped), `pnpm -r typecheck`, `cpu-check --hot=wang,bhee,krannert,rawls,lawson,cl50` and the full `cpu-check` (28 checks OK, every module built), the Collision bake check (22,500 probes exact), the golden traces (campus re-recorded), both smoke checks (shooter and `?walk=1&tod=night`: no console errors), and `interior-perf wang` (approach 300 m → inside: worst frame 43.8 ms, none over 50 ms, no new shader programs). Biome reports the same format/organizeImports findings on these hotspot files as on `dev`; none were added.

## Interiors of 6 December 2026 (Ojas's teams, branch `ojas/map-refine`): ON DEV, NOT ON MAIN

On `dev` since 6 December (early morning). It holds everything in the 5 December section below and `dev` up to `7656f734` (self-deploying servers, the packed terrain, the texture hold), plus these walk-in interiors, all loaded lazily as before: Krach, Wiley Dining, the CoRec, MSEE, Elliott (with the balcony stair and a curb step at the door), Wiley Hall (lobby and upper lounge), the Ford gallery, Krannert, University Hall Commons, Lambert Fieldhouse, the ME Hollander atrium, Windsor (dining court and servery), Vawter (apex lobby) and the PAV vestibule, the Burke Aquatic natatorium, Stanley Coulter (lobby, corridors, lecture hall), the Amelia Earhart Terminal (lobby and gate lounge), the Hall of Data Science and AI, the Earhart Hall dining court (lobby, servery and seating), the Hovde Hall entrance lobby and imperial stair hall, the BHEE first floor (teaming lounge, HKN hub, corridor, stair hall) the Niswonger Aviation Technology atrium and hangar (two aircraft), and Wetherill (Leighty Commons with the caffeine sculpture and Catalyst Café, and lecture hall WTHR 200), the Rawls Hall atrium (Grant St lobby, the four-level atrium with its stair to the first balcony), the TREC turf hall, and the Holleman-Niswonger Simulator Center at the airport (lobby, ops room, briefing room, the Frasca/Redbird lab, a 737 trainer and the Hawker 900XP motion simulator), Beering Hall (south porch lobby, main corridor with nooks and alcoves, a flat classroom; layout inferred from two photos), and the Meredith South community kitchen and study lounge (glass-bay lounges seen from First St). Polish: the TREC turf hall (striped turf, LED high-bays, divider curtain), the Niswonger hangar (epoxy floor, steel sash windows, shop clutter) and SimCenter consoles and seats, and Bindley's cladding and glass. Interiors no longer catch sun-shadow streaks through their roofs (receiveShadow off on interior meshes). Krannert and Windsor/Vawter had polish passes (booth seams, team-room screens; chamfered sofas, public-domain T. C. Steele paintings, real menu boards). Interior signs paint at half size and identical painted canvases are shared (about 58 MB less canvas memory). The Hicks reading room had three polish passes and a new ceiling; the Earhart dining court had one (varied tables, bevelled booths, soffit fix), the Hovde stair hall had one (warmer marble, column bases and capitals), Rawls had one (atrium detail, warmer carpet) and the BHEE floor had one (lounge pendants, wood and carpet edge, more interior camera boxes). Outside, Bindley Bioscience Center got a detailed exterior (`?at=bindley`). Jump to any of them with `?at=<hotspot>`, e.g. `?at=stanley-coulter`, `?at=airport-terminal`, `?at=dsai`, `?at=windsor`.

**It changes the colliders again: the Collision bake has world id `d0b4afb2…`** (sha256 `d0b4afb211d650033d3205a9baf73ce6ae3525a33466d51dea0eb3c0802ffd47`; earlier on 6 December it was `98cd7875…`, `9893674d…`, `b871ae88…`, `80be5024…`, `7d5bf004…`, `dcf60010…`, `a0a09b80…`, `de51aba8…`, `9c1996ea…`, `7ee53266…`, `09e530c7…`, `b3e8aaca…` and `577a516d…`). The dev game server follows the preview build by itself, so online play on the preview works; **when `dev` goes to `main`, the release server must be deployed with it.**

- Collisions: Elliott's corrections from a local audit (audit10) replace the old ones there; Earhart Hall's, Hovde's and Niswonger's from local audits (audit12, 13, 15; the plug that stopped players on Hovde's front steps is gone, and Hovde's front and side flights are now solid steps); a stale correction that plugged Vawter's street door (`windsor` module) is dropped. Each new interior was walked with the capsule (`moveCapsule`, corrections on) on the real bake.
- Engine: walk mode now collides with boxes; approach stutters cut (shaders compiled ahead, `interior.warm`, Stewart culled from inside); `hazeBoxes` and an interior fog API; an opt-in `treeBounds` for flattened ground (TREC); the minimap caches its rebuilds; Windsor's interior is built in slices of about 6 ms a frame instead of in one frame, and twelve more interiors (Krannert, CL50 and the Honors College among them) now build the same way (Krannert's worst build frame 42.9 → 7.6–9.8 ms).
- **Opt-in compressed textures: `?ktx2=1`.** 120 image textures as KTX2 (Basis: ETC1S colour, UASTC normal maps). Estimated texture memory 675 → 175 MB (GPU process about 500 MB smaller); texture uploads on a Memorial Mall walk 63–104 → 10–15 ms, worst upload frame 38–63 → 5–10 ms; ready about 2.5 s later; the download grows 31 → 39 MB. Off by default. Average frame rate was not measured cleanly (machine under load); screenshots are identical.
- Checks: `pnpm test` (1,519 passed, 3 skipped), the build, the Collision bake check (22,500 probes exact), the golden traces (campus re-recorded), and three smoke checks (shooter, `?walk=1&tod=night`, `?ktx2=1`: no errors) pass.

## Interiors of 5 December 2026 (Ojas's teams, branch `ojas/map-refine`): ON DEV, NOT ON MAIN

On `dev` since 5 December (evening). It holds everything in the 4 December section below, plus the first walk-in interiors, built to the WALC bar and loaded lazily (meshes are built only near the building and hidden from outside; colliders are always present): Honors College, Lawson, CL50, the Armstrong (ARMS) atrium, the Union (PMU), Ford Dining, the Hicks underground reading room (with a hidden terrain sink under the lawn), and Cary Quad (Knight Spot grill and lounge). The Armory, Bechtel and Mackey moved to the same loader. Interior meshes cast no sun shadows. Debug: `?interiors=eager|0`, `&colfix=0`; `?at=<hotspot>` jumps to a building.

**It changes the colliders again: the Collision bake has world id `bac211ac…`** (sha256 `bac211accfac4791050681e3d424585d12c427521572a82d168d9fec1f9ae663`). The server still runs `dfca46d7…`, so online play on the preview is refused with 4003; single-player and Bots work. **When `dev` goes to `main`, deploy the server from that commit right before the site.**

- The collision corrections come from a fresh whole-map raw audit (5,610 squares), then `fixes.mjs`, `pnpm net:bake` (22,500 probes exact) and the golden traces. The campus trace kept seed 20261207. The course and harbour traces were re-recorded because they follow `terrain.js`, which the Hicks sink changed; their worlds do not use the campus terrain.
- The stale corrections that blocked the Union's front door and filled Ford's east dining room are gone; a capsule walk with the corrections on goes through both doors.
- Checks: `pnpm test` (63 files, 1,438 passed, 3 skipped), the build, the Collision bake check, the golden traces, and both smoke checks (shooter and `?walk=1&tod=night`: no errors) pass.

## Map refinements of 4 December 2026 (Ojas's teams, branch `ojas/map-refine`): ON DEV, NOT ON MAIN

On `dev` since 4 December (evening), for a preview. It holds the building and map rounds of 4 December: Hilltop and the Union (rounds 7 and 8, cars), the Bell Tower plaza, Peirce, Young Hall and Pao Hall (work in progress), Hicks, Recitation and the Knoy conifers, Hagle, Lawson, CL50, Lynn and the Armory pier, Bechtel's lit interior, grass anti-tiling, sand and golf stripes, spruce, water cracks and shadow fill. It also holds `main` up to `7b7cab9` (the bench fix).

**It changes the colliders: the Collision bake has world id `d7e1dae1…`** (sha256 `d7e1dae1876e7fe582cecf73d7c3c6a928b05fd235f086992bee0724da6ddae6`). The server still runs `dfca46d7…`, so online play on the preview is refused with 4003; single-player and Bots work. **When `dev` goes to `main`, deploy the server from that commit right before the site.**

- The collision corrections come from a fresh whole-map raw audit (5,610 squares) with the bench fix's firm-plant rules, then `fixes.mjs`, `pnpm net:bake` (22,500 probes exact) and the campus golden trace. Its seed moved to 20261207: 20261205 and 20261206 no longer go under a low ceiling (`tools/net/golden-traces.mjs`).
- Checks: `pnpm test` (62 files, 1,435 passed, 3 skipped), `pnpm -r typecheck`, the build, the Collision bake check, the golden traces, and both smoke checks (shooter and `?walk=1`: no errors) pass.

## Benches that could not be jumped and a long invisible wall in front of WALC (4 December 2026): RELEASED

On `dev` since 3 December (night) and on `main` since 4 December, after a player tried the preview. It changes the colliders again: the Collision bake has world id `dfca46d7…`. The game server was deployed from the same commit right before the site (`node tools/net/deploy-danbot.mjs --env-file <main checkout>/.env.deploy`), and `/healthz` reports that world.

A player reported, on the released build, that the small benches in front of WALC could no longer be jumped and that a long invisible wall ran there. Both came from how the collision corrections (the section below) decided the height of what stays of a collider:

- **The planting strip was a block 1.4 to 1.7 m high.** What stays of a collider was made as high as what is drawn there, plants included, so the beds along WALC (x 19.7 to 22.8, z -61 to 36) stood as high as the ornamental grass in them: too high to jump (a jump clears about 1.08 m) and, where the grass is thin, with nothing to see. They are now as high as the firm things in them, the kerb and the soil: 0.23 m, which the player steps onto. The planters under the tree row are 0.43 m and take a jump.
- **The benches' own colliders were 1.2 to 1.5 m high over a bench of 0.53 m** (WALC's `s50` to `s67`; before the first corrections eight of them reached 5 m). A collider that stands half a metre or more over the low firm thing it covers is now cut down to it. Measured with the real jump (1 m, gravity 21) at the 24 bench blocks: 10 could be jumped from both sides and 14 from neither on the released build; all 24 from both sides now.
- **Slivers beside lamp posts.** A lamp post next to a bed left a strip a few centimetres thick and as high as the old block (5 m) along the bed's edge. Strips under 0.3 m at a collider's rim are no longer kept.
- **What counts as firm** (`tools/collision-audit/page.js`): solid geometry, meshes named a hedge, and what a module models in plain green without a plant's name (its clipped hedges and lawns). What is named a grass, a flower, a shrub or an understory, and leaves drawn on cards, do not hold a body up or back. **This is a change to play: the player now walks through the ornamental grasses and shrubs of a bed whose collider was cut down, instead of being stopped at their height.** Trees keep their trunks' colliders, and the clipped hedges at Loeb fountain keep theirs.
- **What changed on the map.** The corrections now change 268 colliders (189 before): 175 dropped, 93 raised. The 79 new ones: Loeb fountain 30 (the stone seats round the fountain, 2 m blocks over seats of 0.9 m, and the tree beds), WALC 16, Memorial Mall 13, MSEE 10, Ross-Ade 3, Slayter 2 (its terraces, 2.1 m high over a deck drawn at 1.2 m, now 1.5 m), Wetherill 2, Alexander Field 1, the Bell Tower 1, the Union 1 (the hedge parterre, a 1.2 m block, now as high as its hedges where they are over half a metre lower). The game has 49,831 colliders (49,754 before); `collision-fixes.json` is 1.36 MB (0.38 MB compressed); the bake is 11.6 MB compressed, as before.
- **Checked against the released build**, both loaded side by side in headless Chrome:
  - Walks of 10 m in four directions from every point of a 5 m lattice over the central campus (14,820 walks): 14,735 end where they did, 65 get further, 14 stop sooner (at the corner of a planter that now takes a jump, and at the table plinths), and 69 step up onto a bed 0.23 m high that was a wall before. With the feet 1 m up (the top of a jump), nothing that could be cleared before is stopped now, and 116 walks get through that were stopped.
  - The 11 scripted walks of the section below end the same way (the WALC strip, the tree row and the Ross-Ade concourse are open; the fence, the cars and the trees stop the player).
  - The whole-map audit, run again on the corrected world: 32,392 cells where the player stands inside a drawn wall (32,396 on the released build), 4,891 cells where a collider stops the player with nothing drawn within 0.75 m, the edge of the map aside (4,998 on the released build by the same count over one whole-map run; the table below has 4,840), and 27 cells of colliders that should still give way (5,776).
  - A Bot match with the player standing at the Bell Tower and at the WALC benches draws 101 to 123 frames a second with no slow path search.
- **Found on the way, not fixed** (known gaps 116, 121, 122): the audit's flood goes through hedges, so one hedge collider at Loeb fountain stays pinned in `review.json`; colliders less than half a metre over what they cover are left alone (the Loeb hedges, 0.97 m, keep colliders 1.2 m high and cannot be jumped); a drawn wall under Ross-Ade's stands is walk-through but for four short blocks, as on the released build.
- **Golden traces.** The campus trace was re-recorded on the new bake with the same seed.
- **The preview took very long to load for the player who tried it. That is the download, not this change** (known gap 112). Served from this Mac with no network, the released build, this build and this build without the corrections are all ready after 8.2 s. From Vercel, the live site and the preview are both ready after about 130 s on a first visit (128 to 133 s over three loads; about 20 MB over the wire by then) and have everything after 213 s (62 MB). Vercel delivers this project at about 0.3 MB/s on one connection, and a browser fetches a whole site over one: the 5 MB terrain image takes 17 s from either address, while the same Mac gets 3.5 to 3.9 MB/s from a Cloudflare test file and a megabyte a second or more from another site on the same Vercel edge (`cle1`). Six downloads at once, each on its own connection, got 1.3 MB/s together. A repeat visit in the same browser is ready after 9 s with nothing downloaded. The preview has its own address, so a browser that only knew the live site starts from nothing there. Why Vercel holds the rate there was not found: it needs a look at the project's usage page.
- Checks: `pnpm test` (62 files, 1,435 passed, 3 skipped; the audit's builder has 36 tests), type checks, both builds, the Collision bake check (22,500 probes agree, world id `dfca46d7…`), the golden traces, both smoke checks and both Bot matches pass. On the preview itself: the 24 bench blocks can be jumped, the 11 scripted walks end as on the local build, and a Bot match at the benches draws 99 to 115 frames a second.

## Walk-through walls, invisible walls and a building drawn twice (3 December 2026): RELEASED

On `main` and `dev` since 3 December (evening). It changes the colliders, so the Collision bake was regenerated: the world id is `05e6bb4c…`. The game server was deployed from the same commit right before the site (`node tools/net/deploy-danbot.mjs --env-file <main checkout>/.env.deploy`), and `/healthz` reports that world.

A player reported walls you can walk through at many buildings, an invisible wall in front of WALC and one near Ross-Ade, and one place where two buildings load on top of each other.

- **Two buildings in one place.** The parking garage on McCutcheon Drive: OSM `relation/14483073` (the outline, drawn 10 m tall) was drawn and collided together with its nine building parts. `outlinesWithParts` (`campus/index.js`) now leaves out an outline that its own parts cover. It was the only such case on the map.
- **How the rest was found.** `tools/collision-audit` puts the player and the camera in every 64 m square of the map in turn (5,610 squares), voxelises what is drawn there (0.25 m cells) and compares it with the colliders: where the player can stand inside drawn geometry (walk-through), and where a collider stops the player with nothing drawn near it (invisible). `fixes.mjs` turns the result into `campus/hifi/collision-fixes.json`, which the game applies when it builds its colliders (`collision-fixes.js`). `review.json` holds the decisions a person made after looking.
- **Invisible walls.** 189 colliders in 25 modules stood where nothing is drawn: 98 are dropped (what is drawn behind them keeps a collider of its own height) and 91 are raised to what is drawn overhead. In front of WALC the planting strip, the tree beds and the benches had colliders reaching 5 to 17 m above the ground. At Ross-Ade one collider (48 × 113 m) closed off the concourse under the west stands, which is fully drawn, and the stands' step colliders reached the ground over it; **the concourse is now open, which is new playable space.** Other cases of the same kind: benches at the Bell Tower with colliders 45 m tall, parked aircraft with colliders 11 m tall, and smaller cases at Lynn, Memorial Mall, Loeb fountain and Hilltop.
- **Walk-through walls.** 7,484 colliders are added for drawn walls that had none (chain-link and airport fences, farm walls, the cabins of parked cars, walls and columns at most modules), and 24,870 for the trunks of trees: only the 4,452 trees from OSM had one.
- **Measured over the whole map** (cells of 0.25 m where the player can stand):

  | | Before | After |
  |---|---|---|
  | Inside a drawn wall a metre or more high | 389,565 | 32,396 |
  | Stopped by a collider with nothing drawn within 0.75 m, the edge of the map aside | 10,072 | 4,840 |
  | The same, without the space under Mackey's seating (unchanged) | 7,328 | 2,128 |

  What is left of the first row is thin posts and porch columns, left open on purpose (known gap 113). Scripted walks in the game agree: across the WALC strip and the WALC tree row, and into the Ross-Ade concourse from under the stands, the player was stopped before and gets through now; a chain-link fence, the parked cars at Hilltop, a tree by the Bell Tower and one in the far woods could be walked through before and stop the player now.
- **Kept as they are** (`review.json`): the aquatic centre's collider under a roof with no walls (gap 115), a clipped hedge at Loeb fountain (gap 116), Lawson's entrance block, and a wedge of Alexander Field's seating (opening it led into bare grass under the stand). Colliders give way one behind the other only at Ross-Ade; anywhere else that would empty a building through one wall that is not drawn.
- **Cost.** The game has 49,754 colliders, up from 16,386. `collision-fixes.json` is 1.3 MB (0.38 MB compressed) and loads as a chunk of its own before the first module is built. The Collision bake grew from 11.1 to 11.6 MB compressed (20.9 to 23.2 MB unpacked).
- **Not fixed:** low geometry and thin posts (gap 113), floating module streets (114), recessed walls at the Honors College and the Union and the space under Mackey's seating (118). After a module's colliders change, the audit has to be run again (117).
- **To run it again:** `pnpm --filter @folktown/saltline build`, `node tools/collision-audit/audit.mjs --raw --out <dir>` (about 25 minutes), `node tools/collision-audit/fixes.mjs <dir> --list --out packages/saltline/src/campus/hifi/collision-fixes.json`, build again, `node tools/collision-audit/audit.mjs --out <dir2>` to see what is left, then re-bake and re-record the golden traces.
- **The first preview build was unplayable: the Bots' path searches froze the game.** The corrections put the new walls and trunks on the Bots' map (`modes/nav.js`), each with the map's 1.4 m margin, and that closed off places that were open before: the cells at the base of the Bell Tower between its piers, and 154,802 cells in all (most of them far out, 0.48 km² in the south). The single-player search had no guard for a goal it cannot reach: it looked at every cell the Bot could reach first (3.8 M), about 0.37 s a search, and every Bot plans again every 0.6 s. With the player standing at the Bell Tower, 30 of 40 s went to failed searches and the game drew 26 to 50 frames a second with a 350 ms freeze about twice a second. The live site has the same fault where its map already had such places, only far fewer of them: measured on a build without the corrections, a search into WALC's concourse took 418 ms, and one two-minute match had a 20 s stretch of 10 to 20 frames a second while the player stood against a wall by such a cell. Fixed in `modes/nav.js`: the map's parts are numbered once while loading (and again when a late module changes the map), a search between two parts answers at once, and a Bot whose goal has no way to it takes the way to the nearest place it can reach and walks straight from there (`findPathNear`; before, it walked straight at the goal from wherever it stood). After: standing at the Bell Tower, 110 to 128 frames a second, no frame over 50 ms, 2 ms of searching in 40 s; in a two-minute match 1,548 searches took 27 ms in all. The server's own search (`packages/sim`, online play) already had this guard. The corrections' checks had all run with the player away from such places or with Bots off, which is why they passed. What is left is known gap 120.
- **Server.** A 1-minute soak of 4 Rooms of 16 bots on the new bake passes every budget but memory: the Tick averages 0.65 ms (p99 1.2 ms, none late), and memory peaks at 314 MB and settles near 239 MB, against 275 and 207 MB before (the budget is 200 MB: known gap 108, now 35 MB worse).
- **Golden traces.** The campus trace was re-recorded on the new bake with the next seed (`SEEDS.campus` in `tools/net/golden-traces.mjs`): with the old seed its random roam no longer went under a low ceiling, which the determinism test requires of it. The test is unchanged.
- Checks: `pnpm test` (62 files, 1,428 passed, 3 skipped; the audit's builder, the game's loader, the outline rule and the Bots' map have 47 tests of their own), type checks, both builds, the Collision bake check (22,500 probes agree, world id `05e6bb4c…`, unchanged by the search fix), the golden traces, both smoke checks and both Bot matches pass. A player tried the first preview build and found it unplayable (the path searches, above); nobody has played the fixed build yet.

## Freezes near lit buildings and sparkles on the ground (3 December 2026)

Two bugs a player reported at WALC, both fixed.

- **Freezes of several seconds when walking up to a building with interior lights.** three compiles a material's shader for the number of visible lights, and the loader switched each interior light's `visible` flag by distance (55 m) and by whether its building was in view. Every new light count recompiled every material on screen. Measured in headless Chrome on an M1, shooter page: walking up to WALC froze for 3,882 ms on the plaza and 3,450 ms at the doors, and the program count went from 393 to 570. `campus/hifi/lights.js` now keeps 8 real lights that are always visible and gives them the values of the nearest interior lights each frame; the modules' own lights stay hidden and only describe a light. The same walk now has a worst frame of 14 ms on the plaza and 26 ms at the doors, and the program count stays at 271. Inside the Armory (28 lights) and Mackey (24) the 8 nearest are lit, fading in with distance; a before/after screenshot inside the Armory shows no visible difference.
- **Point lights out of range are no longer shaded.** `lights.js` patches three's point-light loop to skip a light that does not reach the fragment, so the always-on pool costs nothing where no interior is near. Steady frame rate at 2880×1800 facing WALC from three spots was 68, 73 and 88 frames a second before and 74, 80 and 82 after (walk page, quality ultra): unchanged within the noise of the measurement.
- **Sparkles on the ground in the shooter.** Near-camera grass tufts with no height (on paving, inside buildings, thinned out with distance) kept their width, so each was a flat sliver. With MSAA a sliver's varyings extrapolate to huge values, which gave single white-hot pixels that bloom turned into sparkles; they appeared on roads as well as lawns and not at quality low, which has no MSAA. `campus/vegetation.js` now collapses such a tuft to one point and clamps the blade's shading inputs. A fixed view by the Bell Tower showed 6 to 43 sparkles over 9 seconds before and none after, with Bots on and off.
- **Not the cause:** distance-based loading. The map already defers far modules, swaps three levels of detail per building and hides groups outside the view; the frame is heavy everywhere (4–5 million triangles, 700–1,400 draw calls at quality high) but steady. That load is known gap 111.
- Checks: `pnpm test` (56 files, 1,371 passed, 3 skipped), type checks, both builds, the Collision bake check (world id unchanged, `68d93502…`), the golden traces, both smoke checks and both Bot matches pass.

## Stutters on a fresh load over a slow connection (3 December 2026)

Found after the release, on the live site with an empty browser cache: frames of 50 to 175 ms for a minute after the game starts, and freezes of up to 2 s in its first seconds. Three causes are fixed; what is left is known gap 112.

- **Where it shows.** A fresh load fetches about 400 files, 72 MB before compression, of which 49 MB are 205 JPEG textures. The game reports ready once the modules are built and does not wait for textures. This Mac got 2.9 Mbps from Vercel (6.5 Mbps from a Cloudflare test file): the live site was ready after 118 s and textures were still arriving 57 s later. A local build serves every file before ready, so it never showed. `Network.emulateNetworkConditions` at 4 Mbps and 80 ms on the local build reproduces it: ready after 55 s, then 146 JPEGs (30 MB) arriving over the next 66 s.
- **Late textures were decoded on the main thread, once for each copy.** After ready, `prewarm.js` uploaded a texture as soon as its image had loaded, straight from the `<img>`: the browser decodes it inside the upload, 42 to 49 ms for a 2048 px JPEG. Materials load the same file separately, so one arriving file was that upload for every copy, in consecutive frames (on the live site, seven frames of about 56 ms in a row for `pavers-albedo.jpg`). The off-thread decode and the merging of copies that the prewarm already had ran only for images that had loaded before ready. `campus/hifi/latetex.js` now holds a late texture back (version 0, so three leaves it alone too), sends it through the same decode and merge, and uploads it afterwards within the frame budget. The decode reads the browser's cached copy (`cache: 'force-cache'`): campus files are served `max-age=0`, so a plain fetch asked the server again for every image.
- **A hundred shader programs nothing uses were compiled 2.5 s after ready.** `render.js` (`Jlate`) captures the interior reflection then and compiles the programs the weapon camera needs for it, but passed the whole scene to `compileAsync`, which takes every object whatever its layer: 105 to 111 programs for the whole campus under the weapon camera's lights (2 directional, 6 point; the world has 1 and 14). It now passes the weapon rigs only: 6 to 12 programs.
- **Modules built after ready compiled for the wrong output.** `hotspots.js` compiled a late-built module with the screen bound, so its programs were keyed for sRGB output; the world is drawn into a linear target, never used them and compiled its own on first sight. `compileForWorld` in `prewarm.js` binds the same kind of target the prewarm uses, for both, and does not count the lights of a module that is already in the scene twice.
- **Measured** on the local build at 4 Mbps and 80 ms (shooter page, Bots off, quality high, headless Chrome, M1), for the 66 to 76 s after ready. The two runs before the fixes and the first run after used an unminified build; the last column is the build the site serves.

  | | Before (two runs) | After | After, production build |
  |---|---|---|---|
  | Frames over 50 ms | 83 and 104 | 17 | 15 |
  | The same, after the first 6 s | 74 and 95 | 8 | 8 |
  | Worst frame | 201 and 2,065 ms | 127 ms | 178 ms |
  | Worst frame after the first 6 s | 201 and 2,065 ms | 68 ms | 68 ms |
  | Time in frames over 50 ms | 5.2 and 9.2 s | 1.2 s | 1.2 s |
  | Texture uploads over 15 ms | 90 and 112 | 10 | 10 |
  | Shader programs created after ready | 137 to 143 | 30 | 30 |

  A screenshot at the end of each run after the fixes shows WALC fully textured. A longer run of the production build, to the end of the downloads 102 s after ready, had 20 frames over 50 ms (13 after the first 6 s, the worst 140 ms); at its end all 442 image textures in the scene were on the GPU and none was held back.
  On the live site over this Mac's connection (cold cache, ready after about 2 minutes in every run): before the fixes 45 frames over 50 ms in the 66 s after ready, 31 of them after the first 6 s, the worst 2,105 ms, 7.8 s in all. After, in the 76 s after ready, production had 16 (13 after the first 6 s), the worst 322 ms, 1.5 s in all, and the `dev` preview 12 (6), the worst 301 ms, 1.3 s in all. Every image texture had loaded and none was held back at the end of either run. A first run on the `dev` preview is not counted: the game had paused itself partway through, and a paused game runs no campus ticks, so it processes no arriving textures until it is resumed.
- **What is left.** Each distinct 2048 px texture that arrives late still costs one upload of 40 to 60 ms (twelve in the longer run). Content that is built when its file arrives costs a frame of 100 to 130 ms each: the two modules deferred to after ready, the vegetation and forest data (all in the first 5 s) and the far facade atlas (130 ms, then 81 ms for its upload, whenever its normal map arrives). On the live site two more showed, because their files arrive later there: the land data (`land.json`, one frame of about 300 ms) and the weapon's three 2048 px textures, which the prewarm does not manage (one frame of about 180 ms). The loading time itself and the missing textures in the first minute are unchanged.
- Checks: `pnpm test` (58 files, 1,381 passed, 3 skipped; the queue and `compileForWorld` have their own tests), type checks, both builds, the Collision bake check (world id unchanged, `68d93502…`), the golden traces, both smoke checks and both Bot matches pass. The script that measured this is not in the repository.

## Where the code is

The repository holds one game. The December simplification pass removed the first prototype (`packages/client` and the Stage-1 rules in `packages/sim`), the two older maps and the tools that only served them; `git log` has them.

| Path | What it is |
|---|---|
| `packages/saltline` | The game the site serves. `src/game/` is Saltline's engine and single-player rules, split from its minified build (the names are minified, and Biome skips it). `src/campus/` is the map. `src/modes/` holds the single-player modes, `src/net/` the online client, `src/weapons/` the gun models, skins and hammer, `src/moonship/` the machine enemies and `src/ui/` the menus and ID card |
| `packages/sim` | `src/saltline/`: Saltline's rules in TypeScript for online play. The server and the browser's prediction both run it. `pnpm test` checks it against golden traces recorded from the original code |
| `packages/shared` | `src/net/`: the wire protocol, its codec and the name rules |
| `packages/netcode` | The browser's side of online play: clock, prediction, interpolation, transport |
| `packages/server` | The game server (`pnpm server`, `pnpm deploy:server`) |
| `packages/map-tools` | The map data pipeline: OpenStreetMap fetch and projection, LiDAR heights, the zone and terrain bakes |
| `data/zones/hifi-campus.json` | The map: the only zone |
| `tools/` | Headless checks and screenshots (`saltline-check.mjs`, `saltline-match.mjs`, `tools/net/`), and the scripts that built the shipped textures and models |

**The map** (`packages/saltline/src/campus/`): `index.js` loads the zone and `hifi/index.js` builds it (terrain, ground, roads, massing for every footprint, then the hotspots). Each file in `hotspots/` is one building or area and exports `build(G, zone)`; `hifi/hotspots.js` finds them by itself. `facades.js` and `building-styles.json` draw every building without a hotspot, `region.js` holds their options and the hip roofs, and `env/` holds the sky, trees, roofs and the far context. `walk.js` is the `?walk=1` mode: the same campus on foot, without the shooter.

**Setup:** Node 24, then `npx -y pnpm@12.18.0 install` and `npx -y pnpm@12.18.0 dev` (the game at `http://localhost:5173`; add `?walk=1` to walk the campus).

**Checks:** `pnpm test`, `pnpm -r typecheck`, `node tools/saltline-check.mjs` (loads the game in headless Chrome and presses Play; `PAGE='index.html?walk=1'` for the walk), `node tools/saltline-match.mjs ffa` and `tdm` (a 16-bot match to the end screen), `node tools/net/collision-bake.mjs --check` (the online collision data still matches the map) and `node tools/hotspot-holes.mjs` (Union and Elliott are closed shells). `pnpm lint` fails on files that were never formatted, mostly in `src/campus` and `tools/`; `node tools/cpu-check.mjs` (part of `pnpm verify:cpu`) also fails, and did before the pass: it builds 100 of the 111 hotspot modules outside a browser, with `cary-quad` and `ford-dining` failing and nine not loaded.

**Secrets and big data are not in git.** `.env.local` in the repo root holds `GOOGLE_MAPS_API_KEY` and `MAPILLARY_TOKEN` for the map scripts. Raw downloads (`data/raw/`, `data/google/`) are gitignored and exist only on the machine that fetched them; the textures and tiles built from them are committed under `packages/saltline/public/campus/`.

**Older reports** under `docs/hifi/`, `docs/alt/` and the findings files describe the project as it was when they were written. They mention removed things: `packages/client`, `?zone=purdue-mall`, `?walk=1&zone=mall-union`, `pnpm saltline:walk-build` and `pnpm map:bake-region`.

## Online play (Stage 3, branch `multiplayer`, 2 December 2026)

**Start here:** `docs/multiplayer.md` covers how online play works, the wire protocol, running it on one machine, deploying the game server, the F3 overlay, the tuning knobs and every tool. The decisions are in `docs/decisions.md`, the hosting in `docs/tech-stack.md`, the player-model rules in `docs/avatar-contract.md`, and the open problems under "Online play" in `docs/known-gaps.md`.

**What runs:** Saltline's title screen has an **Online** choice. Up to 16 players share a Room on the high-fidelity campus, people and Bots together, in FFA or TDM, and the server decides every movement, hit and score. Quick Play joins the fullest public Room or opens one; a Room can also be created public or private and joined by its 6-character code or an invite link. The server tops each Room up with Bots to 8 players and removes them as people join, so one person can play online alone. Single-player is unchanged.

**The parts:**
- `packages/shared/src/net`: the wire format (JSON control messages, binary Commands and Snapshots, close codes and limits) and the name rules. Protocol version 1.
- `packages/sim/src/saltline`: Saltline's movement, weapons, hits, Match rules and Bot brains as plain TypeScript, run by both the server and the browser. Golden traces recorded from the original game prove that the port replays it within 1e-6 m on every Tick.
- `packages/netcode`: prediction with replay, interpolation about 67 ms behind on a clean connection (about 80–85 ms on the live server, where Snapshots arrive with 6–9 ms of jitter), a clock that keeps the server's input queue 2–6 Commands deep and keeps main-thread hitches out of its measurements, and a lag simulator.
- `packages/server`, bundled into one `server.mjs`: 60 Ticks a second, Snapshots at 30 a second, lag compensation up to 350 ms, Rooms, Seats, Quick Play, reconnecting with a Resume token, per-address limits, `/healthz`, `/metrics` (which also shows where each Tick's time goes), console commands and draining, and Rooms that survive a restart: a drain saves them to a state file, and the next start restores them if it comes within 120 s. The Bots run here, on the bake's nav grid, which the server bridges at startup across gaps one or two cells wide: the campus's nav areas went from 159 to 37, the WALC atrium and the HSSE Library rotunda in Stewart joined the rest, and spawns use only the main area.
- The Collision bake (`pnpm net:bake`): the campus's collision for the server, 20.9 MB (11.1 MB gzipped), deterministic, world id `7c470831…` (bake version 2, from v1.0.0).
- `packages/saltline/src/net`: the lobby, the online session, the predicted local player, the remote players with nameplates, the match screens, the connection screens and the F3 overlay.
- `tools/net`: the DanBot setup wizard and deploy script, and the checks below.

**Deployed:** the game server runs on DanBot Hosting's donator node Dono-03 as the "AIO" server, at `wss://folktown.duckdns.org:8624`, with a Let's Encrypt certificate for that DuckDNS name. The certificate expires on 2 March 2027 and is renewed by hand between 30 January and 1 February 2027 (the steps are in `docs/multiplayer.md`). The first deploy was fc97d22, at 13:45 EST without TLS. `https://folktown.duckdns.org:8624/healthz` shows the version now running (5ce2ef6 when this was written, deployed at 19:07 EST with `SNAPSHOT_STAGGER` off, the default). The round trip from West Lafayette is about 33 ms. `vercel.json` on this branch builds the site with the server's address (the DuckDNS one, unless `VITE_GAME_SERVER_URL` is set in the Vercel dashboard), so the branch preview, `https://folktown-git-multiplayer-rithvikpkx-7614s-projects.vercel.app`, plays online. The server's allowed origins refuse the other previews (other branches' and Vercel's per-commit addresses) on purpose. The production site, `https://folktown.vercel.app`, deploys from `main` from v1.0.0 on, and plays online once the server runs the v1 world. From commit 738e233 on, a deploy keeps the Rooms: players see about 12 s of "Server restarting", most of it the panel starting the server again, and carry on in the same Room, Seat and score.

**Checks:**
- The end-to-end test (`packages/server/test`): the real server and the game's netcode over real WebSockets, through a simulated 80 ± 20 ms link. Two clients see each other move with a p99 prediction error under 0.25 m, a Match is played and scored, and a Quick Play Room of one person and 7 Bots plays on the campus bake. A second end-to-end test restarts the server mid-Match: both clients come back to the same Room and Seats with the same scores, the Tick moves on while the Match clock stands still, and play carries on.
- The two-window check (`packages/saltline/test/net/check-tabs.mjs`): 18 of 18 locally, and 18 of 18 against the branch preview and the live server with its `URL=` mode, on 2 December at 14:45 EST. Two headless tabs see each other in the right place, the nameplate sits exactly over the other player's head, leaving frees the Seat, and a third tab opens an FFA Room.
- `pnpm net:restart`: 19 of 19 checks pass locally, through both restarts (with the state file and without it).
- `pnpm net:checks`: 4 of 4 cases pass locally (lag, a dropped connection, Seat takeover and hostile names). In the takeover case, with the stored Resume tokens (commit 7ec7d74), a second tab of the same browser joined by the Room's link and took the first tab's Seat, and the first tab closed with 4001, showed "Playing in another tab" and stayed closed, with no reconnect war.
- A live restart, on 2 December at 15:57 EST: one tab on the branch preview sat in a Room in the two-window check's `WATCH` mode while 70b0fcd was deployed. The server closed it with 1012, the banner counted from "Server restarting · Attempt 1 of 26" to "Attempt 5 of 26", and about 12 s later the tab was back in the same Room and Seat, with no other close code and no new Quick Play. The server's log shows the drain saving the Room and the new process restoring it, with the Tick carried on. Most of the 12 s was the panel starting the server again by itself after its clean exit, which takes about 10 s on the AIO server. That came just after the deploy tool's 10 s window, so the tool, as it was then, also sent "restart". On the AIO server that signal never reaches the game server, so at about 16:07 EST, 10 minutes later, the panel force-stopped it without saving the Rooms. From 8cdaaf9 on, the tool never sends "restart" to the AIO server. In a local dry run, the tab's non-zero score (one Elimination) was the same after the restart as before.
- A second live restart, on 2 December at 16:49 EST: ef3cbd3 was deployed with the deploy tool as of 8cdaaf9 while a test player sat in a Room. `/healthz` went quiet 1.2 s after the drain. The panel showed no sign of starting the server again within 3 s, so the tool sent "start"; the new version answered 7.0 s into the tool's health check, and the whole deploy took 15.3 s. The player got 1012 and was back 11.5 s later, after 6 attempts, in the same Room and Seat, with the same score (0 Eliminations, eliminated twice), team scores and Match clock. Two minutes later the player left cleanly, with 1000. 12.4 minutes after the new process started, `/healthz` still showed the same `startedAt`, so the panel never force-stopped it at the 10-minute mark.
- `pnpm net:abuse`: 30 of 30 cases pass locally, and 15 of 15 passed against the deployed server.
- `pnpm net:bench`, 4 Rooms of 8 people and 8 Bots: 0.22 ms a Tick on average, a p99 of 0.79 ms, a maximum of 4.4 ms and no late Ticks; Snapshots of 353 B on average (377 B at most), 11.3 KB/s down per person, and memory at 65–116 MB. That meets every budget: an average of at most 1 ms, a p99 of at most 4 ms, late Ticks under 0.1%, under 200 MB and at most 15 KB/s. Before the server's nav fix, Bots searching between disconnected nav areas made 1.46% of Ticks late.
- `pnpm net:soak`, locally on an Apple M5 Pro over plain `ws://`, 4 Rooms of 16 bot clients for 30 minutes: every check passed. The whole server's Tick, all 4 Rooms together, took 0.431 ms on average, with a worst one-minute p99 of 1.245 ms, and 2 of 108,000 Ticks were late (0.002%). Each bot received 10.8 KB/s and sent 1.1 KB/s. Memory peaked at 114 MB, then held at 94–95 MB. The p99 prediction error was 0.000 m (0.10 m at most), with no underruns and no unexpected closes.
- `pnpm net:soak` against the live server (version 159c4c6), on 2 December from 15:00 to 15:15 EST: 1 Room of 15 bot clients, run from one Mac with a round trip of about 40 ms, measured for 15 minutes.
  - Passed, everything players notice: all 15 seated in 10.8 s; no client errors, unexpected closes or Room errors; 10.4 KB/s down and 1.1 KB/s up per bot (the server's own count agrees); memory peaked at 111 MB, 11 MB above the start; and the p99 prediction error was 0.000 m (0.09 m at most, over 365,792 Snapshots).
  - Failed, the server's Tick budgets only: an average of 1.345 ms against 1 ms (the median minute's p50 was 1.01 ms); a worst one-minute p99 of 21.6 ms against 4 ms, in the first minute with the warm-up (minutes 3–15 ran 7.3–10.7 ms); the longest Tick took 98 ms in the first minute and 22–51 ms after it; and 1.43% of Ticks were late or skipped (744 late and 28 skipped of 53,978) against under 0.1%.
  - What it means: per player, a Tick on DanBot's shared CPU costs about 13 times what it does on the Apple M5 Pro, from a slower and busier host plus TLS on every send. The load is still light, about 8% of one core for 15 players. This is logged in `docs/known-gaps.md` (row 103).
  - Also counted: 88 Eliminations and 335 hits; 586 corrections, 118 of them snaps; 6,436 underruns, about one every 2 s per bot against none locally, because internet jitter and late Ticks let the render clock run past the newest Snapshot, and up to 100 ms of extrapolation covers the gap; and 0.028 ms of netcode a frame.
- `pnpm net:soak` against the live server again (version 70b0fcd), on 2 December from 16:12 to 16:17 EST, now with the server's per-phase Tick timing: 1 TDM Room of 15 bot clients, measured for 5 minutes after a 65 s warm-up.
  - Passed, everything players notice: all 15 seated in 10.8 s; no unexpected closes; 10.5 KB/s down and 1.1 KB/s up per bot; memory peaked at 111 MB; and the p99 prediction error was 0.000 m.
  - Failed, the Tick budgets: an average of 1.158 ms against 1 ms (1.345 ms before); a p99 of 8.113 ms against 4 ms, with the longest Tick at 40.67 ms; and 0.722% of Ticks late (130 of 18,018) against under 0.1% (1.43% before).
  - Where the time goes, as average, p99 and slow-Tick mean in ms: `sends` 0.795, 6.529 and 9.454; `sim` 0.248, 1.916 and 1.225; `snapshots` 0.087, 0.628 and 0.842; `other` 0.024, 0.126 and 0.279; `bots` about 0. The event loop's delay had a p99 of 8.02 ms, and garbage collection paused 258 times, for 277 ms in all.
  - What it means: sending to the sockets (TLS writes) is about 69% of the average Tick and most of each slow Tick, while the simulation is close to the local figures (`docs/known-gaps.md`, row 103).
- `pnpm net:soak` against the live server again (version e8b7164, with the staggered Snapshot sends), on 2 December from 17:43 to 17:48 EST: 1 TDM Room of 15 bot clients at an average round trip of 197 ms, measured for 5 minutes after a 65 s warm-up.
  - Passed, everything players notice: all 15 seated in 21.1 s; no unexpected closes; 10.6 KB/s down and 1.1 KB/s up per bot; memory peaked at 113 MB; and the p99 prediction error was 0.000 m.
  - Failed, the Tick budgets: an average of 1.646 ms against 1 ms (1.158 ms before); a p99 of 10.668 ms against 4 ms, with the longest Tick at 65.02 ms; and 1.171% of Ticks late or skipped (205 late and 6 skipped of 18,019) against under 0.1% (0.722% before).
  - Where the time goes, as average, p99 and slow-Tick mean in ms: `sends` 1.163, 9.231 and 12.313; `sim` 0.304, 2.483 and 1.681; `snapshots` 0.141, 1.285 and 1.058; `other` 0.033, 0.271 and 0.131; `bots` about 0. On average a Tick spent 1.564 ms on the CPU and at least 0.105 ms off it. There is no CPU quota, so nothing was throttled, and the hypervisor gave 11–13% of the machine's CPU time to other guests (steal).
  - Also counted: 68 Eliminations and 255 hits; 1,566 corrections, 78 of them snaps; and 1,298 items dropped by the rate limits. The drops, about 1,100 of the corrections and the largest prediction error, 5.31 m, came from one stall of about 2 s on the soak machine's uplink (`docs/known-gaps.md`, row 107).
  - What it means: the host was slower than in the last run (the simulation, whose code didn't change, took 0.304 ms against 0.248 ms). Scaled by the simulation's time against that run, the staggered sends left the p99 as it was and cost about 20% more send time (about 0.16–0.19 ms a Tick); locally they cut the p99 by 12%, so they were kept then. The misses come from DanBot's slow shared core and the steal, which counts as the server's own CPU time: even with nobody playing, about 0.15% of Ticks started late (`docs/known-gaps.md`, row 103).
- `pnpm net:soak` against the live server again (version 392551c), on 2 December from 18:29 to 18:34 EST: 1 TDM Room of 15 bot clients at an average round trip of 37 ms, measured for 5 minutes after a 65 s warm-up.
  - Passed, everything players notice: all 15 seated in 10.7 s; no unexpected closes; 10.5 KB/s down and 1.1 KB/s up per bot; memory peaked at 108 MB; the p99 prediction error was 0.000 m (0.03 m at most); and the rate limits dropped nothing.
  - Failed, the Tick budgets: an average of 1.569 ms against 1 ms (1.646 ms before); a p99 of 11.325 ms against 4 ms (10.668 ms before), with the longest Tick at 53.12 ms; and 1.094% of Ticks late or skipped (192 late and 5 skipped of 18,002) against under 0.1% (1.171% before).
  - Where the time goes, as average, p99 and slow-Tick mean in ms: `sends` 1.120, 8.876 and 10.997; `sim` 0.292, 2.056 and 2.076; `snapshots` 0.127, 1.063 and 1.050; `other` 0.027, 0.191 and 0.178; `bots` about 0. On average a Tick spent 1.499 ms on the CPU and at least 0.095 ms off it. There was no CPU quota, so nothing was throttled, and the hypervisor gave 10.7% of the machine's CPU time to other guests (steal).
  - Also counted: 54 Eliminations and 196 hits; 304 corrections, 54 of them snaps; and 3,086 underruns, about one every 1.5 s per bot (322 in the last run). The interpolation delay follows the Snapshot jitter, so on a clean path it is about 67 ms, and the server's stalls of 48–90 ms on DanBot empty the buffer; up to 100 ms of extrapolation covers them. Underruns follow the network and the host, not the staggered sends.
  - What it means: the Tick budgets fail by about as much as in the last run, although the soak machine's round trip was 37 ms rather than 197 ms (`docs/known-gaps.md`, row 103). With no stall on its uplink this time, the rate limits dropped nothing and there were 304 corrections rather than 1,566 (`docs/known-gaps.md`, row 107). From 30f07ef on, the staggered sends sit behind the server setting `SNAPSHOT_STAGGER`, off by default: on DanBot they cost about 20–25% more send time with no gain at the p99, while locally they cut the longest Tick by 63%.
- `pnpm net:soak` against the live server again (version 5ce2ef6, with `SNAPSHOT_STAGGER` off), on 2 December from 19:08 to 19:13 EST: 1 TDM Room of 15 bot clients at an average round trip of 44 ms, measured for 5 minutes after a 65 s warm-up.
  - Passed: all 15 seated in 10.8 s; no unexpected closes; 10.4 KB/s down and 1.1 KB/s up per bot; memory peaked at 109 MB; the p99 prediction error was 0.000 m (0.009 m at most); and the rate limits dropped nothing.
  - Failed, the Tick budgets: an average of 1.386 ms against 1 ms (1.569 ms before); a p99 of 10.766 ms against 4 ms (11.325 ms before), with the longest Tick at 83.64 ms; and 1.422% of Ticks late or skipped (239 late and 17 skipped of 17,991) against under 0.1% (1.094% before).
  - Where the time goes, as average ms: `sends` 0.893 (1.120 before), `sim` 0.351 (0.292 before), `snapshots` 0.111, `other` 0.026, `bots` about 0. On average a Tick spent 1.309 ms on the CPU (0.882 ms user, 0.427 ms system) and at least 0.100 ms off it, and the steal was 10.3%.
  - Also counted: 35 Eliminations and 132 hits; 201 corrections, 35 of them snaps; 2,402 underruns; and an interpolation delay of 84.9 ms on average, with 9.1 ms of Snapshot jitter.
  - What it means: the two runs differ in little but the stagger, so they are the cleanest comparison so far. With it off, the average Tick fell by 12%, the p99 by 5% and the sends by 0.23 ms a Tick, so the staggered sends cost about 25% more send time. Late Ticks rose because the host was slower during this run: the simulation, whose code didn't change, took 20% longer, and one burst about 4 minutes 20 s in brought 35 late Ticks in 10 s, an 84 ms Tick and a 159 ms event-loop stall. The late-Tick budget fails either way on DanBot, and off is the better default there.
- `pnpm net:perf`: one browser tab and 15 remote players, headless at 1280 × 720 on an Apple M5 Pro, in milliseconds per frame. The throttle slows only the CPU: 2× is about an M1 MacBook Air, and 4× is pessimistic.

  | Run | fps (average) | Netcode | Remote figures | Whole net path |
  |---|---|---|---|---|
  | TDM 1× | 59.7 | 0.06 | 0.13 | 0.19 |
  | TDM 2× | 60.0 | 0.06 | 0.33 | 0.40 |
  | TDM 4× | 49.3 | 0.15 | 0.69 | 0.84 |
  | FFA 4× | 47.3 | 0.16 | 0.59 | 0.74 |

  Over five runs at 4×, the frame rate ranged from 46 to 50 fps, a marginal pass against the 45 fps budget. The campus renderer sets the frame time (about 480 draw calls and 1.85 M triangles); the net path is about 4–5% of the frame.

**Still to do:**
- FolkTown's own domain: the owner buys it, with its DNS on Cloudflare, and `pnpm net:setup` then moves the server to `wss://play.<domain>` on port 443 (see "Moving to FolkTown's own domain" in `docs/multiplayer.md`).
- Until then, renew the DuckDNS certificate by hand between 30 January and 1 February 2027.
- A 16-person playtest.
- Cutting the cost of the sends on DanBot, about 69% of the Tick there, or moving to a dedicated host (`docs/known-gaps.md`, row 103).
- A measurement on a real M1 MacBook Air.
- A 16-tab run of `pnpm net:tabs`, locally and against the live server. Locally, on one Mac, only 4–5 of the 16 campus pages load within the tool's 90 s limit when they open at once (the tabs that loaded joined and saw each other), so the tool should open them in turn.
- A GLB player model that meets `docs/avatar-contract.md`. Until then, everyone is the built-in stand-in figure.
- Stalls of 0.3–1.2 s at respawns and when turning, from shader recompiles when the number of campus lights in view changes. They happen in single-player too (`docs/known-gaps.md`).
- Merging `multiplayer` into `mvp`, which the production site deploys (see `docs/merging-multiplayer.md`). The full final verification run happens after the branches are combined.

## High-fidelity campus (`hifi-campus`, branch `high-fidelity-maps`, 1 December 2026)

**What runs:** the default `/` is the shooter with bots on the `hifi-campus` zone. The zone covers about 1.8 × 1.25 km, from 3rd & West in the west to the Union in the east, and south to the Boilermaker statue (z ≈ -850). `?walk=1` walks the same map. The two older maps were removed in the simplification pass. The coordinator's high-level notes are in `docs/hifi/HANDOFF.md`, which supersedes `docs/hifi-map.md` where they differ. Wiring, URL flags and how to add a module: `docs/hifi/integrator.md`. Per-team reports: `docs/hifi/g1-core*.md` … `g7-extras*.md`.

**Modules** (`packages/saltline/src/campus/hotspots/*.js`). These are auto-discovered by `hifi/hotspots.js` (`import.meta.glob`, excluding `lib/` and `data/`). A module that throws or times out keeps its OSM massing. A hotspot id replaces the massing it covers, and the built-in WALC, Bell Tower and plaza are suppressed when their hotspots exist (in walk mode too).

| Team | Modules | State |
|---|---|---|
| G1 core | belltower, walc, engineering-fountain, memorial-mall | final, merged |
| G2 south-east | union, stewart, hicks, loeb-fountain | final, merged |
| G3 south-west | math, cl50, lawson, armory, recitation | final, merged |
| G4 west | honors, hagle, bechtel, bcc | final, merged |
| G5 far west | krach, windsor, wiley, tss, cordova | final, merged |
| G6 north | cary-quad, mackey, stadium-mall, slayter | final (d7b81e7), merged. Mackey viewpoint (-86,-598) → (-135,-640), from the street like the 2016 photo |
| G7 extras | third-west, props-drum, props-diversity-tree, props-statue, props-police, props-citybus | final, merged |
| (pre-hifi) | elliott | existing v5/v6 hotspot |

**Fast travel:**
- `T` opens the menu; `[` / `]` cycle through the viewpoints; `?at=<id>` starts at a viewpoint.
- The 33 viewpoints live in `src/campus/hifi/viewpoints.json`, one per id above. The coordinator refines them after each merge.
- Ids with no loaded module are listed as massing, and `[` / `]` skip them.

**Prewarm** (`hifi/prewarm.js`, off with `?prewarm=0`): behind the loading screen, all hotspot textures are uploaded (272, about 4 s) and every hotspot group's shaders are compiled. With all modules at medium quality:

| Run | p99 before | p99 after | Frames > 60 ms before | Frames > 60 ms after |
|---|---|---|---|---|
| Shooter bench | 57.5 ms | 47.3 ms | 21 | 11 |
| Union walk | 75 ms | 46 ms | 26 | 1 |

**Other parts:**
- Arenas: `hifi/arena.js`.
- Street furniture and road markings from OSM: `hifi/street.js`.
- Far-LOD shells: `hifi/farlayer.js`.
- Distance culling of hotspot groups beyond 1100 m.

**Performance:** the shared 16 GB M1 meets the 45 fps target at medium at most spots.
- Shooter at spawn: about 46 fps live (median frame 10.8 ms).
- Walk bench: 56 fps.
- Union walk, steady state: 11–17 ms per frame.

**Known gaps:**
- Viewpoints and arena centres are first guesses. Arenas have no cover points or objectives.
- Hotspot `floor(x,z)` only applies in walk mode; in the shooter, raised decks are solid prisms.
- Hifi walk mode has no ortho or far-photo ground and no ground decals. Grass shows at some paved-area edges (mask about 0.43 m/px).
- Remaining shooter hitches come from game code (first use of effect shaders and enemy textures), not the map.
- `props-statue` takes about 0.9 s to build.

**Assets:** every hifi asset and reference is in repo docs campus (hifi-campus), with external marked.

## History

This file used to carry the handoffs of 12 and 13 November: the first prototype in `packages/client`, the move to Saltline and the walk prototype. That code is gone, so the sections are too; `git log -p -- docs/build-status.md` has them.
