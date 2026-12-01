# G7 extras: vehicle props (`props-police`, `props-citybus`)

Status: **done** (2026-12-01). Both modules render in `demo-hotspot.html` (G = {}) with **no console errors**. Each vehicle type is **one draw call**, solids are oriented footprints, and the near/far LOD is verified with `?far=1`.

## What was built

### Shared kit: `packages/saltline/src/campus/hotspots/lib/g7-vehicles.js`

**`Atlas`** (one material per module):
- a painted 1536×1024 colour CanvasTexture (both police cars share one atlas, one per bus module);
- a quarter-res ORM canvas (G = roughness, B = metalness);
- an eighth-res emissive canvas (lamps and LED glow only; the albedo carries the detail).
- After the single GPU upload, each source canvas is shrunk to 0×0 (`texture.onUpdate`), so its CPU/GPU backing store is freed.

All three share the same UVs, so glass, chrome, rubber, paint and lamps differ per texel, not per material.

**Painters:**
- `sidePainter` works in vehicle metres. The left side is mirrored, but its text stays readable.
- `planePainter` covers top, front and rear.

**Geometry:**
- `loft` builds the body from side-profile tables: a floor line that rises over the wheel arches, a belt line, a greenhouse, half-widths, plan-corner rounding and end caps. The UV projection for each triangle is chosen from its normal.
- `wheel` makes a lathe tyre with a dished face that samples a wheel-face atlas region. Also: `wheelFar`, `box`, `tube`.
- `pose` converts local coordinates to world coordinates and gives the oriented footprint.
- `lodSwitch` swaps near/far by camera distance using an onBeforeRender pump, as in `elliott.js`. It honours `?far=1`.

**Fixes this session:**
- Removed the `sidePainter.clip` stub.
- Text aspect is now correct under non-uniform region scale.
- Loft end caps were back-facing (the rear of each car was hollow); they now wind outward per triangle.
- `wheelFar` winding was wrong on the +z side, so far-LOD wheels were invisible; it now winds outward on both sides.

### `props-police.js`: Purdue University Police (PUPD)

**1. Dodge Charger Pursuit K-9 unit "8"** (2011–14), matching `tour-Police.jpg`:
- The profile was traced from the photo, using the 3.05 m wheelbase as scale.
- Panda livery: black nose, fenders, quarters and roof, with white doors and window surround.
- Black **POLICE** with a gold outline, "PURDUE UNIVERSITY", the silver/gold PUPD patrol badge (eagle, state seal ring), "8" + US flag, "POLICE K-9" on the rear quarter, and "CAUTION K-9" above the doors.
- K-9 mesh screen in the rear-door glass.
- Black steel wheels with chrome caps.
- Push bar, red/clear/blue lightbar, A-pillar spotlight, antennas, twin exhausts, racetrack tail lamp and crosshair grille.

**2. Ford Police Interceptor Utility unit "14"** (2016–19), in the **current white PUPD scheme**:
- The scheme comes from the PUPD website hero photo of a 2023 Tahoe: white body, black window surround and cladding.
- Gold-outlined black POLICE over "PURDUE UNIVERSITY" behind the badge on the front door.
- A black/gold sweep with POLICE on the rear door and quarter.
- Red LED running-board strip, silver split-spoke alloys, POLICE on the tailgate.
- This puts the old panda livery and the new white livery side by side, as on campus today.

**Placement:** Oval Drive (way/5334872, one-way southbound, x ≈ -69.4). The cars are nose-to-tail in the west (right-hand) kerb lane between University Hall and Stone Hall, facing south.

### `props-citybus.js`: CityBus (GLPTC) 40-ft Gillig Low Floor hybrid, bus 1707

**Dimensions:** length 12.2 m, width 2.59 m, roof 2.96 m, hybrid roof pod to ~3.36 m, wheelbase 7.21 m, wheel r 0.5 m. Single front wheels, dual rear wheels.

**Livery (matching `tour-CityBus-1.jpg`):**
- White body.
- Blue roof cap and band, with white "GREATER LAFAYETTE PUBLIC TRANSPORTATION CORPORATION".
- Dark tinted window band with mullions.
- Sky-blue lower graphic with clouds and a white swoosh, fading to white at the front.
- Red bus icon over blue **CityBus** and green **HYBRID**, outlined in white.
- "CLEAN AIR ELECTRIC HYBRID" panel, www.gocitybus.com, fleet number 1707.
- Amber LED destination sign (emissive) reading "13 SILVER LOOP", on the front and the curb-side sign.

