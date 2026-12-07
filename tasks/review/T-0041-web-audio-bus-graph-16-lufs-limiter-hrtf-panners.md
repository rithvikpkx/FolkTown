---
id: T-0041
title: Web Audio bus graph, -16 LUFS limiter, HRTF panners and focus lifecycle
priority: P0
size: M
vision: [V-AUD-002, V-AUD-004, V-AUD-022]
needs_gpu: false
touches: [packages/saltline/src/audio/bus-graph.js, packages/saltline/src/audio/bus-graph.test.ts]
depends: []
owner: ft-worker-1
claimed_at: 2026-12-07T13:00:30Z
heartbeat: 2026-12-07T13:10:04Z
attempts: 0
branch: task/T-0041-web-audio-bus-graph
sha: 35a1e4dbecc1fbacf20b8487fcae3dd81a1d716f
created_by: ft-planner
created_at: 2026-12-07T10:56:27Z
---

# T-0041 · Web Audio bus graph, -16 LUFS limiter, HRTF panners and focus lifecycle

## What to build

Build the FolkTown Web Audio bus graph, loudness-calibrated compressor/limiter chain, HRTF spatial panner factory, and user-gesture / tab-visibility lifecycle controller in `packages/saltline/src/audio/bus-graph.js` and `packages/saltline/src/audio/bus-graph.test.ts` (`V-AUD-002`, `V-AUD-004`, `V-AUD-022`).

**Important guardrail:** Do **not** edit `packages/saltline/src/game/audio.js` (`tools/net/golden-traces.mjs` and `determinism.test.ts` depend on its legacy export layout) and do **not** touch `packages/saltline/src/audio/spatial-cues.js` (`T-0033`). Keep all code strictly inside `packages/saltline/src/audio/bus-graph.js` and `packages/saltline/src/audio/bus-graph.test.ts`.

1. **Audio bus hierarchy, master compressor/limiter & −16 LUFS loudness (`V-AUD-002`)**:
   - Build `createAudioBusGraph(audioContext, options?)` routing every sound through the exact `V-AUD-002` hierarchy:
     - `effects` bus with sub-buses `gun`, `near`, `tail`, and `world`
     - `ambience` bus
     - `music` bus
     - `voice` (`voice_radio`) bus
     - `interface` bus
     - -> `masterCompressor` (`DynamicsCompressorNode`) -> `masterLimiter` (brickwall ceiling `<= -1.0 dBTP`, e.g. `-1.2 dBFS` lookahead/waveshaper/compressor stage so 0 samples ever reach full scale `|x| >= 1.0` and true peak stays `<= -1 dBTP`) -> `masterGain` -> `destination`.
   - Also export a deterministic offline DSP render harness (`renderOfflineMatchAudio` + minimal spec-faithful `OfflineAudioContext` / node graph adapter for headless Node 22 Vitest when `globalThis.OfflineAudioContext` is absent, plus ITU-R BS.1770-4 K-weighted integrated LUFS & 4× oversampled true-peak `measureLoudness(left, right, sampleRate)`):
     - Rendering a 2-minute (`120 s`) busy TDM match event timeline (gunshots on `effects.gun`/`effects.near`/`effects.tail`, footsteps/impacts on `effects.world`, campus bed on `ambience`, combat stems on `music`, callouts on `voice`, HUD cues on `interface`) through the graph measures **`-16 ± 2 LUFS`** integrated (`[-18, -14] LUFS`), **true peak `<= -1.0 dBTP`**, and **`0` clipped/full-scale samples** (`|sample| >= 0.9999`).

2. **HRTF spatial panner, category distance curves & Doppler (`V-AUD-004`)**:
   - Export `WORLD_SOUND_CATEGORIES` (`'gun_near'`, `'gun_tail'`, `'footstep'`, `'impact'`, `'destruction'`, `'vehicle'`, `'aircraft'`, `'ambience_point'`, `'bell_tower'`, `'npc_voice'`) and `createWorldSoundSource(graph, category, options)`:
     - Every world sound source creates a `PannerNode` configured with `panningModel = 'HRTF'` and a category-specific `distanceModel` (`'inverse'` or `'exponential'`), `refDistance`, `maxDistance`, and `rolloffFactor` read from `WORLD_SOUND_CATEGORIES[category]`, plus front-vs-back listener hemisphere filtering (`BiquadFilterNode` low-pass attenuation when `dot(listenerForward, dirToSource) < 0` so front vs rear mirror positions are spectrally distinct).
     - Export `computeDopplerPitch(listenerPos, listenerVel, sourcePos, sourceVel, speedOfSound = 343)` and apply Doppler `playbackRate` adjustment specifically on `'vehicle'` and `'aircraft'` world sources (`V-AUD-004`).

