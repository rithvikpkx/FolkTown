# Purdue West Lafayette: campus 3D data inventory and feasibility

Research date: November 12, 2026. Scope: Purdue's West Lafayette campus, emphasizing data suitable for a photorealistic first-person environment. This is a source inventory and feasibility assessment, not a claim to have found every public, private or unpublished dataset. Files and datasets should be evaluated against their own licenses and project permissions before use.

## Main finding

A highly recognizable, photorealistic campus is technically possible, but the publicly identified datasets do not by themselves establish complete ground-level photo coverage or ready-to-use game models. The strongest lead is a Purdue research project that has collected ground-based LiDAR and RGB imagery with a bike-mounted system and stated an aim of building a full campus digital twin. Completion, campus coverage, data quality, format, access and rights for a game are unverified. Start there before undertaking a new campus-wide capture.

Source: https://engineering.purdue.edu/CCE/Media/Impact/2025-Spring/mapping-the-urban-forest
Research group: https://engineering.purdue.edu/CCE/Academics/Groups/Geomatics/DPRG

## Files obtained in this folder

### purdue-historic-buildings.geojson
Purdue's publicly exposed ArcGIS campus building polygon layer, queried on November 12, 2026, in geographic coordinates (EPSG:4326). 730 features returned; the service provides polygon footprints and descriptive attributes. WALC, Honors North, and Honors South appear in the returned records. The data includes historical/demolished structures such as the old North Heating and Power Plant. The layer metadata says it is not live, and the service's time extent and individual records are not a reliable completeness guarantee. 3rd & West was not found in a name-based scan of the returned attributes. Check for pagination, coverage, duplicate historical phases, date semantics and licensing before relying on it or distributing derivatives. No 3D heights or facade textures are included.
Source: https://mapsweb.lib.purdue.edu/arcgis/rest/services/Purdue/campus/MapServer/0
Query used: https://mapsweb.lib.purdue.edu/arcgis/rest/services/Purdue/campus/MapServer/0/query?where=1%3D1&outFields=*&outSR=4326&f=geojson

### usgs-lidar-catalog.json
USGS National Map product query for bounding box -86.94,40.42,-86.90,40.44. 18 point-cloud product records returned, including nine for project IN_Indiana_Statewide_LiDAR_2017_B17 (file identifiers begin in2018) and nine Western_Indiana_LiDAR records (file identifiers begin in2013). These are catalog records with download URLs and bounds, not the point-cloud files themselves. The selected geographic rectangle is a research bounding box, not a validated campus boundary. Product metadata must be checked for actual capture dates, point density, accuracy, CRS and whether buildings were completed at capture time.

An attempt to download three central 2018-named LAZ tiles received HTTP 429 from the file server; none are included. The 2018-named tiles in2018_29901885_12, in2018_29951885_12 and in2018_30001885_12 are approximately 92 MB, 48 MB and 49 MB respectively and span the central east-west portion of the search area. More tiles are needed if the final campus boundary extends beyond them. File dates or project names should not be used as a substitute for inspection of acquisition metadata.
USGS: https://www.usgs.gov/tools/lidarexplorer
Products API: https://tnmaccess.nationalmap.gov/api/v1/products?datasets=Lidar%20Point%20Cloud%20(LPC)&bbox=-86.94,40.42,-86.90,40.44&max=100
USGS says 3DEP products are public domain: https://data.usgs.gov/datacatalog/data/USGS%3Ab7e353d2-325f-4fc6-8d95-01254705638a

## Data sources and practical value

