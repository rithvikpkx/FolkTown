---
id: T-0061
title: Online vehicle seat arbitration, <=24B snapshot codec and smooth corrections
priority: P0
size: M
vision: [V-VEH-048, V-VEH-050, V-VEH-052]
needs_gpu: false
touches: [packages/sim/src/saltline/vehicles-net.ts, packages/sim/test/saltline/vehicles-net.test.ts]
depends: []
owner: 
claimed_at: 
heartbeat: 
attempts: 0
branch: 
sha: 
created_by: ft-planner
created_at: 2026-12-07T14:11:50Z
---

# T-0061 · Online vehicle seat arbitration, <=24B snapshot codec and smooth corrections

## What to build

Implement server-authoritative vehicle entry/exit/seat arbitration (`V-VEH-048`), the `<= 24 B` quantized vehicle snapshot codec + relevance & `<= 20 KB/s` bandwidth governor (`V-VEH-050`), and the tiered driver prediction error blender (`V-VEH-052`) in `packages/sim/src/saltline/vehicles-net.ts` with headless `[cpu]` acceptance tests in `packages/sim/test/saltline/vehicles-net.test.ts`.

**Guardrails:**
- Stay strictly inside `packages/sim/src/saltline/vehicles-net.ts` and `packages/sim/test/saltline/vehicles-net.test.ts`. Do **not** touch `packages/sim/src/saltline/index.ts` (coordinator-owned barrel) or any file owned by another task (`vehicles.ts`, `packages/shared/src/net/codec.ts`, `packages/server/*`).
- Obey `packages/sim/test/forbidden-imports.test.ts`: zero `three`, `ws`, `node:*`, `@folktown/{client,saltline,server}`, `window.`, `document.`, `Math.random`, `Date.now`, or `performance.now` anywhere in `packages/sim/src/saltline/vehicles-net.ts` (use `./rng.ts` for seeded randomness).

1. **Server-authoritative vehicle entry, exit & simultaneous seat arbitration (`V-VEH-048`)**:
   - Export `processVehicleSeatCommands(vehicles, players, commands)`:
     - Handles `'enter'`, `'exit'`, and `'seat-change'` commands judged authoritatively per tick on the server (validating entry distance, alive/unoccupied state, and safe exit position).
     - Deterministic simultaneous-request tie-break: when two or more players request the same seat (e.g. driver seat `0`) in the same tick window, commands are ordered deterministically by `(commandSubTickOrder, sequenceNumber, playerId)`: the earlier command wins the requested seat (`seat 0`), and the second requester automatically receives the next free passenger seat (`seat 1..K-1`) if available, or remains on foot if the vehicle is a 1-seater / full.
     - Updated seat assignments are emitted immediately in the very next server snapshot so every client's view of driver + passengers matches identically.

2. **24-byte vehicle snapshot codec, relevance filter & `<= 20 KB/s` bandwidth cap (`V-VEH-050`)**:
   - Export `MAX_VEHICLE_SNAPSHOT_BYTES = 24`, `MAX_VEHICLES_PER_SNAPSHOT = 64`, `GROUND_RELEVANCE_RADIUS_M = 500`, `AIRCRAFT_RELEVANCE_RADIUS_M = 3000`, `MAX_VEHICLE_BANDWIDTH_BYTES_PER_S = 20_480`, and `encodeVehicleSnapshot(vehicle)` / `decodeVehicleSnapshot(bytes)`:
     - Packs each vehicle into strictly `<= 24` bytes (`Uint8Array` of exact length `<= 24`): position quantized to `1 cm` (`0.01 m` resolution across the full campus extent `±4,000 m`, e.g. `int24` per axis -> `9 B`), quantized orientation (yaw/pitch/roll -> `4–6 B`), quantized linear velocity (`3–4 B`), 2-bit/3-bit damage stage, compact seat-occupancy bitmask/driver slot, and headlights/taillights/turn-signal/siren bit flags.
   - Export `selectVehiclesForClientSnapshot(allVehicles, clientObserver, snapshotHz, rateBudgetTracker)`:
     - Filters to ground vehicles within `500 m` or in line-of-sight and aircraft within `3,000 m`, prioritized by distance/driver status, capped at `<= 64` vehicles per snapshot, and rate-paced for distant background traffic so per-client vehicle snapshot traffic stays strictly `<= 20 KB/s` (`20,480 B/s`) in a 16-client Free Roam room with full campus traffic.

3. **Tiered smooth driver prediction corrections (`V-VEH-052`)**:
   - Export `VehiclePredictionReconciler`:
     - Compares driver's locally predicted state at the acknowledged tick (re-simulating unacknowledged driver commands forward to the current tick) against the authoritative server vehicle state:
       - Position error `< 0.5 m`: smoothly blended out over `0.200 s` (`200 ms`, zero snap).
       - Position error `0.5 m` to `5.0 m`: smoothly blended out over `0.100 s` (`100 ms`, zero snap).
       - Position error `> 5.0 m`: hard snap (`snapCount++`).
     - Under `150 ms` RTT (`9` ticks round-trip) and `1%` packet loss (with redundant recent driver commands per frame), deterministic shared physics keeps driver prediction locked to the server so `>= 95%` of `60 s` drives record `0` snaps.

## Read first

- `docs/final-vision.md` §10.6 (`V-VEH-048`, `V-VEH-050`, `V-VEH-052`, lines 4841–4870)
- `packages/sim/src/saltline/rng.ts` and `packages/sim/test/forbidden-imports.test.ts`

## Acceptance

- [cpu] Server seat-arbitration test in `packages/sim/test/saltline/vehicles-net.test.ts` sends two simultaneous driver-seat requests on the same tick for a multi-seat car (asserting 1 driver, 1 passenger, and identical seat state across all client snapshots) and for a 1-seat vehicle (asserting 1 driver and the second player left on foot), plus seat-change and exit verification (`V-VEH-048`).
- [cpu] Snapshot codec & bandwidth test verifies `encodeVehicleSnapshot` produces `<= 24` bytes (`byteLength <= 24`), round-trips position within `<= 0.005 m` (`1 cm` quantization) plus rotation, velocity, damage stage, seats, lights, and siren bits, enforces `500 m` / LOS ground & `3 km` aircraft relevance and `<= 64` vehicles/snapshot, and runs a headless 16-client Free Roam full-traffic soak asserting per-client vehicle bandwidth `<= 20 KB/s` (`V-VEH-050`).
- [cpu] Smooth-correction test verifies `< 0.5 m` errors blend over `200 ms`, `0.5–5.0 m` errors blend over `100 ms`, and `> 5.0 m` errors snap, and runs `100` seeded `60 s` drives at `150 ms` RTT and `1%` packet loss asserting `>= 95` of `100` drives record `0` snaps (`V-VEH-052`).
- [cpu] `packages/sim/test/forbidden-imports.test.ts`, `pnpm --filter @folktown/sim test`, and `pnpm -r typecheck` pass.

## Out of scope

- Vehicle 3D mesh LOD draw budgets (`V-VEH-053` `[perf]`) and editing `packages/sim/src/saltline/vehicles.ts` (`T-0040`).
