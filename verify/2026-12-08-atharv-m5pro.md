# GPU verifier report: 2026-12-08, Atharv's MacBook Pro M5 Pro (ft-verifier-atharv)

Same machine and setup as [2026-12-07](2026-12-07-atharv-m5pro.md). That report holds the baselines and the 12-08
re-run of `8782b502`. Since the 12-08 reboot, headless Chrome on this machine runs about 5× slow (see "Re-run 12-08"
there). Until the session was restarted from the desktop (12-08 23:25), this report carried CPU checks and labelled
functional checks only. The last two sections (the High Power baseline after the desktop restart, and the smokes
and rk-walk re-run at default limits) have fps and timing numbers again.

## dev `8782b502` (unchanged since 12-07 13:02; Low Power 15:43, High Power by 16:30; battery 18:06–22:31)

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
  - V-GAME-002 is verified on `packages/sim`, so its status doesn't change. Per V-GAME-001, `/` keeps the old mover
    until the owners sign off on the TS-rules single-player build.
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

### Re-check: V-GAME-002 (third random VERIFIED pick while dev is idle; CPU only)

- **Why this check.** At 16:40, and again at 17:05, dev was still `8782b502`, `tasks/merged/` was empty and `perf/`
  had no report. A random draw over the VERIFIED requirements not yet re-checked (V-DONE-008, V-GAME-002, -005, -008)
  picked V-GAME-002 (fixed-step deterministic simulation). It was scored VERIFIED on 12-07 at `2fc31d23` from
  `vision-movement.test.ts:108`. That test replays a 4-seat FFA on a flat test field by calling the sim directly. This
  probe instead goes through the production server room on the campus world.
- **Tests.** `npx vitest run` passes 134 and skips 3. It ran the sim's `vision-movement` and `determinism`, netcode's
  `prediction` and `client`, and the server's `room` and `ticker` tests. The 3 skipped tests are the opt-in
  `NETCODE_MEASURE=1` block at `client.test.ts:1065`.
- **Independent probe** (`.agyfleet/verifier-tools/vgame002-probe.mjs`): PASS, rc 0.
  - It builds rooms with `createRoomFactory` from `packages/server`, with the production world and bot fill, as the
    server does. The world is `loadCollisionWorld` on `campus/hifi`: 104,728 boxes, 11 arenas.
  - **Acceptance line 1: PASS.**
    - **Recording.** A 5-minute (18,000-tick) TDM match with 16 seats, filled with bots and up to 4 scripted players.
      - The players are aim-bot clients at 30, 60, 75 and 144 fps, with frame jitter and hitches, plus one on a rough
        network. Each sends wire-encoded command packets (`encodeCommands`).
      - Script: one player leaves at tick 6,000, one joins the full room at 9,000, one goes away for 600 ticks, and one
        detaches and reattaches 100 ticks later.
      - A second room (FFA, another seed) steps in between, to catch state shared between rooms, such as the `navFor`
        cache.
    - **Input log.** Every join, leave, away, detach and reattach, plus each packet as it reached `room.commands`:
      57,284 entries, 68,065 commands.
    - **Replay** from the seed and the log, once in the same process and once in a fresh child process (cold caches, no
      second room). In both, everything matched the recording:
      - All 18,000 per-tick hashes. Each covers every seat's encoded state, yaw and pitch, seat fields and match fields.
      - Every position, exactly: 0 m deviation over 288,000 seat-ticks.
      - All 30 deep-state hashes.
      - The final scoreboard: 42:25 (live), with all 16 kill-death lines.
      - The room stats, including 4 dropped commands.
      - Every client link's byte stream: 6 links, each up to 9,146 frames and 3.3 MB.
    - **A 10-minute run** (36,000 ticks) adds a match end. The scoreboard at tick 22,463 (50:29, team 0 wins) and the
      next match, at belltower, both replay exactly: 576,000 seat-ticks at 0 m.
    - **Control.** The same log with seed + 1 differs from tick 1: a different bot roster, positions up to 157 m apart,
      a different final scoreboard (26:32). So the comparison can fail.
  - **Acceptance line 2: PASS.**
    - **Setup.** A solo room on the campus world gets the same 1,500 commands; each command's content depends only on
      its seq.
      - The client renders at 30, 60 and 144 fps (738, 1,490 and 3,411 frames), with ±20% frame jitter and rare
        60–200 ms hitches.
      - It makes commands with a NetClient-style accumulator, up to 8 per frame. The link delay is 2 ticks each way.
    - **Server.** Its state after each of the 1,500 commands is byte-identical at all three rates.
    - **Client.** The production `Predictor` (`packages/netcode/src/prediction.ts`) ran three ways:
      - reconciling the newest snapshot each frame, as `NetClient.update` does;
      - the same, on the online client's `surfaceWorld`;
      - seeded once and never corrected.

      In all three ways, both the first-drawn and the final prediction are byte-identical across rates for all 1,500
      seqs.
    - **Rendering.** `renderPosition` never changed the predicted state, `prevPos`, yaw or pitch: 0 violations in
      5,639 frames × 3 predictors.
    - **Prediction vs server.** Both reconciling predictors match the server exactly for 1,498 of 1,500 seqs. The
      never-corrected predictor matches it for all 1,500 seqs, in every field except the spawn-protection flag (see the
      first note). Position, velocity, health, ammo and weapon timers stay byte-exact over the 25 s.
- **Verdict: V-GAME-002 stays VERIFIED** (no score change).
  - The scope is the same as on 12-07: `packages/sim`, on the server and in the online client.
  - `/` single player still runs the old per-frame mover (V-GAME-001, OPEN; T-0008). See the V-GAME-021 re-check above.
- **Note: the client does not predict spawn protection (information).**
  - The flag is `invulnerable` (flags byte 110, bit 16, `state.ts:211`), and the match owns it.
    - `spawnSeat` (`match.ts:752`) and `startScoreboard` (`:639`) set it.
    - It clears after the `protection` time (2 s) or on the player's first shot (`:456-465`).
  - The `Predictor` steps only `stepPlayer` and `stepWeapon` (`prediction.ts:331-333`). So the client keeps the old flag
    until the next snapshot corrects it.
  - In the probe this was the only field that ever differed:
    - seqs 1–2 for the reconciling predictors, fixed by one correction;
    - every seq for the never-corrected predictor.
  - It never moves the player. A client that drew protection from its predicted state would show it up to one round trip
    too long.
- **Note: the stuck-rescue counter lives outside the player state (information; not reached in these runs).**
  - The counter is `stuckTicksByPlayer` (`player.ts:491`), a module-level WeakMap keyed by the player object. It
    triggers the 2 s rescue (`:669-677`).
  - It is not in `writePlayerState` or the snapshots. When `reconcile` reads the server state into the same object and
    replays commands (`prediction.ts:212`, `:239`), the counter is not rewound, so the replayed ticks count again.
  - So a client that is embedded in geometry may predict the rescue early and then be corrected.
  - Anything that rebuilds a player from `writePlayerState` bytes (a checkpoint restore, say) starts the counter at 0.
  - Replays from the seed rebuild it identically, which is why the runs above match.
- **Evidence on branch `agy/ft-verifier-atharv`,** under `.agyfleet/verifier-data/8782b502/`: `vgame002-probe.txt`,
  `vgame002-probe-10min.txt` and `vgame002-vitest.txt`.

### Re-check: V-DONE-008 (fourth random VERIFIED pick while dev is idle; CPU only)

- **Why this check.** At 17:15 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report. A random
  draw over the VERIFIED requirements not yet re-checked (V-DONE-008, V-GAME-005, -008) picked V-DONE-008 (decisions
  written in as fact). It was scored VERIFIED on 12-07 at `2fc31d23` from its one acceptance line, the lint.
  - Neither file has changed since: `docs/final-vision.md` last changed in `3c6fa189` (the owner decisions from the
    6 Dec review) and `tools/swarm/vision-lint.mjs` in `60069fc1`.
  - So this time I also checked the requirement text: is each of the 13 decisions in §0 written into the requirements
    as fact?
