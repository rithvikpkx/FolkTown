---
id: T-0043
title: Graphics presets, audio/HUD settings applicators and versioned storage migration
priority: P0
size: M
vision: [V-UI-016, V-UI-017, V-UI-018]
needs_gpu: false
touches: [packages/saltline/src/ui/settings.js, packages/saltline/src/ui/settings.test.ts]
depends: []
owner: ft-worker-1
claimed_at: 2026-12-07T12:45:59Z
heartbeat: 2026-12-07T12:45:59Z
attempts: 0
branch: task/T-0043-graphics-audio-hud-settings
sha: 7de59f7abf264e209ca54bb46e8c88289e71a74d
created_by: ft-planner
created_at: 2026-12-07T11:20:45Z
---

# T-0043 · Graphics presets, audio/HUD settings applicators and versioned storage migration

## What to build

Build the FolkTown graphics, audio, and HUD/crosshair settings store, DOM/audio-bus applicators, and versioned `localStorage` forward-migration layer in `packages/saltline/src/ui/settings.js` and `packages/saltline/src/ui/settings.test.ts` (`V-UI-016`, `V-UI-017`, `V-UI-018`, plus the `V-UI-011` `[cpu]` preset schema table).

1. **Graphics preset definitions (`GRAPHICS_PRESETS`, `V-UI-011` CPU schema)**:
   - Export `GRAPHICS_PRESET_NAMES = ['low', 'medium', 'high', 'ultra', 'auto']` and `GRAPHICS_PRESETS` mapping every preset (`low`, `medium`, `high`, `ultra`, plus `resolveGraphicsPreset('auto', deviceMetrics)`) to concrete, validated values for every individual graphics control:
     - `renderScale` (`50`–`100` %), `shadowQuality` (`'off' | 'low' | 'medium' | 'high' | 'ultra'`), `viewDistance` (`'near' | 'medium' | 'far' | 'ultra'`), `foliageDensity` (`25`–`100` %), `reflections` (`'off' | 'low' | 'high'`), `postProcessing` (`boolean`), `fpsCap` (`30 | 60 | 'unlimited'`), and `fpsCounter` (`boolean`), plus live non-reload application callback hooks (`requiresReload(key)` returning `true` only for `'renderBackend'`, `false` for all other settings).

2. **Audio settings, Mono summing & Night dynamic-range compression (`V-UI-016`)**:
   - Define `audio` settings with sliders `0–100` (clamped integer/float) for all **6** required buses:
     - `master`, `effects`, `music`, `ambience`, `voice` (`voice_radio` — NPC speech & radio; zero voice-chat fields), and `interface`
     - `mono`: `boolean` (default `false`)
     - `muteWhenHidden`: `boolean` (default `true`)
     - `dynamicRange`: `'full' | 'night'` (default `'full'`)
   - Export `applyAudioSettings(audioSettings, busTargets)`:
     - Maps each `0–100` slider independently to its matching linear gain (`0` -> exact `0.0` gain; `100` -> `1.0` gain) without altering any other bus's gain (`V-UI-016`).
     - `mono === true` configures equal left/right downmix (`L' = R' = 0.5 * (L + R)`, verified by a stereo buffer/node downmix helper `mixStereoSample(l, r, mono)` and Web Audio channel-merger / `channelCount = 1` adapter).
     - `dynamicRange === 'night'` tightens the gunfire/explosion compressor threshold & ratio so loud transient peaks (`gun` / `explosion` impulses) are compressed by **`>= 6 dB`** relative to `'full'` dynamic range (`V-UI-016`).

3. **HUD & crosshair settings + DOM applicator (`V-UI-017`)**:
   - Define `hud` settings with strict validation:
     - `crosshairStyle`: `'dot' | 'cross' | 'circle'`
     - `crosshairSizePx`: `2`–`14` (px)
     - `crosshairOpacity`: `20`–`100` (%)
     - `crosshairColor`: **6** named choices including colour-blind-safe options (e.g. `'white'`, `'gold'`, `'cyan'` deuteranopia/protanopia-safe, `'magenta'` tritanopia-safe, `'lime'`, `'amber'`, each with exact CSS hex/rgb value)
     - `hudScale`: `75`–`150` (%)
     - `minimapMode`: `'rotating' | 'north-up'`
     - `nameplates`: `boolean` (`on` / `off`)
     - `killFeed`: `boolean` (`on` / `off`)
     - `hints`: `boolean` (`on` / `off`)
   - Export `createHudSettingsDom(doc)` / `applyHudSettingsToDom(hudSettings, hudRoot)` so changing any option updates the corresponding HUD/crosshair element's inline/computed style, `data-*` attribute, CSS custom properties (`--ft-hud-scale`, `--ft-xhair-size`, `--ft-xhair-opacity`, `--ft-xhair-color`), and visibility (`hidden` / `display: none` when `nameplates`, `killFeed`, or `hints` is off) (`V-UI-017`).

