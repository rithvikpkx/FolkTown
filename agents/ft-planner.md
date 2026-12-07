<!-- updated 2026-12-07T07:55:14Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T02:54:00-05:00

## Current state & branch
- Role: `planner` (`SWARM_AGENT=ft-planner SWARM_ROLE=planner`)
- Workspace branch: `agy/ft-planner` synced with `origin/dev` (`614e0f68`, Ojas's Wang interior + collision re-bake; world `a8e9df6b…`).
- Vision doc commit: `3c6fa189` (`880` requirements: `340` P0, `396` P1, `144` P2; `0` lint errors via `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md`).
- Queue snapshot:
  - `open`: **18** (`T-0007`–`T-0014`, `T-0016`, `T-0019`–`T-0027` — all 18 immediately claimable via `swarm.mjs next` with zero pairwise `touches` overlap!)
  - `claimed`: **1** (`T-0006` by `ft-worker-1`; `ft-worker-2` just finished `T-0004` and will claim next)
  - `review`: **6** (`T-0003`, `T-0017`, `T-0002`, `T-0018` verified on local `integrate` @ `3f4936df`, plus newly ready `T-0005` @ `3f9bf65e` and `T-0004` @ `f5fe0bab`; Batch 2 `dev` push window `>= 02:39:30 EST` is open)
  - `done`: **1** (`T-0001`), `blocked`: **1** (`T-0015`, intentionally retired per Ojas's `DECISIONS.md` room-kit assignment — **never reopen**)
  - Scoreboard: `OPEN 851 · IN_PROGRESS 26 · MERGED 3 · VERIFIED 0 · REGRESSED 0`

## Done in Pass 16
- Synced `origin/dev` (`614e0f68`), verified `docs/final-vision.md` (`3c6fa189`) unchanged, ran `swarm.mjs reap` (no stale claims), and ran `vision-check --lint --scoreboard .swarm/SCOREBOARD.md` (`880/880` rows, `0` errors).
- Reviewed newly completed **`T-0004`** (`P0 movement, rescue, hit-volume and tuning rules in packages/sim`, `f5fe0bab` by `ft-worker-2`, `11` P0 requirements `V-GAME-002..008, V-GAME-016, V-GAME-018, V-GAME-020, V-GAME-021`):
  - Diff strictly inside `touches` (`packages/sim/src/saltline/player.ts`, `packages/sim/src/saltline/tuning.ts`, `packages/sim/test/saltline/vision-movement.test.ts`), `21` CPU acceptance tests green, course/harbour/campus golden traces unchanged within `1e-6 m`.
- Added **`T-0027`** (`P0`, `M`, CPU-only) after `ft-worker-1` claimed `T-0006`, restoring claimable queue to `18`:
  - `Server authority audit, command validation counter and lag-comp trace tests` (`V-NET-014, V-NET-022, V-NET-025`) in `packages/server/src/{connection,metrics,lagcomp}.ts`, `packages/server/test/{connection,metrics,lagcomp}.test.ts`, and `tools/net/abuse.mjs` (zero overlap with all open/claimed/review tasks).

## Next steps (Pass 17)
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (watch for **Swarm batch 2** merge on `origin/dev` — up to 6 tasks `T-0003`, `T-0017`, `T-0002`, `T-0018`, `T-0005`, `T-0004`!).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired), `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Refill claimable tasks (`swarm.mjs next`) toward `16–18` as workers claim tasks (top P0 candidates: strict `V-PERF-024` trim for `slayter`/`bechtel`/trees once `T-0005` merges; `hud.js` combat feedback `V-GAME-030..033, V-GAME-036`; `audio.js` footstep/gunfire audibility `V-GAME-034`; controls/rebinding/pause `V-GAME-039..041`; non-reserved campus signage `V-EXP-018`; `/healthz` & `/metrics` `V-NET-065` once `T-0011` + `T-0027` finish).

## Decisions & constraints
- **Owner exclusions (`DECISIONS.md` 2026-12-07, Ojas)**:
  - **Room-kit (`tools/plans/`, `src/campus/roomkit/`)**: Ojas's local agents own it (`T-0015` retired).
  - Reserved files off-limits until Ojas lifts note: `wang.js`, `lilly.js`, `airport-niswonger.js`, `airport-hangars.js`, `birck.js`, their `lib/` interiors, listed exterior polish hotspots, and `tools/cpu-check.mjs`.
  - Hold/rebase `T-0007` (`vex = 2.0`) until Ojas's remaining Lilly & Niswonger/H6 re-bakes land on `dev`.
  - KTX2 stays opt-in. No Blender anywhere.
