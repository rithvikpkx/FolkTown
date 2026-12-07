/**
 * Server-authoritative destruction material classes, collision-bake collider classification,
 * shared-rules piece damage & stage calculator, and match-scoped headless destruction state
 * (`V-DES-001`, `V-DES-002`, `V-DES-003`, `V-DES-005`, `V-DES-012`, `V-DES-013`).
 *
 * Portable rules-core invariants:
 * - Zero browser/DOM, three.js, Node, or ambient clock/random imports.
 * - Erasable TypeScript only.
 * - Zero heap allocations in `computePieceDamage`, `applyPieceDamage`, `damageCollider`,
 *   `applyExplosion`, `isColliderActive`, and `resetDestructionWorld`.
 */
import type { BakeBox, BakeData, BakeTerrain } from './bake.ts';
import type { Vec3 } from './types.ts';

// ---------------------------------------------------------------------------------------------
// 1. Material classes, subkinds, and default healths (V-DES-002)

export const DESTRUCTION_MATERIALS = [
  'glass',
  'drywall',
  'wood',
  'masonry',
  'concrete_limestone',
  'thin_metal',
  'heavy_metal',
  'fabric_plastic',
  'foliage',
] as const;

export type DestructionMaterial = (typeof DESTRUCTION_MATERIALS)[number];

export const BREAKABLE_MATERIALS = [
  'glass',
  'drywall',
  'wood',
  'masonry',
  'thin_metal',
  'heavy_metal',
  'fabric_plastic',
] as const;

export type BreakableMaterial = (typeof BREAKABLE_MATERIALS)[number];

export const PERMANENT_MATERIALS = ['concrete_limestone', 'foliage'] as const;

export type PermanentMaterial = (typeof PERMANENT_MATERIALS)[number];

export const BREAKABLE_SUBKINDS = [
  'glass_pane',
  'glass_curtain_tile',
  'drywall_panel',
  'wood_door',
  'wood_furniture',
  'wood_fence',
  'masonry_panel',
  'thin_metal_prop',
  'heavy_metal_post',
  'fabric_prop',
] as const;

export type BreakableSubkind = (typeof BREAKABLE_SUBKINDS)[number];

/** Canonical default health per `DestructionMaterial` (`Infinity` for inherently permanent classes). */
export const MATERIAL_DEFAULT_HEALTH: Readonly<Record<DestructionMaterial, number>> = {
  glass: 10,
  drywall: 300,
  wood: 150,
  masonry: 1500,
  concrete_limestone: Number.POSITIVE_INFINITY,
  thin_metal: 200,
  heavy_metal: 800,
  fabric_plastic: 50,
  foliage: Number.POSITIVE_INFINITY,
};

/** Canonical default health per `BreakableSubkind` (`docs/final-vision.md` `V-DES-002`). */
export const SUBKIND_DEFAULT_HEALTH: Readonly<Record<BreakableSubkind, number>> = {
  glass_pane: 10,
  glass_curtain_tile: 40,
  drywall_panel: 300,
  wood_door: 400,
  wood_furniture: 130,
  wood_fence: 150,
  masonry_panel: 1500,
  thin_metal_prop: 200,
  heavy_metal_post: 800,
  fabric_prop: 50,
};

/** Parent `BreakableMaterial` of each `BreakableSubkind`. */
export const SUBKIND_MATERIAL: Readonly<Record<BreakableSubkind, BreakableMaterial>> = {
  glass_pane: 'glass',
  glass_curtain_tile: 'glass',
  drywall_panel: 'drywall',
  wood_door: 'wood',
  wood_furniture: 'wood',
  wood_fence: 'wood',
  masonry_panel: 'masonry',
  thin_metal_prop: 'thin_metal',
  heavy_metal_post: 'heavy_metal',
  fabric_prop: 'fabric_plastic',
};

/** Known collider `surface` tags and explicit destruction surface aliases (`V-DES-002`). */
export const KNOWN_SURFACE_TAGS = [
  'concrete',
  'wood',
  'metal',
  'brick',
  'stone',
  'plaster',
  'fabric',
  'glass',
  'drywall',
  'limestone',
  'concrete_limestone',
  'masonry',
  'thin_metal',
  'heavy_metal',
  'plastic',
  'fabric_plastic',
  'foliage',
] as const;

export interface SurfaceMapContext {
  readonly dx?: number;
  readonly dy?: number;
  readonly dz?: number;
  readonly tag?: string;
  readonly isTreeOrHedge?: boolean;
  readonly isHeavyPost?: boolean;
}

/** True when `material` is inherently permanent (`concrete_limestone` or `foliage`). */
export function isPermanentMaterial(material: DestructionMaterial): material is PermanentMaterial {
  return material === 'concrete_limestone' || material === 'foliage';
}

/** True when `value` is one of the 9 canonical `DestructionMaterial` identifiers. */
export function isDestructionMaterial(value: string): value is DestructionMaterial {
  for (let i = 0; i < DESTRUCTION_MATERIALS.length; i++) {
    if (DESTRUCTION_MATERIALS[i] === value) return true;
  }
  return false;
}

/**
 * Maps a collider `surface` tag (from `collision.bin.gz` or explicit destruction metadata)
 * to a canonical `DestructionMaterial` (`V-DES-002`).
 */
export function mapSurfaceToMaterial(
  surface: string,
  context?: SurfaceMapContext,
): DestructionMaterial {
  const key = surface.trim().toLowerCase();
  switch (key) {
    case 'glass':
    case 'window':
      return 'glass';
    case 'plaster':
    case 'drywall':
    case 'gypsum':
      return 'drywall';
    case 'fabric':
    case 'plastic':
    case 'fabric_plastic':
    case 'canvas':
      return 'fabric_plastic';
    case 'brick':
    case 'masonry':
    case 'block':
      return 'masonry';
    case 'concrete':
    case 'stone':
    case 'limestone':
    case 'concrete_limestone':
    case 'asphalt':
    case 'granite':
    case 'tile':
    case 'gravel':
    case 'dirt':
    case 'sand':
      return 'concrete_limestone';
    case 'foliage':
    case 'hedge':
    case 'tree':
    case 'leaves':
    case 'grass':
    case 'shrub':
      return 'foliage';
    case 'thin_metal':
      return 'thin_metal';
    case 'heavy_metal':
      return 'heavy_metal';
    case 'metal':
    case 'steel': {
      if (context?.isHeavyPost) return 'heavy_metal';
      const dx = context?.dx;
      const dy = context?.dy;
      const dz = context?.dz;
      if (dx !== undefined && dy !== undefined && dz !== undefined) {
        const span = Math.max(dx, dz);
        const thick = Math.min(dx, dz);
        if (span <= 1.3 && dy >= 0.8 && thick >= 0.2 && dy >= span * 1.8) {
          return 'heavy_metal';
        }
      }
      return 'thin_metal';
    }
    case 'wood':
    case 'timber':
      return context?.isTreeOrHedge ? 'foliage' : 'wood';
    default:
      throw new Error(`Unknown collider surface tag: "${surface}"`);
  }
}

