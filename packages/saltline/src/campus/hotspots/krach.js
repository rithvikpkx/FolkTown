// Krach Leadership Center (KRCH, OSM way/327303064; Sasaki 2014), NE corner of 3rd Street and N. Martin Jischke Drive.
// v2 360° street-level upgrade:
//  - Kinked 2-plane West Jischke facade: SW 3-storey precast picture window (narrow+wide 2x3 grid) + SW steel ribbon sculpture court;
//    NW plane with 3 flush-brick upper window pairs over 3 square 3x2 ground storefront windows.
//  - South 3rd St Student Success Corridor: SW brick block + wrapped white canopy + KRACH sign; 5-bay cream-white finned atrium
//    (6 full-height fins, asymmetric wide+narrow lites, Bay 1 white double doors, clear glazing over 3D cascading stair & oak/terrazzo lobby);
//    SE protruding brick block with 4x3 2-storey picture window over 2 green-tinted ground windows, continuous precast belt + 7-bay 4th-floor
//    clerestory ribbon, and full-height SE glazed slot.
//  - East pedestrian mall glazed entrance + silver canopy; North service doors & full-scale 5 m louvered mechanical penthouse (~23 m).
import { CanvasTexture, SRGBColorSpace } from 'three';
import { std } from './lib/common.js';
import { clearArchGlassMaterial, farTex, kit, markPlaza, parallaxGlassMaterial, pbr } from './lib/g5-farwest-kit.js';
import data from './data/krach.json';

const FL = [0, 4.8, 9.2, 13.6], ROOF = 17.9, TOP = 18.55;
const RING = [
  [-642.4, -18.5], [-623.4, -18.5], [-623.4, -20.3], [-607.1, -21.2], [-574.4, -21.2],
  [-574.4, -31.2], [-572.2, -31.2], [-572.2, -40.7], [-613.7, -40.7], [-613.7, -48.6],
  [-632.0, -48.6], [-632.0, -44.4], [-638.1, -44.4], [-638.1, -40.6], [-642.9, -27.8],
];
const SB = [1 / 1.9, 1 / 0.95];

