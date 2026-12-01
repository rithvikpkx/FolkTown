# Purdue Armory (`armory`)
**Builder-Ready Interior Layout & Architectural Blueprint**

> **Coordinate Frame:** FolkTown campus world metres — origin `(0, 0)` = Bell Tower, `+x` = East, `+z` = South, `+y` = Up, `baseY = 0.0 m` (Third St / Freedom Square grade).  
> **Exterior Source of Truth:** `packages/saltline/src/campus/hotspots/armory.js` (OSM way/117147171, `X0 = -212.5`, `X1 = -161.5`, `XM = -187.0`, `ZN = -125.7`, `ZF = -52.0`, `ZS = -36.4`, `Y_RIDGE = 18.4`, `SL = 0.53`, `Y_FB = 9.0`).

---

## 1. Reference Image Inventory (`reference/hifi-v2/interiors/armory/`)

All assets verified `<= 1600 px` valid JPG/PNG:

| File | Resolution | Type | Key Architectural Details Extracted |
|---|---|---|---|
| `local-armory-drill-hall.jpg` | 1600×1064 | Local Purdue photo (`tour-Armory.jpg`) | **Hero Elevated Overview of Drill Hall:** Vast column-free brown-tan sealed concrete drill floor with painted yellow-gold center circle & court lines, 12-bay **white/light-grey painted steel gable roof trusses** with knee-braced side aisle columns, warm tan wood/acoustic roof deck, continuous side-aisle horizontal ribbon windows (`y = 2.3..3.9 m`), giant north semicircular multi-pane window (top left), white-painted brick perimeter walls, recessed double doors at east vestibule & north corners. |
| `interior-drill-hall-from-stage.jpg` | 1024×383 | Local Purdue panoramic interior (`reference/hifi/armory/`) | Wide 180° shot across the drill floor looking north & south-east: confirms **2nd-floor South Gallery/Balcony parapet** overlooking the drill hall (right side) hung with black-and-gold ROTC banners (`"PURDUE NAVAL ROTC"`), white modular ROTC office rooms tucked below the balcony, green-and-gold padded athletic wall along the west aisle (left), and glowing giant north semicircular window flooding the hall. |
| `interior-drill-hall-truss-panorama.jpg` | 1024×340 | Local Purdue panorama from under South Balcony | Shot standing **under the low-ceilinged South 2nd-floor Balcony** looking straight north down the entire 73.7 m drill hall! Shows square cream-painted concrete columns supporting the south balcony overhang (`height ~ 4.2 m`), white steel roof trusses spanning cleanly over the open hall, continuous bright **clerestory/louvred ridge skylight monitor** running down the center spine, and portable bleachers along the side aisles. |
| `interior-drill-hall-truss-crowd.jpg` | 1024×768 | Local Purdue drill hall truss detail | Clear close-up of the exposed riveted steel Pratt/Fink roof truss members, purlins, hanging black PA speaker clusters, and suspended industrial high-bay pendant fixtures. |
| `interior-drill-hall-truss-bw.jpg` | 1024×768 | Archival Purdue drill hall photo | Confirms historic layout of the north gable arch window, perimeter gallery, and unobstructed rectangular drill hall floor. |

---

## 2. Exact World `(x, z)` Footprint & Orientation

Read directly from `armory.js`:
- **Plan Center:** `C = (-187.0, -81.0)`
- **Exact Axis-Aligned Envelope (`51.0 m` E–W × `89.3 m` N–S):**
  - **West Wall (`X0`):** `x = -212.5`
  - **East Wall (`X1`):** `x = -161.5`
  - **Centerline Ridge (`XM`):** `x = -187.0`
  - **South Front Block (2-Storey Headhouse, facing Third St / Freedom Square):** `x ∈ [-212.5, -161.5]`, `z ∈ [-52.0, -36.4]` (`51.0 m × 15.6 m`, roof deck `Y_DECK = 8.4 m`, parapet `Y_FB = 9.0 m`).
  - **Main Drill Hall (12 Bays × `BW = 6.142 m`):** `x ∈ [-212.5, -161.5]`, `z ∈ [-125.7, -52.0]` (`51.0 m × 73.7 m`!).
    - Roof slope equation: `roofY(x) = 18.4 - 0.53 * |x + 187.0|` → eave height at aisle walls `x = -212.5 / -161.5` is **`y = 4.885 m`**, rising cleanly to **`y = 18.40 m` at the ridge (`x = -187.0`)**!
    - **Ridge Clerestory Monitor:** `x ∈ [-191.0, -183.0]` (`8.0 m` wide), `z ∈ [-122.5, -55.5]` (`67.0 m` long), `y = 16.10..18.60 m` (ridge cap `19.10 m`).
    - **Giant North Gable Semicircular Window (`armory.js` L129):** `z = -125.7`, centered at `x = -187.0`, `width = 10.0 m` (`WR = 5.0`), sill `WY0 = 6.8 m`, arch spring `WYS = 9.6 m`, crown **`y = 14.6 m`**!
  - **East Side Vestibule (`armory.js` L264):** Projects east from `X1 = -161.5` to `VX = -158.7` (`2.8 m` deep), `z ∈ [-100.0, -96.0]` (`4.0 m` wide), roof `3.6 m`.

