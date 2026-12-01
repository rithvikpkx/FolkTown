// Krach Leadership Center (KRCH, OSM way/327303064; Sasaki 2016), NE corner of 3rd Street and N. Martin Jischke Drive. build(G, zone) -> { id, group, solids, update, stats }.
// Form (tour-Krach.jpg from the SW, Street View 2019/2026 S, SE, SW): 4-storey red-brick block with a flat white roof and thin metal coping. South face on 3rd St:
//   West face (two planes, kink at z -27.8): the signature 3-storey precast-framed window 1.2 m from the SW corner over a storefront; three pairs of narrow lights on the NW plane.
//   SW block (x -642..-623): three pairs of tall narrow lights over a continuous storefront under a thin white canopy that wraps the corner;
//   a full-height recessed curtain wall (x -623..-607) with deep white fins; the east block (x -607..-574) with a 2-storey window, paired windows and a
//   4th-floor window band over a precast belt; a vertical glazing strip at the east end. West end in two planes (kink at z -27.8). LiDAR 23.7 m = rooftop penthouse.
// m: measured (OSM ring, Street View pixel offsets at known pano positions); g: guessed.
import { CanvasTexture, SRGBColorSpace } from 'three';
import { std } from './lib/common.js';
import { farTex, kit, pbr } from './lib/g5-farwest-kit.js';
import data from './data/krach.json';

const FL = [0, 5.0, 9.3, 13.6], ROOF = 17.9, TOP = 19.2; // m: Street View floor lines (ground 5 m, then 4.3 m); g: parapet 1.3 m
// m: OSM ring simplified (jogs < 1 m dropped); s runs west->east on the south face
const RING = [[-642.4, -18.5], [-623.4, -18.5], [-623.4, -20.3], [-607.1, -21.2], [-574.4, -21.2], [-574.4, -31.2], [-572.2, -31.2], [-572.2, -40.7], [-613.7, -40.7], [-613.7, -48.6],
  [-632.0, -48.6], [-632.0, -44.4], [-638.1, -44.4], [-638.1, -40.6], [-642.9, -27.8]];
const SB = [1 / 1.9, 1 / 0.95]; // bricks085 tile = 1.9 x 0.95 m (14 courses)

