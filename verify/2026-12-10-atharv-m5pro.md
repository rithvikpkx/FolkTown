# GPU verifier report: 2026-12-10, Atharv's MacBook Pro M5 Pro (ft-verifier-atharv)

Same machine and setup as [2026-12-08](2026-12-08-atharv-m5pro.md) and [2026-12-09](2026-12-09-atharv-m5pro.md). This
session still runs in the background session: agyfleet restarted it at 20:42 on 12-09, not from the desktop, and
`launchctl managername` prints `Background` (rafprobe at 20:45 on 12-09: 32.6 Hz), so browser runs are functional only
until an operator restarts it from the desktop. The Mac has been on battery since about 19:55 on 12-09 (73 % at 23:52,
71 % at 00:03), in High Power. The fps reference is the 12-08 High Power baseline of `8782b502`.

## dev `8782b502` (unchanged since 12-07 13:02; on battery, High Power)

### OPEN row checked while dev is idle: V-INT-008 (landmark interior authoring standard): not scored

- **Why this check.** At 23:52 on 12-09 dev was still `8782b502`, `tasks/merged/` was empty and `perf/` had no report,
  so I read one more P0 row that depends on nothing and that no task names: V-INT-008
  (`docs/final-vision.md:2104-2109`). Acceptance: [cpu] "A data check confirms each landmark id has a reference folder
  with at least 6 images (or a note listing every image found) and a layout note." [gpu] "For every landmark interior,
  a side-by-side shot of the matched pose against its reference photo is rendered by the screenshot harness and passes
  the visual rubric (same space, same major features in the same places)."
- **This machine.** File and code reading and a Node scan on the CPU, 23:52–00:15, on battery and High Power. No
  browser ran, so the slow headless Chrome plays no part.
- **Which landmarks.** The row covers §4.4 to §4.11. §4.4 holds rules only (V-INT-026 to V-INT-028), as do V-INT-029
  (the dining-court rule) and V-INT-042 (beds), which leaves 35 landmark rows from V-INT-030 to V-INT-065. V-INT-066
  (`:2530`) counts "31 landmarks" in §4.5 to §4.11, so the vision disagrees with itself (owner question below).
  - The 35 rows name 40 interiors: V-INT-048 names Wetherill and Brown, V-INT-054 TREC, Lambert and Holloway,
    V-INT-059 the police and fire stations, and V-INT-061 Elliott and the Hull Band Complex.
  - Where no hotspot module carries the name, I matched by hand: the Student Health Center (V-INT-058) is the PUSH
    layout in `cov-stadium-health.js`, Holloway Gymnasium is built inside `mackey.js` (`:229`), the police station is
    in `dp-west.js` and the fire station in `dp-northwest.js`.
  - No list of landmark interiors exists in the code or data for a check to read (V-INT-066 asks for one).
