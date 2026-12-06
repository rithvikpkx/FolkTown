# FolkTown decisions

Current decisions only. Where a later choice replaced an earlier one, only the later one is listed. [`docs/final-vision.md`](final-vision.md) is the end-state spec; where it and this file disagree it wins, and this file is brought into line.

## Product

| Topic | Decision |
|---|---|
| Core experience | A first-person shooter on the Purdue West Lafayette campus, in a browser tab |
| Top priorities | Campus fidelity and game mechanics, jointly. Walking around should feel as close as possible to the real campus, and the core gameplay should feel close to finished |
| MVP | A high-fidelity campus Zone to play on, with the core gameplay done: the end of Stage 2 |
| Order | Single-player first: a real campus slice with guns and bots. Multiplayer is added after |
| First multiplayer mode | Deathmatch: click a link, type a name, play. Free-for-all and teams |
| Match size | Up to 16 humans online. Single-player with up to 128 bots |
| Map | The whole campus is mapped. Each match is played in a Zone chosen by a pre-match vote |
| First Zone | Engineering Mall, built to full fidelity before any other |
| Combat theme | Realistic guns. The enemies are bots and unnamed military NPCs, who shoot back. An unnamed Campus Defence force fights them and cannot be damaged by the player. No shootable students or civilians |
| Quest givers | Unnamed characters who may resemble real Purdue figures. Never named, never shot or harmed |
| Release | Public and promoted around campus. Non-commercial: no ads, payments or donations. Success is measured in player count |
| Landmarks | Buildings with a clear, distinct purpose that everyone on campus recognises. First picks: WALC (the study building), the Bechtel Innovation Design Center (makerspace, with robots), and the nuclear reactor. More are chosen by going through `docs/campus-building-list.md` |
| Interiors | Every building is eventually enterable. Landmarks get themed interiors with gameplay effects. Ordinary buildings get interiors assembled from a kit of rooms, later |
| Destruction | None. Cut in favour of visual fidelity |
| Avatars | A photo cropped in the browser onto the character's head, tied to the player's device token |
| Later features | Vehicles, living campus (a running battle between Campus Defence and military NPCs, traffic, quests, sandbox mode), search and destroy, battle royale, planes |

## Look and performance

| Topic | Decision |
|---|---|
| Baseline machine | MacBook Air M1, 16 GB. 45 fps floor |
| Resolution | A pixel budget of about 1.2 million pixels by default (1× on the baseline machine). The render scale drops automatically when frames run long |
| Assets | Assets first, code second. Any freely downloadable asset may be used without tracking licences in the repo. No bypassing paywalls, logins, DRM or scraping protection, and no ripping from commercial games or purchases. Many real photographs per building for reference and textures. Tools (Blender, `ktx`...) may be installed. Frame floor: Medium 45 fps, High and Ultra 30 fps |
| Fidelity target | Textured surfaces with depth, real-time shadows, ambient occlusion, bloom, film tone mapping; proven by the prototype in `reference/` |
| Visual reference | Saltline, a browser shooter built all in code. FolkTown should feel like it graphically. The parts in use are in `reference/saltline/`. See `docs/saltline-findings.md` |
| Rendering pipeline | Saltline's: eye adaptation, wide bloom, ambient-only occlusion, contact-hardening shadows, ray-marched haze with light shafts, GPU-generated textures, and a start-up self test with fallbacks |
| Time of day | Late afternoon, about 5 pm: a low, warm sun with long soft shadows and a soft haze, leaning toward Saltline's mood. Light shafts and a mild lens flare are back, from Saltline's chain |
| Weather | Seasonal sky only. No rain |
| Water | No dynamic water and no wet-ground reflections. Static water at fountains and the pond in front of WALC |
| Glare and reflections | Kept subtle |
| Rifle and cars | Prototype quality is acceptable for now |

## Campus data

| Topic | Decision |
|---|---|
| Base data | OpenStreetMap footprints, roads and paths |
| Heights | Indiana statewide LiDAR (only 4% of campus buildings have a height or floor count in the map data), then floor counts, then defaults |
| Coverage standard | High quality across the whole campus, not just the first Zone |
| Facade accuracy | Own photos, turned into a per-building style sheet |
| Google Earth and similar | Reference only; nothing is extracted |

## Technical

