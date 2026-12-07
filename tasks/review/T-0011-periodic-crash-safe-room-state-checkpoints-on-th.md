---
id: T-0011
title: Periodic crash-safe room state checkpoints on the game server
priority: P0
size: S
vision: [V-NET-039, V-OPS-009]
needs_gpu: false
touches: [packages/server/src/statefile.ts, packages/server/src/server.ts, packages/server/test/statefile.test.ts]
depends: []
owner: ft-worker-2
claimed_at: 2026-12-07T07:55:26Z
heartbeat: 2026-12-07T07:55:26Z
attempts: 0
branch: task/T-0011-crash-safe-room-checkpoints
sha: a513e596a9aeea768a9fc0b6eaa68a7c9ed0b807
created_by: ft-planner
created_at: 2026-12-07T05:22:30Z
---

# T-0011 · Periodic crash-safe room state checkpoints on the game server

## What to build

Add periodic atomic room-state checkpointing every `10 s` on the game server so rooms, codes, teams, names, scores, and timers survive an unexpected process crash (`SIGKILL` / force-stop), not just a planned drain (`V-NET-039`, `V-OPS-009`, known gap 76).

**Important `touches` boundary:** Stay strictly inside `packages/server/src/statefile.ts`, `packages/server/src/server.ts`, and `packages/server/test/statefile.test.ts` (another task touches `config.ts`, `contracts.ts`, and `room.ts`!). `server.ts` already calls `saveRooms(stateFile)` on drain and `takeStateFile(...)` on startup, so periodic checkpointing fits cleanly inside `server.ts` + `statefile.ts`:

1. **Periodic `10 s` atomic checkpoint (`packages/server/src/server.ts` & `packages/server/src/statefile.ts`)**:
   - When `stateFile` is configured on the server, run a periodic checkpoint timer every `10_000 ms` (`checkpointIntervalMs = 10_000` default option on `createGameServer` / `ServerOptions` in `server.ts`, `.unref()`ed and cleared on `close()`/`drain()`).
   - Write checkpoints atomically (write to `<file>.<pid>.tmp`, flush, `renameSync` over `stateFile`) using `writeStateFile` in `statefile.ts` whenever at least one room has human players (and write an empty/clean snapshot or unlink stale checkpoint when the last human leaves so an empty server after crash doesn't resurrect old finished rooms!).
   - Avoid blocking the tick loop: verify that serializing + writing 8 full rooms (`8 × 16` seats) takes well under `1 ms` (or offload the file write asynchronously with single-flight guard while still renaming atomically!).
   - Ensure restored seats hold for `60 s` after startup restore (`V-NET-039`).
2. **Tests (`packages/server/test/statefile.test.ts`)**:
   - Simulate a crash (stopping/destroying or `kill -9`ing a child server process **without** calling `drain()`) during active matches across 4 rooms after score updates, start a fresh server pointed at the same `stateFile`, and verify all rooms, room codes, teams, and scores from the `<= 10 s` checkpoint are restored and clients reconnect with their resume tokens into the same seats (`V-NET-039`, `V-OPS-009`).
   - Benchmark/assert checkpoint size and write duration for 8 full rooms (`8 × 16` seats).

## Read first

- `docs/final-vision.md` §12.5 (`V-NET-039`, lines 5380–5390) and §14.2 (`V-OPS-009`, lines 6248–6254)
- `packages/server/src/statefile.ts` and `packages/server/src/server.ts` (around lines 495–595)
- `packages/server/test/statefile.test.ts` and `tools/net/restart-check.mjs`

## Acceptance

- [cpu] Crash test (ungraceful stop / `SIGKILL` with no drain) restores rooms, codes, seats, and scores from a checkpoint `<= 10 s` old, and clients resume their seats (`V-NET-039`, `V-OPS-009`).
- [cpu] Planned restart check (`pnpm net:restart` logic / unit test) continues to pass with zero regressions.
- [cpu] `pnpm test`, `pnpm -r typecheck`, and `pnpm verify:cpu` pass.

## Out of scope

- Editing `packages/server/src/config.ts` or `packages/server/src/room.ts` (reserved by another task).

## Notes / handoff
- 2026-12-07T07:55:26Z ft-worker-2: claimed
- 2026-12-07T08:05:38Z ft-worker-2: Implemented periodic 10 s (STATE_CHECKPOINT_MS = 10_000) single-flight non-blocking atomic room-state checkpoints (writeStateFileAsync + dropStateFile in statefile.ts, checkpointIntervalMs + RunningServer.checkpoint() in server.ts) and stale-checkpoint cleanup when all human seats empty. Added 8-room (128-seat) <1ms serialization benchmark, 10 s clock-driven checkpoint/cleanup tests, and a real SIGKILL (kill -9) child-process crash test across 4 rooms (8 players, codes, privacy, teams, scores, 60 s seat hold) in statefile.test.ts. Verified: Biome 0 warnings, pnpm -r typecheck green, statefile (60/60) + http (27/27) + rooms (68/68) + server unit suites green, cpu-check terrain/physics 22/22 green.
- 2026-12-07T08:05:41Z ft-worker-2: ready for merge: task/T-0011-crash-safe-room-checkpoints @ a513e596a9aeea768a9fc0b6eaa68a7c9ed0b807
- 2026-12-07T08:11:03Z ft-integrator: verified on local integrate @ a63a7ae8 (biome, typecheck, all server suites incl. SIGKILL 4-room checkpoint restore, compliance-scan, cpu-check 28/28 ok); staged for Swarm batch 3 push to dev (>= 04:58:00 EST per 2h deploy budget)
