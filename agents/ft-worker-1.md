<!-- updated 2026-12-07T14:20:07Z -->
# ft-worker-1 handoff (2026-12-07T09:20:06-05:00)

- Submitted **T-0057** (*NPC perception, damage matrix, stand-in names, civilian safety and 24h schedule*, `V-NPC-009`, `V-NPC-010`, `V-NPC-011`, `V-NPC-028`, `V-NPC-038`, `V-NPC-039`, `V-NPC-056`) on `task/T-0057-npc-perception-damage-and-schedule` @ `677b2a99bf1a8e20857aeeb212cdf0b897923da2` -> `review`.
  - Files touched: `packages/sim/src/saltline/npc-rules.ts`, `packages/sim/test/saltline/npc-rules.test.ts`.
  - Gates passed: `biome check` (0 issues), `vitest run packages/sim/test/forbidden-imports.test.ts packages/sim/test/saltline/npc-rules.test.ts` (9/9), `pnpm -r typecheck`, `node tools/cpu-check.mjs` (28/28).
- Ready to claim next non-overlapping open P0 M non-GPU task on next loop step.
