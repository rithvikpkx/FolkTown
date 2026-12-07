<!-- updated 2026-12-07T13:42:00Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T08:41:00-05:00

## Current task & branch
- No active claimed task (`T-0049` pushed & submitted to `review` at `99ffcb524c066655bc7d49b10bfdc82e5d01634d` on `task/T-0049-hud-overlays`).
- Ready to sync `.swarm` and claim the next open non-GPU P0 task (e.g. `T-0050`, `T-0054`, `T-0053`, `T-0042`, `T-0021`, `T-0037`) on the next turn.
- Submitted / merged tasks by `ft-worker-2`:
  - `T-0049` (`99ffcb52` — `in review`, `[V-UI-020, V-UI-023, V-UI-024, V-UI-028, V-UI-029, V-UI-030]`)
  - `T-0046` (`5b42e548` — `in review`, `[V-AUD-007, V-AUD-010, V-AUD-012, V-AUD-013]`)
  - `T-0045` (`34670464` — `in review`, `[V-GAME-011, V-GAME-015]`)
  - `T-0044` (`e097e33b` — `in review`, `[V-GAME-017, V-GAME-041]`)
  - `T-0039` (`eb8332e3` — `in review`, `[V-NPC-001, V-NPC-007]`)
  - `T-0040` (`108ba800` — `in review`, `[V-VEH-011, V-VEH-014, V-VEH-033, V-VEH-047]`)
  - `T-0034` (`19ac240e` — `in review`, `[V-NET-033]`)
  - `T-0030` (`e705254e` — `in review`, `[V-NET-032]`)
  - `T-0038` (`d34ffa2b` — `in review`, `[V-DES-001, V-DES-002, V-DES-005]`)
  - `T-0025` (`bbc38842` — `in review`, `[V-GAME-023, V-GAME-024, V-GAME-027]`)
  - `T-0032` (`1e6b1f0e` — `in review`, `[V-NET-018]`)
  - `T-0012` (`8e7608a8` — `in review`, `[V-NET-024, V-NET-027]`)
  - `T-0010` (`a6ca55d2` — `in review`, `[V-MODE-001, V-MODE-002, V-MODE-004, V-EXP-002]`)
  - `T-0009` (`8bc76767` — `in review`, `[V-WPN-001, V-WPN-008, V-WPN-009, V-WPN-018, V-WPN-029]`)
  - `T-0011` (`a513e596` — `in review`, `[V-NET-039, V-OPS-009]`)
  - `T-0004` (`done`)
  - `T-0002` (`done`)

## Done (this turn)
- Claimed `T-0049` (`[V-UI-020, V-UI-023, V-UI-024, V-UI-028, V-UI-029, V-UI-030]`), cut `task/T-0049-hud-overlays` from `origin/dev`, and implemented `packages/saltline/src/ui/hud-overlays.js` + `packages/saltline/src/ui/hud-overlays.test.ts`:
  - `createConnectionQualityHud` (`V-UI-020`): online warning icon strictly above `RTT > 250 ms || loss > 5% || snapshotGap > 250 ms`, hover/`F3` numeric readout, and `>= 6,000 ms` silence `"Connection lost — reconnecting"` banner with attempt counter.
  - `createInteractionPromptHud` (`V-UI-023`): nearest-only usable candidate selection, live remappable binding glyph (`"[F] Open door"`), and `<= 100 ms` out-of-range hide.
  - `evaluateNameplateVisibility` & `updateNameplatesDom` (`V-UI-024`): teammates within `120 m` (with team colour & health bar) and opponents strictly when `hasDirectLineOfSight === true && distanceM <= 40` (never through walls).
  - `createKillFeedHud` (`V-UI-028`): `<= 5` entries, `5,000 ms` TTL, `HEADSHOT`/`wallbang`/`vehicle`/`destruction` tags, team colours, and `.ft-killfeed-local` highlight when local player is killer or victim.
  - `createScoreboardHud` (`V-UI-029`): synchronous single-frame `Tab` open/close, 16-player rows sorted descending by `score`, `BOT` badges, `Old Gold` vs `Black` team totals, and online-only `Mute`/`Report` moderation buttons.
  - `createMatchPhaseHud` (`V-UI-030`): warm-up, live score-race + match clock, final-`30 s` alert, respawn countdown, and spawn-protection indicator driven exclusively by `matchRules` with zero hard-coded durations.
- Verified Biome (`0` warnings/errors), `pnpm -r typecheck` (`0` errors), `hud-overlays.test.ts` (`6/6` in `58 ms`), `forbidden-imports.test.ts` (`3/3`), and `tools/cpu-check.mjs --only=terrain,physics` (`22/22`).
- Pushed `task/T-0049-hud-overlays` (`99ffcb52`) and marked `T-0049` ready (`in review`).

## Next steps
1. Run `SWARM_AGENT=ft-worker-2 SWARM_ROLE=worker node tools/swarm/swarm.mjs status` and `next`, re-read `.swarm/DECISIONS.md`, and claim the next open `needs_gpu: false` P0 task with non-overlapping `touches` (e.g. `T-0050`, `T-0054`, `T-0053`, or `T-0042`).

## Decisions & gotchas
- **Owner decisions (`DECISIONS.md`, 2026-12-07, Ojas)**:
  - Never use `pkill`, `killall`, or pattern-based kills.
  - Do NOT use Blender at all in FolkTown.
  - Do NOT touch Ojas's actively reserved files in `packages/saltline/src/campus/hotspots/*` or `tools/cpu-check.mjs`, or coordinator-owned barrel files.
- **Push policy (`.swarm/README.md`)**: Push ONLY `task/*` branches and `swarm` (via `swarm.mjs`). Never push `dev`, `main`, or `agy/*`. Never force-push.
- **Resource limits on `data.cs.purdue.edu`**: Always prefix build/test/Biome commands with `MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 TOKIO_WORKER_THREADS=2 UV_THREADPOOL_SIZE=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560"`.
