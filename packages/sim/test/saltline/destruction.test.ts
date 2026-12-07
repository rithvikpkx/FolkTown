import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { beforeAll, describe, expect, it } from 'vitest';
import { type BakeData, decodeBake } from '../../src/saltline/bake.ts';
import {
  ATTACK_KINDS,
  ATTACK_MATERIAL_MULTIPLIERS,
  activeBakeData,
  applyExplosion,
  applyPieceDamage,
  BREAKABLE_MATERIALS,
  BREAKABLE_SUBKINDS,
  type BreakablePieceState,
  classifyBakeColliders,
  computeBlastDamage,
  computePieceDamage,
  computeVehicleImpactDamage,
  createDestructionWorld,
  DESTRUCTION_MATERIALS,
  type DestructionMaterial,
  damageCollider,
  getDamageStage,
  getLandmarkScarStage,
  getLandmarkStageInWorld,
  isColliderActive,
  isDestructionMaterial,
  isHealthWithinClassBounds,
  isPermanentColliderClass,
  isPermanentMaterial,
  KNOWN_SURFACE_TAGS,
  LANDMARK_BATTERED_THRESHOLD,
  LANDMARK_SCAR_THRESHOLD,
  MATERIAL_DEFAULT_HEALTH,
  mapSurfaceToMaterial,
  PERMANENT_COLLIDER_CLASSES,
  resetDestructionWorld,
  SUBKIND_DEFAULT_HEALTH,
} from '../../src/saltline/destruction.ts';
import { createNavPath, Nav } from '../../src/saltline/nav.ts';
import { Rng } from '../../src/saltline/rng.ts';
import { worldFromBake } from '../../src/saltline/world.ts';

const CAMPUS_BAKE_GZ = join(
  import.meta.dirname,
  '..',
  '..',
  '..',
  'saltline',
  'public',
  'campus',
  'hifi',
  'collision.bin.gz',
);

let campusBake: BakeData;

beforeAll(() => {
  const bytes = gunzipSync(readFileSync(CAMPUS_BAKE_GZ));
  campusBake = decodeBake(bytes);
});

function makePiece(material: DestructionMaterial, maxHealth?: number): BreakablePieceState {
  const hp = maxHealth ?? MATERIAL_DEFAULT_HEALTH[material];
  return {
    material,
    maxHealth: hp,
    health: hp,
    broken: false,
    stage: 'intact',
  };
}