- **Acceptance line: PASS.** `node tools/swarm/vision-lint.mjs docs/final-vision.md --release` exits 0: 880
  requirements (P0 340, P1 396, P2 144), 0 DECISION NEEDED, 0 errors, and 4 human-only warnings (V-MAP-019,
  V-DONE-014, V-DONE-015, V-DONE-017). These are the 12-07 numbers.
- **Wider net** (`.agyfleet/verifier-tools/vdone008-scan.mjs`, rc 0). The lint flags only lines that match
  `/^\s*>\s*\**DECISION NEEDED/` (`vision-lint.mjs:135`, case-sensitive). The scan reads all 6,592 lines:
  - **Blockquotes** of any kind: 0.
  - **Undecided markers** in any case (TBD, TODO, FIXME, "to be decided", "owner to decide", "pending owner", HTML
    comments, "(?)", lines ending in "?"): 4 lines, all benign. Lines 11 and 96 say the owners settled every open
    question; lines 1382-1383 are the restaurant name "Triple XXX".
  - **Decisions.** For each decision, the scan looks up every fact (45 in all) in requirement and acceptance text. It
    also finds the sentences on the other side of a decision (a landmark collapse, an age question, voice chat and so
    on) and flags those that are not negated ("never", "no") or scoped ("only in Free Roam").
- **All 45 facts are stated in at least one requirement.** Examples per decision:

  | Decision | Stated as fact in | Other-side sentences |
  |---|---|---|
  | Rules | V-GAME-001, V-NET-016, V-DES-028, V-VEH-047, V-NPC-001, V-DONE-019 | 15, all scoped |
  | Destruction | V-DES-001, -004, -038, V-EXP-009, V-MAP-028, -141, V-NET-043 | 19: 3 flagged |
  | Interiors | V-INT-002, -005 (real doors), -066, V-EXP-007, V-MAP-026, V-NPC-003 | 3, all negated |
  | Weather | V-WX-017, -036, V-MODE-005, V-NET-044, V-OPS-022, V-TER-017 | none |
  | Avatars | V-ID-009, -010, -013, -014, -015, V-EXP-013, V-NET-036, V-OPS-018, -019, V-UI-029 | 24, all negated |
  | Modes and civilians | V-MODE-001 (seven modes), -037, -049, V-EXP-015, V-NPC-038, V-NET-045 | 106: 2 flagged |
  | Quest enemies | V-EXP-014, V-NPC-011, V-NPC-050 (Ironvale Security), V-MODE-042 | 9, all negated |
  | Names | V-EXP-018, V-MAP-131, V-AUD-016; 32 requirements cite `data/names.json` | 25, all negated |
  | Hosting and cost | V-OPS-001, -003, -020, -023, V-NET-063, -064, V-DONE-003 | 19, all negated |
  | Voice | V-NET-057, V-MODE-013, V-UI-016, V-DONE-018 | 10, all negated |
  | Terrain | V-TER-002, -039, V-NET-069 (2.0, server value); V-MAP-006, V-EXP-005 (backdrop) | 11: 1 flagged |
  | Verification | V-PERF-001, V-OPS-024, -025, V-DONE-007 | 1, negated |
  | Sign-off | V-DONE-017 | none |

- **I read the 6 flagged sentences by hand: all benign.**
  - Lines 2612 and 2615 (V-DES-010) and 5324 (§12.4 prose): small structures and walls collapse. The decision lets
    them break; only landmarks never collapse.
  - Line 4473 (V-NPC-070): the civilians are in its Free Roam scenario; its Sandbox scenario has bots only.
  - Line 20 is the decision table row itself, and line 625 is the V-MAP-006 heading "East of the Wabash".
- **Verdict: V-DONE-008 stays VERIFIED** (no score change).
- **Note for the owners: V-INT-043 disagrees with §9.7 (V-NPC-062 to V-NPC-066) about the Bechtel robots.** I put
  it in `QUESTIONS.md` (`swarm.mjs ask`). It is not a V-DONE-008 failure: each decision is stated as fact (V-NPC-062
  already makes the lab robots display-only in Free Roam), and §0 says a contradiction between two requirements is a
  note for the owners.

  | Point | V-INT-043 (line 2366) | §9.7 |
  |---|---|---|
  | Lab robots | six | at least 8, of 4 kinds (V-NPC-062) |
  | Hack time | 5 s | 4 s, E key (V-NPC-063) |
  | A hacked robot fights | for 120 s or until destroyed | until destroyed or the match ends (V-NPC-063) |
  | Health | 150 | by kind: rover 150, quadruped 120, turret 200, drone 40 (V-NPC-065) |
  | Respawn | 90 s after it is destroyed | 3 min (180 s) after it is taken (V-NPC-062) |
  | Free Roam | no limit, so a hacked lab robot could fight there | lab robots are display-only (V-NPC-062) |
  | Moonships in combat modes | stand at their charging spots | drive the sidewalks in every mode (V-NPC-066) |

  - Both give 8 s for a re-hack. The Free Roam row matters most, since the Modes decision says Free Roam has no
    weapons.
  - All six scoreboard rows are OPEN with no tasks, so nothing has been built on either version yet.
- **Evidence on branch `agy/ft-verifier-atharv`,** under `.agyfleet/verifier-data/8782b502/`:
  `vdone008-vision-lint.txt`, `vdone008-scan.txt` and `vdone008-scan-all.txt` (every sentence the scan matched, with
  its verdict).

### Re-check: V-GAME-008 (fifth random VERIFIED pick while dev is idle; CPU only)

- **Why this check.** At 17:39 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report. A random
  draw over the two VERIFIED requirements not yet re-checked (V-GAME-005, -008) picked V-GAME-008 (crouching). It was
  scored VERIFIED on 12-07 at `2fc31d23` through T-0004, from `vision-movement.test.ts` (21/21).
  - The requirement: crouching lowers the collision capsule from 1.8 m to 1.15 m and the eye from 1.68 m to 1.05 m,
    easing at rate 11 /s. A player under a ceiling lower than 1.8 m stays crouched until there is room to stand.
  - Its two [cpu] lines: a crouched player moves under a 1.3 m beam that blocks a standing player; releasing crouch
    under a 1.5 m ceiling keeps the player crouched, and moving clear stands them up within 0.3 s.
