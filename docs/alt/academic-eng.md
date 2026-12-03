# academic-eng: engineering hero buildings (status at hand-off)

Branch `alt/academic-eng`. The previous session stopped on 1 December 2026 when the owner moved the project to a new session. Per-building notes are in `docs/alt/academic-eng/` and side-by-side shots in `docs/alt/shots/academic-eng/`. Team rules are in `docs/alt/academic-eng/TEAM.md`.

## Status per building

| id | way | state | near tris / draws | far tris / draws | notes |
|---|---|---|---|---|---|
| arms | 117146481 | at bar (8 demo rounds + walk-scene check; round 8 lowered the atrium to 16.6 m and made the NW "A" hole triangular, `arms-prow.jpg`) | 61.2k / 29 (statue incl.) | 2.4k / 10 | frame, atrium "A", wings, Kirk Plaza, statue (`lib/alt-academic-eng-arms-statue.js`, GLBs 0.24 MB) |
| potr | 117147170 | at bar (3 rounds) | 19.5k / 34 | 314 / 3 | `academic-eng/potr.md` |
| phys | 74340895 | at bar (3 rounds) | 41.5k / 24 | 206 / 5 | `academic-eng/phys.md`; SE bay 5 left for the skywalk |
| bhee | 158307860 | at bar (3 rounds, `bhee-front-sbs.jpg`, aerial, far) | 41.3k / 33 | 146 / 7 | `academic-eng/bhee.md` |
| msee | 158307858 | at bar (3 rounds, `msee-mall-sbs.jpg`, `msee-rear-sbs.jpg`, aerial, far) | 31.9k / 28 | 54 / 5 | `academic-eng/msee.md`; both skywalks (way/1033674919, 1033674918) included |
| dsai | 117146492 | at bar (3 rounds, `dsai-photo-sbs.jpg`, `dsai-roof-sbs.jpg`, aerial) | 32.1k / 27 | 164 / 8 | `academic-eng/dsai.md`; 1930 wing + 1989 U + 2024 entrance + green roof |
| me | 158307862 | at bar (3 rounds, `me-gatewood-sbs.jpg`, `me-postcard-sbs.jpg`, aerial, far) | 32.2k / 31 | 239 / 9 | `academic-eng/me.md`; 1930 range + Gatewood wing + shops; American Railway Building excluded |
| frny | 117146497 | at bar (5 rounds incl. 2 mall critiques, `frny-arch-sbs.jpg`, `frny-ne-sbs.jpg`, `frny-mall-sbs.jpg`, aerial, far) | 27.5k / 36 | 246 / 8 | `academic-eng/frny.md`; 1939 L + 2004 addition + Engineering Mall walk with pedestals |
| hamp | 117146495 | at bar (4 rounds incl. critique: white frames, clear glass, normal-mapped reliefs, cheek walls + bollards, `hamp-main-sbs.jpg`, `hamp-nw-sbs.jpg`, `hamp-wide-sbs.jpg`, door, aerial, far) | 44.4k / 26 | 133 / 6 | `academic-eng/hamp.md`; 1952 L + NW end block + lab blocks, 5-bay main entrance with relief panels |
| wang | 301932787 | at bar (6 rounds, buff brick canvas texture, `wang-ded-sbs.jpg`, `wang-cso1-sbs.jpg`, `wang-cso2-sbs.jpg`, aerial, far) | 20.8k / 30 | 178 / 8 | `academic-eng/wang.md`; brick body + entrance tower with barrel roof + glazed slot + silver tower with radome + NE barrel bay |
| wang-fence | (none, adds to wang) | at bar (round 5 critique, in-game `wang-cso1-sbs.jpg`) | 14.8k / 2 | 1.2k / 2 | `academic-eng/wang.md`; terrain-aware post-and-chain median fence on Northwestern Ave, raised median curb |
| armory | (hotspot) | at bar, exterior only (4 rounds: sash parallax glass + interior inset, tile roof both slopes, louvred monitor, tapestry brick, shade trees, iron fence, hedge, `armory-*-sbs.jpg`, aerial) | 30.0k / 41 (9.7k interior; trees instanced) | 72 / 9 | `academic-eng/armory.md`; drill-hall interior unchanged |
| hagle | 960201468 | at bar (4 in-game rounds: camera, paver pattern, brick, blue drum glass, SE service apron, `hagle-nw-sbs.jpg`, `hagle-russell-sbs.jpg`, `hagle-west-sbs.jpg`, `hagle-se-sbs.jpg`, aerial, far) | 13.2k | 105 | `academic-eng/hagle.md`; drum + prow roof + 3rd St wing + banner block + triangle-paver intersection |
| bechtel | 693623661 | at bar, exterior (4 in-game rounds: matte silver rainscreen, charcoal slots, reflective curtain wall, young street trees, sidewalks, shrub bed, `bechtel-main-sbs.jpg`, `bechtel-west-sbs.jpg`, `bechtel-east-sbs.jpg`, `bechtel-wall-sbs.jpg`, aerial) | 14.8k (incl. interior) | 90 | `academic-eng/bechtel.md`; walk-in makerspace interior unchanged |