---

## 3. Exterior Doorway Portals (Sidewalk → Interior)

All openings cut through the exact wall & door coordinates in `armory.js`:

| Portal ID | Facade / Location | Exact World Segment `(x0, z0) -> (x1, z1)` | Width | Sill `y0` → Head `y1` | Connects To |
|---|---|---|---|---|---|
| **`ARM-S1`** *(Hero South Front Block Arched Portal — `armory.js` L170)* | South wall `z = -36.4`, centered on Freedom Square axis (`XM = -187.0`) | `(-188.40, -36.40) -> (-185.60, -36.40)` | `2.80 m` | `0.30 m -> 3.60 m` *(round stone arch crown `4.00 m`)* | **South Entry Vestibule → Main Lobby & Drill Hall** |
| **`ARM-E1`** *(East Drill-Hall Side Vestibule — `armory.js` L268)* | East vestibule outer face `x = -158.7` (leads through `x = -161.5` into bay 4–5 of drill floor) | `(-158.70, -99.40) -> (-158.70, -96.60)` *(widened slightly from 1.5 m exterior trim to clean `2.8 m` double-door gameplay portal!)* | `2.80 m` | `0.05 m -> 2.85 m` | **East Vestibule → East Side Aisle of Drill Hall** |
| **`ARM-W1`** *(West Drill-Hall Flanking Exit — symmetric to East)* | West aisle wall `x = -212.5` (Bay 5, matching west exit doors visible in `local-armory-drill-hall.jpg`) | `(-212.50, -99.40) -> (-212.50, -96.60)` | `2.80 m` | `0.05 m -> 2.85 m` | **West Side Aisle of Drill Hall** |
| **`ARM-N1`** *(North Gable Double Service Portal)* | North wall `z = -125.7` directly beneath the great semicircular window (`XM = -187.0`) | `(-188.80, -125.70) -> (-185.20, -125.70)` | `3.60 m` | `0.05 m -> 3.25 m` | **North End of Drill Floor** |

---

## 4. Vertical Levels, Perimeter Gallery & Stairs

| Level / Zone | Walkable Floor `y` | Clear Ceiling `y` | Notes |
|---|---|---|---|
| **Drill Hall Floor & Front-Block 1st Floor** | `+0.30 m` *(matches 2 stone front steps at `ARM-S1`: `0.0 → 0.15 → 0.30 m`; gently ramped `0.05 → 0.30 m` inside East/West/North vestibules)* | **`+4.25 m`** *(under Front Block & South Gallery)* / **`+4.8..18.0 m`** *(soaring Drill Hall gable & clerestory monitor!)* | Massive continuous `50.4 m × 73.1 m` flat drill floor (`3,684 m²`!) — ideal open arena with modular cover! |
| **2nd Floor — South Front Block & Overlook Gallery/Balcony** | **`+4.50 m`** *(aligns with exterior limestone sill course `y = 4.25..4.50 m` in `armory.js` L191!)* | `+8.20 m` *(under `Y_DECK = 8.4 m`)* | Full-width 2nd floor (`x ∈ [-212.2, -161.8]`, `z ∈ [-54.5, -36.7]`) projecting **`2.5 m` north into the drill hall (`z = -54.5`)** as an open balcony overlooking the entire drill floor (`interior-drill-hall-truss-panorama.jpg`)! |

