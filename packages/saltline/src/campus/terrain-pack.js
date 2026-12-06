/**
 * The terrain's heights, packed smaller than the PNG holds them, with nothing lost.
 *
 * `terrain-rg16.png` keeps each 16-bit height in a pixel's red and green bytes, and a PNG predicts each byte on
 * its own. Here each height is predicted from its three neighbours (left + up - upper left, the plane through
 * them), the difference is stored as a zigzag 16-bit number, and the low bytes and the high bytes are kept apart,
 * so gzip sees long runs of small numbers. The campus grid goes from 4.9 MB to 3.1 MB.
 *
 * tools/terrain-pack.mjs writes `<name>.h16.gz` (this payload, gzipped) beside each PNG and names it in
 * terrain.json (`pack`); the PNG stays, as the source and for the tools that read it. `pnpm test` and the site's
 * build fail if a pack does not unpack to exactly its PNG's heights.
 *
 * Payload: "FTH1", nx and nz as little-endian uint32, then nx * nz low bytes and nx * nz high bytes.
 */

const MAGIC = [0x46, 0x54, 0x48, 0x31]; // "FTH1"
const HEADER = 12;

/**
 * What a height is predicted to be from the ones before it in its row and the row above.
 *
 * @param {Uint16Array} v
 * @param {number} i
 * @param {number} x
 * @param {number} y
 * @param {number} nx
 */
function predicted(v, i, x, y, nx) {
  if (x === 0) return y === 0 ? 0 : v[i - nx];
  if (y === 0) return v[i - 1];
  return (v[i - 1] + v[i - nx] - v[i - nx - 1]) & 0xffff;
}

/**
 * @param {Uint16Array} values  nz rows of nx heights
 * @param {number} nx
 * @param {number} nz
 * @returns {Uint8Array}
 */
export function packH16(values, nx, nz) {
  const n = nx * nz;
  if (values.length !== n) throw new Error(`${values.length} heights for a ${nx} x ${nz} grid`);
  const out = new Uint8Array(HEADER + 2 * n);
  out.set(MAGIC, 0);
  const view = new DataView(out.buffer);
  view.setUint32(4, nx, true);
  view.setUint32(8, nz, true);
  for (let y = 0, i = 0; y < nz; y++) {
    for (let x = 0; x < nx; x++, i++) {
      // the difference as a signed 16-bit number, then zigzag: 0, -1, 1, -2 … become 0, 1, 2, 3 …
      const d = ((values[i] - predicted(values, i, x, y, nx) + 0x8000) & 0xffff) - 0x8000;
      const z = ((d << 1) ^ (d >> 15)) & 0xffff;
      out[HEADER + i] = z & 0xff;
      out[HEADER + n + i] = z >> 8;
    }
  }
  return out;
}

/**
 * @param {Uint8Array} bytes  a payload from `packH16` (not gzipped)
 * @param {number} nx  the grid the caller expects
 * @param {number} nz
 * @returns {Uint16Array}
 */
export function unpackH16(bytes, nx, nz) {
  const n = nx * nz;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < HEADER || MAGIC.some((b, k) => bytes[k] !== b)) {
    throw new Error('not packed terrain heights');
  }
  if (
    view.getUint32(4, true) !== nx ||
    view.getUint32(8, true) !== nz ||
    bytes.length !== HEADER + 2 * n
  ) {
    throw new Error(
      `packed heights are ${view.getUint32(4, true)} x ${view.getUint32(8, true)} (${bytes.length} bytes), not ${nx} x ${nz}`,
    );
  }
  const values = new Uint16Array(n);
  for (let y = 0, i = 0; y < nz; y++) {
    for (let x = 0; x < nx; x++, i++) {
      const z = bytes[HEADER + i] | (bytes[HEADER + n + i] << 8);
      const d = (z >>> 1) ^ -(z & 1);
      values[i] = (predicted(values, i, x, y, nx) + d) & 0xffff;
    }
  }
  return values;
}

/** Whether `bytes` start as a gzip file does. A host may also send a .gz file already unzipped. */
export function isGzipped(bytes) {
  return bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
}