- **Reference folders.** Interior references sit in two places, and some packs also keep interior photos at the top
  level of a building's folder.
  - `reference/hifi-v2/interiors/` has 32 folders. Its README lists 12 packs: 6 with a `layout-spec.md` (walc, union,
    stewart-hicks, bechtel, mackey, armory) and 6 lobby packs with a `lobby-notes.md` (krach, cl50, lawson, elliott,
    cordova, honors). The other 20 folders each have a `layout-spec.md` but are not in the README (airport-h6,
    airport-niswonger, arms, beering, birck, brown, hillenbrand, hovde, knoy, lilly, math, me, msee, phys, recitation,
    stanley-coulter, stewart, univ, wang, wthr), and elliott has one too: the README is out of date.
  - `reference/alt/<id>/interior/` (23 folders) and `reference/alt/birck-interior/` hold interior photos with a
    `sources.txt`, and the layout notes point at them (hillenbrand's: "Photos: `reference/alt/hillenbrand/interior/`").
  - Top-level folders mix interior photos with exteriors: the Armory's 4 drill-hall photos are in
    `reference/hifi/armory/`, and the airport's interior photos are in the `reference/alt/airport-*/` folders.
  - The README's image counts include floor plans and maps: walc's 12 are 2 plans and 10 photos, union's 9 are 3 plans
    and 6 photos, stewart-hicks's 9 are 5 plans and 4 photos (1 of Hicks, 3 of Stewart), and mackey's 3 are a seating
    chart and 2 photos.
- **My scan.** `vint008-refs.mjs` (a verifier tool, not a repo test) reads the 35 rows from the vision and maps them to
  the 40 ids. For each id it finds every reference folder, counts the images (JPEG, PNG and WebP) and reads the notes.
  It also follows the module's imports to `interior-kit.js` and takes the built list from the 12-09 interior budget run
  (91 interiors). A layout note is a `layout-spec.md` in an interior folder; a `lobby-notes.md` is counted apart. The
  line doesn't say whether plans count as images or whether the 6 must be in one folder, so the scan judges three ways:
  - strict: at least 6 images in the id's interior folders;
  - loose: those plus top-level files whose name says interior (such as `interior-drill-hall-truss-bw.jpg`);
  - literal: at least 6 images in any one of the id's reference folders, which the line's words allow;
  - each way, fewer images pass when a note names every image and says the search found no more (Brown's and Hicks's
    notes do).
- **Results.** Images: interior-folder images + interior-named top-level files / the largest folder. Notes: L
  `layout-spec.md`, B `lobby-notes.md`, P `poses.json`, S a search note. "lobby": enough images, but a lobby note only.

  | Row | Id | Interior | Images | Notes | Strict | Loose | Literal |
  |---|---|---|---|---|---|---|---|
  | V-INT-030 | ford-dining | hand-built | 4+0/6 | – | FAIL | FAIL | FAIL |
  | V-INT-031 | wiley-dining | hand-built | 4+2/15 | – | FAIL | FAIL | FAIL |
  | V-INT-032 | earhart | hand-built | 3+0/12 | – | FAIL | FAIL | FAIL |
  | V-INT-033 | hillenbrand | hand-built | 4+0/14 | L P | FAIL | FAIL | PASS |
  | V-INT-034 | windsor | hand-built | 9+0/59 | – | FAIL | FAIL | FAIL |
  | V-INT-035 | walc | hand-built | 12+0/12 | L | PASS | PASS | PASS |
  | V-INT-036 | hicks | hand-built | 12+0/13 | L S | PASS | PASS | PASS |
  | V-INT-037 | stewart | hand-built | 11+4/13 | L P | PASS | PASS | PASS |
  | V-INT-038 | union | hand-built | 9+0/9 | L | PASS | PASS | PASS |
  | V-INT-039 | world-book-store | none | 0+0/2 | – | FAIL | FAIL | FAIL |
  | V-INT-040 | cary-quad | hand-built | 2+0/34 | – | FAIL | FAIL | FAIL |
  | V-INT-041 | honors | hand-built | 7+0/8 | B | lobby | lobby | lobby |
  | V-INT-043 | bechtel | hand-built | 9+0/9 | L | PASS | PASS | PASS |
  | V-INT-044 | lawson | hand-built | 4+1/12 | B | FAIL | FAIL | lobby |
  | V-INT-045 | arms | hand-built | 5+0/23 | L | FAIL | FAIL | PASS |
  | V-INT-046 | dsai | hand-built | 9+0/9 | – | FAIL | FAIL | FAIL |
  | V-INT-047 | bhee | hand-built | 14+0/14 | – | FAIL | FAIL | FAIL |
  | V-INT-048 | wetherill | hand-built | 7+0/8 | L P | PASS | PASS | PASS |
  | V-INT-048 | brown | hand-built | 5+0/5 | L S | PASS | PASS | PASS |
  | V-INT-049 | birck | hand-built | 8+0/16 | L P | PASS | PASS | PASS |
  | V-INT-050 | cl50 | hand-built | 5+0/12 | B | FAIL | FAIL | lobby |
  | V-INT-051 | ae-wade | none | 0+0/0 | – | FAIL | FAIL | FAIL |
  | V-INT-052 | cordova | hand-built | 28+1/27 | B | lobby | lobby | lobby |
  | V-INT-053 | aquatic | hand-built | 0+0/4 | – | FAIL | FAIL | FAIL |
  | V-INT-054 | trec | hand-built | 0+0/2 | – | FAIL | FAIL | FAIL |
  | V-INT-054 | lambert | hand-built | 0+0/3 | – | FAIL | FAIL | FAIL |
  | V-INT-054 | holloway | hand-built | 0+0/0 | – | FAIL | FAIL | FAIL |
  | V-INT-055 | mackey | hand-built | 3+0/29 | L | FAIL | FAIL | PASS |
  | V-INT-056 | ross-ade | none | 0+0/15 | – | FAIL | FAIL | FAIL |
  | V-INT-057 | armory | hand-built | 5+4/10 | L | FAIL | PASS | PASS |
  | V-INT-058 | cov-push | room-kit | 0+0/5 | – | FAIL | FAIL | FAIL |
  | V-INT-059 | police-station | none | 0+0/5 | – | FAIL | FAIL | FAIL |
  | V-INT-059 | fire-station | none | 0+0/0 | – | FAIL | FAIL | FAIL |
  | V-INT-060 | hovde | hand-built | 11+0/11 | L | PASS | PASS | PASS |
  | V-INT-061 | elliott | hand-built | 10+0/20 | L B S | PASS | PASS | PASS |
  | V-INT-061 | hull-band | room-kit | 0+0/0 | – | FAIL | FAIL | FAIL |
  | V-INT-062 | airport-terminal | hand-built | 0+7/19 | – | FAIL | FAIL | FAIL |
  | V-INT-063 | airport-hangars | hand-built | 4+5/13 | L | FAIL | PASS | PASS |
  | V-INT-064 | airport-tower | none | 0+2/9 | – | FAIL | FAIL | FAIL |
  | V-INT-065 | airport-niswonger | hand-built | 0+13/12 | L | FAIL | PASS | PASS |

  - Totals over the 40: strict 10 PASS, 2 lobby and 28 FAIL; loose 13, 2 and 25; literal 16, 4 and 20.
  - The 20 that fail every way have no note at all. Windsor, dsai and bhee have 9, 9 and 14 photos in an interior
    folder and lack only the layout note; airport-terminal has 7 interior-named photos at the top of
    `reference/alt/airport-terminal/` and lacks the interior folder and the note.
  - 12 ids have no interior folder; 4 of them (ae-wade, holloway, fire-station and hull-band) have no reference folder
    at all. Holloway's one photo, `ps-holloway-p00.jpg`, is in `reference/alt/mackey/` (`docs/alt/athletics.md:62`:
    "one interior photo only").
  - The counts include plans and maps, as the [cpu] line's "images" allows. The requirement asks for photographs ("at
    least 6 real photographs of that interior"), which would lower some: union to 6, and the shared stewart-hicks pack
    to 4. Hicks would then pass on its search note (`reference/alt/hicks/interior/sources.txt`: 1 photo and 2 plans,
    no free interior photo found).
  - Brown passes with 5 images on a note that covers the corridors only (`hifi-v2/interiors/brown/sources.txt:31`:
    "No free interior photographs of the corridors were found").
