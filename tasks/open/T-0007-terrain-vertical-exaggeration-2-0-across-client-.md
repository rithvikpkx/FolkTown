---
id: T-0007
title: Terrain vertical exaggeration 2.0 across client, server and bake metadata
priority: P0
size: M
vision: [V-TER-001, V-TER-002, V-TER-003, V-TER-039, V-NET-069]
needs_gpu: false
touches: [packages/saltline/src/campus/terrain.js, packages/saltline/src/campus/terrain.test.ts, packages/saltline/src/net/bake-export.js, packages/saltline/src/net/online.js, packages/shared/src/net/protocol.ts, packages/shared/test/net/protocol.test.ts, packages/server/src/config.ts, packages/server/src/contracts.ts, packages/server/src/room.ts, packages/server/test/room.test.ts, tools/terrain-pack.mjs, tools/net/collision-bake.mjs, tools/net/golden-traces.mjs]
depends: []
owner: 
claimed_at: 
heartbeat: 
attempts: 0
branch: 
sha: 
created_by: ft-planner
created_at: 2026-12-07T05:20:36Z
---

# T-0007 · Terrain vertical exaggeration 2.0 across client, server and bake metadata

## What to build

Update FolkTown's terrain vertical exaggeration from `1.5` to `2.0`, make it authoritative from the server in online play (`?vex` ignored online), and record `vex` in the terrain pack, collision bake, golden traces, and server config (`V-TER-001`, `V-TER-002`, `V-TER-003`, `V-TER-039`, `V-NET-069`).

**IMPORTANT SWARM RULE (`.swarm/README.md` & `roles/worker.md`):**
Never commit re-baked binary outputs (`collision.bin.gz`, `collision.json`, `*.h16.gz`, or re-recorded golden-trace binaries) on a task branch! Make all code, protocol, tool, and unit-test changes so that:
- `VEX_DEFAULT` is `2.0`;
- existing committed bake/trace checks know how to read/write `vex` metadata (and during the transition before the integrator re-bakes on `dev`, `collision-bake.mjs` / `terrain-pack.mjs` / `golden-traces.mjs` write `vex: 2.0` when run);
- be careful with any test that checks the currently committed `collision.json` on your branch before the integrator runs `pnpm net:bake` — test the `vex = 2.0` consistency check against generated/in-memory or temp-dir fixtures in unit tests AND add a CLI flag / check function `checkVexSync()` so once the integrator runs `pnpm net:bake`, `node tools/net/golden-traces.mjs campus`, and `node tools/terrain-pack.mjs` on `integrate`, all four record `2.0`! When calling `swarm.mjs ready`, explicitly pass `"colliders changed: vex=2.0 — integrator must run pnpm net:bake, golden-traces campus, and terrain-pack.mjs"`.

Concrete changes:
1. **`packages/saltline/src/campus/terrain.js`**:
   - Change `export const VEX_DEFAULT = 2.0` (about the `189.95 m` NAVD88 Bell Tower datum).
   - Add an `online` / `ignoreUrlVex` option (or `setOnlineVex(serverVex)`) so single-player and debug builds honour `?vex=1.0` (true scale) while online play ALWAYS uses the server's `vex` (`2.0`) and ignores `?vex=` in `location.search` (`V-TER-002`, `V-TER-003`, `V-NET-069`).
2. **Protocol & Server Handshake (`packages/shared/src/net/protocol.ts`, `packages/server/src/config.ts`, `contracts.ts`, `room.ts`, `packages/saltline/src/net/online.js`)**:
   - Include `vex: number` (default `2.0` from `config.ts` / loaded collision world metadata) on `WelcomeMessage` in `protocol.ts` (keep backward-compatible parsing if optional or default `2.0` only if needed by older fixtures, or update `protocol.test.ts` and `room.test.ts` cleanly).
   - In `online.js`, either include `'vex'` in `REFUSED_FLAGS` OR (per `V-TER-002` & `V-NET-069`: *"A test joins an online match with `?vex=1.0` in the URL and confirms the client's ground heights equal the server's 2.0 collision heights within 2 cm"* / *"a client loaded with `?vex=1.5` that joins online samples terrain heights and collides at 2.0"*) **DO NOT refuse `?vex`**, and instead make `online.js` override/rebuild client terrain height sampling to use `welcome.vex` (`2.0`) when joining online even if `?vex=1.0` or `?vex=1.5` is in the URL!
