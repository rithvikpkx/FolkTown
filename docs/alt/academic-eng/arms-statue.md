# Neil Armstrong statue (Chas Fagan, 2007), Kirk Plaza

Reusable asset + helper for the `arms` hotspot. Built without Blender: a numpy port of the g7 statue pipeline.

## What was built

- **Figure** (`packages/saltline/public/campus/hifi/arms/statue.glb`, about 28.5k tris, about 0.22 MB, meshopt, one mesh with
  POSITION/NORMAL/COLOR_0, no material). Young Armstrong as a 1950s undergraduate at 125% scale (stature 2.25 m),
  sitting on the front edge of the upper block. Thighs level, shins hanging, loafers about 0.45 m above the paving. Right
  hand flat on books, papers and a slide rule on the stone at his right hip. Left hand on the left knee. Head turned
  about 60 to 70 degrees to his left. Patina is baked into vertex colours from mesh convexity: dark green-brown in the
  folds, mid brown in general, warm worn highlights on the knees, toes and other raised areas. These multiply a neutral
  bronze `MeshStandardMaterial` (metalness 0.55, roughness 0.3).
- **Far figure** (`statue-far.glb`, 1.9k tris, about 0.02 MB). The same mesh after meshopt simplify and quantize.
- **Plinth**, built in code in the helper (smooth sawn cream Indiana limestone: a plain cream material, no texture map, with
  vertex soiling toward the ground):
  - dark steel base strip, recessed: x −1.10..1.03, y up to 0.08
  - lower block: x −1.15..1.08, y 0.08..0.82, z −0.50..0.42
  - upper block: x −0.85..1.30, y 0.82..1.12, z −0.40..0.43. The seat is at 1.12 m. The upper block overhangs the
    lower one at +x (his left), and the lower block runs on past the upper at −x.
  - three half-round drill channels on the front faces near the −x ends. They sit at 0.12, 0.27 and 0.48 m and run
    down from the top edge, 0.22 m on the upper block and 0.16 m on the lower.
  - rough split end faces
  - the inscription decal "Neil Armstrong / BS Aeronautical Engineering 1955 / Honorary Doctorate 1970" on the front
    of the upper block, at its +x end
- **Helper** `packages/saltline/src/campus/hotspots/lib/alt-academic-eng-arms-statue.js`:
  `buildArmstrongStatue(G, { x, z, y = 0, yaw = 0, farDist = 120 })` returns `{ group, near, far, solids, stats }`.
  - Model frame: metres, y up, the figure faces +z, origin at the ground centre of the plinth.
  - `near` holds the full plinth, the inscription, and both figures. An internal camera-distance swap shows the far
    figure beyond 120 m (8 m hysteresis), and `?far=1` forces it.
  - `far` (plain plinth boxes plus the far figure) comes back detached and visible, for the caller's own far group.
  - The placement is baked into `near` and `far`, so they can be re-parented. `group` is left at the identity
    transform and holds `near`.
  - Solids: the two plinth blocks (concrete, walkable tops at 0.82 and 1.12 m), plus the torso and the legs (metal,
    noNav).
  - Stats: the figure's 28.5k tris plus the plinth (under 1k) near, about 2k far. 5 draws near, 3 far. `stats.tris`
    and `stats.trisFar` give the exact counts.
  - Also exports `ARMS_PLINTH` and `bronzeMaterial()`.
- Tools: `tools/alt-academic-eng/armstrong-statue.py` builds the figure. It does MakeHuman loading, .mhclo clothes
  fitting, Rodrigues FK, two-bone IK for legs and arms, hand and foot aiming, finger curl, linear blend skinning, props,
  vertex patina and a trimesh GLB. Run it with `uv run --with numpy --with trimesh --with pillow --with scipy --with
  networkx python tools/alt-academic-eng/armstrong-statue.py --export [--preview]`.
  - The pose parameters live in `armstrong-statue-pose.json`.
  - `armstrong-statue-pack.mjs` writes both GLBs (gltf-transform weld/join, meshopt, simplify for far).
  - `armstrong-statue-cams.mjs` prints the shot poses.

## Render checks

These views were checked against the two Flickr close-ups in demo-hotspot (`h=arms`):

- front-left at 1.2 to 1.45 m eye height
- left side
- back
- face
- 30 m
- 130 m (far)

The checks ran in one PIL preview round and three browser rounds. Round 1 to round 2 changes:

- The bronze was too orange and coppery, so it was darkened to a neutral dark brown.
- The upper block was too thick, so the block heights became 0.30 for the upper and 0.74 for the lower, a ratio of about 1:2.4 as in the photos.
- The overhang was reduced.
- The knees were dropped slightly.
- The speckled limestone texture was replaced with a plain cream stone.
- The head turn was increased.

Side-by-sides (`arms-statue-ref1.jpg`, `arms-statue-ref2.jpg`, with the Flickr photo on the left) and the back, 30 m and 130 m views are in
`docs/alt/shots/academic-eng/`. The side-by-sides embed the BY-NC-ND reference photos, so they are for internal
review only (`needs-clearance`).

## Gaps

- The jacket is MakeHuman `male_casualsuit05` (a quilted jacket with chest pockets), not the smooth open windbreaker.
  The trousers are the suit's jeans, not slacks. Shoes are `shoes04`, not penny loafers.
- The face and hair are a generic MakeHuman young male, not Armstrong's likeness. Fine at 5 m and beyond. Up close it
  reads as "a young man".
- The books, papers and slide rule are boxes.
- There is no baked AO. Patina is per vertex only, so there is no micro detail or gloss variation.
- No photos of the back or right side were available. Openverse returned HTTP 429 when I tried to fetch more
  close-ups. The back of the figure and plinth is inferred.
- The real lower block's −x end is slightly battered (wider at the base). Here it is a vertical rough face.

## Assets

| Asset | Source | Author | Licence |
|---|---|---|---|
| MakeHuman base mesh `base.obj`, `default.mhskel`, `default_weights.mhw`, targets `caucasian-male-young`, `male-young-…-maxheight` | https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data | MakeHuman team | CC0 |
| MakeHuman system assets: clothes `male_casualsuit05`, `shoes04`, hair `short02` | https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip | MakeHuman team | CC0 |
| Reference: "Purdue University 08-04-2013 - Neil Armstrong Statue 1" | https://www.flickr.com/photos/97578613@N08/13188964845 | David441491 | CC BY-NC-ND 2.0, `needs-clearance` (reference only, not shipped) |
| Reference: "… Neil Armstrong Statue 2" | https://www.flickr.com/photos/97578613@N08/13188976695 | David441491 | CC BY-NC-ND 2.0, `needs-clearance` (reference only, not shipped) |
| Reference: Commons Armstrong Hall 2016-03 / 2016-05 (statue from afar) | see `reference/alt/arms/sources.txt` | see file | CC BY-SA |
| Facts: sculptor Chas Fagan, Oct 2007 dedication, 125% scale, windbreaker, penny loafers, books, slide rule, plinth height for sitting beside him | purdue.edu news pages on the statue dedication (2007) | Purdue University | facts only |
