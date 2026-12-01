# G5 far west — Krach, Windsor, Wiley, Third Street Suites, Córdova

## Status (final report, 1 Dec 2026)

All five modules are done and committed on `hifi/g5-farwest`:
- shared kit: `packages/saltline/src/campus/hotspots/lib/g5-farwest-kit.js`
- modules: `krach.js`, `cordova.js`, `tss.js`, `wiley.js`, `windsor.js`
- footprint data: `hotspots/data/<id>.json`
- shots: `docs/hifi/shots/g5-farwest/`
- poses: `tools/hifi-poses/g5-farwest.json`
- headless checker: `reference/hifi/g5-farwest/check.mjs <ids>`

Every module was rendered with no console errors. Each one went through at least two render-vs-photo rounds; Krach had three.

| id | building(s) | centre (x,z) | near tris | far tris | draws near/far | solids | module + data |
|---|---|---|---|---|---|---|---|
| krach | Krach Leadership Center (way/327303064) | (-607,-30) | 18,056 | 53 | 20/4 | 1 | 14 KB + 47 KB |
| cordova | France A. Córdova Recreational Sports Center (way/128488703) | (-712,-131) | 11,146 | 211 | 22/7 | 1 | 18 KB + 55 KB |
| tss | Third Street Suites / Winifred Parker Hall (way/327303065) | (-525,-50) | 36,210 | 109 | 16/4 | 1 | 9 KB + 46 KB |
| wiley | Wiley Hall (GIS 290) + Wiley Dining Court (way/184280688) | (-563,-240) | 39,558 | 377 | 18/7 | 2 | 14 KB + 42 KB |
| windsor | Windsor Halls: Vawter, Warren, Wood, Shealy, Duhme + dining (GIS 22/23/24/228/229/25) | (-588,108) | 56,892 | 625 | 17/4 | 6 | 22 KB + 72 KB |

Shared costs:
- The kit is 27 KB.
- The kit textures are 1.2 MB in `packages/saltline/public/campus/hifi/g5-farwest/`: 6 ambientCG CC0 sets, colour at 1024 px plus normal at 512 px. They are shared by all five modules.
- The far LOD swaps at about 170 m and uses a canvas window-grid texture on simple prisms.
- Tree counts (walk trees via the shared env/trees look): krach 6, cordova 81, tss 9, wiley 106, windsor 87.

### Per building

**Krach.** 4 storeys of red brick (lightened and reddened in the polish pass).
- Two-storey vertical window ribbons with precast surrounds and thin mullions.
- A full-height corner glass bay at the SW.
- A storefront curtain wall under a thin flat canopy along 3rd Street.
- Precast cornice and parapet cap, sills, lintels and inset glass.
- Entrance doors, bike racks, benches and a monument sign.

**Córdova.**
- A cantilevered wedge roof over the east glass box.
- A see-through upper curtain wall with a lit interior: back wall, floor slabs, ceiling light strips and the climbing wall.
- A blue band with the "FRANCE A. CÓRDOVA RECREATIONAL SPORTS CENTER" lettering.
- A lower glazed south wing with tall glass and a deep roof overhang.
- A red-brick gym box, cream piers and a crosswalk plaza.

**TSS.** An E-plan of 5 storeys in red brick.
- A wide glass stair tower with light blue-green glazing, thin silver mullions and a green-glass slot on its east return.
- A dark storefront band under a black metal canopy.
- A brick "Third Street Suites" sign.
- Street trees use the shared species mix.

**Wiley.** An H plan.
- 4-storey brick wings with a white ground-floor panel band.
- A warm pinkish-tan limestone centre block and connectors.
- North-court lobbies with light glass, white frames and wide, shallow steps.
- Spruces at the courtyard edges.
- Dining Court: a hipped dark-shingle roof ring around a flat centre, cross gables and a rounded west end.
- Polish fix: the connector roofs no longer overhang the north courts. A clipping sliver had been inflated into a big grey slab.

**Windsor.** Five crescent Tudor halls.
- Steep slate roofs, cross gables with stone coping, gablets and chimneys.
- Paired stone-mullioned casements with white frames and stone sills/lintels.
- Wood's entrance tower with oriel, arched door, curvilinear gable, kneelers and finial.
- Flat-roofed dining blocks and the Wood appendix.
- The circle: a raised stone planter with cannas, a bronze seated reading figure and Purdue lanterns.
- Tris were cut from 95k to 57k: front-only window frames, no hidden frame mullions, and stone mullions without hidden faces.

### Honest gaps
- **Córdova:** the Street View views show a scale mismatch along the long east façade, so the bay count is approximate. The interior is a lit stand-in, not modelled.
- **Windsor:**
  - All five halls share one bar template; the per-hall differences (Duhme/Shealy details) are simplified.
  - Which side Duhme's tower is on was guessed.
  - The dining-block heights are guessed.
  - The statue and cannas are low-poly approximations.
