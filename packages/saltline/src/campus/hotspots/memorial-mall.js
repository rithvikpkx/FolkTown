// Memorial Mall / Hello Walk, high-fidelity (g1-core). OSM park way/74154179, local x -110..70, z 120..400 (south of the Bell Tower).
// build(G, zone) -> { id, group, solids, update, stats }. Near detail + a < 5k-tri far LOD swapped beyond FAR m (?far=1 forces it).
// Real data: OSM park/lawn/garden polygons, footways/cycleways/drives and tree nodes (data/mall.json); walk widths, offsets and canopy peaks
// measured from the Google 3D-tiles top-down rasters (data/memorial-mall-measure.json, reference/hifi/memorial-mall/tools/measure.py);
// plaza / plaque / fountain / grave / gateway positions measured by hand on the same rasters (docs/hifi/g1-core-memorial-mall.md).
// Photos: tour-Hello_Walk.jpg (looking east from the west plaza), Flickr/Commons set in reference/hifi/memorial-mall/.
// v2 (reference/hifi-v2/exteriors/memorial-mall/style-sheet.md): flush bronze diamond inlays in scored concrete borders, Class of 1897
// rock-faced limestone gateway at the State Street frontage, John Purdue's round-topped headstone and bronze plaque with swag-chain bollards, curbed mulch
// beds with clipped box hedges instead of the grass-textured hedge pillows, flush edging on the OSM garden beds.
import { CircleGeometry, ConeGeometry, CylinderGeometry, Group, LatheGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SphereGeometry, BoxGeometry, Vector2, DoubleSide, CanvasTexture, SRGBColorSpace, Shape, ExtrudeGeometry } from 'three';
import { buildWalkTrees } from '../env/trees.js';
import { fillPoly, ribbon, std, tex, rng, inPoly, distPath } from './lib/common.js';
import { Bin, upTri, offsetLine, band, arcBand, oBox, cylWall, instances, mergeParts, T, circlePoly, triCount, rockShaft, roundCap, rockBlock, catenary, diamondRing } from './lib/g1-core-mm-geo.js';
import data from './data/mall.json';
import measure from './data/memorial-mall-measure.json';
import { plantMeshes, VARIETY } from './lib/alt-dorms-sw-mall-plants.js';
import { drape } from './lib/alt-dorms-sw-mall-drape.js';

const BOX = [-110, 70, 120, 400]; // x0 x1 z0 z1 of the area drawn (park plus its frontage walks and the drive)
const inBox = (x, z, pad = 0) => x > BOX[0] - pad && x < BOX[1] + pad && z > BOX[2] - pad && z < BOX[3] + pad;
const runs = (pts) => { const out = []; let cur = []; for (const p of pts) { if (inBox(p[0], p[1], 15)) cur.push(p); else { if (cur.length > 1) out.push(cur); cur = []; } } if (cur.length > 1) out.push(cur); return out; };
const D2R = Math.PI / 180;
// ---- measured features (m: Google top-down rasters, 0.087 m/px) ----
const HW_Z = 251.75;                                                  // Hello Walk centre line (3.1 m wide, square 1.55 m slabs)
const WP = { x: -59.9, z: 251.7, disc: 7.9, ring: 9.5, bed: 11.25 };  // west plaza: half disc (east half), tan pavers + concrete ring + flower crescents
const EC = { x: 17.4, z: 251.4, r: 10.5, ring: 1.25, bed: 12.6, wall: 12.9 }; // east circle: grey paver quadrants, concrete cross + ring, crescents, gateway walls
const PLAQUES = [{ x: -48.6, z: HW_Z, tile: 0 }, { x: -22.0, z: HW_Z, tile: 1 }]; // Restoration (Class of 1951), Hello Walk
const FOUNTAIN = { x: -53.9, z: 223.6, pool: 2.55, loop: 4.7 };       // Class of 1894 fountain
// John Purdue's grave. University Hall (data/zones/hifi-campus.json collider way/158307901, UNIV) spans x -106..-84.3, z 202.6..245.9;
// its two east entrance stairs (OSM steps way/301957982, way/301957983) are at z 215.1 and 232.9, so the east-entrance axis is
// z ~224.0. The grave sits on that axis out on the mall's west lawn, where OSM maps its square garden bed (-44.5..-40.5,
// 221.5..225.6) inside a footway loop (way/942935563..569) and the rasters show it: x -42.4, z 223.6 (42 m east of the facade).
const GRAVE = { x: -42.4, z: 223.6, loop: 3.7, bx: 1.2, bz: 1.8 };   // bx/bz: half size of the curbed bed (long axis N-S)
// Class of 1897 gateway (v2). No gate is surveyed on the State Street (Mitch Daniels Blvd, z ~357.7) frontage, so it is placed
// where the mall's N-S axis (x -21.5: the X crossing of the diagonal walks way/283274237 / 283274238 at (-21.6, 281.1), midway
// between the SW / SE diagonal mouths at x -35.4 / -7.6) meets the State Street walk (way/301837712, centre z ~341.05, 5.95 m wide
// -> north edge z 338.07). A 3.2 m scored entry walk runs north through the gate to the z ~308.75 cross walk (way/283274235); the
// gate line (wall centres) is z 336.2, flower beds fill the 1.4 m between the walls and the State Street walk (photo 04).
const G97 = { x: -21.5, z: 336.2, walkW: 3.2, pier: 2.15, term: 7.62 };
const inGate = (x, z, pad = 0) => Math.abs(x - G97.x) < G97.term + 0.45 + pad && z > G97.z - 0.5 - pad && z < 338.1 + pad;
const FLAG = { x: -47.6, z: 230.6 };                                   // flagpole (g: not resolvable on the rasters; placed between fountain and grave per the snow photos)
const HEDGES = [[-50.5, -46.6, 243.3, 249.6], [-50.5, -46.6, 253.7, 257.7]]; // clipped hedge masses flanking Hello Walk at the west plaza (inner faces ~1 m off the walk edge, mulch between)
const GA = [12 * D2R, 40 * D2R];                                       // gateway: inner / outer pillar angles off the circle's west axis (m: Commons photo, equal apparent pillar heights => concentric walls)
const FAR = 250, C = [-20, 258];
// Bronze plaque in front of John Purdue's headstone (Commons photo John_purdue_grave.jpg): cast bronze, raised gold border and
// lettering. Only the title and the dedication date are legible at game distance; the two body paragraphs are drawn as lines.
let plaqueT = null;
function plaqueTex() {
  if (plaqueT) return plaqueT;
  const W = 512, H = 400, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#4a3520'); gr.addColorStop(0.5, '#5c4127'); gr.addColorStop(1, '#3e2b19');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#b8955a'; g.lineWidth = 10; g.strokeRect(14, 14, W - 28, H - 28); g.lineWidth = 3; g.strokeRect(30, 30, W - 60, H - 60);
  g.fillStyle = '#c9a868'; g.textAlign = 'center';
  g.font = 'bold 34px Georgia, serif'; g.fillText('Class of 1946 Memorial Gifts', W / 2, 74);
  const lines = (y0, n) => { g.fillStyle = 'rgba(201,168,104,0.72)'; for (let i = 0; i < n; i++) { const w = i === n - 1 ? 250 : 420; g.fillRect(W / 2 - 210, y0 + i * 21, w, 8); } };
  lines(96, 5);                                              // "To John Purdue - a man of vision ..." (photo)
  g.fillStyle = '#c9a868'; g.font = 'bold 30px Georgia, serif'; g.fillText('Dedicated April 26, 1997', W / 2, 228);
  lines(248, 6);                                             // Class of 1946 WWII scholarship text
  plaqueT = new CanvasTexture(cv); plaqueT.colorSpace = SRGBColorSpace; plaqueT.anisotropy = 4;
  return plaqueT;
}
// Round-topped slab outline: w wide, straight sides to hs, elliptical crown of rise ra.
function arch(w, hs, ra) {
  const s = new Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, hs);
  s.absellipse(0, hs, w / 2, ra, 0, Math.PI, false); s.lineTo(-w / 2, 0); return s;
}

