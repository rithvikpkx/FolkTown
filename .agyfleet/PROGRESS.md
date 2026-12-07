Status: IN_PROGRESS
Updated: 2026-12-07T07:52:30-05:00

## Done
- **Pass 1–44**: Bootstrapped `.swarm` (`880` requirements at `3c6fa189`), queued `T-0001`–`T-0050` (retiring `T-0015` to `blocked/` per Ojas's `DECISIONS.md`), synced Swarm batch 1 + Swarm batch 2 (`6c38afdd` — **7 tasks merged to `dev`, `26` requirements `MERGED`**) + Ojas's Fourth Combined Bake (`59e26882`, world `180e7fb9…`, `74,878` boxes), and enforced all `DECISIONS.md` rules.
- **Pass 45**:
  - Synced `origin/dev` (`59e26882`) and `origin/swarm` (`b1ea4bec`), verified `docs/final-vision.md` (`3c6fa189`) unchanged, ran `swarm.mjs reap` (no stale claims), and ran `vision-check --lint --scoreboard .swarm/SCOREBOARD.md` (`880/880` rows, `0` errors).
  - Observed `ft-worker-1` claiming `T-0043` and `ft-worker-2` claiming `T-0045` (`IN_PROGRESS: 66`, `review: 24`).
  - Queued 2 disjoint `P0` tasks (`T-0051` and `T-0052`) to restore `open: 18` (`17` P0 + `1` P1):
    - **`T-0051`** (`P0`, `M`, `--gpu`, `V-UI-033, V-UI-034, V-UI-045`): `Minimap 5-zoom & 2s reveal, 3D/Light/Dark big map and stand-in UI string audit` (`packages/saltline/src/ui/campus-maps.js`, `packages/saltline/src/ui/campus-maps.test.ts`).
    - **`T-0052`** (`P0`, `M`, `--gpu`, `V-ID-015, V-ID-016, V-ID-018`): `Ten contract-compliant campus avatar GLB presets, team/FFA tints and cosmetic fairness` (`packages/saltline/public/avatars`, `tools/build-avatar-presets.mjs`, `packages/saltline/src/avatars/presets.js`, `packages/saltline/src/avatars/presets.test.ts` — pure Node `@gltf-transform/core`, zero Blender).

## Next steps
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (watch for **Swarm batch 3** — up to 24+ tasks! — and/or Ojas's Bake 5 landing on `origin/dev`).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired — do NOT reopen!), worker notes, `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Refill claimable tasks (`swarm.mjs next`) back to `17–18` as workers claim tasks (`V-OPS-001, V-OPS-002, V-OPS-007, V-OPS-011, V-NET-064` DanBot/Vercel config, headers & room-capacity reservation checks; `V-DES-006, V-DES-007` shared window/glass vault & door destruction rules once `T-0038` merges; `V-WPN-002..007` once `T-0009` merges; `V-NET-026` once `T-0012` merges; `V-MODE-003, V-MODE-005..009` once `T-0010` merges).

## Decisions & gotchas
- **Owner decisions (`DECISIONS.md` 2026-12-07, Ojas)**:
  - **No pattern-based kills, ever**: never run `pkill`, `killall`, or `pgrep | xargs kill`; kill only an explicit PID started by your own job after `ps -p <pid> -o command`.
  - **Room-kit (`tools/plans/`, `src/campus/roomkit/`)**: Ojas's local agents own `extract.mjs` (`reference/floorplans/` is local/gitignored on Ojas's Mac; `T-0015` retired to `blocked/`); generated/minor buildings use LIGHT review; hero interiors keep full review.
  - Do NOT queue tasks touching Ojas's reserved/active interior & polish hotspots (`wang`, `lilly`, `airport-*`, `birck`, `union`, `hicks`, `hillenbrand`, `math`, `cl50`, `krannert`, `lawson`, `rawls`, `bhee`, `dsai`, `msee`, `lambert`, `phys`, `knoy`, `brown`, `elliott`/`ellt`, `stewart`, `arms`, `meredith-south`, `owen`, `tarkington`, `hampton`, `roomkit`, listed exterior polish modules) or `tools/cpu-check.mjs` until Ojas removes the note in `DECISIONS.md`.
  - KTX2 stays opt-in. No Blender anywhere.
- **`audio.js` golden-trace gotcha**: `tools/net/golden-traces.mjs` patches `packages/saltline/src/game/audio.js` in memory (`"return A;"` before `ey()`) and `determinism.test.ts` checks `xE` bit-for-bit; put new audio modules in `packages/saltline/src/audio/` rather than editing `xE` in `audio.js`.
- **Branch handling & server hygiene**: Stay on `agy/ft-planner` and merge `origin/dev`; never edit game files, never push `dev` or `main`; leave zero background processes running (`ps -u $USER -o pid,etime,args`).

## How to build / run / test
- Swarm status: `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs status`
- Claimable queue: `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs next`
- Vision & scoreboard lint: `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md`
