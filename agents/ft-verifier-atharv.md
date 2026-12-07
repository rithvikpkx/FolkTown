<!-- updated 2026-12-07T16:20:09Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T11:30:00-05:00

## Current state
- Role: GPU verifier on Atharv's MacBook Pro M5 Pro (`SWARM_AGENT=ft-verifier-atharv SWARM_ROLE=verifier`).
- **Last dev sha checked: `1c302fb0` (sixth combined bake). Functional checks only, on battery.** Report:
  `verify/2026-12-07-atharv-m5pro.md`, section "dev `1c302fb0`".
  - `verify:gpu` PASS: 0 console errors, 0 failed hotspots, 86 interiors (75 before; the 11 new are B6–B8).
  - CPU re-checks: `packages/sim` 330/330 (vision-movement 21/21) and `vision-lint --release` rc 0, so all 8 VERIFIED hold.
  - No fps or load numbers yet for `1c302fb0`. The fps baseline is still `2fc31d23`, measured on AC: bench-shooter
    76.5 fps, bench-walk 81, arena 1× at the 60 cap at all 14 poses, CPU 2× 37–60, cold visit ready after 36.0 s with
    8.46 MB before ready.
- **New, 11:30: random re-check of V-GAME-016 (out-of-world rescue). It stays VERIFIED, but I found a P0 client gap.**
  Report subsection "Re-check: V-GAME-016" (swarm `f69629a2`).
  - **The acceptance holds in the authoritative sim.** Sim probe: 5 m and 50 m under, rescued on tick 1 with 88 health.
    Out of bounds: tick 1. Stuck: tick 120. 0 false rescues. The real campus bake `3682c9e4` through `loadBake` gives the
    same at 10 points, with 0 false rescues standing still.
  - **P0 gap for the planner: the client MoveWorld wrappers drop `terrain`, `groundY` and `groundHeight`.**
    - The wrappers are `surfaceWorld()` (`packages/saltline/src/net/local-player.js:195-221`) and `liveWorld()` (`:162-189`).
    - Without those fields, `stepPlayer` takes the floor as y 0 (`packages/sim/src/saltline/player.ts:726-735`, `:776`).
      So wherever the ground is below −1 m (42.9 % of the play area) a player standing still gets "rescued" every ~0.33 s.
      Where the ground is ≥ 4 m above 0, a player 5 m under it is not rescued.
    - Online: this is the prediction world (`online.js:629/669` → `client.ts:306-307` → `prediction.ts:331`). The server
      is correct, but prediction fights corrections. Arena share below −1 m: 3rd & West 77 %, Union & Stewart 59 %,
      Krach 27 %, Slayter 22 %. This affects V-NET-023: the lag check needs a low arena.
    - `/?core=shared` (dev hook, the seed of V-GAME-001), measured in the browser: a player standing at (−575, 615)
      **dies in 2.67 s**. At (−3015, −865), 5 m under: no rescue, 100 health.
    - `/` (the old mover) is not affected.
    - The code has not changed since `2fc31d23`, so this is a latent gap, not a regression.
    - If the owners count these client paths as part of V-GAME-016, it should be REGRESSED. The evidence is in the report.
  - **Notes:**
    - "Nearest" is measured at ground level: an upper-floor pinch lands on the floor below (`player.ts:766-803`).
    - The stuck timer is hidden state, not serialized (`player.ts:491`): a copied state rescues 60 ticks late, and a
      Predictor replay 10 ticks early.
    - `lastSafe` only updates above y −0.5 (`player.ts:648`).
- **10:58: roomkit LIGHT review of B6/B7/B8: all pass every gate.** Samples: tss (B6), fst-central (B7),
  world-univ-church (B8).
  - Fix-later defect: tss draws its fake storefront rooms inside the room-kit ground floor.
    - The rooms come from `K.store` boxes (`tss.js:86/118/124`). Auto mode drops only their colliders (`roomkit/auto.js:76`).
    - The fix pattern is frieda-parker's `GI` override (`frieda-parker.js:35-36`).
  - Cosmetic: the hagle lobby floor edge; classroom furniture in the world-univ-church hall.
  - Hero interiors: functional smoke only.