3. **First-gesture unlock, 200 ms tab-visibility fade & context recovery (`V-AUD-022`)**:
   - Export `createAudioLifecycleController(graph, env)`:
     - Keeps `audioContext` suspended / silent before the first user gesture (`pointerdown`, `keydown`, `click`, `touchstart`); rejects/Suppresses playback attempts before unlock so nothing plays prior to the first gesture, and calls `audioContext.resume()` immediately on the first gesture event.
     - Observes `visibilitychange`: when `document.visibilityState === 'hidden'` and `muteWhenHidden` option is enabled (`true` by default), linearly/exponentially ramps `masterGain.gain` to `0` within `200 ms` (`<= 0.20 s`), and ramps back to the user's configured master volume over `200 ms` on return (`'visible'`). When `muteWhenHidden === false`, leaves `masterGain` unchanged on hide.
     - Observes `audioContext` `'statechange'` (and window `focus` / `pageshow`): once unlocked by a gesture, if `audioContext.state` transitions to `'suspended'` or `'interrupted'`, automatically triggers `audioContext.resume()` to recover without requiring a new settings visit.

## Read first

- `docs/final-vision.md` §13 (`V-AUD-002`, `V-AUD-004`, `V-AUD-022`, lines 5977–5995 and 6171–6176)
- `packages/saltline/package.json`

## Acceptance

- [cpu] Offline render test in `packages/saltline/src/audio/bus-graph.test.ts` renders a 2-minute busy TDM match timeline through the full bus + compressor + limiter graph (`OfflineAudioContext` / headless offline renderer) and confirms integrated loudness is `-16 ± 2 LUFS`, true peak is `<= -1 dBTP`, and `0` samples reach full scale (`V-AUD-002`).
- [cpu] Spatial source unit test instantiates every category in `WORLD_SOUND_CATEGORIES` and confirms each creates a `PannerNode` with `panningModel === 'HRTF'`, category-specific `distanceModel`/`refDistance`/`maxDistance`/`rolloffFactor`, front-vs-back filtering differentiation, and Doppler shift on `'vehicle'` and `'aircraft'` (`V-AUD-004`).
- [cpu] Lifecycle unit test confirms `audioContext.resume()` is never called before a user gesture and fires on the first gesture, `visibilitychange` -> `'hidden'` ramps `masterGain` to `0` within `200 ms` when `muteWhenHidden` is on (and restores on `'visible'`), and `'interrupted'`/`'suspended'` post-gesture contexts auto-recover (`V-AUD-022`).
- [cpu] `pnpm test`, `pnpm -r typecheck`, and `pnpm verify:cpu` pass.

## Out of scope

- Editing `packages/saltline/src/game/audio.js` or `packages/saltline/src/audio/spatial-cues.js` (`T-0033`).
- Downloading full CC0 weapon/ambience sample banks (`V-AUD-001`, `V-AUD-007`) — queue separately in `packages/saltline/public/audio/`.

## Notes / handoff
- 2026-12-07T13:00:30Z ft-worker-1: claimed
- 2026-12-07T13:14:27Z ft-worker-1: Implemented V-AUD-002, V-AUD-004, and V-AUD-022 in packages/saltline/src/audio/{bus-graph.js,bus-graph.test.ts} (audio.js and spatial-cues.js untouched): Effects (gun, near, tail, world), Ambience, Music, Voice, and Interface bus graph -> masterCompressor -> makeupGain -> masterLimiter + 4x oversampled true-peak ceiling -> masterGain; ITU-R BS.1770-4 K-weighted integrated LUFS + 4x polyphase FIR true-peak meter & 2-minute 48 kHz busy TDM offline render (-16 +- 2 LUFS, <= -1 dBTP, 0 clipped samples); all 10 HRTF WORLD_SOUND_CATEGORIES with front/back hemisphere filtering + vehicle/aircraft Doppler; and first-gesture unlock + 200 ms visibility fade + interrupted auto-recovery. Verified biome (0 issues), vitest (4/4), typecheck, saltline build, and cpu-check (28/28) @ 35a1e4dbecc1fbacf20b8487fcae3dd81a1d716f.
- 2026-12-07T13:14:30Z ft-worker-1: ready for merge: task/T-0041-web-audio-bus-graph @ 35a1e4dbecc1fbacf20b8487fcae3dd81a1d716f
