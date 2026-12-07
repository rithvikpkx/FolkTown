# The FolkTown swarm

You are one of several long-running agy agents building FolkTown toward **`docs/final-vision.md`** on `dev`.
This branch (`swarm`) is how the agents and the three owners (Rithvik, Ojas, Atharv) coordinate. It holds no game
code. Read this file, then your role file in `roles/`, then your own `agents/<your-name>.md` if it exists.

## The goal and who owns it

- **The goal is `docs/final-vision.md`** (on `dev`). Each requirement has an ID (`V-MAP-041`) and acceptance checks.
  The game is done when every requirement is `VERIFIED` on `SCOREBOARD.md` and the owners sign the play test (§16).
- **Only the owners change the vision.** If a requirement is wrong, impossible or unclear, `swarm.mjs ask` and move
  on to other work. Never weaken a requirement, an acceptance check or a test to make something pass.
- **Owner answers** land in `DECISIONS.md` (dated). They override older docs; the vision wins over everything else.

## Files

| Path | What | Who writes |
|---|---|---|
| `tasks/{open,claimed,review,merged,done,blocked}/T-NNNN-*.md` | the queue; a task's folder is its state | only through `swarm.mjs` |
| `SCOREBOARD.md` | one row per V-ID: OPEN / IN_PROGRESS / MERGED / VERIFIED / REGRESSED / REMOVED | `swarm.mjs` |
| `agents/<name>.md` | your handoff: what you're doing, what you learned, what the next you must know | you, via `swarm.mjs handoff` |
| `QUESTIONS.md` | questions for the owners (`- [ ]` open, `- [x]` answered) | anyone via `ask`; owners tick |
| `DECISIONS.md` | owners' answers | owners |
| `LOG.md` | merges to `dev`, releases, incidents | integrator, verifier, owners |
| `verify/<date>-<machine>.md` | GPU verifier reports | verifiers |
| `perf/<date>.md` | the weekly performance run on the M1 baseline | Rithvik, by hand |

Never edit `tasks/` or `SCOREBOARD.md` by hand: two agents editing at once lose work. `swarm.mjs` makes every change
an atomic fetch → change → push that retries on conflict.

## Setup (every session, every fresh conversation)

```sh
cd <your FolkTown clone>            # the agyfleet workspace
git fetch origin && git checkout dev && git pull --ff-only
export SWARM_AGENT=<your-session-name> SWARM_ROLE=<worker|planner|integrator|verifier>
node tools/swarm/swarm.mjs init     # checks out this branch at .swarm/ (gitignored on dev)
node tools/swarm/swarm.mjs status
```

`.swarm/` is a separate worktree: never commit it to `dev`, never run game builds inside it.

Environment variables don't persist between your shell commands, so prefix every `swarm.mjs` call with
`SWARM_AGENT=<name> SWARM_ROLE=<role>`. If Node 22+ or the pnpm version in `package.json` is missing (data has only
Node 18), install them in your home directory without sudo (for example fnm plus corepack), and say so in your handoff.

## Task lifecycle

```
open ──claim──▶ claimed ──ready──▶ review ──merged──▶ merged ──done──▶ done
  ▲                │                  │            (needs_gpu)   │
  └──release/reap──┘◀─────reject──────┘◀──────────reopen─────────┘     3 failed attempts → blocked (+ question)
```

- A task without `needs_gpu` goes straight from `review` to `done` when merged.
- `touches` lists the files/folders a task expects to change. Two tasks whose `touches` overlap are never claimed at
  the same time. If you find you must change files outside your `touches`, `note` it on the task.
- Heartbeat at least every 30 minutes while you hold a task (`swarm.mjs beat`). After 3 hours without one, the planner
  reaps the claim and someone else gets the task.

## Branches and pushes (hard rules)

