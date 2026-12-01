# Purdue Campus 3D Map — Research and Coding-Agent Handoff

**Prepared:** November 12, 2026  
**Location:** West Lafayette, Indiana  
**Purpose:** Compare independent methods for producing an accurate, photorealistic, playable outdoor campus map using data available now.

## 1. User's objective

Create a highly detailed, recognizable 3D recreation of Purdue's West Lafayette campus for an eventual first-person shooter. The user prioritizes visual accuracy and realistic exterior appearance. The initial requested deliverable was a small HTML page with a first-person walking experience and assets saved in a desktop folder. High-traffic campus areas are the priority; important examples are WALC, the Bell Tower, Honors College and Residences, and 3rd & West.

**Current scope:** outdoor map and building exteriors only. The user explicitly removed enterable interiors. Initially, gameplay is walking around the map; an FPS is the intended broader application, but combat mechanics were not requested for the walking prototype. Prioritize public data and materials already obtainable now, and avoid plans dependent on contacting others or obtaining new capture. Assess what can actually be achieved; do not replace missing source data with invented geometry and call the result faithful.

**Quality bar:** a player familiar with campus should recognize shapes, placement, facades, paths and landmarks at walking height. Photorealism must be evaluated against real reference photos; a plausible-looking but inaccurate building is a failure.

## 2. Executive assessment

A geospatially grounded campus base is feasible using the existing footprints, aerial imagery and point clouds. High-quality outdoor models are plausible for buildings with sufficient compatible imagery, but fully automated hyperrealistic coverage for every campus building has **not** been demonstrated. Aerial LiDAR and orthophotos provide roofs, layout and terrain; they do not automatically provide high-resolution facades at ground level. Isolated photos can guide manual modeling or texture projection, but should not be presumed to form a successful photogrammetry dataset.

Most promising candidate to investigate: **OpenCity Forge** combines LiDAR, building footprints, aerial imagery and Mapillary panoramas to make a textured GLB. It is a candidate, not a validated solution for Purdue. It needs Linux, Docker and a Mapillary API token in the documented workflow; imagery coverage, system fit, licensing and results are unverified. Test a small area before committing to a campus-scale pipeline. https://github.com/vertoforce/opencity-forge

The user states they have full reuse rights from Purdue and an exception from Google. These are user statements, not independently verified documents. The exact Google data access/export method and scope have not been provided; a normal Google API key by itself does not establish an export path. Third-party rights are not automatically established by finding an image via Google Images. Record origins and use conditions without requiring the project to wait on external outreach.

## 3. What exists locally

All paths below are relative to the desktop folder `Purdue Campus map/`. On the originating computer it is at `~/Desktop/Purdue Campus map/`. For agents running in a different environment, locate or copy the folder; do not assume the same home directory.

| Path | What it contains | What it does not establish |
|---|---|---|
| `Research/purdue-historic-buildings.geojson` | Purdue ArcGIS polygon query, 730 features, EPSG:4326. WALC, Honors North and Honors South are present. | Current complete campus geometry; it includes demolished buildings, is not live, and contains 2D footprints rather than textured 3D. Filter and verify dates and geometry. |
| `Research/usgs-lidar-catalog.json` | 18 USGS point-cloud product records for a wider research box, including coordinates and direct download URLs. | Actual point-cloud tiles. A bulk download attempt failed with HTTP 429. |
| `Research/purdue-potree-metadata.json` | Metadata for Purdue's published viewer dataset, reporting 187,087,953 points across the wider dataset. | A verified point count over just the game area, or a full locally downloaded point cloud. |
| `Research/purdue-potree-root.hrc`, `Research/purdue-potree-root.laz` | Small Potree hierarchy and low-detail root node. | Complete campus point-cloud data, color imagery, or a game-ready model. |
| `Research/exterior-references/` | 35 downloaded images from four Purdue pages, plus `manifest.json` with URLs, sizes and SHA-256 checksums. | 35 verified exteriors or multi-angle photogrammetry coverage. Some images depict interiors, people, vehicles or objects. |
| `Research/AVAILABLE_NOW.md`, `Research/RESEARCH_AND_FEASIBILITY.md`, `Research/OPEN_SOURCE_TOOLS.md` | Earlier inventory, data status, tool notes and links. | Tested end-to-end reconstruction results. Their references to enterable interiors are superseded by the exterior-only scope in this report. |
| `WALC/` and original `index.html` | Earlier manually invented browser prototypes. | Evidence of an accurate campus. The user rejected their quality; do not use their shapes, facades, dimensions or placement as truth. |
| `google-streaming-prototype.html` | Earlier prototype for streaming Google 3D Tiles with a user-provided key. | Verified working assets, permission to export, or collision-ready geometry. |

