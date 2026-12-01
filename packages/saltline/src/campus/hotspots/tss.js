// Winifred Parker Hall / Third Street Suites (OSM way/327303065; Sasaki 2014), N side of 3rd Street Student Success Corridor.
// v2 360° street-level upgrade:
//  - Correct 5-storey massing (4.0m retail ground + 4 x 3.5m residential upper floors = 18.0m roof, 18.55m parapet).
//  - Every upper punched window has BOTH a projecting buff precast sill AND a flush buff precast flat lintel + silver 1x2 hopper frames.
//  - Signature SE 5.5-storey angled stair/lounge tower in warm pale-buff precast/aluminum (#DFDDD4) with asymmetric 2-bay (1+2 lite)
//    blue-green parallaxGlassMaterial curtain wall, wrapped East glazed bay + silver entry canopy, and green-tinted glass slot.
//  - Authentic red-brick-plinth monument sign: "PURDUE UNIVERSITY / THIRD STREET SUITES / STARBUCKS / 3RD ST. MARKET".
//  - South 3rd St 4-bay retail storefront with cantilevered brushed-silver perforated sunshade canopies + orange/silver bistro patio.
//  - West courtyard projecting silver box canopies, brick corbel dentil accents, and long concrete pads of black U-loop bike racks.
import { CanvasTexture, SRGBColorSpace } from 'three';
import { std } from './lib/common.js';
import { farTex, kit, markPlaza, parallaxGlassMaterial, pbr } from './lib/g5-farwest-kit.js';
import data from './data/tss.json';

const RING = data.osm['way/327303065'].ring.map(([x, z]) => [+x.toFixed(2), +z.toFixed(2)]);
const G1 = 4.0, ST = 3.5, N_UP = 4, ROOF = G1 + ST * N_UP, TOP = ROOF + 0.55; // 18.0m roof, 18.55m coping
const FLs = [G1, G1 + ST, G1 + 2 * ST, G1 + 3 * ST];
const SB = [1 / 1.9, 1 / 0.95];
const TOWER = [[-517.7, -24.5], [-509.3, -22.3]];

