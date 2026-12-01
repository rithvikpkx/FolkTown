# HANDOFF — high-fidelity Purdue map (paused 2026-12-01 ~00:15)

Read this first in a new session. Then read `docs/hifi-map.md` (contract), `docs/hifi/BRIEF.md`
(team brief) and each team's `docs/hifi/<group>.md` → "## Status (paused)" on its branch.

## The owner's request (verbatim intent)

- Use the photos in `/Users/rithvikpraveenkumar/Desktop/Purdue Campus map` (copied to
  `reference/desktop-campus-map/`) to build a **fully high-quality, high-fidelity, super-detailed 3D
  campus map** — **only the buildings that have pictures in that folder** for now; whole campus later.
- Branch **`high-fidelity-maps`** holds this version of FolkTown. End product: **a playable game**
  with the new map fully built.
- Use **subagents (Claude Opus, `Model: inherit`) for everything** to go fast.
- Get a **Vercel preview link** for `high-fidelity-maps` so the owner can play and approve it
  **before merging into `mvp`**. Never merge to `mvp`/`main` without approval.

## State of git

| Branch | SHA | Content |
|---|---|---|
| `high-fidelity-maps` (pushed) | d976982 | `mvp` + merged `origin/v2-walk` (WALC, Bell Tower, Union, Elliott, Memorial Mall hotspots, `?walk=1`), photo folder, `docs/campus-sim-references.md`, contract, brief, auto-registering `demo-hotspot.html`, `tools/hifi-poses/*.json` support in `tools/saltline-hotspot-shots.mjs` |
| `hifi/g1-core` | 34aba9d | Bell Tower module written (never run); fountain + mall research/measurements; WALC not started |
| `hifi/g2-southeast` | 130a924 | `loeb-fountain.js` written (never run) at Founders Park; union unchanged; Stewart/Hicks researched, not written |
| `hifi/g3-southwest` | 1ef3d88 | kit + `math.js` draft (never run); footprints for all 5; refs for math/armory |
| `hifi/g4-west` | dbd4097 | research, footprints, site plan, refs; no module code |
| `hifi/g5-farwest` | f0bc12f | footprint data for all 5, CC0 kit textures, refs; no module code |
| `hifi/g6-north` | 166792d | research, refs, CC0 textures, kit (untested); no module code |
| `hifi/g7-extras` | fe2500b | 3rd & West refs, kit `lib/g7-extras-kit.js`; partial `props-police.js` + `lib/g7-vehicles.js`; third-west/drum/tree/statue/bus designed in docs but not written |
| `hifi/integrator` | bdc203f | `hifi-campus` zone baked (`data/zones/hifi-campus.json`), OSM extra extract, bake takes zone arg, `facades.js` lazy/noFar, `ground.js` areas; `hifi/hotspots.js` loader + `hifi/farlayer.js` written but not run; **nothing wired into the game yet** |

All `hifi/*` branches are local (not pushed, to avoid 8 Vercel preview builds) and are backed up as
pushed tags `hifi-wip/<group>` on origin. Each branch is still checked out in the paused agent's
worktree at `~/.gemini/antigravity/worktrees/9e1b1782-afb1-490b-bdf3-f08c47cf8cc0/subagent-<Role>-self-<hash>/`
(`git worktree list`). Either reuse those paths, or free them first with
`git worktree remove --force <path>` and then `git worktree add <new path> hifi/<group>`. If a branch is
missing, restore it from the tag: `git branch hifi/<group> hifi-wip/<group>`. Never commit the
untracked `data/raw/apple-maps-walkthrough/` (1.4 GB).

**Vercel preview** (auto on push; Git-connected project `folktown`):
https://folktown-git-high-fidelity-maps-rithvikpkx-7614s-projects.vercel.app/ — currently shows the
base (no new buildings). Per-commit status: `gh api repos/rithvikpkx/FolkTown/commits/<sha>/statuses`.

## Corrections discovered (supersede `docs/hifi-map.md` where they differ)

- **Loeb Fountain** moved in 1993 to **Founders Park**: centre ≈ (-150.3, 252.7), plaza x -173..-133,
  z 236..270. Not at Hovde.
- **Recitation Building = today's Schleman Hall** (way/117147167, ≈ (-97, 165)); the photo showing it
  is **`tour-REC.jpg`** (University Hall + Recitation) — *not* Córdova. (-95, 224) is University Hall.
- **Third Street Suites = Winifred Parker Hall** (way/327303065). Wiley Hall from GIS 290.
- **Armory** is not castle-like: 2-storey brick front block with arched upper windows + drill hall with
  clay-tile gable roof, ridge monitor and a huge semicircular gable window.
- **Bell Tower**: rotated 48.9°, centre (0, 0.7), heights from Google mesh.
- **Stadium Mall** park centroid ≈ (-125, -334); Lambert does not frame the photo (skipped).
- **Slayter**: audience faces NW; the solid is the raised fieldstone platform (flat ground).
- **G7 placements**: drum rolled out at Hagle ≈ (-402, 5); diversity tree by CL50 ≈ (-59.8, 104.2);
  the statue's real site ≈ (-257, -818) is **outside** the baked region (z ≥ -750) → the integrator
  must extend `hifi-campus` south to about z -850 (or the statue moves; decide when resuming).

## Decisions taken (report to owner)

- Non-photo buildings stay as cheap massing for context/cover; `?massing=0` hides them.
- CityBus Center (downtown, off campus) excluded; a CityBus bus prop goes at a campus stop instead.
- Interior-only photos (Armory, Lawson, Hicks, Mackey, Stewart, CL50, WALC tour) → exteriors modelled
  from web references.
- Integrator plan: default `/` becomes the shooter on `hifi-campus` with rotating fight arenas and
  bots spawned near the player; `?zone=purdue-mall` keeps the old map; fast travel on `T`,
  `[`/`]`, `?at=<id>`.

## How to resume

1. `cd /Users/rithvikpraveenkumar/Codebox/Repos/FolkTown && git checkout high-fidelity-maps`.
2. For each team, create a worktree on its branch and launch one subagent (`Model: inherit`) with
   the team prompt from `docs/hifi/RESUME-PROMPTS.md`. Cap ~8 concurrent agents (16 GB M1).
   Git writes, network, headless Chrome/Vite need BypassSandbox.
3. When teams report, merge `hifi/*` into `high-fidelity-maps` (integrator first), fill viewpoints,
   build (`npx -y pnpm@12.18.0 --filter @folktown/saltline build`), run `node tools/saltline-check.mjs`
   and `PAGE='index.html?walk=1' node tools/saltline-check.mjs`, screenshot every building, playtest,
   consolidate ledgers into `docs/assets.md`, update `docs/build-status.md`, push, give the owner the
   preview link above. Do not merge to `mvp` until the owner approves.
