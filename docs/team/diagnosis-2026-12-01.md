> [!NOTE]
> Written by Rithvik's agent on 1 Dec 2026, before the v1 merge. It describes the repo as it was then (for example `high-fidelity-maps`, since merged and deleted). Kept for reference; line links may have drifted.

# FolkTown: why the "weekend project" still isn't done

*Snapshot: 1 December 2026, 17:35, branch `high-fidelity-maps` at `8db41fa`. This is analysis only; no code was changed.*

## Short answer

**You're not slow. You finished the weekend project on day one, then started a much bigger project without noticing.**

- On 12 November (199 commits that day) you had a playable shooter, built on Saltline, with bots on an OSM + LiDAR Purdue campus. That matches what Saltline is, and it's what the [original pitch](../../docs/original-pitch.md#L26) asked for: graphics "similar to minecraft or krunker".
- Everything since has gone into a different goal: **making a real place look real**, and now at "GTA 6" quality. Three problems with that:
  - Art for a real place is the most expensive part of any open-world game.
  - The internet doesn't have the data for it.
  - Your current method, AI agents hand-writing each building as JavaScript, can't get much better than it already is.
- There have been about **6 days of activity in 20 calendar days**, mostly two bursts (12 Nov and 1 Dec). The project feels long because the calendar is long and the target keeps moving, not because too little is being made.

