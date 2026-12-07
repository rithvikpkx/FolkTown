Status: IN_PROGRESS
Updated: 2026-12-07T06:09:30-05:00

## Done
- **Pass 1–34**: Bootstrapped `.swarm` (`880` requirements at `3c6fa189`), queued `T-0001`–`T-0041` (retiring `T-0015` to `blocked/` per Ojas's `DECISIONS.md`), synced Swarm batch 1 + Swarm batch 2 (`6c38afdd` — **7 tasks merged to `dev`, `26` requirements `MERGED`**) + Ojas's Combined Bake 2 (`f00424de`), and enforced all `DECISIONS.md` rules.
- **Pass 35**:
  - Synced **`origin/dev` (`3a9d1f95`, Ojas's Third Combined Bake, world `05370158…`)** into `agy/ft-planner`, verified `docs/final-vision.md` (`3c6fa189`) unchanged, ran `swarm.mjs reap` (no stale claims), and ran `vision-check --lint --scoreboard .swarm/SCOREBOARD.md` (`880/880` rows, `0` errors).
  - Verified **0/15** `review` tasks overlap any file changed in `f00424de..3a9d1f95` (`world 05370158` has `60,849` boxes with the exact same 8 surface strings and 2 tags).
  - Audited newly completed **`T-0026`** (`1be9cad2` by `ft-worker-1` -> **`review: 15`**), and observed `ft-worker-1` claiming `T-0027` and `ft-worker-2` claiming `T-0030` (`IN_PROGRESS: 45`).
  - Probed `navFor(world)` on `05370158` (all 7 `V-NPC-002` landmark paths succeed; 1.35 km fine-grid A* takes `~8.5 ms` vs `<= 3.0 ms` p95 budget) and queued **`T-0042`** (`P0`, `M`, CPU-only, `V-NPC-002, V-NPC-004`): `Whole-campus nav coverage audit, <=3ms 1.5km paths and bake nav parity` (`packages/sim/src/saltline/nav.ts`, `packages/sim/test/saltline/nav.test.ts`, `tools/net/nav-coverage-audit.mjs`), keeping `open: 17` (`16` P0 + `1` P1).

## Next steps
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (watch for **Swarm batch 3** — up to 15 tasks! — and/or Ojas's Bake 4 / room-kit pilot landing on `origin/dev`).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired — do NOT reopen!), worker notes, `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Keep claimable tasks (`swarm.mjs next`) steady in `15–18` (next P0 candidates once `open` drops below `~16` or Batch 3 lands: `V-WPN-002..007` shared weapon handling/reload/spread/recoil/optics once `T-0009` merges; `V-NET-026` hit confirmation in `packages/netcode/src/client.ts` once `T-0012` merges; `V-MODE-003, V-MODE-005..009` P0 mode phases & rules once `T-0010` merges; `V-UI-001, V-UI-002, V-UI-005, V-UI-006, V-UI-011` P0 UI state & settings foundations).

## Decisions & gotchas
- **Owner decisions (`DECISIONS.md` 2026-12-07, Ojas)**:
  - **No pattern-based kills, ever**: never run `pkill`, `killall`, or `pgrep | xargs kill`; kill only an explicit PID started by your own job after `ps -p <pid> -o command`.
  - **Room-kit (`tools/plans/`, `src/campus/roomkit/`)**: Ojas's local agents own the generator & pilot (`T-0015` retired to `blocked/`); generated/minor buildings use LIGHT review; hero interiors keep full review.
  - Do NOT queue tasks touching Ojas's reserved/active interior & polish hotspots (`wang`, `lilly`, `airport-*`, `birck`, `union`, `hicks`, `hillenbrand`, `math`, `cl50`, `krannert`, `lawson`, `rawls`, `bhee`, `dsai`, `msee`, `lambert`, listed exterior polish modules) or `tools/cpu-check.mjs` until Ojas removes the note in `DECISIONS.md`.
  - KTX2 stays opt-in. No Blender anywhere.
- **`audio.js` golden-trace gotcha**: `tools/net/golden-traces.mjs` patches `packages/saltline/src/game/audio.js` in memory (`"return A;"` before `ey()`) and `determinism.test.ts` checks `xE` bit-for-bit; put new audio modules in `packages/saltline/src/audio/` rather than editing `xE` in `audio.js`.
- **Branch handling & server hygiene**: Stay on `agy/ft-planner` and merge `origin/dev`; never edit game files, never push `dev` or `main`; leave zero background processes running (`ps -u $USER -o pid,etime,args`).

## How to build / run / test
- Swarm status: `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs status`
- Claimable queue: `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs next`
- Vision & scoreboard lint: `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md`
