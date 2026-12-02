# armory: Purdue Armory (exterior rework)

Robert Frost Daggett, 1918. The module is `hotspots/armory.js` (kit `lib/g3-southwest-kit.js`). Centre is world (-187,-81). The front block faces south onto Freedom Square at z -36.4. The drill hall runs north to the stepped gable at z -125.7. This round is exterior only. The drill-hall interior, the doors, `navOpen` and `interiorBoxes` are kept as they were.

## Built
- **Front block.** Two storeys, 11 bays, brick on a limestone water table:
  - Ground floor: rectangular multi-pane windows with a diamond lozenge over each one.
  - Upper floor: round-arched windows with keystones.
  - Parapet panels and coping.
  - Central limestone arch with an iron balcony, urn planters with conical evergreens, the HONOR flagpole, and the FREEDOM / SQUARE pillars with the iron rail.
- **Drill hall.** Buttressed brick aisle walls with ribbon windows, plus the stepped north gable with its big semicircular window. The clay-tile gable roof has a ridge clerestory monitor.

## Rounds
1. **Baseline vs photos 01, 03, 04 and 05.** Problems found:
   - The front-block windows read as opaque cream panels.
   - The east tile slope rendered black.
   - The ribbon windows had no glass.
   - White bars stuck up through the roof.
   - The brick was too dark and flat, so the whole thing looked cartoonish.
2. **Fixes:**
   - Windows: `parallaxGlass` for the sash windows, with a room depth, a low lit factor and a few blinds. The interior headhouse walls are inset 0.5 m. Before, they sat in front of the 0.22 m-deep glass, which is why the windows read as cream.
   - The ribbon windows and the north aisle got a tinted `clearGlass`.
   - The east roof slope winding is fixed.
   - The truss chords now stop at ±13, so they no longer poke through the tiles.
   - The brick is lighter and redder (0x944e40 to 0xb86e5c), toward photos 01 and 04.
   - Photo 05 shows the ridge monitor as a white louvred band, so it now has white louvre blades every 0.24 m and a top fascia.
3. **World checks** (`w-army-*`):
   - Blinds were cut from 0.45 to 0.2, because the sash glass looked noisy at distance.
   - The afternoon sun (az 235, el 19) leaves the east slope in full shadow, and it read almost black from the air. A faint sky fill is now added, emissive using the tile map itself so the tile texture still shows.
   - The far LOD shows the monitor as a white box with a metal gable roof, in place of a grey slab.

4. **Coordinator critique of `armory-sq`:**
   - The brick read as a flat, uniform orange-red. It now uses the darker, varied Poly Haven `red_brick` set (via `hifi/wetherill/brick`) with its normal and roughness maps.
   - The bare lawn now has six mature shade trees from the shared campus tree system (`buildWalkTrees`) on both sides of the walk.
   - The separate shrubs at the base are now a continuous clipped low hedge.
   - The plain rail fence is now decorative black iron: square posts with collars and ball finials, top and bottom rails, and pickets with spear tips.

## Stats
- Near: 30.0k tris (the fence pickets and finials added about 7.5k), of which 9.7k are interior; 41 draws. The trees are instanced by the shared tree system.
- Far: 72 tris, 9 draws.
- Textures: shared kit and pbr files only. Nothing new is downloaded. The brick is `hifi/wetherill/brick-*` (Poly Haven red_brick, CC0).

## Shots
Comparison shots are `docs/alt/shots/academic-eng/armory-*.jpg`. Each is a real photo beside an in-game frame.

## Reference photos
These are in `reference/hifi-v2/exteriors/armory/`, with sources in `reference/hifi/armory/SOURCES.md`.

| photo | source | licence |
|---|---|---|
| 01 front block + flagpole | Purdue newsroom | needs-clearance |
| 02 arched entry + balcony | Purdue collections | needs-clearance |
| 03 Freedom Square pillars | courthouselover (Flickr) | all rights reserved, needs-clearance |
| 04 SE end bay | vaxomatic (Flickr) | CC BY 2.0 |
| 05 north stepped gable | artistmac (Flickr) | CC BY-SA 2.0 |
| 07 street, autumn | BoilerMap (Flickr) | all rights reserved, needs-clearance |

Photo 06 is the UW-Madison Red Gym, not the Purdue Armory, so it is excluded.

## Gaps
- **Windows.** The sashes are a uniform muntin grid. The real windows are 3-part, with a 6-over-6 centre and 4-over-4 sidelights.
- **North gable.** It is in shade all afternoon and reads dark from Stadium Ave.
- **Corner crests.** The carved crests on the corner piers are plain stone blocks.
- **East slope.** It still reads darker than the west slope at the default time of day.
