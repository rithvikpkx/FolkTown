# net-smooth: other players after a stall (known gaps 105, 106)

Branch `agy/net-smooth`, rebased on `origin/dev` (`6d81683a`). Not pushed.

## The problem

After a network or server stall, other players took 2–4 s to come right. The renderer drew other players up to 0.65 s too far in the past, and the interpolation delay sat at its 200 ms cap.

- **Gap 105 (render time):** the snapshots a stall bunches up counted as on time. Each one pulled the interpolation offset 5% toward "late".
  - After a network stall of 1 s or more, the render time jumped back 0.35–0.66 s, often jumped forward again 0.4–0.7 s later, and took 3–4 s to settle.
  - After a server stall, the offset drifted until a pong showed the server's tick jump, which could take a second jump.
- **Gap 106 (jitter → delay):** the stall's gap went into the jitter.
  - After a server stall (only 3–4 snapshots follow the gap), the delay sat at its 200 ms cap: 150 ms after a 1.5 s stall, 517 ms after a 3 s one. It then took 1.5–2.5 s to settle.
  - A backlog that drains did the same.
  - All-at-once network stalls peaked at 130–145 ms, under the cap.
- **RTT:** pongs held by a stall counted in full, so the smoothed RTT stayed inflated for 10–20 s. It also feeds the HUD, `skipUntil`, `excuseUntil` and the rewind.

## What changed

**`packages/netcode/src/clock.ts`**

