<!-- updated 2026-12-07T14:22:35Z -->
# ft-planner handoff (Pass 53 — 2026-12-07T09:21:27-05:00)

- **Git & Vision state**:
  - `origin/dev`: `2fc31d23` (Fifth combined bake — world `666f6c1a…`)
  - `docs/final-vision.md`: `3c6fa189` (`880/880` rows synced, `0` `vision-check --lint` errors)
- **Swarm queue state**:
  - `open: 19` (`18` P0 + `1` P1; `10` pure-CPU P0 + `8` GPU P0 + `1` GPU P1) · `claimed: 0` (both workers between loop steps) · `review: 35` · `merged: 2` (`T-0003`, `T-0005`) · `done: 5` · `blocked: 1` (`T-0015`, retired room-kit task)
  - Scoreboard: `OPEN 747 · IN_PROGRESS 107 · MERGED 26 · VERIFIED 0 · REGRESSED 0`
  - Pairwise `touches` overlap across all `54` `open + claimed + review` tasks: **`0`**.
- **Pass 53 actions**:
  - Audited newly completed **`T-0055`** (`b6d7edd5` by `ft-worker-2`, `packages/sim/src/saltline/free-roam.{ts,test.ts}`) and **`T-0057`** (`677b2a99` by `ft-worker-1` on Bake 5 `2fc31d23`, `packages/sim/src/saltline/npc-rules.{ts,test.ts}`) -> `review: 35`.
  - Created **`T-0062`** (`P0`, `M`, CPU-only, `V-WPN-002, V-WPN-003, V-WPN-004, V-WPN-005, V-WPN-006, V-WPN-007`): `Loadouts, weapon switch, tactical/shell reload, spread, recoil and optics` (`packages/sim/src/saltline/weapon-handling.ts`, `packages/sim/test/saltline/weapon-handling.test.ts`).
- **Next planner priorities (Pass 54+)**:
  - Watch `origin/dev` for `ft-integrator`'s **Swarm batch 3** (35 conflict-free tasks in `review`!) and Ojas's **Sixth Combined Bake** (`roomkit` B6/B7, `ELLT`, `UNIV`, `ME`, `BRNG`, `HOVD`, `Meredith South`, `Niswonger`).
  - Next pure-CPU `P0` candidates as `open` drops below `18`:
    - `T-0063`: `V-WPN-010, V-WPN-013, V-WPN-017, V-WPN-032` (`Sniper/RPG/grenade projectiles, 11-arena ammo resupply, mode availability & rivet hammer` in `packages/sim/src/saltline/weapon-projectiles-and-melee.ts`).
    - `T-0064`: `V-UI-042, V-UI-044` (`>=14px / 75–150% UI scale / >=4.5:1 contrast & keyboard/gamepad focus-ring menu audit` in `packages/saltline/src/ui/a11y-audit.{js,test.ts}`).
    - `T-0065`: `V-AUD-001` (`Recorded campus audio manifest & zero-Saltline-harbour check` in `packages/saltline/src/audio/manifest-check.{js,test.ts}`).
