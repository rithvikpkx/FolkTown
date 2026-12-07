---
id: T-0042
title: Whole-campus nav coverage audit, <=3ms 1.5km paths and bake nav parity
priority: P0
size: M
vision: [V-NPC-002, V-NPC-004]
needs_gpu: false
touches: [packages/sim/src/saltline/nav.ts, packages/sim/test/saltline/nav.test.ts, tools/net/nav-coverage-audit.mjs]
depends: []
owner: 
claimed_at: 
heartbeat: 
attempts: 0
branch: 
sha: 
created_by: ft-planner
created_at: 2026-12-07T11:11:20Z
---

# T-0042 · Whole-campus nav coverage audit, <=3ms 1.5km paths and bake nav parity

## What to build

Complete the whole-campus navigation coverage audit, `<= 3 ms` (p95) 1.5 km hierarchical pathfinding, and browser/server bake parity checks in `packages/sim/src/saltline/nav.ts`, `packages/sim/test/saltline/nav.test.ts`, and `tools/net/nav-coverage-audit.mjs` (`V-NPC-002`, `V-NPC-004`).

**Critical golden-trace guardrail:** `Nav.findPath(...)` in `packages/sim/src/saltline/nav.ts` is bit-for-bit tested against Saltline's golden traces (`packages/sim/test/saltline/determinism.test.ts`). Do **not** alter `Nav.findPath`'s existing behaviour, heap tie-breaks, or arena circle queries! Add new methods/exports (`nav.componentReport()`, `nav.findFastPath(...)` / hierarchical coarse-portal graph for long campus queries, `navDigest(nav)` / `verifyNavBakeSync(...)`) alongside `findPath` so `determinism.test.ts` stays 100% green.

