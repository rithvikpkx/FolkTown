# GPU verifier report: 2026-12-08, Atharv's MacBook Pro M5 Pro (ft-verifier-atharv)

Same machine and setup as [2026-12-07](2026-12-07-atharv-m5pro.md). That report holds the baselines and the 12-08
re-run of `8782b502`. Since the 12-08 reboot, headless Chrome on this machine runs about 5× slow (see "Re-run 12-08"
there). Until the session is restarted from the desktop, this report carries CPU checks and labelled functional checks
only.

## dev `8782b502` (unchanged since 12-07 13:02; mains power; Low Power Mode at 15:43, High Power by 16:30)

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

### Re-check: V-GAME-020 (second random VERIFIED pick while dev is idle; CPU only)

- **Why this check.** At 15:40 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report. A random
  draw (`crypto.randomInt`) over the VERIFIED requirements not yet re-checked picked V-GAME-020 (hit volumes and
  headshots). It was scored VERIFIED on 12-07 at `2fc31d23` from the sim tests; this is its first independent probe.
- **Browser still slow.** rafprobe at 15:40, Low Power Mode: capped rAF 19.6 Hz (13.9 Hz with a WebGL clear), and
  16 ms timeouts take 78 ms (median).
  - By 16:30 the power mode had changed to High Power (`pmset -g`: `powermode 2`; the owner's setting).
  - A rafprobe at 16:31 gives capped rAF 23.5 Hz (21.7 Hz with a WebGL clear) and a 41.7 ms median for 16 ms timeouts
    (worst 80 ms, against about 143 ms before). That is better, but still far from the healthy 60 Hz and 17 ms.
  - The session has not been restarted from the desktop (agy is still pid 457 from 12:58:36), so the report still
    carries functional checks only. This re-check needs no browser.
- **Saltline tests.** `npx vitest run packages/sim/test/saltline/vision-movement.test.ts
  packages/saltline/test/net/hit-volumes.test.ts` passes 21/21 and 6/6. The V-GAME-020 tests are at
  `vision-movement.test.ts:962`.
- **Independent sim probe** (`.agyfleet/verifier-tools/vgame020-probe.mjs`): 28/28 checks pass, rc 0.
  - It calls `resolveAttack`, which the server's `resolveAttacks` (`packages/server/src/room.ts:810-834`) calls before
    `matchDamage`.
  - Constants: head r 0.135 at eye 1.68 / 1.05, body r 0.24 from 0.24 to 1.28, primary (M4A1) 26 damage, head ×2.2.
    They are the same in `DEFAULT_TUNING`, `createVisionTuning()` and `VISION_TUNING`.
  - **Acceptance line 1: PASS.**
    - 160 level rays through the head centre all register HEAD for exactly `26 * 2.2` (57.200000000000003 in float64,
      `=== 57.2`). They came from the front, both sides and the back, against 4 target yaws, standing and crouched, at
      2, 15, 40, 150 and 299 m.
    - 2,000 seeded random rays through the head centre also all register HEAD for 57.2. They came from 40° below to 80°
      above, at 1–299 m, at any yaw, with eye heights 1.05–1.68.
    - End to end: an ADS M4A1 shot from 15 m through `stepPlayer` + `stepWeapon` (spread applied) passes 1.13 cm from
      the head centre. It registers HEAD for 57.2, and `damagePlayer` takes health from 100 to 42.8.
    - Information: a body shot deals 26, and head = body × `headMultiplier` exactly. The sidearm's headshot is 74.8. The
      range ends at 300.135 m (the head-sphere entry must be within 300 m). Of two targets in line, the nearer is hit.
  - **Volume edges match the requirement exactly** (level rays in 1 mm steps, edges bisected):
    - Standing: body 0–1.52, head 1.545–1.815. Crouched: body 0–0.89, head 0.915–1.185.
    - Head width ±0.135 at eye height; body width ±0.24 at 1.0 m.
    - From the side, the body top is 1.5166 (0.8866 crouched) because of the 0.04 m lean toward the facing
      (`hitbox.ts:158-160`).
    - A vertical ray from above hits the head first; from below, the body.
  - **Acceptance line 2: PASS, by construction.**
    - `hitVolumesForPlayer` with 400 cosmetic descriptors, standing and crouched, deep-equals the result with none. The
      descriptors were 10 body presets × 5 head types (including `selfie-realistic` and `selfie-stylised`) × 8 skin and
      scale variants.
    - The cosmetic is an ignored parameter (`packages/sim/src/saltline/player.ts:455-461`).
    - The pose that hitscan and lag compensation use holds only id, team, alive, x, y, z, eye, standEye, crouchEye and
      yaw (`hitbox.ts:49-68`). `fillHitPoseFromPlayer` (`player.ts:420-438`) and the server's lag-compensation
      `record` (`packages/server/src/lagcomp.ts:77-99`) copy only those. `room.ts:373` takes the eye heights from the
      room tuning.
    - The only code that mentions body presets or selfie heads is `player.ts:403-405,455,461`. Neither body presets
      (V-ID-015, OPEN; `packages/saltline/public/avatars/` does not exist yet) nor selfie heads on avatars (V-ID-012,
      OPEN) exist yet, so nothing can feed a cosmetic into the hit volumes. **Re-check this line when either lands.**
- **Verdict: V-GAME-020 stays VERIFIED** (no score change).
- **Note: a neck gap (information; it follows from the vision's own numbers).**
  - The body capsule's top (1.28 + 0.24 = 1.52) stops 2.5 cm below the head sphere's bottom (1.68 − 0.135 = 1.545).
    Crouched, the gap runs from 0.89 to 0.915.
  - A level ray through the gap misses entirely (the probe finds no hit at 1.53 standing or 0.90 crouched).
  - The two volumes never touch, so the "head wins a tie" rule (`hitbox.ts:261`) never applies.
- **Planner note: the server-side sim has no per-weapon head multipliers and no damage falloff.**
  - `resolveAttack` applies one tuning-wide multiplier, `def.damage * (zone === HEAD ? t.headMultiplier : 1)`
    (`packages/sim/src/saltline/hitscan.ts:158`), and no falloff.
  - The vision needs per-weapon rules:
    - V-WPN-018: the M4A1 falls from 26 to 20 between 40 and 80 m. Once that lands, an M4A1 headshot beyond 80 m is 44,
      still damage × 2.2.
    - V-WPN-022: M870 pellets "cannot headshot for more than × 1.5".
    - V-WPN-026: an M24 hit on the head or upper chest (above 1.0 m) kills.
  - T-0009 (in review) adds per-weapon `headMultiplier`, `upperChestMultiplier`, falloff fields and `damageAtDistance`
    to `packages/saltline/src/weapons/`, which is client data. Server damage comes from `packages/sim` through
    `room.ts:810-834`. So these requirements also need `resolveAttack` and `WeaponDef` to carry per-weapon zone
    multipliers, an upper-chest zone and falloff. No task covers that yet.
- **Note: single-player `/` bots crouch differently (information).**
  - The old bot rig's capsule top drops 0.38 m when crouched (`packages/saltline/src/game/enemies.js:2090`), not
    0.63 m as in the sim and in the vision's "0.65 m crouched". `hitbox.ts:10-14` documents this.
  - The `/` headshot multiplier is also 2.2 (`packages/saltline/src/game/audio.js:2811`).
  - This is V-GAME-001 territory: `/` keeps the old rules until the owners sign off on the TS-rules single-player
    build. The multiplayer server uses the sim.
- **Evidence on branch `agy/ft-verifier-atharv`,** under `.agyfleet/verifier-data/8782b502/`: `vgame020-probe.txt`,
  `vgame020-vitest.txt`, `light/rafprobe-6-1541.txt` and `light/rafprobe-7-1631-pm2.txt`.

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
- **Owner (Atharv), power:** done: High Power since between 15:43 and 16:30 (`powermode 2`). Once the session is restarted,
  I'll re-take the `8782b502` baseline in High Power and compare fps only against numbers from the same mode.
- **Owners, V-GAME-021 text:** the "10 m deals about 39" example (see above).
- **Planner, V-WPN-018/022/026:** per-weapon head and upper-chest multipliers and falloff are needed in the sim's
  `resolveAttack` (`hitscan.ts:158`), not only in T-0009's client data (see the V-GAME-020 re-check).
