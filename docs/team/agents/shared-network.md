# Agent `shared-network`: players behind one address (known gaps 73 and 74)

Branch `agy/shared-network`, rebased onto `agy/crash-rooms` at `b654197e`, so merging it brings crash-rooms' three commits too. Committed, not pushed. Atharv merges this into `docs/build-status.md` and `docs/known-gaps.md`; neither was edited here.

Atharv asked for the `rooms.ts` change last, on top of crash-rooms' commits. crash-rooms had already committed when I started changing code, so I rebased first (a fast-forward, with no conflicts) and made every change on top. The result is the same.

Many players can share one public address: a campus Wi-Fi NAT, a residence hall's address pool, a phone carrier's NAT, a hotspot. The old per-address limits failed both ways:

- **Too tight for a shared address (gap 74).** With 32 players behind one address, a Wi-Fi blip on the live server's settings could leave up to 24 of them out of reconnect attempts.
- **Too loose against one person (gap 73).** Seats held for players who had dropped weren't counted, so one address could hold about 92 of the server's 128 Seats on the live settings, not "about two Rooms".

Now one address may hold 32 Seats, held ones included. It also has enough sockets and new connections to bring all 32 back after a restart or a blip, once the live server's old joins setting goes (see "Not finished").

## What I found

FolkTown publishes only A records and serves TLS straight from DanBot, so today the server sees each player's IPv4 address. This is how Purdue's networks look from there:

