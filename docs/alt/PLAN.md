# Plan: `high-fidelity-alternate`

Branched from `high-fidelity-maps` (since deleted) at `b5ac4c2` on 2026-12-01, merged into `v1-release` (v1.0.0) on
2026-12-02, and in `main` since 2026-12-03, when the branch was deleted from GitHub. Live: https://folktown.vercel.app/?at=union;
the `dev` preview is https://folktown-git-dev-rithvikpkx-7614s-projects.vercel.app/?at=union.
(`?walk=1` for no bots, `T` fast travel, `Y` fly mode.)

## Goal (owner brief)
A proper version of the whole Purdue campus plus bits of the surrounding area. High quality like
`third-west` and `walc`. Priority order:
1. Exteriors and proper streets with real elevation (uphill to Mackey and Ross-Ade).
2. A 3D-ish, more realistic and vibrant minimap.
3. Only after exteriors: basic interiors for enterable buildings (WALC, Stewart, Elliott, plus a couple of dorms
   and a couple of dining halls).
Early: `Y` toggles Minecraft-creative-style fly mode.

## Map extent
Owner's screenshot: `docs/alt/img/extent.jpg` (Apple Maps). Approximate world bounds (metres, Bell Tower origin):

| Zone | x range | z range | Detail |
|---|---|---|---|
| Detailed area | −3350 … +800 | −1460 … +2450 | full detail (streets, terrain, all buildings at least medium tier) |
| Off-campus houses, NE corner (north of Stadium Ave / east of Northwestern Ave, roughly x > −100, z < −650) | | | low detail (house massing with pitched roofs, trees, streets) |
| Surroundings | ~1 km ring beyond the detailed area | | low detail (terrain, roads, tree masses, simple blocks); horizon beyond |

Landmarks inside: Ross-Ade (~ −390, −870), Mackey (~ −230, −700), Schwartz Tennis Center (NW), Birck golf
complex and McCormick Woods (N/NW, low-medium), Horticulture Park (W), US‑231/IN‑26 interchange (far W),
Purdue University Airport (~ −1900, +1650), Harrison St / Ahlers Dr / S River Rd (S), Grant St / Chauncey (E).

## Detail tiers
- **Hero** (WALC / Third & West quality): list below.
- **Medium**: every other building in the detailed area: correct footprint, LiDAR height, real roof form,
  per-building brick/stone colour, window grid and entrances, readable from the street.
- **Low**: off-campus houses, surroundings.

## Hero list and teams