export interface HealthBoundsTarget {
  readonly material: DestructionMaterial;
  readonly subkind?: BreakableSubkind;
  readonly maxHealth: number;
}

/** Returns the reference default health for a breakable piece (`subkind` default when given, else `material`). */
export function getPieceDefaultHealth(piece: {
  readonly material: DestructionMaterial;
  readonly subkind?: BreakableSubkind;
}): number {
  if (piece.subkind !== undefined) {
    return SUBKIND_DEFAULT_HEALTH[piece.subkind];
  }
  return MATERIAL_DEFAULT_HEALTH[piece.material];
}

/**
 * Verifies a breakable piece has a non-permanent `V-DES-002` material, consistent subkind,
 * and `maxHealth` within `±50%` (`[0.5 * baseDefault, 1.5 * baseDefault]`) of its class/subkind default.
 */
export function isHealthWithinClassBounds(piece: HealthBoundsTarget): boolean {
  if (isPermanentMaterial(piece.material)) return false;
  if (!Number.isFinite(piece.maxHealth) || piece.maxHealth <= 0) return false;
  if (piece.subkind !== undefined && SUBKIND_MATERIAL[piece.subkind] !== piece.material) {
    return false;
  }
  const base = getPieceDefaultHealth(piece);
  return piece.maxHealth >= base * 0.5 && piece.maxHealth <= base * 1.5;
}

function clampToClassBounds(subkind: BreakableSubkind, rawHealth: number): number {
  const base = SUBKIND_DEFAULT_HEALTH[subkind];
  const lo = base * 0.5;
  const hi = base * 1.5;
  if (rawHealth < lo) return lo;
  if (rawHealth > hi) return hi;
  return rawHealth;
}

// ---------------------------------------------------------------------------------------------
// 2. Permanent collider classes (V-DES-005), landmarks (V-DES-013), and bake classification (V-DES-001)

export const PERMANENT_COLLIDER_CLASSES = [
  'terrain',
  'road_path_plaza',
  'floor_slab_stair_ramp_roof',
  'structural_column_core',
  'elevator_shaft',
  'landmark_outer_structure',
  'tree_or_hedge',
  'water_or_fountain_basin',
  'pur1_reactor_core',
  'world_boundary',
  'quest_giver',
  'union_sandbox_safe_zone',
  'spawn_protection_room',
  'protected_mode_objective',
  'concrete_limestone_trim',
] as const;

export type PermanentColliderClass = (typeof PERMANENT_COLLIDER_CLASSES)[number];

export function isPermanentColliderClass(value: string): value is PermanentColliderClass {
  for (let i = 0; i < PERMANENT_COLLIDER_CLASSES.length; i++) {
    if (PERMANENT_COLLIDER_CLASSES[i] === value) return true;
  }
  return false;
}

export interface VolumeBoundsXZ {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly minY?: number;
  readonly maxY?: number;
}

export interface LandmarkFootprint extends VolumeBoundsXZ {
  readonly id: string;
  readonly label: string;
}

/**
 * Damage-only landmarks (`V-DES-013`): outer structure scars (`V-DES-012`) and never opens holes,
 * while windows, interior partitions, and interior wood doors still break normally.
 */
export const DEFAULT_LANDMARK_FOOTPRINTS: readonly LandmarkFootprint[] = [
  { id: 'belltower', label: 'Bell Tower', minX: -8, maxX: 8, minZ: -7.5, maxZ: 9 },
  {
    id: 'union',
    label: 'Purdue Memorial Union & Union Club Hotel',
    minX: 195,
    maxX: 315,
    minZ: 195,
    maxZ: 305,
  },
  { id: 'hovde', label: 'Hovde Hall', minX: -70, maxX: 6, minZ: -125, maxZ: -85 },
  {
    id: 'elliott',
    label: 'Elliott Hall of Music',
    minX: -120,
    maxX: -35,
    minZ: -110,
    maxZ: -18,
  },
  {
    id: 'university-hall',
    label: 'University Hall',
    minX: -110,
    maxX: -80,
    minZ: 200,
    maxZ: 248,
  },
  { id: 'stewart', label: 'Stewart Center', minX: 47, maxX: 183, minZ: 198, maxZ: 292 },
  { id: 'walc', label: 'WALC', minX: 35, maxX: 108, minZ: -60, maxZ: 35 },
  {
    id: 'hicks',
    label: 'Hicks Undergraduate Library Pavilion',
    minX: 95,
    maxX: 145,
    minZ: 292,
    maxZ: 332,
  },
  { id: 'armory', label: 'Armory', minX: -215, maxX: -160, minZ: -128, maxZ: -35 },
  { id: 'mackey', label: 'Mackey Arena', minX: -235, maxX: -120, minZ: -730, maxZ: -612 },
  { id: 'ross-ade', label: 'Ross-Ade Stadium', minX: -340, maxX: -140, minZ: -1060, maxZ: -790 },
  { id: 'lambert', label: 'Lambert Fieldhouse', minX: -210, maxX: -108, minZ: -595, maxZ: -535 },
  {
    id: 'cary-quad',
    label: 'Cary Quadrangle Gate Tower & Wings',
    minX: -430,
    maxX: -230,
    minZ: -630,
    maxZ: -470,
  },
  {
    id: 'engineering-fountain',
    label: 'Engineering Fountain',
    minX: 8,
    maxX: 40,
    minZ: -167,
    maxZ: -135,
  },
  { id: 'loeb-fountain', label: 'Loeb Fountain', minX: -166, maxX: -134, minZ: 236, maxZ: 269 },
  {
    id: 'armstrong',
    label: 'Neil Armstrong Hall of Engineering',
    minX: -165,
    maxX: -45,
    minZ: -325,
    maxZ: -245,
  },
  {
    id: 'gateway-arch',
    label: 'Gateway to the Future Arch',
    minX: -235,
    maxX: -195,
    minZ: -255,
    maxZ: -225,
  },
  {
    id: 'airport-tower',
    label: 'Airport Control Tower',
    minX: -1652,
    maxX: -1622,
    minZ: 1382,
    maxZ: 1412,
  },
  {
    id: 'airport-terminal',
    label: 'Airport Terminal',
    minX: -1500,
    maxX: -1398,
    minZ: 1192,
    maxZ: 1256,
  },
];

export const DEFAULT_FOUNTAIN_BASINS: readonly VolumeBoundsXZ[] = [
  { minX: 8, maxX: 40, minZ: -167, maxZ: -135 },
  { minX: -166, maxX: -134, minZ: 236, maxZ: 269 },
];

