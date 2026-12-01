# G4 west: Honors College & Residences, Hagle Hall, Bechtel IDC, Black Cultural Center

## Report (finished 1 Dec 2026)

Four hotspot modules live in `packages/saltline/src/campus/hotspots/` and share one kit, `lib/g4-west-kit.js`. Every module exports `build(G, zone)` and returns `{ id, group, solids, update, stats }`. Geometry is in world coordinates and sits on y = 0. Each module has a near and a far LOD, switching at 250 m (260 m for honors); add `?far=1` to force the far LOD. All shots rendered with no console errors.

Coordinates: x is east and z is south, with the origin at the Bell Tower. Russell St runs along x ≈ -430, 3rd St along z ≈ 0.

| id | world centre | near tris | far tris | draws near / far | textures (MB, shared folder) | solids |
|---|---|---|---|---|---|---|
| `bcc` | (-461, -26) | 7,412 | 208 | 27 / 3 | 0.54 (brick-orange + normal) | OSM way/158620074 ring |
| `bechtel` | (-400, -26) | 3,680 | 50 | 25 / 3 | 0.63 (brick-red + normal) | OSM way/693623661 ring |
| `hagle` | (-402, 25) | 18,428 | 74 | 22 / 5 | 0.54 (brick-orange + normal) | OSM way/960201468 ring |
| `honors` | (-470, 110); HCRN about (-472, 55), HCRS about (-458, 167) | 96,550 | 208 | 17 / 3 | 0.63 (brick-red + normal) | HCRN way/470285119 + HCRS way/518434567 rings |

The textures sit in one group folder, `public/campus/hifi/g4-west/` (1.1 MB in total), which the four ids share. There are no per-id folders. Every other surface uses a canvas texture generated in code: ashlar limestone and cast stone, metal panel, ribbed panel, shingle, sidewalk scoring, the Hagle triangle paving, the grass tufts and the sign lettering.

### What was built
- **BCC (Black Cultural Center)**
  - Footprint follows the OSM ring.
  - **Curved buff cast-stone drum** facing 3rd/Russell (R 5.4 m, 225° of arc, 32-gon roof), in five bays between buttress pilasters:
    - each bay is curved wall with a flat window panel carrying two tiers of tall paired windows (2×3 below, 2×2 above), with aprons, panel margins, a moulding over the upper window and a band between the tiers
    - plinth, string course, cornice and coping carried round the curve
    - buttress pilasters with rusticated joints, bands carried across, a single setback above the parapet and a cap, and ground uplights
    - five colourful Black Cultural Center artwork banners (1.0 × 3.3 m) on iron brackets
    - warm, see-through windows with lit rooms behind
  - Red brick two-storey block, parapet at 9.4 m, with cast-stone water table, belt and coping. The taller NE side block rises to 11 m in **darker brown brick with brick piers** and a raised diamond lattice, with no belt course.
  - South face: punched windows and an **arched brick portal** with archivolt, keystone and circular medallion.
  - Entrance notch with a canopy. Blind east face with recessed panels and slit windows.
  - White octagonal roof lantern.
  - Site: entrance walk, mulch beds with ornamental-grass tufts, lamps.
- **Bechtel Innovation Design Center**
  - **Three levels** (ground storefront plus two glazed floors, parapet 12.5 m). The brief's 34,465 sf over a ~1,090 m² footprint gives 3 floors, and the photo proportions give a ~4 m ground floor under a ~6.5 m curtain wall. LiDAR reads 10.9 m, but that may predate completion; the taller reading follows the photo.
  - **Full-height curtain wall** on the south face and the Russell St return (4.8–11.4 m): reflective semi-transparent glass, a 1.5 m mullion grid with heavier mullions every third bay, transoms, a heavy transom at the level-3 floor line (8.1 m), timber fins, slab edge, ceilings, ducts and a guard rail behind the glass.
  - Dark ground-floor storefront base with a projecting silver soffit, and a dark band carrying **"BECHTEL INNOVATION DESIGN CENTER"**.
  - Ground floor: recessed glazing between dark grey piers, and the SW entrance.
  - **Deep light-silver canted aluminium cornice band.**
  - **Sunshade louvres** at the SW corner: open horizontal blades hung on 0.12 m vertical fins.
  - Russell St face: silver panels with a dark ribbed upper band, brick toward the north.
  - Brick rear with loading doors.
  - Roof: clipped-hexagon roof monitor and mechanical units.
  - Site: planting bed, lamps, bins.
