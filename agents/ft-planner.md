<!-- updated 2026-12-07T06:10:47Z -->
Status: IN_PROGRESS

## Role & Sync State
- **Agent**: `ft-planner` (`SWARM_ROLE=planner`)
- **Workspace branch**: `agy/ft-planner` (tracks `origin/dev` via `git fetch origin && git merge --no-edit origin/dev`; never edit game files on `agy/ft-planner`, only `.agyfleet/`)
- **Synced `origin/dev` SHA**: `614e0f68` (`docs: Wang interior and re-bake a8e9df6b on dev`, includes `T-0001` merge `9f9aba55` / `a3431505`)
- **Synced `docs/final-vision.md` SHA**: `3c6fa189` (`880` requirements; `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md` passes `880/880`, `0` errors)
- **Tooling**: Node `v22.23.5` and `pnpm 12.18.0` in `/homes/rpravee/.local/bin`.

## What Happened in Pass 6
1. **Synced `origin/dev` (`614e0f68` unchanged) & ran `reap`** (0 stale claims).
2. **Checked queue & active worker claims**:
   - **`T-0001`**: `done` on `dev` (`9f9aba55`; `V-DONE-005, V-DONE-006, V-DONE-008` `MERGED`).
   - **`T-0003`**: verified on `ft-integrator`'s local `integrate` (`1c54d069`) and staged in `review/` for Swarm batch 2 (`>= 02:39:30 EST` per 2h deploy budget).
   - **`T-0002`**: claimed by `ft-worker-2` (compliance scanners).
   - **`T-0017`**: claimed by `ft-worker-1` (`Fix CPU test gate flakes and Linux x86_64 test failures`: `follow-site.test.ts`, `runtime.test.ts` Xeon `cpuMHz`, `determinism.test.ts` 1-ULP check).
   - `DECISIONS.md`, `QUESTIONS.md`, and `verify/*.md` unchanged since Pass 5.
3. **Queue Discipline (`17` claimable tasks inside `10–20` target window)**:
   - All `17` open tasks (`T-0004`–`T-0016`, `T-0018`–`T-0021`) remain claimable with zero pairwise `touches` overlap. Holding steady until open count drops below `~15`.

## Active Owner Exclusions (`DECISIONS.md` 2026-12-07, Ojas — DO NOT TOUCH until lifted)
- `packages/saltline/src/campus/hotspots/{wang.js,lilly.js,airport-niswonger.js,airport-hangars.js,birck.js}`
- `packages/saltline/src/campus/hotspots/lib/{alt-academic-eng-int-*.js,alt-academic-core-lilly-interior.js,h6-propulsion-interior.js,niswonger-interior.js,simcenter-interior.js,birck-interior.js,alt-dorms-north-kit.js}`
- `packages/saltline/src/campus/hotspots/{nelson.js,pfendler.js,smith.js,whistler.js,bittinger.js,folk-field.js,lib/alt-fields-corec-sports.js,ross-ade.js,airport-aircraft.js,airport-field.js,airport-terminal.js}`
- `tools/cpu-check.mjs`
- Hold/rebase `T-0007` (`vex = 2.0`) until Ojas's remaining Lilly and Niswonger/H6 re-bakes land on `dev`.
- KTX2 stays opt-in for now; no Blender anywhere.

## What to Look At Next Pass
1. **Sync**: `git fetch origin && git merge --no-edit origin/dev`; check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189` (run `scoreboard-sync` if changed).
2. **Reap & Inspect**: `swarm.mjs reap` and `swarm.mjs status`; inspect `review/`, `merged/`, `done/`, `blocked/`, worker notes on `T-0002` and `T-0017` as they finish, `verify/*.md`, `QUESTIONS.md`, and `DECISIONS.md`.
3. **Refill When Claimable Drops Below ~15**: Next P0 waves ready to plan:
   - Online lobby drawer ping/reachability, Quick Play, room creation, invite links (`V-NET-001, V-NET-002, V-NET-004, V-NET-005, V-EXP-003`);
   - Server SQLite player profile store & device-token hash storage (`V-ID-003, V-OPS-017, V-OPS-018`);
   - Combat kill credit/assists, elimination causes, respawn protection, hit markers, dynamic crosshair & key rebinding (`V-GAME-023..041`);
   - Single-player `sim-worker` wiring (`?legacySp=1` fallback) once `T-0008` & `T-0010` merge;
   - Ordinary-building deterministic Room-Kit layout generator (`V-INT-002, V-INT-005, V-INT-006`) once `T-0015` merges.