function signTex(text, w = 1024, h = 64, fg = '#3b3f44', bg = '#e9e9e4') {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.font = `600 ${h * 0.5}px Helvetica, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, w / 2, h / 2 + 2); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}

export async function build(G, zone) {
  const K = kit('krach', {
    brick: pbr('bricks085', { color: 0xffbfa2, ns: 0.9 }), // coordinator review: a shade lighter and redder
    farW: std({ map: farTex({ wall: '#7f4636', win: '#33404c', frame: '#c9c9c4', bay: 3.05, storey: 4.3, ww: 1.4, wh: 2.8, sill: 0.75 }), roughness: 0.9 }),
    sign: std({ map: signTex('KRACH LEADERSHIP CENTER'), roughness: 0.6 }),
    red: std({ color: 0x9e1b1b, roughness: 0.45, metalness: 0.3 }),
    panel: std({ color: 0x9a9d9f, roughness: 0.55, metalness: 0.4 }),
  });
  const { B, F } = K;
  const faces = K.ringFaces(RING);
  const near = (f, x, z) => Math.hypot(f.P(f.L / 2, 0)[0] - x, f.P(f.L / 2, 0)[2] - z) < 2.5;
  const fid = (x, z) => faces.find((f) => near(f, x, z));
  const F_SW = fid(-632.9, -18.5), F_JOG = fid(-623.4, -19.4), F_CW = fid(-615.25, -20.75), F_SE = fid(-590.75, -21.2), F_W = faces.find((f) => Math.abs(f.P(f.L / 2, 0)[0] + 642.65) < 0.5 && f.L > 8), F_NW = fid(-640.5, -34.2);
  const win = { reveal: B.precast, frame: B.white, fw: 0.07, fd: 0.06, dep: 0.24, sill: { h: 0.14, o: 0.08, ext: 0.1 }, lintel: { h: 0.3, o: 0.03, ext: 0.12 }, tint: [0.16, 0.24, 0.33], blinds: 0.35, rows: [] };
  const upper = (fl) => [FL[fl] + 0.6, FL[fl] + 3.7]; // m: tour photo / SV 2026: tall narrow lights, ~3.1 m, precast sill + head

  for (const f of faces) {
    const items = []; // {s0,y0,s1,y1, draw()}
    const W = (s0, s1, y0, y1, o = {}) => items.push({ s0, s1, y0, y1, draw: () => K.win(f, s0, y0, s1, y1, { ...win, rows: [y0 + 0.75], ...o }) }); // m: low awning light in each window
    const pairs = (s0, s1, pitch = 6.1, w = 1.35, gap = 0.45, floors = [1, 2, 3]) => { // paired punched windows centred in [s0, s1]
      const n = Math.max(1, Math.floor((s1 - s0) / pitch + 0.25)), st = (s0 + s1) / 2 - ((n - 1) * pitch) / 2;
      for (let i = 0; i < n; i++) { const c = st + i * pitch; for (const fl of floors) { const [a, b] = upper(fl); W(c - gap / 2 - w, c - gap / 2, a, b); W(c + gap / 2, c + gap / 2 + w, a, b); } }
    };
    const singles = (s0, s1, pitch, w, floors = [1, 2, 3]) => { const n = Math.max(1, Math.floor((s1 - s0) / pitch)), st = (s0 + s1) / 2 - ((n - 1) * pitch) / 2; for (let i = 0; i < n; i++) for (const fl of floors) { const [a, b] = upper(fl); W(st + i * pitch - w / 2, st + i * pitch + w / 2, a, b); } };
    const ground = (s0, s1, pitch, w, y0 = 0.6, y1 = 4.2) => { const n = Math.max(1, Math.floor((s1 - s0) / pitch)), st = (s0 + s1) / 2 - ((n - 1) * pitch) / 2; for (let i = 0; i < n; i++) W(st + i * pitch - w / 2, st + i * pitch + w / 2, y0, y1, { cols: 2, rows: [y1 - 0.9] }); };
    let curtainFace = false, beltS = null;
    if (f === F_W) { // m: tour photo + SV 2026 SW: the signature 3-storey precast-framed window (narrow + wide light, heavy floor transoms) on the west face, 1.2 m from the SW corner; storefront below it under the wrap-around canopy; blank brick pier to the north
      items.push({ s0: 3.6, s1: 8.1, y0: 4.85, y1: ROOF - 0.25, draw: () => {
        const s0 = 3.6, s1 = 8.1, y0 = 4.85, y1 = ROOF - 0.25, sm = s0 + 0.42 * (s1 - s0);
        K.win(f, s0, y0, s1, y1, { ...win, cols: 1, rows: [], fw: 0, dep: 0.32, sill: null, lintel: null, blinds: 0.15 });
        const fr = (a, b, c, d, o0, o1) => K.blk(B.precast, f, a, b, c, d, o0, o1, 0.5, 0.5);
        fr(s0 - 0.32, y0 - 0.05, s0, y1 + 0.32, -0.32, 0.14); fr(s1, y0 - 0.05, s1 + 0.32, y1 + 0.32, -0.32, 0.14); fr(s0 - 0.32, y1, s1 + 0.32, y1 + 0.32, -0.32, 0.14); // proud precast surround
        fr(sm - 0.09, y0, sm + 0.09, y1, -0.3, 0.02); for (const y of [FL[2], FL[3]]) fr(s0, y - 0.3, s1, y + 0.05, -0.3, 0.02); // mullion + floor transoms (m: photo, at the floor lines)
        for (const [a, b] of [[s0, sm], [sm, s1]]) for (const y of [FL[2] + 2.7, FL[3] + 2.7, FL[1] + 3.1]) K.blk(B.white, f, a, y - 0.035, b, y + 0.035, -0.3, -0.25); // thin transoms
      } });
      items.push({ s0: 3.6, s1: f.L, y0: 0.15, y1: 4.25, draw: () => K.curtain(f, 3.6, 0.15, f.L, 4.25, { dep: 0.35, bay: 1.5, rows: [0.6, 3.2], spandrel: [0], sbuf: B.frame, mw: 0.07, md: 0.1, mbuf: B.white, reveal: B.precast, blinds: 0.1, tint: [0.16, 0.2, 0.23] }) });
    } else if (f === F_SW) { // m: SV 2026 SW: three window pairs over the storefront; continuous storefront curtain wall under a thin white canopy
      pairs(2.0, 17.6, 5.2, 1.1, 0.42);
      items.push({ s0: 0, s1: 18.6, y0: 0.15, y1: 4.25, draw: () => K.curtain(f, 0, 0.15, 18.6, 4.25, { dep: 0.35, bay: 1.5, rows: [0.6, 3.2], spandrel: [0], sbuf: B.frame, mw: 0.07, md: 0.1, mbuf: B.white, reveal: B.precast, blinds: 0.1, tint: [0.16, 0.2, 0.23] }) });
    } else if (f === F_CW) { // m: SV 2019 (pano x -605.9): recessed full-height curtain wall, 4.5 m fin bays split in two, white floor bands
      curtainFace = true;
    } else if (f === F_SE) { // m: SV 2019: 2-storey 3x3 window 1.8 m from the west end; window pairs at 6.1 m; 4th-floor band of 2 m windows at 3.9 m; ground windows 3.2 m at 4.5 m
      W(1.8, 7.5, FL[1] + 0.6, FL[3] - 0.5, { cols: 3, rows: [FL[1] + 3.2, FL[2] + 1.6], fw: 0.1, fd: 0.1, dep: 0.3, blinds: 0.2, lintel: { h: 0.35, o: 0.04, ext: 0.15 } });
      for (const c of [11.4, 17.5, 23.6]) for (const fl of [1, 2]) { const [a, b] = upper(fl); W(c - 1.58, c - 0.23, a, b); W(c + 0.23, c + 1.58, a, b); }
      for (let c = 2.6; c < 27; c += 3.9) W(c - 1.0, c + 1.0, FL[3] + 0.9, FL[3] + 3.6, { cols: 1, sill: null, lintel: null, dep: 0.25, rows: [] });
      W(28.4, 30.6, FL[1] + 0.4, ROOF - 0.6, { cols: 2, rows: [FL[2], FL[3]], fw: 0.08, dep: 0.25, lintel: null }); // east-end vertical glazing strip (SV 2019 SE frame)
      ground(1.0, 31.5, 4.5, 3.2, 0.7, 4.1); beltS = [FL[3] + 0.15, FL[3] + 0.55];
    } else if (f === F_NW) { // m: tour photo / SV 2026: three pairs of narrow lights, blank brick at the north end; ground windows under a precast head band
      pairs(3.2, 12.8, 3.2, 0.92, 0.42); ground(3.2, 12.8, 3.2, 2.4, 0.5, 4.1);
    } else if (f === F_JOG) { /* 1.8 m return: brick */ } else if (f.L > 7) { // north / east faces (g: same rhythm as the south)
      pairs(1, f.L - 1, 6.1, 1.2, 0.45, [1, 2, 3]); ground(1.5, f.L - 1.5, 6.1, 2.6, 0.9, 3.9);
    }
    const holes = items.map((i) => [i.s0, i.y0, i.s1, i.y1]);
    if (curtainFace) {
      const xs = []; for (let i = 0; i <= 8; i++) xs.push((f.L * i) / 8);
      K.wall(B.brick, f, 0, 0, 0.6, TOP, [], SB[0], SB[1]); K.wall(B.brick, f, f.L - 0.6, 0, f.L, TOP, [], SB[0], SB[1]);
      K.curtain(f, 0.6, 0.15, f.L - 0.6, ROOF + 0.2, { dep: 0.9, xs: xs.map((x) => 0.6 + (x * (f.L - 1.2)) / f.L), rows: [FL[1], FL[1] + 0.9, FL[2], FL[2] + 0.9, FL[3], FL[3] + 0.9], spandrel: [], mw: 0.12, md: 0.16, mbuf: B.white, reveal: B.white, blinds: 0.25 });
      for (let i = 0; i <= 4; i++) { const s = 0.6 + (i * (f.L - 1.2)) / 4; K.blk(B.white, f, s - 0.28, 0.15, s + 0.28, ROOF + 0.2, -0.9, 0.0); } // m: SV 2019: bold flat white fins every 4.5 m, flush with the brick
      for (const y of [FL[1], FL[2], FL[3]]) K.blk(B.white, f, 0.6, y - 0.3, f.L - 0.6, y + 0.3, -0.9, -0.3);
      K.blk(B.white, f, 0, ROOF + 0.2, f.L, TOP, -0.9, 0.05); // white head band
      K.quad(F.farW, f, 0, 0, f.L, TOP, 0, 1 / 3.05, 1 / 4.3);
      continue;
    }
    K.wall(B.precast, f, 0, 0, f.L, 0.6, holes, 0.5, 0.5); // g: precast water table
    K.wall(B.brick, f, 0, 0.6, f.L, TOP, holes, SB[0], SB[1]);
    K.blk(B.precast, f, 0, 0.45, f.L, 0.6, 0, 0.04);
    if (beltS) K.blk(B.precast, f, 0, beltS[0], f.L, beltS[1], 0, 0.12, 0.5, 0.5);
    K.blk(B.precast, f, -0.25, TOP - 0.55, f.L + 0.25, TOP, 0, 0.25, 0.5, 0.5); K.blk(B.precast, f, 0, TOP - 0.85, f.L, TOP - 0.55, 0, 0.1, 0.5, 0.5); // m: tour photo: light cast-stone cornice cap
    for (const it of items) it.draw();
    K.quad(F.farW, f, 0, 0, f.L, TOP, 0, 1 / 3.05, 1 / 4.3);
  }

  // canopy wrapping the SW corner over the storefront (m: tour photo / SV 2026; thin white slab, ~1.9 m deep, sign on the south fascia; hanger rods)
  { const y = 4.45;
    K.blk(B.white, F_SW, -1.9, y, 18.8, y + 0.28, 0, 1.9); B.sign.q(F_SW.P(11.5, y + 0.02, 1.91), F_SW.P(17.5, y + 0.02, 1.91), F_SW.P(17.5, y + 0.26, 1.91), F_SW.P(11.5, y + 0.26, 1.91), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    K.blk(B.white, F_W, 3.4, y, F_W.L, y + 0.28, 0, 1.9);
    K.blk(B.frame, F_SW, -1.9, y - 0.06, 18.8, y, 0.1, 1.85); K.blk(B.frame, F_W, 3.4, y - 0.06, F_W.L - 0.1, y, 0.1, 1.85); // soffit
    for (const [f, s] of [[F_SW, 3], [F_SW, 9], [F_SW, 15], [F_W, 5.5]]) { const a = f.P(s, y + 0.28, 1.6), b = f.P(s, 7.2, 0); K.cyl(B.iron, (a[0] + b[0]) / 2, (a[2] + b[2]) / 2, 0.03, y + 0.28, 7.0, 4); }
    // doors: dark-framed glass pairs in the storefront with push bars (g: positions)
    for (const [f, s0] of [[F_SW, 8.2], [F_SW, 13.6], [F_W, 5.2]]) { K.blk(B.frame, f, s0, 0.15, s0 + 2.2, 2.6, -0.36, -0.3); K.blk(B.frame, f, s0 + 1.07, 0.15, s0 + 1.13, 2.6, -0.3, -0.26); for (const d of [0.25, 1.35]) K.blk(B.steel, f, s0 + d, 1.0, s0 + d + 0.6, 1.05, -0.3, -0.22); }
  }
  // roof: membrane + parapet coping; rooftop penthouse and plant (m: LiDAR 23.7 m, aerial shows a light box near the north side)
  K.flatRoof(RING, ROOF, { ph: TOP - ROOF, t: 0.3 });
  { const pr = [[-612, -39], [-594, -39], [-594, -29], [-612, -29]]; K.prism(B.panel, pr, ROOF, 23.4, 0.5, 0.5); K.prism(F.panel, pr, ROOF, 23.4, 0.5, 0.5);
    for (let x = -611.5; x < -594.5; x += 0.6) K.box(B.panel, x, ROOF, -39.05, x + 0.05, 23.3, -39.0); // louvre ribs on the north face
    for (const [x, z] of [[-630, -32], [-625, -36], [-585, -30], [-580, -35]]) K.box(B.coping, x, ROOF, z, x + 2.4, ROOF + 1.6, z + 1.8); }
  // sculpture by the SW corner (m: tour photo, red abstract piece at the plaza)
  { const x = -646, z = -12; for (let i = 0; i < 6; i++) { const a = i * 0.9, r = 0.5; K.box(B.red, x + Math.cos(a) * r - 0.12, i * 0.42, z + Math.sin(a) * r - 0.12, x + Math.cos(a) * r + 0.12, i * 0.42 + 0.5, z + Math.sin(a) * r + 0.12); } K.box(B.precast, x - 0.9, 0, z - 0.9, x + 0.9, 0.35, z + 0.9); }

  // ---------- site (m: SV 2019/2026: wide concrete sidewalk with boxwood beds and lamp posts along 3rd St; patterned plaza at the SW corner) ----------
  const C = [-607, -30];
  K.paths(data, C, 110);
  K.fillPoly(B.conc, [[-662, -6], [-642.4, -6], [-642.4, -18.4], [-645, -32], [-660, -32]], 0.055, 0.3); // SW plaza
  K.fillPoly(B.conc, [[-642.4, -18.4], [-572, -21.1], [-572, -12.5], [-642.4, -9.5]], 0.05, 0.3); // forecourt to the 3rd St sidewalk
  for (const [s0, s1] of [[3, 13], [19, 27], [37, 46], [52, 62]]) { const a = [-642.4 + s0, -16.6], b = [-642.4 + s1, -16.6]; K.fillPoly(B.mulch, [[a[0], a[1] - 1.3], [b[0], b[1] - 1.3 - 0.03 * (s1 - s0)], [b[0], b[1] + 1.1], [a[0], a[1] + 1.1]], 0.07, 0.5);
    const pts = []; for (let x = a[0] + 0.6; x < b[0] - 0.4; x += 1.05) pts.push([x, -16.6 + (K.R() - 0.5) * 0.9 - (x + 642.4) * 0.03 + 0.4]); K.shrubs(pts, 0.5, 0.75); }
  for (const x of [-652, -634, -606, -588, -575]) K.lamp(x, x < -640 ? -7.5 : -11.2);
  // street furniture (m: SV 2026 SW / 2019 S: black bollards on the plaza edge, square concrete planters, bike staples by the curtain wall, benches)
  for (let x = -660; x <= -644; x += 2.6) K.bollard(x, -6.6);
  for (const [x, z] of [[-655.5, -8.2], [-647.5, -8.2]]) { K.box(B.precast, x - 0.75, 0, z - 0.75, x + 0.75, 0.7, z + 0.75); K.shrubs([[x, z]], 0.55, 1.9); }
  for (let x = -619; x <= -609; x += 1.1) K.rack(x, -14.8, Math.PI / 2);
  for (const [x, z, a] of [[-657, -16, -Math.PI / 2], [-657, -22, -Math.PI / 2], [-596, -13.2, 0], [-584, -13.4, 0]]) K.bench(x, z, a);
  const trees = [[-620, -9.8], [-598, -10.5], [-582, -11], [-568, -11.5], [-665, -20], [-664, -35]];
  return K.finish({ solids: [RING], centre: C, trees, stats: {} });
}
