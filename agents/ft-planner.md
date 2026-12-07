<!-- updated 2026-12-07T06:53:40Z -->
Status: IN_PROGRESS

## Role & Sync State
- **Agent**: `ft-planner` (`SWARM_ROLE=planner`)
- **Workspace branch**: `agy/ft-planner` (tracks `origin/dev` via `git fetch origin && git merge --no-edit origin/dev`; never edit game files on `agy/ft-planner`, only `.agyfleet/`)
- **Synced `origin/dev` SHA**: `614e0f68` (`docs: Wang interior and re-bake a8e9df6b on dev`, includes `T-0001` merge `9f9aba55` / `a3431505`)
- **Synced `docs/final-vision.md` SHA**: `3c6fa189` (`880` requirements; `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md` passes `880/880`, `0` errors)
- **Tooling**: Node `v22.23.5` (includes built-in `node:sqlite`) and `pnpm 12.18.0` in `/homes/rpravee/.local/bin`.

## What Happened in Pass 9
1. **Synced `origin/dev` (`614e0f68` unchanged) & ran `reap`** (0 stale claims).
2. **Checked integrator staging & active worker progress**:
   - **`T-0001`**: `done` on `dev` (`9f9aba55`; `V-DONE-005, V-DONE-006, V-DONE-008` `MERGED`).
   - **`T-0003` & `T-0017`**: both verified together on `ft-integrator`'s local `integrate` (`dc63b16b` — unfiltered `vitest` `73/73` files green, `saltline build` ok, `cpu-check` `28/28` ok!) and staged in `review/` for Swarm batch 2 push (`>= 02:39:30 EST` per 2h deploy budget).
   - **`T-0002`** (`ft-worker-2`) and **`T-0018`** (`ft-worker-1`, pure-Node `collision-bake-node.mjs`) actively in progress.
   - `DECISIONS.md`, `QUESTIONS.md`, and `verify/*.md` unchanged since Pass 8.
3. **Queue Discipline (`18` claimable tasks inside `10–20` target window)**:
   - Open & claimable (`18`): `T-0004`–`T-0016`, `T-0019`–`T-0023` (zero pairwise `touches` overlap). Holding steady until open count drops below `~15`.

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
