# FolkTown online play

Saltline's online mode: up to 16 players in a Room, people and Bots together, on the high-fidelity campus, with the server deciding everything. This page covers how it works, the wire protocol, running it on one machine, deploying the game server to DanBot Hosting, the F3 overlay, the settings you can tune, and every tool that checks it.

Terms in capitals (Room, Seat, Match, Tick, Command, Snapshot, Quick Play, Arena, Bot, Resume token, Elimination, Spawn protection, Collision bake) are defined in the glossary, §13 of `docs/implementation-plan.md`. The decisions behind the design are in `docs/decisions.md`, the hosting details in `docs/tech-stack.md`, the rules for player models in `docs/avatar-contract.md`, and the open problems in `docs/known-gaps.md`.

## At a glance

| What | Where |
|---|---|
| Game server | `wss://folktown.duckdns.org:8624` until FolkTown's own domain exists, then `wss://play.<domain>`. It runs on DanBot Hosting's donator node Dono-03 |
| Health check | `https://folktown.duckdns.org:8624/healthz`: the deployed version, the world id and the player count |
| Site | `https://folktown.vercel.app`, deployed from the `main` branch from v1.0.0 on. `dev` is the branch for testing before `main`, at `https://folktown-git-dev-rithvikpkx-7614s-projects.vercel.app`. Every branch has a preview at `https://folktown-git-<branch>-rithvikpkx-7614s-projects.vercel.app`; a preview plays online only when its address is on the server's [allowed origins](#allowed-origins) |
| Game server code | `packages/server`, bundled into one `server.mjs` |
| Client netcode | `packages/netcode`: clock, prediction, interpolation, transport and a lag simulator |
| Wire format | `packages/shared/src/net`: `protocol.ts` (messages, close codes, limits), `codec.ts` (binary layouts), `names.ts` (name rules) |
| Simulation | `packages/sim/src/saltline`: movement, weapons, hits, the Match, the Bots' brains and nav, and the Collision bake loader. The server and the browser run the same code |
| Game side | `packages/saltline/src/net`: the lobby, the online session, remote players, the match screens, the connection screens and the F3 overlay |
| Tools | `tools/net` |

## How it works

### Authority

The server runs the only simulation that counts. A browser sends Commands, its inputs for each Tick, and never positions, hits or scores. The server applies every Command with the same sim code the browser runs, decides every hit and Elimination, and streams Snapshots back. The browser predicts its own player by running the sim on its own Commands straight away and corrects itself from each Snapshot. It draws everyone else from Snapshots, a little in the past.

### Ticks, Commands and Snapshots

- The server runs at 60 Ticks a second, and each Room steps once per Tick.
- The browser makes one Command per Tick: movement, yaw, pitch, buttons, and the view tick, which is the server time (to 1/256 of a Tick) of the other players it was drawing. It sends Commands as they are made, 1 to 8 in a message, numbered in sequence.
- The server queues up to 32 Commands per Seat and applies one per Tick. The browser keeps that queue a few Commands deep. The target is clamp(2 + boost, 2, 6): every Snapshot that reports the Seat starved adds 0.5 to the boost, up to 3, and the boost falls by 0.25 a second. The browser reaches the target by running its clock up to 3% fast or slow, and it drops a backlog of 6 or more over the target by skipping ticks.
- When a Seat's Commands stop coming, the server holds its player still for 12 Ticks (200 ms), then steps empty Commands, so the player falls and settles. Commands that arrive late are still applied in order, so a stall of up to about 230 ms leaves no trace. After a stall of about 0.5 s or more, the limit on frames (see [Limits](#limits)) drops part of the burst of late Commands, and the player snaps back (`docs/known-gaps.md`, row 107).
- Each browser gets a Snapshot every second Tick, 30 a second. It holds the browser's own full state (for prediction), a compact pose of every other player, and the events since the last Snapshot. Every Seat's Snapshot goes out on the same Ticks, the even ones. A joining person takes the lowest free slot. The server skips a Snapshot for a socket whose send buffer is backed up.

### Prediction

Each Snapshot carries the server's state of the receiving player after the last Command it applied (the ack). The browser rewinds to that state, replays the Commands the server hasn't applied yet, and blends any difference away over 100 ms. A difference over 2 m, or a respawn, snaps instead. The browser keeps the last 128 Commands for replay, and stops sending Commands when 200 ms pass without a Snapshot. The movement and weapon tuning comes from the server in the `welcome`, so both sides always run the same numbers.

### Interpolation and the clock

Other players are drawn between the two Snapshots around a render time in the past. The delay is clamp(2 Snapshot intervals + 2 × jitter, 50, 200) ms, which is about 67 ms on a clean connection and about 80–85 ms on the live server, where Snapshots arrive with 6–9 ms of jitter. Jitter is measured from Snapshot arrival times, as in RFC 3550. When Snapshots run out, poses are extrapolated for up to 100 ms. The browser pings 5 times, 100 ms apart, on joining and once a second after that. Each pong carries the server Tick. The browser smooths the round trip (the RTT in F3): on each new link it starts from the lowest round trip of those first 5 pongs and the 2 after them, so pongs held up by a cold tab's first frames, or by a network stall that holds up all five, don't show as seconds, then moves 0.2 of the way towards each pong handled on time. It estimates the server's clock from the pong with the smallest round trip among the last 8, whose delays each way are likely the most even. If a new pong's Tick is more than 6 Ticks off that one's, beyond what their two round trips allow (the server stalled and dropped Ticks, or the tab slept), the browser forgets the kept pongs, starts over from that one and pings at once. Other players then move to the new timing in one step at the next Snapshot handled on time, instead of easing there over seconds.

A main-thread hitch, such as a shader compile, holds up the messages that arrive during it, and the browser then handles them in one burst. So after a gap of over 100 ms that follows a second of smooth running, messages handled in the next 100 ms count as late: their arrival times stay out of the round trip, the jitter and the interpolation timing. No Commands went out during the hitch either, and the Ticks the server missed are gone, so the next update refills the server's queue to its target instead of sending them all, which would only queue up. The starvation the server reports for a round trip afterwards doesn't raise the queue target. Gaps that come more often than that are a slow device's frame rate, which all of these keep following.

When a tab comes back after being hidden or frozen, it doesn't play every hit and Elimination it missed in one frame: a Snapshot event more than 1 s behind both the server's clock and the newest Snapshot is dropped, and at most 256 events wait to be handled. The `welcome`, `match` and `roster` messages always get through.

### Nameplates

