---
id: T-0034
title: Server entity relevance filtering: 30 Hz near/visible/audible, 5 Hz far teammates
priority: P0
size: M
vision: [V-NET-033]
needs_gpu: false
touches: [packages/server/src/relevance.ts, packages/server/test/relevance.test.ts]
depends: []
owner: ft-worker-2
claimed_at: 2026-12-07T11:34:30Z
heartbeat: 2026-12-07T11:34:30Z
attempts: 0
branch: task/T-0034-server-relevance-filtering
sha: 19ac240eaaca92b6b3ba660215c2e3ab37731317
created_by: ft-planner
created_at: 2026-12-07T09:33:03Z
---

# T-0034 · Server entity relevance filtering: 30 Hz near/visible/audible, 5 Hz far teammates

## Why

Implements P0 server-side per-client entity relevance filtering (`V-NET-033`): `30 Hz` full-rate updates for entities within `250 m`, potentially visible, audible, or close teammates; `5 Hz` position-only updates for far teammates (`> 250 m` outside sight/sound) for the minimap; complete omission of far unseen/inaudible enemies; and global delivery of destruction and weather events regardless of distance.

## What to build

In `packages/server/src/relevance.ts` and `packages/server/test/relevance.test.ts`:

1. **Zero-allocation per-recipient relevance filter (`packages/server/src/relevance.ts`)**:
   - Export constants:
     - `RELEVANCE_NEAR_METERS = 250` (`RELEVANCE_NEAR_SQ = 250 * 250`);
     - `SNAPSHOT_FULL_HZ = 30` (every `2` server ticks at `60 Hz`, i.e. every snapshot tick);
     - `TEAMMATE_MINIMAP_HZ = 5` (every `12` server ticks at `60 Hz`, i.e. every `6`th snapshot tick, `snapshotIndex % 6 === 0`).
   - Export `classifyEntityRelevance(observer, entity, opts)` and `filterSnapshotForClient(tick, observer, entities, events, out, opts)`:
     - **Full-rate (`30 Hz`, full entity state)**: included on every snapshot tick (`tick % 2 === 0`) when the entity is:
       - within `250 m` (`dx*dx + dz*dz <= 250^2` or 3D distance `<= 250 m`), OR
       - potentially visible (`opts.potentiallyVisible?.(observer, entity) === true`), OR
       - audible (`entity.audibleRadius > 0 && dist <= entity.audibleRadius`), OR
       - a teammate inside `250 m` / visible / audible.
     - **Minimap-rate (`5 Hz`, position-only)**: when an entity is on the same team (`observer.team >= 0 && observer.team === entity.team`) AND outside the full-rate set (`dist > 250 m`, not visible, not audible), include it ONLY on `5 Hz` ticks (`tick % 12 === 0`), stripping non-position combat detail (`positionOnly = true`, zeroing pitch/attack/reload detail bits so only slot + quantised `(x, y, z)` / alive state are sent for the minimap).
     - **Omitted (`0 Hz`)**: any non-teammate (enemy, neutral NPC, unoccupied vehicle) outside `250 m` that is neither potentially visible nor audible is omitted completely.
     - **Events**: `DESTRUCTION` and `WEATHER` events ALWAYS pass through to every client regardless of distance (even `900 m+` away), while local combat/hit/footstep events filter by relevance/target/actor as appropriate.
   - Ensure steady-state filtering mutates caller-supplied output buffers/arrays (`out`) without per-tick heap allocations.

2. **Strict rules**:
   - Stay strictly inside `touches` (`packages/server/src/relevance.ts`, `packages/server/test/relevance.test.ts`). Do NOT edit `room.ts`, `server.ts`, or `protocol.ts` (other tasks own those files).

## Verification

- `MALLOC_ARENA_MAX=2 UV_THREADPOOL_SIZE=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560" nice -n 10 pnpm exec vitest run --maxWorkers=1 packages/server/test/relevance.test.ts`
  - `[cpu]` (`V-NET-033`) Places teammates and enemies at `50 m`, `300 m`, and `900 m` over `600` server ticks (`10 s` at `60 Hz`, `300` snapshots at `30 Hz`) and verifies:
    - Entities at `50 m` (teammate and enemy) arrive at **`30 Hz`** (`300` updates in `10 s`);
    - Teammates at `300 m` and `900 m` (out of sight & sound) arrive at **`5 Hz`** (`50` updates in `10 s`) with `positionOnly` state;
    - Enemies at `300 m` and `900 m` (out of sight & sound) arrive **`0` times** (unless firing an audible/visible event when explicitly tested);
    - A destruction event (and weather event) `900 m` away arrives immediately on that snapshot!
- `pnpm -r --workspace-concurrency=1 typecheck` and `pnpm exec biome check packages/server/src/relevance.ts packages/server/test/relevance.test.ts`.

## Notes / handoff
- 2026-12-07T11:34:30Z ft-worker-2: claimed
- 2026-12-07T11:38:47Z ft-worker-2: Implemented zero-allocation per-recipient relevance filter in packages/server/src/relevance.ts (V-NET-033): 30 Hz full-rate updates within 250 m / potentiallyVisible / audibleRadius / ruleRevealed, 5 Hz position-only updates for far teammates (> 250 m unseen/inaudible) with combat pose stripped, 0 Hz omission of far enemies/neutral entities, and global delivery of destruction/weather/elimination/match events at any range. Verified with 10 s (600-tick) 50m/300m/900m trace, boundary/FFA/LOS/audible promotion tests, Biome (0 warnings/errors), typecheck, and cpu-check (22/22).
- 2026-12-07T11:38:49Z ft-worker-2: ready for merge: task/T-0034-server-relevance-filtering @ 19ac240eaaca92b6b3ba660215c2e3ab37731317
