# Stewart Center & Hicks Undergraduate Library (`stewart-hicks`)
**Builder-Ready Interior Layout & Architectural Blueprint**

> **Coordinate Frame:** FolkTown campus world metres — origin `(0, 0)` = Bell Tower, `+x` = East, `+z` = South, `+y` = Up, `baseY = 0.0 m` (Memorial Mall / State St grade).  
> **Exterior Source of Truth:** `packages/saltline/src/campus/hotspots/stewart.js` + `packages/saltline/src/campus/hotspots/hicks.js`.

---

## 1. Reference Image Inventory (`reference/hifi-v2/interiors/stewart-hicks/`)

All assets verified `<= 1600 px` valid JPG/PNG:

| File | Resolution | Type | Key Architectural Details Extracted |
|---|---|---|---|
| `plan-stewart-1st.jpg` | 1024×683 | Official Purdue Stewart Center 1st-Floor Map | North is UP, West Memorial Mall is LEFT, South/Hicks is BOTTOM, East/PMU is RIGHT. Shows **West Lobby**, **Loeb Playhouse** (NW), **Fowler Hall** (SW), **HSSE Library** with circular central rotunda (center), **Ringel Gallery**, **South Grand Corridor** (Admissions, Purdue Team Store, Welcome Center), and **NE Wings** (Theatre, Registrar, Bursar). |
| `plan-stewart-ground.jpg` | 1024×683 | Official Purdue Stewart Center Ground-Floor Map | Shows Ground-level (`y = -3.8 m`) corridors, **underground concourse tunnel south into Hicks Undergraduate Library** and **east into PMU Atlas Family Marketplace**, testing center, and service core. |
| `plan-stewart-2nd.jpg` | 1024×683 | Official Purdue Stewart Center 2nd-Floor Map | Shows Loeb Playhouse balcony, 2nd-floor meeting rooms (202–218), and HSSE upper stacks. |
| `plan-hicks-ground.png` | 1600×864 | Official Purdue Hicks Ground-Floor CAD Plan | North is UP (toward Stewart Center), South is DOWN (glazed lightwell wall `z = 326.6`). Shows **twin symmetrical grand staircases** descending directly beneath the surface brick pavilion (`x ∈ [106.6, 132.2]`) flanking twin elevators `E`, **north underground tunnel to Stewart Center**, massive open reading court **`G950`** with regular column grid, west study carrels `G912..G923`, and east group rooms `G959..G980D`. |
| `plan-hicks-basement.png` | 1600×864 | Official Purdue Hicks Basement CAD Plan | Shows sub-basement stacks & emergency exits (`B841..B855`) below `G950`. |
| `local-stewart-west-lobby-mural.jpg` | 640×480 | Local Purdue photo (`tour-STEW.jpg`) | **Hero Stewart West Lobby:** Giant colorful Eugene Savage mural (*"The Spirit of the Land-Grant College"*) spanning the upper east wall above cream travertine marble paneling with metallic `"STEWART CENTER"` lettering, cream terrazzo floor with burgundy diamond accents, deep coffered illuminated skylight bays + square recessed downlights, brushed-steel glass doors to Loeb Playhouse & HSSE Library. |
| `stewart-interior-workshop-20.jpg` | 1600×1000 | Purdue Operations Stewart Corridor photo | **South Grand Corridor & Klipsch Crossroads:** Cream terrazzo floor with terracotta-red and sage-green geometric border inlays, travertine marble piers with burgundy marble bases, Purdue Team Store storefront, warm wood-floored student lounge alcove. |
| `stewart-interior-workshop-21.jpg` | 1600×1000 | Purdue Operations **Welcome Center (East Foyer)** | Room 102 at SE corner near PMU foyer: giant mounted "World's Largest Drum" bass drum head display, Boilermaker Special model, black-and-gold geometric carpet, warm wood trim. |
| `local-hicks-reading-room.jpg` | 1000×667 | Local Purdue photo (`tour-HIKS.jpg`) | **Hero Hicks Underground Reading Court (`G950`):** Exposed raw concrete columns paired with distinctive **angled warm-oak decorative V-fins**, acoustic tile ceiling with rhythmic linear LED troffers, exposed red-brick piers & tall daylight windows looking out into the sunken south lightwell, high-backed patterned study booths with mustard-gold leather armchairs, wood-plank main walkway + dark textured carpet. |

