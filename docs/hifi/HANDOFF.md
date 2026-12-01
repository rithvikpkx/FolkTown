# HANDOFF: high-fidelity Purdue map (updated 2026-12-01 02:30)

**Status: complete, deployed and waiting for the owner's approval.** Start every new session by
reading this file. Then read `docs/build-status.md`, section "High-fidelity campus", for technical
detail, and `docs/assets.md`, section "High-fidelity campus", for credits and licences.

## 1. Where things stand

| Item | Value |
|---|---|
| Branch | `high-fidelity-maps`, pushed. HEAD is `c29e432` plus this docs commit |
| Preview (auto-deploys on push) | https://folktown-git-high-fidelity-maps-rithvikpkx-7614s-projects.vercel.app/ |
| Vercel status for a commit | `/opt/homebrew/bin/gh api repos/rithvikpkx/FolkTown/commits/<sha>/statuses --jq '.[0].state'` |
| `mvp` / `main` | **Not merged.** Merge only after the owner approves the preview |
| Team branches `hifi/g1-core … hifi/g7-extras`, `hifi/integrator` | Local only, never pushed, all fully merged into `high-fidelity-maps` |
| Team worktrees | Removed, except `../FolkTown-wt/g5-farwest`, which holds 832 KB of uncommitted raw Street View frames (`reference/hifi/g5-farwest/sv/`). It can be deleted with `git worktree remove --force` |
| Never commit | `data/raw/apple-maps-walkthrough/` (untracked, 1.4 GB) and `.env.local` |

## 2. How to play / URLs

- `/` is the shooter on the `hifi-campus` zone. Bots spawn near the player and the fight arenas rotate.
- `?walk=1` is walk mode: no bots, best for looking around.
- `?zone=purdue-mall` is the old map. `?walk=1&zone=mall-union` is the old walk.
- Fast travel:
  - `T` opens the menu (arrows or W/S, Enter to travel, Esc to close);
  - `[` / `]` cycle through the buildings;
  - `?at=<id>` starts at a building, e.g. `?walk=1&at=mackey`.
- Debug flags:
  - `?massing=0` hides the grey placeholder massing;
  - `?prewarm=0` disables texture prewarm;
  - `?bench=1` runs the benchmark tour;
  - `window.__travel(id)`, `window.__viewpoints` and `__hifi.warm` are available in the console.

## 3. What was built (33 viewpoint ids, all `built`)

Modules are in `packages/saltline/src/campus/hotspots/<id>.js` (auto-discovered), with team kits in
`hotspots/lib/`.

| Team | ids |
|---|---|
| G1 core | `belltower`, `walc`, `memorial-mall`, `engineering-fountain` |
| G2 southeast | `loeb-fountain` (at Founders Park), `union` (full rebuild), `stewart`, `hicks` |
| G3 southwest | `math`, `recitation` (Schleman Hall), `lawson`, `cl50`, `armory` |
| G4 west | `bcc`, `bechtel`, `hagle`, `honors` |
| G5 far west | `krach`, `cordova`, `tss` (Winifred Parker Hall), `wiley`, `windsor` |
| G6 north | `slayter`, `stadium-mall`, `mackey`, `cary-quad` |
| G7 extras | `third-west`, `props-statue` (Boilermaker statue at its real site, -257,-818), `props-drum`, `props-diversity-tree`, `props-police`, `props-citybus` |
| Pre-existing | `elliott` |

Integrator work (`campus/hifi/`):
- `index.js` wiring. Old built-in tower, fountain, WALC and plaza are suppressed when modules exist.
- `hotspots.js` loader. `groupBox()` ignores meshes under 5 cm, which fixed bounds stretching to the origin; distance culling at 650 m now works.
- `farlayer.js`.
- `viewpoints.js` and `viewpoints.json`: fast travel.
- `prewarm.js`: uploads every texture and compiles shaders behind the loading screen, which removed the texture-upload hitches.
- The zone `data/zones/hifi-campus.json` extends south to z ≈ -860 for the statue.

Per-team reports, with stats, ledgers and gaps: `docs/hifi/<team>*.md`. Render-vs-photo shots:
`docs/hifi/shots/<team>/`. Final verification shots for every id: `docs/hifi/shots/final/<id>.jpg`.

## 4. Verification results (final pass, 2026-12-01)

- `node tools/saltline-check.mjs`, plus `PAGE='index.html?walk=1'`, `?zone=purdue-mall` and
  `?walk=1&zone=mall-union`: all ready, with 0 console errors.
- `node tools/hotspot-holes.mjs`: union 0/0/0 and elliott 0/0/0 (union config updated to the G2 rebuild).
- All 33 viewpoints are at eye level on the ground, with nothing inside geometry.
- Bots spawn and path. No fall-through at the 6 sampled sites.
- Frame times at q=medium on the M1:
  - gameplay median 11 ms (about 91 fps), p99 24 ms;
  - bench tour median 15.8 ms, p99 46.6 ms, with occasional first-gunfight fx hitches, which are game code, not the map.
