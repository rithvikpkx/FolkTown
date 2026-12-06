// Opt-in KTX2 textures (team world, trial): ?ktx2=1 loads a GPU-compressed .ktx2 copy of a texture instead of its jpg/png/webp
// when tools/alt-world-ktx2.mjs has encoded one (listed in ktx2-manifest.json, files under public/ktx2/<same path>.ktx2).
// Without ?ktx2=1, or for a file not in the manifest, loadTex is exactly `new TextureLoader().load(url)`.
//
// Why: a 2048² jpg costs 21 MB of GPU memory (RGBA8 + mips) and a 40-100 ms texImage + mip generation on the main thread.
// The KTX2 copy (ETC1S for colour, UASTC for normal / roughness maps, mips prebuilt) transcodes in KTX2Loader's workers to
// BC1/BC3/BC7 (or ETC2/ASTC) at 0.5-1 B/px and uploads with compressedTexImage2D.
//
// The texture is returned synchronously, like TextureLoader's: a CompressedTexture that gets its mips when the transcode is
// done (three skips it until then, as it skips an image that has not loaded). Compressed uploads ignore flipY, so a file is
// encoded in the orientation its caller uploads with (manifest `f`: 1 = flipped, as TextureLoader's default flipY = true);
// a caller with a different flipY gets the jpg. If the KTX2 path fails (no transcoder support, missing file), the same texture
// object falls back to the jpg as a plain image texture.
import { CompressedTexture, LinearMipmapLinearFilter, TextureLoader } from 'three';
import MANIFEST from './ktx2-manifest.json';

const BASE = (import.meta.env && import.meta.env.BASE_URL) || '/';
const ON = (() => { try { return new URLSearchParams(location.search).get('ktx2') === '1'; } catch { return false; } })();
const files = MANIFEST.files || {};
const texLoader = new TextureLoader();
const stats = { on: ON, files: Object.keys(files).length, hit: 0, done: 0, fetched: 0, failed: 0, miss: [], ms: 0, bytes: 0 };
if (ON && typeof window !== 'undefined') window.__ktx2 = stats;

let loaderP = null;
// KTX2Loader needs the renderer (detectSupport picks the transcode target); the world may ask for textures before boot has
// published it, so wait for window.__G.renderer
function ktxLoader() {
  if (loaderP) return loaderP;
  loaderP = (async () => {
    const [{ KTX2Loader }] = await Promise.all([import('three/examples/jsm/loaders/KTX2Loader.js')]);
    let r = null;
    for (let i = 0; i < 600 && !(r = typeof window !== 'undefined' && window.__G && window.__G.renderer); i++) await new Promise((res) => setTimeout(res, 50));
    if (!r) throw new Error('no renderer');
    const L = new KTX2Loader().setTranscoderPath(BASE + 'basis/').setWorkerLimit(4);
    L.detectSupport(r);
    return L;
  })();
  return loaderP;
}

// One entry per file: the transcode runs once and every texture asking for it (and every clone of one, made before or
// after the transcode lands) shares the transcoded Source. three keeps one GL texture per (source, sampler params), so a
// file used by many materials is uploaded once, as the jpg path's shared image is after prewarm's dedupe.
const entries = new Map();
function fill(t, ct) {
  t.source = ct.source; t.mipmaps = ct.mipmaps;
  if (ct.isCompressedTexture) { t.format = ct.format; t.type = ct.type; t.minFilter = ct.minFilter; t.generateMipmaps = false; t.premultiplyAlpha = false; }
  else { t.isCompressedTexture = false; t.flipY = ct.flipY; t.generateMipmaps = true; t.minFilter = LinearMipmapLinearFilter; }
  t.version++; // not needsUpdate: that would bump the shared source and re-upload it once per texture
}
class KtxTexture extends CompressedTexture {
  copy(src) {
    super.copy(src);
    const k = (this._ktx = src._ktx);
    if (k && !k.ct) k.list.push(this);
    return this;
  }
}
function entry(rel, url, flipY) {
  let k = entries.get(rel);
  if (k) return k;
  k = { list: [], ct: null };
  entries.set(rel, k);
  const t0 = performance.now();
  const land = (ct) => { k.ct = ct; for (const t of k.list) fill(t, ct); stats.done += k.list.length; k.list = []; };
  ktxLoader().then((L) => L.loadAsync(BASE + 'ktx2/' + rel.replace(/\.(jpe?g|png|webp)$/i, '.ktx2'))).then((ct) => {
    stats.fetched++; stats.ms += performance.now() - t0; stats.bytes += ct.mipmaps.reduce((a, m) => a + (m.data ? m.data.byteLength : 0), 0);
    land(ct);
  }).catch((err) => {
    // fall back to the original file, as a plain image texture on the same texture objects
    stats.failed++; if (stats.failed < 5) console.warn('[ktx2] fallback', rel, err && err.message);
    texLoader.load(url, (jt) => { jt.flipY = flipY; land(jt); });
  });
  return k;
}

/** a texture for `url` (BASE-relative or absolute path), from its .ktx2 copy when ?ktx2=1 and one exists */
export function loadTex(url, { flipY = true } = {}) {
  if (!ON) return texLoader.load(url);
  const rel = url.startsWith(BASE) ? url.slice(BASE.length) : url.replace(/^\//, '');
  const e = files[rel];
  if (!e || !!e.f !== !!flipY) { if (stats.miss.length < 400 && !stats.miss.some((m) => m.u === rel)) stats.miss.push({ u: rel, f: flipY ? 1 : 0 }); return texLoader.load(url); }
  stats.hit++;
  const k = entry(rel, url, flipY);
  const t = new KtxTexture([], 0, 0);
  t.name = rel; t._ktx = k;
  if (k.ct) { fill(t, k.ct); stats.done++; } else k.list.push(t);
  return t;
}
