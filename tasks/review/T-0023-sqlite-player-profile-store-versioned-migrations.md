---
id: T-0023
title: SQLite player profile store, versioned migrations and delete-my-data
priority: P0
size: M
vision: [V-ID-003, V-OPS-017, V-OPS-018]
needs_gpu: false
touches: [packages/server/src/profile-store.ts, packages/server/test/profile-store.test.ts]
depends: []
owner: ft-worker-1
claimed_at: 2026-12-07T10:27:24Z
heartbeat: 2026-12-07T10:37:01Z
attempts: 0
branch: task/T-0023-sqlite-player-profile-store
sha: ff585b74660607a59179d03b55dd7688779468d7
created_by: ft-planner
created_at: 2026-12-07T06:38:27Z
---

# T-0023 · SQLite player profile store, versioned migrations and delete-my-data

## What to build

Implement the server-side SQLite player profile, moderation, and privacy store in `packages/server/src/profile-store.ts` + unit tests in `packages/server/test/profile-store.test.ts` (`V-ID-003`, `V-OPS-017`, `V-OPS-018`, plus schema foundations for `V-ID-001` and `V-OPS-019`).

**Zero new npm packages needed:** Node `22.23.5` includes the built-in `node:sqlite` module (`DatabaseSync`, `StatementSync`, `backup`), which requires zero native C++ compilation on `data.cs.purdue.edu` or DanBot and zero changes to `package.json` / `pnpm-lock.yaml`! (Check `packages/server/tsconfig.json` / `@types/node`: if TypeScript `7.0.2` / `@types/node` needs a minimal typed wrapper or `@types/node` already has `node:sqlite`, verify `pnpm -r typecheck` passes cleanly!).

Concrete requirements:
1. **Versioned SQLite Schema & Migrations (`packages/server/src/profile-store.ts`, `V-ID-003`, `V-OPS-017`)**:
   - Track applied schema versions in a `schema_migrations(version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL)` table and run forward migrations atomically inside transactions (`WAL` journal mode, `foreign_keys = ON`).
   - Migration `v1` → `v2` (include at least V1 base profiles + V2 avatar/moderation/stats or V1→latest migration path so upgrade from oldest schema to latest with fixture data is tested end-to-end per `V-OPS-017`!):
     - `profiles` keyed strictly by `token_hash TEXT PRIMARY KEY` (must validate `^[0-9a-f]{64}$` — **reject raw 43-char device tokens** so a raw token can never be written to the database per `V-ID-001`!):
       - `name TEXT NOT NULL`, `tag TEXT NOT NULL` (4-digit tag), `student_number TEXT NOT NULL` (`00` + 8 digits), `major TEXT NOT NULL`, `dorm TEXT NOT NULL`, `class_year TEXT NOT NULL`
       - `avatar_ref TEXT`, `avatar_style TEXT` (`'selfie' | 'cartoon' | 'preset' | null`), `body_preset TEXT NOT NULL`
       - `cosmetics_json TEXT NOT NULL`, `loadouts_json TEXT NOT NULL`, `settings_json TEXT NOT NULL`
       - `xp INTEGER NOT NULL DEFAULT 0`, `level INTEGER NOT NULL DEFAULT 1`, `stats_json TEXT NOT NULL`, `quest_progress_json TEXT NOT NULL`, `best_last_stand_json TEXT NOT NULL`
       - `recovery_hash TEXT` (hashed recovery code for `V-ID-004`), `created_at INTEGER NOT NULL`, `updated_at INTEGER NOT NULL`
       - **Zero age / birth-date columns anywhere** (`V-OPS-018`).
     - `avatar_blobs` (or head asset directory managed alongside SQLite): stores finished head payload (`<= 150 KB`, style `'selfie' | 'cartoon'`), **explicitly rejecting** raw camera frames / oversized photos (`> 150 * 1024` bytes or raw camera MIME metadata) (`V-OPS-018`, `V-NET-036`).
     - `reports` and `bans` tables keyed by `token_hash` (`V-OPS-017`, `V-OPS-019`).
