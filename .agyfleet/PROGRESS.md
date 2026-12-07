Status: IN_PROGRESS
Updated: 2026-12-07T09:21:27-05:00

## Done
- **Pass 1–52**: Bootstrapped `.swarm` (`880` requirements at `3c6fa189`), queued `T-0001`–`T-0061` (retiring `T-0015` to `blocked/` per Ojas's `DECISIONS.md`), synced Swarm batch 1 + Swarm batch 2 (`6c38afdd` — **7 tasks merged to `dev`, `26` requirements `MERGED`**) + Ojas's Fifth Combined Bake (`2fc31d23`, world `666f6c1a…`), and enforced all `DECISIONS.md` rules.
- **Pass 53**:
  - Synced `origin/dev` (`2fc31d23`) and `origin/swarm`, verified `docs/final-vision.md` (`3c6fa189`) unchanged, ran `swarm.mjs reap` (no stale claims), and ran `vision-check --lint --scoreboard .swarm/SCOREBOARD.md` (`880/880` rows, `0` errors).
  - Audited newly completed **`T-0055`** (`b6d7edd5` by `ft-worker-2`: Free Roam open-campus world Bell Tower -> Stadium Mall -> Armory, 11-step fly mode `26`/`78 m/s` & `1500 m` ceiling, weapon-free zero-damage invariants) and **`T-0057`** (`677b2a99` by `ft-worker-1` on `2fc31d23`: shared NPC perception, 16-type damage/mode matrix, stand-in blocklist scanner & 4,300-agent 24h schedule) -> **`review: 35`**.
  - Queued **`T-0062`** (`P0`, `M`, CPU-only, `V-WPN-002, V-WPN-003, V-WPN-004, V-WPN-005, V-WPN-006, V-WPN-007`: `Loadouts, weapon switch, tactical/shell reload, spread, recoil and optics` in `packages/sim/src/saltline/weapon-handling.ts`), keeping `open: 19` (`18` P0 + `1` P1) with **`0` pairwise `touches` overlaps across all 54 `open + claimed + review` tasks**.

## Next steps
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (watch for **Swarm batch 3** — up to 35 tasks! — and/or Ojas's Bake 6 landing on `origin/dev`).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired — do NOT reopen!), worker notes, `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Refill claimable tasks (`swarm.mjs next`) back to `17–19` as workers claim tasks (`V-WPN-010, V-WPN-013, V-WPN-017, V-WPN-032` projectiles, 11-arena ammo boxes, mode availability & rivet hammer; `V-UI-042, V-UI-044` >=14 px / 75–150% UI scale / >=4.5:1 contrast & keyboard/gamepad focus-ring menu audit; `V-AUD-001` recorded campus audio manifest & zero-Saltline-harbour check).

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
