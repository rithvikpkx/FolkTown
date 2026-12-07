# Herbert C. Brown Laboratory of Chemistry (BRWN, OSM way/117146480)

Module: `packages/saltline/src/campus/hotspots/brown.js` (id `brown`, replaces `way/117146480`). Helper H2, new module.

## What was built

- 1958 Walter Scholer & Associates lab slab, five storeys, about 82 × 33 m. Dark brown-purple face brick (Poly Haven `red_brick`, desaturated and tinted toward the photo colour) and weathered board-marked grey concrete (Poly Haven `beige_wall_001`, desaturated to grey, with vertical boards of jittered tone and grain, soft mottling and darker rain streaks).
- Long faces: narrow vertical window strips, 5 per 13 m bay, with blank brick at the corners. Each strip is vision glass (parallax panes with mullions and a few lit rooms) over dark spandrel panels.
- Stair towers: five board-formed concrete towers on the south face and four on the north. Each is split by a vertical reveal and rises 1.4 m above the precast coping band.
- Ground arcade: a projecting concrete fascia beam on thin concrete mullion-columns, a shadow strip under the fascia, and heavy twin piers (about 1.6 m wide) under each tower, split by a deep centre groove, with caps sloping down and outward from the groove. Behind the arcade, brick and glass infill.
- Main entrance under the centre south tower: four piers, a glazed door bay, two recessed brick vestibules with door recesses, and wall lights, as in fl-64939800.
- East end stepped out in two steps (from OSM). One-storey low block on the north side.
- Wetherill link (1960s) on the west, as in fl-64938757:
  - A white precast fin wall over dark glass on the upper floors: deep fins at 1.5 m pitch on the west bay, finer fins over the passage.
  - An open ground passage 4.2 m high with a concrete soffit and downlights.
  - A glazed lobby and bike racks.
- Roof, from the Esri ortho:
  - Membrane deck with roll laps.
  - Central mechanical penthouse.
  - Eight grey air handlers (four north, four south, beside the towers), each with rows of lab exhaust fans.
  - Tower caps.
  - Link roof with a hatch frame.
- Site north of z 99: walks, lamps, leaf-textured clipped yew hedges in the arcade beds (as in fl-64939800), shrub rows and bins. The south plaza belongs to `heavilon-site.js`.

## Measurements

| item | value |
|---|---|
| rectified footprint (about 0.5° OSM skew removed) | XW 143.4, XE 225.3, ZN 62.0, ZS 95.1 |
| east steps | to x 232.7, then x 236.0 |
| west notch | at x 139 |
| towers, south | x 158.5 / 171.6 / 184.5 / 197.4 / 210.4; 3.8 m wide, 1.05 m proud |
| towers, north | x 158.1 / 171.0 / 197.15 / 210.0; 3.6 m wide, 1.2 m proud |
| floors | 0 / 4.3 / 8.2 / 12.1 / 16.0 |
| brick top | 19.9 |
| roof deck | 20.3 |
| coping | 21.2 |
| tower tops | 22.6 |
| window strips | 0.56 m wide at 1.75 m pitch |
| arcade fascia | 3.0–4.3 m |
| pier caps | 5.0–5.4 m |
| link | x 120.36–139, z 70.4–87.5 |
| link passage | 4.2 m high |
| link top | 15.0 |
| low north block | x 172.7–195.4, z 58.3–62, 4.6 m high |

How each was measured:
- Strip pitch and width: counted from the photos.
- Heights: scaled from the arcade and tower photos, then checked against the 22 m tower silhouette in the 400 m view.
- Roof plan: Esri ortho crop x 115–245, z 50–105 at 0.114 m/px. Penthouse and air-handler positions match within about 1–2 m after lean correction. Shot: `brown-roof-vs-ortho.jpg`.

## Stats

| | tris | draws |
|---|---|---|
| near (< 250 m) | 39,940 | 28 |
| far (`lodRoot`, ≥ 250 m) | 426 | 5 |

- Solids: 21 (main slab, towers, piers, link piers, low block and others).
- No console errors in any shot.
- Textures in `packages/saltline/public/campus/hifi/brown/` total 0.7 MB (6 JPGs, 1024²: brick and concrete colour, normal and roughness). They are built by `data/raw/alt-academic-core/brwn_tex.py`.
- Window-strip, membrane, walk and far-facade atlases are canvases generated at runtime.
- View for fast travel: `{ x: 184.5, z: 128, yaw: 0 }` (south plaza, looking north at the entrance tower).

## Photo comparison rounds

Poses `brwn-*` are in `tools/hifi-poses/alt-academic-core-h2.json`.

1. First build vs fl-64939800, fl-64939399 and fl-64938757.
   - Found: brick too red and saturated; concrete too white and flat.
   - Arcade fascia too thin and too low; piers too short.
   - Window strips too wide.
   - Link fins too thin and glass too bright.
2. Rework of materials and arcade:
   - Brick retinted toward orange-tan.
   - Concrete mottling and streaks added.
   - Arcade concrete darkened (it is weathered and in shade in every photo).
   - Fascia projects 0.55 m with a shadow strip.
   - Piers raised to 5.0 m with stepped caps.
   - Vestibules deepened to 2.8 m.
3. Proportions:
   - Strips narrowed to 0.56 m.
   - Link fin pitch and depth matched to the photo; link glass darkened.
   - p2 pose re-framed to the tower.
   - Roof checked against the ortho.