| Source | Status | Contribution | Limitations / access |
|---|---|---|---|
| Purdue bike-based LiDAR and RGB digital-twin project | Research project described by Purdue, dataset access not verified | Potential ground-level 3D geometry and imagery across walkways, vegetation and facades; potentially the best single lead. | Need actual coverage, date, image calibration, resolution, downloads, commercial/game rights, cost and status. An announced goal is not evidence of a complete finished model. |
| Purdue GIS / facilities | Purdue's GIS team maintains base maps and building floor plans. Public historical building layer downloaded here. | Authoritative naming and footprints; possible current GIS, building models and floor plans on request. | This public layer includes demolished buildings. Purdue's building-deputy manual says facility floorplans should not be copied, posted or redistributed; seek authorized access and applicable permissions. https://www.purdue.edu/operations/home/shared-services/analytics-information-management/ and https://www.purdue.edu/operations/operations-maintenance/wp-content/uploads/sites/7/2025/12/bd-manual.pdf |
| Indiana statewide orthophotography | Tippecanoe is listed for the 2023 six-inch imagery collection. | Detailed overhead ground, building placement, roofs, vegetation and roads; useful for georeferencing. | Orthorectified overhead imagery is not a collection of overlapping facade photos. Check the exact tile, currency, availability and terms. 3rd & West opened in 2025, after this imagery. https://gis.iu.edu/s/isdp/page/state20212023 ; https://housing.purdue.edu/get-reconnected/2025/08/special-feature.html |
| Indiana imagery/elevation and 2025–2028 program | State portal lists imagery initiatives, historical photos, LiDAR and elevation. | Potential newer imagery or better references to replace obsolete data. | Verify actual Tippecanoe acquisition year and specific product; the program title alone is not evidence of campus coverage. https://gis.iu.edu/s/isdp/page/statewide ; https://gis.iu.edu/s/isdp/page/home |
| USGS 3DEP LiDAR | Public data catalog found and saved, files not acquired. | Point clouds and terrain; useful for overall building height, roofs, trees, and matching coordinate systems. | Airborne LiDAR is sparse or occluded at some walls, under trees or overhangs and has no guaranteed usable photorealistic texture. Older acquisitions miss newer buildings. https://www.usgs.gov/3d-elevation-program/about-3dep-products-services |
| Purdue official campus map | Public official current map and walking tour references. | Current building names, paths, major destinations and approximate orientation. | Reference map, not a dimensioned textured 3D model; verify reuse permissions. https://www.purdue.edu/campus_map/ |
| OpenStreetMap | Public mapped buildings, ways, paths and related data. | Supplement paths and campus features; compare with Purdue GIS; query actual coverage. | Coverage, dates, heights and names vary. ODbL attribution and share-alike obligations may apply; assess the exact use. https://www.openstreetmap.org/copyright |
| Google Photorealistic 3D Tiles | Streamed, georeferenced 3D content through Map Tiles API. | Potential rich external visualization and visual comparison. | Does not itself provide a downloadable game asset. Google restrictions apply unless altered by the user's specific exception. Ask for the exception's permitted export/access method, permitted game use, storage, modification and distribution. No credentials collected here. https://developers.google.com/maps/documentation/tile/3d-tiles ; https://developers.google.com/maps/documentation/tile/policies |
| Purdue virtual tours and 360 room tours | Purdue describes a campus virtual tour with photos/video/360 images and residence 360 tours. | Visual references for landmarks, interior character and material appearance; potential leads for source imagery. | Tour pages are not evidence that originals are downloadable or licensed for photogrammetry/game textures. Panoramas may not have enough overlap or parallax. https://purdue.edu/academics/ogsps/admissions/campus-tours/ ; https://housing.purdue.edu/visit/index.html |
| BSA Design WALC photographs | The architect's project page shows interior photographs including atrium, reading room and classrooms. | High-value visual reference for WALC's character and layout. | Images are not automatically licensed as game textures or as a 3D reconstruction dataset. https://www.bsadesign.com/project/active-learning-center/ |
| Purdue Envision Center and individual campus creators | Purdue's showcase has photogrammetry assets; individual campus/landmark models exist. | Possible individual assets or creators able to license models. | No evidence of a complete downloadable high-fidelity campus asset. Inspect provenance and obtain explicit rights. https://www.ecshowcase.com/models.html ; https://www.cgtrader.com/3d-print-models/miniatures/architecture/purdue-campus |
| New capture | Not yet conducted. | Can fill facade, entrance and interior gaps with controlled overlapping imagery and ground LiDAR. | Costs, access, time, airspace, privacy and usage permissions need planning. Drones near the airport may need FAA authorization as well as any applicable Purdue permissions. https://www.purdue.edu/business/risk_mgmt/drone_UAS_procedure/ ; https://www.faa.gov/uas/getting_started/where_can_i_fly/airspace_restrictions/flying_near_airports |

## Feasibility by component

- **Campus-wide layout and rough masses:** Strong. Purdue's polygons, OSM, official map, orthophotos and public LiDAR provide a credible base after checking dates and alignment. The downloaded polygons are 2D and historical, and need current replacements or corrections.
- **Highly accurate roofs and overall building geometry:** Plausible with LiDAR, imagery, or an existing surveyed model. Actual accuracy cannot be established without inspecting raw scans and controls.
- **Photorealistic facades at first-person distance:** Not established from the downloaded data. Overhead imagery and LiDAR alone are insufficient. Needs high-resolution, overlapping street-level capture or accessible Purdue RGB/mobile scans, plus repair of occlusions and reflective glass.
- **Trees, furniture, signage, and ground surfaces:** Plausible with mobile scans, photos, and art assets, but trees move and scan quality/coverage are unknown.
- **Enterable interiors:** Not supplied by aerial datasets. Approximate interiors can be built from authorized public views and measurements; floorplans require permissions, and public tours are visual references rather than complete scans.
- **Playable FPS map:** Achievable after creating optimized meshes or renderable splats and separate collision, entrances, ground following, lighting and performance budgets. A photorealistic view is not proof of working gameplay or geometry accuracy.

## Recommended sequence

1. Contact the Digital Photogrammetry Research Group and Purdue GIS to determine availability, dates, scope, file formats, cost and game-use rights for the digital-twin project, building geometry and current base data. Do not assume they will release them. Ask for a small example covering WALC and nearby plaza, plus an evidence-backed coverage map.
2. Verify Google's asserted exception and the actual delivery/export mechanism; obtain the scope in writing from the user or provider. Do not conflate streamed Google tiles with independent downloadable assets.
3. Test a single representative WALC exterior area: register its current footprint and 3DEP/aerial data to local meters; overlay verified ground-level images or point clouds. Compare at least three held-out ground-level viewpoints and measured distances. Assess completeness, texture sharpness, occlusion, geometry drift, date mismatch, storage and performance.
4. Produce a physically traversable entrance and one approximate interior connected to it; create separate collision. Reject the pipeline if it looks plausible but does not match the building.
5. Identify missing areas per building using a coverage ledger; acquire targeted photos/scans instead of rebuilding the whole campus blindly. Prioritize high-traffic sites, then scale out in chunks with levels of detail.
6. Evaluate textured meshes versus Gaussian splats on target browser/hardware. Splats may be photorealistic but need collision geometry and may have artifacts or browser constraints. Tune performance with representative data, not placeholder estimates.

## What remains unknown

Exact modern campus boundary, complete current footprints, date/density of relevant source data, availability of Purdue bike data, building facade photo coverage, permissions to create/distribute game assets, Google exception details, quality of 3rd & West imagery, target hardware, staffing and budget. No photo-realistic model was reconstructed or visually validated in this research. Time and cost estimates require a pilot and actual acquisition/licensing quotes.
