# Mackey Arena & Keady Court (`mackey`)
**Builder-Ready Interior Layout & Architectural Blueprint**

> **Coordinate Frame:** FolkTown campus world metres — origin `(0, 0)` = Bell Tower, `+x` = East, `+z` = South, `+y` = Up, `baseY = 0.0 m` (outer plaza/concourse grade).  
> **Exterior Source of Truth:** `packages/saltline/src/campus/hotspots/mackey.js` + `packages/saltline/src/campus/hotspots/data/mackey.json` (drum center `C = (-178.1, -671.3)`, inner drum wall `RW = 45.4 m`, fascia `RF = 47.6 m`, `HB = 7.6`, `HW = 12.6`, `HD = 14.6`, `HF = 17.6`, `APEX = 25.4 m`).

---

## 1. Reference Image Inventory (`reference/hifi-v2/interiors/mackey/`)

All assets verified `<= 1600 px` valid JPG/PNG:

| File | Resolution | Type | Key Architectural Details Extracted |
|---|---|---|---|
| `plan-mackey-seating-chart.png` | 842×792 | Official Purdue Sports Mackey Arena Seating Chart | Clean circular radial plan: **18 symmetrical wedge sections** in Lower Bowl (`1..18`) and Upper Bowl (`101..118`), **vomitory portals** opening at the mid-bowl concourse level of every section (`101..118`, wider center portals at `110` & `14`), Keady Court hardwood markings (center Block `'P'`, black keys with `'B1G'`, black baselines with `'BOILERMAKERS'`), Student Paint Crew (`4, 6`) & Band (`5`) behind baseline, Club sections (`8..11`) along main sideline. |
| `local-mackey-bowl-keady-court.jpg` | 675×449 | Local Purdue photo (`tour-Mackey-Arena.jpg`) | Dramatic game-day wide interior view: iconic radiating white steel dome ribs & concentric compression rings, circular lighting catwalk, 4-sided center-hung video scoreboard, hanging retired jersey banners, steep circular gold-and-black seating bowl, brilliantly illuminated Keady Court maple hardwood floor with giant center Block `'P'`. |
| `mackey-interior-wikimedia.jpg` | 1600×1200 | Wikimedia Commons high-res arena interior | Ultra-clear structural & finish details: **48 radial white/cream arched steel dome ribs** converging onto **2 concentric structural compression rings** (`r ~ 14 m` & `r ~ 28 m`) over cream acoustic deck panels, suspended grey circular catwalk lighting rig, modernized 4-sided curved-corner video scoreboard topped by black-and-gold `"PURDUE BOILERMAKERS"` octagonal fascia, 4 corner LED ribbon/video boards & retired numbers along upper drum wall, alternating black & old-gold seats, stainless aisle railings. |

---

## 2. Exact World `(x, z)` Footprint & Radial Geometry

Read directly from `mackey.js` & `mackey.json`:
- **Arena Drum Center:** `C = (-178.1, -671.3)`
- **Circular Drum Exterior Wall (`RW`):** Radius `45.4 m` (`x ∈ [-223.5, -132.7]`, `z ∈ [-716.7, -625.9]`), outer fascia `RF = 47.6 m`.
- **Dome Interior Profile (matching `mackey.js` L120 `yOf(r)` minus `0.6 m` structural thickness):**
  - `y_dome(r) = 17.35 + 7.45 * (1 - (r / 46.8)^2)^0.75` → rises from `y = 14.6 m` at drum wall (`r = 45.4 m`) / `17.35 m` at spring ring (`r = 46.8 m`) up to **`y = 24.80 m` at apex (`r = 0`)**!
- **SW Base Wrap (`BASE`):** Extends south/west beyond the drum out to `r ~ 56–62 m` (`z` down to `-611.6`, `x` out to `-241.8`), flat roof `HB = 7.6 m`, housing the **Southwest Entrance Portico & Main Ticket Lobby**.
- **2011 East Wing Expansion (`WING`):** Extends east/north (`x ∈ [-161.0, -112.3]`, `z ∈ [-822.5, -616.0]`, `HW = 12.6 m`), housing the **East Pavilion / Grand Concourse & Practice Atrium**.

