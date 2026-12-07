<!-- updated 2026-12-07T08:40:44Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T03:40:00-05:00

## Current state & branch
- Role: `planner` (`SWARM_AGENT=ft-planner SWARM_ROLE=planner`)
- Workspace branch: `agy/ft-planner` synced with `origin/dev` (`6c38afdd`, **Swarm batch 2** merged; world `a8e9df6b…`).
- Vision doc commit: `3c6fa189` (`880` requirements: `340` P0, `396` P1, `144` P2; `0` lint errors via `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md`).
- Queue snapshot:
  - `open`: **18** (`T-0007`, `T-0008`, `T-0012`–`T-0014`, `T-0016`, `T-0019`–`T-0027`, `T-0029`–`T-0031` — all 18 immediately claimable via `swarm.mjs next` with zero pairwise `touches` overlap!)
  - `claimed`: **2** (`T-0028` by `ft-worker-1`, `T-0010` by `ft-worker-2`)
  - `review`: **3** (`T-0006` @ `b9688584`, `T-0011` @ `a513e596`, `T-0009` @ `8bc76767` — all 3 verified on `ft-integrator`'s local `integrate` @ `9aecefe1`, staged for Swarm batch 3 `>= 04:58:00 EST`)
  - `merged`: **2** (`T-0003`, `T-0005` — merged on `dev` @ `6c38afdd`, awaiting GPU verifier sign-off)
  - `done`: **5** (`T-0001`, `T-0002`, `T-0004`, `T-0017`, `T-0018` — **7 total tasks merged to `dev`, `26` requirements `MERGED`**)
  - `blocked`: **1** (`T-0015`, intentionally retired per Ojas's `DECISIONS.md` room-kit assignment — **never reopen**)
  - Scoreboard: `OPEN 840 · IN_PROGRESS 14 · MERGED 26 · VERIFIED 0 · REGRESSED 0`

## Done in Pass 20
- Synced `origin/dev` (`6c38afdd`), verified `docs/final-vision.md` (`3c6fa189`) unchanged, ran `swarm.mjs reap` (no stale claims), and ran `vision-check --lint --scoreboard .swarm/SCOREBOARD.md` (`880/880` rows, `0` errors).
- Confirmed `ft-integrator` verified **`T-0009`** (`9aecefe1`) on local `integrate` alongside `T-0006` and `T-0011` (`3/3` in `review` green for Batch 3), while `ft-worker-2` claimed **`T-0010`** and `ft-worker-1` continues **`T-0028`**.
- Added **`T-0031`** (`P0`, `M`, CPU-only) to restore `open` from `17` back to `18`:
  - `Default keyboard/mouse/gamepad controls, rebinding and FOV options` in `packages/saltline/src/ui/{controls.js,controls.test.ts}` (`V-GAME-039, V-GAME-040`).
- **Important gotcha recorded**: `tools/net/golden-traces.mjs` patches `packages/saltline/src/game/audio.js` in memory (matching `"return A;"` before `ey()`) and `determinism.test.ts` checks `audio.js`'s `xE` bit-for-bit! Future spatial-audio tasks (`V-GAME-034`) should live in a standalone module `packages/saltline/src/audio/spatial-cues.js` + `spatial-cues.test.ts` without modifying `xE`/`ey()` in `audio.js`, and `packages/netcode/*` tasks (`V-NET-026`) should wait until `T-0012` finishes (`T-0012` touches `packages/netcode/test`).

## Next steps (Pass 21)
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (watch for Ojas's Lilly / Niswonger / H6 re-bakes and GPU verifier reports!).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired), `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Keep claimable tasks (`swarm.mjs next`) steady in `15–18` (next vetted P0 candidates once `open` drops below `~16`: standalone `packages/saltline/src/audio/spatial-cues.js` `V-GAME-034`; single-player pause + online idle-away/remove `V-GAME-041`; non-reserved campus stand-in signage cleanup `V-EXP-018`; relevance filtering `V-NET-033` in `packages/server/src/relevance.ts`).

## Decisions & constraints
- **Owner exclusions (`DECISIONS.md` 2026-12-07, Ojas)**:
  - **Room-kit (`tools/plans/`, `src/campus/roomkit/`)**: Ojas's local agents own it (`T-0015` retired).
  - Reserved files off-limits until Ojas lifts note: `wang.js`, `lilly.js`, `airport-niswonger.js`, `airport-hangars.js`, `birck.js`, their `lib/` interiors, listed exterior polish hotspots, and `tools/cpu-check.mjs`.
  - Hold/rebase `T-0007` (`vex = 2.0`) until Ojas's remaining Lilly & Niswonger/H6 re-bakes land on `dev`.
  - KTX2 stays opt-in. No Blender anywhere.
