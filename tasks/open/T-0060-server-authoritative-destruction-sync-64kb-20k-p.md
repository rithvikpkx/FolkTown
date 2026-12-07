---
id: T-0060
title: Server-authoritative destruction sync, <=64KB 20k-piece bitset, doors & landmarks
priority: P0
size: M
vision: [V-DES-007, V-DES-013, V-DES-020, V-DES-021, V-DES-022, V-DES-023, V-DES-024, V-DES-028]
needs_gpu: false
touches: [packages/sim/src/saltline/destruction-net.ts, packages/sim/test/saltline/destruction-net.test.ts]
depends: []
owner: 
claimed_at: 
heartbeat: 
attempts: 0
branch: 
sha: 
created_by: ft-planner
created_at: 2026-12-07T14:01:44Z
---

# T-0060 · Server-authoritative destruction sync, <=64KB 20k-piece bitset, doors & landmarks

## What to build

Implement deterministic bake piece IDs, door destruction openings, damage-only landmark classification, server-authoritative destruction sync (client glass-shatter prediction rollback, reliable snapshot event codec, `<= 64 KB` 20,000-piece mid-match join bitset, lockstep server/prediction collider removal), and single-source destruction trace parity (`V-DES-007`, `V-DES-013`, `V-DES-020`, `V-DES-021`, `V-DES-022`, `V-DES-023`, `V-DES-024`, `V-DES-028`) in `packages/sim/src/saltline/destruction-net.ts` with headless `[cpu]` acceptance tests in `packages/sim/test/saltline/destruction-net.test.ts`.

**Guardrails:**
- Stay strictly inside `packages/sim/src/saltline/destruction-net.ts` and `packages/sim/test/saltline/destruction-net.test.ts`. Do **not** touch `packages/sim/src/saltline/index.ts` (coordinator-owned barrel) or any file owned by another task (`destruction.ts`, `bake.ts`, `world.ts`, `player.ts`, `nav.ts`, `packages/shared/src/net/codec.ts`, `tools/net/abuse.mjs`).
- Obey `packages/sim/test/forbidden-imports.test.ts`: zero `three`, `ws`, `node:*`, `@folktown/{client,saltline,server}`, `window.`, `document.`, `Math.random`, `Date.now`, or `performance.now` anywhere in `packages/sim/src/saltline/destruction-net.ts` (implement pure-TS deterministic SHA-256 / FNV+SHA-256 and pure-TS RLE/varint bitpack compression inside `destruction-net.ts`; `node:fs`/`node:zlib`/`node:crypto` are allowed inside `packages/sim/test/saltline/destruction-net.test.ts`).

1. **Breakable door rules & damage-only landmark registry (`V-DES-007`, `V-DES-013`)**:
   - Export `DOOR_TYPES` & `applyDoorDamage(door, attack)`:
     - `wood`: `400` health, breaks into `4–8` cosmetic splinters; opening becomes permanently free on that exact tick for player movement, nav cells, and line-of-sight until match reset.
     - `glass`: `10` health, shatters on 1 bullet; opening immediately free for movement, nav, and sight.
     - `steel`: `1,200` health, dents under bullets/melee (`0` structural damage) and breaks **only** to `'explosive'` damage, freeing the opening on break.
     - `hangar` and `rollup`: buckle visually (`stage: 'buckled'`) under heavy damage but **never** break (`broken: false`).
   - Export `DAMAGE_ONLY_LANDMARK_IDS` containing every required `V-DES-013` landmark and every §4.5–4.11 hand-built landmark interior (`belltower`, `union`, `hovde`, `elliott`, `university-hall`, `stewart`, `walc`, `hicks`, `armory`, `mackey`, `ross-ade`, `lambert`, `cary-quad`, `engineering-fountain`, `loeb-fountain`, `arms`, `gateway-arch`, `stadium-mall`, `airport-tower`, `airport-terminal`, `airport-hangars`, `airport-niswonger`, `ford-dining`, `wiley-dining`, `earhart`, `hillenbrand`, `windsor`, `bechtel`, `birck`, `wetherill`, `brown`, `bhee`, `cordova`, `wade-utility`, `push`, `police-station`, `fire-station`, `hull-band`), plus `classifyBuildingDestructionProfile(moduleId)`:
     - Every listed landmark returns `{ damageOnly: true, breakableWallPanels: false, facadeStages: ['pristine', 'scarred', 'battered'] }` (windows/doors/interior partitions break normally; outer facade structure only transitions stages and never opens a collider hole).
     - Every non-landmark ordinary campus building returns `{ damageOnly: false, breakableWallPanels: true }`.

2. **Deterministic collision-bake piece IDs & `<= 4 MB` packed layer (`V-DES-021`)**:
   - Export `buildBreakableLayerFromBake(decodedBake, extraPieces?)` and `serializeBreakableLayer(layer)` / `deserializeBreakableLayer(bytes)`:
     - Deterministically assigns stable monotonic `pieceId` (`0..N-1`), material, maxHealth, collider AABB (`minX..maxZ` matching live world boxes within `< 1 mm`), `supportLinks`, and `navCells` from the bake, and computes a deterministic 64-hex `worldDestructionSha256` covering both static world and breakable pieces so mismatched clients are rejected on join.
     - Serialized binary breakable layer is strictly `<= 4 MB` (`<= 4,194,304` bytes), and running `buildBreakableLayerFromBake` twice on the same bake produces byte-for-byte identical output.

