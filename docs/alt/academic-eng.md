# academic-eng: engineering hero buildings (status at hand-off)

Branch `alt/academic-eng`. The previous session stopped on 1 December 2026 when the owner moved the project to a new session. Per-building notes are in `docs/alt/academic-eng/` and side-by-side shots in `docs/alt/shots/academic-eng/`. Team rules are in `docs/alt/academic-eng/TEAM.md`.

## Status per building

| id | way | state | near tris / draws | far tris / draws | notes |
|---|---|---|---|---|---|
| arms | 117146481 | at bar (7 demo rounds + walk-scene check) | 61.6k / 29 (statue incl.) | 2.4k / 10 | frame, atrium "A", wings, Kirk Plaza, statue (`lib/alt-academic-eng-arms-statue.js`, GLBs 0.24 MB) |
| potr | 117147170 | at bar (3 rounds) | 19.5k / 34 | 314 / 3 | `academic-eng/potr.md` |
| phys | 74340895 | at bar (3 rounds) | 41.5k / 24 | 206 / 5 | `academic-eng/phys.md`; SE bay 5 left for the skywalk |
| bhee | 158307860 | round 3 | 41.2k / 32 | 146 / 7 | notes file not yet written |
| msee | 158307858 | WIP module | n/a | n/a | skywalks way/1033674919, 1033674918 still to model |
| dsai | 117146492 | WIP module | n/a | n/a | refs + findings in `reference/alt/dsai/sources.txt` |
| me | 158307862 | references only | n/a | n/a | `reference/alt/me/` |
| frny | 117146497 | references only | n/a | n/a | `reference/alt/frny/` |
| hamp | 117146495 | references only | n/a | n/a | `reference/alt/hamp/`; keep HAMP south of z ≈ −388 (ARMS owns the cycleway strip) |
| wang | 301932787 | not started | n/a | n/a | |

## Checks done
- Merged `high-fidelity-alternate` (e0e2fc4). The build, `node tools/saltline-check.mjs` and the `?walk=1` check all passed with 0 console errors.
- Walk scene (`tools/alt-academic-eng/world-shots.mjs`, poses in `tools/alt-academic-eng/world-poses.json`, `EXTRA='&at=arms'`):
  - ARMS loads with `terrainAware`, group y 1.68, near/far LOD swap correct.
  - The prow, Kirk, aerial and far views are fine.
- **Open question.** Without `&at=arms`, with the camera placed by `__setShot` at the prow, the ARMS group reported `visible: false`, while BHEE, MSEE, PHYS and POTR were visible. With `&at=arms` it renders. This is probably the player position versus the shot-camera mismatch, so check in-game.

## Next steps
1. Finish MSEE plus the skywalks, BHEE notes, and DSAI. Then do ME (with the glass Gatewood wing), FRNY, HAMP and WANG, with 3 or more photo rounds each.
2. ARMS polish:
   - the wing O→P face (sign, tall bays, steps)
   - sign brightness on the shaded face
   - the statue's bronze is slightly orange
3. Check the Engineering Mall tie-in (`engineering-fountain` paths) for POTR, BHEE, MSEE, ME and PHYS.
4. Add an Assets section to this report by merging each `reference/alt/*/sources.txt`. Mark NC/ND Flickr and MSKTD images `needs-clearance`. Brick reuses `hifi/g5-farwest/bricks085` (ambientCG CC0). Statue assets are listed in `academic-eng/arms-statue.md`.
5. Send READY to the coordinator. ARMS, POTR and PHYS were at the bar but READY was not yet sent.
