// France A. Córdova Recreational Sports Center (CoRec, OSM way/128488703; 1957 brick Co-Rec, 2012 expansion by Moody Nolan / RDG),
// W side of N. Martin Jischke Dr, plus its west drop-off plaza and the covered walk to the Boilermaker Aquatic Center.
// build(G, zone) -> { id, group, solids, clear, view, replaces, update, stats }.
// References (raw, data/raw/alt-fields-corec/web/flickr-corec + recwell, see docs/alt/fields-corec.md): architect photos (dusk east
// entry, west entry + connector canopy, SE view, site plan, section), Purdue/Flickr east front, SE glass box close-ups, west plaza,
// Commons 2016 (Herzog), ESRI ortho 8 px/m (west plaza, roofs), OSM ring + paths + trees.
//   * east entrance: 3-storey glass box on the angled front (-655.3,-128.5)->(-665.6,-164.1): recessed storefront ground floor under a
//     projecting light-grey sign canopy (raised letters, downlights), light-blue frit band at the 2nd floor slab, blue see-through upper
//     glass (slim silver mullions, landscape panes) over a lit gym interior (cardio floor, running-track slab with glass rail, round
//     columns, rock-climbing wall), white wedge roof with a soffit rising to the outer edge, white pier at the north end;
//   * south of it the 2-storey glazed wing (cream precast piers ~6.2 m, blue spandrel band, deep fascia) wrapping the SE corner, a raised
//     lawn terrace with a sloping concrete wall in front of it; the old red-brick Co-Rec beyond; raised central gym (14.5 m);
//   * north: red-brick north gym (13.5 m, pilasters + tall slots, a precast bay next to the box), white precast middle block (16 m);
//   * west: dark-mullioned glazed addition on the slanted west face (12.6 m), the tall west-lobby glass box with a white frame and wedge
//     roof (15.5 m), a brick link (8 m) and the long connector canopy on silver posts to the Aquatic Center entrance;
//   * site: square-slab concrete paving on both plazas (ambientCG PavingStones136), sidewalks (Concrete044A), the drop-off roundabout
//     with its raised paved island, concrete bench-planters with gravel + junipers, black shoebox poles, bike racks + repair station.
// m: measured (OSM ring/paths/trees, ortho, photo ratios against 2.1 m doors); g: guessed.
import { CanvasTexture, Color, Euler, Float32BufferAttribute, InstancedMesh, Matrix4, Quaternion, SRGBColorSpace, Vector2, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Buf, std, tex } from './lib/common.js';
import { cv, ctex, kit, pbr, simplify } from './lib/g5-farwest-kit.js';
import { clearArchGlassMaterial, nightPaneGlass, parallaxGlassMaterial } from './lib/glass.js';
import { cordovaInterior } from './lib/cordova-interior.js';
import { MATS, PROTO } from '../env/furniture.js';
import data from './data/cordova.json';

const SB = [1 / 1.9, 1 / 0.95]; // bricks085 tile 1.9 x 0.95 m
const POFF = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
// m: OSM ring with the jogged entrance vertices replaced by the clean glass-box front (SE corner (-655.3,-128.5))
function mkRing() {
  const r = data.osm['way/128488703'].ring.map(([x, z]) => [+x.toFixed(2), +z.toFixed(2)]);
  const i0 = r.findIndex(([x, z]) => Math.abs(x + 666.6) < 0.15 && Math.abs(z + 128.5) < 0.15), i1 = r.findIndex(([x, z]) => Math.abs(x + 665.6) < 0.15 && Math.abs(z + 164.1) < 0.15);
  r.splice(i0, i1 - i0 + 1, [-666.6, -128.5], [-655.3, -128.5], [-665.6, -164.1]);
  return simplify(r, 0.45);
}
const RING = mkRing();
const AQ = data.osm['way/128488697'].ring;
const BOX_SE = [-655.3, -128.5], BOX_N = [-665.6, -164.1], BOX_SW = [-666.6, -128.5];
const GLASS_TOP = 15.6, ROOF_TOP = 17.8, SOFFIT_OUT = 17.2, GF = 5.2; // m: photo ratios against the 2.1 m doors
const XW = -747.45; // west additions | old building divider (N block west face x -746.5..-747.4)
// m: zones (aerial roof breaks, photo storey counts); heights to the parapet top
const ZONES = [
  { k: 'N', b: [XW, -240, -640, -167], h: 13.5 },
  { k: 'W1', b: [-775, -240, XW, -157.5], h: 12.6 },
  { k: 'W2', b: [-775, -157.5, XW, -141], h: 15.5 },
  { k: 'L', b: [-775, -141, XW, -128], h: 8.0 },
  { k: 'M', b: [XW, -167, -640, -128], h: 16.0 },
  { k: 'S', b: [-775, -128, -640, 10], h: 11.5 },
];
const GYM = [[-718, -127.6], [-690, -127.6], [-690, -72], [-718, -72]]; // raised central gym, 14.5 m (aerial beige roof)
const RB = [-791, -178], RB_IN = 13.3, RB_OUT = 21; // m: OSM roundabout centre line r 18 + 7 m carriageway

function clipBox(r, x0, z0, x1, z1) {
  const cl = (pts, inside, cut) => { const o = []; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], ia = inside(a), ib = inside(b); if (ia) o.push(a); if (ia !== ib) o.push(cut(a, b)); } return o; };
  const atX = (x) => (a, b) => [x, a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])], atZ = (z) => (a, b) => [a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]), z];
  let o = cl(r, (p) => p[0] >= x0, atX(x0)); o = cl(o, (p) => p[0] <= x1, atX(x1)); o = cl(o, (p) => p[1] >= z0, atZ(z0)); o = cl(o, (p) => p[1] <= z1, atZ(z1));
  return o.filter((p, i) => { const q = o[(i + 1) % o.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.05; });
}
const txt = (w, h, bg, draw) => { const c = cv(w, h), g = c.getContext('2d'); if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); } draw(g, w, h); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t; };
const NAME = 'FRANCE A. CÓRDOVA RECREATIONAL SPORTS CENTER';
// projecting canopy sign: light-grey fascia, raised brushed-aluminium letters (photo: shadowed edges)
const canopySignTex = () => txt(2048, 128, '#c9cccf', (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(0,0,0,0.16)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.font = '700 100px "Avenir Next Condensed", "Helvetica Neue", Arial Narrow, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const sx = Math.min(1, (w * 0.94) / g.measureText(NAME).width); g.save(); g.translate(w / 2, h / 2); g.scale(sx, 1);
  g.fillStyle = 'rgba(28,30,34,0.85)'; g.fillText(NAME, 5, 9); // cast shadow of the raised letters
  g.fillStyle = '#5d6369'; g.fillText(NAME, 2, 4); // letter returns
  const lg = g.createLinearGradient(0, -40, 0, 40); lg.addColorStop(0, '#f6f7f8'); lg.addColorStop(0.5, '#a9aeb3'); lg.addColorStop(1, '#7c8288'); g.fillStyle = lg; g.fillText(NAME, 0, 0);
  g.restore();
});
// west entrance: black sign band standing on the connector canopy, white letters (fl-029)
const westSignTex = () => txt(2048, 128, '#17191c', (g, w, h) => {
  g.font = '700 84px "Avenir Next Condensed", "Helvetica Neue", Arial Narrow, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const sx = Math.min(1, (w * 0.95) / g.measureText(NAME).width); g.save(); g.translate(w / 2, h / 2 + 3); g.scale(sx, 1); g.fillStyle = '#f2f2f0'; g.fillText(NAME, 0, 0); g.restore();
});
const lc = (h, k = 1) => { const c = new Color(h); return [c.r * k, c.g * k, c.b * k]; }; // linear vertex colour
// fake east interior (seen through the glass while the real one is not shown): one vertex-coloured draw, self-lit by its colour
function fakeMat() {
  const m = std({ vertexColors: true, roughness: 0.8, emissive: 0xffffff });
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = emissive * vColor.rgb * 0.22;'); };
  m.customProgramCacheKey = () => 'cordova_fake_interior_v1';
  m.name = 'cordova_fake_interior';
  return m;
}
function gravelTex() { // washed river gravel in the bench-planter beds (photo)
  const c = cv(256, 256), g = c.getContext('2d'); let s = 11; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  g.fillStyle = '#8e8a83'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) { const l = 95 + R() * 120 | 0; g.fillStyle = `rgb(${l},${l * 0.97 | 0},${l * 0.92 | 0})`; g.beginPath(); g.ellipse(R() * 256, R() * 256, 1.5 + R() * 3, 1 + R() * 2.2, R() * 3, 0, 6.3); g.fill(); }
  return ctex(c);
}
const ptex = (f, srgb = true) => tex('hifi/cordova/' + f, { srgb });
function paveMat(name, color = 0xffffff) { const m = std({ map: ptex(name + '-c.jpg'), normalMap: ptex(name + '-n.jpg', false), normalScale: new Vector2(0.8, -0.8), color, roughness: 0.92, ...POFF }); return m; }

