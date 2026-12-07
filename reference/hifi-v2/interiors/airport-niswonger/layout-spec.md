# Niswonger Aviation Technology Building (`airport-niswonger`)

**Code:**
- `packages/saltline/src/campus/hotspots/lib/niswonger-interior.js` (the interior)
- `airport-niswonger.js` (the exterior shell, which is terrain-aware)

The meshes are built lazily and sliced by `interior.build`. Colliders, lights, `interiorBoxes` and `navOpen` come from a
dry run at load, so they are eager.

Each element is tagged with its source:
- **[photo]**: matched to a reference photograph.
- **[plan]**: measured from the official space plan (NISW, floor 1). The plan is internal: it is not committed, and no
  occupant names are used.
- **[inferred]**: neither of the above.

## 1. Frame

- **Coordinates:** world x/z, with y measured above the kit floor baseY = tb + FY (FY = 0.08). The outside ground is at
  y ≈ -6.62 and the interior eye at y ≈ -4.9.
- **Lobby (glazed west vestibule):** x LGX -1330.95..LX1 -1326.02, z 1189.04..1200. The door pair is at z 1193.79..1195.21.
- **Atrium (the 2009 glass link):** x -1329.38..-1287.05, z 1200.02..1211.88. The brick wall line is at BA/BG/BH = 1211.98/1212.27/1212.55.
- **Hangar bay 115:** x HX0 -1316.15..HX1 -1287.35, z HZ0 1212.55..HZ1 1238.3. The solid room strip runs from HZ1 to HZX 1245.45.
- **Plan calibration:** about 0.0374 m/px. North points LEFT on the plan sheet.

## 2. Photos

All are in `reference/alt/airport-niswonger/` (with `sources.txt`), plus `reference/alt/airport-hangars/` for the
hangar-lab look. Every one is needs-clearance and is listed in `docs/assets.md`.

| Photo(s) | Used for |
|---|---|
| `niswonger-atrium.jpg`, `-atrium-display.jpg`, `-atrium-event.jpg` | atrium deck, beams, flags, sofa ring, donor display |
| `niswonger-atrium-original-hangar-wall-1/2/3.jpg` | the original hangar's brick wall: 5 barred windows, "PURDUE UNIVERSITY AIRPORT" lettering, sills, soldier courses |
| `niswonger-addition-curtain-wall.jpg`, `-entrance-2016.jpg`, `-facade-and-sign-2016.jpg` | the vestibule and the exterior |
| `hangar-interior-twin.jpg`, `hangar-interior-maintenance.jpg` | the hangar lab: epoxy floor, benches, aircraft |

## 3. Elements

| Element | Source |
|---|---|
| Lobby vestibule, mat, directory, bench | [photo] entrance; layout [inferred] |
| Atrium deck, doubled dark steel beams at COLX, spiral duct, pendants, 16 flags | [photo] |
| Sofa ring (centre -1321.5, 1206.6), cherry boxes, donor display | [photo] |
| Original hangar wall: windows at WINX ±1.3 m, y 2.5..6.3; open doorway x -1290.6..-1288.6, h 2.6 | [photo] |
| South and west strips of the hangar bay, inside and out: **GLASS BLOCK** (owner decision, board #34), glowing by time of day (`currentTod`) | [photo] exterior; interior [inferred] to match |
| North wall of the hangar bay (the atrium brick side): steel sash kept | [photo] |
| Hangar partition at HZ1 = 1238.3 (±1 m on the plan): 6 door leaves (PDOORS) and an exit sign; the strip behind it (rooms 120/121/122/1S01/124/124A/B) solid out to HZX | [plan] |
| White-painted brick, tall steel windows, white deck on light trusses, LED strips, red sprinkler run, epoxy floor with yellow lines and a 2 m grid | [photo] hangar-interior-twin / maintenance |
| Workbenches, pegboard, yellow cabinets, carts, engine stands, rolling stair, roll cabs, tug, ladder, drums, chocks, hose reel | [inferred] clutter consistent with the photos |
| Aircraft: Piper Seminole (Purdue livery) at (-1304, 1219.06); Cirrus SR20 at (-1297, 1229.46). Moved north (SEM_DZ -2.94, CIR_DZ -7.04) to clear the partition | [photo] (the type); position [inferred]. Models: FlightGear fgdata, GPL-2.0, `reference/alt/airport-models.md` |

## 4. Colliders (eager; the lander re-bakes)

- **Hangar:** x -1316.5..-1287, z 1212.2..1245.8. This takes in the partition at z 1238.3 with its door gaps, the solid strip from
  1238.3 to 1245.45, aircraft and clutter solids, and the glass-block wall lines.
- **Atrium and lobby:** solids for furniture and walls, unchanged in footprint from dev.

## 5. Lights

There are 6 point lights, within the ≤ 8 budget:
- 3 in the atrium, at x -1321 / -1307 / -1293, y 8, z 1206. Intensity 45, distance 22.
- 3 in the hangar, at (-1309, 1220), (-1295, 1228) and (-1305, 1234), y 6. Intensity 40, distance 18.

## 6. Deviations from the plan

- **Width:** the real hangar is about 32 m east-west; the model's is 28.8 m (the existing exterior footprint is kept).
- **Atrium:** narrower on the plan than in the model.
- **West wall:** the real west side has sliding hangar doors; the model keeps the glass-block strips (owner #34).
- **Racetrack:** the plan's racetrack outline is ignored.
- **Room strip:** the strip south of the partition is a closed solid, not rooms.