4. **Versioned `localStorage` persistence, forward migration & confirmed reset (`V-UI-018`)**:
   - Store settings under `folktown.settings.v2` (canonical key pattern `folktown.settings.vN`, with `CURRENT_SETTINGS_VERSION = 2`).
   - Export `loadSettings(storage)`, `saveSettings(storage, settings)`, `migrateSettings(rawVersion, rawPayload)`, and `resetAllSettings(storage, { confirmed })`:
     - When `folktown.settings.v2` is absent but an older `folktown.settings.v1` (or legacy unversioned blob) exists in `storage`, `loadSettings(storage)` migrates every valid `v1` user value forward intact (including legacy key aliases if any), fills newly introduced `v2` keys from `DEFAULT_SETTINGS`, writes `folktown.settings.v2`, and preserves user preferences without resetting them (`V-UI-018`).
     - `resetAllSettings(storage, { confirmed: false })` is a no-op returning `{ reset: false }`; `resetAllSettings(storage, { confirmed: true })` restores `DEFAULT_SETTINGS` and persists it to `folktown.settings.v2` (`V-UI-018`).

## Read first

- `docs/final-vision.md` §13.3 (`V-UI-011`, `V-UI-016`, `V-UI-017`, `V-UI-018`, lines 5693–5748)
- `packages/saltline/src/ui/idcard.js` (for local UI module conventions — do **not** edit `idcard.js`)

## Acceptance

- [cpu] Unit test in `packages/saltline/src/ui/settings.test.ts` confirms every `GRAPHICS_PRESETS` preset maps to valid values for every individual graphics control (`V-UI-011` CPU check).
- [cpu] Unit test sets each of the 6 audio sliders (`master`, `effects`, `music`, `ambience`, `voice`, `interface`) to `0` one at a time and confirms the matching bus gain becomes `0` while all other buses remain unchanged, confirms `mono: true` sums left and right equally, and confirms `dynamicRange: 'night'` attenuates loud gunfire/explosion transients by `>= 6 dB` (`V-UI-016`).
- [cpu] DOM test (using a lightweight spec-compliant mock/JSDOM-free element tree or minimal DOM harness in Vitest) changes every `V-UI-017` option (`crosshairStyle`, `crosshairSizePx` 2–14, `crosshairOpacity` 20–100%, all 6 `crosshairColor` choices, `hudScale` 75–150%, `minimapMode`, `nameplates`, `killFeed`, `hints`) and confirms the HUD elements' styles and visibility update accordingly (`V-UI-017`).
- [cpu] Migration unit test seeds `folktown.settings.v1` in a storage mock, loads into `v2`, and confirms every `v1` value is preserved while new `v2` keys receive defaults, plus verifies `resetAllSettings` requires `{ confirmed: true }` before restoring defaults (`V-UI-018`).
- [cpu] `pnpm test`, `pnpm -r typecheck`, and `pnpm verify:cpu` pass.

## Out of scope

- Editing `packages/saltline/src/ui/idcard.js` (`T-0013`), `packages/saltline/src/ui/controls.js` (`T-0031`), `packages/saltline/src/game/hud.js` (`T-0029`), or `packages/saltline/src/audio/bus-graph.js` (`T-0041`).

## Notes / handoff
- 2026-12-07T12:45:59Z ft-worker-1: claimed
- 2026-12-07T12:53:46Z ft-worker-1: Implemented V-UI-011, V-UI-016, V-UI-017, and V-UI-018 in packages/saltline/src/ui/{settings.js,settings.test.ts}: GRAPHICS_PRESETS + Auto >=60fps resolver + live non-reload hooks, independent 6-bus audio sliders (master, effects, music, ambience, voice, interface) + equal mono summing + >=6 dB Night transient compression, HUD/crosshair DOM applicator (dot/cross/circle, 2-14px, 20-100%, 6 CB-safe colours, 75-150% scale, minimap mode, nameplates/killFeed/hints toggles), and folktown.settings.v1 -> folktown.settings.v2 forward migration + confirmed reset. Verified biome (0 issues), vitest (5/5), typecheck, saltline build, and cpu-check (28/28) @ 7de59f7abf264e209ca54bb46e8c88289e71a74d.
- 2026-12-07T12:53:49Z ft-worker-1: ready for merge: task/T-0043-graphics-audio-hud-settings @ 7de59f7abf264e209ca54bb46e8c88289e71a74d