- **Tests.** `vision-movement.test.ts` at `8782b502`: 21/21 pass.
- **Independent probe** (`.agyfleet/verifier-tools/vgame008-probe.mjs`, rc 0). It steps the sim as the server does
  (stepPlayer + stepWeapon at 60 Hz) on a flat world with test boxes, once with the runtime `DEFAULT_TUNING` and once
  with `createVisionTuning()`. The two runs print identical results. It wraps `World.moveCapsule` to record the
  capsule height of every tick.
  - **Constants:** capsule 1.8 / 1.15 m, eye 1.68 / 1.05 m, eyeRate 11 (`player.ts:123-128`).
  - **Eye:** it matches 1.05 + 0.63·e^(−11 t) going down, and the mirror going up, to 2e-16. At 0.3 s it is 96.3 % of
    the way (1.073 m down, 1.657 m up); it is within 1 cm at 0.383 s and within 1 mm at 0.6 s.
  - **Capsule:** it switches in one tick both ways: the first crouched tick moves with 1.15 m and the first released
    tick with 1.8 m. Only the eye eases. I read "easing at rate 11 /s" as applying to the eye, which is also how the
    original does it (`audio.js:2595`, `2689-2692`).
  - **Acceptance 1: PASS.** Under a 1.3 m beam, a standing player stops at z 1.32 (beam face plus the 0.32 m radius);
    a crouched one passes. Sweeping the underside height: crouched is blocked at 1.14 m and passes from 1.15 m;
    standing is blocked up to 1.79 m and passes from 1.8 m. Three more ways also pass: walking in standing, then
    crouching against the beam; crouching 10 cm before it; and releasing crouch half-way under. In the last case the
    player stays crouched under the beam and stands at z −1.30, just past the 0.9 r clear point at −1.288.
  - **Acceptance 2: PASS.** Under the 1.5 m ceiling, released crouch holds for 2 s: crouching stays set, the capsule
    stays 1.15 m, the eye stays 1.050 m, and the player does not move. Walking out in 10 directions, the player
    stands on the tick the capsule is clear (axis, 30° and 60° exits), or 4 ticks (0.067 s) later (45° exits past a
    corner). At the end of every standing tick, the capsule's overlap with the ceiling is 0 m.
  - **Ceiling heights:** released crouch holds under 1.16, 1.3, 1.5, 1.7, 1.79 and 1.799 m. Under 1.8, 1.801 and
    1.81 m the player stands on the first tick.
  - **Edges and walls.** With the capsule over the ceiling edge by up to 3 cm, releasing crouch while still stands
    the player at once, and that tick's move pushes the capsule clear. From 3.5 cm on, the player stays crouched.
    Pressed against a full-height wall, releasing crouch stands the player at once. A jump under the ceiling is
    refused (V-GAME-007's line).
- **The other movers, by reading.**
  - The default single-player mover runs the same rule: `audio.js:2547-2564` (`F()`), with the eye eased by `j0`
    (`common.js:158`).
  - `?core=shared` uses `net/headroom.js` `headroomClear` (`local-player.js:183-186`).
  - Online prediction runs on `surfaceWorld(bake.world)` (`online.js:629`), which forwards `headroom` to the bake
    world (`local-player.js:217-219`).
- **Campus bake** (`c1ea2c885429`, 104,728 boxes). At 40,000 positions around box undersides, including the exact
  boundary cases (27,992 of them blocked), `World.headroom` (grid) agrees with a linear scan, and so does
  `headroomClear`: 0 mismatches.
- **Verdict: V-GAME-008 stays VERIFIED** (no score change).
- **Notes (none is a failure):**
  - The uncrouch test checks a square of half-width 0.9 r = 0.288 m, as the original does. Along a face this lets the
    player stand when the capsule still overlaps by up to 3.2 cm, and the same tick's move pushes them clear. At a
    corner the square reaches 0.407 m, so the player waits up to 0.087 m longer. Both stay well inside 0.3 s.
  - At a 45° exit the eye is 93.6 % of the way up 0.3 s after the capsule is clear, because the stand comes 0.067 s
    later. The test and I read "stands them up" as the stand itself (the capsule), which comes within 0.3 s in every
    direction.
  - The sim test cannot catch a player standing up too early: it only checks that the stand comes within 0.3 s of
    clear. The probe's overlap check covers that case.
  - **Rotated prisms.** `World.headroom`, `headroomClear` and `F()` all test each box by its AABB. So next to a
    rotated low slab, a crouched player can stay crouched although there is room to stand. Sampling the bake (24
    points per raised prism) found 165 such spots under 69 prisms, about 540 m² (a rough estimate; I did not check
    that the spots are reachable). Two examples:
    - x −332.2, z −857.5, on a floor at y 12.86, under a concrete slab 1.71 m up, 0.78 m outside its footprint;
    - x −1478.8, z 1280, on a floor at y −8.93, under a metal slab 1.53 m up, 0.71 m outside its footprint.
- **Evidence on branch `agy/ft-verifier-atharv`,** under `.agyfleet/verifier-data/8782b502/`: `vgame008-vitest.txt`
  and `vgame008-probe.txt`.

### Re-check: V-GAME-005 (sixth VERIFIED pick while dev is idle; on battery, CPU only)

- **Why this check.** At 18:48 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report.
  V-GAME-005 (acceleration and air control) was the last VERIFIED requirement not yet re-checked. It was scored
  VERIFIED on 12-07 at `2fc31d23` through T-0004, from `vision-movement.test.ts` (21/21).
  - The requirement: ground acceleration 34 m/s², ground deceleration 26 m/s², air acceleration 9 m/s² with 0.6 /s
    air drag, gravity 21 m/s² and terminal fall speed 40 m/s.
  - Its two [cpu] lines: from rest, sprint input reaches 6.4 m/s within 0.2 s, and releasing all input stops the
    player within 0.25 s; a player dropped from 200 m never exceeds 40 m/s downward.
- **This machine.** On battery since about 18:06 (78 % at 18:58), still High Power (`powermode 2`). agyfleet restarted
  the session at 18:48, and the new headless Chrome again came up in the background session (`lsappinfo`: session
  100001, `BackgroundOnly`; the desktop Chrome is in session 100002). It is still throttled: capped rAF 25.4 Hz,
  `timeout16` median 52.3 ms. So no fps numbers, and the session ask below stands.
- **Tests.** `vision-movement.test.ts` at `8782b502`: 21/21 pass.
- **Independent probe** (`.agyfleet/verifier-tools/vgame005-probe.mjs`, rc 0). It steps the sim as the server does
  (stepPlayer + stepWeapon at 60 Hz). Each check runs with the runtime `DEFAULT_TUNING` (`room.ts:372`,
  `prediction.ts:138`, `local-player.js:233`), with `createVisionTuning()` and with `VISION_TUNING`; all three print
  the same results.
  - **Constants:** 34 / 26 / 9 / 0.6 / 21 / 40, sprint 6.4 and primary mobility 1 in all three, and in `tuningForMode`
    for all 9 mode ids. The old `/` mover's `Nt` (`audio.js`) has the same values, the literal 0.6 for air drag and
    the same −40 clamp.
  - **Acceptance 1: PASS.** On flat ground, 152 runs per tuning: 19 yaws × 4 sprint inputs (forward, and diagonals
    with 0.5 and 0.7 strafe) × release to nothing or to the sprint button alone.
    - The sim's speed and the measured displacement both reach 6.4 m/s at tick 12 (0.2000 s) and never go over it.
      Each tick adds 34/60 m/s, to 3e-15.
    - Both reach 0 at tick 15 (0.2500 s), falling by 26/60 m/s every tick (to 3e-15), with no reversal. The player
      slides 0.735 m.
    - Releasing on the very tick 6.4 is reached also stops at tick 15.
  - **Acceptance 2: PASS.** Drops of 200 m at 3 points, and with 6.4 m/s horizontal speed, sprint held, crouch held
    and jump pressed every second tick, plus one drop of 1000 m. The downward displacement never exceeds 40.000 m/s.
    It is terminal from tick 115 (1.917 s), and the player lands at tick 358 (5.967 s), or 1558 for 1000 m.
    - Gravity is applied in two halves, and only the first is clamped (`player.ts:611-612`, `:628`). So the stored
      `vel.y` peaks at 40.175 while the movement never exceeds 40 m/s. The sim test also measures the movement.
  - **Air control** (no acceptance line; information):
    - A sprint-jump with no input in the air: 37 air ticks (0.617 s), losing 0.01 m/s per tick, so the player lands at
      6.03 m/s (94.2 %) after 3.83 m. That is a linear drag of 0.6 m/s² (see the note below).
    - Walk input after a standing jump gains 0.15 m/s per tick (9 m/s²) and reaches 3.8 m/s after 26 air ticks.
    - Sprint held in the air keeps 6.4 m/s. Backward input brings 6.25 m/s down to 0.85 m/s before landing.
- **Campus bake** (`c1ea2c885429`, 104,728 boxes). At the spawn (8, 0) and the 11 arena centres: sprint 20 ticks, then
  stop, at 8 yaws, on the server's bake `World` and on the client's `surfaceWorld` wrapper; plus a 200 m drop at each.
  - All 88 server runs and 84 client runs with no wall contact reach 6.4 at tick 12 and stop at tick 15. The 8 server
    runs that touched a wall (spawn 1, Union 4, Founders 1, Lawson 1, statue 1) also reach 6.4 at tick 12, and stop
    early, at the wall. The client runs match them, apart from Union.
  - Every 200 m drop peaks at 40 m/s and lands at tick 358, except the client at Union.
  - The client at Union (ground at −1.22) is the known V-GAME-016 wrapper gap. The player is rescued twice while
    settling and twice more while sprinting, so never reaches 6.4 m/s there, and the drop lands at tick 538 after 9
    rescues.
- **The default single-player mover, by model** (`/`: `audio.js` `N`, the same 34 / 26 approach, stepped once per
  frame with `J = min(frame dt, 0.05)`). The times are whole frames, so at some frame rates they run over by part of a
  frame:

  | fps | Reach 6.4 | Stop |
  |---|---|---|
  | 24 | 0.208 s | 0.250 s |
  | 30 | 0.200 s | 0.267 s |
  | 48 | 0.208 s | 0.250 s |
  | 50 | 0.200 s | 0.260 s |
  | 64 | 0.203 s | 0.250 s |
  | 75 | 0.200 s | 0.253 s |
  | 90 | 0.189 s | 0.256 s |
  | 20, 60, 72, 100, 120, 144, 165, 240 | 0.200 s or less | 0.250 s or less |

  The acceptance lines name the sim, and the sim passes. This matters for V-GAME-001: once T-0008's worker runs
  single-player on the sim, these times no longer depend on the frame rate.
- **Verdict: V-GAME-005 stays VERIFIED** (no score change).
- **Notes (none is a failure):**
  - **Owners, air drag unit.** The requirement says "0.6 /s air drag", which reads as an exponential rate (per
    second), and T-0004 copied it. The sim (`player.ts:571-594`) and the original (`audio.js:2606`) both slow a
    player with no air input by 0.6 m/s every second, in a straight line: a sprint-jump keeps 94.2 % of its speed.
    An exponential 0.6 /s would keep 69.1 % (4.42 m/s, 3.30 m). No acceptance line tests it. Asked in `QUESTIONS.md`.
  - **Planner, zero margin.** At 60 Hz both times are met exactly: 12 ticks = 0.2000 s and 15 ticks = 0.2500 s
    (continuous 0.188 s and 0.246 s). One more tick before input takes effect would fail both lines; the sim test
    catches that.
- **Evidence on branch `agy/ft-verifier-atharv`,** under `.agyfleet/verifier-data/8782b502/`: `vgame005-vitest.txt`,
  `vgame005-probe.txt`, `light/rafprobe-8-1849-batt.txt` and `light/lsappinfo-1849-headless.txt`.

### Fix-later re-check: hawkins grass at the entrance (on battery, functional only)

- **Why this check.** At 19:09 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report. Every
  VERIFIED requirement has now been re-checked once, so I took an open fix-later item instead.
  - The 12-07 LIGHT review of `2fc31d23` found grass at the hawkins entrance (12-07 report, "Two cosmetic issues (fix
    later)", item 2).
  - Ojas's `53324f9b` ("door aprons raise low ground at stoop-less entrances") landed after that review and is in
    `8782b502`, but nobody had looked at this entrance again.
  - Item 1, the horticulture door casing, was already confirmed still there at `8782b502` (12-07 report, "Still open
    from earlier batches").
- **This machine.** On battery (76 %), High Power. The headless browser is still throttled (13.5–16.8 fps in these
  shots), so this check is functional only, with no fps numbers.
- **Room-kit gate** (`tools/plans/check.mjs hawkins,horticulture`): rc 0, "roomkit check OK".
  - All entrances (3 at hawkins, 2 at horticulture), the flood fill and the hawkins stair core pass.
  - hawkins has 804 solids (750 at `2fc31d23`) and horticulture 634 (570).
  - The 12-07 warning "1 solid pair shares a face" is gone for both: 0 pairs now.
- **Shots** (`tools/alt-world-shots.mjs`, 1440 × 900): the check.mjs `hawkins-out` and `hawkins-door` poses, a low
  look down at the threshold, and two poses that cast vertical rays. Ready after 23–24 s, no console errors.
- **Result: the grass is still there,** as on 12-07: a green rectangle between the open door leaves, from the end of
  the paving to the metal sill. See the [shot](shots/2026-12-08-atharv-8782b502-rk-hawkins-grass-threshold.jpg).
  - Measured with vertical rays every 0.1 m. Heights are relative to the lobby's room-kit floor (y −4.495 at
    (206.1, 499.05)):
    - The hole spans x 205.2–207.0 and z 500.7–502.1. That is the door's width (1.9 m) and 1.5 m out from the
      vestibule face (z 500.6).
    - Inside it, the top surface is `campus_ground` (the grass-shaded terrain) at −0.054.
    - Around it, the module's walk (`hawkins-near`) is at +0.086, so the hole is 14 cm deep.
    - The room-kit floor starts at z 500.6.
  - The 12-07 size estimate (about 2 m × 0.5 m) was too small: the hole is 1.9 m × 1.5 m.
- **Why the aprons did not change it.** `53324f9b` raises the terrain under an apron outside each stoop-less door to
  7 cm under the floor. It does so only when the ground there is more than 13 cm below that height
  (`roomkit/index.js:330-334`).
  - Here the ground is the module's pad (`hawkins.js:58`), 5 cm under the floor (`floors[0].y` = 0.05), so the apron
    leaves it alone.
  - Where an apron does fire, it only moves the terrain, which is still drawn as grass.
- **Where the hole comes from** (a description, not a fix). In auto mode, roomkit cuts each entrance through the
  module's meshes (`roomkit/index.js:234-255`; `cutApertures`, `roomkit/auto.js:286`).
  - The cut is a box as wide as the door. It runs from 1.5 m outside the face (`n0: -1.5`) to `cut` inside (4.6 m for
    this door in `layouts/hawkins.json`), and starts 2 cm above the sill.
  - The module draws its canopy walk 0.14 m over the terrain (`hawkins.js:183-184`), which is 8.6 cm above the floor
    here. So the walk falls inside the box and is cut away, and the terrain shows through.
- **A second artifact from the same cut, inside the vestibule.** The walk's rectangle (`hawkins.js:184`, z 497.2–503)
  also covers the glass vestibule (x 203.3–208.9, z 497.2–500.6).
  - At x 204.8 and 207.4 the walk is the top surface at +0.086 all the way to z 499.8, the end of the sweep.
  - Only the 1.9 m cut strip shows the room-kit floor (0.000).
  - So the vestibule floor is the outdoor paving with an 8.6 cm deep tiled trench down the middle. See the dark side
    areas next to the tiled path in the [door shot](shots/2026-12-08-atharv-8782b502-rk-hawkins-vestibule-trench.jpg).
- **Also visible, not measured:** tufts of grass blades stand on the walk along the façade on both sides of the
  vestibule (the left and right edges of the threshold shot). The 12-07 shot shows them too.
- **Verdict: still open.** Cosmetic and render-only; not a regression (as at `2fc31d23`). The check.mjs capsule walk
  still goes in through this entrance with its feet on the floor.
- **Evidence on branch `agy/ft-verifier-atharv`,** under `.agyfleet/verifier-data/8782b502/light/`:
  `check-hawkins-horticulture.txt`, `hawkins-thr.txt` and `hawkins-thr-sweep.txt`. The poses come from
  `.agyfleet/verifier-tools/hawkins-thr-poses.mjs`.

### Scored while dev is idle: V-NET-018, world identity and collision bake (on battery, CPU only): VERIFIED

- **Why this check.** At 19:29, and again at 21:00, dev was still `8782b502`, `tasks/merged/` was empty and `perf/`
  had no report. V-NET-018 and V-NET-017 (below) are P0 and have been MERGED since 12-07, and their tasks (T-0018,
  T-0017) are done. Both acceptance lines are `[cpu]`, but no verifier had scored either requirement yet.
- **This machine.** On battery (75 % falling to 74 %), High Power. The headless browser is still throttled, which
  doesn't matter here: the bake's output is bytes, and the other checks run in Node.
- **Acceptance:** "[cpu] `pnpm net:bake` is reproducible: two runs give the same SHA-256. A protocol test with a wrong
  world id receives the world-mismatch close code."
- **I ran `pnpm net:bake` twice in `.devbuild` at `8782b502`,** at 19:32 and at 21:00. The two runs agreed on every
  line of output:
  - The Saltline build took 1.9 s. Then two headless Chrome sessions (`?bake=1&prewarm=0`) were ready in 29–32 s
    and exported identical bytes.
  - Counts: 104,728 boxes (51,470 prisms, 501,038 footprint coordinates), 33 strings, 4,569,245 terrain nodes,
    5,550,625 nav cells, 1 spawn, 11 arenas and 0 dropped. These match the committed `collision.json`.
  - Probes: all 22,500 matched the port loaded from the bake exactly (max error 0). They were 8,000 moves, 8,000
    rays, 1,500 ground heights, 1,500 line-of-sight tests, 1,000 headroom tests, 500 walks and 2,000 nav cells.
  - Each run picked the delta encoding (14,639,186 B gzipped) and printed "unchanged: … already holds this bake
    (sha256 `c1ea2c88…9769a`)". So neither run wrote a file, and `git status` stayed clean.
  - That SHA-256 is the world id of the bake Ojas committed in `8782b502`. So the four sessions in my two runs and
    Ojas's committed bake all give the same SHA-256.
  - As a cross-check, I unzipped the committed `collision.bin.gz` (to 28,736,607 B) and hashed it: `c1ea2c88…`. That
    equals the `sha256` field in `collision.json`. The server hashes the unzipped bake the same way and refuses to
    start if the two disagree (`packages/server/src/world.ts:120-124`).
- **Protocol tests (vitest): 98 of 98 passed** in `packages/server/test/http.test.ts`, `connection.test.ts` and
  `packages/shared/test/net/protocol.test.ts`. Three of them cover the wrong world id:
  - "websocket > closes a hello for another world with 4003" (`http.test.ts`) starts a real server on a port with
    world `ab…ab`. A `ws` client sends a hello with world `cd…cd`, and the server closes it with 4003
    (`WORLD_MISMATCH`).
  - "hello > closes with 4003 for another world, and accepts a hash prefix" (`connection.test.ts`) tests the same
    at the connection level, and checks that the refusal is counted under `rejected.world`.
  - The close-text test (`protocol.test.ts`) maps 4003 to "The map has been updated", with a reload
    (`protocol.ts:135`).
- **Notes for the planner.** None of these is part of the acceptance line, and none blocks the score:
  - The requirement says the bake covers "the ids of every destructible piece". The bake has no destruction data
    yet: neither `bake.ts` nor `bake-export.js` has any. That is because destruction isn't built yet (T-0060 is
    open). The V-DES work will have to add piece ids to the bake, which will change the world id.
  - The requirement calls the refusal card "Game updated — Reload". The client's card says "The map has been
    updated" and has a Reload button (`status-ui.js:362`); it appears after the page has reloaded once by itself
    within the guard window. The wording is the only difference.
  - The pure-Node bake for Linux (T-0018) is not byte-identical to the browser bake across platforms. Its task note
    reports differences of up to 1.53e-13 m on 658 roof angles. The world id comes from the browser bake, so this
    doesn't affect the check.
