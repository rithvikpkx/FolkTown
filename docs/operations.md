# FolkTown Operations Runbook

Canonical host inventory, outside-service cost ledger, and step-by-step operator procedures for FolkTown (`V-OPS-003`, `V-OPS-004`, `V-OPS-010`, `V-OPS-017`, `V-OPS-020`, `V-OPS-023`, `V-OPS-026`, `V-DONE-018`).

> [!IMPORTANT]
> **Security & Cost Rules**
> - Never commit, print, or paste `.env*` values, DanBot API keys, TLS private keys, or bearer tokens. Keep all deploy env files (`chmod 600`) and TLS keys outside git checkouts.
> - Pre-launch monthly operating cost is **$0.00/month**. Agents never sign up for paid services, never buy domains, never run `pnpm deploy:server`, and never push `main`.

---

## Host Inventory (`V-OPS-003`)

Every FolkTown game server — `live`, `dev`, and all ten `t1`–`t10` branch test servers — runs as a **separate DanBot Hosting server instance** inside the owners' existing donator slot at **$0.00/month** incremental cost. Each instance has its own container, Node process, `/home/container` directory, and allocated TCP port, so a crash, drain, or deploy on `dev` or `t1`–`t10` never restarts `live`. **No VPS, cloud VM, or other game host is used.**

| Role / Slot | Host Provider | Node (`IPv4`) | DanBot Server ID | Endpoint (`wss://`) | Deployment Mode |
|---|---|---|---|---|---|
| `live` | DanBot Hosting | `Dono-03` (`82.38.134.56`) | `dbe1d5d3` | `wss://folktown.duckdns.org:8624` | Production (`main`), deployed explicitly via `pnpm deploy:server` |
| `dev` | DanBot Hosting | `Dono-01` (`82.38.134.68`) | `af2d7cbd` | `wss://folktown-dev.duckdns.org:2089` | Runs `follow.mjs` following the `dev` Vercel preview |
| `t1` | DanBot Hosting | `Dono-03` (`82.38.134.56`) | `87736f0c` | `wss://folktown.duckdns.org:4553` | On-demand branch test pool (`pnpm test-server up`) |
| `t2` | DanBot Hosting | `Dono-03` (`82.38.134.56`) | `dc017395` | `wss://folktown.duckdns.org:5466` | On-demand branch test pool (`pnpm test-server up`) |
| `t3` | DanBot Hosting | `Dono-03` (`82.38.134.56`) | `f08389e0` | `wss://folktown.duckdns.org:1881` | On-demand branch test pool (`pnpm test-server up`) |
| `t4` | DanBot Hosting | `Dono-03` (`82.38.134.56`) | `05229b44` | `wss://folktown.duckdns.org:2447` | On-demand branch test pool (`pnpm test-server up`) |
| `t5` | DanBot Hosting | `Dono-01` (`82.38.134.68`) | `7d84e031` | `wss://folktown-dev.duckdns.org:8760` | On-demand branch test pool (`pnpm test-server up`, preferred first) |
| `t6` | DanBot Hosting | `Dono-01` (`82.38.134.68`) | `422324ac` | `wss://folktown-dev.duckdns.org:7921` | On-demand branch test pool (`pnpm test-server up`) |
| `t7` | DanBot Hosting | `Dono-01` (`82.38.134.68`) | `9ebd414b` | `wss://folktown-dev.duckdns.org:7365` | On-demand branch test pool (`pnpm test-server up`) |
| `t8` | DanBot Hosting | `Dono-01` (`82.38.134.68`) | `ebca0b21` | `wss://folktown-dev.duckdns.org:2374` | On-demand branch test pool (`pnpm test-server up`) |
| `t9` | DanBot Hosting | `Dono-01` (`82.38.134.68`) | `f99d4b71` | `wss://folktown-dev.duckdns.org:8503` | On-demand branch test pool (`pnpm test-server up`) |
| `t10` | DanBot Hosting | `Dono-01` (`82.38.134.68`) | `6cbcb4f1` | `wss://folktown-dev.duckdns.org:9882` | On-demand branch test pool (`pnpm test-server up`) |

Non-FolkTown instances in the shared DanBot panel (`ffa0094d`, `f979371e`, `7137f9ca`, `4118f6ae`) belong to other workloads and must never be modified.

---

## Outside Services & `$0/month` Cost Table (`V-OPS-020`, `V-DONE-018`)

