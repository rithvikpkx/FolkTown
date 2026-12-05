// Hotspot: aerospace and propulsion cluster by the airport, coverage batch B (alt/academic-eng, far-west list), from the ESRI
// aerial and OSM tags: Saab West Lafayette (a two-storey office and glass entry block on the north front of a tall flat-roofed
// grey-panel assembly hall), the big flat-roofed white-panel works at (-2105, 1238), and the Maurice J. Zucrow Laboratories
// group: Zucrow Combustion Research Lab, Chaffee Hall and four unnamed test-cell and shop buildings (flat roofs, buff block or
// corrugated metal, few windows, roll-up doors). No exterior photos used; coverage bar only.
import { dpModule, dpLod } from './lib/alt-academic-eng-dp-kit.js';

export const ID = 'ae-west-b';
const NONE = { t: 'none' };
const ROLL = (at, w = 4.5) => ({ at, w, h: 4.2, cmat: 'corr', cd: 0.5 });
const MAN = (at) => ({ at, w: 1.1, h: 2.3, cmat: 'dpanel', cd: 1.2 });
const lab = (id, wall, top, doors, seed, win = { t: 'punched', bay: 6.0, w: 1.4, h: 1.4, sill: 1.2, reveal: 'precast' }) => ({
  id, top, ph: 0.6, storey: top, ground: top, wall, tint: [0.12, 0.15, 0.18], seed, win, doors,
  plinth: { mat: 'precast', h: 0.3 }, cornice: { mat: wall === 'corr' ? 'white' : 'precast', h: 0.35, o: 0.06 }, rtu: 2,
});

const SPECS = [
  { // Saab: two-storey front office band along the north of the hall
    id: 'way/993769662', ring: [[-2643, 1190], [-2610, 1190], [-2588, 1189.5], [-2515, 1189], [-2515, 1208.5], [-2643, 1209]], top: 8.0, ph: 0.8, storey: 4.0, ground: 4.0, wall: 'dpanel', tint: [0.1, 0.13, 0.17], seed: 51,
    win: { t: 'ribbon', h: 1.8, sill: 0.9, m: 1.0, mull: 2.0 },
    faces: (e) => (e.n[1] < -0.7 ? null : { win: NONE }),
    plinth: { mat: 'precast', h: 0.3 }, cornice: { mat: 'silver', h: 0.5, o: 0.08 },
    signs: [{ text: 'SAAB', at: [-2560, 1189], y: 5.4, h: 1.4, o: 0.06, color: '#1d3f8f' }],
  },
  { // Saab glass entry block, proud of the office band
    id: 'way/993769662', ring: [[-2610, 1190], [-2610, 1182], [-2588, 1182], [-2588, 1189.5]], top: 9.6, ph: 0.8, storey: 3.2, ground: 3.2, wall: 'silver', tint: [0.1, 0.18, 0.24], seed: 50,
    win: { t: 'curtain', bay: 2.2 },
    doors: [{ at: [-2599, 1182], w: 3.4, h: 3.2, cmat: 'silver', cd: 3.0, cw: 8, walk: [[-2599, 1172]] }],
    cornice: { mat: 'silver', h: 0.5, o: 0.08 },
  },
  { // Saab assembly hall: tall grey panel box, no windows, dock doors on the east
    id: 'way/993769662', ring: [[-2645, 1209], [-2507, 1208], [-2507, 1266], [-2645, 1267]], top: 13.0, ph: 0.8, storey: 13, ground: 13, wall: 'silver', tint: [0.1, 0.13, 0.17], seed: 52,
    win: NONE, doors: [ROLL([-2507, 1230], 5), ROLL([-2507, 1245], 5)], cornice: { mat: 'dpanel', h: 0.6, o: 0.06 }, rtu: 6,
  },
  { // works at (-2105, 1238): white panel high-bay, office windows on the north, docks on the south
    id: 'way/1420427356', top: 9.0, ph: 0.8, storey: 4.5, ground: 4.5, wall: 'wpanel', tint: [0.12, 0.15, 0.18], seed: 53,
    win: NONE, faces: (e) => (e.n[1] < -0.7 ? { win: { t: 'ribbon', h: 1.6, sill: 1.0, m: 1.5, mull: 3.0 } } : null),
    doors: [{ at: [-2096, 1194], w: 2.4, h: 2.8, cmat: 'dpanel', cd: 2.5, cw: 6, walk: [[-2096, 1185]] }, ROLL([-2120, 1283]), ROLL([-2100, 1283]), ROLL([-2085, 1283])],
    plinth: { mat: 'precast', h: 0.3 }, cornice: { mat: 'silver', h: 0.4, o: 0.06 }, rtu: 6,
  },
  lab('way/301913303', 'buff', 7.0, [ROLL([-2283.5, 1288.5], 5), MAN([-2312, 1307]), MAN([-2299, 1340])], 54), // Zucrow Combustion Research Lab
  lab('way/301913302', 'buff', 5.2, [{ at: [-2413, 1236], w: 2.2, h: 2.6, cmat: 'white', cd: 2.4, cw: 5, posts: true, pmat: 'white', walk: [[-2413, 1244]] }, MAN([-2436, 1264])], 55, { t: 'punched', bay: 3.4, w: 1.6, h: 1.5, sill: 0.9, reveal: 'precast' }), // Chaffee Hall
  lab('way/301913305', 'brickD', 6.0, [ROLL([-2304, 1214.5]), MAN([-2328.5, 1236.5])], 56),
  lab('way/301913306', 'brickD', 6.0, [ROLL([-2241.5, 1269]), MAN([-2261, 1298])], 57),
  lab('way/301913852', 'corr', 6.5, [ROLL([-2170, 1366.5], 5), MAN([-2164, 1403])], 58),
  lab('way/301913853', 'corr', 6.0, [ROLL([-2124, 1373.5]), MAN([-2124.5, 1407])], 59),
];

export const lod = dpLod(SPECS);
export async function build(G) {
  return dpModule(G, ID, SPECS, { view: { x: -2350, z: 1250, yaw: 0 }, lod });
}