## Checks done
- Merged `high-fidelity-alternate` (e0e2fc4). The build, `node tools/saltline-check.mjs` and the `?walk=1` check all passed with 0 console errors.
- Walk scene (`tools/alt-academic-eng/world-shots.mjs`, poses in `tools/alt-academic-eng/world-poses.json`, `EXTRA='&at=arms'`):
  - ARMS loads with `terrainAware`, group y 1.68, near/far LOD swap correct.
  - The prow, Kirk, aerial and far views are fine.
- **Open question.** Without `&at=arms`, with the camera placed by `__setShot` at the prow, the ARMS group reported `visible: false`, while BHEE, MSEE, PHYS and POTR were visible. With `&at=arms` it renders. This is probably the player position versus the shot-camera mismatch, so check in-game.

## Next steps
1. Finish MSEE plus the skywalks, BHEE notes, and DSAI. Then do ME (with the glass Gatewood wing), FRNY, HAMP and WANG, with 3 or more photo rounds each.
2. ARMS polish:
   - the wing O→P face (sign, tall bays, steps)
   - sign brightness on the shaded face
   - the statue's bronze is slightly orange
3. Check the Engineering Mall tie-in (`engineering-fountain` paths) for POTR, BHEE, MSEE, ME and PHYS.

## Open items at wrap-up (2 Dec 2026)
- **Lynn Hall + Brunner vet hospital** (`lynn.js`, `vet-hospital.js`): only the baseline in-game round has been shot (poses in `tools/alt-academic-eng/vet-world-poses.json`). The shared vet-kit pavers are now a running bond at true scale and the window glass is less reflective (it read green). Still to do: re-aim `w-lynn-ne`, `w-lynn-vpth`, `w-vet-addl` and `w-vet-entb` closer, as the photos are; add a `w-vet-link` pose; move the `[16,-10,'locust']` tree that blocks the NE view; clear the mature trees north of block A that block `w-vet-corner`; swap the garden lindens for young columnar trees; use finer shrubs.
- **Lawson and CL50**: not started this round. Lawson's far LOD measured 0 tris in game, so check its far group first. The hifi-v2 refs and poses are in `reference/hifi-v2/exteriors/{lawson,cl50}` and `tools/hifi-poses/alt-academic-eng-{lawson,cl50}.json`.
- **Hagle/Bechtel round 5** (coordinator notes): drum glass is brighter sky-blue with 16 silver mullion caps, the drum stone is creamier, the brick is warmer orange-red, `noGrass` now masks the paving on both modules and the Bechtel 3rd St sidewalk is extended west. The Bechtel ground floor has low-reflection glass, a warm soffit and LED strips. Re-shoot `h01` and `b01` against the photos to confirm the brightness.

## Assets

Nothing new is downloaded into the game for these buildings except the statue GLBs. Every other surface reuses textures already in the repo and already recorded by their owners.

