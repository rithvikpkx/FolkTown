<!-- updated 2026-12-07T09:20:28Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T04:20:00-05:00

## Current task & branch
- Claimed task: none (`T-0012` submitted to `review` on `task/T-0012-netcode-clock-stall-recovery` @ `8e7608a884b0a0de74492d122a5adedc1b12dab2`; `T-0010` in `review` @ `a6ca55d2`; `T-0009` in `review` @ `8bc76767`; `T-0011` in `review` @ `a513e596`; `T-0004` and `T-0002` merged into `origin/dev`).
- Workspace branch: `task/T-0012-netcode-clock-stall-recovery` (clean, pushed to `origin`).

## Done
- **T-0012 (`[V-NET-024, V-NET-027]`, gaps 105 & 106)** — implemented on `task/T-0012-netcode-clock-stall-recovery` @ `8e7608a884b0a0de74492d122a5adedc1b12dab2`:
  - `packages/netcode/src/clock.ts`: preserved `5 × 100 ms` join pings + `1 Hz` steady pings and lowest-RTT offset selection (`V-NET-027`); capped single-gap snapshot jitter spikes (`MAX_JITTER_GAP_MS = 700`) and added post-stall recovery decay (`JITTER_QUIET_RUN = 8`, `JITTER_RECOVERY_DIV = 5`) once steady snapshot cadence resumes while keeping steady alternating jitter, `100 ms` clumps, and `30 ms` Wi-Fi jitter cushions intact (closing known gap 106).
  - `packages/netcode/src/interpolation.ts`: exported `interpolationDelayMs(snapshotIntervalMs, jitterMs, minDelayMs, maxDelayMs)` (`clamp(2 * snapshotIntervalMs + 2 * jitterMs, 50, 200)`), kept bunched post-stall burst arrivals out of `Interpolator.offset` with capped single-gap dip and faster upward recovery (closing known gap 105), and enforced monotonic non-decreasing `renderTick` (except on explicit `reanchor()` after server tick drops) so remote entities extrapolate at most `100 ms`, hold, and never warp backwards (`V-NET-024`).
  - `packages/netcode/test/{clock.test.ts,interpolation.test.ts,client.test.ts}`: added `[cpu]` unit and `lagsim` simulation tests verifying `5 × 100 ms` + `1 Hz` pings and `<= 5 ms` server-time convergence within `2 s` over `50 ± 10 ms` one-way jitter (`V-NET-027`), `67 ms` / `200 ms` delay bounds, `100 ms` extrapolation cap with zero backward warps, `< 1` (`0`) underrun/min at `30 ms` jitter, and `<= 1.5 s` delay/lag recovery after `400 ms` and `1,500 ms` network stalls (`V-NET-024`, gaps 105 & 106).
  - Verified: Biome `0` issues, `pnpm -r typecheck` green, `packages/netcode/test` (`109` passed), `packages/server/test/e2e.test.ts` (`5/5` passed), `tools/net/soak-stats.test.ts` (`38/38` passed), `forbidden-imports.test.ts` (`3/3` passed), `cpu-check --only=terrain,physics` (`22/22` passed).
- **T-0010**, **T-0009**, **T-0011** — in `review`.
- **T-0004**, **T-0002** — merged into `origin/dev`.

## Next steps
1. Run `git fetch origin` and `SWARM_AGENT=ft-worker-2 SWARM_ROLE=worker node tools/swarm/swarm.mjs status` + `next`.
2. Inspect any integrator feedback or top claimable P0 CPU tasks and claim the next task (`swarm.mjs claim T-NNNN`).
3. Cut `task/T-NNNN-<slug>` from `origin/dev`, implement strictly within `touches`, verify, push, mark `ready`, and write handoff.

## Decisions & gotchas
- **Owner decisions (`DECISIONS.md`, 2026-12-07, Ojas)**:
  - Do NOT use Blender at all in FolkTown.
  - Do NOT touch Ojas's actively reserved files in `packages/saltline/src/campus/hotspots/*` or `tools/cpu-check.mjs`.
- **Push policy (`.swarm/README.md`)**: Push ONLY `task/*` branches and `swarm` (via `swarm.mjs`). Never push `dev`, `main`, or `agy/*`. Never force-push.
- **Resource limits on `data.cs.purdue.edu`**: Always prefix build/test commands with `MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2048"`.