---

## 2. Exact World `(x, z)` Footprints & Coupling Geometry

Read directly from `stewart.js` & `hicks.js`:

### A. Stewart Center (`stewart.js`)
- **Bounding Box:** `x ∈ [47.6, 182.1]` (`134.5 m` E–W), `z ∈ [198.8, 291.1]` (`92.3 m` N–S)
- **West Lobby (`LOBBY`):** `x ∈ [50.9, 66.0]` (widening to `x = 79.0` south of `z = 268.0`), `z ∈ [234.4, 289.7]`, roof height `8.3–9.0 m`. West front sits on a 5-tread exterior stair landing at **`y = +0.95 m`** (`z ∈ [238.6, 261.1]`, stairs `x = 48.5..51.0`).
- **Loeb Playhouse (`TOWER` + NW block):** `x ∈ [47.6, 107.4]`, `z ∈ [198.8, 234.4]`, stage fly tower `x ∈ [83.0, 97.4]` (`h = 22.2 m`).
- **Central HSSE Library & Upper Mass (`U`):** `x ∈ [66.0, 134.9]`, `z ∈ [226.6, 268.0]`, eave `12.6 m` (raised auditorium box `x ∈ [99, 128], z ∈ [260.6, 268]`).
- **South Front Bar (Fowler Hall, Admissions, Team Store, Welcome Center):** `x ∈ [51.1, 182.0]`, `z ∈ [268.0, 291.1]`.
- **NE Wings (`NE`):** `x ∈ [134.8, 173.3]`, `z ∈ [209.7, 258.4]`.

### B. Hicks Undergraduate Library (`hicks.js`)
> Interior superseded by §6 (re-layout from the official plans, December 2026).
- **Surface Entrance Pavilion (`PAV`):** `x ∈ [106.6, 132.2]` (`25.6 m` E–W), `z ∈ [299.5, 312.8]` (`13.3 m` N–S), roof `H = 4.65 m`, wrapped by sloped brick corner ramps (`RD = 2.8 m`), recessed 6-leaf glass storefront on south face `z = 312.2` (`x ∈ [115.7, 122.9]`).
- **Subterranean Library Footprint (`y = -4.20 m`):** Extends far beyond the surface pavilion under the lawn (`LAWNS`), directly aligning with the sunken lightwell!
  - **Underground Main Hall (`G950` + study wings):** `x ∈ [72.0, 146.0]` (`74.0 m` E–W), `z ∈ [296.0, 326.6]` (`30.6 m` N–S).
- **Sunken South Lightwell (`WELL`, already cut in `hicks.js` L16 & `groundHoles`!):**
  - `x ∈ [73.0, 143.0]` (`70.0 m` long!), `z ∈ [326.6, 330.0]` (`3.4 m` wide), **lightwell floor `y = -4.20 m`** — its north brick wall (`z = 326.6`) has full-length glazing (`y = -3.60..-0.80 m`) directly lighting Hicks's main underground reading room `G950`!

---

## 3. Exterior Doorway Portals (Sidewalk → Interior)

