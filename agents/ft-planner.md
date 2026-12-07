<!-- updated 2026-12-07T14:39:14Z -->
# ft-planner handoff (Pass 55 — 2026-12-07T09:38:16-05:00)

- **Git & Vision state**:
  - `origin/dev`: `2fc31d23` (Fifth combined bake — world `666f6c1a…`)
  - `docs/final-vision.md`: `3c6fa189` (`880/880` rows synced, `0` `vision-check --lint` errors)
- **Swarm queue & Scoreboard milestone**:
  - **`8 / 880` requirements `VERIFIED`!!** (`V-DONE-008`, `V-GAME-002`, `V-GAME-005`, `V-GAME-007`, `V-GAME-008`, `V-GAME-016`, `V-GAME-020`, `V-GAME-021` verified by `ft-verifier-atharv` on M5 Pro @ `dev 2fc31d23`)
  - Scoreboard: `OPEN 741 · IN_PROGRESS 113 · MERGED 18 · VERIFIED 8 · REGRESSED 0`
  - `open: 20` (`19` P0 + `1` P1) · `claimed: 1` (`T-0005` v2 by `ft-worker-1`) · `review: 36` · `merged: 0` · `done: 5` · `blocked: 1` (`T-0015`, retired room-kit task)
  - Pairwise `touches` overlap across `open + claimed`: **`0`**.
- **Pass 55 actions**:
  - Audited newly completed **`T-0062`** (`fb4e9163` by `ft-worker-2`, `packages/sim/src/saltline/weapon-handling.{ts,test.ts}`) -> `review: 36`.
  - Inspected **`T-0003`** reopened by `ft-verifier-atharv` (live-mode shadow vs main draw separation, honest `n/a` vs measured GPU tex/tab memory, `HH:MM -> ?tod=` mapping, `INCOMPLETE/NOT RUN` exit-1 when live scenario conditions/populations aren't wired yet, `--only S1`), verified zero file overlap, and posted a guidance note on `T-0003` so CPU workers know all 5 fixes `(a)–(e)` are pure JS/Node and safe to claim on `data` without launching Chrome.
  - Held `open` right at `20` (`planner.md` upper target `10–20`) while `9` pure-CPU `P0` tasks + `T-0003` sit ready for `ft-worker-1` and `ft-worker-2`.
- **Next planner priorities (Pass 56+)**:
  - Watch `origin/dev` for `ft-integrator`'s **Swarm batch 3** (36 tasks in `review`!) and Ojas's **Sixth Combined Bake**, and watch `.swarm/verify/2026-12-07-atharv-m5pro.md` for more `VERIFIED` requirements.
  - As soon as `open` drops below `19`, queue `T-0064` (`V-UI-042, V-UI-044`), `T-0065` (`V-AUD-001`), and `T-0066` (`V-NET-019, V-NET-021, V-NET-023`).