---

## 3. Exterior Doorway Portals (Sidewalk → Interior)

Exact polygon vertices computed directly from `mackey.json` `expansion` (`E[i]`):

| Portal ID | Facade / Location | Exact World Segment `(x0, z0) -> (x1, z1)` | Width | Sill `y0` → Head `y1` | Connects To |
|---|---|---|---|---|---|
| **`MACK-SW1`** *(Hero Southwest Entrance Portico — `E[14]→E[15]`, `mackey.js` L133)* | SW Base deep recessed portico (`d = 3.2 m`, under `"MACKEY ARENA / SOUTHWEST ENTRANCE"` limestone sign!) | `(-196.40, -619.80) -> (-189.05, -617.40)` *(2 open 3.6 m bays behind piers, recessed to `r = 54.0 m`)* | `7.70 m` *(twin `3.6 m` double-door banks)* | `0.00 m -> 3.40 m` *(portico ceiling `4.30 m`)* | **SW Main Entrance Vestibule → 360° Outer Concourse Ring** |
| **`MACK-SW2`** *(SW Flanking Doors — `E[13]→E[14]`, `mackey.js` L131)* | West of SW Portico (`3` recessed door bays) | `(-203.80, -623.00) -> (-199.20, -620.96)` | `5.00 m` | `0.00 m -> 3.30 m` | SW Ticket Lobby & Outer Concourse |
| **`MACK-E1`** *(East Pavilion South Colonnade — `E[30]→E[31]`, `mackey.js` L163)* | East Wing ground-floor colonnade arcade (`d = 3.0 m` deep) | `(-113.00, -638.00) -> (-113.20, -642.20)` | `4.20 m` | `0.00 m -> 3.40 m` *(arcade ceiling `4.20 m`)* | **East Concourse Pavilion → East Drum Vomitories (`105–107`)** |
| **`MACK-E2`** *(East Pavilion North Colonnade — `E[38]→E[39]`, `mackey.js` L163)* | East Wing north colonnade arcade | `(-116.00, -693.00) -> (-116.40, -697.20)` | `4.20 m` | `0.00 m -> 3.40 m` | East Pavilion North Lobby → NE Outer Concourse |

---

## 4. Vertical Levels, Circular Concourse, Vomitories & Seating Bowl

> **Signature Mackey Architecture:** Like the real Mackey Arena, you walk in from street grade (`y = 0.0 m`) directly onto the **Main 360° Concourse Ring (`y = 0.0 m`)**, then walk straight through **18 radial vomitory portals** to emerge halfway up the circular bowl (`y = 0.0 m`, `r = 29.5 m`), looking **DOWN** onto sunken **Keady Court (`y = -5.20 m`)** and **UP** toward the steep upper seating deck (`y = +0.50 → +11.20 m`) and soaring white-ribbed dome (`y = 24.8 m`)!

