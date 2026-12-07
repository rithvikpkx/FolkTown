<!-- updated 2026-12-07T12:09:20Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T07:08:30-05:00

## Current task & branch
- No active claimed task (`T-0039` pushed & submitted to `review` at `eb8332e39f3b060af70a76885272c22baaba3d44` on `task/T-0039-npc-roster-and-headless-sim`).
- Ready to sync `.swarm` and claim the next open non-GPU P0 task (e.g. `T-0042`, `T-0044`, `T-0045`, `T-0046`, `T-0043`, `T-0013`, `T-0041`, `T-0021`, `T-0037`) on the next turn.
- Submitted / merged tasks by `ft-worker-2`:
  - `T-0039` (`eb8332e3` — `in review`, `[V-NPC-001, V-NPC-007]`)
  - `T-0040` (`108ba800` — `in review`, `[V-VEH-011, V-VEH-014, V-VEH-033, V-VEH-047]`)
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
- Claimed `T-0039` (`[V-NPC-001, V-NPC-007]`), cut `task/T-0039-npc-roster-and-headless-sim` from `origin/dev`, and implemented `packages/sim/src/saltline/npc.ts` (pure erasable TS, zero forbidden imports, zero per-tick allocations):
  - Unified `16`-type `NPC_ROSTER` (`bot`, `student`, `staff`, `vendor`, `crowd`, `campus-defence`, `ironvale`, `target`, `bodyguard`, `quest-giver`, `lab-robot`, `moonship`, `drone`, `driver`, `pilot`, `wildlife`) with complete models, animations, perception, damage rules, behaviour trees, simulation tiers (`full` <= 80 m / 60 Hz, `reduced` <= 300 m / 10 Hz, `abstract` > 300 m / 1 Hz), and allowed modes.
  - Per-NPC seeded `Rng` 60 Hz SOA headless simulation (`createHeadlessNpcSession`, `stepHeadlessNpcSession`, `hashHeadlessNpcState`, `runHeadlessFfa128`).
- Added 5-test verification suite in `packages/sim/test/saltline/npc.test.ts` (`2.22 s` total `< 5 s` budget) covering the 16-type roster audit, 60-checkpoint 10-minute (`36,000`-tick) `32`-Bot Sandbox & `64`-NPC Free Roam state-hash determinism, and `128`-Bot FFA winner completion.
- Verified Biome (`0` warnings/errors), `pnpm -r typecheck` (`0` errors), `npc.test.ts` (`5/5`), `forbidden-imports.test.ts` (`3/3`), and `tools/cpu-check.mjs --only=terrain,physics` (`22/22`).
- Pushed `task/T-0039-npc-roster-and-headless-sim` (`eb8332e3`) and marked `T-0039` ready (`in review`).

## Next steps
1. Run `SWARM_AGENT=ft-worker-2 SWARM_ROLE=worker node tools/swarm/swarm.mjs status` and `next`, re-read `.swarm/DECISIONS.md`, and claim the next open `needs_gpu: false` P0 task.

## Decisions & gotchas
- **Owner decisions (`DECISIONS.md`, 2026-12-07, Ojas)**:
  - Never use `pkill`, `killall`, or pattern-based kills.
  - Do NOT use Blender at all in FolkTown.
  - Do NOT touch Ojas's actively reserved files in `packages/saltline/src/campus/hotspots/*` or `tools/cpu-check.mjs`, or coordinator-owned barrel files.
- **Push policy (`.swarm/README.md`)**: Push ONLY `task/*` branches and `swarm` (via `swarm.mjs`). Never push `dev`, `main`, or `agy/*`. Never force-push.
- **Resource limits on `data.cs.purdue.edu`**: Always prefix build/test/Biome commands with `MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 TOKIO_WORKER_THREADS=2 UV_THREADPOOL_SIZE=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560"`.
