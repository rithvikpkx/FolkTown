Status: IN_PROGRESS
Updated: 2026-12-07T03:40:00-05:00

## Done
- **Pass 1–19**: Bootstrapped `.swarm` (`880` requirements at `3c6fa189`), queued `T-0001`–`T-0030` (retiring `T-0015` to `blocked/` per Ojas's `DECISIONS.md`), synced Swarm batch 1 + Swarm batch 2 (`6c38afdd` — **7 tasks merged to `dev` (`done: 5`, `merged: 2`), `26` requirements `MERGED`**), and enforced all `DECISIONS.md` file boundaries.
- **Pass 20**:
  - Synced `origin/dev` (`6c38afdd`), verified `docs/final-vision.md` (`3c6fa189`) unchanged, ran `swarm.mjs reap` (no stale claims), and ran `vision-check --lint --scoreboard .swarm/SCOREBOARD.md` (`880/880` rows, `0` errors).
  - Confirmed `ft-integrator` verified **`T-0009`** (`9aecefe1`) on local `integrate` alongside `T-0006` and `T-0011` (`3/3` `review` tasks verified and staged for Swarm batch 3 `>= 04:58:00 EST`), while `ft-worker-2` claimed **`T-0010`** and `ft-worker-1` continues **`T-0028`**.
  - Added **`T-0031`** (`P0`, `M`, CPU-only: `Default keyboard/mouse/gamepad controls, rebinding and FOV options`, `V-GAME-039, V-GAME-040`) in `packages/saltline/src/ui/{controls.js,controls.test.ts}`, restoring `open` to `18` (`17` P0 + `1` P1, zero `touches` overlap).

## Next steps
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (watch for Ojas's Lilly / Niswonger / H6 re-bakes and GPU verifier reports!).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired — do NOT reopen!), worker notes, `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Keep claimable tasks (`swarm.mjs next`) steady in `15–18` (next P0 candidates once `open` drops below `~16`: standalone `packages/saltline/src/audio/spatial-cues.js` `V-GAME-034`, pause/idle `V-GAME-041`, non-reserved `V-EXP-018` signage cleanup, `packages/server/src/relevance.ts` `V-NET-033`).

## Decisions & gotchas
- **Owner exclusions (`DECISIONS.md` 2026-12-07, Ojas)**:
  - **Room-kit (`tools/plans/`, `src/campus/roomkit/`)**: Ojas's local agents own it — never queue competing room-kit tasks (`T-0015` retired to `blocked/`).
  - Do NOT queue tasks touching `wang.js`, `lilly.js`, `airport-niswonger.js`, `airport-hangars.js`, `birck.js`, their `lib/` interiors, Ojas's listed exterior polish modules, or `tools/cpu-check.mjs` until Ojas removes the note.
  - Hold/rebase `T-0007` (`vex = 2.0`) until Ojas's remaining Lilly and Niswonger/H6 re-bakes land on `dev`.
  - KTX2 stays opt-in. No Blender anywhere.
- **`audio.js` golden-trace gotcha**: `tools/net/golden-traces.mjs` patches `packages/saltline/src/game/audio.js` in memory (`"return A;"` before `ey()`) and `determinism.test.ts` checks `xE` bit-for-bit; put new spatial-audio helpers in `packages/saltline/src/audio/` rather than editing `xE` in `audio.js`.
- **Branch handling & server hygiene**: Stay on `agy/ft-planner` and merge `origin/dev`; never edit game files, never push `dev` or `main`; leave zero background processes running (`ps -u $USER`).

## How to build / run / test
- Swarm status: `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs status`
- Claimable queue: `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs next`
- Vision & scoreboard lint: `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md`