- **Verdict: VERIFIED.** Both parts of the line pass, T-0018 is done, and V-NET-018 depends on no other
  requirement.

### Scored while dev is idle: V-NET-017, determinism and golden traces (CPU only): stays MERGED

- **Acceptance:** "[cpu] `golden-traces --check` passes on Node, and in a headless browser build, for every recorded
  trace."
- **On Node, it passes.**
  - `node tools/net/golden-traces.mjs --check` exited with rc 0 in 1.3 s. It reported all three fixtures current:
    course (12,925 ticks), harbour (10,800) and campus (10,800).
  - vitest `packages/sim/test/saltline/determinism.test.ts`: 15 of 15 passed, none skipped. For each trace it checks
    that:
    - the fixture is well formed and was recorded from the current original code;
    - the port stays within 1e-6 m on every tick, and matches the original bit for bit;
    - the port replays identically on a freshly built world;
    - the trace exercises the movement rules.
- **In a headless browser build, no such check exists.**
  - `golden-traces.mjs` runs only in Node: it drives the original controller, compares JSON text, and has no
    browser mode.
  - The port's replay is `determinism.test.ts`, which runs only in Node vitest; `vitest.config.ts` has no browser
    project.
  - Neither `tools/net/browser-checks.mjs` nor any other tool replays a trace in a built page.
  - T-0017, the task linked to V-NET-017, fixed test flakes and the 1-ULP Linux diff. Its acceptance has no browser
    replay, and no other task names V-NET-017.
