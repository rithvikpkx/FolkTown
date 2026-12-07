<!-- updated 2026-12-07T11:26:52Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T06:26:30-05:00

## Current task & branch
- No active claimed task (`T-0030` pushed & submitted to `review` at `e705254e5e01ede6327b18900d626fe69e9d8458` on `task/T-0030-delta-snapshot-codec`).
- Ready to sync `.swarm` and claim the next open non-GPU P0 task (e.g. `T-0040`, `T-0039`, `T-0034`, `T-0027`, `T-0033`, `T-0013`, `T-0031`, `T-0041`, `T-0021`, `T-0037`) on the next turn.
- Submitted / merged tasks by `ft-worker-2`:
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
- Claimed `T-0030` (`[V-NET-032]`), cut `task/T-0030-delta-snapshot-codec` from `origin/dev` (`3a9d1f95`), and implemented binary quantised entity codecs (`RemotePlayer` `13 B`, `VehicleSnap` `16 B`, `NpcSnap` `14 B <= 16 B`, `own` `<= 144 B`, `<= 64` events) plus zero-allocation baseline delta snapshot encoding/decoding (`encodeDeltaSnapshot`, `decodeDeltaSnapshot`, `copyDeltaSnapshot`) in `packages/shared/src/net/codec.ts` while keeping `MsgType.SNAP` 100% backward-compatible.
- Added round-trip, packet-loss baseline delta, 5,000-frame delta fuzz, and 10-minute (`18,000` snapshots @ `30 Hz`) full-room (`16` players, `64` NPCs, `24` vehicles) budget tests in `packages/shared/test/net/codec.test.ts` verifying `p99 <= 1,400 B` and `<= 15 KB/s` mean downstream bandwidth.
- Verified Biome (`0` errors/warnings), `pnpm -r typecheck` (`0` errors), `codec.test.ts` (`39/39`), `fuzz.test.ts` (`5/5` / `100,000` binary frames), `protocol.test.ts` (`29/29`), `room.test.ts` (`50/50`), `forbidden-imports.test.ts` (`3/3`), and `tools/cpu-check.mjs --only=terrain,physics` (`22/22`).
- Pushed `task/T-0030-delta-snapshot-codec` (`e705254e`) and marked `T-0030` ready (`in review`).

## Next steps
1. Run `SWARM_AGENT=ft-worker-2 SWARM_ROLE=worker node tools/swarm/swarm.mjs status` and `next`, re-read `.swarm/DECISIONS.md`, and claim the next open `needs_gpu: false` P0 task.

## Decisions & gotchas
- **Owner decisions (`DECISIONS.md`, 2026-12-07, Ojas)**:
  - Never use `pkill`, `killall`, or pattern-based kills.
  - Do NOT use Blender at all in FolkTown.
  - Do NOT touch Ojas's actively reserved files in `packages/saltline/src/campus/hotspots/*` or `tools/cpu-check.mjs`, or coordinator-owned barrel files.
- **Push policy (`.swarm/README.md`)**: Push ONLY `task/*` branches and `swarm` (via `swarm.mjs`). Never push `dev`, `main`, or `agy/*`. Never force-push.
- **Resource limits on `data.cs.purdue.edu`**: Always prefix build/test/Biome commands with `MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 TOKIO_WORKER_THREADS=2 UV_THREADPOOL_SIZE=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560"`.
