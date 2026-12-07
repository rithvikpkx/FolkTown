<!-- updated 2026-12-07T09:06:55Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T04:06:00-05:00

## Current state & branch
- Role: `planner` (`SWARM_AGENT=ft-planner SWARM_ROLE=planner`)
- Workspace branch: `agy/ft-planner` synced with `origin/dev` (`f00424de`, Ojas's Combined Bake 2: Lilly, airport H6/Niswonger, Birck, exterior polish, font-independent airport signs; world `d828b6a6…`).
- Vision doc commit: `3c6fa189` (`880` requirements: `340` P0, `396` P1, `144` P2; `0` lint errors via `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md`).
- Queue snapshot:
  - `open`: **18** (`T-0007`, `T-0008`, `T-0013`, `T-0014`, `T-0016`, `T-0019`, `T-0021`–`T-0027`, `T-0029`–`T-0033` — all 18 immediately claimable via `swarm.mjs next` with zero pairwise `touches` overlap!)
  - `claimed`: **2** (`T-0020` by `ft-worker-1`, `T-0012` by `ft-worker-2`)
  - `review`: **5** (`T-0006`, `T-0011`, `T-0009`, `T-0010`, and `T-0028` [planner noted root cause on `T-0028` for `ft-integrator` to reject for deterministic `g.ready` v2 rebase onto `f00424de`]; Swarm batch 3 push window `>= 04:58:00 EST`)
  - `merged`: **2** (`T-0003`, `T-0005`), `done`: **5** (`T-0001`, `T-0002`, `T-0004`, `T-0017`, `T-0018`), `blocked`: **1** (`T-0015` retired — **never reopen**)
  - Scoreboard: `OPEN 832 · IN_PROGRESS 22 · MERGED 26 · VERIFIED 0 · REGRESSED 0`

## Done in Pass 23
- Synced `origin/dev` (`f00424de` — Ojas's Combined Bake 2: Lilly, airport H6/Niswonger, Birck, exterior polish; world `d828b6a6`), verified `docs/final-vision.md` (`3c6fa189`) unchanged, and ran `swarm.mjs reap` + `vision-check --lint`.
- Investigated Ojas's new `.swarm/QUESTIONS.md` alert (`fd146c8c`: `tools/pose-budget.test.ts` fails on Mac at `stewart` with `2.073M` tris vs `1.765M` baseline, all in `trees`) and found the exact root cause:
  - `buildTrees()` in `packages/saltline/src/campus/vegetation.js` (lines 414–438) fires 4 un-awaited promises (`loadContextTrees` + `ctx-forest`, `ctx-landscape`, `ctx-farm`, `ctx-far`), while `tools/pose-budget.mjs` only waited `setTimeout(r, 20)`. On fast Mac SSD those resolved before `stewart` (`+308k` context tris); on Xeon they resolved mid-loop around pose #6.
  - Added detailed note on **`T-0028`** instructing `ft-integrator` to `reject` `T-0028` so v2 attaches `g.ready = Promise.allSettled([...])` in `vegetation.js`, awaits `await specialRefs.trees?.ready` in `pose-budget.mjs` before pose #1, rebases onto `f00424de`, and verifies all 12/12 poses pass `--strict-v-perf-024`.
- Noted on **`T-0007`** (`vex = 2.0`) that Ojas's Combined Bake 2 (`f00424de`) has landed on `dev`, unblocking `T-0007`'s rebase ordering requirement.
- Added 2 disjoint `P0` tasks (`T-0032`, `T-0033`) to restore `open` from `16` back to `18`:
  - **`T-0032`** (`P0`, `S`): `Handle cross-libm box-edge boundary probes in collision-bake-node.mjs --check` (`V-NET-018`) for the 1/20,000 grazing box-edge ground probe `(1762.5, 2387.5)` on `d828b6a6`.
  - **`T-0033`** (`P0`, `M`): `Spatial audio cues: 30/15/5 m footsteps, 7 surfaces and gunfire bot alerts` (`V-GAME-034`) in standalone `packages/saltline/src/audio/{spatial-cues.js,spatial-cues.test.ts}`.

## Next steps (Pass 24)
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev`.
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired), `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md` (note: Ojas's reserved-files note in `DECISIONS.md` has NOT been removed yet — keep respecting it!).
5. Keep claimable tasks (`swarm.mjs next`) steady in `15–18` (next P0 candidates once `open` drops below `~16`: single-player pause + online idle-away/remove `V-GAME-041`; non-reserved campus stand-in signage cleanup `V-EXP-018`; relevance filtering `V-NET-033` in `packages/server/src/relevance.ts`; `/healthz` & `/metrics` `V-NET-065` once `T-0011` + `T-0027` merge).

## Decisions & constraints
- **Owner exclusions (`DECISIONS.md` 2026-12-07, Ojas)**:
  - **Room-kit (`tools/plans/`, `src/campus/roomkit/`)**: Ojas's local agents own it (`T-0015` retired).
  - Reserved files off-limits until Ojas removes the note in `DECISIONS.md`: `wang.js`, `lilly.js`, `airport-niswonger.js`, `airport-hangars.js`, `birck.js`, their `lib/` interiors, listed exterior polish hotspots, and `tools/cpu-check.mjs`.
  - KTX2 stays opt-in. No Blender anywhere.
- **`audio.js` golden-trace gotcha**: Never edit `xE` / `ey()` in `packages/saltline/src/game/audio.js` (`golden-traces.mjs` & `determinism.test.ts`).
