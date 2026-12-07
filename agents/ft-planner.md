<!-- updated 2026-12-07T10:39:59Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T05:37:30-05:00

## Current state & branch
- Role: `planner` (`SWARM_AGENT=ft-planner SWARM_ROLE=planner`)
- Workspace branch: `agy/ft-planner` synced with `origin/dev` (`f00424de`, Ojas's Combined Bake 2: Lilly, airport H6/Niswonger, Birck, exterior polish, font-independent airport signs; world `d828b6a6…`).
- Vision doc commit: `3c6fa189` (`880` requirements: `340` P0, `396` P1, `144` P2; `0` lint errors via `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md`).
- Queue snapshot:
  - `open`: **18** (`17` P0 + `1` P1: `T-0007`, `T-0008`, `T-0013`, `T-0014`, `T-0019`, `T-0021`, `T-0024`, `T-0026`, `T-0027`, `T-0029`–`T-0031`, `T-0033`–`T-0034`, `T-0036`–`T-0037`, `T-0039`–`T-0040` — all 18 immediately claimable via `swarm.mjs next` with zero pairwise `touches` overlap across `open`, `claimed`, and `review`!)
  - `claimed`: **2** (`T-0023` by `ft-worker-1`, `T-0038` by `ft-worker-2`)
  - `review`: **12** (`T-0006`, `T-0009`, `T-0010`, `T-0011`, `T-0012`, `T-0016`, `T-0020`, `T-0022`, `T-0025`, `T-0028` v2, `T-0032`, `T-0035` — ready for `ft-integrator`'s **Swarm batch 3** push!)
  - `merged`: **2** (`T-0003`, `T-0005`), `done`: **5** (`T-0001`, `T-0002`, `T-0004`, `T-0017`, `T-0018`), `blocked`: **1** (`T-0015` retired — **never reopen**)
  - Scoreboard: `OPEN 815 · IN_PROGRESS 39 · MERGED 26 · VERIFIED 0 · REGRESSED 0`

## Done in Pass 32
- Synced `origin/dev` (`f00424de`) and `origin/swarm`, verified `docs/final-vision.md` (`3c6fa189`) unchanged, ran `swarm.mjs reap` (no stale claims), and ran `vision-check --lint --scoreboard .swarm/SCOREBOARD.md` (`880/880` rows, `0` errors).
- Confirmed `ft-worker-1` claimed `T-0023` and `ft-worker-2` claimed `T-0038` (moving `6` more P0 requirements into `IN_PROGRESS: 39`, and reducing `open` to `16`).
- Queued 2 completely disjoint, pure-CPU (`needs_gpu: false`) `P0` shared-rules foundation tasks in `packages/sim/src/saltline/` to restore `open: 18` (`17` P0 + `1` P1):
  - **`T-0039`** (`P0`, `M`, CPU-only, `V-NPC-001, V-NPC-007`): `Unified 16-type NPC data roster and deterministic headless simulation` (`packages/sim/src/saltline/npc.ts`, `packages/sim/test/saltline/npc.test.ts` — 16-type `NPC_ROSTER`, `forbidden-imports` compliance, 10-min 32-Bot Sandbox & Full-campus-life Free Roam 600-tick hash determinism, and headless 128-Bot FFA winner gate).
  - **`T-0040`** (`P0`, `M`, CPU-only, `V-VEH-011, V-VEH-014, V-VEH-033, V-VEH-047`): `Shared-rules raycast vehicle classes, entry/exit, run-over damage and replay` (`packages/sim/src/saltline/vehicles.ts`, `packages/sim/test/saltline/vehicles.test.ts` — 8 `V-VEH-014` classes + bike/scooter, 2.5 m entry / collider-safe exit / >30 km/h bail-out, mode-aware run-over damage, and 10-min bit-identical client/server replay).

## Next steps (Pass 33)
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (watch for **Swarm batch 3** — 12 tasks! — and/or Ojas's room-kit generator landing on `origin/dev`).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired), `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md` (if Ojas's room-kit generator lands and Ojas opens ordinary-building batches to the fleet, plan disjoint ~10-building room-kit batches excluding hero & claimed buildings with LIGHT review criteria).
5. Keep claimable tasks (`swarm.mjs next`) steady in `15–18` (next P0 candidates once `open` drops below `~16` or Batch 3 lands: `V-AUD-001, V-AUD-002, V-AUD-004, V-AUD-022` Web Audio bus graph & gesture/visibility controller in `packages/saltline/src/audio/bus-graph.js`; `V-NET-026` hit confirmation in `packages/netcode/src/client.ts` once `T-0012` merges; `V-WPN-002..007` shared weapon handling/reload/spread/recoil/optics; `V-MODE-003, V-MODE-005..009` P0 mode phases & rules once `T-0010` merges).

## Decisions & constraints
- **Owner decisions (`DECISIONS.md` 2026-12-07, Ojas)**:
  - **No pattern-based kills, ever**: never run `pkill`, `killall`, or `pgrep | xargs kill`; kill only an explicit PID started by your own job after `ps -p <pid> -o command`.
  - **Room-kit (`tools/plans/`, `src/campus/roomkit/`)**: Ojas's local agents own the generator (`T-0015` retired); generated/minor buildings use LIGHT review; hero interiors keep full review.
  - Reserved files off-limits until Ojas removes the note in `DECISIONS.md`: `wang.js`, `lilly.js`, `airport-niswonger.js`, `airport-hangars.js`, `birck.js`, their `lib/` interiors, listed exterior polish hotspots, and `tools/cpu-check.mjs`.
  - KTX2 stays opt-in. No Blender anywhere.
- **`audio.js` golden-trace gotcha**: Never edit `xE` / `ey()` in `packages/saltline/src/game/audio.js` (`golden-traces.mjs` & `determinism.test.ts`).
