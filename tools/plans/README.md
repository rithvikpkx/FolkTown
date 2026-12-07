# tools/plans: plan-driven room-kit interiors

Ordinary buildings (no hand-built interior) get a generated interior from the official Purdue FMS floor plans
(owner decision, 7 Dec 2026; docs/final-vision.md §4, V-INT). One code path serves every such building.

```
reference/floorplans/<DIR>/<floor>.{svg,rooms.json}   (internal, gitignored, NEVER committed)
        │  node tools/plans/extract.mjs [id ...] [--debug]
        ▼
packages/saltline/src/campus/roomkit/layouts/<id>.json   (committed: geometry in metres + coarse room type)
        │  roomkit(K, LAYOUT, { baseY }) inside the building's hotspot module
        ▼
eager colliders + lazy interior (interior-kit createInterior/runPlan), 7 draws, 2 light descriptors
        │  node tools/plans/check.mjs [id,id] [-v]
        ▼
budget, determinism, capsule walks through every entrance, flood reachability, stair climb
```

## Data rules

The plans carry occupant names, room numbers and department labels. Only these leave `extract.mjs`:
wall rectangles, doorways, stair/lift rooms, exits and one coarse **type** per room (`stair lift restroom corridor
lobby service storage kitchen dorm meeting lecture classroom complab lab office lounge gym`, from `lib/plan.mjs roomType()`,
plus `worship chancel`, set only by a building's `retype`),
all in metres in the layout frame. No names, numbers, labels or areas. `roomkit.test.ts` fails if a layout gains any
other room field or type.

## buildings/<id>.json

One file per building (batches add files in parallel; `extract.mjs` reads them all): `id` (hotspot id), `code` (FMS code; `planDir()` maps it to the folder via
`reference/floorplans/manifest.json`), `ground` (ground-floor sheet), `module`, `footprint` (the module's world rings,
copied), `tops` (roof height per ring), `floors` (`y` finished-floor height above the module base and `ceil` clear
height, ground first). `exclude` rings exist but do **not** use them for porticos: the module's `RK.recess` handles
those at runtime (an exclude notch makes exits project onto zero-width segments). `mirror: 'any'` enables the mirror
search (off by default: Matthews registered mirrored by mistake).

## extract.mjs

1. Parse the ground-floor SVG layers A-WALL / A-DOOR / A-GLAZ / S-COLS; scale from rooms.json square feet.
2. Register to the footprint: rotation (0.5° steps) and translation by IoU, per-axis scale reported (≈1 expected).
3. Rasterise at 0.1 m in the plan frame, close seams, cut doors, read rooms, merge wall runs into rectangles,
   smooth and cover (keeps colliders in the hundreds).
4. Connectivity fallback (`connectRooms`): circulation spaces closer than 3 m join; rooms still sealed get a 0.9 m
   door through the thinnest (≤0.5 m) wall to a reachable neighbour. FMS door detection misses many leaves, so
   without this whole wings were unreachable (Peirce 34 % → 91 %).
5. Skin (outer wall ring, 0.3 m, with a roof height per segment), stair core (`coreOf`) per upper floor.

`--debug` writes a PNG per building to `$FT_PLAN_DEBUG`.

| building        | FMS  | θ      | IoU  | scale x/z   | walls | rooms | colliders |
| --------------- | ---- | ------ | ---- | ----------- | ----- | ----- | --------- |
| peirce          | 1158 | 359.5° | .850 | .981 / .971 | 177   | 54    | 357       |
| stone-hall      | STON | −1.5°  | .872 | .980 / .982 | 605   | 96    | 878       |
| matthews        | MTHW | 269.5° | .766 | .964 / .856 | 295   | 63    | 570       |
| young-hall      | YONG | 269.9° | .828 | .991 / 1.08 | 472   | 90    | 784       |
| grissom         | GRIS | 270°   | .793 | .976 / .966 | 322   | 48    | 513       |
| pao-hall        | PAO  | 1.5°   | .803 | .993 / .962 | 937   | 80    | 1525      |
| shreve          | SHRV | −0.3°  | .831 | .991 / .983 | 1043  | 129   | 1433      |
| harrison        | HARR | 269.5° | .826 | .987 / .981 | 967   | 138   | 1374      |
| mccutcheon      | MCUT | 90.4°  | .840 | .987 / .983 | 915   | 143   | 1417      |
| potr            | POTR | −1°    | .792 | .929 / .982 | 540   | 70    | 956       |
| owen            | OWEN | 0°     | .855 | .978 / .995 | 963   | 173   | 1487      |
| tarkington      | TARK | 0°     | .864 | .966 / .902 | 999   | 173   | 1526      |
| hamp            | HAMP | 51°    | .764 | .983 / .984 | 1294  | 135   | 1935      |
| bindley         | BIND | 0°     | .870 | .974 / .958 | 540   | 112   | 964       |
| brees           | BRES | 357.4° | .935 | .987 / 1    | 417   | 62    | 608       |
| meredith        | MRDH | −0.2°  | .852 | .985 / .977 | 2746  | 97    | 2586      |
| hawkins         | HAWK | 269.5° | .840 | .990 / .971 | 520   | 68    | 697       |
| hull-band       | 1818 | 272°   | .833 | .946 / .865 | 16    | 6     | 56        |
| frieda-parker   | PKRF | 270°   | .844 | .983 / .936 | 399   | 62    | 635       |
| cov-haas        | HAAS | 266°   | .720 | .891 / .839 | 447   | 60    | 767       |
| world-psych-sci | PSYC | 358.6° | .825 | .982 / .984 | 641   | 128   | 999       |
| cov-tel         | TEL  | 0.4°   | .826 | .972 / .990 | 184   | 24    | 341       |
| cov-chas        | CHAS | 46°    | .733 | .878 / .924 | 580   | 45    | 844       |
| world-marriott  | MRRT | 270°   | .814 | .913 / .978 | 501   | 60    | 724       |
| world-lambertus | LMBS | 0°     | .889 | .977 / .997 | 265   | 31    | 348       |
| tss             | PKRW | 90°    | .770 | .981 / .931 | 549   | 59    | 735       |
| bcc             | BCC  | 2°     | .860 | .977 / .967 | 275   | 29    | 407       |
| cov-crtn        | CRTN | −0.3°  | .827 | .957 / .907 | 567   | 68    | 777       |
| cov-lyle        | LYLE | 1.7°   | .799 | .971 / .936 | 849   | 105   | 1210      |
| fst-east        | FSTE | 270°   | .862 | .992 / .986 | 456   | 66    | 737       |
| fst-west        | FSTW | 90°    | .856 | .991 / .985 | 496   | 65    | 767       |
| fst-central     | FSTC | 0°     | .865 | .995 / .980 | 498   | 56    | 684       |
| hagle           | HAGL | 0°     | .767 | .901 / .938 | 289   | 23    | 442       |
| world-univ-church | 1663 | −1.5° | .792 | .961 / .954 | 263 | 35  | 509       |
| hort-greenhouse | HGRH | 90°    | .853 | .995 / .994 | 283   | 45    | 618       |
| schwartz-tennis | SCHW | −0.5°  | .972 | .994 / 1.011 | 163  | 27    | 344       |

Matthews' 0.856 is the modelled shell being shorter than the real building in z, not a plan error.
cov-haas' .891 / .839 is the same: the modelled shell is smaller than the plan; its one modelled door (south) lands in a
plan office. world-psych-sci's north-east stair tower is not on the plan, so it stays mass and its door stays shut.
cov-chas' modelled door moved to the plan's corner vestibule, 3 m from the inner corner; the old spot opened into sealed
rooms. world-marriott's two doors are cut through the curtain glass under the canopies. Its west-wing rooms have no
doorway on the plan to the rest of the floor and stay shut (flood 80 %).
tss opens its five modelled doors (tower foot, east lounge, two mall-face storefront doors, courtyard). bcc opens only
the main notch beside the rotunda: the module's north door sits on the stair bump, where the plan has the stair, and
the plan's north vestibule is behind a modelled wall. cov-crtn's plan covers only the north bar (with the entrance frame
and the end bumps), so the south lab wing and pavilion stay solid mass and only the frame's door opens.
fst-east opens its west bay's two angled glass door faces and both stair-slot doors; fst-west is its mirror (two of its
dorms have no doorway on the plan, flood 97 %). fst-central opens both stair-slot doors, the south base's centre door and
the north portal: the fake lobby behind the portal is gone, the portal's door moved to the right of its back wall onto
the plan's inner vestibule, and the community base's colliders were cut back so the arch and that passage can be walked.
hagle opens the 3rd St entry, the NW and SW slot doors and the south service door. The fake drum-room floor, ceiling and
back wall are gone; the World's Largest Drum stays, now in the plan's drum display. The plan's drum is bigger than the
modelled one (IoU .767, scale .90 / .94).
world-univ-church opens only the portico's second bay. The third bay's door is behind a portico column and the first
sits off the portico floor; the east wing has windows only. Its CROSS footprint ring's east edge was moved onto the EAST
ring's west edge (≤0.2 m): the 0.1 m sliver between their floor slabs cut the east wing off (flood 59 % → 100 %).
hort-greenhouse registers against the brick parts only; the five glass ranges are `register` rings, so they keep their
benches and module solids (the module's solids are split per part so `dropCovered` drops only the brick ones). It opens
the double door and French door on the north front and the west service door. schwartz-tennis opens the south-east lobby
storefront and three north doors onto the courts (the two south doors have the court fence 3.6 m out). Its tennis hall is
the one `gym` room: empty, default paint.

Skipped: kozuch (KFPC). Its ground floor is a corridor-and-rooms strip about 140 × 30 m with a weight room about 50 m
deep at one end, but the module's office block is 71 m deep along its whole length. The best registration (that block
only, either hand) is IoU .52 at scale 1.07 / .72, which would leave about a third of the shell as solid mass.
Registering against the whole L reaches only .29. It needs the module's massing narrowed first.

