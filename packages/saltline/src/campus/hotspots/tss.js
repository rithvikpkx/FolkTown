// Third Street Suites = Winifred Parker Hall (OSM way/327303065, old_name Third Street Suites; Sasaki 2014), N side of 3rd Street east of Krach. build(G, zone) -> contract object.
// Form (tour-TSS.jpg from the SE, Street View 2019 S/SE/SW): 5-storey red-brick residence hall, flat roof with thin metal coping; E-shaped plan (south bar on 3rd St,
//   east bar on the Third Street mall, two west stubs). Ground floor is a recessed glazed storefront (dining/lounge) under a dark steel band; upper floors have
//   single tall punched windows with precast sills; a white-framed full-height glass stair tower stands at the SE corner (angled front) with a green-glass
//   slot beside it on its east return; low brick garden wall and the brick "Third Street Suites" sign at grade.
// m: measured (OSM ring, Street View at known pano positions); g: guessed.
import { CanvasTexture, SRGBColorSpace } from 'three';
import { std } from './lib/common.js';
import { farTex, kit, pbr } from './lib/g5-farwest-kit.js';
import data from './data/tss.json';

const RING = data.osm['way/327303065'].ring.map(([x, z]) => [+x.toFixed(2), +z.toFixed(2)]);
const G1 = 4.0, ST = 2.8, ROOF = G1 + ST * 5, TOP = ROOF + 0.6; // m: tour photo + SV: tall ground floor, 5 upper floors; LiDAR 18.4 m
const FLs = [G1, G1 + ST, G1 + 2 * ST, G1 + 3 * ST, G1 + 4 * ST];
const SB = [1 / 1.9, 1 / 0.95];
const TOWER = [[-517.7, -24.5], [-509.3, -22.3]]; // m: OSM bulge = angled glass stair-tower front

function signTex() { // brick monument sign: dark panel, white "THIRD STREET SUITES" + address line (tour photo)
  const c = Object.assign(document.createElement('canvas'), { width: 512, height: 256 }), g = c.getContext('2d');
  g.fillStyle = '#1e1f22'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#c9a44a'; g.fillRect(0, 0, 512, 10);
  g.fillStyle = '#f2f2ee'; g.textAlign = 'center'; g.font = 'bold 54px Georgia, serif'; g.fillText('THIRD STREET', 256, 95); g.fillText('SUITES', 256, 160);
  g.font = '26px Helvetica, Arial, sans-serif'; g.fillText('WINIFRED PARKER HALL', 256, 215);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}

