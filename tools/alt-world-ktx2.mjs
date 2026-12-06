// KTX2 encoder for the ?ktx2=1 trial (team world). Usage:
//   node tools/alt-world-ktx2.mjs <list.json>      list: [{ "u": "campus/walk/dirt-albedo.jpg", "f": 1 }, ...] (public/-relative;
//                                                  f: 1 = the caller uploads with flipY = true, so the file is encoded flipped)
// Writes public/ktx2/<u>.ktx2 and src/campus/hifi/ktx2-manifest.json (merged). Needs basisu (brew install basis_universal).
// Colour maps: ETC1S (BasisLZ) with sRGB mips. Normal maps: UASTC + zstd, linear, renormalised mips. Roughness / AO / other data
// maps: UASTC + zstd, linear. Sizes that are not multiples of 4 are resized to the nearest multiple (box filter, via magick).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const pub = join(root, 'packages/saltline/public/');
const manPath = join(root, 'packages/saltline/src/campus/hifi/ktx2-manifest.json');
const tmp = join(root, '.scratch/ktx-tmp/');
mkdirSync(tmp, { recursive: true });
const list = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const man = existsSync(manPath) ? JSON.parse(readFileSync(manPath, 'utf8')) : { files: {} };
man.files ||= {};
const isNormal = (u) => /(^|[-_/])(n|nrm|normal|nor)(\.|[-_])|[-_]n\.(jpe?g|png|webp)$|normal/i.test(u.split('/').pop());
const isData = (u) => /(rough|rgh|_r\.|-r\.|ao\.|-ao|_ao|metal|height|disp|mask)/i.test(u.split('/').pop());
const sh = (cmd, args) => execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
let n = 0;
for (const { u, f } of list) {
  const src = join(pub, u);
  if (!existsSync(src)) { console.log('skip (missing)', u); continue; }
  const out = join(pub, 'ktx2', u.replace(/\.(jpe?g|png|webp)$/i, '.ktx2'));
  mkdirSync(dirname(out), { recursive: true });
  const [w, h] = sh('magick', ['identify', '-format', '%w %h', src + '[0]']).trim().split(' ').map(Number);
  const W = Math.max(4, Math.round(w / 4) * 4), H = Math.max(4, Math.round(h / 4) * 4);
  let input = src;
  if (W !== w || H !== h || /\.webp$/i.test(u)) { input = join(tmp, 'in-' + n + '.png'); sh('magick', [src + '[0]', ...(W !== w || H !== h ? ['-filter', 'Box', '-resize', `${W}x${H}!`] : []), input]); }
  const normal = isNormal(u), data = !normal && isData(u);
  const args = normal ? ['-uastc', '-quality', '75', '-effort', '3', '-linear', '-normal_map', '-mipmap', '-mip_linear', '-mip_renorm', '-ktx2_zstandard_level', '18']
    : data ? ['-uastc', '-quality', '75', '-effort', '3', '-linear', '-mipmap', '-mip_linear', '-ktx2_zstandard_level', '18']
      : ['-etc1s', '-quality', '90', '-effort', '4', '-srgb', '-mipmap', '-mip_srgb'];
  if (f) args.push('-y_flip');
  const t0 = Date.now();
  sh('basisu', [...args, '-ktx2', '-file', input, '-output_file', out]);
  const kb = statSync(out).size, sb = statSync(src).size;
  man.files[u] = { f: f ? 1 : 0, c: normal ? 'uastc-n' : data ? 'uastc' : 'etc1s', w: W, h: H, kb: Math.round(kb / 1024), srcKb: Math.round(sb / 1024) };
  n++;
  console.log(`${u} ${w}x${h}${W !== w || H !== h ? ' -> ' + W + 'x' + H : ''} ${man.files[u].c} ${Math.round(sb / 1024)} KB -> ${Math.round(kb / 1024)} KB ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  writeFileSync(manPath, JSON.stringify(man, null, 1) + '\n');
}
console.log('encoded', n, 'manifest', Object.keys(man.files).length);