## Wiring a module

```js
import { roomkit } from '../roomkit/index.js';
import LAYOUT from '../roomkit/layouts/<id>.json';
const RK = roomkit(K, LAYOUT, { baseY });                // after K.base()
RK.veil(() => { /* draw ground-floor windows */ });      // glass hides while the interior shows; openings recorded
RK.hide(() => doorSet(...), ['latdoor', 'steel']);       // closed leaves: drawn only while the interior is hidden
RK.door(f, s0, s1, { y0, y1, o });                       // entrances that open (sill, head, inward depth)
RK.recess(f, s0, s1, depth);                             // porticos: the inner skin follows
RK.steps(f, s0, s1, land, nR, rise, run);                // colliders for outside flights
return RK.finish(K.finish({ solids: [/* no footprint */] }), { covers: [FOOTPRINT rings] });
```

Drop the module's footprint solids (the interior's skin, floor, walls and upper storeys replace them); keep yards,
trunks and elevated pieces (K.finish drops `baseY` from solids, so push elevated ones after it). Then add the
`buildings/<id>.json` entry, extract, and run `check.mjs` until it passes.

### Auto mode (modules not built on the kit)

For a module that draws its own shell (no `K`), wrap its return value instead of editing it:

```js
return roomkit(null, LAYOUT, { baseY: 0 }).finish(h, { auto: true, grade: 0.45 });
```