**Parts:**
- Curb side: bi-fold front door and rear door.
- Driver side: driver window and radiator louvre.
- Front: "CityBus 1707" on the front, lamp clusters, amber roof marker lamps, mirrors on arms, parked wipers, stainless folded bike rack, black wrap bumpers.
- Rear: engine door with louvres, ad panel, tail lamp columns and an Indiana plate.

**Stops:**
- **Beering** (primary): N University St in the north-bound kerb lane, with the door to the east kerb.
- **McCutcheon** (cheap second copy, same atlas and geometry builder): Mc Cutcheon Drive, south-bound, door to the west kerb.

Each stop has a galvanised post with a double-sided CityBus "BUS STOP" plate and a small concrete pad.

## Placements, solids, viewpoints

| id / mesh | world centre (x, z) | heading | solids | fast-travel eye (x, y, z) → look |
|---|---|---|---|---|
| props-police / charger | (-71.78, 258.0) | south (0.2, 58.5) | 5.28 × 1.95 m rectangle | (-80, 1.7, 258) → (-71.8, 0.8, 258) (lawn west of the kerb) |
| props-police / fpiu | (-71.80, 251.3) | south | 5.22 × 2.04 m rectangle | (-66, 1.7, 246) → (-71.8, 0.8, 253) |
| props-citybus / citybus-beering | (-217.65, 182.0) | north (0, -1) | 12.76 × 2.65 m rectangle + 0.16 m post square at (-214.35, 176.4) | (-213.5, 1.7, 168) → (-217.6, 1.5, 182) (east sidewalk, Beering side) |
| props-citybus / citybus-mccutcheon | (-1262.55, 214.0) | south (0, 1) | same + post | (-1252, 1.7, 228) → (-1262.5, 1.6, 215) |

All meshes sit on y = 0.

## Budgets (measured by `tools/saltline-hotspot-shots.mjs`)

| module | tris near | tris far | draws | LOD swap | textures (runtime canvases, 0 MB download) |
|---|---|---|---|---|---|
| props-police (2 cars) | 26,220 | 3,652 | 2 (one shared material) | 200 m | 1 shared atlas: 1536×1024 colour + 384×256 ORM + 192×128 emissive ≈ 8.6 MB GPU with mips |
| props-citybus (2 buses + 2 posts) | 30,040 | 2,688 | 2 | 220 m | 1 atlas, same sizes ≈ 8.6 MB GPU |

Geometry is non-indexed position + normal + uv (32 B/vertex): about 2.5 MB police and 2.9 MB bus near, and under 0.4 MB far. There are no files in `public/campus/hifi/props-*` because everything is generated in code.

## Iterations (render vs photo)

**Police:**
- **R1:** the rear of both cars was hollow (cap winding), and the white roof rail did not show. Fixed the caps and painted the rail strips in the top region.
- **R2:** glass and K-9 mesh tuned. Livery, badge, 8 + flag and lightbar all read.
- **R3:** "CAUTION K-9" un-clipped from the shoulder, POLICE re-fitted, FPIU repainted in the current white scheme with alloys, far-LOD wheels fixed.

**Bus:**
- **R1:** the kit ran first time. The logo was too small and the sky too pale.
- **R2:** bigger red icon and CityBus/HYBRID wordmark with white outline, deeper blue gradient, lighter windscreen and door glass.
- **R3:** stainless (not chrome) bike rack, far wheels fixed.
- **R4:** lighter windscreen gradient and side tint, lower black valance and bumper.

## Final shots (`docs/hifi/shots/g7-extras/`)

- **Police:** `police-vs-ref.jpg` (photo above, render below), `police-34f.jpg`, `police-34r.jpg`, `police-rear-c.jpg`, `police-aerial.jpg`, `police-far1.jpg` (forced far LOD at ~300 m).
- **Bus:** `bus-vs-ref.jpg`, `bus-curb.jpg`, `bus-34r.jpg`, `bus-aerial.jpg`, `bus-mcc.jpg`, `bus-far1.jpg` (forced far LOD).

Poses are in `tools/hifi-poses/g7-extras-vehicles.json` (`police-*`, `bus-*`).

## References

