// University Book Store (the "U Book Store"), N Grant St at W State St. OSM way/117396621 (collider replaced). Photo and
// aerial in reference/alt/book-store (sources.txt; Purdue Admissions on Flickr, needs-clearance). A one-and-a-half storey
// shop block: red-brick ground floor with storefronts on Grant St and State St under tan standing-seam awnings, a tan stucco
// upper band divided by stucco pilasters, a recessed frame with "UNIVERSITY BOOK STORE" in white letters on State St, a
// stepped stucco cornice, flat roof. Height: OSM/LiDAR 6.6 m. Kit: lib/ctx-apt-kit.js plus lib/world-extras.js (pilasters,
// awnings, sign frame).
import { building, brick, flat } from './lib/ctx-apt-kit.js';
import { canvasTex } from './lib/g7-extras-kit.js';
import { std } from './lib/common.js';
import { withExtras } from './lib/world-extras.js';

const RING = [[322.6, 317.8], [323.2, 353.4], [325.8, 355.9], [356.6, 356.6], [357.1, 349.2], [351, 349.3], [350.8, 330.3], [342, 330.1], [341.7, 317.7]];
const TOP = 6.6, POD = 3.4;
const shop = (n) => n[1] > 0.7 || n[0] < -0.7; // State St (south) and Grant St (west) faces

// tan standing-seam metal: a seam every 0.45 m (uv 1 = 1 m along the face)
const seamTex = () => canvasTex(128, 32, (g, w, h) => {
  g.fillStyle = '#d3c6a6'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2; i++) { const x = (i * w) / 2; g.fillStyle = '#e6dcc0'; g.fillRect(x, 0, 6, h); g.fillStyle = '#a99c7e'; g.fillRect(x + 6, 0, 3, h); }
}, { repeat: true });

export async function build() {
  const M = {
    brick: brick([138, 58, 44], { seed: 77, mortar: '#8c8279' }),
    stucco: flat('#c7b48e', { rough: 0.95 }),
    trim: flat('#d6c7a4', { rough: 0.9 }),
    awn: { m: std({ map: seamTex(), roughness: 0.5, metalness: 0.3 }), su: 1 / 0.9, sv: 1 },
    frame: flat('#ece9e2', { rough: 0.5 }),
    signbg: flat('#8f7a58', { rough: 0.85 }),
  };
  const h = building('world-book-store', {
    mats: M,
    far: { wall: '#b9a682', win: '#2a2f35', frame: '#d9d0bb', bay: 4.5, storey: 3.4, ww: 3.4, wh: 2.2, sill: 0.3 },
    masses: [{
      ring: RING, top: TOP, fh: 3.2, bay: 4.5, mat: 'stucco', win: false, roof: { ph: 0.6 }, cap: 'trim',
      pod: { h: POD, mat: 'brick', store: (f) => shop(f.n), band: 'trim', bay: 4.5, pier: 0.4, head: 0.85, frame: 'frame', tint: [0.24, 0.28, 0.3] },
      bands: [[5.7, 5.9, 0.08, 'trim'], [6.15, TOP, 0.16, 'trim']],
    }],
    signs: [
      { text: 'UNIVERSITY', at: [341.2, 356.3], y0: 5.0, w: 4.6, h: 0.68, o: 0.12, opt: { bg: null, fg: '#ffffff', font: 'bold 132px Georgia, serif' } },
      { text: 'BOOK STORE', at: [341.2, 356.3], y0: 4.22, w: 4.6, h: 0.68, o: 0.12, opt: { bg: null, fg: '#ffffff', font: 'bold 132px Georgia, serif' } },
    ],
    site: { apron: 1.5, trees: [[319, 322, 'maple'], [319, 344, 'maple']] },
    view: { x: 336, z: 369, label: 'University Book Store', category: 'Landmarks' },
    replaces: ['way/117396621'],
  });

  // academic-eng (Rawls interior): the loader's lift box takes the real tree crowns (trec.js precedent). With the default
  // tree bounds the two Grant St maples stretch the bbox flatten to z 380.5, and its 5 m blend then raised Rawls Hall's
  // State St lobby and entrance apron (built earlier, base 1.07 m lower) by up to 0.84 m.
  h.treeBounds = 'real';
  return withExtras(h, 'world-book-store', M, (K) => {
    const { B } = K;
    for (const f of K.ringFaces(RING, 3)) {
      if (!shop(f.n)) continue;
      const L = f.L, n = Math.max(1, Math.round(L / 4.5)), step = n >= 2 ? 2 : 1, piers = [];
      for (let i = 0; i <= n; i += step) piers.push((i * L) / n);
      if (piers[piers.length - 1] < L - 0.5) piers.push(L);
      for (const s of piers) { // stucco pilasters from the ground to the cornice, a brick base course
        const a = Math.max(0, s - 0.35), b = Math.min(L, s + 0.35);
        K.blk(B.stucco, f, a, 0.35, b, TOP - 0.45, 0, 0.22);
        K.blk(B.brick, f, a - 0.02, 0, b + 0.02, 0.35, 0, 0.25, 1 / 1.626, 1 / 1.084);
        K.blk(B.trim, f, a - 0.06, TOP - 0.9, b + 0.06, TOP - 0.45, 0, 0.28);
      }
      for (let k = 0; k + 1 < piers.length; k++) { // a sloped standing-seam awning between each pair of pilasters
        const s0 = piers[k] + 0.4, s1 = piers[k + 1] - 0.4, P = f.P;
        if (s1 - s0 < 1.5) continue;
        const yT = 3.85, yB = 3.0, d = 1.4;
        B.awn.q(P(s0, yB, d), P(s1, yB, d), P(s1, yT, 0.02), P(s0, yT, 0.02), 1, 1, [[s0, 0], [s1, 0], [s1, 1], [s0, 1]]);
        B.trim.q(P(s0, yB - 0.12, d), P(s1, yB - 0.12, d), P(s1, yB, d), P(s0, yB, d), 1, 1);
        for (const s of [s0, s1]) B.awn.tri(P(s, yT, 0.02), P(s, yB, d), P(s, yB, 0.02), [0, 1], [1, 0], [0, 0]);
      }
    }
    // the sign frame on State St: a recessed panel framed in trim round the letters
    const sf = K.face([325.8, 355.9], [356.6, 356.6], [0, 1]), c = sf.at(341.2, 356.3), w = 5.0;
    K.blk(B.trim, sf, c - w / 2 - 0.2, 4.0, c + w / 2 + 0.2, 4.15, 0, 0.1);
    K.blk(B.trim, sf, c - w / 2 - 0.2, 5.75, c + w / 2 + 0.2, 5.9, 0, 0.1);
    for (const s of [c - w / 2 - 0.2, c + w / 2]) K.blk(B.trim, sf, s, 4.15, s + 0.2, 5.75, 0, 0.1);
    K.blk(B.signbg, sf, c - w / 2, 4.15, c + w / 2, 5.75, 0, 0.05); // a darker bronze field behind the white letters
    // rooftop units on the flat roof (aerial)
    K.box(B.trim, 330, TOP, 330, 332.5, TOP + 1.2, 332); K.box(B.trim, 344, TOP, 340, 346, TOP + 1.0, 342);
  });
}
