---
id: T-0040
title: Shared-rules raycast vehicle classes, entry/exit, run-over damage and replay
priority: P0
size: M
vision: [V-VEH-011, V-VEH-014, V-VEH-033, V-VEH-047]
needs_gpu: false
touches: [packages/sim/src/saltline/vehicles.ts, packages/sim/test/saltline/vehicles.test.ts]
depends: []
owner: ft-worker-2
claimed_at: 2026-12-07T11:45:32Z
heartbeat: 2026-12-07T11:45:32Z
attempts: 0
branch: task/T-0040-shared-rules-vehicles
sha: 108ba800560f9ad92b7da8fd239303fed0fb5de5
created_by: ft-planner
created_at: 2026-12-07T10:38:56Z
---

# T-0040 · Shared-rules raycast vehicle classes, entry/exit, run-over damage and replay

## What to build

Build the deterministic, server-authoritative 60 Hz shared-rules vehicle simulation module in `packages/sim/src/saltline/vehicles.ts` and `packages/sim/test/saltline/vehicles.test.ts` covering entry/exit/seats/bail-out (`V-VEH-011`), per-class raycast-wheel handling & boost (`V-VEH-014`), mode-aware run-over damage (`V-VEH-033`), and 10-minute bit-identical client/server replay (`V-VEH-047`).

Follow the strict `packages/sim/src/saltline/` portability & determinism invariants (`packages/sim/test/forbidden-imports.test.ts`):
- **Zero** imports from `@folktown/client`, `@folktown/saltline`, `@folktown/server`, `three`, `ws`, or `node:*`; **zero** `window.` / `document.`; **zero** `Math.random`, `Date.now`, or `performance.now` inside `packages/sim/src/saltline/vehicles.ts`.
- **Erasable TypeScript only** and zero per-tick heap allocations in `stepVehicle` / `stepVehicleWorld`.
- Do **not** edit `packages/sim/src/saltline/index.ts` (coordinator-owned barrel).

1. **Per-class raycast-wheel physics & handling (`V-VEH-014`, `V-VEH-006`)**:
   - Define `VEHICLE_CLASSES` with deterministic 60 Hz raycast-wheel suspension, throttle (`W`), brake/reverse (`S`), steering (`A`/`D`), handbrake (`Space`), and car-only short boost (`Shift`, active only in `'free_roam'` and `'sandbox'`) tuned so flat-asphalt performance hits every `V-VEH-014` target within `±10%`:
     - `'compact_car'`: `0–100 km/h` in `9.0 s`, top speed `170 km/h` (`4 seats`)
     - `'suv'`: `0–100 km/h` in `10.0 s`, top speed `180 km/h` (`5 seats`)
     - `'pickup'`: `0–100 km/h` in `9.5 s`, top speed `175 km/h` (`4 seats`)
     - `'sports_coupe'`: `0–100 km/h` in `5.0 s`, top speed `250 km/h` (`2 seats`)
     - `'transit_bus'` (Folktown Transit bus): `0–50 km/h` in `12.0 s`, top speed `90 km/h` (`driver + passenger seats`)
     - `'dump_truck'`: top speed `80 km/h` (`2 seats`)
     - `'excavator'`: top speed `10 km/h` (`1 seat`)
     - `'golf_cart'`: top speed `25 km/h` (`2 seats`)
     - Plus `'bike'` (top speed `30 km/h`, `1 seat`, `0.3 s` mount) and `'scooter'` (top speed `25 km/h`, `1 seat`, `0.3 s` mount) so `V-VEH-011` & `V-VEH-033` cover two-wheelers cleanly!

2. **Getting in and out, seat switching & bail-out damage (`V-VEH-011`)**:
   - Entering with `E` succeeds only within `2.5 m` of a vehicle door/mount point, takes `0.8 s` (`48` ticks at `60 Hz`) for enclosed/four-wheel vehicles and `0.3 s` (`18` ticks) for `'bike'` and `'scooter'`, and assigns the nearest free seat with driver seat (`seat 0`) prioritized when free.
   - Switching seats with keys `1–8` (`seatIndex 0..7`) moves the occupant to the target seat if it exists and is unoccupied.
   - Exiting with `E` places the player capsule on the nearest clear side (`left`, `right`, `rear`, `front`/`top` fallback) verified against an obstacle/collider query callback (`isCapsuleClear(x, y, z)`) so an exiting player is **never** placed inside a collider (refusing exit only if 100% of candidate exit offsets are blocked).
   - Exiting while vehicle speed is `> 30 km/h` triggers a bail-out that imparts momentum and deals deterministic bail-out fall/tumble damage increasing monotonically with speed above `30 km/h` (`0` bail-out damage at `<= 30 km/h`).

