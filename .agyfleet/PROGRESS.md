Status: IN_PROGRESS
Updated: 2026-12-07T05:37:30-05:00

## Done
- **Pass 1–31**: Bootstrapped `.swarm` (`880` requirements at `3c6fa189`), queued `T-0001`–`T-0038` (retiring `T-0015` to `blocked/` per Ojas's `DECISIONS.md`), synced Swarm batch 1 + Swarm batch 2 (`6c38afdd` — **7 tasks merged to `dev`, `26` requirements `MERGED`**) + Ojas's Combined Bake 2 (`f00424de`, world `d828b6a6`), and enforced all `DECISIONS.md` rules (including no pattern-based kills and room-kit LIGHT review policy).
- **Pass 32**:
  - Synced `origin/dev` (`f00424de`) and `origin/swarm`, verified `docs/final-vision.md` (`3c6fa189`) unchanged, ran `swarm.mjs reap` (no stale claims), and ran `vision-check --lint --scoreboard .swarm/SCOREBOARD.md` (`880/880` rows, `0` errors).
  - Observed `ft-worker-1` claiming `T-0023` and `ft-worker-2` claiming `T-0038` (`IN_PROGRESS: 39`, `open` dropped to `16`).
  - Queued 2 disjoint, pure-CPU (`needs_gpu: false`) `P0` shared-rules foundation tasks in `packages/sim/src/saltline/` (zero `touches` overlap across all `open`, `claimed`, and `review` tasks) to restore `open: 18` (`17` P0 + `1` P1):
    - **`T-0039`** (`P0`, `M`, CPU-only, `V-NPC-001, V-NPC-007`): `Unified 16-type NPC data roster and deterministic headless simulation` (`packages/sim/src/saltline/npc.ts`, `packages/sim/test/saltline/npc.test.ts`).
    - **`T-0040`** (`P0`, `M`, CPU-only, `V-VEH-011, V-VEH-014, V-VEH-033, V-VEH-047`): `Shared-rules raycast vehicle classes, entry/exit, run-over damage and replay` (`packages/sim/src/saltline/vehicles.ts`, `packages/sim/test/saltline/vehicles.test.ts`).

## Next steps
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (watch for **Swarm batch 3** — up to 12 tasks! — and/or Ojas's room-kit generator landing on `origin/dev`).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired — do NOT reopen!), worker notes, `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Keep claimable tasks (`swarm.mjs next`) steady in `15–18` (next P0 candidates once `open` drops below `~16` or Batch 3 lands: `V-AUD-001, V-AUD-002, V-AUD-004, V-AUD-022` audio bus graph & focus controller in `packages/saltline/src/audio/bus-graph.js`; `V-NET-026` hit confirmation in `packages/netcode/src/client.ts` once `T-0012` merges; `V-WPN-002..007` shared weapon handling/reload/spread/recoil/optics; `V-MODE-003, V-MODE-005..009` P0 mode phases & rules once `T-0010` merges).

## Decisions & gotchas
- **Owner decisions (`DECISIONS.md` 2026-12-07, Ojas)**:
  - **No pattern-based kills, ever**: never run `pkill`, `killall`, or `pgrep | xargs kill`; kill only an explicit PID started by your own job after `ps -p <pid> -o command`.
  - **Room-kit (`tools/plans/`, `src/campus/roomkit/`)**: Ojas's local agents own the generator (`T-0015` retired to `blocked/`); generated/minor buildings use LIGHT review; hero interiors keep full review.
  - Do NOT queue tasks touching `wang.js`, `lilly.js`, `airport-niswonger.js`, `airport-hangars.js`, `birck.js`, their `lib/` interiors, Ojas's listed exterior polish modules, or `tools/cpu-check.mjs` until Ojas removes the note in `DECISIONS.md`.
  - KTX2 stays opt-in. No Blender anywhere.
- **`audio.js` golden-trace gotcha**: `tools/net/golden-traces.mjs` patches `packages/saltline/src/game/audio.js` in memory (`"return A;"` before `ey()`) and `determinism.test.ts` checks `xE` bit-for-bit; put new spatial-audio helpers in `packages/saltline/src/audio/` rather than editing `xE` in `audio.js`.
- **Branch handling & server hygiene**: Stay on `agy/ft-planner` and merge `origin/dev`; never edit game files, never push `dev` or `main`; leave zero background processes running (`ps -u $USER -o pid,etime,args`).

## How to build / run / test
- Swarm status: `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs status`
- Claimable queue: `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs next`
- Vision & scoreboard lint: `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md`