- `reference/desktop-campus-map/Research/exterior-references/tour-Police.jpg` (owner folder): PUPD Charger K-9 unit 8, passenger side. This is the primary reference.
- `reference/desktop-campus-map/Research/exterior-references/tour-CityBus-1.jpg` (owner folder): CityBus 1707 Gillig LF hybrid, driver side 3/4 front. This is the primary reference.
- `reference/hifi/props-police/pupd-site-tahoe-2023.jpg`: PUPD website hero image (https://www.purdue.edu/ehps/police/images/765x300-car.png), the current white Tahoe livery.
- `reference/hifi/props-citybus/` (Wikimedia Commons, 1024 px):
  - 6002 CNG Xcelsior on route 5 "Boiler Up!" (shows the current sky livery on the curb side, the bike rack and the front logo);
  - 5009 at CityBus Center (two photos);
  - 2006 Lafayette CityBus;
  - Lafayette City Bus on Main St.
- Road data: `data/campus.json` (Oval Drive way/5334872, N University St way/895395206, Mc Cutcheon Drive way/5332202). Half-widths are from `ground.js` WIDTH.

## Asset ledger

| asset | path | source URL | author | licence |
|---|---|---|---|---|
| CityBus 6002 photo (reference only) | reference/hifi/props-citybus/commons-citybus-6002-happy-hollow.jpg | https://commons.wikimedia.org/wiki/File:6002_-_Happy_Hollow_-_10-18-18_-1.jpg | Balong48 | CC BY-SA 4.0 |
| CityBus 5009 photo (reference only) | reference/hifi/props-citybus/commons-citybus-5009-center.jpg | https://commons.wikimedia.org/wiki/File:CityBus-5009.jpg | Balong48 | CC BY-SA 4.0 |
| CityBus 5009 photo b (reference only) | reference/hifi/props-citybus/commons-citybus-5009-b.jpg | https://commons.wikimedia.org/wiki/File:CityBus_-5009.jpg | Balong48 | CC BY-SA 4.0 |
| Lafayette CityBus 2006 (reference only) | reference/hifi/props-citybus/commons-lafayette-citybus-2006.jpg | https://commons.wikimedia.org/wiki/File:Lafayette_CityBus.jpg | Marduk | Public domain |
| Lafayette City Bus, Main St (reference only) | reference/hifi/props-citybus/commons-lafayette-city-bus-main-st.jpg | https://commons.wikimedia.org/wiki/File:Lafayette_City_Bus.jpg | John Schanlaub | CC BY-SA 4.0 |
| PUPD Tahoe website image (reference only) | reference/hifi/props-police/pupd-site-tahoe-2023.jpg | https://www.purdue.edu/ehps/police/images/765x300-car.png | Purdue University | needs-clearance (all rights reserved, reference use) |
| owner photos (reference only) | reference/desktop-campus-map/Research/exterior-references/tour-Police.jpg, tour-CityBus-1.jpg | owner folder | unknown | needs-clearance |
| all geometry, livery textures, logos, lettering | generated in code (props-police.js, props-citybus.js, lib/g7-vehicles.js) | — | FolkTown | project |

No downloaded asset is baked into the game. The PUPD badge, CityBus icon and wordmarks are hand-drawn approximations in canvas code (trademark of Purdue / GLPTC: owner to clear).

## Gaps (honest)

- The FPIU livery is inferred from the 2023 Tahoe on the PUPD site; no FPIU photo was found. The Reddit API returned 403, and Commons has no PUPD cars. Unit numbers 14 and the plates are invented.
- The Charger push bar and mirror are simplified boxes and tubes. There is no interior: glass is opaque tinted, with no seats or partition visible.
- The bus route text "13 SILVER LOOP" is plausible but not verified for these stops. Whether Beering and McCutcheon have a shelter or bench is unverified, so only a sign post was placed. The stop plate design is approximate.
- The bus front cap is a rounded loft, not the exact Gillig BRT/Low Floor windscreen curvature. The roof pod is a smooth fairing without the A/C and battery detail. There are no door-step interiors.
- Textures are runtime canvases: about 17 MB GPU in total (2 atlases with mips; down from 84 MB). Texel density is now ~151 px/m on the police sides and ~126 px/m along the bus, so the small print (CAUTION K-9, the GLPTC line, the plate) is soft up close.
- The vehicles are static. There is no driving or opening logic; they are solids only.

## Polish round (1 Dec)

- Memory: 3 × 2048² atlases (~84 MB) became 2 × 1536×1024 (~17 MB). Both police cars now share one atlas and one material. ORM is at 1/4 resolution, emissive at 1/8, and the source canvases are freed after upload.
- Bus glass: the windscreen is now a light reflective grey gradient. Behind it, a painted interior card shows the dash, driver seat, steering wheel, yellow stanchions, farebox and a reflection streak. The side windows have a sky-reflection gradient with seat backs.
- Charger: fixed the white sliver on the C-pillar. The plan-view white roof-rail strip started at x 1.55 m, on the steep, top-projected part of the C-pillar; it now starts at 1.72 m.
- Charger wheels: a black steel wheel with a silver rim lip and a large silver hubcap with a chrome centre and lugs. The far-LOD wheel face is now grey instead of black.

