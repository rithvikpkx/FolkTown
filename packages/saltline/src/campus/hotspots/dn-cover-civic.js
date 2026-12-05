// alt/dorms-north coverage: West Lafayette Public Library (208 W Columbia St) and Margerum City Hall (the 1930 Morton School,
// Tudor Revival, 222 N Chauncey Ave). References: reference/alt/wl-library, reference/alt/city-hall.
import { coverModule } from './lib/alt-dorms-north-cover.js';
import { std } from './lib/common.js';

export const ID = 'dn-cover-civic';
const LIB = 'way/71497515', CH = 'way/159752237';

// library: the curved-top glass entry block on the Columbia St (south) face, proud of the brick piers
function libEntry({ K, B, parts }) {
  const b = parts[0].b, f = K.ringFaces(parts[0].ring, 2).filter((q) => q.n[1] > 0.9).sort((p, q) => q.L - p.L)[0];
  if (!f) return;
  const L = f.L, s0 = L * 0.72 - 5.5, s1 = L * 0.72 + 5.5, o = 0.6, yTop = b.Hw + 0.6, yArc = 1.8, P = f.P;
  const arcY = (s) => { const t = (s - s0) / (s1 - s0); return yTop + yArc * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.1)); };
  // ground storey: storefront glass + doors (recessed), upper: framed glass with the arched top
  K.curtain(f, s0 + 0.5, 0, s1 - 0.5, b.g - 0.3, { dep: -o + 0.25, reveal: false, bay: 1.8, rows: [2.7], mw: 0.08, md: 0.12, mbuf: B.silver, blinds: 0, tint: [0.12, 0.15, 0.17] });
  K.curtain(f, s0 + 0.6, b.g + 0.4, s1 - 0.6, yTop - 0.4, { dep: -o + 0.15, reveal: false, bay: 2.3, rows: [b.g + 3.4], mw: 0.1, md: 0.12, mbuf: B.silver, blinds: 0.05, tint: [0.22, 0.3, 0.32] });
  const n = 8; // arched glass segment above yTop - 0.4, then a broad silver frame band following the arch
  for (let i = 0; i < n; i++) {
    const a = s0 + 0.6 + ((s1 - s0 - 1.2) * i) / n, c = s0 + 0.6 + ((s1 - s0 - 1.2) * (i + 1)) / n, ya = arcY(a) - 0.5, yc = arcY(c) - 0.5, y0 = yTop - 0.4, z = o - 0.45;
    B.glass.q(P(a, y0, z), P(c, y0, z), P(c, yc, z), P(a, ya, z), 1, 1, undefined, [0.22, 0.3, 0.32]);
    B.silver.q(P(a, ya, o), P(c, yc, o), P(c, yc + 0.6, o), P(a, ya + 0.6, o), 1, 1); B.silver.q(P(a, ya + 0.6, o), P(c, yc + 0.6, o), P(c, yc + 0.6, -0.1), P(a, ya + 0.6, -0.1), 1, 1);
    K.F.silver.q(P(a, y0, o), P(c, y0, o), P(c, yc + 0.6, o), P(a, ya + 0.6, o), 1, 1);
  }
  K.blk(B.silver, f, s0, b.g - 0.3, s0 + 0.6, arcY(s0) + 0.1, -0.1, o); K.blk(B.silver, f, s1 - 0.6, b.g - 0.3, s1, arcY(s1) + 0.1, -0.1, o);
  K.blk(B.silver, f, s0, b.g - 0.3, s1, b.g + 0.4, -0.1, o); // sign band
  K.blk(B.signBg, f, s0 + 3.2, b.g - 0.95, s1 - 3.2, b.g - 0.35, o - 0.3, o - 0.2);
  K.quad(K.F.silver, f, s0, 0, s1, b.g + 0.4, o);
  // teal ornamental strips on the piers either side
  for (const s of [s0 - 1.6, s1 + 1.6]) K.blk(B.teal, f, s - 0.3, 1.6, s + 0.3, b.Hw - 1.2, 0, 0.06);
}

const specs = [
  {
    id: LIB, name: 'West Lafayette Public Library', wall: 'brickRed', floors: 2, g: 4.6, storey: 4.2, ph: 1.0,
    base: 1.0, cornice: { h: 0.5, o: 0.12 }, pier: 3.0, bayW: 8.5,
    win: { w: 1.6, h: 2.2, bay: 4.0, sill: 0.9, frame: 'silver', lintel: true },
    faces: (f) => (f.L > 20 && (f.n[1] > 0.7 || f.n[0] < -0.7) ? 'pierbay' : 'punch'),
    entries: [{ dir: 'S', at: 0.72, w: 2.4, h: 2.6, canopy: false }],
    extra: libEntry,
  },
  {
    id: CH, name: 'Margerum City Hall', wall: 'brickBrown', g: 4.6, storey: 4.0, ph: 1.2, floors: 2,
    base: 1.2, belts: [4.3], quoins: true, cornice: { h: 0.25, o: 0.08 },
    win: { w: 4.4, h: 2.5, bay: 6.4, sill: 0.8, gsill: 1.5, gh: 2.3, cols: 4, rows: [0.5], frame: 'white', lintel: true, edge: 2.2 },
    entries: [{ dir: 'W', at: 0.5, w: 4.2, h: 3.4, kind: 'door', leaf: 'wood', surround: 'stone', canopy: false }, { dir: 'E', at: 0.5, w: 2.0, h: 2.6, kind: 'door', leaf: 'wood', surround: 'stone', canopy: false }],
    extra: ({ K, B, parts }) => { // the end pavilions carry a taller parapet with stone coping and a carved stone shield (Morton School photo)
      const b = parts[0].b, y0 = b.Hw + b.ph, PAV = [[617, 237, 644, 257], [618, 186, 645, 197]];
      for (const f of K.ringFaces(parts[0].ring, 1)) {
        const m = f.P(f.L / 2, 0); if (!PAV.some(([x0, z0, x1, z1]) => m[0] > x0 && m[0] < x1 && m[2] > z0 && m[2] < z1)) continue;
        K.blk(B.brickBrown, f, 0, y0 - 0.05, f.L, y0 + 1.0, -0.3, 0, 1 / 2.4, 1 / 1.62); K.blk(B.stone, f, -0.06, y0 + 1.0, f.L + 0.06, y0 + 1.18, -0.36, 0.06);
        K.quad(K.F.brickBrown, f, 0, y0, f.L, y0 + 1.18, 0, 1 / 2.4, 1 / 1.62);
        if (f.L > 12) { K.blk(B.stone, f, f.L / 2 - 0.6, y0 - 1.3, f.L / 2 + 0.6, y0 + 0.6, 0, 0.1); K.blk(B.stone, f, f.L / 2 - 0.8, y0 + 0.6, f.L / 2 + 0.8, y0 + 1.5, -0.3, 0.1); }
      }
    },
  },
];

const M = coverModule({
  ID, view: { x: 560, z: 300, yaw: 0.3 }, specs,
  mats: () => ({ coping: std({ color: 0xd9cfb6, roughness: 0.8, emissive: 0x2a2116, emissiveIntensity: 1 }) }), // limestone coping on both
  site: ({ lamp }) => { for (let x = 532; x < 592; x += 14) lamp(x, 266.5); },
});
export const lod = M.lod;
export const build = M.build;
