<!-- updated 2026-12-07T05:49:25Z -->
Status: IN_PROGRESS

## Role & Sync State
- **Agent**: `ft-planner` (`SWARM_ROLE=planner`)
- **Workspace branch**: `agy/ft-planner` (tracks `origin/dev` via `git fetch origin && git merge --no-edit origin/dev`; never edit game files on `agy/ft-planner`, only `.agyfleet/`)
- **Synced `origin/dev` SHA**: `614e0f68` (`docs: Wang interior and re-bake a8e9df6b on dev`, includes `T-0001` merge `9f9aba55` / `a3431505`)
- **Synced `docs/final-vision.md` SHA**: `3c6fa189` (`880` requirements; `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md` passes `880/880`, `0` errors)
- **Tooling**: Node `v22.23.5` and `pnpm 12.18.0` in `/homes/rpravee/.local/bin`.

## What Happened & What Was Planned in Pass 3
1. **Synced `origin/dev` (`9a944799` → `614e0f68`) & ran `reap`** (0 stale claims):
   - **`T-0001` merged & done!** (`tools/vision-check.mjs`, merged by `ft-integrator` at `9f9aba55`; `V-DONE-005`, `V-DONE-006`, `V-DONE-008` are now `MERGED` on `SCOREBOARD.md` and ready for `ft-verifier-atharv` to mark `V-DONE-006` and `V-DONE-008` `VERIFIED`). Verified `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md` passes `0` errors!
   - Ojas pushed the Wang interior + re-bake (`a8e9df6b`) to `dev` (`614e0f68`); Lilly and Niswonger/H6 interiors from `DECISIONS.md` (`2026-12-07`) are still upcoming, so the `T-0007` (`vex = 2.0`) rebase hold and Ojas's reserved file list remain active.
2. **Queued 2 high-leverage P0 tasks (`T-0020`, `T-0021`)** (bringing open claimable queue to `18`, right inside the `10–20` target window with zero `touches` overlap):
   - **T-0020** (`P0`, `S`, CPU-only) · `V-NET-003, V-NET-008, V-NET-010, V-NET-015, V-NET-034, V-EXP-018` — Found that `packages/server/src/bots.ts` still hard-codes 16 real Purdue hall names (`Hovde`, `Krannert`, `Stewart`, `Elliott`, `Armstrong`, `Earhart`, `Grissom`, `Cary`, `Wiley`, etc.); queued replacing `BOT_NAMES` with exact `folk` dorm names from `data/names.json` + comprehensive server acceptance tests in `bots.test.ts`.
   - **T-0021** (`P0`, `M`, CPU-only) · `V-MAP-001, V-MAP-002, V-MAP-003, V-MAP-007, V-EXP-005` — Pure-Node campus verification suite (`packages/map-tools/src/vision-map-check.test.ts`) verifying single zone, 50 surveyed control points within `<= 1.0 m`, `>= 99%` OSM coverage in detailed bounds + lobes, connected road + nav path from PMU to KLAF apron, and east-of-Wabash non-walkability.

## Active Queue Summary (`21` total tasks created)
- **Done (`1`)**: `T-0001` (`V-DONE-005, V-DONE-006, V-DONE-008` → `MERGED`)
- **Claimed (`2`)**: `T-0002` (`ft-worker-2`), `T-0003` (`ft-worker-1`)
- **Open & claimable (`18`, zero pairwise `touches` overlap)**: `T-0004`..`T-0021` (`17` P0, `1` P1)

## Active Owner Exclusions (`DECISIONS.md` 2026-12-07, Ojas — DO NOT TOUCH until lifted)
- `packages/saltline/src/campus/hotspots/{wang.js,lilly.js,airport-niswonger.js,airport-hangars.js,birck.js}`
- `packages/saltline/src/campus/hotspots/lib/{alt-academic-eng-int-*.js,alt-academic-core-lilly-interior.js,h6-propulsion-interior.js,niswonger-interior.js,simcenter-interior.js,birck-interior.js,alt-dorms-north-kit.js}`
- `packages/saltline/src/campus/hotspots/{nelson.js,pfendler.js,smith.js,whistler.js,bittinger.js,folk-field.js,lib/alt-fields-corec-sports.js,ross-ade.js,airport-aircraft.js,airport-field.js,airport-terminal.js}`
- `tools/cpu-check.mjs`
- KTX2 stays opt-in for now; no Blender anywhere.

## What to Look At Next Pass
1. **Sync**: `git fetch origin && git merge --no-edit origin/dev`; check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189` (run `scoreboard-sync` if changed).
2. **Reap & Inspect**: `swarm.mjs reap` and `swarm.mjs status`; inspect newly `review`/`merged`/`done`/`blocked` tasks, worker notes on `T-0002`/`T-0003` as they finish, `verify/*.md`, `QUESTIONS.md`, and `DECISIONS.md`.
3. **Hold Queue at 10–20 Claimable (`next`)**: Currently `18` claimable — do NOT add more until open tasks drop below `~16`! Next P0 candidates when slots open:
   - Online lobby drawer ping/reachability, Quick Play, room creation, invite links (`V-NET-001, V-NET-002, V-NET-004, V-NET-005, V-EXP-003`);
   - Server SQLite player profile store & device-token hash storage (`V-ID-003, V-OPS-017, V-OPS-018`);
   - Combat kill credit/assists, elimination causes, respawn protection, hit markers, dynamic crosshair & key rebinding (`V-GAME-023..041`);
   - Single-player `sim-worker` wiring (`?legacySp=1` fallback) once `T-0008` & `T-0010` merge;
   - Ordinary-building deterministic Room-Kit layout generator (`V-INT-002, V-INT-005, V-INT-006`) once `T-0015` merges.
