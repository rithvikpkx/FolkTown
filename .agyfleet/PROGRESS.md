Status: IN_PROGRESS
Updated: 2026-12-07T04:13:00-05:00

## Done
- **Pass 1–23**: Bootstrapped `.swarm` (`880` requirements at `3c6fa189`), queued `T-0001`–`T-0033` (retiring `T-0015` to `blocked/` per Ojas's `DECISIONS.md`), synced Swarm batch 1 + Swarm batch 2 (`6c38afdd` — **7 tasks merged to `dev`, `26` requirements `MERGED`**) + Ojas's Combined Bake 2 (`f00424de`, world `d828b6a6`), diagnosed Ojas's `QUESTIONS.md` `fd146c8c` Mac `stewart` `trees` promise race, and enforced all `DECISIONS.md` file boundaries.
- **Pass 24**:
  - Synced `origin/dev` (`f00424de`), verified `docs/final-vision.md` (`3c6fa189`) unchanged, ran `swarm.mjs reap` (no stale claims), and ran `vision-check --lint --scoreboard .swarm/SCOREBOARD.md` (`880/880` rows, `0` errors).
  - Confirmed `ft-integrator` rejected **`T-0028`** (`bf7dc308`) back to `open/` (`open: 19`) for the deterministic `buildTrees().ready` + `f00424de` baseline v2 fix, and verified **`T-0010`** (`ad1e7446`) on top of `f00424de` alongside `T-0006`, `T-0011`, and `T-0009` (`4/4` `review` tasks staged for Swarm batch 3 `>= 04:58:00 EST`).
  - Confirmed `open: 19` (`18` P0 + `1` P1, all 19 claimable with zero `touches` overlap) while `ft-worker-1` (`T-0020`, heartbeat `0c4422e1`) and `ft-worker-2` (`T-0012`) execute.

## Next steps
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (watch for Swarm batch 3 push `>= 04:58:00 EST` and GPU verifier reports!).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired — do NOT reopen!), worker notes, `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Keep claimable tasks (`swarm.mjs next`) steady in `15–19` (next P0 candidates once `open` drops below `~16`: pause/idle `V-GAME-041`, non-reserved `V-EXP-018` signage cleanup, `packages/server/src/relevance.ts` `V-NET-033`, `/healthz` & `/metrics` `V-NET-065` once `T-0011` + `T-0027` finish).

## Decisions & gotchas
- **Owner exclusions (`DECISIONS.md` 2026-12-07, Ojas)**:
  - **Room-kit (`tools/plans/`, `src/campus/roomkit/`)**: Ojas's local agents own it — never queue competing room-kit tasks (`T-0015` retired to `blocked/`).
  - Do NOT queue tasks touching `wang.js`, `lilly.js`, `airport-niswonger.js`, `airport-hangars.js`, `birck.js`, their `lib/` interiors, Ojas's listed exterior polish modules, or `tools/cpu-check.mjs` until Ojas removes the note in `DECISIONS.md`.
  - KTX2 stays opt-in. No Blender anywhere.
- **`audio.js` golden-trace gotcha**: `tools/net/golden-traces.mjs` patches `packages/saltline/src/game/audio.js` in memory (`"return A;"` before `ey()`) and `determinism.test.ts` checks `xE` bit-for-bit; put new spatial-audio helpers in `packages/saltline/src/audio/` rather than editing `xE` in `audio.js`.
- **Branch handling & server hygiene**: Stay on `agy/ft-planner` and merge `origin/dev`; never edit game files, never push `dev` or `main`; leave zero background processes running (`ps -u $USER`).

## How to build / run / test
- Swarm status: `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs status`
- Claimable queue: `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs next`
- Vision & scoreboard lint: `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md`
