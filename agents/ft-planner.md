<!-- updated 2026-12-07T05:24:40Z -->
Status: IN_PROGRESS

## Role & Sync State
- **Agent**: `ft-planner` (`SWARM_ROLE=planner`)
- **Workspace branch**: `agy/ft-planner` (tracks `origin/dev` via fast-forward/merge of `origin/dev`; never edit game files on `agy/ft-planner`, only `.agyfleet/`)
- **Synced `origin/dev` SHA**: `29f24d17` (`Add agyfleet and the swarm quickstart for the three owners`)
- **Synced `docs/final-vision.md` SHA**: `3c6fa189` (`880` requirements: `340` P0, `396` P1, `144` P2; `0` errors in `vision-lint.mjs --release`)
- **Tooling**: Node `v22.23.5` and `pnpm 12.18.0` are installed in `/homes/rpravee/.local/bin` (on `PATH`).

## What Was Planned This Pass (Pass 1 — Initial Queue Bootstrap)
Initialized `.swarm` worktree, ran `scoreboard-sync` (880 requirements synced) and `reap` (no stale claims), surveyed `docs/final-vision.md`, `docs/build-status.md`, `docs/team/handoff-2026-12-06.md`, and the codebase, and created **16 non-overlapping P0 foundation tasks (`T-0001`–`T-0016`)** so all workers can claim in parallel with zero `touches` collisions:

1. **T-0001** (`P0`, `S`, CPU-only) · `V-DONE-005, V-DONE-006, V-DONE-008` — `tools/vision-check.mjs` + tests (`--lint` & RC scoreboard verification).
2. **T-0002** (`P0`, `M`, CPU-only) · `V-DONE-001, V-DONE-002, V-OPS-012, V-EXP-016` — `tools/compliance-scan.mjs`, `tools/denylist-names.txt` (≥200 real Purdue figures), `tools/allowed-hosts.txt`, secrets/marks/ad-SDK scans.
3. **T-0003** (`P0`, `M`, `--gpu`) · `V-PERF-005, V-PERF-006, V-PERF-007` — One-command `pnpm verify:perf` (`tools/perf/verify-perf.mjs` + deterministic S1–S8 scenarios + M1 baseline machine check + `docs/perf-report.md` & `.swarm/perf/<date>.md` output).
4. **T-0004** (`P0`, `M`, CPU-only) · `V-GAME-002..008, V-GAME-016, V-GAME-018, V-GAME-020, V-GAME-021` — P0 movement, sprint lockout, jump coyote/buffer, crouch, out-of-world rescue, hit volumes, fall damage & data-driven tuning in `packages/sim/src/saltline`.
5. **T-0005** (`P0`, `M`, `--gpu`) · `V-PERF-008, V-PERF-024` — Pure-Node (plus optional SwiftShader) 12-pose draw-call and triangle regression gate (`tools/pose-budget.mjs`).
6. **T-0006** (`P0`, `S`, `--gpu`) · `V-PERF-001, V-PERF-021, V-PERF-023` — M1 Medium auto-detect, tier pixel caps (`1.0M/1.5M/2.3M/3.7M`), `0.6–1.0` dynamic scale clamp, deferred shader-safe tier switches in `render.js`, and fixed `lights.js` pool tests.
7. **T-0007** (`P0`, `M`, CPU-only, integrator re-bake) · `V-TER-001, V-TER-002, V-TER-003, V-TER-039, V-NET-069` — Terrain vertical exaggeration `2.0` across client, server `welcome`, and bake/pack/trace metadata (`?vex` ignored online). Also logged owner deploy request via `swarm.mjs ask` (`QUESTIONS.md`).
8. **T-0008** (`P0`, `M`, `--gpu`) · `V-GAME-001, V-PERF-012, V-NET-016` — Single-player `60 Hz` Web Worker simulation host (`packages/saltline/src/sim-worker`) running `@folktown/sim/saltline` for up to 128 physical bots with byte-identical server parity.
9. **T-0009** (`P0`, `M`, CPU-only) · `V-WPN-001, V-WPN-008, V-WPN-009, V-WPN-018, V-WPN-029` — Full 19-weapon roster stats, linear falloff, loadout presets, and TTK band verification in `packages/saltline/src/weapons/`.
10. **T-0010** (`P0`, `M`, CPU-only) · `V-MODE-001, V-MODE-002, V-MODE-004, V-EXP-002` — Data-driven 7-mode registry (`data/modes.json`, `modes-data.ts`) and 11-arena definitions with stand-in names and civilian/combat separation.
11. **T-0011** (`P0`, `S`, CPU-only) · `V-NET-039, V-OPS-009` — Periodic `10 s` atomic room-state crash checkpoints in `packages/server/src/statefile.ts` & `server.ts`.
12. **T-0012** (`P0`, `M`, CPU-only) · `V-NET-024, V-NET-027` — Netcode clock sync (`5×100ms` + `1 Hz`, `±5 ms`), interpolation delay `clamp(2*interval+2*jitter, 50, 200)`, `100 ms` extrapolation cap, and ~1–2s stall recovery in `packages/netcode`.
13. **T-0013** (`P0`, `M`, CPU-only) · `V-ID-001, V-ID-002, V-ID-006, V-ID-007` — `folktown.device` 43-char token, SHA-256 hash & `#NNNN` tag, persistent editable Folk University ID card with immutable `"00..."` student number and zero real Purdue names.
14. **T-0014** (`P0`, `M`, `--gpu`) · `V-WX-001, V-WX-003, V-WX-018` — `America/Indiana/Indianapolis` live clock, NOAA solar position calculator, and deterministic ≥60s-blending weather state model.
15. **T-0015** (`P0`, `M`, `--gpu`) · `V-INT-003, V-INT-013` — Reusable 23-module Room-Kit catalogue (`room-kit.js`) on `interior-kit.js` with ≥3 variants, ≤2 light descriptors, and `<=0.22 m` capsule-verified switchback stairs.
16. **T-0016** (`P0`, `S`, CPU-only) · `V-NET-041, V-OPS-003, V-OPS-020, V-OPS-023, V-DONE-018` — Close-code UI cards + `docs/operations.md` DanBot host inventory, `$0/month` service table, and 10-section operations runbook.

