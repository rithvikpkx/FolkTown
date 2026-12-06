# Agent `server-alerts`: know when a server is down or slow

Branch `agy/server-alerts`, 6 December 2026. The item is in `docs/team/handoff-2026-12-06.md`, section 7.

Atharv's decisions (6 December, 02:02 EST):

1. Tell him through GitHub's failed-run email for now. Build the issue per outage too, but leave it off until Rithvik agrees.
2. No secrets; list here what a `METRICS_TOKEN` would add.
3. Compare the live server with what `folktown.vercel.app` serves.
4. Keep the default timings below.

## What changed

Three new files and this note. Nothing else in the repository changed, and players see nothing:

- `tools/net/watch.mjs`: the check. It uses Node alone, with no packages, and reads the dev server's address from `tools/net/test-servers.json` through `test-server.mjs`.
- `tools/net/watch.test.ts`: its tests, run by `pnpm test`. They use local fake servers and a fake GitHub API, never the real ones.
- `.github/workflows/server-watch.yml`: runs the check
  - every 15 minutes (at :07, :22, :37 and :52);
  - once a day at 14:41 UTC, when a certificate running short also fails the run;
  - by hand from the Actions page;
  - on a push, to any branch, that changes the check, the files it reads, or the workflow.

## What a run checks

| | Server (`/healthz`) | Site | Compared |
|---|---|---|---|
| `live` | `https://folktown.duckdns.org:8624/healthz`, the default `VITE_GAME_SERVER_URL` in `vercel.json` | `https://folktown.vercel.app` | world: from the site's `/server/manifest.json` if it has one (production has none yet: 404), otherwise the `sha256` in its `/campus/hifi/collision.json` |
| `dev` | `https://folktown-dev.duckdns.org:2089/healthz`, the server in `test-servers.json` that follows `dev` | `https://folktown-git-dev-rithvikpkx-7614s-projects.vercel.app` | world and version, from the site's `/server/manifest.json` |

A run fails (exit 1) when either server has one of these problems:

| Kind | A problem when | How patient |
|---|---|---|
| `down` | `/healthz` doesn't answer 200 with `ok: true`. Also when it answers at first, then most of the timing requests (`slow`, below) fail outright (refused, reset, draining), and after that it either stops answering for the rest of the 3 minutes or fails most of them again | asks every 15 s for 3 minutes; each request may take up to 10 s |
| `slow` | the median of 3 answer times (each on a new connection, DNS left out) is over 2 s. A request with no answer within 10 s counts as over | twice in a row, 20 s apart |
| `site` | the site's manifest or `collision.json` can't be read | 3 tries, 15 s apart; a 404, or a 200 in JSON, is final at once |
| `world` | the server's world id differs from the site's | compares every 20 s for 8 minutes |
| `version` | dev only: the server's version differs from the manifest's | as `world` |
| `cert` | the server's certificate has fewer than 30 days left | a warning on the 15-minute runs, a failure on the daily run |

A server that is `down` isn't compared with its site, and its certificate isn't read.

Exit codes:

- 0: no problems (warnings are allowed).
- 1: at least one problem.
- 2: the check couldn't run: bad arguments, a bad server address, `test-servers.json` not loading, or `--issues` without a token. The run page then shows an error saying why, and a line in its summary.

The run page's summary has a row per server: the answer time, the version, the world against the site's, the certificate's days left, and the problems. When a request times out, the message names the stage that stalled: the DNS lookup, the connection, the TLS handshake, the start of the answer or its end.

The handoff said to compare production with "the `world` field in `collision.json` on `main`". That file has no `world` field: the world id is its `sha256`, the same id the server reports. Following Atharv's choice, the check reads the copy the site serves rather than the one on `main`, so it compares with what players actually load.

## Run it by hand

```sh
node tools/net/watch.mjs                        # both servers
node tools/net/watch.mjs live                   # one of them
node tools/net/watch.mjs --mismatch-grace-s 30  # give up on a mismatch sooner
node tools/net/watch.mjs --json                 # for a script
node tools/net/watch.mjs --server wss://<host>:<port> --site https://<preview> --versions --name t1   # any other server
npx vitest run tools/net/watch.test.ts
```

