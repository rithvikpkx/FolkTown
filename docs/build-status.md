# FolkTown build status

The handoff file. Update it at the end of every work package, so a session that hits a usage limit or loses its transcript loses nothing.

## TAKING OVER MAP DEVELOPMENT? START HERE

**Repo and branches:** https://github.com/rithvikpkx/FolkTown. Work on branch **`v2-walk`** (map/fidelity track, everything from this track is merged into it). `mvp` holds the Saltline game base only (what Vercel deploys); do not push or merge to `main`. When the walk scene is accepted, merge `v2-walk` into `mvp`.

**Setup:** Node 24, then from the repo root `npx -y pnpm@12.18.0 install`. Run the game: `npx -y pnpm@12.18.0 saltline` and open `/?walk=1` (the campus walk scene) or `/` (the shooter). Checks: `node tools/saltline-check.mjs` and `PAGE='index.html?walk=1' node tools/saltline-check.mjs` (headless Chrome, both must report no errors); hole checks `node tools/walc-holes.mjs` and `node tools/hotspot-holes.mjs` (must stay 0 escapes); screenshots `node tools/saltline-walk-shots.mjs` and `node tools/saltline-campus-shots.mjs`. `pnpm lint` fails on some pre-existing files.

**Where the map code is** (`packages/saltline/src/campus/`): `walk.js` (walk mode entry), `region.js` (campus region loader, massing, hotspot registry), `facades.js` + `building-styles.json` (facades, photo facade tiles), `walc.js`, `belltower.js`, `hotspots/{union,elliott,memorial-mall}.js` (each exports `build(G, zone)`), `env/` (sky, trees, furniture, plaza, roofs, context), `ground.js`, `vegetation.js`. Data bake: `packages/map-tools` (`pnpm map:bake-region`, footprint fixes in `packages/map-tools/data/footprint-fixes.json`). Per-feature reports: `docs/walc-hifi.md`, `docs/layout-report.md`, `docs/walc-holes.md`, `docs/hotspot-holes.md`, `docs/apple-maps-capture.md`, `docs/pilot-data.md`.

**Secrets and big data are NOT in git.** Create `.env.local` in the repo root with your own `GOOGLE_MAPS_API_KEY` (Map Tiles API + Street View Static API enabled; set a low daily quota; the previous owner used a free-trial credit) and `MAPILLARY_TOKEN` (free, mapillary.com/developer). Gitignored data you must regenerate or get from the previous owner's machine: `data/google/` (3D tiles mesh: `pnpm map:tiles --zone mall-union` then `pnpm map:tiles:convert --zone mall-union`), `data/raw/streetview/` (`pnpm map:streetview`), `data/raw/streetview-tiles/` (Street View Tiles panoramas, see `tools/facade-extract.py`), `data/raw/apple-maps-walc/` (Apple Maps frames, see below), `data/raw/campusmapper/`. The shipped textures and tiles built from them are committed under `packages/saltline/public/campus/`.

