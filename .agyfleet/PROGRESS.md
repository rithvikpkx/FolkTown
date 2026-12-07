Status: IN_PROGRESS
Updated: 2026-12-07T09:01:59-05:00

## Done
- **Pass 1–50**: Bootstrapped `.swarm` (`880` requirements at `3c6fa189`), queued `T-0001`–`T-0058` (retiring `T-0015` to `blocked/` per Ojas's `DECISIONS.md`), synced Swarm batch 1 + Swarm batch 2 (`6c38afdd` — **7 tasks merged to `dev`, `26` requirements `MERGED`**) + Ojas's Fourth Combined Bake (`59e26882`, world `180e7fb9…`, `74,878` boxes), and enforced all `DECISIONS.md` rules.
- **Pass 51**:
  - Synced `origin/dev` (`59e26882`) and `origin/swarm`, verified `docs/final-vision.md` (`3c6fa189`) unchanged, ran `swarm.mjs reap` (no stale claims), and ran `vision-check --lint --scoreboard .swarm/SCOREBOARD.md` (`880/880` rows, `0` errors).
  - Audited newly completed **`T-0056`** (`7a5bf48a` by `ft-worker-2`: 60 Hz warmup/live/scoreboard rollover, Open-Meteo & competitive clear-pinned room settings, TDM >=2 auto-balance, FFA +1/-1 & tie-breakers, 31-bot Mall Brawl 10 s attribution & 8v8 TDM rules) -> **`review: 32`**, while `ft-worker-1` claimed `T-0053` and `ft-worker-2` claimed `T-0055`.
  - Queued **`T-0059`** (`P0`, `M`, CPU-only, `V-INT-026, V-INT-027, V-INT-029`: `Shared landmark effects table, 2-boost stack and 5 dining-court stations` in `packages/sim/src/saltline/landmark-effects.ts`) and **`T-0060`** (`P0`, `M`, CPU-only, `V-DES-007, V-DES-013, V-DES-020, V-DES-021, V-DES-022, V-DES-023, V-DES-024, V-DES-028`: `Server-authoritative destruction sync, <=64KB 20k-piece bitset, doors & landmarks` in `packages/sim/src/saltline/destruction-net.ts`), keeping `open: 18` (`17` P0 + `1` P1) with **`0` pairwise `touches` overlaps across all 52 `open + claimed + review` tasks**.

## Next steps
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (watch for **Swarm batch 3** — up to 32 tasks! — and/or Ojas's Bake 5 landing on `origin/dev`).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired — do NOT reopen!), worker notes, `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Refill claimable tasks (`swarm.mjs next`) back to `17–18` as workers claim tasks (`V-VEH-048` deterministic server vehicle entry/exit & simultaneous seat arbitration; `V-AUD-001` recorded campus audio manifest & zero-Saltline-harbour check; `V-UI-042, V-UI-044` >=14 px / 75–150% UI scale / >=4.5:1 contrast & keyboard/gamepad focus-ring menu audit; `V-WPN-002..007, 010, 013, 017, 032` weapon handling, projectiles, ammo resupply & rivet hammer).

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
