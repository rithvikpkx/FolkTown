# Agent `crash-rooms`: Rooms that survive a crash (known gap 76)

Branch `agy/crash-rooms`, cut from `origin/dev` at `a9182883`. Committed, not pushed. Atharv merges this into `docs/build-status.md` and `docs/known-gaps.md`; neither was edited here.

Until now only a drain saved the Rooms. A crash, an out-of-memory kill, `kill -9` or a force-stop from the panel ended every Match. On DanBot's AIO server the panel's Stop and Restart buttons end in a force-stop. Now, while anyone is in a Room, the server also saves the Rooms every few seconds. It uses the same state file, written the same way, and the next process restores it by the same path a drain's file takes.

## What changed

- **The autosave** (`startAutosave` in `packages/server/src/statefile.ts`) is started by `main.ts` once the server listens. Every second it takes the Rooms with people in them. It writes the state file when `STATE_SAVE_S` (5 s) has passed since its last write, or at once when a Seat was taken or freed or got a new Resume token, since a token the file doesn't hold can't resume.
- **It writes atomically, off the main thread** (`writeStateFileAsync`). Like the drain's `writeStateFile`, it writes `<file>.<pid>.tmp` with mode 600, flushes it, renames it over the file and flushes the folder, but through `fs/promises`. Only the JSON is made on the main thread. One write runs at a time, and a failed write is tried again at the next change or interval.
- **The file goes when the Rooms empty.** Once nobody is in a Room, the autosave deletes the file, so a crash can't bring back Rooms that everyone had left.
- **A restored Room is left out until someone comes back to it** (`RoomEntry.unclaimed` and `Rooms.save({ periodic })` in `rooms.ts`). So a Room whose restore crashes the server isn't restored again at every start. A drain still saves it.
- **A drain stops the autosave first** (`shutdown` in `main.ts`). It waits for any write in flight and deletes the file if nobody is in a Room. Then the drain saves as before. The 5 s drain deadline covers both.
- **One new setting, `STATE_SAVE_S`** (`config.ts`): whole seconds from 0 to 60, default 5. 0 leaves the drain as the only save. There is no autosave when `STATE_FILE` is empty, or when the state file's folder is missing at start (every write would only fail).
- **What stays the same:** the file's format (1), its name and the restore path, so any server version restores a file another version wrote. `server.ts` has comment changes only.

New in the server's log (the start line replaces `state file <file>`):

- At start: `state file <file>: saved on drain and every 5 s while anyone is in a room`, or `state file <file>: saved on drain only (STATE_SAVE_S=0)`.
- Once a minute while it writes: `autosave: N writes in 60 s (last R rooms, S seats, X KB); main thread A ms a write (M max), C ms a check; disk D ms a write (W max)`.
- When the last person leaves: `nobody is in a room: deleted <file>`.
- At most once a minute: `state file <file> not written: <reason>` or `state file <file> not deleted: <reason>`, ending `; N more since the last one logged` when some were held back.
- A Room that can't be saved is logged by the autosave once per Room, not at every save. The drain still logs it every time.
- The console's `status` command adds a line: `autosave every 5 s: last saved S s ago, R rooms with M seats, X KB`, or `autosave every 5 s: no file (no rooms to save)` or `(the last write failed)`, ending `; N writes failed` once any has.

Docs, all on this branch:

- **"Restarts" in `docs/multiplayer.md`:** a "Between drains" bullet, a paragraph "After a crash or a force-stop" on what players see, the new log lines and the `status` line, and what `crash.test.ts` checks.
- **Elsewhere in `docs/multiplayer.md`, for review:**
  - the force-stop sentence in "Deploying: `pnpm deploy:server`";
  - the `status` row and the AIO Stop/Restart paragraph in "Operating the server";
  - the `STATE_FILE` row and a new `STATE_SAVE_S` row in "Server settings";
  - one sentence in "Tests".
