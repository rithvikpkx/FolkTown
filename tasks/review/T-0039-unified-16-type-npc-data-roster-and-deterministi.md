---
id: T-0039
title: Unified 16-type NPC data roster and deterministic headless simulation
priority: P0
size: M
vision: [V-NPC-001, V-NPC-007]
needs_gpu: false
touches: [packages/sim/src/saltline/npc.ts, packages/sim/test/saltline/npc.test.ts]
depends: []
owner: ft-worker-2
claimed_at: 2026-12-07T12:03:16Z
heartbeat: 2026-12-07T12:03:16Z
attempts: 0
branch: task/T-0039-npc-roster-and-headless-sim
sha: eb8332e39f3b060af70a76885272c22baaba3d44
created_by: ft-planner
created_at: 2026-12-07T10:38:53Z
---

# T-0039 · Unified 16-type NPC data roster and deterministic headless simulation

## What to build

Build the unified 16-type NPC data roster and deterministic, per-NPC seeded headless simulation core in `packages/sim/src/saltline/npc.ts` and `packages/sim/test/saltline/npc.test.ts` (`V-NPC-001`, `V-NPC-007`).

Follow the strict `packages/sim/src/saltline/` portability & determinism rules (`packages/sim/test/forbidden-imports.test.ts`):
- **Zero** imports from `@folktown/client`, `@folktown/saltline`, `@folktown/server`, `three`, `ws`, or `node:*`; **zero** `window.` / `document.`; **zero** `Math.random`, `Date.now`, or `performance.now` inside `packages/sim/src/saltline/npc.ts`.
- **Erasable TypeScript only** (runnable directly by Node 22 without a build step) and zero per-tick heap allocations in the step loop.
- Do **not** edit `packages/sim/src/saltline/index.ts` (coordinator-owned barrel) or `packages/sim/src/saltline/bots.ts` (`T-0026`).

1. **Unified 16-type NPC roster (`V-NPC-001`)**:
   - Export `NPC_TYPES` and `NPC_ROSTER` covering the exact 16 canonical NPC types in order:
     `'bot'`, `'student'`, `'staff'`, `'vendor'`, `'crowd'`, `'campus-defence'`, `'ironvale'`, `'target'`, `'bodyguard'`, `'quest-giver'`, `'lab-robot'`, `'moonship'`, `'drone'`, `'driver'`, `'pilot'`, `'wildlife'`.
   - Every entry is a complete, typed data record (no mode-specific ad-hoc branches) specifying:
     - `id`: `NpcTypeId`
     - `models`: non-empty list of model asset ids (`readonly string[]`)
     - `animations`: non-empty animation set (`idle`, `move`, `action`, `react` clip keys)
     - `perception`: `{ sightRangeM: number; sightFovDeg: number; hearingRangeM: number }`
     - `damageRule`: `'combat' | 'invulnerable_bollard' | 'civilian_push_only' | 'destructible_machine' | 'wildlife_flee'` (e.g. `quest-giver` and `campus-defence` non-hostile bollard/protected rules, `student`/`staff`/`vendor`/`crowd` Free Roam push-only, `bot`/`ironvale`/`target`/`bodyguard`/`drone` combat health)
     - `behaviour`: behaviour tree id (`'combat_bot'`, `'campus_schedule'`, `'vendor_stall'`, `'crowd_mingle'`, `'campus_patrol'`, `'tactical_squad'`, `'vip_evade'`, `'vip_escort'`, `'quest_station'`, `'lab_patrol'`, `'delivery_rover'`, `'aerial_recon'`, `'road_driver'`, `'air_traffic'`, `'campus_wildlife'`)
     - `tier`: default simulation tier (`'full' | 'reduced' | 'abstract'`) and tier distance thresholds (`fullRadiusM: 80`, `reducedRadiusM: 300`)
     - `allowedModes`: non-empty list of canonical mode ids (`'free_roam' | 'ffa' | 'tdm' | 'snd' | 'br' | 'last_stand' | 'sandbox'`) where the type may spawn.

