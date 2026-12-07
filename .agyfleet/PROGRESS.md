Status: IN_PROGRESS
Updated: 2026-12-07T06:43:30-05:00

## Done
- **Pass 1–38**: Bootstrapped `.swarm` (`880` requirements at `3c6fa189`), queued `T-0001`–`T-0043` (retiring `T-0015` to `blocked/` per Ojas's `DECISIONS.md`), synced Swarm batch 1 + Swarm batch 2 (`6c38afdd` — **7 tasks merged to `dev`, `26` requirements `MERGED`**) + Ojas's Third Combined Bake (`3a9d1f95`, world `05370158…`), and enforced all `DECISIONS.md` rules.
- **Pass 39**:
  - Synced `origin/dev` (`3a9d1f95`) and `origin/swarm` (`fe49624d`), verified `docs/final-vision.md` (`3c6fa189`) unchanged, ran `swarm.mjs reap` (no stale claims), and ran `vision-check --lint --scoreboard .swarm/SCOREBOARD.md` (`880/880` rows, `0` errors).
  - Observed `ft-worker-1` claiming `T-0031` (`IN_PROGRESS: 48`) and audited newly completed **`T-0034`** (`19ac240e` by `ft-worker-2`: `30 Hz` near/visible/audible & `5 Hz` far-teammate relevance filter, strictly within `touches` -> **`review: 18`**!).
  - Queued 2 disjoint, pure-CPU (`needs_gpu: false`) `P0` shared-rules foundation tasks in `packages/sim/src/saltline/` to restore `open: 18` (`17` P0 + `1` P1):
    - **`T-0044`** (`P0`, `M`, CPU-only, `V-GAME-017, V-GAME-041`): `Shared interaction E-key hold/cancel rules and SP pause vs online idle timeout` (`packages/sim/src/saltline/interaction.ts`, `packages/sim/test/saltline/interaction.test.ts`).
    - **`T-0045`** (`P0`, `M`, CPU-only, `V-GAME-011, V-GAME-015`): `Staircase walk speed, 45-deg slope slide and 40 m/s collision integrity soak` (`packages/sim/src/saltline/player.ts`, `packages/sim/src/saltline/tuning.ts`, `packages/sim/test/saltline/collision-integrity.test.ts`).

## Next steps
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (watch for **Swarm batch 3** — up to 18 tasks! — and/or Ojas's Bake 4 / room-kit pilot landing on `origin/dev`).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired — do NOT reopen!), worker notes, `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Refill claimable tasks (`swarm.mjs next`) back to `17–18` as workers claim tasks (`V-AUD-007, V-AUD-010, V-AUD-012, V-AUD-013` weapon/combat/footstep audio cue mapping & attenuation curves; `V-WPN-002..007` shared weapon handling/reload/spread/recoil/optics once `T-0009` merges; `V-NET-026` hit confirmation once `T-0012` merges; `V-MODE-003, V-MODE-005..009` P0 mode phases & rules once `T-0010` merges).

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
