---
id: T-0044
title: Shared interaction E-key hold/cancel rules and SP pause vs online idle timeout
priority: P0
size: M
vision: [V-GAME-017, V-GAME-041]
needs_gpu: false
touches: [packages/sim/src/saltline/interaction.ts, packages/sim/test/saltline/interaction.test.ts]
depends: []
owner: ft-worker-2
claimed_at: 2026-12-07T12:21:52Z
heartbeat: 2026-12-07T12:21:52Z
attempts: 0
branch: task/T-0044-interaction-and-pause-idle
sha: e097e33b903a8ac18f9e33b1392b60c874c2d8d9
created_by: ft-planner
created_at: 2026-12-07T11:44:47Z
---

# T-0044 · Shared interaction E-key hold/cancel rules and SP pause vs online idle timeout

## What to build

Build the deterministic 60 Hz shared-rules interaction (`E` key) state machine and single-player pause vs online idle/away controller in `packages/sim/src/saltline/interaction.ts` and `packages/sim/test/saltline/interaction.test.ts` (`V-GAME-017`, `V-GAME-041`).

Follow the strict `packages/sim/src/saltline/` portability & determinism rules (`packages/sim/test/forbidden-imports.test.ts`):
- **Zero** imports from `@folktown/client`, `@folktown/saltline`, `@folktown/server`, `three`, `ws`, or `node:*`; **zero** `window.` / `document.`; **zero** `Math.random`, `Date.now`, or `performance.now` inside `packages/sim/src/saltline/interaction.ts`.
- **Erasable TypeScript only** and zero per-tick heap allocations in steady-state stepping.
- Do **not** edit `packages/sim/src/saltline/index.ts` (coordinator-owned barrel).

1. **Unified interaction key (`E`) target selection, hold timers & cancellation (`V-GAME-017`)**:
   - Export `INTERACTION_RANGE_M = 2.0`, `HOLD_MOVE_CANCEL_M = 0.5`, and canonical `InteractionKind` hold durations (in seconds and `60 Hz` ticks):
     - `'door'`: instant (`0 s` / `1` tick press edge)
     - `'pickup'`: instant (`0 s` / `1` tick press edge)
     - `'quest_giver'`: instant (`0 s` / `1` tick press edge)
     - `'vehicle'`: `0.8 s` (`48` ticks; `0.3 s` / `18` ticks when `subkind === 'bike' | 'scooter'`)
     - `'weapon_swap'`: `0.4 s` (`24` ticks)
     - `'revive'`: `5.0 s` (`300` ticks)
     - `'charge_plant'`: `5.0 s` (`300` ticks)
     - `'defuse'`: `7.0 s` (`420` ticks)
     - `'robot_hack'`: `6.0 s` (`360` ticks)
   - Export `selectNearestInteractable(eyePos, viewDir, candidates, maxRangeM = 2.0, minViewDot?)`:
     - Filters to usable (`usable !== false`) targets within `<= 2.0 m` (`3D` distance from player eye/interaction origin `<= 2.0 m`) and inside the player's forward view cone (`dot(viewDir, dirToTarget) >= cos(fovHalf)`), choosing the strictly nearest valid candidate (deterministic tie-break by `id`).
   - Export `InteractionState`, `createInteractionState()`, and `stepInteraction(state, actorInput, candidates, outResult)`:
     - Tracks active hold target id, anchor `(x, y, z)` where the hold started, elapsed ticks, required ticks, and normalized `progress` (`0..1`) for the HUD progress ring.
     - Completes instant targets on initial `E` press edge and timed holds on the exact tick `elapsedTicks >= requiredTicks` (e.g. `300` ticks = `5.0 s` for `'revive'`; releasing at `4.9 s` / `294` ticks cancels with `completed: false`).
     - Cancels an active hold immediately (`cancelled: true`, `cancelReason`) if the player releases `E` early, moves `> 0.5 m` from the hold anchor, fires (`firing: true` / `Btn.ATTACK`), takes a knock-down (`knockedDown: true`), or the target becomes unusable or moves beyond `2.0 m`.

