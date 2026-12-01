# Candidate open-source reconstruction tools

Reviewed November 12, 2026. These are candidates, not installed or tested on Purdue data. No address-only tool can guarantee accurate unseen facade details. An address typically selects an area and fetches underlying maps/photos; final quality depends on actual coverage.

## Best match to test: OpenCity Forge
https://github.com/vertoforce/opencity-forge

This MIT-licensed project describes a pipeline that combines OpenStreetMap footprints, USGS 3DEP LiDAR, NAIP aerial imagery, and Mapillary panoramas to build a photo-textured, browser-viewable GLB. It generates geometry from footprints and LiDAR, projects panoramas onto it, and explicitly does not reconstruct a photo mesh. Its README describes Linux, Python 3.11, Docker, Node/gltf-transform, and a free Mapillary API token as requirements. Available Mapillary coverage of Purdue is not verified. It is a newly discovered project and has not been run or validated; output quality and reliability are unknown. The repository says source licenses and attribution, including share-alike conditions on photographs, apply to outputs separately from the MIT code license. Adapting it to Purdue's separately sourced images or using the historical Purdue GeoJSON requires code and alignment work; don't assume the pipeline accepts arbitrary unposed photos.

## Blender import: Blosm
https://github.com/vvoovv/blosm

Free base imports OSM building geometry and terrain into Blender; building height/parts depend on OSM. The base OSM mode is untextured. Pro offers additional texturing features. The project also advertises Google 3D imports; any Google data access and export must fall within the user's actual exception and technical access mechanism. This does not make accurate facades appear automatically.

## 3D City Model Generator
https://github.com/CBZhao2021/3D-City-Model-Generator-Research

The project describes combining footprints, orthophotos, roadside images and point clouds, producing CityGML and OBJ. It is a research implementation, untested here, with documented Linux/NVIDIA hardware requirements (minimum 16 GB GPU memory). Check model weights, dependencies, compatibility and output; do not assume photorealistic results.

## OpenDroneMap and Meshroom
https://github.com/OpenDroneMap/ODM
https://github.com/alicevision/Meshroom

Photogrammetry tools for actual sets of overlapping images, not address-based scene generators. They are useful when sufficient usable image coverage exists; a handful of unrelated Google search images often won't align into a complete facade. They have not been run on this reference collection.

## Practical test strategy

Start with a small WALC/Bell Tower area. Test available OSM and LiDAR coverage, and obtain Mapillary coverage statistics without assuming it exists. Run OpenCity Forge only if its prerequisites and token are available, preserving user data and using an isolated workspace. Inspect produced geometry and textures from fixed ground-level reference viewpoints; compare against the actual photos and mark missing data. Validate GLB geometry and browser performance. If the result is insufficient, replace hero buildings using more source images and manual modeling; keep outside-only scope. Avoid claiming the resulting model is photorealistic until visually checked.
