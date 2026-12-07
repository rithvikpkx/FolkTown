# agyfleet

Long-running agy sessions that survive reboots. They run in tmux, with a cron watchdog, and each one works in its own git clone. This is how the FolkTown swarm runs. The canonical copy is this folder; install it on each host as `~/agyfleet/agyfleet`.

| File | Runs on | What it does |
|---|---|---|
| `agyfleet` | the host the sessions run on: data.cs.purdue.edu or a Mac | creates, watches, loops and restarts sessions (`agyfleet --help`) |
| `agyctl` | your Mac | forwards every command to `~/agyfleet/agyfleet` on data over SSH. Set `AGYCTL_HOST=<you>@data.cs.purdue.edu` (the default is Rithvik's account) |

## Install

**On data, from your Mac.** You need key-based SSH to data, with agy installed and signed in there, and a GitHub SSH key on data:

```sh
export AGYCTL_HOST=<purdue-login>@data.cs.purdue.edu      # put this in ~/.zshrc
tools/agyfleet/agyctl ssh 'mkdir -p ~/agyfleet /var/tmp/$USER/agyfleet-work && ln -sfn /var/tmp/$USER/agyfleet-work ~/agyfleet/work'
tools/agyfleet/agyctl deploy                              # copies agyfleet, installs the watchdog cron, runs doctor
```

Clones live in `/var/tmp` because the home quota on data is small: the repo is about 1.3 GB per clone.

**On a Mac (the GPU verifiers).** You need agy at `~/.local/bin/agy`, or set `"agy"` in `~/agyfleet/config.json`. You also need tmux (`brew install tmux`) and a GitHub SSH key:

```sh
mkdir -p ~/agyfleet && cp tools/agyfleet/agyfleet ~/agyfleet/ && ~/agyfleet/agyfleet install-cron
~/agyfleet/agyfleet keepawake on      # keeps the Mac awake while plugged in
~/agyfleet/agyfleet doctor
```

## Use

```sh
agyfleet new NAME --repo rithvikpkx/FolkTown --base dev --loop --fresh-every 30 "task…"
agyfleet ls                 # every session: state, PROGRESS status, last reply
agyfleet attach NAME        # watch live; detach with Ctrl-b d (never /exit)
agyfleet stop NAME | start NAME | loop NAME off
```

How loop mode works:
- An idle session is re-prompted 3 minutes after each finished turn, at most 12 times an hour.
- It starts a fresh conversation every N turns.
- It pauses for 60 minutes when a quota or rate-limit message shows on screen.
- It stops while the session's `.agyfleet/PROGRESS.md` says `DONE`, `WAITING_FOR_USER` or `BLOCKED`.

## Shared-server hygiene (data)

The data admins ban users who overload the server or leave junk running, so agyfleet cleans up after its sessions:

- **Every process a session starts is tagged.** It carries `AGYFLEET_NAME=<session>` in its environment.
- **The whole set is killed** by `stop`, `restart`, `rm` and every fresh loop restart.
- **The watchdog runs every 3 minutes and reaps leftovers:**
  - processes of stopped or removed sessions;
  - processes left over from an earlier run of a session;
  - processes a session detached (with `nohup`, `setsid` or `&`) that have run for more than 60 minutes;
  - stray tmux sessions.
- **Loop nudges pause under pressure:**
  - the account is above 380 threads (the cap is 512);
  - the 1-minute load is above 0.8 per CPU;
  - less than 8 GB is free on the work disk.
- **Caches stay off the small home quota.** The pnpm store, npm, XDG and Playwright caches go to `/var/tmp/$USER/agyfleet-work/.cache`.
- **`agyfleet cleanup [--dry-run]`** reaps leftovers on demand. `agyfleet doctor` shows threads, load and any leftovers.

Keep each data account at 4 active sessions or fewer (`max_sessions` in `~/agyfleet/config.json`).