| Network | What the server sees | FolkTown players on the busiest address | How sure |
|---|---|---|---|
| Residence halls, wired and hall Wi-Fi: ResNet (AS397501), the halls' own network since 12 July 2022 | IPv4 from a pool in 128.211.240.0/20 of at least about 1,800 addresses, probably 2,000 to 4,000. About 3 to 7 residents share each, and a device usually gets a different one each session | a 30-player floor: 1 or 2 | the network and its address blocks: high; the pool's size: medium; that hall Wi-Fi leaves through ResNet: medium |
| Campus Wi-Fi outside the halls (PAL3.0, eduroam): academic buildings, the Union, the Co-Rec | private 10.x addresses NATed to 48 `pal-*.itap.purdue.edu` addresses in 128.210.106.0/23 (eight /29s, about 28 to 36 in use), each shared by 100 to 500 people at the busiest times. Almost no IPv6 (0.3% of AS17's users prefer it) | a club night of 40: 4 to 10; a full server playing from one building: about 10 to 35 (extrapolated) | NAT to a small pool: high; the count: medium; eduroam on the same pool: low to medium; whether a building is pinned to a few addresses: unknown |
| The Gaming Lounge in the Co-Rec (opened August 2024) | the reverse-DNS name `esports-vrf-fw-nat` (128.210.106.126) hints at one address for the whole lounge | everyone in the lounge | low |
| Purdue's VPN | split tunnel, so FolkTown's traffic leaves through the student's own internet | not affected | high |
| Off campus | MetroNet (most University Residences apartments) uses carrier-grade NAT, at a ratio it doesn't publish. Comcast gives a home one address | roommates; perhaps MetroNet neighbours | MetroNet's NAT: high; the ratios: unknown |
| Phones on carrier data | carrier NAT, shared with strangers; a hotspot is one address for everyone on it | usually 1; a hotspot party 2 to 8 | medium |

- **Gap 74 describes an older Purdue.**
  - From August 2018 to July 2022 every residence hall went out through 12 addresses, about 1,000 residents on each, so a 30-player floor put about 6 players on one address.
  - Around 2013 to 2016, campus Wi-Fi went out through one NAT address.
  - Kak's ECE 404 notes, which speak of the one address assigned to PAL3, were written between 2014 and 2020.
- **Behind Cloudflare (handoff section 5, item 2), a hall building becomes one address.**
  - Cloudflare's IPv6 compatibility is on by default, and 82% of hall users prefer IPv6.
  - The server counts an IPv6 address by its /64, and each hall building's Wi-Fi seems to use one /64. So everyone in a building would count as one address.
  - Keep Cloudflare's Pseudo IPv4 off (the default).
  - Counting by less than a /64 isn't an option, since one host can use any address in its /64.
- **What the old limits did to 32 players behind one address.** Each case was simulated 2,000 times with the client's real backoff and the server's real windows. "Left open" means the old sockets stay silently dead, still counted against the address, until the keepalive cuts them 30 to 45 s later.

  | Case | Live settings (32 sockets, 20 new per 10 s) | New defaults (48, 32) |
  |---|---|---|
  | Server restart, about 12 s down | all back in about 26 s | all back in about 16 s |
  | 10 s Wi-Fi blip, old sockets closed at once | all back in about 25 s | all back in 12 to 13.5 s |
  | 20 s blip, old sockets closed at once | in up to 8% of runs, 1 player runs out of tries | all back in 23 to 24 s |
  | 10 s blip, old sockets left open | 19 to 24 of the 32 run out of tries ("Server unavailable") | all back in 17 to 18 s |
  | 20 s blip, old sockets left open | 6 to 24 run out of tries | all back in 26 to 27.5 s |

  With 16 players behind one address, every case recovers on the live settings.
- **Held Seats weren't counted.**
  - A Seat is held for 30 s after a drop and still takes its place in the Room. Its socket has closed, though, so the address no longer counted it.
  - Opening a socket, sending a `hello` and dropping it, again and again, kept about 3 Seats held for every new connection the address was allowed per 10 s.
  - So one address could hold about 62 Seats on the defaults and about 92 on the live settings. Now it can hold 32.

Main sources:

- RIPEstat and ARIN RDAP for AS397501, and APNIC's IPv6 measurements for AS397501 and AS17.
- Purdue's reverse DNS for 128.210.106.0/23 and 128.211.0.0/16.
- Purdue IT's knowledge base (articles 6, 9, 384, 433, 1169 and 2481) and its ResNet page.
- Kak's ECE 404 lecture notes, dated with Wayback copies.
- Wikipedia's records of anonymous edits up to November 2025, which show how many sessions shared each address, and when.
- MetroNet's static IP page, RFC 6269, 7021 and 9663, and Cloudflare's documentation.

Purdue's IT news pages were read through Wayback copies, since Purdue's firewall refused direct reads. Reddit needs a login and wasn't used.

## What changed

The per-address limits, as agreed with Atharv:

| Per address (an IPv4 address or an IPv6 /64) | Before | Now | Over it |
|---|---|---|---|
| Seats in all Rooms, including Seats held for players who dropped (`MAX_SEATS_PER_IP`, new) | no limit | 32 | 4008 `seat limit` |
| Open sockets (`MAX_SOCKETS_PER_IP`) | 32 | 48 | HTTP 429 |
| New sockets in any 10 s, reconnects included (`MAX_JOINS_PER_IP`) | 10 (20 on the live server) | 32 | HTTP 429 |
| Open Rooms it created, and private ones among them | 4 and 3 | unchanged | 4008 `room limit` or `private room limit` |

- **The Seat limit** (`packages/server/src/rooms.ts`, only in the join, seat and resume code, on top of crash-rooms' changes):
  - Every Seat records the address it was taken from (`SeatRecord.key`, an `ipKey`). `seat()` sets it, and `resume()` moves it to the address the player came back from.
  - `join()` counts the Seats under the joining address in all Rooms: connected ones, and held ones still inside their hold. At the limit it refuses with 4008 `seat limit` before anything is opened.
  - The check comes after the resume, so a resume or a takeover is never refused.
  - Seats restored after a restart count for no address until they are resumed. The state file holds no addresses, and its format is unchanged.
  - `Rooms` has no Seat limit unless it is given one (`RoomsOptions.maxSeatsPerIp`), so tests and tools that build `Rooms` directly behave as before. `server.ts` passes `MAX_SEATS_PER_IP` to it (one line).
  - The Room-limit checks in `join()` now use the same address key, with no change in behaviour.
  - `/metrics` counts the refusals as `connections.rejected['seat-limit']`.
- **The settings** (`config.ts`): the new `MAX_SEATS_PER_IP` (1 to 10,000, default 32), and the new defaults for `MAX_SOCKETS_PER_IP` (48) and `MAX_JOINS_PER_IP` (32).
- **Safety fixes in `ip.ts`**, which players don't notice today:
  - **`X-Forwarded-For` is read from the right**, as nginx's `real_ip_recursive` reads it.
    - Before, an entry that wasn't a bare address (`unknown`, `1.2.3.4:5678`) was skipped. So if a proxy ever wrote one, the entry to its left, which the client may have written, was believed.
    - Now the walk stops at such an entry and uses the nearest trusted proxy.
    - Empty entries are skipped, and `CF-Connecting-IP` is used only when the header holds no address at all.
  - **`ipKey` normalises the address first**, and counts an IPv4-mapped IPv6 address in any spelling (`::ffff:1.2.3.4`, `::FFFF:102:304`) as its IPv4 address. Before, every mapped address would have shared the key `0:0:0:0::/64`. `clientIp` already normalised addresses, so none reached that.
  - **`TRUSTED_PROXIES` refuses an entry with a second `/`** (`10.0.0.0/8/8`), which used to be read as `10.0.0.0/8`. The deploy already refuses one (`isCidr` in `deploy-danbot.mjs`); a server given one by hand now stops at start and says why.
- **The lobby** (`packages/saltline/src/net/lobby.js`) has a text of its own for the Seat limit. When the limit refuses Quick Play, Create or a join by code, the lobby says "Too many players from your network are already playing. The limit is per network, shared by everyone on the same Wi-Fi or connection. Try again when one of them leaves."
- **The tools** (`tools/net/`):
  - **`abuse.mjs`:**
    - a new case, `seat-limit`: 32 Seats from one address, then 4008, again with one of them held, and the held Seat's resume still takes it back;
    - `--seats-per-ip` for a running server, and new defaults for `--sockets-per-ip` (48) and `--joins-per-ip` (32);
    - 31 cases now.
  - **`soak.mjs`:**
    - `--seats-per-ip` (default 32) for a running server;
    - without `--xff`, a run that would seat more bots than that stops before starting (exit 2);
    - a refusal with `seat limit` gets a hint;
    - new defaults for `--sockets-per-ip` (48) and `--joins-per-ip` (32).
  - **`tabs.mjs`:** `--joins-per-ip` defaults to 32. It opens at most 16 tabs, so the Seat limit doesn't touch it.
- **The tests:**
  - A new file, `packages/server/test/ip.test.ts`: 18 tests for `normalizeIp`, `parseAddressList`, `clientIp` and `ipKey`.
  - "seats per address" in `rooms.test.ts`, 7 tests:
    - each kind of join refused at the limit, with nothing opened;
    - a held Seat counted until its hold ends;
    - resumes and takeovers never refused;
    - a resumed Seat counted for its new address;
    - restored Seats counted for nobody;
    - IPv6 counted by /64;
    - no limit unless one is given.
  - `config.test.ts` covers the defaults and reading the three settings.
- **`docs/multiplayer.md`**, my lines only:
  - **"Limits":** the sentence before the new part, and a new part on per-address limits. It covers the table, resumes, what players see, how Purdue's networks fit, how `X-Forwarded-For` is read, and how to raise the limits for an event.
  - **"Close codes":** the 4008 row, with every reason including `seat limit`, and the "anything else" row, since an HTTP 429 shows "Connection lost".
  - **"Server settings":**
    - the `MAX_SOCKETS_PER_IP` and `MAX_JOINS_PER_IP` rows, and a new `MAX_SEATS_PER_IP` row;
    - the paragraph after the table. It now says that the live server's `SERVER_ENV_MAX_JOINS_PER_IP=20` overrides the new default.
  - **For review, in the tools' sections:**
    - the abuse tool's case count (31) and its list ("Seats, joins and sockets per address");
    - the soak's "sockets, Seats or Rooms";
    - the tabs tool's "default 32".

## Checked on 6 December

- **The section 4 checks**, on the committed branch:
  - `pnpm test`: 72 files, 1,566 tests passed, 3 skipped.
  - `pnpm -r typecheck` passes.
  - `node tools/net/collision-bake.mjs --check`: the committed bake is current.
  - `node tools/net/golden-traces.mjs campus --check`: current.
  - `npx biome check` on the 11 changed code and test files: clean.
- **The built game in headless Chrome**, through `tools/hifi/ft-lock.sh`, after `pnpm --filter @folktown/saltline build`:
  - **`pnpm net:restart`** passed all 19 checks. Among them were the resume into the restored Seat, "the page logs no console error" and "the servers log no ERROR line".
  - **A one-off check of the Seat limit** passed all 17 checks. The script is in my session's scratch folder, not in the repository. A local server ran with `MAX_SEATS_PER_IP=1`, so the two tabs shared one Seat: each had its own browser context, and both came from 127.0.0.1.
    1. Tab A's Quick Play seated it.
    2. Tab B's Quick Play, Create and join by tab A's Room code each got 4008 `seat limit` with no welcome. Each time the lobby showed the per-network text, with no banner or card.
    3. `/metrics` counted the three refusals under `seat-limit`.
    4. Tab A left: navigating away sends `leave`, which frees the Seat at once. Tab B's Quick Play then seated it in the same Room. A Seat dropped without a `leave` would have counted for its 30 s hold.

    Neither page logged a console error, and the server logged no ERROR line.
- **`pnpm net:abuse`:**
  - All 31 cases passed against its in-process servers (54 s).
  - `--spawn` ran `seat-limit`, `joins` and `sockets` against the built server bundle, and all 3 passed (21 s):
    - 32 Seats from one address, then 4008, again with one held, and the held Seat's resume took it back;
    - 32 upgrades in 10 s, then 429;
    - 48 open sockets, then 429.
- **Checks that the tests can fail.** Each rule was broken for one run and put back, with the files' hashes compared afterwards:
  - with no Seat-limit check in `join()`, 6 of the 77 tests in `rooms.test.ts` fail;
  - with held Seats not counted, 2 fail;
  - with `resume()` not moving the Seat to the new address, 2 fail;
  - with `clientIp` skipping an unreadable entry, as before, 1 of the 18 in `ip.test.ts` fails;
  - with `ipKey` not mapping IPv4-mapped addresses, 1 fails;
  - with `parseAddressList` accepting a second `/`, 1 fails.
- **`soak.mjs`'s new stop:** given `--server` and 48 bots, with the default `--seats-per-ip`, it stopped before connecting, with exit 2 and a message naming `MAX_SEATS_PER_IP`.

Not checked:

- **Nothing ran on DanBot or on a test server**, since that needs a push and `pnpm test-server up` (Atharv's call). So `join-check.mjs` didn't run, and the new limits haven't run on Linux.
- **No real shared network.** Every check ran on this Mac from 127.0.0.1, with `X-Forwarded-For` standing in for other addresses. Nothing went through a real NAT, Cloudflare or nginx.
- **The campus measurements** (see "Not finished"): Atharv will make them.
- **The live server's log**, which could show how many sessions share each Purdue address: skipped, as agreed.
- **The status card for `seat limit` after a welcome** (see "Not finished") wasn't seen in a browser.

## Not finished

- **The live server's `SERVER_ENV_MAX_JOINS_PER_IP=20`.**
  - `docs/multiplayer.md` said, before this change, that the live server's `.env.deploy` sets it. It overrides the new default of 32, so even after a deploy, 32 players behind one address can't all come back within one 10 s window.
  - Atharv removes it, or raises it to 32, at the next deploy. The new defaults for Seats and sockets need no setting.
  - Until the live server runs this build, its limits are the old ones: 32 sockets, 20 new per 10 s and no Seat limit. Tools aimed at it need `--joins-per-ip 20`, and `soak.mjs` and `abuse.mjs` also need `--sockets-per-ip 32`.
  - The abuse tool's `seat-limit` case fails against a server without this build; leave it out with `--skip seat-limit`.
- **The status card after a welcome.**
  - The Seat limit can refuse a join that starts after a welcome, such as the one automatic Quick Play after "That room closed" (4005) during a reconnect. The card then says "Server full, try again" and "The server is at capacity. Try again in a moment."
  - A text like the lobby's would go in `status-ui.js`, which is outside my files and needs Atharv's approval.
- **After a restart, an address can go past 32 once.**
  - Restored Seats count for no address until they are resumed, for up to 60 s. In that time an address whose players had 32 Seats before the restart could take 32 new ones, then resume the old ones, since a resume is never refused: up to 64 Seats.
  - Saving the address in the state file would close this, but it changes the stored data and keeps players' addresses on disk. So it was left out.
- **Several addresses still beat per-address limits.** Four addresses can take all 128 Seats; on the live settings before this change, two could. Limits per session or per player would need a protocol change.
- **Comments and a template outside my files.** Changing either needs Atharv's approval:
  - `packages/server/src/contracts.ts`, lines 11 and 65, mentions only the per-address Room limits.
  - The optional settings that `tools/net/danbot-setup.sh` writes (lines 321 to 333) could list `SERVER_ENV_MAX_SEATS_PER_IP`.
- **The Seat-limit browser check isn't in the repository.** It could become a case in `tools/net/browser-checks.mjs`.
- **Open questions**, which the campus measurements would settle:
  - whether a hall building's Wi-Fi really is one /64, which matters once players arrive over IPv6 behind Cloudflare;
  - whether the Gaming Lounge is one address;
  - whether a building on PAL3.0 is pinned to a few addresses, and whether eduroam uses the same pool;
  - how many customers MetroNet puts on one address.

  The measurements: on campus, with two devices in each place, open a what-is-my-IP page and test-ipv6.com:
  - on PAL3.0 and on eduroam in an academic building;
  - on PAL3.0 and wired in a hall;
  - in the Gaming Lounge.

## For the shared docs

- **`docs/build-status.md`:** a section such as "Players behind one address (6 December 2026)", made from the parts above.
- **Known gap 73, a suggested replacement row:** "| 73 | One address may hold up to 32 Seats (two full Rooms) on purpose, counting Seats held for players who dropped (`MAX_SEATS_PER_IP`); someone with several addresses can hold more, and four can take all 128 | Under that abuse, fewer Seats are left for everyone else | Limits per session or per player, which need a protocol change | 2 Dec 2026 |". Or close the row, since the hole it describes is shut.
- **Known gap 74, a suggested replacement row:** "| 74 | Per-address limits on shared networks: everyone behind one address (an IPv4 address or IPv6 /64) shares 32 Seats, 48 open sockets, 32 new connections in any 10 s (20 on the live server until `SERVER_ENV_MAX_JOINS_PER_IP` goes) and 4 open Rooms they created, at most 3 of them private. That is two full Rooms from one address: enough for a dorm floor (1 or 2 players per address on ResNet) or a club night on campus Wi-Fi (4 to 10 on the busiest address). A whole-server event in one building, the Gaming Lounge if it is one address, or a hall building over IPv6 behind Cloudflare could pass 32 | In the lobby, "Too many players from your network are already playing…" for the Seat limit, the Create refusal texts for the Room limits, and "Connection lost" when a socket limit refuses the connection (HTTP 429); in a Room, one reconnect attempt used up | For an event, raise `SERVER_ENV_MAX_SEATS_PER_IP` and `SERVER_ENV_MAX_JOINS_PER_IP` together, and `SERVER_ENV_MAX_SOCKETS_PER_IP` to about 1.5 times those, in `.env.deploy`, then `pnpm deploy:server` | 2 Dec 2026 |".
  - The current row's "Server full, try again" on creating a Room is out of date: the lobby shows the Create refusal texts.
- **Known gap 76 (crash-rooms' row):** the list of what a restore doesn't cover could add that restored Seats count for no address's Seat limit until they are resumed.
