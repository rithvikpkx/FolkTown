Status: IN_PROGRESS
Updated: 2026-12-07T08:03:30-05:00

## Done
- **Pass 1–45**: Bootstrapped `.swarm` (`880` requirements at `3c6fa189`), queued `T-0001`–`T-0052` (retiring `T-0015` to `blocked/` per Ojas's `DECISIONS.md`), synced Swarm batch 1 + Swarm batch 2 (`6c38afdd` — **7 tasks merged to `dev`, `26` requirements `MERGED`**) + Ojas's Fourth Combined Bake (`59e26882`, world `180e7fb9…`, `74,878` boxes), and enforced all `DECISIONS.md` rules.
- **Pass 46**:
  - Synced `origin/dev` (`59e26882`) and `origin/swarm`, verified `docs/final-vision.md` (`3c6fa189`) unchanged, ran `swarm.mjs reap` (no stale claims), and ran `vision-check --lint --scoreboard .swarm/SCOREBOARD.md` (`880/880` rows, `0` errors).
  - Audited newly completed **`T-0043`** (`7de59f7a` by `ft-worker-1`: `GRAPHICS_PRESETS`, 6-bus audio + Mono + `>= 6 dB` Night compression, HUD/crosshair DOM applicator, and `v1 -> v2` migration -> **`review: 25`**!), and observed `ft-worker-1` claiming `T-0041` (`IN_PROGRESS: 69`, `T-0045` active on `ft-worker-2`).
  - Queued **`T-0053`** (`P0`, `M`, CPU-only, `V-OPS-001, V-OPS-007, V-OPS-011, V-NET-066`): `HTTPS/WSS host check, server-before-site release workflow, <21d cert alert and predeploy gate` (`.github/workflows/release-main.yml`, `.github/workflows/cert-check.yml`, `tools/ops/ops-checks.mjs`, `tools/ops/ops-checks.test.ts`, `tools/net/predeploy-suite.mjs`), restoring `open: 18` (`17` P0 + `1` P1).

## Next steps
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (watch for **Swarm batch 3** — up to 25+ tasks! — and/or Ojas's Bake 5 landing on `origin/dev`).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired — do NOT reopen!), worker notes, `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Refill claimable tasks (`swarm.mjs next`) back to `17–18` as workers claim tasks (`V-NET-028, V-NET-037, V-NET-038` playable latency flag/200ms silence stop/6s disconnect, chat/quick-chat/mute & report rules; `V-DES-006, V-DES-007` once `T-0038` merges; `V-WPN-002..007` once `T-0009` merges; `V-NET-026` once `T-0012` merges; `V-MODE-003, V-MODE-005..009` once `T-0010` merges).

## Decisions & gotchas
- **Owner decisions (`DECISIONS.md` 2026-12-07, Ojas)**:
  - **No pattern-based kills, ever**: never run `pkill`, `killall`, or `pgrep | xargs kill`; kill only an explicit PID started by your own job after `ps -p <pid> -o command`.
  - **Room-kit (`tools/plans/`, `src/campus/roomkit/`)**: Ojas's local agents own `extract.mjs` (`reference/floorplans/` is local/gitignored on Ojas's Mac; `T-0015` retired to `blocked/`); generated/minor buildings use LIGHT review; hero interiors keep full review.
  - Do NOT queue tasks touching Ojas's reserved/active interior & polish hotspots (`wang`, `lilly`, `airport-*`, `birck`, `union`, `hicks`, `hillenbrand`, `math`, `cl50`, `krannert`, `lawson`, `rawls`, `bhee`, `dsai`, `msee`, `lambert`, `phys`, `knoy`, `brown`, `elliott`/`ellt`, `stewart`, `arms`, `meredith-south`, `owen`, `tarkington`, `hampton`, `roomkit`, listed exterior polish modules) or `tools/cpu-check.mjs` until Ojas removes the note in `DECISIONS.md`.
  - KTX2 stays opt-in. No Blender anywhere.
- **`audio.js` golden-trace gotcha**: `tools/net/golden-traces.mjs` patches `packages/saltline/src/game/audio.js` in memory (`"return A;"` before `ey()`) and `determinism.test.ts` checks `xE` bit-for-bit; put new audio modules in `packages/saltline/src/audio/` rather than editing `xE` in `audio.js`.
- **Branch handling & server hygiene**: Stay on `agy/ft-planner` and merge `origin/dev`; never edit game files, never push `dev` or `main`; leave zero background processes running (`ps -u $USER -o pid,etime,args`).

## How to build / run / test
- Swarm status: `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs status`
- Claimable queue: `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs next`
- Vision & scoreboard lint: `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md`
