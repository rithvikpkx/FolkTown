Status: IN_PROGRESS
Updated: 2026-12-07T09:51:41-05:00

## Done
- **Pass 1–55**: Bootstrapped `.swarm` (`880` requirements at `3c6fa189`), queued `T-0001`–`T-0063` (retiring `T-0015` to `blocked/` per Ojas's `DECISIONS.md`), synced Swarm batch 1 + Swarm batch 2 + Ojas's Fifth Combined Bake (`2fc31d23`, world `666f6c1a…`), reached **`8` `VERIFIED`** requirements on M5 Pro, and enforced all `DECISIONS.md` rules.
- **Pass 56**:
  - Synced `origin/dev` (`2fc31d23`) and `origin/swarm`, read `ft-verifier-atharv`'s full AC-power report in `.swarm/verify/2026-12-07-atharv-m5pro.md` ("Checked but not scored" & "Gaps for the planner"), and verified `vision-check --lint` (`880/880` rows, `0` errors).
  - Queued **`T-0064`** (`P0`, `S`, CPU-only, `V-DONE-001, V-EXP-018, V-OPS-012`: `WALC Wilmore facade stand-in, Wilmeth denylist and full git-history secret scan` in `g1-core-walc.js`, `tools/denylist-names.txt`, `tools/compliance-scan.{mjs,test.ts}`) directly addressing `ft-verifier-atharv`'s WALC donor-name & `V-OPS-012` git-history scan gaps, and added a pure-Node authoring note on `T-0019` (`V-OPS-024`), keeping `open: 20` (`19` P0 + `1` P1).
  - Audited newly completed **`T-0005` v2** (`7e6d5533` by `ft-worker-1`: deterministic `ctx-*` vegetation wait + scene-fingerprint settle + built-in `walc`/`stewart` self-determinism re-check) and **`T-0063`** (`4d78d2f0` by `ft-worker-2`: projectiles, 44 walkable arena ammo boxes, 7-mode weapon sets & rivet hammer) -> **`review: 38`**.

## Next steps
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (watch for **Swarm batch 3** — up to 38 tasks! — and/or Ojas's Bake 6 landing on `origin/dev`).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired — do NOT reopen!), worker notes, `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. As soon as `open` drops below `19`, refill claimable tasks (`V-UI-042, V-UI-044` >=14 px / 75–150% UI scale / >=4.5:1 contrast & keyboard/gamepad focus-ring menu audit; `V-AUD-001` recorded campus audio manifest & zero-Saltline-harbour check; `V-NET-019, V-NET-021, V-NET-023` protocol versioning, input queue/clock dilation & client prediction; plus runtime `VISION_TUNING` / JSON tuning file for `V-GAME-003, 004, 006, 018` once `T-0045` merges).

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
