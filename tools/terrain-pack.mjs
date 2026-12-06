#!/usr/bin/env node
// Packs the terrain's heights for the page (packages/saltline/src/campus/terrain-pack.js): beside each level's PNG
// in public/campus/hifi it writes <name>.h16.gz, the same heights a third smaller, and names it in terrain.json.
//
//   node tools/terrain-pack.mjs            write the packs and terrain.json's `pack` entries
//   node tools/terrain-pack.mjs --check    exit 1 unless every level has a pack that unpacks to exactly its PNG
//
// Run it after the terrain PNGs change (packages/map-tools/src/alt-bake-terrain.py writes them). The check runs in
// `pnpm test` and in the site's build, so a pack that is out of step with its PNG is never served.
import { readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync, gzipSync, inflateSync } from 'node:zlib';
import { packH16, unpackH16 } from '../packages/saltline/src/campus/terrain-pack.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const TERRAIN_DIR = join(ROOT, 'packages/saltline/public/campus/hifi');

/** An 8-bit, non-interlaced RGB or RGBA PNG as `{ width, height, channels, data }`. */
export function decodePng(buf) {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('not a PNG');
  let at = 8;
  let width = 0;
  let height = 0;
  let channels = 0;
  const idat = [];
  while (at < buf.length) {
    const size = buf.readUInt32BE(at);
    const type = buf.toString('latin1', at + 4, at + 8);
    const data = buf.subarray(at + 8, at + 8 + size);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      channels = { 2: 3, 6: 4 }[data[9]] ?? 0;
      if (data[8] !== 8 || !channels || data[12] !== 0) {
        throw new Error('the terrain PNG has to be 8-bit RGB or RGBA, not interlaced');
      }
    } else if (type === 'IDAT') idat.push(data);
    at += 12 + size;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  const out = new Uint8Array(height * stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const src = y * (stride + 1) + 1;
    const dst = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? out[dst + x - channels] : 0;
      const b = y ? out[dst + x - stride] : 0;
      const c = x >= channels && y ? out[dst + x - stride - channels] : 0;
      let add = 0;
      if (filter === 1) add = a;
      else if (filter === 2) add = b;
      else if (filter === 3) add = (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        add = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      out[dst + x] = (raw[src + x] + add) & 255;
    }
  }
  return { width, height, channels, data: out };
}

/** The 16-bit heights a level's PNG holds (red is the high byte, green the low one). */
export function pngHeights(file, level) {
  const png = decodePng(readFileSync(file));
  if (png.width !== level.nx || png.height !== level.nz) {
    throw new Error(
      `${file} is ${png.width} x ${png.height}, and terrain.json says ${level.nx} x ${level.nz}`,
    );
  }
  const values = new Uint16Array(level.nx * level.nz);
  for (let i = 0; i < values.length; i++) {
    values[i] = (png.data[i * png.channels] << 8) | png.data[i * png.channels + 1];
  }
  return values;
}

const packName = (file) => file.replace(/\.png$/, '.h16.gz');

/** terrain.json's levels (a file without `levels` is one level, as the page reads it). */
function levelsOf(meta) {
  return meta.levels?.length ? meta.levels : [meta];
}

/**
 * Checks every level's pack against its PNG. Resolves to the problems found, none when all is in step.
 *
 * @returns {string[]}
 */
export function checkPacks(dir = TERRAIN_DIR) {
  const meta = JSON.parse(readFileSync(join(dir, 'terrain.json'), 'utf8'));
  const problems = [];
  for (const level of levelsOf(meta)) {
    const file = level.file || 'terrain-rg16.png';
    if (!level.pack) {
      problems.push(`${file} has no pack in terrain.json`);
      continue;
    }
    try {
      const want = pngHeights(join(dir, file), level);
      const got = unpackH16(gunzipSync(readFileSync(join(dir, level.pack))), level.nx, level.nz);
      if (want.length !== got.length || want.some((v, i) => v !== got[i])) {
        problems.push(`${level.pack} does not hold the heights of ${file}`);
      }
    } catch (e) {
      problems.push(`${level.pack}: ${e.message}`);
    }
  }
  return problems;
}

/**
 * Writes every level's pack and names it in terrain.json, beside the level's `file`. The rest of terrain.json is
 * left as it is written (another tool writes it). Resolves to a line for each pack.
 */
export function writePacks(dir = TERRAIN_DIR) {
  const file = join(dir, 'terrain.json');
  let text = readFileSync(file, 'utf8');
  const lines = [];
  for (const level of levelsOf(JSON.parse(text))) {
    if (!level.file)
      throw new Error('terrain.json has a level without a "file": name its PNG there first');
    const pack = packName(level.file);
    const packed = gzipSync(packH16(pngHeights(join(dir, level.file), level), level.nx, level.nz), {
      level: 9,
    });
    writeFileSync(join(dir, pack), packed);
    const entry = new RegExp(
      `(\\n([ \\t]*)"file": "${level.file.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}")(,\\s*"pack": "[^"]*")?`,
    );
    if (!entry.test(text))
      throw new Error(`terrain.json does not name ${level.file} the way this expects`);
    text = text.replace(entry, (_all, head, indent) => `${head},\n${indent}"pack": "${pack}"`);
    const before = readFileSync(join(dir, level.file)).length;
    lines.push(
      `${pack}: ${(packed.length / 1048576).toFixed(2)} MB (the PNG is ${(before / 1048576).toFixed(2)} MB)`,
    );
  }
  JSON.parse(text); // still JSON
  writeFileSync(file, text);
  return lines;
}

function main() {
  if (process.argv.includes('--check')) {
    const problems = checkPacks();
    for (const p of problems) console.error(`terrain-pack: ${p}`);
    if (problems.length) {
      console.error('terrain-pack: run `node tools/terrain-pack.mjs` and commit what it writes.');
      process.exit(1);
    }
    console.log("terrain-pack: every pack holds its PNG's heights");
    return;
  }
  for (const line of writePacks()) console.log(`terrain-pack: wrote ${line}`);
}

function startedDirectly() {
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (startedDirectly()) main();
