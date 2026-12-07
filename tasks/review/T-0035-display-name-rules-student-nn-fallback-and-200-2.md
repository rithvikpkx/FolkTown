---
id: T-0035
title: Display name rules, Student NN fallback and 200+/200+ word filter suite
priority: P0
size: S
vision: [V-NET-013, V-NET-056]
needs_gpu: false
touches: [packages/shared/src/net/names.ts, packages/shared/test/net/names.test.ts]
depends: []
owner: ft-worker-1
claimed_at: 2026-12-07T10:12:53Z
heartbeat: 2026-12-07T10:17:58Z
attempts: 0
branch: task/T-0035-display-name-rules-and-word-filter
sha: dac221bab6a17e5016d9829e5ccd0691463fdfe9
created_by: ft-planner
created_at: 2026-12-07T09:42:33Z
---

# T-0035 · Display name rules, Student NN fallback and 200+/200+ word filter suite

## Why

Completes P0 display-name normalisation/deduplication (`V-NET-013`) and the shared name/chat/quick-chat word filter (`V-NET-056`) with `"Student NN"` blocked-name fallback and a `>= 200` blocked / `>= 200` clean campus-word test suite in `packages/shared/src/net/names.ts` and `packages/shared/test/net/names.test.ts`.

## What to build

In `packages/shared/src/net/names.ts` and `packages/shared/test/net/names.test.ts`:

1. **Display names & `"Student NN"` fallback (`V-NET-013`, `V-NET-056`)**:
   - Keep existing `cleanName`, `checkName`, `dedupeName`, and `isBlockedName` signatures 100% backward-compatible for `packages/server` and `packages/saltline` lobby callers.
   - Verify NFKC normalisation, trimming, `2–16` code-point length (`"Ana Lucía"` passes!), `"Sam"` / `"Sam (2)"` deduplication (`dedupeName`), and literal text safety (`"<img src=x>"` cleaned/returned as plain string without HTML interpretation).
   - Export `fallbackStudentName(index)` (`"Student 01"`..`"Student 99"`, padding 2 digits for `1..99`) and `resolveDisplayName(raw, fallbackIndex)` returning the cleaned name when `checkName(raw).ok` is true and `"Student NN"` when blocked!

2. **Word filter across names, room chat & quick-chat custom text (`V-NET-056`)**:
   - Audit and strengthen `isBlockedName` and export `isBlockedText(text)` / `filterChatText(text)` so names, room chat, and quick-chat custom text all share the exact same repo-hosted word filter:
     - Normalise leetspeak (`0/1/3/4/5/7/8/@/$`, etc.), repeated-letter runs (`fuuuuck` -> collapsed run matching alongside uncollapsed matching), spacing/punctuation/separators (`f u c k`, `f.u.c.k`, `f_u_c_k`), camelCase, accents/diacritics, and Cyrillic/Greek/homoglyph look-alike Unicode before matching.
     - Keep strong vs whole-word boundary rules sharp so real campus/building/surname words (`"Hillenbrand"`, `"Scunthorpe"`, `"Cary"`, `"Hovde"`, `"Krannert"`, `"Pfendler"`, `"Wetherill"`, `"Niswonger"`, `"Chauncey"`, `"Slayter"`, `"Mackey"`, `"Ross-Ade"`, `"Ana Lucía"`, etc.) have **0 false blocks**!

3. **Comprehensive `200+ / 200+` test suite (`packages/shared/test/net/names.test.ts`)**:
   - Add a deterministic test suite with **`>= 200` blocked variants** (covering leetspeak digits/symbols, spaces/dots/underscores, repeated letters, camelCase, Cyrillic/Greek look-alikes, chat phrases, and `"Student NN"` replacement) and **`>= 200` clean campus/student words** (explicitly including `"Hillenbrand"`, `"Scunthorpe"`, `"Cary"`, `"Ana Lucía"`, all `data/names.json` stand-in & real campus names, plus everyday chat words), asserting **0 misses** and **0 false blocks**!
   - Also assert `dedupeName` (`"Sam"`, `"Sam (2)"`) and literal `"<img src=x>"` handling (`V-NET-013`).

## Strict rules

- Stay strictly within `touches` (`packages/shared/src/net/names.ts`, `packages/shared/test/net/names.test.ts`; `packages/shared/src/net/index.ts` already does `export * from './names.ts'`).

## Verification

- `MALLOC_ARENA_MAX=2 UV_THREADPOOL_SIZE=2 NODE_OPTIONS="--v8-pool-size=2 --max-old-space-size=2560" nice -n 10 pnpm exec vitest run --maxWorkers=1 packages/shared/test/net/names.test.ts` -> PASS (`0` misses on `>= 200` blocked variants, `0` false blocks on `>= 200` clean campus words).
- `pnpm -r --workspace-concurrency=1 typecheck` and `pnpm exec biome check packages/shared/src/net/names.ts packages/shared/test/net/names.test.ts`.

## Notes / handoff
- 2026-12-07T10:12:53Z ft-worker-1: claimed
- 2026-12-07T10:20:17Z ft-worker-1: Added fallbackStudentName() ('Student 01'..'Student 99'), resolveDisplayName(), cleanChatText(), isBlockedText(), and filterChatText() in packages/shared/src/net/names.ts; extended repeated-letter elongation to profane weak words, added Unicode small-caps & Cyrillic homoglyphs to LOOKALIKES, and fixed a false positive on 'Whittler Hall' (data/names.json). Added V-NET-013 & V-NET-056 acceptance suite in packages/shared/test/net/names.test.ts (133/133 PASS: 0 misses across >=200 blocked variants, 0 false blocks across >=200 clean campus words including all 383 data/names.json entries). Verified pnpm -r typecheck and cpu-check (28/28 PASS).
- 2026-12-07T10:20:19Z ft-worker-1: ready for merge: task/T-0035-display-name-rules-and-word-filter @ dac221bab6a17e5016d9829e5ccd0691463fdfe9