- **Wiley:** there is no exterior photo of Wiley Dining Court, so it was built from the aerial and footprint only. The near end of the west wing's court face has few windows.
- **Tree season** is shared (default autumn), so trees cannot be set to summer green per module. TSS lindens show autumn colour, unlike the summer tour photo.
- **Krach:** the penthouse (LiDAR 23.7 m) is only a low rooftop box.
- **Textures:** all materials are tinted CC0 ambientCG sets, not photo textures of the actual buildings.
- **Street View:** some committed comparison shots (`*-vs-sv.jpg`) include Google Street View frames. These are needs-clearance, reference only, and can be dropped if not cleared. The raw frames in `reference/hifi/g5-farwest/sv/` are not committed.

### Suggested fast-travel viewpoints (eye level, on walkable ground)
| id | camera (x,y,z) | look at |
|---|---|---|
| krach | (-680, 1.6, -5) | (-630.3, 1.6, -10.6) |
| cordova | (-620, 1.8, -152) | (-664, 8, -140) |
| tss | (-497, 1.7, -8) | (-516, 10, -25) |
| wiley | (-586, 1.6, -279) | (-588, 4.5, -257) |
| windsor | (-575, 1.7, 109.5) | (-627, 9, 108) |

## References

| ref | URL | author | licence |
|---|---|---|---|
| tour-*.jpg | `reference/purdue-photos/` (existing repo refs) | Purdue | needs-clearance |
| Córdova east façade | https://commons.wikimedia.org/wiki/File:France_A_C%C3%B3rdova_Recreational_Sports_Center_Purdue_University_2016_01.jpg | Julian Herzog | CC BY 4.0 |
| Windsor (Wood) | https://commons.wikimedia.org/wiki/File:Windsor_Hall,_Purdue_University.jpg | KMart4Cite | CC BY-SA 4.0 |
| Windsor Halls | https://commons.wikimedia.org/wiki/File:Windsor_Halls.jpg | KMart4Cite | CC BY-SA 4.0 |
| Wood Hall postcard | https://commons.wikimedia.org/wiki/File:Wood_Hall,_Purdue_University,_West_Lafayette,_Indiana_(77507).jpg | Tichnor Brothers | Public domain |
| Meredith South panoramas (Windsor roofs) | https://commons.wikimedia.org/wiki/File:Purdue_University_Meredith_South_panoramic_view.jpg (+ v2, campus-from-top-floor) | Shocksingularity | CC0 |
| Rainbow over Third Street | Commons "Rainbow Over Third Street" | JMoga11 | CC BY-SA 4.0 |
| Aerial (reference only) | ESRI World Imagery export, bbox lon -86.923744..-86.919142, lat 40.425207..40.430271 | Esri, Maxar et al. | needs-clearance (reference only, not shipped) |
| Street View frames (11 Static API calls) | Google Street View Static API; pano ids in `reference/hifi/g5-farwest/sv/log.json` (not committed) | Google | needs-clearance (reference only; appear in `*-vs-sv.jpg` comparison shots) |
| Footprints | OpenStreetMap (`data/campus.json`); Purdue ArcGIS historic buildings (`data/raw/purdue-historic-buildings.geojson`) | OSM contributors; Purdue | ODbL; needs-clearance |

The Sasaki project pages for Krach and TSS returned a Cloudflare challenge, so they were not used.

## Asset ledger

| asset | path | source URL | author | licence |
|---|---|---|---|---|
| Bricks097 colour + normal | `public/campus/hifi/g5-farwest/bricks097-{c,n}.jpg` | https://ambientcg.com/view?id=Bricks097 | ambientCG (Lennart Demes) | CC0 |
| Bricks085 colour + normal | `public/campus/hifi/g5-farwest/bricks085-{c,n}.jpg` | https://ambientcg.com/view?id=Bricks085 | ambientCG | CC0 |
| Bricks094 colour + normal | `public/campus/hifi/g5-farwest/bricks094-{c,n}.jpg` | https://ambientcg.com/view?id=Bricks094 | ambientCG | CC0 |
| Bricks066 colour + normal | `public/campus/hifi/g5-farwest/bricks066-{c,n}.jpg` | https://ambientcg.com/view?id=Bricks066 | ambientCG | CC0 |
| Concrete034 colour + normal | `public/campus/hifi/g5-farwest/concrete034-{c,n}.jpg` | https://ambientcg.com/view?id=Concrete034 | ambientCG | CC0 |
| RoofingTiles003 colour + normal | `public/campus/hifi/g5-farwest/roofingtiles003-{c,n}.jpg` | https://ambientcg.com/view?id=RoofingTiles003 | ambientCG | CC0 |
