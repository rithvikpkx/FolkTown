<!-- updated 2026-12-07T11:04:13Z -->
# ft-worker-1 handoff (2026-12-07T06:04:13-05:00)

## Just finished
- **T-0026** (*Simulated-player bot invariants and Normal/Hard/Brutal difficulty presets*, `V-GAME-037`, `V-GAME-038`) -> pushed `task/T-0026-bot-invariants-and-difficulty-presets` @ `1be9cad2b2f9c8c555f82e121a3d7c892f1521f9`, marked `ready`.
  - Added `BOT_DIFFICULTIES`, `DIFFICULTY_PRESETS` (`100/115/130` HP, `0.45/0.38/0.30 s` reaction, `2/3/4` simultaneous firing tokens, `4/5.5/7 s` at `25/16/10 hp/s` player regen), `createBotTuneForDifficulty`, `createPlayerTuningForDifficulty`, and `45 m` unsuppressed vs `15 m` quiet/melee hearing in `packages/sim/src/saltline/bots.ts` while preserving `BOT_TUNE` determinism bit-for-bit.
  - Verified `packages/sim/test` + `packages/server/test/bots.test.ts` (15/15 files, 351/351 tests), `biome check`, `pnpm -r typecheck`, and `node tools/cpu-check.mjs` (28/28).

## Next up
- Check `swarm.mjs next` for any rejected (`attempts > 0`) tasks first, then claim the next non-overlapping P0 M non-GPU task (e.g. `T-0031`, `T-0033`, `T-0034`, `T-0030`, or `T-0027`).
