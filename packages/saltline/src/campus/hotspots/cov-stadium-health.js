// Stadium Ave health cluster. Coverage build (academic-core, taken over from world's generic massing).
//  - Heine Pharmacy Building (RHPH, way/117146482): five-storey red brick block, tall narrow full-height window slots grouped in
//    the middle of each long face with blank brick ends, a light panel in each slot under two thin light belts near the top, a
//    light coping, a recessed glazed entrance with piers in the middle of the SE face (onto the walks), mech penthouse; a lower
//    curved wing to the south (h 9.5) and a flat west annex with roof plant. Lidar top 21.1.
//  - Johnson Hall of Nursing (JNSN, way/117146488): a cantilevered exposed-aggregate concrete upper storey with one ribbon of
//    windows high up and vertical concrete fins between them, over a recessed red-brick ground floor. Lidar top 12.
//  - Purdue University Student Health Center (PUSH, way/117146486): four-storey red brick bar, white sash windows in stone
//    surrounds, stone belts and cornice, red tile hip roof (ridge ~15.9), a brick stair tower with a glass-block strip over the
//    urgent-care door, a glazed vestibule onto the west parking; a two-storey flat annex with tall windows to the NE.
//  - Six chapter-house-sized buildings tagged building=school on Stadium Ave / University St (501, 503, 519, 525, 607, 608):
//    frat kit (brick, grey shingle cross-hip roof, columned porch on the south street side), from the Esri ortho only.
// Sources: Flickr photos in data/raw/alt-academic-core/hc-* (BoilerMap, reference/alt/cov-health/), Esri ortho
// (.scratch/aer/hc.jpg, hcol.jpg, h251.jpg, h867.jpg, reference only), lidar tops.
import { covMerged, greekHouse as house, frames, rect, simplify, panel } from './lib/alt-academic-core-cov.js';
import { offsetRing } from './lib/g3-southwest-kit.js';
import { roomkit } from '../roomkit/index.js';
import L_HEINE from '../roomkit/layouts/cov-heine.json';
import L_JNSN from '../roomkit/layouts/cov-jnsn.json';
import L_PUSH from '../roomkit/layouts/cov-push.json';

const segD = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L2)); return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t); };
const nearF = (FR, p) => FR.reduce((b, f) => (segD(p, f.a, f.b) < segD(p, b.a, b.b) ? f : b));
const quad = (f, u0, u1, d0, d1) => [f.P(u0, 0, d0), f.P(u1, 0, d0), f.P(u1, 0, d1), f.P(u0, 0, d1)].map((q) => [q[0], q[2]]);
const box = (K, mat, f, u0, u1, d0, d1, y0, y1, o) => K.prism(mat, quad(f, u0, u1, d0, d1), y0, y1, o);

// ---- Heine Pharmacy -----------------------------------------------------------------------------------------------
const HEINE_MAIN = [[-185.3, -286.6], [-171.7, -286.5], [-147.3, -306.9], [-140.3, -298.6], [-138.5, -300.1], [-134.8, -295.6], [-131.4, -291.6], [-133.3, -290], [-126.1, -281.4], [-155.3, -256.9], [-185.3, -263.5]];
const HEINE_WING = [[-185.3, -263.5], [-155.3, -256.9], [-153.9, -255.2], [-157.4, -252.3], [-160.9, -249.4], [-160.1, -248.5], [-170.9, -239.4], [-173.1, -241.6], [-174.9, -242.8], [-176.9, -243.2], [-188.3, -243.2], [-188.3, -250.4], [-185.3, -250.4]];
const HEINE_FP = [[-196.1, -285.8], [-196.1, -250.4], [-188.3, -250.4], [-188.3, -243.2], [-176.9, -243.2], [-174.9, -242.8], [-173.1, -241.6], [-170.9, -239.4], [-160.1, -248.5], [-160.9, -249.4], [-157.4, -252.3], [-153.9, -255.2], [-155.3, -256.9], [-126.1, -281.4], [-133.3, -290], [-131.4, -291.6], [-134.8, -295.6], [-138.5, -300.1], [-140.3, -298.6], [-147.3, -306.9], [-171.7, -286.5], [-185.3, -286.6], [-185.3, -285.8]];
const HEINE_ENT = [-140.7, -269.15], HEINE_H = 21.1, SLOT = 0.9, SBAY = 4.3;
const HEINE_SE = [[-126.1, -281.4], [-155.3, -256.9], [-151.5, -252.3], [-122.3, -276.8]]; // walk / plaza along the entrance face

