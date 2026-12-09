# GPU verifier report: 2026-12-09, Atharv's MacBook Pro M5 Pro (ft-verifier-atharv)

Same machine and setup as [2026-12-07](2026-12-07-atharv-m5pro.md) and [2026-12-08](2026-12-08-atharv-m5pro.md).
The headless browser has been healthy since Atharv restarted this session from the desktop on 12-08 at 23:25 (see
the 12-08 report). The fps reference is the 12-08 High Power baseline of `8782b502`.

## dev `8782b502` (unchanged since 12-07 13:02; AC, High Power)

### OPEN rows checked while dev is idle: V-NET-023 and V-NET-028 (code reading, not run): not scored

- **Why these two.** dev, `tasks/merged/` and `perf/` had not changed. V-NET-023 is the row the planner's handoff
  lists with V-NET-019 and V-NET-021 (both checked on 12-08), and V-NET-028 depends on it. Both acceptance lines
  name `pnpm net:checks` (`tools/net/browser-checks.mjs`), a headless-browser check against a local game server.
- **V-NET-023, client prediction** (P0, depends on V-NET-021, no task). The line: "`pnpm net:checks lag` at 150 ms
  RTT / 2% loss reports p99 prediction error < 0.25 m and zero snaps during normal running and jumping."
  - The lag case moves one tab for 20 s at `?lag=150&jitter=40` (forward, strafes, back, sprint, jumps) and logs
    every reconciliation's prediction error. It counts snaps (`moved.snaps`) but does not gate them: the check
    passes on `err.n >= 100 && err.p99 < 0.25` alone (`browser-checks.mjs:1018-1024`).
  - **No loss can be set.** `browser-checks.mjs` takes `--lag-ms` and `--jitter-ms` only (`:103-104`,
    `:215-216`). The page's `?lag=` reads `lag` and `jitter` only (`packages/saltline/src/net/online.js:238-244`).
    The lag simulator (`packages/netcode/src/lagsim.ts:24-36`, `LagOptions`) has delay, jitter, link rate and
    periodic stalls, but no loss.
  - So the line can't be run as written. V-NET-021, its dependency, is OPEN with its own gaps (12-08 report).
- **V-NET-028, playable latency range** (P0, depends on V-NET-023, task T-0054 open and unclaimed). The line:
  "`pnpm net:checks lag` and `pnpm net:checks drop` pass at RTT/loss pairs of (50 ms, 0%), (150 ms, 2%) and
  (250 ms, 5%). The quality flag raises exactly when its thresholds are crossed."
  - The same loss gap. Also, the drop case runs with no lag at all: only the lag case adds `?lag=` (`:913`).
  - **No quality flag exists yet.** Nothing in `packages/netcode/src` or `packages/saltline/src/net` raises one,
    and `net:checks` checks none. The HUD icon is V-UI-020 (T-0049, in review).
  - Two other facts in the requirement text are in the code already: the client holds movement after 200 ms with
    no snapshot (`packages/netcode/src/client.ts:302`, `stallPauseMs` 200, used at `:654`), and the socket counts
    6 s of silence as a drop (`packages/saltline/src/net/socket.js:34`, `SILENCE_MS` 6000, used at `:373`). No
    acceptance line tests them.
  - **For the planner:** T-0054 puts its V-NET-028 tests in `packages/server/test/resilience-and-join.test.ts`
    (`NetClient` against a `Room` over lagsim). That alone won't pass this line, which names `pnpm net:checks lag`
    and `drop` at the three pairs. The browser checks also need a loss option, a lag setting for the drop case
    and a check of the flag.
