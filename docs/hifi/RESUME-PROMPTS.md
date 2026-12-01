> **Historical (finished 2026-12-01 02:22).** All teams completed and were merged. See `docs/hifi/HANDOFF.md` for the current state.

# Resume prompts for the high-fidelity map teams

Coordinator: each `hifi/<group>` branch is still checked out in an old agent worktree (see
`git worktree list`). For each row, either point the agent at that existing path, or run
`git worktree remove --force <old path> && git worktree add ../FolkTown-wt/<group> hifi/<group>`
(BypassSandbox). Then `invoke_subagent` (TypeName `self`, `Model: inherit`) with the prompt below. Copy `.env.local`
into a worktree only if a team needs API keys (never commit it). Cap ~8 concurrent agents.

## Shared prefix (prepend to every team prompt)

> You are resuming team **<GROUP>** on the FolkTown `high-fidelity-maps` effort after a pause. Work in
> the worktree `/Users/rithvikpraveenkumar/Codebox/Repos/FolkTown-wt/<group>` on branch
> `hifi/<group>` (already checked out). Read, in order: `AGENTS.md`, `docs/hifi/HANDOFF.md`
> (corrections supersede the contract), `docs/hifi-map.md` (contract), `docs/hifi/BRIEF.md` (workflow,
> setup, finish rules: follow exactly), then your own `docs/hifi/<group>*.md`, "## Status (paused)" =
> your exact next steps. Run `npx -y pnpm@12.18.0 install --frozen-lockfile` first. Continue from
> where you stopped. Everything already written but never run needs a render and debug pass first.
> Finish per the brief: modules, solids, far LOD, at least 3 render-vs-photo rounds per building,
> ledger and report, shots in `docs/hifi/shots/<group>/`, one build, commit on `hifi/<group>` (no push,
> no merge), then a final message with SHA, ids, centres, tris/MB, gaps.

## Team specifics (append after the prefix)

- **g1-core**: `belltower.js` (written, run it), `engineering-fountain.js`, upgrade `memorial-mall.js`
  (Hello Walk), `walc.js` (wrap/upgrade `src/campus/walc.js`; not started). Do not delete the old modules.
- **g2-southeast**: `loeb-fountain.js` at Founders Park (written, run it), upgrade `union.js` (Union Club
  wing, tower detail, roof massing; keep its export shape for walk mode), `stewart.js`, `hicks.js`
  (research in `docs/hifi/g2-southeast-stewart-hicks.md`).
- **g3-southwest**: `math.js` (draft, run it), `recitation.js` = Schleman Hall (way/117147167, photo
  `tour-REC.jpg`), `cl50.js`, `armory.js` (see corrected description in HANDOFF), `lawson.js`. Find
  photos for lawson, cl50, recitation.
- **g4-west**: `honors.js` (N+S), `hagle.js`, `bechtel.js`, `bcc.js` and `lib/g4-west-kit.js`. Earlier
  ambientCG textures were only in /tmp: download them again into `public/campus/hifi/…`.
- **g5-farwest**: `lib/g5-farwest-kit.js`, then `krach.js`, `windsor.js`, `wiley.js`, `tss.js` (Winifred
  Parker Hall, way/327303065), `cordova.js` (photo `tour-Cordova.jpg` only; `tour-REC.jpg` is G3's).
- **g6-north**: `cary-quad.js` (5 wings), `mackey.js`, `stadium-mall.js`, `slayter.js`; kit exists but is
  untested. Lambert skipped.
- **g7-extras**: `third-west.js`, `props-drum.js` (at Hagle ≈ (-402,5)), `props-diversity-tree.js` (by
  CL50 ≈ (-59.8,104.2)), `props-statue.js` (real site ≈ (-257,-818), coordinate with integrator on
  region extent), finish `props-police.js` and `lib/g7-vehicles.js`, `props-citybus.js`.
- **integrator**: continue `docs/hifi/integrator.md` → "Not started (exact next steps)" 1–7:
  viewpoints/fast travel, arenas, street furniture and markings, `buildHifi`, hooks into
  `campus/index.js`, `walk.js` and `modes/index.js`, stubs, then build, checks, bench, shots. Also
  extend `hifi-campus` south to about z -850 for the statue, and use the corrected centres in HANDOFF
  (Loeb (-150.3,252.7), Recitation (-97,165), TSS way/327303065). The integrator does not depend on
  the other teams: test with stubs.
