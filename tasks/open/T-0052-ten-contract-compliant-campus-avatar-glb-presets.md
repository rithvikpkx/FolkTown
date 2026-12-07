---
id: T-0052
title: Ten contract-compliant campus avatar GLB presets, team/FFA tints and cosmetic fairness
priority: P0
size: M
vision: [V-ID-015, V-ID-016, V-ID-018]
needs_gpu: true
touches: [packages/saltline/public/avatars, tools/build-avatar-presets.mjs, packages/saltline/src/avatars/presets.js, packages/saltline/src/avatars/presets.test.ts]
depends: []
owner: 
claimed_at: 
heartbeat: 
attempts: 0
branch: 
sha: 
created_by: ft-planner
created_at: 2026-12-07T12:51:53Z
---

# T-0052 · Ten contract-compliant campus avatar GLB presets, team/FFA tints and cosmetic fairness

## What to build

Build and validate all **10** `V-ID-015` campus avatar `.glb` body presets (`packages/saltline/public/avatars/*.glb`) passing `node tools/net/avatar-check.mjs` (`17/17` contract checks each, **zero Blender**), plus the team/FFA 12-accent tint applicator (`V-ID-016`) and cosmetic gameplay-invariance verification (`V-ID-018`) in `tools/build-avatar-presets.mjs`, `packages/saltline/src/avatars/presets.js`, and `packages/saltline/src/avatars/presets.test.ts`.

**Hard rule (`AGENTS.md` & `DECISIONS.md`):** **Do NOT use Blender at all** (no Blender binaries, scripts, or exports). Build/process the `.glb` files purely in Node using `@gltf-transform/core`, `@gltf-transform/extensions`, `meshoptimizer` (already installed in workspace `node_modules`!) and/or downloaded CC0 humanoid/Mixamo-compatible assets + pure-Node WebP encoder (e.g. `sharp` if installed or minimal lossless/VP8L RIFF `WEBP` encoder in pure JS!).

1. **10 contract-compliant avatar `.glb` presets (`packages/saltline/public/avatars/*.glb` + `tools/build-avatar-presets.mjs`, `V-ID-015`)**:
   - Produce all **10** required `V-ID-015` campus presets in `packages/saltline/public/avatars/`:
     1. `student-hoodie.glb` (student hoodie)
     2. `engineering-coveralls.glb` (engineering coveralls)
     3. `marching-band.glb` (marching band)
     4. `lab-coat.glb` (lab coat)
     5. `athlete.glb` (athlete)
     6. `construction-worker.glb` (construction worker)
     7. `rotc-fatigues.glb` (ROTC fatigues)
     8. `old-gold-jersey.glb` (Old Gold jersey)
     9. `dining-hall-cook.glb` (dining-hall cook)
     10. `graduation-gown.glb` (graduation gown)
   - Every single `.glb` must have distinct campus silhouette/garment geometry & `<= 1024×1024` WebP texture atlas (`EXT_texture_webp`, no Draco, no KTX2) and pass **all 17 checks** of `node tools/net/avatar-check.mjs`:
     - `<= 2,000,000` bytes (`<= 2 MB`), keep each compact (e.g. `150–600 KB` via meshopt/shared-rig structure so all 10 total just a few MB!)
     - Single armature `<= 64` bones with all 16 required Mixamo bone names (`Hips`, `Spine`, `Neck`, `Head`, `LeftArm`, `LeftForeArm`, `LeftHand`, `RightArm`, `RightForeArm`, `RightHand`, `LeftUpLeg`, `LeftLeg`, `LeftFoot`, `RightUpLeg`, `RightLeg`, `RightFoot`)
     - Standing height `1.80 m` (`1.71–1.89 m`), feet at `y = 0` (`<= 3 cm`), centred on origin (`<= 15 cm`), `+Y` up, facing `+Z`
     - Sockets `hand_r` (under `RightHand`, `+Z` within `20°` of straight ahead in `ads`) and `head` (under `Head`)
     - At most `2` materials, one named exact `'tint'` (on both full mesh and `_far` LOD mesh)
     - Full mesh `<= 10,000` triangles + `*_far` LOD mesh `<= 2,500` triangles (within `5 cm` height of full mesh, switched past `50 m`)
     - All **12** required clips (`idle`, `walk`, `sprint`, `crouch_idle`, `crouch_walk`, `jump`, `land`, `ads`, `attack`, `reload`, `hit_reaction`, `knocked_down`), with `walk`/`sprint`/`crouch_walk` in-place (`<= 0.10 m` hip drift), standing head centre `1.68 m ± 0.06 m` in `idle`, and crouched head centre `1.05 m ± 0.06 m` in `crouch_idle`!