- **Hagle Hall**
  - **Limestone drum** at the NW corner with curved three-tier glazing, plus strip windows on its flanks.
  - Clerestory glass ring under a **dark canopy roof that rises toward the corner**, with a light soffit and downlights.
  - Glass curtain strip on 3rd St with the entrance canopy and the **"HAGLE HALL"** letters.
  - Red-brown brick block with a **limestone base**: dark granite plinth, deep water table, rusticated joints, piers flanking the storefronts, a frieze and a heavy belt with a drip.
  - Upper storeys: grouped tall windows with three-light frames, deep reveals, limestone sills and brick soldier lintels; a limestone band under the 4th floor; and a cornice with frieze, coping and a secondary band.
  - Flat roof with mechanical units.
  - Site:
    - **triangle-patterned 3rd/Russell intersection**
    - scored walks, planting beds, white round planters, Purdue lamps
  - The sidewalk around (-402, 5) is kept clear for G7's World's Largest Drum prop.
- **Honors College & Residences (HCRN + HCRS)**
  - Six-storey red-brown brick bars:
    - limestone water table and belt over the ground storey, plus a frieze band
    - punched windows with limestone sills and lintels
    - large ground-storey windows
  - **Steep dark shingle roofs** with boxy dark dormers and stone-coped gable ends.
  - **HCRN north gable on 3rd St:**
    - stacked limestone-framed glass box over a 2-storey limestone entrance portal
    - limestone pier beside it
  - South gable bay.
  - Three east glass bays rising into the roof.
  - Two 4-storey hip-roofed wings to the west, straight plus 45° diagonal, with pier strips and paired windows. They enclose the courtyard, which has a semicircular path and a round plaza.
  - **HCRS:**
    - three cross-gabled sections, with a north entrance bay, east/west glass bays and a west projection
  - Site:
    - brick "Honors College & Residences" sign wall at 3rd/Russell
    - entrance walks and lamps

### Render-vs-photo rounds (shots in `docs/hifi/shots/g4-west/`, poses in `tools/hifi-poses/g4-west.json`)
- **Round 1:** first renders of every module.
  - Fixed facet orientation, wall holes and the portal walls.
- **Round 2:**
  - BCC: wider pilasters, back-to-back banners, alpha grass tufts.
  - Hagle: steeper canopy, light soffit, thicker fascia, taller clerestory, bigger sign, calmer paving.
  - Bechtel: light fascia, louvres wrapping onto the south face.
  - Honors: first render; no errors.
- **Round 3:**
  - Brick retinted to Purdue's deeper red-brown on every building. The raw ambientCG scans read orange or salmon in sun.
  - Honors glass-box spandrels changed to white.
  - Hagle paving changed to rows of single triangles.
  - Aerial and far shots checked for every id.
- **Round 4 (coordinator review, 1 Dec):**
  - Bechtel: rebuilt as 3 levels (12.5 m) with the full curtain wall, mullion grid, deep cornice band, dark storefront base and soffit, and vertical fins on the louvres. Two render-vs-photo rounds; then a warmer, brighter interior behind lighter glass (lit ceilings, wider lit timber fins) so the curtain wall doesn't read grey.
  - Hagle: limestone base and much more window and cornice detail; redder brick tint; trimmed canopy overhang with a darker soffit; viewpoint moved to match the photo. The rotunda and triangle plaza are unchanged. Two render-vs-photo rounds (a wider glass strip was tried and reverted because it shortened the wing). Polish pass: lighter orange-tan brick, light-blue see-through drum and strip glazing with lit floor plates and slab edges behind it, bluer punched windows, the triangle plaza extended to the corner walk, and the viewpoint moved to the plaza's NW corner so the paving fills the foreground as in the photo.
  - BCC: the octagonal front was rebuilt as a curved drum. Pilasters now step back once above the parapet, as in the photo. The drum has much more panel detail and the side block has darker brick. Two render-vs-photo rounds plus a pilaster-top fix. Polish pass: colourful artwork banners (title, drummer or dancer figure, kente band) on five drum pilasters; warm, see-through windows with lit rooms behind; raised diamond (diaper) brick lattice on the dark NE block, the slit windows opened up; and the main wall opened behind the portal arch so its glazing shows (it previously showed brick).
- Side-by-sides: `*-vs-photo-*.jpg`, reference photo left, render right.

### Suggested fast-travel viewpoints (eye level, on the street or sidewalk)
| id | camera x, y, z | look at |
|---|---|---|
| bcc | -435, 1.7, 0 | -452, 6.5, -18 |
| bechtel | -425, 1.7, 11 | -400, 6.5, -14 |
| hagle | -439, 1.7, -11 (NW corner of the 3rd/Russell plaza) | -408, 8, 14 |
| honors | -461, 1.7, -9 | -461, 12, 30 (HCRS: -436, 1.7, 118 → -458, 12, 165) |

