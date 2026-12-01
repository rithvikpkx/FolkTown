# Class of 1950 Lecture Hall (`cl50`) — Secondary Lobby Reference Pack

> **Exterior Source:** `packages/saltline/src/campus/hotspots/cl50.js` (curved 10-pier south colonnade facing Recitation Building).  
> **World Frame:** `C = (-84, 104)`, arc center `O = (-83.6, 76.6)`, outer colonnade radius `R = 46.9 m`, recessed ground storefront arc `r = R - 4.5 = 42.4 m`, width `XW = -105.3` to `XE = -62.2`, north back `ZB = 95.5` (rear block to `z = 86.0`), `Y_SOFF = 4.0 m`, `Y_ROOF = 10.3 m`.

## Reference Images (`reference/hifi-v2/interiors/cl50/`)
- `plan-cl50-exits.png` (690×691) — Official Purdue 1st-Floor CAD plan (**Note: North is LEFT, Curved South Colonnade is RIGHT!**): shows the two recessed south entrance door groups flanking 3 front offices/study rooms (`121, 125, 129`), the wide curved/U-shaped **Concourse Lobby (`1H02`)** wrapping completely around the huge **474-seat wedge-shaped Lecture Hall (`224`)**, plus west/east low-wing exits (`102..115`).
- `local-cl50-lecture-hall-224.jpg` (640×411) — Local Purdue interior photo (`tour-CL50.jpg`) inside Lecture Hall 224: steep tiered dark-wood fixed lecture desks & swivel chairs rising toward the south colonnade, split-face tan concrete block side walls adorned with space/astronomy panels (galaxy, Earth, Space Shuttle), low stage & teaching podium at the north front wall flanked by twin dark wood double doors.

## Exterior Doorway Portals (`cl50.js` L26, L114)
- **`CL50-SW1`** (South Recessed Arc West Doors, `θ ∈ [-0.31, -0.19]` on `r = 42.4 m`): `(-96.5, 117.0) -> (-91.6, 118.2)` (`W = 5.0 m` multi-leaf bank, `y = 0.05..2.80 m`).
- **`CL50-SE1`** (South Recessed Arc East Doors, `θ ∈ [0.13, 0.25]` on `r = 42.4 m`): `(-78.1, 118.6) -> (-73.1, 117.7)` (`W = 5.0 m`, `y = 0.05..2.80 m`).
- **`CL50-W1` / `CL50-E1`** (Low North Wing Side Doors, `cl50.js` L115): `(-105.1, 88.6) -> (-105.1, 92.6)` and `(-63.3, 88.6) -> (-63.3, 92.6)` (`W = 4.0 m`, `y = 0.05..2.75 m`).

## Lobby & Lecture Hall Layout, Materials & Lighting
- **Curved South Concourse (`1H02`, `y = 0.05 m`, ceiling `y = 3.80 m`):** Runs immediately behind `121/125/129` (`z ∈ [112.0, 116.5]`) and wraps north along the angled side aisles (`x = -101` & `x = -67`) straight to the front lower entrances of **Room 224** (`z ~ 95.5`), with twin staircases at the SW/SE ends rising to the 2nd-floor upper lobby (`y = 4.60 m`, directly behind the curved dark-bronze curtain wall!) entering the **top rear doors of Lecture Hall 224**!
- **Hero Lecture Hall 224 (`x ∈ [-98.5, -69.5]`, `z ∈ [94.0, 114.0]`):** Sloped/tiered bowl descending north from `y = +4.60 m` (upper rear south entry) down to `y = +0.05 m` (north podium floor, `ceiling y = 9.5 m`).
- **Materials & Lights:** Sealed light-taupe concrete/terrazzo floor `#9e988c`, tan split-face CMU auditorium walls `#a89e8c`, dark walnut lecture benches `#463228`, recessed warm-neutral square ceiling troffers (`#fff4e0`, `y = 3.7 m` concourse / `y = 9.2 m` hall).