**What you already have is real:** a working shooter with bots, LiDAR terrain, fast travel, a minimap, 33 roughly recognisable landmarks, a playable frame rate on an M1, and automatic Vercel deploys. Most hobby projects never get this far. The browser campus sims you collected (Berkeley, UT Austin, Harvard) use the same OSM + LiDAR + orthophoto stack with a few hero landmarks ([campus-sim-references.md](../../docs/campus-sim-references.md#L36-L38)). That is what a weekend of AI-assisted work looks like, and FolkTown is at or beyond that bar.

## Where the time went

| | |
|---|---|
| Days with commits | 12 Nov (199), 13 Nov (3), 23 Nov (25), 24 Nov (6), 30 Nov (4), 1 Dec (154) |
| Authors | Rithvik 364, Claude co-authored 26, Ojas 1 |
| Branches and worktrees | About 100 local branches and 72 git worktrees |
| Written today | +25,900 lines in `packages/saltline/src`. All but about 800 of the 18,031 lines of hotspot building code were written today |
| Shipped | `main` last moved 12 Nov and `mvp` (production) 23 Nov. `high-fidelity-maps` is 209 commits ahead of `mvp` and ["waiting for the owner's approval"](../../docs/hifi/HANDOFF.md#L3) |
| Played by anyone else | There are no playtest notes. Match rules are still ["untuned"](../../docs/known-gaps.md#L25) |

## Why Saltline took one prompt and this doesn't

| | Saltline | FolkTown |
|---|---|---|
| World | An invented container port with an 80 × 60 m play area ([deep findings](../../docs/saltline-deep-findings.md#L19)) | A real campus. The hifi region is about 1.75 × 1.1 km ([hifi-map.md](../../docs/hifi-map.md#L94)), roughly **400×** the area |
| Content | About 35 kinds of prop (containers, crates, barrels), repeated | 232 unique named buildings, and you want interiors too |
| Ground truth | None. Any believable container counts as correct | Every building has a right answer, and your players walk past it daily |
| What hides flaws | Night, rain and fog | Midwest daylight |
| Engine | No LOD and no culling ([L61](../../docs/saltline-deep-findings.md#L61)), with one shadow map covering about 80 m | Needs streaming, LOD and long view distances |

**AI code generation is great at *believable* and bad at *accurate*.**
- "A rainy container port" is all general knowledge: the model knows what containers look like.
- "The west side of Hovde Hall" needs facts the model doesn't have, and a person to check the result.

That's why one prompt made Saltline, while 33 agent teams make buildings that read as ["a good game building and not as a photograph"](../../docs/graphics-research.md#L13).

## Root causes

### 1. The target keeps moving

- **The original pitch** asked for Krunker-style graphics ([L26](../../docs/original-pitch.md#L26)). It also asked for:
  - every building destructible *and* enterable ([L14](../../docs/original-pitch.md#L14));
  - avatars made from selfies ([L16](../../docs/original-pitch.md#L16));
  - Call of Duty modes, battle royale and open world ([L18](../../docs/original-pitch.md#L18));
  - flyable planes and drivable buses ([L30](../../docs/original-pitch.md#L30)).
- **Now** the goal is "GTA 6-like, super high quality". GTA V was reportedly made by more than a thousand developers over several years, and GTA VI by more people over longer.
- **Free roam like GTA is not just a map.** It needs traffic, pedestrians, missions, police and vehicles.
- **"Done" is never written down,** so each improvement just exposes the next gap.

### 2. The data you're counting on doesn't exist in the form you need

| Source | What it gives you | What it doesn't |
|---|---|---|
| OSM | 1,705 footprints (about 550 are houses), paths, trees | Heights on 10 buildings (0.6%) and roof shapes on none ([research](../../docs/campus-data-research.md#L11-L16)) |
| LiDAR (QL2, about 2 points/m²) | Heights, roof planes, terrain | Facades, windows, fine detail |
| Indiana orthophoto | Colour from directly above | Walls |
| Google and Apple 3D | Everything, from the air | At eye level it's melted ([example render](../../docs/img/google/union-street.jpg)), and Google's policies bar caching it or making content from it ([L106](../../docs/graphics-research.md#L106)) |
| Street View | Facades that face a street | Backs and roofs. Photos are at an angle, with trees and cars in the way. The same policy problem applies |
| Purdue floor plans | Nothing | Not public ([L57](../../docs/campus-data-research.md#L57)) |
| Photos online | Marketing shots of famous landmarks | Most buildings. The agents had "no photo access" for the Bell Tower ([L22](../../docs/known-gaps.md#L22)) and rebuilt the Engineering Fountain "from text descriptions only" ([L30](../../docs/known-gaps.md#L30)) |

There is no Purdue campus 3D model to download. **Someone has to make the buildings. That is the real job.**

### 3. Buildings are made by AI agents typing geometry without being able to see well

- There are 33 hotspot modules, 18,031 lines of hand-written Three.js. For example, [`mackey.js`](../../packages/saltline/src/campus/hotspots/mackey.js) is 1,052 lines, `armory.js` 869 and `union.js` 819.
- Each team got ["roughly 2–3 hours"](../../docs/hifi/BRIEF.md#L60) and did 2–3 rounds of comparing renders with photos. Agents catch big mistakes this way but not proportions or detail. So the real reviewer is you, and work waits in line for you.
- Today's waves didn't look at their output at all. Every wave was ["verified strictly on pure CPU … with zero GPU/WebGL processes launched"](../../docs/cloud-status.md#L108-L115). That covers the 360° exteriors and the walk-in interiors. Every visual check against a photo, every shader compile and every 45 fps test has been left for you to run. **About 22,000 lines of 3D geometry code were written today, and none of it has been rendered.**
- At about 550 lines per building:
  - the cost grows building by building;
  - the code is hard to edit;
  - a friend can't realistically tweak it.
- The limit shows in the screenshots: [Union vs photo](../../docs/hifi/shots/g2-southeast/union-vs-photo.jpg), [Bell Tower](../../docs/hifi/shots/final/belltower.jpg), [WALC](../../docs/hifi/shots/final/walc.jpg).
- Game studios don't hand-write each building as code. Instead they use:
  - **modular kits:** reusable wall, window and roof pieces;
  - **procedural rules:** for ordinary buildings (tools like Houdini or CityEngine);
  - **3D scans or hand modelling:** for landmarks.

### 4. A full-size campus makes a bad map for a 16-player shooter

- 16 players spread over about 2 km² is about 120,000 m² each. Typical 6v6 shooter maps are about 100–150 m across, so on the campus players would rarely meet.
- A real campus means wide lawns and long sightlines, which favour snipers, plus buildings that are closed boxes.
- Saltline's small arena was a design choice, not a limitation.
- A beautiful campus with nothing to do in it is a walking simulator.
- Meanwhile the gunplay is untuned ([L25](../../docs/known-gaps.md#L25)) and the bots move mechanically ([L29](../../docs/known-gaps.md#L29)).

### 5. Breadth before depth, and no players

- You have 33 buildings about 70% done instead of one block that's finished.
- Nothing has reached production in eight days.
- The only feedback is you looking at renders.

### 6. Overhead that doesn't improve the game

- **Coordination:**
  - about 100 branches and 72 worktrees;
  - wave plans;
  - a RAM lock so 8 teams can share a 16 GB Mac;
  - a 40 KB status file of stacked handoffs.
- **Collecting data instead of using it:** `data/` holds 2.4 GB, including 1.4 GB of untracked Apple Maps captures and 524 MB of Street View tiles.
- **A minified base:** `src/game` is 40,069 lines of unbundled but still minified Saltline, with names like `Kn` and `Vu`. Its README says the ["code is unchanged (still minified names)"](../../packages/saltline/README.md#L3). Every change costs agents and people more than it should.
- **Dead code:** the game doesn't import `packages/client`, `sim` or `shared`, yet `pnpm dev` still starts `@folktown/client` ([package.json L7](../../package.json#L7)).

### 7. Your team's biggest advantage isn't being used

- Your friends are on campus with phones.
- Your own research says your own photos of landmarks are ["the largest step toward photo-match"](../../docs/graphics-research.md#L100), and that landmark photos ["will mostly have to be the owner's own"](../../docs/graphics-research.md#L116).
- None of those photos have been taken, and git shows a single commit from a friend.

### 8. Legal risk if this goes public

- [`decisions.md`](../../docs/decisions.md#L50) says Google data is "Reference only; nothing is extracted".
- But the deployed game ships:
  - **Street View facade photos:** 25 files in `facades/photo/*.webp`, credited ["Google Street View, (c) 2026 Google"](../../packages/saltline/public/campus/facades/manifest.json#L15) and applied to every side of a building ([facades.js L148](../../packages/saltline/src/campus/facades.js#L148)).
  - **Google-derived roof and ground textures:** made by `tools/google-roofs.py` ([walk.js L49](../../packages/saltline/src/campus/walk.js#L49)).
  - **Measurements from Google's mesh:** buildings measured from a downloaded 72 MB Google mesh ([build-status.md L86](../../docs/build-status.md#L86)).
- The Apple Maps app was driven by fake mouse input while the screen was recorded ([L78](../../docs/build-status.md#L78)).
- Being free to view doesn't make something free to reuse. For a Purdue-branded game that students share, a takedown is plausible. Fix this before any public launch by replacing those textures with your own photos (option B) or kit materials (option A).

## Easy vs hard, item by item

| Item | Difficulty | Best source |
|---|---|---|
| Paths, lawns, roads, trees | Easy, done | OSM + LiDAR + orthophoto |
| Trash cans, bike racks, benches, lamps, signs | Easy | Free CC0 asset kits (Poly Haven, Kenney, Quaternius) recoloured, or a phone photo turned into a model by an image-to-3D tool (TRELLIS, Hunyuan3D, Meshy, Tripo) |
| Basic shape and roof for every building | Easy, done | OSM + LiDAR |
| Facades for about 230 campus buildings | **Hard** | A modular Purdue kit plus per-building rules |
| 10–15 landmark buildings | Medium | Your friends' photos turned into 3D scans or photo-textured models |
| Interiors | **Hardest** | No data exists. Use generic kit rooms, plus 3–5 famous interiors built by hand |
| Shooting, lighting, audio | Done | Saltline |

The items you named first (paths, trash cans, bike racks) are trivial. The ones you named last (buildings, interiors) are the whole project.

## Common objections

- **"Can't AI generate buildings from photos?"**
  - It works for props and statues.
  - It doesn't work for whole buildings: image-to-3D invents the sides it can't see and gets proportions wrong.
  - Photo scanning works, but needs dozens to hundreds of overlapping photos per building, taken on site.
- **"Can't we just use Google's 3D city?"** Up close it's melted, and the terms forbid it ([L106](../../docs/graphics-research.md#L106)).
- **"Won't more agents make it faster?"** More agents means more code written in parallel, not more review. Review, and knowing what "right" looks like, is the bottleneck.

## Ways forward

| Option | What | What you get | Cost | Catch |
|---|---|---|---|---|
| **A. Commit to a stylised look** | People recognise the campus from its layout, building outlines, brick and limestone colours, and about 10 landmarks. Build a modular kit of wall sections, window types, cornices, entrances and roofs. Drive it with one JSON entry per building, filled from OSM + LiDAR | A consistent look that hides missing detail; every building covered; new buildings are data, not code | About 1–2 weeks for the kit and rules | Not photoreal. Today's output sits in the awkward middle: realistic enough that every miss shows |
| **B. Friends scan landmarks** | Take photos or phone scans (RealityScan, Polycam, Scaniverse) and turn them into 3D models. Simplify them in Blender and add simple box collision. Use Gaussian splats only for distant backdrop ([L104](../../docs/graphics-research.md#L104)) | The most realistic look possible, and the photos are yours | 1–2 hours on site plus about half a day of processing per landmark | Needs people on campus. Photos from the ground give weak roofs, so fill them in from LiDAR |
| **C. Stream Google's 3D city live** | Use 3DTilesRenderer or Cesium, with attribution shown | The whole campus looks real from the air, for almost no effort | A per-session API fee | Melted at eye level, and your own research says not to use it. At most a flyover or menu background |
| **D. Clean up the base** | Restore readable names in Saltline with an LLM renaming tool (for example humanify), checking screenshots before and after. Or move Saltline's renderer into the typed `client` + `sim` | Faster, safer changes; friends can contribute | 1–3 days | Pure investment, with nothing new to see |
| **E. Cut and ship** | One zone, about 400 m across: Memorial Mall, Bell Tower, WALC, Union and the Engineering Fountain. Team deathmatch against bots with tuned gunplay. Send it to friends this week | Real feedback, and a definition of done | A weekend | Means saying "not yet" to 30 buildings |
| **F. People model, AI does the glue** | Someone models the kit and landmarks in Blender, or has AI drive Blender through an MCP connector. Agents write the pipeline, rules, LOD and placement | Quality that buildings written as code can't reach | Ongoing human time | Needs someone willing to learn Blender |
| **G. Generic filler buildings** | Use Streets GL or OSM2World to generate windows and roofs for background buildings | Better than grey boxes, for free | Small | Generic, not Purdue |

> **Note (7 December 2026):** Blender is no longer used (owner decision, Ojas; see `AGENTS.md`). The Blender steps in options B and F, including AI driving Blender through an MCP connector, are off the table for agents.

### Suggested plan

```mermaid
flowchart LR
    P["Now: no new waves, stop per-building JS, run the GPU check once"] --> E["This weekend: one zone, TDM vs bots, merged to mvp, shared with about 10 friends"]
    P --> B["In parallel: friends photograph the zone's landmarks"]
    E --> A["Next: Purdue kit + rules, and readable Saltline names"]
    B --> A
    A --> L["Later, only if playtesters ask: interiors, free roam, vehicles, multiplayer, battle royale"]
```

1. **Now:**
   - Don't start another wave. Waves 1 and 2 finished at 17:31.
   - Stop adding per-building JS.
   - Run `pnpm verify:gpu` once and look at what today's code actually renders before you approve any of it.
2. **This weekend (E):**
   - Pick the core zone and turn it into a designed arena with cover, sightlines and spawn points.
   - Tune the guns and bots.
   - Merge to `mvp` and send the link to 10 people.
3. **In parallel (B):** friends spend one afternoon photographing the zone's landmarks. Overcast days work best.
4. **Next (A + D):**
   - Build the Purdue kit and rules to replace the grey boxes.
   - Restore readable names in Saltline at the same time.
5. **Later, one at a time, and only if playtesters ask:** interiors, free-roam sandbox, vehicles, multiplayer, battle royale. Each one is its own project.

## Questions for you

1. **What does "done" mean?** Who plays it, and by when: friends next week, Purdue students this semester, or a public launch?
2. **Photoreal or stylised but recognisable?**
3. **Arena shooter in designed zones first, or free-roam sandbox first?**
4. **Will your friends photograph or scan landmarks this week?**
5. **Private or public release?** This decides how urgently the Google and Apple material has to go.
6. **Should the swarm stop for now?** Waves 1 and 2 are done. The question is whether to launch the next wave or to stop and decide first.
