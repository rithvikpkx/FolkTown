<!-- updated 2026-12-07T11:12:29Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T06:09:30-05:00

## Current state & branch
- Role: `planner` (`SWARM_AGENT=ft-planner SWARM_ROLE=planner`)
- Workspace branch: `agy/ft-planner` synced with `origin/dev` (`3a9d1f95`, Ojas's **Third Combined Bake**: PMU, Hicks, Hillenbrand, Wang, Math & acad-eng plan-based interiors, Lilly/MSEE/DSAI/airport perf, `tex-share`, `V-INT-025` interior dispose, and `tools/hifi/interior-budget.mjs`; **world `05370158…`**).
- Vision doc commit: `3c6fa189` (`880` requirements: `340` P0, `396` P1, `144` P2; `0` lint errors via `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md`).
- Queue snapshot:
  - `open`: **17** (`16` P0 + `1` P1: `T-0007`, `T-0008`, `T-0013`, `T-0014`, `T-0019`, `T-0021`, `T-0024`, `T-0029`, `T-0031`, `T-0033`–`T-0034`, `T-0036`–`T-0037`, `T-0039`–`T-0042` — all 17 immediately claimable via `swarm.mjs next` with zero pairwise `touches` overlap across `open`, `claimed`, and `review`!)
  - `claimed`: **2** (`T-0027` by `ft-worker-1`, `T-0030` by `ft-worker-2`)
  - `review`: **15** (`T-0006`, `T-0009`, `T-0010`, `T-0011`, `T-0012`, `T-0016`, `T-0020`, `T-0022`, `T-0023`, `T-0025`, `T-0026`, `T-0028` v2, `T-0032`, `T-0035`, `T-0038` — verified zero file overlap with Ojas's Third Combined Bake `3a9d1f95`!)
  - `merged`: **2** (`T-0003`, `T-0005`), `done`: **5** (`T-0001`, `T-0002`, `T-0004`, `T-0017`, `T-0018`), `blocked`: **1** (`T-0015` retired — **never reopen**)
  - Scoreboard: `OPEN 809 · IN_PROGRESS 45 · MERGED 26 · VERIFIED 0 · REGRESSED 0`

## Done in Pass 35
- Synced **`origin/dev` (`3a9d1f95`, Ojas's Third Combined Bake, world `05370158…`)** into `agy/ft-planner`, verified `docs/final-vision.md` (`3c6fa189`) unchanged, ran `swarm.mjs reap` (no stale claims), and ran `vision-check --lint --scoreboard .swarm/SCOREBOARD.md` (`880/880` rows, `0` errors).
- Audited `3a9d1f95` file diff against all `open`, `claimed`, and `review` tasks:
  - **0/15** `review` tasks touch any file changed in `f00424de..3a9d1f95`, and `world 05370158` (`60,849` boxes) preserves the exact 8 collider surface strings (`concrete`, `wood`, `metal`, `brick`, `stone`, `plaster`, `fabric`, `glass`) and tags (`''`, `'fix'`), so `T-0010`, `T-0032`, and `T-0038` apply cleanly!
  - Noted from `docs/alt/HANDOFF.md` that Ojas's local swarm landed `V-INT-025` (`interior-dispose.test.ts`) + `tools/hifi/interior-budget.mjs` and is preparing Bake 4 (`roomkit` pilot & batches + more hero interiors) — continuing strict non-interference with Ojas's roomkit and interior lanes.
- Audited newly completed **`T-0026`** (`1be9cad2` by `ft-worker-1`: Normal/Hard/Brutal presets, 2/3/4 firing token caps, 45m/15m hearing radii, 31-bot FFA physical-hit trace, strictly within `touches` -> **`review: 15`**), and observed `ft-worker-2` claiming `T-0030` + `ft-worker-1` claiming `T-0027` (`IN_PROGRESS: 45`).
- Probed campus `navFor(world)` on `05370158` (all 7 `V-NPC-002` landmark paths already succeed, while 1.35 km fine-grid A* currently takes `~8.5 ms` vs `<= 3.0 ms` p95 requirement) and queued **`T-0042`** (`P0`, `M`, CPU-only, `V-NPC-002, V-NPC-004`): `Whole-campus nav coverage audit, <=3ms 1.5km paths and bake nav parity` (`packages/sim/src/saltline/nav.ts`, `packages/sim/test/saltline/nav.test.ts`, `tools/net/nav-coverage-audit.mjs`, preserving `Nav.findPath` golden-trace tie-breaks) to keep `open: 17` (`16` P0 + `1` P1).

## Next steps (Pass 36)
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (watch for **Swarm batch 3** — up to 15 tasks! — and/or Ojas's Bake 4 / room-kit pilot landing on `origin/dev`).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired), `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Keep claimable tasks (`swarm.mjs next`) steady in `15–18` (next P0 candidates once `open` drops below `~16` or Batch 3 lands: `V-WPN-002..007` shared weapon handling/reload/spread/recoil/optics once `T-0009` merges; `V-NET-026` hit confirmation in `packages/netcode/src/client.ts` once `T-0012` merges; `V-MODE-003, V-MODE-005..009` P0 mode phases & rules once `T-0010` merges; `V-UI-001, V-UI-002, V-UI-005, V-UI-006, V-UI-011` P0 UI state & settings foundations).

## Decisions & constraints
- **Owner decisions (`DECISIONS.md` 2026-12-07, Ojas)**:
  - **No pattern-based kills, ever**: never run `pkill`, `killall`, or `pgrep | xargs kill`; kill only an explicit PID started by your own job after `ps -p <pid> -o command`.
  - **Room-kit (`tools/plans/`, `src/campus/roomkit/`)**: Ojas's local agents own the generator & pilot (`T-0015` retired); generated/minor buildings use LIGHT review; hero interiors keep full review.
  - Reserved files off-limits until Ojas removes the note in `DECISIONS.md` (plus Bake 3 active interior files: `wang`, `lilly`, `airport-*`, `birck`, `union`, `hicks`, `hillenbrand`, `math`, `cl50`, `krannert`, `lawson`, `rawls`, `bhee`, `dsai`, `msee`, `lambert`, listed exterior polish hotspots, and `tools/cpu-check.mjs`).
  - KTX2 stays opt-in. No Blender anywhere.
- **`audio.js` golden-trace gotcha**: Never edit `xE` / `ey()` in `packages/saltline/src/game/audio.js` (`golden-traces.mjs` & `determinism.test.ts`).
