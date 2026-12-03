# Purdue University Airport (KLAF): team `airport`

Branch `alt/airport`. All modules live in `packages/saltline/src/campus/hotspots/airport-*.js`, with shared helpers in `hotspots/lib/alt-airport-kit.js`. The airport lies south-west of the Bell Tower origin, at roughly x −3200…−1100, z 1150…2150.

## Data pipeline

- **OSM** aeroways, buildings, fences and gates come from the OSM API `/api/0.6/map`, because Overpass returned 502. The extract is `tools/alt-airport-osm.py` and `tools/alt-airport-extract.py`, and the output is `hotspots/data/airport.json`.
- **Runway geometry** (`design`) uses real FAA dimensions:
  - 10/28: 6,600 × 150 ft, precision (ILS/MALSR on runway 10).
  - 5/23: 4,225 × 100 ft, non-precision, with a 300 ft displaced threshold on runway 23.
  - The ends were refit to the ortho.
- **Ortho:** IGIO 2023 at 0.3 m, from the Indiana statewide ortho service (`tools/alt-airport-ortho.py`, `alt-airport-crop.py`). It is used to measure every footprint and marking.
- **Field mask:** `tools/alt-airport-bake.py` turns the ortho plus the OSM data into `public/campus/hifi/airport-field/field.png` at 1 m/px. The channels are:
  - R: pavement coverage;
  - G: concrete or asphalt;
  - B: wear tone.

## airport-field

**What it is:** the whole movement area as one terrain-aware module. **Centre:** about (−2100, 1640). **View:** (−1520, 1470).

**Pavement**
- A draped mesh of 6 m cells, about 23.6k tris.
- The colour is baked at runtime from `field.png` at full resolution (2240 × 1024). It covers:
  - the concrete and asphalt split;
  - ortho-derived wear tone;
  - rubber deposits in the touchdown zones;
  - coverage alpha with a small blur, so edges are smooth under alphaTest.
- Near detail comes from two CC0 ambientCG detail maps (Concrete042A, Asphalt026C), sampled at two scales.
- Procedural slab joints follow the runway axis, the nearest taxiway or the apron grid, with per-slab tone variation. The joint lines are box-filtered, so they do not alias at grazing angles.
- `polygonOffset` keeps the pavement and the markings from z-fighting the terrain from the air.

**Markings** are vector geometry, readable from the air, and follow FAA AC 150/5340-1:
- runway 10/28 (precision): threshold bars, 12 piano keys, designators, touchdown zone and aiming points, 120/80 ft centreline, edge stripes gapped at taxiway entrances, and yellow chevrons on the blast pads;
- runway 23: displaced-threshold arrows and arrowheads;
- runway 5: non-precision markings;
- taxiways: 6 in yellow centrelines, clipped at the runways;
- 17 holding positions, each with 2 solid and 2 dashed bars and painted red holding signs that read correctly for the holding pilot;
- the compass calibration pad.

**Signs:** a canvas atlas drawn in FAA colours provides elevated mandatory and location signs at the holds, and distance-remaining signs along 10/28 with both faces.

**Lights** (instanced, 315 in all):
- runway edge lights, white with yellow caution zones;
- threshold and end lights, green and red;
- blue taxiway edge lights where taxiways border grass.

**Navaids and props:**
- PAPIs whose colour depends on the viewer's glidepath angle: 4-box on 10/28, 2-box on 5/23.
- MALSR on runway 10, with sequenced flashers.
- The localizer array beyond the 28 end, and the glide slope mast.
- The rotating beacon (12 rpm) is drawn by `airport-niswonger`, on its lattice tower on the Niswonger old-wing roof at (−1302.3, 1241).
- An animated lighted windsock with a segmented circle.
- The fuel farm: four horizontal tanks in a containment wall.

**Fence and gates:** the perimeter fence is chain link with 3-strand barbed wire, using an alpha texture and instanced posts. Gate posts sit at the 9 OSM gates.

