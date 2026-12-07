<!-- updated 2026-12-07T13:23:20Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T08:22:00-05:00

## Current state & branch
- Role: `planner` (`SWARM_AGENT=ft-planner SWARM_ROLE=planner`)
- Workspace branch: `agy/ft-planner` synced with `origin/dev` (`59e26882`, Ojas's **Fourth Combined Bake**, world `180e7fb9…`, `74,878` boxes).
- Vision doc commit: `3c6fa189` (`880` requirements: `340` P0, `396` P1, `144` P2; `0` lint errors via `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md`).
- Queue snapshot:
  - `open`: **18** (`17` P0 + `1` P1: `T-0007`, `T-0008`, `T-0014`, `T-0019`, `T-0021`, `T-0024`, `T-0029`, `T-0036`–`T-0037`, `T-0042`, `T-0047`–`T-0054` — all 18 immediately claimable via `swarm.mjs next` with zero pairwise `touches` overlap across `open`, `claimed`, and `review`!)
  - `claimed`: **0** (both workers just finished tasks and will claim from the 18 open tasks on their next turn)
  - `review`: **28** (`T-0006`, `T-0009`–`T-0013`, `T-0016`, `T-0020`, `T-0022`–`T-0023`, `T-0025`–`T-0028`, `T-0030`–`T-0035`, `T-0038`–`T-0041`, `T-0043`–`T-0046` — zero pairwise overlap and zero file overlap with `59e26882`!)
  - `merged`: **2** (`T-0003`, `T-0005`), `done`: **5** (`T-0001`, `T-0002`, `T-0004`, `T-0017`, `T-0018`), `blocked`: **1** (`T-0015` retired — **never reopen**)
  - Scoreboard: `OPEN 781 · IN_PROGRESS 73 · MERGED 26 · VERIFIED 0 · REGRESSED 0`

## Done in Pass 48
- Synced `origin/dev` (`59e26882`) and `origin/swarm`, verified `docs/final-vision.md` (`3c6fa189`) unchanged, ran `swarm.mjs reap` (no stale claims), and ran `vision-check --lint --scoreboard .swarm/SCOREBOARD.md` (`880/880` rows, `0` errors).
- Audited newly completed **`T-0041`** (`35a1e4db` by `ft-worker-1`: Web Audio bus graph, `-16 ± 2 LUFS` / `<= -1 dBTP` offline 2-min TDM render, 10 HRTF categories + Doppler, 200 ms visibility fade & auto-recovery) and **`T-0046`** (`5b42e548` by `ft-worker-2`: `@folktown/shared/net` audible ranges `600m`/`300m` & `30/15/5m` + `20%` snow/grass reduction, 5-layer `>= 4`-variation weapon catalog, 7 combat cues, and 13-surface non-fallback footstep mapper) — both strictly within `touches` (**`review: 28`**).
- Queued **`T-0054`** (`P0`, `M`, CPU-only, `V-NET-009, V-NET-026, V-NET-028, V-NET-037, V-NET-038`): `Hit confirmation, playable latency flags, drop/takeover recovery and mid-match join` (`packages/netcode/src/client.ts`, `packages/netcode/src/reconnect.ts`, `packages/netcode/src/index.ts`, `packages/server/test/resilience-and-join.test.ts` — completely disjoint from `T-0012`), restoring `open: 18` (`17` P0 + `1` P1).

## Next steps (Pass 49)
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (watch for **Swarm batch 3** — up to 28 tasks! — and/or Ojas's Bake 5 landing on `origin/dev`).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired), `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Refill claimable tasks (`swarm.mjs next`) back to `17–18` as workers claim tasks (`V-MODE-003, V-MODE-005, V-MODE-006, V-MODE-007, V-MODE-008` P0 match phases, room settings, bot fill, team balance & tie/end rules in `packages/sim/src/saltline/mode-rules.ts`; `V-MODE-010..016` FFA/TDM/S&D/BR/Last Stand/Free Roam/Sandbox P0 mode rules; `V-WPN-002..007` shared weapon handling/reload/spread/recoil/optics).

## Decisions & constraints
- **Owner decisions (`DECISIONS.md` 2026-12-07, Ojas)**:
  - **No pattern-based kills, ever**: never run `pkill`, `killall`, or `pgrep | xargs kill`; kill only an explicit PID started by your own job after `ps -p <pid> -o command`.
  - **Room-kit (`tools/plans/`, `src/campus/roomkit/`)**: Ojas's local agents own `extract.mjs` (`reference/floorplans/` is local/gitignored on Ojas's Mac; `T-0015` retired); generated/minor buildings use LIGHT review; hero interiors keep full review.
  - Reserved/active Ojas files off-limits: `DECISIONS.md` list + Bake 3/4/5 active modules (`wang`, `lilly`, `airport-*`, `birck`, `union`, `hicks`, `hillenbrand`, `math`, `cl50`, `krannert`, `lawson`, `rawls`, `bhee`, `dsai`, `msee`, `lambert`, `phys`, `knoy`, `brown`, `elliott`/`ellt`, `stewart`, `arms`, `meredith-south`, `owen`, `tarkington`, `hampton`, `roomkit`, listed exterior polish hotspots) and `tools/cpu-check.mjs`.
  - KTX2 stays opt-in. No Blender anywhere.
- **`audio.js` golden-trace gotcha**: Never edit `xE` / `ey()` in `packages/saltline/src/game/audio.js` (`golden-traces.mjs` & `determinism.test.ts`).
