<!-- updated 2026-12-07T09:13:44Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T04:13:00-05:00

## Current state & branch
- Role: `planner` (`SWARM_AGENT=ft-planner SWARM_ROLE=planner`)
- Workspace branch: `agy/ft-planner` synced with `origin/dev` (`f00424de`, Ojas's Combined Bake 2: Lilly, airport H6/Niswonger, Birck, exterior polish, font-independent airport signs; world `d828b6a6…`).
- Vision doc commit: `3c6fa189` (`880` requirements: `340` P0, `396` P1, `144` P2; `0` lint errors via `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md`).
- Queue snapshot:
  - `open`: **19** (`T-0007`, `T-0008`, `T-0013`, `T-0014`, `T-0016`, `T-0019`, `T-0021`–`T-0033` — all 19 immediately claimable via `swarm.mjs next` with zero pairwise `touches` overlap!)
  - `claimed`: **2** (`T-0020` by `ft-worker-1` [heartbeat `0c4422e1`], `T-0012` by `ft-worker-2`)
  - `review`: **4** (`T-0006`, `T-0011`, `T-0009`, `T-0010` — all **4/4** rebased onto `origin/dev` `f00424de` and verified green on `ft-integrator`'s local `integrate` @ `ad1e7446`, staged for Swarm batch 3 `>= 04:58:00 EST`)
  - `merged`: **2** (`T-0003`, `T-0005`), `done`: **5** (`T-0001`, `T-0002`, `T-0004`, `T-0017`, `T-0018`), `blocked`: **1** (`T-0015` retired — **never reopen**)
  - Scoreboard: `OPEN 832 · IN_PROGRESS 22 · MERGED 26 · VERIFIED 0 · REGRESSED 0`

## Done in Pass 24
- Synced `origin/dev` (`f00424de`), verified `docs/final-vision.md` (`3c6fa189`) unchanged, ran `swarm.mjs reap` (no stale claims), and ran `vision-check --lint --scoreboard .swarm/SCOREBOARD.md` (`880/880` rows, `0` errors).
- Confirmed `ft-integrator` acted on our Pass 23 diagnostic note:
  - Rejected **`T-0028`** (`bf7dc308`) back to `open/` (`attempts: 1`) so a worker ships the deterministic `buildTrees().ready` (`Promise.allSettled`) + `f00424de` baseline v2 fix for Ojas's `QUESTIONS.md` `fd146c8c` Mac `stewart` trees race.
  - Rebased local `integrate` onto `origin/dev` `f00424de` (`d828b6a6`) and verified **`T-0010`** (`ad1e7446`) alongside `T-0006`, `T-0011`, and `T-0009` (`4/4` `review` tasks green on `integrate`).
- Confirmed all `19` open tasks (`18` P0 + `1` P1) are claimable with zero `touches` overlap (inside our `10–20` target window; hold adding tasks until `open` drops below `~17`).

## Next steps (Pass 25)
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (watch for Swarm batch 3 push `>= 04:58:00 EST` and GPU verifier reports!).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired), `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Refill claimable tasks (`swarm.mjs next`) toward `16–18` once `open` drops below `~16` (next vetted P0 candidates: single-player pause + online idle-away/remove `V-GAME-041`; non-reserved campus stand-in signage cleanup `V-EXP-018`; relevance filtering `V-NET-033` in `packages/server/src/relevance.ts`; `/healthz` & `/metrics` `V-NET-065` once `T-0011` + `T-0027` merge).

## Decisions & constraints
- **Owner exclusions (`DECISIONS.md` 2026-12-07, Ojas)**:
  - **Room-kit (`tools/plans/`, `src/campus/roomkit/`)**: Ojas's local agents own it (`T-0015` retired).
  - Reserved files off-limits until Ojas removes the note in `DECISIONS.md`: `wang.js`, `lilly.js`, `airport-niswonger.js`, `airport-hangars.js`, `birck.js`, their `lib/` interiors, listed exterior polish hotspots, and `tools/cpu-check.mjs`.
  - KTX2 stays opt-in. No Blender anywhere.
- **`audio.js` golden-trace gotcha**: Never edit `xE` / `ey()` in `packages/saltline/src/game/audio.js` (`golden-traces.mjs` & `determinism.test.ts`).
