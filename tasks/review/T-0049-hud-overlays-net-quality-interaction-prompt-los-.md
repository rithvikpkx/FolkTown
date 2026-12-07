---
id: T-0049
title: HUD overlays: net quality, interaction prompt, LOS nameplates, kill feed, scoreboard and timers
priority: P0
size: M
vision: [V-UI-020, V-UI-023, V-UI-024, V-UI-028, V-UI-029, V-UI-030]
needs_gpu: false
touches: [packages/saltline/src/ui/hud-overlays.js, packages/saltline/src/ui/hud-overlays.test.ts]
depends: []
owner: ft-worker-2
claimed_at: 2026-12-07T13:31:37Z
heartbeat: 2026-12-07T13:31:37Z
attempts: 0
branch: task/T-0049-hud-overlays
sha: 99ffcb524c066655bc7d49b10bfdc82e5d01634d
created_by: ft-planner
created_at: 2026-12-07T12:32:23Z
---

# T-0049 · HUD overlays: net quality, interaction prompt, LOS nameplates, kill feed, scoreboard and timers

## What to build

Build the FolkTown online connection-quality indicator (`V-UI-020`), nearest-only binding-aware interaction prompt (`V-UI-023`), LOS-gated teammate/opponent nameplates (`V-UI-024`), 5-entry 5 s kill feed (`V-UI-028`), 16-player Tab scoreboard (`V-UI-029`), and rule-driven match phase banners/timers (`V-UI-030`) in `packages/saltline/src/ui/hud-overlays.js` and `packages/saltline/src/ui/hud-overlays.test.ts`.

**Guardrail:** Stay strictly inside `packages/saltline/src/ui/hud-overlays.js` and `packages/saltline/src/ui/hud-overlays.test.ts` — do **not** edit `packages/saltline/src/game/hud.js` (`T-0029`), `controls.js` (`T-0031`), `settings.js` (`T-0043`), `look-and-prompts.js` (`T-0047`), or `boot-and-title.js` (`T-0048`).

1. **Connection quality indicator & 6 s reconnect banner (`V-UI-020`)**:
   - Export `createConnectionQualityHud(doc)` updating from `{ isOnline, rttMs, lossPct, snapshotGapMs, silenceMs, reconnectAttempt, f3Open }`:
     - In single-player (`isOnline: false`), hides both icon and banner.
     - In online play, shows the warning icon next to the minimap strictly when `rttMs > 250 || lossPct > 5 || snapshotGapMs > 250` (and hides it at or below all three thresholds).
     - Hovering the icon or opening `F3` (`f3Open: true`) exposes the exact numeric readout (`RTT`, `loss %`, `snapshot gap ms`).
     - When `silenceMs >= 6000` (`6 s` without server data), replaces/hides the icon and displays the centred `"Connection lost — reconnecting"` banner with `reconnectAttempt` counter (`V-UI-020`).

2. **Nearest-only interaction prompt with live binding glyph (`V-UI-023`)**:
   - Export `createInteractionPromptHud(doc, { getBindingGlyph })`:
     - Evaluates usable candidates (`door`, `vehicle`, `pickup`, `dining_boost`, `ladder`, `revive`, etc.) within interaction reach: displays **only the single nearest** usable candidate's prompt in the form `"[<glyph>] <Action>"` (e.g. `"[E] Open door"`, updating automatically to `"[F] Open door"` after a key remap via `getBindingGlyph('interact')`).
     - Clears/hides the prompt within `<= 100 ms` (`0`–`100 ms` fade/hide) of leaving range (`V-UI-023`).

3. **Teammate (120 m) & LOS-gated opponent (40 m) nameplates (`V-UI-024`)**:
   - Export `evaluateNameplateVisibility(viewer, target)` and `updateNameplatesDom(doc, viewer, players)`:
     - Teammates (`viewer.team >= 0 && viewer.team === target.team`): visible when `distanceM <= 120`, rendering display name, team colour (`Old Gold` / `Black`), and health bar; hidden beyond `120 m`.
     - Opponents: visible **only** when `target.hasDirectLineOfSight === true && distanceM <= 40` — **never** shown when occluded (`hasDirectLineOfSight === false`, e.g. behind a wall at `30 m`) and never shown beyond `40 m` even in clear sight (`50 m` in sight -> hidden) (`V-UI-024`).

4. **5-entry, 5 s kill feed with tags & local-player highlight (`V-UI-028`)**:
   - Export `createKillFeedHud(doc, { localPlayerId })`:
     - Formats entries as `"<killer> · <weapon> · <victim>"` with team-colour classes on names, tags for `HEADSHOT`, `wallbang`, `vehicle`, and `destruction` kills, and highlight class (`data-local-highlight="true"` / `.ft-killfeed-local`) whenever `killerId === localPlayerId || victimId === localPlayerId`.
     - Caps visible entries at **at most `5`** (pushing 7 events keeps only the latest 5) and expires each entry after **`5,000 ms` (`5 s`)** (`V-UI-028`).

