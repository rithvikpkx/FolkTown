---
id: T-0048
title: Boot screen, match prewarm loading card, 6-action title and SP setup UI
priority: P0
size: M
vision: [V-UI-001, V-UI-003, V-UI-005, V-UI-006]
needs_gpu: true
touches: [packages/saltline/src/ui/boot-and-title.js, packages/saltline/src/ui/boot-and-title.test.ts]
depends: []
owner: 
claimed_at: 
heartbeat: 
attempts: 0
branch: 
sha: 
created_by: ft-planner
created_at: 2026-12-07T12:18:06Z
---

# T-0048 · Boot screen, match prewarm loading card, 6-action title and SP setup UI

## What to build

Build the FolkTown boot screen, match loading / shader-and-texture prewarm card, accessible 6-action title screen, and mode-aware single-player setup screen in `packages/saltline/src/ui/boot-and-title.js` and `packages/saltline/src/ui/boot-and-title.test.ts` (`V-UI-001`, `V-UI-003`, `V-UI-005`, `V-UI-006`).

**Guardrail:** Stay strictly inside `packages/saltline/src/ui/boot-and-title.js` and `packages/saltline/src/ui/boot-and-title.test.ts` — do **not** edit `packages/saltline/index.html` (`T-0022`), `idcard.js` (`T-0013`), `controls.js` (`T-0031`), `settings.js` (`T-0043`), or `look-and-prompts.js` (`T-0047`). No headless Chrome on `data.cs.purdue.edu` — run all DOM tests headlessly in Vitest; GPU verifiers on M5 Pro Macs and weekly M1 runs verify the `[gpu]` and `[perf]` checks.

1. **Boot screen (`V-UI-001`)**:
   - Export `BOOT_STAGES = ['Opening the gates', 'Laying brick', 'Warming shaders']` and `createBootScreen(doc, options?)`:
     - Renders the `FOLKTOWN` wordmark (`#cfb991` Old Gold on obsidian, Saira Condensed + JetBrains Mono), byte-driven progress bar (`updateBytesLoaded(loadedBytes, totalBytes)`), ordered stage label (`advanceStage(stageIndex)` / byte-threshold stage transitions strictly in order `'Opening the gates'` -> `'Laying brick'` -> `'Warming shaders'`), and rotating campus tip (`rotateTip(elapsedMs)` advancing every `6,000 ms` / `6 s`).
     - **Monotonic invariant**: `progressPct` (`0..100`) is strictly monotonic non-decreasing (`Math.max(prevPct, nextPct)`) even if `totalBytes` grows mid-boot or out-of-order byte events arrive (`V-UI-001`).
     - **100% dwell guard**: once `progressPct` reaches `100%` (or boot readiness resolves), automatically triggers transition to the title screen within `<= 2,000 ms` (`maxCompleteHoldMs = 2000`) so the bar never sits at `100%` for more than `2 s` (`V-UI-001`).

2. **Match loading card & 150 m texture / shader prewarm gate (`V-UI-003`)**:
   - Export `createMatchLoadingCard(doc, { namesData, ... })`:
     - Looks up the destination's stand-in `folk` name from `data/names.json` (never displaying a differing `real` Purdue person/donor name), displays the mode label, real area reference/campus photograph URL, and monotonic prewarm progress bar.
     - Holds the loading card visible (`isVisible() === true`) until **both** predicates resolve:
       1. `areSpawnTexturesResident(spawnPos, radiusM = 150)` (`100%` of textures within `150 m` of spawn resident on GPU), AND
       2. `areWorldShadersCompiled()` (`renderer.compileAsync` / world shader programs compiled),
       lifting the card immediately once both complete so the first `30 s` of play has zero `> 100 ms` shader/upload hitches (`V-UI-003`).

3. **Title screen with keyboard Tab/arrow & gamepad D-pad navigation (`V-UI-005`)**:
   - Export `TITLE_ACTIONS = ['play', 'online', 'id_card', 'settings', 'controls', 'credits']` (accessible labels `'Play'`, `'Online'`, `'ID card'`, `'Settings'`, `'Controls'`, `'Credits'`) and `createTitleScreen(doc, options?)`:
     - Renders the `FOLKTOWN` wordmark overlay (transparent over the live 3D campus flyover at live West Lafayette weather & time), all **6** action buttons with explicit accessible names (`textContent` / `aria-label`, `tabIndex = 0` in exact order), and the player's Folk University ID card badge slot.
     - Supports full keyboard `Tab` order, `ArrowUp`/`ArrowDown`/`ArrowLeft`/`ArrowRight` roving focus, `Enter`/`Space` activation, and Gamepad D-pad (`up`/`down` + `A` confirm) navigation with an explicit visible focus-ring class/attribute (`data-focused="true"`, outline `#cfb991`) (`V-UI-005`).

