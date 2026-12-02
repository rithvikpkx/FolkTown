# Handoff: `high-fidelity-alternate` coordinator (session 2, 1 Dec 2026, 22:10 ET)

> **Session 3 update (22:20 ET, coordinator a364be23-144f-4363-8f6e-27239035c507).** All six wave 1 agents below died in a server restart at 22:12 and were relaunched as subagents of a364be23 (they report READY there): world 3705be03-76b7-48ce-b929-baf5d161844e, ui 9182c034-6f12-4f4c-a104-5ffab70facee, academic-core 9a75440b-7647-43e5-94f2-c4fca5da317e, academic-eng ef872a01-f8ee-4971-8b52-920d4fb5ef2a, athletics f146650e-9e86-4a73-9c11-7b4fea80ea5d, dorms-north 1fc32046-b035-4280-b8c2-253a068f2520. Owner approved dorms-w at 22:23 ("no holds barred"): relaunched as 8ec6b287-191e-428f-8fc4-7cf3c9d4b5b7 (7 agents running). Prompt template: `/Users/ojas/.gemini/antigravity/brain/a364be23-144f-4363-8f6e-27239035c507/scratch/common.md`. Merged and pushed at e3bb92a: context 994ee83, airport e8d029f, fields-corec 9c36bdd (checks: ready 9.2 s / 9.4 s, no errors). Pending critique for fields-corec when relaunched: Alexander Field outfield trees are autumn orange (rest of map is summer), turf lacks mowing pattern and the "Purdue" script behind home, grandstand roof canopy reads thin.

Replaces the session 1 handoff (21:50). The previous coordinator conversation was e2590313-958b-4437-a315-f5addbd1fb18. This session's coordinator was f53d4a63-50c6-4154-9f0f-8b3672957103.

## What we're building

FolkTown is a three.js/Vite Purdue FPS (package "Saltline"). Repo: https://github.com/rithvikpkx/FolkTown. The owner is Ojas (deshpao@purdue.edu).

**Goal:** a proper version of the whole Purdue campus plus bits of the surrounding area, on branch **`high-fidelity-alternate`** (branched off `high-fidelity-maps` at `b5ac4c2`).

**Branch rules:**
- `high-fidelity-maps` is Rithvik's branch. NEVER modify or push it.
- The two branches are compared at the end; merge compatibility is not required.

**Quality bar:** the existing `third-west` and `walc` hotspot modules.

