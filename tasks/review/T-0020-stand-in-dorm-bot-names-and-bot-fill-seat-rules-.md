---
id: T-0020
title: Stand-in dorm bot names and bot-fill seat rules on server
priority: P0
size: S
vision: [V-NET-003, V-NET-008, V-NET-010, V-NET-015, V-NET-034, V-EXP-018]
needs_gpu: false
touches: [packages/server/src/bots.ts, packages/server/test/bots.test.ts]
depends: []
owner: ft-worker-1
claimed_at: 2026-12-07T08:56:25Z
heartbeat: 2026-12-07T09:10:42Z
attempts: 0
branch: task/T-0020-stand-in-dorm-bot-names-and-seat-rules
sha: ee9d54a7bc6863a2da1dee0a76ec2cfb08060cff
created_by: ft-planner
created_at: 2026-12-07T05:48:24Z
---

# T-0020 · Stand-in dorm bot names and bot-fill seat rules on server

## What to build

Replace the real Purdue hall names in `packages/server/src/bots.ts` with the stand-in residence-hall names from `data/names.json`, and add comprehensive `[cpu]` acceptance tests in `packages/server/test/bots.test.ts` covering `V-NET-008` (plus pure unit verification of the already-built `V-NET-003`, `V-NET-010`, `V-NET-015`, `V-NET-021`, `V-NET-034` rules so verifiers have explicit `[cpu]` evidence for each):

1. **Stand-in residence-hall bot names (`packages/server/src/bots.ts`, `V-NET-008`, `V-EXP-018`)**:
   - Currently `BOT_NAMES` in `packages/server/src/bots.ts:36–53` uses real Purdue names (`'Hovde'`, `'Krannert'`, `'Stewart'`, `'Elliott'`, `'Armstrong'`, `'Earhart'`, `'Grissom'`, `'Cary'`, `'Wiley'`, `'Hillenbrand'`, `'Owen'`, `'Shreve'`, `'Tarkington'`, `'Windsor'`, `'Meredith'`, `'Harrison'`).
   - Replace `BOT_NAMES` with the 16+ short stand-in `folk` residence-hall names from `data/names.json` (`kind === "dorm"`, e.g. `'Carry'`, `'Airhart'`, `'Harris'`, `'Hawk'`, `'Hill'`, `'Laurel'`, `'McCutch'`, `'Merriweather'`, `'Owens'`, `'Shrieve'`, `'Tarkton'`, `'Wily'`, `'Windham'`, `'Frida'`, `'Winnie'`, `'Gryphon'`, `'Fuller'`, `'Shelley'`, `'Dewey'`) — every entry must correspond to a `folk` dorm name in `data/names.json` (either exact `folk` name ≤ 16 chars or its distinctive hall stem verified against `data/names.json` — note `V-NET-008` acceptance line: *"A data test confirms every bot name is a `folk` dorm name in `data/names.json` and none equals a differing `real` name"*, and names must be `2–16` chars for `checkName`! Look at `data/names.json` `kind === "dorm"` entries whose `folk` field is `<= 16` chars, e.g. `"Airhart Hall"`, `"Harris Hall"`, `"Hawk Hall"`, `"Hill Hall"`, `"Owens Hall"`, `"Shrieve Hall"`, `"Tarkton Hall"`, `"Wily Hall"`, `"Windham Halls"`, `"McCutch Hall"`, `"Fuller House"`, `"Shelley Hall"`, `"Dewey Hall"`, `"Carry Quad East"`, `"Carry Quad West"`, `"Carry Quad South"` — OR check exact length ≤ 16 chars so `BOT_NAMES` entries are literally exact `entry.folk` strings from `data/names.json` with `kind === 'dorm'` and `entry.folk.length <= 16` AND `entry.folk !== entry.real`! That satisfies **both** `checkName` (`2..16` chars) AND literal membership in `data/names.json` `folk` dorm names!).
   - Verify TDM bot team-balancing (`bots balance whichever team is short`, `V-NET-008` & `V-NET-010`) and immediate 1-tick bot departure when a human joins at target (`V-NET-008`).
