---
id: T-0018
title: Pure-Node collision bake runner for Linux integration
priority: P0
size: M
vision: [V-NET-018]
needs_gpu: false
touches: [tools/net/collision-bake-node.mjs, tools/net/collision-bake-node.test.ts]
depends: []
owner: ft-worker-1
claimed_at: 2026-12-07T06:31:29Z
heartbeat: 2026-12-07T06:48:05Z
attempts: 0
branch: 
sha: 
created_by: ft-planner
created_at: 2026-12-07T05:36:53Z
---

# T-0018 · Pure-Node collision bake runner for Linux integration

## What to build

Build a pure-Node collision bake and verification runner `tools/net/collision-bake-node.mjs` (plus tests in `tools/net/collision-bake-node.test.ts`) so `ft-integrator` and cloud workers on `data.cs.purdue.edu` (Linux `x86_64`, no Chrome / no GPU) can bake and `--check` the campus collision world deterministically (`V-NET-018`).

**Important file boundaries (`.swarm/DECISIONS.md` & active tasks):**
- Do **NOT** edit `tools/cpu-check.mjs` (reserved by Ojas's local agents in `DECISIONS.md`).
- Do **NOT** edit `tools/net/collision-bake.mjs` (in `T-0007`'s `touches` list; you may import pure helpers like `makeProbes`, `parseArgs` from `tools/net/collision-bake.mjs` if helpful, or keep `collision-bake-node.mjs` self-contained).
- Do **NOT** commit changes to `packages/saltline/public/campus/hifi/collision.bin.gz` or `collision.json` on your task branch!

Concrete requirements:
1. **`tools/net/collision-bake-node.mjs` (`V-NET-018`)**:
   - Use Node's `node:module` `registerHooks` / `register` loader + minimal DOM/Canvas/Image/ImageData/fetch shims (see how `tools/cpu-check.mjs` lines 34–265 loads `packages/saltline/src/campus/index.js`, `terrain.js`, `hifi/hotspots.js` with `?bake=1&prewarm=0` / `?eager=1`, `collision-fixes.json`, `modes/nav.js`, and `net/bake-export.js` in pure Node without launching Chrome!).
   - Replicate the exact world build sequence that `?bake=1&prewarm=0` runs in the browser (`boot.js` / `campus/index.js` / `bake-export.js`) so the exported `FTCB` bake (`boxes`, `prisms`, `terrain`, `nav`, `spawns`, `arenas`) matches the browser bake:
     - Check against the currently committed `packages/saltline/public/campus/hifi/collision.bin.gz` and `collision.json` on `origin/dev`! Ideally `encodeBake` produces the **exact same SHA-256** (or if any subtle browser-vs-Node difference exists, diagnose and eliminate it so `node tools/net/collision-bake-node.mjs --check` agrees byte-for-byte with `collision.bin.gz`!).
   - Support CLI flags matching `collision-bake.mjs`:
     - default (write `collision.bin.gz` + `collision.json` after 2-run determinism check + 20,000 probes + 500 walks against `loadBake`);
     - `--check` (verify fresh pure-Node bake matches committed `collision.bin.gz` byte-for-byte + passes probes, without writing files);
     - `--once`, `--probes=N`, `--walks=N`, `--seed=N`, `--out-dir=<dir>` (so tests can write to a temp dir!).
2. **`tools/net/collision-bake-node.test.ts`**:
   - Runs `collision-bake-node.mjs` in `--check` mode (or two back-to-back in-process / `--out-dir` bakes with `--probes=2000 --walks=50`) in pure Node with zero Chrome processes, asserting:
     - two runs produce identical `SHA-256` bytes (`V-NET-018` reproducibility);
     - all seeded probes agree between live world and `loadBake(raw)` within `1 mm`;
     - matches the committed `collision.json` / `collision.bin.gz` on `origin/dev`!

## Read first

- `docs/final-vision.md` §12.2 (`V-NET-018`, lines 5219–5224)
- `tools/net/collision-bake.mjs`
- `packages/saltline/src/net/bake-export.js` and `packages/saltline/src/game/boot.js` (search for `bake`)
- `tools/cpu-check.mjs` (read-only! Do NOT edit `tools/cpu-check.mjs`)

## Acceptance

- [cpu] `node tools/net/collision-bake-node.mjs --check` runs in pure Node on Linux `x86_64` (`data.cs.purdue.edu`) with zero Chrome processes, passes 20,000 probes + 500 walks, and agrees with committed `collision.bin.gz` (`V-NET-018`).
- [cpu] Two pure-Node bake runs into temp dirs produce identical SHA-256 digests (`V-NET-018`).
- [cpu] `pnpm test`, `pnpm -r typecheck`, and `pnpm verify:cpu` pass.

## Out of scope

- Editing `tools/cpu-check.mjs`, `tools/net/collision-bake.mjs`, or committing `collision.bin.gz` / `collision.json`.

## Notes / handoff
- 2026-12-07T06:31:29Z ft-worker-1: claimed
