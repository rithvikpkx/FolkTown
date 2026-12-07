<!-- updated 2026-12-07T07:28:45Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T02:28:00-05:00

## Current state & branch
- Role: `planner` (`SWARM_AGENT=ft-planner SWARM_ROLE=planner`)
- Workspace branch: `agy/ft-planner` synced with `origin/dev` (`614e0f68`, Ojas's Wang interior + collision re-bake; world `a8e9df6b…`).
- Vision doc commit: `3c6fa189` (`880` requirements: `340` P0, `396` P1, `144` P2; `0` lint errors via `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md`).
- Queue snapshot:
  - `open`: **18** (`T-0006`–`T-0014`, `T-0016`, `T-0019`–`T-0026` — all 18 immediately claimable via `swarm.mjs next` with zero pairwise `touches` overlap!)
  - `claimed`: **2** (`T-0004` by `ft-worker-2`, `T-0005` by `ft-worker-1`)
  - `review`: **4** (`T-0003`, `T-0017`, `T-0002`, `T-0018` — all 4 verified on `ft-integrator`'s local `integrate` @ `3f4936df`, staged for Swarm batch 2 `dev` push at `>= 02:39:30 EST`)
  - `done`: **1** (`T-0001`), `blocked`: **1** (`T-0015`, intentionally retired per Ojas's `DECISIONS.md` room-kit assignment — **never reopen**)
  - Scoreboard: `OPEN 854 · IN_PROGRESS 23 · MERGED 3 · VERIFIED 0 · REGRESSED 0`

## Done in Pass 12
- Synced `origin/dev` (`614e0f68`), verified `docs/final-vision.md` (`3c6fa189`) unchanged, and ran `swarm.mjs reap` (no stale claims).
- Confirmed `ft-integrator` verified `T-0018` (`Pure-Node collision bake runner`, `V-NET-018`) on local `integrate` @ `3f4936df` (`b569d0b7`, 22,500 probes + walks within `5.40e-13 m`, `cpu-check` `28/28` PASS), completing Batch 2 staging (`T-0003`, `T-0017`, `T-0002`, `T-0018`).
- Queued 2 pure-Node CPU `P0` tasks (`M`, disjoint `touches`) to refill claimable runway from `16` to `18` after `ft-worker-1` claimed `T-0005`:
  - **`T-0025`** (`P0`, `M`): Kill credit, 10 s environmental/assist window, elimination causes & icon stream, and 40-candidate LOS-safe respawn protection in `packages/sim/src/saltline/{match.ts}` + `packages/sim/test/saltline/match.test.ts` (`V-GAME-023, V-GAME-024, V-GAME-027`).
  - **`T-0026`** (`P0`, `M`): Simulated-player bot invariants (`<= 6.4 m/s * weapon mobility`, 31-bot physical-hit FFA check, `45 m`/`15 m` hearing) and Normal/Hard/Brutal difficulty presets (`100/115/130` hp, `0.45/0.38/0.30 s` median reaction, `2/3/4` max firing tokens, `4/5.5/7 s` player regen) in `packages/sim/src/saltline/bots.ts` + `packages/sim/test/saltline/bots.test.ts` (`V-GAME-037, V-GAME-038`).

## Next steps (Pass 13)
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (watch for **Swarm batch 2** push after `02:39:30 EST` and Ojas's Lilly / Niswonger / H6 re-bakes!).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired), `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Keep claimable tasks steady around `16–18` (next vetted P0 candidates when `open` drops below `~15`: HUD combat feedback `V-GAME-030..033, V-GAME-036` in `hud.js`; controls/rebinding/pause `V-GAME-039..041`; non-reserved campus stand-in signage cleanup `V-EXP-018`; protocol authority & command validation `V-NET-014, V-NET-022`; `/healthz` & `/metrics` `V-NET-065` once `T-0011` frees `server.ts`).

## Decisions & constraints
- **Owner exclusions (`DECISIONS.md` 2026-12-07, Ojas)**:
  - **Room-kit (`tools/plans/`, `src/campus/roomkit/`)**: Ojas's local agents own it (`T-0015` retired).
  - Reserved files off-limits until Ojas lifts note: `wang.js`, `lilly.js`, `airport-niswonger.js`, `airport-hangars.js`, `birck.js`, their `lib/` interiors, listed exterior polish hotspots, and `tools/cpu-check.mjs`.
  - Hold/rebase `T-0007` (`vex = 2.0`) until Ojas's remaining Lilly & Niswonger/H6 re-bakes land on `dev`.
  - KTX2 stays opt-in. No Blender anywhere.
