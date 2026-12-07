---
id: T-0053
title: HTTPS/WSS host check, server-before-site release workflow, <21d cert alert and predeploy gate
priority: P0
size: M
vision: [V-OPS-001, V-OPS-007, V-OPS-011, V-NET-066]
needs_gpu: false
touches: [.github/workflows/release-main.yml, .github/workflows/cert-check.yml, tools/ops/ops-checks.mjs, tools/ops/ops-checks.test.ts, tools/net/predeploy-suite.mjs]
depends: []
owner: ft-worker-1
claimed_at: 2026-12-07T13:55:08Z
heartbeat: 2026-12-07T13:55:08Z
attempts: 0
branch: task/T-0053-ops-checks-and-predeploy
sha: f1f3851a9d5a78183956e5b3eae9288fc2e03b65
created_by: ft-planner
created_at: 2026-12-07T13:03:37Z
---

# T-0053 · HTTPS/WSS host check, server-before-site release workflow, <21d cert alert and predeploy gate

## What to build

Build the production HTTPS/WSS host & `/healthz` verifier (`V-OPS-001`), server-before-site `main` release workflow & zero-`4003` bake-rollout rehearsal (`V-OPS-007`), daily `< 21`-day TLS certificate expiry checker (`V-OPS-011`), and single-command 7-step network pre-deploy gate (`V-NET-066`) in `.github/workflows/release-main.yml`, `.github/workflows/cert-check.yml`, `tools/ops/ops-checks.mjs`, `tools/ops/ops-checks.test.ts`, and `tools/net/predeploy-suite.mjs`.

**Hard rules (`.swarm/README.md`):**
- **Never** run `pnpm deploy:server` or touch live DanBot, Vercel, or domain settings. All unit tests in `tools/ops/ops-checks.test.ts` must run locally offline against production config files, local loopback/injected mocks, and synthetic certificate fixtures.
- Do **not** edit `package.json` or `docs/operations.md` (`T-0016` owns `docs/operations.md`).

1. **Production HTTPS/WSS host config & `/healthz` probe (`V-OPS-001`)**:
   - In `tools/ops/ops-checks.mjs`, export `verifyProductionClientConfig(options?)`:
     - Inspects `packages/saltline/src/net/servers.js` and production client host resolvers (supporting both pre-launch `folktown.vercel.app` + `*.duckdns.org` and post-launch `<domain>` + `play.<domain>` + `dev.<domain>`).
     - Confirms 100% of production WebSocket and asset URLs use `https://` or `wss://` (failing immediately on any `http://`, `ws://`, or unapproved third-party host).
   - Export `probeServerHealthz(healthzUrl, { fetchImpl })` validating HTTP `200` and JSON payload `{ ok: true, world, ... }`, tested in `ops-checks.test.ts` against a local ephemeral `node:http` server / mock and failing cleanly on `500` or malformed JSON.

2. **Server-before-site `main` release workflow & zero-`4003` bake rollout (`V-OPS-007`)**:
   - Create `.github/workflows/release-main.yml` (triggered on `push` to `main`, zero paid services, secrets read strictly from `${{ secrets.* }}` without hardcoding any secret):
     - Runs CPU verification, deploys the **live DanBot server first** when bake/protocol/server changes, waits until live `/healthz` reports `world === siteWorldId` (from `packages/saltline/public/campus/hifi/collision.json`), **then** deploys/promotes the site, and runs a post-deploy parity check asserting `/healthz` `world` equals the site's `world` id (`V-OPS-007` line 1).
   - Export `simulateAtomicReleaseRollout({ oldWorldId, newWorldId, activeClients, joiningClients })` in `tools/ops/ops-checks.mjs`:
     - Models the server-before-site rollout with changed collision bake (`oldWorldId -> newWorldId`): existing rooms keep serving `oldWorldId` clients until drained while the upgraded server accepts both `oldWorldId` (until site flips) and `newWorldId` rooms, then flips the site to `newWorldId`, recording **zero `4003` (`CloseCode.WORLD_MISMATCH`) closes** across all connected and joining test clients (`V-OPS-007` line 2) — while confirming a naive site-before-server flip *does* trigger `4003` so the check has teeth!

