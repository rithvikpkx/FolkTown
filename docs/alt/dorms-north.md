# dorms-north (alt/dorms-north)

Owen, Tarkington, Wiley Hall, Wiley Dining Court, Ford Dining Court and Cary Quadrangle, built to the third-west/WALC bar.

Shared code:
- `hotspots/lib/alt-dorms-north-hall.js` is the Owen/Tarkington/Wiley hall generator. It covers the wings, the stair towers, the lobby links, the centre block, the annexes and the site helpers.
- `hotspots/lib/alt-dorms-north-kit.js` holds the team's site materials, bikes, benches, dumpsters and parked cars.
- Ford, Cary and Wiley Dining build on the G5 kit (`lib/g5-farwest-kit.js`, read only), which supplies walls, windows, bars, roofs and the far buffers.
- Shot poses are in `tools/hifi-poses/alt-dorms-north.json` (prefix `dn-`). Comparison shots are in `docs/alt/shots/dorms-north/`.

Each building has these LOD levels:
- Near: full detail.
- Far: kit F buffers from 250 m, under 5k tris.
- Hidden: beyond 650 m (loader).

## Buildings

All three halls (generator) share the court-side details added after the coordinator's review of the eye-level court:
- A recessed centre entrance on the court face of the centre block, under a precast canopy with downlights, steel posts and a landing slab, and a concrete walk out to the court walks.
- Mulch beds with concrete mowing strips, foundation shrubs and yews either side of the entrance, two benches, a bike-rack pad and a trash can.
- A precast water table at grade along every block, link and annex face, broken at ground-level openings.
- Roof membrane (all team buildings) is light grey with darker lap seams and stains, instead of white.

| id | building | world centre | view (fast travel) | near tris | far tris |
|---|---|---|---|---|---|
| `owen` | Owen Hall | (-562, -552) | (-560, -470) | 42.3k | 262 |
| `tarkington` | Tarkington Hall | (-562, -366) | (-563, -455) | 41.7k | 386 |
| `wiley` | Wiley Hall | (-562, -262) | (-563, -177) | 46.3k | 381 |
| `wiley-dining` | Wiley Dining Court | (-571, -137.5) | (-637, -137.5), yaw -π/2 (from the plaza) | 15.6k | 252 |

### Wiley Hall (`wiley`)
- **Generator:** the hall generator, as the z-mirror of Tarkington. Footprint: GIS 290, snapped to the shared joint at z -306.66.
- **Building:** the stair flights run south. There are two lobby links: the lobby at z -258.4..-252.4 and the court link at -228..-223.4. Two one-storey annexes face the north lot.
- **Site:**
  - North parking court, shared with Tarkington, with stripes, curbs and dumpsters.
  - Lobby walks with chain posts, a pole light, a trash can and 0.85-scale spruces either side (photo: center entrance).
  - South court walks: the arc and the X crossing toward the dining court, with benches, lamps, picnic tables and a call box.
  - Bike racks on Jischke Drive and the east lawn.
- **Comparison rounds:** lobby (`dn-wiley-photo`), wing stair tower (`dn-wiley-wing`), centre block court face (`dn-wiley-court`, `dn-wiley-entry`), aerial, 400 m, far LOD.
- **Gaps:**
  - The centre-block interior is not modelled, so its doors are solid.
  - The spruces are generic.

### Wiley Dining Court (`wiley-dining`, new)
- **Footprint:** GIS 282. The window positions come from the GIS pier bumps.
- **Walls:** brick with a limestone base, pier bands, frieze and cornice.
- **N and S gable bays:** each has a segmental arched window (four lights under an elliptical arch, a stone arch band and a keystone), tall side windows, and a parapet gable. The gable has stepped shoulders, two stone bands, a vent slot and a finial.
- **West front:**
  - A limestone bow: six piers, five windows and a tall stone frieze.
  - Bronze door sections with sidelights and transoms, and low brick pavilions.
  - A west parapet gable with the limestone cross ornament (photo: Russell Street gable).
- **East:** a two-height service block with blind limestone panels and a dock with overhead doors.
- **Roofs:** a dark-grey shingle hip ring around a flat mechanical well, gabled N/S/W arms, and rooftop units.
- **Site:**
  - A circular brick-paver plaza with a tan border, and tan paver walks to Russell Street.
  - A mulched perennial bed between the west walks, with sedum and grasses.
  - Dark shoebox pole lights, benches, trash cans and a call box.
  - An east lot with parked cars.
  - The court's lawn trees.
- **Comparison rounds:** west plaza (`dn-wdc-west`), south gable (`dn-wdc-south`), NW winter (`dn-wdc-winter`), east dock (`dn-wdc-east`), aerial, 400 m, far LOD.
- **Gaps:**
  - No interior; the doors are solid.
  - The east block's two heights are inferred from one photo.
  - The roof shingle is a reused CC0 wood-shingle texture tinted dark grey.
  - The cars are low-poly stand-ins.

## Assets

No new external files were added by this team so far. All textures are already in the repo and recorded in `docs/assets.md`:
- `hifi/g5-farwest/bricks085`, `concrete034`: ambientCG, CC0.
- `hifi/cary-quad/roof.jpg` and `roof_n.jpg`: Poly Haven `roof_slates_02`, Rob Tuytel, CC0.
- `walk/pavers`, `concrete`, `asphalt` and `grass` albedos: see `docs/assets.md`.
- Mulch and far-LOD facade textures are drawn on a canvas in code.

Reference photographs are used for comparison only and are not shipped. The source URL, author and licence of each are listed per building in:
- `reference/alt/owen/sources.txt`: Purdue Housing, Purdue Exponent, Esri aerial. All needs-clearance.
- `reference/alt/tarkington/sources.txt`: Purdue Housing, Purdue Exponent, Esri aerial. All needs-clearance.
- `reference/alt/wiley/sources.txt`:
  - Purdue Housing, Scholer Corporation, Purdue News Service, Purdue Exponent, Flickr (sajidmc) and Esri: needs-clearance.
  - Flickr agius: CC BY 2.0.
- `reference/alt/ford/sources.txt`: Scholer Corporation, Flickr (woody86, studentlifeatpurdue), Purdue Exponent, Esri. All needs-clearance.
- `reference/alt/cary-quad/sources.txt`: Purdue Exponent, Flickr, Purdue Housing, Esri. Needs-clearance unless marked otherwise there.
