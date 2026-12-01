# WALC — Thomas S. and Harvey D. Wilmeth Active Learning Center (`walc`)
**Builder-Ready Interior Layout & Architectural Blueprint**

> **Coordinate Frame:** FolkTown campus world metres — origin `(0, 0)` = Bell Tower, `+x` = East, `+z` = South, `+y` = Up, `baseY = 0.0 m` (plaza grade; colonnade terrace deck sits at `y = +0.24 m`).  
> **Exterior Source of Truth:** `packages/saltline/src/campus/hotspots/walc.js` + `packages/saltline/src/campus/hotspots/lib/g1-core-walc.js`.

---

## 1. Reference Image Inventory (`reference/hifi-v2/interiors/walc/`)

All assets verified `<= 1600 px` valid JPG/PNG:

| File | Resolution | Type | Key Architectural Details Extracted |
|---|---|---|---|
| `plan-walc-1st-floor.png` | 757×464 | Official Purdue CAD 1st-floor plan | Orientation note: **West colonnade is at bottom, North is left, South is right, East is top.** Shows twin west vestibules flanking central Café/Lounge, central atrium lightwell (`OPEN TO ABOVE/BELOW`) with twin opposing monumental stairs, curved tiered Room 1055 east of atrium, Hiller Theater (1018) on north, south bay active classroom, east lobe stair towers & portals. |
| `plan-walc-2nd-floor.png` | 781×510 | Official Purdue CAD 2nd-floor plan | Same orientation (West at bottom). Shows full 7-bay **2nd-Floor Reading Room (2001)** along the entire west colonnade bar, central atrium cutout with 2nd-to-3rd monumental stair on south half, **Library of Engineering & Science** (14 rows of parallel bookshelves + perimeter glazed study rooms) east of atrium, north/south classrooms & open study pods. |
| `local-walc-atrium-stairs.jpg` | 1024×681 | Local Purdue photo (`tour-WALC.jpg`) | 2nd-floor study workstations looking toward central monumental stair, B&W historical heating-plant mural on left wall, exposed dark-steel Warren truss skybridge overhead right, luminous skylight panels above stair. |
| `bsa-walc-N98.jpg` | 1067×1600 | BSA LifeStructures vertical atrium section | Full 3-story atrium cutaway: ground-floor warm wood-look porcelain tile floor, raw round concrete columns, dark folded-steel monumental stairs with vertical-striped fritted glass guardrails & stainless handrails, 1st-floor brick/wood café counter at rear, glazed roof monitor skylight overhead. |
| `bsa-walc-N99.jpg` | 1600×1068 | BSA LifeStructures 2nd-floor atrium view | Round concrete columns, sepia aerial Purdue campus mural with raised white metal lettering `"THOMAS S. AND HARVEY D. WILMETH ACTIVE LEARNING CENTER"`, dark steel stair stringers, slate/teal modular lounge couches, striped grey/teal/lime carpet tiles. |
| `bsa-walc-N103.jpg` | 1067×1600 | BSA LifeStructures **Hero Reading Room (2001)** | Two-story gable-ceilinged Reading Room: exposed dark gunmetal steel king-post roof trusses, warm slatted oak/walnut linear acoustic wood ceiling, tall west plaza windows with walnut wainscot piers & vertical frosted glass Art-Deco wall sconces, exposed dark-steel 3rd-floor truss gallery on east wall, large historical mural at north end, long rows of walnut study tables with continuous brushed-steel task lamps. |
| `bsa-walc-N105.jpg` | 1600×1068 | BSA LifeStructures 3rd-floor study corridor | Glazed dark-bronze-mullioned study rooms along corridor, diagonal dark steel truss chords overlooking atrium lightwell, porcelain wood-plank walkway + low-pile tan/grey carpet pods, whiteboard partitions. |
| `bsa-walc-N106.jpg` | 1600×1068 | BSA LifeStructures Library Stacks (2nd floor east) | Square raw architectural concrete columns, dark walnut end-panel bookstacks with brushed aluminum accent bands, frosted-blue acrylic study carrel dividers, linear recessed LED slot troffers. |
| `bsa-walc-N100.jpg` | 1600×1068 | BSA LifeStructures Hiller Theater (1018) | Gold pleated curtain backdrop, dual projection screens, sloped dark auditorium seating, tall north windows. |
| `bsa-walc-N101.jpg` | 1600×1068 | BSA LifeStructures Active Learning Classroom (1055) | Sweeping curved tiered collaboration desks with wood cap rails, turquoise acoustic back wall, triple projection screens. |
| `bsa-walc-N134.jpg` | 1600×1047 | BSA LifeStructures west colonnade exterior | Confirms exact alignment of the 7 glazed colonnade bays, glass canopies, limestone piers, and recessed storefront doors opening directly onto the west plaza. |