Reference-image notes from actual visual checks: `walc-news-plant-wilmeth-now2LO.jpg` is an 800×887 oblique exterior image; `tour-WALC.jpg` is an interior and is out of current scope; `tour-Honors.jpg` and `honors-news-pt-honors-collegeLO.jpg` depict different Honors views; `tour-Bell_Tower.jpg` is an elevated view; `third-west-news-3rd-west-exterior.png` shows the complex and courtyard. A view is not a complete building dataset. Refer to `Research/exterior-references/README.md` and the manifest for provenance.

## 4. Available public sources

1. **Purdue campus building geometry:** https://mapsweb.lib.purdue.edu/arcgis/rest/services/Purdue/campus/MapServer/0 — the downloaded historical layer supports polygon and attributes queries. Check date filters, data completeness, geometry and use terms. A record for the demolished North Heating and Power Plant illustrates why blindly extruding all features produces wrong results. Search of returned names did not identify 3rd & West.
2. **Purdue aerial LiDAR viewer:** https://lidar.digitalforestry.org/potree/2018/Purdue.html — the viewer loaded and displayed an aerial point cloud in the prior session. The portal identifies its dataset as 2017–2019 Indiana statewide LiDAR. Published metadata: https://lidar.digitalforestry.org/potree/2018/pointclouds/Purdue/cloud.js . The local root is not the complete dataset. Purdue's portal describes the relevant 3DEP products as publicly available without use restrictions: https://lidar.digitalforestry.org/ .
3. **USGS 3DEP point clouds:** https://www.usgs.gov/tools/lidarexplorer and https://data.usgs.gov/datacatalog/data/USGS%3Ab7e353d2-325f-4fc6-8d95-01254705638a . The local catalog lists 18 products for the research bounding box -86.94,40.42,-86.90,40.44; this is not a confirmed campus boundary. Catalog names include 2013 and 2018 file identifiers; validate actual acquisition dates and coordinate reference systems from source metadata. USGS states 3DEP products are public domain.
4. **Indiana orthophotography:** https://gis.iu.edu/s/isdp/page/state20212023 . Tippecanoe County is listed in the 2023 six-inch collection. Verify specific tile coverage, file resolution, source date and terms. It predates 3rd & West's 2025 opening: https://housing.purdue.edu/get-reconnected/2025/08/special-feature.html . State catalog of newer programs: https://gis.iu.edu/s/isdp/page/statewide .
5. **OSM features:** https://www.openstreetmap.org/ and https://www.openstreetmap.org/copyright . Building, path and road data are potentially useful, but actual local completeness, heights, geometry and license implications must be checked. An earlier Overpass attempt failed; no OSM extract is included.
6. **Public photos:** Purdue tour https://ontour.admissions.purdue.edu/daily-visits/ ; historic building index https://collections.lib.purdue.edu/campus/buildings ; WALC architect photos https://www.bsadesign.com/project/active-learning-center/ . User asserts Purdue reuse rights. Images from other owners need separate source and rights evaluation. Publicly viewable images may be low resolution or have occlusions and incompatible perspectives.
7. **Google 3D Tiles:** https://developers.google.com/maps/documentation/tile/3d-tiles and https://developers.google.com/maps/documentation/tile/policies . Supports streamed visualization with API/billing and attribution. User reports a separate exception, but its permissions and means of access have not been provided. Don't equate streamed tiles with locally stored, exportable game assets.