`finish(h, { auto: true })`:
- takes the entrances from the layout's plan exits;
- drops the module's solids and boxes that the shell covers (≥70 % inside, below floor + 0.6 m);
- cuts door apertures through the facade meshes. Geometry is replaced, never edited. Instanced instances inside an opening are hidden;
- adds concrete stoops where the floor is above `grade` (module y at the doors).

Options: `stoops: false` when the module draws its own entrance steps; `grade` is the default ground at the doors.
Apertures cut `max(wall depth + 0.5, 1.5)` m inward, so a shallow vestibule behind the facade opens too.

FMS sheets often miss entrance leaves, so list the module's real doors in `buildings/<id>.json` as
`"exits": [{ "a": [x, z], "b": [x, z], "g": 0.45, "cut": 4.3 }]`: world door endpoints, optional grade above the module base
(stoop bottom), optional aperture depth (a deep glazed lobby). The list replaces the detected exits and is carved 1.5 m
each way through the plan's walls.
`"exitSeeds": true` makes the connectivity pass also flood from the rooms the exits open into, not only from the largest
circulation room. Use it where an outdoor breezeway splits the plan into blocks that the main flood can't reach
(frieda-parker). It is off by default, so turning it on is the only way it changes a layout.
`"retype": [{ "at": [x, z], "t": "worship" }]` overrides the type of the smallest room containing the world point `at`
(it throws if no room does). It is for the rooms no FMS use code describes: a church nave is `worship` (pews facing
away from the entrance, a hall with no ground ceiling, open to a pitched timber ceiling under the roof: roomkit prep
`HALL`), and its apse is `chancel` (a 0.18 m carpeted platform with an altar, lectern and standing cross)
(world-univ-church). Nothing else changes type.