export const DEFAULT_PUR1_REACTOR_CORE: readonly VolumeBoundsXZ[] = [
  { minX: 55, maxX: 80, minZ: -135, maxZ: -110 },
];

export const DEFAULT_UNION_SAFE_ZONES: readonly VolumeBoundsXZ[] = [
  { minX: 232, maxX: 264, minZ: 235, maxZ: 265 },
];

export interface ClassifyBakeOptions {
  readonly landmarks?: readonly LandmarkFootprint[];
  readonly fountainBasins?: readonly VolumeBoundsXZ[];
  readonly reactorCores?: readonly VolumeBoundsXZ[];
  readonly safeZones?: readonly VolumeBoundsXZ[];
  readonly questGivers?: readonly VolumeBoundsXZ[];
  readonly spawnProtectionRooms?: readonly VolumeBoundsXZ[];
  readonly protectedObjectives?: readonly VolumeBoundsXZ[];
  readonly elevatorShafts?: readonly VolumeBoundsXZ[];
}

export interface BreakableColliderClassification {
  readonly kind: 'breakable';
  readonly boxIndex: number;
  readonly material: BreakableMaterial;
  readonly subkind: BreakableSubkind;
  readonly maxHealth: number;
}

export interface PermanentColliderClassification {
  readonly kind: 'permanent';
  readonly boxIndex: number;
  readonly permanentClass: PermanentColliderClass;
  readonly material: DestructionMaterial;
  readonly landmarkId: string | null;
}

export type ColliderClassification =
  | BreakableColliderClassification
  | PermanentColliderClassification;

function boxTouchesVolume(box: BakeBox, vol: VolumeBoundsXZ): boolean {
  if (box.max.x < vol.minX || box.min.x > vol.maxX) return false;
  if (box.max.z < vol.minZ || box.min.z > vol.maxZ) return false;
  if (vol.minY !== undefined && box.max.y < vol.minY) return false;
  if (vol.maxY !== undefined && box.min.y > vol.maxY) return false;
  return true;
}

function touchesAnyVolume(box: BakeBox, volumes: readonly VolumeBoundsXZ[] | undefined): boolean {
  if (!volumes) return false;
  for (let i = 0; i < volumes.length; i++) {
    const v = volumes[i];
    if (v && boxTouchesVolume(box, v)) return true;
  }
  return false;
}

function findLandmarkId(box: BakeBox, landmarks: readonly LandmarkFootprint[]): string | null {
  const cx = 0.5 * (box.min.x + box.max.x);
  const cz = 0.5 * (box.min.z + box.max.z);
  for (let i = 0; i < landmarks.length; i++) {
    const lm = landmarks[i];
    if (!lm) continue;
    if (cx >= lm.minX && cx <= lm.maxX && cz >= lm.minZ && cz <= lm.maxZ) {
      return lm.id;
    }
  }
  return null;
}

function sampleBakeTerrainHeight(terrain: BakeTerrain | null, x: number, z: number): number | null {
  if (!terrain) return null;
  let fx = (x - terrain.x0) / terrain.dx;
  let fz = (z - terrain.z0) / terrain.dz;
  if (!(fx > 0)) fx = 0;
  else if (fx > terrain.nx - 1) fx = terrain.nx - 1;
  if (!(fz > 0)) fz = 0;
  else if (fz > terrain.nz - 1) fz = terrain.nz - 1;
  let i = fx | 0;
  let j = fz | 0;
  if (i > terrain.nx - 2) i = terrain.nx - 2;
  if (j > terrain.nz - 2) j = terrain.nz - 2;
  const tx = fx - i;
  const tz = fz - j;
  const k = j * terrain.nx + i;
  const H = terrain.heights;
  const h00 = H[k] as number;
  const h10 = H[k + 1] as number;
  const h01 = H[k + terrain.nx] as number;
  const h11 = H[k + terrain.nx + 1] as number;
  const a = h00 + (h10 - h00) * tx;
  const b = h01 + (h11 - h01) * tx;
  return a + (b - a) * tz;
}

function isTreeOrHedgeBox(box: BakeBox, dx: number, dy: number, dz: number): boolean {
  const key = box.surface.trim().toLowerCase();
  if (key === 'foliage' || key === 'hedge' || key === 'tree' || key === 'shrub') return true;
  if (key !== 'wood') return false;
  // Campus trees (campus/index.js `addCollision`): square-plan non-prism wood boxes [x-r..x+r, y0..y1, z-r..z+r].
  const span = Math.max(dx, dz);
  if (!box.poly && Math.abs(dx - dz) <= 0.08 && span >= 0.2 && span <= 3.8 && dy >= 1.85) {
    return true;
  }
  return false;
}

/**
 * Deterministically classifies a single `BakeBox` into a `breakable` piece (`V-DES-002`)
 * or a `permanent` collider (`V-DES-005`).
 */
