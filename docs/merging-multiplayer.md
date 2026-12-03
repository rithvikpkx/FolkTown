# Merging the multiplayer branch

> [!NOTE]
> **Done on 2 December 2026.** `multiplayer` (779056f), `high-fidelity-alternate` (e137e6e) and `personalize-game` (7affe66) are merged into `v1-release`, tagged `v1.0.0`. During the merge the Collision bake was ported to the map's two-level terrain (a 2 m grid and a 12 m ring, bake version 2), the deferred hotspot modules were added to the bake, and the campus was re-baked: world id `7c470831…`. The server was deployed from `v1-release` on 2 December at 21:35 ET (`/healthz` reports world `7c470831…`). `multiplayer` was then deleted from GitHub, since all of it is in `v1-release`; the guide is kept for reference. On 3 December the server was redeployed from `main` with the map team's re-bake (world `68d93502…`), and `dev`, `v1-release` and `high-fidelity-alternate` were deleted too: `main` is the only branch, so read "merge into `dev`, then `dev` into `main`" below as "merge into `main`". If the terrain's default height scale (`VEX_DEFAULT` in `campus/terrain.js`) changes, re-bake, re-record the golden traces and deploy again.

How to fold `multiplayer` into the merged codebase and get online play working on it. The full reference for online play is [multiplayer.md](multiplayer.md). The conflict lists below come from trial merges on 2 December 2026 at 19:19 ET, with `origin/high-fidelity-alternate` at e137e6e and `origin/personalize-game` at 7affe66. High-fidelity-alternate is still moving, so preview again before you merge (below).

## What the branch adds

- Online play for up to 16 players. A Node game server (`packages/server`) runs every Match at 60 Ticks a second and has the final say. The browser netcode (`packages/netcode`) predicts the local player and draws the others from Snapshots. Both speak the protocol in `packages/shared/src/net` and run the same rules from `packages/sim/src/saltline` (movement, weapons, hits, the Match, Bots, nav).
- Rooms and Seats, Quick Play, private and public Rooms, invite links, Resume tokens, Bots that fill a Room to 8 players, and server restarts that keep the Rooms.
- In Saltline: the **Online** button and the Play online drawer (`index.html`, `src/net/`), small hooks in game files marked `// net:`, and the Collision bake (`public/campus/hifi/collision.bin.gz` and `collision.json`), which the server and the browser both collide against.
- Tools in `tools/net/`, and root scripts: `server`, `deploy:server`, `net:*`.

Single-player plays as before. Every hook runs only online (`G.net`, `n.net`), or under `?bake=1` or `?core=shared`. Single-player sees two changes: the title screen gains the **Online** button, and Campus hotspots start building in a fixed order (see `hotspots.js` below).

## Merge order (a suggestion)