export async function build(G, zone) {
  const K = kit('tss', {
    brick: pbr('bricks085', { color: 0xe0b0a0, ns: 0.9 }),
    farW: std({ map: farTex({ wall: '#7a4134', win: '#34414c', frame: '#cfcac0', bay: 3.6, storey: ST, ww: 1.15, wh: 2.0, sill: 0.7 }), roughness: 0.9 }),
    sign: std({ map: signTex(), roughness: 0.6 }),
    green: std({ color: 0x7f9a6a, roughness: 0.1, metalness: 0.6, transparent: false }),
  });
  const { B, F } = K;
  const faces = K.ringFaces(RING);
  const win = { reveal: B.precast, frame: B.frame, fw: 0.05, dep: 0.2, sill: { h: 0.14, o: 0.08, ext: 0.06 }, lintel: null, tint: [0.2, 0.26, 0.31], blinds: 0.55 };
  const isTower = (f) => Math.hypot(f.a[0] - TOWER[0][0], f.a[1] - TOWER[0][1]) + Math.hypot(f.b[0] - TOWER[1][0], f.b[1] - TOWER[1][1]) < 1 || Math.hypot(f.a[0] - TOWER[1][0], f.a[1] - TOWER[1][1]) + Math.hypot(f.b[0] - TOWER[0][0], f.b[1] - TOWER[0][1]) < 1;
  const towerEast = new Set(faces.filter((f) => Math.abs(f.P(f.L / 2, 0)[0] + 509.3) < 0.2 && f.P(f.L / 2, 0)[2] > -27.5)); // both short east returns of the tower
  for (const f of faces) {
    const mid = f.P(f.L / 2, 0), street = f.n[1] > 0.7 && mid[2] > -26 || f.n[0] > 0.7 && mid[0] > -507; // 3rd St (south) and mall (east) fronts get storefronts
    if (isTower(f)) { // white-framed glass stair tower, full height, a floor higher than the roof line (tour photo)
      const y1 = TOP + 1.2;
      K.blk(B.white, f, -0.35, 0, 0.25, y1, -0.45, 0.3); K.blk(B.white, f, f.L - 0.25, 0, f.L + 0.35, y1, -0.45, 0.3); // m: tour photo: slim white corner piers
      K.curtain(f, 0.25, 0.1, f.L - 0.25, y1 - 0.8, { dep: 0, xs: [0, 1, 2, 3, 4].map((i) => 0.25 + ((f.L - 0.5) * i) / 4), rows: [G1, ...FLs.slice(1), ROOF, (ROOF + y1 - 0.8) / 2].filter((y) => y < y1 - 1), mw: 0.07, md: 0.12, mbuf: B.white, blinds: 0, tint: [0.42, 0.58, 0.62], var: 0.1 }); // photo: light blue-green reflective glass, thin silver mullions
      for (const y of [G1, ...FLs.slice(1), ROOF]) K.blk(B.white, f, 0.25, y - 0.09, f.L - 0.25, y + 0.09, -0.3, 0.12); // thin floor-line transoms
      K.blk(B.white, f, -0.35, y1 - 0.8, f.L + 0.35, y1, -1.2, 0.35);
      K.quad(F.white, f, 0, 0, f.L, y1, 0);
      continue;
    }
    if (towerEast.has(f)) { // green-glass slot beside the tower (tour photo)
      K.wall(B.brick, f, 0, 0, f.L, TOP, [[0.6, 0.3, f.L - 0.6, ROOF + 0.4]], SB[0], SB[1]);
      K.curtain(f, 0.6, 0.3, f.L - 0.6, ROOF + 0.4, { dep: 0.25, xs: [0.6, f.L - 0.6], rows: [G1, ...FLs.slice(1), ROOF], mw: 0.06, md: 0.08, mbuf: B.frame, blinds: 0, tint: [0.42, 0.55, 0.36], var: 0.08 });
      K.quad(F.farW, f, 0, 0, f.L, TOP, 0, 1 / 3.6, 1 / ST);
      continue;
    }
    const items = [], holes = [];
    const W = (s0, s1, y0, y1, o) => { holes.push([s0, y0, s1, y1]); items.push(() => K.win(f, s0, y0, s1, y1, { ...win, ...o })); };
    if (f.L > 3) {
      const pitch = f.L > 30 ? 3.75 : 3.6, n = Math.max(1, Math.floor((f.L - 1.6) / pitch)), st = f.L / 2 - ((n - 1) * pitch) / 2;
      for (let i = 0; i < n; i++) { const c = st + i * pitch; for (let k = 0; k < 5; k++) { const y0 = FLs[k] + 0.45, y1 = FLs[k] + (k === 4 ? 2.4 : 2.55); W(c - 0.52, c + 0.52, y0, y1, { rows: [y0 + 0.6] }); /* m: tour photo: tall narrow lights ~1.05 x 2.1 m */ } }
      if (street && f.L > 6) { // recessed storefront between brick piers at the window pitch
        const piers = []; for (let i = 0; i <= n; i++) piers.push(Math.max(0.6, Math.min(f.L - 0.6, st - pitch / 2 + i * pitch)));
        for (let i = 0; i + 1 < piers.length; i++) { const s0 = piers[i] + 0.35, s1 = piers[i + 1] - 0.35; if (s1 - s0 < 1) continue; holes.push([s0, 0.05, s1, G1 - 0.55]); items.push(() => K.curtain(f, s0, 0.05, s1, G1 - 0.55, { dep: 0.6, bay: 1.5, rows: [2.8], mw: 0.06, md: 0.08, mbuf: B.frame, reveal: B.precast, blinds: 0.1, tint: [0.15, 0.18, 0.2] })); }
      } else if (f.L > 3) for (let i = 0; i < n; i++) { const c = st + i * pitch; W(c - 0.9, c + 0.9, 0.9, G1 - 0.8, { cols: 2, rows: [2.9] }); }
    }
    K.wall(B.precast, f, 0, 0, f.L, 0.5, holes, 0.5, 0.5);
    K.wall(B.brick, f, 0, 0.5, f.L, TOP, holes, SB[0], SB[1]);
    if (street && f.L > 6) { K.blk(B.frame, f, 0, G1 - 0.55, f.L, G1 - 0.1, 0, 0.18); K.blk(B.iron, f, 0.3, G1 - 0.68, f.L - 0.3, G1 - 0.52, 0, 1.8); K.blk(B.iron, f, 0.3, G1 - 0.8, f.L - 0.3, G1 - 0.52, 1.7, 1.8); } // dark steel band + black metal canopy over the storefront (SV, photo)
    K.blk(B.precast, f, 0, G1 - 0.1, f.L, G1 + 0.12, 0, 0.06); // m: thin precast band at the 2nd floor line
    K.blk(B.precast, f, 0, FLs[4] + 0.4, f.L, FLs[4] + 0.55, 0, 0.05); // m: SV shows a thin line under the top-floor windows
    for (const it of items) it();
    K.quad(F.farW, f, 0, 0, f.L, TOP, 0, 1 / 3.6, 1 / ST);
  }
  K.flatRoof(RING, ROOF, { ph: TOP - ROOF, t: 0.3 });
  K.fillPoly(B.white, [TOWER[0], TOWER[1], [-509.3, -27.1], [-517.7, -27.1]], TOP + 1.2, 0.5);
  for (const [x, z] of [[-540, -33], [-530, -30], [-512, -60], [-511, -90], [-548, -36]]) K.box(B.coping, x, ROOF, z, x + 2.6, ROOF + 1.5, z + 2);

  // ---------- site ----------
  const C = [-525, -50];
  K.paths(data, C, 110);
  K.fillPoly(B.conc, [[-558, -24.4], [-506, -22.2], [-500, -22], [-500, -12.5], [-560, -13]], 0.05, 0.3); // forecourt to the 3rd St walk
  for (const [x0, x1] of [[-556, -546], [-540, -531], [-527, -519]]) { K.fillPoly(B.mulch, [[x0, -20.5], [x1, -20.5], [x1, -17.6], [x0, -17.6]], 0.07, 0.5); const pts = []; for (let x = x0 + 0.6; x < x1 - 0.3; x += 1.1) pts.push([x, -19 + (K.R() - 0.5) * 0.8]); K.shrubs(pts, 0.55, 0.8); }
  // low brick garden wall along the mall side (tour photo right) and the monument sign at the SW (tour photo left)
  for (const [a, b] of [[[-501.5, -30], [-501.5, -52]]]) { const f = K.face(a, b, [1, 0]); K.wall(B.brick, f, 0, 0, f.L, 1.5, [], SB[0], SB[1]); const g = K.face(b, a, [-1, 0]); K.wall(B.brick, g, 0, 0, g.L, 1.5, [], SB[0], SB[1]); K.blk(B.precast, f, -0.05, 1.5, f.L + 0.05, 1.62, -0.42, 0.06); }
  { const sx = -559.5, sz = -14; K.box(B.brick, sx - 1.3, 0, sz - 0.35, sx + 1.3, 1.9, sz + 0.35, 0.5); K.box(B.precast, sx - 1.4, 1.9, sz - 0.42, sx + 1.4, 2.02, sz + 0.42); const f = K.face([sx - 1, sz + 0.36], [sx + 1, sz + 0.36], [0, 1]); B.sign.q(f.P(0, 0.6, 0.005), f.P(2, 0.6, 0.005), f.P(2, 1.75, 0.005), f.P(0, 1.75, 0.005), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]); }
  for (const x of [-552, -536, -520, -505]) K.lamp(x, -13.2);
  const trees = [[-554, -15.5], [-544, -15.6], [-533, -15.8], [-523, -16], [-512, -16.2], [-502, -16.4], [-499, -40], [-499, -62], [-499, -84]].map(([x, z]) => [x, z, 0, 0.55]); // m: SV 2019 / tour photo: young narrow street trees (shared env species mix)
  return K.finish({ solids: [RING], centre: C, trees, stats: {} });
}