export async function build(G, zone) {
  const K = kit('cordova', {
    brick: pbr('bricks085', { color: 0xd9a898, ns: 0.9 }),
    glass: parallaxGlassMaterial({ room: [3.6, 4.4, 8], lit: 0.8, wall: [0.86, 0.85, 0.82], floor: [0.42, 0.33, 0.22], warm: [1, 0.92, 0.78], strength: 1.05, blinds: 0.15, color: 0x88a2ba, seed: 3 }),
    bglass: clearArchGlassMaterial({ tint: 0x4f80b8, edge: [0.36, 0.56, 0.88], minAlpha: 0.58, maxAlpha: 0.94, power: 3.0, metalness: 0.15, envMapIntensity: 2.2, name: 'cordova_box_glass' }), // photos: deep sky-blue reflective glass, interior only faint
    soffit: std({ color: 0xf2f0ea, emissive: 0x5e5d58, roughness: 0.6 }), // white metal soffit panels catch bounce light (fl-001)
    pwhite: std({ color: 0xf6f6f2, roughness: 0.55, metalness: 0.05 }), // painted white prow frame + W1 fascia (fl-029 reads bright white)
    cglass: clearArchGlassMaterial({ tint: 0xb6c8d2, minAlpha: 0.12, maxAlpha: 0.8, name: 'cordova_clear_glass' }),
    frit: std({ color: 0x9cc4e6, roughness: 0.3, metalness: 0.25 }),
    blue: std({ color: 0x3d6894, roughness: 0.35, metalness: 0.4 }),
    canopy: std({ color: 0xc8cbcd, roughness: 0.45, metalness: 0.35 }),
    sign: std({ map: canopySignTex(), roughness: 0.4, metalness: 0.35 }),
    wsign: std({ map: westSignTex(), roughness: 0.5, emissive: 0x111111 }),
    louvre: std({ color: 0xa5a9ac, roughness: 0.5, metalness: 0.5 }),
    beige: std({ color: 0xcfc5ae, roughness: 0.95 }),
    fbrick: std({ color: 0x9a5444, roughness: 0.9 }),
    fglaz: std({ color: 0x5f7a92, roughness: 0.25, metalness: 0.5 }),
    fbox: std({ color: 0x6d93b8, roughness: 0.2, metalness: 0.4 }),
    lit: std({ color: 0xf2eee4, emissive: 0x8f8574, roughness: 0.9 }), // bright interior back walls seen through the glass (photos)
    ceil: std({ color: 0xf4f4f0, emissive: 0x77756e, roughness: 0.9 }),
    strip: std({ color: 0xffffff, emissive: 0xfff6e6, roughness: 0.5 }),
    floorI: std({ color: 0x8c6c4a, emissive: 0x2c2216, roughness: 0.6 }), // maple gym / cardio floor
    lobby: std({ color: 0xd8d4cc, emissive: 0x3a3832, roughness: 0.5 }),
    ebglass: clearArchGlassMaterial({ tint: 0x4f80b8, edge: [0.36, 0.56, 0.88], minAlpha: 0.58, maxAlpha: 0.94, power: 3.0, metalness: 0.15, envMapIntensity: 2.2, name: 'cordova_box_glass_e' }), // the atrium's glass (swapped for ebClear while the interior is shown)
    rtu: std({ color: 0xb7bbbc, roughness: 0.55, metalness: 0.45 }),
    pave: paveMat('plaza', 0xf2efe8),
    walk: paveMat('walk', 0xf4f2ee),
    wpave: paveMat('plaza', 0xe2e8ee), // west plaza: the same slabs, cooler and lighter (fl-029 reads pale grey concrete)
    gravel: std({ map: gravelTex(), roughness: 1, ...POFF }),
    curb: pbr('concrete034', { color: 0xe4ded2, rough: 0.9, ns: 0.4 }),
    lawn: std({ map: tex('walk/grass-albedo-1k.jpg'), normalMap: tex('walk/grass-normal-1k.jpg', { srgb: false }), color: 0xb8c49a, roughness: 1 }),
    asph: std({ map: tex('walk/asphalt-albedo.jpg'), roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
    mark: std({ color: 0xe6e4da, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
    bluepaint: std({ color: 0x2f5fa8, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
  });
  const { B, F } = K;
  // east storefront glass: night panes normally, clear while the atrium interior is shown (update())
  const heroMat = nightPaneGlass(std({ vertexColors: true, roughness: 0.12, metalness: 0.65, envMapIntensity: 1.0 }), 'cordova');
  const heroClear = clearArchGlassMaterial({ name: 'cordova_hero_clear_glass', minAlpha: 0.06, maxAlpha: 0.7 });
  const ebClear = clearArchGlassMaterial({ tint: 0x9fc0e0, edge: [0.36, 0.56, 0.88], minAlpha: 0.16, maxAlpha: 0.88, power: 3.0, metalness: 0.15, envMapIntensity: 1.8, name: 'cordova_box_glass_clear' });
  const heroBuf = new Buf(heroMat, true); { const t = heroBuf.tri.bind(heroBuf); heroBuf.tri = (a, b, c, ua, ub, uc, col) => t(a, b, c, ua, ub, uc, col ?? [1, 1, 1]); }
  const hero = (fn) => { const keep = B.glass; B.glass = heroBuf; try { fn(); } finally { B.glass = keep; } };
  const fkMat = fakeMat(), fkBuf = new Buf(fkMat, true);
  const near = (p, q, t = 0.3) => Math.hypot(p[0] - q[0], p[1] - q[1]) < t;
  const isEdge = (f, a, b) => (near(f.a, a) && near(f.b, b)) || (near(f.a, b) && near(f.b, a));
  const P2 = (f, s, o = 0) => { const p = f.P(s, 0, o); return [p[0], p[2]]; };
  const v3 = (p, y) => [p[0], y, p[1]];
  const isect = (p, d, q, e) => { const den = d[0] * e[1] - d[1] * e[0], t = ((q[0] - p[0]) * e[1] - (q[1] - p[1]) * e[0]) / den; return [p[0] + d[0] * t, p[1] + d[1] * t]; };
  const gtint = [0.33, 0.42, 0.5];

  // ---------- zones ----------
  const zones = ZONES.map((z) => ({ ...z, poly: clipBox(RING, ...z.b) })).filter((z) => z.poly.length > 2);
  const hAt = (x, z) => { const zn = zones.find((q) => K.inPoly(x, z, q.poly)); if (zn) return zn.k === 'S' && K.inPoly(x, z, GYM) ? 14.5 : zn.h; return K.inPoly(x, z, AQ) ? 20 : 0; };

  // ---------- façade styles ----------
  const brickWall = (f, h, slots = false, s0 = 0, s1 = f.L) => { // red brick, precast base + band, brick pilasters with tall slot windows between
    const L = s1 - s0, holes = [], wins = [];
    if (slots && L > 10) { const n = Math.floor((L - 4) / 9) + 1, st = s0 + L / 2 - ((n - 1) * 9) / 2; for (let i = 0; i < n; i++) { const c = st + i * 9; holes.push([c - 0.6, 1.2, c + 0.6, h - 2.4]); wins.push(c); } }
    K.wall(B.precast, f, s0, 0, s1, 0.6, holes, 0.5, 0.5);
    K.wall(B.brick, f, s0, 0.6, s1, h, holes, SB[0], SB[1]);
    K.blk(B.precast, f, s0, 0, s1, 0.6, 0, 0.04, 0.5, 0.5);
    K.blk(B.precast, f, s0, h - 1.15, s1, h - 0.8, 0, 0.06); // thin cast-stone band under the coping (SV NE)
    for (const c of wins) {
      K.win(f, c - 0.6, 1.2, c + 0.6, h - 2.4, { cols: 1, rows: [4.6, 8.2].filter((y) => y < h - 2.8), dep: 0.3, reveal: B.precast, frame: B.frame, sill: { h: 0.14, o: 0.08 }, tint: gtint, blinds: 0.2 });
      for (const d of [-4.5, 4.5]) if (c + d - 0.45 > s0 + 0.3 && c + d + 0.45 < s1 - 0.3) K.blk(B.brick, f, c + d - 0.45, 0.6, c + d + 0.45, h - 1.15, 0, 0.22, SB[0], SB[1]); // pilasters
    }
    K.quad(F.fbrick, f, s0, 0, s1, h);
  };
  const precastSlots = (f, h, s0, s1) => { // precast bay with tall narrow windows (NE photos: stone block north of the box)
    const L = s1 - s0, n = Math.max(1, Math.floor(L / 4.2)), holes = [];
    for (let i = 0; i < n; i++) { const c = s0 + ((i + 0.5) * L) / n; holes.push([c - 0.45, 1.0, c + 0.45, h - 1.8]); }
    K.wall(B.precast, f, s0, 0, s1, h, holes, 0.4, 0.4);
    for (const [a, , b] of holes) K.win(f, a, 1.0, b, h - 1.8, { cols: 1, rows: [4.6, 8.4], dep: 0.35, reveal: B.precast, frame: B.frame, tint: gtint, blinds: 0.1 });
    for (let y = 3.2; y < h - 0.5; y += 3.2) K.blk(B.coping, f, s0 + 0.1, y - 0.015, s1 - 0.1, y + 0.015, 0, 0.01);
    K.quad(F.precast, f, s0, 0, s1, h, 0, 0.4, 0.4);
  };
  const whiteWall = (f, h, y0 = 0) => { // white precast panels with joints
    K.wall(B.precast, f, 0, y0, f.L, h, [], 0.4, 0.4);
    for (let s = 3; s < f.L - 0.5; s += 3) K.blk(B.coping, f, s - 0.015, y0 + 0.2, s + 0.015, h - 0.2, 0, 0.01);
    for (let y = Math.ceil((y0 + 0.5) / 3.2) * 3.2; y < h - 0.5; y += 3.2) K.blk(B.coping, f, 0.1, y - 0.015, f.L - 0.1, y + 0.015, 0, 0.01);
    K.quad(F.precast, f, 0, y0, f.L, h, 0, 0.4, 0.4);
  };
  const glazedWing = (f, h) => { // m: piers ~6.2 m, glass to the fascia, blue spandrel at the 2nd floor line, cream fascia
    const n = Math.max(1, Math.round(f.L / 6.2)), ps = f.L / n, ft = h - 1.0;
    for (let i = 0; i <= n; i++) { const s = i * ps; K.blk(B.precast, f, Math.max(0, s - 0.4), 0, Math.min(f.L, s + 0.4), ft, -0.2, 0.3, 0.5, 0.5); }
    for (let i = 0; i < n; i++) {
      const a = i * ps + 0.4, b = (i + 1) * ps - 0.4; if (b - a < 0.8) continue;
      K.curtain(f, a, 0.15, b, ft, { dep: 0.15, bay: 1.45, rows: [3.4, 4.55, 5.35, 8.4].filter((y) => y < ft - 0.4), spandrel: [2], sbuf: B.blue, mw: 0.06, md: 0.1, mbuf: B.white, reveal: false, blinds: 0.08, tint: [0.42, 0.5, 0.56] });
    }
    K.blk(B.precast, f, 0, ft, f.L, h, -0.2, 1.6, 0.5, 0.5); // deep flat roof overhang (photo)
    K.blk(B.precast, f, 0, 0, f.L, 0.15, -0.2, 0.05);
    K.quad(F.fglaz, f, 0, 0, f.L, ft); K.quad(F.precast, f, 0, ft, f.L, h, 0, 0.5, 0.5);
  };
  const w1Wall = (f, h) => { // west addition (fl-029): tall clear panes on slim silver-white mullions, thin white slab bands, a deep white fascia crown
    if (f.L < 1.2) { K.quad(B.white, f, 0, 0, f.L, h); return; }
    const ft = h - 1.5;
    K.curtain(f, 0, 0.2, f.L, ft, { dep: 0.1, bay: 1.5, rows: [4.3, 4.6, 8.6, 8.9].filter((y) => y < ft - 0.5), spandrel: [1, 3], sbuf: B.white, mbuf: B.white, mw: 0.055, md: 0.14, reveal: false, blinds: 0.04, tint: [0.4, 0.5, 0.58] });
    K.blk(B.pwhite, f, -0.1, ft, f.L + 0.1, h, -0.2, 0.9); K.blk(B.coping, f, -0.1, h, f.L + 0.1, h + 0.06, -0.2, 0.92); // deep white fascia
    K.blk(B.precast, f, 0, 0, f.L, 0.2, 0, 0.05);
    K.quad(F.fglaz, f, 0, 0, f.L, ft); K.quad(F.white, f, 0, ft, f.L, h);
  };
  const clereWall = (f, h) => { // old Co-Rec brick facing the west plaza (fl-029): storefront at grade, plain brick, a high ribbon of square clerestory windows, white coping
    const yc0 = h - 3.0, yc1 = h - 1.7, n = Math.max(1, Math.floor((f.L - 1) / 1.9));
    K.wall(B.precast, f, 0, 0, f.L, 0.6, [], 0.5, 0.5);
    const sf = f.L > 8 ? [[1.0, Math.min(f.L - 1.0, 22)]] : [];
    K.wall(B.brick, f, 0, 0.6, f.L, h, [...sf.map(([a, b]) => [a, 0.6, b, 3.1]), [0.5, yc0, f.L - 0.5, yc1]], SB[0], SB[1]);
    for (const [a, b] of sf) K.curtain(f, a, 0.6, b, 3.1, { dep: 0.15, bay: 1.8, rows: [2.4], mbuf: B.frame, mw: 0.07, md: 0.1, reveal: B.precast, blinds: 0.1 });
    K.curtain(f, 0.5, yc0, f.L - 0.5, yc1, { dep: 0.2, bay: (f.L - 1) / n, mbuf: B.white, mw: 0.12, md: 0.1, reveal: B.precast, blinds: 0.15, tint: [0.3, 0.36, 0.42] });
    K.blk(B.precast, f, 0.4, yc0 - 0.18, f.L - 0.4, yc0, 0, 0.08);
    K.blk(B.white, f, -0.05, h - 0.6, f.L + 0.05, h, 0, 0.12);
    K.quad(F.fbrick, f, 0, 0, f.L, h);
  };
  const linkWall = (f, h) => { // brick link: storefront at grade, brick above, precast coping
    if (f.L > 3) { K.wall(B.brick, f, 0, 3.4, f.L, h, [], SB[0], SB[1]); K.curtain(f, 0.3, 0.1, f.L - 0.3, 3.4, { dep: 0.15, bay: 1.6, rows: [2.5], mbuf: B.frame, mw: 0.07, md: 0.1, reveal: B.precast, blinds: 0 }); K.wall(B.precast, f, 0, 0, 0.3, 3.4, []); K.wall(B.precast, f, f.L - 0.3, 0, f.L, 3.4, []); }
    else K.wall(B.brick, f, 0, 0, f.L, h, [], SB[0], SB[1]);
    K.blk(B.precast, f, 0, h - 0.5, f.L, h, 0, 0.06); K.quad(F.fbrick, f, 0, 0, f.L, h);
  };
  const stepWall = (zn, f, hn) => { const brick = zn.k === 'N' || zn.k === 'L'; K.wall(brick ? B.brick : B.precast, f, 0, hn - 0.2, f.L, zn.h, [], brick ? SB[0] : 0.4, brick ? SB[1] : 0.4); K.quad(brick ? F.fbrick : F.precast, f, 0, hn, f.L, zn.h, 0, 0.4, 0.4); };

  // ---------- west lobby glass box (W2): a cantilevered wedge prow (fl-029, architect "west entrance"): thick white frame whose outer
  // edge leans out with height and whose top rakes up to a point at the north end (the frame projects 2.6 m at the south top, 5.4 m at the
  // north point); full-height blue curtain glass set on an angled plane inside it; recessed storefront + doors at grade under the slab. ----------
  const loft = (buf, f, sa, sb, sec) => { // extrude a convex (o,y) section that varies linearly along s
    const A = sec(sa), Bq = sec(sb), P = (s, [o, y]) => f.P(s, y, o), n = A.length;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; buf.q(P(sa, A[i]), P(sb, Bq[i]), P(sb, Bq[j]), P(sa, A[j]), 1, 1); }
    for (const [s, S] of [[sa, A], [sb, Bq]]) for (let i = 1; i + 1 < n; i++) buf.tri(P(s, S[0]), P(s, S[i]), P(s, S[i + 1]), [0, 0], [1, 0], [1, 1]);
  };
  const lobbyBox = (f, h) => {
    const L = f.L, FW = 0.75, yB = 5.5, yS = yB - 0.65, CEIL = 14.15, P = f.P; // g: frame proportions from fl-029 (doors 2.1 m)
    const nAt0 = f.P(0, 0, 0)[2] < f.P(L, 0, 0)[2], t = (s) => Math.min(1, Math.max(0, nAt0 ? 1 - s / L : s / L)); // t = 1 at the north point
    const Ht = (s) => h + 0.3 + 2.9 * t(s), oT = (s) => 2.6 + 2.8 * t(s), oBt = (s) => 1.6 + 1.6 * t(s), oG = (s) => 1.2 + 1.4 * t(s), Gt = (s) => Ht(s) - 1.6;
    const oAt = (s, y) => oBt(s) + ((y - yS) * (oT(s) - oBt(s))) / (Ht(s) - yS); // outer frame face
    const jamb = (s) => [[-0.4, yS], [oBt(s), yS], [oT(s), Ht(s)], [-0.4, Ht(s)]];
    const slab = (s) => [[-0.4, yS], [oBt(s), yS], [oAt(s, yB), yB], [-0.4, yB]];
    const head = (s) => [[-0.4, Gt(s)], [oG(s), Gt(s)], [oAt(s, Ht(s) - 0.9), Ht(s) - 0.9], [oT(s), Ht(s)], [-0.4, Ht(s)]];
    for (const bf of [B.pwhite, F.pwhite]) { for (const [sa, sb] of [[-0.1, FW], [L - FW, L + 0.1]]) loft(bf, f, sa, sb, jamb); loft(bf, f, FW, L - FW, slab); loft(bf, f, FW, L - FW, head); }
    B.soffit.q(P(FW, Gt(FW) - 0.01, oG(FW)), P(L - FW, Gt(L - FW) - 0.01, oG(L - FW)), P(L - FW, Ht(L - FW) - 0.91, oAt(L - FW, Ht(L - FW) - 0.9) - 0.02), P(FW, Ht(FW) - 0.91, oAt(FW, Ht(FW) - 0.9) - 0.02), 1, 1);
    loft(B.coping, f, -0.12, L + 0.12, (s) => [[-0.45, Ht(s)], [oT(s) + 0.03, Ht(s)], [oT(s) + 0.03, Ht(s) + 0.07], [-0.45, Ht(s) + 0.07]]);
    for (const [sa, sb] of [[-0.1, FW], [L - FW, L + 0.1]]) loft(B.coping, f, sa, sb, (s) => [[oBt(s), yS - 0.02], [oBt(s) + 0.05, yS - 0.02], [oT(s) + 0.05, Ht(s)], [oT(s), Ht(s)]]); // jamb edge trims catch the light
    // full-height curtain glass on the angled plane: landscape panes, slim white fins
    const n = Math.max(3, Math.round((L - 2 * FW) / 1.6)), xs = Array.from({ length: n + 1 }, (_, i) => FW + (i * (L - 2 * FW)) / n);
    for (let i = 0; i < n; i++) { const a = xs[i], b = xs[i + 1]; B.bglass.q(P(a, yB, oG(a)), P(b, yB, oG(b)), P(b, Gt(b), oG(b)), P(a, Gt(a), oG(a)), 1, 1); }
    F.fbox.q(P(FW, yB, oG(FW)), P(L - FW, yB, oG(L - FW)), P(L - FW, Gt(L - FW), oG(L - FW)), P(FW, Gt(FW), oG(FW)), 1, 1);
    for (const x of xs.slice(1, -1)) loft(B.white, f, x - 0.045, x + 0.045, (s) => [[oG(s) - 0.05, yB], [oG(s) + 0.14, yB], [oG(s) + 0.14, Gt(s)], [oG(s) - 0.05, Gt(s)]]);
    const sAbove = (y) => { const tm = Math.min(1, Math.max(0, (y + 0.3 - (h + 0.3 - 1.6)) / 2.9)); return nAt0 ? [FW, Math.min(L - FW, L * (1 - tm))] : [Math.max(FW, L * tm), L - FW]; };
    for (const y of [7.1, 8.7, 10.3, 11.9, 13.5, 15.1, 16.7]) { const [sa, sb] = sAbove(y); if (sb - sa > 0.5) loft(B.white, f, sa, sb, (s) => [[oG(s) - 0.05, y - 0.03], [oG(s) + 0.08, y - 0.03], [oG(s) + 0.08, y + 0.03], [oG(s) - 0.05, y + 0.03]]); }
    // grade: recessed storefront + two door pairs, downlights in the slab soffit
    K.curtain(f, 0.2, 0.1, L - 0.2, yS - 0.05, { dep: 0.1, bay: 1.6, rows: [2.6], mbuf: B.frame, mw: 0.07, md: 0.1, reveal: false, blinds: 0, tint: [0.2, 0.24, 0.28] });
    for (const s0 of [L / 2 - 2.3, L / 2 + 0.1]) { K.blk(B.frame, f, s0, 0, s0 + 2.2, 2.5, 0, 0.18); K.quad(B.cglass, f, s0 + 0.08, 0.05, s0 + 2.12, 2.4, 0.19); }
    for (let s = 1.6; s < L - 1; s += 2.2) for (const o of [0.7, 1.5]) B.strip.q(P(s - 0.12, yS - 0.005, o - 0.12), P(s + 0.12, yS - 0.005, o - 0.12), P(s + 0.12, yS - 0.005, o + 0.12), P(s - 0.12, yS - 0.005, o + 0.12), 1, 1);
    // interior: lit back wall, upper floor on the cantilever slab, raked ceiling inside the prow, track slab with glass rail, stair
    K.quad(B.lit, f, 0, 0, L, CEIL, -8);
    { const pts = [P2(f, FW, oG(FW) - 0.2), P2(f, L - FW, oG(L - FW) - 0.2), P2(f, L - FW, -8), P2(f, FW, -8)]; K.fillPoly(B.floorI, pts, yB + 0.02, 0.5); }
    K.fillPoly(B.ceil, [P2(f, FW, -0.4), P2(f, L - FW, -0.4), P2(f, L - FW, -8), P2(f, FW, -8)], CEIL, 0.5);
    B.ceil.q(P(FW, Gt(FW) - 0.05, oG(FW) - 0.02), P(L - FW, Gt(L - FW) - 0.05, oG(L - FW) - 0.02), P(L - FW, Gt(L - FW) - 0.05, -0.4), P(FW, Gt(FW) - 0.05, -0.4), 1, 1);
    B.ceil.q(P(FW, CEIL, -0.4), P(L - FW, CEIL, -0.4), P(L - FW, Gt(L - FW) - 0.05, -0.4), P(FW, Gt(FW) - 0.05, -0.4), 1, 1); // bulkhead
    { const pts = [P2(f, 0.5, -0.4), P2(f, L - 0.5, -0.4), P2(f, L - 0.5, -8), P2(f, 0.5, -8)]; K.fillPoly(B.lobby, pts, 0.03, 0.5); }
    K.blk(B.white, f, 0.5, 9.55, L - 0.5, 10.0, -8, -1.0); K.quad(B.cglass, f, 0.5, 10.0, L - 0.5, 11.07, -1.0); K.blk(B.steel, f, 0.5, 11.03, L - 0.5, 11.1, -1.04, -0.96);
    for (let i = 0; i < 14; i++) K.blk(B.white, f, L * 0.25, 0.36 * i, L * 0.25 + 1.8, 0.36 * (i + 1), -4.0 - i * 0.28, -3.7 - i * 0.28);
    K.quad(F.fglaz, f, 0, 0, L, yS);
  };

  // ---------- zone shells ----------
  for (const zn of zones) {
    for (const f of K.ringFaces(zn.poly, 0.05)) {
      if (isEdge(f, BOX_SE, BOX_N) || isEdge(f, BOX_SW, BOX_SE)) continue; // entrance glass box, below
      const pr = f.P(f.L / 2, 0, 0.35), hn = hAt(pr[0], pr[2]);
      if (hn >= zn.h) continue;
      if (hn > 0) { stepWall(zn, f, hn); continue; }
      const mid = f.P(f.L / 2, 0), east = f.n[0] > 0.6, south = f.n[1] > 0.6, north = f.n[1] < -0.6, west = f.n[0] < -0.5;
      if (zn.k === 'N') {
        if (east && f.L > 30) { const sc = f.at(-666.3, -181); const pre = f.at(-666.6, -167.7) < sc ? [0, sc] : [sc, f.L]; const brk = pre[0] === 0 ? [sc, f.L] : [0, sc]; precastSlots(f, zn.h, ...pre); brickWall(f, zn.h, true, ...brk); }
        else brickWall(f, zn.h, f.L > 10);
      } else if (zn.k === 'W1') w1Wall(f, zn.h);
      else if (zn.k === 'W2') { if (west && f.L > 6) lobbyBox(f, zn.h); else whiteWall(f, zn.h); }
      else if (zn.k === 'L') linkWall(f, zn.h);
      else if (zn.k === 'M') whiteWall(f, zn.h);
      else if ((east && mid[2] < -88) || (south && mid[0] > -724) || (mid[0] > -687 && mid[2] > -47 && !(east && mid[0] < -675))) glazedWing(f, zn.h);
      else if (west && mid[2] < -40 && f.L > 4) clereWall(f, zn.h);
      else brickWall(f, zn.h, north || east || west);
    }
    K.flatRoof(zn.poly, zn.h - 0.9, { ph: 0.9, t: 0.3 });
  }
  // raised central gym (m: aerial, beige roof x -718..-690, z -128..-72; g: 14.5 m, white panels, clerestory band)
  for (const f of K.ringFaces(GYM)) {
    K.wall(B.precast, f, 0, 11.2, f.L, 14.5, [], 0.4, 0.4); for (let s = 3; s < f.L - 0.5; s += 3) K.blk(B.coping, f, s - 0.015, 11.3, s + 0.015, 14.3, 0, 0.01);
    if (f.L > 25) K.curtain(f, 2, 11.9, f.L - 2, 13.2, { dep: 0.1, bay: 2, mbuf: B.white, mw: 0.08, md: 0.08, reveal: false, blinds: 0, tint: [0.3, 0.38, 0.45] });
    K.quad(F.precast, f, 0, 11.2, f.L, 14.5, 0, 0.4, 0.4);
  }
  K.flatRoof(GYM, 13.9, { ph: 0.6, t: 0.25, roof: 'beige' });
  // rooftop plant: RTUs, exhaust fans, hatches, walkway pads (ortho: grey boxes on every roof)
  for (const [x, z, w, d, hh, y] of [[-704, -200, 4.2, 2.2, 1.7, 12.6], [-718, -205, 3.4, 2.0, 1.5, 12.6], [-731, -196, 3.4, 2.0, 1.5, 12.6], [-690, -192, 2.4, 2.4, 1.2, 12.6], [-702, -148, 4.6, 2.4, 1.9, 15.1], [-722, -150, 3.6, 2.2, 1.6, 15.1], [-737, -100, 3.4, 2.0, 1.5, 10.6], [-736, -64, 3.4, 2.0, 1.5, 10.6], [-705, -52, 4.0, 2.2, 1.6, 10.6], [-686, -58, 3.0, 2.0, 1.4, 10.6], [-680, -105, 2.4, 2.4, 1.2, 10.6], [-760, -170, 2.8, 1.8, 1.3, 11.7]]) {
    K.box(B.rtu, x - w / 2, y, z - d / 2, x + w / 2, y + hh, z + d / 2, 0.5); K.box(B.frame, x - w / 2 + 0.3, y + hh, z - d / 2 + 0.3, x - w / 2 + 1.1, y + hh + 0.15, z + d / 2 - 0.3, 0.5); K.box(F.rtu, x - w / 2, y, z - d / 2, x + w / 2, y + hh, z + d / 2, 0.5);
    K.cyl(B.steel, x + w / 2 - 0.5, z, 0.35, y + hh, y + hh + 0.5, 8);
  }

  // ---------- entrance glass box ----------
  const fE = K.face(BOX_SE, BOX_N, [0.96, -0.28]), fS = K.face(BOX_SW, BOX_SE, [0, 1]); // fE: s=0 at the SE corner -> north; fS: s=0 at the SW end -> east (s=L at the SE corner)
  const LE = fE.L, LS = fS.L, PIER = 2.2, REC = 2.0, LE1 = LE - PIER;
  const Q = isect(P2(fE, 0, -REC), fE.e, P2(fS, 0, -REC), fS.e), sEq = fE.at(...Q), sSq = fS.at(...Q);
  const xsE = Array.from({ length: 21 }, (_, i) => (i * LE1) / 20), ROCK = [9, 14]; // 20 bays of ~1.74 m; rock wall behind bays 9..13 (tour photo)
  const xsS = Array.from({ length: 7 }, (_, i) => (i * LS) / 6);
  const rs0 = xsE[ROCK[0]], rs1 = xsE[ROCK[1]], Y0 = GF + 0.9;
  const UROWS = [7.75, 9.4, 11.05, 12.7, 14.35]; // landscape panes ~1.65 m (photos: 5-6 joints in the upper glass)
  const upGrid = (f, s0, s1, xs, gb = B.bglass) => {
    for (let i = 0; i + 1 < xs.length; i++) K.quad(gb, f, xs[i], Y0, xs[i + 1], GLASS_TOP, 0);
    for (const x of xs) K.blk(B.white, f, x - 0.04, Y0, x + 0.04, GLASS_TOP, -0.06, 0.13);
    for (const y of UROWS) K.blk(B.white, f, s0, y - 0.03, s1, y + 0.03, -0.06, 0.07);
    K.blk(B.white, f, s0, GLASS_TOP - 0.1, s1, GLASS_TOP, -0.2, 0.15);
  };
  upGrid(fE, 0, rs0, xsE.slice(0, ROCK[0] + 1), B.ebglass); upGrid(fE, rs1, LE1, xsE.slice(ROCK[1]), B.ebglass); upGrid(fS, 0, LS, xsS, B.ebglass);
  // frit band (light blue, opaque, hides the 2nd floor slab edge) and the recess head (open over the rock-bay pocket)
  for (const f of [fE, fS]) { const L1 = f === fE ? LE1 : LS; K.blk(B.frit, f, 0, GF, L1, Y0, -0.3, 0.03); for (const [a, b] of f === fE ? [[0, rs0], [rs1, L1]] : [[0, L1]]) K.blk(B.white, f, a, GF - 0.25, b, GF, -REC, 0.05); }
  // rock wall bays: clear glass full height in front of the climbing wall (the tower is the interior's, lib/cordova-interior.js)
  K.quad(B.cglass, fE, rs0, 0, rs1, GLASS_TOP, 0.01);
  for (const x of xsE.slice(ROCK[0], ROCK[1] + 1)) K.blk(B.white, fE, x - 0.045, 0, x + 0.045, GLASS_TOP, 0, 0.16);
  for (const y of [GF, ...UROWS]) K.blk(B.white, fE, rs0, y - 0.04, rs1, y + 0.04, 0, 0.1);
  // fake interior seen through the glass while the real one is not shown (one vertex-coloured self-lit draw, hidden by update()):
  // lit back walls 12 m in, cardio floor on the 2nd floor slab, running track slab, ceiling + light strips, the climbing wall
  { const FKC = { floorI: lc(0x8c6c4a, 0.55), lobby: lc(0xd8d4cc, 0.75), ceil: lc(0xf4f4f0), lit: lc(0xf2eee4), strip: [4, 3.9, 3.7], track: lc(0x5b6d82, 0.6), white: lc(0xdcdcd6), steel: lc(0xa4a8ac), machine: lc(0x2a2d31, 0.6), blue: lc(0x2b4f8a, 0.7), rock: lc(0x5a5c5d, 0.7), cglass: null };
    const wrap = (col) => ({ tri: (a, b, c, ua, ub, uc) => fkBuf.tri(a, b, c, ua, ub, uc, col), q: Buf.prototype.q }), NOP = { tri() {}, q() {} };
    const keep = {}; for (const k of Object.keys(FKC)) { keep[k] = B[k]; B[k] = FKC[k] ? wrap(FKC[k]) : NOP; }
    try {
      const D = 12, C3 = (o) => isect(P2(fE, 0, o), fE.e, P2(fS, 0, o), fS.e), back = isect(P2(fE, 0, -D), fE.e, P2(fS, 0, -11), fS.e);
      const ip = (o) => [P2(fS, 0, o), C3(o), P2(fE, LE1, o)];
      const slabPoly = [P2(fS, 0, -0.3), C3(-0.3), P2(fE, rs0, -0.3), P2(fE, rs0, -3.7), P2(fE, rs1, -3.7), P2(fE, rs1, -0.3), P2(fE, LE1, -0.3), P2(fE, LE1, -D), back, P2(fS, 0, -11)];
      K.fillPoly(B.floorI, slabPoly, Y0 - 0.05, 0.5);
      K.fillPoly(B.lobby, [P2(fS, 0, -REC), Q, P2(fE, rs0, -REC), P2(fE, rs0, 0), P2(fE, rs1, 0), P2(fE, rs1, -REC), P2(fE, LE1, -REC), P2(fE, LE1, -D), back, P2(fS, 0, -11)], 0.03, 0.5);
      K.fillPoly(B.ceil, [P2(fS, 0, 0), BOX_SE, P2(fE, LE1, 0), P2(fE, LE1, -D), back, P2(fS, 0, -11)], GLASS_TOP - 0.15, 0.5);
      K.quad(B.lit, fE, fE.at(...back), 0, LE1, GLASS_TOP, -D); K.quad(B.lit, fS, 0, 0, fS.at(...back), GLASS_TOP, -11);
      { const P = fE.P; B.lit.q(P(LE1, 0, 0), P(LE1, 0, -D), P(LE1, GLASS_TOP, -D), P(LE1, GLASS_TOP, 0), 1, 1); const Q2 = fS.P; B.lit.q(Q2(0, 0, -11), Q2(0, 0, 0), Q2(0, GLASS_TOP, 0), Q2(0, GLASS_TOP, -11), 1, 1); }
      for (let k = 0; k < 4; k++) K.ribbon(B.strip, ip(-1.5 - k * 2.6), 0.18, GLASS_TOP - 0.17, 1);
      // running track slab at 10.25 with white edge (tour photo: white band behind the glass)
      K.ribbon(B.track, ip(-2.9), 3.2, 10.25, 0.3); K.ribbon(B.white, ip(-2.9), 3.2, 9.8, 0.3);
      for (const [f, s0, s1] of [[fS, 0, sSq + 1.2], [fE, 0, rs0], [fE, rs1, LE1]]) { K.blk(B.white, f, s0, 9.8, s1, 10.3, -1.35, -1.25); K.blk(B.steel, f, s0, 11.33, s1, 11.4, -1.34, -1.26); }
      // cardio machines facing the glass (photo of the 2nd floor)
      for (const [f, s0, s1] of [[fE, 1.2, rs0 - 0.8], [fE, rs1 + 0.8, LE1 - 1.5], [fS, 1.0, LS - 3]]) for (let s = s0; s + 0.75 < s1; s += 1.35) { K.blk(B.machine, f, s, Y0, s + 0.75, Y0 + 0.5, -3.6, -1.7); K.blk(B.machine, f, s + 0.1, Y0 + 0.5, s + 0.65, Y0 + 1.45, -1.95, -1.75); }
      // ground floor: front desk + lounge blocks
      K.blk(B.white, fE, 10, 0, 14, 1.1, -8.8, -8); K.blk(B.blue, fE, 7, 0, 12, 0.45, -14, -12.5);
      // the climbing tower's front faces (dark sculpted grey, holds) behind the rock bays, white returns
      const P = fE.P, d = 3.6, HC = [[0.75, 0.05, 0.03], [0.03, 0.22, 0.75], [0.85, 0.62, 0.02], [0.05, 0.5, 0.1], [0.8, 0.2, 0.5], [0.9, 0.35, 0.02]];
      K.quad(B.rock, fE, rs0, 0, rs1, GLASS_TOP, -d);
      for (const s of [rs0, rs1]) B.white.q(P(s, 0, -d), P(s, 0, 0), P(s, GLASS_TOP, 0), P(s, GLASS_TOP, -d), 1, 1);
      let hs = 9; const HR = () => ((hs = (hs * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < 150; i++) { const s = rs0 + 0.3 + HR() * (rs1 - rs0 - 0.6), y = 0.5 + HR() * (GLASS_TOP - 1.5), h = 0.1 + HR() * 0.12; K.quad(wrap(HC[i % HC.length]), fE, s, y, s + h, y + h * 0.8, -d + 0.03); }
    } finally { for (const k of Object.keys(FKC)) B[k] = keep[k]; }
  }
  // ground floor: recessed storefront (the doors' leaves and the vestibule are the interior's), louvre panel near the north end,
  // round white columns full height just inside the glass
  const shift = (f, o) => { const a = f.P(0, 0, o), b = f.P(f.L, 0, o); return K.face([a[0], a[2]], [b[0], b[2]], f.n); }; // same s axis, moved o m out
  const fEr = shift(fE, -REC), fSr = shift(fS, -REC);
  { const go = { dep: 0, mw: 0.07, md: 0.1, mbuf: B.frame, reveal: false, blinds: 0, tint: [0.18, 0.22, 0.26], rows: [3.0] };
    hero(() => {
      K.curtain(fEr, sEq, 0.1, 3.35, GF - 0.25, { ...go, xs: [sEq, 3.35] });
      K.curtain(fEr, 3.35, 2.55, 8.05, GF - 0.25, { ...go, rows: [], xs: [3.35, 5.7, 8.05] }); // transom over the doors
      K.curtain(fEr, 8.05, 0.1, rs0, GF - 0.25, { ...go, bay: 1.7 });
      K.curtain(fEr, rs1, 0.1, LE1 - 4.6, GF - 0.25, { ...go, bay: 1.7 });
      K.curtain(fSr, 0, 0.1, sSq, GF - 0.25, { ...go, bay: 1.6 });
    });
  }
  for (const [s0, s1, y0, y1] of [[3.35, 3.42, 0, 2.55], [7.98, 8.05, 0, 2.55], [5.6, 5.8, 0, 2.55], [3.35, 8.05, 2.5, 2.58]]) K.blk(B.frame, fEr, s0, y0, s1, y1, 0, 0.12); // door jambs, centre mullion, head
  K.blk(B.white, fE, rs0 - 0.12, 0, rs0, GF, -REC, 0); K.blk(B.white, fE, rs1, 0, rs1 + 0.12, GF, -REC, 0); // recess returns at the rock-bay pocket
  for (let y = 0.4; y < GF - 0.4; y += 0.22) K.blk(B.louvre, fEr, LE1 - 4.5, y, LE1 - 0.1, y + 0.1, 0, 0.12);
  K.quad(B.louvre, fEr, LE1 - 4.5, 0.1, LE1 - 0.1, GF - 0.25, -0.05);
  K.blk(B.white, fE, LE1, 0, LE + 0.25, SOFFIT_OUT, -REC - 0.5, 0.35); // north pier (photo right)
  { const P = fS.P; B.white.q(P(0, 0, -REC), P(0, 0, 0), P(0, GF, 0), P(0, GF, -REC), 1, 1); }
  for (const [f, s] of [[fE, 0.8], [fE, 9.4], [fE, 18.6], [fE, 27.6], [fS, LS - 5.5]]) { const p = f.P(s, 0, -0.9); K.cyl(B.white, p[0], p[2], 0.28, 0, GLASS_TOP - 0.15, 12); }
  // projecting sign canopy (photos: thick light-grey slab under the frit band, raised letters, round downlights in the soffit)
  { const s0 = -1.6, s1 = 16.5, y0 = 3.95, y1 = 5.05, oo = 1.6;
    K.blk(B.canopy, fE, s0, y0, s1, y1, -REC, oo); K.blk(F.white, fE, s0, y0, s1, y1, -REC, oo);
    const P = fE.P; B.sign.q(P(s0 + 0.15, y0 + 0.08, oo + 0.01), P(s1 - 0.15, y0 + 0.08, oo + 0.01), P(s1 - 0.15, y1 - 0.06, oo + 0.01), P(s0 + 0.15, y1 - 0.06, oo + 0.01), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    for (let s = s0 + 1.2; s < s1 - 0.5; s += 2.2) for (const o of [-0.9, 0.6]) { const a = P(s - 0.12, y0 - 0.005, o - 0.12), b = P(s + 0.12, y0 - 0.005, o - 0.12), c = P(s + 0.12, y0 - 0.005, o + 0.12), d = P(s - 0.12, y0 - 0.005, o + 0.12); B.strip.q(a, b, c, d, 1, 1); }
  }
  // wedge roof: top 17.8, white fascia, soffit rising from the glass head (15.6) to 17.2 at the outer edge; projects 2.8 m E and 3.2 m S (prow)
  { const oE = 2.8, oS = 3.2, prow = isect(P2(fE, 0, oE), fE.e, P2(fS, 0, oS), fS.e);
    const A = P2(fE, LE + 0.25, oE), Cc = P2(fS, -1.0, oS), gN = P2(fE, LE + 0.25), gC = BOX_SE, gW = P2(fS, -1.0), D = P2(fS, -1.0, -12), E = P2(fE, LE + 0.25, -12);
    const poly = [A, prow, Cc, D, E];
    K.fillPoly(B.white, poly, ROOF_TOP, 0.5); K.fillPoly(F.white, poly, ROOF_TOP, 0.5);
    for (const [g0, g1, o0, o1] of [[gN, gC, A, prow], [gC, gW, prow, Cc]]) for (const bf of [B.soffit, F.white]) bf.q(v3(g0, GLASS_TOP), v3(g1, GLASS_TOP), v3(o1, SOFFIT_OUT), v3(o0, SOFFIT_OUT), 1, 1);
    for (const [a, b, y0] of [[A, prow, SOFFIT_OUT], [prow, Cc, SOFFIT_OUT], [Cc, gW, GLASS_TOP], [gW, D, GLASS_TOP], [D, E, GLASS_TOP], [E, gN, GLASS_TOP], [gN, A, GLASS_TOP]]) { K.wallQ(B.white, a, b, y0, ROOF_TOP); K.wallQ(F.white, a, b, y0, ROOF_TOP); }
    for (const [g, o] of [[gN, A], [gW, Cc]]) B.white.tri(v3(g, GLASS_TOP), v3(o, SOFFIT_OUT), v3(o, ROOF_TOP), [0, 0], [1, 0], [1, 1]);
    for (const [a, b] of [[A, prow], [prow, Cc]]) K.wallQ(B.coping, a, b, ROOF_TOP, ROOF_TOP + 0.08);
    // soffit panel joints (photo: long white panels)
    for (let t = 0.1; t < 0.95; t += 0.1) { const p0 = [gN[0] + (gC[0] - gN[0]) * t, gN[1] + (gC[1] - gN[1]) * t], p1 = [A[0] + (prow[0] - A[0]) * t, A[1] + (prow[1] - A[1]) * t]; const n0 = [p0[0] + 0.03, p0[1]], n1 = [p1[0] + 0.03, p1[1]]; B.coping.q(v3(p0, GLASS_TOP - 0.01), v3(n0, GLASS_TOP - 0.01), v3(n1, SOFFIT_OUT - 0.01), v3(p1, SOFFIT_OUT - 0.01), 1, 1); }
  }
  K.quad(F.fbox, fE, 0, GF, LE, GLASS_TOP); K.quad(F.fbox, fS, 0, GF, LS, GLASS_TOP); K.quad(F.fglaz, fEr, 0, 0, LE, GF); K.quad(F.fglaz, fSr, 0, 0, LS, GF);

  // ---------- connector canopy to the Aquatic Center entrance (OSM way/936947563; architect photo "plaza and connector canopy") ----------
  { const x0 = -778.5, x1 = -752.9, zO = -148.0, zI = -143.6, y0 = 3.45, y1 = 3.9;
    K.box(B.white, x0, y0, zO, x1, y1, zI, 0.5); K.box(F.white, x0, y0, zO, x1, y1, zI, 0.5);
    for (const [a, b] of [[[x0, zO - 0.02], [x1, zO - 0.02]], [[x0 - 0.02, zI], [x0 - 0.02, zO]]]) K.wallQ(B.steel, a, b, y0 + 0.05, y1 + 0.02);
    for (let x = x0 + 0.8; x < x1 - 0.5; x += 6.35) { K.cyl(B.steel, x, zO + 0.6, 0.11, 0, y0, 10); K.cyl(B.steel, x, zO + 0.6, 0.2, 0, 0.08, 10); }
    { const a = -768.6, b = -754.6, sy0 = y1, sy1 = y1 + 0.85, zf = zO + 0.25; K.box(B.frame, a, sy0, zf, b, sy1, zf + 0.2, 0.5); B.wsign.q([b, sy0 + 0.04, zf - 0.01], [a, sy0 + 0.04, zf - 0.01], [a, sy1 - 0.04, zf - 0.01], [b, sy1 - 0.04, zf - 0.01], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]); }
    for (let x = x0 + 0.6; x < x1 - 0.3; x += 0.9) K.box(B.white, x, y0 - 0.12, zO + 0.1, x + 0.08, y0, zI - 0.1, 0.5); // slatted soffit (trellis canopy)
    for (let x = x0 + 2; x < x1 - 1; x += 3.2) B.strip.q([x - 0.12, y0 - 0.005, -146.0], [x + 0.12, y0 - 0.005, -146.0], [x + 0.12, y0 - 0.005, -145.76], [x - 0.12, y0 - 0.005, -145.76], 1, 1);
  }

  // ---------- site ----------
  const C = [-712, -131];
  const W_PLAZA = [[-812, -190], [-806, -199], [-790, -203], [-772, -205.5], [-746.6, -205.5], [-747.4, -187.3], [-758.6, -184.9], [-752.5, -157], [-755.6, -158], [-753.3, -148.3], [-778.6, -148.2], [-778.6, -143.6], [-805, -143.6], [-813, -150], [-816, -165], [-814, -174]];
  K.paths(data, C, 125, { skip: (p) => p.hw === 'pedestrian' && p.points.every(([x, z]) => Math.hypot(x - RB[0], z - RB[1]) < 16) });
  const cxRoad = (z) => -644 - (z + 130) / 15; // m: Jischke Dr centre line near the entrance
  // east entrance plaza (square slabs) + sidewalk strip along Jischke Dr
  const E_PLAZA = [[-651.4, -92], [cxRoad(-170) - 6.4, -170], [-665.8, -170], [-665.6, -164.1], P2(fE, LE, -REC), P2(fE, rs1, -REC), P2(fE, rs1, 0), P2(fE, rs0, 0), P2(fE, rs0, -REC), P2(fE, 0, -REC), [-655.3, -128.5], [-660.2, -128.5], [-660.2, -92]];
  K.fillPoly(B.pave, E_PLAZA, 0.06, 1 / 6); K.fillPoly(F.pave, E_PLAZA, 0.06, 1 / 6);
  { const sw = [[cxRoad(-60) - 4.8, -60], [cxRoad(-230) - 4.8, -230]]; K.ribbon(B.walk, [[sw[0][0] - 1.0, sw[0][1]], [sw[1][0] - 1.0, sw[1][1]]], 2.2, 0.065, 1 / 4); K.ribbon(B.curb, [[sw[0][0] + 0.2, sw[0][1]], [sw[1][0] + 0.2, sw[1][1]]], 0.3, 0.14, 0.5); }
  for (const zc of [-130, -145]) { const cx = cxRoad(zc); for (let x = cx - 4.5; x < cx + 4.3; x += 1.2) K.fillPoly(B.mark, [[x, zc - 1.6], [x + 0.6, zc - 1.6], [x + 0.6, zc + 1.6], [x, zc + 1.6]], 0.075, 1); }
  // planters with junipers + low precast seat walls (east photos)
  const planter = (x0, z0, x1, z1, hgt = 0.45) => {
    K.box(B.precast, x0, 0, z0, x1, hgt, z1, 0.5); K.fillPoly(B.mulch, [[x0 + 0.2, z0 + 0.2], [x1 - 0.2, z0 + 0.2], [x1 - 0.2, z1 - 0.2], [x0 + 0.2, z1 - 0.2]], hgt + 0.02, 0.5);
    for (let z = z0 + 0.8; z < z1 - 0.6; z += 1.1) for (let x = x0 + 0.8; x < x1 - 0.5; x += 1.2) K.shrubs([[x + (K.R() - 0.5) * 0.4, z]], 0.62, 0.7);
  };
  for (const r of [[-653.2, -142.2, -650.2, -131.8], [-654.0, -159.5, -650.8, -150]]) planter(...r);
  for (const [x, z] of [[-656.0, -147], [-657.3, -152]]) K.box(B.precast, x - 0.4, 0, z - 1.6, x + 0.4, 0.46, z + 1.6, 0.5);
  // SE lawn terrace: grass bed in front of the glazed wing, sloping concrete wall rising to the south (architect "view from southeast")
  { const xa = -667.0, xb = -660.2, za = -126, zb = -93, hS = 0.95, hN = 0.2, yAt = (z) => hN + ((z - za) / (zb - za)) * (hS - hN);
    for (let i = 0; i < 6; i++) { const z0 = za + ((zb - za) * i) / 6, z1 = za + ((zb - za) * (i + 1)) / 6; B.lawn.q([xb - 0.3, yAt(z0) - 0.06, z0], [xa, yAt(z0) - 0.06, z0], [xa, yAt(z1) - 0.06, z1], [xb - 0.3, yAt(z1) - 0.06, z1], 1, 1, [[0, z0 / 3], [2.2, z0 / 3], [2.2, z1 / 3], [0, z1 / 3]]); }
    B.curb.q([xb, 0, za], [xb, 0, zb], [xb, hS, zb], [xb, hN, za], 1, 1); B.curb.q([xb - 0.3, hN, za], [xb - 0.3, hS, zb], [xb - 0.3, 0, zb], [xb - 0.3, 0, za], 1, 1);
    B.curb.q([xb - 0.3, hN, za], [xb, hN, za], [xb, hS, zb], [xb - 0.3, hS, zb], 1, 1);
    K.box(B.curb, xa, 0, zb, xb, hS, zb + 0.3, 0.5); K.shrubs([[-664, -97], [-662.5, -99], [-665.5, -101]], 0.6, 0.8);
  }
  // west plaza: square-slab paving, roundabout (asphalt ring, raised paved island with curb), north + west legs, accessible stalls on the service drive
  K.fillPoly(B.wpave, W_PLAZA, 0.06, 1 / 5); K.fillPoly(F.pave, W_PLAZA, 0.06, 1 / 6); // fl-029: light broom-finished concrete panels
  { const N = 48, ring = (r, i) => [RB[0] + Math.cos((i / N) * 6.2832) * r, RB[1] + Math.sin((i / N) * 6.2832) * r];
    for (let i = 0; i < N; i++) { const a0 = ring(RB_IN, i), a1 = ring(RB_IN, i + 1), b0 = ring(RB_OUT, i), b1 = ring(RB_OUT, i + 1);
      for (const bf of [B.asph, F.asph]) bf.q(v3(a0, 0.075), v3(b0, 0.075), v3(b1, 0.075), v3(a1, 0.075), 1, 1, [[a0[0] / 4, a0[1] / 4], [b0[0] / 4, b0[1] / 4], [b1[0] / 4, b1[1] / 4], [a1[0] / 4, a1[1] / 4]]);
      const c0 = ring(RB_OUT + 0.3, i), c1 = ring(RB_OUT + 0.3, i + 1); B.curb.q(v3(b0, 0.15), v3(c0, 0.15), v3(c1, 0.15), v3(b1, 0.15), 1, 1); K.wallQ(B.curb, b1, b0, 0.07, 0.15);
      K.wallQ(B.curb, a0, a1, 0.07, 0.2);
      if (i % 2 === 0) { const m0 = ring(RB_IN + 0.35, i), m1 = ring(RB_IN + 0.35, i + 1), m2 = ring(RB_IN + 0.47, i + 1), m3 = ring(RB_IN + 0.47, i); B.mark.q(v3(m0, 0.08), v3(m1, 0.08), v3(m2, 0.08), v3(m3, 0.08), 1, 1); }
    }
    const isl = Array.from({ length: N }, (_, i) => ring(RB_IN, i)); K.fillPoly(B.pave, isl, 0.2, 1 / 6); K.fillPoly(F.pave, isl, 0.2, 1 / 6);
    K.ribbon(B.asph, [[-795.4, -197], [-798.2, -210], [-800.4, -224], [-801.4, -231]], 8, 0.075, 0.25); K.ribbon(F.asph, [[-795.4, -197], [-801.4, -231]], 8, 0.075, 0.25);
    K.ribbon(B.asph, [[-810.5, -180], [-842, -180]], 7.4, 0.075, 0.25);
    for (const [pts, w] of [[[[-792.5, -197.5], [-797.6, -224]], 0.3], [[[-798.6, -197], [-804.8, -228]], 0.3], [[[-810, -176.2], [-842, -176.2]], 0.3], [[[-810, -183.8], [-842, -183.8]], 0.3]]) K.ribbon(B.curb, pts, w, 0.15, 0.5);
    // accessible stalls + hatched aisles south of the service drive (ortho: blue hatching, z -229..-223 in OSM frame)
    K.fillPoly(B.asph, [[-793, -229.6], [-751, -229.6], [-751, -223.4], [-793, -223.4]], 0.075, 0.25);
    for (let x = -792, k = 0; x < -752; x += 2.6, k++) { K.fillPoly(B.mark, [[x - 0.06, -229.6], [x + 0.06, -229.6], [x + 0.06, -223.6], [x - 0.06, -223.6]], 0.08, 1); if (k % 2) for (let z = -229; z < -224; z += 0.9) K.fillPoly(B.bluepaint, [[x + 0.3, z], [x + 2.3, z + 0.6], [x + 2.3, z + 0.75], [x + 0.3, z + 0.15]], 0.08, 1); else K.fillPoly(B.bluepaint, [[x + 0.9, -225.6], [x + 1.7, -225.6], [x + 1.7, -224.8], [x + 0.9, -224.8]], 0.08, 1); }
    K.ribbon(B.curb, [[-793, -223.2], [-751, -223.2]], 0.3, 0.15, 0.5);
  }
  { const UC = [[-805, -143.7], [-778.6, -143.7], [-778.6, -148.3], [-753.3, -148.3], [-752.6, -141.2], [-760, -141.2], [-760, -142.6], [-781, -142.6], [-781, -141.6], [-805, -141.6]]; K.fillPoly(B.wpave, UC, 0.06, 1 / 5); K.fillPoly(F.pave, UC, 0.06, 1 / 6); } // paving under the connector canopy to the Aquatic Center wall
  // concrete bench-planters: 0.5 m precast seat block + gravel bed with junipers (west plaza photos), yaw from the ortho
  const benchPlanter = (x, z, a, len = 6.4) => {
    const c = Math.cos(a), s = Math.sin(a), at = (u, v) => [x + c * u - s * v, z + s * u + c * v];
    K.obox(B.precast, x, z, a, len / 2, 0.42, 0.06, 0.5);
    const g = at(0, 1.25); K.obox(B.curb, g[0], g[1], a, len / 2, 0.85, 0.06, 0.22);
    K.fillPoly(B.gravel, [at(-len / 2 + 0.1, 0.5), at(len / 2 - 0.1, 0.5), at(len / 2 - 0.1, 2.0), at(-len / 2 + 0.1, 2.0)], 0.225, 1 / 2);
    for (let u = -len / 2 + 0.9; u < len / 2 - 0.6; u += 1.5) { const p = at(u + (K.R() - 0.5) * 0.5, 1.25 + (K.R() - 0.5) * 0.4); K.shrubs([p], 0.48, 0.55); }
  };
  for (const [x, z, a] of [[-797, -183, 0.25], [-786.5, -186, 0.25], [-800.5, -172.5, 0.25], [-790, -175.5, 0.25], [-794, -166.5, 0.25], [-783, -176, 0.25]]) benchPlanter(x, z, a);
  for (const [x, z, len] of [[-783.6, -153.4, 9], [-795.2, -152.8, 8]]) benchPlanter(x, z, 0, len); // fl-029: long bench planters facing the connector canopy
  for (const [x, z, a] of [[-770.5, -199.5, 0.45], [-764, -196, 0.45], [-767.5, -168, 0.3], [-765, -161, 0.3], [-771.5, -154.5, 0.3], [-806.5, -158, 0.3], [-812, -166, 0.35]]) benchPlanter(x, z, a, 5.6);
  // planting strip along the west curtain wall
  { const a = [-758.0, -184.0], b = [-752.6, -159.6], d = [b[0] - a[0], b[1] - a[1]], L = Math.hypot(...d), n = [-d[1] / L, d[0] / L]; const off = (p, k) => [p[0] - n[0] * k, p[1] - n[1] * k];
    K.fillPoly(B.mulch, [off(a, 0.3), off(b, 0.3), off(b, 2.3), off(a, 2.3)], 0.08, 0.5); K.ribbon(B.curb, [off(a, 2.45), off(b, 2.45)], 0.3, 0.2, 0.5);
    for (let t = 0.04; t < 0.98; t += 0.055) { const p = off([a[0] + d[0] * t, a[1] + d[1] * t], 1.2 + (K.R() - 0.5) * 0.6); K.shrubs([p], 0.5, 0.75); }
  }
  // black shoebox poles (photos: tall slim poles on both plazas)
  const pole = (x, z, h = 7.6, yaw = 0) => { K.cyl(B.iron, x, z, 0.1, 0, h, 8, 0.07); K.cyl(B.iron, x, z, 0.2, 0, 0.5, 8, 0.16); const c = Math.cos(yaw), s = Math.sin(yaw); K.obox(B.iron, x + c * 0.25, z + s * 0.25, yaw, 0.55, 0.16, h - 0.12, h + 0.1); K.obox(B.strip, x + c * 0.3, z + s * 0.3, yaw, 0.42, 0.11, h - 0.13, h - 0.12); };
  for (const [x, z] of [[-650.9, -100], [-650.9, -122], [-651.1, -165], [-651.3, -185]]) pole(x, z, 7.6, Math.PI);
  for (const [x, z, a] of [[-791, -199.8, 1.57], [-769.3, -184, 3.14], [-812.6, -178, 0], [-774, -162, 2.5], [-800, -158, 1.0], [-761.5, -150.5, 3.14], [-760, -201, 1.57], [-790, -150.5, -1.57], [-779.8, -201.5, 1.2]]) pole(x, z, 6.8, a);
  // bike racks + bikes + repair station by the north end of the east plaza (photos: bikes along Jischke Dr)
  const racks = [], bikes = [];
  for (let z = -184; z <= -171; z += 1.0) { racks.push([-653.4, z]); if (K.R() < 0.55) bikes.push({ x: -653.35, z, yaw: Math.PI / 2, color: new Color().setHSL(K.R(), 0.45, 0.3) }); }
  for (let x = -748, i = 0; i < 12; x -= 1.0, i++) { racks.push([x, -207.5, 0]); if (K.R() < 0.5) bikes.push({ x, z: -207.45, yaw: 0, color: new Color().setHSL(K.R(), 0.4, 0.32) }); }
  for (const [x, z, a = Math.PI / 2] of racks) K.rack(x, z, a);
  const inst = (proto, items) => {
    const out = [], Qn = new Quaternion(), Eu = new Euler(), Mx = new Matrix4(), Pv = new Vector3(), Sv = new Vector3();
    for (const [key, geos] of Object.entries(proto)) {
      const geo = mergeGeometries(geos.map((g) => { const c = g.index ? g.toNonIndexed() : g.clone(); for (const a of Object.keys(c.attributes)) if (!['position', 'normal', 'uv'].includes(a)) c.deleteAttribute(a); if (!c.attributes.uv) c.setAttribute('uv', new Float32BufferAttribute(new Float32Array(c.attributes.position.count * 2), 2)); return c; }));
      const m = new InstancedMesh(geo, MATS[key](), items.length); m.castShadow = m.receiveShadow = true;
      items.forEach((it, i) => { Eu.set(0, it.yaw || 0, 0); Qn.setFromEuler(Eu); Mx.compose(Pv.set(it.x, it.y ?? 0, it.z), Qn, Sv.setScalar(it.s || 1)); m.setMatrixAt(i, Mx); if (key === 'tint') m.setColorAt(i, it.color || new Color(0x884422)); });
      m.instanceMatrix.needsUpdate = true; out.push(m);
    }
    return out;
  };
  K.extraNear.add(...inst(PROTO.bike, bikes), ...inst(PROTO.repair, [{ x: -654.9, z: -166.1, yaw: Math.PI / 2 }]), ...inst(PROTO.bin, [{ x: -657.6, z: -133 }, { x: -770, z: -151 }]), ...inst(PROTO.recycle, [{ x: -657.6, z: -134 }]));

  // trees: OSM/LiDAR trees in the module's ground (the loader removes region trees there), none on the entrance plaza or the carriageways
  const solids = zones.map((z) => ({ poly: z.poly, topY: z.k === 'M' ? ROOF_TOP : z.k === 'S' ? 14.5 : z.h }));
  const bbs = zones.map((z) => z.poly.reduce((b, [x, zz]) => [Math.min(b[0], x), Math.min(b[1], zz), Math.max(b[2], x), Math.max(b[3], zz)], [1e9, 1e9, -1e9, -1e9]));
  const clear = [W_PLAZA, E_PLAZA];
  const ours = (x, z) => bbs.some((b) => x > b[0] - 0.8 && x < b[2] + 0.8 && z > b[1] - 0.8 && z < b[3] + 0.8) || clear.some((c) => K.inPoly(x, z, c));
  const TSP = ['oak', 'maple', 'linden', 'oak', 'linden', 'maple'];
  const trees = data.trees.filter(([x, z]) => ours(x, z) && !K.inPoly(x, z, RING) && !K.inPoly(x, z, AQ) && !(x > -668 && z > -172 && z < -86) && !(Math.hypot(x - RB[0], z - RB[1]) > RB_IN - 1 && Math.hypot(x - RB[0], z - RB[1]) < RB_OUT + 1) && !(z > -235 && z < -223 && x > -805 && x < -745)).map(([x, z, sp], i) => [x, z, sp || TSP[i % TSP.length]]); // explicit species: summer green, no early-turning accents
  // ---------- east atrium interior (lib/cordova-interior.js): eager colliders / lights, lazy meshes ----------
  // (s, d) frame of the glass box: s along fE from the SE corner, d in from the upper glass line
  const sd = (p) => { const x = p[0] - BOX_SE[0], z = p[1] - BOX_SE[1]; return [x * fE.e[0] + z * fE.e[1], x * fE.e[1] - z * fE.e[0]]; };
  const cols = [[0.8, 0.9], [9.4, 0.9], [18.6, 0.9], [27.6, 0.9], (() => { const p = fS.P(LS - 5.5, 0, -0.9); return sd([p[0], p[2]]); })()];
  const int = cordovaInterior({ brick: K.M.brick, ctx: { origin: BOX_SE, e: fE.e, LE1, rs0, rs1, cols } });
  // zone M is hollowed around the atrium: the box's slabs over the recessed storefronts, the ground block north of the lobby,
  // the roof above the ceiling; the old building beyond the gym glass (d >= 16) stays one solid prism
  const clipH = (poly, f) => { const o = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], fa = f(a), fb = f(b); if (fa >= 0) o.push(a); if ((fa >= 0) !== (fb >= 0)) { const t = fa / (fa - fb); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return o; };
  const cut = (poly, ...fs) => fs.reduce((p, f) => (p.length > 2 ? clipH(p, f) : p), poly);
  const fd = (v) => (p) => sd(p)[1] - v, fsv = (v) => (p) => sd(p)[0] - v, fz = (v) => (p) => p[1] - v, fx = (v) => (p) => p[0] - v, ng = (f) => (p) => -f(p);
  const zM = zones.find((z) => z.k === 'M').poly, nd = ng(fd(16)), ns = ng(fsv(LE1)), SLAB0 = 4.95, SLAB1 = 6.05, CEIL_M = 15.45;
  const mPieces = [
    [cut(zM, fd(16)), {}],
    [cut(zM, nd, fsv(LE1)), {}],
    [cut(zM, nd, ns, fz(-128.5)), {}],
    [cut(zM, nd, ns, ng(fz(-128.5)), fz(-130.5), fx(-666.6)), { baseY: SLAB0, topY: SLAB1, noNav: true }],
    [cut(zM, nd, ns, ng(fz(-128.5)), fz(-130.5), ng(fx(-666.6))), { topY: SLAB1 }],
    [cut(zM, ng(fd(2)), ng(fz(-130.5)), ng(fsv(rs0))), { baseY: SLAB0, topY: SLAB1, noNav: true }],
    [cut(zM, ng(fd(2)), ng(fz(-130.5)), fsv(rs1), ns), { baseY: SLAB0, topY: SLAB1, noNav: true }],
    [cut(zM, fd(2), nd, fsv(30.2), ns, ng(fz(-130.5))), { topY: SLAB1 }],
    [cut(zM, nd, ns, ng(fz(-128.5))), { baseY: CEIL_M, topY: ROOF_TOP, noNav: true }],
  ].filter(([p]) => p.length > 2).map(([poly, o]) => ({ poly, topY: ROOF_TOP, ...o }));
  const allSolids = [...solids.filter((s) => s.poly !== zM), ...mPieces, ...int.solids];

  B.heroGlass = heroBuf; B.fk = fkBuf; // (on the kit's buffer table: finish() meshes them with the rest)
  const out = K.finish({ solids: allSolids, centre: C, trees, stats: {} });
  const nearG = out.group.getObjectByName('cordova-near');
  const byMat = (m) => nearG.children.filter((c) => c.isMesh && c.material === m);
  const heroMeshes = byMat(heroMat), ebMeshes = byMat(K.M.ebglass), fkMeshes = byMat(fkMat);
  for (const m of [...heroMeshes, ...ebMeshes, ...fkMeshes]) m.castShadow = false;
  for (const m of heroMeshes) m.renderOrder = 2;
  for (const l of int.lights) nearG.add(l); // ride the module lift, hide with the near set
  let clearOn = false;
  out.update = () => { // atrium shown (the loader owns its visibility): clear glass, no fake interior
    const on = !!(int.group && int.group.visible && int.group.parent);
    if (on === clearOn) return;
    clearOn = on;
    for (const m of heroMeshes) m.material = on ? heroClear : heroMat;
    for (const m of ebMeshes) m.material = on ? ebClear : K.M.ebglass;
    for (const m of fkMeshes) m.visible = !on;
  };
  Object.assign(out, { boxes: int.boxes, interiorBoxes: int.interiorBoxes, lights: int.lights, navOpen: int.navOpen, interior: int.interior });
  out.stats.interiorLights = int.lights.length;
  out.clear = clear;
  out.replaces = ['way/128488703', 'way/936947563'];
  out.view = { x: -622, z: -150, yaw: 1.77 };
  return out;
}
