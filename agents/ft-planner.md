<!-- updated 2026-12-07T11:46:18Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T06:43:30-05:00

## Current state & branch
- Role: `planner` (`SWARM_AGENT=ft-planner SWARM_ROLE=planner`)
- Workspace branch: `agy/ft-planner` synced with `origin/dev` (`3a9d1f95`, Ojas's **Third Combined Bake**, world `05370158…`).
- Vision doc commit: `3c6fa189` (`880` requirements: `340` P0, `396` P1, `144` P2; `0` lint errors via `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md`).
- Queue snapshot:
  - `open`: **18** (`17` P0 + `1` P1: `T-0007`, `T-0008`, `T-0013`, `T-0014`, `T-0019`, `T-0021`, `T-0024`, `T-0029`, `T-0033`, `T-0036`–`T-0037`, `T-0039`–`T-0045` — all 18 immediately claimable via `swarm.mjs next` with zero pairwise `touches` overlap across `open`, `claimed`, and `review`!)
  - `claimed`: **1** (`T-0031` by `ft-worker-1`; `ft-worker-2` just completed `T-0034`)
  - `review`: **18** (`T-0006`, `T-0009`, `T-0010`, `T-0011`, `T-0012`, `T-0016`, `T-0020`, `T-0022`, `T-0023`, `T-0025`, `T-0026`, `T-0027`, `T-0028` v2, `T-0030`, `T-0032`, `T-0034`, `T-0035`, `T-0038` — zero pairwise overlap and zero file overlap with `3a9d1f95`!)
  - `merged`: **2** (`T-0003`, `T-0005`), `done`: **5** (`T-0001`, `T-0002`, `T-0004`, `T-0017`, `T-0018`), `blocked`: **1** (`T-0015` retired — **never reopen**)
  - Scoreboard: `OPEN 806 · IN_PROGRESS 48 · MERGED 26 · VERIFIED 0 · REGRESSED 0`

## Done in Pass 39
- Synced `origin/dev` (`3a9d1f95`) and `origin/swarm` (`fe49624d`), verified `docs/final-vision.md` (`3c6fa189`) unchanged, ran `swarm.mjs reap` (no stale claims), and ran `vision-check --lint --scoreboard .swarm/SCOREBOARD.md` (`880/880` rows, `0` errors).
- Observed `ft-worker-1` claiming `T-0031` (`IN_PROGRESS: 48`) and audited newly completed **`T-0034`** (`19ac240e` by `ft-worker-2`: zero-allocation per-recipient relevance filter — `30 Hz` near/visible/audible, `5 Hz` position-only far teammates, `0 Hz` far enemies, global destruction/weather events, strictly within `touches` -> **`review: 18`**).
- Queued 2 completely disjoint, pure-CPU (`needs_gpu: false`) `P0` shared-rules foundation tasks in `packages/sim/src/saltline/` to restore `open: 18` (`17` P0 + `1` P1):
  - **`T-0044`** (`P0`, `M`, CPU-only, `V-GAME-017, V-GAME-041`): `Shared interaction E-key hold/cancel rules and SP pause vs online idle timeout` (`packages/sim/src/saltline/interaction.ts`, `packages/sim/test/saltline/interaction.test.ts`).
  - **`T-0045`** (`P0`, `M`, CPU-only, `V-GAME-011, V-GAME-015`): `Staircase walk speed, 45-deg slope slide and 40 m/s collision integrity soak` (`packages/sim/src/saltline/player.ts`, `packages/sim/src/saltline/tuning.ts`, `packages/sim/test/saltline/collision-integrity.test.ts` — opt-in on `VISION_MOVE_TUNING` so `determinism.test.ts` golden traces stay bit-identical).

## Next steps (Pass 40)
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (watch for **Swarm batch 3** — up to 18 tasks! — and/or Ojas's Bake 4 / room-kit pilot landing on `origin/dev`).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired), `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Refill claimable tasks (`swarm.mjs next`) back to `17–18` as workers claim tasks (`V-AUD-007, V-AUD-010, V-AUD-012, V-AUD-013` weapon/combat/footstep audio cue mapping & attenuation curves; `V-WPN-002..007` shared weapon handling/reload/spread/recoil/optics once `T-0009` merges; `V-NET-026` hit confirmation once `T-0012` merges; `V-MODE-003, V-MODE-005..009` P0 mode phases & rules once `T-0010` merges).

## Decisions & constraints
- **Owner decisions (`DECISIONS.md` 2026-12-07, Ojas)**:
  - **No pattern-based kills, ever**: never run `pkill`, `killall`, or `pgrep | xargs kill`; kill only an explicit PID started by your own job after `ps -p <pid> -o command`.
  - **Room-kit (`tools/plans/`, `src/campus/roomkit/`)**: Ojas's local agents own the generator & pilot (`T-0015` retired); generated/minor buildings use LIGHT review; hero interiors keep full review.
  - Reserved files off-limits until Ojas removes the note in `DECISIONS.md` (plus Bake 3 active interior files: `wang`, `lilly`, `airport-*`, `birck`, `union`, `hicks`, `hillenbrand`, `math`, `cl50`, `krannert`, `lawson`, `rawls`, `bhee`, `dsai`, `msee`, `lambert`, listed exterior polish hotspots, and `tools/cpu-check.mjs`).
  - KTX2 stays opt-in. No Blender anywhere.
- **`audio.js` golden-trace gotcha**: Never edit `xE` / `ey()` in `packages/saltline/src/game/audio.js` (`golden-traces.mjs` & `determinism.test.ts`).
