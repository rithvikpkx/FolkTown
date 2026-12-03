// Saltline's original physics world (`v_`, packages/saltline/src/game/mats.js:2162), loaded in
// Node as the reference for the port in packages/sim/src/saltline/world.ts (world tests, golden
// traces). mats.js needs no browser stubs. The original reads its configuration from the module
// global `Kn` (common.js:10), so every call through an OriginalWorld first copies that world's
// configuration into Kn: worlds with different configurations can be used side by side.
//
//   const orig = mirrorWorld(world)          // same config, same boxes in the same order
//   orig.moveCapsule(pos, vel, dt)           // mutates pos/vel like the port
//   orig.raycast(origin, dir)                // the original's own result object, or null

// @ts-expect-error: untyped game module
import { Kn as KnRaw, zi as ziRaw } from '../../../../saltline/src/game/common.js';
// @ts-expect-error: untyped game module
import { hg as hgRaw, v_ as vRaw } from '../../../../saltline/src/game/mats.js';
import type { Vec3 } from '../../../src/saltline/types.ts';
import type { Box, TerrainSampler, World, WorldConfig } from '../../../src/saltline/world.ts';

export interface OriginalBox {
  min: Vec3;
  max: Vec3;
  surface: string;
  tag: string;
  noNav: boolean;
  /** The port's `hitOnly`. */
  bulletOnly: boolean;
  playerOnly: boolean;
  poly?: ArrayLike<number>;
}

/** The original's addBox/addPrism options (mats.js): `bulletOnly` is the port's `hitOnly`. */
export interface OriginalBoxOptions {
  surface?: string;
  tag?: string;
  noNav?: boolean;
  bulletOnly?: boolean;
  playerOnly?: boolean;
}

export interface OriginalRayHit {
  dist: number;
  point: Vec3;
  normal: Vec3;
  surface: string;
  box: OriginalBox | null;
}

export interface OriginalMoveResult {
  onGround: boolean;
  hitWall: boolean;
  hitCeil: boolean;
  surface: string;
}

/** The object `v_(G)` returns (only what the port mirrors). */
export interface RawOriginalWorld {
  boxes: OriginalBox[];
  bounds: {
    min: Vec3 & { set(x: number, y: number, z: number): unknown };
    max: Vec3 & { set(x: number, y: number, z: number): unknown };
  };
  addBox(min: ArrayLike<number>, max: ArrayLike<number>, opts?: OriginalBoxOptions): OriginalBox;
  addPrism(
    poly: ArrayLike<number>,
    minY: number,
    maxY: number,
    opts?: OriginalBoxOptions,
  ): OriginalBox;
  removeBox(box: OriginalBox): void;
  resetGrid(): void;
  raycast(origin: Vec3, dir: Vec3, maxDist?: number): OriginalRayHit | null;
  lineOfSight(a: Vec3, b: Vec3): boolean;
  groundHeight(x: number, z: number, maxY?: number): number;
  moveCapsule(
    pos: Vec3,
    vel: Vec3,
    dt: number,
    radius?: number,
    height?: number,
    stepUp?: boolean,
  ): OriginalMoveResult;
}

interface KnShape {
  min: { set(x: number, y: number, z: number): unknown };
  max: { set(x: number, y: number, z: number): unknown };
  groundY: number;
  seaY: number;
  quayX: number;
  terrain: ((x: number, z: number) => number) | null;
  terrainMinY: number;
  terrainMaxY: number;
}

/** The original `Kn` global (common.js). Prefer OriginalWorld, which sets it for you. */
export const Kn = KnRaw as KnShape;
/** Player dimensions (common.js `zi`: eye 1.68, crouchEye 1.05, radius 0.32, height 1.8, …). */
export const zi = ziRaw as { eye: number; crouchEye: number; radius: number; height: number };
/** Step-up height (mats.js `hg`). */
export const hg = hgRaw as number;
/** The original world factory (mats.js `v_`); reads Kn.min/max when called. */
export const v_ = vRaw as (game: {
  level?: { groundSurfaceAt?: (x: number, z: number) => string };
}) => RawOriginalWorld;

interface Resolved {
  min: Vec3;
  max: Vec3;
  groundY: number;
  seaY: number;
  quayX: number;
  terrain: ((x: number, z: number) => number) | null;
  terrainMinY: number;
  terrainMaxY: number;
}

function samplerFn(
  t: TerrainSampler | null | undefined,
): ((x: number, z: number) => number) | null {
  if (!t) return null;
  // hifi's Kn.terrain is `(x, z) => terrain.heightAt(x, z)` (campus/hifi/index.js)
  return (x, z) => t.heightAt(x, z);
}

/** The original world under a given configuration (WorldConfig defaults are Kn's defaults). */
export class OriginalWorld {
  readonly raw: RawOriginalWorld;
  private readonly cfg: Resolved;

