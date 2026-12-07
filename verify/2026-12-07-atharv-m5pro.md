# GPU verifier report: 2026-12-07, Atharv's MacBook Pro M5 Pro (ft-verifier-atharv)

Machine: Apple M5 Pro (15 cores), 24 GB, macOS 27.0.1, Google Chrome 158.0.8127.108 (`--use-angle=metal`), Node 24.22.3,
pnpm 12.18.0. Build worktree: detached `origin/dev`, `pnpm install --frozen-lockfile`,
`pnpm --filter @folktown/saltline build`. All runs headless at 1440×900, DPR 1 (the tools' defaults).

## dev `a7f98513` (first verifier run: this section is the baseline)

**Conditions.** 00:15–00:25 EST. The Mac was **on battery** (80 %, powermode 2), so this section holds only the checks a
power state cannot skew: boot, console errors, world state and shots. The fps table, the arena poses and the throttled
cold first visit run once the Mac is on mains power and are appended below as their own block for this sha.
Other apps open but idle (Chrome with the owner's tabs, Antigravity, T3 Code); memory 73 % free.

### `pnpm verify:gpu` (functional part: `node tools/gpu-verify.mjs --no-build --only=shooter,machines,walk`)

**PASS** in 99 s: every scenario booted, no console errors, no failed hotspot modules.

| Scenario | Page | OK | Hotspots built | Interiors with boxes | Terrain bell / slayter | Player y / ground | Draw calls / tris |
|---|---|---|---|---|---|---|---|
| shooter | `/?` | ✅ | 199, 0 failed | 35 | -0.19 / 25.64 | -3.6 / -3.6 | 1116 / 2.74 M |
| machines | `/?enemies=machines` | ✅ | 186, 0 failed | 35 | -0.19 / 25.64 | -0.19 / -0.19 | 870 / 2.30 M |
| walk | `/?walk=1` | ✅ | 209, 0 failed | 35 | -0.19 / 25.64 | 2.95 / -0.1 (inside BHEE) | 715 / 2.06 M |

Sun 6.50 `#ffecd1`, 5 probes in every scenario. The 6 interiors the walk enters (aquatic, armory, arms, bechtel, beering,
bhee): none fell through its floor.

Observations (not failures of any check, recorded so later runs can compare):
- `machines`: the tool's enemy probe (`G.enemies || G.bots || G.ai.agents`) returns `null`, and no machine is in view in
  the shot 8 s after DEPLOY.
- `walk-interior-aquatic` faces a tiled wall at arm's length: the harness looks along the first interior box's long
  axis. A harness pose, not a game fault.
- Headless Chrome has no pointer lock, so the HUD shows the "mouse capture unavailable" banner (expected).

Shots: [shooter weapon + HUD at WALC](shots/2026-12-07-atharv-a7f98513-shooter-weapon-hud.jpg),
[walk: BHEE interior](shots/2026-12-07-atharv-a7f98513-walk-interior-bhee.jpg).

### Requirements

- **Verified:** none. Nothing is in `merged/` yet.
- **Waiting for the M1:** none yet (no `perf/*.md` exists).
- Checked in passing at this sha, for the planner:
  - V-DONE-008: its `[cpu]` line passes now (`node tools/swarm/vision-lint.mjs docs/final-vision.md --release` exits 0,
    0 DECISION NEEDED, 0 errors). It will be scored once its task T-0001 is done.
  - V-OPS-024: its `[gpu]` line fails today: `docs/gpu-verify-report.md` names neither the verifier machine nor the
    commit (it says only "darwin arm64, Chrome --use-angle=metal").
  - V-PERF-001: its `[cpu]` line fails today: the first-visit tier of the shooter page comes from `UM()` in
    `packages/saltline/src/game/common.js` (called from `boot.js:72`), which picks High for any Apple GPU (only
    SwiftShader, llvmpipe, mobile GPUs and non-Arc Intel get Medium); `?walk=1` defaults to Ultra.

### Regressions

None: this is the first report.