| Team (`alt/<team>`) | Owns | Buildings / systems |
|---|---|---|
| `world` | terrain, zone bake, streets, loader, streaming/LOD, nav, far horizon (`campus/hifi/*`, `campus/terrain.js`, `campus/ground.js`, `campus/hifi/street.js`, `data/zones/*`, `packages/map-tools/*`) | Extend the playable map to the extent above; 3DEP terrain for the whole extent; streets with real elevation (crowned roads, curbs, sidewalks, crosswalks, markings, medians, parking lots, street lights and signs); paths and plazas; streaming/LOD so the big map holds frame rate |
| `context` | medium/low tiers (`campus/facades.js`, `campus/env/*`, `campus/vegetation.js`, `hotspots/ctx-*.js`) | Medium-tier generator for every non-hero building; NE off-campus houses; golf course, Horticulture Park, fields, woods, river edge; airport grounds (runways, taxiways, apron) as context; tree species and seasons |
| `ui` | `game/minimap.js`, `game/hud.js` (minimap parts), new `campus/alt/fly.js` | `Y` fly mode first; then a 3D-ish, vibrant, realistic minimap |
| `academic-eng` | new modules | Neil Armstrong Hall (ARMS), Potter (POTR), Mechanical Engineering (ME), Brown Hall of EE (BHEE) + MSEE, Physics (PHYS), Forney (FRNY), Hampton (HAMP), Hall of Data Science and AI (DSAI), Wang Hall (WANG); claimed 2 Dec: upgrade existing `lawson` (LWSN), `armory` (ARMY), `cl50` (CL50), `bechtel` (BIDC), `hagle` (HAGL) exteriors; new vet school (Lynn Hall LYNN and neighbours); WANG Northwestern Ave bollard fence |
| `academic-core` | new modules | Hovde (HOVD), University Hall (UNIV), Heavilon (HEAV), Stanley Coulter (SC), Beering (BRNG), Wetherill (WTHR), Brown Lab (BRWN), Krannert (KRAN, Parrish Library), Rawls (RAWL), Lilly Hall (LILY), Knoy (KNOY), Elliott (ELLT) upgrade; claimed 2 Dec: upgrade existing `hicks` (HIKS), `math` (MATH), `recitation` (REC) exteriors (`stewart` is Rithvik's in v1, not ours) |
| `dorms-sw` | new modules | Hillenbrand Hall + Hillenbrand Dining Court, Earhart Hall + Earhart Dining Court, Shreve, Harrison, McCutcheon; claimed 2 Dec: upgrade existing `memorial-mall`, `belltower` (hero), `bcc`; new central exteriors Pao Hall (PAO), Matthews (MTHW), Peirce (PRCE), Stone (STON), Schleman (SCHM), Grissom (GRIS), Young (YONG), Freehafer (FREH) |
| `dorms-w` | new modules | Meredith, Meredith South, First Street Towers (W/C/E), Fowler, Hanley, Shealy, Duhme; upgrade `windsor` (incl. Windsor Dining) |
| `dorms-north` | new + existing `cary-quad`, `wiley` | Owen, Tarkington, Ford Dining Court, upgrade Cary Quad (all wings), Wiley Hall and Wiley Dining Court |
| `athletics` | new + existing `mackey` | Ross-Ade Stadium (hill and approach), Brees Academic Center, Kozuch Football Performance Complex, Mollenkopf, Holloway Gym, Lambert Fieldhouse, upgrade Mackey Arena |
| `fields-corec` | new + existing `cordova`, `krach`, `tss`, `honors` | CoRec (Córdova) upgrade, Morgan J. Burke Aquatic Center, TREC, Hull Marching Band complex, Rankin Track, Alexander Field, Bittinger Stadium, Folk Field, Schwartz Tennis Center, intramural fields; check Winifred/Frieda Parker and Honors against the bar |
| `airport` | new modules | Purdue University Airport terminal, control tower, hangars, Niswonger Aviation Technology Building, Holleman-Niswonger Simulator Center, aircraft and apron props |
| `interiors` (phase 3) | interior parts of the modules above | WALC, Stewart, Elliott, 2 dorms, 2 dining halls (after exteriors are approved) |

Libraries: WALC, Hicks and Stewart already exist; Parrish (Krannert), Siegesmund (Potter) and the Life
Sciences library (Lilly) come with their buildings. Existing modules not listed (`walc`, `union`,
`lawson`, `cl50`, `armory`, `bcc`, `bechtel`, `hagle`, `third-west`,
`slayter`, `stadium-mall`, `memorial-mall`, `belltower`, props) stay as they are unless the coordinator assigns an upgrade.

## Phases
1. Branch, preview link, `Y` fly mode. Teams start in parallel worktrees.
2. Exteriors + world + context + minimap, merged into the preview as each milestone lands.
3. Owner review of the exteriors.
4. Interiors (WALC, Stewart, Elliott, 2 dorms, 2 dining halls).

## Integration (from v1, 2 Dec 2026)
Since 3 Dec 2026 `main` is the base for all work and `dev` is the testing branch (`docs/build-status.md`):
`high-fidelity-alternate` and `v1-release` were deleted once `main` held all of their commits. Below, read
`high-fidelity-alternate` as a local integration branch off `main`.
Each team commits on `alt/<team>` in `.worktrees/alt-<team>` and sends `READY <branch> <sha>`. The coordinator
merges into `high-fidelity-alternate` and runs the build and both `saltline-check` runs. Then:
- **Re-bake rule:** run `node tools/net/collision-bake.mjs --check`. If it fails, run `pnpm net:bake`, commit
  `collision.bin.gz` and `collision.json` together, run `node tools/net/golden-traces.mjs campus` and then
  `node tools/net/golden-traces.mjs --check`, and run `pnpm test`. Never hand-edit the bake files. A new world id means
  Atharv must redeploy the game server right before the change reaches `main`.
- **Finished work goes to `dev`**, never straight to `main`. `dev` is merged into `main` after testing the dev preview
  (https://folktown-git-dev-rithvikpkx-7614s-projects.vercel.app).
- **Deploy budget:** Vercel's free plan allows 100 deployments per rolling 24 h for the whole repo, and every push to
  any branch costs one. Batch commits, keep WIP local, and push only when someone needs a preview.
- **Stewart Center (`hotspots/stewart.js`) is Rithvik's** (v1 merge decision). Keep v1's version in any conflict.
- `?vex=` and `?flat=1` change only the client's terrain. Don't use them online.
