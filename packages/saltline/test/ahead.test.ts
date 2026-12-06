/**
 * Downloads started ahead (src/campus/hifi/ahead.js): a file a campus module's build will wait for is asked for
 * once, early, and handed to that build once.
 */
import { describe, expect, it, vi } from 'vitest';
import { dropAhead, fetchAhead, takeAhead } from '../src/campus/hifi/ahead.js';

const answer = (bytes: number[], ok = true, status = 200) => ({
  ok,
  status,
  arrayBuffer: async () => new Uint8Array(bytes).buffer,
});

describe('downloads started ahead', () => {
  it('asks for a file once, however often it is asked ahead, and hands the bytes out once', async () => {
    const fetchFn = vi.fn(async () => answer([1, 2, 3]));
    fetchAhead('/campus/hifi/a/statue.glb', fetchFn);
    fetchAhead('/campus/hifi/a/statue.glb', fetchFn);

    const bytes = takeAhead('/campus/hifi/a/statue.glb');
    expect([...new Uint8Array(await bytes)]).toEqual([1, 2, 3]);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(fetchFn).toHaveBeenCalledWith('/campus/hifi/a/statue.glb');
    expect(takeAhead('/campus/hifi/a/statue.glb')).toBeNull(); // the build that took them owns them
  });

  it('has nothing for a file nobody asked for ahead', () => {
    expect(takeAhead('/campus/hifi/b/never.glb')).toBeNull();
  });

  it('keeps a failure for whoever takes it, so that build can load the ordinary way', async () => {
    fetchAhead('/campus/hifi/c/missing.glb', async () => answer([], false, 404));
    await expect(takeAhead('/campus/hifi/c/missing.glb')).rejects.toThrow('HTTP 404');

    fetchAhead('/campus/hifi/c/offline.glb', () => {
      throw new Error('offline');
    });
    await expect(takeAhead('/campus/hifi/c/offline.glb')).rejects.toThrow('offline');
  });

  it('a failure nobody takes is not an unhandled rejection', async () => {
    const unhandled = vi.fn();
    process.on('unhandledRejection', unhandled);
    fetchAhead('/campus/hifi/d/missing.glb', async () => answer([], false, 500));
    await new Promise((r) => setTimeout(r, 20));
    process.off('unhandledRejection', unhandled);
    expect(unhandled).not.toHaveBeenCalled();
    expect(takeAhead('/campus/hifi/d/missing.glb')).not.toBeNull();
  });

  it('names the downloads no build took, and forgets them', async () => {
    dropAhead();
    const fetchFn = async () => answer([7]);
    fetchAhead('/campus/hifi/e/used.glb', fetchFn);
    fetchAhead('/campus/hifi/e/unused.glb', fetchFn);
    await takeAhead('/campus/hifi/e/used.glb');
    expect(dropAhead()).toEqual(['/campus/hifi/e/unused.glb']);
    expect(dropAhead()).toEqual([]);
    expect(takeAhead('/campus/hifi/e/unused.glb')).toBeNull();
  });
});