Every outside service used by FolkTown runs on a **free plan** or on **already-owned hardware / existing donator capacity**, with **no paid host and no paid plan before launch**.

| Service | Purpose | Plan / Tier | Pre-Launch Monthly Cost | Post-Launch Cost |
|---|---|---|---|---|
| **Vercel** | Static web hosting & CDN (`folktown.vercel.app` and branch previews, <= 100 deploys/day) | Hobby (Free) | `$0.00/month` | `$0.00/month` |
| **DanBot Hosting** | `live`, `dev`, and `t1`–`t10` Node game servers + SQLite player store | Existing owner donator slot ($0 recurring) | `$0.00/month` | `$0.00/month` |
| **DuckDNS** | Pre-launch DNS (`folktown.duckdns.org`, `folktown-dev.duckdns.org`) | Free | `$0.00/month` | `$0.00/month` (retired after domain cutover) |
| **Let's Encrypt (`acme.sh`)** | ECDSA TLS certificates via DNS-01 challenge | Free | `$0.00/month` | `$0.00/month` |
| **GitHub** | Source repo (`rithvikpkx/FolkTown`), `swarm` task branch, Actions `/healthz` monitor, encrypted backup artifacts | Free | `$0.00/month` | `$0.00/month` |
| **Open-Meteo** | West Lafayette live weather polled server-side at most once per 15 min (never called by clients) | Free non-commercial | `$0.00/month` | `$0.00/month` |
| **Cloudflare** | Authoritative DNS, TLS edge, and Origin Rules (`play.<domain>`, `dev.<domain>`) at launch | Free | `$0.00/month` | `$0.00/month` |
| **Purdue `data.cs.purdue.edu` & Owner Macs** | CPU swarm workers (`data`), 2× M5 Pro GPU verifiers, 1× M1 Air weekly perf baseline | Existing university accounts & owner laptops | `$0.00/month` | `$0.00/month` |
| **Owned Domain** | Custom domain (`<domain>`, `play.<domain>`, `dev.<domain>`) bought by an owner at launch only | None pre-launch | `$0.00/month` | `~$10–$35/year` (owner-paid domain registration only) |
| **Total** | **All hosting, storage, bandwidth, TLS, DNS, weather, and monitoring** | **Free / Existing** | **`$0.00/month`** | **`$0.00/month` + `~$10–$35/year` domain** |

---

## Operations Runbook (`V-OPS-023`)

Local operator secret files on the owner's deploy machine (`chmod 600`, outside git):
- `.env.deploy` — `live` server (`dbe1d5d3` on Dono-03)
- `.env.deploy.dev` — `dev` server (`af2d7cbd` on Dono-01)
- `.env.deploy.pool` — `t1`–`t4` test pool on Dono-03
- `.env.deploy.pool.dev` — `t5`–`t10` test pool + `dev` on Dono-01

### 1. Deploy

Release `dev` to `main` so the live server receives any new collision world or protocol **before** the static site updates (preventing `4003` world-mismatch closes):

```sh
# 1. Fetch latest refs and merge dev into main locally on a clean checkout
git fetch origin main dev
git checkout main
git reset --hard origin/main
git merge --ff-only origin/dev

# 2. Run pre-release verification gates
pnpm test
pnpm -r typecheck
node tools/net/collision-bake-node.mjs --check
node tools/net/golden-traces.mjs campus --check
pnpm --filter @folktown/saltline build

# 3. Tag the release (semver)
git tag -a v1.x.y -m "Release v1.x.y"

# 4. Deploy the live DanBot server FIRST (drains existing rooms into rooms-state.json)
node tools/net/deploy-danbot.mjs --env-file ~/.folktown/.env.deploy

# 5. Confirm /healthz reports ok: true and matches collision.json's world sha256
curl -fsS https://folktown.duckdns.org:8624/healthz

# 6. Push main and tags so Vercel deploys the production site
git push origin main --follow-tags
```

### 2. Roll back

Roll both the live game server and the Vercel production site back to the previous semver release tag in one command sequence (`<= 5` minutes, `V-OPS-010`):

```sh
# One-command rollback of live DanBot server + Vercel production alias to the previous v* tag:
PREV_TAG=$(git tag --list 'v*' --sort=-creatordate | sed -n '2p') && \
  git switch --detach "$PREV_TAG" && \
  node tools/net/deploy-danbot.mjs --env-file ~/.folktown/.env.deploy && \
  npx vercel rollback --yes && \
  curl -fsS https://folktown.duckdns.org:8624/healthz && \
  git switch main
```

