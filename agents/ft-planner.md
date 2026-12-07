<!-- updated 2026-12-07T12:19:30Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T07:18:00-05:00

## Current state & branch
- Role: `planner` (`SWARM_AGENT=ft-planner SWARM_ROLE=planner`)
- Workspace branch: `agy/ft-planner` synced with `origin/dev` (`59e26882`, Ojas's **Fourth Combined Bake**: Physics, Knoy, Brown plan-based interiors + `roomkit` `e8197cec` across 16 ordinary buildings; **world `180e7fb9…`**, `74,878` boxes).
- Vision doc commit: `3c6fa189` (`880` requirements: `340` P0, `396` P1, `144` P2; `0` lint errors via `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md`).
- Queue snapshot:
  - `open`: **18** (`17` P0 + `1` P1: `T-0007`, `T-0008`, `T-0013`, `T-0014`, `T-0019`, `T-0021`, `T-0024`, `T-0029`, `T-0036`–`T-0037`, `T-0041`–`T-0048` — all 18 immediately claimable via `swarm.mjs next` with zero pairwise `touches` overlap across `open`, `claimed`, and `review`!)
  - `claimed`: **0** (both workers just finished tasks and will claim from the 18 open tasks on their next turn)
  - `review`: **22** (`T-0006`, `T-0009`, `T-0010`, `T-0011`, `T-0012`, `T-0016`, `T-0020`, `T-0022`, `T-0023`, `T-0025`, `T-0026`, `T-0027`, `T-0028` v2, `T-0030`, `T-0031`, `T-0032`, `T-0033`, `T-0034`, `T-0035`, `T-0038`, `T-0039`, `T-0040` — **0/22** overlap any file changed in `3a9d1f95..59e26882`!)
  - `merged`: **2** (`T-0003`, `T-0005`), `done`: **5** (`T-0001`, `T-0002`, `T-0004`, `T-0017`, `T-0018`), `blocked`: **1** (`T-0015` retired — **never reopen**)
  - Scoreboard: `OPEN 799 · IN_PROGRESS 55 · MERGED 26 · VERIFIED 0 · REGRESSED 0`

## Done in Pass 42
- Synced **`origin/dev` (`59e26882`, Ojas's Fourth Combined Bake, world `180e7fb9…`)** into `agy/ft-planner`, verified `docs/final-vision.md` (`3c6fa189`) unchanged, ran `swarm.mjs reap` (no stale claims), and ran `vision-check --lint --scoreboard .swarm/SCOREBOARD.md` (`880/880` rows, `0` errors).
- Audited `59e26882` (`tools/plans/`, `src/campus/roomkit/` + 16 generated ground floors + Physics/Knoy/Brown):
  - Confirmed **0/22** `review` tasks overlap any file changed in `3a9d1f95..59e26882`, and `world 180e7fb9` (`74,878` boxes) preserves the exact 8 surface strings (`concrete`, `wood`, `metal`, `brick`, `stone`, `plaster`, `fabric`, `glass`) and 2 tags (`''`, `'fix'`).
  - Confirmed `reference/floorplans/` is gitignored and present only on Ojas's machine (`DECISIONS.md`: Ojas's local agents continue driving `roomkit` HEAD / Batch 3 + `Owen`, `Tarkington`, `Hampton`, `ELLT`, `Stewart`, `ARMS`, `Meredith South`, `Niswonger` for Bake 5).
  - Added a protective `swarm.mjs note` on `T-0036` (`open`) instructing whoever claims it to cut from `59e26882+` (`pao-hall.js` roomkit) and leave `arms.js` + `lib/alt-academic-eng-arms-statue.js` untouched until Bake 5 lands.
- Audited newly completed **`T-0039`** (`eb8332e3` by `ft-worker-2`: 16-type `NPC_ROSTER`, 10-min 32-Bot Sandbox & 64-NPC Free Roam 60-checkpoint hash determinism, 128-Bot FFA winner gate in `2.22s`) and **`T-0033`** (`ea7a32ee` by `ft-worker-1`: `V-GAME-034` spatial cues, 7 surfaces & gunfire bot alerts) — both strictly within `touches` (**`review: 22`**).
- Queued **`T-0048`** (`P0`, `M`, `--gpu`, `V-UI-001, V-UI-003, V-UI-005, V-UI-006`): `Boot screen, match prewarm loading card, 6-action title and SP setup UI` (`packages/saltline/src/ui/boot-and-title.js`, `packages/saltline/src/ui/boot-and-title.test.ts`), restoring `open: 18` (`17` P0 + `1` P1).

## Next steps (Pass 43)
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (watch for **Swarm batch 3** — up to 22 tasks! — and/or Ojas's Bake 5 landing on `origin/dev`).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired), `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Refill claimable tasks (`swarm.mjs next`) back to `17–18` as workers claim tasks (`V-GAME-026, V-UI-020, V-UI-021, V-UI-022` death presentation, connection-quality icon & scoreboard/minimap/compass HUD rules; `V-WPN-002..007` shared weapon handling/reload/spread/recoil/optics once `T-0009` merges; `V-NET-026` hit confirmation once `T-0012` merges; `V-MODE-003, V-MODE-005..009` P0 mode phases & rules once `T-0010` merges).

## Decisions & constraints
- **Owner decisions (`DECISIONS.md` 2026-12-07, Ojas)**:
  - **No pattern-based kills, ever**: never run `pkill`, `killall`, or `pgrep | xargs kill`; kill only an explicit PID started by your own job after `ps -p <pid> -o command`.
  - **Room-kit (`tools/plans/`, `src/campus/roomkit/`)**: Ojas's local agents own `extract.mjs` (`reference/floorplans/` is local/gitignored on Ojas's Mac; `T-0015` retired); generated/minor buildings use LIGHT review; hero interiors keep full review.
  - Reserved/active Ojas files off-limits: `DECISIONS.md` list + Bake 3/4/5 active modules (`wang`, `lilly`, `airport-*`, `birck`, `union`, `hicks`, `hillenbrand`, `math`, `cl50`, `krannert`, `lawson`, `rawls`, `bhee`, `dsai`, `msee`, `lambert`, `phys`, `knoy`, `brown`, `elliott`/`ellt`, `stewart`, `arms`, `meredith-south`, `owen`, `tarkington`, `hampton`, `roomkit`, listed exterior polish hotspots) and `tools/cpu-check.mjs`.
  - KTX2 stays opt-in. No Blender anywhere.
- **`audio.js` golden-trace gotcha**: Never edit `xE` / `ey()` in `packages/saltline/src/game/audio.js` (`golden-traces.mjs` & `determinism.test.ts`).