3. **Server authority, client glass prediction rollback, reliable snapshot codec & `<= 64 KB` join bitset (`V-DES-020`, `V-DES-022`, `V-DES-023`, `V-DES-024`, `V-DES-028`)**:
   - **Server authority (`V-DES-020`)**: `processClientMessageOnServer(serverWorld, clientId, msg)` drops and counts any client-sent break/damage message (`forgedBreakAttempts++`) with zero state change on the server. On the client (`ClientDestructionPredictor`), predicted hits on `'glass'` play an immediate predicted shatter that automatically reverts within `<= 0.5 s` (`<= 30` ticks at `60 Hz`) if unconfirmed by a server snapshot (tested at `150 ms` RTT); non-glass pieces break on the client only upon receiving the authoritative server snapshot.
   - **Reliable snapshot events (`V-DES-022`)**: `encodeDestructionEvents(events)` / `decodeDestructionEvents(bytes)` plus per-client unacked event tracker (`DestructionReplicationChannel`) sending `{ pieceId, stateOrStage, impulseDirQuantized, debrisSeed }` only when a piece breaks or crosses a damage-stage threshold, re-sending unacknowledged state transitions until acked so `10%` snapshot loss converges 100% of clients to the exact server state.
   - **Mid-match join state `<= 64 KB` (`V-DES-023`)**: `encodeJoinDestructionState(worldState)` / `decodeJoinDestructionState(bytes)` encodes broken-piece bitsets + 2-bit damage stages using compact bitpacking + zero-run / RLE compression so even after **`20,000` random broken pieces** across a large piece table, the encoded join payload is strictly **`<= 64 KB` (`<= 65,536` bytes)** and decodes back to the exact server state.
   - **Lockstep colliders & prediction (`V-DES-024`)**: Breaking a piece (and any dependent pieces whose `supportLinks` all broke, on the same tick; cosmetic debris has no collider) removes its solid AABB from `ServerDestructionWorld` and `ClientPredictionWorld` at the exact same simulation tick `tick`, so stepping a player capsule (`stepPlayer`) through the newly opened doorway/wall hole on `tick + 1` at `150 ms` RTT yields **`0` prediction corrections `> 1 cm` (`0.01 m`)**.
   - **Single source of destruction rules (`V-DES-028`)**: Single-player and server invoke the exact same `stepDestructionSequence` in `packages/sim`, verified by a golden trace and a repo source check confirming no duplicate destruction rule state machine exists in `packages/saltline/src/game/`.

## Read first

- `docs/final-vision.md` §5.2 & §5.4 (`V-DES-007`, `V-DES-013`, `V-DES-020`, `V-DES-021`, `V-DES-022`, `V-DES-023`, `V-DES-024`, `V-DES-028`, lines 2592–2741)
- `packages/sim/src/saltline/bake.ts`, `packages/sim/src/saltline/world.ts`, `packages/sim/src/saltline/player.ts`, and `packages/sim/test/forbidden-imports.test.ts`
- `packages/saltline/public/campus/hifi/collision.bin.gz`

## Acceptance

- [cpu] Door & landmark tests in `packages/sim/test/saltline/destruction-net.test.ts` verify wood (`400` HP, `4–8` splinters), glass (`10` HP), steel (`1,200` HP explosives-only), and hangar/rollup (buckle, never break) doors, confirming broken door openings are free on that exact tick for capsule movement, nav, and sight (`V-DES-007`), and verify every `V-DES-013` landmark id is flagged `damageOnly: true` while ordinary buildings have `breakableWallPanels: true` (`V-DES-013`).
- [cpu] Bake determinism test runs `buildBreakableLayerFromBake` twice on `packages/saltline/public/campus/hifi/collision.bin.gz`, confirming identical piece IDs, world SHA-256, bytes, collider agreement within `< 1 mm`, and serialized layer size `<= 4 MB` (`V-DES-021`).
- [cpu] Authority & rollback test sends forged client break messages confirming `0` server state changes and incremented `forgedBreakAttempts`, and simulates an unconfirmed client glass shatter at `150 ms` RTT confirming rollback within `<= 0.5 s` (`V-DES-020`).
- [cpu] Codec & lossy-link test round-trips destruction events, suppresses sub-threshold damage, and simulates `10%` packet loss across 500 breaks confirming every client converges to the exact server destruction state (`V-DES-022`).
- [cpu] Mid-match join test breaks `20,000` random pieces, encodes the join destruction payload confirming `byteLength <= 65_536` (`<= 64 KB`), joins a new client, and asserts exact piece-for-piece equality with the server (`V-DES-023`).
- [cpu] Lockstep collider prediction test breaks a doorway/wall piece on tick `T` and runs `stepPlayer` through the opening on tick `T + 1` at `150 ms` RTT, confirming `0` prediction corrections `> 0.01 m` (`1 cm`) (`V-DES-024`).
- [cpu] Single-source check replays a scripted destruction sequence in single-player and server modes confirming identical piece states and scans `packages/saltline/src/game` confirming zero duplicate destruction rule implementations (`V-DES-028`).
- [cpu] `packages/sim/test/forbidden-imports.test.ts`, `pnpm --filter @folktown/sim test`, and `pnpm -r typecheck` pass.

## Out of scope

- GPU shatter/rubble clips (`V-DES-006`, `V-DES-012`, `V-DES-017`) and editing `tools/net/abuse.mjs` (`T-0027` in review).