4. Final:
   - Brick colour and far-LOD colour toned down (the far slab read pink at 400 m).
   - Link glass given its own darker material.
   - Checked the 400 m and aerial views.
5. Coordinator round 2:
   - Brick moved from orange to a darker brown-purple (render ~#5f4d48 in shade).
   - Concrete rebuilt as weathered board-marked grey with mottling and darker rain streaks.
   - Piers made heavier and chunkier, with slanted caps and a centre groove; solids widened to match.
   - Arcade beds now hold low clipped yew hedges (`lib/alt-academic-core-brown-plants.js`). In `heavilon-site.js` (handed to H2 for this change), the perennial beds nearest Brown got a clipped yew edge and fewer spiky perennials.
   - Final shots taken in game (`tools/alt-core-world.mjs`, poses `tools/alt-core-world-poses-h2.json`).

Final shots (`docs/alt/shots/academic-core/`):
- `brown-entrance-sbs.jpg`
- `brown-tower-sbs.jpg`
- `brown-link-sbs.jpg`
- `brown-air.jpg`
- `brown-roof-vs-ortho.jpg`
- `brown-far400m.jpg`

## Walk-in interior (ground floor)

Lib: `packages/saltline/src/campus/hotspots/lib/alt-academic-core-brown-interior.js` (`BI` dimensions, `BROWN_ROOMS`,
`BROWN_HOLES`, the `brownPlan` generator, `brownWarm`). Layout, sources and tags (plan / photo / inferred):
`reference/hifi-v2/interiors/brown/layout-spec.md`.

- **Route:** the main south doors under the centre tower (two glass pairs) → corridor 1H02 → cross corridor 1H01 →
  BRWN 1154 through either back door (landing, aisle stair up into row H, down the tiers to the bench) → out the
  north-west door beside the chalkboard into corridor 1H03 → back to 1H01.
- **BRWN 1154** follows the architect's renovation photos (bench, board, black deck and cloud, panels, seats) and the
  Registrar's seating chart (76 seats, 13 left-handed). The room outlines and doors come from the campus floor plan (not
  committed). The corridor finishes are inferred.
- **Meshes** are built lazily through `interior.build` (time-sliced) within 120 m and shown within 25 m or when the
  entrance is in view. **Colliders, lights and nav** come from the plan's dry pass, eagerly, in `build()`.
- **Collider cut** (`cutZone`/`interiorParts` in brown.js): the footprint solid is clipped at x 172 / 201; inside, solid
  cells outside the rooms, a floor plus a proxy over each door hole. The centre tower over the doors is split into two piers
  and a lintel. Needs the lander's re-bake.
- **Budgets:** see the layout spec (STRICT gate ok).
- **Shots:** `docs/alt/shots/academic-core/brown-int-*.jpg` (day), `brown-int-night-*.jpg`, and
  `brown-int-sbs-1154.jpg` (the architect's photo beside the matched pose).

## Honest gaps

- Only three usable photos were found, all BoilerMap Flickr shots of the south entrance and the link. No north photos turned up, and no east or west elevations. These faces and the non-entrance arcade bays are built from the ortho and the south pattern.
- The brick colour is a compromise: the photos are autumn shots in shade, and the coordinator asked for darker brown-purple. In direct sun it can read slightly maroon.
- The link's north face is in shadow in the default sun, so its white fins read grey from the north.
- Sky shows through the link passage. The real passage looks into Wetherill's courtyard and the paths beyond, which are simplified here.
- Window strips are flat parallax panes. There is no real reveal depth beyond the strip inset.
- Roof equipment is simplified: the ortho shows more small fans and duct runs than the eight units modelled.
- The interior covers the ground-floor route and BRWN 1154 only (see the layout spec's deviations); the low north block's details are approximate.

## Assets

| asset | source | author | licence |
|---|---|---|---|
| brick textures (`brick-col/nrm/rgh`) | https://polyhaven.com/a/red_brick | Rob Tuytel / Poly Haven | CC0 |
| concrete textures (`conc-col/nrm/rgh`) | https://polyhaven.com/a/beige_wall_001 | Poly Haven | CC0 |
| window strips, membrane, walk, far-facade atlases | procedural canvases in `brown.js` | H2 (code) | project code |
| yew/shrub leaf texture, hedge and bush meshes | procedural, `lib/alt-academic-core-brown-plants.js` | H2 (code) | project code |
| reference photos (not shipped) | `reference/alt/brown/sources.txt`: Flickr 64939800, 64939399, 64938757 | BoilerMap | all rights reserved, **needs-clearance** |
| roof plan reference | Esri World Imagery (via `data/raw/alt-academic-core/aerial.py`) | Esri, Maxar, Earthstar Geographics | reference only, **needs-clearance** |
| footprint | https://www.openstreetmap.org/way/117146480 | OpenStreetMap contributors | ODbL |
| interior references (not shipped) | `reference/hifi-v2/interiors/brown/sources.txt`: BRWN 1154 renovation photos (jwmcq.com), BRWN 1154 seating chart (Purdue Registrar) | J.W. McQuiston Architecture; Purdue Registrar | unknown, **needs-clearance** |
| interior canvases (VCT, rubber, tile, block, board/sign atlas) | procedural, `lib/alt-academic-core-brown-interior.js` | code | project code |

Raw Poly Haven sets are in `data/raw/alt-academic-core/ph/` and `polyhaven/`. Unused raw photo search results are in `data/raw/alt-academic-core/brown/` (not shipped).
