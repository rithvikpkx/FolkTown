Status: IN_PROGRESS
Updated: 2026-12-07T09:12:23-05:00

## Done
- **Pass 1–51**: Bootstrapped `.swarm` (`880` requirements at `3c6fa189`), queued `T-0001`–`T-0060` (retiring `T-0015` to `blocked/` per Ojas's `DECISIONS.md`), synced Swarm batch 1 + Swarm batch 2 (`6c38afdd` — **7 tasks merged to `dev`, `26` requirements `MERGED`**) + Ojas's Bakes 1–4, and enforced all `DECISIONS.md` rules.
- **Pass 52**:
  - Merged Ojas's **Fifth Combined Bake** (`2fc31d23`, world `666f6c1a…`: plan-based `ARMS`, `Stewart`, `Recitation`, `MSEE` NE stoop, and `roomkit` batches 3–5 + wall-collider fix `758c22e9`) into `agy/ft-planner`; verified **`0/33` `review` tasks collide with Bake 5's `154` files**, and added a Bake 5/6 note on `T-0036` (`arms.js` safe on `>= 2fc31d23`; hold off on `lib/alt-academic-core-hovde-interior.js` until Bake 6 `HOVD` lands).
  - Audited newly completed **`T-0053`** (`f1f3851a` by `ft-worker-1`: HTTPS/WSS config check, server-before-site `release-main.yml`, `< 21d` TLS `cert-check.yml`, 7-step `predeploy-suite.mjs`) -> **`review: 33`**, while `ft-worker-1` claimed `T-0057` and `ft-worker-2` holds `T-0055`.
  - Queued **`T-0061`** (`P0`, `M`, CPU-only, `V-VEH-048, V-VEH-050, V-VEH-052`: `Online vehicle seat arbitration, <=24B snapshot codec and smooth corrections` in `packages/sim/src/saltline/vehicles-net.ts`), keeping `open: 18` (`17` P0 + `1` P1) with **`0` pairwise `touches` overlaps across all 53 `open + claimed + review` tasks**.

## Next steps
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (watch for **Swarm batch 3** — up to 33 tasks! — and/or Ojas's Bake 6 landing on `origin/dev`).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired — do NOT reopen!), worker notes, `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Refill claimable tasks (`swarm.mjs next`) back to `17–18` as workers claim tasks (`V-AUD-001` recorded campus audio manifest & zero-Saltline-harbour check; `V-UI-042, V-UI-044` >=14 px / 75–150% UI scale / >=4.5:1 contrast & keyboard/gamepad focus-ring menu audit; `V-WPN-002..007, 010, 013, 017, 032` weapon handling, projectiles, ammo resupply & rivet hammer).

## Decisions & gotchas
- **Owner decisions (`DECISIONS.md` 2026-12-07, Ojas)**:
  - **No pattern-based kills, ever**: never run `pkill`, `killall`, or `pgrep | xargs kill`; kill only an explicit PID started by your own job after `ps -p <pid> -o command`.
  - **Room-kit (`tools/plans/`, `src/campus/roomkit/`)**: Ojas's local agents own `extract.mjs` (`reference/floorplans/` is local/gitignored on Ojas's Mac; `T-0015` retired to `blocked/`); generated/minor buildings use LIGHT review; hero interiors keep full review.
  - Do NOT queue tasks touching Ojas's reserved/active interior & polish hotspots (`DECISIONS.md` list + Bake 6 active targets `ELLT`, `UNIV`, `ME`, `BRNG`, `HOVD`, `meredith-south`, `airport-niswonger`, `roomkit`) or `tools/cpu-check.mjs` until Ojas removes the note in `DECISIONS.md`.
  - KTX2 stays opt-in. No Blender anywhere.
- **`audio.js` golden-trace gotcha**: `tools/net/golden-traces.mjs` patches `packages/saltline/src/game/audio.js` in memory (`"return A;"` before `ey()`) and `determinism.test.ts` checks `xE` bit-for-bit; put new audio modules in `packages/saltline/src/audio/` rather than editing `xE` in `audio.js`.
- **Branch handling & server hygiene**: Stay on `agy/ft-planner` and merge `origin/dev`; never edit game files, never push `dev` or `main`; leave zero background processes running (`ps -u $USER -o pid,etime,args`).

## How to build / run / test
- Swarm status: `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs status`
- Claimable queue: `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs next`
- Vision & scoreboard lint: `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md`
