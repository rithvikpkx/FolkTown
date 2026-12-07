Status: IN_PROGRESS
Updated: 2026-12-07T01:39:00-05:00

## Done
- **Pass 1–3**: Bootstrapped `.swarm` (`880` requirements at `3c6fa189`), queued `T-0001`–`T-0021`, logged `vex = 2.0` live-server deploy question (`T-0007`), synced `T-0001` merge + Ojas's Wang interior re-bake (`614e0f68`), and enforced Ojas's `DECISIONS.md` boundaries.
- **Pass 4–7**: Verified `T-0003` staged on `ft-integrator`'s `integrate` (`1c54d069`) for Swarm batch 2 (`>= 02:39:30 EST`); captured `V-DONE-003` and `V-EXP-018` follow-ups from `T-0002`'s audit.
- **Pass 8**:
  - Synced `origin/dev` (`614e0f68`), verified `docs/final-vision.md` (`3c6fa189`) unchanged, and ran `swarm.mjs reap` (no stale claims).
  - Reviewed `T-0017` (`Fix CPU test gate flakes and Linux x86_64 test failures`: `72/72` test files, `1,548` pass, `0` fail, `cpu-check` `28/28`), now completed by `ft-worker-1` (`b921ade5`) and in `review/`. Confirmed `ft-worker-1` claimed `T-0018` (`collision-bake-node.mjs`) and `ft-worker-2` re-claimed `T-0002`.
  - Topped claimable queue from `16` back to `18` (`10–20` target window, zero pairwise `touches` overlap) with 2 P0 CPU-only tasks:
    - `T-0022` (`P0`, `S`): Self-host OFL `Saira Condensed` & `JetBrains Mono` `woff2` fonts in `packages/saltline/public/fonts/` + `index.html` and enforce allowed-hosts check (`V-DONE-003, V-EXP-016`)
    - `T-0023` (`P0`, `M`): SQLite player profile store, versioned migrations, backup/restore & `deletePlayerData` using built-in `node:sqlite` (`V-ID-003, V-OPS-017, V-OPS-018`)

## Next steps
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev`.
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/`, worker notes on `T-0002` and `T-0018`, `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Refill claimable tasks (`swarm.mjs next`) back toward `16–18` once open count drops below `~15` (next P0 candidates: `V-NET-001..005` online lobby/Quick Play/invite links, non-reserved `V-EXP-018` signage cleanup, `V-GAME-023..041` combat feedback/HUD/rebinding).

## Decisions & gotchas
- **Owner exclusions (`DECISIONS.md` 2026-12-07, Ojas)**: Do NOT queue tasks touching `wang.js`, `lilly.js`, `airport-niswonger.js`, `airport-hangars.js`, `birck.js`, their `lib/` interiors, Ojas's listed exterior polish modules, or `tools/cpu-check.mjs` until Ojas removes the note. Hold/rebase `T-0007` (`vex = 2.0`) until Ojas's remaining Lilly and Niswonger/H6 re-bakes land on `dev`. KTX2 stays opt-in. No Blender anywhere.
- **Branch handling**: Stay on `agy/ft-planner` and merge `origin/dev`; never edit game files, never push `dev` or `main`.
- **Server hygiene**: Leave zero background processes running (`ps -u $USER`); never run Chrome/WebGL on `data.cs.purdue.edu`.

## How to build / run / test
- Swarm status: `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs status`
- Claimable queue: `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs next`
- Vision & scoreboard lint: `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md`
