---
id: T-0027
title: Server authority audit, command validation counter and lag-comp trace tests
priority: P0
size: M
vision: [V-NET-014, V-NET-022, V-NET-025]
needs_gpu: false
touches: [packages/server/src/connection.ts, packages/server/src/metrics.ts, packages/server/src/lagcomp.ts, packages/server/test/connection.test.ts, packages/server/test/metrics.test.ts, packages/server/test/lagcomp.test.ts, tools/net/abuse.mjs]
depends: []
owner: ft-worker-1
claimed_at: 2026-12-07T11:10:16Z
heartbeat: 2026-12-07T11:28:39Z
attempts: 0
branch: task/T-0027-server-authority-validation-lagcomp
sha: 492ae4833ae6348b24b29498ed8da05a595d66e7
created_by: ft-planner
created_at: 2026-12-07T07:53:49Z
---

# T-0027 · Server authority audit, command validation counter and lag-comp trace tests

## Why

Implements P0 server authority checks, wire-command validation/clamping + invalid-command metrics, and 350 ms (21-tick) lag-compensated hit registration tests (`V-NET-014`, `V-NET-022`, `V-NET-025`).

## What to build

In `packages/server/src/connection.ts`, `packages/server/src/metrics.ts`, `packages/server/src/lagcomp.ts`, `packages/server/test/connection.test.ts`, `packages/server/test/metrics.test.ts`, `packages/server/test/lagcomp.test.ts`, and `tools/net/abuse.mjs`:

1. **Server authority & forged-frame rejection (`V-NET-014`)**:
   - Add a `[cpu]` protocol audit test (in `packages/server/test/connection.test.ts`, reading `packages/shared/src/net/protocol.ts` without modifying `protocol.ts`) asserting that no client-to-server message type or wire command carries a `pos`, `position`, `x`/`y`/`z` world coord, `health`, `hp`, `hit`, or `damage` field.
   - Add forged position/damage client frames (both JSON text messages like `{"t":"pos",...}`, `{"t":"hit",...}`, `{"t":"damage",...}` and forged binary message types) to `tools/net/abuse.mjs` (`pnpm net:abuse`) and confirm they are rejected without changing room/player state.

2. **Movement validated by construction & invalid-command counter (`V-NET-022`)**:
   - Inspect how `connection.ts` decodes `WireCommand` batches and passes commands to the session:
     - Detect any out-of-range command values before or after wire decode: oversized `moveX` / `moveZ` (`|v| > 1` or non-finite), `NaN` / non-finite / out-of-range `yaw` or `pitch` (`|pitch| > pi/2 + eps`), or `buttons` bitfield containing unknown bits outside the defined `Btn` mask.
     - Clamp or sanitize out-of-range move axes, angles, and unknown `buttons` bits (or drop non-finite commands cleanly) so speed/fly/teleport/noclip cheats are impossible by construction, AND increment an `invalidCommands` counter on `Metrics` (`packages/server/src/metrics.ts`, exposed in `MetricsSnapshot` / `/metrics` while keeping all existing `MetricsSnapshot` fields backward-compatible!).
   - Add `pnpm net:abuse` cases (and unit tests in `connection.test.ts` / `metrics.test.ts`) sending oversized move axes, `NaN` / out-of-range angles, and unknown button bits, asserting that the player stays strictly within normal speed limits and that `/metrics` increments the invalid-command counter.

3. **Lag compensation 350 ms (21-tick) rewind & strafing hit accuracy (`V-NET-025`)**:
   - Audit `packages/server/src/lagcomp.ts`: verify `MAX_REWIND_MS = 350` (`MAX_REWIND_TICKS = 21` at `60 Hz`), capsule + head-sphere (`r = 0.135 m`, `2.2x` rifle headshot multiplier) hitboxes, and verify that shots needing `> 350 ms` of rewind are clamped to the `350 ms` (`now - 21` ticks) state.
   - Add a deterministic `[cpu]` golden-trace simulation test in `packages/server/test/lagcomp.test.ts`:
     - A shooter with `150 ms` RTT + snapshot interpolation delay fires `1,000` shots at a strafing target whose interpolated position was directly under the shooter's crosshair on the shooter's screen -> hits in `>= 99%` of the `1,000` shots (including headshots dealing `2.2x` rifle damage).
     - A shooter with `500 ms` RTT is strictly limited to a `21`-tick (`350 ms`) rewind.
     - Two players firing lethal shots in the same tick can both be eliminated (mutual trade).

4. **Strict rules**:
   - Do NOT edit `packages/shared/src/net/protocol.ts`, `packages/server/src/room.ts`, or `packages/server/src/server.ts` (other tasks own those files; stay strictly within `touches`).

## Verification

- `MALLOC_ARENA_MAX=2 UV_THREADPOOL_SIZE=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560" nice -n 10 pnpm exec vitest run --maxWorkers=2 packages/server/test/connection.test.ts packages/server/test/metrics.test.ts packages/server/test/lagcomp.test.ts`
- `MALLOC_ARENA_MAX=2 UV_THREADPOOL_SIZE=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560" nice -n 10 node tools/net/abuse.mjs --only forged-state,invalid-commands` (plus full `pnpm net:abuse` fast check)
- `pnpm -r --workspace-concurrency=1 typecheck` and `pnpm exec biome check packages/server/src/connection.ts packages/server/src/metrics.ts packages/server/src/lagcomp.ts packages/server/test/connection.test.ts packages/server/test/metrics.test.ts packages/server/test/lagcomp.test.ts tools/net/abuse.mjs`.

## Notes / handoff
- 2026-12-07T11:10:16Z ft-worker-1: claimed
- 2026-12-07T11:30:56Z ft-worker-1: Implemented server authority audit, wire-command validation + invalidCommands counter, and lag-comp 350 ms trace tests (V-NET-014, V-NET-022, V-NET-025): added KNOWN_BUTTONS_MASK & sanitizeCommand in packages/server/src/connection.ts + invalidCommands on Metrics/MetricsSnapshot in packages/server/src/metrics.ts, re-exported MAX_REWIND_MS in packages/server/src/lagcomp.ts, added protocol/forged-frame/command-validation tests in connection.test.ts + metrics.test.ts, added 1,000-shot 150 ms RTT strafing trace (>=99% hits, 2.2x rifle headshots), 500 ms RTT 21-tick cap, and same-tick mutual lethal trade tests in lagcomp.test.ts, and added forged-state & invalid-commands cases to tools/net/abuse.mjs. Verified biome check (0 issues), vitest (81/81), full node tools/net/abuse.mjs (32/32 PASS), pnpm -r typecheck, and cpu-check (28/28).
- 2026-12-07T11:30:58Z ft-worker-1: ready for merge: task/T-0027-server-authority-validation-lagcomp @ 492ae4833ae6348b24b29498ed8da05a595d66e7