describe('V-DES-002 material classes, surface tags & health bounds', () => {
  it('defines all 9 canonical materials and exact V-DES-002 default healths', () => {
    expect(DESTRUCTION_MATERIALS).toEqual([
      'glass',
      'drywall',
      'wood',
      'masonry',
      'concrete_limestone',
      'thin_metal',
      'heavy_metal',
      'fabric_plastic',
      'foliage',
    ]);
    expect(SUBKIND_DEFAULT_HEALTH).toEqual({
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
    });
    expect(isPermanentMaterial('concrete_limestone')).toBe(true);
    expect(isPermanentMaterial('foliage')).toBe(true);
    for (const mat of BREAKABLE_MATERIALS) {
      expect(isPermanentMaterial(mat)).toBe(false);
    }
  });

  it('maps every bake surface and explicit destruction alias to a valid DestructionMaterial', () => {
    for (const tag of KNOWN_SURFACE_TAGS) {
      const mapped = mapSurfaceToMaterial(tag);
      expect(isDestructionMaterial(mapped), `tag=${tag}`).toBe(true);
    }
    expect(mapSurfaceToMaterial('glass')).toBe('glass');
    expect(mapSurfaceToMaterial('plaster')).toBe('drywall');
    expect(mapSurfaceToMaterial('drywall')).toBe('drywall');
    expect(mapSurfaceToMaterial('wood')).toBe('wood');
    expect(mapSurfaceToMaterial('wood', { isTreeOrHedge: true })).toBe('foliage');
    expect(mapSurfaceToMaterial('brick')).toBe('masonry');
    expect(mapSurfaceToMaterial('concrete')).toBe('concrete_limestone');
    expect(mapSurfaceToMaterial('stone')).toBe('concrete_limestone');
    expect(mapSurfaceToMaterial('limestone')).toBe('concrete_limestone');
    expect(mapSurfaceToMaterial('metal')).toBe('thin_metal');
    expect(mapSurfaceToMaterial('metal', { dx: 0.4, dy: 4.5, dz: 0.4 })).toBe('heavy_metal');
    expect(mapSurfaceToMaterial('thin_metal')).toBe('thin_metal');
    expect(mapSurfaceToMaterial('heavy_metal')).toBe('heavy_metal');
    expect(mapSurfaceToMaterial('fabric')).toBe('fabric_plastic');
    expect(mapSurfaceToMaterial('plastic')).toBe('fabric_plastic');
    expect(mapSurfaceToMaterial('foliage')).toBe('foliage');
    expect(() => mapSurfaceToMaterial('unmapped_mystery_goo')).toThrow();
  });

  it('enforces +/-50% class/subkind health bounds', () => {
    expect(
      isHealthWithinClassBounds({ material: 'glass', subkind: 'glass_pane', maxHealth: 10 }),
    ).toBe(true);
    expect(
      isHealthWithinClassBounds({ material: 'glass', subkind: 'glass_pane', maxHealth: 5 }),
    ).toBe(true);
    expect(
      isHealthWithinClassBounds({ material: 'glass', subkind: 'glass_pane', maxHealth: 15 }),
    ).toBe(true);
    expect(
      isHealthWithinClassBounds({ material: 'glass', subkind: 'glass_pane', maxHealth: 4.9 }),
    ).toBe(false);
    expect(
      isHealthWithinClassBounds({ material: 'glass', subkind: 'glass_pane', maxHealth: 15.1 }),
    ).toBe(false);
    expect(
      isHealthWithinClassBounds({
        material: 'glass',
        subkind: 'glass_curtain_tile',
        maxHealth: 40,
      }),
    ).toBe(true);
    expect(
      isHealthWithinClassBounds({ material: 'wood', subkind: 'wood_door', maxHealth: 400 }),
    ).toBe(true);
    expect(
      isHealthWithinClassBounds({
        material: 'concrete_limestone',
        maxHealth: 1000,
      }),
    ).toBe(false);
    expect(
      isHealthWithinClassBounds({
        material: 'wood',
        subkind: 'glass_pane',
        maxHealth: 10,
      }),
    ).toBe(false);
  });
});

