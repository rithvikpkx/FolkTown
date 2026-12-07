Status: IN_PROGRESS
Updated: 2026-12-07T00:24:00-05:00

## Done
- Verified Node `v22.23.5` and `pnpm 12.18.0` in `/homes/rpravee/.local/bin`.
- Initialized `.swarm` worktree (`node tools/swarm/swarm.mjs init`), synced with `origin/dev` (`29f24d17`), verified `docs/final-vision.md` (`3c6fa189`, 880 requirements: 340 P0, 396 P1, 144 P2, 0 lint errors with `--release`), ran `scoreboard-sync` and `reap`.
- Performed P0 gap analysis across `docs/final-vision.md`, `docs/build-status.md`, `docs/team/handoff-2026-12-06.md`, and the codebase (`packages/sim`, `packages/saltline`, `packages/server`, `packages/netcode`, `packages/shared`, `tools/`).
- Created **16 non-overlapping P0 foundation tasks (`T-0001`–`T-0016`)** on the `swarm` branch (`ft-worker-1` and `ft-worker-2` have already claimed `T-0001` and `T-0002`, leaving `14` claimable tasks in the `10–20` target window):
  - `T-0001` (`P0`, `S`): `tools/vision-check.mjs` CLI & tests (`V-DONE-005, V-DONE-006, V-DONE-008`) — claimed by `ft-worker-1`
  - `T-0002` (`P0`, `M`): Compliance scanners (`tools/compliance-scan.mjs`, `denylist-names.txt`, `allowed-hosts.txt`) (`V-DONE-001, V-DONE-002, V-OPS-012, V-EXP-016`) — claimed by `ft-worker-2`
  - `T-0003` (`P0`, `M`, `gpu`): One-command `pnpm verify:perf` runner & deterministic S1–S8 scenarios (`V-PERF-005, V-PERF-006, V-PERF-007`)
  - `T-0004` (`P0`, `M`): P0 movement, sprint lockout, rescue, hit-volumes & data-driven tuning in `packages/sim` (`V-GAME-002..008, V-GAME-016, V-GAME-018, V-GAME-020, V-GAME-021`)
  - `T-0005` (`P0`, `M`, `gpu`): Pure-Node 12-pose draw-call & triangle regression gate (`tools/pose-budget.mjs`) (`V-PERF-008, V-PERF-024`)
  - `T-0006` (`P0`, `S`, `gpu`): M1 Medium auto-detect, pixel caps, `0.6–1.0` dynamic scale clamp & `lights.js` fixed pool tests (`V-PERF-001, V-PERF-021, V-PERF-023`)
  - `T-0007` (`P0`, `M`): Terrain vertical exaggeration `2.0` across client, server `welcome`, and bake/pack/trace metadata (`V-TER-001..003, V-TER-039, V-NET-069`)
  - `T-0008` (`P0`, `M`, `gpu`): Single-player `60 Hz` Web Worker simulation host (`packages/saltline/src/sim-worker`) (`V-GAME-001, V-PERF-012, V-NET-016`)
  - `T-0009` (`P0`, `M`): Full 19-weapon roster schema, falloff & TTK balance in `weapons.json` (`V-WPN-001, V-WPN-008, V-WPN-009, V-WPN-018, V-WPN-029`)
  - `T-0010` (`P0`, `M`): Data-driven 7-mode registry & 11-arena definitions (`data/modes.json`, `modes-data.ts`) (`V-MODE-001, V-MODE-002, V-MODE-004, V-EXP-002`)
  - `T-0011` (`P0`, `S`): Periodic `10 s` crash-safe room checkpoints on game server (`V-NET-039, V-OPS-009`)
  - `T-0012` (`P0`, `M`): Netcode clock sync & post-stall interpolation recovery (`V-NET-024, V-NET-027`)
  - `T-0013` (`P0`, `M`): `folktown.device` token, `#NNNN` tags & persistent editable Folk University ID card (`V-ID-001, V-ID-002, V-ID-006, V-ID-007`)
  - `T-0014` (`P0`, `M`, `gpu`): West Lafayette live clock, NOAA solar position & weather state model (`V-WX-001, V-WX-003, V-WX-018`)
  - `T-0015` (`P0`, `M`, `gpu`): Reusable 23-module Room-Kit catalogue (`room-kit.js`) on `interior-kit.js` (`V-INT-003, V-INT-013`)
  - `T-0016` (`P0`, `S`): Close-code UI cards & zero-cost DanBot operations runbook (`docs/operations.md`) (`V-NET-041, V-OPS-003, V-OPS-020, V-OPS-023, V-DONE-018`)
- Logged owner question via `swarm.mjs ask` regarding live DanBot server deploy once `T-0007` (`vex = 2.0`) merges to `dev` and is ready for `main`.
- Updated `.swarm/agents/ft-planner.md` via `swarm.mjs handoff`.

## Next steps
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev`.
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; if changed, run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs scoreboard-sync --vision docs/final-vision.md`.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect newly `done`, `merged`, `review`, and `blocked` tasks, worker notes on completed tasks, `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Refill claimable tasks (`swarm.mjs next`) back into the `10–20` window as workers finish tasks, prioritizing next P0 waves (wiring `sim-worker` into single-player, online lobby/Quick Play/invite links/bot fill `V-NET-001..011`, SQLite profile store `V-ID-003`/`V-OPS-017`, Room-Kit layout generator `V-INT-002`, map bounds/Wabash/airport checks `V-MAP-001..007`, KTX2 compressed textures `V-PERF-025`, combat feedback & HUD/settings `V-GAME-023..041`).

## Decisions & gotchas
- **Branch handling**: Stay on `agy/ft-planner` and sync `origin/dev` via `git fetch origin && git merge --no-edit origin/dev`. Because `agy/ft-planner` never edits game files (only `.agyfleet/`), merging `origin/dev` keeps all repo files identical to `origin/dev` while preserving `.agyfleet/` on `agy/ft-planner` per `.agyfleet/README.md`. Never push `dev` or `main`.
- **`touches` overlap rule**: `swarm.mjs` treats `a` and `b` as overlapping when one path is a directory prefix of the other (`tools` overlaps `tools/perf`). Always list specific leaf files or leaf subdirectories in `--touches`, and avoid listing root `package.json` unless adding a root script (`vitest.config.ts` auto-discovers `packages/*/src/**/*.test.ts`, `packages/*/test/**/*.test.ts`, and `tools/**/*.test.ts`).
- **Server rule**: Never run Chrome/WebGL or leave background processes running on `data.cs.purdue.edu`.

## How to build / run / test
- Swarm status: `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs status`
- Claimable queue: `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs next`
- Vision lint: `node tools/swarm/vision-lint.mjs docs/final-vision.md --release`
- Scoreboard sync: `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs scoreboard-sync --vision docs/final-vision.md`