const heine = {
  id: 'cov-heine', osm: ['way/117146482'], c: [-160, -275], footprint: HEINE_FP,
  parts: [
    {
      ring: HEINE_MAIN, h: HEINE_H, mat: 'brick', plinth: { mat: 'conc', h: 0.4, out: 0.03 },
      bands: [{ mat: 'conc', y: 17.75, h: 0.22, out: 0.05 }, { mat: 'conc', y: 18.7, h: 0.22, out: 0.05 }],
      win: { bay: SBAY, minEnd: 7.5, w: SLOT, frame: 'frameDk', sill: null, depth: 0.22, minL: 16, rows: [{ v: 0.45, h: 19.9 }] },
      roof: { type: 'flat', parapet: 0.9, coping: 'conc', mat: 'membraneDk', cornice: { mat: 'conc', h: 0.75, out: 0.06 }, units: [[-147, -302, -137, -293, 3.6], [-163, -292, -151, -288.5, 1.2], [-158, -284, -146, -281, 1.0]] },
    },
    {
      ring: HEINE_WING, h: 9.5, mat: 'brick', plinth: { mat: 'conc', h: 0.4, out: 0.03 },
      win: { bay: 3.0, minEnd: 1.2, w: 1.5, frame: 'frameDk', sill: 'conc', depth: 0.18, rows: [{ v: 1.0, h: 2.1 }, { v: 4.9, h: 2.1 }] },
      roof: { type: 'flat', parapet: 0.7, coping: 'conc', mat: 'membraneDk' },
    },
    {
      ring: rect(-196.1, -285.8, -185.3, -250.4), h: 8.5, mat: 'brick', simplify: false, plinth: { mat: 'conc', h: 0.4, out: 0.03 },
      win: { bay: 4.0, minEnd: 1.5, w: 1.2, frame: 'frameDk', sill: 'conc', rows: [{ v: 1.2, h: 1.6 }, { v: 4.8, h: 1.6 }] },
      roof: { type: 'flat', parapet: 0.6, coping: 'conc', units: [[-194.5, -283, -187.5, -276, 2.0], [-194, -272, -188, -266, 1.4], [-194.5, -262, -187.5, -254, 1.8]] },
    },
  ],
  pads: [HEINE_SE],
  extra({ K, GK, out, solids }) {
    const { info } = out.parts[0], fe = nearF(info.map((i) => i.f), HEINE_ENT), it = info.find((i) => i.f === fe), uc = fe.uOf(HEINE_ENT);
    // light spandrel panel in every slot, below the belts
    for (const { f, centres } of info) for (const c of centres) panel(K, 'conc', f, c - SLOT / 2 - 0.02, c + SLOT / 2 + 0.02, 15.9, 17.5, 0.05);
    // the entrance: a glazed screen across the two middle bays, conc lintel, four piers
    const c3 = it.centres.length ? it.centres.reduce((b, c) => (Math.abs(c - uc) < Math.abs(b - uc) ? c : b)) : uc;
    const mid = it.centres.length % 2 === 0 ? it.centres[it.centres.length / 2 - 1] + SBAY / 2 : c3;
    const g0 = mid - SBAY * 0.75, g1 = mid + SBAY * 0.75;
    box(K, 'brick', fe, g0 - 0.1, g1 + 0.1, -0.05, 0.02, 0, 3.3); // close the slot recesses behind the screen
    panel(K, 'glassDoor', fe, g0, g1, 0, 3.0, 0.06);
    for (let i = 0; i <= 6; i++) { const u = g0 + ((g1 - g0) * i) / 6; panel(K, 'frameDk', fe, u - 0.05, u + 0.05, 0, 3.0, 0.08); }
    panel(K, 'frameDk', fe, g0, g1, 2.35, 2.45, 0.08);
    box(K, 'conc', fe, g0 - 0.6, g1 + 0.6, -0.02, 0.35, 3.0, 3.55);
    for (const u of [g0 - 0.3, mid - SBAY / 4, mid + SBAY / 4, g1 + 0.3]) {
      box(K, 'conc', fe, u - 0.28, u + 0.28, -0.02, 0.55, 0, 3.55);
      solids.push({ poly: quad(fe, u - 0.28, u + 0.28, 0, 0.55), baseY: 0, topY: 3.6, noNav: true });
    }
    void GK;
  },
};

