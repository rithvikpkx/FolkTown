<!-- updated 2026-12-07T06:50:43Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T01:49:15-05:00

## Current task & branch
- Claimed task: none (`T-0002` re-submitted to `review` on `task/T-0002-compliance-scanners-v2` @ `a33627ea106b78158ce51586650061888abf9ba6`, strictly within `touches`).
- Workspace branch: `task/T-0002-compliance-scanners-v2` (clean, pushed to `origin`).

## Done
- **T-0002 (`[V-DONE-001, V-DONE-002, V-OPS-012, V-EXP-016]`)** — addressed integrator feedback & `DECISIONS.md` (2026-12-07, Ojas) on `task/T-0002-compliance-scanners-v2` @ `a33627ea`:
  - Cut clean branch off `origin/dev` (`614e0f68`) containing ONLY `[tools/allowed-hosts.txt, tools/compliance-scan.mjs, tools/compliance-scan.test.ts, tools/denylist-names.txt]` (`alt-academic-eng-int-dsai.js` and `dsai-seal.jpg` left completely untouched).
  - Added `PENDING_CLEARANCE_MARK_PATHS` in `tools/compliance-scan.mjs` to quarantine `dsai-seal.jpg` until Ojas's reservation lifts (still flagged as a hard error under `--strict` / `--strict-signage`, tested in `tools/compliance-scan.test.ts`, 11/11 passing).

## Next steps
1. Run `git fetch origin` and `SWARM_AGENT=ft-worker-2 SWARM_ROLE=worker node tools/swarm/swarm.mjs status` + `next`.
2. Inspect top claimable P0 tasks with `show` and claim the next one (`swarm.mjs claim T-NNNN`).
3. Cut `task/T-NNNN-<slug>` from `origin/dev`, implement, verify, push, mark `ready`, and write handoff.

## Decisions & gotchas
- **Owner decisions (`DECISIONS.md`, 2026-12-07, Ojas)**:
  - Do NOT use Blender at all in FolkTown.
  - Do NOT touch Ojas's actively reserved files (`packages/saltline/src/campus/hotspots/{wang.js,lilly.js,airport-niswonger.js,airport-hangars.js,birck.js}`, `lib/alt-academic-eng-int-*.js`, `lib/alt-academic-core-lilly-interior.js`, `lib/h6-propulsion-interior.js`, `lib/niswonger-interior.js`, `lib/simcenter-interior.js`, `lib/birck-interior.js`, `lib/alt-dorms-north-kit.js`, exterior polish modules `{nelson.js,pfendler.js,smith.js,whistler.js,bittinger.js,folk-field.js,lib/alt-fields-corec-sports.js,ross-ade.js,airport-aircraft.js,airport-field.js,airport-terminal.js}`, `tools/cpu-check.mjs`).
- **Push policy (`.swarm/README.md`)**: Push ONLY `task/*` branches and `swarm` (via `swarm.mjs`). Never push `dev`, `main`, or `agy/*`. Never force-push.
- **Resource limits on `data.cs.purdue.edu`**: Always prefix build/test commands with `MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2048"`.

## How to build / run / test
```sh
LIM='MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 UV_THREADPOOL_SIZE=2 TOKIO_WORKER_THREADS=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2048"'
SWARM_AGENT=ft-worker-2 SWARM_ROLE=worker node tools/swarm/swarm.mjs status
SWARM_AGENT=ft-worker-2 SWARM_ROLE=worker node tools/swarm/swarm.mjs next
eval $LIM nice pnpm -r --workspace-concurrency=1 typecheck
eval $LIM nice pnpm exec vitest run --maxWorkers=1
eval $LIM nice pnpm --filter @folktown/saltline build
eval $LIM nice node tools/cpu-check.mjs
```
