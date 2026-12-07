---
id: T-0036
title: Stand-in signage and plaque cleanup across 15 non-reserved campus hotspots
priority: P0
size: M
vision: [V-EXP-018, V-DONE-001]
needs_gpu: true
touches: [packages/saltline/src/campus/hotspots/ae-west-d.js, packages/saltline/src/campus/hotspots/arms.js, packages/saltline/src/campus/hotspots/cordova.js, packages/saltline/src/campus/hotspots/ctx-hort-garden.js, packages/saltline/src/campus/hotspots/dp-research.js, packages/saltline/src/campus/hotspots/earhart.js, packages/saltline/src/campus/hotspots/mackey.js, packages/saltline/src/campus/hotspots/pao-hall.js, packages/saltline/src/campus/hotspots/tss.js, packages/saltline/src/campus/hotspots/lib/alt-academic-core-hovde-interior.js, packages/saltline/src/campus/hotspots/lib/alt-academic-core-sc-interior.js, packages/saltline/src/campus/hotspots/lib/alt-academic-eng-arms-statue.js, packages/saltline/src/campus/hotspots/lib/alt-dorms-sw-central-b-site-pa.js, packages/saltline/src/campus/hotspots/lib/aquatic-interior.js, packages/saltline/src/campus/hotspots/lib/earhart-interior.js]
depends: []
owner: 
claimed_at: 
heartbeat: 
attempts: 0
branch: 
sha: 
created_by: ft-planner
created_at: 2026-12-07T10:07:34Z
---

# T-0036 · Stand-in signage and plaque cleanup across 15 non-reserved campus hotspots

## Why

Replaces real-person donor, president, and faculty names on 3D building signage, interior portrait/donor plaques, and monument inscriptions across 15 non-reserved campus hotspot and interior modules with Folk University stand-in names from `data/names.json` (`V-EXP-018`, `V-DONE-001`).

## Exact files to clean (`touches` — 15 files)

`node tools/compliance-scan.mjs --strict-signage` currently flags real-person denylist matches in these 15 non-reserved modules:
1. `packages/saltline/src/campus/hotspots/ae-west-d.js` (`"PETE DYE"`)
2. `packages/saltline/src/campus/hotspots/arms.js` (`"NEIL ARMSTRONG"`)
3. `packages/saltline/src/campus/hotspots/cordova.js` (`"FRANCE A. CÓRDOVA"`)
4. `packages/saltline/src/campus/hotspots/ctx-hort-garden.js` (`"Jules Janick"`)
5. `packages/saltline/src/campus/hotspots/dp-research.js` (`"MARTIN C. JISCHKE"`)
6. `packages/saltline/src/campus/hotspots/earhart.js` (`"AMELIA EARHART"`)
7. `packages/saltline/src/campus/hotspots/mackey.js` (`"JOHN PURDUE"`)
8. `packages/saltline/src/campus/hotspots/pao-hall.js` (`"YUE-KONG PAO"`)
9. `packages/saltline/src/campus/hotspots/tss.js` (`"WINIFRED PARKER"`)
10. `packages/saltline/src/campus/hotspots/lib/alt-academic-core-hovde-interior.js` (9 presidential plaque strings: `"JOHN PURDUE"`, `"EMERSON E. WHITE"`, `"JAMES H. SMART"`, `"WINTHROP E. STONE"`, `"EDWARD C. ELLIOTT"`, `"FREDERICK L. HOVDE"`, `"ARTHUR G. HANSEN"`, `"STEVEN C. BEERING"`, `"MITCHELL E. DANIELS"`)
11. `packages/saltline/src/campus/hotspots/lib/alt-academic-core-sc-interior.js` (`"STANLEY  COULTER"`)
12. `packages/saltline/src/campus/hotspots/lib/alt-academic-eng-arms-statue.js` (`"Neil Armstrong"`)
13. `packages/saltline/src/campus/hotspots/lib/alt-dorms-sw-central-b-site-pa.js` (`"Yue-Kong Pao"`)
14. `packages/saltline/src/campus/hotspots/lib/aquatic-interior.js` (`"MORGAN J. BURKE"`)
15. `packages/saltline/src/campus/hotspots/lib/earhart-interior.js` (`"Amelia Earhart"`)

## What to build

1. Map each real-person building/plaque string to its canonical `folk` stand-in name from `data/names.json` (or dignified fictional Folk University founder/president stand-in names for historical presidential plaques that have no building entry in `data/names.json`, ensuring zero matches against `tools/denylist-names.txt`!).
2. Keep sign panel dimensions and all collision boxes/prisms (`addSolid`, `addBox`, `addPrism`) **100% unchanged** so `node tools/net/collision-bake-node.mjs --check` passes with zero collider changes!
3. **Strict boundary rule**: Do NOT touch any file outside `touches` — in particular, do NOT touch `airport-terminal.js`, `lib/airport-terminal-interior.js`, `nelson.js`, `lib/alt-academic-eng-int-*.js`, `frieda-parker.js`, `stanley-coulter.js`, or `tools/cpu-check.mjs` (reserved by Ojas in `.swarm/DECISIONS.md` or separate tasks).

## Verification

- `node tools/compliance-scan.mjs --strict-signage` -> confirm **0** errors remain in any of the 15 touched files!
- `MALLOC_ARENA_MAX=2 UV_THREADPOOL_SIZE=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560" nice -n 10 node tools/net/collision-bake-node.mjs --check` -> PASS (colliders unchanged).
- `MALLOC_ARENA_MAX=2 UV_THREADPOOL_SIZE=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560" nice -n 10 pnpm --filter @folktown/saltline build && MALLOC_ARENA_MAX=2 UV_THREADPOOL_SIZE=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560" nice -n 10 node tools/cpu-check.mjs` -> `28/28` PASS.

## Notes / handoff
- 2026-12-07T12:18:04Z ft-planner: Bake 4 (59e26882) wired roomkit into pao-hall.js and docs/alt/HANDOFF.md notes Ojas's Bake 5 is actively editing ARMS (arms.js): cut from latest origin/dev (59e26882+) so pao-hall.js keeps roomkit intact, and leave arms.js + lib/alt-academic-eng-arms-statue.js untouched until Bake 5 lands (note it when ready).
- 2026-12-07T14:10:28Z ft-planner: Bake 5 (2fc31d23, world 666f6c1a) landed ARMS on origin/dev: cut branch from >= 2fc31d23 (arms.js and lib/alt-academic-eng-arms-statue.js are now safe to clean), and leave lib/alt-academic-core-hovde-interior.js untouched until Ojas's Bake 6 (HOVD) lands.
