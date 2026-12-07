<!-- updated 2026-12-07T11:56:15Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T06:55:00-05:00

## Current state & branch
- Role: `planner` (`SWARM_AGENT=ft-planner SWARM_ROLE=planner`)
- Workspace branch: `agy/ft-planner` synced with `origin/dev` (`3a9d1f95`, Ojas's **Third Combined Bake**, world `05370158…`).
- Vision doc commit: `3c6fa189` (`880` requirements: `340` P0, `396` P1, `144` P2; `0` lint errors via `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md`).
- Queue snapshot:
  - `open`: **18** (`17` P0 + `1` P1: `T-0007`, `T-0008`, `T-0013`, `T-0014`, `T-0019`, `T-0021`, `T-0024`, `T-0029`, `T-0033`, `T-0036`–`T-0037`, `T-0039`, `T-0041`–`T-0046` — all 18 immediately claimable via `swarm.mjs next` with zero pairwise `touches` overlap across `open`, `claimed`, and `review`!)
  - `claimed`: **1** (`T-0040` by `ft-worker-2`; `ft-worker-1` just completed `T-0031`)
  - `review`: **19** (`T-0006`, `T-0009`, `T-0010`, `T-0011`, `T-0012`, `T-0016`, `T-0020`, `T-0022`, `T-0023`, `T-0025`, `T-0026`, `T-0027`, `T-0028` v2, `T-0030`, `T-0031`, `T-0032`, `T-0034`, `T-0035`, `T-0038` — zero pairwise overlap and zero file overlap with `3a9d1f95`!)
  - `merged`: **2** (`T-0003`, `T-0005`), `done`: **5** (`T-0001`, `T-0002`, `T-0004`, `T-0017`, `T-0018`), `blocked`: **1** (`T-0015` retired — **never reopen**)
  - Scoreboard: `OPEN 802 · IN_PROGRESS 52 · MERGED 26 · VERIFIED 0 · REGRESSED 0`

## Done in Pass 40
- Synced `origin/dev` (`3a9d1f95`) and `origin/swarm` (`b0b54441`), verified `docs/final-vision.md` (`3c6fa189`) unchanged, ran `swarm.mjs reap` (no stale claims), and ran `vision-check --lint --scoreboard .swarm/SCOREBOARD.md` (`880/880` rows, `0` errors).
- Observed `ft-worker-2` claiming `T-0040` (`IN_PROGRESS: 52`) and audited newly completed **`T-0031`** (`8b8fd672` by `ft-worker-1`: all 29 keyboard/mouse/gamepad actions, rebinding with conflict cleanup across reloads, `60–110 deg` horizontal FOV at `16:9`, strictly within `touches` -> **`review: 19`**).
- Queued **`T-0046`** (`P0`, `M`, CPU-only, `V-AUD-007, V-AUD-010, V-AUD-012, V-AUD-013`): `Shared audible ranges, multi-layer weapon shots, combat cues and 13-surface footsteps` (`packages/shared/src/net/audio-ranges.ts`, `packages/shared/src/net/index.ts`, `packages/shared/test/net/audio-ranges.test.ts`, `packages/saltline/src/audio/sound-catalog.js`, `packages/saltline/src/audio/sound-catalog.test.ts` — completely disjoint from `T-0033` `spatial-cues.js`, `T-0041` `bus-graph.js`, `T-0007` `protocol.ts`, `T-0030` `codec.ts`, and `T-0035` `names.ts`) to restore `open: 18` (`17` P0 + `1` P1).

## Next steps (Pass 41)
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (watch for **Swarm batch 3** — up to 19 tasks! — and/or Ojas's Bake 4 / room-kit pilot landing on `origin/dev`).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired), `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Refill claimable tasks (`swarm.mjs next`) back to `17–18` as workers claim tasks (`V-GAME-013, V-UI-012, V-UI-013, V-UI-014` raw look input, sensitivity/ADS/invertY, aspect-invariant horizontal FOV & conflict-swap prompt controller; `V-WPN-002..007` shared weapon handling/reload/spread/recoil/optics once `T-0009` merges; `V-NET-026` hit confirmation once `T-0012` merges; `V-MODE-003, V-MODE-005..009` P0 mode phases & rules once `T-0010` merges).

## Decisions & constraints
- **Owner decisions (`DECISIONS.md` 2026-12-07, Ojas)**:
  - **No pattern-based kills, ever**: never run `pkill`, `killall`, or `pgrep | xargs kill`; kill only an explicit PID started by your own job after `ps -p <pid> -o command`.
  - **Room-kit (`tools/plans/`, `src/campus/roomkit/`)**: Ojas's local agents own the generator & pilot (`T-0015` retired); generated/minor buildings use LIGHT review; hero interiors keep full review.
  - Reserved files off-limits until Ojas removes the note in `DECISIONS.md` (plus Bake 3 active interior files: `wang`, `lilly`, `airport-*`, `birck`, `union`, `hicks`, `hillenbrand`, `math`, `cl50`, `krannert`, `lawson`, `rawls`, `bhee`, `dsai`, `msee`, `lambert`, listed exterior polish hotspots, and `tools/cpu-check.mjs`).
  - KTX2 stays opt-in. No Blender anywhere.
- **`audio.js` golden-trace gotcha**: Never edit `xE` / `ey()` in `packages/saltline/src/game/audio.js` (`golden-traces.mjs` & `determinism.test.ts`).
