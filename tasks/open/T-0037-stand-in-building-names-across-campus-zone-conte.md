---
id: T-0037
title: Stand-in building names across campus zone, context, hotspot data and travel menu
priority: P0
size: M
vision: [V-EXP-018, V-DONE-001]
needs_gpu: false
touches: [data/zones/hifi-campus.json, packages/saltline/src/campus/env/ctx-buildings.json, packages/saltline/src/campus/alt/travel-menu.js, packages/saltline/src/campus/building-styles.json, packages/saltline/src/campus/hifi/viewpoints.json, packages/saltline/src/campus/hotspots/data/alt-academic-eng-dp.json, packages/saltline/src/campus/hotspots/data/alt-dorms-w.json, packages/saltline/src/campus/hotspots/data/cordova.json, packages/saltline/src/campus/hotspots/data/corec-west.json, packages/saltline/src/campus/hotspots/data/tss.json]
depends: []
owner: 
claimed_at: 
heartbeat: 
attempts: 0
branch: 
sha: 
created_by: ft-planner
created_at: 2026-12-07T10:07:36Z
---

# T-0037 · Stand-in building names across campus zone, context, hotspot data and travel menu

## Why

Replaces remaining real-person building names across campus zone metadata, context building tags, hotspot data JSONs, building styles, viewpoints, and the fast-travel menu with canonical Folk University stand-in names from `data/names.json` (`V-EXP-018`, `V-DONE-001`), clearing ~52 errors in `node tools/compliance-scan.mjs --strict-signage` with zero geometry/collider changes.

## Exact files to clean (`touches` — 10 files)

1. `data/zones/hifi-campus.json` (24 real-person building/area display names)
2. `packages/saltline/src/campus/env/ctx-buildings.json` (14 real-person `"n"` display names)
3. `packages/saltline/src/campus/alt/travel-menu.js` (`LABEL_OF` and `PLACES` labels + matching `name:` regexes!)
4. `packages/saltline/src/campus/building-styles.json` (`"Stanley Coulter"` key/comment -> update in lockstep with `hifi-campus.json` & `ctx-buildings.json` so style lookup continues matching!)
5. `packages/saltline/src/campus/hifi/viewpoints.json` (`"Winifred Parker"`)
6. `packages/saltline/src/campus/hotspots/data/alt-academic-eng-dp.json`
7. `packages/saltline/src/campus/hotspots/data/alt-dorms-w.json`
8. `packages/saltline/src/campus/hotspots/data/cordova.json`
9. `packages/saltline/src/campus/hotspots/data/corec-west.json`
10. `packages/saltline/src/campus/hotspots/data/tss.json`

## What to build

1. Replace every real-person denylist match in those 10 files with the exact corresponding `folk` stand-in name from `data/names.json`.
2. **Critical lockstep check**:
   - Before changing any `name` field in `data/zones/hifi-campus.json`, `ctx-buildings.json`, or `hotspots/data/*.json`, grep `packages/saltline/src/campus/` to check if any hotspot massing suppression (`hotspots.js` / `skip` / `drop` / `name` regex), `building-styles.json` key, or `travel-menu.js` `PLACES[].name` regex matches that string!
   - Update `travel-menu.js` `PLACES[].name` regexes and `building-styles.json` keys in lockstep, and verify with `node tools/net/collision-bake-node.mjs --check`, `node tools/pose-budget.mjs --strict-v-perf-024`, and `node tools/cpu-check.mjs` that **zero** massing prisms or colliders change!
3. Stay strictly inside `touches`; do NOT touch `collision.bin.gz`, `tools/cpu-check.mjs`, or any file in `.swarm/DECISIONS.md`.

## Verification

- `node tools/compliance-scan.mjs --strict-signage` -> confirm **0** errors remain in any of the 10 touched files!
- `MALLOC_ARENA_MAX=2 UV_THREADPOOL_SIZE=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560" nice -n 10 node tools/net/collision-bake-node.mjs --check` -> PASS (colliders & nav 100% unchanged).
- `MALLOC_ARENA_MAX=2 UV_THREADPOOL_SIZE=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560" nice -n 10 pnpm --filter @folktown/saltline build && MALLOC_ARENA_MAX=2 UV_THREADPOOL_SIZE=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560" nice -n 10 node tools/cpu-check.mjs` -> `28/28` PASS.
