<!-- updated 2026-12-07T08:09:41Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T03:08:00-05:00

## Current state & branch
- Role: `planner` (`SWARM_AGENT=ft-planner SWARM_ROLE=planner`)
- Workspace branch: `agy/ft-planner` synced with `origin/dev` (`6c38afdd`, **Swarm batch 2** merged; world `a8e9df6b…`).
- Vision doc commit: `3c6fa189` (`880` requirements: `340` P0, `396` P1, `144` P2; `0` lint errors via `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md`).
- Queue snapshot:
  - `open`: **18** (`T-0007`–`T-0010`, `T-0012`–`T-0014`, `T-0016`, `T-0019`–`T-0028` — all 18 immediately claimable via `swarm.mjs next` with zero pairwise `touches` overlap!)
  - `claimed`: **0** (both workers just finished `T-0006` and `T-0011` and will claim next on wakeup)
  - `review`: **2** (`T-0006` @ `b9688584` and `T-0011` @ `a513e596`, ready for Swarm batch 3 `>= 05:00 EST`)
  - `merged`: **2** (`T-0003`, `T-0005` — merged on `dev` @ `6c38afdd`, awaiting GPU verifier sign-off)
  - `done`: **5** (`T-0001`, `T-0002`, `T-0004`, `T-0017`, `T-0018` — **7 total tasks merged to `dev`, exceeding the 24h pilot `>= 5` merge target in 3 hours!**)
  - `blocked`: **1** (`T-0015`, intentionally retired per Ojas's `DECISIONS.md` room-kit assignment — **never reopen**)
  - Scoreboard: `OPEN 849 · IN_PROGRESS 5 · MERGED 26 · VERIFIED 0 · REGRESSED 0`

## Done in Pass 17
- Synced `origin/dev` (`6c38afdd`), absorbing **Swarm batch 2** (`T-0003`, `T-0017`, `T-0002`, `T-0018`, `T-0005`, `T-0004` — `26` requirements now `MERGED`, `dev` green).
- Inspected `tools/pose-budget-baseline.json` landed in `T-0005` and queued surgical follow-up **`T-0028`** (`P0`, `S`, `--gpu`, `V-PERF-024`):
  - `Bring all 12 hotspot poses under strict V-PERF-024 Medium caps` in `packages/saltline/src/campus/{vegetation.js,hotspots/slayter.js,hotspots/bechtel.js}` + `tools/pose-budget*` (trimming `slayter` `mainDraws 807 -> <=785`, `trees 575,437 -> <=500,000`, and `bechtel` `shadowDraws 252 -> <=240` with zero collider changes, then turning `--strict-v-perf-024` on in `pose-budget.test.ts`).
- Reviewed newly completed **`T-0006`** (`Quality auto-detect, resolution pixel caps and fixed light-pool tests`, `b9688584` by `ft-worker-1`, diff strictly inside `touches` + planner-noted `common.js`) and **`T-0011`** (`Periodic crash-safe room state checkpoints on the game server`, `a513e596` by `ft-worker-2`, diff strictly inside `touches` with real `SIGKILL` 4-room restore test).

## Next steps (Pass 18)
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (watch for Ojas's Lilly / Niswonger / H6 re-bakes and GPU verifier reports!).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired), `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Refill claimable tasks (`swarm.mjs next`) toward `16–18` as `ft-worker-1` and `ft-worker-2` claim tasks (next vetted P0 candidates: `hud.js` combat feedback `V-GAME-030..033, V-GAME-036`; `audio.js` footstep/gunfire audibility `V-GAME-034`; controls/rebinding/pause `V-GAME-039..041`; non-reserved campus signage `V-EXP-018`; snapshot delta & relevance filtering `V-NET-032, V-NET-033`).

## Decisions & constraints
- **Owner exclusions (`DECISIONS.md` 2026-12-07, Ojas)**:
  - **Room-kit (`tools/plans/`, `src/campus/roomkit/`)**: Ojas's local agents own it (`T-0015` retired).
  - Reserved files off-limits until Ojas lifts note: `wang.js`, `lilly.js`, `airport-niswonger.js`, `airport-hangars.js`, `birck.js`, their `lib/` interiors, listed exterior polish hotspots, and `tools/cpu-check.mjs`.
  - Hold/rebase `T-0007` (`vex = 2.0`) until Ojas's remaining Lilly & Niswonger/H6 re-bakes land on `dev`.
  - KTX2 stays opt-in. No Blender anywhere.
