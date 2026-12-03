/** ManualClock: the deterministic scheduler every netcode test runs on. */
import { describe, expect, it } from 'vitest';
import { ManualClock } from '../src/index.ts';

describe('ManualClock', () => {
  it('runs timers in time order, ties in insertion order, each at its due time', () => {
    const clock = new ManualClock(100);
    const log: string[] = [];
    const at = (name: string) => () => log.push(`${name}@${clock.now()}`);
    clock.setTimeout(at('b'), 20);
    clock.setTimeout(at('a'), 10);
    clock.setTimeout(at('c'), 20);
    clock.setTimeout(() => {
      log.push(`d@${clock.now()}`);
      clock.setTimeout(at('nested'), 5); // falls due on the way
    }, 12);
    const cancelled = clock.setTimeout(at('never'), 15);
    clock.clearTimeout(cancelled);
    clock.clearTimeout(999); // unknown handles are ignored
    expect(clock.pending).toBe(4);
    clock.advance(50);
    expect(log).toEqual(['a@110', 'd@112', 'nested@117', 'b@120', 'c@120']);
    expect(clock.now()).toBe(150);
    expect(clock.pending).toBe(0);
  });

  it('flush runs zero-delay timers and never moves time backwards', () => {
    const clock = new ManualClock();
    let ran = 0;
    clock.setTimeout(() => ran++, 0);
    clock.setTimeout(() => ran++, -5);
    clock.flush();
    expect(ran).toBe(2);
    clock.advanceTo(-10);
    expect(clock.now()).toBe(0);
  });
});