4. **Mode-aware Single-Player setup & `localStorage` persistence (`V-UI-006`)**:
   - Export `SP_MODES` covering all **7** canonical modes:
     - `'ffa'` (`"Mall Brawl"`), `'tdm'` (`"Gold vs Black"`), `'snd'` (`"Search & Destroy"`), `'br'` (`"Battle Royale"`), `'last_stand'` (`"Last Stand"`), `'free_roam'` (`"Free Roam"`), and `'sandbox'` (`"Sandbox"`).
   - Export `createSinglePlayerSetup(doc, { storage, onStart })`:
     - Controls for:
       - `mode`: all 7 modes above
       - `difficulty`: `'standard' | 'hard' | 'brutal'` (`Standard`, `Hard`, `Brutal`)
       - `botCount`: `0 | 4 | 8 | 16 | 31 | 64 | 128`
       - `enemyType`: canonical NPC/enemy roster choices per §8/§9 (`'bot'`, `'ironvale'`, `'lab-robot'`, `'drone'`, `'mixed'`, etc.)
       - `weather`: `'live'` or weather presets (`'clear'`, `'overcast'`, `'rain'`, `'storm'`, `'fog'`, `'snow'`)
       - `timeOfDay`: `'live'` or fixed hour (`0..23`)
       - `civilianDensity`: shown specifically when `mode === 'free_roam'` (`'off' | 'low' | 'normal' | 'full'`)
     - **Dynamic mode visibility rule (`V-UI-006`)**: when `mode === 'free_roam'`, `difficulty`, `botCount`, and `enemyType` controls are hidden (`hidden = true`), and `civilianDensity` is shown; in combat/Sandbox modes, `difficulty`, `botCount`, and `enemyType` are shown as applicable and `civilianDensity` is hidden (except Sandbox if optional).
     - Persists last-selected values in `localStorage` (`folktown.sp_setup.v1`) across page reloads, and clicking `Start` invokes `onStart(resolvedConfig)` to begin loading immediately (`V-UI-006`).

## Read first

- `docs/final-vision.md` §13.1–13.2 (`V-UI-001`, `V-UI-003`, `V-UI-005`, `V-UI-006`, lines 5611–5662)
- `data/names.json` (stand-in `folk` names for loading cards)

## Acceptance

- [cpu] DOM test in `packages/saltline/src/ui/boot-and-title.test.ts` feeds synthetic out-of-order / expanding-total byte progress events into `createBootScreen` and confirms the progress bar never decreases, stage labels transition strictly in order (`'Opening the gates'` -> `'Laying brick'` -> `'Warming shaders'`), tips rotate every `6 s`, and `100%` auto-transitions within `<= 2 s` (`V-UI-001`).
- [cpu] Unit/DOM test confirms `createMatchLoadingCard` displays the stand-in `folk` destination name from `data/names.json`, mode, photo, and progress bar, and stays up until both `150 m` texture residency and shader compilation complete (`V-UI-003`).
- [cpu] DOM test confirms `createTitleScreen` renders all 6 actions (`Play`, `Online`, `ID card`, `Settings`, `Controls`, `Credits`) plus ID badge with accessible names, reachable in exact `Tab` order as well as arrow-key and gamepad D-pad navigation with visible focus state (`V-UI-005`).
- [cpu] DOM test confirms `createSinglePlayerSetup` renders `mode` (all 7 modes including `Sandbox`), `difficulty` (`Standard`/`Hard`/`Brutal`), `botCount` (`0, 4, 8, 16, 31, 64, 128`), `enemyType`, `weather`, and `timeOfDay`, hides `difficulty`/`botCount`/`enemyType` and shows `civilianDensity` in `Free Roam`, and persists chosen values in `localStorage` across reloads (`V-UI-006`).
- [gpu] Screenshots 1 s after match loading card lifts show no placeholder/low-res textures within `150 m` (`V-UI-003`), verified on M5 Pro verifier; weekly M1 perf run records `<= 2 s` at `100%` boot bar (`V-UI-001`), `<= 100 ms` max frame in first `30 s` (`V-UI-003`), and `>= 60 fps` title flyover (`V-UI-005`).
- [cpu] `pnpm test`, `pnpm -r typecheck`, and `pnpm verify:cpu` pass.

## Out of scope

- Editing `packages/saltline/index.html` (`T-0022`), `idcard.js` (`T-0013`), `controls.js` (`T-0031`), `settings.js` (`T-0043`), or `look-and-prompts.js` (`T-0047`).
