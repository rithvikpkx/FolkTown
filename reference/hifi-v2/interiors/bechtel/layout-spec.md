# Bechtel Innovation Design Center (`bechtel`)
**Builder-Ready Interior Layout & Architectural Blueprint**

> **Coordinate Frame:** FolkTown campus world metres — origin `(0, 0)` = Bell Tower, `+x` = East, `+z` = South, `+y` = Up, `baseY = 0.0 m` (Third St / Russell St sidewalk grade).  
> **Exterior Source of Truth:** `packages/saltline/src/campus/hotspots/bechtel.js` (OSM way/693623661, `RING`, `GB = 4.0`, `BAND = 4.8`, `FL2 = 8.1`, `H = 11.4`, `HF = 12.5`, roof clerestory monitor `MON`).

---

## 1. Reference Image Inventory (`reference/hifi-v2/interiors/bechtel/`)

All assets verified `<= 1600 px` valid JPG/PNG:

| File | Resolution | Type | Key Architectural Details Extracted |
|---|---|---|---|
| `plan-bechtel-1st-floor.png` | 1534×1506 | Official Purdue BIDC 1st-Floor CAD Plan | North is UP, South (3rd St curtain wall) is BOTTOM, West (Russell St) is LEFT, East is RIGHT. Shows **SW Entrance Vestibule (`1H02`)**, **South Glazed Gallery (`1H01`)**, **angled central open stair (`1S01`)**, **103 Gene Haas Manufacturing** (huge central makerspace with steel column grid), **103B Hot Work**, **137 Multipurpose High Bay** (NW), **137B Paint Booth**, **143 Receiving** (NE loading doors), **103A Mfg Ops**, and East Spine (`122 Conference`, offices `124..132`, elevator `1E01`, NE stair `1S02`). |
| `plan-bechtel-basement.png` | 1496×1462 | Official Purdue BIDC Basement CAD Plan | Same orientation. Shows `B003 Project Assembly`, `B011 Electronics`, `B012 Soft Materials`, `B035 Stores`, and angled lower stair `BS01` directly below `1S01`. |
| `local-bechtel-dusk-see-through.jpg` | 1600×900 | Local Purdue photo (`tour-Bechtel.jpg`) | Crystal-clear dusk view right through the south curtain wall: SW glazed vestibule with teal accent wall & stairs directly behind, ground-floor CNC/fabrication bay, 2nd-floor timber wall fins, circular acoustic soffit cloud over 2nd/3rd-floor design studio, exposed spiral HVAC ducts. |
| `shive-bechtel-N33.jpg` | 1200×800 | Shive-Hattery **Hero 1st-Floor Makerspace (`103`)** | Light grey sealed epoxy floor, Haas CNC gantry router, Delta table saw, blue rolling tool chests, bright **teal perforated acoustic masonry wall**, warm oak-clad structural columns, exposed white steel bar-joist deck, galvanized spiral ducts, suspended linear LED bars, **overhead aluminum crane/utility gantry rails**, and glazed 2nd-floor overlook behind the check-in desk. |
| `shive-bechtel-N29.jpg` | 1200×800 | Shive-Hattery **South Gallery (`1H01`)** | Warm horizontal oak-plank portal frames lining the south curtain wall, full-height interior glass partitions looking directly into the CNC machine shop, mobile collaboration tables with monitors, multi-color flecked charcoal carpet, angled linear pendant lights. |
| `shive-bechtel-N20.jpg` | 1200×800 | Shive-Hattery **2nd-Floor Design Studio** | Raw hot-rolled dark steel plate columns, **circular grey dropped acoustic ceiling cloud** with recessed downlights, CNC simulator desks, floor-to-ceiling south curtain wall overlooking Third St, magenta & lime accent seating. |
| `shive-bechtel-N22.jpg` | 1200×800 | Shive-Hattery **2nd-Floor Overlook & Central Stair `1S01`** | Shows the angled central open steel-and-glass staircase descending right beside the raw steel columns & curved ceiling cloud, overlooking the SW entry vestibule & south glazing. |
| `shive-bechtel-N17.jpg` | 1200×800 | Shive-Hattery **2nd-Floor Mezzanine Lounge** | Teal built-in banquette lounge pod, glass mezzanine railing overlooking the central atrium & high bay, raw steel columns, clerestory daylight pouring through upper interior glass. |
| `shive-bechtel-N48.jpg` | 1200×651 | Shive-Hattery exterior dusk view | Confirms exact alignment of SW vestibule portal, south piers, dark sign band, timber interior fins, and louvres with `bechtel.js`. |

---

## 2. Exact World `(x, z)` Footprint & Orientation

