# G7 extras: 3rd & West and campus props

Branch `hifi/g7-extras`. Modules are in `packages/saltline/src/campus/hotspots/`, poses in `tools/hifi-poses/g7-extras*.json`, final shots in `docs/hifi/shots/g7-extras/`.

Per-item reports with full references and ledgers:
- [g7-extras-vehicles.md](g7-extras-vehicles.md): police and CityBus
- [g7-extras-props.md](g7-extras-props.md): drum and Diversity Tree
- [g7-extras-statue.md](g7-extras-statue.md): Boilermaker statue

This file covers 3rd & West and the summary.

## Summary

| id | world centre | tris near / far | draws near | downloaded assets | solids | viewpoint: eye → look |
|---|---|---|---|---|---|---|
| `third-west` | (-1329, 46), footprint ring | 104,588 / 170 | 27 | 0 MB (canvases) | 1 (footprint ring; courtyards walkable) | (-1262, 1.6, 20) → (-1330, 10, 32) |
| `props-drum` | (-402, 5) | 12.5k / 392 | — | 0.37 MB | carriage | (-403, 1.6, -3) → (-402, 1.9, 5) |
| `props-diversity-tree` | (-70.9, 138.4) | 10.6k / 286 | — | 1.3 MB | 9 (trunk + café furniture) | (-64, 1.6, 136) → (-70.9, 2, 138.4) |
| `props-statue` | (-256.8, -818) | 68.7k / 2.8k | 11 | 0.43 MB | 2 (pedestal octagon, light pole) | (-250, 1.7, -804.5) → (-256.8, 4, -818) |
| `props-police` | Charger (-71.78, 258.0), FPIU (-71.80, 251.3) | 26.2k / 3.65k | 2 | 0 MB (~8.6 MB GPU atlas) | per car | (-80, 1.7, 258) → (-71.8, 0.8, 258) |
| `props-citybus` | Beering stop (-217.65, 182.0); McCutcheon stop (-1262.55, 214.0) | 30.0k / 2.7k | 2 | 0 MB (~8.6 MB GPU atlas) | 4 (2 buses, 2 posts) | (-213.5, 1.7, 168) → (-217.6, 1.5, 182) |

The statue stands at its real site (z ≈ -818). The integrator extended `hifi-campus` south to cover it.

## 3rd & West (`third-west.js`)

Fully procedural: canvas textures, no photo textures. The shared helpers are in `hotspots/lib/g7-extras-kit.js`.

### Footprint and height
- **Footprint:** OSM way/1324500897, via the `data/campus.json` ring. It is a G-shaped spiral:
  - The north/public courtyard opens east onto McCutcheon Dr between z 16.4 and 36.9.
  - The south/private courtyard connects to it through a 20 m gap.
  - `solids = [ring]`; the courtyards are concavities, so they stay walkable.
- **Height:** 5 storeys.
  - Ground floor 0–4.4 m, dark band 4.4–4.9 m.
  - 4 floors of 3.1 m, giving a roof at 17.3 m, then coping at 17.75 m.
  - The sign tower rises to 18.6 m.
  - LiDAR's 13.3 m is an average across the courtyards; the photos clearly show 5 storeys.

### Facade zones, set per ring edge
| type | what it is | where |
|---|---|---|
| P | cream panel (#e6e5e0) with dark ribbon windows | street faces |
| U | all-panel vertical window strips | plaza side of the north wing |
| V | panel with vertical strips over a brick ground floor | south courtyard |
| B | Norman brick bay with a glazed top floor | |
| T | brick sign tower: "3rd & West", door "1401" | |
| G | glass corner study stack | |

Ground floors are storefront (lit interior backdrop), brick base, or lobby.

### Site
- Brick-paver plaza, concrete walks, lawns.
- Mulch beds with shrubs and a white-stone dry creek.
- Yellow bistro sets, concrete bench blocks, black lamp posts, bike racks.
- 28 young trees via `buildWalkTrees`. They follow the global season, so they are autumn by default.

### Far LOD and rounds
- **Far LOD:** prism walls plus roof, 170 tris, swapped at about 260 m.
- **Render-vs-photo rounds:** 5. They fixed:
  - the sign UVs, which hid the "3";
  - black vertical strips (the spandrel backing was in front of the glass);
  - the U zones on the plaza wing;
  - brick and panel tones, glass and interior tones;
  - sapling-scale trees and smaller shrubs;
  - after coordinator review: muted brown-taupe brick, lighter full-height storefront glazing, and lush curving planting beds with curving walks in the north courtyard.

### Shots
| file | shows |
|---|---|
| `third-west-vs-ref.jpg` | the folder photo's plaza view: sign tower left, brick bay right |
| `third-west-scb05-vs-ref.jpg` | SCB photo 05 comparison |
| `third-west-court-vs-ref.jpg` | courtyard comparison |
| `third-west-north.jpg` | north view |
| `third-west-aerial.jpg` | aerial |
| `third-west-far.jpg` | far LOD |

### Gaps
- No photos of the west or south faces were found, so those facades are inferred (P/B rhythm).
- Windows and brick are procedural, not photo-textured.
- Shrubs are simple blobs.
- Storefront interiors are a generic backdrop.
- The real plaza landscaping is denser and more varied than the model.
- The footprint is the OSM simplification.

### References (saved in `reference/hifi/third-west/`)
- SCB project page, https://scb.com/project/3rd-and-west/. Saved as scb-03-1, 05, 06, 13, 23, 26.
- Education Snapshots, https://educationsnapshots.com/projects/387577/3rd-west-at-purdue-university/. Saved as es-0, 16, 17, 18.
- Folder photo: `reference/desktop-campus-map/Research/exterior-references/third-west-news-3rd-west-exterior.png`.
- Facts: by SCB with ACC and the Purdue Research Foundation; opened August 2025; 984 beds, 401 units, about 325,000 sq ft. Norman brick and cream panel; two courtyards joined by a glazed amenity bar.

## Asset ledger (3rd & West and shared)
| asset | path | source URL | author | licence |
|---|---|---|---|---|
| 3rd & West reference photos (6) | `reference/hifi/third-west/scb-*.jpg` | https://scb.com/project/3rd-and-west/ | SCB (photographer uncredited) | needs-clearance (reference only) |
| 3rd & West reference photos (4) | `reference/hifi/third-west/es-*.jpg` | https://educationsnapshots.com/projects/387577/3rd-west-at-purdue-university/ | Education Snapshots / SCB | needs-clearance (reference only) |
| All 3rd & West textures | runtime canvases | generated in code | — | n/a |

The vehicle, drum, tree and statue ledgers are in the three linked docs:
- vehicles: canvases only, plus reference photos marked needs-clearance;
- drum and tree: baked head JPGs plus an ambientCG CC0 bark normal map;
- statue: MakeHuman CC0 and Mapillary CC BY-SA references.

## Shared-file changes
None. Every file touched is G7-owned:
- `hotspots/third-west.js`, `props-*.js`, `lib/g7-*.js`
- `public/campus/hifi/props-*`, `reference/hifi/{third-west,props-*}`
- `tools/g7-statue-*`, `tools/hifi-poses/g7-extras*.json`
- `docs/hifi/g7-extras*.md`, `docs/hifi/shots/g7-extras/`