---

## 2. Exact World `(x, z)` Footprint & Orientation

Read directly from `g1-core-walc.js` (`RING`, `COLX`, `STORE`, `IX`, `EX`, `LX`, `CZ0`, `CZ1`):

- **Plan Center:** `C = (71.0, -11.5)`
- **Bounding Box:** `x ∈ [43.4, 99.9]` (`56.5 m` E–W), `z ∈ [-54.5, 33.3]` (`87.8 m` N–S)
- **Measured Exterior Wall Ring (`RING`, clockwise from above):**
  - North Pavilion: `x ∈ [43.4, 98.9]`, `z ∈ [-54.5, -35.0]` (wall top `16.55 m`, clay-tile hip roof)
  - West Bar / Colonnade: pier outer face `x = 47.7`, pier back `COLX = 48.4`, **ground-floor recessed storefront plane `x = 50.6` (`COLX + STORE`)**, `z ∈ [-28.1, 7.5]` (`35.6 m` across 7 bays at `PITCH = 5.086 m`; stair-bay jog `x = 46.0`, `z ∈ [-35.0, -28.1]`)
  - Central Atrium & Flat-Roof Block: `x ∈ [50.6, 89.5]`, `z ∈ [-33.0, 5.45]`, roof slab at `YF = 16.2 m`, **Atrium Glazed Rooftop Monitor at `x ∈ [64.3, 75.9]`, `z ∈ [-24.2, 3.6]`** (sill `16.7 m`, glazing top `18.95 m`, roof cap `19.4 m`)
  - East Low Lobe (1st-floor Room 1055 + twin east portals): `x ∈ [89.5, 95.9]` (lobe wall `LX = 95.9`, `z ∈ [-21.75, 0.9]`, roof `YL = 7.2 m`), flanked by North/South Stair Towers & Portal Wings out to `EX = 99.9` (`z ∈ [-36.4, -21.75]` and `z ∈ [0.9, 16.25]`)
  - South Pavilion: `x ∈ [43.5, 98.9]`, `z ∈ [7.5, 28.6]`, plus 3-sided South Bay Bulge `[(63.4, 28.6), (59.0, 33.3), (48.9, 33.3), (44.5, 28.6)]`

---

## 3. Exterior Doorway Portals (Sidewalk → Interior)

All openings cut through the exact wall planes in `g1-core-walc.js`, with threshold elevation `y0` matching terrace/grade and interior clear height `3.0–3.4 m`:

| Portal ID | Facade / Location | Exact World Segment `(x0, z0) -> (x1, z1)` | Width | Sill `y0` → Head `y1` | Connects To |
|---|---|---|---|---|---|
| **`WALC-W1`** *(Primary SW Colonnade Vestibule)* | West storefront `x = 50.6` (Bay `k=0`, `g1-core-walc.js` L276 door bay) | `(50.6, 3.20) -> (50.6, 6.80)` | `3.60 m` | `0.24 m -> 3.44 m` | SW Entrance Vestibule → Main Atrium & Café |
| **`WALC-W2`** *(Primary NW Colonnade Vestibule)* | West storefront `x = 50.6` (Bay `k=6`, matching CAD plan twin west vestibules) | `(50.6, -27.30) -> (50.6, -23.70)` | `3.60 m` | `0.24 m -> 3.44 m` | NW Entrance Vestibule → Main Atrium & Hiller Lobby |
| **`WALC-E1`** *(NE Lobe Portal — `E(4)`)* | East lobe north wing `x = 99.9` (`z ∈ [-27.6, -21.75]`, `g1-core-walc.js` L214) | `(99.9, -26.50) -> (99.9, -22.85)` | `3.65 m` | `0.12 m -> 3.12 m` | NE Entrance Vestibule → Atrium East Concourse |
| **`WALC-E2`** *(SE Lobe Portal — `E(8)`)* | East lobe south wing `x = 99.9` (`z ∈ [0.9, 7.5]`, `g1-core-walc.js` L218) | `(99.9, 2.35) -> (99.9, 6.05)` | `3.70 m` | `0.12 m -> 3.12 m` | SE Entrance Vestibule → Atrium East Concourse |
| **`WALC-E3`** *(South Pavilion East Entry — `E(11)`)* | South pavilion east wall `x = 98.9` (`z ∈ [16.25, 28.6]`, `g1-core-walc.js` L222 triple door) | `(98.9, 19.70) -> (98.9, 23.70)` | `4.00 m` | `0.12 m -> 3.32 m` | SE Classroom Wing Corridor & Elevators |

