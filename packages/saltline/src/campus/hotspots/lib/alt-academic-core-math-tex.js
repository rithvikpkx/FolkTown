// Canvas textures for the Mathematical Sciences Building (math.js, alt/academic-core H8). Lives in lib/ so the hotspot glob skips it.
// All return null without a DOM (node harness), so materials fall back to their flat colour.
import { cv, ctex, hasDOM } from './g3-southwest-kit.js';
import { rng } from './common.js';

const speckle = (g, w, h, n, cols, r, seed) => {
  for (let i = 0; i < n; i++) { g.fillStyle = cols[Math.floor(r() * cols.length)]; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); }
  void seed;
};

// precast soffit panels under the canopy and the undercroft: light concrete, transverse joints every half tile (tile = 6.1 m, joints 3.05 m)
export function soffitTexture() {
  if (!hasDOM) return null;
  const c = cv(256, 512), g = c.getContext('2d'), r = rng(11);
  g.fillStyle = '#d6d3cc'; g.fillRect(0, 0, 256, 512);
  speckle(g, 256, 512, 2600, ['#cbc8c0', '#dedbd4', '#c4c0b8'], r);
  for (const y of [0, 256]) { g.fillStyle = '#8f8b84'; g.fillRect(0, y - 2, 256, 4); g.fillStyle = '#e6e3dc'; g.fillRect(0, y + 2, 256, 1); }
  const t = ctex(c); return t;
}

// penthouse louvre panel: grey aluminium slats in a frame
export function louvreTexture() {
  if (!hasDOM) return null;
  const c = cv(256, 256), g = c.getContext('2d');
  g.fillStyle = '#7d8183'; g.fillRect(0, 0, 256, 256);
  for (let y = 10; y < 246; y += 9) { g.fillStyle = '#a3a7a8'; g.fillRect(10, y, 236, 4); g.fillStyle = '#55595b'; g.fillRect(10, y + 4, 236, 3); }
  g.strokeStyle = '#b8bbbb'; g.lineWidth = 10; g.strokeRect(5, 5, 246, 246);
  return ctex(c);
}

// plaza concrete: 3 m tile with tooled joints at 0 and 1.5 m both ways (uv = metres / 3)
export function paveTexture() {
  if (!hasDOM) return null;
  const c = cv(512, 512), g = c.getContext('2d'), r = rng(23);
  g.fillStyle = '#c9c4ba'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4; i++) { // slab-to-slab tone shifts
    const x = (i % 2) * 256, y = Math.floor(i / 2) * 256; g.fillStyle = `rgba(${i % 2 ? 120 : 255},${i % 2 ? 115 : 250},${i % 2 ? 105 : 240},0.06)`; g.fillRect(x, y, 256, 256);
  }
  speckle(g, 512, 512, 9000, ['#bdb8ae', '#d4cfc5', '#b3aea4', '#dad6cd'], r);
  for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(90,85,78,0.05)'; g.beginPath(); g.arc(r() * 512, r() * 512, 6 + r() * 30, 0, 6.283); g.fill(); }
  g.fillStyle = '#8a857c';
  for (const p of [0, 256]) { g.fillRect(p - 1.5, 0, 3, 512); g.fillRect(0, p - 1.5, 512, 3); }
  return ctex(c);
}

// undercroft paving: dark red brick pavers in running bond, 0.2 x 0.1 m (uv = metres / 2)
export function paverTexture() {
  if (!hasDOM) return null;
  const c = cv(512, 512), g = c.getContext('2d'), r = rng(37);
  g.fillStyle = '#4e4039'; g.fillRect(0, 0, 512, 512);
  const bw = 51.2, bh = 25.6, cols = ['#6e392d', '#7a4133', '#663429', '#83493a', '#5f3027', '#744032'];
  for (let row = 0; row < 20; row++) {
    const off = row % 2 ? bw / 2 : 0;
    for (let k = -1; k < 11; k++) {
      const x = k * bw + off; g.fillStyle = cols[Math.floor(r() * cols.length)];
      g.fillRect(x + 1.5, row * bh + 1.5, bw - 3, bh - 3);
    }
  }
  speckle(g, 512, 512, 3000, ['rgba(30,20,15,0.25)', 'rgba(160,120,100,0.15)'], r);
  return ctex(c);
}
