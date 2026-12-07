// Neil Armstrong Hall of Engineering (ARMS, OSM way/117146481; HOK + RATIO, opened 2007), generated in code. Team alt/academic-eng.
// build(G, zone) -> { id, replaces, group, solids, clear, view, terrainAware, update, stats }.
// Plan (OSM ring, campus frame, north = -z): a 4-storey brick bar (~150 x 30 m) on a WSW-ENE diagonal, a 3-storey west wing with a
// curved west face (Kirk Plaza side) and a 3-storey SE wing, both with a glazed top floor under a champagne metal cornice. The NW
// corner of the bar is a full-height glass atrium under the copper-red "prow": the roof frame is a parallelogram of 4.5 m wide
// sloping bands (NW tip ~27 m, SE tip ~26 m, low corners ~19.5 m) with an "A" hole at each tip showing a red-orange plane and a
// raking strut. NW of the atrium the prow overhangs Kirk Plaza (multicolour brick pavers, the Armstrong statue, raised planters,
// the elliptical trajectory inlay and boot prints). The courtyard face of the bar is a curtain wall with sunshade blades and a
// bosque of honey locusts in a dark raised planter; the SE corner is a glass stair block with bike racks.
// References: reference/alt/arms/ (Commons/Flickr/Purdue photos, see sources.txt), Esri ortho (scratch only), OSM footprint.
import { Group, ShapeUtils, Vector2 } from 'three';
import { buildWalkTrees } from '../env/trees.js';
import { Buf, fillPoly, ribbon, std, tex, rng } from './lib/common.js';
import { canvasTex, makeFace, fRevS, fRevY, fBox, rBox, tube, vCyl, blob, lodPump, sumTris } from './lib/g7-extras-kit.js';
import { pbr } from './lib/g5-farwest-kit.js';
import { parallaxGlassMaterial } from './lib/glass.js';
import { armsInterior } from './lib/alt-academic-eng-int-arms.js';
import { armsGeo } from './lib/alt-academic-eng-int-arms-geo.js';
import { fetchAhead } from '../hifi/ahead.js';

const STATUE = import.meta.glob('./lib/alt-academic-eng-arms-statue.js');
const AHEAD_BASE = (import.meta.env?.BASE_URL ?? '/') + 'campus/'; // lib/common.js BASE
/**
 * The statue's two models, asked for when the builds start (hifi/ahead.js) rather than when this build reaches the statue.
 * The addresses are the ones lib/alt-academic-eng-arms-statue.js loads: its code only arrives after the builds, too late to ask it.
 */
export function ahead() {
  if (!STATUE['./lib/alt-academic-eng-arms-statue.js']) return;
  for (const f of ['statue.glb', 'statue-far.glb']) fetchAhead(AHEAD_BASE + 'hifi/arms/' + f);
}
const ID = 'arms';
const C = [-75, -405], FAR = 250;
const FL = [0, 4.8, 9.2, 13.6]; // bar floor lines
const BAR_TOP = 18.0, WING_TOP = 15.0;
const BANDS = [[0, 0.6], [4.6, 4.9], [17.4, 18.0]];
const P = {
  L: [-146.3, -432.7], K: [-141.9, -432.6], J: [-69.6, -430.7], I: [-17.1, -428.7], H: [1.9, -402.0], G: [3.5, -399.5], E: [-2.8, -397.7],
  D: [-4.4, -397.8], C: [-27.5, -378.6], B: [-44.2, -398.8], A: [-122.1, -401.1], X: [-113.8, -391.1], W: [-118.1, -387.9], V: [-128.0, -374.7],
  U: [-132.8, -377.1], T: [-134.4, -375.7], S: [-151.0, -395.8], R: [-158.5, -405.0], Q: [-156.4, -406.8], PP: [-157.2, -407.8], O: [-145.3, -417.4],
  M: [-157.3, -432.7], Z: [-135.2, -401.5], Gp: [3.5, -398.5],
};
// roof frame: heights of the parallelogram corners (top of the slab) and slab thickness
// the bands run flat just above the parapet and kick up over the last ~RK m to each tip (photos: steep red soffit triangle over the atrium)
const HM = 34.0, HG = 29.0, HB = 19.2, RK = 28, SLAB = 0.6, BANDW = 4.5, CUT_M = 10, CUT_G = 5, ATR_TOP = 16.6; // atrium glass stops at ATR_TOP (photos: level with the wing cornice) under a light cap band to the bar top; the "A" hole opens above it
const STATUE_AT = { x: -150.1, z: -429.4, yaw: -2.46 }; // in front of the atrium glass by the wing corner, facing out square to the wing's Kirk face (photos add7fe, dadc9b)

const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const at = (a, b, t) => { const d = sub(b, a), l = Math.hypot(d[0], d[1]); return [a[0] + (d[0] / l) * t, a[1] + (d[1] / l) * t]; };
function arcPts(a, b, bulge, n) { // quadratic arc from a to b bowing west by `bulge`, interior points only
  const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], d = sub(b, a), L = Math.hypot(d[0], d[1]);
  let nx = -d[1] / L, nz = d[0] / L; if (nx > 0) { nx = -nx; nz = -nz; }
  const c = [m[0] + nx * bulge * 2, m[1] + nz * bulge * 2], out = [];
  for (let i = 1; i < n; i++) { const t = i / n, u = 1 - t; out.push([u * u * a[0] + 2 * t * u * c[0] + t * t * b[0], u * u * a[1] + 2 * t * u * c[1] + t * t * b[1]]); }
  return out;
}
const BAR = [P.L, P.K, P.J, P.I, P.H, P.G, P.E, P.D, P.B, P.A, P.Z, P.O];
const WCHAIN = [P.O, P.PP, P.Q, P.R, ...arcPts(P.R, P.S, 2.5, 6), P.S, P.T, P.U, P.V, P.W, P.X, P.A];
const WRING = [...WCHAIN, P.Z];
const CB = at(P.C, P.B, 1.5), CD = at(P.C, P.D, 1.5);
const SCHAIN = [P.D, CD, CB, P.B];
const SRING = SCHAIN;

// offset a closed ring inward by d (mitred; negative = outward)
function inset(ring, d) {
  const n = ring.length, F = ring.map((a, i) => makeFace(a, ring[(i + 1) % n], ring));
  return ring.map((_, i) => {
    const f0 = F[(i - 1 + n) % n], f1 = F[i];
    const p0 = [f0.A[0] - f0.n[0] * d, f0.A[1] - f0.n[1] * d], p1 = [f1.A[0] - f1.n[0] * d, f1.A[1] - f1.n[1] * d];
    const den = f0.u[0] * f1.u[1] - f0.u[1] * f1.u[0]; if (Math.abs(den) < 1e-6) return p1;
    const t = ((p1[0] - p0[0]) * f1.u[1] - (p1[1] - p0[1]) * f1.u[0]) / den;
    return [p0[0] + f0.u[0] * t, p0[1] + f0.u[1] * t];
  });
}
// face with a flag telling whether its natural quad winding (s0->s1, y up) faces inward
function face(A, B, ring) {
  const f = makeFace(A, B, ring);
  f.flip = -f.u[1] * f.n[0] + f.u[0] * f.n[1] < 0;
  return f;
}
// open chain helpers: per-segment outward normals, mitred offsets
const chainN = (pts, ring) => pts.slice(0, -1).map((a, i) => makeFace(a, pts[i + 1], ring).n);
function offChain(pts, N, d) {
  return pts.map((p, i) => {
    if (i === 0) return [p[0] + N[0][0] * d, p[1] + N[0][1] * d];
    if (i === pts.length - 1) return [p[0] + N[i - 1][0] * d, p[1] + N[i - 1][1] * d];
    const a = N[i - 1], b = N[i], k = d / (1 + a[0] * b[0] + a[1] * b[1]);
    return [p[0] + (a[0] + b[0]) * k, p[1] + (a[1] + b[1]) * k];
  });
}
function dens(ring, step) { // closed ring densified to segments <= step
  const out = [];
  ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let k = 0; k < n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); });
  return out;
}

