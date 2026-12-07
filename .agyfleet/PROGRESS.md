Status: IN_PROGRESS
Updated: 2026-12-07T01:07:00-05:00

## Done
- **Pass 1**: Bootstrapped `.swarm`, synced 880 vision requirements (`3c6fa189`), queued `T-0001`–`T-0016` (16 disjoint P0 tasks), and asked owners on `vex = 2.0` live-server deploy (`T-0007`).
- **Pass 2**: Synced `origin/dev` (`9a944799`), incorporated Ojas's `DECISIONS.md` exclusions + `ft-verifier-atharv` & `ft-integrator` findings, added notes to `T-0006` and `T-0007`, and queued `T-0017`–`T-0019`.
- **Pass 3**: Synced `origin/dev` (`614e0f68`, including `T-0001` merge and Ojas's Wang interior re-bake), queued `T-0020` (stand-in `folk` dorm bot names + server checks) and `T-0021` (pure-Node campus frame/control-point/bounds/KLAF/Wabash checks), and alerted `T-0002` on Ojas's `DECISIONS.md` file boundary.
- **Pass 4–5**: Reviewed `T-0003` (`pnpm verify:perf` + S1–S8 deterministic scenarios) verified by `ft-integrator` on local `integrate` (`1c54d069`) and staged for Swarm batch 2 (`>= 02:39:30 EST`).
- **Pass 6**:
  - Synced `origin/dev` (`614e0f68`), verified `docs/final-vision.md` (`3c6fa189`) unchanged, and ran `swarm.mjs reap` (no stale claims).
  - Confirmed `ft-worker-1` claimed `T-0017` (`Fix CPU test gate flakes and Linux x86_64 test failures`, `V-DONE-007, V-NET-017`) while `ft-worker-2` continues `T-0002`.
  - Queue sits at `17` disjoint claimable tasks (`T-0004`–`T-0016`, `T-0018`–`T-0021`), cleanly inside the `10–20` target window (`OPEN 868 · IN_PROGRESS 9 · MERGED 3`).

## Next steps
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev`.
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/`, worker notes on `T-0002` and `T-0017` upon completion, `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Refill claimable tasks (`swarm.mjs next`) back toward `16–18` once open count drops below `~15` (next P0 candidates: online lobby/Quick Play/invite links `V-NET-001..005`, SQLite profile store `V-ID-003`/`V-OPS-017`, combat feedback/HUD/rebinding `V-GAME-023..041`).

## Decisions & gotchas
- **Owner exclusions (`DECISIONS.md` 2026-12-07, Ojas)**: Do NOT queue tasks touching `wang.js`, `lilly.js`, `airport-niswonger.js`, `airport-hangars.js`, `birck.js`, their `lib/` interiors, Ojas's listed exterior polish modules, or `tools/cpu-check.mjs` until Ojas removes the note. Hold/rebase `T-0007` (`vex = 2.0`) until Ojas's remaining Lilly and Niswonger/H6 re-bakes land on `dev`. KTX2 stays opt-in. No Blender anywhere.
- **Branch handling**: Stay on `agy/ft-planner` and merge `origin/dev`; never edit game files, never push `dev` or `main`.
- **Server hygiene**: Leave zero background processes running (`ps -u $USER`); never run Chrome/WebGL on `data.cs.purdue.edu`.

## How to build / run / test
- Swarm status: `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs status`
- Claimable queue: `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs next`
- Vision & scoreboard lint: `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md`
