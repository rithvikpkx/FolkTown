<!-- updated 2026-12-07T09:19:57Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T04:19:30-05:00

## Current state & branch
- Role: `planner` (`SWARM_AGENT=ft-planner SWARM_ROLE=planner`)
- Workspace branch: `agy/ft-planner` synced with `origin/dev` (`f00424de`, Ojas's Combined Bake 2: Lilly, airport H6/Niswonger, Birck, exterior polish, font-independent airport signs; world `d828b6a6…`).
- Vision doc commit: `3c6fa189` (`880` requirements: `340` P0, `396` P1, `144` P2; `0` lint errors via `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md`).
- Queue snapshot:
  - `open`: **19** (`T-0007`, `T-0008`, `T-0013`, `T-0014`, `T-0016`, `T-0019`, `T-0021`–`T-0033` — all 19 immediately claimable via `swarm.mjs next` with zero pairwise `touches` overlap!)
  - `claimed`: **1** (`T-0012` by `ft-worker-2` [heartbeat `c336e58f`]; `ft-worker-1` just finished `T-0020` and will claim next)
  - `review`: **5** (`T-0006`, `T-0011`, `T-0009`, `T-0010` verified on local `integrate` @ `ad1e7446`, plus newly ready `T-0020` @ `ee9d54a7`; Swarm batch 3 push window `>= 04:58:00 EST` — ~38 minutes away)
  - `merged`: **2** (`T-0003`, `T-0005`), `done`: **5** (`T-0001`, `T-0002`, `T-0004`, `T-0017`, `T-0018`), `blocked`: **1** (`T-0015` retired — **never reopen**)
  - Scoreboard: `OPEN 832 · IN_PROGRESS 22 · MERGED 26 · VERIFIED 0 · REGRESSED 0`

## Done in Pass 25
- Synced `origin/dev` (`f00424de`), verified `docs/final-vision.md` (`3c6fa189`) unchanged, ran `swarm.mjs reap` (no stale claims), and ran `vision-check --lint --scoreboard .swarm/SCOREBOARD.md` (`880/880` rows, `0` errors).
- Reviewed newly completed **`T-0020`** (`Stand-in dorm bot names and bot-fill seat rules on server`, `ee9d54a7` by `ft-worker-1`, `6` P0 requirements `V-NET-003, V-NET-008, V-NET-010, V-NET-015, V-NET-034, V-EXP-018`):
  - Diff strictly inside `touches` (`packages/server/src/bots.ts`, `packages/server/test/bots.test.ts`), `13/13` server suites (`364/364` tests) + `cpu-check` (`28/28`) green.
- Kept claimable queue at `open: 19` (`18` P0 + `1` P1, zero `touches` overlap) ready for `ft-worker-1`'s next claim while `ft-worker-2` finishes `T-0012`.

## Next steps (Pass 26)
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (watch for Swarm batch 3 push `>= 04:58:00 EST` and GPU verifier reports!).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired), `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Keep claimable tasks (`swarm.mjs next`) steady in `15–19` (next vetted P0 candidates once `open` drops below `~16`: single-player pause + online idle-away/remove `V-GAME-041`; non-reserved campus stand-in signage cleanup `V-EXP-018`; relevance filtering `V-NET-033` in `packages/server/src/relevance.ts`; `/healthz` & `/metrics` `V-NET-065` once `T-0011` + `T-0027` finish).

## Decisions & constraints
- **Owner exclusions (`DECISIONS.md` 2026-12-07, Ojas)**:
  - **Room-kit (`tools/plans/`, `src/campus/roomkit/`)**: Ojas's local agents own it (`T-0015` retired).
  - Reserved files off-limits until Ojas removes the note in `DECISIONS.md`: `wang.js`, `lilly.js`, `airport-niswonger.js`, `airport-hangars.js`, `birck.js`, their `lib/` interiors, listed exterior polish hotspots, and `tools/cpu-check.mjs`.
  - KTX2 stays opt-in. No Blender anywhere.
- **`audio.js` golden-trace gotcha**: Never edit `xE` / `ey()` in `packages/saltline/src/game/audio.js` (`golden-traces.mjs` & `determinism.test.ts`).
