# Krannert Building (KRAN) + Parrish Library + skybridge

Module: `packages/saltline/src/campus/hotspots/krannert.js` (`id: 'krannert'`, `replaces: ['way/117396623', 'way/942369305']`, `footprints: [FP, ANNEX]`).
Textures: `packages/saltline/public/campus/hifi/krannert/` (limestone, granite, metal col/nrm/rgh; paving, walk), 1.1 MB total.

## What is built

- **Slab** (1967, eight storeys incl. ground) x 237.8…297.9, z 383.4…405.1, with the west leg to z 424 (Parrish Library side): granite ground storey (top 4.9 m), buff limestone panels with 1.3 m vertical window strips at a 3.65 m pitch (16 north, 10 south, 6 west, 5 on the leg), strips y 6.3…26.9, white vent pairs per floor, parapet 28.6 m with coping.
- **Clock tower** on the east end (x 297.9…301.7, z 385.6…402.7, top 30 m): blank limestone, clock (r 1.45 m) on the east face, the current Daniels School vertical "DANIELS" banner and the poster banner, the east entrance vestibule with flat white canopy and steps, bronze "KRANNERT GRADUATE SCHOOL" letters.
- **Penthouse**: grey corrugated block (x 260.6…286.2) with dark louvres, plus the taller white block on its east end (x 286.2…297.5, 33 m) as seen in the 2007 and drone photos; the lower west plant box over the leg.
- **Skybridge** to Rawls (x 301.7…323.3, z 397.1…401.6, y 15…20.75): panel base and fascia, white roof edge, transparent glazing both sides with 14 aluminium mullions, the steel X truss visible through the glass, a single white round column (r 0.86 m) with cap at (306.3, 399.35). The old Krannert banner on the bridge was removed (2024 photos show plain glass).
- **North entrance**: the flattened hexagon canopy (thin light fascia on four slim dark posts) with downlights, glazed entry and the round-patterned grille panels.
- **Courtyard / Grant St plaza** shared with Rawls: red-grid paving, raised granite planters (oval bed, round bed, Grant St bed, two rectangles), densely mounded mixed shrubs (five species colours, varied sizes, a few big masses, clear rings round trunks), three mature canopy trees (two maples, a linden) plus younger linden and pear, benches, lamps, the glazed south walkway canopy, 11 trees.
- **Far LOD** (≥250 m): 102 tris, 7 draws (textured strip facades, roof, penthouse boxes incl. the white block, bridge as metal bands + glass).
- **Solids**: 22 (slab, tower, annex, penthouses, planters, benches, canopies as `boxes`).

## References used

`reference/alt/krannert/` (sources in `sources.txt`). Main matches: w677f3901 (north facade from NW, events.purdue.edu), v4ccce43a (tower east face with 2024 Daniels banners), w5edbe7a2 (courtyard drone from SE), wb6a06a25 (2007 tower + skybridge from Rawls), f64955171 (north facade head on, Flickr), w0e7b3379 (bridge from State St). Esri World Imagery ortho (`data/raw/alt-academic-core/krannert/ortho.jpg`) for the roof plan.

## Measurements

| Part | Extent | Heights |
|---|---|---|
| Slab | x 237.8…297.9, z 383.4…405.1 (+ leg to 424) | granite 4.9, parapet 28.6 (LiDAR ≈28.5) |
| Clock tower | x 297.9…301.7, z 385.6…402.7 | 30.0 |
| Penthouse | x 260.6…297.5, z 389.6…403.3 | grey 32.4, white 33.0 |
| Skybridge | x 301.7…323.3, z 397.1…401.6 | 15.0…20.75 |

## Stats

- Near: 35,587 tris, 33 draws, 11 trees. Far: 102 tris, 7 draws. Textures 1.1 MB.
- `view`: x 302, z 347, looking toward (268, 398).

## Side by side rounds

Poses in `tools/hifi-poses/alt-academic-core-h3.json`: `k-p677`, `k-pv4c`, `k-p5ed`, `k-pb6a`, `k-pf64`, `k-air`, `k-far` (`&far=1`).
Final shots: `docs/alt/shots/academic-core/krannert-{sbs-p677,sbs-pv4c,sbs-p5ed,sbs-pb6a,air,far}.jpg`.

1. Round 1 (first pass): limestone too peach, granite too red, glass strips black, clock small, old bridge banner, no Daniels banners, penthouse all grey.
2. Round 2: recoloured limestone/granite textures, lighter reflective strip glass, bigger clock, Daniels banners, white penthouse block, rebuilt transparent skybridge with visible truss.
3. Round 3: limestone desaturated to the grey‑buff of the photos, granite warmer, slimmer north canopy posts with a light fascia, thicker bridge column; far LOD gets the white block and a non-black bridge.
4. Round 4: strip glass metalness raised for more sky reflection.

## Honest gaps

- North-facing strip glass still reads darker than the sunny photos (the shot environment gives little sky reflection on shaded faces).
- Limestone panel joints come from the texture, not modelled; the 1.89 m panel coursing is only approximate.
- Courtyard planting is generic hashed shrub mounds in five colours, not the exact species; the planter layout follows the ortho.
- Lobby and Parrish Library interiors are not modelled (parallax glass only).
- Banner artwork is a stylised canvas, not the real photo poster.

## Assets

| Asset | Source | Author | Licence |
|---|---|---|---|
| limestone col/nrm/rgh | ambientCG Travertine009 / Plaster001 (recoloured) https://ambientcg.com/view?id=Travertine009 | ambientCG | CC0 |
| granite col/nrm | ambientCG Concrete034 (recoloured) https://ambientcg.com/view?id=Concrete034 | ambientCG | CC0 |
| metal col/nrm/rgh | ambientCG CorrugatedSteel005 https://ambientcg.com/view?id=CorrugatedSteel005 | ambientCG | CC0 |
| paving, walk | generated in code / recoloured | FolkTown | own |
| Banners, clock face | canvas, generated in code | FolkTown | own (Daniels wordmark is Purdue's, needs-clearance) |
| Reference photos 01, 02 | Wikimedia Commons (see sources.txt) | Amerique; Deepak | CC BY 3.0; CC BY-SA 3.0 |
| Reference photos w677f3901, v4ccce43a, w5edbe7a2, wb6a06a25, w0e7b3379 | URLs in `reference/alt/krannert/sources.txt` | Purdue / various | needs-clearance (reference only, not shipped) |
| Reference photo f64955171 | https://www.flickr.com/photos/46322885@N00/64955171/ | 46322885@N00 | all rights reserved, needs-clearance (reference only) |
| Footprint | OSM way/117396623, way/942369305 | OpenStreetMap contributors | ODbL |
| Ortho | Esri World Imagery | Esri, Maxar et al. | reference only |
