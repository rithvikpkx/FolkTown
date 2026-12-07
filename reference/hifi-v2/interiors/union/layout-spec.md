# Purdue Memorial Union (`union`)
**Builder-Ready Interior Layout & Architectural Blueprint**

> **Coordinate Frame:** FolkTown campus world metres — origin `(0, 0)` = Bell Tower, `+x` = East, `+z` = South, `+y` = Up, `baseY = 0.0 m` (campus street grade).  
> **Exterior Source of Truth:** `packages/saltline/src/campus/hotspots/union.js` (PMU `FP`, `MAIN`, `TOWER`, `BAYS`, `COURT`, `frontispiece`, `westPavilion`; Union Club Hotel `CLUB`, `porte`).

---

## 0. Plan-registered layout (2026-12-07, supersedes the room positions in §2–§5)

The walk-in spaces are now laid out from the official Purdue floor plans for floors G and 1 (internal CAD
plans, kept outside the repo and never committed; no occupant names, room numbers or areas are used here or
in game). §1's photos and the public visitor maps are still the look references. Where §2–§5 disagree with
this section, this section wins: those older positions were guessed from the visitor maps.

### Registration
- The scale and offsets were fitted against the tower and main-block walls in `union.js`:
  **S = 0.02135 m per plan unit**, no mirroring, rotated a quarter turn (plan +x points north).
- Floor 1: `x = 184.765 + S·py`, `z = 318.8 − S·px`. Floor G: `x = 186.565 + S·py`, `z = 321.0 − S·px`.
- Checks: the hall walls land on the tower's inner faces (x 244.15 / 257.65, within 0.35 m of `TOWER` less a
  wall). The lounge south walls land on `MAIN`'s z 297 and on the 301 bay line. The colonnade lands on the
  tower's north face (z 286.4).

### Elements (tag: **plan** = official floor plan, **photo** = §1 photos, **inferred** = neither)
| Element | World extent (x, z; local y) | Tag |
|---|---|---|
| Great Hall | x 244.15..257.65, z 287.4..300.0, floor 1.0, ceiling 11.6 | plan (walls, openings) + photo (arcade, gallery, coffers, chandeliers, model case, busts, flags) |
| Arcade to the corridor: 3 arches (centre one wider), gallery openings over them | z 286.4..287.4; arches x 244.8–247.4 / 248.7–253.3 / 254.6–257.2 | plan (openings) + photo (Tudor arches, balustrade) |
| Hall west wall: 3 arches into the East Main Lounge | x 243.5..244.15; z 287.8–291.5 / 292.3–296.0 / 296.8–299.6 | plan |
| Hall east wall: 2 oak doorways and a glazed south-east bay | x 257.65..257.95 | plan (openings); oak leaves inferred |
| Entrance passage through the tower wall to the front door | x 248.5..253.4, z 300.0..301.45 | plan (vestibule) + inferred (keeps the exterior flight up to floor 1; see deviations) |
| Main corridor east of the hall, under the gallery; oak doors at both ends of the north wall | x 244.15..257.65, z 282.7..286.4 | plan; door leaves photo (seen through the side arches) |
| Imperial stair: stair room with three flights side by side | x 246.9..255.1, z 276.6..282.7 | plan |
| — G → landing −1.0: centre flight north; side flights south up to floor 1 | landing z 276.6..280.0 | plan (flight directions and widths); landing level inferred |
| — 1.0 → landing 3.4: centre flight north; side flights south to the gallery at 5.6 | landing z 276.6..279.4; gallery z 282.7..286.4 | plan (floor-2 stair core) + inferred levels |
| — north window over the landing, sloped plaster ceiling | z 276.35 | inferred |
| Main corridor west of the hall: 3 closed doors on the north side; a closed door at the west end to the west stair (not walk-in) | x 211..244.15, z 282.4/282.7..286.4, ceiling 4.2 | plan (walls, door positions); doors kept shut (inferred) |
| Colonnade between the corridor and both lounges: square openings on the column line | z 286.4..287.4, x 211.3..243.2 | plan |
| East Main Lounge with its south bay; a column row under the bay header | x 225.0..243.5, z 287.4..297 (bay x 226.5..243.5 to 301) | plan (walls, columns, openings) |
| Two arches between the lounges; fireplace between them | x 224.7..225.3; z 287.8–290.0 / 293.8–296.3 | plan (openings); fireplace inferred |
| West Main Lounge: fireplace on the west wall, 4 tall glazed doors to the terrace | x 201.8..225.0, z 287.4..296.7 | plan (walls, doors); fireplace position plan + photo (Workshop lounge photo) |
| Lounge furniture, lanterns, timber ceiling beams | — | inferred (Tudor style, matching the hall photo) |
| Lower lobby under the hall; a niche at the foot of the imperial stair | x 244.15..257.65, z 285..297, plus the niche x 246.9..255.1, z 282.7..285; floor −2.8 | plan (stair foot at G); lobby finishes, display case and benches inferred |
| Atlas Family Marketplace | x 204..245, z 265..297, floor −2.8 | photo (Tipton) + inferred (unchanged in this pass) |

