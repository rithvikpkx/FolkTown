---
id: T-0045
title: Staircase walk speed, 45-deg slope slide and 40 m/s collision integrity soak
priority: P0
size: M
vision: [V-GAME-011, V-GAME-015]
needs_gpu: false
touches: [packages/sim/src/saltline/player.ts, packages/sim/src/saltline/tuning.ts, packages/sim/test/saltline/collision-integrity.test.ts]
depends: []
owner: ft-worker-2
claimed_at: 2026-12-07T12:41:59Z
heartbeat: 2026-12-07T12:41:59Z
attempts: 0
branch: task/T-0045-staircase-slope-collision-soak
sha: 3467046448f52b15ef550e986f4e9de44c332073
created_by: ft-planner
created_at: 2026-12-07T11:44:49Z
---

# T-0045 · Staircase walk speed, 45-deg slope slide and 40 m/s collision integrity soak

## What to build

Implement `45°` slope walkability / `> 45°` steep-slope sliding (`V-GAME-011`) in `packages/sim/src/saltline/player.ts` + `packages/sim/src/saltline/tuning.ts` (opt-in on `VISION_MOVE_TUNING` so Saltline golden traces stay untouched!), and add the comprehensive staircase walk-speed, slope-slide, `40 m/s` wall-penetration, and `30-minute` campus bot-unstuck soak suite in `packages/sim/test/saltline/collision-integrity.test.ts` (`V-GAME-011`, `V-GAME-015`).

**Critical golden-trace guardrail:** `DEFAULT_MOVE_TUNING` in `packages/sim/src/saltline/player.ts` is replayed tick-for-tick against Saltline's golden traces in `packages/sim/test/saltline/determinism.test.ts`. Keep `maxWalkSlopeDeg` `undefined` (disabled) on `DEFAULT_MOVE_TUNING`, and enable `maxWalkSlopeDeg: 45` on `VISION_MOVE_TUNING` in `packages/sim/src/saltline/tuning.ts` (the exact pattern used by `T-0004` for `adsCancelsSprint` and `stuckRescueTime`)! Do **not** edit `packages/sim/src/saltline/world.ts`.

1. **`0.42 m` step-up, staircase climb speed & `45°` slope limit (`V-GAME-011`)**:
   - In `packages/sim/src/saltline/player.ts` (`MoveTuning`) and `packages/sim/src/saltline/tuning.ts` (`VISION_MOVE_TUNING`):
     - Add optional `maxWalkSlopeDeg?: number` (set to `45` on `VISION_MOVE_TUNING`) and `slopeSlideAccel?: number`:
       - Estimate terrain surface normal / slope angle `theta` under the player capsule when grounded on `world` terrain (`heightAt(x ± eps, z)` and `heightAt(x, z ± eps)` when `world.terrain` or `groundHeight` varies smoothly without a flat box top directly underneath).
       - On slopes `<= maxWalkSlopeDeg` (`<= 45°`, e.g. `40°`), a standing player with zero input stays put (no downward slide) and walks uphill cleanly.
       - On slopes `> maxWalkSlopeDeg` (`> 45°`, e.g. `50°`), suppress static ground parking / project downhill gravity tangent `g * sin(theta)` along the steepest descent direction and block uphill walking climb so a player standing on a `50°` slope slides steadily down (`V-GAME-011` line 2).
     - Verify `STEP_HEIGHT = 0.42` (`world.ts`) climbs ledges `<= 0.42 m` without jumping, and ensure horizontal step-up on standard stairs (`0.15 m–0.42 m` risers, `0.28 m–0.35 m` treads, plus multi-flight campus interior/exterior staircases) preserves **`>= 90%` of `walkSpeed`** without jumping (`V-GAME-011` line 1).

