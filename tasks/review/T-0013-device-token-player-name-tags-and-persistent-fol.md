---
id: T-0013
title: Device token, player name tags and persistent Folk University ID card
priority: P0
size: M
vision: [V-ID-001, V-ID-002, V-ID-006, V-ID-007]
needs_gpu: false
touches: [packages/saltline/src/ui/idcard.js, packages/saltline/src/ui/device-token.js, packages/saltline/src/ui/idcard.test.ts]
depends: []
owner: ft-worker-1
claimed_at: 2026-12-07T12:24:58Z
heartbeat: 2026-12-07T12:24:58Z
attempts: 0
branch: task/T-0013-device-token-and-id-card
sha: 4085d9f9d652b02b13804b4b79ab97f1b576de9b
created_by: ft-planner
created_at: 2026-12-07T05:22:35Z
---

# T-0013 · Device token, player name tags and persistent Folk University ID card

## What to build

Implement the persistent device identity token, deterministic `#NNNN` player tag, and persistent editable Folk University ID card (`V-ID-001`, `V-ID-002`, `V-ID-006`, `V-ID-007`):

1. **Device token & deterministic hashes (`packages/saltline/src/ui/device-token.js`, `V-ID-001`, `V-ID-002`, `V-ID-006`)**:
   - On first launch, generate `32` cryptographic random bytes (`crypto.getRandomValues`), encode as `43`-character unpadded `base64url`, and persist in `localStorage` under exact key `'folktown.device'`; subsequent launches/reloads reuse the stored token (`V-ID-001`).
   - Export pure helpers (working in both browser WebCrypto/sync JS SHA-256 and Node tests):
     - `getOrCreateDeviceToken(storage)` → 43-char base64url string;
     - `hashDeviceTokenHex(token)` → 64-character lowercase SHA-256 hex digest (what the server stores, never raw token, `V-ID-001`);
     - `tagFromTokenHash(tokenHashHex)` → deterministic 4-digit string `"0000".."9999"` so `"Riley"` formats as `"Riley#4821"` for leaderboards/profiles (`V-ID-002`);
     - `studentNumberFromTokenHash(tokenHashHex)` → deterministic 10-digit student number `"00"` + 8 digits derived from the token hash (`V-ID-006`).
2. **Persistent, editable Folk University ID card (`packages/saltline/src/ui/idcard.js`, `V-ID-006`, `V-ID-007`)**:
   - Tie `identity.id` (the 10-digit `"00XXXXXXXX"` student number) deterministically to the device token hash so it **cannot be changed** even when editing or re-rolling other fields (`V-ID-006`, `V-ID-007`).
   - Persist card fields (`name`, `major` from the 40-major list, `dorm` from the 21 fictional hall names verified against `data/names.json`, `classYear` from `Class of 2027`–`2030` or `Graduate`, plus avatar/photo choice) in `localStorage` (`'folktown.idcard'`) so reloading the page renders the exact same student number, name, major, hall, and year (`V-ID-006`).
   - Add clean edit API + UI controls (`updateIdentity({ name, major, dorm, year })` + inline selectors/inputs on the card edit view) validating names with `@folktown/shared/net` `checkName` (NFKC normalized, trimmed/collapsed whitespace, `2–16` chars, accepting `"Ana Lucía"`, rejecting 1-char, 17-char, and lookalike blocked words per `V-ID-002`) while keeping `identity.id` immutable (`V-ID-007`).
   - Ensure every rendered text string on the card uses only `Folk University` / `Folktown` stand-in names from `data/names.json` and contains zero occurrences of `"Purdue"`, `"Boilermaker"`, `"Hoosier"`, or `"West Lafayette"` (`V-ID-006`).
3. **Tests (`packages/saltline/src/ui/idcard.test.ts`)**:
   - `V-ID-001`: first launch creates a 43-char base64url token under `folktown.device`; reload keeps it; `hashDeviceTokenHex` produces a 64-char hex hash and never contains the raw token.
   - `V-ID-002`: name validation rejects 1-char, 17-char, and lookalike-letter profanity, accepts `"Ana Lucía"`, and same token always yields the same 4-digit `#NNNN` tag.
   - `V-ID-006` & `V-ID-007`: same profile renders the exact same 10-digit `"00..."` student number, major, hall, and year across reloads; changing major/hall/year persists across reload while student number stays unchanged; text scan of card HTML/SVG output finds none of `"Purdue"`, `"Boilermaker"`, `"Hoosier"`, or `"West Lafayette"`, and every `DORMS` entry matches `data/names.json`.

## Read first

- `docs/final-vision.md` §11.1–§11.2 (`V-ID-001`, `V-ID-002`, `V-ID-006`, `V-ID-007`, lines 4895–4947)
- `packages/saltline/src/ui/idcard.js` and `idcard.css`
- `packages/shared/src/net/names.ts` and `packages/shared/test/net/names.test.ts`
- `data/names.json`

## Acceptance

- [cpu] All `[cpu]` acceptance checks of `V-ID-001`, `V-ID-002`, `V-ID-006`, and `V-ID-007` pass in `packages/saltline/src/ui/idcard.test.ts` (verify `"Ana Lucía"` is accepted — if `packages/shared/src/net/names.ts` currently strips non-ASCII accents, check first and `swarm.mjs note` if `names.ts` needs Unicode letter support!).
- [cpu] `pnpm test`, `pnpm -r typecheck`, and `pnpm verify:cpu` pass.

## Out of scope

- Server SQLite profile store (`V-ID-003` / `V-OPS-017`, planned as a separate server task).
- Webcam 3D selfie reconstruction (`V-ID-009` / `V-ID-010`).

## Notes / handoff
- 2026-12-07T12:24:58Z ft-worker-1: claimed
- 2026-12-07T12:38:30Z ft-worker-1: Implemented V-ID-001, V-ID-002, V-ID-006, and V-ID-007 in packages/saltline/src/ui/{device-token.js,idcard.js,idcard.test.ts}: 43-char base64url device token persisted under folktown.device, sync FIPS 180-4 SHA-256 64-char hex hashing, deterministic #NNNN tags and immutable 10-digit 00XXXXXXXX student numbers, persistent editable Folk University ID card in folktown.idcard with @folktown/shared/net checkName validation (accepting Ana Lucía, blocking 1-char, 17-char, and lookalike profanity), inline card editor UI, and all 21 DORMS matching data/names.json with zero real-campus terms. Verified biome, vitest (7/7), typecheck, saltline build, and cpu-check (28/28) @ 4085d9f9d652b02b13804b4b79ab97f1b576de9b.
- 2026-12-07T12:38:32Z ft-worker-1: ready for merge: task/T-0013-device-token-and-id-card @ 4085d9f9d652b02b13804b4b79ab97f1b576de9b