Read directly from `bechtel.js`:
- **Plan Center:** `C = (-400.0, -26.0)`
- **Outer Footprint (`RING`):**
  - South curtain-wall face (Third St): `(-418.7, -9.4) -> (-386.5, -9.3)` (`L = 32.2 m`; recessed ground-floor glazing sits `-0.2 m` at SW vestibule `s ∈ [1.3, 7.6]` and `-1.0 m` along `s ∈ [8.6, 30.2]`), stepping north to `(-382.2, -10.7)` at SE corner.
  - West Russell St face: SW glazed return `(-418.7, -9.4) -> (-418.6, -16.9)` (`7.5 m`), stepping east to `(-417.9, -16.9) -> (-417.8, -37.3)` (`20.4 m`), stepping east to `(-416.5, -37.3) -> (-416.5, -43.0)`.
  - North rear brick wall (loading dock): `(-416.5, -43.0) -> (-382.2, -42.9)` (`34.3 m`).
  - East metal-panel wall: `(-382.2, -42.9) -> (-382.2, -10.7)` (`32.2 m`).
- **Clipped-Hexagon Clerestory Roof Monitor (`MON`, `bechtel.js` L120):**
  - `[-408, -28.5], [-405, -34], [-388, -34], [-385, -28.5], [-388, -23], [-405, -23]` — rises above flat roof (`12.15 m`) with glazing at `y = 13.15..14.45 m`, flooding the central 2-story High Bay (`103` / `137`) with natural daylight!

---

## 3. Exterior Doorway Portals (Sidewalk → Interior)

All openings cut through the exact wall segments in `bechtel.js`:

| Portal ID | Facade / Location | Exact World Segment `(x0, z0) -> (x1, z1)` | Width | Sill `y0` → Head `y1` | Connects To |
|---|---|---|---|---|---|
| **`BIDC-SW1`** *(Primary SW Entrance Vestibule `1H02` — `bechtel.js` L35)* | South glazed vestibule (`s ∈ [1.3, 7.6]` along south face, centered at `s = 4.45`) | `(-415.70, -9.60) -> (-412.50, -9.60)` | `3.20 m` | `0.03 m -> 3.03 m` *(transom to `3.85 m`)* | SW Vestibule `1H02` → South Gallery `1H01` & Angled Stair `1S01` |
| **`BIDC-W1`** *(West Russell St Secondary Entry — `bechtel.js` L100)* | West panel wall `x = -417.85`, centered at `z = -24.5` | `(-417.85, -25.90) -> (-417.85, -23.10)` | `2.80 m` | `0.00 m -> 2.80 m` | Direct access into `103 Gene Haas Manufacturing` & `103B Hot Work` |
| **`BIDC-E1`** *(East Secondary Entry — `bechtel.js` L114)* | East panel wall `x = -382.2`, `s ∈ [2.5, 5.5]` from SE corner | `(-382.20, -16.20) -> (-382.20, -13.40)` | `2.80 m` | `0.00 m -> 2.80 m` | SE Conference (`122`) & East Spine Corridor `1H01` |
| **`BIDC-N1`** *(North High-Bay Roll-Up / Service Portal — `bechtel.js` L104)* | North brick wall `z = -42.95` (loading bay `s ∈ [6.0, 9.5]` / `BIDC-4`) | `(-410.50, -42.95) -> (-407.00, -42.95)` | `3.50 m` | `0.00 m -> 3.80 m` | NW Multipurpose High Bay `137` (vehicle/prototype testing plaza access!) |

---

## 4. Vertical Levels, Mezzanine Cutout & Stairs

Aligned to `bechtel.js` exterior mullion lines (`GB = 4.0`, `BAND = 4.8`, `FL2 = 8.1`, `H = 11.4`, `MON` ceiling `14.45 m`):

| Level | Walkable Floor `y` | Clear Ceiling `y` | Notes |
|---|---|---|---|
| **1st Floor (Makerspace & High Bay)** | `+0.03 m` | `+4.35 m` *(south gallery & east wing)* / **`+11.4 m` (`+14.1 m` under monitor!)** *(central/NW High Bay!)* | Flush entry from 3rd St sidewalk; high-bay clear volume spans `103` & `137` straight up to exposed bar joists & clerestory monitor. |
| **2nd Floor (Design Studio Mezzanine)** | **`+4.80 m`** *(aligns with dark exterior sign band `GB..BAND = 4.0..4.8`!)* | **`+10.80 m`** *(exposed white bar-joist deck under `H = 11.4` roof!)* | Open two-zone studio wrapping the entire South curtain wall & East/SE wing with full-height glass overlooks into the High Bay & central stair well! *(Note: `bechtel.js` has a heavy exterior transom at `FL2 = 8.1 m` — builders should either keep the 2nd-floor studio dramatic double-height `4.8..10.8 m` with an open mezzanine overlook catwalk at `y = 8.1 m` along the south wall `z ∈ [-14.0, -9.5]`, OR step a partial 3rd-floor loft at `y = 8.1 m` behind the SW circular soffit cloud so exterior & interior transoms match 1:1!)* |