| Portal ID | Building & Wall | Exact World Segment `(x0, z0) -> (x1, z1)` | Width | Sill `y0` → Head `y1` | Connects To |
|---|---|---|---|---|---|
| **`STEW-W1`** *(West Lobby North Portal — `PORTALS[0]`)* | Stewart West Lobby `x = 50.9` (`stewart.js` L137) | `(50.90, 242.10) -> (50.90, 245.70)` | `3.60 m` | `0.95 m -> 3.95 m` *(transom to `6.8 m`)* | West Lobby (north end, straight to Loeb Playhouse) |
| **`STEW-W2`** *(West Lobby Center Portal — `PORTALS[1]`)* | Stewart West Lobby `x = 50.9` | `(50.90, 248.80) -> (50.90, 252.40)` | `3.60 m` | `0.95 m -> 3.95 m` | West Lobby Center (directly facing Eugene Savage mural!) |
| **`STEW-W3`** *(West Lobby South Portal — `PORTALS[2]`)* | Stewart West Lobby `x = 50.9` | `(50.90, 255.50) -> (50.90, 259.10)` | `3.60 m` | `0.95 m -> 3.95 m` | West Lobby (south end, straight to Fowler Hall & South Corridor) |
| **`STEW-S1`** *(South West Entry — near Fowler/Admissions)* | Stewart South Wall `z = 291.1` (`x ∈ [79.0, 93.2]` bay) | `(84.20, 291.10) -> (87.80, 291.10)` | `3.60 m` | `0.00 m -> 3.10 m` | South Entry Foyer (steps up to `+0.95 m` 1st floor / down to Ground) |
| **`STEW-S2`** *(South East Entry — near Team Store/Welcome Center)* | Stewart South Wall `z = 290.9` (`x ∈ [146.6, 162.0]` bay) | `(152.30, 290.90) -> (155.90, 290.90)` | `3.60 m` | `0.00 m -> 3.10 m` | East South Foyer → Welcome Center & East Corridor |
| **`STEW-E1`** *(East PMU Foyer Entry)* | Stewart East Wall `x = 182.0` (`z ∈ [260.8, 287.3]`) | `(182.00, 270.00) -> (182.00, 274.00)` | `4.00 m` | `0.00 m -> 3.20 m` | East PMU Foyer (faces PMU West Drive & Welcome Center) |
| **`HIKS-S1`** *(Hicks Surface Pavilion Main Storefront — `hicks.js` L93)* | Hicks Pavilion South Wall `z = 312.2` (recessed 6-leaf glass doors) | `(116.50, 312.20) -> (122.10, 312.20)` | `5.60 m` *(or center 2 pairs `3.8 m`)* | `0.02 m -> 2.82 m` | Hicks Surface Entry Pavilion → Grand Stairs Down to `y = -4.20 m` |
| **`HIKS-W1` / `HIKS-E1`** *(Pavilion Side Doors — `hicks.js` L72, L74)* | West `x = 106.6` & East `x = 132.2` | `(106.60, 305.70) -> (106.60, 307.70)` & `(132.20, 305.30) -> (132.20, 307.30)` | `2.00 m` | `0.02 m -> 2.52 m` | Secondary flanking entries into Hicks Pavilion |

---

## 4. Vertical Levels, Slab Cutouts, Stairs & Underground Concourse

| Building & Level | Walkable Floor `y` | Clear Ceiling `y` | Notes |
|---|---|---|---|
| **Stewart 1st Floor (Main Showcase Level)** | `+0.95 m` *(matches West Lobby landing!)* | `+7.40 m` *(West Lobby)* / `+3.60 m` *(South Corridor)* / `+11.5 m` *(Loeb Playhouse)* | Directly accessible from Memorial Mall via the broad 5-tread west steps (`x = 48.5..51.0`). |
| **Stewart Ground Floor / Tunnel Level** | `-3.20 m` *(stepping down to `-4.20 m` at Hicks link)* | `+0.20 m` | Subterranean concourse connecting **Hicks (`G950`) ↔ Stewart Ground ↔ PMU Atlas Marketplace**! |
| **Hicks Surface Pavilion (Entry Level)** | `+0.05 m` | `+4.35 m` | Glass-wrapped entry pavilion with central balcony overlooking the descending twin grand stairs. |
| **Hicks Underground Ground Floor (`G950`)** | **`-4.20 m`** *(matches `WELL.y = -4.2` in `hicks.js`!)* | **`-0.50 m`** *(3.70 m clear ceiling; double-height `y = +4.35 m` over stair well)* | Full subterranean reading court illuminated by the 70 m south lightwell (`z = 326.6`)! |

