---
id: T-0030
title: Delta-encoded binary snapshot codec and 10-minute full-room byte budget
priority: P0
size: M
vision: [V-NET-032]
needs_gpu: false
touches: [packages/shared/src/net/codec.ts, packages/shared/test/net/codec.test.ts]
depends: []
owner: ft-worker-2
claimed_at: 2026-12-07T11:07:01Z
heartbeat: 2026-12-07T11:25:16Z
attempts: 0
branch: task/T-0030-delta-snapshot-codec
sha: e705254e5e01ede6327b18900d626fe69e9d8458
created_by: ft-planner
created_at: 2026-12-07T08:21:49Z
---

# T-0030 · Delta-encoded binary snapshot codec and 10-minute full-room byte budget

## Why

Implements binary quantised delta-encoded snapshots against the last acknowledged baseline, `<= 16 B` vehicle and NPC entity records, and a 10-minute full-room `p99 <= 1,400 B` snapshot trace verification (`V-NET-032`).

## What to build

In `packages/shared/src/net/codec.ts` and `packages/shared/test/net/codec.test.ts`:

1. **Per-entity binary quantised codecs within `V-NET-032` byte budgets**:
   - Keep existing `encodeSnapshot` / `decodeSnapshot` (`MsgType.SNAP`) 100% backward-compatible so `packages/server` and `packages/netcode` continue working with zero breakage.
   - Verify and preserve existing per-entity limits:
     - Remote player record: `<= 13 B` (`PLAYER_SNAP_BYTES = 13`);
     - Own player state: `<= 144 B` (`ownLength <= 144`);
     - Max events per snapshot: `<= 64` (`MAX_EVENTS_PER_SNAPSHOT = 64`).
   - Add quantised binary `VehicleSnap` (`<= 16 B`, e.g. `id`, `kind`, `x`/`z`/`y` at `1/256 m` or `1/64 m`, `yaw`, `speed`/`steer`, `health`/`seatMask`/`flags`) and `NpcSnap` (`<= 16 B`, e.g. `id`, `kind`, `x`/`z`/`y`, `yaw`, `anim`/`flags`) encoders, decoders, and caller-owned pool factories (`createVehicleSnap`, `createNpcSnap`) with zero steady-state heap allocation.

2. **Delta-encoded snapshot codec (`encodeDeltaSnapshot` / `decodeDeltaSnapshot`)**:
   - Encode a snapshot (`DeltaSnapshot`) relative to an optional acknowledged `baseline` (`DeltaSnapshot | null`; `baselineTick = 0` means full keyframe):
     - Unchanged entities relative to `baseline` are omitted or represented by a compact presence/changed bitmask; removed entities are signalled cleanly; changed/added players (`<= 13 B` full or smaller delta), vehicles (`<= 16 B` full or smaller delta), and NPCs (`<= 16 B` full or smaller delta) reconstruct identically on `decodeDeltaSnapshot(view, baseline, out)`!
     - Own player state (`<= 144 B`) and bounded events (`<= 64`) round-trip losslessly (within quantisation step), throwing `CodecError` on any malformed/truncated/overflowing input.
     - Zero steady-state allocations when caller reuses `Writer` and `createDeltaSnapshot()` out-objects.

3. **Strict rules**:
   - Do NOT edit `packages/shared/src/net/protocol.ts` (another task owns `protocol.ts`; define any delta frame header tag or helper constants inside `codec.ts`, which `packages/shared/src/net/index.ts` already re-exports via `export * from './codec.ts'`).

## Verification

- `MALLOC_ARENA_MAX=2 UV_THREADPOOL_SIZE=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560" nice -n 10 pnpm exec vitest run --maxWorkers=2 packages/shared/test/net/codec.test.ts packages/shared/test/net/fuzz.test.ts`
  - `[cpu]` Round-trip codec tests covering every entity type (`ownState <= 144 B`, `PlayerSnap <= 13 B`, `VehicleSnap <= 16 B`, `NpcSnap <= 16 B`, all event types up to `64` events, keyframe + multi-step delta chains + packet loss / older baseline ack + malformed input `CodecError`).
  - `[cpu]` Deterministic `10-minute` (`18,000` snapshots at `30 Hz`) full-room simulation trace (`16` human players, `64` NPCs, `24` vehicles, combat/destruction events, realistic stationary/roaming duty cycle + relevance subset) asserting:
    - per-entity encoded byte sizes strictly within `<= 13 B` (player), `<= 144 B` (own state), `<= 16 B` (vehicle), `<= 16 B` (NPC), and `<= 64` events;
    - `p99` delta-encoded snapshot size `<= 1,400 B` across the entire 10-minute full-room trace!
- `pnpm -r --workspace-concurrency=1 typecheck` and `pnpm exec biome check packages/shared/src/net/codec.ts packages/shared/test/net/codec.test.ts`.

## Notes / handoff
- 2026-12-07T11:07:01Z ft-worker-2: claimed
- 2026-12-07T11:25:58Z ft-worker-2: Implemented V-NET-032 per-entity binary quantised codecs (RemotePlayer <= 13 B, VehicleSnap 16 B <= 16 B, NpcSnap 14 B <= 16 B, ownState <= 144 B, <= 64 events) and zero-allocation baseline delta snapshot codec (encodeDeltaSnapshot / decodeDeltaSnapshot / copyDeltaSnapshot) in packages/shared/src/net/codec.ts while preserving 100% compatibility of MsgType.SNAP. Verified round-trips, packet-loss baseline deltas, 5k delta fuzz + 100k fuzz.test.ts frames, and 10-minute (18,000 snapshots @ 30 Hz) full-room trace (16 players, 64 NPCs, 24 vehicles) within p99 <= 1,400 B and mean <= 15 KB/s.
- 2026-12-07T11:26:00Z ft-worker-2: ready for merge: task/T-0030-delta-snapshot-codec @ e705254e5e01ede6327b18900d626fe69e9d8458
