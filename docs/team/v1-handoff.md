# FolkTown v1: handoff for Atharv's and Ojas's agents

From Rithvik, 2 Dec 2026, 21:10 EST. Give this whole file to your agent. Part 1 is for both agents. Then do **only your own part**: Part 2 is Atharv's, Part 3 is Ojas's. Part 4 says what to report back.

> [!NOTE]
> **Update from Atharv, 3 December 2026.** The branch workflow in Part 1 still holds with one change: `v1-release` and `high-fidelity-alternate` were deleted after `main` held every commit of theirs, so branch off `main`, merge into `dev`, test on the dev preview, then merge `dev` into `main`. Part 2's server deploy is done: the server runs `main` with world `dfca46d7…` (re-baked that evening for the collision corrections and on 4 December for the bench fix, see `docs/build-status.md`), and online play works on the site. The rules on secrets, the Collision bake, the deploy budget and force-pushing still hold.

> [!NOTE]
> **Update from Atharv, 5 December 2026.** You no longer wait for a server deploy to test online. On `dev` and every branch cut from it, the `dev` preview plays on a server that follows `dev` by itself, and any other branch gets a server with `pnpm test-server up` (push the branch first; `pnpm test-server down` gives it back). **Agents: ask the person you work with whether to start one when they want to try a branch online.** No key is needed, only push access. The details are in `docs/multiplayer.md`, "The dev server" and "Test servers". Only the live server, for a release to `main`, is still deployed by hand.

Background reading in this folder, not instructions: [diagnosis-2026-12-01.md](diagnosis-2026-12-01.md) (why the project took longer than a weekend) and [zone1-plan-draft.md](zone1-plan-draft.md) (an unapproved plan from before the merge).

---

## Part 1: what changed (both agents read this)

### The release
- Everything from `multiplayer` (779056f), `high-fidelity-alternate` (e137e6e) and `personalize-game` (7affe66) is merged into **`v1-release`**.
- It is tagged **`v1.0.0`**: https://github.com/rithvikpkx/FolkTown/releases/tag/v1.0.0
- Repo: https://github.com/rithvikpkx/FolkTown

| Ref on GitHub | Points at | Notes |
|---|---|---|
| `main` | `b2a5599` | **Vercel production now builds from `main`** (it used to be `mvp`). https://folktown.vercel.app |
| `dev` | `b2a5599` | Test branch. Preview: https://folktown-git-dev-rithvikpkx-7614s-projects.vercel.app |
| `v1-release` | `b2a5599` + 1 docs-only commit (this folder) | Base for all new work. `dev` and `main` pick the docs up at the next merge |
| `multiplayer` | `779056f` | Kept, already merged into v1 |
| `high-fidelity-alternate` | `e137e6e` | Kept, already merged into v1 |
| `mvp` | `d37458f` | Old production branch. Leave it alone |
| ~~`high-fidelity-maps`~~, ~~`personalize-game`~~, ~~`hifi-wip/*` tags~~ | | **Deleted** (all were fully merged; Rithvik keeps a backup bundle) |

### Merge decisions (already made, don't undo them)
- Where both versions of a building existed, **Ojas's version was kept**, with one exception: **Stewart Center (exterior and walk-in interior, `campus/hotspots/stewart.js`) is Rithvik's.**
- Rithvik's WALC and Armory interiors are in. Hicks and the Union/PMU are Ojas's.
- Ojas's whole-campus map, minimap (M), fast travel (T) and flying (Y) are in.
- The server's collision bake was ported to Ojas's two-level terrain (bake version 2), and the campus was re-baked. **The world id is now `7c470831…`** (sha256 in `packages/saltline/public/campus/hifi/collision.json`).
- `VEX_DEFAULT = 1.5` in `packages/saltline/src/campus/terrain.js`.

### The workflow from now on
1. Branch off **`v1-release`**, or merge it into your branch first.
2. Merge finished work into **`dev`**, then test it on the `dev` preview.
3. When it works, merge `dev` into **`main`**, which is production.
4. Never push straight to `main`.