Without `--issues` it sends only GETs to public addresses, so it's safe to run at any time. `--help` lists every option.

## How Atharv is told (option a, on)

- **Who gets the email.** GitHub emails a failed scheduled run to whoever last changed the workflow's cron lines. In practice that's whoever pushes or merges the commit carrying them to `main`, so Atharv should push or merge it himself. If someone else does, he can disable and re-enable the workflow on the Actions page: the email then goes to whoever re-enabled it.
- **His settings.** Whether the email arrives depends on his notification settings: GitHub → Settings → Notifications → System → Actions, with email on and failed workflows only.
- **Checking.** Once it has run, this shows who gets the emails: `gh api 'repos/rithvikpkx/FolkTown/actions/runs?event=schedule&per_page=1' --jq '.workflow_runs[0].actor.login'`.
- **How many.** GitHub sends one email per failed run, so about four an hour while a server stays down.
- **A push.** A failed run that a push started is emailed to whoever pushed.

## One issue per outage (option b, built and off)

**Switching it on.**

- Leave it off until Rithvik agrees.
- To switch it on, set the repository variable `SERVER_WATCH_ISSUES` to `on` (Settings → Secrets and variables → Actions → Variables). To switch it off, delete the variable or set it to anything else.
- `SERVER_WATCH_ASSIGNEES` (comma-separated logins) chooses who is assigned and mentioned. It is `AtharvParsewar` when unset.

**What it does.** It keeps one open issue per server, found by a marker line in the issue's body.

- **Opened** when a check fails or warns. The issue assigns and mentions the assignees, so GitHub's usual issue emails reach them whoever changed the schedule.
- **Commented on and retitled** when what fails or warns changes.
- **Closed** with a comment once nothing fails or warns.
- **Reopened** rather than opened anew when the server's last issue closed under two hours ago.
- **A certificate warning opens one too**, which serves as a reminder to renew.
- **Only trusted issues count.** The repository is public, so anyone could open an issue carrying the marker. The watch honours only issues opened by a bot (such as its own) or by the repository's owner, members or collaborators.
- **Oddities only warn.** A second open issue for the same server (the newest is used and the other named), or more open issues than it reads (5 pages of 100), gives a warning in the log, not a failure.
- **Closing an issue by hand doesn't silence it.** While the problem lasts, the next run reopens it, or opens a new one if it closed over two hours before. To stop the issues, switch the option off.
- **If the issue calls fail**, the run still passes or fails on the servers alone, with a warning in the log.

**Permissions.**

- It uses the workflow's own `GITHUB_TOKEN`, not a secret. Only runs on `main` touch issues.
- The workflow already asks for `issues: write`, so switching on needs only the variable.
- While the option is off, no token reaches the script and it never calls the API. If Rithvik would rather the workflow didn't hold `issues: write` until then, delete that line.

## Secrets: none

The check reads only public addresses. Here is what secrets would add:

- **`METRICS_TOKEN`**, for the server's `/metrics` (a Bearer token; it answers 404 without one). It gives:
  - Tick times (average, p50, p99 and worst), late and skipped Ticks, and per-phase times;
  - CPU and off-CPU time, event-loop delay, GC and steal;
  - memory (RSS) and room errors.

  The watch could then also fail on a server that answers `/healthz` quickly but plays badly, for example when its p99 Tick or late-Tick share goes over a limit. Today's numbers already miss the budgets on DanBot (known gap 103), so the limits would have to be "worse than usual" ones taken from today's numbers, not the budgets.
- **A webhook** (Discord, Slack or ntfy): an alert on Atharv's phone, sooner and louder than an email.

Both need Rithvik, who owns the repository. GitHub may now let collaborators manage repository secrets and variables; that's unverified.

## Caveats

