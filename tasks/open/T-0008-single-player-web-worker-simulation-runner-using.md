---
id: T-0008
title: Single-player Web Worker simulation runner using packages/sim
priority: P0
size: M
vision: [V-GAME-001, V-PERF-012, V-NET-016]
needs_gpu: true
touches: [packages/saltline/src/sim-worker]
depends: []
owner: 
claimed_at: 
heartbeat: 
attempts: 0
branch: 
sha: 
created_by: ft-planner
created_at: 2026-12-07T05:20:39Z
---

# T-0008 · Single-player Web Worker simulation runner using packages/sim

## What to build

Create the Web Worker single-player simulation host (`packages/saltline/src/sim-worker/`) that runs the shared TypeScript gameplay rules (`@folktown/sim/saltline`) off the main thread at a fixed `60 Hz` tick for `1` to `128` physical bots (`V-GAME-001`, `V-PERF-012`, `V-NET-016`).

Per `V-GAME-001` and `V-NET-016`, the legacy Saltline single-player code in `packages/saltline/src/modes/` and `packages/saltline/src/game/` stays untouched until an owner plays both builds and signs off. Put all new files inside `packages/saltline/src/sim-worker/` so this foundation lands cleanly with zero merge conflicts:

1. **Shared core step engine (`packages/saltline/src/sim-worker/session.ts`)**:
   - Wraps `@folktown/sim/saltline` (`MatchState`, `PlayerState[]`, `WeaponState[]`, `BotBrain[]`, `BakeWorld` / `Nav`, `Rng`, `Tuning`) for `1` local human seat + `0..128` physical simulated bots (supporting `MAX_SP_BOTS = 128`, whereas online rooms cap seats at 16 — make sure seat/entity arrays in the SP session support up to 129 combatants, or parameterize `packages/sim` if needed; if you need a small export in `packages/sim`, `swarm.mjs note` it, or build the 129-combatant loop directly over `stepPlayer`, `stepWeapon`, `stepBot`, `hitscan` from `@folktown/sim/saltline`, and for ≤16 combatants use the exact `MatchState` entry point so 16-seat FFA/TDM traces are byte-identical to `packages/server`!).
   - Enforces a pathfinding search node cap of `<= 20,000` nodes per search (`V-PERF-012`) so no bot search can stall the worker.
   - Tracks step timing metrics (`stepMsAvg`, `stepMsP99`, `lateSteps`, `totalSteps`).
2. **Web Worker entry & main-thread bridge (`packages/saltline/src/sim-worker/worker.ts` and `client.ts`)**:
   - `worker.ts`: runs the `60 Hz` fixed-step simulation loop inside a Web Worker, accepting serialized `init` (collision bake `ArrayBuffer`, seed, mode, arena, botCount `0..128`, tuning), `cmd` (player `Command` stream), `pause`/`resume`, and posting transferable/compact per-tick or `30 Hz`/`60 Hz` state snapshots + events (`hit`, `elimination`, `respawn`, `phase`) back to the main thread.
   - `client.ts`: main-thread controller that spawns the Worker, feeds local player commands, interpolates entity poses between ticks without mutating simulation state, and exposes diagnostic stats (`stepMsP99`, `lateStepRatio`, `botCount`).
3. **Tests (`packages/saltline/src/sim-worker/sim-worker.test.ts`)**:
   - **Byte-identical rule-set parity (`V-GAME-001`, `V-NET-016`)**: run a seeded 10-minute (`36,000` ticks) bot-only FFA input log through the single-player worker session entry point and through the server room/match simulation entry point, and assert byte-identical per-tick state/snapshots and identical final kills and positions (within `< 1 mm`, in fact exact!).
   - **128-bot 10-minute headless soak (`V-PERF-012`, `V-EXP-004`)**: run a 10-minute (`36,000` ticks, fast-forwarded in Node without wall-clock sleep!) simulation with `128` physical moving, pathfinding, shooting bots on a realistic multi-obstacle world/bake fixture; assert all 128 bots are physically simulated (none scoreboard-only), combat occurs, zero crashes/stalls, and every pathfinding query visits `<= 20,000` nodes.

## Read first

- `docs/final-vision.md` §1.1 (`V-EXP-004`), §2.3 (`V-PERF-012`), §7.1 (`V-GAME-001`), §12.2 (`V-NET-016`)
- `packages/sim/src/saltline/index.ts`, `match.ts`, `bots.ts`, `nav.ts`, `bake.ts`
- `packages/server/src/room.ts` (how the server steps `MatchState`, bots, weapons, and snapshots each tick)

## Acceptance

- [cpu] Seeded 10-minute (`36,000`-tick) bot-only FFA run produces byte-identical per-tick snapshots between the single-player worker entry point and the server simulation entry point (`V-GAME-001`, `V-NET-016`).
- [cpu] Headless 10-minute (`36,000`-tick) run with `128` physical bots completes with all 128 bots simulated, moving and shooting, and max pathfinding nodes per search `<= 20,000` (`V-PERF-012`, `V-EXP-004`).
- [cpu] `pnpm test`, `pnpm -r typecheck`, and `pnpm verify:cpu` pass.
- [perf] Weekly M1 run verifies S3 (8 vs 128 bots) fps delta `<= 15%` and worker p99 step `<= 16.6 ms` (`V-PERF-012`).

## Out of scope

- Deleting legacy Saltline single-player code (requires owner feel-match sign-off first per `V-GAME-001` / `V-DONE-019`).
