// Context-tier texture array: 8 ambientCG PBR layers (public/campus/ctx/facade-albedo.jpg + facade-nrm.jpg, packed by
// tools/alt-context/pack-facade-tex.py) as two WebGL2 DataArrayTextures shared by every medium/low-tier building.
// Layer order, physical tile size (metres) and linear mean albedo (the per-building tint replaces the mean, keeping the texture's
// variation) must match the packer.
import { DataArrayTexture, LinearMipmapLinearFilter, LinearFilter, RepeatWrapping, SRGBColorSpace, NoColorSpace } from 'three';

export const LAYERS = {
  brickA: 0, brickB: 1, limestone: 2, precast: 3, siding: 4, metal: 5, shingle: 6, membrane: 7,
};
// [u metres, v metres] per texture tile
export const TILE = [[2.57, 1.29], [1.62, 1.62], [2.4, 2.4], [3, 3], [4, 2], [2.2, 2.2], [2.3, 2.3], [4, 4]];
export const MEAN = [[0.3371, 0.1639, 0.0982], [0.3461, 0.1676, 0.1093], [0.2588, 0.2569, 0.233], [0.482, 0.482, 0.482], [0.5797, 0.5262, 0.3466], [0.1966, 0.3775, 0.4443], [0.0375, 0.0405, 0.0375], [0.1128, 0.1059, 0.0953]];
export const ROUGH = [0.9, 0.9, 0.85, 0.8, 0.7, 0.45, 0.9, 0.9];
const N = 8, S = 1024;

function blank(perLayer) { // 1x1 per layer, linear bytes (NoColorSpace) so the tint/mean ratio is ~1 until the strips arrive
  const d = new Uint8Array(4 * N);
  for (let i = 0; i < N; i++) { const c = perLayer(i); d.set([c[0], c[1], c[2], 255], 4 * i); }
  const t = new DataArrayTexture(d, 1, 1, N);
  t.needsUpdate = true;
  return t;
}

function arrayFromImage(img, srgb) {
  const w = img.width, h = img.height, cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  const data = new Uint8Array(g.getImageData(0, 0, w, h).data.buffer);
  const t = new DataArrayTexture(data, w, w, Math.round(h / w));
  t.wrapS = t.wrapT = RepeatWrapping;
  t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8;
  t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace;
  t.needsUpdate = true;
  return t;
}

let cache = null;
/** { albedo, normal } DataArrayTextures; start as 1x1 placeholders and are swapped in place when the strips load. */
export function facadeTextures(base = import.meta.env.BASE_URL + 'campus/ctx/') {
  if (cache) return cache;
  cache = { albedo: blank((i) => MEAN[i].map((v) => Math.round(v * 255))), normal: blank(() => [128, 128, 230]), ready: null, size: S };
  const load = (url) => new Promise((ok, no) => { const im = new Image(); im.decoding = 'async'; im.onload = () => ok(im); im.onerror = no; im.src = url; });
  cache.ready = Promise.all([load(base + 'facade-albedo.jpg'), load(base + 'facade-nrm.jpg')]).then(([a, n]) => {
    const A = arrayFromImage(a, true), B = arrayFromImage(n, false);
    for (const [dst, src] of [[cache.albedo, A], [cache.normal, B]]) {
      dst.dispose(); // size changes from the 1x1 placeholder: free the immutable GL storage so it is re-allocated
      dst.image = src.image; dst.wrapS = dst.wrapT = RepeatWrapping; dst.minFilter = src.minFilter; dst.magFilter = src.magFilter;
      dst.generateMipmaps = true; dst.anisotropy = 8; dst.colorSpace = src.colorSpace; dst.needsUpdate = true;
    }
    return cache;
  }).catch((e) => { console.warn('[ctx] facade textures failed', e); return cache; });
  return cache;
}
