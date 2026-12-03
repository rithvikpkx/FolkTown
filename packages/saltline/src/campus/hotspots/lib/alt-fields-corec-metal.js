// alt/fields-corec: procedural ribbed metal panel (pre-engineered metal buildings: TREC walls/roof, Hull band complex).
// Generated in code: no free photo texture matched the crisp vertical rib rhythm seen on the Hull photo (purdue.edu/bands, 003)
// and the TREC ortho/aerial. Canvas colour map + matching normal map, vertical ribs (vary along u), seamless in u and v.
// ribMat(color, { ribs, minor, rough, metal }) -> MeshStandardMaterial; tile = 1 texture unit, use su = ribs / spacing per metre
// (e.g. 4 ribs per tile at 0.3 m -> su = 1 / 1.2).
import { CanvasTexture, RepeatWrapping, SRGBColorSpace, LinearSRGBColorSpace } from 'three';
import { std } from './common.js';

const cache = new Map();
function tex(ribs, minor, normal) {
  const key = `${ribs}|${minor}|${normal}`; if (cache.has(key)) return cache.get(key);
  const W = 256, H = 64, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const pitch = W / ribs;
  if (normal) {
    g.fillStyle = 'rgb(128,128,255)'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < ribs; i++) {
      const x = i * pitch; // trapezoid rib: rising flank (normal points -u), flat crown, falling flank (+u)
      g.fillStyle = 'rgb(40,128,215)'; g.fillRect(x, 0, 3, H); g.fillStyle = 'rgb(128,128,255)'; g.fillRect(x + 3, 0, 4, H); g.fillStyle = 'rgb(216,128,215)'; g.fillRect(x + 7, 0, 3, H);
      for (let k = 1; k <= minor; k++) { const xm = x + 10 + ((pitch - 10) * k) / (minor + 1); g.fillStyle = 'rgb(100,128,250)'; g.fillRect(xm - 1, 0, 1, H); g.fillStyle = 'rgb(156,128,250)'; g.fillRect(xm, 0, 1, H); }
    }
  } else {
    g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < ribs; i++) {
      const x = i * pitch;
      g.fillStyle = '#f4f4f4'; g.fillRect(x, 0, 3, H); g.fillStyle = '#e8e8e8'; g.fillRect(x + 3, 0, 4, H); g.fillStyle = '#a9a9a9'; g.fillRect(x + 7, 0, 3, H);
      for (let k = 1; k <= minor; k++) { const xm = x + 10 + ((pitch - 10) * k) / (minor + 1); g.fillStyle = '#cbcbcb'; g.fillRect(xm, 0, 1, H); }
    }
    // faint weathering streaks
    for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(0,0,0,${0.015 + Math.random() * 0.02})`; g.fillRect(Math.random() * W, 0, 1 + Math.random() * 3, H); }
  }
  const t = new CanvasTexture(c); t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 8; t.colorSpace = normal ? LinearSRGBColorSpace : SRGBColorSpace;
  cache.set(key, t); return t;
}
export function ribMat(color, { ribs = 4, minor = 2, rough = 0.5, metal = 0.35, ns = 0.8, ...o } = {}) {
  const m = std({ map: tex(ribs, minor, false), normalMap: tex(ribs, minor, true), color, roughness: rough, metalness: metal, ...o });
  m.normalScale.set(ns, ns); return m;
}