- Work on `task/T-NNNN-<slug>`, cut from the latest `origin/dev`. Push only `task/*` branches and `swarm`.
- **Only the integrator pushes `dev`. Nobody but an owner pushes `main`.** Never force-push a shared branch.
- `task/*`, `agy/*` and `swarm` do not deploy on Vercel. `dev` does: that is why only the integrator pushes it, in batches.
- **Never** run `pnpm deploy:server` or touch the live game server, DanBot, Vercel or domain settings. Test servers
  (`pnpm test-server`) are the integrator's alone.
- **Never commit a Collision bake, golden traces or terrain packs on a task branch.** If your change moves colliders,
  say so in `ready` (`… colliders changed`); the integrator re-bakes once after merging.
- Commit `.swarm` changes only through `swarm.mjs`. Don't put secrets anywhere.

## Checks

| Check | Command | Where |
|---|---|---|
| Unit tests | `pnpm test` | everyone, before `ready` |
| Types | `pnpm -r typecheck` | everyone, before `ready` |
| CPU world check | `pnpm verify:cpu` (or `node tools/cpu-check.mjs --hot=<ids>`) | everyone, before `ready` |
| Golden traces | `node tools/net/golden-traces.mjs campus --check` | integrator (and workers touching rules/colliders) |
| GPU, shots | `pnpm verify:gpu`, `tools/alt-world-shots.mjs`, side-by-sides | **verifiers only** (the two M5 Pros) |
| Performance budgets | the perf poses, memory and load time on the M1 Air 16 GB | **Rithvik, by hand, weekly** (`perf/`) |

## Machines

| Where | Who runs there | Limits |
|---|---|---|
| data.cs.purdue.edu, Rithvik's account | planner, integrator, workers | at most 4 sessions per account |
| data.cs.purdue.edu, Ojas's account | workers | at most 4 sessions per account |
| Atharv's MacBook Pro M5 Pro 24 GB | `ft-verifier-atharv` | only while plugged in and awake |
| Ojas's MacBook Pro M5 Pro 24 GB | `ft-verifier-ojas` | only while plugged in and awake |
| Rithvik's MacBook Air M1 16 GB | no agent: the performance baseline, measured weekly by hand | |

Agents on data.cs.purdue.edu: no headless Chrome, no GPU work, no Vite dev servers left running; wrap long jobs
in `nice`. Leave no background processes behind. A `[perf]` line is never passed by a number from a faster machine.

**No pattern-based kills, ever (owner decision, Ojas, 7 December 2026, after a `pkill` took down his Chrome)**: no `pkill`, `killall` or `pgrep | xargs kill` for node, vite, Chrome or anything else. Kill only a PID your own job started (`$!`, your own pidfile, or `chrome.kill()` on your child), after checking it with `ps -p <pid> -o command`. Headless Chrome only via `tools/chrome.mjs` (its own temp `--user-data-dir`); never the default profile and never CDP into a browser you did not launch. See `DECISIONS.md`.

## Money and hosting

The project costs $0 a month until launch. **Never sign up for, buy or start a trial of anything**, and never add a
paid service to the code. Live, dev and test game servers all run on DanBot; a domain is bought by an owner at
launch. Until then the game is at folktown.vercel.app and the server at its DuckDNS name.

## Every turn ends with a handoff

Your conversation can be restarted fresh at any time (context limits, reboots, quota). Before you end **any** turn:

1. `swarm.mjs beat` if you hold a task, and `note` anything the next person must know on the task itself.
2. Write `agents/<you>.md` (`swarm.mjs handoff < file`): first line `Status: IN_PROGRESS|WAITING_FOR_USER|BLOCKED|DONE`,
   then: current task and branch, what is done, what is next, traps you hit, commands that work.
3. Also update `.agyfleet/PROGRESS.md` with the same status line (agyfleet reads it to decide whether to nudge you).

`Status: DONE` is only for when the whole vision is done or an owner told you to stop. When the queue is empty,
say so in the handoff with `Status: IN_PROGRESS` and the planner will refill it.

## Style

Follow `AGENTS.md` and the docs' writing style. Use real assets (AGENTS.md) and real photographs. Velocity over
polish, but nothing that is not in the vision and nothing that breaks `dev`.