describe('V-DES-001 & V-DES-002 campus collision.bin.gz classification audit', () => {
  it('maps every surface in collision.bin.gz and classifies all 60k+ colliders cleanly', () => {
    expect(campusBake.boxes.length).toBeGreaterThan(50_000);

    const distinctSurfaces = new Set<string>();
    for (const box of campusBake.boxes) {
      distinctSurfaces.add(box.surface);
    }
    if (campusBake.groundSurface !== null) {
      distinctSurfaces.add(campusBake.groundSurface);
    }
    for (const surf of distinctSurfaces) {
      const mat = mapSurfaceToMaterial(surf);
      expect(isDestructionMaterial(mat), `surface=${surf}`).toBe(true);
    }

    const classified = classifyBakeColliders(campusBake);
    expect(classified).toHaveLength(campusBake.boxes.length);

    const breakableByMaterial = new Map<string, number>();
    const breakableBySubkind = new Map<string, number>();
    const permanentByClass = new Map<string, number>();
    let breakableCount = 0;
    let permanentCount = 0;
    const failures: string[] = [];

    for (let i = 0; i < classified.length; i++) {
      const entry = classified[i];
      if (!entry || entry.boxIndex !== i) {
        failures.push(`missing/misindexed entry at ${i}`);
        continue;
      }

      if (entry.kind === 'breakable') {
        breakableCount++;
        if (
          !isDestructionMaterial(entry.material) ||
          isPermanentMaterial(entry.material) ||
          !isHealthWithinClassBounds(entry)
        ) {
          failures.push(`invalid breakable at ${i}: ${JSON.stringify(entry)}`);
        }
        breakableByMaterial.set(entry.material, (breakableByMaterial.get(entry.material) ?? 0) + 1);
        breakableBySubkind.set(entry.subkind, (breakableBySubkind.get(entry.subkind) ?? 0) + 1);
      } else {
        permanentCount++;
        if (
          entry.kind !== 'permanent' ||
          !isPermanentColliderClass(entry.permanentClass) ||
          !isDestructionMaterial(entry.material)
        ) {
          failures.push(`invalid permanent at ${i}: ${JSON.stringify(entry)}`);
        }
        permanentByClass.set(
          entry.permanentClass,
          (permanentByClass.get(entry.permanentClass) ?? 0) + 1,
        );
      }
    }
    expect(failures).toEqual([]);

    expect(breakableCount + permanentCount).toBe(campusBake.boxes.length);
    expect(breakableCount).toBeGreaterThan(1000);
    expect(permanentCount).toBeGreaterThan(40_000);

    // Every breakable material class & subkind appears on the real campus bake.
    for (const mat of BREAKABLE_MATERIALS) {
      expect(breakableByMaterial.get(mat) ?? 0, `breakable material ${mat}`).toBeGreaterThan(0);
    }
    for (const sub of BREAKABLE_SUBKINDS) {
      expect(breakableBySubkind.get(sub) ?? 0, `breakable subkind ${sub}`).toBeGreaterThan(0);
    }

    // Core campus structural, boundary, landmark, foliage, slab, and safe-zone permanent classes exist.
    for (const perm of [
      'world_boundary',
      'tree_or_hedge',
      'floor_slab_stair_ramp_roof',
      'road_path_plaza',
      'structural_column_core',
      'landmark_outer_structure',
      'water_or_fountain_basin',
      'pur1_reactor_core',
      'union_sandbox_safe_zone',
      'concrete_limestone_trim',
    ] as const) {
      expect(permanentByClass.get(perm) ?? 0, `permanent class ${perm}`).toBeGreaterThan(0);
    }
  });

  it('marks colliders inside runtime spawn protection, objective, and quest-giver volumes as permanent', () => {
    expect(PERMANENT_COLLIDER_CLASSES).toHaveLength(15);
    // Pick the first breakable glass box and verify each runtime protection volume overrides it cleanly.
    const base = classifyBakeColliders(campusBake);
    const glassEntry = base.find((c) => c.kind === 'breakable' && c.material === 'glass');
    expect(glassEntry).toBeDefined();
    if (!glassEntry) return;
    const box = campusBake.boxes[glassEntry.boxIndex];
    expect(box).toBeDefined();
    if (!box) return;
    const vol = {
      minX: box.min.x - 0.1,
      maxX: box.max.x + 0.1,
      minZ: box.min.z - 0.1,
      maxZ: box.max.z + 0.1,
    };

    const withSpawn = classifyBakeColliders(campusBake, { spawnProtectionRooms: [vol] });
    expect(withSpawn[glassEntry.boxIndex]).toMatchObject({
      kind: 'permanent',
      permanentClass: 'spawn_protection_room',
    });

    const withObj = classifyBakeColliders(campusBake, { protectedObjectives: [vol] });
    expect(withObj[glassEntry.boxIndex]).toMatchObject({
      kind: 'permanent',
      permanentClass: 'protected_mode_objective',
    });

    const withQuest = classifyBakeColliders(campusBake, { questGivers: [vol] });
    expect(withQuest[glassEntry.boxIndex]).toMatchObject({
      kind: 'permanent',
      permanentClass: 'quest_giver',
    });
  });
});