### Hicks Pavilion-to-Underground Slab Cutout & Grand Stairs
> Superseded by §6: two stair wells `x 110.62..117.28` / `121.94..128.6`, `z 300.86..305.28`, each a two-flight stair with a landing.
- **Hicks Atrium / Stairwell Cutout at `y = 0.05 m`:** `[(112.0, 301.5), (126.8, 301.5), (126.8, 309.5), (112.0, 309.5)]` (`14.8 m × 8.0 m` open void directly inside the brick pavilion!).
- **Twin Symmetrical Grand Stairs Down (from `plan-hicks-ground.png`):**
  - **West Grand Flight:** Starts from north-west pavilion landing `(112.5, 305.5, y=0.05)` descending east/south to `(117.5, 305.5, y=-2.10)` then pivoting or continuing straight down from `(111.0, 305.5, y=0.05)` → `(118.2, 305.5, y=-4.20)` (`run = 7.2 m`, `drop = 4.25 m`, `width = 2.8 m`).
  - **East Grand Flight:** Mirror image from `(127.8, 305.5, y=0.05)` descending west to `(120.6, 305.5, y=-4.20)` (`run = 7.2 m`, `drop = 4.25 m`, `width = 2.8 m`), landing directly between the twin elevators (`E`) at `x = 116.5` and `x = 122.3`, `z = 310.0`, opening straight south into the huge **`G950` Reading Court**!
- **Underground Concourse Tunnel — Hicks ↔ Stewart Center (Critical FPS Flank Route!):**
  - Runs north from Hicks `G950` NW gallery at `(107.0, 297.0, y=-4.20)` sloping gently up at `1:12` (`12 m` run) under the south lawn (`z = 297.0 → 285.0`) into Stewart Center Ground Floor at `(107.0, 285.0, y=-3.20)` (`width = 4.2 m`, `clear height = 2.9 m`), where internal stairs at `(86.0, 282.0)` and `(154.0, 282.0)` rise to Stewart 1st Floor (`y = +0.95 m`)!
- **Underground Concourse Tunnel — Stewart Center ↔ PMU:**
  - Runs east from Stewart Ground East Foyer `(182.0, 268.0, y=-3.20)` straight across under the drive (`19.2 m`) into PMU Ground Floor Atlas Family Marketplace `(201.2, 268.0, y=-2.80)` (`width = 4.0 m`, `clear height = 2.9 m`)!

---

## 5. Interior Rooms, Column Grid, Hero Props & Lighting Palette

### Stewart Center 1st Floor (`y = +0.95 m`)
- **Hero West Lobby (`x ∈ [50.9, 66.0]`, `z ∈ [234.4, 272.0]`):** Double-height travertine & terrazzo grand hall (`ceiling y = 7.40 m`); full-width **Eugene Savage Mural** (`21 m × 3.8 m`) mounted high on east wall `x = 66.0` (`z ∈ [240.0, 261.0]`, `y = 3.5..7.3 m`) above travertine marble wall with `"STEWART CENTER"` brushed-aluminum lettering (`local-stewart-west-lobby-mural.jpg`).
- **Loeb Playhouse Foyer & Auditorium (`x ∈ [48.5, 106.5]`, `z ∈ [199.5, 234.0]`):** Double glazed steel doors on north edge of West Lobby (`z = 234.4, x ∈ [54.0, 62.0]`) opening into sloped auditorium (`z = 200..233`) facing east stage/proscenium at `x = 83.0` (fly tower `x ∈ [83.0, 97.4]`).
- **HSSE Library & Central Rotunda (`x ∈ [66.5, 134.5]`, `z ∈ [234.5, 267.5]`):** Double glass doors at `(66.0, 259.5)`; iconic circular central circulation rotunda (`center (100.5, 251.0)`, `radius = 6.2 m`) surrounded by reading tables and bookstacks.
- **South Grand Corridor (`x ∈ [52.0, 181.5]`, `z ∈ [268.5, 274.5]`):** Long, dramatic FPS sightline (`129 m`!) with patterned cream/terracotta/sage terrazzo floor (`stewart-interior-workshop-20.jpg`), travertine columns, Klipsch Student Success Crossroads lounge alcove (`x ∈ [95, 118]`), Purdue Team Store glass frontage (`x ∈ [132, 146]`), and **Welcome Center** (`x ∈ [162, 181.5], z ∈ [274.5, 287.0]`) with the mounted "World's Largest Drum" display (`stewart-interior-workshop-21.jpg`).
- **Fowler Hall (`x ∈ [52.0, 78.5]`, `z ∈ [275.0, 289.0]`):** 388-seat single-level lecture theater at SW corner.