2. **Deterministic, per-NPC seeded headless simulation (`V-NPC-007`)**:
   - Every NPC instance owns its own seeded `Rng` (`packages/sim/src/saltline/rng.ts`) initialized deterministically from `(sessionSeed, npcId)`, stepped in fixed ascending `npcId` order at `60 Hz` (`DT = 1 / 60`) with zero wall-clock calls.
   - Implement distance/tier-aware deterministic stepping (`full` at 60 Hz, `reduced` every 6 ticks / 10 Hz, `abstract` every 60 ticks / 1 Hz) plus deterministic combat engagement & elimination resolution for combat modes (`'ffa'`, `'sandbox'`, etc.) and campus-life schedule/waypoint movement for `'free_roam'`.
   - Export:
     - `createHeadlessNpcSession(options)` (supporting `'sandbox'` with 32 Bots, `'free_roam'` with Full campus life across civilian/campus NPC types, `'ffa'` with up to 128 Bots, or any custom NPC mix)
     - `stepHeadlessNpcSession(session, ticks?)`
     - `hashHeadlessNpcState(session)` — deterministic state hash over current tick and every NPC's quantized position, velocity, yaw, health, alive/activity state, tier, and per-NPC RNG state
     - `runHeadlessFfa128(seed, maxTicks?)` — runs a headless `128`-Bot free-for-all (`scoreToWin` or last-standing/frag limit) in pure Node/sim and returns `{ winnerId, ticks, finalHash }`.

## Read first

- `docs/final-vision.md` §8.1 (`V-NPC-001`, `V-NPC-007`, `V-NPC-008`, lines 3987–4048)
- `packages/sim/test/forbidden-imports.test.ts`
- `packages/sim/src/saltline/rng.ts` and `packages/sim/src/saltline/types.ts`

## Acceptance

- [cpu] Unit test in `packages/sim/test/saltline/npc.test.ts` enumerates `NPC_ROSTER` and asserts all `16` required NPC types have complete, valid data entries (`models`, `animations`, `perception`, `damageRule`, `behaviour`, `tier`, `allowedModes`) (`V-NPC-001`).
- [cpu] `packages/sim/test/forbidden-imports.test.ts` passes with `npc.ts` inside `packages/sim/src/saltline/` (`V-NPC-001`).
- [cpu] Two headless runs of a 10-minute (`36,000`-tick) `32`-Bot `'sandbox'` match, and two headless runs of a 10-minute (`36,000`-tick) `'free_roam'` session with Full campus life, each pair with the same seed, produce identical state hashes at every `600`-tick checkpoint (`60` checkpoints each), while distinct seeds diverge (`V-NPC-007`).
- [cpu] `packages/sim/test/saltline/npc.test.ts` (executed by `pnpm test` and `pnpm verify:cpu`) runs a headless `128`-Bot free-for-all (`runHeadlessFfa128`) that finishes cleanly with a winner (`V-NPC-007`), completing the entire `npc.test.ts` file in `< 5 s`.
- [cpu] `pnpm --filter @folktown/sim test`, `pnpm -r typecheck`, and `pnpm verify:cpu` pass.

## Out of scope

- Editing `packages/sim/src/saltline/index.ts` or `packages/sim/src/saltline/bots.ts` (`T-0026`).
- Wiring the browser single-player Web Worker (`T-0008`, `V-NPC-006`) or deleting `enemies.js` (requires owner `[human]` feel sign-off per `V-NPC-001`).

## Notes / handoff
- 2026-12-07T12:03:16Z ft-worker-2: claimed
- 2026-12-07T12:08:23Z ft-worker-2: Implemented unified 16-type NPC data roster (V-NPC-001) and deterministic per-NPC seeded 60 Hz headless SOA simulation (V-NPC-007, V-NPC-008, V-NPC-010) in packages/sim/src/saltline/npc.ts + 5-test suite in packages/sim/test/saltline/npc.test.ts (2.22s total < 5s): complete 16-type roster audit, mode/damage/tier rules, 60-checkpoint 10-minute (36,000-tick) 32-Bot Sandbox & 64-NPC Free Roam bit-exact state-hash verification, and deterministic 128-Bot FFA winner completion. Biome (0 warnings/errors), typecheck, forbidden-imports, and cpu-check (22/22) pass.
- 2026-12-07T12:08:26Z ft-worker-2: ready for merge: task/T-0039-npc-roster-and-headless-sim @ eb8332e39f3b060af70a76885272c22baaba3d44
