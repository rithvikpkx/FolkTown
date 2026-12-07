// Stanley Coulter Hall (SC), 1917 Biology Building + 1994 three-storey north addition, centre (-26, 84). academic-core team (helper h1).
// Not in campus.json (no base massing). Footprint: ArcGIS "Stanley Coulter" (OBJECTID 15, purdue-historic-buildings.geojson),
// roof plan from the Esri ortho, elevations from photos (reference/alt/stanley-coulter):
//  - U of 1917 wings around a courtyard, closed on the north by the 1994 addition; dark red brick on a limestone base with two
//    limestone stripes, limestone sills and a limestone stringcourse under the upper windows;
//  - south front: centre of 5 bays between two end pavilions that step forward ~3 m; middle bay = limestone portal with two
//    columns in antis, inscription "STANLEY COULTER HALL", 7 steps; upper floor of the centre = 4-light groups between brick piers;
//  - low (~20 deg) brown-red clay-tile hip roofs with a deep (~1.5 m) dark-brown boxed eave, white cupola on the south roof;
//  - site: south lawn with the entrance walk, benches, lamps, bike racks, big spruce at the SW; east Interaction Garden plaza.
import { packPlain } from './lib/alt-academic-core-pack.js';
import { Group, Mesh, BoxGeometry, MeshBasicMaterial } from 'three';
import {
  Kit, pbr, flat, parallaxGlass, lodRoot, cv, ctex, hasDOM, shrubCluster, bayTexture, inPoly,
} from './lib/g3-southwest-kit.js';
import { buildWalkTrees } from '../env/trees.js';
import { coniferSolids, conifers, walkTreeSolids } from './lib/alt-academic-core-conifer.js';

import { trackPaving } from './lib/alt-academic-core-nograss.js';
import { stanleyCoulterInterior, SCI } from './lib/stanley-coulter-interior.js';
let PAVED = []; // this module's thin paving footprints (world), set in site(): loader `noGrass`
const ID = 'stanley-coulter', C = [-26, 84], FAR = 250;
const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const FP = [[-52.1, 71.9], [-54.4, 71.9], [-53.8, 111.6], [-40.0, 111.4], [-40.0, 108.7], [-11.9, 108.3], [-11.9, 110.9], [1.8, 110.7],
  [1.2, 70.8], [-1.1, 70.7], [-1.2, 57.3], [-52.3, 58.1]];

// ---- plan (world x/z, straightened from the ArcGIS ring) ----
const WX0 = -54.4, WX1 = -40.0;   // west wing (1917)
const EX0 = -11.9, EX1 = 1.5;     // east wing (1917)
const SZ = 108.5;                 // south face of the centre
const WPZ = 111.6, EPZ = 110.9;   // south faces of the west / east pavilions
const BZ = 86.0;                  // courtyard side of the south block
const NX0 = -52.3, NX1 = -1.2, NZ0 = 57.3, NZ1 = 71.9, NZ1E = 70.8; // 1994 north addition
const PC = -25.95;                // portal axis (middle of the 5 centre bays)
// ---- heights ----
const E = 10.3, FH = 0.45, OH = 1.5, SL = 0.36; // eave, fascia, overhang, roof slope (rise/run)
const BASE = 1.85;                // limestone base top
const BW = [0.35, 1.55], F1 = [3.0, 5.4], F2 = [6.6, 9.25];
const COURSES = [[BASE, 2.0, 0.06], [2.35, 2.47, 0.03], [2.72, 2.84, 0.03], [6.22, 6.4, 0.05], [9.45, 9.57, 0.04], [9.86, 10.0, 0.05]];
const CUP = [-27.8, 90.6];        // cupola (behind the south ridge, ortho + photo w01)

