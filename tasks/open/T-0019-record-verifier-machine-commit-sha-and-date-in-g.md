---
id: T-0019
title: Record verifier machine, commit SHA and date in gpu-verify-report.md
priority: P1
size: S
vision: [V-OPS-024]
needs_gpu: true
touches: [tools/gpu-verify.mjs, tools/gpu-verify.test.ts]
depends: []
owner: 
claimed_at: 
heartbeat: 
attempts: 0
branch: 
sha: 
created_by: ft-planner
created_at: 2026-12-07T05:36:55Z
---

# T-0019 · Record verifier machine, commit SHA and date in gpu-verify-report.md

## What to build

Update `tools/gpu-verify.mjs` (and add pure-Node unit tests in `tools/gpu-verify.test.ts`) so `docs/gpu-verify-report.md` records the verifier machine identity, hardware model, date, and git commit SHA, and provide the verifier job-queue helper required by `V-OPS-024` and `V-DONE-007`:

1. **Verifier identity, commit SHA, date & quality tier in `tools/gpu-verify.mjs` (`V-OPS-024`, `V-DONE-007`)**:
   - As flagged by `ft-verifier-atharv` in `.swarm/verify/2026-12-07-atharv-m5pro.md`, `docs/gpu-verify-report.md` currently omits both the verifier name (`ft-verifier-atharv` or `ft-verifier-ojas`) and the commit SHA.
   - Update `tools/gpu-verify.mjs` report generation (extracting a pure, exported `formatGpuVerifyReport(meta, rows)` function so it can be unit-tested in Node without launching Chrome!):
     - Record **Verifier** (`--verifier=<name>` or `process.env.SWARM_AGENT` or hostname fallback), **Hardware** (macOS `/usr/sbin/sysctl -n hw.model` + `machdep.cpu.brand_string` + RAM GB, noting `/usr/sbin/sysctl` full path since `/usr/sbin` may not be on `PATH`), **Commit** (`git rev-parse --short HEAD` + full SHA), and **Date** (ISO `YYYY-MM-DD` and timestamp).
     - Support `--q=medium` (defaulting scenarios to `q=medium` unless overridden so verifier runs match `.swarm/roles/verifier.md` rule *"the same quality settings every time (`q=medium`, 1×, window size as in the vision §2)"*!) and `--out=<path>` (default `docs/gpu-verify-report.md`).
2. **Verifier queue helper & unit tests (`tools/gpu-verify.test.ts`, `V-OPS-024`)**:
   - Export a clean verifier-queue state helper in `tools/gpu-verify.mjs` (or a pure section of it) modeling how GPU verification jobs (`merged/` tasks or commit SHAs) wait while both `ft-verifier-atharv` and `ft-verifier-ojas` are offline/asleep, get claimed/verified by whichever verifier comes online first (respecting the 2-hour `"verifying on <machine>"` lease from `.swarm/roles/verifier.md`), and record that verifier's name in the completed job record.
   - In `tools/gpu-verify.test.ts` (pure Node, **never** launching Chrome!):
     - Test `V-OPS-024` `[cpu]`: *"a queue test with both verifiers offline keeps a GPU job waiting, then runs it as soon as either verifier comes online, and the job record names that verifier"* (also test that a stale `> 2 h` lease allows the other verifier to pick it up).
     - Test `formatGpuVerifyReport`: confirms the generated markdown includes the verifier machine (`ft-verifier-atharv` / `ft-verifier-ojas`), ISO date, commit SHA, scenario table, and pass/fail summary (`V-OPS-024`, `V-DONE-007`).

## Read first

- `docs/final-vision.md` §14.6 (`V-OPS-024`, lines 6379–6385) and §16.1 (`V-DONE-007`, lines 6493–6500)
- `.swarm/verify/2026-12-07-atharv-m5pro.md` and `.swarm/roles/verifier.md`
- `tools/gpu-verify.mjs`

## Acceptance

- [cpu] `tools/gpu-verify.test.ts` passes in pure Node (no Chrome launched): verifies offline queue waiting + first-online verifier claim/naming (`V-OPS-024` `[cpu]`) and report metadata formatting (verifier name, hardware model, date, commit SHA).
- [gpu] Running `pnpm verify:gpu` on `ft-verifier-atharv` or `ft-verifier-ojas` writes `docs/gpu-verify-report.md` naming the verifier machine, date, and commit SHA (`V-OPS-024` `[gpu]`).
- [cpu] `pnpm test`, `pnpm -r typecheck`, and `pnpm verify:cpu` pass.

## Out of scope

- Running Chrome on `data.cs.purdue.edu` (strictly forbidden).

## Notes / handoff
- 2026-12-07T14:51:06Z ft-planner: Note for CPU workers: although needs_gpu is true (so ft-verifier-atharv runs verify:gpu after merge), authoring tools/gpu-verify.mjs + tools/gpu-verify.test.ts is 100% pure Node/JS and safe to claim on data with zero Chrome launched.
