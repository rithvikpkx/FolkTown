// France A. Córdova Recreational Sports Center (CoRec, OSM way/128488703 + Boilermaker Aquatic Center way/128488697 + West Entry way/936947563).
// v2 360° street-level upgrade:
//  - Uninterrupted 14-column x 4-tier silver-mullioned East glass atrium (zero bogus exterior center wall!), clear architectural glazing
//    revealing white cylindrical columns, fitness mezzanines, warm LED strips, and sculpted tan indoor rock-climbing tower.
//  - Brushed silver-grey aluminum entrance canopy & ground fascia (fixing v1's royal-blue error) with dark charcoal 3D lettering
//    "FRANCE A. CÓRDOVA RECREATIONAL SPORTS CENTER", protruding 4-lite glass airlock vestibule (double doors on north return), and intake louvers.
//  - Exact 6-bay cream-precast pier SE glazed wing (4 glass columns/bay + royal-blue interior slab spandrel) + 1957 SE red-brick gym wall.
//  - South 3rd Street cantilevered cream-precast picture-frame box hovering over a deeply recessed ground-floor window ribbon + mid-height sunshade.
//  - North Stadium Ave pilastered 1957 brick wall + West Boilermaker Aquatic Center high-bay brick/precast/clerestory volume & west concourse entry.
import { CanvasTexture, SRGBColorSpace } from 'three';
import { std } from './lib/common.js';
import { clearArchGlassMaterial, cv, ctex, kit, markPlaza, parallaxGlassMaterial, pbr, simplify } from './lib/g5-farwest-kit.js';
import data from './data/cordova.json';

const SB = [1 / 1.9, 1 / 0.95];

function mkRing() {
  const r = data.osm['way/128488703'].ring.map(([x, z]) => [+x.toFixed(2), +z.toFixed(2)]);
  const i0 = r.findIndex(([x, z]) => Math.abs(x + 666.6) < 0.15 && Math.abs(z + 128.5) < 0.15);
  const i1 = r.findIndex(([x, z]) => Math.abs(x + 665.6) < 0.15 && Math.abs(z + 164.1) < 0.15);
  r.splice(i0, i1 - i0 + 1, [-666.6, -128.5], [-655.3, -128.5], [-665.6, -164.1]);
  return simplify(r, 0.45);
}
const RING = mkRing();
const AQ_RING = simplify(data.osm['way/128488697'].ring.map(([x, z]) => [+x.toFixed(2), +z.toFixed(2)]), 0.45);
const WEST_CONCOURSE = simplify(data.osm['way/936947563'].ring.map(([x, z]) => [+x.toFixed(2), +z.toFixed(2)]), 0.3);

const BOX_SE = [-655.3, -128.5], BOX_N = [-665.6, -164.1], BOX_SW = [-666.6, -128.5];
const CUTS = [-167, -128];
const BANDS = [{ k: 'N', z0: -260, z1: -167, h: 12.8 }, { k: 'M', z0: -167, z1: -128, h: 16.0 }, { k: 'S', z0: -128, z1: 10, h: 11.2 }];
const GLASS_TOP = 15.4, ROOF_TOP = 17.4, SOFFIT_OUT = 16.85, GF = 4.25;

function clipZ(r, z0, z1) {
  const clip = (pts, inside, z) => {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], ia = inside(a), ib = inside(b);
      if (ia) out.push(a);
      if (ia !== ib) { const t = (z - a[1]) / (b[1] - a[1]); out.push([a[0] + (b[0] - a[0]) * t, z]); }
    }
    return out;
  };
  const o = clip(clip(r, (p) => p[1] >= z0, z0), (p) => p[1] <= z1, z1);
  return o.filter((p, i) => { const q = o[(i + 1) % o.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.05; });
}

// Brushed silver-grey aluminum fascia with dark charcoal/navy 3D block lettering (04-east-entrance-close-jischke.jpg)
function signTex() {
  const c = cv(2048, 128), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, '#cfd4d9'); gr.addColorStop(0.55, '#bec3c8'); gr.addColorStop(1, '#a9afb5');
  g.fillStyle = gr; g.fillRect(0, 0, 2048, 128);
  for (let y = 0; y < 128; y += 3) { g.fillStyle = y % 6 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)'; g.fillRect(0, y, 2048, 1); }
  g.fillStyle = '#8b9198'; g.fillRect(0, 0, 2048, 4); g.fillRect(0, 122, 2048, 6);
  g.font = '700 58px "Helvetica Neue", Helvetica, Arial, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // Subtle drop shadow + dark charcoal 3D letters
  g.fillStyle = 'rgba(0,0,0,0.28)';
  g.fillText('FRANCE A. CÓRDOVA RECREATIONAL SPORTS CENTER', 1026, 68);
  g.fillStyle = '#222830';
  g.fillText('FRANCE A. CÓRDOVA RECREATIONAL SPORTS CENTER', 1024, 65);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}

