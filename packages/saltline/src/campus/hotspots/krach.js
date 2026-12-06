// Krach Leadership Center (KRCH, OSM way/327303064; Sasaki + Scholer 2014-16), NE corner of 3rd Street and N. Martin Jischke Drive.
// build(G, zone) -> { id, group, solids, view, update, stats }. alt/fields-corec hero upgrade (refs: reference/alt/krach/*, tour-Krach.jpg).
// Form (Sasaki photos: 3rd St corner, stair hall at dusk, view from Windsor (SE); tour photo; Street View 2019/2026):
//   4-storey red-brick block, light cast-stone cornice. West face (two planes, kink at z -27.8): three pairs of tall narrow lights and the
//   signature 3-storey precast-framed window 1.2 m from the SW corner over a glazed lobby that wraps the corner under a thin white canopy
//   lettered KRACH LEADERSHIP CENTER. South face on 3rd St: SW block (three pairs over the lobby storefront); the full-height recessed
//   curtain-wall stair hall (5 bays between light precast fins, white zig-zag stairs inside); the east block, three storeys of brick (2-storey
//   4-light window, pairs) with the 4th floor set back 0.9 m behind a continuous white-framed window band. White louvred penthouse (LiDAR 23.7 m).
// m: measured (OSM ring, photo pixel ratios at known widths, Street View); g: guessed.
import { Vector3, Matrix4 } from 'three';
import { std, rng, inPoly } from './lib/common.js';
import { farTex, pbr } from './lib/g5-farwest-kit.js';
import { hallKit, pgGlass, signTex } from './lib/alt-fields-corec-halls.js';
import { canvasTex } from './lib/g7-extras-kit.js';
import { lazyInterior } from './lib/interior-kit.js';
import { onTodLook } from '../env/sky.js';
import data from './data/krach.json';

const FL = [0, 5.0, 9.3, 13.6], ROOF = 17.9, TOP = 19.2; // m: floor lines (ground 5 m, then 4.3 m); m: parapet 1.3 m (stair photo brick header)
const RING = [[-642.4, -18.5], [-623.4, -18.5], [-623.4, -20.3], [-607.1, -21.2], [-574.4, -21.2], [-574.4, -31.2], [-572.2, -31.2], [-572.2, -40.7], [-613.7, -40.7], [-613.7, -48.6],
  [-632.0, -48.6], [-632.0, -44.4], [-638.1, -44.4], [-638.1, -40.6], [-642.9, -27.8]]; // m: OSM ring simplified (jogs < 1 m dropped)
const SET = 0.9; // m: 4th-floor setback of the east block (stair photo, Windsor photo, aerial)
const RROOF = [...RING.slice(0, 4), [-607.1, -21.2 - SET], [-575.3, -21.2 - SET], [-575.3, -21.2], ...RING.slice(4)]; // roof/parapet ring follows the setback
const SB = [1 / 1.9, 1 / 0.95]; // bricks085 tile = 1.9 x 0.95 m (14 courses)
const C = [-607, -30];
// ---- enterable lobby (team world, round 9d; refs reference/hifi-v2/interiors/krach/: Sasaki lobby + front-stair photos, 1st-floor plan)
const FLR = 0.16, CEIL = 4.69, SCEIL = 4.25; // m: lobby floor line, lobby + mezzanine soffit, storefront zone ceiling (store glass head)
const TR_ENV = 1.8, TR_ENV_NIGHT = 0.7; // terrazzo env weight by day / at night (9h)
const inMat = (m) => { m.userData.interior = true; return m; }; // render.js interior env probe
// 9h: keep a polished floor's env brightness but drop most of its colour (one keyed program; night.js lampLit chains onto it)
const greyEnv = (m, key) => {
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      #ifdef USE_ENVMAP
      radiance = mix(vec3(dot(radiance, vec3(0.2126, 0.7152, 0.0722))), radiance, 0.15);
      iblIrradiance = mix(vec3(dot(iblIrradiance, vec3(0.2126, 0.7152, 0.0722))), iblIrradiance, 0.15);
      #endif`);
  };
  m.customProgramCacheKey = () => key + 'EnvGrey';
  return m;
};
// g: speckled cream terrazzo (photo), 4 m tile; vertical honey-oak boards 0.1 m (photo), 2 m tile; patterned ottoman fabric
const terrTex = () => canvasTex(512, 512, (g, w, h) => { const R = rng(41); g.fillStyle = '#f2f0ea'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { const v = R(), s = 0.8 + R() * 1.8; g.fillStyle = v < 0.4 ? 'rgba(78,76,72,.3)' : v < 0.75 ? 'rgba(255,255,252,.45)' : 'rgba(186,166,136,.26)'; g.fillRect(R() * w, R() * h, s, s); } });
const oakTex = () => canvasTex(512, 512, (g, w, h) => { const R = rng(43), n = 20, bw = w / n; for (let i = 0; i < n; i++) { const k = 0.93 + R() * 0.1; g.fillStyle = `rgb(${Math.min(255, 242 * k) | 0},${(196 * k) | 0},${(154 * k) | 0})`; g.fillRect(i * bw, 0, bw, h); for (let j = 0; j < 14; j++) { g.fillStyle = `rgba(160,112,64,${0.03 + R() * 0.05})`; g.fillRect(i * bw + R() * bw, 0, 1 + R() * 2, h); } g.fillStyle = 'rgba(120,84,48,.18)'; g.fillRect(i * bw, 0, 1, h); } });
const poufTex = () => canvasTex(256, 256, (g, w, h) => { const pal = ['#5d6a72', '#c9c2b4', '#d08a3c', '#3f4d57']; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = pal[(x * 3 + y * 5 + ((x * y) % 3)) % 4]; g.beginPath(); g.moveTo(x * 32, y * 32 + 16); g.lineTo(x * 32 + 16, y * 32); g.lineTo(x * 32 + 32, y * 32 + 16); g.lineTo(x * 32 + 16, y * 32 + 32); g.fill(); } });
const plaqueTex = () => canvasTex(512, 320, (g, w, h) => { const R = rng(47); g.fillStyle = '#f4f3ef'; g.fillRect(0, 0, w, h); g.fillStyle = '#4a4f55'; g.font = '600 30px Helvetica, Arial, sans-serif'; g.textAlign = 'center'; g.fillText('KRACH LEADERSHIP CENTER', w / 2, 52); g.font = '400 16px Helvetica, Arial, sans-serif'; g.fillText('made possible through the generosity of', w / 2, 82); g.fillStyle = '#80868c'; for (let r = 0; r < 9; r++) for (let c = 0; c < 3; c++) g.fillRect(40 + c * 150 + R() * 14, 110 + r * 21, 90 + R() * 30, 6); }, { repeat: false });
// materials built on first access (the lazy pass), never by the dry collider pass
const lazyMats = (defs) => { const o = {}; for (const [k, fn] of Object.entries(defs)) Object.defineProperty(o, k, { configurable: true, enumerable: true, get() { const v = fn(); Object.defineProperty(o, k, { value: v, enumerable: true }); return v; } }); return o; };