- **Layout notes.** 16 ids have a `layout-spec.md`, 4 only a `lobby-notes.md` (honors, lawson, cl50, cordova) and 20
  neither. The lobby notes are 16 to 21 lines on a secondary lobby (honors's is titled "Secondary Lobby Reference
  Pack"); whether one counts as a layout note is a question for the owners.
- **Interiors in the code.**
  - 32 of the 40 are hand-built: the module reaches `interior-kit.js` (`packages/saltline/src/campus/hotspots/lib/`)
    through its imports, and the 12-09 interior budget run built each one.
  - The Student Health Center (cov-push) and Hull (hull-band) are room-kit layouts, not hand-built; hull-band is in the
    interior budget's `KIT` list.
  - 6 have no interior at all: world-book-store, ae-wade, ross-ade, the police station (`dp-west.js`), the fire
    station (`dp-northwest.js`) and airport-tower. None of these modules mentions an interior (world-book-store only in
    a comment about Rawls), and the interior budget run built none of them.
- **Signature features.** All four that the row names are in the code, under `packages/saltline/src/campus/hotspots/`:
  the Great Hall's three wrought-iron chandeliers (`lib/union-interior.js:422-434`), the Apollo command module replica
  in Armstrong's atrium (`lib/alt-academic-eng-int-arms.js:9-10`, the mesh `arms_int_capsule` at `:261-263`), Ford's
  round Thyme Square island (`lib/ford-interior.js:6-7`, `:34`) and the Armory's 11 white steel gable trusses
  (`armory.js:706-713`). Whether they match their photos is for the [gpu] line. I did not check the textures part
  ("downloaded photo textures or photographs wherever one can be found"); no acceptance line names it.
- **Poses and side-by-sides.**
  - No pose names a photo. Only 4 of the 40 ids have a `poses.json` in an interior folder (hillenbrand, stewart, birck
    and wthr for Wetherill), and the repo's 96 `*poses*.json` files hold camera poses (`{x, eye, z, tx, ty, tz, fov}`
    by name) with no photo. The pose-to-photo pairs live in one-off scripts such as `tools/alt-core-knoy-sbs.sh` (an
    exterior).
  - 142 side-by-side images are committed (with 7 scripts that make them), mostly of exteriors. The interior ones
    cover 8 of the 40 landmarks and were made by hand while each interior was built: Wiley (7), Elliott (5), the Union
    (4), Cary (2), and Bechtel, Armstrong, Brown and Holloway (1 each), all under `docs/alt/shots/` (for example
    `dorms-north/int-pmu-hall-sbs.jpg` and `athletics/hol-sbs-int.jpg`). `academic-core/hicks-sbs-well.jpg` shows the
    light well from outside.
