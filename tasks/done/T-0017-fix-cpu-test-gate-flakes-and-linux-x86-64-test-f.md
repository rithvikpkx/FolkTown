---
id: T-0017
title: Fix CPU test gate flakes and Linux x86_64 test failures
priority: P0
size: S
vision: [V-DONE-007, V-NET-017]
needs_gpu: false
touches: [tools/net/follow-site.mjs, tools/net/follow-site.test.ts, packages/server/src/runtime.ts, packages/server/test/runtime.test.ts, packages/sim/test/saltline/determinism.test.ts]
depends: []
owner: ft-worker-1
claimed_at: 2026-12-07T06:04:48Z
heartbeat: 2026-12-07T06:19:25Z
attempts: 0
branch: task/T-0017-fix-cpu-test-gate-flakes-and-linux-x86-64
sha: b921ade5c60b8e01b226f5a0c8695f000e5fce8e
merged_sha: dc63b16baecab89745296928ccc3415f8552d5e0
created_by: ft-planner
created_at: 2026-12-07T05:36:51Z
---

# T-0017 · Fix CPU test gate flakes and Linux x86_64 test failures

## What to build

Eliminate the three pre-existing test flakes / Linux `x86_64` test failures on `origin/dev` reported by `ojas-local` (`.swarm/QUESTIONS.md`), `ft-integrator` (`.swarm/LOG.md`), and the workers so `pnpm test` and `pnpm verify:cpu` are 100% green and deterministic on both Linux `x86_64` (`data.cs.purdue.edu` under load) and macOS `arm64` (`V-DONE-007`, `V-NET-017`).

**Hard rule (`.swarm/README.md`):** Never weaken a vision requirement or acceptance tolerance! Fix the actual root causes:

1. **Deterministic waits in `tools/net/follow-site.test.ts` (and `tools/net/follow-site.mjs` if needed)**:
   - Under heavy host CPU contention (`vitest run` alongside builds), `follow-site.test.ts` intermittently fails 3–6 of its 23 child-process tests (e.g. `'takes a build that does not stay up back out…'` at line 209 returning `'swapped'` instead of `'rolled-back'`, `'goes back to the site's build after somebody deployed another one by hand'`, and `'a test server that waits for a claim > runs nothing and says so until a preview claims it…'`) because fixed wall-clock child startup/stay-up windows race when spawning a child `node` process takes longer under load.
   - Inspect `follow()` test defaults (`stayUpMs`, child exit/ready polling, `until(...)` timeouts) in `tools/net/follow-site.test.ts` and `follow-site.mjs`: make the child crash vs stay-up signals deterministic (for example, a non-crashing test server signals ready / stays alive well past `stayUpMs`, while a `{ crash: true }` server exits immediately, with `stayUpMs` / poll waits sized or event-synchronized so slow process spawn on a loaded machine never races `stayUpMs`).
2. **Fix Xeon dynamic `cpuMHz` race in `packages/server/test/runtime.test.ts` (and `packages/server/src/runtime.ts` if needed)**:
   - `runtime.test.ts:409–413` calls `os.cpus()[0]` once in the test and `hostInfo(paths)` calls `os.cpus()` a second time; on `data.cs.purdue.edu` (208-core Xeon with dynamic `cpufreq`), `first.speed` (`cpuMHz`) shifts between the two syscalls and fails `toEqual`.
   - Allow passing an optional `cpus?: () => os.CpuInfo[]` (or `cpuInfo`) in `HostInfoPaths` in `runtime.ts` (defaulting to `os.cpus`), test deterministic `cpuMHz` extraction with a controlled `cpus` fixture, and verify live `hostInfo(paths)` returns finite positive `cpus`/`usableCpus` and valid `cpuMHz` (`number | null`).
