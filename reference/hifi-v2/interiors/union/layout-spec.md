# Purdue Memorial Union (`union`)
**Builder-Ready Interior Layout & Architectural Blueprint**

> **Coordinate Frame:** FolkTown campus world metres — origin `(0, 0)` = Bell Tower, `+x` = East, `+z` = South, `+y` = Up, `baseY = 0.0 m` (campus street grade).  
> **Exterior Source of Truth:** `packages/saltline/src/campus/hotspots/union.js` (PMU `FP`, `MAIN`, `TOWER`, `BAYS`, `COURT`, `frontispiece`, `westPavilion`; Union Club Hotel `CLUB`, `porte`).

---

## 1. Reference Image Inventory (`reference/hifi-v2/interiors/union/`)

All assets verified `<= 1600 px` valid JPG/PNG:

| File | Resolution | Type | Key Architectural Details Extracted |
|---|---|---|---|
| `plan-pmu-ground-floor.png` | 1325×1600 | Official Purdue PMU Ground-Floor Visitor Map | North is UP, South Tower is BOTTOM, West (Stewart) is LEFT, East (Grant St / Union Club) is RIGHT. Shows **Atlas Family Marketplace** food hall (#1–#15 concepts), **Fireplace Lounge** (#17), **West Terrace** (#16), **East Terrace** (#19), **Ever True Stage** (#18), structural column grid, and vertical stairs/elevators. |
| `plan-pmu-1st-floor.png` | 1325×1600 | Official Purdue PMU 1st-Floor Visitor Map | Same orientation. Shows **Great Hall** (#11, directly inside South Tower frontispiece), **East Main Lounge** (#10), **West Main Lounge** (#9), **118 Lounge** (#12), **North Ballroom** (#1), **South Ballroom** (#2), **West Pavilion / Stewart Entry** (#3), **West Great Hall** (#4–#8 corridor/flags), **Union Club Hotel Lobby** (#13–#16). |
| `plan-pmu-2nd-floor.png` | 1325×1600 | Official Purdue PMU 2nd-Floor Visitor Map | Shows 2nd-floor mezzanine balcony overlooking the Great Hall, East & West Faculty Lounges, Anniversary Drawing Room, and meeting rooms wrapping the central lightwell court. |
| `pmu-great-hall-wikimedia.jpg` | 1600×1000 | Wikimedia Commons **Hero Great Hall** photo | Iconic Collegiate Gothic Great Hall: buff Indiana limestone ashlar walls, 3-bay pointed/Tudor arched arcade on north wall, 2nd-floor carved stone balustrade gallery, coffered plaster ceiling with dark oak cross-beams & red-and-gold stenciled panels, 3 massive wrought-iron tiered ring chandeliers, glass-encased Purdue campus scale model at center flanked by US/Indiana flags & bronze busts, patterned slate/terracotta quarry tile floor. |
| `pmu-interior-DD05-wikimedia.jpg` | 1600×1193 | Wikimedia Commons PMU interior view | Additional historic stone/wood detailing, vaulted corridor arches, warm tungsten lighting atmosphere. |
| `pmu-atlas-tipton-18.jpg` | 1600×1066 | Tipton Associates Atlas Family Marketplace | Ground-floor food hall interior: exposed black-painted steel/HVAC ceiling with suspended linear LED bars, raw square concrete structural columns, terrazzo food-hall counters with bold metal signage ("SOL TORO"), warm oak dining tables & dark bistro chairs, light concrete-look tile floor. |
| `pmu-atlas-workshop-1.jpg` | 1080×1080 | Workshop Architects PMU Marketplace | Modern dining hall, historical brick/stone wall displays, warm pendant fixtures. |
| `pmu-atlas-workshop-2.jpg` | 1080×1080 | Workshop Architects **South West Terrace** | Shows sunken ground-floor level (`y ~ -1.6 m` below 1st floor) opening via full-height glass storefront doors onto the brick-paved outdoor West Terrace with stepped limestone amphitheater seating and firepit table. |
| `pmu-atlas-workshop-3.jpg` | 1080×1080 | Workshop Architects PMU Lounge | Renovated student lounge / Fireplace Lounge finishes: warm oak slats, upholstered dark lounge seating, historic stone arches. |

---

## 2. Exact World `(x, z)` Footprint & Orientation

Read directly from `union.js`:
- **PMU Main Footprint (`MAIN`):** `x ∈ [201.2, 296.5]` (`95.3 m` E–W), `z ∈ [202.2, 297.0]` (`94.8 m` N–S), eave `8.2 m`, slate hip skirt up to flat roof plateau `13.2 m`.
- **South Entrance Tower (`TOWER`):** `x ∈ [243.8, 258.0]`, `z ∈ [286.0, 301.5]` (`14.2 m × 15.5 m`), flat roof `21.5 m`, limestone frontispiece `x ∈ [247.3, 254.6]`, `z = 302.4`, exterior stone stair landing at **`y = +1.00 m`** (`z ∈ [301.5, 304.8]`) stepping down to grade `y = 0.0 m` at `z = 309.2`.
- **South Front Bays:**
  - `front-low` (`x ∈ [201.2, 226.5]`, `z ∈ [297.0, 301.6]`, `h = 3.6 m`) — West Terrace overlook / West Main Lounge south bay
  - `front-high` (`x ∈ [226.5, 243.8]`, `z ∈ [297.0, 301.6]`, `h = 7.6 m`) — East Main Lounge south bay
- **West Pavilion (`west-pavilion`):** `x ∈ [196.5, 210.5]`, `z ∈ [234.0, 246.5]`, `h = 14.8 m`, porte-cochere canopy extending west to `x = 190.1` facing Stewart Center across the drive (`x = 182..196.5`).
- **Interior Courtyard Lightwell (`COURT`):** `x ∈ [216.5, 230.0]`, `z ∈ [220.0, 251.0]` (light well deck at `y = 3.5 m`, open sky above).
- **Union Club Hotel (`CLUB`):** `x ∈ [265.8, 301.1]`, `z ∈ [153.0, 263.8]`, with Grant St east porte-cochere `x ∈ [296.3, 307.8]`, `z ∈ [254.0, 261.0]`.

---

## 3. Exterior Doorway Portals (Sidewalk → Interior)

Every portal maps to an actual modeled entrance in `union.js`:

| Portal ID | Facade / Location | Exact World Segment `(x0, z0) -> (x1, z1)` | Width | Sill `y0` → Head `y1` | Connects To |
|---|---|---|---|---|---|
| **`PMU-S1`** *(Hero South Tower Frontispiece — `union.js` L401)* | South Tower frontispiece `z = 301.7` (Tudor arch oak doors, 4 leaves) | `(249.00, 301.70) -> (252.90, 301.70)` | `3.90 m` | `1.00 m -> 4.30 m` *(arch crown `5.80 m`)* | South Vestibule → **1st-Floor Great Hall** (`y = +1.00 m`) |
| **`PMU-W1`** *(West Pavilion Entrance — `union.js` L445)* | West Pavilion west face `x = 196.5` (under west canopy, `zc = 240.25`) | `(196.50, 238.55) -> (196.50, 241.95)` | `3.40 m` | `0.90 m -> 3.90 m` | West Vestibule → **1st-Floor West Great Hall & Stewart Link** |
| **`PMU-N1`** *(North Pavilion Entry — `north-bay` L29)* | North wing `z = 197.0` (`x ∈ [210.0, 215.5]`) | `(210.90, 197.00) -> (214.60, 197.00)` | `3.70 m` | `0.00 m -> 3.20 m` | North Stair Vestibule → North Ballroom / Ground Marketplace |
| **`PMU-E1`** *(Union Club Grant St Porte-Cochere — `union.js` L486)* | Union Club low east wall `x = 296.34` (`z ∈ [255.4, 259.6]`) | `(296.34, 255.50) -> (296.34, 259.50)` | `4.00 m` | `0.00 m -> 3.00 m` | Union Club Hotel Lobby → SE PMU Concourse (`#13–#16`) |
| **`PMU-S2`** *(Atlas Family Marketplace West Terrace Doors)* | South facade recessed terrace `z = 297.0` (`x ∈ [208.0, 224.0]`) | `(214.00, 297.00) -> (217.60, 297.00)` | `3.60 m` | `-1.80 m -> 1.20 m` *(stepped terrace ramp from `z = 305`)* | Direct grade-accessible entry into **Ground-Floor Atlas Family Marketplace** |

---

## 4. Vertical Levels, Slab Cutouts & Stairs

> **Critical Vertical Relationship (from `union.js` L434 & `pmu-atlas-workshop-2.jpg`):** PMU's **1st Floor (Great Hall)** sits slightly elevated at **`y = +1.00 m`** (matching the exact top of the south frontispiece steps in `union.js`!). PMU's **Ground Floor (Atlas Family Marketplace)** sits half-sunken below grade at **`y = -2.80 m`** (or `-2.60 m` if keeping floor-to-floor compact at `3.60 m` — we specify **`y = -2.80 m`** for a `3.80 m` Ground-to-1st floor-to-floor height, `3.30 m` clear ceiling under exposed black steel!).

| Level | Walkable Floor `y` | Clear Ceiling `y` | Notes |
|---|---|---|---|
| **Ground Floor (Atlas Family Marketplace)** | `-2.80 m` | `+0.55 m` *(exposed dark mechanical/steel ceiling)* | Open modern food hall under West/East Main Lounges & South Ballroom; connects to Stewart Center subterranean tunnel on west (`x = 201.2, z ∈ [265, 271]`). |
| **1st Floor (Great Hall, Lounges & Ballrooms)** | `+1.00 m` | `+4.80 m` *(corridors)* / **`+9.20 m`** *(Great Hall & Ballrooms!)* | Hero historic Collegiate Gothic floor; flush with South Tower entry landing (`+1.00 m`) and West Pavilion entry (`+0.90 → +1.00 m`). |
| **2nd Floor (Great Hall Gallery & Faculty Lounges)** | `+5.60 m` | `+9.20 m` | Open stone-balustrade balcony overlooking the Great Hall on north/east/west sides (`pmu-great-hall-wikimedia.jpg`). |

### Great Hall Double-Height Slab Cutout
- **2nd-Floor Slab Opening (`y = 5.60 m`):** `[(242.5, 274.5), (259.5, 274.5), (259.5, 296.5), (242.5, 296.5)]` (`17.0 m × 22.0 m` soaring Gothic nave!).
- **Ballroom Double-Height Zones:** South Ballroom (`x ∈ [230.0, 246.5]`, `z ∈ [222.0, 256.0]`) and North Ballroom (`x ∈ [220.0, 252.5]`, `z ∈ [203.0, 220.0]`) rise unimpeded to `y = 8.80 m`.

### Grand Staircases (Connecting Ground `-2.80 m` ↔ 1st `+1.00 m` ↔ 2nd `+5.60 m`)
1. **Great Hall North Grand Twin Stair (Visible straight ahead in `pmu-great-hall-wikimedia.jpg`!):**
   - Center lower run from Great Hall North Arch `(251.0, 273.5, y=1.00)` north to mid-landing `(251.0, 267.5, y=3.30)` (`width = 3.2 m`), splitting east & west to 2nd-floor balcony at `(245.5, 270.0, y=5.60)` and `(256.5, 270.0, y=5.60)`!
   - Beneath/flanking the Great Hall stair: twin wide down-stairs descending from `y = +1.00 m` to Ground Floor Marketplace (`y = -2.80 m`):
     - West Great Hall Down-Stair: `(242.0, 281.0, y=1.00)` → `(235.5, 281.0, y=-2.80)` (`width = 2.8 m`, `run = 6.5 m`, `rise = 3.8 m`).
     - East Grant St Down-Stair: `(278.0, 288.0, y=1.00)` → `(284.5, 288.0, y=-2.80)` (`width = 2.8 m`).
2. **West Pavilion Stair (linking West Entry `+1.00 m` ↔ Ground Marketplace `-2.80 m` & Stewart Tunnel):**
   - `(204.5, 245.0, y=1.00)` → `(204.5, 252.5, y=-2.80)` (`width = 2.8 m`).

---

## 5. Interior Rooms, Column Grid, Hero Props & Lighting Palette

### Floor-by-Floor Zone Partitions
**1st Floor (`y = +1.00 m` — Historic Collegiate Gothic Showcase):**
- **Hero Great Hall (`x ∈ [241.0, 261.0]`, `z ∈ [274.0, 297.5]`):** Directly north of `PMU-S1`. Tall 3-bay limestone arched colonnade along north (`z = 274.0`), west (`x = 241.0`), and east (`x = 261.0`) walls opening into flanking lounges & concourses; 2nd-floor limestone balustrade gallery above (`y = 5.60..6.70 m`).
- **East Main Lounge (`x ∈ [226.5, 241.0]`, `z ∈ [278.0, 300.5]`):** Connected via 3 broad Tudor arches from Great Hall; wood-paneled walls, plush leather club chairs, warm table lamps, tall south arched windows.
- **West Main Lounge (`x ∈ [202.0, 226.5]`, `z ∈ [278.0, 300.5]`):** Grand stone fireplace on west wall (`x = 202.5, z = 289.0`), dark wood ceiling beams, tufted sofas & study tables.
- **118 Lounge (`x ∈ [261.0, 282.0]`, `z ∈ [282.0, 296.5]`):** Historic former Men's Lounge east of Great Hall; fireplace, cozy oak wainscoting, leads east toward Union Club Hotel Lobby (`x ∈ [271.0, 296.0]`, `z ∈ [250.0, 296.0]`).
- **Main East–West Concourse (`x ∈ [202.0, 288.0]`, `z ∈ [271.0, 278.0]`):** Wide stone-floored spine connecting West Pavilion corridor, Great Hall, Ballrooms, and Union Club Hotel.
- **West Great Hall & Flag Corridor (`x ∈ [202.0, 216.0]`, `z ∈ [203.0, 278.0]`):** Wide north–south vaulted gallery running from West Main Lounge past West Pavilion Entry (`PMU-W1`) up to North Ballroom; hung with colorful international flags.
- **South Ballroom (`x ∈ [230.0, 246.5]`, `z ∈ [222.0, 256.0]`):** Double-height formal banquet hall with vaulted ceiling & chandeliers; accessible from west corridor & south concourse.
- **North Ballroom (`x ∈ [220.0, 252.5]`, `z ∈ [203.0, 220.0]`):** Large rectangular ballroom at north end.

**Ground Floor (`y = -2.80 m` — Atlas Family Marketplace):**
- **Main Dining Concourse & Food Counters (`x ∈ [203.0, 255.0]`, `z ∈ [215.0, 278.0]`):** Open food hall lined with 10–12 modern vendor stalls (terrazzo counter fronts, neon/metal brand headers, digital menu boards, `pmu-atlas-tipton-18.jpg`), exposed original 1922 stone foundation walls showcased behind glass panels.
- **Fireplace Lounge (`x ∈ [225.0, 255.0]`, `z ∈ [278.0, 295.0]`):** Directly below East Main Lounge & Great Hall; restored historic masonry fireplace, soft lounge booths, glass doors opening to West & East Terraces.
- **Ever True Stage & East Corridor (`x ∈ [255.0, 290.0]`, `z ∈ [276.0, 295.0]`):** Small elevated performance stage (`x ∈ [258.0, 265.0], z ∈ [283.0, 287.0], y = -2.35 m`), dining tables, elevator/stairs to Union Club.
- **Underground Tunnel Portal to Stewart Center:** `(201.2, 266.0) -> (201.2, 270.0)`, `y = -2.80 m -> -0.10 m`, connecting directly across the 19.2 m drive to Stewart Center's east ground-floor foyer (`x = 182.0`)!

### Structural Column Grid
- **Great Hall Gothic Limestone Piers (`0.90 m × 0.90 m`, buff limestone `#d4c5a9`):**
  - Flanking the 3-bay arches at `z = 274.0` (`x = 241.0, 247.6, 254.4, 261.0`), rising from `y = 1.00 m` to coffered ceiling `y = 9.20 m`.
- **Atlas Family Marketplace Concrete Columns (`0.55 m × 0.55 m`, raw board-formed concrete `#9c9992`, `y = -2.80..+0.55 m`):**
  - Regular `5.5 m × 6.0 m` grid across `x = 212, 217.5, 223, 228.5, 234, 239.5, 245` × `z = 230..286` (visible directly on `plan-pmu-ground-floor.png`).

### Custom Hero Pieces & `interior-kit.js` Primitives
- **Hero 1 — Great Hall Gothic Arches, Balustrade & Coffered Ceiling (`pmu-great-hall-wikimedia.jpg`):** Four-centered Tudor arches (`span 5.8 m`, `spring y = 4.2 m`, `crown y = 5.4 m`) on all 4 sides, carved stone 2nd-floor balcony railing (`y = 5.6..6.7 m`), dark-beam coffered ceiling (`y = 9.2 m`) with recessed crimson-red & gold stenciled ceiling panels (`#7a2621` / `#c89b3c`).
- **Hero 2 — Great Hall 3 Massive Wrought-Iron Chandeliers:** Suspended at `(251.0, 6.8, 285.5)` (center, `radius 1.4 m`), `(244.5, 6.6, 285.5)` and `(257.5, 6.6, 285.5)` (side bays, `radius 1.0 m`) — two-tier iron rings with warm amber candle globes.
- **Hero 3 — Campus Scale Model in Glass Pyramid Case + Flags + Bronze Busts:** Centered at `(251.0, 1.00, 283.5)` (`3.2 m × 2.0 m` dark oak plinth with beveled glass display hood, brass stanchions with gold rope), flanked by US & Indiana flags at `(248.6, 1.0, 285.5)` & `(253.4, 1.0, 285.5)`, and 4 bronze busts on limestone pedestals along the piers.
- **Hero 4 — Atlas Marketplace Vendor Stalls & Restored Fireplace:** Modular terrazzo counter bays (`height 1.05 m`) with dark soffit fascias (`#28282b`) and illuminated vendor signboards.
- **`interior-kit.js` Props:** `diningTable`, `bistroChair`, `leatherArmchair`, `loungeSofa`, `fireplace`, `chandelier`, `infoDesk`, `pottedPlant`, `foodCounter`.

### Material & Lighting Palette
- **1st Floor (Great Hall & Lounges):** Buff Indiana limestone ashlar (`#d2c2a3`, roughness `0.82`), dark fumed oak wainscoting & doors (`#4a3222`, roughness `0.62`), quarry-tile patterned floor (slate grey `#4f5255` + terracotta `#8f513d` diamond/border inlays, roughness `0.42`), warm cream plaster coffers (`#e2d3b7`).
- **Ground Floor (Marketplace):** Light cool terrazzo/concrete floor (`#cbc8c0`, roughness `0.48`), black exposed steel ceiling (`#1f2022`, roughness `0.75`), speckled black-white terrazzo counters, warm oak tabletops (`#a57a4c`).
- **Lighting Placements:**
  - **Great Hall Chandeliers:** 3 warm golden point lights at `(251.0, 6.8, 285.5)`, `(244.5, 6.6, 285.5)`, `(257.5, 6.6, 285.5)` — `#ffcf88`, intensity `2.4`, range `20 m` + soft warm uplights inside arches.
  - **Main Lounges:** Cozy warm lamp pools (`#ffd89c`, `y = 3.2 m`, intensity `1.2`, range `10 m`) + cool daylight shafts from south tall windows.
  - **Ground Marketplace:** Crisp neutral-warm linear suspended LEDs (`#fff2df`, `y = 0.2 m`, spacing `6 m`, intensity `1.4`, range `10 m`) + accent glow behind vendor menu boards.