// ---------------------------------------------------------------- textures
function seamTex() { // copper-red standing-seam roof of the frame, tile 4 x 4 m, seams every 0.5 m
  return canvasTex(512, 512, (g, w, h) => {
    const R = rng(31); g.fillStyle = '#7c3226'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { const v = R(); g.fillStyle = `rgba(${v < 0.5 ? '40,10,5' : '190,110,80'},.06)`; g.fillRect(R() * w, R() * h, 4 + R() * 30, 2 + R() * 6); }
    for (let k = 0; k < 8; k++) { const x = k * 64; g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, 0, 3, h); g.fillStyle = 'rgba(255,190,150,.28)'; g.fillRect(x + 3, 0, 3, h); }
  });
}
function soffitTex() { // underside: smooth maroon panels 3 x 1.5 m with dark joints (tile 6 x 6 m, aligned to the NW prow axis)
  return canvasTex(512, 512, (g, w, h) => {
    const R = rng(37); g.fillStyle = '#9a4232'; g.fillRect(0, 0, w, h);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) { const v = R() * 0.14 - 0.07; g.fillStyle = v > 0 ? `rgba(255,200,170,${v})` : `rgba(0,0,0,${-v})`; g.fillRect(c * 256 + 3, r * 128 + 3, 250, 122); }
    g.fillStyle = 'rgba(25,6,3,.75)'; for (let r = 0; r <= 4; r++) g.fillRect(0, r * 128 - 3, w, 6); for (let c = 0; c <= 2; c++) g.fillRect(c * 256 - 3, 0, 6, h);
  });
}
function kirkTex() { // Kirk Plaza: light-grey poured concrete slabs ~1.33 m square with thin sawn joints (photos add7fe, 764715), tile 4 x 4 m
  return canvasTex(1024, 1024, (g, w, h) => {
    const R = rng(69); g.fillStyle = '#a9a9a5'; g.fillRect(0, 0, w, h);
    const n = 3, sw = w / n;
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) { // per-slab tone, a soft cure mottle
      const q = 0.95 + R() * 0.08; g.fillStyle = `rgb(${(182 * q) | 0},${(182 * q) | 0},${(178 * q) | 0})`; g.fillRect(k * sw, r * sw, sw, sw);
      for (let i = 0; i < 40; i++) { const v = R(); g.fillStyle = `rgba(${v < 0.5 ? '60,60,58' : '235,235,230'},.035)`; const rr = 10 + R() * 50; g.beginPath(); g.arc(k * sw + R() * sw, r * sw + R() * sw, rr, 0, Math.PI * 2); g.fill(); }
    }
    for (let i = 0; i < 9000; i++) { const v = R(); g.fillStyle = `rgba(${v < 0.5 ? '70,70,68' : '225,225,220'},.10)`; g.fillRect(R() * w, R() * h, 1.5, 1.5); } // aggregate speckle
    g.fillStyle = 'rgba(55,55,54,.6)'; for (let k = 0; k <= n; k++) { g.fillRect(k * sw - 1.5, 0, 3, h); g.fillRect(0, k * sw - 1.5, w, 3); }
    g.fillStyle = 'rgba(55,55,54,.35)'; g.save(); g.beginPath(); g.moveTo(0, h); g.lineTo(w, 0); g.lineWidth = 2.5; g.strokeStyle = 'rgba(55,55,54,.4)'; g.stroke(); g.restore(); // one diagonal control joint per tile (photo add7fe)
  });
}
function mulchTex() { return canvasTex(256, 256, (g) => { const R = rng(5); g.fillStyle = '#4a3326'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 1600; i++) { const v = R(); g.fillStyle = `rgb(${(60 + v * 50) | 0},${(40 + v * 30) | 0},${(28 + v * 20) | 0})`; g.fillRect(R() * 256, R() * 256, 2 + R() * 6, 1 + R() * 2); } }); }
function bootTex() { // a single boot print (Apollo overshoe tread) as a dark alpha decal, 0.14 x 0.33 m
  return canvasTex(128, 256, (g) => {
    g.clearRect(0, 0, 128, 256); g.fillStyle = 'rgba(70,66,60,0.9)';
    g.beginPath(); g.ellipse(64, 78, 50, 70, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(64, 196, 42, 52, 0, 0, Math.PI * 2); g.fill(); g.fillRect(30, 90, 68, 100);
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,0.75)';
    for (let y = 22; y < 248; y += 14) g.fillRect(10, y, 108, 5);
    g.globalCompositeOperation = 'source-over';
  }, { repeat: false });
}
const SIGNS = ['NEIL ARMSTRONG', 'HALL OF ENGINEERING', 'NEIL ARMSTRONG HALL OF ENGINEERING'];
function signTex() { // brushed-aluminium letters, one row per sign; returns { t, frac[] } (used width of each row)
  const frac = [];
  const t = canvasTex(2048, 384, (g, w) => {
    g.clearRect(0, 0, w, 384); g.textBaseline = 'alphabetic';
    SIGNS.forEach((s, r) => {
      let px = 104; g.font = `600 ${px}px "Arial Narrow", "Helvetica Neue", Arial, sans-serif`;
      let tw = g.measureText(s).width; if (tw > w - 8) { px = Math.floor((px * (w - 8)) / tw); g.font = `600 ${px}px "Arial Narrow", "Helvetica Neue", Arial, sans-serif`; tw = g.measureText(s).width; }
      const gr = g.createLinearGradient(0, r * 128, 0, r * 128 + 128); gr.addColorStop(0, '#f4f4f0'); gr.addColorStop(1, '#b9bab6'); g.fillStyle = gr;
      g.fillText(s, 2, r * 128 + 64 + px * 0.36); frac.push({ u: (tw + 4) / w, a: (tw + 4) / (px * 0.74) }); // aspect of cap-height box
    });
  }, { repeat: false });
  return { t, frac };
}
function farBarTex() { // one 3.6 m bay x 18.3 m of the brick bar
  return canvasTex(128, 640, (g, w, h) => {
    const y = (m) => h - (m / 18.3) * h, s = w / 3.6;
    g.fillStyle = '#7a3e33'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#cfc6b2'; for (const [a, b] of BANDS) g.fillRect(0, y(b), w, y(a) - y(b)); g.fillRect(0, 0, w, y(18.0));
    for (const f of FL) { g.fillStyle = '#d8d4c8'; g.fillRect((1.8 - 0.6) * s, y(f + 3.3), 1.2 * s, y(f + 0.85) - y(f + 3.3)); g.fillStyle = '#34404a'; g.fillRect((1.8 - 0.5) * s, y(f + 3.12), 1.0 * s, y(f + 0.97) - y(f + 3.12)); }
  });
}
function farWingTex() { // one 3.4 m bay x 15 m of a wing
  return canvasTex(128, 560, (g, w, h) => {
    const y = (m) => h - (m / 15) * h, s = w / 3.4;
    g.fillStyle = '#7a3e33'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#cfc6b2'; g.fillRect(0, y(0.6), w, y(0) - y(0.6)); g.fillRect(0, y(10.4), w, y(9.8) - y(10.4));
    g.fillStyle = '#3c5160'; g.fillRect(0, y(13.5), w, y(10.4) - y(13.5)); g.fillStyle = '#b9bdc0'; g.fillRect(0, y(13.5), 3, y(10.4) - y(13.5)); g.fillRect(w / 2, y(13.5), 3, y(10.4) - y(13.5));
    g.fillStyle = '#d6cab2'; g.fillRect(0, 0, w, y(13.5));
    for (const f of [1.0, 5.8]) { g.fillStyle = '#34404a'; g.fillRect((1.7 - 0.6) * s, y(f + 2.4), 1.2 * s, y(f) - y(f + 2.4)); }
  });
}
function farGlassTex(tint) { // one 1.5 m mullion bay x 18.3 m of curtain wall
  return canvasTex(64, 512, (g, w, h) => {
    const y = (m) => h - (m / 18.3) * h, gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, tint[0]); gr.addColorStop(1, tint[1]);
    g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#c3c7ca'; g.fillRect(0, 0, 4, h);
    for (const f of [4.8, 9.2, 13.6]) { g.fillStyle = '#2a2e33'; g.fillRect(0, y(f + 0.3), w, y(f - 0.3) - y(f + 0.3)); }
    g.fillStyle = '#d6cab2'; g.fillRect(0, 0, w, y(18.0));
  });
}

