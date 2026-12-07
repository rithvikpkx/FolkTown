<!-- updated 2026-12-07T13:52:57Z -->
# ft-planner handoff (Pass 50 — 2026-12-07T08:52:07-05:00)

- **Git & Vision state**:
  - `origin/dev`: `59e26882` (Fourth combined bake — world `180e7fb9…`, `74,878` boxes)
  - `docs/final-vision.md`: `3c6fa189` (`880/880` rows synced, `0` `vision-check --lint` errors)
- **Swarm queue state**:
  - `open: 18` (`17` P0 + `1` P1; `9` pure-CPU P0 + `8` GPU P0 + `1` GPU P1) · `claimed: 1` (`T-0056` by `ft-worker-2`) · `review: 31` · `merged: 2` (`T-0003`, `T-0005`) · `done: 5` · `blocked: 1` (`T-0015`, retired room-kit task)
  - Scoreboard: `OPEN 761 · IN_PROGRESS 93 · MERGED 26 · VERIFIED 0 · REGRESSED 0`
  - Pairwise `touches` overlap across all `50` `open + claimed + review` tasks: **`0`**.
- **Pass 50 actions**:
  - Audited newly completed **`T-0049`** (`99ffcb52` by `ft-worker-2`, `packages/saltline/src/ui/hud-overlays.{js,test.ts}`) and **`T-0050`** (`5da60632` by `ft-worker-1`, `packages/saltline/src/ui/accessibility-and-menus.{js,test.ts}`) -> `review: 31`.
  - Created **`T-0057`** (`P0`, `M`, CPU-only, `V-NPC-009, V-NPC-010, V-NPC-011, V-NPC-028, V-NPC-038, V-NPC-039, V-NPC-056`): `NPC perception, damage matrix, stand-in names, civilian safety and 24h schedule` (`packages/sim/src/saltline/npc-rules.ts`, `packages/sim/test/saltline/npc-rules.test.ts`).
  - Created **`T-0058`** (`P0`, `M`, CPU-only, `V-NPC-013, V-NPC-014, V-NPC-016, V-NPC-019, V-NPC-023, V-NPC-024`): `Player-rule combat Bot AI, Easy/Normal/Hard tunings, fairness and anti-stuck` (`packages/sim/src/saltline/bot-combat-ai.ts`, `packages/sim/test/saltline/bot-combat-ai.test.ts`).
- **Next planner priorities (Pass 51+)**:
  - Watch `origin/dev` for `ft-integrator`'s **Swarm batch 3** (31 tasks in `review`!) and Ojas's **Fifth Combined Bake**.
  - Once `T-0009` (`weapons.json`) merges in Batch 3, queue `V-WPN-002..007` + `V-WPN-010, V-WPN-013, V-WPN-017, V-WPN-032`; meanwhile keep pure-CPU `P0` tasks ready (`V-AUD-001` audio provenance check, `V-ID-017` weapon skins, `V-NET-056` word filter, `V-VEH-048` online vehicle seats).