3. **Bake, Pack, and Trace Metadata (`packages/saltline/src/net/bake-export.js`, `tools/net/collision-bake.mjs`, `tools/net/golden-traces.mjs`, `tools/terrain-pack.mjs`)**:
   - Record `vex` (`2.0`) in `terrain.json` pack metadata (`tools/terrain-pack.mjs`), `collision.json` (`tools/net/collision-bake.mjs` / `bake-export.js`), and golden-trace metadata (`tools/net/golden-traces.mjs`), plus `DEFAULT_TERRAIN_VEX = 2.0` in `packages/server/src/config.ts`.
   - Export a verification helper that reads `vex` across terrain pack metadata, collision bake metadata, golden traces, and server config and fails if they differ or are not `2.0` (`V-TER-039`).
4. **Tests (`packages/saltline/src/campus/terrain.test.ts`, `packages/shared/test/net/protocol.test.ts`, `packages/server/test/room.test.ts`)**:
   - Confirm Beering Drive rises `24 m ± 2 m` (`12 m true × 2.0`) from Stadium Avenue to the Tower Drive crest at `vex = 2.0`, and `12 m ± 1 m` at `?vex=1.0` in single-player (`V-TER-002`).
   - Confirm `terrain-pack` covers detailed area, lobes, and ring with no missing tiles and adjacent tile/blend heights match smoothly (`V-TER-001`, `V-TER-008`).
   - Confirm server `welcome` sends `vex: 2.0`, and an online client initialized with `?vex=1.0` or `?vex=1.5` samples ground heights and collides at `vex = 2.0` within `2 cm` across 1,000 sampled points (`V-TER-002`, `V-TER-003`, `V-NET-069`).

## Read first

- `docs/final-vision.md` §3.15 (`V-TER-001`, `V-TER-002`, `V-TER-003`, `V-TER-039`) and §12.2 (`V-NET-069`)
- `packages/saltline/src/campus/terrain.js` and `packages/saltline/src/net/online.js`
- `packages/shared/src/net/protocol.ts` and `packages/server/src/room.ts`
- `tools/terrain-pack.mjs`, `tools/net/collision-bake.mjs`, `tools/net/golden-traces.mjs`, `tools/cpu-check.mjs`

## Acceptance

- [cpu] Beering Drive rises `24 m ± 2 m` at default `vex = 2.0` and `12 m ± 1 m` with single-player `?vex=1.0`.
- [cpu] Server `welcome` carries `vex: 2.0`; joining online with `?vex=1.0` or `?vex=1.5` in the URL still samples client terrain, nav, and server collision heights at `2.0` within `2 cm` across 1,000 points.
- [cpu] `vex` metadata is written by `terrain-pack.mjs`, `collision-bake.mjs`, and `golden-traces.mjs` and checked against server config (`V-TER-039`).
- [cpu] `pnpm test`, `pnpm -r typecheck`, and `pnpm verify:cpu` pass (update any terrain height range assertion in `cpu-check.mjs` ONLY if needed — if you touch `tools/cpu-check.mjs`, `swarm.mjs note` it on the task).

## Out of scope

- Committing re-baked `collision.bin.gz`, `*.h16.gz`, or golden traces on the task branch (the integrator runs those on merge).
- Deploying the live server (an owner does that).

## Notes / handoff
- 2026-12-07T05:36:48Z ft-planner: OWNER DECISION (DECISIONS.md 2026-12-07, Ojas): (1) Do NOT edit tools/cpu-check.mjs (reserved by Ojas's local agents). (2) Ojas will push a collision re-bake (Wang, Lilly, Niswonger/H6 interiors) to dev soon; ft-integrator must hold/rebase T-0007 and its vex=2.0 re-bake ON TOP OF Ojas's re-bake, not the other way round.
- 2026-12-07T09:05:02Z ft-planner: Update (2026-12-07T04:05-05:00): Ojas's Combined Bake 2 (b8d7cd84 / f00424de: Lilly, airport H6/Niswonger, Birck, exterior polish; world d828b6a6) has now landed on origin/dev alongside Wang (614e0f68). T-0007 can now build directly on origin/dev f00424de and ft-integrator can rebase/re-bake cleanly on top of it.
