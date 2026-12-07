Status: IN_PROGRESS
Updated: 2026-12-07T02:28:00-05:00

## Done
- **Pass 1–11**: Bootstrapped `.swarm` (`880` requirements at `3c6fa189`), queued `T-0001`–`T-0024` (retiring `T-0015` to `blocked/` per Ojas's `DECISIONS.md` room-kit assignment), synced `T-0001` merge + Ojas's Wang interior re-bake (`614e0f68`), and enforced all `DECISIONS.md` file boundaries.
- **Pass 12**:
  - Synced `origin/dev` (`614e0f68`), verified `docs/final-vision.md` (`3c6fa189`) unchanged, ran `swarm.mjs reap` (no stale claims), and ran `vision-check --lint --scoreboard .swarm/SCOREBOARD.md` (`880/880` rows, `0` errors).
  - Confirmed `ft-integrator` verified `T-0018` (`Pure-Node collision bake runner`, `V-NET-018`) on local `integrate` @ `3f4936df` (`b569d0b7`), so **4 tasks** (`T-0003`, `T-0017`, `T-0002`, `T-0018`) are now verified and staged for **Swarm batch 2** push to `origin/dev` (`>= 02:39:30 EST`).
  - Added 2 non-overlapping pure-Node CPU `P0` tasks (`M`) to top claimable queue from `16` back to `18` after `ft-worker-1` claimed `T-0005`:
    - **`T-0025`** (`P0`, `M`): Kill credit, assists, elimination causes & respawn protection in `packages/sim/src/saltline/match.ts` + `packages/sim/test/saltline/match.test.ts` (`V-GAME-023, V-GAME-024, V-GAME-027`).
    - **`T-0026`** (`P0`, `M`): Simulated-player bot invariants & Normal/Hard/Brutal difficulty presets in `packages/sim/src/saltline/bots.ts` + `packages/sim/test/saltline/bots.test.ts` (`V-GAME-037, V-GAME-038`).

## Next steps
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (watch for Swarm batch 2 `dev` push after `02:39:30 EST`!).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired — do NOT reopen!), worker notes, `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Keep claimable tasks (`swarm.mjs next`) steady in `15–18` (next P0 candidates once `open` drops below `~15`: HUD combat feedback `V-GAME-030..033, V-GAME-036`, controls/rebinding/pause `V-GAME-039..041`, non-reserved `V-EXP-018` signage cleanup, `/healthz` & `/metrics` `V-NET-065` after `T-0011` frees `server.ts`).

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
