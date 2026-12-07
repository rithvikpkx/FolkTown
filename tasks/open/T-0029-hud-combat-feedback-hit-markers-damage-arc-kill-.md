---
id: T-0029
title: HUD combat feedback: hit markers, damage arc, kill feed, crosshair and ammo
priority: P0
size: M
vision: [V-GAME-030, V-GAME-031, V-GAME-032, V-GAME-033, V-GAME-036]
needs_gpu: true
touches: [packages/saltline/src/game/hud.js, packages/saltline/src/game/hud-feedback.test.ts]
depends: []
owner: 
claimed_at: 
heartbeat: 
attempts: 0
branch: 
sha: 
created_by: ft-planner
created_at: 2026-12-07T08:21:47Z
---

# T-0029 · HUD combat feedback: hit markers, damage arc, kill feed, crosshair and ammo

## Why

Implements P0 HUD combat feedback systems and pure-Node CPU acceptance tests (`V-GAME-030`, `V-GAME-031`, `V-GAME-032`, `V-GAME-033`, `V-GAME-036`).

## What to build

In `packages/saltline/src/game/hud.js` and `packages/saltline/src/game/hud-feedback.test.ts`:

1. **Hit markers (`V-GAME-030`)**:
   - Export pure state/controller helpers (and wire into `sT` HUD update in `hud.js`) for hit markers lasting `0.15 s` with distinct style + sound cue ids:
     - `body`: white (`#ffffff`), standard tick sound;
     - `head`: gold (`#cfb991` / `#ffd700`), higher-pitch tick sound;
     - `kill`: larger red `X` (`#ff3b30`), heavier elimination sound;
     - `armour`: blue (`#3b82f6`), armour-impact sound.
   - Online (`isOnline = true`), hit markers emit ONLY from server-confirmed hit events (within 1 tick of server hit), never from unconfirmed local prediction.

2. **Damage direction arc & low-health presentation (`V-GAME-031`)**:
   - Compute attacker bearing relative to player camera position + yaw and display a red directional arc on the crosshair ring for `1.2 s` plus a brief screen pulse:
     - A shot from directly behind the player yields an arc centred within `5 deg` of the bottom of the ring (`180 deg` / `Math.PI` rad).
   - Below `35` health (`hp < 35`), show a red edge vignette and heartbeat state whose intensity scales smoothly from `35 hp` (`0`) toward `0 hp` and fades back to `0` as health regenerates (`hp >= 35` -> `0`).

3. **Top-right 4-line kill feed (`V-GAME-032`)**:
   - Maintain up to `4` newest elimination lines, each visible for `4.2 s`, carrying `{ killerName, weaponIcon, headshot, causeIcon, victimName, highlightOldGold }`, highlighting lines involving the local player (as killer or victim) in Old Gold (`#cfb991`).
   - Adding `6` eliminations within `2 s` leaves strictly the `4` newest lines visible, and each disappears `4.2 s` after it was added.

4. **Dynamic hip-fire crosshair (`V-GAME-033`)**:
   - Export `computeCrosshairGapPx(spreadRad, viewportHeightPx, vFovDeg)` (or horizontal/vertical FOV matching Three.js `PerspectiveCamera` at `1080p` / `74 deg` FOV) projecting the weapon's current spread cone at `10 m` into pixels, widening with movement/air/bloom and shrinking as spread recovers.
   - Hide the hip-fire crosshair while aiming down sights (ADS) or sprinting, and support configurable styles (`dynamic`, `dot`, `static`, `hidden`) and custom CSS colour.

5. **Ammo & reload prompts (`V-GAME-036`)**:
   - Export `computeAmmoHudState(mag, magSize, reserve, weaponName)`:
     - Shows magazine and reserve counts alongside `weaponName`;
     - When `mag <= Math.floor(magSize * 0.27)` (`mag / magSize <= 0.27` — e.g. M4A1 `magSize = 30`: `8` rounds -> `8/30 = 0.2667 <= 0.27` sets `lowAmmo = true`, amber colour, `"Reload"` prompt; `9` rounds -> `9/30 = 0.30 > 0.27` sets `lowAmmo = false`);
     - When `mag === 0 && reserve === 0` (or `reserve === 0` out of ammo), sets red `"No ammo"` prompt + switch-weapon hint.

6. **Strict rules**:
   - Stay strictly within `touches` (`packages/saltline/src/game/hud.js`, `packages/saltline/src/game/hud-feedback.test.ts`). Do NOT launch Chrome on `data.cs.purdue.edu`.

## Verification

- `MALLOC_ARENA_MAX=2 UV_THREADPOOL_SIZE=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560" nice -n 10 pnpm exec vitest run --maxWorkers=1 packages/saltline/src/game/hud-feedback.test.ts`
  - Asserts every `[cpu]` acceptance criterion of `V-GAME-030`, `V-GAME-031`, `V-GAME-032`, `V-GAME-033` (`within 1 px` at `1080p` and `74 deg` FOV), and `V-GAME-036` (M4A1 at `8` rounds vs `9` rounds, plus `0` reserve).
- `pnpm -r --workspace-concurrency=1 typecheck`, `pnpm --filter @folktown/saltline build`, and `node tools/cpu-check.mjs` (`28/28` PASS).
