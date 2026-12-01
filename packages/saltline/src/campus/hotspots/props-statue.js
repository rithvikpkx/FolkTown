// "The Boilermaker" (Jon Hair, Nov 4, 2005): 18 ft bronze blacksmith in a hard hat gripping blacksmith tongs on a curved
// boiler plate over a London anvil + timber block, on a flared polished jet-black granite pedestal at John R. Wooden Dr.
// v2 upgrades: tucked 3-button collared shirt + belted creased trousers (no apron), tongs + timber-grained anvil block + pry bar,
// warm burnished statuary bronze, verbatim WNW "History of The Boilermaker" / 1891 Wabash 44-0 / Carl Christian Grotnes tablet,
// West Wooden Dr concrete parapet wall, spreading juniper clusters (zero mergeVertices), brick/concrete East steps & 2-rail iron rails.
import { BoxGeometry, BufferGeometry, ClampToEdgeWrapping, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { BASE, Buf, std, fillPoly, ribbon } from './lib/common.js';
import { canvasTex, markPlaza, tube, vCyl, blob, rBox, xBox } from './lib/g7-extras-kit.js';

const ID = 'props-statue';
const C = [-256.8, -818.0];                        // pedestal centre (OSM/aerial/Mapillary)
const F = [0.914, 0.406];                          // facing ESE (bearing ~114 deg), toward lower athletic plaza
const Lf = [F[1], -F[0]];                          // figure's left (NNE)
const YAW = Math.atan2(F[0], F[1]);                // turns local +z into F (ESE)
const FAR = 200;
const W = (u, v) => [C[0] + F[0] * u + Lf[0] * v, C[1] + F[1] * u + Lf[1] * v];
const W3 = (u, y, v) => [C[0] + F[0] * u + Lf[0] * v, y, C[1] + F[1] * u + Lf[1] * v];

const sharedGltfLoader = (() => {
  const ld = new GLTFLoader();
  ld.setMeshoptDecoder(MeshoptDecoder);
  return ld;
})();

// Pedestal profile (m): [y, half-length along F, half-width along Lf, corner chamfer]
const PS = 1.12;
const ps = (rows) => rows.map(([y, u, v, c]) => [y, u * PS, v * PS, c * PS]);
const PLINTH = ps([[0, 2.36, 1.96, 0.40], [0.16, 2.36, 1.96, 0.40]]);
const BODY = ps([[0.16, 2.12, 1.72, 0.36], [1.54, 1.84, 1.44, 0.30], [1.86, 1.84, 1.44, 0.30]]);
const CAP = ps([[1.86, 1.95, 1.55, 0.32], [2.00, 1.95, 1.55, 0.32]]);
const TOP = 2.00;

const oct = (hu, hv, ch) => [
  [hu, -hv + ch], [hu, hv - ch], [hu - ch, hv], [-hu + ch, hv],
  [-hu, hv - ch], [-hu, -hv + ch], [-hu + ch, -hv], [hu - ch, -hv],
].map(([u, v]) => W(u, v));

function oq(buf, a, b, c, d, uvs, col) {
  const n = [
    (b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1]),
    0,
    (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]),
  ];
  const m = [(a[0] + c[0]) / 2 - C[0], (a[2] + c[2]) / 2 - C[1]];
  if (n[0] * m[0] + n[2] * m[1] < 0) {
    const uvFlip = uvs ? [uvs[1], uvs[0], uvs[3], uvs[2]] : undefined;
    buf.q(b, a, d, c, 1, 1, uvFlip, col);
  } else {
    buf.q(a, b, c, d, 1, 1, uvs, col);
  }
}

function loft(buf, levels, cap = true) {
  for (let k = 0; k + 1 < levels.length; k++) {
    const [y0, ...s0] = levels[k], [y1, ...s1] = levels[k + 1];
    if (y1 - y0 < 1e-4) continue;
    const r0 = oct(...s0), r1 = oct(...s1);
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      oq(buf, [r0[i][0], y0, r0[i][1]], [r0[j][0], y0, r0[j][1]], [r1[j][0], y1, r1[j][1]], [r1[i][0], y1, r1[i][1]]);
    }
  }
  if (cap) {
    const [y, ...s] = levels[levels.length - 1];
    fillPoly(buf, oct(...s), y, 0.5);
  }
}

function ledge(buf, sIn, sOut, y, faceUp = true) {
  const a = oct(...sIn), b = oct(...sOut);
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8;
    const p0 = [a[i][0], y, a[i][1]], p1 = [b[i][0], y, b[i][1]], p2 = [b[j][0], y, b[j][1]], p3 = [a[j][0], y, a[j][1]];
    if (faceUp) buf.q(p0, p3, p2, p1); else buf.q(p0, p1, p2, p3);
  }
}

