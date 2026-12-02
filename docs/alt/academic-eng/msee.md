# msee

This module covers MSEE (OSM way/158307858) and both skywalks: way/1033674918 (PHYS–MSEE) and way/1033674919 (MSEE–BHEE). Code is in `hotspots/msee.js` and poses are in `tools/hifi-poses/alt-academic-eng-msee.json`.

## What is built
- Frame O=(80.8,-246.5) on the mall grid. Slab is 35.1 x 75.5 m. World centre is about (122,-232).
- Three storeys of about 5 m each. Eave is at 15.6.
- Red tile hip ring around a flat well at 17.4.
- Ridge was 19.4 (the LiDAR figure) in round 1. It is 20.6 in the WIP because the round-1 roof read too low against the 2007 Commons photo. This needs checking against the ortho and LiDAR.
- Skywalks: two levels from 5 to 15.6 m, brick with stone bands. Their solids are elevated (`baseY:5, topY:15.6`).

## Status
- Rounds 1 to 3 were rendered in the demo harness against the 2007 Commons photo (mall side) and `msee_rear.jpg`.
  - Round 2 made the roof taller and steeper, the brick darker and the glass lighter. It also added a second fan ring in the arch, 2x2 ground windows, grey pavers, fewer lamps on the axial walk and smaller pears.
  - Round 3 made the brick darker and browner ([122,60,50]), the window glass lighter, and the fan-light glass light and reflective.
  - Shots: `docs/alt/shots/academic-eng/msee-mall-sbs.jpg`, `msee-rear-sbs.jpg`, `msee-aerial.jpg`, and `msee-far.jpg` at about 400 m.
- Stats: 31.9k tris and 28 draws near, 54 tris and 5 draws far (FAR 240 m). There are 51 solids, including the elevated skywalks.

## Open issues
- The brick spandrels inside the fan-light arch render slightly darker than the wall around them, in the demo harness. Reversing the triangle winding made no difference, so the cause is still unknown.
- The tall stair windows read darker than in the photo, where they reflect the sky.
- From street level, the skywalk windows look like holes you can see through (parallax glass). If this persists, switch them to an opaque glass material.
- The far LOD is only 54 tris. Check that its baked texture reads well.

## Gaps
- No photos of the skywalks or the end faces.
- The position of the pedestal walk is inferred from one photo plus the ortho.

## Assets
Listed in `reference/alt/msee/sources.txt`:
- Commons photo by Jainrajat11, CC BY-SA 3.0.
- Two Purdue ECE photos, needs-clearance.
