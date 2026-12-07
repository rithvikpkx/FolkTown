---
id: T-0004
title: P0 movement, rescue, hit-volume and tuning rules in packages/sim
priority: P0
size: M
vision: [V-GAME-002, V-GAME-003, V-GAME-004, V-GAME-005, V-GAME-006, V-GAME-007, V-GAME-008, V-GAME-016, V-GAME-018, V-GAME-020, V-GAME-021]
needs_gpu: false
touches: [packages/sim/src/saltline/player.ts, packages/sim/src/saltline/tuning.ts, packages/sim/test/saltline/vision-movement.test.ts]
depends: []
owner: ft-worker-2
claimed_at: 2026-12-07T07:00:25Z
heartbeat: 2026-12-07T07:16:00Z
attempts: 0
branch: task/T-0004-p0-movement-rescue-tuning
sha: f5fe0bab2e4a46dc166a8f0addea4780c1ea7186
merged_sha: a8d6fd7b1fe3448505d110fa9aedc9b33949cec2
created_by: ft-planner
created_at: 2026-12-07T05:15:10Z
---

# T-0004 · P0 movement, rescue, hit-volume and tuning rules in packages/sim

## What to build

Build the P0 movement, health, hit-volume, fall-damage, out-of-world rescue, and data-driven tuning requirements in `packages/sim/src/saltline` (`V-GAME-002`, `V-GAME-003`, `V-GAME-004`, `V-GAME-005`, `V-GAME-006`, `V-GAME-007`, `V-GAME-008`, `V-GAME-016`, `V-GAME-018`, `V-GAME-020`, `V-GAME-021`) along with a dedicated acceptance test suite `packages/sim/test/saltline/vision-movement.test.ts`.

Carefully audit `packages/sim/src/saltline/player.ts`, `tuning.ts`, `weapons.ts`, `hitbox.ts`, and `match.ts` against every requirement below, **preserving backward-compatible defaults where existing `determinism.test.ts` golden traces expect exact legacy tick behaviour**, and adding opt-in/default fields or helpers where needed so all new and existing tests pass:

1. **Deterministic 60 Hz simulation & render-rate independence (`V-GAME-002`)**:
   - Confirm / expose an interpolation helper (e.g. `interpolatePlayerState(prev, curr, alpha)` or existing snapshot lerp) that never mutates simulation state, and prove in tests that a 5-minute recorded match replays from seed + input log to within 1 mm and produces identical per-tick state whether sampled at 30, 60, or 144 fps.
2. **Tuning is data (`V-GAME-003`)**:
   - Ensure weapon mobility multiplier (`mobility`, default `1.0`, e.g. `0.85` for M249) and backward movement multiplier (`backwardScale`, default `0.82`) live in `Tuning` (`MoveTuning` / `WeaponDef`) rather than magic numbers, and changing weapon damage in tuning data changes computed TTK with no code edit.
3. **Ground speeds & multipliers (`V-GAME-004`)**:
   - Walk `3.8 m/s`, sprint `6.4 m/s`, crouch `1.9 m/s`, ADS `2.4 m/s`, backward `× 0.82` (`3.116 m/s`), scaled by equipped weapon `mobility` (`6.4 × 0.85 = 5.44 m/s` for M249).
   - Check how `player.ts` currently handles backward movement: if `determinism.test.ts` golden traces rely on legacy backward speed `1.0`, check whether golden traces move backward or if `backwardScale` should be `0.82` in `VISION_MOVE_TUNING` / `DEFAULT_MOVE_TUNING` — run `pnpm test` and `node tools/net/golden-traces.mjs campus --check` to verify! Do NOT commit re-recorded golden traces on a task branch; if changing `DEFAULT_MOVE_TUNING` alters `golden-traces.mjs --check`, note `"colliders/golden-traces affected"` on `ready` ONLY if intended, OR check `player.ts` first (Saltline may already have `0.82` or sprint-forward-only!).