function rockTex() {
  const c = cv(256, 512), g = c.getContext('2d');
  let s = 7; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  g.fillStyle = '#c4ae8c'; g.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 240; i++) {
    const l = 135 + R() * 85 | 0;
    g.fillStyle = `rgba(${l},${l * 0.9 | 0},${l * 0.74 | 0},0.42)`;
    g.beginPath(); g.moveTo(R() * 256, R() * 512);
    for (let k = 0; k < 4; k++) g.lineTo(R() * 256, R() * 512);
    g.closePath(); g.fill();
  }
  for (let i = 0; i < 120; i++) {
    g.fillStyle = ['#d23a2a', '#2a7ad2', '#e8c227', '#36a852', '#e06fb0', '#f47b20'][i % 6];
    g.beginPath(); g.arc(R() * 256, R() * 512, 2.2 + R() * 3, 0, 6.3); g.fill();
  }
  return ctex(c);
}

export async function build(G, zone) {
  const K = kit('cordova', {
    brick: pbr('bricks085', { color: 0xdda896, ns: 0.92 }),
    blue: std({ color: 0x2c5c94, roughness: 0.42, metalness: 0.25 }), // interior spandrel accent ONLY (6-bay wing)
    canopyAlu: std({ color: 0xbec3c8, roughness: 0.34, metalness: 0.62 }), // brushed silver-grey canopy & ground fascia
    sign: std({ map: signTex(), roughness: 0.38, metalness: 0.45 }),
    rock: std({ map: rockTex(), roughness: 0.88 }),
    clear: clearArchGlassMaterial({ name: 'cordova_atrium_clear', tint: 0xcbe0de, minAlpha: 0.12, maxAlpha: 0.78 }),
    wingGlass: parallaxGlassMaterial({ name: 'cordova_wing_glass', color: 0x89a4b6, room: [3.4, 4.4, 6.2], lit: 0.72, blinds: 0.18, fresnel: 1.24, seed: 53, params: { side: 2 } }),
    louvre: std({ color: 0xaab0b6, roughness: 0.44, metalness: 0.58 }),
    beige: std({ color: 0xd6ccb6, roughness: 0.92 }),
    soffit: std({ color: 0xebe6d8, roughness: 0.75 }), // warm cream sloped wedge soffit (01, 04)
    fbrick: std({ color: 0x9a5444, roughness: 0.9 }),
    fglaz: std({ color: 0x5f7a92, roughness: 0.25, metalness: 0.5 }),
    lit: std({ color: 0xf4f0e6, emissive: 0xa89d84, emissiveIntensity: 0.75, roughness: 0.88 }),
    ledStrip: std({ color: 0xffffff, emissive: 0xfff5dc, emissiveIntensity: 1.1, roughness: 0.3 }),
    glassRail: std({ color: 0xc5d8e2, roughness: 0.2, metalness: 0.15 }),
  }, { glassOpts: { color: 0x87a0b2, room: [3.6, 4.2, 6.0], lit: 0.65, blinds: 0.25, fresnel: 1.2, seed: 37 } });
  const { B, F } = K;
  const near = (p, q, t = 0.35) => Math.hypot(p[0] - q[0], p[1] - q[1]) < t;
  const isEdge = (f, a, b) => (near(f.a, a) && near(f.b, b)) || (near(f.a, b) && near(f.b, a));

  // ---------- Façade Styles ----------
  // Historic 1957 red-brick gym wall: limestone base, rhythmic brick pilasters (on North & SE), limestone coping, tall vertical window/glass-block slots
  const brickWall = (f, h, { slots = false, pilasters = false, doors = false } = {}) => {
    const holes = [], wins = [];
    if (slots && f.L > 10) {
      const pitch = 7.6, n = Math.floor((f.L - 3.5) / pitch) + 1, st = f.L / 2 - ((n - 1) * pitch) / 2;
      for (let i = 0; i < n; i++) {
        const c = st + i * pitch;
        holes.push([c - 0.58, 1.8, c + 0.58, h - 2.0]);
        wins.push(c);
      }
    }
    if (doors && f.L > 22) {
      holes.push([f.L * 0.5 - 1.2, 0.05, f.L * 0.5 + 1.2, 2.55]);
    }
    K.wall(B.stone, f, 0, 0, f.L, 0.75, holes, 0.5, 0.5);
    K.wall(B.brick, f, 0, 0.75, f.L, h, holes, SB[0], SB[1]);
    K.blk(B.stone, f, 0, 0.70, f.L, 0.85, 0, 0.06);
    K.blk(B.stone, f, 0, h - 1.15, f.L, h - 0.78, 0, 0.08);
    if (pilasters && f.L > 12) {
      const pitch = 7.6, n = Math.floor((f.L - 2) / pitch);
      for (let i = 0; i <= n; i++) {
        const s = (f.L - n * pitch) / 2 + i * pitch;
        K.blk(B.brick, f, s - 0.38, 0.75, s + 0.38, h - 1.15, 0, 0.14, SB[0], SB[1]);
      }
    }
    for (const c of wins) {
      K.win(f, c - 0.58, 1.8, c + 0.58, h - 2.0, {
        cols: 1, rows: [4.8, 7.8].filter((y) => y < h - 2.4), dep: 0.24,
        reveal: B.stone, frame: B.silver, sill: { buf: B.stone, h: 0.14, o: 0.07 }, gbuf: B.wingGlass,
      });
    }
    if (doors && f.L > 22) {
      const dc = f.L * 0.5;
      K.win(f, dc - 1.2, 0.05, dc + 1.2, 2.55, { cols: 2, dep: 0.35, reveal: B.stone, frame: B.silver, sill: null });
      K.blk(B.stone, f, dc - 1.5, 2.55, dc + 1.5, 2.95, 0, 0.35);
    }
    K.quad(F.fbrick, f, 0, 0, f.L, h);
  };

  const whiteWall = (f, h) => {
    K.wall(B.precast, f, 0, 0, f.L, h, [], 0.4, 0.4);
    for (let s = 3; s < f.L - 0.5; s += 3) K.blk(B.coping, f, s - 0.015, 0.2, s + 0.015, h - 0.2, 0, 0.01);
    for (let y = 3.2; y < h - 0.5; y += 3.2) K.blk(B.coping, f, 0.1, y - 0.015, f.L - 0.1, y + 0.015, 0, 0.01);
    K.quad(F.precast, f, 0, 0, f.L, h, 0, 0.4, 0.4);
  };

  // East-Central 2-Storey Precast-Pier Glazed Wing (01, 02, 05): EXACT 6 bays when L ~ 39.5m on Jischke Dr!
  // 7 cream precast piers, 4 glass columns per bay, royal-blue interior spandrel band at Level-2 slab line
  const eastSixBayWing = (f, h, exactBays = null) => {
    const n = exactBays ?? Math.max(1, Math.round(f.L / 6.55));
    const ps = f.L / n, ft = h - 1.15;
    for (let i = 0; i <= n; i++) {
      const s = i * ps;
      K.blk(B.precast, f, Math.max(0, s - 0.42), 0, Math.min(f.L, s + 0.42), ft, -0.22, 0.34, 0.5, 0.5);
    }
    for (let i = 0; i < n; i++) {
      const a = i * ps + 0.42, b = (i + 1) * ps - 0.42;
      if (b - a < 0.8) continue;
      const xs = Array.from({ length: 5 }, (_, k) => a + ((b - a) * k) / 4); // exact 4 glass columns per bay
      K.curtain(f, a, 0.15, b, ft, {
        dep: 0.16, xs, rows: [3.4, 4.65, 5.45, 8.2].filter((y) => y < ft - 0.35),
        spandrel: [2], sbuf: B.blue, mw: 0.06, md: 0.10, mbuf: B.silver, reveal: false, gbuf: B.wingGlass,
      });
    }
    K.blk(B.precast, f, 0, ft, f.L, h, -0.25, 1.55, 0.5, 0.5); // continuous cream precast entablature/fascia
    K.blk(B.precast, f, 0, 0, f.L, 0.16, -0.2, 0.06);
    K.quad(F.fglaz, f, 0, 0, f.L, ft);
    K.quad(F.precast, f, 0, ft, f.L, h, 0, 0.5, 0.5);
  };

  // South 3rd Street Cantilevered Cream-Precast Picture-Frame Facade (06-south-3rd-st-facade.jpg)!
  // Hovering cream-precast frame (y = 2.65..10.8m, proud o = +0.65m) over deeply recessed ground-floor ribbon window (y = 0.2..2.65m, o = -1.25m)
  const southCantileverFacade = (f, h) => {
    const rec = -1.25, out = 0.65, yCant = 2.65, yHead = h - 0.95;
    // Recessed ground-floor dark plinth + continuous low window ribbon + stout concrete piers
    K.quad(B.precast, f, 0, 0, f.L, 0.24, rec, 0.5, 0.5);
    const nGround = Math.max(2, Math.round(f.L / 6.2)), gps = f.L / nGround;
    for (let i = 0; i <= nGround; i++) {
      const s = i * gps;
      K.blk(B.precast, f, Math.max(0, s - 0.34), 0, Math.min(f.L, s + 0.34), yCant, rec - 0.2, -0.35, 0.5, 0.5);
    }
    for (let i = 0; i < nGround; i++) {
      const a = i * gps + 0.34, b = (i + 1) * gps - 0.34;
      if (b - a < 0.7) continue;
      K.curtain(f, a, 0.24, b, yCant, {
        dep: -rec, bay: 1.45, rows: [1.55], mw: 0.055, md: 0.08, mbuf: B.silver, reveal: false, gbuf: B.wingGlass,
      });
    }
    // Soffit under the cantilevered upper box
    B.precast.q(f.P(0, yCant, rec), f.P(f.L, yCant, rec), f.P(f.L, yCant, out), f.P(0, yCant, out), 0.5, 0.5);
    // Bold hovering cream-precast picture frame: left/right thick jamb piers, top beam, and stepped bottom sill beam (06: thicker sill on left 55%)
    const jamb = 0.95, sMid = f.L * 0.54;
    K.blk(B.precast, f, 0, yCant, jamb, h, rec, out, 0.45, 0.45);
    K.blk(B.precast, f, f.L - jamb, yCant, f.L, h, rec, out, 0.45, 0.45);
    K.blk(B.precast, f, 0, yHead, f.L, h, rec, out, 0.45, 0.45); // top precast frame beam
    K.blk(B.precast, f, jamb, yCant, sMid, yCant + 0.72, -0.15, out, 0.45, 0.45); // left cream precast sill band (06)
    K.blk(B.silver, f, sMid, yCant, f.L - jamb, yCant + 0.16, -0.15, out * 0.4); // right flush sill transition (06)
    // Upper curtain wall inside the cream precast frame (silver mullions + projecting horizontal mid-height sunshade bar at y=6.25m)
    const nLites = Math.max(8, Math.round((f.L - 2 * jamb) / 1.65));
    const xsL = Array.from({ length: nLites + 1 }, (_, i) => jamb + ((f.L - 2 * jamb) * i) / nLites);
    const xsLeft = xsL.filter((x) => x <= sMid + 0.05);
    const xsRight = xsL.filter((x) => x >= sMid - 0.05);
    if (xsLeft.length < 2) xsLeft.push(sMid);
    if (xsRight[0] > sMid + 0.05) xsRight.unshift(sMid);
    K.curtain(f, jamb, yCant + 0.72, sMid, yHead, {
      dep: -0.08, xs: xsLeft, rows: [6.25, 8.2], mw: 0.06, md: 0.12, mbuf: B.silver, reveal: false, gbuf: B.wingGlass,
    });
    K.curtain(f, sMid, yCant + 0.16, f.L - jamb, yHead, {
      dep: -0.08, xs: xsRight, rows: [4.6, 6.25, 8.2], mw: 0.06, md: 0.12, mbuf: B.silver, reveal: false, gbuf: B.wingGlass,
    });
    // Projecting horizontal aluminum sunshade bar across mid-height (06-south-3rd-st-facade.jpg!)
    K.blk(B.silver, f, jamb + 0.2, 6.20, f.L - jamb - 0.2, 6.32, 0.08, out + 0.35);
    K.quad(F.fglaz, f, 0, 0, f.L, yHead);
    K.quad(F.precast, f, 0, yHead, f.L, h, 0, 0.5, 0.5);
  };

  // ---------- Main Building Height Bands ----------
  const bandPolys = BANDS.map((b) => ({ ...b, poly: clipZ(RING, b.z0, b.z1) }));
  const hAt = (z) => bandPolys.find((b) => z >= b.z0 && z <= b.z1)?.h ?? 0;
  for (const b of bandPolys) {
    const faces = K.ringFaces(b.poly, 0.05);
    for (const f of faces) {
      const mid = f.P(f.L / 2, 0), cut = CUTS.find((c) => Math.abs(f.a[1] - c) < 1e-6 && Math.abs(f.b[1] - c) < 1e-6);
      if (cut !== undefined) {
        const hn = hAt(cut + f.n[1] * 0.5);
        if (b.h > hn) {
          (b.k === 'N' ? K.wall(B.brick, f, 0, hn - 0.2, f.L, b.h, [], SB[0], SB[1]) : K.wall(B.precast, f, 0, hn - 0.2, f.L, b.h, [], 0.4, 0.4));
          K.quad(b.k === 'N' ? F.fbrick : F.precast, f, 0, hn, f.L, b.h, 0, 0.4, 0.4);
        }
        continue;
      }
      if (isEdge(f, BOX_SE, BOX_N) || isEdge(f, BOX_SW, BOX_SE)) continue; // East 3-storey glass atrium handled below
      const east = f.n[0] > 0.6, south = f.n[1] > 0.6, north = f.n[1] < -0.6;
      if (b.k === 'N') {
        brickWall(f, b.h, { slots: east || north, pilasters: north, doors: north });
      } else if (b.k === 'M') {
        whiteWall(f, b.h);
      } else if (east && mid[2] < -88 && f.L > 30) {
        // Exact 6-bay cream-precast pier glazed wing on Jischke Dr (z = -128.5..-89, 02 & 05)
        eastSixBayWing(f, b.h, 6);
      } else if (south && mid[2] > -35 && f.L > 25) {
        // South 3rd Street cantilevered cream-precast picture-frame facade (06)
        southCantileverFacade(f, b.h);
      } else if ((south && mid[0] > -725 && mid[2] > -45) || (east && mid[0] > -686 && mid[2] > -46)) {
        eastSixBayWing(f, b.h);
      } else {
        // SE 1957 red-brick gymnasium wall (z = -85..-46, 05) & SW brick returns
        brickWall(f, b.h, { slots: east && f.L > 20, pilasters: east && f.L > 20 });
      }
    }
    K.flatRoof(b.poly, b.h - 0.85, { ph: 0.85, t: 0.3 });
  }

  // Raised central gymnasium monitor
  {
    const r = [[-718, -127.6], [-690, -127.6], [-690, -72], [-718, -72]];
    for (const f of K.ringFaces(r)) {
      K.wall(B.precast, f, 0, 10.9, f.L, 14.5, [], 0.4, 0.4);
      for (let s = 3; s < f.L - 0.5; s += 3) K.blk(B.coping, f, s - 0.015, 11.0, s + 0.015, 14.3, 0, 0.01);
      K.quad(F.precast, f, 0, 10.9, f.L, 14.5, 0, 0.4, 0.4);
    }
    K.flatRoof(r, 13.9, { ph: 0.6, t: 0.25, roof: 'beige' });
  }

  // ---------- West Boilermaker Aquatic Center (way/128488697, 08) & West Concourse Entry (way/936947563) ----------
  {
    const AQ_H = 14.4;
    for (const f of K.ringFaces(AQ_RING, 0.05)) {
      const mid = f.P(f.L / 2, 0);
      // Skip shared party wall with main CoRec (x > -755 and facing +x)
      if (f.n[0] > 0.7 && mid[0] > -755) continue;
      const westOrSouth = f.n[0] < -0.6 || f.n[1] > 0.6 || f.n[1] < -0.6;
      const holes = [];
      if (westOrSouth && f.L > 10) holes.push([1.8, 10.1, f.L - 1.8, 12.9]); // high natatorium clerestory daylighting band (08)
      K.wall(B.precast, f, 0, 0, f.L, 0.7, [], 0.5, 0.5);
      K.wall(B.brick, f, 0, 0.7, f.L, 9.8, [], SB[0], SB[1]);
      K.wall(B.precast, f, 0, 9.8, f.L, AQ_H, holes, 0.45, 0.45);
      K.blk(B.precast, f, 0, 9.65, f.L, 9.9, 0, 0.08);
      if (holes.length) {
        K.curtain(f, 1.8, 10.1, f.L - 1.8, 12.9, {
          dep: 0.22, bay: 1.8, rows: [11.5], mw: 0.07, md: 0.10, mbuf: B.silver, reveal: B.precast, gbuf: B.wingGlass,
        });
      }
      K.quad(F.fbrick, f, 0, 0, f.L, 9.8);
      K.quad(F.precast, f, 0, 9.8, f.L, AQ_H, 0, 0.45, 0.45);
    }
    K.flatRoof(AQ_RING, AQ_H - 0.75, { ph: 0.75, t: 0.3 });

    // 1-storey glazed West Concourse Connector (way/936947563)
    const WC_H = 4.5;
    for (const f of K.ringFaces(WEST_CONCOURSE, 0.05)) {
      if (f.L < 2.2) { K.wall(B.precast, f, 0, 0, f.L, WC_H, [], 0.5, 0.5); continue; }
      K.wall(B.precast, f, 0, 3.65, f.L, WC_H, [], 0.5, 0.5);
      K.curtain(f, 0.2, 0.08, f.L - 0.2, 3.65, {
        dep: 0.14, bay: 1.5, rows: [2.4], mw: 0.06, md: 0.09, mbuf: B.silver, reveal: B.precast, gbuf: B.wingGlass,
      });
      if (f.n[1] < -0.5 && f.L > 5) {
        const dc = f.L * 0.5;
        K.blk(B.silver, f, dc - 1.0, 0.08, dc + 1.0, 2.38, -0.14, 0.04);
      }
      K.quad(F.fglaz, f, 0, 0, f.L, WC_H);
    }
    K.flatRoof(WEST_CONCOURSE, WC_H - 0.45, { ph: 0.45, t: 0.2 });
  }

  // ---------- Central 3-Storey Angled East Glass Entrance Box (01, 02, 03, 04) ----------
  const fE = K.face(BOX_SE, BOX_N, [0.96, -0.28]); // s=0 at SE corner -> north
  const fS = K.face(BOX_SW, BOX_SE, [0, 1]);       // s=0 at SW -> east (s=LS at SE corner)
  const LE = fE.L, LS = fS.L, PIER = 2.25, REC = 2.2;
  const isect = (p, d, q, e) => {
    const den = d[0] * e[1] - d[1] * e[0];
    const t = ((q[0] - p[0]) * e[1] - (q[1] - p[1]) * e[0]) / den;
    return [p[0] + d[0] * t, p[1] + d[1] * t];
  };
  const Q = isect([fE.P(0, 0, -REC)[0], fE.P(0, 0, -REC)[2]], fE.e, [fS.P(0, 0, -REC)[0], fS.P(0, 0, -REC)[2]], fS.e);
  const sEq = fE.at(...Q), sSq = fS.at(...Q);

  // EXACT UNINTERRUPTED 14-column x 4-tier silver-mullioned upper glass curtain wall (04-east-entrance-close-jischke.jpg)!
  // Zero exterior concrete divider walls!
  const spanE = LE - PIER;
  const xsE14 = Array.from({ length: 15 }, (_, i) => (i * spanE) / 14);
  const xsS5 = Array.from({ length: 6 }, (_, i) => (i * LS) / 5);
  const tierRows = [7.04, 9.83, 12.62]; // 4 equal glass tiers from GF (4.25m) to GLASS_TOP (15.4m)
  const ugo = {
    dep: 0, mw: 0.065, md: 0.14, mbuf: B.silver, reveal: false,
    rows: tierRows, gbuf: B.clear,
  };
  K.curtain(fE, 0, GF, spanE, GLASS_TOP, { ...ugo, xs: xsE14 });
  K.curtain(fS, 0, GF, LS, GLASS_TOP, { ...ugo, xs: xsS5 });

  // Continuous brushed silver-grey fascia / soffit band at y = 3.80..4.25m (NO royal blue on the atrium!)
  K.blk(B.canopyAlu, fE, 0, GF - 0.42, spanE, GF, -REC, 0.08);
  K.blk(B.canopyAlu, fS, 0, GF - 0.42, LS, GF, -REC, 0.08);

  // Interior behind the uninterrupted 14x4 clear glass box:
  //  - Warm illuminated back walls & ceiling LED light strips
  //  - 2nd & 3rd floor fitness mezzanine slabs + glass guardrails (set back 1.45m behind the glass!)
  //  - White cylindrical structural columns (o = -1.35m, 04)
  //  - Sculpted tan indoor rock-climbing tower on the south end (s = 2.0..10.2m, o = -4.2m, NO wall touching exterior glass!)
  {
    const dBack = 9.8;
    for (const f of [fE, fS]) {
      const L1 = f === fE ? spanE : LS;
      K.quad(B.lit, f, 0, 0.06, L1, GLASS_TOP, -dBack);
      // Mezzanine floor slabs at y = 7.04 and y = 10.85 (recessed behind the climbing well on south bays)
      const mStart = f === fE ? 10.6 : 0;
      if (L1 > mStart + 1) {
        for (const ym of [7.04, 10.85]) {
          K.blk(B.white, f, mStart, ym - 0.28, L1, ym + 0.04, -dBack, -1.45);
          K.blk(B.glassRail, f, mStart, ym + 0.04, L1, ym + 1.02, -1.52, -1.46);
        }
      }
      // Glowing ceiling LED troffer strips seen through upper glass (01, 03, 04)
      for (let s = 1.6; s < L1 - 1.2; s += 2.8) {
        K.blk(B.ledStrip, f, s, GLASS_TOP - 0.22, s + 1.5, GLASS_TOP - 0.12, -dBack + 1, -1.2);
      }
    }
    // White cylindrical structural columns standing behind the glass (04)
    for (const [f, s] of [[fE, 2.5], [fE, 9.95], [fE, 17.4], [fE, 24.85], [fE, 32.3], [fS, 3.8], [fS, 8.8]]) {
      const cp = f.P(s, 0, -1.35);
      K.cyl(B.white, cp[0], cp[2], 0.26, 0.05, GLASS_TOP - 0.08, 12);
    }
    // Faceted 3D tan indoor rock-climbing tower in south atrium well (s = 2.0..10.2m, rising 0..14.8m at o = -4.2..-3.0m)
    const r0 = 2.0, r1 = 10.2, rTop = 14.8;
    K.blk(B.rock, fE, r0, 0.06, r0 + 2.8, rTop, -4.4, -3.2, 0.22, 0.12);
    K.blk(B.rock, fE, r0 + 2.8, 0.06, r0 + 5.6, rTop - 0.4, -4.4, -2.9, 0.22, 0.12); // overhanging bouldering/lead prow
    K.blk(B.rock, fE, r0 + 5.6, 0.06, r1, rTop - 0.9, -4.4, -3.35, 0.22, 0.12);
  }

  // Ground Floor under the Atrium:
  //  - Protruding 4-lite silver-mullioned glass airlock vestibule box (s = 1.6..11.4m, o = -REC..+1.35m)
  //    with TWO pairs of clear anodized double entrance doors on its North return (s = 11.4m, facing covered plaza, 04!)
  //  - Recessed glazed concourse storefront (s = 11.4..24.6m) + secondary double doors
  //  - Silver architectural intake louvers in northern ground bays (cols 10-12: s = 24.6..32.2m, 04!)
  const shift = (f, o) => { const a = f.P(0, 0, o), b = f.P(f.L, 0, o); return K.face([a[0], a[2]], [b[0], b[2]], f.n); };
  const fEr = shift(fE, -REC), fSr = shift(fS, -REC);
  {
    const vS0 = 1.6, vS1 = 11.4, vOut = 1.35, vH = 3.58;
    const fVestF = shift(fE, vOut);
    // Front 4-lite glass face of protruding vestibule (behind precast benches, 04)
    const xsV = Array.from({ length: 5 }, (_, i) => vS0 + ((vS1 - vS0) * i) / 4);
    K.curtain(fVestF, vS0, 0.05, vS1, vH, {
      dep: 0, xs: xsV, rows: [2.38], mw: 0.065, md: 0.09, mbuf: B.silver, reveal: false, gbuf: B.clear,
    });
    // North return wall of vestibule box (at s = vS1, facing +e north onto covered entry plaza) with twin double entrance doors!
    const vnA = fE.P(vS1, 0, -REC), vnB = fE.P(vS1, 0, vOut);
    const fVestN = K.face([vnA[0], vnA[2]], [vnB[0], vnB[2]], fE.e);
    K.curtain(fVestN, 0, 0.05, fVestN.L, vH, {
      dep: 0, xs: [0, 1.75, fVestN.L], rows: [2.32], mw: 0.065, md: 0.09, mbuf: B.silver, reveal: false, gbuf: B.clear,
    });
    for (const d0 of [0.12, 1.82]) {
      if (d0 + 1.55 <= fVestN.L + 0.05) {
        const dw = Math.min(1.6, fVestN.L - d0 - 0.06), dm = d0 + dw / 2;
        K.blk(B.silver, fVestN, d0, 0.05, d0 + dw, 2.30, -0.04, 0.08);
        K.blk(B.silver, fVestN, dm - 0.04, 0.05, dm + 0.04, 2.30, 0.06, 0.11);
      }
    }
    // South return of vestibule box
    const vsA = fE.P(vS0, 0, vOut), vsB = fE.P(vS0, 0, -REC);
    const fVestS = K.face([vsA[0], vsA[2]], [vsB[0], vsB[2]], [-fE.e[0], -fE.e[1]]);
    K.curtain(fVestS, 0, 0.05, fVestS.L, vH, {
      dep: 0, bay: 1.7, rows: [2.38], mw: 0.065, md: 0.09, mbuf: B.silver, reveal: false, gbuf: B.clear,
    });

    // Brushed silver-grey aluminum entrance canopy projecting 3.1m east over southern 6 columns & wrapping corner (04)!
    const canOut = 3.05, canS0 = -2.2, canS1 = 15.6;
    K.blk(B.canopyAlu, fE, canS0, 3.58, canS1, 4.22, -REC, canOut);
    // Sign fascia on front face of brushed silver-grey canopy
    {
      const P = fE.P;
      B.sign.q(
        P(canS0 + 0.15, 3.60, canOut + 0.01), P(canS1 - 0.15, 3.60, canOut + 0.01),
        P(canS1 - 0.15, 4.20, canOut + 0.01), P(canS0 + 0.15, 4.20, canOut + 0.01),
        1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]],
      );
    }

    // Recessed ground curtain wall north of vestibule (s = 11.4..24.6m), louver bays (s = 24.6..32.2m), and north glazed bay
    const go = { dep: 0, mw: 0.065, md: 0.09, mbuf: B.silver, reveal: false, rows: [2.45], gbuf: B.wingGlass };
    K.curtain(fEr, vS1, 0.08, 24.6, GF - 0.42, { ...go, bay: 1.85 });
    // Secondary recessed double doors at s = 13.4m
    K.blk(B.silver, fEr, 13.4, 0.05, 15.3, 2.38, -0.02, 0.12);
    // Silver architectural intake louvers in cols 10-12 (04-east-entrance-close-jischke.jpg!)
    K.quad(B.dark, fEr, 24.6, 0.15, 32.1, GF - 0.42, -0.06);
    for (let y = 0.28; y < GF - 0.48; y += 0.18) {
      K.blk(B.louvre, fEr, 24.65, y, 32.05, y + 0.09, -0.04, 0.08);
    }
    for (const sx of [24.65, 27.15, 29.6, 32.05]) K.blk(B.silver, fEr, sx - 0.04, 0.15, sx + 0.04, GF - 0.42, -0.04, 0.11);
    K.curtain(fEr, 32.1, 0.08, spanE, GF - 0.42, { ...go, bay: 1.6 });
    K.curtain(fSr, 0, 0.08, sSq, GF - 0.42, { ...go, bay: 1.65 });
  }

  // Full-height cream precast north anchor pier (01, 04 right edge)
  K.blk(B.precast, fE, spanE, 0, LE + 0.3, SOFFIT_OUT, -REC - 0.5, 0.42, 0.45, 0.45);
  { const P = fS.P; B.precast.q(P(0, 0, -REC), P(0, 0, 0), P(0, GF, 0), P(0, GF, -REC), 0.5, 0.5); }

  // Cantilevered Wedge Roof: cream paneled upward-sloping soffit + silver/cream fascia edge (01, 04)
  {
    const oE = 3.4, oS = 3.4, pE = fE.P(0, 0, oE), pS = fS.P(0, 0, oS), prow = isect([pE[0], pE[2]], fE.e, [pS[0], pS[2]], fS.e);
    const A = [fE.P(LE + 0.3, 0, oE)[0], fE.P(LE + 0.3, 0, oE)[2]], Cc = [fS.P(-1.0, 0, oS)[0], fS.P(-1.0, 0, oS)[2]];
    const gN = [fE.P(LE + 0.3, 0, 0)[0], fE.P(LE + 0.3, 0, 0)[2]], gC = BOX_SE, gW = [fS.P(-1.0, 0, 0)[0], fS.P(-1.0, 0, 0)[2]];
    const D = [fS.P(-1.0, 0, -12)[0], fS.P(-1.0, 0, -12)[2]], E = [fE.P(LE + 0.3, 0, -12)[0], fE.P(LE + 0.3, 0, -12)[2]];
    const poly = [A, prow, Cc, D, E];
    K.fillPoly(B.precast, poly, ROOF_TOP, 0.5); K.fillPoly(F.precast, poly, ROOF_TOP, 0.5);
    const v = (p, y) => [p[0], y, p[1]];
    for (const [g0, g1, o0, o1] of [[gN, gC, A, prow], [gC, gW, prow, Cc]]) {
      B.soffit.q(v(g0, GLASS_TOP), v(g1, GLASS_TOP), v(o1, SOFFIT_OUT), v(o0, SOFFIT_OUT), 1, 1);
      F.soffit.q(v(g0, GLASS_TOP), v(g1, GLASS_TOP), v(o1, SOFFIT_OUT), v(o0, SOFFIT_OUT), 1, 1);
    }
    for (const [a, b, y0] of [[A, prow, SOFFIT_OUT], [prow, Cc, SOFFIT_OUT], [Cc, gW, GLASS_TOP], [gW, D, GLASS_TOP], [D, E, GLASS_TOP], [E, gN, GLASS_TOP], [gN, A, GLASS_TOP]]) {
      K.wallQ(B.precast, a, b, y0, ROOF_TOP, 0.45, 0.45);
      K.wallQ(F.precast, a, b, y0, ROOF_TOP, 0.45, 0.45);
    }
    for (const [g, o] of [[gN, A], [gW, Cc]]) B.soffit.tri(v(g, GLASS_TOP), v(o, SOFFIT_OUT), v(o, ROOF_TOP), [0, 0], [1, 0], [1, 1]);
    for (const [a, b] of [[A, prow], [prow, Cc]]) K.wallQ(B.coping, a, b, ROOF_TOP - 0.08, ROOF_TOP + 0.08);
  }
  K.quad(F.fglaz, fE, 0, 0, LE, GLASS_TOP);
  K.quad(F.fglaz, fS, 0, 0, LS, GLASS_TOP);

  // ---------- Site: Jischke Dr Plaza, Brick-Trimmed Raised Crosswalk, Precast Benches & Foundation Hedges (01, 02, 04) ----------
  const C = [-712, -131];
  const cxRoad = (z) => -644 - (z + 130) / 15;
  const plaza = [
    [-648.5, -88], [cxRoad(-172) - 4.5, -172], [-666.0, -172], [-665.6, -164.1],
    fE.P(LE, 0, -REC - 0.5), fE.P(0, 0, -REC - 0.5), [-655.3, -128.5], [-667.4, -128.5], [-668.4, -88],
  ].map((p) => (p.length === 3 ? [p[0], p[2]] : p));
  markPlaza(zone, 'cordova-jischke-plaza', [[-670, -175], [-637, -175], [-637, -85], [-670, -85]]);
  const clearPoly = [[-672, -176], [-636, -176], [-636, -84], [-672, -84]];

  K.paths(data, C, 130);
  K.fillPoly(B.conc, plaza, 0.055, 0.32);
  // East Jischke sidewalk across the street for clean foreground framing (01, 02, 04)
  K.ribbon(B.conc, [[cxRoad(-175) + 6.4, -175], [cxRoad(-85) + 6.4, -85]], 2.8, 0.052, 0.35);

  // Brick-banded raised pedestrian crosswalk table across Jischke Dr (02, 04)
  {
    const zc = -136.5, cx = cxRoad(zc);
    K.fillPoly(B.pavers, [[cx - 4.7, zc - 2.6], [cx + 4.7, zc - 2.6], [cx + 4.7, zc + 2.6], [cx - 4.7, zc + 2.6]], 0.062, 0.6);
    for (let x = cx - 4.3; x < cx + 4.1; x += 1.2) {
      K.fillPoly(B.mark, [[x, zc - 1.8], [x + 0.62, zc - 1.8], [x + 0.62, zc + 1.8], [x, zc + 1.8]], 0.068, 1);
    }
    // Curb storm-drain iron grate (04 foreground!)
    K.box(B.iron, cx - 4.75, 0.02, -144.2, cx - 4.35, 0.065, -143.0);
  }

  // Low precast concrete seat bench blocks + manicured yew/boxwood foundation beds (04)
  for (const [x, z, hw, hd] of [
    [-651.2, -135.2, 0.42, 1.8], [-653.8, -148.5, 0.42, 1.8], [-655.0, -155.5, 0.42, 1.6],
  ]) {
    K.obox(B.precast, x, z, -0.28, hd, hw, 0.05, 0.50);
  }
  for (const [x0, z0, x1, z1] of [
    [-652.8, -133.0, -649.8, -125.0],
    [-654.2, -162.5, -650.8, -150.5],
    [-662.0, -124.0, -657.8, -104.0],
  ]) {
    K.fillPoly(B.mulch, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], 0.068, 0.5);
    const pts = [];
    for (let z = z0 + 0.7; z < z1 - 0.5; z += 1.0) for (let x = x0 + 0.7; x < x1 - 0.5; x += 1.05) pts.push([x, z]);
    K.shrubs(pts, 0.55, 0.62);
  }

  // Modern black shoebox LED light poles along Jischke Dr (01, 04)
  for (const [x, z] of [[-649.8, -102], [-650.4, -124], [-651.4, -146], [-652.2, -168]]) {
    K.cyl(B.iron, x, z, 0.095, 0, 7.4, 8, 0.068);
    K.box(B.iron, x - 0.22, 7.35, z - 0.36, x + 0.22, 7.56, z + 0.36);
  }

  const trees = data.trees.filter(([x, z]) => (
    Math.hypot(x - C[0], z - C[1]) < 125 &&
    !(x > -668 && x < -636 && z > -172 && z < -86) &&
    !K.inPoly(x, z, RING) &&
    !K.inPoly(x, z, AQ_RING)
  ));

  const view = { x: -632.0, z: -140.0, yaw: 1.72 };
  return K.finish({
    solids: [RING, AQ_RING, WEST_CONCOURSE],
    replaces: ['way/128488703', 'way/128488697', 'way/936947563'],
    clear: [clearPoly],
    view,
    centre: C,
    trees,
    stats: {},
  });
}
