# G3 south-west — hi-fi hotspots (math, cl50, lawson, armory, recitation)

Branch `hifi/g3-southwest` (made from `high-fidelity-maps` d976982).

## Status (paused)

Paused at about 00:12 local on 1 Dec, after roughly 15 minutes of module code. Nothing has been rendered or verified yet.

### Done
- **Buildings identified and footprints taken from `data/campus.json`** (OSM rings are embedded in the modules):
  - Math: way/117147177, centre (-146,119).
  - CL50: way/309492283, centre (-87,103).
  - Lawson: way/159752222, centre (-243,-41).
  - Armory: way/117147171, centre (-177,-80).
  - **Recitation Building = today's Schleman Hall (SCHM), way/117147167**, centre about (-97,165). The ArcGIS historic-buildings data says it was "formerly the Recitation Building… north of University Hall" (1922–23).
    - `tour-REC.jpg` shows it: the right-hand building, with University Hall on the left. So it **will** be built.
    - `tour-Untitled-drawing-7.jpg` is an interior dining hall, not Recitation.
    - Not University Hall (way/158307901), and outside G2's Loeb plaza.
- **Measurements** from Google 3D-tiles top-down heights and Apple flyover captures. Details are in the module headers. The main points:
  - **Math:**
    - Parapet 37.3 m.
    - The ground floor sits recessed under a 4.6 m concrete soffit and fascia.
    - The east and west faces each have five projecting bays separated by V-notches. Each bay carries a double window strip.
    - Each end bay has one column of punched windows.
    - North wing about 6 m, south annex 7.3 m, west blocks about 4 m.
  - **Recitation/Schleman:** H-plan, eave about 14.5 m, red clay-tile hip roofs around a flat centre with skylights.
  - **CL50:** flat roofs 10–11 m, curved south front.
  - **Armory:** gabled drill hall, ridge about 19–20 m at x ≈ -186.7, eaves about 6 m, ridge monitor, 2-storey front block at the north end (z -50..-36).
  - **Lawson:** not covered by the Google tiles, so it depends on photos.
- **Shared kit** `packages/saltline/src/campus/hotspots/lib/g3-southwest-kit.js`, written but **untested**. It contains:
  - PBR and canvas material helpers.
  - The `Kit` bucket class: box, obox, cyl, ringWalls, cap, prism.
  - Facade `wall()` with openings, reveals, glass, overlays, frames, sills and heads.
  - band, parapet, hipRect, hipRing, gableRect, steps.
  - `edges()`, `offsetRing()`.
  - `lodRoot()`, a near/far swap driven by the perspective camera; `?far=1` forces far.
- **Textures** (CC0, ambientCG, resized to ≤1024 px) in `packages/saltline/public/campus/hifi/`. About 1.2 MB in total.

### Half-done
- `packages/saltline/src/campus/hotspots/math.js`: first full draft. It covers:
  - the tower walls with strips and punched windows;
  - the soffit, fascia and columns;
  - the recessed glazed ground floor;
  - the precast top band and parapet, roof guard frame, walkways and penthouse;
  - the north wing hip roof, connector, south annex and west blocks;
  - a far LOD that uses a canvas atlas.

  It has **never been run**: expect bugs, and check the brick UV scale (assumed 1.74 × 0.87 m per tile).

  New facts from the photo subagent: the ground floor is on **square** pilotis with an open through-passage, and the soffit has round downlights. The draft uses round columns and a glazed enclosure, so it needs revising.
- Reference photos are being downloaded by a helper into `reference/hifi/<id>/`:
  - math: 16 photos;
  - armory: 6 exterior + 4 interior photos;
  - lawson, cl50, recitation: partial.

  The helper was told to stop and write `SOURCES.md`; check those files for URLs.

### Not started
- `recitation.js`, `cl50.js`, `armory.js`, `lawson.js`.
- `tools/hifi-poses/g3-southwest.json`, render rounds, comparison shots, final report, saltline build.

### Exact next steps
1. Run math.js with `node tools/saltline-hotspot-shots.mjs 'm1:{"h":"math","cam":"-110,2,165,-140,18,120","fov":60,"size":900}'` (needs BypassSandbox). Fix errors, then compare with `tour-MATH-1.jpg` and the Apple views.
2. Fix math from the new photos: square pilotis, an open passage under the slab, downlights, and a lighter recessed penthouse storey.
3. **Armory correction:** it is **not castle-like**.
   - Front block: 2-storey red-brown brick with a limestone water table; ground-floor windows wide and multi-pane; upper windows with segmental/round-arched heads, keystones and diamond insets; low parapet with limestone coping and a stepped centre; round-arched limestone entrance with an iron balcony above.
   - Drill hall: tall gable with a red **clay-tile** roof (not metal) and a ridge monitor; stepped gable parapet; one huge semicircular window in the gable end; side walls with buttress piers.
   - Site: HONOR flagpole plinth, FREEDOM SQUARE pillars.

   The existing rectified facade texture `public/campus/facades/photo/way-117147171.webp` can be reused.
4. Recitation (Schleman): H-plan, dark brick, 3 storeys on a limestone plinth, clay-tile hip roofs with deep eaves, dentil cornice, pedimented "RECITATION" porch on the east side at z ≈ 151. Reference: `tour-REC.jpg` plus the Apple schleman-hall views.
5. CL50: curved south colonnade, brick piers. Lawson: brick and glass with a curved east bulge; use web photos.
6. Render at least 3 rounds per building, plus far shots from about 400 m. Then write the shots, this report and the asset ledger, run the saltline build once, and commit.

### Scratch data (not committed)
In `~/.gemini/antigravity/brain/8af9cbee-b1b1-42e0-8ddf-1f77d509af25/scratch/`:
- `fp.json` (footprints);
- Google top-down crops and height grids (`g-*-h.npy`, `gcrop.py`);
- Apple flyover downscales `am/*.jpg` (needs-clearance; do not commit);
- Street View panos `sv/` (needs-clearance).

## Asset ledger (so far)

| asset | path | source URL | author | licence |
|---|---|---|---|---|
| Bricks094 (dark brick, col/nrm/rgh) | public/campus/hifi/math/brick-dark-*.jpg | https://ambientcg.com/view?id=Bricks094 | ambientCG (Lennart Demes) | CC0 |
| Bricks085 (red brick) | public/campus/hifi/lawson/brick-red-*.jpg | https://ambientcg.com/view?id=Bricks085 | ambientCG | CC0 |
| Concrete034 | public/campus/hifi/math/concrete-*.jpg | https://ambientcg.com/view?id=Concrete034 | ambientCG | CC0 |
| RoofingTiles007 (clay barrel tile) | public/campus/hifi/recitation/clay-tile-*.jpg | https://ambientcg.com/view?id=RoofingTiles007 | ambientCG | CC0 |
| MetalPlates013 | public/campus/hifi/armory/metal-*.jpg | https://ambientcg.com/view?id=MetalPlates013 | ambientCG | CC0 (may drop: the Armory roof is clay tile) |
| Reference photos | reference/hifi/<id>/ | see reference/hifi/<id>/SOURCES.md | various | needs-clearance (reference only) |