**Publishing the walk artifact** (https://claude.ai/artifact/Q2H24oddSYNjYo2kpPPfma, private to the previous owner; your friend would publish their own): `npx -y pnpm@12.18.0 saltline:walk-build` (output `packages/saltline/dist-walk`; the script's own 40 MB budget check fails at 40.9 MB but the bundle is valid), delete `models/`, strip the html/head/body wrappers from `index.html`, publish with an explicit `files` list (served types only, no `.glb`). Always pass the existing artifact `url` when republishing.

**Apple Maps capture** needs macOS Accessibility and Screen Recording for the terminal (relaunch it after granting): `tools/apple-maps-capture.sh`, `tools/apple-maps-cam.swift`. The owner is in West Lafayette, Indiana; the capture drives real mouse events, so do not use the machine while it runs.

**What to do next** (ranked): the open items in the HANDOFF list below (fallback facades on 31 buildings, plaza paving colour, low-poly trees, Union/Elliott guessed faces, courtyard holes not rendered, then merge into `mvp`).

## Online play (Stage 3, branch `multiplayer`, 2 December 2026)

**Start here:** `docs/multiplayer.md` covers how online play works, the wire protocol, running it on one machine, deploying the game server, the F3 overlay, the tuning knobs and every tool. The decisions are in `docs/decisions.md`, the hosting in `docs/tech-stack.md`, the player-model rules in `docs/avatar-contract.md`, and the open problems under "Online play" in `docs/known-gaps.md`.

**What runs:** Saltline's title screen has an **Online** choice. Up to 16 players share a Room on the high-fidelity campus, people and Bots together, in FFA or TDM, and the server decides every movement, hit and score. Quick Play joins the fullest public Room or opens one; a Room can also be created public or private and joined by its 6-character code or an invite link. The server tops each Room up with Bots to 8 players and removes them as people join, so one person can play online alone. Single-player is unchanged.

**The parts:**
- `packages/shared/src/net`: the wire format (JSON control messages, binary Commands and Snapshots, close codes and limits) and the name rules. Protocol version 1.
- `packages/sim/src/saltline`: Saltline's movement, weapons, hits, Match rules and Bot brains as plain TypeScript, run by both the server and the browser. Golden traces recorded from the original game prove that the port replays it within 1e-6 m on every Tick.
- `packages/netcode`: prediction with replay, interpolation 80–93 ms behind, a clock that keeps the server's input queue 2–6 Commands deep and keeps main-thread hitches out of its measurements, and a lag simulator.
- `packages/server`, bundled into one `server.mjs`: 60 Ticks a second, Snapshots at 30 a second, lag compensation up to 350 ms, Rooms, Seats, Quick Play, reconnecting with a Resume token, per-address limits, `/healthz`, `/metrics` (which also shows where each Tick's time goes), console commands and draining, and Rooms that survive a restart: a drain saves them to a state file, and the next start restores them if it comes within 120 s. The Bots run here, on the bake's nav grid, which the server bridges at startup across gaps one or two cells wide: the campus's nav areas went from 49 to 7, the WALC atrium and the Union's sunken court joined the rest, and spawns use only the main area.
- The Collision bake (`pnpm net:bake`): the campus's collision for the server, 1.39 MB (512 KB gzipped), deterministic, world id `ebf3533d…`.
- `packages/saltline/src/net`: the lobby, the online session, the predicted local player, the remote players with nameplates, the match screens, the connection screens and the F3 overlay.
- `tools/net`: the DanBot setup wizard and deploy script, and the checks below.

**Deployed:** the game server runs on DanBot Hosting's donator node Dono-03 as the "AIO" server, at `wss://folktown.duckdns.org:8624`, with a Let's Encrypt certificate for that DuckDNS name. The certificate expires on 2 March 2027 and is renewed by hand between 30 January and 1 February 2027 (the steps are in `docs/multiplayer.md`). The first deploy was fc97d22, at 13:45 EST without TLS. `https://folktown.duckdns.org:8624/healthz` shows the version now running (ef3cbd3 when this was written, deployed at 16:49 EST during the second live restart check below). The round trip from West Lafayette is about 33 ms. `vercel.json` on this branch builds the site with the server's address (the DuckDNS one, unless `VITE_GAME_SERVER_URL` is set in the Vercel dashboard), so the branch preview, `https://folktown-git-multiplayer-rithvikpkx-7614s-projects.vercel.app`, plays online. The server's allowed origins refuse the other previews (other branches' and Vercel's per-commit addresses) on purpose. The production site, `https://folktown.vercel.app`, deploys from `mvp` and gets online play when this branch is merged into it. From commit 738e233 on, a deploy keeps the Rooms: players see about 12 s of "Server restarting", most of it the panel starting the server again, and carry on in the same Room, Seat and score.

**Checks:**
- The end-to-end test (`packages/server/test`): the real server and the game's netcode over real WebSockets, through a simulated 80 ± 20 ms link. Two clients see each other move with a p99 prediction error under 0.25 m, a Match is played and scored, and a Quick Play Room of one person and 7 Bots plays on the campus bake. A second end-to-end test restarts the server mid-Match: both clients come back to the same Room and Seats with the same scores, the Tick moves on while the Match clock stands still, and play carries on.
- The two-window check (`packages/saltline/test/net/check-tabs.mjs`): 18 of 18 locally, and 18 of 18 against the branch preview and the live server with its `URL=` mode, on 2 December at 14:45 EST. Two headless tabs see each other in the right place, the nameplate sits exactly over the other player's head, leaving frees the Seat, and a third tab opens an FFA Room.
- `pnpm net:restart`: 19 of 19 checks pass locally, through both restarts (with the state file and without it).
- `pnpm net:checks`: 4 of 4 cases pass locally (lag, a dropped connection, Seat takeover and hostile names). In the takeover case, with the stored Resume tokens (commit 7ec7d74), a second tab of the same browser joined by the Room's link and took the first tab's Seat, and the first tab closed with 4001, showed "Playing in another tab" and stayed closed, with no reconnect war.
- A live restart, on 2 December at 15:57 EST: one tab on the branch preview sat in a Room in the two-window check's `WATCH` mode while 70b0fcd was deployed. The server closed it with 1012, the banner counted from "Server restarting · Attempt 1 of 26" to "Attempt 5 of 26", and about 12 s later the tab was back in the same Room and Seat, with no other close code and no new Quick Play. The server's log shows the drain saving the Room and the new process restoring it, with the Tick carried on. Most of the 12 s was the panel starting the server again by itself after its clean exit, which takes about 10 s on the AIO server. That came just after the deploy tool's 10 s window, so the tool, as it was then, also sent "restart". On the AIO server that signal never reaches the game server, so at about 16:07 EST, 10 minutes later, the panel force-stopped it without saving the Rooms. From 8cdaaf9 on, the tool never sends "restart" to the AIO server. In a local dry run, the tab's non-zero score (one Elimination) was the same after the restart as before.
- A second live restart, on 2 December at 16:49 EST: ef3cbd3 was deployed with the deploy tool as of 8cdaaf9 while a test player sat in a Room. `/healthz` went quiet 1.2 s after the drain. The panel showed no sign of starting the server again within 3 s, so the tool sent "start"; the new version answered 7.0 s into the tool's health check, and the whole deploy took 15.3 s. The player got 1012 and was back 11.5 s later, after 6 attempts, in the same Room and Seat, with the same score (0 Eliminations, eliminated twice), team scores and Match clock. Two minutes later the player left cleanly, with 1000. 12.4 minutes after the new process started, `/healthz` still showed the same `startedAt`, so the panel never force-stopped it at the 10-minute mark.
- `pnpm net:abuse`: 30 of 30 cases pass locally, and 15 of 15 passed against the deployed server.
- `pnpm net:bench`, 4 Rooms of 8 people and 8 Bots: 0.22 ms a Tick on average, a p99 of 0.79 ms, a maximum of 4.4 ms and no late Ticks; Snapshots of 353 B on average (377 B at most), 11.3 KB/s down per person, and memory at 65–116 MB. That meets every budget: an average of at most 1 ms, a p99 of at most 4 ms, late Ticks under 0.1%, under 200 MB and at most 15 KB/s. Before the server's nav fix, Bots searching between disconnected nav areas made 1.46% of Ticks late.
- `pnpm net:soak`, locally on an Apple M5 Pro over plain `ws://`, 4 Rooms of 16 bot clients for 30 minutes: every check passed. The whole server's Tick, all 4 Rooms together, took 0.431 ms on average, with a worst one-minute p99 of 1.245 ms, and 2 of 108,000 Ticks were late (0.002%). Each bot received 10.8 KB/s and sent 1.1 KB/s. Memory peaked at 114 MB, then held at 94–95 MB. The p99 prediction error was 0.000 m (0.10 m at most), with no underruns and no unexpected closes.
- `pnpm net:soak` against the live server (version 159c4c6), on 2 December from 15:00 to 15:15 EST: 1 Room of 15 bot clients, run from one Mac with a round trip of about 40 ms, measured for 15 minutes.
  - Passed, everything players notice: all 15 seated in 10.8 s; no client errors, unexpected closes or Room errors; 10.4 KB/s down and 1.1 KB/s up per bot (the server's own count agrees); memory peaked at 111 MB, 11 MB above the start; and the p99 prediction error was 0.000 m (0.09 m at most, over 365,792 Snapshots).
  - Failed, the server's Tick budgets only: an average of 1.345 ms against 1 ms (the median minute's p50 was 1.01 ms); a worst one-minute p99 of 21.6 ms against 4 ms, in the first minute with the warm-up (minutes 3–15 ran 7.3–10.7 ms); the longest Tick took 98 ms in the first minute and 22–51 ms after it; and 1.43% of Ticks were late or skipped (744 late and 28 skipped of 53,978) against under 0.1%.
  - What it means: per player, a Tick on DanBot's shared CPU costs about 13 times what it does on the Apple M5 Pro, from a slower and busier host plus TLS on every send. The load is still light, about 8% of one core for 15 players. This is logged in `docs/known-gaps.md` (row 103).
  - Also counted: 88 Eliminations and 335 hits; 586 corrections, 118 of them snaps; 6,436 underruns, about one every 2 s per bot against none locally, because internet jitter and late Ticks let the render clock run past the newest Snapshot, and up to 100 ms of extrapolation covers the gap; and 0.028 ms of netcode a frame.
- `pnpm net:soak` against the live server again (version 70b0fcd), on 2 December from 16:12 to 16:17 EST, now with the server's per-phase Tick timing: 1 TDM Room of 15 bot clients, measured for 5 minutes after a 65 s warm-up.
  - Passed, everything players notice: all 15 seated in 10.8 s; no unexpected closes; 10.5 KB/s down and 1.1 KB/s up per bot; memory peaked at 111 MB; and the p99 prediction error was 0.000 m.
  - Failed, the Tick budgets: an average of 1.158 ms against 1 ms (1.345 ms before); a p99 of 8.113 ms against 4 ms, with the longest Tick at 40.67 ms; and 0.722% of Ticks late (130 of 18,018) against under 0.1% (1.43% before).
  - Where the time goes, as average, p99 and slow-Tick mean in ms: `sends` 0.795, 6.529 and 9.454; `sim` 0.248, 1.916 and 1.225; `snapshots` 0.087, 0.628 and 0.842; `other` 0.024, 0.126 and 0.279; `bots` about 0. The event loop's delay had a p99 of 8.02 ms, and garbage collection paused 258 times, for 277 ms in all.
  - What it means: sending to the sockets (TLS writes) is about 69% of the average Tick and most of each slow Tick, while the simulation is close to the local figures (`docs/known-gaps.md`, row 103).
- `pnpm net:soak` against the live server again (version e8b7164, with the staggered Snapshot sends), on 2 December from 17:43 to 17:48 EST: 1 TDM Room of 15 bot clients at an average round trip of 197 ms, measured for 5 minutes after a 65 s warm-up.
  - Passed, everything players notice: all 15 seated in 21.1 s; no unexpected closes; 10.6 KB/s down and 1.1 KB/s up per bot; memory peaked at 113 MB; and the p99 prediction error was 0.000 m.
  - Failed, the Tick budgets: an average of 1.646 ms against 1 ms (1.158 ms before); a p99 of 10.668 ms against 4 ms, with the longest Tick at 65.02 ms; and 1.171% of Ticks late or skipped (205 late and 6 skipped of 18,019) against under 0.1% (0.722% before).
  - Where the time goes, as average, p99 and slow-Tick mean in ms: `sends` 1.163, 9.231 and 12.313; `sim` 0.304, 2.483 and 1.681; `snapshots` 0.141, 1.285 and 1.058; `other` 0.033, 0.271 and 0.131; `bots` about 0. On average a Tick spent 1.564 ms on the CPU and at least 0.105 ms off it. There is no CPU quota, so nothing was throttled, and the hypervisor gave 11–13% of the machine's CPU time to other guests (steal).
  - Also counted: 68 Eliminations and 255 hits; 1,566 corrections, 78 of them snaps; and 1,298 items dropped by the rate limits. The drops, about 1,100 of the corrections and the largest prediction error, 5.31 m, came from one stall of about 2 s on the soak machine's uplink (`docs/known-gaps.md`, row 107).
  - What it means: the host was slower than in the last run (the simulation, whose code didn't change, took 0.304 ms against 0.248 ms). Allowing for that, the staggered sends left the p99 as it was and cost about 0.1 ms a Tick; locally they cut the p99 by 12%, so they stay. The misses come from DanBot's slow shared core and the steal, which counts as the server's own CPU time: even with nobody playing, about 0.15% of Ticks started late (`docs/known-gaps.md`, row 103).
- `pnpm net:perf`: one browser tab and 15 remote players, headless at 1280 × 720 on an Apple M5 Pro, in milliseconds per frame. The throttle slows only the CPU: 2× is about an M1 MacBook Air, and 4× is pessimistic.

  | Run | fps (average) | Netcode | Remote figures | Whole net path |
  |---|---|---|---|---|
  | TDM 1× | 59.7 | 0.06 | 0.13 | 0.19 |
  | TDM 2× | 60.0 | 0.06 | 0.33 | 0.40 |
  | TDM 4× | 49.3 | 0.15 | 0.69 | 0.84 |
  | FFA 4× | 47.3 | 0.16 | 0.59 | 0.74 |

  Over five runs at 4×, the frame rate ranged from 46 to 50 fps, a marginal pass against the 45 fps budget. The campus renderer sets the frame time (about 480 draw calls and 1.85 M triangles); the net path is about 4–5% of the frame.

**Still to do:**
- FolkTown's own domain: the owner buys it, with its DNS on Cloudflare, and `pnpm net:setup` then moves the server to `wss://play.<domain>` on port 443 (see "Moving to FolkTown's own domain" in `docs/multiplayer.md`).
- Until then, renew the DuckDNS certificate by hand between 30 January and 1 February 2027.
- A 16-person playtest.
- Cutting the cost of the sends on DanBot, about 69% of the Tick there, or moving to a dedicated host (`docs/known-gaps.md`, row 103).
- A measurement on a real M1 MacBook Air.
- A 16-tab run of `pnpm net:tabs`, locally and against the live server.
- A GLB player model that meets `docs/avatar-contract.md`. Until then, everyone is the built-in stand-in figure.
- Stalls of 0.3–1.2 s at respawns and when turning, from shader recompiles when the number of campus lights in view changes. They happen in single-player too (`docs/known-gaps.md`).
- Merging `multiplayer` into `mvp`, which the production site deploys.

## High-fidelity campus (`hifi-campus`, branch `high-fidelity-maps`, 1 December 2026)

**What runs:** the default `/` is the shooter with bots on the `hifi-campus` zone. The zone covers about 1.8 × 1.25 km, from 3rd & West in the west to the Union in the east, and south to the Boilermaker statue (z ≈ -850). `?walk=1` walks the same map. `?zone=purdue-mall` and `?walk=1&zone=mall-union` keep the old maps. The coordinator's high-level notes are in `docs/hifi/HANDOFF.md`, which supersedes `docs/hifi-map.md` where they differ. Wiring, URL flags and how to add a module: `docs/hifi/integrator.md`. Per-team reports: `docs/hifi/g1-core*.md` … `g7-extras*.md`.

**Modules** (`packages/saltline/src/campus/hotspots/*.js`). These are auto-discovered by `hifi/hotspots.js` (`import.meta.glob`, excluding `lib/` and `data/`). A module that throws or times out keeps its OSM massing. A hotspot id replaces the massing it covers, and the built-in WALC, Bell Tower and plaza are suppressed when their hotspots exist (in walk mode too).

| Team | Modules | State |
|---|---|---|
| G1 core | belltower, walc, engineering-fountain, memorial-mall | final, merged |
| G2 south-east | union, stewart, hicks, loeb-fountain | final, merged |
| G3 south-west | math, cl50, lawson, armory, recitation | final, merged |
| G4 west | honors, hagle, bechtel, bcc | final, merged |
| G5 far west | krach, windsor, wiley, tss, cordova | final, merged |
| G6 north | cary-quad, mackey, stadium-mall, slayter | final (d7b81e7), merged. Mackey viewpoint (-86,-598) → (-135,-640), from the street like the 2016 photo |
| G7 extras | third-west, props-drum, props-diversity-tree, props-statue, props-police, props-citybus | final, merged |
| (pre-hifi) | elliott | existing v5/v6 hotspot |

**Fast travel:**
- `T` opens the menu; `[` / `]` cycle through the viewpoints; `?at=<id>` starts at a viewpoint.
- The 33 viewpoints live in `src/campus/hifi/viewpoints.json`, one per id above. The coordinator refines them after each merge.
- Ids with no loaded module are listed as massing, and `[` / `]` skip them.

**Prewarm** (`hifi/prewarm.js`, off with `?prewarm=0`): behind the loading screen, all hotspot textures are uploaded (272, about 4 s) and every hotspot group's shaders are compiled. With all modules at medium quality:

| Run | p99 before | p99 after | Frames > 60 ms before | Frames > 60 ms after |
|---|---|---|---|---|
| Shooter bench | 57.5 ms | 47.3 ms | 21 | 11 |
| Union walk | 75 ms | 46 ms | 26 | 1 |

**Other parts:**
- Arenas: `hifi/arena.js`.
- Street furniture and road markings from OSM: `hifi/street.js`.
- Far-LOD shells: `hifi/farlayer.js`.
- Distance culling of hotspot groups beyond 1100 m.

**Performance:** the shared 16 GB M1 meets the 45 fps target at medium at most spots.
- Shooter at spawn: about 46 fps live (median frame 10.8 ms).
- Walk bench: 56 fps.
- Union walk, steady state: 11–17 ms per frame.

**Known gaps:**
- Viewpoints and arena centres are first guesses. Arenas have no cover points or objectives.
- Hotspot `floor(x,z)` only applies in walk mode; in the shooter, raised decks are solid prisms.
- Hifi walk mode has no ortho or far-photo ground and no ground decals. Grass shows at some paved-area edges (mask about 0.43 m/px).
- Remaining shooter hitches come from game code (first use of effect shaders and enemy textures), not the map.
- `props-statue` takes about 0.9 s to build.

**Assets:** every hifi asset and reference is in repo docs campus (hifi-campus), with external marked.

## HANDOFF, end of session 12 November 2026 (read this first)

**Pivot done.** The game base is now **Saltline** (`packages/saltline`, owner-approved; the old `packages/client` stays untouched). On `mvp`: Saltline base, Mall level, landmarks, ground/veg, lab weapons (M4A1, pistol), FFA/TDM modes with bots, FolkTown UI wipe, Vercel serves Saltline (https://folktown.vercel.app, default build `pnpm --filter @folktown/saltline build`). Enterable buildings, vehicles, multiplayer, shotgun and the bolt rifle are cut or pushed later; Google 3D tiles export is no longer tabled (see below).

**Walk prototype (visual-fidelity track), branch `v2-walk` (pushed to origin; NOT merged into `mvp` on purpose: it ships about 40 MB of assets).** `?walk=1` mode: a walkable campus region x -200..320, z -350..365 from the Bell Tower with hero buildings WALC, Bell Tower, Memorial Union, Elliott Hall, Memorial Mall, massing for every other building, photo facades, Google-derived roofs and ground. Versions 1 to 6 were published as one private artifact, **https://claude.ai/artifact/Q2H24oddSYNjYo2kpPPfma** (Version 6 is current). To rebuild and republish: `pnpm saltline:walk-build` in the `v2-walk` checkout (`.claude/worktrees/v2-walk`), copy `packages/saltline/dist-walk` to the scratchpad, delete `models/` (the artifact host cannot serve `.glb`), strip the `<!doctype>/<html>/<head>/<body>` wrappers from `index.html`, set `<title>WALC Walk</title>`, then publish the same path with an explicit `files` list (every file extension must be a served type). Run locally: `pnpm saltline` then open `/?walk=1`; options `?tod=`, `?season=`, `?tower=scan|code`, `?facades=0`, `?ctx=0`.

**Merged into `v2-walk` and all workers finished (nothing is running):** v2 (photo textures, WALC, Bell Tower, environment), v3 (WALC from the design render, plaza, context/horizon, Sketchfab Bell Tower comparison: code tower is better, scan available via `?tower=scan`), v4 (WALC textured from Street View), v5 (hole fixes, Union, Elliott, Memorial Mall, campus region loader `src/campus/region.js`, hotspot modules `src/campus/hotspots/*.js` with `build(G, zone)`), v6 (layout fixes `packages/map-tools/data/footprint-fixes.json`, Google roofs/ground `tools/google-topdown.mjs`, Street View Tiles facades `tools/facade-extract.py`, hero duplicate-facade rule, `tools/hotspot-holes.mjs`). Reports: `docs/layout-report.md`, `docs/walc-holes.md`, `docs/hotspot-holes.md`, `docs/pilot-data.md`, images in `docs/img/`.

**Update, later on 12 November (Apple Maps capture and Version 7):** a Fable worker drove the Apple Maps macOS app in 3D (tools/apple-maps-capture.sh, tools/apple-maps-cam.swift; heading and tilt by Option+drag HID mouse events with Maps frontmost; needs Accessibility and Screen Recording granted to the terminal and a terminal relaunch) and saved 16 of 59 planned WALC frames (west 6, east 6, south 4, PNG 3056x1794) to `data/raw/apple-maps-walc/` (gitignored; no north face, orbit, roof or plaza frames). They show the exact roof plan: terracotta clay-tile hips around a flat dark inner roof with a long glazed monitor, seven glazed bays with limestone piers over a colonnade. The mesh texture is too soft for facade detail, so it was used only to fix the WALC roof/massing in `walc.js` (one C-shaped tile roof, dark grey inner roof), published as Version 7 of the artifact. WALC hole check still 0/0/0 after that change. The capture frames were mostly near-duplicates because the brief asked for 3 to 5 frames per face while one frame is wider than the face; a resumed run should do one low and one steeper frame per face plus the orbit, roof, corners and plaza. Maps window was resized to 1600x949 at (40,38) (was 1024x768 at (328,60)).

**Update, 13 November (Version 8):** `walc-hifi` (Fable worker) rebuilt WALC in code from the Apple frames, the Google mesh rasters, LiDAR and Street View (`packages/saltline/src/campus/walc.js`, `docs/walc-hifi.md`, `tools/walc-apple.py`, `tools/walc-textures.py`): walls sit about 2 m inside the OSM polygon (the polygon is the roof edge), belt course 4.8 to 5.35 m, seven bronze-glazed bays at 5.086 m pitch over a walkable colonnade, lettering as a generated 4096 px texture, 49k triangles near and 7.9k far; no Apple or Street View pixels ship (tile pitch and colours only). The worker rewrote the hole checker (exact voxel walk, probe volumes from walc.js): WALC, Union and Elliott all 0 escapes. Published as Version 8 of https://claude.ai/artifact/Q2H24oddSYNjYo2kpPPfma. `pnpm saltline:walk-build` now exits 1 only because its own 40 MB budget is exceeded (40.9 MB); the bundle is valid. A stray duplicate artifact https://claude.ai/artifact/CfD1NVJkfnBb2Vf9PZhYL1 was created by mistake (publish without `url`); delete it if wanted. Always pass `url` when republishing from a fresh session.

**Rules the owner set this session:** take the Street View facade(s) we have and **duplicate onto all sides** of a building; hotspots high fidelity, buildings between them rough massing is fine; keep it single player and contained; prefer free options before paid; keep Google spend low (owner has a $300 free-trial credit, 90 days from about 12 Nov 2026; do not click Upgrade).

**Google setup:** project "My First Project"; `GOOGLE_MAPS_API_KEY` and `MAPILLARY_TOKEN` are in the repo-root `.env.local` (gitignored; copy it into any worktree you use; never print or commit it). Enabled: Street View Static API, Map Tiles API (3D tiles and Street View Tiles). Owner should lower the Street View Static daily quota (default 25,000) to about 500 in the console. Spend so far: 3D tiles 1,544 requests (about $9.3 worst case, likely about $0), Street View Static 100 + 132 images (about $1.6, inside the free 10,000/month), Street View Tiles 6,934 tiles (free under 100,000/month, $13.87 worst case). Check the billing report for the real number.

**Gitignored data that only exists on this Mac (now consolidated in the main checkout `data/`):** `data/google/` (Google mesh `mall-area.glb` 72 MB, tiles, top-down rasters), `data/raw/streetview/` (132 images, manifest), `data/raw/streetview-tiles/` (521 MB, 77 zoom-4 panoramas), `data/raw/campusmapper/`, `data/raw/ortho/`. do not commit it. Regenerate with `pnpm map:tiles --zone mall-union`, `pnpm map:streetview`, `pnpm map:bake-region`.

**Known problems / next steps (owner's walk-test comes first):**
1. Owner to walk Version 6 and list the worst buildings; 31 of 56 non-hotspot buildings still use a fallback wall (about 20, for example Hovde, look unchanged).
2. Plaza paving is flat saturated red (real: grey-brown herringbone); trees are low-poly; skyline is plain grey boxes; lamps/benches only near WALC.
3. Union south and west faces, tower, west pavilion are guessed; Elliott brick is procedural; WALC north/east are copies of the west layout.
4. Facade photo buildings lose window geometry (flat photo walls); pose-fit confidence saturates at 1.0 (not meaningful); courtyard `holes` in the baked data are not rendered yet; Street View panos near Mechanical Engineering suggest a missing path.
5. Hybrid Bell Tower (scan belfry/clock stage widened 1.375x onto our brick shaft) was proposed, not built. Shotgun slot not added. Pistol ADS not aligned.
6. When the walk scene is accepted: merge `v2-walk` into `mvp` as the playable map (check Vercel bundle size, `pnpm lint` already fails on old client files and several new ones), then phase 2 items from the owner: quality tiers, KTX2 and LOD, more campus.
7. Vercel sometimes skips intermediate commits when pushes land close together (not an error). Sketchfab Bell Tower credit (CC BY 4.0, Olivia Bultinck) is shown only in `?tower=scan` mode.

## Where things stand (12 November 2026)

- Planning is finished. All decisions are in `docs/decisions.md`; the plan is `docs/implementation-plan.md`.
- `main` holds the docs (fast-forwarded from `docs/design-import`).
- **Done on `mvp`:** WP1 skeleton (also on `main`), WP5 harness, WP6 map fetch, WP2 batching helper, WP7 LiDAR heights.
  - WP7: `pnpm map:heights` (USGS 3DEP Indiana 2017 via public EPT on AWS, `uv` Python `heights.py`, cache `data/raw/lidar/` gitignored) writes `data/heights.json` and `heightLidar` in `data/campus.json`. P90 surface minus local ground. Bell Tower 45.9 m (known 48.8), Armstrong 21.9 m (known 16.5, roof plant; known-gaps 5). Open question 3 answered: yes, it resolves individual buildings. `data/` is now excluded from Biome.
  - WP2: `packages/client/src/batch.ts` (`Batch` with `rect`/`box`/`cyl`, world-scaled UVs, `shade(y)` grime hook, `mesh(material)`); tests in `batch.test.ts`.
  - WP5: `pnpm bench` (table, `--save` writes `tools/baseline.md`) and `pnpm shoot <name> [pose]`; poses in `tools/poses.json`; client takes `?cam=x,y,z,yaw,pitch` and exposes `window.__ft` frame times.
  - WP6: `packages/map-tools`; `pnpm map:fetch` (Overpass, cached in `data/raw/osm-campus.json`; public Overpass is flaky, curl the query if it times out), `pnpm map:project` writes `data/campus.json` (1376 buildings, 193 named, 102 with height/levels). Origin = Bell Tower centroid 40.42729, -86.91407; x east, z south; outer rings CCW, holes CW (see `types.ts`).
- Agent cost so far: WP5 ~77k tokens, WP6 ~116k tokens, WP2 ~60k, WP7 ~76k tokens (Sonnet). Owner's weekly usage was 54% before WP5/6 started.
- Pinned: pnpm 12.18.0, TypeScript 7.0.2, Vite 8.3.8, Vitest 5.1.0, Biome 2.6.7, Three.js 0.187.0.
- Commands from the root: `pnpm dev`, `pnpm build`, `pnpm test`, `pnpm lint` (Biome plus `tsc` per package).
- Tooling notes: the shell lazy-loads nvm, so in scripts call pnpm as `npx -y pnpm@12.18.0`. Biome skips `*.md` because it rewrites the doc tables. pnpm 12 refuses very new releases; it listed Biome in `minimumReleaseAgeExclude` in `pnpm-workspace.yaml`.

## Branches and deploys

- `mvp` is the dev branch. Each work package is a branch off `mvp`, merged back by the main session. **Nothing merges into `main`** until the owner has played and approved the MVP.
- **Deploy is automatic:** Vercel project `folktown` is connected to the GitHub repo; every push to `mvp` deploys to **https://folktown.vercel.app** (config in `vercel.json`; `ENABLE_EXPERIMENTAL_COREPACK=1` is set so Vercel uses pnpm 12). `folktown.rithvik.si` needs a CNAME at Hostinger, which only the owner can add.

## Rules for the autonomous run to the MVP

The owner asked for the MVP (end of Stage 2) to be built without check-ins, as cheaply as possible.
- Never merge into `main`, never push `main`. The finished MVP lives on `mvp`; the owner merges after playing it.
- Orchestrator stays lean: one Sonnet subagent per work package with a short brief that points at files; the orchestrator reviews the diff stat and test output, merges, updates this file, pushes. At most two subagents at once.
- Do not ask the owner questions; pick the sensible default and note it here. Minor issues go in `docs/known-gaps.md`.
- Update this file and push after every merged package, so any session can resume from it.
- Cloud sessions have no Mac GPU: `pnpm bench` numbers from the cloud do not count. Keep a "Benchmarks pending on the Mac" list below; the owner's Mac runs them. Screenshots in the cloud may use software rendering (set the Chrome path via env; `tools/chrome.mjs` defaults to the macOS path).
- Landmark and facade references: public photos (Wikimedia Commons), since nobody can take photos.
- When the Stage 2 done-when criteria are met (apart from the Mac benchmark), stop and report the link.
- **Fresh context per task (owner's rule, be mindful of usage):** every work package is done by a fresh subagent, never inside an orchestrator's own context. An orchestrator session handles at most 3 packages, then writes its handoff here, pushes, and ends; a new session continues from this file. Read only the files and line ranges a task needs.
- **Models and effort (owner's rule, 12 November):** orchestrators and workers both run on Sonnet (`claude-sonnet-5-5`), in the cloud and locally. Opus only if a Sonnet worker has failed the same package twice; note it here when that happens. When spawning a worker, set effort `medium` for routine packages (ports, pipelines, data, UI, tests); leave the default effort for the hard ones: WP4 effects chain, WP8 facades, bots and navigation.
- **Starting the local track:** a fresh local session per batch, started with `claude --model sonnet "continue the local track per docs/build-status.md"` (this repo's local settings already default to Sonnet, so plain `claude` works too). It reads this file, runs up to 3 packages through fresh workers, updates 'Local track status', pushes, and ends.
- **Cloud lock:** the cloud track has one hourly routine. The first line of 'Cloud track status' is `Cloud lock: <UTC time>` or `Cloud lock: free`. A cloud session that finds a lock newer than 75 minutes exits at once without doing anything else. Otherwise it writes the current time as the lock, pushes, works (refreshing the lock after each package), and sets `Cloud lock: free` before it ends.

## Benchmarks pending on the Mac

- (none yet)
- This machine is the baseline (MacBook Air M1, 16 GB), so benchmarks run here.
- LiDAR step: Python through `uv run --with rasterio` (no system GDAL needed).

## Next

### Cloud / local split (from 12 November)

Two orchestrators work on `mvp` at once. Each owns its own folders and its own subsection below, and never edits the other's. Before every push: `git pull --rebase origin mvp`; if this file conflicts, keep both sides.

| | Cloud (always on, no GPU) | Local (owner's Mac, online in windows) |
|---|---|---|
| Owns | `packages/sim`, `packages/shared`, `packages/map-tools`, `data/` | `packages/client`, `tools/` |
| Order | 1. `sim` contract (types for inputs, state, zone collision, weapons) pushed first so the client can build against it. 2. WP12 controller + collision on synthetic footprints, then on campus data. 3. WP9 Engineering Mall bake (zone file: ground, footprints with heights, collision, spawns, nav graph). 4. Stage 2 rules: rifle/pistol/shotgun (hit-scan, spread, recoil pattern, falloff), health, damage, respawn, FFA and TDM, bots (patrol/chase/attack/cover, three difficulties). 5. Headless bot-only match test with 32 bots. | WP4 effects chain, WP8 facades (running), WP3 GPU textures, WP10 Bell Tower, WP11 fountain, render the baked zone, then client side of Stage 2: input to `sim`, rifle and hands, ADS, hit marks and feedback, sounds, HUD (health, ammo, kill feed, scoreboard, minimap), bot rendering, menus for mode and difficulty. Runs all Mac benchmarks. |
| Checks | unit tests, headless match | `pnpm shoot` images, `pnpm bench` |

The client never adds rules; if it needs one, it notes it in the cloud subsection and stubs it.

### Cloud track status

Cloud lock: done

- **WP12 merged** (~78k tokens Sonnet): `@folktown/shared` (contract: PlayerInput, WeaponDef/WEAPONS, ZoneData, MatchConfig/State, GameEvent, constants) and `@folktown/sim` (`stepController`, `ZoneCollision` + `raycast`, `makeSyntheticZone`). Yaw 0 looks toward -z, positive yaw turns left. 35 tests.
- **WP9 merged** (~79k): `pnpm map:bake` -> `data/zones/engineering-mall.json` (109 KB; 300 m box centred (-30,-290), north of Bell Tower; 14 colliders, 296 trees, 24 spawns, 1443 nav nodes). Flat ground.
- **WP13 merged** (~81k): `Match` class in sim (weapons, hit-scan, headshots, health, respawn, FFA/TDM, events, `snapshot()`); recoil exposed as `recoilPitch/recoilYaw` on PlayerState.
- **WP14 merged** (~92k): `NavGraph` A*, `BotController`, 3 difficulties, `runBotMatch`. `packages/sim/test/bot-match.test.ts`: 32-bot FFA and TDM run to matchEnd headless (~2-4 s each). 72 tests pass.
- **Cloud track step 5 done: Stage 2 sim side complete.** Client needs: feed `PlayerInput` to `Match.step`, render `snapshot()`, load zone JSON, use `BotController` for bots. Open: no hit-scan vs ground, bots have no healing, flat ground (known-gaps).

### Local track status

- **Cloud client session (12 November):** the owner is away, so a one-off cloud session owns `packages/client` and `tools/` and writes under "Cloud client status" below. Local sessions must not start until it has set `Client lock: free` there.

- **WP4 effects chain merged** (~130k tokens, Sonnet). `packages/client/src/render/`: `createRenderer(canvas, scene, camera, opts)` -> `{render(dt), setPreset, setEnabled, resize, invalidateShadow, state, webgl}`. Presets `?q=low|medium|high` (default medium, 1.2 MP), `?fx=0` or F toggles the chain, dynamic scale 0.6-1.0, start-up self test with fallbacks. Static shadow map once; `high` refreshes every second frame. `pnpm bench` on M1 (test boxes scene): median 263 fps, 1% low 185-192. Known gaps 6, 7.
- **WP8 footprint facades merged** (~106k tokens, Sonnet). `packages/client/src/facade/`: `new Batches()`, `buildFacade(B, {outer, holes?}, height, FacadeStyle)`, `buildLowDetail(B, fp, height, {wall})` (Tier 3); `glassMaterial()` fake-room shader. Test page `/facades.html` (`packages/client/vite.config.ts` has both inputs). Batch gained `tri()` and `triangleCount`. Real buildings cost 13k-21k triangles detailed vs 34-70 Tier 3: use Tier 3 beyond ~150 m. Known gap 8 (no entrances, gables only on rectangles).
- **WP3 textures, WP10 Bell Tower, WP11 Engineering Fountain merged** (~82k, ~58k, ~51k tokens, Sonnet). `makeMaterials(renderer.webgl)` gives the material table; `buildPlaza` in `scene.ts`. Landmarks in `packages/client/src/landmarks/`: `buildBellTower(scene, mats, at)` (48.8 m, grey cap not verdigris, known-gaps 12), `buildFountain(mats, cx, cz)` (stylised, 40 m south of origin, known-gaps 11). Poses `belltower`, `fountain`. Neither checked against reference photos.
- **Owner decisions, 12 November:** (1) Haze is cut to 20% by default so screenshots are readable while developing (`?haze=1` shows the full look). **Restore full haze as the default when the game is close to done.** (2) **Landmarks and buildings are built from real-world references:** before a landmark or facade package, look up public photos and descriptions (Wikimedia Commons) of the real building, exterior and interior, and match proportions, materials, roof and window layout. Note the sources in the package report. Landmarks to redo this way: Bell Tower (pointed copper-green cap, arched belfry openings), Engineering Fountain (real sculpture shape), then each chosen landmark.
- **Deploy:** fixed 12 November (deployment login off, production now serves the latest `mvp`); owner confirmed the Bell Tower and fountain render at folktown.vercel.app.
- **Owner decisions, 12 November (later):** assets first, code second (`AGENTS.md`, `docs/decisions.md`, ledger in repo docs). Guns and generic non-Purdue things (props, characters, textures) use internet assets in a **modular, manifest-driven** setup so any asset swaps by editing data. Purdue buildings and custom Purdue landmarks stay procedural (revisited later; AI 3D generation only with the owner approving cost and licence). Merged so far: CC0 "Flat Guns West" weapons (owner finds them poor), Saltline-style material detail layer. Running: `local-weapons2` (weapon manifest + better guns), `local-textures` (CC0 PBR texture manifest). Art comparison page: https://claude.ai/artifact/TfN8tubWbUkgpmQZgTfziR.
- **Owner decisions, 12 November (latest, supersede the plan below where they differ):** (1) **Pivot to a Saltline fork as the game base** (branch `saltline-base`, `packages/saltline`, phase 1 = run Saltline unchanged in Vite; feasibility notes: single procedural script, no multiplayer, hand-coded ~60 m map, needs data loader + collision grid + instancing for the Mall). Merge our best work into it afterwards: campus data and `map-tools`, `shared`/`sim` (rules, bots), G2 lab weapons (`g2-lab-weapons`), CC0 textures; port landmarks/facades last; drop our renderer, HUD, input, synth audio. Decide after the owner plays phase 1. (2) **Enterable buildings (Z2 WALC interior) are out of the MVP**, moved to a later stage; the MVP is exterior only. (3) Research folder `~/Desktop/Purdue Campus map/` (ChatGPT report): 35 exterior reference photos, Purdue ArcGIS footprints (730, includes WALC and Honors), LiDAR catalog; nothing playable; adopt the photos and ArcGIS layer as references only.
- **Handoff, 12 November (end of orchestrator-1-main; everything below is merged and pushed on `mvp`, no agents running):** Z1 Purdue Mall zone (`data/zones/purdue-mall.json`, `pnpm map:bake [zone]`, 465 x 470 m, Bell Tower/WALC/Elliott/Hovde/Psych/DSAI/Forney/ME/MSEE/BHEE; Cheney Hall mapped to Chaney-Hale Hall of Science: owner to confirm; Stanley Coulter is a bounding rectangle at an assumed 14 m; Duncan Annex missing from OSM), G1 sky environment light, saltline-gameplay port, fixes for Firefox/Safari audio, bot cap 31 (`MAX_BOTS` in shared; 63 only after a Mac benchmark), Google exporter (tabled), Photoreal Lab reference in `reference/photoreal-lab/`. **Next, in order:** (1) **G2** lab weapons into `weapons.json` (Poly Haven pistol, bolt rifle, M4A1, shotgun, 2K maps) and lab weapon lighting; (2) **Z2/WALC**: detailed WALC exterior from the lab generator plus enterable interior with special features (owner has not named them; default: health station, ammo/armour pickups, weapon locker, scoreboard wall); (3) **G3/G4** bevelled `Batch` geometry, vertex weathering, facade rebuild with trim depth and per-pane glass for all Mall buildings; (4) **G8** many photographs per building into style sheets (`docs/campus-building-list.md`); (5) **G6** quality tiers (Medium 1.2 MP at 45 fps; High/Ultra 2.3 MP at 30 fps) with GTAO, scene-pass MSAA, DoF, grain; (6) loosen the wall-clock test limits (`vitest` testTimeout; synth test takes 4.9 s alone); (7) a Mac benchmark of the new zone (the unfiltered `pnpm bench` hung over 15 minutes in the Z1 worker: investigate; `node tools/bench.mjs mall-` works), owner play-test, then owner approval before any merge to `main`. Owner feedback so far: camera feel great, audio serviceable, weapons and campus fidelity still far from the target, keep everything modular, any freely downloadable asset is allowed (log in repo docs).
- **Graphics port plan (owner approved the Photoreal Lab look, 12 November; source in `reference/photoreal-lab/`, findings in `docs/graphics-research.md` and `docs/saltline-deep-findings.md`).** Work packages, one fresh Sonnet worker each, in order: **G1** sky PMREM environment light (`scene.environment`) replacing the hemisphere light (cheapest, biggest jump). **G2** weapons: bring the lab's models and 2K maps (Poly Haven pistol, bolt rifle, M4A1, shotgun) into `weapons.json` as new default variants, add the lab's weapon lighting. **G3** `Batch` bevelled boxes, swept profiles and vertex weathering (Saltline gap 2). **G4** facade generator rebuild: recessed windows, sills, cornice and trim depth, per-pane glass, baked AO, using the lab's WALC generator as the reference. **G5** WALC as a real landmark in a zone (OSM footprint, data in the lab assets). **G6** quality tiers: Medium 1.2 MP at the 45 fps floor, High/Ultra 2.3 MP with a 30 fps floor, with GTAO, MSAA on the scene pass only, DoF, grain; benchmark each on the Mac. **G7** KTX2 textures, mesh LOD and campus chunking. **G8** owner photos of landmarks into style sheets. Each must stay manifest-driven with fallbacks. **Owner decisions closed (12 November):** any freely downloadable asset may be used (CC-BY Sketchfab models included; log them in repo docs, mark `external` where licence is unclear; the owner clears licences; no paywall/login/DRM bypass, no ripping from commercial games); gather as many photographs per building as possible (G8 starts now, in parallel with G1-G2); tools like Blender and `ktx` may be installed; High/Ultra floor is 30 fps, Medium 45; paid AI 3D generation is banked for later.
- **MVP playable area (owner, 12 November; replaces the 300 m Engineering Mall box):** the Purdue Mall and its surroundings around the Bell Tower: WALC (enterable, with special gameplay features inside), the Bell Tower, the Purdue Mall with the Engineering Fountain, and the buildings directly around the Mall. From the owner's Google Earth view: Hall of Data Science and AI (DSAI), Forney Hall of Chemical Engineering, Mechanical Engineering Building, Materials Science and Electrical Engineering, BHEE, Duncan Annex, Hovde Hall of Administration, Stanley Coulter Hall, Psychological Sciences, Elliott Hall of Music (the circular hall at the bottom of the view; confirmed by the owner), Cheney Hall and the other halls on the west edge. Small and general; every building mapped out. Work packages: **Z1** re-bake the zone (`pnpm map:bake`) to cover Bell Tower to north of the Mall (check coordinates against `data/campus.json`, bounds roughly 450 x 400 m), real footprints and LiDAR heights for all those buildings, named list in `docs/campus-building-list.md`, spawns and nav; move the test fountain/Bell Tower to their real positions. **Z2** WALC interior (enterable): footprint floor plans from photos/references, doors, atrium, stairs, collision, interior lighting; special features (default until the owner says otherwise: health station, ammo/armour pickup room, a weapon locker, a scoreboard wall); this is the main gameplay addition beyond Stage 2. Per-building style sheets from as many photographs as can be found (G8, uses Wikimedia, Purdue pages, any freely downloadable photos). The owner suggests Google Earth/3D tiles for higher-quality mapping later; its terms for use in a shipped game are restricted, so use it as a visual reference only until that is checked.
- **Google data export: TABLED (owner, 12 November).** The tools are built and merged (`pnpm map:tiles`, `map:tiles:convert`, `map:streetview`; guide `docs/google-export.md`; data logged `external` in repo docs) but nothing has been run: it needs the owner's Google Cloud project, billing, the two APIs enabled and `GOOGLE_MAPS_API_KEY` in `.env.local`. Untested against real Google data (tile layout, axis handling, KTX2 are from memory). Come back to it for higher-quality mapping and building photos; do not start it unprompted.
- **Known flaky tests (wall-clock limits):** under machine load (load average 39 with workers, VS Code, Chrome running) these time out or exceed their time limits, and a different one fails each run: `client/src/audio/synth.test.ts` (4 s), `sim/test/bot-match.test.ts` (20 s), `sim/test/bot-hunt.test.ts` and `map-tools/src/tiles/tiles.test.ts` (5 s default). Re-run when the machine is quiet; a fresh session should raise these limits (vitest `testTimeout`) so they stop flaking. G1 (`g1-sky-env`: sky PMREM environment, `?env=`, default 0.12, gap 61) is merged.
- **Z1 done (branch `z1-mall-zone`):** `pnpm map:bake [zone]` reads `data/zones.config.json` and writes `data/zones/<zone>.json`; `purdue-mall` (x -190..275, z -335..135) has landmark records (Bell Tower, fountain at the real OSM position (23.7, -151.1), WALC), flat ground (no terrain model, gap 61), Stanley Coulter as a bounding box and Duncan Annex missing (gaps 62-63, matches in `docs/campus-building-list.md`). `play.html` loads it by default (`?zone=engineering-mall` for the old one), the sim clamps players to the zone bounds and the HUD shows an edge note. Shot poses `mall-*` in `tools/poses.json` open play.html.
- **Sky-only bug: fixed** (Firefox/Zen and Safari lacked AudioParam positions, audio threw every frame; `audio.ts` fallbacks, owner confirmed 12 November).
- **Saltline gameplay port merged** (`docs/saltline-gameplay-findings.md`): acceleration movement, spread model, bot hearing/aim error/shooter cap, camera feel (`game/feel.ts`), HUD effects (`game/hud-fx.ts`), synth audio backend (`?audio=synth`). 131 tests pass. Not yet checked by the owner by eye/ear. Left list with costs is in the findings doc. No agents running; start with G1 and G2.
- **Session hygiene (owner rule, 12 November):** watch context and usage; when the context gets long, write the handoff here and recommend the owner start a fresh session (`claude --model sonnet "continue the local track per docs/build-status.md"`) instead of rereading an expensive long transcript.
- **Not yet checked by anyone:** whether bots move/chase in `play.html` (verify worker saw them barely move), real mouse/keyboard play, ADS on pistol and shotgun. Next after the two running: a bots-behaviour check, generic CC0 character models for bots (unnamed military NPCs only), props (benches, lamps) from CC0 kits, then the reference-photo facade work.
- **Next (local):** render the cloud's baked zone when it lands (WP9), then the client side of Stage 2 against the `sim` contract (input to `sim`, rifle and hands, ADS, HUD, bot rendering, menus). A reference-based pass on the Bell Tower and fountain can go before or after.
- Stage 0 note: the "prototype plaza" check is met by WP3's plaza test scene, not a full port of the prototype plaza (sensible default; the real Zone supersedes it).

### Cloud client status

Client lock: free

- **Stage 2 client side merged** (~122k Sonnet): `play.html` (`?mode=ffa|tdm&diff=&bots=`) renders the baked Engineering Mall zone, pointer-lock input into `Match`, bots as capsules, rifle/pistol/shotgun with hands and ADS, decals, HUD. Not done: scoreboard, minimap, menus, sound, reload/switch animations. Known gaps 50-53. Benchmarks pending on the Mac: play.html frame rate at 1.2 MP with 7 and 31 bots, facade LOD switch cost, view-model look and POSES check. No screenshots (no GPU).

- **Bell Tower + Engineering Fountain redone and merged** (~64k, ~59k Sonnet). Wikimedia/Wikipedia were blocked from the cloud, so only search snippets were used: proportions, cap pitch, slab lean are estimates (known-gaps 12, 30, 40). Bell Tower: brick shaft, clock stage with 4 dials, arched belfry, verdigris pointed cap (`verdigris` in materials). Fountain: four leaning concrete slabs, mirror-steel jet cylinder, animated water shader (`landmarks/fountainMaterials.ts`). Lint import-order error in scene.ts fixed. Not visually checked. Benchmarks pending on the Mac: landmark triangle cost, water shader cost.

- **Cloud client, Stage 2 pass (branch cloud/stage2, ~no GPU, nothing seen on screen):** `packages/client/play.html` (+`src/play.ts`): renders `data/zones/engineering-mall.json` (`src/zone/build.ts`: ground, `buildFacade` within 150 m else `buildLowDetail`, instanced trees, Bell Tower, Fountain), runs a single-player `Match` + `BotController` (`src/game/session.ts`, 60 Hz fixed step, interpolated), pointer-lock WASD/mouse (`input.ts`), capsule bots (`figures.ts`), generated rifle/pistol/shotgun with hands, ADS, kick, reload dip, flash (`weapon.ts`), bullet marks (`marks.ts`, `impacts.ts`), DOM HUD (`hud.ts`). URL: `/play.html?mode=ffa|tdm&diff=easy|normal|hard&bots=7`; `?cam=x,y,z,yaw,pitch` gives a fixed camera without the game. Gaps 50-53. To check on the Mac: look and feel, view-model poses, benchmark of zone (14 near facades + trees).

Work package numbers are from section 8 of the plan.

## Rules for subagents, to keep usage low

- **One work package per subagent,** in its own git worktree and branch. The main session reviews the diff and merges.
- **Cheapest model that can do it.** Sonnet for ports and pipelines (packages 2, 3, 5, 6, 7). Sonnet for the effects chain (4) and facade generator (8) too; escalate to the session model only if Sonnet fails (owner asked for lowest cost). Haiku for lookups.
- **Briefs point at files, they do not paste them.** Each brief names the work package, the files to read (with line ranges where known), the deliverable, and the check that proves it.
- **Reports are ten lines or fewer:** what was built, the command that proves it, its output, anything logged to `docs/known-gaps.md`.
- **Every package ends with its test or benchmark passing.** No report of success without the command output.
- **Minor issues are logged, not fixed** (`docs/known-gaps.md`).
- No fan-out beyond two at a time without asking.

## Known line ranges, to save reading

- `reference/fidelity-test.html`: noise and canvas textures 62 to 167, batching helper 168 to 310, scene 311 to 477, rifle 478 to 562, effects chain 563 to 631, renderer and resize 632 to 645, player 646 to 689, loop 690 on. It loads Three.js r128; colours need the care described in `docs/fidelity-findings.md`.
- `reference/saltline/sky-shadows-post.txt`: the post passes begin at the line containing `SALTLINE_POST`; the function that wires them, with all tuning values, and the renderer setup are on the last line.