3. **Mode-aware run-over damage & driver credit (`V-VEH-033`)**:
   - Export `computeRunOverImpact(vehicle, victim, modeOptions)` and contact resolution:
     - In `'free_roam'`: `0` damage at every speed (`pushOnly: true`, knocks/pushes aside unharmed).
     - Below `10 km/h` in any mode: `0` damage (`pushOnly: true`).
     - In combat modes (`'ffa'`, `'tdm'`, `'snd'`, `'br'`, `'last_stand'`) and `'sandbox'`:
       - Respect friendly-fire rules (`friendlyFire: false` deals `0` damage to teammates) and spawn protection (`spawnProtected: true` deals `0` damage).
       - Cars (`'compact_car'`, `'suv'`, `'pickup'`, `'sports_coupe'`, `'golf_cart'`): damage rises linearly from `10` at `10 km/h` to `100` (lethal) at `50 km/h` (`10 + 90 * (speedKmh - 10) / 40`, clamped `>= 100` at `>= 50 km/h`).
       - Heavy vehicles (`'transit_bus'`, `'dump_truck'`, `'excavator'`): lethal (`>= 100` damage) from `25 km/h` (rising linearly from `10` at `10 km/h` to `100` at `25 km/h`).
       - `'bike'` and `'scooter'`: capped at `<= 20` max damage (rising linearly from `5` at `10 km/h` to `20` at `25–30 km/h`).
       - Credits lethal impacts to `vehicle.driverId` with cause/icon `'vehicle'` and produces knockback impulse.

4. **Deterministic 60 Hz shared-rules replay (`V-VEH-047`)**:
   - Export `VehicleCommand` (`throttle`, `brake`, `steer`, `handbrake`, `boost`, `interact`, `seatSelect`) and `stepVehicle(vehicle, cmd, dt, env)` so replaying a 10-minute (`36,000`-tick) command stream in two independent instances (simulating browser client prediction vs authoritative server) yields bit-identical position, rotation, velocity, wheel compression, and seat state.

## Read first

- `docs/final-vision.md` §10.2 (`V-VEH-011`, `V-VEH-014`, lines 4584–4608), §10.4 (`V-VEH-033`, lines 4730–4736), and §10.6 (`V-VEH-047`, lines 4832–4840)
- `packages/sim/test/forbidden-imports.test.ts`
- `packages/sim/src/saltline/types.ts` and `packages/sim/src/saltline/vec.ts`

## Acceptance

- [cpu] Headless handling test in `packages/sim/test/saltline/vehicles.test.ts` measures flat-asphalt acceleration (`0–100 km/h` or `0–50 km/h` for `transit_bus`) and top speed for all `8` `V-VEH-014` classes (`compact_car`, `suv`, `pickup`, `sports_coupe`, `transit_bus`, `dump_truck`, `excavator`, `golf_cart`) and asserts every number is within `±10%` of `V-VEH-014`, plus car-only boost restricted to `'free_roam'` and `'sandbox'` (`V-VEH-014`).
- [cpu] Entry/exit unit tests cover `2.5 m` entry distance, `0.8 s` vs `0.3 s` (`bike`/`scooter`) entry duration, driver-first nearest seat choice, `1–8` seat switching, collider-safe exit placement (never inside a collider when one side is blocked), and bail-out damage above `30 km/h` (`V-VEH-011`).
- [cpu] Table-driven Sandbox run-over test hits a standing player with car, bus/truck, and bike/scooter classes at `5`, `10`, `25`, and `50 km/h`, asserting damage within `±2` of the `V-VEH-033` formula, lethal bus/truck hits at `25 km/h`, `<= 20` cap for bike/scooter, driver kill credit with `'vehicle'` icon, spawn-protection / friendly-fire immunity, and `0` damage across all speeds in `'free_roam'` (`V-VEH-033`).
- [cpu] 10-minute (`36,000`-tick) command replay test asserts bit-identical final vehicle state across independent client-prediction and server instances, and `packages/sim/test/forbidden-imports.test.ts` passes (`V-VEH-047`).
- [cpu] `pnpm --filter @folktown/sim test`, `pnpm -r typecheck`, and `pnpm verify:cpu` pass.

## Out of scope

- Editing `packages/sim/src/saltline/index.ts` or server WebSocket room wiring (`V-VEH-048` will wire simultaneous seat-command arbitration in `packages/server` after `T-0040` merges).
- GPU 3D vehicle models, liveries, or audio (`V-VEH-001..005`, `V-AUD-018`).

## Notes / handoff
- 2026-12-07T11:45:32Z ft-worker-2: claimed
- 2026-12-07T11:55:21Z ft-worker-2: Implemented deterministic 60 Hz shared-rules vehicle simulation in packages/sim/src/saltline/vehicles.ts (V-VEH-011, V-VEH-014, V-VEH-033, V-VEH-047) + 9-test suite in packages/sim/test/saltline/vehicles.test.ts: raycast-wheel suspension & handling hitting all 8 V-VEH-014 class acceleration/top-speed specs within <1% (tolerance +/-10%) plus bike/scooter and car-only Free Roam/Sandbox boost, 2.5 m door entry (0.8 s enclosed / 0.3 s bike & scooter), driver-first nearest seat, 1-8 seat switching, collider-safe exit & >30 km/h bail-out damage, mode-aware Sandbox/Free Roam run-over damage with driver kill credit, and bit-identical 36,000-tick (10-min) client/server replay. Biome (0 warnings/errors), typecheck, forbidden-imports, and cpu-check (22/22) pass.
- 2026-12-07T11:55:23Z ft-worker-2: ready for merge: task/T-0040-shared-rules-vehicles @ 108ba800560f9ad92b7da8fd239303fed0fb5de5