describe('V-DES-003 & V-DES-012 shared-rules weapon × material table & damage stages', () => {
  it('evaluates the complete 5 × 9 attack × material multiplier matrix', () => {
    for (const kind of ATTACK_KINDS) {
      for (const mat of DESTRUCTION_MATERIALS) {
        const attack =
          kind === 'vehicle'
            ? { kind, massKg: 2000, speedMps: 10 } // raw = 100
            : kind === 'explosive'
              ? { kind, baseDamage: 100, distanceM: 0, radiusM: 5 } // raw = 100
              : { kind, baseDamage: 100 };
        const dmg = computePieceDamage(mat, attack);
        const expected = 100 * ATTACK_MATERIAL_MULTIPLIERS[kind][mat];
        expect(dmg, `${kind} -> ${mat}`).toBeCloseTo(expected, 9);
        if (isPermanentMaterial(mat)) {
          expect(dmg).toBe(0);
        } else {
          expect(dmg).toBeGreaterThan(0);
        }
      }
    }
  });

  it('matches exact hits-to-break and pre-break stages across glass, wood, drywall, masonry, and vehicles', () => {
    // 1. Glass pane (10 HP): cracks at <= 50% (5 HP), shatters in 1 rifle bullet (26 dmg).
    const pane = makePiece('glass', SUBKIND_DEFAULT_HEALTH.glass_pane);
    applyPieceDamage(pane, { kind: 'bullet', baseDamage: 5 });
    expect(pane.health).toBe(5);
    expect(pane.broken).toBe(false);
    expect(pane.stage).toBe('cracked');

    const freshPane = makePiece('glass', SUBKIND_DEFAULT_HEALTH.glass_pane);
    applyPieceDamage(freshPane, { kind: 'bullet', baseDamage: 26 });
    expect(freshPane.broken).toBe(true);
    expect(freshPane.stage).toBe('broken');

    // Curtain-wall tile (40 HP): survives 1 rifle bullet (14 HP left -> cracked), breaks on 2nd.
    const tile = makePiece('glass', SUBKIND_DEFAULT_HEALTH.glass_curtain_tile);
    applyPieceDamage(tile, { kind: 'bullet', baseDamage: 26 });
    expect(tile.broken).toBe(false);
    expect(tile.health).toBe(14);
    expect(tile.stage).toBe('cracked');
    applyPieceDamage(tile, { kind: 'bullet', baseDamage: 26 });
    expect(tile.broken).toBe(true);

    // 2. Wood door (400 HP): splinters on hit, breaks in 3 rivet-hammer blows (45 base * 4.0 = 180, or 35 * 4.0 = 140).
    for (const hammerBase of [35, 45]) {
      const door = makePiece('wood', SUBKIND_DEFAULT_HEALTH.wood_door);
      applyPieceDamage(door, { kind: 'hammer', baseDamage: hammerBase });
      expect(door.broken).toBe(false);
      expect(door.stage).toBe('splintered');
      applyPieceDamage(door, { kind: 'hammer', baseDamage: hammerBase });
      expect(door.broken).toBe(false);
      expect(door.stage).toBe('splintered');
      applyPieceDamage(door, { kind: 'hammer', baseDamage: hammerBase });
      expect(door.broken).toBe(true);
      expect(door.stage).toBe('broken');
    }

    // 3. Drywall partition (300 HP): breaks in 2 hammer blows at 40 base (160/blow) and takes 1.5x from shotgun.
    const drywall = makePiece('drywall', SUBKIND_DEFAULT_HEALTH.drywall_panel);
    applyPieceDamage(drywall, { kind: 'hammer', baseDamage: 40 });
    expect(drywall.health).toBe(140);
    expect(drywall.broken).toBe(false);
    applyPieceDamage(drywall, { kind: 'hammer', baseDamage: 40 });
    expect(drywall.broken).toBe(true);
    expect(computePieceDamage('drywall', { kind: 'shotgun', baseDamage: 60 })).toBeCloseTo(90, 9);

    // 4. Masonry panel (1500 HP): never breaks from 100 rifle bullets (26 * 0.05 = 1.3/shot -> 130 total);
    // transitions intact -> chunked_33 -> chunked_66 -> broken; breaks in 1 centre blast >= 1500.
    const wallBullets = makePiece('masonry', SUBKIND_DEFAULT_HEALTH.masonry_panel);
    for (let i = 0; i < 100; i++) {
      applyPieceDamage(wallBullets, { kind: 'bullet', baseDamage: 26 });
    }
    expect(wallBullets.broken).toBe(false);
    expect(wallBullets.health).toBeCloseTo(1370, 6);
    expect(wallBullets.stage).toBe('intact');

    expect(getDamageStage('masonry', 1000, 1500)).toBe('chunked_33');
    expect(getDamageStage('masonry', 500, 1500)).toBe('chunked_66');
    expect(getDamageStage('masonry', 0, 1500)).toBe('broken');

    const wallBlast = makePiece('masonry', SUBKIND_DEFAULT_HEALTH.masonry_panel);
    applyPieceDamage(wallBlast, {
      kind: 'explosive',
      baseDamage: 1600,
      distanceM: 0,
      radiusM: 6,
    });
    expect(wallBlast.broken).toBe(true);
    expect(wallBlast.stage).toBe('broken');

    // Linear explosive falloff & vehicle kinetic impact formula.
    expect(computeBlastDamage(1000, 0, 10)).toBe(1000);
    expect(computeBlastDamage(1000, 5, 10)).toBeCloseTo(500, 9);
    expect(computeBlastDamage(1000, 10, 10)).toBe(0);
    expect(computeBlastDamage(1000, 12, 10)).toBe(0);

    expect(computeVehicleImpactDamage(1600, 15)).toBeCloseTo(180, 9);
    const fence = makePiece('wood', SUBKIND_DEFAULT_HEALTH.wood_fence);
    applyPieceDamage(fence, { kind: 'vehicle', massKg: 1600, speedMps: 15 });
    expect(fence.broken).toBe(true);
  });

  it('advances landmark facade scar stages at 0.5x blast damage without removing outer-structure colliders', () => {
    expect(getLandmarkScarStage(0)).toBe('pristine');
    expect(getLandmarkScarStage(LANDMARK_SCAR_THRESHOLD)).toBe('scarred');
    expect(getLandmarkScarStage(LANDMARK_BATTERED_THRESHOLD)).toBe('battered');

    const state = createDestructionWorld(campusBake);
    const lmBoxIndex = state.classifications.findIndex(
      (c) => c.kind === 'permanent' && c.permanentClass === 'landmark_outer_structure',
    );
    expect(lmBoxIndex).toBeGreaterThanOrEqual(0);
    const lmClass = state.classifications[lmBoxIndex];
    expect(lmClass).toBeDefined();
    if (lmClass?.kind !== 'permanent' || lmClass.landmarkId === null) return;

    expect(getLandmarkStageInWorld(state, lmClass.landmarkId)).toBe('pristine');

    // 600 raw explosive -> 300 scar (>= 250 -> scarred).
    damageCollider(state, lmBoxIndex, {
      kind: 'explosive',
      baseDamage: 600,
      distanceM: 0,
      radiusM: 8,
    });
    expect(isColliderActive(state, lmBoxIndex)).toBe(true);
    expect(getLandmarkStageInWorld(state, lmClass.landmarkId)).toBe('scarred');

    // +1600 raw explosive -> +800 scar (1100 total >= 1000 -> battered), collider still solid!
    damageCollider(state, lmBoxIndex, {
      kind: 'explosive',
      baseDamage: 1600,
      distanceM: 0,
      radiusM: 8,
    });
    expect(isColliderActive(state, lmBoxIndex)).toBe(true);
    expect(getLandmarkStageInWorld(state, lmClass.landmarkId)).toBe('battered');
  });
});

