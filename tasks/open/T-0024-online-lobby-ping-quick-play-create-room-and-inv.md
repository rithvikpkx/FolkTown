---
id: T-0024
title: Online lobby ping, Quick Play, Create Room and invite-link checks
priority: P0
size: M
vision: [V-NET-001, V-NET-002, V-NET-004, V-NET-005, V-EXP-003]
needs_gpu: true
touches: [packages/saltline/src/net/lobby.js, packages/saltline/src/net/lobby.test.ts, packages/server/src/rooms.ts, packages/server/test/rooms.test.ts]
depends: []
owner: 
claimed_at: 
heartbeat: 
attempts: 0
branch: 
sha: 
created_by: ft-planner
created_at: 2026-12-07T07:03:28Z
---

# T-0024 · Online lobby ping, Quick Play, Create Room and invite-link checks

## What to build

Complete and test the P0 online lobby drawer, Quick Play room selection, Create Room settings clamping, and `?room=<CODE>` invite-link flow (`V-NET-001`, `V-NET-002`, `V-NET-004`, `V-NET-005`, `V-EXP-003`):

**Important `touches` boundary:** Stay strictly inside `packages/saltline/src/net/lobby.js`, `packages/saltline/src/net/lobby.test.ts`, `packages/server/src/rooms.ts`, and `packages/server/test/rooms.test.ts`. Do **not** edit `packages/saltline/index.html` (owned by `T-0022`) — inject any new DOM controls (reachability/ping indicator + Try again button, public room list container, Web Share button) dynamically inside `#net-lobby` in `lobby.js`! Also do **not** edit `packages/shared/src/net/protocol.ts` or `packages/server/src/room.ts` (owned by `T-0007`).

Concrete requirements:
1. **Lobby Drawer Controls, Reachability Ping & Invite Links (`packages/saltline/src/net/lobby.js`, `V-NET-001`, `V-NET-005`)**:
   - Ensure opening `#net-lobby` renders/wires all controls listed in `V-NET-001`:
     - Name input prefilled from `localStorage` (`name-store.js`);
     - Quick Play mode picker (TDM default when creating, Any/mode picker for Quick Play) + Quick Play button;
     - Create Room section (Public / Private, mode picker, bot target `0..15`, arena/match settings UI hooks);
     - Join by 6-char code input + Join button;
     - Public room list container (fetching `/rooms` or server room list / empty-state note);
     - **Server reachability + RTT ping (`V-NET-001`)**: on opening the drawer, probe the configured server's `/healthz` (measuring round-trip time in `ms` with an `AbortSignal.timeout`), displaying the RTT (`e.g. "Online · 24 ms"`) within `2 s` when reachable, or a clear one-sentence unreachable message plus a **Try again** button within `6 s` when unreachable!
   - **Invite links (`V-NET-005`)**:
     - Format `https://<site>/?room=<CODE>`; Copy button + conditional **Share** button whenever `navigator.share` exists.
     - Opening the page with `?room=K7M2QX` (case/space tolerant via `normalizeRoomCode`) asks for / confirms a name if none is stored and triggers a join for `K7M2QX` directly without navigating title submenus; if the room is gone (`4005`) or full (`4004`), shows the clear reason / room-not-found card offering Quick Play (`V-EXP-003`, `V-NET-005`).
2. **Quick Play & Create Room Server Logic + Tests (`packages/server/src/rooms.ts` & `packages/server/test/rooms.test.ts`, `V-NET-002`, `V-NET-004`)**:
   - Verify/extend `rooms.ts` so Quick Play selects the **fullest public room** of the requested mode (or Any) that has a free human seat (`< 16` humans), skips full (`16/16`) and private rooms, and opens a new public room (default `'tdm'`) when none qualifies (`V-NET-002`).
   - Verify/add clamping helper for Create Room settings (`botTarget` clamped `0..15`, `scoreLimit`/`timeLimit` clamped to mode bounds, Public vs Private visibility) (`V-NET-004`).
3. **Tests (`packages/saltline/src/net/lobby.test.ts` and `packages/server/test/rooms.test.ts`)**:
   - **`V-NET-001` DOM test (`lobby.test.ts`)**: mounts the `#net-home` / `#net-lobby` DOM structure in Node (minimal DOM / jsdom-style shim), verifies every listed control renders, stored name restores from `localStorage`, mocked `/healthz` displays RTT ping within `2 s`, and failed `/healthz` displays the unreachable sentence + working `Try again` action.
   - **`V-NET-005` DOM test (`lobby.test.ts`)**: confirms `?room=K7M2QX` triggers a join for `K7M2QX` once name is confirmed (and immediately when name is already stored), and `Share` button appears when `navigator.share` is present.
   - **`V-NET-002` server test (`rooms.test.ts`)**: with public rooms holding `3`, `9`, and `15` humans (plus a `16`-human full room and a `15`-human private room), Quick Play picks the `15`-human public room, skips full and private rooms, and creates a new public TDM room when none qualifies.
   - **`V-NET-004` server test (`rooms.test.ts`)**: tests creating Public and Private rooms across modes and clamping out-of-range settings.

## Read first

- `docs/final-vision.md` §1.1 (`V-EXP-003`, lines 149–155) and §12.1 (`V-NET-001`..`005`, lines 5098–5137)
- `packages/saltline/src/net/lobby.js`, `servers.js`, `name-store.js`
- `packages/server/src/rooms.ts` and `packages/server/test/rooms.test.ts`

## Acceptance

- [cpu] `packages/saltline/src/net/lobby.test.ts` verifies all `V-NET-001` controls, `localStorage` name restore, reachability ping + `Try again` fallback, and `?room=K7M2QX` invite-link join (`V-NET-005`).
- [cpu] `packages/server/test/rooms.test.ts` verifies `3 / 9 / 15`-human Quick Play selection, full/private skipping, new public TDM room creation (`V-NET-002`), and Create Room visibility/clamping (`V-NET-004`).
- [gpu] Opening Online on a GPU verifier shows ping within `2 s` (and unreachable message within `6 s` when stopped), and opening a copied invite link joins the room within `15 s` (`V-NET-001`, `V-NET-005`).
- [cpu] `pnpm test`, `pnpm -r typecheck`, and `pnpm verify:cpu` pass.

## Out of scope

- Editing `packages/saltline/index.html`, `packages/shared/src/net/protocol.ts`, or `packages/server/src/room.ts`.