1. Fast-forward. `multiplayer` already contains `high-fidelity-maps` (it is about 120 commits ahead) and `mvp`, so either branch moves to it without a merge: `git switch high-fidelity-maps && git merge --ff-only origin/multiplayer`. Vercel builds production from `main` (until v1 it was `mvp`): finished work goes into `dev` first, and merging `dev` into `main` deploys the site. Do every merge and check locally and push once at the end: each push to any branch uses up one of Vercel's daily deployments (see [Hazards](#hazards)).
2. Merge `origin/high-fidelity-alternate`. It forked from high-fidelity-maps at b5ac4c2 and had 385 commits since at e137e6e, 154 of them merges.
3. Merge `origin/personalize-game`, one commit on top of `mvp`.
4. Merge any unpushed work.
5. Then do the steps in [After the map merge](#after-the-map-merge), once.

To see a merge's conflicts before you make it, without touching your checkout:

```sh
git fetch origin
git merge-tree --write-tree --name-only origin/multiplayer origin/high-fidelity-alternate
tree=$(git merge-tree --write-tree origin/multiplayer origin/high-fidelity-alternate | head -1)
git show "${tree}:packages/saltline/src/game/boot.js"    # the file with its conflict markers
```

Keep the quotes in `"${tree}:path"`: zsh reads `$tree:t…` as a modifier. To list every hook the branch adds: `git grep -n "net:" origin/multiplayer -- packages/saltline/src`.

## The 7 conflicts multiplayer causes

Trial merges into `multiplayer` give 15 conflicts with high-fidelity-alternate and 9 with personalize-game. 17 of them exist with or without `multiplayer` (listed at the end of this section). After the first merge, the second branch's list may shift a little.

With high-fidelity-alternate:

- **`packages/saltline/src/campus/hifi/hotspots.js`**, the hard one.
  - Multiplayer fetches every hotspot module at once but starts the builds one at a time: `BUILD_FIRST = ['union', 'mackey']`, then module-id order. Builds flatten and read `G.terrain`, so their start order decides the heightfield, and the Collision bake must reproduce it.
  - High-fidelity-alternate defers modules with `lod.defer` until the camera comes near (`?eager=1` builds them all).
  - To resolve, keep multiplayer's loop (`fail`, `run`, `loads`, `jobs`) and move the deferral test into it, after `const mod = await l.p`: a deferred module goes to `out.deferred`, `out.preClear` and `preIds` instead of `jobs`. Keep `startEye()` and `preIds`, and drop the second `const built`.
  - Add `param('bake') !== '1'` to the deferral test, so a bake builds every module. Also make `bakeRefusals` in `packages/saltline/src/net/bake-export.js` refuse while `H.hot.deferred.length` is non-zero.
- **`.../campus/hifi/viewpoints.js`**.
  - Multiplayer refuses fast travel online: `if (G.net) { … toast('Fast travel is unavailable online'); return false; }` comes first in `travel()`, and the same toast shows for T, `[` and `]`.
  - High-fidelity-alternate added `opts` to `travel()` and moved the T menu to `campus/alt/travel-menu.js`.
  - To resolve, take high-fidelity-alternate's code, then put the `if (G.net)` line first in `travel()` and the `G.net` key guard for `[` and `]` first in `onKey`.
  - The menu opens on T in its own listener. Add a `G.net` check there too, or let it open: every travel is refused online anyway.
- **`src/game/boot.js`**. Both sides added lines after `onLevelReady`: high-fidelity-alternate's `window.__bootT` timing line, and multiplayer's `?bake=1` (`bake-export.js`) and `?core=shared` (`local-player.js`) imports. Keep both, with the timing line first.
- **`tools/saltline-check.mjs`**. Multiplayer rewrote the check: `DIST`, `PAGE`, pressing Play, room mode, `FAIL:` lines and the exit code. High-fidelity-alternate replaced the 80 × 250 ms wait for `__ready` with `READY_MS` (default 20000) and a `ready after:` log. Take multiplayer's file and swap in that wait loop.

With personalize-game:

- **`packages/saltline/package.json`**. Keep both sets: `@dicebear/core` and `@dicebear/notionists` (9.4.2), and `@folktown/netcode`, `@folktown/shared` and `@folktown/sim` (`workspace:*`).
- **`src/game/hands.js`**.
  - Personalize-game adds the hammer (`weapon3`, `U("hammer")`), quick melee (`__quickMelee()`, `__qmTick()`) and `he.melee` swings.
  - Multiplayer turns local weapon input off online and replays the shared core's weapon events with `netSync()`.
  - To resolve, keep both, with the same guards: `!n.net && re.pressed && (… : re.pressed("weapon3") && U("hammer"))`, `!n.net && re.pressed && re.pressed("melee") && __quickMelee()`, `u.active && k(B)`, `__qmTick()`, `n.net && netSync()`. The second block becomes `if (n.net) { /* the shared core attacks */ } else if (he.melee) ye && Ue && Y.swing(); else if (he.auto) {`.
  - The online rules have no hammer or melee, so both stay single-player.
- **`pnpm-lock.yaml`**. Don't merge it by hand. Take either side (`git checkout --theirs pnpm-lock.yaml`), run `pnpm install` to regenerate it, and commit the result. Vercel installs with `--frozen-lockfile`, so a stale lockfile fails the site build.

Conflicts that exist anyway:

- 11 hotspot modules that differ between the map branches: `campus/hotspots/{cordova,elliott,hicks,krach,lib/g7-extras-kit,props-statue,stewart,tss,union,wiley,windsor}.js`. This is map work, and any change there changes the Collision bake.
- 6 files between personalize-game and high-fidelity-maps' line: `.gitignore` and `docs/assets.md` (see [Hazards](#hazards)), `game/enemies.js`, `game/hud.js`, `weapons/models.js` and `weapons/weapons.json`.
  - In `hud.js`, the first block holds the `match:kill` handler with `if (n.net) return;`. Keep that handler: online, `net/match-ui.js` writes the kill feed.
  - In `enemies.js`, combine the offsets: `N.type === "hound" ? 0.42 : N.type === "bot" ? 0.9 : 0`.

## After the map merge

Do these in order once the map branches are in. The server and the browser collide against the Collision bake, not the Campus meshes, so a map change without a rebake leaves online players walking through new walls and bumping into removed ones.

1. **Rebake the collision world** with `pnpm net:bake` (`tools/net/collision-bake.mjs`).
   - It builds Saltline, opens it with `?bake=1` in headless Google Chrome twice, and checks that both sessions export the same bytes. Then it checks seeded probes against the live physics, which must agree within 1 mm.
   - It takes an ft-lock slot itself. It rewrites `packages/saltline/public/campus/hifi/collision.bin.gz` and `collision.json`. Afterwards, `node tools/net/collision-bake.mjs --check` must pass.
   - It refuses a page that isn't the full hifi Campus or has failed hotspots.
   - Expect work here after high-fidelity-alternate. It reworked `campus/terrain.js` (multi-level 3DEP terrain, vertical exaggeration, road grading), widened the map and changed the nav.
   - The bake exports one terrain grid (`bakeData` in `packages/saltline/src/net/bake-export.js`), and the sim reads it (`packages/sim/src/saltline/bake.ts` and `world.ts`). A failing probe shows where they disagree. Fix the exporter and the sim, never the bake files.
2. **Commit** both collision files together.
3. **Golden traces.** The campus trace is pinned to the bake's sha256, so re-record it with `node tools/net/golden-traces.mjs campus`. Then `node tools/net/golden-traces.mjs --check` must pass.
   - If `course` or `harbour` fail too, the player controller (`game/audio.js`) or `terrain.js` changed. Port the change to `packages/sim/src/saltline` before you re-record them, or online movement drifts from single-player's.
4. **Arenas and spawns.**
   - The bake stores the 11 Arenas from `ARENAS` in `campus/hifi/arena.js`, each marked usable or not by the live level, plus the level's spawn points. The server picks spawn points inside an Arena, on the main nav area and never inside a solid.
   - `pnpm test` covers the committed bake:
     - `packages/server/test/world.test.ts`: the bake loads and has at least one usable Arena.
     - `bots.test.ts`: Bots play a TDM Match on the campus bake, and the WALC atrium and the HSSE Library rotunda in Stewart join the main nav area.
     - `room.test.ts` and `e2e.test.ts`.
   - The bake's log prints the spawn and Arena counts. `pnpm net:checks` uses the `belltower` Arena by default (`--arena ID` changes it).
5. **Deploy the server first, then the site.** The browser's `hello` carries its protocol version and the bake's sha256 (the world id). The server closes any other world with 4003 ("The map has been updated", and the page reloads), and any other version with 4002.
   1. Run `pnpm deploy:server` from a clean tree. It builds `packages/server` and uploads the bundle and the collision files. They come from `packages/saltline/public/campus/hifi/` by default; `--collision-dir DIR` picks another folder. Then it drains the old server and waits for `/healthz` to report the new version, which also shows the world id as `world`.
       - It needs `.env.deploy` at the repo root, which `pnpm net:setup` writes. It also needs the TLS certificate and key that `.env.deploy` points to (`ORIGIN_CERT_PATH`, `ORIGIN_KEY_PATH`).
       - Only the machine that set up the server has those files, and they hold the panel's API key. Run the deploy there, or pass the files on privately, never through git or chat.
       - The server accepts only the sites listed in `ALLOWED_ORIGINS`: production (`https://folktown.vercel.app`), `https://folktown.rithvik.si`, the `dev` and `multiplayer` previews and local addresses. To play another branch's Vercel preview online before it reaches `main`, add that preview's address to `ALLOWED_ORIGINS` in `.env.deploy`, then deploy.
   2. Then let Vercel build the site from the merged branch: merge it into `dev`, check the `dev` preview, then merge `dev` into `main`, which production builds from.

   Between the two deploys, players on the old site can't join, so run them back to back. Start only when Vercel has deployments left (see [Hazards](#hazards)): if it can't build the site, online play stays down until it can. A new bake also ends the Matches in progress, because the server won't restore Rooms saved on another world.

## Checks on the merged code

| Check | Command | What passing looks like |
|---|---|---|
| Install | `pnpm install` | lockfile regenerated and committed |
| Tests | `pnpm test` | every Vitest test passes |
| Lint and types | `pnpm lint` (Biome, then `pnpm -r typecheck`) | no errors |
| Site build | `pnpm --filter @folktown/saltline build` | writes `packages/saltline/dist` |
| Single-player | `tools/hifi/ft-lock.sh node tools/saltline-check.mjs`, then again with `PAGE='index.html?walk=1'` in front | exit 0 and no `FAIL:` lines |
| Collision bake | `node tools/net/collision-bake.mjs --check` | passes |
| Golden traces | `node tools/net/golden-traces.mjs --check` | passes |
| Two windows, by hand | `pnpm server` and `pnpm saltline`, then two windows at `http://localhost:5173/?server=ws://localhost:8787` | each sees the other move, fight and score |
| Two-window check | below | exit 0 |
| Browser checks | `tools/hifi/ft-lock.sh pnpm net:checks` (about 3 minutes, needs the site build) | exit 0: lag, drop, takeover and names pass |

The two-window check, from the repo root:

```sh
pnpm --filter @folktown/saltline build
SERVER_PORT=9141 BOT_FILL=0 ALLOWED_ORIGINS=http://127.0.0.1:9142 pnpm server
# in a second terminal:
SERVER=ws://127.0.0.1:9141 WEB_PORT=9142 DIST=packages/saltline/dist tools/hifi/ft-lock.sh node packages/saltline/test/net/check-tabs.mjs
```

For a fuller pass: `pnpm net:tabs`, `pnpm net:restart`, `pnpm net:bench`, `pnpm net:abuse`, `pnpm net:perf` (frame rate with 15 remote players) and `pnpm net:soak` (4 Rooms of 16 for 30 minutes on a local server). Each exits 0 when it passes; the "Tools" section of [multiplayer.md](multiplayer.md) has the options. The browser tools need Google Chrome in `/Applications`.

## Hazards

- **`docs/assets.md`.**
  - History: commit a747c15 (1 December, in high-fidelity-maps and so in `multiplayer`) deleted the ledger and changed `AGENTS.md` to drop it. High-fidelity-alternate restored the ledger (e86d887). `mvp` and personalize-game still have it, along with the `AGENTS.md` rule that requires it.
  - Keep the other branches' ledger and every row they added.
  - Merged into `multiplayer` alone, personalize-game gives a modify/delete conflict: keep the file (`git checkout --theirs docs/assets.md`). After high-fidelity-alternate, it's a text conflict instead: keep both sides' rows.
  - `multiplayer` adds no assets (its only new public files are the generated Collision bake), so it adds no rows.
  - Decide which `AGENTS.md` wins.
- **`.gitignore`.** Keep every line from every side. `multiplayer` adds `*.pem` and `*.key` (TLS files) and `rooms-state.json*` (saved Rooms). `.env*` keeps `.env.deploy`, which holds the panel's API key, out of git. Never commit `.env.deploy`.
- **`vercel.json`.** Keep `multiplayer`'s version.
  - Its build command is `VITE_GAME_SERVER_URL=${VITE_GAME_SERVER_URL:-wss://folktown.duckdns.org:8624} pnpm --filter @folktown/saltline build`, which bakes in the game server's address unless the Vercel dashboard sets one. Without it, the site says "Online play is not set up on this site."
  - It keeps `pnpm install --frozen-lockfile`, and it caches `/assets/` for a year (those file names change with their contents).
- **Vercel's deploy limit.**
  - Vercel builds a deployment for every push to every branch of this repo. The free (Hobby) plan allows 100 deployments a day, shared by everyone who pushes, and the team hit that limit on 2 December.
  - Past the limit, pushes still reach GitHub, but Vercel builds nothing until the 24-hour window rolls over, so pushing `main` doesn't update the site.
  - So push the merged result once, not each merge step, and push only the branches someone needs a site for.
  - `vercel.json` can switch automatic deployments off per branch with `git.deploymentEnabled`. For example, `"git": { "deploymentEnabled": { "**": false, "main": true, "dev": true } }` builds only `main` and `dev`: a branch builds when any rule it matches is `true`. It isn't set, because which branches get a preview is a team decision.
- **Root `package.json`.** Keep `server`, `deploy:server`, `net:setup`, `net:bake`, `net:soak`, `net:abuse`, `net:tabs`, `net:bench`, `net:perf`, `net:checks`, `net:restart` and `avatar:check`. This guide and [multiplayer.md](multiplayer.md) use those names.
- **`pnpm-workspace.yaml`.** Keep `allowBuilds: esbuild: true`: the server bundle is built with esbuild.
- **Hit volumes.** `BOT_HIT_VOLUMES` in `game/enemies.js` must match `packages/sim/src/saltline/hitbox.ts`. `packages/saltline/test/net/hit-volumes.test.ts` fails if a merge changes only one of them.