Other players in play carry their name over their head: a teammate's within 120 m, and an opponent's within 40 m while in sight (each opponent's line of sight is tested every 16th frame). Where plates would overlap or come within 3 px of each other on screen, only the nearest player's shows; a plate hidden that way comes back only once it is 10 px clear of every nearer plate that shows, so plates at the edge don't flicker, and takes the place of the plate that hid it only once its player is about 5% nearer, so the plates of two players at about the same range don't swap back and forth. Plates hide while the player waits to respawn and while the scoreboard is up. They draw over the game view but under the HUD, the menus, the match screens, the F3 overlay and the connection screens.

### Hits and lag compensation

An attack is a hitscan ray. The server tests the world first, then the other players' hit volumes up to the first wall. The hit volumes are a body capsule and a head sphere (`packages/sim/src/saltline/hitbox.ts`); player models must line up with them (`docs/avatar-contract.md`). Each attack is tested against the other players rewound to what the attacker saw, using the view tick of its Command: the server blends their poses from the two Snapshots that the attacker's browser was drawing between. The rewind is capped at 350 ms (21 Ticks), and older view ticks count as 350 ms old. In the first half second of a new or restored Room, a rewind that reaches before the oldest recorded Tick uses the attacker's first Snapshot Tick from there on, or the oldest Tick if the attacker has had none yet. At a 150 ms round trip a rewind is about 285 ms, because the interpolation delay and the input queue are part of it. Head hits do 2.2 times the damage. Teammates take no damage and don't block. All attacks in a Tick resolve against the same rewound positions, so two players can eliminate each other in the same Tick.

### What a Room does each Tick

1. Its Bots think and make their Commands.
2. Every Seat applies one Command.
3. Attacks resolve against targets rewound to each attacker's view tick.
4. The Match steps: damage, Eliminations, respawns, Spawn protection, the Arena edge, scores and phases.
5. Events are queued, and poses are recorded for lag compensation.
6. `match` and `roster` messages go out when they have changed, and Snapshots go to everyone on the even Ticks.
7. Bots are added or removed to keep the Room at its fill.

### Rooms, Seats and Quick Play

- A Room has 16 Seats and a code of 6 characters from `23456789ABCDEFGHJKMNPQRSTUVWXYZ` (no 0, O, 1, I or L, which are easy to misread). A Room is public or private. Quick Play fills only public Rooms; a private Room is joined by its code or invite link.
- Quick Play joins the fullest public Room of the chosen mode that has a free Seat (the oldest on a tie), or opens a new one. With the mode set to Any, any public Room will do, and a new Room gets the server's default mode, TDM. The chosen mode gives way only when no new Room can open.
- The server holds at most 8 Rooms and keeps 2 of those places for public Rooms. One address may create 4 Rooms, 3 of them private; Rooms that Quick Play opens don't count. When the server is full, a public Room may take the place of a private Room that has had at most one person for 5 minutes. That person gets 4005, the "Room not found" card with Quick Play. Private Rooms never take another Room's place.
- A player who drops keeps the Seat for 30 s, and the browser reconnects to it with its Resume token. A hidden tab sends `away`, and its player stands still. Either way the player stays in the Match and can be eliminated, on purpose, so pulling the plug can't dodge a fight. After 120 s away, or connected without sending Commands, the Seat is freed (4006, "Removed for inactivity"). An empty Room closes after 60 s.
- Names are cleaned, filtered and made unique within the Room, so a second Sam becomes `Sam (2)` (see [Names](#names)).

### Bots

The server adds Bots until a Room has 8 players (`BOT_FILL`) and removes them as people join, so one person can play online alone. The Bot that goes is the newest one, from the bigger team in TDM. Bots send the same Commands as people, so the Room treats them the same way. Their brains are in the sim (`packages/sim/src/saltline/bots.ts`, tuned by `BOT_TUNE`), and the server runs them (`packages/server/src/bots.ts`). They react after about 0.45 s, take up positions 7–26 m from their target, attack in bursts of 3–4 rounds with 2–3 bursts per position, and crouch 35% of the time. They carry the names of Purdue halls.

Bots find their way on the nav grid from the Collision bake. The server prepares it once at startup, in about 0.5 s, and bridges gaps one or two cells wide that a player's capsule can walk through both ways. That joins the campus's 159 separate nav areas into 37 and connects the WALC atrium and the HSSE Library rotunda in Stewart. Spawns use only the main area. Walled-in places, such as the softball field inside Bittinger Stadium, stay apart, so Bots can't reach them and nobody spawns there. A path between two areas that don't connect fails at once, without a search.

### Matches

| | FFA | TDM |
|---|---|---|
| Sides | everyone for themselves | Old Gold and Black |
| Score to win | 30 Eliminations | 50 team Eliminations |
| Time limit | 10 minutes | 10 minutes |

- A Match starts with a 15 s warm-up, plays until a side reaches the score or the time runs out, and then shows the scoreboard for 10 s. A tie in FFA is a draw. Everyone carries the M4A1 and the M17 sidearm.
- An eliminated player respawns after 3 s, with 2 s of Spawn protection that ends early when they attack.
- A player outside the Arena (radius 110 m) has 5 s to get back in before being eliminated.
- An Elimination comes from attacks, a fall or the Arena edge. Credit goes to the last opponent who did damage, never to a teammate.
- Spawn points are picked from 40 candidates within 0.7 of the Arena's radius: the first that is at least 25 m from every opponent and out of their sight wins, or else the one farthest from them, with line of sight checked by up to 128 rays per Tick. A spawn point is never inside a solid and is always on the main nav area, unless nothing in the Arena fits: when no candidate fits, the spawn is the point nearest the Arena's centre that does, and failing even that, the centre itself. Indoor spawns are allowed on purpose.
- The first Arena comes from the Room's seed, and after each Match the next Arena follows in order. Single-player's 3-minute Arena rotation is off online.

### The collision world

The server has no renderer, so it loads a baked copy of the campus's collision: `collision.bin.gz` and `collision.json` in `packages/saltline/public/campus/hifi/`, written by `pnpm net:bake`. The Collision bake holds the collision shapes (16341 boxes and 10842 prisms), the terrain (a 2 m grid over the campus and a 12 m grid around it, blended over 60 m), the nav grid, the spawn points and the 11 Arenas. It is 20.9 MB, or 11.1 MB gzipped, and the browser loads the same files when it goes online. The bake's sha256 is the world id: the `hello` carries it, and the server refuses any other (4003, "The map has been updated"). The bake is deterministic, because the campus hotspots build in a fixed order: the `union` and `mackey` pads first, then by module id. The current world id starts with `7c470831`.

### When the connection has trouble

After a lost connection or a server error (1011), the browser reconnects with its Resume token. It makes up to 10 attempts, waiting 500 ms and doubling up to 5 s, with jitter, and shows "Reconnecting · Attempt n of 10". When the server closed with 1012 because it is restarting, the browser shows "Server restarting · Attempt n of 26" instead and keeps trying for about 90 s, long enough for a deploy. It treats 6 s without a message as a lost connection, and a socket that doesn't open within 10 s as a failed attempt. The server pings every socket every 15 s and cuts one that misses two pings or stops reading.

A restart normally keeps the Rooms (see [Restarts](#restarts)), so the browser comes back to the same Room, Seat and score. If the Room is gone when the browser reconnects (4005), a player who came in through Quick Play sees "That room closed · Finding another…", and after a pause of 0.5–1 s the browser asks Quick Play for a Room by itself, once per drop. The page's `?room=`, the lobby's code and invite link, and the pause screen's Copy link then show the new Room. A player who joined by code or created the Room, or who meets a second 4005 in the same drop, gets the "Room not found" card with Quick Play.

The browser also keeps each Room's newest Resume token in localStorage, filed by server and Room code with the name the player joined under (the one typed in the lobby, not a numbered `Sam (2)`), where all its tabs can read it. A join by the Room's code (typed, or filled in from an invite link or the page's `?room=`) sends it when the lobby's name is that name; Quick Play and Create never do. After a reload, the lobby fills in the name this tab last used, and a new tab gets the name last used in this browser. So:

- a second tab that joins the Room under the same name takes the Seat over, and the first tab shows "Playing in another tab" (4001) and stays closed; under another name, it joins as a new player;
- after reloading a tab whose connection is down (the reconnect banner or a card shows), Join takes back the Seat the server still holds, with its score;
- a connected tab that reloads or closes sends `leave`, which frees the Seat and forgets the token, so the player comes back as a new player (`docs/known-gaps.md`, row 82).

The token is saved with its name on every `welcome`, since the server replaces it each time. It is kept on 4001, since the tab that took over has saved its own, and forgotten on 4005 (the Room is gone) and, unless another tab has saved a newer one, on 4006 (the Seat is gone). Where the browser blocks storage, nothing is kept, and every join by code takes a new Seat. There is one entry per Room: when two names play one Room from one browser, a reload takes back only the Seat of the name that joined or reconnected last, and the other name comes back as a new player (`docs/known-gaps.md`, row 82).

The server keeps each Seat's 8 newest replaced tokens until the Seat is freed, because a tab can come back with an older one: one whose connection was down while another tab took its Seat over, or one whose `welcome` was lost. If a tab is playing in the Seat (it holds the Seat and has sent Commands, `away` or `back` since its `welcome`), the older token gets 4001: its tab shows "Playing in another tab", and the playing tab keeps the Seat. Otherwise (after a lost `welcome`, say), the older token takes the Seat back with its score, as the current one would, and any silent connection holding the Seat is closed with 4001. Either way, one player never ends up with two Seats.

Every close code and what the player sees are in [Close codes](#close-codes).

### Restarts

A restart keeps every Room that has people in it, so a deploy costs players a short wait under "Server restarting" (about 12 s on DanBot, most of it the panel starting the server again) rather than their Match. A crash or a force-stop keeps them too, less the last few seconds of play, if the server is back before the browsers stop trying (see below). This works through the state file, `STATE_FILE` in the [server settings](#server-settings): `rooms-state.json` next to the bundle, which is `/home/container` on DanBot. When the server runs from source, the state file is off unless `STATE_FILE` names one.

- **On drain.** A drain (the console's `drain` or `stop`, SIGTERM or SIGINT) stops the Ticks and saves the Rooms before it closes any socket with 1012. For each Room the file holds its code, whether it is private, its mode, seed and Tick, and its Match (phase, time left, Arena, team scores and winner). For each person it holds their Seat, current Resume token (not the replaced ones), name, team, Eliminations and times eliminated. Bots and positions aren't saved. The file is written to a temporary file (mode 600), flushed to disk and renamed into place, so a half-written file is never read, and the folder is then flushed too, so the rename outlasts a crash of the host. With nobody seated, no file is written, and the autosave's file is deleted.
- **Between drains.** While anyone is in a Room, the autosave writes the same file in the same way every `STATE_SAVE_S` (5 s by default), and within a second of a Seat being taken or freed or getting a new Resume token, since a token the file doesn't hold can't resume. Only the file's text is made on the main thread; the disk work runs off it, one write at a time. 8 full Rooms make a file of about 17 KB and take about 0.03 ms of the main thread a save. Once nobody is in a Room the file is deleted, so a crash can't bring back Rooms that everyone had left. A restored Room isn't autosaved until someone comes back to it, so a Room that crashed the server on its way back isn't restored again at the next start (a drain still saves it). `STATE_SAVE_S=0` turns the autosave off, leaving the drain as the only save.
- **On start.** Before it accepts any connection, the server renames the file to `<file>.used`, so a file that crashes the server isn't tried twice, and then checks it. Only a regular file is taken: a folder or a link at that path is refused and left as it is. Temporary files left beside it by a write that never finished are deleted. It uses the file only if it is at most 120 s old (and not dated more than 5 s in the future), from the same world, in format 1, at most 8 MiB and in shape throughout. Otherwise it logs one warning and starts empty. Any server version can restore a file that another version wrote.
- **After a restore.** Each Room opens again under its code, and every saved Seat is held for 60 s under its saved Resume token, so the browsers' reconnects land in the same Room and Seat with the same score. The Room's Tick moves on by the time since the save, so the browsers' clocks carry on, but the Match clock doesn't run between the save and the restore: the time left is as it was saved. A Room that can't come back (when the new server allows fewer Rooms, say) is left out, with a log line. Once every saved Room is open again, the server deletes `<file>.used`, which holds Resume tokens; after a refused file, a Room left out or a failed restore, it stays for a post-mortem.

What players see after a restart:

- everyone respawns, with Spawn protection, because positions aren't saved;
- the Bots come back at once through the Bot fill;
- the Match clock stood still while the server was down;
- an FFA Match that a Bot had won comes back with no winner;
- the Resume token is replaced on the resume, as on every `welcome`;
- a saved name that today's name rules refuse (after a change to the word filter, say) comes back as "Player", or "Player (2)" and so on.

**After a crash or a force-stop.** A process that crashed or was force-stopped (by the out-of-memory killer, `kill -9` or the panel: on DanBot's AIO server, the panel's Stop and Restart buttons end in a force-stop, see [Operating the server](#operating-the-server)) never drains, so the next one restores the autosave's last file. Nothing closed the browsers' sockets with 1012, so they show "Reconnecting · Attempt n of 10" rather than "Server restarting", and on top of what a restart costs:

- the scores and the Match clock are as they were at the last save, up to `STATE_SAVE_S` before the crash;
- a tab whose Seat got a new Resume token in the second before the crash comes back as a new player;
- the tabs come back by themselves only if the new process is listening before their 10 attempts run out, about 19 s after the drop at the soonest and 37 s at the latest. On DanBot the panel starts a crashed server again by itself in about 10 s, unless it already did that less than a minute ago (then press Start). A tab that gave up can still reload and Join to take its Seat back during the 60 s hold (see [When the connection has trouble](#when-the-connection-has-trouble)).

The server's log lines:

| When | Line |
|---|---|
| Every start | `state file <file>: saved on drain and every 5 s while anyone is in a room`, or `state file <file>: saved on drain only (STATE_SAVE_S=0)`; a warning instead if its folder doesn't exist (and then no autosave); or `state file off (STATE_FILE): a restart ends every match` |
| A drain | `saved N rooms with M seats to <file>`, or `no rooms with people in them to save` |
| Once a minute, if the autosave wrote | `autosave: N writes in 60 s (last R rooms, S seats, X KB); main thread A ms a write (M max), C ms a check; disk D ms a write (W max)` |
| The last person leaves | `nobody is in a room: deleted <file>` |
| An autosave write or delete that failed, at most once a minute | `state file <file> not written: <reason>` or `state file <file> not deleted: <reason>`, ending `; N more since the last one logged` when some were held back; the next change or interval tries again |
| A Room that can't be saved: on drain, every time; by the autosave, once per Room | `room <code> wasn't saved: <error>`, or the warning `room <code> saved N of M seats` |
| A start that finds a file | `restored N rooms with M held seats from <file> (saved S s ago by <version>)`, or `state file <file> not used: <reason>` |
| The same start, for each Room left out | `room <code> not restored: <reason>` |
| A restore that brought every Room back, if `<file>.used` can't be deleted | `state file <file>.used not deleted: <reason>` |

While the autosave runs, the console's `status` adds a line on it: `autosave every 5 s: last saved S s ago, R rooms with M seats, X KB`, or `autosave every 5 s: no file (no rooms to save)` or `(the last write failed)`, ending `; N writes failed` once any has.

[`pnpm net:restart`](#pnpm-netrestart) checks both cases in a browser on a local server: a restart with the state file, and one without it. `packages/server/test/crash.test.ts` kills real server processes with SIGKILL and checks that the next one restores the Room from the autosave's file, that a restored Room nobody came back to isn't saved again, that the file goes when everyone leaves, and that a drain still saves.

What a restore doesn't cover is in `docs/known-gaps.md` (row 76): a file older than 120 s isn't used, the per-address Room limits start afresh, and a tab whose `welcome` was lost just before the save comes back as a new player (the file keeps only each Seat's current token). After a crash or a force-stop, the last few seconds of play are lost too, and a tab that gave up before the server was back has to reload (see above).

## Protocol

One WebSocket per player carries two kinds of frame: text frames hold JSON control messages, and binary frames hold Commands, pings, pongs and Snapshots. The first frame must be a `hello`. Everything is defined in `packages/shared/src/net`, and the version is `PROTOCOL_VERSION` (1). Any change to the wire format must bump it, and the server and the site must then be deployed together: a browser on the other version gets 4002 and reloads.

### Control messages

| Message | From | When | Carries |
|---|---|---|---|
| `hello` | browser | first frame, within 5 s of opening | the protocol version, the build id, the world id, the name as typed, how to join (Quick Play with an optional mode; a Room by code; or a new public or private Room, with an optional mode that defaults to the server's) and a Resume token or null |
| `away`, `back` | browser | the tab is hidden, or visible again | nothing |
| `leave` | browser | leaving on purpose | nothing; the server frees the Seat at once and closes with 1000 |
| `welcome` | server | the answer to a valid `hello` | the protocol version, the player's own slot (0–15), the Room code, whether it is private, the server Tick, the Match, the roster, the sim tuning and a Resume token, a new one on every `welcome` |
| `match` | server | the Match changed | mode, phase (warm-up, live or scoreboard), Arena, seed, the Tick the phase ends, the score limit, the team scores and the winner |
| `roster` | server | someone joined, left, scored or went away | for each player: slot, name, team, Bot or not, away or not, Eliminations and times eliminated |

Both sides check every field's type and range, ignore unknown keys, and keep only the known fields.

### Binary frames

Every field is little-endian, and byte 0 is the frame type.

| Frame | Type | From | Size | Layout |
|---|---|---|---|---|
| Command | 1 | browser | 6 + 12n bytes, n = 1–8 | the count and the first sequence number (u32), then for each Command: move x and z (i8), yaw (u16), pitch (i16), buttons (u8), the view tick (u32) and its fraction (u8, 1/256 of a Tick) |
| Ping | 2 | browser | 9 B | the browser's time (f64) |
| Snapshot | 16 | server | about 375 B with 16 players, at most 861 B | header: Tick, ack, input queue depth, flags (teleport, input starved), own-state length; the own state (144 B); the player count, then 13 B per player: slot, x and z at 1/256 m, y, yaw, pitch and state bits (crouching, aiming down sights, sidearm out, in play, attacks since the last Snapshot, reloading, Spawn protection); then the events |
| Pong | 17 | server | 14 B | the browser's time echoed, the server Tick (u32) and the fraction of a Tick since it (u8) |

Each event names its target player, then carries:

| Event | Size | Carries |
|---|---|---|
| Hit | 6 B | the attacker, the damage, the direction, and head and lethal flags |
| Elimination | 6 B | the attacker, the cause (attack, fall, Arena edge or other), the weapon and a head flag |
| Respawn, Protection end | 2 B | nothing more |
| Arena edge | 4 B | Ticks left before an Arena-edge Elimination; 0 means back inside |

A Snapshot holds at most 64 events, and any more wait for the next one. An attacker slot of 255 means nobody: world damage, or an Elimination without credit. Coordinates are metres in the shared world frame: x east, z south, y up, from an origin near the Bell Tower, with y = 0 at the Bell Tower plaza.

### Limits

The server drops whatever goes over these limits (token buckets in `packages/server/src/connection.ts`):

| What | Limit |
|---|---|
| A text frame from a browser | 1024 bytes; a bigger one closes with 1009, and text that isn't valid UTF-8 with 1007 |
| A binary frame from a browser | 128 bytes; a bigger one closes with 1009 |
| Any frame | 120 a second, bursts of 30 |
| New Commands | 1 per Tick, bursts of 30 |
| Pings | 2 a second, bursts of 8 |
| `away` and `back` | 2 a second, bursts of 10; `leave` is never dropped |
| Flooding | more than 30 dropped items in each of 5 seconds running closes with 4007 |

A malformed frame closes with 1002. Browsers may only send the close codes 1000 and 3000–4999, so when a browser rejects a frame from the server it reports 1002 to itself but sends 1000. The limit on connections, the per-address limits below and the limits on Rooms are settings (see [Server settings](#server-settings)).

A per-address limit counts everyone behind one address together. One address is an IPv4 address or an IPv6 /64, and an IPv4-mapped IPv6 address counts as its IPv4 address.

| Per address | Default | Over it |
|---|---|---|
| Open sockets | 48 | HTTP 429 at the upgrade |
| New sockets in any 10 s, reconnects included | 32 | HTTP 429 at the upgrade |
| Seats in all Rooms, including Seats kept for players who dropped | 32 | 4008 `seat limit` |
| Open Rooms it created (Quick Play's don't count) | 4, 3 of them private | 4008 `room limit` or `private room limit` |

The Seat limit never refuses a resume or a takeover; the Seat then counts for the address it came back from. Seats restored after a restart count for no address until they are resumed. The socket limit sits above the Seat limit so that reconnecting players aren't refused while their old sockets are still closing, and the new-socket limit equals the Seat limit so that every player behind one address can come back within one 10 s window after a restart or a network blip.

A browser sees an HTTP 429 as a failed connection, 1006: the lobby shows "Connection lost" and the player tries again, and a player in a Room loses one reconnect attempt. When the Seat limit refuses a join, Quick Play or Create, the lobby says "Too many players from your network are already playing. The limit is per network, shared by everyone on the same Wi-Fi or connection. Try again when one of them leaves." When a Room limit refuses Create, the lobby names the limit and points to Quick Play (see [Close codes](#close-codes)).

The defaults let two full Rooms (32 players) play from one address, while no address can hold more than a quarter of the server's 128 Seats. That covers how Purdue's networks look to the server:

- Campus Wi-Fi outside the residence halls (PAL3.0 and eduroam) is NATed to a pool of 48 addresses. A club night of 40 puts about 4–10 players on the busiest one, and a full server playing from one building might put 10–35 on one. The Gaming Lounge in the Co-Rec may be a single address.
- The residence halls have their own network (ResNet), where about 3–7 residents share each IPv4 address, so a dorm floor lands on 1–2 players per address. Most hall devices prefer IPv6, and each hall building seems to use one /64, so if players reach the server over IPv6 (behind Cloudflare, say), a whole building is one address.
- Phones on carrier data and some apartment internet (MetroNet) share addresses with strangers, and a phone hotspot is one address for everyone on it.

The server believes `X-Forwarded-For` only from a socket whose address is in `TRUSTED_PROXIES`. It reads the header from the right, as nginx's `real_ip_recursive` does: the first entry that isn't itself a trusted proxy is the client, and an entry that isn't a bare address (`unknown`, or one with a port) ends the walk at the nearest trusted proxy. When the header holds no address, the server uses Cloudflare's `CF-Connecting-IP`. For an event where more players share one network, raise `MAX_SEATS_PER_IP` and `MAX_JOINS_PER_IP` together, and `MAX_SOCKETS_PER_IP` to about 1.5 times those.

### Names

A name is cleaned first: Unicode NFKC, whitespace collapsed, invisible and control characters removed, and at most 3 combining marks on a letter. It must then be 2–16 characters long. A word filter folds case, accents, look-alike letters and leetspeak, and sees through spacing and camel case. Strong words are refused anywhere in a name, weak words only as whole words. A refused name closes with 4000 ("Couldn't join"). Duplicates within a Room get a number, such as `Sam (2)`. Names are always shown as text, never as HTML.

### Close codes

| Code | Why | The player sees | Then |
|---|---|---|---|
| 1000 | the session ended with `leave` | "Disconnected" | a card |
| 1002 | a malformed frame | "Connection closed" | a card |
| 1009 | a frame over the size limit | "Connection closed" | a card |
| 1011 | the Room failed on the server | "Server error" | reconnects |
| 1012 | the server is restarting or draining | "Server restarting · Attempt n of 26" | reconnects for about 90 s; the Room usually survives (see [Restarts](#restarts)) |
| 4000 | the `hello` was missing, malformed or late, or the name was refused | "Couldn't join" | a card |
| 4001 | the Seat was resumed in another tab, or this tab came back with an older Resume token while another tab plays in the Seat | "Playing in another tab" | a card |
| 4002 | the protocol version or build doesn't match | "A new version is available" | reloads |
| 4003 | the world id doesn't match | "The map has been updated" | reloads |
| 4004 | the Room is full | "That room is full" | a card with Quick Play |
| 4005 | no Room has that code, or the player's private Room gave its place to a public Room (the reason is `room reclaimed`) | "Room not found" | a card with Quick Play. During a reconnect after joining by Quick Play, "That room closed · Finding another…" and one automatic Quick Play instead |
| 4006 | away, or silent, for 120 s | "Removed for inactivity" | a card with Rejoin |
| 4007 | flooding past the rate limits | "Connection closed" | a card |
| 4008 | the server is at its connection cap or can't open another Room (`server full`), the player's address has created its limit of Rooms (`room limit`, `private room limit`), no private Room is free (`private rooms full`), or the player's address holds its limit of Seats (`seat limit`; see [Limits](#limits)) | "Server full, try again". In the lobby, a refused Create names the limit and points to Quick Play, and `seat limit` says that the limit is per network | a card with Try again |
| anything else, such as 1006 | the network dropped, or the server refused the socket with an HTTP status, such as 429 for a per-address limit | "Connection lost" | reconnects; before the first `welcome`, the lobby shows it and the player tries again |

Every card also offers Back to title. A reload happens at most once a minute, so a stale build can't loop: within that minute, a card with Reload appears instead, whether the player was joining or already in a Room.

## Running it locally

You need Node 24 and pnpm (the repo pins pnpm 12.18.0). From the repo root:

```sh
pnpm install
pnpm server      # the game server, from source, at ws://localhost:8787
pnpm saltline    # the site, at http://localhost:5173
```

`pnpm server` runs `packages/server/src/main.ts` directly and restarts when a file changes. It loads the committed Collision bake, so there is nothing to build first.

Then play in two windows side by side, both at `http://localhost:5173/?server=ws://localhost:8787`:

1. In the first window, choose **Online** on the title screen, type a name, and choose **Create room** (or **Quick Play**).
2. In the second window, choose **Online** and type another name over the one filled in. Then either choose **Quick Play**, which joins the fullest public Room (the first window's, if it is public), or type the first window's Room code under "Join with a code" and choose **Join**.

Good to know:

- Use two windows rather than two tabs of one window: a hidden tab counts as away, and its player stands still. Give each window its own name: windows of one browser profile share the stored Resume tokens, so joining the first window's Room by its code under the same name takes that window's Seat over (4001).
- The site doesn't know where the game server is unless told: without `?server=` (or a build made with `VITE_GAME_SERVER_URL`), joining says "Online play is not set up on this site."
- **Copy link** gives `…/?room=CODE`, without `?server=`. Locally, add it back: `http://localhost:5173/?server=ws://localhost:8787&room=CODE`. `?room=` fills in the code and opens the lobby; it never joins by itself.
- The server fills each Room with Bots up to 8 players. `BOT_FILL=0 pnpm server` gives a Room with just the two of you. Any other [server setting](#server-settings) can be set the same way, or in `packages/server/.env`.
- `?lag=150&jitter=20` adds a simulated round trip and jitter in the browser (at most 2000 ms and 1000 ms). F3 shows the [network overlay](#the-f3-overlay).
- To try the live server from a local site, open `http://localhost:5173/?server=wss://folktown.duckdns.org:8624`; localhost is on its allowed origins. The deployed server speaks only TLS, so `ws://` addresses don't work against it.

### The automated two-window check

`packages/saltline/test/net/check-tabs.mjs` drives the built site in headless Chrome against a real server. Each tab has a browser context of its own, like a player on another machine, so the tabs share no saved name or Resume token. The first tab uses Quick Play, the second joins by code, and both walk and check that they see each other in the right place with the right nameplate. Then the first leaves, and a third tab creates a public FFA Room. At the end the second and third tabs close the way a player's tab does (the page sends `leave` and closes with 1000), so the server frees their Seats and a later run against it starts clean: within 5 s, the server's `/healthz` must count two fewer players. Against a live server, where other people come and go, a count that hasn't dropped gets 5 s more and then counts as inconclusive, not as a failure. It also checks the round trips: the lowest pong must be under 50 ms, and once a tab has gone 2 s without a long task, its smoothed round trip must come under 50 ms within 3 s more. The smoothed round trip starts at the lowest of the first 5 pongs, so the slow first frames of a tab that loads cold don't hold it up. The check exits 1 on any failure (`MODE=perf` runs a performance variant). From the repo root:

```sh
pnpm --filter @folktown/saltline build
SERVER_PORT=9141 BOT_FILL=0 ALLOWED_ORIGINS=http://127.0.0.1:9142 pnpm server
# in a second terminal:
SERVER=ws://127.0.0.1:9141 WEB_PORT=9142 DIST=packages/saltline/dist tools/hifi/ft-lock.sh node packages/saltline/test/net/check-tabs.mjs
```

`DIST` is relative to the repo root. `tools/hifi/ft-lock.sh` runs a command in one of 6 shared slots, so Chrome and Vite jobs on one machine don't pile up. For up to 16 tabs in one Room, use [`pnpm net:tabs`](#pnpm-nettabs).

Two more modes:

- `URL=<page>` opens a deployed site, such as the branch preview, instead of serving `DIST`, and adds no `?server=`, so the tabs reach the game server that build was made for. The live server tops Rooms up with Bots, so the tabs find each other by Seat and name, a walk that a Bot interrupts runs again, and the round-trip checks allow for the internet (150 ms instead of 50). The report adds each tab's load and join times and its sockets' addresses.
- `WATCH=<minutes>` keeps one tab in a Quick Play Room for that long, for example while the server restarts under it. Every 250 ms it reads the connection's phase, the banner and card, the close code, the Room and Seat, and the player's team and score, and logs each change with its time, on stderr and in the report; with `SHOT` set, it also takes a screenshot at the start and at each change of phase. If the connection is down when the time is up, it waits up to 3 minutes for it to come back. With `WATCH_AFTER=<seconds>`, the watch ends that long after the tab's latest return from a drop instead. It passes when the connection came back by itself after every drop, and the report gives each drop's close code (1012 for a drain, 1006 for a cut), what the tab showed, how long the rejoin took, whether it kept its Room and Seat, and the team and score before and after. At the end the tab leaves the way a player's closing tab does, with `leave` and a 1000 close, and the report notes the phase it left from and the phase it ended in.

To watch a deploy from a player's Seat, for example:

```sh
URL=https://folktown.vercel.app/ WATCH=10 tools/hifi/ft-lock.sh node packages/saltline/test/net/check-tabs.mjs
```

## Deploying to DanBot Hosting

### Where it runs

DanBot Hosting runs a Pterodactyl panel. The game server is the "AIO" server on the donator node Dono-03 (`dono-03.danbot.host`, 82.38.134.56), set up by DanBot staff. It has one allocated port, 8624, and no port 80 or 443. Its startup command is `node server.mjs` on a Node 26 image, and its files live in `/home/container`. The bundle runs on Node 20.12 or later and refuses to start on anything older. Its CPU is shared with other servers: the core is slow, the hypervisor gives 10–13% of the machine's CPU time to other guests (steal), and a typical Tick takes about 15 times as long as on an Apple M5 Pro, mostly in sending to the sockets (TLS writes). That misses the Tick budgets without spoiling play (`docs/known-gaps.md`, row 103).

### Routes

`TLS_ROUTE` in `.env.deploy` says how players reach the server:

| Route | Players connect to | TLS | State |
|---|---|---|---|
| `none` | `ws://dono-03.danbot.host:8624` | none, so only `http` pages (a local site) can use it | the first deploy |
| `direct` | `wss://folktown.duckdns.org:8624` | the server holds a Let's Encrypt certificate for its DuckDNS name | now |
| `cloudflare` | `wss://play.<domain>`, on port 443 | Cloudflare at the edge, and a Cloudflare origin certificate on the server; an Origin Rule rewrites the port to 8624 | the target, once the domain exists |
| `domains` | `wss://play.<domain>` | DanBot's Domains tab, whose proxy holds the certificate | the fallback |

An `https` page can only open `wss://` connections, so the site needs `direct`, `cloudflare` or `domains`.

### The DuckDNS route (now)

- `folktown.duckdns.org` is a free DuckDNS name in the owner's account, pointing at 82.38.134.56.
- The certificate is a Let's Encrypt ECDSA certificate (issuer YE2). The server sends the full chain up to ISRG Root X1, so browsers and the macOS, Node and curl trust stores all accept it.
- It was issued through a DNS challenge, because DanBot gives only the one port: HTTP-01, TLS-ALPN-01 and IP-address certificates are all impossible there. With acme.sh:

  ```sh
  DuckDNS_Token=<token> acme.sh --issue --dns dns_duckdns -d folktown.duckdns.org --server letsencrypt --keylength ec-256
  ```

- The files are in `~/.acme.sh/folktown.duckdns.org_ecc/`: `fullchain.cer` and `folktown.duckdns.org.key`. `.env.deploy` points `ORIGIN_CERT_PATH` and `ORIGIN_KEY_PATH` at them, with `TLS_ROUTE=direct` and `GAME_SERVER_HOST=folktown.duckdns.org`. The deploy uploads them as `origin-cert.pem` and `origin-key.pem` and sets the server's `TLS_CERT_FILE` and `TLS_KEY_FILE`.
- **Renewal is by hand.** The certificate expires on 2 March 2027. Renew it between 30 January and 1 February 2027, then deploy, because the server only loads a new certificate when it is deployed:

  ```sh
  acme.sh --renew -d folktown.duckdns.org --ecc
  pnpm deploy:server
  ```

- The deploy refuses an expired certificate, or one that doesn't cover `GAME_SERVER_HOST`, and warns from 30 days before the expiry. On this route it also warns about a certificate from Cloudflare's origin CA, which browsers don't trust. The key file has rules of its own (see [`.env.deploy`](#envdeploy)). `pnpm net:setup` leaves the direct route alone, since it is set up by hand.

### Allowed origins

The server accepts a WebSocket only from listed page origins; a request with no Origin header, as from a tool, is allowed. `.env.deploy` sets `ALLOWED_ORIGINS` explicitly:

- `https://folktown.vercel.app`
- `https://folktown-git-dev-rithvikpkx-7614s-projects.vercel.app` (the `dev` branch preview)
- `https://folktown-git-multiplayer-rithvikpkx-7614s-projects.vercel.app` (the old `multiplayer` branch preview)
- `https://folktown.rithvik.si`
- `http://localhost:5173`, `http://127.0.0.1:5173`, `http://localhost:4173` and `http://127.0.0.1:4173`

Online play is tested on the `dev` branch before it reaches `main`. The `multiplayer` branch was deleted after the merge, and its preview still runs an older world, so it can't play online; its entry can come off the list at the next deploy.

Without `ALLOWED_ORIGINS`, the deploy would use the server's defaults, `ALLOWED_ORIGINS_EXTRA` and the site at the parent domain of `GAME_SERVER_HOST` (`https://<domain>` and `https://www.<domain>` for `play.<domain>`). A name under a shared dynamic-DNS or tunnel domain, such as `duckdns.org`, has no such site, so none is added; the list here is explicit so that it includes the branch preview. Other branches' previews and Vercel's per-commit preview addresses aren't on the live server's list, so it refuses them on purpose. The dev server and the test servers allow every preview of the project (`https://folktown-*-rithvikpkx-7614s-projects.vercel.app`), so any branch's preview can play online on [a test server](#test-servers). In an entry, `*` stands for a run of letters, digits and dashes. `pnpm net:setup` never writes `ALLOWED_ORIGINS`: given the Vercel project's address in stage 7, it adds `https://<project>-*-<team>.vercel.app` to `ALLOWED_ORIGINS_EXTRA`, which lets in every preview of the project, but also any Vercel address that fits, whoever owns it (`docs/known-gaps.md`, row 104).

### The site build

`vercel.json` builds the site with `VITE_GAME_SERVER_URL=${VITE_GAME_SERVER_URL:-wss://folktown.duckdns.org:8624} node tools/net/site-build.mjs`. That script does three things, after refusing to build while a terrain pack is out of step with its PNG (`node tools/terrain-pack.mjs --check`):

- **Production** (`main`) is built with `VITE_GAME_SERVER_URL`: the one set in the Vercel dashboard for Production, else the DuckDNS address. Stage 7 of `pnpm net:setup` walks through setting that variable, so changing the address needs no code change: set the variable and redeploy the site. The production site ignores `?server=` on the page address (see [Page address flags](#page-address-flags)).
- **A preview** (every other branch) never talks to the live server. It is built with the servers listed in `tools/net/test-servers.json` (`VITE_GAME_SERVERS`), and its page joins whichever of them runs its own build (see [Test servers](#test-servers)). A `VITE_GAME_SERVER_URL` set for Preview in the dashboard is ignored; `VITE_GAME_SERVER_URL_PREVIEW` there pins every preview to one server instead.
- **The game server** is built from the same commit and served by the site at `/server/server.mjs`. `/server/manifest.json` lists it with the Collision bake the site already serves, each file with its SHA-256 and size, plus the `version`, the `world` and the `commit`. The version is `site-` and 12 hex digits made from the bundle's and the bake's contents, so a push that changes neither keeps the version. The dev server and the test servers take their builds from this list.

Vercel builds production from the `main` branch and a preview from every branch, one deployment per push. The free (Hobby) plan allows 100 deployments a day across all branches, so commit in logical steps and push them together (the Hazards in [merging-multiplayer.md](merging-multiplayer.md#hazards)). `vercel.json` also serves the hashed build files under `/assets/` with `Cache-Control: public, max-age=31536000, immutable`, so return visits take them from the browser's cache without asking again. Their names change whenever their contents do, and the page itself is still checked on every visit, so a new deploy shows at once.

### First-time setup: `pnpm net:setup`

`tools/net/danbot-setup.sh` is a wizard. It walks a person through the DanBot panel, Cloudflare and Vercel, and saves what it learns in `.env.deploy`. It remembers saved values, so it can be stopped with Ctrl-C and run again. Its stages:

1. DanBot: the panel's API key and the server.
2. DanBot: the startup command and the Node image.
3. DanBot: the server's limits and the round trip to it.
4. The domain, or none yet.
5. The DNS record and port rule in Cloudflare, or the Domains tab.
6. The Cloudflare origin certificate and the SSL mode.
7. Vercel: the game server's address.
8. Deploy, then check the whole path.

Without a domain it skips stages 5 to 7. On the direct route, stages 5 and 6 don't apply and it leaves the domain alone.

### `.env.deploy`

It lives at the repo root, is gitignored and has mode 600. Environment variables with the same names win over it.

| Key | What |
|---|---|
| `DBH_PANEL_URL`, `DBH_API_KEY`, `DBH_SERVER_ID` | the panel, its client API key (never printed) and the server |
| `GAME_SERVER_HOST` | the server's hostname: `folktown.duckdns.org` now, `play.<domain>` later |
| `TLS_ROUTE` | `none`, `direct`, `cloudflare` or `domains` |
| `ORIGIN_CERT_PATH`, `ORIGIN_KEY_PATH` | the certificate and key the server serves, on the `direct` and `cloudflare` routes. Keep them outside the repo: before any panel request, the deploy refuses a key inside this checkout, its main checkout or the checkout holding the settings file (following symlinks), and warns when others can read the key (`chmod 600` it). The wizard asks for each path again until it names a file outside the repo, and saves the real path |
| `METRICS_TOKEN` | the bearer token for `/metrics` |
| `ALLOWED_ORIGINS` | the exact list of site origins, used as it is |
| `ALLOWED_ORIGINS_EXTRA` | more origins, used only when `ALLOWED_ORIGINS` is unset |
| `EXTRA_TRUSTED_PROXIES` | more proxy addresses whose `X-Forwarded-For` the server believes |
| `CLOUDFLARE_IPS_URL` | where to fetch Cloudflare's address ranges |
| `SERVER_ENV_<KEY>` | any [server setting](#server-settings), written into the server's `.env` as `<KEY>` |

On the `cloudflare` and `domains` routes, the deploy also trusts Cloudflare's published address ranges (fetched, with a built-in list as a fallback), so the per-address limits see players' real addresses.

### Deploying: `pnpm deploy:server`

`tools/net/deploy-danbot.mjs` deploys through the panel's client API:

1. It builds `packages/server` into `dist/server.mjs` and checks the collision files. Before any panel call, it checks that the bundle reports the version it was built as (with `--skip-build` or `--bundle`, the one in `build.json` beside it, or `--expect-version`), and refuses a bundle that doesn't.
2. It reads the server's startup settings, which give its type (AIO or Node.js) and the bundle's file name, and sets the startup variable where it can be edited.
3. It uploads the bundle and the collision files, plus `package.json` where the type needs one.
4. It writes the server's `.env`: allowed origins, trusted proxies, the metrics token, the TLS files and any `SERVER_ENV_` settings. The AIO startup command runs without a shell, so `VAR=value node …` can't work there. Edits made to that `.env` on the panel are lost at the next deploy. If the deploy fails after it has begun changing the startup variable or the files, and before the `.env` is written, it says the server's files may be half-updated: the running process isn't affected, but deploy again before it restarts.
5. It sends `drain` on the console and waits up to 10 s for the old process to exit. The panel normally starts the server again by itself, because it counts a clean exit as a crash. On the AIO server there's usually no sign of that within 3 s, since the new process takes about 10 s to answer and the panel's state can lag by up to 20 s, so step 6 usually sends "start" as well. If nothing answered `/healthz` before the drain, as on a first deploy to a bare AIO server that shows only a bash prompt, it warns that it can't watch the old process exit and goes by the panel's state, which can be 20 s old.
6. If there's no sign of the server starting again 3 s after the old process exits, it sends the power signal "start", which the panel ignores unless the server is stopped, so the server never starts twice. An old process that ignores `drain` is force-stopped and started again on an AIO server, and restarted on a Node.js one. Without `/healthz` to watch, a server counts as ignoring `drain` when a panel read past those 20 s still shows it running with its uptime grown, so it is force-stopped and started about 21 s in.
7. It polls `/healthz` until the new version answers, on Node 20.12 or later. A new process on another version fails the deploy, with a pointer to the panel's Startup tab (`STARTUP_CMD` or `BOT_JS_FILE`) or the build. The deploy force-stops and starts the server at most once, 45 s into this step, and only when the process that got `drain` still answers or the server is stuck stopping with nothing answering. When nothing answered before the drain, it can't tell that process from a new one, so it never force-stops one that answers: a server still on the old version ends the deploy with "It still reports version …" once `--timeout` runs out.

A deploy that finds the panel showing the server stopping or starting (soon after a force-stop, say; the panel's state can be 20 s old) drains it as usual if `/healthz` answers. Otherwise it waits up to 30 s for the server to go offline, answer or show a fresh state, and force-stops and starts one that is still stopping with nothing answering.

Deploy from a clean tree. A deploy's own build is versioned `<short sha>-<UTC yyyymmddhhmmss>`, with `-dirty` after the sha when the tree has changes, untracked files included. With `--skip-build` or `--bundle`, the bundle keeps the version it was built with (`pnpm --filter @folktown/server build` gives the short sha alone).

Every deploy restarts the server, and the Rooms survive it (see [Restarts](#restarts)). The drain in step 5 saves them to `rooms-state.json` in `/home/container`, the new process restores them, and players carry on in their Room, Seat and score after about 12 s of "Server restarting". About 2 s of that is the drain, and the other 10 s or so is the panel starting the server again after the old process exits: it builds a new container, and the AIO image waits 3 s and prints its tools' versions before it starts node. The deploy tool can't make that wait shorter. For the restore, the new process must start well within 120 s of the drain, and nothing may delete `rooms-state.json` in between. If the old process has to be force-stopped without draining, the Rooms come back from the autosave's last save instead, as after a crash (see [Restarts](#restarts)): players see "Reconnecting" rather than "Server restarting" and lose the last few seconds of play. That needs the old process to have run normally until the force-stop; a hung one saved nothing after it hung. A deploy that changes the Collision bake ends the Matches anyway, because the new server won't use a state file from another world. One that changes the protocol version makes browsers reload (4002). The Rooms are still restored, and the reload is designed to keep the Seat: the page opens the lobby on the player's Room with the tab's name filled in, and choosing Join there within the 60 s hold resumes it (not yet tested end to end).

Versions of the deploy tool before `8cdaaf9` sent the power signal "restart" when they saw no sign of the server coming back within 10 s of the drain. On the AIO server, that began the same 10-minute wait as the panel's Restart button (see [Operating the server](#operating-the-server)), after which the panel force-stopped the server without saving the Rooms. The tool now never sends "restart" to an AIO server.

Options: `--dry-run` (print each panel request instead of sending it, and simulate the answers), `--type aio|nodejs` (with `--dry-run`: the server type to simulate, AIO by default), `--skip-build`, `--bundle FILE`, `--expect-version V`, `--collision-dir DIR`, `--direct` (check health straight at the node), `--health-url URL`, `--timeout S` (default 120), `--env-file FILE` and `-h`. Exit codes: 0 done, 1 failed, 2 bad arguments.

The script also has small helper commands, mostly for the wizard (see `node tools/net/deploy-danbot.mjs --help`): `check`, `info`, `configure [--check]`, `get FIELD` (`address`, `port`, `ipv4`, `ws-url`, `play-url`, `type`, `state`, `node`, `entry` or `console-url`), `parse-id`, `health [--direct | --url URL]`, `probe [--host H] [--dns-only]`, `ns-check`, `cert-check`, `rtt`, `ws-check [--url URL] [--origin O | none]` and `local-path [--base DIR] PATH` (where a file really is, refusing one inside the repo).

### Operating the server

The panel's console page (`node tools/net/deploy-danbot.mjs get console-url` prints its address) takes these commands:

| Command | What it does |
|---|---|
| `status` | prints one line: the version, Node's version, uptime, memory, Tick times over the last 3600 Ticks (average, p50 and p99), late and skipped Ticks since the server started, Rooms, players, connections, and whether it is draining; then, while the autosave runs, a line on it (see [Restarts](#restarts)) |
| `rooms` | prints one line per Room, or "no rooms" |
| `drain` (or `stop`) | refuses new connections (503), stops the Ticks, saves the Rooms that have people in them to the state file (see [Restarts](#restarts)), closes every socket with 1012 so browsers try to reconnect, and exits within 5 s |

Anything else prints "unknown command …; try status, rooms or drain". SIGTERM and SIGINT drain too.

On DanBot's AIO server, don't use the panel's Stop or Restart button. The game server never gets the signal they send (on that image, bash is the container's first process, and it drops the signal), so the panel waits 10 minutes, then force-stops the server. Play carries on during the wait, and the autosave keeps the state file a few seconds old, so after a Restart the Rooms come back as after a crash (see [Restarts](#restarts)): players see "Reconnecting" and lose the last few seconds. To update the server, deploy. To restart it, type `stop` on the console: the server saves the Rooms and exits, and the panel starts it again in about 10 s (if the panel already did that less than a minute ago, press Start). If Stop or Restart was pressed by mistake, typing `stop` on the console ends the wait at once and saves the Rooms. After a Stop, press Start soon: the Rooms come back only if the new process starts within 120 s of the save.

`/healthz` is public:

```sh
curl https://folktown.duckdns.org:8624/healthz
# {"ok":true,"version":"…","node":"v26.13.1","world":"7c470831…","startedAt":…,"uptimeS":…,"rooms":0,"players":0,"connections":0}
```

`/metrics` needs the token, and answers 404 when `METRICS_TOKEN` is empty. It reports the late and skipped Ticks since the server started, the Tick statistics over the last 3600 Ticks (average, p50, p99 and maximum), and where that time goes, split into `sim` (the players, lag-compensated attacks and the Match), `bots`, `snapshots` (building and encoding), `sends` (frames to sockets) and `other`, each with its average, p99 and maximum and its mean over the slowest 1% of Ticks. With the same four figures, `cpu` and `offCpu` split each Tick another way: the process's CPU time during it (every thread's, so GC counts too) and the rest of it, a lower bound on its time off a CPU. `cpuUser` and `cpuSystem` split `cpu` the way the kernel counts it: time running the server's own code (JavaScript, GC, TLS encryption) and time in the kernel on its behalf (socket writes, page faults). Linux divides CPU time between the two by sampling at its timer interrupts, so only their averages are sound. On a VM whose kernel doesn't take steal out of task time (DanBot's doesn't), time the hypervisor steals while the server is running counts in `cpu` too. Over the last whole minute, it reports the event-loop delay, the GC pauses and how busy the event loop was, and, where Linux shows them, the main thread's time running and waiting for a CPU, the CPU use, quota and throttling of the server's cgroup (in a container, the container's; a quota set on a parent cgroup isn't seen), the CPU pressure in that cgroup and on the machine, and the shares of the machine's CPU time that the hypervisor took for other guests (steal), that went to interrupts (irq and softirq) and that were idle. `host` names the machine, read once at start: the CPU model and speed, how many CPUs the OS shows and how many Node reckons usable, the OS, kernel release and architecture, Node's version, and, where Linux shows them, the clock source and whether the kernel's command line has `no-steal-acc`. It also reports traffic, connections, refusals and closes, Room errors, private Rooms that gave their place away, memory (RSS and heap), players, sockets, and a line per Room:

```sh
curl -H "Authorization: Bearer <token>" https://folktown.duckdns.org:8624/metrics
```

In the traffic figures, `dropped` counts the items the rate limits have dropped since the server started, and `drops` splits them by limit: `frames`, `commands`, `pings` and `control` (`away` and `back`). Its `afterGap` counts the drops of every kind that came within 250 ms of a frame that ended 250 ms or more of silence on its socket. That is what the backlog after a network stall looks like (`docs/known-gaps.md`, row 107); a steady flood, or a client that sends too fast, shows 0 there.

Once a minute the server also logs a `metrics:` line: the Tick figures, each phase's average and slow-Tick mean (`phases avg/slow ms: sim …, bots …, snapshots …, sends …, other …`), the Tick's time on and off the CPU (`on-CPU avg/p99/slow … ms (avg/slow: user …, sys …), off-CPU … ms`), the Rooms, players and connections, traffic in and out, the rate limits' drops since the start with the nonzero counts by limit and after a gap (`dropped 1298 (frames 1298, after a gap 1298)`, or `dropped 0`), refusals, the event-loop delay and the GC pauses, then the minute's CPU figures from `/metrics` (`elu`, the main thread, `cgroup`, `CPU pressure`, `host CPU pressure` and `host CPU steal …`). A figure that can't be read is marked `unavailable` (`on-CPU unavailable`, `host CPU unavailable` and so on). At startup, after its version line, the server logs the machine it runs on: `host: <CPU model> at 2450 MHz, 2 CPUs (2 usable), Linux <kernel release> x64, Node v…, clocksource kvm-clock, no-steal-acc no`. The clock source and `no-steal-acc` appear only where they can be read, so not on macOS. On DanBot the line ends `no-steal-acc no`, which only says the kernel wasn't started with that flag: its kernel still bills steal to the running task (see `/metrics` above).

### Rolling back

Rolling back means deploying an older commit:

```sh
git switch --detach <commit>
pnpm deploy:server
git switch multiplayer
```

The server and the site must agree on the protocol version and the Collision bake, or browsers get 4002 or 4003. If the rollback crosses a change to either, roll the site back too, by promoting the matching older deployment in Vercel. If the server sets `CLIENT_BUILDS`, the site's build id must also be on that list. A rollback keeps the Rooms as a deploy does, because any server version restores a state file of the same format and world. A rollback across a change to the Collision bake, or to a build from before the state file (commit `738e233`), ends the Matches in progress.

A rollback to a commit before `8cdaaf9` runs that commit's deploy tool, which can send "restart" to the AIO server (see [Deploying](#deploying-pnpm-deployserver)). If its log says `sent "restart"`, type `stop` on the console at once: that ends the panel's wait and saves the Rooms.

### Moving to FolkTown's own domain

1. Buy the domain and put its DNS on Cloudflare.
2. Run `pnpm net:setup` and enter the domain at stage 4. It sets up the `cloudflare` route: the `play.<domain>` record, the port rule and a Cloudflare origin certificate.
3. In the Vercel dashboard, set `VITE_GAME_SERVER_URL` to `wss://play.<domain>` for Production and Preview (stage 7 of the wizard walks through it; no code change is needed), and add the new site origins to `ALLOWED_ORIGINS` in `.env.deploy`.
4. Run `pnpm deploy:server`, then redeploy the site.
5. Retire the DuckDNS name and its certificate.

### The dev server

The `dev` branch has a game server of its own, so merging into `dev` needs nobody to deploy anything:

- It is the "Dev Server" in the DanBot panel (`af2d7cbd`, node Dono-01, `dono-01.danbot.host:2089`, 82.38.134.68).
- Its startup command is `node follow.mjs`, which is `tools/net/follow-site.mjs`. That program runs the game server as a child process and follows the `dev` preview (`FOLLOW_SITE` in the server's `.env`):
  1. Every 20 s it reads the preview's `/server/manifest.json`.
  2. When the version there is another one, it downloads the files that changed and checks each against the list's SHA-256 and size.
  3. It sends the game server `drain` (the Rooms are saved, see [Restarts](#restarts)), swaps the files and starts it again. Players see "Server restarting" and carry on.
  4. A build that does not stay up for 30 s is taken back out, the one before it runs again, and that version is left alone until the preview has another.
- After every start it compares the files it has with the list's. So a build deployed by hand runs for one look, then the preview's build replaces it.
- A push to `dev` therefore reaches the server about a minute after Vercel finishes the preview. A push that changes neither the server's code nor the bake does not restart it.
- Whoever can push to `dev` runs code on this server. It holds no key to the panel.

On the console, `follow` prints what the follower is doing (the site, the version, the last look and the last swap), `stop` or `drain` saves the Rooms and ends both processes (the panel starts them again), and anything else goes to the game server.

The first deploy, and any later change to its settings or certificate, is `node tools/net/deploy-danbot.mjs --env-file <.env.deploy.dev>`. That file holds `DBH_SERVER_ID`, `FOLLOW_SITE`, `FOLLOW_INTERVAL_S`, `ALLOWED_ORIGINS` and the TLS settings; with `FOLLOW_SITE` set, the deploy uploads `follow.mjs` and makes it the startup command.

Its address is `wss://folktown-dev.duckdns.org:2089`. `folktown-dev.duckdns.org` points at its node (82.38.134.68; the live server's name points at another node), and one certificate for that name serves every port there, so the test servers on that node use it too. The certificate was issued on 5 December 2026 and runs out on 6 March 2027. To renew it:

```sh
acme.sh --renew -d folktown-dev.duckdns.org --ecc
pnpm test-server deploy --env-file <.env.deploy.pool.dev>   # every listed server on that node, the dev server included
```

If the dev server is ever out of use, a test server can hold `dev`, claimed by hand since `up` gives `dev` no test server of its own: `git push origin origin/dev:refs/test-servers/t4/folktown-git-dev-rithvikpkx-7614s-projects.vercel.app`. The `dev` preview then plays on `t4`, as it did on 5 December before the certificate existed. A sweep never removes that claim; give it back with `pnpm test-server down --slot t4`.

### Test servers

Any branch can have a game server while it is being tested, without the panel key and without waiting for anybody:

```sh
git push -u origin my-branch       # the preview has to exist
pnpm test-server up                # claim a free server and wait until it runs this branch's build
pnpm test-server status            # who holds which server, and what each one runs
pnpm test-server down              # give it back
```

- `up` takes a few minutes the first time: Vercel builds the preview, then the server downloads the build. It ends with "Ready: … Open https://… and play online." Later pushes need nothing: the server takes each new build about a minute after Vercel finishes it.
- **A branch whose game server and world are the same as `dev`'s needs no server.** Its preview's page already finds a server that runs that build, and `up` says so and takes nothing. Only a branch that changes the bake or the server's code needs its own.
- `down` gives the server back. Do it when the testing is done or the branch is merged. `up` also gives back, before it claims, every server whose branch is merged into `dev` or `main` or is gone (`pnpm test-server sweep` does only that).
- If every server is taken, `up` says who holds them; `pnpm test-server down --slot t2` frees one.
- A page that finds no server on its build says "No game server runs this branch's build yet", with the command.

**Agents:** when the person you work with wants to try a branch online, or you have pushed a branch that changes the map's colliders or the server, ask them whether to start a test server, and run `pnpm test-server up` if they say yes. When they are done, or the branch is merged into `dev` or `main`, run `pnpm test-server down`.

How it works:

| Part | What it does |
|---|---|
| `tools/net/test-servers.json` | lists the servers: a slot name, the address and the panel id of each. `dev` follows the `dev` branch for good; `t1` to `t10` can be claimed, in the file's order |
| a claim | a ref in the repository: `refs/test-servers/<slot>/<the branch preview's host>`. `up` pushes it and `down` deletes it, so whoever can push to the repository can claim. Refs outside `refs/heads` build nothing on Vercel and show nowhere on GitHub; `git ls-remote origin 'refs/test-servers/*'` lists them |
| the server | runs `follow.mjs` with `FOLLOW_SLOT`. Every 20 s it reads its slot's claim from GitHub, without a login, the way `git ls-remote` does. With a claim it follows that preview exactly as the dev server follows `dev`; without one it runs no game server and answers `/healthz` itself with `"idle": true` |
| the page | a preview's page reads its own `/server/manifest.json`, asks every listed server's `/healthz` what it runs, and joins the first one on its version (`packages/saltline/src/net/servers.js`). No address is set anywhere per branch |

Rules the parts keep:

- A server only follows hosts that fit `folktown-*-rithvikpkx-7614s-projects.vercel.app`, the project's previews (`FOLLOW_SITES`). A claim that names any other host is ignored.
- Two claims on one slot can only come from two people claiming in the same moment. Everybody reads the first host in the alphabet as the holder, and the other one's `up` moves to the next free server.
- While GitHub or the preview can't be read, a server keeps what it runs.
- A first build that does not stay up leaves the server idle, and `/healthz` and `status` say which version failed.

There are ten test servers. `t5` to `t10` are on Dono-01, the dev server's node, behind its name and certificate: `wss://folktown-dev.duckdns.org` on ports 8760, 7921, 7365, 2374, 8503 and 9882. `t1` to `t4` are on Dono-03, the live server's node, behind the live server's name and certificate: `wss://folktown.duckdns.org` on ports 4553, 5466, 1881 and 2447. `up` takes the first free server in the order of `tools/net/test-servers.json`, which lists `t5` to `t10` first, because a Room of testers on Dono-03 costs the live server some of its CPU. They run all the time; an idle one is one small Node process.

For whoever holds the panel key:

- `pnpm test-server deploy --env-file <file>` puts the follower and the settings on every listed server under that file's `GAME_SERVER_HOST` (or on the slots named with `--slot`). There is one settings file per node: `.env.deploy.pool` for Dono-03 (`t1` to `t4`) and `.env.deploy.pool.dev` for Dono-01 (`t5` to `t10` and the dev server). Each holds the panel key, the TLS settings and `ALLOWED_ORIGINS`; the command sets `DBH_SERVER_ID` and what to follow (`FOLLOW_SLOT`, `FOLLOW_CLAIMS` and `FOLLOW_SITES`, or `FOLLOW_SITE` for the dev server) for each server. Run it again after a change to `follow-site.mjs` and after every certificate renewal.
- To add a server, add it to `tools/net/test-servers.json` and deploy it. Four servers in the account are left alone: the two that hold Minecraft worlds (`ffa0094d` on Dono-03 and `f979371e` on Dono-01), the suspended one on Dono-02, and `4118f6ae` on Dono-01, which is empty but was marked suspended by its name when the list was made.
- A test server's console takes the same commands as the dev server's.

## The F3 overlay

Once a session is online, F3 toggles the network overlay; `?netdebug` opens it on load. It refreshes four times a second and shows a dash for anything not known yet.

| Row | Shows |
|---|---|
| RTT | the round trip, from pings |
| Jitter | the variation in Snapshot arrival times (RFC 3550) |
| Interp delay | how far behind the newest Snapshot other players are drawn |
| Snapshots | Snapshots received per second |
| Prediction error | how far the predicted player was from the server's state at the last Snapshot |
| Error p99 | the 99th percentile of that error |
| Corrections | Snapshots whose own state differed from the prediction |
| Snaps | corrections that snapped rather than blended: a teleport, or more than 2 m |
| Underruns | times interpolation ran out of Snapshots and extrapolated |
| Server tick | the estimated server Tick now |
| Input queue | this player's Commands waiting on the server |
| Queue target | the depth the clock aims for |
| Dilation | how fast the client clock runs to reach the target (up to ±3%) |
| Skipped ticks | ticks skipped to drop a backlog |
| Bytes in, Bytes out | traffic per second |
| Netcode / frame | the netcode's cost per frame |
| Remote posing | the cost per frame of posing the other players |
| Remote players | how many other players are drawn |
| Last rewind | the estimated rewind of this player's last attack |

## Tuning knobs

### Server settings

The server reads its settings from the environment, then from a `.env` file in its base folder, then from the defaults below. The base folder is the bundle's own folder (`/home/container` on DanBot), or the working directory when running from source (`packages/server` for `pnpm server`). On DanBot, put a setting in `.env.deploy` as `SERVER_ENV_<KEY>`, because the deploy rewrites the server's `.env`. The server refuses to start on a bad value and says why.

| Key | Default | What |
|---|---|---|
| `HOST` | `0.0.0.0` | the address to listen on |
| `SERVER_PORT` | `PORT`, else 8787 | the port; Pterodactyl sets it to the allocated port |
| `ALLOWED_ORIGINS` | the site, the old site and local development | comma-separated page origins; `*` stands for a run of letters, digits and dashes |
| `TRUSTED_PROXIES` | none | addresses or CIDR ranges whose `X-Forwarded-For` is believed |
| `METRICS_TOKEN` | empty | the bearer token for `/metrics`; empty turns `/metrics` off |
| `MAX_CONNECTIONS` | 200 | sockets in all (1–10000); over it, 4008 |
| `MAX_SOCKETS_PER_IP` | 48 | open sockets per address (1–10000); over it, HTTP 429 (see [Limits](#limits)) |
| `MAX_JOINS_PER_IP` | 32 | new sockets per address in any 10 s, reconnects included (1–10000); over it, HTTP 429 |
| `MAX_SEATS_PER_IP` | 32 | Seats one address may hold in all Rooms, including Seats kept for players who dropped (1–10000); over it, 4008 `seat limit`. A resume is never refused |
| `MAX_ROOMS` | 8 | open Rooms (1–1000) |
| `MAX_ROOMS_PER_IP` | 4 | Rooms one address may create (0–1000); Quick Play's don't count, and 0 allows Quick Play only |
| `MAX_PRIVATE_ROOMS_PER_IP` | 3 | private Rooms one address may have open; 0 turns private Rooms off |
| `PUBLIC_ROOM_RESERVE` | 2 | Room places kept for public Rooms |
| `DEFAULT_MODE` | `tdm` | the mode of a new Room when none was asked for (`ffa` or `tdm`): a Room that Quick Play opens for a player who chose Any, or one that a `hello` creates without naming a mode |
| `BOT_FILL` | 8 | players a Room is topped up to with Bots (0–16) |
| `AWAY_TIMEOUT_S` | 120 | seconds away, or silent, before a Seat is freed (10–86400) |
| `HELLO_TIMEOUT_S` | 5 | seconds a socket has to send its `hello` (1–60) |
| `KEEPALIVE_S` | 15 | seconds between keepalive pings (1–300); a socket that misses two is cut |
| `CLIENT_BUILDS` | empty | build ids a `hello` may carry; empty accepts any |
| `COLLISION_DIR` | the base folder if it holds the bake, else the repo's campus folder | the folder holding `collision.bin.gz` and `collision.json` |
| `STATE_FILE` | `rooms-state.json` in the base folder for the bundle; none from source | where a drain and the autosave save the Rooms for the next start to restore (see [Restarts](#restarts)); empty turns both off, and a relative path is taken from the base folder |
| `STATE_SAVE_S` | 5 | seconds between the autosave's saves of the state file while anyone is in a Room (0–60); it also saves within a second of a Seat changing, so a crash loses only the last few seconds; 0 leaves only the drain to save |
| `TLS_CERT_FILE`, `TLS_KEY_FILE` | none | the certificate and key; set both to serve `wss://`, or neither for plain `ws://` |

The default origins are `https://folktown.vercel.app`, `https://folktown.rithvik.si`, and `http://localhost` and `http://127.0.0.1` on ports 5173 and 4173. The shorter hello and keepalive times are for tests; players need the defaults. One address is an IPv4 address or an IPv6 /64, so everyone behind one network address (a campus Wi-Fi network, for example) shares the per-address limits. The defaults let 32 players share one address (see [Limits](#limits)); raise the three together for an event where more do. The live server's `.env.deploy` still sets `SERVER_ENV_MAX_JOINS_PER_IP=20`, from before these defaults. It overrides the default of 32, so 32 players behind one address can't all reconnect within one 10 s window: remove it, or raise it to 32, at the next deploy.

### Site build variables

| Variable | What |
|---|---|
| `VITE_GAME_SERVER_URL` | the game server's `ws://` or `wss://` address |
| `VITE_GAME_SERVERS` | for a preview: the servers its page chooses from, comma-separated (`tools/net/site-build.mjs` sets it from `tools/net/test-servers.json`) |
| `VITE_GAME_SERVER_URL_PREVIEW` | set in the Vercel dashboard to pin every preview to one server instead |
| `VITE_BUILD_ID` | the build id sent in `hello`: 1–64 of `A–Z a–z 0–9 . _ + -`, else `dev` |
| `VITE_AVATAR_URL` | a GLB player model for everyone (see `docs/avatar-contract.md`); without one, the built-in figure |

### Page address flags

| Flag | What |
|---|---|
| `?server=URL` | the game server, overriding the build's. Honoured only in a dev build (`pnpm saltline`), on a page served from `localhost`, `127.0.0.1` or `[::1]`, or when the URL's host is a loopback address. Anywhere else, such as the production site, it is ignored, so a crafted link can't send players to another server |
| `?room=CODE` | fills in a Room code and opens the lobby |
| `?lag=MS&jitter=MS` | a simulated round trip and jitter (at most 2000 and 1000 ms) |
| `?netdebug` | opens the F3 overlay on load |
| `?avatar=URL` | a GLB player model from the same site |

Flags that change the rules, the world or the clock refuse online play, and so do the showcase and bench pages: `massing`, `hot`, `stubs`, `flat`, `level`, `difficulty`, `dt`, `step`, `at`, `arena`, `enemies`, `walk`, `bake`, `show` and `bench`, and `#bench` at the end of the address. Joining then says, for example, "Online play is off with ?level in the address. Remove it and reload." Online play also needs the full campus: a page running any other world says "Online play runs only on the full campus, and this page didn't load it. Reload and try again." Once online play has loaded, `window.__net` gives test tools a read-only view of the session: phase, Room, private or not, own slot, players, remote players, frame time, round trip and the last close code and reason.

### Rules in code

| What | Where | To change it |
|---|---|---|
| Movement and weapon tuning | `DEFAULT_TUNING` in `packages/sim/src/saltline/tuning.ts` | deploy the server; the `welcome` carries the tuning to browsers, and the remote figures follow it too: their clips and clip speeds, their eye heights, and the sprint pose past halfway between the walk and sprint speeds (5.1 m/s by default) |
| Match rules: scores, times, respawn, Spawn protection, the Arena edge, spawns | `DEFAULT_MATCH_RULES` in `packages/sim/src/saltline/match.ts` | deploy the server. The match screens (`packages/saltline/src/net/match-ui.js`) assume a 3 s respawn and 2 s of Spawn protection, so change them together |
| Bot behaviour | `BOT_TUNE` in `packages/sim/src/saltline/bots.ts` | deploy the server |
| Wire limits and timings | `packages/shared/src/net/protocol.ts` | a wire change: bump `PROTOCOL_VERSION`, then deploy the server and the site together |
| Interpolation, the input queue and the clock | the `NetClient` defaults in `packages/netcode/src` | deploy the site |
| Reconnecting | `packages/saltline/src/net/socket.js` | deploy the site |

## Tools

| Command | What it does |
|---|---|
| `pnpm net:bake` | bakes the campus collision and proves the bake matches the game's physics |
| `node tools/net/golden-traces.mjs --check` | checks that the recorded movement traces are current |
| `pnpm net:abuse` | drives every server guard with misbehaving clients |
| `pnpm net:bench` | measures the server's tick cost against its budgets |
| `pnpm net:soak` | rooms of headless bot clients play on a server for a set time |
| `pnpm net:tabs` | real browser tabs play in one Room |
| `pnpm net:checks` | browser checks on a local server: lag, a dropped connection, Seat takeover and hostile names |
| `pnpm net:restart` | a browser check that a player's tab rides out two restarts of a local server, with and without the state file |
| `pnpm net:setup` | the first-time setup wizard (see [above](#first-time-setup-pnpm-netsetup)) |
| `pnpm deploy:server` | deploys the game server (see [above](#deploying-pnpm-deployserver)) |
| `pnpm test-server` | claims, shows and gives back a game server for a branch (see [Test servers](#test-servers)) |
| `pnpm avatar:check` | checks player-model GLBs against the avatar contract |
| `pnpm net:perf` | measures the browser's frame rate and net path in a full Room |
| `pnpm test`, `pnpm lint` | unit, integration and end-to-end tests; Biome and type checks |

### `pnpm net:bake`

`tools/net/collision-bake.mjs` builds Saltline, opens it with `?bake=1` in headless Chrome twice, and checks that both sessions export the same bytes. It then runs seeded probes against the live physics and against the sim's loader of the bake, which must agree within 1 mm: capsule moves, walks, rays, ground heights, line of sight, headroom to stand up from a crouch, and nav cells. It writes `collision.bin.gz` and `collision.json` to `packages/saltline/public/campus/hifi/`. It takes an ft-lock slot itself.

```sh
pnpm net:bake                                  # bake, check and write
node tools/net/collision-bake.mjs --check      # fail unless the committed bake is current
```

Options: `--no-build` (reuse the last build), `--once` (one session, skipping the determinism check), `--probes=N` (default 20000), `--walks=N` (default 500) and `--seed=N`.

A new bake changes the world id, so the server and the site must be deployed together afterwards. Re-record the campus golden trace too, and re-run `packages/server/test/bots.test.ts`, which checks that the WALC atrium and the HSSE Library rotunda in Stewart still join the main nav area.

### Golden traces

`tools/net/golden-traces.mjs` drives Saltline's original player controller over the original physics world with scripted and seeded random episodes, and records the state after every Tick. The sim's port must replay the same Commands within 1e-6 m of every Tick (`packages/sim/test/saltline/determinism.test.ts`). There are three traces: `course` (synthetic terrain with test geometry), `harbour` (the default flat world with a quay) and `campus` (the committed Collision bake, pinned by its sha256).

```sh
node tools/net/golden-traces.mjs                  # record course, harbour and campus
node tools/net/golden-traces.mjs course harbour   # record some of them
node tools/net/golden-traces.mjs --check          # fail unless the fixtures are current
```

Options: `--out=DIR` (default `packages/sim/test/saltline/fixtures/golden`) and `--bake=FILE`. It patches the original game code in memory, never on disk, and needs no Chrome. Re-record after every re-bake.

### `pnpm net:abuse`

`tools/net/abuse.mjs` drives every guard with a misbehaving client and checks the exact close code or HTTP status. After each case it checks that the server is healthy, that its sockets went back to the baseline, that it logged no error, and that its `/metrics` counters moved by exactly what the case caused. Its 31 cases cover HTTP requests and bad upgrades, origins, the `hello` (missing, malformed, wrong world or build, bad names), Rooms (not found, full, limits per address, the public reserve, the server full), modes, Seat takeover and leaving, malformed frames, rate limits and floods, an honest client, movement speed, the attack rate, view ticks, the away timeout, keepalive, Seats, joins and sockets per address, the connection cap, and draining. `--list` names them all.

```sh
pnpm net:abuse                                   # two in-process servers, about 45 s
pnpm net:abuse --spawn                           # the built bundle as two processes
pnpm net:abuse --url wss://folktown.duckdns.org:8624 --metrics-token <token>
```

By default it runs two in-process servers: one with the default limits and a short away timeout, and one with a single Room, a short keepalive and loose join limits, for the cases the first server's limits would block. `--spawn` runs the built bundle as two processes instead (`--bundle FILE`, `--port N`, default 9151, and `--alt-port N`, default 9181). `--url` tests a running server; describe it with `--alt-url`, `--xff`, `--metrics-token`, `--build`, `--origin` and the limit flags (`--max-connections`, `--sockets-per-ip`, `--joins-per-ip`, `--max-rooms`, `--rooms-per-ip` and so on). Against a running server, Room cases wait for this machine's earlier Rooms to close, and counter mismatches only warn, since other people may be connected. Also: `--only a,b`, `--skip a,b`, `-v` (the server's log) and `-h`. Exit codes: 0 all passed or skipped, 1 a case failed, 2 bad arguments. It runs on Node 24 from the repo root.

### `pnpm net:bench`

`tools/net/bench-server.mjs` runs Rooms of 16 Seats in its own process, through the server's own Room registry and ticker, with simulated people who move, aim and attack, and Bots in the other Seats. It reports the tick cost against the budgets: an average tick of at most 1 ms and a p99 of at most 4 ms, late Ticks under 0.1%, under 200 MB for 4 full Rooms, and at most 15 KB/s down per player. Its clock skips idle time, so 5 simulated minutes take seconds, while each Tick's cost is real.

```sh
pnpm net:bench                                   # 4 Rooms × (8 people + 8 Bots), 5 minutes
pnpm net:bench --rooms 4 --people 1 --minutes 1
```

Options: `--rooms N` (4), `--people N` per Room (8; Bots fill the rest), `--minutes M` (5), `--warmup-s S` (5), `--mode tdm|ffa`, `--rules live|default` (`live` skips the warm-up and score limit, so everyone plays the whole run), `--rewind-ms MS` (160; how far back each person aims, so every attack is checked against rewound targets), `--seed N`, `--realtime` (tick on the real clock) and `--json`. For a profile: `node --cpu-prof --cpu-prof-dir=DIR tools/net/bench-server.mjs`. Exit codes: 0 every budget met, 1 a budget missed or a Room failed, 2 bad arguments.

Measured for the release: 4 Rooms of 8 people and 8 Bots averaged 0.22 ms a Tick, with a p99 of 0.79 ms, a maximum of 4.4 ms and no late Ticks. Snapshots averaged 353 B (377 B at most), traffic was 11.3 KB/s down per person, and memory stayed at 65–116 MB.

### `pnpm net:soak`

`tools/net/soak.mjs` fills Rooms with headless bot clients, each the game's own `NetClient` over a real WebSocket, and lets them play for a set time. The bots seek the nearest opponent, strafe, aim and attack in bursts, and now and then jump, crouch, reload and swap weapons. The tool checks the budgets: an average Tick of at most 1 ms and a p99 of at most 4 ms, late Ticks under 0.1%, at most 15 KB/s down and 8 KB/s up per bot, server memory under 200 MB (for runs of up to 64 bots), and a p99 prediction error under 0.25 m. It also checks that every bot is seated within 30 s, stays seated and sees every other bot in its Room, and that no socket closes unexpectedly.

```sh
pnpm net:soak                                    # a local server on port 9151: 4 TDM Rooms × 16 bots, 30 minutes
pnpm net:soak --rooms 1 --clients 8 --minutes 2 --lag 100 --jitter 20
METRICS_TOKEN=<token> pnpm net:soak --server wss://folktown.duckdns.org:8624 --rooms 1 --clients 15 --minutes 15
```

By default it starts a local server from source (`--bundle FILE` for the built bundle, `--port N`, `--bot-fill N`, default 0), trusts the loopback as a proxy so each bot gets its own address, and stops the server at the end. Against a running server, set `METRICS_TOKEN` in the environment (or pass `--metrics-token`, which `ps` shows) to check the budgets only the server can measure (Tick times, late Ticks and memory), and pass `--xff` only if the server trusts this machine as a proxy. Without it, every bot shares this machine's address: the tool paces its connections under the join limit and stops before starting when the run needs more sockets, Seats or Rooms than the limits allow. A soak against the live server takes a real Room, so keep it to one. Other options: `--build ID`, `--origin O`, `--warmup S` (15), `--mode tdm|ffa`, `--fps N` (60), `--no-fight`, `--seed N`, `--json` and `-v`; the comment at the top of the file has the full usage. When the server's `/metrics` can be read (a local run, or a token), each minute's progress line is followed by the server's Tick phases (sim, bots, snapshots, sends and other: average, p99 and slow-Tick mean) and its event-loop delay and GC pauses. Where `/metrics` has them, it also prints the Tick's time on and off the CPU (average, p99 and slow-Tick mean; on-CPU is the process's CPU time, every thread's, so off-CPU is a lower bound), then its user and system parts (`user …, sys …`) from servers that report them, and a CPU line: how busy the event loop was and, on Linux, the main thread's time running and waiting for a CPU, the CPU use of the server's cgroup (in a container, the container's) against its quota and its throttled periods, the CPU pressure in that cgroup and on the machine, and the machine's steal, irq, softirq and idle shares. The summary and `--json` give all of these for the whole run (the CPU figures as `tickCpu` and `serverCpu`). They are information, not checks. The summary also gives the bots' average interpolation delay and Snapshot jitter, sampled every 10th frame (`info.interpDelayMs` and `info.snapshotJitterMs` in `--json`), and the server's rate-limit drops by limit and after a gap; when there were drops, a warning names a probable network stall on the soak machine's side if at least 90% came after a gap, and abuse or a client bug otherwise. A server that reports neither phases nor runtime figures gets one line saying so, and one without the CPU figures prints as before. Exit codes: 0 every check passed, 1 a check failed, 2 bad arguments or a run that can't fit the server's limits. The latest results are in `docs/build-status.md`. Against DanBot today, the Tick checks fail while every check players would notice passes (`docs/known-gaps.md`, row 103).

### `pnpm net:tabs`

`tools/net/tabs.mjs` opens several headless Chrome tabs (2 to 16, default 4) and plays them in one Room. The first tab creates a public Room through the Play Online panel; the others open its invite link together and choose **Join** one at a time. Each tab has a browser context of its own, with its own storage and cache, like a player on another machine. Once every tab is in, each walks forward while the tool samples every tab once a second. It checks that every tab loads the game and joins, sees all the others (in its roster and drawn), keeps drawing frames, keeps the netcode within 0.5 ms per frame and stays in the Room, and that no tab logs a console error.

```sh
pnpm --filter @folktown/saltline build
tools/hifi/ft-lock.sh pnpm net:tabs              # a local server on port 9151: 4 tabs, TDM, 20 s
tools/hifi/ft-lock.sh pnpm net:tabs --tabs 16 --mode ffa
tools/hifi/ft-lock.sh pnpm net:tabs --server wss://folktown.duckdns.org:8624 --web-port 4173
```

By default it serves the build (`--dist DIR`, default `packages/saltline/dist`) on `127.0.0.1` port 9181 (`--web-port N`) and starts a local server from source (`--bundle FILE`, `--port N`, default 9151, and `--bot-fill N`, default 0) that allows the page's origin and raises the join limit, since every tab comes from one address. A running server must allow the page's origin: the live server allows port 4173, hence `--web-port 4173`. Against a running server the tool paces the joins under its join limit (`--joins-per-ip N`, default 32), and a run takes a real Room. Other options: `--seconds S` (20), `--still` (the players stand still), `--quality Q` (the page's `?q=`), `--shots DIR` (a screenshot of every tab at the end), `--headful` and `-v`; the comment at the top of the file has the full usage. It uses Google Chrome from `/Applications`, so it runs on a Mac. Exit codes: 0 every check passed, 1 a check failed, 2 bad arguments.

### `pnpm net:checks`

`tools/net/browser-checks.mjs` runs four checks in headless Chrome against a game server it starts on this machine, never the live one. Each check gets its own Room, with Bots filling it to 8 players, one Arena (`belltower`), a 3 s warm-up and no score limit:

- **lag**: a tab at `?lag=150&jitter=40` joins by Quick Play, opens the F3 overlay as soon as it is seated, reads the round trip every 50 ms for 2 s, and moves for 20 s. Then it goes after the nearest Bot and attacks in taps until the server confirms a hit. It passes when the overlay shows the rewind time, the round trip is near the lag, the p99 prediction correction while moving is under 0.25 m and a hit registers. The round trip must already be 110–270 ms, in both the netcode and the overlay, from the last of the 5 join pongs on. What the tab showed while the join pongs came in is reported but not judged: the tab stalls about 210 ms just after it is seated, so the first pong can read 300–750 ms for about 0.1 s, though the overlay has never shown more than 183 ms.
- **drop**: a tab creates a Room and a second tab joins it to watch. The first attacks Bots, never the watcher, until it scores an Elimination (up to 60 s), so the score it must come back to isn't 0. Then its network is cut for 5 s, with DevTools' offline mode or, if the open socket survives that, a local relay that goes silent, as a failed network would. It passes when the first tab scored before the cut, the reconnect banner shows, the tab comes back to the same Seat and score, and the watcher never sees two copies of the player.
- **takeover**: a second tab of the same browser, sharing its storage, opens the Room's link and joins under the name the lobby fills in, the first tab's. It must send the stored Resume token and get the Seat; if it doesn't, the check fails, and a third tab sends the first tab's token to test the server's side alone. The first tab must show "Playing in another tab" (4001) and stay closed, with no reconnect war for 10 s.
- **names**: hostile names (markup with an attack handler, a right-to-left override, zero-width characters, a 40-character run) must be refused by the lobby and by the server (4000). Then two players with hostile names that clean down to 16 characters meet and fight. Each must see the other's cleaned name as plain text on the nameplate, the scoreboard and the feed, with nothing injected and no dialog opened.

It needs a build, and Google Chrome from `/Applications`, so it runs on a Mac. A run takes about 3 minutes:

```sh
pnpm --filter @folktown/saltline build
tools/hifi/ft-lock.sh pnpm net:checks
tools/hifi/ft-lock.sh pnpm net:checks --only drop,names
```

Options: `--only LIST` (from `lag`, `drop`, `takeover` and `names`), `--dist DIR` (`$DIST`, else `packages/saltline/dist`), `--players N` (8), `--arena ID` (`belltower`, or empty for any), `--lag-ms N` (150), `--jitter-ms N` (40), `--correction-p99 M` (0.25), `--drop-seconds S` (5), `--drop-method auto|cdp|relay`, `--game-port N` (9191), `--web-port N` (9192), `--proxy-port N` (9193), `--shots DIR`, `--out FILE` (the JSON report), `--json` and `--headful`; `--help` lists the rest. Exit codes: 0 every check passed, 1 a check failed or the run went wrong, 2 bad options or no build.

### `pnpm net:restart`

`tools/net/restart-check.mjs` checks that a player's tab rides out two restarts of a game server it starts on this machine, never the live one. It serves the build, starts the server from the deploy's own entry (`packages/server/src/main.ts`, or a built `server.mjs` with `--bundle`), and opens one headless tab with `?netdebug` that joins by Quick Play through the Play Online panel. Each restart is a SIGTERM, which drains the server as a deploy's `drain` does (1012 to every socket, then exit), followed by a new server on the same port:

1. **With a state file.** The drain must save the Room, the next server must take the file (renaming it to `<file>.used`) and restore the Room before it serves anyone, leaving neither file behind, and the tab must come back to the same Room and Seat: a resumed `welcome`, no 4005, and the lobby still showing that Room.
2. **Without one** (`STATE_FILE` empty). The Room is gone, so the resume gets 4005 and Quick Play runs again. The tab must land in a new Room, and the lobby must show it everywhere it shows a Room: the page's `?room=`, the code box, the state line, the invite link and the pause screen's Copy link.

After each restart, no reconnect banner or status card may stay up, the page must log no console error, and the servers must log no ERROR line. The state file lives in a temporary folder made for the run and removed after it, never the working folder.

```sh
pnpm --filter @folktown/saltline build
tools/hifi/ft-lock.sh pnpm net:restart
```

It uses Google Chrome from `/Applications`, so it runs on a Mac. Options: `--dist DIR` (`$DIST`, else `packages/saltline/dist`), `--bundle FILE` (the game server to run, `packages/server/src/main.ts` by default), `--game-port N` and `--web-port N` (free ports by default), `--shots DIR` (a screenshot after each restart), `--headful` and `-v` (print the game servers' log). Exit codes: 0 every check passed, 1 a check failed or the run went wrong, 2 bad options or no build.

### `pnpm avatar:check`

`tools/net/avatar-check.mjs` checks player-model GLBs against `docs/avatar-contract.md`: file size, texture sizes, height, feet and centre, bones, materials, triangle counts (near and far), the head over the hit volumes' head sphere standing and crouched, clips in place, and aim limits. It prints a pass or fail table per file, or JSON.

```sh
pnpm avatar:check path/to/player.glb
node tools/net/avatar-check.mjs --json a.glb b.glb
```

Exit codes: 0 every file passes, 1 a check failed, 2 bad arguments.

### `pnpm net:perf`

`tools/net/client-perf.mjs` plays a 16-player Match in one headless Chrome tab (1280 × 720) against a local game server, with Bots in the other 15 Seats, and measures the frame rate and the client's net path against the budgets: at least 45 fps, the 15 remote figures at most 1.5 ms per frame, and the netcode at most 0.5 ms per frame on an M1 MacBook Air. Each pass throttles the CPU as a rough stand-in for slower machines: 2× is about an M1 MacBook Air and 4× is pessimistic. The throttle slows only the CPU, not the GPU. By default it runs passes at 1× and 4×, and the 4× pass decides the exit code (`--gate-rate`).

Build Saltline into a folder of its own, then run the tool, both through ft-lock. With three rates a run takes about 2.5 minutes:

```sh
tools/hifi/ft-lock.sh zsh -c 'cd packages/saltline && pnpm exec vite build --outDir ../../dist/saltline-perf --emptyOutDir'
tools/hifi/ft-lock.sh pnpm net:perf --dist dist/saltline-perf --rates 1,2,4 --out perf.json
```

Add `--mode ffa` for FFA. The budgets are set with `--fps`, `--fps-p5`, `--rigs-ms` and `--netcode-ms`, and `--help` lists the rest (`--seconds S`, `--arena ID`, `--players N`, `--json`, `--headful` and more). Exit codes: 0 the gate pass met every budget, 1 it missed one or the run went wrong, 2 bad arguments or no build. The latest results are in `docs/build-status.md`.

### Tests

`pnpm test` runs every unit and integration test (Vitest), and `pnpm lint` runs Biome and the type checks. The online parts are covered by:

- `packages/server/test`: settings, connections, HTTP, metrics, Rooms, the ticker, the world, lag compensation, Bots and the state file, plus end-to-end tests that run the real server and the game's netcode over real WebSockets. Through a simulated 80 ± 20 ms link, two clients see each other move with a p99 prediction error under 0.25 m, a Match is played and scored, and a Quick Play Room of one person and 7 Bots plays on the campus bake. Across a restart, two clients come back to the same Room and Seats with the same scores, the Tick moves on while the Match clock stands still, and play carries on. After a SIGKILL, the next server process restores the Room from the autosave's file.
- `packages/netcode/test`: the client, the clock, interpolation, the lag simulator, prediction, the scheduler and the transport.
- `packages/sim/test/saltline`: the bake, Bots, determinism (the golden traces), hit volumes, hitscan, the Match, nav, the player, the random numbers, state, weapons and the world.
- `packages/shared/test/net`: the protocol, the codec (with fuzzing) and names.
- `packages/saltline/test/net`: the game's online modules.
- `tools/net/*.test.ts`: the setup wizard and the deploy script, against a fake panel; the avatar check; the client performance statistics; and the soak's phase and runtime summaries.

Outside `pnpm test`, three browser tools check the game end to end on a local server: [`pnpm net:checks`](#pnpm-netchecks) (lag, a dropped connection, Seat takeover and hostile names, in about 3 minutes), [`pnpm net:restart`](#pnpm-netrestart) (a tab riding out two server restarts, with and without the state file) and [`pnpm net:tabs`](#pnpm-nettabs) (up to 16 tabs playing in one Room).

## Behaviour kept on purpose

- Holding the trigger gives one automatic reload per hold, as in single-player.
- Two players can eliminate each other in the same Tick.
- A player who drops or hides the tab stays in the Match, standing still, and can be eliminated, so pulling the plug can't dodge a fight.
- Spawns may be indoors, as long as the point isn't inside a solid and is on the main nav area.
- The hit volumes are a capsule and a head sphere, not per-limb boxes.
- Commands are sent once each, not repeated in later messages, because WebSocket over TCP already delivers them in order.
- Interpolation runs two Snapshot intervals plus twice the jitter behind, to absorb jitter: about 67 ms on a clean connection, and about 80–85 ms on the live server, where Snapshots arrive with 6–9 ms of jitter.
