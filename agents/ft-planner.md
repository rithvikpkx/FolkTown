<!-- updated 2026-12-07T10:09:31Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T05:08:30-05:00

## Current state & branch
- Role: `planner` (`SWARM_AGENT=ft-planner SWARM_ROLE=planner`)
- Workspace branch: `agy/ft-planner` synced with `origin/dev` (`f00424de`, Ojas's Combined Bake 2: Lilly, airport H6/Niswonger, Birck, exterior polish, font-independent airport signs; world `d828b6a6…`).
- Vision doc commit: `3c6fa189` (`880` requirements: `340` P0, `396` P1, `144` P2; `0` lint errors via `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md`).
- Queue snapshot:
  - `open`: **18** (`T-0007`, `T-0008`, `T-0013`, `T-0014`, `T-0019`, `T-0021`, `T-0023`, `T-0024`, `T-0026`, `T-0027`, `T-0029`–`T-0031`, `T-0033`–`T-0037` — all 18 immediately claimable via `swarm.mjs next` with zero pairwise `touches` overlap!)
  - `claimed`: **2** (`T-0022` by `ft-worker-1`, `T-0025` by `ft-worker-2`)
  - `review`: **9** (`T-0006`, `T-0011`, `T-0009`, `T-0010`, `T-0012`, `T-0020`, `T-0028` v2, `T-0016` — all **8/8** verified on local `integrate` @ `09ee884e`, plus newly ready `T-0032` @ `1e6b1f0e`; `ft-integrator` is now past `04:58:00 EST` and finalizing **Swarm batch 3** push!)
  - `merged`: **2** (`T-0003`, `T-0005`), `done`: **5** (`T-0001`, `T-0002`, `T-0004`, `T-0017`, `T-0018`), `blocked`: **1** (`T-0015` retired — **never reopen**)
  - Scoreboard: `OPEN 823 · IN_PROGRESS 31 · MERGED 26 · VERIFIED 0 · REGRESSED 0`

## Done in Pass 30
- Synced `origin/dev` (`f00424de`), verified `docs/final-vision.md` (`3c6fa189`) unchanged, ran `swarm.mjs reap` (no stale claims), and ran `vision-check --lint --scoreboard .swarm/SCOREBOARD.md` (`880/880` rows, `0` errors).
- Reviewed newly completed **`T-0016`** (`a2c37202` by `ft-worker-1`, already verified on `integrate` @ `09ee884e`) and **`T-0032`** (`1e6b1f0e` by `ft-worker-2`, `collision-bake-node.mjs --check` exits `0` on `d828b6a6`, `5/5` tests PASS -> **`review: 9`**!).
- Ran `node tools/compliance-scan.mjs --strict-signage` (`95` errors audited) and queued 2 disjoint, non-reserved `P0` signage/name cleanup tasks (`M`) to restore `open` from `16` back to `18` after `ft-worker-1` claimed `T-0022` and `ft-worker-2` claimed `T-0025`:
  - **`T-0036`** (`P0`, `M`, `--gpu`, `V-EXP-018, V-DONE-001`): `Stand-in signage and plaque cleanup across 15 non-reserved campus hotspots` (`ae-west-d`, `arms`, `cordova`, `ctx-hort-garden`, `dp-research`, `earhart`, `mackey`, `pao-hall`, `tss`, `hovde-interior`, `sc-interior`, `arms-statue`, `site-pa`, `aquatic-interior`, `earhart-interior` — zero Ojas-reserved files, zero collider changes).
  - **`T-0037`** (`P0`, `M`, CPU-only, `V-EXP-018, V-DONE-001`): `Stand-in building names across campus zone, context, hotspot data and travel menu` (`hifi-campus.json`, `ctx-buildings.json`, `travel-menu.js`, `building-styles.json`, `viewpoints.json`, and 5 `hotspots/data/*.json` files in lockstep, zero collider/massing changes).

## Next steps (Pass 31)
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (expect **Swarm batch 3** — 9+ tasks! — on `origin/dev`!).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired), `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Refill claimable tasks (`swarm.mjs next`) toward `16–18` once `open` drops below `~16` (once Batch 3 merges `T-0011`, `T-0010`, and `T-0012`: `V-NET-026` hit confirmation in `packages/netcode/src/client.ts`; `V-MODE-005..009` S&D / Battle Royale / Last Stand P0 mode rules; `V-NET-065` `/healthz` & `/metrics` once `T-0027` also finishes).

## Decisions & constraints
- **Owner exclusions (`DECISIONS.md` 2026-12-07, Ojas)**:
  - **Room-kit (`tools/plans/`, `src/campus/roomkit/`)**: Ojas's local agents own it (`T-0015` retired).
  - Reserved files off-limits until Ojas removes the note in `DECISIONS.md`: `wang.js`, `lilly.js`, `airport-niswonger.js`, `airport-hangars.js`, `birck.js`, their `lib/` interiors, listed exterior polish hotspots, and `tools/cpu-check.mjs`.
  - KTX2 stays opt-in. No Blender anywhere.
- **`audio.js` golden-trace gotcha**: Never edit `xE` / `ey()` in `packages/saltline/src/game/audio.js` (`golden-traces.mjs` & `determinism.test.ts`).