function signTex() {
  if (!hasDOM) return null;
  const c = cv(1024, 128), g = c.getContext('2d');
  g.fillStyle = '#e6dcc6'; g.fillRect(0, 0, 1024, 128);
  for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(120,105,80,${0.04 + (i % 5) * 0.01})`; g.fillRect((i * 389) % 1024, (i * 131) % 128, 2, 2); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 74px "Times New Roman", Georgia, serif';
  const t = 'STANLEY  COULTER  HALL';
  g.fillStyle = '#fbf6ea'; g.fillText(t, 513, 68); // lit lower lip of the incised letters
  g.fillStyle = '#6d6250'; g.fillText(t, 512, 66);
  return ctex(c);
}
function pavingTex() {
  if (!hasDOM) return null;
  const c = cv(256, 256), g = c.getContext('2d');
  g.fillStyle = '#cfc9bd'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1200; i++) { g.fillStyle = `rgba(${95 + (i % 40)},${92 + (i % 30)},${84 + (i % 20)},0.07)`; g.fillRect((i * 97) % 256, (i * 57) % 256, 2, 2); }
  g.strokeStyle = '#a7a194'; g.lineWidth = 2;
  for (let p = 0; p <= 256; p += 128) { g.beginPath(); g.moveTo(p, 0); g.lineTo(p, 256); g.stroke(); g.beginPath(); g.moveTo(0, p); g.lineTo(256, p); g.stroke(); }
  return ctex(c);
}
function mulchTex() {
  if (!hasDOM) return null;
  const c = cv(256, 256), g = c.getContext('2d');
  g.fillStyle = '#4a3324'; g.fillRect(0, 0, 256, 256);
  let s = 5; const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 2200; i++) {
    g.fillStyle = ['#5d4130', '#3a271b', '#6a4a35', '#2e1f16'][(r() * 4) | 0];
    g.save(); g.translate(r() * 256, r() * 256); g.rotate(r() * 6.28); g.fillRect(-3 - r() * 4, -0.8, 6 + r() * 8, 1.6); g.restore();
  }
  return ctex(c);
}

const rep = (m, sx, sy = sx) => { for (const k of ['map', 'normalMap', 'roughnessMap']) if (m[k]) m[k].repeat.set(sx, sy); return m; };
function mats() {
  // shared academic-core red brick (Poly Haven), darkened to SC's deep red-brown with dark mortar (photos w01/w03)
  const brick = rep(pbr('hifi/academic-core/brick', { color: 0xa8847c, ns: 0.9 }), 1 / 1.4);
  const Std = brick.constructor;
  return {
    brick,
    stone: pbr('hifi/stanley-coulter/stone', { color: 0xf0e6d0, ns: 0.4 }),
    tile: pbr('hifi/stanley-coulter/tile', { color: 0xb88272, ns: 0.85 }),
    eave: flat(0x2c2019, { roughness: 0.75 }),
    fascia: flat(0x33251c, { roughness: 0.6 }),
    roofG: flat(0x8d8c86, { roughness: 0.9 }),
    white: flat(0xf0eee6, { roughness: 0.6 }),
    capRed: flat(0x7c3a2c, { roughness: 0.7 }),
    glass: parallaxGlass({ color: 0x3c4b5a, room: [3.0, 3.6, 5.5], lit: 0.25, blinds: 0.5, fresnel: 1.3, seed: 31, name: 'sc_glass' }),
    gglass: parallaxGlass({ color: 0x2f3a44, room: [3.0, 3.4, 6.0], lit: 0.6, strength: 1.1, blinds: 0.05, fresnel: 1.25, seed: 32, name: 'sc_door' }),
    sky: flat(0x9fb3c0, { roughness: 0.2, metalness: 0.5 }),
    frame: flat(0x26282b, { roughness: 0.45, metalness: 0.4 }),
    iron: flat(0x1b1c1e, { roughness: 0.5, metalness: 0.6 }),
    spout: flat(0x3d2f26, { roughness: 0.55, metalness: 0.3 }),
    light: flat(0xfff5dc, { extra: { emissive: 0xffecc4, emissiveIntensity: 1.6 } }),
    conc: flat(0xc4beb2, { roughness: 0.9 }),
    planter: flat(0xd3c7ae, { roughness: 0.85 }),
    paving: hasDOM ? new Std({ map: pavingTex(), roughness: 0.92, side: 2 }) : flat(0xcfc9bd, { roughness: 0.95 }),
    mulch: hasDOM ? new Std({ map: mulchTex(), roughness: 1, side: 2, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }) : flat(0x4a3324),
    shrub: flat(0x34502a, { roughness: 0.96 }),
    shrub2: flat(0x2a4424, { roughness: 0.96 }),
    flowers: flat(0x7a7186, { roughness: 0.92 }),
    sign: hasDOM ? new Std({ map: signTex(), roughness: 0.8, side: 2 }) : flat(0xe6dcc6),
    farB: hasDOM ? new Std({ map: bayTexture({ wall: '#7a4136', win: '#28313a', frame: '#2a2c2e', wx: [0.2, 0.8], wy: [0.3, 0.85], band: { color: '#d9cfb8', y0: 0.0, y1: 0.08 } }), roughness: 0.9, side: 2 }) : flat(0x7a4136),
    farS: hasDOM ? new Std({ map: bayTexture({ wall: '#d9cfb8', win: '#28313a', frame: '#2a2c2e', wx: [0.2, 0.8], wy: [0.2, 0.8] }), roughness: 0.9, side: 2 }) : flat(0xd9cfb8),
  };
}

// ---------------------------------------------------------------------------------------------------------------------------------
// helpers (same family as beering.js)
const op = (uc, w, v0, v1, o = {}) => ({
  u0: uc - w / 2, u1: uc + w / 2, v0, v1, depth: o.d ?? 0.22, glass: o.glass === null ? null : (o.glass ?? 'glass'), frame: o.frame ?? 'frame', fw: o.fw ?? 0.06,
  mull: o.mull, tran: o.tran, recessMat: o.rm ?? 'stone', noSillFace: o.noSill,
  sill: o.sill === false ? undefined : (o.sill ?? { mat: 'stone', h: 0.14, out: 0.07, ext: 0.08 }), head: o.head,
});
function proud(K, W, mat, u0, u1, v0, v1, out, s = 1) {
  const A = W.P(u0, 0, 0), B = W.P(u1, 0, 0);
  K.obox(mat, [A[0], A[2]], [B[0], B[2]], out, v0, v1, { off: out / 2, s });
}
function wallC(K, a, b, o, courses = []) {
  const W = K.wall(a, b, o); if (!W) return W;
  for (const [c0, c1, out, mat = 'stone'] of courses) {
    if (c1 <= (o.y0 ?? 0) + 1e-3 || c0 >= o.y1 - 1e-3) continue;
    const y0 = Math.max(c0, o.y0 ?? 0), y1 = Math.min(c1, o.y1);
    const cuts = (o.ops || []).filter((p) => p.v0 < y1 - 1e-3 && p.v1 > y0 + 1e-3).map((p) => [p.u0 - 0.02, p.u1 + 0.02]).sort((p, q) => p[0] - q[0]);
    let u = -(o.ext0 ?? out); const uEnd = W.L + (o.ext1 ?? out);
    for (const [k0, k1] of cuts) { if (k0 > u + 1e-3) proud(K, W, mat, u, Math.min(k0, uEnd), y0, y1, out, 0.5); u = Math.max(u, k1); }
    if (u < uEnd - 1e-3) proud(K, W, mat, u, uEnd, y0, y1, out, 0.5);
  }
  return W;
}
const pair = (u, v, o = {}) => op(u, o.w ?? 2.0, v[0], v[1], { mull: [0.5], tran: [0.52], ...o });
const quad4 = (u, v, o = {}) => op(u, o.w ?? 3.3, v[0], v[1], { mull: [0.25, 0.5, 0.75], tran: [0.55], ...o });
const base = (u, o = {}) => op(u, o.w ?? 2.0, BW[0], BW[1], { mull: [0.5], d: 0.28, sill: false, ...o });

// one facade: limestone base wall (basement windows) + brick wall (F1/F2 windows) + courses + corner returns of the courses
function facade(K, a, b, normal, { up = [], low = [], ext = 0.06, top = E } = {}) {
  wallC(K, a, b, { y0: 0, y1: BASE, ops: low, mat: 'stone', su: 0.5, sv: 0.5, normal, ext0: ext, ext1: ext }, [[0, 0.3, 0.05]]);
  return wallC(K, a, b, { y0: BASE, y1: top, ops: up, mat: 'brick', su: 1, sv: 0.926, normal, ext0: ext, ext1: ext }, COURSES);
}
// regular bays: `n` bays across length L, each paired windows on F1/F2 and a basement window (opts.skip(i) to leave a bay)
function bays(L, n, o = {}) {
  const up = [], low = [], step = L / n;
  for (let i = 0; i < n; i++) {
    if (o.skip?.(i)) continue;
    const u = step * (i + 0.5);
    up.push(pair(u, F1, o.w1 ? { w: o.w1 } : {})); up.push(pair(u, F2, o.w2 ? { w: o.w2 } : {}));
    if (o.basement !== false) low.push(base(u, o.w1 ? { w: o.w1 } : {}));
  }
  return { up, low, step };
}
function spout(K, x, z) { K.cyl('spout', x, z, 0.075, 0, E - FH, 6, { caps: false }); K.box('spout', x - 0.1, 0, z - 0.1, x + 0.1, 0.25, z + 0.1); }

// ---------------------------------------------------------------------------------------------------------------------------------
function walls(K) {
  // ---- west face of the 1917 west wing, 12 bays (photo w02) ----
  { const { up, low } = bays(WPZ - NZ1, 12); facade(K, [WX0, NZ1], [WX0, WPZ], [-1, 0], { up, low }); }
  // ---- west face of the 1994 addition (set back 2.1 m) + return ----
  { const { up, low } = bays(NZ1 - NZ0, 4); facade(K, [NX0, NZ0], [NX0, NZ1], [-1, 0], { up, low }); }
  facade(K, [WX0, NZ1], [NX0, NZ1], [0, -1]);
  // ---- west pavilion: south face (3 bays) + east return to the centre ----
  { const { up, low } = bays(WX1 - WX0, 3); facade(K, [WX0, WPZ], [WX1, WPZ], [0, 1], { up, low }); }
  facade(K, [WX1, SZ], [WX1, WPZ], [1, 0]);
  // ---- east pavilion: south face (3 bays) + west return ----
  { const { up, low } = bays(EX1 - EX0, 3); facade(K, [EX0, EPZ], [EX1, EPZ], [0, 1], { up, low }); }
  facade(K, [EX0, SZ], [EX0, EPZ], [-1, 0]);
  // ---- south centre: 5 bays of 5.62 m; middle = portal; upper floor 4-light groups between brick piers ----
  {
    const L = EX0 - WX1, st = L / 5, up = [], low = [];
    for (let i = 0; i < 5; i++) {
      const u = st * (i + 0.5);
      up.push(quad4(u, F2));
      if (i === 2) { // doorway behind the portal: open both the base and the brick so the recessed door glass shows
        low.push({ u0: u - 1.0, u1: u + 1.0, v0: 7 * 0.17, v1: BASE, depth: 0.4, glass: null, frame: null });
        up.push({ u0: u - 1.0, u1: u + 1.0, v0: BASE, v1: 4.5, depth: 0.4, glass: null, frame: null });
        continue;
      }
      up.push(pair(u, F1, { w: 2.1 })); low.push(base(u, { w: 2.1 }));
    }
    const W = facade(K, [WX1, SZ], [EX0, SZ], [0, 1], { up, low });
    for (let i = 0; i <= 5; i++) { const u = st * i; const w = i === 0 || i === 5 ? 0.35 : 0.55; proud(K, W, 'brick', Math.max(0, u - w / 2), Math.min(L, u + w / 2), 6.4, 9.45, 0.1); }
  }
  // ---- east face of the east wing (1917), 12 bays, east entrance in bay 6 (Interaction Garden) ----
  {
    const L = EPZ - NZ1E, { up, low, step } = bays(L, 12, { skip: (i) => i === 6 });
    const ue = step * 6.5; // measured from the south end (a = south)
    up.push(pair(ue, F2));
    up.push(op(ue, 1.9, 0.0, 2.9, { glass: 'gglass', mull: [0.5], tran: [0.78], d: 0.35, sill: false, noSill: true }));
    up.push(op(ue, 1.9, 3.6, 5.4, { mull: [0.5], tran: [0.5] }));
    // door crosses the base wall: build that bay's base around it
    const lowE = low.filter((p) => Math.abs((p.u0 + p.u1) / 2 - ue) > 1);
    lowE.push({ u0: ue - 0.95, u1: ue + 0.95, v0: 0, v1: BASE, depth: 0.35, glass: null, frame: null });
    const W = facade(K, [EX1, EPZ], [EX1, NZ1E], [1, 0], { up, low: lowE });
    proud(K, W, 'stone', ue - 1.55, ue - 0.95, 0, 3.4, 0.16); proud(K, W, 'stone', ue + 0.95, ue + 1.55, 0, 3.4, 0.16);
    proud(K, W, 'stone', ue - 1.55, ue + 1.55, 2.9, 3.4, 0.16); proud(K, W, 'stone', ue - 1.7, ue + 1.7, 3.4, 3.55, 0.22);
  }
  // ---- east face of the addition + return ----
  { const { up, low } = bays(NZ1E - NZ0, 4); facade(K, [NX1, NZ1E], [NX1, NZ0], [1, 0], { up, low }); }
  facade(K, [EX1, NZ1E], [NX1, NZ1E], [0, -1]);
  // ---- north face of the 1994 addition: 14 bays, glazed entrance in the middle with a flat canopy ----
  {
    const L = NX1 - NX0, { up, low, step } = bays(L, 14, { skip: (i) => i === 6 || i === 7 });
    const um = step * 7;
    up.push(op(um, 3.6, 0.0, 3.1, { glass: 'gglass', mull: [0.25, 0.5, 0.75], tran: [0.8], d: 0.35, sill: false, noSill: true }));
    up.push(op(um, 3.6, 3.6, 9.25, { glass: 'gglass', mull: [0.25, 0.5, 0.75], tran: [0.33, 0.66], d: 0.25, sill: false }));
    const lowN = [...low, { u0: um - 1.8, u1: um + 1.8, v0: 0, v1: BASE, depth: 0.35, glass: null, frame: null }];
    const W = facade(K, [NX1, NZ0], [NX0, NZ0], [0, -1], { up, low: lowN });
    const A = W.P(um - 2.6, 0, 0), B = W.P(um + 2.6, 0, 2.2);
    K.box('frame', Math.min(A[0], B[0]), 3.15, Math.min(A[2], B[2]), Math.max(A[0], B[0]), 3.4, Math.max(A[2], B[2]));
    proud(K, W, 'stone', um - 2.3, um - 1.8, 0, 9.45, 0.18); proud(K, W, 'stone', um + 1.8, um + 2.3, 0, 9.45, 0.18);
  }
  // ---- courtyard faces (simpler: paired windows, no basement row) ----
  { const { up } = bays(BZ - NZ1, 4, { basement: false }); facade(K, [WX1, NZ1], [WX1, BZ], [1, 0], { up }); }
  { const { up } = bays(BZ - NZ1E, 4, { basement: false }); facade(K, [EX0, BZ], [EX0, NZ1E], [-1, 0], { up }); }
  { const { up } = bays(EX0 - WX1, 8, { basement: false }); facade(K, [EX0, BZ], [WX1, BZ], [0, -1], { up }); }
  { const { up } = bays(EX0 - WX1, 8, { basement: false }); facade(K, [WX1, NZ1], [EX0, NZ1E], [0, 1], { up }); }
  // downspouts at the pavilion and wing corners
  for (const [x, z] of [[WX0 - 0.12, WPZ - 0.4], [WX1 + 0.12, WPZ + 0.12], [WX1 + 0.12, SZ + 0.12], [EX0 - 0.12, SZ + 0.12], [EX0 - 0.12, EPZ + 0.12],
    [EX1 + 0.12, EPZ - 0.4], [EX1 + 0.12, NZ1E + 0.4], [WX0 - 0.12, NZ1 + 0.4], [NX0 - 0.12, NZ0 + 0.4], [NX1 + 0.12, NZ0 + 0.4]]) spout(K, x, z);
}

// limestone portal with two columns in antis, inscription, 7 steps with railings (photo w03)
function portal(K) {
  const z = SZ, d = 0.38, x0 = PC - 2.15, x1 = PC + 2.15, top = 5.95, STEP_H = 0.17, STEP_T = 0.32, N = 7, Y = N * STEP_H;
  K.box('stone', x0, 0, z, x1, top, z + d, { skip: ['pz', 'nz', 'bottom'], s: 0.5 });
  K.wall([x0, z + d], [x1, z + d], { y0: 0, y1: top, mat: 'stone', su: 0.5, sv: 0.5, normal: [0, 1],
    ops: [op(2.15, 1.9, Y, 4.45, { glass: null, d: 0.75, tran: [0.709], sill: false, noSill: true })] }); // open: the lobby's glass doors stand behind (interior)
  K.box('stone', PC - 0.95, Y - 0.06, SZ - 0.39, PC + 0.95, Y, z + d); // threshold slab through the recess
  // round-arched door head (photo w03): stone spandrels outside a semicircle springing at 3.5, just in front of the door glass
  {
    const B = K.b('stone'), zf = z + d - 0.7, R = 0.95, yS = 3.5, N = 10;
    const tri = (a, b, c) => { const n = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (n < 0) [b, c] = [c, b]; B.q([a[0], a[1], zf], [b[0], b[1], zf], [c[0], c[1], zf], [c[0], c[1], zf], 1, 1); };
    for (const sx of [-1, 1]) {
      const corner = [PC + sx * R, 4.45];
      for (let i = 0; i < N; i++) {
        const t0 = (i / N) * Math.PI / 2, t1 = ((i + 1) / N) * Math.PI / 2;
        tri(corner, [PC + sx * R * Math.cos(t0), yS + R * Math.sin(t0)], [PC + sx * R * Math.cos(t1), yS + R * Math.sin(t1)]);
      }
    }
    // arch soffit band between the spandrels and the reveal face
    for (let i = 0; i < 2 * N; i++) {
      const t0 = (i / (2 * N)) * Math.PI, t1 = ((i + 1) / (2 * N)) * Math.PI;
      const a = [PC + R * Math.cos(t0), yS + R * Math.sin(t0)], b = [PC + R * Math.cos(t1), yS + R * Math.sin(t1)];
      B.q([a[0], a[1], zf], [a[0], a[1], z + d - 0.05], [b[0], b[1], z + d - 0.05], [b[0], b[1], zf], 1, 1);
    }
  }
  // recessed inner frame + arch-like transom bar
  K.box('stone', PC - 1.25, Y, z + d, PC - 0.95, 4.75, z + d + 0.05); K.box('stone', PC + 0.95, Y, z + d, PC + 1.25, 4.75, z + d + 0.05);
  K.box('stone', PC - 1.25, 4.45, z + d, PC + 1.25, 4.75, z + d + 0.05);
  // columns in antis
  for (const s of [-1, 1]) {
    const cx = PC + s * 1.6, cz = z + d + 0.22;
    K.box('stone', cx - 0.33, Y, cz - 0.3, cx + 0.33, Y + 0.3, cz + 0.33);
    K.cyl('stone', cx, cz, 0.25, Y + 0.3, 4.5, 12, { caps: false, r1: 0.215 });
    K.cyl('stone', cx, cz, 0.3, 4.5, 4.62, 12, { r1: 0.33 });
    K.box('stone', cx - 0.35, 4.62, cz - 0.33, cx + 0.35, 4.76, cz + 0.35);
  }
  // entablature with the inscription, cornice above
  K.box('stone', x0 - 0.05, 4.76, z + d, x1 + 0.05, 5.65, z + d + 0.62, { s: 0.5 });
  K.box('sign', PC - 1.95, 4.92, z + d + 0.625, PC + 1.95, 5.38, z + d + 0.63);
  K.box('stone', x0 - 0.2, 5.65, z, x1 + 0.2, 5.82, z + d + 0.78, { s: 0.5 });
  K.box('stone', x0 + 0.2, 5.82, z, x1 - 0.2, top, z + d + 0.1, { skip: ['bottom'], s: 0.5 });
  // steps + cheek walls + railings
  K.steps('stone', [PC, z + d + N * STEP_T], [0, -1], 4.0, N, STEP_H, STEP_T);
  for (const s of [-1, 1]) K.box('stone', PC + s * 2.15 - 0.2, 0, z + d, PC + s * 2.15 + 0.2, Y + 0.12, z + d + N * STEP_T + 0.1, { s: 0.5 });
  const rail = (x) => {
    const zA = z + d + 0.2, zB = z + d + N * STEP_T - 0.1, yA = Y + 0.9, yB = 0.9 + STEP_H;
    K.box('iron', x - 0.025, Y, zA - 0.025, x + 0.025, yA, zA + 0.025); K.box('iron', x - 0.025, 0, zB - 0.025, x + 0.025, yB, zB + 0.025);
    K.box('iron', x - 0.025, 0, zB + 0.35, x + 0.025, 0.9, zB + 0.4);
    const B = K.b('iron'), w = 0.025;
    B.q([x - w, yA, zA], [x - w, yB, zB], [x + w, yB, zB], [x + w, yA, zA], 1, 1);
    B.q([x + w, yA - 0.05, zA], [x + w, yB - 0.05, zB], [x - w, yB - 0.05, zB], [x - w, yA - 0.05, zA], 1, 1);
    B.q([x - w, yA - 0.05, zA], [x - w, yB - 0.05, zB], [x - w, yB, zB], [x - w, yA, zA], 1, 1);
    B.q([x + w, yA, zA], [x + w, yB, zB], [x + w, yB - 0.05, zB], [x + w, yA - 0.05, zA], 1, 1);
    K.box('iron', x - w, yB - 0.05, zB, x + w, yB, zB + 0.4); K.box('iron', x - w, 0.85, zB + 0.35, x + w, 0.9, zB + 0.4);
  };
  rail(PC - 1.85); rail(PC + 1.85); rail(PC - 0.55); rail(PC + 0.55);
  // wall lanterns either side of the portal
  for (const s of [-1, 1]) { const x = PC + s * 2.75; K.box('iron', x - 0.14, 3.2, z, x + 0.14, 3.75, z + 0.24); K.box('light', x - 0.11, 3.27, z + 0.24, x + 0.11, 3.68, z + 0.25); }
}

// paired-bay eave brackets under the deep soffit (photo w02): a short wall block and a long tapered-looking arm, at the bay lines
function brackets(K, a, b, n, nb) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], yS = E - FH;
  const bx = (p, w, d, y0, y1) => {
    const A = [p[0] - t[0] * w, p[1] - t[1] * w], B = [p[0] + t[0] * w + n[0] * d, p[1] + t[1] * w + n[1] * d];
    K.box('eave', Math.min(A[0], B[0]), y0, Math.min(A[1], B[1]), Math.max(A[0], B[0]), y1, Math.max(A[1], B[1]), { skip: ['top'] });
  };
  for (let i = 0; i <= nb; i++) {
    const u = i === 0 ? 0.45 : i === nb ? L - 0.45 : (L * i) / nb, p = [a[0] + t[0] * u, a[1] + t[1] * u];
    bx(p, 0.13, 0.32, yS - 0.75, yS); bx(p, 0.11, 0.85, yS - 0.32, yS); bx(p, 0.1, 1.3, yS - 0.14, yS);
  }
}
function roofs(K) {
  brackets(K, [WX0, NZ1], [WX0, WPZ], [-1, 0], 12); brackets(K, [WX0, WPZ], [WX1, WPZ], [0, 1], 3); brackets(K, [WX1, SZ], [EX0, SZ], [0, 1], 5);
  brackets(K, [EX0, EPZ], [EX1, EPZ], [0, 1], 3); brackets(K, [EX1, EPZ], [EX1, NZ1E], [1, 0], 12);
  const o = { oh: OH, fascia: 'fascia', fh: FH, soffit: 'eave', s: 1 / 2.4 };
  K.hipRect('tile', WX0, BZ, EX1, SZ, E, SL, o);                                // south block (ridge along x, ~z 97)
  K.hipRect('tile', WX0, SZ - 11, WX1, WPZ, E, SL, o);                          // west pavilion cross hip
  K.hipRect('tile', EX0, SZ - 11, EX1, EPZ, E, SL, o);                          // east pavilion cross hip
  K.hipRect('tile', WX0, NZ1, WX1, BZ + 8, E, SL, o);                           // west wing (ridge along z)
  K.hipRect('tile', EX0, NZ1E, EX1, BZ + 8, E, SL, o);                          // east wing
  // 1994 addition: low hip around a flat membrane deck
  const n = K.hipRect('tile', NX0, NZ0, NX1, NZ1, E, SL, { ...o, ridgeMax: E + 1.6 });
  const run = 1.6 / SL;
  K.cap('roofG', rect(NX0 - OH + run, NZ0 - OH + run, NX1 + OH - run, NZ1 + OH - run), n.Y + 0.02, 0.5);
  for (const x of [-44, -33, -20, -9]) K.box('roofG', x - 1.2, n.Y, 63.0, x + 1.2, n.Y + 1.1, 66.0, { skip: ['bottom'] });
  // flat deck with skylights on the north slope of the south block (ortho: x -35.5..-16.5, z 84.6..93.5)
  K.prism('roofG', rect(-35.5, BZ - 1.4, -16.5, 93.5), E - 0.05, 12.0, { s: 0.5 });
  for (const x of [-31.5, -26.0, -20.5]) { K.box('frame', x - 1.5, 12.0, 87.0, x + 1.5, 12.35, 92.0, { skip: ['bottom'] }); K.box('sky', x - 1.35, 12.35, 87.15, x + 1.35, 12.75, 91.85, { skip: ['bottom'] }); }
  // cupola: square white base, octagonal lantern with arched openings, dark red pyramid cap with a finial
  {
    const [cx, cz] = CUP, yb = E + (cz - (BZ - OH)) * SL - 0.3;
    K.box('white', cx - 1.35, yb, cz - 1.35, cx + 1.35, yb + 1.9, cz + 1.35, { skip: ['bottom'] });
    K.box('white', cx - 1.5, yb + 1.9, cz - 1.5, cx + 1.5, yb + 2.1, cz + 1.5);
    const y0 = yb + 2.1, y1 = y0 + 2.0;
    K.cyl('white', cx, cz, 1.15, y0, y0 + 0.25, 8, { caps: false });
    K.cyl('frame', cx, cz, 0.95, y0 + 0.25, y1 - 0.25, 8, { caps: false });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; const px = cx + Math.cos(a) * 1.1, pz = cz + Math.sin(a) * 1.1; K.box('white', px - 0.12, y0 + 0.25, pz - 0.12, px + 0.12, y1 - 0.25, pz + 0.12); }
    K.cyl('white', cx, cz, 1.15, y1 - 0.25, y1, 8, { caps: false });
    K.cyl('white', cx, cz, 1.4, y1, y1 + 0.18, 8);
    K.cyl('capRed', cx, cz, 1.35, y1 + 0.18, y1 + 2.4, 8, { r1: 0.12 });
    K.cyl('white', cx, cz, 0.13, y1 + 2.4, y1 + 2.6, 6);
    K.cyl('iron', cx, cz, 0.04, y1 + 2.6, y1 + 3.3, 6);
  }
}

// ---------------------------------------------------------------------------------------------------------------------------------
// site
function lamp(K, x, z) {
  K.cyl('iron', x, z, 0.21, 0, 0.62, 8, { r1: 0.17 });
  K.cyl('iron', x, z, 0.075, 0.62, 3.7, 8, { caps: false, r1: 0.06 });
  K.cyl('iron', x, z, 0.12, 3.7, 3.86, 8, { r1: 0.2 });
  K.cyl('light', x, z, 0.19, 3.86, 4.44, 8, { caps: false, r1: 0.23 });
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4; K.box('iron', x + Math.cos(a) * 0.2 - 0.015, 3.86, z + Math.sin(a) * 0.2 - 0.015, x + Math.cos(a) * 0.2 + 0.015, 4.44, z + Math.sin(a) * 0.2 + 0.015); }
  K.cyl('iron', x, z, 0.28, 4.44, 4.66, 8, { r1: 0.06 });
  K.cyl('iron', x, z, 0.03, 4.66, 4.8, 6);
}
// black steel bench, 1.8 m long; axis 'x' (seat faces +z if f>0) or 'z' (faces +x if f>0)
function bench(K, x, z, axis = 'x', f = 1) {
  const L = 0.9;
  if (axis === 'x') {
    for (const lx of [x - L + 0.08, x + L - 0.14]) K.box('iron', lx, 0, z - 0.25, lx + 0.06, 0.44, z + 0.25);
    for (let i = 0; i < 4; i++) { const zz = z - 0.24 + i * 0.12; K.box('iron', x - L, 0.44, zz, x + L, 0.47, zz + 0.08, { skip: ['bottom'] }); }
    const zb = z - f * 0.24; for (let i = 0; i < 3; i++) K.box('iron', x - L, 0.56 + i * 0.1, zb - 0.02, x + L, 0.63 + i * 0.1, zb + 0.02);
  } else {
    for (const lz of [z - L + 0.08, z + L - 0.14]) K.box('iron', x - 0.25, 0, lz, x + 0.25, 0.44, lz + 0.06);
    for (let i = 0; i < 4; i++) { const xx = x - 0.24 + i * 0.12; K.box('iron', xx, 0.44, z - L, xx + 0.08, 0.47, z + L, { skip: ['bottom'] }); }
    const xb = x - f * 0.24; for (let i = 0; i < 3; i++) K.box('iron', xb - 0.02, 0.56 + i * 0.1, z - L, xb + 0.02, 0.63 + i * 0.1, z + L);
  }
}
function bikeRacks(K, x0, z, n, dz = 0.8, pitch = 0.9) {
  for (let i = 0; i < n; i++) {
    const x = x0 + i * pitch;
    for (const s of [-1, 1]) K.box('iron', x - 0.025, 0, z + (s * dz) / 2 - 0.025, x + 0.025, 0.86, z + (s * dz) / 2 + 0.025);
    K.box('iron', x - 0.025, 0.86, z - dz / 2 - 0.025, x + 0.025, 0.91, z + dz / 2 + 0.025);
  }
}
function bed(K, ring, step, mats = ['shrub', 'shrub2'], seed = 1, r = 0.6, h = 0.7) {
  K.cap('mulch', ring, 0.04, 0.5);
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const [x, z] of ring) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  let k = 0;
  for (let z = z0 + step / 2; z < z1; z += step) for (let x = x0 + step / 2; x < x1; x += step) {
    if (!inPoly(x, z, ring)) continue;
    shrubCluster(K, mats[k++ % mats.length], x, z, 0.04, r, h, seed + x * 3.1 + z);
  }
}
function site(K) {
  PAVED = trackPaving(K, ['paving']); // grass tufts stay off the paving
  const pave = (ring, y = 0.035) => K.cap('paving', ring, y, 1 / 3);
  // south: entrance walk on the portal axis, bench pads, foundation beds
  pave(rect(PC - 3.4, SZ + 0.38 + 7 * 0.32, PC + 3.4, 120.4), 0.04);
  pave(rect(PC - 2.3, SZ + 0.38, PC + 2.3, SZ + 0.38 + 7 * 0.32), 0.03);
  pave(rect(-38.6, 113.0, -29.4, 115.6), 0.038);
  pave(rect(-22.5, 111.0, -14.2, 115.6), 0.038);
  bed(K, rect(-39.6, SZ + 0.2, -29.6, 112.2), 1.5, ['shrub', 'shrub2'], 3, 0.65, 0.8);
  bed(K, rect(-22.3, SZ + 0.2, -12.4, 110.8), 1.6, ['shrub2', 'shrub'], 7, 0.6, 0.75);
  bed(K, rect(WX0 + 0.3, WPZ + 0.2, WX1 - 0.3, WPZ + 1.6), 1.7, ['shrub', 'shrub2'], 11, 0.6, 0.7);
  bed(K, rect(EX0 + 0.3, EPZ + 0.2, EX1 - 0.3, EPZ + 1.6), 1.7, ['shrub2', 'shrub'], 13, 0.6, 0.7);
  K.cap('mulch', [[-48.5, 114.5], [-41.0, 114.5], [-40.5, 119.8], [-49.0, 119.8]], 0.04, 0.5); // spruce + lamp bed
  for (const x of [-37.4, -33.4]) bench(K, x, 114.6, 'x', -1);
  bench(K, -16.2, 114.6, 'x', -1);
  bikeRacks(K, -21.8, 112.2, 5);
  // west: lawn strip with shrubs along the 1917 wing
  for (let z = NZ1 + 3.0, i = 0; z < WPZ - 1; z += 3.31 * 2, i++) shrubCluster(K, i % 2 ? 'shrub' : 'shrub2', WX0 - 1.2, z, 0.02, 0.8, 0.9, z * 1.3);
  shrubCluster(K, 'shrub2', WX0 - 1.4, WPZ - 1.5, 0.02, 1.0, 1.4, 5.5);
  // east: walk along the east wing + foundation bed, Interaction Garden plaza (x 1.5..15.5, z 48..76)
  pave(rect(2.6, 76.0, 5.0, 120.4), 0.035);
  bed(K, rect(EX1 + 0.05, NZ1E + 5.5, 2.6, EPZ - 0.5), 1.8, ['shrub', 'shrub2'], 17, 0.5, 0.65);
  pave(rect(EX1, 48.0, 15.5, 76.0), 0.036);
  // seat walls: brick with limestone cap and limestone piers (photo w09)
  const seat = (x0, z0, x1, z1) => { K.box('brick', x0, 0, z0, x1, 0.42, z1, { skip: ['bottom'] }); K.box('stone', x0 - 0.05, 0.42, z0 - 0.05, x1 + 0.05, 0.52, z1 + 0.05, { s: 0.5 }); };
  const pier = (x, z) => { K.box('stone', x - 0.3, 0, z - 0.3, x + 0.3, 0.95, z + 0.3, { s: 0.5 }); K.box('stone', x - 0.36, 0.95, z - 0.36, x + 0.36, 1.08, z + 0.36, { s: 0.5 }); };
  seat(14.6, 50.0, 15.1, 60.0); seat(14.6, 64.0, 15.1, 74.0); seat(9.0, 74.6, 14.6, 75.1);
  for (const [x, z] of [[14.85, 50.0], [14.85, 60.0], [14.85, 64.0], [14.85, 74.0], [9.0, 74.85]]) pier(x, z);
  bed(K, rect(15.15, 50.0, 17.0, 74.0), 1.6, ['shrub', 'shrub2'], 19, 0.55, 0.6);
  // square flower beds and round planters on the plaza (w08, w10)
  for (const [x, z] of [[8.5, 56.0], [8.5, 68.0]]) {
    K.cap('mulch', rect(x - 1.8, z - 1.4, x + 1.8, z + 1.4), 0.05, 0.5);
    for (let i = 0; i < 6; i++) shrubCluster(K, i % 2 ? 'flowers' : 'shrub', x - 1.2 + (i % 3) * 1.2, z - 0.6 + Math.floor(i / 3) * 1.2, 0.05, 0.45, 0.35, i + x);
  }
  for (const [x, z] of [[5.0, 52.5], [5.0, 59.5], [5.0, 64.5], [5.0, 71.5]]) {
    K.cyl('planter', x, z, 0.62, 0, 0.62, 12, { r1: 0.72 }); K.cyl('mulch', x, z, 0.64, 0.56, 0.58, 12);
    shrubCluster(K, 'flowers', x, z, 0.56, 0.45, 0.35, x * z);
  }
  for (const z of [55.5, 62.0, 68.5]) bench(K, 12.6, z, 'z', -1);
  // north plaza along the addition
  pave(rect(-58.0, 47.5, 5.0, NZ0), 0.034);
  bikeRacks(K, -48.0, 55.6, 8); bikeRacks(K, -9.5, 55.6, 6);
  // lamps (Purdue black post lanterns)
  for (const [x, z] of [[-47.6, 117.6], [-4.0, 117.6], [-30.0, 119.6], [-21.9, 119.6], [-57.0, 104.0], [-57.0, 86.0], [-57.0, 68.0],
    [5.4, 106.0], [5.4, 90.0], [3.0, 78.0], [11.0, 49.5], [-40.0, 47.9], [-13.0, 47.9]]) lamp(K, x, z);
}

function nearKit(M) { const K = new Kit(M); walls(K); portal(K); roofs(K); site(K); return K; }

function farKit(M) {
  const K = new Kit(M);
  const fw = (a, b, n, mat = 'farB') => K.wall(a, b, { y0: 0, y1: E, mat, su: 1 / 3.3, sv: 1 / 3.4, normal: n });
  fw([WX0, NZ1], [WX0, WPZ], [-1, 0]); fw([NX0, NZ0], [NX0, NZ1], [-1, 0]); fw([WX0, WPZ], [WX1, WPZ], [0, 1]); fw([WX1, SZ], [EX0, SZ], [0, 1]);
  fw([EX0, EPZ], [EX1, EPZ], [0, 1]); fw([EX1, EPZ], [EX1, NZ1E], [1, 0]); fw([NX1, NZ1E], [NX1, NZ0], [1, 0]); fw([NX1, NZ0], [NX0, NZ0], [0, -1]);
  const o = { oh: OH, s: 1 / 2.4 };
  K.hipRect('tile', WX0, BZ, EX1, SZ, E, SL, o);
  K.hipRect('tile', WX0, SZ - 11, WX1, WPZ, E, SL, o); K.hipRect('tile', EX0, SZ - 11, EX1, EPZ, E, SL, o);
  K.hipRect('tile', WX0, NZ1, WX1, BZ + 8, E, SL, o); K.hipRect('tile', EX0, NZ1E, EX1, BZ + 8, E, SL, o);
  K.hipRect('tile', NX0, NZ0, NX1, NZ1, E, SL, { ...o, ridgeMax: E + 1.6 });
  K.box('farS', PC - 2.2, 0, SZ, PC + 2.2, 5.9, SZ + 0.4, { skip: ['bottom', 'nz'] });
  K.box('white', CUP[0] - 1.2, 12.6, CUP[1] - 1.2, CUP[0] + 1.2, 16.6, CUP[1] + 1.2, { skip: ['bottom', 'top'] });
  K.cyl('capRed', CUP[0], CUP[1], 1.35, 16.6, 18.8, 4);
  return K;
}

// the west wing and the south block are hollow where the walk-in ground floor is (SCI.HOLLOW, lib/stanley-coulter-interior.js):
// the solid mass is the two blocks minus the hollow rects (merged back into few rects), a ceiling block over each hollow
// (proxyFrom 0 keeps the far proxy a closed block), the portal piers / lintel / columns; the steps and the recess floor are
// hotspot boxes (portalBoxes) so walk mode climbs them
/** rect [x0, z0, x1, z1] minus the hole rects -> a few rects (grid cells merged into z-runs, equal runs merged along x) */
function subtractRects(b, holes) {
  const hs = holes.map((h) => [Math.max(h[0], b[0]), Math.max(h[1], b[1]), Math.min(h[2], b[2]), Math.min(h[3], b[3])]).filter((h) => h[2] > h[0] + 1e-6 && h[3] > h[1] + 1e-6);
  const xs = [...new Set([b[0], b[2], ...hs.flatMap((h) => [h[0], h[2]])])].sort((p, q) => p - q);
  const zs = [...new Set([b[1], b[3], ...hs.flatMap((h) => [h[1], h[3]])])].sort((p, q) => p - q);
  const out = []; let open = [];
  for (let i = 0; i + 1 < xs.length; i++) {
    const cx = (xs[i] + xs[i + 1]) / 2, runs = [];
    for (let j = 0; j + 1 < zs.length; j++) {
      const cz = (zs[j] + zs[j + 1]) / 2;
      if (hs.some((h) => cx > h[0] && cx < h[2] && cz > h[1] && cz < h[3])) continue;
      const last = runs[runs.length - 1];
      if (last && last[1] === zs[j]) last[1] = zs[j + 1]; else runs.push([zs[j], zs[j + 1]]);
    }
    const next = [];
    for (const [z0, z1] of runs) {
      const o = open.find((r) => r[1] === z0 && r[3] === z1);
      if (o) { o[2] = xs[i + 1]; next.push(o); } else { const r = [xs[i], z0, xs[i + 1], z1]; out.push(r); next.push(r); }
    }
    open = next;
  }
  return out;
}
function shell() {
  const R = E + 4.6, D = 0.95, s = (x0, z0, x1, z1, o = {}) => ({ poly: rect(x0, z0, x1, z1), baseY: 0, topY: R, surface: 'concrete', ...o });
  const d = 0.38, zf = SZ + d, out = [];
  for (const [b, top] of [[[WX0, NZ1, WX1, BZ], E + 2.6], [[WX0, BZ, EX1, SZ], R]]) {
    for (const r of subtractRects(b, SCI.HOLLOW.map((h) => h.r))) out.push(s(...r, { topY: top }));
    for (const h of SCI.HOLLOW) { // the ceiling block over the part of each hollow inside this block
      const r = [Math.max(h.r[0], b[0]), Math.max(h.r[1], b[1]), Math.min(h.r[2], b[2]), Math.min(h.r[3], b[3])];
      if (r[2] > r[0] + 1e-6 && r[3] > r[1] + 1e-6) out.push(s(...r, { baseY: h.ceil + (h.door ? 0 : 0.02), topY: top, proxyFrom: 0, noNav: true }));
    }
  }
  return [
    ...out,
    // portal: cheek walls, piers either side of the doorway, lintel over it, entablature, columns in antis
    s(PC - 2.35, zf, PC - 1.95, zf + 7 * 0.32 + 0.1, { topY: 7 * 0.17 + 0.12, surface: 'stone' }),
    s(PC + 1.95, zf, PC + 2.35, zf + 7 * 0.32 + 0.1, { topY: 7 * 0.17 + 0.12, surface: 'stone' }),
    s(PC - 2.35, SZ, PC - D, zf, { topY: 5.95, surface: 'stone' }), s(PC + D, SZ, PC + 2.35, zf, { topY: 5.95, surface: 'stone' }),
    s(PC - D, SZ, PC + D, zf, { baseY: 3.5, topY: 5.95, surface: 'stone', noNav: true }),
    s(PC - 2.35, zf, PC + 2.35, zf + 0.62, { baseY: 4.62, topY: 5.82, surface: 'stone', noNav: true }),
    s(PC - 1.93, zf - 0.08, PC - 1.27, zf + 0.55, { topY: 4.76, surface: 'stone' }), s(PC + 1.27, zf - 0.08, PC + 1.93, zf + 0.55, { topY: 4.76, surface: 'stone' }),
  ];
}
function portalBoxes() {
  const zf = SZ + 0.38, z7 = zf + 7 * 0.32, out = [];
  for (let i = 0; i < 7; i++) out.push({ min: [PC - 2.0, 0, z7 - (i + 1) * 0.32], max: [PC + 2.0, (i + 1) * 0.17, z7 - i * 0.32], surface: 'stone', noNav: true });
  out.push({ min: [PC - 0.95, 0, SCI.VZ1 - 0.1], max: [PC + 0.95, SCI.FL, zf], surface: 'stone', noNav: true }); // recess floor
  return out;
}

function solids() {
  const R = E + 4.6;
  return [
    ...shell(),
    { poly: rect(WX0, SZ, WX1, WPZ), baseY: 0, topY: E + 2.5, surface: 'concrete' },
    { poly: rect(EX0, SZ, EX1, EPZ), baseY: 0, topY: E + 2.5, surface: 'concrete' },
    { poly: rect(EX0, NZ1E, EX1, BZ), baseY: 0, topY: E + 2.6, surface: 'concrete' },
    { poly: rect(NX0, NZ0, NX1, NZ1), baseY: 0, topY: E + 1.6, surface: 'concrete' },
    { poly: rect(CUP[0] - 1.5, CUP[1] - 1.5, CUP[0] + 1.5, CUP[1] + 1.5), baseY: R - 2, topY: 19.6, surface: 'concrete' },
    { poly: rect(14.6, 50.0, 15.1, 60.0), baseY: 0, topY: 0.52, surface: 'stone' },
    { poly: rect(14.6, 64.0, 15.1, 74.0), baseY: 0, topY: 0.52, surface: 'stone' },
  ];
}

export async function build(G = {}, zone) {
  void G; void zone;
  const M = mats();
  const nearK = nearKit(M), farK = farKit(M);
  packPlain(nearK, farK, /paving|mulch/);
  const near = nearK.group(ID + '-near'), far = farK.group(ID + '-far');
  for (const m of near.children) { m.castShadow = !/paving|mulch/.test(m.name); m.receiveShadow = true; }
  for (const m of far.children) m.receiveShadow = true;
  const { root } = lodRoot(ID, near, far, C, FAR);
  const group = new Group(); group.name = ID; group.add(root);
  const treePts = [
    [-44.6, 117.4, 'spruce', 1.55], [-11.6, 116.0, 'spruce', 0.95],                   // big SW spruce, pine right of the portal (w01)
    [-35.6, 117.6, 'maple', 0.7], [-31.0, 116.8, 'linden', 0.6], [-17.6, 117.6, 'maple', 0.65], [6.6, 117.0, 'oak', 0.95],
    [PC - 4.6, 112.6, 'pear', 0.45], [PC + 4.8, 112.4, 'pear', 0.45],                 // dogwoods flanking the steps (w03)
    [-7.0, 114.2, 'pear', 0.55], [-1.6, 113.8, 'pear', 0.5],                          // flowering trees at the east pavilion (w06)
    [-34.0, 79.5, 'linden', 0.7], [-25.5, 76.5, 'linden', 0.75], [-18.0, 80.5, 'maple', 0.65], // courtyard
    [8.5, 62.0, 'locust', 0.9], [11.8, 51.0, 'linden', 0.7], [11.8, 72.6, 'linden', 0.7], // Interaction Garden
    [-59.0, 77.0, 'maple', 0.65], [-57.4, 95.0, 'linden', 0.7],                        // west strip (the maple's crown clears the classroom wall, x −53.95)
  ];
  // the spruces are stacked-cone conifers (the shared walk-tree spruce reads as a flat teal cutout)
  const walkPts = treePts.filter((t) => t[2] !== 'spruce').map(([x, z, sp, scale]) => ({ x, z, y: 0, sp, scale }));
  const firPts = treePts.filter((t) => t[2] === 'spruce').map(([x, z, , s]) => ({ x, z, y: 0, h: 12.5 * s, r: 2.8 * s }));
  const trees = buildWalkTrees({ trees: walkPts });
  group.add(trees);
  const firs = conifers(firPts); group.add(firs);
  const pump = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  pump.frustumCulled = false; pump.position.set(C[0], 0, C[1]);
  pump.onBeforeRender = (r, sc, camera) => { if (camera.isPerspectiveCamera) trees.update?.(camera); };
  group.add(pump);
  const stats = { tris: near.userData.tris + firs.userData.tris, draws: near.userData.draws + 2, trisFar: far.userData.tris + firs.userData.tris, drawsFar: far.userData.draws + 2, trees: treePts.length };
  group.userData.stats = stats;
  const vx = -22.0, vz = 132.0;
  // interior (plan-based walk-in ground floor): colliders, lights, nav and containment now (dry kit), meshes on approach
  const SI = stanleyCoulterInterior();
  return {
    id: ID,
    replaces: [],
    footprints: [FP],
    clear: [rect(-58.2, 46.5, 17.2, 120.4)],
    group,
    noGrass: PAVED,
    solids: [...solids(), ...SI.solids, ...walkTreeSolids(walkPts), ...coniferSolids(firPts)], // trunk colliders appended
    boxes: [...SI.boxes, ...portalBoxes()], interiorBoxes: SI.interiorBoxes, lights: SI.lights,
    navOpen: [...SI.navOpen, [PC, 112.5, PC, 106.5, 1.6]], interior: SI.interior, interiorFog: 0.12, covers: [FP],
    view: { x: vx, z: vz, yaw: Math.atan2(-(PC - vx), -(100 - vz)) },
    stats,
    update() { SI.update(); },
  };
}
