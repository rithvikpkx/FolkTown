# FolkTown: the final vision

This is what FolkTown is when it is finished, in as much detail as the three owners (Rithvik, Ojas and Atharv) could put down. It is the goal the agent swarm works towards, and where any other document disagrees with it, this document wins. Only the owners change it.

It holds 880 requirements. Each has an ID (`V-AREA-NNN`), the requirement itself, and acceptance checks marked `cpu` (runs without a browser), `gpu` (needs a real GPU in Chrome), `perf` (a measured budget on the baseline M1) or `human` (a person plays and judges). Each also has a priority (P0 is needed for the first finished version, P1 is part of the vision, P2 is polish) and the requirements it depends on. A requirement is done when every one of its acceptance checks has passed on `dev` and a GPU verifier or an owner has marked it VERIFIED on the swarm scoreboard.

`node tools/swarm/vision-lint.mjs docs/final-vision.md` checks the format: IDs, parts, check kinds and dependencies. The ID prefixes are EXP (experience), PERF, OPS, DONE, MAP, TER (terrain), INT (interiors), DES (destruction), WX (weather), GAME, WPN (weapons), MODE, ID (identity), NPC, VEH (vehicles), NET, UI and AUD (audio).

## Decisions made (6 December 2026)

The owners settled every open question on 6 December 2026. The requirements below are written to these answers; this table is a summary, and the requirement text is what counts.

| Topic | Decision |
|---|---|
| Rules | Single-player runs on the same TypeScript rules as online play. The old Saltline single-player code stays until an owner plays both builds and signs off that they feel the same, then it is deleted. |
| Destruction | Walls, windows, doors, props and small structures break into chunks. Landmarks scar but never collapse. Destruction is server-authoritative and resets each match. |
| Interiors | Every ordinary building has a room-kit interior behind real doors. Hero buildings are built by hand. |
| Weather | Live West Lafayette weather and time of day (Open-Meteo), with a per-match override. Competitive playlists can pin clear weather. |
| Avatars | A 3D head built in the browser from 2-3 selfies, on a preset body. Raw photos never leave the device. A player can pick a cartoon version of the same face instead. There is no age gate; moderation stays. |
| Modes and civilians | FFA, TDM, Search & Destroy, Battle Royale, Last Stand, Free Roam and Sandbox. Civilians and civilian traffic exist only in Free Roam, which has no weapons. Sandbox has weapons, God mode, the spawn menu and the combat quests, and no civilians. |
| Quest enemies | The assassination targets and the hostile quest force are a fictional private military company. There is no rival school. |
| Names | Stand-in names from `data/names.json` everywhere players read text: signs, map labels, UI, bot names, bus and police liveries. The architecture is exact. The Bell Tower plays Westminster quarters and the hour strike only. |
| Hosting and cost | Live, dev and test servers all run on DanBot, and occasional late ticks are accepted. The project costs $0 a month until launch; at launch an owner buys a domain (about $10-35 a year). Until then: folktown.vercel.app and DuckDNS. Agents never sign up for anything paid. |
| Voice | No voice chat. Text chat, quick chat and pings only. |
| Terrain | Vertical exaggeration is 2.0. Online play always uses the server's value. East of the Wabash is a backdrop only. |
| Verification | GPU checks run on two MacBook Pro M5 Pro 24 GB machines (Atharv's and Ojas's) whenever they are awake. Performance budgets are defined on the MacBook Air M1 16 GB and measured weekly, by hand, by Rithvik. |
| Sign-off | Each of the three owners plays a 2-hour sign-off session. The game is done only when all three agree. |

## 0. How to read this document

This document describes FolkTown **when it is done**. It covers the finished game, not where the build stands today and not a plan for getting there. Its readers are the three owners and the long-running autonomous agents that build the game. An agent reads it to choose what to build next and to check whether a piece of work is finished. Wherever an older document (`docs/decisions.md`, `docs/implementation-plan.md`, `docs/original-pitch.md`, `docs/known-gaps.md`, `docs/refinements-backlog.md`) disagrees with this one, this one wins. The terms used here follow the glossary in `docs/implementation-plan.md` §13: Room, Seat, Tick, Snapshot, collision bake, hotspot, Zone.

The sections are:
- §1 the experience
- §2 platform and performance
- §3 the campus map
- §4 interiors
- §5 destruction
- §6 time of day and weather
- §7 core gameplay and weapons
- §8 modes
- §9 NPCs and AI
- §10 vehicles
- §11 players and identity
- §12 multiplayer
- §13 UI, audio and accessibility
- §14 hosting and operations
- §15 what is permanently out of scope
- §16 the definition of done

**Requirement IDs.** Every requirement has an ID of the form `V-<PREFIX>-<NNN>`: a prefix naming its area and a three-digit number. Within a prefix the numbers go up in steps of 1. A requirement added later takes the next free number for its prefix and sits in the group it belongs to, so a group can hold a higher number than the group after it. The prefixes are:

| Prefix | Area |
|---|---|
| V-EXP | §1 |
| V-PERF | §2 |
| V-MAP, V-TER | §3 |
| V-INT | §4 |
| V-DES | §5 |
| V-WX | §6 |
| V-GAME, V-WPN | §7 |
| V-MODE | §8 |
| V-NPC | §9 |
| V-VEH | §10 |
| V-ID | §11 |
| V-NET | §12 |
| V-UI, V-AUD | §13 |
| V-OPS | §14 |
| V-DONE | §15 and §16 |

An ID is never reused or renumbered. When a requirement is dropped, its heading and body are deleted, and the gap in the numbering stays.

**Anatomy of a requirement.** Each requirement has the same parts:
- A `####` heading with its ID and a short title.
- A **Requirement.** paragraph of one to five concrete, measurable sentences.
- An **Acceptance.** list of checks.
- A **Priority** and **Depends on** line. Depends on lists only IDs that appear in the same section file. Links across sections are written in prose ("see §7 weapons").

Each `###` group opens with a short paragraph about what the player sees, does and hears. That paragraph gives intent and context and is not itself a requirement. A requirement is met only when every one of its acceptance lines passes at the same commit.

**Acceptance kinds.** Every acceptance line starts with one of four tags:
- `[cpu]` runs with no GPU and no visible browser: a unit test, a node script, a data check or a headless count. Cloud agents can run these, and they are collected under `pnpm verify:cpu`.
- `[gpu]` needs a real GPU in a real browser window on one of the two GPU verifier machines. Examples are screenshots compared with reference photographs and visual rubrics. These are collected under `pnpm verify:gpu`.
- `[perf]` is a measurement on the baseline machine that states its pass number: frame rate, frame time, memory, load time, server Tick time or bandwidth. These are collected under `pnpm verify:perf`, which Rithvik runs by hand on the baseline machine every week. Headless frame rates vary by more than a factor of two at the same pose, so a `[perf]` line is never satisfied by a headless run.
- `[human]` is a play-test judgement by the owners or by recruited players. It is used only where no measurement captures what matters.

**The baseline machine** is Rithvik's MacBook Air M1 (2020) with 16 GB of memory, running on mains power, with the display at its default scaled resolution of 1440×900. It runs current stable Chrome in a maximised window with no other heavy tabs open. Every performance budget and every `[perf]` number in this document is defined on that machine unless the line names another. Rithvik measures them there weekly, by hand, with `pnpm verify:perf`.

**The GPU verifier machines** are two MacBook Pro M5 Pro laptops with 24 GB of memory, one owned by Atharv and one by Ojas. Every `[gpu]` check runs on one of them, in current stable Chrome in a maximised window. They run checks whenever they are plugged in and awake (`agyfleet keepawake on` while charging). GPU checks queue and run on whichever verifier is available first. Long-running agent sessions run on the data server under both Rithvik's and Ojas's data accounts.

**Priorities.**
- **P0**: the game is not done without it, and other work depends on it.
- **P1**: core to the vision. Done requires it, but it does not block other work.
- **P2**: completes the vision. Done still requires every P2 line to be VERIFIED. The priority only sets the order of work.

**Decisions made.** The owners settled every open product question on 6 Dec 2026. Each decision is written into the requirements below as fact, and no requirement waits on an owner. The decisions are:
- **One rule set.** Single-player runs on the same TypeScript rules as online play. The old Saltline single-player code stays until an owner plays both builds and signs off that the feel matches, and is then deleted.
- **Destruction.** Walls, windows, doors, props and small structures break into chunks. Landmarks scar but never collapse. Damage is server-authoritative and the world resets each match.
- **Interiors.** Every ordinary building has a room-kit interior (lobby, hallway, classroom, stairwell) behind real doors. Hero buildings are built by hand.
- **Weather.** Live West Lafayette weather (Open-Meteo) and time of day, with a per-match override. Competitive playlists can pin clear weather.
- **Avatars.** A 3D head built in the browser from 2–3 selfies on a preset body, or a cartoon version of the same face that the player can pick instead. Raw photos never leave the device. There is no age question anywhere.
- **Modes.** FFA, TDM, Search & Destroy, Battle Royale, Last Stand, Free Roam and Sandbox. Civilians and civilian traffic exist only in Free Roam, which has no weapons at all. Sandbox has weapons, God mode, the spawn menu and the combat quests, and no civilians.
- **Quest enemies.** A neutral fictional private military company. No rival school and no real university.
- **Names.** Every name a player reads (signs, map labels, UI, bot names, bus and police liveries) is a stand-in from `data/names.json`. The architecture is exact. The Bell Tower plays Westminster quarters and the hour strike only, and no real school song plays anywhere.
- **Terrain.** Vertical exaggeration is 2.0. Online play always uses the server's value.
- **East of the Wabash.** Backdrop only (skyline, bridges, Tippecanoe County Courthouse in detail), not walkable.
- **Hosting.** The live, dev and test game servers all run on DanBot, with occasional late Ticks accepted. Until launch the site is `folktown.vercel.app` and the game servers use DuckDNS names. An owner buys a domain at launch.
- **Cost.** $0 a month until launch; after launch only the domain (about $10–35 a year). Agents never sign up for anything paid.
- **Chat.** Text chat, quick chat and pings only. There is no voice chat.
- **Verification.** `[gpu]` checks run on Atharv's and Ojas's M5 Pro verifiers. `[perf]` budgets are defined on the M1 Air baseline and measured weekly by hand by Rithvik.
- **Sign-off.** Each of the three owners plays a 2-hour sign-off session, and done needs all three to agree.

**Status lives on the scoreboard, not here.** This document never records progress. Whether a requirement is unstarted, in progress, built or VERIFIED is tracked only on `swarm/SCOREBOARD.md`, one row per V-ID. A VERIFIED row records the commit, the date, the command or procedure that was run, its result, links to the evidence (screenshots, perf JSON, logs) and who verified it.

**Who changes this file.** Only the three owners edit this document: Rithvik, Ojas and Atharv. An agent that finds one of the following records it as a note on the scoreboard, then carries on with the requirement as written:
- a requirement that is wrong, untestable or impossible;
- a contradiction between two requirements;
- a gap the document does not cover.

Agents never change the wording of a requirement to match what was built.

## 1. The experience

### 1.1 Getting in

A friend sends a link. You click it and you are standing on Purdue's campus in your browser, with no install, no account and no launcher. The title screen lists every way to play. Two clicks later you are in a match with friends or bots, in the Sandbox playground, or walking a peaceful, busy campus in Free Roam.

#### V-EXP-001 · Click a link and play
**Requirement.** Opening the game's address in a supported browser leads to a playable game with no install, plugin, account, login or e-mail. On the baseline machine with a cold cache on a 50 Mbit/s or faster connection, the player has control of a character within 20 s of the address loading. Every setting the player has changed and their chosen name and avatar persist across visits on that device (see §11 identity).
**Acceptance.**
- [cpu] a headless browser run from a clean profile reaches the title screen and then a spawned player with no account, login or consent step besides the cookie or storage notice.
- [perf] cold load to player in control is ≤ 20 s on the baseline machine at 50 Mbit/s, median of 5 runs.
**Priority** P0 · **Depends on** none

#### V-EXP-002 · The title screen offers every way to play
**Requirement.** The title screen offers each of the following within two clicks:
- Single-player in every mode listed in §8: Free-for-all "Mall Brawl", Team Deathmatch "Gold vs Black", Search & Destroy, Battle Royale, Last Stand, Free Roam and Sandbox;
- Online Quick Play;
- Online Create Room;
- Online Join by code or link.

Free Roam is the peaceful living campus with no weapons. Sandbox is the combat playground with weapons, God mode, the spawn menu and combat quests. No entry on the title screen is greyed out, marked "coming soon" or leads to a dead end.
**Acceptance.**
- [cpu] a headless script clicks every title-screen entry, reaches its first playable state in at most two clicks, and finds no disabled or placeholder entries.
- [cpu] the mode registry lists exactly FFA, TDM, Search & Destroy, Battle Royale, Last Stand, Free Roam and Sandbox, and each has a title-screen entry.
- [human] an owner confirms every mode named in §8 is reachable from the title screen.
**Priority** P0 · **Depends on** V-EXP-001

#### V-EXP-003 · Online in seconds, invites that work
**Requirement.** From the title screen, Quick Play seats the player in a Room within 10 s on a 50 Mbit/s connection. Opening an invite link puts the friend in the same Room and on the inviter's team when the mode has teams. An invite link to a full or finished Room sends the friend to the title screen with a one-line reason, and never to a blank or frozen page.
**Acceptance.**
- [cpu] `pnpm net:checks` covers Quick Play seating, joining by invite link, the team carried by the invite, and the full-Room and expired-Room messages against a local server.
- [perf] Quick Play click to spawned in a Room on the production server is ≤ 10 s on the baseline machine, median of 5 runs.
**Priority** P0 · **Depends on** V-EXP-001

#### V-EXP-004 · Never an empty game
**Requirement.** An online match never waits for players to start. Bots fill every empty Seat up to 8 combatants, and each human who joins takes the place of a bot. Single-player matches offer from 1 to 128 bots, all physically present on the map and fighting (see §9 AI). A lone player at 3 a.m. gets a full match within the times in V-EXP-003.
**Acceptance.**
- [cpu] a server test opens a Room with one human and confirms 7 bots are seated, then confirms a bot leaves for each of 7 more humans who join.
- [cpu] a single-player run at 128 bots shows 128 simulated, moving, shooting combatants. None are scoreboard-only.
**Priority** P0 · **Depends on** V-EXP-003

### 1.2 The campus

The whole West Lafayette campus is one map. A Boilermaker drops in at Mackey, walks past the Armory, crosses Memorial Mall under the Bell Tower, and sees exactly where they are. The buildings have doors that open onto places that serve their purpose. The architecture is exact, while every name on a sign or map label is a stand-in. In Free Roam the campus is busy with students, staff and traffic. In every mode the sky and weather change, and in combat modes walls and windows break.

#### V-EXP-005 · One seamless campus
**Requirement.** Every mode and every online Room takes place on the same single campus map, with no loading screens between areas. Its extent and buildings are defined in §3. A mode may restrict play to a region (such as a Battle Royale circle), but it never loads a different or cut-down world. There is no Zone vote. East of the Wabash River is backdrop only: the skyline, the bridges and the Tippecanoe County Courthouse are visible and detailed, but no player can walk, drive or land there.
**Acceptance.**
- [cpu] every mode definition in `packages/saltline` and `packages/sim/src/saltline` references the same world id, and no mode loads a separate map file.
- [gpu] a scripted walk from the Armory to Slayter Hill and on to Cary Quad completes with no loading screen or teleport.
- [cpu] a collision and navigation check finds no walkable, drivable or landable surface east of the Wabash River.
**Priority** P0 · **Depends on** none

#### V-EXP-006 · Purdue people recognise it
**Requirement.** Someone who has spent a semester on campus can name where they are from in-game screenshots alone. The test uses 20 screenshots taken at eye height across campus, covering at least walc, belltower, union, stewart, mackey, slayter, cary-quad, bechtel and armory. Signs in the shots carry stand-in names, so testers recognise the place from its architecture. Testers answer correctly for at least 80% of the shots on average.
**Acceptance.**
- [gpu] `pnpm verify:gpu` regenerates the 20 recognition screenshots at fixed hotspot poses and pairs each with its reference photograph in the report.
- [human] at least 10 current or former Purdue students, shown the 20 shots with no labels, average ≥ 80% correct building or place names.
**Priority** P0 · **Depends on** V-EXP-005

#### V-EXP-007 · Buildings serve their purpose
**Requirement.** Every building on the map has working doors, and through those doors are places that read as what the building is. Hero buildings have hand-built faithful interiors (see §4 interiors). Every ordinary building has a room-kit interior (lobby, hallway, classroom, stairwell) behind its real doors. No visible door in the game is a painted-on texture that never opens.
**Acceptance.**
- [cpu] a data check confirms every building footprint in the world has at least one enterable door linked to an interior volume.
- [gpu] the §4 interior shot set passes its visual rubric.
**Priority** P1 · **Depends on** V-EXP-005

#### V-EXP-008 · A living campus in Free Roam
**Requirement.** In Free Roam the campus is visibly in use:
- walking students and staff fill the paths;
- cars, buses and bikes move on the roads;
- lit windows appear at night;
- class-change crowds surge on the hour.

The population numbers are set in §9 NPCs and §10 vehicles. Standing anywhere on Memorial Mall at 10:50 in Free Roam, the player can see at least 30 people and at least 3 moving vehicles in view. Combat modes have no civilians and no civilian traffic (see V-EXP-015).
**Acceptance.**
- [cpu] a headless Free Roam run at 10:50 game time counts ≥ 30 NPCs and ≥ 3 moving vehicles within the view cone from the Memorial Mall pose.
- [gpu] a Free Roam screenshot series at 10:50, 14:00 and 21:00 shows crowds, traffic and lit windows that change with the hour.
**Priority** P0 · **Depends on** V-EXP-005

#### V-EXP-009 · The world reacts
**Requirement.** In combat modes, walls, windows, doors, props and small structures break into chunks when shot or blown up. Landmarks scar visibly but never collapse. Damage is server-authoritative, so everyone in an online Room sees the same damage, and the world resets at the start of each match. The sky, light and weather follow the real West Lafayette time of day and live weather from Open-Meteo, including rain and snow. A match can override the time and weather, and competitive playlists can pin clear weather. Rules for destruction are in §5 and for weather in §6.
**Acceptance.**
- [gpu] a scripted scene at Stewart Center breaks a window, a door and a wall section with an M4A1 and a grenade, and screenshots show debris and the openings left behind.
- [gpu] the same pose rendered in clear, rain and snow at noon and at night shows six distinct, correct-looking skies and surfaces.
- [cpu] a server test confirms break events are decided by the server, that no landmark ever reaches a collapsed state, and that every broken piece is restored at the next match start.
**Priority** P1 · **Depends on** V-EXP-005

### 1.3 How it plays

It plays like a finished shooter. Movement is crisp and gunfire sounds right. Hits register when they should. An evening in Free Roam (flying over Ross-Ade, driving down State Street, running courier jobs and races through a busy campus) goes by without the player noticing. So does a session in Sandbox: spawning bots, running combat quests and knocking walls down on an empty campus. Their own face, or a cartoon version of it, is on their character.

#### V-EXP-010 · Finished game feel
**Requirement.** Moving, aiming, shooting, reloading and taking damage feel as tight as a commercial browser shooter. The details of weapons and movement are in §7 gameplay and weapons. The player never sees a placeholder model, a magenta or missing texture, a debug overlay they did not open, or an untranslated key string.
**Acceptance.**
- [cpu] a scan of the shipped build finds no placeholder asset ids, debug flags enabled by default or raw i18n keys in UI strings.
- [human] each owner rates gunplay and movement ≥ 4 out of 5 after 30 minutes of play on the release candidate.
**Priority** P0 · **Depends on** none

#### V-EXP-011 · A clear, warm look
**Requirement.** The default look is a warm late-afternoon light in the spirit of Saltline: soft shadows, bloom on bright surfaces and gentle aerial haze. Under it, enemies, pickups and objectives stand out against the campus at every time of day and in every weather. An enemy standing still at 50 m against a brick wall is visible without being lit up by a glow or highlight.
**Acceptance.**
- [gpu] a fixed set of 12 enemy-visibility shots at 50 m (3 backgrounds × 4 lighting conditions) passes a contrast check: the median luminance difference between the figure and its background is ≥ 15%.
- [human] owners confirm the default look matches the reference mood board in the gpu report.
**Priority** P1 · **Depends on** V-EXP-009

#### V-EXP-012 · An evening of Free Roam and a session of Sandbox
**Requirement.** Free Roam holds a player for a full evening with walking, flying, driving, non-combat quests (courier, landmark hunt, vehicle race), live weather and the hidden places described in §8, §10 and §3. Sandbox holds a player for a long session with weapons, God mode, the spawn menu, destruction and the combat quests in §8. Three hours of continuous Free Roam and one hour of continuous Sandbox, each in one tab, need no reload and stay within the frame and memory budgets in §2.
**Acceptance.**
- [perf] a 3-hour scripted Free Roam soak (V-PERF-007 scenario S4 on loop) meets V-PERF-009 and V-PERF-027 throughout.
- [perf] a 1-hour scripted Sandbox soak (V-PERF-007 scenario S5 on loop) meets V-PERF-009 and V-PERF-027 throughout.
- [human] the Free Roam evening and the Sandbox session in V-DONE-012 are completed.
**Priority** P1 · **Depends on** V-EXP-005

#### V-EXP-013 · Your face in the game
**Requirement.** A player can put their own face on their character in under 2 minutes from the title screen, using their webcam or phone photos. The browser builds a 3D head from 2–3 selfies, with no paid service, and the player picks a preset body. The player can pick a cartoon version generated from the same face instead. Raw photos never leave the device. Everyone in the match sees the chosen face. The rules for capture and building the head are in §11.
**Acceptance.**
- [cpu] `pnpm avatar:check` builds a head and its cartoon version from the three fixture selfies in under 30 s of headless time and produces two valid head assets.
- [human] 5 first-time players each make a face avatar unaided in ≤ 2 minutes (part of V-DONE-015).
**Priority** P1 · **Depends on** V-EXP-001

### 1.4 Tone and character

FolkTown is an affectionate, unofficial love letter to Purdue made by students. It is playful, not mean. It uses no real people, no real names on its signs, no university branding and no real school songs, and money never gets in the way of play. Nobody shoots near a civilian: the busy campus of Free Roam is weapon-free, and the combat modes are cleared of bystanders.

#### V-EXP-014 · Affectionate, unofficial, fictional people
**Requirement.** Every quest giver, NPC, voice line and text in the game refers only to fictional people. No real Purdue staff member, student or public figure is named or depicted. Hostile quest forces are a neutral fictional private military company, never a rival school or a real university. The game makes no claim to be made by or endorsed by Purdue University, and outside the disclaimer (V-OPS-021) the Purdue name appears only where it describes the place.
**Acceptance.**
- [cpu] the real-names denylist scan in V-DONE-001 passes.
- [human] owners review all quest and NPC text before release and find no mockery of real groups or individuals.
**Priority** P0 · **Depends on** none

#### V-EXP-015 · Civilians only in peaceful Free Roam
**Requirement.** Civilians (students, staff, vendors and NPC drivers) and civilian traffic exist only in Free Roam. Free Roam has no weapons at all: nothing can be equipped, fired or thrown, and nothing takes weapon damage. A Free Roam vehicle brakes or steers around civilians, and a collision with one does no damage. The combat modes (FFA, TDM, Search & Destroy, Battle Royale, Last Stand and Sandbox) contain no civilians and no civilian traffic. Their only NPCs are bots, the hostile quest force and quest givers, who cannot be harmed.
**Acceptance.**
- [cpu] a headless 10-minute run of each combat mode records zero civilian NPCs and zero civilian vehicles spawned.
- [cpu] a Free Roam sim test tries to equip and fire every weapon in §7 and runs a car into a crowd, and records no weapon equipped, no shot fired and zero civilian damage.
- [cpu] a Sandbox sim test fires every weapon in §7 at a quest giver and records zero damage.
**Priority** P0 · **Depends on** V-EXP-008

#### V-EXP-016 · Free, with nothing for sale
**Requirement.** The game is free and non-commercial. It has no ads, payments, loot boxes, premium currency, battle pass, sponsorships or donation prompts inside the game. Every skin, avatar option and mode is available to every player from the first visit or through play alone.
**Acceptance.**
- [cpu] a scan of the shipped bundle and network log finds no ad, payment or donation SDKs or domains (shared with V-DONE-003).
**Priority** P0 · **Depends on** none

#### V-EXP-018 · Stand-in names, exact architecture
**Requirement.** Every name a player reads in the game comes from the stand-in list in `data/names.json`: building signs, map labels, UI text, bot names, and bus and police liveries (for example "Folk Police Department" and "Folktown Transit"). The buildings themselves keep their exact real architecture. The Bell Tower plays Westminster quarters and strikes the hour, and no real school song plays anywhere in the game.
**Acceptance.**
- [cpu] a scan of sign, map-label, UI, bot-name and livery strings finds every place or organisation name in `data/names.json` and none on the real-names list kept beside it.
- [cpu] a scan of the audio manifest finds only Westminster quarters and hour-strike clips for the Bell Tower, and no real school song file.
- [gpu] the nine recognition hotspots in V-EXP-006 show only stand-in names on signs and liveries.
**Priority** P0 · **Depends on** V-EXP-014

#### V-EXP-017 · Smooth is part of the experience
**Requirement.** On the baseline machine the game never stutters badly enough for a player to notice. Frame rates hold the floor in V-PERF-009 in every mode and scenario. The game never freezes for longer than 100 ms during play. A player who loses a fight loses it to the other player, not to the frame rate.
**Acceptance.**
- [perf] every scenario S1–S8 in V-PERF-007 meets V-PERF-009 and V-PERF-020 on the baseline machine.
**Priority** P0 · **Depends on** none

## 2. Platform and performance

### 2.1 Where it runs

The player opens a browser tab on a laptop and plays with keyboard and mouse. The baseline is a 2020 MacBook Air M1, a fanless machine many students own. If it runs well there, it runs well on most student laptops.

#### V-PERF-001 · Baseline machine
**Requirement.** The baseline machine for every performance budget and `[perf]` check is the one defined in §0: Rithvik's MacBook Air M1 (2020), 16 GB, on mains power, 1440×900 scaled, in a maximised current stable Chrome window. `[gpu]` checks run on the two MacBook Pro M5 Pro 24 GB verifier machines defined in §0. Medium is the quality tier the game picks for the baseline machine on first visit. The performance floors in this section apply at that tier.
**Acceptance.**
- [cpu] the quality auto-detect in `packages/saltline/src/game/render.js` picks Medium for a spoofed Apple M1 GPU string and screen size.
- [perf] in the weekly perf run, a fresh profile on the baseline machine starts at Medium, and `docs/perf-report.md` records that tier.
**Priority** P0 · **Depends on** none

#### V-PERF-002 · Supported browsers
**Requirement.** The game runs fully on current stable Chrome, Edge, Safari and Firefox on macOS and Windows, using WebGL2. On Safari and Firefox on the baseline machine, Medium holds an average frame rate of at least 45 fps in scenario S1. A browser without WebGL2 sees a one-screen message naming the supported browsers, and never a blank page or a crash.
**Acceptance.**
- [gpu] `pnpm verify:gpu` runs the recognition shot set in Chrome, Safari and Firefox on a GPU verifier machine with no render errors.
- [perf] S1 average ≥ 45 fps in Safari and in Firefox on the baseline machine at Medium.
- [cpu] a headless run with WebGL2 disabled shows the unsupported-browser message.
**Priority** P1 · **Depends on** V-PERF-001

#### V-PERF-003 · Keyboard and mouse first
**Requirement.** The game is played with keyboard and mouse, with pointer lock for aiming. Mouse look uses raw movement with no smoothing or acceleration added by the game. Every key can be rebound. A standard gamepad works in every mode as a secondary input with aim assist off.
**Acceptance.**
- [cpu] an input unit test confirms raw mouse deltas pass straight through to view angles at sensitivity 1.0, and that every action in the bindings table can be rebound.
- [gpu] a gamepad-driven script completes a single-player FFA match on a GPU verifier machine.
**Priority** P0 · **Depends on** none

#### V-PERF-004 · Lower-end laptops and the self-test
**Requirement.** At Low, a laptop with Intel Iris Xe class graphics holds an average of ≥ 30 fps in scenario S1. On first visit, a self-test of at most 5 s picks the highest tier the machine can hold. Below the Low floor it shows a clear message that the machine is below minimum, and still lets the player continue.
**Acceptance.**
- [perf] S1 at Low on an Intel Iris Xe laptop (i5-1135G7 or similar) averages ≥ 30 fps.
- [cpu] a unit test of the self-test logic maps measured frame times to tiers and to the below-minimum message as specified.
**Priority** P1 · **Depends on** V-PERF-001

### 2.2 How performance is measured

Performance is measured, not guessed. A single command drives the real game in a real window through fixed scenarios and writes numbers that either pass or fail.

#### V-PERF-005 · One perf command
**Requirement.** `pnpm verify:perf` runs every perf scenario in a visible, maximised Chrome window on the baseline machine. It writes `docs/perf-report.md` and a JSON file per scenario, holding:
- the frame-time histogram, average fps, 1 s window minima and frames over 50 ms and 100 ms;
- draw calls and triangles;
- JS heap, GPU texture memory and total tab memory.

It exits non-zero if any budget in this section is missed. It refuses to run headless or with the window hidden. Rithvik runs it by hand on the baseline machine at least once every 7 days, and each report records the date, the commit, the machine model and who ran it. A run on any machine other than the baseline is marked as not counting toward the budgets.
**Acceptance.**
- [cpu] a dry run of `pnpm verify:perf` against recorded fixture JSON produces the report and the correct pass/fail exit code.
- [perf] a full run on the baseline machine completes all scenarios in ≤ 60 minutes and writes the report.
- [cpu] a unit test confirms a report written on a machine model other than the MacBook Air M1 is marked as not counting.
**Priority** P0 · **Depends on** V-PERF-001

#### V-PERF-006 · Fixed scenario scripts
**Requirement.** Each perf scenario is a deterministic script: fixed seed, fixed time of day and weather, and a fixed route or camera path. Running it twice on the baseline machine gives average fps within 5% between runs. Scenarios use the real game build, not a test harness scene.
**Acceptance.**
- [perf] two back-to-back runs of every scenario differ by ≤ 5% in average fps.
- [cpu] every scenario script sets its seed, time and weather explicitly (a lint check over `tools/perf/`).
**Priority** P0 · **Depends on** V-PERF-005

#### V-PERF-007 · The eight scenarios
**Requirement.** `pnpm verify:perf` covers eight scenarios, each at least 5 minutes long:
- **S1 Campus walk:** a walking tour of armory, mackey, slayter, belltower, walc, union, stewart, bechtel and cary-quad at 15:00, clear weather.
- **S2 Full online match:** 16 humans (15 driven by `pnpm net:bench` clients) in TDM on the production server, all 15 opponents in view for 60 s.
- **S3 128 bots:** single-player FFA with 128 bots.
- **S4 Full Free Roam:** civilians, traffic, non-combat quests, 10:50 class change, rain.
- **S5 Sandbox destruction:** in Sandbox, 32 spawned bots, a combat quest and sustained gunfire and grenades breaking walls, windows and props around Stewart Center and the Union.
- **S6 Interiors:** walking through WALC, the Union and Armstrong Hall interiors and out again.
- **S7 Flight:** a plane at 150 m crossing the whole campus at full speed, plus a car down State Street at full speed.
- **S8 Night and snow:** S1's route at 22:00 in heavy snow.
**Acceptance.**
- [cpu] `tools/perf/` contains the eight scenario scripts S1–S8 with the routes, populations and conditions above.
- [perf] all eight scenarios run to completion on the baseline machine.
**Priority** P0 · **Depends on** V-PERF-006

#### V-PERF-008 · A headless regression gate
**Requirement.** A headless check counts draw calls, triangles, geometries, textures and shader programs at 12 fixed hotspot poses and stores them as a baseline in the repo. Any commit that increases draw calls or triangles at any pose by more than 10% fails `pnpm verify:cpu` until the baseline is updated on purpose.
**Acceptance.**
- [cpu] `pnpm verify:cpu` runs the pose counter under SwiftShader and fails on a seeded 15% triangle increase.
**Priority** P0 · **Depends on** V-PERF-007

### 2.3 Frame rate

The game stays smooth in the busiest moments: a 16-player firefight, 128 bots, a crowded Free Roam class change in the rain, a wall coming down in Sandbox.

#### V-PERF-009 · The frame floor at Medium
**Requirement.** At Medium on the baseline machine, in every scenario S1–S8:
- average frame rate is ≥ 60 fps;
- at least 99% of 1 s windows average ≥ 45 fps;
- no 1 s window averages below 30 fps.
**Acceptance.**
- [perf] `pnpm verify:perf` reports average ≥ 60 fps, ≥ 99% of 1 s windows ≥ 45 fps and a minimum 1 s window ≥ 30 fps for each of S1–S8 at Medium.
**Priority** P0 · **Depends on** V-PERF-007

#### V-PERF-010 · The floor at High and Ultra
**Requirement.** At High and Ultra on the baseline machine, every scenario averages ≥ 30 fps with no 1 s window below 24 fps. When the dynamic render scale reaches its minimum and still cannot hold the floor, the game drops one tier and tells the player in a one-line notice.
**Acceptance.**
- [perf] S1–S8 at High and at Ultra average ≥ 30 fps with no 1 s window < 24 fps.
- [cpu] a unit test of the auto-quality logic confirms the step down from Ultra to High to Medium to Low and the `quality:auto` notice.
**Priority** P1 · **Depends on** V-PERF-009

#### V-PERF-011 · Sixteen players in view
**Requirement.** With 15 remote players in view and firing in S2, all remote players together (interpolation, animation, rendering) cost ≤ 1.5 ms of main-thread time per frame. Netcode costs ≤ 0.5 ms of main-thread time per frame. S2 meets V-PERF-009.
**Acceptance.**
- [perf] `pnpm net:perf` reports remote players ≤ 1.5 ms and netcode ≤ 0.5 ms per frame with 15 in view, unthrottled on the baseline machine.
- [perf] S2 meets V-PERF-009.
**Priority** P0 · **Depends on** V-PERF-009

#### V-PERF-012 · 128 bots off the main thread
**Requirement.** Single-player simulation (bot AI, pathfinding, physics and rules) runs in a Web Worker, not on the render thread. Going from 8 bots to 128 bots in the same scenario costs the render thread ≤ 15% of average fps. The worker keeps a 60 Hz simulation step with 128 bots, with ≤ 1% of steps late.
**Acceptance.**
- [perf] S3 with 8 bots and S3 with 128 bots differ by ≤ 15% in average fps; worker step time p99 ≤ 16.6 ms with ≤ 1% late steps.
- [cpu] a headless sim run with 128 bots for 10 minutes completes with all bots alive and acting, and no pathfinding search touches more than 20,000 nodes.
**Priority** P0 · **Depends on** V-PERF-009

#### V-PERF-013 · The full Free Roam
**Requirement.** Free Roam at its full population of civilians, traffic and weather (S4) meets V-PERF-009. NPC and vehicle presentation together cost ≤ 2 ms of main-thread time per frame. Simulation of crowds and traffic out of view costs the main thread nothing.
**Acceptance.**
- [perf] S4 meets V-PERF-009; the profiler reports NPC plus vehicle presentation ≤ 2 ms per frame on average.
**Priority** P1 · **Depends on** V-PERF-009

#### V-PERF-014 · Destruction stays smooth
**Requirement.** In S5, no single frame takes longer than 50 ms when a wall, window, door or prop breaks. Debris pieces in the world are capped so that S5 meets V-PERF-009. Debris fades or merges once the cap is reached.
**Acceptance.**
- [perf] S5 meets V-PERF-009 and records zero frames > 50 ms during break events.
- [cpu] a sim test that breaks 500 objects confirms the live debris count never exceeds the cap.
**Priority** P1 · **Depends on** V-PERF-009

#### V-PERF-015 · Weather costs little
**Requirement.** Rain or snow at full intensity costs ≤ 1.5 ms of GPU time per frame at Medium compared with clear weather at the same pose and time. S4 (rain) and S8 (snow at night) meet V-PERF-009.
**Acceptance.**
- [perf] GPU timer queries at the S1 start pose show heavy rain and heavy snow each ≤ 1.5 ms over clear weather.
- [perf] S4 and S8 meet V-PERF-009.
**Priority** P1 · **Depends on** V-PERF-009

#### V-PERF-016 · Indoors and out
**Requirement.** Walking into and out of interiors in S6 meets V-PERF-009. Walking through a door causes no frame over 50 ms. Inside a building, the hidden outdoor world costs ≤ 2 ms of GPU time per frame.
**Acceptance.**
- [perf] S6 meets V-PERF-009 and records zero frames > 50 ms at door crossings.
**Priority** P1 · **Depends on** V-PERF-009

#### V-PERF-017 · Fast travel without stalls
**Requirement.** Flying at 150 m or driving at top speed across campus (S7) meets V-PERF-009. No frame exceeds 50 ms. World streaming (building, texture uploads and releases) spends ≤ 4 ms of main-thread time in any single frame. No building pops in within 150 m of the camera at ground level, and none within 400 m from the air.
**Acceptance.**
- [perf] S7 meets V-PERF-009 with zero frames > 50 ms and a per-frame streaming time ≤ 4 ms.
- [gpu] a screenshot sweep along the S7 flight path shows no missing or untextured buildings within the stated distances.
**Priority** P1 · **Depends on** V-PERF-009

#### V-PERF-018 · Headroom when quiet
**Requirement.** Standing still or walking alone in S1 with no combat averages ≥ 90 fps at Medium on the baseline machine, so that 120 Hz displays benefit.
**Acceptance.**
- [perf] S1 average ≥ 90 fps at Medium.
**Priority** P2 · **Depends on** V-PERF-009

#### V-PERF-019 · No thermal fade
**Requirement.** The fanless baseline machine stays above the floor after it is heat-soaked. A 45-minute loop of S2 followed by S4 meets V-PERF-009 throughout. Average fps in the last 5 minutes is within 10% of the first 5 minutes.
**Acceptance.**
- [perf] a 45-minute S2+S4 loop meets V-PERF-009, and the last-5-minute average is ≥ 90% of the first-5-minute average.
**Priority** P1 · **Depends on** V-PERF-009

### 2.4 Hitches

A hitch is a frame that takes so long the player feels it. Shader compiles, uploads and garbage collection never land in the middle of a fight.

#### V-PERF-020 · Hitch budget
**Requirement.** In any 10 minutes of play in any scenario at Medium, the game has zero frames longer than 100 ms and at most 5 frames longer than 50 ms. The 10 s after a spawn or respawn has no frame longer than 50 ms.
**Acceptance.**
- [perf] every S1–S8 run reports 0 frames > 100 ms and ≤ 5 frames > 50 ms per 10 minutes, and 0 frames > 50 ms in the 10 s after each spawn.
**Priority** P0 · **Depends on** V-PERF-007

#### V-PERF-021 · Shaders compiled before play
**Requirement.** Every shader program the game can use is compiled during loading or in idle time before it is first needed. Nothing compiles on first sight of a material, a weapon, an effect, an interior or a weather. Changing the number of lights, the time of day, the weather or the quality tier never triggers a shader compile during play. The quality tier is applied at the next respawn or menu if it would need one.
**Acceptance.**
- [gpu] a scripted run through S1–S8 logs zero shader program compiles after the loading screen ends.
- [cpu] a unit test confirms the light pool in `lights.js` keeps a fixed light count whatever the number of active lights.
**Priority** P0 · **Depends on** V-PERF-020

#### V-PERF-022 · No garbage-collection spikes
**Requirement.** The per-frame game loop allocates ≤ 64 KB of JS heap per frame on average in every scenario. No garbage-collection pause longer than 20 ms occurs during play.
**Acceptance.**
- [perf] a Chrome trace of 5 minutes of S2 shows average allocation ≤ 64 KB per frame and no GC pause > 20 ms.
**Priority** P1 · **Depends on** V-PERF-020

### 2.5 Rendering budgets

Fixed budgets keep the frame cheap however much is added to the campus.

#### V-PERF-023 · Resolution budgets per tier
**Requirement.** Each quality tier renders at most a fixed number of pixels per frame before upscaling:
- Low 1.0 M
- Medium 1.5 M
- High 2.3 M
- Ultra 3.7 M

A dynamic render scale between 0.6 and 1.0 adjusts within the tier to hold the frame target. The game never renders at a scale below 0.6.
**Acceptance.**
- [cpu] a unit test of `render.js` confirms the four pixel caps and the 0.6–1.0 scale clamp.
- [gpu] F3 on a GPU verifier machine at each tier shows a drawing-buffer size within the cap.
**Priority** P0 · **Depends on** V-PERF-001

#### V-PERF-024 · Draw calls and triangles
**Requirement.** At Medium, the main camera draws ≤ 800 draw calls and ≤ 3 M triangles per frame at every pose in S1–S8. Shadow-map refreshes add ≤ 250 draw calls per frame. No single world layer costs more than 0.5 M triangles at every pose regardless of distance.
**Acceptance.**
- [cpu] the pose counter in V-PERF-008 reports ≤ 800 main-camera draws, ≤ 250 shadow draws and ≤ 3 M triangles at all 12 poses at Medium.
- [perf] the peak values over S1–S8 from `pnpm verify:perf` are within the same limits.
**Priority** P0 · **Depends on** V-PERF-008

#### V-PERF-025 · Compressed textures
**Requirement.** Every photographic and material texture ships as GPU-compressed KTX2 (Basis Universal) with mipmaps, and no JPEG or PNG is uploaded to the GPU uncompressed. At Medium, resident GPU texture memory is ≤ 1 GB at every point in S1–S8.
**Acceptance.**
- [cpu] a build check confirms every texture referenced by the world manifest is a `.ktx2` file, except UI images under 256 px.
- [perf] `pnpm verify:perf` reports peak GPU texture memory ≤ 1 GB at Medium.
**Priority** P0 · **Depends on** V-PERF-001

#### V-PERF-026 · Main-thread budget
**Requirement.** At Medium in every scenario, total main-thread time per frame is ≤ 12 ms on average. It breaks down as:
- netcode ≤ 0.5 ms;
- remote players ≤ 1.5 ms;
- NPC and vehicle presentation ≤ 2 ms;
- streaming ≤ 4 ms;
- the rest for rendering submission and UI.
**Acceptance.**
- [perf] the profiler section of `docs/perf-report.md` shows each category within budget and the total ≤ 12 ms for every scenario.
**Priority** P1 · **Depends on** V-PERF-011, V-PERF-012, V-PERF-013, V-PERF-017

### 2.6 Memory

A player can stay all evening. The tab does not grow until the browser kills it.

#### V-PERF-027 · Memory ceiling and no leaks
**Requirement.** At Medium on the baseline machine:
- the tab uses ≤ 3 GB of total memory and ≤ 1 GB of JS heap at every point in any scenario;
- over a 3-hour Free Roam session, tab memory at hour 3 is no more than 10% above hour 1.
**Acceptance.**
- [perf] `pnpm verify:perf` reports peak tab memory ≤ 3 GB and peak heap ≤ 1 GB in S1–S8.
- [perf] the 3-hour S4 loop in V-EXP-012 shows hour-3 memory ≤ 110% of hour-1 memory.
**Priority** P0 · **Depends on** V-PERF-005

#### V-PERF-028 · Leaving an area frees it
**Requirement.** Geometry, textures and colliders for areas the player has left (more than 600 m away, or after leaving an interior) are released from the GPU and the heap. After a full S1 tour that returns to its start, the live geometry and texture counts are within 10% of their counts at the start.
**Acceptance.**
- [cpu] a headless S1 route reports live geometry and texture counts at the end within 10% of the start.
**Priority** P1 · **Depends on** V-PERF-027

### 2.7 Loading

The first visit feels quick and the second feels instant. The player always sees progress.

#### V-PERF-029 · Cold load on a fast line
**Requirement.** On the baseline machine with a cold cache on a 50 Mbit/s or faster connection, the game is ready to play within 10 s of the address loading. "Ready" means the loading screen is gone and every building and texture within 150 m of the spawn point is shown at full detail, with no placeholder blocks. The page is interactive (title screen buttons respond) within 3 s.
**Acceptance.**
- [perf] median of 5 cold loads on the baseline machine at 50 Mbit/s: ready ≤ 10 s, title screen interactive ≤ 3 s.
- [gpu] a screenshot taken at the moment of ready shows no untextured or placeholder buildings within 150 m of spawn.
**Priority** P0 · **Depends on** none

#### V-PERF-030 · Cold load on a slow line
**Requirement.** With a cold cache, the game is ready within 20 s on a 5 Mbit/s connection and within 35 s on a 2.4 Mbit/s connection. It downloads ≤ 8 MB before ready, and the rest streams in during play.
**Acceptance.**
- [perf] throttled cold loads on the baseline machine: ready ≤ 20 s at 5 Mbit/s and ≤ 35 s at 2.4 Mbit/s, with bytes before ready ≤ 8 MB.
**Priority** P0 · **Depends on** V-PERF-029

#### V-PERF-031 · Repeat visits are fast
**Requirement.** Every static file has a content hash in its name and is served with `Cache-Control: public, max-age=31536000, immutable`. Only the HTML entry document revalidates. On a repeat visit with a warm cache, the game is ready within 6 s and fetches ≤ 200 KB from the network.
**Acceptance.**
- [cpu] a check over the build output and the production response headers confirms hashed names and immutable caching for every file except `index.html`.
- [perf] warm reloads on the baseline machine: ready ≤ 6 s, network bytes ≤ 200 KB.
**Priority** P0 · **Depends on** V-PERF-029

#### V-PERF-032 · Download size
**Requirement.** A full walk over the whole campus at Medium downloads ≤ 80 MB in total. Going online adds ≤ 6 MB beyond single-player (including the collision bake), and joining a Room after that download takes ≤ 3 s.
**Acceptance.**
- [cpu] a build report sums the world manifest at Medium to ≤ 80 MB and the online-only payload to ≤ 6 MB.
- [perf] on the baseline machine at 50 Mbit/s, Quick Play after single-player play seats the player ≤ 3 s after the online download completes.
**Priority** P1 · **Depends on** V-PERF-025

#### V-PERF-033 · Honest loading screen
**Requirement.** The loading screen shows real progress (bytes and stages) and updates at least every 500 ms. It never sits on one value for more than 5 s while work continues. If a download fails, it says so and offers a retry button within 10 s.
**Acceptance.**
- [cpu] a headless throttled load logs progress updates no more than 500 ms apart, and a forced network failure shows the retry button within 10 s.
**Priority** P1 · **Depends on** V-PERF-029

### 2.8 Server budgets

The server keeps up with every Room in use on DanBot, the shared host that runs every FolkTown game server. A late Tick now and then is accepted there, but the late-Tick rate never gets worse than the rate measured on DanBot in December 2026.

#### V-PERF-034 · Server Tick budget on DanBot
**Requirement.** The Tick budgets are judged on the live DanBot server. On a quiet machine (`pnpm net:bench`), the server meets the targets: average Tick ≤ 1 ms, p99 ≤ 4 ms and fewer than 0.1% of Ticks late. On the live DanBot server with every Room full (8 Rooms × 16 Seats of `pnpm net:soak` clients and bots) for 30 minutes:
- at most 1.5% of Ticks are late or skipped, which is no worse than the 0.7–1.4% measured on DanBot in December 2026;
- average Tick time is ≤ 2 ms;
- p99 Tick time is ≤ 12 ms;
- the p99 prediction error seen by clients stays below 0.25 m.
**Acceptance.**
- [cpu] `pnpm net:bench` for 4 full Rooms reports average ≤ 1 ms, p99 ≤ 4 ms and late < 0.1%.
- [perf] `pnpm net:soak` against the live DanBot server for 30 minutes at 8×16 reports late or skipped ≤ 1.5%, average ≤ 2 ms, p99 ≤ 12 ms and p99 prediction error < 0.25 m.
**Priority** P0 · **Depends on** none

#### V-PERF-035 · Server memory and bandwidth
**Requirement.** With 8 full Rooms, the game server process uses ≤ 400 MB of resident memory, with growth of ≤ 5% over a 30-minute soak. Each player receives ≤ 15 KB/s and sends ≤ 8 KB/s on average in a full Room.
**Acceptance.**
- [perf] the DanBot `pnpm net:soak` report from V-PERF-034 shows peak RSS ≤ 400 MB, growth ≤ 5% and per-player traffic ≤ 15 KB/s down and ≤ 8 KB/s up.
**Priority** P0 · **Depends on** V-PERF-034

## 3. The campus map

FolkTown's map is the whole West Lafayette campus of Purdue University as one continuous, seamless world: the academic core around the Bell Tower, the engineering and science malls, the residence halls, the athletics hill, the CoRec fields, Discovery Park, the agricultural and veterinary campus, the Purdue University Airport, the Celery Bog and Lilly Nature Center, and the village streets of Chauncey, State Street and the Levee that wrap around it. A student who knows the campus can spawn anywhere, look around, and name where they are within seconds, then walk to class by their usual route. Coordinates in this section are metres in the campus frame of `data/campus.json`: origin at the Bell Tower (lat 40.42729, lon −86.91407), x east, z south (negative z is north), y up. Building ids are the hotspot module names in `packages/saltline/src/campus/hotspots/`.

### 3.1 Map extent and edges

The player can walk, run or drive from the Celery Bog in the far northwest to the Wabash River in the east, and from the US-52 corridor in the north to the airport runways in the southwest, without a loading screen or an invisible wall in the middle of the world. Beyond the playable area the horizon is real: farm fields and woodlots to the west, the river valley and downtown Lafayette with its courthouse dome to the east, and haze that thickens with distance. At the edge of play a player meets a natural barrier (a fence line, a tree belt, the river) and a short on-screen notice, never a sudden void.

#### V-MAP-001 · One continuous campus map
**Requirement.** The whole campus, airport, nature lobes and village edges are a single map with a single coordinate frame, loaded as one world with no zone selection, no loading screens and no teleports between areas other than optional fast travel. The map is the only map in every mode (see §8 modes for mode-specific play bounds inside it).
**Acceptance.**
- [cpu] `data/zones/` ships exactly one playable zone (`hifi-campus.json`) and the client boot path loads no zone picker; a node check asserts this.
- [gpu] A scripted walk from `stewart` (117,245) to the airport terminal and on to the Celery Bog trailhead completes with no loading screen and no frame stall over 250 ms.
**Priority** P0 · **Depends on** none

#### V-MAP-002 · Campus frame and origin
**Requirement.** Every map datum (terrain, buildings, roads, props, trees, water, spawns, nav) is in metres in the campus frame anchored at the Bell Tower (lat 40.42729, lon −86.91407), x east, z south, y up, with geographic positions matching OSM and USGS sources within 1.0 m horizontally across the detailed area.
**Acceptance.**
- [cpu] A node check projects 50 surveyed control points (building corners from OSM, the Bell Tower centre, the Engineering Fountain centre at (23.73, −151.06), runway thresholds) and confirms each lies within 1.0 m of the corresponding map geometry.
**Priority** P0 · **Depends on** none

#### V-MAP-003 · Detailed area bounds
**Requirement.** The fully detailed area spans x −3350…+800 and z −1460…+2450 (about 4.15 × 3.9 km), plus the Celery Bog lobe (x −2600…−1200, z −2600…−1400) and the Lilly Nature Center lobe (x −2050…−1600 to z −2900, trailhead at −1680,−2125). Inside this area every building, road, path, parking lot, tree, field and water body from OSM and the 3DEP terrain is present at its tier (see §3.3).
**Acceptance.**
- [cpu] A node check over `data/zones/hifi-campus.json` and the OSM extract confirms that ≥99% of OSM building footprints, highways, footways and water polygons whose centroid lies inside the detailed area and lobes have map geometry.
- [gpu] Top-down orthographic shots of each 512 m cell compared against aerial imagery show no missing blocks.
**Priority** P0 · **Depends on** V-MAP-002

#### V-MAP-004 · Low-detail ring and horizon
**Requirement.** Around the detailed area a low-detail ring at least 1 km wide carries terrain, building massing, tree cover, roads and fields, so the horizon from any point on campus shows the real surroundings out to the 6,000 m far plane. Distance haze scales as `haze / (1 + agl/250)` with a default haze of 0.12 so far objects fade rather than pop.
**Acceptance.**
- [cpu] The zone `ring` block extends at least 1 km beyond every edge of the detailed bounds; a node check verifies its extent and that it has building, tree and road layers.
- [gpu] 360° panoramas from the Bell Tower top, the Ross-Ade West Tower and the airport control tower show a continuous horizon with no visible map edge, scored by a reviewer.
**Priority** P1 · **Depends on** V-MAP-003

#### V-MAP-005 · Play bounds and edge treatment
**Requirement.** The playable boundary follows real features (fences, tree belts, the Wabash bank, field edges, the airport perimeter fence) and is enforced by a soft barrier: a "return to campus" notice 30 m from the edge and a hard stop at the edge, with no visible wall geometry. Players, vehicles, bots and projectiles cannot leave the bounds or fall below the terrain anywhere.
**Acceptance.**
- [cpu] A sim test drives a player, a car and a bot straight at each of 40 boundary points and asserts each stops inside bounds with y above terrain.
- [gpu] Shots at 10 boundary points show a natural edge with no void, skybox gap or untextured terrain.
**Priority** P0 · **Depends on** V-MAP-003

#### V-MAP-006 · East of the Wabash
**Requirement.** Lafayette east of the Wabash River is backdrop only and is not walkable: the downtown skyline, the river bridges and the east-bank riverfront are present as low-tier massing, roads and trees, with one detailed exception, the Tippecanoe County Courthouse (`ctx-l-courthouse`, 64.6 m to the top), which reads clearly from the Levee and the river bridges. The bridges are modelled along their full length (see V-MAP-149), but the playable area stops at the west bank except on the bridges, which are walkable and drivable to mid-river, where the play bound of V-MAP-005 stops players, vehicles, bots and projectiles. Nothing east of the river has a nav mesh, interiors or spawn points.
**Acceptance.**
- [cpu] A data check confirms every building east of the river centreline is low tier except `ctx-l-courthouse`, whose height is 64.6 m ±0.5 m, and that no nav polygon or spawn point lies east of the centreline.
- [cpu] A sim test walks a player and drives a car east across every Wabash bridge and asserts each stops at the mid-river bound.
- [gpu] A shot from the John T. Myers Pedestrian Bridge toward downtown matches a reference photo with the skyline and the courthouse dome correctly placed.
**Priority** P1 · **Depends on** V-MAP-004, V-MAP-005

#### V-MAP-007 · Airport inside the map
**Requirement.** Purdue University Airport (KLAF) sits in the southwest of the map at x −3200…−1100, z 1150…2150 and is reachable on foot and by road from campus along the real streets (see §3.11).
**Acceptance.**
- [cpu] The nav and road graphs each contain a connected path from the PMU spawn to the terminal apron; a node check verifies both.
**Priority** P0 · **Depends on** V-MAP-003

#### V-MAP-008 · Nature lobes reachable
**Requirement.** The Celery Bog lobe (marsh, boardwalks, Lilly Nature Center, trails through the surrounding woods) is connected to campus by the real paths along Lindberg Road and Northwestern Avenue and is inside play bounds in every mode that uses the whole map.
**Acceptance.**
- [cpu] The nav graph connects the trailhead at (−1680,−2125) to the Bell Tower plaza as one island.
- [gpu] A shot from the Celery Bog boardwalk matches a reference photo at rubric ≥3.
**Priority** P1 · **Depends on** V-MAP-003

#### V-MAP-009 · Off-campus neighbourhoods
**Requirement.** The residential blocks north and east of campus (New Chauncey, the Hills and Dales streets, the Northwestern Avenue apartments, the fraternity and sorority houses along Russell Street, Waldron Street and Northwestern Avenue) are present as houses with correct footprints, roof forms and LiDAR heights, real yards, driveways and street trees, so a player sees a lived-in college town rather than an empty edge.
**Acceptance.**
- [cpu] A data check confirms every OSM house footprint in the detailed area has a building with a pitched-roof flag and a height from LiDAR or levels (no type default).
- [gpu] Two street-level shots in New Chauncey score ≥2 against reference photos.
**Priority** P1 · **Depends on** V-MAP-003

#### V-MAP-010 · Fast-travel viewpoints
**Requirement.** The map offers at least 33 named fast-travel viewpoints (`campus/hifi/viewpoints.json`), covering every district and every signature landmark, each listed under its stand-in name from `data/names.json` and placing the player on walkable ground facing the landmark.
**Acceptance.**
- [cpu] A node check confirms each viewpoint lies on a nav polygon, is not inside a collider, and faces its named landmark within 30°.
**Priority** P2 · **Depends on** V-MAP-001

#### V-MAP-179 · Map population by mode
**Requirement.** Every mode uses the same map geometry, but only Free Roam populates it with the living campus: civilian pedestrians (students, staff, vendors), civilian traffic, NPC drivers and buses using the map's paths, roads, signals and stops. FFA, TDM, S&D, Battle Royale, Last Stand and Sandbox load the same map with parked vehicles, props and their combat NPCs (bots, the hostile force, unharmable quest givers) but no civilians and no civilian traffic.
**Acceptance.**
- [cpu] A sim test loads each of the seven modes for 60 s at 10:50 game time and counts civilian agents and civilian vehicles: zero in FFA, TDM, S&D, Battle Royale, Last Stand and Sandbox, and more than zero in Free Roam.
**Priority** P1 · **Depends on** V-MAP-001

### 3.2 Fidelity rubric and reference comparisons

Every building and view in FolkTown is judged against real photographs. A player who stops in front of a hero building and holds up a photo taken from the same spot sees the same brick, the same windows, the same steps and the same trees. Fidelity is measured on one shared 1–5 scale and recorded per building, so anyone can see which parts of campus are finished.

#### V-MAP-011 · The 1–5 fidelity rubric
**Requirement.** Fidelity is scored on one scale for every building, landmark and view: **1** massing only (correct footprint and height, flat colour); **2** correct roof form, dominant material colour and window rows, readable at 200 m; **3** recognisable at 50 m, with correct facade rhythm, entrances, trims and photographed material textures; **4** recognisable at eye level, with modelled cornices, mullions, steps, railings, signage, doors, lights and surrounding landscape matching a same-pose photograph; **5** at eye level a side-by-side with a same-pose photograph is hard to tell apart at a glance, including weathering, small fixtures and lighting. Half points are allowed.
**Acceptance.**
- [cpu] `docs/alt/coverage.md` (or its successor) lists every building id with a numeric score from 1 to 5 and the date and pose used; a node check parses it and fails on missing or out-of-range entries.
**Priority** P0 · **Depends on** none

#### V-MAP-012 · Score targets by tier
**Requirement.** Hero buildings and landmarks score ≥4, and the ten signature landmarks (Bell Tower, Purdue Memorial Union, Engineering Fountain, Hovde Hall, University Hall, Neil Armstrong Hall of Engineering, Elliott Hall of Music, Ross-Ade Stadium, Mackey Arena, Unfinished Block P) score ≥4.5; medium-tier buildings score ≥3; low-tier buildings score ≥2; ring massing scores ≥1.
**Acceptance.**
- [cpu] A node check over the coverage table fails if any building is below its tier target.
- [gpu] For each signature landmark three eye-level side-by-sides are reviewed and the median score is ≥4.5.
**Priority** P0 · **Depends on** V-MAP-011

#### V-MAP-013 · Reference photo library
**Requirement.** Every hero building has at least 12 real photographs (all four elevations, every main entrance, a roof or aerial view, two close material shots, and a night shot where one exists) and every medium building has at least 3, stored under `reference/hifi/<id>/` or `reference/alt/<id>/` with the camera position and heading of each photo recorded.
**Acceptance.**
- [cpu] A node check counts photos per id against the tier minimum and verifies each photo has a pose entry (x, y, z, yaw, pitch, fov).
**Priority** P0 · **Depends on** V-MAP-011

#### V-MAP-014 · Same-pose side-by-side shots
**Requirement.** For each posed reference photo the shot tool renders the game from the same pose, field of view and time of day and composes a side-by-side image (`*-sbs.jpg`); every hero building has at least three side-by-sides from distinct sides.
**Acceptance.**
- [gpu] `tools/saltline-hotspot-shots.mjs` renders all poses for every hero id on a GPU verifier (Atharv's or Ojas's MacBook Pro M5 Pro 24 GB) and writes side-by-sides; a reviewer scores each against the rubric and the score lands in the coverage table.
- [cpu] A node check confirms every hero id has ≥3 side-by-side files newer than its last geometry change.
**Priority** P0 · **Depends on** V-MAP-013

#### V-MAP-015 · Review rounds
**Requirement.** A hero building is marked finished only after at least three side-by-side review rounds, each recording the differences found and the fixes made, with a final score at or above its target.
**Acceptance.**
- [cpu] Each hero's team report in `docs/alt/` lists ≥3 dated rounds with a score per round; a node check parses these.
**Priority** P1 · **Depends on** V-MAP-014

#### V-MAP-016 · 400 m views
**Requirement.** Every district has a 400 m pose (for example `ra-sw-far`, `mk-far`, `lb-far`, `fpc-far`, `br-far`) from which the skyline, roof forms, roof colours and tree canopy match an elevated reference photo, with no missing buildings, floating objects, LOD pops or blank far tiles.
**Acceptance.**
- [gpu] Far shots for every district score ≥3 against reference photos and show no flicker across a 10 s orbit capture.
**Priority** P0 · **Depends on** V-MAP-014

#### V-MAP-017 · Aerial view
**Requirement.** From 300–600 m above campus (aircraft, drone or spectator camera) the map matches current aerial imagery: building footprints, roof colours and rooftop equipment, parking-lot striping, field markings, tree canopy and water bodies line up within 2 m.
**Acceptance.**
- [gpu] Orthographic top-down renders of 16 tiles overlaid on aerial imagery at 50% opacity show footprint misalignment ≤2 m and no missing buildings.
- [cpu] A node check confirms every building in the detailed area has a roof colour and roof form value.
**Priority** P0 · **Depends on** V-MAP-003

#### V-MAP-018 · Night view
**Requirement.** At night the campus reads as it does in night photographs: lit windows on a realistic share of rooms, 5,312 street-lamp heads with warm 3,500 K pools, floodlit facades on the Bell Tower, Hovde Hall, the PMU and Elliott Hall of Music, the lit Ross-Ade video board, and the airport's runway, taxiway and beacon lights (see §6 time of day).
**Acceptance.**
- [gpu] Night shots at five poses (Bell Tower, Memorial Mall, State Street, Ross-Ade, airport apron) compared with night reference photos score ≥3.
**Priority** P1 · **Depends on** V-MAP-014

#### V-MAP-019 · Recognition test
**Requirement.** A person who knows campus, spawned at a random location, identifies where they are within 10 seconds in at least 90% of tries.
**Acceptance.**
- [human] Owners run 20 random-spawn trials with each of at least three Purdue students; the success rate is ≥90%.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-020 · Assets before code
**Requirement.** Building textures, decals, props, trees and sounds come from real photographs and freely downloadable assets wherever any exist; procedural content appears only where no asset exists, and no hero building uses a procedural facade material.
**Acceptance.**
- [cpu] A node check lists hero-building materials without a photographic texture source; the list is empty.
**Priority** P1 · **Depends on** V-MAP-013

### 3.3 Building tiers

Every building on campus is there, at the right height, in the right material. The famous ones are modelled in full detail; the ordinary ones still have their real roof shapes, brick colour and window rows; the houses at the edge of town look like houses. Doors that look like doors open, glass breaks, and walls take damage the way the rest of the game expects.

#### V-MAP-021 · Three building tiers
**Requirement.** Every building in the detailed area has exactly one tier: hero (hand-built from photographs; every building named in §3.4–§3.12), medium (correct roof, materials, window grid and entrances; at least 1,400 buildings), or low (correct massing, roof form and colour; the remainder). Ring buildings outside the detailed area are massing only.
**Acceptance.**
- [cpu] A node check confirms each building in the zone has one tier tag and every hero named in this section exists as a hotspot module.
**Priority** P0 · **Depends on** V-MAP-003

#### V-MAP-022 · True heights
**Requirement.** Every building's eave and roof heights come from LiDAR (3DEP p90 within the footprint, ±0.3 m of survey), falling back to OSM levels × 3.6 m only where LiDAR is missing; no building in the detailed area uses a type-default height.
**Acceptance.**
- [cpu] A node check over the zone counts height sources and fails if any detailed-area building has source `default`; a spot check of 30 buildings against LiDAR agrees within 0.5 m.
**Priority** P0 · **Depends on** V-MAP-021

#### V-MAP-023 · Roof forms and rooftop equipment
**Requirement.** Every building has its real roof form (flat, gable, hip, mansard, barrel vault, dome, shed or sawtooth) and colour; hero and medium buildings carry their visible rooftop equipment (penthouses, HVAC units, stacks, antennas, solar arrays) as seen in aerial imagery.
**Acceptance.**
- [cpu] A data check confirms every building has a roof form and colour; a sample of 100 medium buildings agrees with aerial classification in ≥90% of cases.
- [gpu] Aerial shots of the engineering mall and Discovery Park show rooftop units matching imagery.
**Priority** P1 · **Depends on** V-MAP-021

#### V-MAP-024 · Medium-tier facades
**Requirement.** Medium buildings show their real facade material (Purdue's red-orange patterned brick, buff brick, Indiana limestone, precast, curtain wall or metal panel) from a photographed texture set, the correct window grid per floor, ground-floor entrances at their OSM entrance nodes, and a base course, cornice or parapet line.
**Acceptance.**
- [cpu] A data check confirms every medium building has a facade material id from the photographed set and at least one entrance.
- [gpu] Ten random medium buildings score ≥3 against reference photos.
**Priority** P1 · **Depends on** V-MAP-021

#### V-MAP-025 · Low-tier massing
**Requirement.** Low-tier buildings have correct footprint, height, roof form and wall and roof colour sampled from aerial and street imagery, plus window rows on visible faces, so that from 100 m each reads as the real building.
**Acceptance.**
- [gpu] Ten random low buildings score ≥2 against reference photos.
**Priority** P1 · **Depends on** V-MAP-021

#### V-MAP-026 · Entrances and doors
**Requirement.** Every building has its real entrances in the right places; doors on hero buildings and on every building with a modelled interior open (see §4 interiors); hero buildings have hand-built interiors, and every ordinary building has a generic room-kit interior (lobby, hallway, classroom, stairwell) behind its real main doors.
**Acceptance.**
- [cpu] A node check confirms every OSM `entrance=*` node on a detailed-area building maps to a door object within 1.5 m.
- [gpu] Shots at five ordinary buildings show a door opening onto a lit lobby.
**Priority** P1 · **Depends on** V-MAP-024

#### V-MAP-027 · Glass and windows
**Requirement.** Windows on hero and medium buildings have reflective glass that shows sky and surroundings by day and lit interiors on a realistic share of windows by night, and windows within reach of play are breakable (see §5 destruction).
**Acceptance.**
- [gpu] Day and night shots of the PMU, WALC and Armstrong Hall show reflections by day and a mixed lit and unlit window pattern by night.
**Priority** P1 · **Depends on** V-MAP-024

#### V-MAP-028 · Destructible building elements
**Requirement.** Walls, windows, doors, small structures (bus shelters, sheds, kiosks, dugouts, ticket booths) and props break into chunks; large landmarks take visible damage (scorches, holes, broken windows, chipped stone) but never collapse; damage is server-authoritative and resets each match (see §5 destruction).
**Acceptance.**
- [cpu] A data check confirms every building has a destruction class (`breakable`, `damage-only`, `none`) and every landmark named in §3.12 is `damage-only`.
**Priority** P1 · **Depends on** V-MAP-021

#### V-MAP-029 · Solid buildings
**Requirement.** Every building, roof, canopy, stair, ramp, skywalk and wall is solid to players, bots, vehicles and bullets where it looks solid, with no walk-through walls, no floating slabs and no invisible blockers; walkable roofs and terraces have floors.
**Acceptance.**
- [cpu] `node tools/net/collision-bake.mjs --check` and `tools/collision-audit/audit.mjs` report zero building collision mismatches, including at `krach`, `windsor`, `tss`, `cordova` and `aquatic`.
- [cpu] `node tools/hotspot-holes.mjs` reports zero holes over 0.3 m in any hero mesh.
**Priority** P0 · **Depends on** V-MAP-021

#### V-MAP-030 · Buildings sit on the ground
**Requirement.** Every building, plaza, stair and slab meets the terrain with no gap or float over 5 cm and no clipping deeper than its foundation, on slopes as well as flat ground.
**Acceptance.**
- [cpu] A node check samples each building footprint perimeter every 2 m against the baked terrain and reports gaps over 5 cm; the report is empty.
**Priority** P0 · **Depends on** V-MAP-029

### 3.4 Hero buildings: the Purdue Mall, Memorial Mall and academic core

Standing at the Bell Tower a player sees the heart of Purdue exactly as students do: Hovde Hall closing the Purdue Mall axis behind the Engineering Fountain, the long lawns of Memorial Mall running south past University Hall and the old classroom buildings, the Union's limestone and brick to the east, and the glass of WALC catching the sky. In Free Roam, civilian students cut across the lawns on worn diagonal paths, sit on the fountain steps and hurry past the Hello Walk. Every building in this group is hero tier: modelled from photographs to rubric 4 or better, with its real entrances, steps, signage and landscaping.

#### V-MAP-031 · Bell Tower
**Requirement.** The Purdue Bell Tower (`belltower`, 1995) stands 48.8 m tall at the map origin in patterned red-orange brick with limestone trim, an open belfry with visible bells, four illuminated clock faces showing the game clock, the time-capsule plaque, and its round herringbone-brick plaza of radius 7.8 m with benches and planting. Its chimes are specified in §3.12.
**Acceptance.**
- [cpu] A node check confirms the `belltower` module's top is 48.8 m ±0.3 m above its plaza and its centre is within 0.5 m of (0,0).
- [cpu] A unit test sets the game clock to 3:40 and asserts the clock hands' angles match within 1°.
- [gpu] Side-by-sides from the north, south, east and west plaza edges and one night shot score ≥4.5.
**Priority** P0 · **Depends on** V-MAP-012

#### V-MAP-032 · Purdue Memorial Union and Union Club Hotel
**Requirement.** The Purdue Memorial Union and the attached Union Club Hotel (`union`, centre 250,240) are hero tier with their Collegiate Gothic limestone-and-brick facades, the main entrances and front terrace, the Union Club Hotel wing, the Great Hall windows, and a walk-in ground floor (see §4 interiors). The PMU front steps are the default spawn point.
**Acceptance.**
- [cpu] A node check confirms the zone's default spawn lies on the PMU front walk on nav, outside all colliders.
- [gpu] Side-by-sides of the main front, the State Street (Mitch Daniels Boulevard) side and the hotel tower score ≥4.5.
**Priority** P0 · **Depends on** V-MAP-012

#### V-MAP-033 · Stewart Center and Hicks Undergraduate Library
**Requirement.** Stewart Center (`stewart`, centre 117,245) shows its full exterior and walk-in ground floor, and Hicks Undergraduate Library (`hicks`, centre 119,312) shows its underground form: the sunken light-wells, skylights and the plaza above, with the underground reading room reachable by its real stairs (see §4 interiors).
**Acceptance.**
- [gpu] Side-by-sides of the Stewart Center main entrance, its Memorial Mall side and the Hicks plaza and light-well score ≥4.
- [cpu] The nav graph connects the Hicks reading room to the plaza above as one island.
**Priority** P0 · **Depends on** V-MAP-012

#### V-MAP-034 · Hovde Hall of Administration
**Requirement.** Frederick L. Hovde Hall (`hovde`, 1937, centre −31.8,−105.3) closes the Purdue Mall axis behind the Engineering Fountain with its brick-and-limestone front, central entrance, steps and front lawn, floodlit at night.
**Acceptance.**
- [gpu] Side-by-sides from the Engineering Fountain, the Memorial Mall side and a night shot score ≥4.5.
**Priority** P0 · **Depends on** V-MAP-012

#### V-MAP-035 · University Hall
**Requirement.** University Hall (`university-hall`, 1877, centre −95,224), Purdue's oldest building, stands on the west edge of Memorial Mall with its Victorian brick, tall windows, limestone dressings and roofline, with John Purdue's grave in front of it (see §3.12).
**Acceptance.**
- [gpu] Side-by-sides of the east front from Memorial Mall, the north side and the grave plot in the foreground score ≥4.5.
**Priority** P0 · **Depends on** V-MAP-012

#### V-MAP-036 · Wilmeth Active Learning Center
**Requirement.** The Wilmeth Active Learning Center (`walc`, centre 71,−12) shows its brick-and-glass facades, the west plaza, and the pond and landscaped edge in front of it, with its concourse reachable on foot and by bots.
**Acceptance.**
- [cpu] The nav graph includes the WALC concourse and west plaza in the main island (no isolated island).
- [gpu] Side-by-sides from the west plaza, the pond and the Bell Tower score ≥4.
**Priority** P0 · **Depends on** V-MAP-012

#### V-MAP-037 · Beering Hall and the Recitation Building
**Requirement.** Beering Hall of Liberal Arts and Education (`beering`, 1997, centre −170,190) and the Recitation Building (`recitation`, 1923, renamed Helen B. Schleman Hall in 2022, centre −95,170) are hero tier with their real facades, entrances and the bus stop on the Beering frontage.
**Acceptance.**
- [gpu] Two side-by-sides each for Beering and the Recitation Building score ≥4.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-038 · Mathematical Sciences Building
**Requirement.** The Mathematical Sciences Building (`math`, 1967, centre −144,122) is hero tier with its mid-century brick-and-concrete grid, entrances and surrounding walks.
**Acceptance.**
- [gpu] Two side-by-sides score ≥4.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-039 · Stanley Coulter Hall
**Requirement.** Stanley Coulter Hall (`stanley-coulter`, 1917 Biology Building plus 1994 north addition, centre −26,84) is hero tier with both parts distinguishable as in photographs.
**Acceptance.**
- [gpu] Side-by-sides of the 1917 front and the 1994 addition score ≥4.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-040 · Heavilon Hall
**Requirement.** Heavilon Hall (`heavilon-site`, x 130…239, z 99…137, south of Brown Laboratory) is hero tier with its brick facades, entrances and the walks between it and the chemistry buildings.
**Acceptance.**
- [gpu] Two side-by-sides score ≥4.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-041 · Wetherill and Brown chemistry laboratories
**Requirement.** R. B. Wetherill Laboratory of Chemistry (`wetherill`, 1929, centre 82,90) and Herbert C. Brown Laboratory of Chemistry (`brown`, 1958, centre 180,78) are hero tier, with Wetherill's 1920s brick and limestone and Brown's long 1950s lab block and rooftop exhaust stacks.
**Acceptance.**
- [gpu] Two side-by-sides each score ≥4, and the 400 m view from the east shows Brown's rooftop stacks.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-042 · Krannert Building, Parrish Library and Rawls Hall
**Requirement.** The Krannert Building (`krannert`, centre 268,398, with Parrish Library) and Rawls Hall (`rawls`, 2003, centre 362,398) are hero tier, joined by their real skybridge, with Krannert's tall slab and the plaza between them.
**Acceptance.**
- [gpu] Side-by-sides of the Krannert front, the skybridge and the Rawls entrance score ≥4.
- [cpu] The skybridge has a walkable floor collider connected to both buildings' interiors in the nav graph.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-043 · Lilly Hall of Life Sciences
**Requirement.** Lilly Hall of Life Sciences (`lilly`, 1950s, centre −355,445) is hero tier with its long brick wings and entrances, and the life-science greenhouse ranges west of it (`cov-lsr`) at medium tier or better.
**Acceptance.**
- [gpu] Two side-by-sides of Lilly Hall score ≥4 and one of the greenhouses scores ≥3.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-044 · Knoy Hall of Technology
**Requirement.** Knoy Hall of Technology (`knoy`, 1985, centre 252,−58) is hero tier with its real facade rhythm, entrances and plaza.
**Acceptance.**
- [gpu] Two side-by-sides score ≥4.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-045 · Elliott Hall of Music
**Requirement.** Elliott Hall of Music (`elliott`, 1940), the roughly 6,000-seat auditorium, is hero tier with its brick-and-limestone front, the marquee entrance and steps, the stage-house mass behind, and floodlighting at night.
**Acceptance.**
- [gpu] Side-by-sides of the front, the side elevation and a night shot score ≥4.5.
**Priority** P0 · **Depends on** V-MAP-012

#### V-MAP-046 · Class of 1950 Lecture Hall and the Diversity Tree
**Requirement.** The Class of 1950 Lecture Hall (`cl50`, centre −84,104) is hero tier with Hall 224 enterable (see §4 interiors), and the Diversity Tree sycamore (`props-diversity-tree`, −71,138) stands outside it.
**Acceptance.**
- [gpu] Side-by-sides of the CL50 entrance with the Diversity Tree in frame score ≥4.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-047 · Memorial Mall and Hello Walk
**Requirement.** Memorial Mall (`memorial-mall`, x −110…70, z 120…400) has its real lawns, tree rows, diagonal paths, the Hello Walk, benches, lamps and the buildings that frame it (University Hall, Matthews Hall, Stone Hall, the Recitation Building, Stanley Coulter Hall, Stewart Center), with Loeb Fountain in Founders Park at its west end (see §3.12).
**Acceptance.**
- [gpu] Side-by-sides from the north end, the Hello Walk and the south end score ≥4.
- [cpu] Every OSM footway inside the Memorial Mall polygon has a path mesh within 0.5 m.
**Priority** P0 · **Depends on** V-MAP-012

#### V-MAP-048 · Purdue Mall and Stadium Mall
**Requirement.** The Purdue Mall runs north from Hovde Hall past the Engineering Fountain and the Unfinished Block P, and the Stadium Mall (`stadium-mall`, centre −125,−334) continues it toward Stadium Avenue under the Class of 1959 "Gateway to the Future" arch, with real paving, lawns, tree rows and lamps.
**Acceptance.**
- [gpu] Side-by-sides looking north from Hovde Hall, south from Stadium Avenue and at the Gateway arch score ≥4.
**Priority** P0 · **Depends on** V-MAP-012

#### V-MAP-049 · Administration buildings
**Requirement.** Young Hall (`young-hall`, the ten-storey glass-clad slab on South Grant Street), Felix Haas Hall (`cov-haas`, the 1909 Memorial Gymnasium), Freehafer Hall, and the Telecommunications Building (`cov-tel`) are hero tier for Young Hall and medium tier or better for the others.
**Acceptance.**
- [gpu] Two side-by-sides of Young Hall score ≥4; one each of Felix Haas and Freehafer score ≥3.
**Priority** P2 · **Depends on** V-MAP-012

#### V-MAP-050 · Memorial Mall west-end halls
**Requirement.** Mary L. Matthews Hall (`matthews`, 1922–23), Winthrop E. Stone Hall (`stone-hall`, 1954), Peirce Hall (`peirce`, 1935) with the Psychological Sciences Building joined to it (`world-psych-sci`, 1983), and Yue-Kong Pao Hall of Visual and Performing Arts (`pao-hall`, 2005) are hero tier.
**Acceptance.**
- [gpu] Two side-by-sides per building score ≥4.
**Priority** P1 · **Depends on** V-MAP-012

### 3.5 Hero buildings: engineering, science and technology

North of the Bell Tower the engineering campus spreads along Northwestern Avenue and around the Purdue Mall: Armstrong Hall's glass atrium and the young astronaut seated outside, the old brick of Electrical and Mechanical Engineering, the glass of Wang Hall behind its median fence, the skywalks of MSEE, the band's practice field and the drum on its plaza. Real courtyards and skywalks link the buildings (in Free Roam, civilian engineering students cross through them), and every one of these buildings is hero tier.

#### V-MAP-051 · Neil Armstrong Hall of Engineering
**Requirement.** Neil Armstrong Hall of Engineering (`arms`, 2007) is hero tier with its brick and glass facades, the main entrance, the Neil Armstrong statue and moon-footprint plaza in front (see §3.12), and the Apollo command-module replica visible in the atrium through the glass.
**Acceptance.**
- [gpu] Side-by-sides of the entrance with the statue, the north elevation and the atrium seen through the glass score ≥4.5.
**Priority** P0 · **Depends on** V-MAP-012

#### V-MAP-052 · Potter Engineering Center
**Requirement.** The A. A. Potter Engineering Center (`potr`, 1970s, housing the Siegesmund Engineering Library) is hero tier with its real facades and entrances.
**Acceptance.**
- [gpu] Two side-by-sides score ≥4.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-053 · Physics Building
**Requirement.** The Physics Building (`phys`, 1941) is hero tier with its brick and limestone elevations and entrances.
**Acceptance.**
- [gpu] Two side-by-sides score ≥4.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-054 · Brown Family Hall of Electrical Engineering and PUR-1
**Requirement.** The Max W. and Maileen Brown Family Hall of Electrical Engineering (`bhee`, the 1924 Electrical Engineering Building renovated 2023–25, 18.6 m) is hero tier, and the PUR-1 research reactor it houses is marked at its real entrance by the reactor facility signage and secured door (the reactor room itself is specified in §4 interiors).
**Acceptance.**
- [cpu] A node check confirms the `bhee` module height is 18.6 m ±0.3 m and a PUR-1 entrance object exists on it.
- [gpu] Two side-by-sides score ≥4.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-055 · MSEE and its skywalks
**Requirement.** The Materials Science and Electrical Engineering Building (`msee`, 1988, 19.4 m, 501 Northwestern Avenue) is hero tier with its skywalks to its neighbours walkable end to end.
**Acceptance.**
- [cpu] Every MSEE skywalk has a floor collider and is in the main nav island.
- [gpu] Side-by-sides of the Northwestern Avenue front and a skywalk score ≥4.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-056 · Mechanical Engineering and the Gatewood Wing
**Requirement.** Mechanical Engineering (`me`), the 1930 building plus the 2011 Gatewood Wing, is hero tier with the contrast between the old brick and the new wing as in photographs.
**Acceptance.**
- [gpu] Side-by-sides of the 1930 front and the Gatewood Wing score ≥4.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-057 · Forney, Hampton and Wang halls
**Requirement.** Forney Hall of Chemical Engineering (`frny`), Delon and Elizabeth Hampton Hall of Civil Engineering (`hamp`) and Seng-Liang Wang Hall (`wang`, 2014, 516 Northwestern Avenue) with the Northwestern Avenue median fence in front of it (`wang-fence`) are hero tier.
**Acceptance.**
- [gpu] Two side-by-sides per building score ≥4, including Wang Hall seen across the median fence.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-058 · Hall of Data Science and AI
**Requirement.** The Hall of Data Science and AI (`dsai`, the former Schleman Hall: 1930 Pharmacy building plus 1987–90 U-shaped addition, renovated 2023–24) is hero tier with its renovated glazing and entrances.
**Acceptance.**
- [gpu] Two side-by-sides score ≥4.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-059 · Lawson Computer Science Building
**Requirement.** The Lawson Computer Science Building (`lawson`, 2006, 305 N University Street) is hero tier with its exterior and walk-in ground floor (see §4 interiors).
**Acceptance.**
- [gpu] Two side-by-sides score ≥4.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-060 · Purdue Armory
**Requirement.** The Purdue Armory (`armory`, centre −187,−81) is hero tier with its Georgian Revival exterior on all sides and the walk-in drill hall.
**Acceptance.**
- [gpu] Side-by-sides of all four elevations score ≥4.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-061 · Hagle Hall, Bechtel Center and the drum plaza
**Requirement.** Marc and Sharon Hagle Hall (`hagle`, 2022, home of Purdue Bands and Orchestras, centre −402,25), the Bechtel Innovation Design Center (`bechtel`, 2017, centre −400,−26, makerspace walk-in), and the plaza north of Hagle Hall with the World's Largest Drum (see §3.12) are hero tier.
**Acceptance.**
- [gpu] Side-by-sides of Hagle Hall with the drum, and of the Bechtel front, score ≥4.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-062 · Grissom Hall and De Bedout Plaza
**Requirement.** Grissom Hall (`grissom`, 1906) is hero tier and the De Bedout Plaza in front of it on North Grant Street has its real paving, seating and planting.
**Acceptance.**
- [gpu] Side-by-sides of Grissom Hall across De Bedout Plaza score ≥4.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-063 · Engineering and Polytechnic Gateway
**Requirement.** The Engineering and Polytechnic Gateway, including Lambertus Hall (`world-lambertus`) and its paired south building and the connecting canopy, is hero tier.
**Acceptance.**
- [gpu] Two side-by-sides of the Gateway from State Street score ≥4.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-064 · Chaney-Hale Hall of Science
**Requirement.** Chaney-Hale Hall of Science (`cov-chas`, 2021) is medium tier or better with its real glazing pattern and entrances.
**Acceptance.**
- [gpu] One side-by-side scores ≥3.
**Priority** P2 · **Depends on** V-MAP-012

#### V-MAP-065 · Herrick Laboratories
**Requirement.** The Ray W. Herrick Laboratories building on the engineering campus is hero tier with its real facades and the test-cell volumes visible from outside.
**Acceptance.**
- [gpu] Two side-by-sides score ≥4.
**Priority** P2 · **Depends on** V-MAP-012

#### V-MAP-066 · Pharmacy, nursing and health sciences
**Requirement.** Robert E. Heine Pharmacy Building, Johnson Hall of Nursing, Lyles-Porter Hall (`cov-lyle`, 2012) and the Stadium Avenue health cluster (`cov-stadium-health`) are medium tier or better, with Heine Pharmacy and Lyles-Porter at rubric 3.5 or better.
**Acceptance.**
- [gpu] One side-by-side per building scores at or above its target.
**Priority** P2 · **Depends on** V-MAP-012

#### V-MAP-067 · Hockmeyer, Bindley and Drug Discovery
**Requirement.** Hockmeyer Hall of Structural Biology, Bindley Bioscience Center, and the Drug Discovery Facility are medium tier or better.
**Acceptance.**
- [gpu] One side-by-side per building scores ≥3.
**Priority** P2 · **Depends on** V-MAP-012

#### V-MAP-068 · Marriott Hall and University Church
**Requirement.** Marriott Hall (`world-marriott`, 2013, at State Street) and the University Church (`world-univ-church`, North Street at North Grant Street) are hero tier.
**Acceptance.**
- [gpu] Two side-by-sides per building score ≥4.
**Priority** P2 · **Depends on** V-MAP-012
### 3.6 Hero buildings: agriculture, veterinary medicine and life sciences

South and east of Memorial Mall the agricultural campus has its own character: the Beaux-Arts brick of the Agricultural Administration Building, red clay-tile roofs on Horticulture and Smith Hall, the long lawn of the Agricultural Mall, greenhouses glowing at dusk, and the veterinary hospital at the campus edge. A player walking the Ag Mall passes the same buildings, lawns and trees as a student heading to class.

#### V-MAP-069 · Agricultural Mall and the Agricultural Administration Building
**Requirement.** The Agricultural Mall (`ag-mall`, centre −68,565, between University Street and Marsteller Street) has its real lawn, paths and trees, and the Agricultural Administration Building (`agad`, 1908–13) is hero tier with its three-storey Beaux-Arts dark red-brown brick over a raised limestone basement, E-shaped front and hipped end pavilions.
**Acceptance.**
- [gpu] Side-by-sides of AGAD's front across the Ag Mall and one end pavilion score ≥4; a view down the Ag Mall scores ≥4.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-070 · Pfendler, Smith and Nelson halls
**Requirement.** David C. Pfendler Hall of Agriculture (`pfendler`, with the 1901–02 Agricultural Hall north block), Smith Hall (`smith`, 1912–13, clay-tile hip roof) and Philip E. Nelson Hall of Food Science (`nelson`, 1998, banded red brick with limestone bands and a red standing-seam penthouse) are hero tier.
**Acceptance.**
- [gpu] Two side-by-sides per building score ≥4.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-071 · Biochemistry, Whistler and Hansen
**Requirement.** The Biochemistry Building (`biochem`, 1929 and 1938 ranges), Roy L. Whistler Hall of Agricultural Research (`whistler`, 1980, near-windowless red-brown brick lab blocks) and Arthur G. Hansen Life Sciences Research Building (`hansen`, 1983, salmon-pink brick with bronze stair towers) are hero tier.
**Acceptance.**
- [gpu] Two side-by-sides per building score ≥4.
**Priority** P2 · **Depends on** V-MAP-012

#### V-MAP-072 · Horticulture Building, greenhouses and Janick Garden
**Requirement.** The Horticulture Building (`horticulture`, 1938, red clay-tile hip roof with deep boxed eave and copper cornice), the Horticulture greenhouses (`hort-greenhouse`) and the Jules Janick Horticulture Garden (`ctx-hort-garden`) with its beds and paths are hero tier.
**Acceptance.**
- [gpu] Side-by-sides of the Horticulture Building front, the greenhouses and the garden score ≥4.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-073 · Lynn Hall and the Veterinary Medical Hospital
**Requirement.** Charles J. Lynn Hall of Veterinary Medicine (`lynn`, with the 1916 Veterinary Pathology Building and attached neighbours) and the David and Bonnie Brunner Purdue Veterinary Medical Hospital complex (`vet-hospital`, 2022) are hero tier, including the hospital's entrances, parking and animal paddocks.
**Acceptance.**
- [gpu] Two side-by-sides per complex score ≥4.
**Priority** P2 · **Depends on** V-MAP-012

#### V-MAP-074 · Animal sciences and forestry
**Requirement.** Creighton Hall of Animal Sciences (`cov-crtn`, 2021) and the agriculture and forestry group east of the Horticulture lawn (`cov-ag-forestry`) are medium tier or better, with Creighton at rubric 3.5 or better.
**Acceptance.**
- [gpu] One side-by-side per building scores at or above its target.
**Priority** P2 · **Depends on** V-MAP-012

#### V-MAP-075 · Fowler Memorial House and Hanley Hall
**Requirement.** Fowler Memorial House (`fowler`, 1924 Poultry Husbandry Building with its later wings) and Bill and Sally Hanley Hall (`hanley`, 2009–11) joined to it are hero tier.
**Acceptance.**
- [gpu] Two side-by-sides per building score ≥4.
**Priority** P2 · **Depends on** V-MAP-012

#### V-MAP-076 · Black Cultural Center
**Requirement.** The Black Cultural Center (`bcc`, 1999, centre −461,−26) is hero tier with its real facades, entrance and surrounding landscape.
**Acceptance.**
- [gpu] Two side-by-sides score ≥4.
**Priority** P1 · **Depends on** V-MAP-012

### 3.7 Hero buildings: residence halls and dining courts

The residence halls are where most players feel at home. Cary Quad's Tudor Gothic arches and courtyards, the matching H-plans of Owen, Tarkington and Wiley on the north hill, the Collegiate Gothic of Windsor Halls around their circle, the First Street towers and the newer halls to the southwest all stand exactly where students live, with the dining courts busy with civilians at meal times in Free Roam and lit windows stacking up at night. A player can find their own dorm window.

#### V-MAP-077 · Cary Quadrangle
**Requirement.** Cary Quadrangle (`cary-quad`, 1928–39, centre −330,−562) is hero tier with all five Tudor Gothic wings, the archways, the courtyards and the walk-in interior specified in §4.
**Acceptance.**
- [gpu] Side-by-sides from inside two courtyards, through the main arch and of the street front score ≥4.5.
- [cpu] Every courtyard is reachable in the nav graph from the street.
**Priority** P0 · **Depends on** V-MAP-012

#### V-MAP-078 · Owen, Tarkington and Wiley halls
**Requirement.** Owen Hall (`owen`, 1958, centre −562,−552), Tarkington Hall (`tarkington`, 1958) and Wiley Hall (`wiley`, 1958, centre −562,−262), the H-plan residence halls (Tarkington and Wiley as mirror twins joined at the west wing), are hero tier, with Wiley Dining Court (`wiley-dining`, 2008).
**Acceptance.**
- [gpu] Two side-by-sides per hall and one of Wiley Dining Court score ≥4.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-079 · Ford Dining Court
**Requirement.** Fred and Mary Ford Dining Court (`ford-dining`, 2004) is hero tier with its walk-in interior (see §4 interiors).
**Acceptance.**
- [gpu] Two exterior side-by-sides score ≥4.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-080 · Windsor Halls and Windsor Circle
**Requirement.** Windsor Halls (`windsor`, centre −588,108: Vawter, Warren, Wood (`wood`, with Windsor Circle and the "Tired Boy" bronze), Duhme (`duhme`, 1934) and Shealy (`shealy`, 1937)) are hero tier in their Collegiate Gothic brick and limestone, with Windsor Dining Court.
**Acceptance.**
- [gpu] Side-by-sides of Windsor Circle with the Tired Boy, the 3rd Street front and one courtyard score ≥4.5.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-081 · Meredith and Meredith South
**Requirement.** Virginia C. Meredith Residence Hall (`meredith`, 1952) and Meredith Hall South (`meredith-south`, 2020) are hero tier.
**Acceptance.**
- [gpu] Two side-by-sides per building score ≥4.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-082 · First Street Towers
**Requirement.** First Street Towers West, Central and East (`fst-west`, `fst-central`, `fst-east`, 2009–10, five-storey red-brick towers mirrored about the central community building) are hero tier.
**Acceptance.**
- [gpu] Side-by-sides of the three-building group from First Street and of each tower score ≥4.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-083 · Earhart Hall and Earhart Dining Court
**Requirement.** Earhart Hall and Earhart Dining Court (`earhart`, 1964, 1275 First Street) are hero tier, with the Amelia Earhart statue plaza in front (see §3.12).
**Acceptance.**
- [gpu] Side-by-sides of the hall front with the statue and of the dining entrance score ≥4.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-084 · Hillenbrand Hall and South Hall
**Requirement.** Hillenbrand Hall and Hillenbrand Dining Court (`hillenbrand`, 1993, 1301 Third Street) and South Hall (`south-hall`, about 900 beds, south of Hillenbrand) are hero tier.
**Acceptance.**
- [gpu] Two side-by-sides per building score ≥4.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-085 · Shreve, Harrison and McCutcheon halls
**Requirement.** Shreve Hall (`shreve`, 1965, MacArthur Drive at Third Street), Harrison Hall (`harrison`, 1966) and McCutcheon Hall (`mccutcheon`, 1963) on First Street are hero tier.
**Acceptance.**
- [gpu] Two side-by-sides per building score ≥4.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-086 · Honors College and Residences
**Requirement.** The Honors College and Residences North and South (`honors`, 2016, centre −470,110) are hero tier with the walk-in interior specified in §4.
**Acceptance.**
- [gpu] Side-by-sides of both buildings and the courtyard between them score ≥4.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-087 · Frieda Parker Hall, Winifred Parker Hall and the Krach Leadership Center
**Requirement.** Frieda Parker Hall (`frieda-parker`, 2020, North Russell Street), Winifred Parker Hall (`tss`, 2014, north side of Third Street) and the Krach Leadership Center (`krach`, centre −607,−30) are hero tier, sitting on the ground with no floating slabs.
**Acceptance.**
- [gpu] Two side-by-sides per building score ≥4.
- [cpu] The ground-gap check of V-MAP-030 passes for all three modules.
**Priority** P1 · **Depends on** V-MAP-012, V-MAP-030

#### V-MAP-088 · Hawkins Hall
**Requirement.** George A. Hawkins Hall (`hawkins`, 1968, 430 W. Wood Street, centre 205,497) is hero tier.
**Acceptance.**
- [gpu] Two side-by-sides score ≥4.
**Priority** P2 · **Depends on** V-MAP-012

#### V-MAP-089 · Hilltop Apartments
**Requirement.** The Hilltop Apartments (`hilltop`, all 32 buildings on the hill northwest of Ross-Ade) are hero tier as a set built from a shared kit matching the real buildings, with parking, walks and play areas.
**Acceptance.**
- [cpu] A node check confirms 32 Hilltop buildings matching OSM footprints within 1 m.
- [gpu] Two side-by-sides score ≥4.
**Priority** P2 · **Depends on** V-MAP-012

#### V-MAP-090 · 3rd & West
**Requirement.** The 3rd & West residence hall (`third-west`, opened 2025, centre −1329,46) is hero tier.
**Acceptance.**
- [gpu] Two side-by-sides score ≥4.
**Priority** P2 · **Depends on** V-MAP-012

#### V-MAP-091 · Fraternity, sorority and cooperative houses
**Requirement.** Every chapter house and cooperative in the detailed area (Russell Street, Waldron Street, Northwestern Avenue, South Grant Street (`ctx-b-frat-grant`), Tower Acres (`dp-tower-acres`) and the west-campus Greek houses (`cov-west-greek`)) is medium tier or better, with real porches, columns, roof forms and lawns.
**Acceptance.**
- [cpu] A data check confirms every OSM building tagged as fraternity, sorority or cooperative in the detailed area is medium tier or above.
- [gpu] Five random chapter houses score ≥3.
**Priority** P2 · **Depends on** V-MAP-012

#### V-MAP-092 · Dining courts complete
**Requirement.** All five dining courts (Earhart, Ford, Hillenbrand, Wiley and Windsor) carry their real entrances, signage in the real sign style with stand-in names (see V-MAP-161) and outdoor seating, and their windows are lit through dinner hours.
**Acceptance.**
- [cpu] A data check confirms five dining-court entrances with sign objects.
- [gpu] An 18:00 shot of each dining court shows lit dining-room windows.
**Priority** P2 · **Depends on** V-MAP-078, V-MAP-079, V-MAP-080, V-MAP-083, V-MAP-084

### 3.8 Hero buildings: athletics, recreation and performance

The athletics hill rises north of campus: Ross-Ade Stadium's bowl and West Tower, Mackey Arena's domed roof, Lambert Fieldhouse, and the Boilermaker statue raising his hammer. West of them the CoRec, the aquatic center and the long run of fields (track, baseball, softball, soccer, tennis, the band's practice field) fill the land toward the Slayter Hill amphitheatre, where, in Free Roam, civilian students sit on the grass in summer and sled in winter.

#### V-MAP-093 · Ross-Ade Stadium
**Requirement.** Ross-Ade Stadium (`ross-ade`, centre −368,−793) is hero tier with the full seating bowl, the 2003 West Tower with its press and suite levels, the 2023 south end zone and video board, the east light rack, the field with the midfield P and end-zone lettering showing stand-in names from `data/names.json`, the tunnels, gates and concourses, all walkable.
**Acceptance.**
- [gpu] Side-by-sides from the field, the upper west stands, the south end zone and the exterior gate plaza score ≥4.5.
- [cpu] Every stand section is reachable in the nav graph from a gate.
**Priority** P0 · **Depends on** V-MAP-012

#### V-MAP-094 · Mackey Arena
**Requirement.** Mackey Arena (`mackey`, 1967 with 2011 renovation and east wing, centre −178,−671) is hero tier with its domed roof, the walk-in concourse, the sunken Keady Court seating bowl, and Holloway Gymnasium in the north wing.
**Acceptance.**
- [gpu] Side-by-sides of the exterior from the east wing plaza, the concourse and the bowl from courtside score ≥4.5.
**Priority** P0 · **Depends on** V-MAP-012

#### V-MAP-095 · Lambert Fieldhouse
**Requirement.** Lambert Fieldhouse and Gymnasium (`lambert`, 1937, centre −156,−544) is hero tier.
**Acceptance.**
- [gpu] Two side-by-sides score ≥4.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-096 · Football Performance Complex
**Requirement.** The Mollenkopf Athletic Center and the Kozuch Football Performance Complex (`kozuch`, centre −230,−930) are hero tier, with the indoor practice field's long roof and the outdoor practice fields.
**Acceptance.**
- [gpu] Side-by-sides of the complex front and the practice fields from the 400 m pose `fpc-far` score ≥4.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-097 · Brees Student-Athlete Academic Center
**Requirement.** The Drew and Brittany Brees Student-Athlete Academic Center (`brees`) is hero tier, built and scored against its own reference photographs.
**Acceptance.**
- [cpu] `reference/alt/brees/` holds at least 12 posed photographs.
- [gpu] Two side-by-sides score ≥4.
**Priority** P2 · **Depends on** V-MAP-013

#### V-MAP-098 · Córdova Recreational Sports Center
**Requirement.** The France A. Córdova Recreational Sports Center (`cordova`, 1957 Co-Rec with 2012 expansion, centre −712,−131) is hero tier with its glazed expansion and entrances.
**Acceptance.**
- [gpu] Side-by-sides of the main entrance and the glazed north front score ≥4.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-099 · Aquatic Center and TREC
**Requirement.** The Morgan J. Burke Boilermaker Aquatic Center (`aquatic`, 2001, centre −778,−92) and the Turf Recreation Exercise Center (`trec`, 2012, centre −864,−136) are hero tier, with the aquatic center's roof seated on its walls.
**Acceptance.**
- [gpu] Two side-by-sides per building score ≥4.
- [cpu] The collision audit reports no floating roof on `aquatic`.
**Priority** P1 · **Depends on** V-MAP-012, V-MAP-029

#### V-MAP-100 · Rankin Track and Field
**Requirement.** Rankin Track and Field (`rankin`, centre −730,−346) has its 9-lane 400 m oval, field-event areas, stands and press box.
**Acceptance.**
- [cpu] A data check confirms the track's inner lane measures 400 m ±1 m and it has 9 lanes.
- [gpu] One side-by-side from the stands scores ≥4.
**Priority** P2 · **Depends on** V-MAP-012

#### V-MAP-101 · Alexander Field and Bittinger Stadium
**Requirement.** Ross Alexander Field (`alexander-field`, baseball, 2013, centre −2308,−1155 in the northwest athletic complex) and Marvin L. Bittinger Stadium (`bittinger`, softball, 2013) are hero tier with grandstands, dugouts, scoreboards, fences, foul poles and lights.
**Acceptance.**
- [gpu] Side-by-sides from behind home plate at each park score ≥4.
**Priority** P2 · **Depends on** V-MAP-012

#### V-MAP-102 · Folk Field and Schwartz Tennis Center
**Requirement.** Loren and Donna Folk Field (`folk-field`, soccer, with its team building, press box and grandstand) and the Dennis J. and Mary Lou Schwartz Tennis Center (`schwartz-tennis`, 2006, 6 indoor and 12 outdoor courts) are hero tier.
**Acceptance.**
- [cpu] A data check confirms 12 outdoor tennis courts with regulation markings at Schwartz.
- [gpu] One side-by-side per venue scores ≥4.
**Priority** P2 · **Depends on** V-MAP-012

#### V-MAP-103 · Hull Marching Band Complex
**Requirement.** The Bob and Trudy Hull "All-American" Marching Band Complex (`hull-band`, 2021, centre −915,−95) with Hull Field, the band's striped asphalt practice field, and the neighbouring RecWell outdoor tennis courts is hero tier.
**Acceptance.**
- [gpu] Two side-by-sides score ≥4.
**Priority** P2 · **Depends on** V-MAP-012

#### V-MAP-104 · Slayter Center and Slayter Hill
**Requirement.** The Slayter Center of Performing Arts (`slayter`, 1965, centre −721,−510) is hero tier with its stage and canopy structure, and Slayter Hill (around −760,−550) has its real grass slope facing the stage, steep enough to sled down in snow.
**Acceptance.**
- [gpu] Side-by-sides of the stage from the hill top and of the canopy from the side score ≥4.5.
- [cpu] The terrain slope on the hill face between stage and crest matches the 3DEP slope within 2°.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-105 · Golf clubhouse
**Requirement.** The Pete Dye Clubhouse at the Birck Boilermaker Golf Complex is hero tier with its entrance, terrace and practice green (the courses themselves are in §3.18).
**Acceptance.**
- [gpu] Two side-by-sides score ≥4.
**Priority** P2 · **Depends on** V-MAP-012

#### V-MAP-106 · Intramural fields and outdoor courts
**Requirement.** Every intramural field, softball diamond, sand volleyball court, basketball court and tennis court in the detailed area (all 66 field areas in the zone) has its real surface, line markings, goals, backstops, nets and fencing.
**Acceptance.**
- [cpu] A data check confirms each `fields` entry in the zone has a surface type, markings and at least one equipment object where OSM `sport=*` implies one.
- [gpu] Shots of the intramural fields west of the CoRec match an aerial image.
**Priority** P2 · **Depends on** V-MAP-003
### 3.9 Research campus, utilities and parking structures

West and northwest of the core the campus turns into research parks and working infrastructure: the silver rainscreen of Birck, the Discovery Park apartments and labs, chiller plants with steaming cooling towers, the Wade Utility Plant's stacks on the skyline, water towers, and the concrete parking garages that players can climb level by level for a sniper's view.

#### V-MAP-107 · Birck Nanotechnology Center
**Requirement.** The Birck Nanotechnology Center (`birck`, 2005) is hero tier with its silver aluminium rainscreen and strong panel joints, entrances and the Discovery Park plaza it faces.
**Acceptance.**
- [gpu] Two side-by-sides score ≥4.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-108 · Discovery Park district
**Requirement.** Discovery Park (`dp-park`, `dp-research`) has every building at medium tier or better, including the Burton D. Morgan Center for Entrepreneurship, Bindley Bioscience Center, Mann Hall, the Continuum and Aspire apartments, and the district's courtyards, garages and paths.
**Acceptance.**
- [cpu] A data check confirms no Discovery Park building is low tier.
- [gpu] A 400 m view of Discovery Park scores ≥3 and three street-level shots score ≥3.
**Priority** P2 · **Depends on** V-MAP-012

#### V-MAP-109 · West research area
**Requirement.** The west research area (`dp-west`), including the National Soil Erosion Research Laboratory, Flex Lab and the agricultural research buildings along the western roads, is medium tier or better, with research plots and equipment yards around them.
**Acceptance.**
- [gpu] Three street-level shots score ≥3.
**Priority** P2 · **Depends on** V-MAP-012

#### V-MAP-110 · Wade Utility Plant
**Requirement.** The Wade Utility Plant is hero tier with its boiler house, coal and equipment yards, and its smokestacks at their LiDAR height, visible on the skyline from Memorial Mall and the airport.
**Acceptance.**
- [cpu] Stack heights match LiDAR within 0.5 m.
- [gpu] Two side-by-sides score ≥4 and the stacks appear on a skyline shot from the airport apron.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-111 · Chiller plants and utility buildings
**Requirement.** The Northwest Chiller Plant with its cooling towers (`dp-northwest`) and the other utility, steam and electrical buildings on campus are medium tier or better, and the cooling towers emit a visible plume in cold weather.
**Acceptance.**
- [gpu] A side-by-side of the Northwest Chiller Plant scores ≥3; a winter shot shows the plume.
**Priority** P2 · **Depends on** V-MAP-012

#### V-MAP-112 · Parking garages
**Requirement.** Every parking garage in the detailed area (including Grant Street, Northwestern Avenue, Harrison Street, McCutcheon Drive and University Street garages) is hero tier with every deck, ramp, stair tower, barrier and roof level walkable and drivable, and its real exterior screening and signage (stand-in names, see V-MAP-161).
**Acceptance.**
- [cpu] A data check lists every OSM `parking=multi-storey` in the detailed area and confirms each has deck floors at each level connected by ramps in the nav and road graphs.
- [gpu] One side-by-side per garage scores ≥4.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-113 · Police, fire and health buildings
**Requirement.** The Purdue University Police Department building with parked patrol cars (`props-police`, −72,255), the Purdue Fire Department station, the Purdue University Student Health Center and the Dauch Alumni Center (`ctx-b-dauch`, 403 W. Wood Street) are medium tier or better, with the police and fire stations at rubric 3.5 or better. Their architecture is exact, but their signs carry stand-in names from `data/names.json`, and the parked patrol cars wear the "Folk Police Department" livery.
**Acceptance.**
- [gpu] One side-by-side per building scores at or above its target.
- [cpu] A data check confirms the patrol-car livery text and the station sign text resolve to `data/names.json` entries ("Folk Police Department" for the police) and contain no real university name.
**Priority** P2 · **Depends on** V-MAP-012

#### V-MAP-114 · Towers, masts and stacks
**Requirement.** Every tall structure in the detailed area (water towers about 42 m, radio and telecom masts, chimneys up to about 55 m, and the Ross-Ade light rack) stands at its LiDAR height with its real form, lit aircraft-warning beacons at night where real ones exist.
**Acceptance.**
- [cpu] A data check lists every OSM `man_made=tower|mast|chimney|water_tower` in the detailed area and confirms a model within 2 m and height within 1 m of LiDAR.
- [gpu] A night shot from the airport shows red obstruction lights on the tall masts.
**Priority** P2 · **Depends on** V-MAP-022

#### V-MAP-115 · Construction sites
**Requirement.** Active construction sites (for example the old Chauncey Hill Mall lot, `ctx-construction`) appear as they do in recent photographs, with perimeter fencing, scaffolding, a tower crane, site trailers and excavation, all solid.
**Acceptance.**
- [gpu] A side-by-side of the Chauncey Hill site scores ≥3.
- [cpu] Every site fence and crane has colliders.
**Priority** P2 · **Depends on** V-MAP-012

### 3.10 The village and the riverfront

Off campus the college town is dense and alive: State Street (Mitch Daniels Boulevard on campus) is lined with student towers, restaurants and shops whose signs keep their real design but carry stand-in names; Chauncey Avenue climbs the hill to the Village; and the road drops to River Road, the Levee and Wabash Landing on the riverbank, where the pedestrian bridge crosses to Lafayette. Players fight down storefronts they recognise.

#### V-MAP-116 · State Street storefronts
**Requirement.** Every storefront along State Street, Chauncey Avenue, Northwestern Avenue and the Village (including Harry's Chocolate Shop and Von's) has its real shopfront layout, awnings and sign design from photographs (`dn-signage`), with each business name replaced by its stand-in from `data/names.json`, and interiors visible through the glass.
**Acceptance.**
- [cpu] A data check confirms every OSM `shop=*` or `amenity=restaurant|cafe|bar|fast_food` in the Village has a sign object whose text comes from the names table.
- [gpu] Five side-by-sides along State Street score ≥4.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-117 · Village student towers
**Requirement.** The Village student apartment buildings are hero tier: Rise on Chauncey (`ctx-b-rise`, 16 storeys), hub West Lafayette (`ctx-b-hub`), Campus Edge on Pierce (`ctx-b-campus-edge`, 10 storeys), Verve West Lafayette (`ctx-b-verve`), Crossing at Chauncey Hill (`ctx-b-crossing`), The Arches I and II (`ctx-b-arches`, `ctx-b-arches-2`), State Street Towers (`ctx-b-state-st-towers`), University Terrace (`ctx-b-univ-terrace`), Grant Street Station (`ctx-b-grant-st-station`) and the Chauncey Annex retail strip (`ctx-b-chauncey-annex`).
**Acceptance.**
- [gpu] One side-by-side per building scores ≥4 and a 400 m view of the Village skyline scores ≥3.5.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-118 · University Book Store
**Requirement.** The University Book Store (`world-book-store`, North Grant Street at West State Street) is hero tier with its storefront and signage (stand-in name, see V-MAP-161).
**Acceptance.**
- [gpu] Two side-by-sides score ≥4.
**Priority** P2 · **Depends on** V-MAP-012

#### V-MAP-119 · Triple XXX Family Restaurant
**Requirement.** The Triple XXX Family Restaurant drive-in on Chauncey Hill is hero tier with its root-beer barrel and drive-in canopy as in photographs, the barrel signage reading its stand-in name, Triple Z Family Diner.
**Acceptance.**
- [gpu] Two side-by-sides score ≥4.
**Priority** P2 · **Depends on** V-MAP-012

#### V-MAP-120 · Levee and Wabash Landing
**Requirement.** The Levee and Wabash Landing (`dn-cover-riverfront`) on the west bank have their hotel, shops, cinema, apartments, parking and the riverside promenade, and the Riverbend apartments (`ctx-b-riverbend`) and River Road blocks (`ctx-b-wood-river-apts`, `ctx-b-salisbury-apts`) are medium tier or better.
**Acceptance.**
- [gpu] Side-by-sides of Wabash Landing from the pedestrian bridge and from River Road score ≥3.5.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-121 · West Lafayette civic buildings
**Requirement.** West Lafayette City Hall, the West Lafayette Public Library, the West Lafayette Junior-Senior High School, the post office and the civic block around them (`dn-cover-civic`) are medium tier or better.
**Acceptance.**
- [gpu] One side-by-side per building scores ≥3.
**Priority** P2 · **Depends on** V-MAP-012

#### V-MAP-122 · Churches and faith centres
**Requirement.** St. Thomas Aquinas Catholic Center (`dn-cover-stthomas`), University Church (`world-univ-church`) and every other church and faith centre in the detailed area are medium tier or better, with steeples and towers at LiDAR height.
**Acceptance.**
- [cpu] A data check confirms every OSM `amenity=place_of_worship` in the detailed area is medium tier or above.
- [gpu] One side-by-side for St. Thomas Aquinas scores ≥3.5.
**Priority** P2 · **Depends on** V-MAP-012

#### V-MAP-123 · Chauncey and New Chauncey streetscape
**Requirement.** The Chauncey Hill and New Chauncey blocks (`dn-cover-statest`, `dn-cover-fringe`, `dn-cover-gateway`, `dn-cover-northapts`) have every house, apartment, alley, garage, fence and porch at medium or low tier, with a street-level shot on any block recognisable from photos.
**Acceptance.**
- [gpu] Five random street-level shots score ≥2.5.
**Priority** P2 · **Depends on** V-MAP-009

### 3.11 Purdue University Airport

At the southwest corner of the map a player can walk onto a working airfield: two runways with their markings and lights, the historic terminal and the new Amelia Earhart Terminal, the control tower, the big "P" hangar, the Niswonger aviation building with its rotating beacon, and rows of Purdue's training aircraft parked on the apron. At night the runway edge lights, approach lights and green-white beacon sweep the field.

#### V-MAP-124 · Airfield
**Requirement.** The KLAF airfield (`airport-field`) has runway 10/28 (6,600 × 150 ft, ILS and MALSR on runway 10) and runway 5/23 (4,225 × 100 ft, 300 ft displaced threshold on 23) with FAA markings, all taxiways with their 17 holding positions, aprons, taxiway and runway signs, PAPIs, a windsock, the fuel farm and the perimeter fence, at their surveyed positions.
**Acceptance.**
- [cpu] A data check confirms runway lengths and widths within 1 m, headings within 0.5°, 17 holding positions and the displaced threshold on 23.
- [gpu] Side-by-sides from the runway 10 threshold and of an aerial view score ≥4.
**Priority** P1 · **Depends on** V-MAP-007

#### V-MAP-125 · Airfield lighting
**Requirement.** At night the airfield shows all 315 runway, taxiway and approach lights, the MALSR approach sequence on runway 10, PAPIs, lit signs, and the rotating beacon on the Niswonger roof turning at 12 rpm with alternating green and white flashes.
**Acceptance.**
- [cpu] A unit test confirms the beacon period is 5.0 s ±0.1 s and 315 light objects exist.
- [gpu] A night shot from the tower cab matches a night reference photo at ≥3.5.
**Priority** P2 · **Depends on** V-MAP-124

#### V-MAP-126 · Terminals
**Requirement.** The historic terminal and hangar block (`airport-terminal`, TERM) and the Amelia Earhart Terminal (opened August 2025) are hero tier with landside entrances, parking, airside apron frontage and signage (stand-in names, see V-MAP-161).
**Acceptance.**
- [gpu] Side-by-sides of both terminals' landside and airside fronts score ≥4.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-127 · Control tower
**Requirement.** The air traffic control tower (`airport-tower`, white square precast shaft with its glazed cab) is hero tier and climbable to the cab, which overlooks the whole field.
**Acceptance.**
- [cpu] The cab floor is reachable in the nav graph from the tower base.
- [gpu] Two side-by-sides score ≥4.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-128 · Niswonger Aviation Technology Building
**Requirement.** The Niswonger Aviation Technology Building complex (`airport-niswonger`, with the 2009 addition) is hero tier, carrying the rotating airport beacon on its roof.
**Acceptance.**
- [gpu] Two side-by-sides score ≥4.
**Priority** P2 · **Depends on** V-MAP-012

#### V-MAP-129 · Hangars
**Requirement.** The hangar row (`airport-hangars`) is hero tier: Hangar 4 with its large "P" on the door, the SIML building, the T-hangar rows and the FBO hangar, with working hangar doors that open.
**Acceptance.**
- [gpu] Side-by-sides of Hangar 4, the T-hangars and the FBO hangar score ≥4; the SIML exterior is built from at least 3 sourced photographs and scores ≥3.5.
**Priority** P2 · **Depends on** V-MAP-012

#### V-MAP-130 · Parked aircraft
**Requirement.** At least 34 aircraft are parked on the aprons and in hangars (`airport-aircraft`): the university flight school's Piper Archer TX trainers in a livery carrying the Folk University stand-in name, other single- and twin-engine general aviation aircraft, business jets and a regional jet at the terminal, each a solid object (flyable aircraft are specified in §10 vehicles).
**Acceptance.**
- [cpu] A data check counts ≥34 aircraft placements, each with a collider and on apron or hangar floor, and every livery text string resolves to a `data/names.json` entry.
- [gpu] A side-by-side of the main apron scores ≥4.
**Priority** P2 · **Depends on** V-MAP-124
### 3.12 Landmarks, monuments and their sounds

Purdue's landmarks are the places players meet, fight over and use to find their way. The Bell Tower's chimes carry across campus every quarter hour; the Engineering Fountain's jets splash on warm days and fall silent and drained in winter; the Boilermaker raises his hammer above the stadium plaza; a young Neil Armstrong sits outside the hall that bears his name. Landmarks take scars in a fight but are always standing at the start of the next match.

#### V-MAP-131 · Bell Tower chimes
**Requirement.** The Bell Tower chimes on game time with Westminster quarters and the hour strike only: the Westminster quarter phrase at :15, :30 and :45, and the full phrase followed by one strike per hour (12-hour count) on the hour, using recorded bell sounds (the real Bell Tower where a free recording exists). It plays no school song and no other melody. The sound is spatialised from the belfry, audible to at least 600 m with distance falloff and building occlusion (see §13 audio).
**Acceptance.**
- [cpu] A unit test advances the game clock through 24 hours and asserts exactly 96 chime events with the correct phrase type and hour-strike counts, and that the Bell Tower audio set contains only the Westminster quarter phrases and the single hour strike.
- [human] Owners confirm the chimes are audible and recognisable from Memorial Mall, the PMU front and Slayter Hill.
**Priority** P1 · **Depends on** V-MAP-031

#### V-MAP-132 · Engineering Fountain
**Requirement.** The Engineering Fountain (`engineering-fountain`, the Class of 1939 Water Sculpture, 1989, 11.6 m (38 ft) sculpture, centre 23.73,−151.06) runs animated water jets and sheets into its basin with splashing sound from spring to autumn and stands drained and silent in winter; players can wade into the basin and get wet (see §6 weather).
**Acceptance.**
- [cpu] A unit test confirms the fountain state is `running` for seasons spring, summer and autumn and `drained` for winter, and the sculpture top is 11.6 m ±0.2 m above the basin rim.
- [gpu] Side-by-sides of the running fountain from the Purdue Mall and from the Hovde steps score ≥4.5.
**Priority** P0 · **Depends on** V-MAP-012

#### V-MAP-133 · Loeb Fountain
**Requirement.** Loeb Fountain and its plaza in Founders Park (`loeb-fountain`) run animated jets with sound in the warm seasons and are drained in winter, with the surrounding benches, planting and paving.
**Acceptance.**
- [gpu] A side-by-side from the viewpoint at (−150,253) scores ≥4.
- [cpu] The same seasonal running/drained test as V-MAP-132 passes for `loeb-fountain`.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-134 · Unfinished Block P
**Requirement.** The Unfinished Block P sculpture (a figure chiselling a block P out of stone, on the Purdue Mall) stands at its surveyed position at true size, as a solid landmark.
**Acceptance.**
- [cpu] A data check confirms the sculpture object exists within 1 m of its OSM artwork node and has a collider.
- [gpu] Three side-by-sides score ≥4.5.
**Priority** P0 · **Depends on** V-MAP-012

#### V-MAP-135 · The Boilermaker statue
**Requirement.** "The Boilermaker" (`props-statue`, 2005, an 18 ft (5.5 m) bronze blacksmith in a hard hat hammering a plate on an anvil, on a black polished base) stands on terrain at (−257,−818) near Ross-Ade Stadium.
**Acceptance.**
- [cpu] A node check confirms the statue is 5.5 m ±0.2 m tall above its base and its base meets the terrain within 5 cm.
- [gpu] Two side-by-sides score ≥4.5.
**Priority** P1 · **Depends on** V-MAP-012

#### V-MAP-136 · Neil Armstrong statue
**Requirement.** The bronze statue of a young Neil Armstrong seated outside Armstrong Hall, with the moon-boot footprints set in the plaza, stands at its surveyed position.
**Acceptance.**
- [gpu] Two side-by-sides score ≥4.5.
**Priority** P1 · **Depends on** V-MAP-051

#### V-MAP-137 · Amelia Earhart statue
**Requirement.** The Amelia Earhart statue and its plaza stand in front of Earhart Hall at their surveyed position.
**Acceptance.**
- [gpu] Two side-by-sides score ≥4.
**Priority** P2 · **Depends on** V-MAP-083

#### V-MAP-138 · World's Largest Drum
**Requirement.** The Purdue "World's Largest Drum" (`props-drum`, −402,5) stands on its carriage on the plaza north of Hagle Hall at true size, with the drum head graphics from photographs, any lettering replaced by stand-in names (see V-MAP-161).
**Acceptance.**
- [gpu] Two side-by-sides score ≥4.
**Priority** P2 · **Depends on** V-MAP-061

#### V-MAP-139 · John Purdue's grave
**Requirement.** John Purdue's grave on Memorial Mall in front of University Hall has its headstone, low enclosure and plaque at the surveyed position, with the inscriptions using the stand-in "Founder's Grave (John Folk)" from `data/names.json`.
**Acceptance.**
- [gpu] A side-by-side with University Hall behind scores ≥4.
**Priority** P1 · **Depends on** V-MAP-035

#### V-MAP-140 · Public art inventory
**Requirement.** Every artwork, memorial and monument in the detailed area (every OSM `tourism=artwork` and `historic=memorial` node, plus the Tired Boy bronze at Windsor Circle, the Gateway to the Future arch, the Bell Tower time-capsule plaque and class-gift markers) is modelled from photographs at its position, with any inscription that names the university or a real person rendered with stand-in names (see V-MAP-161).
**Acceptance.**
- [cpu] A data check matches every OSM artwork and memorial node in the detailed area to a model within 2 m; the unmatched list is empty.
**Priority** P2 · **Depends on** V-MAP-012

#### V-MAP-141 · Landmark damage and reset
**Requirement.** Every landmark in this subsection takes visible, persistent-for-the-match damage (bullet marks, scorch, chipped stone, broken glass, a disabled fountain jet) but never collapses or disappears, and is fully restored at the start of each match (see §5 destruction).
**Acceptance.**
- [cpu] A sim test applies maximum explosive damage to each landmark and asserts its collider footprint and height are unchanged and its damage state is cleared on match reset.
**Priority** P1 · **Depends on** V-MAP-028

#### V-MAP-142 · Landmark registry
**Requirement.** The zone's `landmarks` block lists every landmark and hero building in this section with its stand-in display name and callout code from `data/names.json`, position and approach point, and the minimap, compass, fast travel and bot callouts use this registry (see §12 UI).
**Acceptance.**
- [cpu] A node check confirms the registry contains every hotspot id named in §3.4–§3.12, each approach point is on nav, and each display name resolves to a `data/names.json` entry.
**Priority** P0 · **Depends on** V-MAP-021

### 3.13 Streets, roads, paths, parking and rail

The streets are the real streets, at their real widths, crowned, curbed and marked: the traffic lights on State Street cycle, the crosswalks are where students cross in real life, cars sit in the striped stalls of every lot, and in Free Roam the buses, in their fictional transit livery, stop at the real shelters. Footpaths follow the routes students actually walk, including the worn shortcuts across the lawns. A player who drives from the Union to the airport takes the same turns they would in real life.

#### V-MAP-143 · Complete street network
**Requirement.** Every OSM highway in the detailed area is present at its OSM width and lane count with crowned asphalt, 15 cm curbs and gutters on streets of 40 mph or less, and sidewalks where they exist, including State Street (Mitch Daniels Boulevard on campus), Northwestern Avenue, Stadium Avenue, Third Street, Grant Street, University Street, Russell Street, Martin Jischke Drive, Harrison Street, McCormick Road, Cherry Lane, Williams Street, Wood Street, River Road, Salisbury Street, Chauncey Avenue, Tower Drive, Beering Drive, Wooden Drive, Sheetz Street, Marsteller Street, Airport Road, US-231 and US-52 (Sagamore Parkway).
**Acceptance.**
- [cpu] A node check confirms every OSM highway segment in the detailed area has road geometry whose centreline is within 0.5 m and width within 0.3 m of OSM.
- [gpu] Five street-level side-by-sides score ≥4.
**Priority** P0 · **Depends on** V-MAP-003

#### V-MAP-144 · Road markings
**Requirement.** Roads carry their real markings: double-yellow centrelines, dashed white lane lines, edge lines, stop bars at all 70 signalised junctions and at stop signs, zebra and ladder crosswalks wherever OSM `crossing:markings` says so, 73 turn arrows, bike-lane symbols, and parking-lane lines, with wear and patching.
**Acceptance.**
- [cpu] A data check counts stop bars ≥70, turn arrows ≥73 and one crosswalk per marked OSM crossing.
- [gpu] An aerial shot over the State Street and Grant Street junction matches aerial imagery.
**Priority** P1 · **Depends on** V-MAP-143

#### V-MAP-145 · Working traffic signals
**Requirement.** All 160 signal mast arms run real phase cycles (green, amber, red, with pedestrian walk/don't-walk heads and countdowns where real ones exist), synchronised between clients and obeyed by AI drivers: civilian traffic in Free Roam and bot-driven vehicles in every mode (see §9 and §10). Combat modes have no civilian traffic, and the signals cycle all the same.
**Acceptance.**
- [cpu] A unit test confirms each signalised junction has conflict-free phases and that two clients given the same server time show the same phase.
**Priority** P1 · **Depends on** V-MAP-143

#### V-MAP-146 · Junctions, roundabouts and interchanges
**Requirement.** Every junction, roundabout and interchange is modelled from OSM, including the US-231 interchanges and grade separations, the roundabouts on campus and in the Village, slip lanes, medians and turn bays.
**Acceptance.**
- [cpu] A road-graph check confirms every OSM roundabout is a closed loop and every interchange ramp connects to its parent roads.
**Priority** P1 · **Depends on** V-MAP-143

#### V-MAP-147 · Footpaths and desire lines
**Requirement.** All 7,313 path segments are present as paved walks with scored joints (1.5 m panels), brick or stone paving where real, steps and ramps at slope changes, and worn dirt desire lines across lawns where aerial imagery shows them.
**Acceptance.**
- [cpu] A node check confirms every OSM footway, path and steps way in the detailed area has geometry within 0.5 m, and every steps way has modelled steps.
- [gpu] An aerial shot of Memorial Mall matches the desire lines visible in imagery.
**Priority** P0 · **Depends on** V-MAP-003

#### V-MAP-148 · Cycleways and bike lanes
**Requirement.** Every cycleway and painted bike lane is present, including the Wooden Drive cycleway climbing 2.6 m to 14.4 m and the trails along the river and to the Celery Bog, with real surfaces and markings.
**Acceptance.**
- [cpu] A node check confirms every OSM cycleway and `cycleway=lane` tag has geometry.
**Priority** P2 · **Depends on** V-MAP-143

#### V-MAP-149 · Bridges and overpasses
**Requirement.** Every road, rail and foot bridge in the map, including every Wabash crossing and the John T. Myers Pedestrian Bridge, has a walkable and drivable deck (Wabash crossings up to the mid-river play bound, see V-MAP-006), parapets or railings, and piers at their real spacing (about every 24 m), with the river and roads passing beneath.
**Acceptance.**
- [cpu] A sim test walks and drives across every bridge and asserts the player stays on the deck surface and the nav graph includes each deck.
- [gpu] A side-by-side of the Myers bridge scores ≥4.
**Priority** P0 · **Depends on** V-MAP-143

#### V-MAP-150 · Surface parking lots
**Requirement.** Every surface parking lot is present with 2.75 × 5.4 m striped stalls in the real layout, accessible stalls and signs, permit-zone signs, lot lights, curb stops and pay stations, and is populated with parked cars by time of day (see §10 vehicles).
**Acceptance.**
- [cpu] A data check confirms every OSM `amenity=parking` surface lot has stall markings and its stall count is within 10% of the count measured on aerial imagery.
- [gpu] An aerial shot of the lots around Ross-Ade matches imagery.
**Priority** P1 · **Depends on** V-MAP-143

#### V-MAP-151 · Driveways, alleys and aprons
**Requirement.** Every driveway, service road, loading dock and alley has its curb cut, apron and surface, so cars and players move from street to driveway without bumps or gaps.
**Acceptance.**
- [cpu] A node check confirms every OSM `service=*` way joins its street with a curb-cut apron and no vertical step over 3 cm.
**Priority** P2 · **Depends on** V-MAP-143

#### V-MAP-152 · Street utilities
**Requirement.** Streets and walks carry manholes, curb inlets, utility vaults, steam-tunnel grates that vent visible steam in cold weather, fire hydrants and utility poles with wires in the neighbourhoods where real ones exist.
**Acceptance.**
- [cpu] A data check confirms at least one inlet per 60 m of curbed street and a hydrant at every OSM `emergency=fire_hydrant` node.
- [gpu] A winter shot on Memorial Mall shows steam from a tunnel grate.
**Priority** P2 · **Depends on** V-MAP-143

#### V-MAP-153 · Rail lines
**Requirement.** Every rail line in the map (49 rail segments in the zone) has ballast, ties and rails, and every grade crossing has crossbucks, gates and flashing signals.
**Acceptance.**
- [cpu] A data check confirms every OSM railway segment has track geometry and every `railway=level_crossing` node has a crossing assembly.
**Priority** P2 · **Depends on** V-MAP-003

#### V-MAP-154 · Bus routes and stops
**Requirement.** Every bus stop in the detailed area stands at the real CityBus stop position with its sign, route numbers and shelter where one exists (for example the Beering stop at −218,182). Stop signs and buses carry the fictional "Folktown Transit" name and livery recorded in `data/names.json`, never the real operator's name. The stops define the routes the buses drive in Free Roam, the only mode with civilian traffic (see §10 vehicles).
**Acceptance.**
- [cpu] A data check matches every OSM `highway=bus_stop` in the detailed area to a stop object within 3 m, and confirms every stop-sign and bus-livery text resolves to a `data/names.json` entry and none contains "CityBus".
**Priority** P2 · **Depends on** V-MAP-143

#### V-MAP-155 · Road and path surfaces
**Requirement.** Road and walk surfaces follow OSM `surface` tags and photographs: asphalt with patching and cracks, concrete panels, brick paving, limestone pavers, gravel, packed earth and boardwalk, each with its own texture and footstep sound class.
**Acceptance.**
- [cpu] A data check confirms every road and path has a surface class mapped to a texture and a footstep sound.
**Priority** P2 · **Depends on** V-MAP-143

### 3.14 Street furniture and signage

The campus is furnished: acorn lamps along the malls, cobra-heads over the streets, blue-light emergency phones, benches, racks crammed with bikes, bins, hydrants, planters and bollards. Every building has its stand-in name on a sign in the real style, every street corner has its blade, and players can read their way around campus.

#### V-MAP-156 · Street lighting
**Requirement.** At least 1,765 acorn lamps and 3,405 cobra-head lights (5,312 lamp heads) stand at their surveyed positions, switch on at dusk with warm 3,500 K light and pools on the ground, and are breakable (see §5 destruction).
**Acceptance.**
- [cpu] A data check confirms ≥5,312 lamp heads and every OSM `highway=street_lamp` node within 2 m of a lamp.
- [gpu] A dusk shot along Memorial Mall shows lit acorn lamps with ground pools.
**Priority** P1 · **Depends on** V-MAP-143

#### V-MAP-157 · Signals and traffic signs
**Requirement.** All 160 signal mast arms, 108 stop signs with street-name blades, and every speed-limit, one-way, no-parking, yield, school-zone, route-shield (US-231, US-52, IN-26) and guide sign in OSM or photographs stand at their positions with legible faces.
**Acceptance.**
- [cpu] A data check confirms every OSM `traffic_signals`, `stop` and `traffic_sign` node has a sign object within 2 m.
**Priority** P1 · **Depends on** V-MAP-143

#### V-MAP-158 · Campus furniture
**Requirement.** Benches, picnic tables, trash and recycling bins, bike racks and bike repair stations, blue-light emergency phones, planters, bollards, newspaper boxes, drinking fountains, flagpoles and bus shelters are placed as in photographs and OSM, with at least one bike rack per residence hall and academic building entrance.
**Acceptance.**
- [cpu] A data check confirms every OSM node of these types in the detailed area has an object within 2 m.
- [gpu] Shots of the Bell Tower plaza, PMU front and WALC plaza match photographs at ≥4.
**Priority** P0 · **Depends on** V-MAP-003

#### V-MAP-159 · Solid furniture
**Requirement.** Every furniture object taller than 0.3 m, including thin posts, sign poles, lamp posts and bollards, collides with players, bots, vehicles and bullets.
**Acceptance.**
- [cpu] `tools/collision-audit/audit.mjs` reports zero furniture objects above 0.3 m without colliders.
**Priority** P0 · **Depends on** V-MAP-158

#### V-MAP-160 · Fences, walls, hedges and railings
**Requirement.** Every fence, wall, hedge, guard rail and railing (at least 92 fences, 17 hedges and 19 walls from the landscape data, plus stair and bridge railings) is present with its real material and height and is solid; low walls are vaultable (see §7 movement).
**Acceptance.**
- [cpu] A data check confirms each OSM `barrier=fence|wall|hedge|guard_rail` way has geometry and a collider.
**Priority** P1 · **Depends on** V-MAP-003

#### V-MAP-161 · Building name signs and in-world names
**Requirement.** Every hero and medium building carries its name where the real one does (limestone monument signs, engraved lintels, wall letters), legible from 10 m. Everywhere a player reads text (building signs, plaques, storefronts, banners, wayfinding, map, minimap and compass labels, fast-travel and landmark names, bot names, and bus and police liveries) the text is the stand-in from `data/names.json` (for example "Rosswood Stadium" for Ross-Ade Stadium and "Folk Police Department" for the police), while the architecture, sign placement, materials and lettering style stay exactly as in photographs. Streets and natural geography show the names `data/names.json` gives them.
**Acceptance.**
- [cpu] A data check confirms every hero and medium building has a sign object whose text comes from the names table.
- [cpu] A scan of every in-world and map-label text string finds none of the real names banned by `docs/names.md` ("Purdue", "Boilermaker", "West Lafayette", real donor and person names, real business names).
**Priority** P1 · **Depends on** V-MAP-024

#### V-MAP-162 · Wayfinding
**Requirement.** Campus map kiosks, directional fingerposts, building-code plaques, parking-lot and garage signs, and accessible-route signs stand where real ones do, with content that matches the map and labels from `data/names.json`.
**Acceptance.**
- [cpu] A data check confirms each kiosk's displayed map is rendered from the same zone data.
**Priority** P2 · **Depends on** V-MAP-161

#### V-MAP-163 · Street-name blades
**Requirement.** Every street corner with a real street sign carries street-name blades with the name `data/names.json` gives each street (at least the 88 names in the sign atlas, rendered in one draw call).
**Acceptance.**
- [cpu] A data check confirms every signalised and stop-controlled junction has blades naming each intersecting OSM street, with the text taken from `data/names.json`.
**Priority** P2 · **Depends on** V-MAP-157

#### V-MAP-164 · Banners and flags
**Requirement.** Lamp-post banners in black and old gold with Folk University stand-in names (see V-MAP-161) line the malls and Stadium Avenue, and flags fly from every real flagpole (from photographs and OSM `man_made=flagpole`), moving with the wind direction and strength of the current weather (see §6 weather).
**Acceptance.**
- [cpu] A unit test confirms flag and banner sway direction follows the weather wind vector.
**Priority** P2 · **Depends on** V-MAP-156
### 3.15 Terrain

Campus is not flat, and players feel it: the climb up Beering Drive to the Tower Drive crest, the long rise of Stadium Avenue from Mackey to Slayter, the bowl of Slayter Hill, the bluff that drops from Chauncey Hill to the Levee, and the ravines of Happy Hollow. Roads run smoothly over the ground, buildings step into slopes as they do in reality, and the high ground gives the sightlines a player expects.

#### V-TER-001 · Survey terrain
**Requirement.** Terrain comes from USGS 3DEP bare-earth elevation fetched at 1 m and baked to a 2 m grid across the detailed area and lobes, a 12 m grid across the ring, and a 60 m blend between them, referenced to a datum of 189.95 m.
**Acceptance.**
- [cpu] A node check samples 500 random points in the detailed area and confirms baked heights match 3DEP within 0.25 m (at true vertical scale).
- [cpu] `tools/terrain-pack.mjs` output covers the detailed area, lobes and ring with no missing tiles.
**Priority** P0 · **Depends on** none

#### V-TER-002 · Vertical scale
**Requirement.** Terrain relief is shown with a vertical exaggeration of 2.0 about the 189.95 m datum, applied identically to terrain, roads, buildings' ground contact, props, water and nav. Online play always uses the value the server reports; the `?vex` URL parameter is honoured only in single-player and debug builds and is ignored in online matches.
**Acceptance.**
- [cpu] A unit test confirms Beering Drive rises 24 m ±2 m (12 m true × 2.0) from Stadium Avenue to the Tower Drive crest.
- [cpu] A test joins an online match with `?vex=1.0` in the URL and confirms the client's ground heights equal the server's 2.0 collision heights within 2 cm, while single-player with `?vex=1.0` produces true-scale heights.
- [human] Owners compare the poses `cmp-stadium-low`, `cmp-slayter-below`, `cmp-hill-air` and `cmp-towerdr-down` against photographs and confirm the hills read as on campus.
**Priority** P0 · **Depends on** V-TER-001

#### V-TER-003 · One terrain for everyone
**Requirement.** The client renderer, the server simulation, the collision bake, the nav mesh and single-player all use the same baked terrain and vertical scale; in online play no client setting, including `?vex`, changes ground height.
**Acceptance.**
- [cpu] A test samples 1,000 points and confirms client terrain height, server collision height and nav height agree within 2 cm.
**Priority** P0 · **Depends on** V-TER-002

#### V-TER-004 · Named slopes
**Requirement.** The landmark slopes match survey: Beering Drive's 12 m (true) rise from Stadium Avenue to Tower Drive, Stadium Avenue's 14 m (true) rise from the Mackey low point to Slayter, the Wooden Drive cycleway from 2.6 m to 14.4 m with its steepest stretch near 11% between z −726 and −765, Slayter Hill's bowl, the Hilltop rise, the Chauncey Hill bluff down to the Levee and River Road, and the Happy Hollow ravine.
**Acceptance.**
- [cpu] A node check measures each named profile on the baked terrain and confirms true-scale rise within 0.5 m and peak grade within 1%.
**Priority** P1 · **Depends on** V-TER-001

#### V-TER-005 · Graded roads
**Requirement.** Roads and paths are graded smoothly along their length (Gaussian smoothing over 7–12 m, clamped to ±1.2 m from bare earth), level across their width apart from the crown, and meet the terrain at their edges with no step over 3 cm.
**Acceptance.**
- [cpu] A node check walks every road centreline at 1 m steps and confirms no grade change over 2% per metre and no edge step over 3 cm.
**Priority** P1 · **Depends on** V-TER-001

#### V-TER-006 · Ground materials
**Requirement.** The ground is painted by land use: mowed lawn with mowing bands that fade on slopes steeper than about 12°, rough grass, mulch beds, bare dirt, gravel, athletic turf, farmland, marsh and forest floor with leaf litter, each from photographed textures; grass blades never draw through paving, plazas or building floors.
**Acceptance.**
- [cpu] A data check confirms every landuse polygon maps to a ground material.
- [gpu] Shots of the Bell Tower plaza, WALC plaza and Memorial Mall show no grass blades on paving.
**Priority** P1 · **Depends on** V-TER-001

#### V-TER-007 · Near-ground detail
**Requirement.** Within 40 m of the camera lawns and fields show individual grass blades, clover and dandelions in season, and forest floors show leaf litter, twigs and low plants, fading smoothly to texture beyond.
**Acceptance.**
- [gpu] A low-angle shot on Memorial Mall scores ≥4 against a same-pose photograph.
- [perf] Ground-detail rendering costs ≤2 ms per frame on the M1 at the Memorial Mall pose.
**Priority** P2 · **Depends on** V-TER-006

#### V-TER-008 · Seamless terrain
**Requirement.** There are no holes, cracks or visible seams between terrain tiles, between the fine grid and the ring, or between terrain and roads, plazas and building pads, at any distance.
**Acceptance.**
- [cpu] A node check confirms adjacent tile edges match within 1 cm.
- [gpu] Orbit captures at the 400 m poses show no sky visible through the ground.
**Priority** P0 · **Depends on** V-TER-001

#### V-TER-009 · Walkable slopes
**Requirement.** Players walk up slopes to 35°, slide on steeper ground, and meet retaining walls and steps wherever real ones are; no natural slope in the detailed area traps a player or bot.
**Acceptance.**
- [cpu] A sim test drops a bot at 2,000 random outdoor points and confirms each can path back to the Bell Tower plaza.
**Priority** P1 · **Depends on** V-TER-003

#### V-TER-010 · Below-grade cut-outs
**Requirement.** Terrain opens where the campus goes below ground: the Hicks Undergraduate Library light-wells, sunken courtyards, loading docks, garage ramps, underpasses and basement stairs, with no terrain poking through floors.
**Acceptance.**
- [cpu] A node check confirms terrain height is below the floor at every point of each below-grade floor polygon.
- [gpu] Shots into the Hicks light-wells show no terrain intrusion.
**Priority** P1 · **Depends on** V-TER-001

#### V-TER-039 · Changing the vertical scale
**Requirement.** The vertical exaggeration is a single server-owned value. Changing it is a release: the terrain is re-baked, the collision bake (`tools/net/collision-bake.mjs`), the golden traces (`tools/net/golden-traces.mjs`) and the terrain pack (`tools/terrain-pack.mjs`) are rebuilt, and the server is redeployed; the integrator prepares the change and an owner deploys the server. The terrain pack, collision bake, golden traces and server config each record the exaggeration they were built with.
**Acceptance.**
- [cpu] A check reads the exaggeration recorded in the terrain pack, the collision bake, the golden traces and the server config and fails if they differ or are not 2.0.
- [cpu] `node tools/net/collision-bake.mjs --check` and `node tools/net/golden-traces.mjs campus --check` both report current after any change to the value.
**Priority** P1 · **Depends on** V-TER-002, V-TER-003

### 3.16 Vegetation and seasons

Campus trees are part of how players know where they are: the elm-lined walks of the malls, the blossoming pears of April, the red and orange maples of October, the bare branches and dark spruces of a snowy January. The season follows the calendar in West Lafayette, so a player logging in during finals week in December sees snow on the Bell Tower plaza, and one playing in late April sees the campus in blossom.

#### V-TER-011 · Tree inventory
**Requirement.** At least 65,515 trees stand in the map: every mapped OSM tree (at least 5,488), woods (about 27,900), park woods (about 5,652), understory (about 16,575), street trees at about 11 m spacing where real (about 6,174) and yard trees (about 3,350), each matching aerial canopy positions within 3 m for mapped trees.
**Acceptance.**
- [cpu] A data check counts trees by class in `ctx/veg.bin` and the zone props, and confirms each OSM `natural=tree` node has a tree within 1 m.
- [gpu] An aerial shot over the academic core matches the canopy in imagery.
**Priority** P0 · **Depends on** V-TER-001

#### V-TER-012 · Species
**Requirement.** Trees use at least 12 species models from free assets (including oak, sugar and red maple, honey locust, linden, ornamental pear, sycamore, elm, redbud, crabapple, white pine and Norway and blue spruce), with species assigned from Purdue's campus tree inventory where available and from photographs elsewhere.
**Acceptance.**
- [cpu] A data check confirms ≥12 species in use and that ≥80% of trees within the campus core have a species from the inventory.
**Priority** P1 · **Depends on** V-TER-011

#### V-TER-013 · Landmark trees
**Requirement.** Notable individual trees stand where they are with true size and form: the Diversity Tree sycamore outside CL50, the 121 labelled arboretum trees of Horticulture Park, and the large shade trees of Memorial Mall and the Purdue Mall.
**Acceptance.**
- [gpu] Side-by-sides of the Diversity Tree and two Memorial Mall shade trees score ≥4.
**Priority** P2 · **Depends on** V-TER-012

#### V-TER-014 · Tree LOD without popping
**Requirement.** Trees are full 3D to 60 m, cards to 150 m and GPU impostors beyond (in 1,024 m chunks), with transitions crossfaded so no tree visibly pops; impostors match the season's colours.
**Acceptance.**
- [gpu] A 30 s drive along State Street recorded at 60 fps shows no tree pop detected by frame differencing above threshold.
**Priority** P1 · **Depends on** V-TER-011

#### V-TER-015 · Solid trees
**Requirement.** Every tree trunk thicker than 10 cm is solid to players, bots, vehicles and bullets, and foliage hides players without blocking bullets.
**Acceptance.**
- [cpu] A data check confirms every tree in `ctx/veg.bin` and the zone props with trunk diameter over 10 cm has a collider in the collision bake.
**Priority** P0 · **Depends on** V-TER-011

#### V-TER-016 · Shrubs, hedges and beds
**Requirement.** Shrubs, foundation plantings, hedges and flower beds appear along buildings and paths as in photographs, with seasonal flowers (tulips in spring, annuals in summer, mums in autumn, bare mulch in winter).
**Acceptance.**
- [gpu] Shots of the PMU front, Hovde Hall lawn and Engineering Fountain beds in each season match photographs from that season at ≥3.5.
**Priority** P2 · **Depends on** V-TER-006

#### V-TER-017 · Season follows the calendar
**Requirement.** The season (winter, spring, summer, autumn, with transitional late-spring and late-autumn states) follows the real date in West Lafayette, and the current weather follows live West Lafayette weather from Open-Meteo, with a per-match override of both; competitive playlists can pin clear weather (see §6 weather).
**Acceptance.**
- [cpu] A unit test maps sample dates (15 Jan, 15 Apr, 15 Jul, 20 Oct) to winter, spring, summer and autumn, and confirms an override replaces them.
**Priority** P1 · **Depends on** V-TER-011

#### V-TER-018 · Spring
**Requirement.** In spring the ornamental pears flower white, the redbuds pink and the crabapples and magnolias in bloom, the canopy fills with fresh light green, and the lawns are bright and lush.
**Acceptance.**
- [gpu] A spring shot of a pear-lined walk matches an April reference photo at ≥3.5.
**Priority** P2 · **Depends on** V-TER-017

#### V-TER-019 · Summer
**Requirement.** In summer the canopy is full and dark green, lawns are green with dry patches in late summer, and crops stand tall in the fields.
**Acceptance.**
- [gpu] A summer shot of Memorial Mall matches a July reference photo at ≥3.5.
**Priority** P2 · **Depends on** V-TER-017

#### V-TER-020 · Autumn
**Requirement.** In autumn maples turn red and orange, honey locusts yellow and oaks brown on a staggered schedule, leaves fall and gather on lawns, paths and in gutters, and the canopy thins toward late autumn.
**Acceptance.**
- [gpu] An autumn shot of the Purdue Mall matches an October reference photo at ≥3.5.
- [cpu] A unit test confirms leaf cover decreases monotonically from early to late autumn.
**Priority** P1 · **Depends on** V-TER-017

#### V-TER-021 · Winter and snow cover
**Requirement.** In winter deciduous trees are bare, evergreens stay dark, lawns are dormant, and when snow falls it accumulates on ground, roofs, ledges, branches, cars and benches, takes footprints and tyre tracks, is cleared from main roads and walks after a storm, and melts back with thaws (see §6 weather).
**Acceptance.**
- [cpu] A unit test confirms snow depth rises during snowfall, falls during thaw, and is lower on cleared roads than on lawns.
- [gpu] A snow shot of the Bell Tower plaza matches a winter reference photo at ≥3.5.
**Priority** P1 · **Depends on** V-TER-017

#### V-TER-022 · Wind in vegetation
**Requirement.** Trees, shrubs, grass and crops sway with the current wind direction and strength, and leaves blow off trees in autumn wind.
**Acceptance.**
- [cpu] A unit test confirms vegetation sway amplitude scales with the weather wind speed and is zero in calm.
**Priority** P2 · **Depends on** V-TER-011

### 3.17 Water

Water is where it really is: the broad brown Wabash sliding past the Levee, the ponds in front of WALC and across campus, Todd's Creek running through Horticulture Park, the marsh of the Celery Bog, and the fountains on the malls. It reflects the sky, ripples in the rain, freezes in a hard winter and sounds like water.

#### V-TER-023 · Wabash River
**Requirement.** The Wabash River runs along the east edge of the map at its real channel, banks and islands, flowing southwest with a visible current, reflections and floating debris, its banks lined with riparian trees.
**Acceptance.**
- [cpu] A data check confirms the river surface covers the OSM riverbank polygon within 2 m and its flow vectors point downstream.
- [gpu] A side-by-side from the Myers bridge scores ≥4.
**Priority** P1 · **Depends on** V-TER-001

#### V-TER-024 · Ponds and basins
**Requirement.** Every pond, retention basin and marsh pool in the map (all 48 water areas in the zone, including the pond in front of WALC, the Celery Bog open water and the ponds of the golf complex) has a level water surface sitting in a carved bed with shoreline vegetation.
**Acceptance.**
- [cpu] A data check confirms each water area has a surface whose shoreline meets terrain within 5 cm and a bed below the surface.
**Priority** P1 · **Depends on** V-TER-001

#### V-TER-025 · Creeks and drains
**Requirement.** Every stream and ditch (79 waterways in the zone, including Todd's Creek and the Happy Hollow creek) flows in a carved bed with its real width, culverts under roads and small foot bridges where they exist.
**Acceptance.**
- [cpu] A data check confirms each OSM waterway has a channel cut into the terrain and a culvert or bridge at every road crossing.
**Priority** P2 · **Depends on** V-TER-001

#### V-TER-026 · Water appearance
**Requirement.** Water surfaces reflect sky and nearby buildings, show depth colour and ripples, ring with raindrop ripples in rain, and ponds freeze to walkable ice after sustained cold (see §6 weather).
**Acceptance.**
- [gpu] Shots of the WALC pond in clear weather, rain and a freeze match reference photos at ≥3.5.
- [cpu] A unit test confirms pond ice becomes walkable only after the configured freezing duration.
**Priority** P2 · **Depends on** V-TER-024

#### V-TER-027 · Puddles and wet ground
**Requirement.** After rain puddles collect in low spots on paths, lots and fields, paving darkens and reflects, and the ground dries over time (see §6 weather).
**Acceptance.**
- [gpu] A post-rain shot of a parking lot shows puddles in low spots matching the terrain.
**Priority** P2 · **Depends on** V-TER-006

#### V-TER-028 · Wading and swimming
**Requirement.** Every water body has real depth: players wade in water to 1.2 m deep (slowed), swim in deeper water, and vehicles stall in water deeper than their limit (see §7 movement and §10 vehicles).
**Acceptance.**
- [cpu] A sim test walks a player into the Wabash and the WALC pond and confirms wading and swimming states at the right depths.
**Priority** P2 · **Depends on** V-TER-023, V-TER-024

#### V-TER-029 · Water sound
**Requirement.** The river, creeks, fountains and lawn sprinklers are audible near them with recorded water sounds, and rain sounds change over water (see §13 audio).
**Acceptance.**
- [cpu] A data check confirms every water body and fountain has an audio emitter.
**Priority** P2 · **Depends on** V-TER-024

#### V-TER-030 · Lawn sprinklers
**Requirement.** On summer mornings the malls and athletic fields run sprinklers that throw water arcs and wet the ground around them.
**Acceptance.**
- [cpu] A unit test confirms sprinklers run only in summer between 05:00 and 08:00 game time.
**Priority** P2 · **Depends on** V-TER-019

### 3.18 Landscape: golf, farms, woods and parks

Beyond the buildings the land itself is varied: the two golf courses of the Birck Boilermaker Golf Complex rolling west of campus, research farms with corn and soybean rows that grow and fall through the year, the woods of the nature lobes, the arboretum of Horticulture Park, and the city parks and playgrounds along the edges.

#### V-TER-031 · Golf courses
**Requirement.** The Birck Boilermaker Golf Complex has both 18-hole courses (the Kampen Course and the Ackerman-Allen Course) with tees, fairways, rough, greens with flags, bunkers, water hazards, cart paths and the practice range, at their surveyed layout. In-game labels show the courses' stand-in names from `data/names.json`.
**Acceptance.**
- [cpu] A data check confirms every OSM `golf=*` feature in the complex has matching geometry, 36 holes have tee, fairway and green, and no map data or label uses the old name "Ackerman Hills".
- [gpu] An aerial shot of the complex matches imagery.
**Priority** P2 · **Depends on** V-TER-006

#### V-TER-032 · Farmland and research plots
**Requirement.** Farmland and agricultural research plots carry corn and soybean rows in their real field outlines that change with season: tilled bare soil in early spring, green rows in summer, tall golden corn and yellow soy in autumn, stubble and snow in winter.
**Acceptance.**
- [cpu] A unit test confirms crop growth stage by date for corn and soybeans.
- [gpu] Summer and autumn shots of the west farm fields match photographs at ≥3.
**Priority** P2 · **Depends on** V-TER-017

#### V-TER-033 · Woods
**Requirement.** The woods of the nature lobes and campus edges (including Stewart Woods and McCormick Woods) have dense mixed canopy, understory, forest floor litter, fallen logs and trails, with the woods' edges matching aerial imagery.
**Acceptance.**
- [gpu] A shot inside McCormick Woods matches a reference photo at ≥3.
**Priority** P2 · **Depends on** V-TER-011

#### V-TER-034 · Horticulture Park
**Requirement.** Horticulture Park (`ctx-hort-park`) has its arboretum of 121 labelled trees, its lawns and paths, and Todd's Creek running through it.
**Acceptance.**
- [cpu] A data check confirms 121 arboretum trees with species labels.
- [gpu] Two shots match reference photos at ≥3.5.
**Priority** P2 · **Depends on** V-TER-013, V-TER-025

#### V-TER-035 · Celery Bog Nature Area
**Requirement.** The Celery Bog Nature Area (`ctx-celery-bog`) has its marsh, open water, boardwalks and observation decks, trails and the Lilly Nature Center building, reached from the trailhead at (−1680,−2125).
**Acceptance.**
- [gpu] Shots from the boardwalk and of the nature center match reference photos at ≥3.5.
- [cpu] Every boardwalk has a floor collider and is in the nav graph.
**Priority** P2 · **Depends on** V-TER-024

#### V-TER-036 · City parks and trails
**Requirement.** Happy Hollow Park, Tapawingo Park on the Levee, the Trolley Line Trail and the other parks in the detailed area are present with their paths, shelters, sports courts and all 13 playgrounds with their equipment.
**Acceptance.**
- [cpu] A data check confirms every OSM `leisure=park|playground` in the detailed area has geometry and that 13 playgrounds have equipment.
**Priority** P1 · **Depends on** V-TER-006

#### V-TER-037 · Lawns and campus landscaping
**Requirement.** Campus lawns carry mowing stripes on flat ground, edged beds, tree rings and seasonal planting as in photographs, and slopes such as Slayter Hill stay rough grass.
**Acceptance.**
- [gpu] Shots of Memorial Mall and the Purdue Mall lawns match photographs at ≥4.
**Priority** P2 · **Depends on** V-TER-006

#### V-TER-038 · Solid landscape equipment
**Requirement.** Playground equipment, goals, backstops, golf flags, field fences, park shelters and boardwalk railings collide with players, bots, vehicles and bullets, and the nav mesh routes around them.
**Acceptance.**
- [cpu] `tools/collision-audit/audit.mjs` reports zero landscape objects above 0.3 m without colliders.
**Priority** P1 · **Depends on** V-TER-036
### 3.19 Level of detail, streaming and budgets

The whole campus runs smoothly in a browser tab on a MacBook Air M1. A player spawns within seconds, sprints or drives from one end of the map to the other without hitches, looks out from the top of the West Tower across the whole campus, and never sees buildings pop or textures blur in front of them. Detail arrives ahead of the player and leaves behind them, and the tab stays within its memory budget however long the session lasts.

#### V-MAP-165 · Named performance poses
**Requirement.** A fixed set of at least 20 performance poses covers the heaviest views of the map: the Bell Tower plaza, Memorial Mall, the Purdue Mall from Hovde, the PMU front, State Street at Chauncey, the Ross-Ade field and upper West Tower, Mackey's concourse, Slayter Hill crest, Cary Quad courtyard, the CoRec fields, Discovery Park, the airport apron and tower cab, the Celery Bog boardwalk, every 400 m pose, and an aerial pose 300 m above the Bell Tower.
**Acceptance.**
- [cpu] `tools/alt-world-perf.mjs` (or its successor) lists the poses and validates that each is inside play bounds.
**Priority** P0 · **Depends on** V-MAP-016, V-MAP-017

#### V-MAP-166 · Frame rate on the M1
**Requirement.** At default settings on a MacBook Air M1 16 GB in Chrome at the display's native resolution with the default render scale, every performance pose holds at least 45 fps (1% low) and a median of at least 60 fps, in daylight, at night, in rain and in snow.
**Acceptance.**
- [perf] `pnpm verify:perf`, run by hand once a week by Rithvik on his MacBook Air M1 16 GB, records a 1% low ≥45 fps and median ≥60 fps for each performance pose and weather state.
**Priority** P0 · **Depends on** V-MAP-165

#### V-MAP-167 · Frame draw and triangle budget
**Requirement.** No performance pose exceeds 800 draw calls or 3 million rendered triangles per frame, including shadows.
**Acceptance.**
- [perf] The perf run reports draws and triangles per pose on the M1; every pose is within budget.
**Priority** P0 · **Depends on** V-MAP-165

#### V-MAP-168 · Per-building budgets
**Requirement.** A hero building uses at most 150,000 triangles near (250,000 for the largest complexes such as Ross-Ade, Mackey, the PMU and Cary Quad) and 60 draw calls, its far LOD beyond about 250 m uses under 5,000 triangles and at most 12 draws, its textures are at most 2,048² and its asset group is at most 20 MB.
**Acceptance.**
- [cpu] A node check measures every hotspot module's near and far triangle counts, draw counts, texture sizes and asset bytes and fails on any breach.
**Priority** P0 · **Depends on** V-MAP-021

#### V-MAP-169 · Smooth LOD transitions
**Requirement.** Buildings, props, trees and terrain change level of detail with dithered crossfades, so no object visibly pops at any distance during walking, driving or flying.
**Acceptance.**
- [gpu] Orbit and drive captures at the 400 m poses, analysed by frame differencing, show no single-frame pop above threshold.
**Priority** P1 · **Depends on** V-MAP-168

#### V-MAP-170 · Streaming in and out
**Requirement.** Map content (buildings, interiors, props, trees, roads, textures, colliders) streams in by distance ahead of the player and unloads behind them, so a full tour of the map ends with memory within 10% of a short session's.
**Acceptance.**
- [perf] A scripted 30-minute tour visiting every district on the M1 shows tab memory after the tour within 10% of memory after the first 5 minutes.
**Priority** P0 · **Depends on** V-MAP-168

#### V-MAP-171 · Memory ceiling
**Requirement.** The game tab uses at most 3 GB of total memory (JS heap plus GPU resources) on the M1 at any point in a session.
**Acceptance.**
- [perf] The 30-minute tour records a peak tab memory ≤3 GB in Chrome's task manager and performance memory API.
**Priority** P0 · **Depends on** V-MAP-170

#### V-MAP-172 · No streaming hitches
**Requirement.** Sprinting across campus or driving at 30 m/s along State Street, Northwestern Avenue and US-231 produces no frame longer than 50 ms and no visible gaps or placeholder buildings in front of the player.
**Acceptance.**
- [perf] A scripted drive at 30 m/s along the three routes on the M1 records zero frames over 50 ms.
**Priority** P0 · **Depends on** V-MAP-170

#### V-MAP-173 · Compressed assets
**Requirement.** All textures ship as KTX2 (Basis Universal) with mipmaps, all meshes as meshopt- or Draco-compressed GLB, and the whole map's downloadable content totals at most 500 MB.
**Acceptance.**
- [cpu] A node check scans the shipped asset tree and confirms no JPEG or PNG texture is loaded at runtime by the map and the total size is ≤500 MB.
**Priority** P0 · **Depends on** V-MAP-168

#### V-MAP-174 · Time to spawn
**Requirement.** A first-time player on a 50 Mbit/s connection is in the game at the PMU spawn within 15 s of opening the page, downloading at most 60 MB before spawning; a returning player with a warm cache spawns within 5 s; and a player on a 5 Mbit/s connection spawns within 60 s.
**Acceptance.**
- [perf] Throttled cold and warm loads on the M1 record time-to-spawn and bytes-before-spawn within each limit.
**Priority** P0 · **Depends on** V-MAP-173

#### V-MAP-175 · Compact collision data
**Requirement.** The map's collision data for the server and clients is at most 6 MB compressed and streams by region on the client, and the server holds the whole map's collision for one match in at most 200 MB of memory (see §12 multiplayer).
**Acceptance.**
- [cpu] `node tools/net/collision-bake.mjs --check` reports the compressed bake size ≤6 MB and a server load test reports collision memory ≤200 MB.
**Priority** P1 · **Depends on** V-MAP-029

#### V-MAP-176 · One connected nav mesh
**Requirement.** All walkable outdoor ground, plazas, bridges, skywalks, stadium stands and the entrances of enterable buildings form one connected nav mesh with no isolated islands, including the Bell Tower base and the WALC concourse.
**Acceptance.**
- [cpu] A nav check reports exactly one island covering at least 99% of walkable area, and a path exists from the PMU spawn to every landmark approach point.
**Priority** P0 · **Depends on** V-MAP-142

#### V-MAP-177 · Aerial performance
**Requirement.** Flying over the whole campus at 100–600 m above ground in an aircraft or spectator camera holds at least 45 fps on the M1, with the far layer showing every district's massing, canopy and roads.
**Acceptance.**
- [perf] A scripted 3-minute flight path over every district on the M1 records a 1% low ≥45 fps.
**Priority** P1 · **Depends on** V-MAP-166

#### V-MAP-178 · Quality presets
**Requirement.** Low, medium and high quality presets scale vegetation density, shadow distance, LOD distances, texture resolution and render scale; low holds 60 fps (1% low) on the M1 at every performance pose and high adds detail without dropping any pose below 45 fps on the MacBook Pro M5 Pro 24 GB verifiers.
**Acceptance.**
- [perf] The weekly perf run at the low preset on the M1 records a 1% low ≥60 fps at every pose.
- [gpu] A run at the high preset on a MacBook Pro M5 Pro 24 GB verifier records a 1% low ≥45 fps at every pose.
**Priority** P2 · **Depends on** V-MAP-166

## 4. Interiors

Every building on the map has an inside. A player who walks up to any door on campus can open it and go in, and inside finds rooms that make sense for the building: a lobby, corridors, classrooms and a stairwell in an academic hall; a lounge and corridors of dorm rooms in a residence hall; parked levels and a ramp in a garage. The hero buildings, the landmarks people know, get more: a hand-built interior, matched to photographs, with a purpose in the game. Players come to dining courts to heal, to the Bechtel Innovation Design Center to hack robots, to the Armory for weapons, to the libraries for intel. During a big match the campus has a gravity: people drift to the buildings whose purpose they need, the way they do in real life.

### 4.1 Every building has an inside

Walking through a door never shows a void, a black box or a blank wall a step inside. Ordinary buildings are assembled from a kit of rooms that fits the real footprint, the real floor count and the real entrances; landmarks are built by hand from photographs and floor plans. From the street, lit windows show real rooms behind them, not paintings of rooms.

#### V-INT-001 · Every building is enterable
**Requirement.** Every building in `data/zones/hifi-campus.json` and every hotspot module building has at least one working door that leads into a walkable interior, except buildings listed in a short exclusion list (utility sheds under 30 m², transformer enclosures, private houses, and buildings that are drawn only in the far layer beyond the playable campus). A 1.8 m player capsule can walk from the outside into the ground floor of every non-excluded building. The exclusion list holds no building named in `docs/campus-building-list.md` with a type of `university`, `dormitory`, `school` or `parking`.
**Acceptance.**
- [cpu] A node script walks every building record, finds its doors, and moves `moveCapsule` from 3 m outside each door to 3 m inside; it passes for 100% of non-excluded buildings and prints the exclusion list, which contains no `university`, `dormitory`, `school` or `parking` building from the building list.
- [gpu] A shot tour steps through the first door of 40 randomly chosen ordinary buildings; no shot shows sky, terrain or an untextured void inside.
**Priority** P0 · **Depends on** V-INT-002, V-INT-005

#### V-INT-002 · Room-kit interiors for ordinary buildings
**Requirement.** Every enterable building without a hand-built interior gets a generated interior assembled from the room kit (V-INT-003), laid out deterministically from its footprint polygon, floor count, floor-to-floor height, entrance positions and building type, seeded by its OSM id so the same source always gives the same rooms and the same colliders. The layout always has a lobby or entry hall behind each main entrance, a corridor network that reaches every room, at least one stairwell per floor, and rooms that touch exterior walls behind every window. Generated interiors are themed, not faithful: no ordinary building claims to reproduce its real room plan, and no ordinary building is left closed with locked doors and painted windows. Hero buildings (the landmarks of §4.4 to §4.11) never use a generated interior; they are hand-built (V-INT-008).
**Acceptance.**
- [cpu] Generating the interiors of all buildings twice gives byte-identical collider lists and room graphs.
- [cpu] For every generated interior, a flood fill on the room graph from each entrance reaches every room on every floor; every exterior window bay has a room (not a corridor dead end or a solid) behind it.
- [cpu] A data check confirms every enterable ordinary building has a generated interior and every landmark in the landmark interior list has none.
**Priority** P0 · **Depends on** V-INT-003

#### V-INT-003 · Room-kit module catalogue
**Requirement.** The room kit, built on `hotspots/lib/interior-kit.js`, contains at least these modules, each with three or more furnishing variants: entry lobby, corridor (single- and double-loaded), stairwell (switchback, 2 flights per floor), elevator lobby, restroom block, classroom (30 seats), lecture hall (100 to 300 tiered seats), teaching lab, computer lab, office suite, conference room, study lounge, vending alcove, mechanical room, dorm corridor, dorm double room, dorm lounge, dorm laundry, apartment unit, garage parking level with ramp, retail floor, chapel nave, hangar bay and warehouse bay. Every module merges into one mesh per material, uses only kit materials and downloaded photo textures, and declares its colliders, light descriptors and nav openings.
**Acceptance.**
- [cpu] A unit test instantiates every module and every variant on a dry kit and checks: colliders present, at most 2 light descriptors per module, every doorway passable by the capsule, every stair step 0.22 m or less.
- [gpu] A contact sheet renders every module variant from a fixed camera; the owners can tell the module type of each image without labels.
**Priority** P0 · **Depends on** none

#### V-INT-004 · Kit layouts by building type
**Requirement.** The layout generator picks its module mix from the building's type: academic (lobby, classrooms, labs, offices, one lecture hall per 3,000 m² of footprint), residence hall (lobby, front desk, lounge per floor, dorm corridors, laundry, and a dining room where the real building has one), administration (lobby, offices, conference rooms), laboratory (labs, offices, mechanical), parking garage (ramped decks, stair and elevator cores), retail and restaurant (one open floor with counters), church (nave, narthex), greek house and apartment (units off a corridor), industrial and utility (open bay, catwalks), hangar (open bay, offices). Each building's type comes from its OSM tags, the building list and the style sheet, with a manual override table.
**Acceptance.**
- [cpu] For each type, a check over all buildings of that type confirms the required modules are present (e.g. every `dormitory` has dorm rooms and a lounge on every residential floor; every `parking` building has a continuous ramp from grade to the top deck).
- [human] Owners walk five buildings of each type and judge that each reads as its type.
**Priority** P1 · **Depends on** V-INT-002, V-INT-003

#### V-INT-005 · Real doors at real entrances
**Requirement.** Doors sit where the real building's entrances are, taken from the style sheet's entrance positions, Street View and photographs; facade doors drawn on an exterior are the doors that open, and no exterior shows a door that does not open, except doors marked as service doors in the style sheet (which open into the building's mechanical or loading space). Every landmark has all of its public entrances working; every ordinary building has at least its main entrance and one secondary entrance per 60 m of facade length.
**Acceptance.**
- [cpu] A data check compares every drawn exterior door (facade kit door records) with the interior door list: every drawn door has a matching working door within 0.3 m, and every building meets the per-facade-length count.
- [gpu] Side-by-side shots of the main entrance of every landmark against a reference photo show the door in the same place.
**Priority** P0 · **Depends on** none

#### V-INT-006 · The interior fits the exterior
**Requirement.** Interiors stay inside their exterior walls with a wall thickness between 0.2 m and 0.6 m; floor slabs line up with the facade's floor lines within 0.15 m; every exterior window opens onto a room at a sill height that matches the facade; no interior surface pokes through the exterior and no gap between interior and exterior shows the sky. Where a real interior exists, the parallax "room behind the window" glass (`hotspots/lib/glass.js`) on that window is replaced by clear glass that shows the real room.
**Acceptance.**
- [cpu] A geometry check over every building intersects interior colliders and slabs with the exterior shell: zero penetrations, zero openings wider than 0.05 m between interior and shell, floor lines within 0.15 m.
- [gpu] Exterior shots at night of 30 buildings show lit windows with furnished rooms behind them, and no window shows a parallax room in a building with a real room behind that window.
**Priority** P0 · **Depends on** V-INT-002

#### V-INT-007 · Upper floors and basements
**Requirement.** Every floor of every enterable building is walkable, from the lowest basement level to the top occupied floor, including the 14 floors of Hawkins Hall, the 10 of Young Hall and the Mathematical Sciences Building, and the 8 to 9 of Hillenbrand Hall. Buildings with real basements (Hicks Undergraduate Library, which is underground, the Union's lower level at -2.8 m, Stewart Center's lower level) have them. Each floor is shown only when the camera is on it or looking into it through an open stair, atrium or broken floor (the loader's `floors` rule).
**Acceptance.**
- [cpu] For every building, a capsule path exists from the main entrance to the centre of every floor, using stairs only.
- [perf] Standing on the top floor of Hawkins Hall looking down a corridor, the frame takes no more draws than standing on its ground floor plus 10%.
**Priority** P1 · **Depends on** V-INT-002, V-INT-013

#### V-INT-008 · Landmark interior authoring standard
**Requirement.** Every landmark interior in §4.4 to §4.11 is hand-built with `interior-kit.js` from at least 6 real photographs of that interior (or, where fewer exist, every photograph that can be found plus floor plans), kept under `reference/` with a layout note, as `reference/hifi-v2/interiors/<id>/layout-spec.md` does for Stewart, Hicks and the Union. Its main space has a fixed camera pose that matches one reference photo, its signature features (the Great Hall chandeliers, the Apollo capsule in Armstrong, Ford's Thyme Square island, the Armory trusses) are present, and its textures are downloaded photo textures or photographs wherever one can be found.
**Acceptance.**
- [cpu] A data check confirms each landmark id has a reference folder with at least 6 images (or a note listing every image found) and a layout note.
- [gpu] For every landmark interior, a side-by-side shot of the matched pose against its reference photo is rendered by the screenshot harness and passes the visual rubric (same space, same major features in the same places).
**Priority** P0 · **Depends on** none

#### V-INT-009 · Collision and navigation through interiors
**Requirement.** Every interior is part of the Collision bake, the server's nav grid and the single-player nav grid: bots and NPCs walk in through doors, along corridors and up stairs to every floor. Openings of 0.9 m or wider are open on both nav grids, and no interior room becomes an unreachable island (the problem of known gap 120 does not exist for interiors).
**Acceptance.**
- [cpu] For every enterable building, a nav path search on the server nav grid and on the single-player nav grid finds a route from outside the main entrance to the centre of every room; both grids agree on which cells are open within 1%.
- [cpu] A headless bot-only match with 32 bots on one landmark interior shows bots reaching every floor within 120 s.
**Priority** P0 · **Depends on** V-INT-002, V-INT-013

### 4.2 Doors, stairs, elevators and roofs

Doors are real: a player opens them with the use key or pushes through, hears the latch and the closer, and can shut one behind them to block a line of sight. Glass doors slide aside at WALC and the airport terminal; hangar doors roll up. Stairs climb every floor, elevators run in tall buildings, and a few roofs can be reached for a long view across the Mall.

#### V-INT-010 · Working doors
**Requirement.** Every door opens and closes: the use key toggles it, a sprinting player pushes a closed unlocked swing door open, and doors with closers swing shut 4 s after the last body passes. Door state is server-authoritative online and in the same shared rules in single-player; an open door frees its collider and its nav opening, a closed door blocks movement, nav and line of sight (glass doors block movement but not sight). Opening or closing takes 0.4 s and plays a sound that matches the door type.
**Acceptance.**
- [cpu] A shared-rules test opens, closes and pushes doors and checks the collider, nav cell and line-of-sight results on each tick; client prediction and server agree on door state for 10,000 random door interactions.
- [gpu] A clip of a player opening a wooden classroom door, a glass storefront door and a hangar door shows each animating fully with no clipping through the frame.
**Priority** P1 · **Depends on** V-INT-005

#### V-INT-011 · Door types
**Requirement.** The door set includes single wood doors (classrooms, offices, dorm rooms), paired wood or bronze doors (Hovde, Elliott, Stewart portals), paired aluminium-and-glass storefront doors (Lawson, CL50, Armstrong, the dining courts), automatic sliding glass doors (WALC, the airport terminal, Mackey's east pavilion), steel stair and service doors with push bars, roll-up and sliding hangar doors (Hangar 4's eight-leaf door wall), garage gates and the open Tudor sally-port arches of Cary Quadrangle. Each building's style sheet names the type of each of its doors.
**Acceptance.**
- [cpu] A data check confirms every door has a type from the set, and that WALC, the airport terminal and Mackey's east pavilion have automatic sliding doors and Hangar 4 has an eight-leaf sliding door wall.
- [gpu] One shot per door type, open and closed.
**Priority** P2 · **Depends on** V-INT-010

#### V-INT-012 · Locked and breachable doors
**Requirement.** Mode rules can lock doors (objective rooms in search and destroy, the reactor control room, the Armory cage); a locked door shows a red lock light on its handle side and cannot be opened by the use key. Locked doors can be breached by destruction (§5): a wood door breaks under hammer blows or an explosive, a glass door shatters under fire, and steel doors take only explosives. Keys and keycards found in the world (security desks, the campus police station) unlock their matching doors.
**Acceptance.**
- [cpu] A shared-rules test locks a door, confirms the use key fails, applies hammer damage until it breaks, and confirms movement and nav open through it on the tick it breaks.
**Priority** P1 · **Depends on** V-INT-010

#### V-INT-013 · Stairs
**Requirement.** Every multi-storey building has at least one stairwell that runs from its lowest to its top occupied floor, plus one more for every 60 m of corridor length; landmarks have their real stairs in their real places (Lawson's maple Commons stair, the Union's twin stairs to the Atlas Family Marketplace, the Armory's twin stairs to the ROTC Gallery). Every step has its own collider with a rise of 0.22 m or less, below the 0.42 m step-up of the player controller, and the last tread is flush with the upper slab.
**Acceptance.**
- [cpu] `tools/cpu-check.mjs` (or its successor) climbs every stair in every interior with `moveCapsule` up and down without a stall, a fall-through or a snag; every step's rise is 0.22 m or less.
**Priority** P0 · **Depends on** V-INT-003

#### V-INT-014 · Elevators
**Requirement.** Every building with 5 or more floors (Hawkins Hall, Young Hall, the Mathematical Sciences Building, Hillenbrand Hall, Frieda Parker Hall, Rise on Chauncey, the parking garages, and the landmarks with real elevator cores such as the Honors College lobby) has at least one working elevator. A player calls it with a button, the car arrives and opens, a floor button sends it at 1.5 m/s with doors that take 2 s to open or close, and players inside ride it; the car is server-authoritative, carries up to 6 players, stops if its doors are blocked, and its shaft cannot be entered while the doors are shut.
**Acceptance.**
- [cpu] A shared-rules test rides an elevator from floor 1 to floor 14 of Hawkins Hall with 6 capsules aboard; every capsule arrives with the car, none falls into the shaft, and server and client prediction agree on car position each tick within 1 cm.
- [gpu] A clip shows a call, arrival, ride and exit with doors animating.
**Priority** P1 · **Depends on** V-INT-007

#### V-INT-015 · Roof access
**Requirement.** At least 20 roofs can be reached from inside by a stair, hatch or ladder, chosen for sightlines and play: among them the parking garages' top decks, Hawkins Hall, Young Hall, the Mathematical Sciences Building, Beering Hall, Wetherill, Knoy Hall, the Armory's lower roofs, Ross-Ade's West Tower roof and the airport control tower catwalk. Roofs that can be reached have walkable colliders, parapets and rooftop units as cover; all other roofs have colliders too, so a player who lands on one by flying or falling stands on it.
**Acceptance.**
- [cpu] For each of the 20 listed roofs, a capsule path exists from the main entrance to the roof; every roof on the map has a top collider within 0.3 m of its drawn surface.
**Priority** P2 · **Depends on** V-INT-013

#### V-INT-016 · Skywalks and connected buildings
**Requirement.** Real connections between buildings are walkable interiors: the MSEE skywalks to Physics and to the Brown Family Hall of Electrical Engineering, Stewart Center's South Grand Corridor out toward Hicks and its east doors to the Union courtyard, the covered walk from the CoRec to the Aquatic Center, Mackey's East Atrium into Holloway Gymnasium, and every other enclosed bridge or tunnel that exists on campus. A player can cross from one building to the next without going outside wherever the real campus allows it.
**Acceptance.**
- [cpu] For each listed connection, a capsule path exists from inside one building to inside the other without leaving an interior box.
**Priority** P1 · **Depends on** V-INT-009

#### V-INT-017 · Utility tunnels
**Requirement.** A simplified network of utility tunnels runs under the central campus from the Wade Utility Plant, about 2.4 m high and 2 m wide, lit by caged bulbs, with steam pipes along one wall; it is entered through locked grates and mechanical rooms (one access per 150 m) and connects at least the Wade plant, the Union, Hovde Hall, the Engineering Mall and the Armory. The tunnels are a flanking route in large modes and are hidden from the minimap until a player has been in them.
**Acceptance.**
- [cpu] A nav check finds a tunnel route between every pair of listed buildings, and every tunnel access is on both nav grids.
- [human] Owners play three battle royale matches and judge that the tunnels are a useful but not dominant route.
**Priority** P2 · **Depends on** V-INT-009, V-INT-051

### 4.3 Interior light, sound and performance

Stepping indoors on a bright afternoon, the player's eyes adjust: the lobby is dim at first, then readable, with sunlight falling through the windows onto the floor. At night the classroom lights are on in the buildings that are open late and off in the ones that are not; the dorms glow until the small hours. Inside, the gunfire sounds like it is in a room: tight in a dorm corridor, booming in Mackey, echoing in the Armory's drill hall. None of this costs a hitch: interiors build as the player approaches, never freeze the game, and hold the frame rate.

#### V-INT-018 · Fixed light pool indoors
**Requirement.** Interior lights follow the `hifi/lights.js` pool rule: modules only describe their lights, the scene has a fixed number of real point lights (8 by default) that take the values of the nearest described lights each frame, and the number of lights three.js sees never changes, so entering, leaving or turning lights on and off never recompiles a shader. Everything else that reads as a light (fixture strips, pendants, lamps, floor pools) is emissive or additive geometry.
**Acceptance.**
- [cpu] `hifi/lights.test.ts` (and its successors) pass; a check over every interior module confirms at most 8 described lights per building.
- [perf] Walking from outside into 10 landmark interiors in a row compiles 0 new shader programs after load (read from the renderer's program count).
**Priority** P0 · **Depends on** none

#### V-INT-019 · Daylight and eye adaptation indoors
**Requirement.** Each interior has its own captured environment probe (the render.js interior probe), so indoor reflections show the room and not the sky; daylight from the sun enters through windows and lights the floor in patches that move with the sun (§6); eye adaptation takes 1 to 2 s to adjust when the player crosses a threshold. A sunlit room at noon reads brighter than the same room at dusk, and a room with no windows (Hicks's underground reading court, Mackey's concourse) depends on its own lights.
**Acceptance.**
- [gpu] Paired shots of Ford Dining Court's dining room at 12:00 and 18:00 on 21 June show sun patches in different places and an overall brightness difference.
- [gpu] A clip walking from Memorial Mall into Stewart's West Lobby at noon shows exposure settling within 2 s.
**Priority** P1 · **Depends on** V-INT-018

#### V-INT-020 · Interior lights follow the clock and the power grid
**Requirement.** Each building has a lighting schedule by type: academic buildings lit 07:00 to 22:00 on weekdays and partly lit at weekends, libraries lit until their real closing hours (WALC and Hicks until 02:00), residence halls with 60 to 90% of rooms lit after dark, dining courts lit during meal hours, and corridors, stairwells and exit signs always lit. The exterior's lit windows (`glass.js`, `ctx-material.js` night uniforms) match the rooms that are lit inside. When the Wade Utility Plant is sabotaged (V-INT-051), every building's lights go out except battery emergency lights in corridors and stairwells.
**Acceptance.**
- [cpu] A unit test asks the schedule for every building at 30 date-times and checks the lit fraction against the type rules.
- [gpu] Night shots of an academic building at 21:00 and 23:30 show lit and unlit windows matching the lit and unlit rooms inside.
**Priority** P1 · **Depends on** V-INT-018, V-WX-001

#### V-INT-021 · Interior acoustics
**Requirement.** Every interior volume carries an acoustic class (small room, corridor, stairwell, hall, arena, tunnel, glass atrium) that sets the reverb on every sound made inside it; sounds from outside are low-pass filtered and quieter by 12 dB or more through closed doors and walls, and less through open doors and broken windows. Gunfire in Mackey Arena or the Armory drill hall has a reverb tail of 2 s or more; in a dorm room it has almost none.
**Acceptance.**
- [cpu] A data check confirms every interior box has an acoustic class.
- [human] Owners fire the same rifle in a dorm room, a stairwell, Mackey and the Armory and judge each to sound like its space.
**Priority** P1 · **Depends on** none

#### V-INT-022 · Lazy building and visibility
**Requirement.** All interiors follow the lazy-interior contract in `hifi/hotspots.js`: colliders, interior boxes, nav openings and light descriptors exist from the load, while meshes are built on first approach within the interior's `radius` (120 m default), one interior at a time, each build costing no more than 8 ms of main-thread work in any one frame (split across frames as needed). An interior's group is shown only when the camera is inside it, within `show` metres (40 default), or looking at one of its entrances from within `see` metres (90 default); only the floor the eye is on is shown from inside.
**Acceptance.**
- [cpu] A check over all modules confirms every interior returns its colliders eagerly and its meshes through `interior.build`; the Collision bake is identical with `?interiors=0` and `?interiors=eager`.
- [perf] On the M1 baseline, flying across the whole campus at 40 m/s at 30 m height builds interiors with no frame over 50 ms.
**Priority** P0 · **Depends on** none

#### V-INT-023 · Per-interior budgets
**Requirement.** A landmark interior costs at most 40 draws, 150,000 triangles and 8 described lights; a generated room-kit interior costs at most 12 draws and 30,000 triangles per floor shown and 2 described lights per module; every interior uses only shared kit materials plus at most 6 interior-specific textures, each 1024 px or smaller.
**Acceptance.**
- [cpu] `tools/hifi/interior-perf.mjs` (or its successor) runs over every interior in a headless build and fails any interior over budget.
**Priority** P0 · **Depends on** V-INT-022

#### V-INT-024 · Frame rate indoors
**Requirement.** Inside the busiest interiors (the Union Great Hall, Mackey's bowl, the Armory drill hall, Ross-Ade's concourse, WALC's atrium) with 16 players or 32 bots in view, the game holds 60 fps or better on the M1 baseline at the default 1.2 MP pixel budget, and never drops below 45 fps.
**Acceptance.**
- [perf] The benchmark harness runs a 60 s scripted fight with 32 bots in each listed interior; average 60 fps or better, 1% low 45 fps or better.
**Priority** P0 · **Depends on** V-INT-023

#### V-INT-025 · Memory over a full campus tour
**Requirement.** Interiors that have been built are kept while within 400 m and disposed beyond that (meshes and textures freed, colliders kept), so a player who visits every building in one session does not run the tab out of memory. JS heap and GPU memory after visiting all landmark interiors and 100 generated interiors stay within 300 MB more than after load.
**Acceptance.**
- [perf] `tools/alt-world-heap.mjs` (or its successor) tours every landmark interior and 100 generated interiors; heap growth is 300 MB or less and no texture or geometry count grows without bound across two laps.
**Priority** P1 · **Depends on** V-INT-022

### 4.4 Landmark purposes

Each landmark has a reason to go there. Its effects are written into the shared rules, so single-player and online play behave the same, and they are shown to the player the moment they matter: a landmark's name and what it offers appear as the player walks in, and the map shows each landmark's icon.

#### V-INT-026 · Landmark effects in the shared rules
**Requirement.** Landmark effects (heal stations, timed boosts, item spawns, hackable objects, terminals, hazards, objectives) are declared per landmark in one data table and run by the shared TypeScript rules in `packages/sim`, server-authoritative online and identical in single-player. Each effect has a trigger volume, a use time, a per-player cooldown, an optional per-match stock, and a mode mask (V-INT-027). Boosts from different landmarks stack up to 2 at once; a third replaces the oldest.
**Acceptance.**
- [cpu] Unit tests in `packages/sim` cover every effect type: trigger, use time interrupted by damage, cooldown, stock and stacking; a golden trace shows single-player and server agree tick for tick on a scripted visit to every landmark.
**Priority** P0 · **Depends on** none

#### V-INT-027 · Effects by mode
**Requirement.** Every landmark effect is on in free-for-all, team deathmatch, battle royale, last stand and Sandbox; in search and destroy, heal stations and boosts are off and only objectives, terminals and hazards work. Free Roam has no weapons and no damage, so there only non-combat effects work: movement boosts (Fast Break, Aviator, Moon boot), the climbing wall, elevators, the flight simulator, the Book Store's cosmetics counter and the quest givers; heal stations, combat boosts, reveal terminals, hackable robots and drones, the weapons cage, fume-hood grenades, damaging hazards and the Wade switchgear are off. A room host can switch landmark effects off for a match. The mode rules in §8 may add more mode-specific uses of landmarks; this table is their default.
**Acceptance.**
- [cpu] A test runs one tick of every effect under every mode (free-for-all, team deathmatch, search and destroy, battle royale, last stand, Free Roam, Sandbox) and confirms the mode mask and the host switch, and that no Free Roam effect grants a weapon, deals damage or reveals a player.
**Priority** P1 · **Depends on** V-INT-026

#### V-INT-028 · Landmarks on the map and HUD
**Requirement.** The full map and minimap show every landmark with an icon by category (dining, library, lab, athletics, armoury, medical, airport, utility); hovering an icon on the full map names the landmark and its effect in one line. Every name the player reads is the landmark's stand-in name from `data/names.json`, never its real name. Entering a landmark shows its stand-in name and effect for 3 s at the top of the screen ("Forde Dining · Eat to heal and gain +25 max health"); cooldowns of the player's own boosts show as timers beside the health bar.
**Acceptance.**
- [cpu] A data check confirms every landmark in the effects table has an icon, a category, a stand-in name from `data/names.json` and a one-line description of 70 characters or fewer, and that no map label, banner or description contains a real name listed in `data/names.json`.
- [gpu] Shots of the full map, the entry banner and a boost timer.
**Priority** P1 · **Depends on** V-INT-026

### 4.5 Dining courts

The five dining courts are where players heal. Each one heals fully, and each also gives a boost of its own, so a player who knows campus knows which court to run to. The food stations are themed on each court's real servery, and players eat at the counter in a short animation that leaves them exposed.

#### V-INT-029 · The dining-court rule
**Requirement.** Every dining court (Earhart, Ford, Hillenbrand, Wiley, Windsor) has at least 4 food stations; using one takes 2.5 s (interrupted by taking damage), restores the player to full health and grants that court's boost for 45 s, with a per-player cooldown of 60 s across all dining courts. Every dining court interior is a hand-built landmark interior with its real entrance, dining room and servery stations.
**Acceptance.**
- [cpu] A shared-rules test uses a station at 20 health and checks full health after 2.5 s, the boost for 45 s, an interrupt on damage and the 60 s cross-court cooldown.
**Priority** P0 · **Depends on** V-INT-026

#### V-INT-030 · Ford Dining Court
**Requirement.** Ford Dining Court (`ford-dining`, `hotspots/lib/ford-interior.js`) has its SE glass entrance lobby, the dining room under the gabled hall with the maple lattice ceiling and drum pendants, the curved mezzanine, and the Thyme Square servery with its round island under the blue-lit soffit and grill, pizza, deli and dessert stations. Its boost is "Hearty": +25 maximum health (125) for 45 s.
**Acceptance.**
- [cpu] The effects table gives `ford-dining` the Hearty boost with 4 or more stations inside the servery's interior box.
- [gpu] Side-by-side shot of Thyme Square against `reference/alt/ford-dining/interior/` passes the rubric.
**Priority** P0 · **Depends on** V-INT-029, V-INT-008

#### V-INT-031 · Wiley Dining Court
**Requirement.** Wiley Dining Court (`wiley-dining`) has its entrance, dining room and servery stations matched to photographs. Its boost is "Fast Break": sprint speed +15% for 45 s.
**Acceptance.**
- [cpu] The effects table gives `wiley-dining` the Fast Break boost; a shared-rules test measures sprint speed +15% while it lasts.
- [gpu] Side-by-side shot of the dining room against a reference photo.
**Priority** P1 · **Depends on** V-INT-029, V-INT-008

#### V-INT-032 · Earhart Dining Court
**Requirement.** Earhart Dining Court, in the base of Earhart Hall (`earhart`), with its dining monitor roof, has its entrance, dining room and stations matched to photographs. Its boost is "Aviator": no fall damage and 30% slower falling while airborne for 45 s.
**Acceptance.**
- [cpu] A shared-rules test drops a boosted capsule 15 m and confirms no damage and a 30% lower descent rate.
- [gpu] Side-by-side shot of the dining room against a reference photo.
**Priority** P1 · **Depends on** V-INT-029, V-INT-008

#### V-INT-033 · Hillenbrand Dining Court
**Requirement.** Hillenbrand Dining Court, in the one-storey base of Hillenbrand Hall (`hillenbrand`) under its clerestory, has its renovated 2024 dining room and stations. Its boost is "Fortified": damage taken -15% for 45 s.
**Acceptance.**
- [cpu] A shared-rules test confirms 15% less damage from every weapon while the boost lasts.
- [gpu] Side-by-side shot of the dining room against a reference photo.
**Priority** P1 · **Depends on** V-INT-029, V-INT-008

#### V-INT-034 · Windsor Dining Court
**Requirement.** Windsor Dining Court (`windsor`), between Vawter and Warren Halls under the iron arch (its lettering reads the stand-in "WINDHAM DINING" from `data/names.json`), has its entry pavilion, dining room and stations. Its boost is "Second Wind": health regenerates 4 per second after 2 s without damage, for 45 s.
**Acceptance.**
- [cpu] A shared-rules test confirms the regeneration rate and delay.
- [gpu] Side-by-side shot of the entry pavilion interior against a reference photo.
**Priority** P1 · **Depends on** V-INT-029, V-INT-008

### 4.6 Libraries and study spaces

The libraries are where players gather intel. Study terminals reveal enemies, and the quiet of a reading room carries every footstep.

#### V-INT-035 · Wilmeth Active Learning Center
**Requirement.** WALC (`walc`, `hotspots/lib/g1-core-walc.js`) has its west colonnade lobby, the central atrium under the glazed monitor, open study floors on all three levels, the library stacks and group study rooms. Six study terminals spread over its floors each give a "Research" scan when used for 3 s: every enemy within 150 m of WALC shows on the user's (and team's) minimap for 8 s, with a 90 s per-terminal cooldown.
**Acceptance.**
- [cpu] A shared-rules test uses a terminal and confirms only enemies within 150 m are revealed, to the user's team only, for 8 s.
- [gpu] Side-by-side shot of the atrium against a WALC reference photo.
**Priority** P1 · **Depends on** V-INT-026, V-INT-008

#### V-INT-036 · Hicks Undergraduate Library
**Requirement.** Hicks (`hicks`) is underground: the brick pavilion above grade leads down to the sunken reading court and stacks. Underground, a player cannot be revealed by any scan, drone or camera (V-INT-035, V-INT-044, V-INT-046), and the library is shelter from storms and lightning (§6). Its reading court has 4 study terminals that work like WALC's.
**Acceptance.**
- [cpu] A shared-rules test confirms that a player inside Hicks's interior boxes is never included in any reveal effect.
- [gpu] Side-by-side shot of the reading court against `reference/alt/hicks/interior/`.
**Priority** P1 · **Depends on** V-INT-035

#### V-INT-037 · Stewart Center
**Requirement.** Stewart Center (`stewart`) has its West Lobby with the mural, the Loeb Playhouse with stage, seats and fly tower, the HSSE Library rotunda desk, the Welcome Center drum, the South Grand Corridor and the east doors to the Union courtyard, and the lower level. Loeb Playhouse is a fighting arena with a working stage lift and lighting rig; the HSSE Library has 4 study terminals that work like WALC's.
**Acceptance.**
- [cpu] Capsule paths exist from Memorial Mall through the West Lobby, the Grand Corridor and the east doors into the Union courtyard.
- [gpu] Side-by-side shots of the West Lobby and the Loeb Playhouse against references in `reference/hifi-v2/interiors/stewart-hicks/`.
**Priority** P1 · **Depends on** V-INT-035, V-INT-016

### 4.7 The Union and residence halls

The Union is the centre of Free Roam and Sandbox: unharmable quest givers wait there in both, players buy and trade there, and in Sandbox nobody can be shot in its Great Hall. The residence halls are where players sleep: claiming a bed sets a respawn point.

#### V-INT-038 · Purdue Memorial Union
**Requirement.** The Union (`union`, `hotspots/lib/union-interior.js`) has the Great Hall with its Tudor arcade, three wrought-iron chandeliers and stone gallery, the stair hall, the East and West Main Lounges, the Atlas Family Marketplace food hall at -2.8 m with its vendor counters (each a heal station healing 50 health in 1.5 s, 30 s cooldown), the lower lobby and twin stairs, and the Union Club Hotel's lobby and guest-room floors. In Sandbox the Great Hall and the lounges are a safe zone where weapons cannot be fired and damage is not dealt; in Free Roam and Sandbox they are where the unnamed, unharmable quest givers stand (§9).
**Acceptance.**
- [cpu] A shared-rules test confirms the Sandbox safe zone blocks firing and damage inside its volumes and not outside them, that quest givers stand there in Free Roam and Sandbox, and that the Atlas counters heal 50 in 1.5 s.
- [gpu] Side-by-side shot of the Great Hall against `reference/hifi-v2/interiors/union/`.
**Priority** P0 · **Depends on** V-INT-026, V-INT-008

#### V-INT-039 · University Book Store
**Requirement.** The University Book Store (`world-book-store`) is the shop: its counters sell ammunition, armour, cosmetics and Sandbox items for the credits a player earns in play (§11), and in battle royale it holds a guaranteed armour spawn; in Free Roam only the cosmetics counter is open. Its signs read the stand-in "Campus Book Shop" from `data/names.json`. Its floor has shelves, racks and checkout counters on one open retail floor, without Purdue logos.
**Acceptance.**
- [cpu] A shared-rules test buys each item class with credits and confirms the inventory and balance; no item can be bought without enough credits.
**Priority** P2 · **Depends on** V-INT-026

#### V-INT-040 · Cary Quadrangle and the Knight Spot
**Requirement.** Cary Quadrangle (`cary-quad`, `hotspots/lib/cary-interior.js`) has its open sally-port arches into Spitzer Court, the Knight Spot grill (a small heal counter: 40 health in 1.5 s, 30 s cooldown) and the lounge in the South wing, and room-kit dorm corridors on the upper floors of all five wings. Its Gothic corridors are a close-quarters arena with many doors.
**Acceptance.**
- [cpu] Capsule paths reach every floor of all five Cary wings; the Knight Spot counter heals 40 in 1.5 s.
- [gpu] Side-by-side shot of the Knight Spot against `reference/alt/cary-quad/interior/`.
**Priority** P1 · **Depends on** V-INT-026, V-INT-008

#### V-INT-041 · Honors College and Residences
**Requirement.** The Honors College North (`honors`, `hotspots/lib/honors-interior.js`) has its limestone portal lobby with reception desk and elevator core, the Collegiate Gothic Great Hall with its mahogany ribs, ring chandeliers, bookcases and 42 tables, and residence corridors on every floor of both buildings. The Great Hall has 4 study terminals that work like WALC's.
**Acceptance.**
- [cpu] Capsule paths reach every floor of Honors North and South.
- [gpu] Side-by-side shot of the Great Hall against `reference/hifi-v2/interiors/honors/`.
**Priority** P1 · **Depends on** V-INT-035, V-INT-008

#### V-INT-042 · Beds as respawn points
**Requirement.** In team deathmatch, battle royale squads and Sandbox, a player can claim a bed in any residence hall dorm room by holding use for 3 s; the next time they are eliminated they may respawn at that bed instead of a normal spawn, once per claim. A bed claim is shown to the player's team on the map and is lost if an enemy uses the same bed. This covers every `dormitory` building: Cary, Honors, Hawkins, Hillenbrand, Earhart, Shreve, Meredith, Meredith South, Owen, Tarkington, Wiley, Windsor, Harrison, McCutcheon, First Street Towers, Frieda Parker, Winifred Parker, Duhme, Shealy and the rest.
**Acceptance.**
- [cpu] A shared-rules test claims a bed, eliminates the player, respawns them at the bed once, and confirms an enemy's use cancels the claim.
**Priority** P2 · **Depends on** V-INT-026, V-INT-002

### 4.8 Engineering, science and labs

The labs give players tools: robots to hack, cameras to watch, drones to fly, grenades to mix. The reactor is the most dangerous room on campus.

#### V-INT-043 · Bechtel Innovation Design Center robots
**Requirement.** The Bechtel Innovation Design Center (`bechtel`) has its two-storey high-bay makerspace with benches, machines and the second-floor design studio mezzanine. Six robots stand in the high bay; a player hacks one by holding use on it for 5 s (interrupted by damage), after which it follows that player and fights for them for 120 s or until destroyed (150 health), and the player can send it at a marked target with the use key while aiming. A hacked robot can be re-hacked by an enemy in 8 s. Robots respawn in the high bay 90 s after they are destroyed. The six-wheeled delivery robots (the Moonship model in `src/moonship/`) roam campus making deliveries only in Free Roam, where they cannot be hacked; in combat modes they stand at their charging spots around campus and can be hacked the same way.
**Acceptance.**
- [cpu] A shared-rules test hacks a robot, confirms it follows, attacks enemies only, obeys a send order, expires after 120 s, can be re-hacked by an enemy in 8 s and respawns after 90 s.
- [gpu] Side-by-side shot of the high bay against a BIDC reference photo with robots in place.
**Priority** P1 · **Depends on** V-INT-026, V-INT-008

#### V-INT-044 · Lawson Computer Science security terminals
**Requirement.** Lawson (`lawson`, `hotspots/lib/alt-academic-eng-int-lawson.js`) has its SE lobby, the double-height CS Commons with its S-curve cove, galleries and maple stair, and computer labs on its upper floors. Four terminals in the labs let a player take over the campus security cameras for 20 s: the screen shows any of the 24 fixed cameras across campus, and every enemy a camera sees is marked for the player's team for 6 s; 120 s cooldown per terminal. Cameras can be shot out (§5) and stay out until the match resets.
**Acceptance.**
- [cpu] A shared-rules test uses a terminal and confirms only enemies in a working camera's view cone are marked; a shot-out camera marks nothing.
- [gpu] Shot of the camera-feed view and side-by-side of the Commons against `reference/alt/lawson/interior/`.
**Priority** P1 · **Depends on** V-INT-026, V-INT-008

#### V-INT-045 · Neil Armstrong Hall of Engineering
**Requirement.** Armstrong Hall (`arms`, `hotspots/lib/alt-academic-eng-int-arms.js`) has its full-height glass atrium with the Apollo command module replica hung under the skylight, the open steel stair, and engineering labs and classrooms on all three floors. A lab beside the atrium holds two "Moon boot" stations: using one for 2 s gives jump height +35% for 45 s (a boost, under the stacking rule).
**Acceptance.**
- [cpu] A shared-rules test confirms the jump height and duration.
- [gpu] Side-by-side shot of the atrium and capsule against `reference/alt/arms/interior/`.
**Priority** P2 · **Depends on** V-INT-026, V-INT-008

#### V-INT-046 · Hall of Data Science and AI drones
**Requirement.** The Hall of Data Science and AI (`dsai`) has its renovated atrium, labs and classrooms. Its lab holds three recon drones; a player who takes one flies it for up to 30 s from a first-person drone view (the player's body stays where it was, vulnerable), marking enemies it looks at for their team; the drone has 30 health and can be shot down. Each drone returns to its rack 60 s after use.
**Acceptance.**
- [cpu] A shared-rules test flies a drone, marks an enemy, confirms the 30 s limit and the shoot-down, and confirms the operator's body can be damaged meanwhile.
**Priority** P2 · **Depends on** V-INT-026

#### V-INT-047 · The PUR-1 reactor
**Requirement.** The PUR-1 research reactor sits where it really is, in the basement of Brown Family Hall (the old Electrical Engineering Building, the `bhee` module), historically referred to as under the Duncan Annex. It has a control room with consoles behind a locked steel door, and the reactor hall with the open pool, the blue-glowing core at the bottom and a walkway round the pool rail. Standing on the pool walkway deals 5 damage per second (radiation) and shows a dosimeter on the HUD; the hall is a search and destroy bomb site and holds the highest-tier battle royale loot. The reactor core never breaks (§5).
**Acceptance.**
- [cpu] A shared-rules test confirms 5 damage per second on the walkway volume and none outside it; the reactor's position lies inside the `bhee` footprint.
- [gpu] Shot of the reactor hall showing the glowing core through the water.
**Priority** P1 · **Depends on** V-INT-026, V-INT-012

#### V-INT-048 · Chemistry labs
**Requirement.** Wetherill Laboratory of Chemistry (`wetherill`) and Brown Laboratory of Chemistry (`brown`) each have teaching labs with fume hoods and benches. Using a fume hood for 4 s produces one smoke grenade or one flashbang (alternating per hood), with a per-player limit of 2 grenades carried from labs and a 60 s per-hood cooldown.
**Acceptance.**
- [cpu] A shared-rules test confirms the grenade type, the carry limit and the cooldown.
**Priority** P2 · **Depends on** V-INT-026

#### V-INT-049 · Birck Nanotechnology Center clean room
**Requirement.** The Birck Nanotechnology Center (`birck`) has a gowning room and a clean room behind an air shower. A player who puts on a clean-room suit (3 s) hides their nameplate beyond 10 m and does not appear on any reveal effect for 60 s, while moving 10% slower.
**Acceptance.**
- [cpu] A shared-rules test confirms the nameplate range, the reveal exemption, the speed reduction and the 60 s duration.
**Priority** P2 · **Depends on** V-INT-026

#### V-INT-050 · Class of 1950 Lecture Hall
**Requirement.** CL50 (`cl50`, `hotspots/lib/alt-academic-eng-int-cl50.js`) has its curved concourse, the 474-seat Lecture Hall 224 with stage, chalkboards and coffered ceiling, and the second-floor lobby behind the bronze curtain wall. The projection screen shows the live match map and score.
**Acceptance.**
- [gpu] Side-by-side shot of Lecture Hall 224 against `reference/alt/cl50/interior/`, and a shot of the screen showing the live map.
**Priority** P2 · **Depends on** V-INT-008

#### V-INT-051 · Wade Utility Plant
**Requirement.** The Walter W. Wade Utility Plant (`ae-wade`) has its tall boiler hall with boilers, catwalks and pipe runs, and a switchgear room. Destroying the switchgear (500 health, explosives and sustained fire) cuts power across campus for 90 s: street lamps and building lights go dark, elevators stop at the nearest floor, automatic doors stand open, Lawson's camera terminals and WALC's study terminals stop working, and only emergency lights stay on. The switchgear repairs itself after the outage.
**Acceptance.**
- [cpu] A shared-rules test destroys the switchgear and confirms every listed effect starts on that tick and ends 90 s later.
- [gpu] A night shot of Memorial Mall before and during an outage.
**Priority** P2 · **Depends on** V-INT-020, V-INT-026

### 4.9 Athletics and recreation

The sports buildings are arenas: wide open floors, stands to shoot from, catwalks and concourses to circle.

#### V-INT-052 · France A. Córdova Recreational Sports Center
**Requirement.** The CoRec (`cordova`) has its lobby, the climbing wall in the east glass box (climbable by holding forward on its holds, reaching the upper running track), basketball courts, the elevated running track and the weight room. Using a weight-room station for 3 s gives "Pumped": melee damage +50% and weapon swap 25% faster for 45 s.
**Acceptance.**
- [cpu] A shared-rules test climbs the wall from floor to track and confirms the Pumped boost values.
- [gpu] Side-by-side shot of the climbing wall against a CoRec reference photo.
**Priority** P1 · **Depends on** V-INT-026, V-INT-008

#### V-INT-053 · Morgan J. Burke Boilermaker Aquatic Center
**Requirement.** The Aquatic Center (`aquatic`) has the competition pool, the diving well with 1 m and 3 m springboards and 5, 7.5 and 10 m platforms, and spectator stands. Players swim in its water (slower movement, no weapon use while submerged, breath for 20 s underwater); bullets lose all damage 1.5 m under water.
**Acceptance.**
- [cpu] A shared-rules test confirms swimming speed, the weapon lock underwater, the breath timer and that hitscan stops doing damage beyond 1.5 m depth.
**Priority** P2 · **Depends on** V-INT-026

#### V-INT-054 · TREC, Lambert Fieldhouse and Holloway Gymnasium
**Requirement.** TREC (`trec`) has its indoor turf field under the long-span roof; Lambert Fieldhouse (`lambert`) has its 1937 gym floor and stands; Holloway Gymnasium, inside Mackey's north wing, has its volleyball court and stands. Each is a large open arena room with cover added by the mode (stacked mats, bleachers).
**Acceptance.**
- [cpu] Capsule paths reach each floor; each interior has a nav-covered floor area matching its real court or field within 10%.
**Priority** P2 · **Depends on** V-INT-009

#### V-INT-055 · Mackey Arena
**Requirement.** Mackey Arena (`mackey`) has its outer concourse ring with concession stands (heal counters: 40 health in 1.5 s, 30 s cooldown) and trophy alcoves, 16 vomitory portals, the seating bowl with 16 aisle stairs down to the sunken Keady Court, the lighting catwalk under the dome and the centre-hung jumbotron. The jumbotron shows the live scoreboard and replays of eliminations; Keady Court is a king-of-the-hill objective in modes that use one.
**Acceptance.**
- [cpu] Capsule paths reach the court, every portal and the catwalk; the concession counters heal 40 in 1.5 s.
- [gpu] A shot from the upper bowl with the jumbotron showing the live scoreboard.
**Priority** P1 · **Depends on** V-INT-026, V-INT-008

#### V-INT-056 · Ross-Ade Stadium
**Requirement.** Ross-Ade Stadium (`ross-ade`) has its concourses under the stands, the West Tower with its suites and press box (a long sightline over the field), the locker rooms and tunnel to Rohrman Field, and the south end zone building. The press box is the best sniper nest on the south campus, reachable by two stairs and an elevator.
**Acceptance.**
- [cpu] Capsule paths reach the field from the tunnel and the press box from the concourse by both stairs.
- [gpu] Shot from the press box over the field.
**Priority** P1 · **Depends on** V-INT-009, V-INT-014

### 4.10 Armory, safety and administration

The rest of the landmark list is the campus's working buildings: the Armory where the weapons are, the places that keep students safe, the administration building and the music halls. Each gives the game something no other building does.

#### V-INT-057 · The Armory
**Requirement.** The Armory (`armory`) has its south vestibule, east, west and north entrances, the 50.4 by 73.1 m column-free drill hall under 11 white steel trusses with the clerestory and the north fan window, and the second-floor ROTC Gallery reached by twin stairs. A weapons cage behind a lockable door holds a full set of primary weapons, ammunition refills and armour vests (respawning every 60 s); in battle royale it holds high-tier loot.
**Acceptance.**
- [cpu] A shared-rules test takes every item from the cage and confirms the 60 s respawn.
- [gpu] Side-by-side shot of the drill hall against `reference/hifi-v2/interiors/armory/`.
**Priority** P1 · **Depends on** V-INT-026, V-INT-008

#### V-INT-058 · Student Health Center
**Requirement.** The Purdue University Student Health Center (PUSH) has its waiting room, exam rooms and pharmacy counter. Its four exam beds heal fully in 4 s and give "Treated": damage taken -10% for 45 s, with a 60 s per-player cooldown shared with the dining courts; the pharmacy counter gives one medkit (carryable, heals 50 in 3 s) every 45 s.
**Acceptance.**
- [cpu] A shared-rules test confirms the bed heal, the boost, the shared cooldown and the medkit.
**Priority** P1 · **Depends on** V-INT-026, V-INT-029

#### V-INT-059 · Campus police and fire stations
**Requirement.** The campus police station (the real Purdue University Police Department building, signed "Folk Police Department" from `data/names.json`) has a front desk, offices and a locker room holding armour and pistol ammunition, and keycards that open locked doors (V-INT-012); in Sandbox it is the base of the unnamed Campus Defence force (§9), and in Free Roam it is where the unarmed patrol cars in Folk Police Department livery start. The fire station (signed "Folk Fire Department") has its apparatus bay with the fire engine (§10) and extinguishers that put out fires and clear smoke.
**Acceptance.**
- [cpu] A shared-rules test takes armour and a keycard from the police lockers and opens a locked door with the keycard; in Free Roam the lockers hold no armour or ammunition.
- [cpu] A data check confirms the station signs read the stand-in names from `data/names.json`.
**Priority** P2 · **Depends on** V-INT-012, V-INT-026

#### V-INT-060 · Hovde Hall of Administration
**Requirement.** Hovde Hall (`hovde`) has its entrance hall, grand stair, and the president's suite on the upper floor, unnamed and generic. In Free Roam and Sandbox the president's suite is a quest hub where an unnamed, unharmable quest giver hands out campus-wide quests (§9): non-combat quests in Free Roam, combat quests in Sandbox; in matches its records room has 2 terminals that work like WALC's.
**Acceptance.**
- [cpu] Capsule paths reach the president's suite; the quest-hub marker exists in Free Roam and Sandbox only.
**Priority** P2 · **Depends on** V-INT-035

#### V-INT-061 · Elliott Hall of Music and the Hull Band Complex
**Requirement.** Elliott Hall of Music (`elliott`) has its lobby and the large concert hall with stage, orchestra seats and balconies; inside the hall, footsteps and gunfire carry twice as far for everyone. The Hull "All-American" Marching Band Complex (`hull-band`, signed "Hulme Marching Band Complex" from `data/names.json`) has its rehearsal hall and, on display, a big bass drum: striking it with the hammer or melee gives the striker's whole team "Rally" (movement +10% for 30 s, 180 s team cooldown) and is heard campus-wide.
**Acceptance.**
- [cpu] A shared-rules test confirms the doubled sound radius inside Elliott's hall volume, and the Rally boost and team cooldown.
- [gpu] Side-by-side shot of Elliott's hall against `reference/alt/elliott/interior/`.
**Priority** P2 · **Depends on** V-INT-026, V-INT-008

### 4.11 The airport

Purdue University Airport (KLAF) sits on the southwest edge of the map. Its terminal, hangars and tower are where players go to fly, and they read as a real working airport on the inside as well as from the air.

#### V-INT-062 · Airport terminal
**Requirement.** The Purdue University Airport terminal (`airport-terminal`) has its entrance hall with the Block P floor, the corridor, the gate lounge with airside windows and the barrel-roofed hangar hall, matched to the photographs in `reference/alt/airport-terminal/`. Its airside doors lead onto the apron where the flyable aircraft wait (§10), and the gate lounge is the airport's spawn area in modes that use it.
**Acceptance.**
- [cpu] A capsule path runs from the landside entrance through the terminal to the apron.
- [gpu] Side-by-side shots of the entrance hall and the gate lounge against their reference photos.
**Priority** P1 · **Depends on** V-INT-008

#### V-INT-063 · Hangars
**Requirement.** Hangar 4 (`airport-hangars`), with its exposed zig-zag roof trusses and eight-leaf sliding door wall, and Hangars 5, 6 and 6W have open bays with aircraft, maintenance stands, tool carts and the turbofan lab, as in the hangar photographs. Their doors open to let aircraft roll out (§10).
**Acceptance.**
- [gpu] Side-by-side shot of Hangar 4's bay against `reference/alt/airport-hangars/hangar-interior-twin.jpg`.
- [cpu] Hangar 4's door wall opens wide enough for the widest flyable aircraft to taxi out.
**Priority** P2 · **Depends on** V-INT-011

#### V-INT-064 · Control tower
**Requirement.** The control tower (`airport-tower`) has its base building, a stair up the shaft, and the octagonal cab with consoles and outward-raked glazing. A radar console in the cab shows every aircraft and moving vehicle within 2 km on the user's team map for 10 s (90 s cooldown).
**Acceptance.**
- [cpu] A shared-rules test confirms vehicles within 2 km are revealed and those beyond are not.
- [gpu] Side-by-side shot of the cab against `reference/alt/airport-tower/tower-cab-interior.jpg`.
**Priority** P2 · **Depends on** V-INT-026

#### V-INT-065 · Holleman-Niswonger Simulator Center
**Requirement.** The Holleman-Niswonger Simulator Center (`airport-niswonger`) has its simulator bays; sitting in a simulator starts a solo flight-practice session in any aircraft (§10) over an empty copy of the airfield, from which the player returns to the same seat.
**Acceptance.**
- [cpu] A test enters and leaves a simulator session and confirms the player returns to the seat with the same health and inventory.
**Priority** P2 · **Depends on** V-INT-026

#### V-INT-066 · Every landmark interior is listed and built
**Requirement.** The landmark effects table and the landmark interior list hold exactly the interiors of §4.5 to §4.11 (31 landmarks), and each is built as a hand-built interior that passes its own requirement; any further building given a hand-built interior is added to the table with a purpose before it ships.
**Acceptance.**
- [cpu] A data check compares the landmark list with the modules that declare a hand-built interior and fails on any landmark without one or any hand-built interior without a table entry.
**Priority** P1 · **Depends on** V-INT-026, V-INT-008

## 5. Destruction

Gunfire chews up the campus. Windows burst into glittering shards, a wooden door splinters under three blows of the rivet hammer, a grenade blows a ragged hole through the brick wall of a classroom building and the next fight goes through it. Bus shelters, kiosks and fences come down completely. The landmarks are tougher: shoot the Union or the Bell Tower and the stone chips, glass breaks and scorch marks spread, but they stay standing, because the campus has to stay recognisable. Everything that breaks breaks the same way for every player, decided by the server, and the campus is whole again at the start of every match.

### 5.1 Scope and materials

Every surface has a material, and the material decides what a bullet, a hammer or a grenade does to it. Thin things break; heavy structure only scars.

#### V-DES-001 · Destruction scope
**Requirement.** Walls, windows, doors, props and small structures break into chunks; large landmarks scar (V-DES-012) but never collapse; no building of any size fully collapses and nothing that holds up a floor or a roof is removed; all destruction is server-authoritative; the world resets at the start of each match. The breakable set is exactly what §5.2 lists, what never breaks is exactly V-DES-005, and which causes of destruction each mode allows is V-DES-038.
**Acceptance.**
- [cpu] A data check classifies every collider in the Collision bake as breakable (with a material and health) or permanent, and confirms every permanent collider is in a V-DES-005 class.
**Priority** P0 · **Depends on** V-DES-002, V-DES-005

#### V-DES-002 · Material classes
**Requirement.** Every breakable piece has one of these materials, with these defaults: glass (pane 10 health, shatters on one bullet; curtain-wall tile 40), drywall partition (300 health per 1 m² panel), wood (doors 400, furniture 60 to 200, fences 150 per section), brick and block masonry (1,500 per wall panel; bullets alone do 5% damage), concrete and limestone trim (chips only, never breaks), thin metal (signs, railings, bins: 200, bends then drops), heavy metal (lamp posts, hydrants: 800, falls over), fabric and plastic (tents, stalls, chairs: 50) and foliage (hedges and trees: never break, shed leaves). Materials map onto the existing collider surfaces (`concrete`, `wood`, `metal`, `stone`, `brick`, `glass`) plus the new ones.
**Acceptance.**
- [cpu] A data check confirms every breakable piece has a material and health within the class default ±50%, and every collider surface tag maps to a material class.
**Priority** P0 · **Depends on** none

#### V-DES-003 · Damage model
**Requirement.** Each breakable piece has health; damage to it is the attack's base damage times a material multiplier: bullets 1.0 on glass, wood, drywall and fabric and 0.05 on masonry; shotgun pellets 1.5 on wood and drywall; the rivet hammer 4.0 on wood and drywall and 1.0 on masonry; explosives deal blast damage with linear falloff to their radius at 1.0 on everything breakable and 0.5 on landmark facades (as damage stages, V-DES-012); vehicles deal impact damage of mass × speed² / 2,000 on contact. Pieces show damage before they break: cracks on glass at 50%, splinters on wood, chunked holes in masonry at 33% and 66%.
**Acceptance.**
- [cpu] A shared-rules table test applies every weapon class to every material and checks the hits-to-break counts (e.g. a wood door breaks in 3 hammer blows, a masonry panel in 1 grenade at the centre, never by 100 rifle bullets alone).
- [gpu] Shots of glass, wood, drywall and masonry at each damage stage.
**Priority** P0 · **Depends on** V-DES-002

#### V-DES-004 · Bullet penetration
**Requirement.** Bullets pass through glass (losing 10% damage), drywall (losing 40%), wood doors and furniture (losing 50%) and thin metal (losing 70%), and stop at masonry, concrete, stone, heavy metal and the ground. Penetration is decided by the server's hitscan with the same rules in client prediction, leaves a hole decal on both faces, and damages the piece it passes through.
**Acceptance.**
- [cpu] A hitscan test fires through each material and confirms the damage left on the far side and the stop at masonry; server and client prediction agree on 10,000 random shots.
**Priority** P1 · **Depends on** V-DES-002

#### V-DES-005 · What never breaks
**Requirement.** These never break, move or lose their colliders: the terrain (explosions leave scorch decals and no craters), roads, paths and plazas, floor slabs, stairs, ramps and roofs of every building, structural columns and load-bearing cores, elevator shafts, the outer walls and main structure of every landmark in V-DES-013, trees and hedges, water surfaces and fountain basins, the PUR-1 reactor core, the world boundary, quest givers and the Union's Sandbox safe zone, spawn rooms during spawn protection, and mode objectives while a mode marks them as protected.
**Acceptance.**
- [cpu] A test applies 10,000 maximum-damage explosions across the map in a headless world and confirms no permanent collider is removed or moved and the nav grid is still connected from every spawn.
**Priority** P0 · **Depends on** none

#### V-DES-038 · Destruction by mode
**Requirement.** In free-for-all, team deathmatch, search and destroy, battle royale, last stand and Sandbox every cause of damage (bullets, the rivet hammer, explosives, vehicles) breaks pieces by V-DES-003. Free Roam has no weapons, so players cause no destruction there except with vehicles: a vehicle at 20 km/h or more knocks over and breaks props (V-DES-011), fences and glass panes of small structures, and nothing else (no doors, wall panels, partitions or landmark damage stages). Destruction in every mode is decided by the server.
**Acceptance.**
- [cpu] A shared-rules test in Free Roam drives a vehicle into a bin, a bench, a fence, a bus-shelter pane, a door and a wall panel at 40 km/h and confirms only the first four break; the same test in Sandbox breaks all six.
- [cpu] A test confirms no damage event of any other cause reaches a breakable piece in Free Roam.
**Priority** P1 · **Depends on** V-DES-001, V-DES-003

### 5.2 What breaks and how

Destruction is built from a few kinds of breakable piece: glass, doors, wall panels, partitions, small structures and props, plus scars on landmarks. Each piece has a material, a health value and a defined way of breaking, and a hole always opens onto a room, never onto the void.

#### V-DES-006 · Windows and glass
**Requirement.** Every window pane, glass door, storefront and curtain-wall tile on every building breaks: single panes shatter on one bullet, curtain-wall tiles after 40 damage, each break dropping shards and leaving an empty frame that bullets, sight and thrown objects pass through. A broken window at 1.2 m sill height or less can be vaulted through; a broken storefront becomes a doorway. Parallax and clear window glass both break.
**Acceptance.**
- [cpu] A data check confirms every glass surface in the exterior and interior meshes has a matching breakable glass piece; a shared-rules test vaults a capsule through a broken 0.9 m-sill window.
- [gpu] A clip of a WALC colonnade window shattering under fire.
**Priority** P0 · **Depends on** V-DES-003

#### V-DES-007 · Doors
**Requirement.** Wood doors break into 4 to 8 splinters after 400 damage, glass doors shatter like glass, steel doors dent and break only to explosives (1,200 health), and hangar and roll-up doors buckle but never break. A broken door's opening is permanently open for movement, nav and sight until the match resets.
**Acceptance.**
- [cpu] A shared-rules test breaks each door type and confirms the opening is free on that tick for movement and nav.
**Priority** P0 · **Depends on** V-DES-003

#### V-DES-008 · Exterior walls of ordinary buildings
**Requirement.** The exterior walls of every non-landmark building are divided into breakable panels, one per facade bay and floor (at most 3.5 m wide and one storey high), excluding corner piers, columns and the panels directly under a roof's bearing line. A broken panel leaves a ragged hole with exposed brick or block edges, rebar where the wall is concrete, and a rubble pile below, and opens a passage for movement and nav where its bottom is within 0.4 m of the floor. Walls never lose more than 60% of a facade's panels per floor; past that, remaining panels on that floor become permanent so the building still reads as standing.
**Acceptance.**
- [cpu] A data check over every ordinary building confirms panel sizes, the excluded piers and the 60% rule; a shared-rules test breaks a ground-floor panel and walks a capsule through.
- [gpu] Shots of an ordinary brick building before and after a grenade breaches a ground-floor panel.
**Priority** P1 · **Depends on** V-DES-003, V-DES-015

#### V-DES-009 · Interior partitions
**Requirement.** Interior partition walls of room-kit interiors and the non-structural walls of landmark interiors are drywall or block panels, 1 m wide and floor to ceiling, that break under the hammer (2 blows per drywall panel), explosives, vehicles and sustained fire (8 rifle magazines into one block panel). Corridor walls, classroom walls and dorm walls break; stair cores, elevator shafts and fire walls do not.
**Acceptance.**
- [cpu] A shared-rules test breaks a drywall panel with 2 hammer blows and a block panel with explosives, and confirms a stair-core wall is permanent.
**Priority** P1 · **Depends on** V-DES-003

#### V-DES-010 · Small structures collapse
**Requirement.** Small structures collapse fully when enough of their supports break: bus shelters (signed with the fictional "Folktown Transit" name from `data/names.json`), bike shelters, blue-light emergency phone towers, information kiosks, food stalls and tents, construction trailers and site fencing (`ctx-construction`), garden sheds, gazebos and pergolas, the greenhouse panes of the Horticulture greenhouse and Life Science Ranges (panes only), scoreboards at practice fields, and wooden or chain-link fences. A collapse plays over 1 to 2 s as its pieces fall under gravity and settle into debris.
**Acceptance.**
- [cpu] For each structure type, a shared-rules test breaks its supports and confirms every piece of it is removed or settled with no piece left floating.
- [gpu] A clip of a bus shelter collapsing under a grenade.
**Priority** P1 · **Depends on** V-DES-014

#### V-DES-011 · Props
**Requirement.** Street and interior props react to damage and contact: bins, cones and chairs tip and roll when pushed, shot or blasted; benches, tables and bookshelves break into pieces; bikes fall and their racks bend; signs and lamp posts bend and fall (lamp posts going dark at night); fire hydrants break and spray water for 30 s; vending machines break open and drop one snack (heals 15); parked cars take damage per §10. Props knocked over stay where they come to rest until the match resets.
**Acceptance.**
- [cpu] A shared-rules test applies damage to each prop class and checks its broken or knocked state, collider change and, for the hydrant and vending machine, the effect.
**Priority** P1 · **Depends on** V-DES-003

#### V-DES-012 · Landmark damage stages
**Requirement.** Landmark facades in V-DES-013 take damage in three visible stages per facade section (pristine, scarred, battered), driven by accumulated explosive and impact damage: scarred adds chipped stone, bullet pocks and scorching; battered adds broken cornice and parapet pieces, shell holes that do not go through and blackened window openings. Their windows, doors and interior partitions break normally; their outer structure never opens a hole.
**Acceptance.**
- [cpu] A shared-rules test applies explosive damage to a facade section and confirms the stage transitions at their thresholds and that no collider of the outer structure changes.
- [gpu] Shots of the Union's south face pristine, scarred and battered.
**Priority** P0 · **Depends on** V-DES-003

#### V-DES-013 · Which buildings are landmarks for destruction
**Requirement.** The damage-only landmark list holds at least: the Bell Tower, the Purdue Memorial Union and Union Club Hotel, Hovde Hall, Elliott Hall of Music, University Hall, Stewart Center, WALC, Hicks's pavilion, the Armory, Mackey Arena, Ross-Ade Stadium, Lambert Fieldhouse, Cary Quadrangle's Gate Tower and wings, the Engineering Fountain, Loeb Fountain, Neil Armstrong Hall, the Gateway to the Future arch, the airport control tower and terminal, and every building with a hand-built landmark interior in §4. Every other building follows V-DES-008.
**Acceptance.**
- [cpu] A data check confirms every listed module id is flagged damage-only and every other building has breakable wall panels.
**Priority** P0 · **Depends on** V-DES-012

#### V-DES-014 · No floating pieces
**Requirement.** Small structures, props stacked on others and wall panels above a broken panel follow a support graph: a piece whose supports are all gone falls on the same tick it loses its last support. Wall panels of ordinary buildings are supported by the slab above as well as the panel below, so a broken ground-floor panel never drops the wall above it.
**Acceptance.**
- [cpu] A randomized test breaks 10,000 random pieces in a headless world and confirms after every break that no breakable piece is left without a supported path to a permanent collider.
**Priority** P1 · **Depends on** none

#### V-DES-015 · Something behind every hole
**Requirement.** Behind every breakable exterior panel and window there is a real room (a landmark interior or a room-kit interior, §4), so a breach never shows a void; the interior meshes behind a panel are built before that panel can be seen breaking (the lazy build reaches the building when a player comes within its radius).
**Acceptance.**
- [cpu] A check confirms every breakable exterior panel has an interior box behind it within 0.6 m.
- [gpu] Shots through 20 breached walls on random ordinary buildings show furnished rooms.
**Priority** P0 · **Depends on** V-INT-002

#### V-DES-016 · Breaching tools
**Requirement.** The rivet hammer is the breaching tool: it breaks a wood door in 3 blows, a drywall panel in 2 and a masonry panel in 12. Explosives from §7's weapons (grenades, launchers, breaching charges) break masonry panels within 2 m of their blast, and vehicles break glass, fences, props, small structures and doors they hit at 20 km/h or more.
**Acceptance.**
- [cpu] A shared-rules test confirms the hammer counts, the explosive breach radius and the vehicle speed threshold.
**Priority** P1 · **Depends on** V-DES-003

### 5.3 Debris, decals and sound

A break has to look and sound like the material it came from. Debris, decals and sound sell it, and each has a hard cap so that a long firefight never runs the frame rate down.

#### V-DES-017 · Debris, dust and rubble
**Requirement.** Each break throws 2 to 12 chunks of its material (glass shards, splinters, brick chunks, drywall pieces), simulated on the client only and never colliding with players or affecting shots, plus a dust puff for masonry and drywall. Chunks settle and fade after 20 s; at most 300 chunks are live, the oldest removed first. Where masonry breaks, a low rubble pile (0.3 m or less) is left as a decal mesh that players walk over without a collider.
**Acceptance.**
- [cpu] A client test triggers 1,000 breaks and confirms the live chunk count never exceeds 300 and every chunk is removed within 25 s.
- [gpu] A clip of a masonry breach shows chunks, dust and the rubble pile.
**Priority** P0 · **Depends on** none

#### V-DES-018 · Decals
**Requirement.** Bullets leave material-matched hole decals (cracked glass, splintered wood, pocked brick and stone, dented metal); explosions leave scorch decals on walls and ground. Decals sit flush on the surface, survive until the match resets or until the 1,024-decal ring buffer recycles the oldest, and disappear with the piece they sit on when it breaks.
**Acceptance.**
- [cpu] A client test places 5,000 decals and confirms the count never exceeds 1,024 and that a broken piece's decals are removed.
- [gpu] Shots of each decal type at 2 m.
**Priority** P1 · **Depends on** none

#### V-DES-019 · Destruction audio
**Requirement.** Every material has its own break, crack and debris sounds (at least 3 variations each): glass burst and tinkle, wood splinter, drywall crunch, brick crash and rumble, metal bend and clang. Large breaks are heard to 150 m, small ones to 40 m, with interior occlusion (V-INT-021).
**Acceptance.**
- [cpu] A data check confirms every material has at least 3 sounds per event type.
- [human] Owners judge that each material sounds like itself.
**Priority** P2 · **Depends on** V-DES-002

### 5.4 Server authority and netcode

Online, the server decides what is broken. Every client sees the same holes at the same moment, a player who joins late sees the campus as it is, and the bandwidth needed for this fits inside the multiplayer budget in §12.

#### V-DES-020 · Server-authoritative destruction
**Requirement.** Online, only the server decides that a piece took damage or broke, using its own hit checks; clients never send damage or breaks. The client may play a glass shatter immediately on its own predicted hit for responsiveness, and undoes it within 0.5 s if the server does not confirm; every other break appears only when the server's snapshot says so.
**Acceptance.**
- [cpu] A test client that sends forged break messages changes nothing on the server; `pnpm net:abuse` includes the case.
- [cpu] A netcode test with 150 ms round trip confirms an unconfirmed predicted shatter is reverted within 0.5 s.
**Priority** P0 · **Depends on** none

#### V-DES-021 · Stable piece ids in the Collision bake
**Requirement.** Every breakable piece has a stable id assigned deterministically in the Collision bake, with its material, health, collider, support links and nav cells; the bake's sha256 world id covers the breakable layer, so a client with different pieces cannot join. The breakable layer adds at most 4 MB to the packed bake.
**Acceptance.**
- [cpu] Baking twice gives identical piece ids and bytes; the bake check verifies breakable colliders against the live physics world within 1 mm; the packed size growth is 4 MB or less.
**Priority** P0 · **Depends on** V-DES-002

#### V-DES-022 · Destruction events in snapshots
**Requirement.** Snapshots carry a destruction event for each piece whose state changes (piece id, new state or damage stage, impulse direction and a seed for the client's debris), reliably delivered even if snapshots are lost: a client that misses one receives the change in a later snapshot. Damage below a break or stage threshold is not sent.
**Acceptance.**
- [cpu] A codec test round-trips destruction events; a lossy-link test with 10% snapshot loss confirms every client ends with the server's destruction state.
**Priority** P0 · **Depends on** V-DES-021

#### V-DES-023 · Joining a match in progress
**Requirement.** A player who joins or reconnects mid-match receives the full destruction state (a compressed bitset of broken pieces plus damage stages) before they spawn, in 64 KB or less even after a match with 20,000 broken pieces.
**Acceptance.**
- [cpu] A test breaks 20,000 random pieces, joins a new client and confirms its state equals the server's and the transfer is 64 KB or less.
**Priority** P0 · **Depends on** V-DES-022

#### V-DES-024 · Colliders and prediction stay in step
**Requirement.** When a piece breaks, its collider leaves the server's world and the client prediction world on the same simulation tick, so movement prediction through a fresh hole never rubber-bands; pieces that fall (support graph) are removed at the tick they lose support, and debris never collides.
**Acceptance.**
- [cpu] A netcode test runs a player through a hole on the tick after it opens at 150 ms round trip and confirms zero prediction corrections larger than 1 cm.
**Priority** P0 · **Depends on** V-DES-021

#### V-DES-025 · Lag compensation sees the world as it was
**Requirement.** The server judges each shot against the destruction state at the tick the shooter was drawing (within the 350 ms rewind), so a shot fired through a window that the shooter saw broken counts, and a shot at a wall that broke after the shooter fired is stopped.
**Acceptance.**
- [cpu] A lag-compensation test fires through a piece that broke 100 ms before and 100 ms after the shooter's view tick and confirms the correct hit results.
**Priority** P1 · **Depends on** V-DES-024

#### V-DES-026 · Navigation updates
**Requirement.** A break that opens a passage opens the matching cells on the server's nav grid and the single-player nav grid within 1 s, and a piece that falls into a passage does not block it (debris has no collider); bots plan through new openings.
**Acceptance.**
- [cpu] A test breaks a wall panel between two rooms and confirms a nav path through it exists on both grids within 60 ticks.
**Priority** P1 · **Depends on** V-DES-021

#### V-DES-027 · Bots use destruction
**Requirement.** Bots and the hostile private-military-company NPCs of the combat quests (§9) shoot through glass, drywall and wood at targets they can see or hear behind them, use the hammer or explosives to breach a locked door or a wall when that is their shortest route, and stop treating a piece as cover once it breaks.
**Acceptance.**
- [cpu] A headless bot test places a target behind a drywall wall and confirms the bot fires through it; a second test confirms a bot breaches a locked door on its route.
**Priority** P2 · **Depends on** V-DES-026, V-DES-004

#### V-DES-028 · One set of destruction rules
**Requirement.** Single-player runs on the same TypeScript rules as online play, destruction included, from `packages/sim`; destruction is implemented once and never in Saltline's original single-player code. That original single-player code stays in the repo, unused for destruction, until an owner plays both builds and signs off that the feel matches; after that sign-off it is deleted.
**Acceptance.**
- [cpu] A golden trace of a scripted destruction sequence gives identical piece states in single-player and on the server.
- [cpu] A repo check finds no destruction code outside `packages/sim` and its renderers, and, once the sign-off is recorded, no Saltline original single-player rules code.
- [human] An owner plays the TS-rules single-player build and the original Saltline single-player build and signs off that the feel matches.
**Priority** P0 · **Depends on** V-DES-020

#### V-DES-029 · Bandwidth budget
**Requirement.** Destruction adds no more than 2 KB/s per client on average and 8 KB/s at peak (100 breaks in one second) to the server's outgoing traffic.
**Acceptance.**
- [cpu] `pnpm net:soak` with a scripted destruction storm measures per-client destruction bytes against both limits.
**Priority** P1 · **Depends on** V-DES-022

### 5.5 Reset and persistence

Damage lasts as long as the match does. Every match starts from an intact campus. Free Roam and Sandbox have no match boundary, so they repair themselves over time and never turn into rubble for good, and Sandbox's world controls can reset all destruction at once. In Free Roam nobody carries a weapon, so only vehicles break things, and only small things.

#### V-DES-030 · Every match starts whole
**Requirement.** At the start of every match the server restores every piece to full health and every landmark to pristine, and clients rebuild their visual state during the warm-up, within 1 s on the server and 2 s on the M1 baseline, with no hitch over 50 ms.
**Acceptance.**
- [cpu] A test breaks 20,000 pieces, starts a new match and confirms the state equals a fresh world within 1 s.
- [perf] On the M1 baseline the client reset after 20,000 breaks has no frame over 50 ms.
**Priority** P0 · **Depends on** V-DES-021

#### V-DES-031 · Repair in Free Roam and Sandbox
**Requirement.** In Free Roam and Sandbox, which have no match boundary, a broken piece repairs itself 10 minutes after it broke when no player is within 60 m and none can see it; landmark damage stages fall back one stage per 10 minutes under the same rule. Sandbox's world controls include a destruction reset that restores every piece and every landmark stage at once, with the same server and client costs as V-DES-030.
**Acceptance.**
- [cpu] A shared-rules test confirms a piece repairs after 10 minutes only when unobserved, in both Free Roam and Sandbox, and that Sandbox's destruction-reset control restores everything within 1 s on the server.
**Priority** P2 · **Depends on** V-DES-030

#### V-DES-032 · Destruction survives a server drain
**Requirement.** The state file a server drain writes includes each Room's destruction state, and a restart that restores the Room restores it, so a deploy mid-match does not repair the campus.
**Acceptance.**
- [cpu] A drain-and-restore test with a broken world confirms identical destruction state after restart.
**Priority** P2 · **Depends on** V-DES-023

### 5.6 Performance

Destruction fits inside the performance floor in §2. The cost of each break, the cost of a whole storm of breaks and the cost on the server all have budgets that a test can measure.

#### V-DES-033 · Client cost of a break
**Requirement.** A single break costs at most 2 ms of main-thread time on the M1 baseline, including collider removal, mesh update, debris spawn and decal cleanup; breaking compiles no new shader program and creates no new material. Breakable pieces are drawn instanced or batched by material, so breakable geometry adds at most 60 draws to any view.
**Acceptance.**
- [perf] A benchmark breaks 200 pieces one per frame and reports the main-thread cost per break (2 ms or less) and the program count (unchanged).
- [cpu] A headless count confirms breakable geometry adds 60 draws or fewer from the 20 densest poses.
**Priority** P0 · **Depends on** V-DES-021

#### V-DES-034 · Mass destruction holds the frame rate
**Requirement.** With 100 breaks in one second in view, 300 live debris chunks and 16 players fighting, the game stays at 45 fps or better on the M1 baseline.
**Acceptance.**
- [perf] A scripted destruction storm in the Engineering Mall with 16 bots reports a 1% low of 45 fps or better.
**Priority** P0 · **Depends on** V-DES-033, V-DES-017

#### V-DES-035 · Server cost and memory
**Requirement.** On the game server, which runs on DanBot for live, dev and test, applying a break costs at most 0.2 ms, a full match of destruction (20,000 breaks) adds at most 20 MB per Room, and a Room of 16 players under a destruction storm keeps its late-tick rate no worse than the DanBot baseline without destruction (about 1% of Ticks late; occasional late Ticks are accepted, and never more than the 1.5% DanBot limit in §2 and §12).
**Acceptance.**
- [cpu] A server benchmark measures per-break time and per-Room memory after 20,000 breaks.
- [cpu] `pnpm net:soak` against the DanBot server with destruction storms in 4 Rooms reports a late-tick rate no higher than the same soak without destruction, and at most 1.5%.
**Priority** P1 · **Depends on** V-DES-021

#### V-DES-036 · Pre-fractured pieces
**Requirement.** Fracture patterns are made offline, not by runtime boolean cuts: each material and panel size has 4 or more pre-fractured variants (Voronoi or authored), picked deterministically per piece id, so every client shows the same break shape.
**Acceptance.**
- [cpu] A check confirms each material and size class has 4 or more variants and that two clients pick the same variant for the same piece id.
**Priority** P1 · **Depends on** V-DES-002

#### V-DES-037 · Destruction soak test
**Requirement.** An automated soak runs a 30-minute headless online match with 16 bots that destroy as much as they can, and checks that the server, every client and a late joiner agree on the destruction state, no collider is orphaned, the nav grid has no new islands beyond the broken areas, and memory stays flat after the first 5 minutes.
**Acceptance.**
- [cpu] The soak runs in `pnpm net:checks` (or its successor) and passes all four checks.
**Priority** P1 · **Depends on** V-DES-023, V-DES-026

## 6. Time, seasons and weather

The campus runs on West Lafayette's clock. A player who logs on at 7 am in January finds the sun just coming up behind the Union, frost on the lawns and the Engineering Fountain drained for the winter; at 9 pm in late April the street lamps light Memorial Mall and the crabapples are in blossom. When it snows in West Lafayette it snows on the game's campus, and the walks are ploughed and the lawns go white. A thunderstorm rolls in, lightning flashes over the Bell Tower and the rain drowns out footsteps. A host who wants a clear afternoon for a match can have one, and competitive playlists can pin clear weather for every match they run.

### 6.1 Clock and calendar

The world keeps West Lafayette's own time. Daylight, shadows, street lamps and the Bell Tower all follow the real clock and the real position of the sun and moon, and matches that need fixed conditions can override it.

#### V-WX-001 · Live local time
**Requirement.** By default the world clock follows the real local time of West Lafayette (`America/Indiana/Indianapolis`, Eastern time with daylight saving). Online, the server owns the world clock and sends it in every Room, so every player in a Room sees the same time within 1 s; single-player reads the computer's clock converted to that time zone.
**Acceptance.**
- [cpu] A unit test converts 20 UTC instants (including both daylight-saving changes) to world time and checks them.
- [cpu] A two-client netcode test confirms both clients' world clocks agree within 1 s.
**Priority** P0 · **Depends on** none

#### V-WX-002 · Per-match time override
**Requirement.** A room host or single-player can choose the match's time: Live (default), a fixed hour and date (the sun stays put), or an accelerated cycle where a full day lasts 24, 48 or 96 minutes. Modes may set their own default (search and destroy defaults to a fixed 16:00 so rounds are comparable), and the world controls of Free Roam and Sandbox let any player change time freely.
**Acceptance.**
- [cpu] A test applies each override and confirms the world clock, and that the search-and-destroy default is a fixed 16:00.
**Priority** P1 · **Depends on** V-WX-001

#### V-WX-003 · Sun position
**Requirement.** The sun's azimuth and elevation are computed continuously from the world date and time for the Bell Tower (about 40.427° N, 86.914° W) with the NOAA solar position algorithm and drive the sun light, the sky, haze and light shafts. Sunrise and sunset in the game happen within 2 minutes of the NOAA times for that day; the sun moves smoothly, never jumping between presets.
**Acceptance.**
- [cpu] A unit test compares azimuth and elevation with NOAA reference values at 48 date-times across a year within 0.5°, and sunrise and sunset within 2 minutes.
- [gpu] A time-lapse clip from 06:00 to 21:00 on 21 June shows the sun and shadows moving with no jumps.
**Priority** P0 · **Depends on** V-WX-001

#### V-WX-004 · Moon and stars
**Requirement.** The moon has its real phase and position for the date; it is drawn as a lit disc with its phase, and moonlight's intensity scales with phase (full moon gives the night preset's 0.27 strength, new moon a quarter of it). Stars are visible on clear nights and hidden by cloud; the glow of Lafayette sits on the east and south horizon.
**Acceptance.**
- [cpu] A unit test checks moon phase and position against an ephemeris for 12 dates within 1° and 5% illumination.
- [gpu] Night shots at full and new moon show the difference in moonlight and the disc's phase.
**Priority** P1 · **Depends on** V-WX-003

#### V-WX-005 · A continuous sky
**Requirement.** The sky changes continuously through night, astronomical, nautical and civil twilight, sunrise, day, golden hour, sunset and back, blending sky images or a physical sky model so no change is visible as a pop; exposure, haze colour, ambient light and the environment lighting follow it. The six presets of `env/sky.js` (morning, noon, afternoon, sunset, overcast, night) remain as named looks a host can pin.
**Acceptance.**
- [gpu] An accelerated 24-minute day recorded at 1 frame per second shows no frame-to-frame jump in average sky luminance greater than 5%.
- [cpu] A test confirms every preset name still selects its look.
**Priority** P0 · **Depends on** V-WX-003

#### V-WX-006 · Shadows that move
**Requirement.** Sun shadows follow the moving sun: the shadow map is cascaded around the player so shadows reach at least 300 m, and the static shadows are refreshed whenever the sun moves 0.25° or more, spread over frames so no refresh costs a frame over 4 ms extra. Moving actors cast shadows every frame or every second frame.
**Acceptance.**
- [gpu] Shots at 300 m from the camera show building shadows present and pointing away from the sun.
- [perf] During an accelerated day, no shadow refresh frame exceeds the frame budget by more than 4 ms on the M1 baseline.
**Priority** P0 · **Depends on** V-WX-003

#### V-WX-007 · Lamps and lit windows follow the clock
**Requirement.** Street lamps (`hifi/night.js`) turn on when the sun drops below 2° elevation or when heavy cloud, fog or storms darken the day below a set level, and off at the same threshold in the morning, each lamp switching within a random 2-minute spread. Lit windows follow the building schedules of V-INT-020.
**Acceptance.**
- [cpu] A unit test confirms lamps are on and off at the right sun elevations and under storm darkness, with a spread under 2 minutes.
**Priority** P1 · **Depends on** V-WX-003, V-INT-020

#### V-WX-008 · The Bell Tower strikes the hour
**Requirement.** The Bell Tower plays the Westminster quarters on the quarter hours from 07:00 to 22:00 and, on the hour, the full Westminster chime followed by a strike for each hour, by world time; it plays nothing else, never a school song or any other tune. The chime is heard campus-wide, quieter with distance and indoors.
**Acceptance.**
- [cpu] A test steps the world clock through a day and confirms the strike counts and quarter-hour chimes at the right times.
- [cpu] A data check confirms the Bell Tower's sound set holds only the four Westminster quarter phrases and the hour bell.
**Priority** P2 · **Depends on** V-WX-001

#### V-WX-009 · Playing at night
**Requirement.** At night the campus is dark between lamps and lit windows, and players can see: every weapon has a toggleable flashlight (a cone light from the pool rule, visible to others as a beam), muzzle flashes light the surroundings for a frame, and eye adaptation lets a player read a dark room after 2 s. The night look keeps silhouettes against the sky and lit areas readable so a fight at night is still fair.
**Acceptance.**
- [cpu] A shared-rules test toggles a flashlight and confirms it is replicated to other clients.
- [human] Owners play three night matches and judge that targets are findable without the flashlight in lit areas and with it in dark ones.
**Priority** P1 · **Depends on** V-WX-005

### 6.2 Seasons

The campus changes through the year as the real one does: blossom in April, full green in summer, red and gold in October, bare branches and snow in winter. The season comes from the date and is never picked from a menu.

#### V-WX-010 · Season from the date
**Requirement.** The season follows the world date by default, interpolating foliage cover, leaf colour, fallen-leaf cover and lawn dormancy daily (the `env/season.js` fields `cover`, `leaf`, `dry`) on West Lafayette's calendar: bare from December to late March, leaf-out from mid-April, full leaf May to September, colour from late September with a peak around 20 October, leaf drop through early November. The `?season=` presets remain as pinned looks.
**Acceptance.**
- [cpu] A unit test checks the interpolated season fields at 24 dates against the calendar's keyframes.
- [gpu] Shots of Memorial Mall on 1 February, 20 April, 15 July, 20 October and 10 November show the five stages.
**Priority** P1 · **Depends on** V-WX-001

#### V-WX-011 · Species colours and blossoms
**Requirement.** Trees turn by species: maples red and orange, honey locusts yellow and early, oaks brown and late, ginkgos bright yellow and all at once; conifers stay green all year. Crabapples, redbuds and magnolias flower in mid to late April for about two weeks.
**Acceptance.**
- [cpu] A data check confirms every tree species in the vegetation data has a colour curve and, for flowering species, a blossom window.
- [gpu] Shots on 25 April and 20 October show blossoms and mixed autumn colours.
**Priority** P2 · **Depends on** V-WX-010

#### V-WX-012 · Lawns and planting beds
**Requirement.** Lawns are green in spring, can brown in dry late summers (following the live weather's recent rainfall when live), go straw-coloured in winter, and are white under snow. Planting beds hold spring bulbs in April, annuals from May to September, mums in October and bare mulch in winter.
**Acceptance.**
- [gpu] Shots of the Union's planting beds and the Memorial Mall lawn on 15 April, 15 July, 15 October and 15 January.
**Priority** P2 · **Depends on** V-WX-010

#### V-WX-013 · Fallen leaves
**Requirement.** Fallen leaves cover lawns and collect against kerbs and walls through autumn, drift across paths in the wind, and are cleared from main walks; they are swept up by early December or buried by snow.
**Acceptance.**
- [gpu] A clip on 5 November with wind shows leaves on the ground drifting along a path.
**Priority** P2 · **Depends on** V-WX-010, V-WX-026

#### V-WX-014 · Fountains and ponds through the year
**Requirement.** The Engineering Fountain and Loeb Fountain run from mid-April to late October and are drained and still the rest of the year, as on the real campus; ponds freeze over after 3 or more days below freezing and thaw after 2 days above it.
**Acceptance.**
- [cpu] A unit test confirms fountain and pond states for 12 dates and temperature histories.
**Priority** P2 · **Depends on** V-WX-010

#### V-WX-015 · Snow cover
**Requirement.** Snow depth (0 to 30 cm) builds while it snows at or below 0 °C and melts over hours above 2 °C, faster in sun; lawns, roofs, parked cars and ledges go white with depth, while roads and main walks are ploughed to a wet dark surface with banks of snow at their edges within an hour of snowfall ending. When live weather is on, the starting depth comes from the live snow depth.
**Acceptance.**
- [cpu] A unit test runs a snowfall and a thaw and checks depth over time.
- [gpu] Shots of Memorial Mall with 0, 5 and 20 cm of snow show white lawns and roofs and ploughed walks.
**Priority** P1 · **Depends on** V-WX-017

#### V-WX-016 · Seasonal dressing
**Requirement.** The campus changes with the calendar in small ways that need no logos or real names: holiday lights on the Union and Memorial Mall trees in December, move-in carts and tents outside the residence halls in late August, and football-weekend tents on the Stadium Mall on home-game Saturdays in autumn.
**Acceptance.**
- [gpu] Shots of the Union in December and the Stadium Mall on an autumn Saturday show the dressing.
**Priority** P2 · **Depends on** V-WX-010

### 6.3 Weather

Weather follows the real sky over West Lafayette by default: rain, snow, fog, thunderstorms and wind, each with its own look and sound. A match can override it, a competitive playlist can pin it clear, and it stops at the door of every building.

#### V-WX-017 · Live West Lafayette weather
**Requirement.** By default the weather and the time of day (V-WX-001) follow live West Lafayette, the weather from Open-Meteo (free, no key, nothing paid): the server fetches current conditions (weather code, temperature, cloud cover, precipitation, snowfall, snow depth, wind speed, direction and gusts, visibility) once every 10 minutes for all its Rooms, and maps them onto the game's weather state; single-player fetches the same from the browser. If the fetch fails, the game uses the last good result for up to 6 hours, then a typical weather for the date drawn from climatology. A per-match override (V-WX-019) replaces the live weather for that match.
**Acceptance.**
- [cpu] A unit test maps every WMO weather code Open-Meteo returns (0 to 99) onto a game weather state.
- [cpu] A server test confirms one fetch per 10 minutes regardless of Room count and the fallback order on failure.
**Priority** P1 · **Depends on** V-WX-018

#### V-WX-018 · Weather state model
**Requirement.** The weather is one replicated state: cloud cover (0 to 1), precipitation type (none, drizzle, rain, sleet, snow) and intensity (0 to 1), visibility (100 m to 20 km), wind speed and direction with gusts, temperature, lightning rate and wetness and snow depth on the ground. Changes blend over at least 60 s, never instantly. Random elements (lightning, gusts) come from a seeded generator per Room so every client sees the same flash on the same tick.
**Acceptance.**
- [cpu] A unit test confirms changes blend over 60 s or more and that two clients with the same seed produce identical lightning and gust timelines.
**Priority** P0 · **Depends on** none

#### V-WX-019 · Per-match weather override
**Requirement.** A room host or single-player can choose Live (default), Random (from the season's climatology), or a fixed preset: Clear, Partly cloudy, Overcast, Light rain, Heavy rain, Thunderstorm, Light snow, Heavy snow, Blizzard, Fog. The world controls of Free Roam and Sandbox let any player change weather freely.
**Acceptance.**
- [cpu] A test applies each preset and confirms the weather state values.
**Priority** P1 · **Depends on** V-WX-018

#### V-WX-036 · Competitive playlists pin clear weather
**Requirement.** A competitive playlist can pin its weather to Clear for every match it runs; a pinned playlist ignores live weather and room-host overrides, shows "Clear (pinned)" in the lobby, and keeps the time of day it is configured with (Live or a fixed hour). Casual rooms, Free Roam and Sandbox are never pinned unless their host picks Clear.
**Acceptance.**
- [cpu] A test starts a match from a pinned playlist while live weather reports a thunderstorm and confirms the weather state is Clear for the whole match and a host override is rejected.
- [gpu] A lobby shot of a pinned playlist shows "Clear (pinned)".
**Priority** P1 · **Depends on** V-WX-019

#### V-WX-020 · Clouds
**Requirement.** A cloud layer covers the sky in proportion to cloud cover, from scattered cumulus to a full overcast deck; the sun dims and shadows soften as cover rises, and at overcast the overcast look (`kloofendal_overcast_puresky` mood) takes over. Cloud shadows drift across the campus with the wind on partly cloudy days.
**Acceptance.**
- [gpu] Shots at cloud cover 0, 0.4, 0.8 and 1.0 show the sky and shadow strength changing.
**Priority** P1 · **Depends on** V-WX-018

#### V-WX-021 · Rain
**Requirement.** Rain falls around the camera as instanced streaks whose density, length and slant follow intensity and wind, with splashes on the ground and on surfaces near the camera, drips from roof edges and droplets running down windows seen from inside. Rain does not fall inside buildings, under overhangs, colonnades or bridges, or through roofs (an occlusion height map of the campus decides).
**Acceptance.**
- [cpu] A unit test samples the occlusion map under 50 roofs, colonnades and skywalks and confirms no rain falls there.
- [gpu] Clips of light and heavy rain on Memorial Mall and a shot from under WALC's colonnade with rain falling beyond it.
**Priority** P0 · **Depends on** V-WX-018

#### V-WX-022 · Wet surfaces and puddles
**Requirement.** Rain wets the world: ground, roads, walls and props darken and gain gloss as wetness rises, puddles form in low spots of paths, roads and plazas and show rippled reflections of the sky, lamps and buildings, and everything dries over 30 to 90 minutes after rain stops, faster in sun and wind. Interiors stay dry.
**Acceptance.**
- [gpu] Shots of the Union's south plaza dry, wet in rain and drying show the darkening, gloss and puddles.
- [perf] Wet surfaces with puddle reflections cost at most 1 ms GPU at the 1.2 MP budget.
**Priority** P0 · **Depends on** V-WX-021

#### V-WX-023 · Snowfall
**Requirement.** Snow falls as instanced flakes that drift and swirl with the wind, from light flurries to blizzards that cut visibility below 150 m; it builds snow cover by V-WX-015 and never falls indoors or under cover.
**Acceptance.**
- [gpu] Clips of light snow and a blizzard on the Engineering Mall.
**Priority** P1 · **Depends on** V-WX-018, V-WX-021

#### V-WX-024 · Footprints and tracks in snow
**Requirement.** In snow deeper than 2 cm, players, bots and vehicles leave footprints and tire tracks that last until fresh snow fills them or the match resets, kept in a ring buffer of 2,000 prints; footprints are a deliberate gameplay clue.
**Acceptance.**
- [cpu] A client test confirms prints appear above 2 cm depth, cap at 2,000 and fill in under new snowfall.
**Priority** P2 · **Depends on** V-WX-015

#### V-WX-025 · Fog and visibility
**Requirement.** Fog and haze follow the weather's visibility from 20 km down to 100 m, including dense morning radiation fog that lifts after sunrise, tinted by the sky and lit by lamps at night; light shafts thicken in fog. Distant buildings fade into fog rather than popping.
**Acceptance.**
- [gpu] Shots at visibility 20 km, 2 km, 500 m and 100 m from the Bell Tower.
**Priority** P1 · **Depends on** V-WX-018

#### V-WX-026 · Thunderstorms and lightning
**Requirement.** Thunderstorms bring heavy rain, gusts and lightning: flashes light the whole sky and campus for 0.1 to 0.4 s, occasional visible bolts strike far away or onto the tallest structures (the Bell Tower, the airport tower), and thunder follows each flash after the delay of its distance at the speed of sound. Saltline's own thunder-flash effect, which `env/sky.js` turns off today, is the base of this.
**Acceptance.**
- [cpu] A unit test confirms the thunder delay equals distance divided by 343 m/s within 0.1 s for 20 strikes.
- [gpu] A clip of a storm over Memorial Mall shows flashes and a bolt.
**Priority** P0 · **Depends on** V-WX-018

#### V-WX-027 · Wind
**Requirement.** Wind from the weather state sways trees and hedges with gusts, moves flags and banners, slants rain and snow, drifts fallen leaves, grenade smoke and debris dust, and is heard. Wind never moves hitscan bullets; it drifts smoke and gas clouds, and thrown objects by at most 5% of their range at the strongest wind.
**Acceptance.**
- [cpu] A shared-rules test confirms hitscan is unaffected and thrown objects drift at most 5% at 20 m/s wind.
- [gpu] A clip of trees and flags in a 12 m/s wind.
**Priority** P1 · **Depends on** V-WX-018

#### V-WX-028 · Weather stops at the door
**Requirement.** Inside any interior box no rain, snow or wind particles are drawn; fog thins to a light interior haze; outdoor weather sounds are muffled through walls and louder by open doors and broken windows; rain is heard on roofs and seen running down windows.
**Acceptance.**
- [cpu] A test places the camera in every landmark interior during heavy rain and confirms no precipitation particles are drawn inside.
**Priority** P1 · **Depends on** V-WX-021, V-INT-021

### 6.4 Gameplay, sound and performance

Weather changes how a match plays, but in ways that are fair to every player in it. It has its own sound and HUD read-outs and a fixed share of the frame budget.

#### V-WX-029 · Weather in play
**Requirement.** Weather changes play in these ways and no others: bots' and NPCs' sight distance is capped at the weather's visibility; rain cuts the distance at which footsteps are heard by 30% (heavy rain 50%); snow deeper than 10 cm off ploughed paths slows movement by 10%; vehicles lose traction on wet roads (−15%) and snow and ice (−40%) (§10); strong crosswinds and storms make flying harder and thunderstorms close the airport to take-offs in competitive modes (§10); players inside Hicks or any interior are safe from lightning, which can strike a player standing on a roof or open field during a storm for 60 damage (about once every 5 minutes of exposure) in every mode except Free Roam, where nothing deals damage and lightning only strikes structures.
**Acceptance.**
- [cpu] Shared-rules tests confirm each effect's value, and a test confirms no other rule reads the weather state.
**Priority** P1 · **Depends on** V-WX-018

#### V-WX-030 · Weather is fair
**Requirement.** All players in a Room share the same weather and time. Graphics settings may lower particle density, puddle reflections and cloud detail, but never reduce fog density, darkness or precipitation's effect on visibility below what every other player sees.
**Acceptance.**
- [cpu] A test confirms that every quality preset leaves fog density, visibility and exposure targets unchanged.
**Priority** P1 · **Depends on** V-WX-018

#### V-WX-031 · Sounds of the weather and the day
**Requirement.** Rain has loops by intensity with outdoor, under-cover and indoor variants and rain on windows and roofs; thunder comes near and far; wind has steady and gust layers that change in the trees and between buildings; snow muffles distant ambient sound by 6 dB. The day has its sounds: birds at dawn in spring and summer, cicadas in July and August afternoons, crickets on warm nights, and quiet on winter nights.
**Acceptance.**
- [cpu] A data check confirms every listed sound layer exists and a test confirms which layers play at 10 date-time-weather combinations.
- [human] Owners judge rain, storm and a summer night soundscape.
**Priority** P2 · **Depends on** V-WX-018

#### V-WX-032 · Weather and time on screen
**Requirement.** The pause screen and full map show the world time, date, temperature in °F and the weather in words ("Light snow · 28 °F · 7:42 am"); the room lobby shows the match's time and weather settings and whether they are live.
**Acceptance.**
- [gpu] Shots of the pause screen and the lobby with live and overridden settings.
**Priority** P2 · **Depends on** V-WX-001, V-WX-018

#### V-WX-033 · Weather performance budget
**Requirement.** All weather effects together (precipitation particles, splashes, wetness, puddles, clouds, fog, lightning) cost at most 1.5 ms of GPU time per frame at the 1.2 MP budget on the M1 baseline; rain and snow use at most 20,000 instanced particles; a heavy thunderstorm at night with 16 players fighting holds 45 fps or better.
**Acceptance.**
- [perf] The benchmark compares clear and thunderstorm-at-night frames at fixed poses (GPU delta 1.5 ms or less) and runs a 60 s 16-bot fight in a thunderstorm at night (1% low 45 fps or better).
**Priority** P0 · **Depends on** V-WX-021, V-WX-022, V-WX-026

#### V-WX-034 · No hitch when weather or time changes
**Requirement.** Every weather and time-of-day shader variant is compiled during the load, so a change of weather, a lightning flash, a preset switch or the move from day to night compiles no new program and causes no frame over 50 ms.
**Acceptance.**
- [perf] A scripted run cycles every weather preset and an accelerated day on the M1 baseline; the program count stays constant after load and no frame exceeds 50 ms.
**Priority** P0 · **Depends on** V-WX-005, V-WX-018

#### V-WX-035 · Test controls for time and weather
**Requirement.** Page parameters set the world time, date and weather for screenshots and tests (`?time=HH:MM`, `?date=YYYY-MM-DD`, `?weather=<preset>`, alongside the existing `?tod=` and `?season=`), and the screenshot harness has a pose set that renders the same views across the presets.
**Acceptance.**
- [cpu] A test confirms each parameter sets the world state and that `?tod=` and `?season=` still work.
- [gpu] The harness renders its pose set for every weather preset in one run.
**Priority** P1 · **Depends on** V-WX-001, V-WX-019

## 7. Core gameplay

### 7.1 One rule set

A player who learns FolkTown alone against bots walks into an online room and finds that nothing has changed: the same sprint speed, the same rifle, the same time-to-kill, the same respawn wait. Every rule of movement, damage, death and scoring lives in one place and runs identically in a single-player tab and on the match server.

#### V-GAME-001 · Single source of gameplay rules
**Requirement.** All movement, weapon, damage, respawn, scoring and mode rules are implemented once in TypeScript in `packages/sim` and imported by both the browser (single-player, client prediction) and the match server (`packages/server`); single-player and online play use this one rule set. Single-player runs the same simulation in a Web Worker with bots as additional local players. The old Saltline single-player rules code in `packages/saltline` stays in the repo, unused by the default build, until an owner plays both builds and signs off that the feel matches; it is then deleted, and no gameplay rule exists in a second copy inside `packages/saltline`.
**Acceptance.**
- [cpu] A test runs the same seeded 10-minute bot-only FFA input log through the single-player worker entry point and the server entry point and gets byte-identical per-tick snapshots.
- [human] An owner plays the TS-rules single-player build and the old Saltline single-player build back to back and signs off that movement, gunplay and time-to-kill feel the same.
- [cpu] After that sign-off, a source check finds no copy of movement constants (walk 3.8, sprint 6.4, gravity 21) or weapon damage values outside `packages/sim` and data files.
**Priority** P0 · **Depends on** none

#### V-GAME-002 · Fixed-step deterministic simulation
**Requirement.** The simulation advances in fixed 60 Hz ticks with a seeded random generator per match, so a recorded input stream replays to the same result. Rendering interpolates between ticks and never changes simulation state.
**Acceptance.**
- [cpu] Replaying a recorded 5-minute match from its seed and input log reproduces the final scoreboard and every player position to within 1 mm.
- [cpu] Running the simulation at render rates of 30, 60 and 144 fps produces the same per-tick state for the same inputs.
**Priority** P0 · **Depends on** V-GAME-001

#### V-GAME-003 · Tuning is data, server values win
**Requirement.** Every number in this section and in §7.6 is read from versioned tuning data (`packages/sim` tuning and `src/weapons/weapons.json`), not hard-coded in UI or loop code. Online, the server sends its tuning and mode rules on join and the client uses them for prediction, HUD timers and match screens.
**Acceptance.**
- [cpu] A test starts a server with respawn 5 s and protection 4 s and confirms the client death screen counts down 5 s and the protection ring lasts 4 s.
- [cpu] Changing a weapon's damage in the data file changes the computed time-to-kill in the sim test without any code edit.
**Priority** P0 · **Depends on** V-GAME-001

### 7.2 Movement

Moving through the campus feels quick and grounded: a brisk walk between classes, a hard sprint across the Mall, a crouch behind a planter, a vault over a low wall. Movement is responsive enough for a shooter but never floaty; players can read where an opponent will be.

#### V-GAME-004 · Ground speeds
**Requirement.** Top ground speeds are walk 3.8 m/s, sprint 6.4 m/s, crouch 1.9 m/s and aim-down-sights 2.4 m/s. Moving backwards multiplies speed by 0.82, and the equipped weapon's mobility multiplier (§7.6) scales all of them.
**Acceptance.**
- [cpu] A sim test holding each input on flat ground for 2 s measures steady speeds within 0.05 m/s of 3.8, 6.4, 1.9, 2.4 and 3.8 × 0.82.
- [cpu] With the M249 equipped the measured sprint speed equals 6.4 × 0.85 within 0.05 m/s.
**Priority** P0 · **Depends on** V-GAME-001

#### V-GAME-005 · Acceleration and air control
**Requirement.** Ground acceleration is 34 m/s², ground deceleration 26 m/s², air acceleration 9 m/s² with 0.6 /s air drag, gravity 21 m/s² and terminal fall speed 40 m/s.
**Acceptance.**
- [cpu] From rest, sprint input reaches 6.4 m/s within 0.2 s; releasing all input stops the player within 0.25 s.
- [cpu] A player dropped from 200 m never exceeds 40 m/s downward.
**Priority** P0 · **Depends on** V-GAME-004

#### V-GAME-006 · Sprinting rules
**Requirement.** Sprint applies only when moving forward on the ground and not aiming; firing or aiming cancels sprint, and after sprinting the weapon cannot fire for 0.45 s (sprint lockout). Aiming down sights while sprinting slows the player to aim speed within 0.35 s.
**Acceptance.**
- [cpu] A sim test sprints, then presses fire: the first shot leaves no earlier than 0.45 s after sprint ends.
- [cpu] Holding sprint with strafe-only or backward input produces walk speed, not sprint speed.
**Priority** P0 · **Depends on** V-GAME-004

#### V-GAME-007 · Jumping, coyote time and input buffer
**Requirement.** A jump reaches a 1.0 m apex. A jump pressed up to 0.12 s after leaving a ledge still fires (coyote time), and a jump pressed up to 0.13 s before landing fires on landing (buffer). Jumping is not possible while crouched in a space too low to stand.
**Acceptance.**
- [cpu] A standing jump on flat ground peaks between 0.98 and 1.02 m above the start.
- [cpu] Jump inputs at 0.11 s after leaving an edge and 0.12 s before landing both produce jumps; inputs at 0.14 s do not.
**Priority** P0 · **Depends on** V-GAME-005

#### V-GAME-008 · Crouching
**Requirement.** Crouching lowers the collision capsule from 1.8 m to 1.15 m and the eye from 1.68 m to 1.05 m, easing at rate 11 /s. A player under a ceiling lower than 1.8 m stays crouched until there is room to stand.
**Acceptance.**
- [cpu] A crouched player moves under a 1.3 m-high beam that blocks a standing player.
- [cpu] Releasing crouch under a 1.5 m ceiling keeps the player crouched; moving clear stands them up within 0.3 s.
**Priority** P0 · **Depends on** V-GAME-004

#### V-GAME-009 · Sliding
**Requirement.** Pressing crouch while moving faster than 5.5 m/s starts a slide at 7.5 m/s that decays to crouch speed over 0.7 s, with a 1.2 s cooldown. The player can fire during a slide with air-level spread.
**Acceptance.**
- [cpu] A sprint-then-crouch input covers 3.0–3.8 m during the slide on flat ground.
- [cpu] A second slide within 1.2 s of the first is refused and produces a normal crouch.
**Priority** P2 · **Depends on** V-GAME-006, V-GAME-008

#### V-GAME-010 · Vaulting and mantling
**Requirement.** Pressing jump while facing an obstacle whose top is 0.5–1.1 m high vaults over or onto it in 0.35 s; obstacles 1.1–2.0 m high are mantled in 0.55 s. Weapons cannot fire during either move.
**Acceptance.**
- [cpu] A sim test against boxes of 0.8 m and 1.6 m produces a vault in 0.35 ± 0.02 s and a mantle in 0.55 ± 0.02 s; a 2.2 m box produces a normal jump.
- [gpu] A screenshot mid-vault over a low wall on the Memorial Mall shows the hands planted on the wall top.
**Priority** P1 · **Depends on** V-GAME-007

#### V-GAME-011 · Stairs, steps and slopes
**Requirement.** Players step up ledges of 0.42 m or less without jumping and walk up slopes up to 45°; steeper surfaces slide the player down. Stairs in every building interior and exterior step are climbable at full walk speed.
**Acceptance.**
- [cpu] A bot walks up every staircase in the campus navigation test set without jumping and without dropping below 90 % of walk speed.
- [cpu] A player standing on a 50° slope slides down; on a 40° slope they stay put.
**Priority** P0 · **Depends on** V-GAME-005

#### V-GAME-012 · Deep water
**Requirement.** Water deeper than 1.2 m (the Wabash river edge, fountains' deep basins, pools) switches the player to swimming at 2.0 m/s (3.0 m/s sprinting), with weapons lowered and no firing. Players can surface and climb out at any bank or ledge under 1.0 m above the water.
**Acceptance.**
- [cpu] A player entering a 2 m-deep test pool swims at 2.0 m/s and cannot fire.
- [cpu] A player in water drifts upward to the surface within 2 s with no input.
**Priority** P2 · **Depends on** V-GAME-005

#### V-GAME-013 · Look input
**Requirement.** Mouse look uses raw pointer-lock movement with no acceleration or smoothing, pitch clamped at ±1.5 rad. Gamepad look supports a response curve and a dead zone setting.
**Acceptance.**
- [cpu] Equal mouse deltas produce equal rotation regardless of frame rate (30, 60, 144 fps) within 0.1 %.
- [human] A tester flicks 180° repeatedly and reports no smoothing lag.
**Priority** P0 · **Depends on** none

#### V-GAME-014 · Camera feel
**Requirement.** The first-person camera shows head bob tied to stride lengths of 1.55 m walking, 2.1 m sprinting and 1.05 m crouching, landing dips scaled by fall speed and a small weapon sway. A reduce-motion option scales all camera bob, sway and shake to 25 %.
**Acceptance.**
- [cpu] With reduce-motion on, the maximum camera offset during a sprint is 25 % ± 2 % of the offset with it off.
- [cpu] Footstep events fire once per stride length travelled for each gait.
**Priority** P1 · **Depends on** V-GAME-004

#### V-GAME-015 · Collision integrity
**Requirement.** Players never pass through walls, floors, doors, props or other players at any speed up to 40 m/s, and never get stuck in geometry. Movement is swept against the physics world each tick.
**Acceptance.**
- [cpu] A test fires a player at 40 m/s into every wall type in the collision test set 1,000 times and records zero penetrations deeper than 0.1 m.
- [cpu] A 30-minute bot-only soak across the whole campus records zero bots stuck in the same spot for more than 10 s.
**Priority** P0 · **Depends on** V-GAME-005

#### V-GAME-016 · Out-of-world rescue
**Requirement.** A player who falls below the terrain, leaves the world bounds or is stuck inside geometry for 2 s is moved to the nearest valid walkable point and takes 12 damage.
**Acceptance.**
- [cpu] Teleporting a player 5 m under the ground returns them to a walkable surface within 2.1 s with 88 health left from 100.
**Priority** P0 · **Depends on** V-GAME-015

#### V-GAME-017 · Interaction key
**Requirement.** One interaction key (E) acts on the nearest usable thing within 2.0 m in the player's view: doors, pickups, weapon swaps (0.4 s), quest givers, vehicles, revives (5 s hold), charge plant (5 s hold), defuse (7 s hold) and robot hacks (6 s hold). Holds show a progress ring and are cancelled by moving more than 0.5 m, firing or taking a knock-down.
**Acceptance.**
- [cpu] A sim test holds E on a revive for 4.9 s then releases: the revive fails; a 5.0 s hold succeeds.
- [cpu] With a pickup at 1.9 m and another at 2.1 m in view, E takes the 1.9 m one only.
**Priority** P0 · **Depends on** none

### 7.3 Health, damage and death

Fights are short and readable. A clean burst to the head ends a fight; a player who breaks line of sight and waits a few seconds heals back up. Deaths are explained: the player sees who killed them, with what, and from where, and is back in the fight a few seconds later.

#### V-GAME-018 · Health and regeneration
**Requirement.** Every player has 100 health. In modes with regeneration, health starts regenerating 4 s after the last damage taken at 25 health per second; Battle Royale and Search and Destroy have no regeneration (healing items only). Difficulty presets change single-player regeneration as listed in V-GAME-038.
**Acceptance.**
- [cpu] A player damaged to 40 health in FFA reaches 100 health 6.4 s ± 0.05 s after the hit.
- [cpu] A player damaged to 40 health in Battle Royale is still at 40 health 30 s later.
**Priority** P0 · **Depends on** V-GAME-001

#### V-GAME-019 · Armour
**Requirement.** Armour vests exist in three tiers holding 50, 75 and 100 armour points. Armour absorbs 60 % of incoming bullet and explosive damage until depleted; fall, zone and rescue damage bypass armour. Armour does not regenerate.
**Acceptance.**
- [cpu] A player with 100 health and 50 armour hit for 50 damage ends at 80 health and 20 armour.
- [cpu] Zone damage of 10 to a player with full armour removes 10 health and 0 armour.
**Priority** P1 · **Depends on** V-GAME-018

#### V-GAME-020 · Hit volumes and headshots
**Requirement.** Each player has a head sphere of radius 0.135 m centred at eye height (1.68 m standing, 1.05 m crouched) and a body capsule of radius 0.24 m from 0.24 m to 1.28 m (0.65 m crouched). Head hits multiply weapon damage by 2.2 unless the weapon states otherwise. Hit volumes are identical for every avatar, head and skin.
**Acceptance.**
- [cpu] A ray through the head sphere centre registers a headshot dealing exactly damage × 2.2 for the M4A1 (57.2).
- [cpu] Swapping between every body preset, a realistic selfie head and a stylised selfie head leaves hit-volume dimensions unchanged.
**Priority** P0 · **Depends on** none

#### V-GAME-021 · Fall damage
**Requirement.** Landing faster than 13 m/s deals (speed − 13) × 7 damage. A fall from roughly 4 m deals nothing; a fall of 10 m deals about 39 damage.
**Acceptance.**
- [cpu] A drop that lands at 16 m/s deals 21 damage; a drop landing at 12 m/s deals 0.
**Priority** P0 · **Depends on** V-GAME-005

#### V-GAME-022 · Explosion damage
**Requirement.** Explosions deal full damage inside their inner radius falling linearly to zero at their outer radius, and are blocked by walls between the blast centre and the target's body centre. Players take 50 % damage from their own explosives. Being within the outer radius plays a 2 s ear-ring effect that muffles other audio.
**Acceptance.**
- [cpu] A player behind a solid wall 2 m from a frag grenade takes 0 damage; one in the open at the same distance takes full inner damage.
- [cpu] A player hit by their own frag at the inner radius takes 65 damage (half of 130).
**Priority** P1 · **Depends on** V-GAME-018

#### V-GAME-023 · Kill credit and assists
**Requirement.** The elimination is credited to the last player or bot that damaged the victim; credit for environmental deaths (falls, zone) goes to whoever damaged the victim within the previous 10 s. Any other player who dealt at least 25 damage to the victim within the last 10 s earns an assist. Credit lapses once the victim regenerates to full health.
**Acceptance.**
- [cpu] A sim test where A deals 40 damage and B deals the killing shot 3 s later credits B with the elimination and A with an assist.
- [cpu] A player who is shot, heals to full and then falls to their death gives no credit to the shooter.
**Priority** P0 · **Depends on** V-GAME-018

#### V-GAME-024 · Elimination causes
**Requirement.** Every death records a cause: weapon id, headshot flag, explosion, melee, fall, zone, rescue, vehicle, self or team kill. The cause is shown in the kill feed and death card and stored for stats.
**Acceptance.**
- [cpu] A test produces one death of every cause type and checks each appears with the correct icon id in the kill feed event stream.
**Priority** P0 · **Depends on** V-GAME-023

#### V-GAME-025 · Friendly fire
**Requirement.** Friendly fire is off by default in team modes: teammates' bullets, melee and explosives do no damage to each other. A room setting turns it on at 50 % damage, in which case team kills subtract one point from the killer's score.
**Acceptance.**
- [cpu] With friendly fire off, a rifle burst at a teammate deals 0 damage; with it on, each M4A1 body hit deals 13.
**Priority** P1 · **Depends on** V-GAME-023

#### V-GAME-026 · Death presentation
**Requirement.** On death the camera drops to a third-person view of the body for 1 s, then a death card shows the killer's name, ID-card photo, weapon, distance in metres, the killer's remaining health and a 3 s respawn countdown. The killer's position is marked through walls on the death camera.
**Acceptance.**
- [cpu] The death card event carries killer id, weapon id, distance and killer health, and the countdown matches the server respawn time.
- [gpu] A screenshot of the death card shows the killer's photo, weapon name and distance.
**Priority** P0 · **Depends on** V-GAME-024

#### V-GAME-027 · Respawn and spawn protection
**Requirement.** In respawn modes a dead player respawns 3 s after death and has 2 s of spawn protection, which ends early the moment they fire, aim or throw. Spawns pick from 40 candidate points the one at least 25 m from every enemy and out of enemy line of sight, preferring points near teammates in team modes.
**Acceptance.**
- [cpu] Across 1,000 simulated respawns in a 16-player FFA, at least 95 % of spawns have no enemy within 25 m and none has an enemy with clear line of sight.
- [cpu] A protected player who fires at 0.5 s loses protection on that tick and takes damage normally.
**Priority** P0 · **Depends on** V-GAME-018

#### V-GAME-028 · Spawn choice in team modes
**Requirement.** In TDM, the death card offers "spawn on squad" (the safest teammate out of combat for 3 s) and "spawn at base" (the team's arena side); the choice persists until changed.
**Acceptance.**
- [cpu] Choosing spawn on squad places the player within 8 m of a teammate who has not taken or dealt damage in the last 3 s; if none qualifies, the player spawns at base.
**Priority** P2 · **Depends on** V-GAME-027

#### V-GAME-029 · Consumables
**Requirement.** Consumables are: bandage (+15 health up to 75, 3 s use), med kit (full health, 7 s), dining-hall tray (+50 health, 5 s), coffee (+15 % move speed for 30 s), energy drink (reload time × 0.8 for 30 s) and Creamery ice cream (+25 health and −20 % explosive damage for 30 s). Using one lowers the weapon, slows the player to walk speed and is cancelled by sprinting or firing.
**Acceptance.**
- [cpu] A sim test uses each consumable from 30 health and checks the resulting health and buff durations match the values above.
- [cpu] Sprinting 2 s into a med kit cancels it with no health gained and the item kept.
**Priority** P1 · **Depends on** V-GAME-018

### 7.4 Feedback

Every shot tells the player something. A hit ticks the crosshair, a headshot rings, a kill snaps; a hit from behind flashes an arc showing where it came from. Footsteps and gunfire carry far enough to hunt by ear.

#### V-GAME-030 · Hit markers
**Requirement.** Every confirmed hit shows a crosshair hit marker for 0.15 s with a distinct sound: white for body, gold with a higher tick for headshots, a larger red X with a heavier sound for eliminations, and a blue marker for armour-only hits. Online, markers come from server-confirmed hits.
**Acceptance.**
- [cpu] A sim test producing body, head, armour and kill hits emits marker events of the four types within one tick of the server hit.
- [gpu] A screenshot taken 50 ms after a headshot shows the gold marker centred on the crosshair.
**Priority** P0 · **Depends on** V-GAME-020

#### V-GAME-031 · Damage direction and low health
**Requirement.** Damage taken shows a red arc on a ring around the crosshair pointing to the attacker for 1.2 s, a brief screen pulse, and below 35 health a red edge vignette and heartbeat that fade as health returns.
**Acceptance.**
- [cpu] A shot from directly behind yields an arc centred within 5° of the bottom of the ring.
- [gpu] A screenshot at 20 health shows the red edge vignette; at 100 health none.
**Priority** P0 · **Depends on** V-GAME-018

#### V-GAME-032 · Kill feed
**Requirement.** The kill feed in the top right shows the last 4 eliminations, each for 4.2 s, as killer name, weapon icon, headshot icon if any, and victim name, with the local player's lines highlighted in Old Gold.
**Acceptance.**
- [cpu] Six eliminations within 2 s leave exactly the 4 newest lines visible; each line disappears 4.2 s after it appeared.
**Priority** P0 · **Depends on** V-GAME-024

#### V-GAME-033 · Dynamic crosshair
**Requirement.** The hip-fire crosshair gap equals the weapon's current spread cone at 10 m, widening with movement, air time and bloom and shrinking as spread recovers. It hides while aiming down sights and sprinting, and a setting offers dot-only, static and hidden styles in any colour.
**Acceptance.**
- [cpu] The crosshair gap in pixels matches the projected current spread at 10 m within 1 px at 1080p and 74° FOV.
**Priority** P0 · **Depends on** V-WPN-005

#### V-GAME-034 · Audio cues
**Requirement.** Enemy footsteps are audible at 30 m sprinting, 15 m walking and 5 m crouching, positioned in 3D with occlusion through walls. Unsuppressed gunfire is audible across the whole arena and alerts bots within 45 m (15 m for quiet weapons and melee). Every surface (stone, grass, wood, metal, tile, carpet, water) has its own footstep set.
**Acceptance.**
- [cpu] Bot alert tests: a rifle shot at 44 m alerts a bot; at 46 m it does not; a hammer strike at 16 m does not.
- [cpu] Footstep audibility distances measured by the audio system's gain threshold match 30/15/5 m within 1 m.
**Priority** P0 · **Depends on** none

#### V-GAME-035 · Streaks and medals
**Requirement.** Short medals pop under the crosshair for 1.5 s for double and triple eliminations within 4 s, headshots, long shots over 100 m, revenge, ending another player's streak of 5 or more, and first blood. Medals earn small XP bonuses (§11.5) and never grant gameplay advantages such as airstrikes.
**Acceptance.**
- [cpu] Three eliminations within 4 s emit "double" then "triple" medal events; the same three spread over 9 s emit neither.
**Priority** P2 · **Depends on** V-GAME-024

#### V-GAME-036 · Ammo and reload prompts
**Requirement.** The HUD shows magazine and reserve ammo next to the weapon name; when the magazine falls to 27 % or less the count turns amber with a "Reload" prompt, and at zero reserve a red "No ammo" prompt and a switch-weapon hint appear.
**Acceptance.**
- [cpu] With the M4A1 at 8 rounds the HUD state reports the low-ammo flag; at 9 rounds it does not.
**Priority** P0 · **Depends on** V-WPN-004

### 7.5 Bots, difficulty and controls

Bots are opponents and teammates that play by the player's rules: they run at the same speeds, carry the same guns and die to the same shots. Difficulty changes how sharp they are, not what they are allowed to do. Controls are familiar to anyone who has played a PC shooter and can be changed.

#### V-GAME-037 · Bots obey player rules
**Requirement.** Bots are simulated players: same movement limits, hit volumes, weapons, ammo, reloads, spread and damage as humans, with input produced by an AI controller (see §9 for behaviour). Every bot that appears on a scoreboard is physically present in the world; no score comes from off-screen "ambient" kills.
**Acceptance.**
- [cpu] A test checks that every elimination in a 31-bot single-player FFA corresponds to a hit traced from a physical bot's weapon in the simulation log.
- [cpu] A bot's maximum measured speed never exceeds 6.4 m/s × weapon mobility.
**Priority** P0 · **Depends on** V-GAME-001

#### V-GAME-038 · Difficulty presets
**Requirement.** Single-player and online bot fill offer Normal, Hard and Brutal. Bot health is 100/115/130, bot reaction time 0.45/0.38/0.30 s, and at most 2/3/4 bots may shoot the player at once. Player regeneration starts after 4/5.5/7 s at 25/16/10 health per second.
**Acceptance.**
- [cpu] A test samples 1,000 bot reactions per preset and finds median reaction times within 0.02 s of 0.45, 0.38 and 0.30.
- [cpu] On Brutal no more than 4 bots hold firing tokens against the same player in any tick of a 10-minute soak.
**Priority** P0 · **Depends on** V-GAME-037

#### V-GAME-039 · Default controls
**Requirement.** Default keyboard and mouse controls are: WASD move, mouse look, left mouse fire, right mouse aim, Shift sprint, Space jump, C or Ctrl crouch, R reload, 1/2/3 primary/sidearm/hammer, mouse wheel cycle, Q quick-swap, V melee, G lethal throwable, 4 tactical throwable, E interact, H hold breath, F vehicle enter/exit, B weapon skin, Tab scoreboard, M map, T fast travel (where allowed), Y fly (where allowed), Esc pause. A standard gamepad layout mirrors these.
**Acceptance.**
- [cpu] A test dispatches every default key and gamepad button and checks the matching action event fires.
**Priority** P0 · **Depends on** none

#### V-GAME-040 · Options and rebinding
**Requirement.** The options menu rebinds every action to any key, mouse button or gamepad input, sets mouse sensitivity 0.1–10 and separate ADS sensitivity, field of view 60–110° (default 74°), toggle or hold for aim, crouch and sprint, and invert Y. Settings persist in local storage and in the player profile.
**Acceptance.**
- [cpu] Rebinding fire to F, reloading the page and pressing F fires; the old binding is released.
- [cpu] Setting FOV to 110 changes the camera's horizontal field of view to 110° at 16:9.
**Priority** P0 · **Depends on** V-GAME-039

#### V-GAME-041 · Pausing
**Requirement.** Esc opens the pause menu. In single-player, pausing freezes the simulation completely; online it does not, and a player idle for 60 s is marked away and moved to spectate, then removed after 180 s.
**Acceptance.**
- [cpu] Pausing a single-player match for 30 s leaves every bot position and the match clock unchanged.
- [cpu] An online player with no input for 60 s is flagged away; after 180 s their seat is freed.
**Priority** P0 · **Depends on** V-GAME-001

### 7.6 Weapons

The armoury is a set of real-world guns that each have a job: rifles for the open Mall, SMGs and shotguns for halls and stairwells, marksman and sniper rifles for the long sightlines down State Street, a light machine gun for holding a door, and a rivet hammer for when the gun runs dry. Every weapon has its own model, sound, recoil and reload, and a player can tell what is shooting at them by ear.

#### V-WPN-001 · Weapon roster
**Requirement.** The roster has these weapons, with stable ids used in data, network and stats: assault rifles `m4a1` and `akm`; SMGs `mp5` and `p90`; shotguns `m870` and `m1014`; LMG `m249`; marksman rifle `mk14`; sniper rifles `m24` and `m82`; launcher `rpg7`; sidearms `m17`, `g18` and `r686`; melee `hammer`; throwables `frag`, `flash`, `smoke` and `c4`. All are defined in `src/weapons/weapons.json` with the stats in V-WPN-018 to V-WPN-036.
**Acceptance.**
- [cpu] A schema test loads `weapons.json` and finds exactly the 19 ids above, each with class, damage, fire rate, magazine, reserve, reload times, spread, recoil, range and mobility fields.
**Priority** P0 · **Depends on** none

#### V-WPN-002 · Loadouts
**Requirement.** Before and between lives in respawn modes the player picks a loadout: one primary, one sidearm, the hammer, one lethal and one tactical throwable. Six presets exist (Rifleman M4A1/M17/frag/flash, Breacher M870/G18/frag/flash, Runner MP5/M17/c4/smoke, Marksman Mk14/R686/frag/smoke, Sniper M24/M17/c4/smoke, Gunner M249/M17/frag/smoke) plus five custom slots saved to the profile. The M82 and RPG-7 are never in loadouts; they appear only as pickups.
**Acceptance.**
- [cpu] A test spawns a player with each preset and checks the equipped ids match the list.
- [cpu] A custom loadout containing `m82` is rejected by the server.
**Priority** P0 · **Depends on** V-WPN-001

#### V-WPN-003 · Switching weapons
**Requirement.** Switching takes the current weapon's holster time plus the new weapon's draw time (defaults 0.28 s and 0.32 s; heavy weapons longer, see each weapon). A switch cancels an in-progress reload, and the reload restarts from the beginning when the weapon returns.
**Acceptance.**
- [cpu] Switching from M4A1 to M17 allows the first M17 shot 0.60 s ± 1 tick after the switch input.
**Priority** P0 · **Depends on** V-WPN-001

#### V-WPN-004 · Reloading
**Requirement.** Each magazine weapon has a tactical reload time (rounds left in the magazine) and a longer empty reload time; the magazine fills at the weapon's "seat" point in the animation, so cancelling before it keeps the old count. Firing an empty weapon starts an automatic reload after 0.32 s. Shotguns and the M24 load shell by shell and can be interrupted to fire.
**Acceptance.**
- [cpu] An M4A1 reload cancelled at 1.40 s keeps the old magazine; at 1.45 s the magazine is full.
- [cpu] An M870 reloading from 2 to 6 shells and interrupted after 2 shells fires with 4 in the tube.
**Priority** P0 · **Depends on** V-WPN-001

#### V-WPN-005 · Spread
**Requirement.** Each gun has hip spread, ADS spread, extra spread while moving (hip and ADS), in the air and a crouch reduction, plus bloom added per shot that decays per second; the current spread eases toward its target at 18 /s. Bullets leave on a random direction inside the current cone using the match's seeded generator.
**Acceptance.**
- [cpu] 1,000 standing M4A1 ADS first shots at 50 m land inside a 0.06 m-radius circle (0.0012 rad cone).
- [cpu] Spread values for every weapon state are read from `weapons.json` and match the sim output within 0.0001 rad.
**Priority** P0 · **Depends on** V-WPN-001

#### V-WPN-006 · Recoil
**Requirement.** Each gun has a learnable vertical-and-horizontal recoil pattern scaled by 0.55 while aiming and 0.85 while crouched, with recoil recovering at 6.5 /s after a 0.09 s hold. Automatic weapons ease their pattern after 9 consecutive shots (× 0.38) so long sprays stay controllable but inaccurate.
**Acceptance.**
- [cpu] The camera kick from a 30-round M4A1 spray with no compensation follows the stored pattern within 0.1° per shot for the same seed.
- [cpu] The same spray aimed down sights kicks 55 % ± 2 % as far as from the hip.
**Priority** P0 · **Depends on** V-WPN-005

#### V-WPN-007 · Aiming and optics
**Requirement.** Aiming zooms to the weapon's optic: iron sights and red dot 52° FOV, holographic 50°, 3.5× scope 21°, 6× scope 12.5°, 8× scope 9.5°. Scopes of 3.5× and above show a full-screen reticle, allow holding breath (H) for up to 4 s to remove sway, and show a lens glint visible to enemies beyond 40 m.
**Acceptance.**
- [cpu] Aiming each weapon reaches its stated FOV within its ADS time.
- [cpu] Holding breath on the M24 removes sway for 4.0 s, then sway returns at double strength for 2 s.
**Priority** P0 · **Depends on** V-WPN-001

#### V-WPN-008 · Damage falloff and range
**Requirement.** Every gun has full damage out to a falloff start distance, then falls linearly to its minimum damage at the falloff end, and hits nothing beyond its maximum range. Falloff values are listed per weapon.
**Acceptance.**
- [cpu] For each gun a test shoots targets at 10 m steps and checks damage against the falloff curve in `weapons.json`.
**Priority** P0 · **Depends on** V-WPN-001

#### V-WPN-009 · Time-to-kill bands
**Requirement.** Against 100 health with all body hits at their best range, time-to-kill sits in these bands: assault rifles 0.20–0.30 s, SMGs 0.25–0.35 s at close range, LMG 0.22–0.30 s, pump shotgun one shot within 8 m, marksman rifle 0.35–0.40 s (3 hits, or 1 to the head), sniper rifles one shot to the head or upper chest and the M82 one shot anywhere, sidearms 0.28–0.40 s.
**Acceptance.**
- [cpu] A balance test computes body-hit TTK at 10 m for every weapon from `weapons.json` and fails if any is outside its band.
**Priority** P0 · **Depends on** V-WPN-008

#### V-WPN-010 · Hitscan and projectiles
**Requirement.** Pistols, SMGs, rifles, shotguns and the LMG are hitscan within their range. Sniper rifles fire projectiles at 850 m/s with 9.8 m/s² drop, the RPG-7 and grenades are physical projectiles, and all are simulated server-side with lag compensation for hitscan shots (see §12).
**Acceptance.**
- [cpu] An M24 shot at a target 400 m away arrives 0.47 s ± 0.02 s later and drops 1.1 m ± 0.1 m without scope adjustment.
**Priority** P0 · **Depends on** V-WPN-001

#### V-WPN-011 · Penetration
**Requirement.** Bullets pass through thin materials: glass, drywall, wooden doors and fences, with damage multiplied by 0.5 (rifles, LMG, snipers) or 0.3 (SMGs, pistols); shotgun pellets stop. Brick, stone, concrete and vehicles stop all bullets except the M82, which passes through one brick or concrete layer up to 0.3 m at 0.5 damage.
**Acceptance.**
- [cpu] An M4A1 round through a wooden door deals 13 damage to the target behind; through a brick wall 0.
- [cpu] An M82 round through a 0.25 m concrete wall deals 80 damage behind it.
**Priority** P1 · **Depends on** V-WPN-008

#### V-WPN-012 · Dropped weapons
**Requirement.** A dead player drops their primary with its current ammo; it stays in the world for 30 s and can be swapped for with E (0.4 s). Ammo of a matching type can be taken from a dropped weapon by walking over it.
**Acceptance.**
- [cpu] A dropped AKM exists for 30 s ± 1 tick then despawns; swapping for it gives its exact magazine and reserve counts.
**Priority** P1 · **Depends on** V-GAME-017

#### V-WPN-013 · Ammo resupply
**Requirement.** Every arena has at least 4 ammo boxes placed in cover that refill all carried weapons and throwables to their starting reserve and recharge after 30 s. Battle Royale instead uses five ammo types (pistol, SMG, rifle, shotgun, sniper) found as loot.
**Acceptance.**
- [cpu] A data check finds at least 4 ammo box points inside each of the 11 arenas.
- [cpu] Using an ammo box twice within 30 s refills only the first time.
**Priority** P0 · **Depends on** V-WPN-001

#### V-WPN-014 · Attachments
**Requirement.** Primaries accept optional optic (red dot, holographic, 3.5×), muzzle (suppressor: bot alert 15 m, damage × 0.9) and grip (recoil × 0.85, ADS time × 1.1) attachments chosen in custom loadouts and found as Battle Royale loot.
**Acceptance.**
- [cpu] An M4A1 with a suppressor deals 23.4 per body hit and alerts bots only within 15 m.
**Priority** P2 · **Depends on** V-WPN-002

#### V-WPN-015 · Weapon models and animations
**Requirement.** Every weapon has a first-person model with hands and a third-person model on the avatar's `hand_r` socket, with draw, holster, fire, tactical reload, empty reload, inspect and sprint animations. First-person models use real downloaded weapon models where available.
**Acceptance.**
- [gpu] A screenshot per weapon in first person at rest, mid-reload and aiming down sights shows the correct model and sight picture.
- [perf] Switching between all 14 firearms in 10 s causes no frame over 33 ms on the M1 Air.
**Priority** P0 · **Depends on** V-WPN-001

#### V-WPN-016 · Weapon sound
**Requirement.** Every firearm has its own close, mid (over 50 m) and distant (over 200 m) gunshot sounds, mechanical reload sounds and an interior reverb tail when fired inside a building. Suppressed weapons use a separate quiet set.
**Acceptance.**
- [cpu] Each firearm id maps to distinct close, mid and distant sound files that exist in the asset bundle.
- [human] A listener identifies the M4A1, AKM, M870 and M24 by sound alone in 8 of 10 trials.
**Priority** P1 · **Depends on** V-WPN-001

#### V-WPN-017 · Weapon availability by mode
**Requirement.** Every weapon including the hammer is available online and offline in every combat mode. Respawn modes use loadouts; Search and Destroy uses loadouts without the M82 and RPG-7; Battle Royale uses loot; Last Stand grants every weapon; Sandbox grants every weapon with unlimited ammo. Free Roam has no weapons at all: no guns, no hammer and no throwables.
**Acceptance.**
- [cpu] A test starts each mode online and offline and checks the set of obtainable weapon ids matches this table, with the empty set for Free Roam.
**Priority** P0 · **Depends on** V-WPN-002

#### V-WPN-018 · M4A1 carbine
**Requirement.** The M4A1 fires full-auto at 720 rpm for 26 damage, falling to 20 between 40 and 80 m, range 300 m. Magazine 30, reserve 150, ADS 0.18 s, reload 2.24 s tactical / 2.72 s empty (seat 1.44 s), red-dot sight, mobility × 1.0. Hip spread 0.0125, ADS 0.0012, moving +0.013 hip / +0.004 ADS, air 0.022, crouch −0.002, bloom 0.17 per shot decaying 1.5 /s.
**Acceptance.**
- [cpu] A sim test confirms 4 body hits at 30 m kill in 0.25 s and the stats match `weapons.json`.
**Priority** P0 · **Depends on** V-WPN-005, V-WPN-006

#### V-WPN-019 · AKM rifle
**Requirement.** The AKM fires full-auto at 600 rpm for 34 damage, falling to 25 between 25 and 70 m, range 300 m. Magazine 30, reserve 120, ADS 0.21 s, reload 2.5 s / 3.0 s, iron sights, mobility × 0.97, recoil 30 % stronger vertically than the M4A1.
**Acceptance.**
- [cpu] Three body hits at 20 m kill in 0.20 s; at 80 m four hits are needed.
**Priority** P1 · **Depends on** V-WPN-018

#### V-WPN-020 · MP5 submachine gun
**Requirement.** The MP5 fires full-auto at 850 rpm for 22 damage, falling to 15 between 15 and 40 m, range 120 m. Magazine 30, reserve 180, ADS 0.14 s, reload 2.0 s / 2.5 s, iron sights, mobility × 1.06, hip spread 30 % tighter than the M4A1.
**Acceptance.**
- [cpu] Five body hits at 10 m kill in 0.28 s.
**Priority** P1 · **Depends on** V-WPN-005

#### V-WPN-021 · P90 personal defence weapon
**Requirement.** The P90 fires full-auto at 900 rpm for 19 damage, falling to 13 between 12 and 35 m, range 100 m. Magazine 50, reserve 150, ADS 0.15 s, reload 2.7 s / 3.2 s, red-dot sight, mobility × 1.06.
**Acceptance.**
- [cpu] Six body hits at 10 m kill in 0.33 s; the magazine lasts 3.3 s of continuous fire.
**Priority** P1 · **Depends on** V-WPN-005

#### V-WPN-022 · M870 pump shotgun
**Requirement.** The M870 fires 8 pellets of 15 damage each in a 0.06 rad cone, each pellet falling to 4 between 8 and 25 m, range 40 m, pump-action at 68 rpm. Tube 6, reserve 30, loads 0.55 s per shell, ADS 0.20 s, mobility × 0.95; pellets cannot headshot for more than × 1.5.
**Acceptance.**
- [cpu] A centred shot at 6 m lands at least 7 of 8 pellets on a standing target and kills; at 20 m the same shot deals under 60.
**Priority** P1 · **Depends on** V-WPN-004

#### V-WPN-023 · M1014 semi-auto shotgun
**Requirement.** The M1014 fires 8 pellets of 11 damage each in a 0.07 rad cone, each pellet falling to 3 between 6 and 20 m, range 35 m, semi-auto at up to 200 rpm. Tube 7, reserve 28, 0.5 s per shell, mobility × 0.95.
**Acceptance.**
- [cpu] Two centred shots at 8 m kill within 0.30 s; a single shot does not.
**Priority** P1 · **Depends on** V-WPN-004

#### V-WPN-024 · M249 light machine gun
**Requirement.** The M249 fires full-auto at 750 rpm for 27 damage, falling to 22 between 50 and 90 m, range 300 m. Belt 100, reserve 200, ADS 0.38 s, reload 5.6 s / 6.4 s, holster 0.45 s and draw 0.55 s, red-dot sight, mobility × 0.85, hip spread 40 % wider than the M4A1 but bloom decaying faster when crouched.
**Acceptance.**
- [cpu] Four body hits at 40 m kill in 0.24 s; a reload from empty takes 6.4 s.
**Priority** P1 · **Depends on** V-WPN-005

#### V-WPN-025 · Mk 14 marksman rifle
**Requirement.** The Mk 14 fires semi-auto up to 330 rpm for 48 damage, falling to 40 between 120 and 250 m, range 400 m. Magazine 20, reserve 80, 3.5× scope, ADS 0.28 s, reload 2.6 s / 3.1 s, mobility × 0.93.
**Acceptance.**
- [cpu] Three body hits kill at 100 m in 0.36 s; one head hit (105.6) kills.
**Priority** P1 · **Depends on** V-WPN-007

#### V-WPN-026 · M24 bolt-action sniper rifle
**Requirement.** The M24 fires bolt-action at 45 rpm for 105 damage with no falloff, range 900 m, projectile at 850 m/s. Magazine 5, reserve 25, loads 0.6 s per round, 6× scope, ADS 0.40 s, mobility × 0.90, scope sway removed by holding breath. A head or upper-chest hit (above 1.0 m) kills; lower body hits deal 80.
**Acceptance.**
- [cpu] An upper-chest hit at 300 m kills from 100 health; a leg-height hit deals 80.
**Priority** P1 · **Depends on** V-WPN-007, V-WPN-010

#### V-WPN-027 · M82 anti-materiel rifle
**Requirement.** The M82 fires semi-auto at up to 60 rpm for 160 damage, range 1,200 m, projectile 850 m/s, penetrating one masonry layer (V-WPN-011). Magazine 10, reserve 20, 8× scope, ADS 0.55 s, reload 4.0 s / 4.8 s, mobility × 0.80. It disables vehicles in 3 hits and is found only as a Battle Royale supply-drop item, a Last Stand crate reward or in the Sandbox weapon menu.
**Acceptance.**
- [cpu] One body hit kills a 100-health player wearing 100 armour.
**Priority** P2 · **Depends on** V-WPN-010, V-WPN-011

#### V-WPN-028 · RPG-7 launcher
**Requirement.** The RPG-7 fires one rocket at 115 m/s that arms after 5 m and explodes on contact: 150 direct-hit damage plus 120 splash falling to 0 at 7 m. It carries 1 loaded plus 2 spare rockets, reloads in 3.5 s and has mobility × 0.85. Rockets break walls, windows, doors, props, small structures and vehicles into chunks, while large landmarks take visible scarring but never collapse; destruction is server-authoritative and resets each match (see §5).
**Acceptance.**
- [cpu] A rocket hitting a wall 3 m from the shooter does not explode; one hitting a wall 6 m away does.
- [cpu] A rocket fired at a breakable wall panel in a test scene destroys it on the server and the destruction appears on every client within 200 ms.
- [cpu] Ten rockets fired at the Bell Tower leave its collision geometry unchanged and add scar decals only.
**Priority** P1 · **Depends on** V-GAME-022, V-WPN-010

#### V-WPN-029 · M17 sidearm
**Requirement.** The M17 fires semi-auto up to 420 rpm for 34 damage, falling to 26 between 20 and 40 m, range 120 m. Magazine 15, reserve unlimited, ADS 0.14 s, reload 1.5 s / 1.9 s, mobility × 1.05; a press within 0.13 s of the next allowed shot is buffered.
**Acceptance.**
- [cpu] Three body hits at 15 m kill in 0.29 s; the reserve never decreases.
**Priority** P0 · **Depends on** V-WPN-005

#### V-WPN-030 · Glock 18 machine pistol
**Requirement.** The Glock 18 fires full-auto at 1,100 rpm for 16 damage, falling to 10 between 8 and 25 m, range 60 m. Magazine 20, reserve 100, ADS 0.13 s, reload 1.6 s / 2.0 s, mobility × 1.05, hip spread 60 % wider than the M17.
**Acceptance.**
- [cpu] Seven body hits at 5 m kill in 0.33 s; the magazine empties in 1.1 s.
**Priority** P1 · **Depends on** V-WPN-005

#### V-WPN-031 · S&W 686 revolver
**Requirement.** The 686 fires double-action up to 160 rpm for 55 damage, falling to 40 between 25 and 50 m, range 120 m. Cylinder 6, reserve 36, reload 2.8 s with a speed-loader, mobility × 1.05, heavy recoil.
**Acceptance.**
- [cpu] Two body hits at 20 m kill in 0.375 s; one head hit kills.
**Priority** P1 · **Depends on** V-WPN-005

#### V-WPN-032 · Rivet hammer
**Requirement.** The rivet hammer is a melee weapon every player carries online and offline in every combat mode (not in weapon-free Free Roam). A swing (windup 0.13 s, strike 0.09 s, follow-through 0.12 s, recover 0.26 s) hits the first target in a 2.2 m centre ray plus a ~7° ring for 70 damage, and kills instantly from behind (within 60° of the victim's back). V performs a quick swing with any weapon equipped.
**Acceptance.**
- [cpu] A front hit at 2.0 m deals 70; a hit at 2.4 m misses; a hit from directly behind kills from 100 health.
- [cpu] An online match accepts and validates hammer hits on the server.
**Priority** P0 · **Depends on** V-WPN-001

#### V-WPN-033 · M67 fragmentation grenade
**Requirement.** The frag grenade has a 4.0 s fuse that starts when the pin is pulled (cookable), is thrown at 18 m/s (underhand 9 m/s), bounces off surfaces and deals 130 damage within 2.5 m falling to 0 at 8 m. Players carry 1 in respawn modes (2 in Last Stand).
**Acceptance.**
- [cpu] A grenade cooked for 3.0 s explodes 1.0 s after release.
- [cpu] A target at 5 m in the open takes 71 damage ± 1.
**Priority** P1 · **Depends on** V-GAME-022

#### V-WPN-034 · M84 flashbang
**Requirement.** The flashbang explodes 1.5 s after release. Players with line of sight within 15 m are blinded white for up to 3 s (scaled by distance and by how directly they face it) and deafened for 3 s; bots lose their target for the same time.
**Acceptance.**
- [cpu] A player facing the flash at 3 m is blinded for 3.0 s; one facing away at the same distance for 1.0 s or less; one behind a wall not at all.
**Priority** P1 · **Depends on** V-GAME-022

#### V-WPN-035 · M18 smoke grenade
**Requirement.** The smoke grenade releases a cloud of 7 m radius for 18 s that blocks player and bot line of sight and spawn line-of-sight checks.
**Acceptance.**
- [cpu] A bot cannot acquire a target standing fully behind an active smoke cloud.
- [gpu] A screenshot through the cloud centre 5 s after release shows no visible player 10 m beyond.
**Priority** P1 · **Depends on** V-WPN-001

#### V-WPN-036 · C4 charge
**Requirement.** C4 is thrown up to 10 m, sticks to the first surface or vehicle it hits and is detonated by pressing fire again (or G) within 60 s: 150 damage within 2 m falling to 0 at 6 m, breaking doors, windows and destructible walls. It is destroyed by any bullet hit and lost when its owner dies.
**Acceptance.**
- [cpu] C4 stuck to a door and detonated destroys the door and deals 0 damage to a player 7 m away.
- [cpu] Shooting a placed charge removes it without exploding.
**Priority** P1 · **Depends on** V-GAME-022

## 8. Modes

### 8.1 Match framework

Every mode is a different set of rules on the same campus. A player picks a mode, alone with bots or in a room with friends, and the match runs through the same rhythm: a short warmup, the live match, a scoreboard, and straight into the next one. The rules a player learns offline are the rules online.

#### V-MODE-001 · Mode list
**Requirement.** FolkTown has exactly seven modes, each playable in single-player and online with up to 16 humans: Free-for-all ("Mall Brawl"), Team deathmatch ("Gold vs Black"), Search and Destroy, Battle Royale ("Campus Royale"), Last Stand (wave survival), Free Roam (the weapon-free living campus with non-combat quests) and Sandbox (open-world combat with weapons, God mode, spawning and combat quests). The six combat modes (FFA, TDM, Search and Destroy, Battle Royale, Last Stand, Sandbox) have no civilians and no civilian traffic; civilians exist only in Free Roam. All run on the shared rules in V-GAME-001.
**Acceptance.**
- [cpu] A test starts each of the five match modes once in the single-player worker and once on a local server and each reaches its end screen with bots only; Free Roam and Sandbox each load and run 10 minutes without errors in both.
- [cpu] The mode registry lists exactly the seven mode ids above, and a 10-minute run of each combat mode contains zero civilian or civilian-vehicle entities.
**Priority** P0 · **Depends on** none

#### V-MODE-002 · Mode definitions are data
**Requirement.** Each mode is defined in a data file (score limit, time limit, rounds, teams, respawn, regeneration, loadout or loot, allowed arenas, bot fill) read by `packages/sim`. Online, the server sends the full mode definition on join and the client builds its HUD, timers and end screen from it.
**Acceptance.**
- [cpu] Changing the FFA score limit to 20 in the mode data ends a bot-only FFA at 20 eliminations with no code change, online and offline.
**Priority** P0 · **Depends on** V-MODE-001

#### V-MODE-003 · Match phases
**Requirement.** Every match in the five match modes runs warmup (15 s, players move and shoot but nothing scores), live, and scoreboard (10 s), then the next match starts automatically in the same room with the same settings. Players who join during the scoreboard enter the next warmup. Free Roam and Sandbox are open sessions with no match phases.
**Acceptance.**
- [cpu] A bot-only FFA reports phase changes at 15 s, at the score or time limit, and 10 s later starts a new warmup with scores reset.
**Priority** P0 · **Depends on** V-MODE-002

#### V-MODE-004 · Arenas
**Requirement.** Arena modes (FFA, TDM, Search and Destroy, Last Stand) play inside one of 11 arenas carved from the whole-campus map: `belltower`, `union`, `founders`, `lawson`, `honors`, `krach`, `stadium`, `cary`, `slayter`, `statue` and `third-west`. The arena radius scales with player count, 80 m for up to 6, 110 m for 7–12 and 140 m for 13–16; leaving it starts a 5 s countdown after which the player dies. Arenas are chosen by the host or at random, never by vote, and their on-screen labels use the fictional stand-in names in `data/names.json`.
**Acceptance.**
- [cpu] For every arena id, a data test finds at least 40 valid spawn points, 4 ammo boxes and a closed boundary at each of the three radii.
- [cpu] A player 1 m outside the boundary dies 5.0 s later unless they return.
**Priority** P0 · **Depends on** V-MODE-002

#### V-MODE-005 · Room settings
**Requirement.** The host of a room (or the single-player menu) sets: mode, arena or random, score limit, time limit, bot count, bot difficulty, friendly fire, weather and time of day. Defaults come from the mode definition. Weather and time of day default to the live West Lafayette conditions from Open-Meteo, and the host can override both per match; competitive playlists can pin clear weather (see §6).
**Acceptance.**
- [cpu] A room created with TDM, `union`, 30 points, 5 minutes, 4 Brutal bots, friendly fire on and forced snow starts with exactly those values reported by the server.
- [cpu] A room created with weather left on default reports the conditions from a mocked Open-Meteo response; a competitive playlist with clear weather pinned ignores a mocked snowstorm.
**Priority** P0 · **Depends on** V-MODE-002

#### V-MODE-006 · Bot fill
**Requirement.** Bots fill empty seats. Online rooms default to 8 bots, adjustable 0–16, and a bot leaves when a human joins if seats are full. Single-player arena modes allow up to 31 bots; Battle Royale and Sandbox allow up to 128 bots. Free Roam has no combat bots; its people are civilians (see §9). Bots carry fictional names drawn from `data/names.json` and are marked "BOT" on the scoreboard.
**Acceptance.**
- [cpu] An online FFA with 15 humans and bot fill 8 holds 16 participants; the 16th human joining replaces a bot.
- [cpu] Every bot name in a 128-bot Sandbox session appears in the bot-name list of `data/names.json`.
- [perf] A single-player FFA with 31 bots on `stadium` holds 45 fps on the M1 Air at default quality.
**Priority** P0 · **Depends on** V-MODE-001

#### V-MODE-007 · Joining and team balance
**Requirement.** Players may join an online match in progress in respawn modes (entering as a spectator until the next round in Search and Destroy, and at the next match in Battle Royale). Team modes put a joiner on the smaller team and, between rounds or at death, move one player when team sizes differ by 2 or more.
**Acceptance.**
- [cpu] A TDM with teams 6 and 4 moves one player from the larger team at their next death; teams of 5 and 4 are left alone.
**Priority** P0 · **Depends on** V-MODE-003

#### V-MODE-008 · Ties and end screen
**Requirement.** When the time limit ends level, ties break by fewer deaths, then by who reached the score first, else the match is a draw. The end screen shows the winner, every participant's eliminations, deaths, assists, score, accuracy and headshot rate, the match MVP, and the XP earned (§11.5).
**Acceptance.**
- [cpu] Two FFA players tied at 18 eliminations with 9 and 11 deaths: the player with 9 deaths wins.
- [gpu] A screenshot of the end screen shows a row per participant with all listed columns.
**Priority** P0 · **Depends on** V-MODE-003

#### V-MODE-009 · Spectating
**Requirement.** Dead players in one-life modes and players who choose to watch can spectate teammates (in team modes) or anyone (in FFA and when the whole team is out) in first person or a free orbit camera, cycling with left and right mouse.
**Acceptance.**
- [cpu] A dead Search and Destroy player can cycle only through living teammates until their whole team is dead.
**Priority** P1 · **Depends on** V-MODE-003

### 8.2 Free-for-all

Everyone against everyone in one arena: drop in, fight, die, respawn three seconds later. It is the quickest way to warm up.

#### V-MODE-010 · FFA rules
**Requirement.** FFA ends when a player reaches 30 eliminations or after 600 s, whichever comes first; the highest score wins. Each elimination scores 1, suicides and falls score −1, regeneration and respawns are on and loadouts are used.
**Acceptance.**
- [cpu] A bot-only FFA ends on the tick the 30th elimination is credited, or at 600.0 s.
**Priority** P0 · **Depends on** V-MODE-003

#### V-MODE-011 · FFA in single-player
**Requirement.** Single-player FFA ("Mall Brawl") plays the human against up to 31 physical bots in the selected arena; deaths are credited to whoever actually dealt the damage. The arena stays fixed for the match, rotating only between matches.
**Acceptance.**
- [cpu] Over a 10-minute match every player death is credited to a bot whose bullets hit the player in the previous 10 s.
**Priority** P0 · **Depends on** V-MODE-010

### 8.3 Team deathmatch

Old Gold against Black. Squads move together through the arena, trading the same corners for ten minutes.

#### V-MODE-012 · TDM rules
**Requirement.** Two teams, Old Gold and Black, of up to 8 each; the first team to 50 eliminations or the leader after 600 s wins. Friendly fire is off by default, respawns spawn near living teammates away from enemies, and teammates show gold or black nameplates through walls within 60 m.
**Acceptance.**
- [cpu] A bot-only 8v8 TDM ends at 50 team eliminations or 600 s and no player ever damages a teammate with friendly fire off.
**Priority** P0 · **Depends on** V-MODE-003

#### V-MODE-013 · Team identity
**Requirement.** Each team's avatars carry their team tint on the avatar `tint` material, team-coloured HUD elements and a recorded team announcer line at round start (there is no voice chat); teams swap sides of the arena each match.
**Acceptance.**
- [gpu] A screenshot of an 8v8 shows each avatar tinted Old Gold (#CFB991) or Black (#000000 base with gold trim) according to team.
**Priority** P1 · **Depends on** V-MODE-012

### 8.4 Search and Destroy

One life, one charge, two sites. Attackers carry the charge into a building the players know from class; defenders hold the stairwells. Rounds are tense and short and every death matters.

#### V-MODE-014 · Search and Destroy rounds
**Requirement.** Two teams of up to 8 play rounds; the first team to win 6 rounds wins (at most 11). Each round has a 10 s freeze for loadout choice, then 120 s of play with one life per player and no regeneration. Teams swap attack and defence after round 5; at 5–5 the 11th round decides.
**Acceptance.**
- [cpu] A bot-only match records sides swapping after round 5 and ends the moment a team reaches 6 round wins.
**Priority** P1 · **Depends on** V-MODE-003

#### V-MODE-015 · The charge
**Requirement.** At round start one random attacker carries the charge; it drops where the carrier dies and any attacker can pick it up by walking over it. Defenders see the dropped charge on their map after 5 s.
**Acceptance.**
- [cpu] Killing the carrier leaves the charge at their position; another attacker walking over it becomes the carrier.
**Priority** P1 · **Depends on** V-MODE-014

#### V-MODE-016 · Plant and defuse
**Requirement.** The carrier plants by holding E for 5 s within 2.5 m of a site marker. A planted charge detonates after 40 s. A defender defuses by holding E for 7 s within 1.5 m; releasing resets the defuse to zero. Planting and defusing stop movement.
**Acceptance.**
- [cpu] A plant interrupted at 4.9 s does not plant; a defuse started at 32 s after plant finishes at 39 s and wins; one started at 34 s fails.
**Priority** P1 · **Depends on** V-MODE-015, V-GAME-017

#### V-MODE-017 · Round win conditions
**Requirement.** Attackers win a round by eliminating all defenders or by detonation; defenders win by eliminating all attackers before a plant, by defusing, or when the round clock expires with no charge planted. Eliminating all attackers after a plant does not win until the charge is defused.
**Acceptance.**
- [cpu] Tests cover each of the five outcomes and assign the round to the correct team.
**Priority** P1 · **Depends on** V-MODE-016

#### V-MODE-018 · Detonation
**Requirement.** Detonation deals 300 damage within 10 m falling to 0 at 25 m, kills anyone inside the site room, and breaks the site's windows, doors, nearby props and small structures into chunks on the server; any landmark at the site is scarred but never collapses, and everything resets at the next round.
**Acceptance.**
- [cpu] A player 12 m from detonation in the open takes 260 damage ± 1 and dies; at 26 m 0.
- [gpu] Screenshots before and after detonation at the `stadium` A site show broken windows and doors after, intact again at the next round start.
**Priority** P1 · **Depends on** V-MODE-016, V-WPN-028

#### V-MODE-019 · Search and Destroy sites
**Requirement.** Six arenas have two sites each: `belltower` A at the Bell Tower base, B at the WALC entrance; `union` A on the Union terrace, B at Stewart Center; `lawson` A on the Armory drill floor, B in the Lawson lobby; `founders` A in the Math courtyard, B at the CL50 entrance; `stadium` A on the Mackey concourse, B on the Stadium Mall plaza; `cary` A in the Cary Quad north-east courtyard, B under the south arch. Attacker and defender spawns sit at least 60 m apart, each about 25 s of sprinting from the nearer site. On-screen site labels show "A" or "B" with the stand-in place name from `data/names.json`.
**Acceptance.**
- [cpu] For each of the six arenas, navmesh paths from each spawn to each site measure 120–200 m for attackers and under 100 m for defenders.
**Priority** P1 · **Depends on** V-MODE-014

#### V-MODE-020 · Search and Destroy scoring
**Requirement.** Personal score per round: elimination 100, assist 50, plant 200, defuse 300, round win 150 to every team member. The scoreboard shows who carries the charge to attackers only and who is alive to both sides.
**Acceptance.**
- [cpu] A bot plant followed by a detonation win awards the planter 350 round score (200 + 150).
**Priority** P1 · **Depends on** V-MODE-017

### 8.5 Battle Royale

The whole campus is the arena. Players jump from an aircraft over West Lafayette, land on a roof they recognise, scramble for guns in a lecture hall and run ahead of a closing ring until one player or team is left standing.

#### V-MODE-021 · Battle Royale lobby and teams
**Requirement.** Battle Royale ("Campus Royale") runs solo, duos or squads of 4. Online, up to 16 humans are joined by bots to 48 participants; single-player puts one human against up to 128 bots. The whole campus map is the playing area and there is no arena boundary.
**Acceptance.**
- [cpu] A bot-only single-player match with 128 bots runs from drop to a single winner without errors.
- [perf] The same match holds 45 fps on the M1 Air at default quality during the first 60 s after landing, with bot simulation in a Web Worker.
**Priority** P1 · **Depends on** V-MODE-001

#### V-MODE-022 · The drop
**Requirement.** An aircraft crosses the map at 300 m altitude and 40 m/s on a random straight path through the central third. Players may jump any time and are auto-dropped after 60 s. Freefall reaches 50 m/s; the parachute opens on input or automatically at 120 m and glides at 12 m/s forward and 5 m/s down. Squads may follow a leader's jump.
**Acceptance.**
- [cpu] Every flight path passes within one third of the map radius of its centre; every player is on the ground within 120 s of match start.
- [cpu] A player who never presses anything lands safely under an automatic parachute.
**Priority** P1 · **Depends on** V-MODE-021

#### V-MODE-023 · The closing ring
**Requirement.** The safe zone starts as a circle covering the whole map (radius R0 equal to the map's circumradius) and closes over seven phases of wait / shrink / end radius / damage per second outside: 120 s/120 s/0.55 R0/1; 90/90/0.30/2; 75/75/0.16/4; 60/60/0.08/6; 45/45/0.04/8; 30/40/0.015/10; 20/30/0/15. Each new circle lies wholly inside the previous one at a random offset. Ring damage bypasses armour.
**Acceptance.**
- [cpu] A sim of the ring alone reaches radius 0 at 900 s ± 1 tick after landing time 0 and every circle is contained in its predecessor.
- [cpu] A player standing outside in phase 3 loses 4 health per second regardless of armour.
**Priority** P1 · **Depends on** V-MODE-021

#### V-MODE-024 · Loot
**Requirement.** At least 1,500 loot points across campus, denser inside large buildings and landmarks (WALC, the Union, the Armory, Bechtel). Loot spawns weapons, ammo, armour, consumables, throwables and attachments in four rarities (Common, Rare, Epic, Legendary), seeded per match. The M82 and RPG-7 appear only in supply drops.
**Acceptance.**
- [cpu] Over 100 seeded matches, every loot point produces an item at least once and no `m82` or `rpg7` spawns outside supply drops.
- [cpu] Every building with an enterable interior has at least one loot point.
**Priority** P1 · **Depends on** V-MODE-021

#### V-MODE-025 · Inventory
**Requirement.** A Battle Royale player carries two primaries, one sidearm, the hammer, up to 4 throwables, up to 6 consumables, one armour vest and ammo by type up to per-type caps. Picking up a weapon when full swaps it for the held one. No regeneration; healing comes from consumables only.
**Acceptance.**
- [cpu] A player with two primaries swapping onto a third drops the held one at their feet with its ammo.
**Priority** P1 · **Depends on** V-MODE-024

#### V-MODE-026 · Supply drops
**Requirement.** In phases 2 to 5 one supply drop per phase falls by parachute inside the next circle, marked on every map with a red smoke column visible from 400 m. Each contains one Legendary weapon (M82 or RPG-7 included), 100 armour and a med kit.
**Acceptance.**
- [cpu] Each bot-only match produces exactly four supply drops, each inside the then-current next circle.
**Priority** P1 · **Depends on** V-MODE-023, V-MODE-024

#### V-MODE-027 · Knock-down and revive
**Requirement.** In duos and squads a player reduced to 0 health is knocked down (crawling at 1 m/s, unable to shoot, 100 bleed-out health draining over 30 s) unless all teammates are already down. A teammate revives them by holding E for 5 s, restoring 30 health. Damage to a knocked player drains their bleed-out; a finishing shot counts as the elimination.
**Acceptance.**
- [cpu] A knocked player left alone dies 30.0 s later; one revived at 20 s stands with 30 health.
- [cpu] When the last standing squad member is knocked, the whole squad is eliminated.
**Priority** P1 · **Depends on** V-MODE-025, V-GAME-017

#### V-MODE-028 · Placement and victory
**Requirement.** Every player or team receives a placement when eliminated; the last player or team alive wins. Eliminated players may spectate their killer or teammates, or return to the menu without losing their placement.
**Acceptance.**
- [cpu] A 48-participant bot match assigns placements 1–48 (or 1–N teams) with no duplicates.
**Priority** P1 · **Depends on** V-MODE-021

#### V-MODE-029 · Vehicles in Battle Royale
**Requirement.** Campus vehicles (see §10) spawn at fixed points across the map, at least 20 per match, and can be driven, ridden and destroyed by any player.
**Acceptance.**
- [cpu] Every seeded match spawns at least 20 drivable vehicles at points listed in the vehicle spawn data.
**Priority** P2 · **Depends on** V-MODE-021

#### V-MODE-030 · Battle Royale map and HUD
**Requirement.** The HUD shows the current and next circle on a minimap and the full map (M), the phase timer, players remaining, own eliminations and teammates' health and positions; a ring indicator points the shortest way into the next circle.
**Acceptance.**
- [gpu] A screenshot in phase 2 shows both circles on the minimap, the countdown and the remaining-player count.
**Priority** P1 · **Depends on** V-MODE-023

### 8.6 Last Stand

Last Stand holds one corner of campus against endless waves of hostile bots, machines and robot hounds. Each wave is bigger and harder; a short breather between waves gives time to grab ammo and patch up before the next push.

#### V-MODE-031 · Waves
**Requirement.** Wave n spawns min(5 + 2n, 30) enemies, staggered every max(0.35, 0.9 − 0.04n) s starting 3.5 s into the wave, with up to 5 + min(5, ⌊n/2⌋) alive at once. Enemy health scales by min(2.5, 1 + 0.07(n − 1)), damage by min(2, 1 + 0.05(n − 1)) and fire cooldown by max(0.6, 1 − 0.03(n − 1)). A 9 s breather separates waves and a banner shows the bearing of the next spawn direction.
**Acceptance.**
- [cpu] A test of the wave generator for n = 1, 10, 20 and 30 matches all listed formulas exactly.
**Priority** P1 · **Depends on** V-MODE-001

#### V-MODE-032 · Last Stand resupply and scoring
**Requirement.** Clearing a wave grants +90 reserve ammo (up to 240) and +35 health. Kills score gull 100, hound 250 and armed bot 200, each × (1 + 0.1(wave − 1)), and clearing wave n adds 500 × n. Every fifth wave drops a crate with an M82 or RPG-7.
**Acceptance.**
- [cpu] A hound killed in wave 6 scores 375; clearing wave 6 adds 3,000.
- [cpu] Clearing wave 5 spawns exactly one heavy-weapon crate.
**Priority** P1 · **Depends on** V-MODE-031

#### V-MODE-033 · Co-op Last Stand
**Requirement.** Last Stand runs alone or online with 1–16 humans. Each extra human adds 2 to the maximum enemies alive at once. Downed players can be revived by teammates (5 s hold, 30 health); dead players respawn at the next wave break. The game ends when every human is down or dead.
**Acceptance.**
- [cpu] A 4-human co-op test caps alive enemies at 6 more than the solo value for the same wave.
- [cpu] With every human downed, the game-over screen appears within 1 s.
**Priority** P1 · **Depends on** V-MODE-031

#### V-MODE-034 · Last Stand setup
**Requirement.** Before starting, the player picks an arena, a difficulty (V-GAME-038) and an enemy roster (bots, machines or mixed). A run's score, wave reached and time survived save to the player's profile; the best run per arena is shown on the menu.
**Acceptance.**
- [cpu] Finishing a run that beats the stored best for `lawson` replaces it in the profile, online and in the offline cache.
**Priority** P1 · **Depends on** V-MODE-032

### 8.7 Free Roam

Free Roam is the peaceful living campus with no clock and no guns. Students, staff and vendors walk between classes, buses and cars drive the streets, and players walk, fly over the Engineering Mall, drive a campus vehicle down State Street, change the weather and time of day, and take non-combat quests from people around campus. Nobody can fire, and nobody can be hurt.

#### V-MODE-035 · Free Roam world
**Requirement.** Free Roam loads the whole walkable campus with the living campus active (civilians: students, staff, vendors and NPC drivers, plus civilian traffic; see §9), single-player or online with up to 16 humans. There are no scores, no time limit, no arena boundary, no combat bots and no hostile force. Free Roam is the only mode with civilians, and the living-campus crowd counts in §9 are measured in Free Roam.
**Acceptance.**
- [cpu] A player can walk from the Bell Tower to the stadium and to the Armory in one Free Roam session with no boundary death.
- [cpu] A 10-minute Free Roam session at default density contains civilian pedestrians and civilian vehicles and zero combat bots.
**Priority** P0 · **Depends on** V-MODE-001

#### V-MODE-036 · Fly mode
**Requirement.** In Free Roam and Sandbox, Y or double-tapping Space toggles fly: no gravity, collision or damage, eleven speed steps (3, 5, 8, 12, 18, 26, 38, 55, 80, 120, 180 m/s; mouse wheel or +/− change step), Ctrl × 3 boost, maximum height 1,500 m. Landing exits fly on the ground.
**Acceptance.**
- [cpu] At step 6 forward speed measures 26 m/s; with Ctrl, 78 m/s; altitude never exceeds 1,500 m.
**Priority** P0 · **Depends on** V-MODE-035

#### V-MODE-037 · Free Roam is weapon-free
**Requirement.** Free Roam has no weapons: players spawn with nothing equipped, the fire, aim, reload, melee and throw inputs do nothing, no weapon menu, pickup, ammo box or loadout exists, and no God mode toggle is needed. Nothing deals damage to players or civilians: falls, vehicle collisions and out-of-world rescue cost no health, and destruction is off.
**Acceptance.**
- [cpu] A Free Roam test presses fire, aim, melee and throw for 60 s and records zero shots, swings, throws and damage events.
- [cpu] A 50 m fall and a vehicle hitting a civilian at 20 m/s both leave the player and the civilian at full health.
**Priority** P0 · **Depends on** V-MODE-035

#### V-MODE-038 · Free Roam vehicles
**Requirement.** A Free Roam vehicle menu places any campus vehicle (see §10) a few metres in front of the player, up to 1 per player at a time, for walking, flying and driving around campus. It places no bots, props or target dummies; those exist only in Sandbox.
**Acceptance.**
- [cpu] Calling a vehicle in Free Roam places it within 6 m of the player on a drivable surface; calling a second removes the first.
- [cpu] The Free Roam menu data offers vehicle entries only.
**Priority** P1 · **Depends on** V-MODE-035

#### V-MODE-039 · World controls
**Requirement.** Free Roam lets the player (or the online host) set the time of day, freeze time, set weather or return to live weather, and set living-campus density (civilians and traffic) from empty to busy. T opens fast travel to the 33 viewpoints in `src/campus/hifi/viewpoints.json` and M the map with click-to-travel.
**Acceptance.**
- [cpu] Choosing each of the 33 viewpoints places the camera at its stored position and heading.
- [gpu] Screenshots at 06:00, 12:00 and 21:00 at the Bell Tower show dawn, midday and night lighting.
- [cpu] Setting density to empty removes every civilian and civilian vehicle within 5 s; setting it to busy raises the counts to the §9 busy values.
**Priority** P1 · **Depends on** V-MODE-035

#### V-MODE-040 · Online Free Roam permissions
**Requirement.** The online host of a Free Roam room chooses whether guests may fly, call vehicles and change world settings. There is no player-vs-player damage setting because Free Roam has no weapons. Quests, races and exploration in Free Roam count toward the profile's quest, viewpoint and race stats.
**Acceptance.**
- [cpu] With guest flying off, a guest's fly toggle is refused by the server; turning it on allows it.
- [cpu] Completing a Free Roam courier quest online increments the profile's quests-completed total by 1.
**Priority** P1 · **Depends on** V-MODE-035

### 8.8 Quests

Around campus stand people who need something done. In Free Roam the jobs are peaceful: deliver a package across the Mall before the bell, find a hidden plaque, race a cart through checkpoints, reroute a Bechtel delivery robot. In Sandbox the jobs are fights against Ironvale Security, a fictional private military company: take out a target, escort someone through a hostile quad, hold a doorway, clear a building. Each has a marker, a timer and a reward, and finishing them builds a player's service record.

#### V-MODE-041 · Quest givers
**Requirement.** Quests come from unnamed, fictional quest givers standing at at least 12 locations across campus in both Free Roam and Sandbox, shown by a gold marker visible from 150 m and on the map. Free Roam givers offer non-combat quests and Sandbox givers offer combat quests. Quest givers cannot be harmed in any mode and never resemble real people.
**Acceptance.**
- [cpu] A data check finds at least 12 quest-giver points, each reachable on the navmesh, present in both Free Roam and Sandbox.
- [cpu] In Sandbox, shooting and exploding a quest giver deals no damage and does not fail any quest.
**Priority** P1 · **Depends on** V-MODE-035

#### V-MODE-042 · Quest types and roster
**Requirement.** At least 30 quests exist. Free Roam has at least 12 non-combat quests of these types: courier (carry an item to a destination in a set time); landmark hunt (find and photograph clues); vehicle race (checkpoints in a set time); systems hack (hold E for 6 s on a Bechtel delivery robot or campus terminal to reroute it, with no combat). Sandbox has at least 18 combat quests of these types: assassination (target with 2–6 guards, 8 min limit, a search circle that shrinks from 100 m as the player gets closer); escort (keep a walking companion alive to a destination through hostiles); defend (hold a spot for 3 min); building clearance (eliminate all hostiles in a building); supply run (collect 5 crates under fire); hack (hold E for 6 s on a Bechtel robot to make it an ally for 120 s). Every assassination target and hostile quest NPC belongs to Ironvale Security, a neutral fictional private military company in grey-and-olive uniforms with its own fictional logo; no hostile force uses a school rivalry, rival-school colours or any real university's name, colours, marks or people.
**Acceptance.**
- [cpu] The quest data file lists at least 30 quests, at least 12 in Free Roam and 18 in Sandbox, and every type above at least twice in its mode; no Free Roam quest spawns a hostile or requires a weapon.
- [cpu] Every hostile in the quest data has faction `ironvale`, and a text scan of quest data and hostile assets finds no real university name.
**Priority** P1 · **Depends on** V-MODE-041

#### V-MODE-043 · Quest flow
**Requirement.** Pressing E on a giver shows the quest brief, reward and time limit; accepting shows objectives on the HUD and a waypoint, with one active quest at a time. Failing (timer, companion death, or player death in Sandbox) shows the reason and offers retry from the giver. Completing awards the reward immediately.
**Acceptance.**
- [cpu] Accepting, abandoning, failing by timer and completing a courier quest produce the right HUD and profile changes in each case.
**Priority** P1 · **Depends on** V-MODE-042

#### V-MODE-044 · Quest rewards and progress
**Requirement.** Each quest awards 250–1,000 XP and some award cosmetics (weapon skins, hair, accessories, body presets). Completion is stored per device-token profile; repeat completions give 25 % XP and no cosmetic.
**Acceptance.**
- [cpu] Completing a quest twice awards full XP then 25 %, and its cosmetic only once.
**Priority** P1 · **Depends on** V-MODE-043

#### V-MODE-045 · Daily quests
**Requirement.** Three daily quests, picked by a seed from the date, reset at 00:00 in America/Indiana/Indianapolis and award double XP on first completion that day.
**Acceptance.**
- [cpu] Two clients on the same date get the same three daily quests; the set changes at 00:00 Eastern.
**Priority** P2 · **Depends on** V-MODE-044

#### V-MODE-046 · Co-op quests
**Requirement.** Online, in Free Roam and Sandbox, a player can share the active quest with players within 50 m; everyone who takes part gets the reward, and Sandbox combat quests scale Ironvale Security counts by 1 + 0.5 per extra player.
**Acceptance.**
- [cpu] A shared building-clearance quest with 3 players spawns twice the solo hostile count and rewards all three.
**Priority** P2 · **Depends on** V-MODE-043

#### V-MODE-047 · Quest testing
**Requirement.** Every quest is data-defined (giver, type, objectives, timers, spawns, reward) and has a headless test in which a scripted bot completes it.
**Acceptance.**
- [cpu] The quest test suite runs every quest headlessly and each completes inside its time limit.
**Priority** P1 · **Depends on** V-MODE-042

### 8.9 Sandbox

Sandbox is the whole campus as a combat playground. Players take any gun from the armoury with unlimited ammo, switch on God mode, set up a range of target dummies on the Memorial Mall, spawn friendly or hostile bots and vehicles, blow walls out of a classroom block and reset it, and take combat quests against Ironvale Security. There are no civilians and no civilian traffic; the only people on campus are players, spawned bots, Ironvale Security quest forces and the unharmable quest givers. The Union Great Hall is a safe room where nobody can be shot.

#### V-MODE-048 · Sandbox world
**Requirement.** Sandbox loads the whole walkable campus, single-player or online with up to 16 humans, with no scores, no time limit and no arena boundary. It has no civilians and no civilian traffic: the only NPCs are spawned bots, Ironvale Security quest forces and quest givers. Destruction is on (see §5).
**Acceptance.**
- [cpu] A 30-minute Sandbox session at every world setting contains zero civilian pedestrians and zero civilian vehicles.
- [cpu] A player can walk from the Bell Tower to the stadium in one Sandbox session with no boundary death.
**Priority** P1 · **Depends on** V-MODE-001

#### V-MODE-049 · Sandbox weapons and God mode
**Requirement.** The Sandbox weapon menu gives any weapon from the roster (V-WPN-001) with unlimited ammo, all skins and all attachments. A God mode toggle makes the player take no damage from any source.
**Acceptance.**
- [cpu] The Sandbox weapon menu offers all 19 roster ids, and firing 1,000 M4A1 rounds leaves the reserve unchanged.
- [cpu] With God mode on, an RPG-7 hit and a 50 m fall leave the player at 100 health.
**Priority** P1 · **Depends on** V-MODE-048, V-WPN-001

#### V-MODE-050 · Sandbox spawn menu
**Requirement.** A spawn menu places, at the crosshair point, bots (friendly or hostile, 1–32 per use, any difficulty and weapon, up to 128 in the world), vehicles, props and target dummies that show damage numbers. The spawn menu offers no civilians.
**Acceptance.**
- [cpu] Spawning 32 hostile bots four times leaves 128 bots; a fifth request is refused with a message.
- [cpu] A target dummy hit by an M4A1 body shot shows "26".
- [cpu] The spawn menu data contains no civilian entries.
**Priority** P1 · **Depends on** V-MODE-048

#### V-MODE-051 · Sandbox world controls
**Requirement.** Sandbox lets the player (or the online host) set the time of day, freeze time, set weather or return to live weather, reset all destruction to the intact campus, and clear all spawned bots, vehicles, props and dummies. Fly mode (V-MODE-036), T fast travel and M click-to-travel work as in Free Roam.
**Acceptance.**
- [cpu] After C4 breaks three doors and a wall, "reset destruction" restores every broken piece on the server and every client within 1 s.
- [cpu] "Clear spawns" removes every spawned bot, vehicle, prop and dummy and leaves quest givers in place.
**Priority** P1 · **Depends on** V-MODE-048, V-MODE-036

#### V-MODE-052 · Union Great Hall safe zone
**Requirement.** In Sandbox the Great Hall of the Union (labelled with its stand-in name from `data/names.json`) is a safe zone: nobody inside it can be shot or damaged, players inside cannot fire, throw or swing, explosions do not reach into it, and bots never target anyone inside. A HUD banner shows "Safe zone" on entry.
**Acceptance.**
- [cpu] A player inside the Great Hall takes 0 damage from rifle fire, a frag and an RPG-7 fired from outside, and their own fire input produces no shot.
- [cpu] A hostile bot with line of sight to a player inside the Great Hall never acquires them as a target over a 5-minute test.
**Priority** P1 · **Depends on** V-MODE-048

#### V-MODE-053 · Online Sandbox permissions
**Requirement.** The online host of a Sandbox room chooses whether guests may fly, use God mode, spawn bots, vehicles, props and dummies, reset destruction and change world settings, and whether player-vs-player damage is on (off by default). Combat in Sandbox does not count toward combat stats or leaderboards; quests do.
**Acceptance.**
- [cpu] With PvP off, a guest's shots do no damage to other humans; turning it on lets them.
- [cpu] Eliminations in Sandbox leave the profile's elimination total unchanged; a completed Sandbox quest increments quests completed.
**Priority** P1 · **Depends on** V-MODE-048

## 9. NPCs and AI

### 9.1 One NPC system for the whole campus

Everyone the player meets who is not a person at a keyboard comes from one system: combat Bots, the operators, executives and bodyguards of Ironvale Security (a fictional private military company), Campus Defence, quest givers, lab robots, Moonship delivery robots and the squirrels on Memorial Mall, and, in Free Roam only, the students hurrying to class, grounds crew, vendors and NPC drivers of the living campus. They all walk the same map, from the Wabash bank to the far-west woods and up the stairs inside WALC, see and hear the world through the same senses, and run in a background worker so the frame stays smooth. Online, the same code runs on the server.

#### V-NPC-001 · One NPC system and its type roster
**Requirement.** Every non-player character is an instance of one NPC system with a fixed type roster: `bot`, `student`, `staff`, `vendor`, `crowd`, `campus-defence`, `ironvale`, `target`, `bodyguard`, `quest-giver`, `lab-robot`, `moonship`, `drone`, `driver`, `pilot` and `wildlife`. Each type is a data entry (model set, animation set, perception, damage rule, behaviour tree, simulation tier, modes it may spawn in), not separate code paths per mode. Single-player and online play run the same NPC rules from `packages/sim`. The old Saltline single-player enemy code (`enemies.js`) stays in the repository only as a comparison build until an owner plays both builds and signs off that the feel matches, and is then deleted.
**Acceptance.**
- [cpu] a unit test in `packages/sim` enumerates the roster and asserts each of the 16 types has a complete data entry (models, animations, perception, damage rule, behaviour, tier, allowed modes)
- [cpu] `packages/sim/test/forbidden-imports.test.ts` passes with the NPC code inside `sim` (no browser or Node imports)
- [cpu] a test asserts the default single-player build spawns every NPC through `packages/sim` and never imports Saltline's `enemies.js`
- [human] an owner plays the single-player build on the shared rules and the Saltline comparison build and signs off that the feel matches
- [cpu] after that sign-off, a repository check asserts `enemies.js` and its single-player enemy wiring no longer exist
**Priority** P0 · **Depends on** none

#### V-NPC-002 · Navigation over the whole campus
**Requirement.** NPC navigation covers the entire playable map (x −3350…+800, z −1460…+2450 plus the Celery Bog and Lilly Nature Center lobes): streets, paths, lawns, plazas, parking lots and garages, terrain slopes up to 35° (Slayter Hill, the river banks, the Ross-Ade and Mackey bowls) and the interiors of every enterable building, floor by floor. At least 99.5 % of the area a standing player capsule can walk to belongs to one connected navigation component.
**Acceptance.**
- [cpu] a node script walks a standing capsule over the Collision bake, compares it with the nav data and reports the connected share (≥ 99.5 %) and every island over 50 m²
- [cpu] path queries succeed from the Bell Tower to: the base of the Bell Tower between its piers, the WALC concourse, the HSSE Library rotunda in Stewart, the top of Slayter Hill, the Ross-Ade concourse, the KLAF terminal, the Celery Bog trailhead
- [cpu] a 1.5 km path query returns in ≤ 3 ms (p95) on the baseline machine's CPU in the worker
**Priority** P0 · **Depends on** none

#### V-NPC-003 · Doorways, stairs and floors
**Requirement.** Navigation is layered by floor: every enterable building's floors join through its real stairs, ramps and doorways, and the building joins the outside only through its real entrances. Every ordinary building has a room-kit interior (lobby, hallways, classrooms, stairwells) behind its real doors and every hero building a hand-built interior (see §4 interiors), and NPCs navigate both. Openings 0.8 m wide or more (a single door) and 2.0 m high are passable; low walls up to 1.0 m are vaultable links; drops up to 3 m are one-way links. NPCs never path through walls, closed glass or a gap a player capsule cannot pass.
**Acceptance.**
- [cpu] a test lists every enterable building's floors, room-kit and hand-built alike, and asserts each floor is reachable from the street through a door and back
- [cpu] capsule replays of 1,000 random NPC paths through interiors produce zero wall penetrations and zero paths through gaps narrower than 0.8 m
- [gpu] a recorded Bot walks from the Memorial Mall into WALC, up to the third floor and out the other side without clipping, on a GPU verifier Mac
**Priority** P0 · **Depends on** V-NPC-002

#### V-NPC-004 · One map for single-player and online
**Requirement.** Single-player and the game server build their navigation from the same source, the Collision bake (`pnpm net:bake`), so a path that exists in one exists in the other. Any change to colliders rebuilds the navigation in the same bake, and the nav's hash is part of the world id.
**Acceptance.**
- [cpu] a test builds the nav from the bake in both the browser build and the server bundle and asserts the two are byte-identical
- [cpu] the bake check fails when colliders change and the nav was not rebuilt
**Priority** P0 · **Depends on** V-NPC-002

#### V-NPC-005 · Navigation that follows a changing world
**Requirement.** In combat modes and Sandbox, walls, windows, doors, props and small structures break (server-authoritative, reset each match; see §5 destruction), and when one is destroyed, a vehicle parks or burns out, or a door is blocked, the affected nav cells update within 1 s for every NPC and every client; NPCs mid-route replan around new blockages and use new openings (a blown-out wall becomes a way in). Landmarks scar but never collapse, so their nav never changes.
**Acceptance.**
- [cpu] a sim test destroys a wall section, then asserts a path through the new hole exists within 60 Ticks, and that a burnt-out car closes its footprint within 60 Ticks
- [cpu] a sim test hits the Bell Tower with every explosive and asserts its nav cells are unchanged
- [cpu] online, a server test asserts the nav update reaches a connected test client in the same Snapshot window as the destruction event
**Priority** P1 · **Depends on** V-NPC-003

#### V-NPC-006 · Simulation in a worker
**Requirement.** In single-player all NPC thinking, navigation and the fixed 60 Hz simulation run in a dedicated Web Worker; the main thread only draws the latest state, interpolated between steps. The worker reports its own time per Tick to the F3 overlay.
**Acceptance.**
- [cpu] a test asserts the single-player build creates the simulation worker and that no NPC behaviour module is imported by the main-thread bundle
- [perf] with 128 Bots in a match, main-thread NPC cost (state copy plus animation) is ≤ 2.0 ms per frame on the M1 baseline
**Priority** P0 · **Depends on** V-NPC-001

#### V-NPC-007 · Deterministic, headless NPCs
**Requirement.** Every NPC draws randomness only from its own seeded generator, in a fixed order, with no clocks; the same seed and inputs give the same NPC trace. A headless command runs a full match of any mode, with any NPC mix, in Node with no browser.
**Acceptance.**
- [cpu] two headless runs of a 10-minute 32-Bot Sandbox match, and two of a 10-minute Free Roam session with Full campus life, each pair with the same seed, produce identical state hashes every 600 Ticks
- [cpu] `pnpm verify:cpu` includes a headless 128-Bot free-for-all that finishes with a winner
**Priority** P0 · **Depends on** V-NPC-001

#### V-NPC-008 · Simulation tiers by distance
**Requirement.** NPCs run in three tiers relative to the nearest player: full (within 80 m or in sight: 60 Hz steering, plans every 3 Ticks), reduced (80–300 m: 10 Hz, simplified collision), and abstract (beyond 300 m: schedule and road-graph position only, about 1 Hz). Promotion to full tier is invisible: an NPC never pops, teleports or restarts its activity when it comes into view.
**Acceptance.**
- [cpu] a test moves a probe player across campus and asserts every NPC's tier matches its distance and sight, and that position error on promotion is ≤ 0.5 m
- [gpu] a scripted fly-through at 15 m/s along State Street shows no visible NPC pops in a frame-by-frame review
**Priority** P0 · **Depends on** V-NPC-006

#### V-NPC-009 · Senses: sight, hearing, darkness and weather
**Requirement.** All NPCs share one perception model: sight is a line-of-sight test from eye to eye inside a view cone, seeing through glass but not walls or foliage cards thicker than 2 m; sight range drops to 60 % at night away from lamps and to 50 % in heavy rain, snow or fog. Gunshots are heard at a per-weapon radius outdoors (rifle 150 m, pistol 90 m, suppressed 25 m) and at 30 % of it through each wall; explosions at 300 m; vehicle crashes at 80 m.
**Acceptance.**
- [cpu] unit tests cover sight through a window, blocked by a wall, at night under and away from a lamp, and in each weather state
- [cpu] unit tests assert a rifle shot is heard at 149 m outdoors and not at 151 m, and is heard through one wall at 45 m but not at 46 m
**Priority** P0 · **Depends on** V-NPC-001

#### V-NPC-010 · Who can be hurt
**Requirement.** Damage follows a fixed matrix and applies only in the combat modes (free-for-all, team deathmatch, Search and Destroy, Battle Royale, Last Stand and Sandbox); in Free Roam nothing takes damage. Damageable by players, Bots and each other: `bot`, `ironvale`, `target`, `bodyguard`, `lab-robot`, `moonship`, `drone`. Never damageable by anything: `campus-defence`, `quest-giver`. The civilian types `student`, `staff`, `vendor`, `crowd`, `driver` and `pilot` spawn only in Free Roam and are never damaged; `wildlife` is never damaged in any mode. Explosions, falls, fire and vehicles obey the same matrix.
**Acceptance.**
- [cpu] a table-driven test in Sandbox fires every weapon, an explosion, a fall and a vehicle impact at every NPC type that may spawn there and asserts health changes exactly per the matrix
- [cpu] a Free Roam test drives a vehicle into and drops a fall onto every NPC type that may spawn there and asserts no health change
**Priority** P0 · **Depends on** V-NPC-001

#### V-NPC-011 · Stand-in names, no real people
**Requirement.** Every name an NPC shows or says (Bot callsigns, quest giver titles, target names, the hostile company, vendors, buildings in dialogue, teams) comes from `data/names.json` or a fictional list; no NPC is named after a real person, donor or Purdue figure. No real or fictional rival university appears anywhere: the hostile force is Ironvale Security, a fictional private military company with no link to any school. No NPC sings, plays or chants a real school song. Server Bot names follow the same rule.
**Acceptance.**
- [cpu] a test scans every NPC name list and dialogue file against a blocklist of real names (all `real` entries in `data/names.json`, "Purdue", "Boilermaker", "Hoosier", "Indiana University", "Crimson State", "Hail Purdue") and fails on any hit
**Priority** P0 · **Depends on** none

#### V-NPC-012 · Characters, animation and drawing cost
**Requirement.** Humanoid NPCs use downloaded rigged character models and motion-capture animation sets wherever they exist, with at least 30 distinct civilian looks (Free Roam), 6 Campus Defence, 8 Ironvale Security operator, 6 Ironvale executive and bodyguard, and 12 quest giver looks. Each humanoid has at least: idle, walk, jog, sprint, crouch walk, sit (bench, chair, grass), stand and talk, phone, carry tray, flee (targets escaping to a vehicle), fire (rifle, pistol), reload, vault, climb stairs, hit react, death. Within 40 m NPCs are fully animated skinned meshes; 40–120 m they use reduced bones at 15 Hz; beyond 120 m they are instanced impostors.
**Acceptance.**
- [cpu] a data check counts looks per type and animation clips per humanoid and fails below the listed numbers
- [perf] in Free Roam, 250 visible civilians at mixed distances cost ≤ 3.0 ms GPU and ≤ 1.0 ms CPU per frame on the M1 baseline
- [gpu] side-by-side shots of near, mid and impostor NPCs pass a visual rubric (no T-poses, no sliding feet over 0.2 m per step, impostor silhouette matches the mesh)
**Priority** P0 · **Depends on** V-NPC-008

### 9.2 Combat Bots

Bots are opponents and teammates that play exactly like people: the same capsule, the same guns, the same 100 health. A Bot on Easy wanders, reacts late and misses a lot; on Hard it checks corners, uses cover and flanks through buildings. Bots fight each other as well as the player, so a 128-Bot free-for-all sounds like a war across the whole campus.

#### V-NPC-013 · Bots play by player rules
**Requirement.** A Bot moves, aims and attacks only by writing the same per-Tick Command a person's client sends, through the same movement, weapon and health rules (100 health, the same spawn protection and respawn delay). Bots get no extra health, damage or speed on any difficulty.
**Acceptance.**
- [cpu] a test asserts every Bot action in a 10-minute headless match went through `stepPlayer` and `stepWeapon` and that no Bot state field was written elsewhere
- [cpu] a test asserts Bot health, move speed and weapon damage equal a person's at every difficulty
**Priority** P0 · **Depends on** V-NPC-001

#### V-NPC-014 · Three difficulties
**Requirement.** Bots have three difficulties, Easy, Normal and Hard, that change only perception and decision numbers: reaction time 0.65 / 0.45 / 0.30 s; aim spread far/near 0.09–0.036 / 0.07–0.028 / 0.05–0.02; sight range 35 / 45 / 60 m; burst cooldown 1.1–2.3 / 0.9–1.9 / 0.7–1.4 s; Bots attacking one target at once 1 / 2 / 4; grenades and flanking off / on / on. The same names and numbers are used in single-player and online.
**Acceptance.**
- [cpu] a test asserts the three tunings match the numbers above in both the single-player and server builds
- [cpu] a test asserts the menu, the URL `?difficulty=easy|normal|hard` and the server room setting all map to these three tunings
**Priority** P0 · **Depends on** V-NPC-013

#### V-NPC-015 · Difficulties that feel different
**Requirement.** The difficulties are measurably ordered. Against a scripted reference target that strafes at 4.4 m/s at 20 m, Easy lands 15–25 % of shots, Normal 25–40 %, Hard 40–60 %. In 1v1 duels with equal weapons, Hard beats Normal and Normal beats Easy in at least 65 % of 200 duels each.
**Acceptance.**
- [cpu] a headless duel ladder runs 200 seeded duels per pair across 5 arenas and asserts the win rates and hit rates above
- [human] owners play 10 minutes on each difficulty and rank them in the intended order
**Priority** P1 · **Depends on** V-NPC-014

#### V-NPC-016 · Bot behaviour repertoire
**Requirement.** Bots roam, investigate sounds and damage, engage (move to an attack spot, aim, raise, burst, strafe, relocate), search where a target was last seen, retreat and recover when below 35 health, reload behind cover, pick up dropped weapons, ammo and health, and eat at dining courts for boosts when the mode allows it.
**Acceptance.**
- [cpu] scenario tests in `packages/sim` trigger each behaviour (a heard shot, damage from behind, lost sight, low health, empty magazine, a dropped weapon in reach) and assert the expected mode change within 1 s
**Priority** P0 · **Depends on** V-NPC-013

#### V-NPC-017 · Using cover
**Requirement.** Cover points are baked from the collision world at every wall corner, pillar, low wall, planter, parked vehicle, bench row and window sill along the nav. A Bot under fire on Normal or Hard reaches cover that blocks the shooter's line of sight within 1.5 s when cover exists within 10 m, and peeks to fire from it.
**Acceptance.**
- [cpu] a data check counts cover points (≥ 1 per 100 m² of walkable outdoor area in built-up hotspots such as `walc`, `memorial-mall`, `engineering-fountain`, `union`)
- [cpu] a scenario test shoots at a Normal Bot near cover 200 times and asserts it is in cover within 1.5 s in ≥ 90 % of trials
**Priority** P1 · **Depends on** V-NPC-016

#### V-NPC-018 · Teamwork
**Requirement.** In team modes Bots on one team share sightings, avoid crowding one doorway, rally to a teammate under attack within 18 m, split to flank on Normal and Hard, and trade (a teammate engages the killer within 3 s of a death in sight). A director limits how many Bots attack one target at once, per difficulty.
**Acceptance.**
- [cpu] scenario tests assert sighting sharing, rally radius, the per-difficulty attacker limit and trade timing in team deathmatch
**Priority** P1 · **Depends on** V-NPC-016

#### V-NPC-019 · Every Bot is a real fighter
**Requirement.** Every Bot in a match has a body in the world and fights every hostile combatant (other Bots, players, Ironvale Security operators and enemy robots), not only the player. There are no scoreboard-only Bots and no invented kills: every kill on the scoreboard happened in the simulation.
**Acceptance.**
- [cpu] a headless 31-Bot free-for-all with the player idle asserts Bots kill each other, that every kill event names a real hit, and that the scoreboard equals the sum of kill events
**Priority** P0 · **Depends on** V-NPC-013

#### V-NPC-020 · Indoors and up high
**Requirement.** Bots enter buildings, clear rooms, use stairs, fight across floors and from windows, and hold strong positions at landmarks (the Bell Tower plaza, the WALC concourse and terraces, the Union's ballroom stairs, the Armory drill hall, the Ross-Ade stands, Mackey's concourse). In a 20-minute 64-Bot free-for-all, at least 25 % of kills happen inside or between buildings.
**Acceptance.**
- [cpu] a headless match logs kill positions and asserts ≥ 25 % are inside a building footprint or across floors
- [gpu] a recorded spectator run shows Bots climbing stairs in WALC and Stewart without stalling
**Priority** P1 · **Depends on** V-NPC-003, V-NPC-016

#### V-NPC-021 · Bots know the modes
**Requirement.** Bots play every combat mode's objective, not only deathmatch: they plant, defend and defuse in Search and Destroy, loot, rotate with the circle and use vehicles in Battle Royale, attack in waves as the hostile Bots of Last Stand, and in Sandbox fight on request, join Campus Defence against Ironvale Security, or stand as spawned opponents (see §8 modes). Bots never spawn in Free Roam.
**Acceptance.**
- [cpu] headless runs of each combat mode with Bots only finish with a mode-correct result (a plant or defuse, a last survivor, a Last Stand wave cleared, a Sandbox landmark retaken)
- [cpu] a test asserts a Free Roam session, single-player and online, spawns zero Bots
**Priority** P1 · **Depends on** V-NPC-016

#### V-NPC-022 · Bots in vehicles
**Requirement.** Bots enter, drive and leave cars and buses, ride as passengers and shoot from them, run over opponents when it is the best attack, and abandon a burning vehicle within 2 s. Only Hard Bots fly aircraft.
**Acceptance.**
- [cpu] a scenario test gives a Bot a goal 800 m away with a parked car beside it and asserts it drives there along roads and arrives faster than on foot
- [cpu] a scenario test asserts Bots leave a vehicle within 2 s of it catching fire
**Priority** P2 · **Depends on** V-NPC-016, V-VEH-011

#### V-NPC-023 · Fair Bots
**Requirement.** Bots know only what their senses and their team's shared sightings tell them: no tracking through walls, no aim at a target never seen or heard, no perfect first shot. Aim acquires a new target over at least 0.15 s on every difficulty.
**Acceptance.**
- [cpu] a test hides a player behind a wall in silence and asserts no Bot aims within 30° of them for 60 s
- [cpu] a test measures first-shot error on a newly seen target and asserts it is never zero and the acquisition time is ≥ 0.15 s
**Priority** P0 · **Depends on** V-NPC-009

#### V-NPC-024 · Never stuck
**Requirement.** A Bot that makes less than 1 m of progress toward its goal in 5 s replans, then tries a nearby alternative goal; no Bot is stuck in one place against a goal for more than 10 s anywhere on campus.
**Acceptance.**
- [cpu] a 30-minute headless 128-Bot full-campus run logs stuck events and asserts none lasts over 10 s
**Priority** P0 · **Depends on** V-NPC-002

#### V-NPC-025 · Bot names and looks
**Requirement.** Bots have fictional callsigns from a list of at least 128 names (stand-in hall names such as Carry, Airhart, Windham, Hill and Shrieve, plus invented words), chosen without repeats in one match, and random skins from the player skin set, so they read as players in the kill feed and scoreboard.
**Acceptance.**
- [cpu] a test asserts ≥ 128 unique names, no repeats in a 128-Bot match, and that the list passes the V-NPC-011 blocklist
**Priority** P1 · **Depends on** V-NPC-011

#### V-NPC-026 · Server Bots
**Requirement.** Online, a combat-mode Room is topped up with Bots to its fill target (`BOT_FILL`, default 8, up to 16) while any person holds a Seat, and a Bot leaves when a person joins; Free Roam Rooms get no Bots. The Room creator chooses the Bots' difficulty (Normal by default). On the DanBot game server a Bot costs at most 0.05 ms per Tick on average.
**Acceptance.**
- [cpu] server tests assert fill, eviction order, the difficulty setting, that it reaches the Bots' tuning, and that a Free Roam Room is never filled
- [cpu] a soak of 8 Rooms of 16 Bots on the DanBot game server keeps the Bots' share ≤ 0.05 ms per Bot per Tick and late Ticks at or below 1.5 % (the DanBot limit in §2 and §12)
**Priority** P0 · **Depends on** V-NPC-014

#### V-NPC-027 · 128 Bots in single-player
**Requirement.** Single-player combat matches accept 0 to 128 Bots on the whole campus, all physical and all simulated in the worker, with spawns spread over the campus and never within 25 m or in sight of an opponent.
**Acceptance.**
- [cpu] a headless 128-Bot match asserts 128 bodies alive at start and that no spawn lands within 25 m or in sight of an opponent
- [perf] a 128-Bot free-for-all on the M1 baseline holds ≥ 45 fps (1 % low) for 10 minutes with the player in the busiest area
**Priority** P0 · **Depends on** V-NPC-006, V-NPC-019

### 9.3 Students and staff: the living campus

In Free Roam, at ten to the hour the campus fills: students pour out of Lawson, Armstrong and Wetherill, cross Third Street in waves and stream along Hello Walk toward their next class. At noon the dining courts have queues; in the evening WALC's windows show students at every table; at 2 am a few walk back to Cary Quad. Every one of them has a home, a timetable in real buildings and somewhere to be. None of them is on campus in a combat mode: those matches have only Bots and combat NPCs.

#### V-NPC-028 · A population that follows the day
**Requirement.** In Free Roam the campus has a schedule population of 4,000 students and 300 staff, each with a full day plan. Outdoors-and-visible headcount follows the game clock (see §6): peaks at the class changes from 08:20 to 16:30 on weekdays, about 35 % of peak in the evening, about 5 % from 02:00 to 06:00. Up to 250 are drawn at once around the player, the rest are simulated abstractly.
**Acceptance.**
- [cpu] a headless 24-hour Free Roam run samples outdoor headcount every 10 game-minutes and asserts the curve's peak, evening and night ratios within ±5 points
**Priority** P0 · **Depends on** V-NPC-008

#### V-NPC-029 · Class schedules in real buildings
**Requirement.** Each student has a weekly timetable of 3–5 classes per day in real academic buildings with classrooms, including at least: WALC, Lawson, Neil Armstrong Hall, Wetherill, Brown, Beering, Stanley Coulter, Recitation, University Hall, Hicks, the Physics Building, Mathematical Sciences, Class of 1950, Lilly, Krannert, Rawls, Knoy, Forney, ME, MSEE, Elliott Hall of Music and Smith. Classes follow the real campus patterns: Monday–Wednesday–Friday 50 minutes and Tuesday–Thursday 75 minutes, with a 10- and 15-minute passing period.
**Acceptance.**
- [cpu] a data check asserts every listed building hosts classes, each class is inside a building with a classroom interior or room kit, and timetables never overlap
- [cpu] a headless Free Roam run asserts ≥ 90 % of students with a class are inside the class's building at its start time
**Priority** P1 · **Depends on** V-NPC-028, V-NPC-003

#### V-NPC-030 · Homes, meals, study and the gym
**Requirement.** Every student lives in a real residence hall (Cary Quad, Earhart, Windsor, Hillenbrand, Honors, Meredith, Shreve, Wiley, Owen, Tarkington, Harrison, McCutcheon, Hawkins, Third and West, Duhme, Shealy) or an off-campus apartment block, and fills the gaps in the timetable with meals at the dining courts (Ford, Wiley, Earhart, Windsor, Hillenbrand) and the Union, study in WALC, the HSSE Library in Stewart and the Union, the CoRec, and evenings at home or Chauncey Hill. Staff go from parking to their building and back.
**Acceptance.**
- [cpu] a headless 24-hour Free Roam run asserts each student visits home, at least one meal and at least one class or study place, and that dining courts are busiest 11:00–13:30 and 17:00–19:00
**Priority** P1 · **Depends on** V-NPC-029

#### V-NPC-031 · The academic calendar
**Requirement.** Campus life follows a calendar: weekdays and weekends, fall and spring semesters, finals week (WALC and Stewart busy until 02:00), spring and winter breaks and summer (population 15 %), move-in week (cars and carts at the residence halls), football home Saturdays and basketball nights. The date comes from the game clock (see §6).
**Acceptance.**
- [cpu] tests set the clock to a weekday in October, a Saturday home game, finals week, 25 December and 15 July, and assert the population and destinations each calendar state requires
**Priority** P2 · **Depends on** V-NPC-028

#### V-NPC-032 · How students walk
**Requirement.** Students walk on sidewalks and footpaths, use real desire lines across lawns where paths are worn, cross streets at crosswalks and wait for signals, move alone or in groups of 2–4 at 1.2–1.5 m/s (faster when late), look at phones, and ride bikes and scooters on the roads and bike paths. They keep 0.5 m personal space and part around the player.
**Acceptance.**
- [cpu] a headless class change asserts ≥ 85 % of walking time on paths or crosswalks, zero jaywalking across arterials (State Street, Northwestern Avenue, University Street) away from a crossing, and group cohesion within 3 m
- [gpu] a recorded class change on Hello Walk passes a visual rubric (no collisions, no circling, groups read as groups)
**Priority** P1 · **Depends on** V-NPC-028

#### V-NPC-033 · Things to do when they arrive
**Requirement.** At a destination students do something visible: sit on benches and the Engineering Fountain's steps, lie and throw frisbees on the Memorial Mall and Slayter Hill grass in warm weather, queue and eat in dining courts, study at WALC tables, shoot hoops and lift at the CoRec, chat in doorways, and wait at bus stops.
**Acceptance.**
- [cpu] a data check asserts each listed place has activity slots with animations, and a headless warm-afternoon run fills at least 50 % of Memorial Mall slots
**Priority** P2 · **Depends on** V-NPC-030

#### V-NPC-034 · Full classrooms behind real windows
**Requirement.** During a class, its classroom holds seated students and a standing instructor visible through windows and open doors; lecture halls (such as those in WALC, Lawson and Elliott) are 60–95 % full. When the player enters a classroom in session, the class continues.
**Acceptance.**
- [gpu] screenshots through three classroom windows during class time and outside it show the room full and empty respectively
- [cpu] a test asserts seated students in a class match its enrolment within ±5 %
**Priority** P2 · **Depends on** V-NPC-029

#### V-NPC-035 · Dressed for the weather
**Requirement.** Weather follows live West Lafayette weather from Open-Meteo, with a per-match override (see §6). In Free Roam students and staff dress for it by season (shorts in August, coats from November to March, hats and gloves below 0 °C), carry umbrellas in rain, walk 15 % faster in rain and cold, avoid lawns in snow, and stay indoors in thunderstorms, so outdoor headcount drops to 30 % during heavy weather.
**Acceptance.**
- [cpu] tests set each weather state and assert clothing sets, umbrella share in rain (≥ 60 % outdoors) and the headcount drop
**Priority** P2 · **Depends on** V-NPC-028

#### V-NPC-036 · Looking like Folk University students
**Requirement.** Civilians draw from at least 30 looks with randomised colours and accessories (backpacks, totes, headphones, bikes), many in black and old gold Folk University wear with stand-in wordmarks only, and no two identical looks stand within 5 m of each other.
**Acceptance.**
- [cpu] a test samples 1,000 spawned civilians and asserts no identical look pairs within 5 m and that no texture carries a Purdue mark (checked against the asset list)
**Priority** P1 · **Depends on** V-NPC-012

#### V-NPC-037 · Staff at work
**Requirement.** Staff do visible jobs: grounds crews mow lawns, blow leaves in autumn and shovel and salt walks in snow; dining staff serve at the counters; custodians push carts in hallways; construction workers work at active building sites (such as `ctx-construction`); Folk Police officers direct traffic on game days.
**Acceptance.**
- [cpu] a data check asserts each staff job has a location set, schedule and animations; a headless weekday run finds every job performed at least once
**Priority** P2 · **Depends on** V-NPC-028

#### V-NPC-038 · Civilians only in Free Roam
**Requirement.** Civilians (`student`, `staff`, `vendor`, `crowd`, `driver`, `pilot`) and all civilian traffic spawn only in Free Roam, where no weapon exists, so no civilian ever hears, sees or reacts to gunfire and nobody on campus panics or flees from a shooter. Free-for-all, team deathmatch, Search and Destroy, Battle Royale, Last Stand and Sandbox spawn zero civilians and zero NPC traffic; their only NPCs are Bots, Ironvale Security, Campus Defence, quest givers, robots and wildlife, as each mode allows. Every living-campus count in this section is measured in Free Roam.
**Acceptance.**
- [cpu] a test starts each combat mode in single-player and on the server and asserts zero civilian-type NPCs and zero NPC traffic vehicles over 10 minutes
- [cpu] a test asserts the civilian behaviour trees contain no gunfire, panic or flee-from-shooter states
**Priority** P0 · **Depends on** V-NPC-001

#### V-NPC-039 · Civilians are never hurt
**Requirement.** Students, staff, vendors, crowds, NPC drivers and NPC pilots exist only in Free Roam, which has no weapons and no damage, and they can never be hurt: vehicles and players only push them aside, and they cannot be killed or ragdolled. No hit marker, blood decal or kill feed event exists for a civilian.
**Acceptance.**
- [cpu] covered by the V-NPC-010 matrix test, plus a test asserting no hit marker, blood decal or kill feed event is ever created for a civilian and that a car hitting a student at 60 km/h only displaces them
**Priority** P0 · **Depends on** V-NPC-010, V-NPC-038

#### V-NPC-040 · Campus life per mode
**Requirement.** Free Roam has a Campus Life density control (one of its world controls, see §8) with Off, Light (25 % population and 25 % traffic) and Full, default Full; online the Room host sets it. Every combat mode runs with Campus Life fixed at Off: no civilians and no NPC traffic, only that mode's combat NPCs.
**Acceptance.**
- [cpu] tests assert Free Roam's default and each level's population and traffic, that the server applies the Room's setting, and that no combat mode exposes the control or spawns civilians
**Priority** P1 · **Depends on** V-NPC-028, V-NPC-038

#### V-NPC-041 · Sharing space with players
**Requirement.** In Free Roam civilians never block a doorway, stair or corridor for more than 2 s; a player walking into one pushes them aside at walking pace, and they step out of a sprinting player's way. Players can wave (emote) and nearby students wave back.
**Acceptance.**
- [cpu] a scenario test parks 20 students in a doorway and asserts a player passes within 2 s, and that no student is pushed through a wall
**Priority** P1 · **Depends on** V-NPC-032

### 9.4 Crowds and events

In Free Roam some days the campus is packed. On a home football Saturday the parking lots around Ross-Ade fill with tailgates, thousands walk Stadium Mall, and the stands are full. On a basketball night Mackey glows and empties in a rush. Fairs fill the Memorial Mall with tents. A combat match on the same date keeps the tents, grills and parked cars, but no crowd.

#### V-NPC-042 · Crowds at scale
**Requirement.** In Free Roam, event crowds of up to 2,000 walking people and full stadium stands (Ross-Ade at about 57,000 seats, Mackey at about 14,800) are drawn with instanced impostors and crowd animation; within 40 m of the player crowd members become full NPCs (V-NPC-012).
**Acceptance.**
- [perf] the Ross-Ade stands full plus 2,000 walkers on Stadium Mall cost ≤ 2.5 ms GPU per frame on the M1 baseline and keep ≥ 45 fps
- [gpu] a shot of the stands from the field matches a game-day reference photo for fill (≥ 90 % seats occupied)
**Priority** P2 · **Depends on** V-NPC-012

#### V-NPC-043 · Game day
**Requirement.** In Free Roam on football home Saturdays (from a data file of dates), tailgates with tents, grills and cars fill the lots around Ross-Ade and Mackey from 4 hours before kickoff, crowds stream along Stadium Mall and Third Street, the Marching Riveters march to the stadium playing original music only (no real school song), the stands fill, and crowds leave in the 30 minutes after the final whistle. Basketball nights at Mackey follow the same pattern at its scale.
**Acceptance.**
- [cpu] a headless Free Roam game day asserts tailgate and crowd counts at kickoff −4 h, kickoff and +30 min within the stated windows
**Priority** P2 · **Depends on** V-NPC-042, V-NPC-031

#### V-NPC-044 · The class change rush
**Requirement.** In Free Roam, at each class change the main pedestrian arteries visibly fill: Hello Walk, the Memorial Mall diagonals, the Third Street crossings by WALC and Lawson, Stadium Mall and the Engineering Mall carry at least 150 visible walkers each in the 10 minutes around the hour, and the crosswalk signals on Third Street and State Street hold cars back.
**Acceptance.**
- [cpu] a headless Free Roam weekday asserts walker counts at each named artery in the passing period
- [gpu] a recorded 10:20 on Hello Walk passes the owners' "feels like the real class change" rubric
**Priority** P1 · **Depends on** V-NPC-029, V-NPC-032

#### V-NPC-045 · Campus events
**Requirement.** In Free Roam a calendar of events sets up and runs on campus: club call-outs and career fair tents on the Memorial Mall and in the Armory, a farmers market, Bug Bash, the Folk Grand Prix go-kart race at its track, Breakfast Bunch costumed crowds on game-day mornings, and commencement at Elliott and Mackey. Each event places stalls, crowds and vendors, and ends with them packing up.
**Acceptance.**
- [cpu] a data check asserts each listed event has dates, location, props, crowd and vendor counts; headless runs on each event date find it set up
**Priority** P2 · **Depends on** V-NPC-042

#### V-NPC-046 · Event sets in combat modes
**Requirement.** A combat match played on an event date (a football Saturday, a basketball night, a fair or a market) shows the event's set but none of its people: tailgate tents, grills and parked cars around Ross-Ade and Mackey, stalls and tents on the Memorial Mall, and empty stadium stands. These props are ordinary cover and follow the §5 destruction rules.
**Acceptance.**
- [cpu] a test starts a Sandbox match on a home football Saturday and asserts the tailgate props exist and zero crowd members spawn, the stands included
**Priority** P2 · **Depends on** V-NPC-043, V-NPC-038

### 9.5 Campus Defence and Ironvale Security

In Sandbox, the battle setting turns the campus into a battlefield: squads of Ironvale Security, a fictional private military company, push in from the edges in trucks and on foot to seize landmarks, and Campus Defence, in black and old gold, fights them street by street. Players and Bots join the fight; Campus Defence never turns on them and cannot be hurt. No civilians are on campus in Sandbox.

#### V-NPC-047 · Campus Defence cannot be hurt
**Requirement.** Campus Defence is an unnamed allied force that spawns in Sandbox battles, with its own uniform (black with old gold), ranks and callsigns from a fictional list. Nothing damages a Campus Defence member, and Campus Defence never fires at, aims at or blocks players or Bots; it fights only Ironvale Security and enemy-controlled robots.
**Acceptance.**
- [cpu] a test empties every weapon, explosive and vehicle at Campus Defence members and asserts no damage; a 30-minute headless battle asserts zero Campus Defence shots at players or Bots
**Priority** P1 · **Depends on** V-NPC-010

#### V-NPC-048 · No human shields
**Requirement.** Player and Bot bullets pass through Campus Defence members as if they were not there, while Ironvale Security fire is stopped by them with a ricochet effect and no damage, so players cannot use Campus Defence as cover against other players and Campus Defence still looks hit by the enemy.
**Acceptance.**
- [cpu] a test places a Campus Defence member between two players and asserts the shot hits the far player; a second test asserts Ironvale Security fire stops on the member
**Priority** P1 · **Depends on** V-NPC-047

#### V-NPC-049 · Campus Defence posts and patrols
**Requirement.** Campus Defence holds posts at the Armory (its headquarters), the Folk Police Department, Hovde Hall, the Bell Tower, the Union, WALC and the KLAF terminal, patrols between them on foot and in vehicles, and reinforces any landmark under Ironvale Security attack within 90 s.
**Acceptance.**
- [cpu] a headless battle asserts each post is manned at start and that an attacked landmark receives Campus Defence reinforcements within 90 s
**Priority** P1 · **Depends on** V-NPC-047

#### V-NPC-050 · Ironvale Security squads
**Requirement.** Ironvale Security is a fictional private military company with its own grey-and-orange uniform and a fictional logo, linked to no school, country or real company. Its operators are unnamed and come in squads of 4–8 with roles (squad leader, riflemen, machine gunner, marksman, grenadier), arriving on foot and in troop trucks from the campus edges (US-231, Northwestern Avenue, State Street at the river, the KLAF perimeter). Looks and gear carry no real national or corporate insignia.
**Acceptance.**
- [cpu] a data check asserts squad compositions and entry points; a headless Sandbox battle asserts squads arrive at all four edge groups within 20 minutes
- [gpu] a close-up of each Ironvale Security look passes a rubric of no real-world insignia
**Priority** P1 · **Depends on** V-NPC-001

#### V-NPC-051 · Ironvale Security tactics
**Requirement.** Ironvale Security squads fire and manoeuvre (one element suppresses while another moves), throw grenades at enemies in cover, flank through buildings, clear rooms in stacks, use vehicles as cover, and fall back when below 40 % of their strength. Their perception and aim use Normal Bot numbers, Hard when the battle intensity is High.
**Acceptance.**
- [cpu] scenario tests assert suppress-and-move pairs, grenade use against a target in cover, and fall-back at 40 % strength
**Priority** P1 · **Depends on** V-NPC-050, V-NPC-017

#### V-NPC-052 · A front line across campus
**Requirement.** A Sandbox battle has control areas around landmarks (Bell Tower, WALC, Union, Armory, Hovde, Stewart, Ross-Ade, Mackey, Engineering Fountain, KLAF); Ironvale Security squads try to seize them and Campus Defence to hold or retake them. Control shows on the minimap and changes when one side holds an area unopposed for 60 s.
**Acceptance.**
- [cpu] a headless 60-minute Sandbox battle with no players shows at least 3 control changes and never a permanent win for either side
- [gpu] the minimap shows control colours for every area
**Priority** P1 · **Depends on** V-NPC-049, V-NPC-051

#### V-NPC-053 · Fighting players and Bots
**Requirement.** Ironvale Security operators are hostile to players, Bots and lab robots on the Campus Defence side, take damage like a player (100 health, body armour on some roles), and drop their weapon and ammo when killed. Killing them counts toward Sandbox quest objectives (see V-NPC-057).
**Acceptance.**
- [cpu] scenario tests assert Ironvale Security targeting of players and Bots, damage per hit equal to a player's, and a dropped weapon on death
**Priority** P1 · **Depends on** V-NPC-050

#### V-NPC-054 · Battle intensity
**Requirement.** A Sandbox battle intensity setting (Off, Low: up to 16 Ironvale Security operators active, Medium: 32, High: 48) controls how much fighting is on campus. Battles never involve civilians: Sandbox spawns none (V-NPC-038).
**Acceptance.**
- [cpu] tests assert active Ironvale Security counts per setting and zero civilians at every setting
**Priority** P1 · **Depends on** V-NPC-052, V-NPC-038

### 9.6 Quests, quest givers and Ironvale Security targets

Unnamed characters around campus have jobs for the player. In Free Roam the work is peaceful: a courier run against a Moonship, a landmark hunt, a timed drive, a circuit out of KLAF, a Folk Grand Prix kart heat. In Sandbox the work is combat: a senior administrator on the Hovde Hall steps wants an Ironvale Security executive, somewhere on campus, taken out before she reaches her car; a coach outside Mackey wants an Ironvale squad pushed off Stadium Mall. Quest givers stand in both modes and are never harmed.

#### V-NPC-055 · Quest givers
**Requirement.** In Free Roam and Sandbox at least 12 quest givers stand at fixed places: Hovde Hall steps, the Bell Tower, the Union's main lounge, the Armory, WALC, Krannert, Elliott Hall of Music, outside Mackey, the KLAF terminal, the Bechtel Innovation Design Center, Discovery Park and the Engineering Fountain. Each has a fictional title only ("the President", "the Dean", "the Coach", "the Flight Instructor", "the Lab Director"), may loosely resemble a type of campus figure, and is never named.
**Acceptance.**
- [cpu] a data check asserts 12+ quest givers, each with a location in a hotspot, a title and dialogue, and passes the V-NPC-011 blocklist
- [gpu] a shot of each quest giver shows a marker visible from 30 m
**Priority** P1 · **Depends on** V-NPC-011

#### V-NPC-056 · Quest givers cannot be harmed
**Requirement.** Quest givers take no damage, no knockback and no ragdoll from any source, cannot be pushed or moved by players or vehicles (vehicles stop on contact), and step back to their spot if displaced. Weapons do not fire at them: the crosshair shows a "no target" state.
**Acceptance.**
- [cpu] a test empties every weapon, explosive and vehicle at a quest giver and asserts zero health change and zero displacement after 1 s
**Priority** P0 · **Depends on** V-NPC-010

#### V-NPC-057 · Quest catalogue
**Requirement.** At least 30 quests exist, each tagged Free Roam or Sandbox. Free Roam quests are non-combat: courier (deliver a package before a Moonship does), landmark hunt (find and photograph landmarks, or retrieve an item from a landmark interior), vehicle race (drive a car to a place against the clock), flight (fly an aircraft from KLAF and land it back) and a Folk Grand Prix kart heat. Sandbox quests are combat: assassinate an Ironvale Security executive, escort a defecting Ironvale engineer through hostile squads, defend a landmark from an Ironvale squad, clear a building of Ironvale operators, run supplies to a besieged Campus Defence post, and hack (bring back lab robots or sabotage Ironvale trucks). Free Roam never offers a combat quest.
**Acceptance.**
- [cpu] a data check asserts ≥ 30 quests, at least 2 of each type, every quest tagged with its mode and no combat quest tagged Free Roam; a headless test completes each quest with scripted inputs
**Priority** P1 · **Depends on** V-NPC-055

#### V-NPC-058 · How a quest runs
**Requirement.** The player accepts a quest from a dialogue panel, gets a waypoint and an objective on the HUD, may have a time limit, and receives a reward on success (points, a weapon or a cosmetic, see §11); failing or abandoning returns the quest to its giver after 5 minutes. At most one quest is active per player.
**Acceptance.**
- [cpu] tests cover accept, waypoint, timer expiry, success reward, failure and the 5-minute return
**Priority** P1 · **Depends on** V-NPC-057

#### V-NPC-059 · Ironvale Security targets
**Requirement.** An assassination target is an unnamed Ironvale Security executive in a dark suit with the company's fictional pin, placed in Sandbox at one of at least 25 candidate spots indoors and outdoors (a Krannert office, the Union Club Inn, a Ross-Ade suite, the KLAF Airport Terminal, a car on State Street), shown to the player with a dossier photo and a 100 m search circle. The target has 100 health, flees to a vehicle when alerted and drives toward a campus edge; reaching it fails the quest.
**Acceptance.**
- [cpu] a data check asserts 25+ spots across at least 15 buildings and outdoor places; a scenario test alerts the target and asserts it heads for a vehicle and an exit
**Priority** P1 · **Depends on** V-NPC-057

#### V-NPC-060 · Bodyguards
**Requirement.** Each target has 2–6 Ironvale Security bodyguards in dark suits who walk in formation, engage the player when the target is threatened, cover the target's escape and use vehicles. Bodyguards use Normal Bot numbers on easy quests and Hard on hard ones.
**Acceptance.**
- [cpu] scenario tests assert formation spacing, engagement when the target is attacked, and escort to the vehicle
**Priority** P1 · **Depends on** V-NPC-059

#### V-NPC-061 · Quests online
**Requirement.** In online Free Roam and Sandbox Rooms quests are shared: players in a party take a quest together, see the same objective and waypoint, and share the reward; other players may race to finish it first, and in Sandbox may defend the target instead. The server decides every quest event.
**Acceptance.**
- [cpu] a server test runs a two-player shared quest and a rival third player in each of Free Roam and Sandbox and asserts one authoritative outcome for all three clients
**Priority** P2 · **Depends on** V-NPC-058

### 9.7 Robots and machines

The Bechtel Innovation Design Center's makerspace is full of robots on benches and in a test pen. In a combat mode or Sandbox, a player who gets a few seconds alone with one can hack it, and it rolls out as a guard or gets sent toward the enemy; in Free Roam they stay on display. Out on the sidewalks, Moonship delivery robots trundle between the dining courts and the dorms.

#### V-NPC-062 · Robots in the robotics lab
**Requirement.** The Bechtel Innovation Design Center holds at least 8 hackable robots of 4 kinds: wheeled rovers, quadruped robots, a robot-arm turret on a base that can be carried and set down, and quadcopter drones. They idle on benches and in a test pen, and respawn 3 minutes after being taken. They are hackable in every combat mode whose play area includes the building, and display-only in Free Roam.
**Acceptance.**
- [cpu] a data check asserts 8+ robots of 4 kinds placed in the `bechtel` interior with idle animations and a 180 s respawn
- [gpu] a shot of the makerspace shows the robots on benches and in the pen
**Priority** P1 · **Depends on** V-NPC-001

#### V-NPC-063 · Hacking a robot
**Requirement.** A player within 2 m of a robot holds the interact key (E) for 4 s to hack it; taking damage or moving more than 2 m away cancels the hack. A hacked robot joins that player's side until destroyed or the match ends. Each player controls at most 3 robots.
**Acceptance.**
- [cpu] tests cover a 4 s hack, cancellation by damage and by distance, the 3-robot cap and ownership through death of the owner
**Priority** P1 · **Depends on** V-NPC-062

#### V-NPC-064 · Commanding robots
**Requirement.** The owner gives robot orders from a radial menu: follow, hold here, guard this building, attack the pinged target, and go to the pinged place (including into a building to hunt other players). Robots navigate the full campus nav, fight with their own weapons (rover machine gun, quadruped short-range zapper, turret, drone dart gun) and announce kills in the owner's name.
**Acceptance.**
- [cpu] scenario tests assert each order, including a "go" order into WALC's second floor and an attack on a pinged player
**Priority** P1 · **Depends on** V-NPC-063, V-NPC-003

#### V-NPC-065 · Robot damage and counter-hacks
**Requirement.** Robots have health by kind (rover 150, quadruped 120, turret 200, drone 40), a weak point (camera or battery) for double damage, and fall over or crash when destroyed. An opponent can re-hack an enemy robot in 8 s, taking it over.
**Acceptance.**
- [cpu] tests assert health per kind, weak-point multiplier and an 8 s counter-hack
**Priority** P1 · **Depends on** V-NPC-063

#### V-NPC-066 · Moonships and drones
**Requirement.** Moonship delivery robots (the six-wheeled robot in `src/moonship/`) drive the sidewalks at 1.5 m/s between dining courts, the Union and residence halls in every mode, stopping at crosswalks and, in Free Roam, waiting for students to pass. In Free Roam they only deliver. In combat modes they are hackable like lab robots, and with the Enemies setting on "machines" (single-player combat modes and Sandbox), Moonships and drones are hostile enemies.
**Acceptance.**
- [cpu] a headless Free Roam run asserts Moonships complete deliveries along sidewalks, stop at crossings and are never hostile or hackable
- [cpu] a Sandbox test asserts Moonships and drones turn hostile under the "machines" setting
**Priority** P2 · **Depends on** V-NPC-063

### 9.8 Vendors, stalls and wildlife

Food is part of how players move around the map: dining court counters, the Union food court and food trucks sell meals that heal and boost in combat modes, self-serve and unstaffed; in Free Roam vendors work the counters. Stalls go up on the Memorial Mall on Free Roam market days. Squirrels dart across the paths and geese hold the pond in front of WALC in every mode.

#### V-NPC-067 · Vendors and stalls
**Requirement.** In Free Roam vendors staff the dining court counters (Ford, Wiley, Earhart, Windsor, Hillenbrand), the Union food court, campus coffee counters and food trucks on the Memorial Mall and Third Street, with opening hours by time of day and day of week; market and fair stalls (tents, tables, signs) are set up by vendors on schedule and packed up at closing. In combat modes the same counters are unstaffed self-serve counters with the same opening hours and stock.
**Acceptance.**
- [cpu] a data check asserts each vendor's place, hours and stock; a headless Free Roam day asserts stalls appear and disappear at the scheduled times; a Sandbox test asserts the counters work with no vendor NPC present
**Priority** P1 · **Depends on** V-NPC-030

#### V-NPC-068 · Buying from vendors
**Requirement.** The player buys by pressing E at a counter (served by a vendor in Free Roam, self-serve in combat modes). In combat modes dining food restores health and grants a timed boost (see §4 interiors and §7 core gameplay for the effects) and coffee gives sprint stamina; in Free Roam, where nothing takes damage, food and coffee give the sprint-stamina boost only. Merchandise stalls sell cosmetics in every mode. A closed counter sells nothing.
**Acceptance.**
- [cpu] tests buy each item type in Sandbox and in Free Roam and assert its effect per mode, and that buying at a closed counter fails
**Priority** P1 · **Depends on** V-NPC-067

#### V-NPC-069 · Wildlife
**Requirement.** Ambient wildlife lives on campus: squirrels on lawns and in trees (with a rare albino squirrel), Canada geese and ducks at the pond in front of WALC and along the Wabash, songbirds, and bats at dusk around the Bell Tower. Animals flee from players, vehicles and gunfire and are never damaged.
**Acceptance.**
- [cpu] a data check asserts each species' habitat, count and active hours; a scenario test asserts flight from a gunshot within 0.5 s
**Priority** P2 · **Depends on** V-NPC-009

### 9.9 Budgets and soak tests

All of this runs at 45 fps or better on the baseline MacBook Air M1 16 GB, where Rithvik measures the budgets weekly by hand with `pnpm verify:perf`, and on the DanBot game server within its Tick.

#### V-NPC-070 · Single-player frame budget with everything on
**Requirement.** On the M1 baseline in single-player, two full-load scenarios each hold a 45 fps floor (1 % low) and a 60 fps average standing in the busiest place on campus, the Memorial Mall: a Sandbox battle with 128 Bots and Medium battle intensity, and a Free Roam class change with Full campus life (250 drawn civilians) and traffic (V-VEH-030).
**Acceptance.**
- [perf] the bench harness runs each scenario for 5 minutes at the default pixel budget and records 1 % low ≥ 45 fps and average ≥ 60 fps in both
**Priority** P0 · **Depends on** V-NPC-027, V-NPC-028

#### V-NPC-071 · Worker and main-thread CPU budget
**Requirement.** In each V-NPC-070 scenario the simulation worker spends ≤ 9 ms per 16.7 ms Tick on average (p99 ≤ 14 ms) for NPCs, navigation and vehicles together, and the main thread spends ≤ 3 ms per frame on NPC and vehicle drawing preparation.
**Acceptance.**
- [perf] the F3 timings are logged over both 5-minute scenarios on the M1 baseline and meet the averages and p99
**Priority** P0 · **Depends on** V-NPC-006, V-NPC-070

#### V-NPC-072 · Memory budget
**Requirement.** NPC models, animations, impostor atlases and simulation state use ≤ 350 MB of GPU memory and ≤ 200 MB of JavaScript heap together in either V-NPC-070 scenario, and memory does not grow by more than 5 % over 60 minutes.
**Acceptance.**
- [perf] a 60-minute run of each scenario on the M1 baseline records GPU and heap use at start, 30 and 60 minutes
**Priority** P1 · **Depends on** V-NPC-070

#### V-NPC-073 · Server budget
**Requirement.** On the DanBot game server, a 16-person Sandbox Room with its fill of Bots and Medium battle intensity, and a 16-person Free Roam Room with Full campus life and traffic (only the NPCs near players at full tier), each keep the server Tick at ≤ 4 ms on average and ≤ 10 ms at p99. Occasional late Ticks on DanBot are accepted up to 1.5 % of Ticks (the DanBot limit in §2 and §12), never more.
**Acceptance.**
- [cpu] a 30-minute soak of each Room type with 16 headless clients against the DanBot server reports the Tick average, p99 and late-Tick share from the server metrics
**Priority** P1 · **Depends on** V-NPC-026

#### V-NPC-074 · NPCs on the wire
**Requirement.** Online, each client receives only NPCs within its interest area (humanoids within 150 m or in sight, crowd counts as aggregates, robots and Ironvale Security within 300 m), quantised to ≤ 12 bytes per humanoid per Snapshot; NPC data adds ≤ 24 KB/s per client in either V-NPC-073 Room.
**Acceptance.**
- [cpu] codec tests assert the byte size per NPC kind and round-trip error ≤ 2 cm
- [cpu] the V-NPC-073 soaks log per-client NPC bandwidth ≤ 24 KB/s on average
**Priority** P1 · **Depends on** V-NPC-073

#### V-NPC-075 · Soak with no failures
**Requirement.** A 60-minute headless Sandbox run with 128 Bots and High battle intensity, and a 60-minute headless Free Roam run with Full campus life and peak traffic, each end with no NaN positions, no NPC outside the nav, no stuck NPC over 10 s, no unhandled error, and the same final state hash on two runs with one seed.
**Acceptance.**
- [cpu] `pnpm verify:cpu` (or a nightly job) runs both soaks and checks every condition above
**Priority** P0 · **Depends on** V-NPC-007, V-NPC-024

## 10. Vehicles

### 10.1 What drives and flies on campus

The campus is full of vehicles, and nearly all of them can be taken: hatchbacks and pickups in the garages, white Fleet vans, a Folktown Transit bus pulling away from the stop in front of Beering, a campus loop shuttle, an excavator idling at a construction site, bikes in every rack, rental scooters by the Union, an Ironvale Security truck left by a beaten squad, and the Piper trainers lined up on the KLAF ramp. In Free Roam every vehicle drives and flies but none carries a weapon or takes damage; armed vehicles and vehicle damage belong to the combat modes and Sandbox.

#### V-VEH-001 · Civilian cars
**Requirement.** At least 8 civilian body types drive and park on campus: compact sedan, midsize sedan, hatchback, small crossover, full-size SUV, pickup truck, minivan and sports coupe, each in at least 10 paint colours and with no real-brand badges. Models come from downloaded assets where available, with at least 3 levels of detail.
**Acceptance.**
- [cpu] a data check counts body types, colours and LODs, and asserts each has handling numbers (V-VEH-014)
- [gpu] a lineup shot of all 8 body types passes a visual rubric (readable silhouettes, glass, wheels on the ground, no badges)
**Priority** P1 · **Depends on** none

#### V-VEH-002 · Service and campus vehicles
**Requirement.** Service vehicles drive and park where they belong: Folk Police cruisers (the panda Charger and the white Interceptor Utility on Oval Drive), white university Fleet vans, grounds pickups with trailers, utility carts and golf carts, a garbage truck, a fire engine and an ambulance, a snow plough truck with a salt spreader, and delivery box trucks.
**Acceptance.**
- [cpu] a data check asserts each listed type has a model, handling numbers, seats and home locations
**Priority** P1 · **Depends on** none

#### V-VEH-003 · Folktown Transit buses
**Requirement.** Folktown Transit buses, 40-ft Gillig Low Floor hybrids (the model in `props-citybus.js`, 12.2 m long, standing in for CityBus), drive their routes through campus with working front and rear doors, kneeling, a destination sign showing the route number and a stand-in route name, interior seats and standing room for 40 passengers. Bus liveries carry only the fictional "Folktown Transit" name and police vehicles only "Folk Police Department", both from `data/names.json`; no real CityBus, GLPTC or Purdue Police mark appears on any vehicle.
**Acceptance.**
- [cpu] a data check asserts the bus has driver and 40 passenger slots, door animation and destination sign text per route
- [cpu] a test asserts `data/names.json` holds the "Folktown Transit" and "Folk Police Department" entries and scans the bus and police livery text and textures, failing on any `real` name or mark
- [gpu] a shot at the Beering Hall stop matches the shape and paint layout of the reference photos in `reference/hifi/props-citybus/` and shows the stand-in name
**Priority** P1 · **Depends on** none

#### V-VEH-004 · Campus transit shuttles
**Requirement.** Campus loop shuttles, in their own livery, distinct from Folktown Transit, run fixed campus loops and game-day park-and-ride shuttles to Ross-Ade, with the same door, seating and stop behaviour as the Folktown Transit buses.
**Acceptance.**
- [cpu] a data check asserts the shuttle model, livery and at least 3 loop routes on the road graph
**Priority** P2 · **Depends on** V-VEH-003

#### V-VEH-005 · Construction vehicles
**Requirement.** Active construction sites (at least `ctx-construction` and every site marked as construction in the map data) have construction vehicles: excavator, wheel loader, skid steer, dump truck, cement mixer, road roller and a mobile crane. The excavator's boom and bucket and the loader's bucket are driver-controlled and can dig and dump dirt piles.
**Acceptance.**
- [cpu] a data check asserts each site's vehicle set; a test drives the excavator arm through its full range and asserts the bucket picks up and drops a dirt load
**Priority** P2 · **Depends on** none

#### V-VEH-006 · Bikes and scooters
**Requirement.** Bikes in the campus bike racks and dockless rental e-scooters (stand-in brand) near the Union, WALC and the residence halls can be ridden: bikes up to 30 km/h, scooters up to 25 km/h, both on roads, paths and bike lanes and through building entrances only where a door is 1.5 m or wider.
**Acceptance.**
- [cpu] tests assert top speeds, that racks hold rideable bikes, and that bikes cannot enter doors under 1.5 m wide
**Priority** P2 · **Depends on** V-VEH-011

#### V-VEH-007 · Ironvale Security and Campus Defence vehicles
**Requirement.** In Sandbox battles Ironvale Security squads arrive in troop trucks (8 seats) and light 4×4s with a mounted machine gun that a passenger can fire; both can be taken by players after their crew is gone. Campus Defence drives armoured SUVs that cannot be entered or damaged. All carry fictional markings only. Armed vehicles appear only in combat modes and Sandbox, never in Free Roam.
**Acceptance.**
- [cpu] tests assert seat counts, the gunner seat's weapon, that Ironvale Security vehicles are enterable when empty, and that Campus Defence vehicles are neither enterable nor damageable
- [cpu] a test asserts no Free Roam session spawns a vehicle with a weapon mount
**Priority** P1 · **Depends on** none

#### V-VEH-008 · Aircraft at Folk University Airport (KLAF)
**Requirement.** Every aircraft parked at KLAF in `airport-aircraft.js` (Piper Archer TX trainers in Folk University livery, Piper Seminole twins, a Cirrus SR20 and the visitors on the FBO and Airport Terminal aprons) is flyable, at least 12 aircraft in all.
**Acceptance.**
- [cpu] a data check asserts every parked aircraft instance has a flyable entry with flight-model numbers (V-VEH-039)
**Priority** P1 · **Depends on** none

#### V-VEH-009 · The Folk Express
**Requirement.** The Folk Express, the stand-in for the university's mascot locomotive-on-wheels, is parked at its game-day spot by Ross-Ade, can be driven at up to 40 km/h with 6 riders, and rings its bell and blows its whistle on the horn key.
**Acceptance.**
- [cpu] a data check asserts its model, 6 passenger seats, top speed and horn sounds
- [human] owners agree it is recognisable as the campus mascot vehicle without real marks
**Priority** P2 · **Depends on** V-VEH-011

#### V-VEH-010 · Models with interiors
**Requirement.** Every enterable vehicle has a modelled cabin visible from first person (dashboard, steering wheel or yoke, seats, mirrors) and working gauges (speedometer; aircraft instruments in V-VEH-040), with glass that shows the world outside.
**Acceptance.**
- [gpu] a first-person shot from the driver's seat of each vehicle type passes a rubric (cabin present, gauges move, no missing faces)
**Priority** P1 · **Depends on** V-VEH-001

### 10.2 Driving

The player walks up to a car, presses E and is in the seat. Driving feels arcade-quick but weighty: a pickup slides on the grass of the Memorial Mall, a bus wallows around the turn onto State Street, a scooter darts between bollards. Snow and rain change the grip.

#### V-VEH-011 · Getting in and out
**Requirement.** The player enters a vehicle by pressing E within 2.5 m of a door (0.8 s animation; 0.3 s for bikes and scooters), takes the nearest free seat (driver first), exits with E to the nearest clear side, and switches seats with the number keys 1–8. Exiting above 30 km/h is a bail-out that deals fall damage by speed.
**Acceptance.**
- [cpu] tests cover entry distance, seat choice, exit placement (never inside a collider), seat switching and bail-out damage
**Priority** P0 · **Depends on** none

#### V-VEH-012 · Seats and shooting from vehicles
**Requirement.** In combat modes and Sandbox, drivers cannot fire; passengers fire their sidearm from car windows, any weapon from bus doors, open truck beds and open vehicles, and the mounted gun from a gunner seat. Occupants keep their health and loadout and can be shot (V-VEH-036). In Free Roam no seat can fire, because no weapon exists there.
**Acceptance.**
- [cpu] tests assert which weapons each seat may fire in Sandbox, that a driver's attack button does nothing, and that no seat fires in Free Roam
**Priority** P1 · **Depends on** V-VEH-011

#### V-VEH-013 · Cameras
**Requirement.** Drivers and pilots switch between first-person cockpit and a third-person chase camera with V; the chase camera avoids clipping into buildings and trees. Passengers who fire are always in first person.
**Acceptance.**
- [cpu] a test drives the chase camera along a wall and asserts it never goes inside a collider
**Priority** P1 · **Depends on** V-VEH-011

#### V-VEH-014 · Handling by vehicle class
**Requirement.** Vehicles use raycast-wheel physics with per-class numbers: compact car 0–100 km/h in 9 s, top 170 km/h; SUV 10 s, 180 km/h; pickup 9.5 s, 175 km/h; sports coupe 5 s, 250 km/h; Folktown Transit bus 0–50 km/h in 12 s, top 90 km/h; dump truck top 80 km/h; excavator 10 km/h; golf cart 25 km/h. W/S accelerate and brake or reverse, A/D steer, Space is the handbrake, Shift a short boost on cars only in Free Roam and Sandbox.
**Acceptance.**
- [cpu] a headless test measures each class's acceleration and top speed on flat asphalt within ±10 % of the numbers
- [human] owners rate handling of a car, the bus and a scooter as "fun and controllable" on keyboard
**Priority** P0 · **Depends on** none

#### V-VEH-015 · Surfaces and weather
**Requirement.** Tyre grip depends on surface and weather: dry asphalt 1.0, concrete 0.95, brick pavers 0.9, wet asphalt 0.75, dirt 0.65, grass 0.6, snow 0.4, ice 0.2. Weather follows live West Lafayette weather from Open-Meteo with a per-match override, and competitive playlists can pin clear weather (see §6), so rain and snow change grip whenever they fall. Vehicles drive on terrain, curbs (15 cm, felt as a bump), lawns and plazas, and are slowed and slide on slopes over 25°.
**Acceptance.**
- [cpu] tests measure braking distance from 50 km/h on each surface and assert it scales inversely with grip within ±10 %
- [cpu] a test sets the live-weather feed to rain and then snow and asserts asphalt grip becomes 0.75 and 0.4, and that a pinned-clear playlist keeps 1.0
**Priority** P1 · **Depends on** V-VEH-014

#### V-VEH-016 · Hitting the world
**Requirement.** Buildings, walls, trees over 20 cm thick, bollards and parked heavy vehicles stop a vehicle; light props (cones, bins, signs, benches, bike racks, fences) are knocked over. In combat modes and Sandbox the vehicle takes damage by impact speed, light props break, and destructible walls, windows, doors and small structures break under heavy vehicles above 40 km/h, server-authoritative and reset each match, while landmarks only scar (see §5 destruction). In Free Roam vehicles take no damage, no structure breaks, and knocked-over light props reset after 60 s.
**Acceptance.**
- [cpu] Sandbox tests drive into a wall, a tree, a cone and a fence at 20 and 60 km/h and assert stop, damage, knock-over and break outcomes
- [cpu] the same drives in Free Roam assert no vehicle damage, no structure break and props reset after 60 s
**Priority** P1 · **Depends on** V-VEH-014

#### V-VEH-017 · Garages, bridges and terrain
**Requirement.** Vehicles drive up and down every parking garage ramp (Grant Street, Harrison Street, Northwestern, University Street, McCutcheon Drive, Wood Street), over the US-231 and river bridges, and across the campus terrain, and park on any level.
**Acceptance.**
- [cpu] a scripted drive from the street to the top level and back of each garage succeeds with no collider snag
**Priority** P1 · **Depends on** V-VEH-014

#### V-VEH-018 · Sound and lights
**Requirement.** Each class has engine sound that follows RPM and load, gear changes, tyre squeal, impact and scrape sounds, a horn on H, sirens and light bars on police and emergency vehicles (toggled with the horn key held), bus door chimes and kneeling hiss, and backup beepers on construction vehicles. Headlights switch on at dusk and in bad weather, brake and reverse lights work, and NPC vehicles use indicators.
**Acceptance.**
- [cpu] a data check asserts each class has the sound set and light set listed
- [gpu] a night shot of State Street shows headlights, tail lights and indicators on traffic
**Priority** P1 · **Depends on** V-VEH-001

### 10.3 NPC traffic

In Free Roam real streets carry real-feeling traffic: State Street backs up at the lights at five o'clock, a Folktown Transit bus pulls into the stop in front of Beering and students climb on, a plough works down Northwestern in a snowstorm, a Folk Police cruiser comes up University Street with its siren on. Combat modes have no NPC traffic: their streets hold parked and abandoned vehicles only.

#### V-VEH-019 · Driving on the real road network
**Requirement.** NPC traffic drives on a lane graph built from the same OpenStreetMap roads drawn by `roads.js`: lane counts, one-ways (such as Oval Drive southbound), turn lanes, speed limits (25 mph on campus streets, 30–40 mph on State Street, Northwestern Avenue and River Road, 55 mph on US-231), parking aisles and garage ramps. Vehicles keep to their lane on the right. NPC traffic runs only in Free Roam.
**Acceptance.**
- [cpu] a test builds the lane graph and asserts every drawn road segment is in it with matching lanes and one-way direction
- [cpu] a headless traffic run asserts zero wrong-way driving and lane-keeping within 0.5 m of lane centre on straights
**Priority** P1 · **Depends on** none

#### V-VEH-020 · Signals, signs and right of way
**Requirement.** Traffic signals stand and run at every signalised intersection in the map data (with phases and pedestrian walk signals), and NPC drivers obey signals, stop signs, yield rules and crosswalks.
**Acceptance.**
- [cpu] a headless run asserts zero NPC red-light runs and zero failures to stop at stop signs over 30 game-minutes
- [gpu] a shot of the State Street and Grant Street intersection shows working signals in sync with traffic
**Priority** P1 · **Depends on** V-VEH-019

#### V-VEH-021 · Traffic by time of day
**Requirement.** In Free Roam traffic density follows the clock and calendar: at least 60 moving vehicles within 400 m of the player on State Street at 08:00 and 17:00 on weekdays, about 10 at 03:00, game-day traffic jams around Ross-Ade, and lighter traffic on breaks.
**Acceptance.**
- [cpu] a headless 24-hour Free Roam run samples traffic counts on State Street and asserts the stated counts within ±20 %
**Priority** P1 · **Depends on** V-VEH-019

#### V-VEH-022 · Pedestrians first
**Requirement.** NPC drivers yield to anyone in a crosswalk, slow to 10 km/h near groups of students at the roadside, and stop for a player standing in the road; pedestrians wait for walk signals and gaps.
**Acceptance.**
- [cpu] scenario tests put students in a crosswalk and a player in a lane and assert every approaching NPC vehicle stops at least 2 m short
**Priority** P1 · **Depends on** V-VEH-020

#### V-VEH-023 · Parking and parked cars
**Requirement.** In Free Roam NPC cars park in and leave real lots and garages through the day, and lots fill and empty with the population curve; in combat modes the parked set is fixed for the match from its seed. Every parked car on the map (such as those at Hilltop and in the garages) is a real vehicle rather than a prop: it can be entered and driven in every mode, and damaged in combat modes and Sandbox.
**Acceptance.**
- [cpu] a data check asserts parked car props are replaced by vehicle instances; a headless Free Roam day asserts lot occupancy follows the population curve; a Sandbox test asserts the same seed gives the same parked set
**Priority** P1 · **Depends on** V-VEH-019

#### V-VEH-024 · Drivers react
**Requirement.** NPC drivers exist only in Free Roam, so they never meet gunfire. They honk at a blocking player after 2 s and steer around if there is room; after a collision the driver stops, gets out and looks at the car, then gets back in and drives on.
**Acceptance.**
- [cpu] scenario tests assert the honk after 2 s, the steer-around, and the stop, inspect and drive-on sequence after a collision
**Priority** P1 · **Depends on** V-VEH-019, V-NPC-038

#### V-VEH-025 · Folktown Transit routes and stops
**Requirement.** Folktown Transit buses run the real CityBus routes through campus, imported from CityBus's public GTFS feed with route numbers kept and stand-in route names shown, stop at real stops with shelters and signs (including N University Street at Beering Hall and McCutcheon Drive at McCutcheon Hall), dwell 20–40 s while students board and alight, and keep the timetable within 5 minutes.
**Acceptance.**
- [cpu] a test imports the GTFS data and asserts every in-map route and stop is on the lane graph; a headless day asserts timetable adherence within 5 minutes and boarding at stops
**Priority** P1 · **Depends on** V-VEH-003, V-VEH-019

#### V-VEH-026 · Campus loops
**Requirement.** Campus transit shuttles run at least 3 campus loops on the campus street network on a 10–20 minute headway during class hours and weekday evenings, and park-and-ride shuttles run to Ross-Ade on game days.
**Acceptance.**
- [cpu] a headless weekday asserts headways per loop within ±3 minutes
**Priority** P2 · **Depends on** V-VEH-004, V-VEH-019

#### V-VEH-027 · Emergency vehicles on call
**Requirement.** In Free Roam, Folk Police cruisers, fire engines and ambulances leave their stations on calls with sirens and light bars: at least one call every 30 game-minutes in daytime, and a call to the scene whenever two vehicles collide above 50 km/h. Traffic pulls over to let them pass. Emergency crews never carry or use weapons.
**Acceptance.**
- [cpu] scenario tests trigger a collision and a scheduled call and assert the right responder departs within 30 s and that NPC traffic pulls to the kerb in its path
**Priority** P2 · **Depends on** V-VEH-002, V-VEH-019

#### V-VEH-028 · Work vehicles at work
**Requirement.** In Free Roam construction vehicles run work cycles at their sites (excavators dig and load, dump trucks shuttle between the site and the road network, the crane lifts), garbage trucks and Fleet vans make rounds, and snow ploughs run their routes whenever snow covers the roads.
**Acceptance.**
- [cpu] a headless day asserts at least one full work cycle per site and per round, and plough departures within 15 minutes of snow cover
**Priority** P2 · **Depends on** V-VEH-005, V-VEH-019

#### V-VEH-029 · No gridlock
**Requirement.** Traffic never deadlocks: an NPC vehicle that has not moved for 20 s with no red signal ahead reverses, re-routes or (out of sight) is removed and replaced. Vehicles appear and disappear only out of sight and beyond 150 m.
**Acceptance.**
- [cpu] a 60-minute headless run at peak density asserts no vehicle stuck over 20 s and no spawn or despawn in sight of the probe player or within 150 m
**Priority** P1 · **Depends on** V-VEH-019

#### V-VEH-030 · Traffic at scale
**Requirement.** Traffic runs in the simulation tiers of V-NPC-008: full physics within 150 m, kinematic lane following to 500 m, and abstract flow on the road graph beyond. Up to 60 vehicles are drawn at once.
**Acceptance.**
- [cpu] a test asserts tier by distance and that promotion to full physics moves a vehicle by ≤ 0.3 m
**Priority** P1 · **Depends on** V-VEH-019

### 10.4 Stealing, run-over and damage

Anything on wheels can be taken. In Free Roam a driver asked out of a car at a light steps out and walks away, and nothing on the road can be hurt: cars push people aside and take no damage. In combat modes and Sandbox a car alarm wails when a parked car is broken into, a car at speed is a weapon against players, Bots and Ironvale Security, and enough bullets turn it into a burning wreck.

#### V-VEH-031 · Stealing vehicles
**Requirement.** In Free Roam, pressing E at an occupied NPC car's driver door makes the driver step out (1.2 s) and walk away unharmed; a stopped bus's driver steps off. In every mode, entering a parked locked car takes 1.5 s and sets off its alarm for 20 s; in combat modes and Sandbox nearby Ironvale Security and Bots hear the alarm at 60 m.
**Acceptance.**
- [cpu] tests assert the Free Roam take-over timing, the driver walking away with no damage, the break-in time, and the alarm's 60 m hearing radius in Sandbox
**Priority** P1 · **Depends on** V-VEH-011, V-NPC-039

#### V-VEH-032 · Vehicles that cannot be taken
**Requirement.** Campus Defence vehicles, emergency vehicles while responding, a quest target's vehicle while the target is in it, and vehicles occupied by another player or Bot driver cannot be entered by the player.
**Acceptance.**
- [cpu] a test tries each and asserts entry is refused with an on-screen reason
**Priority** P1 · **Depends on** V-VEH-031

#### V-VEH-033 · Run-over damage
**Requirement.** In combat modes and Sandbox a moving vehicle damages a player, Bot, Ironvale Security operator, target, bodyguard or robot it hits by relative speed and mass: below 10 km/h it only pushes; for a car, damage rises linearly from 10 at 10 km/h to 100 (lethal) at 50 km/h; a bus or truck is lethal from 25 km/h; bikes and scooters deal at most 20. Victims are knocked back as ragdolls and the kill is credited to the driver with a vehicle icon in the kill feed. Mode rules for friendly fire and spawn protection apply. In Free Roam a vehicle only pushes people aside.
**Acceptance.**
- [cpu] a table-driven Sandbox test hits a standing player with each class at 5, 10, 25, 50 km/h and asserts damage within ±2 of the formula and kill credit to the driver
- [cpu] the same impacts in Free Roam deal zero damage
**Priority** P0 · **Depends on** V-VEH-014

#### V-VEH-034 · Civilians, quest givers and Campus Defence on the road
**Requirement.** Civilians (in Free Roam) and wildlife (in every mode) dive out of a vehicle's path when it is within 1.5 s of them, and on contact are pushed aside unharmed; quest givers and Campus Defence stop a vehicle like a bollard of human size with no damage to either.
**Acceptance.**
- [cpu] scenario tests drive at students, a quest giver and a Campus Defence member at 40 km/h and assert dives, zero damage and the vehicle stopping
**Priority** P1 · **Depends on** V-VEH-033, V-NPC-039

#### V-VEH-035 · Vehicle damage model
**Requirement.** In combat modes and Sandbox every vehicle has health by class (scooter 60, car 600, SUV 800, bus 1,500, troop truck 1,200, aircraft 400), taken from bullets, collisions and explosions. Visual stages: dents and broken glass from 75 %, smoke from 50 %, fire below 20 % that burns down to an explosion after 6 s (100 damage at the centre, falling to 0 at 7 m). Tyres can be shot flat (pulling to that side) and windows shattered; a destroyed engine stops the vehicle. In Free Roam vehicles have no health and take no damage (V-VEH-056).
**Acceptance.**
- [cpu] tests assert health per class, each damage stage threshold, fire-to-explosion timing, explosion falloff, flat-tyre pull and engine kill
- [gpu] shots of a car at each damage stage pass a visual rubric
**Priority** P1 · **Depends on** V-VEH-001

#### V-VEH-036 · Occupants under fire
**Requirement.** Shots through glass hit occupants at full damage; car bodywork stops pistol rounds and lets rifle rounds through at 50 % damage; buses, trucks and armoured vehicles protect occupants from all small arms except through windows. Occupants of an exploding vehicle die unless they leave before it explodes.
**Acceptance.**
- [cpu] tests fire a pistol and a rifle at an occupant through glass and through a door and assert damage per rule, and that occupants die in an explosion
**Priority** P1 · **Depends on** V-VEH-035

#### V-VEH-037 · Wrecks and respawns
**Requirement.** Burnt-out wrecks stay for 60 s, then fade out of sight; in combat modes, map-placed vehicles respawn at their places 120 s after being destroyed or abandoned more than 200 m away. Sandbox players can spawn any ground vehicle from a menu.
**Acceptance.**
- [cpu] tests assert wreck lifetime, respawn timing and the Sandbox spawn menu listing every ground vehicle
**Priority** P1 · **Depends on** V-VEH-035

#### V-VEH-038 · Repairing with the hammer
**Requirement.** The hammer (key 3) repairs a vehicle by 50 health per hit up to 75 % of full health, puts out a fire under 20 % if the vehicle is brought above it, and cannot repair a wreck.
**Acceptance.**
- [cpu] tests assert repair per hit, the 75 % cap, fire put out and that wrecks are not repairable
**Priority** P2 · **Depends on** V-VEH-035

#### V-VEH-056 · Free Roam vehicles: unarmed and unharmed
**Requirement.** In Free Roam every vehicle can be entered, driven and flown, but no vehicle carries or fires a weapon, no seat can fire, and no vehicle, occupant or bystander takes damage from collisions, crashes or falls; Ironvale Security vehicles, Campus Defence vehicles and weapon mounts never spawn there. Armed vehicles, run-over damage, vehicle health, fire and explosions exist only in the combat modes and Sandbox.
**Acceptance.**
- [cpu] a Free Roam test drives every ground vehicle class into a wall, a parked car and a player at 60 km/h and flies an aircraft into terrain, and asserts zero health change for vehicles, occupants and people and no weapon mount in the session
**Priority** P1 · **Depends on** V-VEH-011, V-VEH-035

### 10.5 Flying from KLAF

At the airport south-west of campus the Folk University trainers sit on the ramp. The player climbs into an Archer, runs the engine up, taxis to runway 28, takes off over the fields and turns toward the Bell Tower, the whole campus spread out below.

#### V-VEH-039 · Flight model
**Requirement.** Aircraft fly on a lift, drag, thrust and weight model with real-type numbers: Piper Archer stall 50 kt (flaps down 45 kt), cruise 120 kt, climb 650 ft/min; Piper Seminole stall 55 kt, cruise 160 kt, two engines that can each fail; Cirrus SR20 stall 56 kt, cruise 155 kt. Aircraft stall above the critical angle, drop a wing, and recover with the right inputs.
**Acceptance.**
- [cpu] headless flight tests measure stall, cruise and climb for each type within ±10 % of the numbers, and recovery from a stall within 300 ft
**Priority** P1 · **Depends on** V-VEH-008

#### V-VEH-040 · Flight controls and instruments
**Requirement.** Keyboard and mouse fly the aircraft: mouse pitch and roll (or a mouse-aim mode), A/D rudder, W/S throttle, Z/X flaps, G gear on retractable types, B brakes on the ground. The cockpit and an optional HUD show airspeed, altitude, heading, vertical speed, attitude, throttle, flaps, gear and a stall warning horn.
**Acceptance.**
- [cpu] tests map each input to its control surface; instrument values match the flight state within 1 %
- [human] owners fly a circuit with each control mode and rate it learnable within 5 minutes
**Priority** P1 · **Depends on** V-VEH-039

#### V-VEH-041 · Runways, taxiways and the ground
**Requirement.** Aircraft taxi on KLAF's taxiways and aprons, take off and land on runways 10/28 (6,600 × 150 ft) and 5/23 (4,225 × 100 ft), and an Archer at full power lifts off within 1,700 ft. Off-runway landings work on flat grass and fields at reduced braking; landing gear collapses above 3 m/s sink rate.
**Acceptance.**
- [cpu] headless tests take off an Archer from runway 28 and assert lift-off distance, and land at 2 and 4 m/s sink rates asserting a normal landing and a gear collapse
**Priority** P1 · **Depends on** V-VEH-039

#### V-VEH-042 · Airspace limits
**Requirement.** Aircraft may fly anywhere over the map up to 3,000 m above ground. Approaching the edge of the playable area or the ceiling shows a 10 s warning, after which the aircraft turns back automatically.
**Acceptance.**
- [cpu] a test flies toward each map edge and the ceiling and asserts the warning and the automatic turn back
**Priority** P1 · **Depends on** V-VEH-039

#### V-VEH-043 · Crashes and shoot-downs
**Requirement.** In combat modes and Sandbox an aircraft that hits terrain, a building or a tree above 3 m/s sink rate or 30 kt crashes and explodes (V-VEH-035 explosion), killing occupants who have not bailed out; aircraft take bullet damage like vehicles, and a hit engine trails smoke and loses power. In Free Roam the same crash plays its crash effect without damage: occupants are set down unharmed beside the crash site and the aircraft respawns at KLAF.
**Acceptance.**
- [cpu] Sandbox tests fly into the Bell Tower and into a field, and shoot an engine, and assert crash, explosion, occupant death and power loss
- [cpu] a Free Roam test flies into the Bell Tower and asserts unharmed occupants and the aircraft's respawn at KLAF
**Priority** P1 · **Depends on** V-VEH-039, V-VEH-035

#### V-VEH-044 · Air traffic at KLAF
**Requirement.** In Free Roam, during daylight 2–4 NPC training aircraft fly circuits and touch-and-goes on runway 10/28 and taxi between the ramp and the runway, and give way to the player's aircraft. Like every Free Roam vehicle they take no damage, and their pilots are never harmed.
**Acceptance.**
- [cpu] a headless Free Roam daytime hour asserts 2–4 NPC aircraft in the circuit and no NPC aircraft collisions
**Priority** P2 · **Depends on** V-VEH-039

#### V-VEH-045 · Bailing out
**Requirement.** Pressing E in flight bails out; a parachute opens automatically above 60 m above ground (or with Space), descends at 5 m/s and is steerable with A/D. In battle royale the same parachute is used for the drop (see §8 modes).
**Acceptance.**
- [cpu] tests bail out at 500 m and 40 m and assert a safe landing and a lethal fall respectively
**Priority** P2 · **Depends on** V-VEH-043

#### V-VEH-046 · The campus from the air
**Requirement.** From an aircraft at 300 m above campus, the whole map stays drawn (near detail streamed under the aircraft, the far layer beyond) and the frame holds the 45 fps floor while flying at cruise speed across the campus.
**Acceptance.**
- [perf] a scripted 5-minute flight at 300 m and 120 kt over the campus on the M1 baseline records 1 % low ≥ 45 fps with no visible streaming holes
**Priority** P1 · **Depends on** V-VEH-039

### 10.6 Vehicles online

Online, the server decides where every vehicle is; the driver's own car responds instantly, and everyone else's moves smoothly.

#### V-VEH-047 · Server-authoritative vehicles on shared rules
**Requirement.** Vehicle and aircraft physics live in `packages/sim` and step at the 60 Hz Tick, deterministically. The server is authoritative; the driver's client predicts its own vehicle from its Commands, and all other vehicles are interpolated from Snapshots. Single-player runs the same TypeScript code; any old Saltline single-player vehicle code stays in the repository only as a comparison build until an owner plays both builds and signs off that the feel matches, and is then deleted.
**Acceptance.**
- [cpu] a test replays the same Commands in the browser build and on the server and asserts identical vehicle state after 10 minutes
- [cpu] the forbidden-imports test passes with vehicle code in `sim`
- [human] an owner drives and flies in the shared-rules build and the Saltline comparison build and signs off that the feel matches
- [cpu] after that sign-off, a repository check asserts no Saltline single-player vehicle code remains
**Priority** P0 · **Depends on** V-VEH-014

#### V-VEH-048 · Entering, leaving and seats online
**Requirement.** Enter, exit and seat-change requests are Commands judged by the server; when two players try the same seat in the same Tick window, the earlier Command wins and the other gets the next free seat or stays on foot. Seat state reaches every client in the next Snapshot.
**Acceptance.**
- [cpu] a server test sends two simultaneous driver-seat requests and asserts one driver, one passenger and consistent client views
**Priority** P0 · **Depends on** V-VEH-047, V-VEH-011

#### V-VEH-049 · Shooting at vehicles online
**Requirement.** Shots at vehicles, their tyres, glass and occupants are judged with the same lag compensation as players, rewinding vehicles to what the attacker saw, at most 350 ms back.
**Acceptance.**
- [cpu] a lag-compensation test fires at a car at 100 km/h with a 150 ms round trip and asserts the hit lands where the shooter saw it
**Priority** P1 · **Depends on** V-VEH-047

#### V-VEH-050 · Vehicles in Snapshots
**Requirement.** Each vehicle in a Snapshot takes ≤ 24 bytes (quantised position 1 cm, rotation, velocity, damage stage, seats, lights and siren bits). A client receives vehicles within 500 m or in sight, and aircraft within 3 km, at most 64 vehicles per Snapshot; vehicles add ≤ 20 KB/s per client in a full Free Roam Room with traffic.
**Acceptance.**
- [cpu] codec tests assert byte size and round-trip error; a soak of a Free Roam Room with 16 clients and full traffic logs vehicle bandwidth ≤ 20 KB/s per client
**Priority** P1 · **Depends on** V-VEH-047

#### V-VEH-051 · Traffic online
**Requirement.** Online in Free Roam Rooms, NPC traffic, buses and NPC aircraft run on the server, deterministic from the Room seed and the game clock, at full tier only near players; every client sees the same cars in the same places.
**Acceptance.**
- [cpu] a server test with two clients 50 m apart asserts identical NPC vehicle positions within 5 cm after interpolation delay
**Priority** P1 · **Depends on** V-VEH-047, V-VEH-030

#### V-VEH-052 · Smooth corrections
**Requirement.** When the server disagrees with the driver's predicted vehicle, errors under 0.5 m are blended out over 200 ms, errors of 0.5–5 m over 100 ms, and larger errors snap. At a 150 ms round trip and 1 % loss, a driver sees no visible snap in 95 % of 60-second drives.
**Acceptance.**
- [cpu] a netcode test with simulated 150 ms latency and 1 % loss counts snaps over 100 drives
**Priority** P1 · **Depends on** V-VEH-047

### 10.7 Vehicle budgets

#### V-VEH-053 · Drawing cost
**Requirement.** Each vehicle type costs at most 3 draw calls near and is instanced far; a near car is ≤ 30,000 triangles, a far car ≤ 1,500. Sixty vehicles in view, with headlights at night, cost ≤ 2.5 ms GPU on the M1 baseline.
**Acceptance.**
- [cpu] a data check asserts draw calls and triangle counts per LOD per vehicle type
- [perf] a night scene on State Street with 60 vehicles in view records ≤ 2.5 ms GPU for vehicles
**Priority** P1 · **Depends on** V-VEH-001

#### V-VEH-054 · Simulation cost
**Requirement.** Sixty vehicles at full physics, with traffic for the rest of the campus in lower tiers, cost ≤ 2 ms per Tick in the single-player worker and on the DanBot game server.
**Acceptance.**
- [cpu] the V-NPC-073 Free Roam soak logs the server's vehicle time ≤ 2 ms per Tick on average
- [perf] the worker timings for vehicles are logged in the V-NPC-070 Free Roam scenario on the M1 baseline and stay within 2 ms per Tick on average
**Priority** P1 · **Depends on** V-VEH-030, V-VEH-047

#### V-VEH-055 · Memory and loading
**Requirement.** Vehicle models and textures use ≤ 150 MB of GPU memory, load lazily by area (the KLAF fleet only within 1.1 km, as the `airport-aircraft` module does), and add no more than 1 s to the time until the game is ready.
**Acceptance.**
- [perf] a cold load on the M1 baseline compares time-to-ready with and without vehicles (≤ 1 s difference) and records vehicle GPU memory ≤ 150 MB
**Priority** P1 · **Depends on** V-VEH-053

## 11. Players and identity

### 11.1 Name and device token

There is no account and no password. A player types a name, and the browser remembers them: the same name, level, stats and Folk University ID card are there the next time they open the tab, alone or online.

#### V-ID-001 · Device token
**Requirement.** On first launch the browser creates a device token of 32 random bytes, stored base64url-encoded in local storage under `folktown.device`, and sends it on every online join. The server stores only its SHA-256 hash, and the token is the key of the player's profile.
**Acceptance.**
- [cpu] A first launch creates a 43-character token; reloading the page keeps it.
- [cpu] A dump of the server database contains no raw device token, only 64-character hex hashes.
**Priority** P0 · **Depends on** none

#### V-ID-002 · Player names
**Requirement.** Names are 2–16 characters after NFKC normalisation, trimmed and collapsed whitespace, filtered against the blocked-word list including lookalike characters (as in `packages/shared` names). Names need not be unique; leaderboards and profile pages show a 4-digit tag derived from the token hash (for example "Riley#4821"). The typed name is the name on the ID card.
**Acceptance.**
- [cpu] The name tests reject a 1-character name, a 17-character name and blocked words written with lookalike letters, and accept "Ana Lucía".
- [cpu] The same token always yields the same 4-digit tag.
**Priority** P0 · **Depends on** V-ID-001

#### V-ID-003 · Profile store
**Requirement.** Profiles live in a SQLite database on the server's persistent volume, keyed by token hash, holding name, ID card fields, avatar head reference, body preset, cosmetics owned and equipped, loadouts, settings, XP, level, stats, quest progress and best Last Stand runs. Writes happen at match end and on settings change.
**Acceptance.**
- [cpu] Restarting the server container keeps every profile; a test creates a profile, restarts and reads it back unchanged.
**Priority** P0 · **Depends on** V-ID-001

#### V-ID-004 · Moving to another device
**Requirement.** The profile page shows a 16-character recovery code that, entered on another browser, moves the profile's token there. Regenerating the code invalidates the old one.
**Acceptance.**
- [cpu] Entering a valid code on a fresh browser loads the same profile; entering a regenerated-away code fails.
**Priority** P1 · **Depends on** V-ID-003

#### V-ID-005 · Offline profile
**Requirement.** Single-player keeps a local copy of the profile in IndexedDB so it works with no network. Single-player progress made offline uploads at the next online connection and is accepted only after verification (V-ID-024).
**Acceptance.**
- [cpu] A single-player match played with the network blocked updates local stats; reconnecting syncs them to the server profile.
**Priority** P1 · **Depends on** V-ID-003

### 11.2 Folk University ID card

Every player is a Folk University student with a student ID card: their name, their face, a major, a dorm and a class year, on a gold-and-black card with the F shield. It is how other players see who they are.

#### V-ID-006 · ID card contents
**Requirement.** The card shows the typed name, a 10-digit student number ("00" followed by 8 digits derived from the token hash), a major from the 40-major list, a residence hall from the 21 fictional hall names, a class year (Class of 2027–2030, or Graduate), the player's photo (their selfie headshot, a render of their stylised head if they chose it, or a generated cartoon portrait if they have no selfie), the F-shield emblem and a decorative barcode. It uses only the Folk University and Folktown stand-in names in `data/names.json`, never real ones.
**Acceptance.**
- [cpu] The same profile renders the same student number, major, hall and year after every reload.
- [cpu] A text scan of the card renderer's output finds none of "Purdue", "Boilermaker", "Hoosier" or "West Lafayette".
**Priority** P0 · **Depends on** V-ID-002

#### V-ID-007 · Editing the card
**Requirement.** On first launch the card fields are filled at random; the player can change major, hall and class year from the lists and retake their photo at any time, and the card saves to the profile. The student number cannot be changed.
**Acceptance.**
- [cpu] Changing the major and reloading shows the new major; the student number is unchanged.
**Priority** P0 · **Depends on** V-ID-006, V-ID-003

#### V-ID-008 · Where the card appears
**Requirement.** The card appears on the title screen, the pause menu, as a small HUD badge, on scoreboard hover, on the death card (the killer's card), on the end screen for the MVP, and can be downloaded as a 1012 × 638 PNG.
**Acceptance.**
- [gpu] Screenshots of the title screen, pause menu, death card and end screen each show the relevant player's card.
- [cpu] The download produces a 1012 × 638 PNG.
**Priority** P1 · **Depends on** V-ID-006

### 11.3 Selfie avatars

A player takes two or three selfies and a minute later sees their own face on their soldier: the same face, rebuilt in 3D in the browser, under a hair style they picked, or, if they prefer, a cartoon version of that same face. Their friends recognise them across the quad. The photos never leave their device.

#### V-ID-009 · Selfie capture
**Requirement.** The avatar screen captures 2–3 photos by webcam or upload: one facing forward and one or two turned about 30° left and right, with a live overlay showing where to put the face and warning when the face is too small, blurred, side-lit or obscured.
**Acceptance.**
- [cpu] Supplying a test photo with no detectable face shows the "no face found" warning and does not advance.
- [human] A tester completes capture with a webcam in under 60 s from opening the screen.
**Priority** P1 · **Depends on** none

#### V-ID-010 · Head reconstruction in the browser
**Requirement.** The browser builds a 3D head from the 2–3 photos with no paid service: MediaPipe Face Landmarker (478 landmarks) fits a morphable head mesh of at most 3,000 triangles, and the photos are projected and blended into a 512 × 512 WebP face texture with skin tone filled in behind the ears and neck; the body comes from the presets (V-ID-015). From the same fitted face the browser also builds a cartoon/stylised head (simplified shapes, flat-shaded colours from the photo's skin, hair and eye tones, same triangle and texture limits), and the player picks either the realistic head or the stylised head as their avatar and may switch at any time. Reconstruction of both takes at most 20 s on an M1 Air.
**Acceptance.**
- [perf] Reconstruction of the realistic and stylised heads from three 1280 × 720 photos completes in 20 s or less on the M1 Air.
- [cpu] Each output head has at most 3,000 triangles and a 512 × 512 texture, and the realistic head's landmark reprojection error against the front photo is under 3 % of face width.
- [cpu] Choosing the stylised head saves that choice to the profile and other clients load the stylised GLB for that player.
- [human] Five testers each identify a reconstructed colleague from a line-up of six heads at least 4 times out of 5, for realistic heads and for stylised heads.
**Priority** P1 · **Depends on** V-ID-009

#### V-ID-011 · Hair, accessories and colouring
**Requirement.** The player chooses from at least 12 hair styles and 8 accessories (glasses, caps, beanies, headphones, masks, helmets) placed on the head, with hair and skin colours pre-filled from the photos and adjustable.
**Acceptance.**
- [gpu] Screenshots of one head with each hair style and accessory show no clipping through the face.
**Priority** P2 · **Depends on** V-ID-010

#### V-ID-012 · Heads on avatars
**Requirement.** The selfie head (realistic or stylised, as chosen) attaches to the avatar's `head` socket, replacing the default head, in first-person shadows, third person, the ID card photo and the death card. Beyond 50 m the default far head is used. Head choice never changes hit volumes (V-GAME-020).
**Acceptance.**
- [gpu] A screenshot of another player at 10 m shows their selfie head; at 60 m the far model.
- [perf] 16 players with distinct selfie heads in view hold 45 fps on the M1 Air.
**Priority** P1 · **Depends on** V-ID-010, V-GAME-020

#### V-ID-013 · Photo privacy
**Requirement.** Raw photos never leave the browser. Only the finished heads (the realistic and stylised GLBs, each at most 400 KB) and their headshot renders are uploaded, stored by the server against the token hash and served to players in the same room. The player can delete their head at any time.
**Acceptance.**
- [cpu] A network capture during selfie creation shows no request carrying JPEG or PNG camera frames; the only uploads are the head GLBs and headshots.
- [cpu] Deleting the head removes it from the server and other clients within 60 s.
**Priority** P1 · **Depends on** V-ID-010

#### V-ID-014 · Selfie moderation
**Requirement.** An in-browser image classifier rejects nude or non-face images before upload. Any player can report a head; a head with reports from 3 different players is hidden pending review. A setting "Show other players' selfies" (on by default) replaces every other player's head with the default head when off. There is no age gate and no age question anywhere in FolkTown: every player can create a selfie head, and moderation and reporting are the safeguards.
**Acceptance.**
- [cpu] Three reports from distinct tokens hide the head for all players within 60 s.
- [cpu] With the setting off, no remote head GLB is downloaded.
- [cpu] A UI flow test from first launch to an uploaded selfie head encounters no age or birth-date prompt, and a string scan of the UI finds none.
**Priority** P1 · **Depends on** V-ID-013

### 11.4 Bodies and skins

Below the face, a player picks who they are on campus: a student in a hoodie, an engineer in coveralls, a band member, a cook from the dining hall. Their guns can wear Old Gold or black and gold. None of it changes how well they fight.

#### V-ID-015 · Body presets
**Requirement.** At least 10 body presets exist, each meeting the avatar contract in `docs/avatar-contract.md` (GLB ≤ 2 MB, Mixamo skeleton ≤ 64 bones, `hand_r` and `head` sockets, `tint` material, ≤ 10,000 triangles with a ≤ 2,500-triangle far model past 50 m, all 12 clips): student hoodie, engineering coveralls, marching band, lab coat, athlete, construction worker, ROTC fatigues, Old Gold jersey, dining-hall cook and graduation gown.
**Acceptance.**
- [cpu] `node tools/net/avatar-check.mjs` passes for every preset in `packages/saltline/public/avatars/`.
- [gpu] A line-up screenshot shows all 10 presets in idle pose.
**Priority** P0 · **Depends on** none

#### V-ID-016 · Team and player tint
**Requirement.** In team modes each body's `tint` material shows the team colour; in FFA it shows the player's chosen accent colour from 12 options, so players can tell team-mates from enemies at 100 m in daylight and at night.
**Acceptance.**
- [gpu] Screenshots of an Old Gold and a Black avatar at 100 m at noon and at 22:00 show the team colour clearly distinct.
**Priority** P0 · **Depends on** V-ID-015

#### V-ID-017 · Weapon skins
**Requirement.** At least 12 weapon skins exist, including Default, Old Gold (#CFB991) and Black & Gold, each applying to every firearm and the hammer. B cycles owned skins on the held weapon (or `?skin=` sets one), the choice saves per weapon to the profile and other players see it online.
**Acceptance.**
- [gpu] Screenshots of the M4A1, M870, M24 and hammer in each of the first three skins show the skin applied.
- [cpu] A skin chosen by one client appears on that player's weapon in another client's snapshot.
**Priority** P0 · **Depends on** V-WPN-015

#### V-ID-018 · Cosmetics never affect play
**Requirement.** Body presets, heads, hair, accessories, skins and accents change nothing about hit volumes, speed, sound, or visibility beyond colour; no cosmetic is darker, smaller or quieter than the default. Every cosmetic is earned by play; none is sold.
**Acceptance.**
- [cpu] A test equips every cosmetic combination on a bot and finds hit volumes, speeds and footstep volumes identical to the default.
**Priority** P0 · **Depends on** V-ID-015, V-ID-017

### 11.5 Progression and stats

Playing earns experience in every mode. Levels unlock cosmetics, never power, and a service record shows what a player has done on campus: eliminations, wins, the best Last Stand, the quests finished.

#### V-ID-019 · Experience
**Requirement.** XP is awarded for: elimination 100, headshot bonus 25, assist 50, medal 25, charge plant 200, defuse 300, round win 150, match win 500, Battle Royale top 10 200, Battle Royale win 1,000, Last Stand 1 XP per 10 score, and quests 250–1,000 in Free Roam and Sandbox. Sandbox combat earns none, and Free Roam has no combat.
**Acceptance.**
- [cpu] A test match where a player gets 10 eliminations with 3 headshots and 2 assists and wins awards 1,000 + 75 + 100 + 500 = 1,675 XP plus medals.
**Priority** P1 · **Depends on** V-ID-003

#### V-ID-020 · Levels and unlocks
**Requirement.** Levels run 1–50; reaching level n + 1 from level n costs 1,000 + 250(n − 1) XP, 343,000 XP in total. Each level unlocks a cosmetic (skin, accent, hair, accessory or body preset) shown on the end screen.
**Acceptance.**
- [cpu] A profile with 343,000 XP is level 50; one with 342,999 is level 49.
**Priority** P1 · **Depends on** V-ID-019

#### V-ID-021 · Stats
**Requirement.** The profile tracks, overall and per mode: matches, wins, eliminations, deaths, assists, headshots, shots fired and hit (accuracy), damage dealt, time played, longest elimination distance, per-weapon eliminations and accuracy, Battle Royale placements, best Last Stand wave and score per arena, quests completed and viewpoints visited.
**Acceptance.**
- [cpu] After a scripted match with known events, every stat in the profile matches the event log exactly.
**Priority** P1 · **Depends on** V-ID-003

#### V-ID-022 · Service record
**Requirement.** A service record page shows the player's ID card, level and progress bar, headline stats, per-weapon table, mode breakdown and recent 20 matches. Other players' records open from the scoreboard and leaderboards.
**Acceptance.**
- [gpu] A screenshot of the service record shows the card, level bar, stats and recent matches for a seeded profile.
**Priority** P2 · **Depends on** V-ID-021, V-ID-006

### 11.6 Leaderboards and data

Leaderboards show who is best on campus this week and of all time. They only count scores the server can trust, and a player can take their data with them or delete it.

#### V-ID-023 · Leaderboards
**Requirement.** Leaderboards exist for all-time and weekly (reset Monday 00:00 America/Indiana/Indianapolis), each showing the top 100 plus the viewer's own rank: eliminations and wins per online mode, Battle Royale wins, best Last Stand score per arena, quests completed and level. Only server-authoritative results count.
**Acceptance.**
- [cpu] A score posted at Sunday 23:59 Eastern appears on that week's board and not the next; the weekly board is empty at Monday 00:00.
- [cpu] A client-only request to add a score is rejected.
**Priority** P1 · **Depends on** V-ID-021

#### V-ID-024 · Trusted single-player scores
**Requirement.** Single-player Last Stand and Battle Royale results reach leaderboards only after the server re-simulates the uploaded seed and input log with the shared TypeScript rules (V-GAME-001), which single-player and online both run, and gets the same result. Mismatched or modified runs count for the local profile only.
**Acceptance.**
- [cpu] An uploaded Last Stand run replays to the same score on the server and is accepted; the same log with one altered kill score is rejected.
**Priority** P1 · **Depends on** V-ID-023, V-GAME-002, V-GAME-001

#### V-ID-025 · Nameplates
**Requirement.** Above each player in view shows their name and level; enemies' nameplates appear only under the crosshair within 50 m with line of sight, teammates' always within 60 m. Bots show their name with a "BOT" tag.
**Acceptance.**
- [cpu] An enemy behind a wall under the crosshair shows no nameplate; in the open at 40 m it does.
**Priority** P1 · **Depends on** V-ID-002

#### V-ID-026 · Data export and deletion
**Requirement.** The profile page lets a player download all their stored data as JSON (profile, stats, head GLB and headshot) and delete their profile, which removes it, their head and their leaderboard entries from the server within 60 s.
**Acceptance.**
- [cpu] After deletion the token hash returns no profile, head or leaderboard rows.
**Priority** P1 · **Depends on** V-ID-003

## 12. Multiplayer

FolkTown online is up to 16 people sharing the whole West Lafayette campus in one room, with bots filling empty seats. One authoritative server runs the same TypeScript rules (`packages/sim/src/saltline`) as single-player. The server talks to browsers over one secure WebSocket, using the binary protocol in `packages/shared/src/net`. Players join with one click, a six-character room code or an invite link. The game feels local up to 150 ms of round-trip latency. When a connection drops or the server restarts, play resumes and nobody loses their score.

### 12.1 Joining and rooms

From the title screen a player presses Online, types a name and presses Quick Play. A few seconds later they are on the Mall, fighting next to other students. Friends share a code like `K7M2QX` or paste an invite link, and they land in the same room. Each room holds 16 humans. Bots named after the stand-in residence halls (Wily, Tarkton, Owens) take any empty seats, and each bot leaves as a person arrives.

#### V-NET-001 · Online entry from the title screen
**Requirement.** The Online button on the title screen opens the lobby drawer. It has a name field (prefilled from the last session), a Quick Play mode picker, Create room, Join by code and a public room list. The drawer shows server reachability, with its round-trip time, within 2 s of opening. When the server is unreachable, the drawer says so in a sentence and shows a Try again action.
**Acceptance.**
- [cpu] A DOM test of `lobby.js` checks that the drawer renders every listed control and restores the stored name from localStorage.
- [gpu] On a GPU verifier, opening Online against the live server shows a ping value within 2 s. When the server is stopped, the drawer shows the unreachable message within 6 s.
**Priority** P0 · **Depends on** none

#### V-NET-002 · Quick Play
**Requirement.** Quick Play takes the player into the fullest public room of the chosen mode (Any, or a specific online mode; see §8 modes) that has a free human seat. If no such room exists, it creates a new public room. With the collision bake already cached, the time from the Quick Play click to controlling a player is ≤ 10 s on a 50 Mbit/s connection. Team Deathmatch is the default mode.
**Acceptance.**
- [cpu] A server unit test with rooms holding 3, 9 and 15 humans checks that Quick Play picks the 15-human room, skips full and private rooms, and creates a public room when none qualifies.
- [perf] Across 10 runs with a warm cache on the M1 baseline, the median time from click to first controllable frame is ≤ 10 s.
**Priority** P0 · **Depends on** V-NET-001

#### V-NET-003 · Room codes
**Requirement.** Every room has a 6-character code drawn from the 31-character alphabet `23456789ABCDEFGHJKMNPQRSTUVWXYZ`, which leaves out the look-alikes 0/O, 1/I/L. Codes are unique among live rooms. Code entry ignores case and surrounding spaces. An unknown code shows a "Room not found" card offering Quick Play.
**Acceptance.**
- [cpu] Generating 100,000 codes produces only alphabet characters and no live-room collisions. A unit test confirms that `k7m2qx` joins room `K7M2QX` and that an unknown code returns the room-not-found close reason.
**Priority** P0 · **Depends on** none

#### V-NET-004 · Creating a room
**Requirement.** Create room offers:
- visibility: Public or Private
- mode: FFA, TDM, Search & Destroy, Battle Royale, Last Stand, Free Roam or Sandbox (see §8)
- bot target, 0 to 15
- arena or free-roam area, plus match length and score limit, within the ranges §8 defines for that mode
- weather: Live, or a fixed preset (see §6)

The creator becomes the room host and lands in the room in warm-up.
**Acceptance.**
- [cpu] A protocol test sends a create request for every mode × visibility pair and checks that the room starts with the requested settings. Out-of-range values are clamped to the mode's limits.
**Priority** P0 · **Depends on** V-NET-001

#### V-NET-005 · Invite links
**Requirement.** Every room has an invite link of the form `https://<site>/?room=<CODE>`. The lobby offers a Copy button, and a Share button wherever the Web Share API exists. Opening the link loads the game, asks for a name if none is stored, and joins that room without going through the title menus. If the room has gone, the player sees the room-not-found card.
**Acceptance.**
- [cpu] A DOM test confirms that `?room=K7M2QX` triggers a join for `K7M2QX` once the name is confirmed.
- [gpu] A second browser profile that opens a copied invite link is in the same room as the first within 15 s.
**Priority** P0 · **Depends on** V-NET-003

#### V-NET-006 · Public room list
**Requirement.** The lobby lists every public room. Each row shows mode, phase (warm-up, playing, scoreboard), humans/16, bots, a ping estimate and time left. The list refreshes every 5 s while open, and pressing a row joins that room. Private rooms never appear.
**Acceptance.**
- [cpu] A server test with 3 public and 2 private rooms checks that the list endpoint returns exactly the 3 public rooms with correct counts and phases.
**Priority** P1 · **Depends on** V-NET-004

#### V-NET-007 · Sixteen humans per room
**Requirement.** A room holds up to 16 human players at once. A 17th human who tries to join gets a "Room full" card offering Quick Play and Back to title. Humans always take priority over bots for seats.
**Acceptance.**
- [cpu] `pnpm net:tabs 16` keeps 16 headless clients in one room for 5 minutes with no disconnects. A 17th client receives the room-full close code.
- [human] An owner playtest with 16 real people in one room completes a full match.
**Priority** P0 · **Depends on** V-NET-002

#### V-NET-008 · Bot fill
**Requirement.** Bots fill empty seats until humans plus bots reach the room's bot target (default 8). Bots use the single-player bot brain at the room difficulty (Standard, Hard or Brutal; see §9 NPCs). They take the stand-in residence-hall names from `data/names.json` (for example "Carry", "Wily", "Owens", "Hill", "Merriweather"), never an official Purdue name. When a human joins a room at its target, the newest bot leaves within 1 tick. In TDM, bots balance whichever team is short.
**Acceptance.**
- [cpu] With target 8, a server test checks: 1 human gives 7 bots; 8 humans give 0 bots; 12 humans give 0 bots. When one of the 8 humans leaves, 1 bot is added within 1 s.
- [cpu] A data test confirms every bot name is a `folk` dorm name in `data/names.json` and none equals a differing `real` name.
**Priority** P0 · **Depends on** V-NET-007

#### V-NET-009 · Joining mid-match
**Requirement.** A player can join a room in any phase. Within 1 s of arriving, the join snapshot gives them the full room state: scores, timer, team, every player, vehicle and NPC, destruction state, weather and time of day. They spawn ≤ 3 s after the world finishes loading, at a spawn that passes the rules in §7 (≥ 25 m from enemies and out of their sight).
**Acceptance.**
- [cpu] A sim test joins a client 4 minutes into a match with 30 broken pieces and 6 moving vehicles. It checks that the client's reconstructed state matches the server's (same piece ids broken, vehicles within 0.1 m).
**Priority** P0 · **Depends on** V-NET-014

#### V-NET-010 · Teams and balance
**Requirement.** Team modes use Old Gold against Black. A joining human goes to the team with fewer humans (ties go to the lower score). The human counts on the two teams never differ by more than 1 at the start of a match. Switching team is allowed between matches, and during a match only when it does not unbalance the teams. Teammates cannot damage each other.
**Acceptance.**
- [cpu] A server test joins 1 to 16 humans one at a time and checks after each join that |Old Gold − Black| ≤ 1. A friendly-fire test applies 0 damage between teammates.
**Priority** P0 · **Depends on** V-NET-007

#### V-NET-011 · Room lifecycle
**Requirement.** Each match runs as follows: warm-up 15 s, then the match (length per §8), then the scoreboard 10 s, then the next warm-up in the same room with the same people. Public rooms rotate arenas and modes from a server-defined playlist. Private rooms keep the host's choice. A room with no humans closes after 60 s. A private room with at most one human for 5 minutes is reclaimed.
**Acceptance.**
- [cpu] A fast-clock server test runs 3 consecutive matches in one room and checks the phase order and durations to ±1 tick, then checks the room closes 60 s after the last human leaves.
**Priority** P0 · **Depends on** V-NET-004

#### V-NET-012 · Private room host
**Requirement.** In a private room the host can lock or unlock it, kick a player, change mode, arena, bot target and weather between matches, and start the next match early. If the host leaves, host passes within 1 s to the human who has been in the room longest. Hosts have no powers in public rooms.
**Acceptance.**
- [cpu] A protocol test confirms that host-only messages from a non-host are rejected. When the host disconnects, host moves to the earliest joiner, and a locked room refuses a new join by code.
**Priority** P1 · **Depends on** V-NET-004

#### V-NET-013 · Display names
**Requirement.** Display names are NFKC-normalised, trimmed and 2–16 characters long, and they pass the word filter. Two players with the same name are shown as "Sam" and "Sam (2)". Names are only ever rendered as text, never as HTML.
**Acceptance.**
- [cpu] `pnpm net:checks names` passes: Unicode look-alikes are normalised, filtered words are rejected, duplicates get suffixes, and `<img src=x>` renders literally.
**Priority** P0 · **Depends on** none

### 12.2 Authority and simulation

Players never feel that the server is arguing with them, yet it decides everything. Clients send their inputs. The server runs the rules at 60 Hz and tells everyone what happened. Single-player runs the same rules code in the browser, so a weapon, bot or movement tweak behaves identically in both.

#### V-NET-014 · Server authority
**Requirement.** The server owns all game state: player positions, health, ammo, hits, kills and scores; pickups and doors; vehicles (see §10); destructible pieces (see §5); NPCs (see §9); weather and time of day (see §6). Clients send only input commands and requests (join, chat, interact, report). They never send positions, hits or damage.
**Acceptance.**
- [cpu] A protocol audit test checks that no client-to-server message type in `protocol.ts` carries a position, health, hit or damage field.
- [cpu] `pnpm net:abuse` includes forged position/damage frames and confirms they are rejected without changing state.
**Priority** P0 · **Depends on** none

#### V-NET-015 · Tick and snapshot rates
**Requirement.** The server simulates at 60 Hz. Clients send input commands at 60 Hz. The server sends snapshots at 30 Hz, on even ticks. These rates are fixed for every mode and room size.
**Acceptance.**
- [cpu] A 60 s server run with 16 bot clients records 3,600 ± 1 ticks and 1,800 ± 1 snapshots per client.
**Priority** P0 · **Depends on** V-NET-014

#### V-NET-016 · One rule set
**Requirement.** Single-player and online play run one rule set: the TypeScript rules in `packages/sim/src/saltline` (movement, weapons, damage, hitboxes, match rules, bot brains and spawns). In single-player those rules run inside the browser, in a worker, for up to 128 bots. The original Saltline single-player rules stay in the codebase, outside the default build, only until an owner has played both builds and signed off that the TypeScript-rules build feels the same; after that sign-off they are deleted, and no second copy of the rules exists anywhere in the codebase.
**Acceptance.**
- [cpu] A golden trace replays one 2-minute input recording in single-player mode and online mode and produces identical outcomes (kills, positions to 1 mm).
- [human] An owner plays the original Saltline build and the TypeScript-rules build back to back and signs off that the feel matches.
- [cpu] After that sign-off, a build check finds no gameplay-rule module in `packages/saltline` that duplicates `packages/sim`, and no minified Saltline rules bundle in the shipped build.
**Priority** P0 · **Depends on** V-NET-014

#### V-NET-017 · Determinism and golden traces
**Requirement.** Given the same seed, inputs and tuning, the sim produces bit-identical state on every run and on Node and browser alike. Recorded golden traces cover movement, firing, lag compensation, bots, vehicles, destruction and match flow, and must pass before any rules change ships.
**Acceptance.**
- [cpu] `golden-traces --check` passes on Node, and in a headless browser build, for every recorded trace.
**Priority** P0 · **Depends on** V-NET-016

#### V-NET-018 · World identity and collision bake
**Requirement.** The server and every client use the same collision bake of the whole campus (`collision.bin.gz`). It covers terrain, buildings, props and the ids of every destructible piece. Its SHA-256 is the world id. A client whose world id differs from the server's is refused with a "Game updated — Reload" card. The bake regenerates from the map build (see §3) with `pnpm net:bake`.
**Acceptance.**
- [cpu] `pnpm net:bake` is reproducible: two runs give the same SHA-256. A protocol test with a wrong world id receives the world-mismatch close code.
**Priority** P0 · **Depends on** none

#### V-NET-019 · Protocol versioning
**Requirement.** Every handshake carries `PROTOCOL_VERSION`. When the client's version does not match the server's, the client shows "A new version of FolkTown is available" with a Reload button and joins nothing. The server deploys a new version only after draining rooms (see V-NET-039).
**Acceptance.**
- [cpu] A handshake test with `PROTOCOL_VERSION + 1` is refused with the version close reason, and the client maps it to the reload card.
**Priority** P0 · **Depends on** V-NET-018

#### V-NET-069 · Terrain exaggeration comes from the server
**Requirement.** Campus terrain uses a vertical exaggeration (vex) of 2.0. Online, every client uses the value the server sends in the handshake; because the collision bake includes the terrain, the value is part of the world id (see V-NET-018). The `?vex` URL parameter works only in single-player and debug builds and is ignored online. Changing the value means re-baking the terrain and the collision bake, re-recording the golden traces, rebuilding the terrain pack and redeploying the server, done by the integrator with an owner running the deploy.
**Acceptance.**
- [cpu] A handshake test confirms the server sends vex 2.0, and a client loaded with `?vex=1.5` that joins online samples terrain heights and collides at 2.0.
- [cpu] A data test confirms the terrain heights in the collision bake match the terrain pack at vex 2.0.
**Priority** P0 · **Depends on** V-NET-018

#### V-NET-020 · Server tick budget
**Requirement.** A full room is 16 humans, bot fill, up to 64 NPCs, up to 24 active vehicles and active destruction. In the local server bench one full room costs an average tick ≤ 1 ms with a p99 ≤ 4 ms and late ticks < 0.1%. On DanBot, where the live, dev and test servers all run (see V-NET-064), those budgets are targets and occasional late ticks are accepted within hard limits: with one full room the live server averages ≤ 1.7 ms a tick with a p99 ≤ 12 ms, and late or skipped ticks stay ≤ 1.5% over any 15-minute soak, never worse than the December 2026 DanBot baseline of about 1% (0.7–1.4% measured). Late ticks never show to players: the player-facing budgets (prediction error, bandwidth, no unexpected disconnects) hold on DanBot.
**Acceptance.**
- [perf] `pnpm net:bench` with a full-room scenario on the M1 baseline reports avg ≤ 1 ms, p99 ≤ 4 ms and late ticks < 0.1%.
- [perf] A 15-minute `pnpm net:soak` run by hand from the M1 baseline against the live server on DanBot, with a full room and the metrics token, reports avg ≤ 1.7 ms, p99 ≤ 12 ms and late ticks ≤ 1.5%, and passes every player-facing check (p99 prediction error < 0.25 m, ≤ 15 KB/s down per client, no unexpected closes).
**Priority** P0 · **Depends on** V-NET-015

#### V-NET-021 · Input queue and clock dilation
**Requirement.** The server buffers up to 32 commands per seat and aims to keep clamp(2 + boost, 2, 6) commands queued. Clients adjust their send clock by at most ±3% to hold that depth. When commands stop arriving, the server repeats the last command for 12 ticks, then applies empty commands so the player stands still.
**Acceptance.**
- [cpu] A netcode unit test with 80 ms jitter keeps queue depth between 2 and 6 for 95% of ticks. A 300 ms command gap produces 12 repeated ticks followed by zero movement.
**Priority** P0 · **Depends on** V-NET-015

#### V-NET-022 · Movement validated by construction
**Requirement.** The server derives each player's movement only by simulating that player's inputs with the shared movement rules. Speed, fly, teleport and noclip cheats are impossible. A command that has an out-of-range value (look angles, move axes, a buttons bitfield with unknown bits) is clamped or dropped, and the server counts it.
**Acceptance.**
- [cpu] `pnpm net:abuse` cases for oversized move axes, NaN angles and unknown buttons all leave the player within normal speed limits, and the server increments the invalid-command counter.
**Priority** P0 · **Depends on** V-NET-014

### 12.3 Prediction, interpolation and lag compensation

A player's own movement and shots respond instantly. Other players glide smoothly instead of popping. A shot that was on target on the shooter's screen hits, within fair limits. The numbers below define "feels local".

#### V-NET-023 · Client prediction
**Requirement.** The client predicts its own movement, jumps, crouches and weapon actions immediately: muzzle flash, recoil, sound, ammo count. It keeps the last 128 commands and replays them on each snapshot. A correction of up to 2 m blends over 100 ms, and anything larger snaps. At 150 ms RTT with 2% loss, p99 prediction error stays below 0.25 m.
**Acceptance.**
- [cpu] `pnpm net:checks lag` at 150 ms RTT / 2% loss reports p99 prediction error < 0.25 m and zero snaps during normal running and jumping.
**Priority** P0 · **Depends on** V-NET-021

#### V-NET-024 · Interpolation of remote entities
**Requirement.** Remote players, vehicles and NPCs render at an interpolation delay of clamp(2 × snapshot interval + 2 × jitter, 50, 200) ms: about 67 ms on a clean connection and ≤ 90 ms on typical home Wi-Fi. When snapshots stop, entities extrapolate for at most 100 ms and then hold still. They never warp backwards.
**Acceptance.**
- [cpu] A netcode unit test confirms the delay is 67 ms at 0 jitter and 200 ms at 100 ms jitter, and that extrapolation stops at 100 ms.
- [cpu] A soak run reports < 1 interpolation underrun per minute per client at 30 ms jitter.
**Priority** P0 · **Depends on** V-NET-015

#### V-NET-025 · Lag compensation
**Requirement.** For hit tests the server rewinds targets to the time the shooter saw. That time is computed from the shooter's interpolation delay and RTT, and the rewind is capped at 350 ms (21 ticks). Hitboxes are the shared capsule-plus-head-sphere, with the head multiplier from §7 (2.2 for rifles). Two players who fire in the same tick can both die. Shots that need more than 350 ms of rewind are tested against the 350 ms state.
**Acceptance.**
- [cpu] A golden trace in which the shooter has 150 ms RTT hits a strafing target that was under the crosshair on the shooter's screen in ≥ 99% of 1,000 shots. A 500 ms-RTT shooter is limited to a 21-tick rewind.
**Priority** P0 · **Depends on** V-NET-023, V-NET-024

#### V-NET-026 · Hit confirmation
**Requirement.** Impact sparks and decals are predicted locally. Hit markers, damage numbers, kill feed entries and death come only from the server, and arrive within RTT + 1 tick of the shot. The client never shows a kill that the server did not confirm.
**Acceptance.**
- [cpu] A netcode test with 100 ms RTT measures hit-marker latency of ≤ 117 ms in 95% of hits, and finds zero client-side kill events without a server event.
**Priority** P0 · **Depends on** V-NET-025

#### V-NET-027 · Clock synchronisation
**Requirement.** On join the client sends 5 pings 100 ms apart, then one ping per second, and keeps an estimate of server time accurate to ±5 ms on a stable link. Server time drives countdowns, timers, the Bell Tower clock, campus bus schedules and day/night, so all players see the same time.
**Acceptance.**
- [cpu] A netcode test with 50 ± 10 ms one-way jitter converges to a server-time error ≤ 5 ms within 2 s.
**Priority** P0 · **Depends on** V-NET-015

#### V-NET-028 · Playable latency range
**Requirement.** Play feels fully local up to 150 ms RTT with 2% loss, and stays playable up to 250 ms. Above 250 ms RTT, more than 5% loss, or a snapshot gap over 250 ms, the HUD shows a connection-quality icon (see V-UI-020). A client that receives no snapshot for 200 ms stops sending movement. After 6 s of silence the connection counts as lost.
**Acceptance.**
- [cpu] `pnpm net:checks lag` and `pnpm net:checks drop` pass at RTT/loss pairs of (50 ms, 0%), (150 ms, 2%) and (250 ms, 5%). The quality flag raises exactly when its thresholds are crossed.
**Priority** P0 · **Depends on** V-NET-023

#### V-NET-029 · Remote player presentation
**Requirement.** Remote players show their aim pitch, crouch, sprint, jump, weapon held, reload, firing, vehicle seat and head: the selfie head, its cartoon version or a preset head (see §11). All of it comes from snapshot data. Fifteen visible remote figures cost ≤ 1.5 ms/frame on the M1 baseline.
**Acceptance.**
- [perf] `pnpm net:perf` with 15 remote figures in view reports ≤ 1.5 ms/frame for remote-figure update and draw on the M1 baseline.
- [gpu] A screenshot rubric confirms a remote player's crouch, reload and aim pitch are visible from 20 m.
**Priority** P0 · **Depends on** V-NET-024

#### V-NET-030 · Network diagnostics overlay
**Requirement.** F3 opens a network overlay showing:
- RTT and jitter
- interpolation delay
- p99 prediction error and corrections per minute
- interpolation underruns
- bytes in and out per second
- last rewind in ms
- server tick time
- room code

The game also exposes the same data as `window.__net`. The overlay's netcode work costs ≤ 0.5 ms/frame.
**Acceptance.**
- [cpu] A unit test reads `window.__net` in a headless client and finds every listed field as a finite number.
- [perf] Netcode main-thread time, with the overlay open, is ≤ 0.5 ms/frame on the M1 baseline.
**Priority** P1 · **Depends on** V-NET-023

### 12.4 Bandwidth and wire format

FolkTown plays well on campus Wi-Fi and phone hotspots. A full room with vehicles, NPCs and collapsing walls fits in a modest stream, and returning players never download the world twice.

#### V-NET-031 · Bandwidth budget
**Requirement.** Each player uses on average ≤ 15 KB/s downstream and ≤ 8 KB/s upstream, and peaks at ≤ 30 KB/s downstream over any 1-second window. This holds in a full room with 16 humans, 64 NPCs, 24 vehicles and heavy destruction.
**Acceptance.**
- [perf] `pnpm net:soak` with the full-room scenario over 30 minutes reports mean down ≤ 15 KB/s, max 1-s down ≤ 30 KB/s and mean up ≤ 8 KB/s per client.
**Priority** P0 · **Depends on** V-NET-032, V-NET-033

#### V-NET-032 · Snapshot encoding
**Requirement.** Snapshots are binary and quantised, and each is delta-encoded against the last acknowledged baseline. Each player costs ≤ 13 B, the player's own state ≤ 144 B, and a vehicle or NPC ≤ 16 B. A snapshot carries at most 64 events. The p99 snapshot size in a full room is ≤ 1,400 B.
**Acceptance.**
- [cpu] Codec round-trip tests cover every entity type. A 10-minute full-room trace reports p99 snapshot size ≤ 1,400 B and per-entity sizes within the listed limits.
**Priority** P0 · **Depends on** V-NET-014

#### V-NET-033 · Relevance filtering
**Requirement.** Each client receives full-rate updates only for entities that are relevant to it: within 250 m, potentially visible, audible (see V-NET-055), or a teammate. Teammates outside that set update at 5 Hz, position only, for the minimap. Other far entities are omitted. Destruction and weather events always reach everyone.
**Acceptance.**
- [cpu] A server test places entities at 50 m, 300 m and 900 m and checks that they arrive at 30 Hz, 5 Hz (teammate) or not at all (enemy), and that a destruction event 900 m away still arrives.
**Priority** P0 · **Depends on** V-NET-032

#### V-NET-034 · Redundant input commands
**Requirement.** Every input frame repeats the last n unacknowledged commands (1 ≤ n ≤ 8), and costs 6 + 12n bytes. A command lost in a stall is therefore recovered from the next frame.
**Acceptance.**
- [cpu] A codec test confirms frame sizes of 18 B (n = 1) and 102 B (n = 8). A simulated 5% loss trace loses zero commands at the server.
**Priority** P0 · **Depends on** V-NET-021

#### V-NET-035 · Join payload and world cache
**Requirement.** The join state is ≤ 64 KB compressed. It covers all room entities, destruction bitset, weather, scores and avatar references. The collision bake (≤ 12 MB gzip) is fetched once, then cached by world id in the browser cache or IndexedDB. A second visit downloads 0 bytes of it.
**Acceptance.**
- [cpu] The join-state size in a full room with 500 broken pieces is ≤ 64 KB.
- [gpu] A second page load against the same world id shows no network request for `collision.bin.gz` in DevTools.
**Priority** P0 · **Depends on** V-NET-018

#### V-NET-036 · Avatar delivery online
**Requirement.** Each player picks one of two faces built in the browser from their 2–3 selfies (see §11): the 3D selfie head, or the cartoon (stylised) version generated from the same face. Only the chosen face is synced online, as a compressed texture plus shape parameters of ≤ 150 KB tagged `selfie` or `cartoon`. Other clients fetch it lazily from the server and cache it by content hash; until it arrives they show the player's chosen preset head. Raw selfie photos never leave the player's device. No age question or age gate exists anywhere in the game; moderation and reporting still apply (see V-NET-059 and V-NET-061).
**Acceptance.**
- [cpu] `pnpm avatar:check` confirms that every uploaded avatar payload is ≤ 150 KB, carries a `selfie` or `cartoon` style tag and contains no image larger than the head texture limit. A protocol audit confirms no endpoint accepts raw photos.
- [cpu] A protocol and DOM audit finds no age, birth-date or age-confirmation field in the join flow, the avatar flow, settings or any message type.
**Priority** P1 · **Depends on** V-NET-014

### 12.5 Reconnect, restarts and errors

Wi-Fi blips, laptop lids and server deploys do not cost a player the match. The game reconnects quietly and puts the player back in the same seat with the same score. When something does go wrong, a card explains it in plain words and offers one obvious action.

#### V-NET-037 · Drop recovery
**Requirement.** On an unexpected disconnect the client retries 10 times, starting 500 ms apart and doubling up to 5 s apart. The server holds the seat for 30 s. A resume token stored in localStorage restores the same seat, team, score, kills, deaths and loadout. A keepalive every 15 s keeps idle connections open.
**Acceptance.**
- [cpu] `pnpm net:checks drop` cuts a client's socket for 10 s, then checks that it rejoins the same seat with an unchanged score. When the cut lasts 35 s, the client rejoins as a new player.
**Priority** P0 · **Depends on** V-NET-007

#### V-NET-038 · Reload keeps the seat
**Requirement.** A player who reloads or closes and reopens the tab within 30 s returns to the same seat with an unchanged score. Opening the game in a second tab takes over the seat cleanly: the first tab shows "Playing in another tab".
**Acceptance.**
- [cpu] `pnpm net:checks takeover` covers both cases. Reload within 30 s resumes the seat, and a second tab ends the first with the takeover card.
**Priority** P0 · **Depends on** V-NET-037

#### V-NET-039 · Server restarts and crash recovery
**Requirement.** A planned restart drains the server:
- every client receives close code 1012 and shows "Server restarting · Attempt n of 26"
- the server saves room codes, settings, teams, names, scores and timers
- after the restart it restores them, and seats are held 60 s

Clients are back in their rooms within 90 s. After a crash, the server restores from a checkpoint written every 10 s, so scores are at most 10 s old.
**Acceptance.**
- [cpu] `pnpm net:restart` with 4 rooms checks that all rooms, codes and scores are restored and every client rejoins within 90 s. A kill -9 test restores scores from a checkpoint ≤ 10 s old.
**Priority** P0 · **Depends on** V-NET-037

#### V-NET-040 · Away and idle players
**Requirement.** A connection that sends no traffic for 120 s, or a player who gives no input for 120 s during a match, is removed with the "Removed for inactivity" card (code 4006), which offers a Rejoin button. Warm-up and scoreboard time does not count towards the idle timer.
**Acceptance.**
- [cpu] A server fast-clock test checks that a client with no input for 120 s of match time gets code 4006, while a client idle only during warm-up and scoreboard does not.
**Priority** P1 · **Depends on** V-NET-011

#### V-NET-041 · Close codes map to cards
**Requirement.** Every close code (1000, 1002, 1009, 1011, 1012 and 4000–4008, plus any later code) maps to a card. Each card has a title, a one-sentence reason and one to three actions, chosen from Quick Play, Rejoin, Try again, Reload (at most once a minute) and Back to title. Players never see a raw code without a card.
**Acceptance.**
- [cpu] A unit test iterates over every close code defined in `packages/shared/src/net` and checks that `status-ui.js` has a card with a non-empty title, reason and at least one action for each.
**Priority** P0 · **Depends on** none

### 12.6 Networked world state

Everything that makes the campus feel alive behaves the same for all 16 players: a campus bus rolling down State Street in Free Roam, the window someone shot out in Armstrong Hall in a Sandbox fight, the snow starting to fall, the hostile squad rounding the Engineering Fountain.

#### V-NET-042 · Vehicles online
**Requirement.** The server simulates vehicles (see §10 vehicles), with up to 24 active per room. Each drives with the shared vehicle rules. The driver predicts their own vehicle the way they predict their own movement. Passengers and onlookers interpolate it. Entering, exiting, seat changes and vehicle damage are server events that apply within RTT + 1 tick.
**Acceptance.**
- [cpu] A golden trace of a driver at 150 ms RTT doing a 60 s lap round the Engineering Mall shows p99 vehicle prediction error < 0.5 m. Seat-change events reach all clients in the same snapshot.
**Priority** P1 · **Depends on** V-NET-023, V-NET-024

#### V-NET-043 · Destruction online
**Requirement.** The server decides when a destructible piece breaks (see §5 destruction): walls, windows, doors, props and small structures. Each piece has a fixed id from the collision bake. A break is broadcast as an event and is part of the join-state bitset. Server and client collision change on the same tick. Debris physics is cosmetic and simulated locally on each client. Large landmarks scar and show damage states but never collapse. Everything resets at the start of each match.
**Acceptance.**
- [cpu] A sim test breaks 200 pieces, then confirms that every client's collision query results match the server's for 10,000 random rays, and that a new match restores every piece.
- [perf] Breaking 20 pieces in one tick adds ≤ 2 ms to the server tick and ≤ 3 KB to that snapshot.
**Priority** P1 · **Depends on** V-NET-018, V-NET-032

#### V-NET-044 · Weather and time of day online
**Requirement.** At the start of each match the server sets the room's weather (see §6 weather). In Live mode it uses current West Lafayette conditions and time of day from Open-Meteo, cached for 10 minutes; otherwise it uses the room's preset. Competitive public playlists can pin clear weather. The server broadcasts type, intensity, wind and time of day. All clients show the same precipitation and sky within 1 s. Any gameplay effect of weather (visibility, footing) is computed on the server.
**Acceptance.**
- [cpu] A server test with a mocked Open-Meteo response of "snow, 2 mm/h" sends the same weather state to all clients. A room override of "clear" wins over the live data.
**Priority** P1 · **Depends on** V-NET-027

#### V-NET-045 · NPCs online
**Requirement.** In online rooms NPCs (see §9 NPCs) are server entities, up to 64 per room. They are filtered by relevance like players and hit-tested with the same lag compensation. Which NPCs exist depends on the mode. Free Roam rooms have civilians (students, staff, vendors), civilian traffic with NPC drivers and unharmable quest givers. Combat modes (FFA, TDM, Search & Destroy, Battle Royale, Last Stand and Sandbox) have no civilians and no civilian traffic, only combat NPCs: bots, the force of the fictional private military company, Campus Defence where §9 places it, and unharmable quest givers. NPC behaviour runs from the shared sim, so a patrol route is identical for all players.
**Acceptance.**
- [cpu] A server test with 64 NPCs stays inside the full-room tick budget, and two clients see the same NPC within 0.1 m after interpolation.
- [cpu] A server test starts a room in each of the seven modes and confirms civilian and civilian-vehicle entities spawn only in Free Roam, and that quest givers take 0 damage.
**Priority** P1 · **Depends on** V-NET-020, V-NET-033

#### V-NET-046 · Doors, pickups and interactables
**Requirement.** Doors, dining-hall food boosts, ammo and weapon pickups, and other interactables (see §7 and §4) are server state. Interacting with one shows the predicted animation immediately and takes effect within RTT + 1 tick. Two players grabbing the same pickup in the same tick resolve to exactly one winner.
**Acceptance.**
- [cpu] A protocol test with two clients interacting with one pickup on the same tick awards it to exactly one player, and both clients agree on the result.
**Priority** P1 · **Depends on** V-NET-014

#### V-NET-047 · Full weapon roster online
**Requirement.** Every weapon and melee item in single-player (see §7 weapons) is available online, including the hammer/melee, with the same damage, fire rate, recoil and reload as single-player. Grenades and other projectiles are simulated on the server. The throw or launch is predicted on the client.
**Acceptance.**
- [cpu] For every weapon in the tuning table, a test fires a scripted burst in both single-player and online sims and checks that damage and fire-rate results are identical.
**Priority** P1 · **Depends on** V-NET-016, V-NET-025

#### V-NET-048 · Fast travel online
**Requirement.** Online, fast travel works only in Free Roam and Sandbox (see §8). The server validates it, with a 5 s cooldown and a 1 s channel; in Sandbox, taking damage cancels the channel (Free Roam has no weapons and no damage). In every other mode the T menu shows "Fast travel is unavailable in this mode".
**Acceptance.**
- [cpu] A server test confirms a fast-travel request succeeds in a Free Roam room, fails during cooldown, is cancelled by damage in a Sandbox room, and is refused in TDM with the right reason.
**Priority** P2 · **Depends on** V-NET-014

### 12.7 Fairness and anti-cheat

FolkTown runs in a browser, so every client can be inspected. Fairness therefore comes from the server only telling players what they could know, and only accepting what they could do. Cheaters gain little, and suspicious play is flagged for review.

#### V-NET-049 · Visibility culling against wallhacks
**Requirement.** The server leaves an enemy out of a client's snapshot unless that enemy is:
- potentially visible, judged by line-of-sight tests against the collision bake
- within the audible radius of its own footsteps or gunfire (see V-NET-055)
- revealed by a game rule

An enemy that comes into view appears in time for interpolation, without popping in.
**Acceptance.**
- [cpu] A server test puts an enemy behind Hovde Hall relative to the client and confirms it is absent from that client's snapshots, and that it appears ≥ 100 ms before it is visible when it steps out.
- [perf] Visibility tests for 16 players cost ≤ 0.3 ms per tick.
**Priority** P1 · **Depends on** V-NET-033

#### V-NET-050 · Action validation
**Requirement.** The server enforces fire rate, magazine and reserve ammo, reload and weapon-switch times, weapon range, melee reach, interaction distance and vehicle entry distance. It drops any command that breaks a limit, counts it per player, and never applies it.
**Acceptance.**
- [cpu] `pnpm net:abuse` cases cover firing beyond the fire rate, firing with an empty magazine, an instant reload and interacting from 50 m. Each is rejected and counted.
**Priority** P0 · **Depends on** V-NET-014

#### V-NET-051 · Lag-switch limits
**Requirement.** Commands older than the 350 ms rewind cap are discarded. A client whose commands arrive in a burst after a gap of more than 1 s has the shots in that burst tested against current positions, not rewound ones.
**Acceptance.**
- [cpu] A test that holds a client's commands for 1.5 s and releases them gets no rewound hits from the released shots.
**Priority** P1 · **Depends on** V-NET-025

#### V-NET-052 · Rate limits
**Requirement.** Every socket has token-bucket limits on frames and bytes, and flooding closes it with code 4007. One IP may hold up to 32 sockets and make up to 10 join attempts per 10 s. Per-message limits apply to chat, reports and avatar uploads.
**Acceptance.**
- [cpu] `pnpm net:abuse` floods a socket at 10× the frame limit and receives 4007. The 33rd socket from one IP is refused, and the 11th join in 10 s is refused.
**Priority** P0 · **Depends on** none

#### V-NET-053 · Aim and behaviour anomaly flags
**Requirement.** For each player, the server records headshot ratio, reaction time to newly visible targets, flick angle per tick and invalid-command counts. When a player passes the review thresholds, it flags them in the operator log and in `/metrics`. A flag never bans anyone automatically.
**Acceptance.**
- [cpu] A test with a scripted aimbot client (instant 180° snaps and 90% headshots) raises a flag within 60 s. A Brutal bot-level human recording raises none.
**Priority** P2 · **Depends on** V-NET-050

#### V-NET-054 · Malformed-input robustness
**Requirement.** No frame from a client can crash or stall the server. A malformed frame closes only the sending socket, with 1002 or 1009, and the other players in the room see no hitch.
**Acceptance.**
- [cpu] `pnpm net:abuse` passes all ≥ 30 cases. A fuzz run of 100,000 random frames leaves the server running with tick p99 ≤ 4 ms.
**Priority** P0 · **Depends on** V-NET-052

#### V-NET-055 · Audible range consistency
**Requirement.** The radii at which the server reveals an enemy for sound equal the client's audible ranges for that sound (see V-AUD-013 and V-AUD-007). No player can hear what the server has not sent, and the server sends no position that cannot be seen or heard.
**Acceptance.**
- [cpu] A data test confirms that the server's reveal radii table and the client's audio range table come from the same shared constants module.
**Priority** P1 · **Depends on** V-NET-049

### 12.8 Moderation and safety

Strangers share rooms, so FolkTown keeps play friendly without accounts. Names and chat are filtered. Any player can mute or report anyone. Hosts and the other players can remove a troublemaker, and operators can ban repeat offenders.

#### V-NET-056 · Word filter
**Requirement.** Names, room chat and quick-chat custom text pass a word filter. Before matching, the filter normalises leetspeak, repeated letters and look-alike Unicode. A name the filter blocks is replaced by "Student NN". The filter list lives in the repo and both server and client use it.
**Acceptance.**
- [cpu] A filter test suite of ≥ 200 blocked variants (for example with digits, spaces or Cyrillic look-alikes) and ≥ 200 clean campus words ("Hillenbrand", "Scunthorpe", "Cary") gives 0 misses and 0 false blocks.
**Priority** P0 · **Depends on** V-NET-013

#### V-NET-057 · Text chat, quick chat and pings only
**Requirement.** Players talk through text chat, quick chat and pings only; FolkTown has no voice chat of any kind. Team and all chat are limited to 120 characters per message and one message per second, filtered and shown for 8 s. The quick-chat wheel offers "Enemy here", "Need help", "On my way", "Thanks" and "Nice shot", and map pings follow V-UI-036. Settings can turn chat off entirely. The game never asks for microphone access.
**Acceptance.**
- [cpu] A protocol test confirms over-length, over-rate and filtered messages are rejected or masked, and that team chat never reaches the other team.
- [cpu] A build audit finds no voice or audio message type in `protocol.ts`, no `RTCPeerConnection`, and no `getUserMedia` call that requests audio.
**Priority** P1 · **Depends on** V-NET-056

#### V-NET-058 · Mute and block
**Requirement.** From the scoreboard any player can mute another player's chat and pings, or hide their selfie or cartoon head so a preset shows instead. The setting persists on that device for 30 days, keyed by the other player's device token.
**Acceptance.**
- [cpu] A client test mutes a player and confirms their chat is not rendered and their avatar falls back to a preset, and that the mute survives a reconnect.
**Priority** P1 · **Depends on** V-NET-057

#### V-NET-059 · Reporting
**Requirement.** The scoreboard has a Report action for each player, with the reasons Cheating, Offensive name, Offensive avatar and Abusive chat. Each report is stored on the server for 30 days, together with the reported player's name, device token, recent chat and the last 60 s of match events. One reporter can file at most 5 reports per match.
**Acceptance.**
- [cpu] A protocol test files a report and checks that the stored record contains the listed fields and that the 6th report in one match is refused.
**Priority** P1 · **Depends on** V-NET-014

#### V-NET-060 · Kick, vote-kick and bans
**Requirement.** The host of a private room can kick anyone. In public rooms, a vote-kick passes when at least 60% of humans agree, with a minimum of 3 votes. A kicked player cannot rejoin that room until the next match. Operators can ban a device token and IP for 1, 7 or 30 days, and a banned player sees "You are temporarily banned" with the end date.
**Acceptance.**
- [cpu] A server test with 5 humans checks that 2 yes votes fail and 3 pass. The kicked player is refused a rejoin until the next match, and a banned token is refused with the ban card.
**Priority** P1 · **Depends on** V-NET-012, V-NET-059

#### V-NET-061 · Avatar safety
**Requirement.** The setting "Show other players' faces" offers All, Room friends (people who joined by your invite) and None. A player whose avatar is reported by 3 or more people in a room shows a preset head to everyone in that room. Cartoon heads follow the same rules as selfie heads. Avatars of named real Purdue figures are not offered as presets (see §11).
**Acceptance.**
- [cpu] A client test confirms each setting value controls which heads load. A server test confirms that 3 avatar reports in one room switch that player to a preset for everyone.
**Priority** P1 · **Depends on** V-NET-036, V-NET-059

#### V-NET-062 · Privacy without accounts
**Requirement.** FolkTown needs no account, email or login. The server stores only display names, an anonymous device token, avatar payloads, reports and IPs for rate limiting and bans. Logs older than 30 days are deleted. No age or birth date is asked for or stored. Selfie photos stay on the device (see V-NET-036). A privacy note on the title screen explains this in ≤ 120 words.
**Acceptance.**
- [cpu] A data audit of the server's persisted files and log schema finds no field outside the listed set, and finds a retention job that deletes entries older than 30 days.
**Priority** P1 · **Depends on** none

### 12.9 Capacity, hosting and observability

One game server on DanBot holds several rooms at once and reports its health at all times. Players reach it through one address: free DuckDNS names until launch, then FolkTown's own domain on port 443, which an owner buys at launch. Hosting operations beyond these game-facing guarantees are in §14.

#### V-NET-063 · Endpoint reachability and the launch domain
**Requirement.** Until launch the site is folktown.vercel.app and clients connect to the live server on DanBot at `wss://folktown.duckdns.org:8624` (the dev server at `wss://folktown-dev.duckdns.org:2089`), through free DuckDNS names with free Let's Encrypt certificates that never come within 14 days of expiry. The site and the game server agree on the endpoint through one configuration value (`VITE_GAME_SERVER_URL`). At launch an owner buys FolkTown's own domain (about $10–35 a year, the only running cost after launch), with DNS on Cloudflare's free tier; the site moves to `<domain>` and the live server to `wss://play.<domain>` on port 443 with certificates that renew automatically, so the game works on networks that allow only HTTPS. DanBot gives the server no port 443 of its own, so port 443 is part of this launch domain item.
**Acceptance.**
- [cpu] A config test confirms the client's endpoint comes from the single configuration value, uses `wss://`, and accepts both the DuckDNS endpoint and a `wss://play.<domain>` endpoint on port 443.
- [cpu] A certificate check script against the live and dev endpoints reports at least 14 days to expiry.
- [human] At launch an owner confirms the domain is bought, `https://<domain>` serves the site, and a browser on a network that allows only ports 80 and 443 joins a room through `wss://play.<domain>`.
**Priority** P0 · **Depends on** none

#### V-NET-064 · Hosting on DanBot and room capacity
**Requirement.** The live server, the dev server and the test servers all run on DanBot Hosting in the owners' existing slots. There is no dedicated host, VPS or other paid hosting, the game costs $0 a month until launch, and agents never sign up for anything paid. One server process hosts at least 8 full rooms (128 humans plus bots, NPCs and vehicles) inside the bench budgets of V-NET-020, using < 400 MB of memory (< 200 MB for 4 full rooms), and the live server on DanBot holds at least 2 full rooms at once inside the DanBot limits of V-NET-020. Two room slots are always kept free for public rooms. The server accepts up to 200 connections. When it is full, new players see "All servers are full — try again in a minute".
**Acceptance.**
- [perf] `pnpm net:bench` with 8 full rooms for 60 simulated minutes on the M1 baseline meets the bench budgets of V-NET-020, keeps memory < 400 MB, and grows memory < 5% between minute 10 and minute 60.
- [perf] A 1-hour `pnpm net:soak` run by hand from the M1 baseline against the live server on DanBot with 2 full rooms meets the DanBot limits of V-NET-020 and grows server memory < 5% between minute 10 and minute 60.
- [cpu] A config test confirms the live, dev and test deploy targets are all DanBot servers and that no other hosting target exists.
- [cpu] A test confirms that, with 6 private rooms open, private-room creation is refused while public rooms can still be created.
**Priority** P0 · **Depends on** V-NET-020

#### V-NET-065 · Health and metrics
**Requirement.** `/healthz` returns 200 when the server is running. `/metrics`, protected by a token, reports room count, humans, bots, NPCs, tick avg/p99, late-tick %, bytes in/out, memory, connections, close codes by type and anomaly flags.
**Acceptance.**
- [cpu] A server test calls `/healthz` without a token (200), `/metrics` without a token (401) and `/metrics` with a token, and checks that the last returns every listed metric.
**Priority** P0 · **Depends on** none

#### V-NET-066 · Automated network test suite
**Requirement.** A single command runs these, and they must pass before any server deploy:
- `pnpm net:bench`
- `pnpm net:abuse`
- `pnpm net:checks` (lag, drop, takeover, names)
- `pnpm net:restart`
- `pnpm net:tabs 16`
- a 10-minute `pnpm net:soak`
- `golden-traces --check`
**Acceptance.**
- [cpu] The combined command exits 0 on the release build and fails when any listed sub-check fails.
**Priority** P0 · **Depends on** V-NET-017, V-NET-054

#### V-NET-067 · Client network performance
**Requirement.** In a full online room on the M1 baseline, the game holds the §2 performance targets (45 fps floor, 60 fps target). Netcode decode, prediction and interpolation together cost ≤ 0.5 ms/frame, and online play costs no more than 3 fps compared with single-player in the same place.
**Acceptance.**
- [perf] `pnpm net:perf` in a full room on the Mall reports ≥ 45 fps p5, ≥ 60 fps median and netcode ≤ 0.5 ms/frame.
**Priority** P0 · **Depends on** V-NET-029

#### V-NET-068 · Sixteen-person playtest
**Requirement.** A 16-human room on the live server on DanBot plays three back-to-back 10-minute matches: one TDM, one FFA, and one mode with vehicles and destruction. In those matches no player desyncs, no player is kicked unexpectedly, and the players themselves call the hit registration fair.
**Acceptance.**
- [human] The owner playtest finishes all three matches. At least 12 of 16 players rate hit registration "fair" or better, and no player reports rubber-banding.
- [perf] Server `/metrics` for the session shows late ticks within the DanBot limit of V-NET-020 (≤ 1.5%).
**Priority** P1 · **Depends on** V-NET-007, V-NET-064

## 13. UI, audio and accessibility

FolkTown's interface is old gold (`#cfb991`) on obsidian, set in Saira Condensed with JetBrains Mono for numbers, and styled like a Folk University student ID and campus wayfinding signs. It stays out of the way during play and is quick to read under fire. Every menu works with keyboard, mouse and gamepad. The campus sounds like West Lafayette: brick underfoot on Memorial Mall, the Engineering Fountain, buses on State Street in Free Roam and the Bell Tower marking the quarter hours. Each weapon, vehicle and falling wall is placed precisely in 3D space.

### 13.1 Boot and loading

The game opens in seconds on the FOLKTOWN wordmark, with a progress bar that measures real bytes. Before a match a loading card shows a real photograph of where the player is about to spawn. When the card lifts, the world is ready: no grey textures and no shader hitches in the first fight.

#### V-UI-001 · Boot screen
**Requirement.** The boot screen shows the FOLKTOWN wordmark, a progress bar driven by bytes actually loaded across all boot assets, the current stage label ("Opening the gates", "Laying brick", "Warming shaders") and a rotating tip every 6 s. The bar never moves backwards and never sits at 100% for more than 2 s.
**Acceptance.**
- [cpu] A DOM test that feeds synthetic progress events confirms the bar never decreases and that the stage labels change in order.
- [perf] A boot recording on the M1 baseline shows no frame where the bar shows 100% for more than 2 s before the title appears.
**Priority** P0 · **Depends on** none

#### V-UI-002 · Time to title
**Requirement.** The title screen is interactive within 5 s on a warm cache and within 20 s on a cold cache over 50 Mbit/s, on the M1 baseline. The overall download budget is in §2.
**Acceptance.**
- [perf] The median of 5 runs on the M1 baseline is ≤ 5 s warm and ≤ 20 s cold (50 Mbit/s throttle) from navigation to the first Play click being accepted.
**Priority** P0 · **Depends on** V-UI-001

#### V-UI-003 · Match loading card and prewarm
**Requirement.** Entering a match or fast-travelling shows a loading card with the destination's stand-in name from `data/names.json`, the mode, a real photograph of the area and a progress bar. The card stays up until textures within 150 m of the spawn are resident and all world shaders have compiled. As a result, no frame in the first 30 s of play takes longer than 100 ms.
**Acceptance.**
- [perf] Across 10 spawns at different hotspots on the M1 baseline, the longest frame in the first 30 s after the card lifts is ≤ 100 ms.
- [gpu] Screenshots taken 1 s after the card lifts show no placeholder or low-resolution textures within 150 m.
**Priority** P0 · **Depends on** V-UI-001

#### V-UI-004 · Unsupported device and GPU loss
**Requirement.** A browser without WebGL2 shows a card naming supported browsers (current Chrome, Edge, Safari, Firefox) and no broken canvas. A lost GPU context is restored automatically within 5 s without reloading the page. If restoring fails, a card with a Reload action appears.
**Acceptance.**
- [cpu] A DOM test with WebGL2 unavailable renders the unsupported card.
- [gpu] Forcing `WEBGL_lose_context` during play restores rendering within 5 s with the match state intact.
**Priority** P1 · **Depends on** none

### 13.2 Title screen and onboarding

The title screen is a slow live flyover of campus (the Bell Tower, Hovde Hall, the Engineering Fountain) under the current weather and time of day. A first-time player meets their Folk University student ID, makes a face from a few selfies if they want, and takes a short guided walk on the Mall before the first fight.

#### V-UI-005 · Title screen
**Requirement.** The title screen shows the FOLKTOWN wordmark over a live 3D flyover of campus, rendered at the live West Lafayette weather and time (see §6). It has the actions Play, Online, ID card, Settings, Controls and Credits, plus the player's ID card badge. Every action can be reached with Tab/arrow keys and a gamepad D-pad, with a visible focus ring. The flyover holds 60 fps on the M1 baseline.
**Acceptance.**
- [cpu] A DOM test confirms all six actions exist with accessible names and are reachable in tab order.
- [perf] The title flyover runs at a ≥ 60 fps median over 60 s on the M1 baseline.
**Priority** P0 · **Depends on** V-UI-002

#### V-UI-006 · Single-player setup
**Requirement.** Play opens single-player setup with:
- mode: FFA ("Mall Brawl"), TDM ("Gold vs Black"), Search & Destroy, Battle Royale, Last Stand, Free Roam or Sandbox (see §8)
- difficulty: Standard, Hard or Brutal
- bot count: 0, 4, 8, 16, 31, 64 or 128
- enemy type, as §8 and §9 define
- weather: Live, or a preset
- time of day: Live, or a fixed hour

Options that do not apply to the chosen mode are hidden (Free Roam has no difficulty, bot count or enemy type, and shows civilian density instead). The last choices are remembered, and Start begins loading immediately.
**Acceptance.**
- [cpu] A DOM test confirms each listed option is present, the mode list holds all seven modes including Sandbox, and the chosen values persist in localStorage across reloads.
**Priority** P0 · **Depends on** V-UI-005

#### V-UI-007 · Student ID card
**Requirement.** Each player has a Folk University student ID card. It shows the display name, a fictional major, a fictional residence hall (for example Tarkton or Wily), an ID number, the player's selfie-built head or preset avatar rendered onto the card, and lifetime stats (matches, eliminations, headshots, time on campus). The card can be edited from the title screen. It appears on the title screen, in the pause menu, on the HUD badge and on scoreboard hover. No real Purdue person's name or likeness appears on generated cards (see §11).
**Acceptance.**
- [cpu] A unit test of `src/ui/idcard.js` confirms all listed fields render, edits persist, and stats increment after a scripted match.
**Priority** P1 · **Depends on** V-UI-005

#### V-UI-008 · Avatar creation flow
**Requirement.** From the ID card, "Make my face" asks for camera permission. It then guides the player through 2–3 selfies (front, left three-quarter, right three-quarter) with on-screen framing guides, builds the 3D head and its cartoon version in the browser (see §11) and shows a turntable preview with a Selfie/Cartoon switch and Retake, Use and Choose preset actions. The flow never asks the player's age. The flow takes ≤ 60 s from permission to preview on the M1 baseline. If camera access is denied, the player goes straight to preset heads with a one-line explanation.
**Acceptance.**
- [perf] The time from the third capture to the preview is ≤ 15 s on the M1 baseline.
- [cpu] A DOM test that simulates camera denial shows the presets screen and the explanation. A DOM test of the full flow finds the Selfie/Cartoon switch and no age prompt.
**Priority** P1 · **Depends on** V-UI-007

#### V-UI-009 · First-run onboarding
**Requirement.** On a player's first visit, Play offers a skippable guided walk of about 90 s on Memorial Mall. It teaches look, move, sprint, crouch, jump, aim, shoot, reload, interact with a door, open the map (M) and fast travel (T), and each step is checked off when the player performs it. The walk runs once per device and can be replayed from Controls.
**Acceptance.**
- [cpu] A scripted input run completes all onboarding steps in order and sets the completion flag, and a second visit does not offer onboarding.
- [human] Three first-time players finish onboarding unaided in ≤ 3 minutes each.
**Priority** P1 · **Depends on** V-UI-006

#### V-UI-010 · Contextual hints
**Requirement.** The first time a player meets a vehicle, a locked door, a pickup, a destructible wall, a weather effect or a downed teammate, a hint appears near the bottom centre for 4 s (for example "Press F to drive"). Each hint shows once per device. Settings can turn all hints off.
**Acceptance.**
- [cpu] A unit test triggers each hint twice and confirms it renders only once. With hints disabled it renders none.
**Priority** P2 · **Depends on** V-UI-009

### 13.3 Settings

Settings open from the title screen or the pause menu, apply instantly where possible and are saved per device. A player can make FolkTown run well on their laptop, aim the way they like and move every action to the key they want.

#### V-UI-011 · Graphics settings
**Requirement.** Graphics settings offer the presets Low, Medium, High, Ultra and Auto. Auto picks the highest preset that holds 60 fps on the device. Individual controls are: render scale 50–100%, shadow quality, view distance, foliage density, reflections, post-processing, FPS cap (30/60/unlimited) and an FPS counter. Every option except render backend applies without a reload.
**Acceptance.**
- [cpu] A unit test confirms every preset maps to defined values for every individual control.
- [perf] On the M1 baseline, Auto picks a preset that runs at ≥ 60 fps median on the Mall over 60 s.
**Priority** P0 · **Depends on** none

#### V-UI-012 · Mouse and aim sensitivity
**Requirement.** Sensitivity runs from 0.1 to 5.0 in steps of 0.01, with a numeric field beside the slider. A separate aim-down-sights multiplier runs 0.3–1.5. There is an invert Y option. Raw (unaccelerated) pointer input is used wherever the browser supports it.
**Acceptance.**
- [cpu] A unit test confirms that equal mouse deltas produce view rotation proportional to sensitivity × ADS multiplier, and that invert Y flips pitch.
**Priority** P0 · **Depends on** none

#### V-UI-013 · Field of view
**Requirement.** Field of view is adjustable from 60° to 110° horizontal at 16:9, default 80°, and holds a constant horizontal FOV on ultrawide and narrow windows. The viewmodel keeps its own fixed FOV so weapons do not stretch.
**Acceptance.**
- [cpu] A unit test computes the camera projection for 16:9, 21:9 and 4:3 windows at 90° and confirms a constant horizontal FOV.
- [gpu] Screenshots at 60° and 110° show the M4A1 viewmodel the same size.
**Priority** P0 · **Depends on** none

#### V-UI-014 · Key remapping and controls screen
**Requirement.** Every action can be rebound to any key or mouse button: move, sprint, crouch, jump, fire, aim, reload, interact, each weapon slot, melee, grenade, map, fast travel, scoreboard, chat, quick chat, fly mode and pause. Binding a key already in use shows the conflict and offers to swap. The Controls screen and every on-screen prompt show the current bindings. "Reset to defaults" restores the original layout.
**Acceptance.**
- [cpu] A unit test rebinds every action, confirms prompts and the Controls screen show the new keys, detects a deliberate conflict, and confirms reset restores the defaults.
**Priority** P0 · **Depends on** none

#### V-UI-015 · Gamepad and touch
**Requirement.** Any Standard Gamepad API controller can play the whole game and drive every menu. It has separate look sensitivity, a dead-zone slider (0–30%) and rebindable buttons, and button prompts switch to gamepad glyphs within 1 s of gamepad input. On touch devices, on-screen sticks and buttons can move every player. Keyboard and mouse remains the primary input.
**Acceptance.**
- [cpu] A unit test with a synthetic gamepad drives the title screen to a started match, and the prompt glyphs switch to gamepad.
**Priority** P2 · **Depends on** V-UI-014

#### V-UI-016 · Audio settings
**Requirement.** Audio settings have sliders from 0 to 100 for Master, Effects, Music, Ambience, Voice and radio (NPC speech and radio; there is no voice chat), and Interface, plus Mono audio, Mute when tab is hidden, and a Dynamic range switch (Full or Night). Night compresses loud gunfire and explosions by at least 6 dB. Each slider drives its own audio bus (see V-AUD-002).
**Acceptance.**
- [cpu] A unit test sets each slider to 0 and confirms the matching bus gain is 0 while the others are unchanged. Mono sums left and right equally.
**Priority** P0 · **Depends on** none

#### V-UI-017 · HUD and crosshair settings
**Requirement.** The HUD settings are:
- crosshair: style (dot, cross, circle), size 2–14 px, opacity 20–100%, colour (6 choices including colour-blind-safe options)
- HUD scale: 75–150%
- minimap: rotating or north-up
- nameplates: on or off
- kill feed: on or off
- hints: on or off
**Acceptance.**
- [cpu] A DOM test changes each option and confirms that the HUD element's computed style or visibility changes accordingly.
**Priority** P0 · **Depends on** none

#### V-UI-018 · Settings persistence
**Requirement.** Settings are saved in versioned localStorage (`folktown.settings.vN`). When the version changes, the game migrates existing values forward rather than resetting them. "Reset all settings" restores the defaults after a confirmation.
**Acceptance.**
- [cpu] A unit test loads a `v1` settings blob into the current version and confirms every v1 value is preserved and new keys get defaults.
**Priority** P0 · **Depends on** V-UI-011, V-UI-016

### 13.4 HUD

The HUD tells a player what they need at a glance:
- health and ammo at the bottom
- a compass tape at the top
- the minimap at the top right
- the objective at the top left
- a crosshair that confirms hits

Everything else appears only when it matters. Panels sit on blurred obsidian with old-gold accents.

#### V-UI-019 · Core HUD layout
**Requirement.** During play the HUD shows:
- health (0–100), with a critical state below 30 HP
- ammo in magazine and reserve, with a low-ammo cue at 25% of the magazine
- the current weapon name
- a compass tape with bearings and objective markers
- the minimap
- an objective tracker
- the player's ID badge

All of these sit inside a 5% safe margin and scale with HUD scale.
**Acceptance.**
- [cpu] A DOM test in a scripted match confirms each element renders and updates: health drops on damage, ammo drops on fire, and the critical state applies below 30 HP.
- [gpu] Screenshots at 1280×800 and 2560×1600 show no HUD element clipped or overlapping.
**Priority** P0 · **Depends on** none

#### V-UI-020 · Connection quality indicator
**Requirement.** In online play, a small icon next to the minimap appears whenever RTT is above 250 ms, loss is above 5% or a snapshot gap exceeds 250 ms. Hovering it, or pressing F3, shows the numbers. After 6 s without data, a centred "Connection lost — reconnecting" banner with an attempt counter replaces the icon.
**Acceptance.**
- [cpu] A unit test feeds synthetic network stats and confirms the icon shows and hides exactly at the thresholds, and the banner shows after 6 s of silence.
**Priority** P0 · **Depends on** V-UI-019

#### V-UI-021 · Crosshair and hit markers
**Requirement.** The crosshair spreads with movement and recoil. Hit markers come in three shapes, each with its own sound (see V-AUD-010): normal hit, headshot and kill. In online play they appear only after the server confirms the hit.
**Acceptance.**
- [cpu] A unit test raises a body hit, a headshot and a kill and confirms three distinct marker classes and sounds.
**Priority** P0 · **Depends on** V-UI-019

#### V-UI-022 · Damage feedback
**Requirement.** Taking damage shows a red arc on screen that points towards the source and fades over 1.5 s. Below 30 HP a vignette and heartbeat appear. When Reduce flashing is on (see V-UI-043), full-screen flashes are replaced by edge-only effects.
**Acceptance.**
- [cpu] A unit test applies damage from 0°, 90° and 225° relative to the view and confirms the arc angle within ±5°.
**Priority** P0 · **Depends on** V-UI-019

#### V-UI-023 · Interaction prompts
**Requirement.** A prompt appears for anything usable within reach: doors, vehicles, pickups, dining-hall boosts, ladders, revives. It names the action and shows the current binding glyph (for example "[F] Open door"). Only the nearest usable thing gets a prompt, and the prompt disappears within 100 ms of leaving range.
**Acceptance.**
- [cpu] A unit test places a door and a pickup at different distances and confirms only the nearer prompt shows, using the current binding after a remap.
**Priority** P0 · **Depends on** V-UI-014

#### V-UI-024 · Nameplates
**Requirement.** Teammate nameplates show within 120 m, along with team colour and health bar. An opponent's nameplate shows only while the opponent is in direct line of sight and within 40 m. Nameplates never show through walls for opponents.
**Acceptance.**
- [cpu] A unit test checks nameplate visibility for a teammate at 100 m and 130 m, and for an opponent at 30 m in sight, 30 m occluded and 50 m in sight.
**Priority** P0 · **Depends on** V-UI-019

#### V-UI-025 · Vehicle HUD
**Requirement.** While in a vehicle (see §10), the HUD swaps the weapon panel for speed in mph, vehicle health, seat number and role (driver, passenger, gunner) and the exit key. Aircraft add altitude and heading.
**Acceptance.**
- [cpu] A DOM test enters each vehicle class as driver and passenger and confirms the listed fields render, with speed in mph.
**Priority** P1 · **Depends on** V-UI-019

#### V-UI-026 · Location card
**Requirement.** Entering a named place from the campus building list or a named outdoor area shows a location card for 3 s, in the form "Folktown · <place> · <live time>". Place names are the stand-ins from `data/names.json` (for example "Memorial Mall", "Slater Hill", "Rosswood Stadium"). A place shows its card at most once per 60 s.
**Acceptance.**
- [cpu] A unit test walks a scripted path across three named areas, confirms three cards with the correct stand-in names, and confirms that re-entering within 60 s shows none.
**Priority** P1 · **Depends on** V-UI-019

#### V-UI-027 · HUD performance
**Requirement.** HUD updates cost ≤ 0.3 ms per frame on the M1 baseline. The DOM is written to only when a value changes, and per-frame updates trigger no layout thrash.
**Acceptance.**
- [perf] A DevTools trace of 60 s of combat on the M1 baseline shows HUD script plus style/layout ≤ 0.3 ms/frame on average.
**Priority** P1 · **Depends on** V-UI-019

### 13.5 Kill feed, scoreboard and match flow

Every elimination flashes up in the top-right feed. Holding Tab shows exactly where everyone stands. Warm-up, the final 30 seconds, death and the end of the match each have a clear screen with honest timers that come from the match rules.

#### V-UI-028 · Kill feed
**Requirement.** The kill feed shows up to 5 entries for 5 s each, in the form "killer · weapon · victim", with tags for HEADSHOT, wallbang, vehicle or destruction kills. Names appear in team colours. Any entry involving the local player is highlighted.
**Acceptance.**
- [cpu] A unit test pushes 7 kill events and confirms that only the latest 5 show, entries expire after 5 s, and the local-player entry has the highlight class.
**Priority** P0 · **Depends on** V-UI-019

#### V-UI-029 · Scoreboard
**Requirement.** Holding Tab shows the scoreboard. Each row has the player's name, avatar thumbnail, team, kills, deaths, assists, score and ping, plus a BOT tag for bots. Rows are sorted by score, and team modes show team totals. In online play each row also has Mute and Report actions (see §12 moderation). The scoreboard opens within one frame.
**Acceptance.**
- [cpu] A DOM test with 16 players confirms all columns, sort order, team totals and the presence of Mute/Report actions online only.
**Priority** P0 · **Depends on** V-UI-019

#### V-UI-030 · Match phase banners and timers
**Requirement.** The HUD shows:
- during warm-up, a countdown
- during play, the score race and the match clock
- in the final 30 s, an alert
- after death, a respawn countdown, with an indicator while spawn protection lasts

Every duration comes from the active match rules (see §8), never from hard-coded values.
**Acceptance.**
- [cpu] A unit test runs a match with non-default rules (respawn 5 s, protection 3 s, warm-up 20 s) and confirms each banner displays those durations.
**Priority** P0 · **Depends on** V-UI-019

#### V-UI-031 · Death card
**Requirement.** On death a card shows the killer's name and ID badge, the weapon, distance in metres, the killer's remaining health and the respawn countdown. In single-player it also shows a Restart action, and in online play a Spectate killer option.
**Acceptance.**
- [cpu] A unit test kills the local player from 42 m with the M17 and confirms the card shows the killer, "M17", "42 m" and the countdown.
**Priority** P1 · **Depends on** V-UI-030

#### V-UI-032 · End-of-match debrief
**Requirement.** At match end a 10 s debrief shows:
- the winner (player or team)
- the final scoreboard
- the player's own stats (kills, deaths, accuracy, headshots, longest kill)
- an MVP card
- a countdown to the next match, plus Leave room (online) or Play again (single-player)
**Acceptance.**
- [cpu] A DOM test at the end of a scripted match confirms all listed elements with the correct values from the match log.
**Priority** P1 · **Depends on** V-UI-029

### 13.6 Minimap, big map and fast travel

The minimap is a small 3D radar of the real campus. M opens a full campus map in 3D, light or dark styles. T opens a searchable list of every hero location to jump to. The buildings are modelled exactly, and every label uses the stand-in names from `data/names.json` (Hove Hall, Wilmore Learning Center), never an official Purdue name.

#### V-UI-033 · Minimap
**Requirement.** The minimap shows a 3D view of the surrounding campus, with zoom levels of 55, 95, 160, 280 and 480 m. It shows the player, teammates, objectives, pings and vehicles, and enemies only when they are revealed by sound or a game rule, for 2 s. It can rotate with the player or stay north-up.
**Acceptance.**
- [cpu] A unit test confirms the five zoom radii and that an unrevealed enemy within range is not drawn, while a revealed one is drawn for 2 s.
**Priority** P0 · **Depends on** V-UI-019

#### V-UI-034 · Big campus map
**Requirement.** M opens a full-screen map of the whole campus, with 3D, Light and Dark styles that B cycles through. It supports pan and zoom, labels every building from the campus building list with its stand-in name from `data/names.json`, and has a search field that centres on a building. Players can place a waypoint, which then shows on the compass and minimap. The map opens in ≤ 200 ms.
**Acceptance.**
- [cpu] A data test confirms every building in `docs/campus-building-list.md` has a map label equal to its `folk` name. A DOM test confirms that searching "Hove" centres on Hove Hall (the Hovde Hall building).
- [perf] Opening the map on the M1 baseline takes ≤ 200 ms.
**Priority** P0 · **Depends on** V-UI-033

#### V-UI-035 · Fast travel menu
**Requirement.** T opens the fast travel menu, grouped into Aerial, Academic, Libraries, Residence halls, Dining, Athletics & Rec, Airport and Landmarks. It has type-to-search over the stand-in names, so "wil" finds the Wilmore Learning Center. Travel shows the loading card (see V-UI-003) and completes in ≤ 3 s on a warm cache. Where a mode forbids fast travel, the menu shows why instead of the list (see §12).
**Acceptance.**
- [cpu] A DOM test confirms all eight groups, that searching filters to matching entries, and that the online combat-mode message appears in TDM.
- [perf] Fast travel from the Mall to Ross-Ade Stadium on the M1 baseline completes in ≤ 3 s with a warm cache.
**Priority** P1 · **Depends on** V-UI-034

#### V-UI-036 · Waypoints and pings
**Requirement.** A player can ping a location or enemy in view with the ping key, or set a waypoint from the big map. Pings show for 8 s on the compass, minimap and in-world marker, with distance in metres. Online they are shared with the team, limited to 3 pings per 5 s.
**Acceptance.**
- [cpu] A unit test pings 4 times in 5 s and confirms the 4th is refused, and that a teammate receives the ping marker with the correct position.
**Priority** P1 · **Depends on** V-UI-033

#### V-UI-045 · Stand-in names in every UI string
**Requirement.** Every place, building, institution and organisation name a player reads or hears in the interface comes from `data/names.json`: map and minimap labels, location and loading cards, the fast-travel list, bot names, the ID card, subtitles, quest text and announcer lines. The university is "Folk University" and the town "Folktown". No official Purdue name or building code appears in UI or announcer text, while the buildings themselves keep their exact architecture.
**Acceptance.**
- [cpu] A string audit of the UI string tables, subtitle and announcer lines and generated labels finds no `real` name from `data/names.json` that differs from its `folk` name, and no "Purdue".
**Priority** P0 · **Depends on** V-UI-034

### 13.7 Pause, errors and credits

Esc always gives a way out. If something goes wrong (a dropped connection, an asset that failed to load, camera access denied) the player sees one plain-language card with an obvious next step, never a blank screen or a raw error.

#### V-UI-037 · Pause menu
**Requirement.** Esc opens the pause menu with Resume, Settings, Controls, ID card, Restart match (single-player), Leave room (online) and Quit to title. In single-player the pause menu stops the simulation. In online play it leaves the simulation running and says "The match continues". Leaving or restarting asks for confirmation.
**Acceptance.**
- [cpu] A unit test confirms the single-player sim tick count is frozen while paused, and the online sim keeps advancing while paused.
**Priority** P0 · **Depends on** none

#### V-UI-038 · Error cards and toasts
**Requirement.** Every failure uses one card layout: title, one-sentence cause, and one to three actions. This covers network close codes (see §12), asset load failure, GPU context loss, camera denied, storage full and unsupported browser. Minor events (player joined or left, link copied, reconnected) show as toasts: at most 3 visible at once, each for 4 s.
**Acceptance.**
- [cpu] A unit test triggers each listed failure and confirms a card with a non-empty title, cause and at least one action. Firing 5 toasts shows at most 3 at once.
**Priority** P0 · **Depends on** none

#### V-UI-039 · Credits screen
**Requirement.** Credits, reached from the title screen, lists the FolkTown team. It also credits OpenStreetMap contributors, Open-Meteo, the open-source libraries used, and the authors of downloaded models, textures, photos and sounds whose sources ask for credit (for example CC-BY gunshot recordings). It scrolls with keyboard, mouse and gamepad.
**Acceptance.**
- [cpu] A DOM test confirms the credits screen exists, contains "OpenStreetMap" and "Open-Meteo", and has at least one entry per asset category.
**Priority** P1 · **Depends on** V-UI-005

### 13.8 Accessibility minimums

A colour-blind player can tell Old Gold from Black and friend from foe. A deaf or hard-of-hearing player can read what matters. A player who is sensitive to motion can turn off shake and flashes. A player who cannot hold keys can toggle them. These are minimums the game always meets.

#### V-UI-040 · Colour independence
**Requirement.** Team, friend/foe and hit information never depends on colour alone. Old Gold players carry a chevron icon and Black players a square icon on nameplates, the scoreboard and the minimap. The colour-blind modes Protanopia, Deuteranopia and Tritanopia remap team, enemy and marker colours to palettes that the colour-blind simulation tool can tell apart.
**Acceptance.**
- [cpu] A palette test simulates each colour-blind mode and confirms every pair of team/enemy/marker colours has a CIEDE2000 difference ≥ 20.
- [cpu] A DOM test confirms team icons appear on nameplates, scoreboard rows and minimap markers.
**Priority** P0 · **Depends on** V-UI-024, V-UI-029

#### V-UI-041 · Subtitles and sound captions
**Requirement.** Subtitles for all radio lines and NPC speech (see §9) are on by default, in sizes S, M and L, with a speaker name and a background plate. Optional sound captions show the direction of key sounds: gunfire, footsteps nearby, vehicles approaching, explosions, a wall or small structure breaking and the Bell Tower chime. Example: "◀ Gunfire (close)".
**Acceptance.**
- [cpu] A unit test plays every radio line and confirms a subtitle with speaker name for each. With captions on, a gunshot 30 m to the left produces a left-pointing "Gunfire" caption.
**Priority** P0 · **Depends on** none

#### V-UI-042 · Text size and contrast
**Requirement.** All UI text is ≥ 14 px at 100% UI scale, and UI scale runs 75–150%. Text and essential icons have contrast ≥ 4.5:1 against their background panel, and large text ≥ 3:1.
**Acceptance.**
- [cpu] An automated contrast audit (axe-core) of the title screen, settings, pause menu, HUD, scoreboard and every error card reports zero contrast violations and no text smaller than 14 px at 100%.
**Priority** P0 · **Depends on** V-UI-017

#### V-UI-043 · Motion and flashing
**Requirement.** The game honours `prefers-reduced-motion` and offers:
- a camera-shake slider, 0–100%
- a head-bob toggle
- a "Reduce flashing" toggle, which limits full-screen luminance changes to under 3 per second and replaces muzzle-flash and explosion whiteouts with dimmer effects
- a viewmodel-sway toggle
**Acceptance.**
- [cpu] A unit test with shake at 0% confirms camera transform offsets are zero during an explosion. With Reduce flashing on, a recorded luminance trace of a grenade blast shows < 3 flashes per second.
**Priority** P0 · **Depends on** none

#### V-UI-044 · Input accessibility and menu navigation
**Requirement.** Aim, crouch, sprint and lean each offer a hold or toggle setting. Every menu and card works with keyboard only (Tab, arrows, Enter, Esc) and with a gamepad, and shows a visible focus ring. Every interactive element has an accessible name for screen readers. No timed input in menus is shorter than 10 s.
**Acceptance.**
- [cpu] An axe-core audit of all menus reports zero missing-label or focus violations, and a keyboard-only script completes title → settings → back → start match.
- [cpu] A unit test with toggle aim confirms one press enters ADS and a second press exits.
**Priority** P0 · **Depends on** V-UI-014

### 13.9 Sound sources and mix

FolkTown sounds like a real place: recorded weapons, brick and grass underfoot, birds on the Mall, traffic on State Street. A careful mix keeps the shot that matters audible over everything else. Real recordings come first. Sound is generated in code only where no recording can be found.

#### V-AUD-001 · Recorded sound first, campus not harbour
**Requirement.** Weapons, footsteps, ambience, vehicles, bells, weather and destruction use real recorded samples downloaded from free sources. Procedural synthesis is used only for sounds with no available recording. No harbour sound plays anywhere on campus: no sea loop, foghorn, gulls, halyards or container bangs.
**Acceptance.**
- [cpu] A data test of the audio manifest confirms every listed category has sample files, and that no asset or code path named `sea`, `foghorn`, `gull`, `halyard` or `container` exists in the shipped build.
**Priority** P0 · **Depends on** none

#### V-AUD-002 · Buses and loudness
**Requirement.** All sound routes through the buses Effects (gun, near, tail, world), Ambience, Music, Voice and radio, and Interface, then a master compressor and a limiter. A 2-minute capture of a busy TDM match measures −16 ± 2 LUFS integrated with true peak ≤ −1 dBTP and no clipped samples.
**Acceptance.**
- [cpu] An offline render of a recorded match through the audio graph (OfflineAudioContext) measures −16 ± 2 LUFS, true peak ≤ −1 dBTP and 0 samples at full scale.
**Priority** P0 · **Depends on** V-AUD-001

#### V-AUD-003 · Voice limits, priority and ducking
**Requirement.** At most 48 voices play at once. Priority runs, from highest: the player's own weapon, then hits on the player, then nearby enemy gunfire and footsteps, then vehicles, then destruction, then ambience. The quietest low-priority voices are stolen first. During combat (gunfire within 50 m in the last 3 s), Ambience ducks by 4 dB and Music by 3 dB. Both recover over 2 s.
**Acceptance.**
- [cpu] A unit test starts 80 sounds and confirms ≤ 48 active, with the player's own gunshot and the nearest enemy footsteps kept. A combat trigger lowers the Ambience bus by 4 ± 0.5 dB.
**Priority** P1 · **Depends on** V-AUD-002

#### V-AUD-004 · Spatial audio
**Requirement.** Every world sound is positioned with HRTF panning and a distance curve for its category. Vehicles and aircraft apply Doppler shift. A sound's direction can be told apart from its mirror image (front versus back) by its filtering.
**Acceptance.**
- [cpu] A unit test confirms every world sound source is created with an HRTF panner node and a category-specific distance model.
- [human] Blindfolded, an owner names the direction of a gunshot at 8 compass points with ≥ 6/8 correct.
**Priority** P0 · **Depends on** V-AUD-002

#### V-AUD-005 · Occlusion
**Requirement.** A sound with a building between it and the listener is low-passed (cut-off ≤ 2 kHz) and lowered by 6–12 dB, depending on how thick the occluder is. Occlusion is measured with rays against the collision bake, at most 32 rays per frame, and costs ≤ 0.5 ms/frame.
**Acceptance.**
- [cpu] A unit test places a gunshot behind Hovde Hall and confirms filter cut-off ≤ 2 kHz and ≥ 6 dB attenuation compared with the same source in the open.
- [perf] Occlusion costs ≤ 0.5 ms/frame during a 16-player fight on the M1 baseline.
**Priority** P1 · **Depends on** V-AUD-004

#### V-AUD-006 · Interior and outdoor acoustics
**Requirement.** Reverb comes from an impulse-response set: open quad, street canyon, lobby, hallway, classroom, stairwell, gymnasium/arena (Mackey Arena, the Córdova Recreational Sports Center), tunnel and parking garage. The reverb blends over 0.5 s as the player moves between spaces. Weapon tails switch between indoor and outdoor variants.
**Acceptance.**
- [cpu] A data test confirms every listed space type has an IR file and every interior volume in the map data names a space type.
- [human] Firing the M4A1 in a stairwell and then on the Mall sounds clearly different to the owners.
**Priority** P1 · **Depends on** V-AUD-002

### 13.10 Weapons and combat sound

Every gun has its own voice. Up close it cracks, and across campus it is a distant thump that echoes off brick. A rifle shot tells a player roughly how far away it was, and whether it came from inside or out. Hits, kills and near misses are unmistakable.

#### V-AUD-007 · Weapon shots by weapon and distance
**Requirement.** Every weapon in §7 (including the M4A1 and M17) has its own recorded close shot, mid layer and distant layer, plus indoor and outdoor tails, with at least 4 variations per layer. Rifles are audible to 600 m and pistols to 300 m, crossfading to the distant layer beyond 150 m. These audible ranges are the shared constants that the server also uses (see §12 fairness).
**Acceptance.**
- [cpu] A data test confirms every weapon in the tuning table has all layers with ≥ 4 variations, and that audible ranges come from the shared constants module.
- [human] The owners can tell the M4A1 from the M17 by ear at 100 m.
**Priority** P0 · **Depends on** V-AUD-004

#### V-AUD-008 · Weapon handling sounds
**Requirement.** Each weapon has its own sounds for each reload stage (mag out, mag in, bolt or slide), for dry fire, equip and holster, aim-in and aim-out, and melee swing and hit. Ejected shells sound different landing on concrete, brick, grass, wood and metal.
**Acceptance.**
- [cpu] A data test confirms every weapon has each handling event, and that shell-impact sounds exist for the five listed surfaces.
**Priority** P1 · **Depends on** V-AUD-007

#### V-AUD-009 · Bullet flyby and impacts
**Requirement.** Supersonic rounds passing within 3 m of the listener crack, and subsonic rounds whiz. Ricochets play on hard surfaces. Impact sounds exist for concrete, brick, asphalt, metal, wood, glass, water, dirt, grass, foliage and bodies.
**Acceptance.**
- [cpu] A unit test fires past the listener at 2 m and 5 m and confirms a flyby only at 2 m. A data test confirms impact sets for every listed surface.
**Priority** P1 · **Depends on** V-AUD-007

#### V-AUD-010 · Combat feedback sounds
**Requirement.** Each of these has a distinct short sound:
- a hit marker
- a headshot
- a kill confirm
- taking damage
- armour break, where §7 defines armour
- the low-health heartbeat below 30 HP
- ear ringing after a nearby explosion; turning shake down (see V-UI-043) also shortens this, from 4 s to 1 s

All of them play on the Effects bus.
**Acceptance.**
- [cpu] A unit test raises each event and confirms the distinct sound id. The ear-ring duration is 4 s by default and ≤ 1 s with shake set to 0%.
**Priority** P0 · **Depends on** V-AUD-002

#### V-AUD-011 · Destruction sounds
**Requirement.** Breaking pieces (see §5 destruction) sound like their material: glass shatter, masonry and brick crumble, wood splinter, metal tear and drywall burst. Loudness and low end scale with chunk mass, and debris settles audibly for 1–3 s afterwards. A landmark taking damage adds a deep structural groan audible to 300 m.
**Acceptance.**
- [cpu] A data test confirms a sound set for every destructible material, and a unit test confirms that a larger chunk produces a higher gain than a small one.
**Priority** P1 · **Depends on** V-AUD-004

### 13.11 Movement sound

A player can hear the ground. Brick on Memorial Mall clicks, the grass on Slayter Hill hushes, and a hallway's linoleum squeaks. An enemy's footsteps carry far enough to warn but not so far that sneaking is pointless.

#### V-AUD-012 · Footsteps by surface
**Requirement.** Footsteps match the surface under the player's feet, read from the ground material. Each surface has at least 4 variations for walk, run, crouch, jump and land. The surfaces are:
- concrete
- brick pavers
- asphalt
- grass
- dirt or mulch
- gravel
- wood
- metal grating or stairs
- tile or linoleum
- carpet
- shallow water
- snow
- leaves (in autumn)

No surface falls back to concrete.
**Acceptance.**
- [cpu] A data test confirms every listed surface has a complete footstep set, and that every ground material in the map data maps to one of them with no default fallback.
- [human] Walking from the brick of Memorial Mall onto the grass beside it is clearly audible.
**Priority** P0 · **Depends on** V-AUD-001

#### V-AUD-013 · Remote footstep ranges
**Requirement.** Another player's footsteps are audible at 30 m when sprinting, 15 m when walking and 5 m when crouched, and are silent when stationary. Snow and grass reduce these ranges by 20%. The ranges are the shared constants the server uses to reveal players (see §12 fairness).
**Acceptance.**
- [cpu] A unit test confirms audibility at each range boundary ±1 m for each gait and the 20% reduction on snow and grass, read from the shared constants module.
**Priority** P0 · **Depends on** V-AUD-012

#### V-AUD-014 · Movement foley and doors
**Requirement.** Jumping, landing (scaled with fall height), brushing through foliage, wading, climbing ladders, clothing rustle while sprinting, and equipment rattle all have sounds. Doors open and close with sounds matched to their type: glass entrance, wooden classroom, metal fire door, revolving door.
**Acceptance.**
- [cpu] A data test confirms every listed foley event and door type has a sound set. A unit test confirms land gain increases with fall height.
**Priority** P1 · **Depends on** V-AUD-012

### 13.12 Campus and world sound

In Free Roam, campus is alive:
- students chatter across Memorial Mall
- the Engineering Fountain splashes
- campus bus air brakes hiss on State Street
- small planes run up at Purdue Airport
- every quarter hour the Bell Tower chimes across campus

In the combat modes the same campus is empty of civilians: no chatter and no traffic, only wind, birds, fountains, distant aircraft and the bells. Rain drums on the roofs and snow muffles everything.

#### V-AUD-015 · Campus ambience zones
**Requirement.** Each zone has its own ambience bed, with day and night variants, crossfaded over 3 s at zone edges:
- Memorial Mall and the academic quads: student chatter, birds
- the Engineering Fountain and Loeb Fountain: running water
- State Street, Northwestern Avenue, Third Street and US-231: traffic and buses
- wooded areas and Slayter Hill: birds by day, crickets and cicadas on summer nights
- residence halls: distant music, doors
- the athletics district (Ross-Ade Stadium, Mackey Arena): open-air echo
- Purdue Airport: aircraft engines, wind
- interiors: HVAC hum

Layers made by civilians and civilian traffic (chatter, vendor calls, traffic, buses, residence-hall music and doors) play only in Free Roam, where they scale with the civilian density control. In combat modes each zone plays only its unpeopled layers (wind, birds and insects, water, aircraft, HVAC, open-air echo). Ambience also reacts to season and time of day.
**Acceptance.**
- [cpu] A data test confirms each listed zone has day and night beds and that every point of the map resolves to exactly one zone.
- [cpu] A unit test loads the Mall in TDM and in Free Roam and confirms the civilian layers are active only in Free Roam, with gain rising with civilian density.
- [human] A blindfolded owner can identify the Mall, State Street and the airport by ambience alone in Free Roam.
**Priority** P1 · **Depends on** V-AUD-001

#### V-AUD-016 · Bell Tower chimes
**Requirement.** The Bell Tower plays the Westminster quarter chimes every 15 minutes and strikes the hour count on the hour, following the shared game clock. That is its whole repertoire: no "Hail Purdue" and no other real school song plays on the bells or anywhere else in the game. In online play every player hears it within 100 ms of the others. The chime is recorded from real bells, is audible across the whole campus with distance falloff and occlusion, and is the loudest ambient sound within 200 m of the tower.
**Acceptance.**
- [cpu] A unit test advances the game clock to 15:00, 15:15 and 15:45 and confirms the correct chime sequences, with 3 strikes at 15:00.
- [cpu] A unit test confirms the chime is audible at 1,500 m and is not muted by distance anywhere on the map.
- [cpu] A data test confirms the bell sequence table holds only the four Westminster quarter phrases and the hour strike.
**Priority** P1 · **Depends on** V-AUD-004

#### V-AUD-017 · Weather sound
**Requirement.** Weather audio (see §6) follows the active weather state:
- rain in three intensities, with its sound depending on what it lands on (on roofs and windows when indoors, on car roofs when inside vehicles)
- wind gusts that track wind speed
- thunder delayed by the distance to the lightning at 343 m/s
- snow, which quietens the ambience and drops its high frequencies by ≥ 6 dB above 4 kHz

Rain loudness follows rain intensity, not match state.
**Acceptance.**
- [cpu] A unit test sets each weather state and confirms the rain gain follows intensity, thunder delay equals distance/343 s ±50 ms, and snow applies the high-frequency cut.
**Priority** P1 · **Depends on** V-AUD-015

#### V-AUD-018 · Vehicle sound
**Requirement.** Each vehicle class in §10 has a recorded engine with layers that blend by RPM and load, plus gear changes, a horn, tyre noise per surface (asphalt, brick, grass, gravel), skids, collisions graded by impact speed and door sounds. The campus bus adds air brakes and a kneeling hiss. Aircraft at Purdue Airport have prop or jet engines audible to 2 km, with Doppler.
**Acceptance.**
- [cpu] A data test confirms every vehicle class has the listed layers, and a unit test confirms that RPM changes the engine blend weights.
- [human] The owners can tell a car, the campus bus and a plane apart by ear at 100 m.
**Priority** P1 · **Depends on** V-AUD-004

#### V-AUD-019 · NPC voices and radio
**Requirement.** NPCs (see §9) speak in recorded or text-to-speech barks. In Free Roam, civilians greet, chat and call out as vendors, and quest givers brief quests. In combat modes, the fictional private military company's force and Campus Defence bark callouts, and quest givers brief Sandbox quests. Civilians never scream, flee or react to gunfire, because civilians and weapons never share a mode. Every voice is an unnamed fictional character. Radio comms play on the Voice and radio bus with a band-limited radio filter. Every line is subtitled (see V-UI-041), and no more than 2 lines play at once.
**Acceptance.**
- [cpu] A data test confirms every voice line has subtitle text, no line names a real person or a real university, and no civilian line is tagged for a combat mode. A unit test triggering 4 lines at once plays ≤ 2.
**Priority** P1 · **Depends on** V-AUD-002

### 13.13 Music and interface sound

Music swells as fights heat up and drops away when they end. The title screen has its own theme. Interface sounds are quiet and quick.

#### V-AUD-020 · Adaptive music
**Requirement.** In-match music adapts using the layers drone, strings, pulse, ticks, drums, brass and lift. The layers stack as combat intensity rises and fall away over 8 s after it ends. Stingers mark match start, the last 30 s, a team lead change and victory or defeat. The title screen has its own theme. Music is free to use, never copyrighted commercial music and never a real school song (no "Hail Purdue", no fight song), and can be set to 0 without affecting other buses.
**Acceptance.**
- [cpu] A unit test drives intensity from 0 to 1 and confirms layers enter in order, and that all layers except drone fade within 8 s of intensity returning to 0.
- [cpu] A data test confirms no track in the audio manifest has a real school song as its title or source.
**Priority** P1 · **Depends on** V-AUD-002

#### V-AUD-021 · Interface sound
**Requirement.** Hover, click, confirm, back, error, toast, scoreboard open and map open each have a short interface sound (≤ 250 ms). They play on the Interface bus, at least 10 dB quieter than a nearby gunshot.
**Acceptance.**
- [cpu] A data test confirms every listed interface event has a sound ≤ 250 ms long, and the level comparison with the M4A1 close shot is ≥ 10 dB.
**Priority** P2 · **Depends on** V-AUD-002

#### V-AUD-022 · Audio start and focus
**Requirement.** The audio context starts on the first user gesture, and nothing plays before it. When the tab is hidden and "Mute when tab is hidden" is on, audio fades out over 200 ms and fades back in on return. A sleeping or interrupted audio context recovers automatically.
**Acceptance.**
- [cpu] A unit test confirms the context is resumed only after a gesture event, and that the visibilitychange to hidden ramps master gain to 0 within 200 ms when the option is on.
**Priority** P0 · **Depends on** V-AUD-002

#### V-AUD-023 · Audio performance
**Requirement.** Audio scheduling, voice management and occlusion together cost ≤ 1 ms/frame on the main thread. Decoded audio stays ≤ 150 MB. Ambience beds and music stream rather than decode in full. No audio dropouts occur in a 16-player fight.
**Acceptance.**
- [perf] A 10-minute full-room match on the M1 baseline shows audio main-thread time ≤ 1 ms/frame, decoded audio memory ≤ 150 MB and zero audio-glitch events in the Web Audio inspector.
**Priority** P1 · **Depends on** V-AUD-003, V-AUD-005

## 14. Hosting and operations

### 14.1 Address and hosts

Players open one short address, and the game and its servers live behind it. Until launch that address is `folktown.vercel.app`, with the game servers on DanBot behind free DuckDNS names. At launch an owner buys a domain and everything moves behind it. The servers are close enough to West Lafayette that a shot fired in the Union lands on time, and running them costs nothing.

#### V-OPS-001 · Free addresses now, own domain at launch
**Requirement.** Until launch, the site is served at `https://folktown.vercel.app` and the game servers on DanBot are reached over `wss://` at free DuckDNS names (live `folktown.duckdns.org`) on the ports DanBot assigns. At launch an owner buys a domain (about $10–35 a year); agents never buy or register it. After launch the site is at the bare domain and the game servers are at `play.<domain>` for live and `dev.<domain>` for development, with DNS on Cloudflare's free plan. The game-server addresses use port 443 where DanBot or a free proxy in front of it allows, and DanBot's assigned port otherwise. Every player-facing address uses HTTPS or WSS.
**Acceptance.**
- [cpu] a check of the production client config confirms every WebSocket and asset URL is `https://` or `wss://` on either the pre-launch addresses or the owned domain.
- [cpu] a live probe connects to the configured live game-server address and gets a valid `/healthz` reply.
- [human] at launch an owner buys the domain, points it at the site and at DanBot, and confirms that the game loads at the bare domain and joins a Room on `play.<domain>`.
**Priority** P0 · **Depends on** none

#### V-OPS-002 · Fast static delivery
**Requirement.** Static files reach players at ≥ 3 MB/s from a CDN edge near the Midwest US. Large assets (textures, meshes, collision bake) are served from free-tier object storage behind the CDN when the site host cannot hold that rate. Site hosting and storage use free plans only (see V-OPS-020) and meet their terms of use for a free non-commercial project.
**Acceptance.**
- [perf] five cold downloads of the largest texture pack from West Lafayette on a 100 Mbit/s or faster line average ≥ 3 MB/s.
- [cpu] a probe of production response headers shows a CDN cache hit on the second request for a hashed asset.
**Priority** P0 · **Depends on** V-OPS-001

#### V-OPS-003 · Every game server on DanBot
**Requirement.** The live, development and test game servers all run on DanBot, in the owners' existing donator slot, at no extra cost. Live, dev and test run as separate DanBot server instances, each with its own process and port, so a crash or deploy of dev or test never restarts live. Tick budgets are judged on DanBot as set in V-PERF-034, where occasional late Ticks are accepted but the late-Tick rate is never worse than 1.5%. No VPS or other paid host is used.
**Acceptance.**
- [perf] V-PERF-034 and V-PERF-035 pass on the live DanBot server.
- [cpu] the host inventory in `docs/operations.md` lists the live, dev and test game servers as separate DanBot server instances and lists no other game host.
**Priority** P0 · **Depends on** V-OPS-001

#### V-OPS-004 · Capacity
**Requirement.** The live DanBot server holds 8 Rooms of 16 Seats (128 players at once) and 200 open connections. When every Room is full, a new Quick Play player sees a "servers full, retrying" message and is seated within 60 s of a Seat opening. Adding a second live DanBot server instance is a documented change of at most one config line plus a deploy.
**Acceptance.**
- [cpu] `pnpm net:checks` confirms the 8×16 Room limit, the 200-connection limit and the servers-full message and retry.
- [cpu] `docs/operations.md` has a tested procedure for adding a second live DanBot server instance.
**Priority** P1 · **Depends on** V-OPS-003

#### V-OPS-005 · Low latency from campus
**Requirement.** Round-trip time from a home connection in West Lafayette to the live DanBot server is ≤ 60 ms at the median. The F3 overlay shows the measured RTT.
**Acceptance.**
- [perf] 100 pings from a West Lafayette home connection to the live server show median RTT ≤ 60 ms.
**Priority** P1 · **Depends on** V-OPS-003

#### V-OPS-006 · Test servers that look after themselves
**Requirement.** Ten test servers (t1–t10) can be claimed with `pnpm test-server up`. A claim is released automatically after 2 hours with no connected client. The test-server manifest is signed, and the client refuses to connect to a test server whose entry fails the signature check. Every test server is a DanBot server instance separate from the live instance.
**Acceptance.**
- [cpu] a unit test confirms an idle claim is released at 2 hours and an unsigned or tampered manifest entry is rejected.
- [cpu] `pnpm test-server status` lists every server's DanBot instance, and none is the live instance.
**Priority** P2 · **Depends on** V-OPS-003

### 14.2 Releases

Shipping a new version is routine. The site and live server move together, players in a match are not kicked out, and a bad release can be undone in minutes.

#### V-OPS-007 · Site and server ship together
**Requirement.** Merging to `main` deploys the site and the live game server automatically from the same commit. If the collision bake or protocol changes, the server goes live before the site. No player ever sees close code 4003 (world mismatch) during a normal release. Deploys need no hand-run commands.
**Acceptance.**
- [cpu] the CI workflow on `main` deploys server then site, and a check after deploy confirms `/healthz` world id equals the site's world id.
- [cpu] a release rehearsal with a changed bake records zero 4003 closes for connected test clients.
**Priority** P0 · **Depends on** V-OPS-001, V-OPS-003

#### V-OPS-008 · Versioned builds
**Requirement.** Every release is a semver git tag on `main`. The build id (tag plus short commit) shows in the F3 overlay, on the title screen footer and in the server's `/healthz` reply.
**Acceptance.**
- [cpu] the build embeds the tag and commit, and a test confirms the F3 overlay, footer and `/healthz` show the same id.
**Priority** P1 · **Depends on** V-OPS-007

#### V-OPS-009 · Restarts lose nothing
**Requirement.** A planned server restart drains Rooms into a state file and restores them, so players stay in their match with at most 10 s of interruption and no loss of score. After a crash, Rooms are restored from a snapshot written every 30 s, and players reconnect into their match automatically.
**Acceptance.**
- [cpu] `pnpm net:restart` confirms all Rooms, scores and Seats survive a planned restart with ≤ 10 s interruption.
- [cpu] a kill-9 test confirms Rooms are restored from a snapshot no older than 30 s and clients reconnect into them.
**Priority** P1 · **Depends on** V-OPS-003

#### V-OPS-010 · One-command rollback
**Requirement.** A single documented command rolls the site and the live server back together to the previous tagged release within 5 minutes.
**Acceptance.**
- [cpu] a rehearsal on the dev server rolls back a deploy with one command in ≤ 5 minutes and `/healthz` reports the previous build id.
**Priority** P1 · **Depends on** V-OPS-007, V-OPS-008

#### V-OPS-011 · Certificates renew themselves
**Requirement.** TLS certificates for every player-facing host renew automatically before expiry. If any certificate has fewer than 21 days left, an alert is sent to the owners.
**Acceptance.**
- [cpu] a daily job checks every host's certificate expiry and alerts at < 21 days; a test with a fake 20-day certificate triggers the alert.
**Priority** P0 · **Depends on** V-OPS-001

#### V-OPS-012 · No secrets in the repo
**Requirement.** No credential, token, private key or host password is committed to the repository or shipped in the client bundle. Deploy secrets live only in the CI secret store and on the hosts.
**Acceptance.**
- [cpu] a secrets scanner run in `pnpm verify:cpu` over the full git history and the built bundle finds no secrets.
**Priority** P0 · **Depends on** none

### 14.3 Watching it run

The owners know when the game is down, slow or being abused, often before players notice. They know roughly how many people play.

#### V-OPS-013 · Uptime and alerts
**Requirement.** An external monitor checks the site and the live server's `/healthz` every minute and alerts the owners within 5 minutes of an outage. Measured monthly uptime of the live server is ≥ 99.5%.
**Acceptance.**
- [cpu] the monitor config lists both endpoints at 1-minute intervals, and a deliberate dev-server stop raises an alert within 5 minutes.
- [perf] the monitor reports ≥ 99.5% live uptime over the 30 days before release.
**Priority** P1 · **Depends on** V-OPS-003

#### V-OPS-014 · Logs and error reports
**Requirement.** Server logs (connections, closes with codes, Tick budget misses, crashes) are kept for 14 days. Uncaught client errors and WebGL context losses are reported to an endpoint the owners control, with the build id and browser, and with no personal data.
**Acceptance.**
- [cpu] a test throws a client error and confirms it arrives at the error endpoint with build id and browser and with no name, IP or token.
- [cpu] log rotation config keeps 14 days.
**Priority** P1 · **Depends on** V-OPS-003

#### V-OPS-015 · Counting players
**Requirement.** The owners can see daily and weekly unique players, peak concurrent players and matches played per mode. The counts come from anonymous counters in the game's own server, with no third-party analytics and no tracking cookies.
**Acceptance.**
- [cpu] a server test plays three bot matches and confirms the counters for matches per mode and peak concurrent players update, and that no third-party analytics domain appears in the client network log.
**Priority** P2 · **Depends on** V-OPS-014

#### V-OPS-016 · Abuse resistance
**Requirement.** The live server resists flooding, malformed messages, oversized frames, speed and teleport cheats, and connection floods from one address. It closes offending connections with the documented codes and keeps serving everyone else.
**Acceptance.**
- [cpu] `pnpm net:abuse` passes 30/30 checks against the live server.
**Priority** P0 · **Depends on** V-OPS-003

### 14.4 Player data, privacy and moderation

The game keeps as little about players as it can. Faces stay faces, not photos on a server. Bad behaviour can be reported and stopped.

#### V-OPS-017 · Player data store
**Requirement.** Player data (device identity, name, avatar head assets, settings, reports and bans) lives in SQLite on the live DanBot server's disk with versioned migrations. A nightly backup is copied off DanBot to free storage and kept for 30 days. A documented restore drill rebuilds the store from the latest backup in ≤ 30 minutes.
**Acceptance.**
- [cpu] a migration test upgrades an empty database and a fixture from the oldest schema to the latest with no data loss.
- [cpu] a restore drill on the dev DanBot server from the latest backup completes in ≤ 30 minutes and is logged in `docs/operations.md`.
**Priority** P0 · **Depends on** V-OPS-003

#### V-OPS-018 · Selfie privacy
**Requirement.** Raw selfies never leave the player's browser. Only the finished head asset (mesh and face texture, or its cartoon version) is uploaded. No age question, birth-date field or age gate appears anywhere; reports, moderation and the setting to hide other players' selfie faces apply to every player. A player can delete their avatar and all their stored data from the settings screen, and the server removes them within 24 hours, backups included within 30 days. A one-screen privacy notice explains this before the camera opens.
**Acceptance.**
- [cpu] a network-log test of the avatar flow confirms no request carries a raw camera frame or the input photos.
- [cpu] a test calls delete-my-data and confirms the player's rows and files are gone from the live store.
- [cpu] a scan of UI strings and the avatar flow finds no age question, birth-date field or age check.
**Priority** P0 · **Depends on** V-OPS-017

#### V-OPS-019 · Reporting and moderation
**Requirement.** Any player can report another player's name or avatar from the scoreboard in two clicks. The owners have a moderation page where they can see reports, rename a player, remove an avatar and ban a device identity. A banned device cannot join online Rooms. Names pass a profanity filter before they are shown to anyone.
**Acceptance.**
- [cpu] a server test files a report, bans the device from the moderation API, and confirms the banned client is refused with the documented close code.
- [cpu] a unit test confirms the name filter rejects a fixture list of slurs and profanity.
**Priority** P1 · **Depends on** V-OPS-017

### 14.5 Money, credits and outside services

The game runs on $0 a month until launch, and afterwards on the cost of a domain. It credits the sources it must, and it never breaks because a free service blinks.

#### V-OPS-020 · Cost ceiling of $0 a month
**Requirement.** Until launch, hosting, storage, bandwidth, monitoring and every other outside service cost $0 a month: everything runs on free plans or on the owners' existing DanBot slot. After launch the only cost is the domain, about $10–35 a year, paid by an owner. Agents never sign up for, buy, or enter payment details for any paid service or paid plan.
**Acceptance.**
- [cpu] `docs/operations.md` lists every outside service with its plan and cost; every entry is free or already paid for, except the domain after launch, and the monthly total is $0.
- [human] the owners confirm that no bill other than the domain arrives in the month before release.
**Priority** P0 · **Depends on** V-OPS-003

#### V-OPS-021 · Credits and disclaimer
**Requirement.** A Credits screen in the game shows:
- "Map data © OpenStreetMap contributors";
- the author names that any downloaded sound, model or photo source asks to be shown;
- the three owners.

The title screen and the Credits screen state "Not affiliated with or endorsed by Purdue University".
**Acceptance.**
- [cpu] a test opens the Credits screen and finds the OpenStreetMap credit and the disclaimer; the title screen also shows the disclaimer.
**Priority** P1 · **Depends on** none

#### V-OPS-022 · Live weather feed
**Requirement.** The live server fetches West Lafayette weather from Open-Meteo at most every 15 minutes and passes it to clients. Clients never call Open-Meteo directly. A match can override the weather, and competitive playlists can pin clear weather. If the feed fails, the last known weather stays in use for up to 6 hours, after which the game falls back to clear weather (see §6 weather).
**Acceptance.**
- [cpu] a server test with a mocked Open-Meteo confirms one fetch per 15 minutes, the cached value on failure and the clear-weather fallback after 6 hours.
**Priority** P1 · **Depends on** V-OPS-003

#### V-OPS-023 · Operations runbook
**Requirement.** `docs/operations.md` explains how to do each of the following, each with exact commands:
- deploy;
- roll back;
- restart without loss;
- add a second live DanBot server instance;
- buy the domain at launch and move the site and game servers onto it;
- rotate certificates and secrets;
- restore backups;
- moderate players;
- run the abuse, soak and perf suites.

An owner who has not done a procedure before can follow it without help.
**Acceptance.**
- [cpu] a docs check confirms `docs/operations.md` has a section for each procedure above.
- [human] an owner who has never done it performs a rollback rehearsal on the dev server using only the runbook.
**Priority** P1 · **Depends on** V-OPS-010, V-OPS-017

### 14.6 Verification machines

Checks run on the owners' own laptops and on the Purdue data server, at no cost. Two M5 Pro laptops pick up GPU checks whenever they are charging, Rithvik measures performance on his M1 Air every week, and long-running agents work from two data accounts.

#### V-OPS-024 · Two GPU verifiers
**Requirement.** Every `[gpu]` check runs on one of two MacBook Pro M5 Pro 24 GB verifier machines, one owned by Atharv and one by Ojas. Each verifier runs checks whenever it is plugged in and awake, kept awake while charging with `agyfleet keepawake on`. GPU checks wait in a queue and run on whichever verifier is available first. Every GPU report names the verifier that produced it.
**Acceptance.**
- [cpu] a queue test with both verifiers offline keeps a GPU job waiting, then runs it as soon as either verifier comes online, and the job record names that verifier.
- [gpu] `docs/gpu-verify-report.md` names one of the two verifier machines, the date and the commit.
**Priority** P1 · **Depends on** none

#### V-OPS-025 · Weekly perf run by hand on the baseline
**Requirement.** Every performance budget is defined on Rithvik's MacBook Air M1 16 GB baseline machine. Rithvik runs `pnpm verify:perf` on it by hand at least once every 7 days and commits the report. No other machine's numbers count toward a `[perf]` line.
**Acceptance.**
- [cpu] a check over the git history of `docs/perf-report.md` finds no gap longer than 7 days between baseline-machine runs in the 30 days before release.
- [perf] the latest `docs/perf-report.md` was produced on the baseline machine and records the date, the commit and Rithvik as the person who ran it.
**Priority** P1 · **Depends on** none

#### V-OPS-026 · Agent sessions on two data accounts
**Requirement.** Long-running agent sessions run on Purdue's data server under both Rithvik's and Ojas's data accounts, managed with `agyctl`. Either account can carry all the sessions alone when the other is unavailable, and `docs/operations.md` explains how to start, check and stop sessions on each.
**Acceptance.**
- [cpu] a docs check confirms `docs/operations.md` has session start, status and stop procedures for both data accounts.
- [human] an owner starts a session on each account from the runbook and sees both report status.
**Priority** P2 · **Depends on** V-OPS-023

## 15. Out of scope, permanently

These are never part of FolkTown, however far the game grows. An agent never builds them, and a request to add one goes to the owners first. The list is:
- **Named real Purdue figures.** No real president, professor, coach, athlete, staff member, student or alumnus is named or portrayed, and quest givers and NPCs are fictional.
- **Purdue marks.** No Purdue logos, the Motion P, the seal, the "Boiler Up" trademarked lockups, Purdue Pete or any mascot likeness, and no suggestion of endorsement.
- **Real names on signs, real school songs.** Signs, map labels, UI, bot names and liveries show stand-in names from `data/names.json`, never the real ones. No real school song plays; the Bell Tower plays Westminster quarters and the hour strike only.
- **A real university as the enemy.** Hostile forces are a fictional private military company, never a rival school or a real university.
- **Faithful interiors for every building.** Only hero buildings get faithful interiors; ordinary buildings get generic interiors (see §4).
- **Money.** No ads, payments, loot boxes, premium currency, sponsorships or selling of player data.
- **More than 16 humans in one match.** Bigger single-player battles use bots, up to 128.
- **Player-hosted servers.** No peer-to-peer, LAN or player-hosted servers, and no server browser for third-party hosts.
- **Platforms beyond the desktop browser.** No phone or tablet touch play, consoles, VR or native downloadable apps.
- **Ripped or paywalled assets.** Nothing taken from commercial games or purchased products, and nothing behind a paywall, login, DRM or anti-scraping measure.
- **Paid or third-party avatar services.** Selfies are never sent to an outside service.
- **Data extracted from commercial map viewers.** Google Earth, Apple Maps and similar viewers are reference for looking only; no meshes, textures or tiles are extracted from them.
- **Civilians in combat modes.** Civilians and civilian traffic exist only in Free Roam, which has no weapons. FFA, TDM, Search & Destroy, Battle Royale, Last Stand and Sandbox never contain them (see V-EXP-015).
- **Voice chat.** Players talk through text chat, quick chat and pings only.
- **An age gate.** No age question, birth-date field or age check appears anywhere.
- **Walkable land east of the Wabash.** The far bank is backdrop only: skyline, bridges and the Tippecanoe County Courthouse.
- **Paid hosting before launch.** No VPS, paid host or paid plan of any service; until launch everything costs $0 a month, and agents never sign up for anything paid.

#### V-DONE-001 · No real people
**Requirement.** The shipped game contains no name of a real Purdue person in any text, voice line, file name or asset metadata. The check uses a denylist of the names of current and past Purdue presidents, deans, head coaches and notable alumni, kept in `tools/denylist-names.txt` with at least 200 entries.
**Acceptance.**
- [cpu] `pnpm verify:cpu` scans every string in the built bundle, the world data and the quest data against the denylist and finds no match.
**Priority** P0 · **Depends on** none

#### V-DONE-002 · No Purdue marks
**Requirement.** No texture, model, UI image or font in the game reproduces a Purdue trademark: the Motion P, the university seal, Purdue Pete or the official wordmark lockups. Signs on buildings show the building's stand-in name from `data/names.json` in a generic typeface.
**Acceptance.**
- [cpu] a filename and metadata scan of all assets finds no entries matching `motion-p`, `seal`, `pete` or `wordmark`.
- [human] owners review the sign and banner textures at the nine §1 recognition hotspots and find no Purdue marks.
**Priority** P0 · **Depends on** none

#### V-DONE-003 · Only allowed outside services
**Requirement.** During a full session (title screen, single-player, online match, avatar creation, Free Roam, Sandbox), the client contacts only:
- before launch, `folktown.vercel.app` and the DuckDNS game-server names; after launch, the owned domain and its subdomains;
- the CDN or object storage that serves its assets.

It loads no ad, payment, analytics, social-tracking or avatar-service SDK.
**Acceptance.**
- [cpu] a headless full-session run records every network request and confirms each hostname is on the allowlist in `tools/allowed-hosts.txt`.
**Priority** P0 · **Depends on** none

#### V-DONE-004 · Unsupported devices are told
**Requirement.** A phone, tablet or touch-only device that opens the game sees a one-screen message saying FolkTown needs a laptop or desktop with keyboard and mouse. It is offered a link to copy or share, and never sees a broken game.
**Acceptance.**
- [cpu] headless runs emulating an iPhone and an Android tablet show the message and no game canvas.
**Priority** P1 · **Depends on** none

#### V-DONE-018 · Excluded features stay out
**Requirement.** The shipped game contains none of the exclusions in this section that a scan can find: no voice chat or microphone request, no age question, no civilians or civilian traffic in a combat mode, no walkable ground east of the Wabash, no real school song and no real names on signs or liveries. The configuration lists no paid host or paid plan before launch.
**Acceptance.**
- [cpu] a scan of the built bundle finds no microphone `getUserMedia` request, no voice transport and no age or birth-date prompt.
- [cpu] the combat-mode census in V-EXP-015, the Wabash check in V-EXP-005 and the name and song scans in V-EXP-018 all pass.
- [cpu] the service list in `docs/operations.md` shows no paid host or paid plan before launch.
**Priority** P0 · **Depends on** V-EXP-005, V-EXP-015, V-EXP-018, V-OPS-020

## 16. Definition of done

FolkTown is done when it can be proved finished. Every requirement in this document is verified at one commit, the GPU suite passes on a GPU verifier machine, the perf suite passes on the M1 Air baseline, and real people have played it in the ways it was made for. All three owners must agree that it is done. Until every item below holds, the game is not done, however good it looks.

### 16.1 The verified scoreboard

Done is a fact recorded on `swarm/SCOREBOARD.md`, not a feeling.

#### V-DONE-005 · Every requirement VERIFIED at one commit
**Requirement.** Every V-ID in this document, from every section, has a VERIFIED row on `swarm/SCOREBOARD.md`, and all those rows name the same release-candidate commit. Each row carries:
- the commit sha;
- the date;
- the command or procedure run;
- its result;
- links to evidence (screenshots, perf JSON, logs or play-test notes);
- who verified it.

A row verified at an earlier commit counts only if nothing it covers has changed since.
**Acceptance.**
- [cpu] `node tools/vision-check.mjs` parses `docs/final-vision.md` and `swarm/SCOREBOARD.md` and confirms every V-ID has a VERIFIED row with all six fields at the release-candidate sha.
**Priority** P0 · **Depends on** none

#### V-DONE-006 · The vision document is well-formed
**Requirement.** `docs/final-vision.md` passes its linter. The linter checks:
- unique IDs numbered in steps of 1 per prefix;
- the three bold parts in order;
- at least one tagged acceptance line;
- Depends on referencing only existing IDs;
- no status words.

The scoreboard has exactly one row per V-ID, with none missing and none extra.
**Acceptance.**
- [cpu] `node tools/vision-check.mjs --lint` exits zero on the release candidate.
**Priority** P0 · **Depends on** V-DONE-005

#### V-DONE-007 · All suites green on the right machines
**Requirement.** At the release-candidate commit, `pnpm lint`, `pnpm verify:cpu`, `pnpm verify:gpu` and `pnpm verify:perf` all pass. `pnpm verify:gpu` runs on one of the two M5 Pro GPU verifier machines and `pnpm verify:perf` is run by hand by Rithvik on the M1 Air baseline machine, both within 7 days before release, and their reports are committed.
**Acceptance.**
- [cpu] CI on the release-candidate commit shows `pnpm lint` and `pnpm verify:cpu` green.
- [gpu] `docs/gpu-verify-report.md` is dated within 7 days of release, names the release-candidate sha and one of the two verifier machines, and shows all checks passing.
- [perf] `docs/perf-report.md` is dated within 7 days of release, names the release-candidate sha and the baseline machine, and shows every V-PERF budget met.
**Priority** P0 · **Depends on** V-DONE-005

#### V-DONE-008 · Decisions written in as fact
**Requirement.** `docs/final-vision.md` contains no open-decision blockquotes. Every owner decision, including those made on 6 Dec 2026 and listed under "Decisions made" in §0, is written into the requirement text as fact. A later owner decision is made by editing the requirement itself.
**Acceptance.**
- [cpu] `node tools/swarm/vision-lint.mjs docs/final-vision.md --release` exits 0 and reports no open-decision blockquotes.
**Priority** P0 · **Depends on** none

#### V-DONE-009 · No open gaps
**Requirement.** `docs/known-gaps.md` has no open row that affects play, performance, security or privacy. `docs/refinements-backlog.md` has no open item, because each one has been built, dropped by an owner or turned into a requirement here.
**Acceptance.**
- [cpu] a check parses `docs/known-gaps.md` and `docs/refinements-backlog.md` and finds no open rows in the play, performance, security or privacy categories and no unchecked backlog items.
**Priority** P0 · **Depends on** none

#### V-DONE-010 · Released
**Requirement.** The release candidate is merged to `main`, tagged as a semver release and live at the domain an owner buys at launch (V-OPS-001). The live server's `/healthz` reports the same build id and world id as the site. It has run for 7 consecutive days with no crash and no rollback.
**Acceptance.**
- [cpu] a live probe confirms the site build id, the `/healthz` build id and world id, and the `main` tag all match.
- [cpu] the uptime monitor and server logs show 7 days since release with no crash restarts and no rollback.
**Priority** P0 · **Depends on** V-DONE-007, V-OPS-001

### 16.2 The human play-test checklist

Numbers cannot prove that a game is fun or that it feels like home. These play-tests are held on the release-candidate build. Each one is written up on the scoreboard with date, attendees, machines, results and the survey sheet.

#### V-DONE-011 · A sixteen-player night
**Requirement.** 16 people on 16 separate machines, at least 4 of them MacBook Air M1 class, play complete online matches on the live server. They play one match each of FFA "Mall Brawl", TDM "Gold vs Black", Search & Destroy and Battle Royale, to the end. Nobody is disconnected or kicked by an error. Every M1 machine holds the V-PERF-009 floor in its F3 log. The average answer to "would you play again" is ≥ 4 out of 5.
**Acceptance.**
- [human] the session write-up shows four completed matches with 16 humans, zero error disconnects and a survey average ≥ 4/5.
- [perf] F3 frame logs from every M1 machine meet V-PERF-009 for all four matches.
**Priority** P0 · **Depends on** V-DONE-010

#### V-DONE-012 · A Free Roam evening and a Sandbox session
**Requirement.** One player spends 4 continuous hours in Free Roam in one tab on the baseline machine with no reload. In that time they:
- complete at least 6 non-combat quests (courier, landmark hunt and vehicle race among them);
- fly a plane across campus;
- drive a car down State Street;
- see the 10:50 class-change crowd on Memorial Mall;
- see rain or snow and a full sunset into night.

In a separate session of at least 1 hour in Sandbox on the same machine, they:
- complete at least 4 combat quests;
- spawn bots, vehicles and props from the spawn menu and use God mode;
- break walls and windows, then reset the destruction.

They report no crash, soft-lock or point where they were stuck with nothing to do in either session.
**Acceptance.**
- [human] the write-up lists the quests completed, the vehicles used, the weather seen and no blocking issues for both sessions.
- [perf] the F3 logs of both sessions meet V-PERF-009 and V-PERF-027 throughout.
**Priority** P0 · **Depends on** V-DONE-010

#### V-DONE-013 · A 128-bot battle
**Requirement.** A single-player FFA and a single-player Battle Royale with 128 bots are each played to their natural end on the baseline machine. The bots fight, move and use cover believably (see §9 AI), and the player rates the battle ≥ 4 out of 5 for excitement.
**Acceptance.**
- [human] an owner plays both matches to the end and records the rating.
- [perf] both sessions' F3 logs meet V-PERF-009.
**Priority** P1 · **Depends on** V-DONE-010

#### V-DONE-014 · The recognition test
**Requirement.** The recognition test in V-EXP-006 is run on the release-candidate build with at least 10 current or former Purdue students who did not work on the game. They average ≥ 80% correct across the 20 shots. Each tester also walks freely for 10 minutes and names any building that "looks wrong", and every building named by 3 or more testers is fixed.
**Acceptance.**
- [human] the scoreboard write-up records each tester's score (average ≥ 80%) and the "looks wrong" list, each item marked fixed or named by fewer than 3 testers.
**Priority** P0 · **Depends on** V-DONE-010

#### V-DONE-015 · First-time players get in alone
**Requirement.** Five people who have never seen FolkTown are given only the link. Each one, unaided:
- reaches a running online or single-player match within 2 minutes;
- makes a face avatar (3D or cartoon) from their own selfies within a further 2 minutes;
- finishes the match.

At least 4 of the 5 describe the controls as clear without having asked anyone.
**Acceptance.**
- [human] the write-up records each player's times to match and to avatar (each ≤ 2 minutes), match completion, and the controls answer from at least 4 of 5.
**Priority** P1 · **Depends on** V-DONE-010

#### V-DONE-016 · Real networks
**Requirement.** Four players complete a TDM match on the live server from Purdue campus Wi-Fi, and another four from home connections with 150 ms added latency and 2% packet loss. Hits feel fair to the players. No one is disconnected, and the F3 overlay shows prediction error p99 < 0.25 m.
**Acceptance.**
- [human] the write-up confirms both matches completed with no disconnects and players rated hit fairness ≥ 4/5.
- [perf] the F3 logs from the 150 ms clients show p99 prediction error < 0.25 m.
**Priority** P1 · **Depends on** V-DONE-010

#### V-DONE-017 · All three owners sign off
**Requirement.** Rithvik, Ojas and Atharv each play their own sign-off session of at least 2 hours on the release candidate, covering single-player, online, Free Roam and Sandbox. Each records "done" or "not done" against it on the scoreboard. The game is done only when all three record "done"; a single "not done" from any owner keeps it not done until the reason is resolved.
**Acceptance.**
- [human] three signed-off scoreboard rows, one each from Rithvik, Ojas and Atharv, each naming the release-candidate sha, at least 2 hours of play and "done".
**Priority** P0 · **Depends on** V-DONE-011, V-DONE-012, V-DONE-014

#### V-DONE-019 · One rule set at release
**Requirement.** At release, single-player runs on the same TypeScript rules as online play, and the old Saltline single-player rules code is gone from the repository. It was deleted only after an owner played both builds and signed off on the scoreboard that the feel matches.
**Acceptance.**
- [cpu] a check of the release-candidate tree finds no old Saltline single-player rules module, and single-player imports its rules from `packages/sim/src/saltline`.
- [human] the scoreboard holds an owner's feel-match sign-off dated before the commit that deleted the old code.
**Priority** P1 · **Depends on** V-DONE-005
