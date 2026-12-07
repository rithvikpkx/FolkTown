---
id: T-0054
title: Hit confirmation, playable latency flags, drop/takeover recovery and mid-match join
priority: P0
size: M
vision: [V-NET-009, V-NET-026, V-NET-028, V-NET-037, V-NET-038]
needs_gpu: false
touches: [packages/netcode/src/client.ts, packages/netcode/src/reconnect.ts, packages/netcode/src/index.ts, packages/server/test/resilience-and-join.test.ts]
depends: []
owner: 
claimed_at: 
heartbeat: 
attempts: 0
branch: 
sha: 
created_by: ft-planner
created_at: 2026-12-07T13:21:16Z
---

# T-0054 · Hit confirmation, playable latency flags, drop/takeover recovery and mid-match join

## What to build

Implement and verify mid-match join reconstruction (`V-NET-009`), server-authoritative hit confirmation latency (`V-NET-026`), playable latency thresholds / 200 ms movement-silence pause / 6 s disconnect (`V-NET-028`), exponential-backoff drop recovery & 30 s seat hold (`V-NET-037`), and tab reload / second-tab takeover (`V-NET-038`) in `packages/netcode/src/client.ts`, `packages/netcode/src/reconnect.ts`, `packages/netcode/src/index.ts`, and `packages/server/test/resilience-and-join.test.ts`.

**Guardrails:**
- `packages/netcode/src/*` is checked by `packages/sim/test/forbidden-imports.test.ts`: keep it pure portable TypeScript (zero `three`, `ws`, `node:*`, `@folktown/client|saltline|server`, or `window.`/`document.` references).
- Do **not** touch `packages/netcode/src/clock.ts`, `interpolation.ts`, `stats.ts`, or `packages/netcode/test/*` (`T-0012` in `review` owns those paths — put all new tests in `packages/server/test/resilience-and-join.test.ts`!).
- Do **not** edit `packages/server/src/*` (`server.ts`, `room.ts`, `connection.ts` are owned by other tasks).

1. **Server-only hit confirmation & `<= 117 ms` latency at 100 ms RTT (`V-NET-026`)**:
   - In `packages/netcode/src/client.ts` (preserving 100% backward compatibility with all existing `NetClient` callers and tests):
     - Confirm local prediction only fires local impact spark/decal hooks (`predictedTick` / `predictedImpact`), while `hit` (hit marker), `damage`, `elimination` (kill feed), and own death come **exclusively** from server snapshot events (`EventType.HIT`, `EventType.ELIMINATION`).
   - In `packages/server/test/resilience-and-join.test.ts`, wire `NetClient` <-> in-process `Room` over `lagsim.ts` (`100 ms` RTT = `50 ms` each way) across `>= 100` shots:
     - Assert **`>= 95%` of hit-marker latencies (`hitCallbackTimeMs - shotInputTimeMs`) are `<= 117 ms`** (`RTT + 1 tick` at `60 Hz`) and **zero** client-side kill events ever fire when a server confirmation is dropped or absent (`V-NET-026`).

2. **Playable latency flag, 200 ms silence command pause & 6 s connection loss (`V-NET-028`)**:
   - Export in `packages/netcode/src/reconnect.ts` (and wire optional silence/quality state on `NetClient` in `client.ts` without breaking existing tests — e.g. opt-in `silenceStopMs = 200`, `lostTimeoutMs = 6000` or exposed status getters `client.connectionQualityWarning`, `client.isMovementPausedBySilence`, `client.isSilenceLost`):
     - `evaluateConnectionQuality({ rttMs, lossRate, snapshotGapMs })`: raises quality warning flag **exact** when `rttMs > 250 || lossRate > 0.05 || snapshotGapMs > 250` (`false` at `(50 ms, 0%)`, `(150 ms, 2%)`, and `(250 ms, 5%)`; `true` immediately above any threshold).
     - Movement command transmission pauses when time since last received server snapshot exceeds `200 ms` (when joined & active), resuming immediately on the next snapshot; after `6,000 ms` (`6 s`) of total silence, connection counts as lost (`V-NET-028`).
   - In `packages/server/test/resilience-and-join.test.ts`, run headless `NetClient <-> Room` lag & drop checks across all three `(RTT, loss)` pairs **`(50 ms, 0%)`**, **`(150 ms, 2%)`**, and **`(250 ms, 5%)`**, asserting smooth reconciliation, hit registration, exact quality-flag threshold transitions, `200 ms` silence movement pause, and `6 s` lost detection (`V-NET-028`).