// Recessed beveled vertical granite facet coffers around the flared pedestal body (03, 08)
function addPedestalCoffers(bufRecess, bufTrim) {
  const y0 = 0.24, y1 = 1.48;
  const lerpRow = (t) => {
    const a = BODY[0], b = BODY[1];
    return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t];
  };
  const rBot = oct(...lerpRow((y0 - BODY[0][0]) / (BODY[1][0] - BODY[0][0])));
  const rTop = oct(...lerpRow((y1 - BODY[0][0]) / (BODY[1][0] - BODY[0][0])));
  for (let i = 0; i < 8; i++) {
    // Facet 4 is WNW (-F) which holds the full-height engraved inscription tablet
    if (i === 4) continue;
    const j = (i + 1) % 8;
    const shrink = i % 2 === 0 ? 0.16 : 0.22;
    const lerp2 = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    const b0 = lerp2(rBot[i], rBot[j], shrink), b1 = lerp2(rBot[i], rBot[j], 1 - shrink);
    const t0 = lerp2(rTop[i], rTop[j], shrink), t1 = lerp2(rTop[i], rTop[j], 1 - shrink);
    // Push slightly outward (+6mm) with dark matte-honed border & mirror-polished inner coffer
    const mx = (b0[0] + b1[0]) * 0.5 - C[0], mz = (b0[1] + b1[1]) * 0.5 - C[1];
    const ml = Math.hypot(mx, mz) || 1, nx = mx / ml, nz = mz / ml;
    const off = (p, y, d) => [p[0] + nx * d, y, p[1] + nz * d];
    oq(bufTrim, off(b0, y0, 0.006), off(b1, y0, 0.006), off(t1, y1, 0.006), off(t0, y1, 0.006));
    const b0i = lerp2(b0, b1, 0.08), b1i = lerp2(b0, b1, 0.92);
    const t0i = lerp2(t0, t1, 0.08), t1i = lerp2(t0, t1, 0.92);
    oq(bufRecess, off(b0i, y0 + 0.05, 0.011), off(b1i, y0 + 0.05, 0.011), off(t1i, y1 - 0.05, 0.011), off(t0i, y1 - 0.05, 0.011));
  }
}

// Fast procedural surface textures (~320 ops instead of 5,200!)
function fastGranularTex(base, tones, count = 340, sz = 4.2) {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    let s = 17;
    const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < count; i++) {
      g.fillStyle = tones[(R() * tones.length) | 0];
      const rw = sz * (0.5 + R() * 1.1), rh = rw * (0.55 + R() * 0.7);
      const x = R() * w, y = R() * h;
      g.fillRect(x, y, rw, rh);
      if (x + rw > w) g.fillRect(x - w, y, rw, rh);
      if (y + rh > h) g.fillRect(x, y - h, rw, rh);
    }
  });
}

function brickPaverTex() {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#7e6c60';
    g.fillRect(0, 0, w, h);
    const shades = ['#924235', '#83392d', '#9e4c3d', '#783328', '#8d4638'];
    let s = 31;
    const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const rows = 8, cols = 4, bh = h / rows, bw = w / cols;
    for (let r = 0; r < rows; r++) {
      const xOff = (r % 2) * (bw * 0.5);
      for (let c = -1; c <= cols; c++) {
        g.fillStyle = shades[(R() * shades.length) | 0];
        g.fillRect(c * bw + xOff + 1.5, r * bh + 1.5, bw - 3, bh - 3);
      }
    }
  });
}

