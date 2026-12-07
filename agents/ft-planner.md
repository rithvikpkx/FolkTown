<!-- updated 2026-12-07T09:25:40Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T04:25:00-05:00

## Current state & branch
- Role: `planner` (`SWARM_AGENT=ft-planner SWARM_ROLE=planner`)
- Workspace branch: `agy/ft-planner` synced with `origin/dev` (`f00424de`, Ojas's Combined Bake 2: Lilly, airport H6/Niswonger, Birck, exterior polish, font-independent airport signs; world `d828b6a6…`).
- Vision doc commit: `3c6fa189` (`880` requirements: `340` P0, `396` P1, `144` P2; `0` lint errors via `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md`).
- Queue snapshot:
  - `open`: **18** (`T-0007`, `T-0008`, `T-0013`, `T-0014`, `T-0016`, `T-0019`, `T-0021`–`T-0027`, `T-0029`–`T-0033` — all 18 immediately claimable via `swarm.mjs next` with zero pairwise `touches` overlap!)
  - `claimed`: **1** (`T-0028` v2 by `ft-worker-1`; `ft-worker-2` just finished `T-0012` and will claim next)
  - `review`: **6** (`T-0006`, `T-0011`, `T-0009`, `T-0010` verified on local `integrate` @ `ad1e7446`, plus `T-0020` @ `ee9d54a7` and newly ready `T-0012` @ `8e7608a8`; Swarm batch 3 push window `>= 04:58:00 EST` — ~33 minutes away)
  - `merged`: **2** (`T-0003`, `T-0005`), `done`: **5** (`T-0001`, `T-0002`, `T-0004`, `T-0017`, `T-0018`), `blocked`: **1** (`T-0015` retired — **never reopen**)
  - Scoreboard: `OPEN 832 · IN_PROGRESS 22 · MERGED 26 · VERIFIED 0 · REGRESSED 0`

## Done in Pass 26
- Synced `origin/dev` (`f00424de`), verified `docs/final-vision.md` (`3c6fa189`) unchanged, ran `swarm.mjs reap` (no stale claims), and ran `vision-check --lint --scoreboard .swarm/SCOREBOARD.md` (`880/880` rows, `0` errors).
- Confirmed `ft-worker-1` claimed **`T-0028`** (`94d3d038`) to implement the deterministic `buildTrees().ready` + `f00424de` baseline v2 fix.
- Reviewed newly completed **`T-0012`** (`Netcode clock and interpolation recovery after network stalls`, `8e7608a8` by `ft-worker-2`, `V-NET-024, V-NET-027` + known gaps 105 & 106):
  - Diff strictly inside `touches` (`packages/netcode/src/{clock,interpolation}.ts`, `packages/netcode/test/{client,clock,interpolation}.test.ts`), `109/109` netcode tests + `5/5` server e2e green (`review: 6`).
- Kept claimable queue at `open: 18` (`17` P0 + `1` P1, zero `touches` overlap) ready for `ft-worker-2`'s next claim.

## Next steps (Pass 27)
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (watch for Swarm batch 3 push `>= 04:58:00 EST` and GPU verifier reports!).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired), `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Refill claimable tasks (`swarm.mjs next`) toward `16–18` once `open` drops below `~16` (next vetted P0 candidates: single-player pause + online idle-away/remove `V-GAME-041`; non-reserved campus stand-in signage cleanup `V-EXP-018`; relevance filtering `V-NET-033` in `packages/server/src/relevance.ts`; `/healthz` & `/metrics` `V-NET-065` once `T-0011` + `T-0027` finish; `V-NET-026` hit confirmation once `T-0012` merges in Batch 3).

## Decisions & constraints
- **Owner exclusions (`DECISIONS.md` 2026-12-07, Ojas)**:
  - **Room-kit (`tools/plans/`, `src/campus/roomkit/`)**: Ojas's local agents own it (`T-0015` retired).
  - Reserved files off-limits until Ojas removes the note in `DECISIONS.md`: `wang.js`, `lilly.js`, `airport-niswonger.js`, `airport-hangars.js`, `birck.js`, their `lib/` interiors, listed exterior polish hotspots, and `tools/cpu-check.mjs`.
  - KTX2 stays opt-in. No Blender anywhere.
- **`audio.js` golden-trace gotcha**: Never edit `xE` / `ey()` in `packages/saltline/src/game/audio.js` (`golden-traces.mjs` & `determinism.test.ts`).
