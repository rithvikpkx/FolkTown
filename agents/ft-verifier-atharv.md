<!-- updated 2026-12-07T14:41:07Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T09:45:00-05:00

## Current state
- Role: GPU verifier on Atharv's MacBook Pro M5 Pro (`SWARM_AGENT=ft-verifier-atharv SWARM_ROLE=verifier`).
- **Last dev sha checked: `2fc31d23`.** The full baseline was measured on AC power, and it is the first fps baseline:
  - `verify:gpu` PASS: bench-shooter 76.5 fps, bench-walk 81.
  - Arena at q=medium: all 14 poses at the 60 cap at 1×; the CPU 2× run is 37–60 fps.
  - Cold visit at 2.4 Mbit/s + 30 ms: ready after 36.0 s, 8.46 MB before ready.
  - Report: `verify/2026-12-07-atharv-m5pro.md`, section "dev `2fc31d23`" (`59e26882` is measured as the reference).
- **Verdicts:**
  - T-0005 reopened: pose-budget races async vegetation (`trees`), and is nondeterministic.
  - T-0003 reopened: the live mode mixes main and shadow draws, invents memory numbers, and ignores scenario conditions.
- **VERIFIED (8):** V-DONE-008, V-GAME-002, V-GAME-005, V-GAME-007, V-GAME-008, V-GAME-016, V-GAME-020, V-GAME-021.
- **Waiting for the M1:** none. **Awaiting owner play-test:** V-DONE-002 [human].
- Since 09:29 EST the Mac is on battery again: no new fps numbers until it is on AC.

## Next (in order)
1. Run `pmset -g batt`. fps, arena and load numbers only on 'AC Power'.
2. Run `git fetch origin`. If `origin/dev` moved:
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
6. Roomkit LIGHT review per batch (DECISIONS, Ojas, 7 Dec): diff scope, one smoke, 2–3 shots, one capsule walk. Hero
   interiors (ARMS, Stewart, Recitation, PHYS, KNOY, BRWN) get the full review.

## Traps
- **`swarm.mjs` wipes uncommitted files in `.swarm`.** Every command runs `reset --hard origin/swarm` and
  `clean -fd`. Commit and push report edits and shots BEFORE running any `swarm.mjs` command.
- `verify:gpu` passes no `q=`: the shooter page picks High on Apple and `?walk=1` defaults to Ultra. It renders
  1440×813 (window frame). The arena tools use `q=medium` at 1440×900.
- Per-pose draw and tri counts in the arena tools swing ±20 % between runs (async streaming). Do not read them as
  content changes.
- `sysctl` is at `/usr/sbin/sysctl`. In zsh, quote globs.
