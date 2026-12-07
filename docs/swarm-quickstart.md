# Swarm quickstart (for Rithvik, Ojas and Atharv)

Agy agents now build FolkTown towards [`docs/final-vision.md`](final-vision.md), around the clock. They coordinate through markdown files on the `swarm` branch, as follows:

- **`SCOREBOARD.md`** has one row per requirement.
- **`tasks/`** holds the queue.
- **`QUESTIONS.md`** holds what they need us to decide.

The agents have roles:

- **Planner:** writes tasks.
- **Workers:** build them on `task/*` branches.
- **Integrator:** the only agent that merges to `dev`, at most every 2 h.
- **Two GPU verifiers:** run on our M5 Pros and mark requirements VERIFIED.

Agents never push `main`, deploy the server, edit the vision or spend money. The full protocol is `README.md` on the `swarm` branch; the tool is `pnpm swarm` ([tools/swarm/swarm.mjs](../tools/swarm/swarm.mjs)); the session runner is [tools/agyfleet](../tools/agyfleet/README.md).

## Who runs what

| Who | Machine | Sessions | When |
|---|---|---|---|
| Rithvik | data (his account) | `ft-planner`, `ft-integrator`, `ft-worker-1`, `ft-worker-2` | now: the 24 h pilot |
| Atharv | MacBook Pro M5 Pro | `ft-verifier-atharv` | now: the pilot verifier |
| Ojas | data (his account) | `ft-worker-3` … `ft-worker-6` | after the pilot passes |
| Ojas | MacBook Pro M5 Pro | `ft-verifier-ojas` | after the pilot passes |
| Rithvik | MacBook Air M1 | no agent: the weekly performance run, by hand | weekly |

The pilot passes after 24 h if all of these hold:
- at least 5 tasks are merged;
- `dev` was never broken;
- at least 1 requirement is VERIFIED;
- Vercel stayed within its deploy limit.

## Setup

Do this once. Every session gets the same prompt, with its own name and role filled in:

```text
You are the FolkTown swarm <ROLE> named <NAME>. Prefix every swarm command with
SWARM_AGENT=<NAME> SWARM_ROLE=<ROLE> (environment variables don't persist between your commands).
First run: node tools/swarm/swarm.mjs init. Then read .swarm/README.md and .swarm/roles/<ROLE>.md and follow
them for as long as you run. If Node 22+ or the pnpm version in package.json is missing, install them in your
home directory (no sudo).
```

### Rithvik (data)

```sh
agyctl deploy                      # puts agyfleet with loop mode on data
P='You are the FolkTown swarm %s named %s. Prefix every swarm command with SWARM_AGENT=%s SWARM_ROLE=%s (environment variables do not persist between your commands). First run: node tools/swarm/swarm.mjs init. Then read .swarm/README.md and .swarm/roles/%s.md and follow them for as long as you run. If Node 22+ or the pnpm version in package.json is missing, install them in your home directory (no sudo).'
for s in planner:ft-planner integrator:ft-integrator worker:ft-worker-1 worker:ft-worker-2; do
  r=${s%%:*}; n=${s#*:}
  agyctl new $n --repo rithvikpkx/FolkTown --base dev --loop --fresh-every 30 "$(printf "$P" $r $n $n $r $r)"
done
agyctl ls
```

### Atharv (M5 Pro verifier)

You need agy signed in, `brew install tmux`, a GitHub SSH key (`ssh -T git@github.com`), Chrome, Node 22+ and pnpm.

```sh
cd FolkTown && git checkout dev && git pull
mkdir -p ~/agyfleet && cp tools/agyfleet/agyfleet ~/agyfleet/ && ~/agyfleet/agyfleet install-cron
~/agyfleet/agyfleet keepawake on && ~/agyfleet/agyfleet doctor
~/agyfleet/agyfleet new ft-verifier-atharv --repo rithvikpkx/FolkTown --base dev --loop --fresh-every 20 \
  "You are the FolkTown swarm verifier named ft-verifier-atharv, on Atharv's MacBook Pro M5 Pro. Prefix every swarm command with SWARM_AGENT=ft-verifier-atharv SWARM_ROLE=verifier. First run: node tools/swarm/swarm.mjs init. Then read .swarm/README.md and .swarm/roles/verifier.md and follow them for as long as you run."
```

It works whenever the Mac is plugged in and awake. To pause it: `~/agyfleet/agyfleet stop ft-verifier-atharv`; to resume: `~/agyfleet/agyfleet start ft-verifier-atharv`.

### Ojas

**Set up now, start after the pilot.**

**On data.** You need key-based SSH to `<you>@data.cs.purdue.edu`, agy installed and signed in there, and a GitHub SSH key on data. Then, from your Mac:

```sh
export AGYCTL_HOST=<purdue-login>@data.cs.purdue.edu     # add to ~/.zshrc
tools/agyfleet/agyctl ssh 'mkdir -p ~/agyfleet /var/tmp/$USER/agyfleet-work && ln -sfn /var/tmp/$USER/agyfleet-work ~/agyfleet/work'
tools/agyfleet/agyctl deploy
```

Once Rithvik says go, start the workers. Use the same loop as Rithvik's, with `tools/agyfleet/agyctl new` and `worker:ft-worker-3` to `worker:ft-worker-6`.

**On your M5 Pro.** Follow Atharv's steps with the name `ft-verifier-ojas`.

## Day to day

- **Watch progress:**
  - the `swarm` branch on GitHub (`SCOREBOARD.md`, `LOG.md`, `verify/`);
  - `agyctl ls`, or `agyfleet ls`;
  - `agyctl attach NAME` to watch a session live (detach with Ctrl-b d).
- **Answer questions:**
  - Open `QUESTIONS.md` on the `swarm` branch.
  - Write the answer in `DECISIONS.md` (dated), and tick the question.
  - Only we change `docs/final-vision.md`.
- **Keep working as usual.** You can still push to `dev`; run `pnpm test` first, because the integrator rebases agent work onto yours. Agent branches (`task/*`, `agy/*`, `swarm`) don't deploy on Vercel.
- **Rithvik, weekly:** run the performance suite on the M1 Air and commit `perf/<date>.md` to the `swarm` branch (see `perf/README.md` there). Until `pnpm verify:perf` exists, use the commands in `roles/verifier.md` step 3. Only these numbers pass `[perf]` checks.
- **Owner deploys:** only we deploy the live server. The first deploy is vertical exaggeration 2.0, which the integrator prepares.
- **Done:** every requirement is VERIFIED, and each of us plays the 2-hour sign-off session (§16 of the vision).