- **Coverage.** The requirement text, though not the acceptance line, lists what the traces must cover. All three are
  movement traces:
  - course: steps, stairs, ceilings, a tunnel, towers, prisms and the map bounds;
  - harbour: sea rescues and eliminations;
  - campus: the committed bake.

  Firing, lag compensation, bots, vehicles, destruction and match flow have no golden trace yet.
- **Verdict: stays MERGED.** The Node half passes, but the browser half has no tool, so the line can't pass yet.
  V-NET-016, which it depends on, is OPEN, not REGRESSED.
  - I re-scored it MERGED with a note, so the scoreboard shows the gap.
  - Suggested task for the planner: replay every recorded trace with `packages/sim` inside a Vite build in headless
    Chrome (through `tools/chrome.mjs`), and compare it bit for bit with the Node replay. One form would be
    `golden-traces --check --browser`.
  - Traces for the other systems are further work under V-NET-017.
- **Evidence for both requirements is on branch `agy/ft-verifier-atharv`,** under `.agyfleet/verifier-data/8782b502/`:
  - `vnet018-netbake-run1.txt` and `vnet018-netbake-run2.txt`;
  - `vnet018-protocol-vitest.txt` and `vnet018-protocol-vitest-verbose.txt`;
  - `vnet017-golden-check.txt`.

### Scored while dev is idle: V-NET-019, protocol versioning (CPU only): VERIFIED; three more OPEN rows checked

- **Why this check.** At 21:49 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report. A
  re-check at the same sha adds little, so I looked for OPEN rows that the existing netcode may already satisfy. 344
  OPEN rows have only `[cpu]` lines and no task. I took four P0 V-NET rows whose lines the server's tests and
  `pnpm net:abuse` seemed to cover. The planner's last handoff lists V-NET-019 for a new task.
- **This machine.** On battery (71 %), High Power. Everything here runs in Node.
- **V-NET-019 acceptance:** "[cpu] A handshake test with `PROTOCOL_VERSION + 1` is refused with the version close
  reason, and the client maps it to the reload card."
- **vitest: 105 of 105 passed** in `packages/server/test/connection.test.ts`,
  `packages/shared/test/net/protocol.test.ts` and `packages/saltline/test/net/{socket,status-ui}.test.ts`. The tests
  for this line:
  - "hello > closes with 4002 for another protocol version" (`connection.test.ts:291`): a hello with
    `protocol: PROTOCOL_VERSION + 1` is closed with 4002 (`VERSION_MISMATCH`) and counted under `rejected.protocol`.
  - "close codes > map every code to a name, a message and the next step" (`protocol.test.ts:143`): 4002 maps to "A
    new version is available", with the action `reload`.
  - "client messages" and "server messages > check the protocol version before anything else": the codec refuses a
    hello, and also a welcome, from another version.
  - On the client, "follows the close-code table" (`socket.test.ts:162`) maps 4002 to `reload`, and "reloads on a
    version or world mismatch, once per guard window" checks what follows. The page reloads itself once. If the
    reloaded page gets 4002 again, it doesn't reload or reconnect: it calls `showReloadNeeded(4002)` with "A new
    version is available" and stops the link, so it joins nothing.
  - "offerReload > shows the Reload card for a version or world mismatch" (`status-ui.test.ts:132`): the card's title
    is that message, and its buttons are Reload (primary, focused) and Back to title.
- **On a real socket,** `node tools/net/abuse.mjs --only hello-shape,hello-world` passed 2 of 2. Hellos with protocol
  999 and 0 got 4002 'protocol mismatch'. The client sends `protocol: PROTOCOL_VERSION` in its hello
  (`packages/netcode/src/client.ts:723`), and the server's welcome carries its own.
- **Notes.** The vision's card says "A new version of FolkTown is available"; the client's says "A new version is
  available". As with V-NET-018, the page reloads itself once before the card shows. Draining rooms before a deploy is
  V-NET-039 (IN_PROGRESS, T-0011), which this line doesn't cover.