### 2nd-Floor Mezzanine Slab Cutout (Open High Bay + Stair Atrium)
- **Open Void in `y = 4.80 m` Slab:**
  - **High-Bay Double-Height Volume (`103` north half + `137`):** `[( -417.6, -42.6), (-391.0, -42.6), (-391.0, -21.0), (-417.6, -21.0)]` (`26.6 m × 21.6 m`, crowned by the overhead gantry crane & hexagonal roof clerestory monitor `MON`!).
  - **Central Angled Stair Atrium (`1S01`):** `[( -412.5, -21.0), (-404.0, -21.0), (-404.0, -14.0), (-412.5, -14.0)]` — glass guardrails wrapping 3 sides (`shive-bechtel-N22.jpg`).

### Staircases
1. **Hero Angled Central Open Stair (`1S01` — directly from `plan-bechtel-1st-floor.png` & `shive-bechtel-N22.jpg`):**
   - Cantilevered open steel-stringer staircase angled `~30°` clockwise from north, rising from the SW Gallery directly inside `BIDC-SW1` up to the 2nd-Floor Design Studio:
   - Start (1st Floor): `(-409.5, -14.8, y=0.03)` → End (2nd Floor): `(-405.0, -21.0, y=4.80)` (`horizontal run = 7.7 m`, `rise = 4.77 m`, `width = 2.6 m`, tempered glass balustrades + stainless pipe rail).
2. **NE Enclosed / Flanking Stair (`1S02` — `plan-bechtel-1st-floor.png`):**
   - Located in NE corner `x ∈ [-387.5, -382.5], z ∈ [-42.6, -36.5]`: switchback stair connecting 1st floor (`y = 0.03 m`) ↔ 2nd floor (`y = 4.80 m`) (and optional upper loft `y = 8.10 m`), giving fast FPS flanking loops between the High Bay and 2nd-floor Design Studio!

---

## 5. Interior Rooms, Column Grid, Hero Props & Lighting Palette

### Floor-by-Floor Zone Partitions
**1st Floor (`y = 0.03 m`):**
- **SW Vestibule (`1H02`):** `x ∈ [-418.4, -412.2]`, `z ∈ [-16.8, -9.6]` — full-height aluminum storefront glazing, bright teal feature wall (`#0d94a3`) on west side with building directory screen (`tour-Bechtel.jpg`).
- **South Gallery & Collaboration Corridor (`1H01`):** `x ∈ [-412.2, -389.0]`, `z ∈ [-15.8, -9.5]` — lined with warm oak portal frames (`shive-bechtel-N29.jpg`), glazed viewing windows along `z = -15.8` peering right into the CNC shop, collaboration tables with wall-mounted monitors.
- **Gene Haas Manufacturing High Bay (`103`):** `x ∈ [-417.6, -391.0]`, `z ∈ [-30.0, -15.8]` — huge open CNC/wood/metalworking floor (`shive-bechtel-N33.jpg`), shop check-in desk at `(-408.5, -18.5)`, Haas CNC sheet gantry router, table saws, bandsaws, rolling tool chests, teal perforated acoustic CMU wall on west side (`x = -417.5`).
- **Hot Work / Weld Cell (`103B`):** `x ∈ [-417.6, -411.5]`, `z ∈ [-31.5, -26.0]` — fire-rated glazed metal partition bay along west wall.
- **NW Multipurpose High Bay (`137`):** `x ∈ [-417.6, -400.0]`, `z ∈ [-42.6, -30.0]` — open vehicle/solar-car build floor beneath the yellow overhead bridge/gantry crane!
- **Paint Booth (`137B`) & Receiving (`143`):** `x ∈ [-400.0, -389.0]`, `z ∈ [-42.6, -33.5]`.
- **East Spine Corridor (`1H01` N–S), Offices & Conference (`122..132`):** `x ∈ [-391.0, -382.4]`, `z ∈ [-42.6, -10.8]` — glass-walled `122 Conference` at SE corner `z ∈ [-17.5, -10.8]`, elevator `1E01` at `z ∈ [-33.5, -29.5]`.

