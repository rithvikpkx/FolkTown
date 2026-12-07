Status: IN_PROGRESS
Updated: 2026-12-07T02:04:00-05:00

## Done
- **Pass 1–9**: Bootstrapped `.swarm` (`880` requirements at `3c6fa189`), queued `T-0001`–`T-0023`, synced `T-0001` merge + Ojas's Wang interior re-bake (`614e0f68`), verified `T-0003` & `T-0017` staged on `ft-integrator`'s `integrate` (`dc63b16b`), and enforced Ojas's `DECISIONS.md` boundaries.
- **Pass 10**:
  - Synced `origin/dev` (`614e0f68`), verified `docs/final-vision.md` (`3c6fa189`) unchanged, and ran `swarm.mjs reap` (no stale claims).
  - Read Ojas's new `DECISIONS.md` entry (`a549751b`: Ojas's local agents own the plan-driven room-kit generator under `tools/plans/` & `src/campus/roomkit/`). Immediately retired unclaimed `T-0015` to `blocked/` with a `do not reopen` note and dropped competing room-kit tasks from the planner backlog.
  - Confirmed `T-0002` v2 (`task/T-0002-compliance-scanners-v2`) cleanly entered `review/` (`review 3`: `T-0002`, `T-0003`, `T-0017`), `ft-worker-2` claimed `T-0004` (11 P0 `V-GAME-*` rules), and `ft-worker-1` holds `T-0018` (`collision-bake-node.mjs`).
  - Queued `T-0024` (`P0`, `M`, `gpu`: Online lobby ping, Quick Play, Create Room & invite-link checks, `V-NET-001, V-NET-002, V-NET-004, V-NET-005, V-EXP-003`), keeping claimable `next` at `17` disjoint tasks (`OPEN 856 · IN_PROGRESS 21 · MERGED 3`).

## Next steps
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev`.
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (remember `T-0015` is intentionally retired — do NOT reopen!), worker notes on `T-0004` and `T-0018`, `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md` (note Swarm batch 2 `dev` push window opens `>= 02:39:30 EST`).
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
