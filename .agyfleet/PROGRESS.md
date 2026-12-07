Status: IN_PROGRESS
Updated: 2026-12-07T05:26:00-05:00

## Done
- **Pass 1–30**: Bootstrapped `.swarm` (`880` requirements at `3c6fa189`), queued `T-0001`–`T-0037` (retiring `T-0015` to `blocked/` per Ojas's `DECISIONS.md`), synced Swarm batch 1 + Swarm batch 2 (`6c38afdd` — **7 tasks merged to `dev`, `26` requirements `MERGED`**) + Ojas's Combined Bake 2 (`f00424de`, world `d828b6a6`), and enforced all `DECISIONS.md` file boundaries.
- **Pass 31**:
  - Synced `origin/dev` (`f00424de`) and `origin/swarm`, verified `docs/final-vision.md` (`3c6fa189`) unchanged, ran `swarm.mjs reap` (no stale claims), and ran `vision-check --lint --scoreboard .swarm/SCOREBOARD.md` (`880/880` rows, `0` errors).
  - Read two new `DECISIONS.md` entries from Ojas (`2026-12-07`):
    1. `6354881b`: Floor-plan room-kit generator is top priority (ordinary buildings get generated interiors in ~10-building batches once Ojas's local generator lands, leaving out hero & claimed buildings; LIGHT review tier for generated & minor buildings; hero interiors keep full review). Note that Ojas's local agents still own `tools/plans/` & `src/campus/roomkit/` — do not queue a competing generator.
    2. `abbcfd94`: **No pattern-based kills, ever** (`no pkill, killall, pgrep | xargs kill` for anything; kill only explicit PIDs started by your own job after `ps -p <pid> -o command`; headless Chrome only via `tools/chrome.mjs` on GPU machines, never on `data`).
  - Audited newly completed **`T-0022`** (`ce2900d0`), **`T-0035`** (`dac221ba`), and **`T-0025`** (`bbc38842`) in `review/` (`review: 12` ready for Swarm batch 3!).
  - Queued **`T-0038`** (`P0`, `M`, CPU-only, `V-DES-001, V-DES-002, V-DES-005`): `Destruction material classes, collider classification and permanent invariants` (`packages/sim/src/saltline/destruction.ts`, `packages/sim/test/saltline/destruction.test.ts` — zero `touches` overlap with all `open`, `claimed`, and `review` tasks) keeping `open: 18` (`17` P0 + `1` P1).

## Next steps
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev` (watch for **Swarm batch 3** — up to 12 tasks! — and/or Ojas's room-kit generator landing on `origin/dev`).
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/` (`T-0015` stays retired — do NOT reopen!), worker notes, `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md` (once Ojas's room-kit generator lands on `dev`, check whether ordinary-building batches of ~10 with LIGHT review are ready to queue).
5. Keep claimable tasks (`swarm.mjs next`) steady in `15–18` (next P0 candidates once Batch 3 lands & `open` drops below `~16`: `V-NET-026` hit confirmation in `packages/netcode/src/client.ts`, `V-WPN-002..007` shared weapon handling/reload/spread/recoil/optics, `V-MODE-005..009` S&D / Battle Royale / Last Stand P0 mode rules).

## Decisions & gotchas
- **Owner decisions (`DECISIONS.md` 2026-12-07, Ojas)**:
  - **No pattern-based kills, ever**: never run `pkill`, `killall`, or `pgrep | xargs kill`; kill only an explicit PID started by your own job after `ps -p <pid> -o command`.
  - **Room-kit (`tools/plans/`, `src/campus/roomkit/`)**: Ojas's local agents own the generator (`T-0015` retired to `blocked/`); generated/minor buildings use LIGHT review; hero interiors keep full review.
  - Do NOT queue tasks touching `wang.js`, `lilly.js`, `airport-niswonger.js`, `airport-hangars.js`, `birck.js`, their `lib/` interiors, Ojas's listed exterior polish modules, or `tools/cpu-check.mjs` until Ojas removes the note in `DECISIONS.md`.
  - KTX2 stays opt-in. No Blender anywhere.
- **`audio.js` golden-trace gotcha**: `tools/net/golden-traces.mjs` patches `packages/saltline/src/game/audio.js` in memory (`"return A;"` before `ey()`) and `determinism.test.ts` checks `xE` bit-for-bit; put new spatial-audio helpers in `packages/saltline/src/audio/` rather than editing `xE` in `audio.js`.
- **Branch handling & server hygiene**: Stay on `agy/ft-planner` and merge `origin/dev`; never edit game files, never push `dev` or `main`; leave zero background processes running (`ps -u $USER -o pid,etime,args`).

## How to build / run / test
- Swarm status: `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs status`
- Claimable queue: `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs next`
- Vision & scoreboard lint: `node tools/vision-check.mjs --lint --scoreboard .swarm/SCOREBOARD.md`
