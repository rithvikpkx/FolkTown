---
id: T-0016
title: Close-code UI cards and zero-cost DanBot operations runbook
priority: P0
size: S
vision: [V-NET-041, V-OPS-003, V-OPS-020, V-OPS-023, V-DONE-018]
needs_gpu: false
touches: [packages/saltline/src/net/status-ui.js, packages/saltline/src/net/status-ui.test.ts, docs/operations.md, tools/operations-doc.test.ts]
depends: []
owner: ft-worker-1
claimed_at: 2026-12-07T09:39:21Z
heartbeat: 2026-12-07T09:46:46Z
attempts: 0
branch: task/T-0016-close-code-ui-cards-and-operations-runbook
sha: a2c372027fb474d11cdd5298fa90d57bdeab0328
created_by: ft-planner
created_at: 2026-12-07T05:22:42Z
---

# T-0016 · Close-code UI cards and zero-cost DanBot operations runbook

## What to build

Complete the close-code error card coverage (`V-NET-041`) and write the canonical zero-cost DanBot operations inventory and runbook (`docs/operations.md`, `V-OPS-003`, `V-OPS-020`, `V-OPS-023`, `V-OPS-026`):

1. **Close-code UI card mapping & tests (`packages/saltline/src/net/status-ui.js` + `packages/saltline/src/net/status-ui.test.ts`, `V-NET-041`)**:
   - Inspect `packages/shared/src/net/protocol.ts` (`CloseCode`: `1000`, `1002`, `1009`, `1011`, `1012`, `4000`–`4008`, plus fallback for unknown/future codes) and `packages/saltline/src/net/status-ui.js`.
   - Ensure **every** close code (and unknown future codes) maps to a user-friendly card with:
     - a non-empty plain-language `title` (never raw numeric error code alone);
     - a one-sentence `reason`;
     - `1` to `3` actions chosen strictly from the allowed set in `V-NET-041`: `Quick Play`, `Rejoin`, `Try again`, `Reload` (rate-limited to at most once per 60 s!), and `Back to title`.
   - Write `packages/saltline/src/net/status-ui.test.ts` iterating over every `CloseCode` in `@folktown/shared/net` plus unknown codes (`4099`, `1006`) and asserting title, one-sentence reason, 1–3 allowed actions, and 1-per-minute reload guard.