### Staircases (Connecting Drill Floor `y = +0.30 m` ↔ 2nd-Floor Gallery `y = +4.50 m`)
Two symmetrical wide staircases tucked inside the East and West ends of the Front Block (`z ∈ [-51.5, -41.5]`):
1. **West Headhouse Stair:** Starts at `(-207.5, -51.5, y=0.30)` rising south to mid-landing `(-207.5, -45.5, y=2.40)`, switching back north to 2nd-floor balcony at `(-204.0, -51.5, y=4.50)` (`width = 2.4 m`).
2. **East Headhouse Stair:** Mirror image at `(-166.5, -51.5, y=0.30)` → mid-landing `(-166.5, -45.5, y=2.40)` → 2nd-floor balcony at `(-170.0, -51.5, y=4.50)` (`width = 2.4 m`).
3. **Optional Drill-Hall Side Bleacher Steps:** Portable 6-tier steel bleachers tucked into the East & West side aisles (`z ∈ [-90.0, -64.0]`, rising `y = 0.30 → 2.40 m`, `interior-drill-hall-truss-panorama.jpg`).

---

## 5. Interior Rooms, Structural Truss Grid, Hero Props & Lighting Palette

### Interior Zone Partitions
- **South Entry Vestibule & ROTC Hallway (`x ∈ [-212.0, -162.0]`, `z ∈ [-52.0, -36.7]`, `y = 0.30 m`):**
  - Central Monumental Lobby (`x ∈ [-194.0, -180.0]`, `z ∈ [-52.0, -36.7]`): Directly inside `ARM-S1`, lined with Purdue Military / ROTC honor plaques, display cases, and **3 wide open portal archways** (`z = -52.0`, `x ∈ [-193, -189], [-188.5, -185.5], [-185, -181]`) leading straight under the South Balcony into the vast Drill Hall!
  - Flanking Ground-Floor ROTC Offices & Rifle/Storage Rooms (`x ∈ [-212.0, -194.5]` west & `x ∈ [-179.5, -162.0]` east): Accessible via doors along the central east–west corridor (`z ∈ [-45.5, -42.5]`) and directly to the drill floor.
- **South 2nd-Floor Balcony / Gallery (`x ∈ [-212.0, -162.0]`, `z ∈ [-54.5, -49.5]`, `y = 4.50 m`):**
  - Wide `5.0 m` deep elevated overlook running the full `50 m` width of the hall (`z = -54.5` railing at `y = 5.60 m`), giving commanding sightlines across the entire drill floor and right up to the giant north semicircular window!
  - 2nd-floor ROTC classrooms & briefing rooms behind (`z ∈ [-49.5, -36.7]`) with tall round-arched windows facing Third St.
- **Main Drill Hall (`x ∈ [-212.2, -161.8]`, `z ∈ [-125.4, -52.0]`, `y = 0.30 m`):**
  - **Central Clear-Span Nave (`x ∈ [-204.0, -170.0]`, `34.0 m` wide × `73.4 m` long):** Completely column-free! Sealed warm-brown concrete floor painted with crisp yellow-gold perimeter track lines, court rectangles, and a signature **gold center circle** at `(-187.0, -88.5)` (`r = 4.2 m`, `local-armory-drill-hall.jpg`).
  - **West & East Side Aisles (`x ∈ [-212.2, -204.0]` & `x ∈ [-170.0, -161.8]`):** `8.2 m` wide sheltered side bays under the sloped aisle roofs (`y = 4.88 → 9.38 m`), rhythmically lit by the 12-bay horizontal ribbon windows (`y = 2.3..3.9 m`), lined with white-painted brick lower walls, green-and-gold athletic wall pads on the west wall (`interior-drill-hall-from-stage.jpg`), and low modular white ROTC storage/office enclosures tucked at the SE/NE corners.