2. **Persistence Across Restart, Backup/Restore, and Delete-My-Data (`V-ID-003`, `V-OPS-017`, `V-OPS-018`)**:
   - `openProfileStore({ dbPath, avatarDir })`: opens/migrates DB, exposes `upsertProfile`, `getProfile`, `saveAvatarAsset`, `getAvatarAsset`, `deletePlayerData(tokenHash)`, `fileReport`, `banDevice`, `isDeviceBanned`, `backupTo(destFile)` (atomic online SQLite backup via `node:sqlite` `backup()` or `VACUUM INTO`), `restoreFrom(backupFile, targetDbPath)`, and `close()`.
   - `deletePlayerData(tokenHash)` (`V-OPS-018`): deletes the player's `profiles` row, `avatar_blobs` / avatar files on disk, and personal settings/recovery data immediately (preserving any active device ban hash only if banned so a banned user cannot unban themselves via delete-my-data!).
3. **Tests (`packages/server/test/profile-store.test.ts`)**:
   - **`V-ID-003`**: creates a full profile (name, ID card fields, avatar ref, body preset, cosmetics, loadouts, settings, XP, level, stats, quest progress, best Last Stand), closes the store, reopens a fresh `ProfileStore` instance against the same SQLite file (simulating container restart), and reads the profile back unchanged. Also confirms passing a raw 43-char base64url device token is rejected and a SQLite dump contains only 64-char hex hashes (`V-ID-001`).
   - **`V-OPS-017`**: upgrades both an empty database and a populated V1 fixture database to the latest schema version with zero data loss; performs a full `backupTo` + `restoreFrom` drill into a clean directory in milliseconds (`<< 30 min`) and verifies every row matches.
   - **`V-OPS-018`**: stores a profile + finished head asset (`<= 150 KB`), rejects raw/oversized photo input, calls `deletePlayerData(tokenHash)`, and confirms the player's profile rows and avatar files on disk are completely gone; scans schema/code to confirm zero age or birth-date fields.

## Read first

- `docs/final-vision.md` §11.1 (`V-ID-001`, `V-ID-003`, lines 4899–4918) and §14.4 (`V-OPS-017`, `V-OPS-018`, `V-OPS-019`, lines 6307–6328)
- `packages/server/tsconfig.json` and `packages/server/package.json`

## Acceptance

- [cpu] Restarting/reopening `ProfileStore` preserves every profile field unchanged, and DB inspection finds only 64-char SHA-256 hex hashes (`V-ID-003`, `V-ID-001`).
- [cpu] Migration test upgrades both an empty DB and a populated V1 fixture DB to the latest schema with no data loss, and `backupTo`/`restoreFrom` restores identically (`V-OPS-017`).
- [cpu] `deletePlayerData` removes all profile rows and avatar files from the store, raw/oversized photo uploads are rejected, and no age/birth-date fields exist (`V-OPS-018`).
- [cpu] `pnpm test`, `pnpm -r typecheck`, and `pnpm verify:cpu` pass.

## Out of scope

- Wiring HTTP/WebSocket endpoints into `packages/server/src/server.ts` or `room.ts` (reserved by `T-0011` and `T-0007`; wire endpoints in a follow-up task once those merge).

## Notes / handoff
- 2026-12-07T10:27:24Z ft-worker-1: claimed
- 2026-12-07T10:43:10Z ft-worker-1: Implemented built-in node:sqlite ProfileStore (packages/server/src/profile-store.ts) + unit tests (packages/server/test/profile-store.test.ts) covering V-ID-001, V-ID-003, V-OPS-017, V-OPS-018, V-OPS-019, and V-NET-036: strict 64-char SHA-256 token_hash validation (rejecting raw 43-char device tokens), atomic WAL forward migrations (v1->v2), online backupTo + restoreFrom including companion avatar head files, <=150 KB finished head asset storage with MIME + magic-byte raw camera/photo rejection, deletePlayerData removing all profile/avatar rows and files while preserving active device bans, and zero age/birth-date fields. Verified biome check (0 issues), vitest (14/14 server files, 363+ tests), pnpm -r typecheck, and cpu-check (28/28).
- 2026-12-07T10:43:12Z ft-worker-1: ready for merge: task/T-0023-sqlite-player-profile-store @ ff585b74660607a59179d03b55dd7688779468d7
