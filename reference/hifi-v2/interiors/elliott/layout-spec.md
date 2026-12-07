# Elliott Hall of Music (ELLT): hero interior (layout spec)

Module: `packages/saltline/src/campus/hotspots/elliott.js`. Plan and geometry:
`hotspots/lib/alt-academic-core-elliott-interior.js` (`elliottPlan`, `EI`, `ELLIOTT_ROOMS`).

This replaces the 5–6 Dec interior (entrance through the Art Deco door into an invented foyer ring and rotunda; see
`docs/alt/academic-core/elliott.md`). The new interior follows the campus floor plans (basement, ground, first and
second floors) and six interior photographs.

The interior is walk-in. The public way in is the **north-east annex front, under the Hovde Hall bridge connector**:
1. an open porch cut into the annex front, then the glass vestibule GH03 (outer and inner door pairs);
2. the ground lobby GH01, running the width of the hall along its north-east wall;
3. the two imperial stair halls either side of the vestibule: from GH01 a side flight climbs each way to a half landing,
   and one wide central flight continues to the first floor;
4. the first-floor lobby 1H01 and the bridge bay over the vestibule;
5. six passages through the house's back wall onto the rear cross aisle, then down the raked fan of rows to the front
   cross aisle, the curved forestage (stairs at both ends) and the stage under the fly tower.

Coordinates are the module's local frame: x 0..58.6 from the NW side to the SE side, z 0..56.4 from the NE (Hovde)
front to the SW (stage) end, annex at z < 0 (to −9.7); `W(x, z)` in elliott.js (origin [−72.7, −109.4], yaw TH) maps to
world. Heights are above the module base (finished ground floor 0.05).

## Sources