- **When a snapshot starts a stall:**
  - it is over `stallMs` (200 ms, the delay's cap) behind its predecessor's place in the arrival schedule;
  - and it comes after a second in which none was over 100 ms behind;
  - and it is not flagged late (a main-thread hitch).
- **What is held:** that snapshot and every later one still behind the schedule of the last snapshot before the stall. Held snapshots stay out of the jitter, and so does the first one after a hold. The new `held` getter reports them.
- **A stall sends a ping at once.**
- **The hold ends at the first of:**
  - a snapshot back on schedule;
  - a pong that shows a jump;
  - a pong for a ping sent since the stall whose round trip is within 200 ms of the smoothed one;
  - at the latest, the stall's length + 200 ms + a round trip after it ended.
- **RTT:** these pongs count as late:
  - pongs whose ping went out before the stall ended;
  - pongs that waited in a hold;
  - pongs handled after 200 ms of silence that followed a smooth second.

  Late pongs don't move the smoothed RTT.
- **New public API:** the `stalls` counter and the `held` getter. The `stallMs` option set to `Infinity` gives exactly the old behaviour; the before/after tests use it.
- **Ordinary jitter is untouched:** nothing differs until a snapshot comes over 200 ms behind its schedule after a smooth second. The runs without a stall draw the same frames before and after (replay test), and send and handle the same pings, pongs and snapshots (clock tests).

**`packages/netcode/src/client.ts`** (with Atharv's OK)

- `interpolation.push(…, late || this.clock.held)`.
- One sentence in the header.

**Tests**

- `clock.test.ts`: a `stalls` block. Network stalls of 0.3, 1.5 and 3 s (held out of the jitter and the RTT; with `stallMs: Infinity` the old swelling); server stalls of the same lengths (held until a pong shows the dropped ticks, or a quick pong when they hide in its bracket); the hold's cap; a pong that waited behind another; links without stalls (identical to the old clock over 60 s); runs of gaps under a second apart; a 150 ms gap (a bad link, not a stall); hitches; restart and reset. The old "keeps late snapshots out of the jitter" test runs its stall case with `stallMs: Infinity`.
- `client.test.ts`: the 600 ms stall test keeps its old checks as the labelled before case (`stallMs: Infinity`) and checks the after case against a hitch. A new test, "recovers within a second of a stall of the network or the server", runs network stalls of 0.5, 1.5 and 3 s and server stalls of 0.3, 1.5 and 3 s at 80 ± 20 and 150 ± 40 ms, before and after.
- `stall-replay.test.ts` (new): one player walks the harbour golden trace; the server sends it every second tick through lagsim to an observer wired as `NetClient` wires its clock and interpolation. Network stalls of 0.5, 1.5 and 3 s (backlog in one burst), drains of 1.5 and 3 s (the backlog through a 50 KB/s link) and server stalls of 0.5, 1.5 and 3 s, at both links, before and after, plus 30 s runs with no stall. 51 tests, deterministic, under a second.

**No changes to:**

- the server or the protocol (the extra ping is an existing message, within the ping allowance);
- `interpolation.ts`, `stats.ts`, `remote-players.js` or `puppets.js`. After a long stall the pose jumps to the current data, and `setPose` treats a move faster than 20 m/s as a teleport;
- the F3 panel (no Stalls row, as Atharv chose).

**Tools:** `tools/net/stall-probe.mjs` (new). It plays network and server stalls in headless Chrome against a local server and reads F3 plus the per-frame values. Its header explains how to use it.

## Results

### Replay test (`stall-replay.test.ts`, golden trace + lagsim)

Before → after at 150 ± 40 ms. Before the stall: lag (the server's time minus the render time) 165 ms (174 in the drain cases, whose link has the bandwidth limit throughout), delay 89.5 ms, jitter 11.4 ms. Times are from the first snapshot after the stall.

| Stall | Lag peak over normal | Lag 1 s after, over normal | Delay peak | At 200 cap | Jitter 1 s after | Render-time jumps (ticks) |
|---|---|---|---|---|---|---|
| network 0.5 s | 62 → 6 | 44 → 5.5 | 151 → 99 | 0 → 0 ms | 17.2 → 14.0 | none → none |
| network 1.5 s | 395 → 7 | 290 → 3 | 200 → 98 | 18 → 0 ms | 16.1 → 12.3 | −23 → none |
| network 3 s | 661 → 7 | 287 → −1 | 200 → 96 | 19 → 0 ms | 14.9 → 11.6 | −39, +15 → none |
| drain 1.5 s | 697 → 7 | 356 → 3.5 | 200 → 99 | 104 → 0 ms | 18.0 → 12.5 | 3 jumps → none |
| drain 3 s | 2072 → 7 | 479 → 6 | 200 → 96 | 203 → 0 ms | 26.2 → 13.4 | 12 jumps → none |
| server 0.5 s | 54 → 11 | 15 → 3.5 | 151 → 103 | 0 → 0 ms | 16.7 → 12.2 | −28 → −26 |
| server 1.5 s | 119 → 13 | 39 → 5 | 200 → 102 | 239 → 0 ms | 25.5 → 12.9 | −93 → −86 |
| server 3 s | 129 → 22 | 65 → 8 | 200 → 103 | 577 → 0 ms | 36.2 → 12.6 | −24, −159 → −177 |

- **Server stalls:** the one jump after is the re-anchor onto the ticks the server dropped (stall ÷ tick − 4: 26, 86 and 176). Before, it overshot or took two jumps.
- **At 80 ± 20 ms** (lag 118, delay 78.5, jitter 5.9 before the stall): the lag peak over normal falls from 57–1936 ms to 5–13 ms; time at the delay's cap from 102 and 187 ms (drains) and 186 and 541 ms (server 1.5 and 3 s) to 0; the jitter 1 s after is 5.9–7.8 ms.
- **Lag back within 10 ms for good:**
  - network stalls and drains: 2.3–4.4 s → 0 (never out);
  - server stalls at 80 ± 20: 1.51, 2.15 and 2.45 s → 0.06, 0 and 0.47 s;
  - server stalls at 150 ± 40: 2.05, 2.23 and 3.09 s → 0.39, 0.61 and 1.84 s (see the re-anchor under limits).
- **Pose:** in the burst cases the drawn pose's p99 error over the 3 s after is within 3 cm of before (worst: server 0.5 s, +2.4 and +2.9 cm).
- **Drains:** the render time stays on schedule (the lag within 7 ms of normal), so while the backlog drains others hold their newest pose instead of replaying old movement.
  - The drain lasts 0.50–0.52 s after a 1.5 s stall and 0.99 s after a 3 s one (0.51 and 1.01 s computed).
  - Meanwhile they are drawn short of where they are at the render time. At worst that is about as far as before (max 5.0 → 5.0 m after 1.5 s drains, 9.7 → 10.7 m after 3 s ones), but more of the time (p99 over the 3 s after: 3.3–3.6 → 4.7–4.8 m and 7.9–8.5 → 10.4–10.5 m).
  - Before, the render time itself was still 427–779 ms late when the backlog had drained, and took 3.9–4.4 s to come back.
  - Once caught up, the pose error p99 is 9–19 mm (4 mm with no stall).
- **Underruns:** the same before and after, except drain 3 s at 150 ± 40 (1 → 3).
- **No stall:** before and after draw identical frames over 30 s at both links.

### Client tests (`client.test.ts`)

The 600 ms network stall (seed 23). RTT, jitter and delay 200 ms after it ends (first row: just before it), in ms:

| | RTT | Jitter | Delay | Largest lag in the 3 s after | RTT 3.2 s after |
|---|---|---|---|---|---|
| before the stall | 77.6 | 6.40 | 79.5 | 87.4 (normal) | |
| old clock | 194.8 | 26.2 | 119.0 | 146.3 | 141.2 |
| new clock | 75.1 | 6.15 | 79.0 | 90.1 | 80.6 |
| a 600 ms hitch, for comparison | 77.6 | 6.03 | 78.7 | 89.4 | |

The recovery test (12 cases, seed 1), compared with the moment before the stall:

- **Old clock:** the largest delay is 33–120 ms higher, and near its cap (≥ 190 ms) for 0.3–0.7 s after server stalls of 1.5 and 3 s. 1 s after a network stall the RTT is 67–718 ms higher, and the lag peaks 46–666 ms over its normal range.
- **New clock:** RTT −8 to +3 ms, jitter and delay within ±4 ms, the largest delay 3–10 ms higher, the lag peak at most 10 ms over its normal range. The one exception is the 0.3 s server stall at 150 ± 40 ms (see limits).

### Browser (`tools/net/stall-probe.mjs`, F3 and per-frame values)

Headless Chrome, 8-seat FFA with bots on a local server. Before = a build of `e62847e2`; after = the same netcode with this change. The netcode, the server and `browser-kit.mjs` are the same at `6d81683a`. Network stalls through lagsim's `transport.stall` (both directions held, then one burst); server stalls by SIGSTOP and SIGCONT. Stalls are 10 s apart at `?lag=0&jitter=0`, plus one network and one server stall at `?lag=150&jitter=40` after a 30 s baseline.

| Stall | Lag peak over normal | Lag back within ±35 ms | Delay peak | At 200 cap | Render-time jumps | Render clock error, peak | Render clock within ±10 ms |
|---|---|---|---|---|---|---|---|
| network 0.25 s | +49 → +26 | 1.15 → 0.00 s | 110 → 74 | 0 → 0 ms | 0 → 0 | −33 → −10 | 1.59 → 0.00 s |
| network 0.5 s | +72 → +21 | 1.85 → 0.49 s¹ | 132 → 77 | 0 → 0 ms | 0 → 0 | −57 → −9 | 2.95 → 0.00 s |
| network 1 s | +373 → +21 | 3.42 → 0.00 s | 143 → 74 | 0 → 0 ms | 1 → 0 | −357 → −4 | 3.78 → 0.00 s |
| network 1.5 s | +505 → +10 | 2.57 → 0.00 s | 141 → 74 | 0 → 0 ms | 2 → 0 | −490 → +4 | 3.34 → 0.00 s |
| network 3 s | +674 → +22 | 3.93 → 0.00 s | 134 → 78 | 0 → 0 ms | 2 → 0 | −659 → −6 | 4.12 → 0.00 s |
| server 0.5 s | +100 → +12 | 1.09 → 0.02 s | 127 → 73 | 0 → 0 ms | 1 → 1 | −92 → −5 | 1.69 → 0.02 s |
| server 1.5 s | +189 → +28 | 1.77 → 0.00 s | 200 → 71 | 150 → 0 ms | 1 → 1 | −182 → −20 | 2.30 → 0.92 s |
| server 3 s | +189 → +10 | 2.00 → 0.02 s | 200 → 69 | 517 → 0 ms | 1 → 1 | −181 → −2 | 2.49 → 0.02 s |
| network 1.5 s at 150 ± 40 | +482 → +35 | 2.55 → 2.32 s² | 142 → 108 | 0 → 0 ms | 2 → 0 | −479 → −9 | 3.67 → 0.00 s |
| server 1.5 s at 150 ± 40 | +136 → +21 | 2.22 → 1.36 s² | 200 → 103 | 316 → 0 ms | 1 → 1 | −107 → +12 | 1.87 → 0.24 s |

¹ A 164 ms page hitch from machine load, not the stall.

² At 150 ± 40 the lag's own noise is about ±35 ms, so this column mostly measures the noise there; the render clock's error (against a steady 60 Hz line through the 3 s before the stall, moved by the ticks a server stall dropped) is the better measure.

The server stalls' one render-time jump is the re-anchor onto the dropped ticks. The jitter was back within ±5 ms of its baseline at once (0.00–0.01 s) after each stall in the table, against 0.7–2.3 s before. (The run's extra 1.5 s network stall, with a screenshot 0.5 s after it, is left out: the screenshot is a hitch of its own.)

F3, 0.5 s after the stall ended:

| Stall | Before | After |
|---|---|---|
| network 1.5 s | RTT 221 ms · Jitter 21 ms · Interp delay 109 ms | RTT 14 ms · Jitter 1.7 ms · Interp delay 70 ms |
| server 1.5 s | RTT 263 ms · Jitter 37 ms · Interp delay 141 ms | RTT 13 ms · Jitter 1.7 ms · Interp delay 70 ms |
| server 3 s | RTT 709 ms · Jitter 78 ms · Interp delay 200 ms | RTT 12 ms · Jitter 0.9 ms · Interp delay 69 ms |
| network 1.5 s at 150 ± 40 | RTT 450 ms · Jitter 23 ms · Interp delay 112 ms | RTT 175 ms · Jitter 13 ms · Interp delay 93 ms |
| server 1.5 s at 150 ± 40 | RTT 313 ms · Jitter 74 ms · Interp delay 200 ms | RTT 171 ms · Jitter 17 ms · Interp delay 101 ms |

Before, the RTT was still high 4 s on (120, 140 and 368 ms after the first three; after: 14, 12 and 11 ms), and a stall's RTT carried into the next one's baseline 10 s later (45 ms before the 3 s server stall).

**Ordinary jitter**, 30 s at 150 ± 40 with no stall, before → after: jitter mean 16.8 → 16.0 ms (p99 27.3 → 28.3), delay mean 100.3 → 98.7 ms, lag mean 89.4 → 87.9 ms. The two runs saw different random delays, so the small differences are noise; with no stall the replay and clock tests show identical behaviour. The clock's `stalls` counter stayed at 0 through every baseline and rose by exactly one at each of the run's 11 stalls.

## Checks

At `6d81683a` with these changes, before committing:

- `pnpm test`: 70 files, 1591 passed, 3 skipped (the `NETCODE_MEASURE=1` measurements, skipped as before). Netcode alone: 8 files, 176 passed, 3 skipped.
- `pnpm -r typecheck`: clean.
- `node tools/net/collision-bake.mjs --check` (through `ft-lock.sh`): current, world id `80be5024`, 22,500 of 22,500 probes exact.
- `node tools/net/golden-traces.mjs campus --check`: current (10,800 ticks).
- `npx biome check` on the six code files changed or added: clean.
- `tools/saltline-check.mjs` (builds Saltline, then loads it in headless Chrome through `ft-lock.sh`): ready in 10.4 s, frames running, no console errors.
- The stall probe: about 3.5 min of online play per build against a local server (before, after, and the after build again), with no page errors.

Not checked:

- `join-check.mjs` against a test server: it needs a push and `pnpm test-server up`, which wait for Atharv.
- Real networks, phones, Firefox and Safari: the numbers come from lagsim (in the tests and through `?lag=`), a local server and headless Chrome on one Mac.
- Drains in the browser: `transport.stall` lets the backlog go in one burst, so only the replay test covers drains.
- Server stalls under 0.5 s in the browser; only the tests and a simulation cover them.
- Uplink-only stalls (see limits).

## How to re-run

```bash
cd packages/netcode && npx vitest run     # clock, client and stall-replay tests, under a second
pnpm test                                 # everything
```

Browser, through the lock (a run takes about 3.5 min); see the header of `tools/net/stall-probe.mjs`:

```bash
tools/hifi/ft-lock.sh zsh -c \
  'cd packages/saltline && pnpm exec vite build --outDir ../../dist/saltline-after --emptyOutDir'
tools/hifi/ft-lock.sh node tools/net/stall-probe.mjs --dist dist/saltline-after --label after \
  --compare dist/stall-probe/before-events.json
```

For a before run, build a checkout without this change into `dist/saltline-before` and run it with `--label before` first.

## Side effects and limits

- **Drains:** while a backlog drains on a slow link, others hold their newest pose instead of replaying 1–3 s of old movement. That lasts as long as the drain: 0.5 s after a 1.5 s stall and 1 s after a 3 s one at 50 KB/s in the replay test. Their pose error is larger more of the time during it, about the same at worst (see Results).
- **Attacks:** after a network stall the render time no longer jumps back. Shots from the bunch's last 15 ticks (250 ms) play in the first frame, at most 3 per player; before, the jump played none.
- **No `snapped` flag:** after a long network stall others teleport to their current pose without the `snapped` flag. `puppets.js` already treats it as a teleport (speed over 20 m/s).
- **A route change during a stall:** if the round trip really grows by over 200 ms at the moment of a stall, the hold lasts until its cap.
- **0.5 s server stall:**
  - rewinds over the 350 ms cap rise a little in the sim (80 ± 20: 270 → 293 ms of commands; 150 ± 40: 213 → 363). Before, the render time ran past the newest snapshot for longer (272 → 76 ms), and a view tick that runs ahead shortens the rewind;
  - the pose error p99 over the 3 s after is 2–3 cm higher than before in the replay test.
- **The re-anchor takes its offset from one snapshot (`interpolation.ts`, not mine):** after a server stall the render time lands where the first snapshot handled on time puts it, up to 20 ms either way in the browser (−20 ms after the 1.5 s server stall in one run, +20 ms in the re-run), and eases back. In the replay test at 150 ± 40 the lag is back within 10 ms 0.4–1.8 s after server stalls. Re-anchoring on the best of a few snapshots would fix it.
- **A server stall of about 0.22–0.3 s at a high ping (open, waiting for Atharv):** the server drops 9–14 ticks, but a pong over a 150 ms round trip places its tick only within about ±8 ticks, so the clock may not see the jump. Others are then drawn past the newest snapshot (frozen) until the arrival offset eases. In a simulation at 150 ± 40 ms over 10 seeds, frozen for 1279 ms after a 0.25 s stall and 1411 ms after a 0.3 s one, back in place after 2.4 and 2.1 s; the old clock is about the same (1070 and 1432 ms; 2.1 and 2.3 s). The recovery test has a looser check for this one case. A fix is written and tested outside the repo: in a hold, a pong on time that saw under half the delay of every held snapshot, each over 6 ticks behind, counts as a jump. It brings those to 270 and 184 ms frozen and 0.5 and 0.3 s, and changes nothing in the other cases. It costs one re-anchor snap and about 0.3 s of shots at the rewind cap, as longer server stalls already do.
- **Not covered:**
  - **Uplink-only stalls:** they leave no gap in the snapshots, so their held pongs still raise the RTT.
  - **The server's backlog (server agent):** a server stall leaves ~10–23 commands queued, skipped only at the end of the grace period. Most rewinds over the cap after server stalls come from it.

## For the shared docs (I did not edit them)

- `docs/build-status.md`: a dated section from this file (what changed, Results, Checks).
- `docs/known-gaps.md`:
  - rows 105 and 106 can close;
  - possible new rows from the limits above: the re-anchor from one snapshot (`interpolation.ts`), the server's command backlog after a stall, uplink-only stalls, and the short server stall at a high ping unless its fix goes in.
- `docs/multiplayer.md`:
  - line 41, where the smoothed RTT "moves 0.2 of the way towards each pong handled on time": pongs a stall held up don't count either;
  - after line 43 (the hitch paragraph), a stall paragraph, for example: "A stall of the network or the server is different: the Snapshots stop, then come in a bunch, or the server drops the Ticks it could not catch up on. A Snapshot more than 200 ms behind its predecessor's place in the arrival schedule, after a second with none over 100 ms behind, ends a stall. It and each one after it still behind the schedule of the Snapshot before the stall are held: they stay out of the jitter and the interpolation timing, so other players are not dragged back and the delay does not rise, and the browser pings at once. The hold ends at a Snapshot back on schedule, at a pong that shows the server's Tick jumped, at a pong to a ping sent since the stall that did not wait behind a backlog, or at the latest the stall's length, 200 ms and a round trip after it. Pongs a stall held up stay out of the round trip. While a backlog drains on a slow link, other players hold their newest pose instead of replaying the stalled movement late.";
  - line 529, the F3 Jitter row: "the variation in Snapshot arrival times (RFC 3550); a stall's gap and the bunch after it don't count".
