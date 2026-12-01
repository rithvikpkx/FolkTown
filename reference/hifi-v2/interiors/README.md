# FolkTown Hi-Fi v2 — Interior Floorplan & Architectural Blueprint Index

> **Coordinate Convention:** All coordinates across every blueprint in this directory use the exact FolkTown campus frame read directly from `packages/saltline/src/campus/hotspots/<id>.js`:
> - Origin `(0, 0)` = Purdue Bell Tower
> - `+x` = East, `+z` = South, `+y` = Up (metres)
> - `baseY = 0.0 m` = campus sidewalk/plaza grade (elevated entry landings & sunken levels explicitly specified per building)

---

## 6 Flagship Enterable Buildings (`layout-spec.md`)

| ID | Building | World Center `(x, z)` | Levels (`y`) | Key Hero Interior Landmarks | Floorplans & Photos | Blueprint |
|---|---|---|---|---|---|---|
| **`walc`** | Wilmeth Active Learning Center | `(71.0, -11.5)` | 1st `+0.24 m`, 2nd `+5.35 m`, 3rd `+10.45 m`, Monitor `+18.95 m` | 3-story skylit atrium, crisscrossing folded-steel monumental stairs, **2-story timber-gable Reading Room (2001)** with steel trusses, 2nd-floor Library stacks, Hiller Theater & Room 1055 | 2 CAD floorplans + 10 interior/BSA photos | [walc/layout-spec.md](walc/layout-spec.md) |
| **`union`** | Purdue Memorial Union (PMU) | `(251.0, 260.0)` | Ground `-2.80 m`, 1st `+1.00 m`, 2nd `+5.60 m`, Great Hall ceiling `+9.20 m` | **Collegiate Gothic Great Hall** (Tudor arches, 3 wrought-iron chandeliers, campus scale model, 2nd-floor stone gallery), East/West Main Lounges, North/South Ballrooms, **Atlas Family Marketplace** food hall & terraces | 3 official floor maps + 6 interior photos | [union/layout-spec.md](union/layout-spec.md) |
| **`stewart-hicks`** | Stewart Center + Hicks Undergraduate Library | STEW `(117, 245)` / HIKS `(119, 312)` | STEW 1st `+0.95 m`, Ground `-3.20 m`; HIKS Pavilion `+0.05 m`, Reading Court **`-4.20 m`** | **Stewart West Lobby** (Eugene Savage mural, travertine piers, coffered skylights), Loeb Playhouse, HSSE Rotunda, South Grand Corridor, Welcome Center Drum; **Hicks twin grand stairs down** to underground reading court `G950`, angled oak column fins, 70 m south lightwell | 5 official CAD/floor maps + 4 interior photos | [stewart-hicks/layout-spec.md](stewart-hicks/layout-spec.md) |
| **`bechtel`** | Bechtel Innovation Design Center (BIDC) | `(-400.0, -26.0)` | 1st `+0.03 m`, 2nd Studio `+4.80 m`, High Bay ceiling `+11.4..14.1 m` | 2-story High Bay (`103`/`137`) with **yellow overhead bridge gantry crane**, angled central glass stair (`1S01`), raw hot-rolled steel columns, **circular dropped acoustic ceiling clouds**, exposed spiral ducts, glazed 2nd-floor overlook | 2 official CAD floorplans + 7 interior/Shive-Hattery photos | [bechtel/layout-spec.md](bechtel/layout-spec.md) |
| **`mackey`** | Mackey Arena & Keady Court | `(-178.1, -671.3)` | Court **`-5.20 m`**, Concourse & Vomitories `0.00 m`, Upper Bowl `+11.20 m`, Dome Apex `+24.80 m` | SW Entrance Portico → **360° Outer Concourse Ring** → **18 radial vomitory portals** → circular gold & black seating bowl, glossy maple **Keady Court** (`28.65 × 15.24 m` w/ Block `'P'`), 4-sided center scoreboard, **48 white radial steel dome ribs** | 1 official seating chart + 2 arena interior photos | [mackey/layout-spec.md](mackey/layout-spec.md) |
| **`armory`** | Purdue Armory | `(-187.0, -81.0)` | Drill Floor `+0.30 m`, South Gallery `+4.50 m`, Ridge Monitor `+18.40 m` | Front arched vestibule + East vestibule → vast column-free `50.4 × 73.1 m` drill hall spanned by **11 white steel gable roof trusses**, ridge clerestory monitor, giant north semicircular window, 2nd-floor South ROTC Balcony | 5 drill-hall interior photos & panoramas | [armory/layout-spec.md](armory/layout-spec.md) |

### Inter-Building Subterranean Concourse Spine (FPS Flank Network)
A continuous indoor/underground combat route links three southeast flagship interiors:
- **Hicks Underground (`G950`, `y = -4.20 m`)** → North ramp tunnel `(107.0, 297.0 → 285.0)` → **Stewart Center Ground (`y = -3.20 m`)** → East tunnel under the drive `(182.0 → 201.2, z = 268.0)` → **PMU Ground Atlas Family Marketplace (`y = -2.80 m`)**.

---

## 6 Secondary Lobby Reference Packs (`lobby-notes.md`)

| ID | Building | World Center `(x, z)` | Key Interior Highlight | Assets | Notes |
|---|---|---|---|---|---|
| **`krach`** | Krach Leadership Center | `(-607, -30)` | Cantilevered frosted-glass south atrium stair (`1S02`), striped cream/charcoal terrazzo spine, Dean's Commons | 1 CAD plan + 3 interior/Sasaki photos | [krach/lobby-notes.md](krach/lobby-notes.md) |
| **`cl50`** | Class of 1950 Lecture Hall | `(-84, 104)` | Curved south colonnade U-concourse (`1H02`) wrapping 474-seat tiered Lecture Hall `224` | 1 CAD plan + 1 auditorium interior photo | [cl50/lobby-notes.md](cl50/lobby-notes.md) |
| **`lawson`** | Lawson Computer Science | `(-248, -55)` | Double-height CS Commons, brushed stainless columns, **backlit wavy blue ceiling cove**, curved maple open stair | 1 Commons atrium interior photo | [lawson/lobby-notes.md](lawson/lobby-notes.md) |
| **`elliott`** | Elliott Hall of Music | `(-76, -69)` | Semicircular Art-Deco foyer rotunda + 6,005-seat proscenium auditorium with fluted walls & twin cantilevered balconies | 2 venue/auditorium photos | [elliott/lobby-notes.md](elliott/lobby-notes.md) |
| **`cordova`** | Córdova Rec Sports Center (CoRec) | `(-660, -146)` | 3-story glazed entrance atrium housing sculpted **13 m rock-climbing wall**, white round columns & upper track overlook | 1 dusk see-through climbing-wall photo | [cordova/lobby-notes.md](cordova/lobby-notes.md) |
| **`honors`** | Honors College & Residences | `(-461, 55)` | North limestone portal lobby + **Collegiate Gothic Great Hall** with dark mahogany curved ceiling ribs, ring chandeliers & courtyard glass wall | 7 CSO/local photos | [honors/lobby-notes.md](honors/lobby-notes.md) |