export async function build(G, zone) {
  const K = hallKit('krach', {
    brick: pbr('bricks085', { color: 0xe8a492, ns: 0.9 }), // coordinator review: a shade lighter and redder; alt halls: a touch browner (photo side-by-sides)
    glass: pgGlass({ room: [3.05, 4.3, 5.5], base: FL[1], lit: 0.55, seed: 7, blinds: 0.6 }), // office floors, room grid on the floor lines
    farW: std({ map: farTex({ wall: '#7f4636', win: '#33404c', frame: '#c9c9c4', bay: 3.05, storey: 4.3, ww: 1.4, wh: 2.8, sill: 0.75 }), roughness: 0.9 }),
    sign: std({ map: signTex('KRACH LEADERSHIP CENTER', { w: 1024, h: 64, fg: '#555b62', bg: '#e8e8e3', weight: '500' }), roughness: 0.6 }),
    red: std({ color: 0x9e1b1b, roughness: 0.45, metalness: 0.3 }),
    lime: std({ color: 0xe9e3d3, roughness: 0.75 }), // thin limestone cornice (corner photo)
    panel: std({ color: 0xe2e2dd, roughness: 0.5, metalness: 0.25 }), fin: std({ color: 0xd9d7d0, roughness: 0.6 }), // light precast fins (stair photo)
  });
  const { B, F } = K;
  const faces = K.ringFaces(RING);
  const near = (f, x, z) => Math.hypot(f.P(f.L / 2, 0)[0] - x, f.P(f.L / 2, 0)[2] - z) < 2.5;
  const fid = (x, z) => faces.find((f) => near(f, x, z));
  const F_SW = fid(-632.9, -18.5), F_JOG = fid(-623.4, -19.4), F_CW = fid(-615.25, -20.75), F_SE = fid(-590.75, -21.2), F_W = faces.find((f) => Math.abs(f.P(f.L / 2, 0)[0] + 642.65) < 0.5 && f.L > 8),
    F_NW = fid(-640.5, -34.2), F_E1 = fid(-574.4, -26.2), F_E2 = fid(-572.2, -35.95), F_N = fid(-592.95, -40.7);
  const win = { reveal: B.precast, frame: B.white, fw: 0.07, fd: 0.06, dep: 0.24, sill: { h: 0.14, o: 0.08, ext: 0.1 }, lintel: { h: 0.3, o: 0.03, ext: 0.12 }, blinds: 0.35, rows: [] };
  const upper = (fl) => [FL[fl] + 0.6, FL[fl] + 3.7]; // m: tall narrow lights ~3.1 m, precast sill + head
  // thin light limestone cornice (corner photo): a 0.28 m slab projecting 0.5 m with a soffit, over a flush 0.4 m frieze band
  const cornice = (f, s0, s1) => { K.blk(B.lime, f, s0 - 0.5, TOP - 0.28, s1 + 0.5, TOP, 0, 0.5); K.blk(B.lime, f, s0, TOP - 0.72, s1, TOP - 0.32, 0, 0.06); K.blk(B.lime, f, s0, TOP - 0.32, s1, TOP - 0.28, 0, 0.2); };
  const storeO = { dep: 0.35, bay: 1.5, rows: [3.2], mw: 0.07, md: 0.1, frame: B.white, kick: 0.25, ceil: 4.25 };

  for (const f of faces) {
    const items = []; // {s0,y0,s1,y1, draw()}
    const W = (s0, s1, y0, y1, o = {}) => items.push({ s0, s1, y0, y1, draw: () => K.win(f, s0, y0, s1, y1, { ...win, rows: [y0 + 0.75], ...o }) }); // m: low awning light in each window
    const pairs = (s0, s1, pitch = 6.1, w = 1.35, gap = 0.45, floors = [1, 2, 3]) => {
      const n = Math.max(1, Math.floor((s1 - s0) / pitch + 0.25)), st = (s0 + s1) / 2 - ((n - 1) * pitch) / 2;
      for (let i = 0; i < n; i++) { const c = st + i * pitch; for (const fl of floors) { const [a, b] = upper(fl); W(c - gap / 2 - w, c - gap / 2, a, b); W(c + gap / 2, c + gap / 2 + w, a, b); } }
    };
    const singles = (s0, s1, pitch, w, floors = [1, 2, 3]) => { const n = Math.max(1, Math.floor((s1 - s0) / pitch)), st = (s0 + s1) / 2 - ((n - 1) * pitch) / 2; for (let i = 0; i < n; i++) for (const fl of floors) { const [a, b] = upper(fl); W(st + i * pitch - w / 2, st + i * pitch + w / 2, a, b); } };
    const ground = (s0, s1, pitch, w, y0 = 0.6, y1 = 4.2) => { const n = Math.max(1, Math.floor((s1 - s0) / pitch)), st = (s0 + s1) / 2 - ((n - 1) * pitch) / 2; for (let i = 0; i < n; i++) W(st + i * pitch - w / 2, st + i * pitch + w / 2, y0, y1, { cols: 2, rows: [y1 - 0.9], blinds: 0.15 }); };
    const store = (s0, s1, o) => items.push({ s0, s1, y0: 0.15, y1: 4.25, draw: () => K.store(f, s0, s1, 0.15, 4.25, { ...storeO, ...o }) });
    let topY = TOP, beltS = null;
    if (f === F_W) { // m: tour/corner photos: the signature 3-storey precast-framed window (wide + narrow light, heavy floor transoms) over the lobby
      items.push({ s0: 3.6, s1: 8.1, y0: 4.85, y1: ROOF - 0.25, draw: () => {
        const s0 = 3.6, s1 = 8.1, y0 = 4.85, y1 = ROOF - 0.25, sm = s0 + 0.62 * (s1 - s0);
        K.win(f, s0, y0, s1, y1, { ...win, cols: 1, rows: [], fw: 0, dep: 0.32, sill: null, lintel: null, blinds: 0.1 });
        const fr = (a, b, c, d, o0, o1) => K.blk(B.precast, f, a, b, c, d, o0, o1, 0.5, 0.5);
        fr(s0 - 0.32, y0 - 0.05, s0, y1 + 0.32, -0.32, 0.14); fr(s1, y0 - 0.05, s1 + 0.32, y1 + 0.32, -0.32, 0.14); fr(s0 - 0.32, y1, s1 + 0.32, y1 + 0.32, -0.32, 0.14); // proud precast surround
        fr(sm - 0.26, y0, sm + 0.26, y1, -0.32, 0.14); // precast pier: the stack reads as two tall slots, wide + narrow (corner photo)
         for (const y of [FL[2], FL[3]]) fr(s0, y - 0.3, s1, y + 0.05, -0.3, 0.02); // mullion + floor transoms (m: photo, at the floor lines)
        for (const [a, b] of [[s0, sm - 0.26], [sm + 0.26, s1]]) for (const y of [FL[2] + 2.7, FL[3] + 2.7, FL[1] + 3.1]) K.blk(B.white, f, a, y - 0.035, b, y + 0.035, -0.3, -0.25); // thin transoms
      } });
      store(3.6, f.L, { dI: 5.0, ends: [false, false], doors: [6.0], tex: 'lounge', back: false, furn: 'none', floor: false, ceilQ: false, openDoors: true }); // team world: opens into the modelled lobby
    } else if (f === F_SW) { // m: corner photo: three window pairs over the lobby storefront under the canopy
      pairs(2.0, 17.6, 5.2, 1.1, 0.42);
      store(0, 18.6, { dI: 6.0, ends: [false, false], doors: [9.3, 14.7], tex: 'lobby', back: false, furn: 'none', floor: false, openDoors: true }); // team world: opens into the modelled lobby
    } else if (f === F_SE) { // m: stair photo + SV 2019: 2-storey 4-light window; pairs; ground windows; 4th floor set back (drawn below)
      W(2.2, 6.6, FL[1] + 0.6, FL[3] - 0.5, { cols: 4, rows: [FL[2] - 0.15, FL[2] + 0.15, FL[1] + 3.2], fw: 0.1, fd: 0.1, dep: 0.3, blinds: 0.15, lintel: { h: 0.35, o: 0.04, ext: 0.15 } });
      for (const c of [11.4, 17.5, 23.6]) for (const fl of [1, 2]) { const [a, b] = upper(fl); W(c - 1.58, c - 0.23, a, b); W(c + 0.23, c + 1.58, a, b); }
      W(28.4, 30.6, FL[1] + 0.4, FL[3] + 0.1, { cols: 2, rows: [FL[2]], fw: 0.08, dep: 0.25, lintel: null }); // east-end vertical glazing strip
      // coordinator review (corner photo): the low glass storefront base runs the whole 3rd St frontage, east block included
      store(0.8, f.L - 0.8, { dI: 4.5, ends: [true, true], doors: [10.5, 24.0], tex: 'lounge' }); topY = FL[3] + 0.6;
    } else if (f === F_NW) { // m: corner photo: three pairs of narrow lights on all four floors, blank brick at the north end
      pairs(3.2, 12.8, 3.2, 0.92, 0.42); ground(3.2, 12.8, 3.2, 2.4, 0.5, 4.1);
    } else if (f === F_E1 || f === F_E2) { // m: Windsor photo: single lights on each floor, glazed entrance under a white canopy (F_E1)
      singles(1.2, f.L - 1.2, 3.2, 1.25);
      if (f === F_E1) store(3.0, 8.0, { dI: 4.5, doors: [5.5], tex: 'lobby', ends: [true, true] }); else ground(1.5, f.L - 1.5, 3.2, 2.2, 0.8, 4.0);
    } else if (f === F_N) { // g (no photo of the north side): pairs at 6.1 m, a glazed north entrance at the stair core, ground windows
      pairs(1, 27, 6.1, 1.2, 0.45); singles(30, f.L - 1, 2.9, 1.25); ground(1.5, 27, 6.1, 2.6, 0.9, 3.9); store(28.5, 34.5, { dI: 4.5, doors: [31.5], tex: 'lobby' });
    } else if (f === F_CW || f === F_JOG) { /* stair hall / 1.8 m return: below */ } else if (f.L > 5) {
      pairs(1, f.L - 1, 6.1, 1.2, 0.45, [1, 2, 3]); ground(1.5, f.L - 1.5, 6.1, 2.6, 0.9, 3.9);
    }
    if (f === F_CW) continue;
    const holes = items.map((i) => [i.s0, i.y0, i.s1, i.y1]);
    K.wall(B.precast, f, 0, 0, f.L, 0.6, holes, 0.5, 0.5); // precast water table
    K.wall(B.brick, f, 0, 0.6, f.L, topY, holes, SB[0], SB[1]);
    K.blk(B.precast, f, 0, 0.45, f.L, 0.6, 0, 0.04);
    if (beltS) K.blk(B.precast, f, 0, beltS[0], f.L, beltS[1], 0, 0.12, 0.5, 0.5);
    if (topY === TOP) cornice(f, 0, f.L); // thin limestone cornice
    for (const it of items) it.draw();
    K.quad(F.farW, f, 0, 0, f.L, TOP, 0, 1 / 3.05, 1 / 4.3);
  }

  // ---- east block 4th floor, set back 0.9 m (m: stair photo: brick header over a band of white-framed wide + narrow lights; coping on the 3-storey block)
  { const f = F_SE, g = K.offF(f, -SET), y0 = FL[3] + 0.6, e = f.L - 0.9, holes = [];
    for (let c = 1.65; c + 1.6 < e; c += 3.27) { holes.push([c - 1.2, FL[3] + 1.0, c + 0.55, ROOF - 0.55]); holes.push([c + 0.65, FL[3] + 1.0, c + 1.3, ROOF - 0.55]); }
    K.wall(B.brick, g, 0, y0, e, TOP, holes, SB[0], SB[1]);
    for (const h of holes) K.win(g, h[0], h[1], h[2], h[3], { ...win, rows: [], fw: 0.08, sill: null, lintel: null, dep: 0.18, blinds: 0.5 });
    K.blk(B.precast, f, -0.05, y0 - 0.3, e, y0, -SET, 0.12, 0.5, 0.5); // coping slab over the projecting 3-storey block
    K.wall(B.brick, f, e, y0, f.L, TOP, [], SB[0], SB[1]); B.brick.q(f.P(e, y0, -SET), f.P(e, y0, 0), f.P(e, TOP, 0), f.P(e, TOP, -SET), 1, 1); // brick end pier (Windsor photo)
    cornice(g, -0.1, e); cornice(f, e - 0.1, f.L);
    K.blk(B.white, g, 0, ROOF - 0.5, e, ROOF - 0.42, 0, 0.05); // white head line over the band
  }

  // ---- stair hall (F_CW): 5 bays between light precast fins, each a wide + narrow light; precast floor bands; see-through to white zig-zag stairs
  { const f = F_CW, L = f.L, dep = 0.9, s0 = 0.6, s1 = L - 0.6, gy0 = 0.15, gy1 = ROOF - 0.2, nb = 5, bw = (s1 - s0) / nb;
    K.wall(B.brick, f, 0, 0, s0, TOP, [], SB[0], SB[1]); K.wall(B.brick, f, s1, 0, L, TOP, [], SB[0], SB[1]);
    K.blk(B.brick, f, s0, gy1, s1, TOP, -dep, 0, SB[0], SB[1]); cornice(f, 0, L);
    for (const s of [s0, s1]) B.white.q(f.P(s, gy0, 0), f.P(s, gy0, -dep), f.P(s, gy1, -dep), f.P(s, gy1, 0), 1, 1);
    // team world: the ground-floor flight is the modelled switchback below (from: 1); back + west end open into the lobby under CEIL
    K.stairHall(f, s0, s1, gy0, gy1, [FL[1], FL[2], FL[3]], { dep, dI: 7.5, single: true, dS: 1.2, wS: 1.45, sa: s0 + bw * 1.05, sb: s1 - bw * 1.05, from: 1, backY0: CEIL, endY0: [CEIL, gy0], floor: false,
      slabs: [[s0, s0 + bw, -dep - 0.05], [s1 - bw, s1, -dep - 0.05], [s0 + bw, s1 - bw, -dep - 2.7]] });
    const xs = []; for (let i = 0; i < nb; i++) { const a = s0 + i * bw; xs.push(a + 0.2, a + 0.2 + (bw - 0.4) * 0.64); }
    for (const x of xs.slice(1).filter((_, i) => i % 2 === 0)) K.blk(B.white, f, x - 0.04, gy0, x + 0.04, gy1, -dep, -dep + 0.12); // mullion between wide + narrow light
    for (let i = 0; i <= nb; i++) { const s = s0 + i * bw; K.blk(B.fin, f, s - 0.2, gy0, s + 0.2, gy1, -dep - 0.05, 0.25); } // m: aerial + photo: fins proud of the brick
    for (const y of [FL[1], FL[2], FL[3]]) K.blk(B.fin, f, s0, y - 0.35, s1, y + 0.05, -dep, -dep + 0.35); // floor bands
    for (const y of [FL[1] + 0.9, FL[2] + 0.9, FL[3] + 0.9, 2.9]) K.blk(B.white, f, s0, y - 0.035, s1, y + 0.035, -dep, -dep + 0.1); // thin transoms
    for (const s of [s0 + bw * 2.5]) K.store(f, s - 1.1, s + 1.1, gy0, 2.6, { dep: dep - 0.02, dI: 1, doors: [s], floor: false, ceilQ: false, back: false, ends: [false, false], furn: false, reveal: false, frame: B.white }); // entrance pair (stair photo bay 3)
    K.quad(F.farW, f, 0, 0, L, TOP, 0, 1 / 3.05, 1 / 4.3);
  }

  // ---- enterable lobby, eager shell (team world round 9d; reference/hifi-v2/interiors/krach/lobby-notes.md, Sasaki lobby + front-stair photos):
  //   speckled terrazzo, white tile ceiling (4.69) with the lower storefront zone (4.25) and its bulkheads, the honey-oak north wall, plaster
  //   returns, and the cantilevered switchback in the stair hall up to the FL1 mezzanine (grey steel stringers + soffits, pale treads,
  //   frosted-glass balustrades with a steel cap rail). Seen through the storefront, so eager; furniture and lights are the lazy plan below.
  // team world (9f, coordinator critique): the ref lobby is near-white terrazzo and light maple; ours read mid-grey and dark. Lighter
  // albedos, plus a stronger interior env probe on the big surfaces (envMapIntensity is a uniform: no new programs) for the bounce.
  const bright = (m, e) => { m.envMapIntensity = e; m.userData.keepEnvIntensity = true; return inMat(m); };
  const OAK = bright(std({ map: oakTex(), roughness: 0.5, emissive: 0x1e140c }), 1.0);
  const TRM = bright(std({ map: terrTex(), roughness: 0.18, emissive: 0x46443f }), TR_ENV);
  // 9h (critique a): the south zone read salmon. Probe A/B: the same material everywhere, sun off and map off changed nothing,
  // env off removed it: the unprojected interior probe the polished floor mirrors holds the brick across the street through
  // the glass. Keep the env's brightness but drop most of its colour (one program, keyed; night.js lampLit chains onto it).
  greyEnv(TRM, 'kTerr');
  const TR = K.addMat('kTerr', TRM), OKB = K.addMat('kOak', OAK), PL = K.addMat('kPlaster', bright(std({ color: 0xf0ede7, roughness: 0.9 }), 1.4));
  // lobby ceiling (Krach only; B.ceil is the kit's): the kit ceiling (same program) with more emissive for the bounce off the pale floor.
  // Not on the interior probe: its -Y face sees the lawn under the (lazy) floor and turned the down-facing ceiling green (9f shots)
  const CE = K.addMat('kCeil', Object.assign(K.M.ceil.clone(), { emissiveIntensity: 0.62 }));
  // 9h (critique c): at night the probe the floor mirrors is the dark blue-grey street through the glass; the terrazzo turned
  // grey-blue, so its env weight drops at night (a uniform, no new program)
  onTodLook((night) => { TRM.envMapIntensity = night ? TR_ENV_NIGHT : TR_ENV; });
  const TD = K.addMat('kTread', inMat(std({ color: 0xe4e6e6, roughness: 0.6, metalness: 0, emissive: 0x34363a }))), SG = K.addMat('kStringer', inMat(std({ color: 0x96a0a8, roughness: 0.45, metalness: 0.3, emissive: 0x14161a })));
  const FRO = K.addMat('kFrost', inMat(std({ color: 0xc5d4dc, transparent: true, opacity: 0.55, depthWrite: false, roughness: 0.3 })));
  const L0 = [[-642.05, -18.85], [-623.85, -18.85], [-623.85, -21.3], [-622.85, -21.23], [-607.75, -22.07], [-608.11, -28.65], [-608.1, -31.0], [-641.4, -31.0], [-642.6, -27.8], [-642.36, -24.2]]; // lobby + stair hall floor
  const cw = { s0: 0.6, s1: F_CW.L - 0.6 }; cw.bw = (cw.s1 - cw.s0) / 5; cw.sA = cw.s0 + cw.bw; cw.sB = cw.s1 - cw.bw;
  {
    K.fillPoly(TR, L0, FLR, 0.25);
    K.fillPoly(CE, [[-642.4, -24.5], [-623.0, -24.5], [-623.21, -27.82], [-608.11, -28.65], [-608.1, -31], [-641.4, -31], [-642.6, -27.8]], CEIL, 0.4);
    CE.q([-623.85, SCEIL, -21.3], [-622.85, SCEIL, -21.3], [-622.85, SCEIL, -24.5], [-623.85, SCEIL, -24.5], 1, 1); // storefront zone between the SW store and the stair hall
    K.wallQ(PL, [-642.4, -24.5], [-622.85, -24.5], SCEIL, CEIL); K.wallQ(PL, [-622.85, -21.23], [-622.85, -24.5], SCEIL, CEIL); // bulkheads
    K.wallQ(OKB, [-641.4, -31], [-608.1, -31], FLR, CEIL, 0.5, 0.5); // oak north wall
    K.wallQ(PL, [-608.1, -31], [-608.11, -28.65], FLR, CEIL); K.wallQ(PL, [-642.36, -24.2], [-642.6, -27.8], FLR, CEIL); K.wallQ(PL, [-642.6, -27.8], [-641.4, -31], FLR, CEIL);
    K.quad(PL, F_W, 3.6, SCEIL, F_W.L, CEIL, -0.36); // over the west storefront
    K.prism(PL, [[-623.85, -18.85], [-623.45, -18.85], [-623.45, -20.38], [-622.86, -20.40], [-622.86, -21.23], [-623.85, -21.3]], FLR, SCEIL, 1, 1, { top: false }); // jog pier
    // switchback on F_CW: flight A (east-going, inner band) to a landing at the east, flight B back west along the curtain to FL1
    const f = F_CW, P = f.P, { sA, sB } = cw;
    const para = (buf, a, ya, b, yb, lo, hi, o) => buf.q(P(a, ya + lo, o), P(b, yb + lo, o), P(b, yb + hi, o), P(a, ya + hi, o), 1, 1);
    const flight = (a, b, ya, yb, oL, oH, n) => {
      const ds = (b - a) / n, dr = (yb - ya) / n;
      for (let i = 0; i < n; i++) { const p = a + ds * i, q = p + ds, t = ya + dr * (i + 1); K.blk(TD, f, Math.min(p, q), t - dr - 0.03, Math.max(p, q), t, oL + 0.03, oH - 0.03); }
      for (const o of [oL, oH]) { para(SG, a, ya, b, yb, -0.3, 0.15, o); para(FRO, a, ya, b, yb, 0.15, 1.05, o); K.tube(B.rail, P(a, ya + 1.08, o), P(b, yb + 1.08, o), 0.025, 6); }
      SG.q(P(a, ya - 0.3, oL), P(b, yb - 0.3, oL), P(b, yb - 0.3, oH), P(a, ya - 0.3, oH), 1, 1); // soffit
    };
    const glassRail = (sa, oa, sb, ob, y) => { FRO.q(P(sa, y, oa), P(sb, y, ob), P(sb, y + 1.02, ob), P(sa, y + 1.02, oa), 1, 1); K.tube(B.rail, P(sa, y + 1.05, oa), P(sb, y + 1.05, ob), 0.025, 6); };
    flight(3.9, 8.3, FLR, 2.6, -3.55, -2.1, 14);
    K.blk(TD, f, 8.3, 2.54, 9.7, 2.6, -3.55, -0.97); K.blk(SG, f, 8.3, 2.3, 9.7, 2.54, -3.55, -0.97); K.quad(SG, f, 9.7, 2.3, 8.3, 2.6, -3.55); // landing
    glassRail(9.7, -3.55, 9.7, -0.97, 2.6); glassRail(8.3, -3.55, 9.7, -3.55, 2.6); glassRail(8.3, -0.97, 9.7, -0.97, 2.6);
    flight(8.3, 3.62, 2.6, FL[1], -2.05, -0.97, 14);
    glassRail(sA, -3.63, sB, -3.63, FL[1]); glassRail(3.6, -2.05, 3.6, -3.6, FL[1]); glassRail(12.7, -0.95, 12.7, -3.6, FL[1]); // FL1 mezzanine edges
  }

  // ---- canopy wrapping the SW corner over the lobby (m: photos; thin white slab ~1.9 m deep, lettered fascia on 3rd St, hanger rods)
  { const y = 4.45;
    K.blk(B.white, F_SW, -1.9, y, 18.8, y + 0.42, 0, 1.9); K.sign(B.sign, F_SW, 9.5, y + 0.06, 17.5, y + 0.36, 1.91);
    K.blk(B.white, F_W, 3.4, y, F_W.L, y + 0.42, 0, 1.9);
    K.blk(B.frame, F_SW, -1.9, y - 0.03, 18.8, y, 0.1, 1.85); K.blk(B.frame, F_W, 3.4, y - 0.03, F_W.L - 0.1, y, 0.1, 1.85); // soffit
    for (let s = 1.5; s < 18; s += 3.0) { const p = F_SW.P(s, y - 0.04, 1.2); K.vCyl(B.lampglass, p[0], p[2], 0.09, y - 0.05, y - 0.03, 8); } // soffit downlights
    for (const [f, s] of [[F_SW, 3], [F_SW, 9], [F_SW, 15], [F_W, 5.5]]) K.tube(B.iron, f.P(s, y + 0.42, 1.6), f.P(s, 7.2, 0), 0.03, 4);
    // east entrance canopy (Windsor photo) and north entrance canopy (g)
    K.blk(B.white, F_E1, 2.6, 4.3, 8.4, 4.65, 0, 2.2); K.blk(B.white, F_N, 28, 4.3, 35, 4.65, 0, 2.2);
    // low steps + handrails from the 3rd St sidewalk to the SW doors (m: corner photo)
    for (const [s, k] of [[9.3, 0], [14.7, 1]]) { for (let i = 0; i < 2; i++) K.blk(B.precast, F_SW, s - 2.2, 0, s + 2.2, 0.15 * (2 - i), 0, 1.9 + 0.35 * (1 - i) + 0.4); for (const d of [-2.0, 2.0]) { K.tube(B.steel, F_SW.P(s + d, 0.95, 3.0), F_SW.P(s + d, 1.25, 1.0), 0.025, 6); K.tube(B.steel, F_SW.P(s + d, 0, 3.0), F_SW.P(s + d, 0.95, 3.0), 0.025, 6); } }
  }

  // ---- roof: membrane + parapet; louvred white penthouse (m: LiDAR 23.7, Windsor photo), RTUs, roof hatch, drains
  K.flatRoof(RROOF, ROOF, { ph: TOP - ROOF, t: 0.3 });
  { const pr = [[-612, -39], [-594, -39], [-594, -29], [-612, -29]]; K.prism(B.panel, pr, ROOF, 23.4, 0.5, 0.5); K.prism(F.panel, pr, ROOF, 23.4, 0.5, 0.5);
    for (const z of [-39.05, -28.95]) for (let x = -611.5; x < -594.5; x += 0.5) K.box(B.white, x, ROOF + 2.2, z - 0.03, x + 0.06, 23.0, z + 0.03); // louvre ribs (N + S faces)
    K.box(B.coping, -612.15, 23.3, -39.15, -593.85, 23.5, -28.85);
    K.rtu(-630, -32, 3.2, 2.0, 1.7); K.rtu(-624, -37, 2.4, 1.8, 1.5); K.rtu(-586, -31, 3.6, 2.2, 1.8); K.rtu(-580, -36, 2.4, 1.8, 1.5); K.rtu(-622, -45, 2.0, 1.5, 1.3);
    K.box(B.coping, -617, ROOF, -44.5, -615, ROOF + 1.1, -42); K.box(B.duct, -600, ROOF, -26.5, -598.6, ROOF + 0.9, -25.1);
    for (const [x, z] of [[-635, -30], [-618, -36], [-602, -42.5], [-585, -26]]) K.vCyl(B.dark, x, z, 0.18, ROOF, ROOF + 0.12, 8);
  }
  // sculpture by the SW corner (m: tour photo, red abstract piece at the plaza)
  { const x = -646, z = -12; for (let i = 0; i < 6; i++) { const a = i * 0.9, r = 0.5; K.box(B.red, x + Math.cos(a) * r - 0.12, i * 0.42, z + Math.sin(a) * r - 0.12, x + Math.cos(a) * r + 0.12, i * 0.42 + 0.5, z + Math.sin(a) * r + 0.12); } K.box(B.precast, x - 0.9, 0, z - 0.9, x + 0.9, 0.35, z + 0.9); }

  // ---------- site (m: photos + SV: wide concrete forecourt with boxwood beds, young trees and lamps along 3rd St; plaza at the SW corner) ----------
  K.paths(data, C, 110);
  K.fillPoly(B.conc, [[-662, -6], [-642.4, -6], [-642.4, -18.4], [-645, -32], [-660, -32]], 0.055, 0.3); // SW plaza
  K.fillPoly(B.conc, [[-642.4, -18.4], [-572, -21.1], [-572, -12.5], [-642.4, -9.5]], 0.05, 0.3); // forecourt to the 3rd St sidewalk
  K.fillPoly(B.conc, [[-572.2, -21], [-562, -21], [-562, -44], [-572.2, -44]], 0.05, 0.3); // east entrance walk
  K.fillPoly(B.conc, [[-605, -40.7], [-597, -40.7], [-597, -60], [-605, -60]], 0.05, 0.3); // north entrance walk
  for (const [s0, s1] of [[3, 13], [19, 27], [37, 46], [52, 62]]) { const a = [-642.4 + s0, -16.6], b = [-642.4 + s1, -16.6]; K.fillPoly(B.mulch, [[a[0], a[1] - 1.3], [b[0], b[1] - 1.3 - 0.03 * (s1 - s0)], [b[0], b[1] + 1.1], [a[0], a[1] + 1.1]], 0.07, 0.5);
    const pts = []; for (let x = a[0] + 0.6; x < b[0] - 0.4; x += 1.05) pts.push([x, -16.6 + (K.R() - 0.5) * 0.9 - (x + 642.4) * 0.03 + 0.4]); K.shrubs(pts, 0.5, 0.75); }
  for (const x of [-652, -634, -620, -606, -588, -575]) K.lamp(x, x < -640 ? -7.5 : -11.2);
  for (let x = -660; x <= -644; x += 2.6) K.bollard(x, -6.6);
  for (const [x, z] of [[-655.5, -8.2], [-647.5, -8.2]]) K.planter(x, z, 1.5, 1.5, 0.7);
  K.bikeRow(-605.5, -14.6, -599.5, -14.8, 0.75); K.bikeRow(-566, -24, -566, -30, 0.5); // m: stair photo: bikes at the staples beside the stair hall
  for (const [x, z, a] of [[-657, -16, -Math.PI / 2], [-657, -22, -Math.PI / 2], [-596, -13.2, 0], [-584, -13.4, 0]]) K.bench(x, z, a);
  for (const [x, z] of [[-640, -9.0], [-607.5, -13.0], [-578, -13.0], [-566, -33]]) K.trash(x, z);
  K.box(B.red, -614.2, 0, -14.1, -614.0, 0.9, -13.9); // red standpipe (stair photo)
  const trees = [[-628, -9.8, 'linden', 0.8], [-598, -10.5, 'linden', 0.75], [-582, -11, 'oak', 0.8], [-568, -11.5, 'linden', 0.8], [-665, -20, 'oak', 0.9], [-664, -35, 'oak', 0.9], [-617.5, -16.4, 'linden', 0.42], [-612.2, -16.6, 'linden', 0.38], [-608.6, -16.7, 'linden', 0.42], [-560, -50, 'oak'], [-590, -55, 'oak'], [-625, -58, 'linden']]; // m: stair photo: three young street trees in front of the stair hall
  // ---------- lobby: colliders (module frame), nav, the lazy furniture plan ----------
  const SOL = [], pp = (f, s, o) => { const p = f.P(s, 0, o); return [p[0], p[2]]; }, strip = (f, a, b, o0, o1) => [pp(f, a, o0), pp(f, b, o0), pp(f, b, o1), pp(f, a, o1)];
  const sol = (poly, baseY, topY, x = {}) => SOL.push({ poly, ...(baseY === null ? {} : { baseY }), topY, ...x });
  const IN = { noNav: true, noProxy: true }, { s0: c0, s1: c1, bw, sA, sB } = cw;
  { // the rest of the building stays one solid mass; the lobby is open below its ceiling (proxyFrom: the far proxy still runs from the ground)
    sol([[-641.7, -31], [-574.4, -31], [-574.4, -31.2], [-572.2, -31.2], [-572.2, -40.7], [-613.7, -40.7], [-613.7, -48.6], [-632, -48.6], [-632, -44.4], [-638.1, -44.4], [-638.1, -40.6]], null, TOP);
    sol([[-607.71, -21.17], [-607.1, -21.2], [-574.4, -21.2], [-574.4, -31], [-608.1, -31], [-608.11, -28.65], [-607.75, -22.07]], null, TOP);
    sol([[-642.4, -18.5], [-623.4, -18.5], [-623.4, -20.3], [-622.80, -20.33], [-623.21, -27.82], [-608.11, -28.65], [-608.1, -31], [-641.7, -31], [-642.9, -27.8]], CEIL, TOP, { proxyFrom: 0 });
    sol(strip(F_CW, c0, c1, 0, -7.5), 9.0, TOP, { proxyFrom: 0 });
    // storefront walls between the open doors, lintels over them, the jog pier, stair-hall fins and glass
    for (const [f, a, b, o] of [[F_W, 0, 5, -0.35], [F_W, 7, F_W.L, -0.35], [F_NW, 10.25, F_NW.L, -0.3], [F_SW, 0, 8.3, -0.35], [F_SW, 10.3, 13.7, -0.35], [F_SW, 15.7, F_SW.L, -0.35]]) sol(strip(f, a, b, 0, o), null, CEIL);
    for (const [f, a, b] of [[F_SW, 8.3, 10.3], [F_SW, 13.7, 15.7], [F_W, 5, 7]]) sol(strip(f, a, b, 0, -0.35), 2.6, CEIL, IN);
    sol([[-623.85, -18.5], [-623.4, -18.5], [-623.4, -20.3], [-622.80, -20.33], [-622.86, -21.23], [-623.85, -21.3]], null, CEIL);
    for (let i = 0; i <= 5; i++) { const s = c0 + i * bw; sol(strip(F_CW, s - 0.2, s + 0.2, 0.25, -0.95), null, ROOF); }
    sol(strip(F_CW, c0, c1, -0.7, -0.95), null, 9.0);
    sol(L0, -0.3, FLR, IN); // terrazzo slab (the plinth would leave the floor at ground level)
    for (const sd of [9.3, 14.7]) sol(strip(F_SW, sd - 2.2, sd + 2.2, 0, 0.7), -0.3, FLR, { noNav: true }); // entrance thresholds, flush with the lobby floor (hotspotCovers uses `covers: [RING]`, so they move no street furniture)
    // stair: FL1 slabs, flight A treads (solid to the floor), landing, flight B treads (0.45 m deep), divider, glass balustrades
    for (const [a, b, o0] of [[c0, sA, -0.95], [sB, c1, -0.95], [sA, sB, -3.6]]) sol(strip(F_CW, a, b, o0, -7.5), 4.7, FL[1], IN);
    const steps = (a, b, ya, yb, o0, o1, n, deep) => { const ds = (b - a) / n, dr = (yb - ya) / n; for (let i = 0; i < n; i++) { const p = a + ds * i, t = ya + dr * (i + 1); sol(strip(F_CW, Math.min(p, p + ds), Math.max(p, p + ds), o0, o1), deep ? t - 0.45 : 0, t, IN); } };
    steps(3.9, 8.3, FLR, 2.6, -2.1, -3.55, 14, false);
    sol(strip(F_CW, 8.3, 9.7, -0.97, -3.55), 0, 2.6, IN);
    steps(8.3, 3.62, 2.6, FL[1], -0.97, -2.05, 14, true);
    sol(strip(F_CW, 3.62, 8.3, -2.05, -2.1), null, FL[1] + 1.05, { noProxy: true });
    sol(strip(F_CW, 3.9, 9.7, -3.55, -3.62), 0, 3.65, IN); sol(strip(F_CW, 9.7, 9.75, -0.97, -3.62), 2.6, 3.65, IN);
    sol(strip(F_CW, sA, sB, -3.6, -3.66), FL[1], FL[1] + 1.05, IN); sol(strip(F_CW, sA - 0.05, sA, -2.05, -3.6), FL[1], FL[1] + 1.05, IN); sol(strip(F_CW, sB, sB + 0.05, -0.95, -3.6), FL[1], FL[1] + 1.05, IN);
  }
  const NAV = [[-633.1, -15.5, -633.1, -22.85, 1.8], [-627.7, -15.5, -627.7, -22.85, 1.8], [-645.6, -21.8, -638.4, -21.8, 1.8]]; // the three storefront doors
  const IM = lazyMats({ // stripe: greyEnv too (the charcoal bands read brown off the same probe)
    stripe: () => greyEnv(inMat(std({ color: 0x2a2c2f, roughness: 0.25, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })), 'kStripe'), charcoal: () => inMat(std({ color: 0x34373b, roughness: 0.6 })),
    yellow: () => inMat(std({ color: 0xe8b62a, roughness: 0.55 })), tan: () => inMat(std({ color: 0xb59a78, roughness: 0.85 })), grey: () => inMat(std({ color: 0x7d8186, roughness: 0.85 })),
    // col 9h: mid-grey painted steel (was 0x6a7178 metal 0.4: read near-black)
    col: () => inMat(std({ color: 0x9ba1a7, roughness: 0.5, metalness: 0.15, emissive: 0x1c1e21 })), walnut: () => inMat(std({ color: 0x5a3b26, roughness: 0.6 })), pouf: () => inMat(std({ map: poufTex(), roughness: 0.9 })),
    white: () => inMat(std({ color: 0xf1efea, roughness: 0.4 })), plaque: () => inMat(std({ map: plaqueTex(), roughness: 0.5 })), oak: () => OAK,
    led: () => std({ color: 0xffffff, emissive: 0xf7f9fc, emissiveIntensity: 2 }), drum: () => std({ color: 0xffe2b8, emissive: 0xffe2b8, emissiveIntensity: 1.4, roughness: 0.6 }),
  });
  const LC = CEIL - FLR, LS = SCEIL - FLR, lp = (s, o) => pp(F_CW, s, o); // kit y = module y - FLR
  const plan = (I) => {
    const rect = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    const up = (Bf, x0, x1, z0, z1, y, uvs) => Bf.q([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], 1, 1, uvs);
    { const S = I.buf('stripe'); for (const [x0, x1, z0, z1] of [[-641, -608.5, -30.75, -30.55], [-641, -611, -26.6, -26.2], [-641.5, -625, -22.35, -22.0], [-634, -609, -28.55, -28.3], [-638, -629, -24.35, -24.0], [-627, -619, -27.55, -27.3]]) up(S, x0, x1, z0, z1, 0.004); } // the dark terrazzo spine stripes
    for (const [x, z] of [[-620.2, -27.99], [-617.2, -28.15], [-614.2, -28.32], [-611.2, -28.49]]) I.column(x, z, { r: 0.2, cr: 0.3, seg: 16, y1: LC, mat: 'col' }); // grey steel columns (photo; 9h: slimmer, collider kept at 0.3)
    for (const [x, z] of [[-636, -24.5], [-629.5, -24.5]]) I.column(x, z, { r: 0.2, cr: 0.3, seg: 16, y1: LS, mat: 'col' });
    // SW window lounge: yellow chairs facing in, small white tables
    for (const x of [-641.0, -639.3, -637.4, -636.0]) I.chair(x, -20.0 + (x === -639.3 ? 0.1 : x === -636.0 ? 0.05 : 0), { yaw: 0, mat: 'yellow', legMat: 'charcoal' });
    for (const x of [-640.15, -636.7]) I.table(x, -20, { r: 0.28, h: 0.5, chairs: 0, mat: 'white', legMat: 'charcoal' });
    I.table(-630.4, -20.3, { r: 0.3, chairs: 0, mat: 'white', legMat: 'charcoal' }); I.chair(-631.0, -20.3, { yaw: -Math.PI / 2, mat: 'yellow', legMat: 'charcoal' }); I.chair(-629.8, -20.3, { yaw: Math.PI / 2, mat: 'yellow', legMat: 'charcoal' });
    // box-bench run (tan / grey upholstered blocks) and patterned poufs
    [[-639.5, -25.625], [-637.5, -25.625], [-639.5, -26.875], [-637.5, -26.875]].forEach(([x, z], i) => I.box(I.buf(i === 0 || i === 3 ? 'tan' : 'grey'), x, 0.225, z, 2.0, 0.45, 1.25));
    I.collide(rect(-640.5, -636.5, -27.5, -25), 0, 0.45, { surface: 'wood' });
    for (const [x, z] of [[-637.2, -23.6], [-636.3, -23.0]]) { I.column(x, z, { r: 0.32, seg: 12, y1: 0.42, mat: 'pouf' }); const T = I.buf('pouf'); for (let i = 0; i < 12; i++) { const a0 = (i / 12) * Math.PI * 2, a1 = ((i + 1) / 12) * Math.PI * 2; T.q([x, 0.42, z], [x + Math.sin(a1) * 0.32, 0.42, z + Math.cos(a1) * 0.32], [x + Math.sin(a0) * 0.32, 0.42, z + Math.cos(a0) * 0.32], [x, 0.42, z], 1, 1); } }
    I.box(I.buf('walnut'), -639.5, 0.225, -30.2, 2.2, 0.45, 0.5); I.collide(rect(-640.6, -638.4, -30.45, -29.95), 0, 0.45, { surface: 'wood' });
    I.loungeSeating(-627.5, -28.9, { n: 3, mat: 'grey', tableMat: 'walnut' });
    I.table(-633.5, -28.2, { r: 0.35, chairs: 0, mat: 'white', legMat: 'charcoal' }); I.chair(-634.4, -28.2, { yaw: -Math.PI / 2, mat: 'yellow', legMat: 'charcoal' }); I.chair(-632.6, -28.2, { yaw: Math.PI / 2, mat: 'yellow', legMat: 'charcoal' });
    // Dean's Commons (east, under the mezzanine edge): oak round tables, a long table, the banquette run with two-tops
    const dc = { mat: 'oak', legMat: 'charcoal', chairMat: 'charcoal' };
    for (const [x, z] of [[-618.7, -26.4], [-615.7, -26.6], [-612.7, -26.8]]) I.table(x, z, { r: 0.45, chairs: 4, ...dc });
    I.table(-611.0, -24.6, { w: 2.4, d: 1.0, chairs: 3, ...dc });
    I.box(I.buf('grey'), -616.2, 0.22, -30.65, 9.6, 0.44, 0.6); I.box(I.buf('grey'), -616.2, 0.67, -30.875, 9.6, 0.46, 0.15); I.collide(rect(-621, -611.4, -30.95, -30.35), 0, 0.9, { surface: 'wood' });
    for (const x of [-619.9, -617.5, -615.1, -612.7]) { I.table(x, -29.85, { w: 0.7, d: 0.7, chairs: 0, ...dc }); I.chair(x, -29.05, { yaw: 0, mat: 'yellow', legMat: 'charcoal' }); }
    // drum pendants over the tables and lounges
    { const Dm = I.buf('drum'), Cd = I.buf('charcoal');
      for (const [x, z] of [[-618.7, -26.4], [-615.7, -26.6], [-612.7, -26.8], [-611.0, -24.6], [-627.5, -28.9], [-633.5, -28.2]]) {
        for (let i = 0; i < 12; i++) { const a0 = (i / 12) * Math.PI * 2, a1 = ((i + 1) / 12) * Math.PI * 2, e0 = [x + Math.sin(a0) * 0.3, z + Math.cos(a0) * 0.3], e1 = [x + Math.sin(a1) * 0.3, z + Math.cos(a1) * 0.3];
          Dm.q([e0[0], 2.72, e0[1]], [e1[0], 2.72, e1[1]], [e1[0], 3.0, e1[1]], [e0[0], 3.0, e0[1]], 1, 1); Dm.q([x, 2.72, z], [e0[0], 2.72, e0[1]], [e1[0], 2.72, e1[1]], [x, 2.72, z], 1, 1); }
        I.beam(Cd, [x, 3.0, z], [x, LC, z], 0.012);
      } }
    // LED slot lights in the tile ceilings and the mezzanine soffits
    const led = (a, b, y) => I.fixtureStrip(a, b, y, { w: 0.06, mat: 'led', housing: false });
    for (const z of [-25.6, -27.4, -29.4]) led([-641.5, z], [-623.6, z], LC - 0.01);
    for (const z of [-20.2, -22.6]) led([-641.6, z], [-624.2, z], LS - 0.01);
    led(lp(4, -5.5), lp(12, -5.5), LC - 0.01); for (const o of [-2, -5.5]) led(lp(13.2, o), lp(15.2, o), LC - 0.01); led(lp(1, -4), lp(3.3, -4), LC - 0.01);
    // north wall: two door portals (charcoal panel in an oak frame), the display case, the donor plaque
    { const Ch = I.buf('charcoal'), Ok = I.buf('oak');
      for (const [x, w] of [[-632.5, 1.9], [-609.9, 1.5]]) {
        I.box(Ch, x, 1.35, -30.97, w, 2.7, 0.04);
        for (const d of [-1, 1]) I.box(Ok, x + d * (w / 2 + 0.06), 1.41, -30.8, 0.12, 2.82, 0.4);
        I.box(Ok, x, 2.82, -30.8, w + 0.24, 0.12, 0.4); I.collide(rect(x - w / 2 - 0.12, x + w / 2 + 0.12, -31, -30.6), 0, 2.88);
      }
      I.box(Ok, -624.5, 0.45, -30.75, 1.2, 0.9, 0.5); I.box(I.buf('glass'), -624.5, 1.45, -30.75, 1.2, 1.1, 0.5); I.box(Ok, -624.5, 2.03, -30.75, 1.24, 0.06, 0.54); I.collide(rect(-625.12, -623.88, -31, -30.5), 0, 2.06);
      I.buf('plaque').q([-628.92, 1.3, -30.95], [-627.48, 1.3, -30.95], [-627.48, 2.2, -30.95], [-628.92, 2.2, -30.95], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
      I.box(I.buf('white'), -628.2, 1.75, -30.975, 1.54, 1.0, 0.04);
    }
    for (const [x, z, r] of [[-639, -23, 3], [-630, -22, 3], [-616, -26.5, 3.5], [-613, -29.8, 3], [-627.5, -28.9, 2.5], [-620, -22, 2.5], [-611, -24.6, 3]]) I.lightPool(x, z, r, { intensity: 0.5 });
    for (const [x, y, z] of [[-637, 3.7, -26], [-628, 3.7, -27], [-616, 4.0, -25.5], [-612, 3.7, -29.5]]) I.light(x, y, z, { intensity: 13, distance: 14 });
    I.interior({ x0: -642.3, x1: -623.4, z0: -31, z1: -18.85 }, 0, LC); I.interior({ x0: -623.4, x1: -608.1, z0: -31, z1: -22.05 }, 0, 8.84);
    for (const [x, z] of [[-633.1, -20], [-627.7, -20], [-640.8, -21.8]]) I.navDisc(x, z, 1.2);
  };
  const lz = lazyInterior(plan, { baseY: FLR, origin: [0, 0], yaw: 0, materials: IM, name: 'krach-interior' },
    { anchor: [-625, -25], show: 40, see: 90, entrances: [[-633.1, -18.6, 1.4], [-627.7, -18.6, 1.4], [-642.5, -21.8, 1.4], [-615.3, -21.6, 2.5]] });
  // team world: the trees off the pad (2.2 m+ outside the ring) are set on the terrain in afterLift (trees.js relift).
  // buildWalkTrees re-writes its instance matrices from its own tree list on every update, so moving instances did not stick.
  const keepXZ = (x, z) => { if (inPoly(x, z, RING)) return true; for (let i = 0, j = RING.length - 1; i < RING.length; j = i++) { const [ax, az] = RING[j], dx = RING[i][0] - ax, dz = RING[i][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); if (Math.hypot(x - ax - dx * t, z - az - dz * t) < 2.2) return true; } return false; };
  const out = K.finishH({ solids: [...SOL, ...lz.solids], centre: C, trees, stats: {} });
  // interiorFog 0.25 (team world, 9f): the default 7x dusty-interior air veiled the 33 m lobby grey by day; a quarter of outdoor air
  Object.assign(out, { boxes: lz.boxes, interiorBoxes: lz.interiorBoxes, interiorFog: 0.25, lights: lz.lights, navOpen: [...NAV, ...lz.navOpen], interior: lz.interior, footprints: [RING], covers: [RING], noGrass: [RING] }); // covers/noGrass: the world layers see the one footprint solid they saw before the lobby split it
  // team world: krach-near (building + site, > 160 m with the walks) and the props took the module median, 0.72 m above the
  // building's lifted pad, while the colliders, far LOD and lazy interior follow the building: keep them all on the building's lift,
  // then drape the site (everything 2.2 m or more outside the ring: walks, plaza, beds, lamps, benches, trees) onto the terrain
  // after the loader lifts the module (afterLift), since the ground around the pad falls 0.4-0.8 m west/north and rises 0.3 m east.
  const far = out.group.children.find((c) => c.name === 'krach-far');
  const site = out.group.children.filter((c) => c !== far && (c.name === 'krach-near' || c.name === 'props'));
  if (far) for (const c of site) c.userData.liftWith = far;
  out.afterLift = ({ terrain: T }) => {
    const keep = keepXZ;
    const w = new Vector3(), inv = new Matrix4(), m4 = new Matrix4(), base = new Vector3();
    for (const c of site) {
      c.updateMatrixWorld(true); c.getWorldPosition(base); // base.y: the lift the site was designed on (site y 0 = ground)
      if (c.relift) { c.relift((x, z, y) => { const h = T.heightAt(x, z) - base.y; return keep(x, z) && h <= y + 0.05 ? null : h; }); continue; } // props: the tree group (its instances and impostors)
      c.traverse((m) => {
        if (!m.isMesh || !m.geometry?.attributes?.position) return;
        if (m.isInstancedMesh) {
          for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, m4); w.setFromMatrixPosition(m4).applyMatrix4(m.matrixWorld); if (keep(w.x, w.z)) continue; const dy = T.heightAt(w.x, w.z) - base.y; m4.elements[13] += dy / (m.matrixWorld.elements[5] || 1); m.setMatrixAt(i, m4); }
          m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere?.(); return;
        }
        const g = m.geometry.clone(), P = g.attributes.position; inv.copy(m.matrixWorld).invert(); let n = 0;
        for (let i = 0; i < P.count; i++) { w.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); if (keep(w.x, w.z)) continue; w.y += T.heightAt(w.x, w.z) - base.y; w.applyMatrix4(inv); P.setXYZ(i, w.x, w.y, w.z); n++; }
        if (n) { g.computeBoundingSphere(); g.computeBoundingBox(); m.geometry = g; } else g.dispose();
      });
    }
  };
  out.group.traverse((m) => { if (m.isMesh && m.material?.userData?.interior) m.castShadow = false; }); // eager lobby shell: no sun-cascade draws (the brick shell shades it)
  out.view = { x: -662, z: 4, yaw: Math.atan2(-(C[0] + 662), -(C[1] - 4)) };
  return out;
}
