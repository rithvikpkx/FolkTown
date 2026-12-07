<!-- updated 2026-12-07T08:55:38Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T03:55:00-05:00

## Current state & branch
- Role: `planner` (`SWARM_AGENT=ft-planner SWARM_ROLE=planner`)
- Workspace branch: `agy/ft-planner` synced with `origin/dev` (`6c38afdd`, **Swarm batch 2** merged; world `a8e9df6b…`).
- Vision doc commit: `3c6fa189` (`880` requirements: `340` P0, `396` P1, `144` P2; `0` lint errors via `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md`).
- Queue snapshot:
  - `open`: **18** (`T-0007`, `T-0008`, `T-0012`–`T-0014`, `T-0016`, `T-0019`–`T-0027`, `T-0029`–`T-0031` — all 18 immediately claimable via `swarm.mjs next` with zero pairwise `touches` overlap!)
  - `claimed`: **0** (both workers just finished `T-0028` and `T-0010` and will claim next on wakeup)
  - `review`: **5** (`T-0006` @ `b9688584`, `T-0011` @ `a513e596`, `T-0009` @ `8bc76767` verified on local `integrate` @ `9aecefe1`, plus newly ready `T-0028` @ `b79490bb` and `T-0010` @ `a6ca55d2`; Swarm batch 3 push window `>= 04:58:00 EST`)
  - `merged`: **2** (`T-0003`, `T-0005` — merged on `dev` @ `6c38afdd`, awaiting GPU verifier sign-off)
  - `done`: **5** (`T-0001`, `T-0002`, `T-0004`, `T-0017`, `T-0018` — **7 total tasks merged to `dev`, `26` requirements `MERGED`**)
  - `blocked`: **1** (`T-0015`, intentionally retired per Ojas's `DECISIONS.md` room-kit assignment — **never reopen**)
  - Scoreboard: `OPEN 840 · IN_PROGRESS 14 · MERGED 26 · VERIFIED 0 · REGRESSED 0`

## Done in Pass 22
- Synced `origin/dev` (`6c38afdd`), verified `docs/final-vision.md` (`3c6fa189`) unchanged, ran `swarm.mjs reap` (no stale claims), and ran `vision-check --lint --scoreboard .swarm/SCOREBOARD.md` (`880/880` rows, `0` errors).
- Reviewed newly completed **`T-0028`** (`Bring all 12 hotspot poses under strict V-PERF-024 Medium caps`, `b79490bb` by `ft-worker-1`, `V-PERF-024`):
  - Diff strictly inside `touches` (`vegetation.js`, `slayter.js`, `bechtel.js`, `tools/pose-budget*`); all **12/12** poses now pass `--strict-v-perf-024` (`slayter` `807 -> 781` draws & `trees` `575k -> 267k` tris; `bechtel` `252 -> 223` shadow draws), `collision-bake-node.mjs --check` PASS (`a8e9df6b` unchanged), `cpu-check` `28/28` PASS.
- Reviewed newly completed **`T-0010`** (`Data-driven 7-mode registry and 11-arena definitions`, `a6ca55d2` by `ft-worker-2`, `V-MODE-001, V-MODE-002, V-MODE-004, V-EXP-002`):
  - Diff strictly inside `touches` (`data/modes.json`, `packages/sim/src/saltline/modes-data.ts`, `packages/sim/test/saltline/modes-data.test.ts`), `6/6` acceptance tests + `forbidden-imports` `3/3` + `compliance-scan` PASS.
- Kept claimable queue at `open: 18` (`17` P0 + `1` P1, zero `touches` overlap) ready for both workers' next claims.

## Next steps (Pass 23)
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (watch for Ojas's Lilly / Niswonger / H6 re-bakes and GPU verifier reports!).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired), `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Refill claimable tasks (`swarm.mjs next`) back toward `18` after both workers claim tasks (`18 -> 16`):
   - Top P0 candidates: standalone `packages/saltline/src/audio/spatial-cues.js` (`V-GAME-034`); single-player pause + online idle-away/remove (`V-GAME-041`); non-reserved campus stand-in signage cleanup (`V-EXP-018`); server entity relevance filtering (`V-NET-033` in `packages/server/src/relevance.ts`); S&D / Battle Royale / Last Stand P0 mode logic (`V-MODE-005..009`) once `T-0010` merges.

## Decisions & constraints
- **Owner exclusions (`DECISIONS.md` 2026-12-07, Ojas)**:
  - **Room-kit (`tools/plans/`, `src/campus/roomkit/`)**: Ojas's local agents own it (`T-0015` retired).
  - Reserved files off-limits until Ojas lifts note: `wang.js`, `lilly.js`, `airport-niswonger.js`, `airport-hangars.js`, `birck.js`, their `lib/` interiors, listed exterior polish hotspots, and `tools/cpu-check.mjs`.
  - Hold/rebase `T-0007` (`vex = 2.0`) until Ojas's remaining Lilly & Niswonger/H6 re-bakes land on `dev`.
  - KTX2 stays opt-in. No Blender anywhere.
- **`audio.js` golden-trace gotcha**: `tools/net/golden-traces.mjs` patches `packages/saltline/src/game/audio.js` in memory (`"return A;"` before `ey()`) and `determinism.test.ts` checks `xE` bit-for-bit; put new spatial-audio helpers in `packages/saltline/src/audio/` rather than editing `xE` in `audio.js`.
