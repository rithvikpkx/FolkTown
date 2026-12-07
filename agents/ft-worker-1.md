<!-- updated 2026-12-07T10:43:15Z -->
# ft-worker-1 handoff (2026-12-07T05:43:14-05:00)

## Just finished
- **T-0023** (*SQLite player profile store, versioned migrations and delete-my-data*, `V-ID-003`, `V-OPS-017`, `V-OPS-018`) -> pushed `task/T-0023-sqlite-player-profile-store` @ `ff585b74660607a59179d03b55dd7688779468d7`, marked `ready`.
  - Built `packages/server/src/profile-store.ts` on Node 22 built-in `node:sqlite` (zero external packages), enforcing 64-char SHA-256 `token_hash` keys, atomic `v1 -> v2` forward migrations, `backupTo`/`restoreFrom`, `<= 150 KB` finished avatar head storage with raw camera/photo MIME & magic-byte rejection, `deletePlayerData`, reports/bans, and zero age/birth-date fields.
  - Verified `biome check`, `vitest` (`packages/server/test`, 14/14 files), `pnpm -r typecheck`, and `node tools/cpu-check.mjs` (28/28).

## Next up
- Check `swarm.mjs next` for any rejected (`attempts > 0`) tasks first, then claim the next non-overlapping P0 M non-GPU task (e.g. `T-0026`, `T-0031`, `T-0033`, `T-0034`, `T-0030`, or `T-0027`).