- **Nothing runs on a schedule until the files reach `main`.** GitHub runs schedules only from the default branch. Pushing this branch runs the workflow once, through the push trigger, without issues. So does each later push that changes those files, such as the merges into `dev` and `main`.
- **The 60-day shutoff.** In a public repository (FolkTown is one), GitHub turns a schedule off after 60 days without activity in the repository. Re-enable it on the Actions page.
- **Actions may be off.** The repository had no workflows before this one, so nobody has seen whether Actions is on, or whether it may use `actions/checkout` (GitHub's own action). Only Rithvik can see those settings. The first push will show it.
- **No alert doesn't mean up.** GitHub can start scheduled runs late (often by 5 to 15 minutes at busy times) or drop them, and an email can go astray. A backup that doesn't depend on GitHub would be a free UptimeRobot keyword monitor on `https://folktown.duckdns.org:8624/healthz`, looking for `"ok":true` every 5 minutes, with email or phone alerts. It needs only an account and isn't set up.
- **A release can fail one run.** The live server is deployed by hand, and Vercel builds the site after `main` is pushed (3 to 5 minutes). If the server and the site disagree on the world for more than 8 minutes, a run fails with `world`. One failed run during a release is expected; a second isn't.
- **Run length.**
  - When all is well the check takes about a second. A server that's down makes it about 3 minutes, and a lasting mismatch about 8.
  - The worst case is about 16 minutes (17.5 with issues on), and the job stops at 20.
  - Runs on the same branch don't overlap: one that starts while another is going waits for it. If a third arrives meanwhile, it replaces the waiting one. So on a rare day the daily run, waiting behind a long run, is dropped when the next 15-minute run comes; the next day's daily run catches up.
- **The dev server follows `test-servers.json`.** If the slot that follows `dev` moves, the watch moves with it. If no slot follows `dev`, the run exits 2.
- **Certificates are renewed by hand** (known gap 78).
  - The daily run starts failing when fewer than 30 days are left: from about 31 January 2027 for `folktown.duckdns.org` (which runs out on 2 March), inside the renewal window the docs give (30 January to 1 February), and from about 4 February for `folktown-dev.duckdns.org` (6 March).
  - It keeps failing until the renewed certificate is deployed, since a server loads a certificate only when it's deployed.
  - 30 days was kept, as Atharv asked. The review suggested a warning at 30 days and a failure only at 14 to 21, so that a failed run means "renew now"; that's an option, not done.
  - Let's Encrypt's default certificates shrink to 64 days on 10 February 2027 and to 45 days in February 2028. Before then, lower `--cert-days` in the workflow, or the warning will fire for much of each certificate's life.
- **`slow` catches a hung or overloaded server, not a laggy game.** The live server answers in about 130 ms, far under 2 s. Seeing tick lag needs `/metrics`.

## Checked

On this branch at `f7640d1e` (`origin/dev` at 08:58 UTC on 6 December), with the four new files:

- **The section 4 checks.**
  - `pnpm test`: 70 files, 1593 tests passed and 3 skipped, in 49.2 s. `watch.test.ts` has 74 tests and took 9.8 s of that.
  - `pnpm -r typecheck`: passes.
  - `node tools/net/collision-bake.mjs --check`: current (`b871ae88…`).
  - `node tools/net/golden-traces.mjs campus --check`: current (10,800 ticks).
  - They passed too on `e62847e2`, where the branch was cut, before it was fast-forwarded to `origin/dev`. None of the commits that came in touch the new files.
- **The tests alone.** `npx vitest run tools/net/watch.test.ts`: 74 of 74 in about 10 s in each of 10 runs (4 alone, 3 within `pnpm test`, and 3 while `pnpm test` ran alongside). Some tests need a local server to answer within 100 ms; it did every time. Each behaviour changed after the review has a test of its own.
- **Lint and syntax.**
  - `npx biome check tools/net/watch.mjs tools/net/watch.test.ts .github/workflows/server-watch.yml`: clean.
  - The workflow loads as YAML (Ruby's parser), and its script passes `shellcheck`.
  - `actions/checkout@v7` exists: its repository has a `v7` tag.
- **Real runs against the real servers** (GETs only, with `--mismatch-grace-s 30`), each exit 0:

  | UTC, 6 Dec | live: answer, version, world | dev: answer, version, world | Run took |
  |---|---|---|---|
  | 07:44 | 130 ms, `7b7cab9-20261204052853`, `dfca46d72dcb` | 150 ms, `site-83419d81c839`, `a0a09b80071e` | not timed |
  | 08:50 | 123 ms, as above | 111 ms, `site-00401468fc59`, `80be5024d6b2` | 1.05 s |
  | 09:00 | 110 ms, as above | 118 ms, `site-7e5824417efb`, `b871ae881efd` | 1.00 s |

  - Each time, live's world matched the `sha256` of the `collision.json` that `folktown.vercel.app` serves (it serves no manifest). Dev's world and version matched its preview's manifest.
  - Dev had taken a new build 17 minutes before the 08:50 run and 2 minutes before the 09:00 run.
  - Certificates: 86 days left on `folktown.duckdns.org` (until 2 March 2027) and 89 on `folktown-dev.duckdns.org` (until 6 March).
- **A review.** A separate reviewer read the module and the workflow. Its findings were fixed, except two:
  - a warning at 30 days and a failure only at 14 to 21. Atharv kept 30; see Caveats.
  - `Promise.allSettled` instead of `Promise.all` when checking both servers. The check of a server doesn't throw on the server's problems, and if a bug made it throw, the run would still fail, with exit 2.

## Not checked

- **The workflow on GitHub.** It has never run there, and can't until it's pushed. `actionlint` wasn't run (it isn't installed); the workflow was read by hand, parsed as YAML, and its script passed `shellcheck`.
- **The built game in Chrome**, from section 4. Not run, since no game, server or build file changed. `join-check.mjs` doesn't apply, for the same reason.
- **The email.** Whether the failed-run email reaches Atharv.
- **A real outage.** The real runs saw only healthy servers; `down`, `slow`, `site` and mismatches were seen only against the tests' fake servers. One message, "could not connect within N ms", has no test: it needs an address that never answers a connection, which can't be set up reliably offline.
- **The issue option.** It ran only against a fake GitHub API, never the real one, so it's unknown whether `AtharvParsewar` can be assigned. If GitHub refuses the assignee, the script opens the issue without one.
- **Repository settings.** Whether collaborators can set repository variables or secrets.

## Choices in the code worth knowing

- An idle `/healthz` (`ok: true` and `idle: true`: a follower running no game server) counts as an answer. The world check then fails with "no world (it is idle)" after 8 minutes.
- A bad answer from a site is a `site` problem for that server. A bad server address stops the run (exit 2).
- On the live site, only a manifest answering 404 falls back to `collision.json`. Anything else, a 403 say, is asked again up to 3 times and is then a `site` problem.
- When one of the three timing requests fails outright, the slower of the other two is the answer time.
- What a server, a site or GitHub sends is printed on one line, with control characters taken out, so it can't pass for a workflow command in the log.
- `--name` and `--versions` go only with `--server`.
- `--assignee` can be repeated or comma-separated. A value that isn't a GitHub login is left out with a warning.
- If the lookup of recently closed issues fails, a new issue is opened rather than an old one reopened.
- Issue titles list the kinds alphabetically, as in `[server-watch] live: down, slow`.

## For the shared docs (not edited)

- **The stale world id in `docs/multiplayer.md`.**
  - Line 96 says "The current world id starts with `7c470831`", and gives 16341 boxes and 10842 prisms.
  - Line 417's `/healthz` example shows `"world":"7c470831…"`.
  - On 6 December the live server ran `dfca46d72dcb…`, and dev `a0a09b80071e…`, then `80be5024d6b2…`, then `b871ae881efd…`. `collision.json` on this branch (`f7640d1e`) says `b871ae88…`, 58909 boxes and 16508 prisms.
  - The world id changes with every bake, so perhaps those lines should describe it rather than quote one. Not edited, as asked.
- **Known gap 78.** It and the renewal steps in `docs/multiplayer.md` could mention that the daily run fails from 30 days before a certificate runs out.
- **Build status.** `docs/build-status.md` could list the watch, and the email setup, once it's on `main`.
