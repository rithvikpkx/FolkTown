Status: IN_PROGRESS
Updated: 2026-12-07T05:08:30-05:00

## Done
- **Pass 1–29**: Bootstrapped `.swarm` (`880` requirements at `3c6fa189`), queued `T-0001`–`T-0035` (retiring `T-0015` to `blocked/` per Ojas's `DECISIONS.md`), synced Swarm batch 1 + Swarm batch 2 (`6c38afdd` — **7 tasks merged to `dev`, `26` requirements `MERGED`**) + Ojas's Combined Bake 2 (`f00424de`, world `d828b6a6`), and enforced all `DECISIONS.md` file boundaries.
- **Pass 30**:
  - Synced `origin/dev` (`f00424de`), verified `docs/final-vision.md` (`3c6fa189`) unchanged, ran `swarm.mjs reap` (no stale claims), and ran `vision-check --lint --scoreboard .swarm/SCOREBOARD.md` (`880/880` rows, `0` errors).
  - Reviewed newly completed **`T-0016`** (`a2c37202` by `ft-worker-1`, verified on `integrate` @ `09ee884e`) and **`T-0032`** (`1e6b1f0e` by `ft-worker-2`, `collision-bake-node.mjs --check` exits `0` on `d828b6a6` -> **`review: 9`** for Swarm batch 3!).
  - Audited `node tools/compliance-scan.mjs --strict-signage` (`95` errors) and added 2 disjoint, non-reserved `P0` signage/name tasks (`M`) to restore `open: 18` (`17` P0 + `1` P1, zero `touches` overlap) after `ft-worker-1` claimed `T-0022` and `ft-worker-2` claimed `T-0025`:
    - **`T-0036`** (`P0`, `M`, `--gpu`, `V-EXP-018, V-DONE-001`): Stand-in 3D signage & plaque cleanup across 15 non-reserved hotspot/interior modules.
    - **`T-0037`** (`P0`, `M`, CPU-only, `V-EXP-018, V-DONE-001`): Stand-in building names across `hifi-campus.json`, `ctx-buildings.json`, `travel-menu.js`, `building-styles.json`, `viewpoints.json`, and 5 `hotspots/data/*.json` files in lockstep.

## Next steps
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (expect Swarm batch 3 — 9+ tasks! — on `origin/dev`!).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired — do NOT reopen!), worker notes, `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Keep claimable tasks (`swarm.mjs next`) steady in `15–18` (next P0 candidates once Batch 3 lands & `open` drops below `~16`: `V-NET-026` hit confirmation in `packages/netcode/src/client.ts`, `V-MODE-005..009` S&D / Battle Royale / Last Stand P0 mode rules, `V-NET-065` `/healthz` & `/metrics` once `T-0027` finishes).

## Decisions & gotchas
- **Owner exclusions (`DECISIONS.md` 2026-12-07, Ojas)**:
  - **Room-kit (`tools/plans/`, `src/campus/roomkit/`)**: Ojas's local agents own it — never queue competing room-kit tasks (`T-0015` retired to `blocked/`).
  - Do NOT queue tasks touching `wang.js`, `lilly.js`, `airport-niswonger.js`, `airport-hangars.js`, `birck.js`, their `lib/` interiors, Ojas's listed exterior polish modules, or `tools/cpu-check.mjs` until Ojas removes the note in `DECISIONS.md`.
  - KTX2 stays opt-in. No Blender anywhere.
- **`audio.js` golden-trace gotcha**: `tools/net/golden-traces.mjs` patches `packages/saltline/src/game/audio.js` in memory (`"return A;"` before `ey()`) and `determinism.test.ts` checks `xE` bit-for-bit; put new spatial-audio helpers in `packages/saltline/src/audio/` rather than editing `xE` in `audio.js`.
- **Branch handling & server hygiene**: Stay on `agy/ft-planner` and merge `origin/dev`; never edit game files, never push `dev` or `main`; leave zero background processes running (`ps -u $USER`).

## How to build / run / test
- Swarm status: `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs status`
- Claimable queue: `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs next`
- Vision & scoreboard lint: `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md`
