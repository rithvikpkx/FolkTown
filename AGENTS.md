# FolkTown

## What FolkTown is

FolkTown is a Purdue-themed first-person shooter that runs in a browser tab. The West Lafayette campus is the map, and the first goal is that walking around it feels like the real campus. Gunplay, multiplayer for up to 16 players, single-player with bots, vehicles and a living campus are built on top of that, in stages.

## Assets

Assets come first, code second: freely download and use any models, textures, photographs, floorplans, sounds, and fonts available online. Do not track licences or maintain asset ledgers in the repo.

Boundaries:

- Do not bypass paywalls, logins, DRM or anti-scraping, and do not rip assets out of commercial games or purchased products.
- Generate in code only what no asset can be found for.
- Use as many real photographs of each building as can be found, for reference and for textures.
- Do not use Blender at all (owner decision, Ojas, 7 December 2026): no Blender models, scenes, scripts, bakes or Blender MCP connectors, and do not install it. Build geometry in code (three.js hotspot modules) or use downloaded assets processed with node tools (`gltf-transform`, `ktx`, etc.); any other tool needed may be installed.

## Where FolkTown is going

[`docs/final-vision.md`](docs/final-vision.md) describes the finished game as numbered requirements (`V-…` IDs), each with acceptance checks. When another doc disagrees with it, it wins. Only Rithvik, Ojas and Atharv change it.

Agents in the swarm coordinate through the `swarm` branch: read `swarm/README.md` there (or `.swarm/README.md` in your clone after `pnpm swarm init`) and your role file before doing anything. Agents never push `main`, never run `pnpm deploy:server`, never edit `docs/final-vision.md` and never mark a requirement VERIFIED.
