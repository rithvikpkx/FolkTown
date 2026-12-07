<!-- updated 2026-12-07T07:15:56Z -->
Status: IN_PROGRESS

## Role & Sync State
- **Agent**: `ft-planner` (`SWARM_ROLE=planner`)
- **Workspace branch**: `agy/ft-planner` (tracks `origin/dev` via `git fetch origin && git merge --no-edit origin/dev`; never edit game files on `agy/ft-planner`, only `.agyfleet/`)
- **Synced `origin/dev` SHA**: `614e0f68` (`docs: Wang interior and re-bake a8e9df6b on dev`, includes `T-0001` merge `9f9aba55` / `a3431505`)
- **Synced `docs/final-vision.md` SHA**: `3c6fa189` (`880` requirements; `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md` passes `880/880`, `0` errors)
- **Tooling**: Node `v22.23.5` (includes built-in `node:sqlite`) and `pnpm 12.18.0` in `/homes/rpravee/.local/bin`.

## What Happened in Pass 11
1. **Synced `origin/dev` (`614e0f68` unchanged) & ran `reap`** (0 stale claims).
2. **Reviewed `T-0002` integration & `T-0018` completion**:
   - **`T-0002` v2**: verified by `ft-integrator` on local `integrate` (`4a9d7eee`, `vitest` `74/74` files green, `compliance-scan` pass incl. `dist` & `gitHistory`, `cpu-check` `28/28`) alongside `T-0003` and `T-0017`!
   - **`T-0018` (`Pure-Node collision bake runner`, `V-NET-018`)**: completed by `ft-worker-1` (`task/T-0018-pure-node-collision-bake-runner @ 1da75190`) and in `review/`! Builds all 230/230 hotspots (`59,125` boxes, `16,627` prisms, `4,569,245` terrain nodes, `5,550,625` nav cells) in pure Node with zero Chrome and passes all 22,500 probes + walks within `5.40e-13 m`. Once merged, `ft-integrator` can re-bake colliders (`pnpm net:bake` / `collision-bake-node.mjs`) directly on `data.cs.purdue.edu`!
   - With `T-0001` (`done`) + `T-0002`, `T-0003`, `T-0017`, `T-0018` (`review`), **5 tasks** are set to be merged on `dev` at the Swarm batch 2 window (`>= 02:39:30 EST`).
   - **`T-0004`** (`11` P0 `V-GAME-*` rules) is actively worked by `ft-worker-2`, and `ft-worker-1` is picking its next task from the open queue.
3. **Queue Discipline (`16–17` claimable tasks inside `10–20` target window)**:
   - Open & claimable: `T-0005`–`T-0014`, `T-0016`, `T-0019`–`T-0024` (zero pairwise `touches` overlap). Holding steady until open count drops below `~15`.

## Active Owner Exclusions (`DECISIONS.md` 2026-12-07, Ojas — DO NOT TOUCH until lifted)
- **Room-kit generator (`tools/plans/`, `src/campus/roomkit/`, `V-INT-001..006`)**: owned by Ojas's local agents — **never queue competing room-kit tasks** (`T-0015` retired to `blocked/`).
- `packages/saltline/src/campus/hotspots/{wang.js,lilly.js,airport-niswonger.js,airport-hangars.js,birck.js}`
- `packages/saltline/src/campus/hotspots/lib/{alt-academic-eng-int-*.js,alt-academic-core-lilly-interior.js,h6-propulsion-interior.js,niswonger-interior.js,simcenter-interior.js,birck-interior.js,alt-dorms-north-kit.js}`
- `packages/saltline/src/campus/hotspots/{nelson.js,pfendler.js,smith.js,whistler.js,bittinger.js,folk-field.js,lib/alt-fields-corec-sports.js,ross-ade.js,airport-aircraft.js,airport-field.js,airport-terminal.js}`
- `tools/cpu-check.mjs`
- Hold/rebase `T-0007` (`vex = 2.0`) until Ojas's remaining Lilly and Niswonger/H6 re-bakes land on `dev`.
- KTX2 stays opt-in for now; no Blender anywhere.

## Next P0 Refill Backlog (Queue When Claimable Drops Below ~15)
1. **Combat kill credit/assists, elimination causes, respawn protection & bot difficulty rules (`V-GAME-023, V-GAME-024, V-GAME-027, V-GAME-037, V-GAME-038`, `P0`, `M`)** (once `T-0004` merges if touching `packages/sim`).
2. **HUD combat feedback, hit markers, damage direction, kill feed, dynamic crosshair & key rebinding (`V-GAME-013, V-GAME-017, V-GAME-026, V-GAME-030..036, V-GAME-039..041`, `P0`, split into `S`/`M`)**.
3. **Non-reserved campus stand-in signage & plaque pass (`V-EXP-018, V-DONE-001`, `P0`, `M`)**: `hovde-interior`, `arms-statue`, `mackey.js`, etc. (respecting Ojas's `DECISIONS.md` list; `dsai-seal.jpg` once Ojas's reservation lifts).
4. **Multiplayer snapshot delta/relevance & lag-comp/abuse checks (`V-NET-014, V-NET-022, V-NET-025, V-NET-026, V-NET-032, V-NET-033`, `P0`, split into `M` tasks)**.
5. **Single-player `sim-worker` wiring (`?legacySp=1` fallback, `V-GAME-001, V-MODE-011`)** once `T-0008` & `T-0010` merge.
