# FolkTown tech stack

The stack is fixed as below. Free-tier figures were read from each provider's own pages on 12 November 2026; they change, so re-read them before depending on one.

## Decided

| Layer | Choice | Why |
|---|---|---|
| Language | TypeScript for the online rules, protocol, netcode and server; JavaScript in the Saltline fork and the map modules | Saltline came as built JavaScript, and the map modules were written against it |
| Rendering | Three.js with its WebGL renderer | Saltline's whole pipeline is built on it. The newer WebGPU renderer uses a different material system and is not needed |
| Client build | Vite | Fast, minimal configuration |
| Tests | Vitest | Same toolchain as Vite; runs the match rules with no browser |
| Monorepo | pnpm workspaces | `saltline` (the game), `sim` (the rules online play shares), `shared` (the protocol), `netcode`, `server` and `map-tools` as separate packages |
| Lint and format | Biome | One tool instead of two |
| Physics | Saltline's own: a capsule against boxes, footprint prisms and a height field. Online play collides against a bake of that world (`pnpm net:bake`) | No general physics engine. Add one only when something needs it |
| Game server | Node with the `ws` library, running the same `sim` package | Plain Node runs on every host listed below |
| Protocol | Binary commands and snapshots, JSON control messages, behind a codec interface in `shared` | A 16-player snapshot is about 375 B, several times smaller than the same data in JSON, and decoding it creates no garbage. Control messages are rare, so they stay JSON and easy to debug |
| Game server hosting | DanBot Hosting: the owner's donator slot on the donator gaming node | See below. Already paid for. Needed from Stage 3 |
| Player data, leaderboards, avatars | A SQLite file and an image folder on the game server's own disk. On DanBot, that means the server's disk plus panel backups | No separate database service. Needed from Stage 4 |
| Identity | A typed name plus a random device token kept in the browser | No login provider to run. A proper login can be added later if it is ever needed |
| Site hosting | Vercel (Hobby) | Static files only |
| Addresses | `<domain>` for the site and `play.<domain>` for the game server. Until the domain exists, the site is at `https://folktown.vercel.app` and the game server at `wss://folktown.duckdns.org:8624` | A new domain for FolkTown, with DNS on Cloudflare. The owner buys it; it is not chosen yet. `rithvik.si` is not used |
| Map tools | TypeScript scripts, plus one Python step for LiDAR heights | LiDAR rasters are far easier to read with Python's geospatial libraries |
| Benchmark and screenshots | Headless Chrome driven over its debugging protocol | Already working in `reference/` |

Pin exact versions of everything when the repository is created, using the current stable releases at that time.

Nothing with a bill attached is needed for Stages 0 to 2. Single-player runs entirely in the browser.

## Expected cost

| When | Monthly cost |
|---|---|
| Stages 0 to 2 | $0 |
| Stage 3 onward | $0 extra. The game server runs in the owner's existing DanBot donator slot |

Small paid services are acceptable where they can be reused for other personal projects.

## Hosting tiers, as checked

### Site: Vercel Hobby

- Free. 100 GB data transfer and 1,000,000 requests a month, 100 deployments a day.
- **Personal, non-commercial use only.** Fine for this project as it stands; it would need the paid plan if the game ever earned money.
- Cannot hold open game connections. It serves the site and the baked campus files, nothing else.

### Game server: DanBot Hosting

Checked on 1 December 2026. The server details are from the first deploys, on 2 December 2026.

- The game server runs in the owner's donator slot on DanBot Hosting's donator gaming node: an AIO server named "AIO" on the Dono-03 node, at `dono-03.danbot.host:8624`. DanBot staff set it up by hand on their Pterodactyl panel. It runs the panel's Node 26 image with the startup command `node server.mjs`. The slot is already paid for.
- Staff-made servers have no published limits, so the setup script reads them from the panel API. For comparison, DanBot's bot creates gaming servers with 6 GB RAM, no CPU cap and 5 ports. In the server bench (`pnpm net:bench`) on an Apple M5 Pro, four full Rooms of 8 people and 8 Bots used 65–116 MB of memory and 0.22 ms of CPU per Tick on average, well under one CPU thread.
- The server listens on the port the panel allocates (`SERVER_PORT`). It is one bundle, `server.mjs`, for Node 20.12 or later, plus the two collision files.
- `pnpm net:setup` (`tools/net/danbot-setup.sh`) is run once. It saves the server ID and a client API key in `.env.deploy`, sets the startup variable, reads the limits and the ping, and sets up TLS. After that, `pnpm deploy:server` deploys through the panel's client API. `docs/multiplayer.md` has the details.
- TLS comes in stages, chosen by `TLS_ROUTE` in `.env.deploy`:
  - The first deploy, `none`: plain `ws://dono-03.danbot.host:8624`. Browsers allow that only from `http` pages, such as local development, so the live site could not use it.
  - Today, `direct`: the server serves `wss://folktown.duckdns.org:8624` itself. `folktown.duckdns.org` is a free DuckDNS name in the owner's account, pointing at the node (82.38.134.56). Its certificate is a free Let's Encrypt one, issued with `acme.sh` through a DNS challenge: DanBot gives the server only its allocated port, with no port 80 or 443, so the other ways of proving the name are impossible. It expires on 2 March 2027 and is renewed by hand; `docs/multiplayer.md` has the steps.
  - The target, `cloudflare`: Cloudflare proxies `play.<domain>` on port 443 to the server's port, through an Origin Rule, with an origin certificate on the server. Cloudflare proxies WebSockets on every plan. The panel's Domains tab (`domains`) is the fallback.