- **Comment fixes outside this item's files, as agreed (no code changes):**
  - `server.ts`
  - `contracts.ts`
  - `tools/net/restart-check.mjs`: its header now says the drain check can't tell the drain's file from the autosave's.
  - `tools/net/deploy-danbot.mjs`: the AIO stop quirk.

## Checked on 6 December

- **A kill without a drain** (`packages/server/test/crash.test.ts`: 5 tests, about 14 s). Real server processes (`src/main.ts`) use a state file in a temporary folder and are killed with SIGKILL.
  1. **A private Room of two comes back in the next process**, under its code with the same Seats and names, and both tabs resume. With `STATE_SAVE_S=60`, it is the Seat-change writes that are tested: the file picks up a resume's new token within a second.
  2. **A restored Room nobody came back to isn't saved again.** After a second kill, the third process restores nothing, and a late resume gets 4005.
  3. **While someone plays, the file is written again on the interval**, with a later Tick, and it is deleted once they leave.
  4. **A drain still saves with the autosave on**, and the next process restores what it saved.
  5. **With `STATE_SAVE_S=0` only a drain saves.**

  Each test fails if the servers log any ERROR line. Two checks that the tests can fail, each made by changing the code for one run and putting it back:
  - with the autosave not started, tests 1 to 4 fail;
  - without the rule that leaves restored Rooms out, test 2 and its unit test in `rooms.test.ts` fail.
- **Unit tests:**
  - `statefile.test.ts` runs the autosave on a fake clock. It covers the interval, Seat changes, one write at a time, failures and retries, the deletes, `stop`, the log lines and the `status` line. It also checks that writes stay on time when Node's timers fire a fraction of a millisecond early: before that fix every interval write came a second late.
  - `rooms.test.ts` covers restored Rooms left out and trouble logged once.
  - `config.test.ts` covers `STATE_SAVE_S`.
- **The cost with 8 full Rooms** (`packages/server/test/statefile-cost.test.ts`). There were 8 Rooms of 16 people with the longest names, after 5 s of play on the campus bake, on an Apple M5 Pro with Node v24.22.3 and macOS:

  | What | Measured |
  |---|---|
  | The state file | 17,043 to 17,052 bytes (24,480 for the largest values the format allows) |
  | Main thread, one write (take the Rooms, compare the Seats, make the JSON) | 0.027 ms average, 0.048 ms p99, 0.053 ms max; the first write 0.30 ms |
  | Main thread, a check that doesn't write | 0.012 ms |
  | Per Tick at 60 Hz, averaged | 1.3 to 1.9 µs: under 0.2% of the 1 ms budget for an average Tick |
  | The disk work | 7.6 ms on libuv's threads (9.3 ms max), taking 0.35 ms of the main thread in pieces; the main thread was never held more than 0.44 to 0.7 ms at a time |
  | The drain's write, for comparison | 7.5 ms (8.9 ms max), all of it on the main thread |

  macOS's fsync waits for the drive's own cache (F_FULLFSYNC), so these write times overstate Linux's. The drain's write blocks the main thread for its full time, so the autosave doesn't use it.
- **A local soak with the autosave on.** `tools/net/soak.mjs` ran 8 Rooms of 16 bots for 2 minutes after a 15 s warm-up, against a server started by hand with `STATE_SAVE_S=5`, since the soak's own local server runs without a state file. Every check passed: 0 late Ticks of 7,200, a Tick average of 0.662 ms and a p99 of 1.484 ms. (Its memory budget is for 4 full Rooms, so with 8 it isn't checked.) The server logged no ERROR or WARN line, and:
  - for the first minute, `autosave: 15 writes in 60 s (last 8 rooms, 128 seats, 15.5 KB); main thread 0.12 ms a write (0.31 max), 0.07 ms a check; disk 9.6 ms a write (12.4 max)`: 3 writes more than a steady minute, made as the 128 Seats were taken;
  - for the second, `autosave: 12 writes in 60 s (last 8 rooms, 128 seats, 15.5 KB); main thread 0.12 ms a write (0.14 max), 0.06 ms a check; disk 10.8 ms a write (13.8 max)`: one write every 5 s;
  - `nobody is in a room: deleted <file>` 0.4 s after the bots left, then `no rooms with people in them to save` at the drain.

  A write's main-thread time is about 4 times the cost test's, probably because a write runs cold, 12 times a minute, while 128 bots play on the same machine. The file is smaller than the cost test's because the bots' names are shorter. These are figures from a shared machine, so they are information, not a measure of the autosave alone.