export function classifyBakeBox(
  box: BakeBox,
  boxIndex: number,
  bake: BakeData,
  options?: ClassifyBakeOptions,
): ColliderClassification {
  const dx = Math.max(0, box.max.x - box.min.x);
  const dy = Math.max(0, box.max.y - box.min.y);
  const dz = Math.max(0, box.max.z - box.min.z);
  const span = Math.max(dx, dz);
  const thick = Math.min(dx, dz);
  const treeOrHedge = isTreeOrHedgeBox(box, dx, dy, dz);
  const baseMaterial = mapSurfaceToMaterial(box.surface, {
    dx,
    dy,
    dz,
    tag: box.tag,
    isTreeOrHedge: treeOrHedge,
  });

  // 1. World boundary walls (playerOnly lobe walls or outer campus boundary walls).
  const bmin = bake.bounds.min;
  const bmax = bake.bounds.max;
  if (
    box.playerOnly ||
    (dy >= 15 &&
      (box.min.x <= bmin.x + 0.5 ||
        box.max.x >= bmax.x - 0.5 ||
        box.min.z <= bmin.z + 0.5 ||
        box.max.z >= bmax.z - 0.5))
  ) {
    return {
      kind: 'permanent',
      boxIndex,
      permanentClass: 'world_boundary',
      material: baseMaterial,
      landmarkId: null,
    };
  }

  // 2. Explicit protected gameplay / campus volumes (V-DES-005).
  if (touchesAnyVolume(box, options?.protectedObjectives)) {
    return {
      kind: 'permanent',
      boxIndex,
      permanentClass: 'protected_mode_objective',
      material: baseMaterial,
      landmarkId: null,
    };
  }
  if (touchesAnyVolume(box, options?.spawnProtectionRooms)) {
    return {
      kind: 'permanent',
      boxIndex,
      permanentClass: 'spawn_protection_room',
      material: baseMaterial,
      landmarkId: null,
    };
  }
  if (touchesAnyVolume(box, options?.questGivers)) {
    return {
      kind: 'permanent',
      boxIndex,
      permanentClass: 'quest_giver',
      material: baseMaterial,
      landmarkId: null,
    };
  }

  const reactorCores = options?.reactorCores ?? DEFAULT_PUR1_REACTOR_CORE;
  if (touchesAnyVolume(box, reactorCores)) {
    return {
      kind: 'permanent',
      boxIndex,
      permanentClass: 'pur1_reactor_core',
      material: baseMaterial,
      landmarkId: null,
    };
  }

  const safeZones = options?.safeZones ?? DEFAULT_UNION_SAFE_ZONES;
  if (touchesAnyVolume(box, safeZones)) {
    return {
      kind: 'permanent',
      boxIndex,
      permanentClass: 'union_sandbox_safe_zone',
      material: baseMaterial,
      landmarkId: 'union',
    };
  }

  if (touchesAnyVolume(box, options?.elevatorShafts)) {
    return {
      kind: 'permanent',
      boxIndex,
      permanentClass: 'elevator_shaft',
      material: baseMaterial,
      landmarkId: null,
    };
  }

  // 3. Trees and hedges (never break, shed leaves: V-DES-002, V-DES-005).
  if (treeOrHedge || baseMaterial === 'foliage') {
    return {
      kind: 'permanent',
      boxIndex,
      permanentClass: 'tree_or_hedge',
      material: 'foliage',
      landmarkId: null,
    };
  }

  const landmarks = options?.landmarks ?? DEFAULT_LANDMARK_FOOTPRINTS;
  const landmarkId = findLandmarkId(box, landmarks);
  const fountainBasins = options?.fountainBasins ?? DEFAULT_FOUNTAIN_BASINS;
  if (touchesAnyVolume(box, fountainBasins) && baseMaterial === 'concrete_limestone' && dy <= 3.0) {
    return {
      kind: 'permanent',
      boxIndex,
      permanentClass: 'water_or_fountain_basin',
      material: baseMaterial,
      landmarkId,
    };
  }

  // 4. Glass (V-DES-006, V-DES-012): vertical panes & curtain-wall tiles break even on landmarks;
  // horizontal skylight/glass-floor slabs remain permanent so roofs/floors never open into void.
  if (baseMaterial === 'glass') {
    if (dy <= 0.45 && thick >= 1.2 && span >= 1.5) {
      return {
        kind: 'permanent',
        boxIndex,
        permanentClass: 'floor_slab_stair_ramp_roof',
        material: 'glass',
        landmarkId,
      };
    }
    const faceArea = span * dy;
    if (faceArea >= 3.5 || dy >= 2.6 || span >= 2.5) {
      const scaled = Math.round(40 * Math.min(1.5, Math.max(0.75, faceArea / 8)));
      return {
        kind: 'breakable',
        boxIndex,
        material: 'glass',
        subkind: 'glass_curtain_tile',
        maxHealth: clampToClassBounds('glass_curtain_tile', scaled),
      };
    }
    const scaled = Math.round(10 * Math.min(1.5, Math.max(0.8, faceArea / 1.5)));
    return {
      kind: 'breakable',
      boxIndex,
      material: 'glass',
      subkind: 'glass_pane',
      maxHealth: clampToClassBounds('glass_pane', scaled),
    };
  }

  // 5. Drywall / plaster interior partitions (V-DES-009, V-DES-012): vertical partitions break;
  // horizontal ceilings/soffits remain permanent slabs.
  if (baseMaterial === 'drywall') {
    if (dy <= 0.45 && thick >= 0.9 && span >= 1.2) {
      return {
        kind: 'permanent',
        boxIndex,
        permanentClass: 'floor_slab_stair_ramp_roof',
        material: 'drywall',
        landmarkId,
      };
    }
    const panelArea = Math.max(0.5, span * dy);
    const scaled = Math.round(300 * Math.min(1.5, Math.max(0.75, panelArea / 3.0)));
    return {
      kind: 'breakable',
      boxIndex,
      material: 'drywall',
      subkind: 'drywall_panel',
      maxHealth: clampToClassBounds('drywall_panel', scaled),
    };
  }

  // 6. Fabric & plastic stalls, tents, canopies, and chairs (V-DES-002, V-DES-010, V-DES-011).
  if (baseMaterial === 'fabric_plastic') {
    const vol = Math.max(0.25, span * dy * Math.max(0.2, thick));
    const scaled = Math.round(50 * Math.min(1.5, Math.max(0.75, vol / 4.0)));
    return {
      kind: 'breakable',
      boxIndex,
      material: 'fabric_plastic',
      subkind: 'fabric_prop',
      maxHealth: clampToClassBounds('fabric_prop', scaled),
    };
  }

  // 7. Horizontal ground paving, floor slabs, stairs, ramps, and roofs of any remaining material (V-DES-005).
  if (dy <= 0.65 && thick >= 0.9 && span >= 1.5) {
    const cx = 0.5 * (box.min.x + box.max.x);
    const cz = 0.5 * (box.min.z + box.max.z);
    const ty = sampleBakeTerrainHeight(bake.terrain, cx, cz);
    const nearGround =
      ty !== null ? Math.abs(box.min.y - ty) <= 0.85 : Math.abs(box.min.y - bake.groundY) <= 0.85;
    if (baseMaterial === 'concrete_limestone' && dy <= 0.45 && span >= 2.0 && nearGround) {
      return {
        kind: 'permanent',
        boxIndex,
        permanentClass: 'road_path_plaza',
        material: baseMaterial,
        landmarkId,
      };
    }
    return {
      kind: 'permanent',
      boxIndex,
      permanentClass: 'floor_slab_stair_ramp_roof',
      material: baseMaterial,
      landmarkId,
    };
  }

  // Concrete/stone stair treads & landings.
  if (baseMaterial === 'concrete_limestone' && dy <= 0.5 && span >= 0.9 && thick >= 0.22) {
    return {
      kind: 'permanent',
      boxIndex,
      permanentClass: 'floor_slab_stair_ramp_roof',
      material: baseMaterial,
      landmarkId,
    };
  }

  // 8. Concrete & limestone (always permanent per V-DES-002 & V-DES-005).
  if (baseMaterial === 'concrete_limestone') {
    if (landmarkId !== null && dy >= 2.0 && span >= 1.8) {
      return {
        kind: 'permanent',
        boxIndex,
        permanentClass: 'landmark_outer_structure',
        material: 'concrete_limestone',
        landmarkId,
      };
    }
    if (Math.abs(dx - dz) <= 0.9 && span >= 2.0 && span <= 3.8 && dy >= 7.5) {
      return {
        kind: 'permanent',
        boxIndex,
        permanentClass: 'elevator_shaft',
        material: 'concrete_limestone',
        landmarkId,
      };
    }
    if (dy >= 2.4 && (span >= 3.0 || thick >= 0.45)) {
      return {
        kind: 'permanent',
        boxIndex,
        permanentClass: 'structural_column_core',
        material: 'concrete_limestone',
        landmarkId,
      };
    }
    return {
      kind: 'permanent',
      boxIndex,
      permanentClass: 'concrete_limestone_trim',
      material: 'concrete_limestone',
      landmarkId,
    };
  }

  // 9. Wood doors, fences, furniture, and structural timber (V-DES-002, V-DES-007, V-DES-010, V-DES-011).
  if (baseMaterial === 'wood') {
    if (span > 6.5 || (thick > 1.2 && dy > 2.2) || dy > 4.5) {
      return {
        kind: 'permanent',
        boxIndex,
        permanentClass: landmarkId !== null ? 'landmark_outer_structure' : 'structural_column_core',
        material: 'wood',
        landmarkId,
      };
    }
    if (dy >= 1.8 && dy <= 3.2 && span >= 0.7 && span <= 2.4 && thick <= 0.45) {
      return {
        kind: 'breakable',
        boxIndex,
        material: 'wood',
        subkind: 'wood_door',
        maxHealth: 400,
      };
    }
    if (dy >= 0.7 && dy <= 2.8 && thick <= 0.55 && span > 1.2) {
      const scaled = Math.round(150 * Math.min(1.5, Math.max(0.75, span / 2.5)));
      return {
        kind: 'breakable',
        boxIndex,
        material: 'wood',
        subkind: 'wood_fence',
        maxHealth: clampToClassBounds('wood_fence', scaled),
      };
    }
    const vol = Math.max(0.15, dx * dy * dz);
    // Clamped to [65, 195]: strictly within both 60..200 and 130 +/- 50% (V-DES-002).
    const rawFurniture = Math.round(130 * Math.min(1.5, Math.max(0.5, vol / 0.8)));
    return {
      kind: 'breakable',
      boxIndex,
      material: 'wood',
      subkind: 'wood_furniture',
      maxHealth: clampToClassBounds('wood_furniture', rawFurniture),
    };
  }

  // 10. Metal: thin signs/railings/bins, heavy lamp posts/hydrants, or permanent hangar/structural steel.
  if (baseMaterial === 'thin_metal' || baseMaterial === 'heavy_metal') {
    if (landmarkId !== null && span >= 3.5 && dy >= 2.8) {
      return {
        kind: 'permanent',
        boxIndex,
        permanentClass: 'landmark_outer_structure',
        material: baseMaterial,
        landmarkId,
      };
    }
    // Hangar / roll-up doors (V-DES-007) and wide structural steel spans/columns (V-DES-005).
    if (span > 6.0 || (span >= 3.8 && dy >= 3.0) || (thick > 1.5 && dy > 2.5) || dy > 14.0) {
      return {
        kind: 'permanent',
        boxIndex,
        permanentClass: 'structural_column_core',
        material: baseMaterial,
        landmarkId,
      };
    }
    if (baseMaterial === 'heavy_metal') {
      const scaled = Math.round(800 * Math.min(1.5, Math.max(0.75, dy / 5.0)));
      return {
        kind: 'breakable',
        boxIndex,
        material: 'heavy_metal',
        subkind: 'heavy_metal_post',
        maxHealth: clampToClassBounds('heavy_metal_post', scaled),
      };
    }
    const scaled = Math.round(200 * Math.min(1.5, Math.max(0.75, (span * dy) / 3.0)));
    return {
      kind: 'breakable',
      boxIndex,
      material: 'thin_metal',
      subkind: 'thin_metal_prop',
      maxHealth: clampToClassBounds('thin_metal_prop', scaled),
    };
  }

  // 11. Brick & block masonry (V-DES-002, V-DES-008, V-DES-012, V-DES-013).
  if (landmarkId !== null) {
    return {
      kind: 'permanent',
      boxIndex,
      permanentClass: 'landmark_outer_structure',
      material: 'masonry',
      landmarkId,
    };
  }
  // Ordinary building breakable panels are at most 3.5 m wide and one storey high (V-DES-008);
  // whole-building massing shells, multi-bay walls, and thick corner piers remain permanent structure.
  if (span > 3.5 || dy > 4.5 || thick > 1.2) {
    return {
      kind: 'permanent',
      boxIndex,
      permanentClass: 'structural_column_core',
      material: 'masonry',
      landmarkId: null,
    };
  }
  const masonryScale = Math.round(1500 * Math.min(1.5, Math.max(0.75, (span * dy) / 9.0)));
  return {
    kind: 'breakable',
    boxIndex,
    material: 'masonry',
    subkind: 'masonry_panel',
    maxHealth: clampToClassBounds('masonry_panel', masonryScale),
  };
}

