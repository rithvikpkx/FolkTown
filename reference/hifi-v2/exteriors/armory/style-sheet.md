# Purdue Armory (`armory`) — Exterior v2 Style Sheet

- **World Position & Orientation (Compass Verification!):** Plan centre `(-187, -81)` (OSM `way/117147171`), located immediately east of Lawson CS Building along the north side of **Third Street**.
  - **CRITICAL ORIENTATION NOTE:** Confirmed via OSM footprint, `packages/saltline/src/campus/hotspots/armory.js`, and site photos: the 2-story **main front block** (round-arched limestone entrance, iron balcony, `"FREEDOM SQUARE"` brick gate pillars, and `"HONOR"` flagpole) faces **SOUTH (`+Z`, `z = -36.4`)** onto Third Street! The massive barrel-like **clay-tile drill hall** extends straight **North (`z = -52.0..-125.7`)** with its **stepped-parapet rear gable & giant semicircular arched window facing NORTH (`-Z`)** toward Stadium Ave, and its long **12-bay buttressed brick aisle walls facing EAST (`+X`) and WEST (`-X`)**. *(Any interior portal alignment must attach to the South front doorway at `x = -187.0, z = -36.4` and the North/East/West drill-hall doors accordingly.)*
- **Reference vs v1 Shot:** Compared against `docs/hifi/shots/final/armory.jpg`.

## Saved Reference Files & Compass Faces Shown

| File | View / Compass Face | Key Details Captured |
|---|---|---|
| `01-south-front-block-flagpole.jpg` | Full South front block & flagpole from Third St (Purdue News) | 11-bay symmetrical 2-story dark red-brown brick Georgian Revival front block (`51 m` wide), centered round-arched limestone doorway, wrought-iron balcony, white flagpole on `"HONOR"` stone plinth, stepped brick gable rising behind |
| `02-south-arched-entry-balcony-detail.jpg` | Ground-level 0–6 m South main doorway & balcony closeup (Purdue Archives) | **Hero doorway reference:** rusticated carved Beaux-Arts/Georgian Indiana limestone round arch with **triple-scroll keystone**, deeply recessed dark-bronze vestibule inside arch, **ornate black wrought-iron balcony with central crest medallion**, 3-part cream-sash arched upper window, **diamond limestone lozenges** centered above every ground-floor triple window, twin conical evergreens in round stone urn planters |
| `03-south-freedom-square-pillars.jpg` | South axial approach through Freedom Square pillars (Flickr) | Twin square brick gate piers with stepped limestone caps & recessed `"FREEDOM"` / `"SQUARE"` tablets framing the central concrete walkway, low black bollard-and-chain/rail lawn border |
| `04-southeast-end-bay-arched-windows.jpg` | SE corner bay & East flank transition (Flickr) | Corner brick pilasters with carved limestone military crest medallions, cream-painted multi-pane 6-over-6 ground windows & round-arched upper windows with radiating stone voussoirs & keystones |
| `05-north-drill-hall-stepped-gable.jpg` | North rear drill hall stepped gable & clay-tile roof (Flickr) | Monumental `18.4 m`-tall stepped brick gable parapet with limestone kneelers, sloped coping & apex block, **enormous semicircular multi-pane mullioned gable window**, pale orange-red clay-tile gable roof & continuous white louvered ridge monitor |
| `06-southwest-oblique-wide-massing.jpg` | SW oblique wide massing across campus (Flickr) | Full silhouette relationship of the 2-story South front block, tall stepped-gable drill hall behind, and west brick flank |
| `07-south-street-autumn-arch-entry.jpg` | South facade oblique along Third St sidewalk (Flickr) | Street-level scale, mature trees, brick tone, limestone water table & rectangular parapet panels |

## Elevation Breakdown (S / N / E / W)

Designed by Robert Frost Daggett (completed 1918, Georgian Revival / Military Drill Hall):

- **South Main Front Block (`z = -36.4`, width `51.0 m` [`x = -212.5..-161.5`], height `9.0 m` parapet):**
  - **Symmetrical 11-Bay Composition (`5` bays West + `1` central entrance bay + `5` bays East):**
    - Clad in rich dark variegated red-brown Flemish-bond brick (`#703A33`) resting on a crisp `~1.0 m` smooth buff-limestone water table (`#DCD4C3`) with basement window wells.
    - **Ground Floor:** Each flanking bay holds a wide **3-part cream-painted multi-pane rectangular window** (`6-over-6` center sash flanked by narrower `4-over-4` sidelights, `02-south-arched-entry-balcony-detail.jpg`) with projecting smooth limestone sills and a **small buff-limestone diamond lozenge inlay** centered in the brickwork directly above each lintel!
    - **Second Floor:** Each flanking bay holds a **wide segmental/round-arched cream-painted 3-part window** with a projecting limestone sill course, brick-and-limestone impost blocks, and radiating limestone arch keystones.
    - **Parapet & Corner Piers:** Continuous limestone frieze/cornice band topped by a red-brick parapet with recessed rectangular stone-framed panels (`1` per bay) and continuous limestone coping; wide corner brick piers carry **carved limestone military insignia shields/crests** (`04-southeast-end-bay-arched-windows.jpg`).
  - **Drill Hall Gable Rising Behind (`z = -52.0`):** Steps upward behind the `9.0 m` front block to `~19.4 m` apex in red-brown brick with sloped limestone gable coping, shoulder steps, and apex capstone.