### Deviations from the plan
- **Vestibule steps.** The plan has a vestibule at grade inside the front door, with steps up into the hall.
  The game keeps the exterior flight up to the 1.0 landing and a level passage through the tower wall, because
  the frontispiece and its colliders in `union.js` are built that way.
- **Closed doors.** The offices and the north rooms off the corridor and the west stair are not walk-in: their
  doors are drawn shut and solid.
- **Upper floors.** Floor 2 contributes only the gallery strip over the corridor (z 282.7..286.4) and the stair
  landings. The rest of floor 2 is solid mass.
- **Atlas and lower lobby.** These are kept from the earlier photo-based build. The plan was used only for the
  stair foot.

### Colliders (eager, dry kit) and carve boxes
- Interior solids cover x 201.2..259, z 265..307.2 (the porch steps run to 307.2). `union.js` drops its
  footprint solid over x 201.2..259, z 265..301.6, as before.
- New or moved masses:
  - the west stair, x 204..210.7, z 282.4..286.4;
  - the floors over the corridor, x 211..243.85, z 282.4..286.4, from 4.2;
  - the rooms beside the stair: x 243.85..246.9 and x 255.1..257.95, z 276.35..282.7.
- `CARVE` and `CARVE_LOW` were updated for the corridor, the lounge side and the stair room and niche.
  `PIT` and the terrain-flatten rectangle now reach z 274.6 for the stair room.

### Verification
- **Capsule walk** (G.physics moveCapsule, r 0.32, h 1.8, step-up). Route: lawn → steps → front door → passage
  → hall → west arch → East Main Lounge → divider arch → West Main Lounge → colonnade → corridor → main corridor
  under the gallery. Then the stair: floor 1 → landing 3.4 → side flight → gallery 5.6 and back; floor 1 → side
  flight → landing −1.0 → centre flight → niche (−2.8) → lower lobby → Atlas; and back up the east side flight
  to floor 1. Every leg passes. The gallery balustrades and the stair guards hold.
- **Photo comparison.** `docs/alt/shots/dorms-north/int-pmu-plan-hall-sbs.jpg` puts `pmu-great-hall-wikimedia.jpg`
  beside the game view from the same spot, looking north from the entrance. These match the photo: the three-bay
  arcade with the balustraded gallery above it, the imperial stair seen through the centre arch, flags either side
  of the model case, busts on plinths, three chandeliers, clerestory windows and a beamed ceiling.
  These differ: the photo has a coffered, painted ceiling and polished marble with star insets, where the game
  has a beamed ceiling and a checker floor; the doors in the photo stand open.
  Other views are in `int-pmu-plan-{hall,hall-west,hall-north-up,corridor,stair,gallery,east-lounge,west-lounge,
  colonnade,niche,atlas}.jpg`.
- **Stair north window.** The exterior model has its own sash at z 276.52..276.55, inside the wall. The glazing
  plane (`fc`) therefore sits at z 276.57, in front of that sash, so the window reads as daylight from the stair.
- **Stair soffits.** The undersides of the flights are ashlar, coursed along the slope. Flat plaster there read
  as a dark grey-green plane.
- **Perf** (Medium, headless, `interior-perf.mjs union`):
  - Interior: 38 draws, 45.4k tris, 8 lights, built lazily.
  - Approach: worst frame 41.5 ms, 0 frames over 50 ms, 0 new programs.
  - Inside: p95 33.5 ms.
  - Budget gate (`interior-budget.mjs`, STRICT): build slice 4.5 / 5.6 / 7.0 ms over 3 runs, 0 shadow draws. The plan
    is run at 4 ms a slice, with yields inside the hall, stair, corridor and lounge sections. There are 13 interior-specific
    textures. That breaks the limit of 6, but it is the baselined waiver from before this pass, so the count has
    not grown.
  - `saltline-check` with `interiors=eager` (day, night and walk): 0 console errors. `cpu-check` OK.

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
