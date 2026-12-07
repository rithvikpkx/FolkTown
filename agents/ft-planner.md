<!-- updated 2026-12-07T12:54:15Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T07:52:30-05:00

## Current state & branch
- Role: `planner` (`SWARM_AGENT=ft-planner SWARM_ROLE=planner`)
- Workspace branch: `agy/ft-planner` synced with `origin/dev` (`59e26882`, Ojas's **Fourth Combined Bake**, world `180e7fb9…`, `74,878` boxes).
- Vision doc commit: `3c6fa189` (`880` requirements: `340` P0, `396` P1, `144` P2; `0` lint errors via `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md`).
- Queue snapshot:
  - `open`: **18** (`17` P0 + `1` P1: `T-0007`, `T-0008`, `T-0014`, `T-0019`, `T-0021`, `T-0024`, `T-0029`, `T-0036`–`T-0037`, `T-0041`–`T-0042`, `T-0046`–`T-0052` — all 18 immediately claimable via `swarm.mjs next` with zero pairwise `touches` overlap across `open`, `claimed`, and `review`!)
  - `claimed`: **2** (`T-0043` by `ft-worker-1`, `T-0045` by `ft-worker-2`)
  - `review`: **24** (`T-0006`, `T-0009`–`T-0013`, `T-0016`, `T-0020`, `T-0022`–`T-0023`, `T-0025`–`T-0028`, `T-0030`–`T-0035`, `T-0038`–`T-0040`, `T-0044` — zero pairwise overlap and zero file overlap with `59e26882`!)
  - `merged`: **2** (`T-0003`, `T-0005`), `done`: **5** (`T-0001`, `T-0002`, `T-0004`, `T-0017`, `T-0018`), `blocked`: **1** (`T-0015` retired — **never reopen**)
  - Scoreboard: `OPEN 788 · IN_PROGRESS 66 · MERGED 26 · VERIFIED 0 · REGRESSED 0`

## Done in Pass 45
- Synced `origin/dev` (`59e26882`) and `origin/swarm` (`b1ea4bec`), verified `docs/final-vision.md` (`3c6fa189`) unchanged, ran `swarm.mjs reap` (no stale claims), and ran `vision-check --lint --scoreboard .swarm/SCOREBOARD.md` (`880/880` rows, `0` errors).
- Observed `ft-worker-1` claiming `T-0043` and `ft-worker-2` claiming `T-0045` (`IN_PROGRESS: 66`, `open` dropped to `16`).
- Queued 2 completely disjoint `P0` tasks (`T-0051` and `T-0052`) to restore `open: 18` (`17` P0 + `1` P1):
  - **`T-0051`** (`P0`, `M`, `--gpu`, `V-UI-033, V-UI-034, V-UI-045`): `Minimap 5-zoom & 2s reveal, 3D/Light/Dark big map and stand-in UI string audit` (`packages/saltline/src/ui/campus-maps.js`, `packages/saltline/src/ui/campus-maps.test.ts`).
  - **`T-0052`** (`P0`, `M`, `--gpu`, `V-ID-015, V-ID-016, V-ID-018`): `Ten contract-compliant campus avatar GLB presets, team/FFA tints and cosmetic fairness` (`packages/saltline/public/avatars`, `tools/build-avatar-presets.mjs`, `packages/saltline/src/avatars/presets.js`, `packages/saltline/src/avatars/presets.test.ts` — pure Node `@gltf-transform/core` + `avatar-check.mjs` `17/17` validation, zero Blender).

## Next steps (Pass 46)
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (watch for **Swarm batch 3** — up to 24+ tasks! — and/or Ojas's Bake 5 landing on `origin/dev`).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired), `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Refill claimable tasks (`swarm.mjs next`) back to `17–18` as workers claim tasks (`V-OPS-001, V-OPS-002, V-OPS-007, V-OPS-011, V-NET-064` DanBot/Vercel config, headers & room-capacity reservation checks; `V-DES-006, V-DES-007` shared window/glass vault & door destruction rules once `T-0038` merges; `V-WPN-002..007` once `T-0009` merges; `V-NET-026` once `T-0012` merges; `V-MODE-003, V-MODE-005..009` once `T-0010` merges).

## Decisions & constraints
- **Owner decisions (`DECISIONS.md` 2026-12-07, Ojas)**:
  - **No pattern-based kills, ever**: never run `pkill`, `killall`, or `pgrep | xargs kill`; kill only an explicit PID started by your own job after `ps -p <pid> -o command`.
  - **Room-kit (`tools/plans/`, `src/campus/roomkit/`)**: Ojas's local agents own `extract.mjs` (`reference/floorplans/` is local/gitignored on Ojas's Mac; `T-0015` retired); generated/minor buildings use LIGHT review; hero interiors keep full review.
  - Reserved/active Ojas files off-limits: `DECISIONS.md` list + Bake 3/4/5 active modules (`wang`, `lilly`, `airport-*`, `birck`, `union`, `hicks`, `hillenbrand`, `math`, `cl50`, `krannert`, `lawson`, `rawls`, `bhee`, `dsai`, `msee`, `lambert`, `phys`, `knoy`, `brown`, `elliott`/`ellt`, `stewart`, `arms`, `meredith-south`, `owen`, `tarkington`, `hampton`, `roomkit`, listed exterior polish hotspots) and `tools/cpu-check.mjs`.
  - KTX2 stays opt-in. No Blender anywhere.
- **`audio.js` golden-trace gotcha**: Never edit `xE` / `ey()` in `packages/saltline/src/game/audio.js` (`golden-traces.mjs` & `determinism.test.ts`).
