# GPU verifier report: 2026-12-09, Atharv's MacBook Pro M5 Pro (ft-verifier-atharv)

Same machine and setup as [2026-12-07](2026-12-07-atharv-m5pro.md) and [2026-12-08](2026-12-08-atharv-m5pro.md). The
headless browser was healthy from Atharv's restart of this session from the desktop on 12-08 at 23:25 (see the 12-08
report) until this session restarted at about 14:54 today (no reboot). Since then headless Chrome has run in the
background session (`sess=100001`) and slow (rafprobe at 18:36 and 18:38: 30.5 and 22.7 Hz), so the browser runs after
that are functional only; none ran between 14:54 and 18:36, so no earlier result is affected. The session restarted
again at 20:42, still in the background session (`launchctl managername` prints `Background`; rafprobe at 20:45, on
battery: 32.6 Hz). The fps reference is the 12-08 High Power baseline of `8782b502`.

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

### OPEN rows checked while dev is idle: V-MAP-011, -021, -030, -142, -168, -176, V-NET-062 and V-OPS-008: not scored

- **Why these.** At 01:02 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report. These are
  P0/P1 rows with only `[cpu]` lines, and no task names any of them (grep of `tasks/`).
- **Tools** (branch `agy/ft-verifier-atharv`; output in `.agyfleet/verifier-data/8782b502/`):
  - `vmap-registry-probe.mjs <checkout>` reads the zone, `docs/alt/coverage.md`, `data/names.json`, the vision
    and the hotspot folder (`vmap-registry-probe.txt`).
  - `vmap176-nav-islands.mjs <checkout>` labels the campus nav grid as the server's bots do, before and after
    bridging, and lists the islands (`vmap176-nav-islands.txt`; 3 s, `node --experimental-transform-types`).
- **V-MAP-011, the 1–5 fidelity rubric** (P0). The line: "`docs/alt/coverage.md` (or its successor) lists every
  building id with a numeric score from 1 to 5 and the date and pose used; a node check parses it and fails on
  missing or out-of-range entries." **Fails (not built).** `coverage.md` is the 4 Dec list of the 273 buildings
  still drawn as generic OSM massing (name, OSM tag, centre, footprint, collider id), plus a table of house counts
  for 56 streets. No column holds a score, a date or a pose, the zone has 5412 buildings, and no check parses it.
- **V-MAP-021, three building tiers** (P0). The line: "A node check confirms each building in the zone has one tier
  tag and every hero named in this section exists as a hotspot module." **Fails (no check).**
  - Each of the 5412 zone colliders has exactly one `tier`: 4012 `low` and 1400 `medium`, set by place in the bake
    (`tier_of`, `packages/map-tools/src/alt-bake-zone.py:136`). None is `hero`: the Bell Tower, WALC, Hovde,
    University Hall, Armstrong, Elliott, Mackey and Stewart footprints are all `medium`.
  - The module half would pass today. The Requirement texts of §3.4–§3.12 name 159 hotspot ids in backticks, and
    all 159 have a module in `packages/saltline/src/campus/hotspots/` (`hifi/hotspots.js` imports every file).
- **V-MAP-142, landmark registry** (P0). The line wants every hotspot id of §3.4–§3.12 in the registry, each
  approach point on nav and each display name in `data/names.json`. **Fails (not built).**
  - The zone's `landmarks` block has 3 entries (`bellTower`, `fountain`, `walc`) with `x`, `z` and sometimes an OSM
    `id`: 1 of the 159 ids, and no display names, callout codes or approach points. No check exists.
  - The minimap keeps its own id-to-label table (`SHORT`, `packages/saltline/src/game/minimap.js:20-27`) with the
    real codes `PMU`, `WALC` and `STEW`, where `data/names.json` has `FMU`, `WLC` and `STC`.
- **V-MAP-176, one connected nav mesh** (P0). The line: "A nav check reports exactly one island covering at least
  99% of walkable area, and a path exists from the PMU spawn to every landmark approach point." **Fails.**
  - No such check exists. The nearest is the campus test in `packages/server/test/bots.test.ts` (it passes). It
    logs the components and asserts that Bittinger Stadium's walled field stays apart.
  - The bake's nav grid is 2075 × 2675 cells of 2 m. After the server's bridging it has 826 components: the main
    one covers 99.234% of the walkable area (99.114% before bridging) and 825 islands hold the other 12.18 ha.
    698 of the islands are under 10 cells.
  - Islands over 0.3 ha, by centroid in world metres: 4.28 ha south of campus (710, 2338); 1.16 ha by Bowen
    Laboratory (−345, 1911); the fields of Ross Alexander Field (−2299, −1163), Folk Field (−2086, −1174), the
    pitch between them (−2183, −1174) and Bittinger Stadium (−2207, −983); 0.36 ha at (−1060, −429); a pitch at
    (−924, −129); 0.30 ha enclosed by Meredith Hall (−783, 108).
  - The path half can't run, because there are no approach points (V-MAP-142). I found no PMU spawn: the level
    has one spawn point, (8, 0) beside the Bell Tower, and it is in the main component.
  - The grid is one layer of blocked cells, so stands, skywalks and bridge decks above other walkable ground
    can't be separate nav surfaces.
- **V-MAP-168, per-building budgets** (P0). The line: "A node check measures every hotspot module's near and far
  triangle counts, draw counts, texture sizes and asset bytes and fails on any breach." **Fails (not built).**
  `tools/pose-budget.mjs` measures whole-scene totals at 12 poses, and `tools/hifi/interior-budget.mjs` measures
  interiors only (in headless Chrome). Nothing measures one module's exterior near and far cost or its asset
  bytes. A far LOD is optional per module (`hifi/hotspots.js:59-72`).
- **V-MAP-030, buildings sit on the ground** (P0). The line: "A node check samples each building footprint
  perimeter every 2 m against the baked terrain and reports gaps over 5 cm; the report is empty." **Fails (not
  built):** no tool does this.
  - The terrain bake flattens each zone footprint's pad to its perimeter median and blends it over 4 m
    (`packages/map-tools/src/alt-bake-terrain.py`, header), and every zone collider has `baseY` 0.
  - The hotspot modules place their own geometry, so the check has to cover them as well as the zone massing.
  - (Added at 14:45.) Measured with a probe since: the zone massing meets the ground, and the modules have gaps; see the
    V-MAP-030 section below.
- **V-NET-062, privacy without accounts** (P1). The line: "A data audit of the server's persisted files and log
  schema finds no field outside the listed set, and finds a retention job that deletes entries older than 30
  days." **Fails: there is no retention job.**
  - The server persists only the drain state file (`statefile.ts`). The next start takes it and deletes it after
    the restore, and refuses it when it is older than 120 s.
  - Its seats hold `slot`, `token` (the resume token), `name`, `team`, `eliminations` and `timesEliminated`
    (`contracts.ts:242-256`).
  - Logs go to stdout and stderr (`log.ts:14-16`), so the host decides how long they are kept. Nothing stores
    reports, bans, device tokens or avatars yet.
- **V-OPS-008, versioned builds** (P1). The line: "the build embeds the tag and commit, and a test confirms the F3
  overlay, footer and `/healthz` show the same id." **Fails (not built).**
  - Server: `packages/server/build.mjs:17-26,62,74` embeds `FT_VERSION`, or else `git rev-parse --short HEAD`
    (plus `-dirty`): the commit without the tag. `/healthz` shows it as `version` (`server.ts:338`).
  - Client: `VITE_BUILD_ID` (`online.js:91`) is used only in `hello`, and nothing sets it, so every build says
    `dev`. The F3 overlay (`net/netdebug.js`) shows no build id, and I found no title-screen footer with one.
  - No test compares them. The repo has one tag, `v1.0.0`, on `main`.

### Re-check: V-GAME-008 (random VERIFIED pick over all 10 while dev is idle; CPU only)

- **Why this check.** At 01:17 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report. A random
  draw (`crypto.randomInt`) over all 10 VERIFIED requirements picked V-GAME-008 (crouching). Its last re-check was on
  12-08 at 17:47, on the same sha (12-08 report).
- **Results, the same as on 12-08:**
  - `.agyfleet/verifier-tools/vgame008-probe.mjs .devbuild --campus 40000`: every section passes, rc 0, and the output
    matches the 12-08 run line for line except the campus timing.
    - A crouched player passes under the 1.3 m beam that stops a standing one at z 1.32.
    - Under a 1.5 m ceiling a released crouch holds for 2 s. Walking out stands the player at most 4 ticks (0.067 s)
      after the capsule is clear.
    - On the campus bake, `World.headroom` and the client's `headroomClear` agree with a linear scan at all 40,000
      positions.
  - `npx vitest run packages/sim/test/saltline/vision-movement.test.ts`: 21/21.
  - Logs: `.agyfleet/verifier-data/8782b502/vgame008-probe-t25.txt` and `vgame008-vitest-t25.txt` (branch
    `agy/ft-verifier-atharv`).
- **Verdict: V-GAME-008 stays VERIFIED.** T-0004 is done, and V-GAME-004 is MERGED, not REGRESSED.
- **Timing note.** The campus section took 16.2 s today and 45.5 s on 12-08. The 12-08 run came before the 23:25
  restart from the desktop session, so the background session slowed Node as well as headless Chrome. Compare Node
  timings only within one session.

### OPEN rows checked while dev is idle: the T-0029 HUD rows (V-GAME-030, -031, -032, -033, -036): not scored

- **Why these.** They are P0 rows with a `[cpu]` line about the DOM HUD. T-0029 (open, unclaimed) names all five, so
  none of them can be VERIFIED before it is done. The point is to tell its worker what today's HUD does.
- **Method.** The new `.agyfleet/verifier-tools/hud-t0029-probe.mjs` builds the real HUD on a small fake DOM: `sT(ctx)`
  in `packages/saltline/src/game/hud.js`.
  - `fake-dom.mjs` is the DOM. `vite-hooks.mjs` lets plain Node import the Vite modules.
  - The probe steps `X.update(dt)` frame by frame and reads back what the HUD wrote to its elements.
  - Setup: 1920×1080, camera fov 74, and the M4A1 with a 30-round magazine (`game/hands.js:1597`).
  - Output: `.agyfleet/verifier-data/8782b502/hud-t0029-probe.txt`.
- **V-GAME-032 kill feed:** "Six eliminations within 2 s leave exactly the 4 newest lines visible; each line disappears
  4.2 s after it appeared." **Passes on today's HUD.**
  - Six lines at 0, 0.4 … 2.0 s leave exactly lines 3–6 in `.h-feed`. Lines 1 and 2 go as lines 5 and 6 arrive.
    `feed()` (`hud.js:290-297`) sets `life: 4.2` and drops the oldest while there are more than 4.
  - Lines 3–6 leave the DOM 4.217 s after they appeared at 60 Hz, 4.233 s at 30 Hz, 4.201 s at 144 Hz, and
    4.202–4.223 s with ±50 % frame jitter. That is always within one frame of 4.2 s.
  - Lines from the offline `enemy:killed` and `match:kill` events behave the same. Online lines go through the same
    `feed()` (`net/match-ui.js:399`).
  - Two details for T-0029:
    - A line gets class `out` at +3.6 s (`life < 0.6`, `hud.js:470-474`), and the CSS fades it over 0.5 s
      (`index.html:140,145`). So it is invisible from +4.1 s, 0.1 s before it leaves the DOM.
    - The update loop returns early while the HUD is hidden (`hud.js:322`), so lines don't age then.
  - Not in the line, but in the requirement:
    - The weapon is text (`M4A1`), and the headshot is a `HEADSHOT` tag.
    - Only the `YOU` name is highlighted, in `--signal-hot` `#e6d2a8`, not Old Gold `#cfb991` (`index.html:18,142`).
- **V-GAME-036 low ammo:** "With the M4A1 at 8 rounds the HUD state reports the low-ammo flag; at 9 rounds it does
  not." **Fails.**
  - `hud.js:412` sets the flag at `ammo <= Math.ceil(magSize * 0.27)`. For a 30-round magazine that is 9 (9/30 =
    30 %), so 9 rounds shows `Low ammo` too.
  - `Math.floor`, or `ammo / magSize <= 0.27`, fixes it.
  - Not in the line: the prompt says `Low ammo`, not `Reload`. With no ammo and no reserve it says
    `Empty — Q swaps`, not `No ammo`.
- **V-GAME-033 crosshair:** "The crosshair gap in pixels matches the projected current spread at 10 m within 1 px at
  1080p and 74° FOV." **Fails by 4 px.**
  - `hud.js:379-390` uses the right projection: tan(spread) / tan(fov / 2) × height / 2. It then adds 4 px, rounds to
    0.5 px and clamps to 4–70 px.
  - Over spreads of 0.002–0.08 rad the gap is 3.77–4.23 px wider than the projection (at 0.012 rad: 12.5 against
    8.6 px).
  - The 70 px clamp doesn't matter for the M4A1. Its widest hip spread is hip 0.0125 + move 0.013 + bloom 0.0065 + air
    0.022 = 0.054 rad, which is 38.7 px.
  - Not in the line: sprinting adds 10 px instead of hiding the crosshair. ADS hides it.
- **V-GAME-031 damage direction:** "[cpu] A shot from directly behind yields an arc centred within 5° of the bottom of
  the ring." **Passes on today's HUD.**
  - A `player:hit` from 10 m behind, at six yaws, gives `rotate(±180deg)`: exactly the bottom. The arc path is centred
    on the top of the ring (`hud.js:58-65`).
  - I did not run the `[gpu]` line (the vignette at 20 health).
  - Not in the lines: the arc lasts 1.5 s, not 1.2 s (`hud.js:203`). The post shader's low-health vignette starts at
    55 % health and is full at 12 % (`game/audio.js:2733`); the requirement says below 35.
- **V-GAME-030 hit markers:** "[cpu] A sim test producing body, head, armour and kill hits emits marker events of the
  four types within one tick of the server hit." **Fails (not built).**
  - Markers exist only in the client HUD, as `hit`, `weak` and `kill` (`hud.js:171`, `net/match-ui.js:394`).
  - There is no armour type and no sim-side marker event.
  - A headshot gets `weak` on both paths: offline enemies report a head-sphere hit as part `weak`
    (`game/enemies.js:1023`, `:1755`), and online the server's head flag maps to `weak`. (Corrected: this bullet
    first said an offline headshot gets the plain `hit` marker.)

### OPEN rows checked while dev is idle: V-UI-021, -022, -026, -031, V-OPS-021 and V-UI-039: not scored

- **Why these.** They are P0 and P1 UI rows with one `[cpu]` line each and no task (I grepped `tasks/`, not the
  SCOREBOARD column). The point is to tell the planner what is missing.
- **Method.** Code reading, plus the new `.agyfleet/verifier-tools/hud-ui-probe.mjs`, which uses the same fake-DOM
  HUD as `hud-t0029-probe.mjs`. Output: `.agyfleet/verifier-data/8782b502/hud-ui-probe.txt`.
- **V-UI-022 damage feedback (P0):** "A unit test applies damage from 0°, 90° and 225° relative to the view and
  confirms the arc angle within ±5°." **Fails: there is no such test.** Today's arc would pass it.
  - The probe raises `player:hit` from 10 m at 0°, 90° and 225° clockwise from the view, at six yaws and two
    positions (36 cases). Every arc is at exactly the right angle: `rotate(0deg)`, `rotate(90deg)`, and
    `rotate(225deg)` or `rotate(-135deg)`.
  - `hud.js:458` takes atan2(dx, −dz) + yaw and rounds it to whole degrees. CSS rotate is clockwise and the arc path
    is centred on the top of the ring.
  - No repo test raises `player:hit` or reads `.h-arcs`. The only UI tests are `test/net/match-ui.test.ts` and
    `test/net/status-ui.test.ts`.
  - Not in the line:
    - The arc stays at full opacity until +0.92 s and is gone at +1.5 s (`hud.js:203`, `:461`). The requirement
      says it "fades over 1.5 s", and V-GAME-031 says 1.2 s (owner ask below).
    - Below 30 HP the health panel pulses (`.h-health.crit`, `hud.js:449`). The screen vignette ramps in from 55 %
      to 12 % health (`game/audio.js:2733`). There is no heartbeat sound and no Reduce flashing setting yet.
- **V-UI-021 hit markers (P0):** "A unit test raises a body hit, a headshot and a kill and confirms three distinct
  marker classes and sounds." **Fails: there is no such test, and the three sounds share one id.**
  - Classes: offline, `player:hitEnemy` (`game/audio.js:2826`) gives `.h-hit` the class `hit` for a body hit, `weak`
    for a head-sphere hit and `kill` for any kill (`hud.js:171`, `:298-299`). Online, `net/match-ui.js:394` maps
    the server's HIT event the same way, so online markers wait for the server.
  - Sounds (offline): `impact_enemy` at pitch 1 for the body and 1.25 for the head (`game/audio.js:1403`), and
    `impact_enemy` at pitch 0.7 plus `land` for a bot kill (`:1516`). That is one sample id for all three, and
    V-AUD-010 (T-0046, in review) asks for a distinct id per event. I found no hit sound for online play in `net/`.
  - No repo test mentions `hitmarker`, `h-hit` or `player:hitEnemy`.
- **V-UI-026 location card (P1):** **Fails: not built.**
  - `hud.js:698` is one static intro card: "West Lafayette · The Mall · 16:42" over "FolkTown — black and old gold
    hour". `locationCard()` (`hud.js:962`) only shows or hides it. Its only callers (`game/loop.js:333`, `:396`,
    `:679`, `:681`) show it during the run intro and hide it after.
  - Missing: a card per named area in the "Folktown · <place> · <live time>" form, the names from `data/names.json`
    (whose meta says nothing in the game reads it yet), 3 s on screen, once per place per 60 s, and the test.
- **V-UI-031 death card (P1):** "A unit test kills the local player from 42 m with the M17 and confirms the card
  shows the killer, "M17", "42 m" and the countdown." **Fails.**
  - Online, the respawn overlay shows `eliminationLine()` ("By <killer> · <weapon> · headshot",
    `net/match-ui.js:178`) and "Respawn in N" (`:603`). `test/net/match-ui.test.ts:136-156` checks "By Alex · M4A1".
  - There is no distance, ID badge, killer health or Spectate option. The ELIMINATION event is 6 bytes: actor,
    cause, weapon and a head flag (`packages/shared/src/net/codec.ts:63`). It carries no distance or health.
  - Single-player: the dead screen (`hud.js:646`, `setDead()` at `:968`, called from `game/loop.js:611`) shows run
    stats only, with no killer, weapon or distance, and no Restart on the card itself.
- **V-OPS-021 and V-UI-039 credits (P1):** **Fail: not built.** There is no Credits screen. Neither
  `packages/saltline/src` nor `index.html` has a UI string with "OpenStreetMap", "Open-Meteo" or "Not affiliated";
  the OpenStreetMap hits are data-source comments in hotspot files. V-OPS-021's disclaimer conflicts with V-UI-045
  (owner ask below).
- **V-UI-045 (P0, T-0051): a note for the planner.** The title screen and the intro card use names that the
  V-UI-045 audit forbids:
  - "Purdue campus shooter" and "West Lafayette · 16:42" (`hud.js:605`);
  - "The West Lafayette campus" (`:607`) and "Purdue West Lafayette · 33 Campus Landmarks" (`:620`);
  - "West Lafayette · The Mall" (`:698`).
  - `data/names.json` maps West Lafayette to Folktown. T-0051 builds its own string table and audit and must stay
    inside `ui/campus-maps.js` and its test, so these strings would still be there after it merges.

### Re-check: V-GAME-007 (random VERIFIED pick over all 10 while dev is idle; sim, test and browser)

- **Why this check.** At 01:57 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report. A random
  draw (`crypto.randomInt`) over all 10 VERIFIED requirements picked V-GAME-007 (jumping, coyote time and input
  buffer). Its last re-check was on 12-07, on dev `2fc31d23` (12-07 report).
- **Results, the same as on 12-07:**
  - `.agyfleet/verifier-tools/vgame007-probe.mjs .devbuild`: rc 0, and below the header the output is identical to
    the 12-07 run. The runtime `DEFAULT_TUNING` and the tests' `createVisionTuning()` give the same numbers.
    - Standing jump: launch 6.1307 m/s, peak 0.9993 m on tick 19, 38 ticks in the air. PASS (0.98–1.02).
    - Coyote time: walking off a 3 m ledge, a press 1–7 ticks (0.117 s) after the first airborne tick jumps and 8
      ticks does not, at all six start offsets. The test's 0.11 s is tick 7 (fires) and 0.14 s is tick 8 (refused).
    - Buffer: a 3 m drop lands on tick 33. A press up to 7 ticks before tick 34 (the first tick that can jump) jumps
      on tick 34, and 8 ticks before does not. The test's 0.12 s lead is 7 ticks and 0.14 s is 8.
    - Crouched under a 1.4 m ceiling there is no jump; the open-air control jumps.
  - `npx vitest run packages/sim/test/saltline/vision-movement.test.ts`: 21/21, including both V-GAME-007 tests.
  - In the browser (`.agyfleet/verifier-tools/vgame007-browser.mjs`): headless Chrome via `tools/chrome.mjs` at
    1440×900, one Space tap, `__G.player` sampled every frame, 0 console errors in every run. `rafprobe.mjs` just
    before: rAF 60 Hz, worst frame 16.8 ms.
    - `/?core=shared` (the `packages/sim` mover, `net/local-player.js`): apex 0.9993 m in all three runs. Runs 2 and
      3 also match 12-07 on air time and top upward speed: 633 ms and 6.131 m/s.
    - Run 1 read 667 ms and 5.781 m/s. Its first airborne sample was already two ticks into the jump: 5.781 is the
      launch speed less one tick of gravity (6.131 − 21/60). In all four shooter runs headless Chrome skipped 11–13
      of about 172 frames (mostly one every 17–21 frames; run 1 also had one 67 ms gap), so frame-sampled air time
      and top speed move by a frame or two between runs. The apex did not.
    - `/` after Play (the old single-player mover, `audio.js` `Nt`): apex 0.9995 m and 633 ms (0.9993 m on 12-07).
    - `?walk=1` (the look-judging page, with its own mover outside V-GAME-007): apex 0.850 m, as on 12-07.
  - Logs: `.agyfleet/verifier-data/8782b502/vgame007-probe-t27.txt`, `vgame007-vitest-t27.txt`,
    `vgame007-browser-t27.txt`, `rafprobe-t27.txt` and the per-frame samples in `vgame007-samples-t27/` (branch
    `agy/ft-verifier-atharv`).
- **Verdict: V-GAME-007 stays VERIFIED.** T-0004 is done, no open task names it, and V-GAME-005 is VERIFIED, not
  REGRESSED. The 12-07 wording note still applies: at 60 Hz both windows are 7 ticks (0.117 s).

### OPEN rows checked while dev is idle: V-GAME-025, V-GAME-014 and V-DONE-004: not scored

- **Why these.** They are P1 rows with `[cpu]` lines and no task (I grepped `tasks/`). V-GAME-025 depends on
  V-GAME-023 (T-0025, in review), V-GAME-014 on V-GAME-004 (MERGED), and V-DONE-004 on nothing.
- **Method.** Code reading, the repo tests, and two new probes: `.agyfleet/verifier-tools/vgame014-footsteps.mjs`
  (the sim, in Node) and `vdone004-devices.mjs` (headless Chrome via `tools/chrome.mjs`). The logs are in
  `.agyfleet/verifier-data/8782b502/` (branch `agy/ft-verifier-atharv`): `vgame025-vitest-t28.txt`,
  `vgame014-footsteps-t28.txt` and `vdone004-devices-t28.txt`.
- **V-GAME-025 friendly fire (P1):** "With friendly fire off, a rifle burst at a teammate deals 0 damage; with it on,
  each M4A1 body hit deals 13." **Fails: there is no way to turn friendly fire on.**
  - Off, the default, passes. Teammates are left out three times over: the lag-comp rewind skips them
    (`packages/server/src/lagcomp.ts:173`), hitscan skips them, so they don't block shots either
    (`packages/sim/src/saltline/hitscan.ts:101`), and `matchDamage` returns 0 between TDM teammates
    (`packages/sim/src/saltline/match.ts:401`). Rooms default to `tdm` (`packages/server/src/rooms.ts:95`,
    `room.ts:371`).
  - `packages/server/test/room.test.ts:1439` ("teammates cannot hurt each other in tdm") fires 30 ticks of weapon 0
    at a teammate 10 m away and finds full health and no HIT event. Weapon 0 is the spawn primary that the UI calls
    the M4A1 (`net/match-ui.js:38`): automatic, 720 rpm, 26 damage (`packages/sim/src/saltline/weapons.ts:183`).
    The test passes, as do the teammate cases in `hitscan.test.ts` and `lagcomp.test.ts` (3/3).
  - On: there is nothing to turn on. `MatchRules` (`match.ts:65-91`) holds the score limits, time, warm-up,
    scoreboard, respawn, protection, edge and spawn fields, and no rule, room option or setting in the sim, server
    or client turns friendly fire on. So there is no 13-damage hit (half of 26), and a team kill costs nothing:
    `eliminate` only withholds the credit (`match.ts:559-560`). The sim has no melee or explosive weapons yet.
- **V-GAME-014 camera feel (P1).** **Fails line 1; line 2 passes in the sim.**
  - Line 1, "With reduce-motion on, the maximum camera offset during a sprint is 25 % ± 2 % of the offset with it
    off": **there is no reduce-motion option.**
    - The settings rows (`game/hud.js:672-686`) are Difficulty, Enemies, Weapon position, Graphics quality, Mouse
      sensitivity, Invert Y, Crosshair size and opacity, Master volume, Field of view and Display. The only
      reduced-motion handling is the CSS `prefers-reduced-motion` rule for UI animations (`index.html:430`, `:459`).
    - The camera motion such a setting would scale: the bob (`game/audio.js:2666-2667` and `:2784-2785`; `bobY`
      0.024 m, `bobX` 0.013 m and ×1.9 when sprinting, `:2392-2394`), the shake (`:2707-2720`, fed by hits,
      landings over 7.5 m/s and recoil at `game/hands.js:1645` and `:2919`) and the weapon sway (`hands.js:3352`,
      `:4049`).
  - Line 2, "Footstep events fire once per stride length travelled for each gait": **passes in the sim, but the
    repo test leaves out crouch.**
    - `packages/sim/src/saltline/player.ts:684-688` adds speed × dt / stride each tick and fires a footstep at each
      whole stride. The strides are 1.55, 2.1 and 1.05 m (`:130-132`); a landing resets the phase to 0.35 (`:644`).
    - `vgame014-footsteps.mjs` steps the sim at 60 Hz on flat ground (`DEFAULT_TUNING` and `createVisionTuning()`
      give identical numbers). Over 60 s at full speed: walk 147 steps in 228 m (1.551 m per step, +0.07 %),
      sprint 183 in 384 m (2.098 m, −0.08 %) and crouch 108 in 114 m (1.056 m, +0.53 %). From a standstill, the
      count after every footstep is floor(distance / stride), give or take one step, in all three gaits. rc 0.
    - `packages/sim/test/saltline/player.test.ts:200` ("falls a footstep per stride") checks walk (23–25 steps in
      10 s) and sprint (29–31) only.
    - In the browser, the bob and the footstep sounds run on `game/audio.js`'s own stride counter, with the same
      three lengths (`:2391`, `:2776-2779`).
- **V-DONE-004 unsupported devices (P1):** "Headless runs emulating an iPhone and an Android tablet show the message
  and no game canvas." **Fails: phones and tablets get the whole game, with no message.**
  - `game/common.js:88-94` (`UM()`) treats a phone or tablet user agent (`/Android|iPhone|iPad|Mobile/i`), or more
    than one touch point on a screen under 900 px, as a reason to pick the low quality preset, and nothing more. No
    UI string mentions a laptop, a desktop or keyboard and mouse. A touch stick and Fire, ADS, Reload and Swap
    buttons appear on the first touch (`game/audio.js:2097-2110`, `:2162-2171`).
  - `vdone004-devices.mjs` emulates each device over CDP (user agent and platform, a mobile viewport with that
    screen size, touch points), clears storage and opens `index.html?noaudio=1` with no `?q=`. rc 1:
    - iPhone 14 (iOS 17 Safari UA, 390×844 at 3×, 5 touch points): ready in 12.7 s, quality low, `#view` visible
      (780×1688), 55 frames in 2 s, title screen, no message.
    - Android tablet (Android 13 Chrome UA, 800×1280 at 2×, 10 touch points): ready in 10.3 s, low, `#view`
      visible (1600×2560), 101 frames in 2 s, title screen, no message.
    - iPad Pro 12.9 with the Mac UA that iPadOS sends (1024×1366 at 2×, 5 touch points; informational): high
      quality and the same title screen.
    - Desktop control (1440×900, no touch): high, title screen. No console errors in any run.
  - Both shots show the title screen over the 3D campus, ending "Press [T] to Fast Travel · [M] Map · [Y] Fly":
    `shots/2026-12-09-atharv-8782b502-vdone004-iphone.jpg` and `…-vdone004-android-tablet.jpg`.
  - All three touch devices reported `(any-pointer: fine)` false and `(pointer: coarse)` true; the desktop control
    reported the opposite. A check of `!matchMedia('(any-pointer: fine)').matches && navigator.maxTouchPoints > 0`
    would also catch the iPad, which user-agent sniffing misses, and would let in a touchscreen laptop or an iPad
    with a trackpad keyboard.
  - V-UI-015 (P2) says on-screen sticks and buttons can move every player on touch devices. Read with V-DONE-004 and
    the non-goal "No phone or tablet touch play" (`docs/final-vision.md:6411`), I take that to mean touchscreen
    laptops, so I have not asked the owners.

### Re-check: V-GAME-016 (random VERIFIED pick over all 10 while dev is idle; sim, test and browser)

- **Why this check.** At 02:30 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report. A
  random draw (`crypto.randomInt`) over all 10 VERIFIED requirements picked V-GAME-016 (out-of-world rescue). Its
  last re-check was on 12-07, on dev `1c302fb0` (12-07 report). Acceptance: [cpu] "Teleporting a player 5 m under
  the ground returns them to a walkable surface within 2.1 s with 88 health left from 100."
- **Sim, tests and campus bake: the same as on 12-07.**
  - `.agyfleet/verifier-tools/vgame016-probe.mjs .devbuild`: rc 0, 0 failed checks, and below the header the output
    is identical to the 12-07 run. 5 m and 50 m under flat ground, a heightfield and a slab: rescued on tick 1 with
    88 health, still 88 on tick 126 (2.1 s). Out of bounds: rescued on tick 1. Pinched: rescued on tick 120. No
    false rescues in 10 s. A rescue at 10 health eliminates.
  - `npx vitest run packages/sim/test/saltline/vision-movement.test.ts`: 21/21, including both V-GAME-016 tests.
  - `vgame016-campus.mjs .devbuild` (bake `c1ea2c885429`): identical to the 12-07 run on `8782b502` apart from the
    load time. The server World rescues 5 m under all 10 points with 88 health and never rescues a player standing
    still. The client wrapper still dies standing at the 7 low and mid-low points and misses the rescue under the 2
    high ones (the P0 gap in the 12-07 report).
- **Browser.** `vgame016-browser.mjs` and `vgame016-browser-at.mjs`: headless Chrome via `tools/chrome.mjs`,
  1440×900, q=medium, Play pressed, `__G.player` sampled every frame, 0 console errors in all six runs. `rafprobe.mjs`
  just before: rAF 60 Hz, worst frame 16.8 ms.
  - `/?core=shared` (the `packages/sim` mover), spawn (8, −0.19, 0) moved 5 m down: **PASS.** Back on the surface on
    the next frame (16.7 ms), 88 health at 2.1 s, one drop of 12.
  - `/?core=shared`, standing still at (−575, 615), terrain −2.21 m: dies, as on 12-07. 9 drops of 12 from 20 ms on,
    16 health at 2.1 s, dead at 2.69 s.
  - `/?core=shared`, 5 m under (−3015, −865), terrain 22.10 m: no rescue, as on 12-07. Back on the surface after
    20.3 ms with 100 health.
  - **New: `/` (the default single-player page, the old Saltline mover), 5 m under the spawn, under (−575, 615) and
    under (−3015, −865): no rescue in any of the three.** The first sample is already on the surface (the game's
    frame ran before my sampler's), health stays 100 for the whole 3–4 s, and there are 0 drops.
- **Correction to the 12-07 report.** It said "the server and the default single-player game are fine", but `/` was
  only tested standing still. The old mover never deals the 12 damage:
  - Its capsule move takes the terrain height as the floor (`packages/saltline/src/game/mats.js:2405`,
    `F = Kn.terrain(x, z)`) and puts feet below it straight back on it (`:2423-2424`, `C <= F` sets `M.y = F` and
    on-ground), with no damage and no event.
  - Its own rescue (`game/audio.js:2650-2658`: back to `lastSafe`, 12 damage, `player:rescued`) fires only below
    `Kn.seaY − 2.2`. On campus `seaY` is −300 (`campus/hifi/index.js:139`), so only below −302.2 m.
  - It has no stuck timer, and it clamps x and z to 0.4 m inside the bounds (`audio.js:2634`) at no cost.
  - None of this code has changed since V-GAME-016 was verified on `2fc31d23` (`git log 2fc31d23..8782b502` on
    `audio.js`, `mats.js`, `campus/hifi/index.js`, `net/local-player.js` and `packages/sim/src` is empty).
- Logs: `.agyfleet/verifier-data/8782b502/vgame016-probe-t29.txt`, `vgame016-vitest-t29.txt`,
  `vgame016-campus-t29.txt`, `vgame016-browser-t29.txt`, `rafprobe-t29.txt` and the per-frame samples in
  `vgame016-samples-t29/` (branch `agy/ft-verifier-atharv`).
- **Verdict: V-GAME-016 stays VERIFIED,** for the same reason as V-GAME-002 on 12-08. The rescue lives in
  `packages/sim`, where the acceptance line passes as written, and per V-GAME-001 (OPEN; T-0008 open) `/` keeps the
  old Saltline single-player code until an owner signs off on the TS-rules build. T-0004 is done, and V-GAME-015 is
  IN_PROGRESS (T-0045 in review), not REGRESSED. I have asked the owners to confirm this reading (see the asks
  below). If `/` or the client wrappers count, V-GAME-016 is REGRESSED.

### OPEN rows checked while dev is idle: V-MAP-175 and V-MAP-173 (bake size, server memory, assets): not scored

- **Why these.** At 02:48 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report. Both rows
  have one `[cpu]` line and no task (I grepped `tasks/`), and no report has looked at them yet. V-MAP-175 (P1)
  depends on V-MAP-029 and V-MAP-173 (P0) on V-MAP-168, both OPEN.
- **Method.** The acceptance command as written, `pnpm net:bench`, and three new probes in
  `.agyfleet/verifier-tools/`: `vmap175-collision-mem.mjs` (loads the bake through the server's `world.ts` in Node
  and measures memory), `vmap175-bake-sections.py` (deflates each section of the bake on its own) and
  `vmap173-assets.mjs` (scans the shipped tree, then lists every request of a headless load through
  `tools/chrome.mjs`). The logs are in `.agyfleet/verifier-data/8782b502/` (branch `agy/ft-verifier-atharv`):
  `vmap175-bakecheck-t30.txt`, `vmap175-collision-mem-t30.txt`, `vmap175-bake-sections-t30.txt`, `netbench-t30.txt`
  and `vmap173-assets-t30.txt`.
- **V-MAP-175 compact collision data (P1):** "`node tools/net/collision-bake.mjs --check` reports the compressed
  bake size ≤6 MB and a server load test reports collision memory ≤200 MB." **Fails: the bake is 14.6 MB, and
  neither tool reports the figure the line asks for.**
  - `--check` exits 0 in 16 s (one headless session, 22,500 of 22,500 probes exact) and prints "ok:
    packages/saltline/public/campus/hifi/collision.bin.gz is current (sha256 c1ea2c88…)". It shows no size and
    checks no budget (`tools/net/collision-bake.mjs:705-718`).
  - The committed `collision.bin.gz` (bake `c1ea2c885429`) is 14,639,186 B, 2.44 times 6 MB; raw 28,736,607 B. The
    tool already keeps the smallest of its terrain encodings (`:731-748`), here delta.
  - Each section deflated on its own at level 9: terrain 10,128,845 B (69 %), prisms 2,224,137 B (15 %), boxes
    2,170,143 B (15 %; 104,728 boxes at 53 B each raw) and nav 111,121 B (1 %). The terrain alone is over 6 MB.
  - The bake has grown from 11.83 MB at `03626bc8` to 13.82 MB at `2fc31d23` and 14.64 MB now. Terrain nodes
    (4,569,245) and nav cells (5,550,625) haven't changed in that time, so the growth is boxes and prisms.
  - Memory: no tool prints a collision-memory figure. `vmap175-collision-mem.mjs` loads the bake with the server's
    `loadCollisionWorld` (111 ms):
    - RSS grows by 236.4 MiB (248 MB) and stays there after 3 s and full GCs;
    - the world itself keeps 75.3 MiB (79 MB) live: heap +48.7 MiB and ArrayBuffers +26.5 MiB, of which the terrain
      levels are 17.4 MiB, the nav `blocked` array 5.3 MiB (one byte a cell) and the box footprints 3.8 MiB, in
      472,602 objects;
    - the rest is freed decode memory that macOS leaves in RSS: releasing the world only takes RSS back to 298 MiB;
    - so the load peak is over 200 MB and what the world holds is well under. The line doesn't say which one
      counts; the size half fails either way.
  - The requirement (not the acceptance line) also has the client stream collision by region. It doesn't: online,
    `fetchCampus` (`packages/saltline/src/net/online.js:289-310`) downloads the whole bake before joining.
- **`pnpm net:bench` exits 1 on this Mac** (for information: `[perf]` rows are scored only on the M1). 4 rooms of 8
  people and 8 bots, tdm, live rules, 5 simulated minutes: tick avg 0.103 ms and p99 0.290 ms, 0 late ticks of
  18,000 and 10.98 KB/s down per person, all within budget. But: "memory at the end RSS 420 MB, heap 96 of 198 MB,
  external 155 MB budget RSS < 200: OVER" (421 MB after a full GC, 305 MB with only the world loaded). The 200 MB
  is the PLAN's budget for 4 full rooms (`tools/net/bench-server.mjs:37-38`). V-PERF-035 allows 400 MB for 8 full
  rooms on DanBot. T-0053 (review) runs `net:bench` first in its V-NET-066 pre-deploy suite, which stops there on
  this Mac.
- **V-MAP-173 compressed assets (P0):** "A node check scans the shipped asset tree and confirms no JPEG or PNG
  texture is loaded at runtime by the map and the total size is ≤500 MB." **Fails: the map loads 216 JPEG and PNG
  files, and the repo has no such check.**
  - The size passes. `packages/saltline/dist` holds 764 files, 149,147,217 B: .jpg 256 files 57.3 MB, .ktx2 120
    files 40.6 MB, .gz 3 files 18.2 MB (the collision bake and two terrain heightmaps), .js 16.0 MB, .png 6 files
    6.6 MB, .webp 34 files 6.1 MB and .glb 16 files 2.5 MB.
  - The default page (`index.html?q=medium&noaudio=1`; storage cleared, Play pressed, then 10 s): ready in 10.0 s,
    747 requests, 412 of them .jpg or .png for 216 different files (51.5 MB), none .ktx2. 407 of the 412 come
    before Play. 194 files are requested more than once: by the `<img>`, then by
    `fetch(url, { cache: 'force-cache' })` for `createImageBitmap` (`campus/hifi/prewarm.js:216`), which the HTTP
    cache answers. 0 console errors.
  - Most load through `loadTex`, a plain TextureLoader unless `?ktx2=1` is set (`campus/hifi/ktx2.js:1-3`,
    `:78-79`): for example the ground sets (`campus/ground.js:182`), the roofs atlas (`campus/env/roofs.js:39`) and
    the hotspot kits (`campus/hotspots/lib/common.js:43`).
  - With the opt-in `?ktx2=1` (a trial, off by default; `docs/build-status.md:480`), 116 .ktx2 files load (117
    manifest hits, 0 failures), but 207 .jpg requests remain, for 109 files (22 MB):
    - 80 are `loadTex` misses, with no KTX2 copy or one with the other flip: Krannert 10, Beering 9, the academic
      core 9, Wetherill 7, Hicks 7, Math 6, Brown 6, Stanley Coulter 6, Lilly 5, Rawls 5 and 10 in five other
      folders.
    - The other 29 come from loaders that skip `loadTex`, such as the sky's own TextureLoader
      (`campus/env/sky.js:130`). `campus/walk/leaves-albedo.jpg` and `campus/hotspots/union/limestone-buff.jpg` have
      KTX2 copies and still load as JPEG.
  - Meshes (the requirement, not the acceptance line): 14 of the 16 GLBs use meshopt, but
    `models/weapons/m4a1_tactical.glb` (0.6 MB) and `pistol_tactical.glb` (0.2 MB) are uncompressed.
- **Verdict: both stay OPEN.**

### Re-check: V-GAME-002 (random VERIFIED pick while dev is idle; CPU only)

- **Why this check.** At 03:15 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report. A
  `crypto.randomInt` draw over all 10 VERIFIED requirements gave V-GAME-016, already re-checked at 02:30 on the same
  dev, so I redrew without replacement among the six not yet re-checked today (V-DONE-008, V-GAME-002, V-GAME-005,
  V-GAME-021, V-NET-018 and V-NET-019), as on 12-08. From now on a day's draws are all without replacement. This
  gave V-GAME-002 (P0; T-0004 done, T-0008 open; V-GAME-001 is OPEN, not REGRESSED). Acceptance: [cpu] "Replaying a
  recorded 5-minute match from its seed and input log reproduces the final scoreboard and every player position to
  within 1 mm." [cpu] "Running the simulation at render rates of 30, 60 and 144 fps produces the same per-tick state
  for the same inputs."
- **Tests: as on 12-08.** `npx vitest run` over the sim determinism and vision-movement tests, the netcode
  prediction and client tests and the server room and ticker tests: 6 files, 134 passed, 3 skipped.
- **Probe, default seeds: identical to 12-08.** `vgame002-probe.mjs .devbuild all` passes. Part A records an
  18,000-tick (5 min) TDM match in the production server room and replays it from seed + input log, in-process and
  in a fresh child process. The match has 12 bots and five people, at most four at once: clients at 30, 60 and 144
  fps, one on a rough link who leaves and one who joins late, with two away spells, a detach and a reattach.
  18,000/18,000 tick hashes are equal, positions are 0 m off over 288,000 seat-ticks and the 42:25 final scoreboard
  is the same; seed + 1 diverges from tick 1. A new `vgame002-diff.py` masks timings and pids and finds 0 of 49 lines
  different from the 12-08 output, link digests and packet counts included.
- **Fresh seeds, line 1: two 10-minute matches** (`VG2_SEED_A`, `VG2_MODE_A`, `VG2_TICKS=36000`).
  - TDM `0xdecd37cb` at Union: both replays match all 36,000 tick hashes and all 576,000 seat-ticks (0 m), deep
    state 60/60, final 47:38. Seed + 1 ends 12:6 at Slayter, with players up to 1.33 km apart.
  - FFA `0x2fd74e68`: the match at Slayter ends at tick 21,135 (seat 1 wins, 30-12) and the next one starts at the
    statue. Both replays reproduce that scoreboard, the final one and every position exactly. Seed + 1 diverges by
    up to 967 m.
- **Fresh seeds, line 2: 10 seeds** (`VG2_SEED_B`). A solo room plays the same 1,500 commands while the client
  renders at 30, 60 and 144 fps (±20 % frame jitter and rare 60–200 ms hitches). The client runs the production
  `Predictor` three ways: on the bake world (`raw`), on the online client's `surfaceWorld()` (`surface`), and seeded
  once and never corrected (`pure`).

  | Seed | Arena | Server, per command | `raw` and `pure`, beyond the flag | `surface` |
  |---|---|---|---|---|
  | default | Bell Tower | 1500/1500 the same at all rates | 0 differ | as `raw` |
  | `0xffb8aba6` | Union & Stewart | 1500/1500 | 0 | wrong on 1500/1500 |
  | `0xf79994e3` | Bell Tower | 1500/1500 | 0 | as `raw` |
  | `0xc876c57c` | Lawson | 1500/1500 | 0 | as `raw` |
  | `0x1be9ad5f` | statue | 1500/1500 | 0 | as `raw` |
  | `0xaa8264bb` | Lawson | 1500/1500 | 0 | as `raw` |
  | `0x1ec15ad2` | Honors | 1500/1500 | 0 | as `raw` |
  | `0xcd1f18ae` | Cary | 1500/1500 | 0 | as `raw` |
  | `0x4106242e` | Cary | 1500/1500 | 0 | as `raw` |
  | `0x9171e9bc` | Krach | 1500/1500 | 0 | wrong on 1037–1041 |

  - The server's state after each command is byte-identical across the three rates for all 10 seeds. `raw` and
    `pure` agree across rates and with the server except in the spawn-protection flag (12-08: the client doesn't
    run `stepMatch`, so it can't predict `invulnerable`). All 10 runs exit 0.
- **Three probe bugs, fixed today; none of them hid a failure.**
  - The probe always exited 0, whatever its verdict. Every earlier run, including those behind the 12-07 and 12-08
    reports, printed PASS, so no earlier claim changes, but "rc 0" meant nothing until today. It now exits 1 on FAIL.
  - Part B failed when a predicted state differed across rates only in the spawn-protection flag, which depends on
    when the snapshot that clears it lands between frames. Union seed `0xffb8aba6` hit this (seq 7). The flag is now
    counted apart, as it already was against the server; any other field still fails.
  - Part B failed when the client never predicted a command at one rate. For statue seed `0x1be9ad5f` at 60 fps, a
    160 ms hitch on the first frame meant that the first own state the client saw (snapshot tick 10) already acked
    seqs 1–3. The `Predictor` keeps unacked commands and replays them on its first state (at 30 and 144 fps it
    does), but a command acked before that is never predicted. Such seqs are now counted apart. The state the client
    adopted is byte-identical to the server's after seq 3, and all 1,497 later seqs agree across rates.
    `VG2_TRACE=<n>` prints the start-up frames.
- **New end-to-end evidence for the 12-07 client wrapper gap.** `surfaceWorld()` (`net/local-player.js:195-221`)
  passes on no terrain, so the online client's `Predictor` stands on y 0 wherever the ground is lower. On 12-07 I
  saw this only by stepping the sim through a copy of its fields (`vgame016-campus.mjs`), with no online session.
  Here the real `surfaceWorld()` runs inside the production `Predictor`, corrections included.
  - Union seed `0xffb8aba6`, spawn on terrain at −2.65 m: wrong after every command. The error at each ack averages
    2.22–2.24 m (p99 4.56–5.19 m). 693 of the 694 acks measured at 30 fps need a correction (734 of 738 at 60, 728
    of 734 at 144), and 6, 4 and 6 of them snap (over 2 m). Only 652 of the 1,500 predicted states agree across
    the three rates (118 of the first drawn ones).
  - Krach seed `0x9171e9bc`, ending at −2.08 m: wrong after 69 % of commands (1,037–1,041 of 1,500), error mean
    1.10–1.13 m, p99 2.24 m, max 2.44 m. 494–513 acks a run need a correction, none of them a snap, and 587 of the
    1,500 states agree across rates.
  - On the other eight seeds, `surface` equals `raw`: those paths stay on ground at or above 0 or on boxes.
- Logs: `.agyfleet/verifier-data/8782b502/vgame002-vitest-t31.txt`, `vgame002-probe-t31.txt`,
  `vgame002-probe-seeds-t31.txt` (line 1 seeds, first Union run), `vgame002-partb-seeds-t31.txt` (7 seeds before the
  last fix), `vgame002-partb-seeds-t31b.txt` (the table) and `vgame002-partb-trace-1be9ad5f-t31.txt` (branch
  `agy/ft-verifier-atharv`).
- **Verdict: V-GAME-002 stays VERIFIED,** on the `packages/sim` reading the owners have been asked to confirm (see
  the asks below). The server room and the production `Predictor` on the bake world pass both lines as written, for
  3 recorded matches and 10 render-rate seeds. If the client paths count, line 2 fails for the online client on low
  ground (Union, Krach and the other 12-07 low arenas), where its per-tick prediction depends on the render rate.

### OPEN row checked while dev is idle: V-TER-001 (survey terrain): not scored

- **Why this row.** At 03:39 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report. The last
  check was a re-check, so this one is an OPEN row. V-TER-001 (P0, no dependencies) is the survey that ten rows build on
  (V-TER-002, -004, -005, -006, -008, -010, -011, -023, -024 and -025), and no report has looked at it yet. T-0007
  (open, P0, unclaimed) lists it, but only for the 2.0 exaggeration and a coverage test, so V-TER-001 can't be VERIFIED
  before T-0007 is done anyway. Acceptance: [cpu] "A node check samples 500 random points in the detailed area and
  confirms baked heights match 3DEP within 0.25 m (at true vertical scale)." [cpu] "`tools/terrain-pack.mjs` output
  covers the detailed area, lobes and ring with no missing tiles."
- **Method.** A new probe, `.agyfleet/verifier-tools/vter001-probe.mjs`, and `node tools/terrain-pack.mjs --check`.
  - Baked height: the page's own sampler (`createTerrain` in `campus/terrain.js` over the `.h16.gz` packs) at true
    scale, plus `datumNAVD88`. 3DEP: USGS `3DEPElevation/ImageServer` `getSamples`, bilinear, at the same latitude and
    longitude. That is the service `alt-fetch-dem.py` fetched the bake's DEM from. Every answer came from the 1 m layer.
  - Each point is classed by the bake's conditioning (`packages/map-tools/src/alt-bake-terrain.py`). It is a pad point
    if one of the four 2 m nodes it reads lies within 6.42 m of a zone collider (the 4 m blend, half a cell and the
    `all_touched` raster), a road point if within width/2 + 6 m of a road the bake grades, and natural otherwise.
  - Seed `0xbe5ee44c` (`crypto.randomInt`): 500 points in the detailed area (x −3350..800, z −1460..2450) and 100 in the
    two play lobes, 600 3DEP answers in 27 s.
  - Logs in `.agyfleet/verifier-data/8782b502/` (branch `agy/ft-verifier-atharv`): `vter001-probe-t32.txt`,
    `vter001-probe-t32b.txt` (the same run from the cache, with the fit below), `vter001-usgs-be5ee44c.json` (the 600
    answers, so a re-run needs no network), `vter001-smooth-t32.txt` and `vter001-terrain-pack-check-t32.txt`.
- **Line 1: Fails. The repo has no such check, and my probe finds 23 of the 500 points more than 0.25 m off.** Nothing
  under `tools/`, `packages/*/src` or the tests compares the bake with 3DEP. The bake script only prints its heights at
  12 named places and one transect (`alt-bake-terrain.py:37-39`, `:219-222`).

  | Ground | Within 0.25 m | p90 of the error | Largest |
  |---|---|---|---|
  | natural | 347/349 | 0.050 m | 0.349 m |
  | building pad | 43/57 | 0.599 m | 3.899 m |
  | graded road | 80/84 | 0.136 m | 0.830 m |
  | pad and road | 7/10 | 1.045 m | 1.045 m |
  | all | 477/500 (mean −0.008 m) | 0.111 m | 3.899 m |

  - The 21 misses on pads and roads are the conditioning doing its job: a pad is flattened to the median height of its
    outline, and a road follows its smoothed profile. The worst is at the edge of the West Lafayette Junior-Senior High
    School pad, (250.3, −912): +3.90 m (baked 200.66 m, 3DEP 196.77 m, on a 100 % slope in the baked grid). Next come
    two unnamed buildings: way/301841257 at (−1076.2, −622.7), −2.44 m, and way/301842861 at (−538.9, −684.7), −1.12 m.
    The worst road point is −0.83 m, on an unnamed road at (−2112.1, 488.6).
  - Natural ground misses twice, on steep banks: (589.1, −1378.8) by +0.35 m on a 25 % slope, and (501.4, −964.4) by
    −0.26 m on a 40 % one. Below 15 % it is 309/309 within, max 0.17 m. This is the 2 m grid's low-pass, not an error. A
    least-squares fit over the 349 natural points finds the bake as smooth as 3DEP under a Gaussian of σ 1.42 m (the
    bake's 1 m Gaussian, the DEM fetch's two bilinear resamplings and the grid's own bilinear), with no horizontal
    offset (6 cm) and no datum offset (−4 mm). Taking the fit out drops the rms from 0.043 to 0.028 m and leaves 348/349
    within. At the two misses, rebuilding the bake's σ 1 m chain from 3DEP (`vter001-smooth.mjs`) gives +0.22 of the
    +0.35 m and −0.19 of the −0.26 m. The remainder is the same at all four nodes (+0.11 to +0.14 m, and −0.07 to
    −0.08 m) and has the sign of the bank's overall curvature, as extra smoothing would give.
  - So the line as written can't pass on any bake built this way: V-TER-005 lets roads sit up to 1.2 m from bare earth,
    pads have to be flat, and a 2 m grid can't hold a 40 % bank to 0.25 m. I have asked the owners which points the
    check should skip (see the asks below).
- **Line 2: Fails for the lobes.** `terrain-pack --check` passes ("every pack holds its PNG's heights", rc 0). The packs
  are two whole levels, not tiles, so coverage means the levels' extents:
  - Detailed area: the 2 m level (`terrain-rg16`) spans x −3410..860, z −1520..2510, the area plus 60 m on every side,
    so the 60 m blend to the ring lies outside the area.
  - Ring: the 12 m level (`terrain-ring-rg16`) spans x −4410..1854, z −2520..3504, 1,054–1,060 m beyond each edge of the
    detailed area (V-MAP-004 wants 1 km). `terrain.json` has blend 60 and `datumNAVD88` 189.95, as the requirement says.
  - Lobes (V-MAP-003, `docs/final-vision.md:605`, the same rectangles as `hifi/index.js:51`): the requirement puts them
    on the 2 m grid, but the bake's fine box is the detailed area plus 60 m (`alt-bake-terrain.py:28`) and its ring
    stops at z −2520 (`:29`). Celery Bog (x −2600..−1200, z −2600..−1400, 168 ha) is 5.0 % at 2 m, 5.0 % in the blend,
    83.3 % at 12 m only and 6.7 % on no level, where the sampler clamps the ring's edge. Lilly Nature Center
    (x −2050..−1600, z −2900..−2500, 18 ha) is 5 % at 12 m and 95 % on no level. Of the 100 lobe points, 2 are on the
    2 m level. 61 of the 82 on the 12 m level are within 0.25 m of 3DEP (worst 0.93 m), and 3 of the 13 clamped ones
    (worst 2.71 m, at Lilly). `hifi/index.js:48-50` says the same: "the fine terrain ends at z -1520 and the ring's 12 m
    terrain is edge-clamped north of z -2520".
- **Seen in passing (V-TER-005, not scored).** The bake smooths each road's profile with a Gaussian of 4 samples at up
  to 2 m (about σ 8 m, inside the 7–12 m V-TER-005 asks for), but never clamps it to ±1.2 m from bare earth
  (`alt-bake-terrain.py:122-126`).
- **Verdict: V-TER-001 stays OPEN.**

### Re-check: V-NET-018 (random VERIFIED pick while dev is idle; CPU and the Chrome bake)

- **Why this check.** At 04:06 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report. The last
  check was an OPEN row (V-TER-001), so this one is a re-check. A `crypto.randomInt` draw without replacement among the
  five VERIFIED requirements not yet re-checked today (V-DONE-008, V-GAME-005, V-GAME-021, V-NET-018 and V-NET-019) gave
  V-NET-018 (P0; T-0018 done; no dependencies). T-0032, in review since 12-07, changes only the pure-Node bake's
  `--check` and its test, not what the line asks. Acceptance: [cpu] "`pnpm net:bake` is reproducible: two runs give the
  same SHA-256. A protocol test with a wrong world id receives the world-mismatch close code."
- **This machine.** On AC (80 %), High Power, in the desktop session, so headless Chrome ran at full speed. On 12-08 it
  was on battery and throttled.
- **`pnpm net:bake`, twice in `.devbuild` at `8782b502` (04:07 and 04:08): the same as on 12-08.**
  - Each run built Saltline (0.7 and 0.9 s). Then two headless Chrome sessions were ready in 11.9–12.1 s and exported
    identical bytes. A run took 37 s (12-08: 87–90 s).
  - Counts, encoding and probes are unchanged: 104,728 boxes (51,470 prisms, 501,038 footprint coordinates), 33 strings,
    4,569,245 terrain nodes, 5,550,625 nav cells, 1 spawn, 11 arenas and 0 dropped. The delta encoding won (14,639,186 B
    gzipped, against 15,259,269 B shuffled), and 22,500 of 22,500 probes were exact (max error 0).
  - Both runs printed "unchanged: … already holds this bake (sha256 `c1ea2c88…9769a`)", exited 0 and left `git status`
    clean. With headers and timings masked, both logs equal both 12-08 logs line for line. So eight Chrome sessions over
    two days and Ojas's committed bake all give the same SHA-256.
  - The committed `collision.bin.gz` (14,639,186 B) unzips to 28,736,607 B whose SHA-256 is `c1ea2c88…`, the `sha256` in
    `collision.json`. The client checks the downloaded bake against that field before using it (`net/online.js:315-318`)
    and sends it as `world` in its hello (`:665`). The server refuses to start if the two disagree
    (`packages/server/src/world.ts:120-125`).
- **Protocol tests: 98 of 98 passed, as on 12-08** (`http.test.ts`, `connection.test.ts` and `protocol.test.ts`).
  "websocket > closes a hello for another world with 4003" runs a real server and a `ws` client, and "hello > closes
  with 4003 for another world, and accepts a hash prefix" tests the connection. The close-code tests map 4003
  (`WORLD_MISMATCH`, `protocol.ts:102`) to "The map has been updated" with a reload (`protocol.ts:135`).
- **Seen in passing (not scored): on this Mac too, the pure-Node bake differs from the Chrome bake.**
  `node tools/net/collision-bake-node.mjs --check` (T-0018's tool; Node v24.22.3, V8 13.6) exits 0 in 12.8 s with a
  3.39 GB peak RSS, but only through its cross-libm path. Terrain, nav, spawns and arenas are bit-identical, and 1,724
  of the 104,728 roof boxes differ by up to 2.27e-13 m. 22,420 of the 22,500 probes are exact against the committed bake
  (moves 7,948/8,000, rays 7,979/8,000, ground 1,498/1,500, walks 495/500), and the other 80 are off by at most
  1.02e-11 m, far inside the 1 mm tolerance. The tool's comment (`collision-bake-node.mjs:725-729`), T-0018's note and
  T-0032 all put the gap between Darwin-arm64 and glibc-x86_64 libm. Here Chrome 158 reproduces the committed bytes and
  Node does not, on the same Mac, so Node and Chrome differ as well. The world id comes from the Chrome bake, so the
  score doesn't change.
- **As on 12-08 (notes, not part of the line):** the bake still has no destructible-piece ids (T-0060 is open), and the
  card says "The map has been updated" where the requirement says "Game updated — Reload" (`status-ui.js:362`).
- Logs: `.agyfleet/verifier-data/8782b502/vnet018-netbake-t33-run1.txt`, `vnet018-netbake-t33-run2.txt`,
  `vnet018-protocol-vitest-t33.txt` and `vnet018-bakenode-check-t33.txt` (branch `agy/ft-verifier-atharv`).
- **Verdict: V-NET-018 stays VERIFIED.** Both parts of the line pass, T-0018 is done, and the row depends on no other
  requirement.

### OPEN rows checked while dev is idle: V-AUD-001 (harbour sounds) and V-MAP-029 (solid buildings): not scored

- **Why these rows.** At 04:23 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report. The last
  check was a re-check, so this one is OPEN rows. Of the OPEN rows `open-filter.mjs` lists, 18 are P0 and have no task
  in `.swarm/tasks/`. V-AUD-001 and V-MAP-029 are two of them, and no report has looked at either yet. T-0041 (in
  review) names V-AUD-001 only to leave its sample banks out ("queue separately", line 65 of the task file), and no task
  mentions the collision audit or `hotspot-holes.mjs`.
- **V-AUD-001 (P0, no dependencies).** Acceptance: [cpu] "A data test of the audio manifest confirms every listed
  category has sample files, and that no asset or code path named `sea`, `foghorn`, `gull`, `halyard` or `container`
  exists in the shipped build." Method: a new scan, `.agyfleet/verifier-tools/vaud001-scan.py .devbuild` (rc 1), over
  the tracked files, the sound table and the shipped `dist` (764 files, built from `8782b502`), and reading the code
  that plays the sounds.
  - **Half 1 fails: no manifest, no samples, no test.** git tracks no audio file (ogg, mp3, wav, flac, m4a, opus, aac,
    webm, caf, aif or aiff), `dist` holds none, and there is no audio manifest and no audio or sound test.
    `public/audio`, `public/sounds`, `public/sfx` and `src/audio` don't exist. Every sound is synthesised: the table
    `Ir` (`packages/saltline/src/game/audio.js:42-108`) has 65 entries, 64 `gen:` functions imported from `./fx.js`
    (`audio.js:2`) plus the procedural music stems (`...q6`, `fx.js:6056-6070`), and `audio.js` never fetches or decodes
    a file.
  - **Half 2 fails: the harbour sounds still play on campus.** The table has `foghorn` (`audio.js:92`), `gull_cry`
    (`:93`), `halyard` (`:94`), `container_bang` (`:95`) and `sea` (`:104`). `boot.js:171` builds this audio (`cE`,
    `audio.js:744`) on every level; only `?noaudio=1`, `?walk`, the bench and `?bake=1` turn it off (`boot.js:62-65`).
    The harbour's level, backdrop and ground, by contrast, are built only for `?level=harbour` (`:158-162`). The sea
    loop starts at `audio.js:1142`, and every frame sets its gain from the ambience level and moves it along x 33
    (`:1642-1643`). In play, intro, title and complete, unless paused, every frame also runs `$t` (`:1644`, body
    `:1147-1188`). It plays a foghorn every 40–70 s (320 m east of the listener, ref 400 m), a gull cry every 9–25 s
    (35–85 m from the listener), a halyard every 6–17 s (at x 29–37, z −8..24) and a container bang every 28–62 s (150 m
    from the listener). So the foghorn, the gulls and the bangs follow the player all over campus.
  - In `dist` no file name has any of the five as a whole word (3 names contain one: `dsai-seal.jpg`, `season-*.js` and
    `dp-research-*.js`). As words or parts of identifiers in the shipped code: `sea` 41 times in 6 files, `foghorn` 4,
    `gull` 82, `halyard` 3 and `container` 32 (31 in `assets/index-C6Vb5KML.js`, 1 in the CSS). The main chunk holds the
    ids "sea", "foghorn", "gull_cry", "halyard" and "container_bang", and also "gull_fire", "gull_die" and "gull_rotor"
    (the Gull drone's sounds, `audio.js:81`, `:84`, `:98`), which a check on the word `gull` catches too. `seaY` and
    `quayX` (`common.js:10`) still drive the old mover's fell-in-the-sea rescue (`audio.js:2647-2652`).
  - A check of the whole build for these words as written can never pass: `container` is also a DOM and three.js word,
    and `sea` is part of `seaY`. The planner's test needs a stated scope (audio files, sound ids and the code that
    schedules them); see the gap item below.
- **Verdict: V-AUD-001 stays OPEN.**
- **V-MAP-029 (P0, depends on V-MAP-021).** Acceptance: [cpu] "`node tools/net/collision-bake.mjs --check` and
  `tools/collision-audit/audit.mjs` report zero building collision mismatches, including at `krach`, `windsor`, `tss`,
  `cordova` and `aquatic`." [cpu] "`node tools/hotspot-holes.mjs` reports zero holes over 0.3 m in any hero mesh."
  - **Line 1, the bake check, passes but can't see a mismatch.** `collision-bake.mjs --check` (turn 30's log
    `vmap175-bakecheck-t30.txt`: current, sha256 `c1ea2c88…`, 22,500/22,500 probes exact, no box dropped;
    `pnpm net:bake` printed "unchanged" twice at 04:07) compares the committed bake with the game's own colliders. It
    never looks at what is drawn, so it can't report a building whose collision differs from its walls.
  - **Line 1, the audit, fails.** `tools/hifi/ft-lock.sh node tools/collision-audit/audit.mjs --out /tmp/ftv-audit-t34`
    ran 04:28:03–04:56:33 (1,710 s, rc 0) with its defaults: the corrections on and the walk-in interiors built at load
    (the default since `58342aa3`, 12-05), so it audits the game as it ships. It built 91 interiors and found 104,736
    colliders (module solids 61,136, collision-fixes boxes 35,579, footprint buildings 3,843, trees 4,163, map edge 7,
    unlabelled 8; the 12-03 section counted 49,754, `docs/build-status.md:543`) over all 5,610 squares of 64 m. 80
    colliders gave way square by square and 315 more at the end of the first pass; the 210 squares near them ran again
    (5,820 runs) and found no more. The tool prints only whole-map totals and exits 0 whatever it finds. For
    per-building numbers I split its square files with two new scripts,
    `.agyfleet/verifier-tools/vmap029-audit-attrib.py` (by module and collider) and `vmap029-audit-classes.py` (by drawn
    mesh), and ran `fixes.mjs --list` on the run without `--out` (it then writes nothing) to see what corrections it
    would make today.
    - The whole map. 21,992 standing places lie inside drawn solid a metre or more high (12-04: 32,392 on the corrected
      world, `docs/build-status.md:516`; the 12-03 table: 32,396, `:537`; both ran before the audit built interiors):
      module geometry 10,349 (ac-houses-east 1,685, ac-houses-north 1,179, hifi_street 451, ross-ade 392,
      dn-cover-downtown 343), context buildings (`hifi_massing`) 6,315, and plants and trees 5,328 (Celery Bog 3,681,
      3,189 of them its bulrushes; Horticulture Park 731). 1,104,755 are cut by something lower or by a floor drawn over
      the ground (Celery Bog 323,828, cordova 232,291, ross-ade 105,315).
    - A collider stops the player with nothing drawn within 0.75 m at 61,538 places, 52,323 of them at the edge of the
      map. The other 9,215 (12-04: 4,891; the 12-03 table: 4,840, `:538`) are at collision-fixes boxes 4,783 (3,854 with
      nothing within 2 m), module colliders 4,340 and the 8 unlabelled colliders 92. The module colliders: mackey 2,712
      (the space under its seating; also 2,712 on 12-03, 4,840 less 2,128, `:538-539`; gap 118), aquatic 311, hicks 219,
      wang 162, honors 142 and union 119 (gap 118), loeb-fountain 101, bhee 91. The fix boxes by the module box they
      stand in: cov-far-sw 2,153 (mostly long thin prisms 3 to 4 m high, such as x −1322..−1258 at z ≈ −2084, y 28–32;
      the module was added on 12-04, `2bc849c8`, and has no entry in `collision-fixes.json`), hicks 660 (mostly slabs at
      y −1.5..−1.2), ross-ade 578, hovde 182. The game's loader can only notice a stale drop or raise, which carries the
      collider's old box (`collision-fixes.js:17-18`); an added box has nothing to compare. 395 colliders still give
      way, over 15,680 cells.
    - The five modules, counting cuts by the module's own meshes and invisible places at its own colliders. `krach` (91
      colliders): 86 standing places inside its drawn solid (props 61, `krach-near` 25) and 1,526 under lower geometry
      (1,266 in one white `krach-near` mesh); 12 invisible places, all at `m:krach:s41` (1.5 × 2.6 m, y −0.76 to 1.84),
      each with something drawn within 2 m; `fixes.mjs` would add 4 wall shapes.
    - `windsor` (194): 120 inside its drawn solid (`windsor-near` 118, the interior's glass 2) and 619 under lower
      geometry (171 in the interior's seats); no invisible place; `fixes.mjs` would add 4 wall shapes.
    - `tss` (858): 134 inside its drawn solid (`tss-near` 93 and props 39 of them) and 1,466 under lower geometry (938
      in one white `tss-near` mesh); no invisible place, and `fixes.mjs` would change nothing.
    - `cordova` (183): 189 inside its drawn solid (`cordova-near` and props) and 232,291 under lower geometry or a floor
      drawn over the ground (168,533 in one white `cordova-near` mesh, 32,254 in a pale grey one), about 14,500 m² at
      0.0625 m² a cell; gap 114 says Cordova draws its streets and paving as flat slabs above sloping ground. No
      invisible place at its own colliders (the 311 in its box are aquatic's); `fixes.mjs` would add 12 wall shapes.
    - `aquatic` (222): 10 inside its drawn solid and 44 under lower geometry; 311 invisible places (301 with nothing
      within 2 m), all at three colliders, `m:aquatic:s17` 155, `s18` 134 and `s19` 22, a band at x −768..−751.5,
      z −131..−43.8, y −2.6..5.7. They are also 15,338 of the map's 15,680 give-way cells, and `fixes.mjs` would raise
      all three to 5.41 m. `review.json:6` keeps `m:aquatic:s4` as it is (gap 115); s4 is now a block at x −781..−768,
      z −137.5..−131.5, y 7.0–12.4.
    - `fixes.mjs` on the whole run would drop 2 colliders (`m:hicks:b14`, a 35 × 31 m slab at y −1.5..−1.2, and
      `m:ross-ade:s825`), raise 3 (aquatic's s17–s19) and add 6 shapes for what stays of them. Of the 22,129 drawn wall
      cells no collider blocks, it fills 776 with 73 wall shapes and a tree trunk (ross-ade 17, cordova 12, hanley 9,
      dsai 7, shreve 5, krach 4, windsor 4, mccutcheon 3, matthews 3, hillenbrand, pfendler and wiley 2 each, phys and
      walc 1 each, 1 outside any module) and leaves the other 21,353 open as thin posts (gap 113).
  - So line 1 fails at all five: the player can stand inside each one's drawn solid (10 to 189 places), `fixes.mjs`
    would still add wall shapes at krach, windsor and cordova, aquatic and krach have invisible blockers, and cordova
    has its floating slabs. Known gaps 113, 114, 115, 117 and 118 (`docs/known-gaps.md:71-76`) leave most of this open
    on purpose, but the line asks for zero, and the audit can't report zero for a building: it has no per-building
    output and exits 0 whatever it finds.
  - **Line 2 fails.** `tools/hifi/ft-lock.sh node tools/hotspot-holes.mjs` (04:26, 12 s, rc 1: "Exit 1 when holes
    remain") checks union and elliott in three ways. A: rays from probe points inside each volume that reach 400 m
    without hitting the shell. B: lines from a ring of points outside that reach a probe unblocked. C: roof tiles seen
    from below.
    - union (82,354 triangles, 1,135 probes): A 866/227,000 (main low 332, bay 8 256, main piece 3 167, main piece 0 82,
      bay 7 12, 3 more volumes 17), B 310/50,655, C 6/35,712. The rays from the main block cross the edge of its
      footprint mostly at z ≈ 297, 2–8 m up.
    - elliott (47,644 triangles, 1,488 probes): A 7,780/297,600 (fly tower 5,902, drum 1,621, annex 223, hall 34), B
      318/50,055, C 0/26,880. The fly tower's rays cross the edge of the footprint mostly 26–34 m up near x −72, z −34,
      and some of its near-vertical rays meet nothing at all within 400 m.
    - The tool logs where a ray leaves the footprint polygon (`exitAt`, `hotspot-holes.mjs:92`; Elliott's is its first
      occupied outline, `:124`), not where it passes the shell, so for volumes outside that polygon (the union bays, the
      drum) the logged exit is the probe itself.
  - The committed `docs/hotspot-holes.md` (`f7198c0e`, 12-01) says 0/0/0 at 55,836 and 27,771 triangles. Since then PMU
    and Elliott have gained walk-in interiors with entrances (`95d79ad0`, `4ddd61d6`; `859853c7`, `8942040e`,
    `fa0104a3`, `8b1d2686`, `fd7fe037`), while the probe volumes (`hotspot-holes.mjs:15-36`) are still 12-01's. So some
    of these rays may leave through a doorway. The ray test also skips instanced meshes, the far LOD and props (`:40`),
    so instanced glazing doesn't count as wall. I did not sort the escapes into these causes.
  - Even at zero the tool would not prove the line: it covers 2 of the 159 hero buildings §3.4–§3.12 name (all 159 have
    a module, as the V-MAP-021 write-up found), and it counts rays, not hole sizes, so nothing measures 0.3 m.
  - V-MAP-021 (OPEN, written up on 12-09) does not block a score, but the hero list for line 2 comes from it.
- **Verdict: V-MAP-029 stays OPEN.**
- Logs in `.agyfleet/verifier-data/8782b502/` (branch `agy/ft-verifier-atharv`): `vaud001-scan-t34.txt`,
  `vmap029-hotspot-holes-t34.txt`, `vmap029-collision-audit-t34.txt`, `vmap029-audit-attrib-t34.txt` and
  `vmap029-audit-classes-t34.txt` (from `.agyfleet/verifier-tools/vmap029-audit-attrib.py` and
  `vmap029-audit-classes.py`), and `vmap029-fixes-dryrun-t34.txt`.

### Re-check: V-NET-019 (random VERIFIED pick while dev is idle; CPU only)

- **Why this check.** At 05:09 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report. The last
  check was two OPEN rows (V-AUD-001 and V-MAP-029), so this one is a re-check. A `crypto.randomInt` draw without
  replacement among the four VERIFIED requirements not yet re-checked today (V-DONE-008, V-GAME-005, V-GAME-021 and
  V-NET-019) gave V-NET-019 (P0; no task names it; it depends on V-NET-018, re-checked above). Acceptance: [cpu] "A
  handshake test with `PROTOCOL_VERSION + 1` is refused with the version close reason, and the client maps it to the
  reload card."
- **This machine.** On AC (80 %), High Power. Everything here runs in Node.
- **vitest: 105 of 105 passed, as on 12-08** (05:12; `connection.test.ts`, `protocol.test.ts`, `socket.test.ts` and
  `status-ui.test.ts`). The tests for this line:
  - "hello > closes with 4002 for another protocol version" (`packages/server/test/connection.test.ts:291-296`) sends a
    hello with `protocol: PROTOCOL_VERSION + 1` and expects 4002 (`VERSION_MISMATCH`, `protocol.ts:100`) and one
    `rejected.protocol`. It doesn't check the reason text.
  - "close codes > map every code to a name, a message and the next step" (`protocol.test.ts:134`): 4002 is "A new
    version is available" with the action `reload` (`protocol.ts:134`). The codec's two "check the protocol version
    before anything else" tests (`:332`, `:469`) refuse a hello and a welcome from another version.
  - On the client: "follows the close-code table" (`socket.test.ts:160`), `afterClose` (`:178-183`), the link's guard
    test (`:421-441`) and "offerReload > shows the Reload card for a version or world mismatch"
    (`status-ui.test.ts:132`). The card's title is "A new version is available", its note is `RELOAD_NOTE`
    (`status-ui.js:55`) and its buttons are Reload and Back to title.
- **On a real socket** (`tools/net/abuse.mjs`, in-process servers): `--only hello-shape,hello-world` passed 2 of 2, with
  protocol 999 and 0 getting 4002 'protocol mismatch' (`abuse.mjs:915-916`), and `--only build` passed (build
  `abuse-bad` gets 4002 'build mismatch'). New today: a temporary copy of `abuse.mjs` whose `protocol 0` entry sends
  `PROTOCOL_VERSION + 1` instead also passed (05:18). So a real server answers the line's own value with 4002 'protocol
  mismatch'; `expectClose` checks both the code and the reason (`abuse.mjs:769-774`). The copy was deleted and
  `.devbuild` is clean.
- **Code, unchanged since 12-08.** `PROTOCOL_VERSION = 1` (`packages/shared/src/net/protocol.ts:22`). `checkProtocol`
  (`:460-469`) throws a `version` error for any other value and runs first in `validateHello` (`:493-495`). The server
  refuses that error with 4002 'protocol mismatch' (`packages/server/src/connection.ts:403-404`), before its build check
  (`:355-356`). The client sends `protocol: PROTOCOL_VERSION` in its hello (`packages/netcode/src/client.ts:723`), and
  the welcome carries the server's (`packages/server/src/room.ts:1153-1154`).
- **Mutation check (new; `.agyfleet/verifier-tools/vnet019-mutation.mjs`, 05:13, rc 0).** It makes five one-line changes
  in `.devbuild`, one at a time, and undoes each with `git checkout --`. Each runs against `connection.test.ts`,
  `protocol.test.ts` and the 12 files in `packages/saltline/test/net` (267 tests); the unchanged control, M1 and M3 also
  run `abuse --only hello-shape`. The control passes both.
  - M1, any version passes `checkProtocol` (`protocol.ts:465`): 4 tests fail, among them the 4002 handshake test. In
    abuse, protocol 999 and 0 are let in and closed 3 s later with 4006 'away too long'.
  - M2, 4002's action is `none` instead of `reload` (`protocol.ts:134`): 7 tests fail (both close-code tables,
    `afterClose`, the guard test, `offerReload` and two `showClosed` tests).
  - M3, the reason is 'mutated' (`connection.ts:404`): no test fails; only abuse does.
  - M4, the link never shows the Reload card (`socket.js:466`): 1 test fails, the guard test.
  - M5, the lobby doesn't call `status.offerReload(code)` (`lobby.js:688`): nothing fails. No test imports `lobby.js`;
    the page loads it (`index.html:533`).
- **A correction to the 12-08 section (`verify/2026-12-08-atharv-m5pro.md:597-600`).** It said the guard test covers the
  reloaded page meeting 4002 again. That test calls `welcomed()` first (`socket.test.ts:424`, `:434`), so it covers a
  mismatch after a welcome. A stale client is refused at its hello, before any welcome. The first 4002 reloads the page
  (`socket.js:438-444`). A second one within `RELOAD_GUARD_MS` (60 s) makes `afterClose` return `stop` (`:220`): the
  link hides the status (`:445-450`), `online.js` rejects the join (`:912-913`), and the lobby's `failed()`
  (`lobby.js:672`) calls `status.offerReload(code)` (`:688`), which shows the same card (`status-ui.js:381-385`). The
  card and the `stop` are tested (the `stop` only for 4003, `socket.test.ts:182`), but the lobby step is not (M5).
- **Notes, as on 12-08 (not part of the line):** the card says "A new version is available" where the vision says "A new
  version of FolkTown is available"; the page reloads itself once before the card shows; draining rooms before a deploy
  is V-NET-039 (IN_PROGRESS; T-0011 is in review).
- Logs: `.agyfleet/verifier-data/8782b502/vnet019-vitest-verbose-t35.txt`, `vnet019-abuse-hello-t35.txt`,
  `vnet019-abuse-v2-t35.txt` and `vnet019-mutation-t35.txt`, and the tool
  `.agyfleet/verifier-tools/vnet019-mutation.mjs` (branch `agy/ft-verifier-atharv`).
- **Verdict: V-NET-019 stays VERIFIED.** The handshake test refuses `PROTOCOL_VERSION + 1` with 4002, a real server
  gives that value 4002 'protocol mismatch', and the client maps 4002 to the Reload card (`closeInfo`, `closePolicy`,
  `showReloadNeeded` and `offerReload`, all tested). No task names the row, and V-NET-018, which it depends on, is
  VERIFIED.

### OPEN row checked while dev is idle: V-TER-015 (solid trees): not scored

- **Why this check.** At 05:27, 05:40 and 05:51 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no
  report. The last check was a re-check (V-NET-019), so this one is an OPEN row: V-TER-015 (P0; no task names it; it
  depends on V-TER-011, which is OPEN). Requirement: "Every tree trunk thicker than 10 cm is solid to players, bots,
  vehicles and bullets, and foliage hides players without blocking bullets." Acceptance (`docs/final-vision.md:1801`):
  [cpu] "A data check confirms every tree in `ctx/veg.bin` and the zone props with trunk diameter over 10 cm has a
  collider in the collision bake."
- **This machine.** On AC (80 %), High Power. The data check runs in Node; the audit below ran in headless Chrome
  through `tools/hifi/ft-lock.sh`.
- **The data check (new; `.agyfleet/verifier-tools/vter015-trees.mjs`, under 1 s, rc 1).** It loads the committed bake
  the way the server does (`packages/server/src/world.ts` `loadCollisionWorld`, which checks the sha256: `c1ea2c885429`,
  104,728 boxes and prisms over the physics bounds x −3350..800, z −2900..2450). It reads all 65,515 records of
  `packages/saltline/public/campus/ctx/veg.bin` and the 5,488 props of `data/zones/hifi-campus.json`, and replays which
  veg.bin trees `loadContextTrees` keeps (`packages/saltline/src/campus/vegetation.js:361-401`: inside `zone.ring`,
  outside the Celery Bog block, more than 2.5 m from a zone tree, not blocked by colliders, hard areas or fields). It
  does not replay the hotspot covers (`hotspotCovers`, `hifi/hotspots.js:1065`) or the plaza areas six modules add while
  they build; both need the built modules. So its 58,207 candidates are a superset of what is drawn (left out: 1,798 in
  the bog block, 4,158 near a drawn zone tree, 1,325 at a covered zone tree and 27 blocked). Trunk diameter is the drawn
  trunk's, 2 × 1.1 × trunkR × s × sx, with the species and scales `buildWalkTrees` gives each tree
  (`env/trees.js:590-595`). A tree has a collider when a box or prism that stops players and bullets (not `playerOnly`,
  not `hitOnly`) holds its trunk axis 1.0 m above the bake's terrain.
  - Over 10 cm: every candidate except 321 understory trees. The understory runs 0.08 to 0.41 m across, woods 0.29 to
    1.33 m and street trees 0.23 to 1.10 m.
  - **Play area** (`zone.bounds` and the two `PLAY_LOBES`, `packages/saltline/src/campus/hifi/index.js:51`): 23,359
    candidates over 10 cm. 23,240 hold a `collision-fixes.json` trunk box and 5 another collider; **114 have none**
    (woods 3, scrub 18, street 22, yard 21, understory 50), for example a 0.57 m street linden at (406.25, 392.75) and a
    0.61 m woods locust at (−1689.25, −215.00). 23,019 of the 23,245 with a collider stop all four of the server's level
    rays at 1.2 m (`World.raycast`).
  - **Walled** (inside the physics bounds but behind the lobe walls, `hifi/index.js:143-147`): 6,641 over 10 cm, none
    with a collider. Players can't reach them. The walls are `playerOnly` (`:254`), so a bullet fired over them meets
    nothing at these trunks.
  - **Outside the physics bounds:** 27,886 over 10 cm. The bake has no boxes there except 1,010 trunk boxes along its
    edge, so 26,876 have none.
  - **Zone props:** the 4,163 the game draws all hold their 0.7 m box (`packages/saltline/src/campus/index.js:78-84`).
    The 1,325 under hotspot covers are not drawn (`hifi/index.js:216`), and 732 of them have no collider (644 in the
    play area).
  - Total: **34,363 trees over 10 cm with no collider at 1.0 m**, so the line fails as written.
- **Are the play-area misses drawn? The game's own audit says no, for the 33 it covered.** I ran
  `tools/hifi/ft-lock.sh node tools/collision-audit/audit.mjs --out /tmp/ftv-audit-t36 --squares <rectangle>`
  (`--resume` after the first) over four rectangles: 31 squares of 64 m holding 33 of the 114. That run (05:42–05:44,
  rc 0 each) audits the world as it ships, with the interiors built. Then the same squares with `--raw`, without
  `collision-fixes.json` (05:44–05:47, rc 0). `tools/collision-audit/page.js` voxelises what the page draws (a mesh
  named trunk or bark is solid, `page.js:89`) and floods where a body can stand. A new script,
  `.agyfleet/verifier-tools/vter015-audit-check.py`, looks within each trunk's radius + 0.25 m for a wall cell (drawn
  solid the flood walks up to) or a tall cut (a standing place inside drawn solid) whose mesh is in the trees' group
  `campus_trees` (`vegetation.js:461`).
  - Without the corrections, all 153 judged veg.bin trees whose collider is a `collision-fixes.json` trunk box show a
    drawn trunk the flood walks into, down to 0.103 m across. So the check does see drawn trunks.
  - In both runs the 33 misses show nothing drawn at their trunks, and neither do the 62 covered zone props with no
    collider in those squares. With the corrections, no judged tree can be walked into.
  - The other 81 misses were not audited one by one. Turn 34's whole-map run of the same build (the V-MAP-029 section
    above) found one drawn trunk with no collider: `fixes.mjs` would add one tree trunk, and it adds one for any drawn
    trunk cells that no collider blocks (`tools/collision-audit/fixes.mjs:403-416`).
- **Not tested by the line:** the foliage half (hides players, doesn't block bullets). The line checks bake colliders
  only, not bots or vehicles.
- **Note.** `docs/alt/context.md:58-61` says `loadContextTrees` keeps the trees in the zone bounds and that the extra
  trees are left out of collision (agreed with world). Today the bake carries 24,854 trunk boxes from
  `collision-fixes.json` `trees.add` (the audit's trunk rule), and the code keeps the whole ring
  (`vegetation.js:364-366`); its own comment at `:359` also says the zone bounds.
- Logs: `.agyfleet/verifier-data/8782b502/vter015-trees-t36.txt`, `vter015-trees-list-t36.txt` (every play-area miss),
  `vter015-audit-t36.txt`, `vter015-audit-raw-t36.txt` and the two run logs, and the tools `vter015-trees.mjs` and
  `vter015-audit-check.py` in `.agyfleet/verifier-tools/` (branch `agy/ft-verifier-atharv`).
- **Verdict: V-TER-015 stays OPEN.** The line asks for every tree in `ctx/veg.bin` over 10 cm, and 34,363 have no
  collider: 114 candidates in the play area (none of the 33 audited is drawn), 6,641 behind the lobe walls and 26,876
  beyond the bake, plus 732 zone props under hotspot covers. No task names the row. What the line should count is the
  owners' call; I have asked them in `QUESTIONS.md` (see the gap item below).

### Re-check: V-GAME-005 (random VERIFIED pick while dev is idle; CPU only)

- **Why this check.** At 06:06 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report. The last
  check was an OPEN row (V-TER-015), so this one is a re-check. A `crypto.randomInt` draw without replacement among the
  three VERIFIED requirements not yet re-checked today (V-DONE-008, V-GAME-005 and V-GAME-021) gave V-GAME-005 (P0;
  T-0004 is done; it depends on V-GAME-004, which is MERGED). Acceptance (`docs/final-vision.md:3103-3104`): [cpu] "From
  rest, sprint input reaches 6.4 m/s within 0.2 s; releasing all input stops the player within 0.25 s." and [cpu] "A
  player dropped from 200 m never exceeds 40 m/s downward."
- **This machine.** On AC (80 %), High Power. Everything here runs in Node.
- **vitest: 21 of 21 passed, as on 12-08** (06:06, `packages/sim/test/saltline/vision-movement.test.ts`). The V-GAME-005
  block (`:565-624`) checks the six constants of `VISION_MOVE_TUNING` with `toBe` (`:567-572`). Then, on a rig built
  with `createVisionTuning()` (`:91`), it checks 6.4 m/s from rest within 0.2 s (`:579-587`), a stop within 0.25 s
  (`:589-601`), and a 200 m drop whose downward movement per tick stays at or under 40 + 1e-9 m/s and is
  `toBeCloseTo(40, 3)` (`:604-623`).
- **Probe: the same output as on 12-08** (`.agyfleet/verifier-tools/vgame005-probe.mjs`, 06:06, rc 0, RESULT PASS; its
  116 lines are byte for byte those of the 12-08 18:57 run). With the runtime `DEFAULT_TUNING`, `createVisionTuning()`
  and `VISION_TUNING`, all 152 runs per tuning (19 yaws × 4 sprint inputs × 2 releases) reach 6.4 m/s at tick 12
  (0.2000 s) and stop at tick 15 (0.2500 s), and no drop moves down faster than 40 m/s in any tick. The campus runs at
  the spawn and the 11 arena centres match 12-08's too, including the client's known gap at Union (V-GAME-016's wrapper;
  `verify/2026-12-08-atharv-m5pro.md:401-409`).
- **Mutation check (new; `.agyfleet/verifier-tools/vgame005-mutation.mjs`, 06:11-06:14, rc 0).** It makes 11 one-line
  changes in `.devbuild`, one at a time, and undoes each with `git checkout --`. Each runs against the vision-movement
  test and the probe. When the test passes, and for the unchanged control, it also runs the rest of `packages/`: the 52
  test files outside `packages/server` (1,512 tests), then, if they pass, the 13 in `packages/server` (358 tests). The
  control passes everything.
  - The test catches each of the six constants of `DEFAULT_MOVE_TUNING` (`player.ts:113-119`: ground acceleration 30,
    deceleration 24, air acceleration 12, air drag 0.5, gravity 20 or terminal speed 41) and the loss of the
    terminal-speed clamp (`:612`; the 200 m drop then reaches 91.17 m/s). The probe catches each of these too.
  - Braking at `accelGround` (34) instead of `decelGround` (26) when no input is held (`:574`): the test passes, since
    the player now stops at tick 12 (0.2 s), inside the line's 0.25 s, and the constant is unchanged. The probe catches
    it (the stop no longer falls by 26/60 m/s a tick), and so do the six golden-trace tests in `determinism.test.ts`
    (course, harbour and campus, each within 1e-6 m and bit for bit).
  - Air control at `accelGround` instead of `accelAir` (`:576`): the test and the probe pass (no acceptance line covers
    air control; the probe only reports it). The same six golden-trace tests catch it.
  - The runtime `DEFAULT_TUNING` with a move table of its own, ground acceleration 20 (`tuning.ts:35`;
    `DEFAULT_MOVE_TUNING` and the vision tunings unchanged): the test passes, because its rig uses the vision tuning. At
    20 m/s² the game would take 6.4 / 20 = 0.32 s to reach 6.4 m/s, over the line's 0.2 s. The probe catches it, and so
    do the six golden-trace tests (they step `DEFAULT_TUNING`, `determinism.test.ts:403`) and the bot test "aims
    mid-body at a crouched target…" (`bots.test.ts:461`).
  - The server `Room`'s default tuning with ground acceleration 20 (`packages/server/src/room.ts:372`; the sim's tables
    unchanged): the test and the probe pass (the probe steps the sim, not a `Room`). Three `room.test.ts` tests catch
    it: the client-replay test (`:335`), the idle-bot test (`:905`) and the late-command test (`:1585`).
  - So every change tried fails at least one of the 65 test files under `packages/`, all of which `pnpm test` runs
    (`vitest.config.ts`). The vision test pins the six numbers and the drop; the golden traces, the bot test and the
    room tests pin where each number is used. Each file was restored and checked clean.
- **Notes, as on 12-08 (not failures).** The requirement's "0.6 /s air drag" is applied as a straight 0.6 m/s² in the
  sim and in the original; the owners' question (`QUESTIONS.md`, 2026-12-09T00:01:32Z) is still open, and no acceptance
  line tests air control. At 60 Hz both times are met with no margin (12 ticks = 0.2000 s, 15 ticks = 0.2500 s). Whether
  the movement rows also judge the shipped client paths is the open question of 2026-12-09T07:40:06Z.
- Logs: `.agyfleet/verifier-data/8782b502/vgame005-vitest-t37.txt`, `vgame005-probe-t37.txt`,
  `vgame005-mutation-t37.txt` and `vgame005-suites-control-t37.txt` (two whole-suite timing runs before the tool), and
  the tool `.agyfleet/verifier-tools/vgame005-mutation.mjs` (branch `agy/ft-verifier-atharv`).
- **Verdict: V-GAME-005 stays VERIFIED.** Both lines pass in the test and in the probe, with the 12-08 numbers. T-0004
  is done, and V-GAME-004, which it depends on, is MERGED, not REGRESSED.

### OPEN row checked while dev is idle: V-MAP-013 (reference photo library): not scored

- **Why this row.** At 06:28 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report. The last
  check was a re-check (V-GAME-005), so this one is an OPEN row. V-MAP-013 is P0, no task names it (grep of `tasks/`)
  and its only line is [cpu]. It depends on V-MAP-011, which is OPEN (written up today) and does not block a score.
- **The line** (`docs/final-vision.md:685`): [cpu] "A node check counts photos per id against the tier minimum and
  verifies each photo has a pose entry (x, y, z, yaw, pitch, fov)." The Requirement (`:683`) wants at least 12 real
  photographs per hero building and 3 per medium building, under `reference/hifi/<id>/` or `reference/alt/<id>/`, with
  the camera position and heading of each photo recorded.
- **Tool:** `.agyfleet/verifier-tools/vmap013-photos.mjs <checkout>` (new; 0.4 s; rc 1 = FAIL). Hero ids are the 159
  backticked ids of the §3.4–§3.12 Requirement texts that have a hotspot module, as in the V-MAP-021 write-up; medium
  buildings are the zone's 1,400 colliders with `tier: medium`. It counts the image files in each id folder (subfolders
  included, distinct by sha1, leaving out names that say rendering, plan, overlay, grid or diagram). It also walks every
  tracked JSON, CSV and YAML file for an object that names a photo and holds a pose.
- **Fails (not built): no photo has a pose entry.**
  - None of the 1,483 images under the two folders has one. The 295 tracked JSON, CSV and YAML files hold 901 camera
    poses, but these are render poses keyed by shot name (`tools/hifi-poses/*.json`, `tools/hotspot-poses.json` and the
    nine `reference/hifi-v2/interiors/*/poses.json`), and none names a photo.
  - The only per-photo pose logger is `reference/hifi/g5-farwest/sv.mjs:14`. For each Street View frame it fetches, it
    writes x, z, heading, pitch and fov (no y) to `sv/log.json`; neither the log nor the frames are in the repo. The 33
    `reference/hifi-v2/exteriors/<id>/style-sheet.md` files give each photo a compass face (for example
    `union/style-sheet.md:8-17`), not a pose.
  - No tool counts photos per id or reads photo poses (git grep of `tools/`, `scripts/` and `packages/map-tools/`).
- **The counts fail too.**
  - V-MAP-021 makes every building named in §3.4–§3.12 hero (`:737`), but rows there put 24 of the 159 ids at "medium
    tier or better" (lines 883, 920, 1016, 1028, 1079, 1188, 1306, 1313, 1326, 1339, 1389, 1395 and 1401) and 4 at
    "medium or low tier" (line 1408). Asked in `QUESTIONS.md`. Both readings fail.
  - With all 159 at 12, 44 reach it and 115 do not. With the rows' tiers (12 for hero, 3 for medium, none for low), 48
    reach their minimum. Of the 131 ids the rows leave hero, 44 have 12 or more and 34 have no folder or no image. None
    of the 24 medium ids has 3: `cov-chas` and `cov-haas` have 2; `cov-crtn`, `cov-tel` and `props-police` have 1; the
    rest have none.
  - Signature landmarks: `belltower` (14), `ross-ade` (15), `elliott` (22), `arms` (28) and `mackey` (34) have 12 or
    more. `union` has 6, `engineering-fountain` and `hovde` have 11 each and `university-hall` has none. The Unfinished
    Block P has no id (V-MAP-134, `:1488`).
  - Some photos sit under other names. `reference/hifi/walc/` holds only `make-textures.py`; WALC's 8 photos are in
    `reference/hifi-v2/exteriors/walc/`. University Hall's are in `reference/alt/univ/`, and others are in
    `alt/psych-sci`, `alt/agmall`, `alt/fst`, `alt/dp` and so on. Counting those folders and
    `reference/hifi-v2/exteriors/<id>/` as well, 64 of the 159 reach their row-tier minimum.
  - Medium buildings: none of the 1,400 colliders has a folder. Their ids are OSM ids such as `way/71497486`. The 36
    folders that are not a hero id hold hero photos under another name (`alt/univ`, `alt/psych-sci`), buildings with no
    id in §3.4–§3.12 (`alt/bailey`, `alt/dudley`, `alt/city-hall`) or whole areas (`alt/downtown`, `alt/dorms-w`,
    `alt/greek`, `alt/campus`). None is named by a zone id, and nothing records which building an area photo shows. The
    zone's 1,400 `medium` colliders also include the hero footprints (V-MAP-021 write-up), so the medium list waits on
    V-MAP-021.
  - Not checked: what each photo shows (four elevations, every main entrance, a roof or aerial view, two material
    close-ups, a night shot). The file names do not say it reliably, and the line does not ask for it.
- Log: `.agyfleet/verifier-data/8782b502/vmap013-photos-t38.txt` (branch `agy/ft-verifier-atharv`).
- **Verdict: OPEN, not scored.** The pose half is not built, and the counts fall short under either reading of the
  tiers.

### Re-check: V-GAME-021 (random VERIFIED pick while dev is idle; CPU only)

- **Why this check.** At 06:48 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report. The last
  check was an OPEN row (V-MAP-013), so this one is a re-check. A `crypto.randomInt` draw between the two VERIFIED
  requirements not yet re-checked today (V-DONE-008 and V-GAME-021) gave V-GAME-021 (P0; T-0004 is done; it depends on
  V-GAME-005, VERIFIED and re-checked above). Acceptance (`docs/final-vision.md:3218`): [cpu] "A drop that lands at
  16 m/s deals 21 damage; a drop landing at 12 m/s deals 0."
- **This machine.** On AC (80 %), High Power. Everything here runs in Node.
- **vitest: 21 of 21 passed, as on 12-08** (06:50, `packages/sim/test/saltline/vision-movement.test.ts`). The V-GAME-021
  block (`:1050-1086`) checks `computeFallDamage` at 16, 12 and 13 m/s with `VISION_MOVE_TUNING` (`:1052-1054`). On a
  rig built with `createVisionTuning()` it lands a player through `stepPlayer` at exactly 16 m/s (21 damage, health 79)
  and 12 m/s (0, health 100) (`:1057-1077`), and drops one from 3.9 m unhurt (`:1080-1084`).
- **Probe: the same output as on 12-08** (`.agyfleet/verifier-tools/vgame021-probe.mjs`, 06:50, rc 0, "acceptance lines:
  PASS"; its 37 lines are byte for byte those of 12-08's `vgame021-probe.txt`). `computeFallDamage` gives 0 at 12 and
  13 m/s and 21 at 16. With the runtime `DEFAULT_TUNING` and with `createVisionTuning()`, a 6 m drop lands at 15.925 m/s
  for 20.475 damage, the lowest drop that hurts is 3.993 m, and a 200 m drop never moves down faster than 40 m/s in a
  tick.
- **Mutation check (new; `.agyfleet/verifier-tools/vgame021-mutation.mjs`, 06:53-06:55, rc 0).** It works like the
  V-GAME-005 one above, with five one-line changes, each undone and checked clean. The control passes everything.
  - Threshold 12 instead of 13 (`player.ts:134`) or 6 per m/s instead of 7 (`:135`) in `DEFAULT_MOVE_TUNING`: the test
    and the probe catch both (16 m/s deals 28, or 18).
  - A landing that no longer applies the damage it computes (`player.ts:643`): the test catches it (its 16 m/s landing
    deals 0). The probe passed: it gated only `computeFallDamage` with its default table and the 200 m drop, and printed
    the drops' damage (all 0) as information.
  - The runtime `DEFAULT_TUNING` with a move table of its own at 6 per m/s (`tuning.ts:35`; `DEFAULT_MOVE_TUNING` and
    the vision tunings unchanged): the test and the probe pass. Five tests outside the server catch it:
    `player.test.ts`'s "hurts on a landing faster than the damage speed" (`:467-480`; it steps `DEFAULT_TUNING` and
    expects `DEFAULT_MOVE_TUNING`'s 7 per m/s: its 10 m drop dealt 44.85, not 52.325) and the four course and harbour
    golden-trace tests in `determinism.test.ts`.
  - The server `Room`'s default tuning at 6 per m/s (`packages/server/src/room.ts:372`; the sim's tables unchanged):
    nothing caught it. The test, the probe and all 65 test files under `packages/` passed. Production builds its rooms
    this way (`createRoomFactory({ world, fillBots })`, `main.ts:78`, so a room takes `DEFAULT_TUNING`), and `Room.step`
    steps every seat with that tuning (`room.ts:717`, `:763`). One server test drops a seat from 30 m in a room with
    this default tuning and expects a lethal fall (`room.test.ts:1480-1504`, `ElimCause.FALL`); a 30 m drop kills at 6
    per m/s too, so it passed. None of the 13 mentions `fallDamage` or `landSpeed`, and none imports `main.ts`.
    (Corrected at 07:09: this first said that no server test checks fall damage.) Gap item below.
- **Probe extended (06:57).** It now also checks the line with each tuning's own move table: `computeFallDamage` at 16
  and 12 m/s, and a `stepPlayer` landing at exactly 16 and 12 m/s set up like the test's. It does this for
  `DEFAULT_TUNING`, `createVisionTuning()` and a room built as `main.ts:78` builds it, on the campus collision world.
  All three pass: 21 damage and health 79 at 16 m/s, 0 and 100 at 12 m/s. Its first 36 lines are still the 12-08 ones
  byte for byte. It copies `main.ts`'s factory call rather than running `main.ts`, so it prints that line: a tuning
  passed there would change the output, not the verdict. Run again with it (06:57-06:59, rc 0), the mutation check shows
  the probe catching all five changes.
- **Note, as on 12-08 (not a failure).** The Requirement's examples still don't quite match its formula at gravity 21:
  a 10 m drop deals 52.325, not about 39 (39 takes 8.193 m), and a 4 m drop deals 0.875, not nothing
  (`verify/2026-12-08-atharv-m5pro.md:38-45`). The line is what is scored.
- Logs: `.agyfleet/verifier-data/8782b502/vgame021-vitest-t39.txt`, `vgame021-probe-t39.txt` (the 12-08 probe),
  `vgame021-probe-t39b.txt` (the extended probe, the reference from now on), `vgame021-mutation-t39.txt` (with the 12-08
  probe) and `vgame021-mutation-t39b.txt` (with the extended one), and the tools `vgame021-probe.mjs` and
  `vgame021-mutation.mjs` in `.agyfleet/verifier-tools/` (branch `agy/ft-verifier-atharv`).
- **Verdict: V-GAME-021 stays VERIFIED.** The line passes in the test and in the probe, with the 12-08 numbers, and also
  with the tuning a production room steps with. T-0004 is done, and V-GAME-005, which it depends on, is VERIFIED.

### OPEN row checked while dev is idle: V-MAP-022 (true heights): not scored

- **Why this row.** At 07:15 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report. The last
  check was a re-check (V-GAME-021), so this one is an OPEN row. V-MAP-022 is P0, no task names it (grep of `tasks/`)
  and its only line is [cpu]. It depends on V-MAP-021, which is OPEN (written up today) and does not block a score.
- **The line** (`docs/final-vision.md:745`): [cpu] "A node check over the zone counts height sources and fails if any
  detailed-area building has source `default`; a spot check of 30 buildings against LiDAR agrees within 0.5 m." The
  Requirement (`:743`) wants eave and roof heights from LiDAR ("3DEP p90 within the footprint, ±0.3 m of survey"), OSM
  levels × 3.6 m only where LiDAR is missing, and no type-default height in the detailed area. That area (V-MAP-003,
  `:605`) is x −3350…+800, z −1460…+2450, plus the Celery Bog lobe (x −2600…−1200, z −2600…−1400) and the Lilly lobe
  ("x −2050…−1600 to z −2900", read here as z −2900…−2600).
- **No check in the repo.** The zone bake (`packages/map-tools/src/alt-bake-zone.py`) gives each collider an `hsrc`:
  `lidar` from campus.json's `heightLidar`, `osm` from a height tag, `levels` (`lv * 3.6 + rl * 2.5`, plus 0.8 m on
  kinds outside `HOUSEY`, `:126-133`), otherwise `default` from `DEFAULT_H` (`:118-122`, 6.5 m for kinds it does not
  list), and `fix` from `footprint-fixes.json` (`:164`, `:208`). It prints `Counter(hsrc)` over all colliders (`:220`)
  and fails on nothing. `tools/alt-world/bldg-lidar.py` measures the buildings in a box but checks nothing. No test
  checks height sources (git grep): only the zone, the bake, three hotspot files, `env/ctx-massing.js`, `bldg-lidar.py`
  and docs name `hsrc`; no test file names `DEFAULT_H` or `building:levels`; the two that load the zone
  (`campus/index.test.ts`, `weapons-rig.test.ts`) check no heights; and `packages/map-tools/src/map.test.ts:8-13` checks
  only that `heightLidar` is set where a sample exists.
- **Part 1, tool:** `.agyfleet/verifier-tools/vmap022-heights.mjs <checkout>` (new; rc 1 = FAIL). It reads
  `data/zones/hifi-campus.json`, places each collider by the bake's vertex-mean centroid and counts `hsrc` per region.
  It also lists the defaults by kind, size and tier, and the ids that hotspot files name.
- **Part 1 fails: 927 detailed-area buildings use a type default** (rc 1).
  - The zone has 5,412 colliders: 1,359 `lidar`, 39 `fix`, 52 `levels`, 1 `osm` and 3,961 `default`
    (`docs/alt/world.md:14` still says 5 fixes and 3,995 defaults). Of the 2,179 in the detailed area, 1,189 are
    `lidar`, 39 `fix`, 23 `levels`, 1 `osm` and 927 `default`: 641 in the box (of 1,886 buildings) and 286 in the Celery
    Bog lobe (of 293; the other 7 are `levels`). The Lilly lobe holds no building. The ring outside holds 3,034 more
    defaults, which the line does not count; 19 of them have a corner inside the detailed area.
  - Of the 927, 719 carry the bake's house flag, 37 have a name and 289 are tier medium. By kind: `yes` 382 (6.5 m),
    `house` 356 and `detached` 69 (7.5 m), `apartments` 43 (12 m), `university` 23 (14 m), `residential` 20 (8 m), then
    garages, hangars, sheds, schools and two each of industrial, stadium and dormitory. 618 footprints are under 260 m²,
    255 are 260–1,000 m² and 54 are larger.
  - The largest: an unnamed `stadium` relation (relation/8706157, 17,750 m², 25 m), the Purdue Football Performance
    Complex (way/128488700, 6.5 m), Lynn Hall of Veterinary Medicine (14 m), an apartment block in the Celery Bog lobe
    (way/449547866, 12 m), Saab West Lafayette (8 m), the Physical Facilities Service Building, the Wade Utility Plant
    and Bowen Laboratory (14 m each), and Harrison and McCutcheon Halls (15 m).
  - Even the campus box of the repo's own LiDAR pass (x −1350…340, z −900…760; `docs/alt/world.md:162-166`) still has 26
    defaults: the stadium relation, Harrison, McCutcheon and Hansen Halls, a `school` (way/301841610), six `yes` and
    eleven `residential` buildings between x −640 and −275, z −895 and −760, and four houses. That pass measured the
    box's default, levels and OSM-height buildings but skipped the 32 that a hotspot replaces at runtime (`:164`), and
    `:590` says every non-hotspot building in the box now has a LiDAR or storey height. 12 of the 26 ids appear in
    hotspot files.
  - Hotspots: a module replaces a zone building at runtime by id, by its `replaces` list or by covering more than 30 %
    of it (`packages/saltline/src/campus/hifi/hotspots.js:730-733`). 232 of the 927 ids appear as literals under
    `packages/saltline/src/campus/hotspots/` (the cover rule is not modelled); leaving those out still leaves 695. The
    line counts the zone, where all 927 say `default`. The one hotspot data file with height sources,
    `hotspots/data/alt-academic-eng-dp.json`, has 122 `default` entries of its own (47 `lidar`, 26 `levels`, 17
    `cover`).
- **Part 2, tool:** `.agyfleet/verifier-tools/vmap022-lidar.mjs <checkout> <cache> <laz-perf dir> <seed> [n] [pool]`
  (new). It reads the USGS 3DEP Indiana 2017 point cloud that `heights.py` and `bldg-lidar.py` use (the public EPT
  `IN_Statewide_Opt2_B2_2017` on S3), decodes it with `laz-perf` from npm and draws n colliders with a seeded shuffle.
  For each it computes both "p90 within the footprint" statistics the repo uses, and scores the zone's roof (`topY`,
  plus the rise on the six hip roofs; none was drawn) against each within 0.5 m:
  - returns p90, as `bldg-lidar.py` takes it: the non-ground returns inside the footprint shrunk by 0.75 m (classes 7, 9
    and 18 dropped), minus the median ground return 4–20 m outside;
  - DSM p90, as `heights.py` takes it (the source of `heightLidar`, `:3-4`, `:20`, `:70`): p90 of the highest return in
    each 1 m cell the footprint touches, minus the median bare-earth cell within 15 m of its bbox.
  - A building with under 10 ground returns, 20 or fewer inside, or `cover` under 0.5 has no usable LiDAR and is not
    scored (none so far). Check of the port: for the four buildings `docs/alt/world.md:162` quotes, returns p90 gives
    the doc's numbers (Wang 23.8, Lyles-Porter 17.0, FUSE 20.0, Dauch 14.9), and DSM p90 gives 23.9, 17.2, 20.3 and 14.8
    against the zone's 23.9, 17.2, 20.2 and 14.8.
- **Part 2 fails: 19 of 30 agree by returns p90, 23 of 30 by DSM p90** (seed 638180783 over all 2,179; 176 EPT nodes,
  39.5 MB; every building had usable LiDAR, cover 0.57–0.97).
  - By height source (returns / DSM): `default` 5/11 and 5/11, `lidar` 14/18 and 18/18, `levels` 0/1 and 0/1.
  - The six defaults that miss both: Harrison Hall (15.0 m against 20.9 / 21.1), way/278460782 (6.5 against 7.3 / 7.0),
    way/1089876883 (6.5 against 18.8 / 20.1), way/450613474 (a house, 7.5 against 6.4 / 6.4), way/1097001904 (6.5
    against 19.8 / 21.3) and way/1097000916 (6.5 against 5.1 / 5.0). The Niswonger Aviation Technology Building
    (`levels`, 8.0 m) misses with 8.6 / 8.9, although the 2017 flight covers it (cover 0.97): the bake uses levels
    wherever campus.json has no `heightLidar`.
  - The four `lidar` misses by returns p90 agree by DSM p90 (Helen R. Johnson Hall: 12.0 against 8.2 / 11.9;
    way/860903232, way/1121116092 and way/1089873414).
  - Trees: eight rows have p98 more than 2.5 m over p90, or p90 over 10.5 m on a house or a footprint under 260 m² (the
    test of `docs/alt/world.md:165`). Without them, returns p90 gives 18/22. Seven of the 11 misses are among them,
    including Harrison Hall and two 130–150 m² `yes` buildings whose p50 is 7.7 and 5.3 m but p90 18.8 and 19.8 m: there
    p90 may be canopy and the 6.5 m default nearer the roof. The other four misses (way/278460782, way/860903232,
    way/450613474 and way/1097000916) are not tree rows.
- **Control: 30 `lidar` buildings** (seed 482482165): returns p90 20/30, DSM p90 27/30 with a median |diff| of 0.06 m.
  So the zone's `lidar` heights are `heights.py`'s DSM p90, and the port reproduces them. The three DSM misses
  (way/1121116136 +0.73 m, way/968223042 −0.61 m, way/1089875327 +1.57 m) may come from the grid origin or footprint
  edits (not followed up). Seven of the ten returns-p90 misses are tree rows under 260 m², and on six of them the zone
  height is within 0.5 m of p98 or above it: way/1089875352 (69 m², p50 5.4 m) is 23.0 m, way/1117019143 (116 m², p90
  7.6 m) is 16.8 m and the detached house way/860896153 (p50 7.2 m) is 20.3 m. way/1089875353 (51 m², p50 3.4 m)
  "agrees" at 17.6 m against a p90 of 17.2 m.
- **Tree context:** among the detailed area's `lidar` heights, 127 of the 326 dwellings (house, detached, semidetached)
  are over 10.5 m (up to 23.0 m), and so are 315 of the 795 footprints under 260 m². The repo's own LiDAR pass used
  p50 + 1.5 m for such buildings and kept houses to 4–9.5 m (`docs/alt/world.md:165`; 18 entries in
  `packages/map-tools/data/footprint-fixes.json` give that reason), but `heights.py`, which made the `lidar` heights,
  takes strict p90. Which statistic the line means decides the spot check. Today it fails under both, because of the
  defaults. Asked in `QUESTIONS.md`.
- **Side notes.** 14 of the 23 detailed-area `levels` heights are 0.8 m over levels × 3.6 m (the bake's allowance for
  non-house kinds, `alt-bake-zone.py:132`) and 9 are exact; the Requirement says levels × 3.6 m. The one `osm` building
  (way/301841838, 4 m from `height=4`) uses a source the Requirement does not list. Not checked: "±0.3 m of survey", and
  eave heights apart from roofs (the line tests neither).
- Logs: `.agyfleet/verifier-data/8782b502/vmap022-heights-t40.txt`, `vmap022-lidar-all-t40.txt` (the sample),
  `vmap022-lidar-lidar-t40.txt` (the control) and `vmap022-lidar-portcheck-t40.txt` (`--ids` with the four buildings),
  and both tools in `.agyfleet/verifier-tools/` (branch `agy/ft-verifier-atharv`). The EPT tiles are cached outside the
  repo; `laz-perf` 0.0.7 sits in `/tmp/ftv-lazperf` (npm, no sudo).
- **Verdict: OPEN, not scored.** 927 detailed-area buildings use a type default, and the spot check agrees on 19 or 23
  of 30, depending on the p90.

### Re-check: V-DONE-008 (random VERIFIED pick while dev is idle; CPU only)

- **Why this check.** At 07:56 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report. The last
  check was an OPEN row (V-MAP-022), so this one is a re-check. V-DONE-008 was the one VERIFIED requirement not yet
  re-checked today, so there was nothing to draw between. Its acceptance (`docs/final-vision.md:6504`) is one [cpu]
  line: "`node tools/swarm/vision-lint.mjs docs/final-vision.md --release` exits 0 and reports no open-decision
  blockquotes." Neither file has changed since the 12-08 re-check (`verify/2026-12-08-atharv-m5pro.md:233-281`):
  `docs/final-vision.md` last changed in `3c6fa189` and `tools/swarm/vision-lint.mjs` in `60069fc1`.
- **This machine.** On AC (80 %), High Power. Everything here runs in Node.
- **Acceptance line: PASS, as on 12-07 and 12-08** (07:57, rc 0): 880 requirements (P0 340, P1 396, P2 144),
  0 DECISION NEEDED, 0 errors and 4 human-only warnings (V-MAP-019, V-DONE-014, V-DONE-015, V-DONE-017). Below its
  header line, the output is the 12-08 file line for line.
- **vitest: 18 of 18 passed** (08:00): `tools/swarm/vision-lint.test.ts` (7) and `tools/vision-check.test.ts` (11). One
  case in each pins the release error, on `> DECISION NEEDED (Q3): …` (`vision-lint.test.ts:46-51`, which also checks
  that a draft allows it) and on `> **DECISION NEEDED**: …` (`vision-check.test.ts:164-167`). And
  `vision-check.test.ts:323-340` lints the real vision with `release: true` and expects no errors and 0 DECISION NEEDED
  (it ran; nothing was skipped).
- **Wider net: the same output as on 12-08** (`.agyfleet/verifier-tools/vdone008-scan.mjs`, 07:57, rc 0, with and
  without `--all` byte for byte the 12-08 files): no blockquote of any kind, 4 benign undecided-marker lines, all 45
  facts of the 13 §0 decisions stated in requirements, and the same 6 flagged sentences, read on 12-08 (all benign).
- **Mutation check of the gate (new; `.agyfleet/verifier-tools/vdone008-mutation.mjs`, 07:59, rc 0).** It inserts
  open-decision text under V-WX-001's Requirement in a temp copy of the vision, then runs the lint with and without
  `--release` and the scan on the copy. The repo file's hash is the same before and after, and the copies are deleted.
  The unchanged copy passes all three. Of 18 variants:
  - **The lint catches 9.** These are the two forms the vision itself once defined, `> DECISION NEEDED (Qn): …` and
    `> DECISION NEEDED: …` (`60069fc1`, `docs/final-vision.md:97`), and the same keyword with `**` (two ways) or `*`,
    with no space after `>`, with a 3-space indent, on the second line of a `> [!IMPORTANT]` alert, and inside a code
    fence. In each, the draft run exits 0 and counts 1, and `--release` exits 1 with an "unresolved" error. The fenced
    one would fail a release too, although an example there is not an open decision: the decision pass
    (`vision-lint.mjs:134-137`) does not skip fences.
  - **It misses 8 open-decision blockquotes:** `> _DECISION NEEDED:_`, `> Decision needed:`,
    `> **Decision needed (Q9):**`, a nested `> > DECISION NEEDED`, `> **Q9.** DECISION NEEDED` (keyword not first),
    `> **Open decision:**`, `> Owners to decide:` and `- > DECISION NEEDED` (in a list item). Each passes `--release`
    with rc 0 and "0 DECISION NEEDED". The ninth miss is a plain `**DECISION NEEDED:**` paragraph, which is not a
    blockquote.
  - **The scan catches all 18** (rc 1): by its blockquote count, and by its marker list for the list item and the
    paragraph.
  - So the line passes as written, but its gate knows only the `> DECISION NEEDED` form, and since `3c6fa189` the vision
    no longer says what an open-decision blockquote looks like. Nothing is missed today: the vision has no blockquote at
    all. Gap item below.
- **Later decisions.** V-DONE-008 also says: "A later owner decision is made by editing the requirement itself." All
  five `DECISIONS.md` entries are from 12-07 (Ojas). Three are process rules: no pattern kills, with headless Chrome
  only via `tools/chrome.mjs`; files the planner must leave alone; and no Blender (also `AGENTS.md:16`). The two
  room-kit entries (`DECISIONS.md:6-7`) also set the approach, a "floor-plan" or "plan-driven" generator.
  - On dev, `tools/plans/README.md:3-4` builds each generated interior "from the official Purdue FMS floor plans (owner
    decision, 7 Dec 2026 …)". Only wall rectangles, doorways, stairs and lifts, exits and one coarse type per room leave
    the plans (`:21-26`). There are 47 layouts in `packages/saltline/src/campus/roomkit/layouts/` so far.
  - V-INT-002 (`docs/final-vision.md:2062`) still lays each generated interior out "deterministically from its footprint
    polygon, floor count, floor-to-floor height, entrance positions and building type, seeded by its OSM id", and says
    generated interiors "are themed, not faithful: no ordinary building claims to reproduce its real room plan". §4.1
    (`:2052`) keeps floor plans for the landmarks. V-INT-002 was not edited. Asked in `QUESTIONS.md`.
  - It is not a V-DONE-008 failure: the acceptance line is the lint. V-INT-002's three [cpu] lines (determinism,
    reachability and window bays, coverage) test neither the inputs nor faithfulness, so no score depends on it today.
    The Chrome rule clashes with tools that acceptance lines name and that start Chrome themselves; that is the
    Chrome-launcher question in the Gaps below.
- Logs: `.agyfleet/verifier-data/8782b502/vdone008-vision-lint-t41.txt`, `vdone008-vitest-t41.txt`,
  `vdone008-scan-t41.txt`, `vdone008-scan-all-t41.txt` and `vdone008-mutation-t41.txt`, and the new tool
  `vdone008-mutation.mjs` in `.agyfleet/verifier-tools/` (branch `agy/ft-verifier-atharv`).
- **Verdict: V-DONE-008 stays VERIFIED.** Its one line passes with the 12-07 numbers, T-0001 is done, and it depends on
  nothing.

### OPEN row checked while dev is idle: V-MAP-159 (solid furniture): not scored

- **Why this check.** At 08:18 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report. The last
  check was a re-check (V-DONE-008), so this one is an OPEN row, the next on my list of P0 rows with no task: V-MAP-159
  (it depends on V-MAP-158, which is OPEN). Requirement: "Every furniture object taller than 0.3 m, including thin
  posts, sign poles, lamp posts and bollards, collides with players, bots, vehicles and bullets." Acceptance
  (`docs/final-vision.md:1658`): [cpu] "`tools/collision-audit/audit.mjs` reports zero furniture objects above 0.3 m
  without colliders."
- **This machine.** On AC (80 %), High Power. The data check runs in Node; the audit below ran in headless Chrome
  through `tools/hifi/ft-lock.sh`.
- **The line can't be run as written.** `audit.mjs` reports standing places and cells for each 64 m square, not objects.
  It has no furniture class and no 0.3 m threshold, and it exits 0 whatever it finds (no exit code anywhere in it;
  totals at `audit.mjs:197-203`). Its flood tests a player's body only (0.5 to 1.7 m above the feet, `page.js:8-9`), not
  bots, vehicles or bullets. So I wrote a data check for the count the line asks for, and used the audit to see whether
  what it counts is drawn.
- **Furniture is walk-through by design today.** Known gap 113 (`docs/known-gaps.md:71`, 3 Dec), "Low geometry and thin
  posts have no collision": the audit's corrections give a collider only to drawn geometry at least a metre high in one
  piece, so benches, bike racks and low walls are left out, "and so is anything that fits in half a metre square (sign
  and lamp posts, porch columns)"; "The player walks through those". The code agrees:
  - `fixes.mjs:406-409` keeps thin posts walk-through ("they would only snag the player"), and `:333-337` says "a lamp
    stays walk-through". `page.js:368-378` counts a wall from 4 slabs (a metre) up: "Less is a bench or a low wall".
  - No collider comes from `packages/saltline/src/campus/hifi/street.js`, which places the world layer's lamps, benches,
    bins, bike racks, hydrants, flagpoles, fountains, picnic tables, bus shelters and phones (`:47`, `:80-93`), from
    `env/furniture.js` (their prototypes) or from `hifi/roads.js` (its street lamps, signal masts and stop signs,
    `roads.js:342-433`).
  - What the bake has for street furniture comes from `collision-fixes.json` `world.add` (`collision-fixes.js:14`:
    "boxes and prisms that belong to no module (street furniture, what is left of a massing collider)"). Its 3,511
    shapes are all at least 1 m high.
- **The data check (new; `.agyfleet/verifier-tools/vmap159-furniture.mjs`, under 1 s, rc 1).** It loads the committed
  bake the way the server does (`packages/server/src/world.ts` `loadCollisionWorld`: `c1ea2c885429`, 104,728 boxes and
  prisms). It replays `street.js`'s placement loop (`:80-93`, cut from the source, with `noRoads` as `hifi/index.js:313`
  sets it) over the 2,567 `zone.street` nodes, and turns each prototype's box from `env/furniture.js` by the yaw the
  loop gives it. Every prototype is over 0.3 m (picnic tables 0.76 m to flagpoles 9.14 m). It does not replay the
  hotspot covers (`hotspotCovers`, `hifi/index.js:201`), which need the built modules, so its 721 objects are a superset
  of what is drawn. An object has a collider when a box or prism that is not `playerOnly` reaches into its box between
  0.3 m above the bake's terrain and its top (5 cm samples). That collider is "small" when it is about the object's size
  (no side over 3 m or the object's longest side + 1 m, whichever is more), "large" when only bigger ones reach in (a
  building, a wall shape). Control: all 4,168 zone-tree trunk boxes (0.7 m) are found as small colliders.
  - **Play area** (`zone.bounds` and the two `PLAY_LOBES`, `hifi/index.js:51`): 532 objects, **468 with no collider**:
    lamps 150 of 151, bike racks 159 of 175, benches 77 of 86, bins 51 of 62, picnic tables 7 of 14, phones 12 of 12,
    hydrants 7 of 7, flagpoles 2 of 2, the fountain, and 2 of 22 bus shelters. 46 have a small collider (20 bus
    shelters, 7 picnic tables, 7 bins, 6 racks, 5 benches and a lamp) and 18 only large ones.
  - **Walled** (behind the lobe walls, `hifi/index.js:143-147`): 13 objects, none with a collider. **Outside the physics
    bounds:** 176, 166 with none.
  - Not placed by `street.js`: the 1,544 crossings, 193 stop signs and signals (left to `roads.js`, `street.js:82`), and
    297 nodes of kinds it has no prototype for (turning 84, gate 66, yield 49, bollard 44, pole 43, lift gate 7, post
    box 2, manhole 1, vending 1).
- **Does the game's own audit see the same? Yes, wherever it sees the furniture drawn.** I ran
  `tools/hifi/ft-lock.sh node tools/collision-audit/audit.mjs --out /tmp/ftv-audit-t42 --squares <rectangle>`
  (`--resume` after the first) over 6 squares of 64 m (08:26–08:29, rc 0 each): five of the eight with the most
  play-area objects with no collider in the data check (320,320, 384,320, −512,−512, −128,−192 and −64,192), and 128,320
  for a bus shelter and two benches the bake classes small. It audits the world as it ships, with the interiors built. A
  new script, `.agyfleet/verifier-tools/vmap159-audit-check.py`, takes the audit's `walk` records (a place where a body
  can stand today, with drawn solid in its own cell 0.5 to 1.7 m above the feet, `page.js:9`, `:493-495`) and `wall`
  records whose mesh is in the furniture's group `hifi_street` (`street.js:72`), inside each object's turned box grown
  by 0.18 m. It judges the 98 objects whose grown box lies wholly in the audited squares.
  - **53 show drawn furniture, and a body stands inside every one of them:** 9 of 9 benches, 30 of 60 bike racks, 8 of
    10 lamps, 2 of 2 picnic tables, 2 of 15 bins, the flagpole and the bus shelter. 10 of them (the 8 lamps, the
    flagpole and the bus shelter) also have drawn cells a metre or more in one piece next to reachable ground with no
    collider in them. None of the 30 `hifi_street` wall records in the six squares has a collider.
  - The three judged objects the bake classes small that show up drawn can be walked into too: the bus shelter at
    (185.2, 353.8), with 13 standing places inside it, and the benches at (151.5, 343.9) and (150.1, 344.2). At the
    benches the small collider is a 0.25 × 0.5 m `fix` box (84139 in the audit's `cols.json`) where the two seats
    overlap. So "small" counts colliders near an object, not objects that collide.
  - The other 45 (30 racks, 13 bins and 2 lamps) show no `hifi_street` record. Either a hotspot module covers their
    place (`street.js` leaves those to the module), or a body can't reach them, or the 0.25 m voxels miss them; the
    check can't tell which. One bin, at (−89.4, −168.7), has a `dsai` mesh at it.
- **Not tested one by one: bots, vehicles and bullets.** The bake also carries the bots' nav grid
  (`packages/server/src/world.ts:55`), and a shot stops at the first collider the world's raycast finds
  (`packages/sim/src/saltline/hitscan.ts:93`), so these 468 objects have no collider to stop either one. Module
  furniture and `roads.js`'s lamps and signs were not counted.
- **For V-MAP-158 (noted, not checked).** `street.js` has no prototype for bollards, which both rows name, so the 44
  bollard nodes in `zone.street` are not drawn by the world layer. `zone.street` has no kind for planters, newspaper
  boxes or bike repair stations. Whether a module draws any of these was not checked.
- Logs: `.agyfleet/verifier-data/8782b502/vmap159-furniture-t42.txt`, `vmap159-dump-t42.jsonl` (every placed object with
  its box and collider class), `vmap159-audit-t42.txt` and `vmap159-collision-audit-t42.txt` (the run logs), and the
  tools `vmap159-furniture.mjs` and `vmap159-audit-check.py` in `.agyfleet/verifier-tools/` (branch
  `agy/ft-verifier-atharv`).
- **Verdict: V-MAP-159 stays OPEN.** Its line needs a report `audit.mjs` doesn't make. By the data check, 468 of the 532
  `street.js` objects in the play area have no collider, and wherever the audit sees one drawn, a body stands inside it.
  Known gap 113 keeps furniture walk-through on purpose; V-MAP-159 (P0) asks for the opposite, and the vision wins, so
  this is a planner gap, not an owner question. V-MAP-158 (OPEN) blocks it as well. No task names the row.

### OPEN row checked while dev is idle: V-INT-009 (collision and navigation through interiors): not scored

- **Why this check.** At 08:49 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report. All 10
  VERIFIED rows have been re-checked today, so this is another OPEN row: V-INT-009 (`docs/final-vision.md:2111`, P0).
  It depends on V-INT-002 and V-INT-013, both OPEN, and V-INT-016, -017, -054 and -056 depend on it. Requirement:
  every interior is part of the collision bake and of both nav grids, "bots and NPCs walk in through doors, along
  corridors and up stairs to every floor", openings of 0.9 m or wider are open on both grids, and no interior room
  becomes an unreachable island. Acceptance: [cpu] "For every enterable building, a nav path search on the server nav
  grid and on the single-player nav grid finds a route from outside the main entrance to the centre of every room;
  both grids agree on which cells are open within 1%." [cpu] "A headless bot-only match with 32 bots on one landmark
  interior shows bots reaching every floor within 120 s."
- **This machine.** On AC (80 %), High Power. The data check runs in Node; the grid comparison ran in headless Chrome
  through `tools/chrome.mjs`. Both ran through `tools/hifi/ft-lock.sh`.
- **The two grids.**
  - Single-player: `modes/nav.js` `buildNav`, 2 m cells. A cell is blocked when its centre lies in a footprint or
    within 1.4 m of a footprint edge (`FOOT_R`, `nav.js:6`, `:28`). A* moves 8 ways without cutting corners, so a
    route exists exactly when both cells are in one 4-connected part. `campus/hifi/index.js:284-285` blocks every
    solid (the room kit's interior walls are footprints: `roomkit/plan.js:597`), then carves each module's `navOpen`.
    The room kit carves a corridor 0.4 m wider than each entrance, from 1.5 m outside to past its passage
    (`plan.js:850`), and a disc of radius 1.0 m at each interior door (`plan.js:852`).
  - Server: the collision bake's `level.nav`, which is the page's grid with every module built
    (`net/bake-export.js:169`, under `?bake=1`). `packages/sim/src/saltline/nav.ts` `new Nav(grid, world)` bridges
    it, opening 1,286 blocked cells where a capsule fits.
  - Both are one 2D layer, and the room kit's upper storeys are `noNav` solids (`plan.js:785`, `:832`), so no floor
    above the ground is on either grid. The 47 layouts have 64 upper floors, and 35 of them have a stair core.
- **The data check (new; `.agyfleet/verifier-tools/vint009-nav.mjs`, 6 s, rc 0).** It builds the 44 room-kit modules
  (47 layouts) through the real loader in Node, as `tools/plans/check.mjs` does, and takes each layout's prep: the
  3,293 rooms the plan builds on the ground floor (each with its largest rect), the 131 entrances (from the facade
  module's doors) and the interior door openings. It loads the committed bake as the server does
  (`packages/server/src/world.ts` `loadCollisionWorld`, `c1ea2c885429`). The bake is current for these modules: all
  3,094 cells their `navOpen` covers are open in it. Rules:
  - outside: 4 m out from the main entrance (the layout's first exit, as `check.mjs`'s entrance poses use), snapped
    to the nearest open cell within 12 rings, as `findPath` snaps;
  - A, the line as written: the cell at the centre of the room's largest rect is open and in the outside cell's part;
  - B, lenient: A, or some open cell whose centre lies in one of the room's rects is in that part;
  - C, as the bots call it: `findPath` from outside to the centre succeeds (both ends snap up to 24 m, so the goal
    may land outside the room);
  - an opening of 0.9 m or more connects when its centre cell and the cells 1.5 m to either side along its normal
    are open and in one part.
- **Results** (single-player grid / server grid):
  - **Rooms passing A: 1,143 of 3,293 (34.7 %) / 1,430 (43.4 %).** B: 1,321 (40.1 %) / 1,709 (51.9 %). C: 1,500
    (45.6 %) / 2,092 (63.5 %); where C passes and A fails, the goal snapped 1.0 to 5.2 m / 1.0 to 6.8 m from the
    room's centre (medians 2.2 and 2.3 m). Room centres in the campus's main part: 965 / 1,313.
  - **No layout has every room passing A on either grid.** Closest on the server grid: owen 172 of 173, hamp 133 of
    135, cov-haas 58 of 60, cov-fprd 25 of 27 and hull-band 5 of 6. Lowest: cov-push 0 of 75 and cov-tel 0 of 24 on
    both, cov-heine 0 / 6 of 98, peirce 0 / 3 of 54, cov-chas 1 / 4 of 45 and young-hall 2 / 4 of 90. agad has 0 of
    69 on the single-player grid and 66 on the server's.
  - **Why rooms fail:** 1,474 / 1,437 have the centre cell blocked, and 676 / 426 have it open in another part. By
    the short side of the room's largest rect: under 2.8 m, 1,830 rooms, centre blocked in 949 / 920; 2.8 to 4.8 m,
    1,252 rooms, 522 / 514; 4.8 m or more, 211 rooms, 3 / 3. A cell stays open only when its centre is more than
    1.4 m from every wall, so a room under 2.8 m between two walls has no open cell between them, and one under
    4.8 m has one only where the 2 m lattice falls. The islands come from the doors: a 1 m disc opens at most the
    door's own cell.
  - **Openings of 0.9 m or more** (2,309 interior doors; the 2,393 door rects under 0.9 m are not judged): the
    centre cell is open at 2,016 (87.3 %) / 2,040 (88.3 %), but only 950 (41.1 %) / 1,084 (46.9 %) connect both
    sides. Entrances: 128 of 131 have the centre cell open on both grids, and 123 (93.9 %) / 125 (95.4 %) connect.
  - **Outside cells.** The main entrance's outside cell is in the campus's main part for 43 / 45 of the 47 layouts.
    At meredith and world-univ-church it is on an island of 761 and 242 cells (snapped 2.9 and 3.2 m) that holds the
    rooms but joins the campus on neither grid, so their rooms pass A while no one walks in from the campus. biochem
    (280 cells) and fowler (85) are islands on the single-player grid only.
- **The geometry walks.** `tools/plans/check.mjs` on all 47 layouts (12 s, rc 0; 637 checks pass, none fail): all 131
  entrances walk in from 4 m outside, all 52 flights of the 35 stair cores climb, and its capsule flood fill (0.2 m
  cells at the player's radius) reaches 2,935 of the 2,987 plan rooms it counts (98.3 %). So a player walks into
  nearly every room. What closes them to the bots is the grid: the margin, the 2 m cells and the door discs. Known
  gap 120 (`docs/known-gaps.md:78`) is the same margin outdoors; V-INT-009 asks that it not happen indoors.
- **Do the grids agree? (new; `.agyfleet/verifier-tools/vint009-grid.mjs`, 108 s, rc 0.)** It reads the page's own
  grid (`window.__G.physics.nav._grid()`) in headless Chrome 2 s and 40 s after `__ready`, and compares it cell by
  cell with the bake and with the server grid:
  - `index.html?q=medium&noaudio=1&eager=1`, every module built during the load: the same as the bake, cell for
    cell. Against the server grid it differs by the 1,286 bridged cells: 0.023 % of all cells, 0.032 % of the cells
    open on either.
  - `index.html?q=medium&noaudio=1`, the default page: the 11 deferred modules build after `__ready`, once the
    camera is within 1,100 m of them (`hotspots.js:615`), and until then their ground stays open. Against the server
    grid, 2 s after ready: 92,383 cells, 1.66 % of all cells (2.27 % of the open ones). At 40 s: 44,443 cells, 0.80 %
    (1.11 %), most of them in tiles to the north-west (x −2,600 to −200, z 50 to 1,450). 70 cells it blocks are open
    in the bake, because a late module's footprint is blocked after the others have carved (`hifi/index.js:259`).
    Inside the room-kit buildings it differs from the bake by 37 cells at 2 s and 5 at 40 s.
  - **Per building** (skin box plus 4 m), the bake against the server grid: a median of 1.42 % of the cells open on
    either, a maximum of 6.0 % (bcc), and 26 of the 47 over 1 %. 498 of the 1,286 bridged cells are in the room-kit
    buildings, which cover 1.05 % of the grid.
  - The line doesn't say whether the 1 % is of the whole map or of each building, of all cells or of the open ones,
    or with the deferred modules built. Over the whole map it passes with every module built. On the default page it
    fails 2 s in, and at 40 s passes on all cells (0.80 %) but not on the open ones (1.11 %). Per building it fails.
- **Line 2 has no tool.** No headless match takes a bot count of 32 or a chosen interior, and with one 2D layer no bot
  can reach a floor above the ground.
- **Not judged:** the hand-built interiors (`campus/hotspots/lib/interior-kit.js` modules) list no rooms. NPCs were
  not checked.
- Logs: `.agyfleet/verifier-data/8782b502/vint009-nav-t43.txt`, `vint009-grid-t43.txt`, `vint009-check-all-t43.txt`
  and `vint009-rk-poses-all-t43.json` (the entrance poses `check.mjs` walked), and the tools `vint009-nav.mjs` and
  `vint009-grid.mjs` in `.agyfleet/verifier-tools/` (branch `agy/ft-verifier-atharv`).
- **Verdict: V-INT-009 stays OPEN.** Line 1 fails: no layout has a route to the centre of every room on either grid
  (34.7 % of the rooms on the single-player grid, 43.4 % on the server's). 59 % of the interior doors of 0.9 m or
  more don't connect both sides on the single-player grid (53 % on the server's), and per building the grids differ
  by more than 1 % in 26 of 47. Line 2 has no tool, and neither grid has a floor above the ground. Its dependencies
  V-INT-002 and V-INT-013 are OPEN, and no task names the row.

### OPEN row checked while dev is idle: V-MAP-158 (campus furniture): not scored

- **Why this check.** At 09:21 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report. All 10
  VERIFIED rows were re-checked today, so OPEN rows until tomorrow: V-MAP-158 (P0, depends on V-MAP-003, which is OPEN),
  which V-MAP-159 (above) depends on. Requirement: "Benches, picnic tables, trash and recycling bins, bike racks and
  bike repair stations, blue-light emergency phones, planters, bollards, newspaper boxes, drinking fountains, flagpoles
  and bus shelters are placed as in photographs and OSM, with at least one bike rack per residence hall and academic
  building entrance." Acceptance (`docs/final-vision.md:1651-1652`): [cpu] "A data check confirms every OSM node of
  these types in the detailed area has an object within 2 m." [gpu] "Shots of the Bell Tower plaza, PMU front and WALC
  plaza match photographs at ≥4."
- **This machine.** On battery (80 %), powermode 2: no frame rates and no browser. The check runs in Node, with one
  Overpass query for the live OSM nodes.
- **No check in the repo.** Nothing in the repo but the vision names the row, no task does, and no tool matches OSM
  furniture against what the game draws.
- **How furniture gets into the game.**
  - The bake (`packages/map-tools/src/alt-bake-zone.py:394-428`) turns OSM nodes into `zone.street` kinds: bench;
    waste_basket and recycling as bin; bicycle_parking as bikes; drinking_water as fountain; emergency phones as phone;
    bus_stop as busstop (`shelter: 1` only for shelter=yes); bollard and block as bollard; flagpole; picnic_table as
    picnic. It has no kind for `amenity=bicycle_repair_station` or `man_made=planter`, a newspaper box would be just a
    vending machine, and it reads nodes only, so furniture mapped as an area is left out (197 bike parking areas in the
    detailed area). Its ring stops at z −2,460 (`:34`, `:399`), so the Lilly lobe (z −2,900 to −2,600) and the north end
    of the Celery Bog lobe get no street nodes. The extract query fetches every node with these keys
    (`alt-fetch-osm.py`), so the gaps are in the mapping.
  - `hifi/street.js` draws lamp, bench, bin, bikes (a row of 5 racks), hydrant, flagpole, fountain, signal, stop,
    picnic, busstop (a whole shelter) and phone (`:47`, loop `:80-93`), and leaves a node under a hotspot module's
    covers to the module (`:81`). It has no entry for bollards, and recycling bins are drawn as the green trash bin.
    `env/furniture.js` has a bollard, a bike repair stand, a blue recycling bin and a planter (`:41`, `:45`, `:47`,
    `:51`) that nothing places.
  - Modules draw their own furniture but don't say where (a build result has no furniture list), so a check can only
    look at their geometry.
- **The data check (new; `.agyfleet/verifier-tools/vmap158-osm.mjs`, 55 s, rc 1).**
  - OSM: one Overpass query over the detailed area plus 20 m, as V-MAP-003 sets it (the box x −3,350 to 800, z −1,460 to
    2,450 and the two lobes; the bake's projection). overpass-api.de returned HTTP 502 at 09:32 and 09:36. A mirror
    (overpass.kumi.systems) answered at 09:33 with OSM as of 28 July, and overpass-api.de at 09:38 with OSM as of 14:37
    UTC today. Both give the same 304 nodes, at the same places with the same tags, and the same results (the entrance
    counts below differ by 2). The figures here are today's.
  - Types (first match): `amenity=bench`; `leisure=picnic_table`; `amenity=waste_basket`; `amenity=recycling` (not
    centres); `amenity=bicycle_parking`; `amenity=bicycle_repair_station`; `emergency=phone` or
    `amenity=emergency_phone`; `man_made=planter` or `barrier=planter`; `barrier=bollard`; a vending machine for
    newspapers; `amenity=drinking_water`; `man_made=flagpole`; a bus stop or platform with shelter=yes, or a
    public-transport shelter.
  - The game, from the repo: the hotspot modules built in Node as the page builds them at load
    (`tools/plans/lib/shim.mjs`, no URL parameters: 166 built, 64 deferred with their `lod.clear` polygons, none failed)
    give the page's covers (`hifi/index.js`), and `street.js`'s placement loop, cut from its source, runs with them: 539
    objects from the 2,567 `zone.street` nodes, with 119 drawable nodes left to modules. Then the 64 deferred modules
    are built too, and the geometry of all 230 is searched for "low geometry" within 2 m of each node: a flat triangle
    (|normal y| ≥ 0.5, no plan edge over 4 m) 0.3 to 3.5 m above the terrain, as a seat, lid, rack or post top leaves.
    That part is a heuristic: a step or a ledge counts, and a pole doesn't show.
  - Strict: a `street.js` object of the node's type within 2 m. Loose: strict, any `street.js` object or module low
    geometry within 2 m.

| Type | OSM nodes | In `zone.street` | Covered by a module | Strict | Loose | Nothing within 2 m |
|---|--:|--:|--:|--:|--:|--:|
| Bench | 87 | 86 | 35 | 52 | 74 | 13 |
| Picnic table | 14 | 14 | 6 | 8 | 14 | 0 |
| Trash bin | 41 | 41 | 23 | 19 | 31 | 10 |
| Recycling bin | 21 | 21 | 13 | 8 | 15 | 6 |
| Bike rack | 37 | 35 | 15 | 20 | 26 | 11 |
| Bike repair station | 4 | 0 (no kind) | 1 | 0 | 1 | 3 |
| Blue-light phone | 12 | 12 | 1 | 11 | 11 | 1 |
| Planter | 38 | 0 (no kind) | 5 | 0 | 2 | 36 |
| Bollard | 42 | 42 | 15 | 0 (no entry) | 8 | 34 |
| Newspaper box | 0 | – | – | – | – | – |
| Drinking fountain | 1 | 1 | 0 | 1 | 1 | 0 |
| Flagpole | 2 | 2 | 1 | 1 | 1 | 1 |
| Bus shelter | 5 | 5 | 0 | 5 | 5 | 0 |
| **All** | **304** | **259** | **115** | **125** | **189** | **115** |

- **Results.** Strict: 125 of 304 (41 %). Loose: 189 (62 %). 115 nodes have nothing within 2 m.
  - Where no module covers the node (189 nodes), `street.js` draws every node the bake kept of a kind it knows: all 61
    failures there are planters (32), bollards (26) and repair stations (3). The bench and 2 racks outside the bake's
    ring, in the Lilly lobe, pass on `ctx-celery-bog` geometry 1 to 1.7 m away.
  - Where a module covers it (115 nodes), 61 have something within 2 m and 54 nothing (13 benches, 11 racks, 10 trash
    and 6 recycling bins, 8 bollards, 4 planters, a phone and a flagpole), in 20 modules, most in mackey (9 of 10),
    cov-chas (8 of 11), dn-cover-downtown (7 of 8), armory (5 of 7) and wiley-dining (4 of 4). The armory draws its
    HONOR flagpole 17.1 m from OSM's flagpole (`armory.js:33`, `:504`), and beering has no geometry at all within 2 m of
    its blue-light phone (new `vmap158-near.mjs`, which lists a module's meshes near a point).
  - 7 nodes lie inside an OSM building outline (3 racks, 2 benches, 2 bins); 4 of them pass.
- **Bus shelters.** Of the 22 bus stops in the detailed area, the 5 with shelter=yes have a shelter drawn. But
  `street.js` draws the same shelter at every stop it places (`:44`): also at 10 of the 11 with shelter=no and at 4 of
  the 6 with no tag. The bake keeps `shelter: 1` (`alt-bake-zone.py:424`); `street.js` doesn't read it.
- **A double.** `memorial-mall.js:41` puts its own flagpole at (−47.6, 230.6), "placed between fountain and grave per
  the snow photos", and `street.js` draws OSM's at (−36.0, 223.5), which the module doesn't cover: two flagpoles 13.6 m
  apart on Memorial Mall. Which place is right is for the photographs.
- **Bike rack per entrance (information; neither line tests it).** 382 OSM entrance nodes lie within 1.5 m of a
  university, college or dormitory outline, on 93 buildings. OSM has bike parking (a node or an area's centre) within
  30 m of 138 of them, and `street.js` draws a rack within 30 m of 4 (a separate count agrees). 32 of the buildings have
  no OSM bike parking within 30 m of any entrance. The requirement gives no distance (30 m is mine), and module racks
  were not counted.
- **Not judged:** the [gpu] line (on battery, and no photographs gathered), module furniture by type, and whether each
  placement matches photographs.
- Logs: `.agyfleet/verifier-data/8782b502/vmap158-osm-main-t44.txt` (today's OSM) and `vmap158-osm-t44.txt` (the
  mirror), `vmap158-dump-t44.jsonl` (every node with its verdict; the same for both), `vmap158-overpass-main-t44.json`
  and `vmap158-overpass-t44.json` (the Overpass answers), `vmap158-near-t44.txt`, and the tools `vmap158-osm.mjs` and
  `vmap158-near.mjs` in `.agyfleet/verifier-tools/` (branch `agy/ft-verifier-atharv`).
- **Verdict: V-MAP-158 stays OPEN.** The [cpu] line fails whichever way "an object" is read: 125 of the 304 nodes have a
  `street.js` object of their type within 2 m, 189 have anything within 2 m, and 115 have nothing. The world layer draws
  no planters, bollards or bike repair stations, and the modules leave nearly half of the nodes they take over with
  nothing. The [gpu] line was not run. V-MAP-003 is OPEN, no task names the row, and the repo has no data check: a
  planner gap, not an owner question.

### OPEN row checked while dev is idle: V-DONE-009 (no open gaps): not scored

- **Why this check.** At 09:54 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report. All 10
  VERIFIED rows were re-checked today, so OPEN rows until tomorrow: V-DONE-009 (P0, depends on nothing). Requirement:
  "`docs/known-gaps.md` has no open row that affects play, performance, security or privacy.
  `docs/refinements-backlog.md` has no open item, because each one has been built, dropped by an owner or turned into a
  requirement here." Acceptance (`docs/final-vision.md:6510`): [cpu] "a check parses `docs/known-gaps.md` and
  `docs/refinements-backlog.md` and finds no open rows in the play, performance, security or privacy categories and no
  unchecked backlog items."
- **This machine.** On battery (75 %), powermode 2. The check only reads files.
- **No check in the repo.** No code reads either file (only other docs link to them), and no task names the row.
- **The data check (new; `.agyfleet/verifier-tools/vdone009-gaps.mjs`, under a second, rc 1).** It reads every table row
  of both files and any checkbox.
  - `docs/known-gaps.md` (last changed in `fb11a31d`, 6 December): 64 rows in two tables, 9 at the top and 55 under
    "Online play", with the columns #, Gap, What a player sees, Fix and Logged. It has no category column and no status
    column, and nothing marks a row closed (rows leave the file instead: the numbers run 3 to 8, 59, 61, 67 and 71 to
    125), so all 64 are open. Row 120 has 4 cells, not 5 (no Logged date).
  - `docs/refinements-backlog.md` (last changed in `f47f6a4a`, 2 December): 9 items in one table (#, Item, Why it
    matters, Revisit) and no checkboxes. Only item 5 (server abuse) is closed, with "Done, 2 Dec 2026" in its Revisit
    cell; the other 8 name a stage or a condition. The section after the table, "Google data export (tabled 12 November
    2026)", is a deferred item too, and a table parser doesn't see it.
- **Categories.** The line's four categories appear nowhere in the files, so I classified each row myself (the tool
  holds my reading and lists any new row as unread). Play: 29 rows; performance: 16; security: 6 (71, 72, 73, 75, 104,
  123); privacy: none. Three rows are in two of the four, so 48 of the 64 count. The other 16 are visual (haze, shadows,
  lighting, animation, the stand-in figure), map fidelity (OSM relations, LiDAR heights), tooling, operations or
  credits. Leaving out the 3 rows kept on purpose (88, 101, 102) and the 8 of the 48 whose "What a player sees" starts
  with "Nothing" or "None" still leaves 37. For example: row 71 (a modified client can draw players through walls), row
  96 (joining, the first respawn and new ground stall for 0.3 to 7.4 s while shaders compile), row 113 (a player walks
  through benches, bike racks and posts) and row 73 (one address can take every Seat in two Rooms). A row a player
  doesn't see can still matter: row 123 says a stranger's code could run on a test server that holds a certificate key.
- **A stale row.** Row 91 says the single-player bots' path search still searches the whole map when the two ends lie in
  separate nav areas, but `modes/nav.js:224` now compares the two ends' parts before it searches, as row 120 already
  says ("Neither costs a slow search any more"). Row 59 (no in-game credit for the CC-BY gunshot sounds) and the
  on-screen half of backlog item 8 (the OpenStreetMap credit) still hold: neither is in the game's code. `README.md` has
  the OpenStreetMap credit.
- **Backlog items that already are requirements.** By the requirement's own words, an item turned into a requirement is
  closed, and all 8 open items have at least one: 1 (selfie moderation and privacy) V-ID-013, V-ID-014, V-NET-061 and
  V-OPS-018; 2 (typed-name abuse) V-ID-002, V-NET-059, V-NET-060 and V-OPS-019; 3 (lookalike quest givers) V-EXP-014; 4
  (Purdue marks) V-DONE-002 and V-EXP-014; 6 (server capacity) V-NET-064 and V-OPS-004; 7 (counting players) V-OPS-015;
  8 (map data credit) V-UI-039 and V-OPS-021; 9 (hosting terms) V-EXP-016 and V-OPS-020. Two only in part: no
  requirement names impersonation (item 2) or publishing the baked map data under the Open Database License (item 8).
  The backlog records none of this, so a parser counts all 8 as open. The Google data export has no requirement.
- Logs: `.agyfleet/verifier-data/8782b502/vdone009-gaps-t45.txt` (every row with my categories) and the tool
  `vdone009-gaps.mjs` in `.agyfleet/verifier-tools/` (branch `agy/ft-verifier-atharv`).
- **Verdict: V-DONE-009 stays OPEN.** The line can't be run as written: the gap list has no categories, the backlog has
  no checkboxes and the repo has no check. Any reading would fail it: by my reading at least 37 open known-gaps rows
  affect play, performance or security, and 8 of the 9 backlog items are open by their own Revisit cells. This row
  describes the finished game, so OPEN is expected today. No task names it: a planner gap, not an owner question.

### OPEN row checked while dev is idle: V-OPS-016 (abuse resistance): not scored

- **Why this check.** At 10:09 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report. All 10
  VERIFIED rows were re-checked today, so OPEN rows until tomorrow: V-OPS-016 (P0, no task; it depends on V-OPS-003,
  IN_PROGRESS under T-0016). Requirement: "The live server resists flooding, malformed messages, oversized frames, speed
  and teleport cheats, and connection floods from one address. It closes offending connections with the documented codes
  and keeps serving everyone else." Acceptance (`docs/final-vision.md:6300`): [cpu] "`pnpm net:abuse` passes 30/30
  checks against the live server."
- **This machine.** On battery (74 % at 10:09, 72 % at 10:25), powermode 2. CPU only: every server in these runs was on
  127.0.0.1, started by the tool or by my wrapper.
- **No agent may run the line.** `.swarm/README.md:66` keeps agents off the live game server, and test servers are the
  integrator's. The live command (`docs/multiplayer.md:664`) is
  `pnpm net:abuse --url wss://folktown.duckdns.org:8624 --metrics-token <token>`. The only live result on record is
  `docs/build-status.md:635`, written on 2 December (`f47f6a4a`): "30 of 30 cases pass locally, and 15 of 15 passed
  against the deployed server." It doesn't say which 15.
- **30/30 can't pass against any running server.** `tools/net/abuse.mjs:2065` never runs `drain` against `--url`: the
  case starts the drain itself, through the in-process server or a SIGTERM to the process it spawned (`:1915-1916`). So
  29 is the most a `--url` run can pass. The tool still exits 0 when cases are skipped ("0 all passed or skipped",
  `docs/multiplayer.md`). The documented live command skips more: without `--alt-url`, `--xff`, `--away-s` or
  `--client-builds` it skips `build`, `rooms-full`, `room-reserve`, `away`, `keepalive`, `sockets`, `capacity` and
  `drain`. `--xff` needs the server to trust the tester's address as a proxy (`EXTRA_TRUSTED_PROXIES` in the deploy),
  and `--alt-url` needs a second server set up like the tool's "alt" (one room, build `abuse-ok`, a 1 s keepalive, loose
  join limits), which no doc lists.
- **And the documented command would fail `joins` on the live server as documented.** `docs/multiplayer.md:578` says the
  live server allows 20 connections per address in any 10 s (`SERVER_ENV_MAX_JOINS_PER_IP`; known-gaps row 74 too),
  written in `1d6b030f` (2 December 18:42, after the 15 of 15 run recorded at 16:05). `abuse.mjs` assumes 10 unless
  given `--joins-per-ip` (`:2450`), and the documented command doesn't pass it, so it expects a 429 on the 11th upgrade.
  Against the bundle with `MAX_JOINS_PER_IP=20` the documented options failed `joins`; with `--joins-per-ip 20` it
  passed (runs below).
- **The runs** (this Mac, the server at `8782b502`; rc 0 unless noted):
  - `node tools/net/abuse.mjs` (two in-process servers): 30 passed, 0 failed, 0 skipped, in 45.7 s.
  - `--spawn` (the bundle from `pnpm --filter @folktown/server build`, run as two processes): 30 passed, 0 failed, 0
    skipped, in 54.5 s.
  - `--url` against that bundle, which my wrapper `vops016-url.mjs` starts as main and alt with the `--spawn` settings
    and stops afterwards (never the live server or a test server). With every option (`--alt-url`, `--xff`,
    `--metrics-token`, `--away-s 10`): 29 passed, 0 failed, 1 skipped (`drain`, "never against --url"), in 52.4 s. Both
    servers exited with code 0 and logged no ERROR line.
  - `--url` with only `--metrics-token`, as the documented live command: 22 passed, 0 failed, 8 skipped (`build`,
    `rooms-full`, `room-reserve`, `away`, `keepalive`, `sockets`, `capacity` and `drain`), in 6.8 min, 306 s of it
    waiting for this host's earlier rooms to close.
  - `--url --only joins` against the bundle started with `MAX_JOINS_PER_IP=20`, the live value: with the documented
    options `joins` failed ("upgrade 11: open and not seated", rc 1); with `--joins-per-ip 20` it passed ("20 upgrades
    from one address, the next got 429, one 10.25 s later opened", 10.3 s, rc 0).
- **What the cases show** (about the same in every run): every flood closed with 4007 after 4.06 to 4.71 s. A flood of 8
  commands per 16 ms moved a player at 6.40 m/s at most, the honest sprint speed, and fired 20 or 21 rounds in about
  1.9 s, under the 720 rpm cap (about 27 in that time). Of 18 bad frames, 14 got 1002, 1 got 1007 and 3 got 1009. The
  201st socket got 4008, the 11th upgrade from one address in 10 s (at the default limit) and the 33rd socket from one
  address got 429, and a foreign or null Origin got 403.
- **The requirement's parts against the cases:**
  - Flooding: `rates`. Malformed messages: `hello-shape`, `frames` and `pre-hello-limits`. Oversized frames: `frames`
    and `pre-hello-limits`. Speed cheats: `speed` and `fire-rate`. Connection floods from one address: `joins`,
    `sockets`, `capacity`, `room-limit` and `private-limit`.
  - Teleport cheats: no case. A client sends commands, never positions, and row 71 of `docs/known-gaps.md` says
    "Movement, attack rate and ammo are the server's own, so speed, teleport and rapid-attack cheats don't work." T-0027
    (in review since 7 December, `492ae483`) adds two cases: `forged-state` (forged position, health, hit, damage and
    snapshot frames get 1002 and change nothing) and `invalid-commands`. That makes 32 cases, so "30/30" goes out of
    date when it merges.
  - Keeps serving everyone else: after every case the tool checks that `/healthz` answers and the sockets went back to
    the baseline (against `--url` a socket mismatch only warns, `abuse.mjs:37`). `room-limit` and `private-limit` still
    seat Quick Play after a refusal, `room-reserve` still opens a public room, and `keepalive` checks that a second
    socket stays open. But no case keeps an honest player from another address seated through a flood and counts the
    snapshots that player receives.
  - The documented codes: every close code the suite expects is in `docs/multiplayer.md`. The close-code table lists
    1000, 1002, 1009, 1011, 1012 and 4000 to 4008, and the Limits table lists 1007 and 1009. The HTTP refusals are not
    documented: 403 for a foreign or null Origin, 400 for a bad upgrade, and 429 past `MAX_JOINS_PER_IP` or
    `MAX_SOCKETS_PER_IP` appear nowhere in the doc. Its settings table gives those limits and names a code (4008) only
    for `MAX_CONNECTIONS`.
- Logs: `vops016-abuse-local-t46.txt`, `-spawn-t46.txt`, `-url-all-t46.txt`, `-url-doc-t46.txt`, `-url-joins20-t46.txt`
  and `-url-joins20-flag-t46.txt` in `.agyfleet/verifier-data/8782b502/`, and the wrapper `vops016-url.mjs` (with
  `--env` for main's settings) in `.agyfleet/verifier-tools/` (branch `agy/ft-verifier-atharv`).
- **Verdict: V-OPS-016 stays OPEN.** Every guard the suite checks holds on this Mac: 30/30 in-process and as the built
  bundle. But the line can't be met as written. It names the live server, which agents may not touch, and it asks for
  30/30, which no `--url` run can reach: 29 at most, and 32 cases once T-0027 merges. The documented live command would
  also fail `joins` at the documented live limit unless it adds `--joins-per-ip 20`. Asked in `QUESTIONS.md`; the
  planner gap is below.

### OPEN row checked while dev is idle: V-NPC-075 (soak with no failures): not scored

- **Why this check.** At 10:33 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report. All 10
  VERIFIED rows were re-checked today, so OPEN rows until tomorrow: V-NPC-075 (P0, no task; it depends on V-NPC-007 and
  V-NPC-024, IN_PROGRESS under T-0039 and T-0058). Requirement: "A 60-minute headless Sandbox run with 128 Bots and High
  battle intensity, and a 60-minute headless Free Roam run with Full campus life and peak traffic, each end with no NaN
  positions, no NPC outside the nav, no stuck NPC over 10 s, no unhandled error, and the same final state hash on two
  runs with one seed." Acceptance (`docs/final-vision.md:4506`): [cpu] "`pnpm verify:cpu` (or a nightly job) runs both
  soaks and checks every condition above".
- **This machine.** On battery (72 % at 10:33, 65 % at 11:30), powermode 2. CPU only.
- **Nothing on dev runs either soak, and the modes don't exist.** `pnpm verify:cpu` is
  `vitest run && pnpm --filter @folktown/saltline build && node tools/cpu-check.mjs` (`package.json:24`), and
  `tools/cpu-check.mjs` checks the terrain, the hotspot modules and the capsule physics; it has no soak. The repo has no
  `.github` directory, so there is no CI or nightly job either. The server's match modes are FFA and TDM
  (`MatchModeName`, `packages/sim/src/saltline/match.ts:24`), with at most 16 players (`MAX_PLAYERS`,
  `packages/shared/src/net/protocol.ts:166`). 'sandbox' and 'free-roam' appear only in `GameModeId`
  (`packages/sim/src/saltline/tuning.ts:133-142`, "for health-regeneration rules"), and nothing models battle intensity,
  campus life or traffic.
- **The dependencies' tasks stop short of it.** T-0039 (V-NPC-007, in review, `eb8332e3`) adds
  `packages/sim/src/saltline/npc.ts` with `createHeadlessNpcSession` (Sandbox with 32 Bots, Free Roam with the 64 NPCs
  of "Full campus life", FFA up to 128) and `runHeadlessFfa128`, and tests two pairs of 10-minute (36,000-tick) runs for
  equal hashes and a 128-Bot FFA to a winner. But `npc.ts` imports only `rng.ts`, `types.ts` and `vec.ts`, so its NPCs
  are a model of their own, not the game's bots, movement, collision or nav: they walk toward goals picked inside a
  circle of 140 m (420 m in Free Roam) with no collision world. No test checks for NaN, the nav or stuck NPCs. T-0058
  (V-NPC-024, claimed, no branch yet) plans the 5 s / 10 s progress detector (its item 5: replan, then a nearby
  alternative goal) and a 30-minute 128-Bot soak against `collision.bin.gz` "(using lightweight per-bot goal stepping so
  the Vitest test completes in `< 5 s` CPU time)".
- **What I ran instead.** A new probe, `vnpc075-soak.mjs`, soaks the closest thing dev has: one server room from the
  factory `main.ts` uses (`createRoomFactory`, `packages/server/src/room.ts`), its 16 seats all server bots
  (`fillBots`), stepped headless at 60 Hz for 60 simulated minutes (216,000 ticks) under the real match rules (warm-up,
  live, scoreboard, next arena) on a tick clock. On every tick it checks each bot for a non-finite position, velocity or
  health; for feet in play on a blocked cell of the bots' own bridged nav (`navFor`), with the distance to the nearest
  open cell, or on an open cell cut off from the main component; for spells of over 10 s within 1 m of one point in
  warm-up or live, counting apart the spells in which the bot wanted to move at over 0.6 m/s (or was heading back into
  the arena) for at least 90 % of the ticks ("pushing" below; the others include standing on purpose); and for the
  room's `botErrors`, warnings and errors in its log, and exceptions. It hashes the match, every player's state and each
  bot's random state, mode and target every 600 ticks and at the end. FFA and TDM, seed 75075 twice and 75076 once: 2.6
  to 2.7 s to load the bake, then 4.9 to 11.9 s per run.
- **The runs** (`8782b502`, rc 0 for all six; the four numbers are FFA 75075, FFA 75076, TDM 75075 and TDM 75076):
  - Play: in each hour FFA ended 5 matches, with 1,807 and 1,790 eliminations, and TDM 9 and 8 matches, with 714 and 668
    eliminations. The bots were in play for 90.5 to 96.5 % of seat ticks.
  - Same seed, same state: both runs of seed 75075 gave the same hash at all 360 checkpoints and at the end (FFA
    `f4b2529a8ed89e10`, TDM `e69bf9c86a033002`). No NaN, no exception, no `botErrors` and no warning or error in the
    room's log in any of the six runs. Both pass for these rooms.
  - Stuck over 10 s: FAIL in every run. Pushing spells over 10 s: 33, 29, 153 and 151; over 60 s: 6, 9, 21 and 12; the
    longest 520.9, 350.8, 223.9 and 323.1 s.
  - Outside the nav, read as feet on a blocked cell: FAIL. 2.16, 1.87, 0.71 and 2.10 % of in-play samples; 59,273,
    47,232, 16,697 and 56,429 samples more than 0.5 m from an open cell (6,477 of them over 2 m, all in TDM 75076); the
    most 1.37, 1.64, 1.37 and 3.53 m. No sample was on an open cell cut off from the main component.
- **Stalled and jumping, not running in place.** In 29 of the 33 pushing spells, 26 of 29, 120 of 153 and 126 of 151 the
  bot was above 0.6 m/s (below which `unstick` never resets its count) for under a tenth of the ticks: 2,321, 2,032,
  4,649 and 3,928 of the 2,422, 2,076, 5,365 and 4,283 pushing seconds. Only one spell in the four runs (13 s,
  TDM 75076) was above it for half its ticks. The median spell was in the air for 69 to 74 % of its ticks, and the bots'
  stuck counter (`stuckCount`, which only a tick above 0.6 m/s resets) reached 789, 449, 351 and 253 in one spell. So
  the bots' own stuck check fires again and again, and they jump for minutes. The probe's snapshot of a run's longest
  spell is its last tick within 1 m, so a bot that got away shows a high speed and a counter of 0 there; the per-spell
  numbers in the logs are what count.
- **Where they get stuck** (the places with the most pushing time; `vnpc075-spots-t47.txt` maps the bots' grid there and
  lists the colliders within 3 m, with the distance to each one's bounding rectangle):
  - Krach, (-539.6, -27.2): one spell of 408.2 s in FFA 75075 (the counter at 691; 0.9 m walked in all), 402.7 s in two
    spells in FFA 75076 and 180.7 s in three in TDM 75076. The bot is pressed against the west face of a `fix` post (x
    -539.25 to -539, z -27.5 to -26.5, 3.9 m tall above the floor) that stands inside its open grid cell. In the five
    snapshots of bots stuck there the goals lay 31 to 131 m away at smaller x, yet the next waypoint was always
    (-535, -27), the centre of the second cell to the east, and the straight line to it crosses the post.
  - Honors, (-452.1, -26.8): one INVESTIGATE spell of 520.9 s in FFA 75075, never above 0.6 m/s, the counter at 789.
    Thin wall segments 4 m tall stand 0.34 to 0.78 m from the bot; its cell is open.
  - Honors, (-389.5, 26.3): 144.9 s in three spells (FFA 75075). A wall 4.2 m tall (x -400.26 to -388.96, z 26.96 to
    27.16) runs through the middle of the bot's open cell, and the next waypoint, (-389, 41), lies beyond it.
  - Union, (93.3, 308.6) and (90.8, 304.2), on a floor at y -5.43: 258.5 s in 13 spells (TDM 75075) and 1,153.9 s in 41
    (TDM 75076; the longest 278.6 s, until the match ended). A wall 21.5 m long and 3.9 m tall (z 307.95 to 308.25)
    stands 0.35 m from the first; the grid is open all around.
  - Statue, near (-190, -740): in all four runs, 99.5, 186.7, 1,154.1 and 733.4 s in 8, 12, 52 and 42 spells, in open
    cells at ground level among walls 2 to 3.8 m tall, the nearest 0.25 to 0.58 m away. Near (-230, -742): up to 596.9 s
    (three spells, FFA 75076).
  - Belltower, (100.6, -79.7): 2,723.2 s in 46 spells in TDM 75075 (the longest 223.9 s, the counter at 351), in an open
    corridor one to three cells wide, with short wall pieces 2.4 and 4.1 m tall 0.65 and 0.87 m away. In TDM 75076,
    429.8 s in nine spells at (100.3, -76.4).
  - Slayter, (-729, -498.5): in all four runs, 586.6, 463.7, 210.8 and 401.3 s (the counter at up to 452), in a blocked
    cell in a corner of `fix` prisms and boxes.
- **Why `unstick` doesn't free them** (`packages/sim/src/saltline/bots.ts:1389-1413`). When a bot wants over 0.6 m/s but
  moves at under 0.3 of the lower of that and the walking speed (3.8 m/s, `packages/sim/src/saltline/player.ts:107`, so
  1.14 m/s for a running bot) for 0.5 s, `unstick` counts a stuck event, re-plans, makes an ENGAGE/MOVE bot pick a new
  spot and a roaming bot drop its goal, and jumps from the second event on. Only a tick that doesn't count as stuck and
  is above 0.6 m/s resets the count (`:1411-1413`). A jump rises 1 m (`jumpApex`, `player.ts:118`), which clears none of
  these walls and posts, and the new plan is made on the same grid, which at the open-cell places above doesn't hold
  them, so it sends the bot the same way: at Krach the next waypoint stayed (-535, -27) for every goal. An INVESTIGATE
  bot's goal doesn't change at all: it heads for the last shot it heard (`investigate`, `:969-976`), and `listen`
  re-alerts it at each shot it hears (`:868-890`, run every tick for a bot that isn't engaging, `:727`; `alert` restarts
  the 9 to 13 s timer, `:603-612`). Nothing marks a cell or an edge as blocked. At the Belltower seven TDM 75075 spells
  (10.6 to 62.7 s) never took the counter past 3 and spent under 5 % of their ticks in the air: moments of speed (above
  0.6 m/s for 18 to 38 % of the ticks) kept resetting it. What V-NPC-024 asks for is what's missing: progress toward the
  goal over 5 s, a replan, then a nearby alternative goal. The speed test was not the gap here: only 1 of the 366
  pushing spells was above 0.6 m/s for half its ticks.
- **Where they leave the nav.** The grid blocks a cell when its centre lies inside a footprint or within 1.4 m of its
  edge (within a trunk's radius plus 1 m for trees; `FOOT_R` and `TREE_R`, `packages/saltline/src/modes/nav.js:6`), so a
  bot beside a wall the grid holds is on a blocked cell without touching it, and all but TDM 75076's 6,477 samples are
  within 2 m of an open cell. Slayter and the Statue hold at least 85 % of the samples over 0.5 m in every run. At
  Slayter 72 to 100 % of the arena's samples over 0.5 m are in one cell, (-729, -499), the corner above. At the Statue
  the farthest samples of three runs are on floors 15 to 17 m above the terrain (y 26.5, 24.5 and 31.9, the last 3.53 m
  from an open cell in TDM 75076). The grid has no storeys, so a bot upstairs is judged by the cell under it (see
  V-INT-009 above).
- **T-0045's soak can't see these bots.** T-0045 (V-GAME-011 and V-GAME-015, in review, `34670464`) has a 30-minute soak
  with 8 of the game's bots and `stepPlayer` (`packages/sim/test/saltline/collision-integrity.test.ts:734-737`), but its
  stuck counter restarts when the bot is 0.5 m from its anchor in 3-D (`:874`) or commands no move (`:864`). A jump
  lifts the bot 1 m, so a bot that jumps in place, as these do for about 70 % of the time, restarts it on every jump.
- Logs: `vnpc075-soak-ffa-s75075-a-t47`, `-ffa-s75075-b-t47`, `-ffa-s75076-a-t47` and the same three for `tdm` (`.txt`
  and `.json`), and `vnpc075-spots-t47.txt`, in `.agyfleet/verifier-data/8782b502/`; the probe `vnpc075-soak.mjs` and
  `vnpc075-spots.mjs` in `.agyfleet/verifier-tools/` (branch `agy/ft-verifier-atharv`). The `noNav` the spots file
  prints on every collider is the bake's physics flag, which the page sets on all hotspot and fix colliders; the maps
  show what the grid holds.
- **Verdict: V-NPC-075 stays OPEN.** Nothing runs either soak, and neither mode exists. On today's 16-bot rooms the
  probe meets the no-NaN, no-error and same-hash conditions, but bots are stuck against a goal for over 10 s in every
  run (up to 520.9 s), and they stand on blocked cells, which fails "outside the nav" if that means a blocked cell. A
  planner gap, below; no owner question.

### OPEN row checked while dev is idle: V-TER-008 (seamless terrain): not scored

- **Why this check.** At 11:42 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report. All 10
  VERIFIED rows were re-checked today, so OPEN rows until tomorrow: V-TER-008 (P0; it depends on V-TER-001, OPEN,
  above). No task is filed for it; T-0007 (open, terrain exaggeration 2.0) names it in one of its tests ("adjacent
  tile/blend heights match smoothly"). Requirement: "There are no holes, cracks or visible seams between terrain tiles,
  between the fine grid and the ring, or between terrain and roads, plazas and building pads, at any distance."
  Acceptance (`docs/final-vision.md:1745-1746`): [cpu] "A node check confirms adjacent tile edges match within 1 cm."
  [gpu] "Orbit captures at the 400 m poses show no sky visible through the ground."
- **This machine.** On battery (64 % at 11:42, 60 % at 12:28), powermode 2. CPU only: the [gpu] line was not run.
- **No seam check exists.** The terrain part of `pnpm verify:cpu` (`tools/cpu-check.mjs:269-289`) checks the PNG size,
  finite heights, sample heights, a normal and `footprintBaseY`, and `tools/terrain-pack.mjs --check` checks that each
  pack holds its PNG. Nothing compares the edges of the meshes.
- **What I ran.** A new probe, `vter008-seams.mjs`, rebuilds in Node the ground the page draws for the campus zone
  (`chunkedTerrainGround`, `packages/saltline/src/campus/ground.js:352`) and measures it. That ground is 256 m chunks
  over `zone.ring` snapped out to 256 m (x −4352..2048, z −2560..3584: 600 chunks), each drawn at a grid step of 2, 4,
  8, 16 or 32 m by its distance from the camera (switching at 220, 520, 1,100 and 2,400 m, `:252`), with a skirt hanging
  step × 0.6 + 1.5 m (2.7 to 20.7 m) below its edges (`:278`); far blocks of 4 × 4 chunks at step 16 once all their
  chunks want step 16 or coarser; and a horizon apron of 640 m cells out to 26 km that leaves out the cells over the
  grid (`horizonGeometry`, `:315-345`). The probe uses the page's terrain sampler on the dev packs (vertical
  exaggeration 1.5, the default) and reads its constants from the source. It leaves out the pad flattening and street
  grading (`hifi/grade.js`), which change heights on campus only. Parts: (A) where no ground is drawn, (B) the apron
  along the grid's sides, (C) the edges where chunks of different steps meet, (D) what the five 400 m poses V-MAP-016
  names (`docs/final-vision.md:702`, `tools/alt-athletics/world-poses.json`) show, (E) the height data across the level
  edges and (F) the play area beyond the grid.
- **A. A strip with no ground: FAIL.** The apron's 640 m lattice starts from the grid's north-west corner. The grid is
  6,400 m wide (25 chunks), so the east side is on the lattice, but 6,144 m deep (24 chunks), so the south side (z 3584)
  falls 384 m past the lattice line z 3200. `horizonGeometry` leaves out every cell whose midpoint is inside the grid
  (`ground.js:334`), the cells from z 3200 to 3840 among them, so nothing draws x −4352..2048, z 3584..3840: 6,400 ×
  256 m, 1.638 km², 1,134 m beyond the detailed area's south edge (z 2450) and 134 m beyond `zone.ring`. The far-context
  ground (`env/ctx-far.js`, x 768..6528) uses the same rule (`:32`, `:48`), and no other mesh draws ground there. 119 of
  the 15,546 far-context buildings and 157 of its 38,231 trees stand over the strip, at the apron height `F.at` gives
  them (for example buildings at (911.6, 3823.9) and (1052.1, 3820.4), eaves 5.8 and 6.5 m; trees at (1308.3, 3688.8)
  and (1931.5, 3598.3)). Through the gap the camera sees the sky dome, which paints directions more than about 7° below
  the horizon in a flat ground-bounce colour (`env/sky.js:89`).
- **B. Slots under the apron along the grid's sides: FAIL.** On the north, west and east sides the apron's edge is a
  straight line between vertices 640 m apart, while the chunks' edge follows the terrain at their step. At step 16 (far
  chunks and far blocks), every 2 m, the apron is more than 1 cm above the chunk edge at 1,684 of 3,201 points on the
  north side (z −2560), by up to 20.92 m at (1616, −2560); at 1,839 of 3,073 on the west (x −4352), by up to 12.32 m at
  (−4352, −304); and at 1,144 of 3,073 on the east (x 2048), by up to 13.16 m at (2048, 1632). Over 1 m: 1,002, 1,220
  and 635 points. There the camera inside the grid looks through an open slot between the chunk edge and the apron:
  skirts hang down, so none covers it, and the ground material draws front faces only (`ground.js` sets no `side`), so
  the apron's underside is not drawn either. Where the apron is lower than the skirt reaches, the gap shows from outside
  the grid: 238 points on the north side (down to −45.86 m at (1200, −2560)), 134 on the east and none on the west.
- **C. Edges where chunks of different steps meet: FAIL as written, covered by skirts.** Chunks of the same step share
  their edge vertices exactly (0 m, also at every pose). Where steps meet, the finer chunk's vertices between the coarse
  chunk's vertices are off the coarse edge (T-junctions). Over all interior edges they are off by up to 1.61 m (steps 2
  and 4), 2.56 m (4 and 8), 3.34 m (8 and 16) and 6.07 m (16 and 32), with 19.3, 40.0, 70.1 and 87.3 % of those vertices
  more than 1 cm off. These are the pairs that meet once every chunk has the step it wants, since neighbours are then at
  most one step apart, and the covering skirt reaches below the gap at all of them. Pairs further apart meet for a few
  frames while the build budget (3 builds every 4th frame, `ground.js:381-384`) catches up, or when a far block hands
  back to chunks that still have an old step, and then the gap goes past the skirt at a few vertices: 1 (steps 2 and 8),
  13 (2 and 16), 103 (2 and 32), 1 (4 and 16) and 17 (4 and 32), the first of them at (−256, −1026), (−1792, 2106) and
  (−2048, 2160).
- **D. The 400 m poses.** With the steps settled at each pose (as the page does at load, `hifi/index.js:215`), the shown
  chunk edges are of steps 2 and 4, 4 and 8, and 8 and 16, and none goes past its skirt; the grid's sides are drawn at
  step 16. A slot from B is in the frame at every pose (in brackets: the points with terrain clear between the camera
  and the slot's top; rows are pixel rows of a 1280 × 720 frame; points are 2 m apart along the side):

| Pose | Camera: position, eye height, fov | Slot points in the frame (clear) | Tallest slot in the frame |
|---|---|---|---|
| `ra-sw-far` | (−560, −920), 40 m, 50° | east 783 (502) | east, 3.01 rows: 13.16 m at 3,649 m |
| `mk-far` | (90, −400), 75 m, 45° | north 1,192 (1,081); west 483 (483) | north, 3.68 rows: 10.88 m at 2,656 m |
| `lb-far` | (200, −400), 70 m, 45° | north 1,032 (921); west 1,082 (678) | north, 4.10 rows: 10.88 m at 2,722 m |
| `fpc-far` | (−560, −1180), 30 m, 55° | east 760 (488) | east, 2.42 rows: 13.16 m at 3,835 m |
| `br-far` | (160, −650), 40 m, 45° | north 958 (369); west 1,197 (616) | west, 0.94 rows: 4.73 m at 4,524 m |

- The tallest slots are at (2048, 1632) on the east side (13.16 m, the side's largest) and at (−1456, −2560) on the
  north side (10.88 m). The probe checks the terrain between the camera and the slot, but not buildings, trees or the
  far haze, so whether the captures show sky there is for the [gpu] run. The Celery Bog module, which draws ground over
  part of the north side (F), draws none at any of the five poses: all are over 520 m beyond its circle, where it is
  hidden or not yet built, and its far proxy holds only solids taller than 2.5 m (`hifi/hotspots.js:806-807`).
- The strip from A, cut into 400 columns 16 m wide, is in the frame at two of the poses: at `ra-sw-far` in 26 columns
  (22 with terrain clear between the camera and the strip), up to 1.81 rows tall, 5.0 to 5.2 km away; at `fpc-far` in
  121 columns (95 clear), up to 1.31 rows, 4.8 to 5.4 km away. A camera over the south edge of the detailed area at
  (−1275, 2450), looking south (fov 70), has it 1.1 to 2.1 km away in 216 columns: 6.29 rows tall at an eye height of
  1.7 m (134 columns clear), 10.32 at 50 m (211), 18.67 at 150 m (216) and 39.54 at 400 m (216).
- **E. Height data: no jumps.** Across the fine level's edges and the 60 m blend's lines the sampler's height changes by
  at most 2.5 mm over ±1 mm (slope included, every 1 m). The ring level's data stops inside the grid, at x 1854 and
  z −2520 and 3504 (the grid ends at x 2048, z −2560 and 3584); beyond, heights repeat the edge row.
- **F. The play area beyond the grid's north side: FAIL.** `PLAY_LOBES` (`hifi/index.js:51`) opens two areas for walking
  that reach past z −2560; the parts beyond it, 0.191 km² in all, are x −2600..−1200, z −2600..−2560 of the Celery Bog
  lobe and x −2050..−1600, z −2900..−2560 of the Lilly lobe. Physics, nav and walking use the sampler there (`:139`),
  which repeats the ring's edge row of z −2520 (`:48-50`; the lobes' missing data is V-TER-001's line 2, above). No
  chunk covers them. Three apron cells do (x −3072..−1152, z −3200..−2560), and so does the Celery Bog module's own
  ground (`hotspots/ctx-celery-bog.js:166-184`: an 8 m grid over x −2450..−1150, z −3350..−2460, 0.1 m above the sampler
  and its water vertices 0.45 m below, with a polygon offset). That module is deferred: built after `__ready` once the
  camera is within 520 m, plus its height above the ground, of the circle (−1760, −2560) r 620 (`hifi/hotspots.js:618`),
  and hidden beyond 520 m (`lod`, `:20`). Every 2 m over the lobes' 47,750 points:
  - The apron is above the walking ground by more than 5 cm at 52.0 % of them (by more than 1.7 m, eye height, at
    39.4 %), by up to 10.87 m at (−1457, −2561), and more than 0.5 m below it at 41.4 % (down to −5.09 m at
    (−2599, −2599)). Until the module is built, the apron is the only ground drawn there. West of x −2450
    (1,500 points), outside the module's ground, it is the only ground drawn at all, 0.63 to 5.09 m below the walking
    ground.
  - Over the module's ground (46,250 of the points) the apron is above the bog's surface by more than 5 cm at 52.2 % (by
    more than 1.7 m at 40.1 %), by up to 11.09 m. By 100 m of x: at every point from x −2300 to −2100 (up to 4.3 m) and
    from −1700 to −1300 (up to 11.1 m), and at 71 % from −1800 to −1700 (up to 8.5 m). There the apron's top face hides
    the bog's ground, water and boardwalks from any eye above the apron; from below, the apron is not drawn.
  - At the observation boardwalk's start (−1701, −2787.9) the apron is 5.71 m above the walking ground (5.61 m above the
    bog's surface). At the Lilly Nature Center (−1874.8, −2789.3) and the amphitheatre (−1789.3, −2758.6) it is 2.60 and
    2.04 m below, so an eye 1.7 m above the ground at the Nature Center (35.8 m) is above the apron at the boardwalk's
    start (31.58 m) and sees the apron's top face there, not the boardwalk.
- **Roads, plazas and pads.** (Corrected at 13:25; I first wrote that roads are only painted in the ground shader, so
  there is no road mesh to meet.) The ground shader paints every road, but `hifi/roads.js` also draws them as ribbons,
  in 128 m tiles within 520 m of the camera, whenever the camera is less than 300 m above the ground (`roads.js:1-3`,
  `:24-26`, `:825-826`), so they are drawn at all five 400 m poses (eye heights 30 to 75 m). Their open edges stand 6 cm
  over the terrain, which runs on beneath them: a step (V-TER-005, below), not a hole. Plazas and building pads are
  V-MAP-030's ground gaps, which this probe does not measure; the V-MAP-030 probe below measures the buildings and their
  pads, not the plazas (added at 14:45).
- Logs: `vter008-seams-vex15-t48.txt` and `.json` in `.agyfleet/verifier-data/8782b502/`; the probe `vter008-seams.mjs`
  in `.agyfleet/verifier-tools/` (branch `agy/ft-verifier-atharv`), run as
  `node .agyfleet/verifier-tools/vter008-seams.mjs .devbuild 1.5 --json <file>` (under 1 s).
- **Verdict: V-TER-008 stays OPEN.** The [cpu] line fails as written: where chunks of different steps meet, edges are up
  to 6.07 m apart, though skirts cover every edge once the steps settle. The requirement fails on what the probe finds:
  a 1.638 km² strip with no ground, slots under the apron along three sides of the grid, up to 20.92 m tall, with some
  in the frame at each of the five 400 m poses, and the apron above the bog's ground over 52 % of the play area beyond
  the grid. The [gpu] line was not run. A planner gap, below; no owner question.

### OPEN row checked while dev is idle: V-TER-005 (graded roads): not scored

- **Why this check.** At 12:44 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report, so another
  OPEN row: V-TER-005 (P1; it depends on V-TER-001, OPEN, above), which the V-TER-001 and V-TER-008 checks touched in
  passing. No task names it. Requirement: "Roads and paths are graded smoothly along their length (Gaussian smoothing
  over 7–12 m, clamped to ±1.2 m from bare earth), level across their width apart from the crown, and meet the terrain
  at their edges with no step over 3 cm." Acceptance (`docs/final-vision.md:1725`): [cpu] "A node check walks every road
  centreline at 1 m steps and confirms no grade change over 2% per metre and no edge step over 3 cm."
- **This machine.** On battery (58 % at 12:44, 55 % at 13:25), powermode 2. The line is [cpu], so nothing was left out.
- **No such check exists.** None of the repo's 82 test files or 115 JavaScript and TypeScript tools mentions
  `gradeRoads`, `prepRoads`, `grade.js` or `roads.js`. One Python tool names `roads.js` in a comment, for its 0.06 m
  lift (`tools/alt-dorms-north-pave.py:41`).
- **What I ran.** A new probe, `vter005-roads.mjs`, builds the game's world in Node with the repo's own harness
  (`runInProcessBakeSession`, `tools/net/collision-bake-node.mjs`): the page's hifi build with every module built at
  load, as the server's collision bake builds it (the page builds its deferred modules later). Its terrain matches the
  committed collision bake's (0 m apart at 50,195 points). The probe takes the road objects the page draws
  (`hifi/roads.js`: all 2,398 roads, 342.9 km, 23 of them bridges and 952 with curbs) and walks each centreline from its
  start at 1 m steps, with the constants read from the source. Heights are the game's, at the default vertical
  exaggeration of 1.5. The grade change at a station is (y(s+1) − y(s)) − (y(s) − y(s−1)) and fails over 0.02. Stations
  fall into classes by what shapes the ground under them: the 2 m level, which `hifi/grade.js` grades at load
  (`grade.js:41`); the 60 m blend band to the ring; the 12 m ring level, which nothing grades at load; roads drawn
  inside a module's padded box (0.8 m around its solids), which `grade.js` skips (`:81`) but the road layer draws; and
  roads left to a module, which the road layer doesn't draw (`roads.js:222`). The first four are the world's roads,
  "world stations" below.
- **A. Grade change: FAIL.** Of 317,991 world stations, 3,306 (1.04 %) change grade by more than 2 % per metre, on 851
  of 2,317 roads (36.73 %), in 958 squares of 64 m. With the heights divided by the exaggeration, 1,478 (0.46 %) still
  do. By the terrain under the centreline, with the junction zones from `prepRoads` (jd is the distance past a
  junction's radius; the zone columns give each class's fails there and their share of its stations there):

  | Ground under the centreline | Stations | Over 2 % per m | In a junction | Within 6 m of one | Open road | Max |
  |---|---|---|---|---|---|---|
  | 2 m level, graded | 160,721 | 1,695 (1.05 %) | 699 (3.45 %) | 786 (3.61 %) | 210 (0.18 %) | 0.978 |
  | blend band (60 m) | 6,651 | 86 (1.29 %) | 25 (3.90 %) | 14 (2.29 %) | 47 (0.87 %) | 0.203 |
  | ring level (12 m), not graded | 148,396 | 1,400 (0.94 %) | 132 (0.80 %) | 127 (0.73 %) | 1,141 (1.00 %) | 0.208 |
  | module's padded box, drawn | 2,223 | 125 (5.62 %) | 21 (8.90 %) | 37 (14.98 %) | 67 (3.85 %) | 0.946 |
  | all world stations | 317,991 | 3,306 (1.04 %) | 877 (2.33 %) | 964 (2.41 %) | 1,465 (0.61 %) | 0.978 |

  - On the graded level the profile is smooth along open road (210 fails in 118,728 stations). Its fails gather where
    roads meet: 1,485 of the 1,695 are in a junction or within 6 m of one, where `grade.js` averages the meeting roads'
    profiles, each smoothed on its own (`:83-84`, `:92`). On the packed terrain (as the offline terrain bake left it,
    before the pads and grading) this level had 2,441 fails (1.52 %), so the pads and grading together remove 31 % of
    them.
  - Nothing grades the ring level's roads at load: 1,052 of its 1,400 fails (75 %) are within 1 m of a line of the 12 m
    grid, where the bilinear sampler's slope jumps; about 31 % of stations would be that close by chance.
  - Module pads. At load and before `grade.js` (`hifi/index.js:196`, `:210`), `liftModule` flattens each module's box,
    plus 0.5 m, to its base height with a 5 m blend beyond it (`hifi/hotspots.js:243-256`, `FLAT_BLEND` at `:225`; part
    by part for a module over 160 m across, `:273`), and 26 files under `campus/hotspots/` flatten more ground
    themselves (for example the pad in `hawkins.js:58`), on every level (`campus/terrain.js:317`). The covers `grade.js`
    skips reach 0.8 m past the solids (`hotspots.js:1065`), so the rest of a blend falls on roads that `grade.js` then
    grades, its change clamped to 1.2 m of the padded ground (`grade.js:93`). The final terrain is 1.2 m or more above
    or below the packed terrain at 400 stations near 13 modules (the pads; `grade.js` alone stays under 1.2 m): up to
    4.598 m above at (232.5, 480.9) beside `hawkins`, and 4.315 m below at (830.7, 2519.8) on Wabash Avenue, on the ring
    level, beside `cov-far-singles`. Of the world fails, 56 are at or next to such a station. In the padded boxes the
    fails rise from 52 before the pads to 125. The worst station anywhere is (587.5, 518.4), a service drive at South
    Chauncey Avenue, 3.1 m from the `ctx-b-rise` box: 0.978 per metre (19.7 % to 117.5 %), with the ground there 3.606 m
    below the packed terrain.
  - The drawn centre (the ribbon's centre at hy + LIFT + crown at its vertices, at most 2 m apart, straight between
    them; bridges on their decks) fails at 2,621 of 321,129 stations (0.82 %), max 1.056. The crown, 0 inside a junction
    and full 6 m past its radius (`roads.js:169`, `:213-216`), and the chords between vertices add 1,029 fails where the
    terrain passes. Bridge decks: 0 of 3,603.
  - Bridge ends. Of the 46 deck ends, 42 continue into another road, and at 36 of them the grade changes by more than
    2 % per metre (max 1.067): a deck is a straight line between the terrain at its two ends plus a sine of up to 0.6 m
    (`roads.js:172-173`), while its approach follows the terrain. For example at (−602.1, 3413.7) an unnamed deck at
    −0.1 % meets an unnamed primary road at 24.6 %, and Union Street at (1042.0, 165.6) goes from −6.6 % to 11.5 %. At 5
    ends the surface steps by more than 3 cm. At (1584.1, 233.8) and (1586.6, 225.3) two unnamed decks end, at ground
    height, on a vertex inside the decks of Old US Highway 231 and of an unnamed secondary road, which are 1.03 m above
    the ground there (steps of 1.029 and 1.027 m). At (1038.0, 176.1), (1673.6, 1140.1) and (1312.8, 219.5) the crown
    differs across the joint by −0.039, −0.058 and −0.056 m (the next road is narrower at the first, and inside a
    junction or its crown ramp at the others).
- **B. Edge step: FAIL by construction.** The asphalt is drawn at hy + LIFT + crown with LIFT 0.06 m (`roads.js:26`,
  `:216`) and the crown 0 at the edge, and the edge has no side face, so the asphalt stands 6 cm over the ground beyond
  it at every vertex. Between vertices the edge is straight: +0.057 to +0.063 m over the sampler at the midpoints (5th
  to 95th percentile; −0.255 to +0.836 m at the extremes), and −0.142 to +0.289 m over the 2 m ground mesh at the
  vertices. All 131,355 edge pieces beside terrain step more than 3 cm (250.39 km: 145.71 on the 2 m level, 5.19 in the
  blend and 99.49 on the ring); at 39 (0.07 km) the ground is above the edge. Beside parking lots and plazas, drawn at
  +0.04 and +0.042 m (`:484`), the step is about 2 cm, and 224 of 24,277 pieces (46.73 km) exceed 3 cm. Edges against
  another carriageway (38.60 km) or a module (7.29 km) were not measured. On the 952 curbed roads the edge is a 15 cm
  curb (`:458`) whose top, at hy + 0.21 m, falls straight to the ground behind it, along 299.60 km of sides; where those
  roads have no curb (junction gaps, 61.65 km; sides over another road, 5.57 km) the asphalt edge is open as above.
  Junction corner fans and curb returns were not walked.
- **C. Level across the width (the requirement; the line doesn't test it).** Each of the ribbon's seven section vertices
  takes the terrain's height at its own place (`roads.js:447-448`), so a road tilts with the ground. Terrain cross-fall
  at the open-road samples: on the graded level p50 0.02 %, p95 1.14 %, over 2 % at 2.16 %; in the blend p95 7.66 %
  (29.61 % over 2 %); on the ring p50 2.58 %, p95 15.71 % (57.92 % over 2 %); in the padded boxes p95 10.42 % (36.99 %
  over 2 %).
- **D. Smoothing and clamp (the requirement).** `grade.js` takes the mean of five samples across the carriageway every
  2 m (`:60`) and smooths it with three box passes of radius r (`:63`), σ = 2√(r(r+1)): 6.93 m for r 3 (1,286 roads,
  196.8 km, half-widths 2.5 to 4.95 m), 8.94 and 10.95 m, and 12.96 m for r 6 (7 roads, 1.6 km, half-widths 8 to
  11.55 m), so the narrowest and widest roads fall just outside 7–12 m. It smooths the terrain of the offline bake
  (`alt-bake-terrain.py`), whose road corridors already follow a profile smoothed with σ 8 m (`:125-126`); together
  about σ 10.6 to 15.2 m. Its change is clamped to 1.2 m of the ground it finds, after the pads; the offline bake
  doesn't clamp (V-TER-001, above). Bare earth (the 3DEP cache, `data/raw/alt-world/dem`) is not in the repo, so I did
  not measure the distance from it; V-TER-001 found the offline bake's road points (84 of its 500) up to 0.83 m from
  3DEP, before the pads and grading.
- **E. Paths (the requirement; the line walks roads only).** `grade.js` grades roads only (`:11`, `:47`); footways,
  cycleways and pedestrian ways are drawn at hy + 0.05 m (cycleways +0.045, `roads.js:237`). Under the 3,564 paved paths
  the page draws (253.9 km), 11,492 of 216,006 stations (5.32 %) change grade by more than 2 % per metre: 7.05 % on the
  2 m level (max 1.622), 5.80 % in the blend and 1.64 % on the ring.
- **Correction.** In V-TER-008 (above) I wrote that there is no road mesh for the terrain to meet. There is: the ribbons
  of B. That bullet now says so (corrected at 13:25).
- Logs: `vter005-roads-t49.txt` and `.json` in `.agyfleet/verifier-data/8782b502/`; the probe `vter005-roads.mjs` in
  `.agyfleet/verifier-tools/` (branch `agy/ft-verifier-atharv`), run as
  `node .agyfleet/verifier-tools/vter005-roads.mjs .devbuild --json <file>` (about 14 s and 3.7 GB; two runs gave
  identical output).
- **Verdict: V-TER-005 stays OPEN.** No check is in the repo, and the line fails as written on both counts. 3,306 world
  stations (1.04 %) change grade by more than 2 % per metre, mostly at junctions on the graded level, at the ring's grid
  lines and beside module pads, with 1 m steps where two decks end inside the decks of Old US Highway 231 and a
  secondary road. Every asphalt edge beside the terrain stands 6 cm over it by construction. A planner gap, below; no
  owner question.

### OPEN row checked while dev is idle: V-MAP-030 (buildings sit on the ground): not scored

- **Why this check.** At 13:36 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report, so another
  OPEN row: V-MAP-030 (P0; it depends on V-MAP-029, OPEN, above). The 01:02 check (above) found no tool for it, the
  V-TER-008 and V-TER-005 checks left the building pads to it, and no task names it. Requirement: "Every building,
  plaza, stair and slab meets the terrain with no gap or float over 5 cm and no clipping deeper than its foundation, on
  slopes as well as flat ground." Acceptance (`docs/final-vision.md:797`): [cpu] "A node check samples each building
  footprint perimeter every 2 m against the baked terrain and reports gaps over 5 cm; the report is empty."
- **This machine.** On battery (54 % at 13:36, 46 % at 14:45), powermode 2. The line is [cpu], so nothing was left out.
- **No such check exists.** None of the repo's 82 test files reads a footprint's base (`footprintBaseY`,
  `liftFootprint`, `footprintMinY`, `liftBase` or `.plinth`). Of its 115 tool files only `tools/cpu-check.mjs` does: a
  sanity check of `footprintBaseY` on a square at WALC (`:286-287`) and the base of a test interior (`:380`). Neither
  samples an outline against the ground.
- **What I ran.** A new probe, `vmap030-ground.mjs`, builds the game's world in Node with the repo's own harness
  (`runInProcessBakeSession`, `tools/net/collision-bake-node.mjs`): the page's hifi build with every module built at
  load. The page builds 11 modules later (`lod.defer`), but all 11 place themselves on the terrain (terrainAware) and
  flatten nothing, so building them at load changes no ground. The world has 230 modules, 1,568 zone footprints replaced
  by them and 3,843 zone footprints drawn as massing. Five grounds: the ground mesh as drawn near the camera (2 m
  triangles over `renderHeightAt`), that sampler itself, physics (`heightAt`), the committed collision bake and the
  offline terrain bake as packed, all at the default vertical exaggeration of 1.5. The constants are read from the
  source. A gap over 5 cm fails.
- **A. Zone massing: no gaps.** Each zone footprint is lifted to the median of the terrain on its outline
  (`terrain.js:237`, `:273-281`), after the module pads and the road grading (`hifi/index.js:193-198`, `:210`, `:228`),
  and `env/ctx-massing.js` draws its walls from yb = base − plinth (`:509`), where the plinth is min(14, max(2,
  base − the lowest ground on the outline + 0.4)) m (`terrain.js:278`, `:284`). At 129,718 stations every 2 m or less on
  the 3,843 outlines (21,851 on the 2 m level, 5,133 in the blend, 102,734 on the ring) and at 482,821 every 0.5 m or
  less, no wall bottom is more than 5 cm above any of the five grounds: 0 gaps. Every wall bottom is at least 0.21 m
  below the ground mesh and 0.38 m below the other grounds (half of them 2.00 m or more below the mesh, 95 % at least
  1.35 m). The 2 courtyard holes' walls: 203 stations, 0 gaps. Plinths: 3,629 at the 2 m floor, none at the 14 m cap,
  the largest 8.14 m. The drawn massing mesh agrees: of its 24,270 footprint vertices, 24,224 sit at base − plinth
  within 1 mm, 46 lower (a vertex shared with an adjoining footprint whose wall starts lower) and none higher.
- **Burial (information).** The line gives no depth for "clipping deeper than its foundation". The highest ground on a
  footprint's outline is above its base by up to 7.29 m (p50 0.25 m, p95 1.48 m), by over 2.5 m at 41 footprints, and
  above the roof at 4, all far east on the ring level: way/870017901 (7.29 m, 5.7 m tall, at (1258.5, −1764.0)),
  way/868435936 (6.86 m, 5.4 m tall, at (1262.8, −2276.8)), way/1211923966 (5.15 m, 4.7 m tall, at (1042.2, 3146.8)) and
  way/1121116552 (4.58 m, 4.4 m tall, at (1289.5, −1472.3)).
- **B. Module geometry: gaps.** The modules draw their own geometry, so for them the probe looks at what is drawn: at
  each station, the lowest drawn triangle within a 0.6 m square around it, as height above the local ground mesh (over
  5 cm is a gap; nothing within 3 m above the ground is "nothing"). Stations every 2 m or less on three sets of
  outlines: M, the massing footprints again, as a check of the method; S, the modules' building solids (their collision
  outlines: 2,122 that are not elevated, at least 2.5 m tall and at least 20 m², on the edges whose outward side is
  open); and R, the 1,568 zone footprints the modules replace. "Own" counts only the station's own module (or the
  massing, or the replacing module), "any" every module and the massing. Invisible objects and the 6 vehicle, prop and
  aircraft modules are left out.

  | Stations on | Measured against | Stations | Meet | 5–25 cm | 25–50 cm | 0.5–1 m | 1–3 m | Gaps | Nothing |
  |---|---|---|---|---|---|---|---|---|---|
  | M, massing outlines | massing mesh, or any | 129,718 | 129,718 | 0 | 0 | 0 | 0 | 0 | 0 |
  | S, module solids | own module | 83,686 | 80,824 | 380 | 254 | 41 | 201 | 876 | 1,986 |
  | S, module solids | any mesh | 83,686 | 80,879 | 380 | 250 | 35 | 191 | 856 | 1,951 |
  | R, replaced footprints | replacing module | 91,392 | 81,904 | 421 | 273 | 62 | 116 | 872 | 8,616 |
  | R, replaced footprints | any mesh | 91,392 | 87,381 | 591 | 296 | 93 | 221 | 1,201 | 2,810 |

  - A station meets the ground when the lowest geometry in its square is at most 5 cm above the ground, or below it. The
    square also catches doors, colonnades, open ground floors and outlines that don't follow the drawn walls, so not
    every gap or "nothing" is a floating wall: the spots below are for review, not verdicts.
  - The M rows check the method: the massing mesh's lowest geometry in each square is within 5 cm of the analytic wall
    bottom at 116,019 stations, lower by up to the slope across the square at 13,527, lower still at 172 (another
    footprint's wall in the square, up to 1.75 m) and never higher.
  - By module kind (S, any mesh): the 149 modules that place themselves on the terrain (terrainAware) have 315 gaps in
    73,709 stations (0.43 %); the 28 lifted whole (box diagonal 160 m or less) 2 in 2,467 (0.08 %); the 47 lifted per
    child (larger) 539 in 7,510 (7.18 %).
  - 60 of the 214 modules with stations have S or R gaps (any mesh). The most S gaps: `cordova` 293 (up to +0.47 m),
    `airport-hangars` 99, `alexander-field` 59 (up to +2.10 m), `union` 59, `walc` 54, `windsor` 37 (up to +2.52 m),
    `arms` 27 and `wiley` 26 (up to +2.82 m). The largest, one station per solid: `grissom#2` +2.90 m at (266.6, 102.9),
    `wiley#13` and `wiley#14` +2.82 m at (−566.1, −265.7) and (−579.2, −242.9), `windsor#20` to `windsor#22` +2.52 m
    near (−605.4, 59.8), `alexander-field#25` +2.10 m at (−2309.1, −1103.3) and `lilly#55` +1.73 m at (−299.3, 437.2).
  - V-MAP-087 (P1) reuses this check for `frieda-parker`, `tss` and `krach` (`docs/final-vision.md:1165`). `krach` has
    19 S gaps in 103 stations, up to +0.16 m. `frieda-parker` and `tss` get no stations at all: each of their solids
    (164 and 129) is elevated (63 and 48), under 2.5 m tall (20 and 5) or under 20 m² (81 and 76), and no replaced zone
    footprint is put down to them, so this probe measures nothing there.
  - Nothing within 0.6 m (any mesh): 1,951 S stations, most in `stewart` (180 of 390), `aquatic` (169 of 302), `lambert`
    (137 of 349) and `lilly` (130 of 450); and 2,810 R stations, most in `ae-west-d` (487 of 2,563) and `cary-quad` (325
    of 654), where nothing is drawn on the replaced outline (8,616 counting the replacing module alone).
- **B′. The per-child lift.** `liftModule` lifts a module whose box is over 160 m across child by child: a child 160 m
  across or less goes to the median of the ground on its own box's outline and gets a flattened pad, while a larger
  child rides at the median on the module box's outline with no pad (`hotspots.js:267`, `:271`, `:273`), and a child
  marked `liftWith` takes its sibling's lift, also with no pad (`:275`). In 7 of the 47 such modules no child got a pad,
  so all of each rides at its module median over ground nobody flattened: `cordova` (median −0.56 m), `union` (−2.90 m),
  `lilly`, `birck`, `honors`, `phys` and `elliott`. Their 2,436 S stations hold 401 of the 539 per-child gaps (cordova
  293, union 59, lilly 20, birck 12, honors 11, phys 6, elliott 0), and at 354 of them (cordova 291, union 50) the
  ground dips below the median and the geometry starts at it. In the other 40 modules, 123 of the 138 gaps stand on
  ground at or above the pad level, so the geometry itself starts higher: `walc` has 54 of the 138 (up to +0.10 m),
  `windsor` 37 (up to +2.52 m) and `krach` 19 (up to +0.16 m). The 28 modules lifted whole have 2 gaps, both on ground
  at or above their pad.
- **C. Pads moved after they were made.** The probe logs every `terrain.flattenPoly` call while the world is built (a
  wrapper set on the terrain object when `hifi/index.js:133` stores it; A and B came out the same with and without it):
  429 calls, 2 of them hidden sinks, which lower only the physics ground; 188 while the modules are built, before the
  first pad; the 104 pads `liftModule` made, each matched to its module's pad rect; and after them 9 calls from module
  files (afterLift hooks) and 128 from roomkit's microtasks (`roomkit/index.js:314`), which run after every pad: 1 site
  relevel (`:321`), 103 shell flattens (`:326`) and 24 door aprons (`:333`). Read at the 2 m grid nodes inside them, the
  pads are off their level by more than 5 cm at 12,170 of 142,788 nodes (8.52 %): 4,447 of 40,263 in 19 of the 28
  whole-module pads, from −2.70 to +1.17 m, and 7,723 of 102,525 in 44 of the 69 per-child pads, from −1.48 to +1.62 m
  (positive: the ground is above the pad). Every one has a last writer: a later module's pad at 6,923 (`smith`,
  `whistler` and `hansen` over `biochem` at 1,388; later pads over `engineering-fountain` at 1,050 of its 1,122 nodes,
  `frny` 411 and `hovde` 401), a later sibling pad at 1,185 (946 in `nelson`), roomkit at 1,851, `aquatic`'s own hook at
  716 (it sinks the ground under its decks and dry basins to base − 0.6 and base − 2.7 m, `aquatic.js:209-212`) and a
  graded road corridor at 1,495. `potr` passes `relevel` (`potr.js:491`), and its relevel lifts its site back up inside
  Lambertus' pad (the comment at `roomkit/index.js:316-318`: that pad is at −1.58 m under Potter's east wing and plaza,
  Potter's base −0.77 m), so the ground is up to 0.81 m above `world-lambertus`' pad at 763 nodes. Plazas, stairs and
  slabs stand on these pads; the line doesn't sample them, and neither did I.
- Logs: `vmap030-ground-t50.txt` and `.json` in `.agyfleet/verifier-data/8782b502/`; the probe `vmap030-ground.mjs` in
  `.agyfleet/verifier-tools/` (branch `agy/ft-verifier-atharv`), run as
  `node .agyfleet/verifier-tools/vmap030-ground.mjs .devbuild --json <file>` (about 15 s and 3.5 GB; three runs gave the
  same numbers).
- **Verdict: V-MAP-030 stays OPEN.** No check is in the repo. The zone massing meets the ground everywhere (0 gaps at
  129,718 stations on five grounds). The modules don't: at 856 S stations (and 1,201 R) the lowest geometry within 0.6 m
  is 5 cm to 3 m above the ground, in 60 modules, though some of these are doors or colonnades. 401 of them are in the 7
  modules lifted per child with no pad, 293 in `cordova`. 8.52 % of the pad nodes moved after their pad was made. A
  planner gap, below; no owner question.

### OPEN row checked while dev is idle: V-NPC-026 (server Bots): not scored

- **Why this check.** At 14:57 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report, so another
  OPEN row: V-NPC-026 (P0). It depends on V-NPC-014, IN_PROGRESS under T-0058, which names this row's DanBot soak as out
  of scope; no other task names it. Requirement: "Online, a combat-mode Room is topped up with Bots to its fill target
  (`BOT_FILL`, default 8, up to 16) while any person holds a Seat, and a Bot leaves when a person joins; Free Roam Rooms
  get no Bots. The Room creator chooses the Bots' difficulty (Normal by default). On the DanBot game server a Bot costs
  at most 0.05 ms per Tick on average." Acceptance (`docs/final-vision.md:4170-4171`): [cpu] "server tests assert fill,
  eviction order, the difficulty setting, that it reaches the Bots' tuning, and that a Free Roam Room is never filled";
  [cpu] "a soak of 8 Rooms of 16 Bots on the DanBot game server keeps the Bots' share ≤ 0.05 ms per Bot per Tick and
  late Ticks at or below 1.5 % (the DanBot limit in §2 and §12)".
- **This machine.** On battery (44 % at 14:57, 42 % at 16:20), powermode 2. Both lines are [cpu]. Line 2 names the
  DanBot game server, which agents may not touch, so its numbers below come from the same rooms run in-process on this
  Mac and are information only.
- **Line 1, the server tests.** `packages/server/test/bots.test.ts` and `config.test.ts` pass, 37 of 37 (13.7 s). They
  cover the fill and the eviction order: "fills a room up to the target with named bots, and empties it at 0"
  (`bots.test.ts:132`), "removes a bot for each person who joins, and adds one back when they leave" (`:154`), "removes
  the newest bots first when the target drops" (`:172`), "in tdm removes from the bigger team first" (`:184`) and "a
  person joining a full room takes the newest bot seat, and the bots catch up" (`:198`); and `BOT_FILL`'s default of 8
  (`config.test.ts:25`) and its limit of 16 (17 throws, `:114`). The code agrees: with nobody seated the target is 0,
  otherwise `BOT_FILL` (`room.ts:1015-1024`, `config.ts:236`), and a person joining a full room takes the seat
  `botToEvict` picks, the newest Bot, from the bigger team in tdm (`room.ts:458-474`, `:1047-1069`;
  `server/src/bots.ts:165-186`). No test covers the line's other three parts, and none of them is built:
  - **The difficulty setting.** Nothing on the server or in the protocol carries one. A create join is
    `{kind: 'create', private, mode?}` (`shared/src/net/protocol.ts:282`), and `validateJoin` rebuilds it from those
    fields alone (`:482-487`), so any other field is dropped without an error. Through the codec, a create hello with
    `difficulty: 'hard'` and one with `botDifficulty: 'easy'` were both accepted, and came out as
    `{"kind":"create","private":false,"mode":"tdm"}` and `{"kind":"create","private":true}`. `RoomOptions`
    (`server/src/contracts.ts:207-233`) and `openRoom`'s factory call (`server/src/rooms.ts:606-614`) carry no
    difficulty either, and "difficult" appears nowhere in `packages/server/src`, `packages/server/test` or
    `packages/shared/src`. The client refuses a `difficulty` address flag online (`saltline/src/net/online.js:62`).
  - **That it reaches the Bots' tuning.** `RoomBots.create` gives each Bot the room's director, the match's movement
    tuning, a think interval and a phase, and no `tune` (`server/src/bots.ts:195-206`), so every Bot takes
    `options.tune ?? BOT_TUNE` (`sim/src/saltline/bots.ts:562`), one frozen object (`:180`). The probe below seated 8
    Bots with `fillBots` in a room from the server's factory: all 8 hold `BOT_TUNE` itself, and `BotTune` has no
    difficulty key. `BOT_TUNE`'s reaction (0.45 s), far and near spread (0.07 and 0.028), sight range (45 m), burst
    cooldown (0.9–1.9 s) and attackers on one target (2) are V-NPC-014's Normal, so every server Bot plays Normal.
    - Information for V-NPC-014: with more than 5 Bots alive the director allows 3 attackers on one target
      (`maxTokensCrowd` and `crowd`, `sim/src/saltline/bots.ts:155-156`, `:410`), a number none of V-NPC-014's
      difficulties has (1 / 2 / 4). A room at the default fill of 8 is in that state whenever 6 of its Bots are alive.
  - **Free Roam.** The server has no Free Roam room. The protocol's modes are `ffa` and `tdm` (`MatchMode`,
    `shared/src/net/protocol.ts:16`), and a hello asking for `free-roam` or `sandbox` is refused ("CodecError:
    hello.join.mode: expected 'ffa' or 'tdm'", for a create and for a quick join; `:454-458`). Every room the server
    opens is topped up whenever a person holds a seat (`room.ts:1015-1024`), so "a Free Roam Room is never filled" has
    nothing to test.
- **Line 2's shape.** "8 Rooms of 16 Bots" can't come from the fill rule: Bots fill a room only while a person holds a
  seat, and a room has 16 seats, so a filled room holds at most 15 Bots beside that person. The probe seats 16 Bots
  directly (`fillBots(room, 16)`), as bots-only rooms.
- **Line 2 on this Mac (information).** A new probe, `vnpc026-bots.mjs`, builds 8 rooms with the server's own factory
  (`createRoomFactory`, as `server/src/main.ts:78` does, with the committed collision bake and the bridged nav), seats
  16 Bots in each and steps all 8 once per tick for 5 simulated minutes after a 5 s warm-up (18,000 ticks; seed 26026).
  It uses the server's match rules with no warm-up and with score and time limits no match reaches, so each room keeps
  one arena throughout. The room times its own bots phase (Bot thinking and the fill, `room.ts:719-726`, `:786-790`, the
  phase `/metrics` reports); the probe divides it by the Bots seated (128 of 128 every tick) and times the whole tick
  around the 8 rooms. Three runs, tdm twice and ffa once:

  | Per tick, 8 rooms of 16 Bots | tdm, run 1 | tdm, run 2 | ffa |
  |---|---|---|---|
  | Bots phase per Bot, average | 0.0053 ms | 0.0053 ms | 0.0020 ms |
  | Bots phase per Bot, p99 and max | 0.0832, 0.1812 ms | 0.0831, 0.1771 ms | 0.0234, 0.1321 ms |
  | Whole tick, average | 0.828 ms | 0.827 ms | 0.448 ms |
  | Whole tick, p99 and max | 10.845, 23.404 ms | 10.810, 22.849 ms | 3.578, 17.148 ms |
  | Bots' share of the tick | 81.6 % | 81.6 % | 56.7 % |
  | Ticks over 8 ms | 600 | 599 | 75 |
  | Ticks over the 16.7 ms period | 7 (0.039 %) | 6 (0.033 %) | 2 (0.011 %) |
  | Late by the server ticker's rule | 0 | 0 | 0 |
  | Late if ticks took 2× as long | 80 (0.444 %), 1 skipped | 73 (0.406 %), 1 skipped | 7 (0.039 %), 0 skipped |
  | Late if ticks took 3× as long | 637 (3.539 %), 25 skipped | 629 (3.494 %), 24 skipped | 68 (0.378 %), 4 skipped |

  - The average is far inside 0.05 ms per Bot per Tick here, but it hangs on the arena. In tdm, room 1, on `slayter`
    (centre (−718, −507)), spent 9,195.4 ms in its bots phase, 0.0319 ms per Bot per Tick, 75.5 % of all 8 rooms' bots
    time; the other seven cost 0.0011–0.0033 ms, `statue` the most. In ffa the same room cost 0.0085 ms. Per room in tdm
    run 1 (run 2 is within 1 %, with the same counts):

  | Room | Arena | Bots phase | Per Bot per Tick | Path searches | Their time | Retries with no circle | Their time |
  |---|---|---|---|---|---|---|---|
  | 0 | `lawson` | 315.6 ms | 0.0011 ms | 5,633 | 144.7 ms | 0 | 0.0 ms |
  | 1 | `slayter` | 9,195.4 ms | 0.0319 ms | 9,056 | 9,026.2 ms | 2,462 | 7,146.7 ms |
  | 2 | `honors` | 392.6 ms | 0.0014 ms | 5,621 | 167.7 ms | 2 | 0.0 ms |
  | 3 | `founders` | 322.8 ms | 0.0011 ms | 5,796 | 112.0 ms | 2 | 0.0 ms |
  | 4 | `lawson` | 326.5 ms | 0.0011 ms | 5,700 | 150.4 ms | 0 | 0.0 ms |
  | 5 | `stadium` | 350.2 ms | 0.0012 ms | 5,920 | 196.7 ms | 0 | 0.0 ms |
  | 6 | `lawson` | 324.8 ms | 0.0011 ms | 5,560 | 152.0 ms | 0 | 0.0 ms |
  | 7 | `statue` | 945.2 ms | 0.0033 ms | 6,896 | 689.4 ms | 227 | 51.1 ms |

  - Path searches are the cost: 87.4 % of the tdm bots phase (10,639.1 ms in 50,182 calls; 87.3 % in run 2) and 97.2 %
    of the time in the ticks over 8 ms (62.9 % and 96.0 % in ffa). A Bot plans inside its arena circle and, when that
    search fails, searches again with no circle (`sim/src/saltline/bots.ts:1280-1281`). The search skips a goal in
    another component of the nav grid at once (`nav.ts:288-289`), but the components are the whole grid's, which a
    circle doesn't change ("a circle only closes cells"). So when the only way to a goal leaves the circle, A* first
    expands everything it can reach inside the circle, fails, and then searches the campus grid of 2,075 by 2,675 cells,
    with no cap on the cells either search expands (`astar`, `nav.ts:624-675`). In tdm, 2,693 such retries took
    7,197.8 ms, 68 % of all search time, and 2,462 of them (7,146.7 ms) were in room 1. The longest search, 13.9 ms
    (13.7 ms in run 2), expanded 68,564 cells from (−715.8, −580.6) to (−715.1, −445.6), inside `slayter`'s arena, with
    no circle. In ffa: 1,048 retries, 1,714.1 ms of 2,875.9 ms, 1,042 of them in room 1.
  - The same kind of cost was found before: "Before the server's nav fix, Bots searching between disconnected nav areas
    made 1.46% of Ticks late" (`docs/build-status.md:636`). That fix skips searches between components; searches that
    only the arena circle makes fail are not skipped.
  - Late Ticks: replayed over the measured ticks, the server ticker's rule (late when a tick starts more than half a
    period after it was due, `ticker.ts:170`; after 4 catch-up ticks the backlog is skipped, `:119`, `:191-198`) finds
    no late Tick in any run. DanBot is not this Mac: a whole Tick there costs about 13 times as much per player
    (`docs/build-status.md:641`), mostly in TLS sends, with the simulation close to the local figures (`:647`), and
    about 0.15 % of its Ticks start late with nobody playing (`:653`), so how much slower these Bots run there is
    unknown. As a what-if only: if every tick took 2× as long, 0.41–0.44 % of the tdm ticks would be late (0.04 % in
    ffa); at 3×, 3.49–3.54 %, over the line's 1.5 % (0.38 % in ffa). Only a soak on DanBot can score line 2.
  - No Bot errors, step exceptions or log warnings in any run.
- **Which difficulties (asked in `QUESTIONS.md`).** The rows disagree about the set the room setting would offer.
  V-NPC-014 has Easy, Normal and Hard, with "the same names and numbers" online (`docs/final-vision.md:4089`);
  V-GAME-038 has Normal, Hard and Brutal for online bot fill (`:3335`), with Hard at 0.38 s and 3 attackers against
  V-NPC-014's 0.30 s and 4, and Bot health of 115 and 130, which V-NPC-013 rules out ("Bots get no extra health, damage
  or speed on any difficulty", `:4082`); V-NET-008 (`:5152`) and V-UI-006 (`:5652`) have Standard, Hard and Brutal. The
  tasks follow different rows: T-0058 (claimed) Easy, Normal and Hard in `sim/src/saltline/bot-combat-ai.ts`; T-0026 (in
  review) normal, hard and brutal presets in `sim/src/saltline/bots.ts`, the file the server's Bots run; T-0056 (in
  review) all four as a room setting. Asked at 16:13 (`QUESTIONS.md`, 2026-12-09T21:13:13Z).
- Logs: `vnpc026-bots-t51.txt` and `.json` (tdm, run 1), `vnpc026-bots-t51b.*` (tdm, run 2), `vnpc026-bots-t51-ffa.*`
  and `vnpc026-tests-t51.txt` in `.agyfleet/verifier-data/8782b502/`; the probe `vnpc026-bots.mjs` in
  `.agyfleet/verifier-tools/` (branch `agy/ft-verifier-atharv`), run as
  `node --no-warnings .agyfleet/verifier-tools/vnpc026-bots.mjs --mode tdm --json <file>` (about 25 s; 17 s for ffa).
  The search counts (calls, failures, retries, cells) were the same in both tdm runs, and the averages differ by under
  1 %.
- **Verdict: V-NPC-026 stays OPEN.** Line 1's tests pass for the fill and the eviction order, but the difficulty
  setting, its reaching the Bots' tuning and Free Roam rooms are not built: the server drops a difficulty field, every
  Bot runs `BOT_TUNE` (Normal's numbers), and the protocol has no Free Roam mode. Line 2 needs DanBot. On this Mac 8
  rooms of 16 Bots average 0.0053 ms per Bot per Tick in tdm with no late Ticks, but on one arena, `slayter`, a room
  costs 0.0319 ms per Bot per Tick, from path searches retried over the whole campus. The difficulties are an owner
  question (asked in `QUESTIONS.md`); the rest is a planner gap, below.

### OPEN rows checked while dev is idle: V-UI-042 (text size and contrast) and V-UI-044 (input and menus): not scored

- **Why this check.** At 16:30 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report, so I read
  two more OPEN rows, together because one audit serves both. V-UI-042 (P0) depends on V-UI-017 and V-UI-044 (P0) on
  V-UI-014, both IN_PROGRESS under tasks in review (T-0043 and T-0047). No task claims either row: T-0050 lists the
  "full-app `axe-core` contrast/focus audit (`V-UI-042`, `V-UI-044` — queued once UI screens merge)" as out of scope.
  V-UI-042 (`docs/final-vision.md:5945`): "All UI text is ≥ 14 px at 100% UI scale, and UI scale runs 75–150%. Text and
  essential icons have contrast ≥ 4.5:1 against their background panel, and large text ≥ 3:1." Acceptance (`:5947`):
  [cpu] "An automated contrast audit (axe-core) of the title screen, settings, pause menu, HUD, scoreboard and every
  error card reports zero contrast violations and no text smaller than 14 px at 100%." V-UI-044 (`:5961`): "Aim, crouch,
  sprint and lean each offer a hold or toggle setting. Every menu and card works with keyboard only (Tab, arrows, Enter,
  Esc) and with a gamepad, and shows a visible focus ring. Every interactive element has an accessible name for screen
  readers. No timed input in menus is shorter than 10 s." Acceptance (`:5963-5964`): [cpu] "An axe-core audit of all
  menus reports zero missing-label or focus violations, and a keyboard-only script completes title → settings → back →
  start match." [cpu] "A unit test with toggle aim confirms one press enters ADS and a second press exits."
- **This machine.** On battery (42 % at 16:32, 36 % at 17:39), powermode 2. All three lines are [cpu], and none can pass
  yet: there is no audit, keyboard-only script or toggle-aim test to run. So this check reads the code and scans the
  styles, without a browser, and scores nothing. Paths below are under `packages/saltline/` unless they start with
  `docs/`.
- **No audit yet.** No package depends on axe-core, jsdom, happy-dom, Playwright or Puppeteer (none is in
  `node_modules/.pnpm` either), and none of the 82 test files checks axe, a font size, contrast or a focus style.
  axe-core's rule list for 4.14 (saved with the logs; the latest release is 4.14.1) has 105 rules, among them
  `color-contrast`, but none for a minimum text size and none for a visible focus ring: the rules that mention focus
  (`aria-hidden-focus`, `nested-interactive`, `scrollable-region-focusable`, `frame-focusable-content`, `skip-link`,
  `aria-text` and the experimental `focus-order-semantics`) check what can take focus, not how focus looks. So
  V-UI-042's audit needs a size check beside axe, and V-UI-044's a focus-ring check.
- **V-UI-042, text size.** A style scan (`vui042-static.mjs`, below) read 573 rules (the `<style>` in `index.html`,
  `src/ui/idcard.css` and CSS strings in 99 scripts) and 14 inline styles. It resolves px, pt, rem, vw, vh, clamp(),
  calc(), min() and max() at 1280×720 and 1920×1080 with a 16 px root. 105 of the 167 font sizes are under 14 px at both
  windows, the smallest 8 px; none of the rest falls under 14 px on a smaller window through a clamp() floor, and 7
  sizes in `cqw` are not judged. The first ten rows are sections of `index.html`:

  | Where | Sizes | Under 14 px | Smallest, and examples |
  |---|---|---|---|
  | `index.html`: boot | 3 | 2 | 12 px: `.boot-sub` (:41), `#fatal` (:44) |
  | HUD | 31 | 23 | 8 px: `.h-map-k kbd` (:80); `.h-tape b.num` 9 px (:61), `.h-msg` 11 px (:146) |
  | radio subtitles | 2 | 1 | 11 px: `.comms-who` (:196) |
  | touch controls | 4 | 2 | 10 px: `.t-swap` (:214); `.t-btn` 12 px (:206) |
  | title | 15 | 10 | 10 px: `kbd` (:290); `.m-pick label`, `.m-note` 11 px (:259, :264) |
  | paused, dead and debrief cards | 8 | 4 | 11 px: `.m-line` (:300); `.m-k` 12 px (:296) |
  | settings panel | 7 | 6 | 11 px: `.panel-b h3`, `.panel-note` (:321-322); labels, buttons 13 px (:326, :328) |
  | intro location card | 2 | 1 | 11 px: `.loc-card span` (:348) |
  | online (drawer, status, error card) | 18 | 13 | 10 px: `.net-debug-f` (:427); error card 12 px (:408, :410) |
  | narrow screens (at most 760 px wide) | 8 | 1 | 11 px: `.m-eyebrow` (:443) |
  | `src/ui/idcard.css` | 13 | 3 | 10 px: `.idc-badge i` (:49); 7 `cqw` sizes not judged |
  | `src/campus/alt/travel-menu.js` | 9 | 8 | 9.5 px: `.tm-p` (:223) |
  | `src/game/minimap3d.js` | 3 | 3 | 8 px: `.ft-mm-k kbd` (:525) |
  | `src/modes/index.js` (solo score bar, board) | 10 | 7 | 10 px: `.sl-s-lim` (:250); `.sl-board` 13 px (:238) |
  | `src/net/match-ui.js` (online match) | 30 | 18 | 10 px: `.nm-lim`, `.nm-tag` (:67, :100); `#net-board` 13 px (:92) |
  | inline styles in 4 scripts | 4 | 3 | 12 px: `fly.js:27`, `boot.js:325`; `walk.js:47` 13 px |
  | All | 167 | 105 | 8 px |

  - These are declared sizes, not rendered text, and the scan applies no media query: 3 of the 105 apply only on narrow
    windows, `index.html:443` at most 760 px wide and `src/modes/index.js:254` and `src/net/match-ui.js:101` at most
    720 px. Still, every screen the acceptance line names has text under 14 px: the title, the settings panel, the
    paused card (`src/game/hud.js:632`, `:634`), the HUD, both scoreboards and both error cards (`#fatal` and the online
    error card). With no UI scale (next bullet), 100 % is the only size.
  - Canvas text, which axe can't see: the minimap and campus map labels are drawn at 9–15 px, many under 14 (9 px at
    `src/game/minimap3d.js:840`, `:858`, `:895` and `src/game/minimap.js:293`, `:424`; 10–12 px in
    `src/game/minimap-atlas.js:409-489`), and online players' name plates at 12 px (`src/net/remote-players.js:34`,
    `:167`, `:216`). The audit needs its own check for canvas text.
- **V-UI-042, UI scale.** There is none. The settings pane (`src/game/hud.js:671-687`) offers difficulty, enemies,
  weapon position, graphics quality, mouse sensitivity, invert Y, crosshair size and opacity, master volume, field of
  view and full screen, and nothing in `src/` or `index.html` reads a HUD or UI scale. V-UI-017's "HUD scale: 75–150%"
  (`docs/final-vision.md:5734`) is T-0043's `hudScale` (`75`–`150`) and `--ft-hud-scale`, in a new `src/ui/settings.js`;
  T-0043 is in review and not on dev, whose `src/ui/` holds only the ID card. V-UI-042 says UI scale and audits the
  menus too, so a HUD-only scale may not be enough.
- **V-UI-042, contrast (information).** The scan pairs each text colour with a background set in the same rule: 35
  pairs, none below its threshold even over black, and 12 below only if white is right behind them, which matters only
  for an element drawn straight over the 3D view rather than inside an opaque panel. Among them are `.btn` at 3.49
  (`index.html:266`), `.t-btn` at 2.02 (`:206`) and `#net-edge` at 3.95 (`src/net/match-ui.js:88`); the scoreboards'
  50 % veils (3.13) don't count, since their rows sit on 90 % panels (`match-ui.js:94`, `src/modes/index.js:240`). The
  theme colours (`index.html:16`, `:18`) give at least 5.34:1 on the ink colour, except `--bone-faint` (1.85) and the
  unused `--rust`; on the 72 % plate with white behind it, `--bone-dim` gives 3.76, `--signal` 4.36, `--steel` 2.98 and
  `--alarm` 2.23.
  - Two things the scan leaves out, opacity and backgrounds set on a parent, take three small labels below 4.5:1 even
    over black. The score limits `.sl-s-lim` and `.nm-lim` (10 px at opacity .55, `src/modes/index.js:250`,
    `src/net/match-ui.js:67`), inside bars of 80 % bone on the 72 % plate (`modes/index.js:245-246`, `match-ui.js:58`,
    `:63`), come to about 3.6:1. The net overlay's footer "F3 hides" (`.net-debug-f`, 10 px in `--bone-faint`,
    `index.html:427`, on the 82 % `.net-debug` panel, `:417`; `src/net/netdebug.js:123-126`) comes to about 1.8:1; the
    overlay is a debug view (F3 or `?netdebug`, `netdebug.js:162`, `:207`) marked `aria-hidden="true"` (`:102`). The
    online drawer's input placeholders are `--bone-faint` too (`index.html:369`). The 132 rules that set a text colour
    on an inherited background are not judged here.
  - axe can't read colours through the WebGL canvas: for text on a translucent panel over the 3D view it reports "needs
    review", not a violation, so zero violations would not cover that text.
- **V-UI-044, hold or toggle.** There is no setting; each device has one fixed behaviour. Keyboard and mouse are hold
  only: aim is the right button while held, sprint Shift, crouch C or Ctrl (`src/game/audio.js:2007`, `:1854-1858`,
  `:2366-2369`). On touch, AIM toggles (`audio.js:2126`; the legend says "AIM toggles", `hud.js:587`), sprint is the
  stick pushed fully forward (`audio.js:2355`) and there is no crouch button (`:2108-2116`). On a pad, aim and crouch
  are held (`:2223`, `:2226`) and a left-stick click latches sprint until the stick eases back (`:2295`). Nothing leans:
  no key, button or setting does, and "lean" in the code is only body and arm animation, weapon sway, props and scenery.
  T-0031 (in review) adds `aimMode`, `crouchMode` and `sprintMode` (`'hold' | 'toggle'`) for V-GAME-040 in a new
  `src/ui/controls.js`; nothing on dev reads them, and no test toggles aim.
- **V-UI-044, keyboard.** The menus are HTML buttons, so Tab and Shift+Tab move focus and Enter or Space press (the
  game's key handler skips those keys on a focused button, `src/game/audio.js:1996-1997`); the settings panel traps Tab
  and closes on Esc (`src/game/hud.js:886-896`), and Enter on the title starts a match unless a button has focus or the
  panel is open (`src/game/loop.js:388-394`). Arrow keys don't move focus: the menus' move, adjust and accept functions
  (`hud.js:897-928`, `:948-951`) run only from `uiPressed` (`loop.js:662-670`), which only the gamepad fills
  (`audio.js:1931-1933`, `:2299`, `:2316-2319`), and the arrows are bound to turning the view (`:1874-1877`; sliders
  still take them, since keys on inputs are skipped, `:1996`). So title → settings → back → start match looks possible
  with Tab, Enter and Esc (`hud.js:610`, `:887`, `:609`), but there is no keyboard-only script, and the row names arrows
  too. The fast-travel menu (T, offline only) takes arrows, Enter and Esc (`src/campus/alt/travel-menu.js:301-315`), but
  nothing in it takes focus, and it swallows every key while it is up (`:304`).
- **V-UI-044, gamepad.** The HUD menus work with a pad: the D-pad or left stick moves, A accepts, B goes back and Start
  presses the main button (`audio.js:2232`, `loop.js:662-670`; the controls pane says so, `hud.js:694`). That reaches
  the online drawer too, which `src/net/lobby.js` moves into the title and pause screens (`index.html:469`,
  `hud.js:925-926`, `:947`). Two menus have no pad support: the online error card (Quick Play, Try again, Back to title;
  `src/net/status-ui.js:138-158`) is built on `#app` (`:114`), outside the screens and panel the pad moves through
  (`hud.js:897-900`), and has no pad code of its own; the fast-travel menu has none either.
- **V-UI-044, focus ring.** Menu buttons and inputs get a 2 px `--signal` outline on `:focus-visible`, and on `:focus`
  while the pad drives (`index.html:274-277`); the error card's buttons get one too (`:414-415`), and the drawer's
  inputs change their border colour (`:371`). In `index.html`, `outline: none` is set on three panels that take focus
  only from script (`:313`, `:360`, `:407`) and on the 3D view (`:33`), which is in the tab order
  (`<canvas id="view" tabindex="0">`, `:467`), so Tab can land on it with no ring. The fast-travel menu shows its choice
  with a class (`.tm-r.sel`, `src/campus/alt/travel-menu.js:220`), since nothing in it takes focus. Whether each ring
  shows against its panel, and whether Tab reaches the view while a menu is up, needs a browser.
- **V-UI-044, names.** The HUD menus label their groups and controls (`hud.js:614-617`, `:663-687`: `aria-labelledby`,
  `label for`, a dialog with tabs), the touch buttons have labels (`audio.js:2101`), the ID card is an image with a
  label (`src/ui/idcard.js:129`), and the drawer and the error card are labelled dialogs (`index.html:472`,
  `src/net/status-ui.js:139-142`). The fast-travel menu has no roles: its rows act as buttons but are `div`s with a
  `title`, picked on mouse-down (`travel-menu.js:255`, `:281`), in a plain `div` (`:280`), so a screen reader isn't told
  they can be pressed. A browser audit must confirm the rest.
- **V-UI-044, timed input.** None found. The deploy card's 5 s (`src/net/match-ui.js:40-41`), the respawn and next-match
  countdowns (`:597`, `:603`, `:656`) and the away notice (`status-ui.js:308-316`) only show text: `match-ui.js` makes
  no buttons, and `status-ui.js` sets no timers.
- **Lean (asked in `QUESTIONS.md`).** V-UI-044's requirement is the only place the vision mentions lean: V-GAME-039's
  default controls (`docs/final-vision.md:3342`), V-GAME-040's "toggle or hold for aim, crouch and sprint" (`:3348`) and
  V-UI-014's rebind list (`:5714`) have none, and no task mentions it. Asked at 16:45 (`QUESTIONS.md`,
  2026-12-09T21:45:11Z) whether V-UI-044 should drop lean to match V-GAME-040, or a movement row (§7.2) should define it
  and V-GAME-039, V-GAME-040 and V-UI-014 add it.
- Logs: `vui042-static-t52.txt` and `axe-core-4.14-rule-descriptions.md` (axe-core's rule list) in
  `.agyfleet/verifier-data/8782b502/`; the scan `vui042-static.mjs` in `.agyfleet/verifier-tools/` (branch
  `agy/ft-verifier-atharv`), run as `node .agyfleet/verifier-tools/vui042-static.mjs .devbuild/packages/saltline`
  (0.5 s; a second run gave the same output).
- **Verdict: V-UI-042 and V-UI-044 stay OPEN.** Neither audit exists, and axe alone can't check text size or a focus
  ring. For V-UI-042, 105 declared sizes are under 14 px, there is no UI scale, and three small labels fall below 4.5:1
  even over black. For V-UI-044, aim, crouch and sprint have no hold or toggle setting, arrows don't move focus in the
  menus, the online error card and the fast-travel menu have no pad support, the fast-travel menu's rows have no role
  and take no focus, and no test toggles aim. Lean is an owner question (asked in `QUESTIONS.md`); the rest is a planner
  gap, below.

### OPEN row checked while dev is idle: V-TER-004 (named slopes): not scored

- **Why this check.** At 17:48 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report, so I read
  one more OPEN row: V-TER-004 (P1), which no task claims and which depends on V-TER-001 (OPEN). V-TER-004
  (`docs/final-vision.md:1717`): "The landmark slopes match survey: Beering Drive's 12 m (true) rise from Stadium Avenue
  to Tower Drive, Stadium Avenue's 14 m (true) rise from the Mackey low point to Slayter, the Wooden Drive cycleway from
  2.6 m to 14.4 m with its steepest stretch near 11% between z −726 and −765, Slayter Hill's bowl, the Hilltop rise, the
  Chauncey Hill bluff down to the Levee and River Road, and the Happy Hollow ravine." Acceptance (`:1719`): [cpu] "A
  node check measures each named profile on the baked terrain and confirms true-scale rise within 0.5 m and peak grade
  within 1%."
- **This machine.** On battery at 17:48 (36 %), on mains from 18:03 (69 % at 18:22). The line is [cpu] and can't pass
  yet: there is no check to run. So I measured the profiles with my own probe, on the CPU, and score nothing. Paths
  below are under `packages/saltline/` unless they start with `data/`, `docs/`, `packages/` or `tools/`.
- **No check in the repo.** None of the 82 test files measures a slope or reads 3DEP. The four that mention one of the
  places use the word for something else: a match zone (`packages/server/test/e2e.test.ts:436`), a wooden box
  (`tools/collision-audit/fixes.test.ts:252`), a person (`tools/compliance-scan.test.ts:130`) and pose names
  (`tools/pose-budget.test.ts:57`, `:62`). `tools/cpu-check.mjs:281` checks only that the Slayter ridge stands more than
  5 m above the stage (the two points are at `:209`).
- **The probe.** `vter004-slopes.mjs` (below) samples each profile every 1 m along its path: on the bake at true scale
  (the page's `createTerrain`, `src/campus/terrain.js`, over the levels in `public/campus/hifi/terrain.json`, with no
  exaggeration), on USGS 3DEP (the 3DEPElevation `getSamples` service, bilinear, minus the 189.95 m datum; 1 m data at
  all 4,706 points) and, for information, on the bake after the page's road grading and at the page's default vex 1.5
  (`VEX_DEFAULT`, `src/campus/terrain.js:25`). For each it reports the rise (end minus start) and the steepest grade
  over 5, 10 and 20 m of path, and it passes a profile when the bake's rise is within 0.5 m of 3DEP's and its steepest
  10 m within 1 point. The vision gives numbers for the first three profiles only; the other four lines are mine, so
  their results size the gap rather than score it:

  | Profile | Line | Length | Rise, bake / 3DEP | Steepest 10 m, bake / 3DEP | Probe |
  |---|---|---|---|---|---|
  | Beering Drive to Tower Drive | OSM ways 5330360, 635838190 | 167.3 m | 2.15 / 2.17 m | 2.4 / 2.9 % | PASS |
  | Stadium Avenue | x −62.6 to −800.0, 9 OSM ways | 737.8 m | 0.35 / 0.34 m | 5.1 / 4.3 % | PASS |
  | Wooden Drive cycleway | OSM way 5330616 | 352.1 m | 11.04 / 11.07 m | 9.2 / 9.3 % | PASS |
  | Slayter Hill (my line) | stage to ridge | 119.8 m | 15.50 / 14.60 m | 24.1 / 24.9 % | FAIL: rise |
  | Hilltop rise (my line) | Hilltop Drive, OSM way 5334849 | 215.5 m | 7.13 / 7.14 m | 7.2 / 5.6 % | FAIL: grade |
  | Chauncey bluff (my line) | State Street, 4 OSM ways | 254.0 m | −14.74 / −14.75 m | −11.7 / −8.3 % | FAIL: grade |
  | Happy Hollow ravine (my line) | `hh-ravine` pose | 250.0 m | 2.65 / 6.50 m | 35.7 / 72.0 % | FAIL: both |

- **The bake follows 3DEP on the three numbered profiles.** Along them it is at most 0.13 m from 3DEP (median 0.01 to
  0.02 m), its rise is within 0.03 m of 3DEP's and its steepest 10 m within 0.8 points.
- **The vision's numbers are not the survey's.**
  - Beering Drive rises 2.17 m from Stadium Avenue to Tower Drive (bake 2.15 m), not 12 m. From that corner Tower Drive
    climbs west to its crest, 19.41 m at (−876.8, −683.8): 19.88 m above the start on Stadium Avenue (bake 19.83 m),
    passing 12 m above it at (−763.4, −657.4). Beering Drive itself goes on north of Tower Drive and passes 12 m above
    the start at about z −756. So neither "to Tower Drive" (`:1717`) nor V-TER-002's "to the Tower Drive crest"
    (`:1705`, 24 m ±2 m at vex 2.0) is 12 m, and T-0007 (open) asks for 12 m ±1 m at vex 1. `docs/alt/athletics.md:30`
    has the only other Beering Drive numbers, north of Tower Drive: it "climbs 5 m between z −674 and −715 and reaches
    14.9 m at z −960" (3DEP: 4.24 m and 15.12 m; bake 4.24 m and 15.05 m).
  - Stadium Avenue's low point near Mackey is −1.05 m at x −468.3 (bake −0.98 m at x −472.3). South of Slayter Center,
    at x −718.3, the avenue is −0.45 m, and at x −800.0, south of the ridge point of `tools/cpu-check.mjs:209`, it is
    2.03 m: 3.08 m above the low (bake 3.02 m), not 14 m. Along the whole mapped avenue west of the low, to x −1131.7,
    it is never 14 m above it: its highest point is 8.84 m at x −1031.2, 9.9 m above the low (bake 8.86 m at x −1058.2,
    9.8 m).
  - The Wooden Drive cycleway's numbers come from `docs/alt/athletics.md:30`: "from about 2.6 m at (−236, −646) to
    14.4 m at (−300, −880) on the 3DEP terrain, steepest (about 11 %) between z −726 and −765". The path starts at
    (−236.2, −646.4), at 2.58 m, and (−300, −880) is 14.41 m (bake 2.59 m and 14.41 m), as stated, though that point is
    13.4 m off the path, whose nearest point, (−287.8, −885.5), is 14.19 m. But between z −726 and −765 (39.1 m of path)
    it averages 7.5 % on both, and its steepest 5, 10 and 20 m there are 9.1, 8.8 and 8.4 % (bake 8.5, 8.3 and 8.2 %);
    the steepest anywhere on it are 9.6, 9.3 and 8.9 % (bake 9.5, 9.2 and 8.9 %), from z −773.7, just past the stretch.
    At the page's default vex 1.5 the bake averages 9.5 % over the stretch, and its steepest 10 m is 10.3 % inside it
    and 11.5 % on the whole path (from z −770.8).
- **The other four.** The vision gives no endpoints or numbers for these, so each line is mine:
  - Slayter Hill, a straight line from the stage at (−721, −510) up to the ridge at (−794, −605) (the points of
    `tools/cpu-check.mjs:209`): the bake's rise is 0.90 m too large because it is 0.31 to 1.02 m below 3DEP over the
    first 20 m, under Slayter Center and its roof (OSM ways 283275010 and 1193671969, the first 16 m) and just past
    them; these are the only samples more than 0.25 m off. From the point 20 m along, (−733.2, −525.9), to the ridge the
    bake rises 15.1 m against 15.0 m, and its steepest 10 m is 24.1 % against 24.9 %.
  - The Hilltop rise, along Hilltop Drive (OSM way 5334849) from Tower Drive at (−778.6, −663.0) to (−710.4, −866.6):
    rise 7.13 m against 7.14 m, but the bake stands up to 0.16 m above 3DEP at (−760.0, −743.9), the top of its steepest
    10 m, which makes that 7.2 % against 3DEP's 5.6 %. Over 10 m, 0.1 m is 1 point.
  - The Chauncey bluff, along State Street (OSM ways 895558625, 926649440, 926649441 and 895146652) from the corner of
    Chauncey Avenue at (601.5, 441.2) down to River Road at (814.0, 579.9): rise −14.74 m against −14.75 m, but the bake
    is up to 0.33 m off 3DEP on the bluff: about 0.3 m above it at (724.2, 525.5), where the bake's steepest 10 m
    begins, which makes that −11.7 % against 3DEP's −8.3 %, and about 0.3 m below it at (693.6, 504.7). The last 17
    samples, from x 800.5 to River Road, are in the blend to the ring's 12 m grid, outside the detailed area, but within
    0.2 m of 3DEP.
  - The Happy Hollow ravine, along the sight line of the `hh-ravine` pose (`tools/alt-context/poses.json:56`),
    (700, −1700) to (900, −1550). Happy Hollow is outside the detailed area (`docs/final-vision.md:605`: x −3350…+800,
    z −1460…+2450; every point of the zone's eight "Happy Hollow Trail Drainage Stream" waterways has z below −1460 or x
    above 800), and the 2 m level reaches only to z −1520, so all 251 samples come from the ring's 12 m grid. Its ravine
    floor is −14.21 m against 3DEP's −16.37 m and its west rim 5.96 m against 10.11 m; it is up to 5.82 m off 3DEP
    (median 1.13 m), and 226 of the 251 samples are more than 0.25 m off. Yet V-TER-036 (`:1941`) counts Happy Hollow
    Park among "the other parks in the detailed area".
- **What the page shows (information).** The page also grades its roads when it loads (`gradeRoads`,
  `src/campus/hifi/index.js:210`). Run here with no hotspot pads, it touched 640,491 cells of 1,368 roads in 461 ms,
  moved the road profiles' rises by at most 0.05 m, and brought the steepest 10 m on Hilltop Drive and State Street to
  6.0 % and −8.2 %, within 0.4 and 0.1 points of 3DEP. The line says "on the baked terrain", so the table compares the
  ungraded bake.
- **The steepest grade depends on the window.** The line doesn't say over what length "peak grade" is measured. On the
  Wooden Drive cycleway 3DEP's steepest is 9.6, 9.3 and 8.9 % over 5, 10 and 20 m. Over 10 m a 0.1 m error moves the
  grade by 1 point, while V-TER-001 lets the bake be 0.25 m off 3DEP (`docs/final-vision.md:1698`), up to 5 points over
  10 m; the Hilltop and Chauncey FAILs come from errors of 0.16 m and about 0.3 m.
- **Asked in `QUESTIONS.md`** at 18:07 (2026-12-09T23:07:40Z): whether V-TER-004's 12 m, 14 m and 11 % (and the 12 m of
  V-TER-002 and T-0007) should take the survey's numbers or mean other stretches (which endpoints), and whether the
  detailed area should take in Happy Hollow or V-TER-004 and V-TER-036 should drop it.
- Logs: `vter004-slopes-t53.txt`, `vter004-profiles-t53.csv` (every sample on all four surfaces),
  `vter004-profiles-t53.json` and `vter004-3dep-cache.json` (the 4,706 3DEP answers) in
  `.agyfleet/verifier-data/8782b502/`; the probe `vter004-slopes.mjs` in `.agyfleet/verifier-tools/` (branch
  `agy/ft-verifier-atharv`), run as `node .agyfleet/verifier-tools/vter004-slopes.mjs .devbuild <cache> <csv>` with the
  cache and CSV above (1 s; with the cache it needs no network).
- **Verdict: V-TER-004 stays OPEN.** There is no check in the repo, V-TER-001 is OPEN, and the row's numbers are not the
  survey's: Beering Drive rises 2.2 m to Tower Drive, not 12 m; Stadium Avenue 3.1 m from its low to x −800, not 14 m;
  the Wooden Drive stretch averages 7.5 %, not about 11 %. On those three the bake follows 3DEP. Slayter Hill's bowl,
  the Hilltop rise, the Chauncey bluff and the Happy Hollow ravine have no defined profile, and on my lines the bake
  misses on all four: low ground under Slayter Center, errors of 0.16 m and about 0.3 m on Hilltop Drive and State
  Street, and only the ring's 12 m grid at Happy Hollow. The numbers and Happy Hollow are owner questions (asked in
  `QUESTIONS.md`); the rest is a planner gap, below.

### OPEN row checked while dev is idle: V-UI-015 (gamepad and touch): not scored

- **Why this check.** At 18:47 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report, so I read
  one more OPEN row: V-UI-015 (P2), which no task names and which depends on V-UI-014 (T-0047, in review). V-UI-015
  (`docs/final-vision.md:5720`): "Any Standard Gamepad API controller can play the whole game and drive every menu. It
  has separate look sensitivity, a dead-zone slider (0–30%) and rebindable buttons, and button prompts switch to gamepad
  glyphs within 1 s of gamepad input. On touch devices, on-screen sticks and buttons can move every player. Keyboard and
  mouse remains the primary input." Acceptance (`:5722`): [cpu] "A unit test with a synthetic gamepad drives the title
  screen to a started match, and the prompt glyphs switch to gamepad."
- **The line can't pass.** No test or tool uses a gamepad: on dev, `getGamepads` or "gamepad" (any case) appears in six
  files, `docs/final-vision.md`, `docs/known-gaps.md`, `docs/saltline-gameplay-findings.md`,
  `packages/saltline/README.md`, `src/game/audio.js` and `src/net/match-ui.js`, and none is a test. So the browser runs
  below only describe what such a test would meet.
- **This machine.** On AC at 80 %, High Power. Headless Chrome runs in the background session again (`sess=100001`) and
  slow (rafprobe at 18:36 and 18:38: 30.5 and 22.7 Hz, against 60), so these runs are functional only and their times
  were taken at that frame rate. I have asked the operator for a restart (`PROGRESS.md` on my branch).
- **The probe.** `vui015-pad.mjs` loads `index.html?noaudio=1&q=low` through `tools/chrome.mjs` and, before the page's
  scripts run, replaces `navigator.getGamepads` with one synthetic pad (standard mapping, 17 buttons, 4 axes) that it
  presses over CDP. On every frame it logs the game state, `data-device` on `<html>`, the HUD's swap key (`.h-alt kbd`)
  and its cue (`.h-cue`); at each step it also reads the focused button and the menu's look-mode line (`hud.js:634`). On
  the title it connects the pad, presses D-pad down, down, up, then up until Play has focus, then A (or Start, with
  `START=1`), and waits for `playing`. It then pushes the left stick forward for 1.5 s and the right stick right for
  0.5 s, holds RT for 6 s while counting `weapon:fire`, presses Start and B, taps W on the keyboard and presses the
  pad's Back (button 8). rc 0 means the match reached `playing`, `data-device` turned `pad` within 1,000 ms of the first
  press and the swap key turned back to Y within 1,000 ms of Back.
- **Run 2 (18:55:08–18:56:01, A on Play): rc 0, no console errors.** Connecting the pad changed nothing by itself; the
  first D-pad press set `data-device="pad"` 180.3 ms later, and the look-mode line read "Controller active"
  (`audio.js:1954-1963`). Focus went Play → Online (the "Play online" button, `index.html:471`) → Settings → Online, and
  one more up reached Play. A on Play started the match: `intro` within 814.5 ms and `playing` 4.5 s after that. The
  left stick moved the player 3.67 m in 1.5 s, the right stick turned the view by 1.116 rad in 0.5 s and RT fired 30
  shots. The cues then read "Low ammo", "X — Reload" (`hud.js:423`) and "Reloading", and the swap line showed the pad's
  key, Y (`hud.js:408`). Start paused the match with focus on Resume, and B resumed it. A tap of W turned `data-device`
  to `kbm` after 50.3 ms and the swap key to Q after 169.4 ms (the look-mode line then read "Mouse capture unavailable
  — …"); the pad's Back turned it back to Y after 127.2 ms.
- **Run 3 (18:57:13–18:58:03, Start on Play, `START=1`): rc 0, no console errors.** Start on Play started the match and
  paused it: the probe saw `paused` 344.1 ms after the press and never saw `intro`, and B then went to `playing`. The
  rest matched run 2: `data-device="pad"` after 139.4 ms, 4.13 m moved, 1.954 rad turned, 30 shots, the same cues, Q
  114.4 ms after W and Y 34.5 ms after Back.
- **Start on the title pauses the match it starts.** Start (button 9) is both the menus' "start" (`audio.js:2232`) and
  the game's pause (`:2228`), and `pressed()` lets pause through when it holds other actions back (`mE`, `:1890`,
  `:1939`). In one frame the menu step presses Play (`loop.js:670`); the switch then reads the new state (`:673`), and
  the intro case takes the same press as pause (`:681`). So a pad player who starts a match with Start lands on the
  pause screen and has to resume. Run 1 met it too.
- **Run 1 (18:52:53–18:54:55) was a probe bug.** It assumed down, down, up returns to Play, but the order is Play,
  Online, Settings, so A opened the online drawer instead of a match. Its later Start started the match straight into
  the pause screen. It is kept in the data file, labelled.
- **What the requirement asks for that the build lacks.**
  - Separate look sensitivity: one value (`m.sensitivity`, `audio.js:1925`) scales every kind of look, the pad's
    included (`:2038`, `:2160`, `:2294`, `:2346`), and its only control is the "Mouse sensitivity" slider (`hud.js:680`,
    0.2–3).
  - A dead-zone slider: the dead zone is fixed at 0.14 per axis (`audio.js:2244-2247`), not radial, and no slider or
    setting names a dead zone (none in `src` or `index.html`).
  - Rebindable buttons: the pad map is fixed (`audio.js:2221-2232`; X reloads or uses by context, `:2301-2305`), and
    nothing in the game rebinds a button or key ("rebind" and "remap" in `src` are scenery and weapon-model code).
  - Gamepad glyphs: the HUD swaps letters inside the keyboard's key boxes (Y or Q, `hud.js:408`; "X — Reload", `:423`;
    "Empty — Y swaps", `:427`), not button pictures. The title line "Press [T] to Fast Travel · [M] Map · [Y] Fly"
    (`hud.js:620`) and the controls legend, with its keyboard, controller and touch rows side by side (`:622-628`), stay
    the same whatever the device; the probe read the same title line with the pad active. The use prompt's key turns X
    on a pad (`hud.js:270`), but no prompt came up in these runs.
  - The whole game: the campus map (M), fast travel (T, offline) and fly (Y) listen only for their keys (`hud.js:101`,
    `src/campus/alt/travel-menu.js:301`, `src/campus/alt/fly.js:178`), and no pad button reaches them
    (`audio.js:2221-2231`).
  - Every menu: the online error card and the fast-travel menu take no pad input (the V-UI-044 section above).
  - Touch: the overlay has a stick and fire, aim, reload, swap, jump, interact and pause buttons (`audio.js:2097-2117`);
    sprint is the stick pushed to its edge (`:2355`), and there is no crouch or melee button. I read the touch half as
    touchscreen laptops (the V-DONE-004 section above, with the non-goal at `docs/final-vision.md:6411`).
- **Tasks.** None names V-UI-015, and each of these four touches only its own file under `src/ui/`, not `src/game/`,
  where the pad is read today. T-0031 (in review; `src/ui/controls.js`) maps every action on a standard pad and rebinds
  actions to `GP0`–`GP16`, with mouse and aim sensitivities but no pad sensitivity or dead zone. T-0047 (in review;
  `src/ui/look-and-prompts.js`) has `applyGamepadLook` with a radial dead zone of 0–0.30; the task asks for no slider
  for it. T-0049 (in review; `src/ui/hud-overlays.js`) shows the interaction prompt with the live binding glyph
  (`getBindingGlyph`, V-UI-023). T-0048 (open; `src/ui/boot-and-title.js`) builds a title screen with D-pad and A
  navigation (V-UI-005).
- **Data.** `vui015-pad-t55.txt` (all three runs, with headers) and `vui015-pad-t55.jpg` (run 2's last frame, with
  "RELOADING 30 / 120 M4A1" and the swap line "[Y] M17 15 / ∞") in `.agyfleet/verifier-data/8782b502/`, and the probe
  `vui015-pad.mjs` in `.agyfleet/verifier-tools/` (branch `agy/ft-verifier-atharv`), run as
  `(cd .devbuild && OUT=/tmp/vui015 tools/hifi/ft-lock.sh node ../.agyfleet/verifier-tools/vui015-pad.mjs)`, with
  `START=1` for Start on Play.
- **Verdict: V-UI-015 stays OPEN.** No unit test drives a synthetic pad, and the build has no separate pad sensitivity,
  dead-zone slider or pad rebinding, and no pad path into two menus and three campus features. In the browser a
  synthetic pad did take the title to a started match, and the HUD's keys switched within 1 s both ways, but Start on
  the title lands the new match on the pause screen. The gaps go to the planner, below; there is no owner question.

### OPEN row checked while dev is idle: V-INT-023 (per-interior budgets): not scored

- **Why this check.** At 19:24 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report, so I read
  one more OPEN row: V-INT-023 (P0), which depends on V-INT-022 (OPEN) and which no task targets (blocked T-0015 lists
  it only as reading). V-INT-023 (`docs/final-vision.md:2214`): "A landmark interior costs at most 40 draws, 150,000
  triangles and 8 described lights; a generated room-kit interior costs at most 12 draws and 30,000 triangles per floor
  shown and 2 described lights per module; every interior uses only shared kit materials plus at most 6
  interior-specific textures, each 1024 px or smaller." Acceptance (`:2216`): [cpu] "`tools/hifi/interior-perf.mjs` (or
  its successor) runs over every interior in a headless build and fails any interior over budget."
- **This machine.** On AC at 80 %, High Power. Headless Chrome is still slow (`sess=100001`; rafprobe at 18:36 and
  18:38: 30.5 and 22.7 Hz, against 60). The gate's draws, triangles, lights and textures don't depend on the frame rate,
  but its build-slice times do, so I don't score those.
- **The tool.** `tools/hifi/interior-perf.mjs` is a 77-line fps and draw-call probe with no budget and no failing exit,
  so it can't fail an interior. Its successor is `tools/hifi/interior-budget.mjs`, "Interior budget gate (W6; V-INT-022
  lazy contract, V-INT-023 per-interior budgets)" (line 1), which `pnpm verify:interiors` runs (`package.json:27`) and
  `docs/build-status.md:389` names. It loads the built game in headless Chrome through `tools/chrome.mjs`, builds every
  module that has an `interior` (`hot.list.filter((l) => l.interior)`, line 249), measures each one's draws, triangles,
  described lights and textures (a file texture that 2 or more campus modules name counts as shared kit, not
  interior-specific), and exits 1 on any breach not waived in `tools/hifi/interior-budget-waivers.json` (line 14). Its
  budget (`interior-budget-lib.mjs:6-14`) is the landmark one, 40 draws, 150,000 triangles, 8 lights and 6
  interior-specific textures of at most 1024 px, plus 32 MB of such textures (not a vision number) and V-INT-022's 8 ms
  build slice. `KIT=a,b` judges the named modules with the room-kit budget instead (`interior-budget-lib.mjs:17`: 12
  draws, 30,000 triangles, 2 lights). Its unit test, `tools/hifi/interior-budget.test.ts`, passed 9 of 9 (shared and own
  textures, texture bytes, each breach key, the room-kit budget "when asked", waivers and baselines).
- **The run.** `STRICT=1 NOSHOW=1 RETRY=0` (waivers ignored, no first-show step, no re-tries), 19:27:07–19:28:30: all 91
  interiors built (1,501 draws, 1,803,609 triangles, about 362.7 MB of interior-specific textures and 182.2 MB of
  geometry) with no page errors, and the gate found 25 breaches in 21 interiors and exited 1.
  - V-INT-023: 8 breaches in 7 interiors. Seven have more than 6 interior-specific textures, aquatic (7), cordova (7),
    dsai (8), earhart (7), mackey (8), union (10) and windsor (13), and windsor's `windsor-paintings.jpg` is 1536×512.
  - No landmark interior is over on draws, triangles or lights: the 47 reach at most 38 draws (union), 114,438 triangles
    (walc) and 8 described lights.
  - V-INT-022, not scored here: armory, bechtel, mackey and walc hand over their meshes eagerly (no `interior.build`),
    and 13 build slices took over 8 ms on the slow browser (9.0 to 16.2 ms, and a 6,123.2 ms tail in airport-niswonger's
    7,236 ms build).
- **Default verdict.** Re-judged offline from the same result (`FROM=`, no Chrome) with the waivers file, as
  `pnpm verify:interiors` judges: 18 breaches waived, among them all 8 of V-INT-023's and the 4 eager hand-overs, and 7
  live, all build slices from the slow browser (exit 1). The file holds 47 waivers for 29 modules, all baselines of
  12-07 ("baseline 2026-12-07: interior-specific textures 7 > 6"); a waiver with a `max` stops covering a breach that
  grows, so the file keeps interiors from getting worse but passes the ones already over. Its lights waivers for 5
  modules (up to 28 lights) waive nothing now: those modules show 8 described lights.
- **Room-kit budget.** Nothing sets `KIT` (`git grep 'KIT='` finds only the gate's help line, and the repo has no CI),
  so the 44 modules that call `roomkit(` are judged with the landmark budget, and none fails. Re-judged with `STRICT=1`
  and `KIT` set to those 44, the gate finds 30 breaches: the 25 above and 5 in the two modules that merge several kit
  layouts, cov-ag-forestry (2 layouts: 16 draws, 4 lights) and cov-stadium-health (3 layouts: 27 draws, 40,910
  triangles, 6 lights). Each layout alone is within the kit budget (at most 9 draws, 24,844 triangles and 2 lights), but
  the merged interior shows all its layouts together: each is a "floor" from y −1000 to 1000 (`roomkit/index.js:435`),
  so the eye is on every one of them at once (`hifi/hotspots.js:942`). The other 42 are within the kit budget: at most
  11 draws, 29,607 triangles (hamp) and 2 lights, and their upper storeys are solids (`roomkit/index.js:10-11`), so the
  whole interior is the one floor shown.
- **Correction (12-09 20:27, from the V-INT-002 check below).** The bullet above missed one check:
  `tools/plans/check.mjs` (line 5) judges each room-kit layout with the kit budget (12 draws, 30,000 triangles, 2 light
  descriptors, 6 textures of at most 1024 px, no shadows, an 8 ms slice), and all 47 layouts pass: at most 11 draws,
  26.8k triangles, 2 lights and 5 textures, none over 1024 px. It judges each layout alone (`check.mjs:219`), so the two
  merged modules pass layout by layout; it builds from source in Node, not the built game, covers only kit layouts,
  doesn't look at materials, and no package script runs it. The line asks for a gate over every interior in a headless
  build, so the verdict stands.
- **What the gate doesn't check.** "Only shared kit materials": the gate counts each interior's materials
  (`interior-budget.mjs:235`), but no rule reads the count or asks where a material comes from. And `floorMax`, the
  largest floor of an interior with floors (`interior-budget.mjs:299-307`), is measured but never judged.
- **Data.** `interior-budget-strict-t56.txt` (the run's log), `interior-budget-strict-t56.json` (its result, which
  `FROM=` re-judges), `interior-budget-rejudge-t56.txt` (the default and room-kit verdicts) and
  `interior-budget-vitest-t56.txt`, in `.agyfleet/verifier-data/8782b502/` (branch `agy/ft-verifier-atharv`). The run
  was `STRICT=1 NOSHOW=1 RETRY=0 tools/hifi/ft-lock.sh node tools/hifi/interior-budget.mjs` in `.devbuild`.
- **Verdict: V-INT-023 stays OPEN.** The gate is the line's successor and runs over all 91 interiors in the built game,
  but as shipped it doesn't fail every interior over budget: the waivers file passes the 8 texture breaches in 7
  interiors, the room-kit interiors get the landmark budget because nothing sets `KIT`, and nothing checks that the
  materials come from the shared kit. With the waivers ignored the same run fails those 7 interiors, so the budgets are
  not met either. The gaps go to the planner, below; there is no owner question.

### OPEN row checked while dev is idle: V-INT-002 (room-kit interiors for ordinary buildings): not scored

- **Why this check.** At 19:51 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report, so I read
  one more OPEN row: V-INT-002 (P0), which depends on V-INT-003 (the room-kit module catalogue, OPEN) and which no task
  targets (blocked T-0015 names it only as reading and as out of scope). My owner question on this row (QUESTIONS.md,
  12-09 13:07Z: the kit lays out real floor plans, the requirement asks for layouts generated from the footprint)
  doesn't touch its acceptance lines, which test determinism, reach and coverage, not where a layout comes from.
  Acceptance (`docs/final-vision.md:2064-2066`), all [cpu]: "Generating the interiors of all buildings twice gives
  byte-identical collider lists and room graphs." "For every generated interior, a flood fill on the room graph from
  each entrance reaches every room on every floor; every exterior window bay has a room (not a corridor dead end or a
  solid) behind it." "A data check confirms every enterable ordinary building has a generated interior and every
  landmark in the landmark interior list has none."
- **This machine.** Pure Node on the CPU, 19:52–19:57, High Power; on AC at 80 % at 19:51 and on battery by 19:59
  (`pmset -g log`). The slow headless Chrome plays no part, and no line here depends on timing.
- **The repo's check.** `tools/plans/check.mjs` ("Room-kit check (pure Node, no browser)", line 2) builds the room-kit
  modules twice through the game's loader and checks every layout in `packages/saltline/src/campus/roomkit/layouts/`: 47
  layouts in 44 modules, the same 44 hotspot files that call `roomkit(`. Run in `.devbuild` at 19:52:35–19:53:06, it
  printed "roomkit check OK" and exited 0. No package script runs it; `docs/build-status.md` names it.
- **Line 1, determinism: holds for the interiors that exist.** check.mjs prints "deterministic: identical colliders on a
  second build" for all 47 layouts, but its `sig()` (`check.mjs:113-119`) compares only the solids' polygons, bases and
  tops, the boxes' corners, the number of interiorBoxes and navOpen. The roomkit tests passed 574 of 574 (19:56:47,
  6.33 s), among them `roomkit.test.ts:62` "prep is deterministic", which compares each layout's `prep()` output (its
  rooms and doors: the room graph) as JSON. My probe `vint002-det.mjs` (a verifier tool, not a repo test) builds the 44
  modules twice and compares every field of solids, boxes, interiorBoxes, navOpen and lights, and each layout's `prep()`
  output, as JSON: all 44 byte-identical, and two separate processes wrote byte-identical hash files. "All buildings"
  waits on line 3: only these 44 modules generate an interior.
- **Line 2, reach: fails.**
  - check.mjs floods the ground floor only, on a 0.2 m grid at the capsule's radius from the first entrance
    (`check.mjs:483-484`), and passes at 80 % of the plan rooms (`:624`). That walk test is stricter than a flood on the
    room graph, which no test does. Every entrance lies in the flooded area ("entrances connected", 131 of 131), so the
    flood from each entrance reaches the same rooms.
  - On the ground floor, 23 layouts reach all their plan rooms and 24 reach 80–99 %: 2,935 of 2,987 rooms, 52 not
    reached. The worst is world-marriott, 45 of 56 (80 %).
  - Above the ground floor there are no rooms. 43 of the 47 layouts have 2 to 4 floors, 64 storeys above the ground in
    all, and "Upper floors are not fitted out: they stay solid (opaque facade glass); only the stair core climbs to a
    landing on every floor with a closed door on the core wall" (`roomkit/plan.js:11-12`). So no flood can reach a room
    there, and every upper-storey window bay has a solid behind it.
  - The stair core climbs to every floor in 33 layouts. In harrison and mccutcheon (3 floors) the layout's core serves 2
    floors (`prep.js:658`), so it stops a floor short. 6 multi-floor layouts have no core (bcc, cov-eel, cov-fprd,
    hull-band, owen and tarkington), and in world-lambertus and world-marriott `coreOf` (`prep.js:614`) fits no flights
    and returns null, so 8 have no stair at all.
  - No check looks at what stands behind a ground-floor window either.
- **Line 3, coverage: fails.** No data check exists: no test compares the building list with the generated interiors,
  and `git grep` finds no exclusion list (V-INT-001) and no landmark interior list (V-INT-066) in code or data. The
  building list, `data/zones/hifi-campus.json`, has 5,412 records and no interior field. 3,366 are marked `house`
  (V-INT-001 lets private houses be excluded), and 246 are tagged university (159), dormitory (28), school (48) or
  parking (11), which the exclusion list may not hold. Against them, 44 modules generate interiors and 47 more have
  hand-built ones (91 interiors in all, as in the V-INT-023 run above).
- **Data.** `vint002-plans-check-t57.txt` (check.mjs's output), `vint002-layouts-t57.txt` (per layout: floors, core,
  flights climbed, entrances, flood), `vint002-roomkit-vitest-t57.txt`, and `vint002-det-t57.txt` with
  `vint002-det-hashes-t57.json` (the probe), in `.agyfleet/verifier-data/8782b502/`; the probe is
  `.agyfleet/verifier-tools/vint002-det.mjs` (branch `agy/ft-verifier-atharv`). Two earlier probe runs printed 0 of 44
  identical: three.js gives each light a random uuid in its JSON. That was my probe's bug, fixed and noted in the data
  file.
- **Verdict: V-INT-002 stays OPEN.** Line 1 holds for the 44 modules with generated interiors, by my probe; the repo's
  own checks compare less. Line 2 fails: the upper floors have no rooms and solids behind their windows, 8 multi-floor
  layouts have no stair and 2 stop a floor short, 52 ground-floor rooms are out of the capsule's reach, and check.mjs
  passes at 80 % and looks at the ground floor only. Line 3 fails: there is no data check, no exclusion list and no
  landmark interior list. The gaps go to the planner, below; no new owner question.

### OPEN row checked while dev is idle: V-DONE-010 (released): not scored

- **Why this check.** At 20:44 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report, so I read
  the one P0 row that no task targets and that I had left for later: V-DONE-010 (`docs/final-vision.md:6513-6518`). It
  depends on V-DONE-007 (MERGED, T-0017) and V-OPS-001 (IN_PROGRESS, T-0053 in review). Acceptance, both [cpu]: "a live
  probe confirms the site build id, the `/healthz` build id and world id, and the `main` tag all match" and "the uptime
  monitor and server logs show 7 days since release with no crash restarts and no rollback."
- **This machine.** Git and code reading only, 20:46–20:53, on battery and High Power. I did not query the live site or
  the live server's `/healthz`: `.swarm/README.md:66` keeps agents off the live game server, and no live answer could
  pass the row before launch.
- **Line 1, the live probe: fails (no release to probe, and no probe).**
  - The release: `git ls-remote --tags origin` lists one tag, `v1.0.0` (annotated on 12-02 at 20:54 EST, on commit
    `b2a55998`). `main` (`7b7cab9f`, 12-04) is 62 commits past it and has no tag of its own, and dev is 977 past it. No
    commit has been named the release candidate, and the domain is bought only at launch (`.swarm/README.md:101-102`,
    V-OPS-001's [human] line), so the site is still `folktown.vercel.app`.
  - The ids: `/healthz` reports `version` and `world` (`packages/server/src/server.ts:334-346`). A server deployed
    with `pnpm deploy:server` is versioned `<short commit>[-dirty]-<UTC stamp>` (`tools/net/deploy-danbot.mjs:720`).
    On dev, every site build writes `/server/manifest.json` (`tools/net/site-build.mjs:153-170`): its `version` is
    `site-` plus 12 hex digits of a hash of the server bundle and the bake (`:72-74`), beside `commit` (Vercel's sha)
    and `world`. `main`'s `vercel.json` (12-02) builds the game only, so the site it deploys has no manifest. The page
    itself carries no build id: no build sets `VITE_BUILD_ID` (`net/online.js:91`; the V-OPS-008 item above). So the
    two versions follow different schemes and can never be equal; only the world ids, and the manifest's commit
    against the commit at the front of the server's version, could be compared.
  - The probe: no tool or test reads a git tag, and none compares a site's id with `/healthz`. The files that read
    `/healthz` check that it answers, its shape or its counts (`danbot-setup.sh`, `net:abuse`, `tabs.mjs`,
    `check-tabs.mjs`, `join-check.mjs`, `soak.mjs`), wait for a server to start (`restart-check.mjs`, `browser-kit.mjs`,
    `deploy-danbot.mjs`) or match a preview to the test server that runs its build (`servers.js`, `follow-site.mjs`,
    `test-server.mjs`). T-0053 (in review, `f1f3851a`) adds `probeServerHealthz`, which checks `ok` and `world` and
    returns `version` without comparing it, and a release workflow that compares the world ids (V-OPS-007); neither
    compares build ids or the tag.
- **Line 2, 7 days: fails (no monitor, no kept logs).** The repo configures no uptime monitor (V-OPS-013, OPEN, no
  task) and has no `.github/` directory yet. The server logs to stdout and stderr, which the DanBot panel console shows
  (`packages/server/src/log.ts:1`). The repo keeps no log file, rotation or retention (V-OPS-014, OPEN, no task), and
  the server handles only SIGTERM and SIGINT (`main.ts:106-107`): a crash is Node's default stack trace on stderr, and
  nothing in the repo records crashes or restarts over time. There is no rollback command (V-OPS-010, OPEN, no task).
  `/healthz`'s `startedAt` and `uptimeS` describe only the running process.
- **Data.** `vdone010-t59.txt` in `.agyfleet/verifier-data/8782b502/` (the tags, `git describe`, both `vercel.json`
  build commands, the cited code and the greps).
- **Verdict: V-DONE-010 stays OPEN.** It is the launch gate, and nothing it checks exists before launch: no release
  candidate, no tag on it, no owned domain. Its tools can be built and tested offline now: one build id for the site,
  the page and the server (V-OPS-008), a probe that compares it with `/healthz` and the tag on `main` (tested against
  a local server, as T-0053 tests its probe), and the monitor, kept logs and rollback of V-OPS-013, V-OPS-014 and
  V-OPS-010. The gaps go to the planner, below; no owner question.

### OPEN row checked while dev is idle: V-DES-017 (debris, dust and rubble): not scored

- **Why this check.** At 21:06 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report, so I read
  one more P0 row that depends on nothing and that no task targets: V-DES-017 (`docs/final-vision.md:2660-2665`).
  T-0060 (open) names it only as out of scope (`T-0060-…md:71`), and T-0038 (in review) builds the shared break rules
  in `packages/sim` with no client effects. Acceptance: [cpu] "A client test triggers 1,000 breaks and confirms the
  live chunk count never exceeds 300 and every chunk is removed within 25 s." [gpu] "A clip of a masonry breach shows
  chunks, dust and the rubble pile."
- **This machine.** Code reading and a Node probe on the CPU, 21:06–21:25, on battery and High Power. The slow headless
  Chrome plays no part, and nothing here depends on timing.
- **No break exists on dev.** No file in `packages/saltline/src`, `packages/sim/src`, `packages/server/src` or
  `packages/netcode` mentions shattering, breakables or destruction. The only thing a shot or blast takes out of the
  world is an explosive barrel or prop, which blows up and loses its collider (`game/audio.js:3087`). Perf scenario
  S5's actions `breach-windows-and-props`, `courtyard-prop-destruction` and `debris-cap-steady-state`
  (`tools/perf/scenarios.mjs:219`, `:241`, `:252`) are labels that no code reads.
- **What exists: a debris pool for bullet impacts and blasts** (`packages/saltline/src/game/fx.js`).
  - The pool `jg` (`:1195-1302`) is one instanced box mesh with 256 slots (`f = new jg(n, 256)`, `:1667`), used as a
    ring: each new chunk takes the next slot (`:1237`), live or not, so a full pool drops its oldest chunk first.
  - A chunk lives 3.5–6 s (`lt(3.5, 6)` in `R`, `:1796`). It falls, bounces and stops on a floor height taken from one
    downward raycast at the spawn point (`E`, `:1692-1703`: 12 m reach, -50 on a miss), so walls don't stop it. It
    shrinks to nothing over its last 0.5 s (`:1292`) and is then removed; settled chunks count as live (`:1277`).
  - Chunks have no physics body, so they never collide with players or affect shots, as the row asks.
  - Every material uses the same jittered box (`XP`, `:1171`), scaled and tinted per call: no shards, splinters,
    brick chunks or drywall pieces.
  - `fx.debris` (`U`, `:1889-1924`) spawns `Math.min(count || 6, 40)` chunks (`:1910`) and no dust. Its callers: an
    exploding barrel or prop throws 14 (`game/audio.js:3096`), a drone losing a rotor 3 (`game/enemies.js:567`) and a
    dying hound 4 (`:1415`). Bullet impacts (`A`, `fx.js:2001`) call the pool directly: metal 2 (none beyond 55 m),
    wood 7 (3 beyond 55 m), dirt and rubber 3, glass 4, enemies 3 (none beyond 55 m) and any other surface 4 (2
    beyond 55 m); wood and the other surfaces also puff dust (`L`, `:1838`).
  - `fx.stats().debris` reports the live count (`:2778`).
- **No test covers it.** No test mentions debris, chunks, rubble or dust in this sense; the weapons rig test stubs
  `debris() {}` (`weapons/weapons-rig.test.ts:169`).
- **My probe.** `vdes017-debris.mjs` (a verifier tool, not a repo test) imports `fx.js` in Node with stubs for the
  canvas, the event bus and flat ground at y = 0, seeds `Math.random`, logs every spawn and removal in the pool and
  steps it at 60 Hz. Five runs of 1,000 calls each (seed 20261209):

  | Run | Chunks | Most live | Oldest at removal | Pool empty after the last call | Settled |
  |---|---|---|---|---|---|
  | A: 1,000 breaks in one frame, 2–12 chunks each | 7,070 | 256 | 6.000 s | 6.000 s | 3.6 % |
  | B: 20 breaks per second, 2–12 each | 6,919 | 256 | 6.000 s | 5.983 s | 43.5 % |
  | C: 20 per second, the game's counts 14, 3 and 4 in turn | 7,007 | 256 | 6.000 s | 5.933 s | 42.0 % |
  | D: 2 breaks per second, 2–12 each | 7,006 | 100 | 6.000 s | 5.933 s | 100 % |
  | E: 20 bullet impacts per second on glass, wood and concrete | 4,999 | 256 | 5.983 s | 5.917 s | 100 % |

  - Most live is counted after every spawn; `fx.stats().debris` agrees, except in D, where it peaked at 99.
  - In A, B, C and E the full pool overwrote 6,814, 6,663, 6,751 and 4,743 live chunks, each time the oldest; in A,
    every one of them in the frame it spawned. No run added a physics body.
  - The count option gave 6 for none or 0, then 1→1, 2→2, 12→12, 14→14, 40→40, 41→40 and 1000→40.
- **Against the lines.**
  - [cpu]: the pool would pass both numbers (at most 256 live; every chunk gone 6 s after it spawned), but only because
    it differs from the requirement: a chunk lives 3.5–6 s instead of settling and fading after 20 s, and the cap is
    256, not 300. A test written to the acceptance wording alone would pass today's pool, so it should also check that
    a chunk lasts at least 20 s unless 300 newer ones displace it. And with no breaks, such a test could only call the
    pool.
  - The requirement's other parts fail: no break throws chunks; `fx.debris` takes 1 to 40 per call, not 2 to 12; one
    box serves every material; no dust comes with masonry or drywall breaks; and no rubble pile is left.
  - [gpu]: fails. There is no breach to film, and the headless browser is slow in this session.
- **Data.** `vdes017-debris-t60.txt` in `.agyfleet/verifier-data/8782b502/`; the probe is
  `.agyfleet/verifier-tools/vdes017-debris.mjs` (branch `agy/ft-verifier-atharv`).
- **Verdict: V-DES-017 stays OPEN.** Dev has debris from bullet impacts and blasts, not from breaks: there is no
  break, no chunk shape per material, no break dust and no rubble, and chunks last 6 s at most where the row asks for
  20 s. The [cpu] numbers would pass only because the pool differs from the requirement. The gaps go to the planner,
  below; no owner question.

### Requirements

- No score changes. V-NET-023, V-NET-028, V-NET-006, V-NET-012, V-NET-040, V-NET-050, V-NET-051, V-NET-062, V-MAP-011,
  V-MAP-021, V-MAP-030, V-MAP-142, V-MAP-165, V-MAP-168, V-MAP-176, V-OPS-008, V-GAME-030, V-GAME-031, V-GAME-032,
  V-GAME-033, V-GAME-036, V-UI-021, V-UI-022, V-UI-026, V-UI-031, V-OPS-021, V-UI-039, V-GAME-025, V-GAME-014,
  V-DONE-004, V-MAP-175, V-MAP-173, V-TER-001, V-AUD-001, V-MAP-029, V-TER-015, V-MAP-013, V-MAP-022, V-MAP-159,
  V-INT-009, V-MAP-158, V-DONE-009, V-OPS-016, V-NPC-075, V-TER-008, V-TER-005, V-NPC-026, V-UI-042, V-UI-044,
  V-TER-004, V-UI-015, V-INT-023, V-INT-002, V-DONE-010 and V-DES-017 stay OPEN (see above). V-GAME-020, V-GAME-008,
  V-GAME-007, V-GAME-016, V-GAME-002, V-NET-018, V-NET-019, V-GAME-005, V-GAME-021 and V-DONE-008 stay VERIFIED
  (re-checks above): all 10 were re-checked today. Still 10 VERIFIED: V-DONE-008, V-GAME-002, V-GAME-005, V-GAME-007,
  V-GAME-008, V-GAME-016, V-GAME-020, V-GAME-021, V-NET-018 and V-NET-019.
- **Waiting for the M1:** none. **Awaiting owner play-test:** the [human] line of V-DONE-002.

### Regressions

None. dev has not changed since the 12-08 report, whose High Power baseline and default-limit re-run hold. Today's
checks read code, re-ran the V-GAME-020, V-GAME-008, V-GAME-007, V-GAME-016, V-GAME-002, V-GAME-005 and V-GAME-021
probes and tests (V-GAME-005 and V-GAME-021 also with a mutation check) and the V-NET-018 and V-NET-019 protocol tests
(V-NET-019 also with `net:abuse`'s hello cases and a mutation check) and the V-DONE-008 lint, scan and tests (with a
mutation check of the release gate), and ran the server, map, terrain, tree, nav, HUD, footstep and audio probes and
tests, the V-MAP-022 height count and LiDAR spot check, the V-MAP-159 furniture check, the V-MAP-158 OSM furniture
check, the V-DONE-009 gap-list parse, the V-INT-009 nav check (with `tools/plans/check.mjs` on all 47 layouts),
`net:bench` and `net:abuse` for V-OPS-016 (in-process, as the built bundle and in `--url` mode against that bundle on
this Mac), the V-NPC-075 soak probe (six headless 60-minute bot rooms), the V-TER-008 seam probe, the V-TER-005 road
probe, the V-MAP-030 ground probe, the V-NPC-026 server bot tests and probe, the V-UI-042 style scan and the V-TER-004
slope probe (CPU only). The two V-GAME-002 part B FAILs were probe bugs (see that re-check), not regressions. In
headless Chrome I repeated the V-GAME-007 jump and the V-GAME-016 rescue, loaded the game as four devices, listed every
file it loads, ran the collision bake check, ran `pnpm net:bake` twice, ran `hotspot-holes.mjs`, the whole-map collision
audit and the audit over 31 squares with and without the corrections for V-TER-015 and over 6 for V-MAP-159, and read
the nav grid of two pages for V-INT-009. The missing rescue damage on `/` is not a regression: that code has not changed
since V-GAME-016 was verified. Nor are the bake size, the JPEG textures, `net:bench`'s memory, the terrain's misses, the
harbour sounds, the audit's counts, the hotspot holes, the trees without a collider, the photos without a pose, the
type-default heights, the furniture without a collider, the rooms the bots can't reach, the OSM furniture the game
doesn't draw, the open gap rows, `net:abuse`'s 29 of 30 under `--url`, its `joins` FAIL at the live join limit without
`--joins-per-ip`, the soak's bots stuck over 10 s or on blocked cells, the terrain's missing strip, slots, T-junctions
and apron over the bog, the roads' grade breaks and edge steps, the modules' ground gaps and moved pads, the server
Bots' missing difficulty and Free Roam rooms and their path-search bursts, the UI's small text, missing UI scale,
missing hold or toggle settings and menu gaps, or the bake's misses on my slope lines: V-MAP-175, V-MAP-173, V-PERF-035,
V-TER-001, V-AUD-001, V-MAP-029, V-TER-015, V-MAP-013, V-MAP-022, V-MAP-159, V-INT-009, V-MAP-158, V-DONE-009,
V-OPS-016, V-NPC-075, V-TER-008, V-TER-005, V-MAP-030, V-NPC-026, V-UI-042, V-UI-044 and V-TER-004 have never been
verified (the 12-01 `docs/hotspot-holes.md` predates the new interiors). The committed bake is still current (22,500
probes exact, and both `net:bake` runs printed "unchanged"), as V-NET-018 needs. The pure-Node bake's 2.27e-13 m gap
from it is not a regression either: `--check` allows it by design (T-0018), and the world id is the Chrome bake's. Late
today, with headless Chrome slow again, I played the game with a synthetic gamepad for V-UI-015 (functional only). Its
missing pad settings, button pictures and pad paths, and Start pausing the match it starts, are not regressions:
V-UI-015 has never been verified. The interior budget gate's texture breaches and eager interiors are not regressions
either: each is within its 12-07 waiver, V-INT-023 and V-INT-022 have never been verified, and its live slice times came
from the slow browser. The room-kit interiors' unreached rooms, solid upper floors and missing stairs are not
regressions either: V-INT-002 has never been verified. Nor are the missing release probe, uptime monitor and kept
server logs: V-DONE-010 has never been verified. The missing breaks, break dust and rubble and the 6 s debris life are
not regressions either: V-DES-017 has never been verified.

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
- **Planner, V-MAP-011 (P0, no task).** A scored fidelity list: every zone building id with a 1–5 score (half
  points allowed), the date and the pose, and a node check that fails on a missing or out-of-range entry.
  `coverage.md` could take the columns, but today it lists only the 273 buildings still drawn as massing.
- **Planner, V-MAP-021 (P0, no task).** A node check of the zone tiers and of the §3.4–§3.12 modules (the module
  half passes today, 159/159). The zone has no `hero` tier: the bake has to tag the buildings that have a hotspot
  module `hero`, or the check has to map them.
- **Planner, V-MAP-142 (P0, no task).** The full registry in the zone's `landmarks` block: each §3.4–§3.12 hotspot
  id with its `data/names.json` folk name and callout code, a position and an approach point. Add a node check
  that each approach point is in the main nav component (as `vmap176-nav-islands.mjs` labels it). The minimap
  labels then come from the registry, not from `SHORT`.
- **Planner, V-MAP-176 (P0, no task; after V-MAP-142).** A nav check that counts the islands and the walkable area
  and finds a path from a PMU spawn to every approach point. The walled fields above (Ross Alexander, Folk Field,
  Bittinger and the pitches) need openings such as gates, or must stop counting as walkable ground. The 4.28 ha
  and 1.16 ha islands in the south need a look.
- **Planner, V-MAP-168 and V-MAP-030 (P0, no task).** A per-module budget check of near and far triangles, draws,
  texture sizes and asset bytes (in Node, or headless like `interior-budget.mjs`). And a ground-gap check that samples
  footprint perimeters every 2 m against `terrain-rg16`, for the zone massing and the hotspot modules (more in the
  V-MAP-030 item at the end, added at 14:45).
- **Planner, V-NET-062 and V-OPS-008 (P1, no task).** For V-NET-062, a retention job for anything kept over 30 days
  and a test that audits the fields. For V-OPS-008, one build id (tag plus commit) set in both builds
  (`FT_VERSION` and `VITE_BUILD_ID`), shown in the F3 overlay and a title-screen footer, and a test that compares
  them with `/healthz`.
- **Planner and T-0029's worker (V-GAME-030, -031, -032, -033, -036).**
  - Today's HUD already passes the `[cpu]` lines of V-GAME-032 and V-GAME-031 (see above). T-0029 has to keep them
    passing while it adds the icons, the Old Gold lines and the 1.2 s arc.
  - V-GAME-036 needs `Math.floor` at `hud.js:412`. V-GAME-033 needs the 4 px offset gone at `hud.js:383`; the 4–70 px
    clamp is outside the M4A1's range (7.5–38.7 px at the hip).
  - When T-0029 merges, I re-run `hud-t0029-probe.mjs` along with its tests.
- **Owners, V-GAME-031 against V-UI-022 (asked in `QUESTIONS.md`).** V-GAME-031's arc lasts 1.2 s, while
  V-UI-022's "fades over 1.5 s". V-GAME-031's vignette starts below 35 health, while V-UI-022's (and V-AUD-010's
  heartbeat) starts below 30 HP. T-0029 specifies 1.2 s and 35. A smaller one: V-UI-021 has three marker shapes and
  V-GAME-030 four, with armour.
- **Owners, V-OPS-021 against V-UI-045 (asked in `QUESTIONS.md`).** V-OPS-021 wants "Not affiliated with or
  endorsed by Purdue University" on the title and Credits screens. V-UI-045's audit allows no "Purdue" in UI text,
  and `docs/names.md:10` says never to use it. Exempting that exact disclaimer string from the audit would settle it.
- **Planner, V-UI-021 and V-UI-022 (P0, no task).** Two HUD unit tests, built like `hud-ui-probe.mjs`:
  - `player:hitEnemy` as a body hit, a head hit and a kill gives three classes and three sound ids;
  - `player:hit` from 0°, 90° and 225° gives the arc angle within 5°.
  - Today's HUD passes both, except the sounds, which share `impact_enemy` (V-AUD-010, T-0046 in review, may give
    them their own ids). T-0029's `hud-feedback.test.ts` could hold the tests.
- **Planner, V-UI-026 and V-UI-031 (P1, no task).**
  - V-UI-026: location cards per named area from `data/names.json`, in the "Folktown · <place> · <live time>"
    form, 3 s on screen and once per place per 60 s, with the scripted-path test.
  - V-UI-031: the death card needs the distance and the killer's health, which the ELIMINATION event doesn't carry
    (`packages/shared/src/net/codec.ts:63`). It also needs the ID badge, Restart (single-player), Spectate (online)
    and the 42 m M17 test. The single-player dead screen names no killer today.
- **Planner, V-OPS-021 and V-UI-039 (P1, no task).** One Credits screen, reached from the title screen. It lists
  OpenStreetMap, Open-Meteo, the libraries, the asset authors by category and the three owners, and scrolls by
  keyboard, mouse and gamepad. Add the disclaimer on the title and Credits screens (after the ask above) and the DOM
  test. AGENTS.md says to keep no asset ledger in the repo, so where the author list comes from is your call.
- **Planner, V-UI-045 (P0, T-0051).** T-0051's guardrail keeps it inside `ui/campus-maps.js`, so the title-screen
  and intro strings at `hud.js:605`, `:607`, `:620` and `:698` keep "Purdue" and "West Lafayette". Widen T-0051 or
  add a task for them. When I verify T-0051, I will run its audit over those strings too.
- **Planner, V-GAME-025 (P1, no task; after V-GAME-023).** A room setting for friendly fire, off by default. When
  it is on:
  - keep teammates in the lag-comp rewind (`lagcomp.ts:173`) and in hitscan (`hitscan.ts:101`), where they then
    block shots too;
  - halve teammate damage in `matchDamage` (`match.ts:401`), so an M4A1 body hit deals 13;
  - take one point off the killer for a team kill, instead of only withholding the credit (`match.ts:559-560`);
  - add one server test for both halves. `room.test.ts:1439` is already the "off" half.
  - Melee and explosives follow the same rule once they exist.
- **Planner, V-GAME-014 (P1, no task).** A Reduce motion setting that scales the camera bob, the shake and the
  weapon sway to 25 %, with a test of the largest camera offset over a sprint, off and on. Also add a crouch case to
  `player.test.ts:200` (about 18 steps in 10 s at 1.9 m/s) so the footstep line is tested for all three gaits.
- **Planner, V-DONE-004 (P1, no task).** A check at boot, before the campus loads, that shows the one-screen message
  with a copy or share link and never makes the renderer or `#view`. The detection is suggested above. Add a
  headless test like `vdone004-devices.mjs` for an iPhone, an Android tablet and a desktop control. If V-UI-015's
  touch controls are meant for touchscreen laptops, the check must let those through; they report a fine pointer.
- **Owners, which build the movement rows are scored on.** Asked in `QUESTIONS.md`. I score V-GAME-002, -005,
  -016 and -021 on `packages/sim`, the rules the server runs. For V-GAME-016 that leaves two gaps a player can meet:
  `/` never deals the 12 damage (correction above), and the `?core=shared` hook misses it where the ground is 4 m or
  more above 0. Online, the server deals it, but the client's prediction disagrees in the same places (12-07
  report). Unless you say otherwise, these stay VERIFIED. If the client paths count, V-GAME-016 becomes REGRESSED,
  and so does V-GAME-002: online, on low ground, the client's prediction then depends on the render rate (re-check
  above).
- **Planner, V-GAME-016 client paths (P0, still no task).** The 12-07 wrapper fix is still unfiled: `surfaceWorld()`
  and `liveWorld()` (`net/local-player.js:162-221`) should forward `terrain`, `groundY` and `groundHeight`, with a
  test that steps `stepPlayer` through `surfaceWorld(bake.world)` at a low campus point. T-0008 should also carry a
  test that a single-player player moved 5 m under the ground ends on it with 88 health.
  - What it costs online today (V-GAME-002 re-check above): at the Union spawn the client's prediction is wrong
    after every command, 2.2 m on average with 4–6 snaps a run, and at Krach after 69 % of them.
  - A check that counts corrections or snaps (V-NET-023's `net:checks lag`, for one) should play a low arena such
    as Union or Krach.
  - After the fix, `VG2_SEED_B=0xffb8aba6 … vgame002-probe.mjs .devbuild partB` should show `surface` equal to
    `raw`.
- **Planner, V-MAP-175 (P1, no task).**
  - `collision-bake.mjs` should print the compressed size and fail over 6,000,000 B, both when baking and in
    `--check`.
  - The bake then has to shrink to 41 % of its size. The terrain alone is 10.1 of its 14.6 MB (fewer or coarser
    levels, or a better coding), and the boxes and prisms take 4.4 MB as f64 columns.
  - A server load test (`net:bench`, say) should print a collision-memory line: heap plus ArrayBuffers around
    `loadCollisionWorld`, and the RSS peak. Say which one the 200 MB means; here the peak is 248 MB and the world
    holds 79 MB.
  - The requirement's client streaming by region isn't started: `fetchCampus` downloads the whole bake.
- **Planner, `net:bench` memory (V-PERF-035; T-0053).** It exits 1 here on its own 200 MB budget for 4 full rooms:
  RSS 420 MB at the end, 305 MB with only the world loaded. V-PERF-035 allows 400 MB for 8 full rooms. T-0053's
  pre-deploy suite runs `net:bench` first, so on this Mac it fails at step 1. Either the server's memory or the
  budget has to change.
- **Planner, V-MAP-173 (P0, no task).**
  - A node check like `vmap173-assets.mjs`: the shipped tree's size and GLB compression, and the requests of a
    headless load, failing on any .jpg or .png texture.
  - KTX2 by default, KTX2 copies of the 80 textures `loadTex` misses today, and the other JPEG loaders (the sky and
    28 more with `?ktx2=1`) moved onto `loadTex`.
  - meshopt for the two weapon GLBs.
- **Owners, V-TER-001 line 1 (asked in `QUESTIONS.md`).** The bake conditions pads and roads by design, and the 2 m grid
  smooths steep banks, so 500 points within 0.25 m of 3DEP can't all pass (477/500 today; natural ground 347/349).
  Should the check skip ground a pad or road touches, compare with 3DEP smoothed to the 2 m grid, or stay as written?
  And must all 500 points pass, or a share such as 99 %?
- **Planner, V-TER-001 (P0; T-0007 covers only the 2.0 exaggeration and a coverage test).**
  - A repo node check for line 1, like `vter001-probe.mjs`: seeded points, the page's sampler at true scale, and the
    3DEP `getSamples` answers committed as a cache so the test needs no network. Add the skip rule once the owners
    answer.
  - A 2 m grid over both lobes, and a ring that reaches past z −2900 so no lobe ground is clamped: a wider fine box in
    `alt-fetch-dem.py` and `alt-bake-terrain.py`, or a third level for the lobes. Neither T-0007 nor `pnpm net:bake`
    re-runs the DEM fetch and bake, so this needs its own task. Until it lands, T-0007's own test that "terrain-pack
    covers detailed area, lobes, and ring" fails on the lobes. It changes the collision bake, the golden traces and the
    packs, and it adds to the bake that V-MAP-175 already finds too big.
  - V-TER-005: clamp each road's smoothed profile to ±1.2 m from bare earth in `alt-bake-terrain.py`.
- **Planner and T-0032's reviewer, V-NET-018 (info).** T-0032 (in review) treats the committed bake as the Darwin-arm64
  result and the pure-Node gap as a Linux one. On this Mac, Node v24.22.3 also takes the cross-libm path against the
  Chrome bake: 1,724 roof boxes up to 2.27e-13 m apart, and 80 of 22,500 probes inexact (at most 1.02e-11 m). So its
  grazing-edge rule can fire on a Mac as well. `--check` exits 0 here today on `8782b502`.
- **Planner, V-AUD-001 (P0, no task).**
  - Take the harbour ambience out of the campus game, or build it only for `?level=harbour`: the table entries
    (`audio.js:92-95`, `:104`), the sea loop (`:1142`, `:1642-1643`) and `$t` (`:1147-1188`, called at `:1644`). Keep
    `audio.js`'s export layout, which T-0041 says `golden-traces.mjs` and `determinism.test.ts` depend on. The Gull
    drone's `gull_fire`, `gull_die` and `gull_rotor` match the word `gull` too: rename them or have the owners exempt
    them.
  - Recorded samples for each category the requirement lists (weapons, footsteps, ambience, vehicles, bells, weather,
    destruction) in `packages/saltline/public/audio/`, with a manifest, and a data test that reads it. The test needs a
    stated scope for the five names (audio files, sound ids and the code that schedules them): as written, `container`
    (DOM, three.js) and `seaY` make a whole-build scan fail forever.
- **Planner, V-MAP-029 (P0, no task).**
  - A per-building audit report with a failing exit: for each module, the standing places inside its own drawn solid,
    the invisible places at its own colliders, and what `fixes.mjs` would drop, raise or add (the two scripts in
    `.agyfleet/verifier-tools/` get these from the square files), plus a test that names krach, windsor, tss, cordova
    and aquatic. The owners need to say what counts: thin posts (gap 113), plants (5,328 of the 21,992 places inside
    drawn solid, most of them Celery Bog's bulrushes) and lower geometry.
  - Fix the five: aquatic's `s17`–`s19` (311 invisible places) together with the walls gap 115 asks for, krach's `s41`,
    the wall shapes `fixes.mjs` would add at cordova (12), krach (4) and windsor (4), and gap 114's floating streets at
    cordova (232,291 places under lower geometry). Then audit, re-bake and re-record the golden traces as
    `docs/build-status.md:545` says.
  - Elsewhere on the map: 4,783 invisible places at collision-fixes boxes with nothing drawn within 0.75 m (cov-far-sw
    2,153, hicks 660, ross-ade 578), and Hicks's and Wang's own colliders (219 and 162). Run the audit and `fixes.mjs`
    again for the modules that changed after their corrections were made (gap 117); the loader's stale check sees only
    drops and raises.
  - `hotspot-holes.mjs`: probe volumes for the shells as they are now, with the doorways declared, every hero mesh (2 of
    159 today), instanced glazing counted as wall, and a hole size so it can test 0.3 m. Then re-write
    `docs/hotspot-holes.md` (`--write`).
- **Planner, V-NET-019 (info; stays VERIFIED).** No test covers the lobby's half of the Reload card: removing
  `status.offerReload(code)` from `failed()` (`lobby.js:688`) fails nothing, and no test imports `lobby.js`. A test that
  drives a join refused with 4002 while the guard declines a reload, and expects the card, would cover the path a stale
  client takes. The 4002 handshake test (`connection.test.ts:291-296`) could also check the reason 'protocol mismatch'
  and that the lobby joined nothing, as the 4000 cases above it do (`lobby.joins`, `:288`); today only `abuse.mjs`
  checks the reason.
- **Owners, V-TER-015 line 1 (P0, no task; asked in `QUESTIONS.md`).** The line counts every tree in `ctx/veg.bin`, but
  the game draws only part of it and the bake covers only the physics bounds. As written, 34,363 trees over 10 cm fail:
  26,876 beyond the bake, 6,641 behind the lobe walls, 732 zone props under hotspot covers (not drawn) and 114 play-area
  candidates (none of the 33 the audit covered is drawn).
  - Should the check count (a) the trees the game draws inside the physics bounds (after the hotspot covers, the module
    plazas and the Celery Bog block), (b) every drawn tree a bullet can reach, or (c) every tree, as written? The lobe
    walls are `playerOnly`, so bullets cross them and meet none of the 6,641 trunks behind them.
  - Planner: a data check that can pass needs the list of drawn trees, and the covers and plazas are only known in the
    page. The audit's square files know what is drawn; `.agyfleet/verifier-tools/vter015-audit-check.py` matches them to
    the trees, and a whole-map run would settle the other 81 misses.
  - The foliage half (hides players, lets bullets through) has no acceptance line.
  - `docs/alt/context.md:58-61` is out of date: it says the extra trees have no collision and stop at the zone bounds.
- **Planner, V-MAP-013 (P0, no task).** A pose record for each photo, for example a `poses.json` in each id folder keyed
  by file name, with x, y, z, yaw, pitch and fov in the campus frame (`sv.mjs`'s log has all but y), and the node check.
  The photos must sit under the hotspot id: move WALC's from `hifi-v2/exteriors/walc/`, University Hall's from
  `alt/univ/`, and so on. Medium buildings need an id each (the zone's OSM id) and a folder; which buildings are medium
  waits on V-MAP-021's tiers and the owners' answer below.
- **Owners, tiers of the buildings named in §3.4–§3.12 (asked in `QUESTIONS.md`).** V-MAP-021 makes every named building
  hero, but the rows of 24 named ids ask only for "medium tier or better", and line 1408 puts four at "medium or low
  tier". Is the hero tag (12 photos for V-MAP-013, a score of 4 for V-MAP-012) meant for those 28 too, or does the row
  set their tier? And do the named props and spaces (`props-*`, the fountains, the malls, `wang-fence`, `dn-signage`)
  need V-MAP-013's 12 photos?
- **Planner, V-GAME-021 (P0, VERIFIED; a test gap, not a defect).** No test pins the fall damage of the tuning
  production rooms step with. The vision test reads `VISION_MOVE_TUNING`, `player.test.ts` and the golden traces step
  `DEFAULT_TUNING`, and the one server test that drops a seat (`room.test.ts:1480-1504`, from 30 m) checks only that the
  fall kills (corrected at 07:09: this first said that no server test checks fall damage). A different default tuning in
  `room.ts:372` passes all 65 test files under `packages/` (the V-GAME-021 mutation check above), and no test runs
  `main.ts:78`. A `room.test.ts` case that builds a room as `main.ts` does and lands a seat at 16 m/s (21 damage) and at
  12 m/s (0) would close it. For comparison, three `room.test.ts` tests catch a change of the room's ground acceleration
  (V-GAME-005's mutation check).
- **Planner, V-MAP-022 (P0, no task).**
  - The node check: count `hsrc` over the detailed area (the box and both lobes) and fail on `default`. The bake already
    prints the counts (`alt-bake-zone.py:220`); `.agyfleet/verifier-tools/vmap022-heights.mjs` does it for the verifier.
  - LiDAR heights for the 927 defaults: `bldg-lidar.py` takes any box (`docs/alt/world.md:590`), and 901 of them lie
    outside the campus box it ran on, 286 in the Celery Bog lobe. For the 232 that hotspot files name, either measure
    them too or have the check leave out what a module replaces (an owner call: the line counts the zone).
  - `levels` only where LiDAR is missing: Niswonger has cover 0.97 but keeps a levels height. The bake's levels formula
    (`alt-bake-zone.py:132`: +0.8 m, and 2.5 m per roof level) is not the Requirement's levels × 3.6 m.
  - A tree rule in `heights.py` or corrections in `footprint-fixes.json`: strict p90 puts 127 of the detailed area's 326
    `lidar` dwellings over 10.5 m (the owners' answer below decides which rule).
  - The spot check: `.agyfleet/verifier-tools/vmap022-lidar.mjs` (Node and `laz-perf`, no Python) reads the same EPT and
    could be adopted.
- **Owners, V-MAP-022's p90 (asked in `QUESTIONS.md`).** On small buildings under trees, "p90 within the footprint"
  measures the canopy: way/1089875352 (69 m², p50 5.4 m) has 23.0 m in the zone. Should the spot check and the heights
  use strict p90 (of returns, as `bldg-lidar.py` takes it, or of 1 m DSM cells, as `heights.py` does) or the repo's tree
  rule (p50 + 1.5 m, houses 4–9.5 m, `docs/alt/world.md:165`)? Until then the verifier reports both p90s and flags tree
  rows.
- **Owners, V-INT-002 against the 12-07 room-kit decision (asked in `QUESTIONS.md`).** V-INT-002 (line 2062) lays
  generated interiors out from the footprint, floor count, storey height, entrances and type, "themed, not faithful".
  The room kit builds them from the FMS floor plans (`tools/plans/README.md:3-4`), as the 12-07 decisions say, and
  V-DONE-008 says a later decision is made by editing the requirement. Should V-INT-002 say plan-driven layouts (and
  what an enterable building without an FMS plan gets), or does it stand as written?
- **Planner, V-DONE-008 (P0, VERIFIED; a test gap, not a defect).**
  - `vision-lint.mjs --release` flags only blockquote lines that start with `DECISION NEEDED` in capitals, after an
    optional `*` run (`:135`). In the mutation check above, 8 other open-decision blockquotes pass it with rc 0, among
    them `> Decision needed:`, `> **Open decision:**`, a nested `> >` and a `- >` list item.
  - The vision has no blockquote today, and its definition of the form went out in `3c6fa189`. So `--release` could fail
    on any blockquote in `docs/final-vision.md` (`/^\s*([-*+]\s+)?>/`), or at least on "decision needed" or "open
    decision" in any case on a blockquote line, with a test per form.
  - Its decision pass also reads inside code fences (`:134-137`), which matters only if the vision ever quotes an
    example.
- **Planner, V-MAP-159 (P0, no task; after V-MAP-158).**
  - Colliders for the furniture itself, of its own shape and height: what `street.js` and `roads.js` place (from the
    prototypes in `env/furniture.js`; a lamp, a sign pole or a bollard as a thin post) and the modules' own furniture.
    That closes known gap 113 for furniture and drops `fixes.mjs`'s thin-post rule (`:406-409`) for it. Then re-bake and
    re-record the golden traces (the steps at `docs/build-status.md:545`).
  - The per-object report the line needs, with a failing exit: `audit.mjs`, or a data check like
    `vmap159-furniture.mjs`, lists every furniture object over 0.3 m with its collider and exits 1 on any without. Today
    the audit counts cells and exits 0.
  - Tests for the line's other subjects: a bot's nav and a shot (`hitscan.ts:93`) stopped at a bench and at a lamp post,
    and vehicles once they exist.
- **Planner, V-INT-009 (P0, no task; after V-INT-002 and V-INT-013).**
  - Doors that connect: carve each interior door as a corridor through its wall (1.5 m to each side, at least a cell
    wide), not a 1 m disc. Today 59 % of the doors of 0.9 m or more leave their two sides apart on the single-player
    grid.
  - Rooms the grid can hold: a smaller margin or finer cells inside buildings (half the rooms under 2.8 m across have
    their centre cell blocked today), and the same grid for both: the server's bridging on the single-player grid as
    well, or the bridges in the bake.
  - Floors: a nav layer for each storey, joined by the stair-core flights (64 upper floors in the 47 layouts).
  - Line 2's harness: a headless bot-only match on a chosen interior with 32 bots that logs the floors reached.
  - The check itself, with the 1 % pinned: the whole map or each building, all cells or the open ones, and with the
    deferred modules built or not. `vint009-nav.mjs` and `vint009-grid.mjs` (branch `agy/ft-verifier-atharv`) could be
    adopted.
- **Planner, V-MAP-158 (P0, no task; after V-MAP-003).**
  - The bake: kinds for `amenity=bicycle_repair_station`, `man_made=planter` (and `barrier=planter`) and newspaper
    vending machines, furniture mapped as areas (197 bike parking areas in the detailed area), and a ring that takes in
    the Lilly lobe (it stops at z −2,460, `alt-bake-zone.py:34`).
  - `street.js`: entries for bollards, repair stands, planters and blue recycling bins from the prototypes already in
    `env/furniture.js` (`:41`, `:45`, `:47`, `:51`), and a shelter only where the bake says `shelter: 1` (a pole and
    sign elsewhere; 14 stops get a shelter OSM doesn't map).
  - A module that takes a node over (covers) should draw it there, or leave it to `street.js`: 54 of the 115 covered
    nodes have nothing within 2 m. A furniture list in the build result (kind and position) would let a check match OSM
    nodes by type instead of by geometry.
  - A data check in the repo with a failing exit; `vmap158-osm.mjs` (branch `agy/ft-verifier-atharv`) could be adopted.
  - The bike-rack rule needs a distance and a source: OSM has bike parking within 30 m of only 138 of the 382 academic
    and residence-hall entrances.
- **Planner, V-DONE-009 (P0, no task).**
  - `known-gaps.md` needs what the check reads: a category per row (the line's four, and the others the rows need:
    visual, map, tooling, operations, credits) or a table per category, and a status column or the rule, written in the
    doc, that a fixed gap's row is deleted. Row 120 has no Logged date.
  - Stale rows out: row 91 describes the path search before `modes/nav.js:224`. Other rows may be out of date too; a
    pass over the 64 would show which.
  - The backlog needs a status a parser can read: checkboxes, or a status column with Done, Dropped (owner and date) or
    "Turned into V-…". Naming their requirements closes most of the 8 open items (the list is in the V-DONE-009 section
    above); impersonation and publishing the map data under the Open Database License need a requirement or an owner's
    drop. The Google data export needs a row of its own, or an owner's drop.
  - The check in the repo with a failing exit (a test next to `tools/vision-check.test.ts`, or a `pnpm` script);
    `vdone009-gaps.mjs` (branch `agy/ft-verifier-atharv`) could be adopted once the files carry categories and a status.
- **Owners and planner, V-OPS-016 (P0, no task; asked in `QUESTIONS.md`).**
  - Who runs the line: an owner, live, with the output kept; or the line names a test server (the integrator's) or
    `pnpm net:abuse --spawn`.
  - What "30/30" means: `drain` never runs against `--url` (`tools/net/abuse.mjs:2065`), and T-0027 makes 32 cases. One
    wording: "every case that can run against `--url` passes, and `drain` passes with `--spawn`". If the run is live,
    `docs/multiplayer.md:664` should give the options it needs (at least `--joins-per-ip 20`, or `joins` fails at the
    live limit), or list the cases it leaves out.
  - A bystander case: an honest player from another address stays seated and keeps receiving snapshots through the
    `rates`, `joins`, `sockets` and `capacity` floods.
  - `docs/multiplayer.md` should document the HTTP refusals: 403 (Origin), 400 (a bad upgrade) and 429 (joins and
    sockets per address).
- **Planner, V-NPC-075 (P0, no task; after V-NPC-007 and V-NPC-024).**
  - A soak job in `pnpm verify:cpu` or a nightly job; nothing provides either. `vnpc075-soak.mjs` could be a start: a
    16-bot hour takes 5 to 12 s here.
  - The modes it soaks and the sim it steps: Sandbox with 128 Bots and High battle intensity, and Free Roam with Full
    campus life and peak traffic, with the game's bots and movement against the collision bake. T-0039's model and
    T-0058's "lightweight per-bot goal stepping" never meet these colliders.
  - Stuck measured as ground-plane progress toward the goal, which neither a jump (T-0045's 3-D 0.5 m reset,
    `collision-integrity.test.ts:874`) nor a moment of speed resets.
  - For T-0058's tests: the places above, where colliders the grid doesn't hold cross open cells on the bots' paths; an
    escalation (an alternative goal, or marking the blocked cell or edge) so that a re-plan doesn't send the bot the
    same way; and the INVESTIGATE bot, whose goal `unstick` never changes and new shots keep renewing.
  - What "outside the nav" means: a blocked cell (which the 1.4 m margin makes common beside walls), a distance from the
    nearest open cell, or off the main component; and whether a bot on an upper floor counts.
- **Planner, V-TER-008 (P0, no task; T-0007 names it in one of its tests).**
  - The check in the repo, with a failing exit (in `tools/cpu-check.mjs` or a test). `vter008-seams.mjs` (branch
    `agy/ft-verifier-atharv`) could be adopted; it runs in under a second.
  - Ground under the whole apron: a grid whose width and depth are multiples of 1,280 m (five chunks; the depth is
    24 chunks today), so all four sides are on the 640 m lattice, or the cells the grid only partly covers drawn with
    the grid cut out of them. `env/ctx-far.js` repeats the rule (`:32`) and needs the same change, and its heights
    (`F.at`) with it.
  - An apron edge that is never above the chunk edge: vertices along the grid's sides at the chunks' step (16 m is
    enough for far chunks and far blocks) at the chunk edge's heights, or a skirt or flange along the sides that reaches
    up to the apron.
  - The play lobes: the chunk grid extended over `PLAY_LOBES` (to z −2900, or to z −3350 to take in the bog's ground),
    or the apron cut away under the bog's ground; and terrain data there (V-TER-001's line 2).
  - The T-junctions: edges that meet a coarser chunk stitched to it (the in-between vertices moved onto the coarse
    edge), which the [cpu] line needs as written; and in any case neighbours kept at most one step apart while the build
    budget catches up and when a far block hands back, so the gap never passes the skirt.
  - The [gpu] captures should look at the grid's sides and the south strip: from `mk-far` and `lb-far` the north slot
    near (−1456, −2560) is in the frame, and from `ra-sw-far` and `fpc-far` the east slot near (2048, 1632) and the
    south strip.
- **Planner, V-TER-005 (P1, no task; after V-TER-001).**
  - The check in the repo, with a failing exit (a test or a `pnpm` script). `vter005-roads.mjs` (branch
    `agy/ft-verifier-atharv`) could be adopted; it takes about 14 s.
  - The edge step: with LIFT 0.06 m (`roads.js:26`) every open asphalt edge stands 6 cm over the ground, twice what the
    line allows. And whether a curb counts: on 299.60 km of curbed sides the curb top is 0.21 m over the ground behind
    it, which the line as written fails.
  - Junctions on the graded level: profiles that agree where roads meet (1,485 of the level's 1,695 fails are in a
    junction or within 6 m of one, `grade.js:83-84`, `:92`).
  - The ring level's roads (about 148 km of stations): `grade.js` grades only the 2 m level (`:41`), and the 12 m
    sampler kinks at every grid line.
  - Module pads and roads: the pads' blends (`liftModule`'s 5 m, `hotspots.js:225`, `:254`, and the modules' own) run
    onto roads outside the 0.8 m covers and move the ground under 400 stations by 1.2 to 4.6 m (13 modules), which
    `grade.js`'s 1.2 m clamp can't undo; the worst grade change, 0.978 per metre at (587.5, 518.4), is one of them.
  - Bridges: a deck that ends on a vertex inside another deck (the two 1.03 m steps near (1585, 230)), crowns that
    differ across a deck's end, and deck ends whose grade breaks against the approach (36 of 42).
  - The requirement's clamp and σ: "±1.2 m from bare earth" needs bare earth in reach of a check and a clamp in the
    offline bake (`alt-bake-terrain.py` has none; `grade.js` clamps against the padded ground); σ 6.93 m (1,286 roads)
    and 12.96 m (7) fall just outside 7–12 m. And paths: the requirement grades them, but `grade.js` and the line cover
    roads only.
- **Planner, V-MAP-030 (P0, no task; after V-MAP-029).**
  - The check in the repo, with a failing exit (a test or a `pnpm` script). For the zone massing it can be analytic, as
    part A is (base − plinth against the ground on the outline), and it passes today. The modules need their drawn
    geometry: `vmap030-ground.mjs` (branch `agy/ft-verifier-atharv`) measures it in about 15 s, but needs a rule for
    doors, colonnades and open ground floors before its gaps can fail a build.
  - What "building footprint" and "baked terrain" mean for a module. Outlines from the collision solids miss modules
    built from small or raised pieces: `frieda-parker` and `tss` get no stations, and V-MAP-087 needs them; the module's
    own `footprints` or the zone footprint it replaces would cover them. And the ground to read is the final one, after
    the pads and grading, not the offline terrain bake, which predates them.
  - The per-child lift: a module over 160 m across lifts each child up to 160 m across on its own pad and anything
    larger at the module median with no pad (`hotspots.js:267`, `:271-273`). 7 modules got no pad at all, and at 354 of
    their gaps the geometry sits at the median over lower ground (291 in `cordova`). A pad under such a child, or a lift
    per part, would remove them.
  - Pads changed after they are made: later modules' pads (6,923 nodes), later sibling pads (1,185), roomkit's
    microtasks (1,851, among them `potr`'s relevel, up to 0.81 m over `world-lambertus`' pad at 763 nodes) and road
    grading (1,495). Pads that don't overlap, or one settling pass after all of them, and the check run on the final
    ground.
  - A depth for "clipping deeper than its foundation": the massing is buried up to 7.29 m on its uphill side (41
    footprints over 2.5 m, and at 4 the ground is above the roof), and no line limits it.
  - V-MAP-087's [cpu] line reuses this check, so it waits for it.
- **Owners and planner, V-NPC-026 (P0, no task; after V-NPC-014; difficulties asked in `QUESTIONS.md`).**
  - Owners: one set of difficulties for the menu, the URL and the room setting, and whether a difficulty may change
    health and regeneration (V-NPC-014 and V-NPC-013 against V-GAME-038, V-NET-008 and V-UI-006; see the V-NPC-026
    section). Meanwhile T-0058, T-0026 and T-0056 build three different sets.
  - A server difficulty path, once the set is settled: a `create` join field the codec validates (it drops unknown
    fields now, `protocol.ts:482-487`), carried in `RoomOptions` (`contracts.ts:207-233`) from `openRoom`
    (`rooms.ts:606-614`) to the `tune` each Bot gets in `RoomBots.create` (`server/src/bots.ts:195-206`), Normal by
    default, with server tests for each value and the default. No task touches the server or the protocol for it: T-0058
    and T-0056 stop at the sim, and V-NPC-014's second line needs the same room setting.
  - Free Roam rooms on the server: a mode in `MatchMode` and the hello (`protocol.ts:16`, `:454-458`) whose rooms
    `topUpBots` leaves empty (`room.ts:1015-1024`), with a test that one is never filled. T-0010's
    `defaultOnlineBots: 0` and T-0055's rules are sim data only.
  - The soak: "8 Rooms of 16 Bots" can't come from the fill rule (at most 15 Bots beside one person), so the line should
    say how they are seated (directly, as `vnpc026-bots.mjs` does, or 15 Bots and one client per room). The late-Tick
    share should come from DanBot's `/metrics`, in a run by someone who may use DanBot.
  - The path-search bursts: the component skip (`nav.ts:288-289`) can't see the arena circle, and A* has no cap
    (`:624-675`), so on `slayter` a Bot's failed search inside the circle and its retry over the whole campus cost up to
    13.9 ms. Components per circle, or a cap with a fallback, would bound them. Information on this Mac (no late Ticks),
    but a slower host multiplies them: at 3× the same rule makes about 3.5 % of tdm ticks late.
  - For T-0058: `maxTokensCrowd` gives 3 attackers on one target once more than 5 Bots are alive
    (`sim/src/saltline/bots.ts:155-156`, `:410`), against Normal's 2.
- **Owners and planner, V-UI-042 and V-UI-044 (P0, no task; T-0050 queues the audit; lean asked in `QUESTIONS.md`).**
  - Owners: lean (drop it from V-UI-044, or add a lean action, key and setting to V-GAME-039, V-GAME-040 and V-UI-014).
  - An audit script that runs axe-core in a browser over every screen and menu the two rows cover (title, settings,
    pause, HUD, both scoreboards, both error cards, the online drawer and the fast-travel menu), with a computed-size
    pass and a focus-ring check beside it (axe has neither) and the keyboard-only run. Text over the 3D view needs a way
    to be judged (axe marks it "needs review"), and canvas text (minimaps, campus map, name plates) needs its own check.
  - The text: 105 declared sizes under 14 px, down to 8 px (the table in the V-UI-042 section), the canvas text, the
    score limits at about 3.6:1 and the net overlay's footer at about 1.8:1.
  - A UI scale of 75–150 % that the game applies, menus included: T-0043's `hudScale` covers the HUD once it lands
    (nothing on dev reads a scale).
  - Hold or toggle for aim, crouch and sprint on every device: T-0031's modes wired into `src/game/audio.js` (today hold
    only on keyboard and mouse, toggle-only aim on touch, a latched sprint on the pad), with the toggle-aim unit test.
  - Arrow-key focus in the menus and tabs (T-0048, open, specifies it only for its new title screen), the keyboard-only
    script, and the 3D view out of the tab order or given a ring.
  - The fast-travel menu: roles, focus and pad support; and pad support for the online error card.
- **Owners and planner, V-TER-004 (P1, no task; the numbers and Happy Hollow asked in `QUESTIONS.md`).**
  - Owners: the numbers (Beering Drive's 12 m, which V-TER-002 and T-0007 repeat, Stadium Avenue's 14 m and the Wooden
    Drive stretch's 11 %, where 3DEP gives 2.2 m, 3.1 m and 7.5 %), and Happy Hollow (outside the detailed area, so only
    on the ring's 12 m grid, though V-TER-036 puts its park in the detailed area).
  - The node check itself, with the survey heights it compares against: none exists, and `tools/cpu-check.mjs` checks
    only that the Slayter ridge is 5 m above the stage.
  - Endpoints for Slayter Hill's bowl, the Hilltop rise, the Chauncey bluff down to the Levee and River Road and the
    Happy Hollow ravine, and exact ones for the three numbered profiles ("to Slayter" names no point).
  - The window for "peak grade within 1%": over 10 m, 0.1 m is 1 point, and V-TER-001 allows 0.25 m. Also whether the
    check reads the bake, as the line says, or the ground after the page's road grading, which here brings Hilltop Drive
    and State Street within 0.4 points of 3DEP.
  - The ground under and beside Slayter Center at the foot of Slayter Hill, up to 1.02 m below 3DEP.
  - Happy Hollow, if it stays in the row: the 2 m level (and the detailed area) reaching it.
- **Planner, V-UI-015 (P2, no task; after V-UI-014, T-0047 in review).**
  - The unit test the line names: a synthetic pad that takes the title screen to a started match and checks that the
    prompts switch to gamepad glyphs. `vui015-pad.mjs` does the same in a browser, where it checks the HUD's key
    letters; T-0048's title screen (open) has the D-pad navigation such a test would drive.
  - In the game (`src/game/audio.js`, where the pad is read): a pad look sensitivity, a 0–30 % dead-zone slider and pad
    rebinding. T-0031's bindings and T-0047's radial dead zone are pieces, but neither task touches `src/game/`.
  - Gamepad glyphs, and the title line and controls legend following the device. The test should say what counts as a
    glyph: today the HUD shows the pad's letters in key boxes.
  - Start on the title should start the match without pausing it (`loop.js:670`, `:681`).
  - Pad buttons for the campus map, fast travel and fly, and pad input for the online error card and the fast-travel
    menu (the last two are also in the V-UI-044 gap above).
  - Touch crouch and melee buttons, if touchscreen laptops must do everything.
- **Planner, V-INT-023 (P0, no task; after V-INT-022, OPEN).**
  - The texture budget in 7 interiors, aquatic, cordova, dsai, earhart, mackey, union and windsor (more than 6
    interior-specific textures; windsor's paintings at 1536×512), with their waivers removed: the line asks the gate to
    fail them.
  - The room-kit budget applied without `KIT`, for example to every module that calls `roomkit(` (44 today).
  - Whether a module that merges several kit layouts is one interior: merged, cov-ag-forestry and cov-stadium-health are
    over 12 draws and 2 lights (cov-stadium-health also over 30,000 triangles); per layout, both are within, and the
    gate would have to judge each layout.
  - A check that interiors use only shared kit materials.
  - V-INT-022 first: the 4 eager interiors (armory, bechtel, mackey and walc, also waived), and the build slices timed
    again on a healthy browser.
  - Correction (12-09): `tools/plans/check.mjs` already judges each kit layout with the kit budget (all 47 within), but
    in Node from source, per layout and from no script; the gate over the built game still needs it.
- **Planner, V-INT-002 (P0, no task; after V-INT-003, OPEN).**
  - Rooms on every floor: the upper storeys are solids (`roomkit/plan.js:11-12`), 64 storeys in 43 layouts.
  - A stair to every floor: none in bcc, cov-eel, cov-fprd, hull-band, owen and tarkington; no flight fits in
    world-lambertus and world-marriott; harrison and mccutcheon stop a floor short.
  - check.mjs's flood at 100 % and over every floor, not 80 % of the ground floor: 52 ground-floor rooms in 24 layouts
    are out of the capsule's reach today (world-marriott 11 of 56).
  - A check that a room, not a corridor end or a solid, stands behind every exterior window bay.
  - Determinism over the full collider lists: check.mjs's `sig()` leaves most fields out (my probe compares them all).
  - Line 3's data check, with the exclusion list (V-INT-001) and the landmark interior list (V-INT-066) as data, and
    generated interiors for the ordinary buildings it would flag: 44 modules have one today, against 246 records tagged
    university, dormitory, school or parking.
  - A package script (or CI) that runs check.mjs; today only `docs/build-status.md` names it.
- **Planner, V-DONE-010 (P0, no task; after V-DONE-007 and V-OPS-001, and best after V-OPS-008).**
  - One build id (tag plus short commit, as V-OPS-008 says) that both builds embed: today a deployed server says
    `<commit>-<stamp>` and the site's manifest says `site-<hash>`, so no probe could ever find them equal.
  - A release probe that reads the site's id, the live `/healthz` (`version` and `world`) and the tag on `main`, and
    fails unless all match, with a test against a local server (as T-0053 tests `probeServerHealthz`).
  - For line 2: the V-OPS-013 monitor, server logs kept with crashes and restarts in them (V-OPS-014) and a record of
    rollbacks (V-OPS-010), none of which has a task, and a check that reads the 7 days from them.
  - `main`'s `vercel.json` (12-02) does not run `site-build.mjs`, so until dev reaches `main` the live site has no
    manifest at all.
- **Planner, V-DES-017 (P0, no task; T-0060 leaves it out; a client task after T-0038's break rules).**
  - A client break event (from T-0038's `applyPieceDamage`; online, from T-0060's sync) that calls the debris pool
    with 2 to 12 chunks of the piece's material.
  - The pool (`game/fx.js`, `jg`): 300 slots, a 20 s life and then a fade, the oldest dropped first (the ring already
    does that), a shape per material (glass shards, splinters, brick chunks, drywall pieces) and a dust puff with
    masonry and drywall breaks; still no collider.
  - Where masonry breaks, a rubble pile 0.3 m high or less, as a decal mesh without a collider.
  - The [cpu] test as a `packages/saltline/src/game/*.test.ts` (the root vitest config picks it up): 1,000 breaks, at
    most 300 live and every chunk gone within 25 s, and also a life of at least 20 s, which today's pool would fail.
    `jg` needs only three.js, and `f1` runs in Node with a canvas stub, as `vdes017-debris.mjs` shows.
  - The [gpu] clip of a masonry breach waits for the breaks and the rubble.