| Topic | Decision |
|---|---|
| Stack | TypeScript, Three.js (WebGL renderer), Vite, Vitest, pnpm workspaces, Biome. Details in `docs/tech-stack.md` |
| Collision | In the Stage-1 `sim`, the player is a circle with a height range, collided against building footprint edges, not boxes. Online play collides against the bake in the Server collision row |
| Packages | Created when they first get code, not up front. Stage 0 has `client` and `tools/` only |
| Game server | One authoritative Node WebSocket server in the owner's donator slot on DanBot Hosting's donator gaming node: an AIO server on the Dono-03 node, set up by DanBot staff, running the game since 2 December 2026. Hosted server only: no peer-to-peer, no LAN mode |
| Authority | The server decides what happens: movement, hits, damage and scores. Each client predicts only its own player and draws everyone else from server snapshots |
| Shared rules | One TypeScript port of Saltline's movement, collision and weapons, in `packages/sim/src/saltline`, runs on the server and in each client's prediction. It keeps single-player's quirks on purpose, for parity with `hands.js`. For example, a held trigger gets one automatic reload per hold: if the next magazine runs dry while the trigger is still held, the weapon stops until it is pressed again |
| Lag compensation | The server judges each attack against the other players rewound to what the attacker was drawing, at most 350 ms back. The window covers the round trip, the interpolation delay and the input queue: about 285 ms at a 150 ms round trip. Lag switching inside it is a known gap |
| Transport | WebSocket over TLS, using the `ws` library behind a `Transport` interface. The target is port 443 at `play.<domain>`: Cloudflare provides the TLS and holds the domain's DNS, and DanBot's Domains tab is the fallback. Until the domain exists, the server serves TLS itself on its own port, at `wss://folktown.duckdns.org:8624`, with a free Let's Encrypt certificate for that DuckDNS name. Plain `ws://` works only from `http` pages, such as local development |
| Rates | Simulation and commands at 60 Hz; snapshots at 30 Hz |
| Wire format | Binary commands and snapshots; JSON control messages. Both go through the codec in `shared` |
| Server collision | A bake of Saltline's live physics world, made with `pnpm net:bake` and checked against that world to within 1 mm. Not map-tools output. The bake is deterministic: hotspots start building in a fixed order (the `union` and `mackey` pads first, then by module id), so the same source always gives the same bytes |
| Server bots | Bots run on the server, through the same player and weapon code as people. A room is topped up to 8 players while anyone holds a seat (`BOT_FILL`); a bot leaves when a person joins |
| Restarts | Rooms survive a server restart, so a deploy doesn't end the Matches unless it changes the Collision bake. A protocol change makes browsers reload; a player is designed to keep their Seat then by choosing Join within 60 s (not yet tested end to end). A drain writes a state file with each Room's Seats, names, scores, Resume tokens and Match time left; the next start restores it if it is at most 120 s old, and holds each Seat for 60 s for its player's reconnect. Positions and Bots aren't saved, and a crash or a force-stop saves nothing. On DanBot's AIO server, deploys never send the panel's "restart", whose signal never reaches the game server: the panel would force-stop it after 10 minutes, saving nothing. Details under "Restarts" in `docs/multiplayer.md` |
| Site | Vercel, at `https://folktown.vercel.app` for now. The owner is buying a new domain for FolkTown (not chosen yet), with DNS on Cloudflare. The site then moves to `<domain>`, and the game server goes at `play.<domain>`. `rithvik.si` stays at Hostinger and is not used |
| Player data | SQLite and avatar images on a volume attached to the game server. No Supabase. On DanBot, that volume would be the server's own disk plus panel backups. Needed from Stage 4; online play stores no player data yet |
| Identity | A typed name plus a device token kept in the browser. No login provider |
| Deferred problems | Moderation, privacy, likeness and capacity are tracked in `docs/refinements-backlog.md` and handled after the main implementation |
| Cost | $0 until multiplayer. The game server runs in the owner's existing DanBot donator slot, which is already paid for, so online play adds no monthly bill. Small paid services are fine when they can be reused for other personal projects |

## Process

| Topic | Decision |
|---|---|
| Start | One person builds the first working version: real campus slice, guns, basic physics |
| Team | Four people later, one area each: architecture and server; client gameplay; campus pipeline; bots, NPCs and vehicles |
| Specs | Contracts as code: types, signatures and failing tests written by a top-tier model; cheaper models make them pass |
| Build order | Playable stages. Each is runnable and benchmarked before the next starts |
| Velocity over polish | Development speed and getting the game to players come first. The goal is something to play that looks good. Minor polish and obscure bugs that do not affect core gameplay are logged in `docs/known-gaps.md` and skipped |
| `docs/` and `reference/` | Design and reference only. The game's code lives in the same repository, outside these two folders |
