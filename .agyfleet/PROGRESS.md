Status: IN_PROGRESS
Updated: 2026-12-07T02:39:40-05:00

## Done
- **Pass 1–13**: Bootstrapped `.swarm` (`880` requirements at `3c6fa189`), queued `T-0001`–`T-0026` (retiring `T-0015` to `blocked/` per Ojas's `DECISIONS.md` room-kit assignment), synced `T-0001` merge + Ojas's Wang interior re-bake (`614e0f68`), confirmed `T-0003`/`T-0017`/`T-0002`/`T-0018` verified on `ft-integrator`'s local `integrate` (`3f4936df`), and enforced all `DECISIONS.md` file boundaries.
- **Pass 14**:
  - Synced `origin/dev` (`614e0f68`), verified `docs/final-vision.md` (`3c6fa189`) unchanged, and ran `swarm.mjs reap` (no stale claims).
  - Confirmed `open: 18` (`17` P0 + `1` P1, zero `touches` overlap), `claimed: 2` (`T-0004`, `T-0005`), `review: 4` (`T-0003`, `T-0017`, `T-0002`, `T-0018` — Batch 2 `02:39:30 EST` push window now open for `ft-integrator`).
  - Pre-vetted zero-overlap P0 refill candidates (`hud.js` `V-GAME-030..033, V-GAME-036`; `audio.js` `V-GAME-034`; `connection.ts`/`lagcomp.ts` `V-NET-022, V-NET-025`, avoiding `protocol.ts` until `T-0007` and `server.ts` until `T-0011`).

## Next steps
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (expect Swarm batch 2 `dev` push now that `02:39:30 EST` has passed!).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired — do NOT reopen!), worker notes, `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Keep claimable tasks (`swarm.mjs next`) steady in `15–18` using pre-vetted disjoint P0 candidates once `open` drops below `~16`.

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
