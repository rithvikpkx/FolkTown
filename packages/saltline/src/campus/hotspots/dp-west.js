// Hotspot: west research area, coverage batch 2 (alt/academic-eng): National Soil Erosion Research Laboratory, Flex Lab, Purdue
// Police Department, Mann Hall, Burton D. Morgan Center, the two flat brick Herrick annexes and the new block on the Russell St lot.
// Read against reference/alt/dp/* (Flickr dcheath8 Mann / Morgan, Purdue Research Park Mann photo) and the ESRI aerial; footprints
// from the zone colliders (data/alt-academic-eng-dp.json). One round each, coverage bar only.
import { dpModule, dpLod, glassDrum } from './lib/alt-academic-eng-dp-kit.js';

export const ID = 'dp-west';
const GREEN = [0.19, 0.29, 0.29];

const SPECS = [
  { // National Soil Erosion Research Laboratory (USDA-ARS): two low storeys of buff brick with ribbon windows, flat roof
    id: 'way/117396594', storey: 3.6, ground: 3.8, wall: 'buff', ph: 0.7, tint: [0.2, 0.23, 0.25],
    win: { t: 'ribbon', h: 1.5, sill: 0.95, m: 1.2, mull: 1.6, reveal: 'precast' },
    doors: [{ at: [-547.9, 656], w: 3.2, h: 3.0, cmat: 'white', cd: 2.2, walk: [[-556, 656]] }, { at: [-522, 687.9], w: 2.4, h: 2.8, canopy: false }],
    signs: [{ text: 'NATIONAL SOIL EROSION RESEARCH LABORATORY', at: [-547.9, 656], y: 3.5, h: 0.32, o: 0.04 }],
    plinth: { mat: 'precast', h: 0.45 }, cornice: { mat: 'precast', h: 0.45 }, rtu: 5,
  },
  { // Flex Lab (2019): long three-storey lab of silver metal panels, saw-tooth east side with glass bays, glass entry on the north
    id: 'way/693624339', storey: 5.2, ground: 6.0, wall: 'silver', ph: 1.2, tint: GREEN,
    win: { t: 'ribbon', h: 2.0, sill: 1.0, m: 0.8, mull: 1.5 },
    faces: (e) => {
      if (e.n[0] > 0.5 && e.L > 10 && e.L < 12.2) return { win: { t: 'curtain', bay: 1.5 } }; // the set-back east bays
      if (e.i === 34) return { zones: [{ p: [[-819, 590], [-807, 590]], win: { t: 'curtain', bay: 1.5 } }] };
      if (e.n[0] < -0.5) return { strata: [{ y1: 6.0, wall: 'dpanel', win: { t: 'ribbon', h: 2.2, sill: 0.9, m: 0.8 } }, {}] };
      return null;
    },
    doors: [{ at: [-813, 590.0], w: 4.4, h: 3.6, cmat: 'silver', cd: 3.0, cw: 9, pd: 7 }],
    rtu: 8, pent: [{ ring: [[-820, 640], [-805, 640], [-805, 660], [-820, 660]], h: 3.8, wall: 'silver', louvre: true }],
  },
  { // Purdue University Police Department: one storey of buff brick, punched windows, flat roof, entrance vestibule on the east
    id: 'way/159752235', storey: 5.5, ground: 5.5, wall: 'buff', ph: 0.6, tint: [0.16, 0.18, 0.2],
    win: { t: 'punched', bay: 3.8, w: 1.8, h: 1.7, sill: 1.0, cols: 2, reveal: 'precast', sillBuf: 'precast' },
    faces: (e) => (e.i === 5 ? { win: { t: 'curtain', bay: 1.3 }, wall: 'precast' } : null),
    doors: [{ at: [-672.7, 555.3], w: 3.0, h: 3.0, cmat: 'precast', cd: 2.6, cw: 7, posts: true, pr: 0.22, pmat: 'precast', pd: 7, walk: [[-662, 555.3]] }],
    signs: [{ text: 'PURDUE UNIVERSITY POLICE', at: [-676.3, 548], y: 3.2, h: 0.5 }],
    plinth: { mat: 'precast', h: 0.4 }, cornice: { mat: 'precast', h: 0.4 }, rtu: 4,
  },
  { // Gerald D. and Edna E. Mann Hall (2008): red brick lower storeys with long windows and a recessed glass top storey on the
    // east, silver panels on the west, full-height glass corners, a round glass drum on the roof at the north end
    id: 'way/159752223', storey: 4.1, ground: 4.4, wall: 'brick', ph: 1.0, tint: GREEN,
    win: { t: 'punched', bay: 4.2, w: 3.2, h: 2.2, sill: 0.8, cols: 3, reveal: 'precast' },
    faces: (e) => {
      if (e.n[0] < -0.5) return { wall: 'silver', win: { t: 'punched', bay: 6.0, w: 1.6, h: 2.6, sill: 0.6, reveal: 'silver' }, zones: e.i === 21 ? [{ p: [[-741, 507], [-741, 494]], win: { t: 'curtain', bay: 1.6 } }] : [] };
      if (e.i === 5) return { zones: [{ p: [[-725.5, 447.4], [-716, 448.6]], win: { t: 'curtain', bay: 1.6 } }] };
      if (e.i === 19) return { zones: [{ p: [[-713.7, 506], [-722, 506]], win: { t: 'curtain', bay: 1.6 } }] };
      if (e.i === 18) return { strata: [{ y1: 8.5 }, { win: { t: 'curtain', bay: 1.6 } }] };
      return null;
    },
    doors: [{ at: [-718, 505.9], w: 3.6, h: 3.4, cmat: 'silver', cd: 2.2, walk: [[-718, 515]] }, { at: [-741.5, 448.1], w: 3.0, h: 3.2, cmat: 'silver' }],
    signs: [{ text: 'MANN HALL', at: [-713.7, 492], y: 6.4, h: 0.6 }],
    plinth: { mat: 'precast', h: 0.6 }, rtu: 4,
    extra: (c) => glassDrum(c, -728, 457, 6.2, c.top, c.top + 4.2, { rows: [c.top + 1.9] }),
  },
  { // Burton D. Morgan Center for Entrepreneurship (2004): two tall storeys of tan-orange brick with big gridded window groups, a
    // flat canopy on posts at the entry, a glass clerestory box on the roof
    id: 'way/159752229', storey: 4.8, ground: 5.0, wall: 'brickO', ph: 1.0, tint: GREEN,
    win: { t: 'punched', bay: 5.2, w: 3.6, h: 3.4, sill: 0.7, cols: 3, rows: 2, reveal: 'precast' },
    faces: (e) => {
      if (e.i === 5) return { zones: [{ p: [[-734.5, 368.5], [-733.6, 376]], win: { t: 'curtain', bay: 1.4 } }, { p: [[-731.8, 396], [-731.3, 408]], win: { t: 'curtain', bay: 1.4 } }] };
      if (e.i === 10) return { win: { t: 'curtain', bay: 1.6 }, wall: 'silver' };
      return null;
    },
    doors: [{ at: [-734, 380], w: 3.6, h: 3.2, cmat: 'silver', cd: 4.0, cw: 6, ct: 0.35, posts: true, pr: 0.16, pmat: 'silver', pd: 6, walk: [[-722, 380]] }],
    signs: [{ text: 'BURTON D. MORGAN CENTER', at: [-733.8, 386], y: 6.2, h: 0.5 }],
    plinth: { mat: 'precast', h: 0.5 }, cornice: { mat: 'silver', h: 0.6, o: 0.15 }, rtu: 3,
    pent: [{ ring: [[-748, 372], [-738, 372], [-738, 386], [-748, 386]], h: 3.4, wall: 'silver' }],
    extra: (c) => { const f = c.K.face([-738, 372], [-738, 386], [1, 0]); c.K.curtain(f, 0.3, c.top + 0.4, f.L - 0.3, c.top + 3.0, { dep: -0.05, bay: 1.4, tint: GREEN, mbuf: c.B.white, md: 0.06 }); },
  },
  { // Herrick annex west (flat brick lab block, one tall storey, ribbon windows, white post canopy on the courtyard side)
    id: 'way/117396616', storey: 5.4, ground: 5.4, wall: 'brickO', ph: 0.6, tint: [0.18, 0.2, 0.22],
    win: { t: 'ribbon', h: 1.6, sill: 1.1, m: 1.2, mull: 1.4 },
    doors: [{ at: [-601.1, 462], w: 2.6, h: 2.8, cmat: 'white', cd: 2.6, cw: 10, posts: true, pr: 0.12 }],
    plinth: { mat: 'precast', h: 0.45 }, cornice: { mat: 'white', h: 0.35 }, rtu: 3,
  },
  { // Herrick annex east (same)
    id: 'way/117396597', storey: 3.5, ground: 3.5, wall: 'brickO', ph: 0.6, tint: [0.18, 0.2, 0.22],
    win: { t: 'ribbon', h: 1.5, sill: 1.0, m: 1.2, mull: 1.4 },
    doors: [{ at: [-563.3, 462], w: 2.6, h: 2.8, cmat: 'white', cd: 2.6, cw: 10, posts: true, pr: 0.12 }],
    plinth: { mat: 'precast', h: 0.45 }, cornice: { mat: 'white', h: 0.35 }, rtu: 3,
  },
  { // new two-storey block on the old Russell St lot (OSM 2025, lidar 9.7 m; no photo yet): brick ground floor, silver upper
    // storey with ribbon glazing, glass entry on the west
    id: 'way/1558638276', storey: 4.6, ground: 4.8, wall: 'brick', ph: 0.6, tint: GREEN,
    win: { t: 'punched', bay: 3.4, w: 2.2, h: 2.4, sill: 0.8, reveal: 'precast' },
    faces: (e) => ({ strata: [{ y1: 4.8 }, { wall: 'silver', win: { t: 'ribbon', h: 2.0, sill: 0.9, m: 1.0 } }], zones: e.i === 2 ? [{ p: [[-516.5, 430], [-516.5, 442]], win: { t: 'curtain', bay: 1.5 } }] : [] }),
    doors: [{ at: [-516.5, 436], w: 4.0, h: 3.4, cmat: 'silver', cd: 2.4, pd: 6 }],
    plinth: { mat: 'precast', h: 0.5 }, rtu: 6,
  },
];

export const lod = dpLod(SPECS);
export async function build(G) {
  return dpModule(G, ID, SPECS, { view: { x: -640, z: 520, yaw: Math.PI }, lod });
}
