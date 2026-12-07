Status: IN_PROGRESS
Updated: 2026-12-07T02:14:45-05:00

## Done
- **Pass 1–10**: Bootstrapped `.swarm` (`880` requirements at `3c6fa189`), queued `T-0001`–`T-0024` (retiring `T-0015` to `blocked/` per Ojas's `DECISIONS.md` room-kit assignment), synced `T-0001` merge + Ojas's Wang interior re-bake (`614e0f68`), and enforced all `DECISIONS.md` file boundaries.
- **Pass 11**:
  - Synced `origin/dev` (`614e0f68`), verified `docs/final-vision.md` (`3c6fa189`) unchanged, and ran `swarm.mjs reap` (no stale claims).
  - Confirmed `ft-integrator` verified `T-0002` v2 on local `integrate` (`4a9d7eee`, `vitest` `74/74` green, `cpu-check` `28/28`) alongside `T-0003` and `T-0017`.
  - Reviewed `T-0018` (`Pure-Node collision bake runner`, `V-NET-018`) completed by `ft-worker-1` (`1da75190`) into `review/`: builds all 230/230 hotspots and passes 22,500 probes + walks within `5.40e-13 m` in pure Node with zero Chrome (`review 4`: `T-0002`, `T-0003`, `T-0017`, `T-0018` staged for Swarm batch 2 `>= 02:39:30 EST`).
  - Kept claimable queue steady (`16–17` disjoint tasks inside `10–20` target window) while `ft-worker-2` works on `T-0004` and `ft-worker-1` claims next.

## Next steps
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (watch for Swarm batch 2 `dev` push after `02:39:30 EST`!).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired — do NOT reopen!), worker notes, `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Refill claimable tasks (`swarm.mjs next`) back toward `16–18` once open count drops below `~15` (next P0 candidates: `V-GAME-023..041` kill credit/HUD/rebinding, non-reserved `V-EXP-018` signage cleanup, `V-NET-032..033` snapshot delta & relevance filtering).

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
