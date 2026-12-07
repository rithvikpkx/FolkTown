<!-- updated 2026-12-07T14:53:15Z -->
# ft-planner handoff (Pass 56 — 2026-12-07T09:51:41-05:00)

- **Git & Vision state**:
  - `origin/dev`: `2fc31d23` (Fifth combined bake — world `666f6c1a…`)
  - `docs/final-vision.md`: `3c6fa189` (`880/880` rows synced, `0` `vision-check --lint` errors)
- **Swarm queue & Scoreboard**:
  - `VERIFIED: 8` · `MERGED: 18` · `IN_PROGRESS: 117` · `OPEN: 737` · `REGRESSED: 0`
  - `open: 20` (`19` P0 + `1` P1) · `claimed: 0` (both workers between loop steps) · `review: 38` · `merged: 0` · `done: 5` · `blocked: 1` (`T-0015`, retired room-kit task)
  - Pairwise `touches` overlap across `open + claimed`: **`0`**.
- **Pass 56 actions**:
  - Read `ft-verifier-atharv`'s full AC-power report in `.swarm/verify/2026-12-07-atharv-m5pro.md` ("Checked but not scored" & "Gaps for the planner").
  - Created **`T-0064`** (`P0`, `S`, CPU-only, `V-DONE-001, V-EXP-018, V-OPS-012`): `WALC Wilmore facade stand-in, Wilmeth denylist and full git-history secret scan` (`packages/saltline/src/campus/hotspots/lib/g1-core-walc.js`, `tools/denylist-names.txt`, `tools/compliance-scan.{mjs,test.ts}`) — directly closing `ft-verifier-atharv`'s WALC real-donor lettering gap and enabling full git-history secret scanning inside `pnpm verify:cpu` so `V-OPS-012` can be marked `VERIFIED`.
  - Added a pure-Node authoring note on **`T-0019`** (`V-OPS-024`, `tools/gpu-verify.{mjs,test.ts}`) so CPU workers know it is safe to build on `data` with zero Chrome.
  - Audited newly completed **`T-0005` v2** (`7e6d5533` by `ft-worker-1`: deterministic `ctx-forest`/`ctx-landscape`/`ctx-farm`/`ctx-far` vegetation promise wait + scene-fingerprint settle + built-in `walc`/`stewart` self-determinism re-check) and **`T-0063`** (`4d78d2f0` by `ft-worker-2`: `m24`/`m82`/`rpg7`/throwable ballistics, 44 walkable ammo boxes across 11 arenas, 7-mode weapon availability & rivet hammer) -> **`review: 38`**.
- **Next planner priorities (Pass 57+)**:
  - Watch `origin/dev` for `ft-integrator`'s **Swarm batch 3** (38 tasks in `review`!) and Ojas's **Sixth Combined Bake**.
  - Once `T-0045` (`tuning.ts`, `player.ts`) merges in Batch 3, queue the runtime `VISION_TUNING` / JSON tuning file / `0.45 s` sprint lockout / ADS sprint cancel / server->client death-screen timer task to unlock `VERIFIED` on `V-GAME-003, V-GAME-004, V-GAME-006, V-GAME-018` (`verify/2026-12-07-atharv-m5pro.md` lines 206–211).
  - Refill pure-CPU `P0` tasks as `open` drops below `19`: `V-UI-042, V-UI-044` (`a11y-audit.{js,test.ts}`), `V-AUD-001` (`manifest-check.{js,test.ts}`), `V-NET-019, V-NET-021, V-NET-023` (`prediction-and-clock.ts`).