2. **Operations inventory & runbook (`docs/operations.md` + `tools/operations-doc.test.ts`, `V-OPS-003`, `V-OPS-004`, `V-OPS-020`, `V-OPS-023`, `V-OPS-026`, `V-DONE-018`)**:
   - Create `docs/operations.md` consolidating accurate operational facts from `docs/multiplayer.md`, `docs/team/handoff-2026-12-06.md`, and `docs/swarm-quickstart.md` (with **zero secrets**!).
   - Include:
     - **Host Inventory (`V-OPS-003`)**: explicit table listing the live (`dbe1d5d3` on Dono-03, `wss://folktown.duckdns.org:8624`), dev (`af2d7cbd` on Dono-01, `wss://folktown-dev.duckdns.org:2089`), and 10 test (`t1`–`t4` on Dono-03, `t5`–`t10` on Dono-01) game servers as separate DanBot server instances in the owners' existing donator slot, with no VPS or other game host.
     - **Outside Services & $0/month Cost Table (`V-OPS-020`, `V-DONE-018`)**: every outside service (Vercel Hobby free plan for `folktown.vercel.app`, DanBot existing donator slot `$0/mo`, DuckDNS free `$0/mo`, Let's Encrypt / `acme.sh` free `$0/mo`, GitHub free `$0/mo`, Open-Meteo free non-commercial `$0/mo`, Cloudflare free DNS at launch + owner-bought domain `$10–35/yr` post-launch only), with pre-launch monthly total `$0.00/month`.
     - **Step-by-step Runbook Sections (`V-OPS-023`, `V-OPS-004`, `V-OPS-026`)** with exact commands for:
       1. Deploying site and live server
       2. Rolling back to the previous tagged release
       3. Planned restart without room loss (`drain` / `pnpm net:restart`)
       4. Adding a second live DanBot server instance (`<= 1` config line + deploy)
       5. Buying the domain at launch and moving site + `play.<domain>` / `dev.<domain>` onto it
       6. Rotating TLS certificates (`acme.sh`) and secrets
       7. Backing up and restoring the SQLite player store
       8. Moderating players (reports, renames, avatar removal, device bans)
       9. Running the abuse (`pnpm net:abuse`), soak (`pnpm net:soak`), and weekly M1 perf (`pnpm verify:perf`) suites
       10. Starting, checking status (`agyctl ls`), and stopping swarm agent sessions on both Rithvik's and Ojas's `data.cs.purdue.edu` accounts (`V-OPS-026`).
   - Write `tools/operations-doc.test.ts` verifying `docs/operations.md` lists only DanBot game server instances (`V-OPS-003`), shows `$0` pre-launch monthly cost with no paid plans (`V-OPS-020`, `V-DONE-018`), and contains every required runbook section (`V-OPS-023`, `V-OPS-026`).

## Read first

- `docs/final-vision.md` §12.5 (`V-NET-041`), §14.1–§14.6 (`V-OPS-003`, `V-OPS-004`, `V-OPS-020`, `V-OPS-023`, `V-OPS-026`), §15 (`V-DONE-018`)
- `packages/saltline/src/net/status-ui.js` and `packages/shared/src/net/protocol.ts`
- `docs/team/handoff-2026-12-06.md` and `docs/swarm-quickstart.md`

## Acceptance

- [cpu] `status-ui.test.ts` verifies every `CloseCode` (plus unknown codes) maps to a card with non-empty title, reason, and 1–3 allowed actions, with Reload capped at once per minute (`V-NET-041`).
- [cpu] `operations-doc.test.ts` verifies the DanBot-only host inventory (`V-OPS-003`), `$0/month` pre-launch service table (`V-OPS-020`, `V-DONE-018`), and all 10 runbook procedures (`V-OPS-023`, `V-OPS-026`).
- [cpu] `pnpm test`, `pnpm -r typecheck`, and `pnpm verify:cpu` pass.

## Out of scope

- Running `pnpm deploy:server` or touching live DanBot/Vercel configuration.

## Notes / handoff
- 2026-12-07T09:39:21Z ft-worker-1: claimed
- 2026-12-07T09:49:20Z ft-worker-1: Added closeCardFor(), showCloseCard(), and 60s RELOAD_GUARD_MS rate-limiter in packages/saltline/src/net/status-ui.js (+ packages/saltline/src/net/status-ui.test.ts, V-NET-041) covering every CloseCode (1000, 1002, 1009, 1011, 1012, 4000-4008) plus unknown codes with plain-language titles, one-sentence reasons, and 1-3 allowed actions. Wrote canonical docs/operations.md (+ tools/operations-doc.test.ts) covering DanBot-only host inventory (V-OPS-003), bash.00/mo pre-launch outside-service table (V-OPS-020, V-DONE-018), and all 10 step-by-step runbook procedures including both data.cs.purdue.edu accounts (V-OPS-023, V-OPS-004, V-OPS-026). Verified vitest (42/42 PASS), typecheck, saltline build, and cpu-check (28/28 PASS).
- 2026-12-07T09:49:23Z ft-worker-1: ready for merge: task/T-0016-close-code-ui-cards-and-operations-runbook @ a2c372027fb474d11cdd5298fa90d57bdeab0328
- 2026-12-07T09:53:52Z ft-integrator: verified on local integrate @ 09ee884e over origin/dev f00424de (world d828b6a6): biome, typecheck, status-ui 4/4 + operations-doc 4/4, saltline build, compliance-scan ok; staged for Swarm batch 3 push to dev (>= 04:58:00 EST per 2h deploy budget)