| shipped asset | used by | source | author | licence |
|---|---|---|---|---|
| `public/campus/hifi/arms/statue.glb`, `statue-far.glb` (0.24 MB) | arms | built by `tools/alt-academic-eng/armstrong-statue.py` from the MakeHuman base mesh, skeleton, targets (https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data) and system assets `male_casualsuit05`, `shoes04`, `short02` (https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip) | MakeHuman team | CC0 |
| `hifi/g5-farwest/bricks085` PBR set | arms | https://ambientcg.com/view?id=Bricks085 | ambientCG | CC0 |
| `walk/walc/limestone-hifi.jpg`, `brick-hifi.jpg`, `brick-n.jpg`, `roof-tile*.jpg`, `hifi/walc/pavers.jpg` | arms, phys, dsai, me | reused from the WALC module, recorded in its notes | see WALC | see WALC |
| `walk/concrete-albedo.jpg`, `pavers-albedo.jpg`, `grass-albedo.jpg` | all | reused from the base walk scene, recorded in `docs/assets.md` | see there | see there |
| procedural canvas textures (far-LOD bay atlases, signs, glass, soffit panels) | all | generated in code | n/a | n/a |

Reference photographs are not shipped. They are only used for modelling and the side-by-side shots in `docs/alt/shots/academic-eng/`. Each file's URL, author, licence and size is listed in `reference/alt/<id>/sources.txt`:

| id | photos | licences (summary) | `needs-clearance` |
|---|---|---|---|
| arms | 23 | Commons: Julian Herzog CC BY 4.0, Diego Delso CC BY-SA 3.0, JMoga11 CC BY-SA 4.0, Alexeenko CC0. Flickr: rogersmj BY-NC, thoth188 BY-NC-SA, David441491 BY-NC-ND, boilermakerWes BY-NC-ND, English106 BY 2.0 | the 10 NC/ND Flickr images |
| potr | 5 + ortho note | Purdue CoE page, Flickr jkozik and BoilerMap (all rights reserved), BSA LifeStructures photo. Aerial crops (Esri, IndianaMap CC0) scratch only | 5 |
| phys | 8 | Julian Herzog CC BY 4.0, Tichnor Brothers public domain, Boston Public Library BY 2.0; Flickr davydeagle, BoilerMap, laurenkdavis (all rights reserved), thoth188 BY-NC-SA | 5 |
| bhee | 2 | Purdue ECE news (photographer not credited) | both |
| msee | 3 | Purdue ECE pages (unknown), Jainrajat11 CC BY-SA 3.0 | 2 |
| dsai | 3 | JMoga11 CC BY-SA 4.0, MSKTD & Associates architect photo (all rights reserved) | 1 |
| me | 19 | Commons: Alh225 CC BY-SA 4.0, Diego Delso CC BY-SA 3.0, Chris Light CC BY-SA 3.0, Jasari and Tichnor Brothers public domain, Amerique, Geek404 | 0 |
| frny | 10 | Commons: Okla201919 CC BY-SA 4.0; Flickr all rights reserved (BoilerMap, Schmidt Associates, bellanox, Aim's Knitting) | 9 |
| hamp | 11 | Flickr: artistmac BY-SA 2.0; the rest all rights reserved (BoilerMap, bellanox, JFeister, janedsh) | 10 |
| wang | 4 | CSO Architects project photos and Purdue News Service photos (credit unknown) | 4 |
| arms statue | 2 | Flickr David441491 BY-NC-ND 2.0 (see `academic-eng/arms-statue.md`) | both |
| armory | 6 (+1 excluded: 06 is UW-Madison's Red Gym) | vaxomatic CC BY 2.0, artistmac CC BY-SA 2.0; Purdue newsroom/collections, courthouselover and BoilerMap all rights reserved (list in `reference/hifi/armory/SOURCES.md`) | 4 |
| hagle | 9 | Browning Day project photos, Purdue Bands, Google Street View stills 2026, Purdue tour (list in `reference/alt/hagle/sources.txt`) | 9 |
| bechtel | 6 | Purdue tour photo, Google Street View stills 2026 (`reference/alt/bechtel/sources.txt`) | 6 |
