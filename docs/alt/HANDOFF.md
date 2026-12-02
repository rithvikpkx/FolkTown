# Handoff: `high-fidelity-alternate` coordinator (2 Dec 2026, 21:50 ET)

## What we're building

FolkTown is a three.js/Vite Purdue FPS (package "Saltline"). Repo: https://github.com/rithvikpkx/FolkTown. The owner is Ojas (deshpao@purdue.edu).

**Goal:** a proper version of the whole Purdue campus plus bits of the surrounding area, on branch **`high-fidelity-alternate`**. It was branched off `high-fidelity-maps` at `b5ac4c2`.

**Branch rules:**
- `high-fidelity-maps` is Rithvik's branch. NEVER modify or push it.
- The two branches get compared at the end, so merge compatibility is not required.

**Quality bar:** the existing `third-west` and `walc` hotspot modules.

**Priorities, in order:**
1. **Exteriors and real streets with elevation.** This includes the uphill to Mackey and Ross-Ade.
2. **A 3D-ish, vibrant minimap.** This part is done.
3. **Interiors, ONLY after the exteriors are approved by the owner.** Build basic interiors from public floor plans for:
   - WALC (Rithvik's version exists; review and improve it)
   - Stewart
   - Elliott
   - two dorms
   - two dining halls

**Map extent** (from the owner's screenshot `docs/alt/img/extent.jpg`):
- Detailed area: x −3350…+800, z −1460…+2450 m from the Bell Tower.
- The NE off-campus houses and everything outside the detailed area can be low detail.

**Hero buildings:**
- the main academic buildings (10–15) and the libraries
- dorms (emphasise these)
- dining halls
- athletics
- the airport exterior
- the CoRec

**Owner's latest map reference:** an Apple Maps screenshot covering Ross-Ade and the golf courses down to the airport and S River Rd.
- It went to world, to check streets and junctions.
- It went to ui, as the style for an optional "atlas" mode in the `M` big map.

**Preview link:** Vercel auto-deploys every push.
- https://folktown-git-high-fidelity-alternate-rithvikpkx-7614s-projects.vercel.app/?at=union
- `?at=<hotspot-id>` jumps to a building.
- `Y` toggles fly mode, `M` opens the big map, `T` opens fast travel.

## Current state

**Integration worktree:** `/Users/ojas/Coding/FolkTown/.worktrees/high-fidelity-alternate`.
- `origin/high-fidelity-alternate` = **8eb0994** (Owen + Tarkington). This is what's live.
- Local HEAD = **4bbe391**, 3 commits ahead and NOT pushed. It is the merge of `alt/context` 9aada46 (summer trees, darker brick, landscape module).
- Its checks are unresolved:
  - `walk=1`: passed.
  - Default: failed twice. The first time was a CDP timeout. The second was `ready:false, frames:0`.
  - The machine had load average 9–12 with 11 agents rendering. `tools/saltline-check.mjs` only waits 20 s (80×250 ms) for `window.__ready`.
- **Next action:** re-run the default check on a quiet machine.
  - If it passes, push.
  - If it still fails, measure the load time. The full scene is ~3.7M tris at aerial poses, so this may need a perf pass.
- `docs/alt/HANDOFF.md` (this file) is uncommitted.

**All 11 subagents died at ~21:27 with `unknown model key MODEL_PLACEHOLDER_M402`**, a platform error. They cannot be resumed from a new session.

The one exception was academic-eng, which auto-resumed after a server restart at 21:53. It was told to commit its WIP, update `docs/alt/academic-eng.md`, and stop. Before spawning a new academic-eng agent, check `git -C .worktrees/alt-academic-eng log -1` and make sure nothing is still writing there.
- Spawn fresh agents, one per team.
- Point each at its existing worktree and its notes in `docs/alt/<team>.md`, plus `docs/alt/BRIEF.md` and `docs/alt/PLAN.md`.
- The old team list and conversation ids are in `/Users/ojas/.gemini/antigravity/brain/e2590313-958b-4437-a315-f5addbd1fb18/scratch/teams.md`. Their transcripts are readable if needed.

### Team branches (local only; worktrees at `.worktrees/alt-<team>`)

Dirty = number of uncommitted files at handoff time. **First action for each new agent: inspect `git status` and `git diff`, and commit the WIP before doing anything else.**

| Team | Branch head | Dirty | Merged into integration? | Status / next |
|---|---|---|---|---|
| ui | f1c2aff | 6 | Fly mode, 3D minimap, M map, polish: yes | WIP uncommitted: T-menu upgrade (`campus/alt/travel-menu.js`, `tools/alt-travel-test.mjs`, edits to `fly.js`, `hifi/index.js`, `hifi/viewpoints.js`). Finish it: categories, search, auto-include modules with a `view`, aerial viewpoints in fly mode. Then the Apple Maps-style "atlas" toggle in the M map. Verify the minimap on the full extent. |
| world | 36bc012 | 0 | Up to dbd7a91 | **36bc012 has the altitude-aware fog and sky-horizon fix (the owner's main complaint about the aerial view) and has NOT been merged.** Merge it next. Then: street junctions, furniture, streaming/perf, load time. Also check streets against the Apple Maps reference. |
| context | 994ee83 | 1 | Up to 9aada46 (local, unpushed) | 994ee83 adds baseball infields and foundation shrubs. Next: farmland/parks, perf pass. |
| academic-core | b95dc61 | 7 | **No. It sent READY**: Hovde, University Hall, Beering, Heavilon site (+ WIP Krannert/Wetherill) | Merge it. Then: Hovde wing hipped clay-tile roofs, Stanley Coulter, Wetherill/Brown, Krannert/Rawls/Lilly, Knoy. |
| academic-eng | 418008f | 11 | No | Has the Armstrong statue and Potter (POTR). Assigned: ARMS, POTR, BHEE+MSEE, ME, PHYS, FRNY, HAMP, DSAI, WANG. Review its shots and ask for READY. |
| dorms-north | 095a8ed | 61 | Owen + Tarkington: yes (live) | Large uncommitted WIP: Wiley/WDC, Ford, Cary. Commit it first. Also copy shots into `docs/alt/shots/dorms-north/`. |
| dorms-sw | de17bde | 1 | No | Hillenbrand + dining + South Hall, Earhart + dining, Shreve, Harrison, McCutcheon. |
| dorms-w | 47ce2c9 | 6 | No | Windsor split (Vawter/Warren/dining in `windsor.js`; Wood, Shealy, Duhme separate): renders clean at 50k tris. Was doing comparison rounds before READY. Then Meredith (+South), First Street Towers, Fowler, Hanley. The owner cancelled this agent once at 21:30; the reason is unknown, so ask the owner before relaunching. |
| athletics | d4abdb5 | 6 | No | Ross-Ade module started (`ross-ade.js`, `data/ross-ade.json`, `lib/alt-athletics-kit.js`). Also: Mackey upgrade, Brees, Kozuch/Mollenkopf, Holloway, Lambert. **Elevation: uphill to Mackey and Ross-Ade.** |
| airport | e8d029f | 5 | Airfield (abfb481): yes | e8d029f has a fix (landside strip excluded from field clear). Next: terminal, tower, Niswonger/SimCenter, hangars, aircraft. |
| fields-corec | 9c36bdd | 22 | CoRec + Aquatic Center (bb58984): yes (live) | 9c36bdd adds the Alexander Field hero. WIP: TREC, Hull, Rankin, NW venues, Bittinger, Folk, Schwartz. Was asked to commit shots to `docs/alt/shots/fields-corec/` and an Assets section. |

## Merge procedure (coordinator)

1. Merge into the integration worktree:
   ```sh
   cd .worktrees/high-fidelity-alternate
   git merge --no-ff -m "Merge alt/<team>: <what>" <sha>
   ```
2. Run the checks one at a time. Never run two in the same worktree at once:
   - `tools/hifi/ft-lock.sh node tools/saltline-check.mjs`
   - `PAGE='index.html?walk=1' tools/hifi/ft-lock.sh node tools/saltline-check.mjs`
   - Both must print `errors: []` and exit 0.
   - Optionally also run `node tools/alt-fly-test.mjs`.
3. `git push origin high-fidelity-alternate`. Only this branch; the `alt/*` branches stay local.
4. Review the team's shots in `docs/alt/shots/<team>/` against the WALC/third-west bar and real photos. Send critique.
5. Tell the owner briefly what's new on the link, with `?at=<id>` links.

## Key technical facts

- **Projection** (geo.ts), origin lat 40.42728706, lon −86.91406754:
  - `x = (lon + 86.91406754) * 84666.5`
  - `z = -(lat - 40.42728706) * 111195.1`
- **Hotspot modules** live at `packages/saltline/src/campus/hotspots/<id>.js` and are auto-discovered by `campus/hifi/hotspots.js`.
  - The contract is documented in `docs/hifi-map.md`.
  - A module's `view` sets its fast-travel spot.
  - Interiors use `lib/interior-kit.js` with `interiorBoxes`/`navOpen`.
- **World options:**
  - `?ctx=0`: old facades instead of context massing.
  - `?roads=0`: old roads.
  - `?minimap=2d`: 2D minimap fallback.
- **Tools:**
  - pnpm via `npx -y pnpm@12.18.0`.
  - `tools/hifi/ft-lock.sh` is the heavy-job lock (6 slots; waits while free memory is under 12%).
  - `gh` is not installed. Check Vercel status with `curl https://api.github.com/repos/rithvikpkx/FolkTown/commits/<sha>/statuses`.
- **Machine:** M5 Pro, 24 GB, 15 cores. Chrome is installed.
  - With 11 agents the machine overloads and checks time out. Consider running ≤6 agents.
- **Sizes and perf:** dist ~91 MB+ (before context veg and landscape). The frame is ~3.7M tris at aerial poses. Target 45 fps on M1-class hardware.

## Open items

1. Push 4bbe391 once the default check passes. Then merge world 36bc012 (the fog fix), then academic-core b95dc61.
2. Fold every team's Assets section (`docs/alt/<team>.md`) into `docs/assets.md`. Each entry needs the source URL, author, and licence or `needs-clearance`. The user rule in AGENTS.md requires this, and it has NOT been done yet.
3. Perf and load-time pass across all teams (world + context lead).
4. When the exteriors are done, give the owner an **exterior review point** and ask for approval. Only then start the interiors.
5. At the end: update the status in `docs/alt/PLAN.md` and optionally `git worktree remove` the team worktrees.

## Constraints (must keep)

- **Branches and checkouts:**
  - Never touch `high-fidelity-maps`.
  - Never touch the owner's main checkout `/Users/ojas/Coding/FolkTown`. It is on `v10-artifact` with uncommitted owner changes.
  - `.worktrees/` is in `.git/info/exclude`.
- **No Blender** (owner decision). Build assets in three.js code; downloaded GLBs are fine.
- **Assets:**
  - Any freely downloadable asset may be used. Record it in `docs/assets.md`.
  - No paywall, login, DRM or anti-scraping bypass, and no ripping assets from games.
- **Permissions:**
  - Never edit permission or sandbox config. Never bypass access controls.
  - The owner asked about removing permission prompts. I declined to change the config. The only fix that removes the prompts is the org admin enabling Turbo or auto-run, or the owner changing their own settings.
  - Agents should avoid unsandboxed requests unless truly needed.
- **Communication:** don't ask the owner about basic cd/grep/git commands. Keep updates concise, and post one each time something new reaches the link.
