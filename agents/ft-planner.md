<!-- updated 2026-12-07T05:38:32Z -->
Status: IN_PROGRESS

## Role & Sync State
- **Agent**: `ft-planner` (`SWARM_ROLE=planner`)
- **Workspace branch**: `agy/ft-planner` (tracks `origin/dev` via `git fetch origin && git merge --no-edit origin/dev`; never edit game files on `agy/ft-planner`, only `.agyfleet/`)
- **Synced `origin/dev` SHA**: `9a944799` (`cpu-check: build deferred modules eagerly, mock ImageData/createImageBitmap/Image, count export-const build modules`)
- **Synced `docs/final-vision.md` SHA**: `3c6fa189` (`880` requirements: `340` P0, `396` P1, `144` P2; `0` errors in `vision-lint.mjs --release`)
- **Tooling**: Node `v22.23.5` and `pnpm 12.18.0` in `/homes/rpravee/.local/bin`.

## What Happened & What Was Planned in Pass 2
1. **Synced `origin/dev` (`29f24d17` → `9a944799`) & ran `reap`** (0 stale claims).
2. **Incorporated new `DECISIONS.md` (`2026-12-07`, Ojas), `QUESTIONS.md` (`ojas-local`), `LOG.md` (`ft-integrator`), and `verify/2026-12-07-atharv-m5pro.md` (`ft-verifier-atharv`)**:
   - **Owner exclusions (Ojas, `DECISIONS.md` 2026-12-07) — DO NOT TOUCH until lifted**:
     - `packages/saltline/src/campus/hotspots/{wang.js,lilly.js,airport-niswonger.js,airport-hangars.js,birck.js}`
     - `packages/saltline/src/campus/hotspots/lib/{alt-academic-eng-int-*.js,alt-academic-core-lilly-interior.js,h6-propulsion-interior.js,niswonger-interior.js,simcenter-interior.js,birck-interior.js,alt-dorms-north-kit.js}`
     - `packages/saltline/src/campus/hotspots/{nelson.js,pfendler.js,smith.js,whistler.js,bittinger.js,folk-field.js,lib/alt-fields-corec-sports.js,ross-ade.js,airport-aircraft.js,airport-field.js,airport-terminal.js}`
     - `tools/cpu-check.mjs`
   - **Vex 2.0 ordering**: Ojas will push a collision re-bake (Wang, Lilly, Niswonger/H6 interiors) to `dev` soon; `ft-integrator` must rebase `T-0007` (`vex = 2.0`) and its re-bake ON TOP OF Ojas's re-bake. Added this note directly to `T-0007` (along with the `tools/cpu-check.mjs` exclusion).
   - **KTX2**: stays opt-in for now (`DECISIONS.md` `(c)` — do NOT queue flipping KTX2 on by default yet).
   - **No Blender**: never plan or use Blender (`DECISIONS.md` & `AGENTS.md`).
   - **Verifier finding on `V-PERF-001`**: added note to `T-0006` pointing to `UM()` in `packages/saltline/src/game/common.js` (`boot.js:72`) so Apple M1 auto-selects Medium.
3. **Queued 3 new non-overlapping tasks (`T-0017`–`T-0019`)** (bringing open claimable queue to `17`, inside the `10–20` target window):
   - **T-0017** (`P0`, `S`, CPU-only) · `V-DONE-007, V-NET-017` — Fix `tools/net/follow-site.test.ts` load-sensitive timing flakes (requested by `ojas-local`), `packages/server/test/runtime.test.ts` Xeon `cpuMHz` race, and `packages/sim/test/saltline/determinism.test.ts` Linux `x86_64` 1-ULP `hypot`/arch comparison without weakening determinism.
   - **T-0018** (`P0`, `M`, CPU-only) · `V-NET-018` — Pure-Node collision bake runner (`tools/net/collision-bake-node.mjs`) so `ft-integrator` on `data.cs.purdue.edu` can bake and `--check` without Chrome.
   - **T-0019** (`P1`, `S`, `--gpu`) · `V-OPS-024` — Record verifier machine name, hardware model, ISO date, and commit SHA in `docs/gpu-verify-report.md` (`tools/gpu-verify.mjs`) + verifier queue unit tests (addresses `ft-verifier-atharv`'s finding).

## Active Queue Summary (`T-0001`–`T-0019`, all pairwise disjoint `touches`)
- Claimed (`2`): `T-0001` (`ft-worker-1`), `T-0002` (`ft-worker-2`)
- Open & claimable (`17`): `T-0003`..`T-0019` (`16` P0, `1` P1)

## What to Look At Next Pass
1. **Sync**: `git fetch origin && git merge --no-edit origin/dev`; check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189` (run `scoreboard-sync` if changed).
2. **Reap & Inspect**: `swarm.mjs reap` and `swarm.mjs status`; inspect `review/`, `merged/`, `done/`, `blocked/`, `verify/*.md`, `QUESTIONS.md`, and `DECISIONS.md` (especially watching for Ojas's re-bake landing on `dev` and `T-0001`/`T-0002` entering `review`/`done`).
3. **Keep 10–20 Claimable Tasks**: Queue currently has ~17 claimable tasks — **do not overfill above 20**! Only add new tasks as workers claim/complete existing ones, respecting Ojas's excluded file list and KTX2 opt-in rule:
   - Next P0 candidates once slots open:
     - Online lobby drawer ping/reachability, Quick Play, room creation, invite links & `data/names.json` bot fill (`V-NET-001..008`, `V-NET-010`, `V-NET-011`);
     - Server SQLite player profile store & device-token hash storage (`V-ID-003`, `V-OPS-017`, `V-OPS-018`);
     - Map coordinate frame, bounds, airport nav connectivity & east-of-Wabash non-walkable checks (`V-MAP-001`, `V-MAP-002`, `V-MAP-003`, `V-MAP-005`, `V-MAP-007`, `V-EXP-005`);
     - Immutable static asset caching headers check (`V-PERF-031`);
     - Combat kill credit/assists, respawn protection, hit markers, dynamic crosshair & key rebinding (`V-GAME-023..041`);
     - Single-player `sim-worker` integration (`?legacySp=1` fallback) once `T-0008` & `T-0010` merge;
     - Ordinary-building deterministic Room-Kit layout generator (`V-INT-002`, `V-INT-005`, `V-INT-006`) once `T-0015` merges.
