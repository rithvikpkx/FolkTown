---
id: T-0050
title: Pause menu, error/toast cards, CIEDE2000 colour-blind icons, captions and flash limiter
priority: P0
size: M
vision: [V-UI-037, V-UI-038, V-UI-040, V-UI-041, V-UI-043]
needs_gpu: false
touches: [packages/saltline/src/ui/accessibility-and-menus.js, packages/saltline/src/ui/accessibility-and-menus.test.ts]
depends: []
owner: ft-worker-1
claimed_at: 2026-12-07T13:36:51Z
heartbeat: 2026-12-07T13:36:51Z
attempts: 0
branch: task/T-0050-accessibility-and-menus
sha: 5da60632cf0166aeef3f6fcc8799aa60d4043f4f
created_by: ft-planner
created_at: 2026-12-07T12:41:45Z
---

# T-0050 · Pause menu, error/toast cards, CIEDE2000 colour-blind icons, captions and flash limiter

## What to build

Build the FolkTown Esc pause menu (`V-UI-037`), unified failure cards & 3-slot 4 s toast queue (`V-UI-038`), colour-blind CIEDE2000-verified palettes & chevron/square team shape icons (`V-UI-040`), S/M/L subtitles & directional sound captions (`V-UI-041`), and `prefers-reduced-motion` / shake / bob / sway / `< 3 Hz` Reduce-flashing governors (`V-UI-043`) in `packages/saltline/src/ui/accessibility-and-menus.js` and `packages/saltline/src/ui/accessibility-and-menus.test.ts`.

**Guardrail:** Stay strictly inside `packages/saltline/src/ui/accessibility-and-menus.js` and `packages/saltline/src/ui/accessibility-and-menus.test.ts` — do **not** edit `status-ui.js` (`T-0016`), `controls.js` (`T-0031`), `settings.js` (`T-0043`), `look-and-prompts.js` (`T-0047`), `boot-and-title.js` (`T-0048`), or `hud-overlays.js` (`T-0049`).

1. **Esc pause menu (`V-UI-037`)**:
   - Export `createPauseMenu(doc, { isOnline, simRunner, ... })`:
     - `Esc` toggles the pause menu with accessible actions: `Resume`, `Settings`, `Controls`, `ID card`, `Restart match` (shown in single-player only), `Leave room` (shown online only), and `Quit to title`.
     - Single-player (`isOnline: false`): opening the pause menu freezes simulation ticks completely (`simRunner.paused = true`, tick count unchanged while paused).
     - Online (`isOnline: true`): leaves simulation running (`simRunner.paused = false`) and displays the status notice `"The match continues"`.
     - Selecting `Restart match`, `Leave room`, or `Quit to title` opens an explicit confirmation prompt (`Confirm` / `Cancel`) before executing (`V-UI-037`).

2. **Unified error cards & 3-visible / 4 s toast stack (`V-UI-038`)**:
   - Export `FAILURE_CARDS` and `createErrorCardHud(doc)` rendering one unified card layout (`title`, single-sentence plain-language `cause`, and `1`–`3` `actions`) covering every required `V-UI-038` failure category:
     - Network WebSocket close codes, `asset_load_failure`, `gpu_context_loss`, `camera_denied`, `storage_full`, and `unsupported_browser`.
   - Export `createToastStack(doc)` for minor events (`player_joined`, `player_left`, `link_copied`, `reconnected`):
     - Displays **at most `3` visible toasts at once** (queuing or evicting older entries cleanly when 5 fire) and expires each toast after **`4,000 ms` (`4 s`)** (`V-UI-038`).

3. **Colour independence: chevron/square team icons & CIEDE2000 >= 20 palettes (`V-UI-040`)**:
   - Export `TEAM_SHAPES = { gold: 'chevron', black: 'square' }` and DOM badge helpers (`renderTeamShapeBadge(doc, team)`) attaching the chevron icon (`▲` / SVG chevron, `data-team-icon="chevron"`) for Old Gold players and square icon (`■` / SVG square, `data-team-icon="square"`) for Black players across nameplates, scoreboard rows, and minimap markers so team identity never relies on colour alone.
   - Export `COLORBLIND_MODES = ['off', 'protanopia', 'deuteranopia', 'tritanopia']`, `PALETTES_BY_MODE` (`teamGold`, `teamBlack`, `enemy`, `objectiveMarker`), Machado/Vienot CVD simulation matrices (`simulateColorVisionDeficiency(rgb, mode)`), and exact CIE Lab **`ciede2000(rgbA, rgbB)`**:
     - Verify every pair among (`teamGold`, `teamBlack` / friendly accent, `enemy`, `objectiveMarker`) under simulated `'off'`, `'protanopia'`, `'deuteranopia'`, and `'tritanopia'` achieves **`CIEDE2000 >= 20`** (`V-UI-040`).

