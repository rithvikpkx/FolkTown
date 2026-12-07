---
id: T-0064
title: WALC Wilmore facade stand-in, Wilmeth denylist and full git-history secret scan
priority: P0
size: S
vision: [V-DONE-001, V-EXP-018, V-OPS-012]
needs_gpu: false
touches: [packages/saltline/src/campus/hotspots/lib/g1-core-walc.js, tools/denylist-names.txt, tools/compliance-scan.mjs, tools/compliance-scan.test.ts]
depends: []
owner: 
claimed_at: 
heartbeat: 
attempts: 0
branch: 
sha: 
created_by: ft-planner
created_at: 2026-12-07T14:51:03Z
---

# T-0064 · WALC Wilmore facade stand-in, Wilmeth denylist and full git-history secret scan

## What to build

Close the two compliance/verifier gaps reported by `ft-verifier-atharv` in `.swarm/verify/2026-12-07-atharv-m5pro.md` ("Gaps for the planner", lines 217–226): replace the real-donor WALC facade lettering with its `data/names.json` stand-in, add the missing Wilmeth donor entries to `tools/denylist-names.txt`, and run full git-history secret scanning inside `tools/compliance-scan.test.ts` so `pnpm verify:cpu` satisfies `V-OPS-012` for immediate `VERIFIED` scoring.

**Guardrail:** Stay strictly inside `packages/saltline/src/campus/hotspots/lib/g1-core-walc.js`, `tools/denylist-names.txt`, `tools/compliance-scan.mjs`, and `tools/compliance-scan.test.ts`. Do **not** alter any WALC collider dimensions or coordinates (`collision-bake-node.mjs --check` must stay 100% unchanged!).

1. **Replace real-donor `WALC_NAME` facade lettering (`V-EXP-018`, `V-DONE-001`)**:
   - In `packages/saltline/src/campus/hotspots/lib/g1-core-walc.js` (line 112), change:
     `export const WALC_NAME = 'THOMAS S. AND HARVEY D. WILMETH ACTIVE LEARNING CENTER';`
     to the uppercase Folk University stand-in from `data/names.json` / `docs/names.md`:
     `export const WALC_NAME = 'WILMORE LEARNING CENTER';`
   - Do not change any geometry boxes, floor heights, or colliders in `g1-core-walc.js`.

2. **Expand `tools/denylist-names.txt` (`V-DONE-001`, `V-EXP-018`)**:
   - Add `Thomas S. Wilmeth`, `Harvey D. Wilmeth`, and `Thomas S. and Harvey D. Wilmeth` to `tools/denylist-names.txt` (alongside existing `Donald Wilmeth`) so `compliance-scan` catches any regression of the real WALC donor names without needing `--strict-signage` exemptions on `g1-core-walc.js` (check if any other non-reserved file hits those 3 names; if any Ojas-reserved file hits them, keep `compliance-scan` default mode green while `g1-core-walc.js` itself has `0` hits even under `--strict-signage`).

3. **Enable full git-history secret scan inside `pnpm verify:cpu` (`V-OPS-012`)**:
   - As `ft-verifier-atharv` noted (`verify/2026-12-07-atharv-m5pro.md` lines 223–226), `V-OPS-012`'s `[cpu]` acceptance line requires `pnpm verify:cpu` to scan the **entire repo and git history** for secrets, whereas `tools/compliance-scan.test.ts:288-296` passed `includeGitHistory: false` / `--no-git-history`.
   - Update `tools/compliance-scan.test.ts` (and optimize `scanSecretsInGitHistory` in `tools/compliance-scan.mjs` if helpful, e.g. fast `git log --all -p` / `git rev-list --all` regex streaming, with an explicit `{ timeout: 45_000 }` on the Vitest test) so `runComplianceScan({ rootDir: DEFAULT_ROOT, includeGitHistory: true })` runs inside `vitest run` (`pnpm verify:cpu`) and asserts `res.stats.gitHistoryScanned === true` (or equivalent) with `0` errors.

## Read first

- `.swarm/verify/2026-12-07-atharv-m5pro.md` ("Gaps for the planner", lines 217–226)
- `docs/final-vision.md` (`V-DONE-001`, `V-EXP-018`, `V-OPS-012`)
- `packages/saltline/src/campus/hotspots/lib/g1-core-walc.js`, `data/names.json`, `tools/denylist-names.txt`, `tools/compliance-scan.mjs`, and `tools/compliance-scan.test.ts`

## Acceptance

- [cpu] `WALC_NAME` in `packages/saltline/src/campus/hotspots/lib/g1-core-walc.js` equals `'WILMORE LEARNING CENTER'`, `tools/denylist-names.txt` includes `Thomas S. Wilmeth` and `Harvey D. Wilmeth`, and `g1-core-walc.js` produces `0` real-person hits under `compliance-scan --strict-signage`.
- [cpu] `npx vitest run tools/compliance-scan.test.ts` runs full git-history secret scanning (`includeGitHistory: true`) and passes with `0` errors (`V-OPS-012`).
- [cpu] `node tools/net/collision-bake-node.mjs --check` passes (verifying zero collider change in `walc`), and `pnpm --filter @folktown/saltline build` + `pnpm -r typecheck` pass.

## Out of scope

- Editing Ojas's reserved hotspot files in `.swarm/DECISIONS.md` or `T-0036`'s 15 hotspot files.