3. **Drop recovery (`500 ms -> 5 s`, 10 retries, 30 s seat hold, 15 s keepalive) & tab reload / takeover (`V-NET-037`, `V-NET-038`)**:
   - In `packages/netcode/src/reconnect.ts` (re-exported from `packages/netcode/src/index.ts`), implement `ReconnectSupervisor`:
     - On unexpected disconnect, retries up to **`10` times** starting **`500 ms` apart and doubling up to `5,000 ms` cap** (`500, 1000, 2000, 4000, 5000, 5000, ...`).
     - Persists and reads per-room resume tokens via a storage interface (`localStorage`-compatible `{ getItem, setItem, removeItem }`), sends `15 s` idle keepalive pings, and **stops retrying immediately** (no reconnect war!) on terminal close codes including `CloseCode.TAKEN_OVER` (`4001`, `"Playing in another tab"`).
   - In `packages/server/test/resilience-and-join.test.ts`, run fast-clock / simulated-link `NetClient <-> Server/Room` tests:
     - **10 s drop vs 35 s drop (`V-NET-037`)**: Player scores an elimination (`score > 0`, custom loadout), socket drops for `10 s` -> `ReconnectSupervisor` reconnects and `welcome` has `resumed === true` with **identical seat, team, score, kills, deaths, and loadout**; when cut lasts `35 s` (`> 30 s` seat hold), rejoining seats them as a new player (`resumed === false`, reset score) (`V-NET-037`).
     - **Reload & second-tab takeover (`V-NET-038`)**: Closing & creating a fresh `NetClient` reading the same storage within `30 s` resumes the exact seat & score; opening a second `NetClient` ("tab 2") with the same stored resume token while tab 1 is still connected hands the seat cleanly to tab 2, closes tab 1 with `CloseCode.TAKEN_OVER` (`4001`), and confirms zero reconnect war over the following `10 s` (`V-NET-038`).

4. **Mid-match join reconstruction at minute 4 with 30 broken pieces & 6 moving vehicles (`V-NET-009`)**:
   - Export a deterministic mid-match join state codec/reconstructor (`encodeMidMatchJoinState` / `applyMidMatchJoinState` in `packages/netcode/src/reconnect.ts` + end-to-end simulation test in `packages/server/test/resilience-and-join.test.ts`):
     - Step an authoritative match `4 minutes` (`14,400` ticks at `60 Hz`) with `30` broken destructible piece ids (`@folktown/sim/saltline/destruction.ts` or piece bitset/id list) and `6` moving vehicles (`@folktown/sim/saltline/vehicles.ts` or `VehicleSnap` codec), join a new client mid-match, and verify that within `<= 1 s` of arrival its reconstructed room state matches the server's exact scores, timer, team, all `30` broken piece ids, and all `6` vehicle positions within **`<= 0.1 m`**, and spawns at a `>= 25 m` LOS-safe spawn within `<= 3 s` (`V-NET-009`).

## Read first

- `docs/final-vision.md` §12 (`V-NET-009`, `V-NET-026`, `V-NET-028`, `V-NET-037`, `V-NET-038`, lines 5158–5163, 5280–5297, 5368–5379)
- `packages/netcode/src/client.ts`, `packages/netcode/src/lagsim.ts`, and `packages/netcode/src/index.ts`
- `packages/server/test/e2e.test.ts` and `packages/server/test/room.test.ts` (read-only reference for fast-clock server/room harnesses)
- `packages/sim/test/forbidden-imports.test.ts`

## Acceptance

- [cpu] `100 ms` RTT netcode test measures hit-marker latency `<= 117 ms` in `>= 95%` of hits and records `0` client-side kills without a server event (`V-NET-026`).
- [cpu] Lag & drop tests pass at `(50 ms, 0%)`, `(150 ms, 2%)`, and `(250 ms, 5%)`, quality flag raises/clears at exact `250 ms / 5% / 250 ms` thresholds, movement sending pauses after `200 ms` snapshot silence, and connection marks lost at `6 s` silence (`V-NET-028`).
- [cpu] `10 s` socket cut resumes the same seat & score (`500 ms -> 5 s` 10-retry backoff, `15 s` keepalive), `35 s` socket cut rejoins as a new player, `< 30 s` reload keeps the seat, and a second tab takes over cleanly while tab 1 closes with `4001` (`TAKEN_OVER`) and stays closed (`V-NET-037`, `V-NET-038`).
- [cpu] Mid-match join test at `4 minutes` with `30` broken pieces and `6` moving vehicles verifies exact broken-piece id parity, vehicle positions within `<= 0.1 m`, and `<= 3 s` LOS-safe `>= 25 m` spawn (`V-NET-009`).
- [cpu] `packages/sim/test/forbidden-imports.test.ts`, `pnpm test`, `pnpm -r typecheck`, and `pnpm verify:cpu` pass.

## Out of scope

- Editing `packages/netcode/src/{clock,interpolation,stats}.ts` or `packages/netcode/test/*` (`T-0012` in `review`).
- Editing `packages/server/src/*`.
