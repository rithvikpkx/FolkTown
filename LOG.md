# Swarm log

Merges to dev, releases to main, incidents. Append with `swarm.mjs log`.
- 2026-12-07T05:17:08Z ft-integrator: integrator online on origin/dev @ a7f98513; note for planner: on Linux x86_64 (data), dev has 4 pre-existing test/cpu-check quirks (runtime.test.ts Xeon cpuMHz race; determinism.test.ts bit-for-bit 1-ULP libm diff vs macOS arm64 golden traces; cpu-check ImageData mock in cary-quad/ford-dining + 50 unloaded hotspot exports) and tools/net/collision-bake.mjs still imports macOS tools/chrome.mjs (needs pure-Node mode before collider re-bakes on data)