- No transfer limit is documented. Each person receives about 11.3 KB/s, so a full room of 16 people uses about 1.5 Mbit/s, or about 0.7 GB an hour.
- The node's CPU is shared with other servers, and a Tick costs far more there: the core is slow, and the hypervisor gives 10–13% of the machine's CPU time to other guests (steal), which counts as the server's own CPU time. There is no CPU quota, so nothing is throttled. In the two latest 5-minute soaks against the live server, 15 bot clients gave an average Tick of 1.39–1.57 ms against the 1 ms budget, a p99 of 10.8–11.3 ms against 4 ms and 1.09–1.42% of Ticks late or skipped against under 0.1%, mostly in sending to the sockets (TLS writes), while everything players notice stayed within budget. Even with nobody playing, about 0.15% of Ticks start late there, so a different host, which is the owner's decision, is the likely fix rather than code (`docs/known-gaps.md`, row 103). DanBot's FAQ (updated 25 November 2026) still says the gaming nodes have "no ETA on their return", although this server exists and runs the game.
- One server, no redundancy. A deploy restarts it, but the Rooms survive: the old process saves them as it drains, the new one restores them, and players come back to the same Room, Seat and score after about 12 s, most of it the panel starting the server again. A crash or a force-stop loses them, and on DanBot's AIO server the panel's Stop and Restart buttons end in a force-stop (`docs/known-gaps.md`, row 76).

Alternatives looked at:

| Host | Cost | Always on? | Why not first choice |
|---|---|---|---|
| Fly.io, smallest always-on machine | $2.19 a month for shared CPU and 256 MB; volumes $0.15 per GB a month. A card is required; bills under $5 a month are currently waived | Yes | Replaced by the DanBot slot at the owner's request. The fallback if the gaming node stays unusable: the server is one bundle plus two data files |
| Render, free web service | $0, no card | No. Sleeps after 15 minutes idle; about a minute to wake | The wake-up delay, and Render says not to use it for production. A good zero-cost fallback: the server is plain Node, so moving is a configuration change |
| Cloudflare Durable Objects, free plan | $0 | Yes | 100,000 requests a day with 20 incoming WebSocket messages counted as one: about 104 minutes of a full 16-player match a day. Different runtime from Node |
| Railway | $5 a month on Hobby | Yes | Costs more than Fly.io for the same job |
| Koyeb | No free compute tier found | | |
| Oracle Cloud Always Free | Could not be verified | | Unverified |

### Player data: why not Supabase

- The free plan allows two active projects, and both slots are already in use.
- Supabase Pro is $25 a month, which includes one project; each further project is about $10 a month. That is far more than this project's data needs justify.
- A paused free project does not count toward the limit, so pausing an unused one would free a slot at no cost. Free projects also pause themselves after a week without activity.
- The data here is small and simple: player records, leaderboard rows and face textures of roughly 10 KB each. A SQLite file on the game server's own volume holds all of it with nothing else to run.
- If avatars ever outgrow the volume, Cloudflare R2 stores 10 GB free with no charge for downloads.

## Not chosen

- **WebGPU renderer:** not needed for the target look, and it would mean re-proving the prototype.
- **A physics engine from day one:** unnecessary for a static world of boxes.
- **Peer-to-peer networking:** campus networks often block it, and it is a second networking layer to maintain.
- **Supabase:** both free project slots are in use and the paid plan starts at $25 a month.
- **A game engine (Unity, Godot, PlayCanvas editor):** the project's premise is everything generated in code, in the browser.

## Sources

- https://docs.danbot.host/faq/
- https://github.com/DanBot-Hosting/Pterodactyl-Discord-Bot/blob/main/createData_Prem.js
- https://developers.cloudflare.com/network/websockets/
- https://render.com/docs/free
- https://docs.fly.io/about/pricing
- https://developers.cloudflare.com/durable-objects/platform/pricing/
- https://docs.railway.com/reference/pricing/plans
- https://www.koyeb.com/pricing
- https://vercel.com/docs/plans/hobby
- https://supabase.com/pricing
- https://developers.cloudflare.com/r2/pricing/
