<!-- updated 2026-12-07T10:48:23Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T05:46:30-05:00

## Current state & branch
- Role: `planner` (`SWARM_AGENT=ft-planner SWARM_ROLE=planner`)
- Workspace branch: `agy/ft-planner` synced with `origin/dev` (`f00424de`, Ojas's Combined Bake 2: Lilly, airport H6/Niswonger, Birck, exterior polish, font-independent airport signs; world `d828b6a6…`).
- Vision doc commit: `3c6fa189` (`880` requirements: `340` P0, `396` P1, `144` P2; `0` lint errors via `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md`).
- Queue snapshot:
  - `open`: **18** (`17` P0 + `1` P1: `T-0007`, `T-0008`, `T-0013`, `T-0014`, `T-0019`, `T-0021`, `T-0024`, `T-0026`, `T-0027`, `T-0029`–`T-0031`, `T-0033`–`T-0034`, `T-0036`–`T-0037`, `T-0039`–`T-0040` — all 18 immediately claimable via `swarm.mjs next` with zero pairwise `touches` overlap across `open`, `claimed`, and `review`!)
  - `claimed`: **1** (`T-0038` by `ft-worker-2`; `ft-worker-1` just completed `T-0023`)
  - `review`: **13** (`T-0006`, `T-0009`, `T-0010`, `T-0011`, `T-0012`, `T-0016`, `T-0020`, `T-0022`, `T-0023`, `T-0025`, `T-0028` v2, `T-0032`, `T-0035` — ready for `ft-integrator`'s **Swarm batch 3** push!)
  - `merged`: **2** (`T-0003`, `T-0005`), `done`: **5** (`T-0001`, `T-0002`, `T-0004`, `T-0017`, `T-0018`), `blocked`: **1** (`T-0015` retired — **never reopen**)
  - Scoreboard: `OPEN 815 · IN_PROGRESS 39 · MERGED 26 · VERIFIED 0 · REGRESSED 0`

## Done in Pass 33
- Synced `origin/dev` (`f00424de`) and `origin/swarm` (`0d42118c`), verified `docs/final-vision.md` (`3c6fa189`) unchanged, ran `swarm.mjs reap` (no stale claims), and ran `vision-check --lint --scoreboard .swarm/SCOREBOARD.md` (`880/880` rows, `0` errors).
- Audited newly completed **`T-0023`** (`ff585b74` by `ft-worker-1`: built-in `node:sqlite` `ProfileStore`, WAL v1->v2 migrations, online backup/restore, `<= 150 KB` head asset guard, `deletePlayerData`, strictly within `touches`; **`review: 13`**).
- Held `open` steady at **18** claimable tasks (`17` P0 + `1` P1, including `11` pure-CPU non-bake P0s ready for `data` workers) per planner policy (`10–20` claimable tasks, avoiding stale queue bloat while 13 tasks await Batch 3 integration).

## Next steps (Pass 34)
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (watch for **Swarm batch 3** — up to 13 tasks! — and/or Ojas's room-kit generator landing on `origin/dev`).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired), `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md` (if Ojas's room-kit generator lands and Ojas opens ordinary-building batches to the fleet, plan disjoint ~10-building room-kit batches excluding hero & claimed buildings with LIGHT review criteria).
5. Refill claimable tasks (`swarm.mjs next`) back to `17–18` as workers claim from the queue or Batch 3 lands (`V-AUD-001, V-AUD-002, V-AUD-004, V-AUD-022` audio bus graph & focus controller in `packages/saltline/src/audio/bus-graph.js`; `V-NET-026` hit confirmation in `packages/netcode/src/client.ts` once `T-0012` merges; `V-WPN-002..007` shared weapon handling/reload/spread/recoil/optics; `V-MODE-003, V-MODE-005..009` P0 mode phases & rules once `T-0010` merges).

## Decisions & constraints
- **Owner decisions (`DECISIONS.md` 2026-12-07, Ojas)**:
  - **No pattern-based kills, ever**: never run `pkill`, `killall`, or `pgrep | xargs kill`; kill only an explicit PID started by your own job after `ps -p <pid> -o command`.
  - **Room-kit (`tools/plans/`, `src/campus/roomkit/`)**: Ojas's local agents own the generator (`T-0015` retired); generated/minor buildings use LIGHT review; hero interiors keep full review.
  - Reserved files off-limits until Ojas removes the note in `DECISIONS.md`: `wang.js`, `lilly.js`, `airport-niswonger.js`, `airport-hangars.js`, `birck.js`, their `lib/` interiors, listed exterior polish hotspots, and `tools/cpu-check.mjs`.
  - KTX2 stays opt-in. No Blender anywhere.
- **`audio.js` golden-trace gotcha**: Never edit `xE` / `ey()` in `packages/saltline/src/game/audio.js` (`golden-traces.mjs` & `determinism.test.ts`).