To rehearse a rollback safely against the `dev` DanBot server without touching `live`:

```sh
PREV_TAG=$(git tag --list 'v*' --sort=-creatordate | sed -n '2p') && \
  git switch --detach "$PREV_TAG" && \
  node tools/net/deploy-danbot.mjs --env-file ~/.folktown/.env.deploy.dev && \
  curl -fsS https://folktown-dev.duckdns.org:2089/healthz && \
  git switch dev
```

### 3. Restart without loss

A planned restart drains active rooms to `/home/container/rooms-state.json`, sends WebSocket close code `1012` (`Server restarting`), and restores all rooms, codes, teams, and scores within ~12 s (`V-NET-039`, `V-OPS-009`).

> [!WARNING]
> On DanBot AIO containers, **never** click the panel's **Stop** or **Restart** buttons (the container shell drops their signal and force-kills Node after 10 minutes without saving rooms). Always send `stop` or `drain` on the server console.

```sh
# 1. Print the DanBot console URL for the live server
node tools/net/deploy-danbot.mjs --env-file ~/.folktown/.env.deploy get console-url

# 2. In the DanBot console input box, type:
#    drain
#    (The server writes rooms-state.json, closes sockets with 1012, exits cleanly,
#     and DanBot restarts Node within ~10 s; if stopped, click Start within 60 s.)

# 3. Verify rooms and players restored cleanly
curl -fsS https://folktown.duckdns.org:8624/healthz

# 4. Run the automated local drain/restart verification check on a Mac
pnpm --filter @folktown/saltline build
tools/hifi/ft-lock.sh pnpm net:restart
```

### 4. Add a second live DanBot server instance

Each live DanBot instance holds `8` Rooms × `16` Seats (`128` concurrent players) and `200` open connections (`V-OPS-004`). To add a second live DanBot instance (`live-2`) from the owners' DanBot slot with **one configuration variable update plus a deploy**:

```sh
# 1. Copy ~/.folktown/.env.deploy to ~/.folktown/.env.deploy.live2 (chmod 600)
#    and set the single instance ID line:
#    DBH_SERVER_ID=<second-danbot-server-id>
cp ~/.folktown/.env.deploy ~/.folktown/.env.deploy.live2
chmod 600 ~/.folktown/.env.deploy.live2

# 2. Deploy the game server bundle + collision bake to the second DanBot instance
node tools/net/deploy-danbot.mjs --env-file ~/.folktown/.env.deploy.live2

# 3. Verify /healthz on the second live port
NEW_URL=$(node tools/net/deploy-danbot.mjs --env-file ~/.folktown/.env.deploy.live2 get ws-url)
echo "$NEW_URL"
node tools/net/deploy-danbot.mjs --env-file ~/.folktown/.env.deploy.live2 health

# 4. Update the single Vercel production server-list variable (1 config line) and redeploy site:
#    VITE_GAME_SERVERS="wss://folktown.duckdns.org:8624,wss://folktown.duckdns.org:<LIVE2_PORT>"
npx vercel env rm VITE_GAME_SERVERS production --yes || true
printf '%s' "wss://folktown.duckdns.org:8624,${NEW_URL}" | npx vercel env add VITE_GAME_SERVERS production
npx vercel --prod
```

### 5. Buy the domain at launch and move onto it

At launch, an **owner** (never an agent) purchases the project domain (`~$10–$35/year`) and moves the site to `<domain>` and game servers to `play.<domain>` and `dev.<domain>` on Cloudflare's Free plan (`V-OPS-001`, `V-OPS-020`):

