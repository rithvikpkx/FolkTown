Status: IN_PROGRESS
Updated: 2026-12-07T03:08:00-05:00

## Done
- **Pass 1–16**: Bootstrapped `.swarm` (`880` requirements at `3c6fa189`), queued `T-0001`–`T-0027` (retiring `T-0015` to `blocked/` per Ojas's `DECISIONS.md` room-kit assignment), and enforced all `DECISIONS.md` file boundaries.
- **Pass 17**:
  - Synced `origin/dev` (`6c38afdd`), absorbing **Swarm batch 2** (`T-0003`, `T-0017`, `T-0002`, `T-0018`, `T-0005`, `T-0004` — **7 total tasks merged to `dev` (`done: 5`, `merged: 2`), `26` requirements `MERGED`, beating the 24h pilot `>= 5` merge target in 3 hours!**).
  - Analyzed `tools/pose-budget-baseline.json` and queued **`T-0028`** (`P0`, `S`, `--gpu`, `V-PERF-024`: `Bring all 12 hotspot poses under strict V-PERF-024 Medium caps` in `vegetation.js`, `slayter.js`, `bechtel.js`, `tools/pose-budget*`), keeping `open: 18` (`17` P0 + `1` P1, zero `touches` overlap).
  - Reviewed newly completed **`T-0006`** (`b9688584` by `ft-worker-1`) and **`T-0011`** (`a513e596` by `ft-worker-2`) in `review/` (`review: 2`, diffs clean and verified).

## Next steps
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (watch for Ojas's Lilly / Niswonger / H6 re-bakes and GPU verifier reports!).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired — do NOT reopen!), worker notes, `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Keep claimable tasks (`swarm.mjs next`) steady in `15–18` (next P0 candidates once `open` drops below `~16`: `hud.js` `V-GAME-030..033, V-GAME-036`, `audio.js` `V-GAME-034`, controls/rebinding/pause `V-GAME-039..041`, non-reserved `V-EXP-018` signage cleanup, snapshot delta & relevance filtering `V-NET-032, V-NET-033`).

## Decisions & gotchas
- **Owner exclusions (`DECISIONS.md` 2026-12-07, Ojas)**:
  - **Room-kit (`tools/plans/`, `src/campus/roomkit/`)**: Ojas's local agents own it — never queue competing room-kit tasks (`T-0015` retired to `blocked/`).
  - Do NOT queue tasks touching `wang.js`, `lilly.js`, `airport-niswonger.js`, `airport-hangars.js`, `birck.js`, their `lib/` interiors, Ojas's listed exterior polish modules, or `tools/cpu-check.mjs` until Ojas removes the note.
  - Hold/rebase `T-0007` (`vex = 2.0`) until Ojas's remaining Lilly and Niswonger/H6 re-bakes land on `dev`.
  - KTX2 stays opt-in. No Blender anywhere.
- **Branch handling**: Stay on `agy/ft-planner` and merge `origin/dev`; never edit game files, never push `dev` or `main`.
- **Server hygiene**: Leave zero background processes running (`ps -u $USER`); never run Chrome/WebGL on `data.cs.purdue.edu`.

## How to build / run / test
- Swarm status: `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs status`
- Claimable queue: `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs next`
- Vision & scoreboard lint: `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md`
