# Ag Mall west group: Smith, Biochemistry, Hansen

Three hero hotspots on the west side of the Agricultural Mall, east of Lilly Hall. Exteriors only, plus a shallow lit lobby behind the clear entrance glass. Shared helpers live in `packages/saltline/src/campus/hotspots/lib/alt-dorms-w-ag-west.js`. Poses are in `tools/hifi-poses/alt-dorms-w-west.json` (`dw-ag-smith-*`, `dw-ag-bchm-*`, `dw-ag-hans-*`). The comparison sheet spec is `reference/alt/agmall/shots-west.txt`, and its output goes to `docs/alt/shots/dorms-w/{smith,biochem,hansen}-*.jpg`.

Measurements for all three come from the Purdue GIS footprints, the 0.15 m orthophoto and USGS 3DEP LiDAR (profiles taken with `data/raw/alt-dorms-w/west/prof.py`). Walks and doors come from `campus.json`.

## Smith Hall (`smith`, SMTH, GIS 211, replaces way/117396598)

- **What was built:**
  - The 1912–13 Agricultural (Dairy) Building: two storeys of red brick and limestone over a raised basement, under a clay-tile hip roof. Its north entrance has a limestone surround reading SMITH HALL, with raised brick terraces either side of the stair.
  - The 1950 one-storey wings either side of the north front.
  - The 1913 one-storey creamery block at the rear, behind a connector.
  - The two-storey west addition (1972–77). GIS dates the building 1972, which is the date of this addition.
  - Site work: walks, lamps, racks, foundation planting and trees.
- **References:** `reference/alt/smith/cb211-0..3.jpg`. Two photo comparisons (north entrance, north-west), plus aerial and far views, over 3 rounds.
- **Stats:** 13,985 tris near, 149 far, 29 draws. Centre (-240,428).
- **Clear:** [[-287.5,388.5],[-188,388.5],[-188,433],[-200,447],[-250,447],[-250,478],[-287.5,478]]. This matches Lilly's clear edge at x -287.5.
- **Gaps:** the south side and the later addition are designed from the ortho, LiDAR and the style of the main block, because no photo was found for them.

## Biochemistry Building (`biochem`, BCHM, GIS 70, replaces way/117396603)

- **What was built:** the old Agricultural Chemistry building. It has three storeys of red brick over a raised basement, a limestone portal with pilasters, carved panels, lanterns and the AGRICULTURAL CHEMISTRY frieze, a dentil cornice, and a hipped tile roof with arched dormers and the brick cupola. The 1938 south range has its own portal. The 1981 flat-roofed addition is on the west. The shade garden between Biochem and Hansen is included.
- **References:** `reference/alt/biochem/cb70-0..4.jpg`. Three photo comparisons (portal, east front, south-east), plus aerial and far views, over 3 rounds. The rounds tuned the brick and mortar colour, the roof colour, the membrane, and the portal framing.
- **Stats:** 24,228 tris near, 104 far, 28 draws. Centre (-205,492).
- **Clear:** [[-213,447],[-174.6,447],[-174.6,526],[-210,526],[-210,529],[-275,529],[-275,505],[-252,505],[-252,494],[-213,494]].
- **Gaps:**
  - The west side and the 1981 addition are designed from the ortho and LiDAR; no photo was found.
  - The roof tile colour is approximate, because the shared clay tile texture dominates any tint.

## Hansen Life Sciences Research Building (`hansen`, HANS, GIS 69, not in OSM, nothing replaced)

- **What was built:**
  - Four storeys of salmon-pink brick (roof 18.5 m, parapet 19.4 m).
  - Six bronze metal-panel stair and shaft towers to 20.8 m, with horizontal panel joints. Slot windows are in their side faces, and the east fronts have low louvres.
  - Strip windows in mirrored pairs per bay. Each strip has five lights, with the inner end light dropped.
  - The east entrance court: two bronze vestibules with clear glass doors into lit lobbies, a bronze fascia beam across the open recess, and dark storefront glazing behind a planter with a red Japanese maple.
  - The west service block with a dock, and the south-west block.
  - The rooftop penthouse, units, ducts and vents, placed from the LiDAR spikes and the ortho.
  - Curved walks, a bench, lamps, racks and trees.
- **References:** `reference/alt/hansen/cb69-0.jpg`. One photo comparison (east court), plus north-east, south-west, aerial and far views, over 3 rounds. The rounds fixed the window group size and their layout per bay between towers, the panel texture (horizontal joints, greyer bronze), the brick saturation, and the camera framing.
- **Stats:** about 9,600 tris near, 105 far, 24 draws. Centre (-249,556).
- **Clear:** [[-284,529],[-210,529],[-210,588],[-272,588],[-272,584.6],[-284,584.6]]. This stays west of the lead's University St lawn box (x > -210).
- **Gaps:**
  - Only the east court has a photo. The north, south and west facades are designed from the same window and panel language, and the rooftop plant from the LiDAR and the ortho.
  - The maple is a clump of low-poly blobs.
  - The brick reads a little brighter and pinker than in the photo under the engine's sun.

## Assets

| Asset | Source | Author | Licence |
|---|---|---|---|
| Reference photos `reference/alt/{smith,biochem,hansen}/cb*.jpg` | Purdue campus buildings database, https://collections.lib.purdue.edu/campus/buildings/{211,70,69} | Purdue University Libraries, Archives and Special Collections | unknown, `needs-clearance` (used for reference only) |
| Brick, panel, far-facade and sign textures | generated in code (canvas) | FolkTown | project |
| Concrete034 (stone, precast and paving, tinted) | shared g5 kit, `public/campus/hifi/g5-farwest/concrete034-*.jpg` (already recorded in `docs/assets.md`) | ambientCG (Lennart Demes) | CC0 |
| Clay roof tile textures used by `clayTile` (`public/campus/hifi/academic-core/tile-{col,nrm,rgh}.jpg`) | shared academic-core textures (already recorded in `docs/assets.md`) | see `docs/assets.md` | see `docs/assets.md` |

No new downloaded textures were added to `public/`.
