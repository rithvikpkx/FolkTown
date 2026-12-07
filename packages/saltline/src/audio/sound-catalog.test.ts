import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import * as sharedNet from '@folktown/shared/net';
import { DEFAULT_WEAPON_TUNING, decodeBake } from '@folktown/sim/saltline';
import { describe, expect, it } from 'vitest';
// @ts-expect-error: untyped JS module under test
import * as catalog from './sound-catalog.js';

const REPO_ROOT = join(import.meta.dirname, '..', '..', '..', '..');
const BAKE_PATH = join(
  REPO_ROOT,
  'packages',
  'saltline',
  'public',
  'campus',
  'hifi',
  'collision.bin.gz',
);
const LAND_JSON_PATH = join(
  REPO_ROOT,
  'packages',
  'saltline',
  'public',
  'campus',
  'ctx',
  'land.json',
);
const ZONE_JSON_PATH = join(REPO_ROOT, 'data', 'zones', 'hifi-campus.json');

describe('V-AUD-007 · Multi-layer weapon shot catalog & distance crossfade', () => {
  it('provides close, mid, distant, indoorTail, and outdoorTail layers with >= 4 distinct variations for every weapon and sources ranges from @folktown/shared/net', () => {
    expect(catalog.weaponAudibleRangeM).toBe(sharedNet.weaponAudibleRangeM);
    expect(catalog.WEAPON_AUDIBLE_RANGE_M).toBe(sharedNet.WEAPON_AUDIBLE_RANGE_M);
    expect(catalog.WEAPON_DISTANT_CROSSFADE_M).toBe(sharedNet.WEAPON_DISTANT_CROSSFADE_M);
    expect(catalog.RIFLE_AUDIBLE_RANGE_M).toBe(600);
    expect(catalog.PISTOL_AUDIBLE_RANGE_M).toBe(300);
    expect(catalog.WEAPON_DISTANT_CROSSFADE_M).toBe(150);

    // Every slot in DEFAULT_WEAPON_TUNING ('primary', 'sidearm') plus all 19 roster ids must exist.
    const tuningWeaponSlots = Object.keys(DEFAULT_WEAPON_TUNING).filter(
      (k) =>
        typeof (DEFAULT_WEAPON_TUNING as Record<string, unknown>)[k] === 'object' &&
        (DEFAULT_WEAPON_TUNING as Record<string, unknown>)[k] !== null,
    );
    expect(tuningWeaponSlots).toEqual(['primary', 'sidearm']);

    const requiredIds = [
      ...sharedNet.WEAPON_ROSTER_IDS,
      ...sharedNet.LEGACY_WEAPON_SLOT_IDS,
      ...tuningWeaponSlots,
    ];
    const seenSamples = new Set<string>();

    for (const id of new Set(requiredIds)) {
      const entry = catalog.WEAPON_SOUND_CATALOG[id];
      expect(entry, `missing weapon sound entry: ${id}`).toBeDefined();
      expect(entry.audibleRangeM).toBe(sharedNet.weaponAudibleRangeM(id));
      expect(entry.distantCrossfadeStartM).toBe(sharedNet.WEAPON_DISTANT_CROSSFADE_M);

      for (const layerName of catalog.WEAPON_SOUND_LAYERS) {
        const variations: string[] = entry.layers[layerName];
        expect(Array.isArray(variations), `${id}.${layerName} must be an array`).toBe(true);
        expect(
          variations.length,
          `${id}.${layerName} must have >= 4 variations`,
        ).toBeGreaterThanOrEqual(4);
        expect(new Set(variations).size).toBe(variations.length);
        for (const samplePath of variations) {
          expect(typeof samplePath).toBe('string');
          expect(samplePath.length).toBeGreaterThan(0);
          expect(
            seenSamples.has(samplePath),
            `duplicate sample across catalog: ${samplePath}`,
          ).toBe(false);
          seenSamples.add(samplePath);
        }
      }
    }

    expect(catalog.WEAPON_SOUND_CATALOG.m4a1.audibleRangeM).toBe(600);
    expect(catalog.WEAPON_SOUND_CATALOG.m17.audibleRangeM).toBe(300);
  });

  it('crossfades smoothly to the distant layer beyond 150 m, routes indoor vs outdoor tails, and silences beyond audibleRangeM', () => {
    // M4A1 (600 m audible range)
    const nearM4 = catalog.computeWeaponLayerGains('m4a1', 10, { indoor: false });
    expect(nearM4.audible).toBe(true);
    expect(nearM4.close).toBeGreaterThan(nearM4.mid);
    expect(nearM4.distant).toBe(0);
    expect(nearM4.outdoorTail).toBeGreaterThan(0);
    expect(nearM4.indoorTail).toBe(0);

    const midBoundaryM4 = catalog.computeWeaponLayerGains('m4a1', 150, { indoor: true });
    expect(midBoundaryM4.audible).toBe(true);
    expect(midBoundaryM4.distant).toBe(0);
    expect(midBoundaryM4.indoorTail).toBeGreaterThan(0);
    expect(midBoundaryM4.outdoorTail).toBe(0);

    const crossfadingM4 = catalog.computeWeaponLayerGains('m4a1', 220, { indoor: false });
    expect(crossfadingM4.audible).toBe(true);
    expect(crossfadingM4.distant).toBeGreaterThan(0);

    const farM4 = catalog.computeWeaponLayerGains('m4a1', 500, { indoor: false });
    expect(farM4.audible).toBe(true);
    expect(farM4.distant).toBeGreaterThan(farM4.mid);
    expect(farM4.distant).toBeGreaterThan(farM4.close);

    const edgeM4 = catalog.computeWeaponLayerGains('m4a1', 600, { indoor: false });
    expect(edgeM4.audible).toBe(true);
    expect(edgeM4.distant).toBeGreaterThan(0);

    const beyondM4 = catalog.computeWeaponLayerGains('m4a1', 601, { indoor: false });
    expect(beyondM4).toEqual({
      audible: false,
      close: 0,
      mid: 0,
      distant: 0,
      indoorTail: 0,
      outdoorTail: 0,
    });

    // M17 pistol (300 m audible range)
    const farM17 = catalog.computeWeaponLayerGains('m17', 260, { indoor: false });
    expect(farM17.audible).toBe(true);
    expect(farM17.distant).toBeGreaterThan(farM17.mid);

    const beyondM17 = catalog.computeWeaponLayerGains('m17', 301, { indoor: false });
    expect(beyondM17.audible).toBe(false);
    expect(beyondM17.distant).toBe(0);
  });
});

