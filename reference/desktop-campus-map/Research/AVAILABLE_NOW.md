# What can be done now with available data

Updated November 12, 2026. This inventory uses available data only; it does not depend on a request to any person.

## Verified live campus point cloud

Purdue's public LiDAR viewer: https://lidar.digitalforestry.org/potree/2018/Purdue.html
Purdue's catalog identifies this as 2017–2019 Indiana statewide LiDAR. The viewer loaded and displayed a black-and-white 3D aerial point cloud of a broader region including campus. Its published metadata lists 187,087,953 points across the dataset; the viewer showed a one-million-point display budget when inspected. Point count is not proof of current building coverage or first-person visual quality.

Metadata: https://lidar.digitalforestry.org/potree/2018/pointclouds/Purdue/cloud.js
Source listing: https://lidar.digitalforestry.org/pointclouds.csv
Purdue's portal describes these 3DEP data products as publicly available without use restrictions: https://lidar.digitalforestry.org/

Files in this folder:
- purdue-potree-metadata.json — metadata from the public viewer.
- purdue-potree-root.hrc and purdue-potree-root.laz — a small root node and hierarchy from the Potree visualization. This is only a low-detail subset, NOT the full campus dataset or a usable complete reconstruction.
- purdue-historic-buildings.geojson — 730 historical campus building footprint features, including WALC and Honors; includes demolished buildings and requires verification.
- usgs-lidar-catalog.json — product index for 18 LiDAR tiles. The LAZ tiles themselves were not obtained: the USGS server returned HTTP 429, and an alternative URL returned 404.

## What this allows immediately

1. Examine the actual point cloud in Purdue's viewer now and inspect broad campus geometry.
2. Load the footprint GeoJSON in QGIS or other GIS software to inspect building outlines and attributes. Filter historical/demolished records carefully and compare against current campus imagery. The layer is 2D and has no texture or building height.
3. Use the 2023 Tippecanoe orthophoto in the Indiana portal for an overhead reference: https://gis.iu.edu/s/isdp/page/state20212023 . Exact campus tiles and licenses should be checked. As an overhead image it will not texture vertical building walls. It predates 3rd & West's 2025 opening.
4. Research-only use of Purdue's virtual tour and architect photographs can support manual visual comparison, subject to their terms. Photos are not automatically reusable as game textures or suitable as a photogrammetry image set.
5. A properly aligned, campus-scale graybox with LiDAR-derived roofs and terrain is achievable if sufficient point-cloud nodes or tiles are obtained and processed. This is a meaningful next implementation target, but it would not by itself be photorealistic.

## Honest quality limit

The accessible aerial point cloud is a geometric survey, not a textured game map. Roofs and building masses are its strengths; facades at eye height, covered entrances, windows, vegetation obscured surfaces and interiors need additional data or modeling. Public tour imagery may help artists match appearance, but we have not established that it includes the overlap, resolution or rights to reconstruct and distribute every facade. Google 3D tiles require enabled API credentials; the user's claimed exception was not supplied with a mechanism or scope, so downloadable tiles are not currently available to this project. No model was created or measured from the viewer in this assessment.

Verdict: we can start a spatially grounded campus reconstruction now and can inspect a real 3D point cloud now. We cannot establish from the available inspected data alone that a hyperrealistic, accurate, enterable, whole-campus FPS map can be automatically reconstructed without substantial new facade imagery or manual modeling. Individual photorealistic buildings may be feasible if suitable openly licensed image sets are discovered; this has not yet been demonstrated.
