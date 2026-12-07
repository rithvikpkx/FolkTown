Status: IN_PROGRESS
Updated: 2026-12-07T02:54:00-05:00

## Done
- **Pass 1–15**: Bootstrapped `.swarm` (`880` requirements at `3c6fa189`), queued `T-0001`–`T-0026` (retiring `T-0015` to `blocked/` per Ojas's `DECISIONS.md` room-kit assignment), synced `T-0001` merge + Ojas's Wang interior re-bake (`614e0f68`), confirmed `T-0003`/`T-0017`/`T-0002`/`T-0018` verified on `ft-integrator`'s local `integrate` (`3f4936df`) + `T-0005` ready, and enforced all `DECISIONS.md` file boundaries.
- **Pass 16**:
  - Synced `origin/dev` (`614e0f68`), verified `docs/final-vision.md` (`3c6fa189`) unchanged, ran `swarm.mjs reap` (no stale claims), and ran `vision-check --lint --scoreboard .swarm/SCOREBOARD.md` (`880/880` rows, `0` errors).
  - Reviewed newly completed **`T-0004`** (`P0 movement, rescue, hit-volume and tuning rules in packages/sim`, `f5fe0bab` by `ft-worker-2` -> `review: 6`, `11` P0 requirements): strictly inside `touches`, `21` CPU acceptance tests green, golden traces unchanged within `1e-6 m`.
  - Queued **`T-0027`** (`P0`, `M`, CPU-only: `Server authority audit, command validation counter and lag-comp trace tests`, `V-NET-014, V-NET-022, V-NET-025`) after `ft-worker-1` claimed `T-0006`, restoring claimable queue to `open: 18` (`17` P0 + `1` P1, zero `touches` overlap).

## Next steps
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (watch for Swarm batch 2 `dev` push!).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired — do NOT reopen!), worker notes, `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Keep claimable tasks (`swarm.mjs next`) steady in `15–18` (next P0 candidates once `open` drops below `~16` or `T-0005` merges: strict `V-PERF-024` trim for `slayter`/`bechtel`/trees, `hud.js` `V-GAME-030..033, V-GAME-036`, `audio.js` `V-GAME-034`, controls/rebinding/pause `V-GAME-039..041`, non-reserved `V-EXP-018` signage cleanup).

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