### Hicks Undergraduate Library Underground (`y = -4.20 m`)
> Superseded by §6 (rooms, column grid and furniture now follow the plans).
- **Hero Reading Court `G950` (`x ∈ [82.0, 136.0]`, `z ∈ [308.0, 326.4]`):** Wide-open underground collaborative study hall with 70 m glazed curtain wall along south lightwell (`z = 326.4`, red-brick exterior piers visible right outside!).
- **West Quiet Stacks & Carrels (`x ∈ [72.5, 82.0]`, `z ∈ [302.0, 326.4]`):** Rows of individual study carrels (`G912..G923`) + compact undergraduate reference bookstacks (`height 2.15 m`).
- **East Tech & Group Study Rooms (`x ∈ [136.0, 145.5]`, `z ∈ [300.0, 322.0]`):** Glazed study rooms `G959`, `G965`, `G980C`, `G980D`.

### Structural Column Grid
- **Stewart South Corridor & West Lobby Piers:** Travertine-clad rectangular piers (`0.75 m × 0.75 m`, `#ddd4c0` with dark burgundy marble plinth `#5a262a`) spaced every `7.2 m` along `z = 268.5` and `z = 274.5`.
- **Hicks `G950` Structural Concrete Columns + Angled Wood Accent Fins (`local-hicks-reading-room.jpg`):**
  - Regular `7.6 m × 7.6 m` grid of `0.60 m × 0.60 m` raw grey concrete columns (`#95938d`) across `x = 80.0, 87.6, 95.2, 102.8, 110.4, 118.0, 125.6, 133.2, 140.8` at `z = 310.5, 318.1, 325.6`.
  - Paired on every column bay with **angled warm-oak decorative leaning timber fins** (`width 0.35 m`, tilting `~7°` from floor to ceiling, `#b89c74` — signature visual detail from `local-hicks-reading-room.jpg`!).

### Custom Hero Pieces & `interior-kit.js` Primitives
- **Hero 1 — Stewart West Lobby Eugene Savage Mural + Coffered Skylight Ceiling:** Textured high-contrast mural quad (`21 m × 3.8 m`) at `x = 65.95, z ∈ [240.0, 261.0], y = 3.5..7.3 m`, paired with 3 deep recessed backlit ceiling coffers (`y = 7.4..8.2 m`) and 3D `"STEWART CENTER"` wall sign.
- **Hero 2 — Stewart Welcome Center "World's Largest Drum" Display:** `2.6 m` diameter cream drumhead disc mounted in oak frame on east/north wall (`stewart-interior-workshop-21.jpg`).
- **Hero 3 — Hicks Angled Oak Column Fins + High-Backed Booth Pods + Sunken Lightwell Daylight Wall:** Pairs of mustard-gold leather armchairs (`#b58c38`) & round laminate tables nestled between tall fabric-upholstered divider walls (`height 1.55 m`), plus clear glass curtain wall looking directly out onto the existing `hicks.js` sunken brick lightwell (`WELL`)!
- **`interior-kit.js` Props:** `studyBooth`, `studyTable`, `loungeChair`, `bookstack`, `computerDesk`, `infoDesk`, `pottedPlant`, `bench`, `trashBin`.

