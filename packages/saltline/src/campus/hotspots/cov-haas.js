// Felix Haas Hall (HAAS, OSM way/117147168), the 1909 Memorial Gymnasium, 250 N University St. Coverage build (academic-core).
// Sources: Flickr photos in data/raw/alt-academic-core/haas/ (best facade view fl-8640151405, jkozik) and the Esri ortho
// (.scratch/aer/haas.jpg, reference only). What they show and what this builds:
//  - main hall 28.3 x 52.7 m (long N-S), cream coursed limestone over a raised limestone basement, vertical red-brick strips
//    at the piers and corners; arched ground-floor windows, paired upper windows with transoms;
//  - low red-tile hip roof (ridge ~16 m, lidar 16.0) on deep dark-brown bracketed eaves;
//  - the entrance is the arched door in the centre of the SOUTH end, up a flight of limestone steps (ortho: steps and an
//    areaway at the south end);
//  - an east annex 11 x 24.5 m with its own lower hip roof.
import { covModule, rect, panel } from './lib/alt-academic-core-cov.js';
import { roomkit } from '../roomkit/index.js';
import LAYOUT from '../roomkit/layouts/cov-haas.json';

const XW = -209.5, XE = -181.2, ZN = 25.2, ZS = 77.9, EAVE = 10.4;
const FP = [[-209.7, 25.3], [-209.6, 34.7], [-209.6, 36.9], [-209.6, 42], [-209.3, 78], [-199.6, 77.9], [-198.7, 77.9], [-184.1, 77.8], [-181, 77.8], [-181.1, 60.7], [-180.4, 60.7], [-180.4, 63.8], [-170.1, 63.7], [-170.2, 62.1], [-170.2, 51.3], [-170.3, 40.6], [-170.3, 39.3], [-180.6, 39.3], [-180.5, 42], [-181.2, 42], [-181.3, 25.1], [-199.8, 25.2], [-206.1, 25.3]];
const WIN = {
  bay: 5.0, minEnd: 1.6, w: 2.2, frame: 'frameW', sill: 'limep', depth: 0.25,
  rows: [
    { v: 0.35, h: 0.8, w: 1.6, frame: 'frameDk', sill: null, mull: [0.5] },
    { v: 2.1, h: 3.3, arch: { rise: 1.1, key: 0.35 }, mull: [0.5], tran: [0.62] },
    { v: 6.9, h: 2.2, mull: [0.5], tran: [0.72], head: 'limep' },
  ],
};
const CX = (XW + XE) / 2;

export async function build() {
  const r = covModule({
    id: 'cov-haas', osm: ['way/117147168'], c: [-190, 51], footprint: FP,
    parts: [
      {
        ring: rect(XW, ZN, XE, ZS), h: EAVE, mat: 'lime', s: 1, plinth: { mat: 'limep', h: 1.55, out: 0.08 }, bands: [{ mat: 'limep', y: 6.35, h: 0.3, out: 0.06 }],
        win: WIN,
        doors: [{ at: [CX, ZS], w: 2.0, h: 2.9, v0: 1.55, arch: { rise: 1.0, key: 0.4 }, glass: 'wood', frame: 'frameBr', mull: [0.5], steps: 10, stepMat: 'limep', stepW: 4.6, landing: 1.6, recessMat: 'limep' }],
        roof: { type: 'hip', mat: 'tile', slope: 0.39, oh: 1.4, fascia: 'soffitDk', fh: 0.35, soffit: 'soffitDk' },
      },
      {
        ring: rect(XE, 39.3, -170.2, 63.8), h: 8.8, mat: 'lime', plinth: { mat: 'limep', h: 1.55, out: 0.08 },
        win: { ...WIN, bay: 4.6, noWinAt: [[XE, 51.5]] },
        roof: { type: 'hip', mat: 'tile', slope: 0.45, oh: 1.0, fascia: 'soffitDk', fh: 0.3, soffit: 'soffitDk' },
      },
    ],
    pads: [rect(CX - 3.5, ZS, CX + 3.5, ZS + 8.5)],
    view: { x: -186, z: 101, tx: -196, tz: 74 },
    extra({ K, out }) {
      // brick strips at the piers and corners, eave brackets
      for (const [pi, part] of out.parts.entries()) {
        const top = part.top;
        for (const { f, centres } of part.info) {
          if (!centres.length) continue;
          const bay = pi === 0 ? 5.0 : 4.6, us = [0.45, f.L - 0.45, ...centres.slice(0, -1).map((c) => c + bay / 2)];
          for (const u of us) { if (u < 0.3 || u > f.L - 0.3) continue; const w = u < 1 || u > f.L - 1 ? 0.9 : 0.75; const u0 = Math.max(0, u - w / 2), u1 = Math.min(f.L, u + w / 2); for (let v = 1.6; v < top - 0.6; v += 0.9) { const inset = ((v - 1.6) / 0.9) % 2 < 1 ? 0 : 0.15; panel(K, 'brickLt', f, u0 + inset, u1 - inset, v, Math.min(v + 0.9, top - 0.6), 0.03); } }
          for (let u = 0.7; u < f.L - 0.5; u += 1.25) { const a = f.P(u - 0.09, 0, 0), b = f.P(u + 0.09, 0, 0); K.obox('soffitDk', [a[0], a[2]], [b[0], b[2]], 2.4, top - 0.55, top - 0.36, { off: 0 }); }
        }
      }
    },
  });
  // ground floor from the FMS plan (room kit, auto mode): the south door opens; colliders for the drawn flight
  return roomkit(null, LAYOUT, { baseY: 0 }).finish(r, { auto: true });
}