**Solids and clearing:** the fuel farm and the beacon are solids. `clear` is set to the aerodrome polygon, so no trees grow on the field.

**Budget:** about 40k tris, about 12 draws, and 1.5 MB of textures (`field.png` plus two 1024² detail JPGs).

**Coordination with team context:** this module draws all runways, taxiways and aprons, so context should skip them. Landside roads and car parks are *not* drawn here; the building modules draw their own parking.

**Gaps:**
- The windsock and beacon positions are estimates, because they could not be seen in the ortho.
- Taxiway direction and destination signs are not drawn yet; only hold and location signs exist.
- The demo page has no terrain at the airport, so far shots from the air were checked only up to the demo fog limit.

Shots: [aerial](shots/airport/af-aerial.jpg), [threshold 10](shots/airport/af-thr10.jpg), [hold short of 5/23](shots/airport/af-hold.jpg), [23 displaced threshold](shots/airport/af-23.jpg), [apron](shots/airport/af-apron.jpg).

## airport-terminal

**What it is:** the historic terminal and hangar block (TERM, OSM way/301915050) plus the Amelia Earhart Terminal (AET, opened August 2025), with the forecourt, the drop-off lane, the new Airport Parking lot over the old TH-1 hangar site and the TERM north lot. **Centre:** about (−1485, 1212). **View:** (−1440, 1300). Replaces way/301915050 and way/301915049 (TH-1, which has been demolished).

- **TERM:** red-brown brick in two storeys. The south (apron) elevation is measured window by window off the 2016 apron photo and includes the black and gold "PURDUE UNIVERSITY AIRPORT / LAFAYETTE, INDIANA ELEV. 605" band, the yellow door, downspouts and window AC units. The set-back attic has red infill panels and a chimney. The barrel-roofed hangar hall spans between the wings. The north elevation has regular bays and the vestibule with its old canopy fascia sign.
- **AET:** charcoal metal panel walls, a ribbed top band and a louvred rooftop screen. The cream entrance portal sits under a deep black canopy. The sign wall carries the wide slab-serif Purdue Motion P (gold gradient, black keyline, gold rim; the same glyph as Hangar 4, shared from `alt-airport-kit.js`) over "AMELIA EARHART TERMINAL / PURDUE UNIVERSITY" in Purdue gold. Below it is a raised dark planter (2026 photo): big broad-leaf clumps in four leaf colours (white caladium, chartreuse elephant ear, burgundy coleus, rose caladium), tall at the back, a dense magenta band of flowers in two staggered rows along the front, and light-green runners with flowers spilling over the lip, some down to the walk. The sign wall faces north and is always in shade, so the planter cards carry a low emissive fill (0.2) and the gold lettering a little more (0.42) to read as lit by overcast light. Buff/tan tile cladding frames the entrance portal on the left of the black wall. To the right of the sign wall, vertical-ribbed dark metal cladding wraps the corner. The drop-off lane is painted (white edge lines, dashed centre, DROP OFF text, arrow) with a dark tactile strip at the curb. Bollards, black picket fences on the airside line, lot lights and parked cars (instanced).
- **Budget:** 24.4k tris near, 82 far, 14 draws, 76 cars. All textures are canvas-generated apart from the shared brick (below).
- **Gaps:**
  - No interiors; parallax glass only.
  - The TERM roof plant is simplified.
  - The airside apron gate and jet bridge area of the AET is plain; the AET airside (south) face is modelled from the ortho and the render, not from a photo.

Shots: [south facade](shots/airport/term-south.jpg), [sign wall (older)](shots/airport/term-signwall.jpg), [sign wall and planter, close](shots/airport/term-entrance.jpg), [curb](shots/airport/term-curb.jpg), [TERM landside](shots/airport/term-landside.jpg), [apron with the CRJ](shots/airport/term-apron-crj.jpg).

## airport-tower

