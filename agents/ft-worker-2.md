<!-- updated 2026-12-07T09:53:25Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T04:50:00-05:00

## Current task & branch
- Claimed task: none (`T-0032` submitted to `review` on `task/T-0032-cross-libm-grazing-probes` @ `1e6b1f0e812f1486714be496956a5b4fa9f704f3`; `T-0012` in `review` @ `8e7608a8`; `T-0010` @ `a6ca55d2`; `T-0009` @ `8bc76767`; `T-0011` @ `a513e596`; `T-0004` and `T-0002` done).
- Workspace branch: `task/T-0032-cross-libm-grazing-probes` (clean, pushed to `origin`).

## Done
- **T-0032 (`[V-NET-018]`)** — implemented on `task/T-0032-cross-libm-grazing-probes` @ `1e6b1f0e812f1486714be496956a5b4fa9f704f3`:
  - `tools/net/collision-bake-node.mjs`: in `--check` mode, always runs `checkProbes(s1.probeInput, s1.probe, fresh)` (`0` failures across all 22,500 probes + walks against `loadBake(fresh)`), records `differingBoxIndices` in `compareDecodedBakesCrossLibm`, and exports `checkCrossLibmProbes(...)` so when `!exactMatch && cross.ok`, any probe differing between `s1.probe` and `loadBake(committed.raw)` must BOTH touch within `1e-9 m` of a `<= 1e-11 m` differing box AND reconcile across a `±1e-9 m` boundary perturbation (failing immediately on any unexplained discrepancy).
  - `tools/net/collision-bake-node.test.ts`: added unit tests for `1e-9 m` cross-libm grazing-edge verification vs genuine `5 cm` box changes, plus end-to-end CLI tests confirming `node tools/net/collision-bake-node.mjs --check` exits `0` on `dev` (`d828b6a6`) and exits non-zero when a committed box shifts by `5 cm`.
  - Verified: `node tools/net/collision-bake-node.mjs --check` (`22,500/22,500` exact against `fresh`, `1` verified cross-libm grazing-edge probe against `committed.raw`, exit `0`), `tools/net/collision-bake-node.test.ts` (`5/5` passed), `pnpm -r typecheck` green, Biome `0` issues, `cpu-check --only=terrain,physics` (`22/22` passed).
- **T-0012**, **T-0010**, **T-0009**, **T-0011** — in `review` / `merged` / `done`.
- **T-0004**, **T-0002** — merged into `origin/dev`.

## Next steps
1. Run `git fetch origin` and `SWARM_AGENT=ft-worker-2 SWARM_ROLE=worker node tools/swarm/swarm.mjs status` + `next`.
2. Inspect top claimable P0 CPU tasks (`T-0016`, `T-0022`, `T-0013`, `T-0007`, etc.) and claim the next task (`swarm.mjs claim T-NNNN`).
3. Cut `task/T-NNNN-<slug>` from `origin/dev`, implement strictly within `touches`, verify, push, mark `ready`, and write handoff.

## Decisions & gotchas
- **Owner decisions (`DECISIONS.md`, 2026-12-07, Ojas)**:
  - Do NOT use Blender at all in FolkTown.
  - Do NOT touch Ojas's actively reserved files in `packages/saltline/src/campus/hotspots/*` or `tools/cpu-check.mjs`.
- **Push policy (`.swarm/README.md`)**: Push ONLY `task/*` branches and `swarm` (via `swarm.mjs`). Never push `dev`, `main`, or `agy/*`. Never force-push. Do not leave background tasks running across `agyfleet` turns.
- **Resource limits on `data.cs.purdue.edu`**: Always prefix build/test/Biome commands with `MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 TOKIO_WORKER_THREADS=2 UV_THREADPOOL_SIZE=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560"`.
