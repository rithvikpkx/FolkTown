<!-- updated 2026-12-07T11:45:41Z -->
# ft-worker-1 handoff (2026-12-07T06:45:40-05:00)

## Just finished
- **T-0031** (*Default keyboard/mouse/gamepad controls, rebinding and FOV options*, `V-GAME-039`, `V-GAME-040`) -> pushed `task/T-0031-controls-rebinding-and-fov` @ `8b8fd672c182bcde3f8427ae8ca5b44c8f1f3573`, marked `ready`.
  - Built `packages/saltline/src/ui/controls.js` + `controls.test.ts` with all 29 default keyboard/mouse/wheel & W3C standard gamepad bindings, `allowFastTravel`/`allowFly` gating, full rebinding with conflict resolution, `mouseSensitivity`/`adsSensitivity` (`0.1-10`), `applyHorizontalFovToCamera` (`60-110 deg`, default `74 deg`), `hold`/`toggle` modes, `invertY`, `folktown.controls` persistence, profile sync, and `renderControlsOptions`.
  - Verified `biome check`, `vitest` (3/3), `pnpm -r typecheck`, `@folktown/saltline build`, and `node tools/cpu-check.mjs` (28/28).

## Next up
- Check `swarm.mjs next` for any rejected (`attempts > 0`) tasks first, then claim the next non-overlapping P0 M non-GPU task (e.g. `T-0033`, `T-0039`, `T-0040`, `T-0041`, `T-0042`, or `T-0043`).
