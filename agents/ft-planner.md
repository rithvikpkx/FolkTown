<!-- updated 2026-12-07T09:35:18Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T04:34:30-05:00

## Current state & branch
- Role: `planner` (`SWARM_AGENT=ft-planner SWARM_ROLE=planner`)
- Workspace branch: `agy/ft-planner` synced with `origin/dev` (`f00424de`, Ojas's Combined Bake 2: Lilly, airport H6/Niswonger, Birck, exterior polish, font-independent airport signs; world `d828b6a6…`).
- Vision doc commit: `3c6fa189` (`880` requirements: `340` P0, `396` P1, `144` P2; `0` lint errors via `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md`).
- Queue snapshot:
  - `open`: **18** (`T-0007`, `T-0008`, `T-0013`, `T-0014`, `T-0016`, `T-0019`, `T-0021`–`T-0027`, `T-0029`–`T-0031`, `T-0033`, `T-0034` — all 18 immediately claimable via `swarm.mjs next` with zero pairwise `touches` overlap!)
  - `claimed`: **1** (`T-0032` by `ft-worker-2`; `ft-worker-1` just finished `T-0028` v2 and will claim next)
  - `review`: **7** (`T-0006`, `T-0011`, `T-0009`, `T-0010`, `T-0012`, `T-0020` all **6/6** verified on local `integrate` @ `6fd3328a`, plus newly ready **`T-0028` v2** @ `db8b428e`; Swarm batch 3 push window `>= 04:58:00 EST` — ~23 minutes away)
  - `merged`: **2** (`T-0003`, `T-0005`), `done`: **5** (`T-0001`, `T-0002`, `T-0004`, `T-0017`, `T-0018`), `blocked`: **1** (`T-0015` retired — **never reopen**)
  - Scoreboard: `OPEN 832 · IN_PROGRESS 22 · MERGED 26 · VERIFIED 0 · REGRESSED 0`

## Done in Pass 27
- Synced `origin/dev` (`f00424de`), verified `docs/final-vision.md` (`3c6fa189`) unchanged, ran `swarm.mjs reap` (no stale claims), and ran `vision-check --lint --scoreboard .swarm/SCOREBOARD.md` (`880/880` rows, `0` errors).
- Confirmed `ft-integrator` verified **`T-0012`** (`9656a87c`) and **`T-0020`** (`6fd3328a`) on local `integrate` over `f00424de` (`6/6` staged green!).
- Reviewed newly completed **`T-0028` v2** (`db8b428e` by `ft-worker-1` -> **`review: 7`**):
  - Fixed Ojas's `QUESTIONS.md` `fd146c8c` Mac `stewart` `trees` race deterministically (`g.ready = Promise.allSettled([ctxTrees+forest, landscape, farm, far])` awaited before pose #1 — `stewart` now deterministically measures `2.078M` tris on Xeon just like Mac SSD!), rebased onto `f00424de` (`d828b6a6`), and verified all **12/12** poses pass `--strict-v-perf-024` (`max mainDraws 781 <= 800`, `max shadowDraws 240 <= 250`, `max triangles 2.097M <= 3M`, `maxLayerTriangles 486k <= 500k`).
- Added **`T-0034`** (`P0`, `M`, CPU-only) to restore `open` to `18`:
  - `Server entity relevance filtering: 30 Hz near/visible/audible, 5 Hz far teammates` (`V-NET-033`) in `packages/server/src/relevance.ts` + `packages/server/test/relevance.test.ts`.

## Next steps (Pass 28)
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (watch for Swarm batch 3 push `>= 04:58:00 EST` and GPU verifier reports!).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired), `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Refill claimable tasks (`swarm.mjs next`) toward `16–18` once `open` drops below `~16` (next vetted P0 candidates: word filter `V-NET-056` in `packages/shared/src/net/names.ts` + `names.test.ts`; single-player pause + online idle-away/remove `V-GAME-041`; non-reserved campus stand-in signage cleanup `V-EXP-018`; `/healthz` & `/metrics` `V-NET-065` once `T-0011` + `T-0027` finish).

## Decisions & constraints
- **Owner exclusions (`DECISIONS.md` 2026-12-07, Ojas)**:
  - **Room-kit (`tools/plans/`, `src/campus/roomkit/`)**: Ojas's local agents own it (`T-0015` retired).
  - Reserved files off-limits until Ojas removes the note in `DECISIONS.md`: `wang.js`, `lilly.js`, `airport-niswonger.js`, `airport-hangars.js`, `birck.js`, their `lib/` interiors, listed exterior polish hotspots, and `tools/cpu-check.mjs`.
  - KTX2 stays opt-in. No Blender anywhere.
- **`audio.js` golden-trace gotcha**: Never edit `xE` / `ey()` in `packages/saltline/src/game/audio.js` (`golden-traces.mjs` & `determinism.test.ts`).
