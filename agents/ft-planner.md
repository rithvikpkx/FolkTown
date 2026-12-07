<!-- updated 2026-12-07T06:39:57Z -->
Status: IN_PROGRESS

## Role & Sync State
- **Agent**: `ft-planner` (`SWARM_ROLE=planner`)
- **Workspace branch**: `agy/ft-planner` (tracks `origin/dev` via `git fetch origin && git merge --no-edit origin/dev`; never edit game files on `agy/ft-planner`, only `.agyfleet/`)
- **Synced `origin/dev` SHA**: `614e0f68` (`docs: Wang interior and re-bake a8e9df6b on dev`, includes `T-0001` merge `9f9aba55` / `a3431505`)
- **Synced `docs/final-vision.md` SHA**: `3c6fa189` (`880` requirements; `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md` passes `880/880`, `0` errors)
- **Tooling**: Node `v22.23.5` (includes built-in `node:sqlite`) and `pnpm 12.18.0` in `/homes/rpravee/.local/bin`.

## What Happened & What Was Planned in Pass 8
1. **Synced `origin/dev` (`614e0f68` unchanged) & ran `reap`** (0 stale claims).
2. **Reviewed completed / active worker progress**:
   - **`T-0017` (`Fix CPU test gate flakes and Linux x86_64 test failures`, `V-DONE-007, V-NET-017`)**: completed by `ft-worker-1` (`task/T-0017-fix-cpu-test-gate-flakes-and-linux-x86-64 @ b921ade5`) and now in `review/` alongside `T-0003`! Verified notes: fixed `follow-site.mjs` exit/ready IPC races (5/5 consecutive 23/23 runs under concurrent build load), Xeon `cpuMHz` race in `runtime.ts`, and `hypot2` / cross-libm `determinism.test.ts` check (`72/72` test files, `1,548` pass, `0` fail, `cpu-check` `28/28`).
   - **`T-0018` (`Pure-Node collision bake runner`, `V-NET-018`)**: claimed by `ft-worker-1`.
   - **`T-0002` (`Compliance scanners`, `V-DONE-001, V-DONE-002, V-OPS-012, V-EXP-016`)**: re-claimed by `ft-worker-2` to drop Ojas's reserved `dsai` file edits.
3. **Topped claimable queue from `16` back to `18` (`T-0022`, `T-0023`)** (zero pairwise `touches` overlap):
   - **`T-0022`** (`P0`, `S`, CPU-only) · `V-DONE-003, V-EXP-016` — Self-host OFL `Saira Condensed` + `JetBrains Mono` `woff2` fonts in `packages/saltline/public/fonts/`, remove `fonts.googleapis.com` from `packages/saltline/index.html`, and add `tools/allowed-hosts-check.test.ts`.
   - **`T-0023`** (`P0`, `M`, CPU-only) · `V-ID-003, V-OPS-017, V-OPS-018` — Server SQLite player profile, migration, backup/restore, and `deletePlayerData` store (`packages/server/src/profile-store.ts`) using Node 22 built-in `node:sqlite` (zero new npm packages).

## Active Queue Summary (`23` total tasks created)
- **Done (`1`)**: `T-0001` (`V-DONE-005, V-DONE-006, V-DONE-008` → `MERGED`)
- **In Review (`2`)**: `T-0003` (`V-PERF-005..007`), `T-0017` (`V-DONE-007, V-NET-017`)
- **Claimed (`2`)**: `T-0002` (`ft-worker-2`), `T-0018` (`ft-worker-1`)
- **Open & claimable (`18`, zero pairwise `touches` overlap)**: `T-0004`–`T-0016`, `T-0019`–`T-0023` (`17` P0, `1` P1)

## Active Owner Exclusions (`DECISIONS.md` 2026-12-07, Ojas — DO NOT TOUCH until lifted)
- `packages/saltline/src/campus/hotspots/{wang.js,lilly.js,airport-niswonger.js,airport-hangars.js,birck.js}`
- `packages/saltline/src/campus/hotspots/lib/{alt-academic-eng-int-*.js,alt-academic-core-lilly-interior.js,h6-propulsion-interior.js,niswonger-interior.js,simcenter-interior.js,birck-interior.js,alt-dorms-north-kit.js}`
- `packages/saltline/src/campus/hotspots/{nelson.js,pfendler.js,smith.js,whistler.js,bittinger.js,folk-field.js,lib/alt-fields-corec-sports.js,ross-ade.js,airport-aircraft.js,airport-field.js,airport-terminal.js}`
- `tools/cpu-check.mjs`
- Hold/rebase `T-0007` (`vex = 2.0`) until Ojas's remaining Lilly and Niswonger/H6 re-bakes land on `dev`.
- KTX2 stays opt-in for now; no Blender anywhere.

## Next P0 Refill Backlog (Queue When Claimable Drops Below ~15)
1. **Online lobby drawer ping/reachability, Quick Play, room creation & invite links (`V-NET-001, V-NET-002, V-NET-004, V-NET-005, V-EXP-003`, `P0`, `M`)**: `packages/saltline/src/net/lobby.js`, `packages/server/src/rooms.ts`.
2. **Non-reserved campus stand-in signage & plaque pass (`V-EXP-018, V-DONE-001`, `P0`, `M`)**: `hovde-interior`, `arms-statue`, `mackey.js`, etc. (plus `dsai-seal.jpg` once Ojas's `DECISIONS.md` reservation lifts).
3. **Combat kill credit/assists, elimination causes, respawn protection, hit markers, dynamic crosshair & key rebinding (`V-GAME-023..041`, `P0`, split into `S`/`M`)**.
4. **Single-player `sim-worker` wiring (`?legacySp=1` fallback, `V-GAME-001, V-MODE-011`)** once `T-0008` & `T-0010` merge.
5. **Ordinary-building deterministic Room-Kit layout generator (`V-INT-002, V-INT-005, V-INT-006`)** once `T-0015` merges.