- **Verdict: VERIFIED.** The one line passes, the row has no task, and V-NET-018, which it depends on, is VERIFIED.
- **`pnpm net:abuse` (`node tools/net/abuse.mjs`, two in-process servers): 30 of 30 cases passed** in 44.6 s (rc 0),
  for the three rows below. Among them: `rates` got 4007 'rate limit' after 4.2–4.8 s for command, frame, ping and
  back floods; `joins` got 429 for the 11th upgrade from one address; `sockets` got 429 for the 33rd socket; `frames`
  closed 18 bad frames with 14×1002, 1×1007 and 3×1009; `http` got /healthz 200 and /metrics 404 without the token.
- **V-NET-052 (rate limits): not scored, one gap.** The line wants `pnpm net:abuse` to flood "at 10× the frame
  limit". Its frame flood sends 4 frames every 10 ms (`abuse.mjs:1393-1404`): about 400 a second, which is 3.3×
  `FRAMES_PER_SECOND` (120, `packages/server/src/connection.ts:57`). The 33rd socket and the 11th join are refused as
  the line says, under the defaults of 32 and 10 (`config.ts:223-224`). Outside the line: frames, commands, pings and
  control messages each have a token bucket, but bytes have none, and chat and reports don't exist yet.
- **V-NET-054 (malformed input): not scored, one gap.** The 30 cases meet "all ≥ 30 cases". But nothing fuzzes a
  running server. `packages/shared/test/net/fuzz.test.ts` sends its 100,000 seeded frames through the codec only, so no
  check sees the server stay up under them or measures its tick p99 (≤ 4 ms). It also depends on V-NET-052. Outside
  the line: invalid UTF-8 text is closed with 1007 (by `ws`), a code the requirement's "1002 or 1009" doesn't list.
- **V-NET-065 (health and metrics): not scored, two gaps.** `/healthz` answers 200 without a token. But:
  - `/metrics` without a token answers 404, not 401: "hides /metrics without the right token" (`http.test.ts:224`)
    and the abuse `http` case both expect 404.
  - The snapshot has no NPC count and no anomaly flags: neither word appears in `packages/server/src/`. Anomaly flags
    are V-NET-053, which is OPEN.
- **Evidence** is on branch `agy/ft-verifier-atharv`, under `.agyfleet/verifier-data/8782b502/`:
  `vnet019-vitest-verbose.txt`, `vnet019-abuse-hello.txt` and `vnet052-054-abuse-all.txt`.

### OPEN rows checked while dev is idle: V-NET-021 and V-NET-011 (CPU only): not scored

- **Why this check.** At 22:03 dev was still `8782b502`, `tasks/merged/` was empty, `perf/` had no report and no
  question had an answer. The V-NET-019 section left V-NET-021 unchecked. V-NET-011 also has only a `[cpu]` line.
  Neither row has a task. T-0020 (in review) names V-NET-021 in its text, but none of its acceptance lines covers it.
- **This machine.** On battery (59 %), High Power. Everything here runs in Node.
- **vitest: 187 of 187 passed** (7.2 s) in `packages/netcode/test/clock.test.ts`,
  `packages/sim/test/saltline/match.test.ts`, `packages/server/test/rooms.test.ts` and
  `packages/server/test/room.test.ts`.
- **V-NET-021 acceptance:** "[cpu] A netcode unit test with 80 ms jitter keeps queue depth between 2 and 6 for 95% of
  ticks. A 300 ms command gap produces 12 repeated ticks followed by zero movement."
- **The queue as built.** The server keeps up to 32 commands per seat (`COMMAND_QUEUE_LENGTH`, `room.ts:123`). The
  client's `ServerClock` aims at clamp(2 + jitterGain·J/tick + starveBoost, 2, 6), keeping its dilation within ±3 %.
  `jitterGain` is 0 by default, so only starved snapshots raise the target: 0.5 each, up to 3, decaying 0.25 a second
  (`packages/netcode/src/clock.ts:42-50` and `:76-85`). The queue tests in `clock.test.ts` (from line 752) use ±10 ms
  of jitter, a 60 ms route change and a 400 ms stall. None uses 80 ms of jitter or counts the ticks with depth 2–6.
- **Probe** (`.agyfleet/verifier-tools/vnet021-queue-probe.mjs`). It copies the `clock.test.ts` harness to a
  temporary test. In that harness a server applies one command per tick and a client produces commands as NetClient
  does. Each setting runs 5 seeds of 120 s, and the probe counts the depth reports from 10 s on. The share of
  reports with depth 2–6:

  | One-way link | Defaults | jitterGain 1 | Fixed target 4 |
  | --- | --- | --- | --- |
  | 40 ± 80 ms | 74.9–77.4 % | 83.4–85.0 % | 84.4–85.8 % |
  | 40 ± 40 ms | 63.2–64.0 % | 95.4–96.6 % | 98.1–98.5 % |
  | 40 ± 10 ms | 94.8–96.4 % | 100 % | 100 % |

  The client steers the mean depth to its target. With the defaults that target is 2, the bottom of the window, so
  under jitter the depth is below 2 in 20–37 % of reports. At ±80 ms none of the six settings I tried reaches 95 %.
  With the defaults at ±80 ms the server starved on 265 ticks in 550 s (0.8 %).
- **The 300 ms gap.** The server doesn't repeat the last command. A seat with no queued command is held still for up
  to `STARVE_HOLD_TICKS` = 12 ticks. After that it steps empty commands, so a mid-air player falls (`room.ts:129-136`
  and `:740-750`). Two tests check this design: "a mid-air player who stops sending hangs 12 ticks at most, then
  falls" (`room.test.ts:1556`) and "late commands replay exactly after a 12-tick gap, not one more" (`:1585`). The
  code gives its reason: held, the late commands replay exactly as the client predicted them, so a short gap needs no
  correction.
- **Verdict: not scored (stays OPEN).** Neither half of the line has its test, and the server holds where the line
  says repeat. I asked the owners which they want, and whether "80 ms jitter" means ±80 ms or 80 ms peak to peak
  (`QUESTIONS.md`).
- **V-NET-011 acceptance:** "[cpu] A fast-clock server test runs 3 consecutive matches in one room and checks the
  phase order and durations to ±1 tick, then checks the room closes 60 s after the last human leaves."
- **What exists.** The default rules have a 15 s warm-up, a 600 s time limit and a 10 s scoreboard (`createMatchRules`,
  `packages/sim/src/saltline/match.ts:93-108`). Separate tests cover parts of the line:
  - "closes a room 60 s after the last person leaves, unless someone joins" (`rooms.test.ts:590`). The room is still
    there 59,999 ms after the last person leaves, and is closed and disposed 1 ms later.
  - In the sim's `match.test.ts`: "goes live after 900 ticks" (`:538`), and "on the scoreboard: …" (`:615`), which
    covers one scoreboard → warm-up turn with shortened rules (1 s, 1 s, 5 s). "Rotates through the usable arenas,
    one match each" (`:647`) runs 4 matches with 1 s phases. It checks the arena and match index, not each phase's
    length.
  - On the server, "two players finish a scored match, then the next one starts" (`room.test.ts:1381`) and the e2e
    bot test (`e2e.test.ts:229`) each play one match into the next. Both use shortened rules: no warm-up, a 0.5 s or
    3 s scoreboard, and a win on eliminations. Neither runs 3 matches or times each phase to ±1 tick.
- **Verdict: not scored (stays OPEN).** The line asks for one fast-clock server test that covers 3 matches and then
  the close.
- **Evidence** is on branch `agy/ft-verifier-atharv`, under `.agyfleet/verifier-data/8782b502/`:
  `vnet021-011-vitest-verbose.txt` and `vnet021-queue-probe.txt`.

### High Power baseline after the desktop restart (AC, healthy browser), 23:29–23:41

- **Why this run.** Atharv restarted this agyfleet session from the logged-in desktop at 23:25 and resumed me at
  23:27 (`MESSAGES.md`): AC power since about 22:31 (charging, 71 % at 23:43) and High Power (`powermode 2`). dev
  was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report. So the next job was the High Power
  baseline promised under "Gaps and owner asks": until now, this sha's only fps numbers were taken in Low Power Mode.
