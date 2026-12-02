# bhee: Max W & Maileen Brown Family Hall of Electrical Engineering

OSM way/158307860, LiDAR 18.6 m. Code is in `hotspots/bhee.js` with its kit in `hotspots/lib/alt-academic-eng-bhee-kit.js`, which MSEE shares. Poses are in `tools/hifi-poses/alt-academic-eng-bhee.json`: bhee-front, front-wide, north, mall, sw, se, aerial, aerial2, far, farq and historic.

## What is built
- **Plan.** The frame is O = west corner (130,-168.3) on the diagonal mall grid, and the world centre is about (178,-150). The Esri ortho gives a U of four-level wings with red tile hip-on-flat roofs. The eave is at 15.95 m and the flat tops at 18.6 m.
  - NW wing on the mall
  - NE wing on Northwestern Ave
  - a deeper SE wing
  - the high-voltage lab block filling the U's mouth, with a service annex
  - a courtyard skylight
  - a three-storey SE annex, joined by a link and a glazed entry pavilion facing the ME plaza
- **Front facade** on Northwestern Ave, matched to the 2025 Purdue ECE "century" photo:
  - Flemish-bond red-brown brick
  - limestone base and water table
  - brick pilasters on 3.45 m bays with limestone caps
  - an incised ELECTRICAL ENGINEERING frieze, an attic storey, and a dark green copper dentil cornice
  - black steel 3x4-light windows, some with AC units
  - three limestone door surrounds, with the white MAX W AND MAILEEN BROWN FAMILY HALL letters. They were moved forward 0.2 m in round 3 so the pilasters no longer hide them.
- **Site:**
  - beds of clipped shrubs and conical evergreens
  - a low black fence, Purdue lamps, bike racks, benches and street trees
- **LOD:** the near model is used within FAR = 260 m. Beyond that is a 146-tri far massing with a baked facade texture. `?far=1` forces the far model.
- **`view`** for fast travel: fr.P(88,34.7).

## Rounds
Rounds 1 to 3 were rendered in the demo harness against `reference/alt/bhee/century-bhee.jpg`. Round 3 is `docs/alt/shots/academic-eng/bhee-front-sbs.jpg`, with an aerial (`bhee-aerial.jpg`) and a far view at about 400 m (`bhee-far.jpg`).

## Stats
| model | tris | draws |
|---|---|---|
| near | 41.3k | 33 |
| far | 146 | 7 |

The module adds no textures of its own. It uses shared, procedural canvas textures.

## Gaps
- In the photo, the top-floor windows are a little larger relative to the brick, and the brick is greyer, with more contrast.
- No close photos of the SE annex, the HV lab block or the courtyard. These are built from the ortho and LiDAR only.

## Assets
There are two Purdue ECE photos in `reference/alt/bhee/` (needs-clearance; photographer not credited). See `sources.txt`.