## 5. Candidate pipelines for independent comparison

| Approach | Potential | Known constraints |
|---|---|---|
| **A. OpenCity Forge** — https://github.com/vertoforce/opencity-forge | Closely matches desired LiDAR + footprints + aerial + street-photo pipeline; outputs GLB. | New/unvalidated here. README requires Linux, Docker, Python 3.11, Node tooling and free Mapillary token. Mapillary coverage at Purdue is unknown. It projects panorama textures onto LiDAR/OSM geometry; it does not reconstruct a photo mesh. Output/data licenses differ from code license. Arbitrary unposed Purdue photos are not known to work without adaptation. |
| **B. LiDAR + footprints + manual/procedural photo texturing** | Can combine downloaded Purdue footprints, accessible LiDAR and selected reference photos without assuming any particular automatic tool. Allows precise review of geometry. | Requires point-cloud access, alignment, roof and facade modeling, texture rectification and manual cleanup; isolated images can't resolve hidden geometry. |
| **C. Blosm/Blender + photo-assisted correction** — https://github.com/vvoovv/blosm | Can generate an editable map base from OSM and terrain; straightforward to modify landmark models. | OSM coverage and heights vary. The free base's OSM buildings are untextured; generic materials do not satisfy the quality goal. Google 3D import is separate and dependent on actual authorization/access. |
| **D. Photogrammetry** — https://github.com/OpenDroneMap/ODM ; https://github.com/alicevision/Meshroom | Can create detailed geometry and textures where sufficient overlapping images exist. | A few unrelated search results do not automatically form a usable capture set. Occlusions, changing light, glass, resolution, and permissions matter. Software has not been run on this collection. |
| **E. Research generator** — https://github.com/CBZhao2021/3D-City-Model-Generator-Research | Describes footprints, orthophotos, point clouds and roadside imagery as inputs; exports CityGML/OBJ. | Untested research implementation; documented Linux/NVIDIA requirement of at least 16 GB GPU memory. Evaluate dependencies/model weights and whether it can use the available data. |
| **F. Streamed Google 3D Tiles** | Potentially high visual quality with relatively little modeling. | Needs enabled API/billing and live streaming. Actual local-export access under the user's exception is unknown. Validate Purdue coverage, walking-level quality, API use and collision; do not assume distributable assets. |

Avoid selecting an approach on a repository description alone. Neither OpenCity Forge, Blosm, the research generator, nor photogrammetry has been run on Purdue data in this work.

## 6. Comparable evaluation task for each agent

Use the same small pilot around **WALC and the Bell Tower**, outdoors only. As a starting reference, the downloaded WALC feature has a longitude/latitude bounding rectangle approximately `west -86.9135523, south 40.4269821, east -86.9128576, north 40.4277974`. These bounds describe the historical footprint record, not a verified current building survey or the entire pilot area. Expand the pilot only enough to include the Bell Tower and connecting paths; record the actual boundary used and verify coordinates from independent sources.

Each agent should:

1. Independently choose a viable pipeline and list all required inputs, software, services, credentials, costs and platform constraints. Work from data available now. Preserve source files and attribution. Do not hard-code tokens, overwrite existing user work or claim permissions not supplied.
2. Validate footprints, dates and spatial alignment. Document what source data covers the pilot, what is missing, and what is guessed. Where LiDAR or images are not acquired, say so.
3. If runnable, deliver a small, playable outdoor scene or a 3D asset and viewer. Use first-person controls and sensible collision, not just a static render. Mark unimplemented or approximated elements. If not runnable, deliver evidence of the blocker and an independently useful prototype or technical assessment.
4. Supply fixed comparison screenshots from at least three matched viewpoints against the identified source photographs, including the facade and ground-level path. Include links to the original references. Do not describe an untested build as working.
5. Report engine/platform, commands or launch instructions, data licenses/attribution, file sizes, build time, runtime frame rate and hardware, and actual network/key dependencies. Describe texturing and distinguish generated surfaces from measured data.
6. Identify what was modeled, what was reconstructed, what is borrowed, and what remains wrong or absent. Provide a practical path to expand toward Honors and 3rd & West.