2. **Single-player pause freeze vs online 60 s away / 180 s seat-release rules (`V-GAME-041`)**:
   - Export `ONLINE_AWAY_SECONDS = 60` (`3,600` ticks at `60 Hz`) and `ONLINE_IDLE_KICK_SECONDS = 180` (`10,800` ticks at `60 Hz`).
   - Export `PauseController` (`createPauseController({ isOnline })`, `togglePauseMenu(ctrl)`, `shouldStepSimulation(ctrl)`):
     - In single-player (`isOnline: false`), opening the `Esc` pause menu sets `menuOpen = true` and freezes simulation stepping completely (`shouldStepSimulation === false`); provide `runPausableSteps(ctrl, frames, stepFn)` demonstrating that `30 s` (`1,800` frames) while paused advances `0` ticks and leaves every bot/player position and match clock unchanged (`V-GAME-041` line 1).
     - Online (`isOnline: true`), opening `Esc` sets `menuOpen = true` locally while `shouldStepSimulation` remains `true` (`V-GAME-041`).
   - Export `SeatIdleState` (`createSeatIdleState()`, `stepSeatIdle(state, cmdInputChanged)`):
     - Increments `idleTicks` on every `60 Hz` tick with no player input (`moveX === 0 && moveZ === 0 && buttons === 0 && yawDelta === 0 && pitchDelta === 0`); resets `idleTicks = 0` and `away = false` on any active input prior to kick.
     - At `idleTicks >= 3600` (`60.0 s`), sets `away = true` and `moveToSpectate = true` (edge-triggered `becameAway` on tick `3600`).
     - At `idleTicks >= 10800` (`180.0 s`), sets `freeSeat = true` (`V-GAME-041` line 2).

## Read first

- `docs/final-vision.md` §7.2 (`V-GAME-017`, lines 3183–3189) and §7.5 (`V-GAME-041`, lines 3354–3360)
- `packages/sim/test/forbidden-imports.test.ts`
- `packages/sim/src/saltline/types.ts` (`TICK_DT`, `Btn`, `Command`)

## Acceptance

- [cpu] Sim test in `packages/sim/test/saltline/interaction.test.ts` holds `E` on a `'revive'` target for `4.9 s` (`294` ticks) then releases and confirms the revive fails, holds for `5.0 s` (`300` ticks) and confirms it succeeds, and verifies all hold durations (`0.4 s` weapon swap, `5 s` charge plant, `7 s` defuse, `6 s` robot hack) and all cancellation causes (`> 0.5 m` movement, firing, knock-down) (`V-GAME-017`).
- [cpu] Sim test places a pickup at `1.9 m` and another at `2.1 m` in view and confirms pressing `E` takes only the `1.9 m` pickup (`V-GAME-017`).
- [cpu] Sim test pauses a single-player match with bots for `30 s` (`1,800` frames) and confirms every bot position and the match clock are unchanged; online idle test steps a seat with no input and confirms `away` + spectate trigger at `60.0 s` (`3,600` ticks) and `freeSeat` triggers at `180.0 s` (`10,800` ticks) (`V-GAME-041`).
- [cpu] `packages/sim/test/forbidden-imports.test.ts`, `pnpm --filter @folktown/sim test`, `pnpm -r typecheck`, and `pnpm verify:cpu` pass.

## Out of scope

- Editing `packages/sim/src/saltline/index.ts` or server WebSocket frame handlers (`packages/server/`).

## Notes / handoff
- 2026-12-07T12:21:52Z ft-worker-2: claimed
- 2026-12-07T12:26:41Z ft-worker-2: Implemented 60 Hz shared-rules E-key interaction target selection, hold progress & cancellation state machine (V-GAME-017) plus single-player pause freeze vs online 60 s away / 180 s seat-release rules (V-GAME-041) in packages/sim/src/saltline/interaction.ts + 6-test suite in packages/sim/test/saltline/interaction.test.ts. Verified 4.9 s fail vs 5.0 s revive success, all 9 interaction kinds/subkinds, >0.5 m / fire / knock-down cancellation, 1.9 m vs 2.1 m pickup selection, 30 s SP pause freeze, and 60 s / 180 s online idle rules. Biome (0 warnings/errors), typecheck, forbidden-imports, and cpu-check (22/22) pass.
- 2026-12-07T12:26:43Z ft-worker-2: ready for merge: task/T-0044-interaction-and-pause-idle @ e097e33b903a8ac18f9e33b1392b60c874c2d8d9