// ---- Johnson Hall of Nursing --------------------------------------------------------------------------------------
const JNSN = [[-101.9, -231.9], [-119.5, -253.5], [-121, -254.8], [-123.5, -252.8], [-127, -257], [-140.5, -246], [-139.2, -244.4], [-144.5, -239.7], [-125.9, -216.1], [-125.1, -216.7], [-123.7, -217.8], [-120.3, -213.6], [-111.2, -221], [-106.6, -224.7], [-108.3, -226.8], [-104.9, -229.5]];
const JN_UP = simplify(JNSN, 0.9), JN_BASE = offsetRing(JN_UP, -1.3, true), JN_Y = 4.2, JN_H = 12, FBAY = 2.7;
const nursing = {
  id: 'cov-jnsn', osm: ['way/117146488'], c: [-123, -235], footprint: JNSN,
  parts: [
    {
      ring: JN_BASE, h: JN_Y, mat: 'brick', simplify: false, roof: { type: 'none' },
      win: { bay: 3.4, minEnd: 1.4, w: 1.6, frame: 'frameDk', sill: null, depth: 0.12, mull: [0.33, 0.67], rows: [{ v: 0.55, h: 2.9 }] },
      doors: [{ at: [-110.7, -242.7], w: 2.2, h: 2.6, frame: 'frameDk', mull: [0.5] }, { at: [-132.5, -224.0], w: 2.0, h: 2.6, frame: 'frameDk' }],
    },
    {
      ring: JN_UP, y0: JN_Y, h: JN_H, mat: 'concAgg', simplify: false, solid: false,
      win: { bay: FBAY, minEnd: 0.9, w: 1.85, frame: 'frameBr', sill: null, depth: 0.14, rows: [{ v: 7.75, h: 1.15 }] },
      roof: { type: 'flat', parapet: 0.6, coping: 'concAgg', mat: 'membrane', units: [[-126, -240, -120, -234, 1.6]] },
    },
  ],
  extra({ K, out, solids }) {
    K.prism('concAgg', JN_UP, JN_Y - 0.35, JN_Y, { bottom: true }); // soffit slab of the cantilever
    for (const { f, centres } of out.parts[1].info) {
      const us = centres.length ? [centres[0] - FBAY / 2, ...centres.map((c) => c + FBAY / 2)] : [];
      for (const u of us) if (u > 0.25 && u < f.L - 0.25) box(K, 'concAgg', f, u - 0.15, u + 0.15, -0.02, 0.32, JN_Y + 0.35, JN_H - 0.05);
    }
    // the cantilever over the recessed ground floor, as a collider (no nav on it)
    solids.push({ poly: JN_UP, baseY: JN_Y - 0.35, topY: JN_H, noNav: true });
  },
};

