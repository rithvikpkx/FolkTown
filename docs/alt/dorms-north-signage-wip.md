# dorms-north storefront signage: plan notes (done)

Built on 2026-12-05 as `dn-signage.js`. See "Storefront signage" in `docs/alt/dorms-north.md` for what shipped. The notes below are the plan as approved.

The coordinator approved the list (A + B + C + D). Positions come from OSM POIs via Overpass on 2026-12-05 (`.scratch/sign/poi.json`, `.scratch/sign/poi.py`), projected with LAT0 40.42728706, LON0 −86.91406754, KX 84666.5, KZ 111195.1.

## Approved list
- A, my dn-cover-downtown footprints:
  - Harry's Chocolate Shop: 116427236 W end (423,386), painted wall sign plus blade.
  - Von's: 116427236 (431–458,388).
  - Mad Mushroom Pizza: 116427224 (427,356).
  - Target: 300 W State, in the Muinzer Building. The OSM node (501,356) sits in a gap; check the frontage before placing.
  - Greyhouse Coffee: 71497514 (525,346).
  - ampm: 116427239 (577,359).
  - Fiesta Mexican Grill: 302408404 (618,322).
  - Noodles & Company: 302408404 (617,358).
  - Maru Sushi: 302408404 (618,306).
  - Einstein Bros. Bagels: 71497505 (495,245).
- B: Panera Bread, Wabash Landing #1 (1122,690), in dn-cover-riverfront.
- C, generic massing (ctx-massing walls sit one quad per footprint edge on the collider ring):
  - Jimmy John's 116427223 (479,390)
  - Chipotle 71497490 (584,407)
  - Chase 116427263 (546,388)
  - McDonald's 116427228 (785,522)
  - Panda Express 71497488 (533,288)
  - Triple XXX 116427250 (732,509)
  - Starbucks 116427262 (972,631)
  - Potbelly 107141384 (499,305)
- D: Raising Cane's, on ctx-b-rise 604071163 (624,480). Decal only; don't edit context's file.
- Dropped:
  - Vienna Coffee House: closed.
  - Brother's and Red Mango: doubtful.
  - Walgreens/CVS, Five Guys, Basil Thai: not in OSM here.
- Checked open (web, 2026-12): Potbelly, Einstein, Noodles, Maru, Fiesta.

## Plan
- One atlas, 2048×1024 or smaller, with 512×128 cells. Chain logos come from Commons PNG thumbs (search started: Chase logo 2007.svg, Jimmy John's (logo).svg, …). Local names use PIL text. Record everything in assets.md as needs-clearance (trademark).
- New module dn-signage.js. Decal quads 2 cm proud of the face, one merged mesh and material per block, no colliders.
- Night: add `nightSign(m)` to hotspots/lib/glass.js on the shared KG_NIGHT uniform (emissiveMap = atlas, multiplied by uKgNight·k, kept dim). No recompile on toggle.
- Shots: Chauncey/State and the Triple XXX/McDonald's corner, day and night, with before/after draws.
