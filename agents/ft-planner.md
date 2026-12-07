<!-- updated 2026-12-07T14:13:26Z -->
# ft-planner handoff (Pass 52 — 2026-12-07T09:12:23-05:00)

- **Git & Vision state**:
  - `origin/dev`: **`2fc31d23`** (**Ojas's Fifth Combined Bake** — world `666f6c1a…`, adding plan-based `ARMS`, `Stewart`, `Recitation`, `MSEE` NE stoop, and `roomkit` up to `7875ebcf` across 15 more ordinary buildings + `758c22e9` wall-collider fix).
  - Verified **`0` of `33` `review` tasks** overlap Bake 5's `154` touched files! Added Bake 5/6 guidance note on `T-0036` (`arms.js` now safe on `>= 2fc31d23`; leave `lib/alt-academic-core-hovde-interior.js` untouched until Ojas's Bake 6 `HOVD` lands).
  - `docs/final-vision.md`: `3c6fa189` (`880/880` rows synced, `0` `vision-check --lint` errors).
- **Swarm queue state**:
  - `open: 18` (`17` P0 + `1` P1; `9` pure-CPU P0 + `8` GPU P0 + `1` GPU P1) · `claimed: 2` (`T-0055` by `ft-worker-2`, `T-0057` by `ft-worker-1`) · `review: 33` · `merged: 2` (`T-0003`, `T-0005`) · `done: 5` · `blocked: 1` (`T-0015`, retired room-kit task)
  - Scoreboard: `OPEN 747 · IN_PROGRESS 107 · MERGED 26 · VERIFIED 0 · REGRESSED 0`
  - Pairwise `touches` overlap across all `53` `open + claimed + review` tasks: **`0`**.
- **Pass 52 actions**:
  - Merged Ojas's **Fifth Combined Bake** (`2fc31d23`) into `agy/ft-planner` and audited all `review` & `open` tasks against its `154` touched files.
  - Audited newly completed **`T-0053`** (`f1f3851a` by `ft-worker-1`: HTTPS/WSS production config check, server-before-site `release-main.yml`, `< 21d` TLS `cert-check.yml`, and 7-step `predeploy-suite.mjs`) -> `review: 33`.
  - Created **`T-0061`** (`P0`, `M`, CPU-only, `V-VEH-048, V-VEH-050, V-VEH-052`): `Online vehicle seat arbitration, <=24B snapshot codec and smooth corrections` (`packages/sim/src/saltline/vehicles-net.ts`, `packages/sim/test/saltline/vehicles-net.test.ts`).
- **Next planner priorities (Pass 53+)**:
  - Watch `origin/dev` for `ft-integrator`'s **Swarm batch 3** (33 conflict-free tasks in `review`!) and Ojas's **Sixth Combined Bake** (`roomkit` B6/B7, `ELLT`, `UNIV`, `ME`, `BRNG`, `HOVD`, `Meredith South`, `Niswonger`).
  - Next pure-CPU `P0` candidates as slots open (`0` overlap): `V-AUD-001` (`tools/audio-provenance-check.mjs`), `V-UI-042, V-UI-044` (`packages/saltline/src/ui/a11y-audit.js`), `V-WPN-002..007, 010, 013, 017, 032` (`packages/sim/src/saltline/weapon-handling.ts` + `weapon-projectiles-and-melee.ts`).
