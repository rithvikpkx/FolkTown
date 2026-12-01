# High-fidelity campus map (`high-fidelity-maps` branch)

Goal: a playable FolkTown (Saltline) build in which every building that has a photo in
`reference/desktop-campus-map/Research/exterior-references/` is modelled to high fidelity, on a
campus region that covers them all. Everything else stays as cheap massing (context and cover).
The owner plays the Vercel preview of this branch and approves it before it is merged into `mvp`.

## Coordinates

`data/campus.json`: origin = Bell Tower centroid (lat 40.42729, lon -86.91407); x east, z south,
y up, metres. `local(lat, lon) = [(lon-LON0)*111320*cos(LAT0), -(lat-LAT0)*110574]`.
Footprints come from `data/campus.json` (OSM `outer`/`holes`, LiDAR height `heightLidar`), with
Purdue ArcGIS footprints in `data/raw/purdue-historic-buildings.geojson` as a cross-check.

## Hotspot contract (one module per building or building group)

`packages/saltline/src/campus/hotspots/<id>.js`:

```js
export async function build(G, zone) {
  return { id, group /* THREE.Group, world coordinates */, solids /* [[x,z],...][] footprints for collision */,
           update /* optional (t) */, stats /* optional {tris, ...} */ };
}
```

- Geometry in **world coordinates** (no parent transform). Ground is y = 0 at the building; modules
  must sit on y = 0 (the region ground is flat-ish; use slight plinths to hide seams).
- `G` may be `{}` (the preview passes `{}`), so do not depend on it; `G.camera` may be used for LOD if present.
- The loader replaces the massing of any footprint with >30% overlap with a module's `solids`.
  A module that throws falls back to massing, so failures are not fatal, but they are bugs.
- Shared helpers: `hotspots/lib/common.js` (`BASE`, `rng`, `tex`, `std`, `Buf`, `fillPoly`, `ribbon`,
  `inPoly`, `distSeg`, `distPath`, `clamp01`). Add new helpers in **new** files
  (`hotspots/lib/<group>-*.js`) — do not edit shared files other teams use.
- Data: `hotspots/data/<id>*.json`. Textures and models: `packages/saltline/public/campus/hifi/<id>/`
  (load with `BASE + 'campus/hifi/<id>/…'`).

### Budgets (MacBook Air M1 must hold ~45 fps at medium with all buildings)

- Near detail ≤ ~150k triangles per building (big complexes ≤ 250k), plus a cheap **far LOD**
  (`THREE.LOD` or distance switch, < 5k tris) beyond ~250 m.
- Merge geometry by material; ≤ ~12 draw calls per building at far range, ≤ ~60 near.
- Textures ≤ 2048², JPG/WebP (normal maps PNG only if needed); ≤ ~20 MB of assets per group.
- glTF models: Draco/meshopt-compressed GLB, run through `tools/glb-to-web.mjs` if useful.
- Exterior only (interiors are out of scope), but entrances, windows, roofs, trim, steps,
  railings, signage, lamps and nearby site features (plazas, fountains, planters) should read
  as the real place at eye level.
- `solids` must be accurate (player and bots collide with them); leave doorways solid unless an
  interior exists.

## Fidelity bar

"Super detailed": a Purdue student should recognise each building instantly from eye level and from
the air. Proportions, massing, roof forms, window rhythm, brick colour and bond, limestone trim,
entrances and signage must match the reference photos. Workflow per building:

1. Gather references: the folder photo, plus as many photos as can be found online (Wikimedia
   Commons, Purdue news/facilities pages, Flickr CC, Mapillary, Street View in `data/raw/streetview*`,
   Google 3D tiles mesh `data/google/mall-area.glb` where it covers the area). Save working
   references under `reference/hifi/<id>/` (small JPGs only) and note their sources.
2. Measure: footprint from OSM/ArcGIS, height from LiDAR, floor count and bay widths from photos.
3. Build: real assets first (CC/free models, PBR textures from ambientCG / Poly Haven / textures
   rectified from photos), procedural only where no asset exists.
