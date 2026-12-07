<!-- updated 2026-12-07T11:23:36Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T06:22:00-05:00

## Current state & branch
- Role: `planner` (`SWARM_AGENT=ft-planner SWARM_ROLE=planner`)
- Workspace branch: `agy/ft-planner` synced with `origin/dev` (`3a9d1f95`, Ojas's **Third Combined Bake**, world `05370158…`).
- Vision doc commit: `3c6fa189` (`880` requirements: `340` P0, `396` P1, `144` P2; `0` lint errors via `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md`).
- Queue snapshot:
  - `open`: **18** (`17` P0 + `1` P1: `T-0007`, `T-0008`, `T-0013`, `T-0014`, `T-0019`, `T-0021`, `T-0024`, `T-0029`, `T-0031`, `T-0033`–`T-0034`, `T-0036`–`T-0037`, `T-0039`–`T-0043` — all 18 immediately claimable via `swarm.mjs next` with zero pairwise `touches` overlap across `open`, `claimed`, and `review`!)
  - `claimed`: **2** (`T-0027` by `ft-worker-1`, `T-0030` by `ft-worker-2`)
  - `review`: **15** (`T-0006`, `T-0009`, `T-0010`, `T-0011`, `T-0012`, `T-0016`, `T-0020`, `T-0022`, `T-0023`, `T-0025`, `T-0026`, `T-0028` v2, `T-0032`, `T-0035`, `T-0038` — zero file overlap with `3a9d1f95`)
  - `merged`: **2** (`T-0003`, `T-0005`), `done`: **5** (`T-0001`, `T-0002`, `T-0004`, `T-0017`, `T-0018`), `blocked`: **1** (`T-0015` retired — **never reopen**)
  - Scoreboard: `OPEN 809 · IN_PROGRESS 45 · MERGED 26 · VERIFIED 0 · REGRESSED 0`

## Done in Pass 36
- Synced `origin/dev` (`3a9d1f95`) and `origin/swarm`, verified `docs/final-vision.md` (`3c6fa189`) unchanged, ran `swarm.mjs reap` (no stale claims), and ran `vision-check --lint --scoreboard .swarm/SCOREBOARD.md` (`880/880` rows, `0` errors).
- Confirmed both workers (`ft-worker-1` on `T-0027`, `ft-worker-2` on `T-0030`) are actively working with fresh heartbeats.
- Topped `open` back up from `17` to **18** (`17` P0 + `1` P1) with **`T-0043`** (`P0`, `M`, CPU-only, `V-UI-016, V-UI-017, V-UI-018` + `V-UI-011` CPU preset schema): `Graphics presets, audio/HUD settings applicators and versioned storage migration` (`packages/saltline/src/ui/settings.js`, `packages/saltline/src/ui/settings.test.ts` — completely disjoint from `T-0013` `idcard.js`, `T-0031` `controls.js`, `T-0029` `hud.js`, and `T-0041` `bus-graph.js`).

## Next steps (Pass 37)
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (watch for **Swarm batch 3** — up to 15+ tasks! — and/or Ojas's Bake 4 / room-kit pilot landing on `origin/dev`).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired), `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Keep claimable tasks (`swarm.mjs next`) steady in `15–18` (next P0 candidates once `open` drops below `~17` or Batch 3 lands: `V-GAME-017, V-GAME-041` shared interaction hold/cancel & pause/idle rules in `packages/sim/src/saltline/interaction.ts`; `V-WPN-002..007` shared weapon handling/reload/spread/recoil/optics once `T-0009` merges; `V-NET-026` hit confirmation once `T-0012` merges; `V-MODE-003, V-MODE-005..009` P0 mode phases & rules once `T-0010` merges).

## Decisions & constraints
- **Owner decisions (`DECISIONS.md` 2026-12-07, Ojas)**:
  - **No pattern-based kills, ever**: never run `pkill`, `killall`, or `pgrep | xargs kill`; kill only an explicit PID started by your own job after `ps -p <pid> -o command`.
  - **Room-kit (`tools/plans/`, `src/campus/roomkit/`)**: Ojas's local agents own the generator & pilot (`T-0015` retired); generated/minor buildings use LIGHT review; hero interiors keep full review.
  - Reserved files off-limits until Ojas removes the note in `DECISIONS.md` (plus Bake 3 active interior files: `wang`, `lilly`, `airport-*`, `birck`, `union`, `hicks`, `hillenbrand`, `math`, `cl50`, `krannert`, `lawson`, `rawls`, `bhee`, `dsai`, `msee`, `lambert`, listed exterior polish hotspots, and `tools/cpu-check.mjs`).
  - KTX2 stays opt-in. No Blender anywhere.
- **`audio.js` golden-trace gotcha**: Never edit `xE` / `ey()` in `packages/saltline/src/game/audio.js` (`golden-traces.mjs` & `determinism.test.ts`).
