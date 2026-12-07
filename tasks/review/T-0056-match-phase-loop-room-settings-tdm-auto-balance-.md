---
id: T-0056
title: Match phase loop, room settings, TDM auto-balance and FFA/TDM rules
priority: P0
size: M
vision: [V-MODE-003, V-MODE-005, V-MODE-007, V-MODE-010, V-MODE-011, V-MODE-012]
needs_gpu: false
touches: [packages/sim/src/saltline/mode-rules.ts, packages/sim/test/saltline/mode-rules.test.ts]
depends: []
owner: ft-worker-2
claimed_at: 2026-12-07T13:48:53Z
heartbeat: 2026-12-07T13:48:53Z
attempts: 0
branch: task/T-0056-match-phase-room-settings-tdm-ffa
sha: 7a5bf48a42d13bb553b3ec38c2ad4c41967de113
created_by: ft-planner
created_at: 2026-12-07T13:36:35Z
---

# T-0056 · Match phase loop, room settings, TDM auto-balance and FFA/TDM rules

## What to build

Implement the deterministic match phase state machine (`V-MODE-003`), room settings & Open-Meteo / competitive weather pinning resolver (`V-MODE-005`), mid-match join & TDM team auto-balance rules (`V-MODE-007`), and FFA / single-player Mall Brawl / TDM scoring, attribution, friendly-fire & spawn rules (`V-MODE-010`, `V-MODE-011`, `V-MODE-012`) in `packages/sim/src/saltline/mode-rules.ts` with headless `[cpu]` acceptance tests in `packages/sim/test/saltline/mode-rules.test.ts`.

**Guardrails:**
- Stay strictly inside `packages/sim/src/saltline/mode-rules.ts` and `packages/sim/test/saltline/mode-rules.test.ts`. Do **not** touch `packages/sim/src/saltline/index.ts` (coordinator-owned barrel) or any file owned by another task (`modes-data.ts`, `match.ts`, `bots.ts`, `free-roam.ts`, `player.ts`, `nav.ts`).
- Obey `packages/sim/test/forbidden-imports.test.ts`: zero `three`, `ws`, `node:*`, `@folktown/{client,saltline,server}`, `window.`, `document.`, `Math.random`, `Date.now`, or `performance.now` in `packages/sim/src/saltline/mode-rules.ts` (use `./rng.ts` for seeded randomness and pass any weather fetcher/snapshot in as a pure parameter).

1. **Match phase loop (`V-MODE-003`)**:
   - Export `WARMUP_DURATION_S = 15`, `SCOREBOARD_DURATION_S = 10`, and `createMatchPhaseController(settings)`:
     - Match modes (`'ffa'`, `'tdm'`, `'search-and-destroy'`, `'battle-royale'`, `'last-stand'`) step through `'warmup'` (`15.0 s`, movement and shooting active, zero score/stat mutations) -> `'live'` (until score limit or time limit is reached on the exact tick) -> `'scoreboard'` (`10.0 s`) -> automatic rollover into the next match's `'warmup'` in the same room with identical settings and scores reset (rotating arena between matches only when `arenaSelection === 'random'`).
     - Players joining during `'scoreboard'` are queued into and spawn on the next `'warmup'`.
     - `'free-roam'` and `'sandbox'` report `phase: 'open'` with no warmup, live timer, or scoreboard transitions.

2. **Room settings & Open-Meteo / competitive weather resolver (`V-MODE-005`)**:
   - Export `resolveRoomSettings(input, modeDefaults, weatherProviderSnapshot?)`:
     - Resolves `mode`, `arena` (explicit arena id from the 11 campus arenas or `'random'`), `scoreLimit`, `timeLimitS`, `botCount`, `botDifficulty` (`'easy' | 'normal' | 'hard' | 'brutal'`), `friendlyFire`, `weather`, and `timeOfDay`, falling back to `modeDefaults` when unset.
     - When `weather === 'live'` (default) and `playlistPinnedClearWeather` is false, resolves weather/time-of-day from `weatherProviderSnapshot` (WMO Open-Meteo mapping for West Lafayette); when host overrides `weather` (e.g. `'snow'`) that override wins unless `playlistPinnedClearWeather === true` (competitive playlist pin forces `'clear'` even when Open-Meteo reports a snowstorm).

3. **Mid-match join & TDM team auto-balance (`V-MODE-007`)**:
   - Export `resolveJoinPlacement(state, playerId)` and `onParticipantDeathAutoBalance(state, deadPlayerId)`:
     - Joining in progress enters active play in respawn modes (`'ffa'`, `'tdm'`, `'last-stand'`), enters `'spectator-until-next-round'` in `'search-and-destroy'`, and queues for `'next-match'` in `'battle-royale'`.
     - In team modes, new joiners are placed on the smaller team (`'gold'` vs `'black'`).
     - When `Math.abs(goldCount - blackCount) >= 2`, at death (or round boundary) moves one player from the larger team to the smaller team (`6 vs 4 -> 5 vs 5`), while leaving `5 vs 4` (`diff === 1`) untouched.