4. Compare: render with `tools/saltline-hotspot-shots.mjs` from poses matching the reference photos;
   iterate at least three rounds until side-by-sides match.

## Tools

- Preview one module: `packages/saltline/demo-hotspot.html?h=<id>&cam=x,y,z,tx,ty,tz&fov=60` (Vite dev
  server; every `hotspots/*.js` registers automatically).
- Screenshots: `node tools/saltline-hotspot-shots.mjs <pose ...>`; poses in
  `tools/hifi-poses/<group>.json` (`{ "name": { "h": "<id>", "cam": "x,y,z,tx,ty,tz", "fov": 60, "size": 900 } }`
  or Street View-style `{h, lat, lon, heading, dx, dz, eye, pitch, fov}`) → `tools/shots/hs-<name>.png`.
  Inline: `node tools/saltline-hotspot-shots.mjs 'name:{"h":"stewart","cam":"..."}'`.
- Holes check: `node tools/hotspot-holes.mjs` (see the file for args).
- Full game checks: `npx -y pnpm@12.18.0 --filter @folktown/saltline build`, then
  `node tools/saltline-check.mjs` and `PAGE='index.html?walk=1' node tools/saltline-check.mjs`.
- Blender is at `/opt/homebrew/bin/blender` (headless `blender -b -P script.py`).

## Assets ledger

Every downloaded asset (photo, texture, model, sound, font) gets a row in `docs/hifi/<group>.md`:
`| asset | path in repo | source URL | author | licence (or needs-clearance) |`. These are merged into
`docs/assets.md` at the end. Do not bypass paywalls, logins, DRM or anti-scraping; do not rip assets
from commercial games. `.env.local` holds API keys — never print or commit it; keep paid Google API
use tiny (the owner has a limited free-trial credit).

## Building assignments

| Group | Hotspot ids (suggested) | Buildings / features | Approx. centre (x, z) |
|---|---|---|---|
| G1 core | `belltower`, `walc`, `engineering-fountain`, `memorial-mall` | Bell Tower, WALC, Engineering Fountain, Hello Walk / Memorial Mall | (0,1), (70,-2), (24,-151) |
| G2 south-east | `union`, `stewart`, `hicks`, `loeb-fountain` | Purdue Memorial Union, Stewart Center, Hicks Library, Loeb Fountain (+Hovde frontage) | (243,268), (117,245), (119,307), (-31,-106) |
| G3 south-west | `math`, `cl50`, `recitation`, `lawson`, `armory` | Math Sciences, CL50, Recitation, Lawson CS, Armory | (-146,119), (-87,103), (~-95,224), (-243,-41), (-177,-80) |
| G4 west | `honors`, `hagle`, `bechtel`, `bcc` | Honors College & Residences N/S, Hagle Hall, Bechtel Innovation Design Center, Black Cultural Center | (-473,59)/(-457,160), (-411,19), (-404,-23), (-459,-25) |
| G5 far west | `krach`, `windsor`, `wiley`, `tss`, `cordova` | Krach Leadership Center, Windsor Halls, Wiley Hall, Third Street Suites, Córdova Rec | (-617,-34), (-581,74), (~-579,-138), ?, (-712,-131) |
| G6 north | `cary-quad`, `mackey`, `stadium-mall`, `slayter` | Cary Quadrangle (5 wings), Mackey Arena, Stadium Mall arch, Slayter Center | (-330,-570), (-174,-671), park way/301604963, (-718,-507) |
| G7 extras | `third-west`, `props-*` | 3rd & West, World's Largest Drum, Boilermaker statue (Greek photo), diversity tree, Purdue police car, CityBus bus | (-1322,47) |
| Integrator | — | `hifi-campus` region, shooter + walk mode on it, loader, spawns, nav, LOD, fast travel | x -1390..360, z -740..380 |

Each group works on its own branch `hifi/<group>` off `high-fidelity-maps` and writes a short
report in `docs/hifi/<group>.md` (what was built, references used, tris/draws/MB, known gaps).
