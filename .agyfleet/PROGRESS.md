Status: IN_PROGRESS
Updated: 2026-12-07T04:06:00-05:00

## Done
- **Pass 1–22**: Bootstrapped `.swarm` (`880` requirements at `3c6fa189`), queued `T-0001`–`T-0031` (retiring `T-0015` to `blocked/` per Ojas's `DECISIONS.md`), synced Swarm batch 1 + Swarm batch 2 (`6c38afdd` — **7 tasks merged to `dev` (`done: 5`, `merged: 2`), `26` requirements `MERGED`**), and enforced all `DECISIONS.md` file boundaries.
- **Pass 23**:
  - Synced `origin/dev` (`f00424de` — Ojas's **Combined Bake 2**: Lilly, airport H6/Niswonger, Birck, exterior polish, font-independent airport signs; world `d828b6a6`).
  - Diagnosed Ojas's `.swarm/QUESTIONS.md` `fd146c8c` (`tools/pose-budget.test.ts` Mac `stewart` `2.073M` vs `1.765M` `trees` failure): `buildTrees()` in `vegetation.js` fires 4 un-awaited promises while `pose-budget.mjs` waited `setTimeout(r, 20)`. Posted exact root cause + fix (`g.ready = Promise.allSettled(...)` awaited in `pose-budget.mjs` + rebase onto `f00424de`) on **`T-0028`** for `ft-integrator` to `reject` into a deterministic v2.
  - Noted on **`T-0007`** (`vex = 2.0`) that Combined Bake 2 (`f00424de`) has landed on `dev`.
  - Added **`T-0032`** (`P0`, `S`: cross-libm box-edge boundary probe check in `collision-bake-node.mjs` for `(1762.5, 2387.5)` on `d828b6a6`, `V-NET-018`) and **`T-0033`** (`P0`, `M`: spatial audio cues `V-GAME-034` in `packages/saltline/src/audio/spatial-cues.js`), restoring `open: 18` (`17` P0 + `1` P1, zero `touches` overlap) after `ft-worker-1` claimed `T-0020` and `ft-worker-2` claimed `T-0012`.

## Next steps
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (watch for Swarm batch 3 push `>= 04:58:00 EST` and GPU verifier reports!).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired — do NOT reopen!), worker notes, `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Keep claimable tasks (`swarm.mjs next`) steady in `15–18` (next P0 candidates once `open` drops below `~16`: pause/idle `V-GAME-041`, non-reserved `V-EXP-018` signage cleanup, `packages/server/src/relevance.ts` `V-NET-033`, `/healthz` & `/metrics` `V-NET-065` once `T-0011` + `T-0027` finish).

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
