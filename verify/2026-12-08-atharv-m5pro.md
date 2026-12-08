# GPU verifier report: 2026-12-08, Atharv's MacBook Pro M5 Pro (ft-verifier-atharv)

Same machine and setup as [2026-12-07](2026-12-07-atharv-m5pro.md). That report holds the baselines and the 12-08
re-run of `8782b502`. Since the 12-08 reboot, headless Chrome on this machine runs about 5× slow (see "Re-run 12-08"
there). Until the session is restarted from the desktop, this report carries CPU checks and labelled functional checks
only.

## dev `8782b502` (unchanged since 12-07 13:02; mains power, Low Power Mode)

### Re-check: V-GAME-021 (random VERIFIED pick while dev is idle; CPU only, so the slow browser does not matter)

- **Why this check.** dev has not moved, `tasks/merged/` is empty and `perf/` has no report, so per role step 1 I
  re-checked one VERIFIED requirement: V-GAME-021 (fall damage). It was scored VERIFIED on 12-07 at `2fc31d23` from the
  sim tests; this is its first independent probe.
- **Saltline test.** `npx vitest run packages/sim/test/saltline/vision-movement.test.ts` passes 21/21, including
  V-GAME-021 (`vision-movement.test.ts:1050-1086`) and V-GAME-005's 200 m drop (`:604-623`).
- **Independent sim probe** (`.agyfleet/verifier-tools/vgame021-probe.mjs` on branch `agy/ft-verifier-atharv`), rc 0.
  - It drops a player from rest onto flat ground, calling `stepPlayer` + `stepWeapon` at 60 Hz.
  - The runtime `DEFAULT_TUNING` and the tests' `createVisionTuning()` give identical numbers: gravity 21, terminal
    speed 40, threshold 13 m/s, ×7, minimum air time 0.12 s.
  - `computeFallDamage`: 12 m/s → 0, 13 → 0, 16 → 21. **PASS** (the acceptance line).
  - Drops from rest:

    | Drop | Lands at | Damage |
    |---|---|---|
    | 3.9 m | 12.775 m/s | 0 |
    | 4.0 m | 13.125 m/s | 0.875 |
    | 6 m | 15.925 m/s | 20.5 |
    | 8.2 m | 18.725 m/s | 40.1 |
    | 10 m | 20.475 m/s | 52.3 |
    | 20 m | 28.875 m/s | 111 (dead) |

  - The lowest drop that hurts is 3.993 m. 39 damage takes an 8.19 m drop.
  - 200 m drop: the downward displacement speed never exceeds 40 m/s, so V-GAME-005 also holds. It lands at
    40.175 m/s for 190.2 damage (see the terminal-speed note below).
- **Verdict: V-GAME-021 stays VERIFIED** (no score change). V-GAME-005 also holds.
- **Requirement-text note for the owners (not a defect).** The acceptance line passes, but the requirement's examples
  don't match its own formula at gravity 21 (V-GAME-005):
  - "A fall of 10 m deals about 39 damage": a 10 m drop lands at √(2·21·10) = 20.5 m/s and deals 52 (the sim gives
    52.3). 39 damage is an 8.2 m drop; 39 damage at 10 m would need gravity of about 17.2.
  - "A fall from roughly 4 m deals nothing": true up to 4.02 m in theory, and up to 3.99 m in the sim, because of how
    the landing falls on ticks. A 4.0 m drop deals 0.9.
  - The sim test's title says "~0 / ~39+ for 4 m vs 10 m drops" (`vision-movement.test.ts:1051`), but it only checks
    the 3.9 m drop.
- **Note: a terminal-speed landing reads 40.175 m/s (information; no gameplay effect).**
  - `stepPlayer` applies gravity in two halves. The first half is clamped to −40 m/s before the move
    (`packages/sim/src/saltline/player.ts:611-612`). The second half, after the move (`:628`), is not clamped.
  - So the player moves at exactly 40 m/s, which is what V-GAME-005's acceptance measures: the sim test
    (`vision-movement.test.ts:604-623`) and my probe both measure displacement.
  - But the stored `vel.y` reads −40.175 m/s, and `p.fallSpeed` (`:655`) carries that into the landing speed (`:639`).
    A terminal landing therefore deals 190.2 instead of 189. Both are lethal from 100 health.
  - If the owners read "never exceeds 40 m/s downward" as the stored velocity, one clamp after `:628` would make both
    read 40.
