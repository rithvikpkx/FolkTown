import {
  BoxGeometry,
  CanvasTexture,
  DataTexture,
  Group,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  Scene,
  ShaderMaterial,
  Texture,
  WebGLRenderTarget,
} from 'three';
import { describe, expect, it } from 'vitest';
import { freeInteriorGpu, freeInteriorGpuSliced } from './hotspots.js';

/** count 'dispose' events on three objects (what WebGLRenderer listens to) */
function spy(...objs: { addEventListener: (t: string, f: () => void) => void }[]) {
  const n = new Map<unknown, number>();
  for (const o of objs) {
    n.set(o, 0);
    o.addEventListener('dispose', () => n.set(o, (n.get(o) || 0) + 1));
  }
  return (o: unknown) => n.get(o) || 0;
}
const canvas = (w = 4, h = 4) => ({ width: w, height: h }) as unknown as HTMLCanvasElement;

describe('freeInteriorGpu (V-INT-025 interior dispose)', () => {
  it('disposes the interior-only geometries, materials and textures', () => {
    const map = new CanvasTexture(canvas());
    const mat = new MeshStandardMaterial({ map });
    const geo = new BoxGeometry();
    const g = new Group();
    g.add(new Mesh(geo, mat));
    const n = spy(map, mat, geo);
    expect(freeInteriorGpu(g, new Scene())).toEqual({ geo: 1, mat: 1, tex: 1 });
    expect([n(map), n(mat), n(geo)]).toEqual([1, 1, 1]);
  });

  it('keeps what the rest of the scene still draws (shared kit material, atlas, geometry)', () => {
    const atlas = new CanvasTexture(canvas());
    const kit = new MeshStandardMaterial({ map: atlas });
    const own = new MeshStandardMaterial({ map: atlas, emissiveMap: new CanvasTexture(canvas()) });
    const geo = new BoxGeometry();
    const g = new Group();
    g.add(new Mesh(geo, kit), new Mesh(new BoxGeometry(), own));
    const scene = new Scene();
    scene.add(new Mesh(geo, kit)); // the world still uses the kit material, its atlas and the geometry
    const n = spy(atlas, kit, own, geo);
    expect(freeInteriorGpu(g, scene)).toEqual({ geo: 1, mat: 1, tex: 1 });
    expect([n(atlas), n(kit), n(geo), n(own)]).toEqual([0, 0, 0, 1]);
  });

  it('finds textures in shader uniforms, skips render targets and textures it could not upload again', () => {
    const uni = new DataTexture(new Uint8Array(16), 2, 2);
    const rt = new WebGLRenderTarget(4, 4).texture;
    const emptied = new CanvasTexture(canvas(0, 0)); // a module zeroed the canvas after the upload
    const noImage = new Texture();
    const sh = new ShaderMaterial({ uniforms: { a: { value: uni }, b: { value: rt } } });
    const st = new MeshStandardMaterial({ map: emptied, envMap: noImage });
    const g = new Group();
    g.add(new Mesh(new BoxGeometry(), sh), new Mesh(new BoxGeometry(), st));
    const n = spy(uni, rt, emptied, noImage);
    expect(freeInteriorGpu(g, new Scene()).tex).toBe(1);
    expect([n(uni), n(rt), n(emptied), n(noImage)]).toEqual([1, 0, 0, 0]);
  });

  it('releases instanced buffers without dropping the mesh state, and the objects stay usable', () => {
    const geo = new BoxGeometry();
    const mat = new MeshStandardMaterial();
    const inst = new InstancedMesh(geo, mat, 3);
    const g = new Group();
    g.add(inst);
    const n = spy(inst);
    freeInteriorGpu(g, null);
    expect(n(inst)).toBe(1);
    expect(inst.instanceMatrix.count).toBe(3);
    expect(inst.geometry).toBe(geo);
    expect(inst.material).toBe(mat);
    expect(g.children).toEqual([inst]); // the group is kept for the restore
  });

  it('sliced: same result over a big scene, yielding between slices', async () => {
    const atlas = new CanvasTexture(canvas());
    const kit = new MeshStandardMaterial({ map: atlas });
    const own = new MeshStandardMaterial({ map: new CanvasTexture(canvas()) });
    const g = new Group();
    g.add(new Mesh(new BoxGeometry(), kit), new Mesh(new BoxGeometry(), own));
    const scene = new Scene();
    const geo = new BoxGeometry();
    for (let i = 0; i < 5000; i++)
      scene.add(new Mesh(geo, i === 4321 ? kit : new MeshStandardMaterial()));
    const n = spy(atlas, kit, own);
    const r = await freeInteriorGpuSliced(g, scene, 0); // budget 0: yields at every 128 objects
    expect({ geo: r.geo, mat: r.mat, tex: r.tex }).toEqual({ geo: 2, mat: 1, tex: 1 });
    expect(typeof r.slice).toBe('number');
    expect([n(atlas), n(kit), n(own)]).toEqual([0, 0, 1]);
  });
});
