> [!WARNING]
> Draft from 1 Dec 2026, written before the v1 merge. It was **never approved** and is partly out of date: online multiplayer, the whole-campus map and the merge into `v1-release` have all happened since. Kept for reference; the current state is in [v1-handoff.md](v1-handoff.md) and [build-status.md](../build-status.md).

# Zone 1 + multiplayer: plan v2

*Wed 2 → Fri 11 Dec 2026, with Sat 12 as the fallback. Revised with your answers. Nothing has been built yet.*

## Your answers and what changed

| Question | Your answer | What changed in the plan |
|---|---|---|
| Look | Keep the semi-realistic look, polished | The look section is rewritten around real materials matched to photos, realistic trees and props, and lighting first. Day 1 picks a time of day and mood instead of an art style |
| Players | 9–16 | Team deathmatch up to 8v8; the play area scales with the lobby; 16-client load tests; a performance check for 15 other players on screen |
| Game night | Fri 11 or Sat 12 Dec | 10 days instead of 7. The whole zone reaches final quality, and there's a dress rehearsal on Wed 9 |
| Hosting | Cloudflare (PartyKit) | PartyServer on Cloudflare Durable Objects, one per room. The $5/month plan goes on before game night (see costs) |
| Bots online | No, humans only; smaller area for small groups | North half for up to 8 players; the full zone for 9–16. Single-player against bots stays as it is |

## Goal

> Me and my friends can play a super high quality shooter and compete with each other.
> Immediately recognisable as Purdue, with a "wow, how does this look so good?" factor.

**Done means:**
- 9–16 friends open a link, type a name, and play free-for-all and team deathmatch online for a whole evening with no crashes or desync.
- Zone 1 is polished, semi-realistic and clearly Purdue.
- It runs at 60 fps on medium settings on an M1 Air with 16 players in the match.
- It is merged to `mvp` and deployed.

## What changes from how it's built today

