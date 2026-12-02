# dsai: Hall of Data Science and AI (formerly Schleman Hall)

Module `packages/saltline/src/campus/hotspots/dsai.js`, generated in code. OSM way/117146492, loader centre about (−65.7, −188.9).
Fast-travel view from the SE walk at W(−12,34) facing the 2024 entrance. Status: at bar (3 rounds).

## What was built
Local frame (s, t) aligned with the walls, world = O + s·U + t·V.
- The 1930 Pharmacy wing (s 0–43.5, t 0–17.6): brick with limestone quoins, stone base and belt course, flat-arch lintels, a hipped
  clay-tile roof with deep bronze-guttered eaves, and two arcaded brick chimneys.
- The 1987–90 U addition: the NW bar, the SW wing, the SE blocks and the cross wing. All are 3 storeys under hipped tile roofs, built
  as a union of hip rectangles.
- A 1-storey infill under a flat roof, and the 1-storey east block whose roof is the green-roof terrace (pavers, sedum beds, red rail).
- The 2024 entrance: a black louvred portal, a white canopy and a storefront in the NW bar beside the 1930 wing.
- Site: walks and plaza in light scored concrete, planters, picnic tables, Purdue lanterns, summer trees via `buildWalkTrees`.
- Far LOD (beyond 250 m): flat atlas walls and hip roofs.

## References
`reference/alt/dsai/sources.txt`: the MSKTD architect photo of the SE entrance (all rights reserved, needs-clearance), JMoga11's
green-roof photos on Commons (CC BY-SA 4.0), OSM, and the Esri ortho (scratch only, not committed).

## Rounds (photo vs render)
1. In-game world shots: glass read too light and blind-filled, and the plaza paving too dark.
2. Parallax glass darkened (colour 0x4c5a66, low lit fraction, few blinds). New light concrete texture with 2 m score joints for walks
   and the plaza.
3. Brick lifted to the warmer, lighter red of the MSKTD photo (0xbf8a76), sedum recoloured to the bright lime greens of the JMoga11
   photos, picnic tables darker. `dsai-photo-sbs.jpg`, `dsai-roof-sbs.jpg`, `dsai-aerial.jpg`.

## Stats
near 32.1k tris / 27 draws; far 164 tris / 8 draws; 94 solids. No new texture files (canvas textures plus shared WALC textures).

## Gaps
- The world team's road network brings asphalt closer to the entrance than the photo shows (the real forecourt is all concrete).
- Interior behind the storefront is the parallax glass only.
- The chimneys and the 1930 cornice are simplified (no dentils).
