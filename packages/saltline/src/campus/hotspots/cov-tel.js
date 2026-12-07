// Telecommunications Building (TEL, OSM way/159752232), 3 storeys. Coverage build (academic-core).
// Sources: BoilerMap Flickr photo data/raw/alt-academic-core/tel/fl-64978998.jpg (taken from the east, the drum at the right)
// and the Esri ortho (.scratch/aer/tel.jpg, reference only). What they show and what this builds:
//  - a near-windowless dark red-brown brick box, flat roof behind a plain parapet, pale stone base line and a stone band
//    near the top; the brick carries a faint lighter diamond pattern;
//  - the north-east corner is a quarter-round drum (ortho); its north-facing half is glazed full height, and a glazed
//    storefront with the entrance runs along the bottom of the east-facing half.
import { covModule, rect, panel } from './lib/alt-academic-core-cov.js';
import { roomkit } from '../roomkit/index.js';
import LAYOUT from '../roomkit/layouts/cov-tel.json';

const R = 11.7, CX = -245, CZ = 143.7, H = 10.3;
const arc = [...Array(8)].map((_, i) => { const t = ((i + 1) / 8) * (Math.PI / 2); return [CX + R * Math.sin(t), CZ - R * Math.cos(t)]; });
const RING = [[-265.9, 132.0], [CX, 132.0], ...arc, [-233.3, 150.9], [-265.6, 150.7]];
const FP = [[-265.6, 150.7], [-236.8, 150.2], [-236.8, 151], [-233.2, 150.9], [-233.4, 145.4], [-234.2, 141], [-234.3, 140.5], [-235.2, 138.1], [-235.4, 132.5], [-239, 132.4], [-239.7, 131.3], [-243.4, 131.3], [-243.4, 132.1], [-258.5, 132.1], [-258.5, 131.4], [-262.3, 131.4], [-262.3, 132], [-265.9, 132.1]];
// edge indices (simplify off): 0 north, 1..8 the drum (north to east), 9 east, 10 south, 11 west; edge k runs RING[k] -> RING[k+1]
const mid = (k) => [(RING[k][0] + RING[k + 1][0]) / 2, (RING[k][1] + RING[k + 1][1]) / 2];
const GL = [1, 2, 3, 4], SF = [6, 7], DOOR = 5;
const cw = [
  ...GL.map((edge) => ({ edge, full: true, inset: 0.03, v0: 0.3, v1: 9.5, bay: 1.15, fh: 1.2, frame: 'frameDk' })),
  ...SF.map((edge) => ({ edge, full: true, inset: 0.03, v0: 0.3, v1: 3.3, bay: 1.15, fh: 1.5, frame: 'frameDk' })),
  { edge: DOOR, full: true, inset: 0.03, v0: 2.85, v1: 3.3, bay: 1.15, fh: 1, frame: 'frameDk' },
];

export async function build() {
  const r = await covModule({
    id: 'cov-tel', osm: ['way/159752232'], c: [-249, 141], footprint: FP,
    parts: [{
      ring: RING, simplify: false, h: H, mat: 'brickDk', s: 1,
      plinth: { mat: 'limep', h: 0.3, out: 0.04 },
      win: { none: true },
      cw,
      doors: [{ at: mid(DOOR), w: 2.0, h: 2.6, frame: 'frameDk', mull: [0.5] }],
      roof: { type: 'flat', parapet: 0.9, coping: 'limep', units: [[-259, 136, -251, 143, 1.8], [-246, 144, -241, 148, 1.2]] },
    }],
    pads: [rect(-236, 133, -229, 150)],
    view: { x: -217, z: 128, tx: -242, tz: 142 },
    extra({ K, out }) {
      // stone band near the top on the brick faces, and a faint diamond pattern of lighter headers
      for (const { f } of out.parts[0].info) {
        if (GL.includes(f.i)) continue;
        panel(K, 'limep', f, 0, f.L, 8.15, 8.45, 0.035);
        if (f.L < 4) continue;
        for (let v = 1.4; v < 7.6; v += 1.5) for (let u = 0.9 + ((v / 1.5) % 2 ? 0.75 : 0); u < f.L - 0.6; u += 1.5) {
          if (f.i >= DOOR && f.i <= 7 && v < 3.6) continue;
          panel(K, 'brickTn', f, u - 0.12, u + 0.12, v - 0.04, v + 0.04, 0.012);
        }
      }
    },
  });
  // ground floor from the FMS plan (room kit, auto mode): the drum door opens into the lobby
  return roomkit(null, LAYOUT, { baseY: 0 }).finish(r, { auto: true, stoops: false });
}
