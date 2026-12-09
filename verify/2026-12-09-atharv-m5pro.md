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

### OPEN rows checked while dev is idle: V-NET-006, -012, -040, -050, -051 and V-MAP-165: not scored

- **Why these.** At 00:36 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report. These are
  P0/P1 rows with a `[cpu]` line that no task names (T-0024 names V-NET-001/002/004/005, T-0027 names
  V-NET-014/022/025). V-NET-040 and V-NET-051 can run headless on the production server code, so I ran them.
- **Tool:** `.agyfleet/verifier-tools/vnet-server-probe.mjs` (branch `agy/ft-verifier-atharv`). It imports the
  server code of a dev checkout (`room.ts`, `rooms.ts`, `connection.ts`, `lagcomp.ts`, the bots and the campus
  collision world) and steps it on a fake clock in Node 24. Nothing listens on a socket or talks to a live server.
  - Run: `node --experimental-transform-types --no-warnings vnet-server-probe.mjs <checkout> all` (6 s).
  - Output: `.agyfleet/verifier-data/8782b502/vnet-server-probe.txt`. A second run gave the same output.
- **V-NET-051, lag-switch limits** (P1). The line: "A test that holds a client's commands for 1.5 s and releases
  them gets no rewound hits from the released shots." **Fails.**
  - Setup: an ffa room on the campus collision world with no bots. Shooter A and target B stand 10.00 m apart in
    the open, in line of sight. B stands still at P0; A aims at P0 and holds attack (slot 0: 720 rpm, 26 damage).
    A sends a command every tick with `viewTick` = tick − 6 (others drawn 100 ms behind). The probe holds A's
    commands for 90 ticks (1.5 s), then releases them all with the release tick's own command. From the release
    tick, B sprints sideways while A keeps sending on time.
  - The probe tests every attack twice: against the poses the room tested (`LagComp.rewind` with the command's
    `viewTick`, as `Room.resolveAttacks` does) and against the current poses.
  - **Through the real `Connection` into the real `Rooms`:** the connection passed the oldest 30 of the 91 frames
    (frame bucket `FRAME_BURST` 30) and dropped 61, all counted `afterGap`. No socket was closed. The 30 commands
    gave 7 shots, each stepped 90 ticks after it was made, and all 7 were rewound the full 21 ticks (350 ms).
    **6 hit, for 156 damage, and 4 of those miss the current poses:** B was 0.43, 0.94, 1.48 and 2.01 m from P0
    by then. B's health matched the probe on every tick.
  - **Handed straight to `Room.commands`:** the same 7 shots, 6 hits and 4 rewound-only hits. Here the room queue
    kept the newest 32 commands (`COMMAND_QUEUE_LENGTH`, `room.ts:524-528`) and dropped 59.
  - **Control without the hold:** 19 shots, rewound 7 ticks (117 ms); 17 hits, none rewound-only.
  - **The burst also leaves a backlog.** Afterwards A's on-time commands wait 29 ticks (connection) or 31 ticks
    (room) in the queue, for the rest of the run. The room steps one command per tick (`room.ts:738-766`) and one
    arrives per tick, so the backlog never drains. All 14 later shots were also rewound the full 350 ms; they hit
    nothing only because B had moved away.
  - **Causes:** `LagComp.clampView` (`lagcomp.ts:119-130`) treats a view older than 21 ticks as 21 ticks old and
    keeps the command. The test "treats view ticks older than 350 ms as 350 ms old" (`lagcomp.test.ts`) pins that,
    the opposite of "Commands older than the 350 ms rewind cap are discarded". Nothing detects a gap followed by a
    burst: `DROP_GAP_MS` (250 ms) in `connection.ts` only labels drops in the metrics.
- **V-NET-040, away and idle players** (P1). The line: "A server fast-clock test checks that a client with no
  input for 120 s of match time gets code 4006, while a client idle only during warm-up and scoreboard does not."
  **Fails on the first half.**
  - Setup: the real `Rooms` with the real timeout (`AWAY_TIMEOUT_MS`, 120 s) and match rules (warm-up 15 s, live
    600 s, scoreboard 10 s). One ffa room with five humans, stepped for 770 s of fake clock, into the second match.
  - Steady (moves every tick): never removed.
  - **Empty (an empty command every tick, like a visible tab nobody touches): never removed. This fails the line.**
  - Silent (nothing after the join): 4006 at 120.00 s, of which 105 s live.
  - Late (moves until the first scoreboard, then nothing): 4006 at 735.02 s, 120 s after its last input, of which
    95 s live.
  - Breaks (moves; nothing in the first scoreboard and the next warm-up; then moves again): never removed. It
    passes only because a scoreboard and a warm-up add up to 25 s, under the timeout.
  - **Cause:** one wall-clock timer per seat. Any command batch resets it (`rooms.ts:252-257`), and `housekeep`
    checks it in every phase (`rooms.ts:844-858`). The client sends a command every tick while joined and not away
    (`packages/netcode/src/client.ts:9`) and sends `away` only when the tab is hidden (`online.js:988-1003`). So a
    visible tab nobody touches is never removed. The tests cover only no traffic and `away` (`rooms.test.ts:536-571`).
  - Silent and Late show that warm-up and scoreboard count towards the no-traffic timer. The text doesn't say
    whether "does not count" applies to that timer too. Not checked: the Rejoin button on the 4006 card (client).
