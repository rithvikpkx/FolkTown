// Memorial Mall bedding plants (alt/dorms-sw): canvas-textured low clumps instead of faceted icosahedra.
// Each variety is one instanced mesh of a squashed, slightly lumpy half-sphere whose texture is a dense leaf mat dotted with blooms
// (photo 04: pink impatiens at the Class of 1897 gate; photo 01: orange / red impatiens with white-lilac and purple caladium at the
// east-circle gateway). Cannas are small crossed alpha-cut leaf planes (photo 04: young bronze-green cannas ~0.6 m).
import { CanvasTexture, DoubleSide, MeshStandardMaterial, PlaneGeometry, RepeatWrapping, SphereGeometry, SRGBColorSpace } from 'three';
import { instances, mergeParts } from './g1-core-mm-geo.js';

function rnd(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const css = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;

// leaf mat + blooms. blooms: [[r,g,b], weight]; leaf: base rgb; size: bloom radius px; count: blooms per tile
function matTex({ leaf, blooms = [], count = 260, size = 7, seed = 1 }) {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'), r = rnd(seed);
  g.fillStyle = css(leaf.map((v) => v * 0.55)); g.fillRect(0, 0, N, N);
  for (let i = 0; i < 900; i++) { // overlapping oval leaves, light and dark
    const k = 0.6 + r() * 0.6, x = r() * N, y = r() * N, a = r() * Math.PI;
    g.fillStyle = css(leaf.map((v) => Math.min(255, v * k)));
    g.beginPath(); g.ellipse(x, y, 7 + r() * 6, 3.5 + r() * 3, a, 0, Math.PI * 2); g.fill();
  }
  const tot = blooms.reduce((s, b) => s + b[1], 0);
  for (let i = 0; i < count; i++) {
    let p = r() * tot, col = blooms[0]?.[0]; for (const b of blooms) { if ((p -= b[1]) <= 0) { col = b[0]; break; } }
    if (!col) break;
    const x = r() * N, y = r() * N, s = size * (0.75 + r() * 0.5);
    g.fillStyle = css(col.map((v) => v * 0.78));
    for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 + r(); g.beginPath(); g.arc(x + Math.cos(a) * s * 0.55, y + Math.sin(a) * s * 0.55, s * 0.55, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = css(col); g.beginPath(); g.arc(x - 1, y - 1, s * 0.62, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,240,200,0.9)'; g.beginPath(); g.arc(x, y, Math.max(1, s * 0.14), 0, Math.PI * 2); g.fill();
  }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 4; return t;
}

// caladium: big heart leaves, purple-wine with pale veins
function caladiumTex(seed = 5) {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'), r = rnd(seed);
  g.fillStyle = '#2c1a24'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 70; i++) {
    const x = r() * N, y = r() * N, a = r() * Math.PI * 2, L = 26 + r() * 16, k = 0.7 + r() * 0.5;
    g.save(); g.translate(x, y); g.rotate(a);
    g.fillStyle = `rgb(${92 * k | 0},${42 * k | 0},${70 * k | 0})`;
    g.beginPath(); g.moveTo(0, -L * 0.5); g.bezierCurveTo(L * 0.55, -L * 0.6, L * 0.45, L * 0.3, 0, L * 0.5); g.bezierCurveTo(-L * 0.45, L * 0.3, -L * 0.55, -L * 0.6, 0, -L * 0.5); g.fill();
    g.strokeStyle = 'rgba(214,160,180,0.55)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(0, -L * 0.45); g.lineTo(0, L * 0.45); g.stroke();
    g.restore();
  }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; return t;
}

// one canna leaf: alpha-cut lanceolate blade, bronze-purple to green
function cannaTex() {
  const W = 64, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, H, 0, 0); grd.addColorStop(0, '#3b4a26'); grd.addColorStop(0.5, '#4f5e2e'); grd.addColorStop(1, '#5a3a3a');
  g.fillStyle = grd; g.beginPath(); g.moveTo(W / 2, H);
  g.bezierCurveTo(W * 0.98, H * 0.7, W * 0.95, H * 0.25, W / 2, 0); g.bezierCurveTo(W * 0.05, H * 0.25, W * 0.02, H * 0.7, W / 2, H); g.fill();
  g.strokeStyle = 'rgba(200,190,140,0.5)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(W / 2, H); g.lineTo(W / 2, 4); g.stroke();
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
}

// lumpy half-sphere clump, base at y 0, radius 1, top 1
function clumpGeo(seed = 3) {
  const g = new SphereGeometry(1, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2), p = g.attributes.position, r = rnd(seed);
  const bump = Array.from({ length: 9 }, () => 0.82 + r() * 0.3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), j = Math.round(((a + Math.PI) / (Math.PI * 2)) * 9) % 9;
    const k = y > 0.98 ? 1 : bump[j]; p.setX(i, x * k); p.setZ(i, z * k); p.setY(i, y * (0.9 + 0.1 * k));
  }
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i) * 1.2);
  g.computeVertexNormals(); return g;
}

export const VARIETY = { pink: 0, mix: 1, orange: 2, caladium: 3, ivy: 4 };

// list items: { x, z, y, yaw, s:[sx,sy,sz], v: VARIETY.*, col? }  -> array of meshes
export function plantMeshes(list, cannas = []) {
  const out = [], geo = clumpGeo();
  const mats = [
    matTex({ leaf: [70, 112, 48], blooms: [[[236, 84, 150], 5], [[222, 52, 112], 3], [[248, 150, 196], 2]], count: 300, seed: 11 }),
    matTex({ leaf: [72, 110, 52], blooms: [[[246, 244, 240], 4], [[196, 150, 222], 3], [[236, 84, 150], 1]], count: 280, seed: 12 }),
    matTex({ leaf: [66, 106, 44], blooms: [[[244, 112, 52], 5], [[226, 54, 44], 3], [[250, 160, 80], 2]], count: 290, seed: 13 }),
    caladiumTex(),
    matTex({ leaf: [44, 78, 36], count: 0, seed: 14 }),
  ].map((map) => new MeshStandardMaterial({ map, roughness: 0.88 }));
  for (let v = 0; v < mats.length; v++) {
    const l = list.filter((t) => (t.v ?? 0) === v);
    if (l.length) out.push(instances(geo, mats[v], l, { cast: false, color: l.some((t) => t.col != null) }));
  }
  if (cannas.length) {
    const blade = mergeParts([0, 1, 2, 3, 4, 5].map((k) => [new PlaneGeometry(0.2, 0.52).translate(0, 0.26, 0).rotateX(0.18 + (k % 2) * 0.16).rotateY(k * 1.047 + (k % 3) * 0.3), null]));
    out.push(instances(blade, new MeshStandardMaterial({ map: cannaTex(), alphaTest: 0.5, side: DoubleSide, roughness: 0.75 }), cannas, { cast: false }));
  }
  return out;
}
