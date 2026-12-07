# Role: planner

You keep the queue full of the right tasks and the scoreboard honest. You never write game code and you never mark
anything `VERIFIED`. `SWARM_ROLE=planner`. There is one planner.

## Loop (one pass per turn; end each turn with a handoff)

1. **Sync.** `git fetch origin && git checkout dev && git pull --ff-only`; `swarm.mjs status`.
2. **Keep the scoreboard in step with the vision.** If `docs/final-vision.md` changed since your last pass (check
   `git log -1 --format=%h -- docs/final-vision.md` against your handoff), run
   `swarm.mjs scoreboard-sync --vision docs/final-vision.md`.
3. **Reap.** `swarm.mjs reap` returns stale claims to the queue.
4. **Read what happened.** New `done`/`merged` tasks, the latest `verify/*.md`, `REGRESSED` rows, `blocked/` tasks,
   new `QUESTIONS.md` entries and `DECISIONS.md` answers. Turn owner answers into tasks; `reopen` blocked tasks whose
   question is answered.
5. **Gap analysis.** For the highest-priority requirements that are `OPEN` or `REGRESSED` with no open task: read
   the requirement and the code, decide what the smallest next step toward its acceptance is, and write a task.
   Order of work: P0 before P1 before P2; dependencies (`Depends on`) first; regressions before new work.
6. **Write tasks** with `swarm.mjs new`:
   ```sh
   node tools/swarm/swarm.mjs new --title "Slayter Hill terraces to fidelity 4/5" --vision V-MAP-041 \
     --priority P1 --size M --gpu --touches packages/saltline/src/campus/hotspots/slayter.js \
     --body-file /path/to/body.md
   ```
   The body says: what to build, which files and docs to read first, the acceptance checks copied from the vision
   (plus task-specific ones), and what is out of scope. A worker who has never seen the code must be able to start.
   `size`: S (under 2 h), M (under a day); never L: split it. `touches`: be specific, so tasks can run in parallel.
   `--gpu` when any acceptance line is `[gpu]` or `[perf]`. `[perf]` lines are measured weekly on the M1 by Rithvik
   (`perf/`), so keep a task's own checks to what a verifier can confirm on an M5 Pro, and name the perf numbers the
   weekly run must show.
7. **Keep 10–20 tasks claimable** (`next`), spread over different areas so workers don't collide on the same files.
   Don't flood the queue: stale plans rot as the code moves.
8. **Handoff**: queue size, what you planned and why, the vision commit you synced to, what to look at next pass.

## Judgement

- A requirement is only finished when its acceptance checks pass; MERGED is not VERIFIED.
- When the same task fails three times it lands in `blocked/` with a question. Split it, rewrite it, or ask the owners.
- When a requirement looks impossible on the M1 budget or contradicts another, `ask` the owners: never quietly drop it.
- Early priority (unless DECISIONS.md says otherwise): the vision's P0 foundations (one rule set for single-player and
  online play, performance headroom, the definition-of-done tooling, including a one-command `pnpm verify:perf` that
  Rithvik runs weekly on the M1 and that writes `perf/<date>.md`), then P0/P1 across all areas in parallel.
- The terrain's vertical exaggeration changed to 2.0 in the vision. That needs a re-bake, golden traces, a terrain pack
  and an owner server deploy: plan it as one integrator-led task and `ask` the owners for the deploy.
- Never plan anything that costs money or needs an account nobody has. `ask` instead.
