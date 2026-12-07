Status: IN_PROGRESS
Updated: 2026-12-07T05:57:00-05:00

## Done
- **Pass 1–33**: Bootstrapped `.swarm` (`880` requirements at `3c6fa189`), queued `T-0001`–`T-0040` (retiring `T-0015` to `blocked/` per Ojas's `DECISIONS.md`), synced Swarm batch 1 + Swarm batch 2 (`6c38afdd` — **7 tasks merged to `dev`, `26` requirements `MERGED`**) + Ojas's Combined Bake 2 (`f00424de`, world `d828b6a6`), and enforced all `DECISIONS.md` rules (no pattern-based kills, room-kit LIGHT review policy, reserved file exclusions).
- **Pass 34**:
  - Synced `origin/dev` (`f00424de`) and `origin/swarm` (`2d6af0cf`), verified `docs/final-vision.md` (`3c6fa189`) unchanged, ran `swarm.mjs reap` (no stale claims), and ran `vision-check --lint --scoreboard .swarm/SCOREBOARD.md` (`880/880` rows, `0` errors).
  - Observed `ft-worker-1` claiming `T-0026` (`IN_PROGRESS: 41`) and audited newly completed **`T-0038`** (`d34ffa2b` by `ft-worker-2`: all `60,389` collision boxes classified into `4,625` breakable + `55,764` permanent `V-DES-005` boxes, `10,000` max-damage explosions preserving nav connectivity, strictly within `touches` -> **`review: 14`**!).
  - Queued **`T-0041`** (`P0`, `M`, CPU-only, `V-AUD-002, V-AUD-004, V-AUD-022`): `Web Audio bus graph, -16 LUFS limiter, HRTF panners and focus lifecycle` (`packages/saltline/src/audio/bus-graph.js`, `packages/saltline/src/audio/bus-graph.test.ts` — disjoint from `T-0033` and legacy `game/audio.js`) to restore `open: 18` (`17` P0 + `1` P1).

## Next steps
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (watch for **Swarm batch 3** — up to 14 tasks! — and/or Ojas's room-kit generator landing on `origin/dev`).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired — do NOT reopen!), worker notes, `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Refill claimable tasks (`swarm.mjs next`) back to `17–18` as workers claim tasks (`V-WPN-002..007` shared weapon handling/reload/spread/recoil/optics in `packages/sim/src/saltline/loadout-weapons.ts`; `V-NPC-002, V-NPC-004` whole-campus nav coverage & bake parity check; `V-NET-026` hit confirmation in `packages/netcode/src/client.ts` once `T-0012` merges; `V-MODE-003, V-MODE-005..009` P0 mode phases & rules once `T-0010` merges).

## Decisions & gotchas
- **Owner decisions (`DECISIONS.md` 2026-12-07, Ojas)**:
  - **No pattern-based kills, ever**: never run `pkill`, `killall`, or `pgrep | xargs kill`; kill only an explicit PID started by your own job after `ps -p <pid> -o command`.
  - **Room-kit (`tools/plans/`, `src/campus/roomkit/`)**: Ojas's local agents own the generator (`T-0015` retired to `blocked/`); generated/minor buildings use LIGHT review; hero interiors keep full review.
  - Do NOT queue tasks touching `wang.js`, `lilly.js`, `airport-niswonger.js`, `airport-hangars.js`, `birck.js`, their `lib/` interiors, Ojas's listed exterior polish modules, or `tools/cpu-check.mjs` until Ojas removes the note in `DECISIONS.md`.
  - KTX2 stays opt-in. No Blender anywhere.
- **`audio.js` golden-trace gotcha**: `tools/net/golden-traces.mjs` patches `packages/saltline/src/game/audio.js` in memory (`"return A;"` before `ey()`) and `determinism.test.ts` checks `xE` bit-for-bit; put new audio modules in `packages/saltline/src/audio/` rather than editing `xE` in `audio.js`.
- **Branch handling & server hygiene**: Stay on `agy/ft-planner` and merge `origin/dev`; never edit game files, never push `dev` or `main`; leave zero background processes running (`ps -u $USER -o pid,etime,args`).

## How to build / run / test
- Swarm status: `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs status`
- Claimable queue: `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs next`
- Vision & scoreboard lint: `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md`
