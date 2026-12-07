/**
 * Persistent device identity token and deterministic SHA-256 profile/student derivations
 * (`V-ID-001`, `V-ID-002`, `V-ID-006`).
 *
 * - Stores a 32-byte cryptographic random token as 43-char unpadded `base64url` under
 *   `localStorage['folktown.device']`.
 * - Computes exact FIPS 180-4 SHA-256 64-character lowercase hex digests synchronously in both
 *   browsers (including non-secure contexts) and headless Node tests with zero Node imports.
 * - Derives deterministic `#NNNN` leaderboard tags and immutable `00XXXXXXXX` 10-digit Folk
 *   University student numbers strictly from the token hash (never the raw token).
 */

export const DEVICE_TOKEN_STORAGE_KEY = 'folktown.device';
export const DEVICE_TOKEN_BYTES = 32;
export const DEVICE_TOKEN_LENGTH = 43;

const BASE64URL_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const DEVICE_TOKEN_REGEX = /^[A-Za-z0-9_-]{43}$/;
const TOKEN_HASH_HEX_REGEX = /^[0-9a-f]{64}$/;

// FIPS 180-4 SHA-256 round constants
const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

const SHA256_H0 = new Uint32Array([
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
]);

const UTF8_ENCODER = new TextEncoder();

let fallbackMemoryToken = null;

function rotr32(x, n) {
  return ((x >>> n) | (x << (32 - n))) >>> 0;
}

/**
 * Pure synchronous FIPS 180-4 SHA-256 over a `Uint8Array`, returning a 64-character lowercase
 * hexadecimal digest.
 */
function sha256HexFromBytes(message) {
  const len = message.length;
  const bitLenHi = Math.floor((len * 8) / 4_294_967_296) >>> 0;
  const bitLenLo = (len * 8) >>> 0;

  const paddedLen = (len + 9 + 63) & ~63;
  const padded = new Uint8Array(paddedLen);
  padded.set(message, 0);
  padded[len] = 0x80;

  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, bitLenHi, false);
  view.setUint32(paddedLen - 4, bitLenLo, false);

  const H = new Uint32Array(SHA256_H0);
  const W = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      W[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const w15 = W[i - 15];
      const w2 = W[i - 2];
      const s0 = rotr32(w15, 7) ^ rotr32(w15, 18) ^ (w15 >>> 3);
      const s1 = rotr32(w2, 17) ^ rotr32(w2, 19) ^ (w2 >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }

    let a = H[0];
    let b = H[1];
    let c = H[2];
    let d = H[3];
    let e = H[4];
    let f = H[5];
    let g = H[6];
    let h = H[7];

    for (let i = 0; i < 64; i++) {
      const S1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + W[i]) >>> 0;
      const S0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }

  let hex = '';
  for (let i = 0; i < 8; i++) {
    hex += H[i].toString(16).padStart(8, '0');
  }
  return hex;
}

/**
 * Encodes a `Uint8Array` as unpadded RFC 4648 §5 `base64url`.
 */
export function encodeBase64Url(bytes) {
  let out = '';
  const len = bytes.length;
  let i = 0;
  for (; i + 2 < len; i += 3) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
    out +=
      BASE64URL_ALPHABET[(n >>> 18) & 63] +
      BASE64URL_ALPHABET[(n >>> 12) & 63] +
      BASE64URL_ALPHABET[(n >>> 6) & 63] +
      BASE64URL_ALPHABET[n & 63];
  }
  const rem = len - i;
  if (rem === 1) {
    const n = bytes[i] << 16;
    out += BASE64URL_ALPHABET[(n >>> 18) & 63] + BASE64URL_ALPHABET[(n >>> 12) & 63];
  } else if (rem === 2) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8);
    out +=
      BASE64URL_ALPHABET[(n >>> 18) & 63] +
      BASE64URL_ALPHABET[(n >>> 12) & 63] +
      BASE64URL_ALPHABET[(n >>> 6) & 63];
  }
  return out;
}

/**
 * Returns `true` when `token` is a valid 43-character unpadded `base64url` 32-byte device token.
 */
