import { ClampToEdgeWrapping, RepeatWrapping, Texture } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// loadTex as TextureLoader.load: an empty Texture now, image + needsUpdate when the file lands
const loads: { url: string; t: Texture }[] = [];
vi.mock('../../hifi/ktx2.js', () => ({
  loadTex: (url: string) => {
    const t = new Texture();
    loads.push({ url, t });
    return t;
  },
}));
const { tex, shareTex } = await import('./common.js');

const land = (url: string) => {
  const l = loads.find((x) => x.url.endsWith(url));
  if (!l) throw new Error(`no load for ${url}`);
  l.t.image = { width: 4, height: 4 }; // as TextureLoader's onLoad
  l.t.needsUpdate = true;
};

describe('common.js tex(): one load per file', () => {
  beforeEach(() => {
    loads.length = 0;
  });

  it('loads a file once and shares its Source', () => {
    const a = tex('hifi/x/oak.jpg'),
      b = tex('hifi/x/oak.jpg'),
      c = tex('hifi/x/maple.jpg');
    expect(loads.map((l) => l.url)).toEqual(['/campus/hifi/x/oak.jpg', '/campus/hifi/x/maple.jpg']);
    expect(a).not.toBe(b);
    expect(a.source).toBe(b.source);
    expect(c.source).not.toBe(a.source);
  });

  it('keeps repeat / offset / wrap per texture', () => {
    const a = tex('hifi/x/terrazzo.jpg'),
      b = tex('hifi/x/terrazzo.jpg');
    a.repeat.set(3, 2);
    a.offset.set(0.5, 0);
    b.wrapS = ClampToEdgeWrapping;
    expect(b.repeat.x).toBe(1);
    expect(b.offset.x).toBe(0);
    expect(a.wrapS).toBe(RepeatWrapping);
    expect(tex('hifi/x/terrazzo.jpg').repeat.x).toBe(1);
  });

  it('holds clones back until the image lands, then uploads the Source once', () => {
    const a = tex('hifi/x/marble.jpg'),
      b = tex('hifi/x/marble.jpg');
    expect([a.version, b.version]).toEqual([0, 0]); // three skips version 0 (no "marked for update" warning)
    const sv = a.source.version;
    land('marble.jpg');
    expect(a.version).toBeGreaterThan(0);
    expect(b.version).toBeGreaterThan(0);
    expect(a.image).toEqual({ width: 4, height: 4 });
    expect(a.source.version).toBe(sv + 1);
    // a clone made after the load is ready at once and does not re-upload the shared Source
    const c = tex('hifi/x/marble.jpg');
    expect(c.version).toBeGreaterThan(0);
    expect(c.source).toBe(a.source);
    expect(a.source.version).toBe(sv + 1);
  });

  it('applies colour space and anisotropy per call', () => {
    const a = tex('hifi/x/normal.jpg', { srgb: false, aniso: 2 }),
      b = tex('hifi/x/normal.jpg');
    expect(a.colorSpace).not.toBe(b.colorSpace);
    expect(a.anisotropy).toBe(2);
    expect(b.anisotropy).toBe(8);
  });

  it('shares a kit loader by key (shareTex)', () => {
    let n = 0;
    const load = () => {
      n++;
      return new Texture();
    };
    const a = shareTex('kit|x.jpg', load),
      b = shareTex('kit|x.jpg', load);
    expect(n).toBe(1);
    expect(a.source).toBe(b.source);
    expect(a).not.toBe(b);
  });
});