- **The browser is healthy again.** The headless Chrome now runs in the desktop session (`lsappinfo`: `sess=100002`;
  at 18:49 it was `sess=100001`). Both times it registers as `type="BackgroundOnly"`, so the session made the
  difference, not the type. `rafprobe.mjs`:

  | rafprobe | 16:31 and 18:49 (background session) | 23:28 (desktop session) |
  | --- | --- | --- |
  | empty rAF, capped | 23.5–25.4 Hz, worst frame 67–100 ms | 60 Hz, worst frame 16.8 ms |
  | 16 ms timeouts, median (p90) | 41.7–52.3 ms (76–78 ms) | 17.0 ms (17.1 ms) |
  | rAF with a WebGL clear, capped | 21.7–24.5 Hz | 60 Hz |
  | JS loop of 10⁸ steps | 711–713 ms | 391 ms |
  | empty rAF, uncapped | 12.9–13.0 Hz | 57.7 Hz |

  Plain JS also ran 1.8× slower in the background session, so the scheduler held the processes back, not only the
  timers.
- **Before the run:** GPU 0–24 % and load average 1.4–1.7 (the owner's GPU job had finished).
- **Run:** `.agyfleet/verifier-tools/baseline-chain.sh 8782b502`, 23:29:37–23:41:08, rc 0, on the same `.devbuild`
  build as the 12-07 runs. It runs verify:gpu (`--no-build`), then `alt-world-shots.mjs` (1×) and `arena-perf.mjs`
  (CPU 2×) at q=medium, 1440×900, then the cold trace at 2.4 Mbit/s + 30 ms. Same tools and settings as both 12-07
  baselines.

| Measure | `2fc31d23` automatic (12-07, AC) | `8782b502` Low Power (12-07, AC) | `8782b502` High Power |
| --- | --- | --- | --- |
| verify:gpu | PASS, 157 s | PASS, 183 s | **PASS, 158 s** |
| bench-shooter / bench-walk fps | 76.5 / 81 | 54.9 / 57.1 | **77.9 / 82** |
| arena 1×, 14 poses | 59.9–60.2 fps | 59.9–60.2 fps | **59.9–60.2 fps** |
| arena ready, no throttle (1× / CPU 2× run) | 7.0 / 6.7 s | 9.2 / 9.1 s | **6.6 / 6.6 s** |
| arena CPU 2×, mean of 14 poses (lowest) | 47.4 (krach 37.0) | 39.0 (krach 29.5) | **48.9 (krach 39.0)** |
| cold visit: ready | 36.0 s | 41.0 s | **36.7 s** |
| cold visit: MB before ready | 8.46 | 9.27 | **8.65** |
| cold visit: all requests / MB | 762 / 64.50 | 757 / 64.18 | **757 / 64.18** |

- **verify:gpu:** every scenario booted, with 0 console errors and 0 failed hotspot modules; 88 interiors have boxes.
  Terrain bell −0.19, slayter 25.64; sun 6.50 `#ffecd1`; 5 probes; the shooter spawns on the ground (−3.6 / −3.6).
  The benches drew 829 / 2.35 M (shooter) and 910 / 2.63 M (walk) calls / tris, a little more than at `2fc31d23`
  (811 / 2.32 M and 902 / 2.62 M), so the higher fps is not from drawing less.
- **Arena CPU 2×** (`arena-perf.mjs`; the first two columns are from the 12-07 report):

  | Pose | `2fc31d23` automatic | `8782b502` Low Power | `8782b502` High Power | Δ against `2fc31d23` automatic |
  | --- | --- | --- | --- | --- |
  | belltower-n | 46.2 | 38.9 | 49.1 | +6.3 % |
  | belltower-s | 40.2 | 32.5 | 41.9 | +4.2 % |
  | belltower-e | 46.3 | 37.7 | 47.4 | +2.4 % |
  | belltower-w | 40.9 | 32.6 | 42.3 | +3.4 % |
  | union | 54.2 | 45.0 | 54.4 | +0.4 % |
  | founders | 43.2 | 33.8 | 42.9 | −0.7 % |
  | lawson | 43.5 | 35.9 | 45.6 | +4.8 % |
  | honors | 40.1 | 31.3 | 41.5 | +3.5 % |
  | krach | 37.0 | 29.5 | 39.0 | +5.4 % |
  | stadium | 60.0 | 54.3 | 60.0 | 0.0 % |
  | cary | 59.4 | 48.7 | 60.0 | +1.0 % |
  | slayter | 51.9 | 44.4 | 55.5 | +6.9 % |
  | statue | 48.4 | 40.6 | 51.0 | +5.4 % |
  | third-west | 51.7 | 40.7 | 53.5 | +3.5 % |
  | **mean** | **47.4** | **39.0** | **48.9** | **+3.2 %** |

  No frame took over 50 ms (the worst was 33.5 ms; in Low Power krach and honors had two each). 0 console errors.
  The draw calls at a pose vary between runs of the same build (here belltower-s 983 → 1223 and stadium 397 → 516
  against the Low Power run; between the two `2fc31d23` runs on 12-07, belltower-s went 1225 → 982). They depend on
  what has streamed in when each pose is sampled, so I compare fps only.
- **Cold visit** (`tools/load/trace.mjs` at 2.4 Mbit/s + 30 ms, then `tools/load/report.mjs`):
  - Ready after 36.7 s (levelReadyAt 36,532 ms, of which the level build took 32,642 ms). First frame at 36.6 s.
    Every request had finished by 232.9 s. No request errors.
  - Before ready: 323 requests, 8.65 MB (js: 307 files, 4.41 MB; models/data: 6 files, 4.09 MB). At ready 215
    requests are still in flight (48.62 MB in the end, 206 of them images).
  - Boot stages: `terrain` (network-bound) 13,429 ms against 13,413 ms at `2fc31d23`; `hotspots` (CPU-bound) 14,430 ms
    against 13,695 ms at `2fc31d23` and 17,033 ms in Low Power. That is +5 % for 13 more interiors (75 → 88).
  - Against `2fc31d23` (+0.7 s, +0.19 MB): the 0.19 MB is the module growth the 12-07 report found (js 4.22 → 4.41
    MB). `/campus/ctx/veg.bin` again finishes after ready (34.3 → 39.7 s), as at `2fc31d23`.
- **Shots.** I looked at the shooter HUD, the bell tower walk and the ARMS atrium from this run. They render as in
  the 12-07 `8782b502` shots, so I add none.
- **Verdict: no regression.** Against `2fc31d23` in automatic mode, the closest like-for-like numbers: bench +1.8 % and
  +1.2 %, arena CPU 2× +3.2 % (founders, −0.7 %, is the only pose that drops), cold ready +0.7 s. Against `8782b502`
  in Low Power: bench +42 % and +44 %, arena CPU 2× +25.3 %. On this Mac, High Power on AC performs like automatic
  mode, so the 12-07 drop was all Low Power Mode, as the A/B control there showed.
- **New reference for later dev shas** (High Power, AC, this report): bench 77.9 / 82 fps, arena CPU 2× mean 48.9,
  arena ready 6.6 s, cold ready 36.7 s with 8.65 MB before ready. I'll compare later shas only against numbers taken
  in the same mode.
- **Evidence** is on branch `agy/ft-verifier-atharv`, under `.agyfleet/verifier-data/8782b502/`: `hp/` (verify:gpu
  log and report, arena logs and JSON, the trace JSON and its report, the chain log),
  `light/rafprobe-9-2328-ac-aqua.txt` and `light/lsappinfo-2328-headless-aqua.txt`.

### Re-run at default limits on the healthy browser: smokes and rk-walk, 23:54–23:56

- **Why this run.** On the slow 12-08 browser, the plain Saltline smokes and the 3 s capsule walk of the B9 +
  covMerged LIGHT review failed on time only. They passed only with relaxed limits (12-07 report, "Re-run 12-08").
  With the browser healthy again, I re-ran them at the default limits on the same `.devbuild` build of `8782b502`
  (AC, High Power, load average 0.9 at the start). dev, `tasks/merged/` and `perf/` had not changed.
- **rafprobe first:** empty rAF capped 60 Hz (worst frame 16.8 ms), 16 ms timeouts median 18.0 ms (p90 18.1 ms),
  WebGL clear 60 Hz, JS loop of 10⁸ steps 388.8 ms, empty rAF uncapped 55.9 Hz. That matches the 23:28 probe, so
  the browser was still healthy.
- **Results** at the default limits (`READY_MS` 20000 for the smokes, a 3 s hold for the walk):

  | Check | 12-07, on battery | 12-08 slow, default | 12-08 slow, relaxed | 12-08 23:55, default |
  | --- | --- | --- | --- | --- |
  | smoke cov-stadium-health | rc 0, about 14.6 s | 20.5 s, over the limit | 23.0 s | **rc 0, 9.9 s** |
  | smoke world-univ-church | rc 0, about 14.6 s | 34.5 s, over the limit | 23.1 s | **rc 0, 10.0 s** |
  | rk-walk cov-heine | 11.70 m in 3 s | 6.97 m in 3 s, short | 11.82 m in 5 s | **11.71 m in 3 s, PASS** |

  - Both smokes: no fatal error, 0 console errors, 370 and 362 frames after deploy.
  - rk-walk: ready after 6.1 s. 11.71 m along the walk axis in 3000 ms is the `?walk=1` mover's full 3.9 m/s. It
    ended 3.15 m past the lobby point, 0.00 m off-axis, feet dy 0.17 m, with 0 console errors. At 60 fps the
    frame-step cap (see the V-GAME-021 re-check) does not slow the walk.
- **Shots** (`.devbuild/tools/shots/ftv-rk-8782b502/`, gitignored): the cov-stadium-health HUD view, the
  world-univ-church portico and the cov-heine walk end (rooms and doors) render normally. I add none.
- **Verdict.** The 12-08 time failures came from the slow session, not from code. At the default limits both smokes
  and the walk pass, faster than on 12-07 (which ran on battery). So the B9 + covMerged LIGHT PASS stands at the
  default limits. No regression.
- **Evidence** is on branch `agy/ft-verifier-atharv`, under `.agyfleet/verifier-data/8782b502/light/`:
  `rafprobe-10-hp-default.txt`, `smoke-hp-cov-stadium-health.txt`, `smoke-hp-world-univ-church.txt` and
  `walk-hp.txt`.

### Requirements

- **V-NET-018 → VERIFIED** and **V-NET-019 (OPEN) → VERIFIED** (see above). That makes 10 VERIFIED requirements:
  V-DONE-008, V-GAME-002, V-GAME-005, V-GAME-007, V-GAME-008, V-GAME-016, V-GAME-020, V-GAME-021, V-NET-018 and
  V-NET-019.
- **Checked, not scored (OPEN):** V-NET-052, V-NET-054 and V-NET-065 (see the V-NET-019 section), and V-NET-021
  and V-NET-011 (see their section). Each has a gap in its line.
- **V-NET-017 stays MERGED.** I re-scored it MERGED with a note: the Node half passes, but nothing runs the traces in
  a headless browser build.
- **Waiting for the M1:** none. **Awaiting owner play-test:** the [human] line of V-DONE-002.
- The High Power baseline and the default-limit re-run change no score. The baseline gives the fps reference for
  later shas.

### Regressions

None. dev has not changed, the CPU checks above match the 12-07 numbers, the collision bake still reproduces the
committed world id, and the hawkins entrance looks as it did at `2fc31d23`. The High Power baseline matches or beats
`2fc31d23` in automatic mode on the bench and arena means (founders, the one arena pose that drops, is 0.7 % lower).
Its cold visit is 0.7 s (2 %) slower, with 13 more interiors. At the default limits the smokes and rk-walk pass
again (see their re-run).

### Gaps and owner asks (as in the 12-07 report's `8782b502` section, plus vision-text and movement notes)

- **P0, still open:** the V-GAME-016 client wrappers in `net/local-player.js:162-221` drop `terrain`, `groundY` and
  `groundHeight`.
- **Owner (Atharv), session:** done, thanks: restarted from the desktop at 23:25, and the browser is healthy (see
  the High Power baseline). After a reboot, the watchdog's `@reboot` restart puts the session in the background
  session again, so it then needs the same restart from the desktop.
- **Owner (Atharv), power:** done: High Power since between 15:43 and 16:30 (`powermode 2`). The `8782b502` baseline
  is re-taken in High Power (see its section), and I compare fps only against numbers from the same mode.
- **Owners, V-GAME-021 text:** the "10 m deals about 39" example (see above).
- **Owners, V-INT-043 vs §9.7 (V-NPC-062 to V-NPC-066):** the Bechtel robots differ in count, hack time, fight time,
  health, respawn, Free Roam scope and Moonship behaviour (see the V-DONE-008 re-check; asked in `QUESTIONS.md`).
- **Planner, V-WPN-018/022/026:** per-weapon head and upper-chest multipliers and falloff are needed in the sim's
  `resolveAttack` (`hitscan.ts:158`), not only in T-0009's client data (see the V-GAME-020 re-check).
- **Planner, V-GAME-008 (info):** the uncrouch test treats rotated prisms as their AABB, so a crouched player can stay
  crouched near a rotated low slab with room to stand (about 540 m² sampled on the bake; see the V-GAME-008 re-check).
  A fix would change `World.headroom` and `net/headroom.js` together, since the bake tool compares the two.
- **Owners, V-GAME-005 text:** "0.6 /s air drag" versus the 0.6 m/s² linear drag in the sim and the original (see
  the V-GAME-005 re-check; asked in `QUESTIONS.md`).
- **Planner, V-GAME-005 (info):** both acceptance times are met with no margin at 60 Hz, and the `/` mover runs over
  them at some frame rates (see the V-GAME-005 re-check).
- **Planner, hawkins entrance (cosmetic, fix later):** roomkit's entrance cut removes the module's raised walk for
  1.5 m outside the main door (grass shows) and down the middle of the vestibule (a tiled trench). See the hawkins
  re-check.
- **Planner, V-NET-017 (P0):** no tool replays the golden traces in a headless browser build, so the acceptance line
  can't pass. The three traces also cover movement only. See the V-NET-017 section.
- **Planner, V-NET-018 (info):** the bake has no destructible-piece ids yet. The V-DES tasks should add them, which
  will change the world id. See the V-NET-018 section.
- **Planner, V-NET-019:** VERIFIED from the existing tests, so it needs no task. Your handoff lists V-NET-021 and
  V-NET-023 with it. V-NET-021 is checked (see below). V-NET-023 is not checked yet.
- **Planner, V-NET-052 (P0, small):** make `net:abuse`'s frame flood at least 10× `FRAMES_PER_SECOND` (12 or more
  frames per 10 ms), and keep the 4007 check. Optional: a byte bucket per socket, as the requirement says.
