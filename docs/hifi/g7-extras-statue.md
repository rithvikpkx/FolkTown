# G7 extras: "The Boilermaker" statue (`props-statue`)

## Status (paused)

Paused 2026-12-01 ~00:13 by the owner. No Blender, Vite or Chrome processes are running. `/tmp/g7-shot.lock` was never acquired.

### Done (research only)
- **Exact site.** From an Esri z20 aerial plus Mapillary photos, the pedestal centre is at raw lat/lon-local ≈ (−257.0, −813.7). In the **campus.json frame that is ≈ (−256.8, −818)**. The campus.json frame ≈ raw + (+0.2, −4.3); for example, the Brees NW corner is raw (−245.3, −784.9) and campus (−245.0, −789.3). Wikipedia's coordinates (≈ (−243, −791)) are only accurate to about ±15 m.
- **What surrounds it:**
  - About 2.5 m east of the east sidewalk of John R. Wooden Drive (campus footway (−255,−783) → (−260,−804) → (−271,−851)).
  - North of the footway that branches east at raw z ≈ −800 (OSM way 945019084). Stairs with black railings go down east from there.
  - South of the Mollenkopf / Football Performance Complex (way 128488700; south face at raw z ≈ −821..−823).
  - Ross-Ade Stadium is to the west, across the road.
- **Facing.** The figure faces ≈ **ESE (bearing 110–120°)**, i.e. world direction ≈ (+0.9, 0, +0.4), toward the lower plaza. The right leg trails back toward the road. The raised right arm with the hammer is on the road/SW side. Evidence:
  - Mapillary face blur is on the east side of the head.
  - In tour-Greek-1, the photographer stands SE looking NW, with Ross-Ade on the left and the white Mollenkopf on the right.
- **Pedestal.** Black polished granite: a tapered truncated pyramid with chamfered vertical corners, a thin overhanging cap slab and a low plinth/ledge. About 1.8–2.2 m tall, and in plan about 3.6–4.0 m (along the facing direction) × 2.8–3.2 m.
- **Grounds.** A light-grey gravel/stone pad, then a crescent-shaped bed of tan mulch edged by round shrubs curving around the east and south (≈ 8–10 m across). A tall twin-shoebox street light (~8–9 m) stands WSW of the pedestal. OSM trees are at raw (−237.7, −802.9) and (−233.4, −802.6).
- **Figure and props.** Brimmed hard hat, short-sleeved shirt, belted trousers, boots. The right arm swings a sledge hammer overhead. He bends over an anvil on a ~1 m block; the anvil top is at about crotch height. The left hand holds a curved plate, and a pry bar leans against the block. The figure is ≈ 2.5× human size; the bronze is ≈ 5.5 m tall above the pedestal top.
- **Candidate mesh.** `readyplayer.me.glb` from the three.js examples: a realistic man with Mixamo-style bones, ~15.9k tris. The plan is to drop Outfit_Top (frock coat), Headwear (fedora), Eyes and Teeth. Still unchecked: whether Wolf3D_Body covers the torso under the coat. Soldier.glb and Xbot.glb were rejected.

### Half-done, file by file
- No repo files exist yet except this doc. No module, GLB, reference copies or shots.
- Research material is only in `/tmp/g7s/` (it can be lost and can be re-fetched):
  - `mly/*.jpg`, `mly.json` (Mapillary)
  - `aerial-z20.jpg`, `aerial-crop.png`
  - `overpass.json`
  - `Soldier.glb`, `Xbot.glb`, `readyplayer.me.glb`
- Scratch scripts are in `~/.gemini/antigravity/brain/3a8af4a2-f9ac-4dae-8232-1e87d6c757b1/scratch/`:
  - `mly.py`: Mapillary query; reads the token from `.env.local` and never prints it.
  - `tiles.mjs`: Esri tile mosaic, `node tiles.mjs 20 [ax,az,bx,bz]`.
  - `overpass.py`
  - `inspect2.py`: Blender render.

### Exact next steps
1. Copy working references (~1000 px JPGs, using sharp from `tools/`) and a `sources.md` into `reference/hifi/props-statue/`: the tour-Greek crop, Mapillary 320337316269232 / 2812524272357093 / 472489897173342, and the aerial crop.
2. Write `tools/g7-statue-build.py` (Blender headless):
   - Import RPM, remove the coat and hat, and check the torso.
   - Pose: right arm overhead holding the hammer, torso bent forward, left arm forward/down onto the plate, wide stance with the left foot forward.
   - Apply the armature and join the meshes.
   - Add the hard hat, hammer, anvil, block, plate and pry bar.
   - Scale to 5.5 m, face +X, origin at the feet.
   - Export the near GLB, plus a far GLB under 3k tris.
3. Compress with gltf-transform (weld → simplify for the far LOD → meshopt). Output `packages/saltline/public/campus/hifi/props-statue/statue.glb` and `statue-far.glb`, ≤ 4 MB in total.
4. Write `packages/saltline/src/campus/hotspots/props-statue.js`:
   - Centre at (−256.8, −818), facing ESE.
   - Procedural pedestal, pad, mulch bed, shrubs, sidewalk and footway with stairs and railings, street light and plaque.
   - Load with GLTFLoader + MeshoptDecoder (`three/examples/jsm/libs/meshopt_decoder.module.js`) and apply the bronze material (#4a3424, metalness 0.8, roughness 0.45).
   - Wrap the load in try/catch that logs once.
   - Swap near/far with a pump mesh at 200 m.
   - `solids` = pedestal footprint; check it against the building outers.
5. Take screenshots in at least 3 rounds while holding the G7 lock: the reference angle (low, SE), the Mapillary road view (from campus ≈ (−263, −797.7) looking N), an aerial and a far view.
6. Write JPGs to `docs/hifi/shots/g7-extras/statue-*`, finish this doc, and report the poses to the lead.

### References
- Reference photo: `reference/desktop-campus-map/Research/exterior-references/tour-Greek-1.jpg`
- Wikipedia: https://en.wikipedia.org/wiki/The_Boilermaker
- Purdue news, 2005 dedication: https://www.purdue.edu/uns/html3month/2005/051103.Burke.statded.html
- Commons photo (not yet fetched; the API returned 429): https://commons.wikimedia.org/wiki/File:Purdue_University,_West_Lafayette,_Indiana,_Estados_Unidos,_2012-10-15,_DD_08.jpg (Diego Delso, CC BY-SA)
- Mapillary (2021-03-03), https://www.mapillary.com/app/?pKey= followed by one of these IDs: 320337316269232, 2812524272357093, 472489897173342, 316244899888842, 811622133073450, 3592596417512394, 3022681094674540
- Esri World Imagery z20 tiles: https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/20/{y}/{x} (origin tile 271122, 395310); used for reference only
- OSM / Overpass ways 945019084, 128488700, 128488702, 5330616, 1073224742

### Asset ledger (planned)
| asset | path | source URL | author | licence |
|---|---|---|---|---|
| Base human mesh (readyplayer.me.glb) | packages/saltline/public/campus/hifi/props-statue/ (planned, posed/derived) | https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/readyplayer.me.glb | Ready Player Me / three.js examples | needs-clearance |
| Mapillary street photos (reference) | reference/hifi/props-statue/ (planned) | https://www.mapillary.com/app/?pKey=320337316269232 (+ IDs above) | Mapillary contributors | CC BY-SA 4.0 |
| Esri World Imagery aerial crop (reference) | reference/hifi/props-statue/ (planned) | see tile URL above | Esri, Maxar et al. | needs-clearance (reference only) |
