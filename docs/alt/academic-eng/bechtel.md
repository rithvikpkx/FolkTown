# bechtel: Bechtel Innovation Design Center (Shive-Hattery 2017)

The module is `hotspots/bechtel.js` (kit `lib/alt-academic-eng-west-kit.js`). It replaces OSM way/693623661. Hotspot centre is world (-401.9, -26.6) (ring x -418.7..-382.2, z -43..-9.3), on the NE corner of 3rd St and N. Russell St, across 3rd St from Hagle Hall. The hero view is photo 01's spot at (-432, 4). The walk-in High Bay Makerspace and mezzanine interior from the earlier pass are kept as they were; this round is exterior only.

## Built
- **3rd St face**: three storeys of curtain wall over a charcoal storefront base, the BECHTEL INNOVATION DESIGN CENTER sign band, slatted light shelves at the upper transoms, three tiers of sunshade louvres wrapping the SW corner, canted silver cornice, glass vestibule with charcoal portal.
- **Russell St face**: bright silver composite rainscreen in 2.0 × 1.33 m panels with dark reveals and staggered charcoal glass slots, clerestory ribbon, NW brick block.
- **North**: brick block, horizontal-rib corrugated rooftop screen, corrugated service enclosure, bike racks.
- **East end**: silver column, full-height glass reveal slot, SE brick return with the tall stair window, hydrant and blue-light phone.
- **Site**: the 3rd St sidewalk now runs to the beds with young locusts in it; Russell St sidewalk with a red-leaf shrub bed against the silver wall and young lindens; ornamental grass bed along the storefronts.
- **Far LOD** kept from the earlier pass.

## Rounds (in game, `?at=bechtel&tod=noon` or `?at=hagle`, poses `b01`..`b06`, `b-aerial`)
1. **Baseline vs photos 01 to 06.** Problems: mature region street trees stood in front of both faces; the silver rainscreen read sky blue (too metallic); the slots read blue instead of charcoal; the upper curtain wall was too see-through against the reflective grey of photo 06; brick too dark; the b06 camera was blocked by a lamp.
2. **Fixes:** rainscreen metalness 0.45 to 0.18; slot glass charcoal with few lit rooms; curtain-wall clear glass more opaque and reflective (alpha 0.3 to 0.85, env 2.1); lighter brick; four young street trees of the photos' size; `clear` polygons over the 3rd St and Russell St verges so the mature trees go; b06 camera moved.
3. **Ground:** the grass verges became sidewalk (photos 01, 03, 06) and the west wall got its red-leaf shrub bed.
4. **Shrub bed:** box shrubs read as toy blocks; now rounded clumps in one muted red-brown.

## Stats
- Near: 14.8k tris including the walk-in interior (counted in game from the hotspot group); trees from the shared tree system.
- Far (beyond 250 m): 90 tris.
- Textures: canvas textures generated in code (seam panels, corrugated screens, brick), at most 1024 px. Nothing downloaded.

## Shots
`docs/alt/shots/academic-eng/bechtel-*.jpg`: `bechtel-main-sbs` (photo 01, dusk photo against a noon frame), `bechtel-west-sbs` (03), `bechtel-east-sbs` (05), `bechtel-wall-sbs` (06), each real photo left and in-game frame right; `bechtel-aerial`.

## Reference photos
In `reference/alt/bechtel/` with `sources.txt`: Purdue tour photo (01) and Google Street View stills 2026 (02 to 06). All `needs-clearance`.

## Gaps
- Photo 02 shows the SW corner as a taller glazed box over the corner doors; the model wraps the 3rd St curtain wall round the corner over the charcoal base instead. Close at walking distance, but not exact.
- The only hero photo (01) is at dusk with every room lit; the noon frame cannot match its colour.