  constructor(config: WorldConfig = {}) {
    const b = config.bounds;
    this.cfg = {
      min: b ? { x: b.min.x, y: b.min.y, z: b.min.z } : { x: -40, y: 0, z: -30 },
      max: b ? { x: b.max.x, y: b.max.y, z: b.max.z } : { x: 40, y: 30, z: 30 },
      groundY: config.groundY ?? 0,
      seaY: config.seaY ?? -1.6,
      quayX: config.quayX ?? 30,
      terrain: samplerFn(config.terrain),
      terrainMinY: config.terrainMinY ?? -40,
      terrainMaxY: config.terrainMaxY ?? 40,
    };
    this.activate();
    const surface = config.groundSurfaceAt;
    this.raw = v_(surface ? { level: { groundSurfaceAt: surface } } : {});
  }

  /** Copies this world's configuration into the original's global Kn. */
  activate(): void {
    const c = this.cfg;
    Kn.min.set(c.min.x, c.min.y, c.min.z);
    Kn.max.set(c.max.x, c.max.y, c.max.z);
    Kn.groundY = c.groundY;
    Kn.seaY = c.seaY;
    Kn.quayX = c.quayX;
    Kn.terrain = c.terrain;
    Kn.terrainMinY = c.terrainMinY;
    Kn.terrainMaxY = c.terrainMaxY;
  }

  get boxes(): OriginalBox[] {
    return this.raw.boxes;
  }

  addBox(
    min: Vec3 | ArrayLike<number>,
    max: Vec3 | ArrayLike<number>,
    opts: OriginalBoxOptions = {},
  ): OriginalBox {
    return this.raw.addBox(toArray(min), toArray(max), opts);
  }

  addPrism(
    poly: ArrayLike<number>,
    minY: number,
    maxY: number,
    opts: OriginalBoxOptions = {},
  ): OriginalBox {
    return this.raw.addPrism(poly, minY, maxY, opts);
  }

  /** Appends a port box with its exact bounds (as addPrism would have left them) and footprint. */
  addExact(box: Box): OriginalBox {
    const b = this.raw.addBox(
      [box.min.x, box.min.y, box.min.z],
      [box.max.x, box.max.y, box.max.z],
      {
        surface: box.surface,
        tag: box.tag,
        noNav: box.noNav,
        bulletOnly: box.hitOnly,
        playerOnly: box.playerOnly,
      },
    );
    if (box.poly !== null) b.poly = box.poly;
    return b;
  }

  removeBox(box: OriginalBox): void {
    this.raw.removeBox(box);
  }

  resetGrid(): void {
    this.raw.resetGrid();
  }

  raycast(origin: Vec3, dir: Vec3, maxDist?: number): OriginalRayHit | null {
    this.activate();
    return this.raw.raycast(origin, dir, maxDist);
  }

  lineOfSight(a: Vec3, b: Vec3): boolean {
    this.activate();
    return this.raw.lineOfSight(a, b);
  }

  groundHeight(x: number, z: number, maxY?: number): number {
    this.activate();
    return this.raw.groundHeight(x, z, maxY);
  }

  /** mats.js moveCapsule; mutates `pos` and `vel` (plain objects work: it only reads x/y/z). */
  moveCapsule(
    pos: Vec3,
    vel: Vec3,
    dt: number,
    radius?: number,
    height?: number,
    stepUp?: boolean,
  ): OriginalMoveResult {
    this.activate();
    return this.raw.moveCapsule(pos, vel, dt, radius, height, stepUp);
  }

  /**
   * The uncrouch clearance scan of audio.js:2545–2562 (`F()`), verbatim over this world's boxes,
   * with `zi.radius`, `Nt.crouchHeight` and `Nt.standHeight` as parameters.
   */
  headroom(pos: Vec3, radius: number, crouchHeight: number, standHeight: number): boolean {
    const J = this.raw.boxes;
    const G = radius * 0.9;
    const te = pos.y + crouchHeight - 0.05;
    const oe = pos.y + standHeight;
    for (let ee = 0; ee < J.length; ee++) {
      const le = J[ee] as OriginalBox;
      if (
        !le.bulletOnly &&
        !(
          pos.x + G < le.min.x ||
          pos.x - G > le.max.x ||
          pos.z + G < le.min.z ||
          pos.z - G > le.max.z
        ) &&
        le.min.y < oe &&
        le.max.y > te
      )
        return false;
    }
    return true;
  }
}

function toArray(v: Vec3 | ArrayLike<number>): ArrayLike<number> {
  // mats.js `x_` only reads [0], [1], [2] of anything that isn't a three.js Vector3
  return typeof (v as Vec3).x === 'number'
    ? [(v as Vec3).x, (v as Vec3).y, (v as Vec3).z]
    : (v as ArrayLike<number>);
}

/** The original world for a port world: same configuration, same boxes in the same order. */
export function mirrorWorld(world: World): OriginalWorld {
  const o = new OriginalWorld({
    bounds: world.bounds,
    groundY: world.groundY,
    seaY: world.seaY,
    quayX: world.quayX,
    terrain: world.terrain,
    terrainMinY: world.terrainMinY,
    terrainMaxY: world.terrainMaxY,
    groundSurfaceAt: world.groundSurfaceAt,
  });
  for (const b of world.boxes) o.addExact(b);
  return o;
}