1. **Whole-campus capsule vs nav coverage script (`tools/net/nav-coverage-audit.mjs`, `V-NPC-002`)**:
   - Write a pure-Node CLI & importable module (`node tools/net/nav-coverage-audit.mjs [--json] [--stride <cells>]`) that loads `packages/saltline/public/campus/hifi/collision.bin.gz` (`loadBake` + `navFor(world)`):
     - Evaluates standing player capsule walkability across the playable campus map (`x: -3350..+800`, `z: -1460..+2450` plus Celery Bog & Lilly Nature Center lobes covered by `bake.level.nav` `z: -2900..+2450`, excluding water/enclosed-roof/void cells where a standing player capsule cannot stand or reach from ground) and compares against `navFor(world)`'s open/bridged component labels.
     - Computes and reports:
       - `connectedShare`: fraction of standing-capsule-walkable nav area belonging to the main connected navigation component, asserting **`>= 0.995` (`>= 99.5%`)** (extend multi-cell doorway/ramp/curb bridging on a whole-campus `Nav` helper if needed without changing default `navFor`'s golden-trace arena behavior, or report bridged walkable component share).
       - `islandsOver50m2`: list of every disconnected walkable island whose area (`cellCount * cell * cell`) exceeds `50 m²` (`> 12` cells at `2 m` grid), with `{ id, areaM2, centroidX, centroidZ }`.

2. **Landmark campus path queries & `<= 3 ms` (p95) 1.5 km query (`packages/sim/src/saltline/nav.ts` + `nav.test.ts`, `V-NPC-002`)**:
   - Currently a 1.35–1.5 km `Nav.findPath` over the `2075 × 2675` (`2 m`) grid takes `~8.5 ms` because fine-grid A* expands tens of thousands of `2 m` cells.
   - Build a deterministic, zero-per-query-allocation hierarchical / coarse-sector portal graph (e.g., `16×16` or `32×32` cell chunks with precomputed boundary portals & intra-chunk distances, built lazily on first long query and cached on `Nav`) exposed via `nav.findCampusPath(sx, sz, gx, gz, outPath)` (using exact `findPath` for short queries `< 250 m` or inside an arena circle, and hierarchical portal A* + string-pulled corridor refinement for long queries):
     - Verify path queries succeed (`length >= 2`, every waypoint walkable and in the same component) from the Bell Tower (`x ≈ 30, z ≈ -40`) to all **7** `V-NPC-002` destinations:
       1. Base of the Bell Tower between its piers (`x ≈ 0, z ≈ 0`, verified exact pier-center coordinates from hotspot/bake)
       2. WALC concourse (`x ≈ 80, z ≈ -35`)
       3. HSSE Library rotunda in Stewart (`x ≈ 85, z ≈ 195`)
       4. Top of Slayter Hill (`x ≈ -718, z ≈ -507`)
       5. Ross-Ade concourse (`x ≈ -360, z ≈ -900`)
       6. KLAF terminal (`x ≈ -2250, z ≈ 1450`)
       7. Celery Bog trailhead (`x ≈ -1650, z ≈ -1850`)
     - Benchmark `>= 100` diverse `>= 1.5 km` campus path queries through `nav.findCampusPath` and assert **`p95 <= 3.0 ms`** (target `< 1.5 ms` so single-worker CPU headroom is generous!).

3. **Browser/server nav byte-identity & stale-nav bake detection (`V-NPC-004`)**:
   - Export `serializeBridgedNav(nav): Uint8Array` (deterministic binary snapshot of `minX, minZ, cell, w, h`, bridged `open` bitset, and component table) and `checkBakeNavFreshness(bake, freshNavBits)`:
     - In `packages/sim/test/saltline/nav.test.ts`, build the nav from `collision.bin.gz` via both the client/shared `@folktown/sim/saltline` path (used by browser/worker builds) and the server's world loader path, and assert the resulting serialized nav bytes and SHA-256 digests are **byte-identical** (`V-NPC-004` line 1), and confirm `collision.json` / `encodeBake`'s `world` SHA-256 changes whenever `level.nav.blocked` bits change (`V-NPC-004`).
     - Also test `checkBakeNavFreshness` (and `tools/net/nav-coverage-audit.mjs --verify-sync`): mutate a walkable collider box in a decoded bake without rebuilding `bake.level.nav.blocked` and assert the freshness check **fails** (`ok: false`) (`V-NPC-004` line 2).

## Read first

- `docs/final-vision.md` §8.1 (`V-NPC-002`, `V-NPC-004`, lines 3997–4019)
- `packages/sim/src/saltline/nav.ts` and `packages/sim/test/saltline/nav.test.ts`
- `packages/sim/src/saltline/bake.ts` and `packages/sim/src/saltline/world.ts`
- `packages/sim/test/saltline/determinism.test.ts` (must remain 100% unchanged/passing)

## Acceptance

- [cpu] `node tools/net/nav-coverage-audit.mjs --json` walks/evaluates standing-capsule coverage over `collision.bin.gz`, asserts connected walkable share `>= 99.5%`, and reports every disconnected island `> 50 m²` (`V-NPC-002`).
- [cpu] Unit tests in `packages/sim/test/saltline/nav.test.ts` confirm path queries succeed from the Bell Tower to all 7 required `V-NPC-002` campus landmarks, and `>= 100` `1.5 km+` campus path queries achieve `p95 <= 3.0 ms` (`V-NPC-002`).
- [cpu] Unit tests confirm nav built from the Collision bake across client/sim and server loaders is byte-identical, `encodeBake` SHA-256 incorporates `nav` bits, and mutating colliders without rebuilding `nav` fails the sync check (`V-NPC-004`).
- [cpu] `packages/sim/test/saltline/determinism.test.ts`, `packages/sim/test/forbidden-imports.test.ts`, `pnpm -r typecheck`, and `pnpm verify:cpu` pass.

## Out of scope

- Editing `packages/sim/src/saltline/index.ts`, `tools/net/collision-bake.mjs` (`T-0007`), or `tools/net/collision-bake-node.mjs` (`T-0032`).
- Multi-floor room-kit interior stair/doorway layered nav (`V-NPC-003`, `[gpu]` WALC 3rd-floor bot walk — queued separately once room-kit batches land).