export function isValidDeviceToken(token) {
  return typeof token === 'string' && DEVICE_TOKEN_REGEX.test(token);
}

/**
 * Generates a fresh 32-byte cryptographic device token encoded as 43-character `base64url`.
 */
export function generateDeviceToken(fillRandomBytes) {
  const bytes = new Uint8Array(DEVICE_TOKEN_BYTES);
  if (typeof fillRandomBytes === 'function') {
    fillRandomBytes(bytes);
  } else if (globalThis.crypto && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    throw new Error('Cryptographic random generator (crypto.getRandomValues) is unavailable');
  }
  return encodeBase64Url(bytes);
}

function resolveDefaultStorage() {
  try {
    if (typeof globalThis.localStorage !== 'undefined' && globalThis.localStorage !== null) {
      return globalThis.localStorage;
    }
  } catch {
    // Blocked storage (e.g. sandboxed iframe) falls back to in-memory token.
  }
  return null;
}

/**
 * Loads the persistent 43-character `base64url` device token from `folktown.device`, or creates
 * and stores one on first launch (`V-ID-001`).
 */
export function getOrCreateDeviceToken(storage = resolveDefaultStorage(), fillRandomBytes) {
  if (storage && typeof storage.getItem === 'function') {
    try {
      const existing = storage.getItem(DEVICE_TOKEN_STORAGE_KEY);
      if (isValidDeviceToken(existing)) {
        return existing;
      }
    } catch {
      // Fall through to fresh token creation.
    }

    const fresh = generateDeviceToken(fillRandomBytes);
    try {
      if (typeof storage.setItem === 'function') {
        storage.setItem(DEVICE_TOKEN_STORAGE_KEY, fresh);
      }
    } catch {
      // Storage quota/privacy error: still return the generated session token.
    }
    return fresh;
  }

  if (!isValidDeviceToken(fallbackMemoryToken)) {
    fallbackMemoryToken = generateDeviceToken(fillRandomBytes);
  }
  return fallbackMemoryToken;
}

/**
 * Computes the 64-character lowercase SHA-256 hex digest of a device token (`V-ID-001`).
 * The server stores only this hash, never the raw 43-character token.
 */
export function hashDeviceTokenHex(token) {
  if (typeof token !== 'string' || token.length === 0) {
    throw new TypeError('Device token must be a non-empty string');
  }
  return sha256HexFromBytes(UTF8_ENCODER.encode(token));
}

function normalizeTokenHashHex(tokenHashHex) {
  if (typeof tokenHashHex !== 'string') {
    throw new RangeError('Expected 64-character SHA-256 token hash hex string');
  }
  const normalized = tokenHashHex.trim().toLowerCase();
  if (!TOKEN_HASH_HEX_REGEX.test(normalized)) {
    throw new RangeError('Expected 64-character SHA-256 token hash hex string');
  }
  return normalized;
}

/**
 * Derives the deterministic 4-digit `"0000".."9999"` player tag from a 64-char SHA-256 token hash
 * (`V-ID-002`, e.g. `"Riley#4821"`).
 */
export function tagFromTokenHash(tokenHashHex) {
  const hash = normalizeTokenHashHex(tokenHashHex);
  const head32 = Number.parseInt(hash.slice(0, 8), 16) >>> 0;
  return String(head32 % 10_000).padStart(4, '0');
}

/**
 * Formats a display name with its `#NNNN` leaderboard/profile tag (`V-ID-002`).
 */
export function formatNameWithTag(name, tokenHashHex) {
  return `${name}#${tagFromTokenHash(tokenHashHex)}`;
}

/**
 * Derives the deterministic, immutable 10-digit Folk University student number (`"00"` + 8 digits)
 * from a 64-char SHA-256 token hash (`V-ID-006`, `V-ID-007`).
 */
export function studentNumberFromTokenHash(tokenHashHex) {
  const hash = normalizeTokenHashHex(tokenHashHex);
  const word64 = BigInt(`0x${hash.slice(8, 24)}`);
  const eightDigits = String(word64 % 100_000_000n).padStart(8, '0');
  return `00${eightDigits}`;
}
