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
- A rotating beacon on a lattice tower, at 12 rpm.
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

## Assets

| Asset | Source | Author | Licence |
|---|---|---|---|
| Aeroways, buildings, fences | OpenStreetMap via the OSM API | OSM contributors | ODbL |
| Ortho imagery (measurement, field mask) | IGIO / IndianaMap 2023 statewide orthoimagery | State of Indiana | public domain / CC0 |
| `det-concrete.jpg` | https://ambientcg.com/view?id=Concrete042A | ambientCG (Lennart Demes) | CC0 |
| `det-asphalt.jpg` | https://ambientcg.com/view?id=Asphalt026C | ambientCG (Lennart Demes) | CC0 |