function signTex(text, w = 1024, h = 72, fg = '#2d3136', bg = '#ededeb') {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = fg; g.font = `700 ${Math.round(h * 0.48)}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, w / 2, h / 2 + 1);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}

function louverTex() {
  const c = Object.assign(document.createElement('canvas'), { width: 128, height: 256 }), g = c.getContext('2d');
  g.fillStyle = '#adb2b8'; g.fillRect(0, 0, 128, 256);
  for (let y = 0; y < 256; y += 8) {
    g.fillStyle = '#7e848b'; g.fillRect(0, y, 128, 3);
    g.fillStyle = '#cdd2d7'; g.fillRect(0, y + 3, 128, 2);
  }
  g.fillStyle = '#8b9097'; g.fillRect(0, 0, 4, 256); g.fillRect(62, 0, 4, 256);
  const t = new CanvasTexture(c); t.wrapS = t.wrapT = 1000; t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}

function bannerTex(gold) {
  const c = Object.assign(document.createElement('canvas'), { width: 64, height: 160 }), g = c.getContext('2d');
  g.fillStyle = gold ? '#cfb991' : '#18191b'; g.fillRect(0, 0, 64, 160);
  g.fillStyle = gold ? '#18191b' : '#cfb991'; g.fillRect(0, 0, 64, 14); g.fillRect(0, 146, 64, 14);
  g.font = 'bold 28px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('P', 32, 68);
  g.font = 'bold 11px Arial, sans-serif'; g.fillText('PURDUE', 32, 112);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
}

export async function build(G, zone) {
  const K = kit('krach', {
    brick: pbr('bricks085', { color: 0xf0b296, ns: 0.92 }),
    farW: std({ map: farTex({ wall: '#824637', win: '#33424e', frame: '#d8d5cc', bay: 3.1, storey: 4.4, ww: 1.35, wh: 2.8, sill: 0.75 }), roughness: 0.9 }),
    sign: std({ map: signTex('KRACH LEADERSHIP CENTER'), roughness: 0.52 }),
    fin: std({ color: 0xebe8df, roughness: 0.52, metalness: 0.14 }), // cream-white atrium fins & spandrels
    greenGlass: parallaxGlassMaterial({ name: 'krach_green_glass', color: 0x7ea496, room: [3.2, 4.2, 5.8], lit: 0.68, blinds: 0.25, fresnel: 1.25, seed: 41, params: { side: 2 } }),
    atriumClear: clearArchGlassMaterial({ name: 'krach_atrium_clear', tint: 0xcbe0dd, minAlpha: 0.13, maxAlpha: 0.78 }),
    terrazzo: std({ color: 0xdcd8cf, roughness: 0.45 }),
    terrazzoBand: std({ color: 0x3d4044, roughness: 0.5 }),
    oak: std({ color: 0xb8844c, roughness: 0.68 }),
    stairSteel: std({ color: 0x56697a, roughness: 0.38, metalness: 0.55 }),
    stairGlass: std({ color: 0xc5d6df, roughness: 0.2, metalness: 0.1, emissive: 0x2d3b44, emissiveIntensity: 0.35 }),
    slotLed: std({ color: 0xf7f9fc, emissive: 0xfff3db, emissiveIntensity: 0.95, roughness: 0.3 }),
    sculpture: std({ color: 0xa43822, roughness: 0.46, metalness: 0.45 }), // weathered rust-red steel sculpture
    penthouse: std({ map: louverTex(), roughness: 0.52, metalness: 0.45 }),
    bannerB: std({ map: bannerTex(false), roughness: 0.75 }),
    bannerG: std({ map: bannerTex(true), roughness: 0.75 }),
  }, { glassOpts: { color: 0x829cae, room: [3.2, 4.4, 5.6], lit: 0.62, blinds: 0.55, fresnel: 1.22, seed: 19 } });
  const { B, F } = K;
  const faces = K.ringFaces(RING);
  const near = (f, x, z, tol = 2.6) => Math.hypot(f.P(f.L / 2, 0)[0] - x, f.P(f.L / 2, 0)[2] - z) < tol;
  const fid = (x, z, tol) => faces.find((f) => near(f, x, z, tol));

  const F_SW = fid(-632.9, -18.5);
  const F_JOG = fid(-623.4, -19.4);
  const F_CW = fid(-615.25, -20.75);
  const F_SE = fid(-590.75, -21.2);
  const F_E_N = fid(-574.4, -26.2); // East face north of SE wing
  const F_E_MALL = fid(-572.2, -35.95); // East pedestrian mall face
  const F_W = faces.find((f) => Math.abs(f.P(f.L / 2, 0)[0] + 642.65) < 0.6 && f.L > 8);
  const F_NW = fid(-640.5, -34.2);

  const win = {
    reveal: B.precast, frame: B.silver, fw: 0.065, fd: 0.055, dep: 0.24,
    sill: { h: 0.14, o: 0.08, ext: 0.08 }, lintel: { h: 0.26, o: 0.03, ext: 0.09 }, rows: [],
  };
  const upper = (fl) => [FL[fl] + 0.55, FL[fl] + 3.6];

  for (const f of faces) {
    const items = [];
    const W = (s0, s1, y0, y1, o = {}) => items.push({
      s0, s1, y0, y1,
      draw: () => K.win(f, s0, y0, s1, y1, { ...win, rows: [y0 + 0.72], ...o }),
    });
    const pairs = (s0, s1, pitch = 6.0, w = 1.25, gap = 0.44, floors = [1, 2, 3], wOpts = {}) => {
      const n = Math.max(1, Math.floor((s1 - s0) / pitch + 0.25)), st = (s0 + s1) / 2 - ((n - 1) * pitch) / 2;
      for (let i = 0; i < n; i++) {
        const c = st + i * pitch;
        for (const fl of floors) {
          const [a, b] = upper(fl);
          W(c - gap / 2 - w, c - gap / 2, a, b, wOpts);
          W(c + gap / 2, c + gap / 2 + w, a, b, wOpts);
        }
      }
    };
    const ground = (s0, s1, pitch, w, y0 = 0.55, y1 = 4.0, gOpts = {}) => {
      const n = Math.max(1, Math.floor((s1 - s0) / pitch + 0.2)), st = (s0 + s1) / 2 - ((n - 1) * pitch) / 2;
      for (let i = 0; i < n; i++) W(st + i * pitch - w / 2, st + i * pitch + w / 2, y0, y1, { cols: 2, rows: [y1 - 0.85], ...gOpts });
    };

    let curtainFace = false, beltS = null;

    if (f === F_W) {
      // SW plane of kinked West Jischke facade (04-west-jischke-elevation.jpg):
      // s=0 at kink (-642.9,-27.8) -> s=f.L (9.31m) at SW corner (-642.4,-18.5)
      // Signature 3-storey projecting buff-precast picture-frame window (narrow N bay + wide S bay x 3 floors)
      const s0 = 1.55, s1 = 8.15, y0 = 4.65, y1 = ROOF - 0.15, sm = s0 + 0.34 * (s1 - s0);
      items.push({
        s0, s1, y0, y1,
        draw: () => {
          K.win(f, s0, y0, s1, y1, { ...win, gbuf: B.atriumGlass, cols: 1, rows: [], fw: 0, dep: 0.30, sill: null, lintel: null });
          const fr = (a, b, c, d, o0, o1) => K.blk(B.precast, f, a, b, c, d, o0, o1, 0.5, 0.5);
          // Deep projecting precast box surround
          fr(s0 - 0.36, y0 - 0.32, s0, y1 + 0.36, -0.30, 0.24);
          fr(s1, y0 - 0.32, s1 + 0.36, y1 + 0.36, -0.30, 0.24);
          fr(s0 - 0.36, y1, s1 + 0.36, y1 + 0.36, -0.30, 0.24);
          fr(s0 - 0.36, y0 - 0.32, s1 + 0.36, y0, -0.30, 0.24);
          // Asymmetric vertical precast mullion + heavy floor transoms
          fr(sm - 0.11, y0, sm + 0.11, y1, -0.28, 0.10);
          for (const y of [FL[2], FL[3]]) fr(s0, y - 0.16, s1, y + 0.16, -0.28, 0.10);
          // Slim silver intermediate transoms & right-bay sub-mullion
          for (const [a, b] of [[s0, sm - 0.11], [sm + 0.11, s1]]) {
            for (const y of [y0 + 0.85, FL[2] + 0.85, FL[3] + 0.85]) K.blk(B.silver, f, a, y - 0.035, b, y + 0.035, -0.28, -0.20);
          }
        },
      });
      // Wrapped ground-floor silver storefront below the 3-storey frame
      items.push({
        s0: 1.25, s1: f.L - 0.05, y0: 0.12, y1: 4.12,
        draw: () => K.curtain(f, 1.25, 0.12, f.L - 0.05, 4.12, {
          dep: 0.32, bay: 1.55, rows: [0.55, 3.1], spandrel: [0], sbuf: B.frame,
          mw: 0.065, md: 0.10, mbuf: B.silver, reveal: B.precast, gbuf: B.atriumGlass,
        }),
      });
    } else if (f === F_NW) {
      // NW plane on Jischke Dr (04-west-jischke-elevation.jpg):
      // 3 pairs of tall narrow punched windows on Levels 2-4 (flush brick openings with dark frames — NO precast sills/lintels!)
      // over 3 large square 3x2 ground-floor storefront windows (WITH precast sills and precast lintels)
      const ctrs = [3.1, 6.9, 10.7];
      for (const c of ctrs) {
        for (const fl of [1, 2, 3]) {
          const [ya, yb] = [FL[fl] + 0.55, FL[fl] + 3.55];
          W(c - 1.32, c - 0.22, ya, yb, { frame: B.frame, reveal: B.brick, sill: null, lintel: null, rows: [] });
          W(c + 0.22, c + 1.32, ya, yb, { frame: B.frame, reveal: B.brick, sill: null, lintel: null, rows: [] });
        }
        // Large square ground-floor storefront window (3x2 grid)
        W(c - 1.36, c + 1.36, 0.52, 3.88, {
          cols: 3, rows: [2.85], frame: B.silver, dep: 0.24,
          sill: { h: 0.14, o: 0.07, ext: 0.06 }, lintel: { h: 0.28, o: 0.03, ext: 0.08 },
        });
      }
    } else if (f === F_SW) {
      // SW brick block on 3rd St (01): 3 pairs of tall narrow lights over continuous silver storefront under white corner canopy
      pairs(2.0, 17.6, 5.2, 1.12, 0.42);
      items.push({
        s0: 0.05, s1: 18.65, y0: 0.12, y1: 4.12,
        draw: () => K.curtain(f, 0.05, 0.12, 18.65, 4.12, {
          dep: 0.34, bay: 1.55, rows: [0.55, 3.1], spandrel: [0], sbuf: B.frame,
          mw: 0.065, md: 0.10, mbuf: B.silver, reveal: B.precast, gbuf: B.atriumGlass,
        }),
      });
    } else if (f === F_CW) {
      curtainFace = true;
    } else if (f === F_SE) {
      // SE protruding brick block (02 & 03):
      // 1) Huge 2-storey 4x3 recessed picture window on west end (Levels 2-3) over 2 square green-tinted ground windows
      items.push({
        s0: 1.45, s1: 8.45, y0: FL[1] + 0.45, y1: FL[3] - 0.35,
        draw: () => K.curtain(f, 1.45, FL[1] + 0.45, 8.45, FL[3] - 0.35, {
          dep: 0.32, xs: [1.45, 3.2, 4.95, 6.7, 8.45], rows: [FL[1] + 2.95, FL[2] + 0.45, FL[2] + 2.65],
          mw: 0.075, md: 0.11, mbuf: B.silver, reveal: B.precast, gbuf: B.atriumGlass,
        }),
      });
      K.blk(B.precast, f, 1.38, FL[1] + 0.28, 8.52, FL[1] + 0.45, -0.02, 0.08);
      for (const [a, b] of [[1.45, 4.55], [5.35, 8.45]]) {
        W(a, b, 0.52, 3.85, {
          cols: 2, rows: [], gbuf: B.greenGlass, frame: B.silver,
          sill: { h: 0.12, o: 0.06, ext: 0.04 }, lintel: { h: 0.32, o: 0.03, ext: 0.06 },
        });
      }
      // 2) Eastward Levels 2-3 paired punched windows + ground storefront windows (03)
      for (const c of [12.0, 17.8, 23.6]) {
        for (const fl of [1, 2]) {
          const [ya, yb] = upper(fl);
          W(c - 1.55, c - 0.22, ya, yb);
          W(c + 0.22, c + 1.55, ya, yb);
        }
        W(c - 1.6, c + 1.6, 0.55, 3.85, { cols: 2, rows: [2.95], gbuf: B.greenGlass });
      }
      // 3) Continuous 4th-floor clerestory ribbon (7 asymmetric wide+narrow paired bays above continuous precast belt at y=13.6)
      beltS = [FL[3] - 0.05, FL[3] + 0.36];
      for (let i = 0; i < 7; i++) {
        const bx0 = 1.45 + i * 3.85;
        W(bx0, bx0 + 2.05, FL[3] + 0.36, FL[3] + 3.45, { cols: 1, rows: [], sill: null, lintel: null, frame: B.silver, dep: 0.22 });
        W(bx0 + 2.28, bx0 + 3.30, FL[3] + 0.36, FL[3] + 3.45, { cols: 1, rows: [], sill: null, lintel: null, frame: B.silver, dep: 0.22 });
      }
      // 4) Full-height vertical glass stair/corridor slot near SE corner (03)
      items.push({
        s0: 28.8, s1: 31.3, y0: 0.2, y1: ROOF - 0.35,
        draw: () => K.curtain(f, 28.8, 0.2, 31.3, ROOF - 0.35, {
          dep: 0.28, xs: [28.8, 30.05, 31.3], rows: [3.85, FL[1], FL[2], FL[3]],
          mw: 0.075, md: 0.10, mbuf: B.silver, reveal: B.precast, gbuf: B.atriumGlass,
        }),
      });
    } else if (f === F_E_MALL || f === F_E_N) {
      // East pedestrian mall elevation facing TSS (06): glazed lobby entry on F_E_MALL + upper punched windows
      pairs(1.2, f.L - 1.2, 4.6, 1.1, 0.4, [1, 2, 3]);
      if (f === F_E_MALL) {
        items.push({
          s0: 1.6, s1: f.L - 1.6, y0: 0.08, y1: 3.85,
          draw: () => {
            K.curtain(f, 1.6, 0.08, f.L - 1.6, 3.85, {
              dep: 0.38, bay: 1.55, rows: [2.45], mw: 0.07, md: 0.1, mbuf: B.silver, reveal: B.precast, gbuf: B.atriumGlass,
            });
            // East mall silver double entrance doors + flat brushed-silver canopy
            const dc = f.L / 2;
            K.blk(B.silver, f, dc - 1.0, 0.08, dc + 1.0, 2.38, -0.38, -0.28);
            K.blk(B.silver, f, dc - 0.04, 0.08, dc + 0.04, 2.38, -0.28, -0.24);
            K.blk(B.silver, f, 1.1, 3.82, f.L - 1.1, 4.04, -0.38, 1.45);
          },
        });
      } else {
        ground(1.4, f.L - 1.4, 4.5, 2.4, 0.6, 3.85);
      }
    } else if (f === F_JOG) {
      // 1.8m south brick return into the atrium
    } else if (f.L > 7) {
      // North service/academic faces (05): regular upper window pairs + ground service doors, louvers & windows
      pairs(1.2, f.L - 1.2, 5.8, 1.15, 0.44, [1, 2, 3]);
      if (f.n[1] < -0.7 && f.L > 15) {
        // Service double doors + architectural louver bays on North face
        ground(1.8, f.L - 7.5, 5.8, 2.4, 0.85, 3.8);
        K.blk(B.frame, f, f.L - 6.2, 0.1, f.L - 3.8, 2.55, -0.15, 0.04); // service double door
        K.blk(B.penthouse, f, f.L - 3.2, 1.2, f.L - 1.2, 3.4, -0.1, 0.03); // intake louver
      } else {
        ground(1.5, f.L - 1.5, 5.8, 2.5, 0.85, 3.8);
      }
    }

    const holes = items.map((i) => [i.s0, i.y0, i.s1, i.y1]);
    if (curtainFace) {
      // 5-Bay White-Fin South Glass Atrium (02-south-atrium-entrance-3rd-st.jpg)
      const padL = 0.45, padR = 0.45, spanW = f.L - padL - padR, nBays = 5, bayW = spanW / nBays;
      K.wall(B.brick, f, 0, 0, padL, TOP, [], SB[0], SB[1]);
      K.wall(B.brick, f, f.L - padR, 0, f.L, TOP, [], SB[0], SB[1]);

      // Build each of the 5 bays with asymmetric sub-mullion (wide left 70% + narrow right 30%)
      const dep = 0.92;
      const xsAll = [padL];
      for (let i = 0; i < nBays; i++) {
        const b0 = padL + i * bayW, b1 = b0 + bayW;
        xsAll.push(b0 + bayW * 0.70, b1);
      }
      // Clear architectural glazing on L1-L2 so cascading stair & lobby read clearly; parallax atrium glass on L3-L4
      K.curtain(f, padL, 0.08, f.L - padR, FL[2], {
        dep, xs: xsAll, rows: [2.45, FL[1] - 0.25, FL[1] + 0.35],
        spandrel: [2], sbuf: B.fin, mw: 0.075, md: 0.10, mbuf: B.fin, reveal: B.fin, gbuf: B.atriumClear,
      });
      K.curtain(f, padL, FL[2], f.L - padR, ROOF - 0.15, {
        dep, xs: xsAll, rows: [FL[2] + 0.35, FL[3] - 0.25, FL[3] + 0.35],
        spandrel: [0, 2], sbuf: B.fin, mw: 0.075, md: 0.10, mbuf: B.fin, reveal: false, gbuf: B.atriumGlass,
      });
      // 6 deep full-height cream-white projecting vertical fins (0..ROOF)
      for (let i = 0; i <= nBays; i++) {
        const s = padL + i * bayW;
        K.blk(B.fin, f, s - 0.18, 0.05, s + 0.18, ROOF - 0.05, -dep, 0.08);
      }
      // Horizontal cream-white floor slab spandrel bands
      for (const y of [FL[1], FL[2], FL[3]]) K.blk(B.fin, f, padL, y - 0.26, f.L - padR, y + 0.26, -dep - 0.05, -0.22);
      K.blk(B.fin, f, 0, ROOF - 0.15, f.L, TOP, -dep, 0.12);
      K.blk(B.coping, f, -0.05, TOP - 0.12, f.L + 0.05, TOP + 0.03, 0, 0.16);

      // Bay 1 (westernmost bay, i=0): crisp white-painted aluminum glazed double entrance doors (width 1.98m x height 2.38m)
      {
        const d0 = padL + 0.22, d1 = d0 + 1.98, dm = (d0 + d1) / 2;
        K.blk(B.fin, f, d0 - 0.08, 0.05, d0 + 0.06, 2.42, -dep - 0.04, -dep + 0.14);
        K.blk(B.fin, f, d1 - 0.06, 0.05, d1 + 0.08, 2.42, -dep - 0.04, -dep + 0.14);
        K.blk(B.fin, f, dm - 0.05, 0.05, dm + 0.05, 2.42, -dep - 0.03, -dep + 0.13);
        K.blk(B.fin, f, d0 - 0.08, 2.34, d1 + 0.08, 2.48, -dep - 0.04, -dep + 0.15);
        K.blk(B.fin, f, d0, 0.05, d1, 0.22, -dep - 0.02, -dep + 0.11);
        for (const p of [d0 + 0.22, dm + 0.16]) K.blk(B.silver, f, p, 0.98, p + 0.62, 1.04, -dep + 0.12, -dep + 0.20);
      }

      // 3D Interior Lobby & Sculptural Cascading Open Staircase (1S02, lobby-notes.md & 02-south-atrium-entrance-3rd-st.jpg)
      {
        const dI = 7.8, P = f.P;
        // Cream terrazzo floor + dark charcoal linear inlay bands
        B.terrazzo.q(P(0.2, 0.06, -dep), P(f.L - 0.2, 0.06, -dep), P(f.L - 0.2, 0.06, -dI), P(0.2, 0.06, -dI), 0.25, 0.25);
        for (const oz of [-2.2, -4.4, -6.4]) {
          B.terrazzoBand.q(P(0.2, 0.07, oz), P(f.L - 0.2, 0.07, oz), P(f.L - 0.2, 0.07, oz - 0.28), P(0.2, 0.07, oz - 0.28), 1, 1);
        }
        // Double-height ceiling + glowing recessed LED light slots
        B.fin.q(P(0.2, FL[2] - 0.15, -dI), P(f.L - 0.2, FL[2] - 0.15, -dI), P(f.L - 0.2, FL[2] - 0.15, -dep), P(0.2, FL[2] - 0.15, -dep), 0.25, 0.25);
        for (let s = 1.6; s < f.L - 1.4; s += 3.1) {
          B.slotLed.q(P(s, FL[2] - 0.17, -dI + 0.8), P(s + 0.35, FL[2] - 0.17, -dI + 0.8), P(s + 0.35, FL[2] - 0.17, -dep - 0.5), P(s, FL[2] - 0.17, -dep - 0.5), 1, 1);
        }
        // Warm honey-oak north core back wall & side return walls
        K.quad(B.oak, f, 0.2, 0.06, f.L - 0.2, FL[2] - 0.15, -dI, 0.25, 0.25);
        B.fin.q(P(0.2, 0.06, -dI), P(0.2, 0.06, -dep), P(0.2, FL[2], -dep), P(0.2, FL[2], -dI), 1, 1);
        B.fin.q(P(f.L - 0.2, 0.06, -dep), P(f.L - 0.2, 0.06, -dI), P(f.L - 0.2, FL[2], -dI), P(f.L - 0.2, FL[2], -dep), 1, 1);
        // Round dark charcoal structural columns
        for (const sc of [3.4, 9.6, 14.2]) {
          const cp = P(sc, 0, -3.8);
          K.cyl(B.terrazzoBand, cp[0], cp[2], 0.26, 0.06, FL[2] - 0.15, 10);
        }
        // Cantilevered steel-blue & frosted-glass cascading staircase rising W -> E right inside the atrium curtain wall!
        const steps = 20, sx0 = 2.6, sx1 = 11.8, oz0 = -1.55, oz1 = -3.15;
        for (let k = 0; k < steps; k++) {
          const t0 = k / steps, t1 = (k + 1) / steps;
          const a0 = sx0 + (sx1 - sx0) * t0, a1 = sx0 + (sx1 - sx0) * t1 + 0.04;
          const y0s = 0.08 + (FL[1] - 0.08) * t0, y1s = 0.08 + (FL[1] - 0.08) * t1;
          K.blk(B.stairSteel, f, a0, y0s - 0.18, a1, y1s, oz1, oz0);
          K.blk(B.stairGlass, f, a0, y1s, a1, y1s + 0.98, oz0 - 0.06, oz0);
        }
        // Upper 2nd->3rd flight cascading back
        for (let k = 0; k < 16; k++) {
          const t0 = k / 16, t1 = (k + 1) / 16;
          const a0 = 12.6 - 7.4 * t1, a1 = 12.6 - 7.4 * t0;
          const y0s = FL[1] + (FL[2] - FL[1]) * t0, y1s = FL[1] + (FL[2] - FL[1]) * t1;
          K.blk(B.stairSteel, f, a0, y0s - 0.16, a1, y1s, -4.6, -3.2);
          K.blk(B.stairGlass, f, a0, y1s, a1, y1s + 0.95, -3.26, -3.2);
        }
        // Mezzanine landing slab at FL[1] on east half
        K.blk(B.fin, f, 11.6, FL[1] - 0.25, f.L - 0.25, FL[1] + 0.05, -dI, -1.5);
        K.blk(B.stairGlass, f, 11.6, FL[1] + 0.05, f.L - 0.25, FL[1] + 1.0, -1.56, -1.5);
      }

      K.quad(F.farW, f, 0, 0, f.L, TOP, 0, 1 / 3.1, 1 / 4.4);
      continue;
    }

    K.wall(B.dark, f, 0, 0, f.L, 0.42, holes, 0.5, 0.5); // dark granite/precast base plinth (02, 04)
    K.wall(B.brick, f, 0, 0.42, f.L, TOP, holes, SB[0], SB[1]);
    K.blk(B.precast, f, 0, 0.38, f.L, 0.50, 0, 0.03);
    if (beltS) K.blk(B.precast, f, 0, beltS[0], f.L, beltS[1], 0, 0.11, 0.5, 0.5);
    // Crisp thin precast frieze + silver metal parapet coping (02, 04, 06)
    K.blk(B.precast, f, 0, TOP - 0.42, f.L, TOP - 0.12, 0, 0.07, 0.5, 0.5);
    K.blk(B.coping, f, -0.06, TOP - 0.12, f.L + 0.06, TOP + 0.03, 0, 0.14, 0.5, 0.5);
    for (const it of items) it.draw();
    K.quad(F.farW, f, 0, 0, f.L, TOP, 0, 1 / 3.1, 1 / 4.4);
  }

  // Thin cantilevered white aluminum canopy wrapping SW corner + KRACH sign + storefront double doors (01, 04)
  {
    const y = 4.16;
    K.blk(B.fin, F_SW, -1.75, y, 18.85, y + 0.24, 0, 1.75);
    B.sign.q(
      F_SW.P(10.8, y + 0.02, 1.76), F_SW.P(17.8, y + 0.02, 1.76),
      F_SW.P(17.8, y + 0.22, 1.76), F_SW.P(10.8, y + 0.22, 1.76),
      1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]],
    );
    K.blk(B.fin, F_W, 1.15, y, F_W.L, y + 0.24, 0, 1.75);
    K.blk(B.silver, F_SW, -1.7, y - 0.04, 18.8, y, 0.08, 1.70);
    K.blk(B.silver, F_W, 1.2, y - 0.04, F_W.L - 0.05, y, 0.08, 1.70);
    // Storefront entrance double doors (KRCH-S1, KRCH-S2, KRCH-W1)
    for (const [f, s0] of [[F_SW, 8.2], [F_SW, 13.8], [F_W, 4.6]]) {
      K.blk(B.silver, f, s0, 0.12, s0 + 2.1, 2.45, -0.34, -0.26);
      K.blk(B.silver, f, s0 + 1.02, 0.12, s0 + 1.08, 2.45, -0.26, -0.22);
      for (const d of [0.22, 1.28]) K.blk(B.steel, f, s0 + d, 0.98, s0 + d + 0.58, 1.04, -0.24, -0.17);
    }
  }

  // Roof + full-scale ~5.0m louvered mechanical penthouse (05: reaching ~23.0m total height over north-central core)
  K.flatRoof(RING, ROOF, { ph: TOP - ROOF, t: 0.3 });
  {
    const pr = [[-624.5, -43.5], [-587.5, -43.5], [-587.5, -28.8], [-624.5, -28.8]];
    K.prism(B.penthouse, pr, ROOF, 23.0, 0.35, 0.35);
    K.prism(F.penthouse, pr, ROOF, 23.0, 0.35, 0.35);
    K.flatRoof(pr, 22.8, { ph: 0.32, t: 0.22, cop: 'coping', far: true });
    for (const [x, z] of [[-633, -35], [-582, -33], [-579, -38]]) {
      K.box(B.coping, x, ROOF, z, x + 2.4, ROOF + 1.4, z + 1.8);
    }
  }

  // SW Pocket Court & Twisted Rust-Orange Steel Ribbon Sculpture (04-west-jischke-elevation.jpg)
  {
    const px0 = -646.4, px1 = -642.5, pz0 = -24.2, pz1 = -18.5;
    K.fillPoly(B.conc, [[px0, pz0], [px1, pz0], [px1, pz1], [px0, pz1]], 0.06, 0.4);
    // Low black post-and-rail perimeter railing around sculpture court
    const railPts = [[px1 - 0.1, pz0], [px0 + 0.1, pz0], [px0 + 0.1, pz1 - 0.1], [px1 - 0.1, pz1 - 0.1]];
    for (let i = 0; i + 1 < railPts.length; i++) {
      const [ax, az] = railPts[i], [bx, bz] = railPts[i + 1], L = Math.hypot(bx - ax, bz - az), ang = Math.atan2(bz - az, bx - ax);
      K.cyl(B.iron, ax, az, 0.025, 0.06, 0.92, 6);
      K.obox(B.iron, (ax + bx) / 2, (az + bz) / 2, ang, L / 2, 0.018, 0.88, 0.92);
      K.obox(B.iron, (ax + bx) / 2, (az + bz) / 2, ang, L / 2, 0.014, 0.48, 0.51);
    }
    K.cyl(B.iron, px1 - 0.1, pz1 - 0.1, 0.025, 0.06, 0.92, 6);
    // Twisted Corten rust-orange steel ribbon sculpture on base pad
    const sx = -644.4, sz = -21.2;
    K.box(B.precast, sx - 0.55, 0.06, sz - 0.55, sx + 0.55, 0.24, sz + 0.55);
    for (let i = 0; i < 11; i++) {
      const t = i / 10, y0s = 0.24 + i * 0.21, yaw = t * 2.6 + 0.4;
      const ox = Math.sin(t * Math.PI * 1.6) * 0.22, oz = Math.cos(t * Math.PI * 1.3) * 0.16;
      K.obox(B.sculpture, sx + ox, sz + oz, yaw, 0.26 - 0.06 * t, 0.055, y0s, y0s + 0.24);
    }
  }

  // ---------- Site: 3rd St Student Success Corridor Promenade, Forecourt, Mall Walk & Street Furniture ----------
  const C = [-607, -30];
  const clearPoly = [[-662, -52], [-566, -52], [-566, -6], [-662, -6]];
  const plazaPoly = [[-658, -28], [-642.4, -28], [-642.4, -18.4], [-570, -21.2], [-570, -8.5], [-658, -8.5]];
  markPlaza(zone, 'krach-3rd-promenade', plazaPoly);
  markPlaza(zone, 'krach-east-mall', [[-574.5, -42], [-567.5, -42], [-567.5, -20], [-574.5, -20]]);

  K.paths(data, C, 110);
  // Scored concrete forecourt & SW promenade plaza (zero car center lines east of Jischke!)
  K.fillPoly(B.conc, [[-658, -7.5], [-642.4, -7.5], [-642.4, -18.4], [-645.5, -28], [-658, -28]], 0.052, 0.32);
  K.fillPoly(B.conc, [[-642.4, -18.4], [-571, -21.1], [-571, -11.6], [-642.4, -9.2]], 0.05, 0.32);
  // East pedestrian mall concrete walk
  K.fillPoly(B.conc, [[-574.4, -41.5], [-568.5, -41.5], [-568.5, -21.0], [-574.4, -21.0]], 0.05, 0.32);
  // West Jischke sidewalk
  K.ribbon(B.conc, [[-651.5, -49], [-651.5, -8]], 2.6, 0.05, 0.35);

  // Mulched boxwood beds along 3rd St forecourt (02)
  for (const [x0, x1] of [[-638, -629], [-618.5, -612.5], [-601, -593], [-586, -578]]) {
    const zc = -15.6 - (x0 + 642.4) * 0.025;
    K.fillPoly(B.mulch, [[x0, zc - 1.25], [x1, zc - 1.25], [x1, zc + 1.25], [x0, zc + 1.25]], 0.068, 0.5);
    const pts = [];
    for (let x = x0 + 0.65; x < x1 - 0.45; x += 1.05) {
      pts.push([x, zc - 0.5], [x, zc + 0.5]);
    }
    K.shrubs(pts, 0.46, 0.68);
  }

  // Red fire hydrant directly in front of the South atrium (02-south-atrium-entrance-3rd-st.jpg!)
  K.hydrant(-616.8, -19.2);

  // Purdue acorn lamps along 3rd St promenade + Jischke street light poles with Purdue banners (04)
  for (const x of [-649, -633, -619.5, -603, -587, -573]) K.lamp(x, x < -640 ? -8.4 : -11.8);
  for (const z of [-42, -31, -20]) {
    const lx = -650.2;
    K.cyl(B.iron, lx, z, 0.09, 0, 6.4, 8, 0.065);
    K.box(B.iron, lx - 0.35, 6.25, z - 0.12, lx + 0.08, 6.42, z + 0.12);
    // Street pole banner
    K.box(B.iron, lx + 0.06, 4.95, z - 0.02, lx + 0.62, 4.99, z + 0.02);
    K.box(B.iron, lx + 0.06, 3.65, z - 0.02, lx + 0.62, 3.69, z + 0.02);
    B.bannerB.q([lx + 0.10, 3.69, z + 0.01], [lx + 0.58, 3.69, z + 0.01], [lx + 0.58, 4.95, z + 0.01], [lx + 0.10, 4.95, z + 0.01], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    B.bannerG.q([lx + 0.58, 3.69, z - 0.01], [lx + 0.10, 3.69, z - 0.01], [lx + 0.10, 4.95, z - 0.01], [lx + 0.58, 4.95, z - 0.01], 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  }

  // Promenade entrance bollards (west end of 3rd St corridor), black perforated benches, bike racks (SW/Atrium, NW Jischke, East mall)
  for (let z = -13.5; z <= -7.5; z += 1.5) K.bollard(-643.5, z);
  for (const [x, z, a] of [[-620.8, -16.8, 0], [-617.6, -15.4, Math.PI / 2], [-596, -13.4, 0], [-584, -13.6, 0], [-570.2, -29.5, -Math.PI / 2]]) {
    K.perfBench(x, z, a);
  }
  for (let x = -606.2; x <= -599.2; x += 1.0) K.rack(x, -17.6, Math.PI / 2); // South atrium east bike loops (02)
  for (let z = -47.2; z <= -42.4; z += 0.95) K.rack(-644.8, z, 0); // NW Jischke bike loops (04)
  for (let z = -39.5; z <= -35.5; z += 0.95) K.rack(-569.6, z, 0); // East mall bike loops (06)

  // Slender young street saplings (01, 02, 04) — scaled down so 3-storey SW frame & 5-bay atrium read clearly
  const trees = [
    [-621.2, -14.8, 'locust', 0.45], [-615.0, -15.2, 'locust', 0.42], [-609.5, -15.5, 'locust', 0.40],
    [-597.0, -12.6, 'maple', 0.46], [-581.5, -13.0, 'locust', 0.46],
    [-647.5, -27.0, 'pear', 0.38], [-646.5, -34.0, 'pear', 0.38], [-645.5, -40.5, 'maple', 0.44],
  ];

  const view = { x: -654.0, z: -8.5, yaw: -0.92 };
  return K.finish({ solids: [RING], clear: [clearPoly], view, centre: C, trees, stats: {} });
}
