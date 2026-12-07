---
id: T-0038
title: Destruction material classes, collider classification and permanent invariants
priority: P0
size: M
vision: [V-DES-001, V-DES-002, V-DES-005]
needs_gpu: false
touches: [packages/sim/src/saltline/destruction.ts, packages/sim/test/saltline/destruction.test.ts]
depends: []
owner: ft-worker-2
claimed_at: 2026-12-07T10:28:41Z
heartbeat: 2026-12-07T10:51:05Z
attempts: 0
branch: task/T-0038-destruction-materials-and-invariants
sha: d34ffa2bf6764e8f4f596a86aa30cc3348197cf3
created_by: ft-planner
created_at: 2026-12-07T10:26:24Z
---

# T-0038 · Destruction material classes, collider classification and permanent invariants

## What to build

Build the deterministic, pure-TypeScript destruction rules & collider-classification foundation in `packages/sim/src/saltline/destruction.ts` (`V-DES-001`, `V-DES-002`, `V-DES-005`), plus the shared-rules piece damage & stage calculator (`V-DES-003` CPU rules table) that server-authoritative destruction, breakable glass/doors/partitions, and landmark scar stages build upon.

Follow the strict `packages/sim/src/saltline/` invariants (`packages/sim/src/saltline/index.ts` lines 4–9):
- **Zero** browser, three.js, Node (`fs`/`zlib`), or clock/non-deterministic APIs (`Math.random`, `Date.now`, `performance.now`) inside `packages/sim/src/saltline/destruction.ts` (tests in `packages/sim/test/saltline/destruction.test.ts` may read `packages/saltline/public/campus/hifi/collision.bin.gz`).
- **Zero** allocation in per-tick damage/explosion hot-path helpers where feasible; **erasable TypeScript only** so Node 22 runs `.ts` directly without a build step.
- Do **not** edit `packages/sim/src/saltline/index.ts` (coordinator-owned barrel).

1. **Material classes & surface mapping (`V-DES-002`)**:
   - Define the canonical `DestructionMaterial` set and exact default health specs (`docs/final-vision.md` `V-DES-002`):
     - `'glass'`: pane default `10` HP (shatters on 1 bullet), curtain-wall tile subkind `'glass_curtain_tile'` `40` HP
     - `'drywall'`: `300` HP per `1 m²` partition panel
     - `'wood'`: door subkind `'wood_door'` `400` HP, furniture subkind `'wood_furniture'` `60–200` HP (default `130`), fence subkind `'wood_fence'` `150` HP per section
     - `'masonry'` (brick & block masonry): `1500` HP per wall panel; bullets alone deal `0.05×` (`5%`) damage
     - `'concrete_limestone'` (concrete & limestone trim): chips only, never breaks (`permanent: true`)
     - `'thin_metal'` (signs, railings, bins): `200` HP (bends then drops)
     - `'heavy_metal'` (lamp posts, hydrants): `800` HP (falls over)
     - `'fabric_plastic'` (tents, stalls, chairs): `50` HP
     - `'foliage'` (hedges & trees): never breaks (`permanent: true`, sheds leaves)
   - Implement `mapSurfaceToMaterial(surface, context?)` mapping every collider `surface` tag present in `collision.bin.gz` (`concrete`, `wood`, `metal`, `brick`, `stone`, `plaster`, `fabric`, `glass`) as well as explicit destruction surface aliases (`drywall`, `limestone`, `thin_metal`, `heavy_metal`, `plastic`, `foliage`) to a valid `DestructionMaterial`, plus `isHealthWithinClassBounds(piece)` verifying every breakable piece's `maxHealth` lies within `±50%` (`[0.5 * baseDefault, 1.5 * baseDefault]`) of its material/subkind default (`V-DES-002`).

2. **Permanent collider classes (`V-DES-005`) & full Collision-bake classification (`V-DES-001`)**:
   - Define `PermanentColliderClass` covering every `V-DES-005` never-break category:
     `'terrain'`, `'road_path_plaza'`, `'floor_slab_stair_ramp_roof'`, `'structural_column_core'`, `'elevator_shaft'`, `'landmark_outer_structure'`, `'tree_or_hedge'`, `'water_or_fountain_basin'`, `'pur1_reactor_core'`, `'world_boundary'`, `'quest_giver'`, `'union_sandbox_safe_zone'`, `'spawn_protection_room'`, `'protected_mode_objective'`, `'concrete_limestone_trim'`.
   - Implement `classifyBakeColliders(bake, options?)` over `BakeData` (`packages/sim/src/saltline/bake.ts`):
     - Every box in `bake.boxes` (`60,389` boxes in the current campus `collision.bin.gz`) is deterministically classified as either `{ kind: 'breakable', material, subkind, maxHealth }` or `{ kind: 'permanent', permanentClass, material }`.
     - Horizontal slabs/paths/stairs/roofs, world-boundary walls (`playerOnly` boundary or outer campus bounds), `concrete`/`stone` structural/trim geometry, landmark outer-wall envelopes (configurable landmark footprint/bounds list per `V-DES-013` + structural thickness/span heuristics), structural columns/cores, trees/hedges, fountain basins, and protected spawn/safe-zone volumes classify as `permanent` with a `PermanentColliderClass` strictly in `V-DES-005`.
     - Breakable glass panes/curtain tiles (`glass`), plaster/drywall partitions (`plaster`), fabric canopies/stalls (`fabric`), thin metal railings/signs/bins, breakable wood doors/fences/props, and non-landmark breakable masonry panels classify as `breakable` with `maxHealth` within `±50%` of their `V-DES-002` class default (scaling/clamping panel health to the class default band so 100% of breakable entries satisfy `V-DES-002`).

