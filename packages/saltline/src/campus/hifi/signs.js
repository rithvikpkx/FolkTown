// Street sign faces for the road furniture (team world): white "STOP" lettering on the R1-1 signs and the street names on
// the green name blades (stop-sign posts and signal mast arms), as one textured mesh for the whole map (one draw call) over
// a canvas atlas of the names. The blades and the red octagon themselves are baked into the road tiles (roadfurn.js);
// this only adds the lettering, offset 4 mm off each face, in the same local frame as roadfurn's emit(): +x toward the
// road (dx, dz), +y up, Z = X x Y.
import { BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, Mesh, MeshStandardMaterial, SRGBColorSpace } from 'three';
import { FC, MAST_BLADE, STOP_BLADES } from './roadfurn.js';

const SW = 448, SH = 80, COLS = 4, ROWS = 25, CAP = COLS * ROWS - 1; // slot 0 is STOP

// street-sign style: "John R. Wooden Drive" -> "John R Wooden Dr"
const ABBR = { Street: 'St', Avenue: 'Ave', Drive: 'Dr', Road: 'Rd', Boulevard: 'Blvd', Lane: 'Ln', Court: 'Ct', Place: 'Pl', Parkway: 'Pkwy',
  Highway: 'Hwy', Circle: 'Cir', Terrace: 'Ter', Trail: 'Trl', Square: 'Sq', North: 'N', South: 'S', East: 'E', West: 'W', Mall: 'Mall' };
export const signName = (s) => (s ? String(s).replace(/\./g, '').split(/\s+/).map((w) => ABBR[w] || w).join(' ') : '');

function atlas(names) {
  const cv = document.createElement('canvas');
  cv.width = SW * COLS; cv.height = SH * ROWS;
  const g = cv.getContext('2d');
  const bg = new Color().copy(FC.green).getStyle();
  names.forEach((nm, i) => {
    const x = (i % COLS) * SW, y = Math.floor(i / COLS) * SH;
    g.save(); g.beginPath(); g.rect(x, y, SW, SH); g.clip();
    if (i === 0) { // STOP: white letters on transparent, stretched to the slot (the quad is 0.56 x 0.22 m)
      g.font = 'bold 66px "Helvetica Neue", Helvetica, Arial, sans-serif';
      const w = g.measureText('STOP').width;
      g.fillStyle = '#fff'; g.textBaseline = 'middle';
      g.setTransform((SW - 16) / w, 0, 0, 1, x + 8, y + SH / 2 + 2);
      g.fillText('STOP', 0, 0);
    } else {
      g.fillStyle = bg; g.fillRect(x, y, SW, SH);
      g.strokeStyle = '#eee'; g.lineWidth = 3; g.strokeRect(x + 5, y + 5, SW - 10, SH - 10);
      let fs = 50; g.font = `bold ${fs}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
      while (g.measureText(nm).width > SW - 34 && fs > 22) { fs -= 2; g.font = `bold ${fs}px "Helvetica Neue", Helvetica, Arial, sans-serif`; }
      g.fillStyle = '#f4f4f0'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(nm, x + SW / 2, y + SH / 2 + 2);
    }
    g.restore();
  });
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/**
 * signs: [{ kind: 'stop', x, y, z, dx, dz, names: [along, across] } | { kind: 'mast', x, y, z, dx, dz, bx, cross }]
 * (names already through signName; '' = no blade). Returns a Mesh, or null when there is nothing to letter.
 */
export function buildSignFaces(signs) {
  const names = ['STOP'], slot = new Map();
  const idx = (nm) => { if (!nm) return -1; let k = slot.get(nm); if (k === undefined) { if (names.length > CAP) return -1; k = names.length; names.push(nm); slot.set(nm, k); } return k; };
  const P = [], N = [], U = [];
  // a quad centred at local c, width w along local unit u, height h, facing local normal n
  let e; // current basis: X = (dx, 0, dz), Z = (-dz, 0, dx)
  const W = (v) => [e.x + e.X[0] * v[0] - e.X[1] * v[2], e.y + v[1], e.z + e.X[1] * v[0] + e.X[0] * v[2]];
  const D = (v) => [e.X[0] * v[0] - e.X[1] * v[2], v[1], e.X[1] * v[0] + e.X[0] * v[2]];
  const quad = (c, u, w, h, n, k) => {
    if (k < 0) return;
    const u0 = (k % COLS) * SW / (SW * COLS), v0 = 1 - Math.floor(k / COLS) * SH / (SH * ROWS), du = 1 / COLS, dv = 1 / ROWS;
    const p = (a, b) => W([c[0] + u[0] * a * w / 2, c[1] + b * h / 2, c[2] + u[2] * a * w / 2]);
    const A = p(-1, -1), B = p(1, -1), C = p(1, 1), Dd = p(-1, 1), nn = D(n);
    const uv = { A: [u0, v0 - dv], B: [u0 + du, v0 - dv], C: [u0 + du, v0], D: [u0, v0] };
    for (const [q, t] of [[A, uv.A], [B, uv.B], [C, uv.C], [A, uv.A], [C, uv.C], [Dd, uv.D]]) { P.push(...q); N.push(...nn); U.push(...t); }
  };
  const o = 0.004;
  for (const s of signs) {
    const l = Math.hypot(s.dx, s.dz) || 1;
    e = { x: s.x, y: s.y, z: s.z, X: [s.dx / l, s.dz / l] };
    if (s.kind === 'stop') {
      quad([0, 2.15, -0.0625 - o], [-1, 0, 0], 0.56, 0.22, [0, 0, -1], 0);
      const [a, b] = s.names || [];
      const B1 = STOP_BLADES[0], B2 = STOP_BLADES[1]; // B1 along the approach (long in z), B2 across it (long in x)
      const ka = idx(a), kb = idx(b);
      quad([B1.t / 2 + o, B1.y, 0], [0, 0, -1], B1.len, B1.h, [1, 0, 0], ka);
      quad([-B1.t / 2 - o, B1.y, 0], [0, 0, 1], B1.len, B1.h, [-1, 0, 0], ka);
      quad([0, B2.y, B2.t / 2 + o], [1, 0, 0], B2.len, B2.h, [0, 0, 1], kb);
      quad([0, B2.y, -B2.t / 2 - o], [-1, 0, 0], B2.len, B2.h, [0, 0, -1], kb);
    } else if (s.kind === 'mast') {
      const k = idx(s.cross), M = MAST_BLADE;
      quad([s.bx, M.y, M.t / 2 + o], [1, 0, 0], M.len, M.h, [0, 0, 1], k);
      quad([s.bx, M.y, -M.t / 2 - o], [-1, 0, 0], M.len, M.h, [0, 0, -1], k);
    }
  }
  if (!P.length) return null;
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(P, 3));
  geo.setAttribute('normal', new Float32BufferAttribute(N, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(U, 2));
  geo.computeBoundingSphere();
  const m = new Mesh(geo, new MeshStandardMaterial({ map: atlas(names), roughness: 0.5, metalness: 0.0, alphaTest: 0.5 }));
  m.name = 'roads_signfaces'; m.matrixAutoUpdate = false; m.receiveShadow = true;
  m.userData.names = names.length - 1;
  return m;
}
