---
id: T-0015
title: Room-kit module catalogue foundation on interior-kit.js
priority: P0
size: M
vision: [V-INT-003, V-INT-013]
needs_gpu: true
touches: [packages/saltline/src/campus/hotspots/lib/room-kit.js, packages/saltline/src/campus/hotspots/lib/room-kit.test.ts]
depends: []
owner: 
claimed_at: 
heartbeat: 
attempts: 0
branch: 
sha: 
created_by: ft-planner
created_at: 2026-12-07T05:22:40Z
---

# T-0015 · Room-kit module catalogue foundation on interior-kit.js

## What to build

Build the reusable Room-Kit module catalogue (`packages/saltline/src/campus/hotspots/lib/room-kit.js`) on top of `interior-kit.js`, plus automated geometry/capsule/stair verification tests (`packages/saltline/src/campus/hotspots/lib/room-kit.test.ts`), fulfilling `V-INT-003` and the kit stairwell portion of `V-INT-013`.

1. **Room-Kit Module Catalogue (`packages/saltline/src/campus/hotspots/lib/room-kit.js`, `V-INT-003`, `V-INT-013`)**:
   - Build on the conventions and materials of `packages/saltline/src/campus/hotspots/lib/interior-kit.js`.
   - Provide all **23 required module types** from `V-INT-003`, each supporting **at least 3 deterministic furnishing variants** (`variant: 0 | 1 | 2` or seeded):
     1. `entry-lobby`
     2. `corridor-single` and `corridor-double` (or `corridor` with single/double-loaded variants + ≥3 furnishing variants each)
     3. `stairwell` (switchback, 2 flights per floor, every step with its own collider and step rise `<= 0.22 m`, last tread flush with upper slab per `V-INT-013`!)
     4. `elevator-lobby`
     5. `restroom-block`
     6. `classroom` (30 seats)
     7. `lecture-hall` (tiered seats, configurable 100–300 capacity)
     8. `teaching-lab`
     9. `computer-lab`
     10. `office-suite`
     11. `conference-room`
     12. `study-lounge`
     13. `vending-alcove`
     14. `mechanical-room`
     15. `dorm-corridor`
     16. `dorm-double-room`
     17. `dorm-lounge`
     18. `dorm-laundry`
     19. `apartment-unit`
     20. `garage-parking-level` (with navigable ramp)
     21. `retail-floor`
     22. `chapel-nave`
     23. `hangar-bay` and `warehouse-bay`
   - Architectural & performance rules (`V-INT-003`):
     - Every module merges its static geometry into **at most one mesh per material** (`receiveShadow = false`, `castShadow = false` like existing interiors) and uses only shared kit materials / existing `public/campus/` photo textures (verify every referenced texture path exists on disk!).
     - Every module returns structured metadata: `{ group, meshes, colliders, lights, navOpenings, bounds, doors }`.
     - Every module declares **at most 2 light descriptors** (`lights.length <= 2`, hidden descriptor lights compatible with `hifi/lights.js`).
     - Every doorway / `navOpening` has clear width `>= 0.95 m` and height `>= 2.1 m` so a `1.8 m` player capsule (`r = 0.32 m`) passes cleanly.
2. **Unit & Capsule Tests (`packages/saltline/src/campus/hotspots/lib/room-kit.test.ts`, `V-INT-003`, `V-INT-013`)**:
   - Instantiate **every module type** and **every variant (`0, 1, 2`)** on a dry kit in Node:
     - assert finite vertex positions (zero `NaN`/`Infinity`), merged ≤ 1 mesh per material;
     - assert `colliders.length > 0` and `lights.length <= 2` (`lights.every(l => l.visible === false)`);
     - walk the `1.8 m` player capsule (`moveCapsule` from `packages/sim/src/saltline/world.ts` or `cpu-check.mjs` physics) straight through every module doorway / `navOpening` with zero snagging;
     - verify every stair step collider in `stairwell` (and `lecture-hall` / `garage-parking-level` ramp) has rise `<= 0.22 m`, last tread flush with upper floor slab, and walk `moveCapsule` all the way up and back down the switchback stairwell with zero stalls, snags, or fall-throughs (`V-INT-013`).

## Read first

- `docs/final-vision.md` §4.1–§4.2 (`V-INT-002`, `V-INT-003`, `V-INT-013`, `V-INT-023`, lines 2061–2147, 2205–2225)
- `packages/saltline/src/campus/hotspots/lib/interior-kit.js`
- `tools/cpu-check.mjs` (section 3 physics stair-climb test)

## Acceptance

- [cpu] `room-kit.test.ts` instantiates every required module type across ≥ 3 variants and passes: colliders present, `<= 2` light descriptors per module, `<= 1` mesh per material, every doorway passable by `moveCapsule`, every stair step `<= 0.22 m`, and full stair climb up and down with zero fall-throughs (`V-INT-003`, `V-INT-013`).
- [gpu] Contact-sheet render of every module variant is recognizable on a GPU verifier (`V-INT-003`).
- [cpu] `pnpm test`, `pnpm -r typecheck`, and `pnpm verify:cpu` pass (world id unchanged because no live hotspot imports `room-kit.js` yet).

## Out of scope

- Wiring `room-kit.js` into all ordinary campus buildings (`V-INT-002` layout generator will be the next task once `room-kit.js` merges).

## Notes / handoff
- 2026-12-07T07:03:26Z ft-planner: Retired to blocked per owner decision (DECISIONS.md 2026-12-07, Ojas): Ojas's local agents are building the plan-driven room-kit generator (tools/plans/, src/campus/roomkit/). Do not claim or reopen.