**Priorities, in order:**
1. Exteriors and real streets with elevation, including the uphill to Mackey and Ross-Ade.
2. A 3D-ish, vibrant minimap. Done (ui is adding the T menu and an atlas mode).
3. Interiors, ONLY after the owner approves the exteriors: WALC (review/improve Rithvik's), Stewart, Elliott, two dorms, two dining halls, from public floor plans.

**Map extent** (`docs/alt/img/extent.jpg`): detailed area x −3350…+800, z −1460…+2450 m from the Bell Tower. NE off-campus houses and everything outside is low detail.

**Hero buildings:** main academic buildings (10–15) and libraries, dorms (emphasise), dining halls, athletics, airport exterior, CoRec.

**Owner's Apple Maps reference** (Ross-Ade, golf courses, down to the airport and S River Rd) was sent to world (streets check) and ui (style for the "atlas" mode in the M map) in session 1. It is not in the repo; it is in the old world/ui transcripts (ids below), which the new agents were told to read.

**Preview:** Vercel auto-deploys every push to https://folktown-git-high-fidelity-alternate-rithvikpkx-7614s-projects.vercel.app/?at=union (`?at=<hotspot-id>` jumps to a building; `Y` fly, `M` big map, `T` fast travel).

## Current state

**Integration worktree:** `/Users/ojas/Coding/FolkTown/.worktrees/high-fidelity-alternate`. Local HEAD = origin = **e86d887** (pushed, live). Since session 1 this session added:
- 4bbe391: alt/context 9aada46 (summer trees, darker brick, landscape module), pushed after both checks passed.
- 7474e82: alt/world 36bc012 (altitude-aware fog + sky-horizon fix).
- 3ae1796: alt/academic-core b95dc61 (Hovde, University Hall, Beering, Heavilon site; WIP Krannert and Wetherill modules came along).
- e86d887: restored `docs/assets.md` (from `a747c15^`) plus a generated alt section; new `tools/alt-assets-ledger.py`; `tools/saltline-check.mjs` now honours `READY_MS` (default 20000) and prints `ready after: N ms`; session 1 handoff.
- Checks at e86d887's code: default passed (ready, 437 frames, no errors); walk=1 passed with ready after 10.9 s (an earlier walk run failed `ready:false` only because 6 agents were starting at the same time).
- The owner has NOT yet been told about the academic-core links beyond the session 2 chat message (hovde, university-hall, beering, heavilon-site were posted).

This handoff file is uncommitted in the integration worktree; commit it with the next merge.

## Team agents

**Wave 1 (spawned 22:03 by f53d4a63, running at handoff).** A server restart at 22:12 interrupted them; the platform said it would resume them automatically, so verify each one is actually moving (transcript tail) before assuming it is alive. They send `READY alt/<team> <sha>: ...` to coordinator id **f53d4a63-50c6-4154-9f0f-8b3672957103**, which will not reach a new session. So the new coordinator must:
1. Check if they are still alive (read the tail of each transcript at `/Users/ojas/.gemini/antigravity/brain/<id>/.system_generated/logs/transcript.jsonl` with read_file; the shell cannot read brain dirs). If a transcript stops moving for a long time or ends with a platform error, the agent is dead.
2. Watch branch heads (`git -C .worktrees/alt-<team> log --oneline -5`) and the transcripts for READY lines, since READY messages go to the old id.
3. If you relaunch an agent, give it your own conversation id as coordinator and tell it the previous agent's id so it can read that transcript. Don't run two agents on the same worktree.

| Team | Agent id (session 2) | Old id (session 1) | Head at 22:09 | Dirty | Assignment |
|---|---|---|---|---|---|
| world | 674f42fc-6fed-40d0-b2cd-bf21569ce54c | f3a2d601-b42b-45ba-bcb0-e914c31bca13 | 3ae1796 (merged integration) | 1 | **Perf/load-time lead for the whole map** (streaming/LOD of massing, trees, hotspots; far ring layer; defer work past `__ready`; bots limited to the player area; document a LOD convention in `campus/hifi/hotspots.js`; before/after numbers). Then junctions, road furniture (`hifi/roadfurn.js`), streets vs Apple Maps reference, uphill grade check. |
| ui | 67942fb0-4e39-402a-9e06-1b4f2d24c939 | ec5a9536-dacb-4425-981e-3631ca3320aa | bbc35b3 | 3 | Finish T menu (categories, search, auto-include modules with `view`, aerial viewpoints in fly mode); READY. Then Apple Maps-style atlas toggle in M map; READY. Verify minimap over full extent. |
| academic-core | 0dde4f92-724b-45b9-8e1b-f734ba9d6c8d | fb2aab9d-b4b3-4f33-8ce2-e76063bd5595 | f4d05d4 | 0 | Hovde hipped clay-tile wing roofs; Stanley Coulter; Wetherill + Brown Lab; Krannert/Parrish, Rawls, Lilly; Knoy. |
| academic-eng | 3ce60dac-700b-43a3-a76a-586acf9b6102 | b70e694e-e5fd-4842-a052-d69ce4dc14e3 | 031e448 | 1 | Nothing merged yet. Armstrong (+statue/plaza) and Potter first, READY; then BHEE+MSEE, ME, PHYS, FRNY, HAMP, DSAI, WANG. |
| athletics | ed78341b-17c6-4172-9793-0718eccf9a08 | 38a99fd1-1c4d-44b0-ab67-2be98bf13321 | a6a34f5 | 2 | Nothing merged yet. Ross-Ade (bowl, tower, hill/approach on terrain), READY; then Mackey upgrade, Brees, Kozuch, Mollenkopf, Holloway, Lambert. |
| dorms-north | de9dced5-3903-410a-b4d1-04824499bad6 | fc88feac-9c93-428e-bf27-94e0d5e2bee1 | 3017e0a | 0 | Owen + Tarkington live. Wiley + Wiley Dining, Ford Dining, Cary Quad (all wings). |

**Wave 2 (not yet started; launch as wave 1 agents finish, keeping ≤6 running).** Prompt template: `/Users/ojas/.gemini/antigravity/brain/f53d4a63-50c6-4154-9f0f-8b3672957103/scratch/common.md` (fill `{TEAM}`, `{OLDID}`, `{TASK}`; also tell them to export the npm env before saltline-check). The wave 1 prompts in the f53d4a63 transcript are good examples.

| Team | Old id | Head | Dirty | Next |
|---|---|---|---|---|
| context | 33a307c2-486e-49df-adcf-975d1235c60d | 994ee83 | 1 | 994ee83 (baseball infields, foundation shrubs) not merged. Then farmland/parks; perf pass with world. |
| dorms-sw | fc71a1bc-bbd9-4be0-9465-ba7622b67da4 | de17bde | 1 | Nothing merged. Hillenbrand + dining, Earhart + dining, Shreve, Harrison, McCutcheon (+ South Hall). |
| airport | 6b643604-562d-4c8c-8421-cb4821557aad | e8d029f | 5 | Airfield merged (abfb481). e8d029f (landside strip excluded from field clear) not merged. Then terminal, tower, Niswonger/SimCenter, hangars, aircraft. |
| fields-corec | 62c23026-cdbd-4c69-89f2-1949b20e2612 | 9c36bdd | 22 | CoRec + Aquatic Center live. 9c36bdd (Alexander Field) not merged. WIP: TREC, Hull, Rankin, NW venues, Bittinger, Folk, Schwartz. Commit shots to `docs/alt/shots/fields-corec/` and write an Assets section (it has only `fields-corec-helpers.md`). |
| dorms-w | 2d4a412c-1525-4e92-9190-6001847ece49 | 47ce2c9 | 6 | **Ask the owner before relaunching** (owner cancelled it at 21:30 in session 1, reason unknown; asked in session 2, no answer yet). Windsor split (Vawter/Warren/dining in `windsor.js`; Wood, Shealy, Duhme) renders clean at 50k tris; then Meredith (+South), First Street Towers, Fowler, Hanley. |

## Merge procedure (coordinator)

1. In the integration worktree: `git merge --no-ff -m "Merge alt/<team>: <what>" <sha>` (**BypassSandbox: true**, see environment).
2. Run the checks one at a time (never two in one worktree), each with BypassSandbox: true:
   ```sh
   cd .worktrees/high-fidelity-alternate && export npm_config_cache=/tmp/ft-npm npm_config_prefer_offline=true && tools/hifi/ft-lock.sh node tools/saltline-check.mjs; echo EXIT1=$?; PAGE='index.html?walk=1' tools/hifi/ft-lock.sh node tools/saltline-check.mjs; echo EXIT2=$?
   ```
   Both must print `errors: []` and exit 0. If `ready:false`, re-run with `READY_MS=90000` to measure load time. Over 20 s on a quiet machine is a real perf regression: send it to world. Optionally `node tools/alt-fly-test.mjs`.
3. `python3 tools/alt-assets-ledger.py` (regenerates the alt section of `docs/assets.md` from `docs/alt/*.md` Assets sections and `reference/alt/*/sources.txt`), commit.
4. `git push origin high-fidelity-alternate` (BypassSandbox: true). Only this branch; `alt/*` stay local.
5. Review the team's shots in `docs/alt/shots/<team>/` against the WALC/third-west bar and real photos; send critique to the team agent.
6. Tell the owner briefly what's new, with `?at=<id>` links (`<id>` = hotspot module filename).

## Environment (learned this session)

- **Sandbox:** shell commands run sandboxed by default.
  - `~/.npm` is not writable from the sandbox. `/tmp/ft-npm` holds a copy of the npx cache; `export npm_config_cache=/tmp/ft-npm npm_config_prefer_offline=true` makes `npx -y pnpm@12.18.0 ...` builds work sandboxed. If `/tmp/ft-npm` is gone, recreate it with `mkdir -p /tmp/ft-npm && cp -R ~/.npm/_npx /tmp/ft-npm/`.
  - Headless Chrome (saltline-check, shots) needs a debug port, so it must run with BypassSandbox: true.
  - Git writes (merge, commit) fail sandboxed (`.git` is protected, e.g. `ORIG_HEAD.lock: Operation not permitted`); run with BypassSandbox: true. Read-only git works sandboxed. Push also needs bypass (network).
  - Brain dirs of other conversations: the shell cannot read them; the read_file tool can.
- **Machine:** M5 Pro, 24 GB, 15 cores. Keep ≤6 agents. `tools/hifi/ft-lock.sh` = heavy-job lock (6 slots; waits while free memory < 12%). Load was ~9.5 at 22:09 with 6 agents.
- `gh` is not installed. Vercel status: `curl https://api.github.com/repos/rithvikpkx/FolkTown/commits/<sha>/statuses`.

## Key technical facts

- **Projection** (geo.ts), origin lat 40.42728706, lon −86.91406754: `x = (lon + 86.91406754) * 84666.5`, `z = -(lat - 40.42728706) * 111195.1`.
- **Hotspot modules:** `packages/saltline/src/campus/hotspots/<id>.js`, auto-discovered by `campus/hifi/hotspots.js`; contract in `docs/hifi-map.md`; a module's `view` sets its fast-travel spot; interiors use `lib/interior-kit.js` (`interiorBoxes`/`navOpen`).
- **World options:** `?ctx=0` old facades, `?roads=0` old roads, `?minimap=2d`, `?haze=<n>`.
- **Sizes/perf:** dist ~91 MB+ (before context veg and landscape); ~3.7M tris at aerial poses; target 45 fps on M1-class hardware. Page ready ~11 s at e86d887.
- Team rules for agents: `docs/alt/BRIEF.md`; plan and ownership: `docs/alt/PLAN.md`; per-team notes: `docs/alt/<team>.md`.

## Open items

1. Collect READY milestones from wave 1 (see "Team agents") and merge them.
2. Merge the unmerged committed fixes when their agents are relaunched or now: world is merged; context 994ee83, airport e8d029f, fields-corec 9c36bdd are committed and can be merged by the coordinator (check first; their worktrees have uncommitted WIP that is NOT included).
3. Launch wave 2 as slots free; get the owner's answer on dorms-w.
4. Re-run `tools/alt-assets-ledger.py` after every merge. Teams without an Assets section yet: academic-eng, athletics, dorms-north, dorms-sw, dorms-w, fields-corec (they were told to add one).
5. Note for the owner (already mentioned): the branch's `AGENTS.md` (inherited from Rithvik's a747c15) says "do not maintain asset ledgers", contradicting the owner's rule; the owner's rule was followed. Don't edit `AGENTS.md` unless the owner asks.
6. Perf and load-time pass (world lead, context helps).
7. When exteriors are done: give the owner an **exterior review point** and ask for approval. Only then start interiors.
8. At the end: update status in `docs/alt/PLAN.md`; optionally `git worktree remove` the team worktrees.

## Constraints (must keep)

- Never touch `high-fidelity-maps`. Never touch the owner's main checkout `/Users/ojas/Coding/FolkTown` (on `v10-artifact` with uncommitted owner changes). `.worktrees/` is in `.git/info/exclude`.
- No Blender (owner decision). three.js code assets; downloaded GLBs are fine.
- Any freely downloadable asset may be used; record it in `docs/assets.md` (URL, author, licence or `needs-clearance`). No paywall, login, DRM or anti-scraping bypass; no ripping from games.
- Never edit permission or sandbox config; never bypass access controls. The owner asked about removing permission prompts; declined. Only the org admin (Turbo/auto-run) or the owner's own settings can change that. Use BypassSandbox only for the single command that needs it (Chrome, git writes, push).
- Communication: don't ask the owner about basic cd/grep/git. Keep updates concise; post one each time something new reaches the link.
