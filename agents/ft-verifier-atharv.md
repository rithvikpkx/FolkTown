<!-- updated 2026-12-07T05:24:20Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T00:30:00-05:00

## Current state
- Role: GPU verifier on Atharv's MacBook Pro M5 Pro (`SWARM_AGENT=ft-verifier-atharv SWARM_ROLE=verifier`).
- Last dev sha checked: **a7f98513** — functional baseline only (verify:gpu shooter/machines/walk PASS, 0 console errors).
  Report: `verify/2026-12-07-atharv-m5pro.md`.
- **Still to do for a7f98513** (needs the Mac on mains power; it was on battery all of the first run):
  1. `node tools/gpu-verify.mjs --no-build --only=bench` (bench-shooter + bench-walk fps, uncapped).
  2. Arena poses, canonical: `W=1440 H=900 POSES=tools/alt-arena-perf-poses.json node tools/alt-world-shots.mjs` (in `.devbuild`).
  3. Arena poses at CPU throttle 2× (early warning, ~M1): from the workspace root
     `CPU=2 JSON=<file> node .agyfleet/verifier-tools/arena-perf.mjs` (wrapper lives on branch `agy/ft-verifier-atharv`).
  4. Throttled cold first visit: `node tools/load/trace.mjs packages/saltline/dist <out.json> --kbps 2400 --latency 30`
     then `node tools/load/report.mjs <out.json>`.
  Append the numbers to the a7f98513 section of the report as a "mains power" block.
- merged/: empty. VERIFIED: none.

## Next (in order)
1. `pmset -g batt` — only measure fps/load on 'AC Power'.
2. `git fetch origin`; if `origin/dev` moved: `git -C .devbuild checkout --detach origin/dev && (cd .devbuild && pnpm install --frozen-lockfile && pnpm --filter @folktown/saltline build)`, re-run the baseline, new report section.
3. Watch for T-0001 (V-DONE-005/006/008) and T-0002 (V-DONE-001/002, V-OPS-012, V-EXP-016) to reach done:
   - V-DONE-008's [cpu] line already passes on a7f98513 (`node tools/swarm/vision-lint.mjs docs/final-vision.md --release` exit 0) → score VERIFIED once T-0001 is done.
   - V-DONE-006: `node tools/vision-check.mjs --lint` exit 0 (tool comes with T-0001); depends on V-DONE-005 (not REGRESSED is enough).
   - V-DONE-005 cannot pass until the whole vision is VERIFIED at one RC sha. V-DONE-002 has a [human] line.
   - V-DONE-001, V-OPS-012, V-EXP-016: run the scanners T-0002 adds (`pnpm verify:cpu`), check denylist ≥200 entries.

## Traps
- Workspace layout: main checkout stays on `agy/ft-verifier-atharv` (holds `.agyfleet/`); builds ONLY in the detached
  worktree `.devbuild/` (in `.git/info/exclude`). Checking out dev in the main checkout would delete `.agyfleet/`.
- `verify:gpu` passes no `q=`: the shooter page auto-picks High on Apple GPUs and `?walk=1` defaults to Ultra. Its bench
  numbers are therefore High/Ultra, not Medium; the arena-pose runs use `q=medium`.
- `alt-world-shots.mjs` is vsync-capped (60) and measures 2 s per pose; the wrapper measures 5 s with frame-time stats.
- `sysctl` is not on PATH here: `/usr/sbin/sysctl`.
- The Saltline build takes ~1 s; `pnpm install` ~1 s (store is warm).

## Commands
```sh
cd /Users/atharvparsewar/agyfleet/work/ft-verifier-atharv
SWARM_AGENT=ft-verifier-atharv SWARM_ROLE=verifier node tools/swarm/swarm.mjs status
cd .devbuild && node tools/gpu-verify.mjs --no-build            # full: functional + bench
git -C .swarm pull --rebase && git -C .swarm add verify && git -C .swarm commit -m "verify: …" && git -C .swarm push
```
