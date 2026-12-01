// Wiley Hall (1958 H-plan residence hall, GIS #290) + Wiley Dining Court (WDCT, Scholer Corp. 2008, OSM way/184280688).
// v2 360° street-level upgrade:
//  - Wiley Dining Court rebuilt from 2026 ground truth: steep front-gabled red-brick West pavilion with Indiana limestone rake coping,
//    peak finial & carved limestone cross/cartouche relief; 5-bay bowed limestone colonnade engraved "WILEY DINING COURT"; twin recessed
//    North & South double-door vestibule wings; circular brick-paver forecourt + curved brick seat wall; East recessed truck loading dock.
//  - Wiley Hall 4-storey wings upgraded with authentic 1958 mid-century salmon-red enameled metal spandrel panels (#C8523B), thin white
//    vertical mullions, horizontal floor trim lines, grey precast ground panels with white unit vents, and West 4-storey limestone-framed
//    glass stairwell/entrance bay on Jischke Dr.
//  - Warm cream-buff Indiana limestone centre block & 3x2 white-mullioned North/South lobby portals with "WELCOME TO WILEY HALL" banner,
//    rose-tan granite steps, stainless handrails, and cast-iron chain bollards.
import { CanvasTexture, SRGBColorSpace } from 'three';
import { std } from './lib/common.js';
import { farTex, kit, markPlaza, parallaxGlassMaterial, pbr, simplify } from './lib/g5-farwest-kit.js';
import data from './data/wiley.json';

const HALL = simplify(data.gis['290'].ring.map(([x, z]) => [+x.toFixed(2), +z.toFixed(2)]), 0.25);
const DINE = simplify(data.osm['way/184280688'].ring.map(([x, z]) => [+x.toFixed(2), +z.toFixed(2)]), 0.25);
const SB = [1 / 1.9, 1 / 0.95];
const WFL = [0, 3.4, 6.5, 9.6], WROOF = 12.7, WTOP = 13.5;
const XB = [
  { k: 'W', x0: -620, x1: -593.85, h: WTOP },
  { k: 'cW', x0: -593.85, x1: -581.75, h: 6.2 },
  { k: 'C', x0: -581.75, x1: -544.45, h: 10.2 },
  { k: 'cE', x0: -544.45, x1: -532.45, h: 6.2 },
  { k: 'E', x0: -532.45, x1: -505, h: WTOP },
];
const CUTS = [-593.85, -581.75, -544.45, -532.45];

function clipX(r, x0, x1) {
  const clip = (pts, inside, x) => {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], ia = inside(a), ib = inside(b);
      if (ia) out.push(a);
      if (ia !== ib) { const t = (x - a[0]) / (b[0] - a[0]); out.push([x, a[1] + (b[1] - a[1]) * t]); }
    }
    return out;
  };
  const o = clip(clip(r, (p) => p[0] >= x0, x0), (p) => p[0] <= x1, x1);
  const r2 = o.filter((p, i) => { const q = o[(i + 1) % o.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.05; });
  for (let changed = true; changed && r2.length > 3;) {
    changed = false;
    for (let i = 0; i < r2.length; i++) {
      const a = r2[(i + r2.length - 1) % r2.length], p = r2[i], b = r2[(i + 1) % r2.length];
      const cr = (p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]);
      if (Math.abs(cr) < 0.02) { r2.splice(i, 1); changed = true; break; }
    }
  }
  return r2;
}

// Engraved Indiana limestone frieze panel for Wiley Dining Court colonnade (03-dining-court-west-rotunda-jischke.jpg)
function dineFriezeTex() {
  const c = Object.assign(document.createElement('canvas'), { width: 1024, height: 160 }), g = c.getContext('2d');
  g.fillStyle = '#ddd4c2'; g.fillRect(0, 0, 1024, 160);
  g.strokeStyle = '#bfb49f'; g.lineWidth = 6; g.strokeRect(10, 10, 1004, 140);
  for (let x = 204; x < 1000; x += 204) { g.fillStyle = '#c5baa5'; g.fillRect(x, 8, 3, 144); }
  g.font = 'bold 50px Georgia, "Times New Roman", serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(255,255,255,0.45)'; g.fillText('WILEY DINING COURT', 513, 83);
  g.fillStyle = '#5c5346'; g.fillText('WILEY DINING COURT', 512, 81);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}