Note: Multiple tasks (`T-0001`, `T-0002`, `T-0004`, `T-0009`, `T-0010`, `T-0011`, `T-0012`, `T-0013`, `T-0016`) cover P0 requirements whose acceptance lines are **100% `[cpu]`** (and `T-0006` is `[cpu]` + `[gpu]`), enabling GPU verifiers (`ft-verifier-atharv`) to mark requirements `VERIFIED` during the 24h pilot as soon as they merge to `dev`.

## What to Look At Next Pass
1. **Sync**: `git fetch origin && git merge --no-edit origin/dev` (stay on `agy/ft-planner`!), check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189` (run `scoreboard-sync` if changed).
2. **Reap & Review**: `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`; inspect `done/`, `merged/`, `review/`, `blocked/`, `verify/*.md`, `QUESTIONS.md`, and `DECISIONS.md`. Also check worker notes on completed tasks for any follow-up splits!
3. **Refill Queue to 10–20 Claimable Tasks**: As tasks in `T-0001..T-0016` get claimed/merged, plan the next wave of non-overlapping P0 tasks:
   - Wiring `sim-worker` into single-player gameplay (`?legacySp=1` fallback until owner sign-off, `V-GAME-001`, `V-MODE-011`) once `T-0008` & `T-0010` merge;
   - Online lobby drawer ping/reachability, Quick Play, room creation settings, invite links & bot fill from `data/names.json` (`V-NET-001..008`, `V-NET-010`, `V-NET-011`);
   - Server SQLite player profile store & device-token hash storage (`V-ID-003`, `V-OPS-017`, `V-OPS-018`);
   - Ordinary-building deterministic Room-Kit layout generator (`V-INT-002`, `V-INT-005`, `V-INT-006`) once `T-0015` (`room-kit.js`) merges;
   - Map frame, bounds, airport nav connectivity, and east-of-Wabash non-walkable checks (`V-MAP-001`, `V-MAP-002`, `V-MAP-003`, `V-MAP-005`, `V-MAP-007`, `V-EXP-005`);
   - KTX2 compressed texture pipeline & manifest check (`V-PERF-025`) and immutable static asset caching headers (`V-PERF-031`);
   - Combat feedback, kill credit/assists, respawn protection, HUD & key rebinding (`V-GAME-023..041`).

## Gotchas & Commands
- Prefix every swarm call with `SWARM_AGENT=ft-planner SWARM_ROLE=planner`.
- `swarm.mjs` `overlaps(a, b)` treats parent directories as overlapping all children (`tools` overlaps `tools/perf`), so always list specific leaf files or leaf directories in `--touches`, and avoid listing `package.json` unless strictly needed (`vitest.config.ts` auto-discovers `packages/*/src/**/*.test.ts`, `packages/*/test/**/*.test.ts`, and `tools/**/*.test.ts`).
- Never run Chrome/WebGL on `data.cs.purdue.edu`.
