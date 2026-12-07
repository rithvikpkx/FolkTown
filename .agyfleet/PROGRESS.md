Status: IN_PROGRESS
Updated: 2026-12-07T00:37:00-05:00

## Done
- **Pass 1**: Bootstrapped `.swarm`, synced 880 vision requirements (`3c6fa189`), queued 16 non-overlapping P0 foundation tasks (`T-0001`–`T-0016`), and logged the owner deploy notice for `vex = 2.0` (`T-0007`).
- **Pass 2**:
  - Synced `agy/ft-planner` with `origin/dev` (`29f24d17` → `9a944799`), verified `docs/final-vision.md` unchanged (`3c6fa189`), and ran `swarm.mjs reap` (no stale claims).
  - Reviewed new entries in `.swarm/DECISIONS.md` (Ojas, `2026-12-07`: reserved hotspot/interior files + `tools/cpu-check.mjs`, `vex = 2.0` rebase after Ojas's Wang/Lilly/Niswonger/H6 re-bake, KTX2 stays opt-in, no Blender), `.swarm/QUESTIONS.md` (`ojas-local` on `follow-site.test.ts` load flakes), `.swarm/LOG.md` (`ft-integrator` on Linux `x86_64` test quirks + pure-Node collision bake need), and `.swarm/verify/2026-12-07-atharv-m5pro.md` (`ft-verifier-atharv` baseline report on `a7f98513`).
  - Added targeted notes to `T-0006` (`UM()` in `packages/saltline/src/game/common.js` for M1 Medium auto-detect) and `T-0007` (`tools/cpu-check.mjs` exclusion + rebase ordering after Ojas's re-bake).
  - Created 3 high-leverage non-overlapping tasks (`T-0017`–`T-0019`):
    - `T-0017` (`P0`, `S`): Fix CPU test gate flakes (`follow-site.test.ts`) and Linux `x86_64` failures (`runtime.test.ts` Xeon `cpuMHz`, `determinism.test.ts` 1-ULP `hypot`/arch check) (`V-DONE-007, V-NET-017`)
    - `T-0018` (`P0`, `M`): Pure-Node collision bake runner (`tools/net/collision-bake-node.mjs`) for Linux integration without Chrome (`V-NET-018`)
    - `T-0019` (`P1`, `S`, `gpu`): Record verifier machine, commit SHA & date in `docs/gpu-verify-report.md` + verifier queue tests (`V-OPS-024`)

## Next steps
1. Sync `agy/ft-planner` with `origin/dev`: `git fetch origin && git merge --no-edit origin/dev`.
2. Check `git log -1 --format=%h origin/dev -- docs/final-vision.md` against `3c6fa189`; run `scoreboard-sync` if changed.
3. Run `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs reap` and `status`.
4. Inspect `review/`, `merged/`, `done/`, `blocked/`, worker notes, `.swarm/verify/*.md`, `.swarm/QUESTIONS.md`, and `.swarm/DECISIONS.md`.
5. Keep `10–20` claimable tasks in `swarm.mjs next` (currently `17` open — do NOT exceed `20`; add new P0 tasks only as slots open up, respecting Ojas's excluded file list and KTX2 opt-in rule).

## Decisions & gotchas
- **Owner exclusions (`DECISIONS.md` 2026-12-07, Ojas)**: Do NOT queue tasks touching `wang.js`, `lilly.js`, `airport-niswonger.js`, `airport-hangars.js`, `birck.js`, their `lib/` interiors (`lib/alt-academic-eng-int-*.js`, `lib/alt-academic-core-lilly-interior.js`, `lib/h6-propulsion-interior.js`, `lib/niswonger-interior.js`, `lib/simcenter-interior.js`, `lib/birck-interior.js`, `lib/alt-dorms-north-kit.js`), exterior polish (`nelson.js`, `pfendler.js`, `smith.js`, `whistler.js`, `bittinger.js`, `folk-field.js`, `lib/alt-fields-corec-sports.js`, `ross-ade.js`, `airport-aircraft.js`, `airport-field.js`, `airport-terminal.js`), or `tools/cpu-check.mjs` until Ojas removes the note. KTX2 stays opt-in. No Blender anywhere.
- **Branch handling**: Stay on `agy/ft-planner` and merge `origin/dev` (`vercel.json` disables Vercel deploys on `agy/**`, `task/**`, and `swarm`). Never edit game files, never push `dev` or `main`.
- **Server hygiene**: Leave zero background processes running (`ps -u $USER`); never run Chrome/WebGL on `data.cs.purdue.edu`.

## How to build / run / test
- Swarm status: `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs status`
- Claimable queue: `SWARM_AGENT=ft-planner SWARM_ROLE=planner node tools/swarm/swarm.mjs next`
- Vision lint: `node tools/swarm/vision-lint.mjs docs/final-vision.md --release`