2. **Swept `40 m/s` collision integrity & `30-minute` campus bot soak (`V-GAME-015`)**:
   - Add `packages/sim/test/saltline/collision-integrity.test.ts` verifying every `[cpu]` requirement of `V-GAME-011` and `V-GAME-015`:
     - **Staircase test set (`V-GAME-011`)**: Build a representative campus staircase test set (exterior plaza steps `0.16 m` riser, academic hall stairs `0.18 m` riser with landing + 180° turn, stadium bowl steps `0.38 m` riser, max-ledge `0.42 m` step run, plus real baked campus steps around Memorial Mall / Slayter / Ross-Ade in `collision.bin.gz`) and walk a bot/player up every staircase with `Btn` jump `0`, asserting zero jumps, full ascent to the top landing, and measured horizontal climb speed **`>= 0.90 * move.walkSpeed`** (`>= 90%` of walk speed), while confirming a `0.43 m+` wall blocks without jumping.
     - **Slope test (`V-GAME-011`)**: Place a player with zero movement input on a `40°` terrain slope (`VISION_MOVE_TUNING`) -> stays put over `3 s` (`180` ticks); place the same player on a `50°` terrain slope -> slides downhill continuously.
     - **`40 m/s` wall-fire test (`V-GAME-015` line 1)**: Fire a player capsule at **`40 m/s`** across `1,000` seeded trajectories/angles/offsets into every wall & obstacle type in the collision test set (`concrete` structural wall, `brick` facade, `stone` retaining wall, `wood` door, thin `0.12 m` drywall/plaster partition, `glass` curtain wall, `metal` prop/railing, acute/obtuse `BOX_PRISM` polygon walls, `90°` concave corner, floor slab, and player-to-player capsule contact) and assert **zero penetrations deeper than `0.1 m`** (`0` pass-throughs, `0` stuck states).
     - **`30-minute` campus bot-only soak (`V-GAME-015` line 2)**: Run a deterministic `30-minute` (`108,000`-tick at `60 Hz`) headless bot roam/combat soak (`8` bots steered by `Bot` + `navFor(world)` + `stepPlayer` with `VISION_MOVE_TUNING` across `packages/saltline/public/campus/hifi/collision.bin.gz`) and record **zero** bots stuck in the same spot (`3D` displacement `< 0.5 m` while commanding movement) for more than `10 s` (`600` consecutive ticks), keeping test execution fast (`< 8 s` wall time in Vitest).

## Read first

- `docs/final-vision.md` §7.2 (`V-GAME-011`, `V-GAME-015`, lines 3142–3176)
- `packages/sim/src/saltline/player.ts`, `packages/sim/src/saltline/tuning.ts`, and `packages/sim/test/saltline/vision-movement.test.ts`
- `packages/sim/src/saltline/world.ts` (read-only — do **not** edit `world.ts`)
- `packages/sim/test/saltline/determinism.test.ts` (must remain 100% green)

## Acceptance

- [cpu] Bot/player walks up every staircase in the campus navigation staircase test set without jumping and without dropping below `90%` of walk speed (`V-GAME-011`).
- [cpu] Player standing on a `50°` slope slides down; on a `40°` slope they stay put (`V-GAME-011`).
- [cpu] Firing a player at `40 m/s` into every wall type in the collision test set `1,000` times records `0` penetrations deeper than `0.1 m` (`V-GAME-015`).
- [cpu] `30-minute` (`108,000`-tick) bot-only soak across the campus `collision.bin.gz` records `0` bots stuck in the same spot for `> 10 s` (`V-GAME-015`).
- [cpu] `packages/sim/test/saltline/determinism.test.ts`, `packages/sim/test/forbidden-imports.test.ts`, `pnpm -r typecheck`, and `pnpm verify:cpu` pass.

## Out of scope

- Editing `packages/sim/src/saltline/world.ts`, `packages/sim/src/saltline/bots.ts`, or `packages/sim/src/saltline/nav.ts` (`T-0042`).

## Notes / handoff
- 2026-12-07T12:41:59Z ft-worker-2: claimed
- 2026-12-07T13:06:04Z ft-worker-2: Implemented opt-in maxWalkSlopeDeg (45 deg on VISION_MOVE_TUNING, undefined on DEFAULT_MOVE_TUNING for golden trace parity) and steep-slope downhill sliding in packages/sim/src/saltline/{player,tuning}.ts, plus staircase walk-speed, 40/50-deg slope, 1,000x 40 m/s swept wall-fire, and 30-min (108,000-tick) campus bot soak tests in packages/sim/test/saltline/collision-integrity.test.ts. Verified Biome, workspace typecheck, collision-integrity.test.ts (4/4 in 6.1s), determinism.test.ts (15/15), vision-movement.test.ts (21/21), player.test.ts (48/48), forbidden-imports.test.ts (3/3), and cpu-check (22/22).
- 2026-12-07T13:06:07Z ft-worker-2: ready for merge: task/T-0045-staircase-slope-collision-soak @ 3467046448f52b15ef550e986f4e9de44c332073