4. **Acceleration, air control, sprint lockout, jump coyote/buffer, crouch (`V-GAME-005`..`008`)**:
   - Ground accel `34 m/s²`, ground decel `26 m/s²`, air accel `9 m/s²`, air drag `0.6 /s`, gravity `21 m/s²`, max fall `40 m/s`.
   - Sprint applies only when moving forward on ground and not aiming; firing/aiming cancels sprint; `0.45 s` sprint-to-fire lockout; ADS from sprint slows to aim speed within `0.35 s`.
   - Jump apex `1.0 m` (`0.98..1.02 m`), coyote time `0.12 s`, jump buffer `0.13 s`, no jump while crouched under a low ceiling.
   - Crouch capsule `1.8 m → 1.15 m`, eye `1.68 m → 1.05 m` at rate `11 /s`; stays crouched under `< 1.8 m` ceiling.
5. **Out-of-world & stuck rescue (`V-GAME-016`)**:
   - A player who falls below terrain, leaves world bounds, or is stuck inside geometry for `2 s` (`120` ticks) is moved to the nearest valid walkable point and takes `12` damage (`100 → 88` hp).
6. **Health regen per mode (`V-GAME-018`), hit volumes (`V-GAME-020`), and fall damage (`V-GAME-021`)**:
   - `100` hp; regen starts `4 s` after last damage at `25 hp/s` when `regenEnabled` is true (FFA/TDM), and `0 hp/s` when `regenEnabled` is false (Battle Royale / Search & Destroy).
   - Head sphere `r = 0.135 m` at eye (`1.68 m` / `1.05 m`), body capsule `r = 0.24 m` (`0.24..1.28 m` standing, `0.24..0.65 m` crouched), head multiplier `2.2` (`26 × 2.2 = 57.2` for M4A1), independent of cosmetic avatar/body preset.
   - Fall damage `(speed - 13) * 7` above `13 m/s` (`16 m/s → 21` damage, `12 m/s → 0`).

## Read first

- `docs/final-vision.md` §7.1–§7.3 (`V-GAME-001`..`008`, `V-GAME-016`, `V-GAME-018`, `V-GAME-020`, `V-GAME-021`, lines 3063–3220)
- `packages/sim/src/saltline/player.ts`, `tuning.ts`, `weapons.ts`, `hitbox.ts`, `match.ts`
- `packages/sim/test/saltline/player.test.ts` and `packages/sim/test/saltline/determinism.test.ts`

## Acceptance

- [cpu] `packages/sim/test/saltline/vision-movement.test.ts` directly exercises and asserts every `[cpu]` acceptance line of `V-GAME-002`, `V-GAME-003`, `V-GAME-004`, `V-GAME-005`, `V-GAME-006`, `V-GAME-007`, `V-GAME-008`, `V-GAME-016`, `V-GAME-018`, `V-GAME-020`, and `V-GAME-021` with the exact tolerances in `docs/final-vision.md`.
- [cpu] Existing unit tests (`pnpm test`), `pnpm -r typecheck`, and `pnpm verify:cpu` pass.

## Out of scope

- Editing `packages/saltline` single-player JS files or committing golden-trace files.

## Notes / handoff
- 2026-12-07T07:00:25Z ft-worker-2: claimed
- 2026-12-07T07:49:28Z ft-worker-2: Implemented P0 movement, out-of-world/stuck rescue, per-mode regen, hit-volume/cosmetic-invariance helpers, non-mutating render interpolation, and data-driven mobility/sprint-lockout/TTK tuning in player.ts and tuning.ts + 21 CPU acceptance tests in vision-movement.test.ts. Verified: Biome 0 warnings, pnpm -r typecheck green, packages/sim + netcode + shared + server tests green (room 16-seat real-bake avg 172 us, p99 366 us; course/harbour/campus golden traces all within 1e-6 m, no golden traces modified), cpu-check terrain/physics 22/22 green.
- 2026-12-07T07:49:30Z ft-worker-2: ready for merge: task/T-0004-p0-movement-rescue-tuning @ f5fe0bab2e4a46dc166a8f0addea4780c1ea7186
- 2026-12-07T08:00:16Z ft-integrator: merged to dev @ a8d6fd7b1fe3448505d110fa9aedc9b33949cec2