| Level / Zone | Radial / `(x, z)` Bounds (from `C = (-178.1, -671.3)`) | Walkable Floor `y` | Clear Ceiling `y` | Notes |
|---|---|---|---|---|
| **Keady Court Floor** | Court rectangle `x ∈ [-185.72, -170.48]` (`15.24 m` W), `z ∈ [-685.62, -656.98]` (`28.65 m` L); apron/courtside `r <= 17.5 m` | **`-5.20 m`** | **`+24.80 m`** *(dome apex!)* | Regulation NCAA maple hardwood oriented N–S (`28.65 m × 15.24 m`) centered at `C`, surrounded by dark-grey courtside apron & player benches. |
| **Lower Seating Bowl (`Sec 1–18`)** | Annulus `r ∈ [17.5 m, 29.0 m]` *(elliptically trimmed around court rectangle!)* | `-5.20 m → -0.20 m` *(16 stepped tiers, `0.31 m` rise × `0.72 m` tread, slope `23°`)* | Open to Dome (`18..24 m`) | Continuous radial stairs every `20°` (`18` aisles) descend directly from Mid-Bowl Walkway (`y = 0.0 m`) down to Keady Court (`y = -5.20 m`)! |
| **Main Outer Concourse Ring & Mid-Bowl Walkway** | Outer Ring `r ∈ [36.5 m, 45.0 m]` (+ SW Vestibule `r = 45..55 m`); Mid-Bowl Walkway `r ∈ [29.0 m, 31.2 m]` | **`0.00 m`** *(flush with street entries!)* | `+4.40 m` *(under upper bowl)* / `+6.8 m` *(SW Lobby)* | Connected radially by **18 Vomitory Tunnels** (`r = 31.2 → 36.5 m`, `width = 3.0 m`, `clear height = 3.0 m`) at angles `θ = 10° + k * 20°` (`k = 0..17`). |
| **Upper Seating Bowl (`Sec 101–118`)** | Annulus `r ∈ [30.5 m, 44.5 m]` *(cantilevered over the outer concourse ring!)* | `+0.60 m → +11.20 m` *(22 stepped tiers, `0.48 m` rise × `0.64 m` tread, steep `37°`!)* | `+14.6..19.5 m` *(dome slope!)* | Entered via short 2-step vomitory stairs up from Mid-Bowl Walkway (`r = 30.5 m`) and radial aisles every `20°`! |
| **Upper Catwalk & Press Ring (Visual / Optional Vantage)** | Circular structural catwalk ring `r ∈ [13.5 m, 15.2 m]` | `+17.20 m` | `+21.5 m` | Suspended steel truss ring carrying stadium spotlights & hanging banners (`mackey-interior-wikimedia.jpg`). |

---

## 5. Interior Zones, Structural Grid, Hero Props & Lighting Palette

### Interior Zones & FPS Circulation Flow
1. **SW Entrance Vestibule & Boilermaker Hall of Fame (`BASE` SW wedge, `r = 45..54 m`, `θ ∈ [75°, 130°]`):** Wide polished terrazzo entry lobby directly inside `MACK-SW1`, ticket counters on west wall, Purdue basketball championship trophy displays & glowing `"MACKEY ARENA"` header leading straight into the 360° Outer Concourse Ring.
2. **360° Outer Concourse Ring (`r ∈ [36.5, 45.0 m]`, `y = 0.00 m`):** Classic circular arena concourse (`8.5 m` wide) lined on the outer curved brick wall (`r = 45.0 m`) with illuminated concession stands (black-and-gold menu fascia, steel roll-up counters), merchandise kiosks, and restroom bays, and on the inner concrete drum (`r = 36.5 m`) with **18 numbered black-and-gold Vomitory Portals** (`SEC 101–118`)!
3. **East Pavilion Atrium (`WING` ground lobby, `x ∈ [-133.0, -114.0]`, `z ∈ [-700.0, -626.0]`, `y = 0.00 m`):** High-ceilinged (`11.8 m`) glazed concourse pavilion connecting `MACK-E1/E2` into the east arc of the Outer Concourse Ring (`r = 45.0 m`, `θ ∈ [-25°, +25°]`).
4. **Arena Bowl & Keady Court (`r <= 44.5 m`):** Full 360° vertical multi-tier combat bowl! Players can battle across Keady Court, duck behind scorer's tables & team benches, sprint up any of the 18 radial bowl aisles into the mid-concourse vomitories, or hold high ground from the steep upper deck (`y = +11.2 m`).

### Structural Column & Rib Grid
- **Outer Concourse Radial Concrete Piers (`0.65 m × 0.85 m`, raw/painted cream concrete `#d4cfc4`, `y = 0.0..14.6 m`):** 24 piers at `r = 36.5 m` and `r = 44.8 m` every `15°` (aligning 1:1 with the 24 exterior limestone pilasters on the brick drum in `mackey.js` L110!).
- **Domed Radial Steel Arch Ribs (`mackey-interior-wikimedia.jpg`):** **48 curved white-painted steel I-beam ribs** (`#e5e2d9`, depth `0.85 m`, width `0.28 m`) springing from `r = 45.4 m, y = 14.6 m` following `y_dome(r)` up to the inner compression ring (`r = 13.5 m, y = 23.8 m`) and central oculus hub (`r = 2.6 m, y = 24.8 m`), tied by **2 concentric circular compression rings** at `r = 28.0 m` (`y = 21.1 m`) and `r = 13.5 m` (`y = 23.8 m`)!