**2nd Floor Mezzanine & Design Studio (`y = 4.80 m`):**
- **South Open Design Studio (`203`):** `x ∈ [-418.4, -389.0]`, `z ∈ [-21.0, -9.5]` — panoramic glazed studio overlooking Third St & the central stair well (`shive-bechtel-N17/N20/N22.jpg`), 2 huge **circular grey dropped acoustic ceiling clouds** (`radius = 4.6 m`, bottom `y = 8.4 m`) centered at `(-410.5, -13.5)` and `(-396.5, -13.5)`, CNC simulator & CAD workstation banks, magenta/teal lounge pods.
- **High-Bay Overlook Glass Balcony (`z = -21.0`, `x ∈ [-417.5, -391.0]`):** Full-height clear glass acoustic curtain wall & narrow overlook walkway allowing players on Level 2 to spot movement across the entire High Bay & gantry crane below!
- **East Prototyping & 3D Printing Lab (`x ∈ [-391.0, -382.4]`, `z ∈ [-36.5, -10.8]`):** Glazed lab bays with 3D printer benches, laser cutters, and fabrics lab.

### Structural Column Grid
- **Exposed Steel Wide-Flange / Hot-Rolled Plate Columns (`0.45 m × 0.45 m`, gunmetal mill-scale steel `#4f555b` on 2nd floor, warm oak clad or painted light grey `#a8acb0` on 1st floor — matching `plan-bechtel-1st-floor.png` I-beam symbols!):**
  - `x = -417.4, -410.2, -401.8, -393.5, -388.8` × `z = -15.8, -22.8, -29.8, -36.8` (regular `~8.3 m × 7.0 m` industrial structural grid).
  - Clustered 3-column sculptural raw-steel triad supporting the SW circular ceiling cloud around `(-409.5, -13.8)` (`shive-bechtel-N20.jpg`, `N17.jpg`).

### Custom Hero Pieces & `interior-kit.js` Primitives
- **Hero 1 — Yellow Overhead Bridge Gantry Crane (`137` / `103` High Bay):** Twin longitudinal runway I-beams at `x = -416.8` and `x = -392.0`, `z ∈ [-42.0, -21.5]`, `y = 9.4 m`; bright **safety-yellow double-girder bridge beam (`#e8b81a`, metalness `0.45`, roughness `0.4`)** spanning across at `z = -31.0, y = 9.6 m` with black hoist trolley & hanging hook cable!
- **Hero 2 — Circular Dropped Acoustic Ceiling Clouds (`shive-bechtel-N17/N20/N22.jpg`):** Two `9.2 m` diameter, `0.45 m` thick matte cool-grey drum discs (`#9ea3a6`) suspended below the exposed white bar joists at `y = 8.4 m`, studded with recessed warm-white LED can lights.
- **Hero 3 — Exposed Galvanized Spiral HVAC Ducts & Bar-Joist Deck:** Large `0.75 m` diameter brushed-zinc cylindrical ducts (`#bcc1c5`, metalness `0.65`, roughness `0.32`) snaking along `y = 10.0 m` beneath white open-web steel trusses (`#e3e5e6`).
- **Hero 4 — Shop Machinery & Makerspace Props (`shive-bechtel-N33.jpg`):** Haas CNC gantry router table (`3.2 m × 2.2 m`), Delta table saw, drill press, blue tool chests, safety stanchions with yellow/black caution tape, 3D printer racks, CNC control-panel simulator desks (`shive-bechtel-N20.jpg`).
- **`interior-kit.js` Props:** `workbench`, `computerDesk`, `officeChair`, `loungeSofa` (teal/magenta), `conferenceTable`, `glassPartition`, `whiteboard`, `trashBin`.

### Material & Lighting Palette
- **1st Floor Makerspace:** Sealed light-grey epoxy concrete (`#b9bdbc`, roughness `0.35`), bright teal acoustic CMU accent wall (`#0c8fa3`, roughness `0.85`), horizontal reclaimed oak plank portal cladding (`#b47f47`, roughness `0.68`).
- **2nd Floor Studio:** Multi-color geometric flecked dark grey carpet tile (`#4c4f54`, roughness `0.95`), raw blued hot-rolled steel column plates (`#484f56`, metalness `0.6`, roughness `0.48`), bright white open ceiling deck (`#e6e8ea`).
- **Lighting Placements:**
  - **High-Bay Clerestory Daylight (`MON`):** 2 bright cool daylight fills at `(-396.5, 13.5, -28.5)` and `(-408.0, 11.0, -35.0)` (`#e8f2ff`, intensity `2.4`, range `26 m`).
  - **Makerspace Linear LED Grid:** Crisp 4000K suspended linear LED bars at `y = 4.1 m` (under gallery) & `y = 8.5 m` (high bay), `#f6f9ff`, intensity `1.6`, range `14 m`.
  - **2nd-Floor Studio Clouds & Timber Warmth:** Warm-neutral recessed downlights (`#fff0d8`, `y = 8.3 m`, intensity `1.5`, range `12 m`) under each circular cloud + south curtain-wall daylight bounce.
