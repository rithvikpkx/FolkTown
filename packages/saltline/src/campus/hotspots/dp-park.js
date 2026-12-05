// Hotspot: Discovery Park District, coverage batch 3 (alt/academic-eng): Continuum Apartments (wrapped garage, courtyard), Aspire
// at Discovery Park (courtyard), Convergence Center for Innovation and Collaboration. No usable photos found yet; read against the
// ESRI aerial and published descriptions (Convergence: 5 storeys, brick with large glass curtain walls; the apartment blocks:
// brick base, light and dark fibre-cement panel upper storeys). One round each, coverage bar only.
import { dpModule, dpLod } from './lib/alt-academic-eng-dp-kit.js';

export const ID = 'dp-park';
const GREEN = [0.19, 0.29, 0.29];
const apt = (k) => ({ strata: [{ y1: 3.8, wall: 'brick', win: { t: 'punched', bay: 4.0, w: 2.6, h: 2.4, sill: 0.6, reveal: 'precast' } }, { wall: k % 3 === 1 ? 'dpanel' : 'wpanel' }] });

const SPECS = [
  { // Continuum (2023): five storeys of apartments wrapping a parking deck, brick ground floor, white and charcoal panel upper
    // floors with regular punched windows, a glass lobby on the east street
    id: 'relation/14669620', top: 16.0, storey: 3.05, ground: 3.8, wall: 'wpanel', ph: 1.0, tint: [0.17, 0.2, 0.23],
    win: { t: 'punched', bay: 3.2, w: 1.6, h: 1.7, sill: 0.8, reveal: 'wpanel' },
    faces: (e) => {
      if (e.hole) return { wall: 'wpanel' };
      const s = apt(Math.floor(e.mid[0] / 9) + Math.floor(e.mid[1] / 9));
      if (e.i === 50) return { ...s, zones: [{ p: [[-1144.8, 396], [-1144.8, 411]], win: { t: 'curtain', bay: 1.5 } }] };
      if (e.i === 49) return { ...s, zones: [{ p: [[-1162, 349.5], [-1152, 349.5]], win: { t: 'curtain', bay: 1.5 } }] };
      return s;
    },
    doors: [{ at: [-1144.8, 403.7], w: 4.0, h: 3.3, cmat: 'dpanel', cd: 2.4, pd: 6 }, { at: [-1157, 349.5], w: 3.2, h: 3.2, cmat: 'dpanel' }],
    signs: [{ text: 'CONTINUUM', at: [-1144.8, 403.7], y: 4.4, h: 0.7, o: 0.06 }],
    rtu: 14,
  },
  { // Aspire at Discovery Park (2021): four storeys of apartments round a courtyard, brick base, light panels above
    id: 'relation/12037636', top: 12.4, storey: 2.9, ground: 3.8, wall: 'wpanel', ph: 1.0, tint: [0.17, 0.2, 0.23],
    win: { t: 'punched', bay: 3.2, w: 1.6, h: 1.6, sill: 0.8, reveal: 'wpanel' },
    faces: (e) => (e.hole ? { wall: 'wpanel' } : { ...apt(Math.floor(e.mid[0] / 8)), zones: e.i === 39 ? [{ p: [[-950, 360.4], [-940, 360.4]], win: { t: 'curtain', bay: 1.5 } }] : [] }),
    doors: [{ at: [-945, 360.4], w: 3.6, h: 3.2, cmat: 'dpanel', cd: 2.4, pd: 6 }],
    signs: [{ text: 'ASPIRE', at: [-945, 360.4], y: 4.3, h: 0.7, o: 0.06 }],
    rtu: 6,
  },
  { // Convergence Center (2019): five storeys, red brick piers and spandrels with long window bands, tall glass atrium bays
    // on the north entrance and the east side, a skylit roof spine
    id: 'way/803755067', top: 21.5, storey: 4.1, ground: 5.0, wall: 'brick', ph: 1.2, tint: GREEN,
    win: { t: 'punched', bay: 3.6, w: 2.8, h: 2.6, sill: 0.7, cols: 2, reveal: 'precast' },
    faces: (e) => {
      if (e.i === 11) return { zones: [{ p: [[-1110, 350.1], [-1086, 350.1]], win: { t: 'curtain', bay: 1.6 } }] };
      if (e.i === 0) return { zones: [{ p: [[-1080.5, 372], [-1080.5, 392]], win: { t: 'curtain', bay: 1.6 } }] };
      if (e.i === 5) return { zones: [{ p: [[-1104, 435.8], [-1093, 435.8]], win: { t: 'curtain', bay: 1.6 } }] };
      return null;
    },
    doors: [{ at: [-1097.7, 350.1], w: 5.0, h: 3.8, cmat: 'silver', cd: 3.2, cw: 12, pd: 7 }, { at: [-1080.5, 382], w: 3.6, h: 3.4, cmat: 'silver' }],
    signs: [{ text: 'CONVERGENCE', at: [-1097.7, 350.1], y: 5.6, h: 0.9, o: 0.06 }],
    plinth: { mat: 'precast', h: 0.6 }, cornice: { mat: 'silver', h: 0.8, o: 0.2 },
    pent: [{ ring: [[-1102, 362], [-1094, 362], [-1094, 420], [-1102, 420]], h: 2.4, wall: 'silver' }], rtu: 4,
  },
];

export const lod = dpLod(SPECS);
export async function build(G) {
  return dpModule(G, ID, SPECS, { view: { x: -1060, z: 330, yaw: Math.PI }, lod });
}
