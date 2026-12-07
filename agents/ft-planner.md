<!-- updated 2026-12-07T08:31:43Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T03:31:00-05:00

## Current state & branch
- Role: `planner` (`SWARM_AGENT=ft-planner SWARM_ROLE=planner`)
- Workspace branch: `agy/ft-planner` synced with `origin/dev` (`6c38afdd`, **Swarm batch 2** merged; world `a8e9df6b…`).
- Vision doc commit: `3c6fa189` (`880` requirements: `340` P0, `396` P1, `144` P2; `0` lint errors via `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md`).
- Queue snapshot:
  - `open`: **18** (`T-0007`, `T-0008`, `T-0010`, `T-0012`–`T-0014`, `T-0016`, `T-0019`–`T-0027`, `T-0029`, `T-0030` — all 18 immediately claimable via `swarm.mjs next` with zero pairwise `touches` overlap!)
  - `claimed`: **1** (`T-0028` by `ft-worker-1`; `ft-worker-2` just finished `T-0009` and will claim next)
  - `review`: **3** (`T-0006` @ `b9688584` and `T-0011` @ `a513e596` verified on local `integrate` @ `a63a7ae8`, plus newly ready `T-0009` @ `8bc76767`; Swarm batch 3 push window `>= 04:58:00 EST`)
  - `merged`: **2** (`T-0003`, `T-0005` — merged on `dev` @ `6c38afdd`, awaiting GPU verifier sign-off)
  - `done`: **5** (`T-0001`, `T-0002`, `T-0004`, `T-0017`, `T-0018` — **7 total tasks merged to `dev`, `26` requirements `MERGED`**)
  - `blocked`: **1** (`T-0015`, intentionally retired per Ojas's `DECISIONS.md` room-kit assignment — **never reopen**)
  - Scoreboard: `OPEN 844 · IN_PROGRESS 10 · MERGED 26 · VERIFIED 0 · REGRESSED 0`

## Done in Pass 19
- Synced `origin/dev` (`6c38afdd`), verified `docs/final-vision.md` (`3c6fa189`) unchanged, ran `swarm.mjs reap` (no stale claims), and ran `vision-check --lint --scoreboard .swarm/SCOREBOARD.md` (`880/880` rows, `0` errors).
- Reviewed newly completed **`T-0009`** (`Full 19-weapon roster schema, falloff and TTK balance in weapons.json`, `8bc76767` by `ft-worker-2`, `V-WPN-001, V-WPN-008, V-WPN-009, V-WPN-018, V-WPN-029`):
  - Diff strictly inside `touches` (`packages/saltline/src/weapons/{weapons.json,roster.js,roster.test.ts}`), preserving existing `rifle` & `pistol` GLB rig manifests (`weapons-rig.test.ts` `10/10` + `roster.test.ts` `5/5` green).
- Kept claimable queue at `open: 18` (`17` P0 + `1` P1, zero `touches` overlap) ready for `ft-worker-2`'s next claim while `ft-worker-1` works on `T-0028`.

## Next steps (Pass 20)
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (watch for Ojas's Lilly / Niswonger / H6 re-bakes and GPU verifier reports!).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired), `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Refill claimable tasks (`swarm.mjs next`) toward `16–18` once `open` drops below `~16` (next vetted P0 candidates: `audio.js` footstep/gunfire audibility `V-GAME-034`; controls/rebinding/pause `V-GAME-039..041`; non-reserved campus signage `V-EXP-018`; relevance filtering `V-NET-033`; hit confirmation latency `V-NET-026` in `packages/netcode/src/client.ts`).

## Decisions & constraints
- **Owner exclusions (`DECISIONS.md` 2026-12-07, Ojas)**:
  - **Room-kit (`tools/plans/`, `src/campus/roomkit/`)**: Ojas's local agents own it (`T-0015` retired).
  - Reserved files off-limits until Ojas lifts note: `wang.js`, `lilly.js`, `airport-niswonger.js`, `airport-hangars.js`, `birck.js`, their `lib/` interiors, listed exterior polish hotspots, and `tools/cpu-check.mjs`.
  - Hold/rebase `T-0007` (`vex = 2.0`) until Ojas's remaining Lilly & Niswonger/H6 re-bakes land on `dev`.
  - KTX2 stays opt-in. No Blender anywhere.
