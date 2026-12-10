<!-- updated 2026-12-10T05:10:58Z -->
Status: IN_PROGRESS
Updated: 2026-12-10T00:12:00-05:00

## Current state
- Role: GPU verifier on Atharv's MacBook Pro M5 Pro (`SWARM_AGENT=ft-verifier-atharv SWARM_ROLE=verifier`).
- **Headless Chrome is slow again** since this session restarted at about 14:54 on 12-09 (no reboot): it runs in the
  background session (`lsappinfo`: `sess=100001`), and `rafprobe.mjs` at 18:36 and 18:38, on AC and High Power, read
  capped rAF 30.5 and 22.7 Hz and `timeout16` medians 58.1 and 59.4 ms (healthy: 60 Hz and about 17 ms). agyfleet
  restarted the session again at 20:42, not from the desktop, and it did not help: `launchctl managername` prints
  `Background`, and `rafprobe.mjs` at 20:45 (battery, High Power) read 32.6 Hz and 60.3 ms. Atharv's restart from the
  desktop (Aqua) session on 12-08 at 23:25 had fixed it until then; the operator is asked in `PROGRESS.md` (12-09 18:40)
  to do that again. Until then: CPU work and labelled functional browser checks only, no fps or load runs. No browser
  run between 14:54 and 18:36, so no earlier result is affected. dev is still `8782b502`, `tasks/merged/` is empty and
  there is no `perf/*.md`.
- **Last dev sha checked: `8782b502` (seventh + eighth combined bakes: SC, WTHR, MSEE atrium, roomkit B9
  worship/chancel, roomkit covMerged, kit sun fill).** dev has not moved since 12-07 13:02. Report:
  `verify/2026-12-07-atharv-m5pro.md`, section "dev `8782b502`" (swarm commits `45320d5d` and `856a1acb`).
  - `verify:gpu` PASS in 183 s: 0 console errors, 0 failed hotspots, 88 interiors (86 before; new: cov-ag-forestry,
    cov-stadium-health).
  - **macOS power mode: High Power since between 15:43 and 16:30 on 12-08** (`powermode 2`, the owner's change).
    Before that, Low Power Mode (`powermode 1`) was on, on AC as well as battery; it cost about 28 % bench fps, 18 %
    CPU 2× arena fps and 2 s of boot on this machine. The High Power baseline is below.
  - **Power source: battery since between 19:51 and 19:59 on 12-09** (`pmset -g log`; discharging, 80 % at 20:21, 77 %
    at 20:54, 73 % at 23:42 and 70 % at 00:09 on 12-10). Before that AC from about 22:31 on 12-08 (the battery was down
    to 7 %; charging, 71 % at 23:43), and battery from about 18:06 to 22:31 on 12-08.
  - **A/B control under Low Power Mode, `2fc31d23` vs `8782b502`:** bench-shooter 55.1 vs 54.9 / 54.2, bench-walk
    60.6 vs 57.1 / 59.7, arena CPU 2× mean 38.6 vs 39.0, boot 8.8 vs 9.1 s. **No fps regression;** the drop against
    12-07 morning (automatic mode) is the power mode.
  - Arena 1×: all 14 poses at the 60 cap. Cold visit at 2.4 Mbit/s + 30 ms: ready after 41.0 s, 9.27 MB before ready,
    no errors (CPU-bound `hotspots` stage 13.7 → 17.0 s; network-bound `terrain` unchanged).
  - **High Power baseline, 12-08 23:29–23:41, AC, healthy browser** (`verify/2026-12-08-atharv-m5pro.md`, section
    "High Power baseline after the desktop restart", swarm `337d1813`): verify:gpu PASS in 158 s (0 console errors,
    88 interiors); bench-shooter 77.9, bench-walk 82; arena 1× 59.9–60.2 at all 14 poses; arena CPU 2× mean 48.9
    (krach 39.0 the lowest, no frame over 50 ms); arena ready 6.6 s; cold visit ready 36.7 s, 8.65 MB before ready,
    757 requests / 64.18 MB. Against `2fc31d23` in automatic mode: bench +1.8 % / +1.2 %, CPU 2× +3.2 %, cold
    +0.7 s. **No regression.** On AC, High Power performs like automatic mode. These are the reference numbers for
    later dev shas.
  - CPU re-checks: `packages/sim` 330/330, vision-movement 21/21, `vision-lint --release` rc 0. All 8 VERIFIED hold.
  - **V-GAME-016 client gap still open:** `net/local-player.js` unchanged; `vgame016-campus.mjs` gives the same
    SERVER-correct / CLIENT-wrong table.
- **Roomkit LIGHT review, B9 (`world-univ-church` worship/chancel) + covMerged (`aebf0e9f`): PASS.**
  - Diff scope clean (geometry plus coarse room types). `tools/plans/check.mjs` OK: 3/3 modules, 34 poses.
  - Smokes rc 0 and 0 errors; `rk-walk cov-heine` passes. Re-run at the default limits on the healthy browser
    (12-08 23:55): smokes ready in 9.9 / 10.0 s against the 20 s limit, the walk 11.71 m in 3 s, 0 errors. So the
    PASS stands as written (`verify/2026-12-08-atharv-m5pro.md`, section "Re-run at default limits on the healthy
    browser", swarm `d3721ab6`).
  - **Fix-later 1: the University Church annex rooms show the wing roofs inside them** (render-only; colliders fine).
    The kit ceiling is one height for the building (`tools/plans/buildings/world-univ-church.json:16-17`, floors
    `{ y: 1.0, ceil: 5.0 }` → y 3.01), but the module's wings are lower
    (`packages/saltline/src/campus/hotspots/world-univ-church.js:69-70` EAST `top 5`, hip `pitch 3`; `:65` CROSS
    `top 4.2`, `pitch 2.6`). Raycast from the `world-univ-church-room` pose hits the module roof at y 2.30–2.53.
    Shots: `verify/shots/2026-12-07-atharv-8782b502-rk-church-annex-roof.jpg`, `…-rk-church-cross-store.jpg`.
- **12-08 13:00–23:25: headless Chrome on this machine was about 5× slow, so those turns took functional checks
  only (fixed by the restart from the desktop).** An empty test page (`.agyfleet/verifier-tools/rafprobe.mjs`, via
  `tools/chrome.mjs`) got rAF 14–17 Hz, and `setTimeout(16)` fired after 81–97 ms. Node's timers in the same process
  tree were normal (18 ms).
  - **Cause, confirmed by the 23:25 restart:** the battery ran flat, the machine booted at about 12:57, and the
    agyfleet watchdog's cron `@reboot` job restarted this session at 12:58:36, before the desktop login at 13:30. So
    the whole tree ran in cron's background session: the headless Chrome sat in audit session 100001
    (`lsappinfo list`), while the desktop apps are in session 100002.
  - 23:28, after the restart from the desktop: the headless Chrome is in session 100002. Capped rAF is 60 Hz and
    the `timeout16` median 17.0 ms. A plain JS loop runs in 391 ms, against 713 ms in the background session. The
    headless Chrome is `type="BackgroundOnly"` in both sessions, so check `sess=`, not the type.
  - The same build re-run with relaxed limits passes (`READY_MS=40000` smokes rc 0, 0 errors; `HOLD_MS=5000` walk
    11.82 m). check.mjs and the raycast give identical results to 12-07. With the healthy browser the default limits
    pass too (23:55), so the 12-08 time failures were the session, not code.
  - 16:31, High Power: capped rAF 23.5 Hz, `timeout16` median 41.7 ms (was 78–97 ms). Better, still not healthy.
  - 18:49, after agyfleet restarted this session at 18:48 (on battery): capped rAF 25.4 Hz, `timeout16` median
    52.3 ms. The new headless Chrome is again `BackgroundOnly` in session 100001, so the restart still came through
    the cron/watchdog path (evidence: `.agyfleet/verifier-data/8782b502/light/lsappinfo-1849-headless.txt`).
- **12-08 re-check while dev is idle: V-GAME-021 stays VERIFIED** (CPU only; report
  `verify/2026-12-08-atharv-m5pro.md`, swarm `c51b5ef1`).
  - vision-movement 21/21. Independent probe (`.agyfleet/verifier-tools/vgame021-probe.mjs`, rc 0): 12 m/s → 0,
    16 → 21; drops 3.9 m → 0, 4.0 m → 0.9, 10 m → 52.3; 200 m never moves faster than 40 m/s (V-GAME-005 holds).
  - **Owner text note:** "a fall of 10 m deals about 39" is 52 at gravity 21; 39 is an 8.2 m drop.
  - Information: a terminal landing reads 40.175 m/s (the second gravity half-step at `player.ts:628` is not clamped,
    and `p.fallSpeed` carries it into `landSpeed`), so it deals 190.2 instead of 189; lethal either way.
  - Known (T-0008): `/` and `?walk=1` step their movers once per frame with `Math.min(frameDelta, 0.05)`
    (`boot.js:277`). Results shift slightly with the frame rate, and below 20 fps the game runs in slow motion. That
    explains the 12-08 slow walk (2.4 m/s at about 12 fps).
- **12-08 second re-check: V-GAME-020 stays VERIFIED** (CPU only; same report, swarm `8fd57e7e`).
  - vision-movement 21/21, `packages/saltline/test/net/hit-volumes.test.ts` 6/6. Independent probe
    (`.agyfleet/verifier-tools/vgame020-probe.mjs`, 28/28, rc 0): 160 level rays and 2,000 random rays through the
    head centre all give HEAD for exactly 57.2 (`26 * 2.2`) at 2–299 m; the volume edges match the requirement to
    1e-6; 400 cosmetic descriptors give identical hit volumes (the cosmetic is ignored, `player.ts:455-461`).
  - Line 2 holds by construction: no body presets (V-ID-015) or selfie heads (V-ID-012) exist yet.
  - Information: the vision's own numbers leave a 2.5 cm neck gap (body top 1.52, head bottom 1.545) that level
    rays pass through.
  - **Planner note:** the sim's `resolveAttack` has one tuning-wide head multiplier and no falloff
    (`hitscan.ts:158`); V-WPN-018/022/026 need per-weapon zone multipliers, an upper-chest zone and falloff there,
    not only in T-0009's client data. No task covers it.
- **12-08 third re-check: V-GAME-002 stays VERIFIED** (CPU only; same report, swarm `c8f2ac41`).
  - vitest: sim `vision-movement` + `determinism`, netcode `prediction` + `client`, server `room` + `ticker`: 134 pass,
    3 skipped (the opt-in `NETCODE_MEASURE=1` block).
  - Independent probe (`.agyfleet/verifier-tools/vgame002-probe.mjs`, rc 0) on the production server room
    (`createRoomFactory`, campus/hifi world, bot fill):
    - Line 1: a 5-minute 16-seat TDM match is recorded with scripted clients at 30/60/75/144 fps sending wire packets,
      plus a leave, a late join, away, and detach/reattach. Replayed from seed + input log, in-process and in a fresh
      child process, it matches exactly: 18,000/18,000 tick hashes, 0 m over 288,000 seat-ticks, the final scoreboard,
      room stats and all 6 link byte streams.
    - A 10-minute run adds a match end (scoreboard at tick 22,463, 50:29) and the next match: also exact.
    - The seed + 1 control diverges from tick 1.
  - Line 2: the same 1,500 commands with the client rendering at 30/60/144 fps. Server state per seq is byte-identical
    across rates; the production `Predictor` is too (reconciling on `World` and on `surfaceWorld`, and never
    corrected). `renderPosition` changed nothing in 5,639 frames.
  - Information: spawn protection (`invulnerable`) is match-owned and not predicted (`prediction.ts:331-333`), so the
    client corrects it once after a spawn. It is the only field that ever differed.
  - Information: the stuck-rescue counter (`player.ts:491`, a WeakMap) is outside `PlayerState`, so `reconcile`
    replays count those ticks again. Not reached in the runs.
- **12-08 fourth re-check: V-DONE-008 stays VERIFIED** (CPU only; same report, swarm `cd688151`).
  - `vision-lint.mjs docs/final-vision.md --release` rc 0: 880 requirements, 0 DECISION NEEDED, 0 errors, 4 human-only
    warnings (the 12-07 numbers). The doc has not changed since `3c6fa189`, the lint since `60069fc1`.
  - Independent scan (`.agyfleet/verifier-tools/vdone008-scan.mjs`, rc 0): 0 blockquotes of any kind; 4 lines with
    undecided-looking words, all benign; all 45 facts of the 13 decisions in §0 are stated in at least one
    requirement; the 6 flagged sentences, read by hand, are benign.
  - **Owner question (asked in `QUESTIONS.md`, swarm `8dbdc60f`): V-INT-043 (Bechtel robots, line 2366) contradicts
    §9.7, V-NPC-062 to V-NPC-066.** Six robots vs at least 8 of 4 kinds; hack 5 s vs 4 s; a hacked robot fights for
    120 s vs until destroyed or match end; health 150 vs by kind; respawn 90 s after destroyed vs 180 s after taken;
    no Free Roam limit vs display-only in Free Roam (the Modes decision: no weapons in Free Roam); Moonships at
    charging spots vs on the sidewalks in every mode. Both say an 8 s re-hack. All six rows are OPEN with no tasks.
    Not a V-DONE-008 failure: §0 makes a contradiction between two requirements a note for the owners.
    Unanswered as of 19:02 on 12-08.
- **12-08 fifth re-check: V-GAME-008 stays VERIFIED** (CPU only; same report, swarm `2aeaddb9`).
  - vision-movement 21/21. Independent probe (`.agyfleet/verifier-tools/vgame008-probe.mjs`, rc 0; flat World with
    `DEFAULT_TUNING` and with `createVisionTuning()`, identical): the capsule switches 1.8 ↔ 1.15 on the first tick
    both ways; the eye eases exponentially at 11 /s (matches the model to 2e-16; 96.3 % of the way at 0.3 s).
  - 1.3 m beam: standing stops at it, crouched passes (blocked up to an underside of 1.14 crouched, 1.79 standing).
    Releasing crouch half-way under keeps the player crouched until clear, then stands with 0 overlap.
  - 1.5 m ceiling: a released crouch holds (eye max 1.050 over 2 s); walking out in 10 directions stands 0 ticks after
    clear for axis, 30° and 60° exits and 4 ticks (0.067 s) for 45° corners (the test square is 0.9 r). Jump refused
    under it. Ceilings 1.16–1.799 hold the crouch; 1.8 and higher stand at tick 1.
  - Campus (`c1ea2c88` bake, 40,000 positions, 27,992 blocked): `World.headroom` = linear scan = `headroomClear`
    (0 mismatches). The online wrappers forward headroom (`net/local-player.js:183-186` and `:217-219`).
  - Information (planner note in the report): `World.headroom` tests rotated prisms by their AABB, like the old
    `audio.js` `F()`, so a crouched player can be held down beside some raised prisms (about 540 m² sampled under
    69 prisms; reachability not checked).
- **12-08 sixth re-check: V-GAME-005 stays VERIFIED** (CPU only, on battery; same report, swarm `f05364b5`).
  - vision-movement 21/21. Independent probe (`.agyfleet/verifier-tools/vgame005-probe.mjs`, rc 0; the runtime
    `DEFAULT_TUNING`, `createVisionTuning()` and `VISION_TUNING` give identical results): constants 34/26/9/0.6/21/40
    and sprint 6.4 in all three, in all 9 `tuningForMode` ids and in the old `/` mover's `Nt`.
  - Flat ground, 152 runs per tuning: speed and displacement reach 6.4 at tick 12 (0.2000 s) and 0 at tick 15
    (0.2500 s), +34/60 and −26/60 m/s per tick to 3e-15, no overshoot, no reversal. **Zero margin at 60 Hz**
    (continuous 0.188 / 0.246 s): one tick more input delay fails both lines.
  - Drops of 200 m (7 variants) and 1000 m: the downward movement peaks at exactly 40 m/s, terminal from tick 115. The
    stored `vel.y` reads 40.175 (the second gravity half-step, `player.ts:628`, is not clamped).
  - Campus bake: 88 server and 84 client wall-free runs give exactly 12/15 ticks; 8 runs touch a wall and stop early
    there; drops peak at 40 and land at tick 358. The client at Union is the known V-GAME-016 gap (rescued, cannot
    sprint; its drop lands at tick 538).
  - `/` mover model (per-frame `J = min(dt, 0.05)`): over 0.2 s at 24, 48 and 64 fps; over 0.25 s at 30, 50, 75 and
    90 fps; within both at 20, 60, 72, 100, 120, 144, 165 and 240 fps. Information for V-GAME-001 / T-0008.
  - **Owner question (asked in `QUESTIONS.md`, swarm `23625038`): "0.6 /s air drag" (vision line 3101, copied in
    T-0004) vs the linear 0.6 m/s² in the sim (`player.ts:571-594`) and the original (`audio.js:2606`).** A no-input
    sprint-jump keeps 94.2 % of its speed (6.03 m/s, 3.83 m); an exponential drag would keep 69.1 % (4.42 m/s,
    3.30 m). No acceptance line tests it, so no score change either way.
- **12-08 fix-later re-check: the hawkins entrance grass is still there** (functional only, on battery; same report,
  swarm `64c35878`). `53324f9b`'s door aprons landed after the 12-07 review, so I looked again.
  - `tools/plans/check.mjs hawkins,horticulture` OK; the 12-07 coincident-face warning is gone (0 pairs for both).
  - Vertical rays every 0.1 m (`.agyfleet/verifier-tools/hawkins-thr-poses.mjs [--sweep]`): a 1.9 m × 1.5 m hole
    (x 205.2–207.0, z 500.7–502.1) shows `campus_ground` at −0.054 next to the walk at +0.086 (the floor is 0).
  - Cause, described: roomkit's auto-mode entrance cut (`roomkit/index.js:234-255`, `cutApertures`; door-wide box
    from 1.5 m outside the face, 2 cm above the sill) removes the module's canopy walk (`hawkins.js:183-184`, 0.14 m
    over the terrain). The apron does not fire here (ground 5 cm under the floor) and only moves terrain anyway.
  - The same cut leaves an 8.6 cm deep tiled trench down the middle of the vestibule, whose floor is otherwise the
    outdoor walk. Grass tufts also stand on the walk along the façade. All cosmetic, as at `2fc31d23`.
