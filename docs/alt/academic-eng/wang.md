# wang: Seng-Liang Wang Hall

OSM way/301932787, 516 Northwestern Ave. CSO Architects, 2014. DSM max 23.9 m (the radome on the silver tower), brick parapet 18.3 m.

## Frame and massing
- st frame of `lib/alt-academic-eng-phys-kit.js` (s along U = NW, t along V = NE). The OSM footprint is axis-aligned in it.
- Brick body s 139.2 (SE end) to 242.8 (NW end), t 307.6 (Northwestern Ave face) to 338.6 (parking-lot face), four storeys to 18.3.
- Entrance tower s 178 to 199.5, bumped out to t 305.2, coping 19.6, standing-seam barrel roof (axis along s, rise 2.1).
- Glazed slot s 199.5 to 204.5 between the tower and the NW wing, full height.
- Silver metal-panel tower s 136 to 151, t 321.2 to 339.9, 23.4 m, with the white radome (about 4.9 m across) on a drum.
- NE barrel bay s 182.6 to 199.6, bumped to t 341.1, curtain wall over floors 2-4 and a double door.
- Roof (z20 ortho): white membrane, two screened plant wells, two big fans at the NW end, air handlers, a white lift penthouse.

## Facade system (cso-01, cso-02, ded-s)
- Ground floor: limestone colonnade, piers limestone to 2.95 m with brick heads, storefronts recessed 2.3 m behind light fascia panels, "PURDUE FEDERAL" signs, doors.
- Limestone band at 3.95-4.55.
- Floors 2-3: one tall window pair per bay (5.75-11.4) on a limestone sill, limestone head band.
- Floor 4: window pairs (13.2-16.0) under limestone lintels.
- Deep limestone cornice band and coping (17.3-18.3).
- Window frames light silver grey; mixed red-brown brick.
- Entrance tower: brick with a 3-bay curtain wall over floors 2-4 in a limestone surround, limestone piers on the ground floor, recessed lobby; the long grey canopy signed "Seng-Liang Wang Hall".
- NE face (parking lot): punched brick ground floor with doors, the same window system above.

## Site
- Northwestern Ave sidewalk, beds with lavender, shrubs and young honey locusts between cross walks, the plaza walk under the colonnade.
- SE plaza: curved walk from the street to the silver tower door, bike racks, foundation beds, the "516" limestone monument.
- Street lights at the curb, Purdue lanterns, benches, bins, OSM street trees.
- The post-and-chain median fence on Northwestern Ave: separate terrain-aware module `hotspots/wang-fence.js` (id `wang-fence`), so the road is not flattened by wang's lift. Raised 0.64 m concrete median curb, 55 black iron posts (1.0 m, collar, cap and ball) at 2.44 m along the median between the two carriageways (WANG frame s 130..262), two sagging chain swags per span. About 14.8k tris near, 1.2k far (220 m), 2 draws, no solids.

## Built (`hotspots/wang.js`, kit `lib/alt-academic-eng-wang-kit.js`)
- All of the above. Far LOD (beyond 250 m): farTex walls, tower boxes, radome (178 tris, 8 draws). `view` from the Northwestern Ave sidewalk NW of the entrance, facing the tower.

## Stats
Near about 20.4k tris, 31 draws (30 plus the `wang-veil` group: the tower storefront of bays 0 to 2 and the bay-0 door, hidden while the interior shows). Far 178 tris, 8 draws. Interior (lazy, `lib/alt-academic-eng-int-wang.js`): 29 meshes, 11.0k tris, 8 lights; see `interiors.md`. Canvas textures only (buff brick, windows, curtain wall, metal panels, standing seam, screens, signs), plus the shared walc limestone.

## Rounds
1. First build vs cso-01, cso-02 and ded-s. Massing, tower, slot, silver tower and radome matched. Brick too orange, pier heads should be brick, frames too dark, silver panels too white, canopy too dark.
2. Browner brick, brick pier heads over limestone, light silver frames, grey canopy fascia, greyer metal panels, poses matched to ded-s and cso-01.
3. One opening per window pair with a wide metal mullion, lighter storefront glass, poses moved across the street.
4. The walc brick texture could not be tinted to the real buff/grey-brown brick (it stays maroon), so the brick is now a canvas texture (`buffBrickTex`: mixed tan, grey-brown and a few dark units in running bond, light mortar, 2.4384 m tile). Glass tinted teal as in cso-02; the silver tower panels are a darker, more matte grey.

5. Coordinator critique: cso1 reshot in game from the Northwestern Ave photo spot with street, lamps, the new median fence and street trees (`wang-cso1-sbs.jpg`). Brick darkened to the photos' mid grey/red-brown, limestone greyed, a darker soffit and fascia material in the ground-floor arcade so the storefronts read recessed behind the piers.
6. Coordinator critique: a continuous row of young street trees (linden/locust, 7.4 m spacing, skipping the street lights) in square iron grates along the whole Northwestern Ave curb strip, as in the CSO photo. cso1 reshot at `&tod=noon`.

## Gaps
- The fence uses chains; the photos might show rigid rails between some posts.
- The SW face corner glazing on the silver tower is a guess (no photo of that face).
- The ground lobby (layout inferred) and the floor-2 ProEd suite are walk-in: `docs/alt/academic-eng/interiors.md`, section `wang`. Floors 3 and 4 and the rest of the ground floor stay solid.

## Assets
All in `reference/alt/wang/` (reference only, not shipped), all needs-clearance (listed in `docs/assets.md`):
- cso-01, cso-02 (exterior) and cso-03 to cso-08 (interior: huddle, corridor, open floor, cafe, maker lab, classroom): CSO Architects project photos, photographer not credited, licence unknown.
- ded-s: Purdue news dedication photo, licence unknown.
- rib-s: Purdue news ribbon-cutting photo, licence unknown.
- Textures shipped: canvas generated, plus the shared `maple.jpg` (interior wood) and the walc limestone, already in the ledger.

## References
`reference/alt/wang/` (cso-01, cso-02, ded-s, rib-s, with `sources.txt`); the rest in `data/raw/alt-academic-eng/wang/` (not committed). Not shipped, all needs-clearance:
- cso-01..08: CSO Architects project page https://www.csoinc.net/projects/seng-liang-wang-hall/ (photographer not credited).
- dedication.jpg / ded-s.jpg: Purdue news, https://www.purdue.edu/uns/images/2014/wang-dedication.jpg.
- ribbon.jpg / rib-s.jpg: Purdue news ribbon cutting.
- work/ortho-*.jpg: aerial crops for the roof plan (scratch only).