- **The section 4 checks:**
  - `pnpm test`: 71 files, 1,540 tests passed, 3 skipped.
  - `pnpm -r typecheck` passes.
  - `node tools/net/collision-bake.mjs --check`: the committed bake is current.
  - `node tools/net/golden-traces.mjs campus --check`: current.
  - `npx biome check` on the 14 changed code and test files: clean.
- **The built game in headless Chrome:** `tools/hifi/ft-lock.sh pnpm net:restart` passed all 19 checks, among them "the page logs no console error" and "the servers log no ERROR line".

Not checked:

- **Nothing ran on DanBot**, since that needs a push or a deploy (Atharv's call). The autosave hasn't run on Linux, on the live disk, or with `join-check.mjs` against a test server.
- **Whether DanBot's panel starts a crashed server again by itself.** Wings' crash detection is meant to (in about 10 s, but not twice within 60 s). Deploys show this for a clean exit, but no real crash was tried there.

## Not finished

- **Tabs stop trying 19 to 37 s after a crash.** A crash closes the sockets with 1006, not 1012, so the browser makes 10 attempts (`RECONNECT_ATTEMPTS` in `packages/saltline/src/net/socket.js`), not 26 over about 90 s. A server that comes back later still holds the Seats for 60 s, but only a reload and Join takes them back. Trying for longer after a 1006 is a client change, left out as agreed.
- **Replaced Resume tokens aren't saved.** Saving them would change the stored data; left out as agreed. A tab whose Seat got a new token in the second before a crash comes back as a new player. Its old Seat is held for 60 s, so in a full Room its join can be refused (4004) until then.
- **`pnpm net:restart` can't tell the drain's file from the autosave's.** Its check "the drain saves the room" now passes on the autosave's file. `http.test.ts` and `crash.test.ts` cover the drain's write. Making the browser check stricter (say, with `STATE_SAVE_S=0` for its first restart) is Atharv's call.
- **A crash loop is limited, not prevented.** A Room that crashes the server is saved again once someone comes back to it, so it can crash the next process too. That repeats until the tabs stop trying or the panel stops restarting the server (not twice within 60 s).
- **A hung process saves nothing after it hangs.**
- **The drain's 5 s deadline** now includes waiting for an autosave write in flight, which takes milliseconds.
- **One stale comment is left:** `tools/net/deploy-danbot.mjs` line 1557 still says a server killed after the wait has "its Rooms unsaved", but now they come back from the autosave. It wasn't on the agreed list of comments to fix.
- **The `pnpm net:restart` section of `docs/multiplayer.md` is unchanged.**

## For the shared docs

- **`docs/build-status.md`:** a section such as "Rooms that survive a crash (6 December 2026)", made from the parts above.
- **Known gap 76, a suggested replacement for its first three sentences:** "Restarts keep Rooms; a crash or a force-stop loses the last few seconds. A drain (a deploy, the console's `drain` or `stop`, SIGTERM or SIGINT) saves the Rooms for the next start, and between drains the autosave saves them every `STATE_SAVE_S` (5 s) and within a second of a Seat changing ("Restarts" in `docs/multiplayer.md`). After a crash or a force-stop (on DanBot's AIO server, the panel's Stop and Restart buttons end in one after 10 minutes), the scores and the Match clock go back to the last save, and the browsers give up after 19 to 37 s, so a tab whose server takes longer to return must reload and Join within the 60 s hold." The rest of the row stands; "just before the drain" becomes "just before the save".
- **What a player sees, for the same row:** "After a crash or a force-stop: "Reconnecting", then the same Room, Seat and score as at the last save, if the server is back within 19 to 37 s; otherwise a reload and Join within 60 s."