> **Builder Note on Collision:** Replace solid west/east walls along the segments above with open recessed vestibules (`depth ~ 3.2 m`) and remove `WALC_SOLIDS` inside the walkable interior floor footprint while keeping the 6 free-standing colonnade piers (`x ∈ [47.7, 48.4]`) solid.

---

## 4. Vertical Levels, Slab Cutouts & Stairs

Floor-to-floor datum aligns directly with the exterior limestone belt courses in `g1-core-walc.js` (`BANDS`: belt `4.8–5.35 m`, 2nd-floor windows `7.4–9.95 m`, 3rd-floor windows `12.0–14.5 m`, roof flat `16.2 m`):

| Level | Walkable Floor `y` | Clear Ceiling `y` | Notes |
|---|---|---|---|
| **Ground / 1st Floor** | `+0.24 m` *(matches `DECK = 0.24`)* | `+4.75 m` *(slab soffit; `+16.2 m` in atrium well)* | Continuous flush entry from west colonnade terrace (`0.24 m`); 2-step / 1:12 threshold ramp at east portals (`0.12 → 0.24 m`). |
| **2nd Floor** | `+5.35 m` | `+9.80 m` *(wings/stacks)* / `+14.8 m` *(2-story Reading Room)* | **Hero Level:** Full 2-story Reading Room on west, Library of Engineering & Science stacks on east, atrium perimeter gallery. |
| **3rd Floor** | `+10.45 m` | `+15.40 m` *(wings)* / `+18.95 m` *(monitor)* | Open steel-truss skybridge gallery along east edge of Reading Room (`x ∈ [58.5, 62.5]`), glazed study boxes surrounding atrium lightwell. |

### Atrium Lightwell Slab Cutout Polygons
Centered directly under the rooftop glazed monitor (`x ∈ [64.3, 75.9]`, `z ∈ [-24.2, 3.6]`):
- **2nd-Floor Slab Opening (`y = 5.35 m`):** `[(63.5, -24.5), (76.5, -24.5), (76.5, 3.5), (63.5, 3.5)]` (`13.0 m × 28.0 m`)
- **3rd-Floor Slab Opening (`y = 10.45 m`):** `[(63.5, -24.5), (76.5, -24.5), (76.5, 3.5), (63.5, 3.5)]` (plus 2-story Reading Room open volume `[(48.6, -28.0), (59.2, -28.0), (59.2, 7.4), (48.6, 7.4)]` omitted from the 3rd-floor slab so the Reading Room rises cleanly to the exposed gable trusses at `y = 15.6–18.8 m`!).

### Monumental Central Atrium Stair Flights (Hero Feature — `bsa-walc-N98.jpg`)
Folded gunmetal-steel open stringers (`width = 3.2 m`), terrazzo-filled treads, vertical-stripe fritted glass guardrails (`height = 1.1 m`):
1. **1st → 2nd Floor Grand Stair (South side of Atrium):**
   - Lower flight: `(72.0, -5.5, y=0.24)` → mid-landing `(72.0, 2.5, y=2.80)` (`length 8.0 m`, rising `+z`)
   - Mid-landing: `x ∈ [70.4, 73.6]`, `z ∈ [2.5, 4.5]`, `y = 2.80 m`
   - Upper flight (returns north or continues west along south edge): `(70.4, 2.5, y=2.80)` → `(64.0, -3.5, y=5.35)` — **Simplified FPS-friendly clean straight-run option matching CAD plan `plan-walc-1st-floor.png`**:
     - **Flight A (1st → 2nd, South Atrium):** Straight monumental run along `z` from `(68.0, -6.5, y=0.24)` south to `(68.0, 3.5, y=5.35)` (`run = 10.0 m`, `rise = 5.11 m`, slope `27°`, `width = 3.4 m`, mid-landing at `z = -1.5`, `y = 2.80 m`).
