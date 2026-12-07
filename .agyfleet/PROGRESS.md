Status: IN_PROGRESS
Updated: 2026-12-07T01:47:15-05:00

## Done
- **Pass 1–3**: Bootstrapped `.swarm` (`880` requirements at `3c6fa189`), queued `T-0001`–`T-0021`, logged `vex = 2.0` live-server deploy question (`T-0007`), synced `T-0001` merge + Ojas's Wang interior re-bake (`614e0f68`), and enforced Ojas's `DECISIONS.md` boundaries.
- **Pass 4–8**: Staged `T-0003` and `T-0017` into `review/`; queued `T-0022` (self-hosted fonts & allowed-hosts check) and `T-0023` (built-in `node:sqlite` profile/migration/delete-my-data store).
- **Pass 9**:
  - Synced `origin/dev` (`614e0f68`), verified `docs/final-vision.md` (`3c6fa189`) unchanged, and ran `swarm.mjs reap` (no stale claims).
  - Confirmed `ft-integrator` verified both `T-0003` and `T-0017` together on local `integrate` (`dc63b16b`: unfiltered `vitest` `73/73` files green, `saltline build` ok, `cpu-check` `28/28` ok), staged for Swarm batch 2 (`>= 02:39:30 EST`).
  - Active claims: `T-0002` (`ft-worker-2`) and `T-0018` (`ft-worker-1`). Open claimable queue sits at `18` disjoint tasks (`T-0004`–`T-0016`, `T-0019`–`T-0023`), cleanly inside the `10–20` target window.

## Next steps
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev`.
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/`, worker notes on `T-0002` and `T-0018` upon completion, `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Refill claimable tasks (`swarm.mjs next`) back toward `16–18` once open count drops below `~15` (next P0 candidates: `V-NET-001..005` online lobby/Quick Play/invite links, non-reserved `V-EXP-018` signage cleanup, `V-GAME-023..041` combat feedback/HUD/rebinding).

## Decisions & gotchas
- **Owner exclusions (`DECISIONS.md` 2026-12-07, Ojas)**: Do NOT queue tasks touching `wang.js`, `lilly.js`, `airport-niswonger.js`, `airport-hangars.js`, `birck.js`, their `lib/` interiors, Ojas's listed exterior polish modules, or `tools/cpu-check.mjs` until Ojas removes the note. Hold/rebase `T-0007` (`vex = 2.0`) until Ojas's remaining Lilly and Niswonger/H6 re-bakes land on `dev`. KTX2 stays opt-in. No Blender anywhere.
- **Branch handling**: Stay on `agy/ft-planner` and merge `origin/dev`; never edit game files, never push `dev` or `main`.
- **Server hygiene**: Leave zero background processes running (`ps -u $USER`); never run Chrome/WebGL on `data.cs.purdue.edu`.

## How to build / run / test
- Swarm status: `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs status`
- Claimable queue: `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs next`
- Vision & scoreboard lint: `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md`