3. **Shared-rules damage calculator & headless 10,000-explosion integrity check (`V-DES-003` CPU rules + `V-DES-005`)**:
   - Implement pure shared-rules damage helpers (`computePieceDamage`, `applyPieceDamage`, `getDamageStage`) matching `V-DES-003`:
     - Attack multipliers: `'bullet'` (`1.0×` on `glass`, `wood`, `drywall`, `fabric_plastic`, `thin_metal`; `0.05×` on `masonry`; `0` on permanent), `'shotgun'` (`1.5×` on `wood` and `drywall`, `1.0×` on `glass`/`fabric_plastic`/`thin_metal`, `0.05×` on `masonry`), `'hammer'` (`4.0×` on `wood` and `drywall` — e.g. `35` base × `4.0` = `140` so a `400` HP wood door breaks in `3` hammer blows and a `300` HP drywall panel breaks in `3` or `2` blows at `>= 38` base; `1.0×` on `masonry`/`glass`/`thin_metal`/`fabric_plastic`), `'explosive'` (linear falloff `baseDamage * max(0, 1 - dist / radius)`, `1.0×` on all breakable classes, `0.5×` on landmark facade scar stages without removing colliders), and `'vehicle'` (`(massKg * speedMps * speedMps) / 2000`).
     - Pre-break damage stages: glass cracks at `<= 50%` remaining HP; wood splinters when damaged; masonry chunked holes at `<= 67%` (33% lost) and `<= 34%` (66% lost) remaining HP.
   - Implement a headless world destruction state (`createDestructionWorld(bake, options?)`, `applyExplosion(state, center, radius, maxDamage)`, `resetDestructionWorld(state)`):
     - Permanent colliders and `terrain` never break, move, or lose their collider boxes under any attack or explosion (`V-DES-005`).
     - Breaking a collider removes only that breakable collider in the match overlay (never mutating `bake.boxes` in place, so `resetDestructionWorld` restores 100% of pieces in O(n) at match start per `V-DES-001`) and can only *unblock* openings — never disconnect the `bake.level.nav` walkability graph between spawns/arenas (`V-DES-005`).

## Read first

- `docs/final-vision.md` §5.1–5.2 (`V-DES-001`, `V-DES-002`, `V-DES-003`, `V-DES-005`, `V-DES-012`, `V-DES-013`, lines 2540–2636)
- `packages/sim/src/saltline/bake.ts` (`BakeBox`, `BakeData`, `decodeBake`)
- `packages/sim/src/saltline/world.ts` and `packages/sim/src/saltline/nav.ts`
- `packages/sim/src/saltline/rng.ts` (seeded deterministic PRNG for tests)

## Acceptance

- [cpu] Data check on `packages/saltline/public/campus/hifi/collision.bin.gz` classifies every collider in `bake.boxes` as `breakable` (with a `V-DES-002` material and `maxHealth` within class default `±50%`) or `permanent`, and confirms every `permanent` collider has a `PermanentColliderClass` in `V-DES-005` and every collider `surface` tag maps to a `V-DES-002` material class (`V-DES-001`, `V-DES-002`).
- [cpu] Shared-rules table test applies every attack/weapon class (`bullet`, `shotgun`, `hammer`, `explosive`, `vehicle`) across every `V-DES-002` material and verifies hits-to-break and damage stages (including: `10` HP glass pane shatters in `1` bullet; `400` HP wood door breaks in `3` rivet-hammer blows; `1500` HP masonry panel breaks in `1` centre explosive of `>= 1500` blast damage and never breaks from `100` rifle bullets at `0.05×`).
- [cpu] Headless integrity test applies `10,000` seeded maximum-damage explosions across the campus map (`collision.bin.gz`) and confirms zero permanent colliders are removed or moved, `resetDestructionWorld` restores initial state cleanly, and the nav grid remains connected across all walkable campus spawns/arenas (`V-DES-005`).
- [cpu] `pnpm --filter @folktown/sim test`, `pnpm -r typecheck`, and `pnpm verify:cpu` pass.

## Out of scope

- Editing `packages/sim/src/saltline/index.ts` (coordinator-owned barrel) or `world.ts` / `hitscan.ts` / `match.ts` (`match.ts` is claimed by `T-0025`).
- GPU visual shard meshes, scorch decals, or landmark scar textures (`V-DES-003` `[gpu]`, `V-DES-006` `[gpu]`, `V-DES-012` `[gpu]`).

## Notes / handoff
- 2026-12-07T10:28:41Z ft-worker-2: claimed
- 2026-12-07T10:52:06Z ft-worker-2: Implemented pure erasable-TS destruction rules & collider classification in packages/sim/src/saltline/destruction.ts (V-DES-001, V-DES-002, V-DES-003, V-DES-005, V-DES-012, V-DES-013) + 9-test verification suite in packages/sim/test/saltline/destruction.test.ts: all 60,389 collision.bin.gz boxes classified (4,625 breakable across all 7 breakable materials/10 subkinds within +/-50% default health, 55,764 permanent strictly in V-DES-005 classes), 5x9 weapon x material table + damage stages, and 10,000 max-damage explosions preserving 100% permanent colliders, campus Nav connectivity across all 11 arenas, and clean match reset. Biome (0 warnings/errors), typecheck, @folktown/sim (15/15 files, 339/339 tests), and cpu-check (22/22) pass.
- 2026-12-07T10:52:08Z ft-worker-2: ready for merge: task/T-0038-destruction-materials-and-invariants @ d34ffa2bf6764e8f4f596a86aa30cc3348197cf3