### Known gaps
- **No trees or vegetation** apart from shrubs and grass tufts; the integrator handles trees.
- **Interiors:** only flat lit planes behind the glass.
- **Hagle:**
  - no World's Largest Drum (G7 owns it), and no "THANK YOU!" banner
  - drum glazing is simplified to horizontal tiers
  - the brick wings stay at their OSM length (way/960201468, 3rd St wing about 21 m). They now read longer because of the new viewpoint (the photo was taken from the north side of 3rd St) and the trimmed canopy overhang.
- **Bechtel:**
  - the 12.5 m height is a judgement call: it follows the floor area and the photo, not the 10.9 m LiDAR
  - the north and east faces are approximations, with no close photos
- **BCC:**
  - cast-stone colour comes from evening and car photos
  - roof lantern and rear faces are approximate
- **Honors:**
  - window rhythm is regularised rather than matched window by window
  - the wings' courtyard faces and the HCRS west side are not checked against photos (no references)
  - dormer count is approximate
  - HCRS roof intersections between sections are simple abutting gables
- **Far LOD** is deliberately minimal: coloured prisms plus the key glass and drum shapes.

## References (saved in `reference/hifi/<id>/`)
| file | source URL | author | licence |
|---|---|---|---|
| hagle/bd-Exterior-Day-1.jpg | https://browningday.com/wp-content/uploads/2023/03/Purdue-University-Hagle-Hall-Exterior-Day-1-scaled.jpg | Browning Day | needs-clearance |
| hagle/bd-Exterior-Evening-1.jpg | https://browningday.com/wp-content/uploads/2023/03/Purdue-University-Hagle-Hall-Exterior-Evening-1-scaled.jpg | Browning Day | needs-clearance |
| hagle/bd-Exterior-Evening-4.jpg | https://browningday.com/wp-content/uploads/2023/03/Purdue-University-Hagle-Hall-Exterior-Evening-4-scaled.jpg | Browning Day | needs-clearance |
| hagle/mly-a1.jpg, mly-a2.jpg | https://www.mapillary.com/app/?pKey=847980792797006 , ?pKey=1485892135084352 (Hagle site under construction, 2021-07) | lectrician1 (Mapillary) | CC-BY-SA 4.0 |
| honors/mly-b3.jpg, mly-b5.jpg | Mapillary pKey 3955190771183606, 4259217774130159 | kennystier (Mapillary) | CC-BY-SA 4.0 |
| honors/mly-c2/c3/c4.jpg | Mapillary pKey 508170657285841, 133982232111607, 1188238048292530 | Mapillary contributor (see pKey) | CC-BY-SA 4.0 |
| honors/mly-d2/d3.jpg | Mapillary pKey 946676429439748, 496734284971617 | Mapillary contributor (see pKey) | CC-BY-SA 4.0 |
| bcc/ and bechtel/ mly-c6/c7/c8.jpg | Mapillary pKey 3764767140317313, 853561688589899, 481173293101180 | Mapillary contributor (see pKey) | CC-BY-SA 4.0 |
| honors/ortho-indianamap-2023.jpg | https://di-ingov.img.arcgis.com/arcgis/rest/services/DynamicWebMercator/Indiana_Current_Imagery/ImageServer (exportImage, bbox lon -86.92026..-86.91843, lat 40.42519..40.42774, imageSR 4326) | IndianaMap / State of Indiana | public (verify) |
| owner folder | reference/desktop-campus-map/Research/exterior-references/tour-Honors.jpg, honors-news-pt-honors-collegeLO.jpg, tour-hagle-hall.jpeg, tour-Bechtel.jpg, tour-BCC.jpg | Purdue | needs-clearance |

Reading the orthophoto: the server squares the degrees, so x = -525 + 0.15·px and z = 91 + 0.196·(py - 940), using full-image pixels.


## Asset ledger (repo assets)
| asset | path | source URL | author | licence |
|---|---|---|---|---|
| Bricks101 colour + normal (1024 px) | packages/saltline/public/campus/hifi/g4-west/brick-red.jpg, brick-red-n.jpg | https://ambientcg.com/view?id=Bricks101 | ambientCG (Lennart Demes) | CC0 |
| Bricks092 colour + normal (1024 px) | packages/saltline/public/campus/hifi/g4-west/brick-orange.jpg, brick-orange-n.jpg | https://ambientcg.com/view?id=Bricks092 | ambientCG (Lennart Demes) | CC0 |
| canvas textures (ashlar, panels, shingle, sidewalk, triangle paving, grass, sky env, lettering) | generated in `lib/g4-west-kit.js`, `hagle.js` | n/a | generated in code | n/a |
| reference photos (not shipped in the game) | reference/hifi/{bcc,bechtel,hagle,honors}/ | see References above | see above | CC-BY-SA 4.0 (Mapillary) / needs-clearance (Browning Day, Purdue) |