describe('V-AUD-010 · Combat feedback sounds & shake-scaled ear-ring', () => {
  it('raises all 7 combat-feedback events with distinct sound ids on the Effects bus and scales ear-ring from 4 s to <= 1 s at 0% shake', () => {
    const events = [
      'hit_marker',
      'headshot',
      'kill_confirm',
      'take_damage',
      'armour_break',
      'low_health_heartbeat',
      'ear_ring',
    ] as const;

    const soundIds = new Set<string>();
    const samples = new Set<string>();

    for (const ev of events) {
      const resolved = catalog.resolveCombatFeedbackEvent(ev);
      expect(resolved.event).toBe(ev);
      expect(resolved.bus).toBe('effects');
      expect(typeof resolved.soundId).toBe('string');
      expect(resolved.soundId.length).toBeGreaterThan(0);
      soundIds.add(resolved.soundId);
      samples.add(resolved.sample);
    }

    expect(soundIds.size).toBe(7);
    expect(samples.size).toBe(7);

    // Heartbeat activates strictly below 30 HP while alive
    expect(catalog.resolveCombatFeedbackEvent('low_health_heartbeat', { hp: 29 }).active).toBe(
      true,
    );
    expect(catalog.resolveCombatFeedbackEvent('low_health_heartbeat', { hp: 1 }).active).toBe(true);
    expect(catalog.resolveCombatFeedbackEvent('low_health_heartbeat', { hp: 30 }).active).toBe(
      false,
    );
    expect(catalog.resolveCombatFeedbackEvent('low_health_heartbeat', { hp: 0 }).active).toBe(
      false,
    );

    // Ear-ring duration: 4 s default (100% shake) and <= 1 s at 0% shake
    expect(catalog.computeEarRingDurationS()).toBe(4.0);
    expect(catalog.resolveCombatFeedbackEvent('ear_ring').durationS).toBe(4.0);
    expect(catalog.computeEarRingDurationS(0.5)).toBeCloseTo(2.5, 6);
    expect(catalog.computeEarRingDurationS(0)).toBeLessThanOrEqual(1.0);
    expect(
      catalog.resolveCombatFeedbackEvent('ear_ring', { shakeScale: 0 }).durationS,
    ).toBeLessThanOrEqual(1.0);

    expect(() => catalog.resolveCombatFeedbackEvent('unknown_event')).toThrow(RangeError);
  });
});