describe('V-DES-005 & V-DES-001 headless 10,000 maximum-damage explosions & nav connectivity', () => {
  it('survives 10,000 seeded maximum-damage blasts with zero permanent collider loss, connected nav, and clean reset', () => {
    const initialBoxCount = campusBake.boxes.length;
    let coordChecksumBefore = 0;
    for (const b of campusBake.boxes) {
      coordChecksumBefore += b.min.x + b.min.y + b.min.z + b.max.x + b.max.y + b.max.z;
    }

    const state = createDestructionWorld(campusBake);
    const rng = new Rng(0x5a17_2026);
    const bmin = campusBake.bounds.min;
    const bmax = campusBake.bounds.max;
    const arenas = campusBake.level?.arenas.filter((a) => a.usable) ?? [];
    expect(arenas.length).toBeGreaterThan(0);

    // Detonate 10,000 maximum-damage (5,000 dmg, 30 m radius) explosions across arenas and campus bounds.
    for (let k = 0; k < 10_000; k++) {
      let x: number;
      let z: number;
      const arenaSample = k < 5_000 ? arenas[k % arenas.length] : undefined;
      if (arenaSample) {
        const angle = rng.float() * Math.PI * 2;
        const r = Math.sqrt(rng.float()) * arenaSample.radius;
        x = arenaSample.x + Math.cos(angle) * r;
        z = arenaSample.z + Math.sin(angle) * r;
      } else {
        x = bmin.x + rng.float() * (bmax.x - bmin.x);
        z = bmin.z + rng.float() * (bmax.z - bmin.z);
      }
      const y = -5 + rng.float() * 35;
      applyExplosion(state, { x, y, z }, 30, 5000);
    }

    // Breakable pieces within blast zones broke, while ZERO permanent colliders broke or moved.
    expect(state.brokenCount).toBeGreaterThan(100);
    let brokenPermanent = 0;
    for (let i = 0; i < state.classifications.length; i++) {
      const c = state.classifications[i];
      if (c?.kind === 'permanent' && (state.broken[i] !== 0 || !isColliderActive(state, i))) {
        brokenPermanent++;
      }
    }
    expect(brokenPermanent).toBe(0);

    // Underlying BakeData was never mutated in place.
    expect(campusBake.boxes.length).toBe(initialBoxCount);
    let coordChecksumAfter = 0;
    for (const b of campusBake.boxes) {
      coordChecksumAfter += b.min.x + b.min.y + b.min.z + b.max.x + b.max.y + b.max.z;
    }
    expect(coordChecksumAfter).toBe(coordChecksumBefore);

    // Build post-destruction World + bridged Nav and verify every spawn and usable arena stays connected.
    const postBake = activeBakeData(state);
    expect(postBake.boxes.length).toBe(initialBoxCount - state.brokenCount);
    const postWorld = worldFromBake(postBake);
    const navGrid = campusBake.level?.nav;
    expect(navGrid).not.toBeNull();
    if (navGrid) {
      const postNav = new Nav(navGrid, postWorld);
      const path = createNavPath();
      const spawns = campusBake.level?.spawns ?? [];
      expect(spawns.length).toBeGreaterThan(0);

      for (const sp of spawns) {
        const cell = postNav.snap(sp.x, sp.z);
        expect(cell).toBeGreaterThanOrEqual(0);
        expect(postNav.spawnable(postNav.cellX(cell), postNav.cellZ(cell))).toBe(true);
      }

      const originSpawn = spawns[0];
      expect(originSpawn).toBeDefined();
      if (!originSpawn) return;
      for (const arena of arenas) {
        const cell = postNav.snap(arena.x, arena.z);
        expect(cell, `arena ${arena.id} snap`).toBeGreaterThanOrEqual(0);
        const ax = postNav.cellX(cell);
        const az = postNav.cellZ(cell);
        expect(postNav.spawnable(ax, az), `arena ${arena.id} on main nav component`).toBe(true);
        expect(
          postNav.findPath(originSpawn.x, originSpawn.z, ax, az, path),
          `path from spawn to arena ${arena.id}`,
        ).toBe(true);
        expect(path.length).toBeGreaterThan(0);
      }
    }

    // Match reset restores 100% of breakable colliders and clears landmark scars (V-DES-001).
    resetDestructionWorld(state);
    expect(state.brokenCount).toBe(0);
    let badReset = 0;
    for (let i = 0; i < state.classifications.length; i++) {
      if (
        !isColliderActive(state, i) ||
        state.health[i] !== state.maxHealth[i] ||
        state.colliderScarDamage[i] !== 0
      ) {
        badReset++;
      }
    }
    expect(badReset).toBe(0);
    for (const lmId of state.landmarkIds) {
      expect(getLandmarkStageInWorld(state, lmId)).toBe('pristine');
    }
  }, 20_000);
});