5. **16-player Tab scoreboard with BOT tag & online-only Mute/Report (`V-UI-029`)**:
   - Export `createScoreboardHud(doc, { isOnline, onMute, onReport })`:
     - Holding `Tab` opens the scoreboard synchronously in the same frame (`setOpen(true)`).
     - Renders columns for `name`, `avatar` thumbnail, `team`, `kills`, `deaths`, `assists`, `score`, `ping`, plus an explicit `BOT` badge/tag when `row.isBot === true`.
     - Sorts rows descending by `score` (with deterministic tie-break by kills/id) and computes/renders team totals (`Old Gold` vs `Black`) in team modes.
     - Renders per-row `Mute` and `Report` action buttons **when and only when `isOnline === true`** (omitted/hidden in single-player) (`V-UI-029`).

6. **Rule-driven match phase banners & timers (`V-UI-030`)**:
   - Export `createMatchPhaseHud(doc)` driven strictly by active `matchRules` (`{ warmupSeconds, matchSeconds, respawnSeconds, spawnProtectionSeconds }`) + live match state (`phase`, `remainingSeconds`, `scoreRace`, `deadRemainingSeconds`, `protectionRemainingSeconds`):
     - Warm-up banner & countdown reading `matchRules.warmupSeconds`
     - Active play score-race bar & match clock, plus final-`30 s` alert when `remainingSeconds <= 30`
     - Post-death respawn countdown reading `matchRules.respawnSeconds` and active spawn-protection indicator reading `matchRules.spawnProtectionSeconds` — zero hard-coded `3 s` / `2 s` / `15 s` constants (`V-UI-030`).

## Read first

- `docs/final-vision.md` §13.4–13.5 (`V-UI-020`, `V-UI-023`, `V-UI-024`, `V-UI-028`, `V-UI-029`, `V-UI-030`, lines 5776–5851)

## Acceptance

- [cpu] Unit test feeds synthetic network stats into `createConnectionQualityHud` and confirms the icon shows/hides at exact thresholds (`RTT > 250 ms`, `loss > 5%`, `gap > 250 ms`), hover/`F3` shows numbers, and `6 s` of silence swaps to the `"Connection lost — reconnecting"` banner (`V-UI-020`).
- [cpu] Unit test places a door and a pickup at different distances, confirms only the nearer prompt renders with the current remapped binding glyph (`"[F] Open door"`), and confirms leaving range hides it within `<= 100 ms` (`V-UI-023`).
- [cpu] Unit test checks nameplate visibility for a teammate at `100 m` (shown) and `130 m` (hidden), and for an opponent at `30 m` in sight (shown), `30 m` occluded (hidden), and `50 m` in sight (hidden) (`V-UI-024`).
- [cpu] Unit test pushes `7` kill events into `createKillFeedHud` and confirms only the latest `5` show, entries expire after `5 s`, tags (`HEADSHOT`, `wallbang`, `vehicle`, `destruction`) render, and local-player entries carry the highlight class (`V-UI-028`).
- [cpu] DOM test with `16` players (humans + bots) confirms all columns, `BOT` tag, descending `score` sort order, team totals, and `Mute`/`Report` actions present online only (`V-UI-029`).
- [cpu] Unit test runs a match with non-default rules (`respawnSeconds: 5`, `spawnProtectionSeconds: 3`, `warmupSeconds: 20`) and confirms every banner/timer displays those exact rule-driven durations (`V-UI-030`).
- [cpu] `pnpm test`, `pnpm -r typecheck`, and `pnpm verify:cpu` pass.

## Out of scope

- Editing `packages/saltline/src/game/hud.js` (`T-0029`) or GPU 1280×800 / 2560×1600 layout screenshots (`V-UI-019`).

## Notes / handoff
- 2026-12-07T13:31:37Z ft-worker-2: claimed
- 2026-12-07T13:40:32Z ft-worker-2: Implemented connection quality HUD + 6s reconnect banner (V-UI-020), nearest-only binding-glyph interaction prompt with <=100ms hide (V-UI-023), 120m teammate & 40m LOS-gated opponent nameplates (V-UI-024), 5-entry 5s kill feed with tags and local-player highlight (V-UI-028), 16-player Tab scoreboard with BOT tag and online-only Mute/Report (V-UI-029), and match-rules-driven phase banners/timers (V-UI-030) in packages/saltline/src/ui/hud-overlays.js + hud-overlays.test.ts (6/6). Verified Biome, workspace typecheck, Vitest, and cpu-check (22/22).
- 2026-12-07T13:40:35Z ft-worker-2: ready for merge: task/T-0049-hud-overlays @ 99ffcb524c066655bc7d49b10bfdc82e5d01634d