describe('V-AUD-012 & V-AUD-013 · 13-surface footsteps, map material audit, and shared footstep ranges', () => {
  it('provides >= 4 distinct variations for walk, run, crouch, jump, and land on all 13 surfaces', () => {
    expect(Object.keys(catalog.FOOTSTEP_SOUND_CATALOG)).toEqual([...sharedNet.FOOTSTEP_SURFACES]);
    const allFootstepPaths = new Set<string>();

    for (const surface of sharedNet.FOOTSTEP_SURFACES) {
      const set = catalog.FOOTSTEP_SOUND_CATALOG[surface];
      expect(set, `missing footstep surface ${surface}`).toBeDefined();
      for (const action of ['walk', 'run', 'crouch', 'jump', 'land'] as const) {
        const list: string[] = set[action];
        expect(Array.isArray(list)).toBe(true);
        expect(list.length, `${surface}.${action} needs >= 4 variations`).toBeGreaterThanOrEqual(4);
        expect(new Set(list).size).toBe(list.length);
        for (const p of list) {
          expect(allFootstepPaths.has(p), `duplicate footstep sample: ${p}`).toBe(false);
          allFootstepPaths.add(p);
        }
      }
    }
  });

  it('maps 100% of ground materials in collision.bin.gz, ctx/land.json, and hifi-campus.json with zero default fallback to concrete', () => {
    // 1. Scan collision.bin.gz
    const bake = decodeBake(gunzipSync(readFileSync(BAKE_PATH)));
    const bakeMaterials = new Set<string>();
    if (bake.groundSurface) bakeMaterials.add(bake.groundSurface);
    for (const b of bake.boxes) {
      if (b.surface) bakeMaterials.add(b.surface);
    }
    expect(bakeMaterials.size).toBeGreaterThanOrEqual(6);
    for (const mat of bakeMaterials) {
      const mapped = catalog.mapGroundMaterialToFootstepSurface(mat);
      expect(sharedNet.isFootstepSurface(mapped), `bake material ${mat} -> ${mapped}`).toBe(true);
    }

    // 2. Scan ctx/land.json categories and material/type tags
    const land = JSON.parse(readFileSync(LAND_JSON_PATH, 'utf8')) as Record<string, unknown>;
    const landMaterials = new Set<string>();
    for (const [category, items] of Object.entries(land)) {
      landMaterials.add(category);
      if (Array.isArray(items)) {
        for (const item of items) {
          if (item && typeof item === 'object' && !Array.isArray(item)) {
            const rec = item as Record<string, unknown>;
            if (typeof rec.t === 'string') landMaterials.add(rec.t);
            if (typeof rec.kind === 'string') landMaterials.add(rec.kind);
            if (typeof rec.surface === 'string') landMaterials.add(rec.surface);
          }
        }
      }
    }
    for (const tag of landMaterials) {
      const mapped = catalog.mapGroundMaterialToFootstepSurface(tag);
      expect(sharedNet.isFootstepSurface(mapped), `land.json tag ${tag} -> ${mapped}`).toBe(true);
    }

    // 3. Scan data/zones/hifi-campus.json surface tags
    const zone = JSON.parse(readFileSync(ZONE_JSON_PATH, 'utf8')) as unknown;
    const zoneSurfaces = new Set<string>();
    function collectZoneSurfaces(node: unknown): void {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) {
        for (const el of node) collectZoneSurfaces(el);
        return;
      }
      for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
        if ((k === 'surface' || k === 'material') && typeof v === 'string') {
          zoneSurfaces.add(v);
        }
        collectZoneSurfaces(v);
      }
    }
    collectZoneSurfaces(zone);
    expect(zoneSurfaces.size).toBeGreaterThanOrEqual(10);
    for (const surf of zoneSurfaces) {
      const mapped = catalog.mapGroundMaterialToFootstepSurface(surf);
      expect(sharedNet.isFootstepSurface(mapped), `zone surface ${surf} -> ${mapped}`).toBe(true);
    }

    // 4. Confirm zero fallback to 'concrete' on unknown/empty materials
    expect(() => catalog.mapGroundMaterialToFootstepSurface('')).toThrow(RangeError);
    expect(() => catalog.mapGroundMaterialToFootstepSurface('   ')).toThrow(RangeError);
    expect(() => catalog.mapGroundMaterialToFootstepSurface('unmapped_mystery_material')).toThrow(
      RangeError,
    );
    expect(() => catalog.mapGroundMaterialToFootstepSurface(null)).toThrow(RangeError);
  });

  it('re-exports shared remote footstep range functions and satisfies ±1 m audibility boundaries (V-AUD-013)', () => {
    expect(catalog.remoteFootstepAudibleRangeM).toBe(sharedNet.remoteFootstepAudibleRangeM);
    expect(catalog.isRemoteFootstepAudible).toBe(sharedNet.isRemoteFootstepAudible);

    expect(catalog.isRemoteFootstepAudible(29, 'sprint', 'brick_pavers')).toBe(true);
    expect(catalog.isRemoteFootstepAudible(30, 'sprint', 'brick_pavers')).toBe(true);
    expect(catalog.isRemoteFootstepAudible(31, 'sprint', 'brick_pavers')).toBe(false);

    expect(catalog.isRemoteFootstepAudible(23, 'sprint', 'grass')).toBe(true);
    expect(catalog.isRemoteFootstepAudible(24, 'sprint', 'grass')).toBe(true);
    expect(catalog.isRemoteFootstepAudible(25, 'sprint', 'grass')).toBe(false);

    expect(catalog.isRemoteFootstepAudible(11, 'walk', 'snow')).toBe(true);
    expect(catalog.isRemoteFootstepAudible(12, 'walk', 'snow')).toBe(true);
    expect(catalog.isRemoteFootstepAudible(13, 'walk', 'snow')).toBe(false);

    expect(catalog.isRemoteFootstepAudible(3, 'crouch', 'snow')).toBe(true);
    expect(catalog.isRemoteFootstepAudible(4, 'crouch', 'snow')).toBe(true);
    expect(catalog.isRemoteFootstepAudible(5, 'crouch', 'snow')).toBe(false);

    expect(catalog.isRemoteFootstepAudible(0, 'stationary', 'concrete')).toBe(false);
  });
});