**What it is:** today's air traffic control tower, not the 1940s cab. That cab, which once sat on the historic terminal, no longer exists. **Centre:** about (−1636, 1392). **View:** (−1585, 1345). Replaces way/301915047.

- **Tower:** a white precast panel shaft (3 m panel joints, stair windows), a catwalk with rails, and an octagonal cab with outward-raked dark glazing, white fascia, a roof rail, masts, a radome and an obstruction light.
- **Base building:** a flat-roofed link round the shaft foot, and a hip-roofed block set at 45° with lap siding, shutters, dark shingles and a front gable with warm wall lights on the apron side.
- **Staff lot:** to the north-west, with lights and cars.
- **Budget:** 3.3k tris near, 108 far, 11 draws.
- **Gaps:**
  - No cab interior consoles.
  - The drive from the staff lot to the service road is approximate.

Shots: [eye level, with hangar](shots/airport/tower-eye.jpg), [close, noon](shots/airport/tower-close.jpg).

## airport-niswonger

**What it is:** the Niswonger Aviation Technology Building complex. **Centre:** about (−1290, 1212). **View:** (−1355, 1212). Replaces way/256667242 and ways 301915051, 301915052 and 301915053.

- **2009 addition:** orange-red brick blocks (brightened toward the photos) with silver coping, the black NISWONGER sign block, the glazed lobby under its silver canopy, the brick entrance pier, and the curtain-wall wing with saturated sky-blue reflective glass (sky env, no local probe, so no green ground tint), a proud silver band and an up-swept roof with a champagne soffit.
- **Older parts:** the east brick block, the old aviation hangar behind it (steel windows, ribbed infill door, metal roof), and the 1940s brick old wing with glass-block strips and the AVIATION TECHNOLOGY bay. The airport's rotating beacon stands on its lattice tower on the old-wing roof at (−1302.3, 1241), where the ortho shows it.
- **Around it:** Building 51 to the west, the two metal hangars to the east, the plaza, a picket fence on the airside line, lots and parked cars.
- **Budget:** 15.8k tris near, 160 far, 16 draws, 49 cars. Textures are canvas-generated plus the shared brick (about 14 MB of decoded texture memory).
- **Gaps:**
  - No interiors (the atrium with the original hangar wall is not modelled).
  - The south (airside) faces come from the ortho, not from photos.
  - The brick has no dark flashed headers (the photos show a mixed blend), and the lobby glass reads darker and less reflective than in the 2016 photos.

Shots: [facade and sign block](shots/airport/nis-facade.jpg), [entrance and fence](shots/airport/nis-entrance.jpg), [curtain-wall corner](shots/airport/nis-curtain.jpg), [AVIATION TECHNOLOGY wing](shots/airport/nis-old.jpg).

## airport-hangars

**What it is:** the hangars and airside buildings west of the terminal. **Centre:** about (−1730, 1320). **View:** (−1540, 1400). Replaces 14 OSM ways (Hangar 4, Hangars 5 and 6, the SimCenter, the T-hangar rows, the FBO).