### Material & Lighting Palette
- **Stewart:** Polished cream terrazzo with terracotta `#b35c44` & sage `#5d7061` border strips (roughness `0.35`), cream travertine wall panels (`#dfd6c4`, roughness `0.55`), burgundy marble base (`#58282b`), white acoustic drop ceiling (`#ecebe6`).
- **Hicks:** Warm oak plank main concourse (`#9b8262`, roughness `0.65`), dark brown/charcoal textured carpet (`#4a443f`, roughness `0.95`), raw concrete columns (`#93918b`), warm exposed brick piers along lightwell (`#6e3d31`), acoustic tile grid ceiling (`#dfddd6`).
- **Lighting Placements:**
  - **Stewart West Lobby:** 3 bright warm-white ceiling skylight coffers at `(58.5, 7.8, 243.5)`, `(58.5, 7.8, 250.6)`, `(58.5, 7.8, 257.7)` (`#fff5e4`, intensity `2.2`, range `16 m`) + mural grazing wash lights.
  - **Stewart South Corridor:** Continuous recessed linear LED strips every `8 m` along `z = 271.5, y = 4.4 m` (`#fff8ee`, intensity `1.2`, range `10 m`).
  - **Hicks `G950`:** Strong cool sky-daylight bounce along south lightwell glass (`z = 325.5, y = -1.5 m`, `#dcebff`, intensity `2.0`, range `16 m` every `10 m`) blended with crisp neutral-white overhead linear fluorescent/LED troffers (`#f7f8fa`, `y = -0.6 m`, intensity `1.1`, range `9 m`).

---

## 6. Hicks H8 re-layout from the official floor plans (December 2026, supersedes the Hicks parts of §2, §4, §5)

The walk-in spaces of `hicks.js` (entrance pavilion floor 1, the twin stairs, ground floor G) are now laid out from Purdue's
own floor plans of the building (floors B, G and 1; internal reference, not in the repo, occupant names not used). The
hero features stay: the reading court, the booth pods, the V-fin columns and the curtain wall onto the sunken garden.

**Frames.** Kit `y 0` = the G floor = world `B − 4.2`; lobby floor `LOB 4.25` (world `B + 0.05`); G ceiling `3.7`, roof
slab underside `3.9`; lobby ceiling `8.55`. Plan registration (world = a + s · plan px, both plans north-up): floor 1
`x 51.65 + 0.0104 px`, `z 344.43 + 0.0104 py`; G `x 39.84 + 0.018 px`, `z 344.47 + 0.018 py`. Structural grid 7.92 m:
`x 76.1 + 7.92 i`, `z 300.3 + 7.92 j`. The stair hall is symmetric about `x 119.61` (`MX(x) = 239.22 − x`).

Tags: **[plan]** read off the plans, **[photo]** from the reference photos, **[inferred]** neither shows it.

