# msee (WIP notes)

This module covers MSEE (OSM way/158307858) and both skywalks: way/1033674918 (PHYS–MSEE) and way/1033674919 (MSEE–BHEE). Code is in `hotspots/msee.js` and poses are in `tools/hifi-poses/alt-academic-eng-msee.json`.

## What is built
- Frame O=(80.8,-246.5) on the mall grid. Slab is 35.1 x 75.5 m. World centre is about (122,-232).
- Three storeys of about 5 m each. Eave is at 15.6.
- Red tile hip ring around a flat well at 17.4.
- Ridge was 19.4 (the LiDAR figure) in round 1. It is 20.6 in the WIP because the round-1 roof read too low against the 2007 Commons photo. This needs checking against the ortho and LiDAR.
- Skywalks: two levels from 5 to 15.6 m, brick with stone bands. Their solids are elevated (`baseY:5, topY:15.6`).

## Status
- Round 1 rendered with no errors:
  - tris: 32.5k near, 54 far
  - draws: 27 near, 5 far
  - Side-by-sides: `data/raw/alt-academic-eng/msee/sbs/r1-*.jpg`
- Round-2 edits are applied but not rendered:
  - taller, steeper roof
  - darker brick, lighter glass
  - second fan ring in the arch
  - 2x2 ground windows
  - grey pavers
  - fewer lamps on the axial walk
  - smaller pears

## Open issues
- From street level, the skywalk windows look like holes you can see through (parallax glass). If this persists, switch them to an opaque glass material.
- The far LOD is only 54 tris. Check that its baked texture reads well.

## Gaps
- No photos of the skywalks or the end faces.
- The position of the pedestal walk is inferred from one photo plus the ortho.

## Assets
Listed in `reference/alt/msee/sources.txt`:
- Commons photo by Jainrajat11, CC BY-SA 3.0.
- Two Purdue ECE photos, needs-clearance.