// Verbatim WNW road-facing granite inscription tablet (08-west-plaque-closeup.jpg)
function makeHistoryPlaqueTex() {
  const t = canvasTex(512, 768, (g, w, h) => {
    // Mirror-honed dark charcoal-black granite field + sandblasted beveled border
    const grd = g.createLinearGradient(0, 0, w, h);
    grd.addColorStop(0, '#181a1d');
    grd.addColorStop(0.5, '#121417');
    grd.addColorStop(1, '#1c1f23');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);

    g.strokeStyle = '#9e9582';
    g.lineWidth = 5;
    g.strokeRect(18, 18, w - 36, h - 36);
    g.strokeStyle = '#6c6558';
    g.lineWidth = 2;
    g.strokeRect(27, 27, w - 54, h - 54);

    g.textAlign = 'center';
    g.textBaseline = 'top';

    // Header
    g.fillStyle = '#d4cab4';
    g.font = 'bold 29px Georgia, "Times New Roman", serif';
    g.fillText('History of The Boilermaker', w / 2, 48);

    g.strokeStyle = '#9e9582';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(86, 88);
    g.lineTo(w - 86, 88);
    g.stroke();

    const wrap = (text, yStart, font, lineH, maxW, color = '#c7beaa') => {
      g.font = font;
      g.fillStyle = color;
      const words = text.split(' ');
      let line = '', y = yStart;
      for (const wd of words) {
        const test = line ? line + ' ' + wd : wd;
        if (g.measureText(test).width > maxW && line) {
          g.fillText(line, w / 2, y);
          line = wd;
          y += lineH;
        } else {
          line = test;
        }
      }
      if (line) {
        g.fillText(line, w / 2, y);
        y += lineH;
      }
      return y;
    };

    let y = 104;
    y = wrap(
      'The year was 1891. A college known for technical heritage of engineering, science and toughened by the working class began to dominate opponents in football. After a 44-0 pounding of Wabash College, a headline writer provided inspiration for a now-famous nickname:',
      y,
      '18.5px Georgia, "Times New Roman", serif',
      25,
      w - 88,
    );

    y += 12;
    y = wrap(
      '"Wabash Snowed Completely Under by the Burly Boiler Makers from Purdue"',
      y,
      'bold 20.5px Georgia, "Times New Roman", serif',
      27,
      w - 96,
      '#dfd5be',
    );

    y += 12;
    y = wrap(
      'heralded a victory by the "Herculean wearers of the black and old gold." Never meant as a compliment, the insult appealed to students of the day. The indomitable spirit of the Boilermaker is embodied in this symbol. "Cheer \'em on, boiler up!"',
      y,
      '18.5px Georgia, "Times New Roman", serif',
      25,
      w - 88,
    );

    g.strokeStyle = '#8b8270';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(120, y + 14);
    g.lineTo(w - 120, y + 14);
    g.stroke();

    const footer = [
      ['italic 18px Georgia, "Times New Roman", serif', 'Dedicated with pride by', '#c2b9a5'],
      ['italic 18px Georgia, "Times New Roman", serif', 'Purdue University and the Purdue', '#c2b9a5'],
      ['italic 18px Georgia, "Times New Roman", serif', 'Alumni Association in honor of', '#c2b9a5'],
      ['bold italic 22px Georgia, "Times New Roman", serif', 'Carl Christian Grotnes', '#dfd5be'],
      ['italic 18px Georgia, "Times New Roman", serif', 'November 4, 2005', '#c2b9a5'],
    ];
    let fy = y + 28;
    for (const [fnt, ln, col] of footer) {
      g.font = fnt;
      g.fillStyle = col;
      g.fillText(ln, w / 2, fy);
      fy += ln.includes('Grotnes') ? 28 : 23;
    }
  }, { repeat: false });
  t.wrapS = t.wrapT = ClampToEdgeWrapping;
  return t;
}

function makeFrontTitleTex() {
  const t = canvasTex(512, 160, (g, w, h) => {
    g.fillStyle = '#241b13';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#b99352';
    g.lineWidth = 5;
    g.strokeRect(10, 10, w - 20, h - 20);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#dfbe7d';
    g.font = 'bold 36px Georgia, "Times New Roman", serif';
    g.fillText('THE BOILERMAKER', w / 2, 62);
    g.fillStyle = '#c6a567';
    g.font = '20px Georgia, "Times New Roman", serif';
    g.fillText('JON HAIR, SCULPTOR  •  PURDUE UNIVERSITY  •  2005', w / 2, 112);
  }, { repeat: false });
  t.wrapS = t.wrapT = ClampToEdgeWrapping;
  return t;
}