### Custom Hero Pieces & `interior-kit.js` Primitives
- **Hero 1 — Keady Court Hardwood Floor (`28.65 m × 15.24 m`, centered at `(-178.1, -5.20, -671.3)`):** Procedural high-res maple plank canvas texture (`#d9aa66`, roughness `0.24`, glossy sports urethane!) with crisp vector markings:
  - Giant center-court **Old-Gold & Black Block `'P'`** (`7.0 m` wide) + `"KEADY COURT"` signatures on both sides of the logo.
  - Twin **matte-black painted keys/lanes** (`#1a1a1c`) with white `"B1G"` markings, white 3-point arcs (`r = 6.75 m`), and black outer baselines with bold white `"BOILERMAKERS"` lettering (`plan-mackey-seating-chart.png`).
  - Twin regulation **basketball hoop stanchions** at `(-178.1, -5.20, -684.4)` and `(-178.1, -5.20, -658.2)` (black padded base, cantilevered boom, glass backboard, orange rim & white net!).
- **Hero 2 — Center-Hung 4-Sided Video Scoreboard (`mackey-interior-wikimedia.jpg`):** Suspended directly over center court at `(-178.1, 11.2..15.8, -671.3)`:
  - Lower 4-sided curved-corner HD video cube (`7.2 m × 7.2 m × 3.8 m`, emissive black/gold Purdue `"P"` & live scoreboard graphic).
  - Upper octagonal fascia crown (`8.0 m` wide × `1.2 m` tall, black & gold `"PURDUE BOILERMAKERS"`).
- **Hero 3 — Circular Lighting Catwalk & Retired Jersey / Championship Banners:** Grey steel truss ring (`r = 14.5 m, y = 17.2 m`) studded with 36 downward stadium spotlights; 18 hanging Old-Gold & Black championship/retired-number banners suspended along `r = 28.0 m` and upper drum fascia (`mackey-interior-wikimedia.jpg`).
- **Hero 4 — Gold & Black Tiered Bowl Seating:** Instanced or batched stepped seat blocks alternating Old Gold (`#cfb991`) and Charcoal Black (`#202124`) with brushed-steel aisle handrails and mid-bowl glass safety rail (`y = 0.0..1.1 m`).
- **`interior-kit.js` Props:** `concessionCounter`, `trophyCase`, `bench` (courtside padded player chairs & glowing LED scorer's table along west sideline `x = -187.2`), `trashBin`, `signBanner`.

### Material & Lighting Palette
- **Court & Bowl:** Glossy maple hardwood (`#d8a962`, roughness `0.24`), matte black court apron (`#1d1e20`, roughness `0.65`), dark charcoal concrete bowl risers (`#2d2e32`, roughness `0.9`), matte cream acoustic dome deck (`#ddd6c7`, roughness `0.95`), off-white steel ribs (`#eae7df`, roughness `0.55`).
- **Concourse:** Speckled light-grey/gold terrazzo (`#bab7b0`, roughness `0.45`), red-brown Purdue brick inner wall accents (`#7f4839`), black-and-gold wayfinding signage (`#18181a` / `#cfb991`).
- **Lighting Placements:**
  - **Keady Court Arena Floodlights (Dramatic Bright Pool!):** 4 high-intensity neutral-white spotlights mounted on the catwalk ring at `(-178.1 ± 10, 17.0, -671.3 ± 10)` aimed at Keady Court (`#fffbf2`, intensity `3.5`, range `38 m`) — creates the iconic brightly lit golden court against the moody, warm-dim seating bowl (`local-mackey-bowl-keady-court.jpg`)!
  - **Dome Uplight Bounce:** 6 warm-neutral uplights around the compression ring (`r = 22 m, y = 16.5 m`, `#ffe9c6`, intensity `1.4`, range `28 m`) illuminating the 48 radial ribs.
  - **Outer Concourse Ring:** Evenly spaced warm-white ceiling lights every `15°` along `r = 40.5 m, y = 4.0 m` (`#fff2dc`, intensity `1.2`, range `12 m`).
