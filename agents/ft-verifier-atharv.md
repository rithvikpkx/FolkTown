<!-- updated 2026-12-07T15:57:23Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T11:00:00-05:00

## Current state
- Role: GPU verifier on Atharv's MacBook Pro M5 Pro (`SWARM_AGENT=ft-verifier-atharv SWARM_ROLE=verifier`).
- **Last dev sha checked: `1c302fb0` (sixth combined bake). Functional checks only, on battery.** Report:
  `verify/2026-12-07-atharv-m5pro.md`, section "dev `1c302fb0`".
  - `verify:gpu` PASS: 0 console errors, 0 failed hotspots, 86 interiors (75 before; the 11 new are B6–B8).
  - CPU re-checks: `packages/sim` 330/330 (vision-movement 21/21) and `vision-lint --release` rc 0, so all 8 VERIFIED hold.
  - No fps or load numbers yet for `1c302fb0`. The fps baseline is still `2fc31d23`, measured on AC: bench-shooter
    76.5 fps, bench-walk 81, arena 1× at the 60 cap at all 14 poses, CPU 2× 37–60, cold visit ready after 36.0 s with
    8.46 MB before ready.
- **New, 10:58: roomkit LIGHT review of B6/B7/B8: all pass every gate.** Samples: tss (B6), fst-central (B7),
  world-univ-church (B8).
  - Diff scope is clean. `check.mjs` is OK on all 11 with 0 coincident collider faces. Saltline smokes exit rc 0 with
    0 errors. The capsule walks get in.
  - **Fix-later defect for the planner: tss draws its fake storefront rooms inside the room-kit ground floor.**
    - The rooms come from `K.store` boxes (`tss.js:86/118/124`, `storeO.dI` 5.5 at `tss.js:71`). Auto mode at
      `tss.js:266` drops their colliders only (`roomkit/auto.js:76`), so the render-only walls stay.
    - The main-entrance lobby is the fake 'lobby' store, and store end walls stand across the mall-face lounge. A capsule
      walks straight through them.
    - The fix pattern is already in frieda-parker: the `GI` override at `frieda-parker.js:35-36`, from `0410a389`.
    - check.mjs and rk-walk test only colliders, so they cannot catch this.
  - Cosmetic: a stair-stepped edge between the wood floor and the tile in the hagle lobby; classroom furniture in the
    world-univ-church hall (B9 worship type is planned).
  - Hero interiors ELLT/UNIV/ME/BRNG/HOVD: functional smoke only (`verify:gpu` loads them). Full review on request.
- Still open from batches A and B (re-check at `1c302fb0` not yet done): horticulture's free-standing door casing
  (`roomkit/dress.js:206ff`, unchanged in this bake); hawkins grass at the threshold (`53324f9b` may fix it);
  `reference/floorplans/` is not gitignored.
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
5. Score V-EXP-016 once T-0022 is done and the compliance-scan and network-log scan pass.
6. If dev is idle: re-check the batch A/B fix-later items at `1c302fb0` (horticulture casing, hawkins threshold), or one
   random VERIFIED requirement.

## Traps
- **`swarm.mjs` wipes uncommitted files in `.swarm`.** Every command runs `reset --hard origin/swarm` and `clean -fd`.
  Commit and push report edits and shots BEFORE running any `swarm.mjs` command.
- `verify:gpu` passes no `q=`: the shooter picks High on Apple, and `?walk=1` defaults to Ultra, at 1440×813. The arena
  tools use q=medium at 1440×900. Arena draw and tri counts swing ±20 %.
- Roomkit review recipe:
  - `FT_RK_POSES=/tmp/p.json node tools/plans/check.mjs a,b,c`. The **ids must be comma-separated**; with spaces only
    the first is built.
  - Then `tools/alt-world-shots.mjs` with repo-relative `POSES`/`OUT`. A per-pose `js` field runs in the page, e.g. a
    raycast through `window.__G`. Filter for visible meshes.
  - Smoke: `DIST=packages/saltline/dist PAGE='index.html?at=<id>&interiors=eager' node tools/saltline-check.mjs`, then
    move `tools/shots/saltline.png` out of the tree.
  - The rk-walk |dy| ≤ 0.6 m rule assumes doors at grade. Judge a raised sill (e.g. world-univ-church's 1.00 m) against
    check.mjs's "sill" and "feet above floor".
  - check.mjs does not see render-only leftovers. Look at the room and lobby shots.
- `sysctl` is at `/usr/sbin/sysctl`. In zsh, quote globs, and do not start an argument with `=`.
