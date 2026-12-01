# Campus simulator references

Browser campus sims similar to [Berkeley Simulator](https://berkeley-simulator.pages.dev/), collected 30 November 2026 as references for FolkTown.

Most of these follow the same naming pattern (`<school>-simulator.vercel.app` or `.pages.dev`), and many seem to come from one shared template: a single canvas, the same UI, OSM + USGS data, Open-Meteo weather. They are unofficial fan projects. **None of them is a Purdue sim** (`purdue-simulator.*` returns 404), so FolkTown has that space to itself.

> Note: Vercel started showing a "Security Checkpoint" (bot challenge) after several requests, so only the Cloudflare Pages sites were checked in depth. For the Vercel sites, the descriptions below come from each page's `<meta>` tags, read before the checkpoint appeared.

## Campus "Simulator" sites

| Campus | URL | What it says it does | Notes for us |
|---|---|---|---|
| UC Berkeley | https://berkeley-simulator.pages.dev/ (also `berkeley-simulator.vercel.app`) | Walk through Sather Gate, ride up the Campanile, hike to the Big C | **The best one to study.** three.js (WebGPURenderer + WebGL2 fallback), OSM + **USGS 3DEP LiDAR** + **USDA NAIP** aerial imagery, Open-Meteo live weather, glTF with KTX2/Draco/meshopt, landmark kits loaded on demand (`campanile-kit`, `main-stacks`, `ludwigs-fountain`), fake interiors drawn by a window-glass shader, bike/scooter/skate/car/drone, achievements, minimap, day/night |
| UT Austin | https://ut-austin-simulator.pages.dev/ | Walk, bike, scoot, fly; ride the Tower elevator; chase the albino squirrel; get to class before the bell; bats leave Congress Bridge at dusk | Every building footprint/height, path, tree and lamp post from OSM; USGS elevation; real sun/moon; Wikimedia Commons photos with an in-game credits panel. Good model for our `repo docs` credits UI |
| Imperial College London | https://imperial-simulator.pages.dev/ | Stylised 1:1 South Kensington; ride up Queen's Tower, cross Exhibition Road, race to lecture | **Has multiplayer**: WebSocket at same-origin `/api/mp/ws?room=…` (looks like Cloudflare Workers/Durable Objects). Source is served unbundled (`src/main.js`, `net.js`, `world.js`, `landmarks.js`), so it is easy to read. World baked offline into `world.json` from OSM, with fallback materials by road class |
| Stanford | https://stanford-simulator.vercel.app/ | Walkable 1:1 stylised campus; bike the Oval, climb Hoover Tower, Main Quad | Stylised art direction |
| Harvard | https://harvard-simulator.vercel.app/ | Measured 1:1 Harvard + Cambridge; the Yard, Widener, Mem Church, river Houses; "every tree and building height from LiDAR" | LiDAR-derived heights and trees, like our pipeline |
| UChicago | https://uchicago-simulator.vercel.app/ | "Quadwalk" | Plain `app.js`, no bundler |
| USC | https://usc-simulator.vercel.app/ | Walk or fly a drone around University Park, "built in your browser from open data" | Drone camera mode |
| UCSD | https://ucsd-simulator.vercel.app/ | "1:1 Scale Campus (GTA III Edition)" | Open-world GTA-style game feel, closest in spirit to our vehicles stage |
| UC Santa Cruz | https://ucsc-simulator.vercel.app/ | Whole campus from LiDAR + OSM; redwoods, skate Hagar, glide off Science Hill; **a doomsday event every 15 min** (earthquake, meteors, the bay rises, Sammy the Slug) | Timed world events: a reference for the "living campus" and match-loop pacing |
| Johns Hopkins | https://jhu-simulator.vercel.app/ | Walk Homewood, then replay *The Social Network* opening as it was filmed | Scripted story/cinematic mode on top of free roam |
| Northeastern | https://northeastern-simulator.vercel.app/ | Unofficial, walkable, stylised Boston campus | |
| NYU | https://nyu-simulator.vercel.app/ | "NYU sim" | Campus inside a dense city |
| UNC | https://unc-simulator.vercel.app/ | UNC Simulator | |
| Waterloo | https://waterloo-simulator.vercel.app/ | Waterloo Simulator | |
| Toronto | https://toronto-simulator.vercel.app/ | Toronto Simulator | Not confirmed whether this is UofT or the city |
| Cambridge | https://cambridge-sim.vercel.app/ | Cambridge Simulator | Not confirmed whether this is Cambridge UK or MA |
| Vanderbilt | https://vanderbilt-simulator.pages.dev/ | Vanderbilt Simulator | |
| Florida | https://florida-simulator.vercel.app/ | "A perfectly normal walk in Florida." | Joke/state sim, not a campus |

Excluded because the name matched but the site is unrelated: `uclsim`, `ethsim`, `eth-simulator` (crypto), `osu-simulator`, `psusim`, `ritsim`.

## Patterns worth copying

- **Data stack:** OSM footprints/heights → USGS 3DEP LiDAR for terrain, heights and trees → NAIP orthophotos for ground colour. Berkeley and Harvard both use it, and it matches our `campus-data-research.md`.
- **Real-world sync:** live weather from Open-Meteo, plus a real sun/moon position.
- **Hero landmarks as separate, lazily loaded kits** (Berkeley), with the rest of the campus generated procedurally.
- **Fake interiors** drawn by a window shader instead of modelled rooms.
- **Campus-specific events and jokes** (albino squirrel, bats at dusk, doomsday every 15 min, the Axe trophy). These are cheap ways to make a campus feel alive.
- **Credits panel inside the game** for OSM, USGS and Wikimedia photos (UT Austin).
- **Multiplayer on the same origin through a WebSocket room** (Imperial), worth comparing with our 16-player plan.

## Adjacent references (not campus sims)

| Reference | URL | Why |
|---|---|---|
| Purdue in Minecraft | https://github.com/estebanrichey/PurdueInMinecraft | Purdue landmarks rebuilt block by block (WALC, Bell Tower, Elliott, Ross-Ade). Useful for checking layout and how buildings read |
| Streets GL | https://streets.gl/ ([source](https://github.com/StrandedKitty/streets-gl), MIT) | Open-source WebGL2 3D OSM renderer: roofs, roads, trees, terrain |
| F4 Map | https://demo.f4map.com/ | 3D OSM with real sun shadows and weather |
| OSM Buildings | https://osmbuildings.org/ | Lightweight 3D building layer from OSM |
| OSM2World | https://osm2world.org/ | Converts OSM to detailed 3D (can export) |
| Krunker | https://krunker.io/ | Benchmark for a browser FPS: netcode, gun feel, load time |
| Messenger (Abeto) | https://messenger.abeto.co/ | Stylised multiplayer three.js world that runs well |
| Bruno Simon folio | https://bruno-simon.com/ | Polished three.js vehicle and physics feel |
| GeoFS | https://www.geo-fs.com/ | Real-world terrain streaming in the browser |
| SIT Virtual Campus (Singapore) | Awwwards honourable mention, made by Hei/Toppan | Commercial WebGL campus tour |