// ---- Student Health Center ----------------------------------------------------------------------------------------
const PUSH_BAR = [[-197.8, -368.6], [-193.2, -363], [-194.4, -362], [-195, -361.5], [-189.5, -354.7], [-187.6, -356.3], [-165, -328.5], [-154.3, -338.1], [-186.6, -377.7]];
const PUSH_ANNEX = [[-165, -328.5], [-165.4, -328.2], [-169.5, -324.9], [-171.6, -323.1], [-169.8, -320.9], [-173.6, -317.7], [-164.5, -306.6], [-141.2, -325.6], [-148.9, -335], [-152.6, -339.5], [-154.3, -338.1]];
const PUSH_FP = [[-197.8, -368.6], [-193.2, -363], [-194.4, -362], [-195, -361.5], [-189.5, -354.7], [-187.6, -356.3], [-165, -328.5], [-165.4, -328.2], [-169.5, -324.9], [-171.6, -323.1], [-169.8, -320.9], [-173.6, -317.7], [-164.5, -306.6], [-141.2, -325.6], [-148.9, -335], [-152.6, -339.5], [-154.3, -338.1], [-186.6, -377.7]];
const PE = 12.6, FSW = nearF(frames(simplify(PUSH_BAR)), [-176.3, -342.4]), UT0 = FSW.uOf([-176.3, -342.4]) - 2.6, TW = 7.6;
const TOWER = quad(FSW, UT0, UT0 + TW, -0.3, 0.7), VEST = quad(FSW, UT0 + 3.8, UT0 + 8.8, 0.6, 4.0), TP = (u, d) => { const q = FSW.P(u, 0, d); return [q[0], q[2]]; };
const PWIN = { bay: 3.6, minEnd: 1.6, w: 1.3, frame: 'frameW', sill: 'limep', head: 'limep', headH: 0.18, tran: [0.5], depth: 0.16, rows: [{ v: 1.15, h: 1.7 }, { v: 4.5, h: 1.7 }, { v: 7.55, h: 1.7 }, { v: 10.5, h: 1.6 }] };
const push = {
  id: 'cov-push', osm: ['way/117146486'], c: [-172, -342], footprint: PUSH_FP,
  parts: [
    {
      ring: PUSH_BAR, h: PE, mat: 'brick', plinth: { mat: 'limep', h: 0.7, out: 0.04 },
      bands: [{ mat: 'limep', y: 3.6, h: 0.22 }, { mat: 'limep', y: 9.75, h: 0.14 }, { mat: 'limep', y: 10.15, h: 0.14 }],
      win: PWIN,
      roof: { type: 'hip', mat: 'tile', run: 7.1, slope: 0.46, oh: 0.6, fascia: 'limep', fh: 0.25, soffit: 'soffit', cornice: { mat: 'limep', h: 0.5, out: 0.14 } },
    },
    {
      ring: TOWER, h: PE + 3.0, mat: 'brick', simplify: false, plinth: { mat: 'limep', h: 0.7, out: 0.04 }, bands: [{ mat: 'limep', y: 3.6, h: 0.22 }],
      win: { none: true }, doors: [{ at: TP(UT0 + 2.0, 0.7), w: 1.8, h: 2.5, v0: 0.15, frame: 'frameAl', glass: 'glassDoor', mull: [0.5] }],
      roof: { type: 'flat', parapet: 0.5, coping: 'limep', cornice: { mat: 'limep', h: 0.45, out: 0.12 } },
    },
    {
      ring: PUSH_ANNEX, h: 7.0, mat: 'brick', plinth: { mat: 'limep', h: 0.6, out: 0.04 },
      win: { bay: 5.4, minEnd: 1.8, w: 3.1, frame: 'frameAl', sill: 'limep', head: null, mull: [0.5], tran: [0.62], depth: 0.2, rows: [{ v: 1.0, h: 4.1 }] },
      doors: [{ at: [-152.85, -316.1], w: 3.0, h: 3.6, v0: 0.6, steps: 4, stepW: 7, frame: 'frameAl', mull: [0.5], tran: [0.7], recessMat: 'limep' }],
      roof: { type: 'flat', parapet: 0.6, coping: 'limep', units: [[-160, -322, -154, -317, 1.6]] },
    },
    { ring: VEST, h: 3.2, mat: 'frameAl', simplify: false, win: { none: true }, cw: VEST.map((_, i) => ({ edge: i, full: true, inset: 0.05, v0: 0.05, v1: 2.9, bay: 1.25, fh: 2.9 })), roof: { type: 'flat', parapet: 0.25, coping: 'frameAl', mat: 'membraneDk' } },
  ],
  pads: [quad(FSW, UT0 - 4, UT0 + 13, 0, 7)],
  extra({ K }) {
    // glass-block strip in a stone surround over the door, louvre near the top, canopy over the door
    const f = { ...FSW, P: (u, v, d = 0) => FSW.P(u, v, d + 0.7) };
    panel(K, 'limep', f, UT0 + 0.95, UT0 + 3.05, 4.1, 12.45, 0.03);
    panel(K, 'glassBlk', f, UT0 + 1.15, UT0 + 2.85, 4.3, 12.25, 0.06);
    panel(K, 'limep', f, UT0 + 2.8, UT0 + 4.8, PE + 0.9, PE + 2.1, 0.03); panel(K, 'frameDk', f, UT0 + 2.95, UT0 + 4.65, PE + 1.05, PE + 1.95, 0.05);
    box(K, 'conc', FSW, UT0 + 0.4, UT0 + 3.8, 0.7, 2.9, 2.85, 3.05, { bottom: true });
  },
};