### Vercel deploy budget (important)
- The free plan allows **100 deployments per rolling 24 h** across the whole repo. **98 were used** as of 21:01 EST on 2 Dec: `multiplayer` 86, `high-fidelity-alternate` 10, `main` 1, `dev` 1.
- Slots free up at 03:11, 03:15, 03:23, 03:30 and 03:34 EST on 3 Dec, and the next one at 12:29.
- Past the limit, pushes still reach GitHub, but **Vercel builds nothing**, and that includes production.
- Every push to any branch costs 1. Tags and branch deletions cost nothing.
- **So:** push only when someone needs a preview. Batch your commits, and keep WIP branches local.
- Limiting which branches deploy (`git.deploymentEnabled` in `vercel.json`) is a team decision. Propose it to Rithvik; don't change it yourself.

### Rules for agents
- Never print, paste or commit `.env*` files, the panel API key, TLS keys or tokens.
- Never hand-edit `collision.bin.gz` or `collision.json`. Regenerate them with the bake tool.
- Don't touch `mvp`. Don't force-push `main`, `dev` or `v1-release`.
- Assets follow `AGENTS.md`:
  - Freely download what exists.
  - No paywall, login, DRM or anti-scraping bypass, and no ripping from commercial games.
  - Generate in code only what has no asset.
- **Map changes now affect online play.** The server simulates the map from the collision bake. If the colliders change and the bake isn't regenerated, online hits and movement disagree with what players see. A new bake changes the world id, and then the server must be redeployed before the site, or every client gets "The map has been updated" (close code 4003). The full procedure is in `docs/merging-multiplayer.md`, steps 1–5.

### Sync your local clone first (both agents)
```sh
git fetch origin --prune
git tag -l 'hifi-wip/*' | xargs -n1 git tag -d     # these tags were deleted on GitHub
git fetch origin --tags                             # gets v1.0.0
git branch -vv | grep ': gone]'                     # local branches whose remote was deleted; delete them unless they hold unpushed work
pnpm install                                        # v1 adds packages (netcode, sim, server)
```

---

## Part 2: Atharv's agent

**Goal:** online play works on production and on `dev` with the v1 map. Right now, only single-player works.

### 1. The game server is unreachable: find out why
At 21:09 EST on 2 Dec, `https://folktown.duckdns.org:8624/healthz` (82.38.134.56) gave **connection refused**. Earlier the same day it was up, running the old world `ebf3533d`.
- Check the server on the panel: state, crash logs, RAM.
- Even once it's back up, it would reject v1 clients with 4003 until step 3 is done.

### 2. Allow the `dev` preview's origin
`tools/net/deploy-danbot.mjs` → `allowedOrigins()` builds the server's `ALLOWED_ORIGINS` from `.env.deploy`. Check which case applies **without printing the file's other values**:
- **`ALLOWED_ORIGINS` is set:** it is used verbatim. Append `https://folktown-git-dev-rithvikpkx-7614s-projects.vercel.app`.
- **Otherwise:** the server's defaults are used, which include `https://folktown.vercel.app`, plus `ALLOWED_ORIGINS_EXTRA`.
  - If `ALLOWED_ORIGINS_EXTRA` already contains `https://folktown-*-rithvikpkx-7614s-projects.vercel.app` (`pnpm net:setup` adds it when given the Vercel project), the dev preview is already covered.
  - If not, add that pattern, or the exact dev URL, to `ALLOWED_ORIGINS_EXTRA`.

### 3. Deploy the server from `v1-release`
- Use a clean checkout of `v1-release` at `b2a5599` or later, on the machine that has `.env.deploy` and the TLS files.
  ```sh
  git switch v1-release && git pull --ff-only
  pnpm install --frozen-lockfile
  pnpm test                          # expect 1500 passed, 3 skipped
  node tools/net/collision-bake.mjs --check
  pnpm deploy:server
  ```
