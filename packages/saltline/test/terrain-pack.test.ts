/**
 * The packed terrain heights (src/campus/terrain-pack.js, written by tools/terrain-pack.mjs): packing loses
 * nothing, and the packs in public/campus/hifi hold exactly their PNGs' heights.
 */
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import {
  checkPacks,
  decodePng,
  pngHeights,
  TERRAIN_DIR,
  writePacks,
} from '../../../tools/terrain-pack.mjs';
import { decodeRG16, heightsFromU16 } from '../src/campus/terrain.js';
import { isGzipped, packH16, unpackH16 } from '../src/campus/terrain-pack.js';

/** A small generator, so the "random" grids are the same on every run. */
function noise(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s;
  };
}

function grid(nx: number, nz: number, at: (x: number, y: number) => number): Uint16Array {
  const out = new Uint16Array(nx * nz);
  for (let y = 0; y < nz; y++) for (let x = 0; x < nx; x++) out[y * nx + x] = at(x, y);
  return out;
}

describe('packing 16-bit heights', () => {
  it('gives back exactly what went in, whatever the grid', () => {
    const rnd = noise(7);
    const cases: [string, number, number, Uint16Array][] = [
      ['one height', 1, 1, Uint16Array.of(40_000)],
      ['one row', 9, 1, grid(9, 1, (x) => x * 7000)],
      ['one column', 1, 9, grid(1, 9, (_x, y) => 65_535 - y * 8000)],
      ['a slope', 40, 30, grid(40, 30, (x, y) => 20_000 + 13 * x + 29 * y)],
      ['noise over the whole range', 37, 23, grid(37, 23, () => rnd() & 0xffff)],
      // differences that wrap around 16 bits either way
      ['the extremes side by side', 8, 8, grid(8, 8, (x, y) => ((x + y) & 1 ? 65_535 : 0))],
      ['all zero', 5, 4, new Uint16Array(20)],
    ];
    for (const [name, nx, nz, values] of cases) {
      const packed = packH16(values, nx, nz);
      expect(packed.length, name).toBe(12 + 2 * nx * nz);
      expect(unpackH16(packed, nx, nz), name).toEqual(values);
    }
  });

  it('stores a smooth surface as small numbers, which is what makes it compress', () => {
    const slope = grid(200, 200, (x, y) => 10_000 + 3 * x + 5 * y);
    const packed = packH16(slope, 200, 200);
    // past the first row and column a plane is predicted exactly: every difference is 0
    expect(packed.subarray(12).filter((b) => b !== 0).length).toBeLessThan(2 * 2 * 200);
    expect(gzipSync(packed).length).toBeLessThan(gzipSync(Buffer.from(slope.buffer)).length / 5);
  });

  it('refuses bytes that are not a pack of the grid asked for', () => {
    const packed = packH16(
      grid(4, 3, (x) => x),
      4,
      3,
    );
    expect(() => unpackH16(packed, 3, 4)).toThrow(/4 x 3 .* not 3 x 4/);
    expect(() => unpackH16(packed.subarray(0, 20), 4, 3)).toThrow(/not 4 x 3/);
    expect(() =>
      unpackH16(
        Uint8Array.from(packed, (b, i) => (i === 0 ? 0 : b)),
        4,
        3,
      ),
    ).toThrow(/not packed terrain/);
    expect(() => unpackH16(new Uint8Array(3), 4, 3)).toThrow(/not packed terrain/);
    expect(() => packH16(new Uint16Array(5), 4, 3)).toThrow(/5 heights for a 4 x 3 grid/);
    expect(isGzipped(gzipSync(packed))).toBe(true);
    expect(isGzipped(packed)).toBe(false);
  });
});

describe('the packs the site serves', () => {
  const meta = JSON.parse(readFileSync(join(TERRAIN_DIR, 'terrain.json'), 'utf8'));

  it('hold exactly the heights of their PNGs (run `node tools/terrain-pack.mjs` if this fails)', () => {
    expect(meta.levels.map((l: { pack?: string }) => l.pack)).toEqual([
      'terrain-rg16.h16.gz',
      'terrain-ring-rg16.h16.gz',
    ]);
    expect(checkPacks()).toEqual([]);
  });

  it('give the page the same Float32 heights the PNG gives it, in fewer bytes', () => {
    for (const level of meta.levels) {
      const png = readFileSync(join(TERRAIN_DIR, level.file));
      const pack = readFileSync(join(TERRAIN_DIR, level.pack));
      const { data, channels } = decodePng(png);
      const fromPng = decodeRG16(data, level, channels);
      const fromPack = heightsFromU16(unpackH16(gunzipSync(pack), level.nx, level.nz), level);
      expect(fromPack.length).toBe(fromPng.length);
      let differ = 0;
      for (let i = 0; i < fromPng.length; i++) if (fromPng[i] !== fromPack[i]) differ++;
      expect(differ, level.file).toBe(0);
      expect(pack.length).toBeLessThan(png.length * 0.75);
    }
  });

  it('are caught when a PNG changes and its pack does not, and written again by the tool', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ft-terrain-pack-'));
    try {
      const ring = meta.levels[1];
      const small = { ...ring, levels: undefined };
      copyFileSync(join(TERRAIN_DIR, ring.file), join(dir, ring.file));
      const text = `{\n "blend": 60,\n "levels": [\n  {\n   "nx": ${ring.nx},\n   "nz": ${ring.nz},\n   "dx": 12.0,\n   "file": "${ring.file}"\n  }\n ]\n}\n`;
      writeFileSync(join(dir, 'terrain.json'), text);
      expect(checkPacks(dir)).toEqual([`${ring.file} has no pack in terrain.json`]);

      expect(writePacks(dir)).toHaveLength(1);
      expect(checkPacks(dir)).toEqual([]);
      // only the pack's name was added: the rest of the file is as its own tool wrote it
      expect(readFileSync(join(dir, 'terrain.json'), 'utf8')).toBe(
        text.replace(
          `"file": "${ring.file}"`,
          `"file": "${ring.file}",\n   "pack": "${ring.pack}"`,
        ),
      );
      writePacks(dir); // again: nothing piles up
      expect(readFileSync(join(dir, 'terrain.json'), 'utf8').match(/"pack"/g)).toHaveLength(1);

      // a pack of other heights (as after the PNG was baked again)
      const heights = pngHeights(join(dir, ring.file), small);
      heights[1234] ^= 1;
      writeFileSync(join(dir, ring.pack), gzipSync(packH16(heights, ring.nx, ring.nz)));
      expect(checkPacks(dir)).toEqual([`${ring.pack} does not hold the heights of ${ring.file}`]);
      writeFileSync(join(dir, ring.pack), 'not a pack');
      expect(checkPacks(dir)[0]).toMatch(new RegExp(`^${ring.pack.replaceAll('.', '\\.')}: `));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
