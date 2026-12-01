// Far layer for the high-fidelity map's massing: every non-hotspot building as one textured box (walls tinted per building by
// vertex colour, one shared window-grid texture) + flat roof, merged into 256 m super-chunks: ~2 draw calls per super-chunk
// instead of one per material per 64 m chunk. A building's far shell collapses in the vertex shader while its 64 m facades
// chunk is within the near distance (same test as facades.js: |cam - chunk centre| - chunk radius < far), so near and far never overlap.
import { CanvasTexture, Color, Float32BufferAttribute, Group, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from 'three';
import { ring, cap, Bucket } from '../facades.js';

const SUPER = 256, BAY = 3.6, FLOOR = 3.9;

function windowTexture() {
  const ppm = 24, w = Math.round(BAY * ppm), h = Math.round(FLOOR * ppm), cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 220; i++) { g.fillStyle = `rgba(${i & 1 ? '90,70,60' : '255,250,240'},0.08)`; g.fillRect(Math.random() * w, Math.random() * h, 3, 2); }
  const ww = 1.7 * ppm, wh = 1.9 * ppm, x0 = (w - ww) / 2, y0 = h - (0.95 + 1.9) * ppm;
  g.fillStyle = '#202022'; g.fillRect(x0 - 2, y0 - 2, ww + 4, wh + 4);
  const gr = g.createLinearGradient(0, y0, 0, y0 + wh); gr.addColorStop(0, '#7e93a8'); gr.addColorStop(1, '#25313d');
  g.fillStyle = gr; g.fillRect(x0, y0, ww, wh);
  g.fillStyle = '#202022'; g.fillRect(x0 + ww / 2 - 1, y0, 2, wh);
  g.fillStyle = '#e8e2d6'; g.fillRect(x0 - 3, y0 + wh, ww + 6, 3);
  const t = new CanvasTexture(cv); t.wrapS = t.wrapT = RepeatWrapping; t.colorSpace = SRGBColorSpace; t.anisotropy = 4;
  return t;
}

function collapsing(mat, U) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uFar = U;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aC; uniform float uFar;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nif (distance(cameraPosition.xz, aC.xy) - aC.z < uFar) transformed = vec3(0.0);');
  };
  mat.customProgramCacheKey = () => 'hifi_far_' + mat.name;
  return mat;
}

/**
 * @param lod   facades.js lod entries ({cx, cz, r, fps, styles}) built with opts.noFar
 * @param far   the facades near distance (metres)
 * @returns Group with .uFar (uniform; set .value to change) and .tris
 */
export function buildFarLayer(lod, far) {
  const U = { value: far };
  const wallM = collapsing(new MeshStandardMaterial({ map: windowTexture(), vertexColors: true, roughness: 0.88, metalness: 0 }), U); wallM.name = 'wall';
  const roofM = collapsing(new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }), U); roofM.name = 'roof';
  const supers = new Map();
  const tint = new Color(), rc = new Color();
  for (const c of lod) {
    const key = `${Math.floor(c.cx / SUPER)},${Math.floor(c.cz / SUPER)}`;
    let sc = supers.get(key);
    if (!sc) supers.set(key, (sc = { W: new Bucket(wallM, true), R: new Bucket(roofM, true), aW: [], aR: [] }));
    c.fps.forEach((f, i) => {
      const S = c.styles[i], R = ring(f.poly), n = R.length, y0 = f.base, top = f.top, v1 = (top - y0) / FLOOR;
      const yb = y0 - (f.plinth || 0), v0 = (yb - y0) / FLOOR; // terrain plinth: walls run 2 m below the lifted base
      tint.set(S.photo ? S.photo.color : S.wall.color);
      const col = [tint.r * 0.78, tint.g * 0.62, tint.b * 0.58];
      if (S.photo) col.splice(0, 3, tint.r * 0.9, tint.g * 0.9, tint.b * 0.9);
      const before = sc.W.p.length;
      for (let k = 0; k < n; k++) {
        const a = R[k], b = R[(k + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nb = Math.max(1, Math.round(L / BAY));
        sc.W.q([a[0], yb, a[1]], [a[0], top, a[1]], [b[0], top, b[1]], [b[0], yb, b[1]], col, [[0, v0], [0, v1], [nb, v1], [nb, v0]]);
      }
      for (let k = before; k < sc.W.p.length; k += 3) sc.aW.push(c.cx, c.cz, c.r);
      const rb = sc.R.p.length;
      rc.set((S.roof && S.roof.color) || '#8a8a86');
      try { cap(sc.R, R, top + 0.02); } catch { /* degenerate ring */ }
      for (let k = rb; k < sc.R.p.length; k += 3) { sc.aR.push(c.cx, c.cz, c.r); }
      const rcol = [rc.r * 0.75, rc.g * 0.75, rc.b * 0.75];
      sc.R.c.push(...new Array((sc.R.p.length - rb) / 3).fill(rcol).flat());
    });
  }
  const g = new Group(); g.name = 'hifi_far_massing';
  let tris = 0;
  for (const sc of supers.values()) {
    for (const [B, A] of [[sc.W, sc.aW], [sc.R, sc.aR]]) {
      if (!B.p.length) continue;
      const m = B.mesh();
      m.geometry.setAttribute('aC', new Float32BufferAttribute(A, 3));
      m.castShadow = false; m.receiveShadow = true;
      g.add(m); tris += B.p.length / 9;
    }
  }
  g.uFar = U; g.tris = Math.round(tris);
  return g;
}
