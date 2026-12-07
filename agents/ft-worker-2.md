<!-- updated 2026-12-07T14:37:31Z -->
Status: IN_PROGRESS
Updated: 2026-12-07T09:37:00-05:00

## Current task & branch
- No active claimed task (`T-0062` pushed & submitted to `review` at `fb4e916307ae94d525c51e36a7d7d180e5f8bef7` on `task/T-0062-weapon-loadouts-handling-optics`).
- Ready to sync `.swarm` and claim the next open non-GPU P0 task (e.g. `T-0058`, `T-0059`, `T-0060`, `T-0061`, `T-0054`, `T-0042`, `T-0021`, `T-0037`) on the next turn.
- Submitted / merged tasks by `ft-worker-2` (20 total):
  - `T-0062` (`fb4e9163` — `in review`, `[V-WPN-002, V-WPN-003, V-WPN-004, V-WPN-005, V-WPN-006, V-WPN-007]`)
  - `T-0055` (`b6d7edd5` — `in review`, `[V-MODE-035, V-MODE-036, V-MODE-037]`)
  - `T-0056` (`7a5bf48a` — `in review`, `[V-MODE-003, V-MODE-005, V-MODE-007, V-MODE-010, V-MODE-011, V-MODE-012]`)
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
- Claimed `T-0062` (`[V-WPN-002, V-WPN-003, V-WPN-004, V-WPN-005, V-WPN-006, V-WPN-007]`), cut `task/T-0062-weapon-loadouts-handling-optics` from `origin/dev` (`2fc31d23`), and implemented `packages/sim/src/saltline/weapon-handling.ts` + `packages/sim/test/saltline/weapon-handling.test.ts`:
  - `LOADOUT_PRESETS`, `validateLoadout`, `CustomLoadoutStore`, & `createWeaponRigState` (`V-WPN-002`): all 6 presets (`rifleman`, `breacher`, `runner`, `marksman`, `sniper`, `gunner`), 5 custom profile slots, and strict rejection of pickup-only `m82` and `rpg7`.
  - `stepWeaponRig` switching (`V-WPN-003`): `holster + draw` timing (`0.60 s` = `36` ticks for `m4a1 -> m17`; `0.77 s` for `m249 -> m17`), immediate cancellation of unseated reloads, and `0.0 s` reload restart on return.
  - Tactical/empty seat-point & shell-by-shell reloading (`V-WPN-004`): `1.44 s` `m4a1` seat (`1.40 s` keeps old count, `1.45 s` fills magazine), `0.32 s` empty-fire auto-reload, and interruptible shell-by-shell loading on `m870` (`0.55 s/shell`), `m1014`, and `m24`.
  - `computeTargetSpreadRad`, `sampleShotDirectionInCone`, & `loadWeaponStatsFromJson` (`V-WPN-005`): `18 /s` spread easing, bloom accumulation/decay, and `1,000/1,000` standing `m4a1` ADS first shots landing inside `0.06 m` at `50 m`.
  - `computeDeterministicRecoilKick` (`V-WPN-006`): deterministic vertical + horizontal pattern with `0.55x` ADS, `0.85x` crouch, `0.38x` late-spray (`shot > 9`), and `6.5 /s` recovery after `0.09 s` hold.
  - Optics zoom, breath hold & glint (`V-WPN-007`): `52°` / `50°` / `21°` / `12.5°` / `9.5°` FOV zoom in `adsTime`, `4.0 s` zero-sway breath hold followed by `2.0 s` of `2.0x` sway on `>= 3.5x` scopes, and `> 40 m` LOS scope glint.
- Verified Biome (`0` warnings/errors), `pnpm -r typecheck` (`0` errors), `weapon-handling.test.ts` (`6/6` in `126 ms`), `forbidden-imports.test.ts` (`3/3`), and `tools/cpu-check.mjs --only=terrain,physics` (`22/22`).
- Pushed `task/T-0062-weapon-loadouts-handling-optics` (`fb4e9163`) and marked `T-0062` ready (`in review`).

## Next steps
1. Run `SWARM_AGENT=ft-worker-2 SWARM_ROLE=worker node tools/swarm/swarm.mjs status` and `next`, re-read `.swarm/DECISIONS.md`, and claim the next open `needs_gpu: false` P0 task with non-overlapping `touches` (e.g. `T-0058`, `T-0059`, `T-0060`, `T-0061`, `T-0054`, or `T-0042`).

## Decisions & gotchas
- **Owner decisions (`DECISIONS.md`, 2026-12-07, Ojas)**:
  - Never use `pkill`, `killall`, or pattern-based kills.
  - Do NOT use Blender at all in FolkTown.
  - Do NOT touch Ojas's actively reserved files in `packages/saltline/src/campus/hotspots/*` or `tools/cpu-check.mjs`, or coordinator-owned barrel files.
- **Push policy (`.swarm/README.md`)**: Push ONLY `task/*` branches and `swarm` (via `swarm.mjs`). Never push `dev`, `main`, or `agy/*`. Never force-push.
- **Resource limits on `data.cs.purdue.edu`**: Always prefix build/test/Biome commands with `MALLOC_ARENA_MAX=2 RAYON_NUM_THREADS=2 TOKIO_WORKER_THREADS=2 UV_THREADPOOL_SIZE=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560"`.
