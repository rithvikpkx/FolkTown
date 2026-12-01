# Purdue campus game map: implementation handoff

## Goal and current state

Build a high-quality first-person game environment based on the West Lafayette campus, emphasizing the Bell Tower, WALC, Honors College and Residences, 3rd & West, and the high-traffic paths and spaces connecting them. Exteriors should be highly recognizable and detailed. Buildings should be enterable; interiors should evoke their general character and structure, but rooms, furniture, and finishes may be approximated. The eventual product is an FPS, although the current slice implements walking only.

The accompanying index.html and assets/game.js are a **quick procedural blockout**. Their positions, dimensions, shapes, facades, paths and interiors are invented approximations. They are not based on downloaded campus geometry and should not be used as a spatial truth source. Only ground floors are accessible; roofs and windows suggest upper floors. Movement uses simple 2D box collision. No real campus imagery or models are included. Google-streaming-prototype.html is an earlier, separate experiment, not an asset pipeline. Preserve a working build while replacing the blockout incrementally.

## Target slice and priorities

1. Central: Bell Tower, WALC exterior and simplified enterable interior, adjacent sidewalks and green spaces, and Engineering Mall / Fountain if within the selected boundaries.
2. Western connection: paths and streets toward Honors College and Residences, representing both major towers and at least one usable interior.
3. 3rd & West: recognizable five-story exterior, entrance, lobby, corridor, representative apartment and communal room. Include an efficient connection to the main play area; real scale can be reviewed for gameplay.
4. Expand to other high-traffic landmarks as the user prioritizes them. Background buildings can be simplified silhouettes until brought into the playable area.

## Reference and data acquisition

- USGS 3DEP LiDAR and elevation data: https://apps.nationalmap.gov/lidar-explorer/ and https://apps.nationalmap.gov/downloader/ . Check the date, density, and coverage for each selected tile; retain original metadata. LiDAR is a base for terrain and approximate roof geometry, not facade textures or turnkey models.
- Purdue campus map: https://www.purdue.edu/campus-map/graphics/campusmap.pdf . Use it for orientation and naming; check permissions before redistributing derived material.
- WALC description: https://www.purdue.edu/operations/emergency-preparedness/walc/ . It describes classrooms across four floors, a first-floor cafe and second-floor stacks. Create an approximate layout; do not claim it reproduces the actual floor plan.
- Honors: https://www.housing.purdue.edu/my-housing/options/residence-halls/honors-college.html . Two towers and pod-style residences are useful high-level references.
- 3rd & West: https://housing.purdue.edu/my-housing/options/apartments/3rd-west.html and https://housing.purdue.edu/get-reconnected/2025/08/special-feature.html . The latter describes a five-story building at Third Street and McCormick Road. The housing page describes its amenities.
- Existing Purdue scans or models: https://www.ecshowcase.com/models.html and https://engineering.purdue.edu/CCE/Academics/Groups/Geomatics/DPRG . Investigate availability; do not presume download or game-use rights.
- Existing LiDAR-derived printable model: https://www.cgtrader.com/3d-print-models/miniatures/architecture/purdue-campus . Check source, content, version, reuse and redistribution license before use; a printable STL is not necessarily textured or suitable for games.
- Google Photorealistic 3D Tiles: https://developers.google.com/maps/documentation/tile/3d-tiles and https://developers.google.com/maps/documentation/tile/policies . User states they have a special exception; obtain the actual technical access method and scope before deciding whether it permits extraction, storage, modification, game use and redistribution. A normal API key does not itself establish those rights. Do not embed keys in source files.

For each source, maintain an asset ledger with source URL, owner, license, access date, intended usage, redistribution rights, source version, changes and attribution. Keep raw data separate from optimized assets. Obtain permission where needed. If photographing or scanning on location, respect site permissions and privacy; verify applicable flight authorization before drone capture near the airport.

## Build workflow

1. Define an area of interest and coordinate system. Pick one local origin, units in meters, and establish axes. Record the geographic-to-local transformation and vertical datum. Align aerial data and footprints before modeling. Measure positions rather than trusting this blockout.
2. Create a simple, correctly scaled traversable terrain and street/sidewalk network. Import LiDAR or independently licensed footprint data as reference. Compare locations to official maps and authorized photos; log dates and unknowns.
3. Block out the hero buildings as modular exterior shells. Review proportions and silhouette from player height and major approaches. Replace with licensed scans or original models and textures. Scans may need cleaned meshes, retopology, baked textures, repaired facades and explicit holes for entrances.
4. Build fictionalized interiors behind plausible entrances. Ensure doors align between interior and exterior, stairs and floors are traversable, and ceilings and walls are coherent. Start with reusable hall, classroom, lobby and apartment modules. Label approximated layouts in project documentation. Avoid relying on detailed nonpublic plans.
5. Create simplified collision meshes independent of visual geometry; prevent clipping through walls, trees and floors. Use a capsule controller with step handling, stable ground contact and fixed or bounded physics timestep. Add stair navigation and prevent getting stuck in doorways. Keep this separate from future shooting logic.
6. Use reusable PBR materials and props. Add lighting, campus vegetation, benches, bike racks and signs based on reference. Avoid placing generic furniture so densely that it blocks navigation. Check use rights for logos and third-party assets.
7. Divide the map into spatial chunks and implement level-of-detail and loading/unloading to manage memory. Bake or optimize lighting as appropriate. Test target hardware and browser constraints before deciding whether to remain in Three.js or migrate to a dedicated engine. If using Unreal/Unity, document build and licensing implications.
8. Organize assets by source and area, e.g. assets/raw/<provider>, assets/processed/<area>, assets/materials, assets/collision, assets/metadata. Do not store credentials or unlicensed raw material in distributed builds. Record all licenses in a manifest.

## Acceptance checks

- A new player can start at the Bell Tower, travel to WALC, enter and exit without falling, and navigate the intended floors.
- Players can reach Honors and 3rd & West and enter representative interiors. Every entry is accessible from both directions; no doors are blocked by collision boxes.
- Core buildings and walkways have been visually compared from at least three ground-level viewpoints against dated authorized reference. Record discrepancies and approximations.
- Check collision at doorways, walls, stairs, props, terrain seams and chunk boundaries; test both walking and running.
- Test loading, resize, pointer capture/release, keyboard movement and recovery after focus loss. Ensure basic accessibility and offer a non-pointer-lock option where feasible.
- Measure frame rate, draw calls, memory, download size and load time on agreed target hardware; record settings and thresholds before optimization. Include a fallback for unsupported graphics or unavailable network resources.
- Verify each included asset's license, attribution and provenance. Confirm whether content can be redistributed in the intended game.

## Suggested milestones

A. Confirm data rights, source coverage, target platform, exact playable boundary and performance budget.
B. Produce a geographically aligned graybox and enterable WALC with collision.
C. Replace WALC and Bell Tower with approved high-fidelity exteriors; review at player height.
D. Add Honors and 3rd & West exteriors, representative interiors and continuous paths.
E. Optimize, test and expand toward the remaining high-traffic locations.

## Known risks and open decisions

The current map is not a surveyed representation and Google imagery quality at walking level is unverified. The 3rd & West and Honors interior layouts in the slice are invented. Access to original high-quality models and the precise terms of the Google exception remain unknown. Actual project cost and time cannot be estimated reliably until source quality, rights, staffing, target engine, platform and map boundary are known. Decide whether doors are always open or interactable, how many floors are playable, and whether gameplay requires altered distances. Get user approval for substantive scope or design changes.