// Direct analytical smooth-normal spreading juniper shrub builder (ZERO runtime mergeVertices!)
class JuniperBuilder {
  constructor(mat) {
    this.mat = mat;
    this.p = [];
    this.n = [];
    this.c = [];
    this.idx = [];
    this.tris = 0;
  }
  addMound(cx, cy, cz, rx, ry, rz, col, phase) {
    const nAz = 12, nEl = 5;
    const base = this.p.length / 3;
    for (let ie = 0; ie <= nEl; ie++) {
      const v = ie / nEl;
      const el = -0.35 + v * (Math.PI * 0.5 + 0.35);
      const ce = Math.cos(el), se = Math.sin(el);
      for (let ia = 0; ia < nAz; ia++) {
        const az = (ia / nAz) * Math.PI * 2;
        const ca = Math.cos(az), sa = Math.sin(az);
        // Feathery horizontal spreading juniper lobes
        const lobe = 1 + 0.16 * Math.cos(az * 5 + phase) + 0.09 * Math.sin(az * 3 - phase * 1.7);
        const shelf = 1 + 0.10 * Math.cos(v * Math.PI * 3 + phase);
        const px = cx + ca * ce * rx * lobe * shelf;
        const py = Math.max(0.02, cy + se * ry * (0.88 + 0.12 * Math.sin(az * 4 + phase)));
        const pz = cz + sa * ce * rz * lobe * shelf;
        const nx = (ca * ce) / rx, ny = (se / ry) * 0.65 + 0.35, nz = (sa * ce) / rz;
        const nl = Math.hypot(nx, ny, nz) || 1;
        const shade = 0.78 + 0.28 * Math.max(0, se) + 0.06 * Math.cos(az * 5 + phase);
        this.p.push(px, py, pz);
        this.n.push(nx / nl, ny / nl, nz / nl);
        this.c.push(col[0] * shade, col[1] * shade, col[2] * shade);
      }
    }
    for (let ie = 0; ie < nEl; ie++) {
      for (let ia = 0; ia < nAz; ia++) {
        const ia1 = (ia + 1) % nAz;
        const a = base + ie * nAz + ia, b = base + ie * nAz + ia1;
        const c = base + (ie + 1) * nAz + ia1, d = base + (ie + 1) * nAz + ia;
        this.idx.push(a, c, b, a, d, c);
        this.tris += 2;
      }
    }
  }
  addCluster(x, z, scale, R) {
    // 3 low overlapping horizontal juniper sprays per shrub so they never read as billiard-ball spheres!
    const baseTone = 0.78 + R() * 0.32;
    const col = [0.095 * baseTone, 0.185 * baseTone, 0.090 * baseTone];
    this.addMound(x, scale * 0.30, z, scale * 1.28, scale * 0.38, scale * 1.15, col, R() * 6.28);
    for (let k = 0; k < 2; k++) {
      const ang = R() * 6.28, dist = scale * (0.45 + R() * 0.28);
      const c2 = [col[0] * (0.92 + R() * 0.18), col[1] * (0.94 + R() * 0.16), col[2] * (0.90 + R() * 0.20)];
      this.addMound(
        x + Math.cos(ang) * dist,
        scale * (0.22 + k * 0.08),
        z + Math.sin(ang) * dist,
        scale * (0.88 + R() * 0.22),
        scale * (0.28 + R() * 0.08),
        scale * (0.82 + R() * 0.22),
        c2,
        R() * 6.28,
      );
    }
  }
  mesh() {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new Float32BufferAttribute(this.c, 3));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    const m = new Mesh(g, this.mat);
    m.castShadow = m.receiveShadow = true;
    return m;
  }
}

// Warm burnished statuary medium-dark brown bronze (#4C3524, 01/02/03 — replaces flat black 0x1d1510!)
function bronzeMat() {
  const m = new MeshStandardMaterial({
    color: 0x4c3524,
    metalness: 0.68,
    roughness: 0.34,
    envMapIntensity: 1.35,
  });
  m.userData.campusProbe = true;
  return m;
}

// Procedural fallback stand-in matching v2 (no apron, belt, tongs, timber anvil block, centered at 0,0)
function standIn(mat) {
  const b = new Buf(mat), P = (x, y, z) => [x - 0.15, y, z - 0.25];
  tube(b, P(0.72, 0.28, 0.90), P(0.35, 2.45, 0.20), 0.25, 8, true);
  tube(b, P(-0.72, 0.28, -0.90), P(-0.35, 2.45, -0.10), 0.25, 8, true);
  rBox(b, -0.15, -0.20, 0.56, 0.38, 0, 2.38, 2.52); // belt
  tube(b, P(0, 2.50, 0), P(0, 4.05, 0.55), 0.54, 10, true);
  blob(b, P(0, 4.55, 0.86), 0.32, 0.36, 0.32);
  vCyl(b, -0.15, 0.64, 0.52, 4.74, 4.80, 14);
  blob(b, P(0, 4.82, 0.86), 0.36, 0.22, 0.38);
  tube(b, P(-0.45, 4.0, 0.45), P(-0.2, 4.8, 0.8), 0.15, 8, true);
  tube(b, P(-0.2, 4.8, 0.8), P(-0.1, 6.4, 0.7), 0.13, 8, true);
  rBox(b, -0.15, 0.45, 0.12, 0.34, 0, 6.5, 6.9);
  tube(b, P(0.48, 3.95, 0.45), P(0.42, 2.25, 1.15), 0.14, 8, true);
  tube(b, P(0.42, 2.25, 1.15), P(0.22, 1.95, 1.25), 0.04, 6, true); // tongs
  rBox(b, -0.05, 0.90, 0.48, 0.42, 0.17, 0, 1.25); // square timber block
  rBox(b, -0.05, 0.90, 0.62, 0.20, 0.17, 1.25, 1.85); // anvil
  return b.mesh();
}

