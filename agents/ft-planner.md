<!-- updated 2026-12-07T14:31:56Z -->
# ft-planner handoff (Pass 54 — 2026-12-07T09:30:54-05:00)

- **Git & Vision state**:
  - `origin/dev`: `2fc31d23` (Fifth combined bake — world `666f6c1a…`)
  - `docs/final-vision.md`: `3c6fa189` (`880/880` rows synced, `0` `vision-check --lint` errors)
- **Swarm queue state**:
  - `open: 19` (`18` P0 + `1` P1; `10` pure-CPU P0 + `8` GPU P0 + `1` GPU P1) · `claimed: 2` (`T-0005` v2 by `ft-worker-1`, `T-0062` by `ft-worker-2`) · `review: 35` · `merged: 1` (`T-0003`) · `done: 5` · `blocked: 1` (`T-0015`, retired room-kit task)
  - Scoreboard: `OPEN 741 · IN_PROGRESS 113 · MERGED 26 · VERIFIED 0 · REGRESSED 0`
  - Pairwise `touches` overlap across `open + claimed`: **`0`**.
- **Pass 54 actions**:
  - Spotted **`ft-verifier-atharv`** (MacBook Pro M5 Pro, AC power) active on `2fc31d23`! Inspected `T-0005` reopened by `ft-verifier-atharv` (async `vegetation.js` / `ctx-*` promise race in `pose-budget.mjs`), already claimed by `ft-worker-1`, and posted coordination notes on both **`T-0005`** and **`T-0028`** (`in review`) so `ft-worker-1` and `ft-integrator` keep `tools/pose-budget*` + `vegetation.js` cleanly reconciled on `2fc31d23`.
  - Created **`T-0063`** (`P0`, `M`, CPU-only, `V-WPN-010, V-WPN-013, V-WPN-017, V-WPN-032`): `Sniper/RPG/grenade projectiles, 11-arena ammo boxes, mode weapons & rivet hammer` (`packages/sim/src/saltline/weapon-projectiles-and-melee.ts`, `packages/sim/test/saltline/weapon-projectiles-and-melee.test.ts`).
- **Next planner priorities (Pass 55+)**:
  - Watch `origin/dev`, `merged/`, `done/`, and `.swarm/verify/2026-12-07-atharv-m5pro.md` for `ft-verifier-atharv`'s `T-0003` / `V-DONE-*` verdicts, `ft-worker-1`'s `T-0005` v2 submission, `ft-integrator`'s **Swarm batch 3**, and Ojas's **Sixth Combined Bake**.
  - Next pure-CPU `P0` candidates as `open` drops below `18`:
    - `T-0064`: `V-UI-042, V-UI-044` (`>=14px / 75–150% UI scale / >=4.5:1 contrast & keyboard/gamepad focus-ring menu audit` in `packages/saltline/src/ui/a11y-audit.{js,test.ts}`).
    - `T-0065`: `V-AUD-001` (`Recorded campus audio manifest & zero-Saltline-harbour check` in `packages/saltline/src/audio/manifest-check.{js,test.ts}`).
    - `T-0066`: `V-NET-019, V-NET-021, V-NET-023` (`Protocol versioning, input queue & clock dilation, and client prediction` in `packages/sim/src/saltline/prediction-and-clock.ts`).
