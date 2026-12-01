# G2 south-east — high-fidelity hotspots (PMU, Stewart Center, Hicks Library, Loeb Fountain)

Branch `hifi/g2-southeast` (off `high-fidelity-maps` d976982). Team lead + one subagent (Stewart/Hicks, see `docs/hifi/g2-southeast-stewart-hicks.md` if present).

## Status (paused)

Paused 2026-12-01 ~00:12 at the coordinator's request, about 15 minutes of modelling in (most of the session before that went to research and setup).

### Done
- Research and setup: read BRIEF, contract and AGENTS. Copied the gitignored data into this worktree (data/google, data/raw/streetview, ortho, campusmapper; tools/shots/hs-test.png; .env.local, which is never committed).
- **Loeb Fountain location fixed**: the fountain is **not** in front of Hovde Hall any more. It was there from 1959 to 1988 and was re-erected in **Founders Park** in 1993–94. Measured centre on the Google top-down: **(-150.3, 252.7)**, between Beering Hall (NW) and University Hall (NE). The coordinator agreed: build it there, and leave Hovde and University Hall as massing.
- Plan measurements from the Google top-down (0.0873 m/px), written into the module header:
  - basin floor r 5.4 m; 24 granite bollards on a ring at r 7.4; granite pavers out to r 8.4; a light radial-jointed ring to r 12; a brick band to r 13.1; a mulch bed to r 14.6
  - 8 paths (cardinal 3.9 m wide, diagonal 3.5 m) through a hedged garden square 34.4 m across
  - a west row of 6 tree planters, an east 2×6 planter grid with café tables, and lamps at the diagonal-path ends
- `tools/g2-loeb-bake.py` → `packages/saltline/public/campus/hifi/loeb-fountain/`: `basin-floor.jpg` (red-granite sunburst), `bollard.jpg` (banded mahogany granite), `ring-granite.jpg`, `cap.jpg`. All baked from ambientCG CC0 granites.
- `tools/hifi-poses/g2-southeast.json` has the union poses `g2-union-photo`, `g2-union-air`, `g2-union-nw` and `g2-union-far`.

### Half-done (file by file)
- `packages/saltline/src/campus/hotspots/loeb-fountain.js` — **written but never run and never screenshotted**. Contents:
  - the full plaza: ground layers, lawns, hedges, rings, joints, planters, tables, lamps and trees
  - instanced bollards with lathe caps
  - animated water: GPU ballistic particles, jet tubes with a scrolling-noise shader, the central column, a foam mound and a rippling film
  - near/far LOD and solids

  Expect small bugs on its first run. One suspect: `pg.boundingSphere` uses a dynamic `import('three')`, which should become a static `Sphere` import.
- `packages/saltline/src/campus/hotspots/union.js` — **unchanged** (still the v5 build; export shape intact, so walk mode is unaffected).
- `stewart.js` / `hicks.js` — the subagent's work; its status is in `docs/hifi/g2-southeast-stewart-hicks.md` if it wrote one.

### Exact next steps
1. Loeb:
   - Add poses: photo-match camera ≈ (-150.3, 1.6, 264.5) → (-150.3, 2.6, 252.7), fov ~60; aerial (-110, 60, 300) → centre; far (100, 150, 450) → centre.
   - Run the shots (use the lock `mkdir /tmp/g2-shots.lock`) and fix the errors.
   - Iterate ≥3 times against `tour-Loeb.jpg`: jet arc height ~2 m, central jet ~5.5 m, white foam mound, bollards ~0.8 m with buff caps.
2. Union (`union.js`, keep `{id:'union', group, solids, update, setRoofAlbedo}`):
   - Add the **Union Club Hotel** wing (OSM way/117146483, x 266..307, z 153..264, 18.7 m): brick, 5–6 storeys, slate roof, "THE UNION CLUB" brick porte-cochère with a slate gable on the Grant St (east) side. Include it in the solids.
   - Tower to match the photo: banded brick with limestone string courses, stone corner piers, a big traceried arched window, a stone frontispiece with two statue piers, a flat top with a central gable finial.
   - Break up the flat roof plateau with slate hips and gables per the top-down.
   - Iterate with `g2-union-photo`, `-nw`, `-air` and `-far`.
3. Merge the subagent's Stewart/Hicks report into this file. Final shots as JPGs into `docs/hifi/shots/g2-southeast/`. One `npx -y pnpm@12.18.0 --filter @folktown/saltline build`. Commit, then report.

### References found
- `reference/desktop-campus-map/Research/exterior-references/tour-Loeb.jpg`, `tour-PMU-e1565613953759.jpg`, `tour-STEW.jpg` (interior), `tour-HIKS.jpg` (interior).
- Google top-down tiles `data/google/topdown/` (gitignored; copied from the main checkout); the crop helper and crops are in the lead's scratch dir.
- Street View panoramas around the Union (data/raw/streetview):
  - north side (243, 189), 2009 exterior: red-brick north wing, 3-light stone-mullioned windows, slate roof, gabled dormers
  - east side (304, 267), 2017: the Union Club porte-cochère
  - south (243, 312) and west (190, 267) are interiors
- Wikimedia Commons candidates (not downloaded yet; licences to check):
  - "Purdue Memorial Union Purdue University 2016 01.jpg"
  - "Purdue Student Union.JPG"
  - "PurdueCampus 4.JPG"
  - "Purdue University Liberal Arts fountain.jpg"
  - the Diego Delso series "Purdue University, West Lafayette, Indiana, Estados Unidos, 2012-10-15, DD nn.jpg" (CC BY-SA)
- Loeb history (1959 at Hovde, removed 1988, re-erected in Founders Park 1993–94) is from Purdue sources found by web search during research.

### Asset ledger (so far)

| asset | path | source URL | author | licence |
|---|---|---|---|---|
| Granite 006A (red), 007A (tan), 001A (pink), 004A (brown), 002A (grey), 1K JPG colour maps (baked) | `packages/saltline/public/campus/hifi/loeb-fountain/{basin-floor,bollard,ring-granite,cap}.jpg` | https://ambientcg.com/view?id=Granite006A (and …007A, …001A, …004A, …002A) | ambientCG (Lennart Demes) | CC0 |
| concrete / grass / pavers / leaves albedo (reused) | `packages/saltline/public/campus/walk/*.jpg` | existing repo assets (see docs/assets.md) | — | as recorded in docs/assets.md |
| tour photos (reference only) | `reference/desktop-campus-map/Research/exterior-references/tour-*.jpg` | Purdue campus tour site (existing repo reference) | Purdue University | needs-clearance (reference only) |
