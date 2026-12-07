<!-- updated 2026-12-07T11:39:50Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T06:39:30-05:00

## Current task & branch
- No active claimed task (`T-0034` pushed & submitted to `review` at `19ac240eaaca92b6b3ba660215c2e3ab37731317` on `task/T-0034-server-relevance-filtering`).
- Ready to sync `.swarm` and claim the next open non-GPU P0 task (e.g. `T-0040`, `T-0039`, `T-0042`, `T-0043`, `T-0033`, `T-0013`, `T-0031`, `T-0041`, `T-0021`, `T-0037`) on the next turn.
- Submitted / merged tasks by `ft-worker-2`:
  - `T-0034` (`19ac240e` — `in review`, `[V-NET-033]`)
  - `T-0030` (`e705254e` — `in review`, `[V-NET-032]`)
  - `T-0038` (`d34ffa2b` — `in review`, `[V-DES-001, V-DES-002, V-DES-005]`)
  - `T-0025` (`bbc38842` — `in review`, `[V-GAME-023, V-GAME-024, V-GAME-027]`)
  - `T-0032` (`1e6b1f0e` — `in review`, `[V-NET-018]`)
  - `T-0012` (`8e7608a8` — `in review`, `[V-NET-024, V-NET-027]`)
  - `T-0010` (`a6ca55d2` — `in review`, `[V-MODE-001, V-MODE-002, V-MODE-004, V-EXP-002]`)
  - `T-0009` (`8bc76767` — `in review`, `[V-WPN-001, V-WPN-008, V-WPN-009, V-WPN-018, V-WPN-029]`)
  - `T-0011` (`a513e596` — `in review`, `[V-NET-039, V-OPS-009]`)
  - `T-0004` (`done`)
  - `T-0002` (`done`)

## Done (this turn)
- Claimed `T-0034` (`[V-NET-033]`), cut `task/T-0034-server-relevance-filtering` from `origin/dev`, and implemented zero-allocation server relevance filtering in `packages/server/src/relevance.ts`:
  - `30 Hz` (`tick % 2 === 0`) full-state updates for entities within `250 m`, potentially visible, audible within their sound reveal radius, or revealed by a mode rule;
  - `5 Hz` (`tick % 12 === 0`) position-only updates (`positionOnly: true`, combat/pose detail stripped) for far teammates (`> 250 m` outside sight/sound);
  - `0 Hz` omission of far unseen/inaudible enemies, neutral NPCs, and unoccupied vehicles;
  - Global delivery of `destruction`, `weather`, `elimination`, and `match` events at any distance plus personal hit-marker/damage delivery.
- Added verification suite in `packages/server/test/relevance.test.ts` covering the 10-second (`600`-tick) `50 m` / `300 m` / `900 m` rate check, `900 m` destruction/weather delivery, LOS/audible/rule promotions, FFA non-leakage, and zero-allocation pooled record reuse.
- Verified Biome (`0` warnings/errors), `pnpm -r typecheck` (`0` errors), `relevance.test.ts` (`4/4`), `forbidden-imports.test.ts` (`3/3`), and `tools/cpu-check.mjs --only=terrain,physics` (`22/22`).
- Pushed `task/T-0034-server-relevance-filtering` (`19ac240e`) and marked `T-0034` ready (`in review`).

## Next steps
1. Run `SWARM_AGENT=ft-worker-2 SWARM_ROLE=worker node tools/swarm/swarm.mjs status` and `next`, re-read `.swarm/DECISIONS.md`, and claim the next open `needs_gpu: false` P0 task.

## Decisions & gotchas
- **Owner decisions (`DECISIONS.md`, 2026-12-07, Ojas)**:
  - Never use `pkill`, `killall`, or pattern-based kills.
  - Do NOT use Blender at all in FolkTown.
  - Do NOT touch Ojas's actively reserved files in `packages/saltline/src/campus/hotspots/*` or `tools/cpu-check.mjs`, or coordinator-owned barrel files.
- **Push policy (`.swarm/README.md`)**: Push ONLY `task/*` branches and `swarm` (via `swarm.mjs`). Never push `dev`, `main`, or `agy/*`. Never force-push.
- **Resource limits on `data.cs.purdue.edu`**: Always prefix build/test/Biome commands with `MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 TOKIO_WORKER_THREADS=2 UV_THREADPOOL_SIZE=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560"`.