| Element | World x / z (m), kit y | Tag |
|---|---|---|
| G slab, perimeter walls (N `z 300.2`, W `x 76`, E `x 140`, court N wall `z 308.1`) | `x 76..140 × z 300.05..331.4` | plan |
| Curtain wall + brick piers (11, 0.4 / 0.8 m) | `z 330.7..331.3`, `x 102.3..128.8` | photo (spacing) / survey (line) |
| Stair hall (glass door row to the court, W / E / N walls) | `x 110.53..128.69 × z 305.28..308.1`; doors `x 116.2..118.9`, `120.3..123.0` | plan |
| Twin stairs: flight 1 hall → landing, flight 2 landing → lobby (16 + 16 risers of 0.133 m, tread 0.276) | W flight 1 `x 117.28→112.86`, `z 303.29..305.14`; flight 2 `x 112.86→117.28`, `z 300.86..302.85`; landing `x 110.62..112.86`, y 2.125; E mirrored | plan |
| Stair spine + balustrade (sloped solid walls) | `z 302.85..303.29`, `z 305.14..305.28` | plan |
| Parapets between landings and lightwells (to lobby rail height) | `x 110.44..110.62`, `x 128.6..128.78` | plan |
| Lightwells (gravel bed, concrete walls up to the lobby floor) | `x 106.95..110.44` / `128.78..131.28`, `z 300.35..305.45` | inferred (photo windows) |
| Service / elevator shafts with steel doors on both levels | `x 112.94..115.84` / `123.38..126.28`, `z 307.88..311.71` | plan |
| North stacks bay (single runs on the walls, 3 back-to-back pairs, h 2.1) | `x 76.2..91.4 × z 304.5..307.3` | plan |
| North group-study rooms (4, glass fronts, tables, whiteboards) | `x 76..91.6 × z 300.35..303.3` | inferred |
| East group-study rooms (2) | `x 131.5..139.85 × z 312..316.1` | plan |
| Columns with oak V-fins (grid rows `z 316.1`, `324.0`; one at `84, 308.2`; plain column `131.5, 316.1`) | `x 84 … 131.5` | plan (grid) / photo (fins) |
| Study tables (computer desks on the front row) | `x 79.0, 87.95` (6 rows `z 310.9..329.0`), `x 95.85` (2) | plan |
| Booth pods (6 × 4.6 m, 1 × 3.6 m) | between the column rows, along the curtain wall | photo |
| Angled study counters (3, one with screens) | `(120.0, 318.9)` 40.7°, `(126.8, 317.2)` 50.6°, `(136.2, 321.8)` −32° | plan |
| Restroom block (closed doors) | `x 91.5..100.3 × z 329.2..331.1` | plan |
| Closed office / restroom / lobby room doors (visual leaves only) | court N wall, stair hall, lobby rooms | plan |
| Lobby slab with holes over the two stair wells and the two lightwells; glass rails | `x 106.65..132.15 × z 299.55..312.75`, y 4.25 | plan |
| Vestibule glass screen with double door; side vestibules round the lightwells; E vestibule to the E door | screen `z 309.0`, `x 115.7..123.2`; side screens `x 110.53` / `128.78` | plan |
| Closed lobby rooms (walls only) | `z 307.9`, `x 107.22..112.94` / `126.28..131.58` | plan |
| Lights: 8 point lights (3 curtain wall, 4 court, 1 stair hall) + light pools | as `contentPlan` | inferred |

**Walk (capsule r 0.32, h 1.8, flat terrain):** storefront → vestibule → glass door → lobby corridor → alcove → W flight 2
→ landing → flight 1 → stair hall → door row → court → round the counters → curtain wall → west to the stacks and a north
group room → east group room → hall door → E stair up → lobby → E vestibule → E door: all reached. Blocked as intended:
the lobby rail at `z 305.31`, the landing rail, the parapet, the curtain wall.

**Deviations from the plans.**
- The court runs 2.9 m deeper than the plan, so the curtain wall stays on the surveyed sunken garden (`z 331.4`).
- The north group rooms are inferred (the plan's rooms there are offices).
- The pods stand between the column rows; the plan shows straight E–W furniture lines at `z ~314 / 324`, kept as booth
  pods because the photos show them.
- Not built: the exterior stair, the east restroom block, the tunnel to Stewart, the basement (floor B), the west
  glazing, the office suites (closed walls and doors only).
- The lightwells are inferred from the windows in the photos.

**Perf (Medium, M5):**
- `interior-perf.mjs hicks`: 21 meshes, 44.4k tris, 8 lights.
- Budget gate (STRICT): ok. 4 own textures (≤512 px), worst build slice 6.4 ms, build 39 ms.
- Colliders changed, so the world needs a re-bake.
