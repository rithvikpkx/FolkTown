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

On data, keep each account at 4 active sessions or fewer.