- dist is 68 MB, after removing about 8.8 MB of unused textures. campus/walk is still about 30 MB of old-walk and fallback textures, kept while `mall-union` exists.

## 5. Owner decisions (keep honouring)

- Model only buildings that have photos in `reference/desktop-campus-map/`. Others stay as massing.
- Buildings with only interior photos (Armory, Lawson, Hicks, Mackey, Stewart, CL50, WALC) get exteriors from web references.
- The CityBus Center (downtown) is excluded; bus props sit at the campus stops (Beering, McCutcheon).
- The statue stays at its real site; the zone was extended to z -860.
- Asset rules are in `AGENTS.md`: any freely downloadable asset is allowed. Ledger everything in `docs/assets.md` and mark unknown licences `needs-clearance`.
- Speed settings used: 2 render-vs-photo rounds for normal buildings, 3 or more for heroes. Merge and push after each accepted building so the preview keeps improving. Allow up to about 90% RAM use (ft-lock: 6 slots, at least 12% free).

## 6. Known gaps / possible next work

- Simplified rear and side faces where no photos exist: Wiley Dining Court, the Third & West west and south faces, the Córdova bay count, and the north and west faces of Bechtel and Lawson.
- No interiors; glass shows lit stand-in planes.
- Flat ground: no Slayter hill, no slope or stairs at the statue.
- Trees use one shared autumn mix (TSS should be summer green; species aren't real).
- Mackey: the SW entrance lacks the deep recess, flat canopy and dark door bank, and the dome ribs are texture only.
- Windsor: all 5 halls share one template, and dining-block heights are guesses.
- Statue: a generic MakeHuman figure, not the actual sculpt; the plaque is blank.
- Remaining shooter hitches come from the first fx, decal and enemy shader compiles (prewarming those needs game/fx code).
- Further dist trimming:
  - old-walk textures (`ground-far`, plaza brick) once `mall-union` is retired;
  - `belltower-scan*` (0.8 MB, opt-in `?tower=scan` only).
- `needs-clearance` items that ship in the game, listed in `docs/assets.md`:
  - the Union north-wing Street View tile;
  - the drum Purdue logo and lettering;
  - the Mackey sign and arch lettering;
  - the Memorial Mall plaque text;
  - the PUPD and CityBus marks;
  - the diversity-tree lettering.

  Repo-only items: the G5 `*-vs-sv.jpg` comparison shots, which contain Google frames.

## 7. Tooling and workflow (for any follow-up work)

- pnpm: `npx -y pnpm@12.18.0` (install with `--frozen-lockfile`). Build: `npx -y pnpm@12.18.0 --filter @folktown/saltline build`.
- `tools/saltline-check.mjs` runs the build itself. **Never run two checks in parallel**: they race on `dist/`.
- `tools/hifi/ft-lock.sh <cmd>`: a shared heavy-job lock for Chrome, Vite and builds (6 slots, waits while free memory is under 12%).
- `tools/hifi/set-views.py <viewpoints.json>`: the source of truth for fast-travel eyes, entered as `id: (eyeX, eyeZ, lookX, lookZ, centre)`, which it converts to yaw and distance. Edit the VIEWS dict rather than the JSON.
- `tools/hifi/batch.sh <team...>`: merges the `hifi/<team>` tips, applies the viewpoints, runs both checks one after the other, and pushes only if both pass.
- Shots and poses: `tools/saltline-hotspot-shots.mjs` with `tools/hifi-poses/<team>.json`; `tools/hotspot-sidebyside.py`.
- Other tools: Blender at `/opt/homebrew/bin/blender`; gh at `/opt/homebrew/bin/gh`.
- Coordinate system: origin at the Bell Tower centroid; x east, z south, metres (`docs/hifi-map.md`). Hotspot contract: `docs/hifi-map.md`.
- Antigravity permissions: this is an enterprise account and the admin has disabled Turbo mode. Allow rules are in `~/.gemini/config/config.json` (backups `.bak-20261201` and `.bak2-20261201`). Do not try to bypass the policy. Avoid `regex:` file-glob grants, which cause a "globs not supported" sandbox error.

## 8. Next steps when resuming

1. Ask the owner whether the preview is approved, or what to change.
2. If approved, merge `high-fidelity-maps` into `mvp`, only with explicit approval. Check the Vercel production deploy.
3. Otherwise, pick items from §6. For multi-building work, use one subagent per area on `hifi/<team>`
   worktrees (`git worktree add ../FolkTown-wt/<team> hifi/<team>`). Review each render-vs-photo
   side-by-side, then integrate with `tools/hifi/batch.sh`.
4. Optional cleanup, if the owner wants it: `git branch -d` each `hifi/*` branch (all are merged).

`docs/hifi/RESUME-PROMPTS.md` is historical: those team prompts were for resuming after the
00:15 pause and are finished.
