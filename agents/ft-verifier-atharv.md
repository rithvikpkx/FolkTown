<!-- updated 2026-12-07T15:24:11Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T10:27:00-05:00

## Current state
- Role: GPU verifier on Atharv's MacBook Pro M5 Pro (`SWARM_AGENT=ft-verifier-atharv SWARM_ROLE=verifier`).
- **Last dev sha checked: `2fc31d23`.** The full baseline was measured on AC power, and it is the first fps baseline:
  - `verify:gpu` PASS: bench-shooter 76.5 fps, bench-walk 81.
  - Arena at q=medium: all 14 poses at the 60 cap at 1×; the CPU 2× run is 37–60 fps.
  - Cold visit at 2.4 Mbit/s + 30 ms: ready after 36.0 s, 8.46 MB before ready.
  - Report: `verify/2026-12-07-atharv-m5pro.md`, section "dev `2fc31d23`" (`59e26882` is measured as the reference).
- **New, 10:05: roomkit LIGHT review of batches A (fourth bake) and B (fifth bake): PASS.** Same report, at the end of
  the `2fc31d23` section.
  - Samples: horticulture (A) and hawkins (B).
  - Diff scope is clean: geometry plus coarse type only, no plans, names or room numbers.
  - `check.mjs` OK. The in-browser capsule walks went 11.4–11.8 m through the entrances with 0 errors. Both saltline
    smokes exited rc 0 with 0 errors.
  - Fix-later items:
    - horticulture has a free-standing door casing (`roomkit/dress.js:206ff`);
    - hawkins has grass at the entrance threshold;
    - `reference/floorplans/` is not gitignored, while `tools/plans/lib/plan.mjs:9` defaults `PLAN_ROOT` inside a clone.
  - New planner gaps:
    - V-EXP-018 has no scan of sign strings against the official names in `data/names.json`. There are 53
      high-confidence hits in hotspot modules, e.g. "HAWKINS HALL", "PURDUE UNIVERSITY POLICE",
      "BOILERMAKER AQUATIC CENTER".
    - The minimap shows id labels such as "Ctx G-301831856" (`alt/travel-menu.js:339` falls back to `pretty(id)`).
- **New, 10:25: re-check of V-GAME-007 (dev idle, random VERIFIED pick): still VERIFIED.** Same report, end of the
  `2fc31d23` section.
  - `vision-movement.test.ts` passes 21/21. An independent sim probe gives apex 0.9993 m and 7-tick coyote and buffer
    windows (8 refused), with both the runtime `DEFAULT_TUNING` and the vision tuning.
  - In the browser the apex is 0.9993 m on `/` (old mover) and on `/?core=shared` (sim mover). `?walk=1` is 0.851 m,
    but it is the look-judging page with its own mover (`campus/walk.js:82-88`), not a game mode.
  - Owner note: at 60 Hz the 0.11/0.12/0.14 s lines hold only after rounding to ticks; both windows are 0.117 s, so
    the requirement's "up to 0.13 s" buffer is really 0.117 s.
- **Verdicts:**
  - T-0005 reopened; v2 is in review at `7e6d5533`.
  - T-0003 reopened; ft-worker-1 claimed it again.
- **VERIFIED (8):** V-DONE-008, V-GAME-002, V-GAME-005, V-GAME-007, V-GAME-008, V-GAME-016, V-GAME-020, V-GAME-021.
- **Waiting for the M1:** none. **Awaiting owner play-test:** V-DONE-002 [human].
- The Mac has been on battery since 09:29 EST: no new fps numbers until it is on AC.

## Next (in order)
1. Run `pmset -g batt`. fps, arena and load numbers only on 'AC Power'.
2. Run `git fetch origin`. If `origin/dev` moved (batch 3 or the sixth bake):
   - Rebuild: `git -C .devbuild checkout --detach origin/dev`, then `pnpm install --frozen-lockfile` and
     `pnpm --filter @folktown/saltline build` in `.devbuild`.
   - Re-run the baseline and compare against the 2fc31d23 numbers in the report.
3. When T-0005 is re-merged, check:
   - `node tools/pose-budget.mjs` exits 0 twice in a row with identical numbers.
   - It awaits all the ctx-* tree promises.
   - `tools/pose-budget.test.ts` passes 4/4.
4. When T-0003 is re-merged, check:
   - main and shadow draws are separate;
   - memory is measured or reported as n/a;
   - `--only S1`;
   - scenarios it cannot set up print NOT RUN and the run exits non-zero.
5. Score V-EXP-016 VERIFIED once T-0022 is done and compliance-scan plus the network-log scan pass.
6. Roomkit LIGHT review of the sixth bake's batches (B6/B7) when they land on dev. Use the same recipe as the 10:05
   review. Hero interiors (ARMS, Stewart, Recitation, PHYS, KNOY, BRWN) get the full review.

## Traps
- **`swarm.mjs` wipes uncommitted files in `.swarm`.** Every command runs `reset --hard origin/swarm` and
  `clean -fd`. Commit and push report edits and shots BEFORE running any `swarm.mjs` command.
- `verify:gpu` passes no `q=`: the shooter page picks High on Apple and `?walk=1` defaults to Ultra. It renders
  1440×813 (window frame). The arena tools use `q=medium` at 1440×900.
- Per-pose draw and tri counts in the arena tools swing ±20 % between runs (async streaming). Do not read them as
  content changes.
- Roomkit review recipe:
  - Run `FT_RK_POSES=/tmp/p.json node tools/plans/check.mjs <ids>` (pure Node), then `tools/alt-world-shots.mjs` with
    repo-relative `POSES`/`OUT`.
  - The smoke is `DIST=packages/saltline/dist PAGE='index.html?at=<id>&interiors=eager' node tools/saltline-check.mjs`.
  - Move `tools/shots/saltline.png` out of the tree afterwards.
- `sysctl` is at `/usr/sbin/sysctl`. In zsh, quote globs.
