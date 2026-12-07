# me: Mechanical Engineering (1930 building + Gatewood Wing 2011)

Module `packages/saltline/src/campus/hotspots/me.js`, helpers `lib/alt-academic-eng-me-kit.js` (polygon hip roof with a flat top
cut, crease caps, gable roof, oblique frame). OSM way/158307862, loader centre ~(89.7, −111.7), base −0.24. Fast-travel view from
the Engineering Mall walk at W(66,143) facing the 1930 arch entry. Status: at bar (3 rounds).

## Ring (world x,z)
[[62.9,-112.6],[66.2,-108.5],[64.1,-106.8],[62.3,-109],[46.9,-96.3],[42.4,-92.7],[42.7,-74.9],[88.8,-66.8],[89.6,-71.1],[94.1,-70.4],[94.7,-74.7],[99.4,-73.9],[103.8,-73.2],[104.2,-76.8],[114.5,-85.1],[115.5,-83.8],[119.3,-86.9],[126.9,-77.6],[129.3,-79.5],[131.4,-76.9],[135.4,-80.1],[136.9,-77.5],[144.1,-78.8],[142.9,-90.7],[113.3,-127.9],[118,-131.7],[147.3,-94.7],[158.8,-104.2],[129.6,-141.3],[130.5,-142],[117.6,-157.6]]

## What was built
Frames: st (Stadium-Mall grid, U = NW, V = NE) for the 1930 ranges; GF along the Gatewood south front (~10° off world x).
- OLD, the 1930 NW range on the Engineering Mall (s 30.8..46.8, t 120.2..191, 71 × 16 m): red-brown brick, 4 window rows, limestone
  grade course, water table 3.2–3.6, stringcourse 11.4–11.7, frieze + modillion cornice at 15.2–16; 25 bays with pavilion pilasters;
  limestone round-arch entry at bay 12 (springing 5.2, keystone, MECHANICAL ENGINEERING lintel, fanlight with radial bars, steps
  and cheek walls), medallion above at floor 3; red tile hip roof (28°) to a flat dark top at 19.2 with copper ventilators and a stack.
- Gatewood Wing: NW wing on the s = 44.4 line with the 2-storey limestone arch (imposts, transom lintel, brick tympanum with a
  small window) and the "2011" stone; west block; big hip-ring block on the WALC walk. Brick with limestone base, 4.1–4.5 band,
  floors 2–3 in recessed brick panels, sill band 12.1, top windows, dark metal cornice 15.6–16.4, terracotta hips round white wells.
- MID: 3-storey connector/east entrance block (flat 13) with the Hollander atrium glass gable and the sloped glazing along the big
  block's north side, rooftop units.
- Shops: gable range (eave 12, ridge 15, steel sash windows), NE flat block (8 m, clerestory monitor to 10.6), link closing the
  service alley, the 4 m low block.
- Site: NW lawn, mall-side walk 6 m out with entry aprons, yew beds, Gatewood south planting strip and walk, west walk, east lane,
  Purdue lanterns, benches, bins, bike racks, 11 summer trees via `buildWalkTrees`.
- Far LOD (beyond 250 m): bay-atlas walls, same hip/gable roofs, cornice sweeps.

## Rounds (photo vs render)
1. First render: roofs, rings and wings joined without gaps; Gatewood camera sat inside the corner oak (moved), name lintel text
   overflowed (fixed), 1930 roof too steep against the postcard (33° → 28°).
2. Postcard 77514: arch too short; springing raised 4.6 → 5.2 so the arch reaches the top of the floor-2 windows as drawn. East
   side, alley and in-game mall/entry/south views checked; the WALC and fountain modules meet the clear zones cleanly.
3. Alh225 2024 photo: Gatewood glass read light grey (blind panes); tinted darker. `me-gatewood-sbs.jpg`, `me-postcard-sbs.jpg`.

## Stats
near 32.2k tris / 31 draws; far 239 tris / 9 draws. Shared WALC/walk textures only, no new assets.

## Gaps
- The postcard shows the arch entry about a third of the way along the front; the Esri ortho apron puts it at the centre, which
  is what is built.
- Gatewood windows use the shared muntin atlas; the real ones are plain dark glass with a single mullion.
- Walk-in interior (Hollander atrium, east entry, lecture hall): see `interiors.md`. American Railway Building (way/932253994) is a separate building, not built.
- Downspouts, roof gutters and the shops' rooftop clutter are not modelled.

## References
`reference/alt/me/` (sources.txt): Alh225 2024 Gatewood photo (CC BY-SA 4.0), Tichnor Brothers postcard 77514 (public domain),
EngineeringMall.jpg (public domain), Engineering Fountain set (Herzog CC BY 4.0, others). Esri ortho crops for plan (not committed).