2. **2nd → 3rd Floor Grand Stair (Center-North Atrium, matching `plan-walc-2nd-floor.png`):**
   - **Flight B (2nd → 3rd):** Straight monumental run from `(70.0, 1.5, y=5.35)` north to `(70.0, -8.5, y=10.45)` (`run = 10.0 m`, `rise = 5.10 m`, `width = 3.2 m`, mid-landing at `z = -3.5`, `y = 7.90 m`), creating the iconic crisscrossing steel stair silhouette visible in `bsa-walc-N98.jpg`!
3. **Secondary Enclosed/Perimeter Stairs (for flanking FPS routes):**
   - NW Stair Bay (`x ∈ [46.2, 50.4]`, `z ∈ [-34.6, -28.4]`): switchback 1st↔2nd↔3rd.
   - NE & SE East Stair Towers (`x ∈ [91.0, 99.4]`, `z ∈ [-35.8, -28.2]` and `z ∈ [8.0, 15.6]`): switchback 1st↔2nd↔3rd.

---

## 5. Interior Rooms, Column Grid, Hero Props & Lighting Palette

### Floor-by-Floor Zone Partitions
**1st Floor (`y = 0.24 m`):**
- **West Colonnade Café & Study Lounge (`x ∈ [50.6, 61.5]`, `z ∈ [-23.0, 2.5]`):** Open to the atrium on the east; glass storefront on the west; dark brick & steel café counter (`x ∈ [51.2, 54.0]`, `z ∈ [-16.0, -6.0]`) at the west side with espresso bar & menu boards.
- **Central Atrium Concourse (`x ∈ [61.5, 79.0]`, `z ∈ [-28.5, 7.5]`):** Full-height 3-story sunlit nave with circulation loop on all 4 sides, circular Info Desk on north edge `(68.5, -26.5)`.
- **East Active Learning Hall — Room 1055 (`x ∈ [79.0, 95.5]`, `z ∈ [-21.5, 0.8]`):** Glazed entry doors at `(79.0, -18.5)` and `(79.0, -2.5)`; 3 curved wood-trimmed tiered rows facing west/east with turquoise acoustic rear wall (`bsa-walc-N101.jpg`).
- **North Pavilion — Hiller Theater 1018 (`x ∈ [56.0, 86.0]`, `z ∈ [-54.0, -35.5]`):** Accessible from north atrium corridor at `z = -35.5` (`x = 61.0` & `x = 81.0`); sloped dark theater seating facing north gold-draped stage (`bsa-walc-N100.jpg`).
- **South Pavilion — Active Learning Rooms & Restroom/Elevator Core (`x ∈ [44.0, 98.5]`, `z ∈ [8.0, 28.4]`):** Core block `x ∈ [74.0, 88.0], z ∈ [8.0, 18.0]`; curved active learning room filling the south bay bulge `x ∈ [45.5, 65.0], z ∈ [8.0, 32.5]`.

**2nd Floor (`y = 5.35 m`):**
- **Hero Two-Story Reading Room — Room 2001 (`x ∈ [48.6, 59.8]`, `z ∈ [-28.0, 7.4]`):** Double doors from atrium gallery at `(59.8, -22.0)` and `(59.8, 1.5)`; glazed acoustic wall along east edge `x = 59.8` beneath the 3rd-floor steel skybridge truss.
- **Library of Engineering & Science Stacks (`x ∈ [77.5, 89.2]`, `z ∈ [-26.5, 4.5]`):** Open shelving hall with 12–14 double-sided bookstack ranges running N–S (`spacing 2.2 m`, `height 2.25 m`, walnut end panels with silver stripe, `bsa-walc-N106.jpg`) + frosted-glass study tables along the atrium edge.
- **North & South Open Study Lounges (`x ∈ [60.0, 79.0]`, `z ∈ [-34.5, -24.5]` and `z ∈ [3.5, 11.5]`):** Modular teal/grey sofas, sepia aerial Purdue mural on the east/west atrium feature wall (`x = 77.5`, `z ∈ [-22.0, -2.0]`, `bsa-walc-N99.jpg`), and collaborative computer pods (`local-walc-atrium-stairs.jpg`).