export async function build(G, zone) {
  // In the game the mall is draped onto the terrain (lib/alt-dorms-sw-mall-drape.js) and returned terrainAware; the shot harness
  // has no terrain, so everything stays on y = 0 there.
  const TER = G && G.terrain && !G.terrain.flat && G.terrain.heightAt ? G.terrain : null, hAt = (x, z) => (TER ? TER.heightAt(x, z) : 0);
  const POFF = (f) => ({ polygonOffset: true, polygonOffsetFactor: f, polygonOffsetUnits: f });
  const T_ = (p, o = {}) => tex('hifi/memorial-mall/' + p, o);
  const g97T = T_('gate-1897.jpg');
  // ---------------- materials (one merged mesh each) ----------------
  const M = {
    lawn: std({ map: tex('walk/grass-albedo.jpg'), color: 0xd4e6a0, roughness: 1, ...POFF(-1) }),
    mulch: std({ map: T_('mulch.jpg'), color: 0xb8a090, roughness: 1, ...POFF(-2) }),
    slab: std({ map: T_('slab.jpg'), normalMap: T_('slab-n.jpg', { srgb: false }), normalScale: new Vector2(0.6, 0.6), color: 0xcdc6b6, roughness: 0.92, ...POFF(-3) }),
    road: std({ map: tex('walk/asphalt-albedo.jpg'), color: 0x9a9a9a, roughness: 0.95, ...POFF(-2) }),
    paint: std({ color: 0xe0b32a, roughness: 0.7, ...POFF(-5) }),
    pgrey: std({ map: T_('pavers-grey.jpg'), normalMap: T_('pavers-grey-n.jpg', { srgb: false }), color: 0xd2d0cc, roughness: 0.9, ...POFF(-4) }),
    ptan: std({ map: T_('pavers-tan.jpg'), normalMap: T_('pavers-tan-n.jpg', { srgb: false }), color: 0xf0e2d0, roughness: 0.9, ...POFF(-4) }),
    plaza: std({ map: T_('slab.jpg'), color: 0xd4cdbd, roughness: 0.92, ...POFF(-5) }),
    frame: std({ map: T_('slab.jpg'), color: 0xc9c2b1, roughness: 0.92, ...POFF(-6) }), // diamond border: same broom-finished concrete, scored
    plate: std({ color: 0x7a6248, roughness: 0.5, metalness: 0.5 }),
    bronze: std({ map: T_('plaques.jpg'), color: 0xffffff, roughness: 0.42, metalness: 0.55, ...POFF(-8) }),
    curb: std({ color: 0xbdb8ac, roughness: 0.9 }),
    curbY: std({ color: 0xd9ab26, roughness: 0.75 }),
    lime: std({ map: T_('limestone.jpg'), color: 0xe8e2d4, roughness: 0.88 }),
    castW: std({ map: T_('limestone.jpg'), color: 0xf2efe6, roughness: 0.6 }),
    iron: std({ color: 0x17181a, roughness: 0.45, metalness: 0.65 }),
    pole: std({ color: 0xdfe2e4, roughness: 0.3, metalness: 0.8 }),
    gold: std({ color: 0xd4a84a, roughness: 0.3, metalness: 0.9 }),
    flags: std({ map: T_('flags.jpg'), roughness: 0.8 }),
    water: std({ color: 0x40545a, roughness: 0.08, metalness: 0.3, ...POFF(-2) }),
    hedge: std({ map: tex('walk/leaves-albedo.jpg'), color: 0x86b052, roughness: 0.95 }), // clipped boxwood: darker, denser than lawn
    // v2
    groove: std({ color: 0x6a645a, roughness: 1, ...POFF(-7) }),                                         // saw-cut scoring lines
    edge: std({ map: T_('slab.jpg'), color: 0xc4beaf, roughness: 0.9, ...POFF(-3) }),                    // flush bed edging strips
    rock: std({ map: T_('limestone.jpg'), color: 0xdcd3bf, roughness: 0.96 }),                           // rock-faced Indiana limestone
    mortar: std({ color: 0x8c8679, roughness: 1 }),
    carve: std({ map: g97T, color: 0xb9b9b4, roughness: 0.9 }),                                                         // carved "97" panel
    tablet: std({ map: g97T, roughness: 0.38, metalness: 0.6 }),                                         // bronze class tablet
    stone: std({ map: T_('limestone.jpg'), color: 0xd8d9d6, roughness: 0.95 }),                           // weathered 1876 headstone
    plaque: std({ map: plaqueTex(), roughness: 0.42, metalness: 0.55 }),                                  // Class of 1946 bronze plaque
    rockG: std({ map: T_('limestone.jpg'), color: 0xc4c3bc, roughness: 0.97 }),                          // gate: weathered grey rock face (photo 04)
    limeG: std({ map: T_('limestone.jpg'), color: 0xcdccc5, roughness: 0.93 }),                          // gate: grey sawn caps / plinths
    rockW: std({ map: T_('limestone.jpg'), color: 0xfff9ea, roughness: 0.97 }),                                                                               // east gateway: cream-white weathered shafts (photo 01)
  };
  const glassM = new MeshStandardMaterial({ color: 0xfff4dc, emissive: 0xffd9a0, emissiveIntensity: 0.55, roughness: 0.3 });
  const FLAT = ['lawn', 'mulch', 'slab', 'road', 'paint', 'pgrey', 'ptan', 'plaza', 'frame', 'bronze', 'water', 'groove', 'edge'];
  const B = {}; for (const k of Object.keys(M)) B[k] = new Bin(M[k], { cast: !FLAT.includes(k) });
  const solids = [], rr = rng(17);
  const box4 = (x, z, r) => [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]];

  // ---------------- lawn + OSM garden beds ----------------
  fillPoly(B.lawn.buf, data.park, 0.03, 0.22);
  const hedgeBox = (x, z, pad) => HEDGES.some(([x0, x1, z0, z1]) => x > x0 - pad && x < x1 + pad && z > z0 - pad && z < z1 + pad);
  for (const g of data.grass) if (g.tags.leisure === 'garden' && g.outer.every(([x, z]) => inBox(x, z))) {
    fillPoly(B.mulch.buf, g.outer, 0.045, 0.5);
    // crisp flush concrete edging round each OSM bed (sits under the walks where they overlap; the hedge beds get raised curbs below)
    if (!g.outer.some(([x, z]) => hedgeBox(x, z, 1.2))) band(B.edge.buf, [...g.outer, g.outer[0]], 0.14, 0.048, (a, f) => [a * 0.5, f * 0.07]);
  }

  // ---------------- paths: measured widths/offsets ----------------
  const paths = [];
  for (const p of data.paths) for (const pts of runs(p.points)) paths.push({ ...p, points: pts });
  const walks = [], roads = [];
  for (const p of paths) {
    if (p.id === 'way/1088612418') continue; // OSM pedestrian ring round the east circle: drawn below as the circle's concrete ring + crescents
    const road = p.kind === 'road' && p.hw !== 'pedestrian', m = measure.walkWidths[p.id];
    if (road) { roads.push({ ...p, w: p.hw === 'primary' ? 9 : p.hw === 'service' ? 5 : 7.2 }); continue; }
    let w = p.hw === 'cycleway' ? 3.0 : p.hw === 'pedestrian' ? 4.5 : p.hw === 'steps' ? 2.4 : 2.6, off = 0;
    if (m && p.hw !== 'cycleway' && m.n >= 5 && m.w > 1.5 && (m.w < 6.6 || m.n >= 10) && m.w < 8.6) { w = m.w; if (Math.abs(m.off) < 1.6) off = m.off; }
    if (m && p.hw === 'cycleway' && m.n >= 5 && Math.abs(m.off) < 1.6) off = m.off;
    if (p.name === 'Hello Walk') { w = 3.1; off = HW_Z - 252.0; }
    walks.push({ ...p, w, points: off ? offsetLine(p.points, off) : p.points });
  }
  // Class of 1897 gate entry walk (see G97): drawn one tier below the cross walk / State Street walk so both cover its ends
  walks.push({ id: 'g97-entry', kind: 'footway', hw: 'footway', name: null, w: G97.walkW, y: 0.059, points: [[G97.x, 309.9], [G97.x, 338.4]] });
  const nearWalk = (x, z, pad = 0.3, skip) => walks.some((q) => q !== skip && distPath(x, z, q.points) < q.w / 2 + pad);
  const nearRoad = (x, z, pad = 0.3) => roads.some((q) => distPath(x, z, q.points) < q.w / 2 + pad);
  const dash = (bin, x0, z0, x1, z1, y, hw = 0.05) => { const L = Math.hypot(x1 - x0, z1 - z0) || 1, nx = (-(z1 - z0) / L) * hw, nz = ((x1 - x0) / L) * hw; const a = [x0 + nx, y, z0 + nz], b = [x1 + nx, y, z1 + nz], c = [x1 - nx, y, z1 - nz], d = [x0 - nx, y, z0 - nz]; upTri(bin.buf, a, b, c, [0, 0], [1, 0], [1, 1]); upTri(bin.buf, a, c, d, [0, 0], [1, 1], [0, 1]); };
  for (const p of walks) {
    if (p.hw === 'cycleway') { // asphalt bike path with a yellow dashed centre line (m: Street View frames)
      band(B.road.buf, p.points, p.w, 0.05, (a, f) => [a * 0.25, f * p.w * 0.25]);
      let acc = 0; const pts = p.points;
      for (let i = 0; i + 1 < pts.length; i++) {
        const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0); if (L < 0.1) continue;
        const ux = (x1 - x0) / L, uz = (z1 - z0) / L;
        for (let t = (3 - (acc % 3)) % 3; t + 1.5 < L; t += 3) dash(B.paint, x0 + ux * t, z0 + uz * t, x0 + ux * (t + 1.5), z0 + uz * (t + 1.5), 0.053);
        acc += L;
      }
      continue;
    }
    // concrete in four height tiers (narrow lowest, Hello Walk on top) so crossings do not z-fight; texture repeat = 2 x 2 saw-cut slabs
    const two = p.w >= 2.6, slab = two ? p.w / 2 : p.w, y = p.y ?? (p.name === 'Hello Walk' ? 0.079 : p.w >= 3.6 ? 0.071 : p.w >= 2.8 ? 0.063 : 0.055);
    band(B.slab.buf, p.points, p.w, y, (a, f) => [a / (2 * slab), two ? f : f * 0.5]);
  }
  // roads + raised curbs (Memorial Mall Drive curbs painted yellow, m: thoth188 photo + Street View)
  for (const p of roads) {
    ribbon(B.road.buf, p.points, p.w, 0.05, 0.25);
    const bin = p.name === 'Memorial Mall Drive' ? B.curbY : B.curb;
    for (const sd of [1, -1]) {
      band(bin.buf, offsetLine(p.points, sd * (p.w / 2 + 0.15)), 0.3, 0.15, (a, f) => [a * 0.5, f]);
      const face = offsetLine(p.points, sd * (p.w / 2));
      for (let i = 0; i + 1 < face.length; i++) bin.buf.q([face[i][0], 0.05, face[i][1]], [face[i + 1][0], 0.05, face[i + 1][1]], [face[i + 1][0], 0.15, face[i + 1][1]], [face[i][0], 0.15, face[i][1]], 0.5, 0.5);
    }
  }

  // ---------------- west plaza: tan paver half-disc + concrete ring ----------------
  arcBand(B.ptan.buf, WP.x, WP.z, 0, WP.disc, -90 * D2R, 90 * D2R, 0.09, 0.66, 36);
  arcBand(B.plaza.buf, WP.x, WP.z, WP.disc, WP.ring, -90 * D2R, 90 * D2R, 0.092, (a, f) => [a / 3.2, f * 0.5], 36);
  // ---------------- east circle: grey paver quadrants, concrete cross + ring ----------------
  arcBand(B.pgrey.buf, EC.x, EC.z, 0, EC.r - EC.ring, 0, Math.PI * 2, 0.09, 0.66, 48);
  arcBand(B.plaza.buf, EC.x, EC.z, EC.r - EC.ring, EC.r, 0, Math.PI * 2, 0.092, (a, f) => [a / 3.2, f * 0.5], 48);
  { const rw = EC.r - EC.ring - 0.02; band(B.plaza.buf, [[EC.x - rw, HW_Z], [EC.x + rw, HW_Z]], 3.1, 0.094, (a, f) => [a / 3.1, f]); band(B.plaza.buf, [[16.6, EC.z - rw], [16.6, EC.z + rw]], 3.0, 0.0945, (a, f) => [a / 3.0, f]); }
  for (let z = EC.z - 9; z < EC.z + 9; z += 3) dash(B.paint, 20.75, z, 20.75, z + 1.5, 0.097); // bike path dashes across the circle
  const hwLine = walks.filter((q) => q.name === 'Hello Walk').flatMap((q) => q.points).sort((a, b) => a[0] - b[0]);
  const hwZ = (x) => { for (let i = 0; i + 1 < hwLine.length; i++) { const [x0, z0] = hwLine[i], [x1, z1] = hwLine[i + 1]; if (x >= x0 && x <= x1 && x1 > x0) return z0 + ((z1 - z0) * (x - x0)) / (x1 - x0); } return HW_Z; };
  for (const pl of PLAQUES) pl.z = hwZ(pl.x); // plaques sit exactly on the drawn walk's centre joint
  arcBand(B.plaza.buf, PLAQUES[1].x, PLAQUES[1].z, 0, 2.1, 0, Math.PI * 2, 0.083, 1 / 3.1, 24);    // Hello Walk round widening at the plaque (m: r 2.1)

  // ---------------- flower crescents: free arcs of the ring (no walk crossing) -> mulch + instanced bedding plants ----------------
  const flowers = [], foliage = [], cannas = [], noGrass = [];   // noGrass: bed / plaza polygons the world's grass tufts stay off
  const rectNG = (x0, x1, z0, z1) => noGrass.push([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
  const beds = (cx, cz, r0, r1, aFrom, aTo, gate, pal = [VARIETY.pink, VARIETY.mix]) => {
    const step = 2 * D2R, free = [];
    for (let a = aFrom; a < aTo - 1e-6; a += step) { const am = a + step / 2; free.push([r0 + 0.2, (r0 + r1) / 2, r1 - 0.1].every((r) => { const x = cx + Math.cos(am) * r, z = cz + Math.sin(am) * r; return !nearWalk(x, z, 0.25) && !nearRoad(x, z, 0.5); })); }
    const out = []; let s = -1;
    for (let i = 0; i <= free.length; i++) { if (i < free.length && free[i]) { if (s < 0) s = i; } else if (s >= 0) { if (i - s >= 3) out.push([aFrom + s * step, aFrom + i * step]); s = -1; } }
    for (const [a0, a1] of out) {
      arcBand(B.mulch.buf, cx, cz, r0, r1, a0, a1, 0.06, 0.5);
      { const k = Math.max(2, Math.ceil((a1 - a0) / (6 * D2R))), P = []; for (let i = 0; i <= k; i++) { const a = a0 + (a1 - a0) * i / k; P.push([cx + Math.cos(a) * (r1 + 0.1), cz + Math.sin(a) * (r1 + 0.1)]); } for (let i = k; i >= 0; i--) { const a = a0 + (a1 - a0) * i / k; P.push([cx + Math.cos(a) * (r0 - 0.05), cz + Math.sin(a) * (r0 - 0.05)]); } noGrass.push(P); }
      const n = Math.round(((a1 - a0) * (r0 + r1) / 2) * (r1 - r0) * 6.5);
      for (let i = 0; i < n; i++) {
        const a = a0 + rr() * (a1 - a0), r = r0 + 0.15 + rr() * (r1 - r0 - 0.3), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
        if (HEDGES.some(([hx0, hx1, hz0, hz1]) => x > hx0 - 0.9 && x < hx1 + 0.9 && z > hz0 - 0.9 && z < hz1 + 0.9)) continue; // the hedges own the crescent ends at Hello Walk
        if (gate && r > r1 - 0.7 && rr() < 0.3) foliage.push({ x, z, y: 0.06, yaw: rr() * 6, s: [0.3 + rr() * 0.08, 0.3, 0.3 + rr() * 0.08], v: VARIETY.caladium });
        else { const sc = 0.26 + rr() * 0.1; flowers.push({ x, z, y: 0.06, yaw: rr() * 6, s: [sc, 0.15 + rr() * 0.05, sc * (0.85 + rr() * 0.3)], v: pal[(rr() * pal.length) | 0], col: [0xffffff, 0xeeeeee, 0xdddddd][(rr() * 3) | 0] }); }
      }
      if (gate) for (let a = a0 + 0.12; a < a1 - 0.05; a += 0.3) cannas.push({ x: cx + Math.cos(a) * (r1 - 0.45), z: cz + Math.sin(a) * (r1 - 0.45), yaw: rr() * 6, s: 0.8 + rr() * 0.4 });
    }
    return out;
  };
  const wBeds = beds(WP.x, WP.z, WP.ring, WP.bed, -90 * D2R, 90 * D2R, false, [VARIETY.pink, VARIETY.pink, VARIETY.mix]);
  const eBeds = beds(EC.x, EC.z, EC.r, EC.bed, 0, Math.PI * 2, true, [VARIETY.orange, VARIETY.orange, VARIETY.mix]); // photo 01: orange / red with white-lilac and caladium
  // curbed mulch beds with low clipped box hedges flanking Hello Walk (v2: replaces the grass-textured hedge pillows, which read as
  // dirt mounds). Bed = hedge mass + 0.5 / 0.4 m, ringed by a 0.12 m concrete curb 8 cm proud of the lawn; the hedge (0.82 m, clipped
  // in ~1.2 m plant sections with a chamfered top) is set back 0.75 m on the walk side for a strip of bedding flowers.
  const curbRect = (bin, x0, x1, z0, z1, w = 0.12, top = 0.11, y0 = 0.02) => {
    oBox(bin.buf, (x0 + x1) / 2, y0, z0 + w / 2, x1 - x0, top - y0, w, 0, 0.8); oBox(bin.buf, (x0 + x1) / 2, y0, z1 - w / 2, x1 - x0, top - y0, w, 0, 0.8);
    oBox(bin.buf, x0 + w / 2, y0, (z0 + z1) / 2, w, top - y0, z1 - z0 - 2 * w, 0, 0.8); oBox(bin.buf, x1 - w / 2, y0, (z0 + z1) / 2, w, top - y0, z1 - z0 - 2 * w, 0, 0.8);
  };
  const clipped = (x0, x1, z0, z1, h, seed) => { // row of clipped plants along the longer axis, crisp box + chamfered top
    const rh = rng(seed), alongX = x1 - x0 >= z1 - z0, L = alongX ? x1 - x0 : z1 - z0, n = Math.max(1, Math.round(L / 1.2));
    for (let i = 0; i < n; i++) {
      const a0 = (L * i) / n, a1 = (L * (i + 1)) / n, hh = h + (rh() - 0.5) * 0.05, ins = 0.02 + rh() * 0.02;
      const [sx0, sx1, sz0, sz1] = alongX ? [x0 + a0, x0 + a1, z0 + ins, z1 - ins] : [x0 + ins, x1 - ins, z0 + a0, z0 + a1];
      const cx = (sx0 + sx1) / 2, cz = (sz0 + sz1) / 2, w = sx1 - sx0 + (alongX ? 0.04 : 0), d = sz1 - sz0 + (alongX ? 0 : 0.04);
      oBox(B.hedge.buf, cx, 0.06, cz, w, hh - 0.13, d, 0, 0.9); oBox(B.hedge.buf, cx, hh - 0.13, cz, w - 0.12, 0.13, d - 0.12, 0, 0.9);
      const P = (u, v, y) => [cx + u, y, cz + v], cw = w / 2, cd = d / 2, y0 = hh - 0.13, y1 = hh; // chamfer bands between the two boxes
      B.hedge.buf.q(P(-cw, cd, y0), P(cw, cd, y0), P(cw - 0.06, cd - 0.06, y1), P(-cw + 0.06, cd - 0.06, y1), 0.9, 0.9);
      B.hedge.buf.q(P(cw, -cd, y0), P(-cw, -cd, y0), P(-cw + 0.06, -cd + 0.06, y1), P(cw - 0.06, -cd + 0.06, y1), 0.9, 0.9);
      B.hedge.buf.q(P(cw, cd, y0), P(cw, -cd, y0), P(cw - 0.06, -cd + 0.06, y1), P(cw - 0.06, cd - 0.06, y1), 0.9, 0.9);
      B.hedge.buf.q(P(-cw, -cd, y0), P(-cw, cd, y0), P(-cw + 0.06, cd - 0.06, y1), P(-cw + 0.06, -cd + 0.06, y1), 0.9, 0.9);
    }
  };
  const bedFlowers = (x0, x1, z0, z1, dens, tall, pal = [VARIETY.pink, VARIETY.mix]) => {
    const n = Math.round((x1 - x0) * (z1 - z0) * dens * 0.36);
    for (let i = 0; i < n; i++) {
      const x = x0 + rr() * (x1 - x0), z = z0 + rr() * (z1 - z0);
      if (tall && rr() < 0.1) foliage.push({ x, z, y: 0.08, yaw: rr() * 6, s: [0.26, 0.26, 0.26], v: VARIETY.caladium });
      else { const sc = 0.24 + rr() * 0.08; flowers.push({ x, z, y: 0.08, yaw: rr() * 6, s: [sc, 0.14 + rr() * 0.04, sc * (0.85 + rr() * 0.3)], v: pal[(rr() * pal.length) | 0], col: [0xffffff, 0xeeeeee, 0xdddddd][(rr() * 3) | 0] }); }
    }
  };
  HEDGES.forEach(([x0, x1, z0, z1], k) => {
    const north = z1 < HW_Z, bx0 = x0 - 0.5, bx1 = x1 + 0.5, bz0 = z0 - 0.4, bz1 = z1 + 0.4, cw = 0.12;
    fillPoly(B.mulch.buf, [[bx0, bz0], [bx1, bz0], [bx1, bz1], [bx0, bz1]], 0.062, 0.5); rectNG(bx0 - 0.1, bx1 + 0.1, bz0 - 0.1, bz1 + 0.1);
    curbRect(B.curb, bx0, bx1, bz0, bz1, cw, 0.11);
    const hx0 = bx0 + cw + 0.3, hx1 = bx1 - cw - 0.3, hz0 = north ? bz0 + cw + 0.3 : bz0 + cw + 0.75, hz1 = north ? bz1 - cw - 0.75 : bz1 - cw - 0.3;
    clipped(hx0, hx1, hz0, hz1, 0.82, 9 + k);
    bedFlowers(hx0 - 0.1, hx1 + 0.1, north ? hz1 + 0.12 : bz0 + cw + 0.08, north ? bz1 - cw - 0.08 : hz0 - 0.12, 20, false);
    solids.push([[bx0 + 0.1, bz0 + 0.1], [bx1 - 0.1, bz0 + 0.1], [bx1 - 0.1, bz1 - 0.1], [bx0 + 0.1, bz1 - 0.1]]);
  });

  // ---------------- flush bronze diamond inlays in scored concrete diamond borders (v2) ----------------
  // The real markers are cast bronze set flush in the walk: a 0.27 m concrete diamond border saw-cut into the slab (outer + inner
  // score lines) round a bronze diamond that stands 4 mm proud. No darker raised frame (that read as a stepped pyramid).
  for (const pl of PLAQUES) {
    const R0 = 0.8, R1 = 0.525, s = pl.tile ? 0.083 : 0.079, x = pl.x, z = pl.z;
    const D = (r, y) => [[x + r, y, z], [x, y, z + r], [x - r, y, z], [x, y, z - r]]; // E, S, W, N corners
    const f = D(R0, s + 0.0015), W = (p) => [p[0] / 3.1, p[2] / 3.1]; // border: same broom-finished slab, world uv like the walk
    upTri(B.frame.buf, f[0], f[1], f[2], W(f[0]), W(f[1]), W(f[2])); upTri(B.frame.buf, f[0], f[2], f[3], W(f[0]), W(f[2]), W(f[3]));
    diamondRing(B.groove.buf, x, z, R0 - 0.022, R0, s + 0.0025);   // outer saw cut
    diamondRing(B.groove.buf, x, z, R1, R1 + 0.02, s + 0.0025);    // joint round the bronze
    const p = D(R1, s + 0.004), u0 = pl.tile * 0.5; // reads walking east: text top = east corner, text left = north corner
    const uv = { E: [u0 + 0.25, 1], S: [u0 + 0.5, 0.5], W: [u0 + 0.25, 0], N: [u0, 0.5] };
    upTri(B.bronze.buf, p[0], p[1], p[2], uv.E, uv.S, uv.W); upTri(B.bronze.buf, p[0], p[2], p[3], uv.E, uv.W, uv.N);
  }

  // ---------------- Class of 1897 gateway at the State Street entrance (v2; location: see G97) ----------------
  // Straight line, west to east (photo 04): terminal pier, wing wall + fence, main pier, 3.2 m walk, main pier, wing wall + fence,
  // terminal pier. Main piers 2.2 m rock-faced Indiana limestone on a sawn plinth, sawn cornice + rounded pillow cap, a recessed panel
  // on the street (+z) face with the carved "97" and a bronze class tablet; terminal piers 1.5 m; wing walls 0.9 m rough-coursed with
  // a sawn coping and a black wrought-iron spearhead picket fence on top; flower beds between the walls and the State Street walk.
  { const { x: gx, z: gz, pier, term } = G97, rg = rng(97);
    fillPoly(B.pgrey.buf, [[gx - 1.65, 335.0], [gx + 1.65, 335.0], [gx + 1.65, 338.05], [gx - 1.65, 338.05]], 0.0735, 0.66); // cobble apron through the gate
    band(B.frame.buf, [[gx - 1.66, gz], [gx + 1.66, gz]], 0.44, 0.075, (a, f) => [a / 3.1, f * 0.14]);                              // limestone-coloured threshold strip
    for (const sd of [-1, 1]) {
      // main pier (photo 04): weathered grey rock-faced shaft on a low sawn plinth, plain sawn block cap, recessed panel with the carved
      // "97" and a small bronze tablet on the street (+z) face
      const px = gx + sd * pier, pz = gz, PR = 0.37; // PR: recess plane (3 cm behind the 0.4 m face)
      solids.push(oBox(B.limeG.buf, px, 0, pz, 0.94, 0.2, 0.94, 0, 0.8));
      const inPanel = (f, u0, u1, ya, yb) => f === 1 && u0 > -0.221 && u1 < 0.221 && ya > 0.979 && yb < 1.861;
      rockShaft(B.rockG.buf, px, pz, 0.4, 0.2, 2.0, { cols: [-0.4, -0.31, -0.22, 0, 0.22, 0.31, 0.4], rows: [0.2, 0.44, 0.62, 0.8, 0.98, 1.24, 1.5, 1.68, 1.86, 2.0], joints: [0.62, 1.24, 1.86], amp: 0.03, seed: 3 + sd, hole: inPanel });
      const F = (dx, y, k = PR) => [px + dx, y, pz + k];
      B.limeG.buf.q(F(-0.22, 1.5), F(0.22, 1.5), F(0.22, 1.86), F(-0.22, 1.86), 0.8, 0.8);                                         // plain upper recess
      B.carve.buf.q(F(-0.22, 0.98), F(0.22, 0.98), F(0.22, 1.5), F(-0.22, 1.5), 1, 1, [[0, 0], [0.5, 0], [0.5, 1], [0, 1]]);      // carved "97"
      B.tablet.buf.q(F(-0.17, 1.59, PR + 0.006), F(0.17, 1.59, PR + 0.006), F(0.17, 1.77, PR + 0.006), F(-0.17, 1.77, PR + 0.006), 1, 1, [[0.5, 0.5], [1, 0.5], [1, 1], [0.5, 1]]);
      for (const [a, b] of [[F(-0.17, 1.59, PR), F(0.17, 1.59, PR)], [F(0.17, 1.77, PR), F(-0.17, 1.77, PR)]]) B.tablet.buf.q(a, b, [b[0], b[1], b[2] + 0.006], [a[0], a[1], a[2] + 0.006], 1, 1, [[0.6, 0.05], [0.9, 0.05], [0.9, 0.1], [0.6, 0.1]]);
      B.limeG.buf.q(F(-0.22, 0.98), F(-0.22, 0.98, 0.4), F(-0.22, 1.86, 0.4), F(-0.22, 1.86), 0.8, 0.8); B.limeG.buf.q(F(0.22, 0.98, 0.4), F(0.22, 0.98), F(0.22, 1.86), F(0.22, 1.86, 0.4), 0.8, 0.8); // reveals
      B.limeG.buf.q(F(-0.22, 0.98), F(0.22, 0.98), F(0.22, 0.98, 0.4), F(-0.22, 0.98, 0.4), 0.8, 0.8); B.limeG.buf.q(F(-0.22, 1.86, 0.4), F(0.22, 1.86, 0.4), F(0.22, 1.86), F(-0.22, 1.86), 0.8, 0.8);
      oBox(B.limeG.buf, px, 2.0, pz, 0.9, 0.24, 0.9, 0, 0.8);                    // plain block cap -> 2.24 m
      oBox(B.limeG.buf, px, 2.24, pz, 0.8, 0.03, 0.8, 0, 0.8);                   // eased top
      // terminal pier: lower, same build, block cap -> 1.68 m
      const tx = gx + sd * term;
      solids.push(oBox(B.limeG.buf, tx, 0, pz, 0.78, 0.18, 0.78, 0, 0.8));
      rockShaft(B.rockG.buf, tx, pz, 0.34, 0.18, 1.46, { rows: [0.18, 0.46, 0.74, 1.0, 1.24, 1.46], joints: [0.74], amp: 0.028, seed: 7 + sd });
      oBox(B.limeG.buf, tx, 1.46, pz, 0.8, 0.2, 0.8, 0, 0.8);
      oBox(B.limeG.buf, tx, 1.66, pz, 0.7, 0.025, 0.7, 0, 0.8);
      // wing wall: low (0.64 m) mortar core, two rough courses of pitched grey blocks, thin sawn coping
      const w0 = gx + sd * (pier + 0.4), w1 = gx + sd * (term - 0.34), wx0 = Math.min(w0, w1), wx1 = Math.max(w0, w1), wc = (wx0 + wx1) / 2, wl = wx1 - wx0;
      oBox(B.mortar.buf, wc, 0, pz, wl, 0.56, 0.4, 0, 1, false);
      for (let c = 0; c < 2; c++) {
        const y0 = c * 0.28, y1 = y0 + 0.28; let a = wx0;
        while (a < wx1 - 0.01) { let L = (a === wx0 && c % 2 ? 0.25 : 0.45) + rg() * 0.45; if (wx1 - a - L < 0.3) L = wx1 - a; rockBlock(B.rockG.buf, a + L / 2, pz, L - 0.015, 0.44, y0 + 0.008, y1 - 0.008, 0, c * 31 + a * 7 + sd, 0.024); a += L; }
      }
      oBox(B.limeG.buf, wc, 0.56, pz, wl, 0.08, 0.5, 0, 0.8);
      solids.push([[wx0, pz - 0.27], [wx1, pz - 0.27], [wx1, pz + 0.27], [wx0, pz + 0.27]]);
      // black spearhead picket fence on the lawn side BEHIND the wall (photo 04): posts, two rails, 16 mm pickets at 125 mm, top ~1.55 m
      const fz = pz - 0.5, f0 = wx0 - 0.05, f1 = wx1 + 0.05, FT = 1.45;
      for (const ex of [f0, f1]) { oBox(B.iron.buf, ex, 0.04, fz, 0.05, FT + 0.04, 0.05); B.iron.buf.tri([ex - 0.035, FT + 0.08, fz], [ex + 0.035, FT + 0.08, fz], [ex, FT + 0.16, fz], [0, 0], [1, 0], [0.5, 1]); B.iron.buf.tri([ex, FT + 0.08, fz - 0.035], [ex, FT + 0.08, fz + 0.035], [ex, FT + 0.16, fz], [0, 0], [1, 0], [0.5, 1]); }
      for (const y of [0.14, FT - 0.12]) oBox(B.iron.buf, (f0 + f1) / 2, y, fz, f1 - f0, 0.03, 0.02);
      const np = Math.round((f1 - f0) / 0.125);
      for (let i = 1; i < np; i++) {
        const x = f0 + ((f1 - f0) * i) / np;
        oBox(B.iron.buf, x, 0.04, fz, 0.016, FT - 0.04, 0.016, 0, 1, false);
        for (const [a, b] of [[[x - 0.022, FT, fz], [x + 0.022, FT, fz]], [[x, FT, fz - 0.022], [x, FT, fz + 0.022]]]) {
          B.iron.buf.tri(a, b, [x, FT + 0.09, fz], [0, 0], [1, 0], [0.5, 1]); B.iron.buf.tri(b, a, [x, FT - 0.03, fz], [0, 0], [1, 0], [0.5, 1]); // spear lozenge
        }
      }
      solids.push([[f0, fz - 0.05], [f1, fz - 0.05], [f1, fz + 0.05], [f0, fz + 0.05]]);
      // flower bed between the wall and the State Street walk
      const bx0 = Math.min(gx + sd * (pier + 0.57), gx + sd * (term - 0.42)), bx1 = Math.max(gx + sd * (pier + 0.57), gx + sd * (term - 0.42)), bz0 = 336.75, bz1 = 337.98;
      fillPoly(B.mulch.buf, [[bx0, bz0], [bx1, bz0], [bx1, bz1], [bx0, bz1]], 0.062, 0.5); rectNG(bx0 - 0.1, bx1 + 0.1, bz0 - 0.1, bz1 + 0.1);
      curbRect(B.curb, bx0, bx1, bz0, bz1, 0.1, 0.11);
      bedFlowers(bx0 + 0.15, bx1 - 0.15, bz0 + 0.2, bz1 - 0.15, 22, false, [VARIETY.pink]); // photo 04: pink impatiens
      for (let x = bx0 + 0.35; x < bx1 - 0.2; x += 0.55) cannas.push({ x, z: bz0 + 0.3, yaw: rg() * 6, s: 0.75 + rg() * 0.3 });
    }
  }

  // ---------------- limestone gateway: four pillars, low walls on the circle's west arc, iron fence ----------------
  for (const sd of [1, -1]) for (const ga of GA) {
    const a = Math.PI + sd * ga, x = EC.x + Math.cos(a) * EC.wall, z = EC.z + Math.sin(a) * EC.wall, yaw = -a;
    // photo 01: cream-white, heavily weathered rough-hewn shafts on a low plinth, plain block cap (no hipped top)
    oBox(B.lime.buf, x, 0, z, 0.98, 0.3, 0.98, yaw, 0.8);   // plinth
    const c = Math.cos(a), s = Math.sin(a), ux = -s, uz = c;
    const R = (p) => { const dx = p[0] - x, dz = p[2] - z; return [x + dx * c - dz * s, p[1], z + dx * s + dz * c]; };
    const rot = { tri: (A, Bq, Cq, u, v, w) => B.rockW.buf.tri(R(A), R(Bq), R(Cq), u, v, w) };
    rockShaft(rot, x, z, 0.4, 0.3, 2.3, { cols: [-0.4, -0.27, -0.13, 0, 0.14, 0.28, 0.4], rows: [0.3, 0.52, 0.71, 0.95, 1.18, 1.36, 1.62, 1.85, 2.06, 2.3], joints: [1.18], amp: 0.045, seed: 11 + (sd > 0 ? 0 : 5) + ga * 10 });
    oBox(B.rockW.buf, x, 2.3, z, 0.9, 0.2, 0.9, yaw, 0.8);   // plain block cap -> 2.50 m
    oBox(B.rockW.buf, x, 2.5, z, 0.8, 0.03, 0.8, yaw, 0.8);
    // small bronze class plate high on the face toward the circle (photo 01)
    const fx = x - c * 0.455, fz = z - s * 0.455, F = (u, y, k = 0) => [fx + ux * u - c * k, y, fz + uz * u - s * k];
    B.plate.buf.q(F(-0.13, 1.9, 0.006), F(0.13, 1.9, 0.006), F(0.13, 2.06, 0.006), F(-0.13, 2.06, 0.006), 1, 1);
    solids.push(oBox({ q() {} }, x, 0, z, 0.98, 1, 0.98, yaw));
  }
  for (const sd of [1, -1]) {
    const a0 = Math.PI + sd * GA[0], a1 = Math.PI + sd * GA[1], lo = Math.min(a0, a1) + 0.035, hi = Math.max(a0, a1) - 0.035, n = 10;
    const P = (t, r, y) => [EC.x + Math.cos(t) * r, y, EC.z + Math.sin(t) * r];
    for (let i = 0; i < n; i++) {
      const t0 = lo + ((hi - lo) * i) / n, t1 = lo + ((hi - lo) * (i + 1)) / n, ri = EC.wall - 0.22, ro = EC.wall + 0.22, h = 0.85;
      B.lime.buf.q(P(t0, ri, 0), P(t1, ri, 0), P(t1, ri, h), P(t0, ri, h), 0.8, 0.8); B.lime.buf.q(P(t1, ro, 0), P(t0, ro, 0), P(t0, ro, h), P(t1, ro, h), 0.8, 0.8);
      B.lime.buf.q(P(t0, ri - 0.04, h), P(t0, ro + 0.04, h), P(t1, ro + 0.04, h), P(t1, ri - 0.04, h), 0.8, 0.8); // coping
      solids.push([P(t0, ri, 0), P(t1, ri, 0), P(t1, ro, 0), P(t0, ro, 0)].map((q) => [q[0], q[2]]));
    }
    // iron picket fence just outside the wall: two rails + pickets with spear tips, top 1.86 m
    const rf = EC.wall + 0.42, np = Math.round(((hi - lo) * rf) / 0.14);
    for (let i = 0; i < 16; i++) { const t0 = lo + ((hi - lo) * i) / 16, t1 = lo + ((hi - lo) * (i + 1)) / 16; for (const y of [0.18, 1.62]) { const a = P(t0, rf, y), b = P(t1, rf, y); B.iron.buf.q(a, b, [b[0], y + 0.04, b[2]], [a[0], y + 0.04, a[2]], 1, 1); } }
    for (let i = 0; i <= np; i++) { const t = lo + ((hi - lo) * i) / np, p = P(t, rf, 0); oBox(B.iron.buf, p[0], 0.05, p[2], 0.02, 1.75, 0.02, -t, 1, false); const tip = [p[0], 1.86, p[2]]; B.iron.buf.tri([p[0] - 0.025, 1.78, p[2]], [p[0] + 0.025, 1.78, p[2]], tip, [0, 0], [1, 0], [0.5, 1]); B.iron.buf.tri([p[0], 1.78, p[2] - 0.025], [p[0], 1.78, p[2] + 0.025], tip, [0, 0], [1, 0], [0.5, 1]); }
  }

  // ---------------- Class of 1894 fountain (painted cast basins on a pedestal in a round limestone pool) ----------------
  arcBand(B.plaza.buf, FOUNTAIN.x, FOUNTAIN.z, FOUNTAIN.pool, FOUNTAIN.loop, 0, Math.PI * 2, 0.09, (a, f) => [a / 3, f * 0.5], 40);
  { const { x, z, pool } = FOUNTAIN;
    cylWall(B.lime.buf, x, z, pool, 0.05, 0.5, 32, 0.8); cylWall(B.lime.buf, x, z, pool - 0.3, 0.1, 0.5, 32, 0.8, true);
    arcBand(B.lime.buf, x, z, pool - 0.32, pool + 0.04, 0, Math.PI * 2, 0.5, 0.8, 32);
    arcBand(B.water.buf, x, z, 0, pool - 0.3, 0, Math.PI * 2, 0.36, 1, 24);
    const prof = [[0.55, 0.3], [0.5, 0.45], [0.34, 0.6], [0.24, 0.95], [0.3, 1.08], [0.85, 1.22], [1.18, 1.36], [1.24, 1.48], [1.14, 1.52], [0.3, 1.44], [0.17, 1.55], [0.13, 2.05], [0.2, 2.15], [0.52, 2.28], [0.6, 2.4], [0.52, 2.44], [0.16, 2.4], [0.1, 2.55], [0.15, 2.72], [0.1, 2.85], [0.05, 3.05], [0, 3.1]].map(([r, y]) => new Vector2(r, y));
    B.castW.add(new LatheGeometry(prof, 28), T(x, 0, z));
    B.water.add(new CircleGeometry(1.08, 20).rotateX(-Math.PI / 2), T(x, 1.47, z)); B.water.add(new CircleGeometry(0.5, 14).rotateX(-Math.PI / 2), T(x, 2.38, z));
    solids.push(circlePoly(x, z, pool + 0.05, 16));
  }
  // ---------------- John Purdue's grave: upright 1876 headstone in a curbed ground-cover bed, four iron bollards with swag chains ----------------
  // Real grave (Commons John_purdue_grave.jpg): a weathered, round-topped white limestone/marble headstone on a low concrete base,
  // facing the mall (east), with the Class of 1946 bronze plaque set flat in front of it and low evergreen ground cover round it;
  // iron corner posts carry draped black chains and a paved loop runs round the bed.
  arcBand(B.plaza.buf, GRAVE.x, GRAVE.z, GRAVE.loop - 1.4, GRAVE.loop, 0, Math.PI * 2, 0.09, (a, f) => [a / 3, f * 0.5], 32);
  { const { x, z, bx, bz } = GRAVE, rg = rng(1876);
    arcBand(B.lawn.buf, x, z, 0, GRAVE.loop - 1.4, 0, Math.PI * 2, 0.066, 0.22, 24);
    curbRect(B.lime, x - bx, x + bx, z - bz, z + bz, 0.14, 0.16, 0.04);
    fillPoly(B.mulch.buf, [[x - bx, z - bz], [x + bx, z - bz], [x + bx, z + bz], [x - bx, z + bz]], 0.085, 0.5); rectNG(x - bx - 0.15, x + bx + 0.15, z - bz - 0.15, z + bz + 0.15);
    for (let n = 0, k = 0; n < 90 && k < 600; k++) { // low juniper / ivy ground cover round the stone
      const ix = x + (rg() * 2 - 1) * (bx - 0.2), iz = z + (rg() * 2 - 1) * (bz - 0.2);
      if (Math.abs(ix - x - 0.12) < 0.62 && Math.abs(iz - z) < 0.62) continue; n++;
      foliage.push({ x: ix, z: iz, y: 0.085, yaw: rg() * 6, s: [0.22 + rg() * 0.08, 0.06 + rg() * 0.03, 0.22 + rg() * 0.08], v: VARIETY.ivy });
    }
    oBox(B.curb.buf, x + 0.12, 0.06, z, 1.0, 0.09, 1.05, 0, 0.8);                    // concrete base
    B.stone.add(new ExtrudeGeometry(arch(0.62, 0.64, 0.28), { depth: 0.26, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -0.13).rotateY(Math.PI / 2), T(x - 0.18, 0.15, z));
    B.stone.add(new ExtrudeGeometry(arch(0.5, 0.58, 0.23), { depth: 0.025, bevelEnabled: false, curveSegments: 10 }).translate(0, 0.03, 0.13).rotateY(Math.PI / 2), T(x - 0.18, 0.15, z)); // sunk inscription panel
    { const X0 = x + 0.2, X1 = x + 0.56, Z0 = z - 0.29, Z1 = z + 0.29, y = 0.156;  // bronze plaque, read from the east (mall side)
      const U = (px, pz) => [(Z1 - pz) / (Z1 - Z0), (X1 - px) / (X1 - X0)];
      B.plaque.buf.q([X0, y, Z0], [X1, y, Z0], [X1, y, Z1], [X0, y, Z1], 1, 1, [U(X0, Z0), U(X1, Z0), U(X1, Z1), U(X0, Z1)]);
      oBox(B.bronze.buf, (X0 + X1) / 2, 0.105, z, X1 - X0 + 0.04, 0.05, Z1 - Z0 + 0.04, 0, 1, false); }
    const cx = bx + 0.07, cz = bz + 0.07, posts = [[x - cx, z - cz], [x + cx, z - cz], [x + cx, z + cz], [x - cx, z + cz]];
    for (const [px, pz] of posts) {
      oBox(B.iron.buf, px, 0.05, pz, 0.09, 0.75, 0.09, 0, 1, false);
      oBox(B.iron.buf, px, 0.05, pz, 0.13, 0.07, 0.13);                                   // base collar
      const c = 0.06, P = (u, v) => [px + u, 0.8, pz + v], tip = [px, 0.87, pz];
      B.iron.buf.tri(P(-c, -c), P(c, -c), tip, [0, 0], [1, 0], [0.5, 1]); B.iron.buf.tri(P(c, -c), P(c, c), tip, [0, 0], [1, 0], [0.5, 1]);
      B.iron.buf.tri(P(c, c), P(-c, c), tip, [0, 0], [1, 0], [0.5, 1]); B.iron.buf.tri(P(-c, c), P(-c, -c), tip, [0, 0], [1, 0], [0.5, 1]);
      B.iron.buf.q(P(-c, -c), P(c, -c), [px + c, 0.78, pz - c], [px - c, 0.78, pz - c], 1, 1); B.iron.buf.q(P(c, c), P(-c, c), [px - c, 0.78, pz + c], [px + c, 0.78, pz + c], 1, 1);
      B.iron.buf.q(P(c, -c), P(c, c), [px + c, 0.78, pz + c], [px + c, 0.78, pz - c], 1, 1); B.iron.buf.q(P(-c, c), P(-c, -c), [px - c, 0.78, pz - c], [px - c, 0.78, pz + c], 1, 1);
      B.iron.add(new SphereGeometry(0.03, 8, 5), T(px, 0.89, pz));
    }
    for (let i = 0; i < 4; i++) { const a = posts[i], b = posts[(i + 1) % 4]; catenary(B.iron.buf, a, b, 0.7, Math.abs(a[1] - b[1]) > 1 ? 0.24 : 0.17, 14, 0.012); }
    solids.push([[x - cx - 0.05, z - cz - 0.05], [x + cx + 0.05, z - cz - 0.05], [x + cx + 0.05, z + cz + 0.05], [x - cx - 0.05, z + cz + 0.05]]);
  }
  // ---------------- flagpole with US + Indiana flags ----------------
  { const { x, z } = FLAG, H = 19.5;
    arcBand(B.plaza.buf, x, z, 0, 1.4, 0, Math.PI * 2, 0.09, 1 / 3, 16);
    B.lime.add(new CylinderGeometry(0.45, 0.5, 0.35, 16), T(x, 0.17, z));
    B.pole.add(new CylinderGeometry(0.055, 0.12, H, 12), T(x, H / 2 + 0.3, z));
    B.gold.add(new SphereGeometry(0.13, 12, 8), T(x, H + 0.42, z));
    const flag = (w, h, top, v0, v1, seed) => { const g = new PlaneGeometry(w, h, 10, 4), p = g.attributes.position, uvs = g.attributes.uv;
      for (let i = 0; i < p.count; i++) { const u = (p.getX(i) + w / 2) / w; p.setZ(i, Math.sin(u * 7 + seed) * 0.12 * u); p.setY(i, p.getY(i) - u * u * 0.12); uvs.setY(i, v0 + uvs.getY(i) * (v1 - v0)); }
      g.computeVertexNormals(); B.flags.add(g, T(x + 0.08 + w / 2, top - h / 2, z, 0, 0.35, 0)); };
    flag(2.6, 1.37, H + 0.2, 0.5, 1, 0); flag(2.2, 1.45, H - 1.5, 0, 0.5, 1.3);
    solids.push(box4(x, z, 0.5));
  }

  // ---------------- drive details: chain bollards along Memorial Mall Drive, median grasses + junipers ----------------
  const grasses = [], junipers = [];
  for (const p of roads) if (p.name === 'Memorial Mall Drive') {
    const e = offsetLine(p.points, 4.4); let prev = null, acc = 0;
    for (let i = 0; i + 1 < e.length; i++) {
      const [x0, z0] = e[i], [x1, z1] = e[i + 1], Ls = Math.hypot(x1 - x0, z1 - z0);
      for (let s = (3.2 - (acc % 3.2)) % 3.2; s < Ls; s += 3.2) {
        const x = x0 + (x1 - x0) * (s / Ls), z = z0 + (z1 - z0) * (s / Ls);
        if (!inBox(x, z) || Math.hypot(x - EC.x, z - EC.z) < EC.bed + 0.6 || nearWalk(x, z, 0.3)) { prev = null; continue; }
        B.iron.add(new CylinderGeometry(0.06, 0.07, 0.9, 8), T(x, 0.45, z)); B.iron.add(new SphereGeometry(0.075, 8, 5), T(x, 0.92, z));
        if (prev) for (let k = 0; k < 4; k++) { const t0 = k / 4, t1 = (k + 1) / 4, sag = (t) => 0.78 - Math.sin(t * Math.PI) * 0.12, a = [prev[0] + (x - prev[0]) * t0, sag(t0), prev[1] + (z - prev[1]) * t0], b = [prev[0] + (x - prev[0]) * t1, sag(t1), prev[1] + (z - prev[1]) * t1]; B.iron.buf.q(a, b, [b[0], b[1] + 0.025, b[2]], [a[0], a[1] + 0.025, a[2]], 1, 1); }
        prev = [x, z];
      }
      acc += Ls;
    }
    // median between the bike path (x <= 22.4) and the drive's west curb: mulch with grass clumps and junipers where it is > 1.4 m wide
    const west = offsetLine(p.points, p.points[0][1] < p.points[p.points.length - 1][1] ? 3.75 : -3.75), strip = [];
    for (const [x, z] of west) if (inBox(x, z) && x - 22.6 > 1.4 && z > 195 && z < 300) strip.push([x, z]);
    if (strip.length > 1) {
      const poly = [...strip.map(([x, z]) => [x - 0.2, z]), ...strip.slice().reverse().map(([, z]) => [22.7, z])];
      fillPoly(B.mulch.buf, poly, 0.058, 0.5);
      const zs = strip.map((q) => q[1]), zmin = Math.min(...zs), zmax = Math.max(...zs);
      for (let k = 0; k < 400; k++) {
        const z = zmin + rr() * (zmax - zmin), x = 23 + rr() * 9;
        if (!inPoly(x, z, poly) || Math.hypot(x - EC.x, z - EC.z) < EC.bed + 0.3 || nearWalk(x, z, 0.3)) continue;
        if (rr() < 0.55) grasses.push({ x, z, yaw: rr() * 6, s: 0.7 + rr() * 0.5, col: rr() < 0.5 ? 0xb8b078 : 0x9aa060 }); else junipers.push({ x, z, y: 0.05, yaw: rr() * 6, s: [0.7 + rr() * 0.4, 0.35, 0.7 + rr() * 0.4], col: rr() < 0.5 ? 0x2c4a3a : 0x36553e });
      }
    }
  }

  // ---------------- lamps (Purdue black post lanterns) and benches (black metal), instanced ----------------
  const lampAt = [], benchAt = [];
  for (const p of walks) {
    if (p.hw === 'cycleway' || p.w < 3.3) continue;
    let acc = 8 + rr() * 10, side = 1;
    for (let i = 0; i + 1 < p.points.length; i++) {
      const [x0, z0] = p.points[i], [x1, z1] = p.points[i + 1], Ls = Math.hypot(x1 - x0, z1 - z0); if (Ls < 0.5) continue;
      const ux = (x1 - x0) / Ls, uz = (z1 - z0) / Ls;
      for (let s = 0; s < Ls; s += 1) {
        if ((acc += 1) < 26) continue;
        const o = (p.w / 2 + 0.7) * side, x = x0 + ux * s - uz * o, z = z0 + uz * s + ux * o;
        if (!inBox(x, z) || nearWalk(x, z, 0.4, p) || nearRoad(x, z, 0.8) || Math.hypot(x - WP.x, z - WP.z) < WP.bed + 2 || Math.hypot(x - EC.x, z - EC.z) < EC.wall + 2 || Math.hypot(x - FOUNTAIN.x, z - FOUNTAIN.z) < 6 || Math.hypot(x - GRAVE.x, z - GRAVE.z) < GRAVE.loop + 1.5 || inGate(x, z, 1.5)) continue;
        lampAt.push([x, z]); acc = 0; side = -side;
      }
    }
  }
  for (const a of [45, 135, 225, 315]) lampAt.push([EC.x + Math.cos(a * D2R) * (EC.r - 0.5), EC.z + Math.sin(a * D2R) * (EC.r - 0.5)]);
  for (const a of [-62, 62]) lampAt.push([WP.x + Math.cos(a * D2R) * (WP.ring - 0.45), WP.z + Math.sin(a * D2R) * (WP.ring - 0.45)]);
  // benches: one per flower crescent on the plaza rings facing in, three on the fountain loop, and along the walks every ~38 m
  for (const [cx, cz, r, list] of [[WP.x, WP.z, WP.ring - 0.6, wBeds], [EC.x, EC.z, EC.r - 0.65, eBeds]]) for (const [a0, a1] of list) if (a1 - a0 > 16 * D2R) { const a = (a0 + a1) / 2; if (cx === EC.x && Math.cos(a) < -0.3) continue; // no benches in front of the gateway walls (Commons photo)
    if (lampAt.some(([x, z]) => Math.hypot(x - cx - Math.cos(a) * r, z - cz - Math.sin(a) * r) < 1.6)) continue; benchAt.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r, Math.atan2(-Math.cos(a), -Math.sin(a))]); }
  for (const a of [-50, 60, 160]) { const r = FOUNTAIN.loop - 0.45; benchAt.push([FOUNTAIN.x + Math.cos(a * D2R) * r, FOUNTAIN.z + Math.sin(a * D2R) * r, Math.atan2(-Math.cos(a * D2R), -Math.sin(a * D2R))]); }
  for (const p of walks) {
    if (p.hw === 'cycleway' || p.w < 2.6 || p.name === 'Hello Walk') continue; let acc = rr() * 20;
    for (let i = 0; i + 1 < p.points.length; i++) {
      const [x0, z0] = p.points[i], [x1, z1] = p.points[i + 1], Ls = Math.hypot(x1 - x0, z1 - z0); if (Ls < 0.5) continue; const ux = (x1 - x0) / Ls, uz = (z1 - z0) / Ls;
      for (let s = 0; s < Ls; s += 1) {
        if ((acc += 1) < 38) continue;
        const sd = rr() < 0.5 ? 1 : -1, o = (p.w / 2 + 0.55) * sd, x = x0 + ux * s - uz * o, z = z0 + uz * s + ux * o;
        if (!inPoly(x, z, data.park) || nearWalk(x, z, 0.2, p) || lampAt.some(([a, b]) => Math.hypot(a - x, b - z) < 2.5) || Math.hypot(x - WP.x, z - WP.z) < WP.bed + 1 || Math.hypot(x - EC.x, z - EC.z) < EC.wall + 1.5 || Math.hypot(x - GRAVE.x, z - GRAVE.z) < GRAVE.loop + 0.8 || inGate(x, z, 1)) continue;
        benchAt.push([x, z, Math.atan2(uz * sd, -ux * sd)]); acc = 0;
      }
    }
  }
  const lampIron = mergeParts([
    [new CylinderGeometry(0.17, 0.21, 0.62, 12), T(0, 0.31, 0)], [new CylinderGeometry(0.2, 0.2, 0.06, 12), T(0, 0.64, 0)],
    [new CylinderGeometry(0.06, 0.075, 3.0, 8), T(0, 2.15, 0)], [new CylinderGeometry(0.11, 0.08, 0.16, 10), T(0, 3.7, 0)],
    [new CylinderGeometry(0.16, 0.12, 0.08, 12), T(0, 3.82, 0)], [new ConeGeometry(0.25, 0.26, 12), T(0, 4.58, 0)],
    [new CylinderGeometry(0.24, 0.24, 0.05, 12), T(0, 4.44, 0)], [new SphereGeometry(0.05, 8, 5), T(0, 4.75, 0)],
    ...[0, 1, 2, 3].map((k) => [new BoxGeometry(0.025, 0.58, 0.025), T(Math.cos(k * Math.PI / 2 + 0.785) * 0.17, 4.15, Math.sin(k * Math.PI / 2 + 0.785) * 0.17)]),
  ]);
  const lampGlass = mergeParts([[new CylinderGeometry(0.17, 0.13, 0.58, 12), T(0, 4.15, 0)]]);
  const lampList = lampAt.map(([x, z]) => ({ x, z }));
  for (const [x, z] of lampAt) solids.push(box4(x, z, 0.22));
  const bparts = []; // 1.8 m bench: five seat slats, four back slats, two cast end frames with arms
  for (let k = 0; k < 5; k++) bparts.push([new BoxGeometry(1.8, 0.03, 0.07), T(0, 0.44, 0.2 - k * 0.09)]);
  for (let k = 0; k < 4; k++) bparts.push([new BoxGeometry(1.8, 0.07, 0.025), T(0, 0.55 + k * 0.1, -0.24 - k * 0.025, -0.25, 0, 0)]);
  for (const sx of [-0.82, 0.82]) bparts.push([new BoxGeometry(0.05, 0.44, 0.05), T(sx, 0.22, 0.2)], [new BoxGeometry(0.05, 0.9, 0.05), T(sx, 0.45, -0.24, -0.15, 0, 0)], [new BoxGeometry(0.05, 0.04, 0.5), T(sx, 0.66, -0.02)], [new BoxGeometry(0.05, 0.22, 0.04), T(sx, 0.55, 0.2)], [new BoxGeometry(0.05, 0.04, 0.5), T(sx, 0.08, -0.02)]);
  const benchG = mergeParts(bparts), benchList = benchAt.map(([x, z, yaw]) => ({ x, z, yaw }));
  for (const [x, z, yaw] of benchAt) { const c = Math.cos(yaw), s = Math.sin(yaw), P = (u, v) => [x + u * c + v * s, z - u * s + v * c]; solids.push([P(-0.92, -0.32), P(0.92, -0.32), P(0.92, 0.28), P(-0.92, 0.28)]); }

  // ---------------- lawn polish: mown tone patches ----------------
  const patchG = new Bin(std({ color: 0x4f7a2c, roughness: 1, transparent: true, opacity: 0.11, depthWrite: false, ...POFF(-2) }), { cast: false });
  const patchT = new Bin(std({ color: 0xa89a58, roughness: 1, transparent: true, opacity: 0.09, depthWrite: false, ...POFF(-2) }), { cast: false });
  const rp = rng(41);
  for (let n = 0, k = 0; n < 36 && k < 2000; k++) {
    const x = BOX[0] + rp() * (BOX[1] - BOX[0]), z = BOX[2] + rp() * (BOX[3] - BOX[2]); if (!inPoly(x, z, data.park)) continue;
    const r = 3 + rp() * 9, sx = 0.6 + rp() * 0.8, a0 = rp() * 3.14, Bn = rp() < 0.7 ? patchG : patchT, N = 12; n++;
    for (let i = 0; i < N; i++) { const t0 = (i / N) * 6.2832, t1 = ((i + 1) / N) * 6.2832, P = (t) => [x + Math.cos(t + a0) * r * sx, 0.036, z + Math.sin(t + a0) * r]; upTri(Bn.buf, [x, 0.036, z], P(t1), P(t0), [0, 0], [1, 0], [0, 1]); }
  }

  // ---------------- trees: OSM nodes merged with measured canopy peaks (height/radius -> species + scale), shared tree system ----------------
  const TOP = { oak: 12.2, maple: 11.6, linden: 13.6, pear: 8.8, locust: 11.6, spruce: 13.9 };
  const peaks = measure.canopyPeaks.filter((p) => inBox(p.x, p.z));
  const osm = data.trees.filter(([x, z]) => inBox(x, z) && !nearRoad(x, z, 0.8)).map(([x, z]) => ({ x, z }));
  const used = new Set();
  for (const t of osm) { let best = -1, bd = 4.5; peaks.forEach((p, i) => { const d = Math.hypot(p.x - t.x, p.z - t.z); if (d < bd && !used.has(i)) { bd = d; best = i; } }); if (best >= 0) { used.add(best); t.h = peaks[best].h; t.r = peaks[best].r; } }
  peaks.forEach((p, i) => { if (!used.has(i) && !nearWalk(p.x, p.z, 0.8) && !nearRoad(p.x, p.z, 1) && !osm.some((t) => Math.hypot(t.x - p.x, t.z - p.z) < 5)) osm.push({ x: p.x, z: p.z, h: p.h, r: p.r }); });
  const hash = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };
  // team world: the trees by University Hall's east wall (x -86.1, z 219..229.6; two at about (-82.1, 228) and (-81.6, 220.4))
  // pushed their crowns through it into the Student Commons interior. Narrow their crowns (sx, the shared tree system's
  // horizontal scale; crown radius + cluster size per unit scale below) to stay 0.5 m clear; trunks and colliders unchanged.
  const CROWN_R = { oak: 7.3, maple: 6.3, linden: 5.05, pear: 3.7, locust: 6.45, spruce: 4.3 };
  // Same for the walk-in classroom 129 in University Hall's north-east corner (room box x -95.05..-86.55, z 203.15..212.55):
  // the north-lawn trees 1.5-4 m off the north face, about (-92.4, 201.1) and (-82.5, 202.6), reached into it.
  const C129 = [-95.05, 203.15, -86.55, 212.55];
  const uhClear = (x, z, sp, scale) => {
    const r = (CROWN_R[sp] || 7.3) * (scale ?? 1.25);
    let sx;
    const gap = x + 86.1 - 0.5;
    if (!(z < 219 - 4 || z > 229.6 + 4 || x < -86.1 || gap >= r * 1.2)) sx = Math.max(0.3, gap / r); // 1.2: the system's widest default sx
    const g129 = Math.hypot(Math.max(C129[0] - x, 0, x - C129[2]), Math.max(C129[1] - z, 0, z - C129[3])) - 0.5;
    if (g129 > 0 && g129 < r * 1.2) sx = Math.min(sx ?? 1.2, Math.max(0.15, Math.min(0.85, g129 / r))); // 0.85: the system's narrowest default sx
    return sx;
  };
  const treePts = osm.filter((t) => !nearWalk(t.x, t.z, 0.4) && Math.hypot(t.x - FOUNTAIN.x, t.z - FOUNTAIN.z) > FOUNTAIN.pool + 0.8 && Math.hypot(t.x - FLAG.x, t.z - FLAG.z) > 1.5 && Math.hypot(t.x - GRAVE.x, t.z - GRAVE.z) > GRAVE.loop + 0.6 && !inGate(t.x, t.z, 1)).map((t) => {
    // Hello Walk is lined by small upright Callery pears (m: tour photo + OSM/canopy pairs at x -42.4 and x 0.5): snap them symmetric at
    // +-6.1 m off the walk centre, ~6.9 m tall; sx asks the shared tree system for a narrow oval crown (ignored if unsupported)
    if (Math.abs(t.z - HW_Z) < 9 && t.x > -50 && t.x < 3) return { x: t.x, z: HW_Z + Math.sign(t.z - HW_Z) * 6.1, y: hAt(t.x, HW_Z + Math.sign(t.z - HW_Z) * 6.1), sp: 'pear', scale: 0.78, sx: 0.62 };
    const sp = t.r && t.r < 3.6 && t.h < 10.5 ? 'pear' : t.r > 7 ? 'oak' : hash(t.x, t.z) < 0.5 ? 'maple' : hash(t.z, t.x) < 0.6 ? 'linden' : 'oak';
    const scale = t.h ? Math.max(0.6, Math.min(1.5, t.h / TOP[sp])) : undefined;
    return { x: t.x, z: t.z, y: hAt(t.x, t.z), sp, scale, sx: uhClear(t.x, t.z, sp, scale) };
  });
  const trees = buildWalkTrees({ trees: treePts });
  for (const t of treePts) solids.push(box4(t.x, t.z, 0.3 * (t.scale || 1) + 0.15));

  // ---------------- far LOD (< 5k tris): lawn, walk/road ribbons, plazas, beds; flat colours ----------------
  const FM = { lawn: std({ color: 0x5f8a36, roughness: 1, ...POFF(-1) }), walk: std({ color: 0xc4bdae, roughness: 0.95, ...POFF(-3) }), road: std({ color: 0x55565a, roughness: 0.95, ...POFF(-2) }), bed: std({ color: 0x6e4a3c, roughness: 1, ...POFF(-4) }) };
  const F = {}; for (const k of Object.keys(FM)) F[k] = new Bin(FM[k], { cast: false });
  fillPoly(F.lawn.buf, data.park, 0.03, 0.1);
  for (const p of walks) ribbon(p.hw === 'cycleway' ? F.road.buf : F.walk.buf, p.points.filter((q, i, a) => i === 0 || i === a.length - 1 || i % 2 === 0), p.w, p.hw === 'cycleway' ? 0.05 : 0.07, 0.1);
  for (const p of roads) ribbon(F.road.buf, p.points, p.w + 0.6, 0.05, 0.1);
  arcBand(F.walk.buf, WP.x, WP.z, 0, WP.ring, -90 * D2R, 90 * D2R, 0.09, 0.1, 10); arcBand(F.walk.buf, EC.x, EC.z, 0, EC.r, 0, Math.PI * 2, 0.09, 0.1, 16);
  for (const [a0, a1] of wBeds) arcBand(F.bed.buf, WP.x, WP.z, WP.ring, WP.bed, a0, a1, 0.08, 0.1, 4); for (const [a0, a1] of eBeds) arcBand(F.bed.buf, EC.x, EC.z, EC.r, EC.bed, a0, a1, 0.08, 0.1, 4);

  // ---------------- assemble ----------------
  const near3 = new Group(), far3 = new Group(); near3.name = 'mm-near'; far3.name = 'mm-far';
  for (const b of [patchG, patchT, ...Object.values(B)]) { const m = b.mesh(); if (m) near3.add(m); }
  near3.add(instances(lampIron, M.iron, lampList), instances(lampGlass, glassM, lampList, { cast: false }), instances(benchG, M.iron, benchList));
  for (const m of plantMeshes(flowers.concat(foliage), cannas)) near3.add(m);
  if (grasses.length) near3.add(instances(new ConeGeometry(0.4, 1.1, 7, 1, true).translate(0, 0.55, 0), new MeshStandardMaterial({ roughness: 0.9, side: DoubleSide }), grasses, { cast: false, color: true }));
  if (junipers.length) near3.add(instances(new SphereGeometry(1, 8, 5), new MeshStandardMaterial({ roughness: 0.95 }), junipers, { cast: false, color: true }));
  for (const b of Object.values(F)) { const m = b.mesh(); if (m) far3.add(m); }
  if (TER) { drape(near3, hAt, { L: 2.5 }); drape(far3, hAt, { L: 12 }); }
  const group = new Group(); group.name = 'memorial-mall'; group.add(near3, far3, trees); far3.visible = false;
  const forceFar = typeof location !== 'undefined' && new URLSearchParams(location.search).get('far') === '1';
  const pump = new Mesh(new SphereGeometry(0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false })); pump.frustumCulled = false;
  pump.onBeforeRender = (r, s, camera) => { trees.update(camera); const d = Math.hypot(camera.position.x - C[0], camera.position.z - C[1]), f = forceFar || d > FAR + (far3.visible ? -15 : 0); far3.visible = f; near3.visible = !f; };
  group.add(pump);
  const tris = triCount(near3), trisFar = triCount(far3);
  return { id: 'memorial-mall', group, solids, noGrass, terrainAware: !!TER, view: { x: -58, z: HW_Z, yaw: Math.atan2(-(10 + 58), 0) }, stats: { tris, trisFar, drawsNear: near3.children.length, drawsFar: far3.children.length, trees: treePts.length, lamps: lampAt.length, benches: benchAt.length, gate: 1, grave: 1, flowers: flowers.length + foliage.length }, update() {} };
}