- **Note: the single-player `/` mover is stepped per frame** (known; T-0008 plans the fixed-60 Hz worker).
  - `/` still runs the old Saltline mover. Its vertical update matches the sim's order, and its fall formula is the
    same (`packages/saltline/src/game/audio.js:2627-2647`, damage at `:2644`).
  - But it runs once per rendered frame with `m = Math.min(frameDelta, 0.05)` (`packages/saltline/src/game/boot.js:277`;
    `h("player", m)` at `:292`), not in fixed 60 Hz ticks.
  - A Node replay of that update order (`.agyfleet/verifier-tools/oldmover-dt-model.mjs`) shows the result moving with
    the frame rate. At 60 fps it reproduces the sim numbers exactly.
    - A 4 m drop deals 0 at 144 and 30 fps, but 0.9 at 60 fps and at 20 fps or below.
    - The lowest drop that hurts is 4.01 / 3.99 / 4.21 / 3.78 m at 144 / 60 / 30 / ≤ 20 fps.
    - A 10 m drop deals 52.3–53.6.
  - Below 20 fps each frame still advances only 0.05 s, so the game runs in slow motion: 15 fps gives 0.75×.
  - The `?core=shared` path runs fixed 60 Hz ticks (`net/local-player.js:275-276`), so its per-tick results don't
    depend on the frame rate. It is fed the same capped step, though.
  - V-GAME-002 is verified on `packages/sim`, so its status doesn't change. Per V-GAME-001, `/` keeps the old mover until
    the owners sign off on the TS-rules single-player build.
- **Follow-up to the 12-08 re-run.** The 12-07 report ("Re-run 12-08") said the walk covered "2.4 m per wall-clock
  second … I did not check why". The cause is the same frame-step cap:
  - rk-walk runs `?walk=1`. That page's mover (`campus/walk.js:71-84`, walk 3.9 m/s) is installed as `G.game`, which
    the boot loop steps with the capped `m` (`boot.js:281`).
  - At about 12 fps each 81 ms frame advances 0.05 s, so 3.9 × 0.05 / 0.081 ≈ 2.4 m/s.
  - It comes from slow frames, not from a regression.
- **Evidence on branch `agy/ft-verifier-atharv`,** under `.agyfleet/verifier-data/8782b502/`: `vgame021-probe.txt`,
  `vitest-vision-movement-vgame021-recheck.log` and `oldmover-dt-model.txt`.

### Requirements

- **No score changes.** The 8 VERIFIED requirements stand: V-DONE-008, V-GAME-002, V-GAME-005, V-GAME-007, V-GAME-008,
  V-GAME-016, V-GAME-020, V-GAME-021.
- **Waiting for the M1:** none. **Awaiting owner play-test:** the [human] line of V-DONE-002.

### Regressions

None. dev has not changed, and the CPU checks above match the 12-07 numbers.

### Gaps and owner asks (unchanged from the 12-07 report's `8782b502` section, plus one text note)

- **P0, still open:** the V-GAME-016 client wrappers in `net/local-player.js:162-221` drop `terrain`, `groundY` and
  `groundHeight`.
- **Owner (Atharv), session:** restart this agyfleet session from the logged-in desktop: `agyctl stop
  ft-verifier-atharv`, check that `tmux -L agyfleet ls` reports no server, then `agyctl start ft-verifier-atharv`.
  Until then this machine reports no fps or load numbers.
- **Owner (Atharv), power:** Low Power Mode on mains costs about 25 % fps against the 12-07 morning numbers.
- **Owners, V-GAME-021 text:** the "10 m deals about 39" example (see above).
