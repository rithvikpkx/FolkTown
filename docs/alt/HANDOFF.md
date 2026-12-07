# Handoff: `high-fidelity-alternate` coordinator

> [!IMPORTANT]
> **7 Dec 2026, eighth combined bake: `dev` = `b111ae40` plus:**
> - MSEE from the plans (`9a5fb39b`): the Brown Atrium interior, with the near site riding far's lift (fixes the facade grass band and the buried mall-walk pavers);
> - roomkit `aebf0e9f`: multi-layout covMerged (`cov-ag-forestry` EEL+FPRD, `cov-stadium-health` Heine/JNSN/PUSH), church chancel roof and arched windows, kit sun fill;
> - render-only perf-tex (trec, union) and the SC/ELLT nits; tools-only gate-kit (interior-budget texUsers).
>
> **Re-baked to world id `c1ea2c88…` (was `779fe9cd…`).** All audit rects were re-run; the new cov-ag-forestry (8 adds) and cov-stadium-health (11 adds) fixes were added, and brees's fixes are no longer needed. Next bake: roomkit `f3a06be0` (church join, JNSN pads, FORS), sprawl-lift `658fba46`, Owen's door, KRCH, FRNY. When `dev` goes to `main`, deploy the release server with it. See `docs/build-status.md` ("Eighth combined bake").
>
> **7 Dec 2026, seventh combined bake: `dev` = `1c302fb0` plus:**
> - the plan-based Stanley Coulter and Wetherill interiors, the latter with its nits;
> - roomkit `acfb6801`: B9 church pews and chancel, and the 6 m meeting-table cap;
> - render-only HOVD, BRNG and ELLT nits;
> - perf `30cf434f`: lights and textures for armory, mackey, windsor, cordova and honors.
>
> **Re-baked to world id `779fe9cd…` (was `3682c9e4…`).** All 40 audit rects were re-run; only the wetherill and world-univ-church fixes changed. Next bake: MSEE, KRCH, the SC and church nits. When `dev` goes to `main`, deploy the release server with it. See `docs/build-status.md` ("Seventh combined bake").
>
> **7 Dec 2026, sixth combined bake: `dev` = `2fc31d23` plus the plan-based ELLT, UNIV (with its nits), ME, BRNG and HOVD interiors; the roomkit up to `77b34a9a`; and the render-only Meredith South atlas and Ford Dining perf.**
> - **Roomkit:** B6 (TSS, BCC, Cov Curtain, Cov Lyle), the furniture fix, B7 (FST east/west/central, Hagle), no coplanar collider faces, and B8 (University Church, Hort greenhouse, Schwartz Tennis).
> - **Re-baked to world id `3682c9e4…` (was `666f6c1a…`).** `collision-fixes.json` was spliced per module from fresh raw rect audits, and the campus golden trace was re-recorded.
> - **Next bake:** roomkit B9, the HOVD, BRNG and ELLT nits, and Stanley Coulter.
> - When `dev` goes to `main`, deploy the release server with it. See `docs/build-status.md` ("Sixth combined bake").
>
> **7 Dec 2026, fifth combined bake: `dev` = `59e26882` plus the plan-based ARMS, Stewart and Recitation interiors (with their render-only nits), the MSEE NE stoop, and the roomkit up to `7875ebcf`.** The roomkit part brings outline walls, dress v2, Owen, Tarkington, Hampton, batches 3–5 (Bindley, Brees, Hawkins, Hull band, Frieda Parker, Meredith, Cov Haas, Psych Sci, Cov Tel, Cov Chas, Marriott, Lambertus) and the wall-collider fix `758c22e9`, which stops colliders sharing a face. **Re-baked to world id `666f6c1a…` (was `180e7fb9…`).** `collision-fixes.json` was spliced per module from 26 raw rect audits, and the campus golden trace was re-recorded. Next comes a sixth bake: roomkit `ca29725f` (B6/B7, once fst-west's stoops are fixed), ELLT, UNIV, ME, BRNG, HOVD, the Meredith South atlas and the Niswonger split. When `dev` goes to `main`, deploy the release server with it. See `docs/build-status.md` ("Fifth combined bake").
>
> **7 Dec 2026, fourth combined bake: `dev` = `3a9d1f95` plus the plan-based Physics, Knoy and Brown interiors and the roomkit, `e8197cec`. The roomkit puts generated ground floors in 16 buildings: Peirce, Stone Hall, Matthews, Young, Grissom, Pao, Shreve, Harrison, McCutcheon, Potter, Biochem, AGAD, Fowler, Hanley, Hansen and Horticulture. Also in it: the MSEE stoop pedestals and render-only Krannert/CL50 nits. Re-baked to world id `180e7fb9…` (was `05370158…`).** `collision-fixes.json` was spliced per module from 13 raw rect audits, and the campus golden trace was re-recorded. Next comes a fifth bake: roomkit HEAD (Owen, Tarkington, Hampton, dress v2, batch 3), ELLT, Stewart, ARMS, the Meredith South atlas and the Niswonger split. When `dev` goes to `main`, deploy the release server with it. See `docs/build-status.md` ("Fourth combined bake").
>
> **7 Dec 2026, third combined bake: `dev` = `f00424de` plus the plan-based PMU, Hicks, Hillenbrand, Wang, Math and acad-eng interiors (Lawson, Krannert, BHEE, CL50, Rawls), render-only Lilly/MSEE/DSAI/airport perf, texture sharing (tex-share), interior dispose (V-INT-025) and the interior budget gate (`tools/hifi/interior-budget.mjs`). Re-baked to world id `05370158…` (was `d828b6a6…`).** `collision-fixes.json` was spliced from raw rect audits (north: union + hicks; Wang; Hillenbrand), and the campus golden trace was re-recorded. Next comes a fourth bake: the roomkit pilot and batches, then more hero interiors. When `dev` goes to `main`, deploy the release server with it. See `docs/build-status.md` ("Third combined bake").
>
> **7 Dec 2026, second combined bake: `dev` = `614e0f68` plus Lilly (the plan-based interior), the airport work (H6 propulsion lab, Niswonger), the Birck atrium and the exterior polish (Bittinger, Folk Field, dorms-w). Re-baked to world id `d828b6a6…` (was `a8e9df6b…`).** `collision-fixes.json` was spliced per module from four raw rect audits (core, Birck, Bittinger, airport), and the campus golden trace was re-recorded. Next comes a third bake: the acad-eng plan pass (Krannert, BHEE, Lawson, Rawls, CL50), the plan-based Wang, Hicks and PMU. When `dev` goes to `main`, deploy the release server with it. See `docs/build-status.md` ("Second combined bake").
>
> **7 Dec 2026: `dev` = `a3431505` + the Wang interior and the academic-eng shadow fix (from `ojas/academic-eng` `7c072f97`, `0b1de111`), re-baked to world id `a8e9df6b…` (was `d0b4afb2…`; `wang` fixes module from a raw rect audit, campus golden re-recorded).** Landed from Ojas's local swarm (branch `ojas/land`) ahead of the fleet's vex 2.0 flip, which rebases on top (DECISIONS.md on `swarm`). Next: the Lilly, airport (Niswonger, H6 lab), Birck and exterior-polish work, in one combined re-bake. When `dev` goes to `main`, deploy the release server with it. KTX2 stays opt-in; inferred layouts are allowed where no photos exist, marked in `layout-spec.md`; no Blender. See `docs/build-status.md` ("Interiors of 7 December").
>
> **6 Dec 2026, 01:00 ET: `dev` = `9a0b3c97` (map-refine merged with dev `7656f734`), world id `7d5bf004…`.** Interiors of 6 December are on dev (see `docs/build-status.md`). The owner gave standing permission to push map-refine to dev when logical (fast-forward, fully verified). 5 interior teams running: world, dorms-north, academic-core, academic-eng, context. Awaiting the owner: full re-audit + `?gbox=new` flip, `?ktx2=1` default, facade KTX2 pre-bake, low preset.
>
> **Current state (2 Dec 2026, 22:10 ET). Read this first; everything below "History" is older.**
> - **3 Dec 2026: the branches are `main` and `dev`.** `high-fidelity-alternate` and `v1-release` were deleted from GitHub after `main` held all of their commits, and the game server was redeployed with world `68d93502…`. Branch off `main`; finished work goes to `dev`, then `main`. Below, read `high-fidelity-alternate` as a local integration branch.
> - **Base is v1.** `high-fidelity-alternate` was fast-forwarded onto `v1-release` (4c03304). The rules for working from v1 are in `docs/team/v1-handoff.md` Part 3 and in the Integration section of `docs/alt/PLAN.md`: finished work goes to `dev`, re-bake when colliders change, the deploy budget, and Stewart is Rithvik's.
> - **All nine unmerged `alt/*` WIP branches are merged onto v1:** academic-core, academic-eng, airport, athletics, context, dorms-north, dorms-sw, dorms-w and world. fields-corec was already in. The only conflict was `hotspots/stewart.js`, where v1's version (Rithvik's) was kept.
> - **Re-baked:** the collision bake was stale after the merges, so it was re-baked. The new world id is `68d93502…` (old `7c470831…`). The campus golden trace was re-recorded. `golden-traces --check` and `pnpm test` (1500 tests) pass. **Atharv must redeploy the game server before this reaches `main`.**
> - **Terrain exaggeration:** Ojas decided to **keep vex 1.5** (2 Dec 22:06, after vex 1/1.5/2 comparison shots). The decision is made.
> - **No agents are running.** To resume, relaunch the teams fresh from `.worktrees/.cache/RESUME-BRIEF.md`, then tell them to `git merge high-fidelity-alternate` first. Open critiques per team are in `docs/alt/<team>.md`.
> - **Tooling:** pnpm 12.18.0 is installed locally at `.worktrees/.cache/pnpm/node_modules/.bin`. Put it on PATH for `collision-bake.mjs` and `pnpm test`. The npm cache is `.worktrees/.cache/ft-npm`. Never use `/tmp`.
> - **Perf (v1 handoff step 5):** `POSES=tools/alt-arena-perf-poses.json node tools/alt-world-shots.mjs` prints draw calls and triangles at each spawn Arena. The numbers are in the "Perf" section at the end.
> - **Open question (don't act on it):** v1's `AGENTS.md` says not to keep asset ledgers, yet `docs/assets.md` and `tools/alt-assets-ledger.py` still exist. Leave both until Ojas and Rithvik agree.

## Perf at the spawn Arenas (2 Dec 22:10, after the WIP merges, q=medium, 1280×720, headless Chrome on Ojas's Mac)

Frame rate was 60 everywhere (vsync cap on this machine), so the table compares cost, not fps. Atharv is measuring the client side on an M1.

| Arena (camera at centre, 1.7 m) | Draw calls | Triangles |
|---|---|---|
| belltower (N / S / E / W) | 798 / 1045 / 1039 / 1336 | 3.67 M / 4.30 M / 4.51 M / 4.66 M |
| union | 516 | 3.51 M |
| founders | 885 | 3.77 M |
| lawson | 1079 | 4.33 M |
| honors | 1303 | 4.72 M |
| krach | 1443 | 4.67 M |
| stadium | 577 | 3.63 M |
| cary | 686 | 3.70 M |
| slayter | 745 | 3.86 M |
| statue | 924 | 4.16 M |
| third-west | 897 | 3.87 M |

Breakdown of the visible meshes at belltower-W and krach, before frustum culling:

| Group | Triangles (belltower-W / krach) | Meshes |
|---|---|---|
| `hifi_street` (street furniture, kerbs, markings) | 1.62 M / 1.62 M | 69 |
| `campus_ground` | 0.82 M / 0.86 M | 178 |
| `campus_trees` | 0.79 M / 0.83 M | 259–264 |
| `hifi_roads` | 0.62 M / 0.74 M | 90–117 |
| `hifi_massing` | 0.51 M / 0.51 M | 104 |
| the biggest hotspot module (`walc`, `honors`) | 0.25 M / 0.09 M | 84 / 22 |

What this suggests:
- The map-wide world layers cost far more than the hotspot modules. `hifi_street` is the same 1.62 M triangles wherever the camera stands, so it is probably loaded whole with no distance culling or LOD. That is the first place to look, before cutting detail from any building.
- **Textures:** 1055–1083 are resident.
- **Geometries:** these climb from 2281 to 4040 as the camera travels between Arenas, so nothing is released after a visit. That's worth checking for long online sessions.
- These are numbers only. Nothing has been cut yet (the v1 handoff says to report before cutting).

## History

Session 4, 2 Dec 2026, 01:50 ET.

Replaces the session 2/3 handoff. The outgoing coordinator was **a364be23-144f-4363-8f6e-27239035c507**. Earlier coordinators were f53d4a63…, e2590313… and are gone.

> [!NOTE]
> **02:19 update:** the coordinator is now **bd9228d8-2cae-4100-8eb9-697d71597729**. ca6c47b passed both checks and was pushed (62ff173). The a364be23 team agents did not resume after the 01:50 server restart (no activity for 25 min, messages ignored), so all 10 were relaunched as subagents of bd9228d8 from `brain/bd9228d8-…/scratch/common.md`. The table below lists the **old** ids, which are now the predecessors. New ids: world 09594123-0dc4-4bb1-8f11-85e8c924e811 · dorms-north f35ce804-6ebd-4216-a402-9c625b058e98 · academic-core d2b86341-64e3-455a-a958-21ea4ffdcb2a · academic-eng 4ab73cec-9916-4004-8126-29c8df239bcf · athletics caca5d5f-4b8d-400e-ae71-eede74c7eaf4 · dorms-w 4a56bb00-e9e7-464a-a70f-8bec8396658b · dorms-sw d83ecfa0-dad5-4fc4-a6d4-83636fc0750a · fields-corec 6a5d11ba-6b7a-4eb6-999e-17c5cd005a4b · airport 1549ece4-db0d-4c3f-a971-b66d40a11fc3 · context 60bb760a-545a-431f-a7a7-1865064d98a4. Academic-core's unassigned work: Stewart, Hicks, Math, Recitation.

## What we're building

FolkTown is a three.js/Vite Purdue FPS (package "Saltline"). The owner is Ojas (deshpao@purdue.edu).
- Repo: https://github.com/rithvikpkx/FolkTown
- Branch: **`high-fidelity-alternate`**
- Preview: https://folktown-git-high-fidelity-alternate-rithvikpkx-7614s-projects.vercel.app/?at=<hotspot-id>. Vercel deploys on every push.

**Goal:** a proper version of the whole Purdue campus plus bits of the surroundings. Priorities, in order:
1. Exteriors and real streets with elevation, including the uphill to Mackey and Ross-Ade.
2. A 3D-ish, vibrant minimap. Done; the ui team is finished.
3. Interiors, **only after the owner approves the exteriors**: WALC, Stewart, Elliott, two dorms, two dining halls.

**Quality bar:** the `third-west.js` and `walc.js` hotspot modules.

**Map extent:**
- Detailed area: x −3350…+800, z −1460…+2450 m from the Bell Tower.
- North lobes, added this session:
  - Celery Bog: x −2600…−1200, out to z −2600.
  - Lilly Nature Center: x −2050…−1600, out to z −2900.

**Owner directive (session 3):** "you can start the dorms w team again. no holds barred now." Run as many teams as useful; 10 have been running.

## Current state (01:50)

**Integration worktree:** `/Users/ojas/Coding/FolkTown/.worktrees/high-fidelity-alternate`.
- **origin = 7f1f36e** (Alexander aerial fill), pushed and live.
- **Local HEAD = ca6c47b**: merge of athletics 8371cc6 (Holloway Gym hall, Mackey slits/beds/reshoot). Its checks were running at handoff, so it is **not pushed**. Re-run the checks (below); if they pass, run the ledger, commit this file and push.

**Merged and pushed in session 3 (all checks passed):**
- athletics: Mackey SW plaza, drum and canopy; FPC forecourt and pavilion; Lambert.
- fields-corec: Alexander Field (fixes, then aerial fill); Krach; CoRec west and wedge prow; Schwartz tennis and tree belt.
- dorms-sw: Shreve, Earhart plaza, Shreve polish.
- dorms-w: First Street Towers (portal rounds through 7), Hanley, Meredith, leafy shrubs in all 11 modules. List 1 done.
- academic-eng: Forney, Engineering Mall, Hampton (`hamp`).
- dorms-north: Cary Quad, Ford Dining fixes, Hawkins (`hawkins`). List 1 done.
- academic-core: Knoy, Rawls, Lilly, Wetherill polish, Brown Lab (`brown`).
- world:
  - North lobes.
  - Lazy nav.
  - `noGrass` on hotspot paving.
  - Terrain-aware statue.
  - Hitch cuts.

**Owner:** has been told about everything up to 7f1f36e. Not yet told about the athletics merge in ca6c47b (Holloway, Mackey).

## Team agents (all subagents of a364be23)

> [!IMPORTANT]
> **7 Dec 2026, fourth combined bake: `dev` = `3a9d1f95` plus the plan-based Physics, Knoy and Brown interiors and the roomkit, `e8197cec`. The roomkit puts generated ground floors in 16 buildings: Peirce, Stone Hall, Matthews, Young, Grissom, Pao, Shreve, Harrison, McCutcheon, Potter, Biochem, AGAD, Fowler, Hanley, Hansen and Horticulture. Also in it: the MSEE stoop pedestals and render-only Krannert/CL50 nits. Re-baked to world id `180e7fb9…` (was `05370158…`).** `collision-fixes.json` was spliced per module from 13 raw rect audits, and the campus golden trace was re-recorded. Next comes a fifth bake: roomkit HEAD (Owen, Tarkington, Hampton, dress v2, batch 3), ELLT, Stewart, ARMS, the Meredith South atlas and the Niswonger split. When `dev` goes to `main`, deploy the release server with it. See `docs/build-status.md` ("Fourth combined bake").
>
> These agents were spawned by a364be23 and send `READY alt/<team> <sha>: <one line>` **to a364be23**. A new coordinator won't receive those messages. First, check each one is alive by reading its transcript tail with read_file:
> `/Users/ojas/.gemini/antigravity/brain/<id>/.system_generated/logs/transcript.jsonl`
> Then `send_message` each live agent: "Coordinator is now <new id>; send READY and questions there." Relaunch dead ones with the template (below), passing the old id so they can read their predecessor's transcript. Never run two agents on one worktree.

Each team works in `/Users/ojas/Coding/FolkTown/.worktrees/alt-<team>` on branch `alt/<team>`. "Ahead" = commits not yet in integration as of 01:48; those are WIP until the team sends READY.

| Team | Agent id | Head (ahead / dirty) | Current work |
|---|---|---|---|
| world | 3705be03-76b7-48ce-b929-baf5d161844e | 04d2ebb (1 / 10) | Perf lead. Re-measure; levelReady→first-frame gap and hotspot staging; Slayter Hill surface; Wooden Dr / Stadium Ave uphill elevation pass |
| dorms-north | 1fc32046-b035-4280-b8c2-253a068f2520 | 835d835 (1 / 2) | List 2: Union + Union Club Hotel exterior (default spawn, so keep load flat), then Hilltop Apartments / Purdue Village |
| academic-core | 9a75440b-7647-43e5-94f2-c4fca5da317e | 7c54028 (0 / 23) | Elliott exterior (main entrance = SW drum, PURDUE BANDS Deco door, on the 3rd St loop). Critique to apply: Wetherill limestone warm buff #d8ceb4 and taller doors; Brown brick brown-purple, weathered concrete; Knoy darker purple-brown with deeper reveals; Knoy/Lilly/Rawls shots in game, not harness renders |
| academic-eng | ef872a01-f8ee-4971-8b52-920d4fb5ef2a | 04959c7 (0 / 14) | Rest of list (WANG, POTR, etc.). Critique: light concrete mall walk; Hampton white frames and sculpted relief |
| athletics | f146650e-9e86-4a73-9c11-7b4fea80ea5d | 8371cc6 (0 / 0) | Critique sent 01:47: no more interiors (Holloway hall kept); Mackey shot from the SW crosswalk with the drum filling the frame, nothing blocking, daytime sun, no orange tree. Then the remaining athletics exteriors |
| dorms-w | 8ec6b287-191e-428f-8fc4-7cf3c9d4b5b7 | a3ccac8 (3 / 0) | List 2: Ag Mall cluster (PFEN, AGAD, Smith, Whistler, HORT, FS, Hansen, BCHM, mall walks/fountain), then Discovery Park (Birck, Bindley, Burton Morgan, Mann) if unowned |
| dorms-sw | 29bd0cf7-6a3a-47d0-837c-021598dda2d9 | 6b8b37a (0 / 8) | Critique sent 01:35: Shreve front blocked by two near trees (thin or crown-lift them), connector too white (darker grey precast, dark glazing), curved S-walks. Then Harrison, McCutcheon |
| fields-corec | 5d69c855-b52f-4819-b59f-111637795d1d | c899637 (0 / 0) | Critique sent 01:41: berm compare shot in game; low pale concrete LF wall without fence; continuous 3B bleachers; mixed trees. Then TREC, Hull, Rankin, NW venues, Bittinger, Folk |
| airport | ded179b0-e2a2-4500-af3b-462039784e09 | c417ba7 (3 / 4) | Terminal + tower, Niswonger/SimCenter, hangars, aircraft. No READY in session 3 yet |
| context | 5938edaf-c3f0-42d8-8d5d-3a131a495f18 | 8199c34 (8 / 29) | (1) horticulture-garden and celery-bog places walkable (owns those travel entries; Celery trailhead at −1680, −2125); (2) farms, golf, Happy Hollow, Wabash; (3) pale map / empty horizon east of x 800, low-detail West Lafayette and Lafayette; (4) Chauncey, New Chauncey/Levee, frat row; (5) perf help. Owns `campus/env/trees.js` (default species now summer green) |
| ui | 9182c034-6f12-4f4c-a104-5ffab70facee | 5efe7be | FINISHED, idle |

`alt/perf-lights` (57fc84c) is an old, fully merged branch with no agent.

**Relaunch template:** `/Users/ojas/.gemini/antigravity/brain/a364be23-144f-4363-8f6e-27239035c507/scratch/common.md`.
- Fill in `{TEAM}`, `{ID1}`, `{ID2}` (previous agent ids) and `{TASK}`.
- Replace the coordinator id with your own.
- Add this note: "the sandbox may be broken; if sandboxed commands fail with 'globs not supported', use BypassSandbox for the commands that need it and read_file/write_file for files".

Session notes and the agent table: `.../a364be23-.../scratch/session3.md`.

**Unowned work** for teams that finish: Stewart Center exterior, Hicks, Math, Recitation, Lawson, CL50, Armory, Bechtel, Hagle, vet school (Lynn Hall). Team ownership is in `docs/alt/PLAN.md`. Union is now dorms-north's. Griffin N/S became Frieda Parker / Winifred Parker (fields-corec: `frieda-parker.js`, `tss.js`).

## Merge procedure

1. Merge in the integration worktree, batching queued READYs:
   ```sh
   git merge --no-ff -q -m "Merge alt/<team>: <what>" <sha>
   ```
2. Run both checks, background, NotificationTimeoutSeconds 400. Never run two checks at once, and don't merge while a check is running:
   ```sh
   cd .worktrees/high-fidelity-alternate && export npm_config_cache=/tmp/ft-npm npm_config_prefer_offline=true && READY_MS=60000 tools/hifi/ft-lock.sh node tools/saltline-check.mjs 2>&1 | tail -5; echo EXIT1=$pipestatus[1]; READY_MS=60000 PAGE='index.html?walk=1' tools/hifi/ft-lock.sh node tools/saltline-check.mjs 2>&1 | tail -5; echo EXIT2=$pipestatus[1]; uptime
   ```
   - Both must exit 0 with `errors: []`.
   - Ready time is 7–12 s at load ~5–7, and 15–21 s at load ~20.
   - On a ready:false or timeout, rerun with READY_MS=90000 to tell machine contention from a regression. Send real regressions to world.
3. Ledger and push:
   ```sh
   cd .worktrees/high-fidelity-alternate && python3 tools/alt-assets-ledger.py; git add docs/assets.md; git diff --cached --quiet || git commit -qm "Update alt asset ledger"; git push -q origin high-fidelity-alternate
   ```
4. Review the new shots against the photos and the WALC bar: `git diff --stat HEAD^1 HEAD | grep -E 'jpg|png'`, then open the side-by-side JPGs with read_file. Send the team a short, specific critique.
5. Tell the owner briefly what's new, with `?at=<id>` links (`<id>` is the hotspot module filename).
6. Re-arm a 15-minute `schedule` timer for periodic checks: `manage_subagents list` (or transcript tails), then revive errored or stalled agents with send_message.

## Environment

- **Sandbox broken since ~00:31 (1 Dec night).** Every sandboxed command fails with `sandbox configuration error: readwrite regex:.*: globs not supported`.
  - Workaround: try sandboxed first; if it fails, use BypassSandbox for that single command (git reads too). Use read_file/write_file for files.
  - Do not edit sandbox config. The owner has been told.
- When the sandbox works:
  - Builds need `export npm_config_cache=/tmp/ft-npm npm_config_prefer_offline=true`.
  - Chrome checks, git writes and push always need BypassSandbox.
  - Sandboxed `git merge-tree` fails.
- **zsh:** unquoted globs that match nothing fail ("no matches found"); quote them.
- **Machine:** M5 Pro, 24 GB. `tools/hifi/ft-lock.sh` is the heavy-job lock. Load has been 4–20 with 10 agents.
- Some agents occasionally stall in waiting_for_input on file-read approvals; only the owner can clear those.
- `gh` is not installed. Vercel status: `curl https://api.github.com/repos/rithvikpkx/FolkTown/commits/<sha>/statuses`.

## Key technical facts

- **Projection** (geo.ts), with origin lat 40.42728706, lon −86.91406754:
  - `x = (lon + 86.91406754) * 84666.5`
  - `z = -(lat - 40.42728706) * 111195.1`
- **Hotspot modules** live at `packages/saltline/src/campus/hotspots/<id>.js` and are auto-discovered by `campus/hifi/hotspots.js`.
  - The contract is in `docs/hifi-map.md`.
  - A module's `view` sets its fast-travel spot.
  - Interiors use `lib/interior-kit.js`.
- **Tree slabs/blobs:** world found three root causes and the context team applied the fixes in `trees.js`:
  - probe cube cameras dragged the tree LOD bubble;
  - the impostor ground-shade quad was thrown long by the low sun;
  - unspecified species defaulted to late-season colours.
- Agent team rules: `docs/alt/BRIEF.md`. Plan and ownership: `docs/alt/PLAN.md`. Per-team notes, each with an Assets section: `docs/alt/<team>.md`. Shots: `docs/alt/shots/<team>/`.

## Open items

1. Check ca6c47b and push it. Tell the owner about Holloway and Mackey.
2. Re-point every live agent to the new coordinator id, or relaunch it.
3. Keep merging READYs, reviewing shots and sending critiques.
4. Give finished teams unowned work from the list above.
5. **Exterior review point:** when the exterior teams send final summaries, give the owner a review with links and ask for approval. Only then start interiors.
6. At the end: update status in `docs/alt/PLAN.md` and this file. Optionally `git worktree remove` the team worktrees.
7. Already raised with the owner: the branch's `AGENTS.md` says "do not maintain asset ledgers", which contradicts the owner's rule. The owner's rule is followed. Don't edit `AGENTS.md` unless asked.

## Constraints (must keep)

- **Branches:**
  - Never modify or push `high-fidelity-maps`.
  - Never touch the owner's main checkout `/Users/ojas/Coding/FolkTown` (on `v10-artifact` with uncommitted owner changes).
  - Push only `high-fidelity-alternate`; `alt/*` stay local.
- **Assets:**
  - Any freely downloadable asset may be used. Record it (URL, author, licence or `needs-clearance`) in team docs, which feed `docs/assets.md` through the ledger script.
  - No paywall, login, DRM or anti-scraping bypass. No ripping from games.
  - No Blender; GLBs are fine.
- **Access:** never edit permission or sandbox config, and never bypass access controls.
- **Communication:** concise owner updates, one each time something new reaches the link, with `?at=` links. Don't ask the owner about basic git or grep.

## PAUSED 2026-12-02 03:48 (owner request)

All 10 team agents and their helpers were killed (coordinator bd9228d8 kill_all). Each team branch has a WIP snapshot commit "WIP: paused (coordinator snapshot, unreviewed)": academic-core f5341a4, academic-eng 7803ad6, airport 48c841a, athletics 6c257cf, context 55b04bd, dorms-north aab72d8, dorms-sw 6d1facf, dorms-w 2c8147e, fields-corec 7140395, world 2dd599f. Integration HEAD 4b3f5f1 has two UNCHECKED, UNPUSHED merges (dorms-w 0f855bb Ag Mall batch 1, academic-eng b527adb); origin is at d753521. On resume: run the check on 4b3f5f1 and push, then relaunch the teams from scratch/common.md with their worktrees and WIP. Pending owner decision already made: vex 1.5 default (world, not yet done). New rules: no /tmp anywhere, npm cache at .worktrees/.cache/ft-npm, scratch files in <worktree>/.scratch/, in-game shots only.

## RESUMED 2026-12-02 18:27

Teams relaunched from .worktrees/.cache/RESUME-BRIEF.md (no /tmp, no ~/.gemini reads, max 1 helper, in-game shots). New ids: world c409f514-87e7-41f5-8566-fad1ecb06935, dorms-north b9a1fae7-f9cc-4929-a0b6-0c9328527c64, academic-core c5953c31-9075-47b7-b822-4b7317e4a3fb, academic-eng e3355ed0-1ffb-403e-a4fa-790392ab197e, athletics d539f017-c122-4625-adba-0f18f9adac89, dorms-w 50c754c5-e8a4-4b3a-a2d4-00b9d18ddb1e, dorms-sw 05135943-3ebe-44bc-a3d4-b4075fda8186, fields-corec 1f4b2d25-de3d-4b55-8e15-ffad8094e21c, airport 7375744b-31a4-4bed-a4b2-d48b85f6a7d8, context 609cb20c-51ae-4c6b-a12d-8e67dd3f7129.

## STOPPED 2026-12-02 19:10 (owner: release merge into v1-release)

Every team agent has been killed and no processes are running. `high-fidelity-alternate` is pushed and both checks pass. It includes everything that had passed review: the academic-core Wetherill/Knoy/Elliott R5, the Bell Tower granite and plaque, Hagle and Bechtel, Hull R4 and Rankin R3.

Unmerged work on local `alt/*` branches. Each tip is either a blind "WIP: wrap-up snapshot" commit or clean. None of it has been reviewed or merged. Review it before merging when we resume:

| Team | Tip | State |
|---|---|---|
| academic-core | 253cadb | WIP (started on the Knoy fixes) |
| academic-eng | e917844 | WIP (Hagle glass, grass-on-pavement) |
| airport | ce35fb9 | clean |
| athletics | a606f04 | clean |
| context | bffbddd | WIP |
| dorms-north | a4d5167 | WIP (Union round) |
| dorms-sw | fe46972 | WIP (pavers, autumn tree) |
| dorms-w | 516a44d | WIP (Ag Mall critique) |
| fields-corec | 56b835f | merged |
| world | bf78839 | WIP (vex 1/1.5/2 comparison owed) |

To resume, relaunch the teams fresh with `.worktrees/.cache/RESUME-BRIEF.md`. The open critiques per team are in the team notes `docs/alt/<team>.md` and in the coordinator log. Also still pending: the owner's choice of vex 2 versus 1.5, and the owner's approval of the exteriors before interiors start.