**3rd Floor (`y = 10.45 m`):**
- **Reading Room Overlook Skybridge (`x ∈ [58.8, 63.5]`, `z ∈ [-24.5, 3.5]`):** Open exposed dark-steel Warren truss spanning the east edge of the Reading Room, looking west into the timber-ceilinged hall and east into the central atrium.
- **Glazed Study Rooms Ring (`x ∈ [77.5, 89.2]`, `z ∈ [-24.5, 3.5]`):** Six `4.2 m × 3.8 m` dark-bronze-framed glass group study boxes with wall-mounted whiteboards & round collaboration tables (`bsa-walc-N105.jpg`).

### Structural Column Grid
- **Atrium Perimeter Round Concrete Columns** (`radius = 0.36 m`, raw architectural grey concrete `#9e9b95`, full height `y = 0.24..16.2 m`):
  - West line `x = 63.5` at `z = -24.5, -18.9, -13.3, -7.7, -2.1, +3.5` (6 columns)
  - East line `x = 76.5` at `z = -24.5, -18.9, -13.3, -7.7, -2.1, +3.5` (6 columns)
- **Library Stacks Square Concrete Columns** (`0.60 m × 0.60 m`, `y = 5.35..10.45 m`):
  - `x = 82.8` at `z = -22.0, -14.8, -7.6, -0.4`

### Custom Hero Pieces & `interior-kit.js` Primitives
- **Hero 1 — Reading Room Timber Gable Ceiling & Exposed Steel Trusses (`bsa-walc-N103.jpg`):** 7 dark gunmetal-steel king-post trusses (`#2d3135`, metallic `0.65`, roughness `0.45`) spanning `x = 48.6..59.8` at `z = -23.0, -17.9, -12.8, -7.7, -2.6, +2.5` (bottom chord `y = 14.2 m`, ridge `y = 17.6 m`), backing a warm slatted oak acoustic ceiling (`#8c5f3c`, roughness `0.78`), walnut wainscot piers (`y = 5.35..7.5 m`), vertical frosted Art-Deco sconces on every west pier, and 2 parallel rows of 6 walnut reading tables (`3.6 m × 1.2 m`) with glowing linear banker lamps.
- **Hero 2 — Folded-Steel Monumental Atrium Stairs (`bsa-walc-N98.jpg`):** Dark blackened-steel folded stringers (`#333538`) + fritted glass balustrade panels + stainless double pipe handrails.
- **Hero 3 — Historical Murals:** (a) Large sepia Purdue campus aerial mural + `"THOMAS S. AND HARVEY D. WILMETH ACTIVE LEARNING CENTER"` white metal text (`bsa-walc-N99.jpg`) on 2nd-floor atrium feature wall; (b) Historical mural at north end of Reading Room (`z = -28.0`, `y = 8.2..12.6 m`, `bsa-walc-N103.jpg`).
- **`interior-kit.js` Props:** `studyTable`, `officeChair`, `loungeSofa` (slate/teal), `bookstack` (walnut end-caps), `monitorDesk`, `glassPartition`, `cafeCounter`, `trashBin`, `whiteboard`.

### Material & Lighting Palette
- **Floors:** Ground atrium warm wood-look porcelain plank tile (`#9e8368`, roughness `0.55`); Reading Room & 2nd/3rd study zones heather grey/slate carpet tile (`#686b6e`, roughness `0.95`) with subtle teal/lime accent stripes; corridors light stone tile (`#c2beb6`, roughness `0.5`).
- **Walls:** Gypsum bright warm white (`#eae7e0`, roughness `0.9`); Reading Room lower wainscot rich walnut (`#5b3a24`, roughness `0.65`); dark bronze aluminum mullions (`#2c2926`, metalness `0.6`, roughness `0.38`); feature classroom wall turquoise (`#2c8ea3`).
- **Lighting Placements:**
  - **Atrium Monitor Daylight:** 3 overhead directional/area fill lights at `(70.0, 17.5, -18.0)`, `(70.0, 17.5, -10.5)`, `(70.0, 17.5, -3.0)` — cool daylight `#eef5ff`, intensity `2.2`, range `24 m`.
  - **Reading Room Warm Glow:** 6 pendant cylinder downlights at `(54.2, 13.8, -23..-2.5)` + pier sconces — warm `#ffdfaa`, intensity `1.5`, range `14 m`.
  - **Ground Café & Concourse:** Warm pendant grid at `y = 4.2 m` (`#ffe4bd`, intensity `1.1`, range `10 m`) + cool linear LED troffers in Library stacks (`#f4f7fb`, `y = 9.4 m`).