### Suggested comparison criteria

| Dimension | Evidence to provide |
|---|---|
| Fidelity to WALC and Bell Tower | Same-view reference comparisons: silhouette, proportions, roof, windows and visible details. |
| Geographic accuracy | Source alignment, reference coordinates and a clear statement of measurements versus guesses. |
| Ground-level realism | Texture resolution, obstructions, lighting artifacts and first-person views. |
| Usable coverage | Which facades, paths and landmarks are present; which are incomplete. |
| Playability | Walkthrough with stable movement and collision; note terrain seams and boundaries. |
| Performance and packaging | Asset size, startup, frame rate, hardware, offline/online requirements and browser compatibility. |
| Repeatability | Concrete input list, reproducible commands and required credentials/services. |
| Rights and provenance | Photo, footprint, geometry and code sources with applicable attribution or uncertainty. |
| Scalability | Steps, time, cost and manual effort to cover more campus, grounded in measured pilot results. |

The user should compare real images and limitations, not generic statements such as “high quality.” No numerical accuracy or performance threshold has been agreed; agents should report measurements and propose thresholds, rather than invent acceptance criteria.

## 7. Known pitfalls

- The historical layer includes razed buildings. Date attributes include sentinel values; verify their semantics before using them. Geometry is 2D and no current 3rd & West record was found in the name scan.
- The 3DEP catalog contains older datasets; WALC opened in 2017 and 3rd & West in 2025. Validate each actual acquisition date and source before using it to represent current buildings.
- The saved Potree root is a tiny subset; 187 million is the total advertised dataset, not locally present points and not necessarily all within campus.
- 2023 imagery cannot contain 3rd & West as completed in 2025. An overhead orthophoto is not a street-level facade photograph.
- The earlier procedural prototypes were explicitly rejected. Preserve them as history, but don't build fidelity claims on them.
- User says they hold Purdue reuse rights and a Google exception. Preserve that information, but separately record the exact dataset, export mechanism, any source attribution and the scope of known permissions. Do not assume image-search results belong to Purdue or that availability implies a particular license.
- Google API key billing can incur costs; budget alerts are not hard spending caps. Local-source options do not require Google credentials.
- A photo-textured facade or point cloud does not automatically provide accurate collision, correct walking surfaces, or photogrammetric geometry.

## 8. Research sources

- Purdue LiDAR and RGB bike-pack digital-twin project: https://engineering.purdue.edu/CCE/Media/Impact/2025-Spring/mapping-the-urban-forest . A stated campus-wide aim is not proof of an available or complete dataset; do not depend on contacting the team for this comparison.
- Purdue current campus map: https://www.purdue.edu/campus_map/
- Purdue GIS services and facilities data: https://www.purdue.edu/operations/home/shared-services/analytics-information-management/
- Purdue facilities manual: https://www.purdue.edu/operations/operations-maintenance/wp-content/uploads/sites/7/2025/12/bd-manual.pdf — floor plans are outside scope; note that the manual restricts copying and redistribution.
- Official 3rd & West construction and opening reference: https://housing.purdue.edu/get-reconnected/2025/08/special-feature.html
- Existing 3D printing-style campus model derived from LiDAR: https://www.cgtrader.com/3d-print-models/miniatures/architecture/purdue-campus — assess license and game suitability before using.

## 9. Handoff expectations

Provide this entire report and the `Research/` directory to every coding agent. Let agents investigate independently, using the same pilot and evidence requirements. Compare their actual deliverables and measurements. Do not infer that a prior prototype, a metadata file, or a root LiDAR sample constitutes the completed campus. No complete photorealistic or geographically verified playable Purdue scene exists in this folder as of this report.
