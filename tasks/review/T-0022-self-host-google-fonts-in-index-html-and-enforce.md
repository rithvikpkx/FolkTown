---
id: T-0022
title: Self-host Google Fonts in index.html and enforce allowed-hosts check
priority: P0
size: S
vision: [V-DONE-003, V-EXP-016]
needs_gpu: false
touches: [packages/saltline/index.html, packages/saltline/public/fonts, tools/allowed-hosts-check.test.ts]
depends: []
owner: ft-worker-1
claimed_at: 2026-12-07T09:58:36Z
heartbeat: 2026-12-07T10:05:38Z
attempts: 0
branch: task/T-0022-self-host-google-fonts-allowed-hosts
sha: ce2900d0d0cfab13171d695937261708efd768da
created_by: ft-planner
created_at: 2026-12-07T06:38:25Z
---

# T-0022 · Self-host Google Fonts in index.html and enforce allowed-hosts check

## What to build

Self-host the UI fonts currently fetched from Google Fonts in `packages/saltline/index.html` and add an automated allowed-hosts verification test (`V-DONE-003`, `V-EXP-016`).

1. **Self-hosted OFL `woff2` fonts (`packages/saltline/public/fonts/` + `packages/saltline/index.html`)**:
   - Currently `packages/saltline/index.html` lines 8–10 connect to `https://fonts.googleapis.com` (and transitively `https://fonts.gstatic.com`) for `Saira Condensed` (`400`, `500`, `600`, `700`, `900`) and `JetBrains Mono` (`400`, `500`), which violates `V-DONE-003` (*"During a full session... the client contacts only: before launch, `folktown.vercel.app` and the DuckDNS game-server names; after launch, the owned domain and its subdomains; the CDN or object storage that serves its assets"*).
   - Download the real Latin (`woff2`) font files for `Saira Condensed` (weights `400`, `500`, `600`, `700`, `900`, SIL OFL) and `JetBrains Mono` (weights `400`, `500`, SIL OFL) into `packages/saltline/public/fonts/` (keep total size compact: Latin subset `woff2` files are ~15–30 KB each).
   - Remove `<link rel="preconnect" href="https://fonts.googleapis.com">` and the external Google Fonts `<link rel="stylesheet" ...>` from `packages/saltline/index.html`, and replace them with local `@font-face` rules pointing to `./fonts/...woff2` (`font-display: swap`), preserving exact `font-family` names (`'Saira Condensed'` and `'JetBrains Mono'`) and weights so the visual typography is identical and offline/slow-network boot never depends on Google servers.
2. **Allowed-hosts verification test (`tools/allowed-hosts-check.test.ts`, `V-DONE-003`)**:
   - Note: `tools/allowed-hosts.txt` is owned by `T-0002` — do **not** edit `tools/allowed-hosts.txt`! If `tools/allowed-hosts.txt` already exists on disk (after `T-0002` merges), read it; otherwise fall back in the test to the exact canonical set `['folktown.vercel.app', '*.vercel.app', 'folktown.duckdns.org', 'folktown-dev.duckdns.org', 'localhost', '127.0.0.1']`.
   - Scan `packages/saltline/index.html`, all client source files under `packages/saltline/src/**`, and `packages/saltline/dist/**` (when built) for any `http://`, `https://`, `ws://`, or `wss://` URL (excluding `http://www.w3.org/2000/svg` XML namespace strings and source comments), and assert every network URL hostname matches the allowlist (zero `fonts.googleapis.com`, `fonts.gstatic.com`, analytics, ad, payment, or third-party avatar domains).
   - Also simulate a client session's outbound `fetch` / `WebSocket` / `<link>` / `<script>` / `<img>` URL resolver across `index.html` + `servers.js` + `online.js` and assert 100% of requested hostnames are on the allowlist (`V-DONE-003`).

## Read first

- `docs/final-vision.md` §15 (`V-DONE-003`, lines 6434–6443) and §1.4 (`V-EXP-016`)
- `packages/saltline/index.html` (lines 1–30)
- `packages/saltline/src/net/servers.js` and `online.js`

## Acceptance

- [cpu] `packages/saltline/index.html` contains zero `fonts.googleapis.com` or `fonts.gstatic.com` references and serves `Saira Condensed` (400/500/600/700/900) and `JetBrains Mono` (400/500) from `packages/saltline/public/fonts/*.woff2` with valid WOFF2 magic bytes (`wOF2`).
- [cpu] `tools/allowed-hosts-check.test.ts` passes, confirming every external URL in `index.html`, client source, and built `dist` (when present) matches the allowed-hosts list (`V-DONE-003`), and fails on a seeded unallowed hostname.
- [cpu] `pnpm test`, `pnpm -r typecheck`, and `pnpm verify:cpu` pass.

## Out of scope

- Editing `tools/allowed-hosts.txt` (in `T-0002`'s `touches`).
- Editing `#net-home` lobby markup in `packages/saltline/index.html` (lines 470–525).

## Notes / handoff
- 2026-12-07T09:58:36Z ft-worker-1: claimed
- 2026-12-07T10:08:07Z ft-worker-1: Self-hosted SIL OFL Latin WOFF2 font files (Saira Condensed 400/500/600/700/900 and JetBrains Mono 400/500, 92.6 KB total, verified wOF2 magic bytes) in packages/saltline/public/fonts/, replaced Google Fonts <link> tags in packages/saltline/index.html with local @font-face rules (font-display: swap), and added tools/allowed-hosts-check.test.ts verifying zero external unallowed URLs across index.html, src/**, dist/**, and session outbound resolvers (V-DONE-003, V-EXP-016). Verified saltline build, allowed-hosts-check.test.ts (4/4), pnpm -r typecheck, and cpu-check (28/28).
- 2026-12-07T10:08:09Z ft-worker-1: ready for merge: task/T-0022-self-host-google-fonts-allowed-hosts @ ce2900d0d0cfab13171d695937261708efd768da
