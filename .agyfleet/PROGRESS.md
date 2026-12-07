Status: IN_PROGRESS
Updated: 2026-12-07T04:43:00-05:00

## Done
- **Pass 1–27**: Bootstrapped `.swarm` (`880` requirements at `3c6fa189`), queued `T-0001`–`T-0034` (retiring `T-0015` to `blocked/` per Ojas's `DECISIONS.md`), synced Swarm batch 1 + Swarm batch 2 (`6c38afdd` — **7 tasks merged to `dev`, `26` requirements `MERGED`**) + Ojas's Combined Bake 2 (`f00424de`, world `d828b6a6`), verified `T-0028` v2 ready (`db8b428e`), and enforced all `DECISIONS.md` file boundaries.
- **Pass 28**:
  - Synced `origin/dev` (`f00424de`), verified `docs/final-vision.md` (`3c6fa189`) unchanged, ran `swarm.mjs reap` (no stale claims), and ran `vision-check --lint --scoreboard .swarm/SCOREBOARD.md` (`880/880` rows, `0` errors).
  - Confirmed `ft-worker-1` claimed **`T-0016`** while `ft-worker-2` continues **`T-0032`** (`987b45c3`), with `7` tasks in `review` for Swarm batch 3 (`>= 04:58:00 EST`).
  - Added **`T-0035`** (`P0`, `S`, CPU-only: `Display name rules, Student NN fallback and 200+/200+ word filter suite`, `V-NET-013, V-NET-056` in `packages/shared/src/net/names.ts` + `names.test.ts`), restoring `open: 18` (`17` P0 + `1` P1, zero `touches` overlap).

## Next steps
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (watch for Swarm batch 3 push `>= 04:58:00 EST` and GPU verifier reports!).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired — do NOT reopen!), worker notes, `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Keep claimable tasks (`swarm.mjs next`) steady in `15–18` (next P0 candidates once `open` drops below `~16`: pause/idle `V-GAME-041`, non-reserved `V-EXP-018` signage cleanup, `V-NET-026` hit confirmation once `T-0012` merges in Batch 3, `/healthz` & `/metrics` `V-NET-065` once `T-0011` + `T-0027` finish).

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