- **No data check.** No test, tool or package script reads the layout notes, the lobby notes or
  `reference/hifi-v2/interiors/`. Outside `reference/` and the vision, `git grep` finds `layout-spec`, `lobby-notes`,
  `hifi-v2/interiors` and `V-INT-008` only in docs (`docs/alt/*`, `docs/assets.md`, `docs/cloud-status.md`) and in
  comments in the hotspot modules.
- **Against the lines.**
  - [cpu]: fails. There is no data check, and the data would fail one today: 28 of the 40 ids under the strict reading,
    20 under the literal one (24 if a lobby note is not a layout note).
  - [gpu]: fails. No list ties a landmark's main-space pose to a photo, so the screenshot harness has nothing to
    render; 6 landmarks have no interior to shoot; and the headless browser is slow in this session.
  - The requirement itself: 32 of the 40 interiors are hand-built with `interior-kit.js`, and the four signature
    features are there; the health center and Hull are room-kit, and 6 landmarks have no interior.
- **Data.** `vint008-refs-t61.txt` in `.agyfleet/verifier-data/8782b502/`; the scan is
  `.agyfleet/verifier-tools/vint008-refs.mjs` (branch `agy/ft-verifier-atharv`).
- **Verdict: V-INT-008 stays OPEN.** Most landmarks have a hand-built interior and a reference pack, but there is no
  data check, 20 to 28 of the 40 landmark interiors lack the images or the layout note, 8 are not hand-built (6 have
  no interior), and no pose is tied to a photo for the side-by-sides. The gaps go to the planner and the reading
  questions to the owners, below.

### Requirements

- No score changes. V-INT-008 stays OPEN (see above). Still 10 VERIFIED: V-DONE-008, V-GAME-002, V-GAME-005,
  V-GAME-007, V-GAME-008, V-GAME-016, V-GAME-020, V-GAME-021, V-NET-018 and V-NET-019 (all re-checked on 12-09).
- **Waiting for the M1:** none. **Awaiting owner play-test:** the [human] line of V-DONE-002.

### Regressions

None. dev has not changed since the 12-08 report, whose High Power baseline and default-limit re-run hold. Today's
check read files and code and ran a Node scan of the reference folders. The missing layout notes, photos, interiors
and pose-to-photo pairs are not regressions: V-INT-008 has never been verified.

### Gaps and owner asks (new today; the earlier ones are in the 12-08 and 12-09 reports and still stand)

- **Planner, V-INT-008 (P0, no task; V-INT-066 depends on it).**
  - A data check, as a vitest or a `tools/` script with a package script, over a landmark interior list kept as data
    (the list V-INT-066 asks for) with each landmark's id, module and reference folders. It fails any landmark without
    6 images (or a note listing every image found) and a layout note.
  - Layout notes for the 20 ids with none: ford-dining, wiley-dining, earhart, windsor, world-book-store, cary-quad,
    dsai, bhee, ae-wade, aquatic, trec, lambert, holloway, ross-ade, cov-push, police-station, fire-station,
    hull-band, airport-terminal and airport-tower. Unless the owners count lobby notes, full ones for honors, lawson,
    cl50 and cordova too.
  - Photos, or a note that lists every image found and where the search looked, for the ids under 6 by the reading the
    owners choose (28 under the strict one; the per-id counts are in the table above).
  - Interiors for the 6 landmarks with none (world-book-store, ae-wade, ross-ade, the police and fire stations,
    airport-tower), and hand-built ones for the Student Health Center and Hull, which are room-kit today.
  - One main-space pose per landmark, tied to one reference photo by file name (a photo field in the pose file would
    do), and the side-by-sides rendered from that list.
  - `reference/hifi-v2/interiors/README.md` brought up to date with the 20 packs it leaves out.
- **Owners, V-INT-008 and V-INT-066:** asked in `QUESTIONS.md`: do plans and maps count among the 6 images; may the 6
  be spread over several folders; does a lobby note count as a layout note; and does the landmark list hold 31
  landmarks (V-INT-066) or the 35 rows and 40 interiors of §4.5 to §4.11?