| Today | From now on |
|---|---|
| 1.8 km of campus, 33 buildings started at once | **One zone**, finished end to end (looks, gameplay, performance) before the next |
| Each building written by hand as 500–1,000 lines of JS | A reusable **Purdue kit**, with each building a short **data entry**. Only 4–5 landmarks get bespoke work |
| Single-player against bots that [only fight the player](../../packages/saltline/src/modes/index.js#L4-L5) | **Online PvP for up to 16**, the critical path. No networking code exists yet |
| 8-team waves, checked on CPU only, never rendered | **3 tracks**, and every visual change rendered and compared |
| Owner approval at the end | **4 checkpoints plus game night**: you're the art director and playtester |

## Zone 1: "Heart of Campus"

Coordinates are metres from the Bell Tower; x points east, z points south. The bounds are roughly **x −120…+130, z −70…+340**, about 250 × 410 m. It forms one north–south strip, linked by Centennial Mall.

| Part | Landmarks (built bespoke) | Buildings (kit) |
|---|---|---|
| North | **Bell Tower** and its plaza, Sinninger Pond, **WALC** | Psychological Sciences (PSYC), Elliott Hall's south face |
| Middle | Centennial Mall and Centennial Mall South | Pierce Hall, CL50, Wetherill, the edge of Academy Park |
| South | **Memorial Mall** lawn and Hello Walk, **University Hall**, **Stewart Center**'s frontage | Schleman Hall, Stone Hall, the edge of Founders Park |

- **Play areas:**
  - **North half** (Bell Tower, WALC, north Centennial Mall; about 250 × 200 m) for up to 8 players. It's built first and used for the early playtests.
  - **Full zone** for 9–16 players.
- **What OSM provides for the zone:** 540 tree positions, 389 footpaths, 33 sets of steps and 34 garden beds.
- **What OSM lacks:** benches, bins, bike racks and lamps aren't tagged. We'll trace them from the 15 cm Indiana orthophoto and Mapillary photos.

### Reference photos (no campus trip needed)

The repo already has public reference photos:
- **Bell Tower:** 19 in the repo, plus 20 on Wikimedia Commons.
- **WALC:** 8 exterior shots, 12 interior shots from the architect, and floor plans.
- **Memorial Mall:** 23, mostly from Flickr.
- **Stewart Center:** 16.
- **CL50:** 19.
- **Elliott Hall:** 8.

Gaps to fill on Day 1–2, from public sources only:
- **University Hall:** nothing in the repo yet, but Wikimedia Commons has 9 photos.
- **Kit buildings** (PSYC, Pierce, Wetherill, Schleman, Stone): nothing in the repo yet. Each needs 3–6 photos, from Mapillary, Flickr or Wikimedia.

Mapillary also has 143 street-level images inside the zone. A [Bell Tower model](../../reference/models/purdue_university_bell_tower.glb) in the repo is worth evaluating as a starting point.

## Look: semi-realistic, polished

The current look stays, and the work raises its quality. There are already albedo and normal textures for brick, concrete, pavers, grass and asphalt in [public/campus/walk](../../packages/saltline/public/campus/walk), and a sky folder.

The wow levers, in order of impact:
1. **Lighting and atmosphere:**
   - one chosen time of day;
   - crisp sun shadows near the player and ambient occlusion;
   - haze for depth, and the five Poly Haven skies already in [env/sky](../../packages/saltline/public/campus/env/sky) used as lighting too, not just as a backdrop (their HDR versions are free on Poly Haven);
   - tone mapping and a colour grade.

   Saltline's renderer already has most of this; it needs tuning for a daytime campus.
2. **Materials that match the real campus:** Purdue's red-orange brick, Indiana limestone trim, slate and copper roofs, concrete and brick pavers.
   - Upgrade the current texture sets with free photo-scanned ones (Poly Haven, ambientCG), colour-matched to the reference photos.
   - Add roughness and AO maps, and compress the textures (KTX2) so they load fast.
3. **Building detail where players look** (ground level to the second floor):
   - recessed windows with frames, mullions and limestone sills;
   - cornices and parapets;
   - real entrances with doors, steps and building signs.

   The kit gives this to every building; upper floors and distant buildings stay simpler.
4. **Vegetation, the biggest gap today:**
   - realistic trees at the 540 real OSM positions, with bark and leaf textures and wind sway (for example from EZ-Tree, an open-source three.js tree generator);
   - grass near the camera, hedges and flower beds.
5. **Eye-level props:** Purdue's real benches, bins and bike racks (with bikes), lamp posts with Old Gold banners, building signs, blue-light emergency phones, scooters, planters, the Block P. Use free models where they exist, otherwise model them in Blender. (Note: Blender is no longer used (owner decision, Ojas, 7 December 2026; see `AGENTS.md`); build missing props in code instead.)
6. **Life and sound:**
   - **motion:** flags, banners, birds, falling leaves, the pond surface;
   - **sound:** **Bell Tower chimes**, footsteps that change by surface, echo between buildings.

**Trade-off:** semi-realistic is less forgiving than stylised. Wrong proportions, repeating textures and flat lighting show more. To compensate:
- lighting goes first;
- every landmark is compared against real photos from the same viewpoint;
- detail goes where players look.

**Process:**
- **Day 1:** the first GPU render of today's zone from 8 fixed viewpoints ([viewpoints.js](../../packages/saltline/src/campus/hifi/viewpoints.js)). Today's new campus code has only been checked on CPU, so this also confirms it works.
- **Mood frames:** 3 versions of the same Bell Tower view, using the existing skies (for example late afternoon, noon, sunset), with autumn or summer trees. You pick one at CP1, and it becomes the bar for every later change.
- **Every art change ships with before/after renders** from the same viewpoints.

## Multiplayer v1 (the critical path)

- **Server:** a Cloudflare Worker with one Durable Object per room, built with **PartyServer** (`partyserver` and `partysocket`, the open-source successor to hosted PartyKit).
  - Rooms are joined by link (`?room=abc`), up to 16 players each.
  - Local testing uses `wrangler dev`, and deploying uses `wrangler deploy`.
  - The game itself stays on Vercel and connects to the Worker.
  - This replaces the Fly.io choice in [decisions.md](../../docs/decisions.md#L59-L64); I'll update that doc.
- **Authority, split for good feel among friends:**
  - Each client runs its own movement and detects its own hits, so shots feel instant.
  - The server checks fire rate, range and whether the target is alive.
  - The server owns health, kills, the timer, teams and spawns.
- **Data rates:**
  - Each client sends its state 20 times a second.
  - The server broadcasts one compact binary snapshot of all players 20 times a second.
  - Shots, hits, kills and respawns are sent immediately.
  - Other players are drawn about 100 ms in the past, which makes their movement smooth.
- **How other players appear:**
  - Reuse the existing humanoid "tactical operator" body ([enemies.js L1799](../../packages/saltline/src/game/enemies.js#L1799)).
  - Show their muzzle flashes and tracers, play their gunshots with positional audio, and add name tags and team colours (Old Gold vs Black).
  - Today the game never shows more than 8 bodies at once ([`CAP = 8`](../../packages/saltline/src/modes/index.js#L11)). 15 other players need a performance check on Thu 3, and cheaper bodies at a distance.
- **Prerequisite (Day 1):** give readable names to the ~10k lines of minified code that netcode touches: `loop.js`, `enemies.js`, `weapon.js`, `hud.js`, `common.js` and `modes/`. Check them with screenshot comparisons and a scripted bot match.
- **Testing:**
  - automated: 16 simulated clients (light scripts that speak the protocol) plus 2–4 real browsers, with added lag and packet loss;
  - real: playtests at each checkpoint.
- **Cost and limits:**
  - **Development:** the free plan is enough. It allows 100,000 requests a day, and 20 incoming messages count as one request.
  - **The catch:** a full 16-player lobby uses the free quota up after about **1 h 45 min of play a day**. The server then stops working until the quota resets at 7 pm Eastern.
  - **Game night:** turn on Workers Paid (**$5/month**) beforehand. It covers about 17 hours of full-lobby play a month; beyond that it costs pennies.
- **Not in v1:** anti-cheat, matchmaking, accounts, voice chat (use Discord), and bots in online matches.

## Gameplay v1

- **Modes:** "Mall Brawl" (free-for-all) and "Gold vs Black" (team deathmatch, up to 8v8) already exist against bots and will go online. Gun Game is a stretch goal.
- **Arena design:**
  - **Boundaries:** natural ones (building walls, hedges, fences, construction barriers).
  - **Cover:** believable campus objects (planters, benches, bike racks, kiosks, event tents, utility carts, low stone walls, steps).
  - **Spawns:** a team base at each end for TDM, spread out for FFA. Spawn points are chosen away from enemies, and the existing 2-second spawn protection is kept.
  - **Sightlines:** cap long lawn sightlines, especially on Memorial Mall.
  - **Indoors:** WALC's walk-in interior is a candidate close-quarters area.
- **Shooting:**
  - Retune time-to-kill for PvP; the current values are tuned for bots.
  - Port the feel items that were only added to the abandoned `sim`/`client` code ([ranked list](../../docs/saltline-gameplay-findings.md#L153-L176)): recoil split, dynamic crosshair, queued semi-auto shots, reload sounds, reverb and shot ducking, a settings pane (sensitivity, FOV, volume).
  - Add a shotgun, an SMG and a marksman rifle to the M4 and pistol.
- **Match flow:**
  - lobby (name, team), countdown, killfeed, scoreboard on Tab, end screen, rematch;
  - **reconnect and join mid-match**, which matters with 16 people.

## The schedule

| Day | Netcode | Zone art | Gameplay | Your checkpoint |
|---|---|---|---|---|
| **Wed 2** | Rename the netcode modules; room server running locally | First GPU render of today's zone; 3 mood frames; fill the photo gaps | Lock bounds and play areas; block out boundaries, cover and spawns | **CP1 (evening):** pick the time of day and mood |
| **Thu 3** | Other players visible and moving; hits and deaths online; 15-player performance check | Material library (brick, limestone, slate, pavers) matched to photos; kit v1 | PvP time-to-kill; feel items | |
| **Fri 4** | Scoreboard, killfeed, respawns; deploy to Cloudflare | Bell Tower and plaza to final quality; vegetation v1 | FFA online | **CP2:** first online match with 2–4 friends |
| **Sat 5** | Fixes from CP2; TDM online | WALC exterior and interior; north-half kit buildings | Lobby, teams, end screen, rematch | |
| **Sun 6** | 16-client load test; binary snapshots | North-half props and ground detail | Shotgun, SMG, marksman rifle | **CP3:** playtest on the north half with as many friends as can join |
| **Mon 7** | Fixes from CP3; lag and packet-loss hardening | Memorial Mall and Hello Walk; University Hall | Spawn and sightline fixes | |
| **Tue 8** | Reconnect and join mid-match | Stewart Center frontage; south-half kit buildings and props | Full-zone play area for 9–16 | |
| **Wed 9** | Performance with 16 players | Final lighting and atmosphere; life and audio | Balance pass | **CP4: dress rehearsal** on the full zone, aiming for 10+ friends |
| **Thu 10** | Fixes from CP4; freeze | Performance pass; final screenshots | Bug bash | Merge to `mvp` with your OK |
| **Fri 11** | On call for fixes | | | **Game night** (Sat 12 fallback) |

## How the work runs

- **Three tracks** (Netcode, Zone art, Gameplay), each with one agent and its own branch, merged daily into a `zone1` branch with a Vercel preview. I integrate and report to you at each checkpoint.
- **Every art change ships with before/after renders** from the fixed viewpoints. GPU checks run one at a time on the Mac.
- **The feature list is frozen until game night.** New ideas go on a "next zone" list.

## The repeatable zone playbook (to cover the whole campus)

1. **Bounds and plan:** landmarks, play areas, boundaries.
2. **Reference pack:** 3–6 public photos per building, more for landmarks.
3. **Building data:** footprint (OSM) + height and roof (LiDAR) + materials, bay rhythm, window type and entrances (from photos), all becoming kit-built geometry.
4. **Landmarks:** bespoke builds, matched against photos from fixed viewpoints.
5. **Ground and vegetation:** from OSM.
6. **Props:** traced from the orthophoto, plus rules.
7. **Gameplay:** cover, spawns, sightlines.
8. **Look:** lighting and screenshot review against the chosen mood frame.
9. **Performance:** budgets.
10. **Playtest, then merge.**

The kit, material and prop libraries grow with each zone, so later zones should take about 2–4 days. Once the kit exists it can also give **all 232 named campus buildings** a first pass from data alone, ahead of their own zone. That lifts the whole campus from grey boxes in one step.

Building Zone 1 with the kit also replaces the Street View facades and Google-derived roofs there, which closes the legal issue for this area.

## Risks

| Risk | Level | Mitigation |
|---|---|---|
| Netcode wired into minified code | High | Rename those modules first; the simplest design that works (clients detect their own hits); first online match Fri 4; cut to FFA only if it slips |
| 15 other players on screen (today's maximum is 8 bodies) | Medium–high | Measure on Thu 3 with fake players; cheaper bodies and animation at a distance; quality presets |
| Semi-realistic falls short of "wow" | Medium | Lighting first; photo comparisons from fixed viewpoints; detail where players look; you judge at checkpoints |
| Free Cloudflare quota runs out mid-game | Medium | Workers Paid ($5/month) before game night; 20-per-second send rate |
| Too few testers before game night | Medium | 16 simulated clients for load; real playtests at CP2–CP4 |
| Scope creep (the project's history) | High | Frozen list; a "next zone" list |
| Accounts | Low | You create the Cloudflare account (agents can't sign up for you); a local server until then |

## What I need from you

1. **Approval:** reply "go", or tell me what else to change.
2. **Cloudflare, by Fri 4:**
   - Create a free account.
   - When we deploy, run `npx wrangler login`, which opens a browser sign-in.
   - Before game night, turn on Workers Paid ($5/month).
3. **Players for each checkpoint:**
   - 2–4 for CP2 (Fri 4);
   - as many as can join for CP3 (Sun 6);
   - 10+ for the dress rehearsal (Wed 9);
   - 9–16 for game night (Fri 11).
