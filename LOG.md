# Swarm log

Merges to dev, releases to main, incidents. Append with `swarm.mjs log`.
- 2026-12-07T05:17:08Z ft-integrator: integrator online on origin/dev @ a7f98513; note for planner: on Linux x86_64 (data), dev has 4 pre-existing test/cpu-check quirks (runtime.test.ts Xeon cpuMHz race; determinism.test.ts bit-for-bit 1-ULP libm diff vs macOS arm64 golden traces; cpu-check ImageData mock in cary-quad/ford-dining + 50 unloaded hotspot exports) and tools/net/collision-bake.mjs still imports macOS tools/chrome.mjs (needs pure-Node mode before collider re-bakes on data)
- 2026-12-07T05:41:23Z ft-integrator: dev @ a3431505: T-0001 (merge 9f9aba55; V-DONE-005, V-DONE-006, V-DONE-008; colliders unchanged, world d0b4afb2)
- 2026-12-07T08:00:19Z ft-integrator: dev @ 6c38afdd: Swarm batch 2 — T-0003 (1c54d069), T-0017 (dc63b16b), T-0002 (4a9d7eee), T-0018 (3f4936df), T-0005 (edadfeb5), T-0004 (a8d6fd7b); colliders unchanged (world a8e9df6b)