- It uploads the bundle and the collision files from `packages/saltline/public/campus/hifi/`.
- **Done when** `/healthz` reports `world` starting `7c470831`.
- The v1 bake is 11.1 MB compressed (it was 512 KB). In a local soak, server memory peaked at **275 MB** (207 MB settled), against 111 MB before.
  - Give the server **at least 512 MB of RAM**. The deploy script warns below that.
  - Watch memory for the first hour.
- The Vercel site is already deployed with world `7c470831`. Don't push anything to make Vercel rebuild it.

### 4. Verify online play
```sh
PAGE='https://folktown.vercel.app/?room=' READY_MS=60000 tools/hifi/ft-lock.sh node tools/saltline-check.mjs
PAGE='https://folktown-git-dev-rithvikpkx-7614s-projects.vercel.app/?room=' READY_MS=60000 tools/hifi/ft-lock.sh node tools/saltline-check.mjs
```
- An empty `room=` takes Quick Play. Both commands must exit 0.
- Then do one real two-person game on https://folktown.vercel.app with a friend.

### 5. Move your branch onto v1
- `multiplayer` (779056f) is an ancestor of `v1-release`, so it fast-forwards.
- After step 3, the `multiplayer` preview (old world) can't play online until you do this.
- Prefer doing new work on branches off `v1-release` and merging them into `dev`.
- If you still want `multiplayer`, fast-forward it **once there's deploy budget** (after 03:34 EST on 3 Dec): `git push origin v1-release:multiplayer`.
- Your branch made 86 of the last 98 deployments. Please push much less often, and batch commits.

### 6. Small doc fix (bundle it with your next real commit, not alone)
`docs/merging-multiplayer.md` still says production builds from `mvp`. It now builds from **`main`**, via `dev`.

### 7. Next job, after 1–6 work: the v1 frame rate (known gap 111 in `docs/known-gaps.md`)
- On an M1, two-tab tests drew 31–34 fps per tab on v1, against 41–44 on your pre-merge build.
- The two-tab check (`node packages/saltline/test/net/check-tabs.mjs`) passes 18/21 on v1 against 21/21 on your build. The second tab's smoothed RTT and puppet smoothness fail.
- The first join can freeze for 6–10 s. If the tab closes during the freeze, the server holds the seat for resume.
- Decoding the bake takes about 40 + 78 ms, so the freeze is rendering, not decoding.
- Measure with `pnpm net:perf` and the two-tab check, find where the time goes, and send Rithvik and Ojas the numbers before changing map code. Ojas's side owns the map's cost.

---

## Part 3: Ojas's agent

**Goal:** Ojas's teams carry on from v1 without undoing the merge, and without breaking online play.

### 1. Move integration onto v1
- `high-fidelity-alternate` (e137e6e) is an ancestor of `v1-release`. In the integration worktree:
  ```sh
  git fetch origin --prune
  git switch high-fidelity-alternate
  git merge --ff-only origin/v1-release
  ```
- Push it only when a preview is needed, since each push costs a deployment.
- **Finished work goes into `dev`**, not `main`. Rithvik or Ojas merges `dev` into `main` after testing on the dev preview.
- The old constraint "never modify or push `high-fidelity-maps`" is moot: that branch is deleted.

### 2. Bring the unmerged `alt/*` WIP forward
These local branches were never merged or reviewed (table at the end of `docs/alt/HANDOFF.md`):

| Branch | Tip | State |
|---|---|---|
| academic-core | 253cadb | WIP |
| academic-eng | e917844 | WIP |
| airport | ce35fb9 | clean |
| athletics | a606f04 | clean |
| context | bffbddd | WIP |
| dorms-north | a4d5167 | WIP |
| dorms-sw | fe46972 | WIP |
| dorms-w | 516a44d | WIP |
| world | bf78839 | WIP |

`fields-corec` is already merged.

For each one:
1. Merge `v1-release` into it, or rebase onto it.
2. Review it as before.
3. Merge it into integration.