```sh
# 1. (Owner in browser) Purchase <domain> and add it to Cloudflare (Free plan);
#    update registrar nameservers to Cloudflare's assigned pair.

# 2. Run the interactive setup wizard to configure Cloudflare DNS + Origin Rule + Origin Cert
#    for play.<domain> -> 82.38.134.56:8624 (Dono-03) and dev.<domain> -> 82.38.134.68:2089 (Dono-01):
pnpm net:setup

# 3. Update ~/.folktown/.env.deploy:
#    GAME_SERVER_HOST=play.<domain>
#    TLS_ROUTE=cloudflare
#    ALLOWED_ORIGINS=https://<domain>,https://www.<domain>,https://folktown.vercel.app

# 4. Deploy live and dev DanBot servers with the new hostname + origin cert
node tools/net/deploy-danbot.mjs --env-file ~/.folktown/.env.deploy
node tools/net/deploy-danbot.mjs --env-file ~/.folktown/.env.deploy.dev

# 5. Attach <domain> to the Vercel project and set VITE_GAME_SERVER_URL=wss://play.<domain>
npx vercel domains add "<domain>"
npx vercel env rm VITE_GAME_SERVER_URL production --yes || true
printf '%s' "wss://play.<domain>" | npx vercel env add VITE_GAME_SERVER_URL production
npx vercel --prod

# 6. Verify HTTPS and WSS health on the new domain
curl -fsSI "https://<domain>/"
curl -fsS "https://play.<domain>/healthz"
```

### 6. Rotate certificates and secrets

#### Renew / rotate TLS certificates (`acme.sh`, Let's Encrypt ECDSA)

```sh
# Check current certificate expiry (> 21 days required; V-OPS-011)
node tools/net/deploy-danbot.mjs --env-file ~/.folktown/.env.deploy cert-check
node tools/net/deploy-danbot.mjs --env-file ~/.folktown/.env.deploy.dev cert-check

# Renew Dono-03 cert (folktown.duckdns.org: live + t1..t4) and push to containers
acme.sh --renew -d folktown.duckdns.org --ecc --force
node tools/net/deploy-danbot.mjs --env-file ~/.folktown/.env.deploy
pnpm test-server deploy --env-file ~/.folktown/.env.deploy.pool

# Renew Dono-01 cert (folktown-dev.duckdns.org: dev + t5..t10) and push to containers
acme.sh --renew -d folktown-dev.duckdns.org --ecc --force
pnpm test-server deploy --env-file ~/.folktown/.env.deploy.pool.dev
```

#### Rotate bearer tokens & panel API keys (`METRICS_TOKEN`, `MODERATION_TOKEN`, `DBH_API_KEY`)

```sh
# 1. Generate fresh 256-bit random tokens locally (never echo into git files)
NEW_METRICS=$(openssl rand -base64 32 | tr -d '=+/' | cut -c1-40)
NEW_MOD=$(openssl rand -base64 32 | tr -d '=+/' | cut -c1-40)

# 2. Update METRICS_TOKEN, SERVER_ENV_MODERATION_TOKEN, and/or DBH_API_KEY
#    in ~/.folktown/.env.deploy and ~/.folktown/.env.deploy.dev (chmod 600).

# 3. Redeploy so the server rewrites /home/container/.env and drains cleanly
node tools/net/deploy-danbot.mjs --env-file ~/.folktown/.env.deploy
curl -fsS -H "Authorization: Bearer ${NEW_METRICS}" https://folktown.duckdns.org:8624/metrics | head -n 5
```

### 7. Restore backups

Player data (device tokens, names, custom head assets, settings, reports, and device bans) lives in `/home/container/players.sqlite` on the DanBot server with versioned schema migrations (`V-OPS-017`). Nightly backups are snapshotted safely via SQLite's online backup API, gzipped, checksummed, and retained for 30 days.

#### Create an on-demand backup

```sh
# Pull a consistent WAL-safe SQLite backup via the DanBot file API / maintenance script,
# compress it, and record its SHA-256 checksum (retain 30 days):
STAMP=$(date -u +%Y%m%dT%H%M%SZ)
mkdir -p ~/.folktown/backups && chmod 700 ~/.folktown/backups
sqlite3 ~/.folktown/staging/players.sqlite ".backup '$HOME/.folktown/backups/players-${STAMP}.sqlite'"
gzip -9 "$HOME/.folktown/backups/players-${STAMP}.sqlite"
shasum -a 256 "$HOME/.folktown/backups/players-${STAMP}.sqlite.gz" > "$HOME/.folktown/backups/players-${STAMP}.sqlite.gz.sha256"
find ~/.folktown/backups -name 'players-*.sqlite.gz*' -mtime +30 -delete
```

#### Restore from the latest backup (`<= 30` minutes)