2. **Team tint & 12 FFA accent colours (`packages/saltline/src/avatars/presets.js`, `V-ID-016`)**:
   - Export `AVATAR_PRESETS` (the 10 preset metadata entries + `.glb` URLs + `farSwitchDistanceM = 50`), `TEAM_TINT_COLORS` (`Old Gold` `#CFB991` vs `Black` high-readability charcoal/obsidian trim distinct at `100 m` day & night), and `FFA_ACCENT_COLORS` (**12** distinct high-visibility accent colours).
   - Export `resolveAvatarTintColor({ mode, team, accentId })` and `applyTintToAvatarRoot(root3d, tintHex)` setting the base colour of every `'tint'` material on both near and `_far` meshes.

3. **Cosmetics never affect gameplay (`V-ID-018`)**:
   - Confirm every preset/head/hair/accessory/skin/accent is marked `earnedByPlay: true` (`price: 0`, zero paid/store fields) and none is darker/smaller/quieter than default.
   - Export `applyCosmeticsToSimBotOrPlayer(cosmeticLoadout, baseTuning)` / verification helper proving equipping every combination across all 10 body presets, 12 accents, heads, accessories, and weapon skins leaves `@folktown/sim/saltline` hit volumes (`HEAD_RADIUS = 0.135`, `STAND_EYE = 1.68`, `CROUCH_EYE = 1.05`, `BODY_RADIUS = 0.24`), movement speeds (`walkSpeed`, `sprintSpeed`, `crouchSpeed`), and footstep audible ranges (`30/15/5 m`) **bit-for-bit identical** to default (`V-ID-018`).

## Read first

- `docs/avatar-contract.md` (read every check & tolerance!)
- `tools/net/avatar-check.mjs` (the exact automated checker your 10 `.glb` files must pass)
- `docs/final-vision.md` §11.4 (`V-ID-015`, `V-ID-016`, `V-ID-018`, lines 5007–5032)
- `packages/sim/src/saltline/hitbox.ts` (read-only)

## Acceptance

- [cpu] `node tools/net/avatar-check.mjs packages/saltline/public/avatars/*.glb` exits `0` across all **10** required `V-ID-015` preset `.glb` files (`17/17` checks `PASS` per file), verified in `packages/saltline/src/avatars/presets.test.ts` (`V-ID-015`).
- [cpu] Unit tests in `packages/saltline/src/avatars/presets.test.ts` verify `TEAM_TINT_COLORS`, all `12` `FFA_ACCENT_COLORS`, `applyTintToAvatarRoot` on `'tint'` materials, `50 m` `_far` LOD switching, and zero paid/store fields (`V-ID-016`, `V-ID-018`).
- [cpu] Gameplay-invariance test equips every combination of the 10 body presets, 12 accents, heads, accessories, and skins on a simulated bot/player and confirms hit volumes, movement speeds, and footstep volumes/ranges are identical to default (`V-ID-018`).
- [gpu] Line-up screenshot of all 10 presets in `idle` pose (`V-ID-015`) and Old Gold vs Black screenshots at `100 m` at `12:00` and `22:00` (`V-ID-016`), verified on M5 Pro GPU verifier.
- [cpu] `pnpm test`, `pnpm -r typecheck`, and `pnpm verify:cpu` pass.

## Out of scope

- Any use of Blender (strictly forbidden by `AGENTS.md`).
- Weapon skin cycling & snapshot sync (`V-ID-017` — depends on `V-WPN-015` weapon models).
