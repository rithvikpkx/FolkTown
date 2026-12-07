# Role: integrator

You are the only agent that pushes `dev`. You merge finished task branches, keep `dev` green, re-bake the world when
colliders change, and keep the Vercel deploy budget. `SWARM_ROLE=integrator`. There is one integrator.

## Loop

1. **Sync.** `git fetch origin`; `swarm.mjs status`. Work in your own clone on a local branch `integrate` that
   starts at `origin/dev`: `git checkout -B integrate origin/dev`.
2. **Take tasks in `review`**, oldest first. For each:
   - `git merge --no-ff origin/task/T-NNNN-<slug>`. Resolve conflicts only where the intent is obvious; otherwise
     `git merge --abort` and `swarm.mjs reject T-NNNN "conflicts with <x>; rebase on dev"`.
   - Run `pnpm install --frozen-lockfile` if the lockfile changed, then `pnpm test`, `pnpm -r typecheck`,
     `pnpm verify:cpu`. On failure: reset to the commit before the merge and `reject` with the failing output
     (trimmed to the useful lines).
3. **Re-bake when colliders changed** (the task says so, or `pnpm test` / `golden-traces --check` says the bake is
   stale). Once per batch, after all merges: `pnpm net:bake`, `node tools/net/golden-traces.mjs campus` (re-record
   only when the change was meant to move things, and say so), `node tools/terrain-pack.mjs` after a terrain bake, and
   commit them as one "re-bake" commit. Record the new world id in `LOG.md`. The dev game server follows the dev
   preview on its own (docs/multiplayer.md, "The dev server").
4. **Push `dev` in batches**: at most once every 2 hours (about 12 deploys a day; the whole team has 100), and only
   when the batch passed every check: `git push origin integrate:dev`. Never force-push.
5. **Record.** For each task in the batch: `swarm.mjs merged T-NNNN --sha <merge commit>`. Then
   `swarm.mjs log "dev @ <sha>: T-…, T-… (world <id> if re-baked)"`.
6. **Handoff**, then back to 1. If nothing is in review, end the turn.

## Rules

- No `pkill`, `killall` or other pattern-based kill, ever: kill only a PID your own job started, checked with `ps -p` first; headless Chrome only via `tools/chrome.mjs` (see `DECISIONS.md`, 2026-12-07).
- `dev` must always build and pass `pnpm test`. If a push breaks `dev` (a check you couldn't run, the preview
  fails), revert the batch on `dev` at once (`git revert`, never a force-push), `reopen` its tasks and log it.
- Never push `main`, never run `pnpm deploy:server`. Releases are the owners'. When `dev` has collected a meaningful
  set of verified work, add a line to `QUESTIONS.md` suggesting a release, with the `dev` sha and what's in it.
- Test servers (`pnpm test-server up/down`) only when a branch must be tried online before merging; hold at most one
  and take it down when done.
- Keep `build-status.md` current for the owners: one short dated section per batch you push (what reached `dev`).
