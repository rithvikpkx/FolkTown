# G7 extras — vehicle props (`props-police`, `props-citybus`)

## Status (paused)

Paused 2026-12-01 ~05:12Z at the owner's request. No Vite/Chrome/Blender processes were started; the G7 shot lock was never taken.

### Done
- `packages/saltline/src/campus/hotspots/lib/g7-vehicles.js` (written, NOT yet run): shared procedural vehicle kit.
  - `Atlas`: one painted 2048² CanvasTexture plus a half-res ORM canvas (G = roughness, B = metalness) and a quarter-res emissive canvas with the same UVs, so each vehicle is **one draw call** (glass, chrome, rubber, paint and lamps vary per texel). It also has a layered painter (`fill`/`stroke`/`text`/`swatches`/`region`), plus `sidePainter` (vehicle metres → side band; the left side mirrors the layout but keeps text readable) and `planePainter` (top/front/rear).
  - `loft`: lofted body built from side-profile tables (`yb` floor line, `yt` shoulder/belt, `yr` greenhouse roof, half-widths `w`/`wg`/`wr`, corner radii). The floor line rises over the wheel arches (`archLine`). Plan-view corner rounding, end caps. Each triangle's UV projection (side/top/front/rear) is picked from its normal.
  - `wheel` (lathe tyre + dished face sampled from a wheel-face atlas region), `wheelFar`, `box`, `tube`, `lathe`, `pose` (local → world + oriented footprint), `lodSwitch` (camera-distance near/far swap via an onBeforeRender pump, as in `elliott.js`; honours `?far=1`).
- `packages/saltline/src/campus/hotspots/props-police.js` (written, NOT yet run or screenshotted):
  - 2011-14 Dodge Charger K-9 unit "8". Profile was traced from `tour-Police.jpg`, using the 3.05 m wheelbase as scale (411 px/m). Full panda livery drawn in code: white doors, black "POLICE" with gold outline, "PURDUE UNIVERSITY", PUPD badge, "8" + US flag, "POLICE K-9" on the rear quarter, "CAUTION K-9", K-9 mesh in the rear-door glass, racetrack tail lamp, crosshair grille. Parts: lightbar (red/clear/blue), push bar, mirrors, antennas, spotlight, exhausts, wipers, black steel wheels with chrome caps.
  - 2016-19 Ford Police Interceptor Utility, unit "14", same livery.
  - Placement: Oval Drive (way/5334872, one-way southbound, x ≈ -69.4), parking lane at the west (right-hand) kerb between University Hall and Stone Hall, facing south, visible from Memorial Mall. Charger centre (-71.78, 258.0), FPIU centre (-71.80, 251.3), heading along (0.2, 58.5). Building clearance is about 12 m (UNIV/STON); no other team's footprint is involved.
  - Far LOD: coarse loft plus 8-gon wheels, about 1k tris per car, beyond 200 m.

### Not started
- `props-citybus.js`. Plan:
  - 40-ft Gillig Low Floor hybrid using the same kit: L 12.3, half-width 1.295, roof 3.05 + white hybrid pod (about 0.38 m tall, rear two-thirds of the roof).
  - Front overhang 2.3 / wheelbase 7.2, wheel r 0.5, arch r 0.6.
  - Atlas painted with the livery: blue roof band and front cap carrying white "GREATER LAFAYETTE PUBLIC TRANSPORTATION CORPORATION"; black window band; sky-and-cloud lower graphic with white swoosh; blue "CityBus" / green "HYBRID" logo with red bus icon; "CityBus 1707" on the front; amber LED destination sign through the emissive map.
  - Parts: bike rack, black bumper, mirrors on arms, amber marker lamps, aluminium wheels.
  - Placements (north-bound kerb lane, door side to the stop):
    - Beering stop on N University St (x ≈ -219.4, half-width 3.2): bus centre (-217.85, 179.05), heading (0, -1). Sign post at (-214.1, 173.9).
    - McCutcheon stop on Mc Cutcheon Dr (x ≈ -1260.4, half-width 3.6): bus centre (-1258.4, 203.05), heading (0, -1). Sign post at (-1253.4, 197.9) and a bench at about (-1253.0, 200.5).
- Screenshot iteration (≥3 rounds), final shots in `docs/hifi/shots/g7-extras/`, poses, and the final report sections.

### Exact next steps
1. Run `node tools/saltline-hotspot-shots.mjs 'police-side:{"h":"props-police","cam":"-62,0.9,258,-71.8,0.8,258","fov":50,"size":900}'` under the G7 lock (BypassSandbox). Fix any runtime errors in `g7-vehicles.js` / `props-police.js`. Note: `sidePainter.clip` is a leftover stub; remove it.
2. Compare with `tour-Police.jpg`, which shows the passenger (+z/right) side, front to the right. Here the car faces south, so its right side faces west. For a photo-like view, put the camera to the WEST of the car, e.g. cam (-80, 0.9, 258) looking at (-71.8, 0.8, 258).
3. Write `props-citybus.js` as planned above.
4. Take far shots (camera ~300 m away), write the report, and convert shots to JPG.

## References
- `reference/desktop-campus-map/Research/exterior-references/tour-Police.jpg` (owner folder): PUPD Charger K-9 unit 8, passenger side.
- `reference/desktop-campus-map/Research/exterior-references/tour-CityBus-1.jpg` (owner folder): CityBus 1707 Gillig LF hybrid at CityBus Center, driver side 3/4 front.
- No web photos saved yet: the Wikimedia Commons API rate-limited this machine. Candidate: commons "File:Lafayette CityBus.jpg".
- Road data: `data/campus.json` (Oval Drive way/5334872, N University St way/…, Mc Cutcheon Drive way/5332202). Road half-widths come from `packages/saltline/src/campus/ground.js` WIDTH.

## Asset ledger
| asset | path | source URL | author | licence |
|---|---|---|---|---|
| (none yet: all geometry and livery textures are generated in code; no downloaded assets) | | | | |
