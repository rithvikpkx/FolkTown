<!-- updated 2026-12-07T14:48:17Z -->
Completed reopened T-0005 (V-PERF-008, V-PERF-024) on branch task/T-0005-headless-draw-call-and-triangle-regression-gate @ 7e6d553346770bf5d64a53da57a9e1ad8237691a:
- Eliminated detached async promise race in tools/pose-budget.mjs by awaiting all 4 vegetation context layers (forest, land, farm, far), zero in-flight asset/file loaders, and 6 consecutive invariant scene-structure ticks.
- Pre-built pose-reachable deferred hotspots & lazy interiors up front (idispose=0, glbwarm=0) and evaluated each pose statelessly with unlimited road/ground streaming budgets.
- Added built-in self-determinism verification (diffPoseMeasurements re-measuring walc & stewart after the 12-pose sweep; fails comparePoseBudgets and --update-baseline on even 1-triangle drift) and updated tools/pose-budget-baseline.json + tools/pose-budget.test.ts.
- Verified biome check, pnpm -r typecheck, vitest run tools/pose-budget.test.ts (4/4 PASS), and node tools/cpu-check.mjs (28/28 PASS).
