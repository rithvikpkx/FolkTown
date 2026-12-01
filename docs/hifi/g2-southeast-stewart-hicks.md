# G2 south-east — Stewart Center & Hicks Undergraduate Library (final report)

Status: **done** (2026-12-01). Two hotspot modules, exterior only, at their true Bell-Tower-local positions (x east, z south, metres, ground y = 0).

| id | module | OSM | world centre | near tris / draws | far tris / draws (> 250 m) | textures |
|---|---|---|---|---|---|---|
| `stewart` | [stewart.js](../../packages/saltline/src/campus/hotspots/stewart.js) | way/117146484 | (117, 245) | 14.3k / 27 | 0.98k / 12 | 0.97 MB (5 JPG, 1K) |
| `hicks` | [hicks.js](../../packages/saltline/src/campus/hotspots/hicks.js) | way/158307900 | (119, 312) | 3.3k / 21 | 0.38k / 10 | 1.08 MB (4 JPG, 1K/512) |

Geometry is non-indexed merged buffers (one mesh per material per LOD), about 96 B/tri: ≈1.3 MB GPU for Stewart near, ≈0.3 MB for Hicks. Both build in < 30 ms. Shared helpers live in [lib/g2-southeast-sh-kit.js](../../packages/saltline/src/campus/hotspots/lib/g2-southeast-sh-kit.js) (materials with colour fallback, wall frames with framed openings, belt/coping bands, tile hip skirts round flat roofs, hipped roofs, railings, campus lamps, and the near/far pump: a 1 cm invisible mesh whose `onBeforeRender` swaps the groups by camera distance, `?far=1` forces far). Roofs and ground pieces are in an always-drawn root group so the far LOD only replaces walls/detail. `group.userData.stats` and the returned `stats` are `{ tris, trisFar, drawsNear, drawsFar }`.

## What was built

### Stewart Center
- **Upper mass** (OSM-derived ring, eave 12.6): red-brown brick, limestone plinth (0–0.5), belt course (8.8–9.45), frieze (11.9–12.6) and cornice lip, and a **4.8 m red clay-tile hip skirt (32°) round a flat roof** — light grey membrane, with the darker stained patch over the NW block as on the aerial.
- **NW block west face** (Street View w2): two stone-framed blue doors on concrete landings with 3-step stairs and rails, banded limestone panel and planter with hedge between them, 5 square stone-framed windows between belt and frieze; 5 squares on the north face. The north block (NW block, north wing, NE block) has a **stone string course over the ground floor** (3.5–3.8) and a taller stone base.
- **South face**: groups of 4 tall lights in one stone surround just under the frieze at 7 m pitch, plus low windows (photo s1 shows the groups; low row is a guess through trees).
- **West lobby** (L, 8.3 m brick + 0.7 m limestone coping, flat roof): **3 tall limestone-framed portals** (piers, lintel, cornice, fluted edges, white grille band at 3.15–3.75, push bars). The glazing is **see-through** (light tinted glass at 55 % opacity) over a lit lobby box, with 4 door leaves and a **3×4 light grid over the door transom**. **Hanging black-and-gold banners** on iron brackets between the bays, 3 small stone-framed windows each side, SW corner pilaster, relief panel, **broad 5-tread stair with 4 rails**, limestone planters with hedges, mulch bed, concrete plaza with brick-paver panels, 5 black campus lamps, and **3 street trees**: a young tree in an iron grate by the portals and two larger ones in the mulch bed.
- **Fly tower** 23 m (brick, limestone coping, white roof, 5 skylights, loading door on the north).
- **North wing** (8.4 m) and **connector** (5 m) with window rows and flat roofs; **NE block**: two hipped tile wings (eave 12.7, ridge 15.4), flat link (11 m), south hip-ring block with tile skirt and roof plant; **raised auditorium box** to 20.2 m; rooftop units.
- Window glass everywhere uses a light reflective tint with a faint emissive, not near-black, because the game has no env map.
- Far LOD: one quad per wall, dark window strips, stone bands, portal frames; roofs shared.