```sh
# 1. Verify backup checksum and SQLite integrity locally before touching the server
LATEST=$(ls -1t ~/.folktown/backups/players-*.sqlite.gz | head -n 1)
shasum -a 256 -c "${LATEST}.sha256"
gunzip -c "$LATEST" > /tmp/players-restore.sqlite
chmod 600 /tmp/players-restore.sqlite
sqlite3 /tmp/players-restore.sqlite "PRAGMA integrity_check;"   # must print: ok

# 2. Drain the target server (use .env.deploy.dev for a restore drill, .env.deploy for live)
#    Send 'drain' on the DanBot console so the process flushes and stops cleanly.

# 3. Upload /tmp/players-restore.sqlite to /home/container/players.sqlite.tmp via DanBot panel/API,
#    atomically rename it to /home/container/players.sqlite, and remove stale -wal / -shm files.

# 4. Start the server and verify /healthz and schema migration startup log
node tools/net/deploy-danbot.mjs --env-file ~/.folktown/.env.deploy.dev health
rm -f /tmp/players-restore.sqlite
```

| Drill Date (UTC) | Target Instance | Backup Restored | Duration | Result |
|---|---|---|---|---|
| Pending first SQLite store merge (`T-0023`) | `dev` (`af2d7cbd`) | — | `<= 30 min` | Procedure documented & ready |

### 8. Moderate players

Owners review player reports, rename offensive display names, strip custom selfie/cartoon avatars back to preset heads, and ban/unban device identities using `MODERATION_TOKEN` (`V-OPS-019`):

```sh
export FT_ADMIN_URL="https://folktown.duckdns.org:8624"
# Read MODERATION_TOKEN from ~/.folktown/.env.deploy without echoing it:
MOD_TOKEN=$(grep '^SERVER_ENV_MODERATION_TOKEN=' ~/.folktown/.env.deploy | cut -d= -f2-)

# 1. List open player reports (newest first)
curl -fsS -H "Authorization: Bearer ${MOD_TOKEN}" \
  "${FT_ADMIN_URL}/api/moderation/reports?status=open"

# 2. Force-rename a player by deviceId
curl -fsS -X POST -H "Authorization: Bearer ${MOD_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{"deviceId":"<device-id>","name":"Player","reason":"name policy"}' \
  "${FT_ADMIN_URL}/api/moderation/rename"

# 3. Remove a player's uploaded avatar (reverts to preset head immediately)
curl -fsS -X POST -H "Authorization: Bearer ${MOD_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{"deviceId":"<device-id>","reason":"avatar policy"}' \
  "${FT_ADMIN_URL}/api/moderation/remove-avatar"

# 4. Ban (or unban) a device identity from joining online rooms
curl -fsS -X POST -H "Authorization: Bearer ${MOD_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{"deviceId":"<device-id>","banned":true,"reason":"repeated abuse"}' \
  "${FT_ADMIN_URL}/api/moderation/ban"
```

### 9. Run the abuse, soak and perf suites

Run the protocol abuse suite (`30/30` cases), multi-room soak test, server tick benchmark, and Rithvik's weekly MacBook Air M1 performance baseline (`V-OPS-016`, `V-OPS-023`, `V-OPS-025`):

```sh
# 1. Abuse resistance suite (30/30 malformed/flood/cheat cases locally or against a server)
pnpm net:abuse
# Against dev or live (run from owner Mac):
METRICS_TOKEN="$METRICS_TOKEN" pnpm net:abuse --url wss://folktown-dev.duckdns.org:2089

# 2. Server tick benchmark & 64-bot soak suite
pnpm net:bench
pnpm net:soak --rooms 4 --clients 16 --minutes 30
# Single-room live/dev soak check:
METRICS_TOKEN="$METRICS_TOKEN" pnpm net:soak --server wss://folktown-dev.duckdns.org:2089 --rooms 1 --clients 15 --minutes 15

# 3. Weekly baseline performance run (Rithvik by hand on MacBook Air M1 16 GB, mains power, 1440x900)
pnpm verify:perf
git add docs/perf-report.md
git commit -m "perf: weekly M1 Air baseline report ($(date -u +%Y-%m-%d))"
```

### 10. Manage agent sessions on both data accounts (`V-OPS-026`)

Long-running CPU swarm sessions run on `data.cs.purdue.edu` across **both Rithvik's account and Ojas's account**, managed from each owner's Mac via `tools/agyfleet/agyctl` (`<= 4` `agyfleet` sessions and well under `512` threads per Purdue account; workspaces under `/var/tmp/$USER/agyfleet-work`, never `~`; zero Chrome/GPU jobs on `data`).

