# FolkTown tech stack

The stack is fixed as below. Free-tier figures were read from each provider's own pages on 12 November 2026; they change, so re-read them before depending on one.

## Decided

| Layer | Choice | Why |
|---|---|---|
| Language | TypeScript everywhere | One language across client, match rules, server and tools |
| Rendering | Three.js with its WebGL renderer | The prototype's whole pipeline is proven on it. The newer WebGPU renderer uses a different material system and is not needed |
| Client build | Vite | Fast, minimal configuration |
| Tests | Vitest | Same toolchain as Vite; runs the match rules with no browser |
| Monorepo | pnpm workspaces | `shared`, `sim`, `netcode`, `client`, `saltline`, `server`, `map-tools` as separate packages |
| Lint and format | Biome | One tool instead of two |
| Physics | None to start: in the Stage-1 `sim`, the player is a circle with a height range, collided against building footprint edges. Online play collides against a bake of Saltline's physics world instead (`pnpm net:bake`) | Buildings are extruded footprints, so this is exact for angled walls and courtyards. Add an engine only when something needs it |
| Game server | Node with the `ws` library, running the same `sim` package | Plain Node runs on every host listed below |
| Protocol | Binary commands and snapshots, JSON control messages, behind a codec interface in `shared` | A 16-player snapshot is about 375 B, several times smaller than the same data in JSON, and decoding it creates no garbage. Control messages are rare, so they stay JSON and easy to debug |
| Game server hosting | DanBot Hosting: the owner's donator slot on the donator gaming node | See below. Already paid for. Needed from Stage 3 |
| Player data, leaderboards, avatars | A SQLite file and an image folder on the game server's own disk. On DanBot, that means the server's disk plus panel backups | No separate database service. Needed from Stage 4 |
| Identity | A typed name plus a random device token kept in the browser | No login provider to run. A proper login can be added later if it is ever needed |
| Site hosting | Vercel (Hobby) | Static files only |
| Addresses | `<domain>` for the site and `play.<domain>` for the game server. Until the domain exists, the site is at `https://folktown.vercel.app` | A new domain for FolkTown, with DNS on Cloudflare. The owner buys it; it is not chosen yet. `rithvik.si` is not used |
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

Checked on 1 December 2026.

- The game server runs in the owner's donator slot on DanBot Hosting's donator gaming node. DanBot staff set it up by hand on their Pterodactyl panel, as an AIO or Node.js server. Both types include Node.js. The slot is already paid for.
- Staff-made servers have no published limits, so the setup script reads them from the panel API. For comparison, DanBot's bot creates gaming servers with 6 GB RAM, no CPU cap and 5 ports. The game server needs about 0.3 GB and well under one CPU thread.
- The server listens on the port the panel allocates (`SERVER_PORT`). It is one bundle, `server.mjs`, for Node 20.12 or later, plus the two collision files.
- `tools/net/danbot-setup.sh` is run once. It saves the server ID and a client API key in `.env.deploy`, sets the startup variable, reads the limits and the ping, and sets up TLS. After that, `pnpm deploy:server` deploys through the panel's client API.
- TLS: Cloudflare proxies the game server's hostname to the server's port, through an Origin Rule, with an origin certificate on the server. Cloudflare proxies WebSockets on every plan. The panel's Domains tab is the fallback.
- No transfer limit is documented. A full room uses about 2 Mbit/s, or about 0.75 GB an hour.
- The node's CPU is shared with other servers. DanBot's FAQ (updated 25 November 2026) still says the gaming nodes have "no ETA on their return", although this server exists.
- One server, no redundancy. A deploy restarts it and ends the matches in progress; clients reconnect to a fresh room.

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
