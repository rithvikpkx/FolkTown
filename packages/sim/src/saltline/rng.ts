/**
 * Seeded randomness for the Saltline rules core.
 *
 * Every random draw that changes where an attack goes (spread, recoil kicks, the recoil wave
 * phase) comes from an `Rng` reseeded per command with `seed(matchSeed, playerId, seq)`, so client
 * prediction rolls exactly the values the server rolls. Purely cosmetic randomness (shell casings,
 * attack effects) stays in the game code.
 *
 * The generator is a counter hashed by a 32-bit integer mix (a SplitMix-style Weyl sequence). Its
 * state is one u32 and every step uses `Math.imul`, `^` and `>>>`, which ECMAScript specifies
 * exactly, so every engine produces the same sequence. Seeding and drawing never allocate.
 */

/** 2^32 / golden ratio: the Weyl-sequence increment (odd, so the counter visits every u32). */
const GAMMA = 0x9e3779b9;
/** 2^-32: maps a u32 onto [0, 1) exactly. */
const U32_TO_UNIT = 1 / 4294967296;

/**
 * A bijective 32-bit avalanche hash: two multiply-xorshift rounds (the `[16 21f0aaad 15 735a2d97
 * 15]` mix from Chris Wellons' hash-prospector). The input is coerced to int32; returns a u32.
 */
export function hash32(x: number): number {
  let h = Math.imul(x ^ (x >>> 16), 0x21f0aaad);
  h = Math.imul(h ^ (h >>> 15), 0x735a2d97);
  return (h ^ (h >>> 15)) >>> 0;
}

/** A small, fast, seeded generator. Reuse one instance and reseed it; it never allocates. */
export class Rng {
  /** The counter (u32). Exposed so tests and tools can save and restore a stream position. */
  state: number;

  constructor(state = 0) {
    this.state = state >>> 0;
  }

  /**
   * Reseeds from a match seed, a player id and a command sequence number (all coerced to 32-bit
   * integers), so each command draws an independent, reproducible stream. Returns `this`.
   */
  seed(matchSeed: number, playerId: number, seq: number): this {
    let h = hash32((matchSeed + 0x6a09e667) | 0);
    h = hash32(((h ^ playerId) + 0xbb67ae85) | 0);
    h = hash32(((h ^ seq) + 0x3c6ef372) | 0);
    this.state = h;
    return this;
  }

  /** The next value as a u32 integer. */
  u32(): number {
    this.state = (this.state + GAMMA) >>> 0;
    return hash32(this.state);
  }

  /** The next value in [0, 1), with 32 bits of resolution. */
  float(): number {
    return this.u32() * U32_TO_UNIT;
  }

  /** The next value in [lo, hi). */
  range(lo: number, hi: number): number {
    return lo + (hi - lo) * this.float();
  }

  /** The next integer in [0, n), for n up to 2^21. */
  int(n: number): number {
    return Math.floor(this.float() * n);
  }
}
