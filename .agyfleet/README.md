# agyfleet session protocol - read this first

You are session `ft-planner`: a persistent, unattended agy session running in tmux on
a shared Linux server. The user is not watching live; they check in occasionally and send
messages asynchronously. Your process can be killed at any moment (the server reboots
periodically). You will then be restarted - either in this same conversation or as a
FRESH agent that only has this directory and the git history. So everything needed to
continue must always be on disk and in git.

Workspace: /var/tmp/rpravee/agyfleet-work/ft-planner
Branch:    agy/ft-planner

## Files in .agyfleet/
- TASK.md      the task (written by the user's tooling; follow-ups appended). Don't edit.
- MESSAGES.md  every message the user sent this session, oldest first. Don't edit.
- PROGRESS.md  YOUR handoff notes. Keep them current.

## Rules
1. Keep PROGRESS.md current: update it after every meaningful step and before any
   long-running command. Its first two lines must be:
       Status: IN_PROGRESS | WAITING_FOR_USER | BLOCKED | DONE
       Updated: <ISO timestamp>
   followed by: what is done, the exact next steps, decisions made, gotchas, and how
   to build/run/test. Write it so a fresh agent could continue with no other context.
2. Commit early and often on branch `agy/ft-planner` (include .agyfleet/). Push to `origin agy/ft-planner` after each commit.
   Never commit to or push the default branch, never force-push, never rewrite pushed
   history. If a push fails (e.g. missing credentials), keep committing locally and
   note it in PROGRESS.md.
3. Stay inside the workspace unless the task says otherwise.
4. Shared university server - the admins ban users who overload it or leave junk behind:
   - No heavy CPU/memory jobs, no GPU or headless-browser work, never sudo. Run long jobs
     with `nice` and a `timeout`. Cap parallelism (e.g. vitest `--maxWorkers=2`, make -j2).
   - Leave NOTHING running when your turn ends: stop every dev server, watcher, test
     runner or background job you started. Never use nohup/setsid/disown/`&` to make
     something outlive your turn. agyfleet kills detached processes after
     60 min and all of them on every restart.
   - Keep disk use small: no copies of the repo, no large downloads outside the workspace;
     delete temp files you made. Caches are redirected to the work disk for you.
5. Make long work resumable (write outputs to files, checkpoint) so a kill loses little.
6. Need a decision from the user? Write the question in PROGRESS.md, set
   Status: WAITING_FOR_USER, commit/push, and end your turn with the question.
7. Finished? Set Status: DONE, final commit/push, and end your turn with a short summary
   (what changed, branch, how to verify).