- **North Rear Drill Hall Gable (`z = -125.7`, width `51.0 m`, apex `~19.4 m`, `05-north-drill-hall-stepped-gable.jpg`):**
  - Sweeping monumental stepped brick gable parapet with multi-step limestone kneelers, sloped stone coping, and raised central apex block.
  - Pierced high in the center by an **enormous semicircular-arched multi-pane steel industrial drill-hall window** (`~16 m` wide × `~8 m` tall) flooding the cavernous interior drill floor with north light.
  - Lower ground zone houses recessed utilitarian double-door service/drill-hall exits and ribbon windows under the low aisle eaves (`~4.9 m`).
- **East & West Long Drill Hall Aisles (`x = -161.5` and `x = -212.5`, `z = -52.0..-125.7`, `73.7 m` long):**
  - Sweeping **pale orange-red clay-tile gable roof** (`slope 0.53`, ridge `18.4 m`) dropping all the way down to **`~4.9 m` side aisle eaves**, crowned along almost its entire `67 m` ridge by a **continuous white-painted louvered clerestory roof monitor** (`05-north-drill-hall-stepped-gable.jpg`).
  - **12 structural bays** divided by projecting brick buttress piers with limestone weather-caps, enclosing wide multi-pane clerestory/ribbon windows and intermittent recessed brick side service exits/annexes.

## Ground-Level (0–6 m) Doorway & Entrance Spec

- **Primary South Main Entrance (`x = -187.0, z = -36.4`, centered in Bay 6 of the 11-bay front block, facing `+Z` toward Third St):**
  - **Surround (`02-south-arched-entry-balcony-detail.jpg`):** Deeply moulded **carved Indiana limestone round archway** (`~3.4 m` wide × `~4.4 m` high) with rusticated stone jamb piers, beaded archivolt, and a bold **sculpted triple-scroll keystone** supporting a projecting limestone balcony cornice slab (`y ≈ 4.6 m`).
  - **Balcony Above:** Delicate **black wrought-iron balustrade** (`y = 4.6–5.5 m`) with decorative scrollwork and a centered forged oval crest medallion, framing the cream-painted 3-part arched 2nd-floor window directly behind it.
  - **Doors & Threshold:** Inside the `~1.8 m`-deep shadowed arched vestibule sit **recessed dark-bronze double glazed entrance doors** with arched transom fanlight (`2` shallow limestone steps / level walk apron), flanked immediately outside the archway by **two neatly trimmed conical evergreens in low round concrete/stone urn planters** and classic globe wall sconces (`02-south-arched-entry-balcony-detail.jpg`).
  - **Foreground Civic Forecourt (`03-south-freedom-square-pillars.jpg`):** Axial paved concrete entry walk framed by the twin square red-brick **`FREEDOM` / `SQUARE`** gate pillars with stepped limestone caps and bronze tablets, black post-and-rail lawn border, and the tall white tapered **U.S. Flagpole on its carved `"HONOR"` limestone plinth** just west of the walk (`01-south-front-block-flagpole.jpg`).
- **Secondary East, West & North Drill Hall Doors:**
  - Recessed utilitarian painted-metal/glazed double exit doors positioned on the East/West end bays of the front block (`z ≈ -44`) and centered on the North drill-hall rear wall (`x = -187, z = -125.7`).

## Top 5 Concrete v2 Upgrades vs `docs/hifi/shots/final/armory.jpg`

1. **Upgrade the South arched doorway, triple-scroll keystone, ornate iron balcony & flanking urn planters (`02-south-arched-entry-balcony-detail.jpg`):** In `armory.jpg`, the main entrance arch looks like a plain smooth horseshoe with a tiny dark railing and blank black hole inside. Sculpt the rusticated limestone jambs, bold triple-scroll keystone, intricate scrolled black wrought-iron balcony with central crest, visible recessed double doors inside the deep vaulted vestibule, globe wall sconces, and twin conical evergreens in round stone urns!
2. **Replace blocky thick white window crosses with fine cream-painted 3-part Georgian muntins & add diamond limestone lozenges:** In `armory.jpg`, every window has chunky `+` bars; replace them with delicate **cream-painted (`#E7E2D2`) 3-part multi-pane sashes** (`4-over-4` / `6-over-6` grids + delicate radial fan muntins in the arched upper windows) and add the signature **limestone diamond lozenges** centered above every ground-floor window (`02-south-arched-entry-balcony-detail.jpg`).
3. **Replace cartoonish dark-green triangle foundation bushes & remove sidewalk sparkles:** In `armory.jpg`, identical pointed dark-green triangles march across the entire front wall and glowing yellow sparkles dot the concrete walkway. Replace with low organic dark-green groundcover/ornamental grasses in mulched beds (`02-south-arched-entry-balcony-detail.jpg`) and clean scored concrete paving.
4. **Add multi-stepped limestone gable parapet kneelers & huge North semicircular drill-hall window (`05-north-drill-hall-stepped-gable.jpg`):** Upgrade the simplified 1-step rear/front drill hall gable in `armory.jpg` to the authentic multi-stepped stone-coped gable silhouette with detailed `16 m`-wide semicircular steel mullioned north window and crisp white louvered rooftop ridge monitor.
5. **Refine FREEDOM SQUARE brick gate pillars, `"HONOR"` flagpole plinth & corner military shields:** Give the twin gate pillars crisp carved `"FREEDOM"` / `"SQUARE"` limestone tablets and tiered caps (`03-south-freedom-square-pillars.jpg`), sharpen the carved `"HONOR"` granite/limestone flagpole plinth, and add sculpted limestone military crest reliefs on the front-block corner piers (`04-southeast-end-bay-arched-windows.jpg`).