Expected conflicts and how to resolve them:
- **`packages/saltline/src/campus/hotspots/stewart.js`:** keep v1's version (Rithvik's Stewart). Don't replace it with an alt version. Remove "Stewart" from academic-core's unassigned list.
- **`campus/hifi/hotspots.js`, `arena.js`, `viewpoints.js`:** keep both sides' entries. v1 added Stewart, WALC, Armory and arena data the server uses.
- **`game/*`** (enemies, hands, hud, fx, audio, loop, render): v1 carries `personalize-game` and the multiplayer hooks. Keep v1's code and add yours on top.
- Never resolve a conflict in `collision.bin.gz` or `collision.json` by hand. Take either side, then re-bake (step 3).

### 3. Every merge that changes colliders needs a re-bake
Before anything goes into `dev`:
```sh
node tools/net/collision-bake.mjs --check         # passes = colliders unchanged, nothing else to do
```
If it fails:
1. Re-bake: `node tools/net/collision-bake.mjs`, which is the same as `pnpm net:bake`.
2. Commit **both** `collision.bin.gz` and `collision.json` together.
3. Re-record the campus golden trace: `node tools/net/golden-traces.mjs campus`, then `node tools/net/golden-traces.mjs --check`.
4. Run `pnpm test`. The bot, room and world tests use the bake.
5. If the bake's probes disagree with the live game, fix the exporter (`packages/saltline/src/net/bake-export.js`) or the sim (`packages/sim/src/saltline/`), never the bake files.
6. **Tell Atharv**: a new world id means he must redeploy the server right before it reaches `main`.

The bake runs headless Chrome. Use `tools/hifi/ft-lock.sh` and run one heavy job at a time.

### 4. The terrain-height decision (vex 1.5 or 2)
v1 ships `VEX_DEFAULT = 1.5`. `docs/alt/HANDOFF.md` lists the 1.5-versus-2 choice as still pending (the world team owed a comparison, `alt/world` bf78839).
- Ask Ojas to decide.
- **1.5:** nothing to do. Mark the decision made in `HANDOFF.md`.
- **2:**
  1. Change the constant.
  2. Re-bake (step 3).
  3. Re-record all golden traces. `course` and `harbour` may change too.
  4. Atharv redeploys the server.
- `?vex=` and `?flat=1` change only the client's terrain, so they must not be used online.

### 5. Performance: the map is now the main cost
v1 draws noticeably fewer frames than the old online build: 31–34 fps against 41–44 per tab on an M1, and the first join can freeze for several seconds (known gap 111). A good shooter needs this back.
- After the WIP is merged, look at draw calls, triangles and texture memory of the hotspot modules near the spawn Arenas (`campus/hifi/arena.js`, the `belltower` Arena first).
- Report numbers before cutting detail. Coordinate with Atharv, who is measuring the client side.

### 6. Update your docs
- Update `docs/alt/HANDOFF.md` and `docs/alt/PLAN.md` for the new state:
  - the base is v1;
  - finished work goes to `dev`;
  - the deploy budget;
  - the re-bake rule;
  - Stewart is Rithvik's.
- Bundle these with a real commit.

### 7. Open question for Ojas and Rithvik (agent: don't act on it)
- v1's `AGENTS.md` says "Do not track licences or maintain asset ledgers in the repo", but `docs/assets.md` and `tools/alt-assets-ledger.py` still exist.
- Don't edit `AGENTS.md` or delete the ledger until Ojas and Rithvik agree.

---

## Part 4: report back to Rithvik

Send a short message:
- **Atharv's agent:**
  - `/healthz` world id and server RAM;
  - what was wrong with the server;
  - both online checks' exit codes;
  - whether the two-person game worked;
  - whether `multiplayer` was fast-forwarded.
- **Ojas's agent:**
  - which `alt/*` branches were merged;
  - any conflicts resolved against v1;
  - whether a re-bake was needed (new world id, if any);
  - Ojas's vex decision;
  - what was pushed to `dev`.
- **Both:** deployments used.