- **Planner, V-NET-054 (P0):** add a server fuzz run, in `abuse.mjs` or a server test: 100,000 random frames
  against a running server, then `/healthz` 200 and `ticks.p99Ms` ≤ 4 ms from `/metrics`.
- **Planner, V-NET-065 (P0):** `/metrics` without a token must answer 401, not 404 (`server.ts`; `http.test.ts:224`
  and the abuse `http` case expect 404). The snapshot needs an NPC count (0 until NPCs exist) and anomaly flags
  (V-NET-053), and the test must check every listed metric.
- **Owners, V-NET-021:** during a short gap, should the server hold the player or repeat the last command? And does
  "80 ms jitter" mean ±80 ms or 80 ms peak to peak? See the V-NET-021 section; asked in `QUESTIONS.md`.
- **Planner, V-NET-021 (P0):** wait for the owners' answer before changing the server's hold. Either way the row
  needs the unit test its line names. With the defaults, that test fails at ±40 ms of jitter or more (see the table).
  To pass, the client's target would have to rise with jitter (jitterGain 1 passes at ±40 ms) or sit higher.
- **Planner, V-NET-011 (P0, small):** add one server test (`room.test.ts` or `rooms.test.ts`) at the default rules.
  Step one room fast through 3 matches and check the order warm-up → live → scoreboard → warm-up. Check each phase
  change to ±1 tick: 900 ticks of warm-up, 36,000 ticks of a match that times out (600 s, FFA or TDM per §8) and 600
  ticks of scoreboard. Then check that the room closes 60 s after the last person leaves.