| Source | What it gives | Licence status |
| --- | --- | --- |
| Purdue internal campus floor plans, ELLT floors B, G, 1, 2 (owner's machine, **not committed**) | Room outlines and door positions: the annex vestibule GH03, lobby GH01 and its doors, the two stair blocks protruding into the annex, the first-floor lobby 1H01 and the six openings into the house, the fan of rows, the aisles, the forestage and the stage outline, the house side walls, the mix position | internal; only derived metres are used |
| `photo-gh01-lobby-marble.jpg`, `photo-gh01-vestibule-stair.jpg`, `photo-lobby-ashlar-doors.jpg`, `photo-house-under-balcony.jpg`, `photo-house-side-wall.jpg`, `photo-stage-beams.jpg`: gaylordd on Flickr (see `sources.txt`) | Lobby: rose-brown marble walls with horizontal veining, cream terrazzo with mauve bands and dark insets, white acoustic-tile ceiling with continuous light lines, bronze-framed glass doors, cream ashlar upstairs. House: red seats, the tan under-balcony soffit with light coves, dark teal upper side walls with cream vertical fins over a dark panelled base, exit doors with signs, dark ceiling with transverse beams and blue lenses, wide black proscenium, band set-up, stage-light beams | CC BY 2.0 (attribution: gaylordd) |
| `elliott-concert-interior.jpg`, `elliott-auditorium-purdue.jpg` (older pack, see `lobby-notes.md`) | House from the balcony: fins, EXIT signs, balcony fascia | as listed there |
| Flickr overview photos (owner's scratch, not committed) | Annex front and the bridge connector from outside: confirm the porch position under the connector | as listed in the scratch index; reference only |
| Existing exterior module (elliott.js, `docs/alt/academic-core/elliott.md`) | The shell: drum, hall box, fly tower, annex, Hovde connector | as listed there |

Textures used inside: `hifi/univ/marble.jpg` (ambientCG Marble012, CC0, tinted rose for the marble, cream for the
polished terrazzo floors and the ashlar; the grainy `hifi/elliott/terrazzo.jpg` was dropped in the bake-6 nits), `hifi/elliott/stage-planks.jpg` (Poly Haven dark_wooden_planks, CC0); acoustic tile,
sign/poster atlas and stage-light beam gradient are canvases drawn in code. No new downloaded runtime asset.

Tags: **photo** = seen in a photo; **plan** = from the floor plans; **inferred** = a guess.

## Rooms (local metres)

| Room | Clear outline (x0, z0 .. x1, z1) | Floor / ceiling | Tag |
| --- | --- | --- | --- |
| Porch (open, under the connector) | 26.0, −9.7 .. 32.4, −5.2 | 0.05 / 3.0 | plan (vestibule axis); inferred (open porch) |
| Vestibule GH03 | 26.0, −5.2 .. 32.4, 0.25 (outer doors z −5.2, inner z 0.25) | 0.05 / 3.0 | plan |
| Lobby GH01 | 6.0, 0.5 .. 53.0, 7.4 | 0.05 / 3.0 | plan (outline, doors); photo (finishes) |
| Stair halls (2) | 15.2..25.4 and 33.0..43.2, z −7.0 .. 0.5 | foot 0.05, half landing 1.715 (z −4.72..−7.0), top 3.4; ceiling 7.0 | plan (position); photo (`photo-gh01-vestibule-stair`: marble, bronze rails); inferred (imperial flight layout) |
| First-floor lobby 1H01 + bridge bay | 5.3, 0.5 .. 53.3, 7.7 (+ 26.0..32.4, z −7.0..0.5) | 3.4 / 6.3 | plan (outline, openings); photo (cream ashlar, doors) |
| Passages (6) | 2.0 wide at x 8.7, 16.7, 24.7, 33.1, 41.1, 49.1 through the back wall z 7.7..10.6 | 3.4 | plan |
| House | side walls `SIDE` (x 3.1 at z 10.6 to 13.5 at z 54.2, mirrored about x 29.3); rear cross aisle z 10.6..12.2 at 3.4; rake to 1.0 at z 48.5; front cross aisle to the forestage | ceiling 15.8 | plan (outline, aisles, rows); photo (finishes) |
| Forestage | front z = 49.3 + 1.7((x − 29.3)/15.8)², stairs at x 14.8 and 43.8 | 2.1 | plan (outline); inferred (stair positions) |
| Stage | 13.7..44.9, z 54.2 .. 62.0 | 2.1 / 15.0 | plan (outline); photo (black stage house, band set-up) |
| Balcony | over the rear house, soffit 6.6 | not walkable | photo (fascia, soffit, coves); see deviations |

## Elements

| Element | Tag | Notes |
| --- | --- | --- |
| Porch: limestone reveals, soffit, two downlights, steps-free threshold | inferred | Cut into the annex front under the Hovde connector (the connector's soffit stays above). |
| Vestibule: two bronze-framed glass double-door pairs, propped open, terrazzo, mat | photo (doors); plan (positions) | |
| GH01: rose marble walls, cream terrazzo with mauve bands and dark insets, white acoustic tile with two continuous light lines, oak exit doors at both ends, wall signs, posters | photo (finishes, light lines); plan (doors); inferred (signs, posters) | Canvas atlas: room plates, EXIT, posters. |
| Stair halls: marble walls, terrazzo treads, bronze rails, side flights to a half landing and a wide central flight | photo (finishes); plan (stair blocks); inferred (flight geometry) | |
| 1H01: cream ashlar walls, the six passage openings with bronze frames and EXIT signs, bridge bay over the vestibule with tinted closed glass to the connector | photo (ashlar, doors); plan (openings) | |
| House seats: red seats with dark red shells on curved rows (centre [29.3, 72]), four radial aisles at ±6° and ±18° (1.56 m), side aisles | photo (colour); plan (fan, aisles) | Instanced; per-band colliders. |
| Mix position: low wall, desk, consoles in the rear centre | plan (outline); inferred (equipment) | Collider. |
| Side walls: dark panelled base with exit doors and signs, dark teal upper walls with cream vertical fins to 15.0 | photo | |
| Ceiling: dark, transverse beams, blue lenses | photo | |
| Balcony set piece: curved fascia, tan soffit with light coves, rising rows | photo | Visual only. |
| Proscenium: wide black frame; forestage with stair flights; stage: plank deck, black stage house, band set-up (chairs, stands, podium), additive stage-light beams | photo (`photo-stage-beams`); plan (outline) | |

## Deviations

- **Entrance.** The interior is entered at the NE annex front under the Hovde bridge connector, not through the Deco
  door in the drum. The Deco doors are closed and the drum and rotunda are sealed (solid). The porch is an inferred open
  recess so the entrance is visible and reachable from the walk below the connector.
- **Two-storey annex block (STB, x 14.9..43.5, height 7.6).** The first-floor plan puts the stair halls at first-floor
  height in the annex, so the annex is two storeys round them; the low annex roof is kept only beyond them. Inferred from
  the plan, not from a photo.
- **Imperial stairs.** The plan shows the stair blocks but not their flights; the side flights / half landing / central
  flight layout follows the vestibule-stair photo and is otherwise inferred.
- **Balcony not walkable.** It is a set piece (fascia, soffit, coves, rows). The second-floor lobby and the balcony access
  are not built.
- **Closed doors.** GH02/GH04 and the other ground-floor rooms are closed glass or oak doors; the stair-hall doors to the
  basement and the second floor are closed.
- **Aisles** are 1.56 m wide (wider than the real ones) so the capsule walks between the row colliders.
- **Visibility.** The interior is built within 120 m and shown within 10 m, or whenever the porch mouth is in view within
  120 m (`see`), because the open vestibule doors look straight into the hall.
- **Not built.** Basement, second floor, offices, green rooms, backstage, the fly gallery, restrooms.

## Colliders

Explicit shell solids in elliott.js: hall walls (cut at the NE stair block and the SW stage opening), the sealed drum and
lower ring, the closed Deco doors, the low annex wings, the two-storey block walls and roof over the stair halls, the
connector over the porch and the bridge bay (soffit-based, `proxyFrom` 0 so the far proxy stays closed), the fly tower
above the stage ceiling. The rooms' walls, stairs, landings, rake, row bands (one per run of rows between aisles, edges
parallel to the aisle lines), mix position, forestage, stage and band set-up come from the plan's dry pass (eager).
These collider changes **need the lander's re-bake**. Audit area (world): the hall + annex, local x −0.5..59.1,
z −12.5..63.

## Budgets

The targets are ≤40 draws, ≤150k tris, ≤8 lights, ≤6 own textures of ≤1024 px, no interior shadows, and build slices
≤4 ms.

| Measure | Result |
|---|---|
| Draws / tris | 29 draws / 47,295 tris (lazy, built in ~3 ms slices) |
| Lights | 8 interior lamps (GH01 ×2, stair halls ×2, vestibule/bridge bay ×1, house ×1 cool, stage ×1 warm, forestage blue wash ×1), 0 shadow draws |
| Own textures | 3 canvases (acoustic tile, sign/poster atlas 512×256, beam gradient) + 2 shared images (marble, planks) |
| Gate (`interior-budget.mjs elliott`, STRICT) | ok, no live breaches: 29 draws, 0 shadow, 47,295 tris, 8 lights, 6/7 own tex (17 MB), geometry 4.3 MB, build 117 ms, slices [sync, lamp, later, tail, warm] = [3.3, 0.1, 3.2, 3.5, 0.4] ms, show worst 35 ms, lazy |
| interior-perf | inside 89.9–90.3 fps (p95 12.8–13.1 ms, 712 calls); 400 m shipped 970 calls = no-interior 970; approach 86.6 fps, worst 48 ms, 0 frames over 50 ms, 0 new programs (a first run had 2 frames over 50 under lock-queue load) |

## Matched pose

`docs/alt/shots/academic-core/elliott-int-sbs-*.jpg` put the photographs (left) beside in-game views from the matching
position (right):

| File | Photo | In-game pose |
|---|---|---|
| `elliott-int-sbs-gh01.jpg` | `photo-gh01-lobby-marble` (GH01, marble walls, terrazzo bands) | `gh01-w` (GH01 looking NW along the lobby) |
| `elliott-int-sbs-stair.jpg` | `photo-gh01-vestibule-stair` (imperial stair from the lobby) | `stair-w` (W stair hall) |
| `elliott-int-sbs-house.jpg` | `photo-house-under-balcony` (house from under the balcony) | `house-front` |
| `elliott-int-sbs-stage.jpg` | `photo-stage-beams` (stage, ceiling beams, blue lenses) | `house-mid` (mid-house toward the stage) |
