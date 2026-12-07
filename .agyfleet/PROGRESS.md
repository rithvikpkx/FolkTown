Status: IN_PROGRESS
Updated: 2026-12-07T03:22:00-05:00

## Done
- **Pass 1–17**: Bootstrapped `.swarm` (`880` requirements at `3c6fa189`), queued `T-0001`–`T-0028` (retiring `T-0015` to `blocked/` per Ojas's `DECISIONS.md`), synced Swarm batch 1 + Swarm batch 2 (`6c38afdd` — **7 tasks merged to `dev` (`done: 5`, `merged: 2`), `26` requirements `MERGED`**), and enforced all `DECISIONS.md` file boundaries.
- **Pass 18**:
  - Synced `origin/dev` (`6c38afdd`), verified `docs/final-vision.md` (`3c6fa189`) unchanged, ran `swarm.mjs reap` (no stale claims), and ran `vision-check --lint --scoreboard .swarm/SCOREBOARD.md` (`880/880` rows, `0` errors).
  - Confirmed `ft-integrator` verified both **`T-0006`** (`a630fa64`) and **`T-0011`** (`a63a7ae8`) on local `integrate` (staged for Swarm batch 3 `>= 04:58:00 EST`), while `ft-worker-1` claimed **`T-0028`** and `ft-worker-2` claimed **`T-0009`**.
  - Added 2 disjoint `P0` tasks (`M`) to restore `open` from `16` back to `18` (`17` P0 + `1` P1, zero `touches` overlap):
    - **`T-0029`** (`P0`, `M`, `--gpu`): HUD combat feedback (`V-GAME-030..033, V-GAME-036`) in `packages/saltline/src/game/{hud.js,hud-feedback.test.ts}`.
    - **`T-0030`** (`P0`, `M`, CPU-only): Delta-encoded binary snapshot codec & 10-minute full-room byte budget (`V-NET-032`) in `packages/shared/src/net/codec.ts` + `packages/shared/test/net/codec.test.ts`.

## Next steps
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (watch for Ojas's Lilly / Niswonger / H6 re-bakes and GPU verifier reports!).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired — do NOT reopen!), worker notes, `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Keep claimable tasks (`swarm.mjs next`) steady in `15–18` (next P0 candidates once `open` drops below `~16`: `audio.js` `V-GAME-034`, controls/rebinding/pause `V-GAME-039..041`, non-reserved `V-EXP-018` signage cleanup, relevance filtering `V-NET-033`, hit confirmation `V-NET-026`).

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
