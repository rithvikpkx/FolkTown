# Krach Leadership Center (`krach`) — Secondary Lobby Reference Pack

> **Exterior Source:** `packages/saltline/src/campus/hotspots/krach.js` (Sasaki 2016, 4-storey red brick + recessed full-height south curtain wall).  
> **World Frame:** `C = (-607, -30)`, `RING` bbox `x ∈ [-642.9, -572.2]` (`70.7 m` E–W), `z ∈ [-48.6, -18.5]` (`30.1 m` N–S), floor levels `FL = [0.0, 5.0, 9.3, 13.6]`, `ROOF = 17.9 m`.

## Reference Images (`reference/hifi-v2/interiors/krach/`)
- `plan-krach-1st-exits.jpg` (1024×389) — Official Purdue 1st-Floor CAD plan (North UP, Third St BOTTOM): shows SW Lounge (`136`), South-Central Vestibule (`1H03`), iconic cantilevered south open stair (`1S02`), Dean's Commons (`130B`), Main Corridor + Seating (`1H01`), First Stop Reception (`122`), and SE Vestibule (`1H04`) + Amazon@Purdue / pickup bays (`160`).
- `sasaki-krach-1st-lobby.jpg` (1600×1067) — Sasaki main 1st-floor lobby photo: polished cream terrazzo with bold dark-charcoal linear bands, cantilevered sculptural frosted-glass & steel-blue open stair (`1S02`) rising right inside the south glazed curtain wall, warm amber wood-clad north core wall, round charcoal structural columns, modular tan/grey ottomans & yellow accent chairs.
- `sasaki-krach-front-stair.jpg` (1600×1067) — Sasaki close-up of the sculptural south-wall atrium stair & white-finned curtain wall.
- `local-krach-sw-glazing.jpg` (852×568) — Local SW exterior photo confirming continuous wrap-around ground storefront beneath the white canopy.

## Exterior Doorway Portals (`krach.js` L104)
- **`KRCH-S1`** (South-Central Main Vestibule along `F_SW`, `z = -18.5`): `(-634.2, -18.5) -> (-631.0, -18.5)` (`W = 3.2 m`, `y = 0.05..2.95 m`).
- **`KRCH-S2`** (East-South Storefront Entry along `F_SW`): `(-628.8, -18.5) -> (-626.0, -18.5)` (`W = 2.8 m`, `y = 0.05..2.95 m`).
- **`KRCH-W1`** (SW Corner West Storefront along `F_W`): `(-642.5, -24.5) -> (-642.4, -21.7)` (`W = 2.8 m`, `y = 0.05..2.95 m`).

## Lobby Layout, Materials & Lighting
- **Ground Lobby & Dean's Commons (`y = 0.05 m`, ceiling `y = 4.65 m`, double-height `y = 9.0 m` over stair well `x ∈ [-623.4, -607.1]`):** Continuous sunlit E–W spine (`1H01`, `z ∈ [-31.0, -19.0]`) linking the SW open lounge (`x ∈ [-642, -633]`) past the sculptural cantilevered stair (`1S02`, rising east from `(-625.5, -19.8, y=0.05)` to `(-617.0, -19.8, y=5.00)`!) into Dean's Commons and the SE pickup lobby.
- **Materials & Lights:** Cream terrazzo `#dcd8cf` + dark charcoal inlay stripes `#3d4044`; warm honey-oak north wall `#b8844c`; translucent frosted-blue glass stair balustrade `#c5d4dc`; recessed white ceiling slot LEDs `#f7f9fc` (`y = 4.6 m`) + warm pendant drums over lounge pods (`#ffe2b8`).