- **12-08, MERGED requirements scored while dev is idle (CPU only; same report, swarm `33d90a6c`):**
  - **V-NET-018 → VERIFIED** (swarm `3d7d5af3`). `pnpm net:bake` twice in `.devbuild` (19:32 and 21:00, about 90 s
    each): in each run both headless Chrome sessions export identical bytes, 22,500/22,500 probes are exact, and the
    run ends "unchanged" at sha256 `c1ea2c88…9769a`, the committed world id. Nothing was written. vitest 98/98 in
    server `http`/`connection` and shared `protocol`: a wrong-world hello is closed with 4003 on a real socket and
    at the connection level.
    - Notes, not blocking: the bake has no destructible-piece ids yet (destruction is not built; T-0060 is open).
      The card says "The map has been updated", where the vision says "Game updated — Reload".
  - **V-NET-017 stays MERGED** (re-scored with a note, swarm `8daca5a1`).
    - The Node half passes: `golden-traces.mjs --check` reports course, harbour and campus current, and
      `determinism.test.ts` passes 15/15 with none skipped.
    - No tool replays the traces in a headless browser build, and no task covers that.
    - The traces are movement only: no firing, lag compensation, bots, vehicles, destruction or match flow.
    - Planner line in the report.
- **12-08, OPEN rows checked against the existing code while dev is idle (CPU only; same report, swarm `7156a61a`).**
  344 OPEN rows have only `[cpu]` lines and no task (`.agyfleet/verifier-tools/open-filter.mjs`).
  - **V-NET-019 (OPEN) → VERIFIED** (swarm `96ab4483`). The planner had listed it for a new task.
    - vitest 105/105 (server `connection`, shared `protocol`, saltline `net/socket` + `net/status-ui`). A hello with
      `PROTOCOL_VERSION + 1` gets 4002. `closeInfo(4002)` gives "A new version is available" with `reload`. After
      one self-reload, a second 4002 shows the Reload card and stops the link.
    - On a real socket, `abuse.mjs` `hello-shape` gets 4002 for protocol 999 and 0.
  - **`pnpm net:abuse`: 30/30 pass.** V-NET-052, -054 and -065 are not scored. Their gaps are in the report's planner
    lines:
    - V-NET-052: the frame flood is 3.3× the limit, not 10×.
    - V-NET-054: there is no fuzz against a running server and no tick p99.
    - V-NET-065: `/metrics` without a token gives 404, not 401, and there are no NPC or anomaly fields.
  - **V-NET-021 and V-NET-011: checked, not scored** (swarm `25405dff`). vitest 187/187 in netcode `clock`, sim
    `match`, server `rooms` and `room`.
    - V-NET-021: there is no 80 ms-jitter queue test. In `vnet021-queue-probe.mjs` (the `clock.test.ts` harness),
      depth is in 2–6 for 75–77 % of reports at ±80 ms and 63–64 % at ±40 ms with the defaults (target 2, the
      window's floor). The server also holds a starved player for 12 ticks instead of repeating the last command.
      **Owner question** in `QUESTIONS.md` (swarm `60903e90`): hold or repeat; ±80 ms or 80 ms peak to peak.
    - V-NET-011: the 60 s close is tested (`rooms.test.ts:590`). No fast-clock server test runs 3 matches at the
      default rules with each phase timed to ±1 tick.
- **12-09: V-NET-023 and V-NET-028 checked by code reading; nothing run, not scored** (new report file
  `verify/2026-12-09-atharv-m5pro.md`, swarm `15bf177a` + correction `c3399620`).
  - V-NET-023: `net:checks lag` counts snaps but passes on `err.n >= 100 && err.p99 < 0.25` alone
    (`browser-checks.mjs:1018-1024`). No loss can be set: not in browser-checks (`--lag-ms` / `--jitter-ms` only),
    `?lag=` (`online.js:238-244`) or lagsim (`lagsim.ts:24-36`).
  - V-NET-028: the same loss gap; the drop case runs with no lag (`:913`); no quality flag exists (V-UI-020 is
    T-0049, in review). T-0054 plans its V-NET-028 tests in `packages/server/test/resilience-and-join.test.ts`,
    which alone won't pass a line that names `net:checks`.
  - **Chrome launchers: owner question** (`QUESTIONS.md`, swarm `11fd6367`). `net:checks`, `net:restart`, `net:perf`
    (`tools/net/browser-kit.mjs:318`), `net:tabs` (`tools/net/tabs.mjs:451`) and `tools/load/trace.mjs` start Chrome
    themselves, not through `tools/chrome.mjs` (DECISIONS 2026-12-07). Eleven `[cpu]` lines name the net tools, and
    V-NET-066 runs them all. I had run `trace.mjs` (the cold visit) on 12-07 and 12-08 before noticing. Until the
    owners answer, none of them runs, and `baseline-chain.sh` skips the cold visit unless `COLD=1`.
- **12-09 00:25: random VERIFIED re-check, V-GAME-020 stays VERIFIED** (swarm `71292dc4`): `vgame020-probe.mjs` 28/28,
  rc 0, byte-identical to the 12-08 run on the same sha; vitest vision-movement + hit-volumes 27/27.
- **12-09 01:00: OPEN rows V-NET-006, -012, -040, -050, -051 and V-MAP-165 checked; none scored** (report
  `verify/2026-12-09-atharv-m5pro.md`, swarm `817716b3`; no task names any of them). New tool
  `.agyfleet/verifier-tools/vnet-server-probe.mjs` (branch `agy/ft-verifier-atharv`): the production server code on
  a fake clock in Node 24, 6 s, deterministic.
  - **V-NET-051 fails:** commands held 1.5 s and released give 7 shots, all rewound the full 350 ms; 6 hit, 4 of them
    only on the rewound poses. Same through `Connection` (oldest 30 of 91 frames passed) and straight into `Room`.
    The 29-31-tick backlog never drains. `clampView` clamps instead of discarding (`lagcomp.ts:119-130`, pinned by
    a lagcomp test); nothing detects a gap followed by a burst.
  - **V-NET-040 fails:** a client sending empty commands every tick is never removed; the timer is wall clock, reset
    by any command batch, and counts warm-up and scoreboard (`rooms.ts:252-257`, `:844-858`).
  - V-NET-050 (P0), V-NET-006 and V-NET-012 are not built; V-MAP-165 has no play-bounds check and lacks named views.
  - Server vitest (rooms, lagcomp, room, connection) 182/182.
- **12-09 01:10: OPEN rows V-MAP-011, -021, -030, -142, -168, -176, V-NET-062 and V-OPS-008 checked; none scored**
  (report section, swarm `c00826c7`; no task names any of them). New tools on branch `agy/ft-verifier-atharv`:
  `vmap-registry-probe.mjs` (zone tiers, coverage.md, landmarks, §3.4–§3.12 ids vs modules) and
  `vmap176-nav-islands.mjs` (campus nav components before and after the server's bridging, 3 s).
  - V-MAP-011, -142, -168, -030 and V-OPS-008 are not built. The `landmarks` block has 3 entries (1 of 159 hero ids).
  - V-MAP-021: no check. All 5412 colliders have one tier (4012 low, 1400 medium) but none is `hero`; all 159
    hotspot ids named in §3.4–§3.12 have a module.
  - V-MAP-176 fails: 826 nav components after bridging; the main one is 99.234% of walkable area. The walled fields
    (Ross Alexander, Folk Field, Bittinger, pitches) and a 4.28 ha patch at (710, 2338) are islands.
  - V-NET-062 fails: no retention job; the only persisted file is the drain state file.
- **12-09 01:40: random VERIFIED re-check, V-GAME-008 stays VERIFIED; T-0029's HUD rows checked, none scored**
  (report sections, swarm `cee2cce6`).
  - V-GAME-008: `vgame008-probe.mjs --campus 40000` rc 0, the same as on 12-08 apart from the time (16.2 s here,
    45.5 s in the background session); vision-movement vitest 21/21; T-0004 is done, V-GAME-004 is not REGRESSED.
  - New `hud-t0029-probe.mjs` (with `fake-dom.mjs` and `vite-hooks.mjs`) builds the real HUD in Node on a fake DOM.
    Today's HUD passes the `[cpu]` lines of V-GAME-032 (6 lines in 2 s leave the 4 newest; each goes 4.2 s after it
    appeared, within a frame at 30/60/144 Hz) and V-GAME-031 (a hit from behind points to the bottom at 6 yaws).
    T-0029 is open, so both stay OPEN.
  - V-GAME-036 fails: `Math.ceil(magSize * 0.27)` at `hud.js:412` flags 9 of 30 rounds; the cues read "Low ammo"
    and "Empty — Q swaps". V-GAME-033 fails: the gap is about 4 px too wide (`+ 4` at `hud.js:383`) and sprinting
    widens it instead of hiding it. V-GAME-030 is not built (markers are hit, weak and kill only).
- **12-09 01:55: OPEN UI rows checked (none scored), two owner asks, one correction** (report section, swarm
  `ffd7d639`; asks `9fd74740` and `83c6ed18`).
  - New `hud-ui-probe.mjs`: today's damage arc meets V-UI-022's angles (0°, 90° and 225°; 36 cases, 0° off) and
    V-UI-021's three marker classes (`hit`, `weak`, `kill`). Neither row has the unit test its line asks for, and the
    three hit sounds share the `impact_enemy` id.
  - Not built: V-UI-026 (one static intro card), V-UI-031 (no distance, badge, killer health or Spectate; the
    ELIMINATION event carries no distance), V-OPS-021 and V-UI-039 (no Credits screen).
  - V-UI-045 note for the planner: `hud.js:605`, `:607`, `:620` and `:698` say "Purdue" and "West Lafayette", and
    T-0051's guardrail keeps it out of `hud.js`.
  - Asked: V-GAME-031 against V-UI-022 (1.2 s vs 1.5 s, 35 vs 30 HP; T-0029 uses 1.2 s and 35), and V-OPS-021's
    "Purdue University" disclaimer against V-UI-045's no-"Purdue" audit.
  - Corrected the V-GAME-030 bullet of the 12-09 report: an offline headshot gets `weak` too
    (`game/enemies.js:1023`, `:1755`), not `hit`.
- **12-09 02:05: random VERIFIED re-check, V-GAME-007 stays VERIFIED** (report section, swarm `5140db31`).
  - `vgame007-probe.mjs .devbuild` rc 0, identical below the header to the 12-07 run: apex 0.9993 m on tick 19,
    coyote and buffer windows both 7 ticks, no jump crouched under 1.4 m. Vision-movement vitest 21/21.
  - Headless Chrome (`vgame007-browser.mjs`, rAF 60 Hz): `/?core=shared` apex 0.9993 m in three runs. Run 1's air
    time and top speed were a tick off (frame sampling, see Traps); runs 2 and 3 match 12-07.
- **12-09 02:25: OPEN rows V-GAME-025, V-GAME-014 and V-DONE-004 checked; none scored** (report section, swarm
  `08eb122e`).
  - V-GAME-025: friendly fire "off" passes (`room.test.ts:1439` and the hitscan and lagcomp teammate cases, 3/3),
    but no setting turns it on, so there is no 50 % damage (13 per M4A1 body hit) and no team-kill penalty.
  - V-GAME-014: there is no reduce-motion option, so line 1 fails. Footsteps pass in the sim for all three gaits
    (new `vgame014-footsteps.mjs`, rc 0), but `player.test.ts:200` checks walk and sprint only.
  - V-DONE-004: new `vdone004-devices.mjs` (CDP device emulation through `tools/chrome.mjs`, rc 1). The iPhone and
    the Android tablet get the title screen over the campus at quality low, `#view` visible, and no message. Shots
    in `verify/shots/`.
- **12-09 02:40: random VERIFIED re-check, V-GAME-016 stays VERIFIED; a correction and an owner ask** (report
  section, swarm `8ed06fea`; ask `0f340034`).
  - `vgame016-probe.mjs` rc 0 and `vgame016-campus.mjs` both identical to 12-07; vision-movement vitest 21/21. In
    Chrome, `/?core=shared` gives 88 health at 2.1 s at the spawn; the client-wrapper gap is unchanged (dies standing
    at (−575, 615), no rescue 5 m under (−3015, −865)).
  - New: the default `/` page (old mover) never rescues a player 5 m under the ground. It puts them back on the
    terrain at once with 100 health (`mats.js:2405`, `:2423-2424`; its own rescue at `audio.js:2650` fires only
    below −302.2 m). The 12-07 report's "the default single-player game is fine" was wrong; corrected in the report.
  - Kept VERIFIED for the same reason as V-GAME-002 on 12-08 (the rule passes in `packages/sim`; `/` waits for
    V-GAME-001). Asked the owners which build the movement rows are scored on; if the client paths count,
    V-GAME-016 becomes REGRESSED.
- **12-09 03:05: OPEN rows V-MAP-175 and V-MAP-173 checked, neither scored; `net:bench` exits 1 on RSS** (report
  section, swarm `6506dda3`).
  - V-MAP-175: `collision-bake.mjs --check` exits 0 (22,500 probes exact) but prints no size and has no budget. The
    bake is 14.64 MB, 2.44 × 6 MB, and the terrain alone is 10.1 MB of it. No tool reports collision memory; the new
    `vmap175-collision-mem.mjs` finds RSS +248 MB on load and 79 MB held live (heap plus ArrayBuffers).
  - `pnpm net:bench`: the tick, late-tick and bandwidth budgets pass, but RSS ends at 420 MB against its 200 MB budget
    for 4 rooms (rc 1). T-0053's pre-deploy suite runs it first.
  - V-MAP-173: the shipped tree is 149 MB (passes), but the default page loads 216 JPEG/PNG files (412 requests;
    prewarm's force-cache fetch asks for most files a second time). `?ktx2=1` still loads 109 JPEGs: 80 manifest
    misses and 29 from loaders that skip `loadTex`. The two weapon GLBs have no meshopt. New `vmap173-assets.mjs`.
- **12-09 03:30: random VERIFIED re-check, V-GAME-002 stays VERIFIED; three probe bugs fixed** (report section,
  swarm `357149d3`).
  - vitest 134 passed, 3 skipped (6 files). `vgame002-probe.mjs all` with the 12-08 seeds is identical to 12-08
    (`vgame002-diff.py`: 0 of 49 lines differ). Two fresh 10-minute recordings (TDM `0xdecd37cb`; FFA `0x2fd74e68`,
    with a match end) replay exactly, in-process and in a child process.
  - Part B over 10 seeds: the server's state after each command is byte-identical at 30, 60 and 144 fps for all of
    them, and the production `Predictor` on the bake world differs only in the spawn-protection flag.
  - The probe always exited 0 (now rc 1 on FAIL). It also failed on cross-rate diffs in that flag alone and on seqs
    acked before a client's first own state (a 160 ms first-frame hitch, statue seed `0x1be9ad5f`); both are now
    counted apart. No earlier verdict changes: every earlier run printed PASS.
  - New evidence for the 12-07 wrapper gap: the online client's `surfaceWorld()` prediction is wrong after every
    command at the Union spawn (error mean 2.2 m, 4–6 snaps a run) and after 69 % of them at Krach, and there it
    differs by render rate. If the owners count the client paths, V-GAME-002 becomes REGRESSED along with V-GAME-016
    (report asks).
- **12-09 04:00: OPEN row V-TER-001 (survey terrain) checked while dev is idle, not scored; owner ask** (report section,
  swarm `ef7f85b6`; ask `ecda0605`).
  - Line 1 (500 random points within 0.25 m of 3DEP at true scale) has no repo check, and T-0007 (open, P0) neither
    fetches nor bakes the DEM. My `vter001-probe.mjs` (seed `0xbe5ee44c`, 600 3DEP answers, all at 1 m): 477/500 within.
    Natural ground 347/349 (309/309 below 15 % slope); a least-squares fit finds low-pass smoothing (σ_eff 1.42 m: the
    bake's 1 m Gaussian, the fetch's resamplings and the 2 m grid) and no offset. Pads miss by up to 3.90 m (flattened
    to the perimeter median) and graded roads by up to 0.83 m.
  - Line 2: `terrain-pack.mjs --check` exits 0 and the 12 m ring reaches 1,054–1,060 m past the detailed area, but the
    play lobes are not on the 2 m grid: Celery Bog 5 % at 2 m and 6.7 % on no level (edge-clamped, up to −2.71 m off),
    Lilly 0 % at 2 m and 95 % on no level. T-0007's test "covers detailed area, lobes, and ring" will fail on the lobes
    unless the terrain is re-baked.
  - The road grading has no ±1.2 m clamp (`alt-bake-terrain.py:122-126`, a V-TER-005 gap; planner list). The owners are
    asked whether line 1 skips pad and road cells, compares with 3DEP smoothed to 2 m, or stays literal, and whether all
    500 points must pass.
- **12-09 04:14: random VERIFIED re-check, V-NET-018 stays VERIFIED** (report section, swarm `d8ef834e`).
  - `pnpm net:bake` twice in `.devbuild` (04:07, 04:08; on AC, Chrome at full speed, 37 s a run): both print "unchanged"
    with sha256 `c1ea2c88…9769a`, both sessions identical, 22,500/22,500 probes exact, rc 0, tree clean. With headers
    and timings masked, the logs equal 12-08's line for line. Protocol tests 98/98 (the two 4003 tests and the
    close-code map).
  - Informational: `node tools/net/collision-bake-node.mjs --check` (T-0018; Node v24.22.3) exits 0 in 13 s (3.39 GB
    RSS) only through its cross-libm path: 1,724 roof boxes differ by up to 2.27e-13 m and 22,420/22,500 probes are
    exact (max 1.02e-11 m). Chrome 158 reproduces the committed bytes on this Mac and Node does not, so the gap is not
    only Darwin vs glibc libm, as T-0018 and T-0032 assume (report gap item for the planner and T-0032's reviewer).
- **12-09 05:02: OPEN rows V-AUD-001 and V-MAP-029 checked while dev is idle, not scored** (report section, swarm
  `9d77df08`; no task names either).
  - V-AUD-001 fails both halves (`vaud001-scan.py`, rc 1): 0 audio files tracked or shipped, no manifest, no test; every
    sound is a `gen:` synth from `fx.js`. The harbour set still plays on campus: `foghorn`, `gull_cry`, `halyard`,
    `container_bang` and `sea` (`audio.js:92-95`, `:104`), the sea loop (`:1142`) and `$t` (`:1147-1188`, every frame in
    play at `:1644`), while only the harbour level, backdrop and ground are gated on `?level=harbour`
    (`boot.js:158-162`). In `dist`: `sea` 41, `foghorn` 4, `gull` 82, `halyard` 3, `container` 32. A literal whole-build
    scan can never pass (`container`, `seaY`), so the planner item asks for a scoped test.
  - V-MAP-029 line 1: the bake check passes (turn 30) but compares only the bake with the colliders. The whole-map audit
    (`tools/hifi/ft-lock.sh node tools/collision-audit/audit.mjs --out /tmp/ftv-audit-t34`, 04:28–04:56, 1,710 s, rc 0
    whatever it finds; corrections on, interiors built, 104,736 colliders, 395 give way, 5,820 runs) finds 21,992
    standing places inside drawn solid (12-04: 32,392, before the audit built interiors; plants 5,328 of them), 9,215
    invisible places with the edge aside (12-04: 4,891; mackey 2,712 as on 12-03; collision-fixes boxes 4,783:
    cov-far-sw 2,153, hicks 660, ross-ade 578) and 15,680 give-way cells (aquatic s17–s19: 15,338). The five (inside own
    solid / invisible at own colliders / `fixes.mjs` shapes): krach 86 / 12 at s41 / 4; windsor 120 / 0 / 4; tss 134 / 0
    / 0; cordova 189 / 0 / 12, plus 232,291 low places (gap 114 slabs); aquatic 10 / 311 at s17–s19 / raise all three to
    5.41 m. `fixes.mjs --list` without `--out` (writes nothing): drop `m:hicks:b14` and `m:ross-ade:s825`, raise 3, 73
    wall shapes for 776 cells, 21,353 post cells left open (gap 113).
  - V-MAP-029 line 2: `hotspot-holes.mjs` (12 s, rc 1) finds union A 866/227,000, B 310, C 6 and elliott A 7,780/297,600
    (fly tower 5,902), B 318, C 0, where the 12-01 `docs/hotspot-holes.md` says 0/0/0. The probe volumes predate the
    walk-in interiors, the ray test skips instanced meshes, and the tool covers 2 of 159 heroes with no hole size
    (planner item).
- **12-09 05:21: random VERIFIED re-check, V-NET-019 stays VERIFIED** (report section, swarm `a2010da5`).
  - vitest 105/105 as on 12-08 (the 4002 handshake test with `PROTOCOL_VERSION + 1`, both close-code tables,
    `afterClose`, the link's guard test, `offerReload`). `abuse.mjs --only hello-shape,hello-world` 2/2 and
    `--only build` pass, and a temporary copy whose `protocol 0` hello sends `PROTOCOL_VERSION + 1` passes too: a real
    server answers the line's own value with 4002 'protocol mismatch' (copy deleted).
  - Mutation check (`vnet019-mutation.mjs`, rc 0 = every outcome as expected): breaking the version check, 4002's
    `reload` action or the link's card fails tests; a changed reason text is caught only by `abuse`; removing the
    lobby's `status.offerReload(code)` (`lobby.js:688`) fails nothing, as no test imports `lobby.js` (gap item for the
    planner). Correction to the 12-08 section: the guard test covers a 4002 after a welcome; a stale client refused at
    its hello gets the card from the lobby (`failed()` then `offerReload`).
- **12-09 05:57: OPEN row V-TER-015 (solid trees) checked while dev is idle, not scored; owner ask** (report section,
  swarm `729009e0`; ask `6de65c83`; no task names the row).
  - New `vter015-trees.mjs` (under 1 s, rc 1) loads the bake as the server does (`c1ea2c885429`, 104,728 boxes and
    prisms), all 65,515 veg.bin records and the 5,488 zone props, and replays `loadContextTrees` without the hotspot
    covers and the module plazas, so its 58,207 candidates are a superset of the drawn trees. 34,363 trees over 10 cm
    have no collider at 1.0 m: 26,876 beyond the bake's physics bounds, 6,641 behind the `playerOnly` lobe walls, 732
    zone props under hotspot covers (not drawn) and 114 play-area candidates. The other 23,245 play-area candidates over
    10 cm have one (23,240 a `collision-fixes.json` trunk box).
  - Are the 114 drawn? The collision audit over 31 squares that hold 33 of them, as shipped and with `--raw`
    (05:42–05:47, rc 0), read by the new `vter015-audit-check.py`: without the corrections all 153 judged boxed veg.bin
    trees show drawn trunks the flood walks into (0.103–1.188 m), while the 33 misses and the 62 covered zone props
    there show nothing drawn in either run. The other 81 were not audited (turn 34's whole-map run had `fixes.mjs`
    adding one tree trunk).
  - Asked the owners which trees the line counts: the drawn trees inside the physics bounds, every drawn tree a bullet
    can reach (behind the lobe walls too), or every tree, as written. The foliage half has no acceptance line, and
    `docs/alt/context.md:58-61` is out of date (it says the extra trees have no collision).
- **12-09 06:21: random VERIFIED re-check, V-GAME-005 stays VERIFIED** (report section, swarm `6b06ee6e`).
  - vision-movement 21/21 as on 12-08. `vgame005-probe.mjs` rc 0, its output byte for byte the 12-08 18:57 run's:
    6.4 m/s at tick 12 and a stop at tick 15 in all 152 runs per tuning (runtime `DEFAULT_TUNING`,
    `createVisionTuning()`, `VISION_TUNING`), no drop faster than 40 m/s, and the campus spawn and 11 arenas unchanged.
  - New mutation check (`vgame005-mutation.mjs`, 06:11-06:14, rc 0 = every outcome as expected): the test catches the
    six `DEFAULT_MOVE_TUNING` constants and the loss of the fall clamp. It misses braking at `accelGround`, air control
    at `accelGround`, a runtime `DEFAULT_TUNING` move table of its own (accel 20 would need 0.32 s) and a changed `Room`
    default tuning; the six golden-trace tests in `determinism.test.ts`, one bot test and three `room.test.ts` tests
    catch those. So every change tried fails a test under `packages/`, all of which `pnpm test` runs; no gap item.
- **12-09 06:37: OPEN row V-MAP-013 (reference photo library) checked while dev is idle, not scored; owner ask** (report
  section, swarm `e8807b10`; ask `6489f5c1`; no task names the row).
  - New `vmap013-photos.mjs` (0.4 s, rc 1). The pose half is not built: none of the 1,483 images under `reference/hifi/`
    and `reference/alt/` has a pose entry. The 901 camera poses in the 295 tracked JSON, CSV and YAML files are render
    poses keyed by shot name, and the only per-photo logger, `reference/hifi/g5-farwest/sv.mjs:14`, records no y and its
    log is not in the repo.
  - Counts of the 159 hero ids (the backticked §3.4–§3.12 ids with a hotspot module): with all at 12 photos, 44 reach
    it; with the rows' own tiers, 48 reach their minimum (64 when alias folders such as `alt/univ` and
    `reference/hifi-v2/exteriors/<id>/` count too). None of the 24 ids at "medium tier or better" has 3, and none of the
    zone's 1,400 medium colliders has a folder. `union` has 6, `university-hall` none (its photos are in `alt/univ`).
  - Asked the owners whether the hero tag of V-MAP-021 (`:737`, every building named in §3.4–§3.12) covers the 24 ids
    that their rows put at "medium tier or better" and the four Chauncey blocks at "medium or low tier" (`:1408`), or
    whether the row sets the tier, and whether named props and spaces need 12 photos.
- **12-09 06:59: random VERIFIED re-check, V-GAME-021 stays VERIFIED; one planner gap item** (report section, swarm
  `7b404762`).
  - vision-movement 21/21 as on 12-08. `vgame021-probe.mjs` (the 12-08 version) rc 0, its 37 lines byte for byte 12-08's
    `vgame021-probe.txt`: 16 m/s deals 21 and 12 m/s 0; a 6 m drop lands at 15.925 m/s for 20.475 with both tunings.
  - New mutation check (`vgame021-mutation.mjs`, 06:53-06:55, rc 0): the test catches the threshold, the scale and a
    landing that no longer applies its damage. A runtime `DEFAULT_TUNING` move table of its own passes the test but
    fails `player.test.ts`'s landing test and four golden traces. A changed `Room` default tuning (`room.ts:372`) passes
    all 65 test files under `packages/`, so the report asks the planner for a `room.test.ts` landing at 16 and 12 m/s.
  - Extended `vgame021-probe.mjs` (46 lines, about 2.8 s; its first 36 lines unchanged): the line with each tuning's own
    move table, for `DEFAULT_TUNING`, `createVisionTuning()` and a room built like `main.ts:78` on the campus collision
    world (it prints that `main.ts` line). With it the mutation check (06:57-06:59, rc 0) shows the probe catching all
    five changes. Reference output: `verifier-data/8782b502/vgame021-probe-t39b.txt`.
- **12-09 07:40: OPEN row V-MAP-022 (true heights) checked while dev is idle, not scored; owner ask** (report section,
  swarm `d1943a50`; ask `2eaa5a11`).
  - Part 1, new `vmap022-heights.mjs .devbuild` (rc 1): 927 of the 2,179 detailed-area colliders have `hsrc` `default`
    (641 in the box, 286 in the Celery Bog lobe; 3,034 more in the ring, not counted). The campus box of the repo's own
    LiDAR pass still has 26. The repo has no check: the bake only prints `Counter(hsrc)` (`alt-bake-zone.py:220`).
  - Part 2, new `vmap022-lidar.mjs`: a Node port of `bldg-lidar.py`'s returns p90 and `heights.py`'s DSM p90 that reads
    the public 3DEP EPT with `laz-perf`. Seed 638180783 over the detailed area: 19/30 (returns) and 23/30 (DSM) within
    0.5 m, defaults 5/11. Control over 30 `lidar` colliders (seed 482482165): DSM 27/30, so the zone's `lidar` heights
    are `heights.py`'s DSM p90. The port reproduces `docs/alt/world.md:162`'s Wang, Lyles-Porter, FUSE and Dauch
    numbers.
  - Owner ask (12:39Z): which p90 counts on small buildings under trees (returns, DSM or the repo's tree rule,
    `docs/alt/world.md:165`)? 127 of the 326 detailed-area `lidar` dwellings are over 10.5 m. Planner item: the node
    check, LiDAR heights for the 927, levels used where LiDAR exists (Niswonger, cover 0.97) and the levels formula's
    +0.8 m.
  - Also corrected in place at 07:09 (swarm `32e22075`): the V-GAME-021 section and its gap item first said that no
    server test checks fall damage; `room.test.ts:1480-1504` drops a seat from 30 m and expects a lethal fall. The gap
    stands (no test pins 16 and 12 m/s for a production room).
- **12-09 08:07: random VERIFIED re-check, V-DONE-008 stays VERIFIED; owner ask** (report section, swarm `bb8129f5`; ask
  `c94e53b8`). It was the last of the 12-09 draws: all 10 VERIFIED rows were re-checked today.
  - Neither `docs/final-vision.md` (`3c6fa189`) nor `vision-lint.mjs` (`60069fc1`) changed since 12-08. The acceptance
    line passes (07:57, rc 0): 880 requirements, 0 DECISION NEEDED, 0 errors, 4 human-only warnings; below its header
    the output is 12-08's line for line. `vdone008-scan.mjs` with and without `--all` is byte for byte 12-08's. vitest
    `vision-lint.test.ts` and `vision-check.test.ts`: 18/18.
  - New mutation check (`vdone008-mutation.mjs .devbuild`, 07:59, rc 0, 19/19 as expected), on temp copies of the
    vision: the lint catches 9 of 18 open-decision variants (the two forms the vision once defined, with `**` or `*`, no
    space, an indent, an alert's second line, and inside a code fence, which its decision pass does not skip). It misses
    8 blockquotes (among them `> Decision needed:`, `> **Open decision:**`, a nested `> >` and a `- >` list item) and a
    plain paragraph. The scan catches all 18. Planner gap item in the report (a test gap, not a defect): since
    `3c6fa189` the vision no longer says what an open-decision blockquote looks like.
  - Owner ask (13:07Z): V-INT-002 (`final-vision.md:2062`) still lays generated interiors out from the footprint, floor
    count, storey height, entrances and type, seeded by the OSM id, "themed, not faithful", while the 12-07 decisions
    (`DECISIONS.md:6-7`) and `tools/plans/README.md:3-4` build them from the FMS floor plans (47 layouts on dev).
    V-DONE-008 says a later decision is made by editing the requirement: should V-INT-002 be edited? No score depends on
    it (V-INT-002's three [cpu] lines test neither the inputs nor faithfulness).
- **12-09 08:37: OPEN row V-MAP-159 (solid furniture), not scored** (report section, swarm `015c1cb5`). dev idle; the
  last check was a re-check. Verdict: stays OPEN (P0, no task; V-MAP-158, OPEN, blocks it too).
  - The line can't run as written: `audit.mjs` reports cells per 64 m square, not objects, has no furniture class or
    0.3 m threshold, exits 0 whatever it finds, and tests a player's body only. Furniture is walk-through by design:
    known gap 113 (`docs/known-gaps.md:71`), `fixes.mjs:406-409` (thin posts) and `page.js:368-378` (a wall from a metre
    up); `street.js`, `env/furniture.js` and `roads.js` make no collider, and `world.add` has no shape under 1 m. The
    vision wins over gap 113, so this is a planner gap, not an owner question.
  - New data check `vmap159-furniture.mjs` (rc 1): of the 532 objects `street.js` places in the play area (a superset:
    the hotspot covers are not replayed), 468 have no collider in the bake (lamps 150 of 151, racks 159 of 175, benches
    77 of 86, bins 51 of 62, all phones, hydrants and flagpoles); control: 4,168 of 4,168 tree boxes found.
  - Collision audit over 6 squares (ft-lock, 08:26–08:29) and new `vmap159-audit-check.py`: of 98 judged objects, the 53
    drawn ones all have a body standing inside, including three the bake classes "small"; 10 (8 lamps, the flagpole, a
    bus shelter) also have drawn wall cells with no collider. The other 45 show no `hifi_street` record. Planner gap
    item in the report: colliders for the furniture itself, a per-object report with a failing exit, and bot and shot
    tests. For V-MAP-158: `street.js` draws no bollards (44 nodes).
- **12-09 09:10: OPEN row V-INT-009 (interior nav), not scored** (report section, swarm `faf6439f`). dev idle; all 10
  VERIFIED rows were re-checked today. Verdict: stays OPEN (P0, no task; V-INT-002 and V-INT-013, both OPEN, block it).
  - Line 1 as written (a route from outside the main entrance to the centre of every room, on both grids): new
    `vint009-nav.mjs` (6 s) builds the 44 room-kit modules (47 layouts) as `check.mjs` does and judges the 3,293
    ground-floor rooms on the bake's grid (single-player) and on `new Nav(grid, world)` (server): 34.7 % / 43.4 % pass,
    and no layout has every room on either grid (closest: owen 172 of 173). The 1.4 m margin and the 2 m cells close
    rooms under 2.8 m wide (centre blocked in 949 / 920 of 1,830), and the 1 m door discs open only the door's cell:
    41 % / 47 % of the 2,309 doors of 0.9 m or more connect both sides. meredith and world-univ-church are islands cut
    off from the campus on both grids. Upper storeys are `noNav` (`plan.js:785`, `:832`), so no floor above the ground
    is on either grid. The geometry itself walks: `check.mjs` on all 47 layouts passes its 637 checks, and its flood
    reaches 98.3 % of the rooms.
  - Grid agreement, new `vint009-grid.mjs` (headless Chrome, 108 s): the `eager=1` page's grid is the bake cell for
    cell, 0.023 % off the server grid (its 1,286 bridged cells). The default page builds its 11 deferred modules after
    ready, so it is 1.66 % off at 2 s and 0.80 % (1.11 % of the open cells) at 40 s. Per building the bake and the
    server grid differ by over 1 % in 26 of 47 (max 6.0 %, bcc). The line doesn't say which 1 %.
  - Line 2 (32 bots on one interior reach every floor within 120 s) has no tool. Planner gap item in the report: door
    corridors, a smaller margin or finer cells indoors with one grid for both, per-storey nav layers, a line-2 harness
    and a pinned 1 %.
- **12-09 09:43: OPEN row V-MAP-158 (campus furniture), not scored** (report section, swarm `73754bcc`). dev idle; on
  battery, so Node only. Verdict: stays OPEN (P0, no task; V-MAP-003, OPEN, blocks it).
  - [cpu] line as written (every OSM node of the 13 types in the detailed area has an object within 2 m): new
    `vmap158-osm.mjs` (55 s, rc 1) takes the live nodes from one Overpass query (overpass-api.de, OSM as of 12-09 14:37
    UTC; the kumi mirror, at 07-28, gives the same 304 nodes), builds the modules as the page does at load for the
    covers, replays `street.js`'s placement loop with them, and scans every module's geometry for low flats within 2 m
    (a heuristic). 125 of 304 strict (a `street.js` object of the type within 2 m), 189 loose, 115 nothing. Uncovered
    nodes fail only for the three types the world layer never draws: planters (no bake kind, 38), bollards (baked, no
    `street.js` entry, 42) and bike repair stations (no bake kind, 4). 54 of the 115 covered nodes have nothing within
    2 m (mackey 9 of 10, cov-chas 8 of 11, dn-cover-downtown 7 of 8, armory 5 of 7, wiley-dining 4 of 4); the armory's
    HONOR flagpole stands 17.1 m from OSM's (new `vmap158-near.mjs`).
  - Also: `street.js` draws a shelter at every bus stop, so 14 stops get one OSM doesn't map; Memorial Mall has two
    flagpoles 13.6 m apart (`memorial-mall.js:41`, and OSM's through `street.js`); the bake's ring stops at z −2,460, so
    the Lilly lobe gets no street nodes. Bike rack per entrance (information): OSM has parking within 30 m of 138 of the
    382 academic and dormitory entrances, `street.js` a rack within 30 m of 4. Planner gap item in the report.
- **12-09 10:02: OPEN row V-DONE-009 (no open gaps), not scored** (report section, swarm `653560f4`). dev idle; on
  battery, so Node only. Verdict: stays OPEN (P0, no task, depends on nothing; it describes the finished game, so OPEN
  is expected).
  - [cpu] line as written (a check parses `docs/known-gaps.md` and `docs/refinements-backlog.md` and finds no open rows
    in the play, performance, security or privacy categories and no unchecked backlog items): nothing in the repo reads
    either file. New `vdone009-gaps.mjs` (under a second, rc 1) parses every table row and checkbox. known-gaps (last
    change `fb11a31d`, 12-06): 64 rows in two tables with no category or status column (a fixed gap's row is deleted),
    so all 64 are open; row 120 has 4 of 5 cells. Backlog (last change `f47f6a4a`, 12-02): 9 items, no checkboxes, 8
    open by their Revisit cell (only item 5 says Done); the "Google data export" section is outside the table.
  - The categories are my reading (held in the tool; a new row shows as unread and keeps rc 1): play 29, performance 16,
    security 6, privacy 0, so 48 of 64 count; without the 3 kept on purpose (88, 101, 102) and the 8 whose "What a
    player sees" starts with "Nothing" or "None", 37. Row 91 is stale (`modes/nav.js:224` compares the two ends' parts
    before it searches, as row 120 says). Every open backlog item already has a requirement (list in the report), but
    the backlog doesn't record it; none names impersonation (item 2) or publishing the map data under the ODbL (item 8),
    and the Google export has none. Planner gap item in the report.
- **12-09 10:28: OPEN row V-OPS-016 (abuse resistance), not scored** (report section, swarm `bb7644f0`). dev idle; on
  battery, so CPU only. Verdict: stays OPEN (P0, no task; depends on V-OPS-003, IN_PROGRESS under T-0016).
  - [cpu] line as written (`pnpm net:abuse` passes 30/30 checks against the live server): agents may not touch the live
    server (`.swarm/README.md:66`), and no `--url` run can pass 30, because `drain` never runs against `--url`
    (`abuse.mjs:2065`; the case drains through the in-process server or a SIGTERM to its own child, `:1915-1916`). The
    only live record: `docs/build-status.md:635` (`f47f6a4a`, 12-02), "15 of 15 passed against the deployed server".
  - Runs at `8782b502` on this Mac (rc 0 unless noted): in-process 30/30 (45.7 s); `--spawn` 30/30 (54.5 s, after
    `pnpm --filter @folktown/server build`); `--url` against the bundle that new `vops016-url.mjs` spawns on 127.0.0.1
    and stops: with every option 29 passed and 1 skipped (`drain`, 52.4 s), and with only `--metrics-token`, as the
    documented live command (`docs/multiplayer.md:664`), 22 passed and 8 skipped (6.8 min).
  - The documented live command would fail `joins` live: `docs/multiplayer.md:578` says the live server allows 20 joins
    per address in any 10 s (written in `1d6b030f`, 12-02 18:42, after the 15/15 run), and `abuse.mjs` assumes 10
    without `--joins-per-ip` (`:2450`). `--only joins` against the bundle with `--env MAX_JOINS_PER_IP=20`: FAIL
    "upgrade 11: open and not seated" (rc 1); with `--joins-per-ip 20` PASS.
  - Gaps: no teleport case (clients send no positions; known-gaps row 71), but T-0027 (in review, `492ae483`) adds
    `forged-state` and `invalid-commands`, making 32 cases; no case keeps an honest bystander seated through a flood;
    the HTTP refusals 403, 400 and 429 are not in `docs/multiplayer.md`. Owner question in `QUESTIONS.md` (15:28:06Z);
    planner gap item in the report.
- **12-09 11:33: OPEN row V-NPC-075 (soak with no failures), not scored** (report section, swarm `d60376ec`). dev idle;
  on battery, so CPU only. Verdict: stays OPEN (P0, no task; depends on V-NPC-007 and V-NPC-024, IN_PROGRESS under
  T-0039 and T-0058).
  - [cpu] line as written (`pnpm verify:cpu` or a nightly job runs both soaks and checks every condition): nothing does.
    `verify:cpu` is vitest, the saltline build and `tools/cpu-check.mjs` (terrain, hotspots, physics;
    `package.json:24`), and the repo has no `.github`. Neither mode exists: the server has FFA and TDM with at most 16
    players (`match.ts:24`, `protocol.ts:166`). T-0039's `npc.ts` is a model of its own with no collision or nav; T-0058
    plans "lightweight per-bot goal stepping".
  - New probe `vnpc075-soak.mjs` on dev's own 16-bot server rooms (60 simulated minutes, FFA and TDM, seed 75075 twice
    and 75076 once, 5 to 12 s a run): the same hash at all 360 checkpoints and at the end for both pairs, no NaN, no
    exception, no `botErrors` and no log warnings. FAIL: bots stuck against a goal for over 10 s in every run (33, 29,
    153 and 151 spells; up to 520.9 s), and feet on blocked cells for 0.71 to 2.16 % of in-play samples (up to 3.53 m
    from an open cell).
  - Why (`vnpc075-spots.mjs` maps the places): colliders the grid doesn't hold (a `fix` post at Krach, walls at Honors,
    the Union, the Statue and the Belltower) cross open cells on the bots' paths. `unstick` (`bots.ts:1389-1413`) fires
    again and again (its counter up to 789) and jumps 1 m, which clears none of them, and the re-plan on the same grid
    sends the bot the same way; an INVESTIGATE bot keeps its goal. T-0045's soak resets on 3-D movement of 0.5 m, so a
    jumping bot never counts. Planner gap item in the report; no owner question.
- **12-09 12:29: OPEN row V-TER-008 (seamless terrain), not scored** (report section, swarm `ac96be82`). dev idle; on
  battery, so CPU only: the [gpu] orbit captures were not run. Verdict: stays OPEN (P0, no task; T-0007 names it in one
  of its tests; depends on V-TER-001, OPEN).
  - [cpu] line as written (adjacent tile edges within 1 cm): no repo check (`cpu-check.mjs:269-289` checks heights, not
    mesh edges). New probe `vter008-seams.mjs` rebuilds `chunkedTerrainGround` (`ground.js:352`) in Node at vex 1.5
    (under 1 s). Same-step chunks match exactly, but where steps meet the T-junction gaps reach 1.61, 2.56, 3.34 and
    6.07 m (steps 2/4 to 16/32): FAIL as written. The skirts cover all of them once the steps settle; while the build
    budget catches up or a far block hands back, up to 103 vertices (steps 2/32) go past the skirt.
  - The requirement fails on: (A) the apron's 640 m lattice starts at the grid's north-west corner and the grid is 24
    chunks deep, so nothing draws x −4352..2048, z 3584..3840 (1.638 km², 134 m past `zone.ring`), with 119 far
    buildings and 157 trees over it; `env/ctx-far.js` has the same rule. (B) On the north, west and east sides the apron
    edge (vertices 640 m apart) is up to 20.92 m above the step-16 chunk edge, an open slot from inside the grid, in the
    frame at all five 400 m poses (up to 4.10 rows at `lb-far`); the strip from A is in the frame at `ra-sw-far` and
    `fpc-far`. (F) No chunk covers the `PLAY_LOBES` beyond the grid (0.191 km²): the apron is more than 5 cm above the
    walking ground at 52.0 % of the points (up to 10.87 m) and above the Celery Bog module's own ground at 52.2 % of
    those it covers.
  - Planner gap item in the report (repo check, lattice, apron edge, lobes, T-junction stitching, where the [gpu]
    captures should look); no owner question.
- **12-09 13:28: OPEN row V-TER-005 (graded roads), not scored** (report section, swarm `fa6cc173`). dev idle; on
  battery, but the line is [cpu], so nothing was left out. Verdict: stays OPEN (P1, no task; depends on V-TER-001,
  OPEN).
  - [cpu] line as written (every road centreline at 1 m steps, no grade change over 2 % per metre, no edge step over
    3 cm): no repo check (none of the 82 test files or 115 tools mentions `gradeRoads`, `prepRoads`, `grade.js` or
    `roads.js`). New probe `vter005-roads.mjs` builds the world in Node with the repo's `runInProcessBakeSession` (every
    module at load, as for the server's collision bake; terrain 0 m from the committed bake at 50,195 points) and walks
    all 2,398 roads the page draws (342.9 km) at vex 1.5.
  - (A) FAIL: 3,306 of 317,991 world stations (1.04 %; 1,478 at true scale) change grade by more than 2 % per metre, on
    851 of 2,317 roads. On the graded 2 m level 1,485 of its 1,695 are in a junction or within 6 m of one; on the 12 m
    ring level, which nothing grades at load, 1,052 of 1,400 are within 1 m of a grid line; module pads leave the ground
    1.2 m or more from the packed terrain at 400 stations near 13 modules (up to 4.598 m beside `hawkins`); and 36 of
    the 42 bridge ends that continue into a road fail, with 1.03 m steps where two decks end inside the decks of Old US
    Highway 231 and a secondary road at (1584.1, 233.8) and (1586.6, 225.3). Worst: 0.978 per metre at (587.5, 518.4),
    beside `ctx-b-rise`.
  - (B) FAIL by construction: the asphalt is drawn 6 cm (`LIFT`) over the ground and its edge has no side face, so all
    131,355 edge pieces beside terrain (250.39 km) step more than 3 cm; on the 952 curbed roads the curb top stands
    0.21 m over the ground behind it (299.60 km). The requirement also fails on cross-fall (ring p95 15.71 %), smoothing
    (σ 6.93 to 12.96 m by width, on top of the offline bake's σ 8 m, which has no ±1.2 m clamp) and paths (5.32 % of
    stations over 2 % per metre).
  - Correction: the report's V-TER-008 bullet "Roads, plazas and pads" said there is no road mesh. `hifi/roads.js` draws
    ribbons within 520 m of a camera less than 300 m above the ground, so they are drawn at the five 400 m poses.
    Corrected in place (13:25).
  - Planner gap item in the report (repo check, edge step and curbs, junctions, ring roads, module pads, bridge ends,
    clamp, σ and paths); no owner question.
- **12-09 14:47: OPEN row V-MAP-030 (buildings sit on the ground), not scored** (report section, swarm `62240574`). dev
  idle; on battery, but the line is [cpu], so nothing was left out. Verdict: stays OPEN (P0, no task; depends on
  V-MAP-029, OPEN).
  - [cpu] line as written (each building footprint perimeter sampled every 2 m against the baked terrain, no gap over
    5 cm): no repo check (none of the 82 test files reads a footprint's base; `tools/cpu-check.mjs` only sanity-checks
    `footprintBaseY` on a square at WALC and a test interior's base). New probe `vmap030-ground.mjs` builds the world in
    Node with the repo's `runInProcessBakeSession` (every module at load; the page's 11 deferred modules place
    themselves on the terrain and flatten nothing) and reads five grounds at vex 1.5: the 2 m ground mesh,
    `renderHeightAt`, `heightAt`, the committed collision bake and the packed offline terrain bake.
  - (A) Zone massing: 0 gaps on all five grounds at 129,718 stations every 2 m or less on the 3,843 massing footprints
    (and at 482,821 every 0.5 m or less); the walls start at base − plinth, at least 0.21 m below the ground mesh.
    Burial (the line gives no depth): the highest ground on an outline is up to 7.29 m above the base, over 2.5 m at 41
    footprints, and above the roof at 4, all on the ring level far east.
  - (B) Module geometry: the lowest drawn triangle within a 0.6 m square of the station is 5 cm to 3 m above the ground
    mesh at 856 of 83,686 stations on the modules' collision-solid outlines (S, any mesh) and at 1,201 of 91,392 on the
    1,568 zone footprints they replace (R), in 60 of the 214 modules with stations. Some are doors or colonnades, so the
    spots are for review. By kind: terrainAware 315 gaps in 73,709 stations (0.43 %), lifted whole 2 in 2,467, lifted
    per child 539 in 7,510 (7.18 %). Most: `cordova` 293, `airport-hangars` 99, `alexander-field` 59, `union` 59, `walc`
    54, `windsor` 37. Largest: `grissom#2` +2.90 m at (266.6, 102.9), `wiley#13` and `#14` +2.82 m, `windsor#20` to
    `#22` +2.52 m.
  - (B′) The per-child lift: 7 of the 47 modules over 160 m across got no pad at all (`cordova`, `union`, `lilly`,
    `birck`, `honors`, `phys`, `elliott`). They ride at the module median (`hotspots.js:267`) and hold 401 of the 539
    per-child gaps; at 354 the ground dips below the median (291 in `cordova`). V-MAP-087's modules: `krach` has 19 S
    gaps in 103 stations (up to +0.16 m); `frieda-parker` and `tss` get no stations (every solid is elevated, under
    2.5 m tall or under 20 m²), so the probe measures nothing there.
  - (C) Pads moved after they were made (log of all 429 `flattenPoly` calls): 12,170 of 142,788 pad nodes (8.52 %) are
    off their pad's level by more than 5 cm. Last writers: later modules' pads 6,923, later sibling pads 1,185,
    roomkit's microtasks 1,851 (`potr`'s relevel, up to 0.81 m over `world-lambertus`' pad at 763 nodes), `aquatic`'s
    own afterLift hook 716 and road grading 1,495.
  - Planner gap item in the report (repo check, what footprint and terrain mean for a module, the per-child lift, pads
    changed after they are made, a burial depth, V-MAP-087); no owner question.
- **12-09 16:23: OPEN row V-NPC-026 (server Bots), not scored; owner ask** (report section, swarm `cec2fae9`; ask, swarm
  `b6c89d82`). dev idle; on battery, but both lines are [cpu], so nothing was left out. Line 2 names the DanBot game
  server, so its numbers here come from this Mac and are information only. Verdict: stays OPEN (P0, no task; depends on
  V-NPC-014, IN_PROGRESS under T-0058).
  - Line 1 (server tests for the fill, the eviction order, the difficulty setting, that it reaches the Bots' tuning, and
    that a Free Roam Room is never filled): `bots.test.ts` and `config.test.ts` in `packages/server/test` pass, 37 of
    37, but cover only the fill and the eviction order (the newest Bot first, from the bigger team in tdm). The other
    three parts are not built. Difficulty: a create join is `{kind, private, mode?}` and `validateJoin` drops any other
    field (`shared/src/net/protocol.ts:282`, `:482-487`); `RoomOptions` and `openRoom` carry none. Tuning:
    `RoomBots.create` passes no `tune` (`server/src/bots.ts:195-206`), so every Bot runs the frozen `BOT_TUNE`, which
    has V-NPC-014's Normal numbers. Free Roam: `MatchMode` is `ffa` or `tdm` (`protocol.ts:16`), a `free-roam` hello is
    refused, and `topUpBots` fills every room (`room.ts:1015-1024`).
  - Line 2 on this Mac (new probe `vnpc026-bots.mjs`: 8 rooms from the server's `createRoomFactory`, 16 Bots in each
    seated with `fillBots`, 18,000 ticks after a 5 s warm-up): tdm averages 0.0053 ms per Bot per Tick in both runs (p99
    0.083 ms, max 0.18 ms), ffa 0.0020 ms; the whole tick averages 0.83 ms in tdm (p99 10.8 ms, max 23.4 ms) and 0.45 ms
    in ffa. No tick was late by the server ticker's rule in any run. The fill rule seats at most 15 Bots beside one
    person, so the probe seats the 16 directly.
  - Arena dependence: in tdm, room 1 on `slayter` costs 0.0319 ms per Bot per Tick (75.5 % of the 8 rooms' bots time),
    the other seven 0.0011–0.0033 ms. Path searches are 87.4 % of the bots phase: a search that fails inside the arena
    circle is retried with no circle over the whole 2,075 by 2,675 grid (`sim/src/saltline/bots.ts:1280-1281`), because
    the component skip (`nav.ts:288-289`) can't see the circle and A* has no cap (`:624-675`). Longest search 13.9 ms
    (68,564 cells). What-if only: with every tick 3× as long, 3.49–3.54 % of the tdm ticks would be late (the line
    allows 1.5 %); 2× gives 0.41–0.44 %.
  - Owner ask at 16:13 (`QUESTIONS.md`, 2026-12-09T21:13:13Z): five P0 rows give different difficulty sets (V-NPC-014
    Easy, Normal and Hard; V-GAME-038 Normal, Hard and Brutal, with Bot health of 115 and 130, which V-NPC-013 rules
    out; V-MODE-005 uses Brutal; V-NET-008 and V-UI-006 Standard, Hard and Brutal), and T-0058, T-0026 and T-0056 build
    three different sets.
  - Planner gap item in the report (a server difficulty path, Free Roam rooms, how the soak seats its Bots and DanBot's
    `/metrics`, the path-search bursts, `maxTokensCrowd` for T-0058).
- **12-09 17:41: OPEN rows V-UI-042 (text size and contrast) and V-UI-044 (input and menus), not scored; owner ask**
  (report section, swarm `7eadebf9`; ask, swarm `ca174050`). dev idle; on battery, and all three lines are [cpu], but
  none can pass yet: there is no audit, keyboard-only script or toggle-aim test, and no package depends on axe-core,
  jsdom or Playwright. So this was a code reading and a style scan, without a browser. Verdict: both stay OPEN (P0, no
  task; T-0050 lists the axe audit as out of scope).
  - V-UI-042: new scan `vui042-static.mjs` (573 rules in `index.html`, `src/ui/idcard.css` and CSS strings in 99
    scripts, plus 14 inline styles, sized at 1280×720 and 1920×1080) finds 105 of 167 declared font sizes under 14 px,
    down to 8 px, on every screen the line names; canvas text (minimaps, campus map, name plates) is 9–15 px. No UI
    scale on dev (T-0043's `hudScale`, in review, covers the HUD only). Contrast: none of the 35 same-rule pairs fails
    over black, but the score limits (10 px at opacity .55) come to about 3.6:1 and the net overlay's footer to about
    1.8:1 once opacity and parent backgrounds count. axe 4.14 has no rule for text size or a focus ring.
  - V-UI-044: no hold or toggle setting (keyboard and mouse hold only, touch aim toggle only, pad sprint latched;
    T-0031's modes are in review and unread on dev), no lean anywhere, arrows don't move focus in the menus (only the
    pad fills `uiPressed`), the online error card and the fast-travel menu have no pad support, the fast-travel menu's
    rows have no role and take no focus, and the 3D view (`tabindex="0"`, `outline: none`) is a Tab stop with no ring.
    Elsewhere the code labels its controls and dialogs (a browser audit must confirm), and no timed input was found in
    menus.
  - Owner ask at 16:45 (`QUESTIONS.md`, 2026-12-09T21:45:11Z): lean is only in V-UI-044; V-GAME-039, V-GAME-040 and
    V-UI-014 have none. Planner gap item in the report (an audit script with size and focus-ring passes, the small text,
    a UI scale, hold or toggle on every device, arrow focus, the fast-travel menu and the error card).
- **12-09 18:24: OPEN row V-TER-004 (named slopes), not scored; owner ask** (report section, swarm `b4442973`; ask,
  swarm `be6f52a4`). dev idle; the line is [cpu] but can't pass yet: none of the 82 test files measures a slope or reads
  3DEP. So a new probe, `vter004-slopes.mjs`, measured seven profiles every 1 m of path on the bake at true scale and on
  USGS 3DEP (1 m data). Verdict: stays OPEN (P1, no task; depends on V-TER-001, OPEN).
  - The vision's numbers are not the survey's (`docs/alt/athletics.md:30` is where the Wooden Drive ones come from):
    Beering Drive rises 2.17 m from Stadium Avenue to Tower Drive, not 12 m (the Tower Drive crest is 19.88 m above that
    start, and 12 m is passed at (−763.4, −657.4)); Stadium Avenue at x −800 is 3.08 m above its low, not 14 m, and
    never 14 m above it (at most 9.9 m, at x −1031.2); the Wooden Drive stretch from z −726 to −765 averages 7.5 % and
    its steepest 10 m is 8.8 % (9.3 % on the whole path), not about 11 %. On these three the bake follows 3DEP (within
    0.13 m; rises within 0.03 m).
  - On my lines for the four profiles without numbers the bake misses: Slayter Hill's rise is 0.90 m too large (the bake
    is 0.31 to 1.02 m below 3DEP over the line's first 20 m, under Slayter Center and its roof and just past them), the
    Hilltop rise's steepest 10 m is 7.2 % against 5.6 % (a 0.16 m bump), the Chauncey bluff's −11.7 % against −8.3 %
    (errors of about 0.3 m), and the Happy Hollow ravine has only the ring's 12 m grid (up to 5.82 m off; Happy Hollow
    is outside the detailed area, though V-TER-036 puts its park inside).
  - Owner ask at 18:07 (`QUESTIONS.md`, 2026-12-09T23:07:40Z): the numbers (with the 12 m of V-TER-002 and T-0007) and
    Happy Hollow. Planner gap item in the report (the node check, endpoints for all seven profiles, the window for "peak
    grade", the bake or the graded ground, the ground at Slayter Center, the 2 m level at Happy Hollow).
- **12-09 19:13: OPEN row V-UI-015 (gamepad and touch), not scored** (report section, swarm `43c01ca5`). dev idle; the
  line is [cpu] (a unit test with a synthetic gamepad takes the title to a started match and the prompt glyphs switch),
  and no test or tool uses a gamepad. A new probe, `vui015-pad.mjs`, played the game in headless Chrome with a synthetic
  standard pad (functional only, as the browser is slow). Verdict: stays OPEN (P2, no task; depends on V-UI-014, T-0047
  in review).
  - Works: the D-pad and A take the title to a started match, the sticks move (3.67 m in 1.5 s) and turn, RT fires (30
    shots), Start and B pause and resume; `data-device` turns `pad` 180.3 ms after the first press, and the HUD's swap
    key turns Q 169.4 ms after a W key and back to Y 127.2 ms after a pad button.
  - Bug: Start on the title starts the match and pauses it in the same frame. Start is both the menus' start and pause,
    and `mE` lets pause through outside play (`audio.js:1890`, `:1939`; `loop.js:670`, `:673`, `:681`). Run 3
    (`START=1`) saw `paused` 344.1 ms after the press and no intro.
  - Missing: a separate pad sensitivity (one `m.sensitivity`), a dead-zone slider (fixed 0.14 per axis), pad rebinding,
    glyphs (letters in key boxes; the title line and legend never change), pad paths to the campus map, fast travel and
    fly, pad input in the online error card and the fast-travel menu, and touch crouch and melee buttons. Planner gap
    item in the report; no owner question (the touch half read as touchscreen laptops, as in the V-DONE-004 section).
- **12-09 19:39: OPEN row V-INT-023 (per-interior budgets), not scored** (report section, swarm `1a538923`). dev idle;
  the line is [cpu]: `tools/hifi/interior-perf.mjs` (or its successor) runs over every interior in a headless build and
  fails any interior over budget. The successor is the interior budget gate, `tools/hifi/interior-budget.mjs`
  (`pnpm verify:interiors`; its unit test passes 9/9). Verdict: stays OPEN (P0, no task; depends on V-INT-022, OPEN).
  - `STRICT=1` run (functional; slice times not scored): 91 interiors, 25 breaches in 21 of them, rc 1. V-INT-023: more
    than 6 interior-specific textures in aquatic, cordova, dsai, earhart, mackey, union and windsor, and windsor's
    paintings at 1536×512. No landmark interior is over on draws, triangles or lights (at most 38, 114,438 and 8).
    V-INT-022: armory, bechtel, mackey and walc are eager, and 13 slices took over 8 ms on the slow browser.
  - The default verdict (the waivers file: 47 baselines of 12-07 for 29 modules) waives all 8 texture breaches and the 4
    eager ones. Nothing sets `KIT`, so the 44 kit modules get the landmark budget; with `KIT` set, only the two
    merged-layout modules go over the kit budget (cov-ag-forestry and cov-stadium-health: over as a module, within per
    layout). Nothing checks the materials, and `floorMax` is never judged. Planner gap item in the report; no owner
    question.
  - Correction (12-09 20:27): `tools/plans/check.mjs` does judge each kit layout with the kit budget (all 47 within: at
    most 11 draws, 26.8k triangles, 2 lights, 5 textures), but per layout, in Node from source and from no script, so
    the verdict stands (report: the correction bullet in the V-INT-023 section).
- **12-09 20:27: OPEN row V-INT-002 (room-kit interiors for ordinary buildings), not scored** (report section, swarm
  `f5811e9b`). dev idle; three [cpu] lines: determinism, a flood from each entrance to every room on every floor with a
  room behind every window bay, and a data check of coverage. Verdict: stays OPEN (P0, no task; after V-INT-003, OPEN).
  - `tools/plans/check.mjs` (pure Node; no script runs it) on all 47 layouts in 44 modules: rc 0, but its flood covers
    the ground floor only and passes at 80 % of the plan rooms: 2,935 of 2,987 reached, 52 not, in 24 layouts
    (world-marriott 45 of 56). Its determinism `sig()` compares a subset; my probe `vint002-det.mjs` compares the full
    lists and the prep room graph: 44 of 44 identical, also across two processes. Roomkit vitest 574/574.
  - The upper storeys are solids (`roomkit/plan.js:11-12`): no rooms on 64 storeys in 43 layouts. No stair in 8
    multi-floor layouts (6 with no core; world-lambertus and world-marriott, where no flight fits), and harrison and
    mccutcheon stop a floor short. No window-bay check. No coverage data check, exclusion list or landmark interior
    list; 44 kit modules against 246 university, dormitory, school or parking records. Planner gap item in the report;
    no new owner question (the 13:07Z one stands and doesn't touch these lines).
- **12-09 20:53: OPEN row V-DONE-010 (released), not scored** (report section, swarm `3eb36fa9`). dev idle; both lines
  are [cpu]: a live probe finds the site build id, the `/healthz` build id and world id and the tag on `main` equal,
  and the uptime monitor and server logs show 7 days since release with no crash restart or rollback. Git and code
  reading only; no query to the live site or server (`.swarm/README.md:66`). Verdict: stays OPEN (P0, no task; it is
  the launch gate, and nothing it checks exists before launch).
  - Line 1: no release and no probe. One tag, `v1.0.0` (12-02, `b2a55998`); main `7b7cab9f` is 62 commits past it and
    dev 977; no release candidate is named, and the domain is bought only at launch. A deployed server's version is
    `<sha>[-dirty]-<UTC stamp>` (`deploy-danbot.mjs:720`) and the site manifest's is `site-<12 hex>`
    (`site-build.mjs:72-74`), so they can never be equal. main's `vercel.json` builds no manifest, nothing sets
    `VITE_BUILD_ID`, and no tool reads a tag. T-0053 (review) returns the `/healthz` version without comparing it and
    compares world ids only.
  - Line 2: no uptime monitor (V-OPS-013), no `.github/`, no log file, rotation or retention (V-OPS-014; stdout and
    stderr only), nothing that records crashes or restarts, and no rollback command (V-OPS-010). V-OPS-008, -010, -013
    and -014 are OPEN with no task. Planner gap item in the report; no owner question.
- **12-09 21:25: OPEN row V-DES-017 (debris, dust and rubble), not scored** (report section, swarm `015e4dca`). dev
  idle. [cpu]: a client test triggers 1,000 breaks, and at most 300 chunks are ever live and every chunk is removed
  within 25 s; [gpu]: a clip of a masonry breach. Code reading and a Node probe (`vdes017-debris.mjs`, seeded, with
  stubs for the canvas, the event bus and flat ground; about 1 s). Verdict: stays OPEN (P0, no task; T-0060 leaves it
  out, and T-0038 is sim rules only).
  - No break exists on dev: no shatter, breakable or destruction code, and S5's destruction actions are labels. What
    exists is the impact and blast debris pool in `game/fx.js`: `jg` (`:1195-1302`), a ring of 256 slots of one
    jittered box mesh; a chunk lives 3.5–6 s (`:1796`); one floor raycast per call, no physics body. `fx.debris`
    (`:1889-1924`) spawns `Math.min(count || 6, 40)` and no dust; callers: explosive props 14, a drone's lost rotor 3,
    a dying hound 4; bullet impacts call the pool directly (2–7 per surface). No test.
  - Probe, 1,000 calls per run: at most 256 live, the oldest chunk removed at 6.000 s, every overwrite took the oldest
    live chunk, 0 bodies. So the [cpu] numbers would pass, but only because the pool differs from the row (a 6 s life,
    not 20 s; 256 slots, not 300); the task's test should also check a life of at least 20 s. Also missing: breaks,
    2 to 12 chunks per break (1–40 per call today), a shape per material, break dust and rubble. Planner gap item in
    the report; no owner question.
- **12-10 00:10: OPEN row V-INT-008 (landmark interior authoring standard), not scored** (report
  `verify/2026-12-10-atharv-m5pro.md`, swarm `451b337e` and `8bd17386`; owner question 05:08Z, swarm `244fa6bd`). dev
  idle. [cpu]: a data check finds for each landmark id a reference folder with 6 images (or a note listing every image
  found) and a layout note; [gpu]: a side-by-side of each landmark's matched main-space pose against its photo. File
  and code reading and a Node scan (`vint008-refs.mjs`, about 1 s). Verdict: stays OPEN (P0, no task).
  - Landmarks: 35 rows (V-INT-030 to V-INT-065 without V-INT-042) name 40 interiors; V-INT-066 says 31 (asked). Hand
    map: V-INT-058 is the PUSH layout in `cov-stadium-health.js`, Holloway is in `mackey.js`, and the police and fire
    stations are in `dp-west.js` and `dp-northwest.js`. No landmark list exists as data.
  - References in `reference/hifi-v2/interiors/` (32 folders; its README lists 12) and `reference/alt/<id>/interior/`
    (23), plus top-level folders. Strict (interior folders): 10 PASS, 2 lobby note only, 28 FAIL; loose (plus
    interior-named top-level files): 13, 2, 25; literal (6 in any one folder): 16, 4, 20. 20 ids have no note at all.
  - Code: 32 hand-built through `interior-kit.js`; cov-push and hull-band are room-kit; 6 have no interior
    (world-book-store, ae-wade, ross-ade, the police and fire stations, airport-tower). The four signature features are
    built. No pose names a photo; interior side-by-sides exist for 8 of the 40, made by hand. No data check. Planner
    gap item in the report; owner question on the readings and the 31.
- **Verdicts:** none (`tasks/merged/` empty, no `perf/*.md`). The T-0003 (ft-worker-1) and T-0058 (ft-worker-2) claims
  date from 12-07 morning. T-0005 and T-0003 stay reopened.
- **VERIFIED (10):** V-DONE-008, V-GAME-002, V-GAME-005, V-GAME-007, V-GAME-008, V-GAME-016, V-GAME-020, V-GAME-021,
  V-NET-018, V-NET-019.
- **Waiting for the M1:** none. **Awaiting owner play-test:** V-DONE-002 [human].
- **Owner asks (Atharv): one open, the restart from the desktop (Aqua) session again,** asked at the top of
  `PROGRESS.md` on 12-09 at 18:40 (see the first bullet). The earlier three are done, thanks: the restart from the
  desktop (12-08 23:25), High Power instead of Low Power Mode (by 16:30) and the resume (23:27). A restart that does
  not come from the desktop puts the session back in the background session: the cron restart after a reboot does,
  and so did agyfleet's restarts at 18:48 on 12-08 and at about 14:54 and 20:42 on 12-09, none right after a reboot.
  The fix is the same each time, from the desktop: `agyctl stop ft-verifier-atharv`, check that
  `tmux -L agyfleet ls` reports no server, then `agyctl start ft-verifier-atharv`.

## Next (in order)
1. Run `pmset -g batt` and `pmset -g | grep powermode`, then **`rafprobe.mjs` first** (from `.devbuild`, in ft-lock:
   `tools/hifi/ft-lock.sh node ../.agyfleet/verifier-tools/rafprobe.mjs`). Take fps or load numbers only when capped
   rAF is about 60 Hz and the `timeout16` median about 17 ms, on 'AC Power', and compare only runs in the same power
   mode. High Power baseline: `8782b502` (bench 77.9 / 82, arena CPU 2× mean 48.9, arena ready 6.6 s, cold ready
   36.7 s with 8.65 MB). Low Power baseline: `8782b502`; automatic: `2fc31d23`. More than 10 % down is a regression.
2. Run `git fetch origin`. If `origin/dev` moved: rebuild `.devbuild`, run
   `zsh .agyfleet/verifier-tools/baseline-chain.sh <sha8>` (verify:gpu, arena 1× and CPU 2×; the cold visit only with
   `COLD=1`, paused until the owners answer the Chrome-launcher question), compare, and LIGHT-review any new roomkit
   batch with `zsh .agyfleet/verifier-tools/roomkit-light-chain.sh`. In the slow environment use
   `READY_MS=40000 HOLD_MS=5000` and say so. If `docs/final-vision.md` or `tools/swarm/vision-lint.mjs` changed, run
   `vision-lint.mjs --release`, `vdone008-scan.mjs .devbuild` and `vdone008-mutation.mjs .devbuild`.
3. When T-0005 is re-merged: pose-budget exits 0 twice with identical numbers; the ctx-* promises are awaited;
   `tools/pose-budget.test.ts` 4/4.
4. When T-0003 is re-merged: main and shadow draws separate; memory measured or n/a; `--only S1`; an unrunnable scenario
   prints NOT RUN and exits non-zero.
   When T-0027 merges: verify V-NET-014/022/025, then re-run `vnet-server-probe.mjs .devbuild all` (it leaves
   `clampView` alone, so V-NET-051 should still fail; V-NET-050 still lacks per-player limit counters).
5. When a fix for the client-wrapper gap merges: `vgame016-campus.mjs` (CLIENT must match SERVER at all 10 points) and
   `vgame016-browser-at.mjs` with `XZ=-575,615 DEPTH=0` (0 drops) and `XZ=-3015,-865 DEPTH=5` (88 health), and
   `VG2_SEED_B=0xffb8aba6` and `VG2_SEED_B=0x9171e9bc` `vgame002-probe.mjs .devbuild partB` (`surface` must then equal
   `raw`).
6. Score V-EXP-016 once T-0022 is done and the compliance-scan and network-log scan pass. The network-log scan reads a
   `tools/load/trace.mjs` JSON, so it waits for the owners' Chrome-launcher answer.
7. If dev is idle, any of the following:
   - Re-check a random VERIFIED requirement (draw without replacement among those not yet re-checked that day; 12-09:
     all 10 done, in the order V-GAME-020, V-GAME-008, V-GAME-007, V-GAME-016, V-GAME-002, V-NET-018, V-NET-019,
     V-GAME-005, V-GAME-021, V-DONE-008; from 12-10 draw over all 10 again, with `crypto.randomInt`; 12-10: none yet,
     next turn, alternating with OPEN rows).
   - Re-check the church annex after any `world-univ-church` change.
   - Re-check the hawkins entrance after a change to `hawkins.js` or roomkit's entrance cut (`hawkins-thr-poses.mjs`,
     then `alt-world-shots.mjs`).
   - Check more OPEN rows against the existing code (`open-filter.mjs ... cpu --full`). Score one VERIFIED only when a
     named test or tool does exactly what every line says. Otherwise list the gap for the planner. Done: V-NET-019,
     -052, -054, -065, -021, -011, -023, -028, -006, -012, -040, -050, -051, -062, V-MAP-011, -013, -021, -022, -029,
     -030, -142, -158, -159, -165, -168, -173, -175, -176, V-OPS-008, -016, -021, V-GAME-014, -025, -030, -031, -032,
     -033, -036, V-UI-015, -021, -022, -026, -031, -039, -042, -044, V-DONE-004, -009, -010, V-TER-001, -004, -005,
     -008, -015, V-AUD-001, V-INT-002, -008, -009, -023, V-NPC-026, -075, V-DES-017. No [cpu]-only P0 row without a task
     is left. Next: the [cpu] lines of the P0 rows with no task whose [gpu] lines wait for a healthy browser on AC:
     V-INT-005 (no dependency; V-INT-008 done 12-10). V-MAP-001 and V-EXP-005 (T-0021, open), V-INT-003 (T-0015,
     blocked) and V-ID-015 (T-0052, open) have tasks. Then P1 rows. V-EXP-004 (T-0008, open) and V-EXP-015 (T-0010, in
     review) have tasks (this list corrected at 07:47). open-filter reads only the SCOREBOARD (it missed T-0007 for
     V-TER-001, and T-0021, T-0015 and T-0052 for the rows above), so grep `.swarm/tasks/` for the id. Skip the twelve
     rows that need `net:checks`, `net:tabs` or `net:restart` (list in the 12-09 report) until the owners answer the
     Chrome-launcher question.
8. When T-0008 (single-player worker) lands: re-check V-GAME-002, V-GAME-021, V-GAME-005 and V-GAME-016 in single-player
   (`oldmover-dt-model.mjs` and section F of `vgame005-probe.mjs` show what the old per-frame mover did;
   `vgame016-browser.mjs` on the TS-rules single-player page must give 88 health, where the old mover on `/` gives 100).
   Re-run `vgame002-probe.mjs` whenever dev moves and touches `packages/sim`, `packages/server` or `packages/netcode`.
9. Re-check V-GAME-020 with `vgame020-probe.mjs` when body presets (V-ID-015), selfie heads (V-ID-012) or any change
   to `hitscan.ts`/`hitbox.ts` or weapon falloff lands: head = that distance's damage × 2.2, 57.2 within 40 m.
10. Re-run `vgame008-probe.mjs .devbuild --campus 40000` when `World.headroom`, `net/headroom.js` or the crouch code in
    `player.ts` changes (rc 0; campus grid = linear scan = `headroomClear`).
11. Re-run `vgame005-probe.mjs .devbuild` when the movement code in `player.ts`, `DEFAULT_TUNING`, `tuningForMode`,
    `TICK_RATE` or the input path changes (rc 0: exactly 12 and 15 ticks, 40 m/s cap), then
    `vgame005-mutation.mjs .devbuild` (command under Traps). If the owners choose an exponential air drag, check section
    C after the change.
12. Check `QUESTIONS.md` and `DECISIONS.md` for answers to the V-INT-043, air-drag, V-NET-021, Chrome-launcher,
    arc-and-vignette (V-GAME-031 against V-UI-022), disclaimer (V-OPS-021 against V-UI-045), movement-rows build (12-09
    07:40Z), V-TER-001 line 1 (12-09 08:56Z), V-TER-015 scope (12-09 10:56Z), §3.4–§3.12 tiers (12-09 11:38Z), V-MAP-022
    p90 (12-09 12:39Z), V-INT-002 room-kit (12-09 13:07Z), bot-difficulty (12-09 21:13Z), lean (12-09 21:45Z),
    named-slopes (12-09 23:07Z) and V-INT-008 readings (12-10 05:08Z) questions. Note any answer in the report. If the
    launchers are allowed: run `browser-checks.mjs --only lag,drop` (informational until the loss option and the quality
    flag exist) and resume the cold visit with `COLD=1`. If the owners count the client paths for movement rows, score
    V-GAME-016 REGRESSED with the 12-09 browser evidence (`/` and `?core=shared`) and re-read V-GAME-002, -005 and -021
    the same way. If they answer the V-TER-001 question, add their rule to `vter001-probe.mjs` and re-run it from the
    seed `0xbe5ee44c` cache (no network needed). If they answer the V-TER-015 question, count their scope with
    `vter015-trees.mjs` (and `vter015-audit-check.py` for which trees are drawn). If they answer the tiers question, set
    `ROW_MEDIUM` and `ROW_MEDIUM_OR_LOW` in `vmap013-photos.mjs` to match and re-run it. If they answer the V-MAP-022
    question, score the spot check with their statistic (`vmap022-lidar.mjs` prints both p90s and a tree flag; add their
    tree rule if they choose it) and re-run both seeds. If they answer the V-INT-002 question, note it in the report and
    judge V-INT-002's layouts by it (plan-driven, or as written) when that row is checked; no score changes now. If they
    answer the bot-difficulty question, note it in the report and judge V-NPC-026's line 1 (and V-NPC-014 and V-GAME-038
    when they are checked) by their set; no score changes now. If they answer the lean question, note it in the report
    and judge V-UI-044's first sentence by it (with lean, or aim, crouch and sprint only) when the row is checked; no
    score changes now. If they answer the named-slopes question, note it in the report, set their numbers and endpoints
    in `vter004-slopes.mjs` and re-run it (item 33); V-TER-004 still needs a node check in the repo before it can be
    scored. If they answer the V-INT-008 question, set their landmark list and readings (photos or images, one folder or
    several, lobby notes) in `vint008-refs.mjs` and re-run it (item 39); no score changes until a data check lands.
13. When dev re-bakes the world (`collision.bin.gz` changes): run `pnpm net:bake` in `.devbuild`. It should end
    "unchanged" with both sessions identical, or V-NET-018 is REGRESSED. When a headless-browser golden-trace replay
    lands, score V-NET-017: it needs Node and browser to pass for every trace.
14. When T-0029 merges: re-run `hud-t0029-probe.mjs` (command under Traps) and its
    `packages/saltline/src/game/hud-feedback.test.ts`. V-GAME-032 and V-GAME-031 must keep passing; V-GAME-036 needs
    the flag at 8 of 30 rounds and not at 9; V-GAME-033 needs the gap within 1 px of the spread projected at 10 m.
    V-GAME-030 needs body, head, armour and kill markers from a sim test. V-GAME-030 and V-GAME-031 also have `[gpu]`
    lines for shots on this Mac: the gold marker 50 ms after a headshot, and the vignette at 20 health but not at 100.
    Check the arc time and the vignette threshold against the owners' answer to the arc-and-vignette question, and
    re-run `hud-ui-probe.mjs` (V-UI-021 and V-UI-022 pass once a repo test does what their lines say).
15. When T-0051 merges: verify V-UI-033, V-UI-034 and V-UI-045, and run its audit over the `hud.js` title and intro
    strings too (`hud.js:605`, `:607`, `:620`, `:698`). V-UI-045 fails while "Purdue" or "West Lafayette" is there,
    unless the owners exempt the disclaimer (that question covers only the disclaimer string).
16. If a task lands for V-GAME-025, V-GAME-014 or V-DONE-004, re-run the teammate cases (`npx vitest run -t
    teammate`), `vgame014-footsteps.mjs` or `vdone004-devices.mjs` along with the task's own test. Each line must
    then pass as written (12-09 report).
17. When the bake, `bake.ts` or the server's `world.ts` changes, or a task lands for V-MAP-175: re-run
    `vmap175-collision-mem.mjs` and `vmap175-bake-sections.py`. V-MAP-175 needs `--check` itself to print the gz size
    (≤ 6,000,000 B) and a load test to print collision memory. When textures, `ktx2.js` or the KTX2 default change, or
    a task lands for V-MAP-173: re-run `vmap173-assets.mjs` (rc 0 = no .jpg/.png on the default page and the tree
    ≤ 500 MB). Re-run `pnpm net:bench` when the server or T-0053 changes (rc 1 today: RSS 420 MB).
18. When the terrain changes (`terrain.json`, the `.h16.gz` packs, `alt-bake-terrain.py` or `campus/terrain.js`) or
    T-0007 merges: re-run `vter001-probe.mjs` (seed `0xbe5ee44c` with its cache for a like-for-like run, plus a fresh
    seed) and `node tools/terrain-pack.mjs --check` in `.devbuild`. V-TER-001 needs a repo check that does line 1 and
    the 2 m level over both lobes. T-0007's lobe coverage test should fail until the terrain is re-baked. After a
    re-bake also re-check V-GAME-016, -005 and -002, and V-NET-018 with `pnpm net:bake`.
19. When the bake, `ctx/veg.bin`, `vegetation.js`, `env/trees.js`, the zone props or `collision-fixes.json` change:
    re-run `vter015-trees.mjs .devbuild` (34,363 without a collider on `8782b502`; 114 in the play area) and, for new
    play-area misses, the audit on their squares with and without `--raw`, then `vter015-audit-check.py`.
20. When `reference/hifi/`, `reference/alt/` or a photo-pose file changes, or a task lands for V-MAP-013: re-run
    `vmap013-photos.mjs .devbuild` (on `8782b502`: no photo has a pose, 48 of the 159 hero ids reach their row-tier
    minimum and 44 reach 12). V-MAP-013 needs a repo node check that counts photos per id against the tier minimum and
    finds a pose (x, y, z, yaw, pitch, fov) for every photo.
21. When `computeFallDamage`, the landing in `stepPlayer` (`player.ts:637-645`), the fall fields of
    `DEFAULT_MOVE_TUNING`, `DEFAULT_TUNING`, the `Room`'s tuning (`room.ts:372`) or `main.ts`'s `createRoomFactory` call
    changes: re-run `vgame021-probe.mjs .devbuild` (rc 0; compare with `verifier-data/8782b502/vgame021-probe-t39b.txt`;
    if `main.ts` passes a tuning, make the probe build its room the same way) and `vgame021-mutation.mjs .devbuild`
    (command under Traps). If a room fall-damage test lands (the 12-09 gap item), M5's REPO stage 2 should catch it.
22. When the zone (`data/zones/hifi-campus.json`), campus.json's `heightLidar`, `heights.py`, `alt-bake-zone.py` or
    `footprint-fixes.json` changes, or a task lands for V-MAP-022: re-run `vmap022-heights.mjs .devbuild` (rc 1 today,
    927 defaults) and `vmap022-lidar.mjs` with seeds 638180783 (`all`) and 482482165 (`lidar`), commands under Traps.
    Compare with `verifier-data/8782b502/vmap022-*-t40.txt`.
23. When `roomkit/plan.js` or `prep.js`, the layouts, `modes/nav.js`, `packages/sim/src/saltline/nav.ts`, the nav
    carving in `campus/hifi/index.js` or the bake changes, or a task lands for V-INT-009: re-run `vint009-nav.mjs` and
    `vint009-grid.mjs` (commands under Traps) and compare with `verifier-data/8782b502/vint009-nav-t43.txt` and
    `vint009-grid-t43.txt`. V-INT-009 needs a route to every room on both grids, the 1 % pinned, nav on every floor and
    a line-2 bot-match tool.
24. When `data/zones/hifi-campus.json`, `alt-bake-zone.py`, `hifi/street.js`, `env/furniture.js`, the hotspot covers or
    a module near furniture changes, or a task lands for V-MAP-158: re-run `vmap158-osm.mjs` (command under Traps; the
    t44 cache for the same OSM, a new cache file for today's) and compare with
    `verifier-data/8782b502/vmap158-osm-main-t44.txt`. V-MAP-158 needs an object within 2 m of every node (planters,
    bollards and repair stations drawn, covered nodes drawn by their modules) and the [gpu] shots of the Bell Tower
    plaza, PMU front and WALC plaza against photographs.
25. When `docs/known-gaps.md`, `docs/refinements-backlog.md` or `modes/nav.js` changes, or a task lands for V-DONE-009:
    re-run `vdone009-gaps.mjs` (command under Traps) and compare with `verifier-data/8782b502/vdone009-gaps-t45.txt`.
    Classify new rows (listed as unread) in the tool's READING first, and re-read rows whose text changed. V-DONE-009
    needs a check in the repo with a failing exit, a category and a status that the check can read in both files, and no
    open row or item left.
26. When `packages/server/src`, `tools/net/abuse.mjs` or `docs/multiplayer.md` changes (T-0027 merging, say), the owners
    answer the V-OPS-016 question or a task lands for it: rebuild the server bundle, re-run `net:abuse` in-process, with
    `--spawn` and through `vops016-url.mjs` (commands under Traps) and compare with
    `verifier-data/8782b502/vops016-abuse-*-t46.txt`. With T-0027 the suite has 32 cases. Until
    `docs/multiplayer.md:664` changes, also re-run the `joins` pair
    (`--env MAX_JOINS_PER_IP=20 -- --metrics-token abuse --only joins`, with and without `--joins-per-ip 20`). V-OPS-016
    needs a live run by an owner (or a reworded line) with every case passing.
27. When T-0039, T-0058 or T-0045 merges, a soak tool or nightly job appears, or `packages/sim/src/saltline/bots.ts`,
    `nav.ts`, `packages/saltline/src/modes/nav.js`, the nav footprints (`navFootprints` in `hotspots.js`,
    `fixNavFootprints` in `collision-fixes.js`) or the colliders change: re-run the six `vnpc075-soak.mjs` runs and
    `vnpc075-spots.mjs` (commands under Traps) and compare with `verifier-data/8782b502/vnpc075-*-t47.*`. V-NPC-075
    needs the row's own soaks (Sandbox with 128 Bots and High battle intensity, Free Roam with Full campus life and peak
    traffic) in `pnpm verify:cpu` or a nightly job, checking every condition.
28. When `packages/saltline/src/campus/ground.js`, `terrain.js`, `env/ctx-far.js`, `PLAY_LOBES` or the far plane in
    `hifi/index.js`, `hotspots/ctx-celery-bog.js`, the terrain packs, `terrain.json` or `zone.ring` change (T-0007
    merging, say): re-run `vter008-seams.mjs` (command under Traps; also at the new vex if the default changes) and
    compare with `verifier-data/8782b502/vter008-seams-vex15-t48.*`. V-TER-008 needs a seam check in the repo, no strip
    without ground, no slot along the grid's sides, the lobes covered, and on AC the [gpu] orbit captures at the five
    400 m poses with no sky through the ground.
29. When `packages/saltline/src/campus/hifi/grade.js`, `hifi/roads.js`, `hifi/hotspots.js` (`liftModule`, `FLAT_BLEND`,
    `hotspotCovers`), the modules' own `flattenPoly` calls, `campus/terrain.js`,
    `packages/map-tools/src/alt-bake-terrain.py`, the terrain packs, `collision.bin.gz` or the zone paths change, or a
    task names V-TER-005: re-run `vter005-roads.mjs` (command under Traps) and compare with
    `verifier-data/8782b502/vter005-roads-t49.*`. V-TER-005 needs a check in the repo, smooth profiles through junctions
    and bridge ends, the ring's roads graded, pads kept off the roads, no edge step over 3 cm (or a curb the owners
    accept) and a ±1.2 m clamp to bare earth.
30. When `packages/saltline/src/campus/terrain.js` (`liftFootprint`, `footprintBaseY`, `footprintMinY`, `flattenPoly`),
    `env/ctx-massing.js`, `facades.js`, `hifi/farlayer.js`, the load order in `hifi/index.js`, `hifi/hotspots.js`
    (`liftModule`, `postProcess`, `SPRAWL`, `FLAT_BLEND`), roomkit's afterLift microtasks, `hifi/grade.js`, a module
    file with `afterLift` or `flattenPoly`, the terrain packs or `collision.bin.gz` change, or a task names V-MAP-030 or
    V-MAP-087: re-run `vmap030-ground.mjs` (command under Traps) and compare with
    `verifier-data/8782b502/vmap030-ground-t50.*`. V-MAP-030 needs a check in the repo with a failing exit, outlines for
    every module (its own `footprints` or the zone footprint it replaces), a pad under the per-child modules' large
    children, the pads settled before the check reads the final ground, and a depth for "clipping deeper than its
    foundation".
31. When `packages/server/src/bots.ts`, `room.ts`, `rooms.ts`, `contracts.ts`, `config.ts` or `ticker.ts`,
    `packages/shared/src/net/protocol.ts`, `packages/sim/src/saltline/bots.ts` or `nav.ts`, or the arenas in the bake
    change, when T-0058, T-0056, T-0026, T-0010, T-0055 or T-0020 merges, or when the owners answer the bot-difficulty
    question: re-run the server's `bots.test.ts` and `config.test.ts` and `vnpc026-bots.mjs` (tdm twice and ffa once;
    commands under Traps) and compare with `verifier-data/8782b502/vnpc026-*-t51*`. V-NPC-026 needs a difficulty field
    the codec keeps, carried to each Bot's `tune` (Normal by default), a Free Roam mode whose rooms are never filled,
    server tests for all three, and a soak on DanBot run by someone who may use it.
32. When any of these change under `packages/saltline/`: `index.html`, `src/ui/`, `src/game/hud.js`, `audio.js`,
    `loop.js` or the minimap scripts, `src/net/match-ui.js`, `status-ui.js` or `netdebug.js`, `src/modes/index.js` or
    `src/campus/alt/travel-menu.js`; when T-0043, T-0031, T-0047, T-0048 or T-0050 merges; when an axe, keyboard-only or
    toggle-aim test lands; or when the owners answer the lean question: re-run `vui042-static.mjs` (command under
    Traps), compare with `verifier-data/8782b502/vui042-static-t52.txt`, and re-read both rows. V-UI-042 and V-UI-044
    need a browser audit that runs axe over every screen and menu with a computed-size pass and a focus-ring check (axe
    4.14 has neither), a UI scale of 75–150 %, the keyboard-only script and the toggle-aim unit test. An audit run needs
    Chrome, so run it only on AC power.
33. When any of these change: `packages/saltline/public/campus/hifi/terrain*`,
    `packages/map-tools/src/alt-bake-terrain.py`, `tools/terrain-pack.mjs`, `src/campus/terrain.js`, `terrain-pack.js`
    or `hifi/grade.js` under `packages/saltline/`, `data/zones/hifi-campus.json` or `data/campus.json`; when a slope
    check lands; or when the owners answer the named-slopes question: re-run `vter004-slopes.mjs` (command under Traps)
    and compare with `verifier-data/8782b502/vter004-slopes-t53.txt` and `vter004-profiles-t53.json`. V-TER-004 needs a
    node check in the repo that measures every named profile on the bake against survey heights, endpoints for all seven
    profiles, and the vision's numbers settled by the owners.
34. When any of these change under `packages/saltline/`: `src/game/audio.js` (the pad and touch code),
    `src/game/hud.js`, `src/game/loop.js`, `index.html` or `src/net/status-ui.js`; when T-0031, T-0047, T-0049 or T-0048
    merges; or when a gamepad test lands: re-run `vui015-pad.mjs` (command under Traps), with and without `START=1`, and
    compare with `verifier-data/8782b502/vui015-pad-t55.txt`. V-UI-015 needs the unit test the line names; the
    requirement also asks for a separate pad sensitivity, a 0–30 % dead-zone slider, pad rebinding, gamepad glyphs, pad
    input in every menu and touch controls that can do everything. Quote its switch times only from a healthy browser.
35. When any of these change: `tools/hifi/interior-budget*` (the gate, its library, test or waivers), or
    `src/campus/hifi/hotspots.js`, `src/campus/roomkit/` or `src/campus/hotspots/` under `packages/saltline/`; or when a
    task lands for V-INT-023 or V-INT-022: re-run the interior budget gate with `STRICT=1` (command under Traps),
    re-judge its JSON offline with the waivers and with `KIT`, and compare with
    `verifier-data/8782b502/interior-budget-strict-t56.txt` and `interior-budget-rejudge-t56.txt`. V-INT-023 needs the
    gate to fail every interior over budget as `pnpm verify:interiors` runs it (no texture waivers, the room-kit budget
    for kit modules, a materials check) and the 7 interiors over the texture budget fixed. Correction (12-09 20:27):
    `tools/plans/check.mjs` already judges each kit layout with the kit budget, per layout, from source and from no
    script (item 36); the gate still needs it. Quote slice times only from a healthy browser.

36. When any of these change: `tools/plans/` (check.mjs and its shim), or `src/campus/roomkit/`, `src/campus/hotspots/`
    or `src/campus/hifi/hotspots.js` under `packages/saltline/`, or `data/zones/hifi-campus.json`; or when a task lands
    for V-INT-002, V-INT-003, V-INT-001 or V-INT-066: re-run `tools/plans/check.mjs`, `vint002-det.mjs` and the roomkit
    vitest (commands under Traps) and compare with `verifier-data/8782b502/vint002-plans-check-t57.txt`,
    `vint002-layouts-t57.txt` and `vint002-det-hashes-t57.json` (`cmp` a new `DUMP`). V-INT-002 needs rooms on every
    floor, a stair to every floor, a flood at 100 % over every floor, a window-bay check and line 3's data check with
    the exclusion and landmark interior lists as data; the planner gap item in the 12-09 report lists them.
37. When T-0053 merges; when a task lands for V-OPS-008, -010, -013 or -014 or for a release probe; when a release
    candidate or a new tag appears; or when `tools/net/deploy-danbot.mjs`, `tools/net/site-build.mjs`, `vercel.json`,
    or `server.ts` (`/healthz`), `log.ts` or `main.ts` under `packages/server/src/` changes: re-read V-DONE-010 from the
    code and compare with `verifier-data/8782b502/vdone010-t59.txt` (never query the live site or server). V-DONE-010
    needs one build id for the site, the page and the server (V-OPS-008), a probe that compares it with `/healthz` and
    the tag on `main` (tested against a local server), an uptime monitor, kept server logs and a rollback command.
38. When `packages/saltline/src/game/fx.js` changes (the pool `jg`, `fx.debris`, the life in `R`, the 256 cap or the
    impact handler `A`), when T-0038 or T-0060 changes or merges, when any client break or rubble code lands, or when a
    task names V-DES-017: re-run `vdes017-debris.mjs` (command under Traps) and compare with
    `verifier-data/8782b502/vdes017-debris-t60.txt`. V-DES-017 needs breaks that throw 2 to 12 chunks of their
    material, a 300-slot pool with a 20 s life, dust with masonry and drywall breaks, a rubble decal and a client test
    that also checks the 20 s life; the planner gap item in the 12-09 report lists them.
39. When anything under `reference/` for the 40 landmark ids changes (`hifi-v2/interiors/`, `alt/*/interior/`,
    `alt/birck-interior/` or their top-level folders) or the landmark modules do, when a landmark list or a
    pose-to-photo file lands, when a task names V-INT-008 or V-INT-066, or when the owners answer the V-INT-008
    question: re-run `vint008-refs.mjs` (command under Traps) and compare with
    `verifier-data/8782b502/vint008-refs-t61.txt`. V-INT-008 needs a data check over a landmark list kept as data, a
    layout note and 6 images (or a note listing every image found) per landmark, interiors for the 6 without one,
    hand-built ones for cov-push and hull-band, and a main-space pose tied to a photo for the [gpu] side-by-sides; the
    planner gap item in the 12-10 report lists them.

## Traps
- **Headless Chrome only via `tools/chrome.mjs` (DECISIONS 2026-12-07).** Check a repo browser tool before running it:
  `grep -n 'Google Chrome\|chrome.mjs\|browser-kit' <file>`. `tools/net/browser-kit.mjs`, `tools/net/tabs.mjs`,
  `tools/load/trace.mjs`, `tools/perf/verify-perf.mjs` and `packages/saltline/test/net/check-tabs.mjs` launch their
  own Chrome; they wait for the owners' answer (12-09 question).
- **Check the browser speed, the power mode and the power source before any fps run.** `rafprobe.mjs` takes 14 s
  when healthy and about 50 s when throttled. In `lsappinfo list`, the headless Chrome must have the desktop apps'
  `sess=`. `pmset -g batt` says 'AC Power' while Low Power Mode still caps the clocks. `bench-ab.sh <sha> [tag]`
  gives a quick like-for-like bench; `cpu2-compare.mjs old.json new.json` compares two CPU 2× arena runs.
- **`swarm.mjs` wipes uncommitted files in `.swarm`.** Every command runs `reset --hard origin/swarm` and `clean -fd`.
  Commit and push report edits and shots BEFORE running any `swarm.mjs` command.
- **Keep evidence out of `/tmp`:** a reboot wiped it. Logs go to `.agyfleet/verifier-data/<sha>/`, images to
  `.devbuild/tools/shots/` (gitignored), and the report shots to `.swarm/verify/shots/`.
- `verify:gpu` passes no `q=`: the shooter picks High on Apple, and `?walk=1` defaults to Ultra, at 1440×813. The arena
  tools use q=medium at 1440×900. Arena draw and tri counts swing ±20 %.
- `gpu-verify` leaves `docs/gpu-verify-report.md` untracked in the checkout; `git checkout -- .` does not remove it.
- Client movers differ, so say which one a browser check used: `/` runs the old `audio.js` mover; `/?core=shared` runs
  `packages/sim` on `liveWorld`; online runs `packages/sim` prediction on `surfaceWorld`; `?walk=1` runs its own mover.
- Roomkit review recipe: `roomkit-light-chain.sh <sha8> <layout ids> <smoke ids|-> <walk ids|-> [shots.json] [ray.json]`
  wraps `tools/plans/check.mjs` (comma-separated layout ids; a covMerged module has one id per layout),
  `tools/alt-world-shots.mjs`, the saltline smokes and `rk-walk`. check.mjs does not see render-only leftovers: look at
  the shots, and raycast anything odd.
- Below 20 fps the client's game time runs slower than the wall clock (`boot.js:277` caps each frame's step at
  0.05 s), so in a slow browser read movement and timers per game second, not per wall-clock second.
- `vgame007-browser.mjs` samples `__G.player` once per rAF frame. On the shooter pages headless Chrome skips about
  one frame in 18, and `boot.js:277` caps a long frame's step at 0.05 s, so `airMs` and `maxUpSpeed` can be a tick
  or two off between runs. Judge by `apex`, and repeat a run before reading anything into the others. Each run
  writes `<tag>-samples.json` to `OUT`.
- `vgame014-footsteps.mjs`: `node --experimental-transform-types --no-warnings
  .agyfleet/verifier-tools/vgame014-footsteps.mjs .devbuild` (under 1 s; rc 0 = each gait within 1 % of its stride
  over 60 s, for both `DEFAULT_TUNING` and `createVisionTuning()`).
- `vdone004-devices.mjs`: `(cd .devbuild && OUT=/tmp/vdone004 tools/hifi/ft-lock.sh node
  ../.agyfleet/verifier-tools/vdone004-devices.mjs)`; `ONLY=iphone,android-tablet,ipad-pro,desktop` picks devices
  (about 90 s for all four). It parks the tab on `about:blank`, sets the CDP user agent, viewport and touch points,
  clears storage and only then opens the game, so `UM()` sees the emulated device. rc 0 only when the iPhone and the
  Android tablet show the message with no visible `#view` and the desktop control still shows the game.
- `vgame016-browser.mjs` (at the spawn) and `vgame016-browser-at.mjs` (`XZ=x,z`, `DEPTH=0` or `5`) run like
  `(cd .devbuild && EXTRA='&core=shared' TAG=t DEPTH=5 OUT=/tmp/ftv-rescue tools/hifi/ft-lock.sh node
  ../.agyfleet/verifier-tools/vgame016-browser.mjs)`; leave out `EXTRA` for `/`. About 25 s a run. Judge by health:
  88 at 2.1 s is a rescue, 100 is none. On `/` the old mover puts the player back on the terrain before the
  sampler's first frame, so `backMs` can be negative and `minYSeen` is the surface itself.
- `vmap175-collision-mem.mjs`: `node --experimental-transform-types --no-warnings --expose-gc
  .agyfleet/verifier-tools/vmap175-collision-mem.mjs .devbuild` (a few seconds; rc 1 = gz over 6 MB or RSS growth
  over 200 MiB). macOS keeps freed pages in RSS (still about 300 MiB after the world is released), so report the
  live heap plus ArrayBuffers next to RSS. `python3 .agyfleet/verifier-tools/vmap175-bake-sections.py .devbuild`
  splits the gz size by section.
- `vmap173-assets.mjs`: `(cd .devbuild && tools/hifi/ft-lock.sh node ../.agyfleet/verifier-tools/vmap173-assets.mjs)`
  (about 55 s; `ONLY=default,ktx2`, `SETTLE_MS`). It raises the resource-timing buffer before the page loads
  (`Page.addScriptToEvaluateOnNewDocument`); without that, entries past 250 are dropped. Most textures are requested
  twice (the `<img>` and prewarm's force-cache fetch), so count unique URLs.
- `vgame002-probe.mjs`: `node --experimental-transform-types --no-warnings .agyfleet/verifier-tools/vgame002-probe.mjs
  .devbuild [all|smoke|partA|partB]`; `VG2_TICKS` sets the Part A length (18000 = 5 min), and `VG2_OUT` sets where the
  input log and position dumps go (default `os.tmpdir()/vgame002-probe`, about 30 MB; not evidence, do not commit).
  `all` takes about 20 s. Since 12-09 03:20 it exits 1 on FAIL (before that always 0, so read the verdict line of
  older logs). `VG2_SEED_A`, `VG2_MODE_A` (tdm|ffa) and `VG2_SEED_B` pick other seeds (unset = the 12-08 runs);
  `VG2_TRACE=<n>` prints part B's first n frames and snapshots per rate. Predicted cross-rate diffs in the
  spawn-protection flag alone, and seqs acked before a predictor's first own state, are counted apart and do not
  fail. `python3 .agyfleet/verifier-tools/vgame002-diff.py <old> <new>` compares two logs with timings and pids
  masked.
- `vdone008-scan.mjs`: `node .agyfleet/verifier-tools/vdone008-scan.mjs .devbuild [--all]` (rc 0 = no blockquote, no
  unexplained undecided marker, every decision fact stated; `--all` prints every matched sentence). Avoid `grep -o`
  with wide `.{0,N}` context on the 6,592-line vision: it hangs.
- `vdone008-mutation.mjs`: `node .agyfleet/verifier-tools/vdone008-mutation.mjs .devbuild [--keep]` (rc 0 when all
  19 cases end as expected and the repo's vision hash is unchanged). It inserts a control and 18 open-decision variants
  under V-WX-001's Requirement in temp copies (`os.tmpdir()`, `ftv-vdone008-*`, deleted unless `--keep`) and runs the
  lint (draft and `--release`) and `vdone008-scan.mjs` on each. Today: lint 9 caught and 10 missed (with the control),
  scan 18 caught. If the lint learns more forms, update the expectations in the tool. Reference output:
  `verifier-data/8782b502/vdone008-mutation-t41.txt`.
- `vgame008-probe.mjs`: `node --experimental-transform-types --no-warnings .agyfleet/verifier-tools/vgame008-probe.mjs
  .devbuild [--campus N]` (rc 0 = all pass; `--campus 40000` takes about 16 s, 46 s in the background session).
- `hud-t0029-probe.mjs`: `node --no-warnings --import ./.agyfleet/verifier-tools/vite-hooks-register.mjs
  .agyfleet/verifier-tools/hud-t0029-probe.mjs .devbuild` (about 0.2 s; always exits 0, every check ends PASS or
  FAIL). It builds the real HUD (`sT` in `game/hud.js`) on the fake DOM in `fake-dom.mjs`, with `?minimap=2d`
  because the 3D minimap needs WebGL. `vite-hooks.mjs` handles JSON imports, `?raw`, `?url`, assets, CSS and
  `import.meta.env`, so other saltline browser modules can be driven the same way.
- `hud-ui-probe.mjs` runs the same way (swap the file name; about 0.2 s, exits 0). It checks the V-UI-022 arc
  angles and the V-UI-021 marker classes, and greps the repo tests for both.
- `python3 .agyfleet/verifier-tools/vrow.py .devbuild/docs/final-vision.md V-XXX-NNN ...` prints each row's
  requirement, acceptance lines, priority and dependencies. `open-filter.mjs` reads the SCOREBOARD tasks column,
  which is empty for open tasks such as T-0029 and T-0051, so grep `.swarm/tasks/` for the id before writing "no
  task".
- `vgame005-probe.mjs`: `node --experimental-transform-types --no-warnings .agyfleet/verifier-tools/vgame005-probe.mjs
  .devbuild` (rc 0 = all pass; under 1 s with the campus bake). Runs with wall contact or rescues are listed, not
  gated.
- `pnpm net:bake` (in `.devbuild`) takes its own ft-lock slot and about 37 s on AC in the desktop session (a 1 s build
  plus two Chrome sessions of about 12 s), or about 90 s when Chrome is throttled. It writes `collision.bin.gz` and
  `collision.json` only when the SHA-256 differs from the committed one; if it ever does, keep the log and restore with
  `git -C .devbuild checkout -- packages/saltline/public/campus/hifi`. `node tools/net/collision-bake-node.mjs --check`
  (no Chrome; about 13 s, 3.4 GB RSS) passes here through its cross-libm path, so 22,420/22,500 exact probes is normal
  on this Mac, not a regression; only a non-zero exit is.
- `node .agyfleet/verifier-tools/open-filter.mjs .devbuild .swarm/SCOREBOARD.md cpu [--full]` lists OPEN rows
  with only `[cpu]` lines and no task. `node tools/net/abuse.mjs` (in `.devbuild`; `--list`, `--only a,b`) runs the 30
  abuse cases on two in-process servers in about 45 s.
- `node .agyfleet/verifier-tools/vnet021-queue-probe.mjs .devbuild` copies `clock.test.ts` to a temporary test in
  `.devbuild` (deleted in a `finally`), runs one probe test (about 3 s) and prints the depth shares per setting.
- `node .agyfleet/verifier-tools/vnet019-mutation.mjs .devbuild` (about 20 s; rc 0 = every outcome as expected, 1 = one
  differed, 2 = a dirty file or a replacement that no longer matches) makes five one-line changes in `.devbuild` one at
  a time, runs the V-NET-019 tests (and `abuse --only hello-shape` for the control, M1 and M3) and restores each file
  with `git checkout --`. Re-run it after net, protocol, socket, status-ui or lobby changes; once a lobby test exists,
  M5 should fail it, so update its expected outcome.
- `node .agyfleet/verifier-tools/vgame005-mutation.mjs .devbuild` (about 2 min 15 s, most of it two `packages/server`
  runs; rc 0 = every VM and PROBE outcome as expected, 1 = one differed, 2 = a dirty file or a replacement that no
  longer matches) makes 11 one-line changes to the movement constants and code in `.devbuild` one at a time. It runs
  vision-movement and `vgame005-probe.mjs` on each and, when the test passes (and for the control), the rest of
  `packages/` (all but the server, then the server; information only), and restores each file with `git checkout --`. If
  the vision test starts catching M5, M6, M7 or M11, or the probe M6 or M11, update their expected outcomes.
- `node .agyfleet/verifier-tools/vgame021-mutation.mjs .devbuild` (about 2 min 15 s, most of it two `packages/server`
  runs; rc 0 = every VM and PROBE outcome as expected, 1 = one differed, 2 = a dirty file or a replacement that no
  longer matches) makes five one-line changes in `.devbuild` one at a time: the fall-damage threshold and scale, the
  landing's `hurt` call, `DEFAULT_TUNING`'s move table and the `Room`'s default tuning. It runs vision-movement and
  `vgame021-probe.mjs` on each and, when the test passes (and for the control), the rest of `packages/` (information
  only), and restores each file with `git checkout --`. The probe takes about 2.8 s, as it loads the campus collision
  world for its room.
- `vter001-probe.mjs`: `node .agyfleet/verifier-tools/vter001-probe.mjs .devbuild [n=500] [m=100] [seed|-] [cache.json]`
  (`-` = random seed; rc 1 on FAIL; about 27 s for 600 3DEP getSamples answers over the network, under 1 s from a cache
  such as `.agyfleet/verifier-data/8782b502/vter001-usgs-be5ee44c.json`, which it reads and then rewrites with the same
  content). `node .agyfleet/verifier-tools/vter001-smooth.mjs x,z ...` rebuilds the bake's σ 1 m chain from 3DEP at the
  given points. Python's `urllib` fails SSL verification against the USGS host here: use node fetch, and never turn
  verification off.
- `python3 .agyfleet/verifier-tools/vaud001-scan.py .devbuild` (under 1 s, rc 1 on FAIL) reads the tracked files,
  `audio.js` and the last `dist`. `(cd .devbuild && tools/hifi/ft-lock.sh node tools/hotspot-holes.mjs)` takes 12 s
  (vite plus Chrome; rc 1 = holes; never pass `--write` as a verifier).
  `tools/hifi/ft-lock.sh node tools/collision-audit/audit.mjs --out /tmp/<dir>` takes about 29 min for the whole map
  (5,610 squares plus re-runs near colliders that give way), restarts Chrome every 600 squares, prints totals only and
  exits 0 whatever it finds. `python3 .agyfleet/verifier-tools/vmap029-audit-attrib.py /tmp/<dir> [modules]` splits them
  by module and collider kind and `vmap029-audit-classes.py /tmp/<dir>` by drawn mesh (about 1 s each);
  `node tools/collision-audit/fixes.mjs /tmp/<dir> --list` without `--out` is a dry run that writes nothing (never pass
  `--out` as a verifier).
- `vter015-trees.mjs` (under 1 s; rc 1 while any tree over 10 cm lacks a collider):
  `node --experimental-transform-types --no-warnings .agyfleet/verifier-tools/vter015-trees.mjs .devbuild`
  with `--samples N`, `--list` (every play-area miss) or `--dump <file>`. It does not replay the hotspot covers or the
  module plazas (both need the built page), so its candidates are a superset of the drawn trees. `--dump` writes every
  play-area tree over 10 cm as JSONL (3.4 MB; do not commit) for
  `python3 .agyfleet/verifier-tools/vter015-audit-check.py <audit-dir> <dump.jsonl>`, which matches the audit's square
  files (`audit.mjs --out <dir> --squares x0,z0,x1,z1 [--resume] [--raw]`, about 30 s a rectangle) to the trees. With
  the corrections on, a trunk inside its box leaves no record, so only a `--raw` run shows that the check sees drawn
  trunks.
- `vmap159-furniture.mjs` (under 1 s; rc 1 while any play-area object lacks a collider, 2 when the control fails):
  `node --experimental-transform-types --no-warnings .agyfleet/verifier-tools/vmap159-furniture.mjs .devbuild` with
  `--squares N`, `--samples N` or `--dump <file>`. It cuts `street.js`'s placement loop out of the source and checks
  that `hifi/index.js` still calls `buildStreet` the same way. If either changes shape it throws "update this tool",
  which also exits 1, so read the output, not only the rc. It does not replay the hotspot covers, so its objects are a
  superset of the drawn ones, and its "small" class counts colliders near an object, not objects that collide. `--dump`
  writes every placed object (721 lines, 123 KB; committed as `verifier-data/8782b502/vmap159-dump-t42.jsonl`) for
  `python3 .agyfleet/verifier-tools/vmap159-audit-check.py <audit-dir> <dump.jsonl>`, which matches the audit's
  `hifi_street` walk and wall records to each object (run the audit as for vter015, through ft-lock, with `--squares`
  rectangles and `--resume`; the data check prints the squares with the most misses).
- `node .agyfleet/verifier-tools/vmap013-photos.mjs .devbuild` (0.4 s; rc 1 = FAIL) counts the photos per hero id (row
  tiers in its hand-made `ROW_MEDIUM` and `ROW_MEDIUM_OR_LOW` sets, line numbers of `8782b502` in its comment) and walks
  the tracked JSON, CSV and YAML files for photo poses. Its RESULT line calls the row-tier count "lenient"; the separate
  "lenient view" line adds alias folders and `reference/hifi-v2/exteriors/<id>/`.
- `node .agyfleet/verifier-tools/vmap022-heights.mjs .devbuild` (rc 1 while any detailed-area collider has `hsrc`
  `default`) counts the height sources by region (the bake's vertex-mean centroid; V-MAP-003's box and lobes, the Lilly
  lobe read as z −2900…−2600).
  `node .agyfleet/verifier-tools/vmap022-lidar.mjs .devbuild /tmp/ftv-ept /tmp/ftv-lazperf <seed> 30 all|lidar` (about
  3 s with a warm cache) draws 30 colliders with mulberry32(seed) and prints, per building, returns p90
  (`bldg-lidar.py`), DSM p90 (`heights.py`), p50, p98, cover and a tree flag; rc 0 only if both p90s agree within 0.5 m
  on every scored building. `--ids=way/1,way/2` picks buildings, `--plan` lists the EPT nodes without fetching. It needs
  `laz-perf` 0.0.7 in `/tmp/ftv-lazperf`; if `/tmp` was cleaned:
  `mkdir -p /tmp/ftv-lazperf && cd /tmp/ftv-lazperf && npm init -y && npm i --cache /tmp/ftv-npm-cache laz-perf`. The
  EPT tiles (USGS public S3, Node fetch) cache in `/tmp/ftv-ept` (53 MB today); a cold 30-building run fetches about
  40 MB.
- `vint009-nav.mjs`: `(cd .devbuild && tools/hifi/ft-lock.sh node --experimental-transform-types --no-warnings
  ../.agyfleet/verifier-tools/vint009-nav.mjs . [ids,comma] [-v])` (6 s; rc 0 unless it throws, so read the totals). It
  builds the room-kit modules through `tools/plans/lib/shim.mjs`, which writes a temporary
  `tools/.roomkit-shim-<pid>.mjs` in `.devbuild` and deletes it, and it ends with `process.exit(0)`: the built modules
  leave timers that keep Node alive for about 80 s. `vint009-grid.mjs`: `(cd .devbuild && tools/hifi/ft-lock.sh node
  --experimental-transform-types --no-warnings ../.agyfleet/verifier-tools/vint009-grid.mjs)` (about 108 s; rc 0;
  `QUERIES` defaults to `q=medium&noaudio=1;q=medium&noaudio=1&eager=1` and `WAITS` to `2,40`, seconds after `__ready`).
  The default page builds a deferred module only once the camera is within 1,100 m (`hotspots.js:615`), so its grid
  changes after ready; the `eager=1` page builds them all during the load.
- `vmap158-osm.mjs`: `node --experimental-transform-types --no-warnings --max-old-space-size=8192
  .agyfleet/verifier-tools/vmap158-osm.mjs .devbuild --cache <json> [--dump <jsonl>] [--endpoint <url>] [--nomod]`
  (55 s; rc 1 while any node has nothing within 2 m, 2 with no OSM data). It reads the cache when the file exists, else
  makes one Overpass query and writes it, so name a new file for fresh data. On 12-09 overpass-api.de answered HTTP 502
  twice before it worked; the fallback overpass.kumi.systems serves OSM as of 07-28 (the cache keeps
  `osm3s.timestamp_osm_base`: report it). Use node fetch (Python's urllib fails SSL here). The module scan is a
  heuristic (flat triangles 0.3 to 3.5 m up, within 2 m): it misses poles and counts ledges. For a module's own pole or
  phone: `vmap158-near.mjs .devbuild <modules> <x> <z> [r] [--tall|--tris]` (`--tris` counts triangles near the point,
  for merged meshes). Both end with `process.exit`, as the built modules leave timers.
- `vdone009-gaps.mjs`: `node .agyfleet/verifier-tools/vdone009-gaps.mjs .devbuild [-v]` (under a second; rc 1 while an
  open row is in the four categories or unread, or a backlog item or checkbox is open; 2 when a doc is missing). The
  categories are the verifier's READING (a table in the tool, not the docs'): say so in the report, and edit it when
  rows are added or rewritten; a category column in the doc replaces it. A backlog item is closed when its status
  (Revisit) cell starts with Done, Dropped, Built or "Turned into". The spot checks (SPOT) grep the code for rows 91 and
  59 and backlog item 8. rc 1 is expected until the docs change.
- `net:abuse` (V-OPS-016), from `.devbuild`: `node tools/net/abuse.mjs` (two in-process servers, about 46 s); `--spawn`
  (about 55 s, ports 9151 and 9181; build first with `pnpm --filter @folktown/server build`);
  `node ../.agyfleet/verifier-tools/vops016-url.mjs [--alt] [--env K=V]... -- <abuse args>` (spawns the bundle on 9152
  and 9182, `--env` adds a setting to main, runs `--url` against it, stops it).
  `--alt -- --xff --metrics-token abuse --away-s 10` takes about 55 s; `-- --metrics-token abuse` takes minutes, since
  without `--xff` each room case waits about 61 s for this host's earlier rooms to close. Never point `--url` at the
  live server or a test server (README:66). Skips still exit 0: read the summary line.
- `vnpc075-soak.mjs` (V-NPC-075), from the workspace: `node --no-warnings .agyfleet/verifier-tools/vnpc075-soak.mjs`
  with `--repo .devbuild --mode ffa --minutes 60 --seed 75075 --json <out>.json > <out>.txt` (FFA and TDM, seed 75075
  twice and 75076 once; about 2.6 s to load, then 5 to 12 s a run), then
  `node --no-warnings .agyfleet/verifier-tools/vnpc075-spots.mjs` with `--repo .devbuild` and the four first-run JSONs.
  Read `pushing` (stuck against a goal), not `still`, which counts standing on purpose too. The `still.longest` snapshot
  is the last tick within 1 m, so a bot that got away looks fast there: read the per-spell `fast`, `air` and `maxStuck`.
  The `noNav` the spots file prints is the bake's physics flag, not the grid's (the maps show the grid). Don't edit the
  probe while a run loop is going.
- `vter008-seams.mjs` (V-TER-008), from the workspace:
  `node .agyfleet/verifier-tools/vter008-seams.mjs .devbuild 1.5 --json <out>.json > <out>.txt` (the second argument is
  the vertical exaggeration; under 1 s). It reads the ground constants from the source and exits 2 when one cannot be
  read; otherwise rc 0, so read the parts (A to F, as in the 12-09 report). The terrain is bare (no pad flattening or
  street grading), part D checks only terrain between the camera and a slot (not buildings, trees or haze), and part F
  reads the bog module's ground and `lod` from its source.
- `vter005-roads.mjs` (V-TER-005), from the workspace:
  `node .agyfleet/verifier-tools/vter005-roads.mjs .devbuild --json <out>.json > <out>.txt` (about 14 s and 3.7 GB). It
  builds the world with the repo's `runInProcessBakeSession` (every module at load, as the server does; the page builds
  its deferred modules later) and finds the page's road objects through the roads group's `near()`. Bridge ends take the
  road that shares the end vertex, not `near()`, which picks crossing roads. Heights are at vex 1.5. It exits 2 when a
  constant cannot be read from the source; otherwise rc 0, so read parts A to E. The source is under
  `packages/saltline/src/campus/hifi/`, not `src/hifi/`.
- `vmap030-ground.mjs` (V-MAP-030), from the workspace:
  `node .agyfleet/verifier-tools/vmap030-ground.mjs .devbuild --json <out>.json > <out>.txt` (about 15 s and 3.5 GB). It
  builds the world with the repo's `runInProcessBakeSession` and logs every `terrain.flattenPoly` call through one-shot
  setters on `globalThis.__G` and then `G.terrain`, so a change to how the harness or `hifi/index.js` stores them stops
  it. It exits 2 when a constant, source line or the log cannot be read; otherwise rc 0, so read parts A, B, B′ and C.
  The S outlines come from the collision solids (not elevated, at least 2.5 m tall and 20 m²), so they miss modules
  built from small or raised pieces (`tss`, `frieda-parker`). The 0.6 m square also catches doors and colonnades: its
  spots are for review, not verdicts. Positive part C values mean the ground is above the pad.
- `vnpc026-bots.mjs` (V-NPC-026), from the workspace:
  `node --no-warnings .agyfleet/verifier-tools/vnpc026-bots.mjs --mode tdm --json <out>.json > <out>.txt` (about 25 s;
  `--mode ffa` about 17 s); the server tests:
  `(cd .devbuild && npx vitest run packages/server/test/bots.test.ts packages/server/test/config.test.ts)` (about 14 s).
  The probe builds 8 rooms with the server's `createRoomFactory` (committed collision bake, bridged nav) and seats 16
  Bots in each with `fillBots(room, 16)`, so the rooms hold Bots only; it times path searches by wrapping `findPath` on
  `Nav.prototype`. With `--rules live` (the default) it uses the server's match rules with no warm-up and with score and
  time limits no match reaches, so each room keeps one arena; `--rules default` uses them unchanged. The search counts
  were the same in both tdm runs (seed 26026), and the average times differed by under 1 %. It exits 2 when a source
  shape it relies on is missing; otherwise rc 0, so read the tables. The what-if rows (2× and 3×) multiply this Mac's
  tick times and are not DanBot.
- `vui042-static.mjs` (V-UI-042 and V-UI-044), from the workspace:
  `node .agyfleet/verifier-tools/vui042-static.mjs .devbuild/packages/saltline > <out>.txt` (0.5 s; `--min 14` is the
  default floor; rc 2 when the folder has no `index.html`, otherwise 0, so read the output). It reads the `<style>`
  blocks in `index.html`, every `src/**.css` and the CSS in strings of `src/**.js` (tests and `src/campus/hotspots`
  skipped), plus `style="..."` and `.style.cssText`, and sizes fonts at 1280×720 and 1920×1080 with a 16 px root. It
  applies no media query (rules inside @media are marked), does not judge `cqw` sizes, and pairs a text colour only with
  a background in the same rule, so opacity, inherited backgrounds and canvas text need reading by hand. BELOW means
  under the threshold even over black; "below-if-white-behind" matters only for text drawn straight over the 3D view.
- `vter004-slopes.mjs` (V-TER-004), from the workspace:
  `node .agyfleet/verifier-tools/vter004-slopes.mjs .devbuild <cache> <csv>` with `<cache>` =
  `.agyfleet/verifier-data/8782b502/vter004-3dep-cache.json` and `<csv>` a new file name (the JSON summary is written
  next to it). About 1 s when every point is in the cache; new points query the USGS 3DEPElevation `getSamples` service,
  which takes longer. rc 1 when any profile fails or a vision number is not met, so read the output. It samples every
  1 m on the bake at true scale, on 3DEP (bilinear, minus the 189.95 m datum), on the bake after `gradeRoads` and at vex
  1.5, and writes heights to 0.1 mm. The Slayter Hill, Hilltop, Chauncey and Happy Hollow lines are mine, not the
  vision's; the Slayter line starts under Slayter Center and its roof; Happy Hollow is outside the detailed area, on the
  ring's 12 m grid.
- `vui015-pad.mjs` (V-UI-015):
  `(cd .devbuild && OUT=/tmp/vui015 tools/hifi/ft-lock.sh node ../.agyfleet/verifier-tools/vui015-pad.mjs)`; put
  `START=1` in front to press Start instead of A on Play. About 50 s with the slow browser. Before the page loads it
  replaces `navigator.getGamepads` with one standard pad (17 buttons, 4 axes) and drives it over CDP. The title order is
  Play, Online, Settings, so it presses up until Play has focus (run 1 on 12-09 assumed otherwise and opened the online
  drawer). rc 0 = the match reached `playing`, `data-device` turned `pad` within 1 s of the first press and the swap key
  turned back to Y within 1 s of the Back button; read the states and cues in the output too. It writes `vui015-pad.jpg`
  to `$OUT`. A browser check, not the unit test the line asks for.
- Interior budget gate (V-INT-023, V-INT-022), from `.devbuild`:
  `STRICT=1 NOSHOW=1 RETRY=0 OUT=/tmp/ib/strict.json tools/hifi/ft-lock.sh node tools/hifi/interior-budget.mjs` (83 s
  with the slow browser; rc 1 on any live breach). It builds every module that has an `interior` (91 on `8782b502`). To
  re-judge a saved JSON without Chrome: `FROM=<copy> OUT=<file> node tools/hifi/interior-budget.mjs` (with no `OUT` it
  writes over `FROM`, so give it a copy); add `STRICT=1` to ignore the waivers and `KIT=<names>` to judge kit modules
  with the room-kit budget (the 44 hotspot files that call `roomkit(`, listed in `interior-budget-rejudge-t56.txt`).
  Slice times are wall-clock, so only a healthy browser gives real ones. Unit test:
  `npx vitest run tools/hifi/interior-budget.test.ts` (9/9).
- Room-kit checks (V-INT-002), from `.devbuild`, pure Node: `node tools/plans/check.mjs` (31 s, every layout; rc 1 on a
  failure; `[id,id,...]` for some, `-v` for detail), `node ../.agyfleet/verifier-tools/vint002-det.mjs` (two builds in
  one process, about 14 s; rc 0 = identical) or with `DUMP=<file> ONCE=1` to hash one build for `cmp` against
  `vint002-det-hashes-t57.json`, and `npx vitest run packages/saltline/src/campus/roomkit/` (574/574). The probe drops
  three.js `uuid` keys: lights carry a random one in their JSON, which made two early runs print 0 of 44 identical.
- Debris probe (V-DES-017), from the workspace root, pure Node, about 1 s:
  `node .agyfleet/verifier-tools/vdes017-debris.mjs .devbuild [--seed N]` (default seed 20261209). It seeds
  `Math.random`, stubs the canvas, the event bus and flat ground, and prints the count clamp and five runs of 1,000
  calls (A–E: a burst, 20 per s, the game's counts, 2 per s, bullet impacts) with the most live, the oldest age at
  removal and any overwrite that skipped an older live chunk. It exits 0 after a full run (2 if `fx.js` no longer
  exports the pool and the factory), so read the summary line.
- Reference-pack scan (V-INT-008), from the workspace root, pure Node, about 1 s:
  `node .agyfleet/verifier-tools/vint008-refs.mjs .devbuild <budget.txt>`, where `<budget.txt>` is a saved interior
  budget run that gives the built list (today `.agyfleet/verifier-data/8782b502/interior-budget-strict-t56.txt`). It
  reads the 35 landmark rows from the vision, maps them to the 40 ids (the hand map for cov-push, holloway and the
  police and fire stations is in the tool), and prints per id the module kind, every reference folder with its image
  count and notes, and the strict, loose and literal verdicts, then a summary table. Images count by extension; the
  "named as interior" pattern takes `boiler-?(hall|room|house)`, not `boiler` (which matched "boilermap"). rc 0.
- `uv`, `exiftool` and ImageMagick are not installed, and the system `python3` has no numpy, laspy, pyproj or shapely.
  The repo LiDAR tools (`tools/alt-world/bldg-lidar.py`, `tools/alt-dorms-sw/lidar-dsm.py`) need
  `uv run --with 'laspy[lazrs]' --with numpy --with pyproj --with pillow`. Install `uv` in the home directory (no sudo)
  and note it here, or write the check in Node, as `vmap022-lidar.mjs` does.
- `sysctl` and `ioreg` are in `/usr/sbin`. In zsh, quote globs, do not start an argument with `=`, and remember that `&`
  jobs run at nice +5 (`BG_NICE`). macOS `awk` counts bytes, so check report line lengths with python. A command
  substitution that comes back empty, as in `grep -n x $(grep -rl y dir)`, leaves the outer command reading stdin, and
  it hangs.