export async function build(G, zone) {
  const T = G?.terrain || null;
  const baseY = T?.footprintBaseY ? T.footprintBaseY(BAR) : 0;
  const SITE = [[-170, -438.5], [6, -435.5], [12, -404], [8, -396], [-8, -384], [-22, -372], [-40, -372], [-56, -378], [-68, -389], [-95, -390], [-112, -384], [-126, -371], [-138, -368], [-152, -385], [-163, -398], [-170, -408], [-175, -420], [-174, -432]];
  if (T?.flattenPoly) T.flattenPoly(SITE, baseY, 3);

  const POFF = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };
  const sign = signTex();
  const M = {
    brick: pbr('bricks085', { color: 0xc29282, ns: 0.9 }),
    stone: std({ map: tex('walk/walc/limestone-hifi.jpg'), color: 0xe9e2d2, roughness: 0.85 }),
    wfr: std({ color: 0xd9dad6, roughness: 0.5, metalness: 0.2 }), // window frames (white)
    alum: std({ color: 0xb4b8bc, roughness: 0.35, metalness: 0.7 }), // silver mullions, sunshades
    champ: std({ color: 0xe6dac0, roughness: 0.45, metalness: 0.15 }), // champagne cornice
    dark: std({ color: 0x2c3034, roughness: 0.5, metalness: 0.4 }), // spandrels, canopy band
    win: parallaxGlassMaterial({ color: 0x9cbfc2, room: [3.6, 4.4, 5.5], lit: 0.4, seed: 11, name: 'arms_win' }),
    cw: parallaxGlassMaterial({ color: 0xa6dcd6, room: [4.5, 4.4, 7], lit: 0.35, seed: 12, strength: 0.4, fresnel: 2.2, metalness: 0.5, envMapIntensity: 2.2, roughness: 0.03, name: 'arms_cw' }),
    atr: parallaxGlassMaterial({ color: 0xaadfd8, room: [9, 4.4, 16], lit: 0.45, seed: 13, strength: 0.38, fresnel: 2.2, metalness: 0.5, envMapIntensity: 2.2, roughness: 0.03, name: 'arms_atrium' }),
    seam: std({ map: seamTex(), roughness: 0.5, metalness: 0.35 }),
    soffit: std({ map: soffitTex(), roughness: 0.5, metalness: 0.2, emissive: 0x3a160e, emissiveIntensity: 0.6 }), // faint bounce from the plaza
    fascia: std({ color: 0x74301f, roughness: 0.45, metalness: 0.4 }),
    red: std({ color: 0xb4432c, roughness: 0.55, metalness: 0.2 }), // red-orange planes inside the "A" holes
    roof: std({ color: 0x9c9a94, roughness: 0.95 }),
    mech: std({ color: 0xa7abae, roughness: 0.6, metalness: 0.3 }),
    sign: std({ map: sign.t, emissiveMap: sign.t, emissive: 0x8c8c8c, transparent: true, alphaTest: 0.35, roughness: 0.3, metalness: 0.7, ...POFF }), // faint self-light so the brushed letters still read on the shaded face
    kirk: std({ map: kirkTex(), roughness: 0.9, ...POFF }),
    pav: std({ map: tex('hifi/walc/pavers.jpg'), roughness: 0.9, ...POFF }),
    conc: std({ map: tex('walk/concrete-albedo.jpg'), roughness: 0.95, ...POFF }),
    mulch: std({ map: mulchTex(), roughness: 1, ...POFF }),
    boot: std({ map: bootTex(), transparent: true, alphaTest: 0.3, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
    dkwall: std({ color: 0x3a3936, roughness: 0.8 }), // dark low planter walls (courtyard)
    gran: std({ color: 0x5a5b5c, roughness: 0.55, ...POFF }), // dark granite trajectory band
    shrub: std({ color: 0x4d6b2e, roughness: 0.9 }),
    grass: std({ color: 0x9c9a62, roughness: 0.95 }), // ornamental grasses
    black: std({ color: 0x1c1d1f, roughness: 0.5, metalness: 0.5 }),
    lamp: std({ color: 0xfff4d8, emissive: 0xfff0c8, emissiveIntensity: 0.6 }),
    bikeR: std({ color: 0x8e2a26, roughness: 0.5, metalness: 0.4 }),
    bikeB: std({ color: 0x2f4c78, roughness: 0.5, metalness: 0.4 }),
  };
  M.vAlum = M.alum; M.vDark = M.dark; M.vRoof = M.roof; // veil buckets: closed atrium doors + atrium roof (hidden while the interior is shown)
  const B = Object.fromEntries(Object.entries(M).map(([k, m]) => [k, new Buf(m)]));
  const FM = {
    fBar: std({ map: farBarTex(), roughness: 0.9 }), fWing: std({ map: farWingTex(), roughness: 0.9 }),
    fGlass: std({ map: farGlassTex(['#7fa3a8', '#557a80']), roughness: 0.25, metalness: 0.4 }),
    fAtr: std({ map: farGlassTex(['#8fb0b2', '#6e7e74']), roughness: 0.25, metalness: 0.3 }),
    fRoof: M.roof, fSeam: M.seam, fSoffit: M.soffit, fFascia: M.fascia, fRed: M.red,
  };
  const F = Object.fromEntries(Object.entries(FM).map(([k, m]) => [k, new Buf(m)]));
  const R = rng(1969);
  const KB = [1 / 1.9, 1 / 0.95, 0];

  // ---------------------------------------------------------------- facade primitives (face frame: s along, y up, o outward)
  const wq = (buf, f, s0, y0, s1, y1, o = 0, ku = 1, kv = 1, v0 = 0) => { // outward-wound quad
    const U0 = s0 * ku, U1 = s1 * ku, V0 = (y0 - v0) * kv, V1 = (y1 - v0) * kv;
    if (!f.flip) buf.q(f.P(s0, y0, o), f.P(s1, y0, o), f.P(s1, y1, o), f.P(s0, y1, o), 1, 1, [[U0, V0], [U1, V0], [U1, V1], [U0, V1]]);
    else buf.q(f.P(s1, y0, o), f.P(s0, y0, o), f.P(s0, y1, o), f.P(s1, y1, o), 1, 1, [[-U1, V0], [-U0, V0], [-U0, V1], [-U1, V1]]);
  };
  const holey = (buf, f, s0, s1, y0, y1, holes, k, o = 0) => {
    const hs = holes.filter((h) => h[3] > y0 && h[1] < y1 && h[2] > s0 && h[0] < s1);
    const xs = [...new Set([s0, s1, ...hs.flatMap((h) => [Math.max(s0, h[0]), Math.min(s1, h[2])])])].sort((a, b) => a - b);
    const ys = [...new Set([y0, y1, ...hs.flatMap((h) => [Math.max(y0, h[1]), Math.min(y1, h[3])])])].sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i++) for (let j = 0; j + 1 < ys.length; j++) {
      const cs = (xs[i] + xs[i + 1]) / 2, cy = (ys[j] + ys[j + 1]) / 2;
      if (hs.some((h) => cs > h[0] && cs < h[2] && cy > h[1] && cy < h[3])) continue;
      wq(buf, f, xs[i], ys[j], xs[i + 1], ys[j + 1], o, k[0], k[1], k[2]);
    }
  };
  const wall = (f, s0, s1, y0, y1, holes, bands) => { // brick with holes + proud cast-stone bands broken by the holes
    holey(B.brick, f, s0, s1, y0, y1, holes, KB);
    for (const [b0, b1] of bands) {
      if (b1 <= y0 || b0 >= y1) continue;
      let segs = [[s0, s1]];
      for (const h of holes.filter((q) => q[1] < b1 && q[3] > b0)) segs = segs.flatMap(([a, b]) => (h[2] <= a || h[0] >= b ? [[a, b]] : [[a, h[0]], [h[2], b]].filter(([p, q]) => q - p > 0.01)));
      for (const [a, b] of segs) { wq(B.stone, f, a, b0, b, b1, 0.04, 0.4, 0.4); fRevY(B.stone, f, a, b, b1, 0, 0.04); if (b0 > 0.01) fRevY(B.stone, f, a, b, b0, 0, 0.04); }
    }
  };
  const coping = (f, s0, s1, y) => fBox(B.stone, f, s0, s1, -0.35, 0.08, y, y + 0.3, 0.5);
  const punch = (f, s0, y0, s1, y1, dep = 0.2) => { // punched window: brick returns, stone sill + lintel, white frame + meeting rail
    fRevS(B.brick, f, s0, y0, y1, 0, -dep, 0.5); fRevS(B.brick, f, s1, y0, y1, 0, -dep, 0.5); fRevY(B.stone, f, s0, s1, y1, 0, -dep, 0.5);
    wq(B.win, f, s0, y0, s1, y1, -dep);
    const o = -dep + 0.03, t = 0.065, m = y0 + (y1 - y0) * 0.55;
    wq(B.wfr, f, s0, y0, s1, y0 + t, o); wq(B.wfr, f, s0, y1 - t, s1, y1, o); wq(B.wfr, f, s0, y0, s0 + t, y1, o); wq(B.wfr, f, s1 - t, y0, s1, y1, o);
    wq(B.wfr, f, s0, m - 0.035, s1, m + 0.035, o + 0.02);
    fBox(B.stone, f, s0 - 0.09, s1 + 0.09, -0.06, 0.07, y0 - 0.12, y0, 0.5);
    fBox(B.stone, f, s0 - 0.14, s1 + 0.14, -0.02, 0.03, y1, y1 + 0.32, 0.5);
  };
  const grid = (f, s0, s1, y0, y1, o) => { // glazing with mullion grid; o: buf, cols|mw, rows, heavy (dark floor-slab bands), dep, fin
    const dep = o.dep ?? 0.15, fin = o.fin ?? 0.16, n = o.cols ?? Math.max(1, Math.round((s1 - s0) / (o.mw ?? 1.5))), w = (s1 - s0) / n, mb = o.mul ?? B.alum, mt = o.mt ?? 0.05, hb = o.hb ?? 0.3;
    wq(o.buf, f, s0, y0, s1, y1, -dep);
    for (let i = 0; i <= n; i++) { const s = s0 + i * w; if ((o.skip || []).some(([a, b]) => s > a - mt && s < b + mt)) continue; fBox(mb, f, s - mt, s + mt, -dep, -dep + fin, y0, y1, 1); }
    for (const y of [y0, ...(o.rows || []), y1]) fBox(mb, f, s0, s1, -dep, -dep + fin * 0.7, y - mt, y + mt, 1);
    for (const y of o.heavy || []) {
      wq(B.dark, f, s0, y - hb, s1, y + hb, -dep + 0.012);
      for (const e of [y - hb, y + hb]) fBox(mb, f, s0, s1, -dep, -dep + fin * 0.8, e - mt, e + mt, 1);
    }
  };
  const leaves = (f, c, o, h = 2.4, n = 2, w = 0.92, bA = B.alum, bD = B.dark) => { // pair(s) of glass doors: frames + push bars (doors stay solid)
    const a0 = c - (n * w) / 2;
    for (let i = 0; i < n; i++) { const a = a0 + i * w; for (const s of [a, a + w]) fBox(bA, f, s - 0.045, s + 0.045, o - 0.02, o + 0.07, 0, h, 1); fBox(bD, f, a + 0.14, a + w - 0.14, o + 0.07, o + 0.11, 1.0, 1.05, 1); }
    fBox(bA, f, a0, a0 + n * w, o - 0.02, o + 0.07, h - 0.05, h + 0.06, 1); fBox(bA, f, a0, a0 + n * w, o - 0.02, o + 0.07, 0, 0.12, 1);
  };
  const tallBay = (f, c, y0 = 0.8, y1 = 8.6, w = 1.45) => {
    const s0 = c - w, s1 = c + w, dep = 0.22;
    fRevS(B.stone, f, s0, y0, y1, 0, -dep, 0.5); fRevS(B.stone, f, s1, y0, y1, 0, -dep, 0.5); fRevY(B.stone, f, s0, s1, y1, 0, -dep, 0.5);
    grid(f, s0, s1, y0, y1, { buf: B.win, cols: 3, rows: [(y0 + 4.75) / 2 + 0.6, (4.75 + y1) / 2 + 0.6], heavy: [4.75], hb: 0.22, dep, fin: 0.14, mul: B.wfr, mt: 0.045 });
    fBox(B.stone, f, s0 - 0.1, s1 + 0.1, -0.06, 0.08, y0 - 0.15, y0, 0.5);
    fBox(B.stone, f, s0 - 0.15, s1 + 0.15, -0.02, 0.04, y1, y1 + 0.42, 0.5);
  };
  const doorBay = (f, c, w = 1.7, h = 3.4) => { // recessed brick-face entrance with stone surround and a metal canopy
    const s0 = c - w, s1 = c + w, dep = 0.6;
    fRevS(B.stone, f, s0, 0, h, 0, -dep, 0.5); fRevS(B.stone, f, s1, 0, h, 0, -dep, 0.5); fRevY(B.stone, f, s0, s1, h, 0, -dep, 0.5);
    grid(f, s0, s1, 0, h, { buf: B.win, cols: 2, rows: [2.5], dep });
    leaves(f, c, -dep + 0.02, 2.45);
    fBox(B.stone, f, s0 - 0.45, s0, -0.02, 0.06, 0, h + 0.5, 0.5); fBox(B.stone, f, s1, s1 + 0.45, -0.02, 0.06, 0, h + 0.5, 0.5); fBox(B.stone, f, s0 - 0.45, s1 + 0.45, -0.02, 0.08, h, h + 0.5, 0.5);
    fBox(B.alum, f, s0 - 0.3, s1 + 0.3, 0, 1.6, h + 0.55, h + 0.75, 1);
  };
  const signQ = (f, s0, y0, h, row) => { // sign letters from the atlas row, reading left->right from outside, left end at s0 (or s0 is right end when flipped)
    const fr = sign.frac[row], w = h * fr.a, v0 = 1 - (row + 1) / 3 + 0.04, v1 = 1 - row / 3 - 0.04, y1 = y0 + h * 1.35, o = 0.035;
    if (!f.flip) B.sign.q(f.P(s0, y0, o), f.P(s0 + w, y0, o), f.P(s0 + w, y1, o), f.P(s0, y1, o), 1, 1, [[0, v0], [fr.u, v0], [fr.u, v1], [0, v1]]);
    else B.sign.q(f.P(s0 + w, y0, o), f.P(s0, y0, o), f.P(s0, y1, o), f.P(s0 + w, y1, o), 1, 1, [[0, v0], [fr.u, v0], [fr.u, v1], [0, v1]]);
    return w;
  };

  // ---------------------------------------------------------------- facade zones
  const brickBar = (f, s0, s1, o = {}) => { // 4-storey brick: single windows in ~3.6 m bays, 2-storey glazed bays, door bays
    const n = Math.max(1, Math.round((s1 - s0) / (o.bay ?? 3.6))), bw = (s1 - s0) / n, holes = [], wins = [], talls = [], doors = [];
    for (let i = 0; i < n; i++) {
      const c = s0 + (i + 0.5) * bw, isDoor = (o.door || []).some((d) => Math.abs(d - c) < bw / 2), isTall = !isDoor && !!o.tall?.(i, n);
      if (isDoor) { doors.push(c); holes.push([c - 1.7, 0, c + 1.7, 3.4]); }
      if (isTall) { talls.push(c); holes.push([c - 1.45, 0.8, c + 1.45, 8.6]); }
      for (let k = 0; k < 4; k++) {
        if ((isTall && k < 2) || (isDoor && k === 0)) continue;
        const y = FL[k] + 0.95, h = [c - 0.53, y, c + 0.53, y + 2.2]; holes.push(h); wins.push(h);
      }
    }
    wall(f, s0, s1, 0, BAR_TOP, holes, BANDS);
    for (const h of wins) punch(f, h[0], h[1], h[2], h[3]);
    for (const c of talls) tallBay(f, c);
    for (const c of doors) doorBay(f, c);
    coping(f, s0, s1, BAR_TOP);
  };
  const upper = (f, s0, s1) => { // bar storey above a wing roof (15 -> 18 m)
    const n = Math.max(1, Math.round((s1 - s0) / 3.6)), bw = (s1 - s0) / n, holes = [];
    if (s1 - s0 > 3) for (let i = 0; i < n; i++) { const c = s0 + (i + 0.5) * bw; holes.push([c - 0.5, 15.45, c + 0.5, 17.0]); }
    wall(f, s0, s1, WING_TOP, BAR_TOP, holes, [[17.4, 18.0]]);
    for (const h of holes) punch(f, h[0], h[1], h[2], h[3], 0.16);
    coping(f, s0, s1, BAR_TOP);
  };
  const atrium = (f, s0, s1, o = {}) => { // full-height glass, 1.5 m mullions
    // the door pairs are the walk-in atrium's entrances (lib/alt-academic-eng-int-arms.js): no mullion crosses a door, and
    // the closed leaves + panes are veil buckets (vAlum / vDark / atr) hidden while the interior is shown
    grid(f, s0, s1, 0.15, ATR_TOP, { buf: B.atr, mw: 1.5, rows: [3.3, 3.95, 6.6, 9.2, 11.8, 14.4], dep: 0.2, fin: 0.22, mt: 0.032, skip: (o.doors || []).map((c) => [c - 1.25, c + 1.25]) });
    fBox(B.stone, f, s0, s1, -0.2, 0.06, 0, 0.15, 0.5);
    fBox(B.champ, f, s0, s1, -0.3, 0.2, ATR_TOP, BAR_TOP + 0.4, 1); // light metal cap band over the glass (photos)
    fBox(B.alum, f, s0, s1, -0.3, 0.24, ATR_TOP + 0.12, ATR_TOP + 0.2, 1);
    for (const c of o.doors || []) leaves(f, c, -0.17, 2.65, 2, 1.25, B.vAlum, B.vDark);
    if (o.canopy) fBox(B.dark, f, o.canopy[0], o.canopy[1], -0.1, 1.7, 3.3, 3.8, 1);
  };
  const glassBlock = (f, s0, s1, o = {}) => { // SE stair/lobby block
    grid(f, s0, s1, 0.5, BAR_TOP, { buf: B.cw, mw: 1.5, rows: [2.7, 7.0, 11.4, 15.8], heavy: [4.8, 9.2, 13.6], dep: 0.15, fin: 0.18, mt: 0.035 });
    wq(B.stone, f, s0, 0, s1, 0.5, 0.02, 0.4, 0.4);
    fBox(B.champ, f, s0, s1, -0.45, 0.14, BAR_TOP, BAR_TOP + 0.4, 1);
    if (o.door) { const c = (s0 + s1) / 2; leaves(f, c, -0.12, 2.5); fBox(B.alum, f, c - 1.6, c + 1.6, 0, 1.4, 3.0, 3.2, 1); }
  };
  const curtain = (f, s0, s1, o = {}) => { // courtyard curtain wall with sunshade blades on outriggers
    grid(f, s0, s1, 0.45, BAR_TOP, { buf: B.cw, mw: 1.5, rows: [2.7, 7.2, 11.6, 16.0], heavy: [4.8, 9.2, 13.6], dep: 0.15, fin: 0.18, mt: 0.035 });
    wq(B.stone, f, s0, 0, s1, 0.45, 0.02, 0.4, 0.4);
    fBox(B.champ, f, s0, s1, -0.45, 0.14, BAR_TOP, BAR_TOP + 0.4, 1);
    const skip = o.door ? [o.door - 4, o.door + 4] : [1e9, 1e9];
    for (let k = 0; k < 4; k++) for (const dy of [3.05, 3.6]) {
      const y = FL[k] + dy; if (y > 17.4) continue;
      const segs = k === 0 ? [[s0 + 0.1, skip[0]], [skip[1], s1 - 0.1]].filter(([a, b]) => b - a > 0.5) : [[s0 + 0.1, s1 - 0.1]];
      for (const [a, b] of segs) fBox(B.alum, f, a, b, 0.08, 0.82, y, y + 0.04, 1);
    }
    for (let s = s0 + 1.5; s < s1 - 0.5; s += 3) for (let k = 0; k < 4; k++) { if (k === 0 && s > skip[0] && s < skip[1]) continue; fBox(B.alum, f, s - 0.02, s + 0.02, 0.05, 0.84, FL[k] + 2.85, FL[k] + 3.68, 1); }
    if (o.door) { leaves(f, o.door - 1.1, -0.12, 2.5); leaves(f, o.door + 1.1, -0.12, 2.5); fBox(B.alum, f, o.door - 3.5, o.door + 3.5, 0, 2.6, 3.55, 3.8, 1); }
  };
  const wingFace = (f, s0, s1, o = {}) => { // wing: 2 brick storeys (0-9.8) with windows / tall bays / doors; pattern per bay
    const L = s1 - s0, holes = [], wins = [], talls = [], doors = [];
    if (L > 2.6) {
      const n = Math.max(1, Math.round(L / (o.bay ?? 3.4))), bw = L / n;
      for (let i = 0; i < n; i++) {
        const c = s0 + (i + 0.5) * bw, code = o.pat ? o.pat[i] ?? 'w' : 'w';
        if (code === '-') continue;
        if (code === 't' || code === 'd') { talls.push(c); holes.push([c - 1.4, 0.8, c + 1.4, 8.8]); }
        if (code === 'd') { doors.push(c); }
        if (code === 'w' || code === 'l') { const h = [c - 0.6, 1.0, c + 0.6, 3.4]; holes.push(h); wins.push(h); }
        if (code === 'w' || code === 'u') { const h = [c - 0.6, 5.8, c + 0.6, 8.2]; holes.push(h); wins.push(h); }
      }
    }
    // a door bay is a 2-storey glazed bay whose bottom 3 m is the entrance (doors + transom), the sill dropped to the ground
    const dh = doors.map((c) => [c - 1.4, 0, c + 1.4, 0.8]);
    wall(f, s0, s1, 0, 9.8, [...holes, ...dh], o.bands ?? [[0, 0.6], [4.6, 4.9]]);
    for (const h of wins) punch(f, h[0], h[1], h[2], h[3]);
    for (const c of talls) {
      if (doors.includes(c)) {
        const s0d = c - 1.4, s1d = c + 1.4, dep = 0.3;
        for (const s of [s0d, s1d]) fRevS(B.stone, f, s, 0, 8.8, 0, -dep, 0.5); fRevY(B.stone, f, s0d, s1d, 8.8, 0, -dep, 0.5);
        grid(f, s0d, s1d, 0, 8.8, { buf: B.win, cols: 3, rows: [2.6, 3.2, 6.2], heavy: [4.75], hb: 0.22, dep, fin: 0.14, mul: B.wfr, mt: 0.045 });
        leaves(f, c, -dep + 0.03, 2.5); fBox(B.stone, f, s0d - 0.15, s1d + 0.15, -0.02, 0.04, 8.8, 9.2, 0.5);
      } else tallBay(f, c, 0.8, 8.8, 1.4);
    }
    return { signAt: (s, row, h = 0.32, y = 2.75) => signQ(f, s, y, h, row) };
  };

  // ---------------------------------------------------------------- the bar
  const fb = BAR.map((a, i) => face(a, BAR[(i + 1) % BAR.length], BAR));
  const zoneAt = (L, v) => (v < 0 ? L + v : v === 0 ? 0 : v);
  // per edge: [type, s0, s1 (0 = end, negative = from end), opts]
  const BZ = [
    [['atr', 0, 0]], // L->K atrium north return
    [['atr', 0, 13.9], ['brk', 13.9, 0, { tall: (i) => i % 5 === 2 }]], // K->J north face (atrium to x -128, then brick)
    [['brk', 0, 0, { door: [1.8], tall: (i, n) => i % 5 === 3 && i < n - 3 }]], // J->I north face, door bay at the J end
    [['brk', 0, -12, { door: [9.6], tall: () => false }], ['gls', -12, 0]], // I->H NE diagonal, glass block at the H end
    [['gls', 0, 0, { door: true }]], // H->G
    [['gls', 0, 0, { door: true }]], // G->E
    [['gls', 0, 0]], // E->D
    [['up', 0, 0]], // D->B above the SE wing
    [['brs', 0, 9], ['cw', 9, 0, { door: 11.8 }]], // B->A courtyard face
    [['up', 0, 0]], // A->Z above the W wing
    [['up', 0, 0]], // Z->O
    [['atr', 0, 0]], // O->L atrium west face (doors)
  ];
  const farSegs = []; // [face, s0, s1, kind]
  fb.forEach((f, ei) => {
    for (const [type, a, b, o] of BZ[ei]) {
      const s0 = zoneAt(f.L, a), s1 = b === 0 ? f.L : zoneAt(f.L, b);
      if (type === 'atr') { const mid = (s0 + s1) / 2; atrium(f, s0, s1, ei === 11 ? { doors: [mid - 2.6, mid + 2.6], canopy: [mid - 5.2, mid + 5.2] } : {}); }
      else if (type === 'brk') brickBar(f, s0, s1, o);
      else if (type === 'gls') glassBlock(f, s0, s1, o);
      else if (type === 'cw') curtain(f, s0, s1, o);
      else if (type === 'brs') { wall(f, s0, s1, 0, BAR_TOP, [], [[0, 0.6], [4.6, 4.9], [9.2, 9.5], [13.6, 13.9], [17.4, 18.0]]); coping(f, s0, s1, BAR_TOP); }
      else if (type === 'up') upper(f, s0, s1);
      farSegs.push([f, s0, s1, type]);
    }
  });
  // signage wrapping the NE corner at I (key photo: NEIL ARMSTRONG on the NE face, HALL OF ENGINEERING on the north face)
  { const fN = fb[2], fE = fb[3], h = 0.42, y = 3.62; const w = h * sign.frac[0].a; signQ(fE, 0.7, y, h, 0); signQ(fN, fN.L - 0.7 - h * sign.frac[1].a, y, h, 1); void w; }
  // roofs + mechanical
  // the atrium (L, K, KC, the corner at x XE on the atrium's south line, O) is carved out of the bar solid + roof: the walk-in
  // interior owns its colliders and ceiling; its roof slab is a veil bucket
  const KC = at(P.K, P.J, 13.9), XE = KC[0], ZS = P.O[1];
  const ATR = [P.L, P.K, KC, [XE, ZS], P.O], BARC = [KC, P.J, P.I, P.H, P.G, P.E, P.D, P.B, P.A, P.Z, P.O, [XE, ZS]];
  fillPoly(B.roof, BARC, BAR_TOP - 0.02, 0.25); fillPoly(B.vRoof, ATR, BAR_TOP - 0.02, 0.25);
  // the ground floor south of the atrium (lounge, west-wing corridor, lecture hall) is carved out of the bar and wing solids too
  const GEO = armsGeo(P, KC, ZS);
  const INT = armsInterior({ baseY, O: P.O, L: P.L, K: P.K, KC, ZS, geo: GEO, doors: [fb[11].L / 2 - 2.6, fb[11].L / 2 + 2.6] });
  const yawBar = -Math.atan2(P.I[1] - P.J[1], P.I[0] - P.J[0]);
  for (const [x, z, hx, hz, h] of [[-24, -413, 4.5, 3, 2.3], [-36, -416, 3, 2, 1.7], [-52, -414, 4, 2.6, 1.9], [-70, -419, 3, 3, 1.5], [-88, -414, 2.6, 2.2, 1.3], [-106, -419, 2.2, 1.6, 1.1], [-60, -409, 1.2, 1.2, 1.0]]) {
    rBox(B.mech, x, z, hx, hz, yawBar, BAR_TOP, BAR_TOP + h, 0.5);
    rBox(B.dark, x, z, hx * 0.5, hz * 0.5, yawBar, BAR_TOP + h, BAR_TOP + h + 0.12, 0.5);
  }

  // ---------------------------------------------------------------- wings
  const wingTop = (chain, ring, fbuf) => { // stone band 9.8-10.4, recessed glass ribbon 10.4-13.5, champagne cornice 13.5-15 (continuous along the chain)
    const N = chainN(chain, ring), off = (d) => offChain(chain, N, d);
    const g = off(-0.35), z0 = off(0), sb = off(0.06), cn = off(0.9);
    const vstrip = (buf, pts, y0, y1, ku = 1, kv = 1) => { let acc = 0; for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-3) continue;
      const nat = [-(b[1] - a[1]), b[0] - a[0]], ok = nat[0] * N[i][0] + nat[1] * N[i][1] > 0, [p, q] = ok ? [a, b] : [b, a], [u0, u1] = ok ? [acc, acc + L] : [-(acc + L), -acc];
      buf.q([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], 1, 1, [[u0 * ku, y0 * kv], [u1 * ku, y0 * kv], [u1 * ku, y1 * kv], [u0 * ku, y1 * kv]]); acc += L; } };
    const hstrip = (buf, A, Bp, y) => { for (let i = 0; i + 1 < A.length; i++) buf.q([A[i][0], y, A[i][1]], [A[i + 1][0], y, A[i + 1][1]], [Bp[i + 1][0], y, Bp[i + 1][1]], [Bp[i][0], y, Bp[i][1]]); };
    if (fbuf) { vstrip(fbuf, chain, 0, WING_TOP, 1 / 3.4, 1 / WING_TOP); return; }
    vstrip(B.stone, sb, 9.8, 10.4, 0.4, 0.4); hstrip(B.stone, z0, sb, 9.8); hstrip(B.stone, g, sb, 10.4);
    vstrip(B.win, g, 10.4, 13.5);
    vstrip(B.champ, cn, 13.5, WING_TOP); hstrip(B.champ, g, cn, 13.5); hstrip(B.champ, g, cn, WING_TOP);
    vstrip(B.alum, off(0.92), 13.62, 13.7); // drip line under the cornice face
    for (const [p, q] of [[g[0], cn[0]], [g[g.length - 1], cn[cn.length - 1]]]) B.champ.q([p[0], 13.5, p[1]], [q[0], 13.5, q[1]], [q[0], WING_TOP, q[1]], [p[0], WING_TOP, p[1]]);
    // ribbon mullions every ~1.5 m (and at every chain vertex), sill flashing
    for (let i = 0; i + 1 < g.length; i++) {
      const sf = { A: g[i], L: Math.hypot(g[i + 1][0] - g[i][0], g[i + 1][1] - g[i][1]) }; if (sf.L < 0.2) continue;
      const u = [(g[i + 1][0] - g[i][0]) / sf.L, (g[i + 1][1] - g[i][1]) / sf.L], n = N[i];
      const fr = { P: (s, y, o = 0) => [g[i][0] + u[0] * s + n[0] * o, y, g[i][1] + u[1] * s + n[1] * o] };
      const k = Math.max(1, Math.round(sf.L / 1.5));
      for (let j = 0; j <= k; j++) { const s = (sf.L * j) / k; fBox(B.alum, fr, s - 0.045, s + 0.045, 0, 0.14, 10.4, 13.5, 1); }
      fBox(B.alum, fr, 0, sf.L, 0, 0.1, 10.4, 10.52, 1); fBox(B.alum, fr, 0, sf.L, 0, 0.1, 13.38, 13.5, 1);
    }
  };
  const fw = WCHAIN.slice(0, -1).map((a, i) => face(a, WCHAIN[i + 1], WRING));
  const wingSign = [];
  fw.forEach((f, i) => {
    const a = WCHAIN[i], b = WCHAIN[i + 1];
    let o = {};
    if (a === P.O) o = { pat: ['-', '-', 'u', 't'], bands: [[0, 0.6], [1.0, 1.25]] }; // Kirk Plaza face: sign, one upper window, tall glazed bay at the P corner; stone band at sill height, none at 4.6 m (photo add7fe)
    else if (a === P.S) o = { pat: ['w', 'd', 'w', 'w', 't', 'w', 'w'] }; // west face: entrance near S (OSM steps)
    else if (a === P.X) o = { pat: ['w', 't', 'w', 'w'] };
    else if (a === P.U || a === P.W) o = { pat: ['t', 'w', 'w', 't'] };
    const r = wingFace(f, 0, f.L, o);
    if (a === P.O) wingSign.push(r);
    void b;
  });
  if (wingSign[0]) wingSign[0].signAt(0.9, 2, 0.3, 2.85);
  wingTop(WCHAIN, WRING);
  fillPoly(B.roof, WRING, WING_TOP - 0.05, 0.25);
  const fs = SCHAIN.slice(0, -1).map((a, i) => face(a, SCHAIN[i + 1], SRING));
  fs.forEach((f, i) => wingFace(f, 0, f.L, i === 0 ? { pat: ['w', 'w', 't', 'w', 'w', 'w', 'w', 't', 'w'] } : i === 2 ? { pat: ['w', 'w', 'w', 't', 'w', 'w', 'w'] } : {}));
  wingTop(SCHAIN, SRING);
  fillPoly(B.roof, SRING, WING_TOP - 0.05, 0.25);
  for (const [x, z, hx, hz, h] of [[-130, -392, 2.2, 1.6, 1.3], [-142, -405, 1.6, 1.2, 1.0], [-25, -390, 2.4, 1.8, 1.4]]) rBox(B.mech, x, z, hx, hz, yawBar, WING_TOP, WING_TOP + h, 0.5);

  // ---------------------------------------------------------------- the roof frame ("prows")
  const frame = (bt, bs, bf, br, step) => {
    const Q = [P.M, P.I, P.Gp, P.Z], out = inset(Q, -0.8), inn = inset(out, BANDW);
    // planar ramps: each tip rises linearly along its corner bisector, folding flat RK m in (photos: straight-edged triangular soffit)
    const bis = (t, a, b) => { const ua = sub(a, t), ub = sub(b, t), la = Math.hypot(...ua), lb = Math.hypot(...ub), v = [ua[0] / la + ub[0] / lb, ua[1] / la + ub[1] / lb], l = Math.hypot(...v); return [v[0] / l, v[1] / l]; };
    const axM = bis(out[0], out[1], out[3]), axG = bis(out[2], out[1], out[3]);
    const kick = (p, t, ax) => Math.max(0, 1 - ((p[0] - t[0]) * ax[0] + (p[1] - t[1]) * ax[1]) / RK);
    const Hh = (p) => HB + (HM - HB) * kick(p, out[0], axM) + (HG - HB) * kick(p, out[2], axG);
    const [iM, iI, iG, iZ] = inn;
    // NW tip: solid soffit triangle down to the "A" hole, a triangle whose apex sits CUT_M m in from the inner corner (along
    // the bisector) and whose legs meet the band's inner edges 22 m from the corner (photos); SE tip: a short flat cut
    const apM = [iM[0] + axM[0] * CUT_M, iM[1] + axM[1] * CUT_M];
    const hI = at(iM, iI, 22), hZ = at(iM, iZ, 22), gI = at(iG, iI, CUT_G), gZ = at(iG, iZ, CUT_G);
    const hex = [hI, iI, gI, gZ, iZ, hZ, apM];
    const oD = dens(out, step), hD = dens(hex, step), all = [...oD, ...hD];
    const tris = ShapeUtils.triangulateShape(oD.map((p) => new Vector2(p[0], p[1])), [hD.map((p) => new Vector2(p[0], p[1]))]);
    for (const [ia, ib, ic] of tris) {
      const pa = all[ia], pb = all[ib], pc = all[ic];
      const up = (pb[0] - pa[0]) * (pc[1] - pa[1]) - (pb[1] - pa[1]) * (pc[0] - pa[0]) < 0; // y of (b-a)x(c-a) > 0 ?
      const [a, b, c] = up ? [pa, pb, pc] : [pa, pc, pb];
      const V = (p, d) => [p[0], Hh(p) - d, p[1]], uvw = (p) => [p[0] * 0.25, p[1] * 0.25], uvs = (p) => [(p[0] * axM[0] + p[1] * axM[1]) / 6, (p[1] * axM[0] - p[0] * axM[1]) / 6];
      bt.tri(V(a, 0), V(b, 0), V(c, 0), uvw(a), uvw(b), uvw(c));
      bs.tri(V(a, SLAB), V(c, SLAB), V(b, SLAB), uvs(a), uvs(c), uvs(b));
    }
    const edge = (buf, ring) => ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; buf.q([p[0], Hh(p) - SLAB, p[1]], [q[0], Hh(q) - SLAB, q[1]], [q[0], Hh(q), q[1]], [p[0], Hh(p), p[1]]); });
    edge(bf, oD); edge(br, hD);
    // red-orange planes falling from the band undersides into each "A" hole, with a raking strut from the hole apex
    for (const [tip, e1, e2, yb, CUT, b, c] of [[apM, hI, hZ, BAR_TOP + 0.4, 0, 4.5, 11], [iG, iI, iZ, 18.6, CUT_G, 6, 14]]) {
      const b1 = at(tip, e1, CUT + b), b2 = at(tip, e2, CUT + b), c1 = at(tip, e1, CUT + c), c2 = at(tip, e2, CUT + c);
      br.q([b1[0], Hh(b1) - SLAB, b1[1]], [b2[0], Hh(b2) - SLAB, b2[1]], [c2[0], yb, c2[1]], [c1[0], yb, c1[1]]);
      if (step < 6) {
        const a1 = at(tip, e1, CUT), a2 = at(tip, e2, CUT), m0 = [(a1[0] + a2[0]) / 2, (a1[1] + a2[1]) / 2], m1 = [(b1[0] + b2[0] + c1[0] + c2[0]) / 4, (b1[1] + b2[1] + c1[1] + c2[1]) / 4];
        tube(bf, [m0[0], Hh(m0) - SLAB, m0[1]], [m1[0], (Hh(b1) - SLAB + yb) / 2, m1[1]], 0.28, 10, true);
      }
    }
    return { out, Hh };
  };
  const FR = frame(B.seam, B.soffit, B.fascia, B.red, 4);
  // the atrium and SE glass block rise into the kicked-up frame: glass from the champagne cap to the soffit (photos: glass meets the soffit)
  const gableFill = (bufG, bufM, f, s0, s1, near, cap = 1e9) => {
    const n = Math.max(1, Math.round((s1 - s0) / 1.5)), w = (s1 - s0) / n, top = (s) => { const p = f.P(s, 0, -0.2); return Math.min(cap, FR.Hh([p[0], p[2]]) - SLAB); }, y0 = BAR_TOP + 0.4;
    for (let i = 0; i < n; i++) {
      const a = s0 + i * w, b = a + w, ta = top(a), tb = top(b); if (Math.max(ta, tb) < y0 + 0.3) continue;
      const A0 = f.P(a, y0, -0.2), B0 = f.P(b, y0, -0.2), B1 = f.P(b, Math.max(y0, tb), -0.2), A1 = f.P(a, Math.max(y0, ta), -0.2);
      if (!f.flip) bufG.q(A0, B0, B1, A1); else bufG.q(B0, A0, A1, B1);
      if (near) { fBox(bufM, f, a - 0.055, a + 0.055, -0.2, 0.12, y0, Math.max(y0, ta), 1); for (let y = y0 + 2.6; y < Math.min(ta, tb) - 0.3; y += 2.6) fBox(bufM, f, a, b, -0.2, 0.08, y - 0.05, y + 0.05, 1); }
    }
  };
  const fillSegs = farSegs.filter(([, , , t]) => t === 'atr' || t === 'gls');
  for (const [f, s0, s1, t] of fillSegs) gableFill(t === 'atr' ? B.atr : B.cw, B.alum, f, s0, s1, true, t === 'atr' ? ATR_TOP : 1e9);

  // ---------------------------------------------------------------- site (local y: 0 = flattened grade)
  const KIRK = [[-146.6, -433.0], [-161, -433.0], [-166.5, -425.5], [-163.5, -414.5], [-158.8, -409.7], [-146.9, -419.3]];
  fillPoly(B.kirk, KIRK, 0.03, 0.25);
  { // flush dark-granite ellipse ("trajectory", incised lettering) in the slabs (photo add7fe)
    const cx = -154, cz = -426, a = 7.5, b = 3.5, th = Math.PI / 4, n = 56, ring = (r) => Array.from({ length: n + 1 }, (_, i) => { const q = (i / n) * Math.PI * 2, x = Math.cos(q) * (a + r), z = Math.sin(q) * (b + r); return [cx + x * Math.cos(th) - z * Math.sin(th), cz + x * Math.sin(th) + z * Math.cos(th)]; });
    const r0 = ring(-0.18), r1 = ring(0.18);
    for (let i = 0; i < n; i++) B.gran.q([r0[i][0], 0.036, r0[i][1]], [r1[i][0], 0.036, r1[i][1]], [r1[i + 1][0], 0.036, r1[i + 1][1]], [r0[i + 1][0], 0.036, r0[i + 1][1]], 0.5, 0.5);
  }
  // walk from the plaza to the sidewalk with a trail of boot prints
  const WALK = [[-146.5, -433.6], [-154, -440.2]];
  ribbon(B.conc, WALK, 3.0, 0.025, 0.25);
  { const [a, b] = WALK, L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(a[0] - b[0]) / L, (a[1] - b[1]) / L], n = [-u[1], u[0]];
    for (let i = 0; i < 18; i++) { const t = 0.5 + i * 0.55, sd = i % 2 ? 0.13 : -0.13, c = [b[0] + u[0] * t + n[0] * sd, b[1] + u[1] * t + n[1] * sd], hw = 0.07, hl = 0.165;
      const p = (x, y) => [c[0] + n[0] * x + u[0] * y, 0.04, c[1] + n[1] * x + u[1] * y];
      B.boot.q(p(-hw, -hl), p(hw, -hl), p(hw, hl), p(-hw, hl), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]); } }
  // raised cast-stone planter with shrubs under the sign on the wing's Kirk Plaza face; slabs run to the wall by the atrium corner,
  // lawn with ornamental grasses toward the P corner (photo add7fe); trash can by the atrium doors
  const fOP = fw[0], PL0 = 2.2, PL1 = 9.6;
  B.kirk.q(fOP.P(-0.2, 0.03, 0), fOP.P(PL0, 0.03, 0), fOP.P(PL0, 0.03, 2.6), fOP.P(-0.2, 0.03, 2.6), 0.25, 0.25);
  for (let s = PL1 + 0.8; s < fOP.L - 0.6; s += 0.9) for (const o of [0.6, 1.5]) { const r = 0.24 + R() * 0.1; blob(B.grass, fOP.P(s + (R() - 0.5) * 0.4, r * 0.7, o + (R() - 0.5) * 0.3), r, r * 2.0, r, R); }
  { const s0 = PL0, s1 = PL1, o0 = 0.15, o1 = 2.45, h = 0.5, t = 0.22;
    fBox(B.stone, fOP, s0, s1, o1 - t, o1, 0, h, 0.4); fBox(B.stone, fOP, s0, s1, o0, o0 + t, 0, h, 0.4); fBox(B.stone, fOP, s0, s0 + t, o0, o1, 0, h, 0.4); fBox(B.stone, fOP, s1 - t, s1, o0, o1, 0, h, 0.4);
    B.mulch.q(fOP.P(s0, h - 0.06, o0), fOP.P(s1, h - 0.06, o0), fOP.P(s1, h - 0.06, o1), fOP.P(s0, h - 0.06, o1), 0.3, 0.3);
    for (let s = s0 + 0.5; s < s1 - 0.3; s += 0.55) for (const o of [0.7, 1.3, 1.9]) { const r = 0.2 + R() * 0.12, p = fOP.P(s + (R() - 0.5) * 0.3, h + r * 0.6, o + (R() - 0.5) * 0.2); blob(R() < 0.15 ? B.grass : B.shrub, p, r * 1.15, r * 1.1, r * 1.15, R); }
    const bench = (s, o) => { fBox(B.black, fOP, s - 1.2, s + 1.2, o - 0.24, o + 0.24, 0.42, 0.47, 1); for (const e of [s - 1.0, s + 1.0]) fBox(B.black, fOP, e - 0.04, e + 0.04, o - 0.2, o + 0.2, 0, 0.42, 1); };
    void bench;
    const tc = fOP.P(0.9, 0, 1.2); vCyl(B.black, tc[0], tc[2], 0.3, 0, 0.95, 12); vCyl(B.dark, tc[0], tc[2], 0.32, 0.95, 1.05, 12);
  }
  // concrete aprons at the atrium doors and the west entrance
  { const fOL = fb[11], m = fOL.L / 2; B.conc.q(fOL.P(m - 6, 0.028, 0), fOL.P(m + 6, 0.028, 0), fOL.P(m + 6, 0.028, 3.5), fOL.P(m - 6, 0.028, 3.5), 0.25, 0.25); }
  { const fST = fw.find((f) => f.A === P.S); if (fST) { const n = Math.max(1, Math.round(fST.L / 3.4)), c = (1.5 * fST.L) / n; B.conc.q(fST.P(c - 3, 0.028, 0), fST.P(c + 3, 0.028, 0), fST.P(c + 3, 0.028, 4), fST.P(c - 3, 0.028, 4), 0.25, 0.25);
    for (const s of [c - 2.2, c + 2.2]) { const p = fST.P(s, 0, 1.2); vCyl(B.alum, p[0], p[2], 0.04, 0, 0.95, 6); } } }
  // north lawn: black lantern lamps 2.2 m south of the sidewalk centreline every ~18 m
  const SW = [[-154, -440], [-69, -437], [-11, -436], [4, -435]];
  const swZ = (x) => { for (let i = 0; i + 1 < SW.length; i++) if (x <= SW[i + 1][0]) { const t = (x - SW[i][0]) / (SW[i + 1][0] - SW[i][0]); return SW[i][1] + (SW[i + 1][1] - SW[i][1]) * t; } return SW[SW.length - 1][1]; };
  const lantern = (x, z, h = 3.6) => { vCyl(B.black, x, z, 0.1, 0, 0.5, 8); vCyl(B.black, x, z, 0.055, 0.5, h, 8); vCyl(B.black, x, z, 0.12, h, h + 0.08, 8); vCyl(B.lamp, x, z, 0.15, h + 0.08, h + 0.5, 8, undefined, 0.19); vCyl(B.black, x, z, 0.23, h + 0.5, h + 0.58, 8, undefined, 0.05); };
  for (let x = -136; x < -10; x += 18) lantern(x, swZ(x) + 2.2);
  for (const [x, z] of [[-163.5, -431], [-164, -418.5]]) lantern(x, z);
  // courtyard: bosque of honey locusts in a dark raised planter, pavers between the bosque and the south doors, benches, lamps
  const BOSQ = [-112, -397, -86, -390];
  { const [x0, z0, x1, z1] = BOSQ, h = 0.5, t = 0.3;
    for (const [a, b, c, d] of [[x0, z0, x1, z0 + t], [x0, z1 - t, x1, z1], [x0, z0, x0 + t, z1], [x1 - t, z0, x1, z1]]) rBox(B.dkwall, (a + c) / 2, (b + d) / 2, (c - a) / 2, (d - b) / 2, 0, 0, h, 0.5);
    fillPoly(B.mulch, [[x0 + t, z0 + t], [x1 - t, z0 + t], [x1 - t, z1 - t], [x0 + t, z1 - t]], h - 0.08, 0.3);
    for (let i = 0; i < 30; i++) { const r = 0.25 + R() * 0.2; blob(B.shrub, [x0 + 1 + R() * (x1 - x0 - 2), h + r * 0.4, z0 + 0.8 + R() * (z1 - z0 - 1.6)], r, r * 0.7, r, R); }
  }
  fillPoly(B.pav, [[-86, -399.4], [-60, -398.6], [-60, -390.0], [-86, -390.0]], 0.03, 0.6);
  fillPoly(B.pav, [[-112, -400.4], [-86, -399.4], [-86, -397.6], [-112, -397.6]], 0.03, 0.6);
  for (const [x, z] of [[-80, -391.5], [-72, -391.5], [-66, -391.5]]) rBox(B.black, x, z, 1.0, 0.24, 0, 0.42, 0.47, 1), rBox(B.black, x, z, 0.9, 0.18, 0, 0, 0.42, 1);
  for (const [x, z] of [[-84, -395], [-62, -395]]) lantern(x, z, 3.9);
  // SE corner: bike racks (inverted-U hoops) with bikes along the SE wing's east face
  const fDC = fs[0];
  const bike = (p, yaw, col) => {
    const c = Math.cos(yaw), s = Math.sin(yaw), Pq = (u, y) => [p[0] + c * u, y, p[1] + s * u];
    for (const u of [-0.52, 0.52]) for (let k = 0; k < 10; k++) { const a0 = (k / 10) * Math.PI * 2, a1 = ((k + 1) / 10) * Math.PI * 2, r = 0.34; tube(B.black, Pq(u + Math.cos(a0) * r, 0.34 + Math.sin(a0) * r), Pq(u + Math.cos(a1) * r, 0.34 + Math.sin(a1) * r), 0.022, 4); }
    for (const [a, b] of [[[-0.52, 0.34], [-0.05, 0.36]], [[-0.05, 0.36], [0.4, 0.78]], [[-0.05, 0.36], [-0.18, 0.84]], [[-0.18, 0.84], [0.4, 0.78]], [[0.4, 0.78], [0.52, 0.34]], [[-0.52, 0.34], [-0.18, 0.84]]]) tube(col, Pq(a[0], a[1]), Pq(b[0], b[1]), 0.022, 4);
    tube(B.black, Pq(0.4, 0.78), Pq(0.38, 0.98), 0.02, 4);
  };
  { const o = 4.2, bc = [B.black, B.bikeR, B.bikeB, B.alum];
    B.conc.q(fDC.P(2.5, 0.028, 2.6), fDC.P(fDC.L - 3, 0.028, 2.6), fDC.P(fDC.L - 3, 0.028, 5.8), fDC.P(2.5, 0.028, 5.8), 0.25, 0.25);
    for (let s = 3.5; s < fDC.L - 3.5; s += 1.0) {
      const a = fDC.P(s - 0.3, 0, o), b = fDC.P(s + 0.3, 0, o); tube(B.black, a, [a[0], 0.85, a[2]], 0.03, 6); tube(B.black, b, [b[0], 0.85, b[2]], 0.03, 6); tube(B.black, [a[0], 0.85, a[2]], [b[0], 0.85, b[2]], 0.03, 6);
      if (R() < 0.7) { const p = fDC.P(s + 0.35, 0, o), yaw = Math.atan2(fDC.n[1], fDC.n[0]); bike([p[0], p[2]], yaw, bc[(R() * bc.length) | 0]); }
    }
  }
  // trees: bosque (3 x 6 honey locusts), a few young trees on the north lawn and by Kirk Plaza
  const TR = [];
  for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) TR.push([BOSQ[0] + 2.2 + i * 4.3, BOSQ[1] + 1.2 + j * 2.3, 'locust', 0.5 + R() * 0.06]);
  for (const [x, z] of [[-118, -436.2], [-92, -435.6], [-48, -434.6], [-30, -434.3]]) TR.push([x, z, 'linden', 0.36 + R() * 0.05]);
  TR.push([-167.5, -411, 'maple', 0.6], [-150, -380, 'oak', 0.7]);
  const trees = buildWalkTrees({ trees: TR.map(([x, z, sp, scale]) => ({ x, z, sp, scale })) });
  trees.name = 'arms_trees';

  // ---------------------------------------------------------------- statue (helper module; limestone block fallback)
  const near = new Group(), far = new Group(); near.name = 'arms_near'; far.name = 'arms_far';
  const extraSolids = [];
  let statue = null;
  try {
    const load = STATUE['./lib/alt-academic-eng-arms-statue.js'];
    if (load) statue = await (await load()).buildArmstrongStatue(G, { x: STATUE_AT.x, z: STATUE_AT.z, y: 0, yaw: STATUE_AT.yaw });
  } catch (e) { console.warn('[arms] statue', e); statue = null; }
  if (statue) {
    if (statue.near) near.add(statue.near); if (statue.far) far.add(statue.far);
    if (!statue.near && statue.group) near.add(statue.group);
    for (const s of statue.solids || []) extraSolids.push(Array.isArray(s) ? { poly: s, baseY, topY: baseY + 1.6 } : { ...s, baseY: (s.baseY ?? 0) + baseY, topY: (s.topY ?? 1.6) + baseY });
  } else {
    rBox(B.stone, STATUE_AT.x, STATUE_AT.z, 0.95, 0.5, STATUE_AT.yaw, 0, 0.55, 0.5);
    const c = Math.cos(STATUE_AT.yaw), s = Math.sin(STATUE_AT.yaw), Pq = (x, z) => [STATUE_AT.x + x * c + z * s, STATUE_AT.z - x * s + z * c];
    extraSolids.push({ poly: [Pq(-0.95, -0.5), Pq(0.95, -0.5), Pq(0.95, 0.5), Pq(-0.95, 0.5)], baseY, topY: baseY + 0.55 });
  }

  // ---------------------------------------------------------------- far LOD
  for (const [f, s0, s1, type] of farSegs) {
    const glass = type === 'atr' || type === 'gls' || type === 'cw', y0 = type === 'up' ? WING_TOP : 0;
    wq(type === 'atr' ? F.fAtr : glass ? F.fGlass : F.fBar, f, s0, y0, s1, BAR_TOP + 0.3, 0, glass ? 1 / 1.5 : 1 / 3.6, 1 / 18.3);
  }
  wingTop(WCHAIN, WRING, F.fWing); wingTop(SCHAIN, SRING, F.fWing);
  fillPoly(F.fRoof, BAR, BAR_TOP + 0.3, 0.25); fillPoly(F.fRoof, WRING, WING_TOP, 0.25); fillPoly(F.fRoof, SRING, WING_TOP, 0.25);
  frame(F.fSeam, F.fSoffit, F.fFascia, F.fRed, 9);
  for (const [f, s0, s1, t] of fillSegs) gableFill(t === 'atr' ? F.fAtr : F.fGlass, null, f, s0, s1, false, t === 'atr' ? ATR_TOP : 1e9);

  // ---------------------------------------------------------------- assemble
  const VEIL = new Set(['atr', 'vAlum', 'vDark', 'vRoof']), veil = new Group(); veil.name = 'arms-veil';
  for (const [k, b] of Object.entries(B)) if (b.p.length) (VEIL.has(k) ? veil : near).add(b.mesh());
  near.add(veil);
  for (const b of Object.values(F)) if (b.p.length) far.add(b.mesh());
  far.visible = false;
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null, forceFar = q?.get('far') === '1';
  const group = new Group(); group.name = ID; group.position.y = baseY;
  const pump = lodPump(near, far, C, forceFar ? -1e9 : FAR, (camera) => { trees.update?.(camera); });
  pump.position.y = baseY + 0.5;
  group.add(near, far, pump, trees);
  const tris = sumTris(B) + (statue?.stats?.tris ?? 0), trisFar = sumTris(F) + (statue?.stats?.trisFar ?? 0);
  const solids = [
    { poly: GEO.barSolid(P.J, P.I, P.H, P.G, P.E, P.D, P.B), baseY, topY: baseY + BAR_TOP + 0.3 },
    { poly: GEO.wingSolid(WCHAIN), baseY, topY: baseY + WING_TOP },
    { poly: SRING, baseY, topY: baseY + WING_TOP },
    { poly: [fOP.P(PL0, 0, 0.15), fOP.P(PL1, 0, 0.15), fOP.P(PL1, 0, 2.45), fOP.P(PL0, 0, 2.45)].map((p) => [p[0], p[2]]), baseY, topY: baseY + 0.5 },
    { poly: [[BOSQ[0], BOSQ[1]], [BOSQ[2], BOSQ[1]], [BOSQ[2], BOSQ[3]], [BOSQ[0], BOSQ[3]]], baseY, topY: baseY + 0.5 },
    ...extraSolids,
    ...INT.solids,
  ];
  const clear = [
    [[-145, -436.5], [-163, -436.5], [-168.5, -425], [-165, -413], [-158, -407.5], [-146, -418]],
    [[-114, -400.5], [-58, -398.4], [-58, -389.8], [-114, -389.8]],
    [fDC.P(2, 0, 2.2), fDC.P(fDC.L - 2.5, 0, 2.2), fDC.P(fDC.L - 2.5, 0, 6.5), fDC.P(2, 0, 6.5)].map((p) => [p[0], p[2]]),
  ];
  // grass tufts stay off Kirk Plaza pavers and the walk to the sidewalk (`clear` does not mask the near-camera tufts)
  const noGrass = [ATR, KIRK, [fOP.P(-0.2, 0, 0), fOP.P(PL1, 0, 0), fOP.P(PL1, 0, 2.6), fOP.P(-0.2, 0, 2.6)].map((p) => [p[0], p[2]]), (() => { const [a, b] = WALK, L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / L * 1.5, (b[0] - a[0]) / L * 1.5]; return [[a[0] + n[0], a[1] + n[1]], [b[0] + n[0], b[1] + n[1]], [b[0] - n[0], b[1] - n[1]], [a[0] - n[0], a[1] - n[1]]]; })()];
  const view = { x: -192, z: -462 }; view.yaw = Math.atan2(-(-130 - view.x), -(-420 - view.z));
  void FR; void zone;
  return {
    id: ID, replaces: ['way/117146481'], group, solids, clear, noGrass, view, terrainAware: true,
    boxes: INT.boxes, interiorBoxes: INT.interiorBoxes, lights: INT.lights, navOpen: INT.navOpen, interior: INT.interior,
    update() { const ib = INT.interior.built; veil.visible = !(ib && ib.visible); },
    stats: { tris, trisFar, draws: near.children.length - 1 + veil.children.length, drawsFar: far.children.length, trees: TR.length, baseY },
  };
}