4. **Subtitles (on by default, S/M/L) & directional sound captions (`V-UI-041`)**:
   - Export `RADIO_LINES` (canonical NPC speech & match radio line table with speaker names) and `createSubtitleAndCaptionHud(doc, options?)`:
     - Subtitles are **on by default** (`subtitlesEnabled: true`), support sizes `'S' | 'M' | 'L'`, and render speaker name + text inside a high-contrast background plate.
     - Optional directional sound captions (`soundCaptionsEnabled`) render directional arrows (`◀`, `▶`, `▲`, `▼`, `◢`, `◣`, `◤`, `◥`) + distance qualifiers (`close` / `mid` / `far`) from `(listenerPos, listenerForward, listenerRight, sourcePos)` for all **6** required `V-UI-041` categories:
       `'gunfire'`, `'footsteps'`, `'vehicle'`, `'explosion'`, `'structure_break'`, and `'bell_tower'` (e.g. a gunshot `30 m` to the listener's left renders `"◀ Gunfire (close)"`) (`V-UI-041`).

5. **Motion & `< 3 Hz` Reduce-flashing governor (`V-UI-043`)**:
   - Export `createMotionAndFlashGovernor(options?, mediaQueryMatch?)`:
     - Honours `prefers-reduced-motion: reduce` as initial default and exposes:
       - `cameraShakePct`: `0`–`100` (%)
       - `headBob`: `boolean`
       - `reduceFlashing`: `boolean`
       - `viewmodelSway`: `boolean`
     - `computeCameraMotionOffsets({ shakePct, headBob, viewmodelSway }, impulse)`: when `cameraShakePct === 0`, camera shake position & rotation offsets are **exact `0`** (`0, 0, 0`) even during a maximum explosion (`V-UI-043`).
     - `filterScreenLuminanceTrace(eventsOrLuminanceSamples, dtSeconds, { reduceFlashing })`: when `reduceFlashing === true`, clamps/attenuates muzzle-flash and explosion whiteouts to dimmer edge-safe deltas and enforces **`< 3` full-screen luminance flashes per second** (`< 3 Hz` WCAG 2.3.1 threshold) across any grenade/combat blast trace (`V-UI-043`).

## Read first

- `docs/final-vision.md` §13.7–13.8 (`V-UI-037`, `V-UI-038`, `V-UI-040`, `V-UI-041`, `V-UI-043`, lines 5909–5959)

## Acceptance

- [cpu] Unit test in `packages/saltline/src/ui/accessibility-and-menus.test.ts` confirms `createPauseMenu` freezes single-player sim tick count while paused, keeps online sim advancing with `"The match continues"`, and requires confirmation before Restart / Leave / Quit (`V-UI-037`).
- [cpu] Unit test triggers every listed `V-UI-038` failure (`close_code`, `asset_load_failure`, `gpu_context_loss`, `camera_denied`, `storage_full`, `unsupported_browser`) and confirms non-empty title, one-sentence cause, and `1`–`3` actions; firing `5` toasts displays at most `3` at once and expires them after `4 s` (`V-UI-038`).
- [cpu] Palette test simulates `'off'`, `'protanopia'`, `'deuteranopia'`, and `'tritanopia'` and confirms every pair of team/enemy/marker colours has `CIEDE2000 >= 20`, and DOM test confirms chevron (Old Gold) and square (Black) icons render on nameplates, scoreboard rows, and minimap markers (`V-UI-040`).
- [cpu] Unit test plays every entry in `RADIO_LINES` confirming subtitle + speaker name + S/M/L sizing (default on), and confirms a gunshot `30 m` to the left with captions enabled produces a left-pointing `"Gunfire"` caption (`"◀ Gunfire (close)"`) (`V-UI-041`).
- [cpu] Unit test with `cameraShakePct = 0` confirms camera transform offsets are `0` during an explosion, and with `reduceFlashing = true` confirms a recorded grenade-blast luminance trace has `< 3` flashes per second (`V-UI-043`).
- [cpu] `pnpm test`, `pnpm -r typecheck`, and `pnpm verify:cpu` pass.

## Out of scope

- Editing `hud-overlays.js` (`T-0049`), `settings.js` (`T-0043`), or full-app `axe-core` contrast/focus audit (`V-UI-042`, `V-UI-044` — queued once UI screens merge).

## Notes / handoff
- 2026-12-07T13:36:51Z ft-worker-1: claimed
- 2026-12-07T13:44:28Z ft-worker-1: Implemented V-UI-037, V-UI-038, V-UI-040, V-UI-041, and V-UI-043 in packages/saltline/src/ui/{accessibility-and-menus.js,accessibility-and-menus.test.ts}: Esc pause menu (freezing SP sim, keeping online sim advancing with 'The match continues', confirmation prompts on Restart/Leave/Quit), unified failure cards across close codes / asset / GPU / camera / storage / browser + 3-slot 4 s toast stack, Machado CVD simulation + exact Sharma-Wu-Dalal CIEDE2000 (>= 32.1 across all pairs in off/protanopia/deuteranopia/tritanopia) + chevron/square team DOM badges, default-on S/M/L radio subtitles + 6-category directional sound captions, and prefers-reduced-motion / 0% shake / < 3 Hz Reduce-flashing governor. Verified biome (0 issues), vitest (5/5), typecheck, saltline build, and cpu-check (28/28) @ 5da60632cf0166aeef3f6fcc8799aa60d4043f4f.
- 2026-12-07T13:44:30Z ft-worker-1: ready for merge: task/T-0050-accessibility-and-menus @ 5da60632cf0166aeef3f6fcc8799aa60d4043f4f