```sh
PROMPT_TPL='You are the FolkTown swarm %s named %s. Prefix every swarm command with SWARM_AGENT=%s SWARM_ROLE=%s (environment variables do not persist between your commands). First run: node tools/swarm/swarm.mjs init. Then read .swarm/README.md and .swarm/roles/%s.md and follow them for as long as you run. If Node 22+ or the pnpm version in package.json is missing, install them in your home directory (no sudo).'
```

#### Account 1: Rithvik's `data.cs.purdue.edu` account (`rpravee@data.cs.purdue.edu`)

Default sessions: `ft-planner`, `ft-integrator`, `ft-worker-1`, `ft-worker-2` (4 sessions).

```sh
export AGYCTL_HOST=rpravee@data.cs.purdue.edu

# One-time workspace & agyfleet setup on Rithvik's account
tools/agyfleet/agyctl ssh 'mkdir -p ~/agyfleet /var/tmp/$USER/agyfleet-work && ln -sfn /var/tmp/$USER/agyfleet-work ~/agyfleet/work'
tools/agyfleet/agyctl deploy

# Start Rithvik's 4 sessions
for s in planner:ft-planner integrator:ft-integrator worker:ft-worker-1 worker:ft-worker-2; do
  r=${s%%:*}; n=${s#*:}
  tools/agyfleet/agyctl new "$n" --repo rithvikpkx/FolkTown --base dev --loop --fresh-every 30 \
    "$(printf "$PROMPT_TPL" "$r" "$n" "$n" "$r" "$r")"
done

# Check session status, thread count, and process hygiene on Rithvik's account
tools/agyfleet/agyctl ls
tools/agyfleet/agyctl doctor

# Stop one or all sessions and reap any leftover child processes on Rithvik's account
tools/agyfleet/agyctl stop ft-worker-1
tools/agyfleet/agyctl stop ft-planner ft-integrator ft-worker-1 ft-worker-2
tools/agyfleet/agyctl cleanup
```

#### Account 2: Ojas's `data.cs.purdue.edu` account (`<ojas-login>@data.cs.purdue.edu`)

Default sessions: `ft-worker-3`, `ft-worker-4`, `ft-worker-5`, `ft-worker-6` (4 sessions).

```sh
export AGYCTL_HOST=<ojas-login>@data.cs.purdue.edu

# One-time workspace & agyfleet setup on Ojas's account
tools/agyfleet/agyctl ssh 'mkdir -p ~/agyfleet /var/tmp/$USER/agyfleet-work && ln -sfn /var/tmp/$USER/agyfleet-work ~/agyfleet/work'
tools/agyfleet/agyctl deploy

# Start Ojas's 4 worker sessions
for s in worker:ft-worker-3 worker:ft-worker-4 worker:ft-worker-5 worker:ft-worker-6; do
  r=${s%%:*}; n=${s#*:}
  tools/agyfleet/agyctl new "$n" --repo rithvikpkx/FolkTown --base dev --loop --fresh-every 30 \
    "$(printf "$PROMPT_TPL" "$r" "$n" "$n" "$r" "$r")"
done

# Check session status, thread count, and process hygiene on Ojas's account
tools/agyfleet/agyctl ls
tools/agyfleet/agyctl doctor

# Stop sessions and reap leftovers on Ojas's account
tools/agyfleet/agyctl stop ft-worker-3 ft-worker-4 ft-worker-5 ft-worker-6
tools/agyfleet/agyctl cleanup
```

#### Single-Account Failover (when either `data` account is unavailable)

Either `data.cs.purdue.edu` account can carry the full swarm roles (`planner` + `integrator` + `2` workers = `4` sessions, staying within the `4`-session shared-server cap) on its own:

```sh
# Example: carry planner + integrator + 2 workers on Ojas's account if Rithvik's is offline
export AGYCTL_HOST=<ojas-login>@data.cs.purdue.edu
tools/agyfleet/agyctl stop ft-worker-5 ft-worker-6
for s in planner:ft-planner integrator:ft-integrator; do
  r=${s%%:*}; n=${s#*:}
  tools/agyfleet/agyctl new "$n" --repo rithvikpkx/FolkTown --base dev --loop --fresh-every 30 \
    "$(printf "$PROMPT_TPL" "$r" "$n" "$n" "$r" "$r")"
done
tools/agyfleet/agyctl ls
```
