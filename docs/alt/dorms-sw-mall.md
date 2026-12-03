# dorms-sw: Memorial Mall and Black Cultural Center upgrades (helper mall-bcc)

Two existing hotspot modules were brought up toward the WALC / Third & West bar. Each was shot as it stood, compared with the
photos, and the biggest visual gaps were fixed first. Pairs are photo | render, in `docs/alt/shots/dorms-sw/`. Every render is an in-game frame (`tools/alt-dorms-sw/world-shots-mall.mjs`,
`EXTRA='&tod=noon&season=summer'`, poses in `tools/alt-dorms-sw/world-poses-mall.json`), so the real ground, trees and
neighbours show.

## Black Cultural Center (`bcc`)

- Module: `packages/saltline/src/campus/hotspots/bcc.js`, OSM way/158620074, world centre about [-461, -26].
- View: `{ x: -436, z: -2 }`, looking NW at the SE rotunda.
- Stats: 13,112 tris near, 290 far; 44 draws near, 5 far.
- Commit: 75dfdc3.

What changed:

- Two-tone walls: buff cast-stone ground storey with pilaster strips and a sloped water table under red brick upper walls.
- A diamond-net brick frieze on the upper storey, and diaper-brick decals on the windowless NE auditorium block.
- The SE rotunda got cast-stone pilasters and colourful artwork banners on brackets.
- The 3rd Street keyhole portal got planters and the fish sculpture.
- Site, from photos 02, 05 and 07:
  - a white sedum and ornamental grass bed on the south front
  - a three-row pink and white sedum arc round the rotunda
  - a yellow spiraea in the notch
  - boxwood rows on Russell Street and on the north side
  - four acorn lamps, a blue-light phone and a bike rack

Pairs (in game, noon): `bc-1-se-rotunda.jpg` (photo 01), `bc-2-portal.jpg` (02), `bc-3-sw-wing.jpg` (06),
`bc-4-ne-tower.jpg` (07), `bc-5-north.jpg` (03), `bc-6-aerial.jpg` (04). In bc-4 a world street tree on Russell stands in
front of the NE block, and the photo's bare winter trees are summer canopies in game.

Gaps:

- The rotunda's cast stone is flatter and yellower than the photo. It has no rustication joints and no uplights.
- The fish sculpture is undersized.
- The roof lantern is unchanged from the earlier pass.
- The grass bed is drawn as clumps, not real ornamental grasses.
- There is no accessible parking stall.

## Memorial Mall (`memorial-mall`)

- Module: `packages/saltline/src/campus/hotspots/memorial-mall.js`, BOX x -110..70, z 120..400, world centre [-20, 258].
- View: `{ x: -58, z: Hello Walk }`, looking east along Hello Walk.
- Stats: MALL_STATS.
- Commit: MALL_SHA (in progress).

What changed, in order of visual impact:

- **Flower beds.** The old icosahedron blobs were replaced by a new lib, `lib/alt-dorms-sw-mall-plants.js`.
  - It draws lumpy leaf-mat clumps with canvas bloom textures in pink, mixed white/lilac, orange, caladium and ivy, plus alpha
    canna fans.
  - Beds are now dense carpets.
  - The palettes follow the photos:
    - Class of 1897 gate beds: pink impatiens with cannas (photo 04).
    - East circle gateway: orange and red with white-lilac, caladium at the edge and cannas (photo 01).
    - West plaza crescents: pink and mixed.
- **Class of 1897 gate** (photo 04). Rebuilt in a grey weathered rock face: 2.0 m rock-faced main piers with plain block caps,
  shorter terminal piers, two-course wing walls, and the spear fence set behind the walls.
- **East circle gateway pillars** (photo 01). These are now cream rock-faced shafts with plain block caps and bronze plates,
  replacing the hipped caps and carved tablet.
- **John Purdue's grave.** The invented "granite ledger" is replaced by the real arrangement shown in the Commons photo: a weathered,
  round-topped headstone with a sunk face panel on a low concrete base. The Class of 1946 bronze plaque lies in front, its title
  and "Dedicated April 26, 1997" lettered and its body text drawn as lines. Ground cover surrounds it, and the iron posts and swag
  chains are kept.
- **Hedges and lawn.** The clipped box hedges were re-toned toward the photo's lighter green. The mown-stripe patches were cut
  back because they showed as pale circles in the world. The module now returns `noGrass` polygons for every bed, so the world's
  grass tufts no longer grow through the flowers.

Pairs: MALL_PAIRS.

Gaps:

- Trees come from the shared tree system (`env/trees.js`), so they are not the big, dense elm/oak canopy of the photos. That
  file is shared and was not edited.
- The west plaza bed palette and the flagpole position are guesses.
- The gateway pillars are still regular boxes. The real 1890s shafts are irregular and heavily weathered.
- The plaque body text is not legible.

## Assets

- No new textures or models. Every texture is either generated on a canvas in code or is an existing team texture:
  - code-generated: bloom mats, canna blades, the 1946 plaque
  - existing team textures: `hifi/memorial-mall/limestone.jpg`, `slab.jpg`, `gate-1897.jpg`, `walk/leaves-albedo.jpg`,
    `walk/grass-albedo.jpg`
- Reference photos added under `reference/alt/memorial-mall/` (all Wikimedia Commons, details in its `sources.txt`):
  - `commons-John_purdue_grave.jpg`, Nowimnthing, CC BY-SA 3.0
  - `commons-Purdue_MainCampus.jpg`, Yassie, public domain
  - `commons-Purdue_UniversityHall.jpg`, Yassie, public domain
  - `commons-University_Hall_Purdue_University_2016_01/02/03.jpg`, Julian Herzog, CC BY 4.0
  - `commons-2816_px_-_University_Hall_Purdue_University_Fall_2006.jpg`, Abhijitsathe, CC BY 3.0
  - `commons-Purdue_University_Hall_-_panoramio.jpg`, Panoramio upload bot, CC BY 3.0
- BCC: Commons has no photos of the building, so the existing set in `reference/hifi-v2/exteriors/bcc/` was used. Its licences
  are in that folder's style sheet. The Google Street View frame (02) is `needs-clearance`. `reference/alt/bcc/sources.txt` lists
  what was used.