`"fill": [[[x, z], ...]]` turns the room cells inside each world ring into plan wall, after the rooms grow over wall
thickness. It is for a sliver of a room that the registration pushes through the module's wall into a neighbouring
wing, where that wing's roof would show inside the room (the church nave's NE corner, under the cross-wing eave).
Where the module already draws entrance steps, give the exit `"stoop": { "land", "run", "rise", "pad", "mesh": false }`
(landing depth, tread run, riser, half-width beyond the door): colliders matching the drawn steps, no mesh (players
could not climb drawn steps before: they had no colliders). `"stoop": false` builds none.

`veil`/`hide` are unavailable, so facade glass stays as drawn. `stats.roomkit.auto` reports what was dropped, cut and added.

`node tools/plans/footprint.mjs <id>[,..] [--json]` dumps a module's world solids (base/top relative to the loader base), boxes, interior flag and bbox. These are the rings, tops and floors to copy into `buildings/<id>.json`. Add `"register": [rings]` for low wings that should help registration but stay outside the interior.

## check.mjs

Per building: deterministic colliders, ≤2 light descriptors, ≤12 draws and ≤30k tris per floor, ≤6 textures
≤1024 px, worst build slice ≤8 ms (machine load can push one run over; re-run), steps ≤0.22 m, terrain below the ground
floor, a capsule walk in through every entrance, entrance connectivity, flood reachability of rooms (≥80 %), and a climb
of the stair core to every landing. `-v` prints blocking solids and the per-step build trace. `FT_RK_DEBUG=<dir>` writes
flood images. `FT_RK_POSES=<file>` writes screenshot poses for `tools/alt-world-shots.mjs` (`<id>-out/door/lobby/back/
room/stair/landing`).

## Runtime notes

- The build runs as one generator under `runPlan(…, 3)`: walls yield every 50, the ceiling every 8 rects, and each of
  the six buffers is merged into its mesh in its own frame at the end, so `K.finish` only collects them (the one big
  merge was the longest frame of a large building).
- Materials are shared by every room-kit building (`materials.js`): code-generated textures only (floor speckle 128 px,
  ceiling tiles 256 px), `userData.keepEnvIntensity` with a low env weight, because the interior env probe is often
  captured through the empty shell (lawn) and a glossy dark floor mirrored it green. Walls and ceiling carry a small
  emissive fill (≤2 lights per building leave most rooms lit only by the windows).
- Terrain guard: the loader flattens module pads one after another, so a neighbour's pad can leave the terrain above a
  ground floor (math's pad blend over Peirce's west wing, +0.30 m; check.mjs, which loads one module, cannot see it).
  `finish()` chains an `afterLift` that queues a microtask (it runs once the loader's synchronous post-processing loop
  has lifted every module, before grading and the ground mesh) to level the shell back to the module base when the
  terrain over it comes within 6 cm of the floor; the first `build()` measures again
  (`group.userData.roomkit.terrainPoke`, m relative to the floor) and warns `[roomkit] <id>: terrain … above the ground
  floor` if something lifted later (a deferred module) raised it.

## Known gaps

- Upper floors are solid storeys with stair landings only; upper windows stay opaque.
- Service doors not modelled as entrances stay closed; fallback doors are synthetic (not in the plan).
- Peirce's east entrance moved one bay (to bay 7) to meet the plan's cross corridor.
- Exterior leaves open outward and stand open while the interior shows.
- Collider changes need a bake by the lander (new interior solids, footprint solids removed).