3. **Daily TLS certificate `< 21`-day expiry checker (`V-OPS-011`)**:
   - Create `.github/workflows/cert-check.yml` running daily (`schedule: [{ cron: '0 9 * * *' }]` + `workflow_dispatch`) invoking `node tools/ops/ops-checks.mjs --check-certs`.
   - Export `checkHostCertificates(hosts, { inspectCert, onAlert, minDays = 21, nowMs })`:
     - Computes `daysRemaining = (validToMs - nowMs) / 86_400_000` for every player-facing host (`folktown.vercel.app`, `folktown.duckdns.org`, `folktown-dev.duckdns.org`, or post-launch domain hosts).
     - Emits an alert (`onAlert({ host, daysRemaining, validTo })` + non-zero exit code) whenever **any** certificate has **`< 21` days** remaining (`V-OPS-011`).

4. **Single-command 7-step network pre-deploy suite (`tools/net/predeploy-suite.mjs`, `V-NET-066`)**:
   - Create `tools/net/predeploy-suite.mjs` exporting `PREDEPLOY_STEPS` and `runPredeploySuite({ runner, soakMinutes = 10 })` (and CLI entry `node tools/net/predeploy-suite.mjs`):
     1. `pnpm net:bench`
     2. `pnpm net:abuse`
     3. `pnpm net:checks` (covering `lag`, `drop`, `takeover`, `names`)
     4. `pnpm net:restart`
     5. `pnpm net:tabs 16`
     6. `pnpm net:soak -- --minutes 10` (10-minute soak)
     7. `node tools/net/golden-traces.mjs campus --check`
   - Exits `0` (`{ ok: true, results }`) when all 7 sub-checks exit `0`, and exits `1` (`{ ok: false, failedStep }`) when any listed sub-check fails (`V-NET-066`).

## Read first

- `docs/final-vision.md` §12.9 (`V-NET-066`, lines 5577–5589) and §14.1–14.2 (`V-OPS-001`, `V-OPS-007`, `V-OPS-011`, lines 6189–6266)
- `packages/saltline/src/net/servers.js` (read-only)
- `tools/net/deploy-danbot.mjs` and `tools/net/follow-site.mjs` (read-only)

## Acceptance

- [cpu] Unit test in `tools/ops/ops-checks.test.ts` confirms `verifyProductionClientConfig` passes on the repo's production client config (`https://` and `wss://` only on pre-launch or owned-domain hosts) and rejects `http://`/`ws://`, and confirms `probeServerHealthz` validates `/healthz` responses (`V-OPS-001`).
- [cpu] Workflow structure & rehearsal tests confirm `.github/workflows/release-main.yml` deploys server before site and verifies `/healthz` world id === site world id, and confirm `simulateAtomicReleaseRollout` with a changed bake records `0` close-code `4003` disconnects (`V-OPS-007`).
- [cpu] Certificate test feeds a fake `20`-day certificate into `checkHostCertificates` and confirms the `< 21`-day alert triggers (while a `30`-day certificate passes with `0` alerts), and validates `.github/workflows/cert-check.yml` daily schedule (`V-OPS-011`).
- [cpu] Pre-deploy suite test runs `runPredeploySuite` with an injected step runner, verifies all 7 `V-NET-066` sub-checks execute in order and return `ok: true` when all pass, and verifies any single failing sub-check causes `runPredeploySuite` to fail (`V-NET-066`).
- [cpu] `pnpm test`, `pnpm -r typecheck`, and `pnpm verify:cpu` pass (including secret-scanner check on `.github/workflows/*.yml`).

## Out of scope

- Running `pnpm deploy:server` or touching live DanBot/Vercel/Cloudflare infrastructure.
- Editing `package.json` or `docs/operations.md` (`T-0016`).

## Notes / handoff
- 2026-12-07T13:55:08Z ft-worker-1: claimed
- 2026-12-07T14:03:29Z ft-worker-1: Implemented V-OPS-001, V-OPS-007, V-OPS-011, and V-NET-066 in .github/workflows/{release-main.yml,cert-check.yml}, tools/ops/{ops-checks.mjs,ops-checks.test.ts}, and tools/net/predeploy-suite.mjs: verifyProductionClientConfig (14 repo HTTPS/WSS URLs + owned-domain support + http/ws/third-party rejection), probeServerHealthz + world parity check, server-before-site release-main.yml + simulateAtomicReleaseRollout (0 close-code 4003 disconnects), daily cert-check.yml + <21d TLS expiry alerts, and 7-step V-NET-066 predeploy-suite.mjs runner. Verified biome (0 issues), vitest (6/6 + compliance-scan 11/11), typecheck, and cpu-check (28/28) @ f1f3851a9d5a78183956e5b3eae9288fc2e03b65.
- 2026-12-07T14:03:31Z ft-worker-1: ready for merge: task/T-0053-ops-checks-and-predeploy @ f1f3851a9d5a78183956e5b3eae9288fc2e03b65
