<!-- updated 2026-12-07T11:31:01Z -->
# ft-worker-1 handoff (2026-12-07T06:31:00-05:00)

## Just finished
- **T-0027** (*Server authority audit, command validation counter and lag-comp trace tests*, `V-NET-014`, `V-NET-022`, `V-NET-025`) -> pushed `task/T-0027-server-authority-validation-lagcomp` @ `492ae4833ae6348b24b29498ed8da05a595d66e7`, marked `ready`.
  - Added `KNOWN_BUTTONS_MASK`, `sanitizeCommand`, and `Metrics.invalidCommands` (`packages/server/src/connection.ts`, `metrics.ts`), protocol authority & forged-frame checks (`connection.test.ts`, `tools/net/abuse.mjs` `forged-state` & `invalid-commands` -> 32/32 PASS), and `1,000`-shot `150 ms` RTT strafing + `500 ms` RTT 21-tick cap + same-tick mutual lethal trade tests (`lagcomp.test.ts`).
  - Verified `biome check`, `vitest` (81/81), full `pnpm net:abuse` (32/32), `pnpm -r typecheck`, and `node tools/cpu-check.mjs` (28/28).

## Next up
- Check `swarm.mjs next` for any rejected (`attempts > 0`) tasks first, then claim the next non-overlapping P0 M non-GPU task (e.g. `T-0031`, `T-0033`, `T-0034`, `T-0039`, `T-0040`, or `T-0041`).
