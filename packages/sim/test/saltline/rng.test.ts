import { describe, expect, it } from 'vitest';
import { hash32, Rng } from '../../src/saltline/rng.ts';

function draws(r: Rng, n: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < n; i++) out.push(r.u32());
  return out;
}

describe('hash32', () => {
  it('returns pinned u32 values (any change breaks prediction against older servers)', () => {
    expect(hash32(0)).toBe(0);
    expect(hash32(1)).toBe(2261973619);
    expect(hash32(-1)).toBe(2578835075);
    expect(hash32(0x7fffffff)).toBe(1289417537);
    expect(hash32(0x80000000)).toBe(3770504306);
  });

  it('always returns an unsigned 32-bit integer', () => {
    for (const x of [0, 1, -1, 2 ** 31, 2 ** 32 - 1, 123456789, -987654321, 3.7, -0]) {
      const h = hash32(x);
      expect(Number.isInteger(h)).toBe(true);
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThan(2 ** 32);
    }
  });

  it('is a bijection on a sample (no collisions among 4096 consecutive inputs)', () => {
    const seen = new Set<number>();
    for (let i = 0; i < 4096; i++) seen.add(hash32(i));
    expect(seen.size).toBe(4096);
  });
});

describe('Rng', () => {
  it('produces a pinned stream for a pinned seed', () => {
    const r = new Rng().seed(12345, 3, 77);
    expect(r.state).toBe(217500749);
    expect(draws(r, 6)).toEqual([
      2952802889, 1412597929, 3588636229, 1273690873, 3487985154, 2517850717,
    ]);
  });

  it('gives the same stream for the same seed, whatever the generator did before', () => {
    const a = new Rng().seed(99, 5, 1000);
    const b = new Rng(0xdeadbeef);
    draws(b, 17);
    b.seed(99, 5, 1000);
    expect(draws(a, 32)).toEqual(draws(b, 32));
  });

  it('changes the stream when any of match seed, player id or sequence changes', () => {
    const base = draws(new Rng().seed(7, 2, 40), 4);
    expect(draws(new Rng().seed(8, 2, 40), 4)).not.toEqual(base);
    expect(draws(new Rng().seed(7, 3, 40), 4)).not.toEqual(base);
    expect(draws(new Rng().seed(7, 2, 41), 4)).not.toEqual(base);
    // Swapping player id and sequence must not collide either.
    expect(draws(new Rng().seed(7, 40, 2), 4)).not.toEqual(base);
  });

  it('gives distinct first draws across consecutive sequence numbers', () => {
    const r = new Rng();
    const firsts = new Set<number>();
    for (let seq = 0; seq < 2000; seq++) firsts.add(r.seed(1, 0, seq).u32());
    expect(firsts.size).toBe(2000);
  });

  it('coerces seeds to 32 bits (u32 sequence wrap-around is stable)', () => {
    expect(new Rng().seed(1, 0, 2 ** 32 + 5).state).toBe(new Rng().seed(1, 0, 5).state);
    expect(new Rng().seed(2 ** 32 - 1, 0, 0).state).toBe(new Rng().seed(-1, 0, 0).state);
  });

  it('resumes from a saved state', () => {
    const r = new Rng().seed(3, 1, 9);
    draws(r, 5);
    const saved = r.state;
    const next = draws(r, 8);
    const resumed = new Rng(saved);
    expect(draws(resumed, 8)).toEqual(next);
  });

  it('keeps float in [0, 1), range in [lo, hi) and int in [0, n)', () => {
    const r = new Rng().seed(42, 0, 0);
    let sum = 0;
    for (let i = 0; i < 20000; i++) {
      const f = r.float();
      expect(f).toBeGreaterThanOrEqual(0);
      expect(f).toBeLessThan(1);
      sum += f;
      const g = r.range(-2, 3);
      expect(g).toBeGreaterThanOrEqual(-2);
      expect(g).toBeLessThan(3);
      const n = r.int(7);
      expect(Number.isInteger(n)).toBe(true);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(7);
    }
    // Roughly uniform: the mean of 20000 draws lies near 0.5.
    expect(Math.abs(sum / 20000 - 0.5)).toBeLessThan(0.01);
  });

  it('hits every bucket of int(n) about equally', () => {
    const r = new Rng().seed(5, 6, 7);
    const counts = new Array<number>(10).fill(0);
    for (let i = 0; i < 50000; i++) {
      const k = r.int(10);
      counts[k] = (counts[k] as number) + 1;
    }
    for (const c of counts) expect(Math.abs(c - 5000)).toBeLessThan(300);
  });

  it('maps u32 to float exactly (float = u32 / 2^32)', () => {
    const a = new Rng().seed(10, 11, 12);
    const b = new Rng().seed(10, 11, 12);
    for (let i = 0; i < 100; i++) expect(a.float()).toBe(b.u32() / 4294967296);
  });
});
