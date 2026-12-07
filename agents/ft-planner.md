<!-- updated 2026-12-07T07:04:36Z -->
Status: IN_PROGRESS

## Role & Sync State
- **Agent**: `ft-planner` (`SWARM_ROLE=planner`)
- **Workspace branch**: `agy/ft-planner` (tracks `origin/dev` via `git fetch origin && git merge --no-edit origin/dev`; never edit game files on `agy/ft-planner`, only `.agyfleet/`)
- **Synced `origin/dev` SHA**: `614e0f68` (`docs: Wang interior and re-bake a8e9df6b on dev`, includes `T-0001` merge `9f9aba55` / `a3431505`)
- **Synced `docs/final-vision.md` SHA**: `3c6fa189` (`880` requirements; `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md` passes `880/880`, `0` errors)
- **Tooling**: Node `v22.23.5` (includes built-in `node:sqlite`) and `pnpm 12.18.0` in `/homes/rpravee/.local/bin`.

## What Happened & What Was Planned in Pass 10
1. **Synced `origin/dev` (`614e0f68` unchanged) & ran `reap`** (0 stale claims).
2. **Applied new owner decision (`DECISIONS.md` `a549751b`, Ojas, 2026-12-07)**:
   - Ojas added: *"Ojas's local agents are building the plan-driven room-kit generator for ordinary-building interiors (`tools/plans/`, `src/campus/roomkit/`); the planner should not queue a competing room-kit implementation."*
   - Immediately retired unclaimed **`T-0015`** (`room-kit.js`) to `tasks/blocked/` with an explicit note (`do not claim or reopen`), and removed room-kit generation from the planner's refill backlog.
3. **Reviewed completed / active worker progress**:
   - **`T-0002` v2 (`task/T-0002-compliance-scanners-v2`)**: cleanly resubmitted by `ft-worker-2` touching ONLY the 4 files in `touches` (leaving Ojas's `dsai` files untouched and quarantining `dsai-seal.jpg` in `PENDING_CLEARANCE_MARK_PATHS`, 11/11 tests pass) — now in `review/` alongside `T-0003` and `T-0017`!
   - **`T-0004`** (`P0 movement, rescue, hit-volume and tuning rules in packages/sim`, 11 P0 V-IDs): claimed by `ft-worker-2`.
   - **`T-0018`** (`Pure-Node collision bake runner`, `V-NET-018`): actively worked by `ft-worker-1`.
4. **Queued `T-0024` (`P0`, `M`, `--gpu`)**:
   - **`T-0024`** · `Online lobby ping, Quick Play, Create Room and invite-link checks` (`V-NET-001, V-NET-002, V-NET-004, V-NET-005, V-EXP-003`) — `touches`: `packages/saltline/src/net/lobby.js,packages/saltline/src/net/lobby.test.ts,packages/server/src/rooms.ts,packages/server/test/rooms.test.ts` (zero overlap with all other tasks).

## Active Queue Summary (`24` total tasks created)
- **Done (`1`)**: `T-0001` (`V-DONE-005, V-DONE-006, V-DONE-008` → `MERGED`)
- **In Review (`3`)**: `T-0002` (`V-DONE-001..002, V-OPS-012, V-EXP-016`), `T-0003` (`V-PERF-005..007`), `T-0017` (`V-DONE-007, V-NET-017`)
- **Claimed (`2`)**: `T-0004` (`ft-worker-2`), `T-0018` (`ft-worker-1`)
- **Retired in Blocked (`1`)**: `T-0015` (superseded by Ojas's `DECISIONS.md` room-kit assignment — **never reopen**)
- **Open & claimable (`17`, zero pairwise `touches` overlap)**: `T-0005`–`T-0014`, `T-0016`, `T-0019`–`T-0024` (`16` P0, `1` P1)

## Active Owner Exclusions (`DECISIONS.md` 2026-12-07, Ojas — DO NOT TOUCH until lifted)
- **Room-kit generator (`tools/plans/`, `src/campus/roomkit/`, `V-INT-001..006`)**: owned by Ojas's local agents — **never queue competing room-kit tasks**.
- `packages/saltline/src/campus/hotspots/{wang.js,lilly.js,airport-niswonger.js,airport-hangars.js,birck.js}`
- `packages/saltline/src/campus/hotspots/lib/{alt-academic-eng-int-*.js,alt-academic-core-lilly-interior.js,h6-propulsion-interior.js,niswonger-interior.js,simcenter-interior.js,birck-interior.js,alt-dorms-north-kit.js}`
- `packages/saltline/src/campus/hotspots/{nelson.js,pfendler.js,smith.js,whistler.js,bittinger.js,folk-field.js,lib/alt-fields-corec-sports.js,ross-ade.js,airport-aircraft.js,airport-field.js,airport-terminal.js}`
- `tools/cpu-check.mjs`
- Hold/rebase `T-0007` (`vex = 2.0`) until Ojas's remaining Lilly and Niswonger/H6 re-bakes land on `dev`.
- KTX2 stays opt-in for now; no Blender anywhere.

## Next P0 Refill Backlog (Queue When Claimable Drops Below ~15)
1. **Combat kill credit/assists, elimination causes, respawn protection & bot difficulty rules (`V-GAME-023, V-GAME-024, V-GAME-027, V-GAME-037, V-GAME-038`, `P0`, `M`)** (once `T-0004` merges if touching `packages/sim`, or in `match.ts`/`bots.ts`).
2. **HUD combat feedback, hit markers, damage direction, kill feed, dynamic crosshair & key rebinding (`V-GAME-013, V-GAME-017, V-GAME-026, V-GAME-030..036, V-GAME-039..041`, `P0`, split into `S`/`M`)**.
3. **Non-reserved campus stand-in signage & plaque pass (`V-EXP-018, V-DONE-001`, `P0`, `M`)**: `hovde-interior`, `arms-statue`, `mackey.js`, etc. (respecting Ojas's `DECISIONS.md` list; `dsai-seal.jpg` once Ojas's reservation lifts).
4. **Multiplayer snapshot delta/relevance & lag-comp/abuse checks (`V-NET-014, V-NET-022, V-NET-025, V-NET-026, V-NET-032, V-NET-033`, `P0`, split into `M` tasks)**.
5. **Single-player `sim-worker` wiring (`?legacySp=1` fallback, `V-GAME-001, V-MODE-011`)** once `T-0008` & `T-0010` merge.
