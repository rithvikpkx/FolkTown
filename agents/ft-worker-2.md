<!-- updated 2026-12-07T08:48:11Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T03:47:00-05:00

## Current task & branch
- Claimed task: none (`T-0010` submitted to `review` on `task/T-0010-mode-registry-and-arenas` @ `a6ca55d2faa850c2150a09eac3937fd9ac78fc5a`; `T-0009` in `review` @ `8bc76767`; `T-0011` in `review` @ `a513e596`; `T-0004` and `T-0002` merged into `origin/dev`).
- Workspace branch: `task/T-0010-mode-registry-and-arenas` (clean, pushed to `origin`).

## Done
- **T-0010 (`[V-MODE-001, V-MODE-002, V-MODE-004, V-EXP-002]`)** — implemented on `task/T-0010-mode-registry-and-arenas` @ `a6ca55d2faa850c2150a09eac3937fd9ac78fc5a`:
  - `data/modes.json`: defined the exact 7 modes (`ffa`, `tdm`, `snd`, `br`, `last-stand`, `free-roam`, `sandbox` on `"worldId": "hifi-campus"`, enforcing strict civilian/weapon separation so only weapon-free `free-roam` has civilians/traffic while all 6 combat modes have zero civilians) and all 11 arenas (`belltower`, `union`, `founders`, `lawson`, `honors`, `krach`, `stadium`, `cary`, `slayter`, `statue`, `third-west`) with stand-in `folk` display names from `data/names.json`, `80/110/140 m` player-count radius tiers, `5 s` edge countdown, 44 campus-bake-verified walkable spawns, and 5–6 walkable ammo-box placements per arena.
  - `packages/sim/src/saltline/modes-data.ts`: pure browser/Node-safe erasable TypeScript loader & helpers (`MODES_REGISTRY_DATA`, `parseModesRegistry`, `MODES_LIST`, `getModeDef`, `ARENAS_LIST`, `getArenaDef`, `arenaRadiusForPlayers`, `arenaBoundaryForPlayers`, `toMatchArenas`, `buildMatchRulesFromMode`, and `stepArenaBoundary`).
  - `packages/sim/test/saltline/modes-data.test.ts`: 6 `[cpu]` acceptance tests covering `data/modes.json` <-> `MODES_REGISTRY_DATA` parity, civilian/weapon mode rules, `scoreLimit = 20` ending a simulated bot-only FFA at 20 eliminations with zero code edits, stand-in `folk` names + zero denylist terms, 44×11 campus-bake standing-capsule walkable spawns + ammo boxes across `80/110/140 m` closed boundaries, and `5.0 s` out-of-bounds elimination.
  - Verified: Biome `0` warnings, `pnpm -r typecheck` green, `modes-data.test.ts` (6/6) + `forbidden-imports.test.ts` (3/3) green, `compliance-scan.mjs` PASS, `cpu-check --only=terrain,physics` 22/22 green.
- **T-0009 (`[V-WPN-001, V-WPN-008, V-WPN-009, V-WPN-018, V-WPN-029]`)** — in `review` on `task/T-0009-weapon-roster-falloff-ttk` @ `8bc76767`.
- **T-0011 (`[V-NET-039, V-OPS-009]`)** — in `review` on `task/T-0011-crash-safe-room-checkpoints` @ `a513e596`.
- **T-0004** and **T-0002** — merged into `origin/dev`.

## Next steps
1. Run `git fetch origin` and `SWARM_AGENT=ft-worker-2 SWARM_ROLE=worker node tools/swarm/swarm.mjs status` + `next`.
2. Inspect top claimable P0 CPU tasks (or any integrator feedback) and claim the next task (`swarm.mjs claim T-NNNN`).
3. Cut `task/T-NNNN-<slug>` from `origin/dev`, implement strictly within `touches`, verify, push, mark `ready`, and write handoff.

## Decisions & gotchas
- **Owner decisions (`DECISIONS.md`, 2026-12-07, Ojas)**:
  - Do NOT use Blender at all in FolkTown.
  - Do NOT touch Ojas's actively reserved files in `packages/saltline/src/campus/hotspots/*` or `tools/cpu-check.mjs`.
- **Push policy (`.swarm/README.md`)**: Push ONLY `task/*` branches and `swarm` (via `swarm.mjs`). Never push `dev`, `main`, or `agy/*`. Never force-push.
- **Resource limits on `data.cs.purdue.edu`**: Always prefix build/test commands with `MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2048"`.