- **Hangar 4 (the "P" hangar):** weathered pale warm grey-white corrugated cladding (ribbed texture plus the shared corrugated normal map; per-sheet tone jitter, splash grime at the foot, drip streaks of random length under the eave), an eight-leaf sliding door wall facing the apron with three sheets and vertical seams per leaf and a horizontal band, the wide black Motion P with a thin white keyline (about 3.8 m × 8.8 m, about 0.35 of the wall height, as in the photo) with the plate under its right half on the solid bay, the white annex, and the roof as the ortho shows it: the raised zig-zag gable truss frame on the north-west half, a white tube space-frame lattice (4 cells across, alternating diagonals, on stub posts) over the middle band, and the white membrane strip along the door-side eave.
- **Hangars 5, 6, 6W and 6E,** and the low block behind 6.
- **Holleman-Niswonger Simulator Center (SIML):** a metal gable hangar, the dark link to 6W, and the brick office wing on its west side: face brick on a split-face block base, punched windows in 0.2 m reveals with bronze frames and transoms, a precast sill band, a soldier course over the window heads, brick pilasters between the openings, a precast belt and deep coping, bronze downspouts, and a storefront entrance with a flat canopy on posts, downlights, a pad and bollards.
- **Six T-hangar and box-hangar rows** west of the fleet ramp: maroon and grey roofs, sliding door leaves, T labels on the gable ends. Two loose hangars stand south of the rows.
- **FBO hangar 7 (Purdue Aviation):** beige corrugated walls, maroon PURDUE AVIATION lettering and the "7" on the lot face above the office lean-to (where the photo shows the old Lafayette Aviation lettering), the tan annex with its white overhead door, and the apron door wall.
- One far mesh (merged boxes) shows beyond 420 m.
- **Budget:** 8.9k tris near before the roof lattice (the lattice adds a few thousand; not re-measured at wrap-up), 444 far, 6 draws; canvas atlas plus the shared corrugated normal map.
- **Gaps:**
  - The SIML walls and entrance, the link block and the T-label numbering are assumed: no exterior photo of the SimCenter could be found (only interior photos), so the brick wing detailing is generic.
  - No interiors.
  - Hangar 4's lattice cell count and spacing are approximate (read off the ortho).
  - A stray yellow apron/edge line crosses the grass near (−1790, 1185) by the SimCenter; not traced to its source.

Shots: [P hangar elevation](shots/airport/hangar-p.jpg), [P hangar apron, closer](shots/airport/hangar-p-apron.jpg), [SimCenter brick wing (no photo)](shots/airport/siml.jpg), [rows and fleet ramp](shots/airport/hangar-rows.jpg), [aerial](shots/airport/hangars-aerial.jpg).

## airport-aircraft

**What it is:** the parked aircraft on every apron. **Centre:** about (−1700, 1300). Built late (`defer`); hidden beyond 1100 m.

- **Fleet ramp and Hangar 4 apron:** Purdue Piper Archer TX trainers (white with a gold and black cheat line, Motion P on the tail, N-numbers including N654PU and N850PU), Piper Seminole twins and a Cirrus SR20, laid out on the tie-down rows measured from the ortho.
- **FBO apron:** visiting singles, a King Air B200 and a Citation Bravo.
- **Terminal apron:** a United Express CRJ200 at the Earhart Terminal.
- Models are 10 GLBs, about 1.0 MB in total (meshopt), in `public/campus/hifi/airport-aircraft/`, converted from FlightGear AC3D models by `tools/alt-airport/ac2glb.py` and repainted by `paint-livery.py`. Each model is one InstancedMesh per primitive. Every aircraft has a fuselage-strip solid. Notes and previews: `reference/alt/airport-models.md`.
- **Budget:** 34 aircraft from 8 models, 101.6k tris (instanced), 51 draws, about 1.0 MB on disk. The whole fleet is hidden beyond 700 m from the ramp centre, so there is no far cost.
- **Gaps:**
  - The PA-28 has a constant-chord wing (Hershey-bar), not the Archer's tapered wing.
  - The Seminole is a kitbash of the PA-28 with twin nacelles and a T-tail.
  - The SR20 is the SR22 body.
  - The Hangar 4 apron aircraft are placed for the scene, not taken from the ortho.
  - The ARFF truck and DA42 models are built but not placed (no known position).

## Assets

