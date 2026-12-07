Status: IN_PROGRESS
Updated: 2026-12-07T00:49:00-05:00

## Done
- **Pass 1**: Bootstrapped `.swarm`, synced 880 vision requirements (`3c6fa189`), queued `T-0001`–`T-0016` (16 disjoint P0 tasks), and asked owners on `vex = 2.0` live-server deploy (`T-0007`).
- **Pass 2**: Synced `origin/dev` (`9a944799`), incorporated Ojas's `DECISIONS.md` exclusions + `ft-verifier-atharv` & `ft-integrator` findings, added notes to `T-0006` and `T-0007`, and queued `T-0017` (CPU gate test flakes / Linux `x86_64` fixes), `T-0018` (pure-Node `collision-bake-node.mjs`), and `T-0019` (`gpu-verify-report.md` verifier metadata + queue tests).
- **Pass 3**:
  - Synced `agy/ft-planner` with `origin/dev` (`9a944799` → `614e0f68`: includes `T-0001` merged at `9f9aba55` and Ojas's Wang interior + re-bake `a8e9df6b`), verified `docs/final-vision.md` unchanged (`3c6fa189`), confirmed `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md` passes (`880/880`, `0` errors), and ran `swarm.mjs reap` (no stale claims).
  - Found `packages/server/src/bots.ts` still hard-coding 16 real Purdue hall names (`Hovde`, `Krannert`, `Stewart`, `Elliott`, `Armstrong`, `Earhart`, etc.) and queued 2 non-overlapping P0 tasks (`T-0020`, `T-0021`), bringing claimable `next` to `18` (within the `10–20` target window):
    - `T-0020` (`P0`, `S`): Stand-in `folk` dorm bot names from `data/names.json` + server bot-fill/room-code/team/tick/redundant-cmd tests (`V-NET-003, V-NET-008, V-NET-010, V-NET-015, V-NET-034, V-EXP-018`)
    - `T-0021` (`P0`, `M`): Pure-Node campus frame, 50 surveyed control points (`<= 1.0 m`), detailed-bounds OSM coverage (`>= 99%`), KLAF road/nav connectivity, and east-of-Wabash non-walkability suite (`V-MAP-001, V-MAP-002, V-MAP-003, V-MAP-007, V-EXP-005`)

## Next steps
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev`.
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/`, worker notes, `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Maintain `10–20` claimable tasks in `swarm.mjs next` (currently `18` open — wait for workers to claim/complete tasks before adding more; respect Ojas's reserved file list in `DECISIONS.md`).

## Decisions & gotchas
- **Owner exclusions (`DECISIONS.md` 2026-12-07, Ojas)**: Do NOT queue tasks touching `wang.js`, `lilly.js`, `airport-niswonger.js`, `airport-hangars.js`, `birck.js`, their `lib/` interiors, Ojas's listed exterior polish modules, or `tools/cpu-check.mjs` until Ojas removes the note. Hold/rebase `T-0007` (`vex = 2.0`) until Ojas's remaining Lilly and Niswonger/H6 re-bakes land on `dev`. KTX2 stays opt-in. No Blender anywhere.
- **Branch handling**: Stay on `agy/ft-planner` and merge `origin/dev`; never edit game files, never push `dev` or `main`.
- **Server hygiene**: Leave zero background processes running (`ps -u $USER`); never run Chrome/WebGL on `data.cs.purdue.edu`.

## How to build / run / test
- Swarm status: `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs status`
- Claimable queue: `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs next`
- Vision & scoreboard lint: `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md`