- **V-NET-050, action validation** (P0). The line: "`pnpm net:abuse` cases cover firing beyond the fire rate,
  firing with an empty magazine, an instant reload and interacting from 50 m. Each is rejected and counted."
  **Fails (not built).**
  - `tools/net/abuse.mjs --list` has 30 cases. Only `fire-rate` covers one of the four, and it checks that the
    rounds spent stay within the rpm (`abuse.mjs:1684`), not that commands are rejected and counted.
  - No case covers an empty magazine, an instant reload or a 50 m interaction, and nothing counts rejected
    commands per player. The sim has no interact button (`Btn`, `packages/sim/src/saltline/types.ts:21`).
  - T-0027 (in review, `492ae483`) adds `sanitizeCommand` and a server-wide counter of malformed commands. It
    counts neither limit breaks nor per player, and it leaves `clampView` as it is.
- **V-NET-006, public room list** (P1). The line: "A server test with 3 public and 2 private rooms checks that the
  list endpoint returns exactly the 3 public rooms with correct counts and phases." **Fails (not built).** The
  server's HTTP side serves only `/healthz` and `/metrics` (`server.ts:379-401`), and the protocol has no list
  message. `Rooms.describe()` already has the counts and phases, for `/metrics`.
- **V-NET-012, private room host** (P1). The line wants host-only messages refused from a non-host, the host passed
  to the earliest joiner when the host disconnects, and a locked room refusing a join by code. **Fails (not
  built):** `packages/server/src` and `packages/shared/src/net` have no host, lock or kick.
- **V-MAP-165, named performance poses** (P0). The line: "`tools/alt-world-perf.mjs` (or its successor) lists the
  poses and validates that each is inside play bounds." **Fails.**
  - Neither `alt-world-perf.mjs` (8 default poses out of the 58 in `tools/alt-world-poses.json`) nor
    `tools/pose-budget.mjs` (12 hotspot poses) checks play bounds.
  - Neither list has the Purdue Mall from Hovde, the CoRec fields, Discovery Park, the airport tower cab, an
    aerial 300 m above the Bell Tower, or the district 400 m poses (`ra-sw-far`, `fpc-far` and so on, which live
    in the district pose files).
- **Server tests on `8782b502`:** `npx vitest run` on `rooms`, `lagcomp`, `room` and `connection` in
  `packages/server/test/`: 182/182 pass (`server-vitest.txt`, same folder). None tests a burst after a gap, the
  discard of a stale command, or a client that sends commands with no input.

### Requirements

- No score changes. V-NET-023, V-NET-028, V-NET-006, V-NET-012, V-NET-040, V-NET-050, V-NET-051 and V-MAP-165
  stay OPEN (see above), and V-GAME-020 stays VERIFIED (re-check above). Still 10 VERIFIED: V-DONE-008,
  V-GAME-002, V-GAME-005, V-GAME-007, V-GAME-008, V-GAME-016, V-GAME-020, V-GAME-021, V-NET-018 and V-NET-019.
- **Waiting for the M1:** none. **Awaiting owner play-test:** the [human] line of V-DONE-002.

### Regressions

None. dev has not changed since the 12-08 report, whose High Power baseline and default-limit re-run hold. Today's
checks read code, re-ran the V-GAME-020 probe and tests, and ran the server probe and tests (CPU only).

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
- **Planner, V-NET-051 (P1, no task).** Four parts, all needed together:
  - Discard a command whose view is more than 21 ticks old when it is stepped, instead of clamping its view in
    `LagComp.clampView`. The lagcomp test that pins the clamp has to change.
  - After a gap of more than 1 s with no commands from a seat, test the shots of the burst that ends it against
    the current poses.
  - Trim a seat's queue after a burst so its later commands are on time again. Otherwise, with the discard alone,
    a seat left 29-31 ticks behind would lose every later command.
  - A server test that holds a client's commands for 1.5 s, releases them, and finds no rewound hits from them.
    `duel()` in the probe does this through `Room` and through `Connection`.
- **Planner, V-NET-040 (P1, no task).** A per-seat input timer that a command with no movement, no buttons and no
  look change doesn't reset, counting live-phase time only. Then a fast-clock test with the Empty and Breaks
  clients above. Whether the no-traffic timer should also skip warm-up and scoreboard is a question for the owners
  if it matters; today it counts them.
- **Planner, V-NET-050 (P0, no task).** `net:abuse` cases for an empty magazine, an instant reload and a 50 m
  interaction, with a per-player count of rejected commands that the cases (and `fire-rate`) read. The 50 m case
  needs interactables online first (V-NET-046): the sim has no interact button.
- **Planner, V-NET-006 and V-NET-012 (P1, no task):** neither is built. V-NET-006 needs a list endpoint for public
  rooms and the 3-public/2-private server test (T-0024 doesn't cover it). V-NET-012 needs a host in `rooms.ts`,
  host-only messages (lock, kick, settings between matches, start early), the handover and the protocol test.
- **Planner, V-MAP-165 (P0, no task).** One named list of at least 20 poses with the views the requirement names,
  for example `pose-budget.mjs`'s 12 plus the district 400 m poses. Add a check of each against the play bounds:
  zone bounds plus the north lobes (`packages/saltline/src/campus/hifi/index.js:140`).