| Asset | Source | Author | Licence |
|---|---|---|---|
| Aeroways, buildings, fences | OpenStreetMap via the OSM API | OSM contributors | ODbL |
| Ortho imagery (measurement, field mask) | IGIO / IndianaMap 2023 statewide orthoimagery | State of Indiana | public domain / CC0 |
| `det-concrete.jpg` | https://ambientcg.com/view?id=Concrete042A | ambientCG (Lennart Demes) | CC0 |
| `det-asphalt.jpg` | https://ambientcg.com/view?id=Asphalt026C | ambientCG (Lennart Demes) | CC0 |
| `airport-common/brick-c.jpg`, `brick-n.jpg` | https://ambientcg.com/view?id=Bricks085 (recoloured/resized) | ambientCG | CC0 |
| `airport-common/corr-n.jpg` | https://ambientcg.com/view?id=CorrugatedSteel005 (normal map, resized) | ambientCG | CC0 |
| Canvas textures (signs, glass, glass block, ribbed metal, plaques) | generated in code | own work | own work |
| Terminal reference photos (`reference/alt/airport-terminal/`, 19 files) | purdue.edu airport/newsroom pages; listed per file in `sources.txt` | Purdue University (incl. Kelsey Lefever) | unknown (needs-clearance) |
| Terminal reference photos (Flickr) | flickr.com/photos/144923468@N08, flickr.com/photos/nina_pix; listed in `sources.txt` | Danielator36, Nina Haghighi | All Rights Reserved (needs-clearance) |
| Tower reference photos (`reference/alt/airport-tower/`, 9 files) | purdue.edu airport pages + Flickr; listed in `sources.txt` | Purdue University; Danielator36 | unknown / All Rights Reserved (needs-clearance) |
| Niswonger, SimCenter, hangar reference photos (`reference/alt/airport-*/`) | listed per file in each `sources.txt` | Purdue University and others | mostly needs-clearance |
| `airport-aircraft/archer-purdue*.glb`, `seminole-purdue.glb` (PA-28 base) | https://gitlab.com/flightgear/fgdata/-/tree/next/AI/Aircraft/pa-28 | David Megginson; AI model by Brett Harrison | GPL-2.0 |
| `airport-aircraft/cirrus-sr20.glb` (Cirrus SR22 AI model) | https://svn.code.sf.net/p/flightgear/fgaddon/trunk/Aircraft/Cirrus-SR22/AI/Aircraft/Cirrus-SR22/Models/ | Emmanuel Baranger, 2013 | GPL-2.0 |
| `airport-aircraft/citation-bravo.glb` | fgdata `AI/Aircraft/Citation-Bravo` | FlightGear contributors | GPL-2.0 |
| `airport-aircraft/crj200-united.glb` | fgdata `AI/Aircraft/CR2` | Ian (Yves) Tolosa, 2019 | GPL-2.0; United Express livery needs-clearance |
| `airport-aircraft/kingair-b200.glb` | fgdata `AI/Aircraft/beech-200` | Brett Harrison | GPL-2.0 |
| `airport-aircraft/oshkosh-arff.glb` (unused) | fgdata `Models/Airport/Vehicle/hoskosh-ti-1500.ac` | FlightGear contributors | GPL-2.0 |
| `airport-aircraft/da42.glb` (unused) | fgdata `AI/Aircraft/Diamond-Da42` | FlightGear contributors | GPL-2.0 |
| Purdue Motion P (aircraft tails, Hangar 4, Earhart sign wall; redrawn in canvas) | https://upload.wikimedia.org/wikipedia/commons/3/35/Purdue_Boilermakers_logo.svg | Purdue University | trademark, needs-clearance |
| Livery lettering | baked with macOS Arial (pixels only, no font shipped) | Apple / Monotype | baked raster; needs-clearance |

## Open items (wrap-up, 2 Dec 2026)

- Terminal: the planter box front edge still shows a dark strip under the magenta; the spill could hang further down the front face. The `at-sign-close` pose is the review shot; `term-signwall.jpg` is stale and could be replaced.
- Niswonger: add dark flashed headers to the addition brick, make the lobby glass bluer and more reflective, and find a pose closer to the 2016 entrance photo (the fence position differs).
- Hangar 4: verify the lattice spacing against a sharper aerial; the shaded back wall reads bluish in the aerial.
- SimCenter: no exterior photo; replace the generic brick wing if one turns up. Trace the stray yellow line near (−1790, 1185).
