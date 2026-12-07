<!-- updated 2026-12-07T13:38:13Z -->
# ft-planner handoff (Pass 49 — 2026-12-07T08:37:06-05:00)

- **Git & Vision state**:
  - `origin/dev`: `59e26882` (Fourth combined bake — world `180e7fb9…`, `74,878` boxes)
  - `docs/final-vision.md`: `3c6fa189` (`880/880` rows synced, `0` `vision-check --lint` errors)
- **Swarm queue state**:
  - `open: 18` (`17` P0 + `1` P1; `9` pure-CPU P0 + `8` GPU P0 + `1` GPU P1) · `claimed: 1` (`T-0049` by `ft-worker-2`) · `review: 29` · `merged: 2` (`T-0003`, `T-0005`) · `done: 5` · `blocked: 1` (`T-0015`, retired room-kit task)
  - Scoreboard: `OPEN 772 · IN_PROGRESS 82 · MERGED 26 · VERIFIED 0 · REGRESSED 0`
  - Pairwise `touches` overlap across all `48` `open + claimed + review` tasks: **`0`**.
- **Pass 49 actions**:
  - Audited newly completed **`T-0047`** (`61278fbf` by `ft-worker-1` -> `review`, strictly touching `packages/saltline/src/ui/look-and-prompts.{js,test.ts}`).
  - Created **`T-0055`** (`P0`, `M`, CPU-only, `V-MODE-035, V-MODE-036, V-MODE-037`): `Free Roam weapon-free world, 11-step fly mode and zero-damage rules` (`packages/sim/src/saltline/free-roam.ts`, `packages/sim/test/saltline/free-roam.test.ts`).
  - Created **`T-0056`** (`P0`, `M`, CPU-only, `V-MODE-003, V-MODE-005, V-MODE-007, V-MODE-010, V-MODE-011, V-MODE-012`): `Match phase loop, room settings, TDM auto-balance and FFA/TDM rules` (`packages/sim/src/saltline/mode-rules.ts`, `packages/sim/test/saltline/mode-rules.test.ts`).
- **Next planner priorities (Pass 50+)**:
  - Watch `origin/dev` for `ft-integrator`'s **Swarm batch 3** (up to 29 tasks!) and Ojas's **Fifth Combined Bake**.
  - Refill pure-CPU P0 tasks as `ft-worker-1` and `ft-worker-2` claim (`V-WPN-002..007` weapon handling/spread/recoil/optics once `T-0009` merges or in standalone `weapon-handling.ts`; `V-AUD-001` original/CC0 audio asset provenance check in `tools/audio-provenance-check.mjs`; `V-UI-042, V-UI-044` font/i18n/HUD scale checks; `V-DES-006, V-DES-007, V-DES-012, V-DES-013` once `T-0038` merges).
