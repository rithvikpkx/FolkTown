# FolkTown

A Purdue-themed first-person shooter in the browser, with the West Lafayette campus as the map. It is built on Saltline (Three.js) and plays single-player or online, up to 16 players with Bots.

## Play

- **https://folktown.vercel.app**: the latest release, deployed from `main`.
- **https://folktown-git-dev-rithvikpkx-7614s-projects.vercel.app**: `dev`, where changes are tested before they reach `main`.

Single-player starts from the title screen. **Online** connects to the game server at `wss://folktown.duckdns.org:8624`. From there you can use Quick Play, or share a Room by its code or an invite link.

| Key | Action |
|---|---|
| W A S D, mouse | Move, look |
| Left / right mouse | Fire / aim |
| R | Reload |
| Q | Sidearm |
| 3 | Hammer |
| F | Melee |
| B | Skin |
| Space / Shift / C | Jump / sprint / crouch |
| Tab | Scores |
| M / T / Y | Map / fast travel / fly (single-player) |
| Esc | Pause |

## Run it locally

You need Node 24 and pnpm 12.18.0 (`npx -y pnpm@12.18.0` works without installing pnpm):

```sh
pnpm install
pnpm dev         # the game, at http://localhost:5173 (add ?walk=1 for the campus walk)
pnpm server      # optional: a local game server at ws://localhost:8787
```

To play against the local server, open `http://localhost:5173/?server=ws://localhost:8787`. `pnpm test` runs the tests and `pnpm -r typecheck` the type checks.

## Branches

There are two long-lived branches. `main` is production: every push to it rebuilds https://folktown.vercel.app. `dev` is for testing: merge finished work into it first and check its preview, then merge `dev` into `main`. Work on a short-lived branch off `main` and delete it once it is merged. The tag `v1.0.0` marks the first release.

Every push to any branch builds a Vercel deployment, and the free plan allows 100 a day, so push finished work together. A change to the map's colliders needs a new Collision bake, and the game server has to be redeployed right before that change reaches `main` ([`docs/multiplayer.md`](docs/multiplayer.md)).

## Docs

- [`docs/final-vision.md`](docs/final-vision.md): what the finished game is, requirement by requirement.
- [`docs/swarm-quickstart.md`](docs/swarm-quickstart.md): how the three of us run the agent swarm that builds towards it.
- [`docs/build-status.md`](docs/build-status.md): where things stand. Start here.
- [`docs/multiplayer.md`](docs/multiplayer.md): online play, the game server and deploying it.
- [`docs/hifi-map.md`](docs/hifi-map.md) and [`docs/alt/HANDOFF.md`](docs/alt/HANDOFF.md): the campus map.
- [`docs/known-gaps.md`](docs/known-gaps.md): known problems.
- [`docs/implementation-plan.md`](docs/implementation-plan.md), [`docs/decisions.md`](docs/decisions.md) and [`docs/tech-stack.md`](docs/tech-stack.md): what is built and what comes next, the decisions behind it and the stack.

Map data from OpenStreetMap contributors.
