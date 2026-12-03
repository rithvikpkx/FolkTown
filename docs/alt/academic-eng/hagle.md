# hagle: Hagle Hall (Purdue Bands & Orchestras, Browning Day 2022)

The module is `hotspots/hagle.js` (kit `lib/alt-academic-eng-west-kit.js`). It replaces OSM way/960201468. Hotspot centre is world (-404.85, 20.9). The building sits on the SE corner of 3rd St and N. Russell St; the hero view (`view`, `?at=hagle`) is photo 01's spot across the triangle-paver raised intersection at (-431, -7) looking at the drum.

## Built
- **NW limestone drum** (centre (-414.4, 14.9), r 4.85 m): an 8-column silver curtain wall from 205° to 310° with clear glass on the ground floor (lit lobby, terrazzo, the World's Largest Drum inside), stone flanks with narrow windows, limestone coping, low shrub bed round the base.
- **Prow roof plane**: a thin dark plane that rises to a sharp prow over the drum, light soffit with downlights, glass clerestory between the drum coping and the soffit.
- **3rd St wing (north)**: red brick on a limestone base, limestone belt and frieze bands, grouped dark-framed windows, storefront glass on the ground floor, the full-height glazed entry strip with the grey HAGLE HALL canopy, planting beds and street trees.
- **Russell St face (west)**: banner block ("TAKE YOUR NEXT SMALL STEP"), carved limestone panel, slot canopies, ornamental grass beds.
- **South and east faces**: windows on L2 and L4 only (blind L3 rehearsal floor with corbelled courses), grey service doors, louvred service enclosure, east stair slot, concrete service apron with bollards, bike racks and a blue-light phone.
- **Site**: the triangle-paver field of the 3rd & Russell intersection (one canvas texture, only the dark down-pointing triangles drawn, as in photo 01), walks, white fluted planters, lamps.
- **Far LOD**: brick box with limestone base, drum, glass bands, roof, banner block.

## Rounds (all in game, `?at=hagle&tod=noon`, poses in `tools/alt-academic-eng/west-world-poses.json`)
1. **Baseline vs photos 01, 06, 07, 08.** The structure matched. Problems: the hero camera stood too far west; the drum glass was near black; the brick read dark and purple; the paver field read as a white lattice; the SE corner sat in a lawn behind a mature street tree.
2. **Fixes:** camera moved to (-431, -7); paver texture now draws only the dark down-pointing triangles with a thin margin, which is what photo 01 shows; brick palette lighter and warmer; drum glass lighter.
3. **SE apron:** a concrete apron along the south face and round the SE corner, bollards, and `clear` polygons over it so region trees and furniture do not stand in it (photo 08).
4. **Drum glass:** still read grey under the hazy game sky. It now has a blue body colour, a little metalness so the reflection takes the tint, and a faint blue emissive floor, so it reads as the blue glass of photo 01. The 3rd St glazed strip got the same treatment, milder.

## Stats
- Near: 13.2k tris (counted in game from the hotspot group); the four young street trees come from the shared tree system.
- Far (beyond 250 m): 105 tris.
- Textures: canvas textures generated in code (brick, limestone, triangle pavers, sidewalk), at most 1024 px. Nothing downloaded.

## Shots
`docs/alt/shots/academic-eng/hagle-*.jpg`: `hagle-nw-sbs` (photo 01), `hagle-russell-sbs` (06), `hagle-west-sbs` (07), `hagle-se-sbs` (08), each real photo on the left and the in-game frame on the right; `hagle-aerial` and `hagle-far` (far LOD from about 280 m).

## Reference photos
In `reference/alt/hagle/` with `sources.txt`. Browning Day project photos (01 to 04), a Purdue Bands photo (05), Google Street View stills 2026 (06 to 08), Purdue tour photo. All `needs-clearance`.

## Gaps
- The game's noon sky is paler than photo 01's, so the glass will never be as saturated as the photo.
- The yellow "THANK YOU!" banner on the drum in photo 01 is temporary and is not modelled.
- The hero camera stands on a small grass island where the photo has a sidewalk; that is the base campus ground, not the hotspot.