// Green & Gold "WELCOME TO WILEY HALL" lobby banner (02-wiley-hall-housing-hero-2025.jpg)
function welcomeBannerTex() {
  const c = Object.assign(document.createElement('canvas'), { width: 512, height: 96 }), g = c.getContext('2d');
  g.fillStyle = '#1f5a38'; g.fillRect(0, 0, 512, 96);
  g.strokeStyle = '#d4af37'; g.lineWidth = 8; g.strokeRect(6, 6, 500, 84);
  g.fillStyle = '#f4ebd0'; g.font = 'bold 30px Georgia, serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('WELCOME TO WILEY HALL', 256, 50);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}

export async function build(G, zone) {
  const K = kit('wiley', {
    brick: pbr('bricks085', { color: 0xe2b2a2, ns: 0.9 }),
    dbrick: pbr('bricks094', { color: 0xdca896, ns: 0.92 }),
    cream: pbr('concrete034', { color: 0xe7dccb, rough: 0.82, ns: 0.45 }), // warm cream-buff Indiana limestone (#DFD5C5)
    baseGrey: pbr('concrete034', { color: 0xc8cac6, rough: 0.86, ns: 0.35 }), // grey precast ground panels on 1958 wings (06)
    spandrelRed: std({ color: 0xc8523b, roughness: 0.48, metalness: 0.18 }), // signature salmon-red enameled metal spandrels (02, 06)!
    graniteStep: pbr('concrete034', { color: 0xd6b4a6, rough: 0.78, ns: 0.4 }), // warm rose-tan lobby steps (02)
    roof: pbr('roofingtiles003', { color: 0x48494d, rough: 0.85, ns: 0.8 }), // dark charcoal architectural shingle (04)
    frieze: std({ map: dineFriezeTex(), roughness: 0.82 }),
    banner: std({ map: welcomeBannerTex(), roughness: 0.65 }),
    bronzeFrame: std({ color: 0x38322c, roughness: 0.42, metalness: 0.55 }), // dark bronze WDCT dining mullions
    champagne: std({ color: 0xc8bfa8, roughness: 0.38, metalness: 0.52 }),   // tan/champagne anodized WDCT vestibule doors (03)
    dineGlass: parallaxGlassMaterial({ name: 'wiley_dine_glass', color: 0x8ca29c, room: [4.2, 4.4, 8.0], lit: 0.86, blinds: 0.08, fresnel: 1.18, strength: 1.25, seed: 83, params: { side: 2 } }),
    lobbyGlass: parallaxGlassMaterial({ name: 'wiley_lobby_glass', color: 0x9ab4be, room: [4.8, 4.6, 7.0], lit: 0.85, blinds: 0.05, fresnel: 1.22, strength: 1.2, seed: 89, params: { side: 2 } }),
    farW: std({ map: farTex({ wall: '#86483a', win: '#3a4652', frame: '#c8523b', bay: 3.2, storey: 3.1, ww: 1.3, wh: 1.8, sill: 0.8 }), roughness: 0.9 }),
    farC: std({ map: farTex({ wall: '#dfd5c5', win: '#3d4752', frame: '#dfd5c5', bay: 4, storey: 5.0, ww: 0.9, wh: 3.8, sill: 0.8, speckle: false }), roughness: 0.9 }),
    farD: std({ map: farTex({ wall: '#8a4c3c', win: '#3a4652', frame: '#dfd5c5', bay: 3.6, storey: 5.4, ww: 2.2, wh: 3.2, sill: 0.8 }), roughness: 0.9 }),
  }, { glassOpts: { color: 0x869ead, room: [3.2, 3.1, 4.8], lit: 0.60, blinds: 0.62, fresnel: 1.18, seed: 47 } });
  const { B, F } = K;

  const win = { reveal: B.precast, frame: B.white, fw: 0.05, dep: 0.16, sill: null, rows: [] };
  const rowsAt = (s0, s1, pitch) => {
    const n = Math.max(1, Math.floor((s1 - s0) / pitch)), st = (s0 + s1) / 2 - ((n - 1) * pitch) / 2;
    return Array.from({ length: n }, (_, i) => st + i * pitch);
  };

  // ---------- B. Wiley Hall (GIS #290, 01, 02, 06, 07) ----------
  const wingFace = (f, isEnd) => {
    const mid = f.P(f.L / 2, 0);
    // Check if this is the 4.2m wide West Jischke 4-Storey Glass Stairwell/Entrance Bay (x ≈ -606.9, z ≈ -240, 06-wiley-hall-west-wing-jischke.jpg!)
    const isWestStairBay = f.n[0] < -0.7 && Math.abs(mid[0] + 606.9) < 0.45 && Math.abs(mid[2] + 240.0) < 3.0;
    if (isWestStairBay) {
      const s0 = 0.42, s1 = f.L - 0.42, y0 = 0.65, y1 = WROOF - 0.15;
      // Full-height warm buff Indiana limestone surround
      K.wall(B.cream, f, 0, 0, f.L, WTOP, [[s0, y0, s1, y1]], 0.4, 0.4);
      K.blk(B.cream, f, -0.12, 0, s0, WTOP, -0.2, 0.22);
      K.blk(B.cream, f, s1, 0, f.L + 0.12, WTOP, -0.2, 0.22);
      K.blk(B.cream, f, -0.12, y1, f.L + 0.12, WTOP, -0.2, 0.26);
      // 3x8 white-painted aluminum curtain wall + white double entrance doors at base (06)
      const xs = [s0, s0 + (s1 - s0) / 3, s0 + (2 * (s1 - s0)) / 3, s1];
      const rws = [2.95, WFL[1], WFL[1] + 1.55, WFL[2], WFL[2] + 1.55, WFL[3], WFL[3] + 1.55];
      K.curtain(f, s0, y0, s1, y1, {
        dep: 0.18, xs, rows: rws, mw: 0.065, md: 0.10, mbuf: B.white, reveal: B.cream, gbuf: B.lobbyGlass,
      });
      const dc = f.L / 2;
      K.blk(B.white, f, dc - 0.95, y0, dc + 0.95, 2.85, -0.18, -0.04);
      K.blk(B.white, f, dc - 0.04, y0, dc + 0.04, 2.85, -0.04, 0.02);
      // 4 wide concrete steps + stainless side handrails down to Jischke walk (06)
      for (let i = 0; i < 4; i++) {
        K.blk(B.precast, f, -0.1, 0, f.L + 0.1, 0.65 - i * 0.16, 0, 1.1 + i * 0.38);
      }
      for (const rs of [0.05, f.L - 0.05]) {
        K.blk(B.steel, f, rs - 0.025, 0.65, rs + 0.025, 1.52, 0.1, 2.35);
      }
      K.quad(F.farC, f, 0, 0, f.L, WTOP, 0, 1 / 4, 1 / 5);
      return;
    }

    const holes = [], items = [];
    const W = (s0, s1, y0, y1, o = {}) => {
      holes.push([s0, y0, s1, y1]);
      items.push(() => K.win(f, s0, y0, s1, y1, { ...win, ...o }));
    };

    if (isEnd) {
      // North/South end walls of the 4-storey brick wings (07): clean brick plane + central stair window stack
      if (f.L > 8) {
        for (let k = 0; k < 4; k++) {
          W(f.L / 2 - 0.65, f.L / 2 + 0.65, WFL[k] + 0.95, WFL[k] + 2.55, { rows: [WFL[k] + 1.55] });
        }
      }
      K.wall(B.precast, f, 0, 0, f.L, 0.35, holes, 0.5, 0.5);
      K.wall(B.brick, f, 0, 0.35, f.L, WTOP, holes, SB[0], SB[1]);
    } else {
      // 1958 Mid-Century Curtain-Infill Brick Wing Elevation (02, 06-wiley-hall-west-wing-jischke.jpg):
      //  - Grey precast ground-floor panels (y = 0.25..3.35m) with louvered white vents under ground windows
      //  - Continuous vertical window-and-spandrel stacks: salmon-red enameled metal spandrels (#C8523B) between floors!
      //  - Thin white precast vertical mullions flanking every stack + white horizontal slab lines at every floor!
      if (f.L > 2.6) {
        for (const c of rowsAt(0.75, f.L - 0.75, 3.2)) {
          const a = c - 0.68, b = c + 0.68;
          // Ground floor window + white louvered unit vent below (06)
          W(a, b, 1.15, 2.95, { cols: 1, rows: [1.75, 2.35], frame: B.white });
          items.push(() => {
            K.blk(B.white, f, a + 0.05, 0.42, b - 0.05, 1.12, -0.06, 0.02); // white unit ventilator grille (06)
            // Salmon-red enameled metal spandrel panels between floors 1-2, 2-3, 3-4, and top spandrel!
            K.blk(B.spandrelRed, f, a, 2.95, b, WFL[1] + 0.85, -0.08, -0.01);
            K.blk(B.spandrelRed, f, a, WFL[1] + 2.55, b, WFL[2] + 0.85, -0.08, -0.01);
            K.blk(B.spandrelRed, f, a, WFL[2] + 2.55, b, WFL[3] + 0.85, -0.08, -0.01);
            K.blk(B.spandrelRed, f, a, WFL[3] + 2.55, b, WROOF - 0.08, -0.08, -0.01);
            // Thin white vertical precast mullions framing the full 4-storey stack (02, 06)
            K.blk(B.white, f, a - 0.07, 0.25, a, WROOF, -0.04, 0.05);
            K.blk(B.white, f, b, 0.25, b + 0.07, WROOF, -0.04, 0.05);
          });
          for (let k = 1; k < 4; k++) {
            W(a, b, WFL[k] + 0.85, WFL[k] + 2.55, { cols: 1, rows: [WFL[k] + 1.4, WFL[k] + 2.0] });
          }
        }
      }
      K.wall(B.precast, f, 0, 0, f.L, 0.28, holes, 0.5, 0.5);
      K.wall(B.baseGrey, f, 0, 0.28, f.L, WFL[1] - 0.08, holes, 0.45, 0.45); // grey precast ground apron panels (06)
      K.wall(B.brick, f, 0, WFL[1] - 0.08, f.L, WTOP, holes, SB[0], SB[1]);
      // Continuous white horizontal floor slab trim bands across the wing (06)
      for (const yf of [WFL[1], WFL[2], WFL[3], WROOF]) {
        K.blk(B.white, f, 0, yf - 0.08, f.L, yf + 0.06, -0.02, 0.05);
      }
    }
    K.blk(B.coping, f, -0.04, WTOP - 0.12, f.L + 0.04, WTOP + 0.02, 0, 0.10);
    for (const it of items) it();
    K.quad(F.farW, f, 0, 0, f.L, WTOP, 0, 1 / 3.2, 1 / 3.1);
  };

  // Warm cream-buff Indiana limestone centre block (01, 02)
  const creamFace = (f, h, tall) => {
    const holes = [], items = [];
    if (f.L > 3) {
      if (tall) {
        for (const c of rowsAt(1.0, f.L - 1.0, 4.0)) {
          holes.push([c - 0.45, 1.0, c + 0.45, h - 1.8]);
          items.push(() => K.win(f, c - 0.45, 1.0, c + 0.45, h - 1.8, { ...win, rows: [3.6, 6.2], dep: 0.28, frame: B.white, gbuf: B.lobbyGlass }));
        }
      } else {
        for (const c of rowsAt(0.9, f.L - 0.9, 3.4)) {
          holes.push([c - 0.65, 0.9, c + 0.65, 3.2]);
          items.push(() => K.win(f, c - 0.65, 0.9, c + 0.65, 3.2, { ...win, rows: [1.6], frame: B.white }));
        }
      }
    }
    K.wall(B.cream, f, 0, 0, f.L, h, holes, 0.38, 0.38);
    K.blk(B.cream, f, -0.04, h - 0.55, f.L + 0.04, h - 0.35, 0, 0.08);
    K.blk(B.coping, f, -0.05, h - 0.12, f.L + 0.05, h + 0.02, 0, 0.10);
    for (const it of items) it();
    K.quad(F.farC, f, 0, 0, f.L, h, 0, 1 / 4, 1 / 5);
  };

  // NW / NE / SE Entrance Lobby Portal (01, 02-wiley-hall-housing-hero-2025.jpg):
  // Smooth warm cream-buff Indiana limestone portal framing a 3-col x 2-row crisp white aluminum storefront,
  // green & gold "WELCOME TO WILEY HALL" banner, centered white double doors, and 5 rose-tan granite steps with stainless rails!
  const lobby = (f, h) => {
    const s0 = 1.4, s1 = f.L - 1.4, y0 = 0.78, y1 = 4.65;
    K.wall(B.cream, f, 0, 0, f.L, h, [[s0, y0, s1, y1]], 0.38, 0.38);
    const xs = [s0, s0 + (s1 - s0) / 3, s0 + (2 * (s1 - s0)) / 3, s1];
    K.curtain(f, s0, y0, s1, y1, {
      dep: 0.34, xs, rows: [y0 + 2.28], mw: 0.09, md: 0.12, mbuf: B.white, reveal: B.cream, gbuf: B.lobbyGlass,
    });
    // Centered white aluminum glazed double doors + "WELCOME TO WILEY HALL" banner above!
    const dc = (s0 + s1) / 2;
    K.blk(B.white, f, dc - 1.02, y0, dc + 1.02, y0 + 2.24, -0.34, -0.22);
    K.blk(B.white, f, dc - 0.045, y0, dc + 0.045, y0 + 2.24, -0.22, -0.17);
    for (const p of [-0.72, 0.18]) K.blk(B.steel, f, dc + p, y0 + 0.96, dc + p + 0.54, y0 + 1.02, -0.20, -0.13);
    B.banner.q(
      f.P(xs[1] + 0.1, y0 + 2.34, -0.30), f.P(xs[2] - 0.1, y0 + 2.34, -0.30),
      f.P(xs[2] - 0.1, y0 + 2.96, -0.30), f.P(xs[1] + 0.1, y0 + 2.96, -0.30),
      1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]],
    );
    K.blk(B.cream, f, s0 - 0.32, y1, s1 + 0.32, y1 + 0.48, 0, 0.22);
    K.blk(B.coping, f, -0.05, h - 0.12, f.L + 0.05, h + 0.02, 0, 0.10);
    // 5 wide rose-tan granite steps + limestone cheek walls + center & side stainless pipe handrails (02)
    for (let i = 0; i < 5; i++) {
      const yt = 0.78 - i * 0.155, od = 1.35 + i * 0.42;
      K.blk(B.graniteStep, f, 0.35, 0, f.L - 0.35, yt, 0, od);
    }
    for (const s of [0.22, f.L - 0.22]) K.blk(B.cream, f, s - 0.22, 0, s + 0.22, 1.15, 0, 3.25);
    for (const rs of [0.55, dc, f.L - 0.55]) {
      K.blk(B.steel, f, rs - 0.022, 0.85, rs + 0.022, 1.65, 0.2, 3.05);
      for (const od of [0.35, 1.7, 3.0]) { const p = f.P(rs, 0, od); K.cyl(B.steel, p[0], p[2], 0.022, 0.05, 1.65 - od * 0.22, 6); }
    }
    K.quad(F.farC, f, 0, 0, f.L, h, 0, 1 / 4, 1 / 5);
  };

  const rect = (p, x0, x1) => {
    const zs = p.flatMap((a, i) => { const b = p[(i + 1) % p.length]; return Math.abs(b[0] - a[0]) > 5 ? [a[1], b[1]] : []; });
    const z0 = Math.min(...zs), z1 = Math.max(...zs);
    return [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  };
  const bands = XB.map((b) => { const p = clipX(HALL, b.x0, b.x1); return { ...b, poly: b.k === 'cW' || b.k === 'cE' ? rect(p, b.x0, b.x1) : p }; });
  const hAt = (x) => bands.find((b) => x >= b.x0 && x <= b.x1)?.h ?? 0;
  for (const b of bands) {
    for (const f of K.ringFaces(b.poly, 0.05)) {
      const cut = CUTS.find((c) => Math.abs(f.a[0] - c) < 1e-6 && Math.abs(f.b[0] - c) < 1e-6);
      if (cut !== undefined) {
        const hn = hAt(cut + f.n[0] * 0.5);
        if (b.h > hn + 0.1) {
          const wing = b.k === 'W' || b.k === 'E';
          K.wall(wing ? B.brick : B.cream, f, 0, hn - 0.3, f.L, b.h, [], wing ? SB[0] : 0.38, wing ? SB[1] : 0.38);
          K.quad(wing ? F.farW : F.farC, f, 0, hn, f.L, b.h, 0, 0.3, 0.3);
        }
        continue;
      }
      const mid = f.P(f.L / 2, 0), northFace = f.n[1] < -0.7, southFace = f.n[1] > 0.7;
      if (b.k === 'W' || b.k === 'E') wingFace(f, Math.abs(f.n[1]) > 0.7 && f.L > 8 && f.L < 16);
      else if ((b.k === 'cW' || b.k === 'cE') && ((northFace && mid[2] < -250) || (southFace && b.k === 'cE' && mid[2] > -225))) lobby(f, b.h);
      else creamFace(f, b.h, b.k === 'C');
    }
    K.flatRoof(b.poly, b.h - (b.k === 'W' || b.k === 'E' ? 0.8 : 0.55), { ph: b.k === 'W' || b.k === 'E' ? 0.8 : 0.55, t: 0.3 });
  }
  K.box(B.cream, -572, 9.6, -246, -560, 12.2, -240); K.box(F.cream, -572, 9.6, -246, -560, 12.2, -240);

  // ---------- A. Wiley Dining Court (WDCT, OSM way/184280688, 03, 04, 05) ----------
  const DX = -555.8; // split between dark-shingle hipped/gabled dining rooms (west) and flat-roofed kitchen/loading wing (east)
  const dW = clipX(DINE, -620, DX), dE = clipX(DINE, DX, -500);
  const EAVE = 5.3, DTOP = 9.0;

  // Helper for limestone gable rake coping + finial on WDCT gables (03, 04)
  const gableCoping = (f, s0, s1, yE, yR, o = 0.08) => {
    const m = (s0 + s1) / 2, h = 0.28, P = f.P;
    for (const [sa, ya, sb, yb] of [[s0 - 0.15, yE - 0.1, m, yR], [m, yR, s1 + 0.15, yE - 0.1]]) {
      B.cream.q(P(sa, ya, o), P(sb, yb, o), P(sb, yb + h, o), P(sa, ya + h, o), 1, 1);
      B.cream.q(P(sa, ya + h, o), P(sb, yb + h, o), P(sb, yb + h, -0.06), P(sa, ya + h, -0.06), 1, 1);
    }
    const pk = P(m, 0, o * 0.5);
    K.box(B.cream, pk[0] - 0.22, yR + h - 0.04, pk[2] - 0.22, pk[0] + 0.22, yR + h + 0.42, pk[2] + 0.22); // limestone peak finial (03)
  };

  for (const f of K.ringFaces(dW, 0.05)) {
    if (Math.abs(f.a[0] - DX) < 1e-6 && Math.abs(f.b[0] - DX) < 1e-6) continue;
    const mid = f.P(f.L / 2, 0);
    const isBowedColonnade = f.n[0] < -0.75 && mid[0] < -604.2 && mid[2] > -146.2 && mid[2] < -128.4;
    const isWestVestibule = f.n[0] < -0.75 && mid[0] < -598.5 && !isBowedColonnade && f.L > 3.2;

    if (isBowedColonnade) {
      // Bowed 5-bay West Limestone Dining Window Colonnade (03-dining-court-west-rotunda-jischke.jpg)!
      // Limestone plinth + brick/limestone corner piers + 2x2 dark-bronze dining windows + tall engraved limestone frieze "WILEY DINING COURT"
      const holes = [];
      const pad = Math.min(0.45, f.L * 0.14);
      if (f.L > 1.8) holes.push([pad, 0.72, f.L - pad, 3.82]);
      K.wall(B.cream, f, 0, 0, f.L, 0.72, [], 0.5, 0.5);
      K.wall(B.dbrick, f, 0, 0.72, f.L, 3.85, holes, SB[0], SB[1]);
      // Tall smooth Indiana limestone frieze (y = 3.85..5.08m) + cornice cap (5.08..5.35m)
      const isCentreFacet = Math.abs(mid[2] + 137.4) < 4.5;
      if (isCentreFacet && f.L > 2.2) {
        B.frieze.q(f.P(0, 3.85, 0.06), f.P(f.L, 3.85, 0.06), f.P(f.L, 5.08, 0.06), f.P(0, 5.08, 0.06), 1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]]);
      } else {
        K.blk(B.cream, f, 0, 3.85, f.L, 5.08, -0.04, 0.06, 0.45, 0.45);
      }
      K.blk(B.cream, f, -0.05, 5.08, f.L + 0.05, EAVE + 0.05, -0.1, 0.18, 0.45, 0.45);
      K.blk(B.cream, f, 0, 3.68, f.L, 3.85, -0.02, 0.08);
      if (holes.length) {
        K.win(f, pad, 0.72, f.L - pad, 3.82, {
          cols: 2, rows: [2.85], dep: 0.24, reveal: B.cream, frame: B.bronzeFrame, fw: 0.065, gbuf: B.dineGlass,
        });
      }
      K.quad(F.farD, f, 0, 0, f.L, EAVE, 0, 1 / 3.6, 1 / 5.4);
    } else if (isWestVestibule) {
      // Symmetrical North & South Flanking Entrance Vestibules (03):
      // Deeply recessed 3.4m wide x 3.4m tall porch with champagne/tan double entrance doors + sidelites + transom!
      const c = f.L / 2, hw = Math.min(1.65, f.L * 0.42), holes = [[c - hw, 0.05, c + hw, 3.55]];
      K.wall(B.cream, f, 0, 0, f.L, 0.65, holes, 0.5, 0.5);
      K.wall(B.dbrick, f, 0, 0.65, f.L, EAVE - 0.1, holes, SB[0], SB[1]);
      // Horizontal Indiana limestone string courses + parapet coping (03)
      K.blk(B.cream, f, 0, 3.55, f.L, 3.82, -0.02, 0.08);
      K.blk(B.cream, f, -0.04, EAVE - 0.32, f.L + 0.04, EAVE - 0.05, -0.05, 0.12);
      // Recessed vestibule glazed screen & tan anodized double doors
      K.curtain(f, c - hw, 0.05, c + hw, 3.55, {
        dep: 1.45, xs: [c - hw, c - 0.95, c + 0.95, c + hw], rows: [2.35],
        mw: 0.07, md: 0.10, mbuf: B.champagne, reveal: B.dbrick, gbuf: B.dineGlass,
      });
      K.blk(B.champagne, f, c - 0.95, 0.05, c + 0.95, 2.32, -1.45, -1.32);
      K.blk(B.champagne, f, c - 0.04, 0.05, c + 0.04, 2.32, -1.32, -1.26);
      K.quad(F.farD, f, 0, 0, f.L, EAVE, 0, 1 / 3.6, 1 / 5.4);
    } else {
      // North & South dining room brick walls with tall mullioned windows + limestone lintels
      const holes = [], items = [];
      if (f.L > 3.5) {
        for (const c of rowsAt(0.8, f.L - 0.8, 3.8)) {
          holes.push([c - 1.18, 0.78, c + 1.18, 4.15]);
          items.push(() => K.win(f, c - 1.18, 0.78, c + 1.18, 4.15, {
            cols: 2, rows: [3.15], dep: 0.22, reveal: B.cream, frame: B.bronzeFrame,
            sill: { buf: B.cream, h: 0.14, o: 0.07 }, lintel: { buf: B.cream, h: 0.28, o: 0.04 }, gbuf: B.dineGlass,
          }));
        }
      }
      K.wall(B.cream, f, 0, 0, f.L, 0.65, holes, 0.5, 0.5);
      K.wall(B.dbrick, f, 0, 0.65, f.L, EAVE, holes, SB[0], SB[1]);
      K.blk(B.cream, f, 0, EAVE - 0.30, f.L, EAVE, 0, 0.08);
      for (const it of items) it();
      K.quad(F.farD, f, 0, 0, f.L, EAVE, 0, 1 / 3.6, 1 / 5.4);
    }
  }

  // Central Steep West-Facing Red-Brick Front Gable + Carved Indiana Limestone Cross/Cartouche Relief (03-dining-court-west-rotunda-jischke.jpg!)
  {
    const gz0 = -146.2, gz1 = -128.4, gx = -603.2, gxBack = -584.0, gApex = 11.35;
    const gBar = K.bar([[gx, (gz0 + gz1) / 2], [gxBack, (gz0 + gz1) / 2]], gz1 - gz0, EAVE, gApex, {
      roof: 'roof', ends: ['gable', 'none'], wallFn: () => {}, gableBuf: 'dbrick', ov: 0.45, gov: 0.15, su: SB[0], sv: SB[1], rsu: 0.5, rsv: 0.5,
    });
    const gf = gBar.ends[0].f, gc = gf.L / 2;
    gableCoping(gf, 0, gf.L, EAVE, gApex, 0.10);
    // Carved vertical Indiana limestone cartouche / cross-frame relief centered in the brick gable (03)!
    K.blk(B.cream, gf, gc - 0.52, 7.25, gc + 0.52, 9.55, -0.02, 0.14); // central vertical stone tablet
    K.blk(B.cream, gf, gc - 1.35, 7.75, gc + 1.35, 9.05, -0.02, 0.08); // flanking horizontal stone frame arms
    K.blk(B.dbrick, gf, gc - 1.15, 7.92, gc - 0.56, 8.88, 0.08, 0.10); // recessed brick side panels inside cross frame
    K.blk(B.dbrick, gf, gc + 0.56, 7.92, gc + 1.15, 8.88, 0.08, 0.10);
  }

  // Dark charcoal architectural-shingle hipped roof ring + N & S limestone-coped cross gables (04)
  {
    const hull = [[-603.4, -158.0], [DX + 0.4, -158.0], [DX + 0.4, -118.8], [-599.0, -118.8], [-603.4, -124.2], [-603.4, -150.6]];
    const ov = 0.55, outer = K.offsetRing(hull, -ov), inner = K.offsetRing(hull, 6.8), yo = EAVE - ov * ((DTOP - EAVE) / 6.8);
    for (let i = 0; i < hull.length; i++) {
      const j = (i + 1) % hull.length, a = outer[i], b = outer[j], c = inner[j], d = inner[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (const bf of [B.roof, F.roof]) bf.q([a[0], yo, a[1]], [b[0], yo, b[1]], [c[0], DTOP, c[1]], [d[0], DTOP, d[1]], 1, 1, [[0, 0], [L * 0.5, 0], [L * 0.5, 3.8], [0, 3.8]]);
      B.dark.q([hull[i][0], EAVE, hull[i][1]], [hull[j][0], EAVE, hull[j][1]], [b[0], yo, b[1]], [a[0], yo, a[1]], 1, 1);
    }
    K.fillPoly(B.membrane, inner, DTOP, 0.5); K.fillPoly(F.membrane, inner, DTOP, 0.5);
    for (const [z0, z1] of [[-130, -114.9], [-146, -161.8]]) {
      const cb = K.bar([[-575.4, z0], [-575.4, z1]], 16.2, EAVE, DTOP + 0.6, {
        roof: 'roof', ends: ['none', 'gable'], wallFn: () => {}, gableBuf: 'dbrick', ov: 0.45, gov: 0.2, su: SB[0], sv: SB[1], rsu: 0.5, rsv: 0.5,
      });
      if (cb.ends[1]?.f) gableCoping(cb.ends[1].f, 0, cb.ends[1].f.L, EAVE, DTOP + 0.6, 0.08);
    }
  }

  // East Flat-Roofed Kitchen & Recessed Truck Loading Dock Wing (x = -555.8..-527.7, 05-dining-court-se-from-3rd-walk.jpg)
  const EH = 6.2;
  for (const f of K.ringFaces(dE, 0.05)) {
    if (Math.abs(f.a[0] - DX) < 1e-6 && Math.abs(f.b[0] - DX) < 1e-6) {
      K.wall(B.dbrick, f, 0, EAVE, f.L, EH, [], SB[0], SB[1]);
      continue;
    }
    const mid = f.P(f.L / 2, 0);
    const isEastDock = f.n[0] > 0.75 && mid[0] > -530.5 && f.L > 12; // East truck loading dock face (z = -146.7..-126.8, 05)!
    const holes = [], items = [];
    if (isEastDock) {
      // Recessed multi-bay truck loading dock: concrete dock platform + 2 overhead roll-up bay doors + steel dock canopy (05)
      const d0 = 2.2, d1 = f.L - 2.2;
      holes.push([d0, 0.05, d1, 4.4]);
      items.push(() => {
        const dep = 2.4, P = f.P;
        // Dock recess back & side walls + raised 1.05m concrete loading platform
        K.quad(B.dbrick, f, d0, 1.05, d1, 4.4, -dep, SB[0], SB[1]);
        B.dbrick.q(P(d0, 0, 0), P(d0, 0, -dep), P(d0, 4.4, -dep), P(d0, 4.4, 0), 1, 1);
        B.dbrick.q(P(d1, 0, -dep), P(d1, 0, 0), P(d1, 4.4, 0), P(d1, 4.4, -dep), 1, 1);
        B.dark.q(P(d0, 4.4, 0), P(d0, 4.4, -dep), P(d1, 4.4, -dep), P(d1, 4.4, 0), 1, 1);
        K.blk(B.precast, f, d0, 0.02, d1, 1.05, -dep, 0.35); // raised concrete loading dock platform
        // Rubber truck dock bumpers + 2 corrugated roll-up overhead doors + service door
        for (let b = d0 + 1.2; b < d1 - 1.0; b += 2.6) K.blk(B.iron, f, b - 0.15, 0.55, b + 0.15, 1.02, 0.35, 0.48);
        for (const [a, b] of [[d0 + 1.2, d0 + 4.8], [d0 + 6.0, d0 + 9.6]]) {
          if (b < d1 - 0.5) K.blk(B.coping, f, a, 1.05, b, 3.95, -dep - 0.05, -dep + 0.08);
        }
        K.blk(B.iron, f, d0 - 0.3, 4.35, d1 + 0.3, 4.55, -dep, 1.25); // dock weather canopy
      });
    } else if (f.L > 5) {
      for (const c of rowsAt(1.2, f.L - 1.2, 6.2)) {
        holes.push([c - 0.85, 1.2, c + 0.85, 3.5]);
        items.push(() => K.win(f, c - 0.85, 1.2, c + 0.85, 3.5, { cols: 2, rows: [2.7], frame: B.bronzeFrame, reveal: B.cream }));
      }
    }
    K.wall(B.cream, f, 0, 0, f.L, 0.55, holes, 0.5, 0.5);
    K.wall(B.dbrick, f, 0, 0.55, f.L, EH, holes, SB[0], SB[1]);
    // Signature double horizontal buff precast fascia bands near parapet (05-dining-court-se-from-3rd-walk.jpg!)
    K.blk(B.cream, f, 0, EH - 1.15, f.L, EH - 0.90, 0, 0.07);
    K.blk(B.cream, f, -0.04, EH - 0.55, f.L + 0.04, EH - 0.22, 0, 0.09);
    K.blk(B.coping, f, -0.05, EH - 0.12, f.L + 0.05, EH + 0.02, 0, 0.11);
    for (const it of items) it();
    K.quad(F.farD, f, 0, 0, f.L, EH, 0, 1 / 4, 1 / 5.4);
  }
  K.flatRoof(dE, EH - 0.55, { ph: 0.55, t: 0.25 });
  // East brick dumpster/loading screen wall (05)
  {
    const sw = K.face([-525.5, -121.9], [-519.5, -121.9], [0, 1]);
    K.wall(B.dbrick, sw, 0, 0, sw.L, 2.4, [], SB[0], SB[1]);
    K.blk(B.cream, sw, -0.05, 2.4, sw.L + 0.05, 2.55, -0.35, 0.06);
  }

  // ---------- Site: Circular WDCT Brick-Paver Plaza + Seat Wall, Jischke Cycle Track, North Court Chain Bollards ----------
  const C = [-563, -240];
  markPlaza(zone, 'wiley-wdct-plaza', [[-626, -162], [-600, -162], [-600, -114], [-626, -114]]);
  markPlaza(zone, 'wiley-north-walks', [[-595.5, -295], [-580.5, -295], [-580.5, -256], [-595.5, -256]]);
  markPlaza(zone, 'wiley-ne-walk', [[-545.5, -270], [-531.5, -270], [-531.5, -256], [-545.5, -256]]);
  const clearPolys = [
    [[-627, -164], [-598, -164], [-598, -113], [-627, -113]],
    [[-620, -250], [-605, -250], [-605, -230], [-620, -230]],
    [[-596, -294], [-580, -294], [-580, -256], [-596, -256]],
  ];

  K.paths(data, C, 130);

  // 1) Wiley Dining Court Circular Brick-Paver Forecourt Plaza + Curved Red-Brick Seat Wall (03, 04)!
  {
    const pcx = -612.2, pcz = -137.4, PR = 8.4, NP = 24;
    const circ = Array.from({ length: NP }, (_, i) => {
      const a = (i / NP) * Math.PI * 2;
      return [pcx + Math.cos(a) * PR, pcz + Math.sin(a) * PR];
    });
    // Concrete sidewalk apron along Jischke Dr + circular brick-paver plaza + vestibule walks
    K.fillPoly(B.conc, [[-624.5, -162], [-618.2, -162], [-618.2, -114], [-624.5, -114]], 0.048, 0.32);
    K.fillPoly(B.pavers, circ, 0.056, 0.65);
    K.fillPoly(B.pavers, [[-608.5, -154.5], [-602.5, -154.5], [-602.5, -148.5], [-608.5, -148.5]], 0.056, 0.65); // N vestibule apron
    K.fillPoly(B.pavers, [[-608.5, -126.8], [-602.5, -126.8], [-602.5, -120.8], [-608.5, -120.8]], 0.056, 0.65); // S vestibule apron
    K.fillPoly(B.conc, [[-619.5, -156], [-608.0, -153], [-608.0, -149], [-619.5, -148]], 0.054, 0.35);
    K.fillPoly(B.conc, [[-619.5, -127], [-608.0, -126], [-608.0, -122], [-619.5, -119]], 0.054, 0.35);

    // Curved red-brick knee/seat wall with overhanging smooth Indiana limestone cap on the West arc (03 foreground!)
    const segs = 10, aStart = Math.PI * 0.72, aEnd = Math.PI * 1.28, wr = PR + 0.45;
    for (let i = 0; i < segs; i++) {
      const a0 = aStart + ((aEnd - aStart) * i) / segs, a1 = aStart + ((aEnd - aStart) * (i + 1)) / segs;
      const p0 = [pcx + Math.cos(a0) * wr, pcz + Math.sin(a0) * wr], p1 = [pcx + Math.cos(a1) * wr, pcz + Math.sin(a1) * wr];
      const fw = K.face(p0, p1, [Math.cos((a0 + a1) / 2), Math.sin((a0 + a1) / 2)]);
      K.blk(B.dbrick, fw, 0, 0.04, fw.L + 0.04, 0.48, -0.22, 0.22, SB[0], SB[1]);
      K.blk(B.baseGrey, fw, -0.04, 0.48, fw.L + 0.08, 0.58, -0.28, 0.28, 0.5, 0.5);
    }

    // Clipped yew hedge directly in front of the 5-bay bowed dining colonnade (03)
    const hedgePts = [];
    for (let z = -145.0; z <= -129.8; z += 1.05) {
      const bow = Math.cos(((z + 137.4) / 9.5) * 1.1) * 1.4;
      hedgePts.push([-605.6 - bow, z]);
    }
    K.shrubs(hedgePts, 0.62, 0.78);

    // Jischke Dr two-way asphalt cycle track + dashed white stripe + WDCT bike racks (04)
    K.ribbon(B.asph, [[-623.2, -305], [-623.2, -110]], 3.0, 0.052, 0.35);
    for (let z = -302; z < -112; z += 3.6) {
      K.fillPoly(B.yel, [[-623.26, z], [-623.14, z], [-623.14, z + 1.8], [-623.26, z + 1.8]], 0.058, 1);
    }
    for (let z = -121.5; z <= -114.5; z += 1.0) K.rack(-617.2, z, 0);
  }

  // East loading dock concrete service apron (05)
  K.fillPoly(B.conc, [[-528.0, -149], [-515.5, -149], [-515.5, -124], [-528.0, -124]], 0.048, 0.3);

  // West Jischke 4-storey stair bay concrete walk to Jischke sidewalk (06)
  K.fillPoly(B.conc, [[-621.5, -242.2], [-607.0, -242.2], [-607.0, -237.8], [-621.5, -237.8]], 0.054, 0.35);

  // 2) Wiley Hall North-Court Entrance Plazas, Clean Concrete Walk & Cast-Iron Chain Bollards (02-wiley-hall-housing-hero-2025.jpg)!
  K.fillPoly(B.conc, [[-593.6, -266.5], [-581.8, -266.5], [-581.8, -259.8], [-593.6, -259.8]], 0.055, 0.32);
  K.fillPoly(B.conc, [[-544.3, -266.5], [-532.5, -266.5], [-532.5, -259.8], [-544.3, -259.8]], 0.055, 0.32);
  K.fillPoly(B.conc, [[-544.3, -218.9], [-532.6, -218.9], [-532.6, -212.0], [-544.3, -212.0]], 0.055, 0.32);
  K.fillPoly(B.conc, [[-589.5, -293.0], [-585.9, -293.0], [-585.9, -266.4], [-589.5, -266.4]], 0.055, 0.32);

  // Cast-iron posts with draped black chains flanking the NW North-Court walk (02)!
  for (const x of [-589.8, -585.6]) {
    const zs = [-288, -283, -278, -273, -268];
    for (let i = 0; i < zs.length; i++) {
      K.cyl(B.iron, x, zs[i], 0.055, 0.05, 0.88, 8);
      K.cyl(B.iron, x, zs[i], 0.075, 0.88, 0.96, 8, 0.03);
      if (i + 1 < zs.length) {
        // Catenary sagged black chain in 3 segments
        const zA = zs[i], zB = zs[i + 1];
        for (let k = 0; k < 3; k++) {
          const t0 = k / 3, t1 = (k + 1) / 3;
          const za = zA + (zB - zA) * t0, zb = zA + (zB - zA) * t1;
          const ya = 0.80 - Math.sin(t0 * Math.PI) * 0.22, yb = 0.80 - Math.sin(t1 * Math.PI) * 0.22;
          K.box(B.iron, x - 0.015, Math.min(ya, yb) - 0.015, zb, x + 0.015, Math.max(ya, yb) + 0.015, za);
        }
      }
    }
  }

  K.shrubs([[-592.6, -262.5], [-591.4, -263.4], [-582.8, -262.5], [-583.9, -263.4], [-543.2, -262.5], [-533.6, -262.5]], 0.65, 0.82);
  for (const [x, z] of [[-594.8, -267], [-580.6, -267], [-617.5, -148], [-617.5, -126]]) K.lamp(x, z);

  // Trees: keep NW lobby sightline & WDCT West colonnade clear so both showcase views read cleanly!
  const spruce = new Set(['-586,-192', '-583,-185', '-574,-201', '-574,-211', '-546,-176', '-541,-193']);
  const trees = data.trees
    .filter(([x, z]) => (
      Math.hypot(x - C[0], z - C[1]) < 125 &&
      !K.inPoly(x, z, HALL) &&
      !K.inPoly(x, z, DINE) &&
      !(x > -595 && x < -580 && z < -256 && z > -296) && // keep NW lobby sightline open
      !(x > -628 && x < -600 && z > -160 && z < -116)    // keep WDCT West gable & colonnade sightline open
    ))
    .map(([x, z]) => (spruce.has(`${Math.round(x)},${Math.round(z)}`) ? [x, z, 'spruce', 0.85] : [x, z, undefined, 0.8]));
  trees.push(
    [-576.5, -272, 'spruce', 0.92], [-598.5, -272, 'spruce', 0.92],
    [-548.5, -270, 'spruce', 0.95], [-528.0, -272, 'spruce', 0.90],
  );
  const SPRUCE = ['#3d684c', '#487658'];
  const species = { spruce: { pal: { autumn: SPRUCE, summer: SPRUCE, spring: SPRUCE, winter: SPRUCE } } };

  const view = { x: -587.7, z: -286.0, yaw: 3.14 };
  return K.finish({
    solids: [HALL, DINE],
    replaces: ['way/184280688'],
    clear: clearPolys,
    view,
    centre: C,
    trees,
    species,
    stats: {},
  });
}
