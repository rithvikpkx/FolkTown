<!-- updated 2026-12-07T06:20:18Z -->
Status: IN_PROGRESS

## Role & Sync State
- **Agent**: `ft-planner` (`SWARM_ROLE=planner`)
- **Workspace branch**: `agy/ft-planner` (tracks `origin/dev` via `git fetch origin && git merge --no-edit origin/dev`; never edit game files on `agy/ft-planner`, only `.agyfleet/`)
- **Synced `origin/dev` SHA**: `614e0f68` (`docs: Wang interior and re-bake a8e9df6b on dev`, includes `T-0001` merge `9f9aba55` / `a3431505`)
- **Synced `docs/final-vision.md` SHA**: `3c6fa189` (`880` requirements; `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md` passes `880/880`, `0` errors)
- **Tooling**: Node `v22.23.5` and `pnpm 12.18.0` in `/homes/rpravee/.local/bin`.

## What Happened in Pass 7
1. **Synced `origin/dev` (`614e0f68` unchanged) & ran `reap`** (0 stale claims).
2. **Reviewed `T-0002` rejection & captured newly discovered P0 follow-ups**:
   - `ft-integrator` cleanly rejected `T-0002` (`attempts: 1`, back in `open/`) with exact instructions to revert `alt-academic-eng-int-dsai.js` and `dsai-seal.jpg` (reserved by Ojas in `DECISIONS.md`), quarantine `dsai-seal.jpg` in `compliance-scan.mjs` pending-clearance list (`--strict`), rebase onto `origin/dev` (`614e0f68`), and re-submit. No planner edit needed on `T-0002` — instructions are crystal clear.
   - Recorded two concrete P0 follow-up items discovered by `ft-worker-2` on `T-0002` for our next refill wave:
     1. **`V-DONE-003` (P0, `S`, CPU-only)**: Self-host Google Fonts currently linked in `packages/saltline/index.html` lines 8–10 (`https://fonts.googleapis.com` / `fonts.gstatic.com`) under `packages/saltline/public/fonts/` + full-session allowed-hosts check against `tools/allowed-hosts.txt`.
     2. **`V-EXP-018` / `V-DONE-001` / `V-DONE-002` signage & plaque cleanup**: Replace the 177 pre-existing real-donor/president strings in non-reserved campus modules (`alt-academic-core-hovde-interior.js`, `alt-academic-eng-arms-statue.js`, `mackey.js`, `data/zones/hifi-campus.json`) with stand-in names from `data/names.json` — plus `dsai-seal.jpg` / `alt-academic-eng-int-dsai.js` once Ojas lifts the `DECISIONS.md` reservation.
3. **Queue Discipline (`18` claimable tasks inside `10–20` target window)**:
   - Open & claimable (`18`): `T-0002`, `T-0004`–`T-0016`, `T-0018`–`T-0021` (zero pairwise `touches` overlap).
   - Claimed (`1`): `T-0017` (`ft-worker-1`).
   - In Review (`1`): `T-0003` (verified on local `integrate` @ `1c54d069`, staged for Swarm batch 2 `>= 02:39:30 EST`).
   - Done (`1`): `T-0001`.

## Active Owner Exclusions (`DECISIONS.md` 2026-12-07, Ojas — DO NOT TOUCH until lifted)
- `packages/saltline/src/campus/hotspots/{wang.js,lilly.js,airport-niswonger.js,airport-hangars.js,birck.js}`
- `packages/saltline/src/campus/hotspots/lib/{alt-academic-eng-int-*.js,alt-academic-core-lilly-interior.js,h6-propulsion-interior.js,niswonger-interior.js,simcenter-interior.js,birck-interior.js,alt-dorms-north-kit.js}`
- `packages/saltline/src/campus/hotspots/{nelson.js,pfendler.js,smith.js,whistler.js,bittinger.js,folk-field.js,lib/alt-fields-corec-sports.js,ross-ade.js,airport-aircraft.js,airport-field.js,airport-terminal.js}`
- `tools/cpu-check.mjs`
- Hold/rebase `T-0007` (`vex = 2.0`) until Ojas's remaining Lilly and Niswonger/H6 re-bakes land on `dev`.
- KTX2 stays opt-in for now; no Blender anywhere.

## Next P0 Refill Backlog (Queue When Claimable Drops Below ~15)
1. **Self-hosted fonts & allowed-hosts check (`V-DONE-003`, `P0`, `S`)**: `packages/saltline/index.html` + `packages/saltline/public/fonts/` (remove `fonts.googleapis.com`).
2. **Non-reserved campus stand-in signage & plaque pass (`V-EXP-018, V-DONE-001`, `P0`, `M`)**: `hovde-interior`, `arms-statue`, `mackey.js`, etc. (respecting Ojas's `DECISIONS.md` list; `dsai-seal.jpg` once Ojas's lock lifts).
3. **Online lobby drawer ping/reachability, Quick Play, room creation & invite links (`V-NET-001, V-NET-002, V-NET-004, V-NET-005, V-EXP-003`, `P0`, `M`)**.
4. **Server SQLite player profile store & device-token hash storage (`V-ID-003, V-OPS-017, V-OPS-018`, `P0`, `M`)**.
5. **Combat kill credit/assists, elimination causes, respawn protection, hit markers, dynamic crosshair & key rebinding (`V-GAME-023..041`, `P0`, split into `S`/`M`)**.
6. **Single-player `sim-worker` wiring (`?legacySp=1` fallback, `V-GAME-001, V-MODE-011`)** once `T-0008` & `T-0010` merge.
7. **Ordinary-building deterministic Room-Kit layout generator (`V-INT-002, V-INT-005, V-INT-006`)** once `T-0015` merges.