4. **FFA, single-player Mall Brawl & TDM rules (`V-MODE-010`, `V-MODE-011`, `V-MODE-012`)**:
   - **FFA (`V-MODE-010`)**: Default `scoreLimit = 30`, `timeLimitS = 600`, respawns (`3.0 s`) and health regeneration enabled, loadouts enabled; each elimination scores `+1`, suicides and fatal falls score `-1`; match ends on the exact tick a participant reaches `30` eliminations or at `600.0 s` (breaking level ties by fewer deaths, then earliest tick reaching the tied score, else draw).
   - **Single-player FFA "Mall Brawl" (`V-MODE-011`)**: Supports 1 human + up to 31 physical bots (`maxBots = 31`) in a fixed arena for the entire match (arena rotates only between matches when set to random); tracks per-victim damage history with a `10.0 s` attribution window (`DAMAGE_CREDIT_WINDOW_S = 10`) so every death caused or finished after combat is credited to the most recent attacker whose bullets hit the victim within the preceding `10.0 s` (pure unassisted falls > `10 s` after any hit count as self/fall).
   - **TDM "Gold vs Black" (`V-MODE-012`)**: Two teams (`'gold'` Old Gold and `'black'` Black) of up to 8 each (`8v8`), default `scoreLimit = 50` team eliminations or `timeLimitS = 600`; `friendlyFire = false` by default (teammate weapon/explosive hits deal `0` damage when `friendlyFire === false` and normal damage when `true`); `selectTdmRespawnPoint(spawns, teammates, enemies)` picks the spawn closest to living teammates while maximizing minimum distance from living enemies; `canSeeTeammateNameplateThroughWalls(distM)` returns `true` for `distM <= 60`.

## Read first

- `docs/final-vision.md` §8.1–§8.3 (`V-MODE-003`, `V-MODE-005`, `V-MODE-007`, `V-MODE-010`, `V-MODE-011`, `V-MODE-012`, lines 3615–3687)
- `packages/sim/src/saltline/match.ts`, `packages/sim/src/saltline/rng.ts`, and `packages/sim/test/forbidden-imports.test.ts`

## Acceptance

- [cpu] Bot-only FFA simulation in `packages/sim/test/saltline/mode-rules.test.ts` verifies phase transitions at `15.0 s` (`warmup -> live`, warmup kills unrecorded), exact end tick on `30th` elimination or `600.0 s` (`live -> scoreboard`), and automatic reset into a fresh `warmup` `10.0 s` later (`V-MODE-003`, `V-MODE-010`).
- [cpu] Room settings test creates a room with `TDM`, `'union'`, `30` points, `5` minutes (`300 s`), `4` `'brutal'` bots, `friendlyFire: true`, and forced `'snow'` and verifies the reported room state matches every field; also verifies default weather uses a mocked Open-Meteo response while a competitive clear-pinned playlist ignores a mocked snowstorm (`V-MODE-005`).
- [cpu] Team-balance test verifies a `6 vs 4` TDM moves one player from the 6-player team on their next death (`-> 5 vs 5`), while `5 vs 4` leaves teams unchanged (`V-MODE-007`).
- [cpu] Single-player 10-minute Mall Brawl simulation (human + up to 31 bots, fixed arena throughout match) verifies every combat death of the player is credited to a bot whose bullets hit the player within the preceding `10.0 s` (`V-MODE-011`).
- [cpu] Bot-only `8v8` TDM simulation verifies match completion at `50` team eliminations or `600.0 s`, `0` teammate damage across thousands of friendly hits when `friendlyFire === false`, teammate-proximate / enemy-distant respawn selection, and `<= 60 m` through-wall teammate nameplate visibility (`V-MODE-012`).
- [cpu] `packages/sim/test/forbidden-imports.test.ts`, `pnpm --filter @folktown/sim test`, and `pnpm -r typecheck` pass.

## Out of scope

- Bot fill `[perf]` check (`V-MODE-006`), end-screen `[gpu]` screenshot (`V-MODE-008`), team avatar tint `[gpu]` screenshot (`V-MODE-013`), and Search & Destroy / Battle Royale / Last Stand (`V-MODE-014..034`).

## Notes / handoff
- 2026-12-07T13:48:53Z ft-worker-2: claimed
- 2026-12-07T13:55:26Z ft-worker-2: Implemented deterministic 60 Hz match phase state machine (warmup 15s -> live -> scoreboard 10s -> rollover, open sessions for Free Roam/Sandbox, V-MODE-003), room settings + Open-Meteo WMO / competitive clear-weather pin resolver (V-MODE-005), mid-match join & TDM >=2 auto-balance (V-MODE-007), death/time tie-breakers (V-MODE-008), FFA +1/-1 rules (V-MODE-010), 31-bot single-player Mall Brawl 10s bullet attribution (V-MODE-011), and 8v8 TDM friendly-fire/spawn/60m-nameplate rules (V-MODE-012) in packages/sim/src/saltline/mode-rules.ts + mode-rules.test.ts (6/6 in 247 ms). Verified Biome (0 warnings/errors), workspace typecheck, forbidden-imports (3/3), and cpu-check (22/22).
- 2026-12-07T13:55:28Z ft-worker-2: ready for merge: task/T-0056-match-phase-room-settings-tdm-ffa @ 7a5bf48a42d13bb553b3ec38c2ad4c41967de113
