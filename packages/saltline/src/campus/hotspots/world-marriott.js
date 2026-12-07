// Marriott Hall (Hospitality and Tourism Management), CSO Architects, opened 2013, at Mitch Daniels Blvd (State St) and
// N University St. OSM way/159752224 "Marriot Hall" (collider replaced). Photos and aerial in reference/alt/marriott
// (sources.txt). A two-storey glass pavilion under a deep red standing-seam hip roof on wide eaves with cream brackets, its
// glass held between square brick piers with limestone bases, bands and capitals (CSO photo 08, from the State St /
// University St corner); a two-storey brick wing with a limestone base and cornice to the north (flat white roof in the
// aerial, "MARRIOTT HALL" on its University St face); and a one-storey wing along the west side. Heights: OSM/LiDAR 13.2 m.
// Kit: lib/ctx-apt-kit.js (masses, far LOD, solids = mass rings) plus lib/world-extras.js (piers, brackets, canopy).
import { building, brick, flat } from './lib/ctx-apt-kit.js';
import { canvasTex } from './lib/g7-extras-kit.js';
import { std } from './lib/common.js';
import { withExtras } from './lib/world-extras.js';
import { roomkit } from '../roomkit/index.js';
import LAYOUT from '../roomkit/layouts/world-marriott.json';

const PAV = [[-261.7, 292.4], [-229.3, 292.4], [-229.3, 332.5], [-261.7, 332.5]];
const NORTH = [[-261.8, 267], [-249.3, 266.9], [-249.4, 263.6], [-243.3, 263.5], [-243.3, 262.8], [-238.1, 262.8], [-238.1, 266.5],
  [-236.8, 266.5], [-236.7, 292.4], [-261.7, 292.4]];
const WEST = [[-267.8, 291.3], [-261.7, 291.3], [-261.7, 325.5], [-267.5, 325.5]];
const EAVE = 9.4, RISE = 6.0; // ridge 15.4: the 13.2 m LiDAR figure is a roof percentile and undercuts the hip (CSO photo 08)

// red standing-seam metal: seams every 0.5 m down the slope (pitched-roof uv: 1 unit = 2 m along the eave)
const seamTex = () => canvasTex(256, 64, (g, w, h) => {
  g.fillStyle = '#b8472a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 4; i++) { const x = (i * w) / 4; g.fillStyle = '#d6603c'; g.fillRect(x, 0, 5, h); g.fillStyle = '#8f3720'; g.fillRect(x + 5, 0, 3, h); }
});

export async function build() {
  const M = {
    brick: brick([140, 62, 46], { seed: 52, mortar: '#9a9086' }),
    stone: flat('#d9d0bb', { rough: 0.85 }),
    tile: { m: std({ map: seamTex(), roughness: 0.45, metalness: 0.35 }), su: 0.5, sv: 0.5 },
    cream: flat('#e6e0d0', { rough: 0.7 }),
    frame: flat('#3a3e42', { rough: 0.45, metal: 0.5 }),
    soffit: flat('#cfc8b6', { rough: 0.8 }),
  };
  const glassStyle = () => ({ curtain: { bay: 1.65, mull: 'frame', tint: [0.2, 0.25, 0.3] } });
  const h = building('world-marriott', {
    mats: M,
    far: { wall: '#7e3a2b', win: '#2a333c', frame: '#d9d2c0', bay: 3.6, storey: 4.2, ww: 1.1, wh: 2.6, sill: 0.9 },
    masses: [
      { // the glass pavilion: curtain wall between the piers (extras), limestone frieze under the eaves
        ring: PAV, top: EAVE, fh: 4.6, bay: 1.65, mat: 'stone',
        roof: { pitch: RISE, mat: 'tile', over: 2.2, ph: 0.6 }, style: glassStyle,
      },
      { // the brick wing: two storeys of tall punched windows, limestone base, band and cornice
        ring: NORTH, top: 9.0, fh: 4.2, bay: 3.6, mat: 'brick',
        win: { w: 1.15, h: 2.7, sill: 0.8, frame: 'frame', cols: 1 },
        roof: { ph: 0.9 }, cap: 'stone',
        bands: [[0, 0.8, 0.08, 'stone'], [4.0, 4.3, 0.06, 'stone'], [8.1, 8.6, 0.12, 'stone']],
      },
      { // one-storey west wing
        ring: WEST, top: 5.0, fh: 4.4, bay: 3.4, mat: 'brick',
        win: { w: 1.6, h: 2.3, sill: 0.8, frame: 'frame', cols: 2 },
        roof: { ph: 0.6 }, cap: 'stone', bands: [[0, 0.7, 0.06, 'stone'], [4.4, 4.7, 0.08, 'stone']],
      },
    ],
    signs: [{ text: 'MARRIOTT HALL', at: [-236.7, 286], y0: 5.9, w: 5.2, h: 0.6, o: 0.05, opt: { bg: null, fg: '#e8e2d2', font: 'bold 120px Georgia, serif' } }],
    site: {
      apron: 2.0,
      lamps: [[-226, 326], [-235, 336.5]],
    },
    view: { x: -212, z: 346, label: 'Marriott Hall', category: 'Academic' },
    replaces: ['way/159752224'],
  });

  const r = withExtras(h, 'world-marriott', M, (K) => {
    const { B } = K;
    const pier = (f, s, w = 1.6) => { // brick pier proud of the glass, limestone base, two bands and a capital
      const a = s - w / 2, b = s + w / 2;
      K.blk(B.stone, f, a - 0.06, 0, b + 0.06, 0.9, -0.3, 0.81);
      for (const [y0, y1] of [[0.9, 3.4], [3.7, 6.5], [6.8, EAVE - 1.1]]) K.blk(B.brick, f, a, y0, b, y1, -0.3, 0.75, 1 / 1.626, 1 / 1.084);
      for (const [y0, y1] of [[3.4, 3.7], [6.5, 6.8]]) K.blk(B.stone, f, a - 0.03, y0, b + 0.03, y1, -0.3, 0.78);
      K.blk(B.stone, f, a - 0.05, EAVE - 1.1, b + 0.05, EAVE - 0.45, -0.3, 0.8); // stays under the roof plane (slope 0.43)
    };
    const east = K.face(PAV[1], PAV[2], [1, 0]), south = K.face(PAV[2], PAV[3], [0, 1]);
    for (const [f, n] of [[east, 6], [south, 5]]) {
      for (let i = 0; i <= n; i++) pier(f, Math.min(f.L - 0.8, Math.max(0.8, (i * f.L) / n)));
      // eave brackets and the frieze soffit: cream outriggers every 1.65 m under the roof edge
      for (let s = 0.8; s < f.L; s += 1.65) K.blk(B.cream, f, s - 0.09, EAVE - 1.25, s + 0.09, EAVE - 1.02, 0.8, 2.0);
    }
    // the canopy over the corner entrance (east face, south end) and the State St doors
    K.blk(B.soffit, east, east.L - 15, 4.15, east.L - 1.5, 4.45, 0.75, 3.0);
    K.blk(B.soffit, south, south.L / 2 - 4, 4.15, south.L / 2 + 4, 4.45, 0.75, 2.6);
    // flat white membrane roof of the brick wing: some rooftop units (aerial)
    K.box(B.cream, -253, 8.1, 273, -250, 9.6, 276); K.box(B.cream, -247, 8.1, 277, -244, 9.4, 279);
  });
  // ground floor from the FMS plan (room kit, auto mode): the corner and State St doors under the canopies open
  return roomkit(null, LAYOUT, { baseY: 0 }).finish(r, { auto: true, stoops: false });
}
