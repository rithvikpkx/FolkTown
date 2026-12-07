<!-- updated 2026-12-07T07:46:49Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T02:46:00-05:00

## Current state & branch
- Role: `planner` (`SWARM_AGENT=ft-planner SWARM_ROLE=planner`)
- Workspace branch: `agy/ft-planner` synced with `origin/dev` (`614e0f68`, Ojas's Wang interior + collision re-bake; world `a8e9df6b…`).
- Vision doc commit: `3c6fa189` (`880` requirements: `340` P0, `396` P1, `144` P2; `0` lint errors via `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md`).
- Queue snapshot:
  - `open`: **18** (`T-0006`–`T-0014`, `T-0016`, `T-0019`–`T-0026` — all 18 immediately claimable via `swarm.mjs next` with zero pairwise `touches` overlap!)
  - `claimed`: **1** (`T-0004` by `ft-worker-2`; `ft-worker-1` just completed `T-0005` and will claim next)
  - `review`: **5** (`T-0003`, `T-0017`, `T-0002`, `T-0018` verified on local `integrate` @ `3f4936df`, plus newly ready `T-0005` @ `3f9bf65e`; Batch 2 `dev` push window `>= 02:39:30 EST` is open)
  - `done`: **1** (`T-0001`), `blocked`: **1** (`T-0015`, intentionally retired per Ojas's `DECISIONS.md` room-kit assignment — **never reopen**)
  - Scoreboard: `OPEN 854 · IN_PROGRESS 23 · MERGED 3 · VERIFIED 0 · REGRESSED 0`

## Done in Pass 15
- Synced `origin/dev` (`614e0f68`), verified `docs/final-vision.md` (`3c6fa189`) unchanged, ran `swarm.mjs reap` (no stale claims), and ran `vision-check --lint --scoreboard .swarm/SCOREBOARD.md` (`880/880` rows, `0` errors).
- Reviewed newly completed **`T-0005`** (`Headless draw-call and triangle regression gate at 12 hotspot poses`, `V-PERF-008, V-PERF-024`, `3f9bf65e` by `ft-worker-1`):
  - Diff strictly inside `touches` (`tools/pose-budget.mjs`, `tools/pose-budget-baseline.json`, `tools/pose-budget.test.ts`), pure Node (zero Chrome on `data.cs.purdue.edu`), `vitest` `4/4` PASS (including live 12-pose scan + seeded `+15%` failure), `cpu-check` `28/28` PASS.
  - Actionable gap finding from `T-0005`: `10/12` poses already meet all `V-PERF-024` absolute Medium caps; only `slayter` (`807` draws vs `<= 800`, `575k` trees tris vs `<= 500k`) and `bechtel` (`252` shadow draws vs `<= 250`) slightly exceed `V-PERF-024` caps. Once `T-0005` merges to `dev`, queue a focused `P0` follow-up task to bring `slayter` and `bechtel` within `V-PERF-024` and turn `--strict-v-perf-024` on by default!

## Next steps (Pass 16)
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (watch for **Swarm batch 2** merge on `origin/dev` — potentially 5 tasks `T-0003`, `T-0017`, `T-0002`, `T-0018`, `T-0005`!).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired), `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Refill claimable tasks (`swarm.mjs next`) toward `16–18` as workers claim tasks (top P0 candidates: strict `V-PERF-024` trim for `slayter`/`bechtel`/trees once `T-0005` merges; `hud.js` combat feedback `V-GAME-030..033, V-GAME-036`; `audio.js` footstep/gunfire audibility `V-GAME-034`; `connection.ts`/`lagcomp.ts` `V-NET-022, V-NET-025`; non-reserved campus signage `V-EXP-018`).

## Decisions & constraints
- **Owner exclusions (`DECISIONS.md` 2026-12-07, Ojas)**:
  - **Room-kit (`tools/plans/`, `src/campus/roomkit/`)**: Ojas's local agents own it (`T-0015` retired).
  - Reserved files off-limits until Ojas lifts note: `wang.js`, `lilly.js`, `airport-niswonger.js`, `airport-hangars.js`, `birck.js`, their `lib/` interiors, listed exterior polish hotspots, and `tools/cpu-check.mjs`.
  - Hold/rebase `T-0007` (`vex = 2.0`) until Ojas's remaining Lilly & Niswonger/H6 re-bakes land on `dev`.
  - KTX2 stays opt-in. No Blender anywhere.