// ---- chapter-house-sized 'school' buildings (frat kit) --------------------------------------------------------------
const HOUSES = [
  { id: 'su-501', osm: ['way/301840867'], h: 11.4, mat: 'brick', porch: { at: [-465.4, -235.8], w: 6, d: 2.6, h: 5.0 },
    ring: [[-472, -272.4], [-471.8, -248.7], [-477.9, -248.7], [-477.9, -244.9], [-478.8, -244.9], [-478.7, -242.9], [-477.8, -242.9], [-477.8, -235.7], [-453, -235.9], [-453.1, -248.7], [-458.8, -248.6], [-458.8, -255.3], [-458.2, -255.3], [-458.3, -264.7], [-459, -264.7], [-459.1, -272.3], [-463.7, -272.2], [-463.7, -274.2], [-468.4, -274.2], [-468.4, -272.4]] },
  { id: 'su-503', osm: ['way/301841249'], h: 10.4, mat: 'brickBr', porch: { at: [-255, -233.9], w: 5.5, d: 2.4, h: 4.6 },
    ring: [[-268.2, -244.1], [-268.4, -234.2], [-242.1, -233.5], [-242.1, -234.7], [-239.1, -234.6], [-238.9, -242.4], [-241.8, -242.5], [-241.8, -243.5]] },
  { id: 'su-519', osm: ['way/301841248'], h: 11.6, mat: 'brickDk', porch: { at: [-255.5, -254.55], w: 6, d: 2.6, h: 5.0 },
    ring: [[-265.9, -267.1], [-265.9, -254.6], [-245.1, -254.5], [-245.1, -263.5], [-242.5, -263.4], [-242.5, -270.1], [-243.6, -270.1], [-243.5, -282.1], [-261.5, -282.2], [-261.6, -273.3], [-256.1, -273.3], [-256.1, -267.1], [-257.8, -267.1], [-257.8, -271], [-262.6, -271], [-262.6, -267.1]] },
  { id: 'su-525', osm: ['way/301841254'], h: 10.1, mat: 'brickTn', porch: { at: [-256.5, -291], w: 4.4, d: 2.2, h: 4.4, cols: 2 },
    ring: [[-265.9, -314.1], [-266.4, -292.5], [-258.4, -292.3], [-258.5, -291.1], [-254.5, -291], [-254.4, -292.3], [-244.9, -292.1], [-244.7, -302.2], [-248.6, -302.3], [-248.3, -313.7]] },
  { id: 'su-607', osm: ['way/301841253'], h: 13.3, mat: 'brick', porch: { at: [-252.75, -340.6], w: 7, d: 2.8, h: 5.8 },
    ring: [[-264.1, -377.4], [-264.1, -367.8], [-260.1, -367.9], [-260, -348.5], [-257.6, -348.5], [-257.6, -341.5], [-254.2, -341.6], [-254.2, -340.6], [-251.3, -340.6], [-251.3, -341.5], [-239.1, -341.5], [-239.1, -350.3], [-242.6, -350.3], [-242.7, -355.3], [-239.2, -355.3], [-239.2, -363.3], [-242.7, -363.3], [-242.7, -369.5], [-245.3, -369.5], [-245.3, -377.5]] },
  { id: 'su-608', osm: ['way/301841251'], h: 12.0, mat: 'brickBr', porch: { at: [-290.9, -355.25], w: 6, d: 2.6, h: 5.0 },
    ring: [[-302.9, -383.6], [-302.9, -377.1], [-298.5, -377.1], [-298.5, -373.7], [-300.1, -373.7], [-300, -367], [-298.3, -367], [-298.2, -355.2], [-283.5, -355.3], [-283.7, -383.7]] },
];

export async function build(G = {}) {
  const houses = HOUSES.map((o) => ({ ...house(o), id: 'cov-stadium-' + o.id }));
  // each building's terrain base, as covMerged takes it (median round its footprint bbox), for its room-kit interior
  const Tr = G && G.terrain && !G.terrain.flat ? G.terrain : null;
  const baseOf = (fp) => {
    if (!Tr) return 0;
    const xs = fp.map((q) => q[0]), zs = fp.map((q) => q[1]);
    return Tr.footprintBaseY(rect(Math.min(...xs) - 0.5, Math.min(...zs) - 0.5, Math.max(...xs) + 0.5, Math.max(...zs) + 0.5));
  };
  const bases = [heine, nursing, push].map((s) => baseOf(s.footprint));
  const r = covMerged('cov-stadium-health', [[heine, nursing, push], houses], G, { x: -112, z: -318, tx: -150, tz: -285 });
  // plan-driven room-kit interiors (tools/plans/buildings/cov-heine.json, cov-jnsn.json, cov-push.json)
  [L_HEINE, L_JNSN, L_PUSH].forEach((L, i) => roomkit(null, L, { baseY: bases[i] }).finish(r, { auto: true, stoops: false }));
  return r;
}