// Exact monument sign from 05-se-corner-tower-from-3rd.jpg:
// Gold top band "PURDUE UNIVERSITY", black cabinet "THIRD STREET / SUITES", tenant strips "STARBUCKS" (green badge) & "3RD ST. MARKET"
function signTex() {
  const c = Object.assign(document.createElement('canvas'), { width: 512, height: 320 }), g = c.getContext('2d');
  g.fillStyle = '#181a1d'; g.fillRect(0, 0, 512, 320);
  // Top Old-Gold header bar
  g.fillStyle = '#c8a654'; g.fillRect(0, 0, 512, 42);
  g.fillStyle = '#181a1d'; g.font = 'bold 21px "Helvetica Neue", Arial, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('PURDUE UNIVERSITY', 256, 22);
  // Main building title
  g.fillStyle = '#f4f3ee'; g.font = 'bold 46px Georgia, serif';
  g.fillText('THIRD STREET', 256, 92);
  g.fillText('SUITES', 256, 144);
  // Gold divider rules & tenant slats
  g.fillStyle = '#c8a654'; g.fillRect(24, 174, 464, 4); g.fillRect(24, 240, 464, 3);
  // Starbucks row with green circle emblem
  g.fillStyle = '#00704a'; g.beginPath(); g.arc(124, 207, 18, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(124, 207, 7, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#f4f3ee'; g.font = 'bold 31px "Helvetica Neue", Arial, sans-serif';
  g.fillText('STARBUCKS', 284, 209);
  // 3rd St. Market row
  g.font = 'bold 30px "Helvetica Neue", Arial, sans-serif';
  g.fillText('3RD ST. MARKET', 256, 278);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}

export async function build(G, zone) {
  const K = kit('tss', {
    brick: pbr('bricks085', { color: 0xe4b2a0, ns: 0.92 }),
    farW: std({ map: farTex({ wall: '#7e4336', win: '#384854', frame: '#dedad0', bay: 3.8, storey: ST, ww: 1.08, wh: 2.2, sill: 0.65 }), roughness: 0.9 }),
    sign: std({ map: signTex(), roughness: 0.48 }),
    towerFrame: std({ color: 0xdfddd4, roughness: 0.58, metalness: 0.12 }), // warm pale-buff SE tower surround (#DFDDD4)
    towerGlass: parallaxGlassMaterial({ name: 'tss_tower_glass', color: 0x7ba8a4, room: [4.2, 3.5, 6.2], lit: 0.78, blinds: 0.12, fresnel: 1.28, strength: 1.15, seed: 61, params: { side: 2 } }),
    slotGlass: parallaxGlassMaterial({ name: 'tss_slot_glass', color: 0x70967c, room: [2.4, 3.5, 4.5], lit: 0.65, blinds: 0.1, fresnel: 1.2, seed: 67, params: { side: 2 } }),
    retailGlass: parallaxGlassMaterial({ name: 'tss_retail_glass', color: 0x8ea8b0, room: [5.2, 3.8, 7.5], lit: 0.88, blinds: 0.05, fresnel: 1.15, strength: 1.25, seed: 73, params: { side: 2 } }),
    perfCanopy: std({ color: 0xc4c9ce, roughness: 0.36, metalness: 0.72 }), // brushed-silver perforated sunshades
  }, { glassOpts: { color: 0x849eae, room: [3.6, 3.5, 5.0], lit: 0.60, blinds: 0.68, fresnel: 1.18, seed: 23 } });
  const { B, F } = K;
  const faces = K.ringFaces(RING);

  // Punched residential window spec (02-housing-hero-parker-south.jpg):
  // BOTH projecting buff precast sill AND flush buff precast flat lintel, silver 1x2 hopper frame!
  const win = {
    reveal: B.precast, frame: B.silver, fw: 0.055, fd: 0.05, dep: 0.22,
    sill: { buf: B.precast, h: 0.14, o: 0.08, ext: 0.06 },
    lintel: { buf: B.precast, h: 0.26, o: 0.03, ext: 0.06 },
  };

  const isTower = (f) => (
    Math.hypot(f.a[0] - TOWER[0][0], f.a[1] - TOWER[0][1]) + Math.hypot(f.b[0] - TOWER[1][0], f.b[1] - TOWER[1][1]) < 1.0 ||
    Math.hypot(f.a[0] - TOWER[1][0], f.a[1] - TOWER[1][1]) + Math.hypot(f.b[0] - TOWER[0][0], f.b[1] - TOWER[0][1]) < 1.0
  );
  const towerEastFaces = faces.filter((f) => Math.abs(f.P(f.L / 2, 0)[0] + 509.3) < 0.25 && f.P(f.L / 2, 0)[2] > -27.5);
  const towerEastSet = new Set(towerEastFaces);

  for (const f of faces) {
    const mid = f.P(f.L / 2, 0);
    const isSouthMain = f.n[1] > 0.7 && mid[2] > -25.5 && f.L > 28; // 36.5m South 3rd St retail + 9-col residential bar
    const isWestCourt = f.n[0] < -0.7 && f.L > 10;                  // West residential courtyard wings (02)
    const isEastMall = f.n[0] > 0.7 && mid[0] > -507 && f.L > 12;   // East pedestrian mall bar

    if (isTower(f)) {
      // Signature 5.5-storey SE Angled Glass Stair/Lounge Tower (01, 05-se-corner-tower-from-3rd.jpg):
      // Warm pale-buff surround (#DFDDD4), 2 asymmetrical major bays (narrow left + wide 2-lite right = 3 lites) x 5 floor tiers
      const y1 = TOP + 1.15;
      const pL = 0.48, pR = 0.48, span = f.L - pL - pR;
      const sSplit = pL + span * 0.31, sSub = sSplit + (f.L - pR - sSplit) * 0.5;
      K.blk(B.towerFrame, f, -0.25, 0, pL, y1, -0.45, 0.32);
      K.blk(B.towerFrame, f, f.L - pR, 0, f.L + 0.25, y1, -0.45, 0.32);
      K.blk(B.towerFrame, f, sSplit - 0.18, 0, sSplit + 0.18, y1 - 0.75, -0.25, 0.28); // wide central pale-buff mullion (05)
      K.curtain(f, pL, 0.10, f.L - pR, y1 - 0.75, {
        dep: 0.04, xs: [pL, sSplit, sSub, f.L - pR],
        rows: [2.45, G1, ...FLs.slice(1), ROOF],
        mw: 0.06, md: 0.10, mbuf: B.silver, reveal: false, gbuf: B.towerGlass,
      });
      for (const y of [G1, ...FLs.slice(1), ROOF]) {
        K.blk(B.towerFrame, f, pL, y - 0.16, f.L - pR, y + 0.16, -0.28, 0.22);
      }
      K.blk(B.towerFrame, f, -0.25, y1 - 0.75, f.L + 0.25, y1, -1.2, 0.36);
      K.blk(B.coping, f, -0.28, y1 - 0.08, f.L + 0.28, y1 + 0.04, -0.2, 0.40);
      K.quad(F.towerFrame, f, 0, 0, f.L, y1, 0);
      continue;
    }

    if (towerEastSet.has(f)) {
      // East return of SE tower (01, 05): southern segment wraps 1 glazed pale-buff bay + silver entry canopy & lobby doors;
      // northern segment holds the recessed full-height green-tinted glass slot!
      const y1 = TOP + 1.15;
      if (mid[2] > -24.8) {
        K.blk(B.towerFrame, f, 0, y1 - 0.75, f.L, y1, -0.5, 0.32);
        K.curtain(f, 0.18, 0.08, f.L - 0.18, y1 - 0.75, {
          dep: 0.08, xs: [0.18, f.L / 2, f.L - 0.18], rows: [2.4, G1, ...FLs.slice(1), ROOF],
          mw: 0.06, md: 0.10, mbuf: B.silver, reveal: B.towerFrame, gbuf: B.towerGlass,
        });
        for (const y of [G1, ...FLs.slice(1), ROOF]) K.blk(B.towerFrame, f, 0.15, y - 0.14, f.L - 0.15, y + 0.14, -0.2, 0.18);
        // SE residential main entrance double doors + cantilevered silver canopy (05)
        K.blk(B.silver, f, 0.25, 0.06, f.L - 0.25, 2.35, -0.1, 0.08);
        K.blk(B.perfCanopy, f, -0.1, 3.25, f.L + 0.2, 3.42, -0.1, 1.45);
        K.quad(F.towerFrame, f, 0, 0, f.L, y1, 0);
      } else {
        K.wall(B.brick, f, 0, 0, f.L, TOP, [[0.35, 0.15, f.L - 0.35, ROOF + 0.2]], SB[0], SB[1]);
        K.curtain(f, 0.35, 0.15, f.L - 0.35, ROOF + 0.2, {
          dep: 0.26, xs: [0.35, f.L - 0.35], rows: [G1, ...FLs.slice(1), ROOF],
          mw: 0.06, md: 0.08, mbuf: B.silver, reveal: B.precast, gbuf: B.slotGlass,
        });
        K.quad(F.farW, f, 0, 0, f.L, TOP, 0, 1 / 3.8, 1 / ST);
      }
      continue;
    }

    const items = [], holes = [];
    const W = (s0, s1, y0, y1, o = {}) => {
      holes.push([s0, y0, s1, y1]);
      items.push(() => K.win(f, s0, y0, s1, y1, { ...win, ...o }));
    };

    if (isSouthMain) {
      // Straight-on South 3rd St Facade (03-south-3rd-st-storefront.jpg):
      // Exact 9 single-window columns x 4 upper floors (Levels 2-5) over 4 wide recessed ground retail bays
      const nCols = 9, pitch = (f.L - 3.6) / (nCols - 1), st = 1.8;
      for (let i = 0; i < nCols; i++) {
        const c = st + i * pitch;
        for (let k = 0; k < N_UP; k++) {
          const y0 = FLs[k] + 0.58, y1 = FLs[k] + 2.82;
          W(c - 0.53, c + 0.53, y0, y1, { rows: [y0 + 0.58] });
        }
      }
      // 4 wide recessed ground-floor retail storefront bays (Starbucks & 3rd St. Market) + perforated silver canopies!
      const nRetail = 4, rSpan = (f.L - 2.6) / nRetail;
      for (let b = 0; b < nRetail; b++) {
        const b0 = 1.3 + b * rSpan + 0.55, b1 = 1.3 + (b + 1) * rSpan - 0.55;
        holes.push([b0, 0.06, b1, G1 - 0.42]);
        items.push(() => {
          K.curtain(f, b0, 0.06, b1, G1 - 0.42, {
            dep: 0.55, bay: 1.55, rows: [2.45], mw: 0.06, md: 0.09,
            mbuf: B.silver, reveal: B.precast, gbuf: B.retailGlass,
          });
          // Retail entrance double doors in Bay 2 (b=1) and Bay 4 (b=3) (03)
          if (b === 1 || b === 3) {
            const d0 = b0 + 0.35;
            K.blk(B.silver, f, d0, 0.06, d0 + 1.92, 2.38, -0.55, -0.42);
            K.blk(B.silver, f, d0 + 0.93, 0.06, d0 + 0.99, 2.38, -0.42, -0.38);
          }
          // Thin cantilevered brushed-silver perforated-metal sunshade canopy over each retail bay (03)
          K.blk(B.perfCanopy, f, b0 - 0.25, 3.24, b1 + 0.25, 3.34, 0, 1.55);
          for (const hs of [b0 + 0.6, b1 - 0.6]) {
            const pA = f.P(hs, 3.34, 1.3), pB = f.P(hs, 3.92, 0.05);
            K.cyl(B.steel, (pA[0] + pB[0]) / 2, (pA[2] + pB[2]) / 2, 0.02, 3.34, 3.92, 4);
          }
        });
      }
    } else if (f.L > 3.2) {
      const pitch = f.L > 24 ? 3.65 : 3.5, n = Math.max(1, Math.floor((f.L - 1.5) / pitch)), st = f.L / 2 - ((n - 1) * pitch) / 2;
      // Paired double windows on courtyard accents & single tall narrow windows elsewhere (02)
      for (let i = 0; i < n; i++) {
        const c = st + i * pitch;
        const paired = isWestCourt && i % 3 === 1 && n >= 4;
        for (let k = 0; k < N_UP; k++) {
          const y0 = FLs[k] + 0.58, y1 = FLs[k] + 2.82;
          if (paired) {
            W(c - 1.15, c - 0.12, y0, y1, { rows: [y0 + 0.58] });
            W(c + 0.12, c + 1.15, y0, y1, { rows: [y0 + 0.58] });
          } else {
            W(c - 0.53, c + 0.53, y0, y1, { rows: [y0 + 0.58] });
          }
        }
      }
      // Ground floor on West Courtyard (02-housing-hero-parker-south.jpg):
      // Recessed residential entry porch with projecting brushed-silver box canopy, 2-lite lounge windows, and 6-dentil brick corbels!
      if (isWestCourt && f.L > 14) {
        const porchS0 = f.L - 4.4, porchS1 = f.L - 0.8;
        holes.push([porchS0, 0.05, porchS1, G1 - 0.2]);
        items.push(() => {
          K.curtain(f, porchS0, 0.05, porchS1, G1 - 0.2, {
            dep: 1.35, bay: 1.7, rows: [2.4], mw: 0.06, md: 0.09, mbuf: B.silver, reveal: B.brick, gbuf: B.retailGlass,
          });
          // Projecting brushed-silver box canopy (02 left & right)
          K.blk(B.perfCanopy, f, porchS0 - 0.4, G1 - 0.45, porchS1 + 0.4, G1 - 0.12, -1.35, 1.85);
        });
        for (let i = 0; i < n - 1; i++) {
          const c = st + i * pitch;
          if (c + 1.1 > porchS0 - 0.4) continue;
          if (i % 2 === 0) {
            W(c - 1.05, c + 1.05, 0.15, G1 - 0.22, { cols: 2, rows: [1.1, 2.6], sill: null, lintel: null, gbuf: B.retailGlass });
          } else {
            // Signature 6-block projecting brick corbel dentils on ground brick panel (02-housing-hero-parker-south.jpg!)
            items.push(() => {
              for (let d = 0; d < 6; d++) {
                const ds = c - 0.75 + d * 0.28;
                K.blk(B.brick, f, ds, 2.22, ds + 0.14, 2.36, 0, 0.09, SB[0], SB[1]);
              }
            });
          }
        }
      } else if (isEastMall) {
        // East Mall Bar: ground storefront bays + buff-framed 4-tier lounge window stack near north end
        for (let i = 0; i < n; i++) {
          const c = st + i * pitch;
          if (i % 2 === 0) W(c - 1.1, c + 1.1, 0.35, G1 - 0.45, { cols: 2, rows: [2.5], gbuf: B.retailGlass });
        }
      } else {
        for (let i = 0; i < n; i++) {
          const c = st + i * pitch;
          W(c - 0.85, c + 0.85, 0.75, G1 - 0.55, { cols: 2, rows: [2.65] });
        }
      }
    }

    K.wall(B.dark, f, 0, 0, f.L, 0.38, holes, 0.5, 0.5); // dark granite/masonry base plinth (02)
    K.wall(B.brick, f, 0, 0.38, f.L, TOP, holes, SB[0], SB[1]);
    // Continuous buff precast 2nd-floor belt band at y = G1 (02, 03, 05)
    K.blk(B.precast, f, 0, G1 - 0.18, f.L, G1 + 0.10, 0, 0.07, 0.5, 0.5);
    // Crisp brushed-silver parapet coping (02, 05, 06)
    K.blk(B.coping, f, -0.05, TOP - 0.14, f.L + 0.05, TOP + 0.03, 0, 0.12);
    for (const it of items) it();
    K.quad(F.farW, f, 0, 0, f.L, TOP, 0, 1 / 3.8, 1 / ST);
  }

  K.flatRoof(RING, ROOF, { ph: TOP - ROOF, t: 0.3 });
  K.fillPoly(B.towerFrame, [TOWER[0], TOWER[1], [-509.3, -27.1], [-517.7, -27.1]], TOP + 1.15, 0.5);
  for (const [x, z] of [[-540, -33], [-530, -30], [-512, -60], [-512, -90], [-548, -36]]) {
    K.box(B.coping, x, ROOF, z, x + 2.5, ROOF + 1.4, z + 2.0);
  }

  // ---------- Site: 3rd St Promenade, Retail Bistro Patio, Monument Sign, East Garden Wall & West Bike Courts ----------
  const C = [-525, -50];
  const clearPoly = [[-565, -108], [-494, -108], [-494, -8], [-565, -8]];
  markPlaza(zone, 'tss-south-promenade', [[-564, -26], [-496, -26], [-496, -9], [-564, -9]]);
  markPlaza(zone, 'tss-west-bikecourt', [[-562, -92], [-531, -92], [-531, -48], [-562, -48]]);

  K.paths(data, C, 110);
  // South 3rd St retail forecourt & outdoor café concrete terrace (03, 05)
  K.fillPoly(B.conc, [[-559, -24.6], [-505, -22.2], [-498, -22.0], [-498, -11.5], [-561, -12.0]], 0.052, 0.32);
  // East pedestrian mall walk
  K.fillPoly(B.conc, [[-506.0, -102], [-498.5, -102], [-498.5, -22], [-506.0, -22]], 0.05, 0.32);
  // West courtyard concrete walks & bike-rack pads (02)
  K.fillPoly(B.conc, [[-544.5, -86.5], [-533.2, -86.5], [-533.2, -54.5], [-544.5, -54.5]], 0.05, 0.35);

  // Outdoor bistro tables & orange/silver chairs along the 4-bay South retail terrace (03)
  for (const [bx, bz] of [[-550.5, -21.8], [-545.2, -21.8], [-538.5, -21.8], [-533.0, -21.8], [-525.8, -21.8]]) {
    K.bistro(bx, bz);
  }

  // Curbed shrub beds along the South promenade (05)
  for (const [x0, x1] of [[-556, -548], [-541, -534], [-520.5, -514.5], [-508.5, -502.5]]) {
    K.fillPoly(B.mulch, [[x0, -19.2], [x1, -19.2], [x1, -16.4], [x0, -16.4]], 0.068, 0.5);
    const pts = [];
    for (let x = x0 + 0.65; x < x1 - 0.45; x += 1.0) pts.push([x, -17.8 + (K.R() - 0.5) * 0.7]);
    K.shrubs(pts, 0.5, 0.68);
  }

  // 1.5m Red-Brick Service/Garden Screen Wall with buff precast cap on the SE/East side (01, 05)
  {
    const a = [-501.5, -28.5], b = [-501.5, -52.5];
    const fw = K.face(a, b, [1, 0]), gw = K.face(b, a, [-1, 0]);
    K.wall(B.brick, fw, 0, 0, fw.L, 1.55, [], SB[0], SB[1]);
    K.wall(B.brick, gw, 0, 0, gw.L, 1.55, [], SB[0], SB[1]);
    K.blk(B.precast, fw, -0.06, 1.55, fw.L + 0.06, 1.68, -0.44, 0.06);
  }

  // Exact Brick-Plinth Black & Gold Monument Sign ("PURDUE UNIVERSITY / THIRD STREET SUITES / STARBUCKS / 3RD ST. MARKET", 05!)
  // Placed at SE promenade walk (visible in 05) AND SW corner approach
  for (const [sx, sz, yaw] of [[-522.2, -16.8, 0.12], [-558.8, -14.8, 0]]) {
    K.obox(B.brick, sx, sz, yaw, 1.18, 0.32, 0.04, 0.68);
    K.obox(B.precast, sx, sz, yaw, 1.26, 0.38, 0.68, 0.78);
    K.obox(B.iron, sx, sz, yaw, 1.10, 0.22, 0.78, 2.04);
    const c = Math.cos(yaw), s = Math.sin(yaw);
    for (const sd of [1, -1]) {
      const ox = -s * 0.23 * sd, oz = c * 0.23 * sd;
      const ux = c * 1.06 * sd, uz = s * 1.06 * sd;
      B.sign.q(
        [sx - ux + ox, 0.81, sz - uz + oz], [sx + ux + ox, 0.81, sz + uz + oz],
        [sx + ux + ox, 2.01, sz + uz + oz], [sx - ux + ox, 2.01, sz - uz + oz],
        1, 1, [[0, 0], [1, 0], [1, 1], [0, 1]],
      );
    }
  }

  // Long rows of black U-loop bike staples in West Courtyard (02-housing-hero-parker-south.jpg!) & South promenade
  for (let z = -84.5; z <= -56.5; z += 1.15) K.rack(-539.5, z, 0);
  for (let x = -530.5; x <= -524.5; x += 1.0) K.rack(x, -17.6, Math.PI / 2);

  // Purdue acorn lamps along 3rd St & East Mall
  for (const x of [-553, -537, -509.8, -499.5]) K.lamp(x, -13.6);
  for (const z of [-36, -56, -76]) K.lamp(-499.5, z);

  // Slender airy young street saplings (scale 0.38-0.44, matching 02, 03, 05 — NEVER blocking the SE tower or South facade!)
  const trees = [
    [-555.0, -14.2, 'locust', 0.40], [-544.5, -14.4, 'locust', 0.38], [-530.5, -14.5, 'locust', 0.38],
    [-505.2, -16.2, 'locust', 0.42], [-497.2, -26.0, 'locust', 0.42],
    [-497.2, -46.0, 'maple', 0.45], [-497.2, -68.0, 'locust', 0.45], [-497.2, -88.0, 'maple', 0.45],
    [-542.5, -62.0, 'pear', 0.38], [-542.5, -76.0, 'pear', 0.38],
  ];

  const view = { x: -494.0, z: -8.5, yaw: 2.38 };
  return K.finish({ solids: [RING], clear: [clearPoly], view, centre: C, trees, stats: {} });
}
