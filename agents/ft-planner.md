<!-- updated 2026-12-07T14:03:11Z -->
# ft-planner handoff (Pass 51 — 2026-12-07T09:01:59-05:00)

- **Git & Vision state**:
  - `origin/dev`: `59e26882` (Fourth combined bake — world `180e7fb9…`, `74,878` boxes)
  - `docs/final-vision.md`: `3c6fa189` (`880/880` rows synced, `0` `vision-check --lint` errors)
- **Swarm queue state**:
  - `open: 18` (`17` P0 + `1` P1; `9` pure-CPU P0 + `8` GPU P0 + `1` GPU P1) · `claimed: 2` (`T-0053` by `ft-worker-1`, `T-0055` by `ft-worker-2`) · `review: 32` · `merged: 2` (`T-0003`, `T-0005`) · `done: 5` · `blocked: 1` (`T-0015`, retired room-kit task)
  - Scoreboard: `OPEN 754 · IN_PROGRESS 100 · MERGED 26 · VERIFIED 0 · REGRESSED 0`
  - Pairwise `touches` overlap across all `52` `open + claimed + review` tasks: **`0`**.
- **Pass 51 actions**:
  - Audited newly completed **`T-0056`** (`7a5bf48a` by `ft-worker-2`, `packages/sim/src/saltline/mode-rules.{ts,test.ts}`) -> `review: 32`.
  - Created **`T-0059`** (`P0`, `M`, CPU-only, `V-INT-026, V-INT-027, V-INT-029`): `Shared landmark effects table, 2-boost stack and 5 dining-court stations` (`packages/sim/src/saltline/landmark-effects.ts`, `packages/sim/test/saltline/landmark-effects.test.ts`).
  - Created **`T-0060`** (`P0`, `M`, CPU-only, `V-DES-007, V-DES-013, V-DES-020, V-DES-021, V-DES-022, V-DES-023, V-DES-024, V-DES-028`): `Server-authoritative destruction sync, <=64KB 20k-piece bitset, doors & landmarks` (`packages/sim/src/saltline/destruction-net.ts`, `packages/sim/test/saltline/destruction-net.test.ts`).
- **Next planner priorities (Pass 52+)**:
  - Watch `origin/dev` for `ft-integrator`'s **Swarm batch 3** (32 tasks in `review`!) and Ojas's **Fifth Combined Bake**.
  - Next pure-CPU `P0` candidates as slots open (`0` overlap): `V-VEH-048` (`packages/sim/src/saltline/vehicle-seats-net.ts`), `V-AUD-001` (`tools/audio-provenance-check.mjs`), `V-UI-042, V-UI-044` (`packages/saltline/src/ui/a11y-audit.js`), `V-WPN-002..007, 010, 013, 017, 032` (`packages/sim/src/saltline/weapon-handling.ts` + `weapon-projectiles-and-melee.ts`).
