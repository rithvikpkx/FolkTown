# hamp: Delon Hampton Hall of Civil Engineering (WIP, research only, no module yet)

OSM way/117146495, LiDAR 21.2, world centre about (-60,-330). 550 Stadium Mall Drive. Built 1951-52 and extended in 1964, 1988 and 1990. It uses the same st frame as phys/frny.

## Known so far (DSM + photos)
- 4-storey red brick building with red tile hip roofs and a copper cornice.
- 5-bay tall glass entrance set in a limestone frame with relief panels, and wide steps.
- Heights:
  - SW wing hip 16-18.
  - SE wing s 242-262, 16-19.
  - Courtyard s 262-296, 7-12.
  - NW part s 296-335, 20-26, flat roof.
  - NW end block s 335-353, 17-19, hip roof.
- OSM steps: (251.9,195.4→190.9), (288,126.9→133.3), (324.7,131.4→134.7), (324.6,194.6→190.6). Cycleway near s 353-359.
- Boundary: ARMS (`hotspots/arms.js`) owns everything north of the cycleway at z≈-389.5 between x≈-114 and -58. Keep HAMP's flatten/clear polygons south of z≈-388.

## Next steps
1. Make a fresh sttab table, s 240..356 × t 128..200.
2. Make an ortho overlay with `tools/alt-academic-eng/ortho.py` (scratch only).
3. Review the photos and measure the facade heights.
4. Build the module the same way as frny.

## Reference photos
`reference/alt/hamp/` holds 11 photos, with licences in `sources.txt`. Mark any non-free ones **needs-clearance**.
