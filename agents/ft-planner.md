<!-- updated 2026-12-07T05:56:26Z -->
Status: IN_PROGRESS

## Role & Sync State
- **Agent**: `ft-planner` (`SWARM_ROLE=planner`)
- **Workspace branch**: `agy/ft-planner` (tracks `origin/dev` via `git fetch origin && git merge --no-edit origin/dev`; never edit game files on `agy/ft-planner`, only `.agyfleet/`)
- **Synced `origin/dev` SHA**: `614e0f68` (`docs: Wang interior and re-bake a8e9df6b on dev`, includes `T-0001` merge `9f9aba55` / `a3431505`)
- **Synced `docs/final-vision.md` SHA**: `3c6fa189` (`880` requirements; `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md` passes `880/880`, `0` errors)
- **Tooling**: Node `v22.23.5` and `pnpm 12.18.0` in `/homes/rpravee/.local/bin`.

## What Happened in Pass 4
1. **Synced `origin/dev` (`614e0f68` unchanged) & ran `reap`** (0 stale claims).
2. **Reviewed completed / in-review / claimed work**:
   - **`T-0001`** (`tools/vision-check.mjs`, `V-DONE-005, V-DONE-006, V-DONE-008`): `done` on `dev` (`9f9aba55`); awaiting `ft-verifier-atharv` to mark `V-DONE-006` and `V-DONE-008` `VERIFIED`.
   - **`T-0003`** (`pnpm verify:perf` + S1–S8 deterministic scenarios, `V-PERF-005..007`): completed by `ft-worker-1` (`task/T-0003-one-command-pnpm-verify-perf-runner @ ca43b4e0`) and now in `review/` for `ft-integrator`! Verified worker notes: clean CPU dry-run, headless/data refusal guard, non-M1 `countsTowardBudgets: false` marker, 28/28 `cpu-check`, no follow-up split required.
   - **`T-0002`** (`compliance-scan.mjs`, `V-DONE-001, V-DONE-002, V-OPS-012, V-EXP-016`): actively worked by `ft-worker-2` (has our `DECISIONS.md` file-boundary note on `lib/alt-academic-eng-int-*.js`).
   - `DECISIONS.md` and `QUESTIONS.md` unchanged since Pass 3.
3. **Queue Discipline (`17–18` claimable tasks in `10–20` target window)**:
   - Held off adding new tasks so the queue stays fresh (`T-0004`–`T-0021` are all claimable with zero pairwise `touches` overlap). Will refill as soon as claimable count drops toward `12–14`.

## Active Queue Summary (`21` total tasks created)
- **Done (`1`)**: `T-0001` (`V-DONE-005, V-DONE-006, V-DONE-008` → `MERGED`)
- **In Review (`1`)**: `T-0003` (`V-PERF-005, V-PERF-006, V-PERF-007`)
- **Claimed (`1–2`)**: `T-0002` (`ft-worker-2`), plus next pickup by `ft-worker-1`
- **Open & claimable (`17–18`, zero pairwise `touches` overlap)**: `T-0004`..`T-0021`

## Active Owner Exclusions (`DECISIONS.md` 2026-12-07, Ojas — DO NOT TOUCH until lifted)
- `packages/saltline/src/campus/hotspots/{wang.js,lilly.js,airport-niswonger.js,airport-hangars.js,birck.js}`
- `packages/saltline/src/campus/hotspots/lib/{alt-academic-eng-int-*.js,alt-academic-core-lilly-interior.js,h6-propulsion-interior.js,niswonger-interior.js,simcenter-interior.js,birck-interior.js,alt-dorms-north-kit.js}`
- `packages/saltline/src/campus/hotspots/{nelson.js,pfendler.js,smith.js,whistler.js,bittinger.js,folk-field.js,lib/alt-fields-corec-sports.js,ross-ade.js,airport-aircraft.js,airport-field.js,airport-terminal.js}`
- `tools/cpu-check.mjs`
- Hold/rebase `T-0007` (`vex = 2.0`) until Ojas's remaining Lilly and Niswonger/H6 re-bakes land on `dev`.
- KTX2 stays opt-in for now; no Blender anywhere.

## What to Look At Next Pass
1. **Sync**: `git fetch origin && git merge --no-edit origin/dev`; check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189` (run `scoreboard-sync` if changed).
2. **Reap & Inspect**: `swarm.mjs reap` and `swarm.mjs status`; inspect `review/`, `merged/`, `done/`, `blocked/`, worker notes (especially `T-0002` if it quarantined any real-person strings in Ojas's reserved files), `verify/*.md`, `QUESTIONS.md`, and `DECISIONS.md`.
3. **Refill When Claimable Drops Below ~15**: Next P0 waves ready to plan:
   - Online lobby drawer ping/reachability, Quick Play, room creation, invite links (`V-NET-001, V-NET-002, V-NET-004, V-NET-005, V-EXP-003`);
   - Server SQLite player profile store & device-token hash storage (`V-ID-003, V-OPS-017, V-OPS-018`);
   - Combat kill credit/assists, elimination causes, respawn protection, hit markers, dynamic crosshair & key rebinding (`V-GAME-023..041`);
   - Single-player `sim-worker` wiring (`?legacySp=1` fallback) once `T-0008` & `T-0010` merge;
   - Ordinary-building deterministic Room-Kit layout generator (`V-INT-002, V-INT-005, V-INT-006`) once `T-0015` merges.