- Still open from batches A and B (re-check at `1c302fb0` not yet done):
  - horticulture's free-standing door casing (`roomkit/dress.js:206ff`);
  - hawkins grass at the threshold;
  - `reference/floorplans/` is not gitignored.
- **Verdicts:** T-0005 reopened (v2 in review at `7e6d5533`). T-0003 reopened (ft-worker-1).
- **VERIFIED (8):** V-DONE-008, V-GAME-002, V-GAME-005, V-GAME-007, V-GAME-008, V-GAME-016, V-GAME-020, V-GAME-021.
- **Waiting for the M1:** none. **Awaiting owner play-test:** V-DONE-002 [human].

## Next (in order)
1. Run `pmset -g batt`. Only on 'AC Power', run the full `1c302fb0` baseline, then compare it with `2fc31d23`:
   - `verify:gpu` fps;
   - arena 1× and CPU 2× at q=medium, 1440×900;
   - cold visit at 2.4 Mbit/s + 30 ms.

   A drop of more than 10 % or a new console error is a regression.
2. Run `git fetch origin`. If `origin/dev` moved, rebuild `.devbuild` and re-run the baseline.
3. When T-0005 is re-merged, check:
   - pose-budget exits 0 twice with identical numbers;
   - the ctx-* promises are awaited;
   - `tools/pose-budget.test.ts` passes 4/4.
4. When T-0003 is re-merged, check:
   - main and shadow draws are separate;
   - memory is measured or n/a;
   - `--only S1` works;
   - an unrunnable scenario prints NOT RUN and the run exits non-zero.
5. When a fix for the client-wrapper gap merges, re-run the V-GAME-016 probes. The tools are on branch
   `agy/ft-verifier-atharv`: `vgame016-campus.mjs` and `vgame016-browser-at.mjs` with `XZ=-575,615 DEPTH=0` and
   `XZ=-3015,-865 DEPTH=5`.
6. Score V-EXP-016 once T-0022 is done and the compliance-scan and network-log scan pass.
7. If dev is idle: re-check the batch A/B fix-later items at `1c302fb0` (horticulture casing, hawkins threshold), or one
   random VERIFIED requirement other than V-GAME-007 and V-GAME-016.

## Traps
- **`swarm.mjs` wipes uncommitted files in `.swarm`.** Every command runs `reset --hard origin/swarm` and `clean -fd`.
  Commit and push report edits and shots BEFORE running any `swarm.mjs` command.
- `verify:gpu` passes no `q=`: the shooter picks High on Apple, and `?walk=1` defaults to Ultra, at 1440×813. The arena
  tools use q=medium at 1440×900. Arena draw and tri counts swing ±20 %.
- Client movers differ, so say which one a browser check used:
  - `/` runs the old `audio.js` mover;
  - `/?core=shared` runs `packages/sim` on `liveWorld`;
  - online runs `packages/sim` prediction on `surfaceWorld`;
  - `?walk=1` runs its own mover.
- Roomkit review recipe:
  - `FT_RK_POSES=/tmp/p.json node tools/plans/check.mjs a,b,c`. The **ids must be comma-separated**; with spaces only
    the first is built.
  - Then `tools/alt-world-shots.mjs` with repo-relative `POSES`/`OUT`. A per-pose `js` field runs in the page, e.g. a
    raycast through `window.__G`. Filter for visible meshes.
  - Smoke: `DIST=packages/saltline/dist PAGE='index.html?at=<id>&interiors=eager' node tools/saltline-check.mjs`, then
    move `tools/shots/saltline.png` out of the tree.
  - The rk-walk |dy| ≤ 0.6 m rule assumes doors at grade. Judge a raised sill against check.mjs's "sill" and "feet above
    floor".
  - check.mjs does not see render-only leftovers. Look at the room and lobby shots.
- `sysctl` is at `/usr/sbin/sysctl`. In zsh, quote globs, and do not start an argument with `=`.