### Structural Column & Steel Truss Grid (Signature Feature!)
- **11 Full-Span White Steel Gable Roof Trusses** spaced at exact `BW = 6.142 m` intervals (`z = -119.56, -113.42, -107.28, -101.13, -94.99, -88.85, -82.71, -76.57, -70.42, -64.28, -58.14`):
  - **Top chord:** Follows exterior slope `roofY(x) - 0.35 m` from eaves `(-212.2, 4.65)` & `(-161.8, 4.65)` up to ridge `(-187.0, 18.05)`!
  - **Knee-braced aisle columns & haunches:** Sloping steel lattice knee braces drop from `(XM ± 17.0, 9.0 m)` down to side aisle steel pilasters at `(X0 + 0.3, 4.4 m)` and `(X1 - 0.3, 4.4 m)` — **NO columns on the main drill floor**, keeping the entire `50.4 m` width completely open (`local-armory-drill-hall.jpg`)!
  - **Central Nave Horizontal Bottom Chord / Arched Tie:** Spans `x = -204.0 → -170.0` at `y = 10.6 m` (with Pratt web diagonals & verticals connecting up to the sloped top chords at `y = 10.6..18.0 m` and framing the bright `8.0 m` wide ridge monitor skylight `x ∈ [-191.0, -183.0]`)!
- **South Balcony Support Columns:** 8 square cream concrete columns (`0.45 m × 0.45 m`, `#ddd7ca`, `y = 0.30..4.50 m`) along `z = -54.2` at `x = -208, -202, -196, -190, -184, -178, -172, -166` (`interior-drill-hall-truss-panorama.jpg`).

### Custom Hero Pieces & `interior-kit.js` Primitives
- **Hero 1 — 11-Bay Riveted White Steel Truss Ceiling + Clerestory Ridge Monitor:** Light-grey/white painted structural steel (`#d8dad9`, metalness `0.35`, roughness `0.55`) with longitudinal steel purlins (`spacing 2.2 m`), warm tan wood-plank roof underside (`#b9a88c`), and bright translucent glowing clerestory panels along the ridge monitor (`z = -122.5..-55.5, y = 16.1..18.6 m`).
- **Hero 2 — Giant North Gable Semicircular Window (`armory.js` L129):** Directly open from exterior into interior (`z = -125.7, x ∈ [-192.0, -182.0], y = 6.8..14.6 m`), casting a huge bright daylight shaft across the north half of the drill floor!
- **Hero 3 — Painted Drill-Floor Court & Track Markings:** Custom procedural concrete floor texture (`#8b7252` warm sealed brown-ochre concrete, roughness `0.58`) with yellow-gold center bullseye circle (`#e0b83a`), lane lines, and perimeter running track!
- **Hero 4 — ROTC Banners, Foldable Bleachers & Modular Event/Expo Cover:** Black-and-gold hanging ROTC banners (`"PURDUE ARMY / NAVAL / AIR FORCE ROTC"`) along the south balcony fascia (`z = -54.55, y = 4.6..5.7 m`); steel side-aisle bleachers; optional modular Purdue Career Fair / Military Drill cover booths, draped tables, and equipment crates providing natural FPS cover across the open drill floor!
- **`interior-kit.js` Props:** `bleacherSection`, `foldingTable`, `displayBooth`, `equipmentCrate`, `officeDesk`, `pottedFlag`, `bench`.

### Material & Lighting Palette
- **Drill Floor:** Warm sealed tan-brown troweled concrete (`#8a7050`, roughness `0.55`, subtle specular sheen from `local-armory-drill-hall.jpg`).
- **Perimeter Walls:** White-painted brick (`#e2dfd7`, roughness `0.88`), dark green & gold athletic padding strip (`#235232` / `#d6ae36`, `y = 0.30..2.10 m`) along west aisle wall.
- **Ceiling & Trusses:** Light cool-grey painted steel trusses (`#d3d6d8`), warm buff-tan roof sheathing (`#b8a68a`).
- **Lighting Placements:**
  - **North Arch Window Daylight Shaft:** Strong cool-white directional/spot fill at `(-187.0, 11.5, -123.5)` aimed south-down (`#e6f2ff`, intensity `3.0`, range `42 m`).
  - **Clerestory Ridge Skylight Glow:** 5 bright daylight area/point lights along `x = -187.0, y = 16.8 m` at `z = -114, -100, -86, -72, -58` (`#f2f7ff`, intensity `2.2`, range `30 m`).
  - **Industrial High-Bay Pendant Lamps:** Twin rows of warm-white industrial dome pendants hanging from the trusses at `x = -197.0` and `x = -177.0`, `y = 10.4 m`, every `12.3 m` (`#ffe8c4`, intensity `1.5`, range `20 m`).
  - **South Balcony & Lobby:** Warm fluorescent/LED linear fixtures under the south overhang (`y = 4.0 m`, `#fff3df`, intensity `1.1`, range `10 m`).
