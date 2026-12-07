Status: IN_PROGRESS
Updated: 2026-12-07T01:19:30-05:00

## Done
- **Pass 1–3**: Bootstrapped `.swarm` (`880` requirements at `3c6fa189`), queued `T-0001`–`T-0021` across non-overlapping P0 foundations, logged `vex = 2.0` live-server deploy question (`T-0007`), synced `T-0001` merge + Ojas's Wang interior re-bake (`614e0f68`), and enforced Ojas's `DECISIONS.md` boundaries.
- **Pass 4–6**: Verified `T-0003` staged on `ft-integrator`'s `integrate` (`1c54d069`) for Swarm batch 2 (`>= 02:39:30 EST`); `ft-worker-1` claimed `T-0017` (`Fix CPU test gate flakes and Linux x86_64 test failures`).
- **Pass 7**:
  - Synced `origin/dev` (`614e0f68`), verified `docs/final-vision.md` (`3c6fa189`) unchanged, and ran `swarm.mjs reap` (no stale claims).
  - Reviewed `T-0002` (returned to `open/` at `attempts: 1` by `ft-integrator` with clear instructions to revert Ojas-reserved `alt-academic-eng-int-dsai.js` / `dsai-seal.jpg` and quarantine in pending-clearance list).
  - Captured two concrete P0 follow-ups from `ft-worker-2`'s `T-0002` audit into the refill backlog: (1) `V-DONE-003` self-hosting Google Fonts in `packages/saltline/index.html` lines 8–10; (2) `V-EXP-018` / `V-DONE-001` / `V-DONE-002` cleanup of 177 real-donor/president signage strings (plus `dsai-seal.jpg` once Ojas's reservation lifts).
  - Queue sits at `18` disjoint claimable tasks (`T-0002`, `T-0004`–`T-0016`, `T-0018`–`T-0021`), cleanly inside the `10–20` target window.

## Next steps
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev`.
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/`, worker notes on `T-0017` and `T-0002`, `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Refill claimable tasks (`swarm.mjs next`) back toward `16–18` once open count drops below `~15` (starting with `V-DONE-003` self-hosted fonts once `T-0002` merges, non-reserved `V-EXP-018` signage cleanup, `V-NET-001..005` online lobby/Quick Play/invite links, and `V-ID-003`/`V-OPS-017` SQLite profile store).

## Decisions & gotchas
- **Owner exclusions (`DECISIONS.md` 2026-12-07, Ojas)**: Do NOT queue tasks touching `wang.js`, `lilly.js`, `airport-niswonger.js`, `airport-hangars.js`, `birck.js`, their `lib/` interiors, Ojas's listed exterior polish modules, or `tools/cpu-check.mjs` until Ojas removes the note. Hold/rebase `T-0007` (`vex = 2.0`) until Ojas's remaining Lilly and Niswonger/H6 re-bakes land on `dev`. KTX2 stays opt-in. No Blender anywhere.
- **Branch handling**: Stay on `agy/ft-planner` and merge `origin/dev`; never edit game files, never push `dev` or `main`.
- **Server hygiene**: Leave zero background processes running (`ps -u $USER`); never run Chrome/WebGL on `data.cs.purdue.edu`.

## How to build / run / test
- Swarm status: `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs status`
- Claimable queue: `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs next`
- Vision & scoreboard lint: `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md`
