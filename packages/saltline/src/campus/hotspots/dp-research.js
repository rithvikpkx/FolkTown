// Hotspot: west research area and Discovery Park buildings that were still generic OSM massing (alt/academic-eng coverage pass).
// Batch 1: Martin C. Jischke Hall of Biomedical Engineering, Herrick Laboratories (1930s hall), Ray W. Herrick Laboratories (2013),
// Hockmeyer Hall of Structural Biology, Hall for Discovery and Learning Research.
// Read against reference/alt/dp/* (Commons + Flickr photos, see sources.txt) and the ESRI aerial; footprints from the zone colliders.
// One g5 kit per building through lib/alt-academic-eng-dp-kit.js; deferred, terrainAware.
import { dpModule, dpLod } from './lib/alt-academic-eng-dp-kit.js';

export const ID = 'dp-research';
const GREEN = [0.19, 0.29, 0.29];
const noop = () => {};

const SPECS = [
  { // Jischke BME (2006): white-silver aluminium panels with paired punched windows, green curtain bays either side of a tall brick
    // pier with the name, glass-over-brick west wing, stacks at the east end
    id: 'way/117396622', storey: 4.2, ground: 4.6, wall: 'silver', ph: 1.0, tint: GREEN,
    win: { t: 'punched', bay: 3.4, w: 2.3, cols: 2, h: 2.3, sill: 0.8, reveal: 'silver' },
    faces: (e) => {
      if (e.i === 13) return { zones: [{ p: [[-565.5, 595], [-577.2, 595]], win: { t: 'curtain', bay: 1.6 } }, { p: [[-582.8, 595], [-594, 595]], win: { t: 'curtain', bay: 1.6 } }] };
      if (e.mid[0] < -596) return { gwall: 'brick', gwin: { t: 'punched', bay: 3.2, w: 1.7, h: 2.5, sill: 0.8 }, win: { t: 'curtain', bay: 1.6 } };
      if (e.i === 3) return { zones: [{ p: [[-560, 569], [-551, 569]], win: { t: 'curtain', bay: 1.6 } }] };
      return null;
    },
    doors: [{ at: [-571.5, 594.7], w: 4.2, h: 3.4, cmat: 'silver', cd: 1.4, pd: 6 }, { at: [-555.5, 569.0], w: 3.0, h: 3.2, cmat: 'silver', cd: 1.2 }],
    piers: [{ at: [-580, 594.7], w: 5.6, o: 0.9, y1: 21.2, sign: { text: 'MARTIN C. JISCHKE HALL', h: 0.42, y: 4.2 } }],
    pent: [{ ring: [[-612, 553], [-597, 553], [-597, 566], [-612, 566]], h: 3.6, wall: 'silver', louvre: true }],
    stacks: [[-546, 584, 0.5, 4.5], [-544.6, 584, 0.5, 4.5], [-543.2, 584, 0.5, 4.5]], rtu: 6,
  },
  { // Herrick Laboratories (1930s): one tall storey of orange-red brick under a red-brown shingle roof with hipped ends, two shed
    // dormers, a cross gable with an arched window over the entrance pavilion, a cupola, a long flat white canopy on square posts
    // and the HERRICK LABORATORIES letters; the flat-roofed brick annexes run south
    id: 'way/117396601', top: 5.2, ph: 0.05, storey: 5.2, wall: 'brickO', tint: [0.2, 0.23, 0.25],
    win: { t: 'punched', bay: 5.6, w: 2.4, h: 1.7, sill: 1.0, cols: 2, reveal: 'precast', sillBuf: 'stone' },
    doors: [{ at: [-582.3, 470.9], w: 2.6, h: 2.8, canopy: false, pw: 6, pd: 6, walk: [[-582.3, 455]] }],
    plinth: { mat: 'precast', h: 0.45 },
    extra: ({ K, B, F, R }) => {
      const sh = { roof: 'shingle', wallFn: noop, ov: 0.55, rsu: 0.5, rsv: 0.5, soffit: 'white' };
      K.bar([[-597.5, 484], [-565, 484]], 22, 5.2, 10.4, { ...sh, ends: ['hip', 'hip'] });
      const cg = K.bar([[-582.3, 470.9], [-582.3, 482]], 9.6, 5.2, 8.9, { ...sh, ends: ['gable', 'none'], wall: B.brickO, su: 1 / 1.9, sv: 1 / 0.95 });
      const gf = cg.ends[0].f; K.curtain(gf, gf.L / 2 - 1.5, 5.35, gf.L / 2 + 1.5, 7.2, { dep: -0.04, bay: 1.0, rows: [6.6], mbuf: B.white, md: 0.08, tint: [0.18, 0.2, 0.22] });
      K.blk(B.stone, gf, gf.L / 2 - 1.75, 7.2, gf.L / 2 + 1.75, 7.45, -0.02, 0.08);
      for (const x of [-592, -572.5]) { // shed dormers on the north slope
        K.obox(B.shingle, x, 478.6, 0, 3.1, 2.0, 6.0, 8.6); K.obox(F.shingle, x, 478.6, 0, 3.1, 2.0, 6.0, 8.6);
        const f = K.face([x - 3.1, 476.58], [x + 3.1, 476.58], [0, -1]); K.curtain(f, 0.4, 6.9, 5.8, 8.1, { dep: -0.03, bay: 1.35, mbuf: B.white, md: 0.06, tint: [0.16, 0.18, 0.2] });
        K.blk(B.white, f, -0.1, 8.6, 6.3, 8.85, -0.02, 0.25);
      }
      // cupola with a pyramid cap and finial
      K.box(B.white, -582.3, 9.9, 483, -580.1, 11.6, 485.2); K.box(F.white, -582.3, 9.9, 483, -580.1, 11.6, 485.2);
      for (const f of K.ringFaces([[-582.3, 483], [-580.1, 483], [-580.1, 485.2], [-582.3, 485.2]])) K.curtain(f, 0.3, 10.3, f.L - 0.3, 11.3, { dep: -0.03, bay: 0.8, mbuf: B.white, md: 0.04, tint: [0.1, 0.1, 0.1] });
      const c = [-581.2, 484.1], y0 = 11.6, y1 = 13.1, q = [[-582.6, 482.7], [-579.8, 482.7], [-579.8, 485.5], [-582.6, 485.5]];
      for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4]; for (const buf of [B.shingle, F.shingle]) buf.tri([b[0], y0, b[1]], [a[0], y0, a[1]], [c[0], y1, c[1]], [0, 0], [1.4, 0], [0.7, 1]); }
      K.cyl(B.iron, c[0], c[1], 0.04, y1, y1 + 1.6, 6);
      // long flat white canopy on square posts across the front, letters on the pavilion above it
      const f = K.face([-592.5, 470.9], [-572, 470.9], [0, -1]);
      K.blk(B.white, f, 0, 3.0, f.L, 3.4, 0, 3.2); K.blk(F.white, f, 0, 3.0, f.L, 3.4, 0, 3.2);
      for (let i = 0; i < 8; i++) { const s = 0.4 + (i * (f.L - 0.8)) / 7, p = f.P(s, 0, 2.85); K.obox(B.white, p[0], p[2], 0, 0.22, 0.22, 0, 3.0); }
    },
    signs: [{ text: 'HERRICK LABORATORIES', at: [-582.3, 470.9], y: 3.55, h: 0.55 }],
  },
  { // Ray W. Herrick Laboratories (2013): red brick with punched windows, silver metal top storey with ribbon glazing, a full-height
    // glass entry hall on the north side
    id: 'way/550881239', storey: 4.6, ground: 5.0, wall: 'brick', ph: 1.0, tint: GREEN,
    win: { t: 'punched', bay: 3.0, w: 1.8, h: 2.5, sill: 0.9, reveal: 'precast' },
    faces: (e) => {
      const up = { strata: [{ y1: 9.6 }, { wall: 'silver', win: { t: 'ribbon', h: 1.8, sill: 1.0, m: 0.8 } }] };
      if (e.i === 2) return { ...up, zones: [{ p: [[-506, 519], [-491, 519]], win: { t: 'curtain', bay: 1.5 } }] };
      if (e.i === 28) return { ...up, zones: [{ p: [[-500, 591.5], [-516, 591.5]], win: { t: 'curtain', bay: 1.5 } }] };
      return up;
    },
    doors: [{ at: [-498.5, 519.2], w: 4.2, h: 3.5, cmat: 'silver', cd: 2.6, pd: 6 }, { at: [-508, 591.5], w: 3.2, h: 3.2, cmat: 'silver' }],
    plinth: { mat: 'precast', h: 0.5 }, rtu: 8,
  },
  { // Hockmeyer Hall of Structural Biology (2010): red brick lower floors with punched windows, silver metal upper floors with
    // ribbon windows, a glass entry bay with a round column under its canopy, a curved brick west side round the courtyard
    id: 'way/283274991', storey: 4.6, ground: 5.0, wall: 'brick', ph: 1.0, tint: GREEN,
    win: { t: 'punched', bay: 3.2, w: 1.9, h: 2.5, sill: 0.9, reveal: 'precast' },
    faces: (e) => {
      if (e.i === 3) return { win: { t: 'curtain', bay: 1.6 }, wall: 'silver' };
      if (e.i >= 15 && e.i <= 20) return { win: { t: 'punched', bay: 2.6, w: 1.4, h: 2.6, sill: 0.9 } };
      return { strata: [{ y1: 9.6 }, { wall: 'silver', win: { t: 'ribbon', h: 1.9, sill: 0.9, m: 0.9 } }] };
    },
    doors: [{ at: [-593.6, 644.0], w: 4.4, h: 3.6, cmat: 'silver', cd: 3.4, cw: 8, posts: true, pr: 0.32, pd: 7 }],
    plinth: { mat: 'precast', h: 0.5 }, rtu: 6,
    pent: [{ ring: [[-597, 670], [-584, 670], [-584, 690], [-597, 690]], h: 3.8, wall: 'silver', louvre: true }],
  },
  { // Hall for Discovery and Learning Research (2011): brick lower floors, silver upper floors with ribbon windows, glass entry
    // hall on the north and a glass stair bay on the south
    id: 'way/283274992', storey: 4.6, ground: 5.0, wall: 'brick', ph: 1.0, tint: GREEN,
    win: { t: 'punched', bay: 3.2, w: 2.0, h: 2.5, sill: 0.9, reveal: 'precast' },
    faces: (e) => {
      const up = { strata: [{ y1: 9.6 }, { wall: 'silver', win: { t: 'ribbon', h: 1.9, sill: 0.9, m: 0.9 } }] };
      if (e.i === 7) return { ...up, zones: [{ p: [[-682, 661.8], [-695, 661.8]], win: { t: 'curtain', bay: 1.5 } }] };
      if (e.i === 20) return { ...up, zones: [{ p: [[-694, 689], [-702, 689.6]], win: { t: 'curtain', bay: 1.5 } }] };
      return up;
    },
    doors: [{ at: [-688.5, 661.8], w: 4.2, h: 3.5, cmat: 'silver', cd: 2.6, pd: 6 }, { at: [-698, 689.2], w: 3.0, h: 3.2, cmat: 'silver' }],
    plinth: { mat: 'precast', h: 0.5 }, rtu: 7,
  },
];

export const lod = dpLod(SPECS);
export async function build(G) {
  return dpModule(G, ID, SPECS, { view: { x: -580, z: 625, yaw: Math.PI }, lod });
}
