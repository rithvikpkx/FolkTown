# Lawson Computer Science Building (`lawson`) — Secondary Lobby Reference Pack

> **Exterior Source:** `packages/saltline/src/campus/hotspots/lawson.js` (3-storey L-shaped red-brick wings + pale limestone SE chamfer corner entrance pavilion & curved east dark-glass tower).  
> **World Frame:** `C = (-248, -55)`, `FP` bbox `x ∈ [-263.9, -232.3]`, `z ∈ [-99.3, -13.9]`, `Y_ROOF = 14.5 m`, SE chamfer entrance `PA = (-239.1, -13.9) -> PB = (-232.3, -22.3)` (`L = 10.81 m`, center `(-235.7, -18.1)`), east curved glass tower `z ∈ [-56.7, -37.7]`.

## Reference Images (`reference/hifi-v2/interiors/lawson/`)
- `local-lawson-commons-atrium.jpg` (864×491) — Local Purdue interior photo (`tour-Lawson.jpg`) of **Lawson Commons**: bright double-height central atrium with tall brushed stainless-steel cylindrical columns, iconic **wavy backlit blue-LED ceiling bulkhead cove**, warm honey-maple & tempered-glass 2nd-floor mezzanine balcony rail, **curved cantilevered maple-clad open staircase** with semicircular mid-landing supported on a central steel column, pebbled dot-pattern carpet + polished grey terrazzo walkway, café/bistro high-top tables & blue/grey modular lounge chairs, dark-glazed 2nd-floor computer lab overlooking the commons, and ground-floor café/service nook on right.

## Exterior Doorway Portals (`lawson.js` L21, SE Chamfer Pavilion)
- **`LWSN-SE1`** (Hero SE Limestone Corner Pavilion Entrance, up front steps): `(-237.6, -15.8) -> (-233.8, -20.4)` (`W = 5.9 m` recessed glass vestibule bank on chamfer plane, `y = 0.45..3.45 m`, exterior landing stepped from `0.0 → 0.45 m`).
- **`LWSN-N1`** (North Wing Secondary Door along `z = -97.4`): `(-242.5, -99.3) -> (-239.5, -99.3)` (`W = 3.0 m`, `y = 0.05..2.85 m`).

## Lobby & Commons Layout, Materials & Lighting
- **Lawson Commons Double-Height Atrium (`x ∈ [-256.0, -233.8]`, `z ∈ [-42.0, -16.0]`, `y = +0.45 m`, ceiling `y = +8.80 m`):** Immediately opens inside `LWSN-SE1`; curved maple-and-glass open stair at SW corner `(-252.0, -24.0, y=0.45) -> (-253.0, -32.0, y=4.65)` wraps a cylindrical stainless column to reach the 2nd-floor gallery (`y = +4.65 m`) overlooking the commons and glazed CS labs (`local-lawson-commons-atrium.jpg`).
- **East Curved Glass Tower Study Alcove (`x ∈ [-233.6, -231.7]`, `z ∈ [-56.0, -38.0]`):** Bright glass-walled breakout & study bays along the east hallway.
- **Materials & Lights:** Brushed stainless round columns (`#b8bcc0`, metalness `0.75`, roughness `0.28`), warm golden maple fascia & stair trim (`#c89254`), cream drywall (`#ebe5d8`), dark charcoal ribbon band (`#2e3136`), speckled pebble-dot grey/olive carpet (`#686c63`) + polished terrazzo `#c9c5bc`. Signature **cool cyan-blue backlit wavy ceiling cove (`#4da6ff`, emissive)** + bright recessed white downlights (`#f8faff`, `y = 8.6 m`).