function addWallRibbon(buf, pts, width, y0, y1) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1];
    const L = Math.hypot(x1 - x0, z1 - z0);
    if (L < 1e-3) continue;
    const nx = (-(z1 - z0) / L) * (width * 0.5), nz = ((x1 - x0) / L) * (width * 0.5);
    xBox(buf, [[x0 + nx, z0 + nz], [x0 - nx, z0 - nz], [x1 - nx, z1 - nz], [x1 + nx, z1 + nz]], y0, y1, 0.5);
  }
}

function addGuardRail(buf, p0, p1, yBase = 0.03) {
  const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
  if (L < 0.2) return;
  const posts = Math.max(2, Math.round(L / 1.35) + 1);
  tube(buf, [p0[0], yBase + 1.02, p0[1]], [p1[0], yBase + 1.02, p1[1]], 0.028, 6, true);
  tube(buf, [p0[0], yBase + 0.84, p0[1]], [p1[0], yBase + 0.84, p1[1]], 0.018, 6, true);
  tube(buf, [p0[0], yBase + 0.14, p0[1]], [p1[0], yBase + 0.14, p1[1]], 0.018, 6, true);
  for (let i = 0; i < posts; i++) {
    const t = i / (posts - 1);
    const x = p0[0] + (p1[0] - p0[0]) * t, z = p0[1] + (p1[1] - p0[1]) * t;
    tube(buf, [x, yBase, z], [x, yBase + 1.05, z], 0.026, 6, true);
  }
  const pickets = Math.floor(L / 0.22);
  for (let i = 1; i < pickets; i++) {
    const t = i / pickets;
    const x = p0[0] + (p1[0] - p0[0]) * t, z = p0[1] + (p1[1] - p0[1]) * t;
    tube(buf, [x, yBase + 0.14, z], [x, yBase + 0.84, z], 0.010, 4, false);
  }
}

