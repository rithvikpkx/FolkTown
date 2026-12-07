---
id: T-0001
title: Vision and scoreboard check CLI (tools/vision-check.mjs)
priority: P0
size: S
vision: [V-DONE-005, V-DONE-006, V-DONE-008]
needs_gpu: false
touches: [tools/vision-check.mjs, tools/vision-check.test.ts]
depends: []
owner: ft-worker-1
claimed_at: 2026-12-07T05:15:48Z
heartbeat: 2026-12-07T05:26:13Z
attempts: 0
branch: task/T-0001-vision-and-scoreboard-check-cli
sha: c12a899fba559801c38803b5966a500dff7eaf06
merged_sha: 9f9aba55f848f517290fd32856027855f2572ca1
created_by: ft-planner
created_at: 2026-12-07T05:15:02Z
---

# T-0001 · Vision and scoreboard check CLI (tools/vision-check.mjs)

## What to build

Build `tools/vision-check.mjs` (plus Vitest unit tests in `tools/vision-check.test.ts`) to implement the Definition-of-Done vision and scoreboard verification CLI specified in `V-DONE-005`, `V-DONE-006`, and `V-DONE-008`.

Specifically:
1. **`node tools/vision-check.mjs --lint` (`V-DONE-006`)**:
   - Reuse and extend `lintVision` from `tools/swarm/vision-lint.mjs` (or import it directly so rules never drift).
   - Verify `docs/final-vision.md` has:
     - unique `V-<PREFIX>-<NNN>` IDs numbered consecutively in steps of 1 starting from `001` per prefix (with an optional `--allow-gaps=V-X-001,...` flag only if explicitly passed, defaulting to strict step-of-1);
     - the three bold parts in order (`**Requirement.**`, `**Acceptance.**`, `**Priority** P0|P1|P2 · **Depends on** …`);
     - at least one `[cpu|gpu|perf|human]` tagged acceptance line per requirement;
     - `Depends on` referencing only existing V-IDs (or `none`) with no cycles and no higher-priority requirement depending on a lower-priority one;
     - no status words in requirement bodies (e.g., `VERIFIED`, `IN_PROGRESS`, `DONE`, `TODO`, `WIP` as status markers) and no unresolved `> **DECISION NEEDED` blockquotes (matching `vision-lint.mjs --release`, `V-DONE-008`).
   - Also parse the scoreboard (`.swarm/SCOREBOARD.md` by default, or `--scoreboard <path>`, gracefully skipping scoreboard parity only when `--no-scoreboard` is passed in isolated unit tests; when `.swarm/SCOREBOARD.md` exists, enforce exact 1-to-1 V-ID parity with zero missing and zero extra/non-REMOVED orphan rows).
2. **`node tools/vision-check.mjs [--vision docs/final-vision.md] [--scoreboard .swarm/SCOREBOARD.md] [--sha <rc-sha>]` (`V-DONE-005`)**:
   - Run all `--lint` checks first.
   - Verify every V-ID in `docs/final-vision.md` has status `VERIFIED` on `SCOREBOARD.md`, and parse its `Note` / evidence fields to confirm all six required items are present (commit sha matching `--sha` when provided, date `YYYY-MM-DD`, command/procedure run, result, evidence link/path, and verifier identity). Exit `0` only when every V-ID passes; otherwise print clear summary counts and first failing IDs and exit `1`.

## Read first

- `docs/final-vision.md` §16.1 (`V-DONE-005`, `V-DONE-006`, `V-DONE-008`, lines 6462–6506)
- `tools/swarm/vision-lint.mjs` and `tools/swarm/vision-lint.test.ts`
- `tools/swarm/swarm.mjs` (`readBoard` / `SB_HEAD`, lines 265–312)

## Acceptance

- [cpu] `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md` (and default invocation when `.swarm/SCOREBOARD.md` is present) exits `0` on `docs/final-vision.md`.
- [cpu] `node tools/swarm/vision-lint.mjs docs/final-vision.md --release` exits `0` and reports 0 `DECISION NEEDED` blockquotes (`V-DONE-008`).
- [cpu] `tools/vision-check.test.ts` tests: valid fixture passing both `--lint` and full RC verification (with all 6 evidence fields at `--sha`); failures on numbering gap, out-of-order bold sections, untagged acceptance line, missing `Depends on` target, status word in requirement text, scoreboard missing/extra row, non-`VERIFIED` row, mismatched commit sha, and missing evidence fields.
- [cpu] `pnpm test`, `pnpm -r typecheck`, and `pnpm verify:cpu` pass.

## Out of scope

- Editing `docs/final-vision.md` or `.swarm/SCOREBOARD.md`.
- Modifying `package.json` (`vitest.config.ts` already picks up `tools/**/*.test.ts`).

## Notes / handoff
- 2026-12-07T05:15:48Z ft-worker-1: claimed
- 2026-12-07T05:31:17Z ft-worker-1: Verified: tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md (880 reqs, 880/880 rows, 0 DECISION NEEDED, 0 errors), vision-lint.mjs --release (0 errors), tools/vision-check.test.ts (11/11 pass), biome check, pnpm -r typecheck, saltline build, and 71/71 test files (1533 pass; note pre-existing Linux x64 1-ULP libm diff in determinism.test.ts and pre-existing cpu-check.mjs missing globalThis.ImageData for cary-quad/ford-dining + 50 unregistered hotspot modules on origin/dev, left untouched per touches scope).
- 2026-12-07T05:31:19Z ft-worker-1: ready for merge: task/T-0001-vision-and-scoreboard-check-cli @ c12a899fba559801c38803b5966a500dff7eaf06 (Added tools/vision-check.mjs and tools/vision-check.test.ts for V-DONE-005, V-DONE-006, V-DONE-008)
- 2026-12-07T05:41:20Z ft-integrator: merged to dev @ 9f9aba55f848f517290fd32856027855f2572ca1
