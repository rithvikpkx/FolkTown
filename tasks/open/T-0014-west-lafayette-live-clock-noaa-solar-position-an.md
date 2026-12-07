---
id: T-0014
title: West Lafayette live clock, NOAA solar position and weather state model
priority: P0
size: M
vision: [V-WX-001, V-WX-003, V-WX-018]
needs_gpu: true
touches: [packages/saltline/src/campus/env/world-clock.js, packages/saltline/src/campus/env/weather-state.js, packages/saltline/src/campus/env/weather.test.ts]
depends: []
owner: 
claimed_at: 
heartbeat: 
attempts: 0
branch: 
sha: 
created_by: ft-planner
created_at: 2026-12-07T05:22:37Z
---

# T-0014 · West Lafayette live clock, NOAA solar position and weather state model

## What to build

Build the West Lafayette live clock (`America/Indiana/Indianapolis`), continuous NOAA solar position calculator, and deterministic seeded weather state model (`V-WX-001`, `V-WX-003`, `V-WX-018`, plus the presets/WMO mapping foundation for `V-WX-017` and `V-WX-019`):

1. **Live West Lafayette world clock (`packages/saltline/src/campus/env/world-clock.js`, `V-WX-001`, `V-WX-002`)**:
   - Convert any UTC epoch / `Date` to West Lafayette local civil time (`America/Indiana/Indianapolis`, Eastern time with DST transitions) returning `{ year, month, day, hour, minute, second, dayOfYear, minutesOfDay, utcOffsetMinutes, isoLocal }`.
   - Support clock modes: `'live'` (synced from server epoch offset online so two clients with server clock offset within `<= 1 s` agree within `<= 1 s`, or local machine clock in single-player), `'fixed'` (pinned date + hour, e.g. `16:00` default for Search & Destroy), and `'accelerated'` (`24`, `48`, or `96` real minutes per 24h game day).
2. **NOAA solar position algorithm (`packages/saltline/src/campus/env/world-clock.js`, `V-WX-003`)**:
   - Compute continuous sun `azimuthDeg` (clockwise from north), `elevationDeg`, world unit direction vector `(x east, y up, z south)` matching `env/sky.js` frame, plus daily `sunriseMinutes` and `sunsetMinutes` for the Bell Tower (`lat = 40.42729`, `lon = -86.91407`) using the standard NOAA solar position equations.
3. **Deterministic weather state model (`packages/saltline/src/campus/env/weather-state.js`, `V-WX-018`, `V-WX-017`, `V-WX-019`)**:
   - Define the replicated weather state: `cloudCover` (`0..1`), `precipType` (`'none' | 'drizzle' | 'rain' | 'sleet' | 'snow'`), `precipIntensity` (`0..1`), `visibilityM` (`100..20_000`), `windSpeedMps`, `windDirDeg`, `gustMps`, `tempC`, `lightningRate`, `wetness` (`0..1`), `snowDepthCm` (`0..30`).
   - Smooth transitions: changing target weather blends continuously over `>= 60 s` (configurable `blendDurationSec >= 60`, never snapping instantaneously unless initialized at `t = 0`).
   - Deterministic per-Room seeded RNG for gusts and lightning flashes so two clients given the same room seed and tick produce identical lightning flash ticks and wind gust values (`V-WX-018`).
   - Include named weather presets (`Clear`, `Partly cloudy`, `Overcast`, `Light rain`, `Heavy rain`, `Thunderstorm`, `Light snow`, `Heavy snow`, `Blizzard`, `Fog` — `V-WX-019`) and Open-Meteo WMO code `0..99` mapper (`mapWmoToWeatherState`, `V-WX-017`).
4. **Tests (`packages/saltline/src/campus/env/weather.test.ts`)**:
   - `V-WX-001`: converts 20 UTC instants across winter EST (`UTC-5`), summer EDT (`UTC-4`), and both spring-forward / fall-back DST transitions in `America/Indiana/Indianapolis`; verifies two clients synced to a server clock agree within `1 s`.
   - `V-WX-003`: compares computed solar azimuth and elevation against 48 NOAA reference date-times across a full year at `(40.42729° N, 86.91407° W)` within `<= 0.5°`, and sunrise/sunset times within `<= 2 minutes`.
   - `V-WX-018` (& `V-WX-017`/`019`): verifies weather transitions take `>= 60 s` with no instant jump, two instances with the same seed produce identical lightning and gust timelines across ticks, all 10 presets produce valid state ranges, and all WMO weather codes `0..99` map cleanly.

## Read first

- `docs/final-vision.md` §6.1 & §6.3 (`V-WX-001`..`005`, `V-WX-017`..`019`, lines 2811–2855, 2925–2955)
- `packages/saltline/src/campus/env/sky.js` and `season.js`

## Acceptance

- [cpu] 20 UTC instants (including both DST transitions) convert accurately to `America/Indiana/Indianapolis` world time, and two synced clients agree within `1 s` (`V-WX-001`).
- [cpu] Solar azimuth/elevation match NOAA reference values within `0.5°` across 48 date-times, and sunrise/sunset match within `2 minutes` (`V-WX-003`).
- [cpu] Weather changes blend over `>= 60 s` and two clients with the same seed generate identical lightning and gust timelines (`V-WX-018`).
- [cpu] `pnpm test`, `pnpm -r typecheck`, and `pnpm verify:cpu` pass.

## Out of scope

- Modifying `env/sky.js` shader uniforms yet (separate visual integration task so we keep `touches` isolated).