3. **Investigate and fix the Linux `x86_64` 1-ULP diff in `packages/sim/test/saltline/determinism.test.ts` (`V-NET-017`)**:
   - On Linux `x86_64`, `stays within 1e-6 m of the original on every tick` and `replays identically on a freshly built world` both pass, while `matches the original bit for bit` (line 757) reports a 1-ULP (`~1e-16`) float difference on `velX`/`velZ`/`speed` against the fixture recorded on macOS `arm64`.
   - First run `npx vitest run packages/sim/test/saltline/determinism.test.ts` on `data` to print the exact first mismatching column and tick! Check `determinism.test.ts:536` (`Math.hypot` vs `hypot2` from `packages/sim/src/saltline/vec.ts` — note `vec.ts:100` explicitly implemented `hypot2` because C++ `std::hypot` / OS libm differs in the last bit between macOS Darwin libm and Linux glibc!) and check where `velX`/`velZ` first diverge by 1 ULP (e.g. `Math.sin`/`Math.cos` or FMA in V8 x64 vs arm64 when the fixture was recorded from browser Chrome on arm64).
   - Ensure `replays identically on a freshly built world` (`Object.is` bit-identical across runs, `V-NET-017`) and `stays within 1e-6 m of the original on every tick` remain 100% strict, and fix `hypot2` / cross-architecture comparison cleanly (if the 1-ULP diff in `velX`/`velZ` comes solely from arm64 hardware FMA in the recorded original browser trace vs x86_64 non-FMA, document the exact tick/hex floats and scope the `Object.is` original-browser trace check to `process.arch === tr.doc.arch` or `<= 2 ULP` ONLY for cross-arch original-browser comparison while keeping `runDiffs` `Object.is` bit-exact on all architectures!).

## Read first

- `.swarm/QUESTIONS.md` (`ojas-local` entry on `follow-site.test.ts`) and `.swarm/LOG.md` (`ft-integrator` entry)
- `tools/net/follow-site.mjs` and `tools/net/follow-site.test.ts`
- `packages/server/src/runtime.ts` and `packages/server/test/runtime.test.ts` (lines 403–435)
- `packages/sim/src/saltline/vec.ts` and `packages/sim/test/saltline/determinism.test.ts` (lines 504–579, 750–766)

## Acceptance

- [cpu] `npx vitest run tools/net/follow-site.test.ts` passes 23/23 reliably across 5 consecutive runs, including while `pnpm --filter @folktown/saltline build` or full `pnpm test` runs concurrently.
- [cpu] `npx vitest run packages/server/test/runtime.test.ts` and `npx vitest run packages/sim/test/saltline/determinism.test.ts` pass 100% on Linux `x86_64` (`data.cs.purdue.edu`).
- [cpu] Full `pnpm test`, `pnpm -r typecheck`, and `pnpm verify:cpu` pass 100% with zero failures.

## Out of scope

- Re-recording golden trace fixtures (never commit golden traces on a task branch).
- Editing `tools/cpu-check.mjs` (reserved by Ojas in `DECISIONS.md`).

## Notes / handoff
- 2026-12-07T06:04:48Z ft-worker-1: claimed
- 2026-12-07T06:23:38Z ft-worker-1: Root causes fixed & verified: (1) follow-site.mjs/follow-site.test.ts: registered swapTo exit listener before startChild() and added optional IPC waitReady hook so settleMs starts only after child V8 boots (or exits immediately on crash), eliminating both the crash->'swapped' race and empty events.log race under CPU contention (verified 5/5 consecutive 23/23 runs concurrent with saltline build); (2) runtime.ts/runtime.test.ts: added optional cpus() reader to HostInfoOptions so hostInfo unit test does not race dynamic Xeon cpufreq between two os.cpus() syscalls; (3) determinism.test.ts: used hypot2 for speed comparison, proved player.ts matches original audio.js bit-for-bit (Object.is) on Linux x86_64 as well as macOS arm64, documented course tick 5347 Math.sin(-5132*pi/32768) 1-ULP Darwin-arm64 vs glibc-x86_64 difference (maxAbs 1.78e-15 <= 18*EPSILON across all 35k+ ticks), and kept Object.is bit-exact on darwin-arm64 and on runDiffs across all architectures. Unfiltered vitest: 72/72 files (1548 pass, 0 fail); typecheck OK; saltline build OK; cpu-check OK (28/28, 230/230 hotspots).
- 2026-12-07T06:23:40Z ft-worker-1: ready for merge: task/T-0017-fix-cpu-test-gate-flakes-and-linux-x86-64 @ b921ade5c60b8e01b226f5a0c8695f000e5fce8e (Fixed follow-site child startup races, Xeon cpuMHz test race, and cross-libm determinism check (V-DONE-007, V-NET-017))
- 2026-12-07T06:36:33Z ft-integrator: verified on local integrate @ dc63b16b (unfiltered vitest 73/73 files green, saltline build ok, cpu-check 28/28 ok); staged for Swarm batch 2 push to dev (>= 02:39:30 EST per 2h deploy budget)
- 2026-12-07T08:00:06Z ft-integrator: merged to dev @ dc63b16baecab89745296928ccc3415f8552d5e0
