---
id: T-0012
title: Netcode clock and interpolation recovery after network stalls
priority: P0
size: M
vision: [V-NET-024, V-NET-027]
needs_gpu: false
touches: [packages/netcode/src/clock.ts, packages/netcode/src/interpolation.ts, packages/netcode/src/stats.ts, packages/netcode/test]
depends: []
owner: ft-worker-2
claimed_at: 2026-12-07T08:54:45Z
heartbeat: 2026-12-07T09:18:01Z
attempts: 0
branch: task/T-0012-netcode-clock-stall-recovery
sha: 8e7608a884b0a0de74492d122a5adedc1b12dab2
created_by: ft-planner
created_at: 2026-12-07T05:22:33Z
---

# T-0012 · Netcode clock and interpolation recovery after network stalls

## What to build

Implement and verify the P0 netcode clock synchronization, interpolation delay formula, 100 ms extrapolation cap, and fast post-stall recovery in `packages/netcode` (`V-NET-024`, `V-NET-027`, plus known gaps 105 and 106):

1. **Clock synchronization (`V-NET-027`, `packages/netcode/src/clock.ts`)**:
   - Ensure on join the client sends `5` initial pings `100 ms` apart, then `1` ping per second (`1,000 ms`), converging to a server-time estimate within `± 5 ms` within `2 s` on a link with `50 ± 10 ms` one-way jitter.
   - Fix stall burst handling (known gap 105): after a network or server stall where queued snapshots arrive back-to-back in a burst, prevent the burst's late arrivals from dragging the render/server clock backwards.
2. **Interpolation delay, extrapolation cap, and stall recovery (`V-NET-024`, `packages/netcode/src/interpolation.ts`, `stats.ts`)**:
   - Enforce interpolation delay `clamp(2 * snapshotIntervalMs + 2 * jitterMs, 50, 200)` ms (`~66.7 ms` / `67 ms` at `0` jitter for `30 Hz` snapshots, `200 ms` at `100 ms` jitter).
   - Fix jitter spike decay after stalls (known gap 106): a one-off stall gap must not pin the jitter estimate and interpolation delay at the `200 ms` ceiling for tens of seconds; recover toward normal steady-state delay within ~`1–2 s` after normal packet cadence resumes without making ordinary Wi-Fi jitter (`30 ms`) underrun (`< 1` underrun/min).
   - When snapshots stop arriving, extrapolate remote entities for at most `100 ms` and then hold still, **never warping backwards** when packets resume or hold (`V-NET-024`).
3. **Unit & simulation tests (`packages/netcode/test/` or `packages/netcode/src/*.test.ts`)**:
   - Check existing test location under `packages/netcode/` first (`vitest.config.ts` runs both `packages/*/src/**/*.test.ts` and `packages/*/test/**/*.test.ts`).
   - Test `V-NET-024`: delay is `67 ms` (`± 1 ms`, `2 * 1000/30` rounded/exact) at `0 ms` jitter and `200 ms` at `100 ms` jitter; extrapolation stops at `100 ms` with zero backward warps; simulated `1-minute` stream at `30 ms` jitter records `< 1` interpolation underrun; simulated `400 ms` stall recovers interpolation delay within `~1.5 s`.
   - Test `V-NET-027`: `5` startup pings `100 ms` apart followed by `1 Hz` pings; under `50 ± 10 ms` one-way jitter (`lagsim.ts`), server-time estimate error is `<= 5 ms` within `2 s`.

## Read first

- `docs/final-vision.md` §12.3 (`V-NET-024`, `V-NET-027`, lines 5267–5291)
- `docs/team/handoff-2026-12-06.md` ("Agent `net-smooth`: other players after a stall (known gaps 105, 106)")
- `packages/netcode/src/clock.ts`, `interpolation.ts`, `stats.ts`, `lagsim.ts`, `client.ts`

## Acceptance

- [cpu] Unit tests confirm interpolation delay `67 ms` at `0` jitter and `200 ms` at `100 ms` jitter, `100 ms` max extrapolation with no backward warp, `< 1` underrun/min at `30 ms` jitter, and `~1–2 s` post-stall recovery (`V-NET-024`).
- [cpu] Unit tests confirm `5 × 100 ms` initial pings + `1 Hz` steady pings and server-time convergence `<= 5 ms` within `2 s` at `50 ± 10 ms` one-way jitter (`V-NET-027`).
- [cpu] `pnpm test`, `pnpm -r typecheck`, and `pnpm verify:cpu` pass.

## Out of scope

- Changing wire format in `packages/shared/src/net/` or server files in `packages/server/`.

## Notes / handoff
- 2026-12-07T08:54:45Z ft-worker-2: claimed
- 2026-12-07T09:20:23Z ft-worker-2: Implemented fast post-stall jitter and interpolation offset recovery (gaps 105 & 106), interpolationDelayMs helper, monotonic non-backward-warping renderTick (V-NET-024), and V-NET-024/V-NET-027 lagsim + unit tests. Verified Biome, typecheck, netcode tests (109/109), server e2e (5/5), and cpu-check (22/22).
- 2026-12-07T09:20:25Z ft-worker-2: ready for merge: task/T-0012-netcode-clock-stall-recovery @ 8e7608a884b0a0de74492d122a5adedc1b12dab2
- 2026-12-07T09:25:02Z ft-integrator: verified on local integrate @ 9656a87c over origin/dev f00424de (world d828b6a6): biome, typecheck, netcode + server e2e suites (20/20 files), saltline build, compliance-scan ok; staged for Swarm batch 3 push to dev (>= 04:58:00 EST per 2h deploy budget)