2. **Acceptance tests (`packages/server/test/bots.test.ts`)**:
   - Update any existing test assertions in `bots.test.ts` that hard-coded old `BOT_NAMES`.
   - **`V-NET-008`**:
     - With bot target `8`: `1` human → `7` bots; `8` humans → `0` bots; `12` humans → `0` bots; when 1 of 8 humans leaves, `1` bot is added within `1 s`; when a human joins at target, the newest bot leaves within `1` tick.
     - Data check: reads `data/names.json` and asserts every name in `BOT_NAMES` is a `folk` dorm name (`kind === 'dorm'`) in `data/names.json`, passes `checkName`, and none equals a differing `real` name.
   - Also include explicit, fast deterministic `[cpu]` acceptance assertions in `bots.test.ts` (calling existing server/shared modules without editing files outside `touches`!) for:
     - **`V-NET-003`**: 100,000 generated room codes use only the 31-char alphabet `23456789ABCDEFGHJKMNPQRSTUVWXYZ` with zero live-room collisions; `'  k7m2qx '` normalizes/joins `'K7M2QX'`; unknown code returns `CloseCode.ROOM_NOT_FOUND` (`4005`).
     - **`V-NET-010`**: joining 1..16 humans one by one keeps `|Old Gold - Black| <= 1`, and friendly-fire between teammates deals `0` damage.
     - **`V-NET-015`**: 60 s (`3,600`-tick fast-stepped) room run with 16 seats produces `3,600 ± 1` ticks and `1,800 ± 1` snapshots (`30 Hz` on even ticks).
     - **`V-NET-034`**: `encodeCommands` frame sizes are `18 B` (`n = 1`) and `102 B` (`n = 8`), and a simulated `5%` packet-loss stream loses zero commands at the server.

## Read first

- `docs/final-vision.md` §12.1–§12.4 (`V-NET-003`, `V-NET-008`, `V-NET-010`, `V-NET-015`, `V-NET-034`)
- `packages/server/src/bots.ts` and `packages/server/test/bots.test.ts`
- `data/names.json` (`kind === "dorm"`)

## Acceptance

- [cpu] Every name in `BOT_NAMES` is an exact `folk` dorm name (`<= 16` chars) in `data/names.json` and none equals a differing `real` name (`V-NET-008`, `V-EXP-018`).
- [cpu] Server tests in `packages/server/test/bots.test.ts` pass every `[cpu]` acceptance check of `V-NET-008`, `V-NET-003`, `V-NET-010`, `V-NET-015`, and `V-NET-034`.
- [cpu] `pnpm test`, `pnpm -r typecheck`, and `pnpm verify:cpu` pass.

## Out of scope

- Editing `packages/server/src/room.ts`, `config.ts`, `statefile.ts`, or `runtime.ts` (owned by other open tasks).

## Notes / handoff
- 2026-12-07T08:56:25Z ft-worker-1: claimed
- 2026-12-07T09:17:25Z ft-worker-1: Replaced BOT_NAMES in packages/server/src/bots.ts with the 16 exact <=16-char folk dorm names from data/names.json (kind==='dorm'), added TDM short-team rebalancing in RoomBots.fill(), and added [cpu] acceptance tests in packages/server/test/bots.test.ts for V-NET-008, V-EXP-018, V-NET-003, V-NET-010, V-NET-015, and V-NET-034. Verified pnpm -r typecheck, @folktown/server vitest (13/13 files, 364/364 tests PASS), and cpu-check (28/28 PASS).
- 2026-12-07T09:17:28Z ft-worker-1: ready for merge: task/T-0020-stand-in-dorm-bot-names-and-seat-rules @ ee9d54a7bc6863a2da1dee0a76ec2cfb08060cff
- 2026-12-07T09:25:05Z ft-integrator: verified on local integrate @ 6fd3328a over origin/dev f00424de (world d828b6a6): biome, typecheck, server + netcode suites (20/20 files incl. bots.test.ts + e2e.test.ts), saltline build, compliance-scan ok; staged for Swarm batch 3 push to dev (>= 04:58:00 EST per 2h deploy budget)
