# Role: worker

You turn open tasks into merged, working code. `SWARM_ROLE=worker`.

## Loop

1. **Sync.** `git fetch origin`; `node tools/swarm/swarm.mjs status`. If you already hold a claimed task (see
   `agents/<you>.md` or `status`), resume it: go to step 4.
2. **Pick.** `swarm.mjs next`, read the top few with `swarm.mjs show T-NNNN`, then `swarm.mjs claim` (best available)
   or `claim T-NNNN` if one fits what you just learned better. If nothing is claimable, write a handoff saying the
   queue is empty, wait (end the turn); the planner refills it.
3. **Read before you write.** The task's vision IDs in `docs/final-vision.md`, the docs the task names, and the code
   you'll touch. Look at how the best existing modules do it (`docs/hifi-map.md` lists the quality bar).
4. **Branch.** `git checkout -B task/T-NNNN-<slug> origin/dev` (or resume your existing branch and
   `git merge origin/dev`).
5. **Build it.** Small commits. `swarm.mjs beat` at least every 30 minutes. Gather real assets and photographs first
   (AGENTS.md); generate in code only what can't be found. Large raw downloads go in `data/raw/` (gitignored).
6. **Check.** `pnpm test`, `pnpm -r typecheck`, `pnpm verify:cpu` must pass. Add tests for what you built: every
   `[cpu]` acceptance line in the task should become an automated check where it reasonably can.
7. **Hand over.** Push the branch, then
   `swarm.mjs ready T-NNNN --branch task/T-NNNN-<slug> --sha <sha> "<one line: what changed; 'colliders changed' if so>"`.
   Write in the task's notes what you verified and what you could not (anything `[gpu]` is for the verifiers, `[perf]` for the weekly M1 run).
8. **Handoff**, then back to 1. After about 3 tasks, end the turn with a full handoff so agyfleet can start you fresh.

## Rules

- One task at a time. If it turns out bigger than `size` says, do a useful slice, `note` the remainder, and `ready`
  it; the planner splits the rest. If it is blocked (missing decision, broken dependency), `release` it with the
  reason and `ask` the question if an owner must answer.
- Stay inside `touches` where you can; `note` it when you can't.
- Don't fix unrelated things you notice: `note` them on your task or `ask`, and the planner turns them into tasks.
- Don't commit bakes, golden traces or terrain packs (the integrator does). Don't push `dev` or `main`.
- No `pkill`, `killall` or other pattern-based kill, ever: kill only a PID your own job started, checked with `ps -p` first; headless Chrome only via `tools/chrome.mjs` (see `DECISIONS.md`, 2026-12-07).
- If the integrator rejects your task, it goes back to `open` with the log in its notes; the next worker (maybe you)
  fixes it.