function lodPump(near, far) {
  const pump = new Mesh(new BoxGeometry(0.01, 0.01, 0.01), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  pump.frustumCulled = false;
  pump.name = 'statue-lod-pump';
  pump.position.set(C[0], 0.5, C[1]);
  const force = typeof location !== 'undefined' && /[?&]far=1/.test(location.search);
  pump.onBeforeRender = (r, sc, cam) => {
    const d = Math.hypot(cam.position.x - C[0], cam.position.z - C[1]);
    const f = force || d > FAR + (far.visible ? -10 : 0);
    far.visible = f;
    near.visible = !f;
  };
  return pump;
}

export async function build(G = {}, zone) {
  const group = new Group();
  group.name = ID;
  const near = new Group(), far = new Group();
  near.name = 'statue-near';
  far.name = 'statue-far';
  far.visible = false;
  const ground = new Group();
  ground.name = 'statue-ground';
  group.add(ground, near, far);

  const granite = std({ color: 0x131518, roughness: 0.11, metalness: 0.08, envMapIntensity: 1.75 });
  const granitePol = std({ color: 0x181b20, roughness: 0.07, metalness: 0.10, envMapIntensity: 2.15 });
  const graniteHoned = std({ color: 0x22262c, roughness: 0.34, metalness: 0.06, envMapIntensity: 1.1 });
  granite.userData.campusProbe = true;
  granitePol.userData.campusProbe = true;

  const bronze = bronzeMat();
  const shrubBuilder = new JuniperBuilder(new MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: DoubleSide }));

  const B = {
    granite: new Buf(granite),
    cap: new Buf(granitePol),
    honed: new Buf(graniteHoned),
    gravel: new Buf(std({ map: fastGranularTex('#63676e', ['#4e5259', '#777b83', '#42464c', '#8a8e96', '#585c63'], 340, 4.0), roughness: 0.94 })),
    mulch: new Buf(std({ map: fastGranularTex('#4e3422', ['#3a2517', '#66462f', '#2d1c11', '#78543a'], 300, 4.6), roughness: 0.98 })),
    walk: new Buf(std({ map: fastGranularTex('#c2beb6', ['#b3afa7', '#cfcbc3', '#a7a39b'], 180, 3.2), roughness: 0.88 })),
    brick: new Buf(std({ map: brickPaverTex(), roughness: 0.86 })),
    parapet: new Buf(std({ color: 0xc8c3b8, roughness: 0.84 })),
    metal: new Buf(std({ color: 0x181a1c, roughness: 0.42, metalness: 0.68 })),
    pole: new Buf(std({ color: 0x52565a, roughness: 0.50, metalness: 0.55 })),
    lens: new Buf(std({ color: 0xf6f3e8, emissive: 0x7c7664, roughness: 0.25 })),
    wnwPlaque: new Buf(new MeshStandardMaterial({ map: makeHistoryPlaqueTex(), roughness: 0.18, metalness: 0.16, envMapIntensity: 1.4 })),
    esePlaque: new Buf(new MeshStandardMaterial({ map: makeFrontTitleTex(), roughness: 0.28, metalness: 0.76, envMapIntensity: 1.3 })),
  };
  B.wnwPlaque.mat.userData.campusProbe = true;
  B.esePlaque.mat.userData.campusProbe = true;

  // --- 1. Flared Mirror-Polished Black Granite Pedestal + Recessed Facet Coffers (03, 06, 08)
  loft(B.granite, PLINTH, false);
  ledge(B.granite, BODY[0].slice(1), PLINTH[1].slice(1), PLINTH[1][0], true);
  loft(B.granite, BODY, false);
  loft(B.cap, CAP, true);
  ledge(B.cap, BODY[2].slice(1), CAP[0].slice(1), CAP[0][0], false);
  addPedestalCoffers(B.cap, B.honed);

  // --- 2. Verbatim "History of The Boilermaker" / Carl Christian Grotnes Tablet on WNW Road-Facing Facet (-F, 08!)
  {
    const y0 = 0.26, y1 = 1.56, hw = 0.44;
    const uAt = (y) => {
      const t = (y - BODY[0][0]) / (BODY[1][0] - BODY[0][0]);
      return -(BODY[0][1] + (BODY[1][1] - BODY[0][1]) * t);
    };
    const u0 = uAt(y0) - 0.022, u1 = uAt(y1) - 0.022;
    const u0b = uAt(y0 - 0.03) - 0.012, u1b = uAt(y1 + 0.03) - 0.012;
    // Beveled honed granite surround frame on WNW face
    oq(
      B.honed,
      W3(u0b, y0 - 0.03, hw + 0.035),
      W3(u0b, y0 - 0.03, -hw - 0.035),
      W3(u1b, y1 + 0.03, -hw - 0.035),
      W3(u1b, y1 + 0.03, hw + 0.035),
    );
    // Engraved WNW granite tablet (seen from WNW looking ESE: viewer's left is +Lf, viewer's right is -Lf)
    B.wnwPlaque.q(
      W3(u0, y0, hw),
      W3(u0, y0, -hw),
      W3(u1, y1, -hw),
      W3(u1, y1, hw),
      1,
      1,
      [[0, 0], [1, 0], [1, 1], [0, 1]],
    );
  }
  // Sculptor/title bronze emblem on the ESE front vertical frieze band (+F, y = 1.58..1.82)
  {
    const uf = BODY[2][1] + 0.016, hw = 0.48;
    rBox(B.honed, ...W(uf - 0.006, 0), hw + 0.03, 0.012, YAW, 1.56, 1.84);
    B.esePlaque.q(
      W3(uf, 1.58, -hw),
      W3(uf, 1.58, hw),
      W3(uf, 1.82, hw),
      W3(uf, 1.82, -hw),
      1,
      1,
      [[0, 0], [1, 0], [1, 1], [0, 1]],
    );
  }

  // --- 3. Crushed Blue-Grey Slate Gravel Pad, WNW Plaque Reading Apron & Crescent Mulch Bed (05, 06, 08)
  const PAD = [C[0] + 0.35, C[1] + 0.25], RIN = 5.05, A0 = -74, A1 = 118;
  const padRing = [];
  for (let a = 0; a < 360; a += 15) {
    const q = (a * Math.PI) / 180;
    padRing.push([PAD[0] + Math.cos(q) * (RIN + 0.08), PAD[1] + Math.sin(q) * (RIN + 0.08)]);
  }
  fillPoly(B.gravel, padRing, 0.055, 0.45);

  // Red-brick & concrete reading apron linking John R. Wooden Dr sidewalk straight to the WNW inscription tablet (06, 08)
  const wnwApron = [W(-2.35, -1.55), W(-2.35, 1.55), W(-6.20, 2.05), W(-6.20, -2.05)];
  fillPoly(B.brick, wnwApron, 0.058, 0.55);

  const rOut = (a) => RIN + 0.95 + 3.65 * Math.sin(Math.PI * Math.min(1, Math.max(0, (a - A0) / (A1 - A0)))) ** 0.7;
  const at = (a, r) => {
    const q = (a * Math.PI) / 180;
    return [PAD[0] + Math.cos(q) * r, PAD[1] + Math.sin(q) * r];
  };
  const bed = [];
  for (let a = A0; a <= A1; a += 6) bed.push(at(a, rOut(a)));
  for (let a = A1; a >= A0; a -= 6) bed.push(at(a, RIN - 0.12));
  fillPoly(B.mulch, bed, 0.044, 0.45);

  // --- 4. Concrete Sidewalks, West Wooden Dr Concrete Parapet Wall (05, 06) & East Brick Plaza Steps (03, 06)
  const westWalk = [[-258.9, -800.5], [-259.8, -804.3], [-264.6, -824.0], [-268.5, -840.0]];
  const northFootway = [[-261.0, -804.3], [-240.7, -803.9], [-232.3, -803.8]];
  const seFootway = [[-263.8, -823.2], [-252.0, -827.7], [-245.1, -821.0], [-237.0, -816.2], [-228.8, -812.8]];
  ribbon(B.walk, westWalk, 2.8, 0.038, 0.45);
  ribbon(B.walk, northFootway, 2.5, 0.036, 0.45);
  ribbon(B.walk, seFootway, 2.2, 0.035, 0.45);

  // 0.85 m cast-concrete roadside parapet wall + beveled coping along John R. Wooden Dr west edge of walk (05, 06)
  const parapetLine = [[-260.45, -800.5], [-261.35, -804.3], [-266.15, -824.0], [-270.05, -840.0]];
  addWallRibbon(B.parapet, parapetLine, 0.28, 0.0, 0.79);
  addWallRibbon(B.walk, parapetLine, 0.35, 0.79, 0.86);

  // East plaza red-brick & stone-nosed stair transition + brick terrace apron toward Mollenkopf / FPC (01, 03, 06)
  const eastBrickPad = [[-238.5, -802.2], [-231.0, -802.2], [-227.5, -814.4], [-237.8, -817.6]];
  fillPoly(B.brick, eastBrickPad, 0.032, 0.55);
  for (let st = 0; st < 4; st++) {
    const sx0 = -238.4 + st * 0.42, sx1 = sx0 + 0.42, sy = 0.04 + (3 - st) * 0.055;
    xBox(B.walk, [[sx0, -805.2], [sx1, -805.2], [sx1, -802.5], [sx0, -802.5]], 0.01, sy, 0.5);
    const ex0 = -237.2 + st * 0.40, ex1 = ex0 + 0.40, ez0 = -817.3 + st * 0.16, ez1 = -814.9 + st * 0.16;
    xBox(B.walk, [[ex0, ez0], [ex1, ez0], [ex1, ez1], [ex0, ez1]], 0.01, sy, 0.5);
  }

  // Register paved/mulched ground mask so buildGrass() spawns zero 3D grass tufts through gravel, brick, or walks!
  const siteMask = [
    [-262.0, -800.0], [-230.5, -801.5], [-227.0, -815.0],
    [-245.0, -823.5], [-253.0, -829.5], [-270.5, -840.5], [-266.5, -821.0],
  ];
  markPlaza(zone, 'props-statue-plaza', siteMask);

  // --- 5. Spreading Feathery Juniper Clusters in Crescent Mulch Bed (02, 03, 06)
  const R = (() => {
    let s = 99;
    return () => ((s = (s * 16807) % 2147483647) / 2147483647);
  })();
  for (let a = A0 + 7; a <= A1 - 3; a += 16) {
    const p = at(a, RIN + 0.52);
    shrubBuilder.addCluster(p[0], p[1], 0.48 + R() * 0.14, R);
  }
  for (let a = A0 + 5; a <= A1 - 3; a += 10.5) {
    const p = at(a, rOut(a) - 0.62);
    shrubBuilder.addCluster(p[0], p[1], 0.54 + R() * 0.16, R);
  }

  // --- 6. Black 2-Rail Wrought-Iron Plaza Guardrails with Pickets (03, 06)
  addGuardRail(B.metal, [-248.0, -802.55], [-235.0, -802.55], 0.03);
  addGuardRail(B.metal, [-248.0, -805.25], [-235.0, -805.25], 0.03);
  addGuardRail(B.metal, [-245.4, -819.7], [-234.6, -814.9], 0.03);
  addGuardRail(B.metal, [-244.4, -822.1], [-233.6, -817.3], 0.03);

  // --- 7. Twin-Shoebox Metallic Campus Light Pole WSW of Pedestal (05, 06)
  const LP = [-260.9, -815.6];
  vCyl(B.parapet, LP[0], LP[1], 0.20, 0, 0.62, 10);
  vCyl(B.pole, LP[0], LP[1], 0.105, 0.62, 8.6, 10, undefined, 0.068);
  for (const s of [-1, 1]) {
    const dx = F[0] * s, dz = F[1] * s;
    tube(B.pole, [LP[0], 8.45, LP[1]], [LP[0] + dx * 0.78, 8.52, LP[1] + dz * 0.78], 0.045, 6);
    rBox(B.pole, LP[0] + dx * 1.08, LP[1] + dz * 1.08, 0.24, 0.35, YAW, 8.38, 8.60);
    rBox(B.lens, LP[0] + dx * 1.08, LP[1] + dz * 1.08, 0.20, 0.30, YAW, 8.35, 8.38);
  }

  const mk = (k, parent) => {
    const b = B[k];
    if (!b.tris) return 0;
    parent.add(b.mesh());
    return b.tris;
  };
  let trisGround = 0, trisNear = 0, trisFar = 0;
  for (const k of ['gravel', 'mulch', 'walk', 'brick', 'parapet']) trisGround += mk(k, ground);
  for (const k of ['granite', 'cap', 'honed', 'metal', 'pole', 'lens', 'wnwPlaque', 'esePlaque']) trisNear += mk(k, near);
  if (shrubBuilder.tris) {
    near.add(shrubBuilder.mesh());
    trisNear += shrubBuilder.tris;
  }

  // --- Far LOD Pedestal & Pole
  const fb = new Buf(granite);
  loft(fb, [PLINTH[0], BODY[0], BODY[1], ps([[2.0, 1.9, 1.5, 0.3]])[0]], true);
  far.add(fb.mesh());
  trisFar += fb.tris;
  const fp = new Buf(B.pole.mat);
  vCyl(fp, LP[0], LP[1], 0.12, 0, 8.6, 6);
  far.add(fp.mesh());
  trisFar += fp.tris;

  // --- 8. Pre-Centered v2 Bronze Figure GLBs (statue-v2.glb & statue-v2-far.glb — ZERO runtime Box3 traversal!)
  const place = (obj) => {
    const g = new Group();
    g.position.set(C[0], TOP, C[1]);
    g.rotation.y = YAW;
    g.add(obj);
    return g;
  };
  const prep = (scene) => {
    let n = 0;
    scene.traverse((o) => {
      if (o.isMesh) {
        o.material = bronze;
        o.castShadow = o.receiveShadow = true;
        const g = o.geometry;
        n += (g.index ? g.index.count : g.attributes.position.count) / 3;
      }
    });
    return n;
  };

  let source = 'glb';
  try {
    const url = BASE + 'hifi/g7-extras/';
    const [sn, sf] = await Promise.all([
      sharedGltfLoader.loadAsync(url + 'statue-v2.glb'),
      sharedGltfLoader.loadAsync(url + 'statue-v2-far.glb'),
    ]);
    trisNear += prep(sn.scene);
    trisFar += prep(sf.scene);
    near.add(place(sn.scene));
    far.add(place(sf.scene));
  } catch (e) {
    console.warn('[props-statue] statue-v2 GLB unavailable, using procedural stand-in:', e?.message || e);
    source = 'stand-in';
    const s0 = standIn(bronze), s1 = s0.clone();
    const st = s0.geometry.index ? s0.geometry.index.count / 3 : s0.geometry.attributes.position.count / 3;
    trisNear += st;
    trisFar += st;
    near.add(place(s0));
    far.add(place(s1));
  }
  group.add(lodPump(near, far));

  const solids = [
    oct(...PLINTH[0].slice(1)),
    [[LP[0] - 0.22, LP[1] - 0.22], [LP[0] + 0.22, LP[1] - 0.22], [LP[0] + 0.22, LP[1] + 0.22], [LP[0] - 0.22, LP[1] + 0.22]],
    [[-260.6, -800.5], [-260.3, -800.5], [-269.9, -840.0], [-270.2, -840.0]],
  ];
  const draws = (g) => {
    let n = 0;
    g.traverse((o) => {
      if (o.isMesh && o.name !== 'statue-lod-pump') n++;
    });
    return n;
  };
  return {
    id: ID,
    group,
    solids,
    clear: [siteMask],
    update() {},
    stats: {
      tris: trisGround + trisNear,
      trisFar: trisGround + trisFar,
      drawsNear: draws(ground) + draws(near),
      drawsFar: draws(ground) + draws(far),
      source,
      centre: C,
    },
  };
}