- **Why I ran nothing: a process question.** `pnpm net:checks` starts Chrome with its own `launchChrome`
  (`tools/net/browser-kit.mjs:318`; `tools/net/tabs.mjs:451` has a second one), not through `tools/chrome.mjs`.
  DECISIONS 2026-12-07 (Ojas) makes `tools/chrome.mjs` the only way to start headless Chrome.
  - The launcher keeps that rule's protections: a temporary `--user-data-dir`, CDP only into the Chrome it
    started, and kills only through its own child handles.
  - The same goes for `net:tabs` and `net:restart` (and `net:perf`, whose rows are `[perf]` lines for the M1).
    Eleven rows have a `[cpu]` line that names one of them: V-EXP-003, V-DES-037, V-NET-007, V-NET-013,
    V-NET-023, V-NET-028, V-NET-037, V-NET-038, V-NET-039, V-OPS-004 and V-OPS-009. A twelfth, V-NET-066, runs
    them all in one combined command.
  - **A correction to my own runs.** `tools/load/trace.mjs`, the cold visit in my baseline (12-07 and 12-08
    reports), also starts its own headless Chrome. It does so the same way as `tools/chrome.mjs` (a temporary
    profile, its own port, kills only its own child), but not through it, and I missed that. The cold-visit
    numbers stand as measurements. I don't run it again until the owners answer.
  - Two more launchers outside `tools/chrome.mjs`, for the record: `tools/perf/verify-perf.mjs` (a visible window,
    for Rithvik's M1 runs) and `packages/saltline/test/net/check-tabs.mjs` (nothing runs it).
  - I follow the rule as written until the owners answer (`QUESTIONS.md`). Both rows fail on code gaps before any
    run, so a run would not change either score today.

### Re-check: V-GAME-020 (random VERIFIED pick over all 10 while dev is idle; CPU only)

- **Why this check.** At 00:24 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report. A random
  draw (`crypto.randomInt`) over all 10 VERIFIED requirements picked V-GAME-020 (hit volumes and headshots). Its last
  re-check was on 12-08 at 15:48, on the same sha (12-08 report).
- **Results, the same as on 12-08:**
  - `.agyfleet/verifier-tools/vgame020-probe.mjs`: 28/28 checks pass, rc 0, and the output is byte-identical to the
    12-08 run. Rays through the head centre from every side and range register HEAD for exactly 57.2, the volume
    edges are exact, and 400 cosmetic descriptors leave the volumes unchanged.
  - `npx vitest run packages/sim/test/saltline/vision-movement.test.ts packages/saltline/test/net/hit-volumes.test.ts`:
    27/27 (21 + 6).
  - Logs: `.agyfleet/verifier-data/8782b502/vgame020-probe-t22.txt` and `vgame020-vitest-t22.txt` (branch
    `agy/ft-verifier-atharv`).
- **Verdict: V-GAME-020 stays VERIFIED.** It has no dependencies. Line 2 still passes only by construction: body
  presets (V-ID-015) and selfie heads (V-ID-012) are still OPEN, so it needs a re-check when either lands.

### Requirements

- No score changes. V-NET-023 and V-NET-028 stay OPEN (see above), and V-GAME-020 stays VERIFIED (re-check above).
  Still 10 VERIFIED: V-DONE-008, V-GAME-002, V-GAME-005, V-GAME-007, V-GAME-008, V-GAME-016, V-GAME-020, V-GAME-021,
  V-NET-018 and V-NET-019.
- **Waiting for the M1:** none. **Awaiting owner play-test:** the [human] line of V-DONE-002.

### Regressions

None. dev has not changed since the 12-08 report, whose High Power baseline and default-limit re-run hold. Today's
checks read code and re-ran the V-GAME-020 probe and tests (CPU only).

### Gaps and owner asks (new today; the earlier ones are in the 12-08 report and still stand)

- **Owners, Chrome launchers:** may the verifiers run `pnpm net:checks`, `net:tabs`, `net:restart` and
  `tools/load/trace.mjs` as they are, or should a task first move their Chrome launch onto `tools/chrome.mjs`?
  Asked in `QUESTIONS.md`. Until then, the twelve rows above can't be verified on either verifier Mac, and my
  baseline skips the cold visit.
- **Planner, V-NET-023 (P0, no task):** `pnpm net:checks lag` needs a loss option (and so do `?lag=` and lagsim),
  and the check must fail on any snap. The transport is a reliable stream (lagsim keeps frame order), so loss would
  show up as a late frame that holds back the frames behind it. How to model that is your call.
- **Planner, V-NET-028 (P0, T-0054):** see the T-0054 note above. The quality flag and V-UI-020 (T-0049) have to
  agree on the thresholds: over 250 ms RTT, over 5% loss, or a snapshot gap over 250 ms.