/** Classifies every collider in `bake.boxes` (`V-DES-001`, `V-DES-002`, `V-DES-005`). */
export function classifyBakeColliders(
  bake: BakeData,
  options?: ClassifyBakeOptions,
): ColliderClassification[] {
  const n = bake.boxes.length;
  const out = new Array<ColliderClassification>(n);
  for (let i = 0; i < n; i++) {
    out[i] = classifyBakeBox(bake.boxes[i] as BakeBox, i, bake, options);
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// 3. Shared-rules piece damage & stage calculator (V-DES-003, V-DES-012)

export const ATTACK_KINDS = ['bullet', 'shotgun', 'hammer', 'explosive', 'vehicle'] as const;

export type AttackKind = (typeof ATTACK_KINDS)[number];

/** Attack × material damage multiplier table (`V-DES-003`). */
export const ATTACK_MATERIAL_MULTIPLIERS: Readonly<
  Record<AttackKind, Readonly<Record<DestructionMaterial, number>>>
> = {
  bullet: {
    glass: 1.0,
    drywall: 1.0,
    wood: 1.0,
    masonry: 0.05,
    concrete_limestone: 0,
    thin_metal: 1.0,
    heavy_metal: 0.05,
    fabric_plastic: 1.0,
    foliage: 0,
  },
  shotgun: {
    glass: 1.0,
    drywall: 1.5,
    wood: 1.5,
    masonry: 0.05,
    concrete_limestone: 0,
    thin_metal: 1.0,
    heavy_metal: 0.05,
    fabric_plastic: 1.0,
    foliage: 0,
  },
  hammer: {
    glass: 1.0,
    drywall: 4.0,
    wood: 4.0,
    masonry: 1.0,
    concrete_limestone: 0,
    thin_metal: 1.0,
    heavy_metal: 1.0,
    fabric_plastic: 1.0,
    foliage: 0,
  },
  explosive: {
    glass: 1.0,
    drywall: 1.0,
    wood: 1.0,
    masonry: 1.0,
    concrete_limestone: 0,
    thin_metal: 1.0,
    heavy_metal: 1.0,
    fabric_plastic: 1.0,
    foliage: 0,
  },
  vehicle: {
    glass: 1.0,
    drywall: 1.0,
    wood: 1.0,
    masonry: 1.0,
    concrete_limestone: 0,
    thin_metal: 1.0,
    heavy_metal: 1.0,
    fabric_plastic: 1.0,
    foliage: 0,
  },
};

/** Explosive blast multiplier accumulated on landmark outer-structure facade scar stages (`V-DES-003`, `V-DES-012`). */
export const LANDMARK_EXPLOSIVE_SCAR_MULTIPLIER = 0.5;

/** Landmark facade scar stage thresholds in accumulated scar damage (`V-DES-012`). */
export const LANDMARK_SCAR_THRESHOLD = 250;
export const LANDMARK_BATTERED_THRESHOLD = 1000;

export type LandmarkScarStage = 'pristine' | 'scarred' | 'battered';

export type DamageStage =
  | 'intact'
  | 'cracked'
  | 'splintered'
  | 'chunked_33'
  | 'chunked_66'
  | 'damaged'
  | 'broken';

export interface PieceAttack {
  readonly kind: AttackKind;
  /** Base weapon/blast damage (ignored for `'vehicle'` when `massKg` and `speedMps` are set). */
  readonly baseDamage?: number;
  /** Distance from blast centre in metres (`'explosive'`). */
  readonly distanceM?: number;
  /** Blast outer radius in metres (`'explosive'`). */
  readonly radiusM?: number;
  /** Vehicle mass in kilograms (`'vehicle'`). */
  readonly massKg?: number;
  /** Vehicle contact speed in m/s (`'vehicle'`). */
  readonly speedMps?: number;
}

export interface BreakablePieceState {
  material: DestructionMaterial;
  maxHealth: number;
  health: number;
  broken: boolean;
  stage: DamageStage;
}

/** Vehicle contact impact damage formula: `(massKg * speedMps^2) / 2000` (`V-DES-003`). */
export function computeVehicleImpactDamage(massKg: number, speedMps: number): number {
  if (!(massKg > 0) || !(speedMps > 0)) return 0;
  return (massKg * speedMps * speedMps) / 2000;
}

/** Explosive linear blast falloff: `maxDamage * max(0, 1 - distanceM / radiusM)` (`V-DES-003`). */
export function computeBlastDamage(maxDamage: number, distanceM: number, radiusM: number): number {
  if (!(maxDamage > 0)) return 0;
  if (!(distanceM > 0)) return maxDamage;
  if (!(radiusM > 0) || distanceM >= radiusM) return 0;
  return maxDamage * (1 - distanceM / radiusM);
}

function rawAttackBaseDamage(attack: PieceAttack): number {
  if (attack.kind === 'vehicle') {
    if (attack.massKg !== undefined && attack.speedMps !== undefined) {
      return computeVehicleImpactDamage(attack.massKg, attack.speedMps);
    }
    return Math.max(0, attack.baseDamage ?? 0);
  }
  if (attack.kind === 'explosive') {
    const base = Math.max(0, attack.baseDamage ?? 0);
    if (attack.radiusM !== undefined) {
      return computeBlastDamage(base, Math.max(0, attack.distanceM ?? 0), attack.radiusM);
    }
    return base;
  }
  return Math.max(0, attack.baseDamage ?? 0);
}

/** Computes effective structural piece damage for `material` under `attack` (`V-DES-003`). */
export function computePieceDamage(material: DestructionMaterial, attack: PieceAttack): number {
  const multiplier = ATTACK_MATERIAL_MULTIPLIERS[attack.kind][material];
  if (multiplier === 0) return 0;
  return rawAttackBaseDamage(attack) * multiplier;
}

/** Computes landmark facade scar damage accumulated from an explosive or vehicle impact (`V-DES-003`, `V-DES-012`). */
export function computeLandmarkScarDamage(attack: PieceAttack): number {
  if (attack.kind === 'explosive') {
    return rawAttackBaseDamage(attack) * LANDMARK_EXPLOSIVE_SCAR_MULTIPLIER;
  }
  if (attack.kind === 'vehicle') {
    return rawAttackBaseDamage(attack) * LANDMARK_EXPLOSIVE_SCAR_MULTIPLIER;
  }
  return 0;
}

/** Maps accumulated landmark facade damage to `'pristine' | 'scarred' | 'battered'` (`V-DES-012`). */
export function getLandmarkScarStage(accumulatedScarDamage: number): LandmarkScarStage {
  if (accumulatedScarDamage >= LANDMARK_BATTERED_THRESHOLD) return 'battered';
  if (accumulatedScarDamage >= LANDMARK_SCAR_THRESHOLD) return 'scarred';
  return 'pristine';
}

/**
 * Computes the visual/structural `DamageStage` of a piece before and at break (`V-DES-003`):
 * - Glass cracks at `<= 50%` remaining health (`>= 50%` damage taken).
 * - Wood splinters once damaged (`0 < health < maxHealth`).
 * - Masonry opens chunked holes at `33%` damage lost (`health <= 67%`) and `66%` damage lost (`health <= 34%`).
 */
export function getDamageStage(
  material: DestructionMaterial,
  health: number,
  maxHealth: number,
): DamageStage {
  if (isPermanentMaterial(material) || !Number.isFinite(maxHealth)) {
    return 'intact';
  }
  if (health <= 0) return 'broken';
  if (health >= maxHealth) return 'intact';
  const ratio = health / maxHealth;
  if (material === 'glass') {
    return ratio <= 0.5 + 1e-9 ? 'cracked' : 'intact';
  }
  if (material === 'wood') {
    return 'splintered';
  }
  if (material === 'masonry') {
    if (ratio <= 1 / 3 + 1e-9) return 'chunked_66';
    if (ratio <= 2 / 3 + 1e-9) return 'chunked_33';
    return 'intact';
  }
  return 'damaged';
}

/** Mutates `piece` in place with `attack` (zero heap allocation) and returns damage dealt. */
export function applyPieceDamage(piece: BreakablePieceState, attack: PieceAttack): number {
  if (piece.broken || isPermanentMaterial(piece.material)) return 0;
  const dmg = computePieceDamage(piece.material, attack);
  if (dmg <= 0) return 0;
  const next = piece.health - dmg;
  if (next <= 0) {
    piece.health = 0;
    piece.broken = true;
    piece.stage = 'broken';
  } else {
    piece.health = next;
    piece.stage = getDamageStage(piece.material, next, piece.maxHealth);
  }
  return dmg;
}

// ---------------------------------------------------------------------------------------------
// 4. Headless match destruction state & 16 m CSR spatial grid (V-DES-001, V-DES-005, V-DES-012)

const DESTRUCTION_GRID_CELL = 16;

export interface DestructionWorldState {
  readonly bake: BakeData;
  readonly classifications: readonly ColliderClassification[];
  readonly permanentMask: Uint8Array;
  readonly maxHealth: Float64Array;
  readonly health: Float64Array;
  readonly broken: Uint8Array;
  readonly colliderScarDamage: Float64Array;
  readonly landmarkIds: readonly string[];
  readonly colliderLandmarkIndex: Int32Array;
  readonly landmarkScarDamage: Float64Array;
  readonly totalBreakable: number;
  readonly totalPermanent: number;
  brokenCount: number;
  // Spatial grid over xz for breakable + landmark outer-structure colliders (CSR layout).
  readonly gridX0: number;
  readonly gridZ0: number;
  readonly gridW: number;
  readonly gridH: number;
  readonly cellOffsets: Int32Array;
  readonly cellEntries: Int32Array;
  readonly queryStamp: Uint32Array;
  stampCounter: number;
}

/**
 * Creates a match-scoped headless destruction overlay over `bake` without mutating `bake.boxes`.
 * Indexes breakable and landmark outer-structure colliders into a flat CSR `16 m` spatial grid so
 * `applyExplosion` runs in `O(local cells)` with zero heap allocations.
 */
export function createDestructionWorld(
  bake: BakeData,
  options?: ClassifyBakeOptions,
): DestructionWorldState {
  const classifications = classifyBakeColliders(bake, options);
  const n = classifications.length;
  const permanentMask = new Uint8Array(n);
  const maxHealth = new Float64Array(n);
  const health = new Float64Array(n);
  const broken = new Uint8Array(n);
  const colliderScarDamage = new Float64Array(n);
  const colliderLandmarkIndex = new Int32Array(n);
  colliderLandmarkIndex.fill(-1);

  const landmarkMap = new Map<string, number>();
  const landmarkIds: string[] = [];
  let totalBreakable = 0;
  let totalPermanent = 0;

  for (let i = 0; i < n; i++) {
    const c = classifications[i] as ColliderClassification;
    if (c.kind === 'breakable') {
      totalBreakable++;
      maxHealth[i] = c.maxHealth;
      health[i] = c.maxHealth;
    } else {
      totalPermanent++;
      permanentMask[i] = 1;
      maxHealth[i] = Number.POSITIVE_INFINITY;
      health[i] = Number.POSITIVE_INFINITY;
      if (c.permanentClass === 'landmark_outer_structure' && c.landmarkId !== null) {
        let lmIdx = landmarkMap.get(c.landmarkId);
        if (lmIdx === undefined) {
          lmIdx = landmarkIds.length;
          landmarkMap.set(c.landmarkId, lmIdx);
          landmarkIds.push(c.landmarkId);
        }
        colliderLandmarkIndex[i] = lmIdx;
      }
    }
  }

  const landmarkScarDamage = new Float64Array(landmarkIds.length);
  const gridX0 = bake.bounds.min.x;
  const gridZ0 = bake.bounds.min.z;
  const gridW = Math.max(1, Math.ceil((bake.bounds.max.x - gridX0) / DESTRUCTION_GRID_CELL));
  const gridH = Math.max(1, Math.ceil((bake.bounds.max.z - gridZ0) / DESTRUCTION_GRID_CELL));
  const numCells = gridW * gridH;
  const cellCounts = new Int32Array(numCells);

  for (let i = 0; i < n; i++) {
    if (permanentMask[i] === 1 && (colliderLandmarkIndex[i] as number) < 0) continue;
    const box = bake.boxes[i] as BakeBox;
    const x0 = Math.max(
      0,
      Math.min(gridW - 1, Math.floor((box.min.x - gridX0) / DESTRUCTION_GRID_CELL)),
    );
    const x1 = Math.max(
      0,
      Math.min(gridW - 1, Math.floor((box.max.x - gridX0) / DESTRUCTION_GRID_CELL)),
    );
    const z0 = Math.max(
      0,
      Math.min(gridH - 1, Math.floor((box.min.z - gridZ0) / DESTRUCTION_GRID_CELL)),
    );
    const z1 = Math.max(
      0,
      Math.min(gridH - 1, Math.floor((box.max.z - gridZ0) / DESTRUCTION_GRID_CELL)),
    );
    for (let cz = z0; cz <= z1; cz++) {
      const row = cz * gridW;
      for (let cx = x0; cx <= x1; cx++) {
        cellCounts[row + cx] = (cellCounts[row + cx] as number) + 1;
      }
    }
  }

  const cellOffsets = new Int32Array(numCells + 1);
  let totalEntries = 0;
  for (let c = 0; c < numCells; c++) {
    cellOffsets[c] = totalEntries;
    totalEntries += cellCounts[c] as number;
  }
  cellOffsets[numCells] = totalEntries;

  const cellEntries = new Int32Array(totalEntries);
  const cursor = cellOffsets.slice(0, numCells);
  for (let i = 0; i < n; i++) {
    if (permanentMask[i] === 1 && (colliderLandmarkIndex[i] as number) < 0) continue;
    const box = bake.boxes[i] as BakeBox;
    const x0 = Math.max(
      0,
      Math.min(gridW - 1, Math.floor((box.min.x - gridX0) / DESTRUCTION_GRID_CELL)),
    );
    const x1 = Math.max(
      0,
      Math.min(gridW - 1, Math.floor((box.max.x - gridX0) / DESTRUCTION_GRID_CELL)),
    );
    const z0 = Math.max(
      0,
      Math.min(gridH - 1, Math.floor((box.min.z - gridZ0) / DESTRUCTION_GRID_CELL)),
    );
    const z1 = Math.max(
      0,
      Math.min(gridH - 1, Math.floor((box.max.z - gridZ0) / DESTRUCTION_GRID_CELL)),
    );
    for (let cz = z0; cz <= z1; cz++) {
      const row = cz * gridW;
      for (let cx = x0; cx <= x1; cx++) {
        const cell = row + cx;
        const pos = cursor[cell] as number;
        cellEntries[pos] = i;
        cursor[cell] = pos + 1;
      }
    }
  }

  return {
    bake,
    classifications,
    permanentMask,
    maxHealth,
    health,
    broken,
    colliderScarDamage,
    landmarkIds,
    colliderLandmarkIndex,
    landmarkScarDamage,
    totalBreakable,
    totalPermanent,
    brokenCount: 0,
    gridX0,
    gridZ0,
    gridW,
    gridH,
    cellOffsets,
    cellEntries,
    queryStamp: new Uint32Array(n),
    stampCounter: 0,
  };
}

/** True when collider `boxIndex` is still solid/active (`true` forever for all permanent colliders). */
export function isColliderActive(state: DestructionWorldState, boxIndex: number): boolean {
  if (boxIndex < 0 || boxIndex >= state.broken.length) return false;
  return state.broken[boxIndex] === 0;
}

/** Applies a single attack to collider `boxIndex` without allocating. Returns structural damage dealt. */
export function damageCollider(
  state: DestructionWorldState,
  boxIndex: number,
  attack: PieceAttack,
): number {
  if (boxIndex < 0 || boxIndex >= state.classifications.length) return 0;
  if (state.permanentMask[boxIndex] === 1) {
    const lmIdx = state.colliderLandmarkIndex[boxIndex] as number;
    if (lmIdx >= 0) {
      const scar = computeLandmarkScarDamage(attack);
      if (scar > 0) {
        state.colliderScarDamage[boxIndex] = (state.colliderScarDamage[boxIndex] as number) + scar;
        state.landmarkScarDamage[lmIdx] = (state.landmarkScarDamage[lmIdx] as number) + scar;
      }
    }
    return 0;
  }
  if (state.broken[boxIndex] === 1) return 0;
  const c = state.classifications[boxIndex] as BreakableColliderClassification;
  const dmg = computePieceDamage(c.material, attack);
  if (dmg <= 0) return 0;
  const next = (state.health[boxIndex] as number) - dmg;
  if (next <= 0) {
    state.health[boxIndex] = 0;
    state.broken[boxIndex] = 1;
    state.brokenCount++;
  } else {
    state.health[boxIndex] = next;
  }
  return dmg;
}

/**
 * Applies a server-authoritative explosion at `center` with linear blast falloff to `radius`
 * (`V-DES-003`, `V-DES-005`, `V-DES-012`). Zero heap allocations.
 * Returns how many breakable colliders transitioned from intact/damaged to broken on this blast.
 */
export function applyExplosion(
  state: DestructionWorldState,
  center: Readonly<Vec3>,
  radius: number,
  maxDamage: number,
): number {
  if (!(radius > 0) || !(maxDamage > 0)) return 0;
  if (state.stampCounter === 0xffffffff) {
    state.queryStamp.fill(0);
    state.stampCounter = 0;
  }
  const stamp = ++state.stampCounter;
  const gridW = state.gridW;
  const gridH = state.gridH;
  const x0 = Math.max(
    0,
    Math.min(gridW - 1, Math.floor((center.x - radius - state.gridX0) / DESTRUCTION_GRID_CELL)),
  );
  const x1 = Math.max(
    0,
    Math.min(gridW - 1, Math.floor((center.x + radius - state.gridX0) / DESTRUCTION_GRID_CELL)),
  );
  const z0 = Math.max(
    0,
    Math.min(gridH - 1, Math.floor((center.z - radius - state.gridZ0) / DESTRUCTION_GRID_CELL)),
  );
  const z1 = Math.max(
    0,
    Math.min(gridH - 1, Math.floor((center.z + radius - state.gridZ0) / DESTRUCTION_GRID_CELL)),
  );

  const rSq = radius * radius;
  const offsets = state.cellOffsets;
  const entries = state.cellEntries;
  const seen = state.queryStamp;
  const boxes = state.bake.boxes;
  let newlyBroken = 0;

  for (let cz = z0; cz <= z1; cz++) {
    const row = cz * gridW;
    for (let cx = x0; cx <= x1; cx++) {
      const cell = row + cx;
      const start = offsets[cell] as number;
      const end = offsets[cell + 1] as number;
      for (let p = start; p < end; p++) {
        const idx = entries[p] as number;
        if (seen[idx] === stamp) continue;
        seen[idx] = stamp;

        const box = boxes[idx] as BakeBox;
        const dx =
          center.x < box.min.x
            ? box.min.x - center.x
            : center.x > box.max.x
              ? center.x - box.max.x
              : 0;
        const dy =
          center.y < box.min.y
            ? box.min.y - center.y
            : center.y > box.max.y
              ? center.y - box.max.y
              : 0;
        const dz =
          center.z < box.min.z
            ? box.min.z - center.z
            : center.z > box.max.z
              ? center.z - box.max.z
              : 0;
        const distSq = dx * dx + dy * dy + dz * dz;
        if (distSq >= rSq) continue;

        const dist = Math.sqrt(distSq);
        const blast = maxDamage * (1 - dist / radius);
        if (blast <= 0) continue;

        if (state.permanentMask[idx] === 1) {
          const lmIdx = state.colliderLandmarkIndex[idx] as number;
          if (lmIdx >= 0) {
            const scar = blast * LANDMARK_EXPLOSIVE_SCAR_MULTIPLIER;
            state.colliderScarDamage[idx] = (state.colliderScarDamage[idx] as number) + scar;
            state.landmarkScarDamage[lmIdx] = (state.landmarkScarDamage[lmIdx] as number) + scar;
          }
          continue;
        }

        if (state.broken[idx] === 1) continue;
        const next = (state.health[idx] as number) - blast;
        if (next <= 0) {
          state.health[idx] = 0;
          state.broken[idx] = 1;
          state.brokenCount++;
          newlyBroken++;
        } else {
          state.health[idx] = next;
        }
      }
    }
  }
  return newlyBroken;
}

/** Resets every breakable piece and landmark scar back to initial match state (`V-DES-001`). */
export function resetDestructionWorld(state: DestructionWorldState): void {
  state.health.set(state.maxHealth);
  state.broken.fill(0);
  state.colliderScarDamage.fill(0);
  state.landmarkScarDamage.fill(0);
  state.brokenCount = 0;
}

/** Returns the current landmark scar stage (`'pristine' | 'scarred' | 'battered'`) for `landmarkId`. */
export function getLandmarkStageInWorld(
  state: DestructionWorldState,
  landmarkId: string,
): LandmarkScarStage {
  for (let i = 0; i < state.landmarkIds.length; i++) {
    if (state.landmarkIds[i] === landmarkId) {
      return getLandmarkScarStage(state.landmarkScarDamage[i] as number);
    }
  }
  return 'pristine';
}

/** Builds a filtered `BakeData` view containing all active (non-broken) colliders for `worldFromBake` / `Nav`. */
export function activeBakeData(state: DestructionWorldState): BakeData {
  const src = state.bake.boxes;
  const broken = state.broken;
  const boxes: BakeBox[] = [];
  for (let i = 0; i < src.length; i++) {
    if (broken[i] === 0) {
      boxes.push(src[i] as BakeBox);
    }
  }
  return {
    bounds: state.bake.bounds,
    groundY: state.bake.groundY,
    seaY: state.bake.seaY,
    quayX: state.bake.quayX,
    terrainMinY: state.bake.terrainMinY,
    terrainMaxY: state.bake.terrainMaxY,
    groundSurface: state.bake.groundSurface,
    grid: state.bake.grid,
    boxes,
    terrain: state.bake.terrain,
    level: state.bake.level,
  };
}