### Hicks Undergraduate Library
- **Pavilion** (26 × 13 m, 4.65 m brick + dark metal coping, white roof with plant boxes): **L-shaped sloped brick "ramps" wrapping all four corners with diagonal hips** (top 1.75 at the wall, toe 0.12, 2.8 m deep, brick cheeks at free ends), clerestory slots with soldier-course lintels above each ramp arm, side doors W and E, and the **recessed south entrance** (outer brick recess 7.2 m × 3 m, inner storefront of 6 see-through glass leaves with dark frames, transom and pulls, a lit entrance hall behind, brick lintel band). Clerestory and door glass use a light reflective tint.
- **Ground**: OSM lawns (5 rings), OSM footways as concrete ribbons, entrance apron, east concrete patio (from the aerial), State St brick cycleway (grey pavers), garden oval with curb, mulch, ornamental-grass clumps and boulder, two flanking mulch beds with grasses and boulders (pano), 6 lamps.
- **Sunken light well** along State St (x 73–143, z 326.6–330, floor y −4.2): brick walls, glazed north wall (the library's lower floor), floor planters, low brick parapets with concrete caps and **3-rail brown pipe railings** (Street View s1).
- **Round court** south of the well: paved disc with a curved brick seat wall.

## Solids
- `stewart`: the OSM ring of way/117146484 (51 points).
- `hicks`: the OSM ring of way/158307900 (28 points) **plus the light-well rectangle** (x 72.65–143.35, z 326.25–330.35) so players cannot walk into the trench. Hicks also returns `groundHoles: [[x0,z0]…]` (the well opening) in case the integrator can cut the terrain; until then the game ground at y≈0 covers the sunken floor (the well reads as a railed, brick-parapeted band from eye level, and its interior is hidden).

## Fast-travel viewpoints (eye level, walkable, outside solids)
- **stewart**: camera (36, 1.7, 262) → look at (55, 6, 252). West plaza in front of the 3 portals.
- **hicks**: camera (119, 1.7, 322) → look at (119, 2.5, 306). On the E–W walk south of the pavilion, looking at the entrance and corner ramps.

## Shots (docs/hifi/shots/g2-southeast/)
Three render-vs-photo rounds per building (round 1 → brick/limestone brightness, light main roof membrane, banners, Hicks ramp cheeks and planting; round 2 → banner depth, Hicks brick contrast, entrance storefront width and camera).
- Stewart: `stewart-west-vs-photo.jpg` (render | Street View w1), `stewart-nw-vs-photo.jpg` (render | Street View w2), `stewart-air-vs-topdown.jpg` (render | Google top-down), `stewart-portals.jpg`, `stewart-ne.jpg`, `stewart-far.jpg` (far LOD at ~430 m).
- Hicks: `hicks-entrance-vs-pano.jpg` (render | user pano), `hicks-top-vs-topdown.jpg` (render | Google top-down), `hicks-lightwell-vs-photo.jpg` (render | Street View s1), `hicks-sw.jpg`, `hicks-air.jpg`, `hicks-far.jpg` (far LOD).
- Poses: [tools/hifi-poses/g2-southeast-sh.json](../../tools/hifi-poses/g2-southeast-sh.json) (`g2-stew-*`, `g2-hicks-*`).

## References
- Google Street View (2023) panos from the main checkout `data/raw/streetview*`: `1oCxnoDPRMA9xs5nUJzouw` at (33,267) — west lobby; `wAIHN7NdJxoKqHXyH8FSMw` at (33,217) — NW block; `vZePHDNffddr4Fnn5KufgQ` at (105,360) — south face / light well; `kRBatQLIgnOBB2a7PBHZVA` at (136,361).
- User-contributed Street View pano `CAoSFkNJSE0wb2dLRUlDQWdJQzZoLWVqSGc.` (Kaho Sakaue) just south of the Hicks entrance (18 paid tiles, stitched).
- Google top-down / height tiles (Stewart roof layout, skirt widths, fly-tower skylights; Hicks ramps, patio, garden, light well).
- OpenStreetMap ways 117146484 (Stewart), 158307900 (Hicks), and the landuse=grass / footway / cycleway ways round Hicks (`data/campus.json`).
- Searched Wikimedia Commons, Purdue pages, Flickr and Mapillary for exterior photos: none usable without an API key or login (Commons has no exterior photo of either building). `tour-STEW.jpg` / `tour-HIKS.jpg` are interiors.
- Working references saved in `reference/hifi/stewart/` (sv-w1-e, sv-w1-ne, sv-w1-se, sv-w2-e, sv-w2-ne, sv-s1-n, sv-s1-zoom, topdown, topdown-height) and `reference/hifi/hicks/` (pano-south-entrance, sv-s1-n-lightwell, sv-s1-ne, topdown, topdown-wide).

## Assets
| asset | path | source URL | author | licence |
|---|---|---|---|---|
| brick (Stewart), tinted to mean (138,78,64) | public/campus/hifi/stewart/brick.jpg | https://polyhaven.com/a/red_brick | Poly Haven | CC0 |
| clay roof tiles | public/campus/hifi/stewart/tile.jpg | https://polyhaven.com/a/clay_roof_tiles_02 | Poly Haven | CC0 |
| limestone (brightened) | public/campus/hifi/stewart/stone.jpg | https://polyhaven.com/a/beige_wall_001 | Poly Haven | CC0 |
| concrete paving | public/campus/hifi/stewart/conc.jpg, hicks/conc.jpg | https://polyhaven.com/a/concrete_pavement | Poly Haven | CC0 |
| brick pavers (tinted) | public/campus/hifi/stewart/pavers.jpg | https://polyhaven.com/a/herringbone_pavement_03 | Poly Haven | CC0 |
| brick (Hicks), tinted/low contrast | public/campus/hifi/hicks/brick.jpg | https://polyhaven.com/a/red_bricks_04 | Poly Haven | CC0 |
| grey pavers (cycleway) | public/campus/hifi/hicks/pavers.jpg | https://polyhaven.com/a/brick_pavement_02 | Poly Haven | CC0 |
| grass | public/campus/hifi/hicks/grass.jpg | https://ambientcg.com/view?id=Grass004 | ambientCG (Lennart Demes) | CC0 |
| Street View crops / pano / top-downs (reference only, not shipped) | reference/hifi/stewart/*, reference/hifi/hicks/* | Google Maps / Street View | Google; Kaho Sakaue (user pano) | needs-clearance |

All downloads: Poly Haven `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/<id>/<id>_diff_1k.jpg`, ambientCG `https://ambientcg.com/get?file=Grass004_1K-JPG.zip`; resized/tinted with PIL to ≤1024 px JPG.

## Honest gaps
- **Stewart east and north faces were never photographed** (no Street View there): their window rows reuse the NW-block rhythm (office rows of 1.3 m windows at 3 m pitch). The south low-window row is a guess through trees.
- Light-well interior is invisible in-game until the terrain is cut (`groundHoles` exported); lawns/walks are raised 3.5–6 cm over the game ground to avoid z-fighting and may duplicate the game's own OSM ground paint.
- The lobby relief panel is a plain raised limestone block (no carving); portal glazing is simplified (4 leaves + 2 transoms); no lettering/signage ("Stewart Center" letters, Hicks door decals), no bike racks, benches, bins or trees (the game plants trees).
- Brick is a single tinted Poly Haven texture per building, not photo-sampled; the Stewart west face reads darker than the photo when in shade.
- Fly-tower faces other than the north loading door, and the NE wings' courtyard faces, are plain brick.
- Exterior only; doors are not enterable.
