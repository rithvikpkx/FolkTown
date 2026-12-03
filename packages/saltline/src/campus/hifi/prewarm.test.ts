import { Group, Mesh, type Object3D, PerspectiveCamera, PointLight, Scene } from 'three';
import { describe, expect, it } from 'vitest';
import { compileForWorld } from './prewarm.js';

type Call = { target: unknown; what: Object3D; scene: unknown };

/** A renderer that records what it was asked to compile and which target was bound at that moment. */
function renderer(bound: unknown = null) {
  let target = bound;
  const calls: Call[] = [];
  return {
    calls,
    getRenderTarget: () => target,
    setRenderTarget: (t: unknown) => {
      target = t;
    },
    compileAsync: (what: Object3D, _camera: unknown, scene: unknown) => {
      calls.push({ target, what, scene });
      return Promise.resolve(what);
    },
  };
}

describe('compiling shaders for the world', () => {
  it('compiles under an off-screen target, as the world is drawn, and puts the bound target back', async () => {
    const screen = null;
    const gl = renderer(screen);
    const scene = new Scene();
    await compileForWorld(gl, scene, new PerspectiveCamera());
    // a program compiled with the screen bound is keyed for sRGB output: the world, drawn into a linear target, never uses it
    expect(gl.calls[0].target).not.toBeNull();
    expect((gl.calls[0].target as { isWebGLRenderTarget: boolean }).isWebGLRenderTarget).toBe(true);
    expect(gl.getRenderTarget()).toBe(screen);
    expect(gl.calls[0].what).toBe(scene);
  });

  it('puts the bound target back when the compile throws', () => {
    const mine = { mine: true };
    const gl = renderer(mine);
    gl.compileAsync = () => {
      throw new Error('lost context');
    };
    expect(() => compileForWorld(gl, new Scene(), new PerspectiveCamera())).toThrow('lost context');
    expect(gl.getRenderTarget()).toBe(mine);
  });

  it('counts the lights of a building that is already in the scene once', async () => {
    const gl = renderer();
    const scene = new Scene();
    const building = new Group();
    const lamp = new PointLight();
    const wall = new Mesh();
    building.add(lamp, wall);
    scene.add(building); // a late build is installed before it is compiled
    await compileForWorld(gl, building, new PerspectiveCamera(), scene);
    const { what, scene: target } = gl.calls[0];
    expect(target).toBe(scene);
    // three counts the lights of the target scene and of `what`: `what` must offer the meshes and no lights
    const lights: Object3D[] = [];
    what.traverseVisible((o) => {
      if ((o as PointLight).isLight) lights.push(o);
    });
    expect(lights).toEqual([]);
    const meshes: Object3D[] = [];
    what.traverse((o) => {
      if ((o as Mesh).isMesh) meshes.push(o);
    });
    expect(meshes).toEqual([wall]);
  });
});
