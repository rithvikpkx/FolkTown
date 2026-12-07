Status: IN_PROGRESS
Updated: 2026-12-07T08:52:07-05:00

## Done
- **Pass 1–49**: Bootstrapped `.swarm` (`880` requirements at `3c6fa189`), queued `T-0001`–`T-0056` (retiring `T-0015` to `blocked/` per Ojas's `DECISIONS.md`), synced Swarm batch 1 + Swarm batch 2 (`6c38afdd` — **7 tasks merged to `dev`, `26` requirements `MERGED`**) + Ojas's Fourth Combined Bake (`59e26882`, world `180e7fb9…`, `74,878` boxes), and enforced all `DECISIONS.md` rules.
- **Pass 50**:
  - Synced `origin/dev` (`59e26882`) and `origin/swarm`, verified `docs/final-vision.md` (`3c6fa189`) unchanged, ran `swarm.mjs reap` (no stale claims), and ran `vision-check --lint --scoreboard .swarm/SCOREBOARD.md` (`880/880` rows, `0` errors).
  - Audited newly completed **`T-0049`** (`99ffcb52` by `ft-worker-2`: connection quality HUD, interaction prompt, LOS nameplates, kill feed, 16-player Tab scoreboard & phase banners) and **`T-0050`** (`5da60632` by `ft-worker-1`: Esc pause menu, failure/toast cards, Machado CVD + CIEDE2000 colour-blind icons, directional captions & flash limiter) -> **`review: 31`**, while `ft-worker-2` claimed **`T-0056`**.
  - Queued **`T-0057`** (`P0`, `M`, CPU-only, `V-NPC-009, V-NPC-010, V-NPC-011, V-NPC-028, V-NPC-038, V-NPC-039, V-NPC-056`: `NPC perception, damage matrix, stand-in names, civilian safety and 24h schedule` in `packages/sim/src/saltline/npc-rules.ts`) and **`T-0058`** (`P0`, `M`, CPU-only, `V-NPC-013, V-NPC-014, V-NPC-016, V-NPC-019, V-NPC-023, V-NPC-024`: `Player-rule combat Bot AI, Easy/Normal/Hard tunings, fairness and anti-stuck` in `packages/sim/src/saltline/bot-combat-ai.ts`), keeping `open: 18` (`17` P0 + `1` P1) with **`0` pairwise `touches` overlaps across all 50 `open + claimed + review` tasks**.

## Next steps
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (watch for **Swarm batch 3** — up to 31 tasks! — and/or Ojas's Bake 5 landing on `origin/dev`).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired — do NOT reopen!), worker notes, `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Refill claimable tasks (`swarm.mjs next`) back to `17–18` as workers claim tasks (`V-NET-056` leetspeak/homoglyph word filter across client & server; `V-AUD-001` recorded campus audio provenance & zero-Saltline-harbour check; `V-VEH-048` online vehicle entry/exit/seats; `V-WPN-002..007, 010, 013, 017, 032` as soon as `T-0009` merges).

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
